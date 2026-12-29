// 걷기·뛰기 모션 — "피싱 시뮬레이터"(낚시 게임)의 animChar를 그대로 옮긴 것.
// 수영과 낚싯대 자세만 뺐고 숫자는 같습니다. 바꿀 때는 두 게임을 같이 맞춰 주세요.
//
// 한 주기를 16칸으로 나눈 한쪽 다리의 각도(도, +앞 -뒤)와 들어 올린 높이. 반대쪽 다리는 8칸 늦게 같은 동작.
// 팔은 같은 쪽 다리와 반대로, 다리보다 살짝 늦게 따라옵니다. 걸을 때 상체는 똑바로, 달릴 때는 23도쯤 숙입니다.

const rad = (a) => a.map((v) => (v * Math.PI) / 180);
const M = {
  thigh: rad([-10, -18, -33, -42, -51, -56, -58, -24, 8, 12, 14, 20, 21, 16, 6, -2]),
  lift: [0, 0, 0, 0, 0, 0, 0.05, 0.35, 0.5, 0.4, 0.25, 0.12, 0.05, 0, 0, 0],
  runThigh: rad([-4, -12, -28, -43, -57, -69, -78, -42, 16, 36, 42, 40, 34, 24, 14, 5]),
  runLift: [0, 0, 0, 0, 0, 0, 0.05, 0.32, 0.5, 0.5, 0.42, 0.3, 0.2, 0.1, 0, 0],
  walkRate: 8, runRate: 8.6, arm: 0.72, runArm: 0.98, armOut: 0.16, armIn: 0.08, runArmIn: 0.4,
  twist: 0.4, runTwist: 0.42, lag: 0.24, lean: 0, runLean: 0.4, sway: 0, runSway: 0.1,
};

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, k) => a + (b - a) * k;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// 꺾이는 곳 없이 매끈하게 이어지는 곡선
const curve = (a, p) => {
  const n = a.length, x = ((((p / (Math.PI * 2)) % 1) + 1) % 1) * n, i = Math.floor(x), t = x - i, u = 1 - t;
  const g = (k) => a[(i + k + n) % n];
  return ((u * u * u * g(-1) + (3 * t * t * t - 6 * t * t + 4) * g(0) + (3 * u * u * u - 6 * u * u + 4) * g(1) + t * t * t * g(2)) / 6) * 1.06;
};
const smax = (a, b) => (a + b + Math.sqrt((a - b) * (a - b) + 0.012)) / 2;
const swing = (p) => { const s = Math.sin(p + 0.374); return s * (1.36 - 0.36 * s * s); }; // 끝에서 천천히, 가운데서 빠르게

// 감정 표현. a 앞뒤(-가 앞·위) z 벌림(오른팔 +가 안쪽) l 다리 들기 tw 비틀기 hop 뛰기 hx 고개
export const EMOTES = {
  1: (t, a) => { t.aR = -2.75; t.zR = -0.2 + Math.sin(a * 10) * 0.4; t.hx = -0.05; },
  2: (t, a) => {
    const s = Math.sin(a * 6.5);
    t.tw = s * 0.45; t.aR = -1.5 - s * 1.3; t.aL = -1.5 + s * 1.3; t.zR = -0.35; t.zL = 0.35;
    t.lR = Math.max(0, s) * 0.35; t.lL = Math.max(0, -s) * 0.35; t.hop = Math.abs(Math.cos(a * 6.5)) * 0.22; t.hx = Math.sin(a * 13) * 0.1;
  },
  3: (t, a) => { t.aR = -1.57 + Math.sin(a * 6) * 0.05; t.zR = 0; t.ux = 0.06; },
};

export const newMotion = () => ({ ph: 0, mv: 0, rn: 0, land: 0, airT: 0, seed: Math.random() * 9, b: {}, emT: 0 });

