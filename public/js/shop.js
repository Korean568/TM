// 코인과 산 캐릭터. 서버(server/wallet.js)가 정하고, 여기는 보여 주기만 합니다.
import { SKINS } from 'shared/avatar.js';
import { API } from './net.js';
import { account } from './account.js';

const URL = `${API.replace(/^ws/, 'http')}/wallet`, KEY = 'the-mafia-wallet';
let w = null; // { id, ticket, money, skins }
try { w = JSON.parse(localStorage.getItem(KEY)); } catch { /* 깨졌으면 새로 받음 */ }
const save = (v) => { w = v; try { if (v) localStorage.setItem(KEY, JSON.stringify(v)); else localStorage.removeItem(KEY); } catch { /* 이번 화면에서만 기억 */ } };
const mine = () => (w && w.id === account.user?.id ? w : null);

async function ask(body) {
  const r = await fetch(URL, { ...(body && { method: 'POST', body: JSON.stringify(body) }), signal: AbortSignal.timeout(85000) });
  if (r.status === 404) { shop.on = false; return null; } // 지갑이 없는 서버(와이파이 서버)에서는 모든 캐릭터가 무료
  shop.on = true;
  if (r.status === 401) return null;
  if (!r.ok) throw new Error('wallet');
  return r.json();
}

export const shop = {
  on: true,
  get money() { return mine()?.money ?? null; },
  set money(n) { if (mine()) save({ ...w, money: n }); },
  get ticket() { return mine()?.ticket; },
  owns(i) { const s = SKINS[i]; return (!s.rare && (!shop.on || !s.price)) || !!mine()?.skins.includes(SKINS[i].name); },
  // 로그인한 사람의 지갑을 받아 옴
  async refresh() {
    const user = account.user;
    try {
      if (!user) { await ask(); return; }
      const old = mine(), now = (old && await ask({ ticket: old.ticket })) || (shop.on && await ask({ token: user.token }));
      if (now && account.user === user) save({ ...old, ...now, id: user.id });
    } catch { /* 연결이 안 되면 전에 받은 것을 보여 줌 */ }
  },
  // 안 되면 이유를 알려 줌. 되면 빈 글자
  async buy(i) {
    const go = async () => { for (let n = 0; ; n++) try { return await ask({ ticket: shop.ticket, buy: SKINS[i].name }); } catch (e) { if (n) throw e; await new Promise((r) => setTimeout(r, 1200)); } }; // 서버가 바뀌는 순간이면 한 번 더. 이미 산 것은 두 번 빠지지 않음
    let now = await go();
    if (!now) { await shop.refresh(); now = shop.ticket && await go(); } // 표가 낡았으면 새로 받아서 다시
    if (!now) return 'Log in again to buy it.';
    const { ok, ...rest } = now;
    save({ ...w, ...rest });
    return ok ? '' : rest.money < SKINS[i].price ? 'Not enough Coins.' : "It isn't on sale right now.";
  },
};
