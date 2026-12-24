# Small Change: game design

> You are handed the key to a shut corner shop in a harbour town that has gone quiet. You win it back one neighbour at a time, by arranging a shop that people actually *see*.

Companion documents: `content.md` (calendar, cast, catalogue, furniture, events), `style.md` (look, interface, text and sound rules), `architecture.md` (code), `plan.md` (tasks). If two documents disagree, this one wins; fix the other.

## 0. The game on one page

**Genre.** First-person shop management, single player, desktop browser.

**Why the name.** Coins across the counter, and the child who once counted them there (chapter 1). A town that changes a little every day. And above all the way the game is played: *change one small thing, watch what people do, read the effect in the evening, try the next.* Small games of the same name exist (`names.md`); where ours has to be told apart it is called *Small Change: A Shop on Lantern Street*.

**Pillars.** Every feature must serve at least one; anything that fights one is cut.

1. **Hands first.** Every chore is a small pleasure with weight, movement and sound.
2. **The shop is a machine for looking.** Where things stand decides what sells.
3. **People, not wallets.** Customers have names, habits, memory and opinions.
4. **The street is the score.** Progress is visible through the shop window, lamp by lamp.

**The loop.** Morning: unpack, stock, rearrange, open. Day: serve, refill, watch, greet, fix. Evening: read the day sheet, order, plan one change, sleep.

**Scope contract.** These numbers are promises. They may grow, never shrink.

| | |
|---|---|
| Products | **180** in 13 departments and 50 product groups, sold in 40 supplier lines, 28 invented brands, 26 package shapes; plus 12 own-label products designed by the player |
| People | **48** named regulars in 30 households, **12** kinds of passer-by, 14 of the regulars can be hired |
| New content | A headline on **every one of 56 days**; **12 to 14 hours** to the last unlock for an average player; never more than 25 minutes without something new |
| Street | **10** lamps, each reopening a place and changing how the shop works |
| Shop | from 48 m² of shop floor to about 360 m² of shop and storage in **10** expansions; **64** pieces of furniture, 10 floors, 14 wall finishes, 8 shopfronts |
| Discoveries | **60** pairings, 10 clashes, 12 recipes, 30 pins |
| Events | **36** events and 4 festivals, 8 weekly moves by the rival, 8 story chapters |
| Work upgrades | **24** |
| Sound | **16** pieces of music (about 32 minutes), at least **170** sound effects, 8 voices |
| After the year | open-ended play and 6 "postcard" challenges |

## 1. Setting and story

**Ternsea** is an invented harbour town in an invented country, in a long 1970s that never quite ended: enamel signs, terrazzo, orange lamps, chunky machines, a radio on the shelf, sea light in everything. The currency is the **florin** (ƒ) with 100 cents; every price is a multiple of 5 cents.

A year ago **Bulkhead**, a windowless hypermarket on the ring road, opened with the slogan *EVERYTHING. CHEAPER. BYE.* and a mascot called Captain Bulk, a riveted porthole with a smile. Lantern Street, the old shopping street down to the harbour, went dark: ten street lamps, one of them still lit, the one outside Dot's shop.

**Dot** (Dorothea Quill) ran it for 41 years. You are no relation: you are the child who stood on a crate behind her counter on Saturdays and counted the small change into people's hands. Now you are grown up, and she has moved upstairs "for her knees" and hands you the key. She teaches by sticking short handwritten notes on things and by banging on the ceiling with a broom. She never explains twice. The older regulars still remember how well you counted.

**The arc** is one year of four seasons with 14 days each. Lamps come back on as people start to trust the shop. Bulkhead notices: first flyers, then a free shuttle bus, a buy-out offer, a price war. Its regional director, **Cordelia Vane**, starts as the face of the enemy, comes in once for tea, and comes back for the tea. On Midwinter night the last lamp to be relit is the lighthouse. Then Vane puts her badge on the counter and asks whether you need a manager. She is the last unlock.

