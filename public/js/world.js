// 마을 그리기: 블록, 하늘, 낮밤 조명
import * as THREE from 'three';
import { boxes, patches, houses, lamps, graves, clocks, colliders, terminals, exit, HALF } from 'shared/map.js';

const SKY = {
  day: { top: '#2f8df5', low: '#cdeaff', sun: '#fff2d8', sunI: 2.9, hemi: 1.7, hemiSky: '#e6f3ff', hemiLow: '#8fae7c', near: 90, far: 330, glow: 0.25, stars: 0 },
  dusk: { top: '#3c3a8c', low: '#ff9f6b', sun: '#ffae6e', sunI: 2.3, hemi: 1.15, hemiSky: '#c9b8ff', hemiLow: '#7d6a63', near: 70, far: 290, glow: 0.9, stars: 0.25 },
  night: { top: '#050817', low: '#1d2a5c', sun: '#9db4ff', sunI: 0.75, hemi: 0.5, hemiSky: '#6f86d6', hemiLow: '#26304a', near: 35, far: 200, glow: 1, stars: 1 },
};

function canvasTexture(size, draw) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

const textures = {
  stud: () => canvasTexture(128, (g, s) => {
    g.fillStyle = '#f4f4f4'; g.fillRect(0, 0, s, s);
    const r = s * 0.29, c = s / 2;
    g.fillStyle = '#c4c4c4'; g.beginPath(); g.arc(c + 4, c + 6, r, 0, 7); g.fill();
    g.fillStyle = '#ffffff'; g.beginPath(); g.arc(c, c, r, 0, 7); g.fill();
    g.strokeStyle = '#dcdcdc'; g.lineWidth = 3; g.stroke();
  }),
  plank: () => canvasTexture(128, (g, s) => {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, s, s);
    g.fillStyle = '#cfcfcf'; g.fillRect(0, s - 7, s, 7);
    g.fillStyle = '#ececec'; g.fillRect(0, s - 18, s, 11);
  }),
  brick: () => canvasTexture(128, (g, s) => {
    g.fillStyle = '#c9c4be'; g.fillRect(0, 0, s, s);
    const h = s / 4;
    for (let y = 0; y < 4; y++) for (let x = -1; x < 2; x++) {
      g.fillStyle = (x + y) % 2 ? '#ffffff' : '#efefef';
      g.fillRect((x + 1) * s / 2 + (y % 2) * s / 4 + 3, y * h + 3, s / 2 - 6, h - 6);
    }
  }),
};
const TILE = { stud: 2, plank: 1.6, brick: 4, plain: 1, glow: 1 };

const FACES = [ // 법선, 가로축, 세로축
  [[1, 0, 0], [0, 0, -1], [0, 1, 0]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]],
  [[0, 1, 0], [1, 0, 0], [0, 0, -1]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]],
  [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [-1, 0, 0], [0, 1, 0]],
];

// 같은 재질의 블록을 하나의 메시로 합쳐서 그리기 호출을 줄입니다.
function mergeBoxes(list, tex) {
  const pos = [], nor = [], uv = [], col = [], idx = [];
  const color = new THREE.Color();
  for (const b of list) {
    color.set(b.color);
    const c = [b.x, b.y + b.h / 2, b.z], s = [b.w / 2, b.h / 2, b.d / 2];
    for (const [n, u, v] of FACES) {
      if (n[1] === -1 && b.y <= 0) continue;
      const start = pos.length / 3;
      const flat = tex === 'stud' && n[1] !== 1; // 돌기는 윗면에만
      for (const [su, sv] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const p = [0, 1, 2].map((i) => c[i] + (n[i] + u[i] * su + v[i] * sv) * s[i]);
        pos.push(...p); nor.push(...n); col.push(color.r, color.g, color.b);
        const dot = (a) => (p[0] * a[0] + p[1] * a[1] + p[2] * a[2]) / TILE[tex];
        if (flat) uv.push(0.02, 0.02); else uv.push(dot(u), dot(v));
      }
      idx.push(start, start + 1, start + 2, start, start + 2, start + 3);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  return g;
}

function textPlane(w, h, px) {
  const c = document.createElement('canvas');
  c.width = Math.round(w * px); c.height = Math.round(h * px);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map: t }));
  return { mesh, g: c.getContext('2d'), w: c.width, h: c.height, t };
}

