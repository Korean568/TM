// 캐릭터별 킬 모션 2: MP(목을 벰), ROK Batter(홈런), Gamester와 You(주먹 연타), c00lkidd(목을 꺾고 c00lgui로 태움)
// 적는 법은 films.js와 같음. fly: [날기 시작, 땅에 닿음] — 서버가 정한 거리(avatar.js의 far)만큼 그사이에 앞으로 더 날아감. die: 당하는 사람이 죽은 표정이 되는 때, mood: 죽이는 사람의 표정
import * as THREE from 'three';
import { AWAY, B, END, STAND, KNEES, basic, film, jolt, kneelDown, lit, mesh } from './filmkit.js';
import { at, clamp, during, fallen, key, pose, ramp, stage } from './film.js';
import { makeProp } from './props.js';

// ── MP (사용자 설명: 카타나로 목을 벤 후 카타나가 사라짐): 칼을 뽑아 겨눔 → 자세를 낮춤 → 한 번에 벰 → 잠깐 멈춤 → 머리가 떨어지고 몸이 무너짐 → 칼이 빛으로 흩어짐 → 경례
const CUT = 2.72, DROP = 4.05, FADE = 7.5, SALUTE = [-2.62, 0, 0.62], HIP = [-0.75, 0, 0.8];
const BEHEAD = film({
  die: CUT, tear: { head: DROP, toss: DROP, body: Infinity, up: 1.5 }, mood: [[0, 'focus'], [2.3, 'angry'], [5.8, 'focus']],
  things(c, t) {
    c.setHold(t > 0.42 && t < FADE + 0.4 ? 'katana' : null);
    if (!c.prop) return;
    c.prop.scale.setScalar(Math.max(0.01, 1 - ramp(t, FADE, FADE + 0.38)));
    if (t < 0.9) c.prop.scale.z = 0.1 + 0.9 * ramp(t, 0.42, 0.72); // 칼집에서 나옴
  },
  victim(d, t) {
    const beg = during(t, 0.5, 0.9, CUT - 0.05, CUT + 0.5), shiver = Math.sin(t * 26) * 0.05;
    pose(d.armR, -2.35 + shiver, 0, -0.35, beg); pose(d.armL, -2.35 - shiver, 0, 0.35, beg); pose(d.head, -0.1, shiver, 0, beg);
    kneelDown(d, during(t, DROP + 0.2, DROP + 0.6, 5.3, 5.5));
  },
  tilt: [[0, 0.2], [0.8, 0.9], [1.3, 0.95], [2.2, 1], [3.9, 1], [4.7, 0.7], [5.6, 1], [5.9, 1], [6.5, 0], [FADE + 0.5, 0]],
  armR: [[0, 0, 0, -0.12], [0.35, ...HIP], [0.45, ...HIP], [0.85, -1.5, 0, -0.5], [1.3, -1.5, 0, 0.05], [1.75, -1.5, 0, 0.05], [2.25, -1.95, 0, -1.3], [CUT - 0.1, -1.95, 0, -1.38], [CUT, -1.95, 0, 0.1], [CUT + 0.1, -1.9, 0, 1.2], [3.95, -1.9, 0, 1.2], [4.7, -0.5, 0, -0.3], [5.5, -0.9, 0, 0.5], [5.68, -0.75, 0, -1.1], [6, -0.75, 0, -1], [6.5, -1.5, 0, 0.35], [FADE + 0.4, -1.5, 0, 0.35], [8.15, 0, 0, -0.12], [8.45, ...SALUTE], [9.05, ...SALUTE], [END, 0, 0, -0.12]],
  armL: [[0, 0, 0, 0.12], [0.35, -0.35, 0, -0.35], [0.85, -0.2, 0, 0.3], [2.25, -1.3, 0, -0.75], [CUT - 0.1, -1.3, 0, -0.8], [CUT + 0.1, 0.3, 0, 0.9], [3.95, 0.3, 0, 0.85], [4.7, 0, 0, 0.14], [END, 0, 0, 0.12]],
  body: [B(0), B(0.4, 0.15, 0.35, 0, 0, 0.14), B(0.85, 0, -0.2, 0, 0, 0.14), B(1.75, 0, -0.1, 0, 0, 0.14), B(2.25, 0.3, -0.9, -0.15, -0.2, 0.3), B(CUT - 0.1, 0.34, -0.98, -0.15, -0.2, 0.32), B(CUT, 0.28, 0, 0, 0.7, 0.34), B(CUT + 0.1, 0.25, 0.9, 0, 0.9, 0.34), B(3.95, 0.25, 0.9, 0, 0.9, 0.34), B(4.7, 0, 0, 0.1, 0.2, 0.1), B(5.5, 0, 0.3, 0.1, 0.1, 0.12), B(5.68, 0, -0.35, 0.1, 0.1, 0.12), B(6.5, 0, 0, -0.1), B(FADE + 0.4, 0, 0, -0.05), B(8.2), B(END)],
  path: [key(0.25, ...STAND, 0), key(0.9, [0, 4, 3.9], [0, 1, 0.08], AWAY, 0), key(CUT, [0, 4, 3.9], [0, 1, 0.08], AWAY, 0), key(CUT + 0.08, [0.06, 4, 3.92], [0.03, 1, 0.06], AWAY, 0), key(3.9, [0.06, 4, 3.92], [0.03, 1, 0.04], AWAY, 0.3), key(DROP + 0.15, [0, 4, 3.9], [0, 1, 0], AWAY, 0.5), key(4.75, KNEES[0], KNEES[1], AWAY, 0.8), key(5.1, KNEES[0], [-0.1, 1, 0.05], AWAY, 0.9), ...fallen(5.6)],
  events: [[0.46, 'draw'], [1.28, 'beep'], [CUT - 0.06, 'swing'], [CUT, 'slice'], [DROP, 'pop'], [DROP + 0.62, 'knock'], [4.72, 'slam'], [5.6, 'slam'], [5.62, 'swing'], [FADE + 0.1, 'vanish']],
});

