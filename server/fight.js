// 싸움 판정: 능력, 체력, 체포, 시체, 총, 구급상자, 해킹, 탈출, 승패. 모두 서버에서 정합니다.
import { BONUS, CALL_GLOW, HACK, HACK_CUT, KILL_REST, REGEN, REVIVE, ROLES, STUN, PHASES, isMafia } from './rules.js';
import { ACTS, HACK_RANGE, KILL_TIME, USE_RANGE } from '../shared/acts.js';
import { HALF, houses, terminals, exit, jailSpot } from '../shared/map.js';
import { styleOf } from '../shared/avatar.js';
import { floorAt, sees } from './nav.js';

const dist = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
const chest = (p) => [p.pos[0], p.pos[1] + 3, p.pos[2]];

const NEAR = 2.8; // 킬 모션이 끝났을 때 시체까지의 거리
const perk = (p, k) => styleOf(p.look).perk?.[k] ?? 1; // You만 좋은 점이 있음 (avatar.js)
const SHOW = 500; // 능력을 쓰는 동안만 손에 보임 (ms)

export class Fight {
  constructor(room) { this.room = room; this.clear(); }

  clear() {
    this.bodies = []; this.guns = []; this.kits = [];
    this.hack = terminals.map(() => 0);
    this.open = false; this.winner = null; this.nextId = 1; this.startAt = 0;
    this.worldDirty = true;
  }

  ms(sec) { return (sec * 1000) / this.room.speed; }

  // 한 판이 시작될 때
  begin() {
    this.clear();
    for (const p of this.room.list()) {
      const r = ROLES[p.role];
      Object.assign(p, { hp: r.hp, maxHp: r.hp, cd: {}, until: {}, swungAt: 0, charge: { kit: ACTS.kit.charges, arrest: ACTS.arrest.charges }, chan: null, hold: null, mask: null, kills: new Set(), lived: 0, jailed: false, jailBy: null, escaped: false, known: false, reviveAt: 0, dashHit: null, meDirty: true });
    }
    this.dirty = true;
  }

  mafia(p) { return isMafia(p.role); }
  active(p) { return p.playing && p.alive && !p.escaped; }
  can(p) { return !!PHASES[this.room.phase]?.act && this.active(p) && !p.jailed && !this.on(p, 'kill') && !this.on(p, 'stun'); }
  on(p, key) { return (p.until?.[key] ?? 0) > Date.now(); }
  fx(k, p, more = {}) { this.room.cast({ t: 'fx', k, id: p.id, ...more }); }

  cooldown(p, a, sec = ROLES[p.role].cd?.[a] ?? ACTS[a].cd) {
    p.cd[a] = Math.max(p.cd[a] ?? 0, Date.now() + this.ms(sec));
    p.meDirty = true;
  }