export class World {
  constructor(scene, lowSpec) {
    this.scene = scene;
    this.time = 0;
    this.mode = null;
    this.cur = null;

    const maps = Object.fromEntries(Object.entries(textures).map(([k, f]) => [k, f()]));
    this.glow = new THREE.MeshBasicMaterial({ vertexColors: true });
    const groups = {};
    for (const b of boxes) (groups[b.tex] ??= []).push(b);
    patches.forEach((p, i) => (groups[p.tex] ??= []).push({ ...p, y: 0, h: 0.03 + i * 0.012, flat: true }));
    for (const [tex, list] of Object.entries(groups)) {
      const mat = tex === 'glow' ? this.glow : new THREE.MeshLambertMaterial({ vertexColors: true, map: maps[tex] ?? null });
      const mesh = new THREE.Mesh(mergeBoxes(list, tex), mat);
      mesh.castShadow = tex !== 'glow';
      mesh.receiveShadow = true;
      scene.add(mesh);
    }
    const groundMap = maps.stud.clone();
    groundMap.repeat.set(400, 400);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(800, 800), new THREE.MeshLambertMaterial({ color: '#69b64f', map: groundMap }));
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    ground.renderOrder = 1;
    scene.add(ground);

    // 조명
    this.hemi = new THREE.HemisphereLight();
    this.sun = new THREE.DirectionalLight();
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.setScalar(lowSpec ? 1024 : 2048);
    const sc = this.sun.shadow.camera;
    sc.left = sc.bottom = -48; sc.right = sc.top = 48; sc.near = 1; sc.far = 260;
    this.sun.shadow.normalBias = 0.12;
    this.sun.shadow.bias = -0.0004;
    scene.add(this.hemi, this.sun, this.sun.target);
    this.fire = new THREE.PointLight('#ff8a3c', 0, 46, 1.4);
    this.fire.position.set(0, 4.5, 0);
    scene.add(this.fire);
    // 가로등: 점광원은 내장 그래픽에서 너무 느려서, 바닥에 빛 무늬를 깔고 전등 둘레에 빛무리를 그립니다.
    const halo = canvasTexture(128, (g, s) => {
      const grad = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
      grad.addColorStop(0, 'rgba(255,212,138,1)'); grad.addColorStop(0.35, 'rgba(255,200,120,.45)'); grad.addColorStop(1, 'rgba(255,190,110,0)');
      g.fillStyle = grad; g.fillRect(0, 0, s, s);
    });
    const add = { map: halo, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false };
    this.poolMat = new THREE.MeshBasicMaterial(add);
    this.haloMat = new THREE.SpriteMaterial(add);
    for (const [x, y, z] of lamps) {
      const pool = new THREE.Mesh(new THREE.PlaneGeometry(34, 34), this.poolMat);
      pool.rotation.x = -Math.PI / 2;
      pool.position.set(x, 0.2, z);
      const h = new THREE.Sprite(this.haloMat);
      h.position.set(x, y + 1, z);
      h.scale.setScalar(11);
      scene.add(pool, h);
    }

