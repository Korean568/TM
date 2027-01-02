// 마을 그리기: 건물, 하늘, 낮밤 조명
import * as THREE from 'three';
import { boxes, patches, houses, lamps, graves, clocks, colliders, terminals, exit, HALF } from 'shared/map.js';
import { TILE, textures, litWindows, softDot, cloudPuff } from './textures.js';

const SKY = {
  day: { top: '#6f93ad', low: '#dcd6c8', sun: '#ffe9c4', sunI: 2.7, hemi: 1.45, hemiSky: '#dbe4ea', hemiLow: '#8a7d68', near: 80, far: 330, glow: 0.25, stars: 0 },
  dusk: { top: '#2f3350', low: '#d98a55', sun: '#ffa564', sunI: 2.2, hemi: 1.1, hemiSky: '#b9aecb', hemiLow: '#6e5a4c', near: 60, far: 300, glow: 0.9, stars: 0.25 },
  // c00lkidd가 방에 있을 때: 낮에도 하늘이 껌껌함. 땅은 사람이 보일 만큼만 밝게
  dark: { top: '#000000', low: '#050407', sun: '#c9cdea', sunI: 1.3, hemi: 1.15, hemiSky: '#98a0c0', hemiLow: '#4a4650', near: 45, far: 230, glow: 1, stars: 0 },
  night: { top: '#060810', low: '#1e2636', sun: '#a9bce0', sunI: 0.8, hemi: 0.5, hemiSky: '#7487b0', hemiLow: '#2b2a30', near: 35, far: 210, glow: 1, stars: 1 },
};

const FACES = [ // 법선, 가로축, 세로축
  [[1, 0, 0], [0, 0, -1], [0, 1, 0]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]],
  [[0, 1, 0], [1, 0, 0], [0, 0, -1]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]],
  [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [-1, 0, 0], [0, 1, 0]],
];

// 상자가 아닌 모양들. 모두 가로세로 1, 높이 0~1 안에 들어가는 크기입니다.
const lumpy = (detail, amount, flat) => {
  const g = new THREE.IcosahedronGeometry(0.5, detail), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + amount * (Math.sin(x * 11 + y * 7) + Math.sin(z * 12 - y * 9) + Math.sin(x * 8 - z * 10)) / 3;
    p.setXYZ(i, x * k, y * k, z * k);
  }
  if (flat) g.computeVertexNormals();
  return g.translate(0, 0.5, 0);
};
const gable = (() => { // 용마루가 x축을 따라가는 박공지붕
  const a = [-0.5, 0, 0.5], b = [0.5, 0, 0.5], c = [0.5, 0, -0.5], d = [-0.5, 0, -0.5], e = [-0.5, 1, 0], f = [0.5, 1, 0];
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([a, b, f, a, f, e, c, d, e, c, e, f, d, a, e, b, c, f, d, c, b, d, b, a].flat(), 3));
  g.computeVertexNormals();
  return g;
})();
const solidOf = (g) => (g.index ? g.toNonIndexed() : g);
const pyramid = solidOf(new THREE.ConeGeometry(Math.SQRT1_2, 1, 4).rotateY(Math.PI / 4).translate(0, 0.5, 0)); pyramid.computeVertexNormals();
const SHAPES = { cyl: solidOf(new THREE.CylinderGeometry(0.5, 0.5, 1, 14).translate(0, 0.5, 0)), ball: lumpy(2, 0.16), far: lumpy(1, 0.16), rock: lumpy(1, 0.2, true), gable, pyramid };

