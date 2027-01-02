// 규칙 시험: 방 하나를 직접 만들어 능력, 체포, 해킹, 승패를 하나씩 확인합니다.
import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { Room } from '../server/room.js';
import { Bank, Purse } from '../server/wallet.js';
import { SKINS, cleanLook, itemNamed, onSale, picKey, randomLook, styleOf } from '../shared/avatar.js';
import { HACK, HACK_CUT, ROLES, STUN, onPhaseEnd } from '../server/rules.js';
import { KILL_TIME } from '../shared/acts.js';
import { ACTS } from '../shared/acts.js';
import { terminals, exit, houses, jail, jailSpot, clampHome, colliders } from '../shared/map.js';
import { findPath, sees } from '../server/nav.js';

const rooms = [];
afterEach(() => { for (const r of rooms.splice(0)) { clearInterval(r.ticker); clearTimeout(r.timer); } });

// 역할이 정해진 사람들로 바로 낮을 시작. 틱은 직접 돌림
function setup(roles) {
  const r = new Room('123456', { speed: 1 });
  rooms.push(r);
  clearInterval(r.ticker);
  const p = roles.map((role, i) => {
    const q = r.add({ name: `${role}${i}`, look: {}, ws: { readyState: 1, log: [], send(d) { this.log.push(JSON.parse(d)); }, close() {} } });
    q.role = role;
    return q;
  });
  r.fight.begin();
  r.setPhase('day');
  p.forEach((q, i) => at(q, i * 6 - 30, 40)); // 서로 떨어진 남쪽 길
  return { r, f: r.fight, p };
}
const at = (q, x, z) => { q.pos[0] = x; q.pos[1] = 0; q.pos[2] = z; };
const got = (q, t) => q.ws.log.filter((m) => m.t === t);
const run = (r, sec) => { const real = Date.now; let now = real(); try { Date.now = () => now; for (let i = 0; i < sec * 20; i++) { now += 50; r.fight.tick(0.05, now); } } finally { Date.now = real; } };
const rest = (q) => { q.cd = {}; };

test('해킹 기계는 15대, 시작할 때 경찰은 1명이다', () => { assert.equal(terminals.length, 15); assert.equal(ROLES.police.count, 1); });

test('모든 역할의 능력은 쓸 때만 손에 보이고 바로 사라진다', () => {
  for (const role in ROLES) for (const a of ROLES[role].acts) {
    const { r, f, p: [m, c] } = setup([role, 'citizen', 'mafia']);
    at(m, 0, 40); at(c, 0, 45); c.hp = 50;
    assert.equal(f.act(m, { a, to: a === 'knife' || a === 'gun' ? undefined : c.id }), true, `${role} ${a}`);
    if (ACTS[a].hold) assert.equal(m.hold, ACTS[a].hold);
    run(r, ACTS[a].chan ? ACTS[a].chan + 0.3 : 1);
    assert.equal(m.hold, null, `${role} ${a}`); assert.equal(m.chan, null);
  }
});

test('칼은 휘두를 때만 보이고 바로 사라진다', () => {
  const { r, f, p: [m, c] } = setup(['mafia', 'citizen']);
  at(m, 0, 40); at(c, 0, 70);
  for (const a of ['knife', 'dash']) {
    rest(m); f.act(m, { a }); assert.equal(m.hold, 'knife');
    run(r, 1); assert.equal(m.hold, null, a);
  }
});

test('킬 모션: 모두에게 보이고, 끝날 때까지 죽인 사람은 묶이고 시체는 없다', () => {
  const start = () => { const k = setup(['mafia', 'citizen', 'sheriff', 'police']), { f, p: [m, c, s, o] } = k; at(m, 0, 40); at(c, 0, 44); at(s, 0, 50); at(o, 4, 40); c.hp = 50; f.act(m, { a: 'knife', to: c.id }); return k; };
  const bodies = (f) => f.world().bodies.length;
  const { r, f, p: [m, c, s, o] } = start();
  for (const q of [m, c, s, o]) assert.equal(got(q, 'fx').filter((x) => x.k === 'kill' && x.id === m.id && x.to === c.id).length, 1);
  assert.deepEqual([c.alive, bodies(f), f.can(m), m.hold], [false, 0, false, 'knife']);
  r.move(m, [30, 0, 30, 0, 5, 0, 0]); assert.equal(m.pos[0], 0, '제자리');
  f.use(o, { k: 'report', id: f.bodies[0].id }); assert.equal(f.bodies[0].found, false, '아직 신고할 수 없음');
  run(r, KILL_TIME - 0.5); assert.equal(bodies(f), 0); assert.equal(m.hold, 'knife');
  run(r, KILL_TIME + 0.2); assert.equal(bodies(f), 1); assert.equal(m.hold, null); assert.equal(f.can(m), true);
  const k = start(), [m2, , s2, o2] = k.p;
  m2.hp = 100; k.f.act(s2, { a: 'gun', to: m2.id }); assert.deepEqual([m2.hp, k.f.on(m2, 'stun')], [100, false], '죽이는 중에는 다치지도 기절하지도 않음');
  k.f.arrest(m2, o2); // 잡히면 바로 끝남
  assert.equal(got(o2, 'fx').filter((x) => x.k === 'killend').length, 1); assert.ok(bodies(k.f) >= 1);
});

