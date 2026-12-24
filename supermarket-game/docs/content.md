# Small Change: content

The lists behind `design.md`. Counts here are the scope contract. Data tasks turn these lists into `src/data/`; they may polish wording and numbers, but not drop entries, roles or counts. IDs in `code` are final: use them in code, art and saves.

All names were invented for this game and checked by web search in December 2026 against real grocery brands; `names.md` holds the results, the names that fell and why. Anyone who adds a name checks it the same way and writes it there.

## A. The plot and its rooms

Coordinates in metres. Standing in Lantern Street and looking at the shop: x to the right, y up, z towards the viewer. The usable floor of the shop ends at z = 0; behind it comes the front wall, 0.5 m thick, whose outer face is the plane z = 0.5. The interior is z < 0. The sun rises at the right (+x), stands over the street (+z) at noon and sets at the left (−x), so light falls into the shop all day. Grid: 0.5 m cells for furniture. Ceiling 3.2 m.

These are old houses: **every wall between rooms is 0.5 m thick** and fills one row of cells. The bounds below are the usable floor inside the walls.

| Room | id | x | z | Area | Use | Step |
|---|---|---|---|---|---|---|
| Shop | `shop` | 0 to 8 | −6 to 0 | 48 m² | shop floor; window x 0.8 to 5.0, door x 5.9 to 7.1 | start |
| Back room | `back` | 0 to 8 | −9.5 to −6.5 | 24 m² | storage, desk with the Curlew, stairs to the flat, back door | start |
| Tailor's shop | `tailor` | 8.5 to 14.5 | −6 to 0 | 36 m² | shop floor with a second window | 1 |
| Tailor's workroom | `workroom` | 8.5 to 14.5 | −11.5 to −6.5 | 30 m² | shop floor or storage | 2 |
| Yard | `yard` | 0 to 8 | −15 to −10 | 40 m² | glass roof, daylight, good for produce and flowers | 3 |
| Pavement permit | `terrace` | 0 to 14.5 | 0.5 to 2.5 | pavement | outdoor stands, bench, awning | 4 |
| Corner house, front | `corner` | 15 to 21 | −6 to 0 | 36 m² | windows on two sides, own door to the side street | 5 |
| Corner house, back | `cornerback` | 15 to 21 | −11.5 to −6.5 | 30 m² | shop floor or storage | 6 |
| Net loft | `loft` | 8.5 to 14.5 | −17 to −12 | 30 m² | timber beams, shop floor or storage | 7 |
| Loading bay | `bay` | 0 to 8 | −19.5 to −15.5 | 32 m² | storage, lane gate: deliveries arrive here from now on | 8 |
| Cooper's shed | `shed` | 15 to 21 | −17 to −12 | 30 m² | shop floor or storage, brick vault | 9 |
| Cold store | `cold` | 8.5 to 14.5 | −21.5 to −17.5 | 24 m² | walk-in cold storage | 10 |

Lantern Street: our pavement z 0.5 to 3.5, cobbles 3.5 to 9.5, far pavement 9.5 to 12, far house fronts at z = 12. The side street runs along x = 21.5 to 26.

Openings between owned neighbours: shop and back room a door 1 m wide; all others a passage of 2 to 3 m that appears when the wall comes down.

Steps can be bought in any order that keeps rooms connected. The table shows the order an average player takes.

## B. The calendar: one headline per day

"Earliest" is the day in the first year. Conditions keep slow players from being swamped and fast players from waiting. The scheduler shifts headlines, never drops them.

**Spring**

| Day | Headline | Kind | Needs |
|---|---|---|---|
| 1 Mon | The key: dust sheets, tins, tea, the first customer | start | |
| 2 Tue | Dot's opera glasses: people have eyes | mechanic | |
| 3 Wed | Ivo mends the fridge: **Dairy**, things that go off | department | |
| 4 Thu | The corkboard: loyalty cards, greeting, the first request | mechanic | |
| 5 Fri | Payday: the first real queue, the card imprinter | mechanic | |
| 6 Sat | Pip wants a Saturday job: the first helper | staff | |
| 7 Sun | First rent, build mode, the furniture catalogue. At dusk the café is lit | building, **lamp 2** | 5 stamps |
| 8 Mon | A flyer on the mat: Bulkhead says hello | rival | |
| 9 Tue | Rain: footprints, the mop, people who only came in to stay dry | weather | |
| 10 Wed | Otto Perlman's cases: **Sweets and snacks**, children look low | department | |
| 11 Thu | The notebook: things that belong together | mechanic | first pairing |
| 12 Fri | The slate: "Could I pay on Friday?" | mechanic | 8 stamps |
| 13 Sat | The window: plinths, passers-by. At dusk the bus stop is lit | mechanic, **lamp 3** | 14 stamps |
| 14 Sun | **Regatta.** The wall to the tailor's comes down | festival, building | |

