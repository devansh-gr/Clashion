// Bulk-generates prompts into src/generated/prompts.json until the total reaches a target.
// The live server also refills its pool on its own; this seeds a big starting set.
// Usage: node --env-file=.env scripts/generate-prompts.mjs [targetTotal=500]
import fs from 'node:fs';
import { HANDMADE } from '../src/game/prompts.js';
import { generateBatch } from '../server/generate.js';

const OUT = new URL('../src/generated/prompts.json', import.meta.url);
const target = Number(process.argv[2]) || 500;
const PARALLEL = 2, PER_BATCH = 10; // the key's limit is 100k tokens/min; each batch uses ~10-25k
if (!process.env.OPENAI_API_KEY) throw new Error('OPENAI_API_KEY missing (put it in .env)');

const generated = JSON.parse(fs.readFileSync(OUT, 'utf8'));
const usage = { in: 0, out: 0 };
const total = () => HANDMADE.length + generated.length;

async function worker(id) {
  while (total() < target) {
    try {
      const { prompts, usage: u, log } = await generateBatch(process.env.OPENAI_API_KEY, [...HANDMADE, ...generated].map((p) => p.q), PER_BATCH);
      const seen = new Set([...HANDMADE, ...generated].map((p) => p.q.toLowerCase()));
      generated.push(...prompts.filter((p) => !seen.has(p.q.toLowerCase())));
      usage.in += u.in; usage.out += u.out;
      fs.writeFileSync(OUT, JSON.stringify(generated, null, 1) + '\n');
      console.log(log.map((l) => `  ${l}`).join("\n"));
      console.log(`[w${id}] +${prompts.length} -> ${total()}/${target} | tokens ${usage.in} in, ${usage.out} out`);
    } catch (e) {
      const wait = /429/.test(e.message) ? 30000 : 5000;
      console.log(`[w${id}] batch failed (${e.message.slice(0, 80)}), retrying in ${wait / 1000}s`);
      await new Promise((r) => setTimeout(r, wait));
    }
  }
}
await Promise.all(Array.from({ length: PARALLEL }, (_, i) => worker(i)));
console.log('done');
