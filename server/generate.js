// Prompt generation with OpenAI. Used by the server's prompt pool and by scripts/generate-prompts.mjs.
// Two calls per batch: draft (low effort), then a strict fact-check (medium effort).
import { normalize } from '../src/game/match.js';

export const MODEL = 'gpt-5.4-mini';
const TIER_KEYS = ['common', 'uncommon', 'rare', 'epic', 'mythic'];

const TOPICS = `world geography, capital cities, rivers and lakes, mountains, islands, US states, flags, languages, alphabets and scripts,
chemistry, physics, astronomy, human anatomy, medicine, botany, insects, sea life, reptiles, birds, mammals, dinosaurs and fossils, weather, geology and minerals,
ancient history, medieval history, wars and battles, empires, inventions, explorers, mythology, religions,
classic films, animated films, film directors, TV shows, sitcoms, video games, game consoles, board and card games, toys,
rock music, hip hop, pop music, classical composers, musical instruments, Broadway musicals, albums, bands,
football, basketball, baseball, ice hockey, tennis, the Olympics, Formula 1, combat sports, chess,
cuisine from a specific country, desserts, cheeses, spices, cocktails, fruits and vegetables, fast food chains, breakfast foods,
brands and companies, cars, aircraft, programming, the internet, social media, famous paintings, architecture, novels and authors, poets, comics, fashion,
math, units of measurement, currencies, holidays, occupations, tools, household objects, the human body, emotions, words and etymology, idioms`
  .split(/,\s*/);

const GUIDE = `Rules for a good prompt:
- Narrow it with one constraint (place, period, creator, count, classification). "Name a fruit" is too wide.
- The answer set must be closed and checkable against one reference source (a Wikipedia list, official roster, discography).
- 15 to 150 valid answers. There must be obvious answers and deep cuts.
- Put edge-case rules in parentheses in the prompt. No time-sensitive sets unless you say "current". Nothing offensive, no private people.
Tiers, from most to least common: common (the first thing most people say, 3-7 answers), uncommon, rare, epic, mythic (experts only).
Common and mythic must not be empty. Keep common short and mythic long.
Answers: lowercase, no punctuation, no commas. Join aliases of one answer with "|" (e.g. "orca|killer whale"). Add nicknames people type.`;

const list = { type: 'array', items: { type: 'string' } };
const draftSchema = {
  type: 'object', additionalProperties: false, required: ['prompts'],
  properties: { prompts: { type: 'array', items: {
    type: 'object', additionalProperties: false, required: ['q', ...TIER_KEYS],
    properties: { q: { type: 'string' }, ...Object.fromEntries(TIER_KEYS.map((k) => [k, list])) },
  } } },
};
const checkSchema = {
  type: 'object', additionalProperties: false, required: ['checks'],
  properties: { checks: { type: 'array', items: {
    type: 'object', additionalProperties: false, required: ['q', 'prompt_ok', 'invalid'],
    properties: { q: { type: 'string' }, prompt_ok: { type: 'boolean' }, invalid: list },
  } } },
};

async function ask(apiKey, effort, system, user, name, schema, usage) {
  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      model: MODEL, reasoning_effort: effort,
      messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
      response_format: { type: 'json_schema', json_schema: { name, strict: true, schema } },
    }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(`OpenAI ${res.status}: ${data.error?.message}`);
  usage.in += data.usage.prompt_tokens; usage.out += data.usage.completion_tokens;
  return JSON.parse(data.choices[0].message.content);
}

// existing: prompt texts to avoid. Returns { prompts, usage, log }.
export async function generateBatch(apiKey, existing, count = 8) {
  const usage = { in: 0, out: 0 }, log = [];
  const topics = [...TOPICS].sort(() => Math.random() - 0.5).slice(0, count);
  const avoid = existing.slice(-150);
  const drafts = (await ask(apiKey, 'low',
    `You write prompts for a trivia game where players score more for rarer valid answers.\n${GUIDE}\nWrite q in sentence case. List every valid answer you are sure of; never invent one. Tier by how likely an average English-speaking adult is to say it first.`,
    `Write ${count} prompts, one for each of these topics: ${topics.join('; ')}.\nDo not repeat these existing prompts:\n${avoid.map((q) => `- ${q}`).join('\n')}`,
    'prompts', draftSchema, usage)).prompts;

  const { checks } = await ask(apiKey, 'medium',
    `You are a strict trivia fact-checker. For each prompt set prompt_ok=false if its valid answer set is not closed and checkable against one reference source.
List in "invalid" every answer (copied exactly) that does not satisfy the prompt, is misspelled, is a placeholder, or that you are not certain is correct.`,
    JSON.stringify(drafts.map((p) => ({ q: p.q, answers: TIER_KEYS.flatMap((k) => p[k]) }))), 'checks', checkSchema, usage);
  const verdict = new Map(checks.map((c) => [c.q, c]));

  const seen = new Set(existing.map((q) => normalize(q)));
  const prompts = [];
  for (const p of drafts) {
    const v = verdict.get(p.q);
    if (!v?.prompt_ok || seen.has(normalize(p.q))) { log.push(`rejected: ${p.q}`); continue; }
    const bad = new Set(v.invalid.map((a) => a.toLowerCase().trim()));
    const keys = new Set();
    const tiers = TIER_KEYS.map((k) => p[k].map((a) => a.toLowerCase().replace(/,/g, '').trim()).filter((a) => {
      if (bad.has(a)) return false;
      const ks = a.split('|').map((al) => normalize(al)).filter(Boolean);
      if (!ks.length || ks.some((x) => keys.has(x))) return false;
      ks.forEach((x) => keys.add(x));
      return true;
    }));
    const total = tiers.flat().length;
    if (!tiers[0].length || !tiers[4].length || total < 15 || total > 200) { log.push(`skipped: ${p.q} (${total} answers)`); continue; }
    seen.add(normalize(p.q));
    prompts.push({ q: p.q, tiers });
  }
  return { prompts, usage, log };
}
