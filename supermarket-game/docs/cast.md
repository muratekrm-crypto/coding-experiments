# Small Change: the cast

The 48 regulars, written by one hand so that their lives fit together. `content.md` C says who exists, when they come and what they bring; this book says who they *are*. Tasks D01 to D18 build from it: D01 takes habits, joys and grudges, D02 to D06 looks, walks and faces, D07 to D12 the stories, D16 the voices. Everything here is invented. If a detail does not work in the game, change the detail and keep the person.

**How stories are told.** Three beats at one, three and five stamps, in a few lines at the till, on the pavement or by letter (limits in `style.md` 3). A beat is never an explanation: people say the small thing and leave out the big one. What is written below is what the *writer* knows. After the fifth beat something about the person stays different (*After*), and the player can see it without being told.

**What the player finds out** is written on the loyalty card in the corkboard, four lines each: a habit (seen three times), the joy, the grudge (their face said so), and the thing they do not say. Nothing is on a card that was not observed.

---

## 1. Threads

Fourteen threads join the 48. Each beat of a thread stands alone; together they are the reward for paying attention. A beat that needs somebody else waits until that person is known.

| # | Thread | Who, in order | How it ends |
|---|---|---|---|
| 1 | **The kitchen window** | Moen 3, Lind 3, Moen 5, Lind 5 | Moen signed the paper that put the lighthouse out. One night the new beacon failed and he came home by a lamp in a kitchen window. It was Edda's. He tells her on the day of the ferry (lamp 9 or later) |
| 2 | **The forty-ninth spoon** | Pryce 1, Marsh 3, Pryce 3, Marsh 5, Pryce 5 | Ottoline walked out of a film Lucien had chosen for her. She was crying and did not want him to see. Her spoon has kept his projector running ever since. It comes back with a ticket (lamp 7 or later) |
| 3 | **Long Table** | Novak 1, Reed 3, Ruzic 3, Novak 3, Reed 5, Ruzic 5, Novak 5 | Nela hums four bars, always the same. Jonas finds the next four, Casimir knows the words. At the Harvest Supper everybody plays it (`content.md` J, no. 12, which must begin with those four bars) |
| 4 | **Eleven letters** | Quist 3, Teo 3, Teo 5 | The post office holds letters for "Teo Marr, somewhere near the water". They are from his mother, cook on a freighter (lamp 4 or later) |
| 5 | **The bread at the back door** | Lysak 3, Kask 3, Teo 1 | Bulkhead throws bread away every night. Viktor left a door open for a hungry boy and lost his job. The constable saw it and wrote: "Nothing seen. Weather clear." |
| 6 | **Thirty-five cents** | Fenwick 1, 3, 5 | Every March 35 cents are missing in Dot's old ledgers. He has looked for them for thirty years. Dot took them, for a bun with a candle, on his birthday |
| 7 | **Two steps down** | Vane 1, Rao 3, Vane 3, Rao 5, Vane 5 | Devika's father blended one tea for one shop, inland, two steps down. It was the shop of Vane's mother. Bulkhead's first branch stood opposite |
| 8 | **Head Office** | Thrupp every Monday, Quist 5, Thrupp 5 | Commodore Thrupp's complaints have always been answered. The answers are Miss Quist's, who cannot bear an unanswered letter. The last complaint is a thank-you |
| 9 | **Flowers under the lamps** | Tran 1, 3, Kask 5, Tran 5 | Under every relit lamp stands a pot next morning. The constable is investigating, slowly, on purpose |
| 10 | **The fuses** | Brandt 1, 3, 5, and at every lamp | Ivo switched the street off a year ago, on the council's order. He kept every fuse, with its house number, in a biscuit tin |
| 11 | **Notes on a fridge** | Ruzic 1, Lysak 1, Lysak 5 | They have shared a flat for three years and have never been awake at the same time |
| 12 | **The father's knife** | Faro 1, Aune 1, Faro 3, Aune 3, Faro 5, Aune 5 | Their father left the fish knife to Nils. It is no good for fish. It is a ham knife |
| 13 | **The tongue** | Perlman 1, Kit and Kat 1, Perlman 3, 5 | Otto has tasted nothing for two years. The twins taste for him |
| 14 | **The question mark** | Finch 1, 3, 5 | Calla painted Bulkhead's big sign. One night it says EVERYTHING. CHEAPER. BYE? |

Pairs who live together talk about each other: what one says at the till, the other knows next time.

## 2. Joys and grudges

They are conditions the simulation can check during a visit, so that a story is also a rule. A joy met adds to the score of the visit and shows in the face; a grudge met takes away, and says so once. Some contradict each other on purpose: nobody can please everybody at the same hour, but almost everybody can be pleased at *their* hour.