function addShape(b, tex, pos, nor, uv, col, idx) {
  const g = SHAPES[b.shape], P = g.attributes.position, N = g.attributes.normal, start = pos.length / 3, turn = b.axis === 'z', T = TILE[tex];
  const w = turn ? b.d : b.w, d = turn ? b.w : b.d, main = new THREE.Color(b.color), end = new THREE.Color(b.end ?? b.color), n = new THREE.Vector3(), face = new THREE.Vector3();
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i) * w, y = P.getY(i) * b.h, z = P.getZ(i) * d;
    n.set(N.getX(i) / w, N.getY(i) / b.h, N.getZ(i) / d).normalize();
    // 무늬가 늘어나지 않게 삼각형마다 한 방향을 고름
    if (i % 3 === 0) { face.set(0, 0, 0); for (let k = i; k < i + 3; k++) { face.x += N.getX(k) / w; face.y += N.getY(k) / b.h; face.z += N.getZ(k) / d; } face.normalize(); }
    const ax = Math.abs(face.x), ay = Math.abs(face.y), az = Math.abs(face.z), c = ax > 0.9 ? end : main;
    // 지붕은 경사를 따라, 나머지는 보이는 쪽에서 질감을 입힘
    if (b.shape === 'gable') uv.push(...(ax > 0.9 ? [z / T, y / T] : [x / T, (Math.sign(n.z) * -z + y) * 0.72 / T]));
    else if (b.shape === 'pyramid') uv.push((ax > az ? z : x) / T, y / T);
    else uv.push(...(ay > ax && ay > az ? [(b.x + x) / T, (b.z + z) / T] : ax > az ? [(b.z + z) / T, (b.y + y) / T] : [(b.x + x) / T, (b.y + y) / T]));
    const [px, pz, nx, nz] = turn ? [z, -x, n.z, -n.x] : [x, z, n.x, n.z];
    pos.push(b.x + px, b.y + y, b.z + pz); nor.push(nx, n.y, nz);
    const shade = tex === 'leaf' ? 0.62 + 0.5 * P.getY(i) : 1; // 나뭇잎은 아래쪽이 어두움
    col.push(c.r * shade, c.g * shade, c.b * shade); idx.push(start + i);
  }
}

