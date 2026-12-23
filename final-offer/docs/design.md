# Final Offer: design

> **Push the price until the customer heads for the door, then call them back.**

R1 to R20 are the design rules in `research.md`, part 6. The exact order of play and the corner cases are in `rules.md`; exact cards, customers and goods are in `content.md`. Where this file says "we tested", the numbers come from our own text prototypes, bots and blind play sessions (section 2).

---

## 1. The game on one page

You keep a shop in a grand bazaar. It is Monday. On Friday somebody very rich is coming to buy your shop, as they have already bought half the street. Until then: three customers a day, a hand full of tricks, and the landlord, who has pulled up a chair beside your counter. **He wants his rent from every single customer.** Half the rent costs you half a biscuit, less than that a whole one, and there are three on the plate. When it is empty, he takes the shop.

The customer stands on **a long carpet that runs from your counter to the door.** Every time you raise the price, they step back toward the door. Every time you are charming, they come closer. Numbers lie on the carpet: ×1.2 one step from the counter, ×2.5 on the doorstep. A customer who walks picks up the best one they pass, and when they come all the way back to your counter, **the price is multiplied by the number they bring.** So the most profitable customer is the one who has very nearly left. Each number can be brought home once: the next trip needs another plan. When all five are gone, you roll out the good carpet, and every number on it is bigger. But nobody waits on a doorstep: you have one trick to call them back, or they are gone.

When time is up you **shake hands**, and in this bazaar a handshake is a negotiation too: you may keep shaking. Every shake flips a trick from your own pile, and its steps move their feet. The riskier the shake, the more it pays. When the grip breaks, they walk, and you have one shout left: half price for certain, or everything on one card. Is half enough for the landlord?

People you win over **stay**. They sit down on a stool in your shop, and the habit that nearly ruined you now works for you.

Everything is played as a **shadow theatre**: dyed, backlit leather puppets on a lit cloth, drawn and scored in code.

What no close relative has (R20 and the comparison in `research.md`, part 7):

1. **The walk.** One picture is the danger, the multiplier and the joke at once: how far the customer is from the door, and what they carry home from there.
2. **Your customers become your build.** Forty characters are forty opponents and forty lasting items.
3. **The handshake you can keep shaking,** a real custom of livestock markets, as the push-your-luck finish of every sale.
4. **A final buyer you beat by naming a price nobody can pay,** and then have to decide whether to call back.

---

## 2. How we chose the haggle

The brief asks for several rule sets and the best one kept. We built seven as text games, had bots play thousands of haggles with each, and let fresh players (agents who had seen neither rules nor code) play them blind in six rounds, in different orders.

| Rule set | Idea | Verdict |
|---|---|---|
| Mood deck | flip the customer's reactions from a deck | shallow: an expert earned only 2.2 times as much as a careless player |
| Sentence | line up four tricks against a hidden nerve limit | "sorting, not haggling"; tension 2 to 3 out of 10 |
| Carpet in turns | three actions per turn, then the customer moves | tense, but fiddly |
| Carpet, many counters | one trick, one reaction, draw again | funniest and best paced, but too many clocks, and a held "Come back" played itself |
| Carpet, new hand every third trick, one card up the sleeve | a small puzzle each time | "its plans feel like mine", but more reading; 88 points |
| Carpet, hand of four, refilled after every trick | what will I draw? | "flows", better on camera, easier to grasp, but "bad cards stick"; 87 points |
| **Carpet, hand of five, refilled after every trick, one free swallow on each string, a doorstep that throws people out** | the best of the two before | **kept** |

What the blind players told us, and what we changed because of it:

