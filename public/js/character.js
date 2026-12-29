// 블록 캐릭터: 머리, 몸통, 팔다리 6조각 + 얼굴 + 모자
import * as THREE from 'three';
import { LOOK } from 'shared/avatar.js';
import { animChar, newMotion } from './motion.js';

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
  cube: new THREE.BoxGeometry(1, 1, 1),
};

const faceCache = [];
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
  if (i === 0) { eye(90); eye(166); smile(122, 56, 10); }
  if (i === 1) {
    eye(88); eye(168);
    g.beginPath(); g.moveTo(72, 142); g.quadraticCurveTo(128, 152, 184, 142); g.quadraticCurveTo(176, 214, 128, 214); g.quadraticCurveTo(80, 214, 72, 142); g.fill();
    g.fillStyle = '#ff6b6b'; g.beginPath(); g.ellipse(128, 198, 28, 13, 0, 0, 7); g.fill();
  }
  if (i === 2) { eye(90); eye(166); line(10, 98, 174, 158, 174); }
  if (i === 3) { eye(90, 104, 13, 16); eye(166, 104, 13, 16); line(11, 66, 70, 112, 84); line(11, 144, 74, 188, 60); line(10, 104, 180, 134, 172, 160, 176); }
  if (i === 4) {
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

function hatParts(i, ghost) {
  const g = new THREE.Group();
  const add = (geo, color, x, y, z, sx = 1, sy = 1, sz = 1) => {
    const m = new THREE.Mesh(geo, mat(color, ghost));
    m.position.set(x, y, z); m.scale.set(sx, sy, sz);
    g.add(m);
    return m;
  };
  const cyl = (a, b, h, n = 20) => new THREE.CylinderGeometry(a, b, h, n);
  if (i === 1) { add(cyl(1.08, 1.08, 0.1), '#22252f', 0, 0.42, 0); add(cyl(0.58, 0.68, 0.72), '#22252f', 0, 0.82, 0); add(cyl(0.69, 0.7, 0.18), '#c4281c', 0, 0.56, 0); }
  if (i === 2) { add(new THREE.SphereGeometry(0.69, 20, 10, 0, 7, 0, Math.PI / 2), '#e03131', 0, 0.28, 0); add(G.cube, '#c92a2a', 0, 0.32, 0.86, 0.96, 0.1, 0.72); add(cyl(0.1, 0.1, 0.08), '#ffffff', 0, 0.98, 0); }
  if (i === 3) { add(cyl(0.66, 0.6, 0.34), '#fcc419', 0, 0.66, 0); for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; add(new THREE.ConeGeometry(0.17, 0.44, 4), '#fcc419', Math.cos(a) * 0.54, 1, Math.sin(a) * 0.54); add(G.cube, k % 2 ? '#e03131' : '#1c7ed6', Math.cos(a) * 0.62, 0.66, Math.sin(a) * 0.62, 0.14, 0.14, 0.14); } }
  if (i === 4) { add(new THREE.SphereGeometry(0.7, 18, 10, 0, 7, 0, Math.PI / 2), '#1098ad', 0, 0.24, 0, 1, 1.15, 1); add(cyl(0.72, 0.72, 0.26), '#e3fafc', 0, 0.28, 0); add(new THREE.SphereGeometry(0.22, 10, 8), '#e3fafc', 0, 1.12, 0); }
  if (i === 5) { add(G.cube, '#4a2c17', 0, 0.6, -0.06, 1.42, 0.5, 1.4); add(G.cube, '#4a2c17', 0, 0.1, -0.5, 1.42, 0.9, 0.5); add(G.cube, '#5d3a20', -0.2, 0.5, 0.62, 0.9, 0.3, 0.26); add(G.cube, '#5d3a20', 0.15, 0.92, 0, 0.8, 0.24, 0.9); }
  if (i === 6) { add(new THREE.ConeGeometry(0.56, 1.4, 18), '#e64980', 0, 1.2, 0); add(cyl(0.38, 0.45, 0.16), '#ffe066', 0, 0.98, 0); add(new THREE.SphereGeometry(0.17, 10, 8), '#ffe066', 0, 1.94, 0); }
  return g;
}

export class Character {
  constructor(scene, look) {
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
    this.setLook(look);
  }

  setLook(look, ghost = this.ghost) {
    const key = JSON.stringify([look, ghost]);
    if (key === this.lookKey) return;
    this.lookKey = key;
    this.look = look; this.ghost = ghost;
    this.body.clear();
    const skin = mat(LOOK.skin[look.skin], ghost), shirt = mat(LOOK.shirt[look.shirt], ghost), pants = mat(LOOK.pants[look.pants], ghost);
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
      const sleeve = new THREE.Mesh(G.cube, shirt);
      sleeve.scale.set(1.03, 0.95, 1.03); sleeve.position.y = -0.36;
      arm.add(sleeve);
    }
    this.legL = joint(this.body, G.limb, pants, 0.5, 2, -1);
    this.legR = joint(this.body, G.limb, pants, -0.5, 2, -1);
    this.head = joint(up, G.head, skin, 0, 4, 0.6);
    const face = new THREE.Mesh(G.face, new THREE.MeshLambertMaterial({ map: faceTexture(look.face), transparent: true, opacity: ghost ? 0.6 : 1, depthWrite: false }));
    face.position.y = 0.6;
    const hat = hatParts(look.hat, ghost);
    hat.position.y = 0.6;
    this.head.add(face, hat);
    this.body.traverse((o) => { if (o.isMesh && o !== face) { o.castShadow = !ghost; o.receiveShadow = !ghost; } });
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
