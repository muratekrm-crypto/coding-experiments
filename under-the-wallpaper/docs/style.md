# Style and asset book

What everything looks and sounds like, and the list of everything that has to be made. Behaviour is in `design.md`, facts in `story-bible.md` (spoilers), formats in
`architecture.md`. If you make something a player can see or hear, read sections 1, 2 and the one for your kind of asset completely.

---

## 1. The look in five sentences

**Printed warmth: things look real, light looks painted.** Shapes are simple, honest and slightly worn, with rounded edges and nothing perfectly straight. Colour is quiet in wood, plaster and
dust and strong in the papers, because the walls are the main character. Light has a direction, a time of day and a temperature in every picture; there is always a dark corner. A room without
a single object must still be worth a screenshot.

**One red.** `#B3261E`, silk, belongs to the thread. Nothing else in the game uses a saturated red; reds in papers go to brick, wine or rose.

## 2. How to judge a picture

Ask these before you hand in anything visible. One "no" means another round.

1. Would a stranger think this is a screenshot of a game that costs money?
2. Does the picture have one main thing, and does light lead to it?
3. Are there three sizes of detail: outline, wear, grain?
4. Does wear tell use: around handles, along paths, below windows, at a child's height?
5. Is there anything that repeats visibly, is perfectly clean, perfectly straight or perfectly grey?
6. Is the period readable in half a second?
7. At 40 cm, at 2 m and across the room: does it hold in all three?
8. Does it belong to the pictures next to it: same line of colour, same roughness, same scale of detail?

**Marks of a generated game, and forbidden:** boxes as furniture, even light, the same object twice, bare rooms, emoji, default fonts, rounded cards, neon accents, purple gradients, lens
dirt, text that explains, silence.

---

## 3. Papers

A paper is a drawing made with one to four inks on a ground (`architecture.md` 7.3). Draw like the pattern designers of the time, not like clip art: rhythm over the whole wall first, then the motif, then the
small irregularities of cutting and printing. Every design is our own; do not copy or name a historic one.

**Test for each paper:** seen on a wall of 4 × 3 m from 3 m away, from 1 m and from 30 cm; unlit, in window light and under the raking lamp; the repeat must not show as a grid unless the period wants it.

**Print of the period**

| | How it was printed, and what that looks like |
|---|---|
| 1929 | Stencils with lime colours: bridges between the parts, edges a little under-filled, brush marks inside, powdery, no gloss. Lines ruled by hand waver by a millimetre |
| 1938 | Surface print in thick body colours, one of them metal (silver or gold, tarnished in patches); large, symmetrical, vertical; hand-trimmed edges overlap by 1 cm |
| 1955 | Thin paper, three or four light colours, registration 0.5–1 mm off, white gaps beside the black line; small motifs that hop |
| 1964 | Crisp screen print on smoother paper, two or three colours, a lot of ground; sample number (four digits) and a register cross on the margin, which here is left on |
| 1972 | Flat, saturated, shiny vinyl; motifs from 25 cm to 90 cm; hard edges; colours laid side by side without outline |
| 1980 | Imitations: cloth, grass, damask, ceramic; embossed, two or three tones close together, a touch of dull gold |
| 1994 | Soft duplex: sponge, cloud, watercolour roses in four tones, everything blurred at the edge; borders with ribbon and flowers |
| 1999 | The cheapest roll in the shop |
| 2015 | Roller texture, a run here and there, brush at the corners |

**The list** (repeat in cm, width × height; S = plate 512 px is enough)

