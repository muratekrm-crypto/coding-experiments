# M6 the staff figure (job M6-6)

Made by `npx playwright test tests/e2e/screens.spec.ts -g "screen: (glazier|glazier-seat|gust-seat|staff-side|staff-aim|staff-aim-left|staff-ending) at"`
(test build, house donut, `high` preset, 1280 x 800, software rendering), copied from `artifacts/screens/`. Each
was opened and looked at on 2026-12-20 next to the same stage rendered by the build before the job (main at
97e1f5a1, kept out of the repository). Every one passed the screens' layout check. `staff-side`, `staff-aim`,
`staff-aim-left` and `staff-ending` are new with this job.

What the job changed, in one line each: the figure at the wheel wears a white bib apron tied cross-back (two
straps crossed on the back, a band and a bow at the waist) over a butter-yellow shirt, dark hair at the back of
its head under the paper hat, so it reads as diner staff from behind, where the default camera sees it; the
seat back is lower, so the straps show; the figure turns its shoulders and leans a little into a turn (none
with reduced motion); and while the Fan Remote is aimed from the seat it gives way round the point the gust
would land on, so the reticle no longer sits on the back of its head (D215's open point).

| File | Moment | Looked for, and what changed |
| --- | --- | --- |
| `glazier-1280x800.jpg` | Two seconds of driving, from behind (the default camera) | Hair, the paper hat and its cherry band, the white straps crossed on a yellow back, the low seat back. Before: a yellow block and a bald head under the hat, the seat back up to the shoulders |
| `staff-side-1280x800.jpg` | The same, the camera turned a quarter round | The hat, the apron's skirt over the lap and the band at the waist, the strap over the shoulder, hair at the back, hands on the wheel. Before: the same figure without hair, the lap and the band |
| `staff-aim-1280x800.jpg` | The Fan Remote aimed at the glaze 15 m straight ahead, from behind | The glaze shows inside the reticle, through the head, whose outline (hair) stays round it. Before: the reticle's hole on the back of the head |
| `staff-aim-left-1280x800.jpg` | ... 12 m ahead and 5 m to the left | The same, the camera a little round the side: the reticle on the side of the head, the glaze in it |
| `staff-aim-zoom-before-after.jpg` | 120 x 100 px round the reticle of the two above, four times up; before on the left, after on the right | The reticle's hole: the back of the head before, the glaze after |
| `gust-seat-1280x800.jpg` | The existing gust-from-the-seat stage | The strip a gust would take running out from the reticle, which now shows the glaze where it touches down |
| `glazier-seat-1280x800.jpg` | First person in the seat | Unchanged: the wheel and the dash; the figure is not drawn from its own head |
| `staff-ending-1280x800.jpg` | The ending watched from the seat: the bell rung from the Glazier, the plate up at 5.5 s | The staff figure from behind at the Pass under the WELL DONE banner, the giant's hand lifting the plate beyond it. The camera is the player's own, behind the Glazier (D174: never taken over) |

Measured without pictures (`tests/rules/staff.test.ts`, the figure's own triangles seen from the third-person
camera as the renderer places it, filled at the view's pixels as the GPU blends them): of 312 aims at the glaze
(4 to 20 m out, all round the Glazier from straight behind to 90 degrees either side, both deck widths, fields of
view 60, 80 and 110), the figure stood in the reticle's hole for 140 before; now it covers at most 22.6% of any
pixel there (two layers), 12% from straight behind. What it gives up fits under the reticle's ring: 2.1% of the
figure at a field of view of 60, 4.3 to 4.7% at 80.
