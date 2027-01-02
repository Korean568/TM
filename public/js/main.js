import * as THREE from 'three';
import { World, sweep } from './world.js';
import { Character } from './character.js';
import { Controls } from './controls.js';
import { Net, validRoom } from './net.js';
import { bare, isPub } from 'shared/net.js';
import { sound } from './sound.js';
import { $, el, buildSkins, addChat, showPay, render, renderTimer, announce, setRole, showRole, hideRole } from './ui.js';
import { SKINS, cleanLook, styleOf, uniform } from 'shared/avatar.js';
import { account, ID } from './account.js';
import { shop } from './shop.js';
import { addPic } from './faces.js';
import { setupPhoto } from './photo.js';
import { setupTranslate } from './translate.js';
import { Act } from './act.js';
import { Intro } from './intro.js';

const touch = matchMedia('(pointer: coarse)').matches;
document.body.classList.toggle('touch', touch);

// 간판 글씨를 캔버스에 그리기 전에 글꼴을 먼저 불러옵니다.
await Promise.race([
  document.fonts.load('600 40px "Oswald Variable"', 'The Mafia House EXIT 1234567890'),
  new Promise((r) => setTimeout(r, 2500)),
]).catch(() => {});

const canvas = $('#view');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.shadowMap.autoUpdate = false; // frame()에서 두 프레임에 한 번 갱신
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(62, 1, 0.2, 900);
const world = new World(scene, touch);
const controls = new Controls(canvas, camera);
const net = new Net();

