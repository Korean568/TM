// 화면 위의 2D UI. 게임 상태를 받아서 그리기만 하고, 누른 것은 콜백으로 알립니다.
import { LOOK } from 'shared/avatar.js';
import { portrait } from './portrait.js';
import { sound } from './sound.js';

export const $ = (s) => document.querySelector(s);
const body = document.body.classList;

export function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

// ── 꾸미기 ──────────────────────────────────────────
export function buildDress(look, onChange) {
  const root = $('#dress');
  const redraw = [];
  const set = (k, v) => { look[k] = v; redraw.forEach((f) => f()); sound.click(); onChange(); };
  for (const [k, label] of [['skin', '피부'], ['shirt', '상의'], ['pants', '하의']]) {
    const row = el('div', 'dress-row'), sw = el('div', 'swatches');
    row.append(el('span', '', label), sw);
    LOOK[k].forEach((c, i) => {
      const b = el('button');
      b.type = 'button';
      b.style.background = c;
      b.setAttribute('aria-label', `${label} ${i + 1}번 색`);
      b.onclick = () => set(k, i);
      redraw.push(() => b.setAttribute('aria-pressed', look[k] === i));
      sw.append(b);
    });
    root.append(row);
  }
  const pair = el('div', 'dress-pair');
  for (const [k, label] of [['hat', '모자'], ['face', '표정']]) {
    const row = el('div', 'dress-row'), box = el('div', 'cycle'), name = el('span'), n = LOOK[k].length;
    const arrow = (txt, d, aria) => {
      const b = el('button', '', txt);
      b.type = 'button';
      b.setAttribute('aria-label', `${label} ${aria}`);
      b.onclick = () => set(k, (look[k] + d + n) % n);
      return b;
    };
    box.append(arrow('‹', -1, '이전'), name, arrow('›', 1, '다음'));
    redraw.push(() => { name.textContent = LOOK[k][look[k]]; });
    row.append(el('span', '', label), box);
    pair.append(row);
  }
  root.append(pair);
  redraw.forEach((f) => f());
}

// ── 채팅 ────────────────────────────────────────────
export function addChat({ sys, name, text, ghost, team }, color) {
  const log = $('#log'), p = el('p', sys ? 'sys' : ghost ? 'gh' : team ? 'maf' : '');
  if (!sys) {
    const b = el('b', '', `${ghost ? '[유령] ' : team ? '[마피아] ' : ''}${name}: `);
    b.style.color = color;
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
  $('#ghost-note').textContent = !me?.playing ? '게임이 진행 중이라 구경만 할 수 있어요.' : `${me.escaped ? '탈출했습니다!' : '죽었습니다.'} ${touch ? '보는 쪽으로 날 수 있어요.' : 'Space로 올라가고 V로 내려가요.'}`;
  const muted = !s.chat;
  $('#msg').disabled = muted;
  $('#msg').placeholder = muted ? '지금은 채팅할 수 없어요' : ghost ? '유령끼리 채팅' : body.contains('touch') ? '채팅하기' : 'Enter 키를 눌러 채팅';

  // 참가자 목록
  $('#players').replaceChildren(...s.players.map((p) => {
    const li = el('li', `${p.id === meId ? 'me' : ''}${p.alive ? '' : ' out'}${p.team === '마피아' ? ' maf' : ''}`), img = el('img');
    img.src = portrait(p.look); img.alt = '';
    const tag = !p.online ? ['끊김'] : !p.playing ? ['관전'] : p.role ? [p.role] : p.escaped ? ['탈출'] : p.jailed ? ['체포', 'j'] : !p.alive ? ['탈락'] : p.id === s.host ? ['방장', 'h'] : p.bot ? ['봇'] : [''];
    li.append(img, el('span', 'n', p.name), el('small', tag[1] ?? '', tag[0]));
    return li;
  }));

  // 대기실
  const need = s.min - s.players.length;
  $('#start').disabled = need > 0;
  $('#start').textContent = need > 0 ? `${need}명 더 필요해요` : `${s.players.length}명으로 시작`;
  $('#bot-plus').disabled = s.players.length >= s.max;
  $('#bot-minus').disabled = !s.players.some((p) => p.bot);
  $('#lobby-note').textContent = isHost ? '' : '방장이 시작하기를 기다리는 중이에요';

  // 투표
  if (s.voting) {
    const list = s.ballot.map((id) => s.players.find((p) => p.id === id)).filter(Boolean), count = {};
    if (!s.secret) for (const t of Object.values(s.votes)) count[t] = (count[t] ?? 0) + 1; // 마피아끼리만 표가 보임
    $('#vote-title').textContent = !s.secret ? '누구를 죽일까요?' : list.some((p) => p.jailed) ? '체포된 사람 중에서 고르세요' : '누구를 지목할까요?';
    const mine = s.votes[meId];
    $('#vote-count').textContent = `${s.voted} / ${s.voters}명 투표`;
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
      c.textContent = count[p.id] ?? ''; c.hidden = !count[p.id];
    }
    old.forEach((b) => b.remove());
    const skip = $('#vote-skip');
    skip.disabled = !canVote;
    skip.textContent = count.skip ? `기권 ${count.skip}` : '기권';
    skip.classList.toggle('mine', mine === 'skip');
  } else $('#ballots').replaceChildren();
}

let lastTick = -1;
export function renderTimer(s, left) {
  const box = $('#phase');
  box.children[0].textContent = s.label;
  if (s.phase === 'lobby') {
    box.children[1].textContent = `${s.players.length}/${s.max}`;
    box.children[2].style.transform = 'scaleX(0)';
    box.classList.remove('hurry');
    return;
  }
  const sec = Math.ceil(left / 1000);
  box.children[1].textContent = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
  box.children[2].style.transform = `scaleX(${Math.min(1, left / s.total)})`;
  const hurry = sec <= 5 && s.total > 9000;
  box.classList.toggle('hurry', hurry);
  if (hurry && sec !== lastTick && sec > 0) sound.tick();
  lastTick = sec;
}

let announceTimer;
export function announce(title, sub) {
  const a = $('#announce');
  a.children[0].textContent = title; a.children[1].textContent = sub;
  a.classList.add('on');
  clearTimeout(announceTimer);
  announceTimer = setTimeout(() => a.classList.remove('on'), 3400);
}

// ── 역할 카드 ────────────────────────────────────────
export function setRole(role, mates = []) {
  body.add('has-role');
  $('#role-team').textContent = role.team && role.team !== '미정' ? `${role.team} 팀` : '';
  $('#role-name').textContent = role.name;
  $('#role-desc').textContent = role.desc + (mates.length ? ` 같은 팀: ${mates.join(', ')}` : '');
  $('#card').style.setProperty('--role', role.color);
}
export function showRole() { $('#role').classList.remove('flip'); $('#role').classList.add('on'); }
export function hideRole() { $('#role').classList.remove('on', 'flip'); }
