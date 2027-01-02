// 스킨 전용 킬 모션 1: Phantom(순간 이동), Tuxedo(마술), Neon(스피커), Sushi Master(김밥 말이)
// 적는 법은 films.js, films2.js와 같음. feels: 당하는 사람의 표정 [시간, 표정] (없으면 겁먹음)
import * as THREE from 'three';
import { AWAY, B, END, STAND, basic, film, jolt, lit, mesh } from './filmkit.js';
import { at, clamp, during, fallen, key, pose, ramp, stage } from './film.js';

const TAU = Math.PI * 2, HALF = Math.PI / 2, out = [];
const box = (w, h, d, mat, parent) => mesh(new THREE.BoxGeometry(w, h, d), mat, parent);
// 몸의 자리. 한 줄 = [시간, x, z, 방향]
export const walk = (c, rows, t) => { at(rows, t, out); c.body.position.x = out[0]; c.body.position.z += out[1]; c.body.rotation.y = out[2]; };

// ── Phantom: 손가락을 튕겨 사라짐 → 등 뒤에서 어깨를 두드리고 또 사라짐 → 여섯 번 스쳐 지나가며 보랏빛 금을 남김 → 등지고 서서 손가락을 튕기면 금이 한꺼번에 터짐 → 인사
const GONE = [[0.85, 1.55], [2.5, 3.2], [5.25, 5.65]], RUNS = [3.55, 3.9, 4.2, 4.45, 4.67, 4.87], FINGER = 6.5, TURN = [0, 2.5, 5.1, 7.4, 10.3, 12.6];
const ring = (a, r = 3) => [Math.sin(a) * r, 3.4 + Math.cos(a) * r];
const DASH = RUNS.map((s, i) => { const a = Math.PI + TURN[i], b = a + 2.75, p = ring(a), q = ring(b); return { s, p, q, face: Math.atan2(q[0] - p[0], q[1] - p[1]), tilt: [0.5, -0.45, 0.15, -0.7, 0.75, -0.1][i], y: [3.4, 3, 3.9, 2.6, 3.2, 3.6][i] }; });
const SPOTS = [[0, 0, 0, 0], [1.2, 0, 0, 0], [1.21, 0.4, 6.1, Math.PI], [2.8, 0.4, 6.1, Math.PI], [2.81, ...DASH[0].p, DASH[0].face], ...DASH.flatMap((d, i) => [[d.s, ...d.p, d.face], [d.s + 0.09, ...d.q, d.face], ...(DASH[i + 1] ? [[DASH[i + 1].s - 0.02, ...d.q, d.face]] : [[5.4, ...d.q, d.face]])]), [5.41, 0, -0.2, Math.PI], [7.5, 0, -0.2, Math.PI], [8, 0, 0, TAU], [END, 0, 0, TAU]];
const PHANTOM = film({
  die: FINGER, mood: [[0, 'happy'], [3.2, 'angry'], [5.6, 'happy']], feels: [[0, 'scared'], [1, null], [1.9, 'scared']],
  things(c, t) {
    const S = stage(c, (g) => ({ cuts: DASH.map((d) => { const m = box(0.09, 0.09, 1, basic('#b06bff', 0.9), g); m.castShadow = false; return m; }) }));
    c.setHold(t > 2.85 && t < 5.3 ? 'knife' : null);
    walk(c, SPOTS, t); c.frame.visible = !GONE.some(([a, b]) => t > a && t < b);
    S.cuts.forEach((m, i) => {
      const d = DASH[i], grow = clamp((t - d.s) / 0.09), flash = t > FINGER ? 1 - ramp(t, FINGER + 0.1, FINGER + 0.55) : 0;
      m.visible = grow > 0 && t < FINGER + 0.55; if (!m.visible) return;
      const from = new THREE.Vector3(d.p[0], d.y - d.tilt * 1.5, d.p[1]), to = new THREE.Vector3(d.q[0], d.y + d.tilt * 1.5, d.q[1]), end = from.clone().lerp(to, grow);
      m.position.lerpVectors(from, end, 0.5); m.scale.set(1 + flash * 3.5, 1 + flash * 3.5, Math.max(0.01, from.distanceTo(end))); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), to.sub(from).normalize());
      m.material.opacity = t > FINGER ? flash : 0.45 + 0.5 * (1 - clamp((t - d.s) / 0.5)); m.material.color.set(t > FINGER ? '#f0dcff' : '#b06bff');
    });
  },
  victim(d, t) {
    const look = during(t, 0.95, 1.15, 1.95, 2.1); pose(d.head, 0, Math.sin((t - 0.95) * 6) * 0.9, 0, look);
    const spin = during(t, 2.75, 2.95, 3.4, 3.5); pose(d.head, 0, Math.sin(t * 9) * 0.8, 0, spin); pose(d.armR, -0.5, 0, -0.5, spin); pose(d.armL, -0.5, 0, 0.5, spin);
    RUNS.forEach((s, i) => { const k = jolt(t, [s + 0.04], 0.3), side = i % 2 ? 1 : -1; pose(d.waist, 0.1, side * 0.5, side * 0.35, k); pose(d.head, -0.3, 0, side * 0.4, k); });
    const stiff = during(t, 5, 5.2, FINGER + 0.5, FINGER + 0.7), shiver = Math.sin(t * 40) * 0.03; pose(d.armR, -0.35 + shiver, 0, -0.75, stiff); pose(d.armL, -0.35 - shiver, 0, 0.75, stiff); pose(d.head, -0.2, shiver, 0, stiff);
    pose(d.waist, -0.35, 0, 0, jolt(t, [FINGER], 0.5));
  },
  tilt: [[0, 1]],
  armR: [[0, 0, 0, -0.12], [0.4, -2.2, 0, -0.35], [0.72, -2.2, 0, -0.35], [0.78, -2.05, 0, -0.2], [1.2, 0, 0, -0.15], [2.8, 0, 0, -0.15], [3.3, 0.3, 0, -1.1], ...RUNS.flatMap((s, i) => [[s, ...(i % 2 ? [-1.4, 0, 0.9] : [-1.3, 0, -1.3])], [s + 0.09, ...(i % 2 ? [-1.3, 0, -1.3] : [-1.4, 0, 0.9])]]), [5.4, 0, 0, -0.15], [5.9, 0, 0, -0.15], [6.2, -2.25, 0, -0.4], [FINGER - 0.06, -2.25, 0, -0.4], [FINGER, -2.05, 0, -0.25], [7.2, -2.05, 0, -0.25], [7.6, 0, 0, -0.14], [8.1, -1.25, 0, 0.85], [8.9, -1.25, 0, 0.85], [END, 0, 0, -0.12]],
  armL: [[0, 0, 0, 0.12], [1.5, 0, 0, 0.12], [1.85, -1.35, 0, -0.1], [2, -1.5, 0, -0.1], [2.08, -1.35, 0, -0.1], [2.18, -1.5, 0, -0.1], [2.3, -1.3, 0, -0.1], [2.8, 0, 0, 0.2], [3.3, 0.5, 0, 0.5], [5, 0.5, 0, 0.5], [5.4, 0, 0, 0.14], [7.6, 0, 0, 0.14], [8.1, 0.2, 0, 1.1], [8.9, 0.2, 0, 1.1], [END, 0, 0, 0.12]],
  body: [B(0), B(0.72, -0.03, 0, 0.1), B(1.5), B(1.85, 0.15, 0, 0), B(2.3, 0.15, 0, 0, 0, 0.05, 0, 0, 0.2), B(2.8), B(3.3, 0.35, -0.4, -0.2, 0, 0.3), ...RUNS.flatMap((s, i) => [B(s, 0.4, i % 2 ? 0.6 : -0.6, -0.2, 0, 0.3), B(s + 0.09, 0.4, i % 2 ? -0.6 : 0.6, -0.2, 0, 0.34)]), B(5.4), B(6.2, 0, 0, 0.12), B(7.3, 0, 0, 0.12), B(8.2, 0.5, 0, 0.1), B(8.8, 0.5, 0, 0.1), B(END)],
  path: [key(0.25, ...STAND, 0), key(2.28, ...STAND, 0), key(2.55, [0, 4, 3.4], [0, 1, 0], [1, 0, 0.1], 0), key(2.75, [0, 4, 3.4], [0, 1, 0], [0, 0, 1], 0), key(3.15, [0, 4, 3.4], [0, 1, 0], [0, 0, 1], 0), key(3.3, [0, 4, 3.4], [0, 1, 0], [1, 0, 0], 0), key(3.45, ...STAND, 0), ...RUNS.flatMap((s, i) => [key(s + 0.02, ...STAND, 0.1), key(s + 0.13, [i % 2 ? 0.25 : -0.25, 3.95, 3.45], [i % 2 ? 0.12 : -0.12, 1, 0.03], AWAY, 0.2)]), key(5.15, ...STAND, 0), key(FINGER, ...STAND, 0), key(FINGER + 0.15, [0, 4.15, 3.5], [0, 1, 0.08], AWAY, 0.1), key(7, [0, 3.4, 3.4], [-0.25, 1, 0], AWAY, 0.3), ...fallen(7.35)],
  events: [[0.74, 'snap'], [0.84, 'smoke'], [1.58, 'puff'], [2, 'knock'], [2.18, 'knock'], [2.48, 'smoke'], [3.18, 'draw'], ...RUNS.flatMap((s) => [[s, 'swing'], [s + 0.05, 'slice']]), [5.22, 'smoke'], [FINGER - 0.02, 'snap'], [FINGER, 'hit'], [FINGER + 0.02, 'violet'], [7.35, 'slam']],
});

