// 방 하나. 인터넷 서버(worker.js)와 이 컴퓨터 서버(index.js)가 똑같이 이 파일을 씁니다.
import * as rules from './rules.js';
import { cleanLook, randomLook } from '../shared/avatar.js';
import { HALF, houses, plazaSpot } from '../shared/map.js';
import { VER } from '../shared/net.js';
import { mask } from './words.js';

const TICK = 50; // 움직임을 모아서 보내는 간격. 그 사이에 움직인 사람만 보냄
const IDLE = 40000; // 이만큼 아무 신호가 없으면 끊긴 것으로 봄 (화면은 5초마다 신호를 보냄)
const GRACE = 6000; // 연결이 끊긴 사람을 대기실에서 내보내거나 방장을 넘기기까지의 시간
const EMPTY_GRACE = 60000; // 아무도 없는 방을 지우기까지의 시간
const BOT_SPEED = 13.5;
const BOT_NAMES = ['네모', '벽돌이', '스터드', '두부', '각설탕', '큐브', '식빵', '레고왕', '픽셀', '상자', '지우개', '주사위', '도토리', '감자', '단추', '초코칩', '구름', '젤리', '만두', '호두'];
const BOT_LINES = ['안녕하세요!', '음...', '누가 수상해 보여요', '저는 아니에요', '투표 신중하게 해요', '다들 어디 있었어요?'];

const clean = (s, max) => mask(String(s ?? '').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2060\ufeff]/g, '')).trim().slice(0, max);
const pick = (a) => a[Math.floor(Math.random() * a.length)];

export class Room {
  constructor(code, { pub = false, speed = 1, onClose = () => {} } = {}) {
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
    this.ticker = setInterval(() => this.tick(), TICK);
  }

  // ── 규칙 파일(rules.js)에서 쓰는 도구 ───────────────────
  list() { return [...this.players.values()]; }
  playing() { return this.list().filter((p) => p.playing); }
  alive() { return this.list().filter((p) => p.playing && p.alive); }

  kill(id) {
    const p = this.players.get(id);
    if (!p?.alive) return;
    p.alive = false;
    p.needAll = true; // 이제 다른 유령도 보임
    this.cast({ t: 'died', id });
  }

  announce(title, sub = '') { this.cast({ t: 'announce', title, sub }); }

