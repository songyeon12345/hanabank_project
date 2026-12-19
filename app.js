'use strict';

(() => {
  const $ = selector => document.querySelector(selector);
  const {icon, avatar} = Art;
  const modal = $('#modal');
  const notes = $('#notes');
  const search = $('#search');
  const filters = $('#filters');
  const topics = Board.topics;
  const tabs = {board: '고민 게시판', cloud: '고민 구름', mine: '내가 쓴 글'};
  const esc = value => String(value).replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[c]);
  const activePage = () => Object.hasOwn(tabs, location.hash.slice(1)) ? location.hash.slice(1) : 'board';
  const colors = ['butter', 'mint', 'rose', 'sky', 'lilac', 'apricot', 'sky', 'butter', 'rose', 'mint', 'butter', 'lilac'];
  let posts = [], page = activePage(), category = '', word = '', limit = 12;
  let toastTimer, currentPost, ready = false, busy = false, loading = false, failed = false;
  let syncTimer, syncPending = false;
  let pendingRead;

  document.querySelectorAll('[data-icon]').forEach(node => node.outerHTML = icon(node.dataset.icon));
  filters.innerHTML = [['', '전체'], ...Object.entries(topics)].map(([key, label]) =>
    `<button data-topic="${key}" aria-pressed="false">${key ? icon(key) : ''}${label}</button>`
  ).join('');

  function toast(message) {
    clearTimeout(toastTimer);
    $('#toast').textContent = message;
    $('#toast').classList.add('visible');
    toastTimer = setTimeout(() => $('#toast').classList.remove('visible'), 3500);
  }

  function ago(date) {
    const minutes = Math.max(0, Math.floor((Date.now() - Date.parse(date)) / 60000));
    if (!minutes) return '방금 전';
    if (minutes < 60) return minutes + '분 전';
    if (minutes < 1440) return Math.floor(minutes / 60) + '시간 전';
    return Math.floor(minutes / 1440) + '일 전';
  }

  function heartButton(p) {
    if (Practice.active) return '';
    return `<button class="heart" data-heart="${esc(p.id)}" aria-pressed="${p.liked}"
      aria-label="${esc(p.title)} 공감 ${p.hearts}개">${icon('heart')}${p.hearts}</button>`;
  }

  function tag(p) {
    return `<span class="tag">${icon(p.category)}${topics[p.category]}</span>`;
  }

  function postTime(p) {
    if (p.edited_at && p.edited_at !== p.created_at) return '수정 ' + ago(p.edited_at);
    return ago(p.created_at);
  }

  function note(p, index) {
    const status = {pending: '확인 중', hidden: '비공개'}[p.status];
    return `<article class="note ${colors[index % colors.length]}">
      <div class="meta">${tag(p)}<span>${status || postTime(p)}</span></div>
      <h3><button class="open-post" data-open="${esc(p.id)}">${esc(p.title)}</button></h3>
      <p>${esc(p.body)}</p>
      <div class="byline">${avatar(p.avatar)}${status ? '' : heartButton(p)}</div>
    </article>`;
  }

  function drawCloud() {
    const words = Board.cloud(posts);
    if (!words.some(([w]) => word === w)) word = '';
    const palette = ['#3868e7', '#de526e', '#13866e', '#9054d0', '#c36820'];
    const tags = [];
    words.forEach(([w, count], i) => {
      const size = 17 + Math.round(31 * (count - 1) / Math.max(words[0][1] - 1, 1));
      const tag = `<button class="keyword" data-keyword="${w}" aria-pressed="${w === word}"
        style="--size:${size}px;--ink:${palette[i % palette.length]}" title="${count}개 이야기"
        aria-label="${w} 이야기 ${count}개">${w}</button>`;
      if (i % 2) tags.unshift(tag);
      else tags.push(tag);
    });
    $('#words').innerHTML = tags.join('') || '첫 고민이 올라오면 구름이 생겨요.';
  }

  function showPractice() {
    $('#practice').hidden = false;
    $('#practice-title').textContent = Practice.friend ? '친구 화면 · 읽기 전용' : '수정·승인 체험';
    $('.practice-tools').hidden = Practice.friend;
    $('#practice-friend').href = Practice.viewerUrl;
    $('nav a[href="#mine"]').hidden = Practice.friend;
    $('#account').className = 'secondary';
    $('#account').textContent = '체험 끝내기';
    const pending = posts.some(p => p.status === 'pending');
    $('#practice-review').disabled = !pending;
    let message = '메모를 눌러 고쳐 보세요. 친구 화면에는 승인한 글만 보여요.';
    if (!posts.length) message = '새 글을 쓰고 운영자가 되어 승인해 보세요.';
    else if (pending) message = '확인 중인 글은 친구에게 보이지 않아요. 운영자 체험에서 게시를 승인해 보세요.';
    else if (posts.some(p => p.edited_at && p.status === 'published')) message = '승인한 내용을 친구 화면에서 확인해 보세요.';
    if (Practice.friend) message = Practice.linked
      ? '글쓴이가 고친 글은 다시 승인하면 여기에 나타나요.'
      : '글쓴이 탭을 열어 두세요. 연결이 끊어지면 친구 화면을 다시 열어 주세요.';
    $('#practice-step').textContent = message;
  }

  function render() {
    const mine = page === 'mine';
    const cloud = page === 'cloud';
    document.querySelectorAll('nav a').forEach(a => {
      if (a.hash === '#' + page) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
    document.title = '용돈톡톡 · ' + tabs[page];
    $('#section-title').textContent = tabs[page];
    $('#section-title').className = mine ? 'mine-title' : 'sr';
    $('#cloud-panel').hidden = !cloud || failed;
    $('.hero').hidden = page !== 'board' || Practice.active;
    $('#try-practice').hidden = !Service.demo || Practice.active || location.protocol === 'file:' ||
      !window.BroadcastChannel || !window.crypto?.randomUUID;
    if (Practice.active) showPractice();
    $('#demo-badge').hidden = !Service.demo && !Service.shared;
    $('#account').hidden = false;
    if (Service.shared) {
      $('#demo-badge').textContent = '공개 연습장';
      $('#account').className = 'secondary';
      $('#account').textContent = '주소 복사';
      $('.intro p').textContent = '메모를 눌러 누구나 글을 고칠 수 있어요.';
    }
    $('#review').hidden = !Service.moderator;
    $('#write').disabled = !ready;
    $('#account').disabled = !ready;
    if (Service.loggedIn) {
      $('#account').className = 'secondary';
      $('#account').innerHTML = icon('logout') + '로그아웃';
    }
    if (cloud) drawCloud();
    $('#notice').hidden = Service.allowed || mine || failed;
    $('#notice').textContent = '지금은 예시 글이에요. 카카오로 로그인하면 친구들의 실제 고민을 볼 수 있어요.';
    if (Service.shared) {
      $('#notice').hidden = false;
      $('#notice').textContent = failed ? '공용 게시판과 연결이 끊겼어요. 다시 연결하고 있어요.' :
        mine ? (Service.temporary ? '브라우저 저장이 꺼져 있어 새로고침하면 내 글 표시와 삭제 권한이 사라져요.' :
          '이 브라우저에서 처음 쓴 글이에요. 다른 사람도 이 글을 고칠 수 있어요.') :
        '저장하면 모두에게 바로 공개돼요. 이름이나 연락처 없이 가상의 이야기만 적어 주세요.';
    }
    filters.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.topic === category));
    const q = search.value.toLowerCase().trim();
    const filtered = posts.filter(p =>
      (mine ? p.mine : p.status === 'published') &&
      (!category || category === p.category) &&
      (!word || Board.keywords(p).includes(word)) &&
      (!q || (p.title + ' ' + p.body).toLowerCase().includes(q))
    );
    filtered.sort((a, b) => {
      if ($('#sort').value === 'popular' && a.hearts !== b.hearts) return b.hearts - a.hearts;
      const diff = Date.parse(b.edited_at || b.created_at) - Date.parse(a.edited_at || a.created_at);
      return $('#sort').value === 'oldest' ? -diff : diff;
    });

    const summary = $('#summary');
    summary.innerHTML = word || q
      ? `${word ? '<button id="clear-word">' + esc(word) + icon('close') + '</button>' : ''}
        ${q ? '“' + esc(search.value.trim()) + '”' : ''} 고민 ${filtered.length}개` : '';
    notes.innerHTML = filtered.slice(0, limit).map(note).join('');
    notes.setAttribute('aria-busy', 'false');
    $('#more').hidden = filtered.length <= limit;
    const empty = $('#empty');
    empty.hidden = !!filtered.length;
    if (!filtered.length) {
      let [msg, label, action] = (q || category || word)
        ? ['찾는 고민이 아직 없어요.', '전체 보기', 'reset']
        : [mine ? '아직 내가 쓴 글이 없어요.' : '첫 번째 고민을 남겨 보세요!', '고민 남기기', 'write'];
      if (mine && !Service.allowed) [msg, label, action] = ['로그인하면 내가 쓴 고민을 볼 수 있어요.', '카카오 로그인', 'login'];
      if (Practice.friend && !q && !category && !word) {
        [msg, label, action] = ['아직 승인된 글이 없어요.', '게시판 다시 보기', 'reset'];
      }
      if (failed) [msg, label, action] = ['게시판을 열지 못했어요.', '다시 시도', 'reload'];
      empty.innerHTML = `<p>${msg}</p><button data-action="${action}" class="${action === 'login' ? 'kakao' : 'secondary'}">
        ${action === 'login' ? icon('kakao') : ''}${label}</button>`;
    }
    $('#mode').textContent = Service.shared ? '공개 연습장 · 로그인 없이 함께 쓰고 고쳐요.' :
      Practice.active ? '수정·승인 체험 · 이 브라우저의 연습 화면끼리만 연결돼요.' : Service.demo
      ? (Service.temporary ? '체험판 · 새로고침하면 글이 사라져요.' : '체험판 · 예시 글과 이 탭에만 저장되는 내 글이에요.')
      : '용돈톡톡 · 카카오 인증 게시판';
  }

  async function refresh(background = false) {
    if (loading) return;
    loading = true;
    let repaint = true;
    try {
      pendingRead = Service.list();
      const next = await pendingRead;
      if (background && !failed && !Practice.active && JSON.stringify(next) === JSON.stringify(posts)) repaint = false;
      posts = next;
      failed = false;
    } catch (err) {
      if (!failed) toast(err.message);
      failed = true;
      posts = [];
    } finally {
      loading = false;
      if (repaint) render();
      if (modal.open && modal.className === 'detail' && currentPost) {
        const latest = posts.find(p => p.id === currentPost.id);
        if (!latest) {
          modal.close();
          if (!failed) toast('글이 수정되었거나 더 이상 공개되지 않아요.');
        } else if (latest.revision !== currentPost.revision || latest.hearts !== currentPost.hearts) {
          detail(latest);
        }
      }
      if (syncPending) scheduleSync();
    }
  }

  function scheduleSync() {
    syncPending = true;
    if (syncTimer) return;
    syncTimer = setTimeout(() => {
      syncTimer = null;
      if (busy || loading || (document.hidden && !Practice.friend)) return;
      if (modal.open && modal.className !== 'detail') return;
      syncPending = false;
      refresh(true);
    }, 180);
  }

  function reset() {
    category = word = search.value = '';
    limit = 12;
    $('#search-box').hidden = true;
    $('#search-toggle').setAttribute('aria-expanded', 'false');
    filters.scrollLeft = 0;
    $('#sort').value = 'recent';
  }

  function navigate(next) {
    if (location.hash !== '#' + next) history.pushState(null, '', '#' + next);
    page = next;
    reset();
    render();
    window.scrollTo(0, 0);
  }

  function show(title, markup, type = '') {
    modal.className = type;
    modal.innerHTML = `<button aria-label="닫기" class="close" data-action="close">${icon('close')}</button>
      <h2 id="dialog-title">${esc(title)}</h2>${markup}<p id="error" role="alert"></p>`;
    if (!modal.open) modal.showModal();
    modal.scrollTop = 0;
    if (modal.querySelector('[autofocus]')) modal.querySelector('[autofocus]').focus();
    else modal.querySelector('.close').focus();
  }

  function privacy() {
    const link = window.BOARD_CONFIG?.privacyUrl;
    return /^https:\/\//.test(link)
      ? `<a href="${esc(link)}" target="_blank" rel="noopener noreferrer">보호자 안내와 개인정보 처리방침 ↗</a>` : '';
  }

  function loginPrompt() {
    if (Service.demo) {
      show('지금은 체험판이에요', `<p>카카오 로그인이 연결되기 전이에요. 예시 글을 읽고 메모를 써 볼 수 있어요.</p>
        <p>체험판에서 쓴 글은 이 탭에서만 보여요. 다른 사람에게 전송되지 않아요.</p>
        <button class="primary wide" data-action="write">${icon('pen')}고민 써 보기</button>`);
      return;
    }
    show('카카오로 시작해요', `<p>친구들의 글을 읽고 내 고민을 나누려면 카카오 로그인이 필요해요. 글에는 동물 별명만 표시돼요.</p>
      <p>만 14세 미만이라면 보호자와 함께 이용 안내를 읽고, 운영자가 안내한 동의 절차를 먼저 마쳐 주세요.</p>${privacy()}
      <button class="kakao wide" data-action="kakao">${icon('kakao')}카카오 로그인</button>`);
  }

  function guide() {
    if (Service.shared) {
      show('공개 연습장 이용하기', `<p>로그인 없이 누구나 글을 읽고 고칠 수 있어요. 저장한 내용은 다른 기기에서도 보여요.</p>
        <p>가상의 이야기만 적어 주세요. 이름, 학교, 반, 연락처, 계좌번호는 적지 마세요.</p>
        <p>처음 쓴 브라우저에서만 글을 지울 수 있어요. 브라우저 데이터를 지우면 지울 권한도 사라져요. 불편한 글은 이 화면에서 숨길 수 있어요.</p>
        <button class="primary wide" data-action="close">알겠어요</button>`);
      return;
    }
    show('안전하게 이용하기', `<p>이름, 학교, 반, 전화번호, 계좌번호, 아이디는 쓰지 마세요. 다른 사람의 정보도 소중해요.</p>
      <p>${Practice.active ? '이 브라우저 안에서만 연습해요. 실제 친구나 운영자에게는 전송되지 않아요.' : Service.demo ? '지금은 체험판이에요. 이 탭을 닫으면 연습한 글과 공감이 사라져요.' :
      '카카오로 로그인한 친구들이 운영자가 확인한 글을 볼 수 있어요. 불편한 글은 눌러서 신고해 주세요. 함께 쓰는 기기에서는 꼭 로그아웃하세요.'}</p>
      <p>내가 쓴 글을 누르면 고치거나 지울 수 있어요.</p>${privacy()}
      <button class="primary wide" data-action="close">알겠어요</button>`);
  }

  function compose(post = null) {
    if (Practice.friend) return;
    if (!Service.allowed) return loginPrompt();
    currentPost = post;
    const choices = Object.entries(topics).map(([key, label]) =>
      `<option value="${key}" ${post?.category === key ? 'selected' : ''}>${label}</option>`).join('');
    show(post ? '고민 고치기' : '고민 남기기', `
      <div class="safety">${icon('shield')}이름, 학교, 연락처는 쓰지 않기로 해요!</div>
      <form id="editor" autocomplete="off">
        <label for="title">제목</label>
        <input id="title" placeholder="어떤 고민이 있나요?" maxlength="36" value="${esc(post?.title || '')}" required autofocus>
        <div class="field-row"><label for="body">나의 고민</label><span id="count"></span></div>
        <textarea id="body" placeholder="용돈에 대한 이야기를 자유롭게 적어 보세요." maxlength="500" required>${esc(post?.body || '')}</textarea>
        <div class="field-row"><label for="category">주제</label>
          <select id="category"><option value="">자동 추천</option>${choices}</select>
        </div>
        <p class="hint">${Service.shared ? '가상의 이야기만 써 주세요. 바로 공개되고 누구나 고칠 수 있어요.' :
          Practice.active ? '연습 글은 이 브라우저에서 승인한 뒤 친구 화면에 보여요.' :
          Service.demo ? '체험판에서는 이 탭에만 저장돼요.' : post ? '고치면 다시 승인될 때까지 친구에게 보이지 않아요.' : '운영자가 확인한 뒤 동물 별명으로 게시돼요.'}
          ${post && !Practice.active ? '글을 고치면 공감 수가 초기화돼요.' : ''}</p>
        <button class="primary wide">${icon('check')}${post ? '고친 내용 저장' : Service.shared ? '게시판에 올리기' : Practice.active ? '연습 글 저장' : Service.demo ? '체험 글 붙이기' : '확인 요청하기'}</button>
      </form>`, 'compose');
    const update = () => {
      $('#count').textContent = $('#body').value.length + ' / 500';
      const suggestion = Board.suggest($('#title').value, $('#body').value);
      $('#category').options[0].textContent = '자동 추천 · ' + topics[suggestion];
      $('#error').textContent = '';
    };
    $('#editor').addEventListener('input', update);
    $('#editor').addEventListener('submit', event => {
      event.preventDefault();
      const title = $('#title').value.trim();
      const body = $('#body').value.trim();
      const message = Board.check(title, body);
      if (message) { $('#error').textContent = message; return; }
      const topic = $('#category').value || Board.suggest(title, body);
      perform(async () => {
        await Service.save({title, body, category: topic}, post);
        modal.close();
        navigate(Service.shared || (Service.demo && !Practice.active) ? 'board' : 'mine');
        await refresh();
        if (!failed) toast(Service.shared ? '공용 게시판에 저장했어요!' : Practice.active ? '저장했어요. 운영자 체험에서 승인해 보세요.' :
          Service.demo ? '이 탭에 메모를 붙였어요!' : '운영자에게 보냈어요. 확인이 끝나면 게시돼요.');
      });
    });
    update();
  }

  function detail(p) {
    currentPost = p;
    const published = p.status === 'published';
    const status = {pending: '운영자가 확인하고 있어요. 지금은 친구들에게 보이지 않아요.', hidden: '비공개 글이에요. 내용을 고쳐서 다시 보낼 수 있어요.'};
    show(p.title, `<div class="meta">${tag(p)}${postTime(p)}</div>
      <p class="full-story">${esc(p.body)}</p>
      <div class="byline">${avatar(p.avatar)}${published ? heartButton(p) : ''}</div>
      ${published ? '' : '<p class="hint">' + status[p.status] + '</p>'}
      <div class="detail-tools" ${Practice.friend ? 'hidden' : ''}>
        ${p.mine || Service.shared ? '<button data-action="edit">고치기</button>' : ''}
        ${p.mine ? '<button data-action="delete">지우기</button>' :
          '<button data-action="report">' + icon('flag') + (Service.demo || Service.shared ? '이 글 숨기기' : '신고하기') + '</button>'}</div>`, 'detail');
  }

  async function perform(task) {
    if (busy) return;
    if (loading && Service.shared) {
      busy = true;
      try { await pendingRead; } catch { return; } finally { busy = false; }
    }
    if (loading) {
      const msg = '새 글을 불러오고 있어요. 잠시 후 다시 눌러 주세요.';
      if (modal.open) $('#error').textContent = msg;
      else toast(msg);
      return;
    }
    busy = true;
    modal.setAttribute('aria-busy', 'true');
    try { await task(); }
    catch (error) {
      if (Service.shared) scheduleSync();
      if (modal.open) $('#error').textContent = error.message;
      else toast(error.message);
    } finally {
      modal.removeAttribute('aria-busy');
      busy = false;
      if (syncPending) scheduleSync();
    }
  }

  function confirmStory(remove) {
    if (!Service.allowed) return loginPrompt();
    const hide = Service.demo || Service.shared;
    const title = remove ? '이 글을 지울까요?' : (hide ? '이 글을 숨길까요?' : '이 글을 신고할까요?');
    const info = remove ? '한 번 지우면 되돌릴 수 없어요.' :
      (hide ? '이 탭의 게시판에서 사라져요.' : '내 게시판에서 사라지고 운영자에게 알려요.');
    show(title, `<p>${info}</p><button class="primary wide" data-action="${remove ? 'remove' : 'hide'}">
      ${remove ? '지우기' : hide ? '숨기기' : '신고하기'}</button>`);
  }

  async function react(id) {
    if (!Service.allowed) return loginPrompt();
    const post = posts.find(p => p.id === id);
    if (!post) return;
    await perform(async () => {
      post.hearts = await Service.heart(post);
      post.liked = !post.liked;
      Service.rememberHeart();
      render();
      if (modal.open) {
        modal.querySelector('.heart').outerHTML = heartButton(post);
        modal.querySelector('.heart').focus({preventScroll: true});
      } else notes.querySelector(`[data-heart="${id}"]`)?.focus({preventScroll: true});
    });
  }

  async function reviewQueue() {
    const pending = await Service.queue();
    const post = pending[0];
    if (!post) {
      show('검토함', '<p>확인할 글이 없어요.</p><button class="primary wide" data-action="close">닫기</button>');
      return;
    }
    show(post.reports ? '신고된 글 · ' + post.reports + '건' : '공개 전 검토', [
      '<div class="meta">', tag(post), '검토할 글 ' + pending.length + (pending.length === 50 ? '개 이상' : '개'), '</div>',
      '<h3>', esc(post.title), '</h3>',
      '<p class="full-story">', esc(post.body), '</p>',
      '<p class="hint">개인정보, 외부 연락 유도, 광고, 괴롭힘이 없는지 확인해 주세요.</p>',
      '<div class="review-buttons"><button class="secondary" id="reject">비공개</button>',
      '<button class="primary" id="approve">', post.reports ? '공개 유지' : '게시 승인', '</button></div>'
    ].join(''), 'detail review');
    const decide = publish => perform(async () => {
      await Service.review(post, publish);
      await refresh();
      if (Practice.active) {
        modal.close();
        toast(publish ? '승인했어요. 친구 화면에서 확인해 보세요.' : '연습 글을 비공개로 바꿨어요.');
        return;
      }
      await reviewQueue();
    });
    $('#approve').onclick = () => decide(true);
    $('#reject').onclick = () => decide(false);
  }

  $('#review').onclick = () => perform(reviewQueue);
  $('#practice-review').onclick = () => perform(reviewQueue);
  $('#practice-write').onclick = () => compose();

  const actions = {
    close: () => modal.close(), login: loginPrompt, kakao: () => perform(Service.login),
    write: () => compose(), edit: () => compose(currentPost), delete: () => confirmStory(true),
    report: () => confirmStory(false), reload: () => location.reload(),
    reset: () => { reset(); render(); },
    logout: () => perform(Service.logout),
    remove: () => finishStory(true), hide: () => finishStory(false)
  };

  function finishStory(remove) {
    perform(async () => {
      if (remove) await Service.remove(currentPost.id,currentPost.revision);
      else await Service.report(currentPost.id);
      modal.close();
      await refresh();
      if (!failed) toast(remove ? '글을 지웠어요.' : (Service.demo || Service.shared ? '글을 숨겼어요.' : '운영자에게 알렸어요.'));
    });
  }

  document.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (button) {
      const data = button.dataset;
      if (data.action) actions[data.action]();
      if (data.open) detail(posts.find(p => p.id === data.open));
      if (data.heart) react(data.heart);
      if (data.topic !== undefined) {
        category = data.topic;
        limit = 12;
        render();
      }
      if (data.keyword) {
        const next = word === data.keyword ? '' : data.keyword;
        reset();
        word = next;
        render();
        if (next) $('.toolbar').scrollIntoView({block: 'start'});
      }
      if (button.id === 'clear-word') { word = ''; render(); }
    }
    const link = event.target.closest('nav a, .brand, .skip');
    if (link) {
      event.preventDefault();
      navigate(link.hash.slice(1));
      if (link.classList.contains('skip')) filters.firstElementChild.focus();
    }
    if (event.target === modal && !busy && !modal.querySelector("form")) {
      const box = modal.getBoundingClientRect();
      if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) modal.close();
    }
  });

  modal.addEventListener('cancel', e => { if (busy) e.preventDefault(); });
  modal.addEventListener('close', () => {
    if (modal.open) return;
    currentPost = null;
    modal.innerHTML = '';
    if (syncPending) scheduleSync();
  });
  window.addEventListener('hashchange', () => navigate(activePage()));
  async function copyAddress() {
    const url = location.origin + location.pathname;
    try {
      await navigator.clipboard.writeText(url);
      toast('게시판 주소를 복사했어요. 다른 기기에서 열어 보세요.');
    } catch {
      show('게시판 주소', `<p>아래 주소를 복사해서 함께 열어 보세요.</p><input aria-label="게시판 주소" readonly value="${esc(url)}">`);
      $('dialog input').select();
    }
  }
  $('#account').onclick = () => Service.shared ? copyAddress() : Practice.active ? location.assign(location.pathname) : Service.loggedIn
    ? show('로그아웃할까요?', '<p>이 탭에서 용돈톡톡 이용을 마쳐요.</p><button class="primary wide" data-action="logout">로그아웃</button>')
    : loginPrompt();
  $('#guide').onclick = guide;
  $('#write').onclick = () => compose();
  $('#sort').onchange = () => { limit = 12; render(); };
  $('#more').onclick = () => { limit += 12; render(); };
  $('#search-toggle').onclick = () => {
    const box = $('#search-box');
    box.hidden = !box.hidden;
    $('#search-toggle').setAttribute('aria-expanded', !box.hidden);
    if (box.hidden) { search.value = ''; render(); $('#search-toggle').focus(); }
    else search.focus();
  };
  $('#clear-search').onclick = () => $('#search-toggle').click();
  search.oninput = () => { limit = 12; render(); };
  search.onkeydown = e => { if (e.key === 'Escape') $('#search-toggle').click(); };

  async function start() {
    try {
      const message = await Service.init();
      ready = true;
      await refresh();
      if (message) toast(message);
      if (Service.loggedIn || Practice.active || Service.shared) {
        Service.subscribe(scheduleSync).catch(() => {
          toast('실시간 연결이 어려워 15초마다 새 글을 확인해요.');
        });
        document.addEventListener('visibilitychange', () => {
          if (!document.hidden) scheduleSync();
        });
        window.addEventListener('online', scheduleSync);
        if (Service.loggedIn) setInterval(scheduleSync, 15000);
        if (Service.shared) setInterval(scheduleSync, 3000);
      }
    } catch (error) {
      failed = true;
      render();
      $('#empty p').textContent = error.message;
    }
  }
  start();
})();
