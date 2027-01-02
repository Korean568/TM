// 스킨 전용 킬 모션 4: Royal Guard(대포), Jester(장난감 망치), Glitch(마우스 커서)
// 적는 법은 films.js, films2.js, films3.js와 같음
import * as THREE from 'three';
import { AWAY, B, END, STAND, basic, film, jolt, lit, mesh } from './filmkit.js';
import { clamp, during, fallen, key, pose, ramp, stage } from './film.js';

const TAU = Math.PI * 2, HALF = Math.PI / 2, LIMBS = ['torso', 'armR', 'armL', 'legR', 'legL'];
const box = (w, h, d, mat, parent, x = 0, y = 0, z = 0) => { const m = mesh(new THREE.BoxGeometry(w, h, d), mat, parent); m.position.set(x, y, z); m.castShadow = true; return m; };
const tube = (a, b, h, mat, parent, x = 0, y = 0, z = 0, open = false) => { const m = mesh(new THREE.CylinderGeometry(a, b, h, 26, 1, open), mat, parent); m.position.set(x, y, z); m.castShadow = true; return m; };

// ── Royal Guard: 꼼짝 않고 서 있음 → 상대가 놀리며 춤춤 → 발을 쾅 구름 → 목덜미를 잡아 대포에 넣음 → 심지에 불을 붙이고 귀를 막음 → 하늘로 쏨 → 경례하고 다시 꼼짝 않음
const STOMP = 2.15, LOADED = 4.25, FUSE = 4.85, BLAST = 6, GUN = new THREE.Vector3(2.9, 1.9, 1), WAY = new THREE.Vector3(0, 0.82, 0.57), SAL = [-2.62, 0, 0.62];
const mouthAt = (d) => GUN.clone().addScaledVector(WAY, d).toArray(), UP = WAY.toArray(), BACK = [0, 0.57, -0.82];
const CANNON = film({
  die: BLAST, mood: [[0, null], [STOMP, 'angry'], [5, 'focus'], [7.4, null]], feels: [[0, null], [0.6, 'happy'], [STOMP, 'scared']], grip: [[2.75, 0], [2.95, 1], [3.6, 1], [3.8, 0]],
  things(c, t) {
    c.setHold(null);
    const S = stage(c, (g) => {
      const all = new THREE.Group(), iron = lit('#2b2f3a'), brass = lit('#d9a93a'), wood = lit('#7a2a24'), barrel = new THREE.Group(); barrel.position.copy(GUN); barrel.rotation.x = Math.acos(WAY.y);
      tube(1.3, 1.5, 4.4, new THREE.MeshLambertMaterial({ color: '#2b2f3a', side: THREE.DoubleSide }), barrel, 0, 1.3, 0, true); tube(1.45, 1.45, 0.3, brass, barrel, 0, 3.4, 0, true).material.side = THREE.DoubleSide; tube(1.24, 1.24, 0.1, basic('#050608'), barrel, 0, 1.9); tube(1.55, 1.55, 0.28, brass, barrel, 0, 0.6); const end = mesh(new THREE.SphereGeometry(1.5, 22, 12), iron, barrel); end.position.y = -0.9; end.castShadow = true; all.add(barrel);
      for (const s of [-1, 1]) { const w = tube(1.5, 1.5, 0.34, wood, all, GUN.x + s * 1.85, 1.5, GUN.z); w.rotation.z = HALF; const rim = tube(1.15, 1.15, 0.36, lit('#a33d2d'), all, GUN.x + s * 1.85, 1.5, GUN.z); rim.rotation.z = HALF; const hub = tube(0.3, 0.3, 0.5, brass, all, GUN.x + s * 1.85, 1.5, GUN.z); hub.rotation.z = HALF; }
      const fuse = tube(0.06, 0.06, 1, lit('#e9dcc0'), all, 1.75, 2, -0.5); fuse.rotation.z = 0.9; const spark = mesh(new THREE.IcosahedronGeometry(0.26, 0), basic('#ffd43b'), all), flash = mesh(new THREE.ConeGeometry(1.9, 4, 14, 1, true), new THREE.MeshBasicMaterial({ color: '#ffe9a8', transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false }), all);
      flash.castShadow = false; flash.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), WAY.clone().normalize()); g.add(all); return { all, barrel, fuse, spark, flash };
    });
    const up = ramp(t, 2.35, 2.75) * (1 - ramp(t, 7.55, 7.95)), kick = jolt(t, [BLAST], 0.5); S.all.visible = up > 0.01; S.all.position.set(0, -7 * (1 - up), -kick * 0.9);
    const burn = clamp((t - FUSE) / (BLAST - FUSE)); S.fuse.visible = burn < 1; S.fuse.scale.y = Math.max(0.05, 1 - burn); S.spark.visible = burn > 0 && burn < 1; S.spark.position.set(1.4 + burn * 0.75, 2.3 - burn * 0.6, -0.5); S.spark.rotation.set(t * 30, t * 23, 0); S.spark.scale.setScalar(0.8 + Math.sin(t * 60) * 0.4);
    const f = clamp((t - BLAST) / 0.22); S.flash.visible = t > BLAST && f < 1; S.flash.position.set(...mouthAt(5 + f)); S.flash.scale.setScalar(0.4 + f); S.flash.material.opacity = 0.85 * (1 - f);
  },
  victim(d, t) {
    const wave = during(t, 0.5, 0.65, 1.15, 1.3); pose(d.armR, -1.9, 0, -0.1 + Math.sin(t * 20) * 0.45, wave); pose(d.waist, 0.15, 0, 0, wave);
    const b = Math.sin(t * 15), jig = during(t, 1.2, 1.35, STOMP - 0.05, STOMP); pose(d.armR, -2.7, 0, 0.6 + b * 0.3, jig); pose(d.armL, -2.7, 0, -0.6 + b * 0.3, jig); pose(d.waist, 0, b * 0.25, b * 0.25, jig); pose(d.legR, -0.5 * Math.max(0, b), 0, 0, jig); pose(d.legL, -0.5 * Math.max(0, -b), 0, 0, jig); // 귀에 손을 대고 놀림
    const shock = during(t, STOMP, STOMP + 0.08, 2.75, 2.95); pose(d.armR, -1.4, 0, -0.9, shock); pose(d.armL, -1.4, 0, 0.9, shock); pose(d.waist, -0.25, 0, 0, shock);
    const inside = t > 4.05 && t < BLAST; for (const n of LIMBS) d[n].visible = !inside; // 대포 속에서는 머리만 보임
    pose(d.armR, 0, 0, 0.05, during(t, 3.7, 3.85, 4.1, 4.2)); pose(d.armL, 0, 0, -0.05, during(t, 3.7, 3.85, 4.1, 4.2)); pose(d.head, 0, Math.sin(t * 13) * 0.9, 0, inside ? 1 : 0);
  },
  armR: [[0, 0, 0, -0.06], [STOMP, 0, 0, -0.06], [2.5, 0.2, 0, -0.4], [4.4, 0.1, 0, -0.3], [4.6, -0.9, 0, 0.8], [5.05, -0.9, 0, 0.8], [5.25, -2.65, 0, 0.72], [BLAST + 0.35, -2.65, 0, 0.72], [6.8, 0, 0, -0.1], [7.7, 0, 0, -0.06], [7.95, ...SAL], [8.7, ...SAL], [9, 0, 0, -0.06], [END, 0, 0, -0.06]],
  armL: [[0, 0, 0, 0.06], [2.5, 0, 0, 0.06], [2.72, -1.5, 0, 0], [2.95, -1.55, 0, 0], [3.45, -2.7, 0, 0.55], [3.7, -2.4, 0, 0.75], [4, -2, 0, 0.85], [4.3, -1.5, 0, 0.7], [4.7, 0, 0, 0.1], [5.05, 0, 0, 0.1], [5.25, -2.65, 0, -0.72], [BLAST + 0.35, -2.65, 0, -0.72], [6.8, 0, 0, 0.1], [END, 0, 0, 0.06]],
  body: [B(0, 0, 0, 0, 0, 0.01), B(STOMP - 0.25, 0, 0, 0, 0, 0.01), B(STOMP - 0.1, 0, 0, 0, 0, 0.02, 0, 0, 0, 1.3), B(STOMP, 0.1, 0, 0.1, 0.2, 0.08), B(2.55, 0.1, 0.3, 0, 0.3, 0.14), B(2.9, 0.12, -0.2, 0, 0.8, 0.16), B(3.45, -0.15, 0.4, -0.3, 0.2, 0.18), B(4, 0, 0.5, -0.25, 0.2, 0.18), B(4.4, 0, 0.3, -0.1, 0, 0.1), B(4.7, 0.25, 0.9, 0, 0, 0.14), B(5.05, 0.25, 0.9, 0, 0, 0.14), B(5.3, 0.35, 0, 0.3, 0, 0.1), B(BLAST, 0.45, 0, 0.3, 0, 0.1), B(BLAST + 0.4, 0.3, 0, 0, 0, 0.1), B(6.8, -0.1, 0.1, -0.5, 0, 0.06), B(7.5, 0, 0, 0, 0, 0.01), B(END, 0, 0, 0, 0, 0.01)],
  path: [key(0.25, [0, 4, 3.3], [0, 1, 0], AWAY, 0), key(STOMP, [0, 4, 3.3], [0, 1, 0], AWAY, 0), key(STOMP + 0.15, [0, 4.5, 3.9], [0, 1, 0.1], AWAY, 0), key(2.5, [0, 4, 4], [0, 1, 0.05], AWAY, 0), key(2.9, [0.9, 4, 2.9], [0, 1, 0], AWAY, 0.2, 0.5), key(3.45, [1.8, 6.5, 2.2], [0.1, 1, 0], AWAY, 0.4, 0.9), key(3.85, mouthAt(8.2), UP, BACK, 0.2, 0.2), key(LOADED, mouthAt(3.3), UP, BACK, 0), key(4.35, mouthAt(3.5), UP, BACK, 0), key(BLAST, mouthAt(3.3), UP, BACK, 0),
    key(BLAST + 0.2, [2.7, 9.5, 6], UP, BACK, 0.2), key(6.55, [1.4, 14, 7], [0, 0.3, 1], [0, 1, 0], 0.4, 0.9), key(6.85, [0, 11.5, 5.5], [0, -0.9, 0.3], [0, 0.3, 1], 0.4, 0.9), key(7.1, [-0.9, 6, 3.8], [-0.6, 0.5, -0.3], [0, 0.5, 1], 0.4, 0.9), ...fallen(7.3)],
  events: [[0.6, 'swing'], [0.9, 'swing'], ...[1.35, 1.6, 1.85].map((t) => [t, 'knock']), [STOMP, 'slam2'], [STOMP + 0.02, 'snap'], [2.5, 'swing'], [2.75, 'slam2'], [2.92, 'grab'], [3.4, 'swing'], [LOADED - 0.1, 'rattle'], [FUSE, 'fizzle'], [BLAST, 'bass'], [BLAST + 0.01, 'puff'], [BLAST + 0.03, 'fire'], [7.3, 'slam'], [7.95, 'clap']],
});

