# Style

**Chosen: A, the puppet film** (decision 15 says why, and what it takes over from the other two). Task 1.01 rewrites this page around it. Until then sections 1 to 4 hold, with three corrections from the judges: heads are about a quarter of the height, walls and floors are calm, and every hour has its own palette.

## 1. Shapes (all candidates)

- **Chunky and readable.** A part must be recognised at 60 pixels: exhaust, pump, coil, starter each have their own outline. Exaggerate what makes a thing itself, drop what doesn't.
- **Hardware a third too big.** Bolt heads, clips, thread, stitches, screws. Fine detail is grouped, with calm areas between.
- **Nothing ruler-straight, no razor edges.** Long edges bow by about half a percent, corners are rounded and rubbed. Repeated things vary in spacing, angle and wear.
- **Real construction.** Sheet metal has thickness and folds, things are bolted, hung, glued or tied to something. Nothing floats, nothing passes through anything.
- **People:** heads about a quarter of the height, big hands, small feet in important shoes. Asymmetric faces. Silhouette first: you can tell all twenty apart in black.
- **Cars:** about 8 % shorter and 6 % taller than a real one, wheels a size too big, faces with character (lamps are eyes, the bumper is a mouth) without becoming cartoons.
- **Real sizes** otherwise: a Keklik is 3.95 × 1.68 × 1.50 m, a shop door 3.2 m, a bench 0.86 m high.

## 2. Craft materials

The index is a contract between models and renderer. Colour always comes from the palette.

| # | name | for | metal | shine |
|--:|---|---|:-:|---|
| 0 | `paint` | brushed satin paint on anything | | satin |
| 1 | `enamel` | car bodies, signs, enamel ware | | clear coat |
| 2 | `cast` | cast iron and aluminium | ✓ | rough |
| 3 | `steel` | turned and milled steel | ✓ | half |
| 4 | `chrome` | bumpers, trims | ✓ | mirror |
| 5 | `brass` | brass, copper, bronze | ✓ | half |
| 6 | `sheet` | tin, zinc, bare sheet metal | ✓ | dull |
| 7 | `rust` | rust you could scrape off | | dead |
| 8 | `rubber` | tyres, hoses, belts, mats | | dull |
| 9 | `bakelite` | hard plastic, caps, knobs, radio | | half |
| 10 | `vinyl` | seats, dashboards, dolls' leather | | soft |
| 11 | `felt` | coats, hats, headlining | | dead, soft rim |
| 12 | `knit` | pullovers, socks, wool caps | | dead, soft rim |
| 13 | `weave` | overalls, aprons, rags, sacks | | dead |
| 14 | `clay` | skin | | satin, light bleeds through |
| 15 | `hair` | wool and yarn hair, fur, brushes | | soft streak |
| 16 | `wood` | raw and oiled wood | | dull |
| 17 | `wood_painted` | painted and flaking wood | | satin |
| 18 | `cardboard` | boxes, price tags | | dead |
| 19 | `paper` | notebooks, posters, till roll | | dead |
| 20 | `plaster` | walls | | dead |
| 21 | `concrete` | floors, kerbs, the quince | | dead |
| 22 | `tile` | glazed tiles, sinks, tea saucers | | glossy |
| 23 | `sponge` | leaves, moss, model trees | | dead |
| 24 | `resin` | oil, tar, spilled things | | wet |
| 25 | `lens` | lamp glass, gauges, thick glass drawn opaque | | glossy |
| 26 | `rope` | rope, twine, wicker | | dead |
| 27 | `asphalt` | road, cobbles | | dead |
| 28 | `foil` | foil, sequins | ✓ | crumpled |
| 29 | `gasket` | cork, gasket paper, brake lining | | dead |
| 30 | `porcelain` | spark plugs, insulators, tea cups | | glossy |
| 31 | `glow` | anything that gives light | | |

**`mat.w` flags:** 1 = glows, 2 = never gets dirty, 4 = shows brush strokes stronger. **`mask`:** x occlusion (255 open), y bare edge (255 bare), z dirt (255 filthy), w oil or wet as made.

## 3. Palette

Names are fixed, values may be tuned. Colours are sRGB. Slots 240 to 247 are set per object: `paint_a, paint_b, trim, cloth_a, cloth_b, skin, hair, extra`.

**Key colours of the street:** `sanayi_blue` 2E6A8E · `tile_blue` 6FB1AE · `mustard` D8A02A · `tomato` C4412E · `cream` EDE0C2 · `oil_black` 1D1B1A

