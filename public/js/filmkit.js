// films.js와 films2.js가 같이 쓰는 도구
import * as THREE from 'three';
import { KILL_TIME } from 'shared/acts.js';
import { clamp, pose } from './film.js';

export const END = KILL_TIME, AWAY = [0, 0, -1]; // AWAY: 당하는 사람이 죽이는 사람을 마주 봄
export const basic = (color, opacity = 1) => new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, depthWrite: opacity >= 1 }), lit = (color, opacity = 1) => new THREE.MeshLambertMaterial({ color, transparent: opacity < 1, opacity });
export const mesh = (geo, mat, parent) => { const m = new THREE.Mesh(geo, mat); parent.add(m); return m; };
// 몸 한 줄: 숙이기, 비틀기, 고개, 내딛기, 다리 벌리기 + 고개 돌리기, 무릎, 고개 기울이기, 왼발 들기
export const B = (t, bend = 0, twist = 0, head = 0, step = 0, legs = 0.05, look = 0, kneel = 0, tip = 0, foot = 0) => [t, bend, twist, head, step, legs, look, kneel, tip, foot];
export const STAND = [[0, 4, 3.4], [0, 1, 0], AWAY], KNEES = [[0, 3, 3.6], [0, 1, 0.05], AWAY];
export const jolt = (t, hits, len = 0.35) => hits.reduce((k, s) => Math.max(k, t > s ? clamp(1 - (t - s) / len) : 0), 0); // 맞은 순간 1, 점점 0
export const kneelDown = (d, k) => { pose(d.legR, 1.3, 0, -0.1, k); pose(d.legL, 1.22, 0, 0.12, k); };
export const film = (f) => ({ time: END, bare: true, ...f }); // bare: 칼을 들지 않음. 드는 물건은 things에서 정함
