# Small Change: style

Rules for everything that is seen, read or heard. An asset that is good but breaks a rule here is not finished. Section 1.7 has the numbers.

## 1. The world

### 1.1 One sentence

**A packaging designer of the 1970s built a harbour town by hand.** Simple shapes, few colours, honest materials, bold printing, low sun.

### 1.2 Shape

- Start from one or two simple volumes that read at 5 m. Then add thickness, then one detail that shows care (a screw, a seam, a stamped number, a worn corner).
- **Chunky:** boards, frames, handles and rims are 1.3 times as thick as in reality. Packages are 1.25 times life size so that labels read from two metres.
- **Every edge is bevelled:** buildings 30 to 50 mm, furniture 10 to 15 mm, small props 3 to 5 mm, with at least 2 segments where a hand would touch it. Nothing razor-sharp, nothing melted.
- Slight imperfection by design: a shelf label tilted by a degree, two of ten tiles in another shade. Never noise for its own sake.
- Real construction: legs carry, doors have hinges, shelves have brackets, cables go somewhere.

### 1.3 Palette

All colours come from these 34 inks. Tints and shades come from light, not from new hex values. Two are reserved for the rival.

| Group | Inks |
|---|---|
| Neutrals | ink `#25211D`, soot `#3B342E`, cocoa `#5A3F30`, clay `#8C6A50`, sand `#C9AE86`, oat `#E3D2B0`, paper `#F3E9D6`, milk `#FBF6EA` |
| Warm | tomato `#D8432E`, coral `#EE7A5B`, apricot `#F2A65E`, lamp `#F6B73C`, mustard `#DDA02B`, butter `#F5D77A` |
| Green | moss `#5F7A3C`, leaf `#7FA650`, mint `#A7CDB4`, bottle `#1F5246` |
| Blue | teal `#1F7A78`, sea `#2D6C9F`, sky `#BBD9E2`, navy `#223A57`, ice `#DCEBEE` |
| Pink and violet | plum `#6D3350`, berry `#A63A5B`, blush `#EDB9A4`, lilac `#B9A3C9` |
| Metal and wood | steel `#9AA3A6`, brass `#C79A4B`, oak `#B98550`, walnut `#6E4A33`, pine `#DDB57C` |
| Bulkhead only | bulk blue `#5D7C99`, hazard `#F2D22E` |

**Balance in a view of the shop:** two thirds calm (paper, oat, wood, mint, sky), a quarter middle tones, the rest loud. The loudest colours belong to the packages. Furniture and walls step back so that goods step forward.

### 1.4 Light

- A low warm sun comes through the shop windows and moves across the floor during the day. It is the star of every daytime view.
- Shade is never grey: it is filled by cool sky light and by warm light bounced from floor and walls.
- Lamps are round, warm (about 2700 K) and have a visible reach. Corners without a lamp are dim, and that is part of the game.
- Contact matters: everything that stands on something has a soft dark line where it touches. The inside of a shelf is darker at the back.
- Night outside is deep blue with orange lamps.
- Never: flat even light, pure black, pure white, bloom that hides labels, coloured fog.

### 1.5 People

- Adults are about 5.5 heads tall, with large hands and feet and simple solid volumes. Heads are shapes first: round, long, square, pear.
- Faces: a distinct nose, small dark oval eyes with lids that blink, drawn brows and mouth, warm cheeks. Friendly, slightly odd, never cute-by-default, never uncanny.
- Hair is one sculpted shape. Clothes are real garments with collars, hems, folds at the elbow, pattern (stripe, check, dot, knit, flower) and thickness.
- **Every regular is recognisable at 8 m** by silhouette and two colours, and owns one signature item (trumpet case, headscarf, chalky jacket).
- Ages, bodies and skin tones vary as in a real port. Nobody is a joke about a group.
- Movement: feet stay planted, steps match speed, weight shifts before a turn, the head leads the body, hands really touch what they take. People at rest breathe, blink, look around.

### 1.6 Packages and printing

