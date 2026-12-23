# Task 11: the week (level 4)

Read `docs/rules.md` (section 11 most of all), `docs/design.md` sections 4 to 9, `docs/content.md` sections 2.4, 4 to 8, `docs/architecture.md` 3, 4, `docs/content-howto.md`, and `src/core/` as task 02 left it.

You own `src/core/{run,week,offers,night}.ts` (split as it reads best), `tests/core/week*.test.ts`. The haggle engine is finished: extend it only where a hook is missing, and say so.

## Goal

A whole run as a chain of phases that a view can simply follow: what is on the table, what can the player do, what happened. Everything as data, everything replayable from `setup + actions`.

## Phases

`morning → door → haggle → (seat) → offer → door → haggle → (seat) → offer → door (Big Name, alone) → haggle → (seat) → ribbon → evening → market → alley → next morning`, then Friday (rules come with task 46; leave a clean place for it, a run without Friday ends after Thursday for now).

1. **Morning.** Inflation; today's three rents; the Big Name announced; the season's rule; gifts and encounters that do something "tomorrow" or "every morning" happen, narrated by events.
2. **Door.** Two people (never anyone twice in a run; at most one of the two chosen because their gift fits your stools or your themes, and then their card says "friend of …"; memory from the profile comes in through the setup), each with goods. Three with the pigeon's letter. The Big Name comes alone. A favour brings two others.
3. **After a sale.** Rent, favours, biscuits as `rules.md` 11. Soft spot: they take a stool; with full stools the player chooses who leaves (2 favours) or thanks them (1 favour).
4. **Offer.** One of three tricks (rarities by day; never two of the same; base set and this run's four themes), or 1 favour. A favour deals three others. After the Big Name: one of three ribbons, and the trick it is tied to.
5. **Evening.** Letter, the neighbour who leaves.
6. **Market.** Four tricks (3 to 6 favours by rarity), two ribbons (4), forget a trick (2, each further one of the night 1 more), a biscuit (5, then 7, then 9 over the run; the plate has room for 4; halves are filled up to 4 at most), a fifth stool once (8). A favour deals the stand again (1, 2, 4).
7. **Alley.** One of the sixteen encounters, two choices each (data now, rules and scene come with task 45: write the types and two of them, "The Man Who Forgets for You" and "The Pigeon With a Letter", as proof).
8. **End.** Won, lost and why, with the numbers the last curtain needs: customers served, best sale, all sales, the ones that got away, regulars, tricks learned and forgotten, seed.

## Statistics

Every haggle leaves a small record (who, goods, rent, price, times worth, tricks played, homecomings by tile, shakes by risk, last call and its outcome, soft spot, biscuit). Balance, receipts, feats and memory are all built from these records.

## Check

A bot that chooses at random plays 2,000 weeks over fixtures and Monday's content without an illegal state, an endless loop or an empty `legal`; property tests: never more than the allowed stools, biscuits and cards in one place; every phase survives a JSON round trip and a replay from its action list; each stream of chance is untouched by actions of another; one test for every sentence above.
