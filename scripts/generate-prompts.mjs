// Generates new prompts with OpenAI and appends them to src/generated/prompts.json.
// Usage: node --env-file=.env scripts/generate-prompts.mjs [count]
// Runs offline only. The key never ships to the browser, and players never trigger API calls.
import fs from 'node:fs';
import { PROMPTS } from '../src/game/prompts.js';
import { normalize } from '../src/game/match.js';

const MODEL = 'gpt-5.4-mini';
const OUT = new URL('../src/generated/prompts.json', import.meta.url);
const GUIDE = fs.readFileSync(new URL('../docs/PROMPT_GUIDELINES.md', import.meta.url), 'utf8');
const count = Number(process.argv[2]) || 10;
if (!process.env.OPENAI_API_KEY) throw new Error('OPENAI_API_KEY missing (put it in .env)');

const TIER_KEYS = ['common', 'uncommon', 'rare', 'epic', 'mythic'];
const list = { type: 'array', items: { type: 'string' } };
const schema = {
  type: 'object', additionalProperties: false, required: ['prompts'],
  properties: { prompts: { type: 'array', items: {
    type: 'object', additionalProperties: false, required: ['q', ...TIER_KEYS],
    properties: { q: { type: 'string' }, ...Object.fromEntries(TIER_KEYS.map((k) => [k, list])) },
  } } },
};

const existing = PROMPTS.map((p) => p.q);
const system = `You write prompts for a trivia game where players score more for rarer valid answers.
Follow these guidelines exactly:\n\n${GUIDE}\n
Write q in sentence case. Return answers in lowercase without punctuation, aliases joined with "|". List every valid answer you are sure of; never invent one.
Tier by how likely an average English-speaking adult is to say it first.`;
const user = `Write ${count} new prompts on varied topics (geography, science, film, music, sports, food, history, games, nature, language).
Do not repeat or closely overlap these existing prompts:\n${existing.map((q) => `- ${q}`).join('\n')}`;

const usage = { in: 0, out: 0 };
async function ask(effort, system, user, name, schema) {
  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.OPENAI_API_KEY}` },
    body: JSON.stringify({
      model: MODEL, reasoning_effort: effort,
      messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
      response_format: { type: 'json_schema', json_schema: { name, strict: true, schema } },
    }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(JSON.stringify(data.error));
  usage.in += data.usage.prompt_tokens; usage.out += data.usage.completion_tokens;
  return JSON.parse(data.choices[0].message.content);
}

const drafts = (await ask('low', system, user, 'prompts', schema)).prompts;

// Pass 2: a fact-checker removes wrong answers and rejects vague prompts.
const verifySchema = {
  type: 'object', additionalProperties: false, required: ['checks'],
  properties: { checks: { type: 'array', items: {
    type: 'object', additionalProperties: false, required: ['q', 'prompt_ok', 'invalid'],
    properties: { q: { type: 'string' }, prompt_ok: { type: 'boolean' }, invalid: list },
  } } },
};
const { checks } = await ask('medium',
  `You are a strict trivia fact-checker. For each prompt: set prompt_ok=false if the valid answer set is not closed and checkable against one reference source, or if it overlaps one of these existing prompts: ${existing.join('; ')}.
List in "invalid" every answer (copy it exactly) that does not satisfy the prompt, is misspelled, is a placeholder, or that you are not certain is correct.`,
  JSON.stringify(drafts.map((p) => ({ q: p.q, answers: TIER_KEYS.flatMap((k) => p[k]) }))), 'checks', verifySchema);
const verdict = new Map(checks.map((c) => [c.q, c]));

// Same rules the test enforces: Common and Mythic filled, no alias pointing at two answers.
const seenQ = new Set(existing.map((q) => normalize(q)));
const kept = [];
for (const p of drafts) {
  const v = verdict.get(p.q);
  if (!v?.prompt_ok) { console.log(`rejected: ${p.q}`); continue; }
  const bad = new Set(v.invalid.map((a) => a.toLowerCase().trim()));
  if (seenQ.has(normalize(p.q))) continue;
  const keys = new Set();
  const tiers = TIER_KEYS.map((k) => p[k].map((a) => a.toLowerCase().replace(/,/g, '').trim()).filter((a) => {
    if (bad.has(a)) return false;
    const ks = a.split('|').map((al) => normalize(al)).filter(Boolean);
    if (!ks.length || ks.some((x) => keys.has(x))) return false;
    ks.forEach((x) => keys.add(x));
    return true;
  }));
  const total = tiers.flat().length;
  if (!tiers[0].length || !tiers[4].length || total < 15 || total > 200) { console.log(`skipped: ${p.q} (${total} answers)`); continue; }
  seenQ.add(normalize(p.q));
  kept.push({ q: p.q, tiers, generated: MODEL });
}

const all = JSON.parse(fs.readFileSync(OUT, 'utf8'));
fs.writeFileSync(OUT, JSON.stringify([...all, ...kept], null, 1) + '\n');
console.log(`added ${kept.length} prompts (${all.length + kept.length} generated total). tokens: ${usage.in} in, ${usage.out} out`);
kept.forEach((p) => console.log(`- ${p.q} (${p.tiers.flat().length})`));
