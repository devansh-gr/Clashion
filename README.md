# Clashion

A 1v1 or 2v2 trivia battle. Everyone gets the same prompt ("Name a marsupial") and 30 seconds. Each player locks in one answer, and the rarer it is, the more damage it does to the other team.

| Tier | Damage |
|---|---|
| Common | 10 |
| Uncommon | 30 |
| Rare | 60 |
| Epic | 85 |
| Mythic | 100 |

- Each team shares one HP pool: 300 in 1v1, 600 in 2v2. 7 rounds, then sudden death if the teams are tied.
- If both teams give the same answer, it clashes and does no damage. If two teammates give the same answer, it only counts once.
- Teammates can see each other's locked answers. Opponents only see that you locked in.
- Wrong answers shake the input and you can keep trying until time runs out.
- Matching ignores case, accents, punctuation and plurals. Autocorrect fixes typos, swapped letters and cut-off words (up to 3 mistakes on long answers) and shows the corrected answer. If a typo is equally close to two answers, the more common one wins.

## Play

https://devansh-gr.github.io/Clashion/

Pick 1v1 or 2v2, click Create room, and send the invite link. The match starts once every slot is filled. Players are put on teams in the order they join.

## How it works

- **Frontend** (`src/`): React and Vite, hosted on GitHub Pages. 2D pixel art drawn in code (`src/sprites.js`): each player picks an element (water, fire, wind, earth or lightning), which sets their creature and their ASCII attack art. It only gets prompt text, never answers.
- **Server** (`server/worker.js`): a Cloudflare Worker at `clashion.clashion.workers.dev`. Each room is a Durable Object (a stateful server-side object) running the match engine (`src/game/engine.js`) over WebSockets. Judging happens there, so no player, host included, can see the answers. If an answer isn't on the list, the server asks `gpt-5.4-nano` whether it's valid and what tier it is. Accepted answers get saved into the prompt, and every verdict is cached, so each distinct answer costs at most one API call. Each player gets 3 AI checks per round.
- **Prompt pool**: a Durable Object with SQLite holding every prompt. Matches take the least-played prompts first. When fewer than 30 unplayed prompts are left, it asks OpenAI (`gpt-5.4-mini`, `server/generate.js`) for a new batch in the background. One call drafts the prompts and a second fact-checks them. It's capped at 10 batches a day to keep costs down. It started from the hand-written seed prompts in `src/game/prompts.js`.
- **Live pool stats**: https://clashion.clashion.workers.dev/stats
- **Deploy**: pushing to `main` deploys the frontend. Deploy the server with `npx wrangler deploy`. The OpenAI key is a Cloudflare secret (`npx wrangler secret put OPENAI_API_KEY`).

## Develop

```
npm install
npx wrangler dev # game server on :8787 (put OPENAI_API_KEY in .dev.vars)
npm run dev      # http://localhost:5173
npm test
npm run build
```

## Adding prompts

Read [docs/PROMPT_GUIDELINES.md](docs/PROMPT_GUIDELINES.md) first. Run `npm test` before pushing.