| They said | We changed |
|---|---|
| "Too many clocks." | One clock: a string of worry beads. Every trick flicks a bead; after every third the customer makes the move you were shown. |
| "+25 is noise once the price is 2,000." | Every homecoming multiplies **what your words are worth**, not only the price. The number printed on a card is always exactly what it will add, and after a good homecoming every number in your hand jumps. |
| "The door is no threat. *Go to the doorstep, come home for ×3* was right nearly every time." | Nobody waits on a doorstep: you have one trick to get them off it. And every number can be brought home only once, so the doorstep is one plan of five and not the plan. |
| "One lucky handshake outweighs all the haggling." (838 times the worth, with a starter deck.) | A shake adds to **the price you shook on**; it no longer multiplies the last shake. Later: a flipped trick moves only the feet, and the customer pulls one step back with every shake. The odds are fair, no better: half of all first shakes are now a real question, before it was a third. Explosions come from builds, not from luck. |
| "Zero-risk shakes are clicks", then "safe shakes waste my arm." | Safe shakes run by themselves, fast, like a drum roll, pay 5% each and use nothing up. The game stops only where there is a real question. |
| "*Half price* is a fake choice." | Half price is now certain, the full price is the gamble, and you must choose before the first flip. Losing a customer is always your own greed. |
| "Day one paid for day two. No stakes left.", "Rent is covered by the first customer, then nothing matters." | The landlord sits in the shop and wants a rent from **every single customer**. Falling short costs a biscuit, not the run; paying more earns favours, one for every doubling, so the next step is always in sight. |
| "Short by 144 or by 23,000, it costs the same. So I always shake.", "Half price is no choice, it costs the biscuit anyway." | **Half the rent costs half a biscuit.** One ladder with a rung at every doubling: half the rent, the rent, twice, four times. Half price is exactly one rung down, for certain, so shakes and shouts have something to lose on every rung. |
| "Auntie and the Napper feel the same: both stand still." | Whatever Auntie pockets, she does: the trick on the left of your hand sends her walking. |
| "There is a lot to compute.", "Show *home now* and *after this trick* big, hide the rest." | A trick that would bring them home right now is lit and carries the price they would pay; one that would lose them carries the door. |
| A gust that takes a trick when somebody steps onto the doorstep: "chat would scream", "mostly noise, I could plan less" | Tried, and kept out of the rules. It is the season *A Draught in the Shop*. |
| "One plan fits everyone: up to the door, back home, repeat." | Each number on the carpet can be brought home once. After the ×2.5 comes the question *which one now?*, and it has a different answer for every customer. When all are gone, a better carpet is rolled out. |
| "The first string is always climbing." | Many customers do not start at the counter: Miss Just-Looking is already half out of the door when she comes in. |
| "My first shakes are always free." | With every shake the customer pulls one step back before the trick counts. Bring them close before you take their hand. |
| "I burned four favours to find the exact card." | On the same customer every further favour costs double. |
| "Bad cards stick in my hand." | The first swallow on every string is free. |
| "Handshake odds were wrong." | Odds are computed by actually trying every trick in the pile, never by a formula. |
| "The same three customers in the same order." | You choose who to call in, from two at the door; nobody comes twice in a run. |
| "The fumbles are the content." | The receipt wall has a second row: *The Ones That Got Away*. |

---

## 3. The rules of a haggle

### 3.1 On the table

- **The price.** One number, on a big tag. It starts at what the goods are worth.
- **The rent.** The number the landlord wants from this customer. It hangs on the same tag, and he sits there holding out his hand.
- **The carpet.** Tiles 0 (counter) to 5 (doorstep). On five of them lies a number: ×1.2, ×1.4, ×1.7, ×2, ×2.5. Past the doorstep is the street.
- **The number they carry.** Whatever number they step on or over, they pick up, and they keep the best. It dangles from their hand until they are back at the counter, and the price they would make with it now is always written beside it.
- **The beads.** Usually four strings of three. Every trick flicks one bead. When a string is finished the customer makes their **announced move**, which has been hanging in their thought bubble all along.
- **Your hand:** five tricks. Whatever leaves it is replaced at once from your **pile**.

### 3.2 Playing a trick

Play any trick; it happens at once.

- **PRICE** tricks raise the price and push the customer **back**.
- **CHARM** tricks bring them **closer**.
- **SCHEME** tricks do odd things.

Hovering a trick shows a ghost of the customer on the tile where they would end up and the exact new price. **Quick** tricks take no bead.

Instead of playing a trick you may **swallow** it: it goes away unsaid and you draw another. The first swallow on every string is free, any further one takes a bead.

