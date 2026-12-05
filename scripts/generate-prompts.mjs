// Offline seeding: generates prompts and appends them to src/generated/prompts.json.
// The live server generates on its own; this is only for seeding or reviewing output.
// Usage: node --env-file=.env scripts/generate-prompts.mjs [count]
import fs from 'node:fs';
import { PROMPTS } from '../src/game/prompts.js';
import { generateBatch } from '../server/generate.js';

const OUT = new URL('../src/generated/prompts.json', import.meta.url);
if (!process.env.OPENAI_API_KEY) throw new Error('OPENAI_API_KEY missing (put it in .env)');

const { prompts, usage, log } = await generateBatch(process.env.OPENAI_API_KEY, PROMPTS.map((p) => p.q), Number(process.argv[2]) || 8);
const all = JSON.parse(fs.readFileSync(OUT, 'utf8'));
fs.writeFileSync(OUT, JSON.stringify([...all, ...prompts], null, 1) + '\n');
log.forEach((l) => console.log(l));
console.log(`added ${prompts.length}. tokens: ${usage.in} in, ${usage.out} out`);
prompts.forEach((p) => console.log(`- ${p.q} (${p.tiers.flat().length})`));
