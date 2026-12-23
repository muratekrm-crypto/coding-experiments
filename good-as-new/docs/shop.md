# The shop and its piece of street

The floor plan is a contract between models, light, walking and scenes. The numbers live in [`src/content/places/shop.ts`](../src/content/places/shop.ts); this page says what is where and why. Metres, Y up, **door towards +Z**, car nose towards −Z, driver on the −X side.

```
 x  −6.1            −2.6                 0                  2.9
     ┌───────────────────────────────────────────────────────┐ z −7.4   back wall
                      │ sofa·     stove  back door    desk    │
                      │ (later)    ●      ▒▒▒        ▄▄▄▄     │         under the loft (floor 2.3)
                      │▤ stairs                       phone   │ z −5.0   edge of the loft, railing
                      │▤ up along the wall               sink ▪│ z −4.6
                      │▤                                      │
                      │ radio     ░░ skylight ░░░      ┌──────┤ z −3.6
                      │         trolley.front ▫       │bench │          pegboard above it
     ┌────────────────┤          ┌─ nose ─┐           │ vice │          broken parts under it
     │ dark bay         gap      │  bay   │           └──────┤ z −0.6
     │                           │ KEKLIK │     Sabri ●  ▪   │ z  0.6   his table, the Scribbler
     │  ┌ TURNA ┐     ■ post     │  pit   │                   │
     │  │ under │                │ below  │           shelf  ▐│ z  1.6 – 3.4   oil, filters, tyres above
     │  │ tarp  │       ◎ tyres  └─ tail ─┘                   │ z  3.4   (Zeyno's seat)
     │  └───────┘                  steps ▤          chain ·   │
     └──▒▒shut▒▒───────┴────────═══ door ═══─────────────────┘ z  5.0
          −5.7 … −3.0          −1.9    …    1.5
        parked car ▭              apron          stools ∴      z  5 – 8.8
     ════════════════════════ drain ══════════════════════════ z  8.8
        ← towards the arch (−36)     our lane, then theirs →    z  8.8 – 15.8
     ───────────── Doktor Cengiz, x −3.6 … 4.4 ─────────────── z  19.8
```

## Reasons

- **The door is behind the car**, so whoever works at the engine looks towards the light, every edge glows, and across the street stands the rival, white and cold.
- **The skylight** lies over the engine: hands need light.
- **The dark bay** holds a shape under a tarp from the first minute. Its shutter opens for the first time in week 2.
- **Sabri sits** where he sees the engine, the door and you. His table carries the Scribbler.
- **The pit** is reached by leaning in: the way there goes down the steps at the back.
- **The trolley** is always where you work, so parts land on the cloth in every dock.
- **The loft** has to be climbed to once, in week 3.

## Sun

The door looks south-east. In the **morning** the light comes in from +X +Z and reaches the post and the tarp. Around **noon** it comes from −X +Z, high, and falls on the bench and Sabri. In the **evening** the sun is behind our own roofs: we stand in the shade, the other side glows and throws its light back in. On rainy days the door is grey-blue and the tubes do the work.

## For whoever models here

- Things people would walk into get the property `solid=True` (a box from their bounds) or `solid='round'`. The game makes the floor out of that; keep at least 0.75 m free between them wherever somebody has to pass: door → both sides of the car → bench → desk → stairs, and through the gap into the dark bay.
- Things somebody can pick up, open, switch or move are their own nodes with a name that says what they are: `lamp:tube_1`, `door:shutter`, `take:tea_glass`, `sit:stool_1`. Everything else is merged by region: `bench`, `right_wall`, `left_wall`, `office`, `loft`, `dark`, `door_wall`, `floor`, `ceiling`.
- The pack of a set stands in the world as it is: coordinates here are the coordinates in the file.
