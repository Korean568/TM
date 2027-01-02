// 내 캐릭터 조작: 키보드·마우스·터치 입력, 이동과 충돌, 따라다니는 카메라
import * as THREE from 'three';
import { colliders, sweep, HALF } from './world.js';

// 이동 값은 낚시 게임과 같습니다.
const WALK = 13.5, RUN = 26, JUMP = 37, GRAVITY = 92, STEP = 1.3;
const R = 0.85, TALL = 5.2;

const EMOTE_KEYS = { KeyZ: 1, KeyX: 2, KeyC: 3 };
const MOVE_KEYS = /^(Key[WASD]|Space|Arrow\w+|Shift\w+)$/;
const SHOULDER = 1.9; // 시프트락: 카메라를 오른쪽 어깨 뒤로 옮기는 거리

const hitAt = (x, y, z) => {
  for (const c of colliders) {
    if (x + R > c.x0 && x - R < c.x1 && z + R > c.z0 && z - R < c.z1 && y + TALL > c.y0 && y < c.y1) return c;
  }
  return null;
};

export class Controls {
  constructor(canvas, camera) {
    this.camera = camera;
    this.pos = new THREE.Vector3();
    this.vy = 0; this.ry = 0; this.ground = true; this.speed = 0; this.turn = 0; this.emote = 0;
    this.stamina = 100; this.tired = false; this.rest = 0;
    this.yaw = 0; this.pitch = 0.32; this.dist = 17; this.shown = 17; this.eye = 0;
    this.keys = new Set();
    this.stick = { id: null, x: 0, y: 0, run: false };
    this.enabled = false;
    this.canvas = canvas;
    this.lock = false; this.cursor = false; this.busy = false; this.ctrl = false; this.side = 0; this.noGrab = false; this.freeing = false; // 시프트락 · 마우스가 필요한 화면 · 해킹 등을 하는 중
    this.onJump = () => {};
    this.onTap = () => {}; // 화면을 짧게 누름
    this.breath = 1; // 스태미나가 몇 배 오래가는지
    this.boost = 1; this.cola = false; this.dash = 0; this.fly = false; this.cage = null; this.frozen = false; // 능력이 바꾸는 값

    const typing = () => /INPUT|TEXTAREA/.test(document.activeElement?.tagName ?? '');
    addEventListener('keydown', (e) => {
      const ctrl = e.code.startsWith('Control');
      if (ctrl) this.ctrl = true;
      if (!this.enabled || typing() || e.metaKey || e.altKey) return;
      if (ctrl) { if (!e.repeat) this.setLock(!this.lock); return; }
      if (e.ctrlKey) { if (!MOVE_KEYS.test(e.code)) return; e.preventDefault(); } // 컨트롤을 누른 채로도 움직일 수 있음
      if (this.locked && !this.held && !e.repeat) this.grab(); // 컨트롤 키만으로는 브라우저가 마우스를 못 묶게 할 때가 있어서, 움직일 때 다시 묶음
      if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
      this.keys.add(e.code);
      if (!e.repeat && EMOTE_KEYS[e.code]) this.play(EMOTE_KEYS[e.code]);
    });
    addEventListener('keyup', (e) => { this.keys.delete(e.code); if (e.code.startsWith('Control')) this.ctrl = false; });
    addEventListener('blur', () => { this.ctrl = false; this.release(); });
    // Esc를 누르거나 다른 창으로 가서 마우스가 풀리면 시프트락도 끔
    let had = false;
    document.addEventListener('pointerlockchange', () => {
      if (had && !this.held && !this.freeing && this.locked) this.lock = false; // 투표 때문에 우리가 푼 것이면 그대로 둠
      had = this.held; this.freeing = false;
    });

    // 끌어서 시점 회전 (손가락이 여러 개여도 각각 처리)
    const drags = new Map();
    const knob = document.querySelector('#stick'), nub = knob.firstElementChild;
    canvas.addEventListener('pointerdown', (e) => {
      if (!this.enabled) return;
      const chatting = typing(); // 채팅창을 닫으려고 누른 것은 공격이 아님
      document.activeElement?.blur();
      if (this.locked && e.pointerType === 'mouse') { // 시프트락: 화면 가운데를 공격
        if (!this.held) this.grab();
        if ((this.held || this.noGrab) && !e.button && !chatting) this.onTap(innerWidth / 2, innerHeight / 2);
        return;
      }
      canvas.setPointerCapture(e.pointerId);
      if (e.pointerType === 'touch' && e.clientX < innerWidth * 0.42 && e.clientY > innerHeight * 0.3 && this.stick.id === null) {
        this.stick = { id: e.pointerId, x: 0, y: 0, ox: e.clientX, oy: e.clientY };
        knob.style.left = `${e.clientX}px`; knob.style.top = `${e.clientY}px`;
        knob.classList.add('on');
      } else drags.set(e.pointerId, [e.clientX, e.clientY, e.clientX, e.clientY, performance.now(), e.button || chatting]);
    });
    canvas.addEventListener('pointermove', (e) => {
      if (e.pointerId === this.stick.id) {
        let x = (e.clientX - this.stick.ox) / 52, y = (e.clientY - this.stick.oy) / 52;
        const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
        this.stick.run = l > 0.95; // 끝까지 밀면 달리기
        knob.classList.toggle('run', this.stick.run);
        this.stick.x = x; this.stick.y = y;
        nub.style.transform = `translate(${x * 40}px, ${y * 40}px)`;
        return;
      }
      if (this.held || (this.locked && this.noGrab && e.pointerType === 'mouse')) { // 마우스를 묶지 못하는 창에서도 움직인 만큼은 돌아감
        if (!this.enabled) return;
        const cut = (v) => Math.min(150, Math.max(-150, v)); // 가끔 튀는 값을 막음
        this.yaw -= cut(e.movementX) * 0.0035;
        this.pitch = Math.min(1.35, Math.max(-0.5, this.pitch + cut(e.movementY) * 0.003));
        return;
      }
      const d = drags.get(e.pointerId);
      if (!d) return;
      this.yaw -= (e.clientX - d[0]) * 0.0065;
      this.pitch = Math.min(1.35, Math.max(-0.5, this.pitch + (e.clientY - d[1]) * 0.005));
      d[0] = e.clientX; d[1] = e.clientY;
    });
    const up = (e) => {
      const d = drags.get(e.pointerId);
      if (d && e.type === 'pointerup' && !d[5] && performance.now() - d[4] < 300 && Math.hypot(e.clientX - d[2], e.clientY - d[3]) < 10) this.onTap(e.clientX, e.clientY);
      drags.delete(e.pointerId);
      if (e.pointerId === this.stick.id) this.dropStick();
    };
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    canvas.addEventListener('wheel', (e) => {
      if (!this.enabled) return;
      e.preventDefault();
      this.dist = Math.min(38, Math.max(5, this.dist * (1 + Math.sign(e.deltaY) * 0.12)));
    }, { passive: false });
    this.dropStick = () => {
      this.stick = { id: null, x: 0, y: 0, run: false };
      nub.style.transform = '';
      knob.classList.remove('on', 'run');
    };
    const jump = document.querySelector('#jump');
    jump.addEventListener('pointerdown', (e) => { e.preventDefault(); this.keys.add('Space'); });
    for (const n of ['pointerup', 'pointercancel', 'pointerleave']) jump.addEventListener(n, () => this.keys.delete('Space'));
  }

