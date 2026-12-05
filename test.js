import assert from 'node:assert/strict';
import { PROMPTS } from './src/game/prompts.js';
import { judge, normalize } from './src/game/match.js';
import { createRoom } from './src/game/engine.js';

const P = (q) => PROMPTS.findIndex((p) => p.q === q);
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
assert.equal(tier('Name a country that shares a land border with China', 'Tajikistan'), 4);
assert.equal(tier('Name a country that shares a land border with China', 'Japan'), null);
assert.equal(tier('Name a Star Wars character (films or live-action series)', 'Obi-Wan Kenobi'), 1);
assert.equal(judge(P('Name a NATO member country'), 'UK').id, judge(P('Name a NATO member country'), 'United Kingdom').id);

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
  const room = createRoom('TEST', size, (idx, msg) => inbox[idx].push(msg));
  const wait = (idx, t) => new Promise((r) => { const iv = setInterval(() => { const k = inbox[idx].findIndex((x) => x.t === t); if (k >= 0) { clearInterval(iv); r(inbox[idx].splice(k, 1)[0]); } }, 20); });
  for (let i = 0; i < size; i++) room.join(i, 'P' + i);
  return { room, wait };
}

{ // 1v1: Mythic vs Common, plus a rejected answer
  const { room, wait } = harness(2);
  const rd = await wait(0, 'round');
  assert.equal(rd.ms, 30000);
  const a = answersFor(rd.prompt);
  room.handle(0, { t: 'answer', text: 'zzzz not real' });
  await wait(0, 'reject');
  room.handle(0, { t: 'answer', text: a[4][0] + 'x' });             // typo: autocorrected
  const own = await wait(0, 'locked');
  assert.equal(own.typed, a[4][0] + 'x');
  room.handle(1, { t: 'answer', text: a[0][0] });
  assert.deepEqual((await wait(1, 'reveal')).hp, [290, 200]);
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
  assert.deepEqual(rev.hp, [600 - 30, 600 - 100]);
  assert.ok(rev.results[2].clash && rev.results[1].clash);
  console.log('2v2 ok');
}

{ // AI judge: off-list answers go to the AI; list answers never do; AI outage falls back to the list
  const box = [[], []];
  const asked = [];
  let down = false;
  const aiJudge = async (prompt, answer) => {
    asked.push(answer);
    await new Promise((ok) => setTimeout(ok, 50));
    if (down) throw new Error('offline');
    return answer === 'Sir Nobody' ? { valid: false } : { valid: true, answer: 'Made Up Answer', tier: 3 };
  };
  const r = createRoom('AI', 2, (i, m) => box[i].push(m), { aiJudge });
  const w = (i, t) => new Promise((ok) => { const iv = setInterval(() => { const k = box[i].findIndex((x) => x.t === t); if (k >= 0) { clearInterval(iv); ok(box[i].splice(k, 1)[0]); } }, 10); });
  r.join(0, 'A'); r.join(1, 'B');
  const a = answersFor((await w(0, 'round')).prompt);

  r.handle(0, { t: 'answer', text: 'Sir Nobody' });
  assert.equal((await w(0, 'checking')).text, 'Sir Nobody');
  r.handle(0, { t: 'answer', text: 'spam while checking' });      // ignored until the AI answers
  assert.equal((await w(0, 'reject')).text, 'Sir Nobody');
  r.handle(0, { t: 'answer', text: 'made up answr' });
  const lk = await w(0, 'locked');
  assert.equal(lk.text, 'Made Up Answer');
  assert.equal(lk.typed, 'made up answr');
  r.handle(1, { t: 'answer', text: a[0][0] });                      // on the list: no AI call
  const rv = await w(1, 'reveal');
  assert.deepEqual(asked, ['Sir Nobody', 'made up answr']);
  assert.equal(rv.results[0].tier, 3);
  assert.equal(rv.results[0].dmg, 85);

  down = true;
  const a2 = answersFor((await w(0, 'round')).prompt);
  box[0] = box[0].filter((m) => m.t !== 'locked');                // drop round 1 leftovers
  r.handle(0, { t: 'answer', text: a2[4][0] + 'x' });               // typo, AI down -> autocorrect
  assert.equal((await w(0, 'locked')).typed, a2[4][0] + 'x');
  r.handle(1, { t: 'answer', text: 'zzzz not real' });
  assert.equal((await w(1, 'reject')).offline, true);
  r.leave(1);
  console.log('ai judge ok');
}
process.exit(0);