| Id | Where | Motif | Ground and inks |
|---|---|---|---|
| `marble29` + `line29` + `field29` | Corridor h0 | Painted marble blocks 40 × 30 up to 1.20 m; ruled red-brown line; plain chalky field | grey-ivory, two greys, ochre vein · 53×60 |
| `steps38` | Corridor h1 | Stepped towers growing out of each other, a fan at each top | brown on ivory, bronze metal, oxblood · 53×64 |
| `harlequin55` | Corridor h2 | Tall lozenges, a small spark where they meet, every fifth one hatched | sea green, cream, mustard, thin dark line · 53×53 |
| `ovals72` | Corridor h4 | Ovals in ovals, 45 cm high, touching | cream, ochre, orange-brown, dark brown · 53×53 |
| `grass80` | Corridor h5 | Grass cloth: horizontal straws, knots, joints every 90 cm | beige, straw, brown thread · 90×53 |
| `sponge94` + `posy94` | Corridor h6 | Two-tone sponge; border (2.90–3.20 m) with small bunches between two lines | peach, apricot, white · 53×53; border 53×30 |
| `stripe99` | Corridor h7, south wall | Thin stripe with a broken hairline | grey-blue on off-white · 53×53 S |
| `white15` | h8 everywhere | Roller stipple, brushed edges, runs | off-white with yellowing around switches · 106×106 S |
| `sky29` + `swallows29` | Child's h0 | Sky blue, cloudier near the ceiling; frieze 1.10–1.50 m: swallows in stencil, in threes and fives, on a thin wire line; **one flies the other way** | chalk blue; ink blue, white throat, brick at the chin · frieze 200×40 |
| `kites55` | Child's h2 | Small kites with looping tails, wind dashes | pale blue; tomato-brick, yellow, dark line · 53×53 |
| `rockets72` | Child's h4 | Fat rockets, ringed planets, stars with four points | navy; orange, cream, turquoise · 53×64 |
| `clouds94` + `ribbon94` | Child's h6 | Lilac clouds; border with a ribbon that ties itself around pencils and stars | lilac, white, pale yellow · 53×53; 53×30 |
| `lime29` | Kitchen, bath h0 | Blue-white limewash, a double blue line at 1.60 m; below, white tiles 15×15 with a blue-green border row | · 60×60 S |
| `lemons55` | Kitchen h2 | Halved lemons and pairs of cherries on stalks, a dash of leaf | cream; lemon, rose-brick, green, thin line · 53×53 |
| `orange72` | Kitchen h4 up to 1.50 m | Gloss oil paint, brush marks, drips over the old line | burnt orange S |
| `pots72` | Kitchen h4 above | Enamel pots and pans in rows, lids with flowers | cream; olive, dark green, orange · 53×53 |
| `wheat80` | Kitchen, pantry h5 up to 1.80 m | Cream tiles 15×20, on every sixth one an ear of wheat | cream glaze, brown · 90×80 |
| `garland29` | Sitting h0 | Olive dado to 1.10, garland of laurel in stencil at 2.60 | cream; olive, ochre · 100×40 |
| `rust38` | Sitting h1 | Fans stepped into half circles | cream; rust, gold metal, black-green · 53×64 |
| `boomerang55` | Sitting h2 | Boomerangs, dots and little wire tripods | oatmeal; mustard, teal, dark line · 53×53 |
| `flowers72` | Sitting h4 | One flower 85 cm wide, half-dropped, petals inside petals | cream; orange, red-brown, yellow, brown · 106×106 |
| `damask80` | Sitting h5 above boards | Tone-on-tone damask, embossed | brown, brown, dull gold · 53×64 |
| `lambri80` | Sitting h5 up to 1.20 m | Varnished pine boards 9 cm wide, tongue and groove (solids) | |
| `apricot94` | Sitting h6 | Broad soft stripe with a satin line, a tiny posy | apricot, cream · 53×53 S |
| `aqua55` | Bath h2 | Oil paint over limewash, hard line at 2.00 m | pale aqua S |
| `turq72` | Bath h4 | Gloss | strong turquoise S |
| `brownflower80` | Bath h5 up to 2.00 m | Tiles 15×15, four make one brown flower | beige, brown, caramel · 30×30 |
| `rosette29` | Bedroom h0 | Pale rose field, small rosettes on a diagonal grid | rose; cream, dusty red · 40×40 |
| `arches38` | Bedroom h1 | Arches in arches, sun behind the last one | plum; silver metal, grey-lilac, cream · 53×64 |
| `medallion80` | Bedroom h5 | Embossed medallions in a net | beige; gold, sand · 53×53 |
| `roses94` | Bedroom h6 | Climbing roses, watercolour | pale green; three pinks, leaf · 53×64 |
| `pomegranate29` | Salon h0 | Cream panels framed by a stencilled pomegranate border | cream; brick, olive, gold ochre · 60×60 |
| `fans38` | Salon h1 | Great fans, 50 cm, overlapping like scales | bottle green; gold metal, black, ivory · 53×53 |
| `ivy55` | Salon h2 | Trellis of thin slats, ivy climbing through | grey-white; two greens, grey line · 53×64 |
| `flock72` | Salon h4 | Baroque leaf in velvet | old gold metal; bordeaux flock · 53×64 |
| `moire94` + `swag94` | Salon h6 | Watered silk; border with swags and tassels | cream, pearl · 53×53; 53×30 |
| Stock of the shop: `leaves64` `bars64` `dots64` `lines64` `stones64` `feathers64` `grid64` `rings64` `reeds64` `tulips64` | h3 in six rooms, two to four per wall, and the paper room | Cut-paper leaves · upright bars of three widths · dots in uneven rows · fine lines that bend together · pebbles · feathers · window grid · thin rings · reeds · folded tulips | each in two colourways from `#38586B #A9552F #E9E2CE #6E7B45 #C9A24B #2B2B2B` · 53×53 |
| `news64` `news55` | under h3; around the stone | *Boğaz Postası*, 13 Sept 1964 and 7 Sept 1955: invented headlines, columns, a film advertisement | newsprint, black · 60×84 |

