// 봇: 빈자리를 채우고, 맡은 역할대로 움직입니다.
import { PHASES } from './rules.js';
import { terminals, exit } from '../shared/map.js';
import { findPath, floorAt, sees } from './nav.js';

const WALK = 13.5, RUN = 21;
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const dist = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
const eye = (p) => [p.pos[0], p.pos[1] + 3, p.pos[2]];
const LINES = ['Someone has a knife!', 'Watch out near the clock tower', 'It is not me', 'I am going to hack', 'Stay together', 'I just heard something'];

const spots = [[0, 14], [14, 0], [-14, 0], [0, -14], [0, 60], [60, 0], [-60, 0], [0, -60], ...terminals.map((t) => [t.x + 4, t.z + 4])];

export const newBrain = () => ({ wait: 0.5 + Math.random() * 3, path: null, goal: null, think: 0, talk: 15 + Math.random() * 40, react: 0, tired: 0, brave: Math.random() });

export function think(room, p, dt, now) {
  const b = p.brain, f = room.fight, pos = p.pos, phase = PHASES[room.phase];
  if (phase?.vote && now > (b.voteAt ?? 0) && !room.votes[p.id]) {
    const who = room.candidates(p).filter((q) => q !== p);
    if (room.mayVote(p)) room.vote(p, !who.length || (phase.vote === 'all' && Math.random() < 0.2) ? 'skip' : pick(who).id);
  }
  if ((b.talk -= dt) < 0) { b.talk = 30 + Math.random() * 50; if (phase?.act && Math.random() < 0.5) room.chat(p, pick(LINES)); }
  const roam = room.phase === 'lobby' || phase?.act;
  if (!roam || !p.alive || p.jailed || p.escaped || f.on(p, 'kill')) { pos[4] = 0; pos[6] = 0; return; }
  if (!phase) return wander(b, pos, dt);
  if (p.chan && p.chan.k !== 'hack') { pos[4] = 0; return; }

  b.think -= dt;
  if (b.think <= 0) { b.think = 0.35 + Math.random() * 0.25; decide(room, f, p, b, now); }
  walk(p, b, dt, b.run ? RUN : WALK);
}

// 대기실에서는 광장을 돌아다님
function wander(b, pos, dt) {
  if (!b.goal) {
    pos[4] = 0;
    if ((b.wait -= dt) > 0) return;
    const a = Math.random() * 6.283, r = 9 + Math.random() * 9;
    b.goal = [Math.cos(a) * r, Math.sin(a) * r]; b.path = findPath(pos[0], pos[2], ...b.goal); pos[6] = 0;
  }
  if (!follow(b, pos, dt, WALK)) { b.goal = null; b.wait = 1 + Math.random() * 5; pos[4] = 0; pos[6] = Math.random() < 0.25 ? 1 + Math.floor(Math.random() * 3) : 0; }
}

function follow(b, pos, dt, speed) {
  if (!b.path?.length) return false;
  const [x, z] = b.path[0], dx = x - pos[0], dz = z - pos[2], d = Math.hypot(dx, dz);
  if (d < 1) { b.path.shift(); return b.path.length > 0; }
  const s = Math.min(d, speed * dt);
  pos[0] += (dx / d) * s; pos[2] += (dz / d) * s; pos[1] = floorAt(pos[0], pos[2]);
  pos[3] = Math.atan2(dx, dz); pos[4] = speed; pos[5] = 0;
  return true;
}

function walk(p, b, dt, speed) {
  if (p.chan) { p.pos[4] = 0; return; }
  if ((p.until.slow ?? 0) > Date.now()) speed *= 0.5;
  if (!follow(b, p.pos, dt, speed)) { p.pos[4] = 0; b.goal = null; }
}

function go(p, b, x, z, run = false) {
  b.run = run;
  if (b.goal && Math.hypot(b.goal[0] - x, b.goal[1] - z) < 2 && b.path?.length) return;
  b.goal = [x, z]; b.path = findPath(p.pos[0], p.pos[2], x, z);
}