**Summer**

| Day | Headline | Kind | Needs |
|---|---|---|---|
| 15 Mon | Agnes and her truck: **Produce**, the scale | department | |
| 16 Tue | Two buses a day; the café orders every morning | demand | lamp 3 |
| 17 Wed | Fizz and the crates: **Drinks**, deposit bottles | department | |
| 18 Thu | Mr Fenwick would like to sit at the till: the first cashier | staff | 3 stamps with him |
| 19 Fri | Heat wave. At dusk the post office is lit | weather, **lamp 4** | 26 stamps |
| 20 Sat | The Ternsea Gull: **Kiosk**, news from tomorrow | department | lamp 4 |
| 21 Sun | A stranger with a notepad: Bulkhead's mystery shopper | rival | |
| 22 Mon | A chest full of ice: **Frozen** | department | |
| 23 Tue | Something is missing: the magpie, blind spots, mirrors | mechanic | |
| 24 Wed | Thunderstorm, and the power goes | event | |
| 25 Thu | Nadia needs a sponsor: radio stations and requests. Bulkhead copies your best-seller | perk, rival | |
| 26 Fri | The recipe table. At dusk the school is lit | mechanic, **lamp 5** | 42 stamps |
| 27 Sat | Nela carries two: the first stocker, zones on the plan | staff | |
| 28 Sun | **Midsummer Fair** | festival | |

**Autumn**

| Day | Headline | Kind | Needs |
|---|---|---|---|
| 29 Mon | School: half past three | demand | lamp 5 |
| 30 Tue | Mrs Tibbet's oven: **Bakery**, the smell of bread | department | |
| 31 Wed | Something is asleep in the window: the cat | perk | |
| 32 Thu | Tove's soap works: **Household**, things that do not get along. At dusk the boatyard is lit | department, **lamp 6** | 60 stamps |
| 33 Fri | A free bus, but not to us: Bulkhead's shuttle | rival | |
| 34 Sat | The Curlew learns to order: standing orders | automation | |
| 35 Sun | Ms Vane comes in person, with an offer | story, rival | |
| 36 Mon | Mina and Nils: **Deli and fish**, counter service | department | lamp 6 |
| 37 Tue | The inspector looks into the corners | event | |
| 38 Wed | Fog: a whole ferry is stuck in your shop. At dusk the cinema is lit | event, **lamp 7** | 82 stamps |
| 39 Thu | Dr Demir's shelf: **Health and beauty**, the locked cabinet | department | |
| 40 Fri | Open till nine: the evening crowd | mechanic | lamp 7 |
| 41 Sat | Bulkhead wants your best cashier | rival | |
| 42 Sun | **Harvest Supper** | festival | |

**Winter**

| Day | Headline | Kind | Needs |
|---|---|---|---|
| 43 Mon | Hattie's buckets: **Flowers and seasonal** | department | |
| 44 Tue | First snow. At dusk the guest house is lit | weather, **lamp 8** | 106 stamps |
| 45 Wed | A printing press: **your own label** | mechanic | |
| 46 Thu | The guest house orders for forty | demand | lamp 8 |
| 47 Fri | Price war | rival | |
| 48 Sat | Teo's bicycle: the basket round | mechanic | |
| 49 Sun | A letter from the bank | risk | |
| 50 Mon | The honesty shelf. At dusk the ferry terminal is lit | mechanic, **lamp 9** | 132 stamps |
| 51 Tue | Captain Moen's hold: **Imports** | department | lamp 9 |
| 52 Wed | A day off: somebody else is in charge | mechanic | |
| 53 Thu | Ms Vane buys a packet of tea | story | |
| 54 Fri | Who will light the lighthouse? The town collects | story | |
| 55 Sat | Bulkhead's Grand Midwinter Sale: the hardest day | rival | |
| 56 Sun | **Midwinter Lights**: the lighthouse, and a badge on the counter | festival, finale, **lamp 10** | lamp 9, 160 stamps |

