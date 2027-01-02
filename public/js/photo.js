// You: 로블록스 아바타 사진이나 마인크래프트 스킨 파일을 캐릭터의 몸에 입힐 그림 한 장(256×256)으로 바꿈
import { PIC_MAX, SKINS } from 'shared/avatar.js';
import { CELLS, addPic } from './faces.js';
import { shop } from './shop.js';
import { sound } from './sound.js';
import { portrait } from './portrait.js';

const YOU = SKINS.findIndex((s) => s.mine);
const $ = (s) => document.querySelector(s);
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: true })]; };

// ── 마인크래프트 스킨 ──────────────────────────────────────
// 네모 펼친 그림에서 몸의 한 부분이 시작하는 자리 [x, y, 가로, 세로, 두께], over: 겉옷 층
const parts = (arm) => ({
  head: { at: [0, 0, 8, 8, 8], over: [32, 0] }, torso: { at: [16, 16, 8, 12, 4], over: [16, 32] },
  armR: { at: [40, 16, arm, 12, 4], over: [40, 32] }, armL: { at: [32, 48, arm, 12, 4], over: [48, 48] },
  legR: { at: [0, 16, 4, 12, 4], over: [0, 32] }, legL: { at: [16, 48, 4, 12, 4], over: [0, 48] },
});
const faceOf = ([x, y, w, h, d], side) => ({ front: [x + d, y + d, w, h], back: [x + d * 2 + w, y + d, w, h], right: [x, y + d, d, h], left: [x + d + w, y + d, d, h], top: [x + d, y, w, d] })[side];

function skinFile(img) {
  const { width: w, height: h } = img;
  if (w % 64 || (h !== w && h * 2 !== w) || w > 1024) return null;
  const k = w / 64, [c, g] = canvas(w, h);
  g.drawImage(img, 0, 0);
  const alpha = (x, y) => g.getImageData(Math.floor((x + 0.5) * k), Math.floor((y + 0.5) * k), 1, 1).data[3];
  if (w !== 64 && (alpha(2, 2) || alpha(60, 2) || alpha(60, 18))) return null; // 쓰지 않는 자리가 비어 있어야 스킨 파일
  const old = h !== w, slim = !old && !alpha(54, 24), list = parts(slim ? 3 : 4), [out, o] = canvas(256, 256);
  o.imageSmoothingEnabled = false;
  for (const [name, sides] of Object.entries(CELLS)) for (const [side, [dx, dy, dw, dh]] of Object.entries(sides)) {
    const twin = old && name.endsWith('L'), { at, over } = list[twin ? name.replace('L', 'R') : name], from = twin ? { left: 'right', right: 'left' }[side] ?? side : side; // 옛날 스킨은 왼쪽이 오른쪽을 뒤집은 것
    for (const box of old && name !== 'head' ? [at] : [at, [...over, ...at.slice(2)]]) {
      const [x, y, sw, sh] = faceOf(box, from);
      o.save();
      if (twin) { o.translate(dx * 2 + dw, 0); o.scale(-1, 1); }
      o.drawImage(c, x * k, y * k, sw * k, sh * k, dx, dy, dw, dh);
      o.restore();
    }
  }
  return out;
}