  // ── 능력 ──────────────────────────────────────────────
  act(p, m) {
    const a = m.a, A = Object.hasOwn(ACTS, a) ? ACTS[a] : null, now = Date.now();
    if (!A || !this.can(p) || !ROLES[p.role].acts.includes(a)) return false;
    if ((p.cd[a] ?? 0) > now || p.chan || (A.charges && p.charge[a] <= 0)) return false;
    if (Number.isFinite(m.ry)) p.pos[3] = m.ry % (Math.PI * 2);
    const q = this.room.players.get(String(m.to));
    if (A.hold) this.draw(p, A.hold);
    if (A.hold || a === 'dash') p.until.hide = now + (a === 'dash' ? ACTS.dash.dur * 1000 : 0) + SHOW;
    if (a === 'knife' || a === 'dash') p.swungAt = now;
    if (a !== 'clone' && A.aim) p.until.inv = 0; // 공격하면 모습이 드러남
    this.dirty = true;

    if (a === 'gun') {
      this.cooldown(p, a);
      const dir = Array.isArray(m.d) && m.d.length === 3 && m.d.every(Number.isFinite) ? m.d : null;
      const hit = q && q !== p && this.active(q) && !q.jailed && dist(p.pos, q.pos) < A.range && sees(chest(p), chest(q));
      this.fx('shot', p, { d: hit ? chest(q).map((v) => Math.round(v * 10) / 10) : dir?.map((v) => Math.round(Math.min(400, Math.max(-400, v)) * 10) / 10) });
      if (hit) {
        const friend = !this.mafia(q) && !this.mafia(p);
        this.hurt(q, A.dmg, p, 'gun');
        if (friend) this.die(p, null, 'gun'); // 시민팀을 쏘면 자기도 죽음
      }
      return true;
    }
    if (A.aim) { // 가까이서 휘두르기
      this.cooldown(p, a);
      this.fx('swing', p, { a });
      if (q && q !== p && this.active(q) && !q.jailed && dist(p.pos, q.pos) < A.range * perk(p, 'reach') + 2.5 && Math.abs(p.pos[1] - q.pos[1]) < 6 && sees(chest(p), chest(q))) this.hurt(q, A.dmg, p, a);
      return true;
    }
    if (A.chan) { // 붙어 있어야 하는 능력
      let to = q;
      if (a === 'heal') { if (!to || to === p || dist(p.pos, to.pos) > A.range || to.hp >= to.maxHp) to = p; if (to.hp >= to.maxHp) return false; }
      if (!to || !this.active(to) || to.jailed || (a === 'arrest' && to === p) || dist(p.pos, to.pos) > A.range + 1) return false;
      this.channel(p, a, to.id, A.chan);
      return true;
    }
    if (a === 'kit') p.charge.kit--;
    this.cooldown(p, a);
    switch (a) {
      case 'dash': this.draw(p, 'knife'); p.until.inv = 0; p.until.dash = now + ACTS.dash.dur * 1000 + 150; p.dashHit = new Set(); this.fx('dash', p); break;
      case 'clone': { const dur = this.ms(A.dur * perk(p, 'clone')); p.until.inv = now + dur; p.hold = null; this.fx('clone', p, { pos: p.pos.slice(0, 4), dur }); break; }
      case 'call': p.until.glow = now + this.ms(CALL_GLOW); this.room.castTo((v) => !this.mafia(v), { t: 'fx', k: 'call', id: p.id }); break;
      case 'kit': {
        const x = p.pos[0] + Math.sin(p.pos[3]) * 7, z = p.pos[2] + Math.cos(p.pos[3]) * 7, lim = HALF - 2;
        const far = sees(chest(p), [x, p.pos[1] + 3, z]) ? [x, z] : [p.pos[0], p.pos[2]];
        this.kits.push({ id: `k${this.nextId++}`, pos: [Math.min(lim, Math.max(-lim, far[0])), p.pos[1], Math.min(lim, Math.max(-lim, far[1]))], by: p.id, at: now + 500 });
        this.worldDirty = true; this.fx('throw', p); break;
      }
      case 'whistle': this.fx('whistle', p); for (const f of this.room.list()) if (this.active(f) && !this.mafia(f) && dist(f.pos, p.pos) < 22) { f.until.fast = now + this.ms(A.dur); f.meDirty = true; } break;
      case 'block': p.until.block = now + this.ms(A.dur); this.fx('block', p); break;
      case 'cola': p.until.cola = now + this.ms(A.dur); this.fx('drink', p, { a }); break;
      case 'energy': p.until.fast = now + this.ms(A.dur); this.fx('drink', p, { a }); break;
      case 'disguise': {
        const real = this.room.list().filter((f) => f.role === 'mafia' && f !== p), f = real[Math.floor(Math.random() * real.length)];
        if (!f) return false;
        p.mask = f.id; p.until.mask = now + this.ms(A.dur); this.fx('poof', p); break;
      }
      case 'blink': this.fx('poof', p, { pos: p.pos.slice(0, 3) }); break; // 이동은 화면에서 벽을 확인하고 함
    }
    return true;
  }

  draw(p, hold) { if (p.hold !== hold) { p.hold = hold; this.dirty = true; } }

