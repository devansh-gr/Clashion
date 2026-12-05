// Match engine. Runs in the host's browser. send(idx, msg) delivers to a player.
import { PROMPTS } from './prompts.js';
import { judge, rarest } from './match.js';

export const HP = 300, ROUNDS = 7, ROUND_MS = 30000, REVEAL_MS = 6000, START_MS = 3000;

function shuffled(n) {
  const a = [...Array(n).keys()];
  for (let i = n - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

export function createRoom(code, send) {
  const room = { code, names: [null, null], state: 'lobby' };
  const all = (msg) => [0, 1].forEach((i) => room.names[i] !== null && send(i, msg));

  const lobby = () => [0, 1].forEach((i) => room.names[i] !== null && send(i, { t: 'room', code, you: i, names: room.names }));

  function startMatch() {
    Object.assign(room, { hp: [HP, HP], round: 0, order: shuffled(PROMPTS.length), rematch: new Set(), state: 'starting' });
    all({ t: 'start', hp: room.hp, maxHp: HP, rounds: ROUNDS, inMs: START_MS });
    room.timer = setTimeout(nextRound, START_MS);
  }

  function nextRound() {
    const tied = room.hp[0] === room.hp[1];
    if (room.hp.some((h) => h <= 0) || (room.round >= ROUNDS && !tied) || room.round >= PROMPTS.length) return endMatch();
    room.prompt = room.order[room.round++];
    room.answers = [null, null];
    room.state = 'round';
    all({ t: 'round', n: room.round, total: ROUNDS, sudden: room.round > ROUNDS, prompt: PROMPTS[room.prompt].q, ms: ROUND_MS });
    room.timer = setTimeout(reveal, ROUND_MS);
  }

  function reveal() {
    clearTimeout(room.timer);
    room.state = 'reveal';
    const [a, b] = room.answers;
    const clash = a && b && a.id === b.id;
    const dmg = [clash ? 0 : a?.dmg ?? 0, clash ? 0 : b?.dmg ?? 0];
    room.hp[1] = Math.max(0, room.hp[1] - dmg[0]);
    room.hp[0] = Math.max(0, room.hp[0] - dmg[1]);
    const results = room.answers.map((x, i) => x ? { text: x.text, tier: x.tier, dmg: dmg[i] } : null);
    all({ t: 'reveal', results, clash, hp: room.hp, rarest: rarest(room.prompt) });
    room.timer = setTimeout(nextRound, REVEAL_MS);
  }

  function endMatch() {
    room.state = 'over';
    const [h0, h1] = room.hp;
    all({ t: 'over', winner: h0 === h1 ? -1 : h0 > h1 ? 0 : 1, hp: room.hp });
  }

  return {
    join(idx, name) {
      room.names[idx] = String(name || 'Player').slice(0, 16);
      lobby();
      if (room.names.every((n) => n !== null)) startMatch();
    },
    leave(idx) {
      clearTimeout(room.timer);
      room.names[idx] = null;
      send(1 - idx, { t: 'left' });
      room.state = 'lobby';
      lobby();
    },
    handle(idx, msg) {
      if (msg.t === 'answer' && room.state === 'round' && !room.answers[idx]) {
        const text = String(msg.text || '').slice(0, 60);
        const hit = judge(room.prompt, text);
        if (!hit) return send(idx, { t: 'reject', text });
        room.answers[idx] = { ...hit, text: hit.display };
        send(idx, { t: 'locked', who: idx, text: hit.display, typed: hit.corrected ? text : null });
        send(1 - idx, { t: 'locked', who: idx });
        if (room.answers.every(Boolean)) reveal();
      }
      if (msg.t === 'rematch' && room.state === 'over') {
        room.rematch.add(idx);
        all({ t: 'rematch', ready: [...room.rematch] });
        if (room.rematch.size === 2) startMatch();
      }
    },
  };
}
