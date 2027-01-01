// 머더 게임 화면: 능력 버튼, 조준, 체력, 효과, 시체·총·구급상자, 길 안내
import * as THREE from 'three';
import { ACTS, HACK_RANGE, KILL_TIME, USE_RANGE } from 'shared/acts.js';
import { terminals, exit, jail, clampHome } from 'shared/map.js';
import { SKINS } from 'shared/avatar.js';
import { Character, drop } from './character.js';
import { Kill, LYING, killFilm, layTorn } from './kill.js';
import { sweep } from './world.js';
import { makeProp } from './props.js';
import { HEAL_STEPS, healStep } from './moves.js';
import { sound } from './sound.js';
import { $, el, put, putNum } from './ui.js';

const HP_NONE = { hp: 0, max: 100, cd: {}, charge: {}, fast: 0, slow: 0, cola: 0, inv: 0, mask: 0, block: 0, stun: 0, chan: null };
const cube = new THREE.BoxGeometry(1, 1, 1), shard = new THREE.IcosahedronGeometry(0.62, 1);
const near2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

// 캐릭터별 킬 모션의 효과: 이름 → [색, 조각 수, 퍼지는 모양, 소리]
const KILL_FX = {
  bonk: ['#ffd43b', 8, { y: 1, up: 6, spread: 12, size: 0.3, life: 0.4 }, 'bonk'], thud: ['#e03131', 10, { y: -1 }, 'punch'],
  spray: ['#c04dff', 5, { y: 0.6, up: 3, spread: 6, size: 0.3, life: 0.4 }, 'spray'], splat: ['#ffffff', 7, { y: 0.6, up: 4, spread: 7, size: 0.28, life: 0.4 }, 'gulp'],
  salt: ['#ffffff', 12, { y: 1.8, up: 0.5, spread: 4, size: 0.14, life: 0.5 }, 'salt'], hay: ['#e8c34a', 22, { y: 2, up: 5, spread: 9, size: 0.4, life: 0.8 }, 'swing'],
  snow: ['#ffffff', 16, { y: 0.6, up: 5, spread: 10, size: 0.34, life: 0.5 }, 'snow'], ice: ['#c9efff', 7, { y: -2, up: 7, spread: 9, size: 0.26, life: 0.6 }, 'ice'],
  knock: [null, 0, null, 'knock'], gasp: [null, 0, null, 'gasp'], dance: [null, 0, null, 'dance'], pop: [null, 0, null, 'pop'], crackle: ['#e6f8ff', 12, { y: -0.6, up: 5, spread: 12, size: 0.3, life: 0.5 }, 'crack'], shatter: ['#c9efff', 40, { y: -1, up: 10, spread: 20, size: 0.7, life: 0.9 }, 'shatter'],
};

export class Act {
  constructor({ scene, camera, controls, net, world, getGame, makeChar, removeChar }) {
    Object.assign(this, { scene, camera, controls, net, world, getGame, makeChar, removeChar });
    this.bits = []; this.decoys = []; this.kills = []; this.bodies = new Map(); this.guns = new Map(); this.kits = new Map(); this.marks = new Map();
    this.ray = new THREE.Raycaster();
    this.reset();
    controls.onTap = (x, y) => this.tap(x, y);
    addEventListener('keydown', (e) => {
      if (!controls.enabled || e.repeat || e.metaKey || e.altKey || /INPUT|TEXTAREA/.test(document.activeElement?.tagName ?? '')) return;
      const a = e.code === 'KeyQ' ? this.weapon : this.acts.find((k) => `Key${this.keys[k]}` === e.code);
      if (e.ctrlKey && (a || e.code === 'KeyF')) e.preventDefault(); // 컨트롤(시프트락)을 누른 채로 써도 브라우저 단축키가 되지 않게
      if (a) this.use(a);
      if (e.code === 'KeyF') this.interact();
    });
    $('#use').addEventListener('pointerdown', (e) => { e.preventDefault(); this.interact(); });
  }

  reset() {
    this.role = null; this.acts = []; this.keys = {}; this.mates = new Map(); this.me = { ...HP_NONE }; this.meAt = 0;
    this.w = { bodies: [], guns: [], kits: [], hack: terminals.map(() => 0), open: false };
    this.stat = new Map(); this.deadInfo = null; this.torn = new Set(); this.marked = new Map(); // 조각난 사람, 모션의 흔적이 남은 사람(색이 변함 등) → 그 모션
    $('#acts').replaceChildren();
    this.syncWorld();
    for (const d of this.decoys) this.removeChar(d); this.decoys = [];
    for (const k of this.kills) k.end(); this.kills = [];
    for (const b of this.bits) this.scene.remove(b.m); this.bits = [];
    Object.assign(this.controls, { boost: 1, cola: false, dash: 0, frozen: false, fly: false, cage: null, busy: false });
  }