  channel(p, k, to, sec) {
    const now = Date.now();
    p.chan = { k, to, from: now, end: now + this.ms(sec) };
    p.meDirty = this.dirty = true;
  }
  stop(p) { if (p.chan) { p.chan = null; p.meDirty = this.dirty = true; } }

  // E 키: 해킹, 시체 신고, 총 줍기
  use(p, m) {
    if (!this.can(p) || p.chan) return;
    if (m.k === 'hack') {
      const t = terminals[m.id];
      if (t && !this.mafia(p) && this.hack[m.id] < 1 && Math.hypot(p.pos[0] - t.x, p.pos[2] - t.z) < HACK_RANGE) { p.hold = null; this.channel(p, 'hack', m.id, 9999); }
    } else if (m.k === 'report') {
      const b = this.bodies.find((x) => x.id === m.id);
      if (!b || b.found || b.wait || dist(p.pos, b.pos) > USE_RANGE) return;
      b.found = true;
      const q = this.room.players.get(b.pid);
      if (q) q.known = true;
      this.worldDirty = this.room.dirty = true;
      this.room.announce(`${b.name} was found dead`, `Reported by ${p.name}`);
      this.room.system(`${p.name} reported the body of ${b.name}`);
    } else if (m.k === 'gun') {
      const g = this.guns.find((x) => x.id === m.id);
      if (!g || p.role !== 'citizen' || dist(p.pos, g.pos) > USE_RANGE) return;
      this.guns = this.guns.filter((x) => x !== g);
      this.worldDirty = this.dirty = this.room.dirty = true;
      p.role = 'hero'; p.cd.gun = Date.now() + this.ms(1); p.meDirty = true;
      this.room.sendRole(p, true); // 싸우는 중이라 카드는 띄우지 않음
      this.room.send(p, { t: 'announce', title: 'You are the Hero', sub: 'Stop the Mafia team with the gun' });
    }
  }

  // ── 피해 ──────────────────────────────────────────────
  hurt(q, dmg, by, kind) {
    if (!this.active(q) || q.jailed) return;
    if (kind === 'dash' && this.on(by, 'kill')) return; // 킬 모션 중에는 돌진이 멈춤
    const mine = this.mafia(by), theirs = this.mafia(q);
    if (mine && theirs) return; // 같은 마피아 팀은 다치지 않음
    if (this.on(q, 'stun') || this.on(q, 'kill')) return this.fx('blocked', q); // 기절했거나 죽이는 중
    if (kind !== 'dash' && kind !== 'gun' && this.on(q, 'block')) {
      q.until.block = 0; q.cd.punch = 0; q.meDirty = true;
      this.fx('blocked', q);
      return;
    }
    if (kind === 'punch' || kind === 'baton') { q.until.slow = Date.now() + this.ms(2); q.meDirty = true; }
    this.stop(q);
    this.fx('hit', q);
    if (!mine && !theirs && (kind === 'punch' || kind === 'scissors')) return; // 시민팀끼리는 밀리기만 함
    q.hp = Math.max(0, q.hp - dmg);
    q.until.inv = 0;
    q.meDirty = this.dirty = true;
    if (q.hp > 0) return theirs && this.stun(q);
    if (kind === 'baton') this.arrest(q, by);
    else {
      this.die(q, by, kind);
      if (mine) for (const a of ['knife', 'dash']) this.cooldown(by, a, this.on(by, 'kill') ? Math.max(KILL_REST, KILL_TIME) : KILL_REST);
    }
  }

  // 마피아 팀만 기절. 그동안 움직이지도 능력을 쓰지도 못함
  stun(p) {
    p.stunAt = [p.pos[0], p.pos[2]]; p.pos[4] = 0; p.moved = true; p.hold = null;
    Object.assign(p.until, { stun: Date.now() + this.ms(STUN), dash: 0, hide: 0 });
    p.meDirty = this.dirty = true;
  }

