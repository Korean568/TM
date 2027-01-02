// 스킨 전용 킬 모션 3: Werewolf(보름달), Plague Doctor(풍선), Alien(비행접시)
// 적는 법은 films.js, films2.js, films3.js와 같음
import * as THREE from 'three';
import { AWAY, B, END, STAND, basic, film, jolt, lit, mesh } from './filmkit.js';
import { clamp, during, fallen, key, pose, ramp, stage, tint } from './film.js';
import { walk } from './films3.js';

const TAU = Math.PI * 2, HALF = Math.PI / 2, FACEUP = [0, 1, 0];
const box = (w, h, d, mat, parent, x = 0, y = 0, z = 0) => { const m = mesh(new THREE.BoxGeometry(w, h, d), mat, parent); m.position.set(x, y, z); return m; };
const tube = (a, b, h, mat, parent, x = 0, y = 0, z = 0, sides = 24) => { const m = mesh(new THREE.CylinderGeometry(a, b, h, sides), mat, parent); m.position.set(x, y, z); m.castShadow = true; return m; };
const ball = (r, mat, parent, x = 0, y = 0, z = 0) => { const m = mesh(new THREE.SphereGeometry(r, 20, 14), mat, parent); m.position.set(x, y, z); return m; };

// ── Werewolf: 보름달이 뜨자 울부짖음 → 네발로 상대 둘레를 돌며 세 번 할큄 → 덮쳐서 넘어뜨림 → 양손으로 할큄 → 밟고 서서 다시 울부짖음
const PASS = [3.15, 3.6, 4.05], POUNCE = 5.05, SCRATCH = [5.75, 6.1, 6.5], RING = 4.1;
const LOOP = Array.from({ length: 13 }, (_, i) => { const a = Math.PI + (i / 12) * TAU; return [2.8 + i * 0.125, Math.sin(a) * RING, 3.4 + Math.cos(a) * RING, a + HALF]; });
const HOWL = film({
  die: SCRATCH[2], mood: [[0, 'focus'], [2.3, 'angry'], [7, 'focus']],
  things(c, t) {
    c.setHold(null);
    const S = stage(c, (g) => {
      const moon = new THREE.Group(), white = basic('#fff6d0'); ball(3, white, moon); ball(3.7, basic('#ffeaa0', 0.16), moon); for (const [x, y, r] of [[-0.9, 0.8, 0.6], [0.8, -0.4, 0.8], [-0.5, -1.2, 0.45], [1.1, 1.2, 0.35]]) { const m = ball(r, basic('#e6d9a4'), moon, x, y, 2.55); m.scale.z = 0.2; } moon.traverse((m) => { m.castShadow = false; }); moon.rotation.y = -0.9; g.add(moon);
      const claws = [...PASS, ...SCRATCH].map(() => { const k = new THREE.Group(); for (const x of [-0.42, 0, 0.42]) { const m = mesh(new THREE.ConeGeometry(0.1, 2.5, 4), basic('#eaf2ff', 0.95), k); m.position.x = x; m.castShadow = false; } g.add(k); return k; });
      return { moon, claws };
    });
    const up = ramp(t, 0.2, 1.3) * (1 - ramp(t, 8.8, 9.3)); S.moon.visible = up > 0.01; S.moon.position.set(9, -4 + 12 * up, -9);
    const run = during(t, 2.7, 2.85, 4.3, 4.45), a = t * 24;
    walk(c, [[0, 0, 0, 0], [2.6, 0, 0, 0], [2.78, 0, -0.7, HALF], ...LOOP.map(([s, x, z, r]) => [s, x, z, r - Math.PI]), [4.42, 0, -0.7, TAU + HALF], [4.6, 0, -0.6, TAU], [4.8, 0, -0.6, TAU], [POUNCE, 0, 1.3, TAU], [8.6, -0.1, 1.3, TAU], [9.1, 0, 0, TAU], [END, 0, 0, TAU]], t);
    c.body.position.y += -0.62 * run + Math.abs(Math.sin(a / 2)) * 0.45 * run + Math.sin(clamp((t - 4.75) / 0.3) * Math.PI) * 1.7;
    if (run) { c.armR.rotation.x = c.armR.rotation.x * (1 - run) + (-1.45 + Math.sin(a) * 0.75) * run; c.armL.rotation.x = c.armL.rotation.x * (1 - run) + (-1.45 + Math.sin(a + 0.6) * 0.75) * run; c.legR.rotation.x = (0.1 + Math.sin(a + 2.6) * 0.9) * run; c.legL.rotation.x = (0.1 + Math.sin(a + 3.2) * 0.9) * run; }
    S.claws.forEach((k, i) => { // 할퀸 자국
      const s = [...PASS, ...SCRATCH][i], low = i > 2, u = (t - s) / 0.42; k.visible = u > 0 && u < 1; if (!k.visible) return;
      k.position.set(low ? [-0.9, -0.1, -0.5][i - 3] : [0.4, 0, -0.4][i], low ? 1.35 : 3.3, low ? 2.8 : [3, 3.9, 3][i]); k.rotation.set(low ? -HALF : 0, low ? 0 : i * 2, (i % 2 ? 1 : -1) * 0.65); k.scale.set(1, Math.min(1, u * 5), 1); k.children.forEach((m) => { m.material.opacity = 0.95 * (1 - u); });
    });
  },
  victim(d, t) {
    pose(d.head, -0.35, 0.5, 0, during(t, 0.9, 1.2, 2, 2.3)); // 달을 올려다봄
    const look = during(t, 2.75, 2.95, 4.4, 4.6); pose(d.head, 0, Math.sin((t - 2.8) * 4.2) * 1.1, 0, look); pose(d.armR, -0.9, 0, -0.5, look); pose(d.armL, -0.9, 0, 0.5, look);
    PASS.forEach((s, i) => { const k = jolt(t, [s], 0.35), side = i % 2 ? 1 : -1; pose(d.waist, 0.2, side * 0.6, side * 0.45, k); });
    const k = jolt(t, SCRATCH, 0.3); pose(d.armR, -1.2, 0, -0.4, k); pose(d.armL, -1.2, 0, 0.4, k); pose(d.head, 0.3, 0, 0, k); pose(d.legR, -0.7, 0, 0, k); pose(d.legL, -0.5, 0, 0, k);
    const ward = during(t, 5.35, 5.55, SCRATCH[2], SCRATCH[2] + 0.2); pose(d.armR, -1.7 + Math.sin(t * 15) * 0.2, 0, 0.3, ward); pose(d.armL, -1.7 - Math.sin(t * 15) * 0.2, 0, -0.3, ward);
  },
  armR: [[0, 0, 0, -0.12], [0.6, -0.5, 0, -0.5], [1, 0.4, 0, -0.7], [2.1, 0.5, 0, -0.8], [2.7, -1.2, 0, -0.1], [4.4, -1.2, 0, -0.1], [4.75, 0.3, 0, -0.6], [4.95, -2.6, 0, -0.2], [POUNCE + 0.1, -1.3, 0, 0], [5.5, -1.1, 0, -0.2], [5.63, -2.7, 0, -0.5], [SCRATCH[0], -0.9, 0, 0.4], [6.2, -1, 0, 0.2], [6.35, -3, 0, -0.3], [SCRATCH[2], -0.9, 0, 0.2], [6.8, -0.8, 0, 0], [7.3, 0.4, 0, -0.8], [8.5, 0.5, 0, -0.9], [END, 0, 0, -0.12]],
  armL: [[0, 0, 0, 0.12], [0.6, -0.5, 0, 0.5], [1, 0.4, 0, 0.7], [2.1, 0.5, 0, 0.8], [2.7, -1.2, 0, 0.1], [4.4, -1.2, 0, 0.1], [4.75, 0.3, 0, 0.6], [4.95, -2.6, 0, 0.2], [POUNCE + 0.1, -1.3, 0, 0], [5.8, -1.1, 0, 0.2], [5.98, -2.7, 0, 0.5], [SCRATCH[1], -0.9, 0, -0.4], [6.2, -1, 0, -0.2], [6.35, -3, 0, 0.3], [SCRATCH[2], -0.9, 0, -0.2], [6.8, -0.8, 0, 0], [7.3, 0.4, 0, 0.8], [8.5, 0.5, 0, 0.9], [END, 0, 0, 0.12]],
  body: [B(0), B(0.6, 0.5, 0, 0.2, 0, 0.16), B(1, -0.25, 0, -0.85, 0, 0.2), B(2.1, -0.28, 0, -0.9, 0, 0.2), B(2.7, 1.3, 0, -1, 0, 0.1), B(4.4, 1.3, 0, -1, 0, 0.1), B(4.7, 0.9, 0, -0.7, 0, 0.3), B(4.95, -0.1, 0, -0.1, 0, 0.3), B(POUNCE + 0.12, 0.85, 0, -0.4, 0, 0.34), B(5.63, 0.5, -0.3, -0.1, 0, 0.34), B(SCRATCH[0], 0.95, 0.35, -0.2, 0, 0.34), B(5.98, 0.5, 0.3, -0.1, 0, 0.34), B(SCRATCH[1], 0.95, -0.35, -0.2, 0, 0.34), B(6.35, 0.1, 0, 0.1, 0, 0.34), B(SCRATCH[2], 1, 0, -0.2, 0, 0.36), B(6.8, 0.8, 0, -0.2, 0, 0.3), B(7.3, -0.25, 0, -0.85, 0, 0.24, 0, 0, 0, 0.5), B(8.5, -0.28, 0, -0.9, 0, 0.24, 0, 0, 0, 0.5), B(9), B(END)],
  path: [key(0.25, ...STAND, 0), key(PASS[0], ...STAND, 0), ...PASS.flatMap((s, i) => [key(s + 0.01, [0, 4, 3.4], [0, 1, 0], AWAY, 0.1), key(s + 0.13, [i % 2 ? 0.35 : -0.35, 3.95, 3.4], [i % 2 ? 0.15 : -0.15, 1, 0], AWAY, 0.2)]), key(4.5, ...STAND, 0), key(POUNCE, ...STAND, 0), key(5.2, [-0.6, 2.6, 3.1], [-0.75, 0.6, 0.2], [0, 0.4, -1], 0.3, 0.6), ...fallen(5.35), ...SCRATCH.flatMap((s) => [key(s, [-1.5, 0.55, 2.8], [-1, 0, 0], FACEUP, 0), key(s + 0.07, [-1.5, 0.75, 2.8], [-1, 0.08, 0], FACEUP, 0), key(s + 0.22, [-1.5, 0.55, 2.8], [-1, 0, 0], FACEUP, 0)])],
  events: [[1, 'howl'], [2.6, 'swing'], ...PASS.flatMap((s) => [[s - 0.05, 'swing'], [s, 'slice']]), [4.8, 'swing'], [POUNCE, 'hit'], [5.35, 'slam'], ...SCRATCH.flatMap((s) => [[s - 0.06, 'swing'], [s, 'slice'], [s + 0.01, 'thud']]), [7.3, 'howl']],
});

