// 방 하나. 인터넷 서버(worker.js)와 이 컴퓨터 서버(index.js)가 똑같이 이 파일을 씁니다.
import * as rules from './rules.js';
import { SKINS, cleanLook, isPic, picKey, randomLook, styleOf, uniform } from '../shared/avatar.js';
import { HALF, houses, jail, plazaSpot, terminals } from '../shared/map.js';
import { VER } from '../shared/net.js';
import { mask } from './words.js';
import { Fight } from './fight.js';
import { newBrain, think } from './bots.js';

const TICK = 50; // 움직임을 모아서 보내는 간격. 그 사이에 움직인 사람만 보냄
const IDLE = 40000; // 이만큼 아무 신호가 없으면 끊긴 것으로 봄 (화면은 5초마다 신호를 보냄)
const GRACE = 6000; // 연결이 끊긴 사람을 대기실에서 내보내거나 방장을 넘기기까지의 시간
const EMPTY_GRACE = 60000; // 아무도 없는 방을 지우기까지의 시간
const BOT_NAMES = ['Vinnie', 'Rocco', 'Sal', 'Tony', 'Frankie', 'Lucky', 'Gino', 'Carlo', 'Enzo', 'Dino', 'Marco', 'Nico', 'Stella', 'Rosa', 'Bella', 'Gloria', 'Ruby', 'Vera', 'Mabel', 'Dolly'];

const clean = (s, max) => mask(String(s ?? '').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2060\ufeff]/g, '')).trim().slice(0, max);
const pick = (a) => a[Math.floor(Math.random() * a.length)];

// 이 모습으로 입어도 되는지. have = 지갑에 있는 것. 지갑이 없는 서버에서는 운영자용이 아니면 모두 무료
// 봇은 확인 없이 입지만 스킨(c00lkidd)은 못 입음 (add)
const mayWear = (look, bank, have = []) => { const s = SKINS[look.skin], f = styleOf(look); return [[s, s.name], [f, f.item ?? s.name]].every(([x, n]) => have.includes(n) || !(x.rare || (bank && x.price))); };

export class Room {
  constructor(code, { pub = false, speed = 1, bank = null, onClose = () => {} } = {}) {
    this.bank = bank; // 코인과 산 캐릭터 (wallet.js). 없으면 모든 캐릭터가 무료
    this.code = code;
    this.pub = pub; // 공개 서버인지
    this.conns = new Set();
    this.speed = speed; // 테스트에서 시간을 빨리 돌리는 배수
    this.onClose = onClose;
    this.players = new Map();
    this.hostId = null;
    this.phase = 'lobby';
    this.day = 0;
    this.votes = {};
    this.timer = null;
    this.endsAt = 0;
    this.total = 0;
    this.nextId = 1;
    this.emptySince = null;
    this.dirty = false;
    this.fight = new Fight(this);
    this.ticker = setInterval(() => this.tick(), TICK);
  }

  // ── 규칙 파일(rules.js)에서 쓰는 도구 ───────────────────
  list() { return [...this.players.values()]; }
  playing() { return this.list().filter((p) => p.playing); }
  alive() { return this.list().filter((p) => p.playing && p.alive); }

  announce(title, sub = '') { this.cast({ t: 'announce', title, sub }); }

  // 가장 많은 표를 받은 사람. 같으면 랜덤, 기권이 이기거나 표가 없으면 null
  topVoted() {
    const count = {};
    for (const target of Object.values(this.votes)) count[target] = (count[target] ?? 0) + 1;
    const most = Math.max(...Object.values(count)), top = Object.keys(count).filter((k) => count[k] === most);
    return top.length ? this.players.get(pick(top)) ?? null : null;
  }

  // 투표할 수 있는 사람과 받을 수 있는 사람
  mayVote(p) {
    const v = rules.PHASES[this.phase]?.vote;
    return !!v && this.fight.active(p) && (v === 'all' || (rules.isMafia(p.role) && !p.jailed));
  }
  candidates(voter) {
    const alive = this.list().filter((p) => this.fight.active(p));
    if (rules.PHASES[this.phase]?.vote === 'mafia') return rules.isMafia(voter.role) ? alive.filter((p) => !rules.isMafia(p.role)) : [];
    const jailed = alive.filter((p) => p.jailed);
    return jailed.length ? jailed : alive; // 체포된 사람이 있으면 그중에서만
  }