  die(p, by, kind) {
    if (!p.alive) return;
    const room = this.room, day = room.phase === 'day', now = Date.now();
    this.stopKill(p);
    if (by && this.mafia(by) !== this.mafia(p)) by.kills.add(p.id);
    const from = p.pos.slice(0, 4), show = day && (kind === 'knife' || kind === 'dash') && by && this.mafia(by);
    if (show) this.startKill(p, by, now);
    p.alive = false; p.hp = 0; p.known = false; p.needAll = true;
    Object.assign(p, { chan: null, hold: null, mask: null, until: {}, jailed: false, meDirty: true });
    if (kind === 'vote') { p.known = true; room.cast({ t: 'died', id: p.id }); }
    if (day) this.bodies.push({ id: `b${this.nextId++}`, pid: p.id, name: p.name, pos: show ? this.landing(by) : from, found: false, ...(show && { wait: by.until.kill, by: by.id }) });
    if (day && (p.role === 'sheriff' || p.role === 'hero')) this.guns.push({ id: `g${this.nextId++}`, pos: p.pos.slice(0, 3) });
    p.reviveAt = day && p.role === 'killer' ? now + this.ms(REVIVE) : 0;
    if (day && !this.mafia(p)) { room.extend(this.ms(BONUS)); room.cast({ t: 'bonus', sec: BONUS }); }
    room.send(p, { t: 'dead', by: by?.name ?? null, kind, revive: p.reviveAt ? this.ms(REVIVE) : 0 });
    this.worldDirty = this.dirty = room.dirty = true;
    if (day) this.finishIfOver();
  }

  // 칼로 죽이면 킬 모션이 나옴. 그동안 죽인 사람은 움직이지 못하고, 시체는 모션이 끝나야 신고할 수 있음
  startKill(p, by, now) {
    const chestBy = chest(by), clear = (ry) => sees(chestBy, [by.pos[0] + Math.sin(ry) * 7, chestBy[1], by.pos[2] + Math.cos(ry) * 7]);
    const to = Math.atan2(p.pos[0] - by.pos[0], p.pos[2] - by.pos[2]);
    const ry = [0, 0.4, -0.4, 0.8, -0.8, 1.3, -1.3, 1.9, -1.9, 2.5, -2.5, Math.PI].map((d) => to + d).find(clear) ?? to; // 앞이 트인 쪽으로 돌아섬
    const up = by.pos[1] > 0.6, most = up ? NEAR : styleOf(by.look).far ?? NEAR;
    by.pos = [by.pos[0], up ? by.pos[1] : floorAt(by.pos[0], by.pos[2]), by.pos[2], ry, 0, 0, 0];
    by.far = NEAR; // 멀리 날리는 모션은 막히지 않은 곳까지만
    for (let d = most; d > NEAR; d -= 1) if (this.roomy(by, d)) { by.far = d; break; }
    by.moved = by.meDirty = true; by.chan = null; by.hold = 'knife';
    Object.assign(by.until, { kill: now + this.ms(KILL_TIME), hide: now + this.ms(KILL_TIME), dash: 0, inv: 0 });
    this.fx('kill', by, { to: p.id, pos: by.pos.slice(0, 4), dur: this.ms(KILL_TIME), far: by.far });
  }
  // 시체가 d만큼 앞에 떨어져도 되는지: 사이에 벽이 없고, 그 자리에 물건이 없음
  roomy(by, d) {
    const [x, y, z, ry] = by.pos, s = Math.sin(ry), c = Math.cos(ry), spot = (f, r, h) => [x + s * f + c * r, y + h, z + c * f - s * r], lim = HALF - 3;
    return [-3, 0, 3].every((r) => { const a = spot(d, r, 3); return Math.abs(a[0]) < lim && Math.abs(a[2]) < lim && sees(chest(by), a) && sees(a, spot(d, r, 0.7)); });
  }
  landing(by) { const [x, y, z, ry] = by.pos, far = by.far ?? NEAR, lim = HALF - 1.5, c = (v) => Math.min(lim, Math.max(-lim, v)); return [c(x + Math.sin(ry) * far), y, c(z + Math.cos(ry) * far), ry + Math.PI / 2]; }
  // 죽인 사람이 죽거나 잡히면 모션이 바로 끝남
  stopKill(p) {
    if (!this.on(p, 'kill')) return;
    p.until.kill = 0; this.fx('killend', p);
    for (const b of this.bodies) if (b.wait && b.by === p.id) { b.wait = 0; this.worldDirty = true; }
  }