// ── ROK Batter (사용자 설명: 야구 배트로 멀리 날리고 배트를 던짐): 배를 치고 옆구리를 침 → 배트로 땅을 두드림 → 저 멀리를 가리킴 → 홈런 → 배트를 던짐 → 두 팔을 듦
const BLOWS = [0.95, 1.75], TAPS = [2.55, 2.85], HOMER = 5.8, TOSS = 7.15;
const HOMERUN = film({
  die: HOMER, fly: [HOMER, 7.1], mood: [[0, 'angry'], [2.3, 'focus'], [HOMER - 0.2, 'angry'], [6.3, 'happy']],
  things(c, t) {
    const S = stage(c, (g) => { const b = makeProp.metalbat(); b.visible = false; g.add(b); return { b }; });
    c.setHold(t < TOSS ? 'metalbat' : null);
    S.b.visible = t >= TOSS;
    if (t < TOSS) return;
    const u = clamp((t - TOSS) / 0.9), v = clamp((t - TOSS - 0.9) / 0.5); // 빙글빙글 날아가서 바닥에 구름
    S.b.position.set(-1.8 - 3.4 * u - 0.8 * v, 4.6 * (1 - u) + 0.28 * u + 9 * u * (1 - u) + Math.sin(v * Math.PI) * 0.3, 1.2 + 0.6 * u);
    S.b.rotation.set(u < 1 ? -u * Math.PI * 6 : 0, 0.9 + u * 2 + v * 0.5, 0);
  },
  victim(d, t) {
    const belly = during(t, BLOWS[0], BLOWS[0] + 0.1, 1.6, 1.74); pose(d.waist, 0.75, 0, 0, belly); pose(d.armR, -0.9, 0, 0.75, belly); pose(d.armL, -0.9, 0, -0.75, belly);
    const side = jolt(t, [BLOWS[1]], 0.5); pose(d.waist, 0, 0, 0.5, side);
    const dizzy = during(t, 2.1, 2.5, HOMER - 0.06, HOMER); pose(d.head, 0.2, Math.sin(t * 4) * 0.35, Math.cos(t * 4) * 0.3, dizzy); pose(d.waist, 0.18 + Math.sin(t * 4) * 0.08, 0, Math.cos(t * 4) * 0.08, dizzy);
  },
  tilt: [[0, 0.1], [0.6, 1], [2, 1], [2.4, 0.35], [2.55, 0.45], [2.7, 0.3], [2.85, 0.45], [3.1, 0.7], [3.4, 1], [4.3, 1], [4.75, 0.15], [5.5, 0.1], [5.68, 0.8], [6.1, 1], [6.5, 0.5], [TOSS, 0.1]],
  armR: [[0, -0.6, 0, -0.2], [0.6, -1.25, 0, -1.15], [0.82, -1.25, 0, -1.2], [BLOWS[0], -1.2, 0, 0.3], [1.1, -1.2, 0, 1], [1.45, -1.3, 0, 1.1], [BLOWS[1], -1.3, 0, -0.1], [1.9, -1.3, 0, -0.9], [2.4, -0.55, 0, 0.1], [TAPS[0], -0.45, 0, 0.1], [2.7, -0.6, 0, 0.1], [TAPS[1], -0.45, 0, 0.1], [3.4, -2, 0, -0.1], [4.3, -2, 0, -0.1], [4.75, -1.7, 0, -1.15], [5.05, -1.85, 0, -1.1], [5.3, -1.65, 0, -1.2], [5.66, -1.75, 0, -1.3], [HOMER, -1.5, 0, 0.3], [6, -1.9, 0, 1.15], [6.45, -2, 0, 1.1], [6.95, -1.3, 0, -0.2], [TOSS, -2.3, 0, -0.9], [7.4, -2.5, 0, -1], [7.9, -2.9, 0, -0.5], [8.9, -2.9, 0, -0.5], [END, 0, 0, -0.12]],
  armL: [[0, -0.1, 0, 0.12], [0.6, -1.25, 0, -0.95], [0.82, -1.25, 0, -1], [BLOWS[0], -1.2, 0, -0.35], [1.1, -1.15, 0, 0.45], [1.45, -1.25, 0, 0.5], [BLOWS[1], -1.25, 0, -0.5], [1.9, -1.25, 0, -1], [2.4, 0, 0, 0.2], [4.3, 0.1, 0, 0.4], [4.75, -1.6, 0, -0.95], [5.66, -1.6, 0, -1.05], [HOMER, -1.5, 0, -0.3], [6, -1.5, 0, 0.6], [6.45, -0.6, 0, 0.5], [7.4, 0, 0, 0.2], [7.9, -2.9, 0, 0.5], [8.9, -2.9, 0, 0.5], [END, 0, 0, 0.12]],
  body: [B(0), B(0.82, 0.1, -0.75, 0, 0, 0.24), B(BLOWS[0], 0.15, 0.1, 0, 0.3, 0.26), B(1.1, 0.15, 0.7, 0, 0.4, 0.26), B(1.45, 0.1, 0.8, 0, 0.3, 0.26), B(1.9, 0.1, -0.7, 0, 0.3, 0.26), B(2.4, 0.3, 0, 0.1, 0, 0.16), B(2.9, 0.3, 0, 0.1, 0, 0.16), B(3.4, -0.1, -0.1, -0.35, 0, 0.12), B(4.3, -0.1, -0.1, -0.35, 0, 0.12), B(4.75, 0.12, -0.8, 0, -0.2, 0.26), B(5.3, 0.14, -0.85, 0, -0.2, 0.28), B(5.66, 0.1, -1, 0, -0.25, 0.28, 0, 0, 0, 0.35), B(HOMER, 0.1, 0.1, 0, 0.4, 0.3), B(6, 0, 1, -0.2, 0.5, 0.28), B(6.45, -0.05, 0.9, -0.35, 0.4, 0.24), B(6.95, 0, 0.2, -0.3, 0.1, 0.12), B(7.4, -0.05, -0.3, -0.2, 0, 0.12), B(7.9, -0.12, 0, -0.2, 0, 0.14), ...[8.1, 8.3, 8.5, 8.7].map((t, i) => B(t, -0.12, i % 2 ? 0.25 : -0.25, -0.2, 0, 0.16)), B(9), B(END)],
  path: [key(0.25, ...STAND, 0), key(BLOWS[0] - 0.02, ...STAND, 0), key(1.08, [0.1, 3.9, 3.9], [0, 1, 0.05], AWAY, 0.2), key(BLOWS[1] - 0.02, [0, 3.95, 3.7], [0, 1, 0], AWAY, 0.1), key(1.9, [-0.45, 3.9, 3.8], [-0.2, 1, 0], AWAY, 0.2), key(2.4, ...STAND, 0.2), key(3.2, [0.15, 4, 3.5], [0.05, 1, 0.05], AWAY, 0.2), key(4, [-0.15, 4, 3.5], [-0.05, 1, 0], AWAY, 0.2), key(4.9, [0.15, 4, 3.5], [0.05, 1, 0.05], AWAY, 0.2), key(HOMER, ...STAND, 0.2),
    key(6.02, [0.5, 5.4, 4.2], [0.4, 0.5, 0.75], [0, 0.7, -0.5], 0.6, 0.6), key(6.3, [0.6, 7.4, 4], [0.2, -0.9, 0.3], [0, 0.3, 1], 0.5, 0.9), key(6.58, [0.2, 7.2, 3.6], [-0.3, 0.2, -0.9], [0, 1, 0.3], 0.5, 0.9), key(6.84, [-0.6, 4.6, 3.2], [-0.6, -0.7, 0.3], [0, 0.3, 1], 0.5, 0.9), ...fallen(7.1)],
  events: [[0.86, 'swing'], [BLOWS[0], 'clang'], [1.66, 'swing'], [BLOWS[1], 'clang'], ...TAPS.map((t) => [t, 'knock']), [3.3, 'swing'], [5.7, 'swing'], [HOMER, 'clang'], [HOMER + 0.01, 'hit'], [7.1, 'slam'], [TOSS, 'swing'], [TOSS + 0.9, 'knock'], [TOSS + 1.3, 'knock']],
});

