// 마을 지도. 전부 축에 나란한 블록이라서 그림과 충돌 판정에 같은 데이터를 씁니다.
// 좌표 단위는 로블록스와 같은 "스터드"(캐릭터 키가 약 5).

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
patches.push({ x: 0, z: 0, w: 12, d: HALF * 2, color: '#d8c08a', tex: 'plain' });
patches.push({ x: 0, z: 0, w: HALF * 2, d: 12, color: '#d8c08a', tex: 'plain' });
patches.push({ x: 0, z: 0, w: 50, d: 50, color: '#b9bec9', tex: 'stud' });
patches.push({ x: 0, z: 0, w: 42, d: 42, color: '#d5d9e1', tex: 'stud' });
patches.push({ x: 0, z: 0, w: 14, d: 14, color: '#8f95a3', tex: 'stud' });

// ── 광장 가운데 모닥불 ─────────────────────────────────
for (let i = 0; i < 8; i++) {
  const a = (i / 8) * Math.PI * 2;
  box(Math.cos(a) * 3.1, 0, Math.sin(a) * 3.1, 1.7, 1.1, 1.7, i % 2 ? '#7d8390' : '#686e7b');
}
box(0, 0, 0, 4.4, 0.6, 1, '#7a4a24');
box(0, 0, 0, 1, 0.9, 4.4, '#8a552b');

// ── 광장 가장자리: 벤치와 가로등 ─────────────────────────
for (let rot = 0; rot < 4; rot++) {
  for (const side of [-14, 14]) {
    const seat = turn(rot, side, 23);
    const back = turn(rot, side, 24.2);
    const long = rot % 2 === 0;
    box(seat[0], 0, seat[1], long ? 7 : 2, 1.6, long ? 2 : 7, '#a86b36', { tex: 'plank' });
    box(back[0], 1.6, back[1], long ? 7 : 0.6, 2, long ? 0.6 : 7, '#8d5629', { tex: 'plank' });
  }
  const [lx, lz] = turn(rot, 23, 23);
  box(lx, 0, lz, 2, 1, 2, '#3a3f4c');
  box(lx, 1, lz, 0.7, 10, 0.7, '#2b2f3a');
  box(lx, 11, lz, 2, 2, 2, '#ffe08a', { tex: 'glow' });
  box(lx, 13, lz, 2.6, 0.5, 2.6, '#2b2f3a');
  lamps.push([lx, 11, lz]);
}

// ── 집 20채 ───────────────────────────────────────────
const WALLS = ['#f2d6a2', '#a9d3ea', '#f0a8a0', '#bfe0a8', '#d9c2ee', '#f6e08c'];
const ROOFS = ['#b23a2e', '#2f5d8a', '#7b4b2a', '#3f7d4e', '#5b3f8c', '#c2622d'];

