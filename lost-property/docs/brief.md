# Build "Lost Property", a detective game

Build a complete, polished detective game set in a lost property office, at the best quality you can reach. I want a game people would happily pay for on Steam and streamers would want to solve on camera, not a prototype. Take all the time and all the subagents you need.

Run this on your own from start to finish. This prompt gives you the idea and the bar; the rest is yours. Be inventive, surprise me, write down what you decide, and keep going. Ask me only when you can't continue without me. Write your messages to me in Turkish; the game, code and docs are in English.

Put everything in a new folder in this repo and leave the other projects alone. Save this prompt there as `docs/brief.md` and read it again at every milestone. Tell me about the game without spoiling its solutions; keep those in `docs/` and mark them as spoilers.

## The idea

You work the desk of a city's lost property office. People come to claim what they lost, and some of them are lying. You turn the object over, open its pockets, read the ticket stub, the scratch, the half-finished letter, question the claimant, and decide who gets it. Small cases stand on their own, but certain objects belong together, and slowly they reveal one large mystery.

Keep three things: the player does the deducing and the game never does it for them, handling the objects is a pleasure, and the small cases build to an ending that makes people want to talk about it. Everything else is open, including the name, the city and the era. If you find a better version of this idea, make that one and tell me why.

## 1. Research first

Before designing, study the best deduction games and why they caught on. Start with The Roottrees are Dead, The Case of the Golden Idol, Return of the Obra Dinn, Papers, Please and Her Story. Look closely at Lost But Found, a lost property job game, and make ours clearly different. Then find others yourself, including some that flopped. Use store pages, reviews from people who loved them and people who quit, developer write-ups, and what streamers played, but avoid copying any puzzle.

Write `docs/research.md`:
- what hooks players in the first case, and what keeps them until the end
- how these games confirm a right answer without letting players guess their way through
- how clues, difficulty and revelations are paced
- why people get stuck, quit, refund or complain
- the design rules you draw from this for our game

Separate what sources say from what you infer, and link the sources. Take lessons, not material: no names, art, text or sound from other games or real brands.

## 2. Design

Write `docs/design.md` from those rules: how you examine, question and decide, what happens after a wrong decision, the hint system, the art direction, the sound, and the ending. Say which research finding each big choice answers. Aim for roughly 5 to 7 hours. Include at least one big idea of your own that changes how the player looks at earlier cases.

Write the whole mystery before building it, in `docs/story-bible.md`: the true events, a timeline, every character, every object, who knows what and who lies about what. For every case, list the clues, the chain of reasoning to the answer, and why each other answer is wrong. The rest of the game follows this file.

## 3. Plan every task

Before writing game code, break the game into tasks in `docs/plan.md`, grouped into milestones that each end in a playable build. Every task gets a goal, the files it owns, its dependencies, a check that proves it is done, a status, and a difficulty from 1 to 5. Rate how hard it is to get right, not how long it takes. If a task mixes levels, split it.

| Level | Kind of task | `model` | `effort` |
|---|---|---|---|
| 5 | Hardest: core architecture, the main mystery, or several systems that have to work together | `opus` (Opus 5.6) | `max` |
| 4 | Hard: one complex system or case, or art and writing the whole game is judged by | `opus` (Opus 5.6) | `xhigh` |
| 3 | Medium: a clear feature with some design choices | `opus` (Opus 5.6) | `high` |
| 2 | Easy: follows a pattern that already exists | `opus` (Opus 5.6) | `medium` |
| 1 | Easiest: filling in data, text, batches of small fixes | `sonnet` (Sonnet 5.6) | `max` |

Run every planned task in its own subagent and set `model` and `effort` from this table on every Agent call. Keep level 5 for the few tasks that truly need it. If a setting isn't available, use the closest and tell me.

You are the lead: research, design, planning, integration and the final say on quality are your own job. Run each task's check yourself before you mark it done. If a task fails twice, raise it one level and give it to a new agent. Run independent tasks in parallel, but never let two agents edit the same files at once.

## 4. Prove the fun, then widen

First build only the first working day: three or four cases at final quality, with finished art, sound, writing and feel, and the first hint of the larger mystery. Try a few different ways to examine and decide, and keep the best. If solving a case doesn't give a real "aha", fix that before building anything else. Then build the rest milestone by milestone, and end with a full pass on polish and pacing.

## 5. Quality bar

- **Fair:** every answer can be reasoned out from what the player has seen, and never needs a lucky guess or outside knowledge.
- **Writing:** short, specific and human. Each claimant has a voice of their own, and liars lie for believable reasons.
- **Look:** one distinctive 2D style, kept everywhere. Objects are detailed enough to reward a close look, and every clue can be read clearly.
- **Feel:** picking up, turning, opening and stamping things answers at once with movement and sound.
- **Avoid the signs of a generated game:** emoji as icons, default fonts, generic rounded cards, flat placeholder shapes, walls of text, stock characters, clues that are announced as clues, silence.

## 6. Check your own work

Build a test mode early, so that scripts can play the game, jump to any case and take screenshots. At every milestone:
- **Play it** from a new save with real mouse and keyboard input, including saving and loading.
- **Solve it blind:** give new agents only what a player would see, never the story bible or the code. Record where they get stuck, what they guess, and any other answer they can defend. Fix every unfair or ambiguous case.
- **Check the facts:** compare every date, name, object and statement in the game with the story bible. The only contradictions are the ones you planted.
- **Look at it:** study screenshots, confirm that every visual clue can be seen, and fix the weakest things.
- **Review it:** a new agent that hasn't seen the code plays the build and reviews it like a strict Steam critic. The milestone closes when it finds nothing serious.

You can't hear the game or judge fun the way a person does, so tell me what I should try and listen for myself.

## 7. Platform and assets

- A single-player desktop browser game in TypeScript, with the rendering library you judge best. Keep it easy to package as a desktop app for Steam later.
- Keep all text apart from the code, so the game can be translated later.
- Publish it as a private artifact that carries everything it needs, so I can open the link and play with nothing to install.
- Use only free tools and assets: make art, sound and music in code, or take them from CC0 sources. Don't use fal.ai, ElevenLabs or any other paid service, even if a key or connector is available. List every asset's source and licence in `docs/credits.md`.

## 8. Progress and finish

- Commit and push after every finished task and keep `docs/plan.md` current, so that a new session could carry on from it alone.
- At every milestone, send me the build at the same link, a few spoiler-free screenshots and a few lines on what's new. Then keep going without waiting for me.
- It is finished when every task has passed its check, blind solvers can reach the ending by reasoning, no placeholder art, missing sound or console error is left, and the last review finds nothing serious. In the final report, say what you tested, what you couldn't, and what is still weak.

If an earlier session has already pushed a `docs/plan.md` for this game, on any branch of this repo, carry on from it. Otherwise start with section 1.
