// Match engine. Runs on the server only, so no client ever sees answer lists.
// send(idx, msg) delivers to a player. getPrompts(n) resolves to n prompt objects.
// aiJudge(prompt, text) (optional) resolves to { answer, tier } or null for answers not on the list.
// size 2 = 1v1, size 4 = 2v2. Team of slot i is i % 2. Each team shares one HP pool.
import { judge, rarest, addAnswer, normalize } from './match.js';
import { team, ELEMENTS } from './tiers.js';

export const HP_PER_PLAYER = 150, ROUNDS = 7, ROUND_MS = 30000, REVEAL_MS = 6500, START_MS = 3000;
export { team };

const AI_TRIES = 3; // AI checks per player per round

export function createRoom(code, size, send, getPrompts, aiJudge) {
  const maxHp = HP_PER_PLAYER * size / 2;
  const room = { code, size, names: Array(size).fill(null), els: Array(size).fill('fire'), state: 'lobby' };
  const players = () => room.names.map((n, i) => (n === null ? -1 : i)).filter((i) => i >= 0);
  const all = (msg) => players().forEach((i) => send(i, msg));
  const lobby = () => players().forEach((i) => send(i, { t: 'room', code, size, you: i, names: room.names, els: room.els }));

  async function startMatch() {
    Object.assign(room, { hp: [maxHp, maxHp], round: 0, prompts: [], rematch: new Set(), state: 'starting' });
    all({ t: 'start', hp: room.hp, maxHp, rounds: ROUNDS, inMs: START_MS });
    const prompts = await getPrompts(ROUNDS + 5); // extras for sudden death
    if (room.state !== 'starting') return; // someone left while loading
    room.prompts = prompts;
    room.timer = setTimeout(nextRound, START_MS);
  }

  function nextRound() {
    const tied = room.hp[0] === room.hp[1];
    if (room.hp.some((h) => h <= 0) || (room.round >= ROUNDS && !tied) || room.round >= room.prompts.length) return endMatch();
    room.prompt = room.prompts[room.round++];
    room.answers = Array(size).fill(null);
    room.aiTries = Array(size).fill(0);
    room.pending = Array(size).fill(false);
    room.suggested = Array(size).fill(null); // corrected answer waiting for the player to confirm
    room.rejected = new Set();
    room.state = 'round';
    all({ t: 'round', n: room.round, total: ROUNDS, sudden: room.round > ROUNDS, prompt: room.prompt.q, ms: ROUND_MS });
    room.timer = setTimeout(reveal, ROUND_MS);
  }

  function reveal() {
    clearTimeout(room.timer);
    room.state = 'reveal';
    // A correction the player never confirmed still counts at the buzzer.
    room.answers = room.answers.map((a, i) => a || room.suggested[i]);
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

  // Like Krillion: an exact answer (ignoring case, accents, punctuation, plurals)
  // locks in. A typo or an AI-corrected answer is only suggested; the player
  // confirms it by submitting again, or edits it.
  async function answer(idx, text) {
    const p = room.prompt;
    let hit = judge(p, text);
    const key = normalize(text);
    // Not on the list: ask the AI. While one AI check is pending, other off-list guesses are rejected.
    if (!hit && aiJudge && key && !room.pending[idx] && room.aiTries[idx] < AI_TRIES && !room.rejected.has(key)) {
      room.aiTries[idx]++;
      room.pending[idx] = true;
      send(idx, { t: 'checking', text });
      const v = await aiJudge(p, text).catch(() => null);
      room.pending[idx] = false;
      if (room.prompt !== p || room.state !== 'round' || room.answers[idx]) return;
      if (v) {
        addAnswer(p, v.answer, v.tier);
        // Typed exactly what the AI accepted: lock. Otherwise suggest the AI's answer.
        const exact = judge(p, text);
        const ai = judge(p, v.answer);
        hit = exact && !exact.corrected ? exact : ai && { ...ai, corrected: true };
      } else room.rejected.add(key);
    }
    if (!hit) return send(idx, { t: 'reject', text });
    if (hit.corrected) {
      room.suggested[idx] = { ...hit, text: hit.display };
      return send(idx, { t: 'suggest', typed: text, answer: hit.display });
    }
    lock(idx, hit);
  }

  function lock(idx, hit) {
    room.answers[idx] = { ...hit, text: hit.display };
    room.suggested[idx] = null;
    // Teammates see the answer; opponents only see that you locked in.
    players().forEach((i) => send(i, team(i) !== team(idx) ? { t: 'locked', who: idx }
      : { t: 'locked', who: idx, text: hit.display }));
    if (players().every((i) => room.answers[i])) reveal();
  }

  return {
    freeSlot: () => (room.state === 'lobby' ? room.names.indexOf(null) : -1),
    empty: () => room.names.every((n) => n === null),
    join(idx, name, el) {
      room.names[idx] = String(name || 'Player').slice(0, 16);
      room.els[idx] = ELEMENTS.includes(el) ? el : ELEMENTS[idx % ELEMENTS.length];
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
      if (msg.t === 'answer' && room.state === 'round' && !room.answers[idx]) {
        const text = String(msg.text || '').slice(0, 60);
        return answer(idx, text);
      }
      if (msg.t === 'rematch' && room.state === 'over') {
        room.rematch.add(idx);
        all({ t: 'rematch', ready: [...room.rematch] });
        if (room.rematch.size === size) startMatch();
      }
    },
  };
}
