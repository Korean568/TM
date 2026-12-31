// 마을 지도. 전부 축에 나란한 블록이라서 그림과 충돌 판정에 같은 데이터를 씁니다.
// 좌표 단위는 캐릭터 키가 약 5가 되는 크기.
// shape는 그릴 때의 모양(cyl 기둥, ball 잎, rock 돌, gable 박공지붕, pyramid 뾰족지붕)이고, hide는 부딪히기만 하고 안 보이는 블록입니다. 부딪히는 판정은 항상 블록입니다.

export const HALF = 88; // 마을 한 변의 절반
export const boxes = []; // { x, y, z, w, h, d, color, tex, solid } — y는 바닥 높이
export const patches = []; // 바닥 색칠 { x, z, w, d, color, tex }
export const houses = []; // { x, z, rot, sign, home }
export const lamps = []; // 가로등 불빛 위치
export const graves = []; // 묘지 자리
export const clocks = []; // 시계판 위치

function box(x, y, z, w, h, d, color, opt = {}) {
  boxes.push({ x, y, z, w, h, d, color, tex: 'plain', solid: true, ...opt });
}

// 항상 같은 마을이 나오도록 씨앗이 고정된 난수를 씁니다.
let seed = 20261229;
function rand() {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 4294967296;
}

// 90도 단위 회전 (0 = 정면이 +z)
function turn(rot, x, z) {
  return [[x, z], [z, -x], [-x, -z], [-z, x]][rot];
}

// ── 바닥 ──────────────────────────────────────────────
patches.push({ x: 0, z: 0, w: 12, d: HALF * 2, color: '#8b8376', tex: 'cobble' });
patches.push({ x: 0, z: 0, w: HALF * 2, d: 12, color: '#8b8376', tex: 'cobble' });
patches.push({ x: 0, z: 0, w: 50, d: 50, color: '#6f685e', tex: 'cobble' });
patches.push({ x: 0, z: 0, w: 42, d: 42, color: '#b0a694', tex: 'paving' });
patches.push({ x: 0, z: 0, w: 14, d: 14, color: '#7a7267', tex: 'cobble' });

// ── 광장 가운데 모닥불 ─────────────────────────────────
for (let i = 0; i < 8; i++) {
  const a = (i / 8) * Math.PI * 2;
  box(Math.cos(a) * 3.1, 0, Math.sin(a) * 3.1, 1.7, 1.1, 1.7, i % 2 ? '#77716a' : '#5f5a55', { shape: 'rock' });
}
box(0, 0, 0, 4.4, 0.6, 1, '#4a2f1d', { tex: 'plank' });
box(0, 0, 0, 1, 0.9, 4.4, '#553620', { tex: 'plank' });

// ── 광장 가장자리: 벤치와 가로등 ─────────────────────────
for (let rot = 0; rot < 4; rot++) {
  for (const side of [-14, 14]) {
    const seat = turn(rot, side, 23);
    const back = turn(rot, side, 24.2);
    const long = rot % 2 === 0;
    box(seat[0], 0, seat[1], long ? 7 : 2, 1.6, long ? 2 : 7, '#6e4626', { tex: 'plank' });
    box(back[0], 1.6, back[1], long ? 7 : 0.6, 2, long ? 0.6 : 7, '#5e3a1f', { tex: 'plank' });
  }
  const [lx, lz] = turn(rot, 23, 23);
  box(lx, 0, lz, 2, 1, 2, '#24262a', { shape: 'cyl' });
  box(lx, 1, lz, 0.7, 10, 0.7, '#1f2125', { shape: 'cyl' });
  box(lx, 11, lz, 2, 2, 2, '#ffd58a', { tex: 'glow', shape: 'cyl' });
  box(lx, 13, lz, 2.6, 0.5, 2.6, '#1f2125', { shape: 'cyl' })
  box(lx, 13.5, lz, 2.4, 1.2, 2.4, '#1f2125', { shape: 'pyramid', solid: false });
  lamps.push([lx, 11, lz]);
}

// ── 집 20채 ───────────────────────────────────────────
const WALLS = [['#9a5240', 'brick'], ['#c2b190', 'plaster'], ['#7b4234', 'brick'], ['#98a094', 'plaster'], ['#ad7a55', 'brick'], ['#b59c86', 'plaster']];
const ROOFS = ['#4a505a', '#5a4038', '#6b362c', '#46524c', '#554b46', '#3b4048'];
const CLOTH = ['#7a2230', '#2f4a5c', '#6b5530', '#37513f', '#4b3a58', '#8a5a2c'];
const SHUTTERS = ['#2f3f38', '#3a2a22', '#2d3644', '#4a2024'], TRIM = '#d8ccb4';

