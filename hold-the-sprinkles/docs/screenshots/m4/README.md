# M4 screenshots

Made by `npx playwright test tests/e2e/screens.spec.ts` (test build, house donut, `high` preset,
1280 x 800, software rendering), copied from `artifacts/screens/`. Each one was opened and looked at on
2026-12-10; what was checked is noted. Every one of them also passed the layout check (no text clipped,
overlapping or off-screen; D61). The two-hour moments start from the reference player's game at 2:00,
played on until the next order ticket prints (`__hts.fixture('2h', undefined, { ticket: true })`, D138).

All eight were taken with the build that put the house rules chalkboard at the Pass (D139). The board
stands in the reference player's way at the Pass, so its two-hour game is not the one in the first
ticket shots: TABLE 6 now prints at 2:06:33 of play (not 2:04:30), with a $235K tip (not $115K), and the
wages show $23.0K (not $102K).

| File | Moment | Looked for |
| --- | --- | --- |
| `rail-1280x800.jpg` | The first seconds of a shift | The tutorial's first ticket at the top left under its chrome bar: a pale green check with a double red rule, typewritten, "MGMT.", a star and "no tip", "Pluck 10 sprinkles", an empty bar and "0 / 10", the torn edge; the prompt "Aim at the sprinkles and hold LMB to pluck" (ahead of the locker's reminder, D138); at the Pass, the same ticket hangs on the rail beside TABLE 7's order, its torn teeth showing the wall behind; no stars tag yet (no star earned) |
| `tickets-1280x800.jpg` | The tickets screen two hours in | ORDER TICKETS, "22 of 40 filled", the line that says tickets are optional and never expire; the one ticket on the rail as a card (TABLE 6, a star, "$235K tip", "Set off a candy chain of 60", its note, "Longest yet: 0 of 60") whose swap button reads "Nothing else to deal yet" (the deck has nothing ready); the swap rule; the spindle, newest first, each row with its table, its order and a star; the keys in the footer; the stars tag at "0" beside the wages (every star earned is spent on house rules) |
| `tickets-tr-1280x800-tr.jpg` | The same in Turkish | SİPARİŞ FİŞLERİ, "40 fişten 22 tamam", MASA 6, "$235K bahşiş", "60 parçalık bir şeker zinciri patlat", "Şimdilik başka fiş yok", ŞİŞTEKİ FİŞLER, KAZANÇ "$23,0K" with "$74,2K/dk", the footer in Turkish |
| `pass-rail-1280x800.jpg` | Standing at the rail at the Pass two hours in | On the rail: TABLE 7's order stamped SPRINKLES NOT HELD, then TABLE 6's live check ("Set off a candy chain of 60", a drawn star, "$235K tip") with its torn edge; three empty clips; the same ticket on the HUD rail; the prompt "E Order tickets" (the nearest prop, not the locker beside it, D138) |
| `milestone-1280x800.jpg` | The first milestone, a moment after it lands (1,000 removed) | The banner under the counter, over the compass (which steps aside while it hangs): a check headed MILESTONE with a star and "+1" at the right, "1,000 removed" in the display face, the flavour line "Table 7 is still reading the menu.", the torn edge; the stars tag beside the wages at "1" with its "+1"; the hint "A Gold Star. Trade it for a house rule at the chalkboard at the Pass." below the banner, not under it; the tutorial ticket still on the HUD rail |
| `perks-1280x800.jpg` | The house rules screen at the chalkboard two hours in | HOUSE RULES and "0 to spend" with a star; the line that says a rule can be put back here at any time for all its stars; "71 earned: 15 from milestones, 10 from zones, 22 from tickets, 24 from finds" (the sum is right); IN FORCE: slate cards with chalk text, a butter edge, each with its name, its price, its rule with the numbers from the table ("at 6% left instead of 3%", "gaps of up to 3 cells", "from 30 m away instead of 4 m") and a typewritten flavour line; "PUT BACK" on each, the first focused; the keys in the footer |
| `perks-tr-1280x800-tr.jpg` | The same in Turkish | MEKÂN KURALLARI, "Harcanacak 0", "Kazanılan 71: kilometre taşlarından 15, bölgelerden 10, fişlerden 22, buluntulardan 24", YÜRÜRLÜKTE, "Erken temizlik" ("Bir karo %3 yerine %6 kala kendiliğinden biter"), "GERİ VER", the footer and KAPAT in Turkish; nothing clipped in the longer lines |
| `pass-board-1280x800.jpg` | Two metres in front of the chalkboard at the Pass, two hours in | The A-frame on the open side of the Pass: a wooden frame, a dark slate, HOUSE RULES chalked with a rule under it, a star and "0", the first four rules in force by name and "+7" for the rest (eleven held), the chalk ledge with its stick; the Lost & Found shelf at the left; out of reach at this distance, so the prompt below is the chute's ("Ride the tube") and nothing covers the slate |