  arrest(q, by) {
    this.stopKill(q);
    if (this.mafia(q) && !this.mafia(by)) by.kills.add(q.id);
    Object.assign(q, { jailed: true, jailBy: by.id, hp: Math.max(1, q.hp), chan: null, hold: null, mask: null, until: {}, meDirty: true });
    if (q.role === 'killer') q.reviveAt = Date.now() + this.ms(REVIVE); // 킬러는 갇혀도 부활해서 빠져나옴
    const n = this.room.list().filter((p) => p.jailed).length - 1;
    this.room.teleport(q, jailSpot(n));
    this.room.announce(`${q.name} was arrested`, 'They face a vote in the morning');
    this.room.system(`${by.name} arrested ${q.name}`);
    this.dirty = this.room.dirty = true;
    this.finishIfOver(); // 마피아 팀이 모두 잡히면 바로 끝
  }

  // 투표로 처형. 시민팀이 처형되면 체포한 경찰도 죽음
  execute(p) {
    const by = p.jailed && !this.mafia(p) ? this.room.players.get(p.jailBy) : null;
    this.die(p, null, 'vote');
    if (by && this.active(by)) {
      this.die(by, null, 'vote');
      this.room.announce(`${p.name} and ${by.name} are out`, 'A wrong arrest takes the officer down too');
    } else this.room.announce(`${p.name} is out`, 'Decided by vote');
  }

  release() {
    for (const p of this.room.list()) if (p.jailed) { p.jailed = false; p.jailBy = null; p.meDirty = true; }
    this.dirty = true;
  }

  // ── 승패 ──────────────────────────────────────────────
  check() {
    const all = this.room.playing();
    const maf = all.filter((p) => this.mafia(p) && (p.alive || p.reviveAt)), civ = all.some((p) => !this.mafia(p) && this.active(p)), out = all.some((p) => p.escaped);
    if (!maf.length) return this.finish('Civilian', 'The whole Mafia team was defeated');
    if (maf.every((p) => p.jailed && !p.reviveAt)) return this.finish('Civilian', 'The whole Mafia team was caught');
    if (!civ) return out ? this.finish('Civilian', 'They escaped through the exit') : this.finish('Mafia', 'The whole Civilian team is dead');
    return null;
  }
  finish(team, why) { this.winner = { team, why }; return 'end'; }
  finishIfOver() { if (this.room.phase === 'day' && !this.over && this.check()) { this.over = true; setTimeout(() => { this.over = false; if (this.room.phase === 'day' && this.winner) this.room.setPhase('end'); }, 900 + Math.max(0, ...this.bodies.map((b) => (b.wait || 0) - Date.now()))); } }

  // 단계가 바뀔 때
  enter(phase) {
    for (const p of this.room.list()) {
      if (!p.until) continue;
      this.stop(p); this.stopKill(p); p.hold = null; p.mask = null; p.until = {}; p.meDirty = true;
      if (phase === 'day') { this.startAt = Date.now(); p.cd = {}; p.charge.arrest = ACTS.arrest.charges; }
      if (phase === 'night' && p.reviveAt) this.revive(p);
    }
    if (phase === 'vote') { // 아침: 누가 죽었는지만 알림
      const dead = this.room.playing().filter((p) => !p.alive && !p.known);
      for (const p of dead) p.known = true;
      this.room.announce('It is morning', dead.length ? `${dead.map((p) => p.name).join(', ')} died` : 'Nobody died');
    }
    if (phase !== 'day') { this.bodies = []; this.kits = []; // 떨어진 총은 다음 날에도 남음
      this.worldDirty = true; }
    this.dirty = true;
  }

