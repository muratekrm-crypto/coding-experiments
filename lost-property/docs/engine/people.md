# People

How to draw the next person so that they stand beside Miss Askew, Sidney Sims and Nora Bell as if one hand had cut them all. Who they are and how they look: `docs/look/cast.md`. The quality to reach: `docs/look/portrait-anchor.jpg` and the pictures that the check makes in `shots/people/`.

| File | Holds |
|---|---|
| `src/people/kit.ts` | one import with everything below |
| `draw.ts` | `Draw` (outlines, brush strokes, forms with lines that follow a guide, turning a head) and `Clay` (relief) |
| `face.ts`, `cloth.ts`, `hands.ts` | the helpers, see the list |
| `person.ts` | `PersonDef`, `patch`, `on`, `front`, `handPlates` |
| `figure.ts` | `Figure`: puts a person on the stage. Only for the page, never import it in a worker |
| `index.ts` | the list `PEOPLE`; registers all plates |
| `askew.ts`, `sidney.ts`, `nora.ts` | one file for each person |

## Look at them

`node tools/demo.mjs people` is one picture. For work open the page itself: click = next mood, pointer = lamp, wheel = height of the lamp, space = speak, the region under the pointer is named. `#nora` behind the address shows one person alone.

`node tools/demo.mjs people --do demo/people.steps.mjs` makes all sheets and checks them. While you work: `ONLY=nora PART=moods,seams` in front of it.

## Measures

- You draw in **units, two for one px of the stage** (`U = .5`). A head is about 480 units high (240 px), a plate for it 640 × 680 units.
- Plates are declared in px. `at` is the pivot of a plate in px: that spot comes to lie on `x, y` of a place and the plate turns round it. For a head take the pit of the neck, for a body the middle of the counter edge.
- Places are px of the stage, counted from the middle of the person at the counter edge (905, 500). Up is negative. Everything ends at y = 0, except what has `front` (hands on the counter).
- **Everybody is written down looking to the viewer's right.** `new Draw(k, w, { flip: true })` turns the coordinates, not the picture: the lamp stays where it is. Draw a coat that closes on one side in a Draw *without* flip and write its buttons where they belong.

## In which order

1. **One sentence.** What is the idea of this head ("a shopful of teeth")? Whatever does not serve it stays away. Choose a shape and a width that nobody else has on the same day.
2. **Outline.** `skull(kind, x, y, a, b)` gives the points of the face and the edge between front and side. Take the points, then *pull at them* until it is somebody.
3. **Clay.** `mass` blows up the outline, `break` makes the edge towards the ear; then brows (`ridge`), sockets, cheeks and chin (`ball`), nose (`nose`). Heights in units; a head is about 100 high, a cheek 13, a brow 14.
4. **Skin** once over all of it: `d.form(face, { ink, cut: 'skin', ang: 130, bevel: 24, clay })`. Then ear, then the black of the nose (the function that `nose` gave back).
5. **Black, last and little:** eyes, brows, one mouth line, one or two folds. A line has weight: `[x, y, width]`, thick in the middle, .5 at the ends.
6. **Hair and hat.** The hat is a plate of its own. So it can slip, rise and come off.
7. **Body**: chest, collar, the far half of the coat, the near half, forearms. Hands come from `handPlates`.
8. **Moods.** Change the place and the turn of the head, the hat, the shoulders, the hands, *and then* the face. If a mood can be told only by the mouth, it is not one yet.
9. **Regions**, the special ones last: the later one wins.
10. **Patches** for blink and speech: `patch(HEAD, box)`.
11. Add the person to `PEOPLE` in `index.ts`. Run the check. Look at every sheet at full size, then at `all-small.png` and `silhouettes.png`.

## A small example

A porter, two moods. This file was run as it stands here and passed the check.