// ── Plague Doctor: 거대한 주사기를 꺼내 시험 삼아 쏴 봄 → 배에 놓음 → 상대가 초록색 풍선처럼 부풀어 떠오름 → 주사기 바늘을 던져 터뜨림 → 바람 빠진 풍선처럼 날아다니다가 떨어짐
const JAB = 2.35, PLUNGE = [2.5, 3.5], DART = [6.05, 6.3], FLAT = 7.75, GREEN = new THREE.Color('#62d84e');
const BALLOON = film({
  die: DART[1], mood: [[0, 'focus'], [3.8, 'happy']], feels: [[0, 'scared'], [3.7, 'dizzy'], [5.2, 'scared']],
  things(c, t) {
    c.setHold(null);
    const S = stage(c, (g) => {
      const s = new THREE.Group(), glass = new THREE.MeshLambertMaterial({ color: '#dff4ff', transparent: true, opacity: 0.4, depthWrite: false }), steel = lit('#c9ced9'), rod = new THREE.Group(), lie = (m) => { m.rotation.x = HALF; return m; };
      lie(tube(0.46, 0.46, 2.1, glass, s, 0, 0, 0.5)); const juice = lie(tube(0.4, 0.4, 1, basic('#6dff6a', 0.9), s)); lie(tube(0.52, 0.52, 0.14, steel, s, 0, 0, 1.55)); lie(tube(0.56, 0.56, 0.14, steel, s, 0, 0, -0.55)); lie(tube(0.1, 0.3, 0.4, steel, s, 0, 0, 1.82));
      const needle = lie(tube(0.03, 0.05, 1, steel, g)); lie(tube(0.09, 0.09, 2, steel, rod, 0, 0, -1)); lie(tube(0.5, 0.5, 0.14, steel, rod, 0, 0, -2)); lie(tube(0.4, 0.4, 0.14, lit('#3a3f4b'), rod)); s.add(rod); g.add(s); return { s, juice, rod, needle };
    });
    c.root.updateMatrixWorld(true); const hand = S.g.worldToLocal(c.armR.localToWorld(new THREE.Vector3(0, -2, 0))), q = S.g.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(c.armR.getWorldQuaternion(new THREE.Quaternion()));
    const show = ramp(t, 0.85, 1.05) * (1 - ramp(t, 8.3, 8.5)), pressed = 0.15 * ramp(t, 1.6, 1.75) + 0.85 * ramp(t, ...PLUNGE), left = 1.6 * (1 - pressed), aim = during(t, 1.9, 2.1, 3.7, 4);
    S.s.visible = show > 0.01; S.s.scale.setScalar(Math.max(0.01, show)); S.s.position.copy(hand); S.s.quaternion.copy(q).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), HALF)); S.s.quaternion.slerp(new THREE.Quaternion(), aim); S.s.position.z -= aim * 1.25;
    S.juice.visible = left > 0.05; S.juice.scale.y = Math.max(0.01, left); S.juice.position.z = 1.45 - left / 2; S.rod.position.z = 1.38 - left;
    const fly = clamp((t - DART[0]) / (DART[1] - DART[0])); S.needle.visible = S.s.visible && fly < 1;
    if (!fly) { S.needle.position.set(0, 0, 2.45 * show).applyQuaternion(S.s.quaternion).add(S.s.position); S.needle.quaternion.copy(S.s.quaternion).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), HALF)); S.from = S.needle.position.clone(); }
    else { const to = new THREE.Vector3(0, 7.2, 3); S.needle.position.lerpVectors(S.from ?? hand, to, fly); S.needle.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(S.from ?? hand).normalize()); }
  },
  victim(d, t) {
    const grow = ramp(t, 3, 5.4) * (1 - ramp(t, DART[1], FLAT - 0.1)), wob = Math.sin(t * 9) * 0.05 * grow, k = Math.max(0, grow + wob), thin = 1 - 0.3 * during(t, 7.2, 7.5, 8.2, 8.6);
    d.torso.scale.set((1 + 0.75 * k) * thin, 1 + 0.3 * k, (1 + 1.9 * k) * thin); d.head.scale.setScalar(1 + 0.18 * k); for (const a of [d.armR, d.armL]) a.scale.setScalar(1 + 0.3 * k); for (const l of [d.legR, d.legL]) l.scale.set(1 + 0.45 * k, 1, 1 + 0.45 * k);
    d.armL.position.x = 1.5 + 0.7 * k; d.armR.position.x = -1.5 - 0.7 * k; d.head.position.y = 4 + 0.3 * k;
    pose(d.armR, -0.2 + Math.sin(t * 14) * 0.3, 0, -1.5, k); pose(d.armL, -0.2 - Math.sin(t * 14) * 0.3, 0, 1.5, k); pose(d.legR, Math.sin(t * 10) * 0.3, 0, -0.5, k); pose(d.legL, -Math.sin(t * 10) * 0.3, 0, 0.5, k);
    pose(d.waist, 0.35, 0, 0, during(t, JAB, JAB + 0.08, 2.9, 3.2)); pose(d.armR, -1.3, 0, -0.6, during(t, 1.5, 1.8, JAB, 2.6)); pose(d.armL, -1.3, 0, 0.6, during(t, 1.5, 1.8, JAB, 2.6));
    tint(d, during(t, 2.8, 4.2, DART[1], FLAT), GREEN);
  },
  armR: [[0, 0, 0, -0.12], [0.3, 0, 0, -0.12], [0.75, 0.9, 0, 0.1], [1.15, -2.5, 0, -0.2], [1.8, -2.5, 0, -0.2], [2.1, 0.5, 0, -0.25], [JAB, -0.85, 0, 0.35], [3.6, -0.85, 0, 0.35], [3.9, 0, 0, -0.3], [4.5, -0.3, 0, -0.3], [5.4, -0.5, 0, -0.3], [5.85, -2.9, 0, -0.5], [5.98, -3, 0, -0.5], [DART[0] + 0.06, -1.9, 0, 0], [6.6, -1.7, 0, 0], [7.2, -0.3, 0, -0.2], [END, 0, 0, -0.12]],
  armL: [[0, 0, 0, 0.12], [1.25, 0, 0, 0.12], [1.5, -2.3, 0, -0.2], [1.6, -2.3, 0, -0.25], [1.85, 0, 0, 0.2], [JAB, -1, 0, -0.5], [3.6, -1.1, 0, -0.5], [4, -1.9, 0, -0.7], [5, -1.9, 0, -0.7], [5.5, 0, 0, 0.2], [7.9, 0, 0, 0.14], [8.25, -2.6, 0, -0.55], [8.9, -2.6, 0, -0.55], [END, 0, 0, 0.12]],
  body: [B(0), B(0.35, 0.35, 0, 0.2), B(0.75, 0, -0.4, 0), B(1.15, -0.05, 0, -0.3, 0, 0.1), B(1.8, -0.05, 0, -0.3, 0, 0.1), B(2.1, 0.1, -0.5, 0, 0, 0.16), B(JAB, 0.22, 0.3, 0, 0.45, 0.2), B(3.6, 0.28, 0.3, 0, 0.45, 0.2), B(3.9, 0, 0, 0, 0, 0.08, 0, 0, 0.25), B(4.8, -0.1, 0, -0.35, 0, 0.08, 0, 0, -0.2), B(5.4, -0.12, 0, -0.5, 0, 0.1), B(5.95, -0.2, -0.4, -0.4, -0.1, 0.16), B(6.15, 0.15, 0.3, -0.5, 0.3, 0.18), B(6.6, 0, 0.1, -0.6, 0.2, 0.14, 0.3), B(7, 0, 0, -0.5, 0, 0.1, -0.5), B(7.4, 0, 0, -0.3, 0, 0.1, 0.4), B(7.9, 0, 0, 0.25), B(8.3, 0.4, 0, 0.25), B(8.9, 0.4, 0, 0.25), B(END)],
  path: [key(0.25, ...STAND, 0), key(1.5, ...STAND, 0), key(1.9, [0, 4, 3.8], [0, 1, 0.06], AWAY, 0), key(JAB, [0, 4, 3.8], [0, 1, 0], AWAY, 0), key(JAB + 0.1, [0, 3.95, 3.95], [0, 1, 0.08], AWAY, 0), key(3.7, [0, 4, 3.8], [0, 1, 0], AWAY, 0), key(4.3, [0, 4.6, 3.8], [0, 1, 0], AWAY, 0), key(5, [0.3, 7, 3.7], [0.15, 1, 0], AWAY, 0), key(5.6, [-0.3, 8.6, 3.7], [-0.15, 1, 0], AWAY, 0), key(DART[1], [0, 8.9, 3.6], [0, 1, 0], AWAY, 0),
    key(6.5, [2.6, 10.6, 3.4], [0.9, 0.3, 0.2], AWAY, 0.3, 0.5), key(6.72, [-2.6, 9.4, 4.8], [-0.9, -0.3, 0.3], [0, 0.4, 1], 0.3, 0.6), key(6.94, [0.6, 7, 6], [0.5, -0.8, 0.4], [0, 0.4, 1], 0.3, 0.6), key(7.16, [3, 8.4, 3], [0.8, 0.6, -0.3], [0, 0, -1], 0.3, 0.6), key(7.38, [0, 9.3, 2.2], [-0.9, 0.3, 0.3], [0, 1, 0], 0.3, 0.6), key(7.58, [-1, 5, 2.8], [-0.8, -0.5, 0], [0, 0.6, 1], 0.5), ...fallen(FLAT)],
  events: [[0.9, 'draw'], [1.5, 'knock'], [1.62, 'squirt'], [JAB - 0.06, 'swing'], [JAB, 'thud'], ...[2.6, 2.9, 3.2].map((t) => [t, 'gulp']), ...[3.7, 4.2, 4.7, 5.2].map((t) => [t, 'stretch']), [DART[0], 'swing'], [DART[1], 'pop'], [DART[1] + 0.01, 'puff'], [DART[1] + 0.05, 'deflate'], [FLAT, 'slam']],
});

