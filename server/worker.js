// 인터넷 서버 (Cloudflare Workers + Durable Objects) — 낚시 게임의 server/room/worker.js와 같은 방식.
// 방 하나 = MafiaRoom 하나. 모두 이 서버로 접속(WebSocket)하므로 와이파이가 달라도 만나고, 참가자끼리 IP 주소가 전달되지 않습니다.
// 마피아 게임은 역할이 비밀이어야 해서, 진행·투표·역할은 참가자 화면이 아니라 이 서버가 맡습니다. 저장하는 것은 로그인한 사람의 코인과 산 캐릭터, 올린 사진뿐입니다 (wallet.js).
// 게임 화면 파일은 dist 폴더(npm run build)를 그대로 내보냅니다.
import { DurableObject } from 'cloudflare:workers';
import { Room } from './room.js';
import { Bank, Purse } from './wallet.js';
import { ROOM, bare, isPub } from '../shared/net.js';

const PAGE = 'https://korean568.github.io'; // 게임 화면을 올린 곳
const LOCAL = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;

const bankOf = (env) => new Bank((id) => env.WALLET.get(env.WALLET.idFromName(id)), env.KS_API || undefined, env.ADMINS, env.GIFTS);

export default {
  async fetch(req, env) {
    const u = new URL(req.url), room = u.searchParams.get('room') ?? '', origin = req.headers.get('origin') ?? '';
    if (u.pathname === '/wallet') {
      if (origin && origin !== PAGE && origin !== u.origin && !LOCAL.test(origin)) return new Response('forbidden', { status: 403 });
      const [status, body] = req.method === 'POST' ? await bankOf(env).answer(await req.text()) : [200, { on: true }];
      return Response.json(body, { status, headers: { 'access-control-allow-origin': origin || PAGE, vary: 'origin', 'cache-control': 'no-store' } });
    }
    if (u.pathname !== '/join') return new Response('Not found', { status: 404 });
    if (req.headers.get('upgrade') !== 'websocket') return new Response('websocket only', { status: 426 });
    if (origin !== PAGE && origin !== u.origin && !LOCAL.test(origin)) return new Response('forbidden', { status: 403 });
    if (!ROOM.test(room)) return new Response('bad room', { status: 400 });
    return env.ROOM.get(env.ROOM.idFromName(room)).fetch(req);
  },
};

export class MafiaRoom extends DurableObject {
  room = null;

  fetch(req) {
    const name = new URL(req.url).searchParams.get('room');
    if (!this.room || this.room.closed) this.room = new Room(bare(name), { pub: isPub(name), speed: Number(this.env.GAME_SPEED) || 1, bank: bankOf(this.env) });
    if (this.room.conns.size > 80) return new Response('busy', { status: 503 });
    const [client, ws] = Object.values(new WebSocketPair());
    ws.accept();
    const conn = this.room.connect(ws);
    ws.addEventListener('message', (e) => conn.message(e.data));
    ws.addEventListener('close', () => { conn.close(); try { ws.close(); } catch { /* 이미 닫힘 */ } });
    ws.addEventListener('error', () => conn.close());
    return new Response(null, { status: 101, webSocket: client });
  }
}

// 한 사람의 지갑
export class Wallet extends DurableObject {
  purse = new Purse(this.ctx.storage);
  open() { return this.purse.open(); }
  check(pass) { return this.purse.check(pass); }
  buy(pass, name) { return this.purse.buy(pass, name); }
  pay(n) { return this.purse.pay(n); }
  pic() { return this.purse.pic(); }
  setPic(pass, data) { return this.purse.setPic(pass, data); }
}