| Kind | True when, on the way through the shop |
|---|---|
| `near(group, group)` | both groups can be seen from one spot |
| `apart(group, group)` | they are at least 3 m apart, or not in sight of each other |
| `atEye(group)`, `low(group)` | a display of it at their own eye level; on a board under 0.6 m |
| `rows` | at least 9 of 10 rows seen were faced up and without gaps |
| `queue(n)` | never more than n people before them |
| `quick(seconds)` | no longer than this at the counter |
| `clean`, `dirty` | dirt seen under or over the mark |
| `lit(group)`, `dark` | light on that display over 0.7; a corner under 0.25 on their way |
| `radio(on, off, quiet)` | as heard near the counter |
| `width(m)` | every aisle they used was that wide |
| `blocked` | cartons stood in the way |
| `new` | something for sale that was not there on their last visit |
| `moved(group)` | what they came for stands somewhere else |
| `dearer(group)` | a price they know went up since last time |
| `greeted`, `watched` | the player said good day; looked at them for longer than four seconds |
| `served(person)` | who stood at the till |
| `plant`, `bench`, `cat`, `bread` | seen, used, met, smelled |
| `waste` | fresh goods were thrown away since the last visit |
| `clash` | any clash seen |
| `change(neat)`, `change(wrong)` | how the change was given |

## 3. The forty-eight

Every entry: *look* (two inks first), *moves*, *voice*, *pays*, *comes* and *buys* (habit, not law), joy and grudge, the three beats, what stays different, and what they ask for once (worth a stamp; kinds in section 4).

### Places on the street

Their place opens with its lamp (`content.md` H). Their own fifth stamp brings a keepsake for the shop, a thing with a story: blue cup, stop sign, letter scales, school bell, oar, film poster, spoon rack, brass clock, lantern.

**`halloran` Greet Halloran, 58, she.** Tomato and paper: a tomato apron over stripes, sleeves rolled up, a wooden spoon in the bun. *Moves* like somebody carrying three plates. *Voice* warm, loud, laughs first. *Pays* with notes and never counts. *Comes* daily about 08:30. *Buys* for a crowd: jam, butter, flour, coffee. **Joy** `greeted`. **Grudge** empty shelf in the first ten minutes.
*1* She still cooks for forty every morning. Pip eats for twelve. *3* That bossa on your radio, the Halloran Trio: the guitar was her husband, the flute is her. *5* Forty blue cups have lived in her bathtub since the café closed. One is yours. *After* she whistles the flute part.
*Asks* twelve jars of jam by Friday.

**`wren` Tobias Wren, 44, he.** Navy and mustard. Long, stooped from low bus roofs, uniform jacket with one wrong button, ticket machine on a strap. *Moves* on time, stops where there is no stop. *Voice* dry, announces things. *Pays* exactly, counted before he came. *Comes* 09:30 and 16:30, to the minute. *Buys* bread, coffee, mints. **Joy** the sign on the door turned by eight. **Grudge** `queue(1)`: he will miss himself.
*1* He walks route 4 every day at the times of the timetable, so that it is not forgotten. *3* The bus is in the depot under a blanket. Jonas practises in it; the windows hum along. *5* He always drove to the last stop although nobody ever got out there. A lamp used to wave back. *After* a conductor's cap; he calls out your shop as a stop.
*Asks* open by eight, three days running.

**`quist` Philippa Quist, 61, she.** Lilac and bottle. Upright, small, a grey bob cut along a ruler, gloves with a hole for the stamping thumb, magnifier on a chain. *Moves* in straight lines. *Voice* bright, exact. *Pays* exactly, coins in order of size. *Comes* Tuesday and Friday 12:10. *Buys* tea, writing paper, candles. **Joy** no price changed since her last visit: ink should stay. **Grudge** `dearer(tea)`.
*1* She has corrected your sevens, in pencil. *3* There is a drawer for letters nobody could deliver. The newest say "somewhere near the water". *5* Somebody has to answer the Commodore. "Head Office" has very good handwriting. *After* she writes one letter a week to somebody in town who never gets any.
*Asks* two packets of tea kept back until Friday.

**`okoro` Anselm Okoro, 52, he.** Clay and leaf. Tall, corduroy, chalk on the left sleeve, a pile of exercise books. *Moves* as if down a corridor; children slow down when he looks. *Voice* deep, patient. *Pays* with a card. *Comes* weekdays 16:10. *Buys* apples, coffee, batteries. **Joy** `rows`. **Grudge** `low(sweets)` near the till, the only person who minds.
*1* Forty-one coat hooks in the corridor and nothing on them. *3* He rings the bell at eight every morning, for nobody. Grace says the harbour likes to know the time. *5* First day of school: forty-two children, one too many. The one at the back is seventeen and very hungry for fractions. *After* chalk on both sleeves.
*Asks* twenty apples for Monday morning.

**`voss` Ragna Voss, 47, she.** Teal and pine. Shoulders like a wardrobe, boiler suit tied at the waist, wood shavings in short fair hair, arms like oars. *Moves* wide and careful, as if everything were porcelain. *Voice* deep, short. *Pays* with notes. *Comes* 12:05, for the whole yard. *Buys* bread, tins, matches, by the armful. **Joy** `width(1.5)`. **Grudge** glass at elbow height.
*1* Something has been lying on the slip under a sheet for six years. *3* It is the lighthouse tender. The council stopped paying when the light went out. *5* She is afloat, and called *Dorothea*: Dot gave the nails on the slate, year after year. *After* tar on her hands and a grin.
*Asks* soup for twelve, Thursday noon.