- **Readable from two metres:** what it is, at a glance, by picture and by colour; the name in type of at least a sixth of the front height.
- Flat, bold illustration from few shapes. No photographs, no gradients except printed halftone, no clip art look.
- Every brand keeps its idea across all its goods (`content.md`, brands). Two brands side by side must never look like siblings.
- At most three inks plus paper per label. Every label carries the small honest things: weight, a maker's line, a mark. Text is real words, spelled correctly, no filler.
- Shelves look best in blocks: test every label as a row of eight.

### 1.7 The chosen treatment

**Enamel, with eight things from the other two.** Decided on 24 December 2026 on the same eight views, five hours of the day, fourteen people and three strips of each look (B14 to B16).

| Judged by | A: Enamel | B: Print | C: Model town |
|---|---|---|---|
| Labels at 2 to 4 m | good, but burnt out where the 7:30 sun hits them | the best of the three | good |
| Morning sun | the picture of the game: long windows on floor, shelves and faces | a shape, not a light | a lamp beside a table, a little dull |
| A face at 1.5 m | alive: light goes into the skin, the eye has a spark | blotches by day, strong in the evening | the most charming puppets |
| A full aisle in motion | calm | 7 % more flicker than the plain look | fine structure crawls a little |
| Cost against the plain look, drawn here by the processor | high +39 %, low +34 % | high +9 %, low +24 % | high +1 to 27 %, low +8 to 40 % |
| 180 products, 64 pieces of furniture, 48 people | needs the right materials, nothing else | needs second inks and flatter labels | needs structure made for every single thing |

**Why.** It is the only one in which light tells the hour, goods look as if one could buy them, and people look back at you. It asks nothing of an asset but the right materials, so it can be finished everywhere. From Print it has shade that is another colour, lamps with an edge, a painted sky, and labels that never lose; from Model town cloth, handled metal, paint that shows the brush, and matt faces.

**Ten rules for everybody who makes things.** The numbers are those of `materials.json`; the shader does the rest (`architecture.md` 7.10).

1. **Light belongs to the game.** No light, no shade and no gloss is ever painted into a picture, an ink or a label. Baked openness is the only exception, and the kit makes it. The hour is told by light alone: long orange windows from the right at 7:30, short pale ones at 13:00, long golden ones from the left at 17:00, indigo with islands of amber at 21:00. Look at your thing at these four hours.
2. **A material is chosen for what the thing is made of, never for its colour.** The name decides how it takes light:

   | What it is | Material | Roughness | Coat | Metal |
   |---|---|---|---|---|
   | Sheet metal with a glassy skin: lamps, signs, scales | `enamel_*` | 0.30 | 0.6 | 0 |
   | Painted furniture and doors | `wood_paint_*` | 0.50 | 0.15 | 0 |
   | Bare wood | `wood_*` | 0.45 to 0.72 | up to 0.25 | 0 |
   | Glazed clay, tiles | `ceramic`, `tile` | 0.20 | 0.7 to 0.8 | 0 |
   | Moulded plastic | `plastic_*` | 0.36 to 0.44 | 0.15 to 0.4 | 0 |
   | Walls, card, paper | `wall_paint`, `plaster`, `card`, `paper` | 0.72 to 0.94 | 0 | 0 |
   | Clothes | `cotton`, `denim`, `wool`, `cloth_*`, `felt` | 0.88 to 0.96 | 0 | 0 |
   | Hair | `hair_*` | 0.60 | 0.1 | 0 |
   | Bare metal in the open | `steel`, `brass`, `chrome` | 0.18 to 0.45 | 0 | 0.7 to 1 |
   | Metal that stands in a shelf | `tinplate`, `label_tin`, `foil` | 0.26 to 0.28 | 0 | 0.3 to 0.6 |