test('마피아 팀은 맞으면 5초 기절하고 그동안 다치지 않는다. 시민팀은 기절하지 않는다', () => {
  for (const role of ['mafia', 'killer', 'spy']) {
    const { r, f, p: [m, s, o, c] } = setup([role, 'soldier', 'sheriff', 'citizen']);
    at(m, 0, 40); at(s, 0, 44); at(o, 0, 50); at(c, 0, 36);
    f.act(s, { a: 'punch', to: m.id }); assert.deepEqual([m.hp, f.on(m, 'stun'), f.can(m)], [150, true, false]);
    f.act(o, { a: 'gun', to: m.id }); assert.equal(m.hp, 150, '기절 중에는 무적');
    assert.equal(f.act(m, { a: 'knife', to: c.id }), false);
    r.move(m, [20, 0, 40, 0, 13, 0, 0]); assert.equal(m.pos[0], 0, '제자리');
    f.tick(0.05, Date.now()); assert.equal(got(c, 'u').at(-1).u.find(([id]) => id === m.id)[1].stun, 1); assert.ok(got(m, 'me').at(-1).stun > (STUN - 0.5) * 1000);
    run(r, STUN - 0.3); assert.equal(f.on(m, 'stun') || m.until.stun > 0, true);
    run(r, STUN + 0.1); assert.deepEqual([m.until.stun, f.can(m)], [0, true]);
    f.act(m, { a: 'knife', to: c.id }); assert.deepEqual([c.hp, f.on(c, 'stun'), f.can(c)], [50, false, true]);
  }
});

test('다친 모션은 낮에 체력이 절반 이하인 모두에게 나온다', () => {
  const { r, f, p: [m, k, s, c] } = setup(['mafia', 'killer', 'spy', 'citizen']);
  const hurt = () => { f.dirty = true; f.tick(0.05, Date.now()); return got(c, 'u').at(-1).u.filter(([, x]) => x.hurt).map(([id]) => id); };
  m.hp = 101; c.hp = 51; assert.deepEqual(hurt(), []);
  m.hp = k.hp = s.hp = 100; c.hp = 50; assert.deepEqual(hurt(), [m.id, k.id, s.id, c.id]);
  f.heal(m, 50); f.heal(c, 50); assert.deepEqual(hurt(), [k.id, s.id]);
  r.setPhase('vote'); assert.deepEqual(hurt(), []);
});

test('칼은 두 번 맞아야 죽고, 죽인 뒤 5초 동안 공격할 수 없다', () => {
  const { r, f, p: [m, c, s] } = setup(['mafia', 'citizen', 'sheriff']);
  at(m, 0, 40); at(c, 0, 44);
  const end = r.endsAt;
  f.act(m, { a: 'knife', to: c.id });
  assert.deepEqual([c.hp, c.alive, m.hold], [50, true, 'knife']);
  assert.equal(f.act(m, { a: 'knife', to: c.id }), false, '쿨타임');
  rest(m); f.act(m, { a: 'knife', to: c.id });
  assert.deepEqual([c.alive, f.bodies.length], [false, 1]);
  assert.ok(m.cd.knife - Date.now() > 4900 && m.cd.dash - Date.now() > 4900);
  assert.equal(r.endsAt - end, 30000, '시민팀이 죽으면 30초 늘어난다');
  r.sync();
  assert.equal(got(s, 'state').at(-1).players.find((q) => q.id === c.id).alive, true, '발견 전에는 죽은 것을 모른다');
  at(s, 0, 47); run(r, 10); f.use(s, { k: 'report', id: f.bodies[0].id }); r.sync();
  assert.equal(got(s, 'state').at(-1).players.find((q) => q.id === c.id).alive, false);
});

test('멀거나 벽 뒤에 있거나 같은 마피아 팀이면 칼에 맞지 않는다', () => {
  const { f, p: [m, c, k] } = setup(['mafia', 'citizen', 'killer']);
  at(m, 0, 40); at(c, 0, 52); at(k, 0, 43);
  f.act(m, { a: 'knife', to: c.id }); assert.equal(c.hp, 100);
  rest(m); f.act(m, { a: 'knife', to: k.id }); assert.equal(k.hp, 200);
  const h = houses[0]; at(m, h.x, h.z); at(c, h.x + 10, h.z);
  assert.equal(sees([h.x, 3, h.z], [h.x + 10, 3, h.z]), false);
  rest(m); f.act(m, { a: 'knife', to: c.id }); assert.equal(c.hp, 100);
});

