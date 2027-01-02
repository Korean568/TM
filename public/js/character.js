// 블록 캐릭터: 머리, 몸통, 팔다리 6조각 + 겉모습(얼굴, 옷 그림, 모자)
import * as THREE from 'three';
import { styleOf } from 'shared/avatar.js';
import { jesterPaint, lensTexture, moodTexture, picGeometry, picOf } from './faces.js';
import { animChar, newMotion } from './motion.js';
import { makeProp } from './props.js';
import { ACTIONS, FLINCH, HOLDS, flinch, stunned, wounded } from './moves.js';
import { killerPose } from './kill.js';

const BUFFER = 170; // 남의 움직임은 이만큼 늦게 그려서 끊김 없이 이어 붙임 (낚시 게임과 같은 값)

function beveledBox(w, h, d, r = 0.07) {
  const s = new THREE.Shape();
  const x = w / 2 - r, y = h / 2 - r;
  s.moveTo(-x, -y); s.lineTo(x, -y); s.lineTo(x, y); s.lineTo(-x, y); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: d - r * 2, bevelEnabled: true, bevelSize: r, bevelThickness: r, bevelSegments: 1, curveSegments: 1 });
  g.translate(0, 0, -(d / 2 - r));
  return g;
}

const headShape = () => {
  const r = 0.62, h = 0.6, b = 0.2, pts = [new THREE.Vector2(0, -h)];
  for (let i = 0; i <= 5; i++) { const a = -Math.PI / 2 + (i / 5) * Math.PI / 2; pts.push(new THREE.Vector2(r - b + Math.cos(a) * b, -h + b + Math.sin(a) * b)); }
  for (let i = 0; i <= 5; i++) { const a = (i / 5) * Math.PI / 2; pts.push(new THREE.Vector2(r - b + Math.cos(a) * b, h - b + Math.sin(a) * b)); }
  pts.push(new THREE.Vector2(0, h));
  return new THREE.LatheGeometry(pts, 28);
};

const G = {
  torso: beveledBox(2, 2, 1),
  limb: beveledBox(0.98, 2, 0.98),
  head: headShape(),
  face: new THREE.CylinderGeometry(0.632, 0.632, 0.96, 20, 1, true, -0.85, 1.7),
  art: new THREE.PlaneGeometry(1.86, 1.86),
  cube: new THREE.BoxGeometry(1, 1, 1),
};

const faceCache = {};
function faceTexture(i) {
  if (faceCache[i]) return faceCache[i];
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = g.strokeStyle = '#17181d';
  g.lineCap = g.lineJoin = 'round';
  const eye = (x, y = 96, rx = 13, ry = 23) => { g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill(); };
  const line = (w, ...p) => { g.lineWidth = w; g.beginPath(); g.moveTo(p[0], p[1]); for (let k = 2; k < p.length; k += 2) g.lineTo(p[k], p[k + 1]); g.stroke(); };
  const smile = (y, r, w) => { g.lineWidth = w; g.beginPath(); g.arc(128, y, r, 0.35, Math.PI - 0.35); g.stroke(); };
  if (i === 'smile') { eye(90); eye(166); smile(122, 56, 10); }
  if (i === 'grin') {
    eye(88); eye(168);
    g.beginPath(); g.moveTo(72, 142); g.quadraticCurveTo(128, 152, 184, 142); g.quadraticCurveTo(176, 214, 128, 214); g.quadraticCurveTo(80, 214, 72, 142); g.fill();
    g.fillStyle = '#ff6b6b'; g.beginPath(); g.ellipse(128, 198, 28, 13, 0, 0, 7); g.fill();
  }
  if (i === 'laugh') { // 입을 크게 벌리고 웃음 (블로그 오프닝의 잼민이 얼굴)
    g.fillRect(82, 56, 16, 54); g.fillRect(158, 56, 16, 54);
    g.fillStyle = '#7a1d1d'; g.beginPath(); g.arc(128, 142, 56, 0, Math.PI); g.closePath(); g.fill();
    g.fillStyle = '#ffffff'; g.fillRect(82, 142, 92, 15);
  }
  if (i === 'scientist') { // 흰 눈썹, 둥근 안경 (블로그 오프닝의 과학자 얼굴)
    g.fillStyle = '#e9eef2'; g.fillRect(56, 56, 52, 14); g.fillRect(148, 56, 52, 14);
    g.fillStyle = '#17181d'; g.fillRect(80, 104, 16, 22); g.fillRect(160, 104, 16, 22);
    g.lineWidth = 11; for (const x of [88, 168]) { g.beginPath(); g.arc(x, 114, 33, 0, 7); g.stroke(); } line(10, 121, 110, 135, 110); line(10, 55, 110, 20, 100); line(10, 201, 110, 236, 100);
    smile(166, 30, 10);
  }
  if (i === 'ninja') { // 두건 사이로 화난 눈만 보임
    g.beginPath(); g.moveTo(46, 74); g.lineTo(116, 108); g.lineTo(116, 90); g.lineTo(46, 58); g.fill(); g.beginPath(); g.moveTo(210, 74); g.lineTo(140, 108); g.lineTo(140, 90); g.lineTo(210, 58); g.fill();
    g.fillRect(80, 104, 24, 20); g.fillRect(152, 104, 24, 20);
  }
  if (i === 'smirk') { eye(92, 108, 12, 13); eye(168, 108, 12, 13); g.lineWidth = 12; g.beginPath(); g.moveTo(88, 176); g.quadraticCurveTo(132, 198, 176, 146); g.stroke(); } // 한쪽만 올라간 입 (블로그 오프닝의 키다리 얼굴)
  if (i === 'skull') { // 뻥 뚫린 눈과 코, 이빨
    g.beginPath(); g.ellipse(84, 104, 33, 38, 0.15, 0, 7); g.fill(); g.beginPath(); g.ellipse(172, 104, 33, 38, -0.15, 0, 7); g.fill();
    g.beginPath(); g.moveTo(128, 132); g.lineTo(112, 164); g.lineTo(144, 164); g.fill();
    line(7, 66, 190, 190, 190); for (let x = 78; x <= 178; x += 20) line(6, x, 176, x, 206);
  }
  if (i === 'stitch') { // 허수아비: 단추 눈과 꿰맨 입
    for (const x of [88, 168]) { g.fillStyle = '#2a1d14'; g.beginPath(); g.arc(x, 102, 24, 0, 7); g.fill(); g.fillStyle = '#d8b577'; for (const [a, b] of [[-7, -7], [7, -7], [-7, 7], [7, 7]]) { g.beginPath(); g.arc(x + a, 102 + b, 4, 0, 7); g.fill(); } }
    g.strokeStyle = '#2a1d14'; g.lineWidth = 8; g.beginPath(); g.moveTo(66, 168); g.quadraticCurveTo(128, 214, 190, 168); g.stroke(); for (const [x, y] of [[82, 178], [105, 188], [128, 191], [151, 188], [174, 178]]) line(6, x, y - 13, x, y + 13);
    g.fillStyle = '#b5502f'; g.beginPath(); g.moveTo(128, 124); g.lineTo(114, 148); g.lineTo(142, 148); g.fill();
  }
  if (i === 'alien') for (const s of [-1, 1]) { // 크고 비스듬한 까만 눈
    g.fillStyle = '#0b0d12'; g.beginPath(); g.ellipse(128 + s * 48, 108, 28, 46, s * 0.55, 0, 7); g.fill(); g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(128 + s * 52 - 6, 88, 7, 10, 0, 0, 7); g.fill(); if (s > 0) line(8, 110, 190, 146, 190);
  }
  if (i === 'glitch') { g.fillStyle = '#ff3dbb'; g.fillRect(70, 82, 30, 44); g.fillRect(152, 82, 30, 44); g.fillRect(84, 172, 80, 10); g.fillStyle = '#22e6ff'; g.fillRect(78, 78, 30, 44); g.fillRect(160, 78, 30, 44); g.fillRect(92, 166, 80, 10); } // 색이 어긋난 화면 얼굴
  if (i === 'jester') { jesterPaint(g); eye(90); eye(166); smile(122, 56, 10); }
  if (i === 'shades') line(10, 102, 178, 154, 178);
  if (i === 'flat') { eye(90); eye(166); line(10, 98, 174, 158, 174); }
  if (i === 'suspect') { eye(90, 104, 13, 16); eye(166, 104, 13, 16); line(11, 66, 70, 112, 84); line(11, 144, 74, 188, 60); line(10, 104, 180, 134, 172, 160, 176); }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return (faceCache[i] = t);
}

const matCache = new Map();
function mat(color, ghost) {
  const key = color + (ghost ? '~' : '');
  if (!matCache.has(key)) matCache.set(key, color[0] === '*' ? new THREE.MeshBasicMaterial({ color: color.slice(1), transparent: ghost, opacity: ghost ? 0.38 : 1 }) : new THREE.MeshLambertMaterial({ color, transparent: ghost, opacity: ghost ? 0.38 : 1 }));
  return matCache.get(key);
}

