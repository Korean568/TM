// 싸움 판정: 능력, 체력, 체포, 시체, 총, 구급상자, 해킹, 탈출, 승패. 모두 서버에서 정합니다.
import { BONUS, CALL_GLOW, HACK, KILL_REST, REGEN, REVIVE, ROLES, PHASES, isMafia } from './rules.js';
import { ACTS, HACK_RANGE, USE_RANGE } from '../shared/acts.js';
import { HALF, houses, terminals, exit, jailSpot } from '../shared/map.js';
import { sees } from './nav.js';

const dist = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
const chest = (p) => [p.pos[0], p.pos[1] + 3, p.pos[2]];

export class Fight {
  constructor(room) { this.room = room; this.clear(); }

  clear() {
    this.bodies = []; this.guns = []; this.kits = [];
    this.hack = terminals.map(() => 0);
    this.open = false; this.winner = null; this.nextId = 1; this.allJailed = false; this.startAt = 0;
    this.worldDirty = true;
  }

  ms(sec) { return (sec * 1000) / this.room.speed; }

  // 한 판이 시작될 때
  begin() {
    this.clear();
    for (const p of this.room.list()) {
      const r = ROLES[p.role];
      Object.assign(p, { hp: r.hp, maxHp: r.hp, cd: {}, until: {}, charge: { kit: ACTS.kit.charges, arrest: ACTS.arrest.charges }, chan: null, hold: null, mask: null, jailed: false, jailBy: null, escaped: false, known: false, reviveAt: 0, dashHit: null, meDirty: true });
    }
    this.dirty = true;
  }

