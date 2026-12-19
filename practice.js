'use strict';

// Two tabs in one browser can rehearse approval without accessing a real board.
// Only the writer holds drafts. The read-only tab receives published copies.
const Practice = (() => {
  const mode = new URLSearchParams(location.search).get('practice');
  const config = window.BOARD_CONFIG;
  const active = !config?.sharedUrl && config?.supabaseUrl === '' && config?.publishableKey === '' &&
    (mode === '1' || mode === 'friend');
  const friend = active && mode === 'friend';
  const storageKey = 'allowance-practice:' + location.pathname;
  let channel, token, listener, rows = [], linked = false;

  function publish() {
    if (!channel || friend) return;
    const visible = rows.filter(p => p.status === 'published').map(p => ({...p, mine: false}));
    channel.postMessage({type: 'feed', rows: visible});
  }

  function init() {
    if (!active) return;
    if (friend) {
      token = location.hash.slice(1);
      if (!/^[a-f0-9-]{36}$/.test(token)) token = sessionStorage.getItem(storageKey + ':reader');
      if (!token) throw new Error('글쓴이 탭에서 친구 화면을 다시 열어 주세요.');
      sessionStorage.setItem(storageKey + ':reader', token);
      history.replaceState(null, '', location.search + '#board');
    } else {
      token = sessionStorage.getItem(storageKey + ':writer') || crypto.randomUUID();
      sessionStorage.setItem(storageKey + ':writer', token);
      const saved = sessionStorage.getItem(storageKey);
      rows = saved ? JSON.parse(saved) : [{
        ...Board.examples()[1], id: 'practice-1', mine: true, hearts: 0, revision: 1
      }];
    }
    channel = new BroadcastChannel('allowance-practice-' + token);
    channel.onmessage = ({data}) => {
      if (!friend && data?.type === 'read') publish();
      if (!friend || !['feed','stop'].includes(data?.type)) return;
      linked = data.type === 'feed';
      rows = linked ? data.rows : [];
      listener?.();
    };
    window.addEventListener('pagehide', () => {
      if (!friend) channel.postMessage({type: 'stop'});
    });
    window.addEventListener('pageshow', () => friend ? channel.postMessage({type: 'read'}) : publish());
    if (friend) channel.postMessage({type: 'read'});
    else publish();
  }

  function commit(next) {
    if (friend) throw new Error('친구 화면은 읽기 전용이에요.');
    sessionStorage.setItem(storageKey, JSON.stringify(next));
    rows = next;
    publish();
  }

  function save(fields, previous) {
    const old = previous && rows.find(p => p.id === previous.id);
    if (previous && (!old || old.revision !== previous.revision)) throw new Error('최신 글을 다시 열어 주세요.');
    const now = new Date().toISOString();
    const post = {
      ...fields, id: old?.id || crypto.randomUUID(), avatar: old?.avatar ?? 1,
      mine: true, hearts: 0, liked: false, status: 'pending', revision: (old?.revision || 0) + 1,
      created_at: old?.created_at || now, edited_at: now
    };
    commit([post, ...rows.filter(p => p.id !== post.id)]);
  }

  function review(post, publish) {
    const next = rows.map(p => p.id === post.id && p.revision === post.revision
      ? {...p, status: publish ? 'published' : 'hidden', revision: p.revision + 1} : p);
    commit(next);
  }

  return {
    active, friend, init, save, review,
    get linked() { return linked; },
    get viewerUrl() { return '?practice=friend#' + token; },
    list: () => rows.slice(),
    queue: () => friend ? [] : rows.filter(p => p.status === 'pending'),
    remove: id => commit(rows.filter(p => p.id !== id)),
    subscribe: callback => { listener = callback; }
  };
})();
