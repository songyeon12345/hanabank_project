'use strict';

// Small drawings use the same outlines as the piglet and coin.
const Art = (() => {
  const paths = {
    board: '<rect x="3" y="3" width="7" height="7" rx="1.7"/><rect x="14" y="3" width="7" height="7" rx="1.7"/><rect x="3" y="14" width="7" height="7" rx="1.7"/><rect x="14" y="14" width="7" height="7" rx="1.7"/>',
    cloud: '<path d="M6 19a4.7 4.7 0 0 1-.7-9.3 6.6 6.6 0 0 1 12.9-1A5.2 5.2 0 0 1 18 19Z"/>',
    user: '<circle cx="12" cy="7.5" r="4.5"/><path d="M4 21v-1.2C4 12.5 20 12.5 20 19.8V21Z"/>',
    kakao: '<path stroke="none" fill="#000" d="M12 2.3C5.9 2.3 1 6.2 1 11c0 3.1 2 5.7 5.2 7.3l-1 3.8c-.1.4.2.6.5.4l4.7-3a14 14 0 0 0 1.6.1c6.1 0 11-3.8 11-8.6S18.1 2.3 12 2.3Z"/>',
    pen: '<path d="m4 15-1 6 6-1L21 8c1-1-4-6-5-5Z"/><path d="m13.2 6 5 5M4 15l5 5"/>',
    search: '<circle cx="10.5" cy="10.5" r="7.2"/><path d="m16 16 5 5"/>',
    down: '<path d="m6 9 6 6 6-6"/>',
    close: '<path d="m6 6 12 12M6 18 18 6"/>',
    heart: '<path d="M12 20.7 3.8 13C-3.1 5.6 6.7-.7 12 6.4 17.3-.7 27.1 5.6 20.2 13Z"/>',
    shield: '<path d="M4 5 12 2l8 3v6q0 7-8 11-8-4-8-11Z"/><path d="m8.5 12 2.5 2.5 5-5"/>',
    logout: '<path d="M11 3H4v18h7m-1-9h12m-5-5 5 5-5 5"/>',
    flag: '<path d="M5 22V4c4-5 11 5 15 0v10c-5 5-10-5-15 0"/>',
    check: '<path d="m4 12 5 5L20 6"/>',
    amount: '<circle cx="12" cy="12" r="10" fill="#ffc339"/><circle cx="12" cy="12" r="7.2" fill="#ffe379" stroke="#ea9624"/><path d="m7.6 9 2.2 6.3L12 9l2.2 6.3L16.4 9M7 12h10" stroke="#945819" stroke-width="1.5"/>',
    saving: '<path fill="#ffabb7" d="M4 10c2-3 5-4 10-4l4-2 .1 4q2 1 2 4h2v5h-3l-1 4h-3l-1-2H9l-1 2H5l-.5-4Q2 15 4 10Z"/><path d="M3 12q-3-1-2-4m8 1h4m3 3h.3"/><path stroke="#ee607d" d="M8 16h2"/>',
    spending: '<path d="M4 8h16l2 13H2Z" fill="#a8c8ff"/><path d="M8 10V6a4 4 0 1 1 8 0v4"/><path d="M7 13v5" stroke="#fff"/>',
    holiday: '<path d="m9 8-4-5 5 1 2-2 2 2 5-1-4 5c12 10 4 14-3 14S-3 18 9 8Z" fill="#ff807c"/><path d="M8 8h8" stroke="#934459" stroke-width="2.8"/><path d="m12 11 3 4-3 4-3-4Z" fill="#ffe259" stroke-width="1"/>',
    friend: '<path d="M1 16q0-6 6-6t6 6v3H1Z" fill="#ffbd55"/><circle cx="7" cy="7" r="4" fill="#ffdb9d"/><path d="M10 18q0-6 6-6t7 6v3H10Z" fill="#7adcb7"/><circle cx="16" cy="9" r="4.6" fill="#ffdb9d"/>',
    other: '<path fill="#cdb6ff" d="M12 2C0 2-1 15 6 18l-1 4 6-3C26 20 26 2 12 2Z"/><path stroke-width="2.2" d="M7 11h.1m4.8 0h.1m4.8 0h.1"/>'
  };

  function icon(key) {
    const color = ['amount', 'saving', 'spending', 'holiday', 'friend', 'other'].includes(key);
    return `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="${color ? '#3c3543' : 'currentColor'}"
      stroke-width="${color ? 1.55 : 2.1}" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${paths[key]}</svg>`;
  }

  const animals = [
    ['씩씩한 곰돌이', '#d59865', '<circle cx="8" cy="11" r="5"/><circle cx="26" cy="11" r="5"/>', '<ellipse cx="17" cy="22" rx="5.2" ry="4.1" fill="#ffe0aa" stroke="none"/>'],
    ['깡총 토끼', '#fff9ef', '<rect x="7" y="1.5" width="7" height="16" rx="4"/><rect x="20" y="1.5" width="7" height="16" rx="4"/>','<path d="M10.5 6v4m13-4v4" stroke="#ffacb3" stroke-width="2.5"/>'],
    ['햇살 병아리', '#ffdb5b', '<path d="M14 11Q8 4 16 7Q22 1 20 11Z"/>', '<path fill="#ff9946" d="M13 21q4-4 8 0l-4 3Z"/>'],
    ['말랑 고양이', '#ffa963', '<path d="M5 16 5 5l10 5h4l10-5v11Z"/>','<path d="M14 10v3m5-3v3" stroke="#bf6d37"/>'],
    ['포동 판다', '#fff', '<g fill="#42414a"><circle cx="7" cy="11" r="5"/><circle cx="26" cy="11" r="5"/></g>', '<path d="M11 17v3m12-3v3" stroke-width="7" stroke="#55535d"/>'],
    ['초록 개구리', '#91d78b', '<circle cx="9" cy="12" r="6"/><circle cx="25" cy="12" r="6"/>',''],
    ['몽실 강아지', '#ffde9e', '<path fill="#a56748" d="M14 10C-6-3 1 37 8 22h18c7 15 14-25-6-12Z"/>',''],
    ['분홍 돼지', '#ffb4c2', '<path d="M6 15Q1-1 15 10h4Q33-1 28 15Z"/>','<ellipse cx="17" cy="22" rx="5" ry="3.6" fill="#ff8fae"/><path d="M15.5 22h.1m2.9 0h.1"/>']
  ];
  function avatar(number) {
    const [name, color, ears, mark] = animals[number % animals.length];
    return `<span class="author"><svg aria-hidden="true" viewBox="0 0 34 34" stroke="#342d35" fill="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      ${ears}<path d="M4 21c0-7 5-12 13-12s13 5 13 12c0 13-26 13-26 0Z"/>
      <path stroke="none" d="M5 18q2-10 12-9c7-1 11 4 12 9Z"/>
      ${mark}<path stroke-width="3" d="M11 18v.7m12-.7v.7"/>
      <path stroke="#fb887d" stroke-width="3" d="M8 22h1m16 0h1"/>
      ${[2,7].includes(number) ? '' : '<path d="m15.6 21 1.4 1 1.4-1m-1.4 1v1"/>'}
      </svg>${name}</span>`;
  }
  return {icon, avatar};
})();