  // ── 접속 ──────────────────────────────────────────────
  // 새 연결 하나. 돌려준 message/close를 서버가 불러 줍니다.
  connect(ws) {
    let p = null, budget = 60, refilled = Date.now(); // 한 사람이 초당 60개 넘게 보내는 메시지는 버림
    const conn = { ws, seen: Date.now() };
    this.conns.add(conn);
    return {
      message: (raw) => {
        const now = conn.seen = Date.now();
        budget = Math.min(60, budget + (now - refilled) * 0.06);
        refilled = now;
        if (budget < 1 || typeof raw !== 'string' || raw.length > 1500) return;
        budget--;
        let m;
        try { m = JSON.parse(raw); } catch { return; }
        if (!m || typeof m !== 'object') return;
        if (!p) { if (m.t === 'hi') p = this.enter(ws, m); return; }
        if (p.ws !== ws) return;
        if (m.t === 'k') this.send(p, { t: 'k' });
        else this.handle(p, m);
      },
      close: () => {
        this.conns.delete(conn);
        if (p) this.disconnect(p, ws);
      },
    };
  }

  // make: 0 = 있는 방에만, 1 = 새 방, 2 = 있으면 들어가고 없으면 새로
  enter(ws, m) {
    const no = (k) => { ws.send(JSON.stringify({ t: 'no', k })); ws.close(1000, k); return null; };
    if (!(m.v >= VER)) return no('ver');
    const back = m.token && this.resume(ws, m.token); // 끊겼던 사람은 자기 자리로
    if (back) return back;
    if (!this.pub && !m.make && !this.players.size) return no('none');
    if (!this.pub && m.make === 1 && this.players.size) return no('taken');
    if (this.pub && m.make !== 2 && this.phase !== 'lobby') return no('busy');
    const p = this.add({ ws, name: m.name, look: m.look });
    if (p && this.bank && m.ticket) this.openWallet(p, m.ticket, cleanLook(m.look));
    return p ?? no('full');
  }

  // 누구의 지갑인지 확인하고, 산 캐릭터면 입혀 줌
  async openWallet(p, ticket, want) {
    const w = await this.bank.check(ticket).catch(() => null);
    if (!w || !this.players.has(p.id)) return;
    for (const q of this.list()) if (q.uid === w.id) q.uid = null; // 한 방에서 한 계정은 한 번만 받음
    p.uid = w.id;
    if (!mayWear(want, this.bank, w.skins)) { const own = { skin: want.skin }; if (!mayWear(own, this.bank, w.skins)) return; want = own; } // 스킨이 없으면 원래 옷으로
    p.look = want; this.dirty = true;
    const data = SKINS[want.skin].mine && await this.bank.pic(w.id).catch(() => null);
    if (!isPic(data) || !this.players.has(p.id)) return;
    p.pic = { t: 'pic', key: picKey(data), data }; p.look = { ...want, pic: p.pic.key };
    this.cast(p.pic); this.dirty = true;
  }

  // 한 판이 끝나면 코인을 나눠 줌
  payout() {
    const P = rules.PAY;
    if (this.bank) for (const p of this.list()) {
      if (p.bot || !p.playing || !p.role) continue;
      const win = rules.ROLES[p.role].team === this.fight.winner?.team, live = Math.min(P.liveMax, Math.floor(p.lived / P.every) * P.live);
      const rows = [[win ? 'win' : 'lose', win ? P.win : P.lose], ['join', P.join], ['kill', p.kills.size * P.kill, p.kills.size], ['live', live, Math.floor(p.lived)]].filter((r) => r[1]);
      const total = rows.reduce((a, r) => a + r[1], 0), tell = (money) => this.send(p, { t: 'pay', rows, total, money });
      if (p.uid) this.bank.pay(p.uid, total).then(tell, () => tell(null)); else tell(null);
    }
  }

  resume(ws, token) {
    const p = this.list().find((q) => q.token && q.token === token);
    if (!p) return null;
    if (p.ws && p.ws !== ws) p.ws.close(4001, 'replaced');
    p.ws = ws;
    p.offlineAt = null;
    this.welcome(p);
    this.sync();
    return p;
  }