test('보안관의 총: 마피아 200은 두 발, 시민팀을 쏘면 둘 다 죽고 총이 떨어져 시민이 영웅이 된다', () => {
  const { f, p: [s, m, k, c, d] } = setup(['sheriff', 'mafia', 'killer', 'citizen', 'citizen']);
  at(s, -10, 14); at(m, 10, 14);
  f.act(s, { a: 'gun', to: m.id }); assert.equal(m.hp, 100);
  assert.ok(s.cd.gun - Date.now() > 4900, '사격 쿨타임 5초');
  rest(s); m.until.stun = 0; f.act(s, { a: 'gun', to: m.id }); assert.equal(m.alive, false);
  rest(s); at(c, 0, 14); f.act(s, { a: 'gun', to: c.id });
  assert.deepEqual([c.alive, s.alive, f.guns.length, k.alive], [false, false, 1, true]);
  at(d, -9, 14); f.use(d, { k: 'gun', id: f.guns[0].id });
  assert.deepEqual([d.role, f.guns.length], ['hero', 0]);
  assert.equal(got(d, 'role').at(-1).key, 'hero');
});

test('킬러는 낮에 죽으면 되살아나고, 투표로 처형되면 끝난다', () => {
  const { r, f, p: [s, k] } = setup(['sheriff', 'killer', 'citizen']);
  at(s, -10, 14); at(k, 10, 14); k.hp = 100;
  f.act(s, { a: 'gun', to: k.id });
  assert.equal(k.alive, false);
  run(r, 7.5); assert.equal(k.alive, false);
  run(r, 9); assert.deepEqual([k.alive, k.hp, r.phase], [true, 200, 'day']);
  r.setPhase('vote'); f.execute(k);
  assert.deepEqual([k.alive, k.reviveAt], [false, 0]);
  assert.equal(f.check(), 'end'); assert.equal(f.winner.team, 'Civilian');
});

test('군인: 막으면 펀치 쿨타임이 없어지고, 돌진은 못 막는다', () => {
  const { r, f, p: [m, s] } = setup(['mafia', 'soldier', 'citizen']);
  at(m, 0, 40); at(s, 0, 44);
  f.act(s, { a: 'punch', to: m.id }); assert.equal(m.hp, 150); m.until.stun = 0;
  assert.ok(s.cd.punch - Date.now() > 9900);
  f.act(s, { a: 'block' });
  f.act(m, { a: 'knife', to: s.id });
  assert.deepEqual([s.hp, s.cd.punch], [100, 0]);
  s.cd.block = 0; f.act(s, { a: 'block' });
  f.act(m, { a: 'dash' }); run(r, 0.1);
  assert.equal(s.hp, 50);
});

test('경찰: 톤파로 체력을 0으로 만들거나 3초 붙잡으면 체포된다', () => {
  const { r, f, p: [a, b, m, n] } = setup(['police', 'mp', 'mafia', 'spy', 'citizen']);
  at(a, 0, 40); at(m, 0, 44);
  f.act(a, { a: 'baton', to: m.id }); assert.deepEqual([m.hp, m.jailed], [100, false]);
  assert.ok(a.cd.baton - Date.now() > 14900);
  rest(a); m.until.stun = 0; f.act(a, { a: 'baton', to: m.id });
  assert.deepEqual([m.jailed, m.alive, m.jailBy], [true, true, a.id]);
  assert.ok(Math.hypot(m.pos[0] - jail.x, m.pos[2] - jail.z) < 5);
  assert.equal(f.act(m, { a: 'knife', to: a.id }), false, '감옥에서는 능력을 쓸 수 없다');
  at(b, 20, 60); at(n, 20, 64);
  f.act(b, { a: 'arrest', to: n.id }); run(r, 2.5); assert.equal(n.jailed, false);
  run(r, 3.2); assert.equal(n.jailed, true);
  rest(b); at(n, 20, 64); assert.equal(f.act(b, { a: 'arrest', to: a.id }), false, '하루에 한 번');
  assert.deepEqual([f.winner?.team, f.winner?.why], ['Civilian', 'The whole Mafia team was caught'], '마피아 팀이 모두 잡히면 끝');
});

test('킬러는 갇혀도 8초 뒤 부활해서 빠져나오고, 투표로 뽑히면 끝이다', () => {
  const { r, f, p: [a, k, m, c] } = setup(['police', 'killer', 'mafia', 'citizen']);
  f.arrest(m, a); f.arrest(k, a);
  assert.deepEqual([k.jailed, f.winner], [true, null], '킬러는 곧 돌아오니 전원 체포로 끝나지 않는다');
  assert.ok(f.me(k, Date.now()).back > 7000); assert.equal(f.me(m, Date.now()).back, 0);
  run(r, 7); assert.equal(k.jailed, true);
  run(r, 9); assert.deepEqual([k.jailed, k.alive, k.hp, k.reviveAt, f.can(k)], [false, true, k.maxHp, 0, true]);
  assert.ok(Math.hypot(k.pos[0] - jail.x, k.pos[2] - jail.z) > 8);
  assert.equal(m.jailed, true, '다른 마피아는 그대로 갇혀 있다');
  f.arrest(k, a); r.setPhase('night'); assert.equal(k.jailed, false, '밤이 되면 바로 부활');
  f.release(); r.setPhase('vote'); r.vote(c, k.id); onPhaseEnd(r, 'vote');
  assert.deepEqual([k.alive, k.reviveAt], [false, 0]);
});

