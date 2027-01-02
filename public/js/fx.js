// 모션에 따라 나오는 조각과 소리. 게임과 모션 사이트(저장소 TMM)가 같이 씁니다.
import * as THREE from 'three';
import { sound } from './sound.js';

export const HIT = '#f3ead2'; // 맞았을 때 튀는 먼지 (피는 나오지 않음)

// 캐릭터별 킬 모션의 효과: 이름 → [색, 조각 수, 퍼지는 모양, 소리]
const KILL_FX = {
  bonk: ['#ffd43b', 8, { y: 1, up: 6, spread: 12, size: 0.3, life: 0.4 }, 'bonk'], thud: [HIT, 7, { y: -1 }, 'punch'],
  spray: ['#c04dff', 5, { y: 0.6, up: 3, spread: 6, size: 0.3, life: 0.4 }, 'spray'], splat: ['#ffffff', 7, { y: 0.6, up: 4, spread: 7, size: 0.28, life: 0.4 }, 'gulp'],
  salt: ['#ffffff', 12, { y: 1.8, up: 0.5, spread: 4, size: 0.14, life: 0.5 }, 'salt'], hay: ['#e8c34a', 22, { y: 2, up: 5, spread: 9, size: 0.4, life: 0.8 }, 'swing'],
  snow: ['#ffffff', 16, { y: 0.6, up: 5, spread: 10, size: 0.34, life: 0.5 }, 'snow'], ice: ['#c9efff', 7, { y: -2, up: 7, spread: 9, size: 0.26, life: 0.6 }, 'ice'],
  clang: ['#ffe066', 12, { y: -0.8, up: 7, spread: 14, size: 0.3, life: 0.4 }, 'clang'], fire: ['#ff8a2a', 20, { y: 0.4, up: 11, spread: 6, size: 0.42, life: 0.7 }, 'fire'], coin: [null, 0, null, 'coin'],
  snap: [null, 0, null, 'crack'],
  // 스킨 전용 킬 모션
  puff: ['#f4f1ff', 14, { y: 0, up: 4, spread: 10, size: 1, life: 0.5 }, 'poof'], violet: ['#b06bff', 22, { y: -1, up: 9, spread: 16, size: 0.34, life: 0.6 }, 'slice'], slam2: [null, 0, null, 'punch'], clap: [null, 0, null, 'clap'],
  rice: ['#fbfaf3', 30, { y: 0.8, up: 9, spread: 13, size: 0.2, life: 0.8 }, 'salt'], beat: [null, 0, null, 'kick'], bass: ['#22e6ff', 26, { y: -2, up: 10, spread: 20, size: 0.4, life: 0.7 }, 'bass'],
  caw: [null, 0, null, 'caw'], flap: [null, 0, null, 'flap'], peck: ['#17181f', 6, { y: 0, up: 4, spread: 8, size: 0.24, life: 0.8 }, 'knock'], hoho: [null, 0, null, 'hoho'], boing: [null, 0, null, 'boing'],
  howl: [null, 0, null, 'howl'], squirt: ['#6dff6a', 8, { y: 2, up: 5, spread: 5, size: 0.18, life: 0.6 }, 'fizz'], stretch: [null, 0, null, 'stretch'], deflate: [null, 0, null, 'deflate'], hum: [null, 0, null, 'hum'], beam: [null, 0, null, 'beam'], rattle: [null, 0, null, 'clang'],
  fizzle: [null, 0, null, 'fizzle'], jingle: [null, 0, null, 'jingle'], squeak: [null, 0, null, 'squeak'],
  crater: ['#c9ced9', 30, { y: -0.3, up: 8, spread: 22, size: 0.6, life: 0.7 }, 'bass'], shine: ['#ffe27a', 9, { y: -0.6, up: 5, spread: 8, size: 0.2, life: 0.5 }, 'shine'], turn: ['#ffd43b', 5, { y: -1.5, up: 3, spread: 6, size: 0.16, life: 0.5 }, 'ice'], tink: ['#fff3b0', 4, { y: 0, up: 4, spread: 7, size: 0.16, life: 0.3 }, 'clang'], coins: ['#ffd43b', 26, { y: 0.4, up: 11, spread: 14, size: 0.28, life: 0.9 }, 'coin'],
  press: [null, 0, null, 'press'], knock: [null, 0, null, 'knock'], gasp: [null, 0, null, 'gasp'], dance: [null, 0, null, 'dance'], pop: [null, 0, null, 'pop'], crackle: ['#e6f8ff', 12, { y: -0.6, up: 5, spread: 12, size: 0.3, life: 0.5 }, 'crack'], shatter: ['#c9efff', 40, { y: -1, up: 10, spread: 20, size: 0.7, life: 0.9 }, 'shatter'],
};

