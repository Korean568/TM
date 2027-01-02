// 스킨 전용 킬 모션 2: Scarecrow(까마귀 떼), Santa(선물 상자), Crimson(그림자 분신), Gold King(황금으로 만듦), Away(강속구)
// 적는 법은 films.js, films2.js와 같음. feels: 당하는 사람의 표정 [시간, 표정] (없으면 겁먹음)
import * as THREE from 'three';
import { AWAY, B, END, STAND, basic, film, jolt, lit, mesh } from './filmkit.js';
import { clamp, during, fallen, key, pose, ramp, stage } from './film.js';
import { walk } from './films3.js';

const TAU = Math.PI * 2, HALF = Math.PI / 2;
const box = (w, h, d, mat, parent, x = 0, y = 0, z = 0) => { const m = mesh(new THREE.BoxGeometry(w, h, d), mat, parent); m.position.set(x, y, z); return m; };
const ball = (r, mat, parent) => mesh(new THREE.SphereGeometry(r, 18, 14), mat, parent);

// ── Scarecrow: 밭에 선 허수아비인 척함 → 가까이 와서 들여다보면 고개를 홱 돌림 → 까마귀 떼가 몰려와 쫌 → 하늘로 들어 올렸다가 떨어뜨림 → 한 마리가 팔에 앉음
const TURNED = 2.15, COME = 2.55, LIFT = 4.5, LETGO = 6.35, PERCH = 7.9;
function crow(g) {
  const b = new THREE.Group(), black = lit('#17181f'), wing = (s) => { const w = new THREE.Group(); box(0.95, 0.06, 0.5, black, w, s * 0.5); box(0.5, 0.05, 0.3, black, w, s * 1.1, 0, -0.08); w.position.set(s * 0.14, 0.08, 0); b.add(w); return w; };
  box(0.36, 0.34, 0.8, black, b); box(0.3, 0.3, 0.32, black, b, 0, 0.2, 0.46); box(0.1, 0.1, 0.26, lit('#f2a72e'), b, 0, 0.16, 0.72); box(0.28, 0.06, 0.4, black, b, 0, 0.03, -0.55);
  for (const s of [-1, 1]) box(0.03, 0.08, 0.08, basic('#ff3b30'), b, s * 0.16, 0.26, 0.52);
  g.add(b); return { b, L: wing(1), R: wing(-1) };
}
const CROWS = film({
  die: LETGO + 0.5, mood: [[0, null], [TURNED, 'happy']], feels: [[0, 'scared'], [0.9, null], [TURNED, 'scared']],
  things(c, t) {
    c.setHold(null);
    const S = stage(c, (g) => { const wood = lit('#7a5532'), pole = new THREE.Group(); box(0.34, 5.2, 0.34, wood, pole, 0, 2.6, -0.75).castShadow = true; box(4.6, 0.26, 0.26, wood, pole, 0, 3.95, -0.72).castShadow = true; g.add(pole); return { pole, crows: Array.from({ length: 11 }, () => crow(g)) }; });
    const up = ramp(t, 0.15, 0.55) * (1 - ramp(t, 8.75, 9.1)); S.pole.visible = up > 0.01; S.pole.position.y = -5.4 * (1 - up);
    c.body.position.y += 0.45 * ramp(t, 0.3, 0.6) * (1 - ramp(t, 8.6, 8.8)); c.waist.rotation.z += Math.sin(t * 1.7) * 0.03;
    const neck = new THREE.Vector3(0, 4, 3.5); if (t > LIFT) neck.y += 6.8 * ramp(t, LIFT + 0.1, LETGO - 0.25);
    S.crows.forEach(({ b, L, R }, i) => {
      const a = i * 2.4 + t * (4.2 + (i % 3) * 0.7), far = (1 - ramp(t, COME + i * 0.05, COME + 0.75 + i * 0.05)) * 15, peck = Math.max(0, Math.sin(t * 7 + i * 1.9)) * 0.9, r = 2.7 - peck + far, p = b.position;
      p.set(Math.sin(a) * r, 3.3 + (i % 5) * 0.55 + Math.sin(t * 5 + i) * 0.3 + far * 0.75, 3.4 + Math.cos(a) * r); let yaw = a + HALF + peck * 0.9;
      const hold = ramp(t, LIFT - 0.35, LIFT + 0.05); // 팔과 어깨를 붙잡고 날아오름
      if (hold > 0) { p.lerp(new THREE.Vector3(((i % 6) - 2.5) * 0.85, neck.y + 0.75 + (i > 5 ? 1 : 0) + Math.sin(t * 9 + i) * 0.08, neck.z - 0.3 + (i % 2) * 0.55), hold); yaw = yaw * (1 - hold) + Math.PI * hold; }
      const off = ramp(t, LETGO + 0.05 + i * 0.03, LETGO + 1.35); if (off > 0) { p.x += Math.sin(i * 2.4) * 16 * off; p.y += 9 * off; p.z += Math.cos(i * 2.4) * 16 * off; yaw = i * 2.4; }
      let flap = Math.sin(t * 24 + i) * 0.9, size = 1 - ramp(t, LETGO + 0.95, LETGO + 1.35);
      if (i === 0 && t > LETGO + 1.35) { // 팔에 앉는 까마귀
        const k = ramp(t, LETGO + 1.35, PERCH), leave = ramp(t, 8.5, 9.2); size = 1 - ramp(t, 9, 9.25); p.set(2.9 + 5 * (1 - k) + leave * 5, 4.62 + 5 * (1 - k) + leave * 6, 0.1 + 6 * (1 - k) + leave * 3); yaw = leave > 0 ? 1 : -2.2 + (1 - k); flap = k < 1 || leave > 0 ? flap : 1.25;
        b.rotation.x = k >= 1 && !leave ? Math.sin(t * 9) * 0.12 : 0;
      }
      b.visible = t > COME - 0.2 && size > 0.01; b.scale.setScalar(Math.max(0.01, size)); b.rotation.y = yaw; L.rotation.z = flap; R.rotation.z = -flap;
    });
  },
  victim(d, t) {
    const peer = during(t, 1, 1.25, TURNED, TURNED + 0.08); pose(d.waist, 0.25, 0, 0, peer); pose(d.head, 0, 0, Math.sin(t * 3) * 0.3, peer); pose(d.armR, -2, 0, -0.1 + Math.sin(t * 16) * 0.45, during(t, 1.25, 1.4, 1.95, 2.1)); // 눈앞에서 손을 흔들어 봄
    const shock = during(t, TURNED, TURNED + 0.08, COME + 0.5, COME + 0.8); pose(d.waist, -0.25, 0, 0, shock); pose(d.armR, -1.5, 0, -0.7, shock); pose(d.armL, -1.5, 0, 0.7, shock);
    const swat = during(t, COME + 0.6, COME + 0.8, LIFT - 0.1, LIFT + 0.1); pose(d.armR, -2.5 + Math.sin(t * 17) * 0.6, 0, 0.3, swat); pose(d.armL, -2.5 - Math.sin(t * 19) * 0.6, 0, -0.3, swat); pose(d.head, 0.35, Math.sin(t * 11) * 0.5, 0, swat); pose(d.waist, 0.3, Math.sin(t * 8) * 0.4, 0, swat);
    const hung = during(t, LIFT, LIFT + 0.2, LETGO, LETGO + 0.1); pose(d.armR, -0.1, 0, -1.9, hung); pose(d.armL, -0.1, 0, 1.9, hung); pose(d.legR, Math.sin(t * 13) * 0.7, 0, -0.1, hung); pose(d.legL, -Math.sin(t * 13) * 0.7, 0, 0.1, hung);
  },
  armR: [[0, 0, 0, -0.12], [0.5, 0, 0, -1.57], [LETGO - 0.1, 0, 0, -1.57], [LETGO, 0, 0, -1.2], [LETGO + 0.3, 0, 0, -1.57], [8.6, 0, 0, -1.57], [9, 0, 0, -0.3], [END, 0, 0, -0.12]],
  armL: [[0, 0, 0, 0.12], [0.5, 0, 0, 1.57], [LETGO - 0.1, 0, 0, 1.57], [LETGO, 0, 0, 1.2], [LETGO + 0.3, 0, 0, 1.57], [8.6, 0, 0, 1.57], [9, 0, 0, 0.3], [END, 0, 0, 0.12]],
  body: [B(0), B(0.5, 0, 0, 0.45, 0, 0.02, 0, 0, 0.25), B(TURNED - 0.07, 0, 0, 0.45, 0, 0.02, 0, 0, 0.25), B(TURNED, 0, 0, -0.05, 0, 0.02, 0, 0, -0.5), B(3.3, 0, 0, -0.05, 0, 0.02, 0, 0, -0.5), B(4.4, 0, 0, 0, 0, 0.02, 0, 0, 0.3), B(6, 0, 0, -0.6, 0, 0.02), B(LETGO, 0, 0, -0.6, 0, 0.02), B(7, 0, 0, 0.2, 0, 0.02, 0, 0, 0.3), B(PERCH, 0, 0, 0, 0, 0.02, 0.9), B(8.5, 0, 0, 0, 0, 0.02, 0.9, 0, 0.3), B(8.9), B(END)],
  path: [key(0.25, [0, 4, 4.4], [0, 1, 0], AWAY, 0), key(0.7, [0, 4, 4.4], [0, 1, 0], AWAY, 0), key(1.2, [0, 4, 3.1], [0, 1, 0], AWAY, 0), key(TURNED, [0, 4, 3.1], [0, 1, 0], AWAY, 0), key(TURNED + 0.25, [0, 4, 4], [0, 1, 0.05], AWAY, 0), key(3.3, [0.3, 3.95, 3.6], [0.06, 1, 0], AWAY, 0), key(3.8, [-0.3, 3.95, 3.5], [-0.08, 1, 0], [0.3, 0, -1], 0), key(LIFT, [0, 4, 3.5], [0, 1, 0], AWAY, 0), key(LETGO - 0.25, [0, 10.8, 3.5], [0.05, 1, 0], AWAY, 0), key(LETGO, [0, 10.8, 3.5], [-0.05, 1, 0], AWAY, 0), key(LETGO + 0.25, [-0.5, 8.4, 3.3], [-0.6, 0.6, 0.2], [0, 0.6, -0.8], 0, 1), ...fallen(LETGO + 0.55)],
  events: [[0.35, 'swing'], [0.55, 'slam2'], [1.35, 'swing'], [1.7, 'swing'], [TURNED, 'snap'], [TURNED + 0.1, 'gasp'], [COME, 'caw'], [COME + 0.6, 'flap'], ...[3.35, 3.7, 4.05, 4.35].map((t) => [t, 'peck']), [3.5, 'caw'], [LIFT, 'flap'], [5, 'flap'], [5.5, 'flap'], [6, 'flap'], [LETGO - 0.1, 'caw'], [LETGO + 0.55, 'slam'], [7.3, 'flap'], [PERCH + 0.15, 'caw']].sort((a, b) => a[0] - b[0]),
});

