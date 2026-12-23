# Task 19: bots and the balance report (level 3)

Read `docs/design.md` 17, `docs/rules.md`, `docs/architecture.md` 3 and 9, and the engine.

You own `src/sim/**`, `tools/sim.mjs`, `tests/sim/**`.

**Goal.** Three players that stand for real people, fast enough to play thousands of runs, and a report that tells us what to fix.

- **Careless:** plays what looks big, forgets the beads, shakes on a feeling, picks the first trick. Not random: a person on their first evening.
- **Average:** one trick ahead with a sensible eye for distance, beads, closers in hand, the rent; compares the next shake with what it would lose; picks tricks of a theme it has already started.
- **Expert:** looks ahead by playing out many futures with the average player, plans the last string, uses favours, regulars and ribbons well.

All decide by the same measure: a biscuit saved, or half of one, plus favours (doublings above the rent), plus what a pick is worth later. No peeking at hidden cards: shuffle what the player cannot know before looking ahead.

**Report** (`npm run sim -- --runs 1000 --who average --days 1`): text plus JSON. Share of runs that survive each customer; failure rate per customer, goods and day; price as multiple of the rent (10, 50, 90, 99 %); how often the rent was still open at the last string, at the hands, at the last call; handshake: decisions, gains, breaks; last call: choices and results; length in actions and estimated minutes; for every trick, ribbon, gift: how often offered, taken, played, swallowed, and by how much runs with it do better; near-ties and possible blunders among expert decisions. Outliers are marked against the targets.

**Check.** 1,000 average Mondays in a minute on four cores (worker threads); same seed, same report; the three players differ clearly and in the right order for every customer.