test('도망가면 체포가 끊긴다', () => {
  const { r, f, p: [a, m] } = setup(['police', 'mafia', 'citizen']);
  at(a, 0, 40); at(m, 0, 44);
  f.act(a, { a: 'arrest', to: m.id }); run(r, 1); at(m, 0, 60); run(r, 4);
  assert.deepEqual([m.jailed, a.chan, a.charge.arrest], [false, null, 1]);
});

test('투표는 체포된 사람 중에서만 하고, 잘못 체포한 경찰도 함께 죽는다', () => {
  const { r, f, p: [a, c, m, d] } = setup(['police', 'citizen', 'mafia', 'citizen']);
  f.arrest(c, a);
  r.setPhase('night'); r.setPhase('vote');
  assert.deepEqual(r.candidates(d).map((q) => q.id), [c.id]);
  r.vote(d, m.id); assert.deepEqual(r.votes, {}, '체포되지 않은 사람은 찍을 수 없다');
  r.vote(d, c.id); r.vote(m, c.id); r.vote(a, 'skip');
  assert.equal(onPhaseEnd(r, 'vote'), 'result');
  assert.deepEqual([c.alive, a.alive, d.alive], [false, false, true]);
});

test('마피아를 체포해 처형하면 경찰은 산다', () => {
  const { r, f, p: [a, m, , d] } = setup(['police', 'mafia', 'killer', 'citizen']);
  f.arrest(m, a); r.setPhase('vote'); r.vote(d, m.id); onPhaseEnd(r, 'vote');
  assert.deepEqual([m.alive, a.alive], [false, true]);
});

test('밤: 마피아 팀만 시민팀 중에서 고르고, 체력이 찬다. 날짜 제한 없이 다음 날이 온다', () => {
  const { r, f, p: [m, c, d, s] } = setup(['mafia', 'citizen', 'citizen', 'sheriff']);
  s.hp = 20; r.setPhase('night');
  assert.deepEqual([r.mayVote(m), r.mayVote(c)], [true, false]);
  r.vote(m, m.id); assert.deepEqual(r.votes, {});
  r.vote(m, c.id);
  run(r, 10); assert.ok(s.hp > 55 && s.hp <= 100);
  assert.equal(onPhaseEnd(r, 'night'), 'vote');
  assert.deepEqual([c.alive, d.alive], [false, true]);
  r.setPhase('vote');
  assert.match(got(d, 'announce').at(-1).sub, /citizen1 died/);
  assert.doesNotMatch(got(d, 'announce').at(-1).sub, /Citizen|Civilian|role/);
  assert.equal(onPhaseEnd(r, 'vote'), 'result');
  f.hack[0] = 0.5; f.guns.push({ id: 'g', pos: [0, 0, 0] });
  for (let i = 1; i <= 12; i++) { assert.equal(onPhaseEnd(r, 'result'), 'day'); r.setPhase('day'); assert.equal(r.day, i + 1); assert.equal(onPhaseEnd(r, 'day'), 'night'); r.setPhase('night'); assert.equal(onPhaseEnd(r, 'night'), 'vote'); }
  assert.deepEqual([f.hack[0], f.guns.length, f.winner], [0.5, 1, null], '해킹과 떨어진 총은 다음 날에도 그대로');
});

test('시민팀이 모두 죽으면 마피아 승리, 한 명이라도 탈출했으면 시민 승리', () => {
  const one = setup(['mafia', 'citizen']);
  one.f.die(one.p[1], one.p[0], 'knife');
  assert.equal(one.f.check(), 'end'); assert.equal(one.f.winner.team, 'Mafia');
  const { r, f, p: [m, c, d] } = setup(['mafia', 'citizen', 'citizen']);
  terminals.forEach((t, i) => { at(c, t.x + 3.5, t.z + 2); f.use(c, { k: 'hack', id: i }); run(r, HACK - 1); assert.ok(f.hack[i] < 1); run(r, 2); assert.equal(f.hack[i], 1); });
  assert.equal(f.open, true);
  at(m, exit.x, exit.z); run(r, 0.1); assert.equal(m.escaped, false, '마피아는 탈출할 수 없다');
  at(c, exit.x, exit.z); run(r, 0.1); assert.equal(c.escaped, true);
  f.die(d, m, 'knife');
  assert.equal(f.check(), 'end'); assert.equal(f.winner.team, 'Civilian');
});