  topVoted() {
    const count = {};
    for (const target of Object.values(this.votes)) count[target] = (count[target] ?? 0) + 1;
    const ranked = Object.entries(count).sort((a, b) => b[1] - a[1]);
    if (!ranked.length || ranked[0][0] === 'skip' || ranked[0][1] === ranked[1]?.[1]) return null;
    return this.players.get(ranked[0][0]) ?? null;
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
    return this.add({ ws, name: m.name, look: m.look }) ?? no('full');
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
      ws, bot, seat, look: cleanLook(look), name: this.uniqueName(clean(name, 10) || '플레이어'),
      playing: lobby, alive: lobby, role: null, offlineAt: null,
      pos: [...plazaSpot(seat, rules.MAX_PLAYERS, 16), 0, 0, 0], // x, y, z, 방향, 속도, 상태(1 공중, 4 올라가는 중), 감정 표현
      moved: true, needAll: true, // 이번에 위치를 보낼지, 모두의 위치를 받아야 하는지
      brain: bot ? { wait: 1 + Math.random() * 2, goal: null, talk: 8 + Math.random() * 20 } : null,
      chatTimes: [],
    };
    this.players.set(p.id, p);
    if (!bot) {
      if (!this.host()) this.hostId = p.id;
      this.welcome(p);
    }
    this.system(`${p.name} 님이 들어왔습니다`);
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
    if (p.role) this.send(p, { t: 'role', role: rules.ROLES[p.role], quiet: this.phase !== 'reveal' });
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
    this.system(`${p.name} 님이 나갔습니다`);
    this.pickHost();
    this.sync();
    this.checkVotes();
  }

  // 사람이 모두 나가면 봇도 치우고 빈 방으로
  reset() {
    clearTimeout(this.timer);
    this.players.clear();
    this.phase = 'lobby'; this.votes = {}; this.hostId = null; this.endsAt = 0;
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
    for (const p of this.list()) {
      p.role = roles[p.id];
      this.send(p, { t: 'role', role: rules.ROLES[p.role] });
    }
    this.setPhase(rules.FIRST_PHASE);
  }

  setPhase(name) {
    clearTimeout(this.timer);
    this.phase = name;
    this.votes = {};
    for (const p of this.list()) p.needAll = true;
    if (name === 'lobby') {
      this.endsAt = 0;
      for (const p of this.list()) { p.playing = true; p.alive = true; p.role = null; }
      this.gather('plaza');
      this.sync();
      return;
    }
    const def = rules.PHASES[name];
    if (name === 'night') this.day++;
    this.total = (def.seconds * 1000) / this.speed;
    this.endsAt = Date.now() + this.total;
    if (def.gather) this.gather(def.gather);
    const text = rules.announcement(this, name);
    if (text) this.announce(...text);
    for (const p of this.list()) if (p.bot) p.brain.voteAt = Date.now() + this.total * (0.15 + Math.random() * 0.5);
    this.sync();
    this.timer = setTimeout(() => this.endPhase(), this.total);
  }

  endPhase() {
    if (this.phase === 'lobby') return;
    this.setPhase(rules.onPhaseEnd(this, this.phase));
  }

  gather(where) {
    const group = this.playing();
    group.forEach((p, i) => {
      const spot = where === 'home' ? houses[p.seat].home : plazaSpot(i, group.length);
      p.pos = [...spot, 0, 0, 0];
      p.moved = true;
      if (p.bot) { p.brain.goal = null; p.brain.wait = 2 + Math.random() * 4; }
      this.send(p, { t: 'tp', pos: p.pos });
    });
  }

  vote(p, target) {
    if (!rules.PHASES[this.phase]?.vote || !p.playing || !p.alive) return;
    if (target !== 'skip') {
      const q = this.players.get(target);
      if (!q?.playing || !q.alive) return;
    }
    if (this.votes[p.id] === target) return; // 같은 표를 연타해도 다시 알리지 않음
    this.votes[p.id] = target;
    this.dirty = true; // 여러 명이 한꺼번에 투표해도 틱마다 한 번만 알림
    this.checkVotes();
  }

  // 살아 있는 사람이 모두 투표하면 남은 시간을 3초로 줄입니다.
  checkVotes() {
    if (!rules.PHASES[this.phase]?.vote) return;
    if (!this.alive().every((p) => this.votes[p.id] || (!p.bot && !p.ws))) return;
    const left = 3000 / this.speed;
    if (this.endsAt - Date.now() <= left) return;
    clearTimeout(this.timer);
    this.endsAt = Date.now() + left;
    this.timer = setTimeout(() => this.endPhase(), left);
    this.sync();
  }

  // ── 메시지 ─────────────────────────────────────────────
  handle(p, m) {
    const isHost = p.id === this.hostId;
    switch (m.t) {
      case 's': return this.move(p, m.d);
      case 'chat': return this.chat(p, m.text);
      case 'vote': return this.vote(p, m.target);
      case 'leave': p.ws?.close(1000, 'bye'); return this.remove(p);
      case 'start': return isHost && this.start();
      case 'skip': return isHost && this.endPhase();
      case 'stop': return isHost && this.phase !== 'lobby' && this.setPhase('lobby');
      case 'bot':
        if (!isHost || this.phase !== 'lobby') return;
        if (m.add) {
          const names = new Set(this.list().map((q) => q.name));
          this.add({ bot: true, name: pick(BOT_NAMES.filter((n) => !names.has(n))) ?? '봇', look: randomLook() });
        } else {
          const bot = this.list().findLast((q) => q.bot);
          if (bot) this.remove(bot);
        }
    }
  }

  move(p, a) {
    if (!Array.isArray(a) || a.length !== 7 || !a.every(Number.isFinite)) return;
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
    if (!p.bot && p.chatTimes.length >= 5) return this.send(p, { t: 'chat', sys: true, text: '채팅이 너무 빨라요. 잠시 후 다시 보내 주세요.' });
    p.chatTimes.push(now);
    const ghost = !p.alive;
    if (!ghost && this.phase !== 'lobby' && !rules.PHASES[this.phase].chat) {
      return this.send(p, { t: 'chat', sys: true, text: '지금은 채팅할 수 없어요.' });
    }
    this.cast({ t: 'chat', id: p.id, name: p.name, text, ghost }, (q) => !ghost || !q.alive);
  }

  system(text) { this.cast({ t: 'chat', sys: true, text }); }

  send(p, msg) { if (p.ws?.readyState === 1) p.ws.send(JSON.stringify(msg)); }

  cast(msg, filter = () => true) {
    const data = JSON.stringify(msg);
    for (const p of this.players.values()) if (p.ws?.readyState === 1 && filter(p)) p.ws.send(data);
  }

  sync() {
    this.dirty = false;
    const def = rules.PHASES[this.phase];
    this.cast({
      t: 'state', pub: this.pub, phase: this.phase, label: def?.label ?? '대기실', sky: def?.sky ?? 'day',
      voting: !!def?.vote, chat: def?.chat ?? true, day: this.day,
      left: Math.max(0, this.endsAt - Date.now()), total: this.total,
      host: this.hostId, min: rules.MIN_PLAYERS, max: rules.MAX_PLAYERS, votes: this.votes,
      players: this.list().map((p) => ({
        id: p.id, name: p.name, look: p.look, seat: p.seat, bot: p.bot,
        alive: p.alive, playing: p.playing, online: p.bot || !!p.ws,
      })),
    });
  }

  // ── 매 틱 ──────────────────────────────────────────────
  tick() {
    const now = Date.now();
    for (const p of this.list()) {
      if (p.bot) this.think(p, TICK / 1000, now);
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

    if (this.dirty) this.sync();
    this.sendMoves();
  }

  // 움직인 사람의 위치만 보냄. 유령 위치는 산 사람에게 보내지 않음
  sendMoves() {
    const all = this.list(), moved = all.filter((p) => p.moved);
    const row = (p) => [p.id, ...p.pos.map((v) => Math.round(v * 100) / 100)];
    const pack = (who, ghosts) => { const rows = who.filter((p) => ghosts || p.alive).map(row); return rows.length ? JSON.stringify({ t: 's', p: rows }) : null; };
    const some = [pack(moved, false), pack(moved, true)];
    for (const p of all) {
      if (p.ws?.readyState !== 1) continue;
      const data = p.needAll ? pack(all, !p.alive) : some[p.alive ? 0 : 1];
      p.needAll = false;
      if (data) p.ws.send(data);
    }
    for (const p of moved) p.moved = false;
  }

  // 봇은 빈자리를 채우고 혼자 시험해 보기 위한 용도라서 광장만 돌아다닙니다.
  think(p, dt, now) {
    const was = p.pos.join();
    this.wander(p, dt, now);
    if (p.pos.join() !== was) p.moved = true;
  }

  wander(p, dt, now) {
    const b = p.brain, pos = p.pos;
    if (rules.PHASES[this.phase]?.vote && p.alive && !this.votes[p.id] && now > b.voteAt) {
      const others = this.alive().filter((q) => q !== p);
      this.vote(p, Math.random() < 0.15 || !others.length ? 'skip' : pick(others).id);
    }
    if (['night', 'vote', 'reveal', 'result'].includes(this.phase) || !p.alive) { pos[4] = 0; pos[6] = 0; return; }
    if ((b.talk -= dt) < 0) { b.talk = 25 + Math.random() * 40; this.chat(p, pick(BOT_LINES)); }
    if (!b.goal) {
      pos[4] = 0;
      if ((b.wait -= dt) > 0) return;
      const a = Math.random() * Math.PI * 2, r = 9 + Math.random() * 9;
      b.goal = [Math.cos(a) * r, Math.sin(a) * r];
      pos[6] = 0;
    }
    let dx = b.goal[0] - pos[0], dz = b.goal[1] - pos[2];
    const dist = Math.hypot(dx, dz);
    if (dist < 1) {
      b.goal = null;
      b.wait = 1 + Math.random() * 5;
      pos[4] = 0;
      pos[6] = Math.random() < 0.25 ? 1 + Math.floor(Math.random() * 3) : 0;
      return;
    }
    dx /= dist; dz /= dist;
    const c = Math.hypot(pos[0], pos[2]);
    if (c < 7.5 && c > 0.01) { // 모닥불을 돌아서 지나감
      const k = (7.5 - c) * 0.8, side = pos[0] * dz - pos[2] * dx > 0 ? 1 : -1;
      dx += (pos[0] / c) * k - (pos[2] / c) * side;
      dz += (pos[2] / c) * k + (pos[0] / c) * side;
      const l = Math.hypot(dx, dz) || 1;
      dx /= l; dz /= l;
    }
    pos[0] += dx * BOT_SPEED * dt;
    pos[2] += dz * BOT_SPEED * dt;
    pos[1] = 0;
    pos[3] = Math.atan2(dx, dz);
    pos[4] = BOT_SPEED;
  }

  close() {
    if (this.closed) return;
    this.closed = true;
    clearInterval(this.ticker);
    clearTimeout(this.timer);
    this.onClose();
  }
}