**Tone.** Warm, dry, observant. Jokes come from people, never from pop culture. Nobody is only a victim or only a villain. No violence, no alcohol or tobacco, nothing cruel.

## 2. Big idea one: small changes

**Shoppers have eyes.** Each shopper walks a real route through the shop and sees only what a person in that place could see. What they do not notice does not exist for them. This is simulated, not faked, and it is the heart of the game.

### 2.1 What a shopper notices

Every half second each shopper looks. For every shelf slot within 4.5 m and 60° to either side of where they face, with a free line of sight, *attention* is the product of:

| Factor | Rule of thumb for the player | Range |
|---|---|---|
| Height | Eye level is best. Top and bottom shelves are poor. **Children see the bottom shelf best** | 0.35 to 1.0 |
| Facings | More packages side by side are easier to see | 0.5 to 1.6 |
| Distance and angle | Near and straight ahead beats far and sideways | 0.25 to 1.0 |
| Light | Dark corners are ignored; a lamp over a shelf draws eyes | 0.4 to 1.25 |
| Order | Gaps and half-empty rows look sad | 0.3 to 1.0 |
| Display | Aisle ends, till racks, window, recipe table, signs | 1.0 to 2.0 |
| Doorway | In the first 2 m behind the door people see almost nothing | 0.15 |
| Appetite | Personal taste, season, weather, and what is already in the basket | 0.2 to 3.0 |

Attention adds up until the shopper *notices* the slot. Noticing is visible: the head turns, the step slows, sometimes a soft "hm". Then they consider: price, budget, taste. Then they reach, or walk on.

Tall furniture blocks sight. Low furniture opens it. Narrow aisles hold more goods but people squeeze past each other, prams and wheelchairs cannot pass, and patience drains.

### 2.2 The tools for looking

- **Dot's opera glasses** (hold V, from day 2). The colours of the shop fade; every shopper's gaze becomes a visible line, shelf edges glow by how much they were looked at today, the floor shows where people walked. Pointing at a product shows *seen by, picked up by, bought by*.
- **Borrowed eyes.** Through the glasses, click a shopper to see the shop from behind their eyes for a few seconds, with everything they notice lighting up. Crouching shows the child's view at any time.
- **Quick rearranging.** Any slot can be swept into a tray and poured elsewhere in about two seconds, and full shelves can be moved with their goods on them. Experiments must be cheap.
- **Build preview.** While placing furniture, the game draws which shelves will be seen from the door and from the main paths.

### 2.3 The effect, every evening

The day sheet has a section called **Small Changes**. It lists up to three things the player changed (moved, priced, lit, paired) with yesterday and today side by side:

```
Tea            to eye level        looks  3 > 19     sold 1 > 6
Biscuits       next to the tea     looks  5 > 14     sold 2 > 7     PAIR FOUND
Plum jam       1.20 > 1.35         sold   6 > 5      profit +0.40
```

It also names the *most looked at but never bought* product and the *darkest corner of the shop*. That is the hook for tomorrow.

### 2.4 Pairings, clashes, recipes

- **60 pairings.** Two product groups in sight of each other lift each other when a shopper has or wants one of them. Pairings are not listed; they are discovered by trying. A discovery gets a jingle, a stamp and an illustrated entry in the notebook.
- **10 clashes.** Soap beside cheese, fish beside flowers. Shoppers wrinkle their noses.
- **12 recipes** learned from regulars. A recipe table that shows all ingredients sells whole meals.

### 2.5 How much it matters

In simulation, a thoughtful layout must earn between **1.6 and 2.2 times** the takings of a careless one with the same stock and prices. If balancing breaks that range, balancing is wrong.

## 3. Big idea two: the regulars

**48 people live in the town and shop here, or do not.** They are generated by hand, not by dice: name, face, walk, voice, household, habits, budget, one joy, one grudge, one story.