// ── 사진 ─────────────────────────────────────────────
// 배경을 지움: 이미 투명한 그림은 그대로, 아니면 가장자리와 이어진 비슷한 색을 지움
function cut(img) {
  const s = Math.min(1, 420 / Math.max(img.width, img.height)), w = Math.max(1, Math.round(img.width * s)), h = Math.max(1, Math.round(img.height * s)), [c, g] = canvas(w, h);
  g.drawImage(img, 0, 0, w, h);
  const im = g.getImageData(0, 0, w, h), d = im.data;
  let clear = 0;
  for (let i = 3; i < d.length; i += 4) if (d[i] < 40) clear++;
  if (clear < w * h * 0.05) {
    const seen = new Uint8Array(w * h), stack = [];
    for (let x = 0; x < w; x++) stack.push(x, x + (h - 1) * w);
    for (let y = 0; y < h; y++) stack.push(y * w, y * w + w - 1);
    for (const p of stack) seen[p] = 1;
    while (stack.length) {
      const p = stack.pop(), x = p % w, i = p * 4;
      d[i + 3] = 0; clear++;
      for (const q of [x ? p - 1 : -1, x < w - 1 ? p + 1 : -1, p - w, p + w]) {
        if (q < 0 || q >= w * h || seen[q]) continue;
        if (Math.abs(d[i] - d[q * 4]) + Math.abs(d[i + 1] - d[q * 4 + 1]) + Math.abs(d[i + 2] - d[q * 4 + 2]) < 26) { seen[q] = 1; stack.push(q); }
      }
    }
    if (clear > w * h * 0.93) { g.drawImage(img, 0, 0, w, h); return { c, box: [0, 0, w, h] }; } // 거의 다 지워지면 배경을 못 나눈 것
    g.putImageData(im, 0, 0);
  }
  // 남은 그림의 테두리. 떨어진 점 몇 개는 세지 않음
  const cols = new Uint32Array(w), rows = new Uint32Array(h);
  for (let p = 0; p < w * h; p++) if (d[p * 4 + 3] >= 40) { cols[p % w]++; rows[Math.floor(p / w)]++; }
  const x0 = cols.findIndex((n) => n > h * 0.02), x1 = w - 1 - [...cols].reverse().findIndex((n) => n > h * 0.02), y0 = rows.findIndex((n) => n > w * 0.02), y1 = h - 1 - [...rows].reverse().findIndex((n) => n > w * 0.02);
  return { c, box: x1 > x0 && y1 > y0 ? [x0, y0, x1 - x0 + 1, y1 - y0 + 1] : [0, 0, w, h] };
}

// 몸의 앞모습에서 각 부분의 자리 (가로, 세로를 1로 봤을 때)
const BODY = { head: [0.345, 0, 0.31, 0.23], torso: [0.25, 0.23, 0.5, 0.385], armR: [0, 0.23, 0.25, 0.385], armL: [0.75, 0.23, 0.25, 0.385], legR: [0.25, 0.615, 0.25, 0.385], legL: [0.5, 0.615, 0.25, 0.385] };
// 빈 곳(투명)을 뺀 평균 색
function mean(g, x, y, w, h) {
  const d = g.getImageData(x, y, w, h).data, s = [0, 0, 0]; let n = 0;
  for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 128) { s[0] += d[i]; s[1] += d[i + 1]; s[2] += d[i + 2]; n++; }
  return n > (w * h) / 50 ? `rgb(${s.map((v) => Math.round(v / n)).join()})` : null;
}
function dressUp(src, [bx, by, bw, bh]) {
  const [out, o] = canvas(256, 256), spare = {};
  for (const [name, [fx, fy, fw, fh]] of Object.entries(BODY)) {
    const C = CELLS[name], [x, y, w, h] = C.front, [t, g] = canvas(w, h);
    g.drawImage(src, bx + fx * bw, by + fy * bh, fw * bw, fh * bh, 0, 0, w, h);
    const color = (spare[name] = mean(g, 0, 0, w, h) ?? spare.torso ?? spare.head ?? '#8d97a5');
    const top = (name === 'head' && mean(g, 0, 0, w, h / 4)) || color;
    g.globalCompositeOperation = 'destination-over'; g.fillStyle = color; g.fillRect(0, 0, w, h); // 빈 곳은 그 부분의 색으로
    o.drawImage(t, x, y);
    for (const [side, [sx, sy, sw, sh]] of Object.entries(C)) {
      if (side === 'front') continue;
      if (side === 'top' || (side === 'back' && name === 'head')) { o.fillStyle = top; o.fillRect(sx, sy, sw, sh); continue; } // 뒷머리는 머리카락 색
      const edge = { left: w - 3, right: 1 }[side];
      if (side === 'back') { const [r, q] = canvas(1, h); q.drawImage(t, 0, 0, w, h, 0, 0, 1, h); o.drawImage(r, 0, 0, 1, h, sx, sy, sw, sh); } else o.drawImage(t, edge, 0, 2, h, sx, sy, sw, sh); // 옆은 가장자리 색이 이어짐
    }
  }
  return out;
}

const pack = (c) => { for (let q = 0.92; q > 0.3; q -= 0.08) { const s = c.toDataURL('image/jpeg', q); if (s.length < PIC_MAX * 0.75) return s; } return null; };