    // 하늘
    scene.fog = new THREE.Fog('#ffffff', 50, 300);
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { top: { value: new THREE.Color() }, low: { value: new THREE.Color() } },
      vertexShader: 'varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `uniform vec3 top; uniform vec3 low; varying vec3 p;
        void main(){ float h = normalize(p).y; gl_FragColor = vec4(mix(low, top, smoothstep(0.02, 0.55, h)), 1.);
        #include <colorspace_fragment>
        }`,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(500, 24, 16), this.skyMat);
    this.sky.renderOrder = 2; // 마을에 가려진 하늘은 그리지 않도록 나중에
    this.sky.frustumCulled = false;
    const starPos = [];
    for (let i = 0; i < 500; i++) {
      const a = Math.random() * 6.283, h = 0.12 + Math.random() * 0.88, r = Math.sqrt(1 - h * h);
      starPos.push(Math.cos(a) * r * 470, h * 470, Math.sin(a) * r * 470);
    }
    const starG = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3));
    this.stars = new THREE.Points(starG, new THREE.PointsMaterial({ color: '#ffffff', size: 2.2, sizeAttenuation: false, transparent: true, fog: false, depthWrite: false }));
    // 해와 달도 블록 모양
    this.orb = new THREE.Mesh(new THREE.BoxGeometry(34, 34, 34), new THREE.MeshBasicMaterial({ fog: false }));
    this.skyGroup = new THREE.Group();
    this.skyGroup.add(this.sky, this.stars, this.orb);
    scene.add(this.skyGroup);

    this.cloudMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.92, fog: false });
    this.clouds = new THREE.Group();
    const cube = new THREE.BoxGeometry(1, 1, 1);
    for (let i = 0; i < 16; i++) {
      const g = new THREE.Group();
      for (let k = 0; k < 3; k++) {
        const m = new THREE.Mesh(cube, this.cloudMat);
        m.scale.set(22 + Math.random() * 24, 5 + Math.random() * 5, 14 + Math.random() * 14);
        m.position.set((k - 1) * 16, Math.random() * 4, Math.random() * 10 - 5);
        g.add(m);
      }
      g.position.set(Math.random() * 640 - 320, 90 + Math.random() * 40, Math.random() * 640 - 320);
      this.clouds.add(g);
    }
    scene.add(this.clouds);

    // 불꽃
    this.flames = [];
    for (let i = 0; i < 11; i++) {
      const m = new THREE.Mesh(cube, new THREE.MeshBasicMaterial({ color: ['#ffd43b', '#ff922b', '#f03e3e'][i % 3], transparent: true, opacity: 0.92 }));
      m.userData = { p: i / 11, a: i * 2.4 };
      scene.add(m);
      this.flames.push(m);
    }

    // 시계
    for (const [x, y, z, ry] of clocks) {
      const f = textPlane(6, 6, 32);
      const { g } = f, c = f.w / 2;
      g.fillStyle = '#b6785a'; g.fillRect(0, 0, f.w, f.h);
      g.fillStyle = '#2b2f3a'; g.beginPath(); g.arc(c, c, c - 2, 0, 7); g.fill();
      g.fillStyle = '#fff8e6'; g.beginPath(); g.arc(c, c, c - 13, 0, 7); g.fill();
      g.strokeStyle = '#2b2f3a'; g.lineCap = 'round';
      const hand = (a, l, w) => { g.lineWidth = w; g.beginPath(); g.moveTo(c, c); g.lineTo(c + Math.sin(a) * l, c - Math.cos(a) * l); g.stroke(); };
      for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; g.lineWidth = 5; g.beginPath(); g.moveTo(c + Math.sin(a) * (c - 24), c - Math.cos(a) * (c - 24)); g.lineTo(c + Math.sin(a) * (c - 18), c - Math.cos(a) * (c - 18)); g.stroke(); }
      hand(0, c - 34, 7); hand(-0.52, c - 50, 10);
      f.mesh.position.set(x, y, z); f.mesh.rotation.y = ry;
      scene.add(f.mesh);
    }

    // 문패
    this.signs = houses.map(({ sign, rot }) => {
      const s = textPlane(6.4, 1.7, 48);
      s.mesh.position.set(...sign);
      s.mesh.rotation.y = (rot * Math.PI) / 2;
      scene.add(s.mesh);
      return s;
    });
    this.graves = graves.map(([x, z]) => {
      const root = new THREE.Group();
      const mat = new THREE.MeshLambertMaterial({ color: '#9aa1ae' });
      const slab = new THREE.Mesh(cube, mat); slab.scale.set(3.8, 4, 1); slab.position.y = 2;
      const top = new THREE.Mesh(cube, mat); top.scale.set(2.8, 0.8, 1); top.position.y = 4.4;
      const foot = new THREE.Mesh(cube, new THREE.MeshLambertMaterial({ color: '#7c5a3c' })); foot.scale.set(3.4, 0.4, 4); foot.position.set(0, 0.2, -2.4);
      const s = textPlane(3.6, 1.8, 56);
      s.mesh.position.set(0, 2.4, -0.52); s.mesh.rotation.y = Math.PI;
      for (const m of [slab, top, foot]) m.castShadow = m.receiveShadow = true;
      root.add(slab, top, foot, s.mesh);
      root.position.set(x, 0, z);
      root.visible = false;
      scene.add(root);
      return { root, s };
    });
    // 잠긴 집 문
    const doorMat = new THREE.MeshLambertMaterial({ color: '#6b4226', map: maps.plank }), knobMat = new THREE.MeshLambertMaterial({ color: '#ffd43b' });
    this.doors = new THREE.Group();
    for (const { x, z, rot } of houses) {
      const g = new THREE.Group(), d = new THREE.Mesh(cube, doorMat), k = new THREE.Mesh(cube, knobMat);
      d.scale.set(5, 7, 0.5); d.position.set(0, 3.9, 6.5); k.scale.setScalar(0.45); k.position.set(1.8, 3.6, 6.2);
      g.add(d, k); g.position.set(x, 0, z); g.rotation.y = (rot * Math.PI) / 2;
      this.doors.add(g);
    }
    scene.add(this.doors);

    // 해킹 기계 화면
    this.screens = terminals.map(({ x, z }) => {
      const s = textPlane(3, 2, 64), back = new THREE.Mesh(s.mesh.geometry, s.mesh.material = new THREE.MeshBasicMaterial({ map: s.t }));
      s.mesh.position.set(x, 4.8, z + 0.52); back.position.set(x, 4.8, z - 0.52); back.rotation.y = Math.PI;
      scene.add(s.mesh, back);
      return s;
    });
    // 탈출구
    this.gate = new THREE.Mesh(cube, new THREE.MeshBasicMaterial({ color: '#e03131', transparent: true, opacity: 0.85 }));
    this.gate.scale.set(10, 10, 0.8); this.gate.position.set(exit.x, 5, exit.z);
    this.beacon = new THREE.Mesh(new THREE.CylinderGeometry(3, 3, 120, 16, 1, true), new THREE.MeshBasicMaterial({ color: '#69db7c', transparent: true, opacity: 0.3, depthWrite: false, fog: false, side: THREE.DoubleSide }));
    this.beacon.position.set(exit.x, 60, exit.z);
    this.exitSign = textPlane(9, 1.9, 40);
    this.exitSign.mesh.position.set(exit.x, 11.2, exit.z - 1.55); this.exitSign.mesh.rotation.y = Math.PI;
    scene.add(this.gate, this.beacon, this.exitSign.mesh);

    this.setNames([]);
    this.setSky('dusk', true);
    this.setLocked(false);
    this.setHack(terminals.map(() => 0), false);
  }

  write(s, bg, fg, text) {
    const { g, w, h } = s;
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    let px = h * 0.62;
    do { g.font = `${px}px "Black Han Sans", sans-serif`; px -= 2; } while (g.measureText(text).width > w * 0.92 && px > 12);
    g.fillText(text, w / 2, h * 0.54);
    s.t.needsUpdate = true;
  }

  // 문패와 묘비에 참가자 이름을 적습니다.
  setNames(players) {
    const key = JSON.stringify(players.map((p) => [p.seat, p.name, p.alive, p.playing]));
    if (key === this.nameKey) return;
    this.nameKey = key;
    this.signs.forEach((s, i) => {
      const p = players.find((q) => q.seat === i);
      this.write(s, p && !p.alive && p.playing ? '#5c6270' : '#f7efdc', '#2b2130', p ? p.name : `House ${i + 1}`);
    });
    this.graves.forEach(({ root, s }, i) => {
      const p = players.find((q) => q.seat === i && q.playing && !q.alive);
      root.visible = !!p;
      if (p) this.write(s, '#9aa1ae', '#2b2f3a', p.name);
    });
  }

  setLocked(on) { this.doors.visible = on; }

  setHack(hack, open) {
    const key = JSON.stringify([hack.map((h) => Math.floor(h * 100)), open]);
    if (key === this.hackKey) return;
    this.hackKey = key;
    this.screens.forEach((s, i) => { const h = hack[i] ?? 0; this.write(s, h >= 1 ? '#1c7d3a' : '#101a2c', h >= 1 ? '#ffffff' : '#74e08a', h >= 1 ? 'DONE' : `${Math.floor(h * 100)}%`); });
    this.write(this.exitSign, open ? '#2fb457' : '#7a1f25', '#ffffff', open ? 'EXIT OPEN' : 'EXIT LOCKED');
    this.gate.visible = !open; this.beacon.visible = open;
  }

  setSky(mode, instant = false) {
    if (mode === this.mode && !instant) return;
    this.mode = mode;
    const s = SKY[mode];
    this.goal = { ...s, top: new THREE.Color(s.top), low: new THREE.Color(s.low), sun: new THREE.Color(s.sun), hemiSky: new THREE.Color(s.hemiSky), hemiLow: new THREE.Color(s.hemiLow) };
    if (!this.cur) this.cur = Object.fromEntries(Object.entries(this.goal).map(([k, v]) => [k, v.isColor ? v.clone() : v]));
  }

  update(dt, focus, camera) {
    this.time += dt;
    const c = this.cur, g = this.goal, k = 1 - Math.exp(-dt * 1.8);
    for (const key in g) {
      if (g[key].isColor) c[key].lerp(g[key], k);
      else c[key] += (g[key] - c[key]) * k;
    }
    this.skyMat.uniforms.top.value.copy(c.top);
    this.skyMat.uniforms.low.value.copy(c.low);
    this.scene.fog.color.copy(c.low);
    this.scene.fog.near = c.near; this.scene.fog.far = c.far;
    this.hemi.color.copy(c.hemiSky); this.hemi.groundColor.copy(c.hemiLow); this.hemi.intensity = c.hemi;
    this.sun.color.copy(c.sun); this.sun.intensity = c.sunI;
    this.stars.material.opacity = c.stars;
    this.stars.visible = c.stars > 0.02;
    this.orb.material.color.copy(c.sun).lerp(new THREE.Color('#ffffff'), 0.5);
    this.cloudMat.color.copy(c.low).lerp(new THREE.Color('#ffffff'), 0.75 - c.stars * 0.68);
    this.glow.color.setScalar(0.55 + c.glow * 0.45);

    // 그림자 격자가 흔들리지 않게 위치를 끊어서 옮깁니다.
    const fx = Math.round(focus.x / 2) * 2, fz = Math.round(focus.z / 2) * 2;
    this.sun.target.position.set(fx, 0, fz);
    this.sun.position.set(fx + 55, 95, fz + 38);
    this.skyGroup.position.copy(camera.position);
    this.orb.position.set(250, 300, 175);
    this.orb.rotation.set(0.4, 0.6, 0);
    for (const cl of this.clouds.children) { cl.position.x += dt * 2.2; if (cl.position.x > 330) cl.position.x = -330; }

    const flick = 1 + Math.sin(this.time * 13) * 0.08 + Math.sin(this.time * 23.7) * 0.06;
    this.fire.intensity = (18 + c.glow * 150) * flick;
    const lit = Math.max(0, c.glow - 0.3);
    this.poolMat.opacity = lit * 0.55;
    this.haloMat.opacity = lit * 0.75;
    for (const m of this.flames) {
      const p = (m.userData.p + this.time * 0.75) % 1, r = (1 - p) * 0.95;
      const a = m.userData.a + this.time;
      m.position.set(Math.cos(a) * r, 0.8 + p * 3.8, Math.sin(a) * r);
      m.scale.setScalar(1.25 * (1 - p) + 0.12);
      m.rotation.set(a, a * 1.3, 0);
    }
  }
}

// 선분이 처음 부딪히는 비율(0~1). 안 부딪히면 1.
export function sweep(a, b, pad = 0) {
  const d = [b.x - a.x, b.y - a.y, b.z - a.z], o = [a.x, a.y, a.z];
  let best = 1;
  for (const c of colliders) {
    let t0 = 0, t1 = best;
    const lo = [c.x0 - pad, c.y0 - pad, c.z0 - pad], hi = [c.x1 + pad, c.y1 + pad, c.z1 + pad];
    for (let i = 0; i < 3 && t0 <= t1; i++) {
      if (Math.abs(d[i]) < 1e-6) { if (o[i] < lo[i] || o[i] > hi[i]) t0 = 2; continue; }
      const p = (lo[i] - o[i]) / d[i], q = (hi[i] - o[i]) / d[i];
      t0 = Math.max(t0, Math.min(p, q)); t1 = Math.min(t1, Math.max(p, q));
    }
    if (t0 <= t1 && t0 < best) best = t0;
  }
  return best;
}

export { HALF, colliders };
