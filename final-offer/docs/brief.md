# Build "Final Offer", a haggling card roguelike

Build a complete, polished roguelike deckbuilder where every battle is a haggle in a grand bazaar, at the best quality you can reach. I want a game people would happily pay for on Steam and streamers would want to play on camera, not a prototype. Take all the time and all the subagents you need.

Run this on your own from start to finish. This prompt gives you the idea and the bar; the rest is yours. Be inventive, surprise me, write down what you decide, and keep going. Ask me only when you can't continue without me. Write your messages to me in Turkish; the game, code and docs are in English.

Put everything in a new folder in this repo and leave the other projects alone. Save this prompt there as `docs/brief.md` and read it again at every milestone.

## The idea

You are a shopkeeper in a bazaar inspired by Istanbul's Kapalıçarşı. Your cards are haggling tricks: bluff, pour the customer a tea, swear you are selling at a loss, let them walk away and call them back. Push the price up, but not past the point where they leave. Tricks combine into absurd chains, and customers grow tougher and stranger until one legendary final buyer.

Keep three things: a haggle is easy to grasp and tense to finish, builds can break the game in delightful ways, and the customers are funny characters with habits you can read and exploit. The humour is warm and never mocks a nationality or culture. Everything else is open, including the name. If you find a better version of this idea, make that one and tell me why.

## 1. Research first

Before designing, study the best roguelike deckbuilders and why they caught on. Start with Balatro, Slay the Spire, Griftlands (its negotiation battles) and Dealer's Life (its haggling), then find others yourself, including some that flopped and any newer merchant card games. Use store pages, reviews from people who loved them and people who quit, developer write-ups, and what streamers played.

Write `docs/research.md`:
- what hooks players in the first run, and what makes them say "one more run"
- how combos, difficulty and unlocks are paced
- why people quit, refund or complain
- what makes these games fun to watch
- the design rules you draw from this, and how ours differs from its closest relatives

Separate what sources say from what you infer, and link the sources. Take lessons, not material: no names, art, text or sound from other games or real brands.

## 2. Design

Write `docs/design.md` from those rules: the rules of a haggle, the run structure, cards, lasting items, customers, unlocks, the art direction, the sound, and the ending. Say which research finding each big choice answers. Aim for runs of about 30 to 45 minutes and enough variety for 15 hours or more. Put numbers on the content and hold to them. Include at least one big idea of your own that no close relative has.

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

First build only one short run: a starter deck, a few customers and one boss, at final quality, with finished art, sound and feel. Try a few different rule sets for the haggle itself and keep the best. If a single haggle isn't tense and funny, fix that before adding content. Then build the rest milestone by milestone, and end with a full pass on polish and balance.

## 5. Quality bar

- **Feel:** cards, coins and price jumps answer at once with movement and sound, and a big chain feels like an event.
- **Look:** one distinctive 2D style, kept everywhere, with expressive customers whose mood you can read in their faces.
- **Clarity:** players always see why the price moved and what the customer may do next. They learn by playing.
- **Depth:** several very different builds can win, and choices matter from the first haggle.
- **Avoid the signs of a generated game:** emoji as icons, default fonts, generic rounded cards, flat placeholder shapes, walls of text, near-identical cards, silence.

## 6. Check your own work

Build a test mode early, so that scripts can play the game, speed it up and take screenshots. Runs use seeds, so any run can be repeated. At every milestone:
- **Play it** from a new save with real mouse and keyboard input, including saving and loading in the middle of a run.
- **Look at it:** study screenshots and strips of consecutive frames, and fix the weakest things you see.
- **Balance it:** simulate thousands of runs with careless, average and expert players. Find cards nobody should take, builds that always win, and unfair losses. Wild combos are welcome; one dominant plan is not.
- **Test the rules:** automated tests cover every card and item, and the ways they interact.
- **Review it:** a new agent that hasn't seen the code plays the build and reviews it like a strict Steam critic. The milestone closes when it finds nothing serious.

You can't hear the game or judge fun the way a person does, so tell me what I should try and listen for myself.

## 7. Platform and assets

- A single-player desktop browser game in TypeScript, with the rendering library you judge best. Keep it easy to package as a desktop app for Steam later.
- Publish it as a private artifact that carries everything it needs, so I can open the link and play with nothing to install.
- Use only free tools and assets: make art, sound and music in code, or take them from CC0 sources. Don't use fal.ai, ElevenLabs or any other paid service, even if a key or connector is available. List every asset's source and licence in `docs/credits.md`.

## 8. Progress and finish

- Commit and push after every finished task and keep `docs/plan.md` current, so that a new session could carry on from it alone.
- At every milestone, send me the build at the same link, a few screenshots and a few lines on what's new. Then keep going without waiting for me.
- It is finished when every task has passed its check, a new player can win a run and reach the ending without anything breaking, no placeholder art, missing sound or console error is left, and the last review finds nothing serious. In the final report, say what you tested, what you couldn't, and what is still weak.

If an earlier session has already pushed a `docs/plan.md` for this game, on any branch of this repo, carry on from it. Otherwise start with section 1.
