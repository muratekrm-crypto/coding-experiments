# Final Offer: art guide

The whole game is one shadow theatre. If a picture could be from another game, it is wrong. The target image is `ref/north.png` (our own early probe): keep its light, its colours and its line, and be better than it.

## 1. How the real thing works, and what we take from it

Karagöz puppets are cut from hide, scraped until light passes through, dyed with transparent colour, pierced, jointed with gut, and pressed against a white cloth by rods while a lamp burns behind them. So:

- **Colour is light.** A dye is what the lamp leaves of white. Colours are strong and clean near the lamp and deepen toward the edge of the cloth. Never pastel, never muddy, never brown on beige.
- **Holes are the brightest thing on screen.** Rows of small cuts draw patterns, beards, hems, jewellery. They are how we decorate; we do not paint ornaments.
- **Outlines are ink,** 4 px at stage scale for the contour, 2 to 2.5 px inside, round joins, slightly uneven like a hand with a knife. Never pure black (`#1a0b12`).
- **Everything stands in profile,** face to the side, eye from the front. Feet on the runner. Two puppets always look at each other.
- **Joints show.** A small ring and a dark pin where parts meet. Parts overlap generously, so that nothing ever comes apart when it swings.
- **What is in front hides what is behind.** Unlike real hide, our puppets never show a lamp through a face. (Group first, then multiply onto the cloth.)

## 2. Light and colour

| | heart | middle | rim |
|---|---|---|---|
| Monday, early | `#fffef2` | `#ffe9a3` | `#f08f7a` → `#8d4a86` |
| Tuesday, noon | `#fbffff` | `#a9ecdf` | `#2aa7ac` → `#155a74` |
| Wednesday, dusk | `#fff4ec` | `#ffb59a` | `#e8476a` → `#6b1f5c` |
| Thursday, night | `#f2fff4` | `#7fd6c2` | `#1f6d86` → `#1b2358` |
| Friday, first light | `#f4f6f6` | `#c6d0d4` | `#8695a0` → `#46525f` |
| Night market | `#fff6d8` | `#ffc65c` | `#a23b6b` → `#23124a` |

Dyes (top → bottom of a part): madder `#d8304a → #941338`, saffron `#f6b01e → #d87a0c`, turquoise `#1fa3ae → #0c5d78`, indigo `#4a55c4 → #28296f`, violet `#7a4cc2 → #452a83`, leaf `#4fae55 → #1f7040`, rose `#ee7fa0 → #b93a6b`, walnut `#a8633a → #6b3220`, bone `#fff0cf → #efc98d`, ink `#2a1220`. Skin is any of `#f3b487`, `#dd9562`, `#b86f44`, `#8f5233`, `#6d3b28` with a darker foot of the gradient. Everybody in the bazaar has some skin or other; no colour means anything about character.

Roles that never change: **PRICE** madder with a toothed edge, **CHARM** turquoise with a scalloped edge, **SCHEME** violet with a zigzag edge, **money** saffron, **danger** the lamp itself going low. House and frame: aubergine `#1c0d1f`, `#341a35`, with one row of small lights.

## 3. Figures

- Heads are a third of the figure. Silhouettes must be told apart when they are solid black and 120 px high: hat, nose, belly, hair, bag, posture. Every customer has **one** shape nobody else has (a phone the size of his head; a hat with a parrot; a very long nose; a rolled umbrella).
- Height on stage: 300 to 370 px for a standing adult; the head never reaches the price tag.
- Parts: `body`, `head` (with `brow`, `lid`, `eye`, `mouth` or `beard`), `armA`/`foreA`, `armB`/`foreB`, `legs`, `hat`, `prop`. Exceptions are welcome where a character needs one (the baby carriage, the dog on the leash).
- **Six moods:** *curious, tempted, offended, shocked, leaving, delighted*. A mood changes brow angle, lid, pupil size and place, mouth piece, head tilt, lean of the body and arm pose. It must be readable at 50 % size with the mouth covered.
- Motion is loose: hips and head swing late, hands later, hats last. Nobody ever slides.

## 4. Slides (cards)

A trick is a magic-lantern slide: a small stage of its own, lit from behind, cut into an arched window. One idea per slide, big, readable at 120 px: what the shopkeeper *does*. Hands and objects are better than faces; faces are better than symbols. No two slides share a composition. Frame: one piece of dyed hide with the edge of its type, a name, one bold effect line made of numbers and small cut signs (steps back, steps closer, bead, glass, eye …). No rules paragraph on the face; details live in the hover card.

## 5. Interface

Everything is an object from the theatre: signs on hooks, paper receipts, wooden beads, tags on string, tickets, leather labels, cloth. Buttons are leather tags that swing. Panels are cut hide or paper, never rounded rectangles, never glass, never a drop shadow without a light that causes it. Icons are cut signs from one sheet, drawn by us; no emoji, no icon font.

Type: **Rakkas** for names, prices and titles (24 px and up), **Alegreya Sans** 500/700/800 for the rest (16 px and up on the 1280 stage). Numbers are never thin.

## 6. Transitions

The **focus pull** is the only transition: big, blurred, grey, then small, sharp and coloured against the cloth, 220 to 400 ms with a soft bump at the end. Scene changes swing the lamp: light goes to one side, comes back in another colour.

## 7. How to check your own work

1. Render a contact sheet (`npm run sheet -- <group>`), look at it at full size and at 25 %.
2. Turn it black: can you name everyone by silhouette?
3. Put it next to `ref/north.png`: same light, same line?
4. Ask what is lazy: empty areas, repeated shapes, limbs like sausages, hands like mittens, faces without a jaw, symmetrical everything. Fix the worst three. Do it twice.
