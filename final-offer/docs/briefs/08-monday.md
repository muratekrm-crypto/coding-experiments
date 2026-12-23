# Task 08: Monday's people and goods, rules (level 3)

Read `docs/content.md` sections 2 and 3 (you build customers 1 to 10, Madam Carat (31) and Monday's seven goods), `docs/rules.md`, `docs/content-howto.md`, `docs/cast.md` for who they are.

You own `src/content/customers/{mon,carat}.ts`, `src/content/goods/mon.ts`, `tests/content/{mon,goods-mon}.test.ts`. Some of them exist as fixtures in `tests/core/`; move them to content.

**Goal.** Eleven customers, each with habit, announced moves, soft spot with progress, gift, and seven goods with their twist, exactly as the tables say. Texts: habit in at most eight words for the name plate and as a full sentence for the hover card, soft spot and gift as one sentence each, moves in the customer's own words plus a sign.

**Check.** For each customer: the habit over a whole haggle; the move when skipped, on the doorstep, with glasses in the way; the soft spot reached, nearly reached, reached and then "lost" (it must not be lost); the gift with another customer, together with every other gift of this list (all pairs), and across two haggles of a day. For each of the goods: its twist, and its twist with the two customers it is most likely to confuse. Then let the random player play 5,000 haggles with every customer, goods and pair of gifts, and look at the numbers: nobody is unbeatable, nobody is a gift, no gift is never used.
