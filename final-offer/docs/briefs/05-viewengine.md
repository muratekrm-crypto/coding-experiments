# Task 05: the view engine (level 3)

Read `docs/architecture.md` (all), `docs/design.md` sections 11, 12, 14, `docs/art.md` sections 5 and 6.

You own `src/view/engine/**`, `tests/view/**`, `tools/engine-demo.html` (or similar; not part of the game build).

## Goal

The floor under every scene: drawing at the right size, moving things well, text that is sharp, input that works by mouse and by keyboard, and a clock that our tools can hold in their hand.

## What to build

1. **Stage.** Creates the Pixi application (import `pixi.js/unsafe-eval` first), a logical stage of 1280 × 720 that scales to any window and device scale, the space around it filled by the frame (a hook for the theatre), resize without flicker, WebGL context loss survived, tab hidden = paused clock and audio callback. It is often shown in a pane about 720 pixels wide and must also fill a 2560 × 1440 screen sharply. Fullscreen through a button, failing silently.
2. **Clock.** All motion uses our clock, never `performance.now()` or Pixi's ticker directly. Modes: live (with speed factor 1, 2, 4 and an upper limit on dt), and *manual*: `clock.manual()`, `clock.step(ms)` renders exactly one frame, so that a tool can take identical strips of consecutive frames on a slow machine. Seeded cosmetic random numbers, so that strips repeat.
3. **Motion.** `spring()` (stiffness, damping, kick, settle), `to()` travel with our own small set of easings, `sequence`, `parallel`, `wait`, all as promises that can be hurried (`hurry()` finishes them fast, in order, without losing end states) and cancelled when a scene leaves. Shake of the whole stage, flash, and "hit stop" with respect for the reduced-motion and no-flash settings.
4. **Text.** A factory with our styles (Rakkas for prices, names, titles; Alegreya Sans for the rest), rendered at device resolution, outline and light edge, number text that rolls from one value to the next, wrapping, and small cut signs inside a line (`"+60  [back] 2"`; the signs come later from `src/art/signs.ts`, use a drawn stand-in that is clearly marked in code as coming from there).
5. **Input.** One map of commands (play 1 to 5, swallow, hand, shake, sold, favour, continue, back, menu, inspect), mouse and keyboard equal. Focus moves with Tab and arrow keys, focus and hover look the same, a key hint appears on what is focused. Press, hover, drag beyond a threshold, right click or long press to inspect. Nothing blocks input: scenes get commands immediately. Every interactive thing registers a name and a rectangle, so that `rects()` can tell a test where to click on the real screen.
6. **Leather tags and friends.** Buttons as leather tags on a cord that swing on springs, a slider as a bead on a string, a switch, a small paper note as hover card with an anchor that stays on screen. Draw them through one `skin.ts` with a plain function per look; the art kit is being built at the same time and will take over `skin.ts` later. They should still look right for `docs/art.md`: hide, holes, ink, no rounded rectangles.
7. **Scenes.** `Scene { enter(params), leave(), command(cmd), update(dt) }`, a manager with transitions (the focus pull will come from the theatre through a hook), clean-up of listeners, tweens and textures on leave, and an error boundary that shows a readable note instead of a dead screen and reports to `errors()`.

## Check

Unit tests for clock, springs, sequences, hurry, input map, number text. A demo page that shows everything; drive it with real mouse and keyboard through Playwright, take stills at 720 × 405, 1280 × 720 and 2560 × 1440 (device scale 1 and 2) and a strip of twelve consecutive frames of a swinging tag, twice, and prove that both strips are identical.
