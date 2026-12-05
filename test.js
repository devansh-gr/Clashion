import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import WebSocket from 'ws';
import { PROMPTS } from './prompts.js';
import { judge } from './match.js';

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

// One live round over WebSocket
const srv = spawn('node', ['server.js'], { env: { ...process.env, PORT: '3999' } });
await new Promise((r) => srv.stdout.once('data', r));
const open = () => new Promise((r) => { const w = new WebSocket('ws://localhost:3999'); w.msgs = []; w.on('message', (d) => w.msgs.push(JSON.parse(d))); w.on('open', () => r(w)); });
const wait = (w, t) => new Promise((r) => { const iv = setInterval(() => { const m = w.msgs.find((x) => x.t === t); if (m) { clearInterval(iv); w.msgs = w.msgs.filter((x) => x !== m); r(m); } }, 20); });

const a = await open(), b = await open();
a.send(JSON.stringify({ t: 'create', name: 'A' }));
const { code } = await wait(a, 'room');
b.send(JSON.stringify({ t: 'join', name: 'B', code }));
const round = await wait(a, 'round');
const idx = PROMPTS.findIndex((p) => p.q === round.prompt);
const common = PROMPTS[idx].tiers[0][0].split('|')[0];
const mythic = PROMPTS[idx].tiers[4][0].split('|')[0];
a.send(JSON.stringify({ t: 'answer', text: 'zzzz not real' }));
await wait(a, 'reject');
a.send(JSON.stringify({ t: 'answer', text: mythic }));
b.send(JSON.stringify({ t: 'answer', text: common }));
const rev = await wait(a, 'reveal');
assert.deepEqual(rev.hp, [290, 200]);
console.log('live round ok');
a.close(); b.close(); srv.kill();
