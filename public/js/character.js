// 블록 캐릭터: 머리, 몸통, 팔다리 6조각 + 겉모습(얼굴, 옷 그림, 모자)
import * as THREE from 'three';
import { SKINS } from 'shared/avatar.js';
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
  if (i === 'flat') { eye(90); eye(166); line(10, 98, 174, 158, 174); }
  if (i === 'suspect') { eye(90, 104, 13, 16); eye(166, 104, 13, 16); line(11, 66, 70, 112, 84); line(11, 144, 74, 188, 60); line(10, 104, 180, 134, 172, 160, 176); }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return (faceCache[i] = t);
}

const matCache = new Map();
function mat(color, ghost) {
  const key = color + (ghost ? '~' : '');
  if (!matCache.has(key)) matCache.set(key, new THREE.MeshLambertMaterial({ color, transparent: ghost, opacity: ghost ? 0.38 : 1 }));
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
  if (kind === 'suit') { poly('#f8f9fa', 78, 0, 178, 0, 128, 140); poly('#22357a', 116, 0, 140, 0, 136, 24, 146, 100, 128, 128, 110, 100, 120, 24); poly('#39415a', 78, 0, 52, 0, 40, 62, 128, 156); poly('#39415a', 178, 0, 204, 0, 216, 62, 128, 156); dot('#0c0d12', 128, 182, 7); dot('#0c0d12', 128, 220, 7); box('#f8f9fa', 182, 92, 34, 9); }
  if (kind === 'jacket') { // 앞이 열린 갈색 자켓, 속에는 검은 옷
    poly('#15161a', 84, 0, 172, 0, 162, 256, 94, 256); poly('#54331d', 84, 0, 52, 0, 40, 74, 92, 128); poly('#54331d', 172, 0, 204, 0, 216, 74, 164, 128);
    box('#c9a24b', 91, 128, 4, 128); box('#c9a24b', 161, 128, 4, 128); box('#54331d', 22, 168, 50, 6); box('#54331d', 184, 168, 50, 6); box('#54331d', 0, 238, 94, 18); box('#54331d', 162, 238, 94, 18);
  }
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
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return (artCache[kind] = t);
}