// ── Santa: 배를 잡고 웃음 → 등 뒤에서 선물을 꺼내 내려놓음 → 기뻐하며 상자를 엶 → 용수철 주먹이 튀어나와 하늘로 날림 → 배를 잡고 웃음
const DOWN = 2.35, LID = 3.85, SPRING = 4.55, LANDED = 6.1, COILS = 9;
const GIFT = film({
  die: SPRING, mood: [[0, 'happy']], feels: [[0, 'scared'], [1.5, 'happy'], [4.3, 'scared']],
  things(c, t) {
    c.setHold(null);
    const S = stage(c, (g) => {
      const gift = new THREE.Group(), green = lit('#1f8a4c'), gold = lit('#ffd43b'), lid = new THREE.Group(), open = [[0, 1], [0, -1], [1, 0], [-1, 0]];
      for (const [x, z] of open) { box(x ? 0.1 : 1.9, 1.6, z ? 0.1 : 1.9, green, gift, x * 0.95, 0.8, z * 0.95).castShadow = true; box(x ? 0.13 : 0.36, 1.61, z ? 0.13 : 0.36, gold, gift, x * 0.96, 0.8, z * 0.96); }
      box(1.9, 0.1, 1.9, lit('#0c3f22'), gift, 0, 0.06); box(2.16, 0.36, 2.16, green, lid).castShadow = true; box(2.2, 0.38, 0.38, gold, lid); box(0.38, 0.38, 2.2, gold, lid);
      for (const s of [-1, 1]) { const bow = mesh(new THREE.TorusGeometry(0.3, 0.1, 8, 16), gold, lid); bow.position.set(s * 0.3, 0.42, 0); bow.rotation.z = s * 0.5; }
      gift.add(lid); g.add(gift);
      const steel = lit('#c9ced9'), coils = Array.from({ length: COILS }, () => { const m = mesh(new THREE.TorusGeometry(0.34, 0.07, 8, 18), steel, g); m.castShadow = true; return m; }), glove = new THREE.Group(), red = lit('#e03131');
      ball(0.78, red, glove).castShadow = true; const thumb = ball(0.34, red, glove); thumb.position.set(0.62, -0.1, 0.25); const cuff = mesh(new THREE.CylinderGeometry(0.46, 0.52, 0.42, 18), lit('#ffffff'), glove); cuff.position.y = -0.8; g.add(glove);
      return { gift, lid, coils, glove };
    });
    c.root.updateMatrixWorld(true);
    const hand = (arm) => S.g.worldToLocal(arm.localToWorld(new THREE.Vector3(0, -2, 0.2))), between = hand(c.armL).lerp(hand(c.armR), 0.5), put = ramp(t, 2, DOWN), gone = ramp(t, 5.62, 5.82);
    S.gift.visible = t > 1.15 && gone < 1; S.gift.scale.setScalar(Math.max(0.01, (0.3 + 0.35 * ramp(t, 1.15, 1.5) + 0.35 * put) * (1 - gone))); S.gift.position.copy(between).lerp(new THREE.Vector3(0, 0, 2.3), put); S.gift.rotation.y = 0.3 + Math.sin(t * 30) * 0.05 * during(t, 2.9, 3, 3.3, 3.4); // 상자가 들썩임
    const off = clamp((t - LID) / 0.7); S.lid.position.set(-2.6 * off, 1.68 + 5 * off * (1 - off) - 1.5 * off, -0.4 * off); S.lid.rotation.z = off * 2.6;
    const shot = clamp((t - SPRING + 0.09) / 0.12), wobble = Math.exp(-Math.max(0, t - SPRING) * 1.9) * Math.sin((t - SPRING) * 20), long = shot * (1 - 0.15 * ramp(t, 4.9, 5.3)) * (1 - ramp(t, 5.35, 5.62)), tip = new THREE.Vector3(wobble * 1.3, 0.6 + 4.2 * long + wobble * 0.3, 2.3 + 0.55 * long);
    S.glove.visible = t > SPRING - 0.09 && long > 0.02; S.glove.position.copy(tip); S.glove.rotation.set(0.15, 0, -wobble * 0.5);
    S.coils.forEach((m, i) => { const k = (i + 0.5) / COILS; m.visible = S.glove.visible; m.position.set(tip.x * k * k, 0.3 + (tip.y - 1.3) * k, 2.3 + (tip.z - 2.3) * k); m.rotation.set(HALF, 0.18, 0); });
    const laugh = during(t, 0.15, 0.3, 0.95, 1.1) + during(t, 6.2, 6.4, 8, 8.2); c.waist.rotation.x += Math.sin(t * 22) * 0.07 * laugh; c.body.position.y += Math.abs(Math.sin(t * 11)) * 0.14 * laugh;
  },
  victim(d, t) {
    const joy = during(t, 1.6, 1.8, 2.75, 2.95), hop = Math.sin(t * 16) * 0.25; pose(d.armR, -2.1 + hop, 0, 0.45, joy); pose(d.armL, -2.1 + hop, 0, -0.45, joy);
    const reach = during(t, 3.1, 3.4, 4.25, 4.4); pose(d.waist, 0.55, 0, 0, reach); pose(d.armR, t < LID ? -1.3 : -2.4, 0, t < LID ? 0.05 : -0.5, reach); pose(d.armL, t < LID ? -1.3 : -2.4, 0, t < LID ? -0.05 : 0.5, reach);
    const look = during(t, 3.95, 4.15, SPRING - 0.03, SPRING); pose(d.waist, 0.75, 0, 0, look); pose(d.head, 0.3, 0, Math.sin(t * 7) * 0.15, look); pose(d.armR, -0.6, 0, 0, look); pose(d.armL, -0.6, 0, 0, look);
    pose(d.head, -0.8, 0, 0, jolt(t, [SPRING], 0.6));
  },
  armR: [[0, 0, 0, -0.12], [0.25, -0.85, 0, 0.75], [0.95, -0.85, 0, 0.75], [1.15, 0.9, 0, 0.2], [1.5, -1.35, 0, 0.22], [1.9, -1.35, 0, 0.22], [DOWN, -0.85, 0, 0.2], [2.6, -0.3, 0, -0.1], [2.85, -1.3, 0, -0.5], [3.3, -1.1, 0, -0.5], [3.7, 0, 0, -0.2], [4.3, -2.6, 0, 0.75], [4.55, -2.6, 0, 0.75], [4.75, -2.5, 0, -0.5], [5.6, -2.5, 0, -0.3], [6.2, -0.85, 0, 0.75], [8, -0.85, 0, 0.75], [8.25, -2.9, 0, -0.5], [8.4, -2.9, 0, -0.1], [8.55, -2.9, 0, -0.6], [8.7, -2.9, 0, -0.1], [8.85, -2.9, 0, -0.6], [END, 0, 0, -0.12]],
  armL: [[0, 0, 0, 0.12], [0.25, -0.75, 0, -0.75], [0.95, -0.75, 0, -0.75], [1.15, 0.9, 0, -0.2], [1.5, -1.35, 0, -0.22], [1.9, -1.35, 0, -0.22], [DOWN, -0.85, 0, -0.2], [2.6, -0.3, 0, 0.1], [2.85, -1.3, 0, 0.5], [3.3, -1.1, 0, 0.5], [3.7, 0, 0, 0.2], [4.3, -2.6, 0, -0.75], [4.55, -2.6, 0, -0.75], [4.75, -0.3, 0, 0.5], [5.6, -0.2, 0, 0.3], [6.2, -0.75, 0, -0.75], [8, -0.75, 0, -0.75], [8.3, 0, 0, 0.14], [END, 0, 0, 0.12]],
  body: [B(0), B(0.3, -0.15, 0, -0.1, 0, 0.12), B(0.95, -0.15, 0, -0.1, 0, 0.12), B(1.5, 0.05), B(1.9, 0.05), B(DOWN, 0.75, 0, 0, 0, 0.14), B(2.7, 0, 0, 0, -0.2, 0.08), B(3.3, 0.1, 0, 0, -0.2, 0.08), B(3.8, 0, 0, 0, -0.5, 0.08), B(4.3, 0.3, 0, 0.1, -1, 0.1), B(4.55, 0.3, 0, 0.1, -1, 0.1), B(4.75, -0.15, 0, -0.5, -1, 0.12), B(5.5, -0.1, 0, -0.5, -0.8, 0.12), B(6.1, 0, 0, 0.1, -0.5, 0.12), B(6.4, -0.2, 0, -0.15, -0.5, 0.16), B(8, -0.2, 0, -0.15, -0.3, 0.16), B(8.3, 0, 0, 0, 0, 0.06), B(END)],
  path: [key(0.25, ...STAND, 0), key(1.9, ...STAND, 0), key(2.3, [0, 4, 4.5], [0, 1, 0], AWAY, 0), key(3, [0, 4, 4.5], [0, 1, 0], AWAY, 0), key(3.4, [0, 4, 4.1], [0, 1, 0], AWAY, 0), key(SPRING - 0.01, [0, 4, 4.1], [0, 1, 0], AWAY, 0), key(SPRING + 0.2, [0, 8.2, 4.6], [0, 0.6, 0.8], [0, 0.8, -0.6], 0.7, 0.5), key(5.05, [0.2, 12.5, 4.6], [0.1, -0.9, 0.4], [0, 0.4, 0.9], 0.5, 1), key(5.45, [0, 12, 4.2], [0, 0, -1], [0, 1, 0], 0.5, 1), key(5.8, [-0.8, 7, 3.4], [-0.4, 0.8, 0.4], AWAY, 0.4, 1), ...fallen(LANDED)],
  events: [[0.25, 'hoho'], [1.15, 'swing'], [1.5, 'beep'], [DOWN, 'slam2'], [2.95, 'knock'], [3.15, 'knock'], [LID, 'pop'], [LID + 0.02, 'confetti'], [SPRING - 0.05, 'boing'], [SPRING, 'bonk'], [SPRING + 0.01, 'hit'], [5.68, 'puff2'], [LANDED, 'slam'], [6.4, 'hoho'], [7.3, 'hoho']],
});

