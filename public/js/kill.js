// 칼 킬 모션 (사용자가 영상으로 보여 준 동작): 칼로 쳐서 날림 → 도망가려는 사람의 목덜미를 잡음 → 들어서 세 번 찌름 → 던짐.
// 마피아 역할이 공개될 때의 모션(ROLE_FILMS)도 같은 방식으로 여기 있습니다.
// 시간은 초. 킬 모션 전체 길이는 shared/acts.js의 KILL_TIME. 위치는 죽이는 사람 기준: +x 왼쪽, +y 위, +z 앞
import * as THREE from 'three';
import { KILL_TIME } from 'shared/acts.js';
import { Character, drop } from './character.js';
import { makeProp } from './props.js';

const smooth = (t) => t * t * (3 - 2 * t);
const V = (a) => new THREE.Vector3(...a);

// 시간표에서 지금 값을 찾음. 한 줄 = [시간, ...값]. 앞줄에서 이 줄까지 부드럽게 이어짐
function at(rows, t, out) {
  let i = 0;
  while (i < rows.length - 1 && rows[i + 1][0] <= t) i++;
  const a = rows[i], b = rows[i + 1] ?? a, k = b === a ? 0 : smooth(Math.min(1, Math.max(0, (t - a[0]) / (b[0] - a[0]))));
  out.length = a.length - 1;
  for (let n = 1; n < a.length; n++) out[n - 1] = a[n] + (b[n] - a[n]) * k;
  return out;
}

const UP = [-2.75, 0, -0.5], IN = [-1.45, 0, 1]; // 칼을 치켜듦, 앞의 사람을 찌름
const STABS = [4.75, 5.7, 6.7];
const stabs = STABS.flatMap((s) => [[s - 0.17, ...UP], [s, ...IN], [s + 0.22, ...IN], [s + 0.4, ...UP]]);
const ARM_R = [[0, -0.75, 0, -0.12], [0.35, -2.6, 0, -0.6], [0.47, -2.6, 0, -0.6], [0.62, -1.2, 0, 1.1], [0.8, -0.9, 0, 1], [1.1, 0.1, 0, -0.2], [1.75, 0.1, 0, -0.15], [2.35, 0.55, 0, -0.35], [2.95, 0.5, 0, -0.35], [3.4, 0.4, 0, -0.5], [4.2, 0.4, 0, -0.5], [4.45, ...UP], ...stabs, [7.3, 0.15, 0, -0.35], [KILL_TIME, 0, 0, -0.12]];
const ARM_L = [[0, -0.2, 0, 0.1], [0.45, -0.7, 0, 0.4], [0.62, 0.4, 0, 0.5], [1.1, 0, 0, 0.12], [1.75, 0, 0, 0.12], [2.4, -1.75, 0, 0], [2.95, -1.75, 0, 0], [3.4, -1.15, 0, 0.1], [4.25, -1.15, 0, 0.1], [4.55, -1.6, 0, 0.12], [7.2, -1.6, 0, 0.12], [7.45, -3.05, 0, 0.05], [7.68, -3.2, 0, 0.05], [7.95, -0.7, 0, 0.1], [8.2, 0, 0, 0.1], [8.6, 0, 0, 0.1], [8.75, -1.1, 0, 0.15], [8.85, -0.75, 0, 0.15], [8.95, -1.1, 0, 0.15], [9.05, -0.75, 0, 0.15], [9.25, 0, 0, 0.1]];
// 허리 숙이기, 허리 비틀기, 고개, 앞으로 내딛기, 다리 벌리기, (고개 돌리기)
const BODY = [[0, 0, 0, 0, 0, 0.05], [0.4, -0.05, -0.55, 0, 0, 0.12], [0.62, 0.2, 0.6, 0, 0.3, 0.16], [1, 0.05, 0, 0.1, 0.2, 0.1], [1.75, 0.05, 0, 0.15, 0.2, 0.1], [2.4, 0.95, -0.25, -0.5, 2.1, 0.22], [2.95, 0.95, -0.25, -0.45, 2, 0.22], [3.4, 0.12, -0.1, 0.15, 0, 0.2], [4.2, 0, 0, 0.2, 0, 0.2],
  ...STABS.flatMap((s) => [[s - 0.17, -0.06, -0.35, 0.1, 0, 0.2], [s, 0.16, 0.45, 0.15, 0, 0.2], [s + 0.22, 0.16, 0.45, 0.15, 0, 0.2]]), [7.2, 0, 0, 0, 0, 0.2], [7.45, -0.14, 0, -0.2, 0, 0.18], [7.68, -0.18, -0.1, -0.25, 0, 0.18], [7.95, 0.6, 0.2, 0.1, 0.2, 0.18], [8.4, 0.1, 0, 0.3, 0, 0.08], [9, 0, 0, 0.1, 0, 0.05], [KILL_TIME, 0, 0, 0, 0, 0.05]];