  add({ ws = null, name, look, bot = false }) {
    if (this.players.size >= rules.MAX_PLAYERS) return null;
    const used = new Set(this.list().map((p) => p.seat));
    let seat = 0;
    while (used.has(seat)) seat++;
    const lobby = this.phase === 'lobby';
    const p = {
      id: `p${this.nextId++}`, token: bot ? null : crypto.randomUUID(),
      ws, bot, seat, uid: null, look: bot ? { skin: cleanLook(look).skin } : mayWear(cleanLook(look), this.bank) ? cleanLook(look) : { skin: 0 }, name: this.uniqueName(clean(name, 16) || 'Player'),
      playing: lobby, alive: lobby, role: null, offlineAt: null,
      pos: [...plazaSpot(seat, rules.MAX_PLAYERS, 16), 0, 0, 0], // x, y, z, 방향, 속도, 상태(1 공중, 4 올라가는 중), 감정 표현
      moved: true, needAll: true, // 이번에 위치를 보낼지, 모두의 위치를 받아야 하는지
      brain: bot ? newBrain() : null,
      chatTimes: [],
    };
    this.players.set(p.id, p);
    if (!bot) {
      if (!this.host()) this.hostId = p.id;
      this.welcome(p);
    }
    this.system(`${p.name} joined`);
    this.sync();
    return p;
  }

  uniqueName(name) {
    const names = new Set(this.list().map((p) => p.name));
    if (!names.has(name)) return name;
    let n = 2;
    while (names.has(`${name}${n}`)) n++;
    return `${name}${n}`;
  }

  welcome(p) {
    p.needAll = true;
    this.send(p, { t: 'wel', id: p.id, token: p.token, code: this.code, pos: p.pos });
    for (const q of this.list()) if (q.pic) this.send(p, q.pic); // You가 입은 사진
    if (p.role) { this.sendRole(p, this.phase !== 'reveal'); p.meDirty = true; }
    this.fight.dirty = this.fight.worldDirty = true;
  }

  // 자기 역할은 본인에게만. 마피아 팀은 서로 누군지 앎
  sendRole(p, quiet = false) {
    const { name, team, color, desc, acts, cd } = rules.ROLES[p.role];
    const mates = rules.isMafia(p.role) ? this.list().filter((q) => q !== p && rules.isMafia(q.role)).map((q) => [q.id, rules.ROLES[q.role].name]) : [];
    this.send(p, { t: 'role', key: p.role, role: { name, team, color, desc, acts, cd }, mates, quiet });
  }

  disconnect(p, ws) {
    if (p.ws !== ws) return;
    p.ws = null;
    p.offlineAt = Date.now();
    this.sync();
  }

  remove(p) {
    if (!this.players.delete(p.id)) return;
    delete this.votes[p.id];
    for (const [voter, target] of Object.entries(this.votes)) if (target === p.id) delete this.votes[voter];
    if (!this.list().some((q) => !q.bot)) return this.reset();
    this.system(`${p.name} left`);
    this.pickHost();
    this.sync();
    this.fight.dirty = true;
    this.fight.finishIfOver();
    this.checkVotes();
  }

  // 사람이 모두 나가면 봇도 치우고 빈 방으로
  reset() {
    clearTimeout(this.timer);
    this.players.clear();
    this.phase = 'lobby'; this.votes = {}; this.hostId = null; this.endsAt = 0;
    this.fight.clear();
  }

  host() { return this.players.get(this.hostId); }

  pickHost() {
    if (this.host()?.ws) return;
    const next = this.list().find((p) => p.ws);
    if (next) { this.hostId = next.id; this.dirty = true; }
  }

  // ── 단계 진행 ──────────────────────────────────────────
  start() {
    if (this.phase !== 'lobby') return;
    if (this.players.size < rules.MIN_PLAYERS) return;
    this.day = 0;
    for (const p of this.list()) { p.playing = true; p.alive = true; }
    const roles = rules.assignRoles(this.list());
    for (const p of this.list()) p.role = roles[p.id];
    this.fight.begin();
    for (const p of this.list()) this.sendRole(p);
    this.setPhase(rules.FIRST_PHASE);
  }