- **Pantries.** Each of the 30 households uses up real goods day by day. When something runs low it goes on somebody's list. They choose between you and Bulkhead by habit, trust, price and whether you had it last time.
- **Memory.** Regulars know where things stand and walk straight there. Move the bread and they look for it, once, and say so. They remember being served well, waiting too long, and an empty shelf.
- **The loyalty card.** Good visits earn stamps, five at most. The card hangs on the corkboard in the back room and fills with what you found out about its owner by watching, greeting and serving: *buys eggs on Fridays; hates queues; looks for something, does not say what.*
- **Stories.** Each regular has a story in three beats, at one, three and five stamps, told in a few lines at the till, on the pavement or by letter. They touch each other: the cinema opens because two people talk again.
- **Favours.** At five stamps, and sometimes earlier, a regular changes the game: 14 become staff, 9 reopen a place on the street, 13 bring goods or a supplier, 12 give a tool, a decoration or a perk. So *who do I care for next* is a real strategic question.
- **The slate.** From week two trusted people may ask to pay on Friday. Most do. It builds trust and it is real risk.
- **The whip-round.** If the shop is about to go under, people who love it put money in a hat, once. How much depends on you.

**Standing** is simply the number of stamps on all cards. There are no experience points. Standing lights the lamps.

## 4. A day, a week, a year

### 4.1 The day

| Phase | Time | What happens |
|---|---|---|
| Morning | Untimed | Newspaper on the mat, delivery on the pavement, stock, rearrange, clean. Flip the sign to open |
| Open | 08:00 to 19:00, 40 seconds per hour, so 7 min 20 s | Customers in waves. The menu pauses, everything else runs |
| Evening | Untimed | Last customers finish, the till prints the day sheet, order for tomorrow, build, plan, go up to bed (saves) |

A full day is 10 to 13 minutes. The cinema later extends opening to 21:00 as a choice.

### 4.2 The week

| Mon | Tue | Wed | Thu | Fri | Sat | Sun |
|---|---|---|---|---|---|---|
| Bulkhead flyer, supplier price list | quiet | market boat: fish, produce, visitors | pension day: elders | payday: big baskets, slate settled | families and tourists | open 09:00 to 13:00, week sheet, **rent**, time to build |

### 4.3 The year

56 days: spring, summer, autumn, winter. Seasons change light, weather, the street, clothes, demand and stock. Every season ends with a festival on its last Sunday. Weather is announced on the radio the day before and always matters: heat (drinks, ice cream, milk spoils), rain (mud, soup, people shelter in the shop), storm (candles, tins, power cuts), fog (stranded travellers), snow (soup, salt, deliveries).

After Midwinter the game goes on with a new year (section 17).

## 5. Daily work

**Ordering.** From the store computer or the clipboard. Whatever is ordered before going to bed stands on the pavement next morning; Cousin Bram's van brings a forgotten carton within the hour for a fee. The order page always shows shelf stock, stockroom stock, yesterday's sales and what tomorrow's weather and calendar will do, so nobody needs an outside notepad. A typical day-seven order takes under a minute. Later: repeat last order, order to level, then standing orders that run by themselves.

**Unpacking.** Cartons arrive stacked on the pavement, printed with product name and picture, sized by content, with weight you can feel in how they move. Carry one, or several on the hand truck. Cartons left in the rain go soft after three hours; gulls open crisps.

**Stocking.** Look at a shelf slot with an open carton and hold the button: goods pour out and set themselves in rows at up to 12 a second, each with a small tick rising in pitch, and a soft thump when the row is full. Any slot takes any product that fits its storage type. Slot, product and space are shown before you commit. An empty carton is stamped flat in a third of a second and tucked under your arm, up to eight, until you pass the cardboard cage.

**Facing up.** Customers take from the front and leave gaps. With empty hands, hold the button and sweep along a shelf: everything slides forward. It is quick, sounds good, and measurably raises attention.

**Pricing.** Point at a tag and turn the wheel: five cents per click, tag face changes between *bargain, fair, dear*. Department rules (for example "fair plus 10 %, round to .95") price new goods automatically. Prices only need attention when something happened: a flyer, a supplier change, a shortage.

