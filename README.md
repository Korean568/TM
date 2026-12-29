# The Mafia

브라우저로 접속하는 3D 멀티플레이 마피아 게임 (Three.js, 15~20명)

**▶ 플레이: https://korean568.github.io/TM/**

## 멀티플레이

- **플레이**를 누르면 빈자리가 있는 공개 서버에 자동으로 들어갑니다. 와이파이가 달라도 만날 수 있습니다.
- 친구끼리만 하려면 한 명이 **방 만들기**를 누르고, 친구들은 방 번호 6자리를 입력해 **참가**합니다.
- 15명이 모이면 방장이 시작합니다. 모자라면 **봇 +** 로 채울 수 있습니다.
- 끊기면 자동으로 같은 자리에 다시 붙습니다.
- 채팅과 닉네임의 욕설은 별표로 가려집니다. 그래도 실명, 학교, 전화번호는 쓰지 마세요. 서버는 아무것도 저장하지 않습니다.

## 조작

| | 컴퓨터 | 휴대폰 |
|---|---|---|
| 이동 | WASD / 방향키 | 화면 왼쪽을 누르고 끌기 |
| 달리기 | Shift (스태미나가 줄고, 쉬면 다시 참) | 끝까지 밀기 |
| 시점 | 마우스로 끌기, 휠로 거리 조절 | 화면 오른쪽 끌기 |
| 점프 | 스페이스 | 점프 버튼 |
| 채팅 | Enter | 채팅 칸 누르기 |
| 감정 표현 | 1, 2, 3 | 오른쪽 버튼 |

## 구조

- 게임 화면: `public`, `shared`. `main`에 올리면 GitHub Actions가 GitHub Pages로 배포합니다.
- 게임 서버: `server/worker.js` (Cloudflare Workers + Durable Objects, 방 하나 = 객체 하나). `npm run deploy`로 올립니다.
- 인터넷 없이 할 때: `게임시작.bat`을 켜면 같은 와이파이끼리 할 수 있습니다. (Node.js 필요)

## 고칠 곳

- `server/rules.js` 역할, 단계 시간, 투표 결과, 승리 조건 (**지금은 임시 규칙**)
- `shared/map.js` 마을 지도
- `shared/avatar.js` 캐릭터 색, 모자, 표정
- `public/js/motion.js` 걷기·뛰기 모션 (피싱 시뮬레이터와 같은 값)
- `npm test` 서버 자동 테스트, `npm run test:cloud` 같은 테스트를 Cloudflare 실행 환경에서

## 사용한 오픈소스

Three.js (MIT), ws (MIT), Black Han Sans·Noto Sans KR 글꼴 (SIL OFL 1.1)
