# How this game was made

Hold the Sprinkles was made with an AI system (Claude, made by Anthropic). This page says what it made and what
it did not.

**Made by the AI system:**

- The code: the game's rules, its 3D scene, its screens, its sound and music engine, and the tests and tools that
  check it.
- The text, in English and in Turkish: every name, ticket, rule, joke and line of the Handbook.
- The pictures and the sound. The donut, the diner, the crew, the tools, every texture and light, every sound
  effect and every bar of music are made by that code while the game runs; there are no downloaded models,
  textures, music, sounds or icon packs (`tests/content/offline.test.ts`). The page's icon is plain shapes it wrote
  as an SVG file.
- The documents in `docs/`, this one included.
- The brief the game was built from (`docs/SPEC.md`), too: it was written with the same AI system in an earlier
  session, from research it did into games of this kind. A person started that work and gave the brief to this
  build.

**Not made by it:**

- The typefaces: Barlow Condensed (Jeremy Tribby), Atkinson Hyperlegible Next (Braille Institute, Applied Design
  Works, Elliott Scott, Megan Eiswerth, Letters From Sweden) and IBM Plex Mono (Mike Abbink, Bold Monday), under
  the SIL Open Font License 1.1.
- The three.js library, by the three.js authors, under the MIT License; and the tools the game is built and tested
  with (Vite, TypeScript, Vitest, Playwright, oxlint, fontkit). `docs/CREDITS.md` lists them all; every build
  carries the notices of those inside it in `licences.txt`.

**What a person did.** A person gave the brief, looked at demos along the way (a preview page, pictures and
recordings), and answered a few questions, among them how some of the balance checks are judged
(`docs/DECISIONS.md`, D216, D228 and D237). Every commit after the repository's first one (a one-line README) is
the AI system's.

**Names.** Every proper name in the game was checked against known games and trademarks, and the ones that came
too close were renamed (`docs/NAMECHECK.md`).

**Not yet checked by a person.** No native speaker has read the Turkish yet. No playtest has been sent back yet
(`docs/PLAYTEST.md`): how it feels in the hand, how it runs on a real graphics card and with a real gamepad, and
how some of the sounds sit are known only from tests.

The in-game Credits keep a marked place for the maker's name, for whoever ships the game to fill in. No studio
or person is named who did not take part.