test('해킹하면 낮 시간이 줄지만 5초는 남고, 마지막 기계 때는 줄지 않는다', () => {
  const { r, f, p: [, c] } = setup(['mafia', 'citizen', 'citizen']);
  const hack = (i) => { const t = terminals[i]; at(c, t.x + 3.5, t.z + 2); f.use(c, { k: 'hack', id: i }); run(r, 0.3); assert.equal(f.hack[i], 1); };
  f.hack = terminals.map(() => 0.999);
  let end = r.endsAt;
  hack(0); assert.equal(end - r.endsAt, HACK_CUT * 1000); assert.equal(got(c, 'cut').at(-1).sec, HACK_CUT);
  r.setEnd(Date.now() + 8000); hack(1);
  assert.ok(r.endsAt - Date.now() > 4900 && r.endsAt - Date.now() < 5600, '5초는 남는다');
  end = r.endsAt; hack(2); assert.ok(r.endsAt >= end - 400 && r.endsAt <= end, '5초 아래로는 줄지 않는다');
  for (let i = 3; i < terminals.length - 1; i++) f.hack[i] = 1;
  r.setEnd(Date.now() + 60000); end = r.endsAt; hack(terminals.length - 1);
  assert.equal(f.open, true); assert.equal(r.endsAt, end, '탈출할 시간은 줄지 않는다');
});

test('의무병: 붙어서 치료하고, 구급상자는 5개', () => {
  const { r, f, p: [m, c] } = setup(['medic', 'citizen', 'mafia']);
  at(m, 0, 40); at(c, 0, 44); c.hp = 10; r.fight.startAt = 0;
  f.act(m, { a: 'heal', to: c.id }); run(r, 4.2); assert.equal(c.hp, 100);
  for (let i = 0; i < 7; i++) { rest(m); f.act(m, { a: 'kit', ry: 0 }); }
  assert.deepEqual([f.kits.length, m.charge.kit], [5, 0]);
  c.hp = 30; at(c, f.kits[0].pos[0], f.kits[0].pos[2]); run(r, 1.2);
  assert.equal(c.hp, 100, '두 개를 주워 30 → 80 → 100'); assert.equal(f.kits.length, 3);
});

test('투명한 마피아의 위치와 지원 요청의 빛은 보여야 할 사람에게만 간다', () => {
  const { r, f, p: [m, k, c, s] } = setup(['mafia', 'killer', 'citizen', 'sheriff']);
  r.sendMoves(); for (const q of r.list()) q.ws.log.length = 0;
  f.act(m, { a: 'clone' }); f.act(s, { a: 'call' }); m.moved = true; r.sendMoves(); f.tick(0.05, Date.now());
  const sees = (v) => got(v, 's').some((x) => x.p.some((row) => row[0] === m.id));
  assert.deepEqual([sees(k), sees(c)], [true, false]);
  const glow = (v) => !!got(v, 'u').at(-1).u.find(([id]) => id === s.id)[1].glow;
  assert.deepEqual([glow(c), glow(m), glow(k)], [true, false, false]);
  assert.ok(got(c, 'fx').some((x) => x.k === 'call') && !got(m, 'fx').some((x) => x.k === 'call'));
});

test('없는 능력, 남의 능력, 이상한 값은 무시한다', () => {
  const { r, f, p: [c, m] } = setup(['citizen', 'mafia']);
  for (const a of ['knife', 'gun', '__proto__', 'constructor', undefined, null, 5]) assert.equal(f.act(c, { a }), false);
  f.act(m, { a: 'knife', to: { x: 1 }, ry: 'a', d: [1, 'x'] });
  assert.ok(m.pos.every(Number.isFinite));
  f.use(c, { k: 'hack', id: -1 }); f.use(c, { k: 'hack', id: 'length' }); f.use(c, { k: 'report' }); f.use(c, {});
  assert.equal(c.chan, null);
  r.setPhase('night'); assert.equal(f.act(m, { a: 'knife', to: c.id }), false, '밤에는 능력을 쓸 수 없다');
});

test('역할마다 능력이 있고, 봇은 모든 집에서 기계와 탈출구까지 갈 수 있다', () => {
  for (const r of Object.values(ROLES)) assert.ok(r.acts.every((a) => ACTS[a]) && r.acts.length <= 4);
  for (const h of houses) for (const g of [...terminals.map((t) => [t.x + 3.5, t.z + 3.5]), [exit.x, exit.z]]) {
    const path = findPath(h.home[0], h.home[2], ...g);
    assert.ok(path && Math.hypot(path.at(-1)[0] - g[0], path.at(-1)[1] - g[1]) < 3, `${h.x},${h.z} → ${g}`);
  }
  for (let i = 0; i < 9; i++) { const [x, y, z] = jailSpot(i); assert.ok(!colliders.some((c) => x + 0.85 > c.x0 && x - 0.85 < c.x1 && z + 0.85 > c.z0 && z - 0.85 < c.z1 && y + 5.2 > c.y0 && y + 0.01 < c.y1)); }
  houses.forEach((h, i) => { const [x, z] = clampHome(i, 0, 0); assert.ok(Math.abs(x - h.x) < 7 && Math.abs(z - h.z) < 7); });
});