  // 시프트락: 마우스를 화면 가운데에 묶어 끌지 않아도 시점이 돌고, 캐릭터는 늘 보는 쪽을 봄
  get locked() { return this.lock && !this.cursor; }
  get held() { return document.pointerLockElement === this.canvas; }
  setLock(on) { this.lock = on; this.grab(); }
  needCursor(on) { if (on !== this.cursor) { this.cursor = on; if (this.lock) this.grab(); } }
  grab() {
    if (this.locked === this.held) return;
    if (!this.locked) { this.freeing = true; return document.exitPointerLock(); }
    const fail = () => { this.noGrab = true; }; // 화면을 누를 때 다시 해 봄
    try { this.canvas.requestPointerLock()?.then?.(() => { this.noGrab = false; }, fail); } catch { fail(); }
  }

  release() { this.keys.clear(); this.dropStick(); }

  play(n) { this.emote = this.emote === n ? 0 : n; }

  teleport([x, y, z, ry]) {
    this.pos.set(x, y, z);
    this.vy = 0; this.ry = ry; this.yaw = ry + Math.PI; this.pitch = 0.32; this.emote = 0; this.ground = true; this.speed = 0; this.dash = 0;
    this.eye = y; this.shown = 6;
  }

  // 앞으로 순간이동: 벽 앞에서 멈춤
  blink(far) {
    const p = this.pos, sx = Math.sin(this.ry), sz = Math.cos(this.ry), lim = HALF - 1.5;
    let best = 0;
    for (let d = 0.5; d <= far; d += 0.5) {
      const x = p.x + sx * d, z = p.z + sz * d;
      if (Math.abs(x) > lim || Math.abs(z) > lim || hitAt(x, p.y + STEP, z)) break;
      best = d;
    }
    p.x += sx * best; p.z += sz * best; p.y += best ? STEP : 0; this.ground = false;
  }