// ── Jester: 깡충거리며 인사 → 커다란 장난감 망치를 꺼냄 → 칠 때마다 상대가 눌려서 작아짐 → 뛰어올라 내리쳐 납작하게 만듦 → 뽁 하고 도로 펴지며 튀어 올랐다가 쓰러짐 → 공 세 개로 저글링
const WHACKS = [2, 2.85, 3.7], DOWNS = [[-2.9, 1.72, -2.24, 1.3, 0.2, -0.3], [-2.39, 1.3, -1.75, 0.89, 0.35, -1.4], [-1.9, 0.89, -1.4, 0.57, 0.5, -1.8]], SMASH = 5.4, SPROING = 6.5, THUD = 7.15;
const MALLET = film({
  die: SMASH, mood: [[0, 'happy'], [1.7, 'angry'], [5.8, 'happy']], feels: [[0, null], [1.3, 'scared'], [2.5, 'dizzy'], [4.5, 'scared']],
  things(c, t) {
    c.setHold(t > 1.05 && t < 7.2 ? 'mallet' : null);
    const S = stage(c, (g) => ({ balls: ['#e0243a', '#ffd43b', '#4dabf7'].map((color) => { const m = mesh(new THREE.SphereGeometry(0.34, 16, 12), lit(color), g); m.castShadow = true; return m; }), stars: [0, 1, 2, 3, 4].map(() => mesh(new THREE.OctahedronGeometry(0.2), basic('#ffd43b'), g)) }));
    if (c.prop) c.prop.scale.setScalar(Math.max(0.01, 0.8 * ramp(t, 1.05, 1.3) * (1 - ramp(t, 7, 7.2))));
    const skip = during(t, 0.1, 0.25, 0.95, 1.1) + during(t, 7.6, 7.8, 8.9, 9.1), beat = Math.abs(Math.sin(t * 8)), side = Math.sin(t * 8) > 0; c.body.position.y += beat * 0.4 * skip + 3.4 * Math.sin(clamp((t - 4.9) / (SMASH - 4.9)) * Math.PI); (side ? c.legL : c.legR).rotation.x -= 0.7 * beat * skip;
    const on = during(t, 7.6, 7.75, 8.95, 9.1); S.balls.forEach((m, i) => { const u = ((t * 1.5 + i / 3) % 1 + 1) % 1, back = Math.floor(t * 1.5 + i / 3) % 2; m.visible = on > 0.01; m.scale.setScalar(Math.max(0.01, on)); m.position.set((back ? 1 : -1) * (1 - 2 * u) * 1.15, 4.1 + 13 * u * (1 - u), 1.75); });
    S.stars.forEach((m, i) => { const a = t * 5 + (i / 5) * TAU, flat = during(t, SMASH + 0.15, SMASH + 0.3, SPROING - 0.1, SPROING); m.visible = flat > 0; m.scale.setScalar(Math.max(0.01, flat)); m.position.set(Math.sin(a) * 1.5, 1.3 + Math.sin(a * 2) * 0.15, 3.4 + Math.cos(a) * 1.5); m.rotation.y = a * 2; }); // 납작해진 사람 위로 도는 별
  },
  victim(d, t) {
    const at = [1, 0.74, 0.5, 0.3]; let h = 1; WHACKS.forEach((s, i) => { const u = t - s; if (u > 0) h = at[i + 1] + (at[i] - at[i + 1]) * Math.exp(-u * 30) + Math.sin(u * 34) * Math.exp(-u * 7) * 0.13; });
    if (t > SMASH) h = 0.05 + 0.25 * Math.exp(-(t - SMASH) * 40); if (t > SPROING) { const u = t - SPROING; h = 1 - 0.95 * Math.exp(-u * 22) + Math.sin(u * 26) * Math.exp(-u * 6) * 0.35; }
    const w = 1 + (1 - h) * 0.55; d.body.scale.set(w, Math.max(0.04, h), w);
    pose(d.head, 0, Math.sin(t * 5) * 0.4, Math.cos(t * 5) * 0.25, during(t, WHACKS[0] + 0.3, WHACKS[0] + 0.5, SMASH - 0.1, SMASH)); const flat = during(t, SMASH, SMASH + 0.05, SPROING, SPROING + 0.1); pose(d.armR, 0, 0, -1.4, flat); pose(d.armL, 0, 0, 1.4, flat); pose(d.legR, 0, 0, -0.5, flat); pose(d.legL, 0, 0, 0.5, flat);
    const look = during(t, 1.2, 1.4, WHACKS[0] - 0.05, WHACKS[0]); pose(d.head, -0.5, 0, 0, look); pose(d.armR, -2.5, 0, 0.3, look); pose(d.armL, -2.5, 0, -0.3, look);
  },
  tilt: [[0, 0], [1.3, 0], ...WHACKS.flatMap((s, i) => [[s - 0.3, -0.2], [s - 0.12, -0.2], [s, DOWNS[i][1]], [s + 0.12, DOWNS[i][3]], [s + 0.28, DOWNS[i][3]]]), [4.3, 0], [5, -0.3], [SMASH - 0.16, -0.3], [SMASH - 0.06, 0.57], [SMASH, 0.2], [6, 0.2], [6.6, 0]],
  armR: [[0, 0, 0, -0.12], [0.3, -2.6, 0, -0.5], [0.8, -2.6, 0, -0.5], [1.05, 0.8, 0, 0], [1.35, -1.5, 0, -0.1], ...WHACKS.flatMap((s, i) => [[s - 0.35, -3.1, 0, 0.1], [s - 0.15, -3.2, 0, 0.1], [s, DOWNS[i][0], 0, 0.3], [s + 0.12, DOWNS[i][2], 0, 0.3], [s + 0.28, DOWNS[i][2], 0, 0.3]]), [4.25, -1.4, 0, -0.6], [4.9, -3.1, 0, 0.1], [SMASH - 0.16, -3.3, 0, 0.1], [SMASH - 0.06, -1.85, 0, 0.3], [SMASH, -1.27, 0, 0.3], [5.9, -1.27, 0, 0.3], [6.3, -0.9, 0, -0.5], [7.1, -0.5, 0, -0.5], [7.5, -1.2, 0, -0.1], ...[7.7, 7.87, 8.04, 8.21, 8.38, 8.55, 8.72, 8.89].map((t, i) => [t, i % 2 ? -1.05 : -1.5, 0, -0.1]), [END, 0, 0, -0.12]],
  armL: [[0, 0, 0, 0.12], [0.3, 0, 0, 1.2], [0.8, 0, 0, 1.2], [1.35, 0, 0, 0.3], ...WHACKS.flatMap((s, i) => [[s - 0.35, -2.9, 0, -0.35], [s - 0.15, -3, 0, -0.35], [s, DOWNS[i][0], 0, -0.5], [s + 0.12, DOWNS[i][2], 0, -0.5], [s + 0.28, DOWNS[i][2], 0, -0.5]]), [4.25, -0.2, 0, 0.5], [4.9, -2.9, 0, -0.35], [SMASH - 0.16, -3, 0, -0.35], [SMASH, -1.27, 0, -0.55], [5.9, -1.27, 0, -0.55], [6.3, -1.7, 0, -0.5], [6.6, 0.3, 0, 0.7], [7.5, -1.2, 0, 0.1], ...[7.7, 7.87, 8.04, 8.21, 8.38, 8.55, 8.72, 8.89].map((t, i) => [t, i % 2 ? -1.5 : -1.05, 0, 0.1]), [END, 0, 0, 0.12]],
  body: [B(0), B(0.3, 0, 0, 0, 0, 0.06, 0, 0, 0.3), B(0.8, 0.2, 0, 0.1, 0, 0.06, 0, 0, -0.3), B(1.05, 0, -0.5, 0, 0, 0.1), B(1.4, -0.05, 0, -0.1, 0, 0.14, 0, 0, 0.3), ...WHACKS.flatMap((s, i) => [B(s - 0.18, -0.25, 0, 0, DOWNS[i][5], 0.18), B(s, DOWNS[i][4], 0, 0, DOWNS[i][5], 0.2), B(s + 0.28, DOWNS[i][4], 0, 0, DOWNS[i][5], 0.2)]), B(4.3, 0.1, -0.2, 0.2, -1, 0.14, 0, 0, 0.35), B(4.75, 0.5, 0, 0, -1.2, 0.26), B(4.95, -0.3, 0, 0, -1.2, 0.12), B(SMASH - 0.16, -0.35, 0, 0.1, -1.2, 0.12), B(SMASH - 0.03, 0.95, 0, 0, -1.2, 0.28), B(5.9, 0.95, 0, 0, -1.2, 0.28), B(6.3, 0.35, 0, 0.35, -0.6, 0.14, 0, 0, 0.3), B(6.55, -0.2, 0, -0.5, 0.1, 0.14), B(7.2, 0, 0, 0.2, 0, 0.1), B(7.7, -0.05, 0, -0.3), B(8.9, -0.05, 0, -0.3), B(END)],
  path: [key(0.25, ...STAND, 0), key(SPROING, ...STAND, 0), key(SPROING + 0.22, [0, 8, 3.6], [0, 1, 0.1], AWAY, 0.1), key(SPROING + 0.36, [-0.4, 7.6, 3.5], [-0.6, 0.6, 0.3], [0, 0.5, -1], 0.3, 0.4), key(SPROING + 0.54, [-1.2, 3.4, 3], [-0.9, 0.4, 0], [0, 0.4, 1], 0.3), ...fallen(THUD)],
  events: [[0.2, 'jingle'], [0.65, 'jingle'], [1.08, 'pop'], ...WHACKS.flatMap((s) => [[s - 0.1, 'swing'], [s, 'squeak'], [s + 0.01, 'bonk']]), [4.3, 'jingle'], [4.9, 'swing'], [SMASH, 'squeak'], [SMASH + 0.01, 'crater'], [SPROING, 'boing'], [SPROING + 0.01, 'confetti'], [THUD, 'slam'], [7.6, 'jingle'], [8.1, 'jingle'], [8.6, 'jingle']],
});

