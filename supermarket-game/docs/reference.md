# Reference study: Supermarket Simulator (Nokta Games)

What the reference game does, why people love it, why they leave, and what we take from it.
We take lessons only: no names, logos, text, art or brands of the reference or of real companies appear in our game.

**Evidence base (December 2026):** the store page and its data, all published patch notes, nine community guides, 12 official screenshots at 1920×1080 (studied one by one, kept out of the repo), the trailer, and 620 Steam reviews (400 negative, 220 positive; most helpful and most recent). Percentages below are keyword counts over the reviews longer than 40 characters, so read them as "how often it comes up", not as a poll.

## 1. Facts

| | |
|---|---|
| Release | Early access 20 Feb 2024 (one developer, about four months of work), 1.0 on 19 June 2025, co-op in October 2025, seven paid add-ons in March 2026 |
| Reception | About 80,500 recommendations, "Very Positive"; it started a genre |
| Price | 19.99 USD |
| Content | 186 products (294 with add-ons), 29 licences, 23 shop sections, 15 storage sections |

The most useful single number: **people who leave a negative review have played a median of 23 to 36 hours.** They were not bored by the idea. The game stopped giving them something new.

## 2. The core loop

### Minute by minute

1. **Order** on the shop computer. Boxes land on the pavement at once.
2. **Unpack:** carry one box at a time, open it, look at a shelf, hold the button; items leave the box one by one and snap into neat rows with a small sound each.
3. **Price:** click the shelf tag, type a price.
4. **Serve:** customers drop items on the belt, you click each one (beep), then take cash and count out change, or type the sum into a card terminal.
5. **Repair:** something ran out, somebody made a mess, a queue is forming. Choose what to neglect.

Steps 2 and 5 compete with step 4 for the same pair of hands. That is the whole early game, and it is why it works.

### Day by day

- Preparation is untimed: the clock runs only after the player opens the shop.
- A day runs from 08:00 to 21:00 in about seven real minutes, about 32 seconds per hour.
- At closing the last customers finish, then a summary of the day appears, then bills are due, then the next day begins.
- Between days: buy a licence (new products), a section (more floor), a fridge, or hire someone.

### Week by week

More products mean more customers and more sales, which pay for more products. Cashiers, restockers, janitors and guards gradually take over the chores. After that the player mostly orders, prices, and opens boxes.

## 3. Why it is hard to put down

What positive reviews describe, in order of how often it comes up:

1. **Calm, clear, finishable chores.** Every action has an obvious end state: an empty shelf becomes a full one. 29 % of positive reviews use words like relaxing, addictive, satisfying.
2. **"One more day".** A day is short, ends on a result, and the next purchase is always almost affordable.
3. **Order out of mess.** Straight rows of matching packages are a visual reward the player made by hand.
4. **The checkout rhythm.** Beep, beep, drawer, coins. Small sums, solved quickly, dozens of times.
5. **Visible growth.** The tiny room becomes a real shop, and the player remembers each step.
6. **The first helper.** Hiring the first cashier or restocker is the best-remembered moment in the game, because it answers a pain the player knows well.
7. **Frantic juggling in the first hours,** before staff remove it.

## 4. Pacing of money and unlocks

| Item | Value in the reference | What it does to the player |
|---|---|---|
| Start | About 500, six products, a room of roughly 16 m² | Everything is visible and understandable at once |
| Licences | 29, at store levels 0, 3, 6, 9, 12, 13, 16, 25, 30, 42, 56, 63, 70, 81, 90 | Dense at first, then gaps of up to 14 levels |
| Shop sections | 23, from 350 (level 4) to 160,000 (level 99), total about 1.18 million | Growth, then a wall |
| Storage | 15 sections, 800 to 25,000, total about 107,000 | |
| First cashier | Level 10, 200 checkouts, 100 to hire, 80 per day | A goal with a human face |
| Bills | Daily rent and electricity; fridges cost several times a shelf's income per day | Real early pressure |
| Loans | 750, 2,000, 5,000 | Safety net |
| Experience | Every action gives points | Constant small progress |

Early unlocks come every 15 to 30 minutes and feel great. From about hour ten the gaps grow, each unlock adds more work instead of a new kind of play, and income stops growing although costs do. That is where the 23-to-36-hour reviews come from.

**Systems that turn out to be solved or fake,** which players discover and then stop caring about:

- The best price is always market price plus 7 to 15 %. Nothing else matters, yet prices change every day and must be retyped.
- Where products stand makes no difference to sales.
- Shop size barely changes the number of customers.
- Customers cannot leave a queue, and waiting has no consequence.
- Dirt matters only when a meter is nearly full.

## 5. How it looks, sounds and controls

**Look.** Generic realistic asset-store props under flat ambient light with a grey-green grade. Characters are uncanny and visibly recycled. Packaging is parody brands with photographic labels, which *do* read well at shelf distance and give the shelves their colour. Rows of tightly packed, perfectly aligned products carry the image. Interface: dark rounded translucent navy panels, chunky white type, key hints at the side, bright green outlines, yellow shelf tags with count, icon and price; the computer has blue desktop windows. The later shops look large and empty: white floors, grey ceilings.