// ── 창 ──────────────────────────────────────────────
// show(이름표): 캐릭터에 입혀 봄 (없으면 원래대로), done(): 저장이 끝남
export function setupPhoto({ show, done }) {
  const box = $('#photo'), view = $('#photo-view'), g = view.getContext('2d'), W = $('#photo-w'), H = $('#photo-h'), say = (t) => { $('#photo-msg').textContent = t; };
  let src = null, frame = null, data = null, turn = 0;
  const open = (on) => {
    document.body.classList.toggle('photo', on); box.hidden = !on;
    src = frame = data = null; say(''); $('#photo-file').value = ''; $('#photo-edit').hidden = true; $('#photo-save').disabled = true; $('#photo-drop').hidden = !shop.pic;
    if (!on) show(null);
  };
  async function use(c) {
    const my = ++turn;
    data = pack(c);
    const key = data && await addPic(data).catch(() => null);
    if (my !== turn) return;
    $('#photo-save').disabled = !key;
    if (key) { show(key); $('#photo-try').src = portrait({ skin: YOU, pic: key }, true); } else say("This picture can't be used. Try another one.");
  }
  function draw() {
    const s = Math.min(view.width / src.width, view.height / src.height), ox = (view.width - src.width * s) / 2, oy = (view.height - src.height * s) / 2;
    g.clearRect(0, 0, view.width, view.height); g.drawImage(src, ox, oy, src.width * s, src.height * s);
    const [x, y, w, h] = frame;
    for (const [color, line] of [['#17181d', 4], ['#ffd43b', 2]]) { g.strokeStyle = color; g.lineWidth = line; for (const [fx, fy, fw, fh] of Object.values(BODY)) g.strokeRect(ox + (x + fx * w) * s, oy + (y + fy * h) * s, fw * w * s, fh * h * s); }
    return s;
  }
  let wait;
  const change = () => { draw(); clearTimeout(wait); wait = setTimeout(() => src && use(dressUp(src, frame)), 120); };
  $('#photo-open').onclick = () => { sound.click(); open(true); };
  $('#photo-close').onclick = () => { sound.click(); open(false); };
  $('#photo-file').onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    say(''); $('#photo-save').disabled = true; src = null; $('#photo-edit').hidden = true;
    let img;
    try { img = await createImageBitmap(file); } catch { return say("This file isn't a picture. Choose a PNG or JPG."); }
    const skin = skinFile(img);
    if (skin) return use(skin);
    const { c, box: b } = cut(img);
    src = c; frame = b; W.value = (b[2] / c.width) * 100; H.value = (b[3] / c.height) * 100;
    $('#photo-edit').hidden = false;
    draw(); use(dressUp(src, frame));
  };
  const size = () => { // 가운데를 그대로 두고 크기만 바꿈
    const w = (W.value / 100) * src.width, h = (H.value / 100) * src.height;
    frame = [frame[0] + (frame[2] - w) / 2, frame[1] + (frame[3] - h) / 2, w, h]; change();
  };
  W.oninput = H.oninput = size;
  let drag = null;
  view.onpointerdown = (e) => { if (!src) return; view.setPointerCapture(e.pointerId); drag = [e.clientX, e.clientY, frame[0], frame[1]]; };
  view.onpointermove = (e) => {
    if (!drag || !src) return;
    const s = Math.min(view.width / src.width, view.height / src.height) * (view.clientWidth / view.width), hold = (v, size, all) => Math.min(all - size * 0.3, Math.max(-size * 0.7, v));
    frame[0] = hold(drag[2] + (e.clientX - drag[0]) / s, frame[2], src.width); frame[1] = hold(drag[3] + (e.clientY - drag[1]) / s, frame[3], src.height); change();
  };
  view.onpointerup = view.onpointercancel = () => { drag = null; };
  const send = async (b, pic) => {
    sound.click(); b.disabled = true; say('');
    const ok = await shop.setPic(pic).catch(() => null);
    b.disabled = false;
    if (!ok) return say(ok === null ? "Can't reach the server. Try again in a moment." : "The picture wasn't saved. Log in again and retry.");
    open(false); done();
  };
  $('#photo-save').onclick = (e) => data && send(e.currentTarget, data);
  $('#photo-drop').onclick = (e) => send(e.currentTarget, '');
}