**Homecoming.** The moment the customer reaches the counter, the price and every coin number you have are multiplied by the number they bring. That number is gone from the carpet. When the last one has been brought home you roll out **the good carpet**: all five are back, and each is 1 higher (×2.2 to ×3.5). Then the one from the window, then the one your grandmother told you never to touch, and so on.

**The doorstep.** Nobody waits on a doorstep. Once they stand there you have **one trick** to get them off it. If the next bead falls and they have not moved, they are gone. (Quick tricks and the free swallow take no bead: time to think of something.)

*Under the hood the price is `coins × multiplier`. The player never sees two numbers; they see that all their words got bigger.*

### 3.3 The end of a haggle

- **Within arm's reach** (tiles 0 to 2) you may take the customer's hand at any time after your first trick. When the last bead is flicked and they are in reach, it happens by itself.
- If the last bead falls while they are **out of reach**, they walk out. Last call.
- If a step takes them **past the doorstep**, they are out. Last call.

**The handshake.** The talking is over, only the feet count. All your tricks are shuffled into one pile. With every shake the customer first pulls one step toward the door; then the top trick is flipped for free, and it does nothing but its steps: back, or closer. If the customer ends up beyond your reach, the grip breaks. (At the counter there is room for a pull and a small step; on tile 2 only a trick that brings them closer will hold.) If it holds, you gain a share **of the price you shook on**, at fair odds: tricks that would have broken it ÷ tricks that would have held, at most 200%. Three in twelve break it: +35%. Six in twelve: +100%. Shakes nobody can lose run by themselves and pay 5% each. A customer who comes home in the middle of it still brings their number, on everything, so shaking hands early, with a good number on its way, is a plan of its own. After any shake you may say **"Sold!"**. When the pile is empty the hands part and the goods are sold.

Because every shake adds the same kind of amount while the pile of money you can lose grows, there is always a right moment to stop, and it is never quite clear. The rent makes it hurt: *2,190 is 310 short. Four in twelve break it.*

**The last call.** They are leaving, the music stops, and you choose once:

- **"HALF PRICE!"** They turn around. Half the money, for certain.
- **"MY FRIEND! COME BACK!"** Flip the top trick. A CHARM trick brings them back at the full price.

Called back through the door they pay ×3, one better than the doorstep: this is the wildest bet in the game, and a legal plan. Called back after a broken grip, they pay the price you first shook on. If the flip misses, half price is no longer on offer, but a favour buys another flip (1, then 2, then 4). If you stop, they are gone. The choice is real because half price is exactly one rung down the landlord's ladder: from twice the rent to the rent costs a favour, from the rent to half of it costs half a biscuit, from there a whole one. Only a shout can do better, or lose it all.

**The landlord.** The rent paid: 1 favour, and 1 more for every doubling above it. Only half the rent: he breaks a biscuit in two and eats one half. Less than that, or no sale: *crunch*, a whole one. All of the money goes into his slipper either way.

### 3.4 Why it works

| Feels like | Because |
|---|---|
| Easy to grasp | one trick, one reaction, one clock, one price. Nothing to count that the game does not already show (R3, R15) |
| Tense | the best price and the worst mistake are the same tile (R1, R2). Every customer has a number to reach and something to lose, from the first to the last. You never know the next trick, but you always know the odds |
| Funny | every rule is a gesture: shouting after somebody, pouring tea to stop them leaving, shaking a hand too long (R14) |
| No one right rhythm | short safe trips, one long trip, sitting at the counter with nine teas, slamming the door on purpose, or a boring haggle and a crazy handshake can all win, and each customer's habit favours a different one (R4, R5) |
| Fair | you are never thrown out without having seen it coming, and a customer is only ever lost by turning down half (R3, R6) |

### 3.5 When a build breaks the game

It is allowed to (R7). We cap **time, never power** (R8):

- chains speed up with every step and can be skipped;
- after 99 steps in a single play the customer gets dizzy, sits down on the carpet and buys at once. This is the in-world ending of every endless loop;
- prices are written in coins up to 999,999, then in **sacks** (a million), **carts** (a thousand sacks), **ships**, **palaces**, **bazaars**, **moons**, and finally **everything**, which is the highest price there is.