**Chapters** (one per week, three goals each): 1 Dust sheets, 2 Eye level, 3 Things that go off, 4 The bus, 5 School's out, 6 The offer, 7 Price war, 8 The last lamp.

**Bulkhead's eight moves:** flyer (8), mystery shopper (21), copycat (25), shuttle bus (33), offer (35), poaching (41), price war (47), grand sale (55). The weekly flyer continues all year.

## C. The cast: 48 regulars in 30 households

*Looks, habits, joys, grudges and stories of all 48, and the threads that join them, are in `cast.md`.*

"Week" is the week in which the person first comes in. "Favour" is what five stamps bring (staff can be hired from three).

**Places on the street (9)**

| id | Name, age | Who | Week | Favour |
|---|---|---|---|---|
| `halloran` | Greet Halloran, 58 | café owner without a café; loud laugh | 1 | lamp 2, The Kettle |
| `wren` | Tobias Wren, 44 | bus driver without a bus, knows every timetable | 3 | lamp 3, bus stop |
| `quist` | Philippa Quist, 61 | postmistress with opinions on handwriting | 1 | lamp 4, post office |
| `okoro` | Anselm Okoro, 52 | head teacher, chalk on the sleeve | 5 | lamp 5, school |
| `voss` | Ragna Voss, 47 | boatyard foreman, arms like oars | 6 | lamp 6, boatyard |
| `marsh` | Lucien Marsh, 66 | projectionist, quotes films nobody has seen | 7 | lamp 7, The Meridian cinema |
| `pryce` | Ottoline Pryce, 70 | guest house, counts the spoons | 8 | lamp 8, Seaview |
| `moen` | Captain Halvard Moen, 63 | ferry captain on dry land | 8 | lamp 9, ferry; imports |
| `lind` | Edda Lind, 79 | keeper of a dark lighthouse | 1 | lamp 10, the lighthouse |

**People who can be hired (14)**

| id | Name, age | Who | Week | Role |
|---|---|---|---|---|
| `pip` | Pip Halloran, 16 | Greet's grandchild, always eating | 1 | stocker, Saturdays, later full time |
| `fenwick` | Edgar Fenwick, 68 | retired accountant, never wrong, never fast | 1 | cashier |
| `novak` | Nela Novak, 33 | carries two cartons and hums | 2 | stocker |
| `reed` | Jonas Reed, 26 | plays trumpet, forgets his change | 3 | cashier |
| `ruzic` | Casimir Ruzic, 55 | sings while mopping | 3 | cleaner |
| `strand` | Bo Strand, 29 | the fastest hands and mouth in Ternsea | 4 | cashier |
| `teo` | Teo Marr, 17 | hungry, quick, sleeps in a net shed | 4 | runner |
| `haddad` | Samir Haddad, 38 | night baker, awake at the wrong times | 5 | counter hand, bakery |
| `tamm` | Iris Tamm, 21 | student, cannot pass a crooked tin | 5 | stocker |
| `pell` | Gus Pell, 60 | ex-docker, slow, tireless | 6 | stocker, hand truck |
| `faro` | Mina Faro, 42 | slices ham you can read through | 6 | counter hand, deli and fish |
| `mayblow` | Hattie Mayblow, 35 | florist, talks to plants, not always to people | 7 | counter hand, flowers |
| `lysak` | Viktor Lysak, 50 | former night watchman, sees everything | 7 | cleaner and watch |
| `vane` | Cordelia Vane, 49 | regional director of Bulkhead | 8 | manager, the last unlock |

**People who bring goods (13)**

