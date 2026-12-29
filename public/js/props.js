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

// 손 기준: +z가 팔이 가리키는 쪽의 앞(팔을 들면 위), -y가 팔이 뻗은 방향
export const makeProp = {
  knife: () => build([[0, 0, 0, 0.3, 0.3, 1, '#3b2a1d'], [0, 0, 0.6, 0.36, 0.9, 0.16, '#d9b54a'], [0, 0, 2, 0.14, 0.42, 2.7, '#e4e9f2'], [0, 0, 3.45, 0.12, 0.26, 0.3, '#ffffff']]),
  gun: () => build([[0, 0.05, 0.1, 0.32, 0.4, 0.9, '#4a2f1d'], [0, -0.75, 0.55, 0.34, 1.7, 0.42, '#2b2f3a'], [0, -1.65, 0.62, 0.2, 0.3, 0.2, '#14161c'], [0, -0.1, 0.66, 0.2, 0.2, 0.36, '#c9ced9']]),
  baton: () => build([[0, 0, 1.1, 0.34, 0.34, 3.6, '#1b1e27'], [0, -0.35, 0.1, 0.3, 0.9, 0.3, '#2b2f3a']]),
  scissors: () => build([[-0.18, 0, 0, 0.3, 0.4, 0.5, '#e03131'], [0.18, 0, 0, 0.3, 0.4, 0.5, '#e03131'], [-0.08, 0, 0.9, 0.1, 0.24, 1.4, '#e4e9f2'], [0.08, 0, 0.9, 0.1, 0.24, 1.4, '#cfd6e2']]),
  medkit: () => build([[0, -0.6, 0.1, 1.7, 1.1, 0.7, '#ffffff'], [0, -0.6, 0.47, 0.26, 0.8, 0.06, '#e03131'], [0, -0.6, 0.47, 0.8, 0.26, 0.06, '#e03131'], [0, 0, 0.1, 0.7, 0.14, 0.2, '#c92a2a']]),
  cola: () => build([[0, -0.2, 0.2, 0.55, 0.9, 0.55, '#d6252b'], [0, -0.15, 0.2, 0.57, 0.18, 0.57, '#ffffff'], [0, 0.28, 0.2, 0.45, 0.08, 0.45, '#c9ced9']]),
  energy: () => build([[0, -0.2, 0.2, 0.45, 1.1, 0.45, '#1c7ed6'], [0, -0.1, 0.2, 0.47, 0.3, 0.47, '#ffd43b'], [0, 0.4, 0.2, 0.36, 0.08, 0.36, '#c9ced9']]),
  whistle: () => build([[0, 0, 0.2, 0.3, 0.34, 0.5, '#ffd43b'], [0, 0.05, 0.55, 0.2, 0.16, 0.3, '#e8a200']]),
};
