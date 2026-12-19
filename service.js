'use strict';

const Service = (() => {
  const config = window.BOARD_CONFIG || {};
  const noKakao = config.supabaseUrl === '' && config.publishableKey === '';
  const shared = !!config.sharedUrl && noKakao && location.protocol !== 'file:';
  const demo = noKakao && !shared;
  const redirectPath = location.pathname.replace(/\/index\.html$/, '/');
  const key = 'yongdon-demo-v1:' + location.pathname;
  let client;
  let signedIn = false;
  let moderator;
  let local;
  let volatile = false;
  let device, version, sharedPosts;
  const hidden = new Set();

  async function publicRequest(action, fields = {}) {
    let response, data;
    try {
      response = await fetch(config.sharedUrl, {
        method: 'POST', credentials: 'omit', cache: 'no-store', redirect: 'error',
        body: JSON.stringify({device,action,...fields}), signal: AbortSignal.timeout(10000)
      });
      data = await response.json();
    } catch {
      throw new Error('공용 게시판에 연결하지 못했어요. 인터넷 연결과 저장 여부를 확인해 주세요.');
    }
    if (!response.ok) {
      const alerts = {
        conflict: '다른 사람이 먼저 고치거나 지웠어요. 작성한 내용을 복사하고 최신 글을 다시 열어 주세요.',
        busy: '많은 친구들이 글을 쓰고 있어요. 잠시 후 다시 시도해 주세요.',
        full: '게시판이 가득 찼어요. 운영자에게 알려 주세요.',
        invalid: '내용을 확인하고 개인정보와 인터넷 주소를 지워 주세요.'
      };
      throw new Error(alerts[data.error] || '게시판 요청을 처리하지 못했어요. 다시 시도해 주세요.');
    }
    if (action !== 'list') version = undefined;
    return data;
  }

  function initShared() {
    const storageKey = 'yongdon-public-device:' + redirectPath;
    try {
      device = localStorage.getItem(storageKey);
      if (!device) {
        device = crypto.randomUUID();
        localStorage.setItem(storageKey,device);
      }
    } catch {
      device = crypto.randomUUID();
      volatile = true;
    }
  }

  async function publicList() {
    const result = await publicRequest('list',{version});
    if (Array.isArray(result.posts)) {
      sharedPosts = result.posts.map(p => ({...p, mine:!!p.mine, liked:!!p.liked, status:'published'}));
      version = result.version;
    }
    if (!sharedPosts || version !== result.version) throw new Error('게시판을 다시 열어 주세요.');
    return sharedPosts.filter(p => !hidden.has(p.id));
  }

  function saveLocal() {
    try { sessionStorage.setItem(key, JSON.stringify(local)); }
    catch { volatile = true; }
  }

  async function init() {
    if (shared) return initShared();
    if (Practice.active) return Practice.init();
    if (demo) {
      try { local = JSON.parse(sessionStorage.getItem(key)); }
      catch { volatile = true; }
      if (!Array.isArray(local)) {
        local = Board.examples();
        saveLocal();
      }
      return;
    }
    if (!/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/.test(config.supabaseUrl) ||
        !/^sb_publishable_[a-zA-Z0-9_-]+$/.test(config.publishableKey)) {
      throw new Error('config.js의 Supabase 주소와 공개 키를 확인해 주세요.');
    }
    if (location.protocol === 'file:') {
      throw new Error('카카오 로그인을 연결한 뒤에는 GitHub Pages 주소로 열어 주세요.');
    }
    await new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'assets/vendor/supabase.js';
      script.onload = resolve;
      script.onerror = () => reject(new Error('로그인 도구를 불러오지 못했어요.'));
      document.head.append(script);
    });
    client = window.supabase.createClient(config.supabaseUrl, config.publishableKey, {
      auth: {
        storage: sessionStorage, flowType: 'pkce', detectSessionInUrl: false,
        storageKey: 'yongdon-auth:' + new URL(config.supabaseUrl).hostname + redirectPath
      }
    });
    const params = new URLSearchParams(location.search);
    const code = params.get('code');
    if (code || params.has('error') || location.hash.startsWith('#error=')) {
      history.replaceState({}, '', location.pathname + '#board');
      if (!code) return '로그인이 취소되었어요. 언제든 다시 시도해 주세요.';
      const {error} = await client.auth.exchangeCodeForSession(code);
      if (error) return '로그인을 마치지 못했어요. 같은 탭에서 다시 시도해 주세요.';
    }
    const {data, error} = await client.auth.getSession();
    signedIn = !error && !!data.session;
    client.auth.onAuthStateChange(event => {
      if (event === 'SIGNED_OUT' && signedIn) {
        signedIn = false;
        location.replace(location.pathname);
      }
    });
  }

  async function login() {
    const {error} = await client.auth.signInWithOAuth({
      provider: 'kakao', options: {redirectTo: location.origin + redirectPath}
    });
    if (error) throw new Error('카카오에 연결하지 못했어요. 조금 뒤 다시 시도해 주세요.');
  }

  async function logout() {
    const {error} = await client.auth.signOut({scope: 'local'});
    if (error) throw new Error('로그아웃하지 못했어요. 인터넷 연결을 확인해 주세요.');
    location.replace(location.pathname);
  }

  async function rpc(name, args) {
    if (!signedIn) throw new Error('먼저 카카오 로그인을 해 주세요.');
    const {data, error} = await client.rpc(name, args);
    if (!error) return data;
    const messages = {
      not_moderator: '운영자만 사용할 수 있어요.',
      kakao_required: '카카오 인증을 확인할 수 없어요. 로그아웃 후 다시 로그인해 주세요.',
      missing_story: '이 글은 지금 볼 수 없어요. 게시판을 새로고침해 주세요.',
      stale_story: '다른 화면에서 먼저 고친 글이에요. 지금 쓴 내용을 복사한 뒤 최신 글을 다시 열어 주세요.',
      invalid_story: '제목과 내용을 확인하고 개인정보와 링크는 지워 주세요.',
      wait_a_bit: '글을 방금 남겼어요. 10초 후 다시 시도해 주세요.'
    };
    throw new Error(messages[error.message] || '게시판에 연결하지 못했어요. 잠시 뒤 다시 시도해 주세요.');
  }

  async function list() {
    if (shared) return publicList();
    if (Practice.active) return Practice.list();
    if (demo) return local.slice();
    if (!signedIn) return Board.examples();
    if (moderator === undefined) moderator = await rpc('is_board_moderator');
    const posts = [];
    let before = null;
    for (;;) {
      const batch = await rpc('board_feed', {before_no: before});
      posts.push(...batch);
      if (batch.length < 200) return posts;
      before = batch.at(-1).post_no;
    }
  }

  async function save(post, previous) {
    if (shared) return publicRequest(previous ? 'edit' : 'create',{
      ...post,id:previous?.id,revision:previous?.revision
    });
    if (Practice.active) return Practice.save(post, previous);
    const id = previous?.id;
    if (!demo) return rpc('save_story', {
      story_id: id || null, new_title: post.title, new_body: post.body, new_category: post.category,
      seen_revision: previous?.revision ?? null
    });
    const old = local.find(p => p.id === id && p.mine);
    const next = {
      ...post, id: old?.id || 'local-' + Date.now(), mine: true, hearts: 0, liked: false,
      avatar: old?.avatar ?? Math.floor(Math.random() * 8), created_at: new Date().toISOString(),
      status: 'published'
    };
    if (old) local.splice(local.indexOf(old), 1);
    local.unshift(next);
    saveLocal();
  }

  async function remove(id,revision) {
    if (shared) return publicRequest('remove',{id,revision});
    if (Practice.active) return Practice.remove(id);
    if (!demo) return rpc('remove_story', {story_id: id});
    local = local.filter(p => p.id !== id || !p.mine);
    saveLocal();
  }

  async function heart(post) {
    if (shared) return (await publicRequest('heart',{
      id:post.id, revision:post.revision, wanted:!post.liked
    })).hearts;
    if (!demo) return rpc('heart_story', {story_id: post.id, wanted: !post.liked});
    return post.hearts + (post.liked ? -1 : 1);
  }

  async function report(id) {
    if (shared) { hidden.add(id); return; }
    if (!demo) return rpc('report_story', {story_id: id});
    local = local.filter(p => p.id !== id);
    saveLocal();
  }

  // The notification carries no post data. Always fetch through the protected RPC.
  async function subscribe(refresh) {
    if (Practice.active) return Practice.subscribe(refresh);
    if (!signedIn) return;
    await client.realtime.setAuth();
    client.channel('allowance-board', {config: {private: true}})
      .on('broadcast', {event: 'changed'}, refresh)
      .subscribe(status => {
        if (status === 'SUBSCRIBED') refresh();
      });
  }

  return {
    demo, shared, init, login, logout, list, save, remove, heart, report, subscribe,
    get moderator() { return moderator === true; },
    queue() { return Practice.active ? Practice.queue() : rpc('review_queue'); },
    review(post, publish) {
      if (Practice.active) return Practice.review(post, publish);
      return rpc('review_story', {story_id: post.id, seen_revision: post.revision, publish});
    },
    get loggedIn() { return signedIn; },
    get allowed() { return shared || demo || signedIn; },
    get temporary() { return volatile; },
    rememberHeart() { if (demo) saveLocal(); }
  };
})();
