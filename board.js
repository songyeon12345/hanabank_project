'use strict';

const Board = (() => {
  const topics = {
    amount: '용돈 금액', saving: '저축', spending: '소비', holiday: '세뱃돈', friend: '친구', other: '기타'
  };
  const rules = [
    ['세뱃돈', 'holiday', /세뱃돈|세배돈|설날|새뱃돈/],
    ['명절', 'holiday', /명절|추석/],
    ['친구', 'friend', /친구|짝꿍|단짝/],
    ['빌린 돈', 'friend', /빌려|빌린|갚/],
    ['저축', 'saving', /저축|저금|모으|모아|모을|모았|모으기/],
    ['저금통', 'saving', /저금통/],
    ['통장', 'saving', /통장|은행|예금|적금/],
    ['절약', 'saving', /아끼|아껴|절약/],
    ['간식', 'spending', /간식|아이스크림|떡볶이|과자|젤리|빵/],
    ['문구점', 'spending', /문구|문방구|학용품|필통|스티커/],
    ['게임', 'spending', /게임|아이템|현질/],
    ['편의점', 'spending', /편의점/],
    ['선물', 'spending', /선물|생일/],
    ['쇼핑', 'spending', /쇼핑|장난감|사고\s*싶|살까|샀/],
    ['용돈 금액', 'amount', /얼마|금액|부족|올려|적어|적은|많이 받|[0-9천만백]\s*원/],
    ['일주일', 'amount', /매주|일주일|한\s*주|주마다/],
    ['한 달', 'amount', /한\s*달|매달|매월/],
    ['용돈기입장', 'other', /기입장|가계부|기록/],
    ['집안일', 'other', /집안일|심부름|청소|설거지/],
    ['부모님', 'other', /부모님|엄마|아빠/],
    ['카드', 'other', /카드/],
    ['현금', 'other', /현금|동전|지폐/],
    ['소비', 'spending', /소비|지출|충동|다 써|써 버/]
  ];

  function keywords(post) {
    const text = post.title + ' ' + post.body;
    const words = rules.filter(([, , pattern]) => pattern.test(text)).map(([tag]) => tag);
    if (!words.length) words.push(topics[post.category]);
    return words;
  }

  function suggest(title, body) {
    const scores = {};
    for (const [, topic, pattern] of rules) {
      const score = (pattern.test(title) ? 4 : 0) + (pattern.test(body) ? 1 : 0);
      if (score) scores[topic] = (scores[topic] || 0) + score;
    }
    return Object.keys(scores).sort((a, b) => scores[b] - scores[a])[0] || 'other';
  }

  // Count each story only once per keyword. Never use arbitrary user text as a label.
  function cloud(posts) {
    const counts = new Map();
    for (const post of posts) {
      if (post.status !== 'published') continue;
      for (const word of keywords(post)) counts.set(word, (counts.get(word) || 0) + 1);
    }
    return [...counts].sort((a, b) => b[1] - a[1]);
  }

  function check(title, body) {
    if (!title.trim() || !body.trim()) return '제목과 고민을 모두 적어 주세요.';
    if (title.length > 36 || body.length > 500) return '제목은 36자, 고민은 500자까지 쓸 수 있어요.';
    const text = (title + ' ' + body).normalize('NFKC').replace(/[\u200B-\u200F\uFEFF]/g, '');
    if (/(?:\d[\s.()-]*){9}|@|https?:|www\.|[a-z0-9-]+\.(?:kr|net|com|org|me)\b|카톡\s*(?:아이디|id)|[가-힣]{2,}초등학교|\d+\s*학년\s*\d+\s*반|(?:내|제)\s*이름은/i.test(text)) {
      return '이름, 학교, 연락처, 인터넷 주소는 빼고 적어 주세요.';
    }
    return '';
  }

  function examples(now = Date.now()) {
    const stories = [
      ['amount', '다들 용돈 얼마 받아요?', '저는 일주일에 5천 원을 받아요. 간식 몇 번 사 먹으면 금방 사라져요. 친구들은 얼마나 받아요?', 0, 12, 5],
      ['saving', '저금통을 자꾸 열어요', '사고 싶은 자전거가 있어서 돈을 모으고 있는데, 자꾸 저금통에 손이 가요. 꾹 참는 비법이 있나요?', 1, 8, 18],
      ['holiday', '내 세뱃돈은 어디로?', '엄마가 세뱃돈을 대신 맡아 주신대요. 이번에는 제가 직접 관리해 보고 싶은데 어떻게 말할까요?', 2, 24, 32],
      ['spending', '문구점 그냥 지나치는 법', '학교 끝나고 문구점에 가면 귀여운 스티커가 너무 많아요! 하나씩 사다 보니 용돈이 다 떨어졌어요.', 3, 15, 60],
      ['friend', '빌려준 돈, 말해도 될까요?', '친구가 내일 꼭 갚는다고 해서 돈을 빌려줬는데 일주일이 지났어요. 먼저 말하면 사이가 어색해질까요?', 5, 19, 122],
      ['spending', '게임에 써도 괜찮을까요?', '게임에서 새 옷이 나왔어요. 한 달 동안 모은 용돈으로 사고 싶은데 나중에 후회할까 봐 고민이에요.', 4, 7, 182],
      ['saving', '첫 통장을 만들고 싶어요!', '세뱃돈을 저금통에 모아 뒀어요. 이제 은행에 가서 제 통장을 만들고 싶어요. 부모님과 함께 가면 될까요?', 6, 21, 260],
      ['amount', '용돈 올려 달라고 할까?', '학년이 올라갔는데 용돈은 그대로예요. 간식도 사고 학용품도 사려니 부족해요. 얼마가 적당할까요?', 7, 14, 367],
      ['other', '용돈기입장이 어려워요', '매일 쓴 돈을 기록하고 싶은데 자꾸 잊어버려요. 친구들은 용돈기입장을 어떻게 쓰고 있나요?', 3, 5, 430],
      ['friend', '생일 선물은 얼마가 좋을까?', '단짝 친구 생일에 필통을 사 주고 싶어요. 용돈을 거의 다 써야 하는데 마음을 전할 다른 방법도 있을까요?', 1, 13, 670],
      ['holiday', '세뱃돈 반만 써도 될까요?', '설날에 받은 세뱃돈으로 장난감을 사고 싶어요. 아빠는 다 저축하라고 하시는데 반만 모으면 안 될까요?', 0, 16, 1480],
      ['saving', '간식비를 아끼고 싶어요', '편의점에 가면 아이스크림을 꼭 사 먹어요. 일주일에 두 번만 사 먹고 나머지는 저축하고 싶어요.', 2, 9, 1760],
      ['other', '집안일을 하면 용돈을 받아요?', '집에서 설거지를 도와드렸어요. 친구는 심부름을 하면 용돈을 더 받는다는데 다들 그런가요?', 6, 2, 1900],
      ['spending', '카드랑 현금 중에 뭘 쓸까?', '현금은 동전을 자꾸 잃어버리고 카드는 얼마나 썼는지 잘 모르겠어요. 어떤 게 더 편할까요?', 5, 6, 2110]
    ];
    return stories.map(([category, title, body, avatar, hearts, minutes], i) => ({
      id: 'example-' + i, title, body, category, avatar, hearts, liked: false, mine: false,
      status: 'published', created_at: new Date(now - minutes * 60000).toISOString()
    }));
  }
  return {topics, keywords, suggest, cloud, check, examples};
})();

if (typeof module !== 'undefined') module.exports = Board;
