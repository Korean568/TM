// 무기를 든 자세와 능력 동작. 걷기·뛰기(motion.js)를 계산한 다음에 팔과 허리만 덮어씁니다.
// 팔 각도 x: 0 아래, -1.57 앞, -3.14 위.  c = Character, k = 섞는 정도(0~1), t = 동작이 시작된 뒤 지난 시간(초)
import { Quaternion } from 'three';

const mix = (o, x, y, z, k = 1) => { const r = o.rotation; r.set(r.x + (x - r.x) * k, r.y + (y - r.y) * k, r.z + (z - r.z) * k); };
const ease = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const twist = (c, v) => { c.waist.rotateY(v); c.head.rotateY(-v); };

export const HOLDS = {
  knife: (c, k, t) => mix(c.armR, -0.75 + Math.sin(t * 2) * 0.05, 0, -0.12, k),
  fists: (c, k, t) => mix(c.armR, -0.95 + Math.sin(t * 2) * 0.05, 0, 0.05, k), // 오른 주먹만 듦
  fistsL: (c, k, t) => mix(c.armL, -0.95 + Math.sin(t * 2) * 0.05, 0, -0.05, k), // 왼 주먹만 듦
  katana: (c, k, t) => mix(c.armR, -0.75 + Math.sin(t * 2) * 0.05, 0, -0.12, k),
  metalbat: (c, k, t) => mix(c.armR, -0.75 + Math.sin(t * 2) * 0.05, 0, -0.12, k),
  beaker: (c, k, t) => mix(c.armR, -1.05 + Math.sin(t * 2) * 0.05, 0, -0.05, k), // 쏟지 않게 듦
  bone: (c, k, t) => mix(c.armR, -0.75 + Math.sin(t * 2) * 0.05, 0, -0.12, k),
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
  jab: { time: 0.45, pose: (c, t) => { // 오른 주먹 하나만 뒤로 젖혔다가 크게 휘두름. 칼을 휘두르는 시간과 같음
    const pull = ease(0, 0.12, t), hit = ease(0.12, 0.22, t), back = ease(0.31, 0.45, t), a = -0.95 + 1.85 * pull - 2.55 * hit, z = 0.05 - 0.6 * pull + 1.05 * hit;
    mix(c.armR, a + (-0.95 - a) * back, 0, z + (0.05 - z) * back); twist(c, (-0.55 * pull + 1.2 * hit) * (1 - back));
  } },
  jabL: { time: 0.45, pose: (c, t) => { // 왼 주먹으로 같은 동작
    const pull = ease(0, 0.12, t), hit = ease(0.12, 0.22, t), back = ease(0.31, 0.45, t), a = -0.95 + 1.85 * pull - 2.55 * hit, z = -0.05 + 0.6 * pull - 1.05 * hit;
    mix(c.armL, a + (-0.95 - a) * back, 0, z + (-0.05 - z) * back); twist(c, (0.55 * pull - 1.2 * hit) * (1 - back));
  } },
  gun: { time: 0.35, pose: (c, t) => { const r = Math.exp(-t * 11); mix(c.armR, -1.5 - r * 0.7, 0, 0.12); mix(c.armL, -1.4 - r * 0.6, 0, -0.62); c.waist.rotateX(-r * 0.12); } },
  dash: { time: 0.45, pose: (c, t) => { const k = 1 - ease(0.35, 0.45, t); mix(c.armR, -1.57, 0, 0.05, k); mix(c.armL, 1, 0, 0.2, k); c.waist.rotateX(0.45 * k); c.head.rotateX(-0.4 * k); } },
  smash: { time: 0.55, pose: (c, t) => { // Skeleton의 돌진: 뼈를 치켜들고 달려가서 내려침
    const up = ease(0, 0.1, t), down = ease(0.24, 0.34, t), k = 1 - ease(0.45, 0.55, t);
    mix(c.armR, -3 * up + 2.35 * down, 0, 0.15 * down, k); mix(c.armL, -3 * up + 2.35 * down, 0, -0.45, k);
    c.waist.rotateX((-0.2 * up + 0.85 * down) * k); c.head.rotateX((0.1 * up - 0.5 * down) * k);
  } },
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

// 맞았을 때: 뒤로 확 젖혀졌다가 돌아옴. 하던 동작 위에 겹침. side = 몸이 틀어지는 쪽(1, -1)
export const FLINCH = 0.5;
export function flinch(c, t, side) {
  const k = ease(0, 0.07, t) * (1 - ease(0.16, FLINCH, t));
  c.waist.rotateX(-0.42 * k); c.waist.rotateY(0.5 * side * k); c.waist.rotateZ(0.16 * side * k);
  c.head.rotateX(-0.32 * k); c.head.rotateZ(0.2 * side * k);
  for (const [arm, s] of [[c.armR, -1], [c.armL, 1]]) mix(arm, -0.75, 0, 0.75 * s, k * 0.75);
  c.body.position.z -= 0.45 * k; c.body.position.y -= 0.06 * k;
}

// 크게 다쳤을 때 (체력이 절반 이하면 누구나): 축 늘어진 오른팔을 왼손으로 잡고, 오른다리를 절뚝거림
export function wounded(c, k, t) {
  const { mv, rn, ph } = c.m, idle = 1 - mv, pant = Math.sin(t * 4.6), step = Math.sin(ph), lurch = Math.max(0, step) * mv;
  if (!c.air) {
    c.legR.rotation.x *= 1 - 0.62 * k * mv * (1 - 0.45 * rn); // 다친 다리는 조금만 뻗음
    c.legR.position.y += (2 - c.legR.position.y) * 0.7 * k * mv; // 끌고 감
    c.legR.rotation.z -= 0.1 * k * idle; c.legL.rotation.z += 0.05 * k * idle;
    const reach = (leg) => 2 * Math.cos(leg.rotation.x) + 0.46 * Math.abs(Math.sin(leg.rotation.x)) - (leg.position.y - 2);
    c.body.position.y += (Math.max(reach(c.legR), reach(c.legL)) - 2 - c.body.position.y) * k; // 디딘 발이 땅에 닿게
  }
  const bend = (0.36 + pant * 0.035 * idle + 0.16 * lurch) * k, roll = (0.1 * idle + Math.sin(t * 1.3) * 0.045 * idle + step * lerp(0.13, 0.17, rn) * mv) * k;
  c.waist.rotateX(bend); c.waist.rotateZ(roll);
  c.head.rotateX(-bend * 0.45 + 0.1 * k * idle); c.head.rotateZ(-roll * 0.5);
  const sway = pant * 0.02 * idle + step * 0.07 * mv; // 두 팔이 같이 흔들려서 손이 떨어지지 않음
  mix(c.armR, -0.42 + sway, 0, 0.3, k); // 다친 팔
  c.armL.position.set(1.5 - 0.75 * k, 3.9 - 0.2 * k, 0.62 * k); // 어깨를 돌려 반대쪽 팔까지 손을 뻗음
  mix(c.armL, -0.6 + sway, 0, -1.2, k);
}
// 기절: 무릎을 꿇고 고개를 떨군 채 몸이 천천히 돎
export function stunned(c, k, t) {
  const a = t * 2.4, s = Math.sin(a), o = Math.cos(a);
  mix(c.legR, 1.3, 0, -0.1, k); mix(c.legL, 1.22, 0, 0.12, k);
  for (const leg of [c.legR, c.legL]) leg.position.y += (2 - leg.position.y) * k;
  c.body.position.y += (-0.95 - c.body.position.y) * k; // 무릎이 땅에 닿는 높이
  mix(c.waist, 0.38 + o * 0.09, 0, s * 0.13, k);
  c.head.quaternion.slerp(NONE, k); c.head.rotateX((0.5 + o * 0.12) * k); c.head.rotateZ(s * 0.22 * k); // 고개가 몸을 따라감
  c.armL.position.x += (1.5 - c.armL.position.x) * k; c.armL.position.y += (3.9 - c.armL.position.y) * k; c.armL.position.z *= 1 - k;
  mix(c.armR, -0.42 - o * 0.1, 0, -0.14 - s * 0.05, k); mix(c.armL, -0.42 - o * 0.1, 0, 0.14 - s * 0.05, k);
}
const NONE = new Quaternion();
const lerp = (a, b, k) => a + (b - a) * k;