const RARE = ['Cruel', 'Kid', 'Scientist', 'Ninja', 'Tall', 'Skeleton', 'MP', 'Gamester', 'You']; // 운영자가 무료로 입는 캐릭터
test('지갑: Cruel은 운영자만 무료, 겨울 캐릭터는 겨울에만 팔고, 없앤 캐릭터 값은 돌려준다', async () => {
  const stores = new Map(), purse = (id) => { if (!stores.has(id)) stores.set(id, new Map()); const m = stores.get(id); return new Purse({ get: (k) => structuredClone(m.get(k)), put: (k, v) => { m.set(k, structuredClone(v)); } }); };
  const bank = new Bank(purse, '', 'Boss, other');
  for (const [id, money, skins] of [['boss', 0, []], ['kid', 700, ['Royal', 'Chef', 'Skater', 'Ninja', 'Scientist']], ['poor', 999, []]]) stores.set(id, new Map([['w', { money, skins, pass: 'x' }]]));
  assert.deepEqual((await bank.check('boss.x')).skins, RARE);
  assert.equal(await bank.check('boss.y'), null);
  assert.deepEqual(stores.get('boss').get('w').skins, [], '운영자에서 빠지면 다시 잠긴다');
  assert.deepEqual(await bank.buy('boss.x', 'Cruel'), { money: 0, skins: RARE, ok: true });
  const kid = await bank.check('kid.x');
  assert.deepEqual([kid.money, kid.skins], [2200, ['Chef']], 'Royal 500 + Skater 200 + Ninja 300 + Scientist 500');
  assert.deepEqual(await bank.buy('kid.x', 'Cruel'), { money: 1200, skins: ['Chef', 'Cruel'], ok: true });
  assert.equal((await bank.check('kid.x')).money, 1200, '두 번 돌려주지 않는다');
  assert.equal((await bank.buy('poor.x', 'Cruel')).ok, false);
  assert.equal(await bank.buy('kid.z', 'Hoodie'), null);
  const winter = SKINS.find((s) => s.name === 'Winter');
  assert.deepEqual(['2026-12-01', '2027-02-28', '2027-03-01T12:00', '2027-07-01'].map((d) => onSale(winter, Date.parse(d))), [true, true, false, false]);
  assert.equal(onSale(SKINS[1], Date.parse('2027-07-01')), true);
  for (let i = 0; i < 200; i++) assert.ok(!SKINS[randomLook().skin].rare, '봇은 Cruel을 입지 않는다');
});

test('지갑: Kid는 팔지 않고, 운영자와 받은 사람만 입는다', async () => {
  const stores = new Map(['boss', 'scp신1', '친구', 'rich'].map((id) => [id, new Map([['w', { money: 9999, skins: [], pass: 'x' }]])]));
  const bank = new Bank((id) => { const m = stores.get(id); return new Purse({ get: (k) => structuredClone(m.get(k)), put: (k, v) => { m.set(k, structuredClone(v)); } }); }, '', 'boss', 'SCP신1:Kid,친구:Ninja');
  assert.deepEqual((await bank.check('boss.x')).skins, RARE);
  assert.deepEqual((await bank.check('scp신1.x')).skins, ['Kid'], 'Cruel은 받지 않는다');
  assert.deepEqual((await bank.check('친구.x')).skins, ['Ninja']);
  for (const n of ['Ninja', 'Scientist', 'Tall', 'Skeleton']) assert.deepEqual(await bank.buy('rich.x', n), { money: 9999, skins: [], ok: false });
  assert.deepEqual((await bank.check('rich.x')).skins, []);
  assert.deepEqual(await bank.buy('rich.x', 'Kid'), { money: 9999, skins: [], ok: false });
  const kid = SKINS.findIndex((s) => s.name === 'Kid'), ws = { readyState: 1, send() {}, close() {} };
  for (const b of [null, bank]) {
    const { r } = setup(['mafia', 'citizen']);
    r.setPhase('lobby'); r.bank = b;
    const p = r.add({ name: 'x', look: { skin: kid }, ws });
    assert.equal(p.look.skin, 0);
    if (!b) continue;
    await r.openWallet(p, 'rich.x', { skin: kid }); assert.equal(p.look.skin, 0);
    await r.openWallet(p, 'scp신1.x', { skin: kid }); assert.equal(p.look.skin, kid);
  }
});

test('안 산 Cruel은 지갑이 없는 서버에서도 입을 수 없다', () => {
  const { r } = setup(['mafia', 'citizen']);
  r.setPhase('lobby');
  assert.equal(r.add({ name: 'x', look: { skin: SKINS.findIndex((s) => s.rare) }, ws: { readyState: 1, send() {}, close() {} } }).look.skin, 0);
  assert.equal(r.add({ name: 'y', look: { skin: 2 }, ws: { readyState: 1, send() {}, close() {} } }).look.skin, 2);
});

