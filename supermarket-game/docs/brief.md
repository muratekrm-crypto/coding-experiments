# Build a first-person supermarket game

Build a complete, polished 3D supermarket management game in the spirit of Supermarket Simulator, at the best quality you can reach. I want a game people would happily pay for and lose whole evenings to, not a prototype. Take all the time and all the subagents you need.

Run this on your own from start to finish. Whatever this prompt leaves open is yours to decide: pick what makes the better game, write it down, and keep going. Ask me only when you can't continue without me. Write your messages to me in Turkish; the game, code and docs are in English.

Put everything in a new folder in this repo, including the `docs/` files named below, and leave the other projects alone. Save this prompt there as `docs/brief.md` and read it again at every milestone, so that its rules survive a long run.

## 1. Study the reference game

Supermarket Simulator by Nokta Games: https://store.steampowered.com/app/2670630/Supermarket_Simulator/

Research it before you design anything: the store page, patch notes, guides, reviews from people who loved it and people who quit, and the official screenshots. Download the screenshots and look at them closely (`https://store.steampowered.com/api/appdetails?appids=2670630` lists them), but keep them out of the repo.

Write `docs/reference.md`:
- the core loop, minute by minute and day by day
- what makes it satisfying and hard to put down
- how money, prices and unlocks are paced
- how it looks, sounds and controls
- what players complain about most, and what we will do better

Take the lessons, not the material: no names, logos, text, art or brands from it or from real companies. Everything in our game is invented.

## 2. Design our game

Write `docs/design.md`: name, setting, art direction, full feature list, progression, and one or two big ideas of our own that the reference doesn't have and that change how the game plays. Put numbers on the scope, such as products, customer types and hours of new content, and hold to them. Cover all of these areas; what goes into each is up to you:

- **Daily work:** ordering, unpacking, stocking, pricing, cleaning, opening and closing
- **Checkout:** scanning, cash and change, cards; it should still feel good on the hundredth customer
- **Customers:** different people with their own lists, budgets and moods, who react to prices, empty shelves and queues
- **Products:** a big catalogue with packaging you can read, storage needs and unlocks
- **Economy:** supplier prices, demand, bills, loans and real risk
- **Building:** furniture, expansion and decoration
- **Staff:** hiring, roles, and work you can watch them do
- **Progression:** goals, events and surprises, with something new to reach for over several hours of play
- **First-time players:** they learn by playing, not by reading
- **Interface:** HUD, store computer, menus, settings, and saves that survive a reload and a new build
- **Sound and music**

## 3. Plan every task

Before writing game code, break the whole game into tasks in `docs/plan.md`. Group them into milestones of a few related systems, each ending in a playable build. Every task gets a goal, the files it owns, what it depends on, a check that proves it is done, a status, and a difficulty from 1 to 5. Rate how hard it is to get right, not how long it takes. If a task mixes levels, split it.

| Level | Kind of task | `model` | `effort` |
|---|---|---|---|
| 5 | Hardest: core architecture, or several systems that have to work together | `opus` (Opus 5.6) | `max` |
| 4 | Hard: one complex system with tricky behaviour, or art the whole game is judged by | `opus` (Opus 5.6) | `xhigh` |
| 3 | Medium: a clear feature with some design choices | `opus` (Opus 5.6) | `high` |
| 2 | Easy: follows a pattern that already exists | `opus` (Opus 5.6) | `medium` |
| 1 | Easiest: filling in data, text, batches of small fixes | `sonnet` (Sonnet 5.6) | `max` |

Run every planned task, including art, sound, tests and reviews, in its own subagent, and set `model` and `effort` from this table on every Agent call. If one of them isn't available, use the closest and tell me.

You are the lead: research, design, planning, briefing, integration and the final say on quality are your own job. When an agent hands in its work, run its check yourself before you mark it done. If a task fails twice, raise it one level and give it to a new agent. Change the plan as you learn, but don't shrink it to finish sooner.

## 4. Build in this order

1. The foundation that every other task plugs into.
2. One small piece of the game at final quality: one aisle, one checkout, a few customers and a first version of our big idea, with finished art, sound and feel. Try two or three art directions on it and keep the best. Don't widen until this piece meets the quality bar below.
3. Everything else, milestone by milestone, then a full pass on polish and balance.

Run independent tasks in parallel, but never let two agents edit the same files at once. Worktree copies start from the repo's default branch unless `worktree.baseRef` is set to `head`, so make sure each agent starts from the current work. Brief every agent with the design rules, the files it owns, the interfaces it must keep to, and its check.

## 5. Quality bar

- **Look:** one art style that every asset keeps to. A stylised look finished everywhere beats realism that only some assets reach. Proper lighting, shadows and materials, and characters that are really animated.
- **Feel:** every action answers at once with movement and sound.
- **Performance:** smooth on an ordinary laptop with a full store.
- **Avoid the usual signs of a generated game:** plain coloured boxes as products, capsule-shaped or sliding people, flat even light, bare rooms, emoji as icons, default fonts, translucent rounded cards everywhere, walls of tutorial text, silence.

## 6. Check your own work

The cloud machine has 4 CPU cores and no GPU, and draws 3D at only a few frames per second. So let only one or two agents render at once, set budgets for draw calls, triangles and textures, and don't quote frame rates measured here. Build a test mode from the start: scripts can advance the game at a fixed step, perform player actions, and move the camera for screenshots.

At every milestone:
- **Play it:** a script plays full days from opening to closing, with both payment types, saving and loading. At least one of those days uses only real mouse and keyboard events.
- **Look at it:** put our screenshots next to the reference's and compare finish, detail and light, not style. Judge movement on strips of consecutive frames. Fix what falls short before moving on.
- **Listen to it:** you can't hear the game, so check from event logs and measured loudness that every action has its sound, and tell me what to listen for.
- **Balance it:** simulate weeks of in-game time as a careless, an average and an expert player. Tune until none of them gets stuck, goes broke without warning, or runs out of things to work towards too early.
- **Review it:** a new agent that hasn't seen the code plays the build and reviews it like a strict Steam critic. The milestone closes when it finds nothing serious.

## 7. Platform and assets

- A single-player desktop browser game in TypeScript, with Three.js unless something else is clearly better.
- I want to open it from this app and play, with nothing to install, so publish it as a private artifact that carries everything it needs. Mouse look must also work where pointer lock is blocked.
- Use only free tools and assets. Make models, textures, sound and music in code, or take them from CC0 libraries such as Quaternius, Poly Haven, ambientCG and OpenGameArt (CC0 entries only).
- Don't use fal.ai, ElevenLabs or any other paid outside service, even if a key or connector for it is available here.
- List the source and licence of every asset in `docs/credits.md`.

## 8. Progress and finish

- Commit and push after every finished task and keep `docs/plan.md` current, so that a new session could carry on from it alone.
- At every milestone, send me the build at the same link, two or three screenshots and a few lines on what's new. Then keep going without waiting for me.
- It is finished when every task in the plan has passed its check, a new player can get from the first day to the last unlock without anything breaking, no placeholder art, missing sound or console error is left, and the last review finds nothing serious. In the final report, say what you tested, what you couldn't test, and what is still weak.

If an earlier session has already pushed a `docs/plan.md` for this game, on any branch of this repo, carry on from it. Otherwise start with section 1.
