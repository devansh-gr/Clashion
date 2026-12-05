import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { WebSocketServer } from 'ws';
import { PROMPTS } from './prompts.js';
import { judge, rarest } from './match.js';

const PORT = process.env.PORT || 3000;
const HP = 300, ROUNDS = 7, ROUND_MS = 25000, REVEAL_MS = 6000, START_MS = 3000;
const PUB = path.join(import.meta.dirname, 'public');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };

const server = http.createServer((req, res) => {
  const file = path.join(PUB, req.url.split('?')[0] === '/' ? 'index.html' : path.normalize(req.url.split('?')[0]));
  if (!file.startsWith(PUB)) return res.writeHead(403).end();
  fs.readFile(file, (err, data) => {
    if (err) return res.writeHead(404).end('not found');
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'text/plain' }).end(data);
  });
});

const rooms = new Map();
const send = (ws, msg) => ws?.readyState === 1 && ws.send(JSON.stringify(msg));
const each = (room, fn) => room.players.forEach((p, i) => p && fn(p, i));

function newCode() {
  let c;
  do c = Array.from({ length: 4 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ'[Math.random() * 24 | 0]).join('');
  while (rooms.has(c));
  return c;
}

function shuffled(n) {
  const a = [...Array(n).keys()];
  for (let i = n - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

function lobby(room) {
  each(room, (p, i) => send(p.ws, { t: 'room', code: room.code, you: i, names: room.players.map((q) => q?.name ?? null) }));
}

function startMatch(room) {
  Object.assign(room, { hp: [HP, HP], round: 0, order: shuffled(PROMPTS.length), rematch: new Set(), state: 'starting' });
  each(room, (p) => send(p.ws, { t: 'start', hp: room.hp, maxHp: HP, rounds: ROUNDS, inMs: START_MS }));
  room.timer = setTimeout(() => nextRound(room), START_MS);
}

function nextRound(room) {
  const tied = room.hp[0] === room.hp[1];
  if (room.hp.some((h) => h <= 0) || (room.round >= ROUNDS && !tied) || room.round >= PROMPTS.length) return endMatch(room);
  room.prompt = room.order[room.round++];
  room.answers = [null, null];
  room.state = 'round';
  const endsAt = Date.now() + ROUND_MS;
  each(room, (p) => send(p.ws, {
    t: 'round', n: room.round, total: ROUNDS, sudden: room.round > ROUNDS,
    prompt: PROMPTS[room.prompt].q, endsAt, ms: ROUND_MS,
  }));
  room.timer = setTimeout(() => reveal(room), ROUND_MS);
}

function reveal(room) {
  clearTimeout(room.timer);
  room.state = 'reveal';
  const [a, b] = room.answers;
  const clash = a && b && a.id === b.id;
  const dmg = [clash ? 0 : a?.dmg ?? 0, clash ? 0 : b?.dmg ?? 0];
  room.hp[1] = Math.max(0, room.hp[1] - dmg[0]);
  room.hp[0] = Math.max(0, room.hp[0] - dmg[1]);
  const results = room.answers.map((x, i) => x ? { text: x.text, display: x.display, tier: x.tier, name: x.name, dmg: dmg[i] } : null);
  each(room, (p) => send(p.ws, { t: 'reveal', results, clash, hp: room.hp, rarest: rarest(room.prompt) }));
  room.timer = setTimeout(() => nextRound(room), REVEAL_MS);
}

function endMatch(room) {
  room.state = 'over';
  const [h0, h1] = room.hp;
  each(room, (p) => send(p.ws, { t: 'over', winner: h0 === h1 ? -1 : h0 > h1 ? 0 : 1, hp: room.hp }));
}

function onMessage(ws, msg) {
  const name = String(msg.name || 'Player').slice(0, 16);
  if (msg.t === 'create') {
    const room = { code: newCode(), players: [{ ws, name }, null], state: 'lobby' };
    rooms.set(room.code, room);
    ws.room = room; ws.idx = 0;
    return lobby(room);
  }
  if (msg.t === 'join') {
    const room = rooms.get(String(msg.code || '').toUpperCase().trim());
    if (!room) return send(ws, { t: 'error', msg: 'No room with that code.' });
    const slot = room.players.findIndex((p) => !p);
    if (slot < 0 || room.state !== 'lobby') return send(ws, { t: 'error', msg: 'Room is full.' });
    room.players[slot] = { ws, name };
    ws.room = room; ws.idx = slot;
    lobby(room);
    return startMatch(room);
  }
  const room = ws.room;
  if (!room) return;
  if (msg.t === 'answer' && room.state === 'round' && !room.answers[ws.idx]) {
    const text = String(msg.text || '').slice(0, 60);
    const hit = judge(room.prompt, text);
    if (!hit) return send(ws, { t: 'reject', text });
    room.answers[ws.idx] = { ...hit, text };
    send(ws, { t: 'locked', who: ws.idx, text, display: hit.display });
    send(room.players[1 - ws.idx]?.ws, { t: 'locked', who: ws.idx });
    if (room.answers.every(Boolean)) reveal(room);
  }
  if (msg.t === 'rematch' && room.state === 'over') {
    room.rematch.add(ws.idx);
    each(room, (p) => send(p.ws, { t: 'rematch', ready: [...room.rematch] }));
    if (room.rematch.size === 2) startMatch(room);
  }
}

const wss = new WebSocketServer({ server });
wss.on('connection', (ws) => {
  ws.on('message', (raw) => { try { onMessage(ws, JSON.parse(raw)); } catch {} });
  ws.on('close', () => {
    const room = ws.room;
    if (!room) return;
    clearTimeout(room.timer);
    room.players[ws.idx] = null;
    const other = room.players[1 - ws.idx];
    if (!other) return rooms.delete(room.code);
    send(other.ws, { t: 'left' });
    room.state = 'lobby';
    lobby(room);
  });
});

server.listen(PORT, () => console.log(`Clashion on http://localhost:${PORT}`));