  update(dt) {
    const k = this.keys, on = (...c) => c.some((x) => k.has(x));
    if (on('ArrowLeft')) this.yaw += dt * 2.4;
    if (on('ArrowRight')) this.yaw -= dt * 2.4;
    let f = on('KeyW', 'ArrowUp') - on('KeyS', 'ArrowDown') - this.stick.y;
    let s = on('KeyD') - on('KeyA') + this.stick.x;
    const len = Math.hypot(f, s);
    const moving = this.enabled && !this.frozen && len > 0.15;
    const run = (on('ShiftLeft', 'ShiftRight') || this.stick.run) && !this.tired;
    const want = moving ? (run ? RUN : WALK) : 0;
    this.speed += (want - this.speed) * (1 - Math.exp(-dt * (want > this.speed ? 8 : 13)));
    if (this.speed < 0.4) this.speed = 0;
    if (this.fly) return this.float(dt, f, s, moving, this.frozen ? 0 : on('Space') - on('KeyV'));
    const before = this.ry;
    if (moving) {
      const sin = Math.sin(this.yaw), cos = Math.cos(this.yaw);
      this.dir = Math.atan2(-sin * f + cos * s, -cos * f - sin * s);
      this.emote = 0;
    }
    let vx = 0, vz = 0;
    if ((this.dash -= dt) > 0) { vx = Math.sin(this.ry) * 72; vz = Math.cos(this.ry) * 72; this.speed = RUN; } else if (this.speed) {
      if (!this.locked) this.face(this.dir, dt * 12);
      vx = Math.sin(this.dir) * this.speed * this.boost; vz = Math.cos(this.dir) * this.speed * this.boost;
    }
    if (this.locked && this.enabled && !this.frozen && !this.busy && !(this.dash > 0)) this.face(this.yaw + Math.PI, dt * 25);
    this.turn = (this.ry - before) / Math.max(dt, 0.001);
    this.tire(dt);
    if (this.enabled && !this.frozen && on('Space') && this.ground) { this.vy = JUMP; this.ground = false; this.emote = 0; this.onJump(); }

    const n = Math.max(1, Math.ceil(dt / 0.009)), h = dt / n;
    for (let i = 0; i < n; i++) this.step(vx * h, vz * h, h);
    if (this.cage) { const [x, z] = this.cage(this.pos.x, this.pos.z); this.pos.x = x; this.pos.z = z; }
  }

  // 몸을 그쪽으로 돌림
  face(a, k) { this.ry += Math.atan2(Math.sin(a - this.ry), Math.cos(a - this.ry)) * Math.min(1, k); }

