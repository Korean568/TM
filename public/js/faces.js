// 상황에 따라 바뀌는 표정과, You 캐릭터에 입히는 사진
import * as THREE from 'three';
import { picKey } from 'shared/avatar.js';

const canvas = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
const texture = (c) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };

// ── 표정 ──────────────────────────────────────────────
// angry 공격, pain 맞음·다침, dizzy 기절, dead 죽음, scared 당하는 중, focus 해킹·치료·막기, happy 인사·댄스·이김, sad 갇힘·짐, tired 오래 뜀, blink 깜박임
export const MOODS = ['angry', 'pain', 'dizzy', 'dead', 'scared', 'focus', 'happy', 'sad', 'tired', 'blink'];
const INK = '#17181d', BONE = '#ece8da';

// 눈 하나. side: -1 화면 왼쪽, 1 오른쪽. k: 크기
function eye(g, mood, side, x, y, k, ink) {
  const line = (w, ...p) => { g.lineWidth = w * k; g.beginPath(); for (let i = 0; i < p.length; i += 2) g[i ? 'lineTo' : 'moveTo'](x + side * p[i] * k, y + p[i + 1] * k); g.stroke(); };
  const ball = (rx, ry, dy = 0) => { g.beginPath(); g.ellipse(x, y + dy * k, rx * k, ry * k, 0, 0, 7); g.fill(); };
  g.fillStyle = g.strokeStyle = ink; g.lineCap = g.lineJoin = 'round';
  if (mood === 'angry') { ball(13, 15, 8); line(13, -24, -6, 26, -32); }
  if (mood === 'pain') line(12, 20, -20, -16, 0, 20, 20);
  if (mood === 'dizzy') { g.lineWidth = 7 * k; g.beginPath(); for (let a = 0; a < 15; a += 0.3) { const r = (1.5 + a * 1.75) * k; g[a ? 'lineTo' : 'moveTo'](x + Math.cos(a * side) * r, y + Math.sin(a * side) * r); } g.stroke(); }
  if (mood === 'dead') { line(12, -18, -18, 18, 18); line(12, -18, 18, 18, -18); }
  if (mood === 'scared') { if (ink === INK) { g.fillStyle = '#ffffff'; ball(25, 28); } g.fillStyle = ink; g.lineWidth = 7 * k; g.beginPath(); g.ellipse(x, y, 25 * k, 28 * k, 0, 0, 7); g.stroke(); ball(8, 9); if (ink === INK) line(9, -18, -50, 20, -40); }
  if (mood === 'focus') { ball(13, 12, 8); line(12, -22, -14, 24, -20); }
  if (mood === 'happy') { g.lineWidth = 12 * k; g.beginPath(); g.arc(x, y + 12 * k, 22 * k, Math.PI + 0.25, -0.25); g.stroke(); }
  if (mood === 'sad') { ball(13, 17, 8); line(11, -24, -32, 24, -14); }
  if (mood === 'tired') { line(11, -22, 2, 22, 2); ball(12, 9, 10); }
  if (mood === 'blink') line(11, -18, 4, 18, 4);
}

function mouth(g, mood, y) {
  const line = (w, ...p) => { g.lineWidth = w; g.beginPath(); for (let i = 0; i < p.length; i += 2) g[i ? 'lineTo' : 'moveTo'](p[i], p[i + 1]); g.stroke(); };
  g.fillStyle = g.strokeStyle = INK; g.lineCap = g.lineJoin = 'round';
  if (mood === 'angry') { g.fillStyle = '#ffffff'; g.lineWidth = 8; g.beginPath(); g.moveTo(92, y + 16); g.lineTo(100, y - 14); g.lineTo(156, y - 14); g.lineTo(164, y + 16); g.closePath(); g.fill(); g.stroke(); line(5, 97, y + 1, 159, y + 1); for (const x of [114, 128, 142]) line(5, x, y - 12, x, y + 14); }
  if (mood === 'pain') { g.fillStyle = '#ffffff'; g.lineWidth = 8; g.beginPath(); g.roundRect(90, y - 15, 76, 32, 12); g.fill(); g.stroke(); line(5, 92, y + 1, 164, y + 1); for (const x of [109, 128, 147]) line(5, x, y - 13, x, y + 15); }
  if (mood === 'dizzy') line(10, 88, y, 101, y - 10, 115, y + 4, 128, y - 8, 142, y + 4, 155, y - 10, 168, y);
  if (mood === 'dead') line(10, 104, y + 4, 152, y + 4);
  if (mood === 'scared') { g.beginPath(); g.ellipse(128, y + 6, 24, 27, 0, 0, 7); g.fill(); g.fillStyle = '#ff6b6b'; g.beginPath(); g.ellipse(128, y + 20, 14, 9, 0, 0, 7); g.fill(); }
  if (mood === 'focus') line(10, 112, y, 148, y);
  if (mood === 'happy') { g.beginPath(); g.moveTo(80, y - 20); g.quadraticCurveTo(128, y - 10, 176, y - 20); g.quadraticCurveTo(168, y + 34, 128, y + 34); g.quadraticCurveTo(88, y + 34, 80, y - 20); g.fill(); g.fillStyle = '#ff6b6b'; g.beginPath(); g.ellipse(128, y + 20, 24, 11, 0, 0, 7); g.fill(); }
  if (mood === 'sad') { g.lineWidth = 11; g.beginPath(); g.arc(128, y + 36, 38, Math.PI + 0.55, -0.55); g.stroke(); }
  if (mood === 'tired') { g.beginPath(); g.ellipse(128, y + 4, 22, 17, 0, 0, 7); g.fill(); g.fillStyle = '#6cc5f5'; g.beginPath(); g.moveTo(214, 52); g.quadraticCurveTo(236, 86, 214, 90); g.quadraticCurveTo(192, 86, 214, 52); g.fill(); } // 땀방울
}

