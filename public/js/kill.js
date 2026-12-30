// 칼 킬 모션 (사용자가 영상으로 보여 준 동작): 칼로 쳐서 날림 → 도망가려는 사람의 목덜미를 잡음 → 들어서 세 번 찌름 → 던짐.
// 시간은 초. 전체 길이는 shared/acts.js의 KILL_TIME. 위치는 죽이는 사람 기준: +x 왼쪽, +y 위, +z 앞
import * as THREE from 'three';
import { KILL_TIME } from 'shared/acts.js';
import { Character } from './character.js';

const smooth = (t) => t * t * (3 - 2 * t);
const V = (a) => new THREE.Vector3(...a);

// 시간표에서 지금 값을 찾음. 한 줄 = [시간, ...값]. 앞줄에서 이 줄까지 부드럽게 이어짐
function at(rows, t, out) {
  let i = 0;
  while (i < rows.length - 1 && rows[i + 1][0] <= t) i++;
  const a = rows[i], b = rows[i + 1] ?? a, k = b === a ? 0 : smooth(Math.min(1, Math.max(0, (t - a[0]) / (b[0] - a[0]))));
  for (let n = 1; n < a.length; n++) out[n - 1] = a[n] + (b[n] - a[n]) * k;
  return out;
}

const UP = [-2.75, 0, -0.5], IN = [-1.45, 0, 1]; // 칼을 치켜듦, 앞의 사람을 찌름
const STABS = [4.75, 5.7, 6.7];
const stabs = STABS.flatMap((s) => [[s - 0.17, ...UP], [s, ...IN], [s + 0.22, ...IN], [s + 0.4, ...UP]]);
const ARM_R = [[0, -0.75, 0, -0.12], [0.35, -2.6, 0, -0.6], [0.47, -2.6, 0, -0.6], [0.62, -1.2, 0, 1.1], [0.8, -0.9, 0, 1], [1.1, 0.1, 0, -0.2], [1.75, 0.1, 0, -0.15], [2.35, 0.55, 0, -0.35], [2.95, 0.5, 0, -0.35], [3.4, 0.4, 0, -0.5], [4.2, 0.4, 0, -0.5], [4.45, ...UP], ...stabs, [7.3, 0.15, 0, -0.35], [KILL_TIME, 0, 0, -0.12]];
const ARM_L = [[0, -0.2, 0, 0.1], [0.45, -0.7, 0, 0.4], [0.62, 0.4, 0, 0.5], [1.1, 0, 0, 0.12], [1.75, 0, 0, 0.12], [2.4, -1.75, 0, 0], [2.95, -1.75, 0, 0], [3.4, -1.15, 0, 0.1], [4.25, -1.15, 0, 0.1], [4.55, -1.6, 0, 0.12], [7.2, -1.6, 0, 0.12], [7.45, -3.05, 0, 0.05], [7.68, -3.2, 0, 0.05], [7.95, -0.7, 0, 0.1], [8.2, 0, 0, 0.1], [8.6, 0, 0, 0.1], [8.75, -1.1, 0, 0.15], [8.85, -0.75, 0, 0.15], [8.95, -1.1, 0, 0.15], [9.05, -0.75, 0, 0.15], [9.25, 0, 0, 0.1]];
// 허리 숙이기, 허리 비틀기, 고개, 앞으로 내딛기, 다리 벌리기
const BODY = [[0, 0, 0, 0, 0, 0.05], [0.4, -0.05, -0.55, 0, 0, 0.12], [0.62, 0.2, 0.6, 0, 0.3, 0.16], [1, 0.05, 0, 0.1, 0.2, 0.1], [1.75, 0.05, 0, 0.15, 0.2, 0.1], [2.4, 0.95, -0.25, -0.5, 2.1, 0.22], [2.95, 0.95, -0.25, -0.45, 2, 0.22], [3.4, 0.12, -0.1, 0.15, 0, 0.2], [4.2, 0, 0, 0.2, 0, 0.2],
  ...STABS.flatMap((s) => [[s - 0.17, -0.06, -0.35, 0.1, 0, 0.2], [s, 0.16, 0.45, 0.15, 0, 0.2], [s + 0.22, 0.16, 0.45, 0.15, 0, 0.2]]), [7.2, 0, 0, 0, 0, 0.2], [7.45, -0.14, 0, -0.2, 0, 0.18], [7.68, -0.18, -0.1, -0.25, 0, 0.18], [7.95, 0.6, 0.2, 0.1, 0.2, 0.18], [8.4, 0.1, 0, 0.3, 0, 0.08], [9, 0, 0, 0.1, 0, 0.05], [KILL_TIME, 0, 0, 0, 0, 0.05]];

