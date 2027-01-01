// Kid 캐릭터 킬 모션의 빨간 화면판과 폭발 (사용자가 영상으로 보여 준 장면). 위치는 죽이는 사람 기준이고, kill.js의 things로 불립니다.
import * as THREE from 'three';

export const POP = 5.2, BOOM = 6.4; // 판이 뜨는 때, 터지는 때 (초)
const AT = new THREE.Vector3(0.5, 0.5, 3.4), SCREEN = new THREE.Vector3(1.3, 3.9, -2.75), Y = new THREE.Vector3(0, 1, 0);
const clamp = (v) => Math.min(1, Math.max(0, v)), out = (k) => 1 - (1 - clamp(k)) ** 3;
const rnd = (i, n = 1) => { const v = Math.sin(i * 127.1 + n * 311.7) * 43758.5; return v - Math.floor(v); }; // 볼 때마다 같은 모양
const mat = (color, more) => new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, side: THREE.DoubleSide, ...more });

let face;
function screenFace() {
  if (face) return face;
  const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 96; c.height = 128;
  const bg = g.createLinearGradient(0, 0, 0, 128); bg.addColorStop(0, '#12060a'); bg.addColorStop(0.55, '#7a0f16'); bg.addColorStop(1, '#ff4a2e');
  g.fillStyle = bg; g.fillRect(0, 0, 96, 128);
  g.strokeStyle = '#ff3b30'; g.lineWidth = 6; g.strokeRect(3, 3, 90, 122);
  g.lineWidth = 5; g.strokeStyle = '#ffe3dc'; g.beginPath(); g.arc(48, 62, 22, 0, Math.PI * 2); g.moveTo(48, 28); g.lineTo(48, 96); g.moveTo(14, 62); g.lineTo(82, 62); g.stroke(); // 조준 표시
  face = new THREE.CanvasTexture(c); face.colorSpace = THREE.SRGBColorSpace;
  return face;
}

function build(c) {
  const g = new THREE.Group(), add = (geo, m, o = {}) => { const x = new THREE.Mesh(geo, m); Object.assign(x.userData, o); x.visible = false; g.add(x); return x; };
  g.position.copy(c.root.position); g.quaternion.copy(c.root.quaternion);
  const screen = add(new THREE.PlaneGeometry(1.9, 2.5), mat('#ffffff', { map: screenFace() })); screen.position.copy(SCREEN);
  // 위로 뻗는 가시 같은 불길. 셋에 하나는 검은색
  const rays = Array.from({ length: 18 }, (_, i) => {
    const a = i * 2.4, up = 0.25 + rnd(i) * 1.5, dir = new THREE.Vector3(Math.cos(a), up, Math.sin(a)).normalize(), len = 5 + rnd(i, 2) * 5;
    const m = add(new THREE.ConeGeometry(0.42 + rnd(i, 3) * 0.4, 1, 5).rotateX(Math.PI).translate(0, 0.5, 0), mat(i % 3 ? '#ff1d1d' : '#120608'), { len });
    m.position.copy(AT); m.quaternion.setFromUnitVectors(Y, dir);
    return m;
  });
  const balls = [['#ff1d1d', 4.4], ['#ff7466', 3.2], ['#fff0ec', 1.7]].map(([color, r]) => { const m = add(new THREE.IcosahedronGeometry(1, 2), mat(color), { r }); m.position.copy(AT); return m; });
  const rings = [0, 1, 2].map((i) => { const m = add(new THREE.TorusGeometry(1, 0.07, 6, 26).rotateX(Math.PI / 2), mat('#5b4a52'), { i }); m.position.copy(AT); return m; });
  // 바닥에 사방으로 그을린 자국
  const burns = Array.from({ length: 22 }, (_, i) => {
    const len = 2.2 + rnd(i, 4) * 4.2, w = 0.16 + rnd(i, 5) * 0.3, geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute([-w, 0, 0.3, w, 0, 0.3, 0, 0, len], 3));
    const hot = i % 4 === 0, m = add(geo, mat(hot ? '#ff5a1f' : '#140c0e'), { hot }); m.position.set(AT.x, hot ? 0.09 : 0.07, AT.z); m.rotation.y = i * 2.4 + rnd(i, 6) * 0.5;
    return m;
  });
  // 남은 조각 위에서 타는 희고 붉은 불
  const fires = Array.from({ length: 26 }, (_, i) => {
    const a = rnd(i, 7) * Math.PI * 2, r = rnd(i, 8) * 2.4, m = add(new THREE.OctahedronGeometry(0.6, 0).scale(1, 2.1, 1), mat(['#fff4f0', '#ffb3a6', '#ff5a45'][i % 3], { opacity: 0.8 }), { x: AT.x + Math.cos(a) * r * 1.5, z: AT.z - 0.4 + Math.sin(a) * r * 0.8, i });
    return m;
  });
  c.scene.add(g);
  return { loose: [g], screen, rays, balls, rings, burns, fires };
}

