# Build "Under the Wallpaper", a 3D renovation mystery

Build a complete, polished first-person 3D game about renovating one old apartment and uncovering the lives hidden in its walls, at the best quality you can reach. I want a game people would happily pay for on Steam and streamers would want to play on camera, not a prototype. Take all the time and all the subagents you need.

Run this on your own from start to finish. This prompt gives you the idea and the bar; the rest is yours. Be inventive, surprise me, write down what you decide, and keep going. Ask me only when you can't continue without me. Write your messages to me in Turkish; the game, code and docs are in English.

Put everything in a new folder in this repo and leave the other projects alone. Save this prompt there as `docs/brief.md` and read it again at every milestone. Tell me about the game without spoiling its secrets; keep those in `docs/` and mark them as spoilers.

## The idea

You are hired to renovate a single flat in an old Istanbul apartment building. You peel the wallpaper, and there is another one beneath it. The 1990s come off, then the 1970s, then the 1950s, and with each layer come the traces of the people who lived there: a height chart on a door frame, a letter behind a tile, a door someone papered over. Piece by piece you understand what happened in this home. Everything you uncover, you must also decide about: keep it, restore it, or cover it for good. Those choices shape what the flat becomes, who will live there next, and which truth survives.

Keep four things: peeling, scraping and restoring are deeply satisfying by themselves; the walls really hold their layers, so the player digs through time by hand; the player pieces the story together and the game never explains it for them; and what you keep or destroy matters at the end. Everything else is open, including the name. If you find a better version of this idea, make that one and tell me why.

## 1. Research first

Before designing, study two kinds of games and why they caught on. For the work: House Flipper 1 and 2, PowerWash Simulator and Potato Please. For the story: What Remains of Edith Finch, Gone Home, Unpacking and Return of the Obra Dinn. Look at The House Between Times, whose premise may be close, and make ours clearly different. Then find others yourself, including some that flopped. Use store pages, reviews from people who loved them and people who quit, developer write-ups, and what streamers played. Study how Turkish homes, wallpaper, furniture and objects really looked in each decade.

Write `docs/research.md`:
- what makes the physical work satisfying, and when it becomes a chore
- how story told through objects keeps people curious until the end
- why people quit, refund or complain
- what makes these games fun to watch
- the design rules you draw from this for our game

Separate what sources say from what you infer, and link the sources. Take lessons, not material: no names, art, text or sound from other games or real brands.

## 2. Design

Write `docs/design.md` from those rules: the tools, how layers work, how the player examines and connects what they find, the keep-or-cover choices, progression from room to room, the art direction, the sound, and the endings. Say which research finding each big choice answers. Aim for roughly 4 to 6 hours. One flat, made with great care, is enough. Include at least one big idea of your own that changes how the player sees the rooms they have already finished.

Write the whole story before building it, in `docs/story-bible.md`: every family, a timeline, what each room looked like in each period, every object, who hid what and why, and what each ending reveals. For everything the player can work out, list the clues that lead there. The rest of the game follows this file. Treat the people and their times with care, and keep them invented.

## 3. Plan every task

Before writing game code, break the game into tasks in `docs/plan.md`, grouped into milestones that each end in a playable build. Every task gets a goal, the files it owns, its dependencies, a check that proves it is done, a status, and a difficulty from 1 to 5. Rate how hard it is to get right, not how long it takes. If a task mixes levels, split it.

| Level | Kind of task | `model` | `effort` |
|---|---|---|---|
| 5 | Hardest: core architecture, the main mystery, or several systems that have to work together | `opus` (Opus 5.6) | `max` |
| 4 | Hard: one complex system with tricky behaviour, or art and writing the whole game is judged by | `opus` (Opus 5.6) | `xhigh` |
| 3 | Medium: a clear feature with some design choices | `opus` (Opus 5.6) | `high` |
| 2 | Easy: follows a pattern that already exists | `opus` (Opus 5.6) | `medium` |
| 1 | Easiest: filling in data, text, batches of small fixes | `sonnet` (Sonnet 5.6) | `max` |