function house(cx, cz, rot, i) {
  const [wall, skin] = WALLS[i % WALLS.length], shutter = SHUTTERS[i % SHUTTERS.length];
  const roof = ROOFS[(i * 5 + 1) % ROOFS.length];
  const put = (x, y, z, w, h, d, color, opt) => {
    const [px, pz] = turn(rot, x, z);
    box(cx + px, y, cz + pz, rot % 2 ? d : w, h, rot % 2 ? w : d, color, opt);
  };
  const W = 16, D = 14, H = 9.5;

  // 창문이 뚫린 벽. along = 벽이 뻗는 축, at = 다른 축 위치, a~b = 구간
  const wallPiece = (along, at, a, b) => {
    const mid = (a + b) / 2;
    const seg = (u0, u1, y0, y1, color = wall, opt = { tex: skin }, thick = 1) => {
      const u = (u0 + u1) / 2, len = u1 - u0;
      if (along === 'x') put(u, y0, at, len, y1 - y0, thick, color, opt);
      else put(at, y0, u, thick, y1 - y0, len, color, opt);
    };
    seg(a, b, 0, 3.4);
    seg(a, b, 6.6, H);
    seg(a, mid - 1.5, 3.4, 6.6);
    seg(mid + 1.5, b, 3.4, 6.6);
    seg(mid - 1.5, mid + 1.5, 3.4, 6.6, '#ffcf7a', { tex: 'glow' }, 0.3);
    seg(mid - 1.9, mid + 1.9, 3.1, 3.4, TRIM, { solid: false }, 1.5);
    seg(mid - 1.9, mid + 1.9, 6.6, 7.05, TRIM, { solid: false }, 1.3);
    seg(mid - 0.1, mid + 0.1, 3.4, 6.6, '#2b2420', { solid: false }, 0.5);
    seg(mid - 1.5, mid + 1.5, 4.9, 5.08, '#2b2420', { solid: false }, 0.5);
    for (const s of [-1, 1]) { const u = mid + s * 2.12; seg(u - 0.55, u + 0.55, 3.4, 6.6, shutter, { tex: 'plank', solid: false }, 1.2); }
    seg(a, b, 0, 0.9, '#7d766c', { tex: 'stone', solid: false }, 1.2);
  };

  put(0, 0, 0, W - 0.1, 0.4, D - 0.1, '#7d5432', { tex: 'plank' });
  put(0, 0, D / 2 + 1, 6, 0.4, 2, '#8a8276', { tex: 'stone' });
  wallPiece('x', D / 2 - 0.5, -W / 2, -2.5);
  wallPiece('x', D / 2 - 0.5, 2.5, W / 2);
  put(0, 7.4, D / 2 - 0.5, 5, H - 7.4, 1, wall, { tex: skin });
  put(-2.7, 0, D / 2, 0.5, 7.5, 1.3, TRIM, { solid: false });
  put(2.7, 0, D / 2, 0.5, 7.5, 1.3, TRIM, { solid: false });
  put(0, 7.4, D / 2, 5.9, 0.5, 1.3, TRIM, { solid: false });
  wallPiece('x', -D / 2 + 0.5, -W / 2, W / 2);
  wallPiece('z', -W / 2 + 0.5, -D / 2 + 1, D / 2 - 1);
  wallPiece('z', W / 2 - 0.5, -D / 2 + 1, D / 2 - 1);

  for (let k = 0; k < 5; k++) {
    put(0, H + k * 1.3, 0, W + 1.6, 1.3, D + 2 - k * 3.2, roof, { hide: true });
  }
  put(0, H - 0.4, 0, W + 1.6, 7.4, D + 2.8, roof, { tex: 'shingle', shape: 'gable', axis: rot % 2 ? 'z' : 'x', end: wall, solid: false });
  put(4.5, H + 2, -3, 2.2, 6.5, 2.2, '#7a4234', { tex: 'brick' });

  // 가구
  put(-5.2, 0.4, -3.6, 3.6, 1.2, 5.4, '#4f311c', { tex: 'plank' });
  put(-5.2, 1.6, -3.4, 3.4, 0.6, 5, CLOTH[i % CLOTH.length]);
  put(-5.2, 1.6, -5.2, 2.6, 1, 1.4, '#e4dac6');
  put(4.8, 0.4, -4, 3.4, 2.4, 3, '#6e4626', { tex: 'plank' });
  put(4.8, 2.8, -4, 0.8, 1, 0.8, '#ffd58a', { tex: 'glow', shape: 'cyl' });
  put(0.3, 0.4, 0, 5, 0.06, 5, CLOTH[(i + 2) % CLOTH.length], { solid: false });

  const [sx, sz] = turn(rot, 0, D / 2 + 0.72);
  const [hx, hz] = turn(rot, 0.3, 0);
  houses.push({
    x: cx, z: cz, rot,
    sign: [cx + sx, 8.65, cz + sz],
    home: [cx + hx, 0.4, cz + hz, (rot * Math.PI) / 2],
  });
}
{
  let i = 0;
  for (let rot = 0; rot < 4; rot++) {
    for (const off of [-25, 0, 25]) {
      const [x, z] = turn(rot, off, -46);
      house(x, z, rot, i++);
    }
  }
  // 뒷골목: 앞줄 집들 사이로 보이는 바깥쪽 집 8채
  for (let rot = 0; rot < 4; rot++) {
    for (const off of [-12.5, 12.5]) {
      const [x, z] = turn(rot, off, -74);
      house(x, z, rot, i++);
    }
  }
}