let ratio = Math.min(devicePixelRatio, 1.5);
function resize() {
  renderer.setPixelRatio(ratio);
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.fov = camera.aspect < 1 ? 74 : 62;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

// ── 저장된 내 모습 ─────────────────────────────────────
let look;
try { look = JSON.parse(localStorage.getItem('the-mafia-skin')); } catch { look = null; }
look = cleanLook(look);
$('#name').value = localStorage.getItem('the-mafia-name') ?? '';
let saved = { ...look }; // 마지막으로 고른, 내가 가진 캐릭터. look은 미리 보는 것이라 아직 안 산 것일 수 있음
const wear = () => (shop.owns(saved) ? saved : shop.owns({ skin: saved.skin }) ? { skin: saved.skin } : { skin: 0 });
const face = (l) => (SKINS[l.skin].mine && shop.pic ? { ...l, pic: shop.pic } : l); // You면 올린 사진을 입힘

let game = null; // { me, state, at, chars: Map }
let doll = null; // 첫 화면의 내 캐릭터
let spin = 0;
const intro = new Intro();
const act = new Act({ scene, camera, controls, net, world, getGame: () => game, makeChar, removeChar });

function openMenu(error = '') {
  if (game) for (const c of game.chars.values()) removeChar(c);
  game = null;
  intro.stop();
  act.reset();
  controls.enabled = false;
  controls.setLock(false);
  controls.release();
  document.body.className = `in-menu${touch ? ' touch' : ''}`;
  hideRole();
  $('#log').replaceChildren();
  $('#announce').classList.remove('on');
  $('#error').textContent = error;
  world.setSky('dusk'); world.setPicture(null);
  world.setNames([]);
  world.setLocked(false);
  doll ??= new Character(scene, face(look));
  doll.place([0, 0, 13, 0]);
}

const drawSkins = buildSkins(look, () => {
  if (shop.owns(look)) { saved = { ...look }; localStorage.setItem('the-mafia-skin', JSON.stringify(look)); }
  doll?.setLook(face(look));
});
setupPhoto({
  show: (pic) => doll?.setLook(pic ? { ...look, pic } : face(look)), // 고치는 동안 옆의 캐릭터에 바로 입혀 봄
  done: () => { drawSkins(); doll?.setLook(face(look)); },
});

function profile() {
  const user = account.user, name = user ? user.name : $('#name').value.trim();
  if (!name) { $('#error').textContent = 'Enter a nickname first.'; $('#name').focus(); return null; }
  if (!user) localStorage.setItem('the-mafia-name', name);
  $('#error').textContent = '';
  return { name, look: wear(), ticket: shop.ticket };
}
// 접속하는 동안 버튼을 잠그고, 실패하면 이유를 보여 줌
async function enter(go) {
  const p = profile();
  if (!p) return;
  const buttons = document.querySelectorAll('#join .btn');
  buttons.forEach((b) => { b.disabled = true; });
  document.body.classList.add('joining');
  try {
    const t = performance.now();
    try { await go(p); } catch (e) { // 바로 끊긴 접속은 잠깐 쉬고 한 번 더
      if (e.type !== 'net' || performance.now() - t > 4000) throw e;
      await new Promise((r) => setTimeout(r, 800));
      await go(p);
    }
  } catch (e) { if (e.type !== 'old') $('#error').textContent = e.message; }
  document.body.classList.remove('joining');
  buttons.forEach((b) => { b.disabled = false; });
}
// ── 로그인 ───────────────────────────────────────────
let guest = false, up = false; // up: 회원가입 화면인지
try { guest = sessionStorage.getItem('the-mafia-guest') === '1'; } catch { /* 저장이 막힌 브라우저 */ }
function drawAuth() {
  const user = account.user;
  $('#menu').dataset.view = user ? 'user' : guest ? 'guest' : 'auth';
  $('#who').textContent = user ? user.name : 'Guest';
  $('#to-auth').textContent = user ? 'Log out' : 'Log in';
  $('#tab-login').setAttribute('aria-pressed', !up); $('#tab-signup').setAttribute('aria-pressed', up);
  $('#pw2-row').hidden = !up; $('#pw').autocomplete = up ? 'new-password' : 'current-password';
  $('#auth-go').textContent = up ? 'Create account' : 'Log in';
  drawSkins();
}
// 코인과 산 캐릭터를 받아 옴. 그사이 게임에 들어갔으면 서버에도 알려 줌
async function openWallet() {
  await shop.refresh();
  drawSkins(); doll?.setLook(face(look));
  if (game && shop.ticket) net.send({ t: 'ticket', ticket: shop.ticket, look: wear() });
}
function setGuest(on) { guest = on; try { sessionStorage.setItem('the-mafia-guest', on ? '1' : '0'); } catch { /* 이번 화면에서만 기억 */ } drawAuth(); }
const tab = (v) => () => { sound.click(); up = v; $('#auth-msg').textContent = ''; drawAuth(); };
$('#tab-login').onclick = tab(false); $('#tab-signup').onclick = tab(true);
$('#guest').onclick = () => { sound.click(); setGuest(true); $('#name').focus(); };
$('#to-auth').onclick = () => { sound.click(); account.logout(); $('#error').textContent = ''; setGuest(false); };
$('#auth').onsubmit = async (e) => {
  e.preventDefault();
  const id = $('#uid').value.trim().toLowerCase(), pw = $('#pw').value, say = (t, wait) => { $('#auth-msg').textContent = t; $('#auth-msg').classList.toggle('wait', !!wait); };
  if (!ID.test(id)) return say('IDs are 2 to 16 letters, numbers or _.');
  if (pw.length < 4) return say('Passwords have at least 4 characters.');
  if (up && pw !== $('#pw2').value) return say('The two passwords are different.');
  const go = $('#auth-go');
  go.disabled = true; say('Connecting…', true);
  const slow = setTimeout(() => say('Waking up the login server. This can take up to a minute.', true), 3000);
  try {
    await account.enter(up ? 'signup' : 'login', id, pw);
    $('#pw').value = $('#pw2').value = ''; say('');
    openWallet();
  } catch (err) { say(err.message); }
  clearTimeout(slow);
  go.disabled = false;
  drawAuth();
};
drawAuth();
account.check().then(() => { drawAuth(); openWallet(); });

let invited = new URLSearchParams(location.search).get('room') ?? '';
if (!validRoom(invited)) invited = '';
$('#play').onclick = () => enter(async (p) => {
  if (invited && isPub(invited)) { // 공개 서버 초대 링크로 온 경우 그 서버부터
    const code = invited; invited = '';
    try { return await net.join(code, p); } catch (e) { if (e.type !== 'full') throw e; }
  }
  return net.auto(p);
});
$('#create').onclick = () => enter((p) => net.host(p));
$('#join').onsubmit = (e) => {
  e.preventDefault();
  const code = $('#code').value.trim();
  if (!/^\d{6}$/.test(code)) { $('#error').textContent = 'Enter the 6-digit game code.'; $('#code').focus(); return; }
  enter((p) => net.join(code, p));
};
$('#code').oninput = (e) => { e.target.value = e.target.value.replace(/\D/g, ''); };
$('#name').onkeydown = (e) => { // 이름 칸에서 Enter: 방 번호가 있으면 참가, 없으면 플레이
  if (e.key !== 'Enter' || e.isComposing) return;
  e.preventDefault();
  if ($('#code').value) $('#join').requestSubmit(); else $('#play').click();
};

// ── 캐릭터 ───────────────────────────────────────────
function makeChar(p) {
  const c = new Character(scene, p.look);
  c.id = p.id;
  c.tag = el('div', 'label');
  const box = el('div');
  c.nameTag = el('b', '', p.name);
  box.append(c.nameTag);
  c.tag.append(box);
  $('#labels').append(c.tag);
  return c;
}
function removeChar(c) { clearTimeout(c.bubbleTimer); c.tag.remove(); c.dispose(); }

function bubble(c, text) {
  c.bubble?.remove();
  c.bubble = el('p', '', text);
  c.tag.firstElementChild.prepend(c.bubble);
  clearTimeout(c.bubbleTimer);
  c.bubbleTimer = setTimeout(() => { c.bubble?.remove(); c.bubble = null; }, 3500 + text.length * 60);
}

// ── 서버 메시지 ───────────────────────────────────────
let lanBase = null;
net.on('wel', async (m) => {
  document.body.classList.remove('in-menu', 'offline');
  doll?.dispose(); doll = null;
  if (game) for (const c of game.chars.values()) removeChar(c);
  game = { me: m.id, code: m.code, state: null, at: 0, chars: new Map() };
  intro.stop();
  act.reset();
  controls.enabled = true;
  controls.teleport(m.pos);
  document.activeElement?.blur();
  $('#room-label').textContent = isPub(m.code) ? 'Public server' : 'Game code';
  $('#room-code').textContent = isPub(m.code) ? `Server ${m.code.slice(3)}` : m.code;
  history.replaceState(null, '', `${location.pathname}?room=${m.code}`);
  if (!lanBase) {
    lanBase = location.origin + location.pathname.replace(/\/(index\.html)?$/, '');
    if (['localhost', '127.0.0.1'].includes(location.hostname)) {
      try { lanBase = (await (await fetch('/api/address')).json())[0] ?? lanBase; } catch { /* 주소를 못 구하면 지금 주소를 그대로 씀 */ }
    }
  }
  $('#room-url').textContent = lanBase.replace(/^https?:\/\//, '');
  $('#room-url').href = `${lanBase}/?room=${m.code}`;
});

net.on('state', (s) => {
  if (!game) return;
  const before = game.state;
  game.state = s;
  game.at = performance.now();
  const me = s.players.find((p) => p.id === game.me);
  for (const p of s.players) {
    let c = game.chars.get(p.id);
    if (!c) {
      c = makeChar(p);
      c.fresh = true;
      if (p.id === game.me) c.place([controls.pos.x, controls.pos.y, controls.pos.z, controls.ry]);
      game.chars.set(p.id, c);
    }
  }
  for (const [id, c] of game.chars) if (!s.players.some((p) => p.id === id)) { removeChar(c); game.chars.delete(id); }
  if (s.phase === 'lobby' && before && before.phase !== 'lobby') act.reset();
  act.dress();
  world.setLocked(!!s.locked);
  world.setSky(s.sky);
  world.setPicture(s.players.map((p) => styleOf(p.look).sky).find(Boolean) ?? null); // c00lkidd가 방에 있으면 하늘이 바뀜
  world.setNames(s.players);
  render(s, game.me, vote);
  if (before && before.phase !== s.phase) {
    if (s.phase === 'reveal' || s.phase === 'lobby') $('#pay').replaceChildren();
    if (s.phase === 'night') sound.night();
    if (s.phase === 'day') sound.day();
    if (s.phase === 'vote') sound.vote();
    if (s.phase === 'end' || s.phase === 'lobby') controls.setLock(false); // 버튼을 눌러야 하는 화면
    if (s.phase !== 'reveal') { hideRole(); intro.stop(); }
    if (!s.chat) $('#msg').blur();
  }
});

// 움직인 사람들의 위치
net.on('s', ({ p }) => {
  if (!game) return;
  for (const [id, ...pos] of p) {
    if (id === game.me) continue;
    const c = game.chars.get(id);
    if (!c) continue;
    if (c.fresh) { c.place(pos); c.fresh = false; }
    c.push(pos);
  }
});
net.on('pic', async ({ data }) => { // 다른 사람이 You에 입힌 사진
  await addPic(data).catch(() => null);
  if (!game) return;
  act.dress(); if (game.state) render(game.state, game.me, vote);
});
net.on('tp', ({ pos }) => controls.teleport(pos));
net.on('chat', (m) => {
  if (!game) return;
  const p = game.state?.players.find((q) => q.id === m.id);
  addChat(m, p ? nameColor(p) : '#fff');
  const c = game.chars.get(m.id);
  if (c && !m.sys && !c.masked) bubble(c, m.text);
  if (!m.sys) sound.pop();
});
net.on('died', ({ id }) => { game?.chars.get(id)?.shatter(); sound.died(); });
net.on('me', (m) => act.onMe(m));
net.on('u', ({ u }) => act.onStat(u));
net.on('w', (w) => act.onWorld(w));
net.on('fx', (m) => act.fx(m));
net.on('dead', (m) => act.onDead(m));
net.on('revived', () => { act.deadInfo = null; act.hint('You came back'); });
net.on('bonus', ({ sec }) => act.hint(`A Civilian teammate died: +${sec}s`));
net.on('pay', (m) => { if (m.money !== null) { shop.money = m.money; drawSkins(); } showPay(m); });
net.on('cut', ({ sec }) => act.hint(`A machine was hacked: -${sec}s`));
net.on('announce', (m) => announce(m.title, m.sub));
const suit = (l, role) => (SKINS[l.skin].mine ? { ...l, role: uniform(role) } : l); // You는 역할이 정해지면 옷이 바뀜
net.on('role', (m) => {
  if (!game) return;
  const find = (id) => game.state?.players.find((p) => p.id === id);
  const mates = m.mates.map(([id, r]) => ({ name: find(id)?.name ?? '?', look: suit(find(id)?.look ?? look, r.toLowerCase()), role: r }));
  act.setRole(m); act.dress();
  setRole(m.role, mates.map((p) => `${p.name} (${p.role})`));
  if (m.quiet) return;
  controls.release();
  document.activeElement?.blur();
  intro.start({ ...m.role, key: m.key }, suit(find(game.me)?.look ?? look, m.key), mates);
});
net.on('error', (m) => { document.body.classList.remove('offline'); openMenu(m.text); });
net.on('offline', () => document.body.classList.add('offline'));
net.on('replaced', () => openMenu('You are playing in another window.'));

const NAME_COLORS = ['#ff8f8f', '#8fd0ff', '#97e6a1', '#ffd479', '#d3b0ff', '#ffa8d2', '#7ee0d6', '#ffbd8a'];
const nameColor = (p) => NAME_COLORS[p.seat % NAME_COLORS.length];

// ── 버튼 ─────────────────────────────────────────────
function vote(target) { sound.click(); net.send({ t: 'vote', target }); }
const press = (id, fn) => { $(id).onclick = (e) => { sound.click(); e.currentTarget.blur(); fn(e); }; };
press('#vote-skip', () => vote('skip'));
press('#start', () => net.send({ t: 'start' }));
press('#bot-plus', () => net.send({ t: 'bot', add: true }));
press('#bot-minus', () => net.send({ t: 'bot', add: false }));
press('#skip', () => net.send({ t: 'skip' }));
press('#stop', () => { if (confirm('Stop the game and send everyone back to the lobby?')) net.send({ t: 'stop' }); });
press('#leave', () => {
  if (game?.state?.phase !== 'lobby' && !confirm('A game is running. Leave anyway?')) return;
  net.leave();
  history.replaceState(null, '', location.pathname);
  $('#code').value = '';
  openMenu();
});
press('#role-open', showRole);
press('#role-close', hideRole);
press('#card', () => $('#role').classList.toggle('flip'));
const muteLabel = () => { $('#mute').textContent = sound.muted ? 'Sound off' : 'Sound on'; $('#mute').setAttribute('aria-pressed', sound.muted); };
press('#mute', () => { sound.toggle(); muteLabel(); });
muteLabel();
press('#copy', async () => {
  const url = $('#room-url').href;
  let ok = true;
  try { await navigator.clipboard.writeText(url); } catch { // http 주소에서는 클립보드 API를 쓸 수 없음
    const t = el('textarea'); t.value = url; document.body.append(t); t.select();
    ok = document.execCommand('copy'); t.remove();
  }
  $('#copy').textContent = ok ? 'Copied' : "Couldn't copy";
  setTimeout(() => { $('#copy').textContent = 'Copy invite link'; }, 1800);
});
document.querySelectorAll('#emotes [data-e]').forEach((b) => { b.onclick = () => { b.blur(); controls.play(Number(b.dataset.e)); }; });
$('#lock').onclick = () => { $('#lock').blur(); controls.setLock(!controls.lock); };
controls.onJump = sound.jump;
// 시프트락(Ctrl)을 누른 채 W를 누르면 창이 닫히므로 한 번 물어봄
addEventListener('beforeunload', (e) => { if (game && controls.ctrl) e.preventDefault(); });

$('#say').onsubmit = (e) => {
  e.preventDefault();
  const text = $('#msg').value.trim();
  $('#msg').value = '';
  if (text) net.send({ t: 'chat', text });
  $('#msg').blur();
};
$('#msg').onfocus = () => controls.release();
$('#msg').onkeydown = (e) => { if (e.key === 'Escape') e.target.blur(); };
addEventListener('keydown', (e) => {
  if (!game) return;
  if (e.key === 'Escape') hideRole();
  if ((e.key === 'Enter' || e.key === '/') && ['BODY', 'CANVAS'].includes(document.activeElement.tagName)) { e.preventDefault(); $('#msg').focus(); }
});

// 첫 화면에서 끌면 캐릭터가 돌아감
let dragX = null;
canvas.addEventListener('pointerdown', (e) => { if (doll) dragX = e.clientX; });
addEventListener('pointermove', (e) => { if (doll && dragX !== null) { spin += (e.clientX - dragX) * 0.012; dragX = e.clientX; } });
addEventListener('pointerup', () => { dragX = null; });

// ── 매 프레임 ─────────────────────────────────────────
const HAT_TOP = { none: 0, psycop: 0.2, fedora: 0.7, beanie: 0.7, chef: 1, straw: 0.5, brown: 0.2, sidecap: 0.4, scientist: 0.2, ninja: 0.3, tall: 0.2, mp: 0.45, ballcap: 0.4, fedorablack: 0.7, phantom: 0.2, tophat: 1.1, neon: 0.5, sushi: 0.2, scarecrow: 0.9, santa: 0.7, crimson: 0.3, crown: 0.6, ballcapred: 0.4, wolf: 0.6, plague: 0.7, alien: 0.9, bearskin: 1.2, jester: 0.6 }; // 모자 높이만큼 이름표를 올림
const v = new THREE.Vector3();
let last = performance.now(), sentAt = 0, sentKey = '', stepAt = 0, slow = 0, tick = 0;

function sendMove(now) {
  if (now - sentAt < 95) return; // 1초에 10번
  const p = controls.pos, r = (n) => Math.round(n * 100) / 100;
  const msg = [r(p.x), r(p.y), r(p.z), r(controls.ry), r(controls.speed), controls.flags, controls.emote], key = msg.join();
  if (key === sentKey && now - sentAt < 2000) return; // 가만히 있으면 덜 보냄
  sentAt = now; sentKey = key;
  net.send({ t: 's', d: msg });
}

function drawLabel(c) {
  const p = c.root.position, isMe = c.id === game.me;
  const top = p.y + (c.ghost ? 6.4 : 5.9) + HAT_TOP[c.style.hat] + c.lift;
  v.set(p.x, top, p.z);
  const far = v.distanceTo(camera.position);
  let show = c.root.visible && far < 75 && !(isMe && !c.bubble);
  if (show && !isMe) show = sweep(camera.position, { x: p.x, y: p.y + 4.6, z: p.z }) >= 1;
  v.project(camera);
  if (v.z > 1) show = false;
  c.tag.style.display = show ? '' : 'none';
  if (!show) return;
  const s = Math.min(1.15, Math.max(0.62, 24 / far));
  c.tag.style.transform = `translate(${((v.x + 1) / 2) * innerWidth}px, ${((1 - v.y) / 2) * innerHeight}px) scale(${s})`;
  c.tag.style.zIndex = Math.round(1000 - far * 5);
}

function frame(now) {
  requestAnimationFrame(frame);
  const raw = (now - last) / 1000, dt = Math.min(0.05, raw);
  last = now;

  // 60프레임이 안 나오는 기기에서는 해상도를 자동으로 낮춥니다. (숨겨진 탭처럼 아주 느린 프레임은 무시)
  if (raw < 0.2) slow = slow * 0.98 + (raw > 0.022 ? 1 : 0) * 0.02;
  if (slow > 0.7 && ratio > 0.75) { ratio = Math.max(0.75, ratio * 0.85); slow = 0; resize(); }
  if (tick++ % 2 === 0) renderer.shadowMap.needsUpdate = true;

  let focus;
  if (doll) {
    doll.root.rotation.y = -0.25 + spin;
    doll.animate(dt);
    const tall = camera.aspect < 1;
    camera.position.set(tall ? 0 : 2.5, tall ? 3.2 : 4.6, tall ? 27 : 24.5);
    camera.lookAt(tall ? 0 : 3.6, tall ? -1.6 : 3.4, 13);
    focus = doll.root.position;
  } else if (game) {
    act.update(dt, now);
    controls.update(dt);
    controls.updateCamera(dt);
    sendMove(now);
    for (const c of game.chars.values()) {
      if (c.id === game.me) {
        c.root.position.copy(controls.pos);
        c.root.rotation.y = controls.ry;
        c.speed = controls.speed; c.air = !controls.ground; c.vy = controls.vy; c.turn = controls.turn; c.emote = controls.emote;
        c.root.visible = controls.shown > 2.2 && !c.hidden;
        const foot = Math.floor(c.m.ph / Math.PI); // 발이 땅에 닿을 때마다 발소리
        if (foot !== stepAt) { stepAt = foot; if (controls.ground && controls.speed > 3) sound.step(); }
      } else { c.glide(dt); c.root.visible = !c.hidden; }
      c.animate(dt);
      c.updateDebris(Math.min(raw, 0.5));
    }
    camera.updateMatrixWorld();
    for (const c of game.chars.values()) drawLabel(c);
    for (const c of act.decoys) drawLabel(c);
    document.querySelectorAll('#emotes [data-e]').forEach((b) => b.classList.toggle('on', Number(b.dataset.e) === controls.emote));
    if (game.state) renderTimer(game.state, Math.max(0, game.state.left - (now - game.at)));
    $('#stamina').classList.toggle('on', controls.stamina < 99.5);
    $('#stamina').classList.toggle('tired', controls.tired);
    $('#stamina i').style.transform = `scaleX(${controls.stamina / 100})`;
    focus = controls.pos;
  } else focus = camera.position;
  world.update(Math.min(raw, 2), focus, camera); // 하늘은 실제 시간에 맞춤
  if (game) {
    controls.enabled = !intro.on;
    controls.needCursor(intro.on || document.body.classList.contains('voting') || $('#role').classList.contains('on'));
    document.body.classList.toggle('shiftlock', controls.locked);
    $('#lock').classList.toggle('on', controls.lock);
  }
  if (intro.on) intro.update(dt, camera.aspect);
  if (intro.on) renderer.render(intro.scene, intro.camera); else renderer.render(scene, camera);
}

// 초대 링크로 들어오면 코드가 미리 채워짐
if (invited && !isPub(invited)) $('#code').value = bare(invited);
openMenu();
setupTranslate();
if (net.session) net.resume(0).catch(() => net.save(null)); // 새로고침하면 하던 방으로
requestAnimationFrame(frame);

window.__game = { get game() { return game; }, controls, world, net, renderer, act, intro }; // 콘솔에서 상태 확인용
