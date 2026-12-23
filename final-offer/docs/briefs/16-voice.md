# Tasks 16, 51, 52, 53, 66: voice and lines (level 3)

Read `docs/writing.md` (all of it, it has the rules, the keys and the counts), `docs/cast.md` for how each person thinks, `docs/content.md` for what each trick and habit does, `docs/stage.md` section 7.

You own the line files named in your row of `docs/plan.md`; task 16 also owns `src/app/voice.ts` and `tests/app/voice.test.ts`.

**The line picker (task 16).** Takes the core's events and decides who says something and what: the shopkeeper for tricks (about every second one, never the same trick twice in a row silent), the customer for steps, prices, moods, the door, the hands, regulars when they act. Never the same line twice in a run while an unused one is left; the save remembers which were used. Knows the price level (below the rent, rent paid, four times, sixteen times and beyond), memory from earlier runs, and who else sits in the shop. One line at a time per person; chains get one line at their end, not twelve on the way. Pure function of `(event, state, memory of used lines, random stream)`, so that it can be tested.

**The lines.** This is a comedy, and people will read these for fifteen hours. Every line comes out of the obsession of its speaker, answers what just happened, and would be missed. Dry, short, warm. If a line would also fit another character, it is not finished. Read each one after the event that triggers it, in its place, ten in a row. Then delete the weakest fifth and write new ones. No faith, no nationality, no bodies, no brands, no references, no memes, no puns that only work in English when a plain line is funnier.

**Check.** A test counts keys and lengths against `writing.md`; a printed table of all lines with speaker and event for the lead, who reads all of them; a simulated run shows no repeated line while unused ones are left.