// ── Gamester와 You: 주먹을 번갈아 침 → 비틀거리는 동안 동전을 튕겨 봄 (You는 마디를 꺾음) → 어퍼컷 → 동전을 튕겨 던져 줌 (You는 손을 텀)
const JABS = [0.5, 0.9, 1.3], BODY = 1.85, HOOKS = [2.65, 3.1], FLIP = [3.9, 5.25], UPPER = 6.25, GIFT = [8.05, 8.75];
const swingR = (s, z = 0.35, x = -1.5) => [[s - 0.22, 0.95, 0, -0.5], [s - 0.1, 0.95, 0, -0.5], [s, x, 0, z], [s + 0.12, x, 0, z]], swingL = (s, z = -0.35, x = -1.5) => [[s - 0.22, 0.95, 0, 0.5], [s - 0.1, 0.95, 0, 0.5], [s, x, 0, z], [s + 0.12, x, 0, z]];
const turn = (s, side, bend = 0.15) => [B(s - 0.12, 0.05, side * -0.5, 0, 0.1, 0.2), B(s, bend, side * 0.5, 0, 0.45, 0.22), B(s + 0.12, bend, side * 0.45, 0, 0.45, 0.22)];
const guard = (s) => [-1.9, 0, s * -0.45];
const combo = (coin) => film({
  die: UPPER, mood: coin ? [[0, 'angry'], [3.5, 'happy'], [5.7, 'angry'], [6.9, 'happy']] : [[0, 'angry'], [7, 'happy']],
  things(c, t) {
    c.setHold(null);
    if (!coin) return;
    const S = stage(c, (g) => { const m = mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.07, 18), new THREE.MeshLambertMaterial({ color: '#f2c230', emissive: '#6b4a00' }), g); return { m }; });
    S.m.visible = (t > FLIP[0] - 0.5 && t < FLIP[1] + 0.45) || t > GIFT[0] - 0.4;
    if (!S.m.visible) return;
    c.root.updateMatrixWorld(true);
    const hand = S.g.worldToLocal(c.armR.localToWorld(new THREE.Vector3(0, -2.05, 0.3)));
    hand.y += 0.3;
    if (t < 6) { const u = clamp((t - FLIP[0]) / (FLIP[1] - FLIP[0])); S.m.position.copy(hand); S.m.position.y += 14 * u * (1 - u); S.m.rotation.set(u * Math.PI * 13, 0, 0); return; }
    const u = clamp((t - GIFT[0]) / (GIFT[1] - GIFT[0]));
    S.m.position.copy(hand).lerp(new THREE.Vector3(0.2, 1.12, 2.8), u); S.m.position.y += 7 * u * (1 - u); S.m.rotation.set(u * Math.PI * 8, 0, 0); // 쓰러진 사람의 몸 위로
  },
  victim(d, t) {
    JABS.forEach((s, i) => { const k = jolt(t, [s], 0.35); pose(d.head, -0.45, (i % 2 ? 1 : -1) * 0.4, 0, k); });
    const belly = during(t, BODY, BODY + 0.1, 2.5, 2.64); pose(d.waist, 0.8, 0, 0, belly); pose(d.armR, -0.9, 0, 0.75, belly); pose(d.armL, -0.9, 0, -0.75, belly);
    HOOKS.forEach((s, i) => { const k = jolt(t, [s], 0.4), side = i ? 1 : -1; pose(d.head, 0, side * 0.7, side * 0.4, k); });
    const dizzy = during(t, 3.4, 3.8, UPPER - 0.05, UPPER); pose(d.head, 0.2, Math.sin(t * 4) * 0.35, Math.cos(t * 4) * 0.3, dizzy); pose(d.waist, 0.15, 0, Math.cos(t * 4) * 0.1, dizzy);
    pose(d.head, -0.7, 0, 0, jolt(t, [UPPER], 0.5));
  },
  armR: [[0, ...guard(1)], ...swingR(JABS[0]), [0.75, ...guard(1)], ...swingR(JABS[2]), [1.55, ...guard(1)], [1.65, 0.9, 0, -0.4], [1.75, 0.9, 0, -0.4], [BODY, -1.1, 0, 0.35], [2.05, -1.1, 0, 0.35], [2.4, ...guard(1)], ...swingR(HOOKS[1], 1.05), [3.45, 0, 0, -0.12],
    ...(coin ? [[3.75, -1.2, 0, 0.1], [FLIP[0], -1.15, 0, 0.1], [FLIP[0] + 0.07, -1.55, 0, 0.1], [4.2, -1.2, 0, 0.1], [FLIP[1] - 0.05, -1.2, 0, 0.1], [FLIP[1] + 0.05, -1.05, 0, 0.1], [5.6, -1.2, 0, 0.1]] : [[3.8, -1.4, 0, 0.62], [4.3, -1.4, 0, 0.62], [4.4, -1.52, 0, 0.7], [4.7, -1.4, 0, 0.62], [4.8, -1.52, 0, 0.7], [5.1, -1.4, 0, 0.62], [5.6, 0, 0, -0.3]]),
    [5.95, 0.9, 0, -0.35], [UPPER - 0.1, 0.9, 0, -0.35], [UPPER, -1.7, 0, 0.3], [UPPER + 0.12, -2.9, 0, 0.1], [6.75, -2.9, 0, 0.1], [7.1, -0.2, 0, -0.15],
    ...(coin ? [[7.6, -1.15, 0, 0.1], [GIFT[0] - 0.02, -1.1, 0, 0.1], [GIFT[0] + 0.06, -1.6, 0, 0.05], [8.5, -1.3, 0, 0.1], [9, 0, 0, -0.12]] : [[7.5, -1.3, 0, 0.62], [7.7, -1.5, 0, 0.55], [7.85, -1.2, 0, 0.62], [8, -1.5, 0, 0.55], [8.15, -1.2, 0, 0.62], [8.5, 0, 0, -0.12]]), [END, 0, 0, -0.12]],
  armL: [[0, ...guard(-1)], [0.5, ...guard(-1)], ...swingL(JABS[1]), [1.2, ...guard(-1)], [2.3, ...guard(-1)], ...swingL(HOOKS[0], -1.05), [2.95, ...guard(-1)], [3.3, ...guard(-1)], [3.6, 0, 0, 0.14],
    ...(coin ? [[5.6, 0, 0, 0.14]] : [[3.8, -1.4, 0, -0.62], [4.3, -1.4, 0, -0.62], [4.4, -1.52, 0, -0.7], [4.7, -1.4, 0, -0.62], [4.8, -1.52, 0, -0.7], [5.1, -1.4, 0, -0.62], [5.6, 0, 0, 0.3]]),
    [5.95, ...guard(-1)], [UPPER - 0.05, ...guard(-1)], [UPPER + 0.1, 0.4, 0, 0.5], [7.1, 0, 0, 0.15],
    ...(coin ? [[7.35, -1.9, 0, -0.62], [7.5, -1.8, 0, -0.66], [7.65, -1.9, 0, -0.62], [7.95, 0, 0, 0.12]] : [[7.5, -1.3, 0, -0.62], [7.7, -1.2, 0, -0.55], [7.85, -1.5, 0, -0.62], [8, -1.2, 0, -0.55], [8.15, -1.5, 0, -0.62], [8.5, 0, 0, 0.12]]), [END, 0, 0, 0.12]], // Gamester는 넥타이를 고쳐 맴
  body: [B(0, 0.1, 0, 0.05, 0, 0.16), ...turn(JABS[0], 1), ...turn(JABS[1], -1), ...turn(JABS[2], 1), B(1.72, 0.25, -0.6, 0, 0.2, 0.24), B(BODY, 0.35, 0.5, 0, 0.6, 0.26), B(2.05, 0.35, 0.45, 0, 0.6, 0.26), ...turn(HOOKS[0], -1.4), ...turn(HOOKS[1], 1.4), B(3.6, 0, 0, 0, 0, 0.1),
    ...(coin ? [B(4.1, 0, 0, -0.35), B(4.55, 0, 0, -0.6), B(FLIP[1], 0, 0, 0.1), B(5.6, 0.05, 0, 0.3)] : [B(4.4, 0.05, 0.1, 0.2, 0, 0.1, 0, 0, 0.2), B(4.8, 0.05, -0.1, 0.2, 0, 0.1, 0, 0, -0.2), B(5.4)]),
    B(6, 0.5, -0.5, -0.3, 0.3, 0.3), B(UPPER - 0.1, 0.5, -0.55, -0.3, 0.3, 0.3), B(UPPER + 0.1, -0.15, 0.5, -0.3, 0.6, 0.2), B(6.75, -0.12, 0.4, -0.25, 0.5, 0.18), B(7.1), B(7.35, 0, 0, -0.15, 0, 0.05, 0, 0, 0.12), B(7.65, 0, 0, -0.15, 0, 0.05, 0, 0, -0.12), B(8.1, 0, 0, 0.25), B(8.9, 0, 0, 0.3), B(END)],
  path: [key(0.25, ...STAND, 0), ...JABS.flatMap((s, i) => [key(s - 0.01, [0, 4, 3.3 + i * 0.1], [0, 1, 0], AWAY, 0.1), key(s + 0.1, [0, 3.95, 3.55 + i * 0.1], [0, 1, 0.15], AWAY, 0.2)]), key(BODY - 0.01, [0, 4, 3.4], [0, 1, 0], AWAY, 0.1), key(BODY + 0.12, [0, 3.95, 3.7], [0, 1, 0.05], AWAY, 0.2), key(HOOKS[0] - 0.01, ...STAND, 0.1), key(HOOKS[0] + 0.12, [-0.3, 3.95, 3.5], [-0.15, 1, 0], AWAY, 0.2), key(HOOKS[1] - 0.01, ...STAND, 0.1), key(HOOKS[1] + 0.12, [0.35, 3.95, 3.5], [0.18, 1, 0], AWAY, 0.2),
    key(3.9, [0.2, 4, 3.5], [0.07, 1, 0], AWAY, 0.2), key(4.6, [-0.2, 4, 3.5], [-0.07, 1, 0.04], AWAY, 0.2), key(5.3, [0.2, 4, 3.5], [0.07, 1, 0], AWAY, 0.2), key(UPPER, ...STAND, 0.2), key(6.45, [0, 6.2, 3.8], [0, 0.85, 0.5], [0, 0.5, -0.85], 0.7), key(6.68, [-0.5, 6.4, 3.9], [-0.5, 0.2, 0.85], [0, 1, -0.2], 0.6), ...fallen(7.05)],
  events: [...JABS.flatMap((s) => [[s - 0.08, 'swing'], [s, 'thud']]), [BODY, 'hit'], ...HOOKS.flatMap((s) => [[s - 0.08, 'swing'], [s, 'thud']]), ...(coin ? [[FLIP[0] + 0.02, 'coin'], [FLIP[1], 'beep']] : [[4.4, 'snap'], [4.8, 'snap']]), [UPPER - 0.08, 'swing'], [UPPER, 'bonk'], [UPPER + 0.01, 'hit'], [7.05, 'slam'], ...(coin ? [[GIFT[0] + 0.02, 'coin'], [GIFT[1], 'beep']] : [[7.7, 'swing'], [8, 'swing']])],
});