**Fresh goods.** Dairy, produce, bakery, deli and flowers age by batch. One day before the end the sticker gun marks them down to half; bargain hunters come for the stickers. After that they are waste.

**Cleaning.** Wet weather brings footprints that also show where people really walk. Spills happen where shelves are stacked too high and aisles are too narrow. Broom, mop and cloth work in strokes, dirt visibly goes. Salt dulls the windows after a storm, and dull windows bring in fewer people. Cleaning is never a nagging meter: it shows, people comment, they slow down, and somebody can be hired for it.

**Opening and closing.** The sign on the door is flipped by hand. In the evening the till prints the day sheet line by line, the lamps outside are on, and Dot has one remark.

## 6. Checkout

The checkout must still feel good on the hundredth customer, so it is built as a small rhythm game that nobody has to notice.

1. **Step behind the counter** (E). The camera settles, hands ready, the queue in view.
2. **Scan.** Goods lie on the short belt. Click one, or hold and sweep across several: the hand takes each, passes it over the amber scanner, it lands in the bag. Each beep is a note in the key of the song on the radio, climbing with the streak. Loose goods go on the scale; the needle swings; press the picture key.
3. **Cash.** The customer puts notes and coins on the tray. The drawer opens with a bell. Click coins to build the change (or keys 1 to 0), right-click to take one back; the sum is always shown. Space hands it over. *Neat change* (fewest pieces) earns a nod and sometimes a tip.
4. **Card.** Period style: lay the card in the imprinter, pull the lever across and back, *ka-chunk*, the customer signs, tear off the slip. One gesture, two seconds.
5. **Goodbye.** A word from the customer, and if the visit went well a stamp comes down on their card.

**Mistakes are human.** Too little change: they say so. Too much: honest people return it, others smile and leave.

**What keeps it fresh:** a different person every time with something to say, songs that change the beeps, small oddities (a child paying in 5-cent coins, somebody who forgot the butter, a torn label), upgrades that change the rhythm (longer belt, picture keys, coin plates, foot pedal), and the freedom to hand it to somebody else. A cashier frees the player for the floor, where the interesting work is.

**Numbers.** 8 to 12 seconds for a practised player and seven items. Patience at the till: 25 to 90 seconds by person. When it runs out they put the basket down and go; the goods must be put back.

**Honesty shelf.** Once the street trusts you, people with five stamps may use an open cash box by the door for up to three items. It is our self-checkout, and it is about trust, not machines.

## 7. Customers

**Kinds.** 48 regulars and 12 kinds of passer-by: commuter, dock hand, school child, pensioner, parent with pram, tourist, angler, bargain hunter, gourmet, backpacker, office clerk, and the magpie, who steals.

**Every visit** has a list (from a pantry or a kind), a budget, a part of it for impulses, patience, eye height, tastes, and knowledge of the shop. They come in, need two metres to arrive, go straight to what they know or follow signs and shelves for what they do not, notice things on the way, reach, queue, pay and leave with a bag you can see in the street.

**They react where you can see it.** Posture, face, pace, and a short spoken remark on a paper slip: "Where has the tea gone?" "Forty for jam?" "Ooh." At most three slips at once. Remarks are information, not decoration.

| Situation | Reaction |
|---|---|
| Cannot find it | Looks around, asks if somebody is near, otherwise leaves without it and remembers |
| Shelf empty | Takes a substitute from the same group, or not, and remembers |
| Too dear | Puts it back, takes the cheaper one, tells others if it happens often |
| Queue too long | Shifts weight, sighs, looks at the clock, puts the basket down |
| Dark, dirty, smelly | Walks round it, stays shorter |
| Something good | Slows down, smiles, buys more, brings a friend |

**The street brings people in.** Pedestrians pass the shop and look through the window with the same eyes. What stands there, how it is lit, the smell of bread, crates of fruit on the pavement, the radio, rain and the state of the glass decide who comes in, and who they are.