**`marsh` Lucien Marsh, 66, he.** Ink and berry. Thin, polo neck, a scarf down to the knees, tinted glasses, a film tin under the arm. *Moves* like a slow travelling shot. *Voice* deep, with pauses. *Pays* with one large note, for the effect. *Comes* never before five. *Buys* popcorn, liquorice, candles. **Joy** one display lit and the rest a little darker. **Grudge** flat bright light everywhere.
*1* He quotes "The Salt Door", reel three. There is one copy. It is his. *3* He closed the Meridian the evening Ottoline Pryce walked out in the middle. *5* (thread 2) He runs it again, for one ticket. He does not watch the film. *After* he quotes the ending.
*Asks* popcorn beside something red.

**`pryce` Ottoline Pryce, 70, she.** Plum and brass. Straight as a hat stand, wool dress, pearls, a ring with eleven room keys. *Moves* and jingles; one always hears her coming. *Voice* old, high, sharp. *Pays* to the cent and reads the receipt. *Comes* Wednesday and Saturday 10:20. *Buys* paper goods, jam, soap. **Joy** `rows`. **Grudge** one missing in a full row.
*1* She counts the spoons every night. Forty-eight, for one guest. *3* There were forty-nine. It has been missing since an evening she would rather not discuss. *5* (thread 2) It was a sad film. She had not brought a handkerchief. *After* she counts to forty-nine.
*Asks* a full row of jam without a gap on Saturday.

**`moen` Captain Halvard Moen, 63, he.** Navy and milk. Heavy coat, gold buttons, a white beard the wind has shaped. *Moves* as if the floor rolled; polishes what is near while he waits. *Voice* deep, orders by habit. *Pays* with notes. *Comes* 07:59, waits outside. *Buys* coffee, batteries, cloths. **Joy** `clean`. **Grudge** `blocked`: keep the channel clear.
*1* Since the ferry was laid up he polishes at home. Tove has hidden the door handles. *3* He signed the paper that put the lighthouse out. The beacon was cheaper. *5* (thread 1) "Whose kitchen is it, up there?" He knows whose. *After* he raises his cap towards the point.
*Asks* a clear course from the door to the coffee, all day.

**`lind` Edda Lind, 79, she.** Mustard and navy. Small and straight, an oilskin over a thick jumper, a dotted headscarf, very light eyes, a lantern key on a string round the neck. *Moves* in small straight steps, against a wind, even indoors. *Voice* old, low, few words. *Pays* with small coins from a jar. *Comes* Thursday 09:30. *Buys* matches, tea, one orange. **Joy** a lamp left on in the window at closing time. **Grudge** being hurried: `queue(0)` behind her matters as much as before her.
*1* She buys matches every week. There is nothing left to light. *3* A hundred and twelve steps, every evening, to clean the lens. "It isn't dirty. It's waiting." *5* (thread 1) There is always a lamp in her kitchen window. Somebody might need to know where the land is. *After* her key is polished. Iris carries the bucket.
*Asks* a light in your window for three nights.

### People who can be hired

**`pip` Pip Halloran, 16, they.** Apricot and sea. Round face, jumper too short in the arms, a spoon in the satchel, something in one cheek. *Moves* with bounce, one lace open. *Voice* light. *Pays* in small coins, one short. *Comes* daily 15:40. *Buys* crisps, biscuits, whatever is new. **Joy** `new`. **Grudge** empty snack shelf.
*1* Has eaten for twelve since the café closed. It is a job. *3* Keeps a notebook: every meal, marks out of ten. "Gran: nine. Don't tell her." *5* Would like to cook, not serve, and has not dared to say so. There have been two aprons on the hook since Easter. *After* the notebook gives a ten.
*Asks* something new every week, twice running.

**`fenwick` Edgar Fenwick, 68, he.** Leaf and berry. Long and thin, a green jacket, a bow tie, round glasses that slide, a moustache like a comma lying down. *Moves* as if each step were entered twice. *Voice* dry, soft. *Pays* exactly, in a row. *Comes* Thursday 10:00. *Buys* tea, ginger snaps. **Joy** `change(neat)`. **Grudge** `change(wrong)`.
*1* "And upstairs? Everybody well upstairs?" *3* (thread 6) Thirty-five cents. Every March. *5* You ask Dot. Three bangs, a pause, and a note: "Bun. With a candle. He never noticed." *After* he takes the bun himself on the fourteenth of March, and one upstairs.
*Asks* neat change three visits running.

**`novak` Nela Novak, 33, she.** Mustard and bottle. Strong, headscarf, rolled sleeves, two bags in each hand. *Moves* evenly, loaded or not, and hums. *Voice* warm. *Pays* with notes. *Comes* Monday, Wednesday, Friday 17:30. *Buys* pasta, tins, soap. **Joy** `greeted`. **Grudge** `blocked`.
*1* Four bars, always the same four. *3* It was her mother's. The rest is gone. *5* (thread 3) Now there are eight, and words. *After* she sings it to the end.
*Asks* a day without a carton on the shop floor.