## Finds, the Lost & Found and the dowsing fork

Six more, made the same way with the build that added finds on screen (D140), opened and looked at on
2026-12-10. Four start from a fresh shift with every zone certified; the Lost & Found screen and the
shelf are the reference player's game at 2:00, with twelve finds picked up by then.

| File | Moment | Looked for |
| --- | --- | --- |
| `find-card-1280x800.jpg` | A find a moment after it is picked up (Interact at 1.2 m) | The Lost & Found card slid in at the right: a manila luggage tag with its eyelet, "LOST & FOUND", a star and "+2", "A fortune-cookie slip" in the display face, its line in quotes, "Order tips +5%" in teal; the slip lifted off the glaze toward the eye, turning; the first star's hint under the counter (the find's own hint waits its turn); the stars tag at "2" with "+2" |
| `lostfound-1280x800.jpg` | The Lost & Found screen two hours in | LOST & FOUND, "12 of 24 found"; the line about the zones and the bonuses; IN EFFECT: eleven teal chips, one per stat, the two order-tip finds multiplied into "+8.2%"; the zones in order, each with "2 / 2" and a manila tag per find (name, two stars, its line, its bonus); the first tag focused; the keys in the footer |
| `lostfound-tr-1280x800-tr.jpg` | The same in Turkish | KAYIP EŞYA, "24 eşyadan 12 tanesi bulundu", GEÇERLİ BONUSLAR with "+%3" and "+%8,2", KLASİK, ÇİKOLATA YAKASI, KONFETİ SOKAĞI, the tags in Turkish, KAPAT; nothing clipped |
| `pass-shelf-1280x800.jpg` | Two metres in front of the Lost & Found shelf at the Pass, two hours in | The shelf under its enamel sign: nine finds on the top board and three on the middle one, each in its own place, as large as the place allows and clear of its neighbours (flat ones leaning back to show their face), a manila label under each; the bottom board empty; out of reach, so the prompt is the chute's |
| `fork-1280x800.jpg` | The dowsing fork held out nine metres from a find off to the right, with the needle and the readout | The fork in the hand from the bottom right corner, its four tines up and in, clear of the gauge; the gauge: a dial with its arrow up and to the right, WARMER, four of five segments lit, "9 m"; the reticle free |
| `map-find-1280x800.jpg` | The map with a find marked on it | A manila tag with a "?" beside the player's arrow near the Pass; "A find, marked" in the key with the same tag |

## Popping candy

One more, made the same way with the build that put popping candy on screen (D141), opened and looked
at on 2026-12-10: a fresh shift with every zone certified, two metres from a vein of 41 pieces (zone 4,
Hundreds & Thousands), 0.15 s after the pluck that set it off, the view raised a little after the pluck.

| File | Moment | Looked for |
| --- | --- | --- |
| `candy-chain-1280x800.jpg` | A popping-candy chain 0.15 s after the pluck | Below the reticle a patch of clean pink glaze cleared out of the confetti, its edge square where the blasts stopped; a row of bursts (pink-white puffs with short rays) where the pieces are popping; sparks and pieces blown off flying up and away over the patch; further pieces of popping candy (small clusters of pink, blue and white granules) in the confetti at the right, not yet reached; the counter rolling and "0.00140% cleared"; the pouch at 1 (the chain is paid without it) |

## Small moments