| id | Name, age | Who | Week | Favour |
|---|---|---|---|---|
| `brandt` | Ivo Brandt, 57 | electrician, trusts no plug | 1 | the fridge; appliances use a quarter less power |
| `tibbet` | Hanne Tibbet, 72 | baker's widow | 1 | oven and sourdough |
| `perlman` | Otto Perlman, 64 | sweet maker, sugar on the waistcoat | 2 | sweets; jar sweets line |
| `grieve` | Ida Grieve, 54 | edits, prints and delivers the Ternsea Gull | 2 | kiosk; free advert once a week |
| `pecklow` | Agnes Pecklow, 45 | farmer, up since four | 2 | produce; first pick of the harvest |
| `moreau` | Fizz Moreau, 36 | makes soda in a garage | 3 | drinks; a flavour named by the player |
| `ferrante` | Pia Ferrante, 76 | everybody's grandmother | 4 | her sauces |
| `lund` | Tove Lund, 51 | runs the soap works | 5 | household goods |
| `aune` | Nils Aune, 59 | skipper, smells of it | 6 | today's catch |
| `demir` | Dr Yusuf Demir, 48 | pharmacist, listens longer than he should | 6 | health and beauty |
| `rao` | Devika Rao, 40 | tea merchant, tastes everything twice | 6 | fine teas |
| `tolvey` | Ruben Tolvey, 62 | cheesemaker, whispers to wheels | 7 | cheeses |
| `sorel` | Brother Sorel, 67 | keeps bees and silence, badly | 8 | honey |

**People who give tools, looks and perks (12)**

| id | Name, age | Who | Week | Favour |
|---|---|---|---|---|
| `thrupp` | Commodore Basil Thrupp, 74 | complains professionally | 1 | his medal: queues grumble less |
| `kit` | Kit Barlow, 9 | twin, asks why | 2 | the children's map: what children see is always marked |
| `kat` | Kat Barlow, 9 | twin, answers | 2 | three secret pairings |
| `kask` | Constable Aino Kask, 39 | polite about everything | 3 | corner mirrors |
| `tran` | Linh Tran, 65 | gardener | 3 | plants; charm |
| `eide` | Rolf Eide, 56 | carpenter, measures twice, talks once | 4 | oak shelves; furniture 15 % cheaper |
| `bell` | Nadia Bell, 34 | the voice of Ternsea FM | 4 | radio stations, requests |
| `thorne` | Percival Thorne, 53 | bank clerk with a kind heart and a stamp | 4 | better loan terms |
| `adeyemi` | Grace Adeyemi, 46 | former swimmer, uses a wheelchair | 5 | the good door: opens by itself, everyone arrives calmer |
| `dray` | Perpetua Dray, 69 | feeds every cat | 5 | the shop cat |
| `finch` | Calla Finch, 31 | sign painter | 7 | shopfronts and hand-painted signs |
| `sato` | Emil Sato, 43 | photographer | 7 | posters of your own photos |