**`reed` Jonas Reed, 26, he.** Moss and lamp. Lanky, corduroy, trumpet case instead of a bag, hair that slept on one side. *Moves* in five-four, stops when he thinks of something. *Voice* light, does not finish sentences. *Pays* and forgets his change. *Comes* 11:20, not every day. *Buys* spaghetti, coffee, candles. **Joy** `radio(on)`. **Grudge** `radio(off)`.
*1* Your till is in F. He thanks you for it. *3* He has the next four bars of something. He does not know of what. *5* (thread 3) "It isn't mine. I only found it." *After* he plays under the third lamp on Fridays. He still forgets his change.
*Asks* the radio on from open to close.

**`ruzic` Casimir Ruzic, 55, he.** Sky and tomato. Barrel chest, moustache, dungarees, dotted neckerchief. *Moves* in a glide, the mop is a partner. *Voice* deep, sung more than said. *Pays* in small coins. *Comes* Tuesday and Saturday 18:15. *Buys* scouring powder, eggs, honey. **Joy** `clean`. **Grudge** `dirty`.
*1* His flatmate writes tidy notes and eats his cheese. They have never met awake. *3* He had one evening on a big stage, nineteen years ago. He opened his mouth and nothing came. *5* (thread 3) At the long table it comes. *After* no song stops in the middle any more.
*Asks* a floor without a footprint at closing time.

**`strand` Bo Strand, 29, she.** Coral and ink. Short, red curls under a cap, striped jersey, a ring on every finger that clicks. *Moves* so fast that her coat arrives later. *Voice* bright, quick. *Pays* with the card already out. *Comes* 18:40. *Buys* soda, a bar, and whatever Nonna wrote down. **Joy** `quick(15)`. **Grudge** `queue(2)`.
*1* She knows the prices of half the shop, alphabetically. *3* Bulkhead offers her double and a badge with her name spelled right. *5* "They have a stopwatch. I beat it. They got a faster stopwatch." She stays. *After* she waits for Pia at the door, slowly, arm in arm.
*Asks* five things on Nonna's list, all in stock on one day.

**`teo` Teo Marr, 17, he.** Soot and butter. Thin, a jacket from the lost property, rope for a belt, quick eyes. *Moves* along walls, never in the middle of an aisle. *Voice* light, careful. *Pays* in small coins, or not at all: he is the magpie of `content.md` D before he is a regular. *Comes* late, 18:20. *Buys* bread, chocolate, sardines. **Joy** `greeted`. **Grudge** `watched`.
*1* Where a bar of chocolate stood, five cents lie on the shelf. *3* Net shed number three. It is warm if you know which nets. *5* (thread 4) Eleven letters. He reads one a day, so that it lasts. *After* he walks in the middle of the aisle.
*Asks* nothing. Being greeted three times without being watched is the request; the card only says so afterwards.

**`haddad` Samir Haddad, 38, he.** Milk and sea. Soft, flour in the eyebrows, quilted jacket, slippers by mistake. *Moves* asleep, except the hands. *Voice* warm, yawns. *Pays* with notes. *Comes* 08:10, his evening. *Buys* cheese, mustard, milk. **Joy** `queue(0)`. **Grudge** loud radio before nine.
*1* "Good night." It is eight in the morning. *3* He and Devika share one cup of tea a day: her first, his last. *5* Hanne gives him a jar called Walter. He carries it home under his jacket like a child. *After* he smells of bread. Slippers on purpose.
*Asks* cheese and mustard in one glance.

**`tamm` Iris Tamm, 21, she.** Lilac and oat. Big round glasses, dungaree dress, ink on her fingers, a book open. *Moves* past, stops, comes back, turns one tin. *Voice* light, exact. *Pays* exactly. *Comes* 13:15. *Buys* macaroni, tea, batteries. **Joy** `rows`. **Grudge** a crooked one.
*1* She apologises to the tins. *3* She studies the stars. Nothing up there is in a row either; it helps to know. *5* From the gallery of a lighthouse one can see all of it. Edda needs somebody for the bucket. *After* soot on the glasses, and a second key.
*Asks* every row in the shop faced up at one moment.

**`pell` Gus Pell, 60, he.** Walnut and steel. Wide, leather waistcoat, cap worn shiny, hands like shovels. *Moves* slowly and never stops. *Voice* deep, unhurried. *Pays* with notes and does not count. *Comes* Monday and Thursday at opening. *Buys* potatoes, tea, salami. **Joy** `low(cooking vegetables)`: things that belong on the ground. **Grudge** `moved`.
*1* He goes to the quay at five every morning. No ships. "Somebody ought to be there." *3* He has unloaded everything this town is made of. The lens of the lighthouse too: one crate, fourteen men, no scratch. *5* A ship. He is there. *After* his cap has a rope-burn, a new one.
*Asks* potatoes at the bottom, near the door.