```ts
/** A porter: a loaf under a cap. */
import type { Kit } from '../render/kit.ts';
import { Draw, collar, crown, ear, eye, front, half, handPlates, moustache, nose, on, patch, peak, skull, sleeve, socket, type Look, type PersonDef, type PersonPlate, type Place, type Pt } from './kit.ts';

const SKIN = '#d9a77c', COAT = '#4a5a68', CAP = '#39465a', SHIRT = '#e4dbc4';

/** What changes with the mood. The clay may depend on this, and never on `lids` or `say`. */
const FACES: Record<string, { look: [number, number]; turn?: number; nod?: number; brow: number }> = {
  rest: { look: [.2, 0], brow: 0 }, speak: { look: [0, 0], turn: -4, nod: -3, brow: 4 },
};
function head(k: Kit, v: Look) {
  const d = new Draw(k, 640), f = FACES[v.mood ?? 'rest']!, { face, edge } = skull('loaf', 330, 390, 190, 214);
  face[8] = [524, 402]; // pull at the outline until it is somebody: a cheek that sticks out
  d.pose({ x: 330, y: 390, rx: 190, ry: 214, ...f }, () => {
    // 1 the clay: mass, edge towards the ear, brows, sockets, cheeks, nose
    const c = d.clay().mass(face, 100, .46, 12).break(edge, 1, .05, 26);
    c.ridge([[260, 318, 0], [340, 290, 14], [410, 304, 0]], 34, 20).ridge([[430, 300, 0], [466, 286, 12], [496, 300, 0]], 28, 16);
    socket(c, 344, 336, 28); socket(c, 462, 332, 21, 13, 10); c.ball(310, 440, 100, 80, 14);
    const black = nose(d, c, { ridge: [[424, 306, 12], [446, 354, 40], [474, 412, 60]], wing: [412, 436, 22], side: 46, ball: 34, base: [466, 456] });
    // 2 the skin over it, then what lies on the skin
    d.form(face, { ink: SKIN, cut: 'skin', ang: 130, bevel: 24, clay: c }).region('face', face); ear(d, { x: 156, y: 376, w: 32, h: 66, ink: SKIN }); black();
    d.region('nose', [[424, 300], [500, 380], [500, 450], [390, 460], [400, 380]]);
    // 3 eyes, brows, mouth
    const open = v.lids ?? 1; eye(d, { x: 344, y: 336, w: 28, up: 12, dn: 7, look: f.look, open, bag: 2 }); eye(d, { x: 462, y: 332, w: 20, up: 11, dn: 6, look: f.look, open, r: 9 }); d.region('eyes', [[304, 316], [484, 312], [484, 350], [304, 356]]);
    d.line([274, 306 - f.brow, 2], [330, 282 - f.brow, 15], [396, 300 - f.brow, 5]).line([432, 296 - f.brow, 5], [470, 280 - f.brow, 12], [502, 300 - f.brow, 2]).region('brow', [[264, 310 - f.brow], [330, 268 - f.brow], [506, 268 - f.brow], [506, 304 - f.brow]]);
    if (v.say != null) d.black([[380, 520, 1], [430, 512], [480, 518, 1], [464, 520 + 24 * v.say], [400, 522 + 24 * v.say]]); else d.line([372, 524, 1], [420, 530, 6], [486, 520, 2]);
    moustache(d, { x: 434, y: 488, w: 92, h: 40, ink: '#8d8778', brush: true }).region('mouth', [[340, 466], [526, 466], [510, 560], [380, 566]]);
  });
}
function cap(k: Kit) {
  const d = new Draw(k, 640); crown(d, [[128, 190], [106, 84, 1], [230, 44], [410, 42], [534, 92, 1], [508, 194]], { ink: CAP, h: 100, band: [[122, 146], [320, 164], [518, 144], [508, 202], [320, 216], [130, 200]], bandInk: '#23242f' });
  peak(d, [[250, 196], [370, 206], [520, 190], [566, 226], [470, 256], [330, 250]], '#24242c');
}
function body(k: Kit) {
  const d = new Draw(k, 1120, { move: [42, 20] }), shirt: Pt[] = [[380, 60], [380, 400], [660, 400], [650, 60]]; d.form(shirt, { ink: SHIRT, cut: 'cloth', base: 20, top: 40, bevel: 60, ang: 100 }).region('shirt', shirt);
  collar(d, [[372, 110], [392, 60], [440, 130], [510, 176], [486, 226, 1], [400, 190]], [[530, 176], [620, 120], [650, 62], [664, 118], [640, 190], [556, 226, 1]], SHIRT); // it cuts the region `collar` itself
  for (const s of [-1, 1] as const) { // -1 first: this coat closes left over right
    const m = half(s), o = m([[388, 80], [250, 112], [120, 150], [50, 260], [26, 420], [60, 580], [s > 0 ? 560 : 500, 580], [s > 0 ? 556 : 510, 420], [420, 240]]), c = d.clay().mass(o, 78, .44, 24), side = s > 0 ? -1 : 1;
    c.fold(m([[210, 360, 24], [150, 344, 20], [80, 360, 0]]), 26, side).fold(m([[230, 250, 18], [180, 220, 14], [130, 226, 0]]), 24, side); // folds begin where the cloth is held
    d.form(o, { ink: COAT, cut: 'cloth', bevel: 18, ang: s > 0 ? 128 : 52, clay: c, halo: 3 }).region('coat', o);
    const arm = m([[160, 250, 150], [96, 430, 146], [272, 508, 114]]) as [Pt, Pt, Pt]; sleeve(d, { pts: arm, ink: COAT, h: 74, only: 'fore' }); d.region('coat', d.limb(arm.slice(1)));
  }
}

const HEAD: PersonPlate = { w: 320, h: 320, at: [160, 296], draw: head }, BODY: Place = { plate: 'porter.body', x: 0, y: 0, v: {} };
/** Head and cap, the cap as if the head stood straight. */
const top = (x: number, y: number, rot: number, mood: string) => on({ plate: 'porter.head', x, y, rot, v: { mood } }, ['porter.cap', 0, -190, 0]);
export const porter: PersonDef = {
  id: 'porter', looks: 'R', head: 'porter.head', moods: ['rest', 'speak'],
  plates: {
    'porter.body': { w: 560, h: 300, at: [281, 280], draw: body }, 'porter.head': HEAD, 'porter.cap': { w: 320, h: 140, at: [160, 96], draw: cap },
    'porter.eyes': patch(HEAD, [120, 120, 260, 190]), 'porter.mouth': patch(HEAD, [150, 216, 280, 300]),
    ...handPlates('porter', { ink: SKIN, nail: '#eccaa4', w: 1.1, cuff: SHIRT, sleeve: COAT }, { fold: 'fold', 'flat.r': 'flat', 'flat.l': 'flat' }),
  },
  layout: {
    rest: [BODY, ...top(0, -184, 0, 'rest'), front('porter.fold', 0, -20)],
    speak: [BODY, ...top(4, -186, 3, 'speak'), front('porter.flat.r', -118, -30, -8), front('porter.flat.l', 122, -30, 6)],
  },
  patches: { blink: { plate: 'porter.eyes', frames: [{ lids: .5 }, { lids: 0 }] }, speech: { plate: 'porter.mouth', frames: [{ say: .6 }, { say: 1 }] } },
  regions: ['hat', 'band', 'brow', 'eyes', 'nose', 'moustache', 'mouth', 'ears', 'face', 'collar', 'shirt', 'coat', 'right-hand', 'left-hand'],
};
```