---

## 4. The week (a run)

| | Mon | Tue | Wed | Thu | Fri |
|---|---|---|---|---|---|
| Customers | 2 ordinary + Big Name | the same | the same | the same | **The Buyer** |
| Rents (start values, from a first bot on the real engine: a starting deck reaches ×12 to ×32 of what the goods are worth) | 600, 1,000, 1,800 | 3,500, 6,000, 10,000 | 20,000, 33,000, 55,000 | 110,000, 180,000, 300,000 | their purse |
| Light | early lemon | noon turquoise | dusk coral | night blue-green | first light, no colour |
| Evening | first letter, market | letter, market | letter, market | last letter, market | the ending |

**Thirteen haggles**, 12 of about two minutes and one of about six, plus choices and evenings: 32 to 42 minutes (measured from bot action counts and human reading speed; to be checked in every milestone).

**A day.** *Morning:* inflation. Every coin number in the game is stamped over with a bigger one (×2.5 a day), the joke every shopkeeper knows, and the reason cheap tricks never go stale. Today's Big Name and the landlord's three numbers are on a slip of paper on his chair. *Twice:* two people at the door, you call one in; you see habit, goods, rent, soft spot and gift before you choose. After each sale, take one of three tricks, or a favour. *Third customer:* the Big Name, with the highest rent of the day. Their prize is a ribbon, one of three. *Evening:* a letter; a neighbour closes; the landlord takes his chair home. Then the night market with four stands, and one encounter in an alley.

**Every customer is their own hurdle.** Coins never carry over, so no lucky Monday buys a sleepy Thursday, and no lucky first customer buys a sleepy afternoon. What a great sale leaves behind is favours, regulars and a receipt for the wall.

**Biscuits (R6).** Three on the plate, room for four. Half the rent costs half a biscuit; less than that, or no sale, a whole one; an empty plate costs the shop. Half price is always for certain, so a biscuit is nearly always lost by your own choice. More can be bought at the night market (5 favours, then 7, then 9), and your mother bakes. On Friday, the landlord does something he has never done before (section 9). You always leave a run with something: the people you met, your best receipt, and progress on the next unlock.

---

## 5. Favours: one small currency, one luck-fixer (R10)

Coins are for the landlord's slipper and for glory. **Favours** are for you. They are small numbers (0 to about 30) while prices explode, so shops never have to explode with them.

- **You earn them** with every rent you pay: 1, and 1 more for every doubling above it. Also for skipping a trick reward, and from some people. So the next one is always in sight, and in every haggle there is a moment where the rent is paid and the question becomes: go on?
- **You spend them** at the night market (tricks 3 to 6, ribbons 4, forgetting a trick 2, a biscuit 5, a fifth stool 8).
- **A favour deals it again.** Anything the game has dealt you, a favour deals again: your hand, the three tricks on offer, the two people at the door, a missed last call. One rule, everywhere.

On the same customer every further favour costs double (1, 2, 4 …). That makes a favour spent in a haggle a real price: it is tonight's ribbon.

---

## 6. Regulars: the people are the build (R9, R13)

Every customer has a **soft spot**: a small, visible thing to do during the haggle, usually one that costs you money or nerve ("lower the price yourself", "get him to the doorstep once", "say nothing for a whole string"). Touch it, still make the sale, and they pull up a stool.

- **Four stools,** a fifth can be bought. When they are full, someone has to give up their place (they leave you 2 favours and a sentence).
- Their **gift** is their habit turned around: the woman who was always drifting to the door now stands in it and stops people leaving; the man whose wife shouts "Buy it!" now makes everybody's doorstep pay ×1.2, because she shouts it at everybody.
- They sit in view, hop when their gift works, and heckle. In our tests this was the strongest joke in motion and the moment a run began to feel like a build.
- Later customers can be **friends of** your regulars: at most one of the two at the door is drawn because their gift fits your stools. You are told so on their card.

