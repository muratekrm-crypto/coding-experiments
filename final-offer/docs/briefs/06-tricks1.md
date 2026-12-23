# Task 06: tricks I (level 3)

Read `docs/content.md` section 1 (all of it, for the vocabulary; you build 1.1, 1.2 and 1.12), `docs/rules.md`, `docs/content-howto.md`, `docs/writing.md` (rules for rule texts).

You own `src/content/tricks/{base,doorstep,signatures,junk}.ts`, `src/content/glossary.ts` and `tests/content/{tricks-1,glossary}.test.ts`. Reference fixtures for some of these tricks exist in `tests/core/fixtures/everyday.ts`; start from them, but leave the fixtures where they are (the core's tests must not change when a number is balanced).

**Goal.** The 18 base tricks, 9 Doorstep tricks, 5 signatures and 3 pieces of junk as data, each doing exactly what its line in `content.md` says.

Texts on cards: `line` is one row of signs and live numbers wherever possible (the row has room for about 16 characters, two rows if it must), `text` a full sentence or two for the hover card, complete and literally true, corner cases included. `docs/content-howto.md` has the templates, `docs/view-howto.md` the cut signs. `describe` fills them in; it is being written at the same time by task 02b, so test your texts with your own eyes first and with `describe` once it is merged.

**The glossary** (`src/content/glossary.ts`). Every word of the rules that a player may not know, each with a cut sign, a title and one sentence of at most 18 words, plain and true: back, closer, home, tile, doorstep, bead, string, quick, once, swallow, silent bead, reach, carpet, carries, shake, grip, flipped, last call, rent, favour, biscuit, regular, soft spot, glass, onlooker, Doubt, extra, grows, copy, junk, move, PRICE, CHARM, SCHEME, the ones you find missing. `wordsIn(text)` returns the entries a text uses, in order, each once, never one that the text itself explains.

**Check.** For every trick a test that reads like its text, and then the same trick: happening twice, at half (Mr. Half-Price), with a multiplier of 3 and inflation of a later day, with reversed walking, as the last trick repeated, flipped in the handshake, drawn from an empty pile. Printed number equals real change. A table at the end of the test file prints (on demand) every trick with its texts on Monday and Thursday; read it as a player would and fix what is unclear.