const arm = [], body = [], one = [];
export function killerPose(c, t, film) {
  const k = film.still ? 1 : Math.min(1, t / 0.12, Math.max(0, (film.time - t) / 0.25)); // still: 첫 자세로 시작해서 마지막 자세로 멈춤
  const set = (o, x, y, z) => { const r = o.rotation; r.set(r.x + (x - r.x) * k, r.y + (y - r.y) * k, r.z + (z - r.z) * k); };
  at(film.body, t, body);
  set(c.waist, body[0], body[1], 0); set(c.head, body[2], -body[1] * 0.8 + (body[5] ?? 0), body[7] ?? 0);
  set(c.armR, ...at(film.armR, t, arm)); set(c.armL, ...at(film.armL, t, arm));
  if (!film.walk || t < film.walk[0] || t > film.walk[1]) { set(c.legL, body[3] * -0.12, 0, body[4]); set(c.legR, body[3] * 0.22, 0, -body[4]); }
  c.body.position.z = body[3] * k;
  if (body[6]) { c.body.position.y -= 0.8 * body[6]; c.legR.rotation.x -= 1.18 * body[6]; c.legL.rotation.x += 1.18 * body[6]; } // 한쪽 무릎 꿇기
  if (film.things) film.things(c, t);
  if (film.spin) spin(c, film.spin, t, film.pivot); else if (c.prop) c.prop.rotation.x = (Math.PI / 2) * at(film.tilt, t, one)[0]; // 찌를 때는 칼끝이 앞으로
}
// 총이나 톤파를 손에서 돌림. 방향은 화면 기준으로 적혀 있어서, 팔이 어디를 보든 그 방향이 되게 맞춤
const HAND = new THREE.Vector3(0, -1.85, 0), FINGER = new THREE.Vector3(0, -0.3, 0.2), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion();
function spin(c, rows, t, pivot = FINGER) {
  if (!c.prop) return;
  let i = 0;
  while (i < rows.length - 1 && rows[i + 1].t <= t) i++;
  const a = rows[i], b = rows[i + 1] ?? a, k = a === b ? 0 : Math.min(1, Math.max(0, (t - a.t) / (b.t - a.t)));
  q1.copy(c.root.quaternion).multiply(c.body.quaternion).multiply(c.waist.quaternion).multiply(c.armR.quaternion).invert();
  c.prop.quaternion.copy(q1).multiply(q2.copy(a.q).slerp(b.q, k));
  c.prop.position.copy(pivot).applyQuaternion(c.prop.quaternion).negate().add(HAND).add(pivot);
}
// 총구 방향과 손잡이 방향 (+x 화면 오른쪽, +y 위, +z 보는 사람 쪽)
const aim = (t, muzzle, grip) => {
  const Y = V(muzzle).normalize().negate(), Z = V(grip).negate(); Z.addScaledVector(Y, -Z.dot(Y)).normalize();
  return { t, q: new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(Y.clone().cross(Z), Y, Z)) };
};
const side = (t, deg) => { const a = (deg * Math.PI) / 180; return aim(t, [Math.cos(a), Math.sin(a), 0], [-Math.sin(a), Math.cos(a), 0]); }; // 총의 옆면이 보임
const flat = (t, half) => { const a = half * Math.PI; return aim(t, [Math.cos(a), 0, Math.sin(a)], [Math.sin(a), 0, -Math.cos(a)]); }; // 눕혀서 빙글빙글

// 의무병이 쓰는 물건: 뚜껑이 열리는 구급상자, 붕대, 가위. 상자와 붕대 끈은 장면에, 나머지는 팔에 붙어 있음
const V3 = () => new THREE.Vector3(), FLOOR = new THREE.Vector3(0.1, 0.35, 2.3), AWAY = new THREE.Vector3(-17, 5, 2.5);
const block = (w, h, d, color, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ color })); m.position.set(x, y, z); m.castShadow = true; return m; };
function medicBag(c) {
  const kit = new THREE.Group(), lid = new THREE.Group(), roll = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.5, 14), new THREE.MeshLambertMaterial({ color: '#ffffff' }));
  kit.add(block(1.8, 0.62, 1.15, '#f1f4f9', 0, 0.31), block(1.5, 0.04, 0.85, '#9fb0c8', 0, 0.63), block(0.2, 0.42, 0.04, '#e03131', 0, 0.32, 0.59), block(0.42, 0.2, 0.05, '#e03131', 0, 0.32, 0.59), lid);
  lid.position.set(0, 0.64, -0.575); lid.add(block(1.8, 0.2, 1.15, '#ffffff', 0, 0.1, 0.575), block(0.26, 0.24, 0.8, '#e03131', 0, 0.1, 0.575), block(0.8, 0.24, 0.26, '#e03131', 0, 0.1, 0.575)); // 경첩은 몸 쪽, 십자는 안팎으로 보임
  const strip = block(0.05, 0.34, 1, '#ffffff'), wrap = block(1.1, 1, 1.1, '#ffffff', 0, -1.35), cut = makeProp.scissors();
  roll.position.set(0, -2.05, 0.1); cut.position.set(0, -1.95, 0.1); cut.rotation.y = Math.PI / 2;
  c.scene.add(kit, strip); c.armR.add(roll, cut); c.armL.add(wrap);
  return { loose: [kit, strip], kit, lid, roll, strip, wrap, cut, from: V3().set(-2, 4, 1) };
}
function medic(c, t) {
  const m = (c.things ??= medicBag(c)), hand = (arm) => arm.localToWorld(new THREE.Vector3(0, -1.95, 0)), k = (a, b) => smooth(Math.min(1, Math.max(0, (t - a) / (b - a))));
  c.root.updateMatrixWorld(true);
  const L = hand(c.armL), R = hand(c.armR), palm = L.clone().add(new THREE.Vector3(0, 0.3, 0)), both = L.clone().lerp(R, 0.5), p = m.kit.position, r = m.kit.rotation;
  r.set(0, c.root.rotation.y, 0); m.kit.visible = true;
  if (t < 1.65) p.lerpVectors(palm, both, k(1.15, 1.35)).lerp(FLOOR, k(1.5, 1.65));
  else if (t < 4.7) p.copy(FLOOR);
  else if (t < 5.42) { p.lerpVectors(FLOOR, both, k(4.7, 4.85)); m.from.copy(p); }
  else if (t < 6.45) { // 던졌다가 되받음
    const back = t > 6, f = back ? 1 - (t - 6) / 0.45 : (t - 5.42) / 0.45;
    m.kit.visible = f < 1; p.lerpVectors(back ? palm : m.from, AWAY, Math.max(0, f)); p.y += Math.sin(Math.min(1, f) * Math.PI) * 1.2; r.z = (back ? -1 : 1) * f * 5;
  } else p.copy(palm);
  m.lid.rotation.x = -1.7 * (k(0.25, 0.45) - k(4.4, 4.52));
  m.roll.visible = t > 0.85 && t < 3.35;
  m.cut.visible = t > 3.52 && t < 4.25; m.cut.scale.x = 1 + Math.abs(Math.sin((t - 3.6) * 14)) * 0.9;
  const w = Math.min(1, Math.max(0, (t - 1.95) / 1.35)); // 붕대가 감긴 정도
  m.wrap.visible = w > 0; m.wrap.scale.y = 0.15 + 0.6 * w;
  m.strip.visible = t > 1.95 && t < 3.85;
  if (m.strip.visible) {
    const a = c.armL.localToWorld(new THREE.Vector3(0, -1.35, 0)), b = t < 3.35 ? R : a.clone().add(new THREE.Vector3(-0.7, -0.9, 0.7)); // 자르기 전에는 늘어져 있음
    m.strip.position.lerpVectors(a, b, 0.5); m.strip.lookAt(b); m.strip.scale.z = a.distanceTo(b);
  }
}
const WRAP = Array.from({ length: 19 }, (_, i) => { const a = (i / 6) * Math.PI * 2; return [1.95 + i * 0.075, -1.4 - Math.cos(a) * 0.3, 0, 0.42 + Math.sin(a) * 0.24]; }); // 왼팔 둘레로 세 바퀴