Which 1964 paper hangs where: corridor `leaves64 bars64 dots64` · child's `rings64 stones64 feathers64` · kitchen `lines64 tulips64` · sitting `grid64 leaves64 reeds64 bars64` · bedroom `feathers64 lines64` · salon
`dots64 reeds64 stones64`.

**Backs.** 1938: brown, brush-marked paste. 1955: thin, grey, **street mud: boots, hobnails, a child's shoe, a bicycle tyre**. 1964: clean, stamped *VAFİDİS – DUVAR KÂĞITLARI – BEYOĞLU*. 1972: white fleece. 1980: grey card. 1994 and later: white, a red thread along
one side. Paste always shows brush strokes.

---

## 4. Solids

**Materials** are a palette of three colours, a grain and a way of wearing. Base set: lime plaster · cracked plaster · painted wood (cream, white, brown, green) with older colours in the chips · varnished
oak · walnut · pine · oak boards · cement tiles (three patterns: corridor star in ox-blood, cream, grey; kitchen diamond in black, white, ochre; bathroom small hexagon) · marble · terrazzo · brass (polished where touched) ·
copper · chrome (pitted) · black iron · white enamel (chipped) · porcelain · bakelite · old glass · cotton sheet · wool cloth · velvet · leather · carpet · lino · cardboard · old paper · oilcloth · rope and string · silk thread · soot ·
stucco outside · roof tile · zinc · leaf and bark.

**Rules.** Bevel 1–3 mm on furniture, 4–8 mm on stone. Doors, frames and mouldings are modelled, not painted on. Curved things have enough sides to look round at 40 cm. A chair has been sat on. Bases sit in contact shade. Triangles:
small thing 300–2,500, furniture 2,000–9,000, hero thing up to 15,000; a whole room with everything at most 180,000.

**Building.** 1929, modest and proud: skirting 18 cm with a rounded top, door frames with a small fluted post, four-panel doors, ceramic or brass handles, plaster cornice (it starts above the white strip), a ceiling rose per room (the salon's has a painted
ring), windows with two casements and a toplight, sills of marble, iron window bolts, wooden shutters on street side and paper room. On top of that nearly a century of use: surface cables, sockets of four periods, radiators and pipes of 2005, a tin cover over each stove-pipe hole, nails, hooks, putty,
a door stop, gas pipe in yellow.

