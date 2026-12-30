// 능력 목록. 서버가 판정하고, 화면은 버튼과 남은 시간을 그립니다. (cd 쿨타임, dur 지속, chan 붙어 있어야 하는 시간 — 모두 초)
export const ACTS = {
  knife: { name: 'Knife', cd: 1.2, range: 6.5, dmg: 50, hold: 'knife', aim: true },
  dash: { name: 'Dash', cd: 8, dmg: 50, dur: 0.4 },
  clone: { name: 'Clone', cd: 20, dur: 6 },
  gun: { name: 'Shoot', cd: 5, range: 150, dmg: 100, hold: 'gun', aim: true },
  punch: { name: 'Punch', cd: 5, range: 6, dmg: 50, aim: true },
  call: { name: 'Backup', cd: 25, dur: 10 },
  heal: { name: 'Heal', cd: 3, range: 7, chan: 4, heal: 100, hold: 'medkit' },
  kit: { name: 'Medkit', cd: 2, charges: 5, heal: 50 },
  scissors: { name: 'Scissors', cd: 2, range: 6, dmg: 25, hold: 'scissors', aim: true },
  whistle: { name: 'Whistle', cd: 20, dur: 6 },
  baton: { name: 'Baton', cd: 15, range: 6.8, dmg: 100, hold: 'baton', aim: true },
  arrest: { name: 'Arrest', cd: 3, range: 7, chan: 3, charges: 1 },
  block: { name: 'Block', cd: 15, dur: 2 },
  cola: { name: 'Cola', cd: 20, dur: 6 },
  energy: { name: 'Energy', cd: 20, dur: 6 },
  disguise: { name: 'Disguise', cd: 25, dur: 15 },
  blink: { name: 'Blink', cd: 10, range: 24 },
};
export const KILL_TIME = 9.4; // 칼 킬 모션 길이(초). 동작은 public/js/kill.js
export const HACK_RANGE = 6;
export const USE_RANGE = 8;
