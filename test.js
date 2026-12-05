import assert from 'node:assert/strict';
import { PROMPTS } from './src/game/prompts.js';
import { judge, normalize } from './src/game/match.js';
import { createRoom } from './src/game/engine.js';

const P = (q) => PROMPTS.find((p) => p.q === q);
const tier = (q, text) => judge(P(q), text)?.tier ?? null;

// Prompt data: every prompt needs Common and Mythic answers, and no alias may point at two answers.
for (const p of PROMPTS) {
  assert.ok(p.tiers.length === 5 && p.tiers[0].length && p.tiers[4].length, `${p.q}: needs 5 tiers with Common and Mythic filled`);
  const seen = new Map();
  for (const a of p.tiers.flat()) for (const al of a.split('|')) {
    const k = normalize(al, p.strip), id = a.split('|')[0];
    assert.ok(!seen.has(k) || seen.get(k) === id, `${p.q}: "${al}" collides with "${seen.get(k)}"`);
    seen.set(k, id);
  }
}

// Matching
assert.equal(tier('Name a marsupial', 'Kangaroo'), 0);
assert.equal(tier('Name a marsupial', 'kangaroos'), 0);
assert.equal(tier('Name a marsupial', 'Thylacine'), 4);
assert.equal(tier('Name a marsupial', 'thylacene'), 4);       // typo
assert.equal(tier('Name a marsupial', 'dog'), null);
assert.equal(tier('Name a Beatles song', "Octopus's Garden"), 2);
assert.equal(tier('Name a Beatles song', 'ob-la-di, ob-la-da'), 2);
assert.equal(tier('Name a Pixar feature film', 'WALL-E'), 1);
assert.equal(tier('Name a Pixar feature film', 'Toy Story 3'), 1);
assert.equal(tier('Name a Pixar feature film', 'Toy Story'), 0);
assert.equal(tier('Name a Pixar feature film', 'Shrek'), null);
assert.equal(tier('Name a type of cloud', 'Noctilucent'), 4);
assert.equal(tier('Name a type of cloud', 'Japan'), null);
assert.equal(tier('Name a Star Wars character (films or live-action series)', 'Obi-Wan Kenobi'), 1);
assert.equal(judge(P('Name a mammal that lives in the ocean'), 'Orca').id, judge(P('Name a mammal that lives in the ocean'), 'Killer Whale').id);

// Autocorrect: typos, swapped letters and cut-off words snap to the answer
const pixar = (t) => judge(P('Name a Pixar feature film'), t);
assert.equal(pixar('ratatoullie').display, 'Ratatouille');
assert.equal(pixar('ratatoullie').corrected, true);
assert.equal(pixar('Ratatouille').corrected, false);
assert.equal(tier('Name a marsupial', 'kangeroo'), 0);
assert.equal(tier('Name a marsupial', 'kanagroo'), 0);              // swapped letters
assert.equal(judge(P('Name a Harry Potter character (books or films)'), 'dumbled').display, 'Dumbledore'); // cut off
console.log('matching ok');

// Match engine
const answersFor = (q) => { const p = PROMPTS.find((x) => x.q === q); return p.tiers.map((t) => t.map((a) => a.split('|')[0])); };
function harness(size) {
  const inbox = Array.from({ length: size }, () => []);
  const room = createRoom('TEST', size, (idx, msg) => inbox[idx].push(msg), async (n) => [...PROMPTS].sort(() => Math.random() - 0.5).slice(0, n));
  const wait = (idx, t) => new Promise((r) => { const iv = setInterval(() => { const k = inbox[idx].findIndex((x) => x.t === t); if (k >= 0) { clearInterval(iv); r(inbox[idx].splice(k, 1)[0]); } }, 20); });
  for (let i = 0; i < size; i++) room.join(i, 'P' + i);
  return { room, wait };
}