// c = { body, waist, head, armR, armL, legR, legL, m: newMotion() }
export function animChar(c, dt, { speed = 0, air = false, vy = 0, turn = 0, emote = 0 } = {}) {
  const s = c.m, ex = (r) => 1 - Math.exp(-dt * r);
  const mv = (s.mv = lerp(s.mv, air ? 0 : Math.min(1, speed / 11), ex(12)));
  const rn = (s.rn = lerp(s.rn, smooth(15, 24, speed), ex(8))), idle = 1 - mv;
  s.ph += dt * (speed > 0.4 ? lerp(M.walkRate, M.runRate, rn) * clamp(speed / 13, 0.45, 1) : 0);
  if (air) { if (!s.wasAir) s.airT = vy > 0 ? 0 : 0.3; s.airT += dt; } else if (s.wasAir) s.land = 1;
  s.wasAir = air;
  s.land = Math.max(0, s.land - dt * 4.5);

  const p = s.ph, arm = lerp(M.arm, M.runArm, rn), leg = (a, b, x) => lerp(curve(a, x), curve(b, x), rn);
  const rest = (s.rest = lerp(s.rest || 0, air ? 0 : idle, ex(6))), q = Math.sin(s.land * Math.PI) * (1 - mv * 0.6);
  const w0 = -swing(p) * mv, w = -swing(p - M.lag) * mv, open = (w0 * w0 - 0.55 * mv) * mv;

  // 숨쉬기: 많이 달린 뒤에는 더 빠르고 깊게
  s.tire = clamp((s.tire || 0) + dt * (rn > 0.5 && mv > 0.5 ? 0.1 : -0.17), 0, 1);
  s.br = ((s.br ?? s.seed / 9) + dt * (0.27 + 0.45 * s.tire)) % 1;
  const B = s.br < 0.4 ? smooth(0, 0.4, s.br) : 1 - smooth(0.4, 0.88, s.br), br = (B - 0.4) * rest * (1 + 0.5 * s.tire), bs = 1 + br * 0.055;
  c.waist.scale.set(1 + br * 0.03, bs, 1 + br * 0.08);
  for (const o of [c.head, c.armR, c.armL]) o.scale.set(1 / c.waist.scale.x, 1 / bs, 1 / c.waist.scale.z);

  // 1) 천천히 바뀌는 자세
  const t = { tR: 0.09, lR: 0, tL: -0.05, lL: 0, aR: 0, aL: 0, zR: -0.17, zL: 0.17, ux: 0, fR: 1, fL: 1, hx: 0, tw: 0, hop: 0 };
  if (emote && EMOTES[emote] && !air && speed <= 1) { s.emT += dt; t.fR = t.fL = 0; EMOTES[emote](t, s.emT); } else s.emT = 0;
  if (air) {
    const a = s.airT, up = smooth(0.02, 0.36, a), tuck = 1 - smooth(0.4, 0.95, a);
    t.aR = t.aL = 0.12 * (1 - up); t.zR = -lerp(0.3, 2.72, up); t.zL = -t.zR; t.fR = t.fL = 0; t.ux = 0.3 * (1 - smooth(0, 0.25, a));
    t.tR = lerp(0.12, 0.5, tuck); t.lR = lerp(0.25, 0.75, tuck); t.tL = lerp(0.4, 0.75, tuck); t.lL = lerp(0.45, 0.9, tuck);
  }
  const b = s.b, k = ex(air ? 26 : 15);
  for (const n in t) b[n] = lerp(b[n] ?? t[n], t[n], k);
  s.tn = lerp(s.tn || 0, clamp(turn, -6, 6), ex(9));

  // 2) 다리: 걷기 표. 착지할 때는 몸이 살짝 내려앉음
  const Q = p + Math.PI, dip = q * 0.45;
  const tR = lerp(b.tR, leg(M.thigh, M.runThigh, p), mv), tL = lerp(b.tL, leg(M.thigh, M.runThigh, Q), mv);
  const uR = lerp(b.lR, leg(M.lift, M.runLift, p), mv), uL = lerp(b.lL, leg(M.lift, M.runLift, Q), mv);
  c.legR.rotation.set(-tR, 0, -0.06 * idle); c.legL.rotation.set(-tL, 0, 0.05 * idle);
  c.legR.position.y = 2 + uR + dip; c.legL.position.y = 2 + uL + dip;
  const reach = (a, u) => 2 * Math.cos(a) + 0.46 * Math.abs(Math.sin(a)) - u;
  const h = air ? 2 : smax(reach(tR, uR), reach(tL, uL)) - dip; // 디딘 발이 땅에 닿는 높이

  // 3) 몸통·머리·팔: 오른발이 앞이면 왼팔이 앞. 머리는 늘 정면
  const aIn = lerp(M.armIn, M.runArmIn, rn), twist = -w0 * lerp(M.twist, M.runTwist, rn), roll = -s.tn * 0.012 * mv;
  const base = lerp(M.lean, M.runLean, rn) * mv, lean = base + open * lerp(M.sway, M.runSway, rn);
  c.body.position.set(0, (h - 2) * lerp(1, 0.55, rn * mv) + b.hop, (Math.sin(base) - Math.sin(lean)) * 1.7);
  c.waist.rotation.set(b.ux + lean + q * 0.22 - br * 0.035, twist + b.tw, roll, 'XYZ');
  c.head.quaternion.copy(c.waist.quaternion).invert();
  c.head.rotateY(twist * 0.1);
  c.head.rotateX(b.hx + b.ux * 0.3 + q * 0.02 - br * 0.05 + swing(p * 2 - 1) * 0.025 * mv);
  const hang = lean * 0.95; // 숙여도 팔은 땅 쪽으로 늘어짐
  c.armR.rotation.set(b.aR + w * arm * b.fR - hang * b.fR, 0, b.zR + (-M.armOut * (0.35 + rn) - Math.max(0, -w) * 0.12 + Math.max(0, w) * aIn) * mv * b.fR - br * 0.075);
  c.armL.rotation.set(b.aL - w * arm * b.fL - hang * b.fL, 0, b.zL + (M.armOut * (0.35 + rn) + Math.max(0, w) * 0.12 - Math.max(0, -w) * aIn) * mv * b.fL + br * 0.075);
}