// ── c00lkidd (사용자 설명: 목을 잡은 후 꺾고, 시체를 던진 후, 옆에 떠 있는 c00lgui로 불태움)
const SNAP = 4.2, THROW = 5.15, LAND = 5.85, CLICK = 6.75, CHOKE = [[1, 5.4, 2.4], [0, 1, 0.1], AWAY];
let gui;
function panel() {
  if (gui) return gui;
  const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 320; c.height = 384;
  const frame = (x, y, w, h, fill = '#0a0a0a', line = 4) => { g.fillStyle = fill; g.fillRect(x, y, w, h); g.strokeStyle = '#ff1a1a'; g.lineWidth = line; g.strokeRect(x, y, w, h); };
  frame(3, 3, 314, 378, '#0a0a0a', 6); frame(3, 3, 314, 56);
  g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '30px "Comic Sans MS", "Comic Neue", sans-serif'; g.fillText('c00lgui', 160, 33);
  g.font = '21px "Comic Sans MS", "Comic Neue", sans-serif';
  ['fly', 'speed', 'music', 'sky', 'hint', 'spin'].forEach((s, i) => { const x = 18 + (i % 2) * 146, y = 74 + Math.floor(i / 2) * 60; frame(x, y, 138, 48, '#160303', 3); g.fillStyle = '#ffffff'; g.fillText(s, x + 69, y + 26); });
  frame(18, 262, 284, 100, '#5c0606', 5); g.fillStyle = '#ffffff'; g.font = '46px "Comic Sans MS", "Comic Neue", sans-serif'; g.fillText('BURN', 160, 314);
  gui = new THREE.CanvasTexture(c); gui.colorSpace = THREE.SRGBColorSpace;
  return gui;
}
// 몸 전체가 그을림. 시체에도 남음
const SOOT = new THREE.Color('#1d1614');
function scorch(d, k) {
  d.sooty ??= (() => { const all = []; d.body.traverse((m) => { if (m.isMesh && m.material?.color) { m.material = m.material.clone(); all.push([m.material, m.material.color.clone()]); } }); return all; })();
  for (const [m, was] of d.sooty) m.color.lerpColors(was, SOOT, k * 0.88);
}
const FLAMES = Array.from({ length: 11 }, (_, i) => [1 - i * 0.48, (i % 3) * 0.55 - 0.55, 0.8 + ((i * 7) % 5) * 0.16, i * 1.7]); // [몸을 따라 놓인 자리, 옆, 크기, 박자]
const COOL = film({
  grip: [[0.62, 0], [0.85, 1], [THROW, 1], [THROW + 0.06, 0]], fly: [THROW, LAND], die: SNAP, mark: (d) => scorch(d, 1), mood: [[0, null], [1.7, 'happy'], [3.3, null], [SNAP, 'happy']], // 사이코라서 처음부터 끝까지 웃음 (null = 원래 웃는 얼굴)
  things(c, t) {
    c.setHold(null);
    const S = stage(c, (g) => {
      const p = new THREE.Group(), front = mesh(new THREE.PlaneGeometry(2.3, 2.76), new THREE.MeshBasicMaterial({ map: panel(), transparent: true }), p), back = mesh(front.geometry, front.material, p), glow = mesh(new THREE.PlaneGeometry(2.04, 0.72), basic('#ff5a3c', 0.55), p);
      back.rotation.y = Math.PI; back.position.z = -0.03; glow.position.set(0, -0.86, 0.03); p.rotation.y = -2.25; g.add(p); // 왼쪽 옆에 떠서 c00lkidd를 봄
      const fire = FLAMES.map(([x, z, s], i) => { const f = mesh(new THREE.ConeGeometry(0.42 * s, 1.7 * s, 7), basic(i % 3 === 0 ? '#ffd43b' : i % 3 === 1 ? '#ff8a2a' : '#ff4a1f', 0.85), g); f.castShadow = false; return f; });
      return { p, front, glow, fire };
    });
    const open = ramp(t, 0.1, 0.45), shut = ramp(t, 8.75, 9.1);
    S.p.scale.setScalar(Math.max(0.01, open * (1 - shut))); S.p.position.set(3.5, 4.25 + Math.sin(t * 2.4) * 0.1, 1.45); S.glow.visible = t > CLICK && t < CLICK + 0.45;
    const burn = during(t, CLICK + 0.05, CLICK + 0.4, 8.6, 9.2);
    S.fire.forEach((f, i) => {
      const [x, z, s, beat] = FLAMES[i], k = burn * (0.75 + Math.sin(t * 13 + beat * 3) * 0.25);
      f.visible = burn > 0.02; f.scale.set(Math.max(0.01, k), Math.max(0.01, k * (1 + Math.sin(t * 17 + beat) * 0.2)), Math.max(0.01, k));
      f.position.set(x + Math.sin(t * 9 + beat) * 0.07, 0.75 + 0.85 * s * k, 2.8 + (c.far - 2.8) + z); f.rotation.z = Math.sin(t * 8 + beat) * 0.14;
    });
  },
  victim(d, t) {
    const k = during(t, 0.7, 0.95, SNAP - 0.05, SNAP + 0.1), tug = Math.sin(t * 19) * 0.1;
    pose(d.armR, -2.3 + tug, 0, 0.8, k); pose(d.armL, -2.3 - tug, 0, -0.8, k); pose(d.head, -0.25 + tug, tug, 0, k);
    const neck = ramp(t, SNAP - 0.04, SNAP + 0.06); pose(d.head, 0.15, 1.15, 0.75, neck); // 목이 꺾임
    if (t > CLICK) scorch(d, ramp(t, CLICK + 0.2, 8.4));
  },
  armR: [[0, 0, 0, -0.12], [0.6, 0.4, 0, -0.3], [1.5, 0, 0, -0.2], [3.3, 0, 0, -0.2], [3.75, -2.5, 0, 0.75], [SNAP - 0.08, -2.5, 0, 0.7], [SNAP, -2.45, 0, 1.35], [4.5, -2.4, 0, 1.3], [4.75, -0.3, 0, -0.3], [THROW, 0.4, 0, -0.6], [5.6, 0, 0, -0.15], [7.2, 0, 0, -0.15], [7.5, -0.35, 0, -0.75], [9, -0.35, 0, -0.75], [END, 0, 0, -0.12]],
  armL: [[0, 0, 0, 0.12], [0.3, 0.7, 0, 0.3], [0.45, 0.7, 0, 0.3], [0.62, -1.5, 0, -0.1], [0.9, -1.5, 0, -0.1], [1.6, -2, 0, -0.25], [4.55, -2, 0, -0.25], [4.85, -3.1, 0, 0.1], [5, -3.1, 0, 0.1], [THROW, -1.6, 0, 0], [THROW + 0.15, -0.9, 0, 0], [5.6, 0, 0, 0.15], [6.05, 0, 0, 0.15], [6.35, 0.5, 0, 0.9], [CLICK - 0.12, 0.5, 0, 0.9], [CLICK, -1.4, 0, 0.95], [7.1, -1.38, 0, 0.95], [7.5, -0.35, 0, 0.75], [9, -0.35, 0, 0.75], [END, 0, 0, 0.12]],
  body: [B(0), B(0.42, 0.05, 0.5, 0, 0.1, 0.16), B(0.62, 0.18, -0.4, 0, 0.7, 0.2), B(0.95, 0.12, -0.2, 0, 0.6, 0.18), B(1.6, -0.08, -0.1, -0.12, 0.2, 0.18), ...[2, 2.25, 2.5, 2.75].map((t, i) => B(t, -0.08, -0.1, -0.12, 0.2, 0.18, 0, 0, i % 2 ? 0.22 : -0.22)), B(3.3, -0.08, -0.1, -0.12, 0.2, 0.18), B(SNAP - 0.08, -0.05, -0.3, -0.1, 0.2, 0.2), B(SNAP + 0.02, 0, 0.25, -0.1, 0.2, 0.2), B(4.5, 0, 0.2, -0.1, 0.2, 0.2), B(4.9, -0.3, 0.35, -0.15, -0.1, 0.24), B(THROW, 0.3, -0.35, 0, 0.7, 0.24), B(5.4, 0.25, -0.3, 0.05, 0.6, 0.2), B(5.9, 0, 0, 0, 0, 0.08), B(6.35, 0, 0.35, 0, 0, 0.12, 0.7), B(CLICK, 0.05, 0.25, 0, 0, 0.14, 0.8), B(7.1, 0.05, 0.25, 0, 0, 0.14, 0.7), B(7.5, -0.1, 0, -0.3, 0, 0.16), ...[7.7, 7.9, 8.1, 8.3, 8.5].map((t, i) => B(t, i % 2 ? -0.14 : -0.02, 0, -0.3, 0, 0.16)), B(8.9), B(END)],
  path: [key(0.25, ...STAND, 0), key(0.62, [0.5, 4, 3.1], [0, 1, 0], AWAY, 0.1), key(0.95, [0.8, 4, 2.9], [0, 1, 0], AWAY, 0.3, 0.5), key(1.6, ...CHOKE, 0.5, 0.9), key(2.4, CHOKE[0], [0.1, 1, 0.1], AWAY, 0.5, 1), key(3.2, CHOKE[0], [-0.1, 1, 0.1], AWAY, 0.5, 1), key(SNAP - 0.05, ...CHOKE, 0.6, 0.5), key(SNAP + 0.08, CHOKE[0], [0.1, 1, 0.1], AWAY, 1), key(4.55, ...CHOKE, 1), key(THROW, [1, 5.6, 2.3], [-0.3, 0.9, -0.2], AWAY, 1), key(5.45, [0, 5, 3], [-0.7, 0.5, 0.5], [0, 0.6, -0.6], 0.9), ...fallen(LAND)],
  events: [[0.5, 'swing'], [0.66, 'grab'], [1.6, 'gasp'], [2.3, 'gasp'], [3, 'gasp'], [SNAP, 'snap'], [SNAP + 0.01, 'thud'], [THROW - 0.04, 'swing'], [LAND, 'slam'], [6.3, 'beep'], [CLICK, 'press'], [CLICK + 0.08, 'fire'], [7.5, 'fire']],
});

export const FILMS2 = { behead: BEHEAD, homerun: HOMERUN, coin: combo(true), combo: combo(false), cool: COOL };