// ── 새 캐릭터와 스킨 ─────────────────────────────────────
const indexOf = (name) => SKINS.findIndex((s) => s.name === name), socket = () => ({ readyState: 1, log: [], send(t) { this.log.push(JSON.parse(t)); }, close() {} });
const PIC = `data:image/jpeg;base64,/9j/${'A'.repeat(400)}`;
function bankWith(people, gifts = '') {
  const stores = new Map(Object.entries(people).map(([id, w]) => [id, new Map([['w', { money: 0, skins: [], pass: 'x', ...w }]])]));
  return new Bank((id) => { const m = stores.get(id); return new Purse({ get: (k) => structuredClone(m.get(k)), put: (k, v) => { m.set(k, structuredClone(v)); } }); }, '', 'boss', gifts);
}

test('새 캐릭터: 받은 사람과 운영자만 입는 것과 살 수 있는 것', async () => {
  const bank = bankWith({ boss: {}, guard: {}, prof: {}, rich: { money: 2000 } }, 'prof:Scientist,guard:MP');
  assert.deepEqual((await bank.check('guard.x')).skins, ['MP']);
  assert.deepEqual((await bank.check('prof.x')).skins, ['Scientist']);
  assert.equal((await bank.buy('rich.x', 'MP')).ok, false);
  assert.deepEqual(await bank.buy('rich.x', 'Gamester'), { money: 1900, skins: ['Gamester'], ok: true });
  assert.equal((await bank.buy('rich.x', 'You')).money, 900);
  assert.equal((await bank.buy('rich.x', 'ROK Batter')).money, 600);
});

test('스킨 c00lkidd: Kid가 있어야 100코인에 사고, 산 사람만 입는다', async () => {
  const bank = bankWith({ boss: { money: 150 }, friend: { money: 100 }, rich: { money: 500 } }, 'friend:Kid'), kid = indexOf('Kid'), item = 'Kid/c00lkidd';
  assert.deepEqual(await bank.buy('rich.x', item), { money: 500, skins: [], ok: false });
  assert.deepEqual(await bank.buy('friend.x', item), { money: 0, skins: [item, 'Kid'], ok: true });
  assert.equal((await bank.buy('boss.x', item)).money, 50);
  assert.equal((await bank.buy('boss.x', item)).money, 50, '두 번 빠지지 않는다');
  const { r } = setup(['mafia', 'citizen']);
  r.setPhase('lobby'); r.bank = bankWith({ has: { skins: [item] }, not: {} }, 'has:Kid,not:Kid');
  const wear = async (id, look) => { const p = r.add({ name: id, look, ws: socket() }); await r.openWallet(p, `${id}.x`, cleanLook(look)); return p.look; };
  assert.deepEqual(await wear('has', { skin: kid, fit: 1 }), { skin: kid, fit: 1 });
  assert.deepEqual(await wear('not', { skin: kid, fit: 1 }), { skin: kid }, '스킨이 없으면 원래 옷');
  for (let i = 0; i < 300; i++) { const l = randomLook(); assert.ok(l.fit === undefined && !SKINS[l.skin].rare, '봇은 c00lkidd가 될 수 없다'); }
  assert.deepEqual(r.add({ bot: true, name: 'b', look: { skin: 0, fit: 1 } }).look, { skin: 0 });
  assert.ok(styleOf({ skin: kid }).cry && !styleOf({ skin: kid, fit: 1 }).cry, '빠른 돌진 목소리는 Kid만');
  assert.deepEqual(cleanLook({ skin: kid, fit: 9 }), { skin: kid });
  assert.deepEqual(cleanLook({ skin: indexOf('Cruel'), fit: 1 }), { skin: indexOf('Cruel') });
});

test('스킨은 모두 사거나 무료로 입을 수 있고, 산타는 겨울에만 판다', async () => {
  const fits = SKINS.flatMap((s) => s.fits), day = (m) => Date.UTC(2027, m - 1, 15);
  assert.equal(new Set(fits.map((f) => f.item)).size, fits.length);
  for (const f of fits) { assert.ok(f.price > 0 && !f.rare && !f.only && f.fit, f.item); assert.equal(itemNamed(f.item), f); assert.equal(onSale(f, day(7)), f.fit !== 'Santa', f.item); assert.ok(onSale(f, day(1)), f.item); }
  const bank = bankWith({ rich: { money: 1000 }, thief: { money: 500 } }, 'thief:Ninja');
  assert.deepEqual(await bank.buy('rich.x', 'Chef/Sushi Master'), { money: 1000, skins: [], ok: false }, '요리사가 먼저');
  await bank.buy('rich.x', 'Chef'); assert.equal((await bank.buy('rich.x', 'Chef/Sushi Master')).money, 750);
  assert.equal((await bank.buy('rich.x', 'Psycop/Phantom')).ok, true, '무료 캐릭터의 스킨은 바로 삼');
  assert.equal((await bank.buy('rich.x', 'Ninja/Crimson')).ok, false); assert.equal((await bank.buy('thief.x', 'Ninja/Crimson')).ok, true);
});

