// ─────────────────────────────────────────────────────────────
//  게임 규칙 파일  —  '역할과 규칙.txt'의 내용을 옮긴 것.
//  숫자를 바꾸려면 여기와 shared/acts.js(능력)를 고치면 됩니다.
// ─────────────────────────────────────────────────────────────

export const MIN_PLAYERS = 15;
export const MAX_PLAYERS = 20; // 마을에 집이 20채라서 20명을 넘길 수 없음
export const BONUS = 30; // 낮에 시민팀이 죽을 때마다 늘어나는 시간(초)
export const HACK = 20; // 해킹 기계 하나를 끝내는 데 걸리는 시간(초)
export const HACK_CUT = 10; // 기계 하나를 해킹할 때마다 줄어드는 낮 시간(초). 탈출구가 열리는 마지막 기계는 줄이지 않음
export const REVIVE = 8; // 킬러가 되살아나기까지(초)
export const KILL_REST = 5; // 한 명을 죽인 뒤 다시 공격하기까지(초)
export const STUN = 5; // 마피아 팀이 맞으면 기절하는 시간(초). 기절했거나 죽이는 중에는 다치지도 기절하지도 않음
export const REGEN = 4; // 밤에 1초마다 차는 체력
export const CALL_GLOW = 10;
// 한 판이 끝날 때 받는 코인. 처치 = 상대 팀을 죽이거나 마피아 팀을 체포(같은 사람은 한 번만), 버티기 = 낮에 잡히지 않고 살아 있던 시간
export const PAY = { win: 50, lose: 20, join: 10, kill: 15, live: 3, every: 30, liveMax: 60 };

// count: 시작할 때 인원. 남는 사람은 모두 citizen
export const ROLES = {
  mafia: { name: 'Mafia', team: 'Mafia', count: 1, hp: 200, color: '#c92a2a', acts: ['knife', 'dash', 'clone'], desc: 'The leader of the Mafia team. Kill the whole Civilian team with your knife. Even Block cannot stop your Dash.' },
  spy: { name: 'SPY', team: 'Mafia', count: 1, hp: 200, color: '#862e9c', acts: ['knife', 'disguise', 'blink'], desc: 'Disguise yourself as the real Mafia, draw the chase and buy time.' },
  killer: { name: 'Killer', team: 'Mafia', count: 1, hp: 200, color: '#5c0f14', acts: ['knife', 'dash', 'clone'], desc: 'Kill the Civilian team while posing as the Mafia. You come back if you die or get arrested by day. Only a vote can stop you.' },
  sheriff: { name: 'Sheriff', team: 'Civilian', count: 1, hp: 100, color: '#e8a200', acts: ['gun', 'punch', 'call'], desc: 'Take down the Mafia team with your gun. The Killer comes back. Shoot a Civilian teammate and you die too.' },
  medic: { name: 'Medic', team: 'Civilian', count: 1, hp: 100, color: '#2f9e44', acts: ['heal', 'kit', 'scissors'], desc: 'Bandage hurt players next to you, and throw out 5 medkits.' },
  police: { name: 'Police', team: 'Civilian', count: 1, hp: 100, color: '#1c7ed6', acts: ['baton', 'arrest', 'whistle', 'call'], desc: 'Arrest the Mafia and bring them to the vote. If someone you wrongly arrested is voted out, you die too.' },
  soldier: { name: 'Soldier', team: 'Civilian', count: 1, hp: 100, color: '#5c7a29', acts: ['punch', 'block'], cd: { punch: 10 }, desc: 'Army soldier. Block a knife and your Punch is ready again at once. You cannot block a Dash.' },
  mp: { name: 'MP', team: 'Civilian', count: 1, hp: 100, color: '#364fc7', acts: ['punch', 'arrest', 'call'], desc: 'Army military police. Slow someone with a Punch, then arrest them. If someone you wrongly arrested is voted out, you die too.' },
  hero: { name: 'Hero', team: 'Civilian', count: 0, hp: 100, color: '#f76707', acts: ['gun', 'cola', 'energy'], desc: "You took over the Sheriff's gun. Shoot a Civilian teammate and you die too." },
  citizen: { name: 'Citizen', team: 'Civilian', count: 0, hp: 100, color: '#868e96', acts: ['cola', 'energy'], desc: 'You have no weapon, so run. Hack all 15 machines to open the exit. If the Sheriff dies, pick up the gun to become the Hero.' },
};
export const isMafia = (role) => ROLES[role]?.team === 'Mafia';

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
  reveal: { label: 'Your role', seconds: 16, sky: 'dusk', gather: 'home', locked: true, chat: false },
  day: { label: 'Day', seconds: 120, sky: 'day', chat: true, act: true },
  night: { label: 'Night', seconds: 90, sky: 'night', gather: 'home', locked: true, chat: false, vote: 'mafia' },
  vote: { label: 'Vote', seconds: 60, sky: 'dusk', gather: 'plaza', chat: true, vote: 'all' },
  result: { label: 'Vote result', seconds: 6, sky: 'dusk', chat: true },
  end: { label: 'Game over', seconds: 15, sky: 'day', chat: true },
};
export const FIRST_PHASE = 'reveal';

// 단계가 끝났을 때 실행됩니다. 다음 단계 이름을 돌려주세요. ('lobby' = 대기실)
export function onPhaseEnd(game, phase) {
  switch (phase) {
    case 'reveal': return 'day';
    case 'day': return game.fight.check() ?? 'night';
    case 'night': { // 마피아 팀이 고른 사람이 죽음
      const target = game.topVoted();
      if (target) game.fight.die(target, null, 'night');
      return game.fight.check() ?? 'vote';
    }
    case 'vote': {
      const target = game.topVoted(); // 표가 같으면 랜덤
      if (!target) game.announce('Nobody is out', 'Most people skipped');
      else game.fight.execute(target);
      return 'result';
    }
    case 'result': {
      game.fight.release();
      return game.fight.check() ?? 'day'; // 날짜 제한 없음: 시민팀이 모두 탈출하거나, 마피아 팀이 모두 잡히거나, 시민팀이 모두 죽어야 끝
    }
    default: return 'lobby';
  }
}
