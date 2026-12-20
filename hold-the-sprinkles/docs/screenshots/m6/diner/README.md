# M6 the diner round the donut, and the customer at Table 7 (job M6-18)

Made by `npx playwright test tests/e2e/screens.spec.ts -g "screen: (diner-[a-z]+|drip-fall|ending-reach) at"`
(test build, house donut, `high` preset, 1280 x 800, software rendering), copied from `artifacts/screens/`. Each
was opened and looked at on 2026-12-20. The `-before` pictures are the same stages rendered by the build before
the job (main at d7854007, built with `vite build --mode test` into a scratch folder kept out of the repository).
Every stage passed the screens' layout check. All `diner-*` stages are new with this job; `drip-fall` and
`ending-reach` are the existing stages.

What the job changed, in one line each: the giant customer at Table 7 sits in the room (left of the window from
the Pass, about 1.2 km out, on the counter), drawn as a soft, out-of-focus shape in grey-blue shirt and skin, hazed
toward the room; a coffee mug the size of a silo (the drip moment's own mug, 40 x 92 m) and a chrome napkin
dispenser stand on the table; now and then (first after 40 s, then every 80 to 130 s) the customer slowly lifts
the mug, takes a sip and puts it down (3.0 s up, 2.4 s held, 3.4 s down; never with reduced motion); during the
drip the mug is gone from the table and the customer's right arm is out over the donut, and when the drip is
over both come back; at the ending the customer is the one leaning in, so the figure fades while its hand is out;
the glaze, the plate and the coffee reflect the same room, customer and all; and the giant's hand (the drip and
the ending) is lit as skin, so it stays a warm tan under every light, where it went mauve or grey before.

| File | Moment | Looked for, and what changed |
| --- | --- | --- |
| `diner-morning-1280x800.jpg` | Morning, from the Pass looking past the window toward Table 7 | The customer as a soft grey-blue shape left of the window, head and shoulders over the counter, the arms on the table. Before: the empty wall |
| `diner-lunch-1280x800.jpg` | The 2 h fixture (lunch), same view | The same, warmer light; the shape is the most visible here (the brightest wall behind it) and still blurred |
| `diner-golden-1280x800.jpg` | The 3 h fixture (golden hour), same view | The shape takes the orange of the room; the skin warmer, the shirt a dull brown-grey |
| `diner-closing-1280x800.jpg` | The 4 h fixture (closing), same view | The shape in the closing lilac haze, the flies in front of it. Before: the empty wall |
| `diner-table-1280x800.jpg` | Close to the table, at rest | The mug (white, red stripe, the handle on the giant's right, the side it lifts with), the napkin dispenser (chrome, napkins showing), the two hands on the table, the head and shoulders blurred above. Before: the empty counter |
| `diner-lift-1280x800.jpg` | 1.5 s into a lift | The mug on its way up by its handle, the forearm across the body |
| `diner-sip-1280x800.jpg` | 4 s into a lift (held at the face) | The mug at the mouth, tipped; nothing else moves |
| `diner-drip-1280x800.jpg` | During the drip, the same view | No mug on the table, the right arm reaching out of the picture (it holds the mug over the donut) |
| `diner-reflection-1280x800.jpg` | The 'last' fixture, looking along the glaze toward Table 7 | The mug, the hands and the dispenser reflected in the glaze, blurred like the room. Before: the wall alone in the reflection |
| `diner-hand-1280x800.jpg` | The ending, 2 s after the bell is rung, looking up at the hand | Warm tan skin. Before: mauve-grey |
| `diner-hand-before-after.jpg` | The two above, cropped round the hand; before on the left, after on the right | The colour of the skin |
| `drip-fall-1280x800.jpg` | The existing drip-fall stage | The hand holding the mug: tan skin. Before: greyish pink |
| `drip-hand-before-after.jpg` | The two drip-fall pictures, cropped round the hand; before on the left | The colour of the skin |

Measured without pictures (`tests/rules/diner.test.ts`): the lift's times (first at 40 s, gaps 80 to 130 s, the
same every shift), how slowly it moves (the mug's angle never changes by more than 0.0085 per frame at 60 Hz),
that reduced motion stops it at once and starts none, the drip and the ending, the arm lengths never changing,
the mug held by its handle and never below the table, the mug being the moment's mug, nothing standing in front
of the window from the Pass, and the skin colour under every time of day (hue between 0 and 70 degrees and chroma
over 12 on the lit side, over 7 on the shaded side, at 20 to 700 m of haze; the old hand fails it: 152 of 310
views read mauve at closing, 208 grey in the morning).

## Contrast where the room meets the glaze

Measured on the diner views above (the four times of day, UI hidden) and on the existing `day-morning` and
`day-closing` views (the same spot, turned the other way), before and after, same build settings; luminance (0 to 255) in two bands of rows: 400 to
500 (the room just above where it meets the glaze) and 500 to 560 (where it meets the glaze). Local contrast is
the mean difference in luminance to the pixel on the right and below; RMS is the standard deviation over the mean.

| View | Above: local | Above: RMS | Meeting: local | Meeting: RMS |
| --- | --- | --- | --- | --- |
| Diner, morning | 1.30 -> 1.34 | 0.089 -> 0.106 | 3.34 -> 3.10 | 0.121 -> 0.116 |
| Diner, lunch | 1.37 -> 1.52 | 0.118 -> 0.170 | 3.77 -> 3.63 | 0.126 -> 0.135 |
| Diner, golden | 1.26 -> 1.38 | 0.072 -> 0.112 | 3.50 -> 3.47 | 0.101 -> 0.111 |
| Diner, closing | 1.88 -> 2.05 | 0.224 -> 0.224 | 5.34 -> 5.27 | 0.168 -> 0.175 |
| Day view, morning | 1.52 -> 1.49 | 0.114 -> 0.126 | 3.28 -> 3.17 | 0.111 -> 0.109 |
| Day view, closing | 2.55 -> 2.62 | 0.244 -> 0.238 | 6.04 -> 5.99 | 0.133 -> 0.133 |

The edges where the room meets the glaze are no sharper anywhere (local contrast 1 to 7% lower); above it the new
shape adds a little (local +3 to +11%; RMS up where a darker shape now covers a bright wall). The figure's own
contrast against the wall it covers (Weber, mean over the figure) is -8 to -11% in the morning, -16 to -19% at
lunch, -14 to -17% at golden hour and -18 to -21% at closing.

## Cost

High preset, 1280 x 800, the same software renderer, before and after builds in the same browser, alternating in
fresh pages: four warm-up frames, then the time of `draw()` plus a one-pixel read-back (so the GPU work is
counted), median of 30 frames in three rounds of ten. Diner view 887 -> 924 ms (+4.2%), `day-morning` view 820 -> 831 ms
(+1.4%), close to the table 204 -> 241 ms (+18.4%), the glaze reflecting it 610 -> 658 ms (+7.8%), looking away
882 -> 890 ms (+0.9%, within the noise).
