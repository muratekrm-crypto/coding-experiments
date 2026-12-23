# Build "The Lying Map", a puzzle game

Build a complete, polished puzzle game where changing the map changes the world, at the best quality you can reach. I want a game people would happily pay for on Steam and streamers would want to play on camera, not a prototype. Take all the time and all the subagents you need.

Run this on your own from start to finish. This prompt gives you the idea and the bar; the rest is yours. Be inventive, surprise me, write down what you decide, and keep going. Ask me only when you can't continue without me. Write your messages to me in Turkish; the game, code and docs are in English.

Put everything in a new folder in this repo and leave the other projects alone. Save this prompt there as `docs/brief.md` and read it again at every milestone.

## The idea

You carry a map, and the world believes whatever it says. Rub out a river and its bed runs dry. Draw a bridge and it is there. Move a label, change the scale, fold the paper, and the land obeys. You are always in two places at once: standing in the world, and holding the pen above it.

Keep three things: the map and the world always agree, instantly and visibly; a few simple rules combine into surprising solutions; and the game keeps finding new things a map can do. Everything else is open, including the name, the story and how much freedom the pen gives. If you find a better version of this idea, make that one and tell me why.

## 1. Research first

Before designing, study the best puzzle games built on one strong idea and why they caught on. Start with Baba Is You, Viewfinder, A Monster's Expedition, The Witness and Portal. Look closely at Carto, where players rearrange pieces of a map, and make ours clearly different. Then find others yourself, including some that flopped. Use store pages, reviews from people who loved them and people who quit, developer write-ups, and what streamers played.

Write `docs/research.md`:
- what hooks players in the first ten minutes, and what keeps them until the end
- how rules are taught without words, combined, and retired before they grow stale
- why people get stuck, quit, refund or complain
- what makes these games fun to watch
- the design rules you draw from this for our game

Separate what sources say from what you infer, and link the sources. Take lessons, not material: no names, puzzles, art, text or sound from other games or real brands.

## 2. Design

Write `docs/design.md` from those rules: the exact rules of the map, how the player draws and erases, the order in which ideas arrive, the world, a light story, the art direction, the sound, and the ending. Say which research finding each big choice answers. Aim for roughly 4 to 6 hours, with optional harder puzzles for people who want more. Include at least one big idea of your own that changes what the player thinks the map is.

Drawing should feel free, but the game has to understand it reliably. Choose a drawing system that never leaves the player wondering why a line didn't count.

## 3. Plan every task

Before writing game code, break the game into tasks in `docs/plan.md`, grouped into milestones that each end in a playable build. Every task gets a goal, the files it owns, its dependencies, a check that proves it is done, a status, and a difficulty from 1 to 5. Rate how hard it is to get right, not how long it takes. If a task mixes levels, split it.

| Level | Kind of task | `model` | `effort` |
|---|---|---|---|
| 5 | Hardest: core architecture, or several systems that have to work together | `opus` (Opus 5.6) | `max` |
| 4 | Hard: one complex system or puzzle set, or art the whole game is judged by | `opus` (Opus 5.6) | `xhigh` |
| 3 | Medium: a clear feature with some design choices | `opus` (Opus 5.6) | `high` |
| 2 | Easy: follows a pattern that already exists | `opus` (Opus 5.6) | `medium` |
| 1 | Easiest: filling in data, text, batches of small fixes | `sonnet` (Sonnet 5.6) | `max` |

Run every planned task in its own subagent and set `model` and `effort` from this table on every Agent call. Keep level 5 for the few tasks that truly need it. If a setting isn't available, use the closest and tell me.

You are the lead: research, design, planning, integration and the final say on quality are your own job. Run each task's check yourself before you mark it done. If a task fails twice, raise it one level and give it to a new agent. Run independent tasks in parallel, but never let two agents edit the same files at once.

## 4. Prove the fun, then widen

First build only one small area with 6 to 8 puzzles, at final quality, with finished art, sound and feel. Before that, sketch several versions of the map rules with plain shapes and keep the one that gives the most surprising puzzles from the fewest rules. If changing the map isn't a delight before there is any puzzle, fix that first. Then build the rest milestone by milestone, and end with a full pass on polish and pacing.

## 5. Quality bar

- **Magic:** when the map changes, the world transforms in front of the player with movement and sound. This is the moment people will share, so make it beautiful.
- **Look:** one distinctive style in which the paper map and the living world clearly belong together. A single screenshot should explain the idea.
- **Puzzles:** each one has a point of its own, and the solution feels clever, never fiddly. Cut any puzzle that only repeats another.
- **Kindness:** undo and reset work instantly, the player can never be trapped for good, and a gentle hint system helps without giving the answer away.
- **Clarity:** players learn by playing, not by reading.
- **Avoid the signs of a generated game:** emoji as icons, default fonts, generic rounded cards, flat placeholder shapes, empty scenery, walls of text, silence.

## 6. Check your own work

Build a test mode early, so that scripts can play the game, jump to any puzzle and take screenshots. At every milestone:
- **Play it** from a new save with real mouse and keyboard input, including saving and loading.
- **Prove every puzzle:** store a working solution for each one and replay them all after every change to the rules. Search for shortcuts that skip the intended idea; keep the delightful ones and close the rest.
- **Solve it blind:** give new agents only what a player would see. Record where they get stuck and which rule they misunderstood, then fix the teaching.
- **Look at it:** study screenshots and strips of consecutive frames, and fix the weakest things you see.
- **Review it:** a new agent that hasn't seen the code plays the build and reviews it like a strict Steam critic. The milestone closes when it finds nothing serious.

You can't hear the game or judge fun the way a person does, so tell me what I should try and listen for myself.

## 7. Platform and assets

- A single-player desktop browser game in TypeScript, with the rendering library you judge best. Keep it smooth on an ordinary laptop and easy to package as a desktop app for Steam later.
- Publish it as a private artifact that carries everything it needs, so I can open the link and play with nothing to install.
- Use only free tools and assets: make art, sound and music in code, or take them from CC0 sources. Don't use fal.ai, ElevenLabs or any other paid service, even if a key or connector is available. List every asset's source and licence in `docs/credits.md`.

## 8. Progress and finish

- Commit and push after every finished task and keep `docs/plan.md` current, so that a new session could carry on from it alone.
- At every milestone, send me the build at the same link, a few screenshots and a few lines on what's new. Then keep going without waiting for me.
- It is finished when every task has passed its check, every puzzle has a replayed solution, a new player can reach the ending without anything breaking, no placeholder art, missing sound or console error is left, and the last review finds nothing serious. In the final report, say what you tested, what you couldn't, and what is still weak.

If an earlier session has already pushed a `docs/plan.md` for this game, on any branch of this repo, carry on from it. Otherwise start with section 1.
