// 실제 서버를 띄우고 여러 명이 접속해서 한 판을 끝까지 진행해 봅니다.
//   npm test            이 컴퓨터 서버(index.js)
//   npm run test:cloud  Cloudflare 실행 환경(worker.js)을 이 컴퓨터에서 켜서 같은 시험
import { describe, it as test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { spawn, spawnSync } from 'node:child_process';
import WebSocket from 'ws';
import { boxes, colliders, houses, plazaSpot } from '../shared/map.js';
import { mask } from '../server/words.js';
import { VER } from '../shared/net.js';
import { PAY } from '../server/rules.js';
import { SKINS } from '../shared/avatar.js';

const CLOUD = !!process.env.CLOUD;

// 가짜 로그인 서버. 열쇠가 good-아이디 면 그 사람으로 답함 (진짜 KS STUDIO 서버는 시험에 쓰지 않음)
const ks = http.createServer((q, s) => s.end(JSON.stringify({ data: { me: { uid: q.headers.authorization?.match(/^Bearer good-(.+)$/)?.[1] ?? '' } } })));
await new Promise((ok) => ks.listen(0, '127.0.0.1', ok));
const KS_API = `http://127.0.0.1:${ks.address().port}`;

const procs = [];
let base, fast; // fast = 시간이 훨씬 빨리 가는 서버
function launch(speed, port) {
  const env = { ...process.env, PORT: '0', GAME_SPEED: String(speed), BANK: '1', KS_API };
  const proc = CLOUD
    ? spawn(`npx --no-install wrangler dev --port ${port} --inspector-port ${port + 1000} --persist-to .wrangler/test-${port} --var GAME_SPEED:${speed} --var KS_API:${KS_API}`, { env, shell: true })
    : spawn(process.execPath, ['server/index.js'], { env });
  procs.push(proc);
  return new Promise((ok, no) => {
    let out = '';
    const read = (d) => { out += d; const m = out.match(/(?:localhost|127\.0\.0\.1):(\d+)/); if (m && (!CLOUD || /Ready on/.test(out))) ok(`localhost:${CLOUD ? port : m[1]}`); };
    proc.stdout.on('data', read);
    proc.stderr.on('data', (d) => { if (CLOUD) read(d); else no(new Error(String(d))); });
    proc.on('exit', () => no(new Error(out)));
  });
}
before(async () => { [base, fast] = await Promise.all([launch(40, 8791), launch(500, 8792)]); }, { timeout: 90000 });
after(() => ks.close());
after(() => procs.forEach((p) => (CLOUD && process.platform === 'win32' ? spawnSync('taskkill', ['/pid', p.pid, '/t', '/f']) : p.kill())));

class Client {
  constructor() { this.log = []; this.waiters = []; }
  async open(room, hi, host = base) {
    this.room = room;
    this.ws = new WebSocket(`ws://${host}/join?room=${room}`, { origin: `http://${host}` });
    this.ws.on('error', () => {});
    this.ws.on('message', (d) => {
      const m = JSON.parse(d);
      this.log.push(m);
      if (m.t === 'wel') this.me = m;
      if (m.t === 'state') this.state = m;
      this.waiters = this.waiters.filter((w) => !w(m));
    });
    await new Promise((ok) => this.ws.on('open', ok));
    this.send({ t: 'hi', v: VER, ...hi });
    return this;
  }
  send(m) { this.ws.send(JSON.stringify(m)); }
  wait(fn, ms = 6000) {
    return new Promise((ok, no) => {
      const t = setTimeout(() => no(new Error(`기다리던 메시지가 오지 않음: ${fn}`)), ms);
      this.waiters.push((m) => { if (!fn(m)) return false; clearTimeout(t); ok(m); return true; });
    });
  }
}
// room이 없으면 새 방을 만듦
const join = async (name, room, host) => {
  const c = new Client();
  await c.open(room ?? String(Math.floor(100000 + Math.random() * 900000)), { make: room ? 0 : 1, name }, host);
  if (!c.state) await c.wait((m) => m.t === 'state');
  return c;
};
const refused = async (room, hi) => {
  const c = new Client();
  await c.open(room, hi);
  const no = c.log.find((m) => m.t === 'no') ?? await c.wait((m) => m.t === 'no');
  c.ws.close();
  return no.k;
};

// 테스트마다 다른 방을 쓰므로 동시에 돌려도 됩니다.
describe('The Mafia', { concurrency: true }, () => {

test('15명이 접속해서 투표하고, 탈락한 사람은 유령이 된다', async () => {
  const a = await join('가');
  const others = await Promise.all(Array.from({ length: 13 }, (_, i) => join(`손님${i}`, a.room)));
  a.send({ t: 'start' });
  await new Promise((r) => setTimeout(r, 60));
  assert.equal(a.state.phase, 'lobby', '14명으로는 시작할 수 없다');
  others.push(await join('가', a.room));
  const all = [a, ...others], victim = others.at(-1);
  assert.equal(victim.state.players.at(-1).name, '가2', '같은 이름은 구분된다');

  others[0].send({ t: 'start' });
  await new Promise((r) => setTimeout(r, 60));
  assert.equal(a.state.phase, 'lobby', '방장이 아니면 시작할 수 없다');

  const roles = all.map((c) => c.wait((m) => m.t === 'role'));
  a.send({ t: 'start' });
  await Promise.all(roles);
  await a.wait((m) => m.t === 'state' && m.phase === 'night');
  const roleOf = (c) => c.log.find((m) => m.t === 'role');
  const maf = all.filter((c) => roleOf(c).role.team === 'Mafia'), civ = all.filter((c) => roleOf(c).role.team === 'Civilian');
  assert.deepEqual(all.map((c) => roleOf(c).key).sort(), ['citizen', 'citizen', 'citizen', 'citizen', 'citizen', 'citizen', 'citizen', 'killer', 'mafia', 'medic', 'mp', 'police', 'sheriff', 'soldier', 'spy'], '15명일 때 역할');
  assert.ok(maf.every((c) => roleOf(c).mates.length === 2) && civ.every((c) => !roleOf(c).mates.length), '마피아끼리만 서로 안다');
  assert.ok(all.every((c) => c.log.filter((m) => m.t === 'role').length === 1), '역할은 본인 것만 받는다');
  assert.ok(all.every((c) => c.state.players.every((p) => !p.role)), '남의 역할은 보이지 않는다');
  civ[0].send({ t: 'chat', text: '밤에 말하기' });
  await civ[0].wait((m) => m.t === 'chat' && m.sys);
  maf[0].send({ t: 'chat', text: '누구 죽일까' });
  await maf[1].wait((m) => m.t === 'chat' && m.text === '누구 죽일까');
  assert.ok(!all.some((c) => c.log.some((m) => m.text === '밤에 말하기')));
  assert.ok(!civ.some((c) => c.log.some((m) => m.text === '누구 죽일까')), '마피아 채팅은 시민에게 안 보인다');
  assert.deepEqual([maf[0].state.canVote, civ[0].state.canVote, civ[0].state.voting], [true, false, false]);

  const died = a.wait((m) => m.t === 'died'), alone = a.state.players.length;
  assert.equal(alone, 15);
  await a.wait((m) => m.t === 'state' && m.phase === 'vote', 15000);
  for (const c of all) c.send({ t: 'vote', target: victim.me.id });
  assert.equal((await died).id, victim.me.id);

  await victim.wait((m) => m.t === 'state' && !m.players.find((p) => p.id === victim.me.id).alive);
  assert.ok(a.state.votes && Object.keys(a.state.votes).every((id) => id === a.me.id), '남이 누구를 찍었는지는 안 보인다');
  a.log.length = 0;
  victim.send({ t: 'chat', text: '유령 채팅' });
  await victim.wait((m) => m.text === '유령 채팅');
  a.send({ t: 's', d: [1, 0, 12, 0, 5, 0, 0] });
  others[1].send({ t: 's', d: [2, 0, 12, 0, 5, 0, 0] });
  victim.send({ t: 's', d: [3, 0, 12, 0, 5, 0, 0] });
  const seen = await victim.wait((m) => m.t === 's' && m.p.some((r) => r[0] === victim.me.id));
  assert.ok(seen, '유령은 유령 위치를 본다');
  await new Promise((r) => setTimeout(r, 200));
  assert.ok(!a.log.some((m) => m.text === '유령 채팅'), '유령 채팅은 산 사람에게 안 보인다');
  assert.ok(a.log.some((m) => m.t === 's' && m.p.some((r) => r[0] === others[1].me.id)), '산 사람의 위치는 보인다');
  assert.ok(!a.log.some((m) => m.t === 's' && m.p.some((r) => r[0] === victim.me.id && r[1] === 3)), '유령 위치도 안 보인다');
  for (const c of all) c.ws.close();
});

test('투표 버튼을 연타해도 상태 알림이 폭주하지 않는다', async () => {
  const a = await join('방장');
  const rest = await Promise.all(Array.from({ length: 14 }, (_, i) => join(`연타${i}`, a.room)));
  a.send({ t: 'start' });
  await a.wait((m) => m.t === 'state' && m.phase === 'vote', 15000);
  a.log.length = 0;
  const targets = [a.me.id, rest[0].me.id];
  for (let k = 0; k < 40; k++) for (const c of rest) c.send({ t: 'vote', target: targets[k % 2] });
  await a.wait((m) => m.t === 'state' && m.phase === 'result');
  const count = a.log.filter((m) => m.t === 'state').length;
  assert.ok(count < 20, `알림 ${count}번`);
  for (const c of [a, ...rest]) c.ws.close();
});

test('20명까지 들어오고 21번째는 막힌다', async () => {
  const a = await join('방장');
  const rest = await Promise.all(Array.from({ length: 19 }, (_, i) => join(`친구${i}`, a.room)));
  assert.equal(await refused(a.room, { name: '늦은이' }), 'full');
  if (a.state.players.length < 20) await a.wait((m) => m.t === 'state' && m.players.length >= 20); // 명단은 조금 늦게 올 수 있음
  assert.equal(a.state.players.length, 20);
  const seats = new Set(a.state.players.map((p) => p.seat));
  assert.equal(seats.size, 20, '집이 겹치지 않는다');
  for (const c of [a, ...rest]) c.ws.close();
});

test('봇과 함께 한 판이 끝까지 가고 대기실로 돌아온다', async () => {
  const c = await join('혼자', null, fast);
  for (let i = 0; i < 14; i++) c.send({ t: 'bot', add: true });
  await c.wait((m) => m.t === 'state' && m.players.length === 15);
  c.send({ t: 'start' });
  await c.wait((m) => m.t === 'state' && m.phase === 'end', 40000);
  assert.ok(['Civilian', 'Mafia'].includes(c.state.winner.team));
  assert.ok(c.state.players.every((p) => p.role), '끝나면 모두의 역할을 공개한다');
  const lobby = await c.wait((m) => m.t === 'state' && m.phase === 'lobby');
  assert.ok(lobby.players.every((p) => p.alive));
  c.ws.close();
});

test('로그인한 사람은 한 판이 끝나면 코인을 받고, 그 코인으로 산 캐릭터만 입는다', async () => {
  const wallet = async (body) => { const r = await fetch(`http://${fast}/wallet`, { method: 'POST', body: JSON.stringify(body) }); return [r.status, await r.json()]; };
  const uid = `u${Math.random().toString(36).slice(2, 10)}`, hoodie = SKINS.findIndex((s) => s.name === 'Hoodie'), price = SKINS[hoodie].price;
  assert.equal((await wallet({ token: 'fake' }))[0], 401, '가짜 열쇠');
  assert.equal((await wallet({ ticket: `${uid}.x` }))[0], 401, '가짜 표');
  assert.equal((await wallet({ ticket: `${uid}.null` }))[0], 401);
  const [, me] = await wallet({ token: `good-${uid}` });
  assert.deepEqual([me.money, me.skins], [0, []]);
  assert.equal((await wallet({ ticket: me.ticket, buy: 'Hoodie' }))[1].ok, false, '돈이 없으면 못 산다');

  const c = await new Client().open(String(Math.floor(100000 + Math.random() * 900000)), { make: 1, name: '부자', look: { skin: hoodie }, ticket: me.ticket }, fast);
  const g = await new Client().open(c.room, { make: 2, name: '손님', look: { skin: hoodie } }, fast);
  if (!g.state) await g.wait((m) => m.t === 'state');
  assert.ok(g.state.players.every((p) => p.look.skin === 0), '안 산 캐릭터는 입을 수 없다');
  assert.ok(!JSON.stringify([...c.log, ...g.log]).includes(uid), '아이디는 다른 사람에게 가지 않는다');
  for (let i = 0; i < 13; i++) c.send({ t: 'bot', add: true });
  await c.wait((m) => m.t === 'state' && m.players.length === 15);
  let money = 0;
  for (let n = 0; n < 10 && money < price; n++) {
    const paid = Promise.all([c, g].map((x) => x.wait((m) => m.t === 'pay', 40000)));
    c.send({ t: 'start' });
    const [a, b] = await paid, won = c.state.players.find((p) => p.id === c.me.id);
    assert.ok(won);
    assert.equal(a.total, a.rows.reduce((s, r) => s + r[1], 0));
    assert.ok(a.rows.some(([k, v]) => (k === 'win' && v === PAY.win) || (k === 'lose' && v === PAY.lose)));
    assert.ok(a.rows.some(([k, v]) => k === 'join' && v === PAY.join));
    assert.equal(a.money, money += a.total);
    assert.equal(b.money, null, '게스트는 모으지 못한다');
    if (c.state.phase !== 'lobby') await c.wait((m) => m.t === 'state' && m.phase === 'lobby', 20000);
  }
  c.ws.close(); g.ws.close();
  const [, got] = await wallet({ ticket: me.ticket, buy: 'Hoodie' });
  assert.deepEqual([got.ok, got.money, got.skins], [true, money - price, ['Hoodie']]);
  assert.equal((await wallet({ ticket: me.ticket, buy: 'Hoodie' }))[1].money, money - price, '두 번 사도 돈은 한 번만');
  const [, again] = await wallet({ token: `good-${uid}` });
  assert.deepEqual([again.money, again.skins, again.ticket], [money - price, ['Hoodie'], me.ticket]);
  const d = await new Client().open(String(Math.floor(100000 + Math.random() * 900000)), { make: 1, name: '부자', look: { skin: hoodie }, ticket: me.ticket }, fast);
  if (d.state?.players[0].look.skin !== hoodie) await d.wait((m) => m.t === 'state' && m.players[0].look.skin === hoodie);
  d.ws.close();
});

test('게임 중에 끊겨도 같은 자리로 돌아온다', async () => {
  const a = await join('방장');
  const b = await join('손님', a.room);
  for (let i = 0; i < 13; i++) a.send({ t: 'bot', add: true });
  await a.wait((m) => m.t === 'state' && m.players.length === 15);
  a.send({ t: 'start' });
  await b.wait((m) => m.t === 'state' && m.phase !== 'lobby');
  b.ws.close();
  await a.wait((m) => m.t === 'state' && m.players.some((p) => !p.online));
  const b2 = await new Client().open(a.room, { make: 2, name: '손님', token: b.me.token });
  if (!b2.state) await b2.wait((m) => m.t === 'state');
  assert.equal(b2.me.id, b.me.id);

  a.ws.close();
  await b2.wait((m) => m.t === 'state' && m.players.some((p) => !p.online));
  const a2 = await new Client().open(a.room, { make: 2, name: '방장', token: a.me.token });
  if (!a2.state) await a2.wait((m) => m.t === 'state');
  assert.equal(a2.state.host, a.me.id, '방장이 새로고침해도 방장이 유지된다');
  a2.ws.close();
  await b2.wait((m) => m.t === 'state' && m.host === b.me.id, 9000); // 돌아오지 않으면 넘어간다
  b2.ws.close();
});

test('잘못된 메시지와 없는 방, 서버 파일 요청을 막는다', async () => {
  assert.equal(await refused('123456', { name: 'x' }), 'none');
  assert.equal(await refused('123456', { v: 0, make: 1, name: 'x' }), 'ver');
  const c = await new Client().open(`t-test-${100000 + Math.floor(Math.random() * 9e5)}`, { make: 1, name: '<b>x</b>', look: { skin: 999 } });
  c.ws.send('null'); c.ws.send('[]'); c.ws.send('{{{');
  if (!c.state) await c.wait((m) => m.t === 'state');
  assert.equal(c.state.players[0].look.skin, 0);
  assert.equal(await refused(c.room, { make: 1, name: 'y' }), 'taken');
  c.send({ t: 's', d: [1e9, 'a', 0, 0, 0, 0, 0] });
  c.send({ t: 's', d: [1e9, 0, 0, 0, 999, 255, 99] });
  const snap = await c.wait((m) => m.t === 's' && m.p[0][1] > 20);
  assert.ok(snap.p[0][1] < 88);
  assert.deepEqual(snap.p[0].slice(5), [40, 5, 3]);
  for (const [room, origin] of [['abc', `http://${base}`], ['1234', `http://${base}`], ['pub51', `http://${base}`], ['123456', 'http://example.com']]) {
    const ws = new WebSocket(`ws://${base}/join?room=${room}`, { origin });
    await new Promise((ok, no) => { ws.on('error', ok); ws.on('open', () => no(new Error(`${room} ${origin} 접속됨`))); });
  }
  c.ws.close();
  assert.equal((await fetch(`http://${base}/`)).status, 200);
  for (const u of ['/..%2fpackage.json', '/shared/..%2fserver/rules.js', '/server/rules.js', '/vendor/three/..%5c..%5cpackage.json', '/server/room.js', '/wrangler.jsonc']) {
    assert.equal((await fetch(`http://${base}${u}`)).status, 404, u);
  }
});

test('공개 서버: 20명이 차면 다음 서버로, 게임 중인 서버는 건너뛴다', async () => {
  const first = await Promise.all(Array.from({ length: 20 }, async (_, i) => { const c = new Client(); await c.open('pub1', { make: 0, name: `공개${i}` }); await c.wait((m) => m.t === 'state'); return c; }));
  assert.equal(await refused('pub1', { make: 0, name: '스물하나' }), 'full');
  const other = await new Client().open('pub2', { make: 0, name: '스물하나' });
  if (!other.state) await other.wait((m) => m.t === 'state');
  assert.equal(other.state.players.length, 1);
  assert.equal(first.at(-1).state.pub, true);
  const host = first.find((c) => c.me.id === first[0].state.host);
  first.filter((c) => c !== host).slice(0, 3).forEach((c) => c.send({ t: 'leave' }));
  await host.wait((m) => m.t === 'state' && m.players.length === 17);
  host.send({ t: 'start' });
  await host.wait((m) => m.t === 'state' && m.phase !== 'lobby');
  assert.equal(await refused('pub1', { make: 0, name: '늦은이' }), 'busy');
  for (const c of [...first, other]) c.send({ t: 'leave' });
});

test('모두 나가면 방이 비고 번호를 다시 쓸 수 있다', async () => {
  const a = await join('가');
  a.send({ t: 'bot', add: true });
  await a.wait((m) => m.t === 'state' && m.players.length === 2);
  a.send({ t: 'leave' });
  await new Promise((r) => a.ws.on('close', r));
  assert.equal(await refused(a.room, { name: '나' }), 'none');
  const b = await new Client().open(a.room, { make: 1, name: '나' });
  if (!b.state) await b.wait((m) => m.t === 'state');
  assert.equal(b.state.players.length, 1);
  b.ws.close();
});

test('욕설은 별표로 가리고 멀쩡한 말은 그대로 둔다', () => {
  assert.equal(mask('야 시1발 뭐해'), '야 *** 뭐해');
  for (const ok of ['시발점에서 만나', '질병신고', '등신대', '안녕하세요']) assert.equal(mask(ok), ok);
});

test('시작 위치가 블록 속에 끼지 않는다', () => {
  const spots = houses.map((h) => h.home);
  assert.equal(houses.length, 20);
  for (let n = 1; n <= 20; n++) for (let i = 0; i < n; i++) spots.push(plazaSpot(i, n), plazaSpot(i, 20, 16));
  for (const [x, y, z] of spots) {
    const hit = colliders.find((c) => x + 0.9 > c.x0 && x - 0.9 < c.x1 && z + 0.9 > c.z0 && z - 0.9 < c.z1 && y + 5.2 > c.y0 && y + 0.01 < c.y1);
    assert.equal(hit, undefined, `(${x}, ${y}, ${z})`);
  }
  assert.ok(boxes.every((b) => b.w > 0 && b.h > 0 && b.d > 0));
});

});