3. **Three glosses are enough in one thing:** something matt (0.8 and more), something between, and one small glossy place (0.3 and less) that the eye finds first. At most a fifth of its surface is glossy. Large faces, from a palm upwards, are never below 0.45 unless they are enamel, glass, tile or a polished counter.
4. **Metal is either metal or not.** 0.7 to 1 in the open. Deep in a shelf a pure metal would mirror a dark corner and turn black: a third is enough there. Wire and tube thinner than 6 mm: `steel` or `brass`, never `chrome`.
5. **Structure is for near.** Grain is complete up to a quarter of its reach and gone at the end of it: 5 m unless the material says otherwise, 6 m for cloth, 7 to 9 m for painted walls and furniture, 26 m for the floor, 45 m for cobbles. One repeat of it is 14 to 30 cm on clothes, 40 to 90 cm on furniture, 1 to 1.6 m on floors and walls. Whatever has to be recognised at 5 m is shape or ink, not grain.
6. **Shade changes an ink, so leave it alone.** Out of the light an ink keeps its brightness and goes a third of the way to indigo by day and two thirds at night. White, cream and mint are allowed to be large because of that. Never choose a darker or greyer ink *because it stands in the shade*; on more than a palm nothing is darker than `soot`.
7. **A label is print, never a lamp.** White on it is `milk`; the light on it is held below 1.22 (everything else in the sun goes up to 5), so that it is never burnt out. The name differs from its ground by at least 3 to 1 in brightness, the picture by 2 to 1. At 2 and 4 m, at 7:30, 13:00 and 21:00 it has to show at least the contrast of a plain, evenly lit print.
8. **Skin is matt,** 0.52 to 0.58, without coat; only eyes (0.1) and the tip of the nose shine. Skin of every tone is judged at the counter with the window behind it, at 9:00, 13:00 and 21:00: eyes, brows and mouth can be read, and nothing in the face is grey or black.
9. **What shines is seen to shine.** Every lamp has a bulb or an inner side of `lamp_glass` with `flags=LAMP`, and one of them can be seen from where people stand. A shade ends its light between 65 and 72 degrees from the vertical: what hangs or stands beyond that line belongs to the night, so place lamps in threes over goods and singly over people.
10. **An edge is either seen or left out.** At 2 m a pixel is 2 mm wide: bevels, seams and wires below 3 mm glitter there. The light version of a thing keeps outline and ink and loses everything below 10 mm.

**Not in this game:** ink lines, halftone over the picture, light in steps, creased walls, movement on twos, bloom around anything but a lamp.

**What it may cost:** eight texture fetches per pixel, six on low; on high at most 15 % above the plain picture it was measured against, on low no more than that picture. Low is the same game with the same hours, inks and labels: it leaves out what polished things mirror, the brush in the paint and the edge of a pool of light, not what things are.

### 1.8 Budgets

| | Limit |
|---|---|
| One frame in the full shop, everything included | 250 draw calls, 900,000 triangles |
| Texture memory | 260 MB |
| Download | 45 MB for the whole game, playable after 15 MB |
| Large furniture / small furniture | 2,500 / 800 triangles |
| Package near / far | 260 / 60 triangles |
| Produce, bakery and counter goods | 350 / 90 |
| Person near / far | 7,000 / 2,500 triangles, 2 materials |
| Building front in the street | 6,000 |
| Script time per frame with 40 shoppers | 6 ms on an ordinary laptop |
| Simulation of one full day without graphics | under 2 s here |

## 2. The interface

**Ink on paper.** Everything on the screen could have been printed in Ternsea: slips, tags, tickets, receipts, a ledger, a paper-white computer screen.

- **Colour:** paper or milk as ground, ink for type and rules, one accent per section from the palette. Solid, always. No translucency, no blur, no glow, no gradients.
- **Form:** straight edges. Shape comes from paper: a punched hole, a clipped corner, a perforated or torn edge. No rounded cards, no pill buttons, no thick black offset shadows. A slip has a very small soft contact shadow, because it lies on something.
- **Type:**
  - *Caprasimo:* titles, big numbers, prices, stamps. The voice of the shop.
  - *Schibsted Grotesk* (400 to 800): everything one reads. Tabular figures wherever numbers stand below each other.
  - *Courier Prime:* what machines print: receipts, day sheet, ledger, the Curlew's codes.
  - *Covered By Your Grace:* Dot's hand, and only hers.
  - The florin sign is our own drawing and looks the same in every type.
