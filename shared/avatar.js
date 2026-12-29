// 아바타 꾸미기 선택지. 서버는 번호가 올바른지 확인하고, 클라이언트는 화면에 그립니다.
export const LOOK = {
  skin: ['#f5cd30', '#ffd9b8', '#e0a878', '#a5694a', '#6b4330', '#9fd3ff', '#a7e08a', '#e8e8ea'],
  shirt: ['#0d69ac', '#c4281c', '#2f9e44', '#f59f00', '#7048e8', '#e64980', '#20242e', '#f1f3f5'],
  pants: ['#4b974b', '#1f2a44', '#5c4033', '#6c757d', '#101218', '#a61e4d', '#0b7285', '#e9d8a6'],
  hat: ['없음', '중절모', '야구모자', '왕관', '비니', '블록 머리', '고깔'],
  face: ['미소', '활짝', '무표정', '의심', '선글라스'],
};

export const LOOK_KEYS = Object.keys(LOOK);

export function cleanLook(raw) {
  const out = {};
  for (const k of LOOK_KEYS) {
    const v = raw?.[k];
    out[k] = Number.isInteger(v) && v >= 0 && v < LOOK[k].length ? v : 0;
  }
  return out;
}

export function randomLook() {
  return Object.fromEntries(LOOK_KEYS.map((k) => [k, Math.floor(Math.random() * LOOK[k].length)]));
}