**`faro` Mina Faro, 42, she.** Paper and tomato. Crisp white coat, black hair under a folded cap, a knife roll under the arm. *Moves* on quick heels. *Voice* bright, dry. *Pays* with a card. *Comes* 08:50. *Buys* mustard, bread, wrapping paper. **Joy** `clean`. **Grudge** the smell of fish near bread.
*1* She slices ham you can read through. She carries a page of the Gull to prove it. *3* Eleven generations of fishermen, and her. *5* (thread 12) It was always a ham knife. "He knew. He never said." *After* the roll has one more pocket.
*Asks* ham, bread and mustard within three steps.

**`mayblow` Hattie Mayblow, 35, she.** Leaf and blush. Smock with pockets full of labels, a twig in the hair, gumboots, a pot under the arm. *Moves* from window to window and turns things to the light. *Voice* soft; the plants first. *Pays* with damp notes. *Comes* Wednesday 14:00. *Buys* string, water, biscuits. **Joy** `plant` in good light. **Grudge** a plant in a dark corner.
*1* She talks to the fern. The fern is told to say hello to you. *3* People leave. Plants only drop leaves. *5* She asks you a question, and waits for the answer. *After* she looks up when the bell rings.
*Asks* a plant where the morning sun falls.

**`lysak` Viktor Lysak, 50, he.** Navy and steel. Narrow, long coat, a torch, soft shoes: nobody hears him come. *Moves* on a round, checks doors. *Voice* dry, low. *Pays* exactly. *Comes* last, 18:50. *Buys* coffee, batteries, cough drops, somebody else's cheese. **Joy** no blind corner. **Grudge** `dark`.
*1* "You left the lamp on in the back last night. Twenty past nine." *3* (thread 5) He was night watchman at Bulkhead. A van of bread a night. He held a door, and they closed it behind him. *5* (thread 11) He meets Casimir at your till. "You are shorter than your handwriting." *After* they come together, one of them yawning.
*Asks* no corner that neither you nor a mirror can see.

**`vane` Cordelia Vane, 49, she.** Bulk blue and hazard, later plum and oat. A suit cut like a building, hair the wind does not touch, an umbrella that is never open. *Moves* in a straight line; later she takes turns. *Voice* dry, cool. *Pays* with a card; the last time in coins. *Comes* when she likes. *Buys* one packet of breakfast tea. **Joy** `atEye(tea)`. **Grudge** small talk.
*1* She puts a tin straight before she notices what her hand is doing. *3* (thread 7) A shop, two steps down, a bell on a spring. She was nineteen when the other side won, and joined it. *5* She brings the bell. *After* your door has a different note.
*Asks* nothing. She offers.

### People who bring goods

**`brandt` Ivo Brandt, 57, he.** Sea and soot. Square, no neck, boiler suit, tool belt, a pencil behind the ear, eyebrows like brushes. *Moves* round cables like round dogs. *Voice* deep, grumbles. *Pays* with notes. *Comes* Tuesday 11:00. *Buys* batteries, bulbs, sardines. **Joy** no lamp burning that nobody needs. **Grudge** a flicker.
*1* He has unplugged your till to look at it. It had it coming. *3* He switched the street off, house by house. It was his job that week. *5* (thread 10) The biscuit tin. "You say which one is next." *After* the tin is on your counter, and lighter with every lamp.
*Asks* one day with a small electricity bill.

**`tibbet` Hanne Tibbet, 72, she.** Sky and pine. Small, round, floury dress, cardigan one button off, a basket with a cloth over a jar. *Moves* in little steps and stops to smell. *Voice* old, high, warm. *Pays* with coins from a paper roll. *Comes* 09:10. *Buys* flour, salt, butter. **Joy** `bread`. **Grudge** sliced loaves from a factory.
*1* The jar is forty-six years old. It is called Walter and must be fed. *3* She has not lit the oven since Johan. His chalk is still on the door: times, degrees, a heart. *5* She lights it. The chalk stays. Samir gets a key. *After* her cardigan is buttoned right.
*Asks* flour, salt and butter within one step.

**`perlman` Otto Perlman, 64, he.** Milk and berry. Round, cream suit, sugar on the waistcoat, sample case, a moustache like two wrapped sweets. *Moves* on tiptoe, delighted. *Voice* warm, sings his endings. *Pays* with notes and leaves a sweet. *Comes* Wednesday 15:45. *Buys* sugar, lemons, butter. **Joy** `low(sweets)`. **Grudge** `apart(chocolate, soap)` broken.
*1* "And? How is it?" He listens to the answer with his whole face. *3* (thread 13) A fever, two years ago. He makes them all from memory. *5* Kat says when, Kit says why. A new sweet for five cents. It is called Small Change. *After* the twins' names stand on the tin.
*Asks* chocolate where a child sees it first.

**`grieve` Ida Grieve, 54, she.** Ink and butter. Trench coat, a grey streak, a pencil behind each ear, a bag of papers. *Moves* sideways, writing. *Voice* bright, all questions. *Pays* with coins from the paper round. *Comes* 08:20. *Buys* coffee, paper, plasters. **Joy** something changed since yesterday. **Grudge** not `greeted`.
*1* She asks three questions and answers two. *3* The Gull printed what Bulkhead pays its farmers. Since then it has no advertisements and she delivers it herself. *5* "Tomorrow isn't difficult. I know everybody." Page one is about the street. *After* the bag has a new strap: advertisements.
*Asks* one honest answer. Both possible answers are printed.