**Neutrals:** `white` ECE8DD · `chalk` DAD5C8 · `grey_warm` 8F887C · `grey_cool` 7D8588 · `grey_dark` 4B4A48 · `charcoal` 2F2E2D · `black` 171615

**Building:** `plaster_old` CDBFA6 · `plaster_blue` 8FB3B5 · `plaster_green` 9DB08A · `concrete` 8B857B · `concrete_dark` 5E5A54 · `asphalt` 3E3D3D · `brick` A4563C · `tin_roof` 7E8688

**Metal:** `iron` 55585A · `aluminium` A9ABAA · `steel` 9BA1A5 · `chrome` DDE1E3 · `brass` B9903F · `copper` B66C43 · `zinc` 8F9799 · `rust` 8B4524 · `rust_light` B5682F · `soot` 191716

**Wood and paper:** `pine` C59A66 · `oak` 9A6E43 · `walnut` 5D402B · `card` B58E5F · `paper` E9DFC6 · `paper_yellow` E6CF8E · `ink` 24303F · `carbon_blue` 3C4F86

**Paints:** `red` B5322A · `orange` D9742B · `yellow` E8B022 · `green` 4E7B50 · `green_dark` 24493A · `turquoise` 4FA39A · `blue` 356A9C · `blue_pale` A8C6D1 · `navy` 25364F · `purple` 6B4A74 · `pink` E3A0A5 · `brown` 6A4630 · `beige` CDB48C · `olive` 6E6A3E

**Rubber, plastic, cloth:** `rubber` 2A2928 · `hose` 33302D · `belt` 252423 · `bakelite_brown` 4A2A1C · `bakelite_black` 201E1D · `wire_red` B0352B · `wire_blue` 2F5F93 · `wire_yellow` D9B23A · `wire_green` 4C7A49 · `overall_blue` 34567C · `overall_worn` 6D86A0 · `rag_red` A84A3B · `rag_grey` 9C978C · `wool_grey` 77736C · `wool_cream` DCCFB2 · `felt_brown` 5F4634

**Skin:** `skin_1` E0B08C · `skin_2` D29A74 · `skin_3` BE8460 · `skin_4` 9C6545 · `skin_red` C2654F · `lip` A85649. **Hair:** `hair_black` 23201F · `hair_brown` 4A3224 · `hair_grey` 98948D · `hair_white` D9D5CC · `hair_red` 8A3E24

**Liquid and light:** `coolant` 7FBF6A · `oil_fresh` C8902E · `oil_old` 1F1712 · `petrol` D9C27A · `tea` A2401C · `glow_warm` FFD49A · `glow_cool` DCEBFF · `glow_red` FF5A3C · `glow_orange` FF9B3D · `glow_green` 9BE28C

**Cars:** Hayri `cream` · Fikret `yellow` with `black` checks · Bayram `blue` · Perihan `green_dark` · Rüştü `white` · Gülizar `red` · Anahit `blue_pale` · Onur `orange`, `grey_cool`, `turquoise` · Adem `cream` over `turquoise` · Salih `grey_cool` · Zeki `pink` and `white` · Cengiz `black` · the Turna `6E2230` (`sour_cherry`) with a `cream` roof.

## 4. Light

- The shop is dark, the door is bright. The door is the key light; tubes, bulbs, stove and hand lamp are accents. Faces get a rim from the door.
- Shadows are never black: they take colour from the floor, the tiles and the sky.
- **Weeks:** 1 heat: low amber sun, dust, long shadows. 2 rain: grey-blue door, wet floor doubling the neon. 3 cold: white fog outside, stove red inside. 4 snow: bright cold bounce from below, warm windows.
- One thing in every picture is glossy, one is soft, one is bare metal.

## 5. The candidates

**A. Puppet film** (favourite). A handmade miniature on a film set, shot with a real camera: visible brush strokes, wool, clay with thumb marks, wood grain too big for its size. Shallow focus when close. People and smoke on twos.
**B. Printed poster.** Ink lines with a living width, two or three flat tones per colour, coarse print dots in the shadows, colours that don't quite meet the lines, paper showing through. Turkish film posters of the seventies.
**C. Painted chunky realism.** The same shapes with rich painted surfaces: warm-to-cool gradients, highlights and wear painted in, soft stylised light. No visible "model".

**How the winner is chosen:** same three cameras, day and evening, still and moving, next to screenshots of the best games studied. Which picture would you click on in a store? Which one makes a loose nut easy to see? Which can we keep up for five cars, twenty people and a street? Which one hides our limits instead of showing them?
