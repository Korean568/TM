// 킬 모션을 만들 때 같이 쓰는 도구. 시간은 초, 위치는 죽이는 사람 기준: +x 왼쪽, +y 위, +z 앞
import * as THREE from 'three';

export const smooth = (t) => t * t * (3 - 2 * t);
export const V = (a) => new THREE.Vector3(...a);
export const clamp = (v) => Math.min(1, Math.max(0, v));
// a초에 0, b초에 1이 되는 값
export const ramp = (t, a, b) => smooth(clamp((t - a) / (b - a)));
// a~b초에 켜지고 c~d초에 꺼지는 값
export const during = (t, a, b, c, d) => ramp(t, a, b) * (1 - ramp(t, c, d));

// 시간표에서 지금 값을 찾음. 한 줄 = [시간, ...값]. 앞줄에서 이 줄까지 부드럽게 이어짐
export function at(rows, t, out) {
  let i = 0;
  while (i < rows.length - 1 && rows[i + 1][0] <= t) i++;
  const a = rows[i], b = rows[i + 1] ?? a, k = b === a ? 0 : smooth(clamp((t - a[0]) / (b[0] - a[0])));
  out.length = a.length - 1;
  for (let n = 1; n < a.length; n++) out[n - 1] = a[n] + (b[n] - a[n]) * k;
  return out;
}

// 당하는 사람. n: 목 위치, y: 머리 쪽, z: 얼굴 쪽, limp: 팔다리가 늘어진 정도, flee: 허우적거리는 정도
export const key = (t, n, y, z, limp, flee = 0) => {
  const Y = V(y).normalize(), Z = V(z); Z.addScaledVector(Y, -Z.dot(Y)).normalize();
  return { t, n: V(n), q: new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(Y.clone().cross(Z), Y, Z)), limp, flee };
};
export const FLAT = [[0, 1, 0]];
// 모든 킬 모션이 끝나는 자리 (서버가 시체를 놓는 곳). t초에 바닥에 닿아 한 번 튕김
export const fallen = (t) => [key(t, [-1.5, 0.55, 2.8], [-1, 0, 0], ...FLAT, 0), key(t + 0.11, [-1.5, 0.9, 2.8], [-1, 0.08, 0], ...FLAT, 0), key(t + 0.25, [-1.5, 0.55, 2.8], [-1, 0, 0], ...FLAT, 0)];

// 팔다리를 k(0~1)만큼 그 각도로 돌림
const q = new THREE.Quaternion(), e = new THREE.Euler();
export const pose = (o, x, y, z, k) => { if (k > 0) o.quaternion.slerp(q.setFromEuler(e.set(x, y, z)), k); };

// 피부(머리와 손)를 물들임. k: 0~1
export function tint(d, k, color) {
  d.dyed ??= [d.head.children[0], d.armL.children[0], d.armR.children[0]].map((m) => { m.material = m.material.clone(); return { m, was: m.material.color.clone() }; });
  for (const { m, was } of d.dyed) m.material.color.lerpColors(was, color, k * 0.85);
}

// 모션에만 나오는 물건을 죽이는 사람 자리에 놓음. make(g)가 돌려준 것이 c.things에 남고, 모션이 끝나면 치워짐
export function stage(c, make) {
  if (c.things) return c.things;
  const g = new THREE.Group();
  g.position.copy(c.root.position); g.quaternion.copy(c.root.quaternion); c.scene.add(g);
  return (c.things = { loose: [g], g, ...make(g) });
}
