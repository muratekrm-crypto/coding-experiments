# For everybody who builds a task

You are one of several builders of **Final Offer**, a haggling card roguelike played as a shadow theatre. The lead integrates your work. You work in your own git worktree; everything of ours lives in `final-offer/`. Never touch the other projects in the repo.

Before you start, read `docs/plan.md` ("How we work", and your row), then the documents your brief names. They are decisions, not suggestions; if one of them is wrong, do the sensible thing and say so in your report.

**What "done" means**
- The check in your row passes, `npm run check` is green, `npm run build` still gives one file that opens without console errors.
- Nothing you leave behind is a placeholder. No emoji, no default fonts, no TODO, no dead code, no debug output.
- Text in the game is British English, short, and follows `docs/writing.md`.
- Your files read well: small functions, clear names, comments only where the reason is not obvious.

**How to work**
- Your worktree starts from `main`, which does not have the game. First run `git merge --ff-only claude/quirky-faraday-51rrbn` in it, then `cd final-offer && npm ci`.
- Playwright and Chromium are installed globally: a `.cjs`/`.mjs` script can `createRequire` and `require('playwright')`; `chromium.launch()` needs no options; never run `playwright install`. Software rendering is slow: prefer small viewports and step the clock by hand instead of waiting. Screenshots only you look at: deviceScaleFactor 1.
- Look at what you make. Read your screenshots as images, name the three weakest things, fix them, look again; at least two rounds.
- Four cores are shared by several builders: one browser at a time, no watchers or servers left running, stop only processes you started (by their pid), no single command much longer than a minute. Use your own port if you need a server.
- Temporary files go to `/tmp/claude-0/s/724359700200/scratchpad/tNN` (NN = your task number).
- No paid services, no fal.ai, no ElevenLabs, no assets from the web except fonts and packages that `package.json` already lists. Art, sound and music are made in code by us.
- Take no names, art, text or sound from other games or real brands.

**Finishing**
- Commit in your worktree; small, meaningful commits are fine. End every message with exactly:

  ```
  Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>
  Claude-Session: https://claude.ai/code/session_019GsZw3iE4fy935GBxmmtDs
  ```

  No other mention of models or tools in code, docs or commits. Do not push, do not merge, do not open pull requests.
- If you added or changed something other builders rely on, update `docs/architecture.md` in the same commit.
- Report in at most 250 words: what exists now, decisions you took, what is still weak, exactly how to check it, path and branch of your worktree.
