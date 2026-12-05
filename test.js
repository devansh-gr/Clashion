import assert from 'node:assert/strict';
import { PROMPTS } from './public/prompts.js';
import { judge } from './public/match.js';
import { createRoom } from './public/game.js';

const P = (q) => PROMPTS.findIndex((p) => p.q === q);
const tier = (q, text) => judge(P(q), text)?.tier ?? null;

// Matching
assert.equal(tier('Name a fruit', 'Apple'), 0);
assert.equal(tier('Name a fruit', 'grapes'), 0);
assert.equal(tier('Name a fruit', 'Durian'), 4);
assert.equal(tier('Name a fruit', 'duriann'), 4);           // typo
assert.equal(tier('Name a fruit', 'car'), null);
assert.equal(tier('Name a superhero', 'Spider-Man'), 0);
assert.equal(tier('Name a superhero', 'spiderman'), 0);
assert.equal(tier('Name a programming language', 'C++'), 0);
assert.equal(tier('Name a programming language', 'C#'), 1);
assert.equal(tier('Name a programming language', 'C'), 0);
assert.equal(tier('Name an ocean or sea', 'The Sea of Okhotsk'), 4);
assert.equal(tier('Name an ocean or sea', 'Pacific Ocean'), 0);
assert.equal(tier('Name a Shakespeare play', 'The Tempest'), 2);
assert.equal(tier('Name a cheese', 'Gruyère'), 3);
assert.equal(judge(P('Name a dog breed'), 'Lab').id, judge(P('Name a dog breed'), 'Labrador Retriever').id);
console.log('matching ok');

// One round through the match engine
const inbox = [[], []];
const room = createRoom('TEST', (idx, msg) => inbox[idx].push(msg));
const wait = (idx, t) => new Promise((r) => { const iv = setInterval(() => { const k = inbox[idx].findIndex((x) => x.t === t); if (k >= 0) { clearInterval(iv); r(inbox[idx].splice(k, 1)[0]); } }, 20); });

room.join(0, 'A');
room.join(1, 'B');
const round = await wait(0, 'round');
const idx = PROMPTS.findIndex((p) => p.q === round.prompt);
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