// ── Alien: 더듬이로 신호를 보냄 → 비행접시가 내려와 빛으로 빨아들임 → 안에서 우당탕 → 뱉어 냄 → 비행접시는 날아가고 손을 흔듦
const BEAM = [2.15, 4], INSIDE = 3.85, SPIT = 5.9, UFO_Y = 10.2;
const UFO = film({
  die: SPIT, mood: [[0, 'focus'], [2.1, 'happy']], feels: [[0, 'scared'], [0.6, null], [1.7, 'scared']],
  things(c, t) {
    c.setHold(null);
    const S = stage(c, (g) => {
      const u = new THREE.Group(), steel = lit('#aeb9ca'), dark = lit('#5d6b84'); tube(1.5, 3.6, 0.8, steel, u, 0, 0.4, 0, 32); tube(3.6, 1.7, 0.8, steel, u, 0, -0.4, 0, 32); tube(3.68, 3.68, 0.16, dark, u, 0, 0, 0, 32); tube(1.5, 1.5, 0.1, basic('#a8ffb0'), u, 0, -0.82);
      const dome = mesh(new THREE.SphereGeometry(1.5, 24, 12, 0, 7, 0, HALF), new THREE.MeshLambertMaterial({ color: '#9fe8ff', transparent: true, opacity: 0.55, depthWrite: false }), u); dome.position.y = 0.75; ball(0.5, lit('#8fd66f'), u, 0, 1.2, 0); for (const s of [-1, 1]) ball(0.13, basic('#0b0d12'), u, s * 0.2, 1.3, -0.42);
      const lamps = Array.from({ length: 10 }, (_, i) => ball(0.2, basic('#ffd43b'), u, Math.sin((i / 10) * TAU) * 3.05, -0.3, Math.cos((i / 10) * TAU) * 3.05));
      const beam = mesh(new THREE.CylinderGeometry(1.4, 2.7, 1, 28, 1, true), new THREE.MeshBasicMaterial({ color: '#8dffa0', transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false }), g); beam.castShadow = false; g.add(u); return { u, lamps, beam };
    });
    const come = ramp(t, 0.95, 1.9), leave = clamp((t - 7) / 0.8) ** 2, shake = during(t, INSIDE + 0.2, 4.15, 5.5, 5.7), y = UFO_Y + 16 * (1 - come) + leave * 10;
    S.u.visible = t > 0.9 && leave < 1; S.u.position.set(Math.sin(t * 2) * 0.2 - leave * 34 + Math.sin(t * 43) * 0.3 * shake, y + Math.sin(t * 3) * 0.15 + Math.sin(t * 37) * 0.22 * shake, 3.5 + leave * 26); S.u.rotation.set(Math.sin(t * 31) * 0.14 * shake, t * 1.4, Math.sin(t * 27) * 0.16 * shake + leave * 0.5);
    S.lamps.forEach((m, i) => { m.material.color.set((Math.floor(t * (shake ? 16 : 7)) + i) % 3 ? '#ffd43b' : shake ? '#ff5d73' : '#6dff95'); });
    const on = during(t, BEAM[0] - 0.15, BEAM[0], BEAM[1], BEAM[1] + 0.15) + during(t, SPIT - 0.15, SPIT - 0.05, 6.25, 6.4), high = y - 0.85; S.beam.visible = on > 0.01; S.beam.scale.set(on, high, on); S.beam.position.set(S.u.position.x, high / 2, 3.5); S.beam.material.opacity = (0.3 + Math.sin(t * 30) * 0.06) * on;
  },
  victim(d, t) {
    const size = t < SPIT ? 1 - 0.75 * ramp(t, 3.2, INSIDE) : 0.25 + 0.75 * ramp(t, SPIT, SPIT + 0.25); d.body.scale.setScalar(size); d.body.visible = t < INSIDE || t > SPIT - 0.02;
    const up = during(t, 1.3, 1.6, BEAM[0], BEAM[0] + 0.1); pose(d.head, -0.7, 0, 0, up); pose(d.armR, -2.6, 0, 0.5, up);
    const float = during(t, BEAM[0], BEAM[0] + 0.3, INSIDE, INSIDE + 0.05); pose(d.armR, -0.3, 0, -1.7 + Math.sin(t * 15) * 0.5, float); pose(d.armL, -0.3, 0, 1.7 - Math.sin(t * 17) * 0.5, float); pose(d.legR, Math.sin(t * 13) * 0.7, 0, -0.3, float); pose(d.legL, -Math.sin(t * 13) * 0.7, 0, 0.3, float);
  },
  armR: [[0, 0, 0, -0.12], [0.35, -2.75, 0, 0.35], [0.95, -2.75, 0, 0.35], [1.3, -0.2, 0, -0.2], [1.7, -2.7, 0, -0.4], [2.1, -2.7, 0, -0.4], [2.25, -1.3, 0, 0], [3.8, -2.3, 0, 0], [4.2, -1.1, 0, 0.95], [5.5, -1.1, 0, 0.95], [5.75, -2.4, 0, -0.2], [SPIT, -0.9, 0, -0.2], [6.5, 0, 0, -0.2], [7, -2.9, 0, -0.4], ...[7.2, 7.4, 7.6, 7.8, 8, 8.2, 8.4].map((t, i) => [t, -2.9, 0, i % 2 ? -0.65 : -0.1]), [END, 0, 0, -0.12]],
  armL: [[0, 0, 0, 0.12], [0.35, -2.75, 0, -0.35], [0.95, -2.75, 0, -0.35], [1.3, 0, 0, 0.2], [4, 0, 0, 0.2], [4.2, -1.1, 0, -0.95], [5.5, -1.1, 0, -0.95], [5.8, 0, 0, 0.2], [END, 0, 0, 0.12]],
  body: [B(0), B(0.4, 0.1, 0, 0.15), B(0.95, 0.1, 0, 0.15), B(1.4, -0.1, 0, -0.45), B(2.1, -0.1, 0, -0.45, 0, 0.1), B(2.3, 0, 0, -0.1, 0.1, 0.1), B(3.8, -0.15, 0, -0.6, 0, 0.1), ...[4.3, 4.55, 4.8, 5.05, 5.3].map((t, i) => B(t, -0.05, 0, -0.35, 0, 0.1, 0, 0, i % 2 ? 0.25 : -0.25)), B(5.7, -0.12, 0, -0.6, 0, 0.12), B(SPIT + 0.1, 0.1, 0, -0.1, 0, 0.12), B(6.6, 0.05, 0, 0.25), B(7, -0.1, 0.1, -0.4, 0, 0.1), B(8.4, -0.1, 0.1, -0.4, 0, 0.1), B(8.9), B(END)],
  path: [key(0.25, ...STAND, 0), key(BEAM[0], ...STAND, 0), key(2.5, [0, 4.9, 3.5], [0.15, 1, 0], AWAY, 0), key(3, [0, 6.6, 3.5], [-0.25, 1, 0], [0.7, 0, -0.7], 0), key(3.5, [0, 8.9, 3.5], [0.2, 1, 0], [0.7, 0, 0.7], 0), key(INSIDE, [0, UFO_Y, 3.5], [0, 1, 0], AWAY, 0), key(SPIT - 0.03, [0, UFO_Y, 3.5], [0, 1, 0], AWAY, 0), key(SPIT + 0.18, [-0.3, 7.6, 3.3], [-0.5, -0.8, 0.2], [0, 0.2, 1], 0.3, 0.8), key(SPIT + 0.36, [-0.8, 4.4, 3], [-0.8, 0.6, 0], AWAY, 0.3, 0.8), ...fallen(SPIT + 0.52)],
  events: [[0.45, 'beep'], [0.6, 'beep'], [0.75, 'beep'], [1, 'hum'], [BEAM[0] - 0.1, 'beam'], [3, 'beam'], [INSIDE, 'gulp'], ...[4.2, 4.5, 4.85, 5.2].map((t, i) => [t, i % 2 ? 'rattle' : 'knock']), [4.7, 'knock'], [5.4, 'rattle'], [SPIT - 0.08, 'beam'], [SPIT, 'pop'], [SPIT + 0.52, 'slam'], [7, 'hum']].sort((a, b) => a[0] - b[0]),
});

export const FILMS5 = { howl: HOWL, balloon: BALLOON, ufo: UFO };