// ── 북서쪽: 시계탑 (바깥 발판을 타고 올라갈 수 있음) ──────────
{
  const x = -56, z = -56;
  patches.push({ x, z, w: 24, d: 24, color: '#a79d8c', tex: 'paving' });
  box(x, 0, z, 12, 2, 12, '#8a8276', { tex: 'stone' });
  box(x, 2, z, 9, 26, 9, '#8a4c3c', { tex: 'brick' });
  box(x, 28, z, 10, 1.4, 10, '#cfc3aa', { tex: 'stone' });
  for (const [dx, dz] of [[-4.2, -4.2], [4.2, -4.2], [-4.2, 4.2], [4.2, 4.2]]) box(x + dx, 29.4, z + dz, 1.2, 6, 1.2, '#cfc3aa', { shape: 'cyl' });
  for (let k = 0; k < 4; k++) box(x, 35.4 + k * 1.5, z, 11.6 - k * 3, 1.5, 11.6 - k * 3, '#46524c', { hide: true });
  box(x, 35.4, z, 12.4, 10, 12.4, '#46524c', { tex: 'shingle', shape: 'pyramid', solid: false });
  box(x, 32.6, z, 2.4, 2.4, 2.4, '#a8853a', { shape: 'cyl' });
  for (let rot = 0; rot < 4; rot++) {
    const [dx, dz] = turn(rot, 0, 4.62);
    clocks.push([x + dx, 23.5, z + dz, (rot * Math.PI) / 2]);
  }
  const path = [[-6.6, 6.6], [0, 6.9], [6.6, 6.6], [6.9, 0], [6.6, -6.6], [0, -6.9], [-6.6, -6.6], [-6.9, 0]];
  for (let k = 0; k < 10; k++) {
    const [dx, dz] = path[k % 8];
    box(x + dx, 2.4 + k * 2.6, z + dz, 3.6, 0.8, 3.6, '#a39783', { tex: 'stone' });
  }
}

// ── 북동쪽: 연못과 다리 ──────────────────────────────────
{
  const x = 56, z = -56;
  patches.push({ x, z, w: 26, d: 22, color: '#8a8276', tex: 'cobble' });
  patches.push({ x, z, w: 22, d: 18, color: '#3f6672', tex: 'water' });
  for (let k = 0; k < 7; k++) {
    const h = [0.8, 1.8, 2.7, 3.1, 2.7, 1.8, 0.8][k];
    box(x - 12 + k * 4, h - 0.8, z, 4, 0.8, 5, '#6e4626', { tex: 'plank' });
    for (const s of [-2.3, 2.3]) box(x - 12 + k * 4, h, z + s, 0.6, 2.4, 0.5, '#24262a');
  }
}