**Memory across runs.** Customers remember the last time, in any run: what you sold them, for how much, how it ended. It changes their first line and one small thing at the start (`content.md`, 2.4). Forty people, four memories each, and a page for each in your guest book.

---

## 7. Tricks, themes, ribbons

**108 tricks:** a base set of 18 and ten themes of nine, plus a signature trick for each shopkeeper. A run uses the base set and **four themes**, hung over the street as shop signs before you begin. Unlocking adds whole themes to choose from and never makes the pool bigger (R11).

| Theme | How it wins | What it wants from the rules |
|---|---|---|
| **Doorstep** | everybody nearly leaves | far tiles, last calls, throwing people out on purpose |
| **Tea House** | nobody can leave, they have tea | glasses hold customers while prices pile up at the counter; then the bill for the tea |
| **Tall Tales** | say something enormous, then dispose of the evidence | doubts poison the handshake or pay for The Truth |
| **The Crowd** | an audience makes everything worth more | many PRICE tricks, one auction |
| **Patter** | ten tricks between two beads | Quick tricks, long strings |
| **Sob Story** | ruin yourself, profitably | price drops as fuel; Mr. Half-Price becomes a gift |
| **Long Silence** | say nothing until they cannot bear it | tricks that grow while held; beads that pass in silence |
| **Throw It In** | short trips home, more junk each time | many homecomings |
| **The Grip** | ordinary haggle, extraordinary handshake | reach, shakes, tricks with a *Flipped* line |
| **The Cousin** | the same trick, forever | copies, repeats, "each one already played" |

Themes overlap on purpose: glasses keep someone at the counter while a crowd grows; a silence repeats the last trick, so make the last trick a good one; copies of "Take It, It's Free!" ruin you several times over.

**Twelve ribbons** tie one lasting change to one trick (Quick, comes back to your hand, happens one more time, cannot break the grip …). There are no "+" versions of tricks: an upgrade changes what you *do* (R5).

**Junk is fuel (R16).** Doubts, plates and lost receipts are cards you can play, burn or cash in.

---

## 8. Customers

**Forty:** 30 ordinary, 8 Big Names, the Buyer, the Cat. Each asks for a new *move*, not a bigger number (R5): the Contrarian walks the wrong way, the Napper leaps when he wakes, the Magician turns 127 into 721, the Ghost leaves through the wall and comes home by it, the Ambassador's interpreter delivers every trick one trick late.

Rules for all of them (R3, R9, R14):

- The next move is always shown, in their own words and as an icon on the bead where it happens. If chance is involved, the odds are shown.
- A habit bends a plan and never cancels it, and every habit is somebody's best friend: Mr. Half-Price feeds a Sob Story, the Critic feeds variety, the Twins double whatever you do well.
- Six moods you can read from across the room, in brow, eye, mouth and lean: *curious, tempted, offended, shocked, leaving, delighted*. Reactions depend on how absurd the price is, so nobody shrugs at two thousand coins for a coffee pot.
- What is funny is what they **do**. No nationality, faith, accent, body or poverty is ever the joke. The bazaar loves its customers.

---

## 9. Friday

From Monday on, a letter is pushed under your door each evening. The Buyer has bought another shop on your street. The letters are short, polite, and say one true thing about how the Buyer haggles, so the last battle can be prepared for four days (R9). They also say something else, for those who read them.

> *"I have bought the shop across from yours. I paid the first price they said. Nobody asked me to stay for tea."*

Every evening, with each shop, **one instrument drops out of the bazaar's music.**

On Friday the street is empty. No door to choose from. The Buyer walks in: the only puppet with **no light coming through it**, a plain black shadow among coloured ones.

The number to beat has hung on the wall since Monday: **the Buyer's purse.** You do not have to sell. You have to name a price that nobody can pay. If the haggle ends in a sale they can pay, the shop is sold.