// ── Glitch: 허공에 커다란 마우스 커서를 띄움 → 상대를 클릭해 고름 → 끌어 올려 두 번 바닥에 던짐 → "Delete?" 창에서 Yes를 누름 → 상대가 깨진 화면처럼 깜박이다가 쓰러짐
const PICK = 1.45, DROPS = [2.75, 3.95], ASK = 4.35, YES = 5.35, GLITCHED = 6.75, WINDOW = [0.6, 7.7, 3.6];
const windows = {};
function dialog(done) { // 창에 그리는 그림 (게임 속 물건이라 영어 그대로)
  if (windows[done]) return windows[done];
  const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 384; c.height = 240;
  const put = (color, x, y, w, h) => { g.fillStyle = color; g.fillRect(x, y, w, h); }, text = (s, x, y, size, color) => { g.fillStyle = color; g.font = `700 ${size}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, x, y); };
  put('#22e6ff', 0, 0, 384, 240); put('#10131d', 6, 6, 372, 228); put('#ff3dbb', 6, 6, 372, 44); text('SYSTEM', 192, 29, 26, '#ffffff');
  if (done) { text('Deleted', 192, 142, 58, '#6dff95'); } else { text('Delete player?', 192, 98, 42, '#ffffff'); put('#ff3dbb', 40, 152, 140, 58); text('Yes', 110, 182, 34, '#ffffff'); put('#39415a', 204, 152, 140, 58); text('No', 274, 182, 34, '#ffffff'); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return (windows[done] = t);
}
const DRAG = [[PICK, 0, 4, 3.4], [1.95, 0, 8.4, 3.4], [2.25, 2.2, 8.6, 3.4], [2.55, -0.6, 8.8, 3.4], [DROPS[0], 0.4, 2.2, 3.4], [3, 0.4, 2.2, 3.4], [3.35, -2, 8.4, 3.6], [3.72, 1, 9, 3.4], [DROPS[1], -0.3, 2.2, 3.4], [4.25, -0.3, 2.2, 3.4], [4.7, 0, 5, 3.2]]; // 끌려다니는 목의 자리
const CURSOR = film({
  die: YES, mood: [[0, 'focus'], [1.5, 'happy'], [4.3, 'focus'], [5.4, 'happy']],
  things(c, t) {
    c.setHold(null);
    const S = stage(c, (g) => {
      const arrow = new THREE.Shape([[0, 0], [0, -2.1], [0.5, -1.65], [0.82, -2.4], [1.18, -2.25], [0.86, -1.52], [1.5, -1.5]].map(([x, y]) => new THREE.Vector2(x, y))), cursor = new THREE.Group(), geo = new THREE.ExtrudeGeometry(arrow, { depth: 0.16, bevelEnabled: false });
      const edge = mesh(geo, basic('#10131d'), cursor); edge.scale.set(1.18, 1.14, 0.8); edge.position.set(-0.1, 0.12, 0.016); mesh(geo, basic('#ffffff'), cursor); cursor.rotation.y = -1.95; cursor.traverse((m) => { m.castShadow = false; }); g.add(cursor);
      const mark = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(4.3, 5.9, 1.9)), new THREE.LineBasicMaterial({ color: '#22e6ff' })), fill = mesh(new THREE.BoxGeometry(4.3, 5.9, 1.9), basic('#22e6ff', 0.14), g); fill.castShadow = false; g.add(mark);
      const win = new THREE.Group(), front = mesh(new THREE.PlaneGeometry(4.8, 3), new THREE.MeshBasicMaterial({ map: dialog(false), transparent: true }), win), back = mesh(front.geometry, front.material, win); back.rotation.y = Math.PI; back.position.z = -0.03; front.castShadow = back.castShadow = false; win.rotation.y = -1.95; g.add(win); return { cursor, mark, fill, win, front };
    });
    let i = 0; while (i < DRAG.length - 1 && DRAG[i + 1][0] <= t) i++; const a = DRAG[i], b = DRAG[i + 1] ?? a, k = a === b ? 0 : ramp(t, a[0], b[0]), held = new THREE.Vector3(a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k, a[3] + (b[3] - a[3]) * k);
    const aside = new THREE.Vector3(0, 0, 1).applyAxisAngle(new THREE.Vector3(0, 1, 0), -1.95), right = new THREE.Vector3(1, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), -1.95), at = new THREE.Vector3(), side = right.clone().multiplyScalar(0.1);
    at.set(1.6, 7.4, 2.4).lerp(held.clone().add(side).addScaledVector(aside, 1.15), ramp(t, 0.95, PICK - 0.1)); at.lerp(new THREE.Vector3(...WINDOW).addScaledVector(right, -1.02).addScaledVector(aside, 0.2).add(new THREE.Vector3(0, -0.75, 0)), ramp(t, 4.65, YES - 0.15)); // Yes 단추
    const click = jolt(t, [PICK, YES], 0.25), show = ramp(t, 0.5, 0.75) * (1 - ramp(t, 6.1, 6.35)); S.cursor.visible = show > 0.01; S.cursor.scale.setScalar(Math.max(0.01, show * (1 - click * 0.25))); S.cursor.position.copy(at);
    for (const m of [S.mark, S.fill]) { m.visible = t > PICK && t < GLITCHED - 0.1; m.position.copy(held); if (t > 4.7) m.position.set(0, 5 - ramp(t, 4.7, 5), 3.4 - 0.2 * (1 - ramp(t, 4.7, 5))); m.position.y -= 1.2; } if (t > DROPS[0] - 0.1 && t < ASK + 0.3) { S.mark.visible = S.fill.visible = held.y > 3.9; }
    const open = ramp(t, ASK, ASK + 0.2) * (1 - ramp(t, 7.6, 7.8)); S.win.visible = open > 0.01; S.win.position.set(...WINDOW); S.win.scale.set(1, Math.max(0.01, open), 1); S.front.material.map = dialog(t > YES + 0.12);
  },
  victim(d, t, c) {
    const hang = during(t, PICK, PICK + 0.15, ASK, ASK + 0.3); pose(d.armR, -0.5 + Math.sin(t * 16) * 0.5, 0, -1.2, hang * 0.8); pose(d.armL, -0.5 - Math.sin(t * 16) * 0.5, 0, 1.2, hang * 0.8);
    const look = during(t, 0.7, 0.9, PICK - 0.05, PICK); pose(d.head, -0.5, 0.3, 0, look);
    const beg = during(t, 4.6, 4.8, YES, YES + 0.1); pose(d.armR, -1.6, 0, -0.1 + Math.sin(t * 24) * 0.25, beg); pose(d.armL, -1.6, 0, 0.1 - Math.sin(t * 24) * 0.25, beg); pose(d.head, 0, Math.sin(t * 15) * 0.5, 0, beg); // 누르지 말라고 손을 저음
    const n = Math.floor(t * 22), rnd = (i) => Math.abs(Math.sin(n * 12.9898 + i * 78.233) * 43758.5453) % 1, bad = t > YES && t < GLITCHED; // 깨진 화면처럼 깜박이고 어긋남
    d.body.scale.set(bad && rnd(1) > 0.6 ? 0.5 + rnd(2) * 1.3 : 1, bad && rnd(3) > 0.7 ? 0.6 + rnd(4) * 0.7 : 1, 1); d.body.visible = !(bad && rnd(5) > 0.72);
    for (const [i, part] of ['head', 'torso', 'armR', 'armL'].entries()) { d[part].position.x = { head: 0, torso: 0, armR: -1.5, armL: 1.5 }[part] + (bad && rnd(6 + i) > 0.55 ? (rnd(10 + i) - 0.5) * 1.7 : 0); }
  },
  armR: [[0, 0, 0, -0.12], [0.45, -1.6, 0, -0.1], [1.3, -1.6, 0, 0.1], [PICK, -1.35, 0, 0.1], [1.6, -1.6, 0, 0.1], [1.95, -2.6, 0, 0.1], [2.25, -2.6, 0, 0.6], [2.55, -2.8, 0, -0.1], [DROPS[0], -0.9, 0, 0], [3, -0.9, 0, 0], [3.35, -2.5, 0, -0.4], [3.72, -2.9, 0, 0.4], [DROPS[1], -0.9, 0, 0], [4.25, -0.9, 0, 0], [4.7, -2.2, 0, 0], [YES - 0.12, -2.1, 0, 0], [YES, -1.85, 0, 0], [YES + 0.15, -2.1, 0, 0], [5.9, -1, 0, 0.95], [6.9, -1, 0, 0.95], [7.4, -1.6, 0, -0.4], [7.6, -1.6, 0, 0.7], [8.2, 0, 0, -0.12], [END, 0, 0, -0.12]],
  armL: [[0, 0, 0, 0.12], [5.4, 0, 0, 0.12], [5.9, -1, 0, -0.95], [6.9, -1, 0, -0.95], [7.4, 0, 0, 0.14], [END, 0, 0, 0.12]],
  body: [B(0), B(0.5, 0, 0.1, 0.05, 0.1, 0.08), B(1.95, -0.1, 0.1, -0.35, 0, 0.12), B(2.55, -0.12, -0.1, -0.4, 0, 0.12), B(DROPS[0], 0.25, 0, 0, 0.2, 0.16), B(3, 0.2, 0, 0, 0.2, 0.16), B(3.5, -0.12, 0, -0.4, 0, 0.12), B(DROPS[1], 0.25, 0, 0, 0.2, 0.16), B(4.25, 0.2, 0, 0, 0.2, 0.16), B(4.7, -0.05, 0, -0.35, 0, 0.1), B(5.4, -0.05, 0, -0.35, 0, 0.1), B(5.9, 0, 0, 0, 0, 0.08, 0, 0, 0.25), B(6.9, 0, 0, 0, 0, 0.08, 0, 0, 0.25), B(7.4, 0, 0, -0.2, 0, 0.08), B(8, 0, 0, 0.25), B(8.8, 0, 0, 0.25), B(END)],
  path: [key(0.25, ...STAND, 0), ...DRAG.map(([t, x, y, z], i) => key(t, [x, y, z], y < 3 ? [0.55, 0.3, 0.75] : [Math.sin(i * 1.9) * 0.25, 1, 0], y < 3 ? [0, 0.9, -0.4] : AWAY, i && i < 9 ? 0.5 : 0, 0)), key(5, [0, 4, 3.4], [0, 1, 0], AWAY, 0), key(GLITCHED, ...STAND, 0), key(6.95, [0, 3.2, 3.4], [-0.3, 1, 0], AWAY, 0.4), ...fallen(7.25)],
  events: [[0.55, 'pop'], [PICK, 'press'], [1.7, 'swing'], [2.3, 'swing'], [DROPS[0], 'slam'], [DROPS[0] + 0.01, 'thud'], [3.15, 'swing'], [3.6, 'swing'], [DROPS[1], 'slam'], [DROPS[1] + 0.01, 'thud'], [ASK, 'beep'], [YES, 'press'], [YES + 0.02, 'glitch'], [5.85, 'glitch'], [6.35, 'glitch'], [7.25, 'slam'], [7.6, 'beep']],
});

export const FILMS6 = { cannon: CANNON, mallet: MALLET, cursor: CURSOR };
