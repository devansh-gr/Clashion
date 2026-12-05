import assert from 'node:assert/strict';
import { PROMPTS } from './public/prompts.js';
import { judge, normalize } from './public/match.js';
import { createRoom } from './public/game.js';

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

// One round through the match engine
const inbox = [[], []];
const room = createRoom('TEST', (idx, msg) => inbox[idx].push(msg));
const wait = (idx, t) => new Promise((r) => { const iv = setInterval(() => { const k = inbox[idx].findIndex((x) => x.t === t); if (k >= 0) { clearInterval(iv); r(inbox[idx].splice(k, 1)[0]); } }, 20); });

room.join(0, 'A');
room.join(1, 'B');
const round = await wait(0, 'round');
const idx = PROMPTS.findIndex((p) => p.q === round.prompt);
assert.equal(round.ms, 30000);
const common = PROMPTS[idx].tiers[0][0].split('|')[0];
const mythic = PROMPTS[idx].tiers[4][0].split('|')[0];
room.handle(0, { t: 'answer', text: 'zzzz not real' });
await wait(0, 'reject');
room.handle(0, { t: 'answer', text: mythic });
room.handle(1, { t: 'answer', text: common });
const rev = await wait(1, 'reveal');
assert.deepEqual(rev.hp, [290, 200]);
room.leave(1);
assert.equal((await wait(0, 'left')).t, 'left');
console.log('engine round ok');
process.exit(0);
