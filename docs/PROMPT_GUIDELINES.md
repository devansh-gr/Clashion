# Prompt guidelines

Every prompt lives in `public/prompts.js`. Read this before adding or changing one.

## What makes a good prompt

1. **Narrow it with one constraint.** "Name a fruit" is too wide. "Name a country that shares a land border with China" works. A constraint can be a location, a time period, a creator, a count, or a classification rule.
2. **The answer set must be closed and checkable.** Two people should be able to agree on whether an answer counts by checking one source (Wikipedia list, official roster, discography). If you can't write down every valid answer, the prompt is too open.
3. **Aim for 15 to 150 valid answers.** Fewer than 15 and both players type the same thing every round. More than 150 and you can't list them all, so good answers get rejected.
4. **There should be an obvious answer and a deep cut.** The game only works when most people know a few answers and only experts know the rest. "Name a marsupial" has kangaroo at the top and monito del monte at the bottom.
5. **Spell out the edge cases in the prompt.** Add the rule in parentheses: "(films or live-action series)", "(asterisms like the Big Dipper do not count)", "(nickname or unique city)".
6. **No time bombs.** Avoid sets that change every month (current chart toppers, active rosters). If a set changes sometimes (NBA teams, NATO members), say "current" and update it when it changes.
7. **No trick prompts, nothing offensive, and no answers about private people.**

## Assigning tiers

Each prompt has five lists, from most common to rarest:

| Tier | Damage | Who says it |
|---|---|---|
| Common | 10 | The first thing most people type. Usually 3 to 7 answers. |
| Uncommon | 30 | Well known, but not the first thing that comes to mind. |
| Rare | 60 | Anyone who knows the topic a little would get it. |
| Epic | 85 | Needs real interest in the topic. |
| Mythic | 100 | Experts only. |

- Common and Mythic can't be empty. The test fails if they are.
- When you're unsure, ask 3 or 4 people to name an answer in 10 seconds. Whatever they say goes in Common or Uncommon.
- Don't spread answers evenly. Most prompts should have a short Common list and a long Mythic list.

## Writing answers

- Use lowercase and leave out punctuation. Matching already ignores case, accents, apostrophes, hyphens, spaces, a leading "the" and plural "s", so `wall e` matches "WALL-E" and `octopuss garden` matches "Octopus's Garden".
- Commas separate answers, so an answer can't contain one.
- Use `|` to join aliases for the same answer: `orca|killer whale`. The first alias is the answer's main name.
- Add the short forms and nicknames people actually type: `mavericks|mavs|dallas`.
- For a prompt where filler words repeat, add `strip: ['sea', 'ocean']` so those words are ignored.
- One alias can't point to two different answers. The test catches this.

## Before you push

```
git pull --rebase
npm test
```

The deploy runs the same tests, and a failing test blocks it.
