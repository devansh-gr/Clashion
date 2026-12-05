// Prompt generation with OpenAI. Used by the server's prompt pool and by scripts/generate-prompts.mjs.
// Two calls per batch: draft (low effort), then a strict fact-check (medium effort).
import { normalize } from '../src/game/match.js';

export const MODEL = 'gpt-5.4-mini';
const TIER_KEYS = ['common', 'uncommon', 'rare', 'epic', 'mythic'];

const TOPICS = `world geography, capital cities, rivers and lakes, mountains, islands, US states, flags, languages, alphabets and scripts,
chemistry, physics, astronomy, human anatomy, medicine, botany, insects, sea life, reptiles, birds, mammals, dinosaurs and fossils, weather, geology and minerals,
ancient history, medieval history, inventions, 
classic films, animated films, film directors, TV shows, sitcoms, video games, game consoles, board and card games, toys,
rock music, hip hop, pop music, classical composers, musical instruments, Broadway musicals, albums, bands,
football, basketball, baseball, ice hockey, tennis, the Olympics, Formula 1, combat sports, chess,
cuisine from a specific country, desserts, cheeses, spices, cocktails, fruits and vegetables, fast food chains, breakfast foods,
brands and companies, cars, aircraft, programming, the internet, social media, famous paintings, architecture, novels and authors, poets, comics, fashion,
math, units of measurement, currencies, occupations, tools, household objects, the human body, emotions, words and etymology, idioms`
  .split(/,\s*/);

export const BANNED = 'politics, politicians, presidents, prime ministers, monarchs, elections, political parties, governments, alliances (NATO, EU, UN), wars, battles, military, terrorism, disputed territories, ethnic groups, religion, religious figures, gods and deities, mythology, holy books, saints, churches, holidays with religious roots, crime, disasters, tragedies, drugs';

// Prompt styles to imitate (format and difficulty only, never reuse these exact prompts).
const STYLE = `Name a living reptile; Name a fruit that's fuzzy, hairy, or spiky on the outside; Name something you can see on a sports scoreboard;
Name a sport where you're allowed to kick the ball; Name an area in an airport; Name something designed to stick to your skin that you peel off later;
Name a strategy board game; Name a Korean dish; Name a movie Matt Damon appears in; Name a bird of prey; Name a one-word animal with 7 or more letters;
Name a movie series with at least three films; Name a fruit that is red when ripe; Name a pizza chain; Name a Nintendo character`;

const GUIDE = `Rules for a good prompt:
- Mainstream and fun: an average adult should be able to name 3 to 5 answers quickly, while deep cuts still exist. Not too easy ("Name a color"), not obscure (official lists, award rosters, technical classifications).
- Never touch these topics: ${BANNED}.
- Examples of the style and difficulty to aim for: ${STYLE}.
- Add one objective twist to a familiar category: a color, shape, size, letter count, starting letter, country of origin, creator, decade, or physical property. "Name a fruit" is too plain; "Name a fruit that is red when ripe" is right.
- The constraint must be a plain fact anyone can check. Never use fuzzy words like "commonly", "well-known", "famous", "popular", "many people", "recognizable".
- Whether an answer counts must be clear-cut, but the set can be open: an AI judge accepts valid answers missing from your list.
- List 25 to 120 answers. Common needs 5-10 answers.
- Put edge-case rules in parentheses in the prompt. No time-sensitive sets unless you say "current". Nothing offensive, no private people.
Tiers, from most to least common: common (the first things most people say), uncommon, rare, epic, mythic (experts only).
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
    type: 'object', additionalProperties: false, required: ['i', 'prompt_ok', 'invalid'],
    properties: { i: { type: 'integer' }, prompt_ok: { type: 'boolean' }, invalid: list },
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
    `You are a strict trivia fact-checker. Return one check per prompt with its index i. Set prompt_ok=false only if: the constraint is subjective or fuzzy (words like popular, famous, commonly); an average adult could not name 3 answers; or it touches any of these topics: ${BANNED}. Otherwise prompt_ok=true.
List in "invalid" every answer (copied exactly) that does not satisfy the prompt, is misspelled, is a placeholder, or that you are not certain is correct.`,
    JSON.stringify(drafts.map((p, i) => ({ i, q: p.q, answers: TIER_KEYS.flatMap((k) => p[k]) }))), 'checks', checkSchema, usage);
  const verdict = new Map(checks.map((c) => [c.i, c]));

  const seen = new Set(existing.map((q) => normalize(q)));
  const prompts = [];
  for (const [i, p] of drafts.entries()) {
    const v = verdict.get(i);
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
    if (!tiers[0].length || !tiers[4].length || total < 20 || total > 200) { log.push(`skipped: ${p.q} (${total} answers)`); continue; }
    seen.add(normalize(p.q));
    prompts.push({ q: p.q, tiers });
  }
  return { prompts, usage, log };
}

// AI judge for answers that are not on a prompt's list. Cheap model, tiny output.
export const JUDGE_MODEL = 'gpt-5.4-nano';
const judgeSchema = {
  type: 'object', additionalProperties: false, required: ['valid', 'answer', 'tier'],
  properties: { valid: { type: 'boolean' }, answer: { type: 'string' }, tier: { type: 'integer', enum: [0, 1, 2, 3, 4] } },
};
export async function judgeAnswer(apiKey, prompt, text) {
  const sample = prompt.tiers.map((t, i) => `${TIER_KEYS[i]}: ${t.slice(0, 6).map((a) => a.split('|')[0]).join(', ')}`).join('\n');
  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      model: JUDGE_MODEL, reasoning_effort: 'low',
      messages: [
        { role: 'system', content: `You judge answers in a trivia game. Decide if the player's answer correctly satisfies the prompt (allow misspellings and nicknames). Be strict about facts: reject vague, joke, or wrong answers.
If valid, give its canonical name in lowercase without punctuation and a rarity tier 0-4 (0 common, 4 mythic: how few average adults would say it), calibrated against these known answers:\n${sample}` },
        { role: 'user', content: `Prompt: ${prompt.q}\nPlayer answer: ${text}` },
      ],
      response_format: { type: 'json_schema', json_schema: { name: 'verdict', strict: true, schema: judgeSchema } },
    }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(`OpenAI ${res.status}: ${data.error?.message}`);
  const v = JSON.parse(data.choices[0].message.content);
  return v.valid && v.answer.trim() ? { answer: v.answer.toLowerCase().replace(/,/g, '').trim(), tier: v.tier } : null;
}
