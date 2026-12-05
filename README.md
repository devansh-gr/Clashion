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

- **Frontend:** React and react-three-fiber (Three.js), built with Vite. Your team appears in front of the camera and the opposing team across the field.
- **Multiplayer:** a static site with no game server. The player who creates the room runs the match engine (`src/game/engine.js`) in their browser. Everyone else connects to them over WebRTC ([PeerJS](https://peerjs.com)).
- **Prompts:** hand-written ones live in `src/game/prompts.js`. Ones generated with OpenAI live in `src/generated/prompts.json`.
- **Deploy:** every push to `main` runs the tests, builds, and deploys to GitHub Pages.

## AI judge (optional)

Answers that aren't on the lists can be judged by OpenAI during the game, through a small Cloudflare Worker that holds the key. It's off until `JUDGE_URL` is set in `src/config.js`. See [docs/AI_JUDGE.md](docs/AI_JUDGE.md) for setup and cost.

## Generating prompts with OpenAI

```
echo "OPENAI_API_KEY=sk-..." > .env    # gitignored, never commit it
npm run generate -- 10                 # asks for 10 new prompts
```

The script runs on your machine, never in the browser, so the key stays private and players never trigger API calls. It makes two calls to `gpt-5.4-mini`. The first drafts prompts following `docs/PROMPT_GUIDELINES.md`. The second fact-checks them, removing wrong answers and rejecting vague prompts. A batch of 10 costs a few cents. Read the diff before committing, because the model still gets some answers and tiers wrong.

## Develop

```
npm install
npm run dev      # http://localhost:5173
npm test
npm run build
```

## Adding prompts

Read [docs/PROMPT_GUIDELINES.md](docs/PROMPT_GUIDELINES.md) first. Run `npm test` before pushing.
