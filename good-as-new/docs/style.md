# Style

**For whoever builds a scene, in ten lines.** The rest of this page is for whoever builds a thing.

1. Choose an hour, never write one: `stage.light = DAYLIGHT.morning`, or `mixDaylight(a, b, share)`. It brings sun, sky, haze, wetness, exposure and grade, and all belong together.
2. The eye works by itself. It goes over between inside and outside; when `lens.lean` passes 0.35 it opens in dark hours and makes light whiter, within half a second. Set `lens.focus` to the distance of the thing that is looked at: there the light is measured.
3. After every cut `stage.blink()`, or the eye needs a second to get used to the new place.
4. You may set: `exposure`, both numbers by the same factor, 0.8 to 1.25, for the player's brightness; `inside.tubes` and `inside.fire`, `strength` only, when somebody switches a lamp; `stage.lamp`, the one lamp in a hand or a headlight.
5. You may not set: `air.density`, the grade, the colours of an hour, the strength of `inside.door` and `bounce`. Haze also hangs in the room, and it lies on the blacks first.
6. Don't brighten what is under a bonnet and don't add a light for chrome by night. The eye and the lamp do both.
7. Measure it: by `morning` one pixel in a hundred is darker than 15 to 22 of 255, by `noon` than 14, by `rain` than 16. From 28 on the picture is milky, and the reason is nearly always haze: in the corner by `morning` a `density` of 0.05 for 0.005 makes 45 out of 20, a quarter more exposure only 22. Only `fog` may be milky.
8. Every frame, after the camera moved: `refine` for every model and every `Bunch`. After something still was taken away or put back: `stage.touch()`.
9. Coolant is `liquid({ dye: 1 })`. Pictures of the first part are no measure any more: `docs/look/`.
10. **A scene that runs with the first part** keeps all its calls. Take out what it changed in an hour (`air: { …, density: 0.05 }` in the one-bolt build is ten times the haze of `morning`), its own light under the bonnet if it has one, and give coolant its dye.

**A puppet film you can walk into.** Everything on screen was made by hand on a table, about a sixth of its size, by people whose fingers, brushes and wool were not, and filmed with a real camera in real light. Why this look and not another: decision 15. Where it lives: `src/world/looks/`. Where to see it: `bench/look.html`, and the pictures in [`docs/look/`](look/).

Four sentences to build by:

1. **What one touches shows who made it; what stands round it is quiet.** Strokes, threads, thumbs on car, tools, clothes, faces. Never on walls, floors, tiles.
2. **If beauty and a sign fight, the sign wins.** A crack, a loose nut, a film of oil has to be seen by day, by tube and by lamp, on low quality too.
3. **One big shape of light in every picture,** and one colour against it.
4. **Colour comes from the palette, age from the masks, light from the hour.** Nobody paints a texture, bakes a shadow or tints a thing by hand.

## 1. Shapes

- **Chunky and readable.** A part must be recognised at 60 pixels: exhaust, pump, coil, starter each have their own outline. Exaggerate what makes a thing itself, drop what doesn't.
- **Hardware a third too big.** Bolt heads, clips, thread, stitches, screws. Fine detail is grouped, with calm areas between.
- **Nothing ruler-straight, no razor edges.** Long edges bow by about half a percent, corners are rounded (2 to 6 mm on tools, 8 to 20 mm on cars and furniture) and rubbed. Repeated things vary in spacing, angle and wear: a tile leans by up to a degree, and that is what makes a wall of them glitter.
- **Real construction.** Sheet metal has thickness and folds, things are bolted, hung, glued or tied to something. Nothing floats, nothing passes through anything.
- **People:** heads about a quarter of the height, big hands, small feet in important shoes. Asymmetric faces that change. Silhouette first: you can tell all twenty apart in black.
- **Cars:** about 8 % shorter and 6 % taller than a real one, wheels a size too big, faces with character (lamps are eyes, the bumper is a mouth) without becoming cartoons.
- **Real sizes** otherwise: a Keklik is 3.95 × 1.68 × 1.50 m, a shop door 3.2 m, a bench 0.86 m high.
- **Scale of the hand,** in the metres of the game: a brush is 9 cm wide, a thumb 6 cm, a thread as thick as a match, a year ring as a finger. The pictures know this. All a model has to do is give `uv` in metres, with V along the grain: along the panel on cars, round the thread on bolts, down on walls.

## 2. Craft materials

