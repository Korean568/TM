// 효과음은 파일 없이 그 자리에서 합성합니다. 역할이 공개될 때만 녹음 파일(public/sound) 두 개를 동시에 틀고, Kid가 빠르게 돌진할 때도 녹음한 목소리가 나옵니다.
let ctx = null, out = null;
let gain = 1; // 멀리서 난 소리는 작게
let voices = []; // 녹음 파일
let kid = null; // Kid의 돌진 목소리
let muted = localStorage.getItem('the-mafia-mute') === '1';

for (const ev of ['pointerdown', 'keydown']) {
  addEventListener(ev, () => {
    if (!ctx) {
      ctx = new AudioContext();
      out = ctx.createGain();
      out.gain.value = muted ? 0 : 0.5;
      out.connect(ctx.destination);
      Promise.all(['reveal-2', 'reveal-3'].map((f) => fetch(new URL(`../sound/${f}.mp3`, import.meta.url)).then((r) => r.arrayBuffer()).then((b) => ctx.decodeAudioData(b)))).then((v) => { voices = v; }, () => {});
      fetch(new URL('../sound/kid-dash.mp3', import.meta.url)).then((r) => r.arrayBuffer()).then((b) => ctx.decodeAudioData(b)).then((b) => { kid = b; }, () => {});
    }
    if (ctx.state === 'suspended') ctx.resume();
  }, { capture: true });
}

