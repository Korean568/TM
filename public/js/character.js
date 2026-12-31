// 블록 캐릭터: 머리, 몸통, 팔다리 6조각 + 스킨(얼굴, 옷 그림, 모자)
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
  if (i === 'flat') { eye(90); eye(166); line(10, 98, 174, 158, 174); }
  if (i === 'suspect') { eye(90, 104, 13, 16); eye(166, 104, 13, 16); line(11, 66, 70, 112, 84); line(11, 144, 74, 188, 60); line(10, 104, 180, 134, 172, 160, 176); }
  if (i === 'shades') {
    g.beginPath(); g.roundRect(46, 70, 74, 48, 12); g.roundRect(136, 70, 74, 48, 12); g.fill(); line(12, 40, 78, 216, 78);
    g.strokeStyle = '#6f86a8'; line(7, 62, 100, 82, 82); line(7, 152, 100, 172, 82);
    g.strokeStyle = '#17181d'; smile(140, 40, 9);
  }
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

// 체크무늬 바지
function plaid(color, [dark, light], ghost) {
  const key = color + dark + light + (ghost ? '~' : '');
  if (!matCache.has(key)) {
    const c = document.createElement('canvas'), g = c.getContext('2d');
    c.width = c.height = 128;
    const band = (col, alpha, at, w) => { g.globalAlpha = alpha; g.fillStyle = col; g.fillRect(at, 0, w, 128); g.fillRect(0, at, 128, w); };
    g.fillStyle = color; g.fillRect(0, 0, 128, 128);
    for (const x of [0, 64]) { band(dark, 0.55, x + 6, 26); band(light, 0.75, x + 46, 3); band(light, 0.35, x + 18, 2); }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    matCache.set(key, new THREE.MeshLambertMaterial({ map: t, transparent: ghost, opacity: ghost ? 0.38 : 1 }));
  }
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
  if (kind === 'suit') { poly('#f8f9fa', 78, 0, 178, 0, 128, 140); poly('#c4281c', 116, 0, 140, 0, 136, 24, 146, 100, 128, 128, 110, 100, 120, 24); poly('#39415a', 78, 0, 52, 0, 40, 62, 128, 156); poly('#39415a', 178, 0, 204, 0, 216, 62, 128, 156); dot('#0c0d12', 128, 182, 7); dot('#0c0d12', 128, 220, 7); box('#f8f9fa', 182, 92, 34, 9); }
  if (kind === 'vest') { // 누빔 조끼
    for (let y = 40; y < 256; y += 44) { box('#0e0f14', 0, y, 256, 5); box('#2f323d', 0, y + 5, 256, 3); }
    poly('#1f2f63', 92, 0, 164, 0, 128, 44); box('#0b0c10', 122, 40, 12, 216); for (let y = 44; y < 256; y += 12) box('#8d93a3', 125, y, 6, 6);
    box('#0e0f14', 34, 176, 56, 5); box('#0e0f14', 166, 176, 56, 5);
  }
  if (kind === 'hoodie') { poly('#5030b0', 60, 150, 196, 150, 222, 232, 34, 232); box('#f1f3f5', 98, 0, 7, 74); box('#f1f3f5', 151, 0, 7, 62); poly('#5030b0', 64, 0, 192, 0, 160, 26, 96, 26); }
  if (kind === 'chef') { poly('#c92a2a', 66, 0, 190, 0, 144, 36, 158, 72, 128, 52, 98, 72, 112, 36); box('#ced4da', 126, 60, 4, 196); for (const y of [98, 146, 194]) { dot('#343a40', 98, y, 9); dot('#343a40', 158, y, 9); } }
  if (kind === 'overalls') { box('#1c5d99', 44, 0, 32, 96); box('#1c5d99', 180, 0, 32, 96); box('#1c5d99', 44, 88, 168, 168); box('#17497a', 88, 124, 80, 62); dot('#ffd43b', 60, 100, 10); dot('#ffd43b', 196, 100, 10); }
  if (kind === 'star') { const p = []; for (let k = 0; k < 10; k++) { const r = k % 2 ? 34 : 80, a = -Math.PI / 2 + (k * Math.PI) / 5; p.push(128 + Math.cos(a) * r, 128 + Math.sin(a) * r); } poly('#20242e', ...p); }
  if (kind === 'royal') { box('#fcc419', 116, 0, 24, 256); poly('#1c7ed6', 0, 10, 0, 62, 220, 256, 256, 256, 256, 236); for (const y of [50, 110, 170, 230]) dot('#fff3bf', 128, y, 8); dot('#fcc419', 70, 92, 20); }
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
  spike: new THREE.ConeGeometry(1, 1, 4),
  mask: new THREE.CylinderGeometry(0.62, 0.8, 1, 4), // 가운데가 각진 복면 앞부분
  bang: new THREE.ConeGeometry(1, 1, 5).rotateX(Math.PI), // 아래로 뾰족한 앞머리
  hood: new THREE.SphereGeometry(1, 24, 14, Math.PI * 0.8, Math.PI * 1.4), // 얼굴 쪽이 열린 공
};
const ring = (n, f) => Array.from({ length: n }, (_, k) => f(Math.cos((k / n) * Math.PI * 2), Math.sin((k / n) * Math.PI * 2), k));
const HATS = {
  none: [],
  fedora: [['tube', '#22252f', 0, 0.42, 0, 1.08, 0.1, 1.08], ['taper', '#22252f', 0, 0.82, 0, 0.68, 0.72, 0.68], ['tube', '#c4281c', 0, 0.56, 0, 0.7, 0.18, 0.7]],
  cap: [['dome', '#e03131', 0, 0.28, 0, 0.69, 0.69, 0.69], ['box', '#c92a2a', 0, 0.32, 0.86, 0.96, 0.1, 0.72], ['tube', '#ffffff', 0, 0.98, 0, 0.1, 0.08, 0.1]],
  crown: [['tube', '#fcc419', 0, 0.66, 0, 0.65, 0.34, 0.65], ...ring(6, (x, z) => ['spike', '#fcc419', x * 0.54, 1, z * 0.54, 0.17, 0.44, 0.17]), ...ring(6, (x, z, k) => ['box', k % 2 ? '#e03131' : '#1c7ed6', x * 0.62, 0.66, z * 0.62, 0.14, 0.14, 0.14])],
  beanie: [['dome', '#c92a2a', 0, 0.24, 0, 0.7, 0.8, 0.7], ['tube', '#f8f9fa', 0, 0.28, 0, 0.72, 0.26, 0.72], ['ball', '#f8f9fa', 0, 1.12, 0, 0.22, 0.22, 0.22]],
  chef: [['tube', '#dee2e6', 0, 0.68, 0, 0.64, 0.5, 0.64], ['ball', '#ffffff', 0, 1.15, 0, 0.86, 0.4, 0.86]],
  straw: [['tube', '#e9c46a', 0, 0.42, 0, 1.2, 0.08, 1.2], ['dome', '#e9c46a', 0, 0.44, 0, 0.68, 0.62, 0.68], ['tube', '#a63d2f', 0, 0.54, 0, 0.7, 0.15, 0.7]],
  psycop: [ // 검은 머리, 선글라스, 빨간 복면
    ['dome', '#15151a', 0, 0.2, 0, 0.71, 0.62, 0.71], ['hood', '#15151a', 0, 0.1, -0.04, 0.73, 0.66, 0.73],
    ...[-0.95, -0.62, -0.3, 0.02, 0.34, 0.66, 0.96].map((a, i) => ['bang', '#15151a', Math.sin(a) * 0.62, 0.17, Math.cos(a) * 0.62, 0.17, [0.34, 0.27, 0.36, 0.28, 0.35, 0.26, 0.34][i], 0.13]),
    ...[-1, 1].flatMap((s) => [['box', '#0a0a0d', s * 0.27, 0.07, 0.61, 0.44, 0.24, 0.12], ['box', '#5f7391', s * 0.27 - 0.1, 0.13, 0.673, 0.13, 0.05, 0.01], ['box', '#0a0a0d', s * 0.62, 0.13, 0.28, 0.07, 0.07, 0.66]]), ['box', '#0a0a0d', 0, 0.13, 0.63, 0.16, 0.07, 0.1],
    ['tube', '#c3202b', 0, -0.34, 0, 0.665, 0.58, 0.665], ['mask', '#c3202b', 0, -0.33, 0.5, 0.46, 0.56, 0.32], ['tube', '#9c1822', 0, -0.045, 0, 0.675, 0.035, 0.675], ['tube', '#9c1822', 0, -0.47, 0, 0.675, 0.03, 0.675],
  ],
  hood: [['hood', '#6741d9', 0, 0.06, -0.06, 0.84, 0.84, 0.84]],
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
  setHold(kind) {
    if (kind === this.hold && this.prop?.parent === this.armR) return;
    this.hold = kind;
    if (this.prop) drop(this.prop);
    this.prop = kind ? makeProp[kind]() : null;
    if (this.prop) { this.prop.position.set(0, -1.85, 0); this.armR.add(this.prop); }
  }

  // 한 번 하고 끝나는 동작 (휘두르기, 쏘기, 마시기 …)
  act(name) { if (ACTIONS[name]) { this.action = { name, t: 0 }; this.item(ACTIONS[name].item); } }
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
    const S = SKINS[look.skin] ?? SKINS[0], skin = mat(S.head, ghost), shirt = mat(S.shirt, ghost), pants = S.check ? plaid(S.pants, S.check, ghost) : mat(S.pants, ghost), sleeves = mat(S.sleeve ?? S.shirt, ghost), shoes = mat(S.shoes, ghost);
    // 관절 6개: 허리(waist) · 목(head) · 어깨 2 · 엉덩이 2
    this.waist = new THREE.Group();
    const up = new THREE.Group();
    this.waist.position.y = 2; up.position.y = -2;
    this.waist.add(up);
    this.body.add(this.waist);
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
    this.armL = joint(up, G.limb, skin, 1.5, 3.9, -0.9);
    this.armR = joint(up, G.limb, skin, -1.5, 3.9, -0.9);
    for (const arm of [this.armL, this.armR]) { // 소매
      const sleeve = new THREE.Mesh(G.cube, sleeves);
      sleeve.scale.set(1.03, S.long ? 1.6 : 0.95, 1.03); sleeve.position.y = S.long ? -0.68 : -0.36;
      arm.add(sleeve);
    }
    this.legL = joint(this.body, G.limb, pants, 0.5, 2, -1);
    this.legR = joint(this.body, G.limb, pants, -0.5, 2, -1);
    for (const leg of [this.legL, this.legR]) {
      const shoe = new THREE.Mesh(G.cube, shoes);
      shoe.scale.set(1.02, 0.4, 1.08); shoe.position.set(0, -1.8, 0.03);
      leg.add(shoe);
    }
    this.head = joint(up, G.head, skin, 0, 4, 0.6);
    const face = new THREE.Mesh(G.face, picture(`f${S.face}`, faceTexture(S.face), ghost));
    face.position.y = 0.6;
    if (S.art !== 'none') {
      const art = new THREE.Mesh(G.art, picture(`a${S.art}`, artTexture(S.art), ghost));
      art.position.z = 0.512; art.userData.flat = true;
      this.torso.add(art);
    }
    const hat = hatParts(S.hat, ghost);
    hat.position.y = 0.6;
    this.head.add(face, hat);
    this.body.traverse((o) => { if (o.isMesh && o !== face && !o.userData.flat) { o.castShadow = !ghost; o.receiveShadow = !ghost; } });
    if (this.prop) this.armR.add(this.prop);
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
