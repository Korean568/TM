// 효과음은 파일 없이 그 자리에서 합성합니다.
let ctx = null, out = null;
let muted = localStorage.getItem('the-mafia-mute') === '1';

for (const ev of ['pointerdown', 'keydown']) {
  addEventListener(ev, () => {
    if (!ctx) {
      ctx = new AudioContext();
      out = ctx.createGain();
      out.gain.value = muted ? 0 : 0.5;
      out.connect(ctx.destination);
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
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(out);
  o.start(t); o.stop(t + dur);
}

export const sound = {
  get muted() { return muted; },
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
