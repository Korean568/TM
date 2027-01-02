// 지갑: 로그인한 사람의 코인과 산 캐릭터, 스킨("Kid/c00lkidd"), You에 올린 사진. 인터넷 서버(worker.js)에서는 한 사람마다 저장소 하나를 씁니다.
// KS STUDIO 로그인 열쇠는 본인인지 확인할 때 한 번만 쓰고 저장하지 않습니다. 그 뒤로는 여기서 만든 표(ticket = 아이디.비밀값)를 씁니다.
import { PIC_MAX, SKINS, isPic, itemNamed, onSale } from '../shared/avatar.js';

const KS = 'https://ksstudio-server.onrender.com';

const GONE = { Skater: 200, Royal: 500, Ninja: 300, Scientist: 500, Tall: 300, Skeleton: 500 }; // 없앤 캐릭터와 이제 팔지 않는 캐릭터. 산 사람에게는 값을 돌려줌 (GIFTS로 받은 사람은 그대로 입음)
const RARE = SKINS.filter((s) => s.rare).map((s) => s.name); // 운영자는 무료

async function whoIs(token, api) {
  if (typeof token !== 'string' || !/^[\x21-\x7e]{4,1000}$/.test(token)) return null;
  const r = await fetch(`${api}/api/data`, { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(80000) });
  if (r.status === 401 || r.status === 403) return null;
  if (!r.ok) throw new Error(`login server ${r.status}`);
  const id = (await r.json()).data?.me?.uid; // 가짜 열쇠면 비어 있음
  return typeof id === 'string' && /^[^\s.]{1,40}$/.test(id) ? id : null;
}

// 한 사람의 지갑. store = { get(key), put(key, value) }
export class Purse {
  constructor(store) { this.store = store; }
  async load() {
    const w = (await this.store.get('w')) ?? { money: 0, skins: [], pass: null };
    for (const n of w.skins) w.money += GONE[n] ?? 0;
    w.skins = w.skins.filter((n) => !GONE[n]);
    return w;
  }
  save(w) { return this.store.put('w', w); }

  async open() {
    const w = await this.load();
    if (!w.pass) { w.pass = crypto.randomUUID(); await this.save(w); }
    return { pass: w.pass, money: w.money, skins: w.skins };
  }
  async check(pass) {
    const w = await this.load();
    return w.pass && w.pass === pass ? { money: w.money, skins: w.skins } : null;
  }
  async buy(pass, name) {
    const w = await this.load(), s = itemNamed(name);
    if (!w.pass || w.pass !== pass) return null;
    if (s && !w.skins.includes(name) && !onSale(s)) return { money: w.money, skins: w.skins, ok: false };
    if (!s?.price || w.skins.includes(name)) return { money: w.money, skins: w.skins, ok: !!s };
    if (w.money < s.price) return { money: w.money, skins: w.skins, ok: false };
    w.money -= s.price; w.skins = [...w.skins, name];
    await this.save(w);
    return { money: w.money, skins: w.skins, ok: true };
  }
  async pic() { return (await this.store.get('pic')) ?? null; }
  // 몸에 입히는 사진. 빈 글자를 보내면 지움
  async setPic(pass, data) { if (!await this.check(pass)) return null; await this.store.put('pic', data || null); return { ok: true }; }
  async pay(n) {
    const w = await this.load();
    w.money += Math.max(0, Math.floor(n) || 0);
    await this.save(w);
    return w.money;
  }
}

const split = (ticket) => { const s = String(ticket ?? ''), i = s.lastIndexOf('.'); return i > 0 && i <= 40 ? [s.slice(0, i), s.slice(i + 1)] : null; };

export class Bank {
  // gifts = 한 사람에게만 준 캐릭터 (아이디:캐릭터, 쉼표로 구분). 이것도 서버 설정(GIFTS)에 둠
  // purse(아이디) = 그 사람의 지갑, admins = 운영자 아이디 (쉼표로 구분). 저장소가 공개라서 코드에 적지 않고 서버 설정(ADMINS)에 둠
  constructor(purse, api = KS, admins = '', gifts = '') { this.purse = purse; this.api = api; this.admins = admins.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean); this.gifts = gifts.split(',').map((s) => s.trim().split(':')).filter((g) => g.length === 2); }
  skins(id, list) {
    const me = id.toLowerCase(), extra = this.admins.includes(me) ? RARE : this.gifts.filter((g) => g[0].toLowerCase() === me).map((g) => g[1]);
    return [...new Set([...list, ...extra])];
  }

  async login(token) {
    const id = await whoIs(token, this.api);
    if (!id) return null;
    const { pass, money, skins } = await this.purse(id).open();
    return { ticket: `${id}.${pass}`, money, skins: this.skins(id, skins), pic: await this.pic(id) };
  }
  async check(ticket) {
    const t = split(ticket), w = t && await this.purse(t[0]).check(t[1]);
    return w ? { id: t[0], money: w.money, skins: this.skins(t[0], w.skins) } : null;
  }
  async buy(ticket, skin) {
    const have = await this.check(ticket);
    const own = String(skin).split('/')[0], base = itemNamed(own);
    if (have && own !== skin && (base?.price || base?.rare) && !have.skins.includes(own)) return { money: have.money, skins: have.skins, ok: false }; // 스킨은 그 캐릭터가 있어야 삼
    if (!have || have.skins.includes(skin)) return have && { money: have.money, skins: have.skins, ok: true };
    const t = split(ticket), w = await this.purse(t[0]).buy(t[1], String(skin));
    return w && { ...w, skins: this.skins(t[0], w.skins) };
  }
  pic(id) { return this.purse(id).pic(); }
  // You를 가진 사람만 사진을 올림
  async setPic(ticket, data) {
    const have = await this.check(ticket);
    if (!have) return null;
    if (!have.skins.some((n) => itemNamed(n)?.mine) || (data !== '' && !isPic(data))) return { ok: false };
    const t = split(ticket);
    return this.purse(t[0]).setPic(t[1], data);
  }
  pay(id, n) { return this.purse(id).pay(n); }

  // 첫 화면에서 오는 요청. 보낸 것: { token } 로그인 · { ticket } 확인 · { ticket, buy } 캐릭터나 스킨 사기 · { ticket, pic } 사진 올리기 → [상태, 답]
  async answer(text) {
    if (text.length > PIC_MAX + 3000) return [400, { error: 'bad' }];
    let m;
    try { m = JSON.parse(text); } catch { return [400, { error: 'bad' }]; }
    if (!m || typeof m !== 'object' || (text.length > 2000 && typeof m.pic !== 'string')) return [400, { error: 'bad' }];
    try {
      const w = m.token ? await this.login(m.token) : m.buy ? await this.buy(m.ticket, m.buy) : typeof m.pic === 'string' ? await this.setPic(m.ticket, m.pic) : await this.check(m.ticket);
      if (w?.id) w.pic = await this.pic(w.id);
      return w ? [200, { ...w, id: undefined }] : [401, { error: 'login' }];
    } catch { return [502, { error: 'login server' }]; }
  }
}

// 이 컴퓨터 서버에서 시험할 때 쓰는 지갑. 서버를 끄면 사라짐
export function memoryBank(api, admins, gifts) {
  const all = new Map();
  return new Bank((id) => {
    if (!all.has(id)) { const m = new Map(); all.set(id, new Purse({ get: (k) => structuredClone(m.get(k)), put: (k, v) => { m.set(k, structuredClone(v)); } })); }
    return all.get(id);
  }, api, admins, gifts);
}