// 킬 모션의 일(what)이 at에서 일어남. c = 죽이는 캐릭터, burst(위치, 색, 개수, 모양), say(소리)
export function killFx(what, at, c, burst, say) {
  if (what === 'confetti') { for (const color of ['#ff5d73', '#ffd43b', '#4dabf7', '#69db7c', '#ffffff']) burst(at, color, 8, { y: 1.5, up: 10, spread: 13, size: 0.22, life: 1.1 }); say(sound.pop); } else if (what === 'poofs') { // 나타나거나 사라지는 분신의 자리
    for (const p of (c.things?.shadows ?? []).filter((p) => c.finish < 2 || Math.abs(c.finish - p.until) < 0.12)) burst(p.root.getWorldPosition(new THREE.Vector3()), '#dfe5f2', 9, { y: 2.6, up: 4, spread: 9, size: 1.1, life: 0.5 }); say(sound.poof);
  } else if (what === 'puff2') { burst(c.root.localToWorld(new THREE.Vector3(0, 1, 2.3)), '#dfe5f2', 9, { y: 0, up: 4, spread: 7, size: 0.7, life: 0.5 }); say(sound.poof); }
  else if (what === 'glitch') { for (const color of ['#22e6ff', '#ff3dbb', '#fff04a']) burst(at, color, 6, { y: -1, up: 5, spread: 12, size: 0.24, life: 0.6 }); say(sound.glitch); }
  else if (what === 'vanish') { const q = c.armR.localToWorld(new THREE.Vector3(0, -3.6, 0.6)); burst(q, '#dfe9f5', 18, { y: 0, up: 4, spread: 7, size: 0.24, life: 0.8 }); say(sound.poof); } else if (what === 'hit' || what === 'rip') { burst({ x: at.x, y: at.y - (what === 'rip' ? 0 : 1.5), z: at.z }, HIT, what === 'rip' ? 12 : 8, { y: 0 }); say(sound.hit); if (what === 'rip') say(sound.crack); } else if (what === 'smoke') { const q = c.body.getWorldPosition(new THREE.Vector3()); for (const color of ['#dfe5f2', '#8d8a9c', '#5b3a86']) burst({ x: q.x, y: 0, z: q.z }, color, 9, { y: 2.6, up: 5, spread: 12, size: 1.3, life: 0.6 }); say(sound.poof); } else if (what === 'draw') say(sound.draw); else if (what === 'slice') { burst({ x: at.x, y: at.y - 0.8, z: at.z }, '#ffffff', 5, { y: 0, up: 5, spread: 14, size: 0.22, life: 0.3 }); say(sound.slice); }
  else if (KILL_FX[what]) { const [color, n, opts, name] = KILL_FX[what]; if (n) burst(at, color, n, { y: 0, ...opts }); say(sound[name]); } else if (what === 'beep') say(sound.click); else if (what === 'gulp') { burst({ x: at.x, y: at.y + 0.4, z: at.z }, '#4be37a', 5, { y: 0, up: 3, spread: 4, size: 0.2, life: 0.4 }); say(sound.gulp); } else if (what === 'fizz') { burst({ x: at.x, y: at.y + 0.6, z: at.z }, '#6dff95', 9, { y: 0, up: 7, spread: 4, size: 0.26, life: 0.6 }); say(sound.fizz); } else if (what === 'slam') { burst({ x: at.x, y: 0.2, z: at.z }, '#c9ced9', 12, { y: 0, up: 5, spread: 12, life: 0.45 }); say(sound.punch); } else say(sound.swing);
}

// 역할 공개 모션. burst(색, 위치, 개수, 크기)
export function roleFx(what, at, c, burst) {
  if (what === 'hit') { burst(HIT, { x: at.x, y: at.y - 1.2, z: at.z + 0.5 }, 8, 0.3); sound.at(0.9, sound.hit); } else if (what === 'slam') { burst('#c9ced9', { x: at.x + 1.5, y: 0.6, z: at.z }, 10, 0.35); sound.at(0.7, sound.punch); } else if (what === 'click') sound.click(); else if (what === 'tap') sound.at(0.35, sound.punch); else if (what === 'clash') { const p = c.root.position; burst('#ffe066', { x: p.x, y: p.y + 4, z: p.z + 2 }, 9, 0.13); sound.at(0.6, sound.punch); } else if (what === 'crack') sound.crack(); else if (what === 'pop') { burst('#ffffff', at, 14, 0.14); sound.click(); sound.at(0.5, sound.poof); } else sound.at(0.7, sound.swing);
}
