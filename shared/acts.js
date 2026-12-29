// 능력 목록. 서버가 판정하고, 화면은 버튼과 남은 시간을 그립니다. (cd 쿨타임, dur 지속, chan 붙어 있어야 하는 시간 — 모두 초)
export const ACTS = {
  knife: { name: '칼', cd: 1.2, range: 6.5, dmg: 50, hold: 'knife', aim: true },
  dash: { name: '돌진', cd: 8, dmg: 50, dur: 0.4 },
  clone: { name: '분신·투명화', cd: 20, dur: 6 },
  gun: { name: '사격', cd: 5, range: 150, dmg: 100, hold: 'gun', aim: true },
  punch: { name: '펀치', cd: 5, range: 6, dmg: 50, aim: true },
  call: { name: '지원 요청', cd: 25, dur: 10 },
  heal: { name: '치료', cd: 3, range: 7, chan: 4, heal: 100, hold: 'medkit' },
  kit: { name: '구급상자', cd: 2, charges: 5, heal: 50 },
  scissors: { name: '가위', cd: 2, range: 6, dmg: 25, hold: 'scissors', aim: true },
  whistle: { name: '호루라기', cd: 20, dur: 6 },
  baton: { name: '톤파', cd: 15, range: 6.8, dmg: 100, hold: 'baton', aim: true },
  arrest: { name: '체포', cd: 3, range: 7, chan: 3, charges: 1 },
  block: { name: '막기', cd: 15, dur: 2 },
  cola: { name: '콜라', cd: 20, dur: 6 },
  energy: { name: '에너지 드링크', cd: 20, dur: 6 },
  disguise: { name: '마피아 변장', cd: 25, dur: 15 },
  blink: { name: '순간이동', cd: 10, range: 24 },
};
export const HACK_RANGE = 6;
export const USE_RANGE = 8;