The index is a contract between models and renderer. Colour always comes from the palette, and what the palette says is what one gets: it is the average colour of the surface.

| # | name | for | metal | shine | one sees |
|--:|---|---|:-:|---|---|
| 0 | `paint` | brushed satin paint on anything | | satin | a dry brush, lifted strokes |
| 1 | `enamel` | car bodies, signs, enamel ware | | clear coat | one even colour; the brush only in the gloss |
| 2 | `cast` | cast iron and aluminium | ✓ | rough | sand, its tops polished by hands |
| 3 | `steel` | turned and milled steel | ✓ | half | turned rings, filed over |
| 4 | `chrome` | bumpers, trims | ✓ | mirror | a mirror with a few pocks, not quite flat |
| 5 | `brass` | brass, copper, bronze | ✓ | half | rubbed along with a rag |
| 6 | `sheet` | tin, zinc, bare sheet metal | ✓ | dull | beaten a little, wire wool |
| 7 | `rust` | rust you could scrape off | | dead | crumbs and plates |
| 8 | `rubber` | tyres, hoses, belts, mats | | dull | a grey bloom, hair cracks |
| 9 | `bakelite` | hard plastic, caps, knobs, radio | | half | sagged gloss, dust under it |
| 10 | `vinyl` | seats, dashboards, dolls' leather | | soft | pebbles and creases |
| 11 | `felt` | coats, hats, headlining | | dead, soft rim | pressed hair |
| 12 | `knit` | pullovers, socks, wool caps | | dead, soft rim | stitches as thick as matches |
| 13 | `weave` | overalls, aprons, rags, sacks | | dead | threads one can count |
| 14 | `clay` | skin | | satin, light bleeds through | thumbs, dabs of red, light inside |
| 15 | `hair` | wool and yarn hair, fur, brushes | | soft streak | yarn |
| 16 | `wood` | raw and oiled wood | | dull | grain too big for its size |
| 17 | `wood_painted` | painted and flaking wood | | satin | scales that lift, wood below |
| 18 | `cardboard` | boxes, price tags | | dead | flutes, crushed corners |
| 19 | `paper` | notebooks, posters, till roll | | dead | pulp, one fold |
| 20 | `plaster` | walls | | dead | plain; the trowel on second look |
| 21 | `concrete` | floors, kerbs, the quince | | dead | swept, a dull shine where people walk |
| 22 | `tile` | glazed tiles, sinks, tea saucers | | glossy | a pool of glaze, each a little askew |
| 23 | `sponge` | leaves, moss, model trees | | dead | pores |
| 24 | `resin` | oil, tar, spilled things | | wet | thick and wet |
| 25 | `lens` | lamp glass, gauges, thick glass drawn opaque | | glossy | clear, light from behind |
| 26 | `rope` | rope, twine, wicker | | dead | strands |
| 27 | `asphalt` | road, cobbles | | dead | stones in tar |
| 28 | `foil` | foil, sequins | ✓ | crumpled | crumpled facets |
| 29 | `gasket` | cork, gasket paper, brake lining | | dead | pressed cork |
| 30 | `porcelain` | spark plugs, insulators, tea cups | | glossy | thin, bright, cold |
| 31 | `glow` | anything that gives light | | |  |

**`mat.w` flags:** 1 = glows, 2 = never gets dirty, 4 = shows brush strokes stronger. **`mask`:** x occlusion (255 open), y bare edge (255 bare), z dirt (255 filthy), w oil or wet as made. `mat.z` is shine: 128 as made, more is wetter and newer, less is duller.

**Pick by what it was made of on the table,** not by what the real thing is. A car's body is `enamel`, everything else that is painted is `paint`. Rubber that must look dead gets less shine, not another craft. A thing of one craft looks like a toy: a tool has a painted body, a bare edge, a grip; a coat has felt, a lining, horn buttons.

## 3. Palette

Names are fixed, values may be tuned. Colours are sRGB. Slots 240 to 247 are set per object: `paint_a, paint_b, trim, cloth_a, cloth_b, skin, hair, extra`.

**Key colours of the street:** `sanayi_blue` 2E6A8E · `tile_blue` 6FB1AE · `mustard` D8A02A · `tomato` C4412E · `cream` EDE0C2 · `oil_black` 1D1B1A

**Neutrals:** `white` ECE8DD · `chalk` DAD5C8 · `grey_warm` 8F887C · `grey_cool` 7D8588 · `grey_dark` 4B4A48 · `charcoal` 363433 · `black` 201E1D