  get state() { return this.getGame()?.state; }
  get mine() { const g = this.getGame(); return g?.state?.players.find((p) => p.id === g.me); }
  get weapon() { return this.acts.find((k) => ACTS[k].aim); } // 무기가 없는 군인·군사경찰은 펀치
  get isMafia() { return this.role?.team === 'Mafia'; }
  get out() { const m = this.mine; return !!m && (!m.alive || m.escaped); }
  get canAct() { return !!this.state?.act && !!this.role && !this.out && !this.me.jailed && !this.controls.frozen; }
  left(ms) { return Math.max(0, ms - (performance.now() - this.meAt)); }

  setRole(m) {
    this.role = { ...m.role, key: m.key };
    this.mates = new Map(m.mates);
    // 총·칼·톤파·가위는 공격 Q, 나머지 능력은 차례로 E, R, T
    const own = m.role.acts.find((a) => ACTS[a].aim && ACTS[a].hold), rest = m.role.acts.filter((a) => a !== own);
    this.acts = own ? [own, ...rest] : rest;
    this.keys = Object.fromEntries([...(own ? [[own, 'Q']] : []), ...rest.map((a, i) => [a, 'ERT'[i]])]);
    $('#acts').replaceChildren(...this.acts.map((a) => {
      const b = el('button'); b.type = 'button'; b.dataset.a = a;
      b.append(el('kbd', '', this.keys[a]), el('span', 'n', ACTS[a].name), el('span', 'c'), el('i'));
      b.children[0].translate = b.children[2].translate = false;
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); this.use(a); });
      return b;
    }));
  }

  // ── 능력 쓰기 ──────────────────────────────────────────
  ready(a) { return this.canAct && !this.me.chan && !this.left(this.me.cd[a] ?? 0) && !(ACTS[a].charges && !(this.me.charge[a] > 0)) && performance.now() > (this.wait ?? 0); }

  others(filter = () => true) {
    const g = this.getGame();
    return [...g.chars.values()].filter((c) => c.id !== g.me && c.root.visible && !c.ghost && !this.stat.get(c.id)?.jail && filter(c));
  }

  // 앞쪽에서 가장 가까운 사람
  closest(range, filter) {
    const p = this.controls.pos, ry = this.controls.ry;
    let best = null, score = Infinity;
    for (const c of this.others(filter)) {
      const q = c.root.position, d = near2(p, q);
      if (d > range || Math.abs(p.y - q.y) > 6) continue;
      const a = Math.abs(Math.atan2(Math.sin(Math.atan2(q.x - p.x, q.z - p.z) - ry), Math.cos(Math.atan2(q.x - p.x, q.z - p.z) - ry)));
      if (a > 2 && d > 3.5) continue;
      const s = d + a * 2.2;
      if (s < score) { score = s; best = c; }
    }
    return best;
  }

  use(a, at = null) {
    if (!this.ready(a)) return;
    const A = ACTS[a], c = this.controls, msg = { t: 'act', a };
    const foe = (x) => !(this.isMafia && this.mates.has(x.id));
    let target = null;
    if (a === 'gun') {
      const r = at ?? this.autoAim();
      target = r.target; msg.d = r.point.toArray();
      c.ry = Math.atan2(r.point.x - c.pos.x, r.point.z - c.pos.z);
    } else if (A.aim) target = this.closest(A.range + 1, foe);
    else if (a === 'arrest') { target = this.closest(A.range, foe); if (!target) return this.hint('Get closer to the person you want to arrest'); } else if (a === 'heal') {
      target = this.closest(A.range, (x) => this.stat.get(x.id)?.hp);
      if (!target && this.me.hp >= this.me.max) return this.hint('Get closer to someone who is hurt');
    }
    if (target && a !== 'gun') c.ry = Math.atan2(target.root.position.x - c.pos.x, target.root.position.z - c.pos.z);
    if (target) msg.to = target.id;
    msg.ry = c.ry;
    c.emote = 0;
    this.wait = performance.now() + 250; // 답이 오기 전에 연달아 보내지 않음
    this.net.send(msg);
    if (a === 'dash') c.dash = A.dur;
    if (a === 'blink') { this.poof(c.pos); c.blink(A.range); this.poof(c.pos); }
  }

  // 화면을 누르면 첫 번째 무기로 공격
  tap(x, y) {
    if (!this.canAct) return;
    const a = this.weapon;
    if (!a) return;
    this.use(a, a === 'gun' ? this.aimAt((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2) : null);
  }

  aimAt(nx, ny) {
    this.ray.setFromCamera({ x: nx, y: ny }, this.camera);
    const o = this.ray.ray.origin, d = this.ray.ray.direction, end = o.clone().addScaledVector(d, 170);
    const wall = sweep(o, end) * 170;
    let target = null, dist = wall;
    const box = new THREE.Box3(), hit = new THREE.Vector3();
    for (const c of this.others()) {
      const p = c.root.position, w = 1.5 + p.distanceTo(o) * 0.012; // 멀수록 조금 넉넉하게
      box.min.set(p.x - w, p.y, p.z - w); box.max.set(p.x + w, p.y + 6, p.z + w);
      if (this.ray.ray.intersectBox(box, hit) && hit.distanceTo(o) < dist) { dist = hit.distanceTo(o); target = c; }
    }
    return { target, point: o.clone().addScaledVector(d, Math.max(4, dist)) };
  }
  // 버튼으로 쏠 때: 화면 가운데에 가장 가까운 사람
  autoAim() {
    if (this.controls.locked) return this.aimAt(0, 0); // 시프트락: 가운데 조준점
    let best = null, score = 0.3; const v = new THREE.Vector3();
    for (const c of this.others()) {
      v.copy(c.root.position); v.y += 3; v.project(this.camera);
      if (v.z < 1 && Math.hypot(v.x, v.y) < score) { score = Math.hypot(v.x, v.y); best = v.clone(); }
    }
    return best ? this.aimAt(best.x, best.y) : this.aimAt(0, 0.1);
  }

  // E: 가까이 있는 것 쓰기
  nearby() {
    if (!this.canAct) return null;
    const p = this.controls.pos, at = (o) => Math.hypot(p.x - o.pos[0], p.z - o.pos[2]);
    if (this.me.chan?.k === 'hack') return { k: 'stop', text: 'Stop hacking' };
    if (this.me.chan) return null;
    if (this.role.key === 'citizen') { const g = this.w.guns.find((o) => at(o) < USE_RANGE - 1.5); if (g) return { k: 'gun', id: g.id, text: 'Pick up the gun' }; }
    const b = this.w.bodies.find((o) => !o.found && at(o) < USE_RANGE - 1);
    if (b) return { k: 'report', id: b.id, text: 'Report the corpse' };
    if (!this.isMafia) { const i = terminals.findIndex((t, n) => this.w.hack[n] < 1 && Math.hypot(p.x - t.x, p.z - t.z) < HACK_RANGE - 0.3); if (i >= 0) return { k: 'hack', id: i, text: 'Hack' }; }
    return null;
  }
  interact() {
    const n = this.nearby();
    if (!n) return;
    if (n.k === 'stop') return this.net.send({ t: 'stop-use' });
    if (n.k === 'hack') { const t = terminals[n.id], p = this.controls.pos; this.controls.ry = Math.atan2(t.x - p.x, t.z - p.z); this.controls.emote = 0; }
    this.net.send({ t: 'use', k: n.k, id: n.id });
  }

  hint(text) {
    put($('#hint'), text); $('#hint').classList.add('on');
    clearTimeout(this.hintT); this.hintT = setTimeout(() => $('#hint').classList.remove('on'), 1600);
  }

  // ── 서버에서 온 정보 ─────────────────────────────────────
  onMe(m) {
    if (m.hp < this.me.hp && this.me.max) { $('#hurt').classList.remove('on'); void $('#hurt').offsetWidth; $('#hurt').classList.add('on'); }
    if (m.chan && !this.me.chan) this.chanAt = performance.now();
    this.me = m; this.meAt = performance.now(); this.wait = 0;
  }
  onStat(u) {
    this.stat = new Map(u);
    this.dress();
  }
  onWorld(w) {
    for (const [i, h] of w.hack.entries()) if (h >= 1 && this.w.hack[i] < 1) sound.done();
    if (w.open && !this.w.open) sound.day();
    this.w = w; this.syncWorld();
  }

  // 무기, 투명, 변장, 빛을 캐릭터에 입힘
  dress() {
    const g = this.getGame();
    if (!g?.state) return;
    for (const p of g.state.players) {
      const c = g.chars.get(p.id), s = this.stat.get(p.id) ?? {};
      if (!c) continue;
      const isMe = p.id === g.me, mask = s.mask && g.state.players.find((q) => q.id === s.mask);
      const gone = !p.alive || p.escaped, see = this.out || this.isMafia || isMe;
      c.setLook(mask ? mask.look : p.look, gone || !!s.inv);
      c.masked = !!mask;
      c.nameTag.textContent = mask && !isMe ? mask.name : p.name;
      c.tag.classList.toggle('mate', !gone && this.isMafia && this.mates.has(p.id) && g.state.phase !== 'end');
      c.tag.classList.toggle('gh', gone);
      if (s.hp) c.nameTag.textContent += ` ${s.hp}%`; // 의무병에게만 옴
      c.hidden = (gone && !this.out) || !!s.gone || (!!s.inv && !see) || this.kills.some((k) => k.victimId === p.id);
      c.setHold(gone || this.kills.some((k) => k.killer === c && k.film.bare) ? null : s.ch === 'heal' ? 'medkit' : s.h ?? null);
      c.setGlow(!!s.glow && !gone && !isMe); // 내 화면은 눈부시지 않게
      c.block = !!s.blk;
      c.hurt = !!s.hurt && !gone;
      c.setStun(!!s.stun && !gone);
      if (c.busy !== (s.ch ?? null)) { c.busy = s.ch ?? null; c.busyT = 0; }
    }
  }

  syncWorld() {
    const sync = (map, list, make, set) => {
      for (const o of list) { let m = map.get(o.id); if (!m) { m = make(o); map.set(o.id, m); } set?.(m, o); }
      for (const [id, m] of map) if (!list.some((o) => o.id === id)) { if (m instanceof Character) m.dispose(); else drop(m); map.delete(id); }
    };
    sync(this.bodies, this.w.bodies, (o) => { // 쓰러진 사람
      const p = this.state?.players.find((q) => q.id === o.pid), c = new Character(this.scene, p?.look ?? { skin: 0 });
      c.animate(0.016);
      this.kills.forEach((k) => { if (k.victimId === o.pid) this.leave(k); });
      const marked = this.marked.get(o.pid);
      if (this.torn.has(o.pid)) layTorn(c); marked?.mark(c);
      for (const k in LYING) c[k].rotation.set(...LYING[k]);
      c.root.rotation.set(0, o.pos[3], 0); c.body.rotation.x = -Math.PI / 2; c.body.position.set(0, 0.55, 2.5 + c.lift);
      c.root.position.set(o.pos[0], o.pos[1], o.pos[2]);
      const pool = new THREE.Mesh(new THREE.CircleGeometry(2.6, 20), new THREE.MeshLambertMaterial({ color: marked?.pool ?? '#7a0f17', transparent: true, opacity: 0.85 }));
      pool.rotation.x = -Math.PI / 2; pool.position.y = 0.12; pool.scale.setScalar(0.01); c.root.add(pool); c.pool = pool;
      return c;
    });
    sync(this.guns, this.w.guns, (o) => {
      const g = new THREE.Group(), m = makeProp.gun(); m.scale.setScalar(1.5); m.rotation.x = -Math.PI / 2; g.add(m);
      const ring = new THREE.Mesh(new THREE.RingGeometry(1.3, 1.7, 24), new THREE.MeshBasicMaterial({ color: '#ffd43b', side: THREE.DoubleSide }));
      ring.rotation.x = -Math.PI / 2; ring.position.y = -1.6; g.add(ring);
      g.position.set(o.pos[0], o.pos[1] + 1.8, o.pos[2]); this.scene.add(g); return g;
    });
    sync(this.kits, this.w.kits, (o) => { const m = makeProp.medkit(); m.scale.setScalar(1.25); m.rotation.x = -0.5; m.position.set(o.pos[0], o.pos[1] + 1.6, o.pos[2]); this.scene.add(m); return m; });
    this.world.setHack(this.w.hack, this.w.open);
  }

  // ── 효과 ──────────────────────────────────────────────
  burst(pos, color, n = 10, { up = 8, spread = 9, size = 0.5, life = 0.6, y = 3 } = {}) {
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(shard, new THREE.MeshBasicMaterial({ color, transparent: true }));
      m.position.set(pos.x, pos.y + y, pos.z); m.scale.setScalar(size * (0.6 + Math.random() * 0.8));
      this.scene.add(m);
      this.bits.push({ m, v: new THREE.Vector3((Math.random() - 0.5) * spread, up * (0.3 + Math.random()), (Math.random() - 0.5) * spread), t: 0, life: life * (0.7 + Math.random() * 0.6), g: 20 });
    }
  }
  leave(k) { if (k.torn) this.torn.add(k.victimId); if (k.film.mark) this.marked.set(k.victimId, k.film); } // 시체에 남는 흔적
  splash(p, ry) { this.burst({ x: p.x + Math.sin(ry) * 3.2, y: p.y, z: p.z + Math.cos(ry) * 3.2 }, '#4be37a', 12, { y: 3.4, up: 5, spread: 7, size: 0.32, life: 0.5 }); } // 비커의 약이 튐
  poof(pos) { this.burst(pos, '#dfe5f2', 16, { up: 4, spread: 12, size: 1.1, life: 0.55 }); sound.poof(); }
  line(a, b) {
    const m = new THREE.Mesh(cube, new THREE.MeshBasicMaterial({ color: '#fff3b0', transparent: true }));
    m.position.lerpVectors(a, b, 0.5); m.scale.set(0.12, 0.12, a.distanceTo(b)); m.lookAt(b);
    this.scene.add(m); this.bits.push({ m, v: new THREE.Vector3(), t: 0, life: 0.16, g: 0 });
  }

  fx(m) {
    const g = this.getGame(), c = g?.chars.get(m.id);
    if (!c) return;
    const me = m.id === g.me, pos = me ? this.controls.pos : c.root.position, far = near2(this.controls.pos, pos), vol = Math.max(0, 1 - far / 75);
    const say = (f) => { if (vol > 0.03) sound.at(vol, f); };
    switch (m.k) {
      case 'swing': c.act(m.a); if (m.a === 'knife' && c.hold === 'beaker') setTimeout(() => this.splash(pos, c.root.rotation.y), 170); say(m.a === 'punch' || (m.a === 'knife' && c.fists) ? sound.punch : sound.swing); break;
      case 'shot': {
        c.setHold('gun'); c.act('gun'); say(sound.shot);
        const from = new THREE.Vector3(pos.x, pos.y + 4.1, pos.z);
        if (m.d) { const to = new THREE.Vector3(...m.d); from.addScaledVector(to.clone().sub(from).normalize(), 2.6); this.line(from, to); this.burst(from, '#ffd43b', 5, { y: 0, up: 3, spread: 6, size: 0.35, life: 0.2 }); }
        break;
      }
      case 'hit': c.flinch(); this.burst(pos, '#e03131', 12); say(sound.hit); break;
      case 'blocked': this.burst(pos, '#ffe066', 14, { spread: 14 }); say(sound.block); break;
      case 'healed': this.burst(pos, '#51cf66', 12, { up: 10, spread: 5 }); say(sound.heal); break;
      case 'dash': c.act('dash'); say(sound.dash); if (SKINS[c.look.skin].cry) say(sound.cry); if (c.hold === 'bone') setTimeout(() => { const p = c.root.position, ry = c.root.rotation.y; this.burst({ x: p.x + Math.sin(ry) * 3, y: p.y, z: p.z + Math.cos(ry) * 3 }, '#ece8da', 8, { y: 0.4, up: 5, spread: 9, size: 0.3, life: 0.4 }); say(sound.knock); }, 300); break; // 뼈로 내려침
      case 'block': say(sound.click); break;
      case 'throw': c.act('throw'); say(sound.swing); break;
      case 'drink': c.act(m.a); say(sound.drink); break;
      case 'whistle': c.act('whistle'); say(sound.whistle); break;
      case 'call': c.act('call'); sound.call(); this.hint(me ? 'You now glow for the Civilian team' : `${c.nameTag.textContent} called for backup`); break;
      case 'kill': { // 칼 킬 모션: 모두에게 보임
        const v = g.chars.get(m.to), mine = m.to === g.me;
        if (me) { this.controls.pos.set(m.pos[0], m.pos[1], m.pos[2]); this.controls.ry = m.pos[3]; this.controls.vy = this.controls.speed = this.controls.dash = this.controls.emote = 0; } else c.place(m.pos);
        c.root.position.set(m.pos[0], m.pos[1], m.pos[2]); c.root.rotation.y = m.pos[3];
        const film = killFilm(c.look);
        c.setHold(film.bare ? null : 'knife'); c.action = null;
        const p = mine ? this.controls.pos : v?.root.position, from = p && [p.x, p.y, p.z, v?.root.rotation.y ?? 0];
        this.kills.push(new Kill(this.scene, c, m.to, v?.look ?? { skin: 0 }, from, m.dur, (what, at) => {
          const d = Math.max(0, 1 - near2(this.controls.pos, at) / 75), say = (f) => { if (d > 0.03) sound.at(d, f); };
          if (what === 'hit' || what === 'rip') { this.burst({ x: at.x, y: at.y - (what === 'rip' ? 0 : 1.5), z: at.z }, '#e03131', what === 'rip' ? 26 : 14, { y: 0 }); say(sound.hit); if (what === 'rip') say(sound.crack); } else if (what === 'boom') {
            for (const color of ['#ff2b2b', '#ff8a5c', '#1a0a0c']) this.burst({ x: at.x, y: 1, z: at.z }, color, 16, { y: 0, up: 16, spread: 26, size: 0.6, life: 0.9 });
            say(sound.boom); $('#blast').animate([{ opacity: 0.5 * d }, { opacity: 0 }], 800);
          } else if (what === 'smoke') { const q = c.body.getWorldPosition(new THREE.Vector3()); for (const color of ['#dfe5f2', '#8d8a9c', '#5b3a86']) this.burst({ x: q.x, y: 0, z: q.z }, color, 9, { y: 2.6, up: 5, spread: 12, size: 1.3, life: 0.6 }); say(sound.poof); } else if (what === 'draw') say(sound.draw); else if (what === 'slice') { this.burst({ x: at.x, y: at.y - 0.8, z: at.z }, '#ffffff', 5, { y: 0, up: 5, spread: 14, size: 0.22, life: 0.3 }); say(sound.slice); }
          else if (KILL_FX[what]) { const [color, n, opts, name] = KILL_FX[what]; if (n) this.burst(at, color, n, { y: 0, ...opts }); say(sound[name]); } else if (what === 'beep') say(sound.click); else if (what === 'gulp') { this.burst({ x: at.x, y: at.y + 0.4, z: at.z }, '#4be37a', 5, { y: 0, up: 3, spread: 4, size: 0.2, life: 0.4 }); say(sound.gulp); } else if (what === 'fizz') { this.burst({ x: at.x, y: at.y + 0.6, z: at.z }, '#6dff95', 9, { y: 0, up: 7, spread: 4, size: 0.26, life: 0.6 }); say(sound.fizz); } else if (what === 'slam') { this.burst({ x: at.x, y: 0.2, z: at.z }, '#c9ced9', 12, { y: 0, up: 5, spread: 12, life: 0.45 }); say(sound.punch); } else say(sound.swing);
        }, film));
        if (v) v.hidden = true;
        break;
      }
      case 'killend': this.kills = this.kills.filter((k) => { if (k.killer !== c) return true; this.leave(k); k.end(); return false; }); this.dress(); break;
      case 'poof': this.poof(m.pos ? { x: m.pos[0], y: m.pos[1], z: m.pos[2] } : pos); break;
      case 'clone': { // 분신은 앞으로 달려가고 본체는 투명해짐
        const p = g.state.players.find((q) => q.id === m.id), d = this.makeChar({ ...p, name: c.nameTag.textContent, look: c.look });
        d.id = null; d.setLook(c.look, false); d.place(m.pos); d.dir = m.pos[3]; d.hurt = c.hurt; d.ttl = m.dur / 1000; d.run = 24;
        this.decoys.push(d); this.poof(pos); break;
      }
    }
  }

  onDead(m) {
    this.deadInfo = { at: performance.now(), revive: m.revive };
    sound.died();
  }

  // ── 매 프레임 ──────────────────────────────────────────
  update(dt, now) {
    const s = this.state, c = this.controls, me = this.me, mine = this.mine;
    if (!s || !mine) return;
    const jailed = me.jailed && (s.phase === 'day' || s.phase === 'night'), home = s.locked && !this.out && !jailed;
    c.fly = this.out; c.busy = !!me.chan;
    c.boost = this.out || !s.act ? 1 : (this.left(me.fast) ? 1.35 : 1) * (this.left(me.slow) ? 0.5 : 1);
    c.cola = this.left(me.cola) > 0;
    if (c.cola) c.stamina = Math.min(100, c.stamina + dt * 40);
    c.cage = this.out ? null : jailed ? (x, z) => [Math.min(jail.x + 3.9, Math.max(jail.x - 3.9, x)), Math.min(jail.z + 3.9, Math.max(jail.z - 3.9, z))] : home ? (x, z) => clampHome(mine.seat, x, z) : null;
    if (me.chan?.k === 'hack' && c.speed > 4 && now - this.chanAt > 400) { this.net.send({ t: 'stop-use' }); this.chanAt = now + 600; }

    // 킬 모션. 서버가 시체를 보내 주면 그 자리의 모형을 치움
    for (const k of this.kills) k.update();
    const over = this.kills.filter((k) => k.over && (k.t > KILL_TIME + 0.8 || this.w.bodies.some((b) => b.pid === k.victimId)));
    if (over.length) { this.kills = this.kills.filter((k) => !over.includes(k)); over.forEach((k) => { this.leave(k); k.end(); }); this.dress(); }
    c.frozen = this.kills.some((k) => !k.over && (k.killer.id === mine.id || k.victimId === mine.id)) || this.left(me.stun) > 0;
    if (this.left(me.stun)) c.dash = c.emote = 0;
    if (this.kills.some((k) => k.victimId === mine.id)) this.getGame().chars.get(mine.id).root.visible = false;
    for (const b of this.bodies.values()) if (b.pool.scale.x < 1) b.pool.scale.setScalar(Math.min(1, b.pool.scale.x + dt * 0.8));

    // 분신
    for (const d of this.decoys) {
      const p = d.root.position, sx = Math.sin(d.dir), sz = Math.cos(d.dir), step = d.run * dt;
      const a = { x: p.x, y: p.y + 2.5, z: p.z }, b = { x: p.x + sx * (step + 2), y: a.y, z: p.z + sz * (step + 2) };
      if (sweep(a, b, 0.8) >= 1 && Math.abs(b.x) < 86 && Math.abs(b.z) < 86) { p.x += sx * step; p.z += sz * step; } else d.dir += 1.9;
      d.root.rotation.y = d.dir; d.speed = d.run; d.air = false; d.animate(dt); d.ttl -= dt;
    }
    if (this.decoys.some((d) => d.ttl <= 0)) this.decoys = this.decoys.filter((d) => { if (d.ttl > 0) return true; this.poof(d.root.position); this.removeChar(d); return false; });

    for (const b of this.bits) {
      b.t += dt; b.v.y -= b.g * dt; b.m.position.addScaledVector(b.v, dt);
      b.m.material.opacity = Math.max(0, 1 - b.t / b.life);
      if (b.t >= b.life) { this.scene.remove(b.m); b.m.material.dispose(); }
    }
    this.bits = this.bits.filter((b) => b.t < b.life);
    for (const g of this.guns.values()) g.rotation.y += dt * 2;
    for (const k of this.kits.values()) k.rotation.y += dt * 1.2;
    this.hud(now, jailed);
  }

  hud(now, jailed) {
    const s = this.state, me = this.me, on = !!this.role && s.phase !== 'lobby' && s.phase !== 'end' && !this.out;
    document.body.classList.toggle('fighting', on);
    document.body.classList.toggle('acting', on && !!s.act && !jailed);
    // 체력
    $('#hp i').style.transform = `scaleX(${me.max ? me.hp / me.max : 0})`;
    put($('#hp span'), `${me.hp} / ${me.max}`);
    // 능력 버튼
    for (const b of $('#acts').children) {
      const a = b.dataset.a, left = this.left(me.cd[a] ?? 0), total = (this.role.cd?.[a] ?? ACTS[a].cd) * 1000, n = ACTS[a].charges ? me.charge[a] : null;
      b.classList.toggle('off', left > 0 || n === 0);
      put(b.children[2], String(left > 950 ? Math.ceil(left / 1000) : n ?? ''));
      b.children[2].classList.toggle('num', left <= 950 && n !== null);
      b.children[3].style.transform = `scaleY(${Math.min(1, left / total)})`;
    }
    // E 안내
    const n = on ? this.nearby() : null, use = $('#use');
    use.hidden = !n;
    if (n) put(use.lastElementChild, n.text);
    // 붙어 있는 동안의 진행
    const ch = on ? me.chan : null, box = $('#chan');
    box.hidden = !ch;
    if (ch) {
      const past = (now - this.chanAt) / 1000, k = ch.k === 'hack' ? this.w.hack[ch.to] ?? 0 : 1 - this.left(ch.left) / ch.total;
      putNum(box.children[0], ch.k === 'hack' ? 'Hacking' : ch.k === 'arrest' ? 'Arresting' : HEAL_STEPS[healStep(past)], ch.k === 'hack' ? `${Math.floor(k * 100)}%` : '');
      box.lastElementChild.firstElementChild.style.transform = `scaleX(${k})`;
    }
    // 목표
    const done = this.w.hack.filter((h) => h >= 1).length, goal = $('#goal');
    let text = '', num = '';
    if (s.phase === 'lobby' || s.phase === 'end' || s.phase === 'reveal') text = '';
    else if (this.out) {
      const left = this.deadInfo?.revive ? Math.ceil((this.deadInfo.revive - (now - this.deadInfo.at)) / 1000) : 0;
      if (left > 0 && s.phase === 'day') { text = 'Time until you revive:'; num = `${left}s`; }
    } else if (jailed && me.back) { text = 'You were arrested. Time until you revive:'; num = `${Math.ceil(this.left(me.back) / 1000)}s`; }
    else if (jailed) text = 'You were arrested. You face a vote in the morning';
    else if (s.phase === 'night') text = this.isMafia ? 'Choose who dies tonight' : 'Your door is locked. You are healing';
    else if (s.phase === 'day') { text = this.isMafia ? 'Kill the whole Civilian team. Hacked:' : this.w.open ? 'Get out through the south exit!' : 'Hack the machines'; if (this.isMafia || !this.w.open) num = `${done}/${terminals.length}`; }
    if (this.left(me.stun)) { text = 'You are knocked out'; num = `${Math.ceil(this.left(me.stun) / 1000)}s`; }
    else if (this.left(me.inv)) { text = 'Invisible'; num = `${Math.ceil(this.left(me.inv) / 1000)}s`; }
    else if (this.left(me.mask)) { text = 'Disguised'; num = `${Math.ceil(this.left(me.mask) / 1000)}s`; }
    putNum(goal, text, num);
    this.markers(on || this.out);
  }

  // 기계, 탈출구, 총, 신고된 시체까지의 거리 표시
  markers(on) {
    const s = this.state, list = [];
    if (on && s.phase === 'day') {
      if (!this.isMafia || this.out) { // 화면이 복잡하지 않게 가까운 기계 5대만
        const p = this.controls.pos, far = (t) => Math.hypot(t.x - p.x, t.z - p.z);
        terminals.map((t, i) => ({ ...t, i })).filter(({ i }) => this.w.hack[i] < 1).sort((a, b) => far(a) - far(b)).slice(0, 5).forEach((t) => list.push([`t${t.i}`, t.x, 8, t.z, 'Hack', '']));
      }
      if (this.w.open) list.push(['exit', exit.x, 14, exit.z, 'Exit', 'go']);
      if (this.role?.key === 'citizen') for (const g of this.w.guns) list.push([g.id, g.pos[0], g.pos[1] + 5, g.pos[2], 'Gun', 'gun']);
      for (const b of this.w.bodies) if (b.found) list.push([b.id, b.pos[0], b.pos[1] + 4, b.pos[2], b.name, 'body']);
    }
    const v = new THREE.Vector3();
    for (const [id, x, y, z, name, cls] of list) {
      let m = this.marks.get(id);
      if (!m) { m = el('div', `mark ${cls}`); m.append(el('b', '', name), el('small')); $('#labels').append(m); this.marks.set(id, m); }
      v.set(x, y, z).project(this.camera);
      const show = v.z < 1 && Math.abs(v.x) < 1.05 && Math.abs(v.y) < 1.05;
      m.style.display = show ? '' : 'none';
      if (show) m.style.transform = `translate(${((v.x + 1) / 2) * innerWidth}px, ${((1 - v.y) / 2) * innerHeight}px)`;
      const d = `${Math.round(Math.hypot(this.controls.pos.x - x, this.controls.pos.z - z))}m`;
      if (m.lastElementChild.textContent !== d) m.lastElementChild.textContent = d;
    }
    for (const [id, m] of this.marks) if (!list.some((l) => l[0] === id)) { m.remove(); this.marks.delete(id); }
  }
}
