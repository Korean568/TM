// 무기를 든 자세와 능력 동작. 걷기·뛰기(motion.js)를 계산한 다음에 팔과 허리만 덮어씁니다.
// 팔 각도 x: 0 아래, -1.57 앞, -3.14 위.  c = Character, k = 섞는 정도(0~1), t = 동작이 시작된 뒤 지난 시간(초)
const mix = (o, x, y, z, k = 1) => { const r = o.rotation; r.set(r.x + (x - r.x) * k, r.y + (y - r.y) * k, r.z + (z - r.z) * k); };
const ease = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const twist = (c, v) => { c.waist.rotateY(v); c.head.rotateY(-v); };

export const HOLDS = {
  knife: (c, k, t) => mix(c.armR, -0.75 + Math.sin(t * 2) * 0.05, 0, -0.12, k),
  baton: (c, k, t) => mix(c.armR, -0.85 + Math.sin(t * 2) * 0.05, 0, -0.12, k),
  scissors: (c, k) => mix(c.armR, -0.9, 0, 0.05, k),
  gun: (c, k, t) => { mix(c.armR, -1.5 + Math.sin(t * 2) * 0.02, 0, 0.12, k); mix(c.armL, -1.38, 0, -0.62, k * 0.9); },
};

// 뒤로 젖혔다가 크게 내리침
const slash = (c, t) => {
  const up = ease(0, 0.12, t), down = ease(0.12, 0.26, t), back = ease(0.3, 0.45, t);
  const a = -0.75 + (-2.95 + 0.75) * up + 2.6 * down;
  mix(c.armR, a + (-0.75 - a) * back, 0, -0.35 * up + 0.8 * down - 0.45 * back);
  twist(c, (0.5 * up - 1.15 * down) * (1 - back));
};

export const ACTIONS = {
  knife: { time: 0.45, pose: slash },
  baton: { time: 0.45, pose: slash },
  scissors: { time: 0.4, pose: (c, t) => { const s = Math.sin(Math.min(1, t / 0.35) * Math.PI); mix(c.armR, -0.9 - s * 0.7, 0, 0.1); c.armR.position.z = s * 0.5; twist(c, -s * 0.4); if (t > 0.36) c.armR.position.z = 0; } },
  punch: { time: 0.4, pose: (c, t) => { // 팔을 당겼다가 쭉 뻗음
    const pull = ease(0, 0.09, t) * (1 - ease(0.09, 0.17, t)), out = ease(0.09, 0.17, t) * (1 - ease(0.24, 0.4, t));
    mix(c.armR, 0.9 * pull - 1.57 * out, 0, 0.18 * out, Math.min(1, pull + out)); mix(c.armL, -1.2, 0, -0.5, 0.7 * (pull + out)); twist(c, 0.5 * pull - 0.75 * out);
  } },
  gun: { time: 0.35, pose: (c, t) => { const r = Math.exp(-t * 11); mix(c.armR, -1.5 - r * 0.7, 0, 0.12); mix(c.armL, -1.4 - r * 0.6, 0, -0.62); c.waist.rotateX(-r * 0.12); } },
  dash: { time: 0.45, pose: (c, t) => { const k = 1 - ease(0.35, 0.45, t); mix(c.armR, -1.57, 0, 0.05, k); mix(c.armL, 1, 0, 0.2, k); c.waist.rotateX(0.45 * k); c.head.rotateX(-0.4 * k); } },
  throw: { time: 0.45, item: 'medkit', pose: (c, t) => { const a = ease(0, 0.16, t), b = ease(0.16, 0.3, t); mix(c.armR, -2.9 * a + 2.3 * b, 0, 0); if (b > 0.5 && c.extra) c.extra.visible = false; twist(c, 0.4 * a - 0.8 * b); } },
  cola: { time: 1.3, item: 'cola', pose: (c, t) => drink(c, t) },
  energy: { time: 1.3, item: 'energy', pose: (c, t) => drink(c, t) },
  whistle: { time: 0.9, item: 'whistle', pose: (c, t) => { const k = ease(0, 0.12, t) * (1 - ease(0.75, 0.9, t)); mix(c.armR, -2.15, 0, 0.62, k); c.waist.rotateX(-0.08 * k); } },
  call: { time: 1, pose: (c, t) => { const k = ease(0, 0.12, t) * (1 - ease(0.8, 1, t)); mix(c.armR, -2.9, 0, -0.1 + Math.sin(t * 16) * 0.15, k); } },
  block: { time: 0.2, pose: (c, t) => { mix(c.armR, -1.75, 0, 0.72, 1); mix(c.armL, -1.75, 0, -0.72, 1); c.waist.rotateX(0.1); } },
  salute: { time: 1.1, pose: (c, t) => { const k = ease(0, 0.14, t) * (1 - ease(0.9, 1.1, t)); mix(c.armR, -2.55, 0, 0.75, k); mix(c.armL, 0, 0, 0.05, k); c.waist.rotateX(-0.06 * k); } },
  // 붙어 있는 동안 계속하는 동작
  arrest: { time: 9, pose: (c, t) => { mix(c.armR, -1.45 + Math.sin(t * 11) * 0.1, 0, 0.3); mix(c.armL, -1.45 - Math.sin(t * 11) * 0.1, 0, -0.3); c.waist.rotateX(0.15); } },
  hack: { time: 9, pose: (c, t) => { mix(c.armR, -1.25 + Math.sin(t * 19) * 0.13, 0, 0.12); mix(c.armL, -1.25 + Math.sin(t * 16 + 2) * 0.13, 0, -0.12); c.head.rotateX(0.18); } },
  heal: { time: 9, pose: (c, t) => {
    c.waist.rotateX(0.22);
    if (t < 1) { const o = ease(0, 0.7, t); mix(c.armR, -0.9 - o * 0.7, 0, 0.35 - o * 0.6); mix(c.armL, -0.9 - o * 0.2, 0, -0.35); } // 구급상자 열기
    else if (t < 2) { const s = Math.sin((t - 1) * Math.PI); mix(c.armR, -1.2 - s * 0.45, 0, 0.2); mix(c.armL, -1.2, 0, -0.35); } // 밴드 붙이기
    else if (t < 3.2) { const a = (t - 2) * 13; mix(c.armR, -1.35 + Math.sin(a) * 0.35, 0, 0.2 + Math.cos(a) * 0.35); mix(c.armL, -1.3, 0, -0.3); } // 붕대 감기
    else { const s = Math.abs(Math.sin((t - 3.2) * 12)); mix(c.armR, -1.4, 0, 0.35 - s * 0.25); mix(c.armL, -1.4, 0, -0.35 + s * 0.25); } // 붕대 자르기
  } },
};
function drink(c, t) {
  const k = ease(0, 0.2, t) * (1 - ease(1.1, 1.3, t)), tip = ease(0.25, 0.5, t);
  mix(c.armR, -2.05 - tip * 0.25, 0, 0.55, k); c.head.rotateX(-0.35 * tip * k);
}
export const HEAL_STEPS = ['Opening the medkit', 'Putting on a plaster', 'Wrapping the bandage', 'Cutting the bandage'];
export const healStep = (t) => (t < 1 ? 0 : t < 2 ? 1 : t < 3.2 ? 2 : 3);
