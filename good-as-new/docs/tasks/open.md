# Small open things

What reports and checks turned up and nobody owns yet. The lead puts each into the brief of the task that touches the place, then strikes it here.

| What | Where it belongs |
|---|---|
| `Signals` has no turns of the propshaft, so noises with `sync: 'prop'` run free of the wheels | faults of the drive line (2.31) |
| What each node of a car is made of (`PIECES` in `src/audio/machine.ts`) should come from `CarSpec` as soon as there is a second model | second car |
| Coil and washer bottle hang on the `bulkhead` in `slots.ts`/`metal.ts`, on the wings in the model. Only matters for sentences about places | 1.07 |
| `assets-src/cars/keklik/skin.py` belongs in `assets-src/lib/` before a second car is built | second car |
| The hand lamp seen from afar costs 460k triangles on low (limit 350k): simpler shapes for its shadow | 1.13 |
| Wet ground hardly looks wet: ripples, darker stone, long reflections | 1.18 |
| Two browser tabs share one autosave | 1.27 says so on paper if it happens |
| Snow takes the treble out of the street, not yet out of the echo and your own hands | winter milestone |
| Radio: `radio.level(0.2)` while `street.praying` | 1.30 |
| No setting may mute the `rod` bus by itself | 1.27 |
| A cloudburst with everything on costs 7 % of a core for the street alone (limit was 6) | when frame time is looked at |
| Brakes, wheels, joints and `strangers` have no effect in the simulation yet | faults of M2 and M3 |
| Trousers have no leg bones; standing up and walking are unsolved | 1.10 |
| The drain of `corner_room` has no bottom (a plate stands in for it), the glass on Sabri's thigh has a pale halo, a pale streak lies on the tile ledge behind him | 1.02, 1.11 |
| On `low` only 7 % of the triangles are left with one car and one man: every pack needs a coarser copy | 1.02 to 1.11 |
| A pack that changes its colours but not its shape is only noticed by `assets-src/light/<scene>.py --check`, not by the game: run it before every milestone | lead |