On the stage:

```ts
import { PEOPLE } from '../people/index.ts'; import { Figure } from '../people/figure.ts';
const p = new Figure(stage, PEOPLE.nora!, { mood: 'rest' });
p.warm('laugh');         // draw its plates and patches ahead of time
await p.pose('laugh');   // everything changes in the same frame
p.blink(0); p.blink(1); p.blink(0); p.blink(-1);   // about 40, 80, 40 ms
p.say(1); p.say(-1);     // -1: the mouth of the mood
p.set({ x: 700 }); p.drop();
```

`stage.pick(x, y)` answers with `picture.name` = id of the person and `region`.

## Helpers

| Call | Gives |
|---|---|
| `d.form(outline, { ink, cut, ang, bevel, clay, along, across, round, arms, halo, fn })` | a solid piece. Lines run at `ang`, along or across a guide, or round a point (`arms` winds them to a spiral). `halo` is a thin black shadow on what lies below |
| `d.line([x, y, w], …)`, `d.cut(…)`, `d.stroke(ink, …)` | brush strokes in black, bare paper, an ink |
| `d.black(outline)`, `d.white(outline, a)`, `d.ink(outline, ink)` | flat areas |
| `d.limb(points)`, `d.ell(x, y, a, b, rot)` | outlines: a chain of discs, an ellipse |
| `d.within(outline, fn)` | cuts everything in `fn` off at an outline |
| `d.pose({ x, y, rx, ry, turn, nod }, fn)`, `d.off(lift, fn)` | turns a head that was drawn at rest, up to about 10°. What stands off the skull moves more |
| `d.region(name, outline, pad)` | what can be pointed at |
| `clay.mass`, `break`, `ball`, `ridge`, `fold`, `with` | relief. `fold` starts where the cloth is held and draws its own black crease |
| `skull(kind, …)` | egg, block, ball, wedge, loaf, oval, pear. A thin triangle is a narrow wedge |
| `eye`, `socket`, `nose`, `ear`, `gape`, `spectacles` | parts of a face. `eye` holds its shape for every `look`; `open` 0 is shut |
| `bun`, `tuft`, `moustache`, `locks` | hair as masses. `tuft` is a beard, a brush, whiskers or a bushy brow |
| `crown`, `brim`, `peak` | hats |
| `sleeve`, `collar`, `muffler`, `knit`, `fringe` | cloth. `half(s)` writes one half of a coat for both sides |
| `handPlates(id, style, list)` | poses `flat loose fold hold point up give take`; `.r` is the person's right hand, on the left of the picture. `['flat', d => …]` draws something on it, for instance a ring. `glove: 'leather'` makes a glove |
| `on(head, [plate, dx, dy, rot])`, `front(plate, x, y, rot)` | places: a hat that moves with its head; something on the counter |