// ── Crimson: 손으로 인을 맺음 → 분신 셋이 둘러쌈 → 차례로 침 → 다 같이 하늘로 차 올리고 이어서 걷어참 → 본인이 뛰어올라 돌며 발뒤꿈치로 내리찍음 → 분신이 사라짐
const SPLIT = 1.5, HITS = [2.15, 2.5, 2.85], KICK = 3.35, AIR = [3.75, 4.1, 4.45], HEEL = 5.35, CRATER = 5.55;
const AROUND = [[4, 3.4, -HALF], [-4, 3.4, HALF], [0, 7.4, Math.PI]]; // 분신이 서는 자리와 방향
const SHADOWS = film({
  die: CRATER, mood: [[0, 'focus'], [1.9, 'angry'], [6.6, 'focus']],
  things(c, t) {
    c.setHold(null);
    const S = stage(c, (g) => ({ shadows: AROUND.map(([x, z, ry], i) => { const s = new c.constructor(c.scene, c.look); s.mood = 'angry'; s.express(); s.root.position.set(x, 0, z); s.root.rotation.y = ry; s.until = AIR[i] + 0.4; g.add(s.root); return s; }) }));
    S.shadows.forEach((s, i) => {
      const [x, z, ry] = AROUND[i], on = t > SPLIT && t < s.until, hit = jolt(t, [HITS[i]], 0.3) + (t > HITS[i] - 0.16 && t <= HITS[i] ? (t - HITS[i] + 0.16) / 0.16 : 0), low = during(t, KICK - 0.16, KICK, KICK + 0.25, KICK + 0.45), leap = during(t, AIR[i] - 0.28, AIR[i] - 0.03, AIR[i] + 0.1, AIR[i] + 0.55), near = Math.max(hit, low) * 1.9 + leap * 2;
      s.root.visible = on; if (!on) return;
      s.root.position.set(x - Math.sign(x) * near, leap * (3.6 + i * 1.5), z - (z > 5 ? near : 0)); s.root.rotation.y = ry;
      const kick = Math.max(low, leap), set = (o, a, b, d) => o.rotation.set(a, b, d);
      set(s.waist, 0.12 - 0.5 * kick + hit * 0.15, hit * 0.5, 0); set(s.head, -0.1 - 0.4 * kick, 0, 0); set(s.armR, -0.7 - hit * 0.85 + kick * 0.9, 0, -0.35 + hit * 0.6 - kick * 0.4); set(s.armL, -1.1 + kick * 1.5, 0, 0.1 + kick * 0.5); set(s.legR, 0.3 - kick * 2.2, 0, -0.1); set(s.legL, -0.25 + kick * 0.3, 0, 0.1);
    });
    const jump = during(t, 4.6, 5.05, HEEL - 0.05, 5.75), flip = ramp(t, 4.65, 5.25); // 높이 뛰어올라 한 바퀴 돎
    c.body.position.y += 9.2 * jump + Math.sin(flip * Math.PI) * 0.8; c.body.rotation.x = flip < 1 ? flip * TAU : 0;
  },
  victim(d, t) {
    const look = during(t, SPLIT + 0.05, SPLIT + 0.2, HITS[0] - 0.05, HITS[0]); pose(d.head, 0, Math.sin(t * 12) * 1, 0, look); pose(d.armR, -1, 0, -0.5, look); pose(d.armL, -1, 0, 0.5, look);
    HITS.forEach((s, i) => { const k = jolt(t, [s], 0.34); pose(d.waist, i === 2 ? 0.5 : 0, 0, [0.5, -0.5, 0][i], k); pose(d.head, i === 2 ? -0.5 : 0, 0, [0.5, -0.5, 0][i], k); });
    const k = jolt(t, [KICK, ...AIR], 0.4); pose(d.waist, -0.5, 0, 0, k); pose(d.head, -0.5, 0, 0, k); pose(d.waist, 0.9, 0, 0, during(t, HEEL - 0.02, HEEL + 0.04, CRATER, CRATER + 0.1));
  },
  armR: [[0, 0, 0, -0.12], [0.3, -1.45, 0, 0.6], [0.55, -1.45, 0, 0.6], [0.65, -1.75, 0, 0.62], [0.85, -1.75, 0, 0.62], [0.95, -1.25, 0, 0.62], [1.15, -1.25, 0, 0.62], [1.25, -1.6, 0, 0.6], [SPLIT + 0.1, -1.6, 0, 0.6], [1.95, -0.9, 0, -0.3], [3.1, -0.9, 0, -0.3], [KICK, 0.6, 0, -0.7], [3.8, -0.6, 0, -0.3], [4.45, 0.8, 0, -0.4], [4.65, -2.8, 0, -0.4], [5.1, -0.4, 0, -1.2], [HEEL, 0.5, 0, -0.9], [5.8, 0.6, 0, -0.9], [6.5, 0, 0, -0.14], [7.1, -1.6, 0, 0.6], [7.9, -1.6, 0, 0.6], [8.3, -1.15, 0, 1.05], [9, -1.15, 0, 1.05], [END, 0, 0, -0.12]],
  armL: [[0, 0, 0, 0.12], [0.3, -1.45, 0, -0.6], [0.55, -1.45, 0, -0.6], [0.65, -1.35, 0, -0.62], [0.85, -1.35, 0, -0.62], [0.95, -1.7, 0, -0.62], [1.15, -1.7, 0, -0.62], [1.25, -1.6, 0, -0.6], [SPLIT + 0.1, -1.6, 0, -0.6], [1.95, -1.3, 0, 0.1], [3.1, -1.3, 0, 0.1], [KICK, 0.5, 0, 0.7], [3.8, -0.9, 0, 0.2], [4.45, 0.8, 0, 0.4], [4.65, -2.8, 0, 0.4], [5.1, -0.4, 0, 1.2], [HEEL, 0.5, 0, 0.9], [5.8, -0.5, 0, 0.1], [6.5, 0, 0, 0.14], [7.1, -1.6, 0, -0.6], [7.9, -1.6, 0, -0.6], [8.3, -1.15, 0, -1.05], [9, -1.15, 0, -1.05], [END, 0, 0, 0.12]],
  body: [B(0), B(0.4, 0.05, 0, 0.15, 0, 0.14), B(SPLIT, 0.08, 0, 0.15, 0, 0.18), B(2, 0.2, 0.3, -0.1, 0.2, 0.24), B(3.1, 0.2, 0.3, -0.1, 0.3, 0.24), B(KICK - 0.15, 0.1, 0, -0.1, 0.6, 0.1), B(KICK, -0.45, 0, -0.1, 1.1, 0.08, 0, 0, 0, 2), B(KICK + 0.12, -0.45, 0, -0.1, 1.1, 0.08, 0, 0, 0, 2), B(3.85, 0.1, 0, -0.5, 0.4, 0.2), B(4.35, 0.5, 0, -0.9, 0.2, 0.24), B(4.5, 0.55, 0, -0.9, 0.2, 0.26), B(4.7, 0, 0, -0.2, 0.4, 0.1), B(5.1, 0.2, 0, 0, 1.4, 0.1, 0, 0, 0, 1.9), B(HEEL - 0.06, -0.1, 0, 0.3, 1.6, 0.1, 0, 0, 0, 2.3), B(HEEL + 0.03, 0.5, 0, 0.3, 1.6, 0.1, 0, 0, 0, 0.5), B(5.75, 0.65, 0, 0.1, 0.6, 0.24, 0, 0.8), B(6.3, 0.6, 0, 0, 0.5, 0.24, 0, 0.8), B(6.8), B(7.1, 0, 0, 0.12, 0, 0.1), B(7.9, 0, 0, 0.12, 0, 0.1), B(8.3, -0.05, 0.1, 0, 0, 0.14), B(9, -0.05, 0.1, 0, 0, 0.14), B(END)],
  path: [key(0.25, ...STAND, 0), key(HITS[0], ...STAND, 0), key(HITS[0] + 0.1, [-0.5, 3.95, 3.4], [-0.2, 1, 0], AWAY, 0.1), key(HITS[1], [-0.3, 4, 3.4], [0, 1, 0], AWAY, 0.1), key(HITS[1] + 0.1, [0.5, 3.95, 3.4], [0.2, 1, 0], AWAY, 0.1), key(HITS[2], [0.2, 4, 3.5], [0, 1, 0], AWAY, 0.1), key(HITS[2] + 0.12, [0, 3.9, 2.9], [0, 1, -0.2], AWAY, 0.1), key(KICK, [0, 4, 3.1], [0, 1, 0], AWAY, 0.1),
    key(3.68, [0, 6.4, 3.4], [0.2, 0.9, 0.3], [0, 0.3, -1], 0.5), key(AIR[0], [0, 6.3, 3.4], [0.4, 0.8, 0.2], [0, 0.3, -1], 0.5), key(4.02, [0, 8, 3.4], [-0.5, 0.7, 0.3], [0, 0.4, -1], 0.6), key(AIR[1], [0, 7.9, 3.4], [-0.5, 0.7, 0.3], [0, 0.4, -1], 0.6), key(4.38, [0, 9.8, 3.4], [0, 0.4, 0.9], [0, 0.9, -0.4], 0.7), key(AIR[2], [0, 9.7, 3.4], [0, 0.3, 0.9], [0, 0.9, -0.3], 0.7), key(4.85, [0, 10.9, 3.4], [0, 0.1, 1], [0, 1, 0], 0.6), key(HEEL, [0, 10.6, 3.4], [-0.3, 0, 1], [0, 1, 0], 0.5), ...fallen(CRATER)],
  events: [[0.3, 'clap'], [0.65, 'clap'], [0.95, 'clap'], [1.25, 'clap'], [SPLIT, 'smoke'], [SPLIT + 0.02, 'poofs'], ...HITS.flatMap((s) => [[s - 0.08, 'swing'], [s, 'thud']]), [KICK - 0.08, 'swing'], [KICK, 'hit'], ...AIR.flatMap((s) => [[s - 0.08, 'swing'], [s, 'thud'], [s + 0.36, 'poofs']]), [4.62, 'swing'], [4.95, 'swing'], [HEEL, 'hit'], [CRATER, 'crater'], [7.1, 'clap']].sort((a, b) => a[0] - b[0]),
});

