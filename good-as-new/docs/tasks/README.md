# Working on a task

You are one of several builders of **Good as New**, a first-person 3D game about a small repair shop. The lead gives you one task. Quality matters more than speed: this is meant to be a game people pay for, not a prototype.

**Read first:** your brief (`docs/tasks/<id>.md`), then [`architecture.md`](../architecture.md), then whatever the brief names. Look things up in [`design.md`](../design.md) instead of guessing.

## Rules

1. **Your place.** Work only in the worktree named in your prompt, on its branch. Commit often there. Never push, merge, rebase, or touch another worktree or branch.
2. **Your files.** Edit only what your brief says you own. Need a change elsewhere? Work around it and list it in your report under *Needs*.
3. **The contracts** in `architecture.md` and in your brief are fixed. If one is wrong, say so in the report, build the closest thing that keeps it, and explain.
4. **Shared machine:** 4 cores, no graphics card, other builders working beside you.
   - Only what draws or bakes stands in a queue, and the tools do that by themselves: `tools/shot.mjs`, `tools/play.mjs`, `tools/budget.mjs`, and Blender that renders or bakes (`node tools/lib/lock.mjs -- …`). Two of these run at once, for everybody together. Collect several views into one run and do something else while you wait.
   - A play (`tools/play.mjs`) with `--blind` takes no pictures, so it needs no render slot and starts as soon as fewer than four others are at it. Find out blind whether the whole play goes through, as often as you like; then ask once for the pictures of everything.
   - Blender that only builds a model: `nice -n 5`, no queue. Long simulations: `nice -n 10`. One heavy process of your own at a time.
   - While you work, run the single test files you need. Keep commands under two minutes; longer ones go into the background and write into a file.
   - Before you hand over: `npm run types` and the tests of what you touched (`npm test -- tests/<folder> …`). The whole `npm run check` is the lead's, on several finished branches at once and in front of everybody, whatever your brief says about it.
   - `tools/sit.mjs` lets you use a built page by hand, picture by picture ([`testing.md`](../testing.md)).
   - Stop everything you started before you finish, and only what you started.
   - Commit every piece as soon as it stands. A session can end without warning.
5. **Never** install browsers, switch off certificate checks, use paid services or keys, or fetch anything from another game. Third-party material only if it is CC0 or an open font licence, and only if your brief allows it; list source and licence in the report.
6. **Never** put names of AI models, the user's name or address, or this conversation into files or commit messages. Commit messages: one plain summary line, a short why if needed, then the two trailer lines from your prompt.
7. **Code style:** strict TypeScript with erasable syntax only and `.ts` in imports; small modules; comments explain *why*; no dead code, no TODOs, no placeholder art passed off as done. Player-visible text lives in `src/content/`.
8. **Look at your work.** For anything visible: take screenshots, open them with the Read tool, compare them honestly with the brief, improve, repeat. Three rounds at least. For anything audible: render WAVs and check spectra and rhythm in numbers. For logic: tests that would fail if the thing broke.
9. **Signs of a generated game to avoid:** plain boxes as props, perfectly straight edges, floating or intersecting parts, flat even light, empty rooms, everything equally clean, equal spacing, symmetrical faces, sliding people, default fonts, emoji, rounded cards, silence.

## Report (your last message, 250 words at most)

- **Exists:** what is there now, by file
- **See it:** exact commands and where the pictures or sounds are
- **Checked:** each point of the brief's check, with the result; say plainly what failed or was skipped
- **Weak:** what you'd improve next
- **Needs:** what the lead must change or decide
