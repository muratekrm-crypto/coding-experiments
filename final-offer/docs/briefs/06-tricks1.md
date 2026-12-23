# Task 06: tricks I (level 3)

Read `docs/content.md` section 1 (all of it, for the vocabulary; you build 1.1, 1.2 and 1.12), `docs/rules.md`, `docs/content-howto.md`, `docs/writing.md` (rules for rule texts).

You own `src/content/tricks/{base,doorstep,signatures,junk}.ts` and `tests/content/tricks-1.test.ts`. Reference fixtures for some of these tricks exist in `tests/core/`; move the definitions to content and let those tests import them from there if that is cleaner.

**Goal.** The 18 base tricks, 9 Doorstep tricks, 5 signatures and 3 pieces of junk as data, each doing exactly what its line in `content.md` says.

Texts on cards are one line of signs and live numbers wherever possible, plus a full sentence for the hover card. The sentence must be complete and literally true, corner cases included.

**Check.** For every trick a test that reads like its text, and then the same trick: happening twice, at half (Mr. Half-Price), with a multiplier of 3 and inflation of a later day, with reversed walking, as the last trick repeated, flipped in the handshake, drawn from an empty pile. Printed number equals real change. A table at the end of the test file prints (on demand) every trick with its texts on Monday and Thursday; read it as a player would and fix what is unclear.