  setPhase(name) {
    clearTimeout(this.timer);
    this.phase = name;
    this.votes = {};
    for (const p of this.list()) p.needAll = true;
    if (name === 'lobby') {
      this.endsAt = 0;
      for (const p of this.list()) { p.playing = true; p.alive = true; p.role = null; p.until = null; p.jailed = p.escaped = false; }
      this.fight.clear();
      this.gather('plaza');
      this.sync();
      return;
    }
    const def = rules.PHASES[name];
    if (name === 'day') this.day++;
    this.total = (def.seconds * 1000) / this.speed;
    this.endsAt = Date.now() + this.total;
    this.fight.enter(name);
    if (def.gather) this.gather(def.gather);
    if (name === 'day') this.announce(`Day ${this.day}`, this.fight.open ? 'The exit is open' : `Hack all ${terminals.length} machines to open the exit`);
    if (name === 'night') this.announce('It is night', 'Doors lock and everyone heals');
    if (name === 'end') this.payout();
    if (name === 'end') this.announce(`${this.fight.winner?.team ?? ''} team wins`, this.fight.winner?.why ?? '');
    for (const p of this.list()) if (p.bot) { p.brain.voteAt = Date.now() + this.total * (0.1 + Math.random() * 0.3); p.brain.path = p.brain.goal = null; }
    this.sync();
    this.timer = setTimeout(() => this.endPhase(), this.total);
  }

  endPhase() {
    if (this.phase === 'lobby') return;
    this.setPhase(rules.onPhaseEnd(this, this.phase));
  }

  // 낮에 시민팀이 죽으면 시간이 늘어남
  extend(ms) { this.setEnd(this.endsAt + ms); this.total = Math.max(this.total, this.endsAt - Date.now()); }
  // 해킹하면 시간이 줄어듦. 그래도 5초는 남김
  cut(ms) { const now = Date.now(), min = now + 5000 / this.speed; if (this.endsAt > min) this.setEnd(Math.max(min, this.endsAt - ms)); }
  shorten(ms) { if (this.endsAt - Date.now() > ms) this.setEnd(Date.now() + ms); }
  setEnd(at) {
    clearTimeout(this.timer);
    this.endsAt = at;
    this.timer = setTimeout(() => this.endPhase(), Math.max(0, at - Date.now()));
    this.dirty = true;
  }

  teleport(p, spot) {
    p.pos = [...spot.slice(0, 4), 0, 0, 0];
    p.moved = true;
    this.send(p, { t: 'tp', pos: p.pos });
  }

  gather(where) {
    const group = this.playing().filter((p) => !p.escaped), ring = group.filter((p) => !p.jailed), caught = group.filter((p) => p.jailed);
    ring.forEach((p, i) => this.teleport(p, where === 'home' ? houses[p.seat].home : plazaSpot(i, ring.length, 15)));
    if (where === 'plaza') caught.forEach((p, i) => { const [x, y, z, ry] = plazaSpot(i, caught.length, 7.5); this.teleport(p, [x, y, z, ry + Math.PI]); });
  }

  vote(p, target) {
    if (!this.mayVote(p)) return;
    if (target !== 'skip' && !this.candidates(p).some((q) => q.id === target)) return;
    if (this.votes[p.id] === target) return; // 같은 표를 연타해도 다시 알리지 않음
    this.votes[p.id] = target;
    this.dirty = true; // 여러 명이 한꺼번에 투표해도 틱마다 한 번만 알림
    this.checkVotes();
  }

  // 모두 투표하면 남은 시간을 3초로 줄입니다. (밤에는 체력을 채워야 하니 줄이지 않음)
  checkVotes() {
    if (rules.PHASES[this.phase]?.vote !== 'all') return;
    if (!this.list().filter((p) => this.mayVote(p)).every((p) => this.votes[p.id] || (!p.bot && !p.ws))) return;
    this.shorten(3000 / this.speed);
  }