**`pecklow` Agnes Pecklow, 45, she.** Moss and clay. Weathered, a long plait, waxed jacket, mud, an egg in each pocket. *Moves* in long strides; sleeps standing. *Voice* warm, slow. *Pays* with muddy notes. *Comes* 08:05 with the truck, or Friday. *Buys* tea, oats, batteries. **Joy** produce lit and watered. **Grudge** `waste`.
*1* Up since four. She has a nap beside the tins, upright. *3* Bulkhead takes only straight carrots. She has a barn of interesting ones. *5* The interesting ones sell out. One of them is named after you. *After* she is awake.
*Asks* a week in which nothing fresh is thrown away.

**`moreau` Fizz Moreau, 36, he.** Coral and teal. Orange boiler suit, goggles on the forehead, sticky fingers, a crate that clinks. *Moves* and rings. *Voice* light, in a hurry. *Pays* partly in bottles. *Comes* Thursday 16:00. *Buys* lemons, sugar, ginger, plasters. **Joy** cold drinks that are cold. **Grudge** old soda.
*1* Something goes off in the garage at night. It is always the ginger. *3* One can hear it on the radio. Nadia calls it weather. *5* A new flavour. The name is up to you. *After* both eyebrows.
*Asks* twenty empty bottles back.

**`ferrante` Pia Ferrante, 76, she.** Ink and butter. Tiny, black dress, an apron with lemons, a wooden spoon in the handbag. *Moves* slowly and takes your arm. *Voice* old, high, loud for other people's ears. *Pays* by handing over the purse: "Take what it costs." *Comes* 10:40. *Buys* tomatoes, pasta, onions, cheese. **Joy** `near(pasta, sauces)`. **Grudge** sugar beside the sauce.
*1* You are thin. This will be dealt with. *3* The recipe has never been written down. She no longer sees when it is done; she smells it. *5* Bo writes it down at your till, for once slowly. It says "until it is right" four times. *After* Bo's handwriting on the label.
*Asks* pasta beside the sauce, for a week.

**`lund` Tove Lund, 51, she.** Blush and sea. Pink hands, rubber apron, hair in a scarf like a parcel, cleaner than anybody. *Moves* briskly. *Voice* bright, practical. *Pays* with a card. *Comes* Friday 09:20. *Buys* oil, salt, biscuits. **Joy** `clean`. **Grudge** `clash`: nobody knows better what soap does to tea.
*1* Her husband has polished the letter box away. *3* If that ferry does not sail soon she will have no door handles left. *5* It sails. The house is quiet. She buys him something he can polish at sea. *After* she comes on Sundays too, to talk.
*Asks* soap nowhere near anything one eats.

**`aune` Nils Aune, 59, he.** Lamp and navy. Oilskin trousers, thick jumper, mended elbows, a scale in the beard. *Moves* with legs apart. *Voice* deep, hoarse. *Pays* with wet notes. *Comes* 11:05, after landing. *Buys* coffee, salt, matches. **Joy** `bench`. **Grudge** `atEye(tinned fish)`: coffins.
*1* People leave a gap behind him in the queue. He thinks it is manners. *3* Their father left him the knife. It is no good for fish. He has not told Mina. *5* (thread 12) He puts it on the counter between them. *After* he cuts with a cheap one, and better.
*Asks* a bench he may sit on.

**`demir` Dr Yusuf Demir, 48, he.** Milk and moss. White coat under a camel coat, kind eyebrows, a paper bag for somebody. *Moves* from person to person. *Voice* warm, low. *Pays* with a card. *Comes* 18:00. *Buys* tea, honey, plasters. **Joy** `greeted`. **Grudge** medicine under one metre.
*1* His was the longest queue in town: he listened. Now there is a machine with a ticket. *3* Every Sunday evening he hides Percival's stamp. *5* Somebody asks how *he* is. He sits down. *After* he answers.
*Asks* cough drops where one finds them without asking.

**`rao` Devika Rao, 40, she.** Teal and brass. Long coat, one neat braid, a silver teaspoon on a ribbon. *Moves* nose first, unhurried. *Voice* warm, precise. *Pays* exactly. *Comes* Tuesday 09:40. *Buys* tea, lemons, milk. **Joy** tea `apart` from everything that smells. **Grudge** tea beside coffee.
*1* She tastes everything twice: once for what it is, once for what it was. *3* (thread 7) Her father made a blend for one shop, inland. The note only says "two steps down". *5* Somebody in a grey-blue suit drinks it and says nothing for a long time. *After* it is on your shelf: Two Steps Down.
*Asks* tea three metres from the soap.