// 어릿광대의 분장: 눈 아래 마름모, 빨간 볼과 코
export function jesterPaint(g) {
  for (const [x, c] of [[90, '#7a2fc4'], [166, '#1f9d6b']]) { g.fillStyle = c; g.beginPath(); g.moveTo(x, 40); g.lineTo(x + 24, 98); g.lineTo(x, 158); g.lineTo(x - 24, 98); g.fill(); g.fillStyle = '#fbf3ea'; g.beginPath(); g.ellipse(x, 98, 18, 28, 0, 0, 7); g.fill(); }
  g.fillStyle = '#e0243a'; for (const [x, y, r] of [[128, 136, 15], [46, 156, 17], [210, 156, 17]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
  g.fillStyle = INK;
}

// face: 캐릭터의 얼굴 종류, base(): 원래 얼굴을 그린 그림
const moods = new Map();
export function moodTexture(face, mood, base) {
  const key = `${face}:${mood}`;
  if (moods.has(key)) return moods.get(key);
  const [c, g] = canvas(256);
  if (face === 'skull') { // 해골: 눈구멍 속에서 눈이 바뀜
    g.drawImage(base(), 0, 0);
    if (mood !== 'blink') for (const s of [-1, 1]) { g.fillStyle = INK; g.beginPath(); g.ellipse(128 + s * 44, 104, 35, 40, 0, 0, 7); g.fill(); eye(g, mood, s, 128 + s * 44, 104, 0.82, BONE); }
    if (['pain', 'scared', 'happy', 'tired'].includes(mood)) { g.fillStyle = INK; g.beginPath(); g.ellipse(128, 206, 38, 22, 0, 0, 7); g.fill(); } // 입을 벌림
  } else if (face === 'alien') { // 까만 눈 속에서 눈빛이 바뀜
    if (mood !== 'blink') for (const s of [-1, 1]) { g.fillStyle = '#0b0d12'; g.beginPath(); g.ellipse(128 + s * 48, 106, 34, 46, s * 0.55, 0, 7); g.fill(); eye(g, mood, s, 128 + s * 46, 106, 0.72, '#d6ff5c'); } else for (const s of [-1, 1]) eye(g, mood, s, 128 + s * 46, 106, 1.2, INK);
    mouth(g, mood, 194);
  } else if (face === 'glitch') { // 화면에 그린 얼굴. 분홍과 하늘색이 어긋나 있음
    for (const [dx, c] of [[-6, '#ff3dbb'], [3, '#22e6ff']]) { for (const s of [-1, 1]) eye(g, mood, s, 128 + s * 42 + dx, 100, 1, c); g.fillStyle = g.strokeStyle = c; g.lineWidth = 10; g.beginPath(); if (mood === 'happy') g.arc(128 + dx, 152, 36, 0.3, Math.PI - 0.3); else if (mood === 'angry' || mood === 'pain' || mood === 'dizzy') for (let i = 0; i < 6; i++) g[i ? 'lineTo' : 'moveTo'](88 + i * 16 + dx, 176 + (i % 2) * 14); else if (mood === 'scared' || mood === 'tired') g.rect(112 + dx, 166, 32, 28); else if (mood === 'sad') g.arc(128 + dx, 210, 34, Math.PI + 0.5, -0.5); else { g.moveTo(96 + dx, 180); g.lineTo(160 + dx, 180); } g.stroke(); }
  } else if (face === 'shades') { // 선글라스를 써서 입만 보임 (눈은 lensTexture)
    if (mood === 'blink') g.drawImage(base(), 0, 0); else mouth(g, mood, 182);
  } else if (mood === 'blink' && face === 'stitch') { g.drawImage(base(), 0, 0); // 단추 눈은 깜박이지 않음
  } else if (mood === 'blink') {
    g.drawImage(base(), 0, 0);
    g.clearRect(50, 52, 156, 86);
    if (face === 'scientist') { g.strokeStyle = INK; g.lineWidth = 11; for (const x of [88, 168]) { g.beginPath(); g.arc(x, 114, 33, 0, 7); g.stroke(); } g.lineWidth = 10; g.beginPath(); g.moveTo(121, 110); g.lineTo(135, 110); g.stroke(); }
    for (const s of [-1, 1]) eye(g, mood, s, 128 + s * (face === 'laugh' || face === 'suspect' ? 38 : 40), 106, 1, INK);
  } else {
    if (face === 'jester') jesterPaint(g);
    const y = face === 'scientist' ? 112 : face === 'ninja' ? 104 : 98;
    for (const s of [-1, 1]) eye(g, mood, s, 128 + s * 40, y, face === 'scientist' ? 0.8 : face === 'ninja' ? 0.85 : 1, INK);
    if (face === 'scientist') { g.strokeStyle = INK; g.lineWidth = 11; for (const x of [88, 168]) { g.beginPath(); g.arc(x, 114, 35, 0, 7); g.stroke(); } g.lineWidth = 10; g.beginPath(); g.moveTo(123, 110); g.lineTo(133, 110); g.stroke(); }
    if (face !== 'ninja') mouth(g, mood, face === 'scientist' ? 190 : 182);
  }
  const t = texture(c);
  moods.set(key, t);
  return t;
}

// 선글라스를 쓴 캐릭터는 렌즈에 눈 모양이 비침
export function lensTexture(mood) {
  const key = `lens:${mood}`;
  if (!moods.has(key)) {
    const [c, g] = canvas(256, 68);
    for (const s of [-1, 1]) eye(g, mood, s, 128 + s * 69, mood === 'angry' ? 42 : mood === 'sad' ? 40 : 34, mood === 'scared' ? 0.9 : 1, '#e8f1ff');
    moods.set(key, texture(c));
  }
  return moods.get(key);
}

// ── You에 입히는 사진 ─────────────────────────────────────
// 사진은 몸의 각 면을 모은 256×256 그림 한 장으로 바꿔서 저장함 (avatar-photo.js가 만듦). 여기는 각 면이 놓인 자리 [x, y, 가로, 세로]
export const CELLS = {
  head: { front: [0, 0, 64, 64], back: [0, 64, 64, 64], right: [0, 128, 64, 64], left: [64, 128, 64, 64], top: [0, 192, 64, 64] },
  torso: { front: [64, 0, 64, 64], back: [64, 64, 64, 64], right: [128, 128, 32, 64], left: [160, 128, 32, 64] },
  armR: { front: [128, 0, 32, 64], back: [128, 64, 32, 64], right: [192, 128, 32, 64], left: [128, 192, 32, 64] },
  armL: { front: [160, 0, 32, 64], back: [160, 64, 32, 64], left: [224, 128, 32, 64], right: [160, 192, 32, 64] },
  legR: { front: [192, 0, 32, 64], back: [192, 64, 32, 64], right: [64, 192, 32, 64], left: [192, 192, 32, 64] },
  legL: { front: [224, 0, 32, 64], back: [224, 64, 32, 64], left: [96, 192, 32, 64], right: [224, 192, 32, 64] },
};
const SIDES = ['left', 'right', 'top', 'bottom', 'front', 'back']; // BoxGeometry의 면 순서: +x(캐릭터 왼쪽), -x, +y, -y, +z, -z
const size = { head: [1.24, 1.2, 1.24], torso: [2, 2, 1], armR: [0.98, 2, 0.98], armL: [0.98, 2, 0.98], legR: [0.98, 2, 0.98], legL: [0.98, 2, 0.98] };
const geos = {};
export function picGeometry(part) {
  if (geos[part]) return geos[part];
  const g = new THREE.BoxGeometry(...size[part]), uv = g.attributes.uv, C = CELLS[part];
  SIDES.forEach((side, f) => {
    let [x, y, w, h] = C[side] ?? C.front;
    if (!C[side]) { y += side === 'top' ? 1 : h - 3; h = 2; } // 위아래 면은 앞면 끝의 색
    for (let i = f * 4; i < f * 4 + 4; i++) uv.setXY(i, (x + 0.5 + uv.getX(i) * (w - 1)) / 256, 1 - (y + 0.5 + (1 - uv.getY(i)) * (h - 1)) / 256);
  });
  return (geos[part] = g);
}

const pics = new Map(); // 이름표 → 그림
export const picOf = (key) => pics.get(key);
// 사진을 받아 둠. 다 읽으면 이름표를 돌려줌
export async function addPic(data) {
  const key = picKey(data);
  if (pics.has(key)) return key;
  const img = new Image(); img.src = data;
  await img.decode();
  const t = new THREE.Texture(img); t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true;
  pics.set(key, t);
  dispatchEvent(new CustomEvent('pic', { detail: key }));
  return key;
}
