// ─────────────────────────────────────────────────────────────
//  게임 규칙 파일  —  역할과 규칙은 전부 여기에서 정합니다.
//  지금 들어 있는 내용은 화면과 진행을 확인하기 위한 "임시 규칙"입니다.
// ─────────────────────────────────────────────────────────────

export const MIN_PLAYERS = 15;
export const MAX_PLAYERS = 20; // 마을에 집이 20채라서 20명을 넘길 수 없음

// 역할 목록. 자기 역할은 본인에게만 전송됩니다.
export const ROLES = {
  unknown: {
    name: '역할 미정',
    team: '미정',
    color: '#8b93a7',
    desc: '아직 역할이 정해지지 않았어요. 규칙이 추가되면 여기에 역할 설명이 나옵니다.',
  },
};

// 참가자 목록을 받아서 { 플레이어id: 역할키 } 를 돌려줍니다.
export function assignRoles(players) {
  return Object.fromEntries(players.map((p) => [p.id, 'unknown']));
}

// 단계 정의
//  seconds : 제한 시간
//  sky     : day | dusk | night
//  gather  : 시작할 때 모이는 곳 (plaza = 광장, home = 각자 집)
//  chat    : 살아 있는 사람이 채팅할 수 있는지
//  vote    : 투표 창을 띄울지
export const PHASES = {
  reveal: { label: '역할 확인', seconds: 8, sky: 'dusk', gather: 'plaza', chat: true },
  night: { label: '밤', seconds: 20, sky: 'night', gather: 'home', chat: false },
  day: { label: '낮', seconds: 60, sky: 'day', gather: 'plaza', chat: true },
  vote: { label: '투표', seconds: 30, sky: 'dusk', gather: 'plaza', chat: true, vote: true },
  result: { label: '투표 결과', seconds: 6, sky: 'dusk', chat: true },
  end: { label: '게임 종료', seconds: 12, sky: 'day', gather: 'plaza', chat: true },
};

export const FIRST_PHASE = 'reveal';

// 단계가 시작될 때 화면 가운데에 띄울 문구
export function announcement(game, phase) {
  switch (phase) {
    case 'night': return ['밤이 되었습니다', '모두 집으로 돌아갑니다'];
    case 'day': return ['아침이 밝았습니다', '광장에서 이야기를 나눠 보세요'];
    case 'vote': return ['투표 시간', '의심되는 사람을 골라 주세요'];
    case 'end': return ['게임 종료', '잠시 후 대기실로 돌아갑니다'];
  }
  return null;
}

// 단계가 끝났을 때 실행됩니다. 다음 단계 이름을 돌려주세요. ('lobby' = 대기실)
export function onPhaseEnd(game, phase) {
  switch (phase) {
    case 'reveal': return 'night';
    case 'night': return 'day';
    case 'day': return 'vote';
    case 'vote': {
      const target = game.topVoted(); // 동점이거나 기권이 가장 많으면 null
      if (target) {
        game.kill(target.id);
        game.announce(`${target.name} 님이 탈락했습니다`, '가장 많은 표를 받았어요');
      } else {
        game.announce('아무도 탈락하지 않았습니다', '표가 갈렸어요');
      }
      return 'result';
    }
    case 'result': return game.alive().length <= 2 ? 'end' : 'night'; // 임시 종료 조건
    default: return 'lobby';
  }
}