// ── 남동쪽: 공사장 발판 오르기 (대기 시간용) ───────────────────────────
{
  const colors = ['#8a6238', '#74502c', '#7d5a36'];
  patches.push({ x: 56, z: 56, w: 28, d: 28, color: '#7d7466', tex: 'cobble' });
  const steps = [
    [46, 46, 2], [51, 44.5, 4.5], [57, 45, 7], [63, 46, 9.5], [67, 51, 12], [66, 57, 14.5],
    [66, 63, 17], [60, 66, 19.5], [54, 66, 22], [48, 65, 24.5], [46, 59, 27], [49, 54, 29.5],
  ];
  steps.forEach(([x, z, y], i) => {
    box(x, y - 1, z, 4, 1, 4, colors[i % colors.length], { tex: 'plank' });
    box(x, y - 0.75, z, 4.12, 0.5, 4.12, '#26282c', { solid: false });
    box(x, 0, z, 0.5, y - 1, 0.5, '#26282c', { shape: 'cyl', solid: false });
  });
  box(56, 30, 56, 9, 1.4, 9, '#74502c', { tex: 'plank' });
  box(56, 31.4, 56, 2, 1, 2, '#24262a', { shape: 'cyl' });
  box(56, 32.4, 56, 0.8, 1.4, 0.8, '#24262a', { shape: 'cyl' });
  box(56, 33.8, 56, 2.2, 2.2, 2.2, '#ffd58a', { tex: 'glow', shape: 'cyl' });
  box(56, 0, 56, 3, 30, 3, '#3a3d42', { shape: 'cyl' });
}

// ── 남서쪽: 묘지 ───────────────────────────────────────
{
  const x = -56, z = 56;
  patches.push({ x, z, w: 26, d: 26, color: '#5d6048', tex: 'grass' });
  for (let r = 0; r < 4; r++) for (let c = 0; c < 5; c++) graves.push([x - 10 + c * 5, z - 8 + r * 6]);
  for (let k = -12; k <= 12; k += 3) {
    box(x + k, 0, z + 13, 0.5, 3.4, 0.5, '#1f2125', { shape: 'cyl' });
    box(x - 13, 0, z + k, 0.5, 3.4, 0.5, '#1f2125', { shape: 'cyl' });
  }
  box(x, 2.5, z + 13, 25, 0.4, 0.4, '#1f2125');
  box(x - 13, 2.5, z, 0.4, 0.4, 25, '#1f2125');
}

// ── 나무 ──────────────────────────────────────────────
function tree(x, z, s, solid) {
  const leaves = ['#66703c', '#8a6a2e', '#9a5b2c', '#59653a'];
  const g = leaves[Math.floor(rand() * leaves.length)];
  const g2 = leaves[Math.floor(rand() * leaves.length)];
  box(x, 0, z, 1.8 * s, 6 * s, 1.8 * s, '#4a3626', { solid, shape: 'cyl' });
  if (solid) for (const [y, w, h] of [[5, 8, 3.4], [8.4, 5.6, 2.6], [11, 3, 1.8]]) box(x, y * s, z, w * s, h * s, w * s, g, { hide: true });
  const a = x * 1.7 + z * 2.3, leaf = (dx, y, dz, w, h, c) => box(x + dx * s, y * s, z + dz * s, w * s, h * s, w * s, c, { tex: 'leaf', shape: solid ? 'ball' : 'far', solid: false });
  leaf(0, 4.6, 0, 8.6, 7, g);
  leaf(Math.cos(a) * 1.6, 7.6, Math.sin(a) * 1.6, 6.2, 5.4, g2);
  leaf(-Math.cos(a) * 2.2, 5.4, -Math.sin(a) * 2.2, 5.6, 4.6, g);
}
for (const [x, z] of [
  [-12.5, -36], [12.5, -36], [-12.5, 36], [12.5, 36], [-36, -12.5], [36, 12.5], [-36, 12.5], [36, -12.5],
  [-28, -73], [28, -73], [-28, 73], [28, 73], [-73, -28], [73, 28], [-73, 28], [73, -28], [-64, 30], [65, -30],
  [-36, -66], [38, -78], [-40, 78], [34, 66], [42, -44], [-43, 43], [-79, -79], [80, -78], [-79, 80], [80, 79],
]) tree(x, z, 0.85 + rand() * 0.3, true);

for (const s of [-60, 60]) {
  patches.push({ x: 0, z: s, w: 80, d: 6, color: '#8b8376', tex: 'cobble' });
  patches.push({ x: s, z: 0, w: 6, d: 80, color: '#8b8376', tex: 'cobble' });
}

// ── 해킹 기계 15대: 모두 해킹하면 탈출구가 열림 ────────────────
export const terminals = [
  [-32, -32], [-32, 32], [32, 32], [0, -78], [78, 0], [-60, 0], [0, 60], [34, -60],
  [70, -70], [-80, 70], [-80, -68], [68, 80], [72, 40], [-40, -80], [-38, 68],
].map(([x, z], i) => ({ x, z, face: i }));
for (const { x, z } of terminals) {
  box(x, 0, z, 5, 0.4, 5, '#8a8276', { tex: 'stone' });
  box(x, 0.4, z, 2.6, 3.2, 1.6, '#4a3020', { tex: 'plank' });
  box(x, 3.6, z, 3.4, 2.4, 1, '#2a2420');
}