**Sound.** The weakest part. A short looping ambience, one beep, one box sound; customers and player have no footsteps for much of its life; music was added late. Reviews call the atmosphere lifeless or "liminal".

**Controls.** First person. Left mouse places and scans, right mouse takes back, G drops, R throws, C closes a box, E uses, Tab opens a tool wheel, T orders, Shift sprints, Esc goes back. Good: one hand on the mouse can do nearly everything, and holding the button repeats the action. Bad: small text, misclicks that change a shelf's product, no key binding until mid-2026, motion sickness at the checkout.

## 6. What players complain about, and what we do instead

Share of negative reviews that mention it (most helpful / most recent).

| Complaint | Share | Our answer |
|---|---|---|
| Updates break things, lost saves, bugs, stuck staff | 31 % / 32 % | Deterministic simulation tested by bots over many weeks of play; versioned saves with migrations, several slots, rolling backups, export |
| Repetitive, grindy, nothing new | 18 % / 28 % | A new *kind* of decision at least every 25 minutes, and a finite arc with an ending; departments bring their own mechanic instead of more of the same |
| Unlock gaps, slow progression | 21 % / 23 % | Unlocks tied to people and goals as well as money, with two or three in reach at any time; no gap longer than one evening |
| Paid add-ons, greed | 32 % / 23 % | None. Everything is in the game |
| Restocking burden: one box and one empty carton at a time | 18 % / 14 % | Pour-stocking with a steady rhythm, a hand truck, cartons that flatten into a bundle, shelf stock visible while ordering, standing orders later |
| Staff slow, stuck, identical | 17 % / 14 % | Staff are townspeople the player already knows, with strengths, habits and visible work; zones and priorities are set on the plan |
| Checkout becomes annoying | 25 % / 18 % | Sweep-scanning with musical feedback, one-key change, upgrades that change the rhythm, and tips for a smooth service; it can be delegated |
| AI promotional art, asset-flip look | 20 % / 10 % | One art direction, every package drawn by our own label system, no borrowed style |
| Lifeless customers and atmosphere | 6 % / 5 % | Named neighbours with routines, memory and stories; a street that comes back to life outside the window |
| No goal at the end, no challenge | 6 % / 3 % | A rival with a face, a year with seasons, a real ending, then an open mode with its own goals |
| Weak sound and music | 2 % / 2 %, but 10 % of positive reviews wish for more | A radio with our own records, footsteps, weather, voices, and a sound for every action |

Two complaints are not in the table because they are about design rather than defects, and they matter most to us:

- **"Placement does not matter."** Players arrange shelves lovingly and learn that the game does not notice. We make the layout the heart of the game.
- **"Customers are walking wallets."** We make them people.

## 7. What we keep, change and drop

**Keep**
- First person, hands on everything, one shop the player builds from a small room.
- Untimed preparation, a short timed day, a clear end-of-day result.
- Click-and-hold stocking into perfect rows; packages that read from two metres away.
- Checkout by hand with cash and cards. Early juggling of too many jobs.
- Helpers who take over exactly the chore that has started to hurt.

**Change**
- Price from "copy market price plus 10 %" to a public promise: what a thing should cost, what the rival charges this week, and what kind of shop you want to be.
- Daily price churn to weekly changes that are announced and can be answered with rules.
- Experience points for everything to standing earned with people.
- Cleaning from a meter to something customers see, comment on, and slip on.
- Late game from more chores to more leverage.

**Drop**
- Driving, delivery routes and other side jobs far from the shop.
- Guard-with-a-bat slapstick. Shoplifting stays, but it comes from blind spots and is solved by layout.
- Filler unlocks that differ only in price.

## 8. Lessons from neighbours and from real shops

**Other shop games.** Trading-card shop games are praised for returning regulars, a collectible layer on top of the chores, and staff with strengths. Free co-op rivals are praised for liveliness even when they are less polished. Lesson: people and surprises beat catalogue size.

**Real retail,** which our big idea is built on:
- Products at eye level, at aisle ends and at the till sell best; below the waist they are overlooked, except by children.
- The first two to five metres behind the door are barely noticed: people are still arriving.
- Staples stand far from the door so that people walk past everything else.
- Things that belong together sell each other: tea and biscuits, pasta and sauce.
- Shop windows decide who comes in at all.
- Smell, light and queue length change how long people stay.

## 9. Bars we set ourselves from this study

1. First sale within five minutes of starting a new game; first "aha" about sightlines within the first two days.
2. Never more than 25 minutes without a new thing to do, build, sell or find out, until the last unlock.
3. Restocking a shelf section by hand takes under ten seconds; nobody carries an empty carton across the shop twice.
4. Every price, shelf, queue and dark corner visibly matters to somebody.
5. No player goes broke without two clear warnings and a way out.
6. A save made in any published build opens in every later build.