// 모자. [모양, 색, x, y, z, 가로, 높이, 세로], 머리 가운데가 0이고 머리 꼭대기는 0.6. 원기둥과 반구의 크기는 반지름
const hatGeo = {
  box: G.cube,
  tube: new THREE.CylinderGeometry(1, 1, 1, 20),
  taper: new THREE.CylinderGeometry(0.85, 1, 1, 20),
  dome: new THREE.SphereGeometry(1, 20, 10, 0, 7, 0, Math.PI / 2),
  ball: new THREE.SphereGeometry(1, 14, 10),
  mask: new THREE.CylinderGeometry(0.62, 0.8, 1, 4), // 가운데가 각진 복면 앞부분
  bang: new THREE.ConeGeometry(1, 1, 5).rotateX(Math.PI), // 아래로 뾰족한 앞머리
  hood: new THREE.SphereGeometry(1, 24, 14, Math.PI * 0.8, Math.PI * 1.4), // 얼굴 쪽이 열린 공
};
const FRINGE = [0.34, 0.27, 0.36, 0.28, 0.35, 0.26, 0.34];
const hair = (color, len = 1) => [
  ['dome', color, 0, 0.2, 0, 0.71, 0.62, 0.71], ['hood', color, 0, 0.1, -0.04, 0.73, 0.66, 0.73],
  ...[-0.95, -0.62, -0.3, 0.02, 0.34, 0.66, 0.96].map((a, i) => ['bang', color, Math.sin(a) * 0.62, 0.17 + 0.17 * (1 - len), Math.cos(a) * 0.62, 0.17, FRINGE[i] * len, 0.13]),
];
const HATS = {
  brown: hair('#4a2f1d', 0.8),
  none: [],
  tall: hair('#6b3f1e', 0.8),
  fedora: [['tube', '#22252f', 0, 0.42, 0, 1.08, 0.1, 1.08], ['taper', '#22252f', 0, 0.82, 0, 0.68, 0.72, 0.68], ['tube', '#c4281c', 0, 0.56, 0, 0.7, 0.18, 0.7]],
  sidecap: [['tube', '#b3202a', 0, 0.42, 0, 0.68, 0.2, 0.68], ['dome', '#b3202a', 0, 0.5, 0, 0.68, 0.42, 0.68], ['ball', '#9a1a23', 0, 0.92, 0, 0.09, 0.05, 0.09], ['box', '#9a1a23', 0.8, 0.36, 0.08, 0.74, 0.08, 0.86]], // 챙이 옆으로 간 빨간 모자
  scientist: [ // 옆으로 뻗친 흰 머리
    ['dome', '#e9eef2', 0, 0.3, -0.03, 0.73, 0.56, 0.73], ['hood', '#e9eef2', 0, 0.12, -0.05, 0.72, 0.62, 0.72],
    ...[-1, 1].flatMap((s) => [['ball', '#e9eef2', s * 0.76, 0.2, -0.08, 0.34, 0.3, 0.42], ['ball', '#f8fafc', s * 0.92, 0.42, -0.12, 0.24, 0.22, 0.28], ['ball', '#dfe5eb', s * 0.84, -0.06, -0.14, 0.24, 0.22, 0.32]]),
  ],
  ninja: [ // 보라 두건과 검은 복면. 눈만 보임
    ['tube', '#5b3a86', 0, 0.44, 0, 0.67, 0.4, 0.67], ['dome', '#5b3a86', 0, 0.6, 0, 0.67, 0.2, 0.67], ['hood', '#5b3a86', 0, 0, -0.03, 0.72, 0.9, 0.7], ['tube', '#26262e', 0, -0.36, 0, 0.67, 0.54, 0.67], ['tube', '#26262e', 0, 0.3, 0, 0.7, 0.14, 0.7],
    ['box', '#26262e', 0.16, 0.12, -0.82, 0.14, 0.5, 0.08], ['box', '#26262e', -0.12, 0.06, -0.82, 0.14, 0.62, 0.08],
  ],
  beanie: [['dome', '#c92a2a', 0, 0.24, 0, 0.7, 0.8, 0.7], ['tube', '#f8f9fa', 0, 0.28, 0, 0.72, 0.26, 0.72], ['ball', '#f8f9fa', 0, 1.12, 0, 0.22, 0.22, 0.22]],
  chef: [['tube', '#dee2e6', 0, 0.68, 0, 0.64, 0.5, 0.64], ['ball', '#ffffff', 0, 1.15, 0, 0.86, 0.4, 0.86]],
  straw: [['tube', '#e9c46a', 0, 0.42, 0, 1.2, 0.08, 1.2], ['dome', '#e9c46a', 0, 0.44, 0, 0.68, 0.62, 0.68], ['tube', '#a63d2f', 0, 0.54, 0, 0.7, 0.15, 0.7]],
  psycop: [ // 검은 머리, 선글라스, 빨간 복면
    ...hair('#15151a'),
    ...[-1, 1].flatMap((s) => [['box', '#0a0a0d', s * 0.27, 0.07, 0.61, 0.44, 0.24, 0.12], ['box', '#5f7391', s * 0.27 - 0.1, 0.13, 0.673, 0.13, 0.05, 0.01], ['box', '#0a0a0d', s * 0.62, 0.13, 0.28, 0.07, 0.07, 0.66]]), ['box', '#0a0a0d', 0, 0.13, 0.63, 0.16, 0.07, 0.1],
    ['tube', '#c3202b', 0, -0.34, 0, 0.665, 0.58, 0.665], ['mask', '#c3202b', 0, -0.33, 0.5, 0.46, 0.56, 0.32], ['tube', '#9c1822', 0, -0.045, 0, 0.675, 0.035, 0.675], ['tube', '#9c1822', 0, -0.47, 0, 0.675, 0.03, 0.675],
  ],
};
function hatParts(kind, ghost) {
  const g = new THREE.Group();
  for (const [shape, color, x, y, z, w, h, d] of HATS[kind]) {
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

const pictures = new Map();
function picture(key, map, ghost) {
  key += ghost ? '~' : '';
  if (!pictures.has(key)) pictures.set(key, new THREE.MeshLambertMaterial({ map, transparent: true, opacity: ghost ? 0.6 : 1, depthWrite: false }));
  return pictures.get(key);
}

// 화면에서 빼고 그래픽 메모리도 비움 (같이 쓰는 모양은 다음에 쓸 때 다시 올라감)
export function drop(o) { o.removeFromParent(); o.traverse((m) => m.geometry?.dispose()); }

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
    this.stun = false; this.stunK = 0; this.stars = null;
    this.hurt = false; this.hurtK = 0; this.hitT = FLINCH; this.hitSide = 1; // 다친 상태, 맞은 뒤 지난 시간
    this.setLook(look);
  }

  // 손에 든 물건
  // 다리가 길면 그만큼 몸을 올림. 다리를 벌리거나 꿇으면 덜 올라가서 발이 땅에 닿음
  settle() {
    const L = SKINS[this.look.skin].tall ?? 0;
    this.lift = L && L * Math.max(0, ...[this.legL, this.legR].map((leg) => -down.set(0, -1, 0).applyQuaternion(leg.quaternion).y));
    this.frame.position.y = this.lift;
  }

  setHold(kind) {
    if (kind === 'knife') kind = this.fists ? 'fists' : SKINS[this.look.skin]?.weapon ?? kind;
    if (kind === this.hold && (!this.prop || this.prop.parent === this.armR)) return;
    this.hold = kind;
    if (this.prop) drop(this.prop);
    this.prop = makeProp[kind]?.() ?? null; // 주먹은 든 것이 없음
    if (this.prop) { this.prop.position.set(0, -1.85 * this.reach, 0); this.armR.add(this.prop); }
  }

  // 한 번 하고 끝나는 동작 (휘두르기, 쏘기, 마시기 …)
  get fists() { return !!SKINS[this.look.skin]?.fists; }
  act(name) { if (name === 'knife' && this.fists) name = 'jab'; if (name === 'dash' && SKINS[this.look.skin]?.weapon === 'bone') { this.setHold('knife'); name = 'smash'; } if (ACTIONS[name]) { this.action = { name, t: 0 }; this.item(ACTIONS[name].item); } }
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
    const key = JSON.stringify([look, ghost]);
    if (key === this.lookKey) return;
    this.lookKey = key;
    this.look = look; this.ghost = ghost;
    this.body.clear();
    this.extra = null;
    const S = SKINS[look.skin] ?? SKINS[0], skin = mat(S.head, ghost), shirt = mat(S.shirt, ghost), pants = mat(S.pants, ghost), sleeves = mat(S.sleeve ?? S.shirt, ghost), shoes = mat(S.shoes, ghost);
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
    this.torso = joint(up, G.torso, shirt, 0, 3, 0);
    const hand = S.hand ? mat(S.hand, ghost) : skin;
    this.armL = joint(up, G.limb, hand, 1.5, 3.9, -0.9);
    this.armR = joint(up, G.limb, hand, -1.5, 3.9, -0.9);
    for (const arm of S.bones ? [] : [this.armL, this.armR]) { // 소매
      const sleeve = new THREE.Mesh(G.cube, sleeves);
      sleeve.scale.set(1.03, S.long ? 1.6 : 0.95, 1.03); sleeve.position.y = S.long ? -0.68 : -0.36;
      arm.add(sleeve);
      if (S.cuff) { const cuff = new THREE.Mesh(G.cube, mat(S.cuff, ghost)); cuff.scale.set(1.01, 0.16, 1.01); cuff.position.y = -1.54; arm.add(cuff); }
      if (S.claws) for (const [x, z, len] of CLAWS) { // 가시 손가락. 엄지는 몸 쪽
        const m = new THREE.Mesh(hatGeo.bang, mat('#1e2026', ghost));
        m.scale.set(0.13, len, 0.13); m.position.set(arm === this.armR ? x : -x, -1.86 - len / 2, z); arm.add(m);
      }
    }
    this.legL = joint(this.frame, G.limb, pants, 0.5, 2, -1);
    this.legR = joint(this.frame, G.limb, pants, -0.5, 2, -1);
    for (const leg of [this.legL, this.legR]) {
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
    if (S.art !== 'none') {
      const art = new THREE.Mesh(G.art, picture(`a${S.art}`, artTexture(S.art), ghost));
      art.position.z = 0.512; art.userData.flat = true;
      this.torso.add(art);
    }
    if (S.hood) for (const [color, y, w, h, d] of [[S.hood, 0.98, 0.74, 0.3, 0.42], ['#43289c', 1.1, 0.5, 0.22, 0.28]]) { // 벗어서 목 뒤로 넘긴 후드
      const m = new THREE.Mesh(hatGeo.ball, mat(color, ghost)); m.position.set(0, y, -0.5); m.scale.set(w, h, d); this.torso.add(m);
    }
    if (S.sword) for (const [color, y, w, h] of [['#17171b', -0.2, 0.26, 2.3], ['#8a8a90', 1.02, 0.44, 0.1], ['#b9a15a', 1.34, 0.18, 0.56]]) { // 등에 비스듬히 멘 칼집과 손잡이
      const m = new THREE.Mesh(G.cube, mat(color, ghost)); m.position.set(-Math.sin(0.72) * y, Math.cos(0.72) * y, -0.62); m.rotation.z = 0.72; m.scale.set(w, h, 0.18); m.userData.hilt = y > 1; this.torso.add(m); // hilt: 칼을 뽑으면 없어지는 손잡이
    }
    const hat = hatParts(S.hat, ghost);
    hat.position.y = 0.6;
    this.head.add(face, hat);
    this.body.traverse((o) => { if (o.isMesh && o !== face && !o.userData.flat) { o.castShadow = !ghost; o.receiveShadow = !ghost; } });
    if (this.prop) this.armR.add(this.prop);
    this.settle();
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
    if (this.hitT < FLINCH) flinch(this, this.hitT += dt, this.hitSide);
    if (this.finish != null) killerPose(this, this.finish, this.film);
    if (SKINS[this.look.skin].tall) this.settle();
    if (this.halo) this.halo.children[0].material.opacity = 0.75 + Math.sin(this.t * 7) * 0.2;
    if (this.ghost) this.body.position.y += 0.5 + Math.sin(this.t * 2) * 0.2;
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
