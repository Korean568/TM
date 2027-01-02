// 손에 드는 물건과 땅에 놓이는 물건 (모두 블록으로 만듦)
import * as THREE from 'three';

const cube = new THREE.BoxGeometry(1, 1, 1);
const mats = new Map();
const mat = (c, glow) => { const k = c + (glow ? '*' : ''); if (!mats.has(k)) mats.set(k, glow ? new THREE.MeshBasicMaterial({ color: c }) : new THREE.MeshLambertMaterial({ color: c })); return mats.get(k); };

function build(parts) {
  const g = new THREE.Group();
  for (const [x, y, z, w, h, d, c, rx = 0, glow = false] of parts) {
    const m = new THREE.Mesh(cube, mat(c, glow));
    m.position.set(x, y, z); m.scale.set(w, h, d); m.rotation.x = rx; m.castShadow = true;
    g.add(m);
  }
  return g;
}

const cup = (a, b, h, open = false) => new THREE.CylinderGeometry(a, b, h, 18, 1, open), bubble = new THREE.SphereGeometry(1, 8, 6);
const glass = new THREE.MeshLambertMaterial({ color: '#dff4ff', transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false }), juice = new THREE.MeshBasicMaterial({ color: '#4be37a' });

const rods = (...rows) => { const g = new THREE.Group(); for (const [a, b, h, z, c] of rows) { const m = new THREE.Mesh(cup(a, b, h), mat(c)); m.rotation.x = Math.PI / 2; m.position.z = z; m.castShadow = true; g.add(m); } return g; };
// 지팡이처럼 끝이 둥글게 굽은 손잡이
const hook = (g, r, w, c, z, up = -1) => { const m = new THREE.Mesh(new THREE.TorusGeometry(r, w, 8, 14, Math.PI), mat(c)); m.position.set(0, r, z); m.rotation.order = 'YXZ'; m.rotation.set(0, -Math.PI / 2, up > 0 ? -Math.PI / 2 : Math.PI / 2); g.add(m); return g; };

