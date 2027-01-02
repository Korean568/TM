// 화면 위의 2D UI. 게임 상태를 받아서 그리기만 하고, 누른 것은 콜백으로 알립니다.
import { SKINS, onSale, styleOf } from 'shared/avatar.js';
import { portrait } from './portrait.js';
import { sound } from './sound.js';
import { MONEY } from 'shared/money.js';
import { shop } from './shop.js';
import { lang } from './translate.js';

export const $ = (s) => document.querySelector(s);
const body = document.body.classList;

export function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

// 글이 바뀌었을 때만 고침. 매 프레임 다시 쓰면 구글 번역이 처음부터 다시 번역함
const texts = new WeakMap();
export function put(e, t) { if (texts.get(e) !== t) { texts.set(e, t); e.textContent = t; } }
// 자주 바뀌는 숫자는 따로 두고 번역하지 않음 (숫자가 바뀔 때마다 구글 번역에 요청이 가서 막힘)
const nums = new WeakMap(); // 상자 → 숫자 칸
export function putNum(e, t, num = '') {
  if (!t) { if (e.firstChild) e.replaceChildren(); return; }
  let [a, n] = nums.get(e) ?? [];
  if (n?.parentNode !== e) { a = el('span'); n = el('span'); n.translate = false; e.replaceChildren(a, ' ', n); nums.set(e, [a, n]); }
  put(a, t); put(n, String(num));
}

// ── 캐릭터 고르기 ──────────────────────────────────────
export function buildSkins(look, onChange) {
  const n = SKINS.length, name = $('#skin-name');
  const show = () => {
    const s = SKINS[look.skin], f = styleOf(look), need = shop.missing(look), deal = need?.s ?? s, ko = lang() === 'ko', label = el('span', '', ko ? s.ko : s.title ?? s.name); // 칸을 새로 만들어야 구글이 다시 번역함
    label.translate = !ko && !s.title; // 한국어 이름은 정해 둔 것을 쓰고, 사람 이름은 번역하지 않음
    name.replaceChildren(label);
    $('#fit-row').hidden = !s.fits.length;
    const wear = el('span', '', (ko && f.fitKo) || (f.fit ?? 'Original')); wear.translate = !f.fit || (!ko && !!f.fitKo); // 한국어 이름은 정해 둔 것, c00lkidd는 그대로
     $('#fit-name').replaceChildren(wear); $('#fit-name').classList.toggle('locked', !!need);
    $('#perk').hidden = !s.perk; $('#photo-open').hidden = !s.mine || !!need;
    const has = !need, money = shop.money, buy = $('#buy');
    $('#money').hidden = money === null; $('#money').textContent = `${money} ${MONEY.name}`;
    $('#skin-name').classList.toggle('locked', !has);
    buy.hidden = has;
    buy.disabled = money === null || money < deal.price || !onSale(deal);
    put($('#buy-text'), deal.only ? 'Not for sale' : !onSale(deal) ? 'Only sold in winter' : money === null ? 'Log in to buy' : f.fit && deal === s ? 'Buy the character first' : money < deal.price ? 'Price' : 'Buy'); // 스킨은 캐릭터가 있어야 삼
    $('#buy-price').textContent = deal.only ? '' : `${deal.price} ${MONEY.name}`;
  };
  const go = (d) => () => { look.skin = (look.skin + d + n) % n; delete look.fit; $('#error').textContent = ''; show(); sound.click(); onChange(); };
  $('#buy').onclick = async (e) => {
    const b = e.currentTarget, item = shop.missing(look);
    if (!item) return;
    b.disabled = true;
    $('#error').textContent = '';
    let why = "Can't reach the shop. Try again in a moment.";
    try { why = await shop.buy(item); } catch { /* 아래에서 알림 */ }
    show(); onChange();
    if (why) $('#error').textContent = why; else sound.click();
  };
  const dress = (d) => () => { const k = SKINS[look.skin].fits.length + 1, f = ((look.fit ?? 0) + d + k) % k; if (f) look.fit = f; else delete look.fit; $('#error').textContent = ''; show(); sound.click(); onChange(); };
  $('#fit-prev').onclick = dress(-1); $('#fit-next').onclick = dress(1);
  $('#skin-prev').onclick = go(-1); $('#skin-next').onclick = go(1);
  addEventListener('lang', show);
  show();
  return show;
}