| Act | They ask | What is new |
|---|---|---|
| **I** | "How much for everything on the shelves?" | At the end of each string they buy the last trick you played: the price goes ×1.3 and the trick is gone for the day. You choose what to lose by playing it last. |
| **II** | "And for them?" They mean your regulars. | At the end of each string one regular is offered a better chair and leaves, unless the Buyer came home on that string. The price goes ×1.5 for each one. |
| **III** | "And the shop?" | Every move they double the price, say "Final offer", and hold out a hand that reaches all the way to the doorstep. You may take it. It is a very great deal of money. |

Each act is three strings; price and position carry over. Then come the hands, as with everybody else: the last handshake of the week can still push the price past the purse, shake by shake, or break. If they walk out and do not come back, they go to the landlord and buy the building.

**The landlord's biscuits.** On Friday he wants no rent. He sits in his box, and he does not read. When the Buyer is out of the door, or the grip breaks, he gets up for the first time in the week, holds out the plate and says: *"Sit. Have a biscuit."* Every biscuit you have saved brings them back once, to tile 3; a half one brings them back too, but only as far as the doorstep. The man who ate your shop bite by bite does not want to be bought either.

**When the price passes the purse** the music is already down to one drum. They open the purse. They look inside. They close it, thank you, get up and walk. Tile by tile, no trick needed, all the way to the door. Your hand is empty except for one trick, the first one you ever had.

**Three endings**

1. **Sold.** You took the hand, or they could pay. You are richer than anyone on the street, and next Monday you are standing outside your own window, asking the price of a lamp.
2. **Closed.** You let them walk. The shop is yours. The street is quiet.
3. **Final Offer.** You play **"Come Back, My Friend!"** Nobody has ever called them back before. They stop on the doorstep. "One tea," you say. "Final offer." They come home from the farthest tile there is, sit down on the last stool, and light comes through the puppet for the first time: it has more colours than anyone. The shops reopen, the instruments return one by one.

After the third ending the Buyer turns up in later runs as a customer who is learning to haggle and is terrible at it. Beyond Friday lies **The Longest Saturday**, the endless mode, where the rent never stops growing.

A run is a **performance**: the audience, the curtain and the puppets explain why the same week can be played again, and seasons are new stagings of it.

---

## 10. What keeps it fresh for 15 hours and more

A finished run is about 37 minutes. Fifteen hours are about 24 runs. In that time a player sees:

| | Number | When |
|---|---|---|
| Themes | 10 (4 at the start) | one new theme in each of the first six runs or so, each for a deed done while playing |
| Shopkeepers | 5 (1 at the start; the easiest to love comes first) | by run 12 |
| Customers | 40, eleven or twelve met per run | the last of them around hour 12 |
| Goods | 28 and the shop | seven a day |
| Ribbons | 12 | 6 at the start, 6 by selling to Big Names |
| Night encounters | 16 | four per run |
| Market seasons (difficulty) | 8 | one step per win (R12) |
| Endings | 3, the Buyer's return, endless mode | from the first win on |
| Guest book, receipt wall, 40 feats | | everywhere |

Combinations do the rest: 210 different sets of four themes, times 5 shopkeepers, times 8 seasons, before a single card is drawn. A **daily performance** gives everybody the same week by date (own records only; there is no server).

---

## 11. Learning by playing

No tutorial screen. The first customer is always Miss Just-Looking with a brass lamp, and the first hand is stacked so that the obvious plays walk her to the doorstep and bring her back. **Hikmet the tea man**, who carries his tray through everybody's shop, says one short line at a time, only when something happens for the first time ("She is walking. Good. The farther they walk, the more they pay to come back."). Eleven such lines in the whole game, each once per player, all repeatable from the guest book.

New ideas arrive one at a time: carpet and homecoming (customer 1), rent and biscuits (1), handshake (1), soft spot (2), last call (whenever it first happens), favours (first offer), ribbons (first Big Name), themes with their own pieces (second day on).

Hover or right-click anything to get one sentence and one picture. One word per thing, everywhere: *back, closer, home, bead, quick, swallow, shake, favour, rent, biscuit* (R15).

---

## 12. Art direction: a lit cloth and coloured leather

**Karagöz**, the shadow theatre of the Ottoman coffee houses and part of Istanbul to this day, was played with puppets cut from camel hide, scraped until light passes through, dyed in transparent colour, pierced with patterns, jointed, and pressed against a white cloth with an oil lamp behind it. No card game looks like that, and it is honest to the place.