// ── Gold King: 황금빛 손을 들어 보임 → 손가락으로 가슴을 짚음 → 상대가 가슴부터 손끝까지 금으로 굳음 → 두 번 두드려 봄 → 손가락 하나로 밀어 넘어뜨림 → 금화가 쏟아짐. 시체도 금으로 남음
const GOLD = new THREE.Color('#f2b92c'), TOUCH = 1.85, SOLID = 4.2, TAPS = [4.95, 5.3], PUSH = 6.3, CLANG = 6.95;
const SPREAD = { torso: [0, 0.5], armR: [0.5, 0.9], armL: [0.5, 0.9], legR: [0.45, 0.85], legL: [0.45, 0.85], head: [0.8, 1] };
// 몸이 금이 됨. k: 0~1
function gild(d, k) {
  d.gilt ??= Object.entries(SPREAD).map(([part, when]) => { const all = []; d[part].traverse((m) => { if (m.isMesh && m.material?.color && m !== d.face) { m.material = m.material.clone(); all.push([m.material, m.material.color.clone()]); } }); return { all, when }; });
  for (const { all, when } of d.gilt) { const q = ramp(k, ...when); for (const [m, was] of all) { m.color.lerpColors(was, GOLD, q); if (m.map && q > 0.97 && !m.transparent) { m.map = null; m.needsUpdate = true; } m.emissive?.set('#7a4d00').multiplyScalar(q * 0.6); } }
}
const RAIN = Array.from({ length: 34 }, (_, i) => ({ x: Math.sin(i * 7.3) * 4.6, z: 1.4 + Math.cos(i * 4.1) * 4, s: 6.9 + (i % 17) * 0.085, spin: 4 + (i % 5) * 2 }));
const MIDAS = film({
  die: CLANG, mark: (d) => gild(d, 1), mood: [[0, 'happy'], [1.6, 'focus'], [3, 'happy']],
  things(c, t) {
    c.setHold(null);
    const S = stage(c, (g) => { const glow = ball(0.85, basic('#ffe27a', 0.45), g); glow.castShadow = false; const gold = new THREE.MeshLambertMaterial({ color: '#ffd23e', emissive: '#6b4a00' }), geo = new THREE.CylinderGeometry(0.27, 0.27, 0.08, 16); return { glow, coins: RAIN.map(() => { const m = mesh(geo, gold, g); m.castShadow = true; return m; }) }; });
    c.root.updateMatrixWorld(true); S.glow.position.copy(S.g.worldToLocal(c.armR.localToWorld(new THREE.Vector3(0, -1.95, 0))));
    const on = during(t, 0.5, 0.9, 2.3, 2.9); S.glow.visible = on > 0.01; S.glow.scale.setScalar(Math.max(0.01, on * (1 + Math.sin(t * 12) * 0.12 + jolt(t, [TOUCH], 0.5)))); S.glow.material.opacity = 0.45 * on;
    S.coins.forEach((m, i) => { const { x, z, s, spin } = RAIN[i], u = clamp((t - s) / 0.75), hop = clamp((t - s - 0.75) / 0.3); m.visible = t > s && t < 9.25; m.position.set(x, 0.06 + 13 * (1 - u * u) + Math.sin(hop * Math.PI) * 0.5, z); m.rotation.set(u < 1 ? t * spin : hop < 1 ? hop * Math.PI * 2 : 0, 0, u < 1 ? 0.6 : 0); });
  },
  victim(d, t) {
    const back = during(t, 0.9, 1.1, TOUCH, TOUCH + 0.1); pose(d.waist, -0.15, 0, 0, back); pose(d.armR, -1.2, 0, -0.3, back); pose(d.armL, -1.2, 0, 0.3, back);
    const tt = Math.min(t, SOLID), fear = ramp(t, TOUCH + 0.1, TOUCH + 0.5) * (1 - ramp(t, CLANG - 0.35, CLANG)), slow = 1 - ramp(tt, 3, SOLID); // 굳을수록 느려지다 멈춤
    pose(d.head, 0.35 - 0.6 * ramp(tt, 3, SOLID), Math.sin(tt * 7) * 0.4 * slow, 0.12, fear); pose(d.armR, -1.75 + Math.sin(tt * 15) * 0.25 * slow, 0, -0.45, fear); pose(d.armL, -2.35 - Math.sin(tt * 13) * 0.25 * slow, 0, 0.4, fear); pose(d.waist, -0.12, 0.15, 0, fear); pose(d.legR, 0.25, 0, -0.12, fear); pose(d.legL, -0.2, 0, 0.12, fear);
    if (t > TOUCH) gild(d, clamp((t - TOUCH) / (SOLID - TOUCH)));
  },
  armR: [[0, 0, 0, -0.12], [0.5, -2.3, 0, -0.35], [1.3, -2.3, 0, -0.35], [1.6, -1.1, 0, 0.1], [TOUCH, -1.5, 0, 0.3], [2.3, -1.5, 0, 0.3], [2.8, 0, 0, -0.14], [4.5, 0, 0, -0.14], [4.8, -1.9, 0, 0.1], [TAPS[0], -1.6, 0, 0.25], [5.12, -1.95, 0, 0.1], [TAPS[1], -1.6, 0, 0.25], [5.45, -1.9, 0, 0.1], [5.8, -1.2, 0, 0], [6.1, -1, 0, 0.1], [PUSH, -1.62, 0, 0.25], [6.7, -1.62, 0, 0.3], [7.1, -2.5, 0, -0.9], [8.8, -2.5, 0, -0.9], [END, 0, 0, -0.12]],
  armL: [[0, 0, 0, 0.12], [0.5, 0.2, 0, 0.5], [2.8, 0.2, 0, 0.5], [3.1, -1.1, 0, -0.95], [4.4, -1.1, 0, -0.95], [4.8, 0.2, 0, 0.5], [6.7, 0.2, 0, 0.5], [7.1, -2.5, 0, 0.9], [8.8, -2.5, 0, 0.9], [END, 0, 0, 0.12]],
  body: [B(0), B(0.5, -0.05, -0.2, 0.1, 0, 0.12), B(1.3, -0.05, -0.2, 0.1, 0, 0.12, 0.3), B(1.6, 0, -0.3, 0, 0.5, 0.12), B(TOUCH, 0.12, 0.3, 0, 1.1, 0.14), B(2.3, 0.1, 0.3, 0, 1.1, 0.14), B(2.9, -0.05, 0, -0.05, 0.3, 0.12), B(3.6, -0.05, 0.1, 0, 0.3, 0.12, 0, 0, 0.25), B(4.3, -0.05, -0.1, 0, 0.3, 0.12, 0, 0, -0.25), B(4.8, 0.05, 0.1, 0, 0.9, 0.12), B(5.4, 0.12, 0.2, 0, 1, 0.12, 0, 0, 0.3), B(5.9, 0, -0.2, 0, 0.9, 0.12), B(PUSH, 0.12, 0.4, 0, 1.1, 0.14), B(6.7, 0.1, 0.4, 0, 1.1, 0.14), B(7.1, -0.2, 0, -0.35, 0.3, 0.16), ...[7.35, 7.6, 7.85, 8.1, 8.35, 8.6].map((t, i) => B(t, i % 2 ? -0.22 : -0.12, 0, -0.35, 0.2, 0.16)), B(8.85, -0.1), B(END)],
  path: [key(0.25, ...STAND, 0), key(0.9, ...STAND, 0), key(1.15, [0, 4, 3.6], [0, 1, 0.05], AWAY, 0), key(TOUCH, [0, 4, 3.5], [0, 1, 0], AWAY, 0), key(2, [0, 4, 3.65], [0, 1, 0.06], AWAY, 0), key(SOLID, [0, 4, 3.5], [0, 1, 0], AWAY, 0), key(TAPS[1], [0, 4, 3.5], [0, 1, 0], AWAY, 0), key(PUSH, [0, 4, 3.5], [0, 1, 0], AWAY, 0), key(6.55, [-0.35, 3.95, 3.5], [-0.14, 1, 0.04], AWAY, 0), key(6.62, [-0.5, 3.9, 3.4], [-0.2, 1, 0], [0.1, 0.1, -1], 0), key(6.82, [-1.4, 2.6, 3], [-0.8, 0.6, 0], [0, 0.5, -0.8], 0), ...fallen(CLANG)],
  events: [[0.5, 'swing'], [0.85, 'shine'], [TOUCH, 'shine'], ...[2.3, 2.75, 3.2, 3.65].map((t) => [t, 'turn']), [SOLID, 'clang'], ...TAPS.map((t) => [t, 'tink']), [PUSH, 'tink'], [CLANG, 'clang'], [CLANG + 0.01, 'slam'], [CLANG + 0.03, 'coins'], ...Array.from({ length: 7 }, (_, i) => [7.6 + i * 0.22, 'coin'])],
});