  revive(p) {
    p.reviveAt = 0; p.jailed = false; p.jailBy = null; p.alive = true; p.known = false; p.hp = p.maxHp; p.needAll = p.meDirty = true;
    this.bodies = this.bodies.filter((b) => b.pid !== p.id);
    this.room.teleport(p, houses[p.seat].home);
    this.room.send(p, { t: 'revived' });
    this.worldDirty = this.dirty = this.room.dirty = true;
  }

  // ── 매 틱 ─────────────────────────────────────────────
  tick(dt, now) {
    const room = this.room, day = room.phase === 'day', list = room.list().filter((p) => p.until);
    for (const p of list) {
      if (day && p.reviveAt && now > p.reviveAt) this.revive(p);
      for (const k in p.until) if (p.until[k] && p.until[k] <= now) {
        p.until[k] = 0; p.meDirty = this.dirty = true;
        if (k === 'inv') p.moved = true;
        if (k === 'hide') p.hold = null; // 쓰고 나면 손에 든 것이 안 보임
        if (k === 'mask') { p.mask = null; this.fx('poof', p); }
      }
      if (room.phase === 'night' && this.active(p) && p.hp < p.maxHp) {
        p.hp = Math.min(p.maxHp, p.hp + REGEN * dt * room.speed);
        if (now - (p.hpAt ?? 0) > 500) { p.hpAt = now; p.meDirty = true; }
      }
      if (!day || !this.active(p) || p.jailed) continue;
      p.lived += dt * room.speed;
      if (p.dashHit) {
        if (!this.on(p, 'dash')) p.dashHit = null;
        else for (const q of list) if (q !== p && !p.dashHit.has(q.id) && !this.mafia(q) && this.active(q) && dist(p.pos, q.pos) < 5 * perk(p, 'reach') && Math.abs(p.pos[1] - q.pos[1]) < 5 && sees(chest(p), chest(q))) { p.dashHit.add(q.id); this.hurt(q, ACTS.dash.dmg, p, 'dash'); }
      }
      if (p.chan) this.runChannel(p, dt, now);
      if (this.open && !this.mafia(p) && Math.abs(p.pos[0] - exit.x) < exit.w && Math.abs(p.pos[2] - exit.z) < exit.d) this.escape(p);
    }
    for (const b of this.bodies) if (b.wait && now >= b.wait) { b.wait = 0; this.worldDirty = true; }
    if (day) for (const k of this.kits) {
      const p = now > k.at && list.find((q) => this.active(q) && !q.jailed && q.hp < q.maxHp && dist(q.pos, k.pos) < 3.2 && Math.abs(q.pos[1] - k.pos[1]) < 4);
      if (!p) continue;
      k.gone = true; this.heal(p, ACTS.kit.heal);
    }
    if (this.kits.some((k) => k.gone)) { this.kits = this.kits.filter((k) => !k.gone); this.worldDirty = true; }
    this.send(list, now);
  }

  heal(p, n) { p.hp = Math.min(p.maxHp, p.hp + n); p.meDirty = this.dirty = true; this.fx('healed', p); }

  runChannel(p, dt, now) {
    const c = p.chan;
    if (c.k === 'hack') {
      const t = terminals[c.to];
      if (Math.hypot(p.pos[0] - t.x, p.pos[2] - t.z) > HACK_RANGE + 1.5 || this.hack[c.to] >= 1) return this.stop(p);
      const first = this.room.list().find((q) => q.chan?.k === 'hack' && q.chan.to === c.to); // 한 기계는 한 사람 몫만
      if (first !== p) return;
      this.hack[c.to] = Math.min(1, this.hack[c.to] + (dt * this.room.speed) / HACK);
      if (this.hack[c.to] < 1) { if (now - (this.hackAt ?? 0) > 400) { this.hackAt = now; this.worldDirty = true; } return; }
      this.worldDirty = true;
      for (const q of this.room.list()) if (q.chan?.k === 'hack' && q.chan.to === c.to) this.stop(q);
      const left = this.hack.filter((h) => h < 1).length;
      if (left) { this.room.cut(this.ms(HACK_CUT)); this.room.announce('Hack complete', `Machines left: ${left}`); this.room.cast({ t: 'cut', sec: HACK_CUT }); }
      else { this.open = true; this.room.announce('The exit is open', 'Escape through the gate at the south end'); }
      return;
    }
    const q = this.room.players.get(c.to);
    if (!q || !this.active(q) || q.jailed || dist(p.pos, q.pos) > ACTS[c.k].range + 1.5) return this.stop(p);
    if (now < c.end) return;
    this.stop(p);
    this.cooldown(p, c.k);
    if (c.k === 'heal') this.heal(q, ACTS.heal.heal);
    else { p.charge.arrest--; this.arrest(q, p); }
  }