**Building:** `plaster_old` CDBFA6 · `plaster_blue` 8FB3B5 · `plaster_green` 9DB08A · `concrete` 8B857B · `concrete_dark` 5E5A54 · `asphalt` 3E3D3D · `brick` A4563C · `tin_roof` 7E8688

**Metal:** `iron` 55585A · `aluminium` A9ABAA · `steel` 9BA1A5 · `chrome` DDE1E3 · `brass` B9903F · `copper` B66C43 · `zinc` 8F9799 · `rust` 8B4524 · `rust_light` B5682F · `soot` 191716

**Wood and paper:** `pine` C59A66 · `oak` 9A6E43 · `walnut` 5D402B · `card` B58E5F · `paper` E9DFC6 · `paper_yellow` E6CF8E · `ink` 24303F · `carbon_blue` 3C4F86

**Paints:** `red` B5322A · `orange` D9742B · `yellow` E8B022 · `green` 4E7B50 · `green_dark` 24493A · `turquoise` 4FA39A · `blue` 356A9C · `blue_pale` A8C6D1 · `navy` 25364F · `purple` 6B4A74 · `pink` E3A0A5 · `brown` 6A4630 · `beige` CDB48C · `olive` 6E6A3E

**Rubber, plastic, cloth:** `rubber` 3B3937 · `hose` 45413D · `belt` 32302E · `bakelite_brown` 4A2A1C · `bakelite_black` 2B2826 · `wire_red` B0352B · `wire_blue` 2F5F93 · `wire_yellow` D9B23A · `wire_green` 4C7A49 · `overall_blue` 34567C · `overall_worn` 6D86A0 · `rag_red` A84A3B · `rag_grey` 9C978C · `wool_grey` 77736C · `wool_cream` DCCFB2 · `felt_brown` 5F4634

**Skin:** `skin_1` E0B08C · `skin_2` D29A74 · `skin_3` BE8460 · `skin_4` 9C6545 · `skin_red` C2654F · `lip` A85649. **Hair:** `hair_black` 23201F · `hair_brown` 4A3224 · `hair_grey` 98948D · `hair_white` D9D5CC · `hair_red` 8A3E24

**Liquid and light:** `coolant` 7FBF6A · `oil_fresh` C8902E · `oil_old` 1F1712 · `petrol` D9C27A · `tea` A2401C · `glow_warm` FFD49A · `glow_cool` DCEBFF · `glow_red` FF5A3C · `glow_orange` FF9B3D · `glow_green` 9BE28C

**Cars:** Hayri `cream` · Fikret `yellow` with `black` checks · Bayram `blue` · Perihan `green_dark` · Rüştü `white` · Gülizar `red` · Anahit `blue_pale` · Onur `orange`, `grey_cool`, `turquoise` · Adem `cream` over `turquoise` · Salih `grey_cool` · Zeki `pink` and `white` · Cengiz `black` · the Turna `6E2230` (`sour_cherry`) with a `cream` roof.

**Against each other.** Big quiet areas take the building colours. One thing in a picture may be `tomato` or `red`; the rocker cover has first call on it. Nothing is `black`: rubber is grey, soot is brown, and a crack in a cable is only seen because the cable is lighter than the crack.

## 4. Light

The shop is dark, the door is bright. Shadows are never black: they take the blue of the sky and of the tiles, light is warm. Faces, wool and hair get a rim from the door by themselves, if the place says where it is (`opening`).

**The hours** (`DAYLIGHT` in `src/world/render/daylight.ts`). Whoever sees two of them the size of a stamp knows at once which is which.

| hour | the lamp that makes the picture | against it | off |
|---|---|---|---|
| `morning` | low gold sun through the plane tree, across the floor | floor and walls blue, far corners teal | every lamp |
| `noon` | everything: the sun bounces, the shop is cream and wide awake | short clear shade | every lamp |
| `afternoon` | the houses opposite, burning; the sun is behind our own roofs | blue shade on our side of the street | every lamp |
| `evening` | the tubes on whatever stands under them, bulbs at the bench: islands | the door, blue as ink; dark corners | the sun |
| `rain` | the door, silver, and once more in the wet ground | the tubes, a warm bulb | colour |
| `fog` | the door, white; the street is gone | the stove, red | distance |
| `snow` | the ground: cold light from below | every window, warm | brown |
| `lamp` | the one in your hand | the rest of the night, blue | all else |

