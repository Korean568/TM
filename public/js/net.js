// 멀티플레이 접속 — 낚시 게임과 같은 방식.
// 플레이를 누르면 공개 서버 1번부터 빈자리를 찾아 들어가고, 친구끼리는 6자리 방 번호로 만납니다.
// 게임 중에 끊기면 같은 방 같은 자리로 다시 붙습니다.
import { VER, PUBS, ROOM, isPub } from 'shared/net.js';

const KEY = 'the-mafia-session', RENEW = 'the-mafia-renew';
const CLOUD = 'wss://the-mafia.zombie-killer-match.workers.dev'; // 깃허브 페이지에서 쓰는 게임 서버 (server/worker.js)
export const API = window.MAFIA_ROOM ?? (location.hostname.endsWith('.github.io') ? CLOUD : `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}`);
const TAG = window.MAFIA_NET ?? ''; // 시험용 방 앞말 (t-xxxx-)
const BAD = "Can't reach the server. Check your internet connection.";
const WHY = {
  full: 'This room is full.', none: 'No game has that code. Check it and try again.', taken: 'That game code is already in use.',
  busy: 'A game is already running there.', ver: 'There is a new version. Please refresh the page.',
};
const rand = (a, b) => a + Math.random() * (b - a);

export class Net extends EventTarget {
  constructor() {
    super();
    this.ws = null; this.miss = 0; this.beatAt = 0; this.opening = 0;
    try { this.session = JSON.parse(sessionStorage.getItem(KEY)); } catch { this.session = null; }
    addEventListener('online', () => this.again(0));
    document.addEventListener('visibilitychange', () => { if (!document.hidden) this.again(0); });
    this.clock();
  }

  emit(type, detail) { this.dispatchEvent(new CustomEvent(type, { detail })); }
  on(type, fn) { this.addEventListener(type, (e) => fn(e.detail)); }

  // 방 하나에 접속. make: 0 = 있는 방에만, 1 = 새 방, 2 = 없으면 새로
  open(code, make, who, ms = 9000) {
    const mine = ++this.opening;
    return new Promise((ok, no) => {
      let done = false, ws;
      const fail = (type) => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        try { ws?.close(); } catch { /* 이미 닫힘 */ }
        no(Object.assign(new Error(WHY[type] ?? BAD), { type }));
      };
      const timer = setTimeout(() => fail('net'), ms);
      try { ws = new WebSocket(`${API}/join?room=${TAG}${code}`); } catch { return fail('net'); }
      ws.onopen = () => ws.send(JSON.stringify({ t: 'hi', v: VER, make, ...who }));
      ws.onerror = () => fail('net');
      ws.onclose = (e) => {
        if (!done) return fail('net');
        if (this.ws !== ws) return;
        this.ws = null;
        if (e.code === 4001) { this.save(null); this.emit('replaced'); } // 다른 탭에서 이어서 하는 중
        else this.lost();
      };
      ws.onmessage = (e) => {
        let m;
        try { m = JSON.parse(e.data); } catch { return; }
        if (!done) {
          if (m.t === 'no') { if (m.k === 'ver') this.renew(); return fail(m.k); }
          if (m.t !== 'wel') return;
          if (mine !== this.opening) return fail('old'); // 그사이 다른 방에 들어가려고 함
          done = true;
          clearTimeout(timer);
          this.ws = ws; this.miss = 0; this.beatAt = performance.now();
          this.save({ code, token: m.token, name: who.name, look: who.look, ticket: who.ticket });
          ok(code);
        }
        if (this.ws !== ws) return;
        this.miss = 0;
        this.emit(m.t, m);
      };
    });
  }

  // 자동 접속: 1번 서버부터 빈자리를 찾음
  async auto(who) {
    for (let i = 1; i <= PUBS; i++) {
      try { return await this.open(`pub${i}`, 0, who); } catch (e) { if (!['full', 'busy'].includes(e.type)) throw e; }
    }
    throw new Error('All servers are full. Try again in a moment.');
  }

  // 친구 방 만들기
  async host(who) {
    for (let i = 0; ; i++) {
      try { return await this.open(String(Math.floor(rand(100000, 1000000))), 1, who); } catch (e) { if (e.type !== 'taken' || i > 5) throw e; }
    }
  }

  join(code, who) { return this.open(code, isPub(code) ? 2 : 0, who); }

  // ── 끊겼을 때 ──
  lost() {
    this.emit('offline');
    this.again(document.hidden ? rand(5000, 8000) : rand(200, 1200)); // 가려진 창은 천천히
  }

  again(ms) {
    clearTimeout(this.retry);
    if (this.ws || !this.session) return;
    this.retry = setTimeout(() => this.resume(2).catch((e) => {
      if (e.type === 'old' || this.ws || !this.session) return;
      if (['full', 'ver'].includes(e.type)) { this.save(null); this.emit('error', { text: e.message }); } else this.again(rand(1500, 3000));
    }), ms);
  }

  resume(make) {
    const { code, ...who } = this.session;
    return this.open(code, make, who);
  }

  save(s) {
    this.session = s;
    if (s) sessionStorage.setItem(KEY, JSON.stringify(s)); else sessionStorage.removeItem(KEY);
  }

  // 옛날 화면이 남아 있으면 한 번만 새로 불러옴
  renew() {
    if (sessionStorage.getItem(RENEW) === String(VER)) return;
    sessionStorage.setItem(RENEW, VER);
    setTimeout(() => location.replace(`${location.pathname}?v=${Date.now()}`), 1200);
  }

  // 5초마다 서버에 신호를 보내고, 네 번 연달아 답이 없으면 끊긴 것으로 봄.
  // 창이 가려지면 브라우저가 타이머를 늦추므로 느려지지 않는 도우미(Worker)가 박자를 맞춤
  beat() {
    const now = performance.now();
    if (!this.ws || now - this.beatAt < 4900) return;
    if (this.miss >= 4) { const ws = this.ws; this.ws = null; ws.close(); return this.lost(); }
    this.beatAt = now;
    this.miss++;
    this.send({ t: 'k' });
  }

  clock() {
    try {
      const w = new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),1000)'], { type: 'text/javascript' })));
      w.onmessage = () => this.beat();
    } catch { setInterval(() => this.beat(), 1000); }
  }

  send(m) { if (this.ws?.readyState === 1) this.ws.send(JSON.stringify(m)); }

  leave() {
    this.send({ t: 'leave' });
    this.save(null);
    clearTimeout(this.retry);
    this.opening++;
    const ws = this.ws;
    this.ws = null;
    ws?.close();
  }
}

export const validRoom = (code) => ROOM.test(code);