**`tolvey` Ruben Tolvey, 62, he.** Oat and butter. Long, pale, knitted cap, a cheese iron in the breast pocket. *Moves* as if something were asleep. *Voice* whispers. *Pays* exactly. *Comes* 14:20. *Buys* salt, crackers, radishes. **Joy** `radio(quiet)`. **Grudge** noise.
*1* He whispers to the wheels. They have heard worse. *3* One wheel is fourteen years old. He will cut it when his daughter comes home. *5* She will not come. So he puts it on the first ferry and goes himself (lamp 9 or later). *After* a postcard, and a smaller wheel, for next time.
*Asks* one quiet hour.

**`sorel` Brother Sorel, 67, he.** Walnut and lamp. Habit with patches, a straw hat with a folded veil, sandals with socks. *Moves* and apologises to insects. *Voice* old, low, cannot stop. *Pays* in honey, then in coins. *Comes* Saturday 11:30. *Buys* sugar, candles, oats. **Joy** flowers in the shop. **Grudge** cheap honey in front.
*1* He has taken a vow of silence. He would like to explain it. *3* There were eleven brothers. The bees still come to evening prayers. *5* One whole visit without a word. He is not sad: the swarm sits on your sign, and one must not wake it. *After* two novices, nine years old, with nets.
*Asks* a flower for the bees by the door.

### People who give tools, looks and perks

**`thrupp` Commodore Basil Thrupp, 74, he.** Navy and tomato. Blazer with too many buttons, a medal, a cane that points. *Moves* on inspection. *Voice* old, low, barks. *Pays* with a note and counts the change. *Comes* Monday 11:00 with a letter. *Buys* marmalade, tea, mackerel. **Joy** last week's complaint has been seen to. **Grudge** it has not.
His numbered letter every Monday names **the worst thing he truly saw** (longest queue, darkest corner, dirtiest patch, emptiest shelf): advice in a bad temper.
*1* Complaint no. 212. *3* The Ternsea Model Boat Club, 1953. Three members, one commodore. *5* (thread 8) The last one: there is nothing to complain about, which is most irregular. Yours, with thanks. *After* the letters go on. They praise, furiously.
*Asks* the thing in his letter, by next Monday.

**`kit` Kit Barlow, 9, he,** and **`kat` Kat Barlow, 9, she.** Butter and sea, the same two striped jumpers, worn in turns. A gap in the teeth, stones in the pockets; Kat has plaits and a book of answers. *Move* at a run, stop, run. *Voice* child. *Pay* together, in five-cent coins. *Come* 15:35. *Buy* sweets, the comic. **Joy** `low(sweets)`. **Grudge** anything they may not touch.
*1* "Why are tins round?" "So they can come home by themselves." *3* Their mother is on the ice ship until the ice says otherwise. There is one sweet in every letter. *5* Kit draws a map of everything grown-ups do not see. Kat writes down three things that belong together. *After* the map is on the corkboard, with corrections.
*Ask* Kit: something at the height of his nose. Kat: two things side by side that nobody has tried.

**`kask` Constable Aino Kask, 39, she.** Sea and milk. A pressed uniform, cap under the arm, a notebook with flowers in it. *Moves* at a measured pace and gives way to everybody. *Voice* light, polite. *Pays* exactly and says thank you for it. *Comes* 10:00 and passes at 17:00. *Buys* tea, oranges, bread. **Joy** nothing stolen since her last visit. **Grudge** a blind corner.
*1* Four tickets in nine years. She apologised for three. *3* (thread 5) "Nothing seen. Weather clear." *5* (thread 9) The investigation into the flower pots will take some time. *After* she waters one, when nobody looks.
*Asks* a place from which one can see the door and the sweets.

**`tran` Linh Tran, 65, she.** Moss and mustard. Small, wide straw hat, quilted jacket, shears in the belt. *Moves* lightly and sees every weed. *Voice* old, high, sparing. *Pays* in small coins. *Comes* Wednesday and Sunday 09:15. *Buys* tea, eggs, rice. **Joy** a plant that was watered. **Grudge** flowers left to die in a bucket.
*1* There is a pot under the lamp outside. She has not seen it. *3* There is one under every lamp now. She has not seen those either. *5* At dawn you meet her with a watering can. "Don't tell the constable." *After* one stands on your step, and nobody hides it.
*Asks* water for the plant, three days running.

**`eide` Rolf Eide, 56, he.** Pine and bottle. Sawdust, leather apron, a folding rule in the leg pocket, a beard like a brush. *Moves* in measured steps. *Voice* deep, one word at a time. *Pays* exactly. *Comes* Friday 12:40. *Buys* coffee, candles, matches. **Joy** all furniture in line. **Grudge** a shelf that wobbles, or stands askew.
*1* "Hm." *3* "Table." There is one in his workshop with three legs. He began it for his wife. *5* A whole sentence: "Aino laid for three again, and it was all right." *After* the table has four legs and stands in his window.
*Asks* a wooden shelf for something that deserves it.

**`bell` Nadia Bell, 34, she.** Lamp and plum. Headphones round the neck, flared trousers, loud shirt, a reel of tape. *Moves* to a beat. *Voice* bright, made for the evening. *Pays* with a card. *Comes* 13:40. *Buys* coffee, cough drops, crisps. **Joy** `radio(on)`. **Grudge** `radio(off)`.
*1* She knows your shop by ear: bell, belt, a fridge in B flat. *3* The station has eleven listeners. She knows them by name. *5* Forty-nine. On Fridays she reads out the town's shopping list. *After* your shop is on the air, in the background.
*Asks* her station on your radio for a whole day.