export function endPose(c) { if (c.things) { c.things.loose.forEach(drop); c.things = null; } c.body.position.z = 0; if (c.prop) c.prop.rotation.x = 0; }

// 당하는 사람. n: 목 위치, y: 머리 쪽, z: 얼굴 쪽, limp: 팔다리가 늘어진 정도, flee: 허우적거리는 정도
const key = (t, n, y, z, limp, flee = 0) => {
  const Y = V(y).normalize(), Z = V(z); Z.addScaledVector(Y, -Z.dot(Y)).normalize();
  return { t, n: V(n), q: new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(Y.clone().cross(Z), Y, Z)), limp, flee };
};
const HELD = [[2.1, 4.3, 2], [-0.1, 1, 0.08], [0, 0, 1]], FLAT = [[0, 1, 0]];
const PATH = [
  key(0.25, [0.5, 4, 2.9], [0, 1, 0], [0, 0, 1], 0.3), key(0.6, [0.5, 4, 2.9], [0, 1, 0], [0, 0, 1], 0.3),
  key(0.8, [0.7, 4.6, 4.2], [0.35, 0.8, 0.6], [0, -0.6, 0.8], 0.7), key(1.05, [0.9, 0.6, 6], [0, 0, 1], [0, -1, 0], 0.1), key(1.15, [0.9, 0.95, 6.1], [0, 0.1, 1], [0, -1, 0.1], 0.1), key(1.28, [0.9, 0.6, 6.1], [0, 0, 1], [0, -1, 0], 0),
  key(1.5, [0.9, 0.7, 6.1], [0, 0.05, 1], [0, -1, 0], 0), key(1.9, [1.2, 2.2, 6], [0, 0.6, 0.8], [0, -0.8, 0.6], 0, 1), key(2.4, [1.5, 2.5, 5.7], [0, 0.72, 0.7], [0, -0.7, 0.72], 0, 1),
  key(2.55, [1.5, 2.5, 5.3], [0, 0.85, 0.5], [0, -0.5, 0.85], 0.2, 1), key(2.95, [1.5, 2.6, 5.2], [0, 0.85, 0.5], [0, -0.5, 0.85], 0.4, 0.7),
  key(3.4, [2, 3.6, 2.5], [-0.2, 0.93, 0.3], [0, -0.3, 0.9], 0.8, 0.2), key(4.25, [2, 3.6, 2.5], [-0.2, 0.93, 0.3], [0, -0.3, 0.9], 0.9, 0.2), key(4.55, ...HELD, 0.9),
  ...STABS.flatMap((s) => [key(s - 0.02, ...HELD, 0.9), key(s + 0.06, [2.35, 4.4, 2.25], [0.12, 1, -0.12], [0, 0, 1], 1), key(s + 0.3, ...HELD, 1)]),
  key(7.2, ...HELD, 1), key(7.45, [1.5, 6.4, 0.7], [-0.8, 0.6, 0], [0, 0, 1], 1), key(7.68, [1.5, 6.5, 0.2], [-0.85, 0.5, 0], [0, 0.2, 1], 1),
  key(7.95, [-1.5, 0.55, 2.8], [-1, 0, 0], ...FLAT, 0), key(8.06, [-1.5, 0.95, 2.8], [-1, 0.08, 0], ...FLAT, 0), key(8.2, [-1.5, 0.55, 2.8], [-1, 0, 0], ...FLAT, 0),
];
// 바닥에 놓인 시체와 같은 팔다리 (act.js의 시체 자세)
export const LYING = { armR: [-0.3, 0, -1.1], armL: [0.2, 0, 1.4], legR: [0, 0, -0.35], legL: [0.25, 0, 0.2] };
const lying = Object.fromEntries(Object.entries(LYING).map(([k, v]) => [k, new THREE.Quaternion().setFromEuler(new THREE.Euler(...v))]));

const EVENTS = [[0.56, 'hit'], [1.05, 'slam'], [2.42, 'grab'], ...STABS.map((s) => [s, 'hit']), [7.95, 'slam']];

const KILL = { time: KILL_TIME, armR: ARM_R, armL: ARM_L, body: BODY, path: PATH, events: EVENTS, tilt: [[4.3, 0], [4.5, 1], [7.1, 1], [7.3, 0]] };