{ // 1v1: Mythic vs Common, plus a rejected answer
  const { room, wait } = harness(2);
  const rd = await wait(0, 'round');
  assert.equal(rd.ms, 15000);
  const a = answersFor(rd.prompt);
  room.handle(0, { t: 'answer', text: 'zzzz not real' });
  await wait(0, 'reject');
  room.handle(0, { t: 'answer', text: a[4][0] + 'x' });             // typo: suggested, not locked yet
  const sug = await wait(0, 'suggest');
  assert.equal(sug.typed, a[4][0] + 'x');
  assert.equal(normalize(sug.answer), normalize(a[4][0]));
  room.handle(0, { t: 'answer', text: sug.answer });                // Enter again confirms
  assert.equal((await wait(0, 'locked')).text, sug.answer);
  room.handle(1, { t: 'answer', text: a[0][0] });
  assert.deepEqual((await wait(1, 'reveal')).hp, [140, 50]);
  room.leave(1);
  await wait(0, 'left');
  console.log('1v1 ok');
}

{ // 2v2: team A (0,2) vs team B (1,3). Cross-team clash and in-team duplicate both deal 0.
  const { room, wait } = harness(4);
  const a = answersFor((await wait(0, 'round')).prompt);
  room.handle(0, { t: 'answer', text: a[4][0] });   // A: mythic 100
  room.handle(2, { t: 'answer', text: a[0][0] });   // A: common, clashes with slot 1
  room.handle(1, { t: 'answer', text: a[0][0] });   // B: common, clash
  const mate = await wait(2, 'locked');               // teammate sees slot 0's text
  assert.equal(mate.who, 0); assert.ok(mate.text);
  const foe = await wait(1, 'locked');                // opponent does not
  assert.equal(foe.text, undefined);
  room.handle(3, { t: 'answer', text: a[1][0] });   // B: uncommon 30
  const rev = await wait(0, 'reveal');
  assert.deepEqual(rev.hp, [300 - 30, 300 - 100]);
  assert.ok(rev.results[2].clash && rev.results[1].clash);
  console.log('2v2 ok');
}
{ // AI judge: an unlisted answer is accepted with the judge's tier; a list answer still locks while a check is pending
  const inbox = [[], []];
  const releases = [];
  const room = createRoom('AI', 2, (i, m) => inbox[i].push(m), async (n) => PROMPTS.slice(0, n),
    (p, text) => new Promise((r) => releases.push(() => r(text === 'zz valid' ? { answer: 'zz valid', tier: 3 } : null))));
  const wait = (idx, t) => new Promise((r) => { const iv = setInterval(() => { const k = inbox[idx].findIndex((x) => x.t === t); if (k >= 0) { clearInterval(iv); r(inbox[idx].splice(k, 1)[0]); } }, 20); });
  room.join(0, 'A'); room.join(1, 'B');
  const first = PROMPTS[0].tiers[0][0].split('|')[0];
  await wait(0, 'round');
  room.handle(0, { t: 'answer', text: 'zz valid' });
  await wait(0, 'checking');
  room.handle(1, { t: 'answer', text: 'nope nope' });
  await wait(1, 'checking');
  room.handle(1, { t: 'answer', text: first });          // list answer while pending: locks now
  assert.equal((await wait(1, 'locked')).who, 1);
  releases.forEach((f) => f());
  let lock;
  do lock = await wait(0, 'locked'); while (lock.who !== 0);
  assert.equal(lock.text, 'Zz Valid');
  const rev = await wait(0, 'reveal');
  assert.equal(rev.results[0].tier, 3);
  console.log('ai judge ok');
}
{ // Buzzer: an unconfirmed suggestion still counts when time runs out
  const realTimeout = setTimeout;
  globalThis.setTimeout = (f, ms, ...r) => realTimeout(f, ms === 15000 ? 100 : ms, ...r);
  const { room, wait } = harness(2);
  const a = answersFor((await wait(0, 'round')).prompt);
  room.handle(0, { t: 'answer', text: a[4][0] + 'x' });
  await wait(0, 'suggest');
  const rev = await wait(0, 'reveal');
  globalThis.setTimeout = realTimeout;
  assert.equal(normalize(rev.results[0].text), normalize(a[4][0]));
  assert.equal(rev.results[1], null);
  console.log('buzzer ok');
}
process.exit(0);