  escape(p) {
    Object.assign(p, { escaped: true, hold: null, chan: null, until: {}, needAll: true, meDirty: true });
    this.room.announce(`${p.name} escaped!`, 'They got out through the exit');
    this.dirty = this.room.dirty = true;
    this.finishIfOver();
  }

  // ── 화면으로 보내기 ───────────────────────────────────────
  send(list, now) {
    const room = this.room;
    if (this.worldDirty) { room.cast(this.world()); this.worldDirty = false; }
    if (this.dirty) { for (const v of room.list()) if (v.ws) room.send(v, this.view(v)); this.dirty = false; }
    for (const p of list) if (p.meDirty) { p.meDirty = false; if (p.ws) room.send(p, this.me(p, now)); }
  }

  world() {
    return { t: 'w', bodies: this.bodies.filter((b) => !b.wait).map(({ id, pid, name, pos, found }) => ({ id, pid, name, pos, found })), guns: this.guns, kits: this.kits.map(({ id, pos }) => ({ id, pos })), hack: this.hack.map((h) => Math.round(h * 1000) / 1000), open: this.open };
  }

  // 보는 사람에 따라 다른 정보: 빛나는 사람은 시민팀만, 체력은 의무병만 봄
  view(v) {
    const ghost = !this.active(v), maf = this.mafia(v), u = [];
    for (const p of this.room.list()) {
      if (!p.until) continue;
      const s = {};
      if (p.hold) s.h = p.hold;
      if (this.on(p, 'inv')) s.inv = 1;
      if (this.on(p, 'block')) s.blk = 1;
      if (this.room.phase === 'day' && this.active(p) && p.hp <= p.maxHp / 2) s.hurt = 1; // 다친 모션
      if (this.on(p, 'glow') && (ghost || !maf)) s.glow = 1;
      if (this.on(p, 'stun')) s.stun = 1;
      if (p.mask) s.mask = p.mask;
      if (p.jailed) s.jail = 1;
      if (p.escaped) s.esc = 1;
      if (!ghost && !this.active(p)) s.gone = 1;
      if (p.chan) s.ch = p.chan.k;
      if (v.role === 'medic' && !ghost && p.alive && p.hp < p.maxHp) s.hp = Math.round((p.hp / p.maxHp) * 100);
      u.push([p.id, s]);
    }
    return { t: 'u', u };
  }

  me(p, now) {
    const left = (t) => Math.max(0, (t ?? 0) - now), cd = {};
    for (const a of ROLES[p.role].acts) if (left(p.cd[a])) cd[a] = Math.round(left(p.cd[a]));
    return {
      t: 'me', hp: Math.round(p.hp), max: p.maxHp, cd, charge: p.charge, jailed: p.jailed, back: p.jailed && p.reviveAt ? Math.max(1, p.reviveAt - now) : 0, escaped: p.escaped,
      fast: left(p.until.fast), slow: left(p.until.slow), cola: left(p.until.cola), inv: left(p.until.inv), mask: left(p.until.mask), block: left(p.until.block), stun: left(p.until.stun),
      chan: p.chan ? { k: p.chan.k, to: p.chan.to, total: p.chan.end - p.chan.from, left: left(p.chan.end) } : null,
    };
  }
}