**`thorne` Percival Thorne, 53, he.** Steel and plum. A narrow suit, sleeve garters, a stamp in a leather case, a hat a size too big. *Moves* as if he carried something full. *Voice* dry, gentle. *Pays* exactly, with a receipt. *Comes* 12:20. *Buys* shortbread, milk, paper. **Joy** no price raised since last week. **Grudge** a raised one.
*1* "Regrettably" is his most used word. He regrets it. *3* The stamp says REFUSED. He takes it home at weekends so that nobody else can use it. *5* It is gone. He is dreadfully sorry, he says, and smiles. *After* the leather case holds sandwiches.
*Asks* a week in which the shop earns more than it spends.

**`adeyemi` Grace Adeyemi, 46, she.** Tomato and sky. Broad shoulders, wool hat over wet hair, a towel round the neck, a wheelchair in red enamel with the number 7. *Moves* faster than anybody and brakes with style. *Voice* warm, laughing. *Pays* with notes. *Comes* 08:15 from the harbour. *Buys* oranges, oats, cocoa. **Joy** `width(1.2)` to every shelf. **Grudge** something she wants above 1.4 m.
*1* She swims in the harbour every morning. It has four degrees. "Refreshing." *3* Seven medals and one sea. She prefers the sea: nobody measures it. *5* She teaches. The first pupil lives in a net shed and cannot swim. *After* two wet heads at a quarter past eight.
*Asks* one day without anything she cannot reach.

**`dray` Perpetua Dray, 69, she.** Oat and berry. Layers of cardigans with other people's hair on them, one earring, tins in every pocket. *Moves* bent, looks under shelves. *Voice* old, high, calls. *Pays* in small coins. *Comes* 17:15. *Buys* cat food, milk, sardines. **Joy** `cat`. **Grudge** no milk.
*1* "Have you seen Admiral?" *3* Admiral is not lost. Admiral has four homes. *5* He has chosen a fifth, with a window. She is not sad. She only wants him to know the way. *After* she brings his cushion.
*Asks* a sunny place on the floor that nobody walks through.

**`finch` Calla Finch, 31, she.** Coral and leaf. Dungarees with every colour on them, brushes in the hair, one orange shoe and one green. *Moves* backwards, to look. *Voice* light, dry. *Pays* with notes that have paint on them. *Comes* 16:50. *Buys* soap, bread, tea. **Joy** a freshly painted front or wall. **Grudge** Bulkhead's flyer in sight.
*1* She has left your shop backwards and walked into Mr Wren. *3* The big yellow sign on the ring road is hers. It was winter. It is very well painted. *5* (thread 14) One night it has a question mark. *After* yellow on her shoes. She does not wipe it off.
*Asks* a colour that is not grey, anywhere.

**`sato` Emil Sato, 43, he.** Steel and clay. Grey cardigan, soft hat, a camera, a light meter, a folded tripod. *Moves* rarely. *Voice* low, gentle. *Pays* exactly. *Comes* 18:30, for the light. *Buys* batteries, coffee, paper. **Joy** a lit display at dusk. **Grudge** flat light.
*1* He photographs the closed shops, one a day. *3* He never gets anybody into a picture. He did a wedding once: there is a very fine one of the chairs. *5* All of you in front of the shop. He is in it too. He used the timer. *After* people in the posters.
*Asks* one good picture of light at half past six.

## 4. Requests

One in a life is written above; more come from the same kinds, at most one at a time per person and three in the town. A request is a sentence, a kind, a value and a last day. Keeping it: a stamp. Missing it: they say it does not matter.

| Kind | Kept when |
|---|---|
| `stock(product, n, day)` | that many can be bought on that day |
| `keep(product, n, day)` | set aside under the counter until then |
| `place(group, rule)` | a rule of section 2 holds at their next visit |
| `hold(rule, days)` | a rule holds on so many days running |
| `open_by(hour, days)`, `lamp_on(place, days)` | the sign, the light |
| `floor(rule)` | clean, clear, wide enough, no carton |
| `serve(rule, visits)` | neat, quick, greeted |
| `own(furniture or upgrade)` | the shop has it, where they can use it |
| `answer(choice)` | the player chooses |

## 5. For whoever writes their lines

- Read the entry, then forget the plot. Write what this person would say while looking for their purse.
- Nobody tells their own thread in one go, nobody uses the words of this book.
- Each has one habit of speech and at most one word that is theirs ("regrettably", "Hm.", announcing stops). A reader should guess who speaks without a name.
- Sad things are said while doing something else. Funny things are said seriously.
- Facts that must agree everywhere: forty blue cups, route 4, 112 steps, 48 spoons and one, 35 cents, eleven letters, complaint no. 212 on the first Monday, a jar called Walter aged 46, a wheel aged 14, eleven listeners, two steps down.
