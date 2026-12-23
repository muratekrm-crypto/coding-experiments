# Build "One More Passenger", an incremental game

Build a complete, polished incremental game about cramming an impossible number of people into one tiny minibus, at the best quality you can reach. I want a game people would happily pay for on Steam and streamers would want to play on camera, not a prototype. Take all the time and all the subagents you need.

Run this on your own from start to finish. This prompt gives you the idea and the bar; the rest is yours. Be inventive, surprise me, write down what you decide, and keep going. Ask me only when you can't continue without me. Write your messages to me in Turkish; the game, code and docs are in English.

Put everything in a new folder in this repo and leave the other projects alone. Save this prompt there as `docs/brief.md` and read it again at every milestone.

## The idea

You drive a dolmuş, the shared minibus of Turkish cities, and there is always room for one more. You squash soft, wobbly people in, the bus bulges, and you choose when to pull away: leave in time and everyone pays, push too far and it bursts. The money makes the bus bigger, stranger and more automatic. It starts with about 10 passengers and ends, absurdly, with the 1,000,000th.

Keep three things: the goal fits in one sentence, the squeezing is funny and satisfying by itself, and the game has a real ending. Everything else is open, including the name. If you find a better version of this idea, make that one and tell me why.

## 1. Research first

Before designing, study the best incremental games and why they caught on. Start with Nodebuster, Tower Wizard, Quadrillion Carrots, Shleep, Bills Must Be Paid and Cookie Clicker, then find others yourself, including some that flopped. Use store pages, reviews from people who loved them and people who quit, developer write-ups, and what streamers played.

Write `docs/research.md`:
- what hooks players in the first five minutes, and what keeps them until the end
- how upgrades, costs and new mechanics are paced
- why people quit, refund or complain
- what makes these games fun to watch
- the design rules you draw from this for our game

Separate what sources say from what you infer, and link the sources. Take lessons, not material: no names, art, text or sound from other games or real brands.

## 2. Design

Write `docs/design.md` from those rules: the core loop, the progression from the first passenger to the last, the upgrades, the art direction, the sound, and the ending. Say which research finding each big choice answers. Aim for roughly 3 to 4 hours to the ending, with something new arriving often enough that it never becomes only waiting for numbers. Include at least one big idea of your own that changes how the game plays partway through.

## 3. Plan every task

Before writing game code, break the game into tasks in `docs/plan.md`, grouped into milestones that each end in a playable build. Every task gets a goal, the files it owns, its dependencies, a check that proves it is done, a status, and a difficulty from 1 to 5. Rate how hard it is to get right, not how long it takes. If a task mixes levels, split it.

| Level | Kind of task | `model` | `effort` |
|---|---|---|---|
| 5 | Hardest: core architecture, or several systems that have to work together | `opus` (Opus 5.6) | `max` |
| 4 | Hard: one complex system with tricky behaviour, or art the whole game is judged by | `opus` (Opus 5.6) | `xhigh` |
| 3 | Medium: a clear feature with some design choices | `opus` (Opus 5.6) | `high` |
| 2 | Easy: follows a pattern that already exists | `opus` (Opus 5.6) | `medium` |
| 1 | Easiest: filling in data, text, batches of small fixes | `sonnet` (Sonnet 5.6) | `max` |

Run every planned task in its own subagent and set `model` and `effort` from this table on every Agent call. Keep level 5 for the few tasks that truly need it. If a setting isn't available, use the closest and tell me.

You are the lead: research, design, planning, integration and the final say on quality are your own job. Run each task's check yourself before you mark it done. If a task fails twice, raise it one level and give it to a new agent. Run independent tasks in parallel, but never let two agents edit the same files at once.

## 4. Prove the fun, then widen

First build only the stretch from 10 to 100 passengers, at final quality, with finished art, sound and feel. Try a few different takes on the squeezing and keep the best. If it isn't fun with every upgrade removed, fix that before building anything else. Then build the rest milestone by milestone, and end with a full pass on polish and balance.

## 5. Quality bar

- **Feel:** every push, squash, wobble and burst answers at once with movement and sound.
- **Look:** one distinctive 2D style, kept everywhere. A single screenshot should explain the game and make someone smile.
- **Scale:** the crowd must really look enormous, yet run smoothly on an ordinary laptop. Don't simulate every passenger one by one.
- **Clarity:** players learn by playing, and always see what to reach for next.
- **Avoid the signs of a generated game:** emoji as icons, default fonts, generic rounded cards, flat placeholder shapes, walls of text, silence.

## 6. Check your own work

Build a test mode early, so that scripts can play the game, speed it up and take screenshots. At every milestone:
- **Play it** from a new save with real mouse and keyboard input, including saving and loading.
- **Look at it:** study screenshots and strips of consecutive frames, and fix the weakest things you see.
- **Balance it:** simulate a careless, an average and an expert player to the ending. Nobody should get stuck, hit a long dead stretch, or finish far too early.
- **Review it:** a new agent that hasn't seen the code plays the build and reviews it like a strict Steam critic. The milestone closes when it finds nothing serious.

You can't hear the game or judge fun the way a person does, so tell me what I should try and listen for myself.

## 7. Platform and assets

- A single-player desktop browser game in TypeScript, with the rendering library you judge best. Keep it easy to package as a desktop app for Steam later.
- Publish it as a private artifact that carries everything it needs, so I can open the link and play with nothing to install.
- Use only free tools and assets: make art, sound and music in code, or take them from CC0 sources. Don't use fal.ai, ElevenLabs or any other paid service, even if a key or connector is available. List every asset's source and licence in `docs/credits.md`.

## 8. Progress and finish

- Commit and push after every finished task and keep `docs/plan.md` current, so that a new session could carry on from it alone.
- At every milestone, send me the build at the same link, a few screenshots and a few lines on what's new. Then keep going without waiting for me.
- It is finished when every task has passed its check, a new player can reach the ending without anything breaking, no placeholder art, missing sound or console error is left, and the last review finds nothing serious. In the final report, say what you tested, what you couldn't, and what is still weak.

If an earlier session has already pushed a `docs/plan.md` for this game, on any branch of this repo, carry on from it. Otherwise start with section 1.