  // ── 메시지 ─────────────────────────────────────────────
  handle(p, m) {
    const isHost = p.id === this.hostId;
    switch (m.t) {
      case 's': return this.move(p, m.d);
      case 'chat': return this.chat(p, m.text);
      case 'vote': return this.vote(p, m.target);
      case 'act': return this.fight.act(p, m);
      case 'use': return this.fight.use(p, m);
      case 'stop-use': return p.until && this.fight.stop(p);
      case 'ticket': // 로그인 확인이 늦게 끝난 사람
        if (this.bank && !p.uid && (p.asked = (p.asked ?? 0) + 1) <= 5) this.openWallet(p, m.ticket, cleanLook(m.look));
        return;
      case 'leave': p.ws?.close(1000, 'bye'); return this.remove(p);
      case 'start': return isHost && this.start();
      case 'skip': return isHost && this.endPhase();
      case 'stop': return isHost && this.phase !== 'lobby' && this.setPhase('lobby');
      case 'bot':
        if (!isHost || this.phase !== 'lobby') return;
        if (m.add) {
          const names = new Set(this.list().map((q) => q.name));
          this.add({ bot: true, name: pick(BOT_NAMES.filter((n) => !names.has(n))) ?? 'Bot', look: randomLook() });
        } else {
          const bot = this.list().findLast((q) => q.bot);
          if (bot) this.remove(bot);
        }
    }
  }

  move(p, a) {
    if (!Array.isArray(a) || a.length !== 7 || !a.every(Number.isFinite)) return;
    if (p.role && p.jailed && ['day', 'night'].includes(this.phase) && Math.hypot(a[0] - jail.x, a[2] - jail.z) > 8) return;
    if (this.fight.on(p, 'kill')) return; // 킬 모션 중에는 제자리
    if (this.fight.on(p, 'stun') && Math.hypot(a[0] - p.stunAt[0], a[2] - p.stunAt[1]) > 4) return; // 기절하면 떨어지거나 미끄러지는 것만
    const lim = HALF - 1.5;
    const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
    p.pos = [clamp(a[0], -lim, lim), clamp(a[1], 0, 80), clamp(a[2], -lim, lim), a[3] % (Math.PI * 2), clamp(a[4], 0, 40), a[5] & 5, clamp(a[6] | 0, 0, 3)];
    p.moved = true;
  }

  chat(p, raw) {
    const text = clean(raw, 80);
    if (!text) return;
    const now = Date.now();
    p.chatTimes = p.chatTimes.filter((t) => now - t < 5000);
    if (!p.bot && p.chatTimes.length >= 5) return this.send(p, { t: 'chat', sys: true, text: 'You are chatting too fast. Wait a moment.' });
    p.chatTimes.push(now);
    const out = this.phase !== 'lobby' && !this.fight.active(p), inGame = this.phase !== 'lobby' && this.phase !== 'end';
    const msg = { t: 'chat', id: p.id, name: p.name, text };
    if (out && inGame) return this.cast({ ...msg, ghost: true }, (q) => !this.fight.active(q));
    if (inGame && !rules.PHASES[this.phase].chat) {
      if (!rules.isMafia(p.role) || p.jailed) return this.send(p, { t: 'chat', sys: true, text: "You can't chat right now." });
      return this.cast({ ...msg, team: true }, (q) => rules.isMafia(q.role) || !this.fight.active(q)); // 밤에는 마피아 팀끼리만
    }
    this.cast(msg);
  }

  system(text) { this.cast({ t: 'chat', sys: true, text }); }

  send(p, msg) { if (p.ws?.readyState === 1) p.ws.send(JSON.stringify(msg)); }

  cast(msg, filter = () => true) {
    const data = JSON.stringify(msg);
    for (const p of this.players.values()) if (p.ws?.readyState === 1 && filter(p)) p.ws.send(data);
  }

  castTo(filter, msg) { this.cast(msg, filter); }

