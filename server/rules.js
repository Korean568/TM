// ─────────────────────────────────────────────────────────────
//  게임 규칙 파일  —  '역할과 규칙.txt'의 내용을 옮긴 것.
//  숫자를 바꾸려면 여기와 shared/acts.js(능력)를 고치면 됩니다.
// ─────────────────────────────────────────────────────────────

export const MIN_PLAYERS = 15;
export const MAX_PLAYERS = 20; // 마을에 집이 20채라서 20명을 넘길 수 없음
export const DAYS = 1; // 한 판은 하루(낮 + 밤 + 투표). 늘리면 투표 뒤에 다시 낮이 됩니다.
export const BONUS = 30; // 낮에 시민팀이 죽을 때마다 늘어나는 시간(초)
export const HACK = 35; // 해킹 기계 하나를 끝내는 데 걸리는 시간(초)
export const REVIVE = 8; // 킬러가 되살아나기까지(초)
export const KILL_REST = 5; // 한 명을 죽인 뒤 다시 공격하기까지(초)
export const REGEN = 4; // 밤에 1초마다 차는 체력
export const CALL_GLOW = 10;

// count: 시작할 때 인원. 남는 사람은 모두 citizen
export const ROLES = {
  mafia: { name: 'Mafia', team: '마피아', count: 3, hp: 200, color: '#c92a2a', acts: ['knife', 'dash', 'clone'], desc: '마피아 팀의 리더. 칼로 시민팀을 모두 죽이세요. 돌진은 막기로도 못 막습니다.' },
  spy: { name: 'SPY', team: '마피아', count: 1, hp: 200, color: '#862e9c', acts: ['knife', 'disguise', 'blink'], desc: '스파이. 진짜 마피아의 모습으로 변장해 추격을 끌고 시간을 버세요.' },
  killer: { name: 'Killer', team: '마피아', count: 1, hp: 200, color: '#5c0f14', acts: ['knife', 'dash', 'clone'], desc: '킬러. 마피아인 척하며 시민팀을 죽입니다. 낮에 죽어도 되살아나지만, 체포되어 투표로 처형되면 끝입니다.' },
  sheriff: { name: 'Sheriff', team: '시민', count: 1, hp: 100, color: '#e8a200', acts: ['gun', 'punch', 'call'], desc: '보안관. 총으로 마피아 팀을 처치하세요. 킬러는 되살아납니다. 시민팀을 쏘면 나도 죽습니다.' },
  medic: { name: 'Medic', team: '시민', count: 1, hp: 100, color: '#2f9e44', acts: ['heal', 'kit', 'scissors'], desc: '의무병. 다친 사람 곁에서 붕대를 감아 치료하고, 구급상자 5개를 던져 주세요.' },
  police: { name: 'Police', team: '시민', count: 3, hp: 100, color: '#1c7ed6', acts: ['baton', 'arrest', 'whistle', 'call'], desc: '경찰. 마피아를 체포해 투표에 세우세요. 잘못 체포한 사람이 처형되면 나도 죽습니다.' },
  soldier: { name: 'Soldier', team: '시민', count: 1, hp: 100, color: '#5c7a29', acts: ['punch', 'block'], cd: { punch: 10 }, desc: '군인(육군). 칼을 막으면 바로 펀치를 다시 쓸 수 있습니다. 돌진은 막을 수 없습니다.' },
  mp: { name: 'MP', team: '시민', count: 1, hp: 100, color: '#364fc7', acts: ['punch', 'arrest', 'call'], desc: '군사경찰(육군). 펀치로 느리게 만든 뒤 체포하세요. 잘못 체포한 사람이 처형되면 나도 죽습니다.' },
  hero: { name: 'Hero', team: '시민', count: 0, hp: 100, color: '#f76707', acts: ['gun', 'cola', 'energy'], desc: '영웅. 보안관의 총을 이어받았습니다. 시민팀을 쏘면 나도 죽습니다.' },
  citizen: { name: 'Citizen', team: '시민', count: 0, hp: 100, color: '#868e96', acts: ['cola', 'energy'], desc: '시민. 무기가 없으니 도망치세요. 기계 5대를 해킹해 탈출구를 열고, 보안관이 죽으면 총을 주워 영웅이 될 수 있습니다.' },
};
export const isMafia = (role) => ROLES[role]?.team === '마피아';

// 참가자 목록을 받아서 { 플레이어id: 역할키 } 를 돌려줍니다.
export function assignRoles(players) {
  const deck = Object.entries(ROLES).flatMap(([k, r]) => Array(r.count).fill(k));
  while (deck.length < players.length) deck.push('citizen');
  for (let i = deck.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [deck[i], deck[j]] = [deck[j], deck[i]]; }
  return Object.fromEntries(players.map((p, i) => [p.id, deck[i]]));
}

// 단계 정의
//  gather : 시작할 때 모이는 곳 (plaza = 광장, home = 각자 집)
//  locked : 집 문이 잠김    act : 능력을 쓸 수 있음
//  chat   : 모두 채팅 가능   vote : all = 모두 투표, mafia = 마피아 팀만
export const PHASES = {
  reveal: { label: '역할 확인', seconds: 10, sky: 'dusk', gather: 'home', locked: true, chat: false },
  day: { label: '낮', seconds: 120, sky: 'day', chat: true, act: true },
  night: { label: '밤', seconds: 90, sky: 'night', gather: 'home', locked: true, chat: false, vote: 'mafia' },
  vote: { label: '투표', seconds: 60, sky: 'dusk', gather: 'plaza', chat: true, vote: 'all' },
  result: { label: '투표 결과', seconds: 6, sky: 'dusk', chat: true },
  end: { label: '게임 종료', seconds: 15, sky: 'day', chat: true },
};
export const FIRST_PHASE = 'reveal';

// 단계가 끝났을 때 실행됩니다. 다음 단계 이름을 돌려주세요. ('lobby' = 대기실)
export function onPhaseEnd(game, phase) {
  switch (phase) {
    case 'reveal': return 'day';
    case 'day': return 'night';
    case 'night': { // 마피아 팀이 고른 사람이 죽음
      const target = game.topVoted();
      if (target) game.fight.die(target, null, 'night');
      return game.fight.check() ?? 'vote';
    }
    case 'vote': {
      const target = game.topVoted(); // 표가 같으면 랜덤
      if (!target) game.announce('아무도 탈락하지 않았습니다', '기권이 가장 많아요');
      else game.fight.execute(target);
      return 'result';
    }
    case 'result': {
      game.fight.release();
      return game.fight.check() ?? (game.day < DAYS ? 'day' : game.fight.finish('시민', '끝까지 살아남았습니다'));
    }
    default: return 'lobby';
  }
}