// ── 탈출구 (남쪽 끝) ────────────────────────────────────
export const exit = { x: 0, z: 84, w: 4.5, d: 3.5 }; // 이 안에 들어가면 탈출
for (const s of [-1, 1]) box(s * 6, 0, 84, 2, 12, 3, '#7a4234', { tex: 'brick' });
box(0, 10, 84, 14, 2.4, 3, '#7a4234', { tex: 'brick' });

// ── 감옥 ──────────────────────────────────────────────
export const jail = { x: 32, z: -32, r: 4.6 };
{
  const { x, z } = jail;
  box(x, 0, z, 11, 0.4, 11, '#7d766c', { tex: 'stone' });
  for (let k = -5; k <= 5; k += 1.25) for (const s of [-5, 5]) {
    box(x + k, 0.4, z + s, 0.35, 8.2, 0.35, '#1f2125', { shape: 'cyl' });
    if (Math.abs(k) < 5) box(x + s, 0.4, z + k, 0.35, 8.2, 0.35, '#1f2125', { shape: 'cyl' });
  }
  box(x, 8.6, z, 11, 0.6, 11, '#2a2d32');
}
export const jailSpot = (i) => [jail.x + (i % 3 - 1) * 2.6, 0.4, jail.z + (Math.floor(i / 3) % 3 - 1) * 2.6, Math.PI];

// 밤에는 집 안에서만 움직일 수 있음
export function clampHome(seat, x, z) {
  const h = houses[seat], [lx, lz] = turn((4 - h.rot) % 4, x - h.x, z - h.z);
  const c = (v, m) => Math.min(m, Math.max(-m, v));
  const [wx, wz] = turn(h.rot, c(lx, 6.1), c(lz, 5.1));
  return [h.x + wx, h.z + wz];
}

// ── 울타리와 바깥 풍경 (갈 수 없는 곳) ──────────────────────
for (let k = -HALF; k <= HALF; k += 8) {
  for (const s of [-HALF, HALF]) {
    box(k, 0, s, 1.2, 4.4, 1.2, '#7a4234', { tex: 'brick', solid: false });
    box(s, 0, k, 1.2, 4.4, 1.2, '#7a4234', { tex: 'brick', solid: false });
  }
}
for (const s of [-HALF, HALF]) {
  for (const y of [1.2, 2.7]) {
    box(0, y, s, HALF * 2, 0.6, 0.4, '#1f2125', { solid: false });
    box(s, y, 0, 0.4, 0.6, HALF * 2, '#1f2125', { solid: false });
  }
}
for (let i = 0; i < 90; i++) {
  const a = (i / 90) * Math.PI * 2 + rand() * 0.05;
  const r = 138 + rand() * 42;
  tree(Math.cos(a) * r, Math.sin(a) * r, 1.1 + rand() * 0.9, false);
}
// 멀리 보이는 도시의 빌딩들. 위로 갈수록 좁아짐
for (let i = 0; i < 64; i++) {
  const a = (i / 64) * Math.PI * 2 + rand() * 0.05, r = 192 + rand() * 60;
  const w = 17 + rand() * 16, d = 17 + rand() * 16, h = 26 + rand() * 46;
  const x = Math.cos(a) * r, z = Math.sin(a) * r, color = ['#5c4a42', '#4d4a4c', '#665548', '#45484f'][i % 4], opt = { tex: 'facade', solid: false };
  box(x, 0, z, w, h, d, color, opt);
  if (i % 3) box(x, h, z, w * 0.68, h * 0.35, d * 0.68, color, opt);
  if (i % 3 === 1) box(x, h * 1.35, z, w * 0.4, h * 0.22, d * 0.4, color, { tex: 'plaster', shape: 'pyramid', solid: false });
}

export const colliders = boxes.filter((b) => b.solid).map((b) => ({
  x0: b.x - b.w / 2, x1: b.x + b.w / 2,
  y0: b.y, y1: b.y + b.h,
  z0: b.z - b.d / 2, z1: b.z + b.d / 2,
}));

// 광장에 둥글게 서는 자리 [x, y, z, 방향]
export function plazaSpot(i, n, r = 13) {
  const a = (i / Math.max(n, 1)) * Math.PI * 2;
  return [Math.sin(a) * r, 0, Math.cos(a) * r, a + Math.PI];
}