**Households (30):** 1 Greet and Pip Halloran. 2 Tobias Wren, Jonas Reed (lodger). 3 Philippa Quist. 4 Anselm Okoro and Grace Adeyemi. 5 Ragna Voss and Nela Novak. 6 Lucien Marsh. 7 Ottoline Pryce, Commodore Thrupp (her only permanent guest). 8 Halvard Moen and Tove Lund. 9 Edda Lind. 10 Edgar Fenwick. 11 Samir Haddad and Devika Rao. 12 Casimir Ruzic, Viktor Lysak. 13 Iris Tamm, Calla Finch. 14 Gus Pell. 15 Mina Faro, Nils Aune (siblings). 16 Teo Marr. 17 Hattie Mayblow, Linh Tran. 18 Cordelia Vane. 19 Ivo Brandt. 20 Otto Perlman. 21 Agnes Pecklow. 22 Fizz Moreau and Nadia Bell. 23 Hanne Tibbet. 24 Ida Grieve with Kit and Kat Barlow (her sister's twins). 25 Yusuf Demir and Percival Thorne. 26 Ruben Tolvey. 27 Pia Ferrante, Bo Strand (grandchild). 28 Brother Sorel. 29 Rolf Eide and Aino Kask. 30 Perpetua Dray, Emil Sato (lodger).

**Threads between them** that writers must keep: Edda Lind has not spoken to Captain Moen since the lighthouse went dark. Lucien Marsh will not open the cinema until Ottoline Pryce buys a ticket. Teo steals from the shop before he works in it. Bo Strand is the one Bulkhead tries to hire. Commodore Thrupp writes a complaint every week and the last one is a thank-you. Vane grew up above a shop like this.

**Not on the list:** Dot (upstairs), Cousin Bram (van), Captain Bulk (a mascot).

## D. Passers-by: 12 kinds

| id | Kind | Wants | Eyes and habits |
|---|---|---|---|
| `commuter` | Commuter | coffee, bread, paper; fast | hates queues, sees only the direct path |
| `dockhand` | Dock hand | filling lunch, drinks | noon, big hunger, small budget |
| `schoolchild` | School child | sweets, crisps, soda | eyes at 1.05 m, coins, groups of three |
| `pensioner` | Pensioner | basics, one treat | slow, rests on benches, exact change |
| `parent` | Parent with pram | dairy, fruit, paper goods | needs 1 m aisles, child points at things |
| `tourist` | Tourist | postcards, snacks, ice cream, gifts | drawn by the window, curious, generous |
| `angler` | Angler | tins, batteries, bread | early morning, any weather |
| `bargain` | Bargain hunter | whatever is cheap | flyer in hand, loves yellow stickers |
| `gourmet` | Gourmet | fine goods, deli, imports | reads labels, ignores the cheap |
| `backpacker` | Backpacker | pasta, water, chocolate | needs advice, sleeps on the bench |
| `clerk` | Office clerk | lunch, tea, stamps | noon, orderly, notices mess |
| `magpie` | Magpie | small, expensive things | looks at people first, shelves second |

## E. Products: 180 in 40 lines

Fifty product groups: tinned vegetables, tinned fish, soups, pasta, rice and grains, sauces, baking, sugar, oil and vinegar, salt and spices, tea, coffee and cocoa, spreads, cereal, biscuits · milk, butter and cream, cheese, yoghurt and puddings, eggs · chocolate, sweets, crisps and nuts · fruit, salad, cooking vegetables · soda, juice, water · frozen vegetables, frozen meals, ice cream · papers, cards and stamps · bread, pastries · cleaning, paper goods, candles and matches, batteries and bulbs, pets · cold cuts, counter cheese and salads, fresh fish · soap and hair, teeth, first aid · flowers, season goods, delicacies.

| Line | Products (brand) | n |
|---|---|---|
| **Groceries** | | **34** |
| G1 Garden tins, *start* | garden peas, sweetcorn, chopped tomatoes, butter beans (Vob) | 4 |
| G2 The cupboard, *start* | breakfast tea (Fennimore), butter biscuits (Dunkerby), sugar (Millrace), plum jam (Bramble End) | 4 |
| G3 Baking | plain flour, rolled oats, baking powder, sea salt (Millrace) | 4 |
| G4 Pia's stove | spaghetti, macaroni, tomato sauce, herb sauce (Ridolina) | 4 |
| G5 From the sea | sardines in oil, mackerel in tomato, tuna chunks (Tidewell) | 3 |
| G6 Soups and sauces | tomato soup, pea soup, brown sauce, mustard (Ladle & Co) | 4 |
| G7 Breakfast | corn leaps, puffed wheat (Lollop's), honey, marmalade (Bramble End), ground coffee, drinking cocoa (Brasko) | 6 |
| G8 Fine pantry | olive oil, wine vinegar (Olio Fronda), long-grain rice (Millrace), smoked tea, green tea (Fennimore) | 5 |
| **Dairy** | | **16** |
| D1 Every morning | whole milk, skimmed milk, salted butter, cream (Dunmere), eggs (Pecklow Farm) | 5 |
| D2 Pots | plain yoghurt, strawberry yoghurt, vanilla custard, chocolate pudding, cottage cheese (Dunmere) | 5 |
| D3 Cheeses | mild block, mature block, slices, soft herb cheese, blue wedge, smoked round (Tolvey) | 6 |
| **Sweets and snacks** | | **20** |
| S1 Bars | milk chocolate, dark chocolate, nut bar, wafer bar, caramel chews (Perlman) | 5 |
| S2 Jar sweets | mint pillows, fruit drops, liquorice wheels, jelly fish, lollipops (Perlman) | 5 |
| S3 Crunch | salted crisps, vinegar crisps, paprika twists, roasted peanuts, popcorn (Crackle & Daughters) | 5 |
| S4 The biscuit tin | ginger snaps, jam rings, chocolate fingers, cream wafers, shortbread tin (Dunkerby) | 5 |
| **Produce** | | **16** |
| P1 From the ground | potatoes, onions, carrots, leeks, cabbage | 5 |
| P2 From the tree | apples, pears, oranges, lemons, bananas, strawberries | 6 |
| P3 Salad | tomatoes, lettuce, cucumbers, mushrooms, radishes | 5 |
| **Drinks** | | **14** |
| R1 Soda | orange, lemon, cherry, ginger, soda water (Plosh) | 5 |
| R2 Juice | apple juice, orange juice, tomato juice, blackcurrant syrup (Orchard & Ash) | 4 |
| R3 Cool things | still water, sparkling water, iced tea, malt drink, elderflower (Plosh) | 5 |
| **Frozen** | | **12** |
| F1 Frozen garden | peas, spinach, chips, berries (Nilas) | 4 |
| F2 Frozen suppers | fish fingers, vegetable pie, pizza, dumplings (Nilas) | 4 |
| F3 Ices | vanilla tub, chocolate tub, ice lollies, ice-cream sandwiches (Nilas) | 4 |
| **Kiosk** | | **8** |
| K1 Papers | The Ternsea Gull, Weekend magazine, puzzle book, comic | 4 |
| K2 Post and travel | postcards, stamps, town map, writing paper | 4 |
| **Bakery** | | **10** |
| B1 Breads | white loaf, dark rye, baguette, rolls, seeded loaf (Tibbet's) | 5 |
| B2 Sweet bakes | croissants, cinnamon buns, doughnuts, apple cake, cream slices (Tibbet's) | 5 |
| **Household** | | **16** |
| H1 Suds | washing powder, washing-up liquid, scouring powder, window spray (Sudswell) | 4 |
| H2 Paper | toilet paper, kitchen roll, napkins, tissues (Barbule) | 4 |
| H3 Light and power | matches, candles, batteries, light bulbs (Gull & Co) | 4 |
| H4 Home and pets | cat food, dog biscuits (Whiskerby), sponges, bin bags (Sudswell) | 4 |
| **Deli and fish** | | **10** |
| X1 Cold cuts | cooked ham, salami, roast beef (counter) | 3 |
| X2 Counter bowls | wheel cheese, olives, potato salad (counter) | 3 |
| X3 Today's catch | herring, cod, mussels, smoked salmon (counter) | 4 |
| **Health and beauty** | | **8** |
| C1 Bathroom | toothpaste, toothbrush, soap, shampoo (Selvane) | 4 |
| C2 The doctor's shelf | plasters, cough drops, hand cream, sun cream (Dr Demir) | 4 |
| **Flowers and seasonal** | | **10** |
| L1 Buckets | tulips, daisies, roses, potted herbs (Mayblow) | 4 |
| L2 Season table | paper lantern, pumpkin, wreath, gift box, sparklers, winter tea tin | 6 |
| **Imports** | | **6** |
| I1 From the hold | saffron, dates, dark roast coffee, sesame brittle, candied orange, mountain honey (Hold Nine) | 6 |

Fees and days of all lines, rooms, tools and furniture: `tools/lib/ladder.mjs`, and `balance.md` for the reasons.

**Package shapes (26):** tin, flat tin, tall tin, small jar, large jar, glass bottle, soda bottle, milk carton, small box, medium box, tall box, bar, lidded tin box, paper bag, pillow bag, sweet jar bag, pot, tub, wrapped block, cheese wedge, egg box, tube, squeeze bottle, canister, roll pack, card pack. Produce, bakery, counter goods, flowers and some seasonal goods are modelled one by one (about 50 models).

**Brands (28)** and their graphic idea, one line each, for the label system:

| Brand | Goods | Idea |
|---|---|---|
| Vob | tins | one huge vegetable, one flat colour, heavy lowercase name |
| Fennimore | tea | vertical stripes, framed italic name, teal and gold |
| Dunkerby | biscuits | woven checks, biscuit as a medallion |
| Millrace | flour, sugar, grain | turning mill wheel from arcs, cream with one colour per kind |
| Bramble End | jam, honey | repeating fruit pattern like wallpaper |
| Ridolina | pasta, sauces | a laughing face in five shapes, tomato red |
| Tidewell | tinned fish | stacked waves, one fish crossing them |
| Ladle & Co | soups, sauces | a bowl seen from above, steam as type |
| Lollop's | cereal | a leaping hare, loud morning colours |
| Brasko | coffee, cocoa | concentric rings, brown to orange |
| Olio Fronda | oil, vinegar | tall slim label, single olive branch |
| Dunmere | milk products | cow patches that turn into clouds |
| Pecklow Farm | eggs | hen from one line, brown card |
| Tolvey | cheese | wedge geometry, yellow and black |
| Perlman | chocolate, sweets | gold sunburst on deep colours, script name |
| Crackle & Daughters | snacks | jagged burst, three daughters in profile |
| Plosh | soda, water | rising circles, two colours per flavour |
| Orchard & Ash | juice | cut fruit as sun over a hill |
| Nilas | frozen | ice blocks in blues, sharp white type |
| Tibbet's | bakery | brown paper, one stamp |
| Sudswell | cleaning | bubbles and a shouting diagonal |
| Barbule | paper goods | feather curves, pale colours |
| Gull & Co | matches, candles, bulbs | black gull on red |
| Whiskerby | pets | cat and dog who share one tail |
| Selvane | soap, shampoo | olive leaf ribbon, sage and blush |
| Dr Demir | first aid | green leaf and mortar, ruled like a prescription |
| Mayblow | flowers | paper wrap with a single petal |
| Hold Nine | imports | ship's manifest, stencil and stamps |

Bulkhead's own goods (seen in flyers and other people's bags): grey-blue and yellow, Captain Bulk on everything.

## F. Pairings, clashes, recipes

**Pairings (60)** join two product groups. Rules for the list: every group appears in at least one pairing; one third obvious (tea and biscuits), one third sensible (fish and lemon), one third a small surprise (candles and chocolate). Each has a two-to-five-word title and one line of text in the notebook.

**Clashes (10):** cleaning and cheese, cleaning and bread, cleaning and tea, fish and flowers, fish and pastries, pets and cold cuts, onions beside chocolate, soap and coffee, blue cheese beside milk, bin bags in the window.

**Recipes (12)**

| Recipe | From | Groups |
|---|---|---|
| Fisherman's pot | Edda Lind | potatoes, leeks, tinned or fresh fish, cream |
| Sunday spaghetti | Pia Ferrante | pasta, tomato sauce, counter cheese, onions |
| Apple cake for one | Hanne Tibbet | apples, flour, butter, eggs, sugar |
| Night baker's toast | Samir Haddad | bread, cheese, mustard |
| Regatta punch | Fizz Moreau | orange juice, soda, lemons, strawberries |
| Boatyard sandwich | Ragna Voss | rolls, ham, mustard, radishes |
| Tea at four | Commodore Thrupp | tea, shortbread, jam, cream |
| Pancakes, tall | Kit and Kat | flour, milk, eggs, honey |
| Storm soup | Nils Aune | tinned tomatoes, butter beans, onions, bread |
| Cinema bag | Lucien Marsh | popcorn, soda, chocolate |
| Winter breakfast | Agnes Pecklow | oats, milk, honey, apples |
| Midwinter plate | Halvard Moen | smoked salmon, dark rye, butter, dates |

## G. Furniture (64), surfaces, upgrades (24)

**Shelving (10):** wall shelf, wide wall shelf, low aisle shelf, high aisle shelf, aisle end, corner shelf, narrow shelf, sloped shelf, spice rack, Rolf's oak shelf.
**Display (12):** basket stack, crate stand, small plinth, window plinth, tall plinth, recipe table, sample stand, till rack, postcard spinner, paper stand, barrel, season cart.
**Cold (8):** old fridge, single fridge, double fridge, open dairy wall, chest freezer, upright freezer, ice bed, chilled counter.
**Counters (6):** Dot's counter with the old till, belt counter, express counter, bakery counter, weighing table, honesty shelf.
**Produce and bakery (4):** produce tiers, pavement stand, oven, cooling rack.
**Storage and work (8):** storage rack, wide storage rack, stock fridge, stock freezer, cardboard cage, deposit crates, desk with the Curlew, tea corner for staff.
**Light (6):** pendant, globe, tube, spot rail, floor lamp, shelf light.
**Signs and order (4):** hanging department sign, blackboard, corner mirror, queue rail.
**Comfort and charm (6):** bench, big plant, wall clock, second radio, poster frame, cat basket.

**Floors (10):** old boards, terrazzo grey, terrazzo coral, checker black and cream, checker mint, cork, blue lino, brick, herringbone oak, harbour mosaic. **Walls (14):** eight paints, tile half height in three colours, tongue and groove, sunburst paper, wave paper. **Shopfronts (8):** as found, tomato, teal, mustard, ink, blush, sky, Calla's special.

**Upgrades (24):** hand truck, big hand truck, box knife, step stool, apron pockets, good shoes, tea flask, tag printer, price rules, sticker gun, wide broom, window squeegee, picture keys, long belt, coin plates, foot pedal, better scanner, quick imprinter, second telephone line (cheaper express), shop bell, stock lamp (shows low shelves at a glance), standing orders, Curlew forecasts, printing press.

## H. The street: ten lamps

| Lamp | Place | What changes outside | What changes in the shop |
|---|---|---|---|
| 1 | The shop | your light in a dark street | |
| 2 | The Kettle (café) | awning, tables, coffee steam | morning crowd, daily order of milk and pastries |
| 3 | Bus stop | shelter, timetable, bus | waves at 09:30 and 16:30, travellers |
| 4 | Post office | flag, letter box, queue on Thursdays | pension day, kiosk line |
| 5 | School | painted fence, bell, chalk on the road | wave at 15:30, eyes at 1.05 m |
| 6 | Boatyard | masts, hammering, sparks | noon rush, fish |
| 7 | The Meridian (cinema) | neon, posters, queue at night | opening until 21:00 |
| 8 | Seaview (guest house) | lit rooms, suitcases, flower boxes | weekend guests, big orders |
| 9 | Ferry terminal | ferry, flags, crowds | imports, visitor peaks |
| 10 | Lighthouse | the beam turns over the town | the ending |

## I. Events (36) and festivals (4)

**Weather (8):** heat wave, rain, storm with power cut, fog, frost, snow, high tide on the pavement, gale that salts the windows.
**Town (12):** a wedding needs 60 buns, a film crew at the harbour, school trip, visiting orchestra, lost child, a birthday nobody mentioned, gas works dig up the street, herring glut, beach day, choir practice in the queue, a poet pays in poems, chess on the bench.
**Shop (8):** fridge gives up, mouse, burst pipe, wrong delivery, late boat, jammed drawer, a gull walks in, somebody left a parcel.
**Market (8):** sugar runs short, coffee jumps, apples nearly free, a craze for paprika, a recall, misprinted flyer, the doctor recommends porridge, everybody bakes.

**Festivals:** Regatta (14), Midsummer Fair (28), Harvest Supper (42), Midwinter Lights (56). Each has its own decoration in shop and street, special demand, a stall or table to run, a piece of music and a scene.

## J. Music (16) and voices (8)

| # | Title | "Performed by" | Kind | Use |
|---|---|---|---|---|
| 1 | Small Change | The Lantern Street Band | title theme, brushed waltz | menu |
| 2 | Low Tide Bossa | Halloran Trio | bossa, nylon guitar, flute | day |
| 3 | Terrazzo | Studio Orchestra Ternsea | library music, vibraphone | day |
| 4 | The Clerk's Shuffle | Edda and the Keepers | organ, rhythm box | day |
| 5 | Orange Lamps | Marisol Quay | soft soul, electric piano | day, late |
| 6 | Bus at 9.30 | The Timetables | funk clavinet | day, busy |
| 7 | Herring in Love | Captain's Quartet | sea waltz, accordion | day, rain |
| 8 | Sixty Buns | The Draining Boards | quick step, clarinet | rush |
| 9 | Before Opening | Dot, upstairs, on an old upright | slow, sparse; heard through the ceiling | morning |
| 10 | Cash Up | double bass and brushes | slow swing | evening |
| 11 | Regatta | Harbour Brass | brass and drums | festivals, spring and summer |
| 12 | Long Table | everybody | round dance; begins with the four bars Nela hums (`cast.md`, thread 3) | Harvest Supper |
| 13 | Snow on the Slipway | celesta and strings | quiet | winter, snow |
| 14 | The Last Lamp | full band | finale, theme returns | ending, credits |
| 15 | Small Change, Dot's way | Dot, upstairs | the title tune as somebody plays it who has known it for forty years | the first morning, then now and then |
| 16 | The Crate on Saturday | Dot, upstairs | light, dry, a little lame | morning, Friday and Saturday |

**Voices (8):** child, light, bright, warm, dry, deep, old high, old low; varied by pitch, speed and breath per person.

## K. Postcards (6 challenges)

1. *Heat Wave:* one old freezer, five days, everybody wants ice. 2. *The Window:* only what stands in the window sells. 3. *Thirty Square Metres:* a festival in the smallest shop. 4. *Nothing but Tins:* the ferry is late for a week. 5. *Friday Forever:* payday every day, one till. 6. *Fog:* two days, a hundred stranded people, no deliveries.