// ── 한 판이 끝나고 받은 코인 ─────────────────────────────
const WHY = { win: 'Victory', lose: 'Defeat', join: 'Joined the game', kill: 'Kills and arrests', live: 'Survival time' };
export function showPay({ rows, total, money }) {
  const box = $('#pay'), num = (cls, t) => { const e = el('b', cls, t); e.translate = false; return e; };
  box.replaceChildren(...rows.map(([k, n, count]) => {
    const p = el('p'), more = k === 'kill' ? `×${count}` : k === 'live' ? `${Math.floor(count / 60)}:${String(count % 60).padStart(2, '0')}` : '';
    p.append(el('span', '', WHY[k]), num('more', more), num('', `+${n}`));
    return p;
  }));
  const sum = el('p', 'sum');
  sum.append(num('', MONEY.name), el('span'), num('', `+${total}`));
  const note = el('small');
  if (money === null) note.textContent = 'Log in to keep what you earn.';
  else note.append(el('span', '', 'Total'), ' ', num('', `${money} ${MONEY.name}`));
  box.append(sum, note);
}

// ── 채팅 ────────────────────────────────────────────
export function addChat({ sys, name, text, ghost, team }, color) {
  const log = $('#log'), p = el('p', sys ? 'sys' : ghost ? 'gh' : team ? 'maf' : '');
  if (!sys) {
    const b = el('b', '', `${ghost ? '[Ghost] ' : team ? '[Mafia] ' : ''}${name}: `);
    b.style.color = color; b.translate = false;
    p.append(b);
  }
  p.append(text);
  const stick = log.scrollHeight - log.scrollTop - log.clientHeight < 40;
  log.append(p);
  while (log.childElementCount > 120) log.firstElementChild.remove();
  if (stick) log.scrollTop = log.scrollHeight;
}

