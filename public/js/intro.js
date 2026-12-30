// 게임이 시작될 때 나오는 역할 공개 장면: 어둠 속에서 내 캐릭터가 걸어 나오고, 조명이 켜지면서 역할다운 동작을 합니다.
import * as THREE from 'three';
import { ACTS } from 'shared/acts.js';
import { Character } from './character.js';
import { sound } from './sound.js';
import { $, el } from './ui.js';
import { Kill, ROLE_FILMS, filmRoot } from './kill.js';
import { SKINS } from 'shared/avatar.js';

// 순서: 어둠 속에서 걸어 나오며 녹음이 나옴 → 녹음이 끝나는 순간 조명이 켜지고 역할과 모션이 공개됨
const VOICE_AT = 0.2, VOICE = 6.37; // 초: 녹음 시작 · 녹음 길이(긴 쪽)
const WALK = 3.4, AFTER = 8.8; // 초: 걸어 나오는 시간 · 공개한 뒤 보여 주는 시간 (server/rules.js의 reveal 시간 안에 끝나야 함)
const ease = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// 역할마다 하는 동작 [시작(초), 동작]. every초마다 되풀이. busy = 계속하는 동작
const SHOWS = {
  killer: { hold: 'knife', every: 2, do: [[0, 'dash', 'dash'], [0.42, 'knife', 'swing']] },
  spy: { hold: 'knife', every: 1.8, do: [[0, 'mask', 'poof'], [0.9, 'knife', 'swing']] },
  hero: { hold: 'gun', every: 1.4, do: [[0.2, 'gun', 'shot']] },
  citizen: { every: 3.2, do: [[0, 'cola', 'drink'], [1.6, 'energy', 'drink']] },
};

