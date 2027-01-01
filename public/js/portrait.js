// 목록과 투표 창에 쓰는 얼굴 사진을 3D 캐릭터에서 찍어 냅니다.
import * as THREE from 'three';
import { Character } from './character.js';

const cache = new Map();
let rig = null;

export function portrait(look) {
  const key = JSON.stringify(look);
  if (cache.has(key)) return cache.get(key);
  if (!rig) {
    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
    renderer.setSize(128, 128);
    const scene = new THREE.Scene();
    const sun = new THREE.DirectionalLight('#ffffff', 2.4);
    sun.position.set(-3, 6, 8);
    scene.add(new THREE.HemisphereLight('#ffffff', '#b9c2d6', 1.9), sun);
    const camera = new THREE.PerspectiveCamera(17.5, 1, 0.1, 50);
    camera.position.set(-1.6, 5.4, 8.4);
    camera.lookAt(0, 4.8, 0);
    rig = { renderer, scene, camera };
  }
  const c = new Character(rig.scene, look);
  c.root.position.y = -c.lift; // 키가 커도 얼굴이 가운데 오게
  rig.renderer.render(rig.scene, rig.camera);
  const url = rig.renderer.domElement.toDataURL();
  c.dispose();
  cache.set(key, url);
  return url;
}