// 손 기준: +z가 팔이 가리키는 쪽의 앞(팔을 들면 위), -y가 팔이 뻗은 방향
export const makeProp = {
  knife: () => build([[0, 0, 0, 0.3, 0.3, 1, '#3b2a1d'], [0, 0, 0.6, 0.36, 0.9, 0.16, '#d9b54a'], [0, 0, 2, 0.14, 0.42, 2.7, '#e4e9f2'], [0, 0, 3.45, 0.12, 0.26, 0.3, '#ffffff']]),
  katana: () => build([[0, 0, 0.1, 0.24, 0.24, 1.3, '#b9a15a'], [0, 0, 0.8, 0.5, 0.5, 0.1, '#8a8a90'], [0, 0, 2.65, 0.1, 0.3, 3.6, '#e4e9f2'], [0, 0.13, 2.65, 0.12, 0.06, 3.6, '#ffffff'], [0, 0.04, 4.55, 0.09, 0.2, 0.24, '#ffffff']]), // Ninja의 등에 멘 칼
  // 캐릭터별 킬 모션에만 나오는 물건. rod 한 줄 = [+z 쪽 굵기, 반대쪽 굵기, 길이, 가운데 z, 색]
  cane: () => hook(rods([0.09, 0.09, 2.3, 0.95, '#2a1a12'], [0.1, 0.1, 0.16, 2.12, '#d9b54a'], [0.12, 0.12, 0.2, -0.18, '#d9b54a']), 0.28, 0.09, '#2a1a12', -0.24),
  canesword: () => hook(rods([0.02, 0.07, 2.5, 1.35, '#e4e9f2'], [0.12, 0.12, 0.26, 0, '#d9b54a'], [0.09, 0.09, 0.3, -0.16, '#2a1a12']), 0.28, 0.09, '#2a1a12', -0.24),
  bat: () => rods([0.15, 0.1, 1.5, 0.5, '#2b2f3a'], [0.27, 0.15, 1.9, 2.1, '#c99a5f'], [0.2, 0.27, 0.16, 3.1, '#c99a5f'], [0.17, 0.17, 0.12, -0.28, '#2b2f3a']),
  metalbat: () => rods([0.13, 0.1, 1.5, 0.5, '#1b1e27'], [0.25, 0.13, 1.9, 2.1, '#c3cbd8'], [0.18, 0.25, 0.16, 3.1, '#e9eef5'], [0.255, 0.255, 0.2, 1.75, '#c8242f'], [0.17, 0.17, 0.12, -0.28, '#1b1e27']), // 야구 철 배트
  spray: () => rods([0.3, 0.3, 1, 0.15, '#8b3fd6'], [0.31, 0.31, 0.3, 0.2, '#ffffff'], [0.16, 0.3, 0.16, 0.73, '#c9ced9'], [0.1, 0.1, 0.2, 0.9, '#22262e']),
  pan: () => {
    const g = rods([0.12, 0.14, 1.5, 0.4, '#2b2018']);
    for (const [r, h, y, c] of [[0.98, 0.2, 0, '#2b2f3a'], [0.84, 0.03, 0.1, '#4a505e']]) { const m = new THREE.Mesh(cup(r, r * 0.95, h), mat(c)); m.position.set(0, y, 2.05); m.castShadow = true; g.add(m); }
    return g;
  },
  mallet: () => { // 장난감 망치
    const g = rods([0.13, 0.13, 3, 1.1, '#f2b92c'], [0.18, 0.18, 0.2, -0.4, '#d6336c']);
    for (const [r, h, y, c] of [[0.82, 1.5, 0, '#d6336c'], [0.9, 0.3, 0.9, '#ffd43b'], [0.9, 0.3, -0.9, '#ffd43b'], [0.84, 0.2, 0, '#7a2fc4']]) { const m = new THREE.Mesh(cup(r, r, h), mat(c)); m.position.set(0, y, 3); m.castShadow = true; g.add(m); }
    return g;
  },
  salt: () => rods([0.24, 0.3, 0.8, 0.1, '#ffffff'], [0.2, 0.26, 0.22, 0.6, '#c9ced9']),
  fork: () => { const g = rods([0.08, 0.08, 4, -0.8, '#9a6b3f'], [0.05, 0.05, 1.3, 1.95, '#c9ced9'], [0.1, 0.1, 0.2, 1.2, '#6d7480']); for (const x of [-0.42, 0.42]) { const m = new THREE.Mesh(cup(0.05, 0.05, 1.3), mat('#c9ced9')); m.rotation.x = Math.PI / 2; m.position.set(x, 0, 1.95); g.add(m); } const bar = new THREE.Mesh(cube, mat('#6d7480')); bar.position.z = 1.3; bar.scale.set(0.96, 0.12, 0.12); g.add(bar); return g; },
  snowball: () => { const g = new THREE.Group(), m = new THREE.Mesh(bubble, mat('#ffffff')); m.scale.setScalar(0.45); m.position.z = 0.2; g.add(m); return g; },
  candy: () => hook(rods(...Array.from({ length: 10 }, (_, i) => [0.2, 0.2, 0.34, -0.1 + i * 0.34, i % 2 ? '#e03131' : '#ffffff'])), 0.5, 0.2, '#e03131', 3.1, 1),
  bone: (style) => { const color = style?.bone ?? '#f4f0e2', g = rods([0.16, 0.16, 2.7, 1.1, color]); for (const z of [-0.25, 2.5]) for (const x of [-0.17, 0.17]) { const m = new THREE.Mesh(bubble, mat(color)); m.position.set(x, 0, z); m.scale.setScalar(0.25); m.castShadow = true; g.add(m); } return g; }, // Skeleton의 무기
  dagger: () => { const g = new THREE.Group(), k = makeProp.knife(); k.scale.setScalar(0.55); g.add(k); return g; },
  // 비커: 눈금이 있는 유리컵에 초록 약. 유리는 비쳐 보임
  beaker: () => {
    const g = new THREE.Group(), add = (geo, m, z) => { const x = new THREE.Mesh(geo, m); x.rotation.x = Math.PI / 2; x.position.z = z; g.add(x); return x; };
    add(cup(0.5, 0.5, 1.45, true), glass, 0.78); add(cup(0.5, 0.5, 0.06), glass, 0.06); g.userData.juice = add(cup(0.44, 0.44, 0.88), juice, 0.54); g.userData.bubbles = [];
    add(new THREE.TorusGeometry(0.52, 0.05, 6, 20), glass, 1.5).rotation.x = 0;
    for (const z of [0.4, 0.62, 0.84, 1.06]) { const m = new THREE.Mesh(cube, mat('#ffffff')); m.position.set(0, 0.5, z); m.scale.set(z === 0.84 ? 0.34 : 0.22, 0.03, 0.04); g.add(m); }
    for (const [x, y, z, r] of [[0.14, 0.1, 1.05, 0.12], [-0.18, -0.08, 1.12, 0.09], [0.02, -0.2, 1.24, 0.07]]) { const m = new THREE.Mesh(bubble, juice); m.position.set(x, y, z); m.scale.setScalar(r); g.add(m); g.userData.bubbles.push(m); }
    return g;
  },
  gun: () => build([[0, 0.05, 0.1, 0.32, 0.4, 0.9, '#4a2f1d'], [0, -0.75, 0.55, 0.34, 1.7, 0.42, '#2b2f3a'], [0, -1.65, 0.62, 0.2, 0.3, 0.2, '#14161c'], [0, -0.1, 0.66, 0.2, 0.2, 0.36, '#c9ced9']]),
  baton: () => build([[0, 0, 1.1, 0.34, 0.34, 3.6, '#1b1e27'], [0, -0.35, 0.1, 0.3, 0.9, 0.3, '#2b2f3a']]),
  scissors: () => build([[-0.18, 0, 0, 0.3, 0.4, 0.5, '#e03131'], [0.18, 0, 0, 0.3, 0.4, 0.5, '#e03131'], [-0.08, 0, 0.9, 0.1, 0.24, 1.4, '#e4e9f2'], [0.08, 0, 0.9, 0.1, 0.24, 1.4, '#cfd6e2']]),
  medkit: () => build([[0, -0.6, 0.1, 1.7, 1.1, 0.7, '#ffffff'], [0, -0.6, 0.47, 0.26, 0.8, 0.06, '#e03131'], [0, -0.6, 0.47, 0.8, 0.26, 0.06, '#e03131'], [0, 0, 0.1, 0.7, 0.14, 0.2, '#c92a2a']]),
  cola: () => build([[0, -0.2, 0.2, 0.55, 0.9, 0.55, '#d6252b'], [0, -0.15, 0.2, 0.57, 0.18, 0.57, '#ffffff'], [0, 0.28, 0.2, 0.45, 0.08, 0.45, '#c9ced9']]),
  energy: () => build([[0, -0.2, 0.2, 0.45, 1.1, 0.45, '#1c7ed6'], [0, -0.1, 0.2, 0.47, 0.3, 0.47, '#ffd43b'], [0, 0.4, 0.2, 0.36, 0.08, 0.36, '#c9ced9']]),
  whistle: () => build([[0, 0, 0.2, 0.3, 0.34, 0.5, '#ffd43b'], [0, 0.05, 0.55, 0.2, 0.16, 0.3, '#e8a200']]),
};