function house(cx, cz, rot, i) {
  const wall = WALLS[i % WALLS.length];
  const roof = ROOFS[(i * 5 + 1) % ROOFS.length];
  const put = (x, y, z, w, h, d, color, opt) => {
    const [px, pz] = turn(rot, x, z);
    box(cx + px, y, cz + pz, rot % 2 ? d : w, h, rot % 2 ? w : d, color, opt);
  };
  const W = 16, D = 14, H = 9.5;

  // 창문이 뚫린 벽. along = 벽이 뻗는 축, at = 다른 축 위치, a~b = 구간
  const wallPiece = (along, at, a, b) => {
    const mid = (a + b) / 2;
    const seg = (u0, u1, y0, y1, color = wall, opt = { tex: 'plank' }, thick = 1) => {
      const u = (u0 + u1) / 2, len = u1 - u0;
      if (along === 'x') put(u, y0, at, len, y1 - y0, thick, color, opt);
      else put(at, y0, u, thick, y1 - y0, len, color, opt);
    };
    seg(a, b, 0, 3.4);
    seg(a, b, 6.6, H);
    seg(a, mid - 1.5, 3.4, 6.6);
    seg(mid + 1.5, b, 3.4, 6.6);
    seg(mid - 1.5, mid + 1.5, 3.4, 6.6, '#ffdf8f', { tex: 'glow' }, 0.3);
    seg(mid - 1.9, mid + 1.9, 3.1, 3.4, '#ffffff', { solid: false }, 1.5);
    seg(mid - 0.12, mid + 0.12, 3.4, 6.6, '#ffffff', { solid: false }, 0.5);
  };

  put(0, 0, 0, W - 0.1, 0.4, D - 0.1, '#b07b4a', { tex: 'plank' });
  put(0, 0, D / 2 + 1, 6, 0.4, 2, '#8f95a3');
  wallPiece('x', D / 2 - 0.5, -W / 2, -2.5);
  wallPiece('x', D / 2 - 0.5, 2.5, W / 2);
  put(0, 7.4, D / 2 - 0.5, 5, H - 7.4, 1, wall, { tex: 'plank' });
  put(-2.7, 0, D / 2, 0.5, 7.5, 1.3, '#ffffff', { solid: false });
  put(2.7, 0, D / 2, 0.5, 7.5, 1.3, '#ffffff', { solid: false });
  put(0, 7.4, D / 2, 5.9, 0.5, 1.3, '#ffffff', { solid: false });
  wallPiece('x', -D / 2 + 0.5, -W / 2, W / 2);
  wallPiece('z', -W / 2 + 0.5, -D / 2 + 1, D / 2 - 1);
  wallPiece('z', W / 2 - 0.5, -D / 2 + 1, D / 2 - 1);

  for (let k = 0; k < 5; k++) {
    put(0, H + k * 1.3, 0, W + 1.6, 1.3, D + 2 - k * 3.2, roof, { tex: 'stud' });
  }
  put(4.5, H + 2, -3, 2.2, 6.5, 2.2, '#8a4a3c', { tex: 'brick' });

  // 가구
  put(-5.2, 0.4, -3.6, 3.6, 1.2, 5.4, '#7a4a24');
  put(-5.2, 1.6, -3.4, 3.4, 0.6, 5, ROOFS[i % ROOFS.length]);
  put(-5.2, 1.6, -5.2, 2.6, 1, 1.4, '#ffffff');
  put(4.8, 0.4, -4, 3.4, 2.4, 3, '#a86b36', { tex: 'plank' });
  put(4.8, 2.8, -4, 0.8, 1, 0.8, '#ffe08a', { tex: 'glow' });
  put(0.3, 0.4, 0, 5, 0.06, 5, ROOFS[(i + 2) % ROOFS.length], { solid: false });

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
  patches.push({ x, z, w: 24, d: 24, color: '#a9afbb', tex: 'stud' });
  box(x, 0, z, 12, 2, 12, '#7d8390', { tex: 'brick' });
  box(x, 2, z, 9, 26, 9, '#b6785a', { tex: 'brick' });
  box(x, 28, z, 10, 1.4, 10, '#e8e2d2');
  for (const [dx, dz] of [[-4.2, -4.2], [4.2, -4.2], [-4.2, 4.2], [4.2, 4.2]]) box(x + dx, 29.4, z + dz, 1.2, 6, 1.2, '#e8e2d2');
  for (let k = 0; k < 4; k++) box(x, 35.4 + k * 1.5, z, 11.6 - k * 3, 1.5, 11.6 - k * 3, '#2f5d8a', { tex: 'stud' });
  box(x, 32.6, z, 2.4, 2.4, 2.4, '#f2c230');
  for (let rot = 0; rot < 4; rot++) {
    const [dx, dz] = turn(rot, 0, 4.62);
    clocks.push([x + dx, 23.5, z + dz, (rot * Math.PI) / 2]);
  }
  const path = [[-6.6, 6.6], [0, 6.9], [6.6, 6.6], [6.9, 0], [6.6, -6.6], [0, -6.9], [-6.6, -6.6], [-6.9, 0]];
  for (let k = 0; k < 10; k++) {
    const [dx, dz] = path[k % 8];
    box(x + dx, 2.4 + k * 2.6, z + dz, 3.6, 0.8, 3.6, '#f1c04d', { tex: 'stud' });
  }
}

