# Build "Good as New", a 3D car repair game

Build a complete, polished first-person 3D game about running one small repair shop in a Turkish car repair district, at the best quality you can reach. I want a game people would happily pay for on Steam and streamers would want to play on camera, not a prototype. Take all the time and all the subagents you need.

Run this on your own from start to finish. This prompt gives you the idea and the bar; the rest is yours. Be inventive, surprise me, write down what you decide, and keep going. Ask me only when you can't continue without me. Write your messages to me in Turkish; the game, code and docs are in English.

Put everything in a new folder in this repo and leave the other projects alone. Save this prompt there as `docs/brief.md` and read it again at every milestone.

## The idea

You take over a worn-out shop in an oto sanayi, the noisy street where a Turkish city gets its cars fixed. A customer rolls in and says "it makes a sound". You listen, look, touch, take it for a short test and work out what is really wrong. Then you haggle over the price and choose: fix it properly, or patch it up with whatever is lying around and hope. Cars remember. A bad patch comes back days later on a tow truck, with its owner.

Keep four things: the player finds the fault, the game never points at it; working on a car with your hands is a pleasure; honest and crooked repairs are both tempting and both have consequences; and the street around you, with its rival, its apprentice and its tea, feels alive. Everything else is open, including the name. If you find a better version of this idea, make that one and tell me why.

## 1. Research first

Before designing, study the best games of this kind and why they caught on. Start with Car Mechanic Simulator 2021, Cheap Car Repair, My Summer Car and Car Service Together, then find others yourself, including some that flopped. Cheap Car Repair is the closest to our patched-up repairs, so make ours clearly different. Look into how real mechanics diagnose a car by sound, smell, smoke and feel, and into real oto sanayi streets. Use store pages, reviews from people who loved these games and people who quit, developer write-ups, and what streamers played.

Write `docs/research.md`:
- what hooks players in the first repair, and what keeps them until the end
- how jobs, tools and money are paced, and where the work turns into a chore
- why people quit, refund or complain
- what makes these games fun to watch
- the design rules you draw from this for our game

Separate what sources say from what you infer, and link the sources. Take lessons, not material: no names, art, text or sound from other games. Every car, brand and shop in our game is invented.

## 2. Design

Write `docs/design.md` from those rules: how you diagnose, repair, haggle and get paid, how consequences come back, the people of the street, progression, the art direction, the sound, and the ending. Say which research finding each big choice answers. Aim for roughly 6 to 8 hours to the ending. Put numbers on the content and hold to them. Don't compete on the number of cars or parts: a few cars with deep, interacting faults beat many shallow ones. Include at least one big idea of your own that no close relative has.

Build faults as a simulation, not a list of scripted jobs: causes produce symptoms, one symptom can have several causes, and a patch changes what fails next.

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

First build only the shop, one car, a handful of faults and two customers, at final quality, with finished art, sound and feel. Include one patched repair that comes back. Try two or three art directions and a few ways of handling tools and parts, and keep the best. If finding a fault isn't exciting and fixing it isn't satisfying, solve that before adding content. Then build the rest milestone by milestone, and end with a full pass on polish and balance.

## 5. Quality bar

- **Look:** one 3D art style that every asset keeps to. A stylised look finished everywhere beats realism that only some assets reach. Real lighting, shadows and materials: oil, rust, chrome, dust in the light from the shop door.
- **Cars:** they are the stars. Clean shapes, believable engine bays, parts that visibly come off and go back on.
- **Feel:** every bolt, panel, spark and engine start answers at once with movement and sound. Cut repetition: once a job is mastered, the player gets a faster way to do it.
- **People:** characters are really animated, with faces and habits you remember.
- **Fair:** every fault can be worked out from what the player can see, hear or test. Give every important sound a visual sign too, so the game works muted.
- **Performance:** smooth on an ordinary laptop.
- **Avoid the signs of a generated game:** plain boxes as props, capsule-shaped or sliding people, flat even light, bare rooms, emoji as icons, default fonts, generic rounded cards, walls of tutorial text, silence.

## 6. Check your own work

The cloud machine may have few CPU cores and no GPU, so let only one or two agents render at once, set budgets for draw calls, triangles and textures, and don't quote frame rates measured here. Build a test mode early, so that scripts can play the game, speed it up, move the camera and take screenshots. At every milestone:
- **Play it** from a new save with real mouse and keyboard input, including saving and loading.
- **Look at it:** study screenshots and strips of consecutive frames next to the best games you researched. Compare finish, detail and light, and fix what falls short.
- **Diagnose blind:** give new agents only what a player would see and the sound described in words. Fix every fault they can't reason out or that has a second answer they can defend.
- **Balance it:** simulate an honest, a crooked and a careless mechanic to the ending. Each path must be playable, different and never hopeless.
- **Review it:** a new agent that hasn't seen the code plays the build and reviews it like a strict Steam critic. The milestone closes when it finds nothing serious.

You can't hear the game or judge fun the way a person does, so tell me exactly what to try and listen for myself, above all the engine sounds.

## 7. Platform and assets

- A single-player desktop browser game in TypeScript, with Three.js unless something else is clearly better. Keep it easy to package as a desktop app for Steam later.
- Publish it as a private artifact that carries everything it needs, so I can open the link and play with nothing to install. Mouse look must also work where pointer lock is blocked.
- Use only free tools and assets: make models, textures, sound and music in code, or take them from CC0 sources. Don't use fal.ai, ElevenLabs or any other paid service, even if a key or connector is available. List every asset's source and licence in `docs/credits.md`.

## 8. Progress and finish

- Commit and push after every finished task and keep `docs/plan.md` current, so that a new session could carry on from it alone.
- At every milestone, send me the build at the same link, a few screenshots and a few lines on what's new. Then keep going without waiting for me.
- It is finished when every task has passed its check, a new player can reach the ending without anything breaking, no placeholder art, missing sound or console error is left, and the last review finds nothing serious. In the final report, say what you tested, what you couldn't, and what is still weak.

If an earlier session has already pushed a `docs/plan.md` for this game, on any branch of this repo, carry on from it. Otherwise start with section 1.