**White is for lamps.** What lies in the sun is seen better than what lies beside it: grain, folds, letters. More light than a white sheet can show rolls off before it meets the colour (`rolledOff` in `src/world/looks/shade.ts`), so red lacquer gets lighter and stays red. Only a lamp, its picture in lacquer and a glint on metal may be white, and only in small places. Seen from the dark of the room the street is turned down (`OUTDOORS` in `daylight.ts`): the door is the brightest thing there is, and still a picture.

**The weeks.** 1 heat: `morning`, `noon`, `evening`, dust in the beam; colours of the week are `mustard`, `tomato`, `tile_blue`. 2 rain: `grey_cool`, `zinc`, `sanayi_blue`, and the neon twice. 3 cold: `chalk`, `grey_warm`, and the red of the stove. 4 snow: `white`, `blue_pale`, `navy`, lit windows in `glow_warm`. Mix any two hours with `mixDaylight`; never invent a lamp for a scene.

**The lens.** Standing, everything is sharp, also a face on the other side of the shop. Leaning in (`stage.lens.lean`), what lies more than a third behind the thing in focus goes soft. Never what is looked at, never the player's hands.

**The eye.** Across the room an hour keeps its colour. Under the bonnet the eye gets used to it: a third of the way to the light of noon in brightness and almost half in colour, so that a blue wire is blue by lamp and in the rain. Don't brighten or tint a thing to make it readable leaning in; that is the eye's work. Metal and enamel mirror the lamp in the hand and the wall it lights, so they need no light of their own at night either.

## 5. Age

Masks do it, in every vertex: `open` (light reaches it), `bare` (rubbed), `dirt`, `oil`. No second texture, no painted dirt.

- **Worn edges:** `bare` 0.3 is a rubbed edge, 0.6 shows what lies under it: steel under paint, brick under plaster, grey under rubber. The edge follows the picture of the craft, so give it to the corner and its neighbours, never to a single point.
- **Dust comes from above, oil from below.** `grime` of a whole object does both by itself. `dirt` in the vertices is for hollows and for what hands don't reach.
- **Water darkens and shines.** Under the open sky the hour does it (`wet`): dark ground, puddles in the hollows, rings of drops, lamps drawn out long. Give yards and streets real height, and leave the puddles to it. A liquid on something upright runs and glitters by itself; coolant is dyed (`dye: 1`) and shines in the shade, because a leak has to be found.
- **New things are shiny and clean,** and look wrong in this street. Five years old is the default.

## 6. What moves

- **On twos, twelve poses a second:** people, animals, smoke, steam, dust, water drops, signs of noise. A new pose, then nothing in between (`src/world/looks/motion/twos.ts`).
- **Smooth:** the camera, the player's hands and whatever they hold, cars that drive, bolts, belts, fans and wheels, light.
- An animator eases in and out and lets a movement go a hair too far before it settles. Somebody who only holds still looks dead: they breathe, blink and shift.

## 7. Do and don't

| do | don't | picture |
|---|---|---|
| let walls, floor and tiles be plain | a swirl, a stroke or a pattern on anything larger than a door | `wide-morning` |
| let enamel be one colour and mirror the room | wood grain, clouds or dabs in the paint of a car | `bay-morning` |
| keep blacks grey, so that cracks and shadows are darker | `black` or `soot` on a cable, a hose, a tyre | `lean-morning` |
| put the bright thing next to the dark one it explains | a sign of a fault in the shade of its own colour | `lean-lamp` |
| build one shape for the light to fall on | many small lights, coloured lamps, lamps that burn by day | `hours` |
| let rust, oil and wear tell where hands and water go | the same dirt everywhere | `chart` |
| make things of three crafts | a thing that is all one stuff | `chart` |

## 8. For builders

- **See it:** `node tools/shot.mjs --page bench/look.html --cam wide,bay,man --light morning,evening`. The chart of all crafts: `--cam chart` or `hand1` to `hand8`; `--send '{"grime":{"oil":0.8}}'` ages it, `'{"names":true}'` names it.
- **Use it:** `new Stage(canvas)` has the look. `materials.set()` is nearly always the only material you need.
- **A new place** gives `opening` to its `Place`, or the sun has no beam and faces have no rim.
- **Judge** at arm's length *and* from across the room, by `morning` *and* `evening`, on high *and* on low. If it only works in one of them, the shape is wrong, not the light.
- Numbers of a craft are changed in `src/world/looks/crafts.ts` only, never for one object. If a thing needs its own numbers, it is made of the wrong craft.
