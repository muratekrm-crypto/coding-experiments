# Task 09: app shell and test mode (level 3)

Read `docs/architecture.md` 4, 5, 8, 9, `docs/design.md` 14 (last paragraph) and R17, R19 in `docs/research.md` part 6, `docs/view-howto.md`, `docs/content-howto.md`.

You own `src/app/**` (not `voice.ts`, `teach.ts`), `src/main.ts`, `tools/{play,shots,strip}.mjs`, `tests/app/**`, `tests/e2e/**`.

## Goal

The shell that holds a run, never loses it, and lets our tools play like a person.

## What to build

1. **Game controller.** `dispatch(action)`: apply to the core, save, hand the events to whoever is listening (director, voice, teaching, profile), keep the action list for replays. A small `Hud` contract so that task 10 can plug its scene in; until then a plain but tidy scene that shows price, tile, hand and legal actions is enough to test with (it is replaced by task 10).
2. **Save.** Versioned JSON with a checksum in `localStorage`, written after every action; the previous good copy is kept and used if the newest one is damaged; migration hook; storage missing or full must never break the game (say it once, in a friendly way, offer the run as text to copy). If `window.claude?.hot` exists: snapshot the state and start from `window.claude.hot.data` or `ready()`. Settings and profile are separate documents.
3. **Settings:** volumes, speed, reduced motion, no flashes, large text, fullscreen; applied live.
4. **Test mode.** `window.__fo` as in `architecture.md` 8, URL parameters `seed`, `speed`, `scene`, `mute`, `clock=manual`.
5. **Tools.** `npm run play -- --seed abc --runs 1 --speed 8`: plays the built page in Chromium with real mouse moves, clicks and keys found through `rects()`, choosing actions with a simple policy, reloading the page in the middle, checking after every action that what the core says and what is on screen agree (price, tile, hand size), collecting console errors; exits non-zero on any problem. `npm run shots -- --seed abc --at 5,9 --size 1280x720 --scale 1`: stills at given action numbers or scenes. `npm run strip -- --seed abc --action 7 --frames 16 --every 50`: steps the clock by hand and writes a contact sheet of consecutive frames with their times. All under a minute.
6. **Eyes and hands.** `node tools/hands.mjs start [--seed abc] [--size 1280x720]` keeps one browser with the built page open in the background, and every further call does one thing and comes back at once: `shot [file]`, `move x y`, `click x y`, `drag x y x y`, `key Enter`, `wait 800`, `strip 12 60 [file]` (so many pictures, so many ms apart, on one sheet), `reload`, `errors`, `stop`. Coordinates are those of the picture. This is how the lead, the critics and people who have never seen the game play it by hand through pictures, so it must be hard to break and must never tell more than a player could see. It stops by itself after half an hour without a call.

## Check

Unit tests for save, damage, migration, missing storage, settings. An end-to-end test that plays one seeded haggle by clicks and keys, reloads twice in the middle, and ends in exactly the state that the core reaches from the same action list.