const arm = [], body = [];
export function killerPose(c, t) {
  const k = Math.min(1, t / 0.12, Math.max(0, (KILL_TIME - t) / 0.25));
  const set = (o, x, y, z) => { const r = o.rotation; r.set(r.x + (x - r.x) * k, r.y + (y - r.y) * k, r.z + (z - r.z) * k); };
  at(BODY, t, body);
  set(c.waist, body[0], body[1], 0); set(c.head, body[2], -body[1] * 0.8, 0);
  set(c.armR, ...at(ARM_R, t, arm)); set(c.armL, ...at(ARM_L, t, arm));
  set(c.legL, body[3] * -0.12, 0, body[4]); set(c.legR, body[3] * 0.22, 0, -body[4]);
  c.body.position.z = body[3] * k;
  if (c.prop) c.prop.rotation.x = (Math.PI / 2) * smooth(Math.min(1, Math.max(0, (t - 4.3) / 0.2))) * (1 - smooth(Math.min(1, Math.max(0, (t - 7.1) / 0.2)))); // 찌를 때는 칼끝이 앞으로
}
export function endPose(c) { c.body.position.z = 0; if (c.prop) c.prop.rotation.x = 0; }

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

export class Kill {
  // killer: 죽이는 캐릭터, look·from: 당하는 사람의 스킨과 원래 위치, onEvent(이름, 위치)
  constructor(scene, killer, victimId, look, from, dur, onEvent) {
    Object.assign(this, { killer, victimId, onEvent, t: 0, step: 0, begin: performance.now(), dur });
    this.doll = new Character(scene, look);
    this.root = this.doll.root;
    this.from = from ? { n: V(from).add(new THREE.Vector3(0, 4, 0)), q: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), from[3] ?? 0) } : null;
    this.doll.root.rotation.order = 'YXZ';
    this.update();
  }
  get over() { return this.t >= KILL_TIME; }

  update() {
    const t = (this.t = ((performance.now() - this.begin) / this.dur) * KILL_TIME), k = this.killer.root, d = this.doll;
    this.killer.finish = Math.min(t, KILL_TIME);
    let i = 0;
    while (i < PATH.length - 1 && PATH[i + 1].t <= t) i++;
    const a = PATH[i], b = PATH[i + 1] ?? a, m = a === b || t < a.t ? 0 : smooth(Math.min(1, (t - a.t) / (b.t - a.t)));
    const n = a.n.clone().lerp(b.n, m), q = a.q.clone().slerp(b.q, m), limp = a.limp + (b.limp - a.limp) * m, flee = a.flee + (b.flee - a.flee) * m;
    n.applyQuaternion(k.quaternion).add(k.position); q.premultiply(k.quaternion);
    if (this.from && t < PATH[0].t) { const s = smooth(t / PATH[0].t); n.lerpVectors(this.from.n, n, s); q.slerpQuaternions(this.from.q, q, s); }
    d.root.quaternion.copy(q);
    d.root.position.copy(n).addScaledVector(new THREE.Vector3(0, 4, 0).applyQuaternion(q), -1);
    this.limbs(d, q, limp, flee, t);
    while (this.step < EVENTS.length && EVENTS[this.step][0] <= t) { this.onEvent(EVENTS[this.step][1], n); this.step++; }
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

  end() { this.killer.finish = null; endPose(this.killer); this.doll.dispose(); }
}
