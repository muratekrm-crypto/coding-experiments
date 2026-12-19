# M5 screenshots

Made by `npx playwright test tests/e2e/screens.spec.ts` (test build, house donut, `high` preset,
1280 x 800, software rendering), copied from `artifacts/screens/`. Each one was opened and looked at on
2026-12-19; what was checked is noted. Every one of them also passed the layout check (no text clipped,
overlapping or off-screen; D61). The late moments start from the reference player's own shift: the
fixtures '2h', '3h' and '4h' are its game at those times, 'lastCall' just short of Last Call, and 'last'
with one sprinkle left, each long past the tutorial (tests/tools/fixtures.test.ts). A moment staged on a
new shift by buying what it needs (`own()` in tests/e2e/stage.ts) stands where a played shift would: the
tutorial is played first through the rules (its four tickets filled by the player's own work, the first
Gold Star's hint shown and gone), each row that arrives with the progress waits for its share of the donut
cleared by the crew, and after each clear the player stands a tick on, its pages read, in the light of the
time of day it brought (D251, M5-13). The stage for each picture is in the spec under its name.

## Time of day

The light follows progress, not the clock (D168): the same view at the Pass's window and its neon sign
at four points of the reference shift.

| File | Moment | Looked for |
| --- | --- | --- |
| `day-morning-1280x800.jpg` | The first seconds of a new shift | Morning: a pale blue window behind the Pass, the neon sign (a ring and a bar) only faintly lit, a warm cream room; the counter at 31,415,926 and 0% cleared; the tutorial's first ticket (MGMT., "Pluck 10 sprinkles", 0 / 10) and its prompt |
| `day-lunch-1280x800.jpg` | Two hours in (7.79% cleared) | Lunch: the same window brighter and whiter, the sign still faint; the HUD panel with four crew rows (you, ants, busbots, posts); no ticket on the rail |
| `day-golden-1280x800.jpg` | Three hours in (30.4% cleared) | Golden hour: the room and the window washed amber, the sign's bar lit; a long shadowless warm light on the glaze |
| `day-closing-1280x800.jpg` | Four hours in (75.3% cleared) | Closing time: the window deep blue, the neon ring and bar fully lit, the glaze lavender in the dusk; two late tickets on the rail (the fan's million, 551,178 done; Rock Candy Ridge's 2,000 amber candy); the flies' row on the panel, the trained flies round the player; the prompt to plant the flies' flag |

## Last Call and the last sprinkle

| File | Moment | Looked for |
| --- | --- | --- |
| `last-call-1280x800.jpg` | Last Call, a second after it begins (99.5% cleared) | The banner under the counter, "LAST CALL / Last call for sprinkles / Every patch left has a beacon. The map lists them, nearest first."; a beacon of light standing on every patch left, here a row of them along the far patches at the glaze's edge, in the closing-time dusk; the commendation plaque for Last Call at the right; the Staff Party Fund in the wages box ($765M; the catalog bought out); the bell heard three times (checked by the stage) |
| `last-call-map-1280x800.jpg` | The map in Last Call | "LAST CALL: WHAT IS LEFT", six patches nearest first with their zone, the count left and the distance (all six on Rock Candy Ridge, 160 to 228 left, 7 m to 14 m), then "415 more after these. 154,262 in all, plus the one Management is keeping." (with the one kept, the counter's 154,263); the patches ringed on the placemat |
| `last-call-map-tr-1280x800-tr.jpg` | The same in Turkish | "SON ÇAĞRI: KALANLAR", "Nöbet Şekeri Sırtı 160 kaldı · 7 m", "Bunlardan sonra 415 parça daha. Toplam 154.262, bir de yönetimin ayırdığı tane.", the counter with Turkish separators, "PARTİ KUMBARASI"; nothing clipped |
| `last-sign-1280x800.jpg` | The first minute of a new shift, looking at the protected sprinkle | The red sprinkle by the Pass with its little flag, "DO NOT REMOVE YET. - Mgmt.", sitting in the grid among the others; the counter at 31,415,926 (it is one of them) |
| `last-one-1280x800.jpg` | One left: the call home, out where the player was | The counter at 1 and "99.9% cleared" (rounded down, never 100% while one is left); the banner "ONE LEFT / Everything else has stopped / Only the tweezers can take it. Ride home to the Pass, or walk to the waypoint."; the last zone's bonus ("Rock Candy Ridge finished. Bonus $117M."); every rate row on the panel at 0.0/s (D197); the prompt "E Ride the tube home to the Pass" |
| `last-spot-1280x800.jpg` | Home at the Pass, the light narrowed | A spotlight on the last red sprinkle and its sign, the room dark round it; the counter at 1; the prompt "LMB Pluck the last one"; every rate row at 0.0/s (D197); no flies drawn (checked by the stage) |
| `last-plucked-1280x800.jpg` | The last one plucked, after the silence | The counter at 0 and 100% cleared; "Not one left. Ring the bell at the Pass."; the sign standing alone in the spotlight; on the panel only the last pluck (YOU 0.2/s), the crew at 0.0/s; the bell heard once, after 1.2 s of silence (checked by the stage) |

## The ending

The bell rung from in front of it in the reference shift's last minute (`fixture('last')`, the ride home,
the pluck, the silence, the bell), then played on in the page to the second named (D174).

| File | Moment | Looked for |
| --- | --- | --- |
| `ending-reach-1280x800.jpg` | 1.6 s after the bell | The giant hand coming down behind the Pass, clear of every decoration (D210: the gantry with the bunting, the banner and the mirror ball now crosses the Pass overhead or behind the player at the bell; the balloons float at the left); the commendation "ORDER UP / Table 7 has been waiting."; the counter at 0; the HUD and the prompts still there (nothing taken away); on the panel only the last pluck, the crew rows at 0.0/s since the last one (D197) |
| `ending-held-1280x800.jpg` | 4.0 s: the plate held | The hand's forearm and cuff down at the Pass in full view (before D210 the banner, the bunting, the mirror ball and the balloons covered 54% to 68% of it); the balloons at the left over the board of commendations; the string lights low on the rail; the old TABLE 7 ticket on the rail with its SPRINKLES NOT HELD stamp; the crew rows at 0.0/s (D197) |
| `ending-lift-1280x800.jpg` | 5.5 s: the plate lifted | The view turned a little to the right, the hand going up, clear of the decorations; the board of commendations at the left with its plates |
| `ending-letgo-1280x800.jpg` | 9.0 s: let go | The hand going back up; the new TABLE 7 ticket on the HUD rail, "Actually... could I get sprinkles on that?" |
| `ending-near-1280x800.jpg` | 2.0 s, facing the hole, the hand close | The hand and its cuff seen from under it as it reaches over the rim; the compass marks the Pass 3 m away |
| `ending-ticket-1280x800.jpg` | 9.4 s: the last ticket at the rail | The new TABLE 7 ticket printed and hanging on the rail, "Actually... could I get sprinkles on that?", typewritten, with its torn edge, no longer crossed by the balloons' strings; the bell under it, the balloons tied round its stand; confetti on the glaze |
| `ending-ticket-tr-1280x800-tr.jpg` | The same in Turkish | MASA 7, "Aslında... şekerli olsun.", TAKDİRNAMELER on the board, PARTİ KUMBARASI and the panel's rows in Turkish (SEN, KARINCALAR, ROBOT KOMİLER, DİREKLER, SİNEKLER, every one at 0,0/sn), "Malzeme Dolabı", "SERVİS CIMBIZI"; the balloons tied round the bell's stand, as in English (D210) |
| `ending-receipt-1280x800.jpg` | 11 s: the receipt, come up by itself | THE TALL ORDER, RECEIPT, the order (TABLE 7, 1 DONUT, GLAZED, HOLD THE SPRINKLES) stamped SPRINKLES HELD; the shift clock 4:22:13 with its note on time away, the best on this device ("This shift set it."); on the donut at clock-in 31,415,926, removed 31,415,926, added back 0, left 0; by type from the rarest; the two buttons, BACK TO THE DONUT and SECOND HELPING... |
| `ending-receipt-tr-1280x800-tr.jpg` | The same in Turkish | DEV SİPARİŞ, FİŞ, MASA 7, SADE OLSUN, SADE OLDU, "Vardiya saati 4:22:13", "Bu cihazdaki en iyi süre", the counts with Turkish separators, DONUTA DÖN and BİR TABAK DAHA... |
| `ending-graph-1280x800.jpg` | The receipt scrolled to its graph | The dotted line of sprinkles left from 31,415,926 at clock-in down to 0 at "Order up 4:22:13", falling faster as the shift goes on; the customer review, four stars of five and "Exactly as ordered. Not one sprinkle. One hair." (the Hair was not found); "Plaques at the Pass 30 of 33" |
| `ending-credits-1280x800.jpg` | The receipt scrolled to the credits | MADE BY "[The maker's name goes here]" (no studio or person invented); built with three.js, TypeScript and Vite, the three typefaces and the test tools, each with its licence; "Every picture and sound in the game is made by its own code when it starts."; "Every sprinkle accounted for." and "Thank you. Come again." |
| `ending-party-1280x800.jpg` | 1.5 s after the bell with every decoration the fund pays for | From the open side of the Pass: the bunting along the gantry across the Pass, the WELL DONE banner under it, the mirror ball at its end, the balloons tied round the bell's stand, string lights along the rail, confetti thrown; the fund at $1.58B; the crew rows at 0.0/s (D197) |
| `ending-lift-party-1280x800.jpg` | 5.5 s after the bell, every decoration up, facing the bell's way | The hand going up with the plate in clear view from the bell spot, with all eight decorations up and drawn (checked in the stage, with the confetti and the hand); the balloons at the left, the banner, the bunting and the ball overhead, out of the view (D210); the crew rows at 0.0/s (D197) |
| `ending-receipt-party-1280x800.jpg` | That shift's receipt, scrolled to the fund | The decorations listed (bunting, balloons, string lights, a banner, a cake, new records, confetti, a mirror ball), then the graph and the review |
| `ending-receipt-party-tr-1280x800-tr.jpg` | The same in Turkish | Flama, Balonlar, Işık zinciri, Pankart, Pasta, Yeni plaklar, Konfeti, Disko topu; VARDİYA BOYUNCA KALAN ŞEKER with "Mesai başı" and "Sipariş hazır 4:22:13"; MÜŞTERİ YORUMU, "Tam söylediğim gibi. Tek bir şeker yok. Bir saç teli var."; "Tezgâhtaki plaketler 30 / 33"; nothing clipped |

## Commendations

| File | Moment | Looked for |
| --- | --- | --- |
| `plaque-card-1280x800.jpg` | The first sprinkle plucked | The counter at 31,415,925 and "0.000003% cleared"; the plaque card on its brass plate, "COMMENDATION / ONE DOWN / The rest are watching."; the tutorial ticket at 1 / 10 |
| `plaques-1280x800.jpg` | The board of commendations two hours in (8.88% cleared) | COMMENDATIONS, "20 of 33 on the board", the line that every one comes in the course of an ordinary shift and none asks you to hurry; brass plates with the name, the flavour line, what earns it and "Earned 0:01 into the shift"; LICENSED TO GLAZE and WEATHER CONTROL still dull, "Get the Glazier." and "Get the Fan Remote.", "Not yet"; the keys in the footer |
| `plaques-tr-1280x800-tr.jpg` | The same in Turkish | TAKDİRNAMELER, "33 plaketten 20 tanesi panoda", BİR TANE GİTTİ, "Vardiyanın 0:01 anında kazanıldı", CİLA EHLİYETİ and HAVA KONTROLÜ "Henüz değil"; the longer lines wrap inside their plates |
| `pass-plaques-1280x800.jpg` | The board at the Pass two hours in, just out of its reach | A brass plate on the board for each plaque up and a dull place for each still to come (the plates drawn match the plaques earned, checked by the stage), the two round places for the Second Helping badges at the bottom right; TABLE 7's old ticket and TABLE 11's order ("Finish 25 tiles") at the rail |

## The fan and the flies

A new shift staged by buying the item (`own()`): the tutorial played, the donut cleared by the crew as far
as the item waits for (LG-7, D248: the Fan Remote at two thirds, the trained flies at a third, their flag
at 45%), every zone certified and the item bought (D150, D151, D154); the light is the time of day that
share brings (D168).

| File | Moment | Looked for |
| --- | --- | --- |
| `gust-1280x800.jpg` | A gust a little under half a second after it was called (66.0% cleared) | The swath straight ahead stripped to bare glaze, wind streaks and blown pieces at its front far down the strip; the remote in hand with its window lit; the tool card "FAN REMOTE 30 m gust · 6 m wide · every 8 s"; the Fan Remote's hint ("Point at the frosting and press G: ...") and its plaque, WEATHER CONTROL; the gust's take already on the counter (10,673,348, some 8,000 under the 10,681,414 before it); the closing-time dusk |
| `gust-aim-1280x800.jpg` | The Fan Remote in hand, pointed at the glaze a little to the left (added at M5-13: the fan's footprint) | Where the reticle points, the strip a gust would take drawn on the glaze and the pieces in it, outlined and washed in, running on away from the player (D215); the counter at 10,681,414 |
| `gust-away-1280x800.jpg` | The gust called there, a little under half a second on (added at M5-13) | The landed swath drawn from the point on, away from the player, bare already, its front far down the strip with wind streaks and blown pieces (D215); the counter at 10,673,502 |
| `ceiling-fan-1280x800.jpg` | Looking straight up from the top of the donut (66.0% cleared) | The diner's ceiling fan turning overhead (its blades blurred), the ceiling lights beside it, the ceiling in the closing-time dusk |
| `swarm-1280x800.jpg` | The swarm following the player while the scraper pushes (33.0% cleared) | Flies working the glaze beside the blade and rising with what they take; no flies row on the panel (a swarm that follows counts as the player's own work, D155); the notice of the handbook's new page, "Trained flies"; the golden-hour light |
| `flag-1280x800.jpg` | The flag planted on open glaze, a few seconds on (45.0% cleared) | The teal pennant on its post, the swarm a cloud of specks over the glaze round it and the bare patch they leave; "Flag planted. The swarm works the glaze around it."; the panel's FLIES row at 18.7/s and $31.32/min (a parked swarm is crew, D155), the other rows at 0.0/s two minutes on from the staged clear (D252); the golden-hour light |

In `swarm` and `flag` the rail holds three early tickets (TABLE 4 "Pluck 50 with the tweezers", TABLE 3
"200 red jimmies", TABLE 2's party of nine, "2,000 dark chocolate jimmies"): the deck deals its earliest
tickets in the two minutes the stage plays on after its clear, where a played shift would have filled
them long before. The staging plays out the tutorial's tickets only (M5-13).