// ── Away: 원정팀은 투수. 배에 직구 → 옆으로 휘는 변화구 → 고개를 두 번 저은 뒤 끄덕임 → 불붙은 강속구로 멀리 날려 보냄 → 삼진 동작
const THROWN = [1.55, 3.3, 6], FLY = [0.17, 0.42, 0.13], STRIKES = THROWN.map((s, i) => s + FLY[i]), LAST = STRIKES[2], MOUND = [[0, 4, 5.6], [0, 1, 0], AWAY];
const windup = (s) => [B(s - 0.8, 0, 0, 0, 0, 0.06), B(s - 0.45, -0.08, -0.7, 0, -0.2, 0.06, 0, 0, 0, 1.75), B(s - 0.25, -0.15, -0.75, 0, -0.1, 0.1, 0, 0, 0, 1.5), B(s - 0.08, 0.05, -0.3, 0, 0.9, 0.16, 0, 0, 0, 0.5), B(s, 0.4, 0.4, -0.2, 1.2, 0.16), B(s + 0.15, 0.75, 0.75, -0.5, 1.2, 0.18), B(s + 0.45, 0.4, 0.4, -0.3, 1, 0.16)];
const throwR = (s) => [[s - 0.8, -1.3, 0, 0.5], [s - 0.5, -1.3, 0, 0.5], [s - 0.22, 0.4, 0, -1.5], [s - 0.08, -2.2, 0, -1], [s, -2, 0, -0.1], [s + 0.12, -0.5, 0, 0.7], [s + 0.45, -0.2, 0, 0.3]], throwL = (s) => [[s - 0.8, -1.3, 0, -0.5], [s - 0.5, -1.3, 0, -0.5], [s - 0.22, -1.5, 0, 0.2], [s, -0.4, 0, 0.5], [s + 0.15, 0.6, 0, 0.5], [s + 0.45, 0, 0, 0.3]];
const PITCH = film({
  die: LAST, fly: [LAST, 7.25], mood: [[0, 'focus'], [6.3, 'happy']], feels: [[0, 'scared'], [STRIKES[1] + 0.4, 'dizzy'], [5.3, 'scared']],
  things(c, t) {
    c.setHold(null);
    const S = stage(c, (g) => {
      const b = new THREE.Group(), red = basic('#d6252b'); ball(0.27, lit('#ffffff'), b).castShadow = true; for (const s of [-1, 1]) { const r = mesh(new THREE.TorusGeometry(0.2, 0.022, 6, 20), red, b); r.position.x = s * 0.18; r.rotation.y = HALF; } g.add(b);
      const fire = Array.from({ length: 7 }, (_, i) => { const m = mesh(new THREE.ConeGeometry(0.42 - i * 0.045, 1.1, 8), basic(['#fff0a8', '#ffd43b', '#ff8a2a', '#ff4a1f'][Math.min(3, i >> 1)], 0.8), g); m.castShadow = false; return m; });
      const trail = Array.from({ length: 10 }, () => { const m = ball(0.17, basic('#ffffff', 0.5), g); m.castShadow = false; return m; });
      return { b, fire, trail };
    });
    c.root.updateMatrixWorld(true);
    const hand = S.g.worldToLocal(c.armR.localToWorld(new THREE.Vector3(0, -2.05, 0.2))), n = THROWN.findLastIndex((s) => t >= s), from = new THREE.Vector3(-0.9, 5.2, 2.3), to = [new THREE.Vector3(0, 2.9, 5.1), new THREE.Vector3(0.6, 4.7, 5.6), new THREE.Vector3(0, 3.3, 5.1)];
    const where = (u, k) => { const p = from.clone().lerp(to[k], u); if (k === 1) { p.x += Math.sin(u * Math.PI) * 3.6; p.y += Math.sin(u * Math.PI) * 0.8; } return p; }; // 변화구는 옆으로 크게 휨
    const u = n < 0 ? 1 : (t - THROWN[n]) / FLY[n], p = S.b.position, air = n >= 0 && u < 1, toss = during(t, 0.45, 0.46, 0.75, 0.76) ? clamp((t - 0.45) / 0.3) : 0, held = t < THROWN[0] || (t > 2.3 && t < THROWN[1]) || (t > 4.35 && t < THROWN[2]), bounce = (t - (STRIKES[n] ?? 0)) / 0.55;
    S.b.visible = held || air || (n < 2 && bounce < 1);
    if (air) p.copy(where(u, n)); else if (held) { p.copy(hand); p.y += toss * (1 - toss) * 7; } else if (n >= 0) { p.copy(to[n]); p.x += bounce * (n ? -2.5 : 1.6); p.y = Math.max(0.27, p.y + 3 * bounce - 7.6 * bounce * bounce); p.z -= bounce * 1.2; }
    S.b.rotation.set(t * 19, 0, 0.4);
    const hot = t > 5.15 && t < LAST; S.fire.forEach((m, i) => { m.visible = hot; if (!hot) return; m.position.copy(p); if (air) { m.position.z -= 0.35 + i * 0.5; m.rotation.set(-HALF, 0, 0); m.scale.set(1.5, 2, 1.5); } else { m.position.x += Math.sin(t * 20 + i * 2) * 0.16; m.position.y += 0.3 + (i % 3) * 0.14; m.position.z += Math.cos(t * 17 + i * 2) * 0.16; m.rotation.set(Math.sin(t * 15 + i) * 0.2, 0, Math.cos(t * 13 + i) * 0.2); m.scale.setScalar(ramp(t, 5.15, 5.4) * (0.7 + Math.sin(t * 30 + i) * 0.15)); } });
    S.trail.forEach((m, i) => { const k = u - (i + 1) * 0.07; m.visible = n >= 0 && n < 2 && k > 0 && u < 1.5 && k < 1; if (m.visible) { m.position.copy(where(k, n)); m.material.opacity = 0.5 * (1 - i / 10); m.scale.setScalar(1 - i * 0.07); } });
  },
  victim(d, t) {
    const belly = during(t, STRIKES[0], STRIKES[0] + 0.08, 2.6, 2.9); pose(d.waist, 0.8, 0, 0, belly); pose(d.armR, -0.9, 0, 0.75, belly); pose(d.armL, -0.9, 0, -0.75, belly);
    pose(d.head, 0, 0, 0.9, jolt(t, [STRIKES[1]], 0.5)); pose(d.waist, 0, 0, 0.4, jolt(t, [STRIKES[1]], 0.5));
    const dizzy = during(t, 4, 4.3, 5.2, 5.4); pose(d.head, 0.2, Math.sin(t * 5) * 0.35, Math.cos(t * 5) * 0.3, dizzy); pose(d.waist, 0.12, 0, Math.cos(t * 5) * 0.12, dizzy);
    const no = during(t, 5.35, 5.5, LAST - 0.03, LAST); pose(d.armR, -1.5, 0, -0.1 + Math.sin(t * 24) * 0.25, no); pose(d.armL, -1.5, 0, 0.1 - Math.sin(t * 24) * 0.25, no); pose(d.waist, -0.15, 0, 0, no); // 던지지 말라고 손을 저음
  },
  armR: [[0, 0, 0, -0.12], [0.35, -1.2, 0, 0], [0.45, -1.35, 0, 0], [0.7, -1.2, 0, 0], ...throwR(THROWN[0]), ...throwR(THROWN[1]), [4.1, 0.5, 0, 0.3], [4.95, 0.5, 0, 0.3], ...throwR(THROWN[2]), [6.9, 0, 0, -0.14], [7.35, -2.6, 0, -0.5], [7.5, -1.6, 0, 0.1], [7.85, -1.6, 0, 0.1], [8.15, -2.45, 0, 0.75], [8.9, -2.45, 0, 0.75], [END, 0, 0, -0.12]],
  armL: [[0, 0, 0, 0.12], ...throwL(THROWN[0]), ...throwL(THROWN[1]), [4.1, 0, 0, 0.14], [4.95, 0, 0, 0.14], ...throwL(THROWN[2]), [6.9, 0, 0, 0.14], [7.35, -0.2, 0, 0.3], [7.5, 0.6, 0, 0.4], [7.85, 0.6, 0, 0.4], [8.2, 0, 0, 0.14], [END, 0, 0, 0.12]],
  body: [B(0), B(0.5, 0, 0, -0.2), ...windup(THROWN[0]), ...windup(THROWN[1]), B(4, 0.35, 0, -0.3, 0, 0.14), ...[4.15, 4.3, 4.45, 4.6].map((t, i) => B(t, 0.35, 0, -0.3, 0, 0.14, i % 2 ? 0.45 : -0.45)), B(4.72, 0.35, 0, -0.3, 0, 0.14), B(4.82, 0.35, 0, 0.1, 0, 0.14), B(4.92, 0.35, 0, -0.3, 0, 0.14), ...windup(THROWN[2]), B(6.9, 0, 0, -0.2, 0.2, 0.1), B(7.35, -0.1, -0.35, 0, 0.1, 0.16), B(7.5, 0.25, 0.3, 0, 0.1, 0.22, 0, 0, 0), B(7.85, 0.25, 0.3, 0, 0.1, 0.22), B(8.2, 0.05, 0, 0.1), B(8.9, 0.05, 0, 0.1), B(END)],
  path: [key(0.25, ...STAND, 0), key(0.35, ...STAND, 0), key(0.85, ...MOUND, 0), key(STRIKES[0], ...MOUND, 0), key(STRIKES[0] + 0.12, [0, 3.9, 6], [0, 1, 0.05], AWAY, 0.2), key(2.9, ...MOUND, 0), key(STRIKES[1], ...MOUND, 0), key(STRIKES[1] + 0.14, [-0.5, 3.9, 5.6], [-0.22, 1, 0], AWAY, 0.2), key(4.3, [0.15, 4, 5.6], [0.05, 1, 0], AWAY, 0.1), key(5, [-0.15, 4, 5.6], [-0.05, 1, 0], AWAY, 0.1), key(LAST, ...MOUND, 0), key(LAST + 0.15, [0, 4.6, 6], [0, 0.5, 0.85], [0, 0.85, -0.5], 0.7, 0.3), key(6.5, [0.2, 5.6, 5.4], [0.1, -0.9, 0.4], [0, 0.4, 0.9], 0.6, 0.6), key(6.8, [-0.3, 5.4, 4.4], [0, -0.2, -1], [0, 1, -0.2], 0.6, 0.6), key(7.05, [-1, 3.2, 3.4], [-0.7, 0.6, 0.2], AWAY, 0.5, 0.5), ...fallen(7.25)],
  events: [[0.45, 'swing'], [0.76, 'knock'], [THROWN[0] - 0.05, 'swing'], [STRIKES[0], 'thud'], [THROWN[1] - 0.05, 'swing'], [STRIKES[1], 'bonk'], [5.15, 'fire'], [5.5, 'swing'], [THROWN[2] - 0.04, 'swing'], [LAST, 'fire'], [LAST + 0.01, 'hit'], [LAST + 0.02, 'clang'], [7.25, 'slam'], [7.42, 'swing'], [7.5, 'clap']],
});

export const FILMS4 = { crows: CROWS, gift: GIFT, shadows: SHADOWS, midas: MIDAS, pitch: PITCH };