// ── Tuxedo: 모자를 들어 인사 → 거대한 모자가 떨어져 덮음 → 지팡이를 휘두를 때마다 칼이 꽂힘 → 모자가 빙글빙글 돎 → 지팡이로 톡 치면 모자가 사라지고 색종이가 터짐 → 인사
const TIP = [-2.6, 0, -0.55], LANDS = 2.3, SWORDS = [3.3, 3.7, 4.1, 4.5], OPEN = 6.3;
const MAGIC = film({
  die: SWORDS[3], mood: [[0, 'happy'], [3, 'focus'], [6.2, 'happy']],
  things(c, t) {
    c.setHold('cane');
    const S = stage(c, (g) => {
      const hat = new THREE.Group(), white = lit('#f3efe6'), gold = lit('#d9b54a'), tube = (r, h, y, m) => { const o = mesh(new THREE.CylinderGeometry(r, r, h, 30), m, hat); o.position.y = y; o.castShadow = true; };
      tube(3.1, 0.24, 0.12, white); tube(2.3, 6.1, 3.2, white); tube(2.34, 0.7, 0.75, gold); tube(2.34, 0.16, 6.2, gold); g.add(hat);
      const swords = SWORDS.map((_, i) => { const s = new THREE.Group(), turn = new THREE.Group(); box(0.34, 0.1, 5.6, lit('#dfe6f0'), s).position.z = 0.4; box(1.3, 0.24, 0.24, gold, s).position.z = -2.5; box(0.24, 0.24, 1, lit('#8b1e2d'), s).position.z = -3.1; turn.rotation.y = i * HALF + 0.5; turn.add(s); hat.add(turn); return s; });
      return { hat, swords };
    });
    const drop = clamp((t - 1.75) / (LANDS - 1.75)), go = ramp(t, OPEN, OPEN + 0.35), hop = jolt(t, [LANDS, ...SWORDS.map((s) => s + 0.06), OPEN - 0.3], 0.25), shake = during(t, 2.5, 2.6, 3.1, 3.25) + during(t, 6, 6.05, 6.2, 6.25);
    S.hat.visible = t > 1.5 && go < 1;
    S.hat.scale.setScalar(Math.max(0.01, ramp(t, 1.5, 1.72) * (1 - go ** 4))); S.hat.scale.y *= 1 - hop * 0.07;
    S.hat.position.set(0, 9.5 * (1 - drop * drop) + go * 11, 3.4); S.hat.rotation.set(0, ramp(t, 4.85, 5.95) * TAU * 3, Math.sin(t * 32) * 0.05 * shake);
    S.swords.forEach((s, i) => { const k = clamp((t - SWORDS[i] + 0.16) / 0.16); s.visible = t > SWORDS[i] - 0.5 && t < 6.12; s.position.set(0, 2.5 + i * 0.62, -9 + 8.7 * k * k); s.scale.setScalar(Math.max(0.01, ramp(t, SWORDS[i] - 0.5, SWORDS[i] - 0.3))); });
  },
  victim(d, t) {
    d.body.visible = t < LANDS - 0.05 || t > OPEN + 0.05; // 모자 안
    const up = during(t, 1.6, 1.8, LANDS, LANDS + 0.1); pose(d.head, -0.7, 0, 0, up); pose(d.armR, -2.6, 0, 0.3, up); pose(d.armL, -2.6, 0, -0.3, up);
    pose(d.head, 0, 0, 0.2, during(t, 0.6, 0.8, 1.4, 1.6));
    const giddy = during(t, OPEN, OPEN + 0.05, 7.3, 7.5); pose(d.head, 0.2, Math.sin(t * 8) * 0.3, Math.cos(t * 8) * 0.35, giddy); pose(d.armR, 0, 0, -0.5, giddy); pose(d.armL, 0, 0, 0.5, giddy);
  },
  tilt: [[0, 1], [1.2, 1], [1.5, 0.4], [LANDS, 1], [3, 0.6], [4.7, 0.6], [6.4, 0.5], [7, 1]],
  armR: [[0, 0, 0, -0.14], [1.2, 0, 0, -0.14], [1.55, -2.9, 0, -0.1], [LANDS - 0.15, -2.9, 0, -0.1], [LANDS, -1.2, 0, 0], [2.7, -1, 0, 0], ...SWORDS.flatMap((s, i) => [[s - 0.25, -1.9, 0, i % 2 ? 0.9 : -0.9], [s - 0.08, -1.9, 0, i % 2 ? 1 : -1], [s + 0.06, -1.4, 0, i % 2 ? -0.5 : 0.5]]), [4.85, -2.3, 0, 0], ...Array.from({ length: 7 }, (_, i) => [5 + i * 0.13, -2.1 + (i % 2) * 0.3, 0, (i % 4 < 2 ? 1 : -1) * 0.3]), [5.92, -2.5, 0, 0.1], [OPEN - 0.32, -1.5, 0, 0.1], [OPEN - 0.15, -2, 0, 0.1], [6.7, -2.4, 0, -0.9], [7.3, -2.4, 0, -0.9], [7.8, 0, 0, -0.14], [END, 0, 0, -0.14]],
  armL: [[0, 0, 0, 0.12], [0.35, ...TIP], [0.95, ...TIP], [1.25, 0, 0, 0.15], [LANDS, 0.2, 0, 0.4], [4.8, 0.2, 0, 0.4], [6.4, 0.2, 0, 0.4], [6.7, -2.4, 0, 0.9], [7.3, -2.4, 0, 0.9], [7.6, 0, 0, 0.14], [8, ...TIP], [8.95, ...TIP], [END, 0, 0, 0.12]],
  body: [B(0), B(0.35), B(0.6, 0.45, 0, 0.3), B(0.9, 0.45, 0, 0.3), B(1.25), B(1.6, -0.1, 0, -0.35), B(LANDS - 0.1, -0.1, 0, -0.35), B(LANDS, 0.25, 0, 0, 0, 0.16), B(2.8, 0, 0, 0, 0, 0.12), ...SWORDS.flatMap((s, i) => [B(s - 0.1, 0, i % 2 ? 0.5 : -0.5, 0, 0, 0.16), B(s + 0.08, 0.15, i % 2 ? -0.4 : 0.4, 0, 0.2, 0.18)]), B(4.9, -0.05, 0, -0.2, 0, 0.12), B(5.9, -0.05, 0, -0.2, 0, 0.12), B(OPEN - 0.3, 0.2, 0, 0, 0.5, 0.14), B(6.7, -0.15, 0, -0.1, 0, 0.14), B(7.4, -0.1, 0, 0.05, 0, 0.12), B(7.9), B(8.2, 0.5, 0, 0.25), B(8.9, 0.5, 0, 0.25), B(END)],
  path: [key(0.25, ...STAND, 0), key(LANDS, ...STAND, 0), key(6.3, ...STAND, 0), key(6.75, [0.15, 3.95, 3.4], [0.1, 1, 0], AWAY, 0.1), key(7.15, [-0.15, 3.95, 3.4], [-0.14, 1, 0], AWAY, 0.1), ...fallen(7.6)],
  events: [[1.5, 'puff'], [1.55, 'swing'], [LANDS, 'slam'], [2.6, 'knock'], [2.8, 'knock'], [3, 'knock'], ...SWORDS.flatMap((s) => [[s - 0.14, 'swing'], [s, 'slice'], [s + 0.01, 'thud']]), [4.9, 'swing'], [5.25, 'swing'], [5.55, 'swing'], [OPEN - 0.3, 'knock'], [OPEN, 'pop'], [OPEN + 0.02, 'puff'], [OPEN + 0.05, 'confetti'], [6.75, 'confetti'], [7.6, 'slam']],
});