test('You: 가진 사람만 사진을 올리고, 사진은 방의 모두에게, 역할 옷은 게임 중에만 보인다', async () => {
  const you = indexOf('You'), bank = bankWith({ me: { skins: ['You'] }, no: {} });
  assert.deepEqual(await bank.setPic('no.x', PIC), { ok: false });
  assert.equal(await bank.setPic('me.y', PIC), null);
  for (const bad of ['http://x/a.png', 'data:image/svg+xml;base64,/9j/AA', `${PIC}"><b>`, `data:image/jpeg;base64,/9j/${'A'.repeat(70000)}`]) assert.deepEqual(await bank.setPic('me.x', bad), { ok: false });
  assert.deepEqual(await bank.setPic('me.x', PIC), { ok: true });
  assert.equal((await bank.answer(JSON.stringify({ ticket: 'me.x' })))[1].pic, PIC);
  const { r } = setup(['mafia', 'sheriff', 'citizen']);
  r.setPhase('lobby'); r.bank = bank;
  const old = r.list()[0]; old.bot = false; old.ws = socket();
  const ws = socket(), p = r.add({ name: 'me', look: { skin: you, role: 'mafia', pic: 'x' }, ws });
  assert.deepEqual(p.look, { skin: 0 });
  await r.openWallet(p, 'me.x', cleanLook({ skin: you, role: 'mafia', pic: 'x' }));
  assert.deepEqual(p.look, { skin: you, pic: picKey(PIC) });
  assert.equal(old.ws.log.find((m) => m.t === 'pic').data, PIC);
  const late = socket(); r.add({ name: 'late', look: { skin: 0 }, ws: late });
  assert.ok(late.log.some((m) => m.t === 'pic'), '늦게 온 사람도 사진을 받는다');
  p.role = 'mafia'; assert.equal(r.shown(p).role, undefined, '대기실');
  r.phase = 'day';
  for (const [role, out] of [['mafia', 'mafia'], ['killer', 'mafia'], ['sheriff', 'sheriff'], ['citizen', undefined]]) { p.role = role; assert.equal(r.shown(p).role, out); }
  p.look = { skin: 0 }; p.role = 'mafia'; assert.equal(r.shown(p).role, undefined, '다른 캐릭터는 옷이 바뀌지 않는다');
});

test('You의 좋은 점: 칼이 더 멀리 닿고, 분신 뒤에 더 오래 투명하다', () => {
  for (const [name, hit, sec] of [['Psycop', 200, 6], ['You', 150, 9]]) {
    const { r, p: all } = setup(['mafia', 'citizen']);
    r.phase = 'day'; const [m, c] = all;
    m.look = { skin: Math.max(0, indexOf(name)) }; m.hp = m.maxHp; c.hp = c.maxHp = 200;
    m.pos = [0, 0, 10, 0, 0, 0, 0]; c.pos = [0, 0, 20, 0, 0, 0, 0]; // 10만큼 떨어짐: 보통은 9까지
    r.fight.act(m, { a: 'knife', to: c.id, ry: 0 });
    assert.equal(c.hp, hit, name);
    r.fight.act(m, { a: 'clone' });
    const left = m.until.inv - Date.now();
    assert.ok(Math.abs(left - r.fight.ms(sec)) < 60, `${name} ${left}`);
  }
});

test('홈런: 시체는 벽에 막히지 않는 만큼만 날아간다', () => {
  for (const [name, z, ry] of [['ROK Batter', 0, 0], ['ROK Batter', 82, 0], ['Kid', 0, 0]]) for (let i = 0; i < 6; i++) {
    const { r, p: all } = setup(['mafia', 'citizen', 'citizen']);
    r.phase = 'day'; const [m, c] = all;
    m.look = { skin: indexOf(name) }; m.pos = [-50 + i * 20, 0, z, ry, 0, 0, 0]; c.pos = [-50 + i * 20, 0, z + 3, 0, 0, 0, 0]; c.hp = 1;
    r.fight.hurt(c, 50, m, 'knife');
    const b = r.fight.bodies[0], d = Math.hypot(b.pos[0] - m.pos[0], b.pos[2] - m.pos[2]);
    assert.ok(m.far >= 2.8 && m.far <= 18 && d < m.far + 0.1, `${d}`);
    if (name === 'Kid') assert.equal(m.far, 2.8);
    assert.ok(Math.abs(b.pos[0]) < 87 && Math.abs(b.pos[2]) < 87);
    if (m.far > 3) assert.ok(sees([m.pos[0], m.pos[1] + 3, m.pos[2]], [b.pos[0], 3, b.pos[2]]));
  }
});
