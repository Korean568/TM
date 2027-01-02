import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { Room } from './room.js';
import { memoryBank } from './wallet.js';
import { ROOM, bare, isPub } from '../shared/net.js';
import { PIC_MAX } from '../shared/avatar.js';

// 이 컴퓨터에서 켜는 서버. 인터넷 없이 같은 와이파이끼리 하거나 고친 것을 시험할 때 씁니다.
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = process.env.PORT === undefined ? 3000 : Number(process.env.PORT);
const SPEED = Number(process.env.GAME_SPEED) || 1;
const bank = process.env.BANK ? memoryBank(process.env.KS_API, process.env.ADMINS, process.env.GIFTS) : null; // 코인은 인터넷 서버에만 저장됨. 시험할 때만 BANK=1로 켬

// 주소 앞부분 → 폴더. 여기에 없는 폴더(server 등)는 밖에서 볼 수 없습니다.
const MOUNTS = [
  ['/shared/', 'shared'],
  ['/vendor/three/', 'node_modules/three/build'],
  ['/vendor/title-font/', 'node_modules/@fontsource/limelight'],
  ['/vendor/title-font-ko/', 'node_modules/@fontsource/song-myung'],
  ['/vendor/head-font/', 'node_modules/@fontsource-variable/oswald'],
  ['/vendor/body-font/', 'node_modules/@fontsource-variable/noto-sans-kr'],
  ['/', 'public'],
];
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.woff2': 'font/woff2', '.woff': 'font/woff', '.svg': 'image/svg+xml', '.png': 'image/png', '.mp3': 'audio/mpeg',
};

// 같은 와이파이에서 접속할 주소
function lanUrls(port) {
  return Object.entries(os.networkInterfaces())
    .filter(([name]) => !/vethernet|virtualbox|vmware|wsl|loopback|tailscale|hamachi/i.test(name))
    .flatMap(([, list]) => list)
    .filter((a) => a.family === 'IPv4' && !a.internal && !a.address.startsWith('169.254.'))
    .map((a) => `http://${a.address}:${port}`);
}

const server = http.createServer(async (req, res) => {
  try {
    let url = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (url === '/api/address') {
      res.writeHead(200, { 'content-type': 'application/json' });
      return res.end(JSON.stringify(lanUrls(server.address().port)));
    }
    if (url === '/wallet' && bank) {
      let text = '';
      for await (const d of req) if ((text += d).length > PIC_MAX + 4000) break;
      const [status, body] = req.method === 'POST' ? await bank.answer(text) : [200, { on: true }];
      res.writeHead(status, { 'content-type': 'application/json' });
      return res.end(JSON.stringify(body));
    }
    if (url === '/') url = '/index.html';
    const [prefix, dir] = MOUNTS.find(([p]) => url.startsWith(p));
    const base = path.join(ROOT, dir);
    const file = path.join(base, url.slice(prefix.length));
    if (!file.startsWith(base + path.sep) || !(await stat(file)).isFile()) throw new Error('not found');
    res.writeHead(200, {
      'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream',
      'cache-control': url.startsWith('/vendor/') ? 'max-age=86400' : 'no-cache',
    });
    createReadStream(file).pipe(res);
  } catch {
    res.writeHead(404).end('Not found');
  }
});

// 방 번호 → 방. 인터넷 서버(worker.js)와 같은 주소(/join?room=)와 같은 메시지를 씁니다.
const rooms = new Map();
function getRoom(name) {
  if (!rooms.has(name)) rooms.set(name, new Room(bare(name), { pub: isPub(name), speed: SPEED, bank, onClose: () => rooms.delete(name) }));
  return rooms.get(name);
}

const wss = new WebSocketServer({ noServer: true, maxPayload: 4096 });
server.on('upgrade', (req, socket, head) => {
  const u = new URL(req.url, 'http://x'), name = u.searchParams.get('room') ?? '', origin = req.headers.origin;
  const deny = (why) => socket.end(`HTTP/1.1 ${why}\r\nConnection: close\r\n\r\n`);
  socket.on('error', () => {});
  if (u.pathname !== '/join' || !ROOM.test(name)) return deny('400 Bad Request');
  if (origin && !origin.endsWith(`//${req.headers.host}`)) return deny('403 Forbidden');
  if (rooms.size >= 100 && !rooms.has(name)) return deny('503 Service Unavailable');
  wss.handleUpgrade(req, socket, head, (ws) => {
    const conn = getRoom(name).connect(ws);
    ws.on('error', () => {});
    ws.on('message', (data) => conn.message(String(data)));
    ws.on('close', conn.close);
  });
});

wss.on('error', () => {}); // 같은 오류가 server에서도 처리됨
server.on('error', (e) => {
  console.error(e.code === 'EADDRINUSE' ? `${PORT}번 포트를 이미 쓰고 있어요. 게임 서버가 벌써 켜져 있는지 확인해 주세요.` : e);
  process.exit(1);
});
server.listen(PORT, () => {
  const { port } = server.address();
  console.log('\n  The Mafia 서버가 켜졌습니다.\n');
  console.log(`  이 컴퓨터        http://localhost:${port}`);
  for (const u of lanUrls(port)) console.log(`  같은 와이파이    ${u}`);
  console.log('\n  끄려면 이 창을 닫거나 Ctrl+C 를 누르세요.\n');
});