- **Everything on the stage is dyed hide.** Shapes cut with a knife, dark ink outline, translucent dye with darker edges, rows of punched holes that let pure light through. Joints are visible. Figures are always in profile with one big eye.
- **They move like puppets.** Hops, swings and wobbles on loose joints, driven by springs, not by smooth tweens. Entrances and exits are done the way the real theatre does them: a big blurred shadow far from the cloth that snaps into a sharp, coloured figure when it is pressed against it. **That focus pull is our signature transition,** used for people, cards and menus.
- **Light is the mood.** The cloth is never beige paper. Each day has its own lamp: lemon white, turquoise, coral, deep blue-green, and on Friday a grey first light with almost no colour. Big chains flare the lamp; the last call lets it gutter.
- **Colour roles.** Madder red for PRICE, turquoise for CHARM, violet for SCHEME, saffron for money, always with a second cue (toothed, scalloped, zigzag edge). Frame and house are dark aubergine.
- **Cards are magic-lantern slides:** a small lit window in an edge-cut leather frame, a different scene for each of the 108 tricks, one bold effect line, no paragraph of rules.
- **The audience** sits in front as dark heads along the lower edge and answers: hats fly, people stand up, someone is asleep.
- **Type.** *Rakkas* (display, prices, names) and *Alegreya Sans* (rules and speech), both under the Open Font License, both with Turkish letters.
- **All of it is code:** figures are described as cut shapes, dyes and holes and turned into textures at start-up. No image files, no emoji, no stock icons.

What to avoid: brown-beige "oriental" kitsch, domes and crescents as decoration, clean vector flatness, rounded rectangles.

---

## 13. Sound: the carpet is an instrument

- **Every tile is a note.** Walking back climbs a tense scale (a hicaz-coloured one), step by step, away from home; a homecoming runs down it to the root and lands on a big drum with the multiplier. You can hear how far away the customer is with your eyes shut.
- **Beads click,** the last bead of a string a little lower. Paper, coins, glass and wood for everything else.
- **The handshake has a drummer.** A darbuka plays along, faster with every shake, and stops dead when the grip breaks. The last call is silence, one held breath, then the flip.
- **Music in layers,** played live by the game from our own instrument samples, so it can follow the haggle: hand drum and plucked lute at the counter, more players the farther the customer walks, a different tune and tempo for each day, for the market at night, for Big Names, for the Buyer. **Eight pieces** in all (R18). Each evening one player leaves the ensemble; at the true ending they all come back.
- **Voices** are mumbled: every character has their own pitch, rhythm and mouth noise, no words.
- Nothing repeats unchanged: every frequent sound has at least four variants and small pitch changes (R18). Separate sliders for music, effects and voices.

---

## 14. Screen and feel

The whole game happens in one theatre. The stage fills the upper two thirds: your counter on the left, the carpet, the door on the right, your regulars on their stools behind it. In the lower left corner the landlord has his own box, with his hand, his slip of paper and the plate. The price tag hangs over the stage from a string and is the biggest thing on screen. Your hand lies along the lower edge in front of the audience; on the right a **receipt** prints one line for each change of price, so there is always an answer to "why?" (Clarity). After a sale it is stamped, torn off and, if it is a record, pinned to the wall.

Feel, in numbers:

- answer to any input within 50 ms (movement and sound); a normal trick is over in 0.5 s and never blocks the next one (R17);
- a homecoming takes 0.9 s, runs tile by tile, collects light, slams the multiplier into the tag;
- long chains start at normal speed and accelerate to 20 steps a second; the lamp, the drum and the audience scale with the size of the jump relative to the price;
- three speeds and "skip" for everything; reduced motion and no-flash options;
- everything works with mouse alone and with keyboard alone (1 to 5 play, Shift + 1 to 5 swallow, H take the hand, Space shake or continue, Enter sold, F spend a favour).

Designed for 1280 × 720 and up, and still readable in a 720-pixel-wide pane.