### What stands where in April 2025

The tenants left three weeks ago. What stays behind is what one could not carry, and what one forgot.

| Room | Standing | Forgotten or small | Appears during work |
|---|---|---|---|
| Corridor | walnut wardrobe (screwed on), coat hooks, meter and porcelain fuse box, pull switch, bare bulb, lino, trestle, rubble sacks, dust sheet, the stool with breakfast, the open toolbox | umbrella, door chain, a calendar page of March, one child's glove | cement tiles with worn paths, the cord with sheets hung over it, longest strip on its nail |
| Child's | iron bed frame, bookshelf with a missing board, radiator, curtain rail with four rings, paper lamp | felt-tip without cap, a paper bird on a thread, marbles behind the radiator, glow-stars | the frieze, ghost of the shelf, coats of paint on the post |
| Kitchen, pantry | cupboards of 1983 in brown laminate, marble sink half boxed in, brass tap, gas ring, water heater, folding table, two chairs, shelves with jars, iron scale under a cloth | tea glass, magnet, string of dried peppers, a plaster with a drawing | tile by the range, copper ghost, the slot |
| Sitting room | carpet, boards, radiator, folding glass doors painted cream, broken divan, television bracket, curtain | remote control without batteries, a hairgrip, geranium pot on the sill, basket on its rope outside | oak floor, etched panes, five ovals, route |
| Bathroom | boxed-in tub, basin, mirror, high cistern, copper boiler, washing line, stool | bar of soap, plastic duck, two pegs | iron tub on feet, old tiles, switch, bundle |
| Back bedroom | built-in cupboard, iron double bed without mattress, tall window with a curtain, lamp on the floor | thimble between the boards, a button, a wire hanger | oak floor, dents, pinholes |
| Salon | armchair, small table with radio, tea glass, spectacles; exercise books; dress form under a sheet; chandelier with one arm missing; nailed shutters; iron stove | certificate in a frame turned to the wall, a tin of pencils, sharpenings | bay window, view, stone, clock ghost |
| Paper room | narrow bed, long cutting table, shelves of rolls, sample squares on every wall, the seven bells in the fanlight, shutter | tally on the wall, bread crust gone to stone, a candle | everything under sheets: clock, oval mirror, sewing machine, gramophone, four silhouettes, books, copper pan, toy boat, music box, chandelier arm; the drift of envelopes |
| Light well | pipes, sills, a bucket, pigeons' wire, moss, the nest under the shutter | a peg, a ball from 1971 | the swallows |
| Table on Sunday | cloth, two tea glasses, oranges | | whatever the player puts there |

---

## 5. Writing hands

Wall writing looks written: pressure, pauses, skipping over texture, no two letters the same. Take the skeleton of an open-licence hand (or our own strokes) and draw it again with the right tool.

| Hand | Alphabet | Tool | Character |
|---|---|---|---|
| Nuri, young | Turkish capitals | carpenter's pencil | upright, heavy, letters of uneven height, presses too hard |
| Nuri, after 2004 | Turkish school cursive | HB pencil | careful, round, every join learned |
| Eleni | Turkish; Greek capitals and address | fountain pen; 2024 ballpoint | fast, leaning; in 2024 the same hand, trembling |
| Lambo | Greek and Turkish capitals | flat brush, soft pencil | sign-painter: thick and thin |
| Despina | Greek small letters | indelible pencil | upright, close together |
| Petros | Greek capitals | blunt pencil | a boy pressing hard, numbers beautiful |
| Cem | Turkish small letters | 2B pencil, coloured pencils | neat, dotted lines with a ruler |
| Rauf | capitals | drawing pen | chart lettering |
| Zeynep | capitals | fine liner | architect |
| Sevim | small letters | blue ballpoint on squared paper | ledger; sevens and ones clear |
| Widad | Arabic | ballpoint, felt-tip on tile | quick, sure |
| Meryem | Turkish and Arabic | felt-tips: blue, black, orange | ten years old; the tails of her swallows are always too long |
| Filiz | small letters | ballpoint | small, quick, few loops |
| Gülten | small letters | ballpoint | round, a bar through the 7 |
| Teacher | small letters | red ink (goes to brown) | slanted, impatient |
| Offices | typewriter, stamps | ribbon, rubber | uneven, violet |
| You | small letters | flat carpenter's pencil | the notebook |