export class Intro {
  constructor() {
    this.on = false;
    this.camera = new THREE.PerspectiveCamera(40, 1, 0.1, 200);
    const s = (this.scene = new THREE.Scene());
    s.background = new THREE.Color('#05060b');
    s.fog = new THREE.Fog('#05060b', 24, 52);
    const floor = new THREE.Mesh(new THREE.CircleGeometry(60, 40), new THREE.MeshLambertMaterial({ color: '#3a3f52' }));
    floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true;
    this.disc = new THREE.Mesh(new THREE.CylinderGeometry(5.4, 5.6, 0.3, 40), new THREE.MeshLambertMaterial({ color: '#565d78' }));
    this.disc.position.y = 0.15; this.disc.receiveShadow = true;
    this.back = new THREE.SpotLight('#ffffff', 900, 60, 0.6, 0.6, 1.6); // 뒤에서 비추는 조명 (그림자만 보임)
    this.back.position.set(0, 15, -15); this.back.castShadow = true; this.back.shadow.mapSize.setScalar(1024);
    this.front = new THREE.SpotLight('#fff4e0', 0, 70, 0.6, 0.7, 1.4);
    this.front.position.set(5, 13, 18); this.front.target.position.set(0, 3, 0);
    this.fill = new THREE.HemisphereLight('#aab4ff', '#22263a', 0.12);
    this.flash = new THREE.PointLight('#ffd43b', 0, 30, 1.5); this.flash.position.set(-1.5, 4.5, 5);
    this.rays = new THREE.Group(); this.rays.position.set(0, 5, -9);
    this.rayMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, fog: false });
    for (let i = 0; i < 10; i++) {
      const g = new THREE.BufferGeometry(), a = (i / 10) * Math.PI * 2, w = 0.16;
      g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, Math.cos(a - w) * 40, Math.sin(a - w) * 40, 0, Math.cos(a + w) * 40, Math.sin(a + w) * 40, 0], 3));
      this.rays.add(new THREE.Mesh(g, this.rayMat));
    }
    s.add(floor, this.disc, this.back, this.back.target, this.front, this.front.target, this.fill, this.flash, this.rays);
    this.bits = [];
    $('#intro-skip').addEventListener('click', () => { sound.click(); this.stop(); });
  }

  // role = { key, name, team, desc, acts, color }, mates = [{ name, look, role }]
  start(role, look, mates) {
    this.stop();
    const evil = role.team === 'Mafia';
    Object.assign(this, { on: true, at: performance.now(), t: 0, stage: 0, role, look, step: 0, cycle: -1, masked: false, maskLook: null, show: SHOWS[role.key] ?? SHOWS.citizen });
    this.tint = new THREE.Color(evil ? '#e03131' : '#3b8beb');
    this.rayMat.color.copy(this.tint); this.rayMat.opacity = 0;
    this.me = new Character(this.scene, look);
    this.me.place([0, 0, -13, 0]);
    this.film = ROLE_FILMS[role.key] ?? null; this.play = null; this.showAt = VOICE_AT + VOICE; this.hush = null;
    this.mates = (this.film ? [] : mates).map((m, i) => {
      const c = new Character(this.scene, m.look), side = i % 2 ? 1 : -1, n = Math.floor(i / 2) + 1;
      c.goal = [side * n * 4.4, 0, -1.8 - n * 1.2]; c.place([side * (n * 4.4 + 6), 0, -14, 0]); c.root.visible = false;
      if (m.role === 'Mafia') this.maskLook = m.look;
      return c;
    });
    const box = $('#intro');
    box.style.setProperty('--role', evil ? '#ff5a5a' : '#6db8ff');
    $('#intro-team').textContent = `${role.team} team`;
    $('#intro-name').textContent = role.name;
    $('#intro-desc').textContent = role.desc;
    $('#intro-acts').replaceChildren(...role.acts.map((a) => el('span', '', ACTS[a].name)));
    $('#intro-mates').textContent = mates.length ? `Teammates: ${mates.map((m) => `${m.name} (${m.role})`).join(', ')}` : '';
    box.className = 'wait';
    document.body.classList.add('intro');
  }

  // 사용자가 영상으로 보여 준 역할 모션
  startFilm() {
    const base = new THREE.Object3D(), c = this.me; base.position.y = 0.3;
    c.setHold(this.film.hold === undefined ? 'knife' : this.film.hold);
    if (this.film.paint) { const m = new THREE.MeshLambertMaterial({ color: this.film.paint }); c.prop.children.forEach((o) => { if (o.material.color.getHSL({}).l < 0.037) o.material = m; }); } // 어두운 배경에서도 총과 톤파가 보이게
    const other = (this.look.skin + 1 + Math.floor(Math.random() * (SKINS.length - 1))) % SKINS.length;
    this.play = new Kill(this.scene, c, null, { skin: other }, null, this.film.time * 1000, (what, at) => {
      if (what === 'hit') { this.burstSmall('#e03131', { x: at.x, y: at.y - 1.2, z: at.z + 0.5 }, 14, 0.3); sound.at(0.9, sound.hit); } else if (what === 'slam') { this.burstSmall('#c9ced9', { x: at.x + 1.5, y: 0.6, z: at.z }, 10, 0.35); sound.at(0.7, sound.punch); } else if (what === 'click') sound.click(); else if (what === 'tap') sound.at(0.35, sound.punch); else if (what === 'clash') { const p = this.me.root.position; this.burstSmall('#ffe066', { x: p.x, y: p.y + 4, z: p.z + 2 }, 9, 0.13); sound.at(0.6, sound.punch); } else if (what === 'crack') sound.crack(); else if (what === 'pop') { this.burstSmall('#ffffff', at, 14, 0.14); sound.click(); sound.at(0.5, sound.poof); } else sound.at(0.7, sound.swing);
    }, this.film, base);
    this.play.begin = this.at + this.showAt * 1000;
  }

  stop() {
    if (!this.on) return;
    this.on = false;
    this.play?.end(); this.play = null;
    this.hush?.(); this.hush = null;
    this.me.dispose(); this.mates.forEach((c) => c.dispose());
    this.bits.forEach((b) => this.scene.remove(b.m)); this.bits = [];
    $('#intro').className = '';
    document.body.classList.remove('intro');
  }

  burst() {
    const g = new THREE.BoxGeometry(1, 1, 1);
    for (let i = 0; i < 44; i++) {
      const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: i % 3 ? this.tint : '#ffffff', fog: false }));
      const a = Math.random() * 6.283, v = 6 + Math.random() * 13;
      m.position.set(0, 3, -1.5); m.scale.setScalar(0.18 + Math.random() * 0.35);
      this.scene.add(m);
      this.bits.push({ m, v: new THREE.Vector3(Math.cos(a) * v, 5 + Math.random() * 13, Math.sin(a) * v * 0.6 - 3) });
    }
  }

  perform(what, noise) {
    const c = this.me;
    c.busy = null;
    if (what.startsWith('busy:')) { c.busy = what.slice(5); c.busyT = 0; } else if (what === 'mask') { // 스파이: 마피아의 모습으로 바뀌었다가 돌아옴
      this.masked = !this.masked;
      if (this.maskLook) c.setLook(this.masked ? this.maskLook : this.look);
      this.burstSmall();
    } else c.act(what);
    if (what === 'gun') this.flash.intensity = 260;
    if (noise) sound.at(0.8, sound[noise]);
  }
  burstSmall(color = '#dfe5f2', at = null, n = 16, size = 0.5) {
    const g = new THREE.BoxGeometry(1, 1, 1);
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color }));
      m.position.set((Math.random() - 0.5) * 3, 1 + Math.random() * 4, (Math.random() - 0.5) * 2); m.scale.setScalar(size * (1 + Math.random() * 1.2));
      if (at) m.position.set(at.x + Math.random() - 0.5, at.y + Math.random() * 0.6, at.z + Math.random() - 0.5);
      this.scene.add(m);
      this.bits.push({ m, v: new THREE.Vector3((Math.random() - 0.5) * 8, 3 + Math.random() * 4, (Math.random() - 0.5) * 8), quick: true });
    }
  }

  update(dt, aspect) {
    const t = (this.t = (performance.now() - this.at) / 1000), box = $('#intro'), c = this.me;
    // 녹음은 처음에 시작. 파일을 아직 못 받았으면 1초까지 기다림
    if (!this.hush && this.stage === 0 && t >= VOICE_AT && t < 1.2 && (this.hush = sound.voice())) this.showAt = t + VOICE;
    const SHOW = this.showAt, POINT = this.film ? SHOW + this.film.show : SHOW, MATES = this.film ? SHOW + (this.film.info ?? this.film.show + 0.4) : SHOW + 1.8, END = SHOW + AFTER;
    if (t > END) return this.stop();
    // 걸어 나오기
    const k = Math.min(1, t / WALK);
    let moving = t < WALK;
    if (this.play) {
      const f = this.play.t, { z, ry } = filmRoot(this.film, f);
      this.play.update();
      moving = f > this.film.walk[0] && f < this.film.walk[1];
      c.root.position.z = z; c.root.rotation.y = ry; c.speed = moving ? 6 : 0;
    } else {
      c.root.position.set(0, k > 0.62 ? 0.3 : 0, -13 + 13 * k);
      c.speed = moving ? 6 : 0;
    }
    const foot = Math.floor(c.m.ph / Math.PI);
    if (foot !== this.foot) { this.foot = foot; if (moving) sound.step(); }
    // 조명이 켜지며 공개
    if (this.stage === 0 && t >= SHOW) {
      this.stage = 1; box.className = 'show';
      if (this.film) this.startFilm(); else c.setHold(this.show.hold ?? null);
      this.burst(); sound.reveal(this.role.team === 'Mafia');
    }
    if (this.stage && !this.film) {
      const p = t - SHOW - 0.15, cyc = Math.floor(p / this.show.every);
      if (p >= 0 && cyc !== this.cycle) { this.cycle = cyc; this.step = 0; }
      const next = this.show.do[this.step];
      if (p >= 0 && next && p - cyc * this.show.every >= next[0]) { this.step++; this.perform(next[1], next[2]); }
    }
    if (this.stage === 1 && t >= MATES) { this.stage = 2; box.classList.add('more'); this.mates.forEach((m) => { m.root.visible = true; }); }
    const lit = ease(SHOW, SHOW + 0.12, t), out = 1 - ease(END - 0.5, END, t);
    this.front.intensity = 330 * lit * out;
    this.fill.intensity = (0.12 + 0.75 * lit) * out;
    this.back.intensity = 900 * out * ease(0, 0.5, t);
    this.back.color.copy(this.tint).lerp(new THREE.Color('#ffffff'), 1 - lit * 0.75);
    this.flash.intensity *= Math.exp(-dt * 16);
    this.rayMat.opacity = 0.16 * lit * out;
    this.rays.rotation.z += dt * 0.12;
    c.animate(dt);
    for (const m of this.mates) {
      if (!m.root.visible) continue;
      const p = m.root.position, dx = m.goal[0] - p.x, dz = m.goal[2] - p.z, d = Math.hypot(dx, dz), s = Math.min(d, dt * 13);
      if (d > 0.05) { p.x += (dx / d) * s; p.z += (dz / d) * s; m.speed = 11; m.root.rotation.y = Math.atan2(dx, dz) * Math.min(1, d / 2); } else { m.speed = 0; m.root.rotation.y = 0; if (m.hold !== 'knife') m.setHold('knife'); }
      m.animate(dt);
    }
    for (const b of this.bits) { b.v.y -= (b.quick ? 6 : 22) * dt; b.m.position.addScaledVector(b.v, dt); b.m.rotation.x += dt * 4; b.m.rotation.y += dt * 5; b.m.scale.multiplyScalar(Math.exp(-dt * (b.quick ? 3.5 : 0.9))); if (b.m.position.y < 0.1 && b.v.y < 0) { b.m.position.y = 0.1; b.v.multiplyScalar(0.3); } }
    // 카메라: 낮은 곳에서 천천히 다가가다가, 공개될 때 확 당김
    const tall = aspect < 1, wide = this.mates.length ? ease(MATES, MATES + 1, t) : 0;
    const [f1, f2] = this.film?.far ?? [5, 2.5], far = this.film ? f1 * ease(SHOW, SHOW + 0.18, t) + f2 * ease(POINT - 1.3, POINT, t) : 0; // 앞으로 걸어 나와도 칼끝까지 보이게
    const near = far + (tall ? 27 : 20.5) - 4 * ease(0, SHOW, t) - 0.5 * ease(SHOW, SHOW + 0.18, t) + wide * (tall ? 9 : 5) - ease(SHOW + 1, END, t) * 1.2;
    const shake = this.stage ? Math.exp(-(t - SHOW) * 7) * 0.35 : 0;
    this.camera.aspect = aspect; this.camera.updateProjectionMatrix();
    this.camera.position.set(Math.sin(t * 0.35) * 1.2 + (Math.random() - 0.5) * shake, 2.4 + 1.6 * ease(SHOW, SHOW + 0.6, t) + (Math.random() - 0.5) * shake, near);
    this.camera.lookAt(0, (tall ? 1.4 : 2.6) - ease(SHOW, SHOW + 0.3, t) * (tall ? 1 : 1.1) + (this.film ? ease(SHOW, SHOW + 0.3, t) * 1.1 + ease(POINT - 0.6, POINT + 0.3, t) * 0.5 + (this.film.low ?? 0) * ease(SHOW, SHOW + 0.3, t) : 0), 0); // 글씨가 얼굴을 가리지 않게 몸을 위쪽에 둠
  }
}
