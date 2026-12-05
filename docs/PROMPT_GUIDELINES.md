# Prompt guidelines

Hand-written prompts live in `src/game/prompts.js`; generated ones in `src/generated/prompts.json`. Read this before adding or changing one.

## What makes a good prompt

1. **Add one objective twist to a familiar category.** "Name a fruit" is too plain. "Name a fruit that is red when ripe" works. A twist can be a color, shape, size, letter count, place, creator, or decade. Never use fuzzy words like "popular" or "famous".
2. **Mainstream, not obscure.** An average adult should be able to name 3 to 5 answers quickly. Avoid official lists, award rosters and technical classifications.
3. **Whether an answer counts must be clear-cut, but the set can be open.** List 25 to 120 answers. An AI judge on the server accepts valid answers that aren't on your list and adds them for next time.
4. **There should be an obvious answer and a deep cut.** The game only works when most people know a few answers and only experts know the rest. "Name a marsupial" has kangaroo at the top and monito del monte at the bottom.
5. **Spell out the edge cases in the prompt.** Add the rule in parentheses: "(films or live-action series)", "(asterisms like the Big Dipper do not count)", "(nickname or unique city)".
6. **No time bombs.** Avoid sets that change every month (current chart toppers, active rosters). If a set changes sometimes (NBA teams, Olympic host cities), say "current" and update it when it changes.
7. **Banned topics:** politics, politicians, governments and alliances, wars and the military, disputed territories, religion, gods and mythology, crime, disasters, drugs. No trick prompts, nothing offensive, and no private people.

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
