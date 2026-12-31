// 로그인과 회원가입. KS STUDIO 게임 광장과 같은 계정을 씁니다. (운영자 허락을 받음)
// 비밀번호는 KS STUDIO 서버로만 보내고 저장하지 않습니다. 이 게임의 서버는 로그인 열쇠를 받아 본인 확인만 하고 저장하지 않습니다 (server/wallet.js).
const API = window.KS_API ?? 'https://ksstudio-server.onrender.com';
const KEY = 'the-mafia-account';
export const ID = /^[a-z0-9_\u3131-\u318e\uac00-\ud7a3]{2,16}$/;

let saved = null; // { id, name, token }
try { saved = JSON.parse(localStorage.getItem(KEY)); } catch { /* 저장된 것이 깨졌으면 로그아웃 상태로 시작 */ }
if (!saved?.token || !saved.id) saved = null;
const save = (s) => { saved = s; try { if (s) localStorage.setItem(KEY, JSON.stringify(s)); else localStorage.removeItem(KEY); } catch { /* 저장 못 해도 이번 접속은 됨 */ } };

async function api(path, { body, token } = {}) {
  const headers = {};
  if (body) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;
  let r;
  try { r = await fetch(API + path, { method: body ? 'POST' : 'GET', headers, body: body && JSON.stringify(body), signal: AbortSignal.timeout(80000) }); } catch { throw new Error("Can't reach the login server. Try again, or play as a guest."); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.ok === false) throw new Error(why(r.status, String(j.error ?? '')));
  return j;
}

// 서버가 한국어로 알려 주는 이유를 게임 언어로 바꿈. 모르는 이유는 그대로 보여 줌
function why(status, text) {
  if (/이미|있는 아이디/.test(text)) return 'That ID is already taken.';
  if (status === 401 || /틀렸/.test(text)) return 'Wrong ID or password.';
  if (status === 429 || /너무 많|잠시/.test(text)) return 'Too many tries. Wait a moment and try again.';
  return text || `The login server had a problem (${status}).`;
}

async function profile(token) {
  const { data } = await api('/api/data', { token });
  const id = data?.me?.uid;
  return id ? { id, token, name: data.wallets?.find((w) => w.id === id)?.name || id } : null;
}

export const account = {
  get user() { return saved; },
  async enter(kind, id, pw) { // kind: login | signup
    const { token } = await api(`/api/${kind}`, { body: { id, pw } });
    if (!token) throw new Error('The login server had a problem.');
    save({ id, name: id, token });
    try { save((await profile(token)) ?? saved); } catch { /* 이름은 다음에 다시 받아 옴 */ }
    return saved;
  },
  // 새로고침했을 때 로그인이 아직 살아 있는지 확인. 서버가 풀렸다고 할 때만 로그아웃함
  async check() {
    const was = saved;
    if (!was) return;
    let now;
    try { now = await profile(was.token); } catch { return; }
    if (saved === was) save(now);
  },
  logout() { save(null); },
};