  sync() {
    this.dirty = false;
    const def = rules.PHASES[this.phase], end = this.phase === 'end';
    const base = {
      t: 'state', pub: this.pub, phase: this.phase, label: def?.label ?? 'Lobby', sky: def?.sky ?? 'day',
      day: this.day, left: Math.max(0, this.endsAt - Date.now()), total: this.total, locked: !!def?.locked, act: !!def?.act,
      host: this.hostId, min: rules.MIN_PLAYERS, max: rules.MAX_PLAYERS, winner: end ? this.fight.winner : null,
    };
    for (const v of this.list()) {
      if (v.ws?.readyState !== 1) continue;
      const out = !this.fight.active(v), mafia = v.role && rules.isMafia(v.role), mine = this.mayVote(v);
      const voting = def?.vote === 'all' || (def?.vote === 'mafia' && mine);
      const names = this.candidates(v).map((p) => p.id);
      this.send(v, {
        ...base, voting, canVote: mine, ballot: voting ? names : [], secret: def?.vote === 'all',
        voted: Object.keys(this.votes).length, voters: this.list().filter((p) => this.mayVote(p)).length,
        votes: def?.vote === 'mafia' && mine ? this.votes : this.votes[v.id] ? { [v.id]: this.votes[v.id] } : {}, // 누가 누구를 찍었는지는 안 보임
        chat: !def || def.chat || out || (mafia && !v.jailed),
        players: this.list().map((p) => ({
          id: p.id, name: p.name, look: this.shown(p), seat: p.seat, bot: p.bot, playing: p.playing, online: p.bot || !!p.ws,
          alive: p.alive || (!out && !end && p !== v && !p.known), // 발견되지 않은 죽음은 산 사람에게 알리지 않음
          jailed: !!p.jailed, escaped: !!p.escaped, role: (end || out) && p.role ? rules.ROLES[p.role].name : undefined,
          team: (end || out) && p.role ? rules.ROLES[p.role].team : undefined,
        })),
      });
    }
  }

  // You는 역할이 정해지면 그 역할의 옷을 입음 (사용자가 정한 단점)
  shown(p) {
    const role = SKINS[p.look.skin].mine && this.phase !== 'lobby' && p.playing && uniform(p.role);
    return role ? { ...p.look, role } : p.look;
  }

  // ── 매 틱 ──────────────────────────────────────────────
  tick() {
    const now = Date.now();
    for (const p of this.list()) {
      if (p.bot) { const was = p.pos.join(); think(this, p, TICK / 1000, now); if (p.pos.join() !== was) p.moved = true; }
      else if (!p.ws && this.phase === 'lobby' && now - p.offlineAt > GRACE) this.remove(p);
      else if (p.id === this.hostId && !p.ws && now - p.offlineAt > GRACE) this.pickHost();
    }
    for (const c of this.conns) {
      if (now - c.seen <= IDLE) continue;
      this.conns.delete(c);
      const p = this.list().find((q) => q.ws === c.ws);
      if (p) this.disconnect(p, c.ws);
      c.ws.close(4000, 'idle');
    }
    if (this.conns.size) this.emptySince = null;
    else if (!this.players.size || now - (this.emptySince ??= now) > EMPTY_GRACE) return this.close();

    if (this.phase !== 'lobby') this.fight.tick(TICK / 1000, now);
    if (this.dirty) this.sync();
    this.sendMoves();
  }

  // 움직인 사람의 위치만 보냄. 죽은 사람과 투명한 사람의 위치는 볼 수 있는 사람에게만 보냄
  sendMoves() {
    const all = this.list(), moved = all.filter((p) => p.moved), f = this.fight, lobby = this.phase === 'lobby';
    const row = (p) => [p.id, ...p.pos.map((v) => Math.round(v * 100) / 100)];
    const shown = (p, kind) => kind === 'ghost' || lobby || (f.active(p) && (kind === 'mafia' || !f.on(p, 'inv')));
    const pack = (who, kind) => { const rows = who.filter((p) => shown(p, kind)).map(row); return rows.length ? JSON.stringify({ t: 's', p: rows }) : null; };
    const some = {};
    for (const p of all) {
      if (p.ws?.readyState !== 1) continue;
      const kind = !lobby && !f.active(p) ? 'ghost' : p.role && rules.isMafia(p.role) ? 'mafia' : 'civ';
      const data = p.needAll ? pack(all, kind) : (some[kind] ??= pack(moved, kind) ?? '');
      p.needAll = false;
      if (data) p.ws.send(data);
    }
    for (const p of moved) p.moved = false;
  }

  close() {
    if (this.closed) return;
    this.closed = true;
    clearInterval(this.ticker);
    clearTimeout(this.timer);
    this.onClose();
  }
}
