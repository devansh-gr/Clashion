// Match engine. Runs in the host's browser. send(idx, msg) delivers to a player.
// size 2 = 1v1, size 4 = 2v2. Team of slot i is i % 2. Each team shares one HP pool.
import { PROMPTS } from './prompts.js';
import { judge, lookup, fromAI, rarest } from './match.js';

export const HP_PER_PLAYER = 300, ROUNDS = 7, ROUND_MS = 30000, REVEAL_MS = 6500, START_MS = 3000;
export const team = (i) => i % 2;

function shuffled(n) {
  const a = [...Array(n).keys()];
  for (let i = n - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

// aiJudge(promptText, answer) -> Promise<{ valid, answer, tier }>. Optional:
// without it, answers are checked against the lists with autocorrect only.
export function createRoom(code, size, send, { aiJudge } = {}) {
  const maxHp = HP_PER_PLAYER * size / 2;
  const room = { code, size, names: Array(size).fill(null), state: 'lobby', checking: Array(size).fill(false) };
  const players = () => room.names.map((n, i) => (n === null ? -1 : i)).filter((i) => i >= 0);
  const all = (msg) => players().forEach((i) => send(i, msg));
  const lobby = () => players().forEach((i) => send(i, { t: 'room', code, size, you: i, names: room.names }));

  function startMatch() {
    Object.assign(room, { hp: [maxHp, maxHp], round: 0, order: shuffled(PROMPTS.length), rematch: new Set(), state: 'starting' });
    all({ t: 'start', hp: room.hp, maxHp, rounds: ROUNDS, inMs: START_MS });
    room.timer = setTimeout(nextRound, START_MS);
  }

  function nextRound() {
    const tied = room.hp[0] === room.hp[1];
    if (room.hp.some((h) => h <= 0) || (room.round >= ROUNDS && !tied) || room.round >= PROMPTS.length) return endMatch();
    room.prompt = room.order[room.round++];
    room.answers = Array(size).fill(null);
    room.checking = Array(size).fill(false);
    room.state = 'round';
    all({ t: 'round', n: room.round, total: ROUNDS, sudden: room.round > ROUNDS, prompt: PROMPTS[room.prompt].q, ms: ROUND_MS });
    room.timer = setTimeout(reveal, ROUND_MS);
  }

  function reveal() {
    clearTimeout(room.timer);
    room.state = 'reveal';
    const ids = [new Set(), new Set()];
    room.answers.forEach((a, i) => a && ids[team(i)].add(a.id));
    const clashed = new Set([...ids[0]].filter((id) => ids[1].has(id)));
    const used = [new Set(), new Set()];
    const results = room.answers.map((a, i) => {
      if (!a) return null;
      const clash = clashed.has(a.id), dupe = used[team(i)].has(a.id);
      used[team(i)].add(a.id);
      return { text: a.text, tier: a.tier, dmg: clash || dupe ? 0 : a.dmg, clash, dupe };
    });
    const dealt = [0, 0];
    results.forEach((r, i) => r && (dealt[team(i)] += r.dmg));
    room.hp = [Math.max(0, room.hp[0] - dealt[1]), Math.max(0, room.hp[1] - dealt[0])];
    all({ t: 'reveal', results, hp: room.hp, rarest: rarest(room.prompt) });
    room.timer = setTimeout(nextRound, REVEAL_MS);
  }

  function endMatch() {
    room.state = 'over';
    const [h0, h1] = room.hp;
    all({ t: 'over', winner: h0 === h1 ? -1 : h0 > h1 ? 0 : 1, hp: room.hp });
  }

  function settle(idx, text, hit, offline = false) {
    if (!hit) return send(idx, { t: 'reject', text, offline });
    room.answers[idx] = { ...hit, text: hit.display };
    // Teammates see the (corrected) answer; opponents only see that you locked in.
    // The player who typed it also sees what was corrected.
    const typed = hit.corrected ? text : null;
    players().forEach((i) => send(i, team(i) !== team(idx) ? { t: 'locked', who: idx }
      : i === idx ? { t: 'locked', who: idx, text: hit.display, typed } : { t: 'locked', who: idx, text: hit.display }));
    if (players().every((i) => room.answers[i])) reveal();
  }

  return {
    freeSlot: () => (room.state === 'lobby' ? room.names.indexOf(null) : -1),
    join(idx, name) {
      room.names[idx] = String(name || 'Player').slice(0, 16);
      lobby();
      if (room.names.every((n) => n !== null)) startMatch();
    },
    leave(idx) {
      clearTimeout(room.timer);
      const who = room.names[idx];
      room.names[idx] = null;
      room.state = 'lobby';
      all({ t: 'left', name: who });
      lobby();
    },
    handle(idx, msg) {
      if (msg.t === 'answer' && room.state === 'round' && !room.answers[idx] && !room.checking[idx]) {
        const text = String(msg.text || '').trim().slice(0, 60);
        if (!text) return;
        const exact = lookup(room.prompt, text);
        if (exact || !aiJudge) return settle(idx, text, exact || judge(room.prompt, text));
        // Not on the list: ask the AI. If the AI can't be reached, fall back to autocorrect.
        const { round, prompt } = room;
        room.checking[idx] = true;
        send(idx, { t: 'checking', text });
        aiJudge(PROMPTS[prompt].q, text)
          .then((ai) => ({ hit: fromAI(prompt, text, ai) }), () => ({ hit: judge(prompt, text), offline: true }))
          .then(({ hit, offline }) => {
            if (room.round !== round || room.state !== 'round') return;
            room.checking[idx] = false;
            settle(idx, text, hit, offline);
          });
      }
      if (msg.t === 'rematch' && room.state === 'over') {
        room.rematch.add(idx);
        all({ t: 'rematch', ready: [...room.rematch] });
        if (room.rematch.size === size) startMatch();
      }
    },
  };
}