// ── Neon: 헤드폰을 만짐 → 네온 스피커 두 개가 솟음 → 음악에 맞춰 춤추고, 박자마다 퍼지는 소리에 상대도 억지로 춤을 춤 → 음악이 멎음 → 베이스가 터지며 날아감
const BEATS = Array.from({ length: 8 }, (_, i) => 1.75 + i * 0.5), BASS = 6.55, CYAN = '#22e6ff', PINK = '#ff3dbb';
const NEON = film({
  die: BASS, mood: [[0, 'happy'], [5.8, 'focus'], [BASS, 'happy']], feels: [[0, 'scared'], [5.7, 'dizzy']],
  things(c, t) {
    c.setHold(null);
    const S = stage(c, (g) => {
      const boxes = [-1, 1].map((side) => {
        const s = new THREE.Group(), black = lit('#14161f'), cone = (r, y, a, b) => { const o = new THREE.Group(); for (const [q, w, col] of [[r, 0.09, a], [r * 0.62, 0.05, b]]) mesh(new THREE.TorusGeometry(q, w, 8, 28), basic(col), o); mesh(new THREE.CircleGeometry(r * 0.34, 20), basic(b), o); o.position.set(0, y, 0.84); s.add(o); return o; };
        const shell = box(2.3, 4.6, 1.6, black, s); shell.position.y = 2.3; shell.castShadow = true;
        for (const x of [-1.13, 1.13]) box(0.07, 4.6, 0.07, basic(side < 0 ? CYAN : PINK), s).position.set(x, 2.3, 0.82);
        const cones = [cone(0.86, 1.25, CYAN, PINK), cone(0.62, 3.1, PINK, CYAN), cone(0.26, 4.15, CYAN, PINK)];
        s.position.set(side * 3.9, 0, 0.3); s.rotation.y = side * -0.55; g.add(s); return { s, cones };
      });
      const waves = Array.from({ length: 8 }, (_, i) => { const m = mesh(new THREE.TorusGeometry(1, 0.05, 8, 36), basic(i % 2 ? PINK : CYAN, 0.8), g); m.castShadow = false; return m; });
      const shock = mesh(new THREE.RingGeometry(0.82, 1, 48), basic(CYAN, 0.8), g); shock.material.side = THREE.DoubleSide; shock.rotation.x = -HALF; shock.position.set(0, 0.12, 2.6);
      return { boxes, waves, shock };
    });
    const up = ramp(t, 0.7, 1.15) * (1 - ramp(t, 8.55, 9)), beat = Math.max(jolt(t, BEATS, 0.3), jolt(t, [BASS], 0.6) * 2);
    for (const { s, cones } of S.boxes) { s.visible = up > 0.01; s.position.y = -4.8 * (1 - up); s.scale.setScalar(1 + beat * 0.05); cones.forEach((o) => o.scale.setScalar(1 + beat * 0.16)); }
    S.waves.forEach((m, i) => { // 스피커에서 앞으로 퍼지는 소리
      const big = t > BASS - 0.05, n = Math.floor(i / 2), side = i % 2 ? 1 : -1, start = big ? BASS + n * 0.09 : (BEATS.findLast((s) => s + n * 0.09 <= t) ?? 99) + n * 0.09, k = (t - start) / (big ? 0.7 : 0.42);
      m.visible = k > 0 && k < 1; if (!m.visible) return;
      m.position.set(side * 3.9 * (1 - k * 0.85), 2.4 + k, 0.9 + k * (big ? 7 : 3.4)); m.rotation.y = side * -0.55 * (1 - k); m.scale.setScalar((big ? 1 : 0.6) + k * (big ? 4 : 1.5)); m.material.opacity = 0.85 * (1 - k);
    });
    const w = clamp((t - BASS) / 0.7); S.shock.visible = w > 0 && w < 1; S.shock.scale.setScalar(1 + w * 11); S.shock.material.opacity = 0.8 * (1 - w);
    const k = during(t, 1.55, 1.75, 5.6, 5.8) + during(t, 7.7, 7.9, 8.5, 8.8), b = (t - 1.75) * TAU, dip = Math.abs(Math.sin(b / 2)); // 춤
    c.body.position.y += (1 - dip) * 0.3 * k - 0.06 * k; c.waist.rotation.z += Math.sin(b / 2) * 0.16 * k; c.head.rotation.x += Math.cos(b) * 0.2 * k; c.legL.rotation.x -= Math.max(0, Math.sin(b / 2)) * 0.6 * k; c.legR.rotation.x -= Math.max(0, -Math.sin(b / 2)) * 0.6 * k;
  },
  victim(d, t) {
    const k = during(t, 1.75, 1.9, 5.7, 5.9), n = Math.floor((t - 1.75) / 0.5), hit = jolt(t, BEATS, 0.45), side = n % 2 ? 1 : -1; // 박자마다 몸이 저절로 움직임
    pose(d.armR, side > 0 ? -2.9 : -0.2, 0, side > 0 ? 0.25 : -1.1, k); pose(d.armL, side > 0 ? -0.2 : -2.9, 0, side > 0 ? 1.1 : -0.25, k);
    pose(d.waist, 0.1, side * 0.3, side * 0.3, hit * k); pose(d.head, 0.1, 0, side * -0.35, hit * k); pose(side > 0 ? d.legL : d.legR, -0.8, 0, side * 0.35, hit * k);
    const tired = during(t, 5.8, 6, BASS - 0.03, BASS); pose(d.waist, 0.6, 0, 0, tired); pose(d.armR, -0.9, 0, 0.1, tired); pose(d.armL, -0.9, 0, -0.1, tired); pose(d.head, 0.1 + Math.sin(t * 9) * 0.1, 0, 0, tired);
  },
  armR: [[0, 0, 0, -0.12], [0.35, -2.7, 0, 0.72], [0.7, -2.7, 0, 0.72], [1.1, -1.5, 0, 0.1], [1.25, -1.6, 0, 0.1], [1.32, -1.35, 0, 0.1], [1.75, -2.7, 0, -0.3], ...BEATS.slice(1).map((s, i) => [s, i % 2 ? -3 : -2.2, 0, -0.25]), [5.75, -2.9, 0, -0.1], [BASS - 0.25, -3.1, 0, -0.1], [BASS, -0.5, 0, -0.1], [6.9, -0.4, 0, -0.2], [7.5, -2.7, 0, 0.72], [8.6, -2.7, 0, 0.72], [END, 0, 0, -0.12]],
  armL: [[0, 0, 0, 0.12], [0.35, -2.7, 0, -0.72], [1.5, -2.7, 0, -0.72], [5.5, -2.7, 0, -0.72], [5.8, 0, 0, 0.3], [BASS - 0.25, 0.3, 0, 0.5], [BASS, 0.7, 0, 0.8], [6.9, 0.5, 0, 0.6], [7.5, -2.7, 0, -0.72], [8.6, -2.7, 0, -0.72], [END, 0, 0, 0.12]],
  body: [B(0), B(0.4, 0, 0, 0.15), B(1.1, 0.05, 0.2, 0, 0, 0.1), B(1.32, 0.1, 0.2, 0.1, 0.1, 0.1), B(1.75, 0, 0, 0, 0, 0.14), B(5.6, 0, 0, 0, 0, 0.14), B(6, -0.1, 0, -0.1, 0, 0.16), B(BASS - 0.25, -0.18, 0.2, -0.15, 0, 0.18), B(BASS, 0.6, -0.1, -0.2, 0.4, 0.28), B(6.9, 0.55, -0.1, -0.3, 0.4, 0.28), B(7.4, 0, 0, 0, 0, 0.1), B(8.6, 0, 0, 0, 0, 0.1), B(END)],
  path: [key(0.25, ...STAND, 0), key(1.7, ...STAND, 0), ...BEATS.flatMap((s, i) => [key(s, [0, 4, 3.5], [0, 1, 0], AWAY, 0), key(s + 0.12, [i % 2 ? 0.25 : -0.25, 4.45, 3.7], [i % 2 ? 0.08 : -0.08, 1, 0.08], AWAY, 0), key(s + 0.26, [i % 2 ? 0.15 : -0.15, 4, 3.6], [0, 1, 0], AWAY, 0)]), key(6, [0, 3.95, 3.6], [0, 1, 0], AWAY, 0), key(BASS, [0, 3.95, 3.6], [0, 1, 0], AWAY, 0.1), key(BASS + 0.18, [0, 7.4, 4.6], [0, 0.6, 0.8], [0, 0.8, -0.6], 0.8, 0.5), key(BASS + 0.42, [0.2, 10, 5], [0, -0.9, 0.4], [0, 0.3, 1], 0.7, 0.9), key(BASS + 0.68, [-0.5, 7.5, 4], [-0.4, 0.2, -0.9], [0, 1, 0.3], 0.7, 0.9), ...fallen(BASS + 0.98)],
  events: [[0.72, 'swing'], [1.13, 'slam2'], [1.32, 'press'], [1.75, 'dance'], ...BEATS.map((s) => [s, 'beat']), [6.1, 'beep'], [6.3, 'beep'], [BASS - 0.1, 'swing'], [BASS, 'bass'], [BASS + 0.02, 'hit'], [BASS + 0.98, 'slam']],
});