// 가슴 그림. 몸통 앞면(256×256)에 그립니다.
const artCache = {};
function artTexture(kind) {
  if (artCache[kind]) return artCache[kind];
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  const box = (color, x, y, w, h) => { g.fillStyle = color; g.fillRect(x, y, w, h); };
  const poly = (color, ...p) => { g.fillStyle = color; g.beginPath(); g.moveTo(p[0], p[1]); for (let k = 2; k < p.length; k += 2) g.lineTo(p[k], p[k + 1]); g.fill(); };
  const dot = (color, x, y, r) => { g.fillStyle = color; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  if (kind.startsWith('suit')) { const tie = { suitblack: '#101116', suitred: '#a11d26' }[kind] ?? '#22357a'; poly('#f8f9fa', 78, 0, 178, 0, 128, 140); poly(tie, 116, 0, 140, 0, 136, 24, 146, 100, 128, 128, 110, 100, 120, 24); poly('#39415a', 78, 0, 52, 0, 40, 62, 128, 156); poly('#39415a', 178, 0, 204, 0, 216, 62, 128, 156); dot('#0c0d12', 128, 182, 7); dot('#0c0d12', 128, 220, 7); box('#f8f9fa', 182, 92, 34, 9); }
  if (kind === 'jacket') { // 앞이 열린 갈색 자켓, 속에는 검은 옷
    poly('#15161a', 84, 0, 172, 0, 162, 256, 94, 256); poly('#54331d', 84, 0, 52, 0, 40, 74, 92, 128); poly('#54331d', 172, 0, 204, 0, 216, 74, 164, 128);
    box('#c9a24b', 91, 128, 4, 128); box('#c9a24b', 161, 128, 4, 128); box('#54331d', 22, 168, 50, 6); box('#54331d', 184, 168, 50, 6); box('#54331d', 0, 238, 94, 18); box('#54331d', 162, 238, 94, 18);
  }
  if (kind === 'phantom') { // 검은 자켓에 보라 테두리
    poly('#0a0a10', 84, 0, 172, 0, 162, 256, 94, 256); poly('#6a35e0', 84, 0, 46, 0, 32, 80, 94, 138); poly('#6a35e0', 172, 0, 210, 0, 224, 80, 162, 138); poly('#272838', 84, 0, 54, 0, 42, 74, 92, 126); poly('#272838', 172, 0, 202, 0, 214, 74, 164, 126);
    box('#6a35e0', 90, 130, 5, 126); box('#6a35e0', 161, 130, 5, 126); box('#6a35e0', 22, 170, 50, 5); box('#6a35e0', 184, 170, 50, 5); g.strokeStyle = '#8f5bff'; g.lineWidth = 7; g.beginPath(); g.arc(128, 60, 17, 0, 7); g.moveTo(128, 34); g.lineTo(128, 86); g.stroke();
  }
  if (kind === 'tuxedo') { // 흰 턱시도: 금빛 깃, 검은 나비넥타이, 장미
    poly('#1a1b21', 84, 0, 172, 0, 128, 168); poly('#d9b54a', 84, 0, 54, 0, 42, 66, 128, 180); poly('#d9b54a', 172, 0, 202, 0, 214, 66, 128, 180); poly('#f3efe6', 78, 0, 60, 0, 50, 62, 116, 150); poly('#f3efe6', 178, 0, 196, 0, 206, 62, 140, 150);
    poly('#c8242f', 128, 24, 92, 6, 92, 44); poly('#c8242f', 128, 24, 164, 6, 164, 44); dot('#8f141d', 128, 25, 9); for (const y of [74, 104]) dot('#d9b54a', 128, y, 5); dot('#d9b54a', 128, 200, 8); dot('#d9b54a', 128, 234, 8); dot('#c8242f', 206, 92, 13); dot('#8f141d', 206, 92, 6); box('#3c7a3c', 203, 104, 6, 18);
  }
  if (kind === 'neon') { // 까만 후드티에 빛나는 줄과 번개
    g.lineJoin = 'round'; g.lineWidth = 9; g.strokeStyle = '#22e6ff'; g.strokeRect(14, 14, 228, 228); g.strokeStyle = '#ff3dbb'; g.beginPath(); g.moveTo(60, 246); g.lineTo(60, 196); g.lineTo(196, 196); g.lineTo(196, 246); g.stroke();
    poly('#fff04a', 146, 34, 84, 116, 122, 116, 104, 180, 174, 92, 134, 92);
  }
  if (kind === 'sushi') { // 겹쳐 입는 깃, 하얀 앞치마에 초밥
    poly('#f1f3f5', 76, 0, 100, 0, 176, 112, 152, 120); poly('#f1f3f5', 180, 0, 156, 0, 84, 110, 104, 120); box('#f1f3f5', 20, 126, 216, 130); box('#c8242f', 0, 118, 256, 16);
    g.fillStyle = '#ffffff'; g.strokeStyle = '#b9c2cd'; g.lineWidth = 5; g.beginPath(); g.roundRect(74, 190, 108, 38, 16); g.fill(); g.stroke(); g.fillStyle = '#ff8552'; g.beginPath(); g.roundRect(66, 166, 124, 36, 16); g.fill(); g.strokeStyle = '#ffd0b5'; for (const x of [92, 120, 148]) { g.beginPath(); g.moveTo(x, 172); g.lineTo(x + 14, 196); g.stroke(); } box('#1f2a22', 118, 164, 20, 66);
  }
  if (kind === 'patched') { // 기운 자국과 밧줄 허리띠, 삐져나온 짚
    const patchOn = (color, x, y, w, h) => { box(color, x, y, w, h); g.strokeStyle = '#2a1d14'; g.lineWidth = 4; g.setLineDash([9, 7]); g.strokeRect(x + 5, y + 5, w - 10, h - 10); g.setLineDash([]); };
    patchOn('#a33d2d', 26, 58, 74, 66); patchOn('#4f6b3a', 152, 100, 78, 70); patchOn('#c9973f', 74, 146, 60, 54);
    for (let x = 62; x < 200; x += 11) poly('#e9c46a', x, 0, x + 9, 0, x + (x % 3) * 4, 30 + (x % 5) * 5); box('#c9a46a', 0, 218, 256, 20); for (let x = 4; x < 256; x += 16) poly('#8a6a3a', x, 238, x + 5, 238, x + 13, 218, x + 8, 218); dot('#c9a46a', 128, 230, 17); box('#c9a46a', 116, 236, 8, 20); box('#c9a46a', 134, 236, 8, 20);
  }
  if (kind === 'santa') { box('#f8f9fa', 108, 0, 40, 256); box('#f8f9fa', 0, 232, 256, 24); box('#15161a', 0, 168, 256, 40); g.strokeStyle = '#ffcf3f'; g.lineWidth = 10; g.strokeRect(100, 164, 56, 48); box('#ffcf3f', 126, 184, 24, 8); for (const y of [88, 128]) dot('#15161a', 128, y, 9); }
  if (kind === 'crimson') { for (let y = 14; y < 256; y += 44) box('#5d0c15', 0, y, 256, 14); poly('#d9b54a', 36, 0, 66, 0, 230, 208, 200, 208); poly('#1b1216', 42, 0, 60, 0, 224, 208, 206, 208); box('#1b1216', 0, 206, 256, 34); box('#d9b54a', 0, 206, 256, 5); box('#d9b54a', 0, 235, 256, 5); }
  if (kind === 'hoodie') { poly('#5030b0', 60, 150, 196, 150, 222, 232, 34, 232); box('#f1f3f5', 98, 0, 7, 74); box('#f1f3f5', 151, 0, 7, 62); poly('#5030b0', 64, 0, 192, 0, 160, 26, 96, 26); }
  if (kind === 'chef') { poly('#c92a2a', 66, 0, 190, 0, 144, 36, 158, 72, 128, 52, 98, 72, 112, 36); box('#ced4da', 126, 60, 4, 196); box('#8a6414', 170, 88, 62, 30); box('#f0c040', 172, 90, 58, 26); box('#8a6414', 180, 98, 42, 4); box('#8a6414', 186, 106, 30, 4); for (const y of [98, 146, 194]) { dot('#343a40', 98, y, 9); dot('#343a40', 158, y, 9); } }
  if (kind === 'labcoat') { // 가운 깃, 속의 파란 셔츠, 주머니와 펜
    poly('#5aa0d8', 92, 0, 164, 0, 128, 88); g.strokeStyle = '#b9c2cd'; g.lineWidth = 7; g.beginPath(); g.moveTo(128, 88); g.lineTo(128, 256); g.moveTo(92, 0); g.lineTo(76, 104); g.lineTo(128, 88); g.moveTo(164, 0); g.lineTo(180, 104); g.lineTo(128, 88); g.stroke();
    box('#c3cad3', 172, 134, 48, 50); box('#e05050', 182, 114, 8, 30); box('#3a7bd5', 198, 114, 8, 30); dot('#8d97a5', 142, 150, 6); dot('#8d97a5', 142, 204, 6);
  }
  if (kind === 'ninja') { for (let y = 14; y < 256; y += 44) box('#2c2c33', 0, y, 256, 16); poly('#17171b', 40, 0, 62, 0, 226, 208, 204, 208); box('#17171b', 0, 208, 256, 26); }
  if (kind === 'tee') { box('#3b8cc4', 0, 0, 256, 26); poly('#f4efe6', 92, 0, 164, 0, 128, 40); }
  if (kind === 'overalls') { box('#1c5d99', 44, 0, 32, 96); box('#1c5d99', 180, 0, 32, 96); box('#1c5d99', 44, 88, 168, 168); box('#17497a', 88, 124, 80, 62); dot('#ffd43b', 60, 100, 10); dot('#ffd43b', 196, 100, 10); }
  if (kind === 'sweater') { for (const [y, col] of [[56, '#f1f3f5'], [150, '#f1f3f5']]) { g.strokeStyle = col; g.lineWidth = 16; g.beginPath(); for (let k = 0; k <= 8; k++) g[k ? 'lineTo' : 'moveTo'](k * 32, y + (k % 2 ? 34 : 0)); g.stroke(); } box('#c92a2a', 0, 112, 256, 14); box('#c92a2a', 0, 206, 256, 14); }
  if (kind === 'c00lkidd') { g.fillStyle = '#16090a'; g.font = '34px "Comic Sans MS", "Comic Neue", "Chalkboard SE", cursive'; g.fillText('team c00lkidd', 14, 92, 232); g.fillText('join today!', 14, 138, 190); }
  if (kind === 'you') { g.fillStyle = '#ffffff'; g.font = '700 150px sans-serif'; g.textAlign = 'center'; g.fillText('?', 128, 180); } // 아직 사진을 올리지 않음
  if (kind.startsWith('korea')) { // 야구 대표팀 유니폼: KOREA, 단추 줄, 벨트. 원정은 남색 바탕에 흰 글자
    const away = kind !== 'korea', ink = away ? '#f4f6fa' : '#16264f';
    box(away ? '#c8242f' : '#16264f', 0, 226, 256, 30); box('#c9ced9', 114, 229, 28, 24);
    poly(ink, 84, 0, 172, 0, 128, 52); poly('#f1c9a5', 98, 0, 158, 0, 128, 36);
    box('#c8242f', 122, 48, 3, 178); box('#c8242f', 131, 48, 3, 178);
    g.textAlign = 'center'; g.font = 'italic 900 62px "Arial Black", Impact, sans-serif'; g.lineWidth = 9; g.strokeStyle = '#c8242f'; g.strokeText('KOREA', 128, 128, 226); g.fillStyle = ink; g.fillText('KOREA', 128, 128, 226);
    g.font = '900 60px "Arial Black", Impact, sans-serif'; g.strokeText('10', 196, 204, 80); g.fillText('10', 196, 204, 80);
  }
  if (kind === 'mpdress') { // 케이브빌드의 군사경찰 행사복: 깃, 검은 넥타이, 주머니 4개, 은색 견사줄
    poly('#c9cdd0', 90, 0, 166, 0, 128, 84); poly('#101012', 118, 0, 138, 0, 137, 62, 128, 82, 119, 62); poly('#101c19', 90, 0, 62, 0, 56, 40, 126, 116); poly('#101c19', 166, 0, 194, 0, 200, 40, 130, 116);
    for (const x of [30, 158]) for (const y of [84, 178]) { box('#13211d', x, y, 68, 52); box('#22352f', x - 2, y, 72, 14); dot('#d0d4dc', x + 34, y + 12, 5); }
    for (const y of [132, 170, 208]) dot('#d0d4dc', 128, y, 7);
    box('#f2f2f2', 162, 66, 58, 13); g.fillStyle = '#202020'; g.font = '700 12px sans-serif'; g.textAlign = 'center'; g.fillText('CLKKYA', 191, 77);
    g.strokeStyle = '#dfe3e8'; g.lineWidth = 8; g.lineCap = 'round';
    for (const [a, b, d, e] of [[24, 70, 96, 44], [22, 128, 112, 62], [18, 176, 124, 78]]) { g.beginPath(); g.moveTo(20, 4); g.quadraticCurveTo(a, b, d, e); g.stroke(); }
    g.lineWidth = 5; for (const x of [98, 110]) { g.beginPath(); g.moveTo(x, 62); g.lineTo(x, 134); g.stroke(); box('#f4f6fa', x - 5, 134, 10, 22); }
  }
  // You가 역할이 정해지면 입는 옷
  if (kind === 'trench') { poly('#2a2b31', 92, 0, 164, 0, 128, 74); poly('#75593a', 92, 0, 60, 0, 46, 66, 124, 120); poly('#75593a', 164, 0, 196, 0, 210, 66, 132, 120); box('#5f472d', 0, 176, 256, 26); box('#c9a24b', 112, 172, 32, 34); for (const y of [130, 224]) { dot('#3b2b1a', 96, y, 8); dot('#3b2b1a', 160, y, 8); } }
  if (kind === 'sheriff') { box('#5a3a22', 0, 0, 84, 256); box('#5a3a22', 172, 0, 84, 256); box('#3b2414', 0, 214, 256, 30); box('#d9b54a', 108, 210, 40, 38); g.fillStyle = '#ffd43b'; g.beginPath(); for (let k = 0; k < 10; k++) { const r = k % 2 ? 14 : 32, a = -Math.PI / 2 + (k * Math.PI) / 5; g[k ? 'lineTo' : 'moveTo'](206 + Math.cos(a) * r, 84 + Math.sin(a) * r); } g.fill(); }
  if (kind === 'medic') { box('#dfe5ee', 125, 0, 5, 256); box('#e03131', 176, 64, 18, 58); box('#e03131', 156, 84, 58, 18); box('#d5dce6', 30, 150, 64, 60); box('#d5dce6', 162, 150, 64, 60); }
  if (kind === 'police') { poly('#101828', 116, 0, 140, 0, 138, 90, 128, 108, 118, 90); poly('#24497c', 88, 0, 116, 0, 104, 40); poly('#24497c', 168, 0, 140, 0, 152, 40); box('#10151f', 0, 216, 256, 30); box('#c9ced9', 112, 214, 32, 34); poly('#ffd43b', 182, 62, 206, 54, 230, 62, 226, 96, 206, 112, 186, 96); box('#24497c', 30, 70, 62, 54); g.fillStyle = '#ffffff'; g.font = '900 24px sans-serif'; g.fillText('POLICE', 28, 160, 100); }
  if (kind === 'army') { for (const [x, y, r, col] of [[40, 40, 36, '#4a5730'], [120, 90, 42, '#77804f'], [210, 50, 40, '#3c4427'], [60, 150, 44, '#3c4427'], [170, 170, 46, '#4a5730'], [110, 220, 36, '#77804f'], [230, 220, 38, '#4a5730']]) { g.fillStyle = col; g.beginPath(); g.ellipse(x, y, r, r * 0.6, x, 0, 7); g.fill(); } box('#2b301d', 125, 0, 6, 220); box('#2b301d', 0, 216, 256, 26); box('#12140c', 20, 74, 66, 18); box('#12140c', 168, 74, 66, 18); }
  if (kind === 'hero') { poly('#ffd43b', 128, 34, 222, 66, 190, 168, 128, 214, 66, 168, 34, 66); poly('#c8242f', 128, 52, 204, 78, 178, 156, 128, 194, 78, 156, 52, 78); g.fillStyle = '#ffd43b'; g.font = '900 104px "Arial Black", Impact, sans-serif'; g.textAlign = 'center'; g.fillText('H', 128, 160); }
  if (kind === 'torn') { // 찢어진 셔츠 사이로 털이 보임
    poly('#8b93a3', 70, 0, 190, 0, 176, 60, 196, 92, 160, 128, 172, 178, 138, 236, 118, 190, 92, 204, 98, 140, 64, 104, 86, 62); for (const [x, y] of [[108, 30], [148, 44], [122, 84], [150, 112], [112, 132], [136, 168]]) poly('#6d7585', x - 9, y, x + 9, y, x, y + 24);
    poly('#8b93a3', 0, 150, 40, 168, 0, 184); poly('#8b93a3', 256, 176, 210, 190, 256, 210); for (let x = 0; x < 256; x += 32) poly('#2e3850', x, 256, x + 32, 256, x + 16, 228); box('#3b2b1f', 0, 244, 256, 12);
  }
  if (kind === 'plague') { // 검은 가죽 외투, 벨트와 물약 병
    poly('#39333f', 92, 0, 164, 0, 128, 92); box('#0f0e13', 125, 84, 6, 172); for (const y of [110, 146, 226]) { dot('#b08d57', 108, y, 7); dot('#b08d57', 148, y, 7); } g.strokeStyle = '#4a2f1f'; g.lineWidth = 15; g.beginPath(); g.moveTo(28, 0); g.lineTo(226, 190); g.stroke();
    for (const [x, y, c] of [[66, 44, '#6dff95'], [112, 88, '#c04dff'], [158, 132, '#ffb02e']]) { box('#8a6a3a', x - 6, y - 18, 12, 10); dot(c, x, y + 4, 14); } box('#4a2f1f', 0, 180, 256, 28); g.strokeStyle = '#b08d57'; g.lineWidth = 7; g.strokeRect(108, 176, 40, 36);
  }
  if (kind === 'alien') { poly('#8fa0b8', 60, 0, 196, 0, 168, 54, 88, 54); g.strokeStyle = '#8fa0b8'; g.lineWidth = 8; g.beginPath(); g.moveTo(40, 256); g.lineTo(40, 110); g.lineTo(88, 54); g.moveTo(216, 256); g.lineTo(216, 110); g.lineTo(168, 54); g.stroke(); dot('#5d6b84', 128, 128, 42); dot('#1f7a3f', 128, 128, 34); dot('#6dff95', 128, 128, 25); dot('#dcffe6', 120, 119, 8); for (const [x, c] of [[92, '#ff5d73'], [128, '#ffd43b'], [164, '#4dabf7']]) dot(c, x, 206, 9); }
  if (kind === 'guard') { // 빨간 제복: 금색 단추와 줄, 흰 벨트
    box('#16264f', 66, 0, 124, 24); box('#f0c040', 66, 24, 124, 6); box('#a31822', 126, 30, 4, 226); for (let y = 52; y < 180; y += 30) { box('#f0c040', 62, y - 3, 132, 6); dot('#f0c040', 128, y, 9); dot('#f0c040', 62, y, 6); dot('#f0c040', 194, y, 6); } box('#f4f6fa', 0, 196, 256, 34); box('#f0c040', 104, 192, 48, 42); dot('#c3202b', 128, 213, 12);
  }
  if (kind === 'jester') { // 마름모무늬와 방울
    for (let y = -1; y < 5; y++) for (let x = -1; x < 5; x++) poly((x + y) % 2 ? '#f2b92c' : '#1f9d6b', x * 64 + 32, y * 64 - 4, x * 64 + 62, y * 64 + 32, x * 64 + 32, y * 64 + 68, x * 64 + 2, y * 64 + 32);
    for (let i = 0; i < 5; i++) { const x = 26 + i * 51; poly(i % 2 ? '#f2b92c' : '#d6336c', x - 27, 0, x + 27, 0, x, 58); dot('#ffe27a', x, 62, 9); }
  }
  if (kind === 'glitch') { // 어긋난 줄과 깨진 글자
    for (const [x, y, w, c] of [[14, 22, 120, '#22e6ff'], [150, 40, 90, '#ff3dbb'], [30, 196, 160, '#ff3dbb'], [96, 216, 146, '#22e6ff'], [12, 238, 70, '#fff04a'], [196, 74, 46, '#22e6ff']]) box(c, x, y, w, 8);
    g.font = '900 78px "Arial Black", Impact, sans-serif'; g.textAlign = 'center'; for (const [x, c] of [[120, '#ff3dbb'], [136, '#22e6ff'], [128, '#ffffff']]) { g.fillStyle = c; g.fillText('ERR', x, 152, 200); } g.clearRect(0, 118, 256, 6);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return (artCache[kind] = t);
}

// 모자. [모양, 색, x, y, z, 가로, 높이, 세로], 머리 가운데가 0이고 머리 꼭대기는 0.6. 원기둥과 반구의 크기는 반지름
const hatGeo = {
  box: G.cube, plane: new THREE.PlaneGeometry(1, 1),
  tube: new THREE.CylinderGeometry(1, 1, 1, 20),
  taper: new THREE.CylinderGeometry(0.85, 1, 1, 20),
  dome: new THREE.SphereGeometry(1, 20, 10, 0, 7, 0, Math.PI / 2),
  ball: new THREE.SphereGeometry(1, 14, 10),
  mask: new THREE.CylinderGeometry(0.62, 0.8, 1, 4), // 가운데가 각진 복면 앞부분
  arch: new THREE.TorusGeometry(1, 0.1, 8, 24, Math.PI),
  spike: new THREE.ConeGeometry(1, 1, 5),
  bang: new THREE.ConeGeometry(1, 1, 5).rotateX(Math.PI), // 아래로 뾰족한 앞머리
  hood: new THREE.SphereGeometry(1, 24, 14, Math.PI * 0.8, Math.PI * 1.4), // 얼굴 쪽이 열린 공
};
const FRINGE = [0.34, 0.27, 0.36, 0.28, 0.35, 0.26, 0.34];
const hair = (color, len = 1) => [
  ['dome', color, 0, 0.2, 0, 0.71, 0.62, 0.71], ['hood', color, 0, 0.1, -0.04, 0.73, 0.66, 0.73],
  ...[-0.95, -0.62, -0.3, 0.02, 0.34, 0.66, 0.96].map((a, i) => ['bang', color, Math.sin(a) * 0.62, 0.17 + 0.17 * (1 - len), Math.cos(a) * 0.62, 0.17, FRINGE[i] * len, 0.13]),
];
const SHADES = () => [...[-1, 1].flatMap((s) => [['box', '#0a0a0d', s * 0.27, 0.07, 0.61, 0.44, 0.24, 0.12], ['box', '#5f7391', s * 0.27 - 0.1, 0.13, 0.673, 0.13, 0.05, 0.01], ['box', '#0a0a0d', s * 0.62, 0.13, 0.28, 0.07, 0.07, 0.66]]), ['box', '#0a0a0d', 0, 0.13, 0.63, 0.16, 0.07, 0.1]]; // 선글라스
const ninjaHood = (hood, mask, band) => [ // 두건과 복면. 눈만 보임
  ['tube', hood, 0, 0.44, 0, 0.67, 0.4, 0.67], ['dome', hood, 0, 0.6, 0, 0.67, 0.2, 0.67], ['hood', hood, 0, 0, -0.03, 0.72, 0.9, 0.7], ['tube', mask, 0, -0.36, 0, 0.67, 0.54, 0.67], ['tube', band, 0, 0.3, 0, 0.7, 0.14, 0.7],
  ['box', band, 0.16, 0.12, -0.82, 0.14, 0.5, 0.08], ['box', band, -0.12, 0.06, -0.82, 0.14, 0.62, 0.08],
];
const bandana = (color, line) => [['tube', color, 0, -0.34, 0, 0.665, 0.58, 0.665], ['mask', color, 0, -0.33, 0.5, 0.46, 0.56, 0.32], ['tube', line, 0, -0.045, 0, 0.675, 0.035, 0.675], ['tube', line, 0, -0.47, 0, 0.675, 0.03, 0.675]]; // 얼굴 아래를 가리는 복면
const cap = (top, brim) => [['tube', top, 0, 0.4, 0, 0.68, 0.24, 0.68], ['dome', top, 0, 0.5, 0, 0.68, 0.44, 0.68], ['ball', brim, 0, 0.94, 0, 0.09, 0.05, 0.09], ['box', brim, 0, 0.33, 0.84, 0.94, 0.08, 0.62], ['sign', 'K', 0, 0.58, 0.7, 0.8, 0.4]];
const HATS = {
  // 스킨의 모자
  wolf: [['dome', '#6d7585', 0, 0.16, -0.05, 0.72, 0.58, 0.72], ['hood', '#6d7585', 0, 0.02, -0.06, 0.74, 0.74, 0.74], ...[-1, 1].flatMap((s) => [['spike', '#6d7585', s * 0.42, 0.86, -0.02, 0.25, 0.68, 0.17], ['spike', '#d9a0a0', s * 0.42, 0.8, 0.09, 0.14, 0.44, 0.1], ['bang', '#7c8494', s * 0.68, -0.28, 0.16, 0.2, 0.6, 0.3], ['bang', '#8b93a3', s * 0.56, -0.44, 0.34, 0.16, 0.44, 0.2], ['spike', '#ffffff', s * 0.13, -0.47, 0.92, 0.05, 0.16, 0.05]]),
    ['ball', '#a9b0be', 0, -0.24, 0.72, 0.32, 0.22, 0.42], ['ball', '#8b93a3', 0, -0.42, 0.6, 0.25, 0.14, 0.36], ['ball', '#17181d', 0, -0.14, 1.1, 0.12, 0.09, 0.09]], // 귀와 주둥이
  plague: [['tube', '#3a2a1f', 0, -0.05, 0, 0.66, 1.06, 0.66], ['hood', '#1d1b22', 0, 0.02, -0.05, 0.76, 0.86, 0.76], ['tube', '#141319', 0, 0.44, 0, 1.12, 0.09, 1.12], ['taper', '#141319', 0, 0.8, 0, 0.68, 0.68, 0.68], ['tube', '#4a2f1f', 0, 0.56, 0, 0.71, 0.16, 0.71], ['box', '#b08d57', 0, 0.56, 0.7, 0.24, 0.2, 0.06],
    ...[-1, 1].flatMap((s) => [['ball', '#b08d57', s * 0.28, 0.08, 0.6, 0.22, 0.22, 0.1], ['ball', '#0c0d12', s * 0.28, 0.08, 0.65, 0.16, 0.16, 0.08]]), ...Array.from({ length: 7 }, (_, i) => ['ball', i === 2 ? '#5d4431' : '#4b3626', 0, -0.2 - i * i * 0.016, 0.66 + i * 0.15, 0.26 - i * 0.031, 0.24 - i * 0.028, 0.16])], // 새 부리 가면
  alien: [['ball', '#8fd66f', 0, 0.62, -0.04, 0.8, 0.46, 0.78], ...[-1, 1].flatMap((s) => [['tube', '#6fb552', s * 0.34, 1.06, 0, 0.045, 0.62, 0.045], ['ball', '*#d6ff5c', s * 0.34, 1.42, 0, 0.14, 0.14, 0.14]])],
  bearskin: [['tube', '#14141a', 0, 0.72, 0, 0.78, 0.9, 0.78], ['ball', '#14141a', 0, 1.2, 0, 0.8, 0.62, 0.8], ['ball', '#1b1b23', 0, 0.38, 0, 0.8, 0.3, 0.8], ['box', '#f0c040', 0, -0.44, 0.6, 0.5, 0.06, 0.06], ...[-1, 1].flatMap((s) => [['box', '#f0c040', s * 0.64, -0.12, 0.1, 0.05, 0.66, 0.07], ['box', '#f0c040', s * 0.45, -0.44, 0.38, 0.06, 0.06, 0.46]]), ['box', '#c3202b', 0.84, 0.8, 0, 0.08, 0.62, 0.2]], // 곰 털모자
  jester: [['dome', '#d6336c', 0, 0.26, 0, 0.71, 0.5, 0.71], ['tube', '#f2b92c', 0, 0.3, 0, 0.74, 0.18, 0.74], ...[[-1, '#7a2fc4'], [1, '#1f9d6b']].flatMap(([s, c]) => [['ball', c, s * 0.4, 0.72, 0, 0.42, 0.34, 0.4], ['ball', c, s * 0.8, 0.84, 0, 0.3, 0.24, 0.28], ['ball', c, s * 1.1, 0.68, 0, 0.19, 0.22, 0.18], ['ball', '#ffe27a', s * 1.22, 0.44, 0, 0.13, 0.13, 0.13]]), ['ball', '#f2b92c', 0, 0.86, -0.34, 0.3, 0.4, 0.3], ['ball', '#ffe27a', 0, 0.9, -0.72, 0.13, 0.13, 0.13]], // 방울 모자
  phantom: [...hair('#dfe3ee'), ...SHADES(), ...bandana('#5526c4', '#8f5bff')],
  tophat: [['tube', '#f3efe6', 0, 0.42, 0, 1.06, 0.1, 1.06], ['tube', '#f3efe6', 0, 1, 0, 0.68, 1.1, 0.68], ['tube', '#d9b54a', 0, 0.58, 0, 0.7, 0.2, 0.7], ['tube', '#d9b54a', 0, 1.53, 0, 0.7, 0.07, 0.7]],
  neon: [...hair('#eaf6ff', 0.8), ['arch', '#2a2e40', 0, 0.02, 0, 0.77, 0.9, 1.2], ...[-1, 1].flatMap((s) => [['ball', '#14161f', s * 0.76, 0.02, 0, 0.17, 0.33, 0.33], ['ball', s < 0 ? '*#22e6ff' : '*#ff3dbb', s * 0.86, 0.02, 0, 0.11, 0.22, 0.22]])], // 빛나는 헤드폰
  sushi: [...hair('#17171b', 0.5), ['tube', '#f8f9fa', 0, 0.34, 0, 0.785, 0.2, 0.785], ['ball', '#c8242f', 0, 0.34, 0.78, 0.1, 0.085, 0.03], ['box', '#f8f9fa', 0.15, 0.24, -0.8, 0.14, 0.42, 0.06], ['box', '#f8f9fa', -0.13, 0.2, -0.8, 0.14, 0.52, 0.06]], // 머리띠
  scarecrow: [['tube', '#6b4a2b', 0, 0.42, 0, 1.16, 0.08, 1.16], ['taper', '#6b4a2b', 0, 0.76, 0, 0.7, 0.62, 0.7], ['dome', '#5d3f24', 0.1, 1.05, 0, 0.56, 0.34, 0.56], ['tube', '#a33d2d', 0, 0.54, 0, 0.73, 0.16, 0.73], ['box', '#c9973f', 0.3, 0.84, 0.58, 0.32, 0.28, 0.1], ...Array.from({ length: 13 }, (_, i) => { const a = 0.75 + (i / 12) * 4.78; return ['bang', i % 2 ? '#e9c46a' : '#d6a947', Math.sin(a) * 0.66, 0.12, Math.cos(a) * 0.66, 0.15, 0.62 + (i % 3) * 0.1, 0.15]; })],
  santa: [['hood', '#f1f3f5', 0, 0.06, -0.05, 0.72, 0.66, 0.72], ['dome', '#c81e28', 0, 0.3, 0, 0.7, 0.72, 0.7], ['ball', '#c81e28', 0.26, 0.92, -0.06, 0.42, 0.32, 0.42], ['ball', '#b31a23', 0.6, 0.82, -0.08, 0.27, 0.25, 0.27], ['ball', '#f8f9fa', 0.84, 0.58, -0.08, 0.2, 0.2, 0.2], ['tube', '#f8f9fa', 0, 0.34, 0, 0.75, 0.24, 0.75],
    ['ball', '#f1f3f5', 0, -0.5, 0.42, 0.44, 0.34, 0.3], ['ball', '#f8f9fa', 0, -0.76, 0.46, 0.28, 0.26, 0.22], ...[-1, 1].flatMap((s) => [['ball', '#f8f9fa', s * 0.4, -0.4, 0.4, 0.27, 0.3, 0.24], ['ball', '#f1f3f5', s * 0.58, -0.12, 0.2, 0.14, 0.34, 0.2], ['ball', '#ffffff', s * 0.16, -0.14, 0.64, 0.18, 0.07, 0.07]])], // 수염과 콧수염
  crimson: ninjaHood('#a81624', '#1b1216', '#d9b54a'),
  crown: [['tube', '#f7cf4d', 0, 0.56, 0, 0.66, 0.3, 0.66], ['tube', '#a81624', 0, 0.66, 0, 0.6, 0.14, 0.6], ['tube', '#c9921b', 0, 0.44, 0, 0.7, 0.09, 0.7], ...Array.from({ length: 8 }, (_, i) => { const a = (i * Math.PI) / 4; return [['spike', '#f7cf4d', Math.sin(a) * 0.6, 0.84, Math.cos(a) * 0.6, 0.18, 0.4, 0.11], ['ball', i % 2 ? '#2f7de0' : '#e0243a', Math.sin(a) * 0.66, 0.58, Math.cos(a) * 0.66, 0.08, 0.08, 0.08]]; }).flat()],
  ballcapred: cap('#c8242f', '#16264f'),
  brown: hair('#4a2f1d', 0.8),
  none: [],
  tall: hair('#6b3f1e', 0.8),
  fedora: [['tube', '#22252f', 0, 0.42, 0, 1.08, 0.1, 1.08], ['taper', '#22252f', 0, 0.82, 0, 0.68, 0.72, 0.68], ['tube', '#c4281c', 0, 0.56, 0, 0.7, 0.18, 0.7]],
  sidecap: [['tube', '#b3202a', 0, 0.42, 0, 0.68, 0.2, 0.68], ['dome', '#b3202a', 0, 0.5, 0, 0.68, 0.42, 0.68], ['ball', '#9a1a23', 0, 0.92, 0, 0.09, 0.05, 0.09], ['box', '#9a1a23', 0.8, 0.36, 0.08, 0.74, 0.08, 0.86]], // 챙이 옆으로 간 빨간 모자
  scientist: [ // 옆으로 뻗친 흰 머리
    ['dome', '#e9eef2', 0, 0.3, -0.03, 0.73, 0.56, 0.73], ['hood', '#e9eef2', 0, 0.12, -0.05, 0.72, 0.62, 0.72],
    ...[-1, 1].flatMap((s) => [['ball', '#e9eef2', s * 0.76, 0.2, -0.08, 0.34, 0.3, 0.42], ['ball', '#f8fafc', s * 0.92, 0.42, -0.12, 0.24, 0.22, 0.28], ['ball', '#dfe5eb', s * 0.84, -0.06, -0.14, 0.24, 0.22, 0.32]]),
  ],
  ballcap: cap('#16264f', '#c8242f'),
  fedorablack: [['tube', '#22252f', 0, 0.42, 0, 1.08, 0.1, 1.08], ['taper', '#22252f', 0, 0.82, 0, 0.68, 0.72, 0.68], ['tube', '#0c0d12', 0, 0.56, 0, 0.7, 0.18, 0.7]],
  mp: [ // 군사경찰 헬멧과 선글라스
    ['tube', '#0c0c0e', 0, 0.42, 0, 0.73, 0.26, 0.73], ['dome', '#0c0c0e', 0, 0.54, 0, 0.73, 0.5, 0.73], ['tube', '#17171b', 0, 0.3, 0, 0.78, 0.06, 0.78],
    ['sign', '헌병', 0, 0.5, 0.745, 0.76, 0.34], ['sign', 'MP', 0.745, 0.5, 0, 0.6, 0.3, Math.PI / 2], ['sign', 'MP', -0.745, 0.5, 0, 0.6, 0.3, -Math.PI / 2],
    ...SHADES(),
  ],
  ninja: ninjaHood('#5b3a86', '#26262e', '#26262e'),
  beanie: [['dome', '#c92a2a', 0, 0.24, 0, 0.7, 0.8, 0.7], ['tube', '#f8f9fa', 0, 0.28, 0, 0.72, 0.26, 0.72], ['ball', '#f8f9fa', 0, 1.12, 0, 0.22, 0.22, 0.22]],
  chef: [['tube', '#dee2e6', 0, 0.68, 0, 0.64, 0.5, 0.64], ['ball', '#ffffff', 0, 1.15, 0, 0.86, 0.4, 0.86]],
  straw: [['tube', '#e9c46a', 0, 0.42, 0, 1.2, 0.08, 1.2], ['dome', '#e9c46a', 0, 0.44, 0, 0.68, 0.62, 0.68], ['tube', '#a63d2f', 0, 0.54, 0, 0.7, 0.15, 0.7]],
  psycop: [ // 검은 머리, 선글라스, 빨간 복면
    ...hair('#15151a'),
    ...SHADES(),
    ...bandana('#c3202b', '#9c1822'),
  ],
};
const signs = new Map();
function sign(text, ghost) { // 모자에 붙는 글자
  const key = text + ghost;
  if (!signs.has(key)) {
    const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 128; c.height = 64;
    g.fillStyle = '#f4f6fa'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = text === 'K' ? '900 62px "Arial Black", Impact, sans-serif' : '900 50px "Noto Sans KR Variable", "Malgun Gothic", sans-serif';
    g.fillText(text, 64, 34);
    const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
    signs.set(key, new THREE.MeshLambertMaterial({ map, transparent: true, opacity: ghost ? 0.5 : 1, depthWrite: false }));
  }
  return signs.get(key);
}
function hatParts(kind, ghost) {
  const g = new THREE.Group();
  for (const [shape, color, x, y, z, w, h, d] of HATS[kind]) {
    if (shape === 'sign') { const m = new THREE.Mesh(hatGeo.plane, sign(color, ghost)); m.position.set(x, y, z); m.scale.set(w, h, 1); m.rotation.y = d ?? 0; m.userData.flat = true; g.add(m); continue; }
    const m = new THREE.Mesh(hatGeo[shape], shape === 'hood' ? hoodMat(color, ghost) : mat(color, ghost));
    m.position.set(x, y, z); m.scale.set(w, h, d);
    g.add(m);
  }
  return g;
}
const hoods = {};
const hoodMat = (color, ghost) => (hoods[color + ghost] ??= Object.assign(mat(color, ghost).clone(), { side: THREE.DoubleSide })); // 안쪽도 보여야 함

const glowTex = () => {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,235,140,1)'); r.addColorStop(0.4, 'rgba(255,214,70,.6)'); r.addColorStop(1, 'rgba(255,200,40,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
};
const haloMat = new THREE.SpriteMaterial({ map: glowTex(), transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
const beamGeo = new THREE.CylinderGeometry(0.7, 0.7, 60, 10, 1, true);
const beamMat = new THREE.MeshBasicMaterial({ color: '#ffe066', transparent: true, opacity: 0.35, depthTest: false, depthWrite: false, fog: false, side: THREE.DoubleSide });

const starGeo = (() => { // 별 모양
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.13 : 0.3, a = Math.PI / 2 + (i * Math.PI) / 5; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
  return new THREE.ExtrudeGeometry(s, { depth: 0.08, bevelEnabled: false });
})();
const starMat = new THREE.MeshBasicMaterial({ color: '#ffd45e' });

const picMats = new Map();
const picMat = (key, map, ghost) => { const k = key + (ghost ? '~' : ''); if (!picMats.has(k)) picMats.set(k, new THREE.MeshLambertMaterial({ map, transparent: ghost, opacity: ghost ? 0.38 : 1 })); return picMats.get(k); };
const lensMats = new Map();
const lensMat = (m, ghost) => { const k = m + ghost; if (!lensMats.has(k)) lensMats.set(k, new THREE.MeshBasicMaterial({ map: lensTexture(m), transparent: true, opacity: ghost ? 0.5 : 1, depthWrite: false })); return lensMats.get(k); };
const pictures = new Map();
function picture(key, map, ghost, glow) {
  key += ghost ? '~' : '';
  if (!pictures.has(key)) pictures.set(key, new THREE[glow ? 'MeshBasicMaterial' : 'MeshLambertMaterial']({ map, transparent: true, opacity: ghost ? 0.6 : 1, depthWrite: false }));
  return pictures.get(key);
}

// 화면에서 빼고 그래픽 메모리도 비움 (같이 쓰는 모양은 다음에 쓸 때 다시 올라감)
export function drop(o) { o.removeFromParent(); o.traverse((m) => m.geometry?.dispose()); }

// 팔에 두르는 것: 헌병 완장(왼팔)과 태극기(오른팔)
const patches = {};
function patch(kind, ghost) {
  const key = kind + ghost;
  if (patches[key]) return patches[key];
  const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 96; c.height = 64;
  if (kind === 'band') { g.fillStyle = '#0c0c0e'; g.fillRect(0, 0, 96, 64); g.fillStyle = '#f2f2f2'; g.font = '900 38px "Noto Sans KR Variable", "Malgun Gothic", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('헌병', 48, 34); } else {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, 96, 64); g.translate(48, 32); g.rotate(Math.atan2(2, 3));
    const half = (color, x, r, from, to) => { g.fillStyle = color; g.beginPath(); g.arc(x, 0, r, from, to); g.fill(); };
    half('#cd2e3a', 0, 16, Math.PI, 0); half('#0047a0', 0, 16, 0, Math.PI); half('#cd2e3a', -8, 8, 0, Math.PI); half('#0047a0', 8, 8, Math.PI, 0);
    g.rotate(-Math.atan2(2, 3)); g.fillStyle = '#17181d';
    for (const [x, y, r, gaps] of [[-32, -19, -0.98, []], [32, 19, -0.98, [0, 1, 2]], [32, -19, 0.98, [0, 2]], [-32, 19, 0.98, [1]]]) { g.save(); g.translate(x, y); g.rotate(r); for (let i = 0; i < 3; i++) { const v = (i - 1) * 5 - 1.5; if (gaps.includes(i)) { g.fillRect(-9, v, 8, 3); g.fillRect(1, v, 8, 3); } else g.fillRect(-9, v, 18, 3); } g.restore(); } // 건곤감리
  }
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
  return (patches[key] = new THREE.MeshLambertMaterial({ map, transparent: ghost, opacity: ghost ? 0.38 : 1 }));
}
const coinMat = new THREE.MeshLambertMaterial({ color: '#f2c230', emissive: '#6b4a00' }), coinGeo = new THREE.CylinderGeometry(0.2, 0.2, 0.06, 16);
export const makeCoin = () => { const m = new THREE.Mesh(coinGeo, coinMat); m.castShadow = true; return m; };

// You: 역할이 정해졌을 때 입는 옷
const OUTFITS = {
  mafia: { shirt: '#1b1c22', pants: '#141519', shoes: '#08080a', art: 'suitred' }, spy: { shirt: '#8a6c48', pants: '#2b2c33', shoes: '#121216', art: 'trench', coat: true },
  sheriff: { shirt: '#d8c39a', pants: '#4a5f86', shoes: '#4a2f1d', art: 'sheriff' }, medic: { shirt: '#f4f6fa', pants: '#e6ebf2', shoes: '#c9ced9', art: 'medic' },
  police: { shirt: '#2f5d9e', pants: '#1a2440', shoes: '#0c0d12', art: 'police' }, soldier: { shirt: '#5c6b3a', pants: '#4f5c33', shoes: '#2b2117', art: 'army' },
  mp: { shirt: '#1a2b27', pants: '#1a2b27', shoes: '#0e0e10', art: 'mpdress', stripes: '#f2f2f2', patches: true }, hero: { shirt: '#c8242f', pants: '#1f3c88', shoes: '#c8242f', art: 'hero' },
};
// 동작마다 짓는 표정
const FEEL = { cola: 'happy', energy: 'happy', whistle: 'focus', call: 'scared', salute: 'focus', throw: 'focus' };

const down = new THREE.Vector3();
const CLAWS = [[-0.36, 0.2, 0.85], [-0.12, 0.26, 1.05], [0.12, 0.26, 1], [0.36, 0.2, 0.8], [0.3, -0.28, 0.55]]; // [옆, 앞, 길이]

export class Character {
  constructor(scene, look) { // look = { skin: 번호 }
    this.scene = scene;
    this.root = new THREE.Group();
    this.body = new THREE.Group();
    this.root.add(this.body);
    scene.add(this.root);
    this.m = newMotion();
    this.speed = 0; this.air = false; this.vy = 0; this.turn = 0; this.emote = 0; this.t = Math.random() * 9;
    this.buf = [];
    this.ghost = false;
    this.debris = null;
    this.hold = null; this.action = null; this.busy = null; this.busyT = 0; this.holdK = 0;
    this.mood = null; this.felt = null; this.feelT = 0; this.feel = null; // mood: 밖에서 정한 표정
    this.stun = false; this.stunK = 0; this.stars = null;
    this.hurt = false; this.hurtK = 0; this.hitT = 9; this.hitSide = 1; // 다친 상태, 맞은 뒤 지난 시간
    this.blinkAt = Math.random() * 3.9;
    this.setLook(look);
  }

  // 손에 든 물건
  // 다리가 길면 그만큼 몸을 올림. 다리를 벌리거나 꿇으면 덜 올라가서 발이 땅에 닿음
  settle() {
    const L = this.style.tall ?? 0;
    this.lift = L && L * Math.max(0, ...[this.legL, this.legR].map((leg) => -down.set(0, -1, 0).applyQuaternion(leg.quaternion).y));
    this.frame.position.y = this.lift;
  }

  setHold(kind) {
    if (kind === 'knife') kind = this.fists ? 'fists' : this.style.weapon ?? kind;
    if (this.style.fistsOnly && (kind === 'baton' || kind === 'scissors')) kind = 'fists';
    if (kind === 'fists' && this.style.lefty) kind = 'fistsL';
    if (kind === this.hold && (!this.prop || this.prop.parent === this.armR)) return;
    this.hold = kind;
    if (this.prop) drop(this.prop);
    this.prop = makeProp[kind]?.(this.style) ?? null; // 주먹은 든 것이 없음
    if (this.prop) { this.prop.position.set(0, -1.85 * this.reach, 0); this.armR.add(this.prop); }
  }

  // 한 번 하고 끝나는 동작 (휘두르기, 쏘기, 마시기 …)
  get fists() { return !!this.style.fists; }
  act(name) { this.feel = FEEL[name] ?? 'angry'; this.feelT = (ACTIONS[name]?.time ?? 0.4) + 0.45; if ((name === 'knife' && this.fists) || (this.style.fistsOnly && (name === 'baton' || name === 'scissors'))) name = this.style.lefty ? 'jabL' : 'jab'; if (name === 'dash' && this.style.weapon === 'bone') { this.setHold('knife'); name = 'smash'; } if (ACTIONS[name]) { this.action = { name, t: 0 }; this.item(ACTIONS[name].item); } }
  flinch() { this.hitT = 0; this.hitSide *= -1; } // 맞으면 움찔
  item(kind) { // 잠깐 드는 물건
    if (this.extra) drop(this.extra);
    this.extra = kind ? makeProp[kind]() : null;
    if (this.extra) { this.extra.position.set(0, -1.9, 0.2); this.armR.add(this.extra); }
    if (this.prop) this.prop.visible = !kind;
  }

  // 빛나게 하기 (지원 요청): 벽 너머로도 보임
  setGlow(on) {
    if (!!this.halo === on) return;
    if (!on) { this.root.remove(this.halo); this.halo = null; return; }
    this.halo = new THREE.Group();
    const s = new THREE.Sprite(haloMat); s.scale.set(11, 13, 1); s.position.y = 3;
    const beam = new THREE.Mesh(beamGeo, beamMat); beam.position.y = 30;
    this.halo.add(s, beam);
    this.root.add(this.halo);
  }

  // 기절: 머리 위에 별이 돎
  setStun(on) {
    if (this.stun === on) return;
    this.stun = on;
    if (!on) { this.stars.removeFromParent(); return; }
    this.stars ??= new THREE.Group().add(...[0, 1, 2, 3].map((i) => { const m = new THREE.Mesh(starGeo, starMat), a = (i / 4) * Math.PI * 2; m.position.set(Math.cos(a) * 1.15, 0, Math.sin(a) * 1.15); m.rotation.y = -a + Math.PI / 2; return m; }));
    this.stars.position.y = 5.5; this.root.add(this.stars);
  }

  setLook(look, ghost = this.ghost) {
    const key = JSON.stringify([look, ghost, !!picOf(look.pic)]);
    if (key === this.lookKey) return;
    this.lookKey = key;
    this.look = look; this.ghost = ghost; this.coin = null;
    this.body.clear();
    this.extra = null;
    const own = styleOf(look), pic = own.mine ? picOf(look.pic) : null, suit = own.mine ? OUTFITS[look.role] : null, S = (this.style = suit ? { ...own, glow: false, ...suit } : own), skin = mat(S.head, ghost), shirt = mat(S.shirt, ghost), pants = mat(S.pants, ghost), sleeves = mat(S.sleeve ?? S.shirt, ghost), shoes = mat(S.shoes, ghost);
    // 관절 6개: 허리(waist) · 목(head) · 어깨 2 · 엉덩이 2
    this.waist = new THREE.Group();
    const up = new THREE.Group();
    this.waist.position.y = 2; up.position.y = -2;
    this.waist.add(up);
    this.frame = new THREE.Group(); // 몸 전체. 키가 큰 캐릭터는 이것을 올림
    this.body.add(this.frame); this.frame.add(this.waist);
    const arm = (this.reach = S.tall ? 1.25 : 1), leg = 1 + (S.tall ?? 0) / 2, thin = S.bones ? 0.36 : 1;
    const stretch = (j, k) => { for (const m of j.children) { m.position.y *= k; m.scale.y *= k; } };
    const joint = (parent, geo, m, x, y, off) => {
      const j = new THREE.Group();
      j.position.set(x, y, 0);
      const mesh = new THREE.Mesh(geo, m);
      mesh.position.y = off;
      j.add(mesh);
      parent.add(j);
      return j;
    };
    const photo = pic && picMat(look.pic, pic, ghost), wrap = (j, part) => { j.children[0].geometry = picGeometry(part); j.children[0].material = photo; };
    this.torso = joint(up, G.torso, shirt, 0, 3, 0);
    const hand = S.hand ? mat(S.hand, ghost) : skin;
    this.armL = joint(up, G.limb, hand, 1.5, 3.9, -0.9);
    this.armR = joint(up, G.limb, hand, -1.5, 3.9, -0.9);
    if (pic) { wrap(this.armL, 'armL'); wrap(this.armR, 'armR'); if (!suit) wrap(this.torso, 'torso'); }
    for (const arm of S.bones || (pic && !suit) ? [] : [this.armL, this.armR]) { // 소매
      const sleeve = new THREE.Mesh(G.cube, sleeves);
      sleeve.scale.set(1.03, S.long ? 1.6 : 0.95, 1.03); sleeve.position.y = S.long ? -0.68 : -0.36;
      arm.add(sleeve);
      if (S.cuff) { const cuff = new THREE.Mesh(G.cube, mat(S.cuff, ghost)); cuff.scale.set(1.01, 0.16, 1.01); cuff.position.y = -1.54; arm.add(cuff); }
      if (S.stripes) for (let i = 0; i < 3; i++) { const m = new THREE.Mesh(G.cube, mat(S.stripes, ghost)); m.scale.set(1.06, 0.11, 1.06); m.position.y = -1.02 - i * 0.18; arm.add(m); }
      if (S.patches) { const m = new THREE.Mesh(G.cube, patch(arm === this.armL ? 'band' : 'flag', ghost)); m.scale.set(1.07, 0.5, 1.07); m.position.y = -0.3; arm.add(m); }
      if (S.claws) for (const [x, z, len] of CLAWS) { // 가시 손가락. 엄지는 몸 쪽
        const m = new THREE.Mesh(hatGeo.bang, mat('#1e2026', ghost));
        m.scale.set(0.13, len, 0.13); m.position.set(arm === this.armR ? x : -x, -1.86 - len / 2, z); arm.add(m);
      }
    }
    this.legL = joint(this.frame, G.limb, pants, 0.5, 2, -1);
    this.legR = joint(this.frame, G.limb, pants, -0.5, 2, -1);
    if (pic && !suit) { wrap(this.legL, 'legL'); wrap(this.legR, 'legR'); }
    for (const leg of pic && !suit ? [] : [this.legL, this.legR]) {
      const shoe = new THREE.Mesh(G.cube, shoes);
      shoe.scale.set(1.02, 0.4, 1.08); shoe.position.set(0, -1.8, 0.03);
      leg.add(shoe);
      if (S.coat) { const tail = new THREE.Mesh(G.cube, shirt); tail.scale.set(1.06, 0.95, 1.1); tail.position.y = -0.42; leg.add(tail); } // 자락은 다리를 따라 움직임
    }
    if (S.tall) { for (const j of [this.armL, this.armR]) stretch(j, arm); for (const j of [this.legL, this.legR]) stretch(j, leg); for (const j of [this.legL, this.legR]) { const s = j.children[1]; s.scale.y = 0.4; s.position.y = -2 * leg + 0.2; } }
    if (S.bones) { // 뼈: 가는 팔다리와 마디, 등뼈, 갈비뼈, 골반
      const part = (j, geo, x, y, z, w, h, d) => { const m = new THREE.Mesh(geo, skin); m.position.set(x, y, z); m.scale.set(w, h, d); j.add(m); };
      for (const j of [this.armL, this.armR, this.legL, this.legR]) { j.children[0].scale.set(thin, 1, thin); const end = j === this.armL || j === this.armR ? -1.75 : -1.7; for (const [y, r] of [[-0.05, 0.27], [end / 2, 0.24]]) part(j, hatGeo.ball, 0, y, 0, r, r, r); }
      for (const j of [this.armL, this.armR]) part(j, G.cube, 0, -1.72, 0, 0.56, 0.42, 0.5);
      for (const j of [this.legL, this.legR]) j.children[1].scale.set(0.66, 0.34, 1.05);
      this.torso.children[0].scale.set(0.17, 1, 0.34);
      part(this.torso, G.cube, 0, 0.84, 0, 2.6, 0.2, 0.34); part(this.torso, G.cube, 0, -0.86, 0, 1.5, 0.34, 0.62); part(this.torso, G.cube, 0, 0.3, 0.42, 0.24, 1, 0.14);
      for (const [y, w] of [[0.5, 0.84], [0.17, 0.88], [-0.16, 0.8], [-0.48, 0.62]]) part(this.torso, hatGeo.tube, 0, y, 0, w, 0.16, 0.46);
    }
    this.head = joint(up, G.head, skin, 0, 4, 0.6);
    const face = new THREE.Mesh(G.face, picture(`f${S.face}`, faceTexture(S.face), ghost));
    face.position.y = 0.6;
    this.face = face; this.felt = null; this.lens = null;
    if (pic) { wrap(this.head, 'head'); face.visible = false; }
    if (S.art !== 'none' && !(pic && !suit)) {
      const art = new THREE.Mesh(G.art, picture(`a${S.art}`, artTexture(S.art), ghost, S.glow));
      art.position.z = 0.512; art.userData.flat = true;
      this.torso.add(art);
    }
    if (S.hood) for (const [color, y, w, h, d] of [[S.hood, 0.98, 0.74, 0.3, 0.42], [S.hoodIn ?? '#43289c', 1.1, 0.5, 0.22, 0.28]]) { // 벗어서 목 뒤로 넘긴 후드
      const m = new THREE.Mesh(hatGeo.ball, mat(color, ghost)); m.position.set(0, y, -0.5); m.scale.set(w, h, d); this.torso.add(m);
    }
    if (S.sword) for (const [color, y, w, h] of [['#17171b', -0.2, 0.26, 2.3], ['#8a8a90', 1.02, 0.44, 0.1], ['#b9a15a', 1.34, 0.18, 0.56]]) { // 등에 비스듬히 멘 칼집과 손잡이
      const m = new THREE.Mesh(G.cube, mat(color, ghost)); m.position.set(-Math.sin(0.72) * y, Math.cos(0.72) * y, -0.62); m.rotation.z = 0.72; m.scale.set(w, h, 0.18); m.userData.hilt = y > 1; this.torso.add(m); // hilt: 칼을 뽑으면 없어지는 손잡이
    }
    if (S.tail) for (let i = 0; i < 6; i++) { const m = new THREE.Mesh(hatGeo.ball, mat(i > 4 ? '#a9b0be' : S.tail, ghost)), r = [0.16, 0.2, 0.25, 0.27, 0.24, 0.15][i]; m.position.set(0, -0.82 - Math.sin(i * 0.62) * 0.42, -0.6 - i * 0.2); m.scale.set(r, r, 0.24); this.torso.add(m); }
    if (S.pixels) [[-1.35, 0.9, -0.55], [1.3, 1.25, -0.4], [-1.2, 1.9, -0.2], [1.25, -0.2, -0.7], [-1.3, -0.5, -0.65], [0.5, 1.5, -0.95], [-0.5, 2.5, -0.45]].forEach(([x, y, z], i) => { const m = new THREE.Mesh(G.cube, mat(['*#22e6ff', '*#ff3dbb', '*#fff04a'][i % 3], ghost)); m.position.set(x, y, z); m.scale.setScalar(0.15 + (i % 3) * 0.06); m.userData.flat = true; this.torso.add(m); });
    const hat = hatParts(S.hat, ghost);
    hat.position.y = 0.6;
    this.head.add(face, hat);
    if (['psycop', 'phantom', 'mp', 'plague'].includes(S.hat)) { this.lens = new THREE.Mesh(hatGeo.plane, null); this.lens.scale.set(0.98, 0.26, 1); this.lens.position.set(0, 0.67, S.hat === 'plague' ? 0.745 : 0.685); this.lens.visible = false; this.lens.userData.flat = true; this.head.add(this.lens); }
    this.body.traverse((o) => { if (o.isMesh && o !== face && !o.userData.flat) { o.castShadow = !ghost; o.receiveShadow = !ghost; } });
    if (this.prop) this.armR.add(this.prop);
    this.settle();
  }

  // ── 표정 ──
  get feeling() {
    if (this.mood) return this.mood;
    if (this.finish != null) { let m = this.film?.path ? 'angry' : 'focus'; for (const [t, what] of this.film?.mood ?? []) if (this.finish >= t) m = what; return m; }
    if (this.stun) return 'dizzy';
    if (this.hitT < 0.7) return 'pain';
    if (this.feelT > 0) return this.feel;
    if (this.busy || this.block) return 'focus';
    if (this.emote) return this.emote === 3 ? 'focus' : 'happy';
    if (this.hurt) return 'pain';
    if (this.m.tire > 0.55) return 'tired';
    return (this.t + this.blinkAt) % 3.9 < 0.13 ? 'blink' : null;
  }
  express() {
    const now = this.feeling, m = this.style.grin && now === 'angry' ? 'happy' : now;
    if (m === this.felt) return;
    this.felt = m;
    const S = this.style, ghost = this.ghost;
    if (S.face !== 'none') this.face.material = m ? picture(`f${S.face}:${m}`, moodTexture(S.face, m, () => faceTexture(S.face).image), ghost) : picture(`f${S.face}`, faceTexture(S.face), ghost);
    if (this.lens) { this.lens.visible = !!m && m !== 'blink'; if (this.lens.visible) this.lens.material = lensMat(m, ghost); }
  }

  place([x, y, z, ry]) {
    this.buf = [];
    this.root.position.set(x, y, z);
    this.root.rotation.y = ry;
  }

  // 다른 사람: 서버에서 받은 위치를 모아 두고 조금 늦게 이어서 그림. d = [x, y, z, 방향, 속도, 상태, 감정 표현]
  push(d) {
    const t = performance.now(), L = this.buf.at(-1);
    if (L && Math.hypot(L.d[0] - d[0], L.d[2] - d[2]) > 25) this.buf = []; // 순간 이동
    else if (L && t - L.t > 250) this.buf.push({ t: t - 100, d: L.d }); // 쉬다가 움직이기 시작한 순간
    this.buf.push({ t, d });
    if (this.buf.length > 30) this.buf.shift();
  }

  glide(dt) {
    const B = this.buf, now = performance.now() - BUFFER;
    if (!B.length) return;
    while (B.length > 1 && B[1].t <= now) B.shift();
    const A = B[0].d, N = B[1]?.d ?? A, k = B[1] ? Math.min(1, Math.max(0, (now - B[0].t) / Math.max(1, B[1].t - B[0].t))) : 0;
    const mix = (i) => A[i] + (N[i] - A[i]) * k, dy = N[3] - A[3];
    const yaw = A[3] + Math.atan2(Math.sin(dy), Math.cos(dy)) * k, was = this.root.rotation.y;
    this.root.position.set(mix(0), mix(1), mix(2));
    this.root.rotation.y = yaw;
    this.turn = Math.atan2(Math.sin(yaw - was), Math.cos(yaw - was)) / Math.max(dt, 0.001);
    this.speed = mix(4); this.air = !!(A[5] & 1); this.vy = A[5] & 4 ? 1 : -1; this.emote = A[6];
  }

  animate(dt) {
    this.t += dt;
    animChar(this, dt, this);
    this.hurtK += ((this.hurt ? 1 : 0) - this.hurtK) * Math.min(1, dt * 5);
    this.armL.position.set(1.5, 3.9, 0);
    if (this.hurtK > 0.01 && !this.emote) wounded(this, this.hurtK, this.t);
    this.stunK += ((this.stun ? 1 : 0) - this.stunK) * Math.min(1, dt * 7);
    if (this.stunK > 0.01) stunned(this, this.stunK, this.t);
    if (this.stun) { this.stars.position.set(0, 5.5 + Math.sin(this.t * 3) * 0.08, 0.75); this.stars.rotation.y = this.t * 3.4; }
    // 걷기 동작 위에 무기 자세와 공격 동작을 덮어씀
    this.holdK += ((this.hold && HOLDS[this.hold] ? 1 : 0) - this.holdK) * Math.min(1, dt * 12);
    if (this.hold && HOLDS[this.hold]) HOLDS[this.hold](this, this.holdK, this.t);
    if (this.busy) { this.busyT += dt; ACTIONS[this.busy]?.pose(this, this.busyT, this.t); }
    if (this.action) {
      const a = ACTIONS[this.action.name];
      this.action.t += dt;
      a.pose(this, this.action.t, this.t);
      if (this.action.t >= a.time) { this.action = null; this.item(null); }
    }
    if (this.block) ACTIONS.block.pose(this, 1, this.t);
    this.hitT += dt;
    if (this.hitT < FLINCH) flinch(this, this.hitT, this.hitSide);
    if (this.finish != null) killerPose(this, this.finish, this.film);
    if (this.style.tall) this.settle();
    if (this.style.coin) this.toss(dt);
    this.feelT -= dt; this.express();
    if (this.halo) this.halo.children[0].material.opacity = 0.75 + Math.sin(this.t * 7) * 0.2;
    if (this.ghost) this.body.position.y += 0.5 + Math.sin(this.t * 2) * 0.2;
  }

  // Gamester: 걸으면서 동전을 튕겼다 받음
  toss(dt) {
    const on = this.speed > 1 && !this.air && !this.hold && !this.action && !this.busy && !this.stun && !this.hurt && !this.emote && !this.ghost && this.finish == null;
    this.coinK = (this.coinK ?? 0) + ((on ? 1 : 0) - (this.coinK ?? 0)) * Math.min(1, dt * 9);
    if (!this.coin) { if (!on) return; this.coin = makeCoin(); }
    if (this.coin.parent !== this.torso.parent) this.torso.parent.add(this.coin);
    this.coin.visible = on && this.coinK > 0.6;
    if (this.coinK < 0.01) return;
    const u = (this.t / 0.95) % 1, flick = Math.exp(-(((u < 0.5 ? u : u - 1) / 0.07) ** 2)), a = -1.15 - flick * 0.3, r = this.armR.rotation;
    r.set(r.x + (a - r.x) * this.coinK, r.y * (1 - this.coinK), r.z * (1 - this.coinK));
    this.coin.position.set(-1.5, 3.9 - Math.cos(1.15) * 2.05 + 0.4 + 8.4 * u * (1 - u), Math.sin(1.15) * 2.05);
    this.coin.rotation.set(u * Math.PI * 7, 0, 0);
  }

  // 탈락하면 몸이 조각조각 흩어집니다.
  shatter() {
    if (this.debris) return;
    this.root.updateMatrixWorld(true);
    this.debris = { t: 0, parts: [] };
    for (const part of [this.torso, this.armL, this.armR, this.legL, this.legR, this.head]) {
      const c = part.clone();
      part.matrixWorld.decompose(c.position, c.quaternion, c.scale);
      this.scene.add(c);
      this.debris.parts.push({ m: c, v: new THREE.Vector3((Math.random() - 0.5) * 18, 12 + Math.random() * 14, (Math.random() - 0.5) * 18), w: new THREE.Vector3().randomDirection().multiplyScalar(7), floor: this.root.position.y });
    }
  }

  updateDebris(dt) {
    if (!this.debris) return;
    this.debris.t += dt;
    for (const { m, v, w, floor } of this.debris.parts) {
      v.y -= 60 * dt;
      m.position.addScaledVector(v, dt);
      m.rotation.x += w.x * dt; m.rotation.y += w.y * dt; m.rotation.z += w.z * dt;
      if (m.position.y < floor + 0.6 && v.y < 0) { m.position.y = floor + 0.6; v.y *= -0.35; v.x *= 0.6; v.z *= 0.6; w.multiplyScalar(0.5); }
      if (this.debris.t > 3) m.scale.setScalar(Math.max(0.001, 1 - (this.debris.t - 3) * 2));
    }
    if (this.debris.t > 3.5) this.clearDebris();
  }

  clearDebris() {
    this.debris?.parts.forEach(({ m }) => this.scene.remove(m));
    this.debris = null;
  }

  dispose() { this.clearDebris(); this.scene.remove(this.root); }
}