**Magpies** look for blind spots: places no one behind the counter, no staff and no mirror can see. Meet their eye and they put it back. The cure is layout, not violence. One of them is a hungry boy called Teo, and what the player does with him matters.

## 8. Products

180 products in 13 departments. Each has a name, brand, group, quality tier (basic, standard, fine), size, carton size, cost, fair price, storage type, shelf life if fresh, and a package a player can read from two metres. The list is in `content.md`.

Every department brings **its own way of working**, never only more of the same:

| Department | Products | New idea it brings |
|---|---|---|
| Groceries | 34 | stocking, pricing, eye level |
| Dairy | 16 | expiry, fridge, the sticker gun |
| Sweets and snacks | 20 | children's eyes, till rack |
| Produce | 16 | loose goods on the scale, freshness you can see, pavement stand, water spray |
| Drinks | 14 | deposit bottles come back in crates |
| Frozen | 12 | chest freezers, power, thaw |
| Kiosk | 8 | morning papers that foretell events, returns, postcards |
| Bakery | 10 | baking in batches, scent that pulls people through the shop |
| Household | 16 | bulky goods, clashes |
| Deli and fish | 10 | counter service, slicing, today's catch |
| Health and beauty | 8 | theft against access: open shelf or locked cabinet |
| Flowers and seasonal | 10 | gifts, watering, goods that must go before the date |
| Imports | 6 | rare arrivals by ferry, high margins |

**Own label (Lantern Street).** Late in the game a printing press arrives. The player designs the label (shape, pattern, picture, colours, type, name) for up to 12 basics, sees it on the shelf at once, and earns the margin a brand would take, as long as people trust the shop.

## 9. Economy and risk

**Money in:** sales, standing orders from the café, the guest house and the boatyard, tips, deposits, cardboard.
**Money out:** goods, weekly rent by floor area, daily electricity by appliance and lamp, wages, waste, theft, breakage, loan rates, investments.

**Prices.** Every product has a *fair price*, the one people expect. Willingness to buy falls smoothly around it, faster for impulses than for needs, faster for thrifty people. What people see builds a price image per department that they carry home and repeat. There is no single best mark-up: cheap staples pull people in, fine goods and pairings make the money, and the flyer moves the line every week.

**The rival.** Every Monday Bulkhead advertises five products at a price you cannot beat. Match it, ignore it, or move those five out of sight and put something better in it. Its weekly moves escalate (`content.md`). The share of the town's shopping that you hold is drawn by hand on the corkboard.

**Loans** from the Harbour Savings Bank: ƒ500, ƒ1,500, ƒ5,000, repaid weekly. Mr Thorne, the clerk, is a regular; better terms are a favour.

**Going broke is possible and never sudden.**
1. If the forecast shows that Sunday's rent cannot be paid, the ledger and Dot say so by Thursday.
2. Missed rent: a letter, one week of grace, and three ways out laid on the table (sell furniture or stock, loan, smaller order).
3. Second miss in a row: the whip-round, once per game, if at least eight people have three stamps.
4. Otherwise Vane buys the shop. The game ends with a quiet scene, and offers the start of the week again.

**Targets for balance** (simulated players, normal difficulty):

| Day | Customers per day | Takings per day |
|---|---|---|
| 1 | 10 | ƒ40 |
| 7 | 22 | ƒ110 |
| 14 | 38 | ƒ230 |
| 28 | 75 | ƒ620 |
| 42 | 115 | ƒ1,100 |
| 56 | 150 | ƒ1,700 |

At any moment the average player has two or three worthwhile things in reach within the next two days. Nobody needs to wait for money with nothing to do.

## 10. Building