// ── 상태 반영 ────────────────────────────────────────
export function render(s, meId, onVote) {
  const me = s.players.find((p) => p.id === meId);
  const lobby = s.phase === 'lobby', isHost = s.host === meId;
  const canVote = s.voting && s.canVote, out = !!me && (!me.alive || me.escaped);
  body.toggle('lobby', lobby);
  body.toggle('playing', !lobby);
  body.toggle('host', isHost);
  body.toggle('voting', s.voting);
  body.toggle('ghost', out);
  if (lobby) { body.remove('has-role'); hideRole(); }

  const ghost = out, touch = body.contains('touch');
  put($('#ghost-note'), !me?.playing ? 'A game is running, so you can only watch.' : `${me.escaped ? 'You escaped!' : 'You died.'} ${touch ? 'You fly where you look.' : 'Fly up with Space and down with V.'}`);
  const muted = !s.chat;
  $('#msg').disabled = muted;
  $('#msg').placeholder = muted ? "You can't chat right now" : ghost ? 'Chat with ghosts' : body.contains('touch') ? 'Chat' : 'Press Enter to chat';

  // 참가자 목록
  $('#players').replaceChildren(...s.players.map((p) => {
    const li = el('li', `${p.id === meId ? 'me' : ''}${p.alive ? '' : ' out'}${p.team === 'Mafia' ? ' maf' : ''}`), img = el('img');
    img.src = portrait(p.look); img.alt = '';
    const tag = !p.online ? ['Offline'] : !p.playing ? ['Watching'] : p.role ? [p.role] : p.escaped ? ['Escaped'] : p.jailed ? ['Jailed', 'j'] : !p.alive ? ['Out'] : p.id === s.host ? ['Host', 'h'] : p.bot ? ['Bot'] : [''];
    li.append(img, el('span', 'n', p.name), el('small', tag[1] ?? '', tag[0]));
    return li;
  }));

  // 대기실
  const need = s.min - s.players.length;
  $('#start').disabled = need > 0;
  put($('#start'), need > 0 ? `Need ${need} more players` : `Start game (${s.players.length})`);
  $('#bot-plus').disabled = s.players.length >= s.max;
  $('#bot-minus').disabled = !s.players.some((p) => p.bot);
  put($('#lobby-note'), isHost ? '' : 'Waiting for the host to start');

  // 투표
  if (s.voting) {
    const list = s.ballot.map((id) => s.players.find((p) => p.id === id)).filter(Boolean), count = {};
    if (!s.secret) for (const t of Object.values(s.votes)) count[t] = (count[t] ?? 0) + 1; // 마피아끼리만 표가 보임
    put($('#vote-title'), !s.secret ? 'Who should die?' : list.some((p) => p.jailed) ? 'Choose from the arrested' : 'Who do you suspect?');
    const mine = s.votes[meId];
    put($('#vote-count'), `${s.voted} / ${s.voters} voted`);
    // 누르는 도중에 버튼이 바뀌지 않도록 있는 버튼은 다시 씁니다.
    const box = $('#ballots'), old = new Map([...box.children].map((b) => [b.dataset.id, b]));
    for (const p of list) {
      let b = old.get(p.id);
      if (!b) {
        b = el('button');
        b.type = 'button'; b.dataset.id = p.id;
        const img = el('img'); img.src = portrait(p.look); img.alt = '';
        b.append(img, el('span', 'n', p.name), el('span', 'c'));
        b.onclick = () => onVote(p.id);
        box.append(b);
      }
      old.delete(p.id);
      b.disabled = !canVote;
      b.classList.toggle('mine', mine === p.id);
      const c = b.querySelector('.c');
      put(c, count[p.id] ?? ''); c.hidden = !count[p.id];
    }
    old.forEach((b) => b.remove());
    const skip = $('#vote-skip');
    skip.disabled = !canVote;
    put(skip, count.skip ? `Skip ${count.skip}` : 'Skip');
    skip.classList.toggle('mine', mine === 'skip');
  } else $('#ballots').replaceChildren();
}

let lastTick = -1;
export function renderTimer(s, left) {
  const box = $('#phase');
  put(box.children[0], ['day', 'night'].includes(s.phase) ? `${s.label} ${s.day}` : s.label);
  if (s.phase === 'lobby') {
    put(box.children[1], `${s.players.length}/${s.max}`);
    box.children[2].style.transform = 'scaleX(0)';
    box.classList.remove('hurry');
    return;
  }
  const sec = Math.ceil(left / 1000);
  put(box.children[1], `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`);
  box.children[2].style.transform = `scaleX(${Math.min(1, left / s.total)})`;
  const hurry = sec <= 5 && s.total > 9000;
  box.classList.toggle('hurry', hurry);
  if (hurry && sec !== lastTick && sec > 0) sound.tick();
  lastTick = sec;
}

let announceTimer;
export function announce(title, sub) {
  const a = $('#announce');
  put(a.children[0], title); put(a.children[1], sub);
  a.classList.add('on');
  clearTimeout(announceTimer);
  announceTimer = setTimeout(() => a.classList.remove('on'), 3400);
}

// ── 역할 카드 ────────────────────────────────────────
export function setRole(role, mates = []) {
  body.add('has-role');
  $('#role-team').textContent = role.team ? `${role.team} team` : '';
  $('#role-name').textContent = role.name;
  $('#role-desc').textContent = role.desc + (mates.length ? ` Teammates: ${mates.join(', ')}` : '');
  $('#card').style.setProperty('--role', role.color);
}
export function showRole() { $('#role').classList.remove('flip'); $('#role').classList.add('on'); }
export function hideRole() { $('#role').classList.remove('on', 'flip'); }
