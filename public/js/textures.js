// 마을에 쓰는 질감. 그림 파일 없이 화면을 켤 때 직접 그립니다. 밝기만 그리고 색은 블록 색을 곱합니다.
import * as THREE from 'three';

export function canvasTexture(size, draw) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

const R = Math.random, gray = (v) => { const n = Math.round(Math.max(0, Math.min(255, v))); return `rgb(${n},${n},${n})`; };
const fill = (g, s, v) => { g.fillStyle = gray(v); g.fillRect(0, 0, s, s); };
// 가장자리에서 끊겨 보이지 않게 반대쪽에도 똑같이 그림
const wrap = (s, x, y, r, f) => { for (const dx of [-s, 0, s]) for (const dy of [-s, 0, s]) if (x + dx > -r && x + dx < s + r && y + dy > -r && y + dy < s + r) f(x + dx, y + dy); };
function grain(g, s, amount) {
  const d = g.getImageData(0, 0, s, s), p = d.data;
  for (let i = 0; i < p.length; i += 4) { const n = (R() - 0.5) * amount; p[i] += n; p[i + 1] += n; p[i + 2] += n; }
  g.putImageData(d, 0, 0);
}
function stains(g, s, n, size, dark, light = 0) {
  for (let i = 0; i < n; i++) {
    const r = size * (0.5 + R()), v = R() < 0.5 ? `0,0,0,${dark}` : `255,255,255,${light}`, x0 = R() * s, y0 = R() * s;
    wrap(s, x0, y0, r, (x, y) => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(${v})`); q.addColorStop(1, `rgba(${v.replace(/[\d.]+$/, '0')})`); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); });
  }
}
// 줄마다 어긋나게 쌓은 블록 (벽돌, 돌벽, 널빤지 지붕)
function courses(g, s, rows, cols, gap, base, spread, round = 0) {
  const h = s / rows, w = s / cols;
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const px = x * w + (y % 2) * w * 0.5, v = base + (R() - 0.5) * spread;
    for (const o of [0, -s]) {
      g.fillStyle = gray(v); g.beginPath(); g.roundRect(px + o + gap / 2, y * h + gap / 2, w - gap, h - gap, round); g.fill();
      g.fillStyle = 'rgba(255,255,255,.14)'; g.fillRect(px + o + gap, y * h + gap / 2, w - gap * 2, 2);
      g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(px + o + gap, (y + 1) * h - gap / 2 - 3, w - gap * 2, 3);
    }
  }
}

export const TILE = { cobble: 9, paving: 7.5, grass: 22, plank: 4, brick: 5, stone: 7, shingle: 5, plaster: 12, water: 14, leaf: 4, facade: 14, plain: 1, glow: 1 };

export const textures = {
  cobble: () => canvasTexture(512, (g, s) => {
    fill(g, s, 92);
    const n = 9, c = s / n;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const px = (x + 0.5 + (y % 2) * 0.5 + (R() - 0.5) * 0.12) * c, py = (y + 0.5 + (R() - 0.5) * 0.1) * c, v = 190 + R() * 60, w = c * (0.42 + R() * 0.05), h = c * (0.4 + R() * 0.05);
      wrap(s, px, py, c, (a, b) => {
        g.fillStyle = gray(v * 0.72); g.beginPath(); g.roundRect(a - w, b - h, w * 2, h * 2, c * 0.26); g.fill();
        const q = g.createRadialGradient(a - w * 0.3, b - h * 0.4, 2, a, b, w * 1.25); q.addColorStop(0, gray(v * 1.05)); q.addColorStop(1, gray(v * 0.8));
        g.fillStyle = q; g.beginPath(); g.roundRect(a - w + 2, b - h + 1, w * 2 - 5, h * 2 - 6, c * 0.24); g.fill();
      });
    }
    stains(g, s, 10, 110, 0.16, 0.05); grain(g, s, 26);
  }),
  paving: () => canvasTexture(512, (g, s) => { fill(g, s, 128); courses(g, s, 4, 3, 7, 222, 34, 3); stains(g, s, 16, 90, 0.13, 0.06); grain(g, s, 20); }),
  stone: () => canvasTexture(512, (g, s) => { fill(g, s, 130); courses(g, s, 5, 3, 8, 218, 44, 6); stains(g, s, 14, 80, 0.16, 0.05); grain(g, s, 26); }),
  brick: () => canvasTexture(512, (g, s) => { fill(g, s, 150); courses(g, s, 12, 5, 6, 222, 62, 2); stains(g, s, 12, 110, 0.18, 0.05); grain(g, s, 26); }),
  shingle: () => canvasTexture(512, (g, s) => {
    fill(g, s, 90); courses(g, s, 8, 7, 4, 214, 62, 0);
    for (let y = 0; y < 8; y++) { const q = g.createLinearGradient(0, y * s / 8, 0, (y + 1) * s / 8); q.addColorStop(0, 'rgba(0,0,0,.34)'); q.addColorStop(0.4, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(0, y * s / 8, s, s / 8); }
    grain(g, s, 24);
  }),
  plaster: () => canvasTexture(512, (g, s) => { fill(g, s, 232); stains(g, s, 34, 90, 0.09, 0.12); grain(g, s, 18); }),
  grass: () => canvasTexture(512, (g, s) => {
    fill(g, s, 196); stains(g, s, 40, 90, 0.16, 0.1);
    for (let i = 0; i < 9000; i++) { const x = R() * s, y = R() * s; g.strokeStyle = `rgba(${R() < 0.5 ? '0,0,0' : '255,255,230'},${0.05 + R() * 0.16})`; g.lineWidth = 1 + R(); g.beginPath(); g.moveTo(x, y); g.lineTo(x + (R() - 0.5) * 6, y - 3 - R() * 8); g.stroke(); }
  }),
  plank: () => canvasTexture(256, (g, s) => {
    const n = 5, h = s / n;
    for (let y = 0; y < n; y++) {
      g.fillStyle = gray(200 + R() * 45); g.fillRect(0, y * h, s, h);
      for (let k = 0; k < 9; k++) { g.strokeStyle = `rgba(0,0,0,${0.05 + R() * 0.12})`; g.lineWidth = 1; const yy = y * h + R() * h; g.beginPath(); g.moveTo(0, yy); g.bezierCurveTo(s * 0.3, yy + R() * 5 - 2, s * 0.7, yy + R() * 5 - 2, s, yy); g.stroke(); }
      g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(0, y * h, s, 2.5); g.fillRect(((y * 0.37) % 1) * s, y * h, 2.5, h);
    }
    grain(g, s, 16);
  }),
  water: () => canvasTexture(256, (g, s) => {
    fill(g, s, 190);
    for (let i = 0; i < 70; i++) { const x0 = R() * s, y0 = R() * s, w = 14 + R() * 34; wrap(s, x0, y0, 60, (x, y) => { g.strokeStyle = 'rgba(255,255,255,.13)'; g.lineWidth = 2; g.beginPath(); g.ellipse(x, y, w, w * 0.22, 0, 0.2, 2.9); g.stroke(); }); }
    stains(g, s, 12, 60, 0.18, 0.1);
  }),
  leaf: () => canvasTexture(256, (g, s) => {
    fill(g, s, 150);
    for (let i = 0; i < 1300; i++) { const v = 120 + R() * 135, a = R() * 6.3, r = 4 + R() * 6; wrap(s, R() * s, R() * s, 12, (x, y) => { g.fillStyle = gray(v); g.beginPath(); g.ellipse(x, y, r, r * 0.5, a, 0, 7); g.fill(); }); }
  }),
  facade: () => canvasTexture(256, (g, s) => windows(g, s, false)),
};

// 멀리 있는 빌딩의 창문. lit이면 불 켜진 창문만 (밤에 위에 겹쳐 그림)
let lights = null;
function windows(g, s, lit) {
  const nx = 4, ny = 5, w = s / nx, h = s / ny;
  lights ??= Array.from({ length: nx * ny }, () => R() < 0.42);
  fill(g, s, lit ? 0 : 226);
  for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
    if (lit && !lights[y * nx + x]) continue;
    g.fillStyle = lit ? '#ffbf62' : gray(92); g.fillRect(x * w + w * 0.27, y * h + h * 0.2, w * 0.46, h * 0.6);
    if (!lit) { g.fillStyle = gray(246); g.fillRect(x * w + w * 0.2, y * h + h * 0.8, w * 0.6, h * 0.08); }
  }
}
export const litWindows = () => canvasTexture(256, (g, s) => windows(g, s, true));

// 가운데가 밝고 가장자리로 사라지는 동그란 빛
export const softDot = (stops, size = 128) => canvasTexture(size, (g, s) => {
  const q = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  for (const [at, color] of stops) q.addColorStop(at, color);
  g.fillStyle = q; g.fillRect(0, 0, s, s);
});
export const cloudPuff = () => canvasTexture(256, (g, s) => {
  for (let i = 0; i < 26; i++) {
    const a = R() * 6.3, d = Math.sqrt(R()), x = s / 2 + Math.cos(a) * d * s * 0.27, y = s * 0.55 + Math.sin(a) * d * s * 0.11, r = s * (0.09 + R() * 0.12), q = g.createRadialGradient(x, y, 0, x, y, r);
    q.addColorStop(0, 'rgba(255,255,255,.34)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, s, s);
  }
});
