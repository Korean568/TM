// 봇이 벽을 피해 다니는 길 찾기 (격자 너비 우선 탐색)
import { HALF, colliders } from '../shared/map.js';

const S = 1.5, N = Math.floor((HALF * 2) / S), R = 1.05;
const at = (v) => Math.min(N - 1, Math.max(0, Math.floor((v + HALF) / S)));
const mid = (i) => (i + 0.5) * S - HALF;
let grid = null;

function build() {
  grid = new Uint8Array(N * N);
  for (const c of colliders) {
    if (c.y1 <= 0.5 || c.y0 >= 5) continue;
    for (let z = at(c.z0 - R); z <= at(c.z1 + R); z++) for (let x = at(c.x0 - R); x <= at(c.x1 + R); x++) {
      if (mid(x) > c.x0 - R && mid(x) < c.x1 + R && mid(z) > c.z0 - R && mid(z) < c.z1 + R) grid[z * N + x] = 1;
    }
  }
  for (let i = 0; i < N; i++) grid[i] = grid[i * N] = grid[(N - 1) * N + i] = grid[i * N + N - 1] = 1;
}

function open(x, z) { // 막힌 칸이면 가장 가까운 빈칸
  for (let r = 0; r < 8; r++) for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
    const a = x + dx, b = z + dz;
    if (Math.max(Math.abs(dx), Math.abs(dz)) === r && a >= 0 && b >= 0 && a < N && b < N && !grid[b * N + a]) return b * N + a;
  }
  return -1;
}

const from = new Int32Array(N * N), queue = new Int32Array(N * N);
export function findPath(x0, z0, x1, z1) {
  if (!grid) build();
  const a = open(at(x0), at(z0)), b = open(at(x1), at(z1));
  if (a < 0 || b < 0) return null;
  from.fill(-1);
  from[b] = b; queue[0] = b;
  for (let h = 0, t = 1; h < t; h++) {
    const c = queue[h];
    if (c === a) break;
    const x = c % N, z = (c - x) / N;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const n = (z + dz) * N + x + dx;
      if (grid[n] || from[n] >= 0 || (dx && dz && (grid[c + dx] || grid[c + dz * N]))) continue;
      from[n] = c; queue[t++] = n;
    }
  }
  if (from[a] < 0) return null;
  const path = [];
  for (let c = a; c !== b; c = from[c]) path.push([mid(c % N), mid(Math.floor(c / N))]);
  path.push([mid(b % N), mid(Math.floor(b / N))]);
  // 곧장 갈 수 있으면 중간 점을 건너뜀
  const out = [];
  for (let i = 0; i < path.length;) {
    let j = Math.min(path.length - 1, i + 12);
    while (j > i + 1 && !clear(path[i], path[j])) j--;
    out.push(path[j]);
    if (j === path.length - 1) break;
    i = Math.max(j, i + 1);
  }
  return out;
}
function clear([ax, az], [bx, bz]) {
  const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.5);
  for (let i = 0; i <= n; i++) if (grid[at(az + ((bz - az) * i) / n) * N + at(ax + ((bx - ax) * i) / n)]) return false;
  return true;
}

export function floorAt(x, z) {
  let y = 0;
  for (const c of colliders) if (c.y1 <= 0.5 && x > c.x0 && x < c.x1 && z > c.z0 && z < c.z1) y = Math.max(y, c.y1);
  return y;
}

// 두 점 사이에 벽이 없는지
export function sees(a, b) {
  const o = [a[0], a[1], a[2]], d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  for (const c of colliders) {
    let t0 = 0, t1 = 0.98;
    const lo = [c.x0, c.y0, c.z0], hi = [c.x1, c.y1, c.z1];
    for (let i = 0; i < 3 && t0 <= t1; i++) {
      if (Math.abs(d[i]) < 1e-6) { if (o[i] < lo[i] || o[i] > hi[i]) t0 = 2; continue; }
      const p = (lo[i] - o[i]) / d[i], q = (hi[i] - o[i]) / d[i];
      t0 = Math.max(t0, Math.min(p, q)); t1 = Math.min(t1, Math.max(p, q));
    }
    if (t0 <= t1) return false;
  }
  return true;
}
