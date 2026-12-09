# M1 screenshots

Made by `npx playwright test tests/e2e/screens.spec.ts` (test build, house donut, `high` preset,
1280 x 800, software rendering), copied from `artifacts/screens/`. Each one was opened and looked at
on 2026-12-09; what was checked is noted.

| File | Moment | Looked for |
| --- | --- | --- |
| `clock-in-1280x800.jpg` | First load, clock-in card over the Pass | Card readable, button is a button, HUD behind it complete |
| `spawn-1280x800.jpg` | Spawn view after clocking in | Pass props on a clean pad, sprinkles start at the pad's edge, counter 31,415,926 |
| `pluck-1280x800.jpg` | Mid-pluck, 70 ms after the seventh pluck | Flyer in the air, shines on the glaze, next sprinkle outlined, counter wheels rolling, 0.000022% |
| `pouch-full-1280x800.jpg` | Pouch full after 20 plucks | "Pouch full" prompt, solid red pouch, counter settled at 31,415,906, cleaned patch glossy |
| `pouring-1280x800.jpg` | Pouring at the chute | Stream of the pouch's sprinkles into the funnel, "Pouring" prompt, wages rising, counter unchanged |
| `horizon-1280x800.jpg` | Zone 5, 57 m out, looking along the ring | Star toppings near, far field shows zone colours to a near horizon |
| `edge-1280x800.jpg` | Zone 7 at the frosting's edge | Edge sign readable with posts behind it, crushed-nut topping |
| `shift-tr-1280x800-tr.jpg` | Turkish, after a pour | Turkish labels, %0,000063, decimal comma, dotted capitals (GİRİŞİ, SERVİS) |

Known and accepted for M1 (see docs/PROGRESS.md, open problems): the backdrop beyond the horizon is
a flat band until the diner is built in M6; the tweezers are large in frame.
