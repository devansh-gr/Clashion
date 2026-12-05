# AI judge

Answers that are on the lists in `src/game/prompts.js` (and `src/generated/prompts.json`) are judged instantly, the same as before. Any other answer is sent to an AI (OpenAI), which decides:

- whether it's a correct answer to the prompt (fixing typos),
- its proper name, which is what players see, and
- its rarity tier, calibrated against the answers already on the list.

If the AI's answer is already on the list, the list's tier is used, so tiers stay consistent.

The OpenAI key can't go in the website, because anyone could read it there. It lives in a small Cloudflare Worker (`worker/`) that the game calls. If the worker is down or slow (8 seconds), the game falls back to the lists with autocorrect.

## Cost

- **Cloudflare:** free. The free Workers plan allows 100,000 requests a day, and the worker only runs for answers that aren't on the lists.
- **OpenAI:** billed to your key, once per new answer. The worker caches answers it has already judged, allows at most 60 requests a minute per player, and only judges prompts that are in the game. Set a monthly spend limit on your OpenAI account anyway.

## Setup (one time)

You need a free Cloudflare account and an OpenAI API key. Run these yourself. The key is typed into your terminal and sent straight to Cloudflare, so it never ends up in the code or the chat.

```
cd worker
npm install
npx wrangler login                      # opens the browser to sign in to Cloudflare
npx wrangler secret put OPENAI_API_KEY  # paste your key when it asks
npx wrangler deploy                     # prints the worker's URL
```

Then put that URL in `src/config.js`:

```js
export const JUDGE_URL = 'https://clashion-judge.<your-subdomain>.workers.dev';
```

Commit and push. The GitHub Pages deploy rebuilds the site, and it uses the AI from then on. To turn the AI off, set `JUDGE_URL` back to `''`.

## How this fits with the prompt generator

`npm run generate` (see the README) uses OpenAI **ahead of time** to write prompts, and it runs only on your machine. The AI judge uses it **during games**, for answers the lists don't know. So with `JUDGE_URL` set, players' answers do cause API calls, but only through the worker, never with the key in the browser. Both can use the same OpenAI key.

## Changing things

- **Model:** `MODEL` at the top of `worker/src/index.js`. Run `npx wrangler deploy` again after changing it.
- **Instructions to the AI:** `systemFor()` in the same file.
- **Where the site is hosted:** if the game moves to a different domain, add it to `ALLOWED_ORIGINS`.
- **Prompts:** the worker reads `src/game/prompts.js` (and `src/generated/prompts.json`) when it's deployed. After adding or renaming a prompt, run `npx wrangler deploy` again, or the worker rejects the new prompt and the game falls back to the lists for it.