- **Build mode** (B) works in first person with a ghost on a half-metre grid, and as a **plan** from above for moving everything at once. Furniture keeps its goods when moved. Sell for 60 %. No penalty for trying.
- **64 pieces:** shelves for walls and aisles, low and high, ends and corners, baskets, crates, fridges, freezers, oven, counters, tills, window plinths, recipe table, storage racks, lamps, department signs, mirrors, clock, radio, plants, bench, awnings and more. Each does something: lamps light, signs guide, a bench lets elders rest and stay, plants and posters raise charm, which buys patience.
- **Surfaces:** 10 floors, 14 walls, 8 shopfront sets, and colour choices for furniture from the shop's palette.
- **Expansion** in 10 steps through the neighbouring houses, the yard and the loading bay. The player swings the hammer: three blows and the wall comes down in a cloud of dust, and evening light falls into a room that was shut for a year.
- **Light is real.** Sun moves through the windows across the day; lamps have reach; corners are dark. It is beautiful and it is a rule (section 2.1).

## 11. Staff

**14 people, all of them regulars first,** so hiring means knowing somebody. Six roles: cashier, stocker, cleaner, counter hand, runner, manager. Each person has two strengths, one quirk, a wage, days off and a way of working that can be seen: Nela carries two cartons and hums, Mr Fenwick never gives wrong change and never hurries.

- Work is physical and visible. Stockers fetch real cartons from real racks and kneel for the low shelf. Cleaners follow the dirt. Nobody works by magic.
- On the plan the player paints **zones** and sets priorities in plain words: "Keep dairy full first." "Till two opens when three people wait." Shelves keep their product even when empty.
- Skill grows with days worked. People get tired, chat, take tea. Praise (E) helps, once a day.
- The rival may try to hire them away. They tell you first if they like it here.
- Helpers arrive when the pain is real: Pip on Saturdays in week one, a cashier around day 18, a stocker soon after. By the end the player can run the whole shop through a manager for a day, and will want to go back on the floor.

## 12. Progression

**Four strands, always two or three goals in reach:**

1. **Standing** (stamps on cards) lights lamps: 5, 14, 26, 42, 60, 82, 106, 132, 160 stamps for lamps 2 to 10.
2. **Money** buys supplier lines, furniture, expansions, upgrades.
3. **Favours** open departments, staff, tools and places.
4. **Curiosity:** pairings, recipes, stories, pins.

**Lamps.** Every relit lamp reopens a place in Lantern Street, with a short ceremony at dusk, and changes the shop's life: café (morning crowd, standing order), bus stop (two waves of travellers a day), post office (pension day, kiosk), school (half past three), boatyard (noon rush, fish), cinema (late opening), guest house (weekend visitors, big orders), ferry (imports, crowds), lighthouse (the finale).

**Chapters.** Eight weeks, eight chapters, each with three goals and one scene: *Dust sheets, Eye level, Things that go off, The bus, School's out, The offer, Price war, The last lamp.*

**The calendar** (`content.md`) promises one headline per day for 56 days: a person, a department, a tool, an event, a move by the rival, a lamp. A scheduler keeps that promise for slow and fast players alike: headlines have an earliest day and conditions, never more than one big one per morning, never none while any are left. The finale needs the ninth lamp; if a player is late, Midwinter comes again next year and the town says so kindly.

**Thirty pins,** enamel, on the apron: for feats and oddities, not for grind.

## 13. First-time players

They learn by doing, in the order in which it hurts. No pop-ups, no text walls, no arrows across the screen.

- **Dot's notes** are stuck on the thing they are about, at most 12 words, one at a time, gone when done. About 24 in three days.
- The key to press appears next to the crosshair only when it would do something.
- **Day 1, "Dust sheets", about nine minutes.** Key in the lock, light switch, lamps flicker on over dust sheets. Pull three sheets. Pour a carton of tins. Turn the wheel on a price tag. Flip the sign. The first customer looks in: "Open? Really?" Ten people come before 16:00, the second as soon as the first has gone; the first pays exactly, the second needs change. Then the first day sheet, the first order, bed.
- **Day 2, "Eye level".** Somebody walks past the tea on the bottom shelf. Dot, upstairs, bang bang: a note and her opera glasses. Look through them, see nobody look down there, move the tea up. The next customer: "Oh! Tea." The big idea is learned in one minute, without a word of explanation.
- Days 3 to 7 add one thing a day: fridge, loyalty cards, payday and the card machine, a helper, rent and building.
- Everything can be done wrong safely in the first week. Rent in week one is a friendly sum.