Screen type: a pencil hand for the notebook and a quiet book face for captions and menus; both with Turkish and Greek letters, open licence.

---

## 6. Light, room by room

Sun directions are plausible for mid-April in Istanbul. Four sun times per room, in the order the work goes through them.

| Room | 1 | 2 | 3 | 4 | Afterwards |
|---|---|---|---|---|---|
| Child's | 8:30, long gold patches on west and north wall | 10:30 | 13:00, no sun, bright sky | 18:30, blue | night: lamp, glow-stars |
| Kitchen | 9:30, grey well | 12:15, a shaft down the well on to the sink | 13:30 | 17:30, reflected orange | bulb |
| Sitting | 10:00, cool | 14:30 | 17:45, low, through the curtain | 19:15, last red, now also through the etched doors | bulb |
| Bathroom | 9:30 | 12:15, sun on the open window | 15:00 | 18:30 | its bulb, always |
| Bedroom | 8:15, through the fig tree | 10:00 | 14:00 | 18:45, blue | night: lamp flat on the wall |
| Salon | before the shutters: slits | 15:30 | 18:00, the whole room gold | 19:20 | bulb in the chandelier |
| Corridor | bulb, and what the doors let in | | | | dark, with the glow |
| Paper room | bulb from behind | moon and bathroom light through slats | 5:50, blue | 9:00, shutter open | |

---

## 7. Sound

Everything the player does has a sound with at least four variations, starts within one picture, and changes with speed and material. Nothing loops audibly. Peaks at most −1 dBFS; work around −20 LUFS while pulling, places −34 to −38, music −26, all measured by `npm run
loudness`.

- **Work:** tearing (one voice per material), rustle in the hand, letting go, landing, walking on paper, seam zip, thread, flakes; scraper in, along, on glass, on paint; spray, drips; brush; rule; knock on plaster, stone, hollow, wood, tile; pry bar, nail, tile pop, tile fall, board; knife;
  sponge, wringing; carpet; lino; paste brush, smoothing brush, scissors; pencil; steps on tile, lino, board, carpet, paper; trestle; cloth.
- **Things:** seven bells, tap (drip into basin, running, silent), pipes, bulb hum, pull switch, fuse, doors (seven different), handles, bolts, window, shutters, wardrobe, lock, slot, envelope, magnet, music box, tea glass, basket, whistle, scale, notebook pages, sheet pulled off.
- **Places:** street in the west (gulls, a ferry horn far away, a tram bell farther, voices, scooters, the shop's bell), courtyard in the east (sparrows, pigeons, plates, sewing machine, a carpet being beaten), well (a neighbour's radio without words, water in pipes, wings, from Wednesday swallows), stairs; church bells on Sunday; wind; night.
- **Music:** `design.md` 13.

---

## 8. Interface

Paper, pencil and nothing else. A dot in the middle that turns into a small drawn hand near an edge. Captions at the bottom, two lines at most, no box, a soft dark behind the letters only where needed. The notebook is a real thing: squared paper, thread binding, thumb marks, drawings that appear stroke by stroke. Tools in the
belt are pencil drawings. The menu is written on a wall. Movement 120–250 ms, eased out; with reduced motion only fades. Text contrast at least 4.5 : 1. Everything can be reached with the keyboard.
