// 서버와 화면이 같이 쓰는 접속 규칙 (낚시 게임과 같은 방식)
export const VER = 1; // 메시지 형식을 바꾸면 올릴 것. 옛날 화면은 스스로 새로고침합니다.
export const PUBS = 50; // 공개 서버 수
export const ROOM = /^(t-[a-z0-9]{4,20}-)?(pub([1-9]|[1-4]\d|50)|\d{6})$/; // pub1~50 = 공개 서버, 숫자 6자리 = 친구 방, t- = 시험용
export const bare = (room) => room.replace(/^t-[a-z0-9]+-/, '');
export const isPub = (room) => bare(room).startsWith('pub');