// ── 북동쪽: 연못과 다리 ──────────────────────────────────
{
  const x = 56, z = -56;
  patches.push({ x, z, w: 26, d: 22, color: '#e6d3a0', tex: 'plain' });
  patches.push({ x, z, w: 22, d: 18, color: '#3fa7e0', tex: 'stud' });
  for (let k = 0; k < 7; k++) {
    const h = [0.8, 1.8, 2.7, 3.1, 2.7, 1.8, 0.8][k];
    box(x - 12 + k * 4, h - 0.8, z, 4, 0.8, 5, '#a86b36', { tex: 'plank' });
    for (const s of [-2.3, 2.3]) box(x - 12 + k * 4, h, z + s, 0.6, 2.4, 0.5, '#7a4a24');
  }
}

// ── 남동쪽: 점프맵 (대기 시간용) ───────────────────────────
{
  const colors = ['#ff595e', '#ff924c', '#ffca3a', '#8ac926', '#52b8ff', '#4267ac', '#9b5de5'];
  patches.push({ x: 56, z: 56, w: 28, d: 28, color: '#8ac7f0', tex: 'stud' });
  const steps = [
    [46, 46, 2], [51, 44.5, 4.5], [57, 45, 7], [63, 46, 9.5], [67, 51, 12], [66, 57, 14.5],
    [66, 63, 17], [60, 66, 19.5], [54, 66, 22], [48, 65, 24.5], [46, 59, 27], [49, 54, 29.5],
  ];
  steps.forEach(([x, z, y], i) => box(x, y - 1, z, 4, 1, 4, colors[i % colors.length], { tex: 'stud' }));
  box(56, 30, 56, 9, 1.4, 9, '#f2c230', { tex: 'stud' });
  box(56, 31.4, 56, 2, 1, 2, '#e8e2d2');
  box(56, 32.4, 56, 0.8, 1.4, 0.8, '#ffd43b');
  box(56, 33.8, 56, 2.2, 2.2, 2.2, '#ffd43b', { tex: 'glow' });
  box(56, 0, 56, 3, 30, 3, '#6c757d');
}

// ── 남서쪽: 묘지 ───────────────────────────────────────
{
  const x = -56, z = 56;
  patches.push({ x, z, w: 26, d: 26, color: '#6f7a5c', tex: 'stud' });
  for (let r = 0; r < 4; r++) for (let c = 0; c < 5; c++) graves.push([x - 10 + c * 5, z - 8 + r * 6]);
  for (let k = -12; k <= 12; k += 3) {
    box(x + k, 0, z + 13, 0.5, 3.4, 0.5, '#2b2f3a');
    box(x - 13, 0, z + k, 0.5, 3.4, 0.5, '#2b2f3a');
  }
  box(x, 2.5, z + 13, 25, 0.4, 0.4, '#2b2f3a');
  box(x - 13, 2.5, z, 0.4, 0.4, 25, '#2b2f3a');
}

// ── 나무 ──────────────────────────────────────────────
function tree(x, z, s, solid) {
  const greens = ['#3f9142', '#4caf50', '#357a38', '#5fb548'];
  const g = greens[Math.floor(rand() * greens.length)];
  const g2 = greens[Math.floor(rand() * greens.length)];
  box(x, 0, z, 1.8 * s, 6 * s, 1.8 * s, '#7a4a24', { solid });
  box(x, 5 * s, z, 8 * s, 3.4 * s, 8 * s, g, { tex: 'stud', solid });
  box(x, 8.4 * s, z, 5.6 * s, 2.6 * s, 5.6 * s, g2, { tex: 'stud', solid });
  box(x, 11 * s, z, 3 * s, 1.8 * s, 3 * s, g, { tex: 'stud', solid });
}
for (const [x, z] of [
  [-12.5, -36], [12.5, -36], [-12.5, 36], [12.5, 36], [-36, -12.5], [36, 12.5], [-36, 12.5], [36, -12.5],
  [-28, -73], [28, -73], [-28, 73], [28, 73], [-73, -28], [73, 28], [-73, 28], [73, -28], [-64, 30], [65, -30],
  [-36, -66], [38, -78], [-40, 78], [34, 66], [42, -44], [-43, 43], [-79, -79], [80, -78], [-79, 80], [80, 79],
]) tree(x, z, 0.85 + rand() * 0.3, true);

