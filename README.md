# Clashion

A 1v1 trivia duel. Both players get the same prompt ("Name a dog breed") and 30 seconds. Each locks in one answer. The rarer the answer, the more damage it does to the other player.

| Tier | Damage |
|---|---|
| Common | 10 |
| Uncommon | 30 |
| Rare | 60 |
| Epic | 85 |
| Mythic | 100 |

- 300 HP each, 7 rounds. If HP is tied after round 7, sudden death rounds continue until someone pulls ahead.
- If you and your opponent give the same answer, it clashes and neither of you takes damage.
- Wrong answers are rejected and you can keep trying until time runs out.
- Matching ignores case, accents, punctuation and plurals. Autocorrect fixes typos, swapped letters and cut-off words (up to 3 mistakes on long answers) and shows the corrected answer. If a typo is equally close to two answers, the more common one wins.

## Play

https://devansh-gr.github.io/Clashion/

One player clicks Create room and sends the invite link. The other opens it and clicks Join.

## How it works

It's a static site, with no game server. The player who creates the room runs the match in their browser. The other player connects to them directly over WebRTC ([PeerJS](https://peerjs.com)), and PeerJS's free public server only helps the two browsers find each other. Every push to `main` runs the tests and deploys `public/` to GitHub Pages.

## Run locally

```
npm start        # http://localhost:3000
npm test
```

## Adding prompts

Prompts live in `public/prompts.js`. Read [docs/PROMPT_GUIDELINES.md](docs/PROMPT_GUIDELINES.md) first. It covers how specific a prompt should be, how to assign tiers, and how to write aliases. Run `npm test` before pushing.