// 마피아 역할 모션 (사용자가 영상으로 보여 준 동작): 붙잡은 사람을 찌름 → 머리 위로 들어 왼쪽으로 던짐 → 걸어 나옴 → 옆으로 돌아서며 칼을 화면에 겨눔
const TURN = 1.15, AIM = 1, GRIP = [[1.7, 4.4, 2.2], [-0.05, 1, 0.05], [0, 0, 1]];
export const ROLE_FILMS = {
  mafia: {
    still: true, time: 9, show: 2.95, walk: [1.6, 2.5],
    armR: [[0, -2.3, 0, -0.6], [0.2, ...UP], [0.28, ...UP], [0.42, ...IN], [0.65, ...IN], [0.8, -0.9, 0, -0.75], [1.05, -1, 0, 0.15], [1.4, -0.85, 0, 0.05], [1.7, 0.05, 0, -0.15], [2.4, 0.05, 0, -0.12], [2.95, -1.57, 0, -TURN]],
    armL: [[0, -1.55, 0, 0.1], [0.65, -1.55, 0, 0.1], [0.8, -1.25, 0, -0.1], [1.05, -2.95, 0, 0], [1.2, -3.1, 0, 0.5], [1.38, -1, 0, 1.15], [1.6, -0.15, 0, 0.35], [1.9, 0, 0, 0.1]],
    body: [[0, 0, -0.15, 0, 0, 0.17, 0], [0.28, -0.06, -0.35, 0.1, 0, 0.17, 0], [0.42, 0.14, 0.4, 0.1, 0, 0.17, 0], [0.65, 0.14, 0.4, 0.1, 0, 0.17, 0], [0.82, 0.12, -0.35, 0.05, 0, 0.17, 0], [1.08, -0.16, -0.1, -0.1, 0, 0.14, 0], [1.38, 0.18, 0.5, 0.05, 0, 0.14, 0], [1.65, 0.04, 0, 0.12, 0, 0.05, 0], [2.4, 0, 0, 0.1, 0, 0.05, 0], [2.95, 0, 0, 0.04, 0, 0.06, -TURN]],
    root: [[1.6, 0, 0], [2.5, 2.6, 0.1], [2.95, 2.9, TURN]], // 앞으로 나온 거리, 몸을 돌린 각도
    tilt: [[0, 1], [0.65, 1], [0.8, 0]],
    path: [
      key(0, ...GRIP, 0.8), key(0.4, ...GRIP, 0.8), key(0.47, [1.85, 4.45, 2.4], [0.1, 1, -0.1], [0, 0, 1], 1), key(0.65, ...GRIP, 1),
      key(0.8, [1.1, 4.2, 2.4], [-0.9, 0.45, 0.1], [0, 0, 1], 1), key(0.95, [0.9, 5.6, 1.6], [-0.95, 0.3, 0], [0, 0.2, 1], 1), key(1.1, [1, 6.9, 0.6], [-0.85, 0.5, 0], [0, 0.2, 1], 1),
      key(1.22, [2.4, 6.8, 0.9], [-0.2, 1, 0], [0, 0, 1], 1), key(1.36, [4, 3.4, 1.2], [-0.7, 0.7, 0], [0, 0.3, 1], 0.8), key(1.46, [4.1, 0.85, 1.3], [-1, 0, 0], ...FLAT, 0.1),
      key(1.58, [4.4, 1.6, 1.2], [-0.95, 0.3, 0.1], ...FLAT, 0.4), key(1.72, [4.7, 0.85, 1.1], [-1, 0, 0.1], ...FLAT, 0), key(1.9, [4.9, 0.85, 1], [-1, 0, 0.15], ...FLAT, 0),
    ],
    events: [[0.42, 'hit'], [0.95, 'swing'], [1.46, 'slam'], [1.72, 'slam'], [2.7, 'swing']],
  },
  // 보안관 역할 모션 (사용자가 영상으로 보여 준 동작): 총을 얼굴 옆으로 들어 올림 → 옆면을 보여 줌 → 손가락에 걸고 돌림 → 내렸다가 옆으로 돌아서며 화면에 겨눔
  sheriff: {
    still: true, hold: 'gun', time: 9, show: 4.45, info: 0.9, far: [0.5, 0.5], walk: [9, 9],
    armR: [[0, 0.05, 0, -0.15], [0.1, 0.05, 0, -0.15], [0.6, -2, 0, -0.25], [0.8, -2, 0, -0.25], [0.95, -1.9, 0, -0.25], [1.15, -1.9, 0, -0.25], [1.38, -1.6, 0, -0.3], [1.6, -1.85, 0, -0.42], [1.9, -2.15, 0, -0.5], [2.4, -2.2, 0, -0.5], [2.8, -2.05, 0, -0.5], [3.45, -2.05, 0, -0.5], [3.65, -1, 0, -0.75], [3.85, 0.05, 0, -0.25], [4.05, 0.15, 0, -0.35], [4.42, -1.57, 0, -AIM]],
    armL: [[0, 0, 0, 0.1], [1.4, 0, 0, 0.12], [1.9, -0.05, 0, 0.25], [3.45, -0.05, 0, 0.2], [3.9, 0.05, 0, 0.12], [4.45, 0.15, 0, 0.14]],
    body: [[0, 0, 0, 0, 0, 0.05, 0], [0.55, -0.03, 0.35, 0, 0, 0.07, 0], [1.2, -0.03, 0.35, 0.03, 0, 0.07, -0.05], [1.6, 0.02, 0.15, 0.08, 0, 0.09, -0.2], [2.4, -0.02, 0.05, 0.05, 0, 0.09, -0.25], [3.45, -0.02, 0.15, 0.05, 0, 0.09, -0.1], [3.75, 0.04, 0.4, 0.05, 0, 0.07, 0], [4.05, 0.04, -0.15, 0.03, 0.05, 0.07, 0], [4.45, 0, 0, 0, 0.05, 0.08, -AIM]],
    root: [[4, 0, 0], [4.45, 0.6, AIM]],
    paint: '#b9c2d3',
    spin: [
      aim(0, [0, -1, 0], [0, 0, -1]), aim(0.12, [0, -1, 0], [0, 0, -1]), aim(0.38, [0, 0, 1], [0, -1, 0]), aim(0.58, [-0.05, 1, 0.05], [0, 0, 1]), aim(0.8, [-0.05, 1, 0.05], [0, 0, 1]),
      side(0.95, 84), side(1.18, 84), aim(1.38, [-0.45, 0.85, 0.2], [-0.3, -0.1, 1]), side(1.48, 122), side(1.55, 100), side(1.62, 65), side(1.68, 25), side(1.75, 0),
      ...Array.from({ length: 10 }, (_, i) => flat(1.82 + i * 0.058, 0.5 + i * 0.5)), side(2.41, 200), side(2.47, 262), side(2.56, 300), side(2.65, 328), side(2.73, 352), side(2.81, 372), side(2.9, 365), side(3.05, 365),
      side(3.15, 445), side(3.24, 475), side(3.45, 475), side(3.58, 535), side(3.7, 595), aim(3.85, [-0.1, -1, 0.05], [0.3, 0, -1]), aim(4.08, [-0.1, -1, 0.1], [0, 0, -1]), aim(4.28, [0, -0.35, 1], [0, -1, -0.35]), aim(4.42, [0, 0, 1], [0, -1, 0]),
    ],
    events: [[0.3, 'swing'], [1.5, 'swing'], [1.75, 'swing'], [1.98, 'swing'], [2.2, 'swing'], [2.42, 'swing'], [3.1, 'click'], [4.15, 'swing'], [4.45, 'click']],
  },
};
// 의무병 역할 모션 (사용자가 영상으로 보여 준 동작): 구급상자를 열어 붕대를 꺼냄 → 무릎을 꿇고 상자를 내려놓음 → 팔에 붕대를 감고 가위로 자름 → 상자를 닫아 들고 일어나 던짐 → 되받아서 걸어 나와 내밀어 보임
ROLE_FILMS.medic = {
  still: true, hold: null, time: 9, show: 7.4, info: 0.9, far: [4, 0], low: -1.9, walk: [6.65, 7.3], things: medic,
  armR: [[0, -0.95, 0, 0.35], [0.2, -1, 0, 0.35], [0.42, -1.5, 0, 0.25], [0.6, -1.05, 0, 0.45], [0.85, -1, 0, 0.45], [1, -1.3, 0, -0.1], [1.15, -1.3, 0, -0.1], [1.35, -0.95, 0, 0.15], [1.65, -0.95, 0, 0.15], ...WRAP, [3.5, -0.95, 0, 0.1], [3.68, -1.3, 0, 0.42], [3.8, -1.38, 0, 0.5], [3.9, -1.3, 0, 0.42], [4.02, -1.38, 0, 0.5], [4.22, -0.95, 0, 0.1], [4.4, -1.05, 0, 0.2], [4.52, -0.95, 0, 0.2], [4.7, -0.95, 0, 0.15], [5.1, -1.05, 0, 0.2], [5.28, -0.6, 0, 0.2], [5.42, -1.7, 0, 0.1], [5.55, -1.7, 0, 0], [5.8, 0, 0, -0.1], [6.2, 0, 0, -0.1], [6.45, -1.2, 0, 0.3], [6.6, -1.2, 0, 0.3], [6.9, 0, 0, -0.1]],
  armL: [[0, -0.72, 0, -0.55], [1.15, -0.72, 0, -0.55], [1.35, -0.95, 0, -0.15], [1.65, -0.95, 0, -0.15], [1.95, -1.4, 0, -0.62], [3.3, -1.4, 0, -0.62], [3.5, -1.35, 0, -0.55], [3.68, -1.35, 0, -0.55], [4.05, -1.35, 0, -0.55], [4.25, -0.95, 0, -0.15], [4.7, -0.95, 0, -0.15], [5.1, -1.05, 0, -0.2], [5.28, -0.6, 0, -0.2], [5.42, -1.7, 0, -0.1], [5.55, -1.7, 0, 0], [5.8, 0, 0, 0.1], [6.2, 0, 0, 0.1], [6.42, -1.5, 0, -0.1], [6.55, -1.15, 0, -0.1], [6.9, -1, 0, 0.1], [7.35, -1.15, 0, 0.35]],
  body: [[0, 0.04, 0, 0.3, 0, 0.05, 0.1, 0], [1.1, 0.04, 0, 0.3, 0, 0.05, 0.1, 0], [1.3, 0.15, 0, 0.1, 0, 0.05, 0, 0.1], [1.65, 0.8, 0, -0.15, 0, 0.06, 0, 1], [1.95, 0.1, -0.1, 0, 0, 0.06, 0.1, 1], [2.4, 0.1, -0.15, 0.05, 0, 0.06, 0.1, 1], [2.7, 0.14, -0.15, 0.4, 0, 0.06, 0, 1], [3.3, 0.14, -0.1, 0.35, 0, 0.06, 0, 1], [3.5, 0.72, 0, 0.05, 0, 0.06, 0, 1], [3.68, 0.25, 0, 0.3, 0, 0.06, 0, 1], [4.05, 0.25, 0, 0.2, 0, 0.06, 0, 1], [4.25, 0.8, 0, 0, 0, 0.06, 0, 1], [4.48, 0.8, 0, -0.1, 0, 0.06, 0, 1], [4.6, 0.78, 0, -0.75, 0, 0.06, 0, 1], [4.72, 0.78, 0, -0.75, 0, 0.06, 0, 1],
    [5.1, 0.1, 0, 0, 0, 0.09, 0, 0], [5.28, 0.12, 0, 0, 0, 0.1, 0, 0], [5.42, 0.2, 0, -0.1, 0.1, 0.1, 0, 0], [5.75, 0, 0, 0, 0, 0.05, 0.1, 0], [5.95, 0, 0, 0, 0, 0.05, 0.85, 0], [6.4, 0, 0, 0, 0, 0.06, 0.7, 0], [6.6, 0, 0, 0.1, 0, 0.06, 0.6, 0], [7.3, 0, 0, 0, 0, 0.05, 0, 0]],
  root: [[4.75, 0, 0], [5.15, 0, -1.25], [6.55, 0, -1.1], [7.3, 1.6, 0]],
  events: [[0.35, 'click'], [1.65, 'tap'], [2.05, 'swing'], [2.5, 'swing'], [2.95, 'swing'], [3.75, 'click'], [3.95, 'click'], [4.52, 'tap'], [5.4, 'swing'], [6.05, 'swing'], [6.45, 'tap'], [7.4, 'click']],
};
// 톤파 끝이 향하는 곳 [시간, x, y, z] (화면 기준). 막대라서 앞 방향에서 가장 짧게 돌려 이어 감
function sticks(rows) {
  const q = new THREE.Quaternion(), a = new THREE.Vector3(0, 0, 1), turn = new THREE.Quaternion();
  return rows.map(([t, ...d]) => { const b = V(d).normalize(); q.premultiply(turn.setFromUnitVectors(a, b)); a.copy(b); return { t, q: q.clone() }; });
}
// 경찰 역할 모션 (사용자가 영상으로 보여 준 동작): 톤파를 옆에서 빙글빙글 돌림 → 몸 앞으로 가로질렀다가 내림 → 옆에서 흔듦 → 화면을 가리킴 → 돌려 내리고 걸어 나옴 → 목 뒤 어깨에 걸침
ROLE_FILMS.police = {
  still: true, hold: 'baton', time: 9, show: 7.4, info: 0.9, far: [2.5, 2.5], walk: [5.05, 6.15], paint: '#77829a', pivot: new THREE.Vector3(),
  armR: [[0, -0.5, 0, -0.55], [0.4, -0.65, 0, -0.45], [0.72, -0.5, 0, -0.55], [0.95, -0.65, 0, -0.45], [1.25, -0.5, 0, -0.6], [1.45, -0.55, 0, -0.55], [1.6, -0.35, 0, -0.1], [1.78, -1.05, 0, 0.45], [2, -1.05, 0, 0.45], [2.15, -0.8, 0, 0.3], [2.45, -0.65, 0, 0], [2.85, 0.05, 0, -0.3], [3.05, -0.05, 0, -0.18], [3.3, -0.35, 0, -0.14], [3.65, 0.25, 0, -0.15], [3.8, 0, 0, -0.15], [4.05, -1.55, 0, -0.05], [4.45, -1.55, 0, -0.05], [4.58, -1.4, 0, 0.12], [4.75, -1.1, 0, 0.15], [4.95, -0.4, 0, -0.1], [5.1, 0, 0, -0.15], [5.5, 0.15, 0, -0.15], [6, 0.05, 0, -0.45], [6.2, 0, 0, -1.2], [6.4, -0.1, 0, -2.4], [6.6, -0.5, 0, -3.1], [6.95, -0.5, 0, -3.1], [7.15, -0.7, 0, -3.2], [7.35, -0.85, 0, -3.5]],
  armL: [[0, 0, 0, 0.1], [1.6, 0, 0, 0.1], [1.8, -0.15, 0, 0.02], [2.4, 0, 0, 0.1], [5.1, 0, 0, 0.1], [5.4, -0.3, 0, 0.1], [5.75, 0.25, 0, 0.1], [6.15, -0.1, 0, 0.12], [6.6, -0.35, 0, 0.05]],
  body: [[0, 0, 0, -0.05, 0, 0.05, -0.1, 0], [1.4, 0, -0.05, -0.05, 0, 0.05, -0.1, 0], [1.8, 0.02, 0.3, -0.05, 0, 0.06, 0.1, 0], [2.1, 0.02, 0.25, -0.05, 0, 0.06, 0.05, 0], [2.85, 0, -0.08, -0.05, 0, 0.05, 0, 0], [3.7, 0, -0.08, -0.05, 0, 0.05, 0, 0], [4.05, 0.03, 0.22, -0.1, 0.1, 0.07, 0, 0], [4.45, 0.03, 0.22, -0.1, 0.1, 0.07, 0, 0], [5, 0, 0, -0.05, 0, 0.05, 0, 0], [6.1, 0, -0.1, -0.05, 0, 0.05, 0, 0], [6.4, -0.05, -0.15, -0.08, 0, 0.07, 0.35, 0], [6.65, 0, 0, -0.08, 0, 0.08, 0.7, 0], [7.35, 0, 0, -0.1, 0, 0.08, 0.7, 0]],
  root: [[5.05, 0, 0], [6.15, 3, 0], [6.65, 3.4, -0.75]],
  spin: sticks([[0, -0.7, 0.8, 0], [0.25, -0.15, 1, 0], [0.4, 0, 0.3, 1], [0.52, 0, -1, 0.2], [0.64, -0.9, -0.3, 0], [0.72, -0.6, 0.8, 0], [0.85, 0, 1, 0.1], [0.95, 0, 0.1, 1], [1.03, 0, -1, 0.1], [1.14, -0.9, -0.1, 0], [1.25, -0.6, 0.8, 0], [1.35, 0, 1, 0], [1.45, -0.1, 0.3, 1], [1.57, -0.1, -1, 0.3], [1.67, 0.6, -0.6, 0.3], [1.75, 0.95, 0.3, 0.2], [1.82, 0.9, 0.45, 0.1], [2, 0.9, 0.45, 0.1], [2.15, 0.95, -0.1, 0.2], [2.35, 0.5, -0.05, 0.9], [2.45, -0.1, 0.35, 0.9], [2.6, -0.7, 0.2, 0.6], [2.7, -0.9, -0.3, 0], [2.85, -0.35, -0.9, 0.1],
    [3.1, 0.05, -0.95, 0.3], [3.3, 0.15, -0.6, 0.8], [3.5, 0, -1, 0], [3.65, -0.15, -0.85, -0.5], [3.8, -0.15, -1, 0], [3.95, -0.05, -0.4, 0.9], [4.05, 0, 0.03, 1], [4.45, 0, 0.03, 1], [4.55, 0, 0.5, 0.9], [4.65, -0.35, 0.95, 0.2], [4.73, -0.8, 0.6, 0], [4.82, -1, 0, 0], [4.95, -0.4, -0.9, 0], [5.05, 0, -1, 0.1], [5.4, 0.05, -1, 0.3], [5.75, -0.1, -1, -0.1], [6.05, -0.35, -0.95, 0],
    [6.2, -0.6, -0.6, -0.4], [6.33, -0.2, 0.1, -1], [6.48, 0.4, 0.6, -0.7], [6.63, 0.88, 0.35, -0.3], [6.95, 0.88, 0.35, -0.3], [7.12, 0.97, 0.15, -0.2], [7.3, 0.9, -0.36, 0], [7.5, 0.93, -0.27, 0]]),
  events: [[0.35, 'swing'], [0.9, 'swing'], [1.4, 'swing'], [1.7, 'swing'], [2.4, 'swing'], [3.9, 'swing'], [4.65, 'swing'], [6.3, 'swing'], [6.63, 'tap'], [7.1, 'swing'], [7.35, 'tap']],
};
// 시민 역할 모션 (사용자가 영상으로 보여 준 동작): 왼손에 든 캔의 고리를 몇 번 당겨서 땀 → 오른손을 내림 → 캔을 화면 쪽으로 내밂
function soda(c, t) {
  if (!c.things) {
    const can = new THREE.Group(), tube = (r, h, color, y) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 18), new THREE.MeshLambertMaterial({ color })); m.position.y = y; m.castShadow = true; return m; };
    const tab = new THREE.Group(); tab.position.set(0, 1.27, 0.05); tab.add(block(0.2, 0.05, 0.34, '#8f99ab', 0, 0, -0.17));
    can.add(tube(0.42, 1.1, '#d6252b', 0.62), tube(0.43, 0.24, '#ffffff', 0.66), tube(0.36, 0.1, '#c9ced9', 0.05), tube(0.37, 0.12, '#c9ced9', 1.2), tab);
    c.scene.add(can); c.things = { loose: [can], can, tab, spot: V3() };
  }
  const m = c.things, k = (a, b) => smooth(Math.min(1, Math.max(0, (t - a) / (b - a))));
  c.root.updateMatrixWorld(true);
  m.can.position.copy(c.armL.localToWorld(new THREE.Vector3(0, -1.95, 0))); m.can.position.y += 0.35; m.can.position.z += 0.2;
  m.can.rotation.set(0.12 * k(3.9, 4.5), 0, 0.12 - 0.12 * k(3.9, 4.5));
  m.tab.rotation.x = 1.3 * k(2.55, 2.75) - 0.3 * k(2.85, 3);
  m.spot.copy(m.can.position); m.spot.y += 1.4;
}
const PULL = [0.25, 0.75, 1.3, 1.9].flatMap((t) => [[t - 0.12, -1.72, 0, 0.62], [t, -1.8, 0, 0.6], [t + 0.12, -1.72, 0, 0.62]]); // 고리를 당겨 봄
ROLE_FILMS.citizen = {
  still: true, hold: null, time: 9, show: 4.5, info: 0.9, far: [0.5, 0.5], walk: [99, 99], things: soda,
  armR: [[0, -1.72, 0, 0.62], ...PULL, [2.5, -1.72, 0, 0.62], [2.72, -1.95, 0, 0.5], [2.95, -1.9, 0, 0.35], [3.2, -1.3, 0, 0.1], [3.45, -0.2, 0, -0.25], [3.65, 0, 0, -0.12]],
  armL: [[0, -0.85, 0, -0.6], [2.5, -0.85, 0, -0.6], [2.7, -0.8, 0, -0.6], [3.4, -0.85, 0, -0.5], [3.9, -0.85, 0, -0.45], [4.45, -1.6, 0, 0.55]],
  body: [[0, 0.03, 0.05, 0.25, 0, 0.05, 0.05, 0], [2.5, 0.05, 0.05, 0.28, 0, 0.05, 0.05, 0], [2.72, -0.02, 0.05, 0.12, 0, 0.05, 0.05, 0], [3.1, 0.02, 0, 0.2, 0, 0.05, 0.05, 0], [3.6, 0, 0, 0.18, 0, 0.05, 0.05, 0], [3.95, 0, 0, 0.05, 0, 0.05, 0, 0], [4.45, 0.02, 0, -0.03, 0.1, 0.07, 0.5, 0]],
  root: [[3.95, 0, 0], [4.45, 0.5, -0.55]],
  events: [[0.25, 'click'], [1.3, 'click'], [1.9, 'click'], [2.7, 'pop'], [4.15, 'swing']],
};
// 군인 역할 모션 (사용자가 영상으로 보여 준 동작): 두 주먹을 여러 번 맞부딪침 → 턱 앞에서 손가락 마디를 꺾음 → 팔을 내리고 걸어 나옴 → 목을 옆으로 꺾으며 팔을 털음 → 주먹을 맞대 들어 올려 턱 앞에서 부딪침
const CLASH = [0.4, 0.72, 1.15, 1.5]; // 주먹이 부딪치는 때
const fists = (s) => [
  [0, 0, 0, s * 0.3], [0.12, 0, 0, s * 0.3], [0.26, -0.8, 0, s * 0.45], ...CLASH.flatMap((t, i) => [[t - 0.13, -1.25, 0, s * (i ? 0.02 : 0.25)], [t, -1.38, 0, s * -0.62], [t + 0.06, -1.38, 0, s * -0.62]]),
  [1.8, -1.62, 0, s * -0.68], [2, -1.68, 0, s * -0.72], [2.08, -1.58, 0, s * -0.66], [2.3, -1.58, 0, s * -0.66], [2.42, -1.48, 0, s * -0.55], [2.56, -1.54, 0, s * -0.73], [2.75, -1.54, 0, s * -0.7],
  [2.95, -1.15, 0, s * 0.1], [3.08, -1.35, 0, s * -0.62], [3.16, -1.35, 0, s * -0.62], [3.42, 0, 0, s * 0.15],
];
ROLE_FILMS.soldier = {
  still: true, hold: null, time: 9, show: 6.85, info: 0.9, far: [1.5, 2], walk: [3.4, 4.2],
  armR: [...fists(-1), [3.6, 0.35, 0, -0.12], [3.95, -0.35, 0, -0.12], [4.25, 0, 0, -0.15], [5.35, 0, 0, -0.15], [5.6, -0.7, 0, 0.12], [5.75, -0.7, 0, 0.12], [5.9, -0.75, 0, 0.62], [6.35, -1.45, 0, 0.64], [6.5, -1.75, 0, 0.6], [6.68, -1.52, 0, 0.15], [6.82, -1.5, 0, 0.66]],
  armL: [...fists(1), [3.6, -0.35, 0, 0.12], [3.95, 0.35, 0, 0.12], [4.25, 0, 0, 0.15], [4.42, 0, 0, 0.15], [4.6, -0.1, 0, 0.6], [4.72, 0.1, 0, 0.38], [4.84, -0.05, 0, 0.45], [5.05, 0, 0, 0.12], [5.35, 0, 0, 0.12], [5.6, -0.7, 0, -0.12], [5.75, -0.7, 0, -0.12], [5.9, -0.75, 0, -0.62], [6.35, -1.45, 0, -0.64], [6.5, -1.75, 0, -0.6], [6.68, -1.52, 0, -0.15], [6.82, -1.5, 0, -0.66]],
  body: [[0, 0, 0, 0.05, 0, 0.22, 0, 0, 0], ...CLASH.flatMap((t) => [[t - 0.13, -0.05, 0, 0, 0, 0.22, 0, 0, 0], [t, 0.09, 0, 0.12, 0, 0.22, 0, 0, 0]]), [1.8, 0.05, 0.12, 0.12, 0, 0.2, 0, 0, -0.06], [2.3, 0.05, 0.12, 0.12, 0, 0.2, 0, 0, -0.06], [2.56, 0.05, -0.15, 0.12, 0, 0.2, 0, 0, 0.08], [2.75, 0.05, -0.15, 0.12, 0, 0.2, 0, 0, 0.08], [2.95, -0.05, -0.1, 0, 0, 0.18, 0, 0, 0], [3.08, 0.08, 0, 0.1, 0, 0.16, 0, 0, 0],
    [3.42, 0, 0, 0, 0, 0.08, 0, 0, 0], [4.2, 0, 0, 0, 0, 0.08, 0, 0, 0], [4.45, 0, 0.1, 0, 0, 0.1, 0, 0, -0.2], [4.6, 0, 0.12, 0, 0, 0.1, 0, 0, -0.52], [5.15, 0, 0.08, 0, 0, 0.1, 0, 0, -0.45], [5.6, 0.04, 0, 0.1, 0, 0.1, 0, 0, -0.18], [6.35, 0, 0, 0, 0, 0.1, 0, 0, 0], [6.68, -0.08, -0.1, -0.15, 0, 0.12, 0, 0, 0.04], [6.82, 0, -0.18, -0.2, 0, 0.12, 0, 0, 0.08]],
  root: [[3.4, 0, 0], [4.2, 2.6, 0]],
  events: [...CLASH.map((t) => [t, 'clash']), [2, 'crack'], [2.56, 'crack'], [3.08, 'clash'], [4.6, 'crack'], [4.62, 'swing'], [6.82, 'clash']],
};
ROLE_FILMS.mp = ROLE_FILMS.soldier; // 군사경찰도 군인과 똑같이
// 역할 공개 장면에서 몸 전체의 위치
export function filmRoot(film, t) { const [z, ry] = at(film.root, t, one); return { z, ry }; }