**Bars:** first sale within five minutes of pressing New Game, the opera glasses within twenty.

## 14. Interface and controls

**One language: ink on paper.** Slips, tags, tickets, receipts and a store computer with a paper-white screen. Solid colours, real type, thin rules. Details in `style.md`.

- **In the world:** price tags, tag faces, carton prints, the clock on the wall, the sign, people's remarks. If the shop can show it, the interface does not.
- **HUD:** clock and day, money, the current note or goal, prompt at the crosshair, what you carry. It fades when nothing changes.
- **Clipboard** (Tab): today's goals, stock warnings, quick order, notes. One hand, walking allowed.
- **Store computer, "the Curlew",** in the back room: *Orders, Prices, Money, People, Town, Notebook, Plan, Staff.* Everything within two clicks.
- **Corkboard:** loyalty cards, town map with lamps, share of the town, letters.
- **Day sheet and week sheet,** printed.
- **Menus:** title, shops (save slots), settings, photo mode, credits, all drawn, none default.

| Input | Action |
|---|---|
| Mouse / WASD / Shift | look, walk, hurry |
| Left button | the obvious thing: take, pour, scan, press, sweep; hold to repeat |
| Right button | the opposite: take back, put down, cancel |
| Wheel | price at a tag, turn furniture, zoom the glasses |
| E | use, talk, step to till or computer |
| Q | put down; hold to throw |
| V | opera glasses |
| C | crouch, child's view |
| Tab / B / P / Esc | clipboard, build, photo, menu |
| 1 to 4 | broom, mop, cloth, sticker gun |

Everything can be rebound. **Without pointer lock** the cursor stays visible and is the aim: the view turns when it nears the edge of the screen, or by dragging with the right button. The game chooses this by itself when the browser refuses the lock.

## 15. Art direction in short

**Handsome, chunky, sunlit modernism.** The world looks as if a 1970s packaging designer had built it by hand: simple rounded volumes with generous bevels, enamel, terrazzo, painted wood, one palette for everything, packages with bold flat illustrations and real typography, warm low sun and soft bounced light. People are stylised, with big readable shapes, distinct silhouettes, real clothes and real animation. Three treatments of this world are built on the first slice and compared; the best one becomes the rule for every asset. Details, palette and budgets in `style.md`.

## 16. Sound and music in short

The radio on the counter plays Ternsea FM: bossa, soft funk, library music and organ, all our own, in the room, through a small speaker. In the morning, before the sign is turned, it is silent, and one hears Dot play an old upright upstairs, through the ceiling. Every action has a sound with variations. The checkout plays in the key of the song. Voices are short, warm nonsense syllables with a voice for each person. Sea, gulls, rain on glass, fridges, the bell on the door. Silence is used on purpose, for the first minute and for snow. Details in `style.md`.

## 17. Saves, settings, difficulty, afterwards

- **Saves:** five shops, saved every evening, every open hour and on leaving, with three rolling backups each, in the browser. A save made in any published build opens in every later one. Export and import as text or file. Private copy in the artifact's own storage where the page may use it, so another computer can continue.
- **Difficulty:** *Easygoing* (longer days, patient people, mild rent), *Shopkeeper* (normal), *Cut-throat*. Can be changed at any time.
- **Options:** text size, key bindings, mouse speed, field of view, head movement off, less motion, toggles instead of holds, colour-safe overlays, sound captions, separate volumes, day length, graphics quality with automatic resolution.
- **A second year** and more: the seasons return, a small chain tries its luck, remaining stories, pins, and a rolling list of town projects.
- **Six postcards:** short challenges with odd starting points (heat wave with one old freezer; only the window sells; 30 m² and a festival), three medals each.

## 18. What we leave out

Driving, combat, gambling, real brands, multiplayer, micro-payments, energy timers, generated text at run time, and anything that is only there to take time.