**The save is sacred (R19):** written after every action, with a backup slot; a run is `seed + list of actions`, so any run can be replayed exactly.

---

## 15. Writing

Short reactions during play (R14). At most 12 words for a trick, 14 for a customer. At least three lines for each trick and 20 for each customer (moods, prices, memory, stool). A line may never repeat within a run while an unused one is left. Plain words, dry tone, everyone keeps their dignity. No memes, no references, no brand names, no jokes about where someone comes from.

---

## 16. Numbers we hold to

| Thing | Count |
|---|---|
| Tricks | 108 in 11 sets + 5 signatures + 3 pieces of junk |
| Customers and gifts | 40 |
| Goods | 28 + the shop |
| Ribbons | 12 |
| Shopkeepers | 5 |
| Night encounters | 16 |
| Seasons | 8 |
| Endings | 3 + endless |
| Spoken lines | 350 for tricks, 900 for customers and others |
| Music | 8 pieces, each at least 4 layers |
| Feats | 40 |

## 17. Balance targets

| Measure | Target |
|---|---|
| A new player's first run | ends on Tuesday or Wednesday, after 12 to 22 minutes |
| Win rate in season 1: careless / average / expert player | under 3% / 20 to 35% / over 70% |
| Win rate in season 8, expert | 25 to 45% |
| Best theme set against worst, expert | less than 2 times the win rate |
| Any single trick or gift | no pick changes the win rate by more than 12 points up or 6 down |
| Rents missed | about 1 in 5 for an average player over a whole run, 1 in 20 for an expert; no single customer above 1 in 3 |
| Rent still open when the hands meet | in 40 to 70% of an average player's haggles |
| Handshake | worth ×1.5 to ×2 on average; the best one in a hundred under ×7 without a build for it |
| Real decisions per handshake | 1.5 to 3 on average |
| Length of a haggle | 60 to 150 seconds |

---

## 18. Technical shape

TypeScript, strict. **PixiJS 8** for drawing (fast 2D, small, filters and meshes when we need them, runs in a browser and in a desktop shell such as Electron or Tauri without changes). Vite builds one self-contained page. Rules live in a pure, deterministic core that knows nothing about pictures: `state + action → new state + list of events`. The view plays events; bots, tests and the text mode use the same core. Details in `architecture.md`.

---

## 19. Decisions along the way

| Date | Decision | Why |
|---|---|---|
| 2026-12-23 | Name stays *Final Offer* | no clash on Steam; gets its second meaning on Friday |
| 2026-12-23 | The customer walks instead of losing "health" | research R1, R20; six prototypes, section 2 |
| 2026-12-23 | Coins and favours are separate | prices must be free to explode without breaking the shop |
| 2026-12-23 | Multipliers raise card numbers as well | blind players: "+25 is noise" |
| 2026-12-23 | The landlord wants a rent from every customer and eats a biscuit when it falls short; favours are what stays | one lucky sale paid for a day, and nothing was at stake afterwards |
| 2026-12-23 | One trick on the doorstep, then they leave | the ×3 was routine, not a gamble |
| 2026-12-23 | Half the rent costs only half a biscuit | "nothing to lose" was true for a fifth of all shakes and nearly all last calls; bots now find a fifth more of them close |
| 2026-12-23 | No draught on the doorstep, except as a season | one blind player loved it, the other could plan less and gained nothing; the rules are full enough |
| 2026-12-23 | Every number on the carpet can be brought home once; then a better carpet | "one plan fits everyone"; both blind players of the last round chose it over the version where the farthest tile always pays |
| 2026-12-23 | Customers start on different tiles | the first string was always the same climb |
| 2026-12-23 | In the handshake only the feet count, and the customer pulls one step with every shake | 14 of 15 shakes at the counter had been free of risk |
| 2026-12-23 | Shakes add to the price you shook on, at fair odds | multiplying made luck bigger than any build; better than fair made the first shake automatic |
| 2026-12-23 | Half price is certain | nobody ever chose it as a second gamble |
| 2026-12-23 | Hand of five, refilled at once, one free swallow per string | keeps the flow of one rule set and the planning of the other |