- **Size:** body text never under 15 px at 1080p; everything scales with the text-size option from 100 to 150 %.
- **Rules and rhythm:** 4 px grid, thin ink rules (1 to 2 px) instead of boxes, left-aligned text, generous margins, one strong element per screen.
- **Icons:** our own set, filled pictograms on a 24 px grid, one ink plus one accent, drawn like signs in a station. Never emoji, never an icon font.
- **Pictures of goods and people** are rendered from the game's own models, printed on the page.
- **Motion:** paper moves like paper: slides, flips, is stamped, is torn off. 120 to 220 ms, eased, never bouncing for no reason. Reduced motion switches to short fades.
- **Every press answers** within one frame with movement and a sound.
- **States:** hover, pressed, focused (visible ring for the keyboard), disabled with a reason in words.
- **Empty and error states** are written, not blank.
- **Contrast** at least 4.5 to 1 for text. Meaning never by colour alone.

## 3. Words

- British spelling. Plain, short, dry, warm. People talk like people, each in their own way.
- **Limits:** remark 40 characters, Dot's note 12 words, dialogue line 90 characters and at most two before the player acts, goal 50, tooltip 70, letter 60 words, newspaper item 35 words.
- Buttons say what happens: "Order for ƒ42.50", not "Confirm".
- Numbers in the interface always with unit or symbol, prices always with two decimals.
- Humour comes from observation. No puns on real brands, no pop-culture quotes, no jokes at somebody's expense.
- Avoid: exclamation marks in a row, "Welcome to", "Congratulations", "adventure", "journey", dashes as decoration, lists of three adjectives, text that explains what the player can see.

## 4. Sound

### 4.1 Character

A small room with wooden shelves near the sea. Real materials are recorded (card, paper, tins, glass, coins, cloth, wood); machines are synthesised with warmth (scanner, till bell, fridge, imprinter motor). Nothing 8-bit, nothing from a phone, no stock fanfares.

### 4.2 Rules

- Every action a player, shopper or staff member performs has a sound, and it starts in the same frame.
- Sounds heard more than ten times a day have at least four variants and slight random pitch and level. The last variant is not repeated.
- Sounds live in the room: position, distance, a short warm reverb that changes with the size of the shop, and muffling behind walls.
- Repetition builds upward: pouring goods and scanning climb a scale that belongs to the song on the radio, and settle when the row or the basket is done.
- **The motif:** the first notes of the title theme. It appears, short and varied, for a stamp, a pairing, a lamp, a chapter. There is no other success sound.
- **Levels** (integrated or short-term loudness, before the master volume): music in the shop −24 LUFS, title and festivals −18, hands and goods −24 to −20, till −20, voices −22, interface −28, steps −34 to −28, everything else other people do −33 to −27, ambience −36 to −30. Peaks never above −2 dBFS.
- Dialogue lowers the radio by 5 dB, the opera glasses put everything behind a soft low-pass.
- Voices are nonsense syllables, short, warm, one per spoken line and never longer than 1.6 s.

### 4.3 Music

Small ensembles, played with small human errors in time and level, recorded as if in one good room. Songs on the radio have a beginning and a real ending; pieces that must go on (title, festivals, morning) also have a marked loop. Every piece has a tune one can hum, a clear A and B part, changes something at least every eight bars, and can be heard forty times. Tempo 72 to 132. The chord track of every piece is stored as data, because the checkout plays along.

## 5. Checklist before an asset is handed in

1. Does it follow the shape, palette and budget rules?
2. Seen in the game's own light, from the player's eye height, near and at 5 m: does it hold?
3. Next to three finished neighbours: same family?
4. Does it have the one detail that shows care?
5. Is every word on it spelled correctly and invented?
6. Is its source in `credits.md` if we did not make it?