Run every planned task in its own subagent and set `model` and `effort` from this table on every Agent call. Keep level 5 for the few tasks that truly need it. If a setting isn't available, use the closest and tell me.

You are the lead: research, design, planning, integration and the final say on quality are your own job. Run each task's check yourself before you mark it done. If a task fails twice, raise it one level and give it to a new agent. Run independent tasks in parallel, but never let two agents edit the same files at once.

## 4. Prove the fun, then widen

Begin with one wall. Try several ways of peeling layered wallpaper, with strips that tear, curl and come away under the player's hand, and keep the best. If someone wouldn't happily peel that wall with no story at all, fix it before building anything else. Then finish one room at final quality, with all its layers, its small story, one keep-or-cover choice, and finished art and sound. Only then build the rest, room by room, and end with a full pass on polish and pacing.

## 5. Quality bar

- **Look:** one 3D art style that every asset keeps to, and light that makes an empty room beautiful: dust in the sun, evening through old glass, the glow of a bare bulb. Each period is recognisable at a glance from its patterns and colours.
- **Feel:** tearing, scraping, brushing and opening answer at once with movement and sound, and every tool feels different. Work never outstays its welcome: nobody has to clear the last tiny scraps by hand.
- **Story:** quiet, specific and human. Discoveries are earned by looking, and nothing important is told in a long text.
- **Fair:** a careless player can't destroy the clues the main story needs without a clear warning.
- **Performance:** smooth on an ordinary laptop, even with every wall half peeled, and saves remember every torn edge.
- **Avoid the signs of a generated game:** plain boxes as furniture, flat even light, repeated props, bare rooms, emoji as icons, default fonts, generic rounded cards, diary pages everywhere, walls of text, silence.

## 6. Check your own work

The cloud machine may have few CPU cores and no GPU, so let only one or two agents render at once, set budgets for draw calls, triangles and textures, and don't quote frame rates measured here. Build a test mode early, so that scripts can play the game, jump to any room and layer, move the camera and take screenshots. At every milestone:
- **Play it** from a new save with real mouse and keyboard input, including saving and loading in the middle of a half-peeled wall.
- **Look at it:** study screenshots and strips of consecutive frames next to the best games you researched. Compare finish, detail and light, and fix what falls short.
- **Read it blind:** give new agents only what a player would see, never the story bible, and ask what they think happened here. Fix what they miss, misread or guess too early.
- **Check the facts:** compare every date, name, object and pattern in the flat with the story bible.
- **Review it:** a new agent that hasn't seen the code plays the build and reviews it like a strict Steam critic. The milestone closes when it finds nothing serious.

You can't hear the game or judge fun the way a person does, so tell me exactly what to try and listen for myself, above all how the peeling feels.

## 7. Platform and assets

- A single-player desktop browser game in TypeScript, with Three.js unless something else is clearly better. Keep it easy to package as a desktop app for Steam later.
- Keep all text apart from the code, so the game can be translated later.
- Publish it as a private artifact that carries everything it needs, so I can open the link and play with nothing to install. Mouse look must also work where pointer lock is blocked.
- Use only free tools and assets: make models, textures, sound and music in code, or take them from CC0 sources. Don't use fal.ai, ElevenLabs or any other paid service, even if a key or connector is available. List every asset's source and licence in `docs/credits.md`.

## 8. Progress and finish

- Commit and push after every finished task and keep `docs/plan.md` current, so that a new session could carry on from it alone.
- At every milestone, send me the build at the same link, a few spoiler-free screenshots and a few lines on what's new. Then keep going without waiting for me.
- It is finished when every task has passed its check, a new player can reach every ending without anything breaking, no placeholder art, missing sound or console error is left, and the last review finds nothing serious. In the final report, say what you tested, what you couldn't, and what is still weak.

If an earlier session has already pushed a `docs/plan.md` for this game, on any branch of this repo, carry on from it. Otherwise start with section 1.