function decide(room, f, p, b, now) {
  const others = room.list().filter((q) => q !== p && f.active(q) && !q.jailed && !f.on(q, 'inv'));
  const seen = (q, r) => dist(p.pos, q.pos) < r && sees(eye(p), eye(q));
  const near = (list, r) => list.filter((q) => seen(q, r)).sort((x, y) => dist(p.pos, x.pos) - dist(p.pos, y.pos))[0];
  const face = (q) => Math.atan2(q.pos[0] - p.pos[0], q.pos[2] - p.pos[2]);
  const act = (a, q) => f.act(p, { a, to: q?.id, ry: q ? face(q) : p.pos[3] });
  const roam = () => { if (!b.goal || !b.path?.length) { const s = pick(spots); go(p, b, s[0] + Math.random() * 4 - 2, s[1] + Math.random() * 4 - 2); } };
  const armed = others.filter((q) => now < (q.swungAt ?? 0) + 4000);

  if (f.mafia(p)) {
    // 처음 10초쯤은 시민인 척 돌아다니고, 한 번 쫓은 뒤에는 잠시 쉼
    if (now < f.startAt + f.ms(10) + b.brave * 6000) return roam();
    // b.hunt까지는 쉬면서 가까운 사람만 노리고, 그 뒤 12초 동안은 멀리 있는 사람도 쫓음
    if (now > (b.hunt ?? 0) + 12000) b.hunt = now + 6000 + Math.random() * 7000;
    const prey = now < b.hunt ? near(others.filter((q) => !f.mafia(q)), 9) : near(others.filter((q) => !f.mafia(q)), 45);
    if (p.role === 'spy' && !p.mask && prey && Math.random() < 0.1) act('disguise');
    if (!prey) { if (p.hold && Math.random() < 0.3) f.draw(p, null); return roam(); }
    const d = dist(p.pos, prey.pos);
    if (d < 6) { b.path = null; if (now > b.react) { b.react = now + 450 + Math.random() * 800; act('knife', prey); } return; }
    if (d < 16 && p.role !== 'spy' && Math.random() < 0.12) { act('dash', prey); return go(p, b, prey.pos[0], prey.pos[2], true); }
    if (p.hp < p.maxHp && p.role !== 'spy' && Math.random() < 0.08) act('clone');
    return go(p, b, prey.pos[0], prey.pos[2], (now / 1000 + b.brave * 7) % 7 < 4);
  }

  const threat = near(armed, p.role === 'sheriff' || p.role === 'hero' ? 60 : 32);
  const has = (a) => (p.cd[a] ?? 0) <= now;
  if (threat) {
    const d = dist(p.pos, threat.pos);
    if ((p.role === 'sheriff' || p.role === 'hero') && has('gun')) {
      if (!b.aim) b.aim = now + 700 + Math.random() * 900;
      if (now > b.aim) { b.aim = 0; act('gun', threat); }
      return;
    }
    if (p.role === 'police' || p.role === 'mp') {
      if (d < 6.5 && has(p.role === 'mp' ? 'punch' : 'baton') && now > b.react) { b.react = now + 700; act(p.role === 'mp' ? 'punch' : 'baton', threat); return; }
      if (d < 6.5 && p.charge.arrest > 0) { b.path = null; act('arrest', threat); return; }
      if (has('call') && Math.random() < 0.3) act('call');
      if (p.hp > 50) return go(p, b, threat.pos[0], threat.pos[2], true);
    }
    if (p.role === 'soldier' && d < 9) { if (has('block')) act('block'); else if (has('punch') && d < 6) act('punch', threat); }
    if (p.role === 'medic' && d < 5) act('scissors', threat);
    if (d < 30) { // 도망
      if (p.chan) f.stop(p);
      if (has('energy')) act('energy');
      if (!b.flee || now > b.flee) {
        b.flee = now + 2500;
        const s = [...spots].sort((x, y) => Math.hypot(y[0] - threat.pos[0], y[1] - threat.pos[2]) - Math.hypot(p.pos[0] - y[0], p.pos[2] - y[1]) * 0.6 - Math.hypot(x[0] - threat.pos[0], x[1] - threat.pos[2]) + Math.hypot(p.pos[0] - x[0], p.pos[2] - x[1]) * 0.6)[0];
        b.goal = null; go(p, b, s[0], s[1], true);
      }
      b.run = true;
      return;
    }
  } else b.aim = 0;

  if (p.role === 'medic') {
    const hurt = near(others.filter((q) => !f.mafia(q) && q.hp < q.maxHp), 60) ?? (p.hp < p.maxHp ? p : null);
    if (hurt) { if (hurt === p || dist(p.pos, hurt.pos) < 6) { b.path = null; act('heal', hurt); } else go(p, b, hurt.pos[0], hurt.pos[2], true); return; }
  }
  const body = f.bodies.find((x) => !x.found && dist(p.pos, x.pos) < 7);
  if (body) f.use(p, { k: 'report', id: body.id });
  const gun = p.role === 'citizen' && f.guns[0];
  if (gun) { if (dist(p.pos, gun.pos) < 5) f.use(p, { k: 'gun', id: gun.id }); else return go(p, b, gun.pos[0], gun.pos[2], true); }
  if (f.open) return go(p, b, exit.x, exit.z, true);
  if (p.chan) return;
  const worker = p.role === 'citizen' || p.role === 'medic' || b.brave < 0.35;
  if (worker) {
    const free = terminals.map((t, i) => ({ t, i, d: Math.hypot(t.x - p.pos[0], t.z - p.pos[2]) })).filter(({ i }) => f.hack[i] < 1 && !room.list().some((q) => q !== p && ((q.chan?.k === 'hack' && q.chan.to === i) || q.brain?.job === i && q.alive && !q.jailed && !q.escaped)));
    let j = free.find(({ i }) => i === b.job) ?? free.sort((x, y) => x.d - y.d)[0];
    b.job = j ? j.i : null;
    if (j) { if (j.d < 5) { b.path = null; f.use(p, { k: 'hack', id: j.i }); } else go(p, b, j.t.x + (p.pos[0] > j.t.x ? 3.6 : -3.6), j.t.z + (p.pos[2] > j.t.z ? 1.5 : -1.5)); return; }
  }
  roam();
}