// ── Sushi Master: 손바닥으로 밀어 넘어뜨림 → 김과 밥을 깖 → 상대를 통째로 굴려 맒 → 칼로 또각또각 썲 → 두 손을 모음 → 김밥이 펑 사라짐
const ROLL = 0.2, LONG = 6.6, CHOPS = Array.from({ length: 6 }, (_, i) => 4.75 + i * 0.24), BOOM = 7.35, cutX = (i) => 2.6 - i * 0.95;
const SUSHI = film({
  die: CHOPS[0], mood: [[0, 'angry'], [1.3, 'focus'], [5.2, 'focus'], [6.3, 'happy']],
  things(c, t) {
    c.setHold(t > 4.15 && t < 6.5 ? 'knife' : null);
    const S = stage(c, (g) => {
      const nori = lit('#16301f'), rice = lit('#fbfaf3'), sheet = box(LONG, 0.06, 5.6, nori, g), bed = box(LONG - 0.3, 0.16, 4.8, rice, g);
      const pieces = Array.from({ length: 7 }, (_, i) => { // 썬 김밥 한 조각: 김, 밥, 연어와 오이
        const p = new THREE.Group(), w = LONG / 7, lie = (r, h, m, y = 0, z = 0) => { const o = mesh(new THREE.CylinderGeometry(r, r, h, 26), m, p); o.rotation.z = HALF; o.position.set(0, y, z); o.castShadow = true; };
        lie(1.28, w - 0.02, nori); lie(1.16, w, rice); lie(0.44, w + 0.03, lit('#ff8552'), 0.2, 0.2); lie(0.24, w + 0.03, lit('#69b34c'), -0.34, 0.1); lie(0.2, w + 0.03, lit('#ffd43b'), 0.05, -0.42); g.add(p); return p;
      });
      return { sheet, bed, pieces };
    });
    const lay = ramp(t, 1.25, 1.55), pour = ramp(t, 1.75, 2.15), wrap = ramp(t, 2.5, 3.7), gone = t > BOOM, push = during(t, 2.5, 2.7, 3.6, 3.8) * Math.sin((t - 2.5) * 10) * 0.35;
    for (const [m, k, y] of [[S.sheet, lay, 0.06], [S.bed, pour, 0.16]]) { m.visible = k > 0 && wrap < 1; m.scale.set(1, 1, Math.max(0.01, k * (1 - wrap))); m.position.set(ROLL, y, 2.8 + (1 - lay) * 5 + wrap * 2.2); }
    S.pieces.forEach((p, i) => {
      const cuts = CHOPS.filter((s) => t > s).length, moved = CHOPS.filter((s, n) => t > s && 6 - n <= i).length, size = 0.62 + 0.38 * wrap; // 썰 때마다 벌어짐
      p.visible = t > 2.8 && !gone; p.scale.set(1, size, size); p.rotation.x = wrap * TAU * 2 + push;
      p.position.set(ROLL + (i - 3) * (LONG / 7) + moved * 0.2 - cuts * 0.1, 1.28 * size + jolt(t, [CHOPS[Math.max(0, 5 - i)]], 0.16) * 0.14, 2.8 + push * 0.5);
    });
    const go = ramp(t, 4.3, 4.65) * (1 - ramp(t, 6.15, 6.6)), i = clamp((t - CHOPS[0]) / 1.2) * 5; c.body.position.x = go * (cutX(i) + 1.2);
  },
  victim(d, t) {
    d.body.visible = t < 2.8 || t > BOOM;
    pose(d.waist, 0.7, 0, 0, jolt(t, [0.6], 0.35));
    const arms = during(t, 1, 1.15, 2.7, 2.8); pose(d.armR, -0.1, 0, 0.06, arms); pose(d.armL, -0.1, 0, -0.06, arms); // 차렷
    pose(d.head, 0, Math.sin(t * 9) * 0.5, 0, during(t, 1.4, 1.6, 2.6, 2.8));
  },
  tilt: [[4.1, 0], [4.7, 0.25], [6, 0.25], [6.3, 0]],
  armR: [[0, 0, 0, -0.12], [0.35, 0.8, 0, -0.3], [0.48, 0.8, 0, -0.3], [0.6, -1.5, 0, 0.3], [0.85, -1.5, 0, 0.3], [1.15, 0.2, 0, -0.4], [1.3, -1.3, 0, -0.2], [1.55, -1, 0, 0], [1.75, -1.7, 0, 0.1], ...[1.85, 1.95, 2.05, 2.15].map((t, i) => [t, i % 2 ? -1.6 : -1.3, 0, 0.1]), [2.5, -0.95, 0, 0.1], ...Array.from({ length: 6 }, (_, i) => [2.7 + i * 0.18, i % 2 ? -0.9 : -1.3, 0, 0.1]), [3.85, -1.6, 0, 0.1], [3.95, -1.05, 0, 0.1], [4.08, -1.5, 0, 0.1], [4.18, -1.05, 0, 0.1], [4.45, -2.5, 0, -0.1], ...CHOPS.flatMap((s) => [[s - 0.11, -2, 0, 0], [s, -0.95, 0, 0]]), [6.15, -1, 0, 0], [6.45, -0.3, 0, -0.4], [6.75, -1.35, 0, 0.62], [7.25, -1.35, 0, 0.62], [7.75, -1.15, 0, 1.05], [9, -1.15, 0, 1.05], [END, 0, 0, -0.12]],
  armL: [[0, 0, 0, 0.12], [0.6, 0.3, 0, 0.3], [1.15, 0.2, 0, 0.4], [1.3, -1.3, 0, 0.2], [1.55, -1, 0, 0], [2.4, -0.6, 0, 0], [2.5, -0.95, 0, -0.1], ...Array.from({ length: 6 }, (_, i) => [2.7 + i * 0.18, i % 2 ? -0.9 : -1.3, 0, -0.1]), [3.85, -1.6, 0, -0.1], [3.95, -1.05, 0, -0.1], [4.08, -1.5, 0, -0.1], [4.18, -1.05, 0, -0.1], [4.5, 0.2, 0, 0.3], [4.7, -0.9, 0, 0.25], [6.1, -0.9, 0, 0.25], [6.4, 0, 0, 0.2], [6.75, -1.35, 0, -0.62], [7.25, -1.35, 0, -0.62], [7.75, -1.15, 0, -1.05], [9, -1.15, 0, -1.05], [END, 0, 0, 0.12]],
  body: [B(0), B(0.48, -0.05, -0.5, 0, 0, 0.16), B(0.6, 0.2, 0.5, 0, 0.7, 0.2), B(0.85, 0.2, 0.45, 0, 0.7, 0.2), B(1.2, 0, 0, 0.1, 0, 0.14), B(1.5, 0.4, 0, 0.1, 0.2, 0.18), B(2.2, 0.25, 0, 0.2, 0.2, 0.16), B(2.5, 0.65, 0, 0.1, 0.4, 0.2), B(3.7, 0.65, 0, 0.1, 0.6, 0.2), B(4.2, 0.5, 0, 0.2, 0.4, 0.2), B(4.5, 0, -0.2, 0.15, 0.3, 0.16), B(4.75, 0.4, 0, 0.25, 0.4, 0.2), B(6, 0.4, 0, 0.25, 0.4, 0.2), B(6.5, 0, 0, 0.1), B(6.8, 0.05, 0, 0.05), B(7.05, 0.45, 0, 0.3), B(7.3, 0.4, 0, 0.3), B(7.7, -0.06, 0, -0.05), B(8.3, -0.06, 0, -0.05), B(8.5, -0.02, 0, 0.3), B(8.75, -0.06, 0, -0.05), B(9), B(END)],
  path: [key(0.25, ...STAND, 0), key(0.59, ...STAND, 0), key(0.78, [-0.4, 3.3, 4], [-0.6, 0.8, 0], [0, 0.3, -1], 0.4), ...fallen(1.02), key(2.5, [-1.5, 0.55, 2.8], [-1, 0, 0], [0, 1, 0], 0), key(2.64, [-1.5, 0.8, 2.8], [-1, 0, 0], [0, 0, 1], 0), key(2.8, [-1.5, 0.8, 2.8], [-1, 0, 0], [0, -1, 0], 0), key(BOOM, [-1.5, 0.55, 2.8], [-1, 0, 0], [0, 1, 0], 0), key(BOOM + 0.16, [-1.5, 1.7, 2.8], [-1, 0.15, 0], [0, 1, 0], 0.3), key(BOOM + 0.34, [-1.5, 0.55, 2.8], [-1, 0, 0], [0, 1, 0], 0)],
  events: [[0.5, 'swing'], [0.6, 'thud'], [1.02, 'slam'], [1.3, 'swing'], [1.55, 'slam2'], [1.85, 'salt'], [2.05, 'salt'], [2.6, 'swing'], [2.95, 'swing'], [3.3, 'swing'], [3.95, 'knock'], [4.18, 'knock'], [4.35, 'draw'], ...CHOPS.flatMap((s) => [[s, 'slice'], [s + 0.01, 'knock']]), [6.78, 'clap'], [BOOM, 'pop'], [BOOM + 0.01, 'rice'], [BOOM + 0.34, 'slam']],
});

export const FILMS3 = { phantom: PHANTOM, magic: MAGIC, beat: NEON, sushi: SUSHI };