  mafia(p) { return isMafia(p.role); }
  active(p) { return p.playing && p.alive && !p.escaped; }
  can(p) { return !!PHASES[this.room.phase]?.act && this.active(p) && !p.jailed; }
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
      if (q && q !== p && this.active(q) && !q.jailed && dist(p.pos, q.pos) < A.range + 2.5 && Math.abs(p.pos[1] - q.pos[1]) < 6 && sees(chest(p), chest(q))) this.hurt(q, A.dmg, p, a);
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
      case 'clone': p.until.inv = now + this.ms(A.dur); p.hold = null; this.fx('clone', p, { pos: p.pos.slice(0, 4), dur: this.ms(A.dur) }); break;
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
      if (!b || b.found || dist(p.pos, b.pos) > USE_RANGE) return;
      b.found = true;
      const q = this.room.players.get(b.pid);
      if (q) q.known = true;
      this.worldDirty = this.room.dirty = true;
      this.room.announce(`${b.name} 님의 시체 발견`, `${p.name} 님이 신고했습니다`);
      this.room.system(`${p.name} 님이 ${b.name} 님의 시체를 신고했습니다`);
    } else if (m.k === 'gun') {
      const g = this.guns.find((x) => x.id === m.id);
      if (!g || p.role !== 'citizen' || dist(p.pos, g.pos) > USE_RANGE) return;
      this.guns = this.guns.filter((x) => x !== g);
      this.worldDirty = this.dirty = true;
      p.role = 'hero'; p.cd.gun = Date.now() + this.ms(1); p.meDirty = true;
      this.room.sendRole(p, true); // 싸우는 중이라 카드는 띄우지 않음
      this.room.send(p, { t: 'announce', title: '영웅이 되었습니다', sub: '총으로 마피아 팀을 막으세요' });
    }
  }

  // ── 피해 ──────────────────────────────────────────────
  hurt(q, dmg, by, kind) {
    if (!this.active(q) || q.jailed) return;
    const mine = this.mafia(by), theirs = this.mafia(q);
    if (mine && theirs) return; // 같은 마피아 팀은 다치지 않음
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
    if (q.hp > 0) return;
    if (kind === 'baton') this.arrest(q, by);
    else {
      this.die(q, by, kind);
      if (mine) for (const a of ['knife', 'dash']) this.cooldown(by, a, KILL_REST);
    }
  }

  die(p, by, kind) {
    if (!p.alive) return;
    const room = this.room, day = room.phase === 'day', now = Date.now();
    p.alive = false; p.hp = 0; p.known = false; p.needAll = true;
    Object.assign(p, { chan: null, hold: null, mask: null, until: {}, jailed: false, meDirty: true });
    if (kind === 'vote') { p.known = true; room.cast({ t: 'died', id: p.id }); }
    if (day) this.bodies.push({ id: `b${this.nextId++}`, pid: p.id, name: p.name, pos: p.pos.slice(0, 4), found: false });
    if (day && (p.role === 'sheriff' || p.role === 'hero')) this.guns.push({ id: `g${this.nextId++}`, pos: p.pos.slice(0, 3) });
    if (day && p.role === 'killer') p.reviveAt = now + this.ms(REVIVE);
    if (day && !this.mafia(p)) { room.extend(this.ms(BONUS)); room.cast({ t: 'bonus', sec: BONUS }); }
    room.send(p, { t: 'dead', by: by?.name ?? null, kind, revive: p.reviveAt ? this.ms(REVIVE) : 0 });
    this.worldDirty = this.dirty = room.dirty = true;
    if (day) this.finishIfOver();
  }

  arrest(q, by) {
    Object.assign(q, { jailed: true, jailBy: by.id, hp: Math.max(1, q.hp), chan: null, hold: null, mask: null, until: {}, meDirty: true });
    const n = this.room.list().filter((p) => p.jailed).length - 1;
    this.room.teleport(q, jailSpot(n));
    this.room.announce(`${q.name} 님 체포`, '아침에 투표를 받습니다');
    this.room.system(`${by.name} 님이 ${q.name} 님을 체포했습니다`);
    this.dirty = this.room.dirty = true;
    const maf = this.room.list().filter((p) => this.mafia(p) && (p.alive || p.reviveAt));
    if (!this.allJailed && maf.length && maf.every((p) => p.jailed)) {
      this.allJailed = true;
      this.room.announce('마피아 팀이 모두 잡혔습니다', '곧 밤이 됩니다');
      this.room.shorten(this.ms(5));
    }
  }

  // 투표로 처형. 시민팀이 처형되면 체포한 경찰도 죽음
  execute(p) {
    const by = p.jailed && !this.mafia(p) ? this.room.players.get(p.jailBy) : null;
    this.die(p, null, 'vote');
    if (by && this.active(by)) {
      this.die(by, null, 'vote');
      this.room.announce(`${p.name} 님과 ${by.name} 님 탈락`, '잘못 체포한 경찰도 함께 탈락합니다');
    } else this.room.announce(`${p.name} 님이 탈락했습니다`, '투표로 정해졌어요');
  }

  release() {
    for (const p of this.room.list()) if (p.jailed) { p.jailed = false; p.jailBy = null; p.meDirty = true; }
    this.allJailed = false; this.dirty = true;
  }

  // ── 승패 ──────────────────────────────────────────────
  check() {
    const all = this.room.playing();
    const maf = all.some((p) => this.mafia(p) && (p.alive || p.reviveAt)), civ = all.some((p) => !this.mafia(p) && this.active(p)), out = all.some((p) => p.escaped);
    if (!maf) return this.finish('시민', '마피아 팀을 모두 물리쳤습니다');
    if (!civ) return out ? this.finish('시민', '탈출구로 빠져나갔습니다') : this.finish('마피아', '시민팀이 모두 죽었습니다');
    return null;
  }
  finish(team, why) { this.winner = { team, why }; return 'end'; }
  finishIfOver() { if (this.room.phase === 'day' && !this.over && this.check()) { this.over = true; setTimeout(() => { this.over = false; if (this.room.phase === 'day' && this.winner) this.room.setPhase('end'); }, 900); } }

  // 단계가 바뀔 때
  enter(phase) {
    for (const p of this.room.list()) {
      if (!p.until) continue;
      this.stop(p); p.hold = null; p.mask = null; p.until = {}; p.meDirty = true;
      if (phase === 'day') { this.startAt = Date.now(); p.cd = {}; p.charge.arrest = ACTS.arrest.charges; }
      if (phase === 'night' && p.reviveAt) this.revive(p);
    }
    if (phase === 'vote') { // 아침: 누가 죽었는지만 알림
      const dead = this.room.playing().filter((p) => !p.alive && !p.known);
      for (const p of dead) p.known = true;
      this.room.announce('아침이 밝았습니다', dead.length ? `${dead.map((p) => p.name).join(', ')} 님이 죽었습니다` : '아무도 죽지 않았습니다');
    }
    if (phase !== 'day') { this.bodies = []; this.guns = []; this.kits = []; this.worldDirty = true; }
    this.dirty = true;
  }

  revive(p) {
    p.reviveAt = 0; p.alive = true; p.known = false; p.hp = p.maxHp; p.needAll = p.meDirty = true;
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
        if (k === 'mask') { p.mask = null; this.fx('poof', p); }
      }
      if (room.phase === 'night' && this.active(p) && p.hp < p.maxHp) {
        p.hp = Math.min(p.maxHp, p.hp + REGEN * dt * room.speed);
        if (now - (p.hpAt ?? 0) > 500) { p.hpAt = now; p.meDirty = true; }
      }
      if (!day || !this.active(p) || p.jailed) continue;
      if (p.dashHit) {
        if (!this.on(p, 'dash')) p.dashHit = null;
        else for (const q of list) if (q !== p && !p.dashHit.has(q.id) && !this.mafia(q) && this.active(q) && dist(p.pos, q.pos) < 5 && Math.abs(p.pos[1] - q.pos[1]) < 5 && sees(chest(p), chest(q))) { p.dashHit.add(q.id); this.hurt(q, ACTS.dash.dmg, p, 'dash'); }
      }
      if (p.chan) this.runChannel(p, dt, now);
      if (this.open && !this.mafia(p) && Math.abs(p.pos[0] - exit.x) < exit.w && Math.abs(p.pos[2] - exit.z) < exit.d) this.escape(p);
    }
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
      if (left) this.room.announce('해킹 완료', `남은 기계 ${left}대`);
      else { this.open = true; this.room.announce('탈출구가 열렸습니다', '남쪽 끝 문으로 탈출하세요'); }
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
    this.room.announce(`${p.name} 님 탈출!`, '탈출구로 빠져나갔습니다');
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
    return { t: 'w', bodies: this.bodies, guns: this.guns, kits: this.kits.map(({ id, pos }) => ({ id, pos })), hack: this.hack.map((h) => Math.round(h * 1000) / 1000), open: this.open };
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
      if (this.on(p, 'glow') && (ghost || !maf)) s.glow = 1;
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
      t: 'me', hp: Math.round(p.hp), max: p.maxHp, cd, charge: p.charge, jailed: p.jailed, escaped: p.escaped,
      fast: left(p.until.fast), slow: left(p.until.slow), cola: left(p.until.cola), inv: left(p.until.inv), mask: left(p.until.mask), block: left(p.until.block),
      chan: p.chan ? { k: p.chan.k, to: p.chan.to, total: p.chan.end - p.chan.from, left: left(p.chan.end) } : null,
    };
  }
}