for (const s of [-60, 60]) {
  patches.push({ x: 0, z: s, w: 80, d: 6, color: '#d8c08a', tex: 'plain' });
  patches.push({ x: s, z: 0, w: 6, d: 80, color: '#d8c08a', tex: 'plain' });
}

// ── 해킹 기계 5대: 모두 해킹하면 탈출구가 열림 ────────────────
export const terminals = [[-32, -32], [-32, 32], [32, 32], [0, -78], [78, 0]].map(([x, z], i) => ({ x, z, face: i }));
for (const { x, z } of terminals) {
  box(x, 0, z, 5, 0.4, 5, '#3a4152', { tex: 'stud' });
  box(x, 0.4, z, 2.6, 3.2, 1.6, '#20242e');
  box(x, 3.6, z, 3.4, 2.4, 1, '#2b3140');
}

// ── 탈출구 (남쪽 끝) ────────────────────────────────────
export const exit = { x: 0, z: 84, w: 4.5, d: 3.5 }; // 이 안에 들어가면 탈출
for (const s of [-1, 1]) box(s * 6, 0, 84, 2, 12, 3, '#4a5168', { tex: 'brick' });
box(0, 10, 84, 14, 2.4, 3, '#5a6280', { tex: 'brick' });

// ── 감옥 ──────────────────────────────────────────────
export const jail = { x: 32, z: -32, r: 4.6 };
{
  const { x, z } = jail;
  box(x, 0, z, 11, 0.4, 11, '#686e7b', { tex: 'stud' });
  for (let k = -5; k <= 5; k += 1.25) for (const s of [-5, 5]) {
    box(x + k, 0.4, z + s, 0.35, 8.2, 0.35, '#2b2f3a');
    if (Math.abs(k) < 5) box(x + s, 0.4, z + k, 0.35, 8.2, 0.35, '#2b2f3a');
  }
  box(x, 8.6, z, 11, 0.6, 11, '#4a5060', { tex: 'stud' });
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
    box(k, 0, s, 1, 4, 1, '#f4efe2', { solid: false });
    box(s, 0, k, 1, 4, 1, '#f4efe2', { solid: false });
  }
}
for (const s of [-HALF, HALF]) {
  for (const y of [1.2, 2.7]) {
    box(0, y, s, HALF * 2, 0.6, 0.4, '#f4efe2', { solid: false });
    box(s, y, 0, 0.4, 0.6, HALF * 2, '#f4efe2', { solid: false });
  }
}
for (let i = 0; i < 90; i++) {
  const a = (i / 90) * Math.PI * 2 + rand() * 0.05;
  const r = 138 + rand() * 42;
  tree(Math.cos(a) * r, Math.sin(a) * r, 1.1 + rand() * 0.9, false);
}
for (let i = 0; i < 26; i++) {
  const a = (i / 26) * Math.PI * 2;
  const r = 215 + rand() * 30;
  const w = 45 + rand() * 40, h = 14 + rand() * 30;
  const x = Math.cos(a) * r, z = Math.sin(a) * r;
  box(x, 0, z, w, h, w, '#58a048', { tex: 'stud', solid: false });
  box(x, h, z, w * 0.6, h * 0.5, w * 0.6, '#6ab553', { tex: 'stud', solid: false });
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