  // 유령: 벽을 통과하며 날아다님
  float(dt, f, s, moving, rise) {
    const sin = Math.sin(this.yaw), cos = Math.cos(this.yaw), p = this.pos, v = moving ? 30 : 0, before = this.ry;
    if (moving) {
      const l = Math.max(1, Math.hypot(f, s));
      if (!this.locked) this.face(Math.atan2(-sin * f + cos * s, -cos * f - sin * s), dt * 12);
      p.x += ((-sin * f + cos * s) / l) * v * dt; p.z += ((-cos * f - sin * s) / l) * v * dt;
      if (this.stick.id !== null) rise -= (f / l) * Math.sin(this.pitch) * 0.9 - 0.25; // 휴대폰: 보는 쪽으로 오르내림
      this.emote = 0;
    }
    if (this.locked) this.face(this.yaw + Math.PI, dt * 25);
    p.y = Math.min(60, Math.max(0, p.y + rise * 22 * dt));
    const lim = HALF - 1.5;
    p.x = Math.min(lim, Math.max(-lim, p.x)); p.z = Math.min(lim, Math.max(-lim, p.z));
    this.vy = 0; this.ground = true; this.speed = moving ? 5 : 0; this.turn = (this.ry - before) / Math.max(dt, 0.001);
  }

  // 달리면 약 12초 만에 바닥나고, 멈추거나 걸으면 약 5초 만에 가득 참. 바닥나면 30까지 찰 때까지 못 달림
  tire(dt) {
    if (this.speed > WALK + 3 && !this.cola && !(this.dash > 0)) {
      this.stamina = Math.max(0, this.stamina - (dt * 8.3) / this.breath);
      this.rest = 0.8;
      if (!this.stamina) this.tired = true;
    } else if ((this.rest -= dt) < 0) {
      this.stamina = Math.min(100, this.stamina + dt * 20);
      if (this.stamina >= 30) this.tired = false;
    }
  }

  // 서버로 보내는 상태 (1 = 공중, 4 = 올라가는 중)
  get flags() { return (this.ground ? 0 : 1) | (this.vy > 0 ? 4 : 0); }

  step(dx, dz, h) {
    const p = this.pos, lim = HALF - 1.5;
    for (const [ax, d] of [['x', dx], ['z', dz]]) {
      if (!d) continue;
      const old = p[ax];
      p[ax] = Math.min(lim, Math.max(-lim, old + d));
      const c = hitAt(p.x, p.y + 0.01, p.z);
      if (!c) continue;
      const rise = c.y1 - p.y;
      if (this.ground && rise <= STEP && !hitAt(p.x, c.y1 + 0.01, p.z)) p.y = c.y1; // 낮은 턱은 그냥 올라감
      else p[ax] = old;
    }
    this.vy = Math.max(-110, this.vy - GRAVITY * h);
    p.y += this.vy * h;
    let landed = false;
    if (p.y <= 0) { p.y = 0; landed = true; }
    const c = hitAt(p.x, p.y, p.z);
    if (c) {
      if (this.vy <= 0) { p.y = c.y1; landed = true; } else { p.y = c.y0 - TALL - 0.001; this.vy = 0; }
    }
    if (landed) this.vy = 0;
    this.ground = landed;
  }

  updateCamera(dt) {
    this.eye += (this.pos.y - this.eye) * (1 - Math.exp(-dt * 18));
    const head = new THREE.Vector3(this.pos.x, this.eye + 4.8, this.pos.z);
    this.side += ((this.locked ? SHOULDER : 0) - this.side) * (1 - Math.exp(-dt * 12));
    if (this.side > 0.01) { const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw)); head.addScaledVector(right, this.side * sweep(head, head.clone().addScaledVector(right, this.side), 0.35)); }
    const dir = new THREE.Vector3(Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), Math.cos(this.yaw) * Math.cos(this.pitch));
    let d = this.dist * sweep(head, head.clone().addScaledVector(dir, this.dist), 0.35);
    if (dir.y < 0) d = Math.min(d, (head.y - 0.5) / -dir.y);
    d = Math.max(0.3, d);
    this.shown = d < this.shown ? d : this.shown + (d - this.shown) * (1 - Math.exp(-dt * 7)); // 벽에 가리면 바로 당기고, 풀릴 때는 천천히
    this.camera.position.copy(head).addScaledVector(dir, this.shown);
    this.camera.lookAt(head);
  }
}