Three more, made the same way with the build that put the small moments on screen (D142), opened and
looked at on 2026-12-11: a fresh shift with every zone certified and 21,000 sprinkles taken by the crew
(so every moment's clock has started), the moment brought due through the test hooks, and the player
stood off the spot it chose, looking at it. The drip came down 21 m from the Pass; the mug comes in on the
bearing from where the player stood when it was lifted, with the handle on their right.

| File | Moment | Looked for |
| --- | --- | --- |
| `drip-fall-1280x800.jpg` | The mug's drip 2.1 s after the mug was lifted, from 35 m off, round on the side of the handle, looking up | The coffee mug overhead seen from below, the size of a silo: its cream bottom inside a tan foot ring, tilted toward the player; the giant hand gripping the handle, fingers through the loop and the thumb on top, a white cuff and a grey sleeve running down off the bottom right behind the tweezers; a dark teardrop of coffee with a highlight just under the near rim, let go and falling; nothing taken yet (the counter at 31,394,920, the wages at $1,830.00); "Pass 21 m" on the compass |
| `drip-1280x800.jpg` | The same drip 0.12 s after it lands, from 7 m | A brown coffee puddle over the tiles it took, its edges square where the tiles end, glaze showing at its corners; a crown of coffee droplets in the air over it; "Coffee from the mug: those tiles are cleared, and paid for." under the counter; the counter rolling down from 31,394,920 (0.0728% cleared, from 0.0668%) and the wages up by $75.16 to $1,905.16 |
| `fly-1280x800.jpg` | A housefly come down on the frosting 14 m round from the Pass, 9.5 s later, from 2.3 m | A small housefly sitting at the reticle on the chocolate sprinkles: a dark body, two red eyes, pale wings folded back in a V, thin black legs; nothing on screen asks anything of the player or counts down (it waits as long as it takes); "Pass 11 m" on the compass |

## House rules on screen

Made the same way with the build that put the last M4 house rules on screen (D144), opened and looked at
on 2026-12-11: a fresh shift with every zone certified, sprinkles taken by the crew far off in the last
zone so that the milestones pay the stars (60,000 for the glow, the colonies and the fork; 210,000 for the
radar, which also opens a second slot on the rail), and the rule taken at the Pass through the rules.

| File | Moment | Looked for |
| --- | --- | --- |
| `straggler-glow-1280x800.jpg` | Straggler glow taken; 45 m round from the Pass, looking back at it from the edge of a block of tiles cleared ahead (7 deep, 5 across), four of them left with 5% to 9% of their sprinkles | The cleared block in plain mint glaze, the full tiles beyond it and to either side plain; the nearest straggler tile (at 4.5 m) with a soft gold halo on the glaze around each of its last sprinkles, the pieces in their own colours; a tile further on to the right (13 m) haloed in gold, one to the left (17 m) fainter, and the farthest (27 m) a gold patch; the star tag down to 1 from 6 |
| `ticket-radar-1280x800.jpg` | Ticket radar taken; a colour ticket for zone 1 (Table 3) and a find ticket (Table 8) on the rail, the tiny screw uncovered and marked 39 m out; standing 10 m to the side of the screw, looking half way between it and the Pass | On the compass strip, every icon on its bearing and every label clear of the others: "Table 3 34 m" to the left of its icon (the Pass's icon sits just to its right, zone 1's nearest unfinished tile lying between the player and the Pass), "Pass 46 m" to the right of its own, and "Table 8 12 m" for the screw on the other side of the heading; the rail with both tickets; the star tag down to 4 from 8 |
| `colony-move-1280x800.jpg` | Colonies on the move taken; every tile within a colony's reach of a spot 30 m round from the Pass swept clean, then a minute with nothing happening, then a colony placed there with nothing in reach; at the rules' next look the colony moved itself 8 m to the nearest open tile, and its box is 45% of the way there, seen from two metres beside the way | The kraft box with its cherry pennant riding a few centimetres off the mint glaze, its soft shadow under it, a file of ants on the glaze behind it, back the way it came; the hint "An ant colony ran out of work and moved itself to fresh tiles. It took the box."; the rates panel with the ants at what the colony has done since it set to work at its new place (0.0/s, $0.39/min), none of the staging |
| `fork-candy-1280x800.jpg` | The fork at popping candy taken, with the needle and the readout; every find already marked; three metres from popping candy 40 m round from the Pass, the fork held out, looking half a radian to the left of the piece it points at | The gauge reading "Popping candy" and 3.1 m, its needle leaning right (28 degrees) toward the candy granules lying to the right of the view among the stars; the fork held out at the bottom right |

## The Employee Handbook and the break card's four actions (D145)

Made the same way with the build that added the Employee Handbook (D145), opened and looked at on
2026-12-11. The handbook is opened through the screen hook as H opens it. The two-hour shots use the
reference fixture, where nothing has been read yet: every page issued so far is turned to through the
hook, except the two issued last.

| File | Moment | Looked for |
| --- | --- | --- |
| `handbook-1280x800.jpg` | A new shift; the handbook opened on page 1 | The binder's index down the left: pages 1 to 9 issued from the start (Controls current, Your contract third), the rest folded into "Pages 10 to 29: not yet issued". The controls page: two plain lines, then a table of what to do, the keyboard and mouse, and the gamepad. Walk reads W A S D / and four drawn arrows beside "Left stick"; "Choose a tool" has no gamepad button ("–"); the table scrolls inside the sheet. The help line reads W S Read · A D Turn the page · Esc Close |
| `handbook-tr-1280x800-tr.jpg` | The same in Turkish | PERSONEL EL KİTABI with its dotted capital İ; the index (3 Sözleşmen, "Sayfa 10–29: henüz verilmedi"); the table's headings NE İÇİN, KLAVYE VE FARE, OYUN KUMANDASI and its rows fit. The mouse's labels (LMB, RMB, Wheel) are still English, as everywhere (open in PROGRESS) |
| `handbook-contract-1280x800.jpg` | A new shift; page 3, the employment contract | "Pay: $0.01 per sprinkle removed. Management has worked it out for the whole donut: $314,159.26, before deductions." The specialist rates left out of the sum; "Rule 1. Read your contract. Rule 2. Your contract has been read." set apart as a typed memo with a cherry rule |
| `handbook-page-1280x800.jpg` | Two hours in; page 26, Busbots; the index scrolled to its end | Three plain lines (lanes, giving each its block on the map with the M key cap, crew never in uncertified zones or picking up finds), then Rule 24 as a memo. In the index, 28 Suction posts and 29 The Glazier each with a still cherry dot (issued, not yet read), Busbots current |
| `handbook-page-tr-1280x800-tr.jpg` | The same in Turkish | SAYFA 26 ROBOT KOMİLER, the lines and "Kural 24. ..." fit; 28 Vakum direkleri and 29 Cilacı with their dots |
| `pause-1280x800.jpg` | Two hours in, on a break | The break card with four actions: Handbook (with a still cherry dot after the word: pages issued that have not been read), Settings, Export this shift, Save and clock out; the world standing still behind it |
| `pause-tr-1280x800-tr.jpg` | The same in Turkish | El Kitabı (with its dot), Ayarlar, Bu vardiyayı dışa aktar, Kaydet ve mesaiyi bitir, all on one row |

## The Hair

Two more, made the same way for the M4 exit, opened and looked at on 2026-12-11: a fresh shift with every
zone certified and the fork fully upgraded (reach 50 m, the needle, the readout), the nine tiles nearest
the Hair swept clean by the crew (as ants would, through the rules' own removal, which uncovers it and does
not report it), the milestone ceremonies of that sweep let pass, then the player stood off the Hair on the
line along the ring, looking at it. The house donut puts it in zone 8, Coconut Flats. Every other find stays covered.

| File | Moment | Looked for |
| --- | --- | --- |
| `hair-1280x800.jpg` | The Hair on swept glaze from 2.5 m, the tweezers in hand | A thin dark wavy line about 0.8 m long on the pale green glaze at the reticle, the only thing on the swept square; no glint, no ring, no marker; the edges of the unswept sprinkles far off at the top; at the edge of reach, so the prompt "E Pick it up"; the fork's hint ("Hold F to feel for finds") under the counter |
| `hair-far-1280x800.jpg` | The same from 6 m, the fork held out (every other find marked) | The Hair all but gone into the glaze: a faint hairline at the reticle that the eye would pass over; the fork in the hand from the bottom right; the gauge: the arrow straight up, HOT, all five segments lit, "6 m"; no marker anywhere and no prompt to pick it up at this distance |
