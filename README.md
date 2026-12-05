# Clashion

A 1v1 trivia duel. Both players get the same prompt ("Name a dog breed") and 25 seconds. Each locks in one answer. The rarer the answer, the more damage it does to the other player.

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
- Matching ignores case, accents, punctuation, plurals and small typos.

## Run

```
npm install
npm start        # http://localhost:3000
npm test
```

One player clicks Create room and sends the invite link. The other opens it and clicks Join. To play across machines, run it on a host both can reach (same Wi-Fi works with the host's local IP).

## Adding prompts

Prompts live in `prompts.js`. Each one has five lists of answers, most common first. Use `a|b` for aliases.