// 같은 재질의 블록을 하나의 메시로 합쳐서 그리기 호출을 줄입니다.
function mergeBoxes(list, tex) {
  const pos = [], nor = [], uv = [], col = [], idx = [];
  const color = new THREE.Color();
  for (const b of list) {
    if (b.shape) { addShape(b, tex, pos, nor, uv, col, idx); continue; }
    color.set(b.color);
    const c = [b.x, b.y + b.h / 2, b.z], s = [b.w / 2, b.h / 2, b.d / 2];
    for (const [n, u, v] of FACES) {
      if (n[1] === -1 && b.y <= 0) continue;
      const start = pos.length / 3;
      for (const [su, sv] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const p = [0, 1, 2].map((i) => c[i] + (n[i] + u[i] * su + v[i] * sv) * s[i]);
        pos.push(...p); nor.push(...n); col.push(color.r, color.g, color.b);
        const dot = (a) => (p[0] * a[0] + p[1] * a[1] + p[2] * a[2]) / TILE[tex];
        uv.push(dot(u), dot(v));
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
    for (const b of boxes) if (!b.hide) (groups[b.shape === 'far' ? 'far' : b.tex] ??= []).push(b); // 먼 나무는 그림자가 없어서 따로
    patches.forEach((p, i) => (groups[p.tex] ??= []).push({ ...p, y: 0, h: 0.03 + i * 0.012, flat: true }));
    for (const [name, list] of Object.entries(groups)) {
      const far = name === 'far', tex = far ? 'leaf' : name;
      const mat = tex === 'glow' ? this.glow : new THREE.MeshLambertMaterial({ vertexColors: true, map: maps[tex] ?? null });
      const mesh = new THREE.Mesh(mergeBoxes(list, tex), mat);
      mesh.castShadow = !far && tex !== 'glow' && tex !== 'facade';
      mesh.receiveShadow = true;
      scene.add(mesh);
      if (tex === 'water') this.water = maps.water;
      if (tex === 'facade') { // 밤에 켜지는 먼 빌딩의 창문
        this.cityMat = new THREE.MeshBasicMaterial({ map: litWindows(), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
        scene.add(new THREE.Mesh(mesh.geometry, this.cityMat));
      }
    }
    const groundMap = maps.grass.clone();
    groundMap.repeat.set(800 / TILE.grass, 800 / TILE.grass);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(800, 800), new THREE.MeshLambertMaterial({ color: '#6b7048', map: groundMap }));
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
    const halo = softDot([[0, 'rgba(255,212,138,1)'], [0.35, 'rgba(255,200,120,.45)'], [1, 'rgba(255,190,110,0)']]);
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
    this.picture = null; this.pictures = new Map();
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { top: { value: new THREE.Color() }, low: { value: new THREE.Color() }, pic: { value: null }, on: { value: 0 } },
      vertexShader: 'varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `uniform vec3 top; uniform vec3 low; uniform sampler2D pic; uniform float on; varying vec3 p;
        void main(){ vec3 d = normalize(p); float h = d.y; gl_FragColor = vec4(mix(low, top, smoothstep(0.02, 0.55, h)), 1.);
        if (on > 0.) { // 그림 하늘: 둘레에 열두 장, 그 위에 여덟 장, 머리 위에 한 장
          float a = asin(clamp(h, -1., 1.)), row = a > 0.64 ? 1. : 0.;
          vec2 uv = a > 1.16 ? d.xz / 0.72 + 0.5 : vec2(fract(atan(d.x, -d.z) / 6.28318 * (row > 0. ? 8. : 12.) + 0.5), (a - (row > 0. ? 0.64 : 0.12)) / 0.52);
          vec4 t = texture2D(pic, clamp(uv, 0., 1.));
          if (uv.y > 0. && uv.y < 1. && uv.x > 0. && uv.x < 1.) gl_FragColor.rgb = mix(gl_FragColor.rgb, t.rgb * 0.8, t.a * on);
        }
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
    this.orb = new THREE.Sprite(new THREE.SpriteMaterial({ map: softDot([[0, '#ffffff'], [0.3, '#ffffff'], [0.33, 'rgba(255,255,255,.42)'], [0.5, 'rgba(255,255,255,.14)'], [1, 'rgba(255,255,255,0)']], 256), transparent: true, depthWrite: false, fog: false }));
    this.orb.scale.setScalar(105);
    this.skyGroup = new THREE.Group();
    this.skyGroup.add(this.sky, this.stars, this.orb);
    scene.add(this.skyGroup);

    this.cloudMat = new THREE.SpriteMaterial({ map: cloudPuff(), color: '#ffffff', transparent: true, opacity: 0.8, fog: false, depthWrite: false });
    this.clouds = new THREE.Group();
    const cube = new THREE.BoxGeometry(1, 1, 1);
    for (let i = 0; i < 20; i++) {
      const m = new THREE.Sprite(this.cloudMat), w = 130 + Math.random() * 120;
      m.scale.set(w, w * (0.42 + Math.random() * 0.2), 1);
      m.position.set(Math.random() * 660 - 330, 95 + Math.random() * 60, Math.random() * 660 - 330);
      this.clouds.add(m);
    }
    scene.add(this.clouds);

    // 불꽃
    this.flames = [];
    const flame = softDot([[0, 'rgba(255,244,200,1)'], [0.3, 'rgba(255,170,60,.85)'], [0.65, 'rgba(230,70,20,.35)'], [1, 'rgba(180,30,10,0)']]);
    for (let i = 0; i < 14; i++) {
      const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: flame, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
      m.userData = { p: i / 14, a: i * 2.4 };
      scene.add(m);
      this.flames.push(m);
    }

    // 시계
    for (const [x, y, z, ry] of clocks) {
      const f = textPlane(6, 6, 32);
      const { g } = f, c = f.w / 2;
      g.fillStyle = '#6f3d30'; g.fillRect(0, 0, f.w, f.h);
      g.fillStyle = '#2b2f3a'; g.beginPath(); g.arc(c, c, c - 2, 0, 7); g.fill();
      g.fillStyle = '#ece0c4'; g.beginPath(); g.arc(c, c, c - 13, 0, 7); g.fill();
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
    const roundTop = new THREE.CylinderGeometry(1.9, 1.9, 1, 28).rotateX(Math.PI / 2);
    this.graves = graves.map(([x, z]) => {
      const root = new THREE.Group();
      const mat = new THREE.MeshLambertMaterial({ color: '#8f8b84', map: maps.plaster });
      const slab = new THREE.Mesh(cube, mat); slab.scale.set(3.8, 4, 1); slab.position.y = 2;
      const top = new THREE.Mesh(roundTop, mat); top.position.y = 4;
      const foot = new THREE.Mesh(cube, new THREE.MeshLambertMaterial({ color: '#5a4630' })); foot.scale.set(3.4, 0.4, 4); foot.position.set(0, 0.2, -2.4);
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
    const doorMat = new THREE.MeshLambertMaterial({ color: '#4a2a1c', map: maps.plank }), knobMat = new THREE.MeshLambertMaterial({ color: '#c9a24b' });
    const knob = new THREE.SphereGeometry(0.5, 12, 8);
    this.doors = new THREE.Group();
    for (const { x, z, rot } of houses) {
      const g = new THREE.Group(), d = new THREE.Mesh(cube, doorMat), k = new THREE.Mesh(knob, knobMat);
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
    this.gate = new THREE.Group(); // 쇠창살 문
    const iron = new THREE.MeshLambertMaterial({ color: '#2a2226' }), bar = new THREE.CylinderGeometry(0.17, 0.17, 10, 8);
    for (let k = -4.5; k <= 4.5; k += 0.9) { const m = new THREE.Mesh(bar, iron); m.position.x = k; this.gate.add(m); }
    for (const y of [-3.6, 0, 3.6]) { const m = new THREE.Mesh(cube, iron); m.scale.set(10, 0.4, 0.5); m.position.y = y; this.gate.add(m); }
    this.gate.position.set(exit.x, 5, exit.z);
    this.beacon = new THREE.Mesh(new THREE.CylinderGeometry(3, 3, 120, 16, 1, true), new THREE.MeshBasicMaterial({ color: '#9fd39a', transparent: true, opacity: 0.3, depthWrite: false, fog: false, side: THREE.DoubleSide }));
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
    do { g.font = `600 ${px}px "Oswald Variable", "Noto Sans KR Variable", sans-serif`; px -= 2; } while (g.measureText(text).width > w * 0.92 && px > 12);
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
      this.write(s, p && !p.alive && p.playing ? '#5a5550' : '#2b211b', '#e6cf9a', p ? p.name : `House ${i + 1}`);
    });
    this.graves.forEach(({ root, s }, i) => {
      const p = players.find((q) => q.seat === i && q.playing && !q.alive);
      root.visible = !!p;
      if (p) this.write(s, '#8f8b84', '#2b2723', p.name);
    });
  }

  setLocked(on) { this.doors.visible = on; }

  setHack(hack, open) {
    const key = JSON.stringify([hack.map((h) => Math.floor(h * 100)), open]);
    if (key === this.hackKey) return;
    this.hackKey = key;
    this.screens.forEach((s, i) => { const h = hack[i] ?? 0; this.write(s, h >= 1 ? '#2f5a3a' : '#17120d', h >= 1 ? '#f4ead2' : '#f0b45a', h >= 1 ? 'DONE' : `${Math.floor(h * 100)}%`); });
    this.write(this.exitSign, open ? '#2f5a3a' : '#5c161c', '#f0e3c4', open ? 'EXIT OPEN' : 'EXIT LOCKED');
    this.gate.visible = !open; this.beacon.visible = open;
  }

  // 하늘을 그림으로 바꿈 (public/img의 파일 이름). null이면 원래 하늘
  setPicture(name) {
    if (this.picture === name) return;
    this.picture = name;
    this.setSky(this.mode, true);
    if (!name || this.pictures.has(name)) return;
    new THREE.TextureLoader().load(new URL(`../img/${name}`, import.meta.url).href, (t) => { t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; this.pictures.set(name, t); });
  }

  setSky(mode, instant = false) {
    if (mode === this.mode && !instant) return;
    this.mode = mode;
    const s = SKY[this.picture ? 'dark' : mode];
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
    const U = this.skyMat.uniforms, want = this.picture && this.pictures.get(this.picture);
    U.on.value = Math.min(1, Math.max(0, U.on.value + (want && U.pic.value === want ? dt : -dt) * 1.4)); // 서서히 바뀜
    if (want && !U.on.value) U.pic.value = want;
    this.clouds.visible = U.on.value < 0.5; this.orb.visible = U.on.value < 0.5;
    this.scene.fog.color.copy(c.low);
    this.scene.fog.near = c.near; this.scene.fog.far = c.far;
    this.hemi.color.copy(c.hemiSky); this.hemi.groundColor.copy(c.hemiLow); this.hemi.intensity = c.hemi;
    this.sun.color.copy(c.sun); this.sun.intensity = c.sunI;
    this.stars.material.opacity = c.stars;
    this.stars.visible = c.stars > 0.02 && U.on.value < 0.5;
    this.orb.material.color.copy(c.sun).lerp(new THREE.Color('#ffffff'), 0.5);
    this.cloudMat.opacity = 0.8 - c.stars * 0.45;
    this.cityMat.opacity = Math.max(0, c.glow - 0.4) * 0.75;
    this.water.offset.set(this.time * 0.012, this.time * 0.007);
    this.cloudMat.color.copy(c.low).lerp(new THREE.Color('#ffffff'), 0.75 - c.stars * 0.68);
    this.glow.color.setScalar(0.55 + c.glow * 0.45);

    // 그림자 격자가 흔들리지 않게 위치를 끊어서 옮깁니다.
    const fx = Math.round(focus.x / 2) * 2, fz = Math.round(focus.z / 2) * 2;
    this.sun.target.position.set(fx, 0, fz);
    this.sun.position.set(fx + 55, 95, fz + 38);
    this.skyGroup.position.copy(camera.position);
    this.orb.position.set(250, 300, 175);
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
      const w = 2.6 * (1 - p) + 0.4;
      m.scale.set(w, w * 1.35, 1);
      m.material.opacity = Math.min(1, p * 6) * (1 - p * 0.6);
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