export class Kill {
  // killer: 죽이는 캐릭터, look·from: 당하는 사람의 스킨과 원래 위치, onEvent(이름, 위치)
  // base: 위치의 기준이 되는 물체 (없으면 죽이는 캐릭터)
  constructor(scene, killer, victimId, look, from, dur, onEvent, film = KILL, base = killer.root) {
    Object.assign(this, { killer, victimId, onEvent, film, base, t: 0, step: 0, begin: performance.now(), dur });
    this.doll = film.path ? new Character(scene, look) : null; // 혼자 하는 모션이면 없음
    this.root = this.doll?.root;
    this.from = from ? { n: V(from).add(new THREE.Vector3(0, 4, 0)), q: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), from[3] ?? 0) } : null;
    if (this.doll) this.root.rotation.order = 'YXZ';
    this.update();
  }
  get over() { return this.t >= this.film.time; }

  update() {
    const { film, base: k, doll: d } = this, PATH = film.path, EVENTS = film.events;
    const t = (this.t = Math.max(0, ((performance.now() - this.begin) / this.dur) * film.time));
    this.killer.film = film; this.killer.finish = Math.min(t, film.time);
    const events = (n) => { while (this.step < EVENTS.length && EVENTS[this.step][0] <= t) { this.onEvent(EVENTS[this.step][1], n); this.step++; } };
    if (!d) return events(this.killer.things?.spot ?? k.position);
    let i = 0;
    while (i < PATH.length - 1 && PATH[i + 1].t <= t) i++;
    const a = PATH[i], b = PATH[i + 1] ?? a, m = a === b || t < a.t ? 0 : smooth(Math.min(1, (t - a.t) / (b.t - a.t)));
    const n = a.n.clone().lerp(b.n, m), q = a.q.clone().slerp(b.q, m), limp = a.limp + (b.limp - a.limp) * m, flee = a.flee + (b.flee - a.flee) * m;
    n.applyQuaternion(k.quaternion).add(k.position); q.premultiply(k.quaternion);
    if (this.from && t < PATH[0].t) { const s = smooth(t / PATH[0].t); n.lerpVectors(this.from.n, n, s); q.slerpQuaternions(this.from.q, q, s); }
    d.root.quaternion.copy(q);
    d.root.position.copy(n).addScaledVector(new THREE.Vector3(0, 4, 0).applyQuaternion(q), -1);
    this.limbs(d, q, limp, flee, t);
    events(n);
  }

  // 늘어진 팔다리는 땅 쪽으로 처지고, 도망칠 때는 허우적거림
  limbs(d, q, limp, flee, t) {
    const down = new THREE.Vector3(0, -1, 0).applyQuaternion(q.clone().invert()), rest = new THREE.Vector3(0, -1, 0), one = new THREE.Quaternion(), swing = new THREE.Quaternion();
    for (const [name, side, amp] of [['armR', -1, 1.1], ['armL', 1, 1.1], ['legR', 1, 0.8], ['legL', -1, 0.8]]) {
      const hang = down.clone().multiplyScalar(0.7).add(rest.clone().multiplyScalar(0.45));
      hang.x += Math.sin(t * 7 + side) * 0.06 + (name.startsWith('arm') ? -side : side) * -0.14; hang.z += Math.sin(t * 6 + side * 2) * 0.08;
      one.setFromUnitVectors(rest, hang.normalize());
      const o = d[name].quaternion.copy(lying[name]).slerp(one, Math.max(limp, flee));
      if (flee > 0) o.multiply(swing.setFromEuler(new THREE.Euler((Math.sin(t * 17) * side * amp - (name.startsWith('arm') ? 0.6 : 0)) * flee, 0, 0)));
    }
    d.head.rotation.set(0.45 * limp, 0, 0.12 * limp);
  }

  end() { this.killer.finish = null; endPose(this.killer); this.doll?.dispose(); }
}
