// Cloudflare Worker: authoritative game server. Answers never leave this server.
// Room: one Durable Object per room code, runs the match engine over WebSockets.
// Pool: one Durable Object holding every prompt in SQLite. It refills itself with OpenAI
// when fresh (never played) prompts run low, capped per day to keep costs down.
import { DurableObject } from 'cloudflare:workers';
import { createRoom } from '../src/game/engine.js';
import { normalize } from '../src/game/match.js';
import { PROMPTS } from '../src/game/prompts.js';
import { generateBatch } from './generate.js';

const FRESH_TARGET = 30;  // keep this many never-played prompts ready
const DAILY_BATCHES = 10; // cost cap: at most 10 OpenAI batches (~8 prompts each) per day
const pool = (env) => env.POOL.get(env.POOL.idFromName('main'));

export class Pool extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec('CREATE TABLE IF NOT EXISTS prompts (id INTEGER PRIMARY KEY, key TEXT UNIQUE, q TEXT, data TEXT, plays INTEGER DEFAULT 0, created INTEGER)');
    if (this.count() === 0) this.insert(PROMPTS);
  }

  count(where = '') { return this.sql.exec(`SELECT COUNT(*) AS n FROM prompts ${where}`).one().n; }

  insert(list) {
    for (const p of list) {
      this.sql.exec('INSERT OR IGNORE INTO prompts (key, q, data, created) VALUES (?, ?, ?, ?)',
        normalize(p.q), p.q, JSON.stringify({ q: p.q, tiers: p.tiers, strip: p.strip }), Date.now());
    }
  }

  // Least-played first, so new prompts show up in the very next matches.
  async take(n) {
    const rows = this.sql.exec('SELECT id, data FROM prompts ORDER BY plays ASC, RANDOM() LIMIT ?', n).toArray();
    for (const r of rows) this.sql.exec('UPDATE prompts SET plays = plays + 1 WHERE id = ?', r.id);
    if (this.count('WHERE plays = 0') < FRESH_TARGET && !(await this.ctx.storage.getAlarm())) {
      await this.ctx.storage.setAlarm(Date.now());
    }
    return rows.map((r) => JSON.parse(r.data));
  }

  async alarm() {
    const day = new Date().toISOString().slice(0, 10);
    const used = (await this.ctx.storage.get('day')) === day ? await this.ctx.storage.get('batches') : 0;
    if (used >= DAILY_BATCHES || !this.env.OPENAI_API_KEY) return;
    await this.ctx.storage.put({ day, batches: used + 1 });
    const existing = this.sql.exec('SELECT q FROM prompts ORDER BY id DESC LIMIT 150').toArray().map((r) => r.q);
    try {
      const { prompts, usage } = await generateBatch(this.env.OPENAI_API_KEY, existing, 8);
      this.insert(prompts);
      console.log(`pool +${prompts.length} prompts, tokens ${usage.in}/${usage.out}`);
    } catch (e) {
      console.log('generate failed:', e.message);
    }
    if (this.count('WHERE plays = 0') < FRESH_TARGET) await this.ctx.storage.setAlarm(Date.now() + 5000);
  }

  async stats() {
    return { total: this.count(), fresh: this.count('WHERE plays = 0'), batchesToday: (await this.ctx.storage.get('batches')) ?? 0 };
  }
}

export class Room extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.engine = null;
    this.sockets = [];
  }

  isFree() { return !this.engine || this.engine.empty(); }

  async fetch(req) {
    const url = new URL(req.url);
    const [client, ws] = Object.values(new WebSocketPair());
    ws.accept();
    const reply = new Response(null, { status: 101, webSocket: client });

    if (url.searchParams.get('create')) {
      const size = url.searchParams.get('size') === '4' ? 4 : 2;
      this.sockets = [];
      this.engine = createRoom(url.searchParams.get('code'), size,
        (i, m) => { try { this.sockets[i]?.send(JSON.stringify(m)); } catch {} },
        (n) => pool(this.env).take(n));
    }
    const slot = this.engine ? this.engine.freeSlot() : -1;
    if (slot < 0) {
      ws.send(JSON.stringify({ t: 'error', msg: this.engine ? 'That room is full or already playing.' : 'No room with that code.' }));
      ws.close(1000, 'rejected');
      return reply;
    }
    this.sockets[slot] = ws;
    ws.addEventListener('message', (e) => { try { this.engine?.handle(slot, JSON.parse(e.data)); } catch {} });
    ws.addEventListener('close', () => {
      if (this.sockets[slot] !== ws) return;
      this.sockets[slot] = null;
      this.engine.leave(slot);
      if (this.engine.empty()) this.engine = null;
    });
    this.engine.join(slot, url.searchParams.get('name'));
    return reply;
  }
}

const newCode = () => Array.from({ length: 4 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ'[Math.random() * 24 | 0]).join('');

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname === '/stats') return Response.json(await pool(env).stats(), { headers: { 'Access-Control-Allow-Origin': '*' } });
    if (url.pathname !== '/ws' || req.headers.get('Upgrade') !== 'websocket') return new Response('Clashion game server');

    let code = (url.searchParams.get('code') || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
    if (url.searchParams.get('create')) {
      for (let i = 0; i < 10; i++) { code = newCode(); if (await env.ROOM.get(env.ROOM.idFromName(code)).isFree()) break; }
    }
    if (code.length !== 4) return new Response('Bad room code', { status: 400 });
    url.searchParams.set('code', code);
    return env.ROOM.get(env.ROOM.idFromName(code)).fetch(new Request(url, req));
  },
};