export function blast(c, t) {
  if (t < POP && !c.things) return;
  const b = (c.things ??= build(c)), s = t - BOOM, end = clamp((9.3 - t) / 0.4);
  // 판: 두 번 깜박이며 떠올랐다가, 주먹에 맞으면 커지며 사라짐
  const open = out((t - POP) / 0.35), gone = clamp(s / 0.3);
  b.screen.visible = t >= POP && gone < 1 && !(t > POP + 0.12 && t < POP + 0.2);
  b.screen.scale.set(open * (1 + gone * 0.8), open * (1 + gone * 0.8), 1); b.screen.material.opacity = 1 - gone;
  b.screen.position.y = SCREEN.y + Math.sin(t * 4) * 0.06; b.screen.position.z = SCREEN.z - gone * 0.7;
  b.screen.material.color.set(s > -0.03 ? '#ff5b4a' : '#ffffff');
  for (const m of b.rays) { const k = out(s / 0.13), f = clamp((s - 0.12) / 0.4); m.visible = s >= 0 && f < 1; m.scale.set(1 - f * 0.6, Math.max(0.01, k * m.userData.len), 1 - f * 0.6); m.material.opacity = 1 - f; }
  for (const m of b.balls) { const k = out(s / 0.4), f = clamp((s - 0.1) / 0.65); m.visible = s >= 0 && f < 1; m.scale.setScalar(Math.max(0.01, m.userData.r * k)); m.material.opacity = 0.75 * (1 - f); }
  for (const m of b.rings) { const u = s - 0.2 - m.userData.i * 0.22, f = clamp(u / 1.4); m.visible = u > 0 && f < 1; m.scale.setScalar(1 + out(f) * (2.2 + m.userData.i)); m.position.y = AT.y + 0.5 + f * (3 + m.userData.i * 1.6); m.material.opacity = 0.5 * (1 - f); }
  for (const m of b.burns) { m.visible = s >= 0 && end > 0; m.scale.z = Math.max(0.01, out(s / 0.18)); m.material.opacity = end * (m.userData.hot ? 0.9 * (1 - clamp(s / 2.4) * 0.8) : 0.85); }
  for (const m of b.fires) {
    const { i, x, z } = m.userData, on = clamp((s - 0.35 - rnd(i, 9) * 0.4) / 0.3) * end, u = (t * (0.9 + rnd(i, 10) * 0.7) + rnd(i, 11)) % 1; // 피어올랐다가 사라지기를 되풀이
    m.visible = on > 0; m.position.set(x + Math.sin(t * 3 + i) * 0.12, 0.35 + u * 2.3, z); m.scale.setScalar(Math.max(0.01, on * (1.15 - u) * (0.75 + rnd(i, 12) * 0.7))); m.rotation.set(Math.sin(t * 5 + i) * 0.18, t * 3 + i, Math.sin(t * 4 + i * 2) * 0.18);
  }
}