function tone(freq, to, dur, { type = 'square', vol = 0.15, at = 0 } = {}) {
  if (!ctx) return;
  const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
  g.gain.setValueAtTime(vol * gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(out);
  o.start(t); o.stop(t + dur);
}

function noise(dur, vol, freq, at = 0) {
  if (!ctx) return;
  const n = Math.floor(ctx.sampleRate * dur), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2;
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = b; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 0.7; g.gain.value = vol * gain;
  s.connect(f).connect(g).connect(out);
  s.start(ctx.currentTime + at);
}

export const sound = {
  at(vol, f) { gain = vol; f(); gain = 1; },
  swing: () => noise(0.18, 0.5, 1800),
  punch: () => { noise(0.1, 0.5, 500); tone(180, 60, 0.1, { type: 'triangle', vol: 0.25 }); },
  hit: () => { noise(0.14, 0.8, 700); tone(220, 60, 0.18, { type: 'sawtooth', vol: 0.18 }); },
  shot: () => { noise(0.35, 1.6, 900); tone(320, 40, 0.22, { type: 'sawtooth', vol: 0.3 }); },
  block: () => { tone(1400, 900, 0.16, { vol: 0.12 }); noise(0.08, 0.6, 3000); },
  dash: () => noise(0.35, 0.7, 1100),
  poof: () => noise(0.3, 0.4, 600),
  gulp: () => { tone(210, 90, 0.13, { type: 'sine', vol: 0.5 }); noise(0.06, 0.5, 420, 0.05); }, // 꿀꺽
  fizz: () => { noise(0.3, 0.45, 3200); tone(260, 520, 0.12, { type: 'sine', vol: 0.15 }); },
  draw: () => { noise(0.32, 0.5, 5200); tone(1700, 3100, 0.3, { type: 'sine', vol: 0.09 }); }, // 칼을 뽑음
  slice: () => { noise(0.13, 0.9, 4200); tone(2600, 900, 0.12, { type: 'triangle', vol: 0.12 }); },
  bonk: () => { tone(540, 500, 0.5, { type: 'triangle', vol: 0.4 }); tone(1370, 1330, 0.35, { type: 'sine', vol: 0.2 }); noise(0.07, 1, 1500); }, // 프라이팬
  clang: () => { tone(2150, 2100, 0.55, { type: 'sine', vol: 0.3 }); tone(3420, 3380, 0.35, { type: 'sine', vol: 0.14 }); noise(0.06, 1.2, 2400); }, // 철 배트에 맞는 소리
  fire: () => { noise(0.9, 0.75, 700); noise(0.5, 0.5, 1900, 0.12); [0.2, 0.42, 0.6].forEach((at) => noise(0.03, 0.7, 3200, at)); },
  coin: () => { tone(1900, 2600, 0.12, { type: 'sine', vol: 0.14 }); },
  spray: () => noise(0.4, 0.55, 5600),
  salt: () => [0, 0.06, 0.12].forEach((at) => noise(0.04, 0.35, 6500, at)),
  snow: () => { noise(0.16, 0.8, 1300); tone(160, 70, 0.1, { type: 'triangle', vol: 0.2 }); },
  ice: () => { [1900, 2500, 3100].forEach((f, i) => tone(f, f * 1.05, 0.1, { type: 'sine', vol: 0.09, at: i * 0.05 })); noise(0.25, 0.3, 4800); },
  knock: () => { tone(900, 700, 0.07, { type: 'triangle', vol: 0.35 }); noise(0.03, 0.5, 2000); },
  shatter: () => { noise(0.5, 1.3, 4200); [2900, 2300, 3500, 1800].forEach((f, i) => tone(f, f * 0.8, 0.16, { type: 'sine', vol: 0.12, at: i * 0.045 })); },
  press: () => { noise(0.06, 1, 1500); tone(240, 90, 0.16, { type: 'square', vol: 0.16 }); tone(880, 440, 0.3, { type: 'sine', vol: 0.14, at: 0.05 }); }, // 버튼을 주먹으로 누름
  gasp: () => { noise(0.16, 0.4, 950); tone(330, 210, 0.16, { type: 'sawtooth', vol: 0.05 }); }, // 목이 막힘
  dance: () => [523, 0, 659, 523, 784, 0, 659, 0, 587, 0, 698, 587, 880, 784, 698, 587].forEach((f, i) => { const at = i * 0.25; if (f) tone(f, f, 0.14, { type: 'square', vol: 0.07, at }); noise(0.05, i % 2 ? 0.3 : 0.6, i % 2 ? 5200 : 240, at); }), // 춤출 때 나오는 짧은 곡 (직접 만든 가락)
  clap: () => { noise(0.05, 1, 1900); noise(0.09, 0.4, 900, 0.01); },
  kick: () => { tone(150, 42, 0.2, { type: 'sine', vol: 0.5 }); noise(0.04, 0.4, 5200, 0.25); },
  bass: () => { tone(120, 26, 0.95, { type: 'sine', vol: 0.75 }); tone(62, 30, 0.8, { type: 'sawtooth', vol: 0.2 }); noise(0.5, 1, 320); },
  caw: () => [0, 0.26, 0.5].forEach((at) => { tone(760, 480, 0.18, { type: 'sawtooth', vol: 0.09, at }); noise(0.16, 0.3, 1500, at); }), // 까마귀
  flap: () => [0, 0.11, 0.22, 0.33].forEach((at) => noise(0.07, 0.4, 800, at)),
  hoho: () => [0, 0.24, 0.48].forEach((at, i) => { tone(185 - i * 12, 120, 0.19, { type: 'sawtooth', vol: 0.12, at }); tone(370 - i * 24, 250, 0.16, { type: 'sine', vol: 0.16, at }); }), // 산타의 웃음
  howl: () => [1, 1.5].forEach((k, i) => { tone(240 * k, 520 * k, 0.45, { type: 'sine', vol: 0.3 / (i * 2 + 1) }); tone(520 * k, 330 * k, 0.95, { type: 'sine', vol: 0.3 / (i * 2 + 1), at: 0.4 }); }), // 늑대 울음
  stretch: () => { tone(160, 330, 0.3, { type: 'triangle', vol: 0.16 }); noise(0.2, 0.25, 1400, 0.05); },
  deflate: () => { noise(1.1, 0.8, 1700); [0, 0.12, 0.24, 0.36, 0.48, 0.6, 0.72, 0.84, 0.96].forEach((at, i) => tone(420 - i * 30, 300 - i * 24, 0.1, { type: 'sawtooth', vol: 0.08, at })); }, // 바람 빠지는 풍선
  hum: () => [0, 0.3, 0.6].forEach((at, i) => tone(210 + i * 50, 320 + i * 50, 0.34, { type: 'sine', vol: 0.2, at })), beam: () => [0, 0.1, 0.2, 0.3, 0.4, 0.5].forEach((at, i) => tone(600 + i * 110, 900 + i * 110, 0.1, { type: 'sine', vol: 0.1, at })),
  fizzle: () => { noise(1, 0.35, 5200); [0.1, 0.35, 0.55, 0.8].forEach((at) => noise(0.05, 0.6, 3600, at)); }, jingle: () => [0, 0.07, 0.15, 0.22].forEach((at, i) => tone(2600 + (i % 2) * 520, 2600 + (i % 2) * 500, 0.12, { type: 'sine', vol: 0.08, at })),
  squeak: () => { tone(700, 1500, 0.09, { type: 'triangle', vol: 0.25 }); tone(1500, 800, 0.13, { type: 'triangle', vol: 0.22, at: 0.09 }); }, glitch: () => [0, 0.05, 0.1, 0.16, 0.2, 0.27].forEach((at, i) => tone([1400, 220, 880, 110, 1900, 330][i], [300, 900, 120, 700, 500, 90][i], 0.05, { vol: 0.1, at })),
  boing: () => [0, 0.09, 0.18, 0.27, 0.36].forEach((at, i) => tone(190 + i * 30, 420 - i * 30, 0.1, { type: 'triangle', vol: 0.3 - i * 0.05, at })),
  shine: () => [1568, 2093, 2637, 3136].forEach((f, i) => tone(f, f, 0.28, { type: 'sine', vol: 0.08, at: i * 0.06 })),
  crack: () => [0, 0.05, 0.12].forEach((at) => noise(0.03, 0.9, 2400, at)), // 마디 꺾는 소리
  heal: () => [523, 784].forEach((f, i) => tone(f, f, 0.2, { type: 'sine', vol: 0.18, at: i * 0.1 })),
  drink: () => [0, 0.25, 0.5, 0.75].forEach((at) => tone(300, 180, 0.12, { type: 'sine', vol: 0.2, at })),
  whistle: () => [0, 0.35].forEach((at) => { for (let i = 0; i < 6; i++) tone(2300 + (i % 2) * 220, 2300 + (i % 2) * 220, 0.05, { vol: 0.07, at: at + i * 0.045 }); }),
  call: () => [880, 660, 880].forEach((f, i) => tone(f, f, 0.12, { vol: 0.1, at: i * 0.14 })),
  cry: () => { if (!ctx || !kid) return; const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = kid; g.gain.value = 1.3 * gain; s.connect(g).connect(out); s.start(); },
  // 녹음 두 개를 같은 순간에 시작. 멈추는 함수를 돌려줌 (아직 못 받았으면 null)
  voice() {
    if (!ctx || !voices.length) return null;
    const g = ctx.createGain(), t = ctx.currentTime + 0.02; g.gain.value = 1.6; g.connect(out);
    const all = voices.map((b) => { const s = ctx.createBufferSource(); s.buffer = b; s.connect(g); s.start(t); return s; });
    return () => { g.gain.setTargetAtTime(0, ctx.currentTime, 0.12); all.forEach((s) => s.stop(ctx.currentTime + 0.6)); };
  },
  reveal: (evil) => { noise(0.5, 1.2, 160); (evil ? [98, 147, 156] : [262, 392, 523]).forEach((f, i) => tone(f, f * (evil ? 0.97 : 1), 1.3, { type: evil ? 'sawtooth' : 'triangle', vol: evil ? 0.13 : 0.2, at: i * 0.05 })); },
  done: () => [660, 880, 1320].forEach((f, i) => tone(f, f, 0.14, { type: 'triangle', vol: 0.18, at: i * 0.09 })),
  get muted() { return muted; },
  listen(on) { muted = !on; if (out) out.gain.value = on ? 0.5 : 0; }, // 저장하지 않고 켜고 끔 (모션 사이트)
  toggle() {
    muted = !muted;
    localStorage.setItem('the-mafia-mute', muted ? '1' : '0');
    if (out) out.gain.value = muted ? 0 : 0.5;
    return muted;
  },
  jump: () => tone(260, 520, 0.13, { vol: 0.07 }),
  step: () => tone(150 + Math.random() * 30, 60, 0.06, { type: 'triangle', vol: 0.12 }),
  click: () => tone(620, 480, 0.06, { vol: 0.07 }),
  pop: () => tone(500, 860, 0.08, { type: 'sine', vol: 0.12 }),
  tick: () => tone(980, 960, 0.05, { vol: 0.06 }),
  died: () => { tone(420, 70, 0.5, { type: 'sawtooth', vol: 0.16 }); tone(130, 40, 0.6, { vol: 0.12, at: 0.05 }); },
  night: () => [0, 0.55, 1.1].forEach((at) => { tone(196, 192, 1.3, { type: 'sine', vol: 0.3, at }); tone(392, 388, 0.9, { type: 'sine', vol: 0.12, at }); }),
  day: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, f, 0.28, { type: 'triangle', vol: 0.18, at: i * 0.11 })),
  vote: () => [392, 392, 587].forEach((f, i) => tone(f, f, 0.18, { vol: 0.08, at: i * 0.15 })),
};