All poses of a hand: `shots/people/hands.png`. Six more heads made of nothing but helpers: `demo/people-studies.ts`, `studies.png`.

## Mistakes, and how to see them

**The drawing**

- *Tattooed faces.* Too much relief: every bump bends the lines. Cheeks of 13 units are enough. See it at the low lamp and from the side.
- *A knot in the wood* on a cheek or at the corner of a jaw: a slope runs against the lines and they close to rings. Make the hill wider or lower. The high lamp shows it.
- *A light muzzle under a dark forehead* at the low lamp, or a shadow like a moustache over the lip: cheeks too round, a hill above the mouth. Flatten both. Look at every face with `lamp: 'low'` before you call it done.
- *Shut or laughing eyes that vanish* at the low lamp: they lie on a cheek that turns up into the dark. Keep the ball of `socket` also under a shut lid; its lower half stays light and the line stands out.
- *A dash or a dark ring* where a `ridge` begins or ends: its first and last height must be 0, except where it runs into another form.
- *Lines that jump* along a guide: the guide passes through the upright. Keep it slanted to one side. `bun` may turn all round because its cut `air` hardly follows the relief.
- *Dead eyes:* the lid must cut the iris, and the white must not be `glass`. The spark of white stands on the side of the lamp.
- *Sausage fingers:* joints wider than what lies between them (`joint`), tips narrower (`taper`), no two fingers parallel.
- *Empty clothes:* folds come from where the cloth is held, the crook of an elbow, a button, an armpit. Two good ones, not six.
- *Muddy black:* more than one black mass in a face. There is one place for it, under the chin.

**People, not types.** The style is caricature, so take care whom it hits, and how. For people with brown or black skin: no broad white grin across a dark face, no enlarged lips, no features drawn as a sign of origin. Exaggerate what belongs to this one person: posture, hair cut, a sleeve too short. Tom Gadd's grin "that comes before the sentence" is one raised corner of a closed mouth. Check them at the low lamp first; thin lines disappear sooner on dark skin, so eyes and mouth need a little more weight.

**The machinery**

- *A patch with an edge.* The clay, and every line that leaves the box, may depend on the mood but never on `lids` or `say`. If a mouth opens beyond the box, make the box larger. The check compares each frame with a patch in the switches of the mood and names the spot.
- *A strip of foreign material* above a form drawn inside `within`: the scratch sheet of `render/kit.ts` is only wiped inside the clip. `Draw.within` wipes it before. Do not call `k.within` yourself.
- *A white rim* round a patch: a plate has the rim of cut paper along its silhouette. So a patch is drawn 24 px larger than it is shown, and `Figure` shows it, not `stage.picture`.
- *Slow bodies.* One balloon for each outline, few folds, large outlines instead of many small forms.

## Light

People stand in the layer `person`, which gets only .6 of the lamp and no shadows. A face in that light is lines all over. `Figure` therefore gives whoever stands behind the counter 1.5 times the light, and more when the lamp goes down to the desk, up to 2.7 times, as an eye gets used to the dark (`FACE` in `figure.ts`). Direction and shadow side stay as the lamp makes them. The hands lie in the layer `counter` and get the lamp as it is.

## What the check asks for

| Check | Limit |
|---|---|
| Drawing time of each plate at density 1, best of four | 200 ms; not judged while the machine is busy, except beyond 400 |
| Regions | every name in the list is met in some mood, none is missing in the list, no place without a name; hat over brow over eyes over nose over mouth; right hand on the left of the picture |
| Seams of all frames in all moods, and at rest with the lamp low and left | against a patch in the switches of the mood: mean 1, worst field 20 of 255 |
| Grain of a patch against the bare head | mean 9 of 255. The small breaks in the lines fall elsewhere on a small plate; the drawing cannot change that |
| Red inks (hue within 15° of 0) in the flat colours, before black is cut | none |
| Red in the finished sheets | at most 12 px that are clearly coloured (48 of 255). Where a thin line of the violet black meets skin, the mixture has a red hue but is nearly grey: up to 3 % of a sheet, and in the approved portrait as well. The check prints that number and does not judge it |
| Errors on the page | none |
