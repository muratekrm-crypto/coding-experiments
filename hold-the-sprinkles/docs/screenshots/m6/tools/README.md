# M6 the tools in first person (job M6-5)

Made by `npx playwright test tests/e2e/screens.spec.ts -g "screen: (tool-|art-room|ceiling-fan)"` (test build,
house donut, `high` preset, 1280 x 800, software rendering), copied from `artifacts/screens/`. Each was opened
and looked at on 2026-12-20 next to the same stage rendered by the build before the job (main at e7297627,
kept out of the repository). Every one passed the screens' layout check. The `tool-*` stages are new with this
job (`TOOL_VIEW` in the spec): every tool owned, all from one spot 6 m out from the Pass looking 0.35 rad down,
so the pictures compare.

What the job changed, in one line each: each tool has its own outline and its accent from the tool table
(tweezers chrome, brush butter yellow, scraper neon aqua, vac cherry, remote neon pink, fork counter mint);
the tweezers are about two thirds of their old size on screen; the steel is brushed (satin, the room only as
a blur, highlights rolled off), so no facet flashes white; each use is a short move of the whole tool; at rest
a tool only breathes; with reduced motion only what tells the player something moves.

| File | Moment | Looked for, and what changed |
| --- | --- | --- |
| `tool-tweezers-1280x800.jpg` | Tweezers at rest | Steel V with a ribbed grip, tips below and right of the reticle, about 300 px end to end. Before: 430 px, cherry grip pads, flat facets in white and mid grey |
| `tool-tweezers-use-1280x800.jpg` | 40 ms into a pluck | The tweezers carried toward the sprinkle, the tips pinched shut. Before: the same pinch, the tool stretched rather than moved |
| `tool-brush-1280x800.jpg` | Pastry brush at rest | A wide butter-yellow head on a steel ferrule, its face to the eye, the handle out of the bottom right. Before: a pale bristle tab on a long stick with a cherry end, an outline close to the tweezers' |
| `tool-brush-use-1280x800.jpg` | 60 ms into a stroke | The head dabbed down and swept toward the disc it clears. Before: the stage caught no stroke (aimed beyond the brush's reach) |
| `tool-scraper-1280x800.jpg` | Bench scraper at rest | The pole up to an aqua D-grip, the top of a snow shovel. Before: a teal stub of pole in the corner, nothing to tell it by |
| `tool-scraper-use-1280x800.jpg` | Pushing a loaded blade | The grip leaned forward and down a little while it pushes |
| `tool-scraper-blade-1280x800.jpg` | Looking down at the blade as it pushes | Brushed steel face, an aqua rail along its top, the pole bolted to it; the cleared lane behind. Before: a teal stripe and a cherry top |
| `tool-vac-1280x800.jpg` | Crumb vac at rest | Cherry body with a carry loop on its back, smoky bin, steel nozzle. Before: no loop, its outline close to the remote's |
| `tool-vac-use-1280x800.jpg` | Pulling | The lamp lit, the cone on the glaze, pieces flying into the mouth |
| `tool-fan-1280x800.jpg` | Fan Remote at rest | A dark remote held upright, pink stripe and button, a stubby antenna with a pink ball. Before: a cherry bar, the vac's colour, held at the vac's angle |
| `tool-fan-use-1280x800.jpg` | 60 ms after a gust is called | The remote thrust forward, the ball and the window lit pink; the gust's strip ahead |
| `tool-fork-1280x800.jpg` | The dowsing fork held out | A dinner fork with a mint handle, steel tines up. Before: all steel |
| `tool-seat-fork-1280x800.jpg` | The fork from the Glazier's seat (first person) | The fork beside the wheel; nothing else of the hand is drawn while riding, as before |
| `art-room-1280x800.jpg` | Tweezers held up against the room (M6-17's stage) | Satin steel with soft bands of the room in it. Before (`../art/art-room-1280x800.jpg`): bright white facets from the ceiling strips |
| `ceiling-fan-1280x800.jpg` | Looking up at the fan (M6-17's stage) | One soft warm sheen of a lamp on the joint, no white bands. Before (`../art/ceiling-fan-1280x800.jpg`): white stripes across every facet |

Measured without pictures (`tests/rules/hand.test.ts`, on the hand's own scene filled into a mask of the
view): each tool covers 1.9 to 3.8% of the view and keeps 50 px clear of the reticle; laid one on another at
their middles, no two outlines overlap by more than 0.51 (the vac and the remote were 0.80 before). The tools'
sounds are compared in `tests/sound/tools.test.ts`.
