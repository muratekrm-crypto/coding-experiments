# Final Offer: research

What makes roguelike deckbuilders and shop/haggling games work, where they lose people, and what we do about it.
Written before the design. `docs/design.md` points back to the rules in part 6 (R1 to R20).

## How to read this

- **Sources say** = a named article, developer or player said it; there is a link.
- **We infer** = our own conclusion. No source is to blame for it.
- **Steam reviews.** We read about 40 top-rated negative and 40 top-rated positive English reviews for each of 30 games (fewer where fewer exist), taken from each game's Steam community page on 23 December 2026. That tells us *what* people say, not *how many*: the lists are Steam's "top rated" order, not a random sample. Hours in brackets are the reviewer's total hours on record. Quotes are verbatim, spelling included.
- **What we take:** lessons only. No names, art, text or sound from other games or real brands go into ours.

Review links follow one pattern: `https://steamcommunity.com/app/<id>/negativereviews/?browsefilter=toprated` (or `positivereviews`).

| Game | Review pages | Game | Review pages |
|---|---|---|---|
| Balatro | [neg](https://steamcommunity.com/app/2379780/negativereviews/?browsefilter=toprated) · [pos](https://steamcommunity.com/app/2379780/positivereviews/?browsefilter=toprated) | Slay the Spire | [neg](https://steamcommunity.com/app/646570/negativereviews/?browsefilter=toprated) · [pos](https://steamcommunity.com/app/646570/positivereviews/?browsefilter=toprated) |
| Slay the Spire 2 | [neg](https://steamcommunity.com/app/2868840/negativereviews/?browsefilter=toprated) | Monster Train / 2 | [neg](https://steamcommunity.com/app/1102190/negativereviews/?browsefilter=toprated) · [neg 2](https://steamcommunity.com/app/2742830/negativereviews/?browsefilter=toprated) |
| Griftlands | [neg](https://steamcommunity.com/app/601840/negativereviews/?browsefilter=toprated) · [pos](https://steamcommunity.com/app/601840/positivereviews/?browsefilter=toprated) | Potionomics | [neg](https://steamcommunity.com/app/1874490/negativereviews/?browsefilter=toprated) · [pos](https://steamcommunity.com/app/1874490/positivereviews/?browsefilter=toprated) |
| Insider Trading | [neg](https://steamcommunity.com/app/3166810/negativereviews/?browsefilter=toprated) · [pos](https://steamcommunity.com/app/3166810/positivereviews/?browsefilter=toprated) | Dealer's Life 1 / 2 / Legend | [1](https://steamcommunity.com/app/982270/negativereviews/?browsefilter=toprated) · [2](https://steamcommunity.com/app/1343670/negativereviews/?browsefilter=toprated) · [Legend](https://steamcommunity.com/app/2185030/negativereviews/?browsefilter=toprated) |
| Recettear | [neg](https://steamcommunity.com/app/70400/negativereviews/?browsefilter=toprated) · [pos](https://steamcommunity.com/app/70400/positivereviews/?browsefilter=toprated) | Moonlighter 2 | [neg](https://steamcommunity.com/app/2350790/negativereviews/?browsefilter=toprated) |
| Signs of the Sojourner | [neg](https://steamcommunity.com/app/1058690/negativereviews/?browsefilter=toprated) · [pos](https://steamcommunity.com/app/1058690/positivereviews/?browsefilter=toprated) | Merchant of the Six Kingdoms | [neg](https://steamcommunity.com/app/2274480/negativereviews/?browsefilter=toprated) · [pos](https://steamcommunity.com/app/2274480/positivereviews/?browsefilter=toprated) |
| CloverPit | [neg](https://steamcommunity.com/app/3314790/negativereviews/?browsefilter=toprated) · [pos](https://steamcommunity.com/app/3314790/positivereviews/?browsefilter=toprated) | Luck be a Landlord | [neg](https://steamcommunity.com/app/1404850/negativereviews/?browsefilter=toprated) · [pos](https://steamcommunity.com/app/1404850/positivereviews/?browsefilter=toprated) |
| Ballionaire | [neg](https://steamcommunity.com/app/2667120/negativereviews/?browsefilter=toprated) · [pos](https://steamcommunity.com/app/2667120/positivereviews/?browsefilter=toprated) | Nubby's Number Factory | [neg](https://steamcommunity.com/app/3191030/negativereviews/?browsefilter=toprated) · [pos](https://steamcommunity.com/app/3191030/positivereviews/?browsefilter=toprated) |
| Dungeons & Degenerate Gamblers | [neg](https://steamcommunity.com/app/2400510/negativereviews/?browsefilter=toprated) · [pos](https://steamcommunity.com/app/2400510/positivereviews/?browsefilter=toprated) | Wildfrost | [neg](https://steamcommunity.com/app/1811990/negativereviews/?browsefilter=toprated) · [pos](https://steamcommunity.com/app/1811990/positivereviews/?browsefilter=toprated) |
| Breachway | [neg](https://steamcommunity.com/app/2118810/negativereviews/?browsefilter=toprated) | Zoeti | [neg](https://steamcommunity.com/app/1434540/negativereviews/?browsefilter=toprated) · [pos](https://steamcommunity.com/app/1434540/positivereviews/?browsefilter=toprated) |
| Roguebook | [neg](https://steamcommunity.com/app/1076200/negativereviews/?browsefilter=toprated) · [pos](https://steamcommunity.com/app/1076200/positivereviews/?browsefilter=toprated) | Cobalt Core | [neg](https://steamcommunity.com/app/2179850/negativereviews/?browsefilter=toprated) · [pos](https://steamcommunity.com/app/2179850/positivereviews/?browsefilter=toprated) |
| StarVaders | [neg](https://steamcommunity.com/app/2097570/negativereviews/?browsefilter=toprated) · [pos](https://steamcommunity.com/app/2097570/positivereviews/?browsefilter=toprated) | Inscryption | [neg](https://steamcommunity.com/app/1092790/negativereviews/?browsefilter=toprated) · [pos](https://steamcommunity.com/app/1092790/positivereviews/?browsefilter=toprated) |
| Goblin Sushi | [pos](https://steamcommunity.com/app/3734290/positivereviews/?browsefilter=toprated) | The Bazaar | [pos](https://steamcommunity.com/app/1617400/positivereviews/?browsefilter=toprated) |
| Raccoons to Riches | [pos](https://steamcommunity.com/app/3778620/positivereviews/?browsefilter=toprated) | Probably Stolen | [pos](https://steamcommunity.com/app/4348910/positivereviews/?browsefilter=toprated) |

---

## 1. What hooks players in the first run, and what makes them say "one more run"

**Sources say**

- **An idea you get at a glance, then a decision straight away.** Slay the Spire's fans praise that it is "very easy to understand, and yet that betrays its considerable depth" (924.9 h). Luck be a Landlord: "right from the start, it's all about making decisions and adding cool stuff" (37.2 h). StarVaders: "how quickly you can 'find the fun' in the very first run" (47.6 h).
- **Something silly explodes in run one.** Monster Train 2: "The crazy combos are back! Easy thumbs up" (17.7 h). Ballionaire: "It does exactly what you want it to do and then the screen explodes. Perfect" (9.2 h).
- **Feedback that sings.** [The A.V. Club on Balatro](https://www.avclub.com/balatro-hones-the-art-of-making-numbers-go-up): "base chips are added with a satisfying click, followed by an ascending ring for the multipliers, each consecutive effect … slightly increasing the pitch and speed of the process as its builds into a breakneck, euphoric crescendo." Its designer first hated the burning-score idea, then found it "[fit perfectly](https://localthunk.com/blog/balatro-timeline-3aarh)".
- **The session is the right size.** Balatro's runs are "long enough to create compounding decisions but short enough to let you see the fruits … in a single sitting" ([A.V. Club](https://www.avclub.com/balatro-hones-the-art-of-making-numbers-go-up)). StarVaders: "a good length at 20-45m" (10.7 h). Cobalt Core: "right around the sweet spot of an hour" (99.0 h).
- **A near miss that feels like your own.** Slay the Spire 2 (62.1 h) describes the loop best: "Start run. Get good cards. Feel unstoppable. Die to something stupid. Sit there for 10 seconds. Start another run." CloverPit: "Every run feels like you're this close to cracking it" (7.5 h).
- **Something to cross off.** Balatro's stakes were added as "a super cool way to add difficulty and give players a sort of checklist to work through" ([LocalThunk](https://localthunk.com/blog/balatro-timeline-3aarh)). Every Slay the Spire run, won or lost, [pays unlock points](https://en.wikipedia.org/wiki/Slay_the_Spire).
- **The pull breaks when a loss teaches nothing.** Wildfrost at launch "doesn't give you that 'one more run' feeling when you lose" (3.4 h): "there is no 'you are doing poorly' feedback, you just die" (6.6 h).

**We infer**

- The first ten minutes need, in this order: one rule you can say in a sentence, one laugh, one choice that matters, one number that jumps further than expected.
- "One more run" is a *regret* with a plan attached. So the end of a run must show the turning point ("40 coins short; she walked at ×3") and hand over something new to try.

## 2. How combos, difficulty and unlocks are paced

**Sources say**

- **Builds must arrive early.** Breachway: "they come online slowly" (9.5 h). Wildfrost: "The areas are far too short" (12.5 h). Slay the Spire's critics want the deck that hums more often than "maybe one run in 10" (43.3 h). But Monster Train is also criticised for ending as soon as the deck is good: "It feels sad at first to be kicked out of a smooth run" (23.0 h).
- **Flat balance bores.** Cobalt Core: "very well balanced to the point of it being an issue" (12.5 h); "The power curve is always quite flat" (6.5 h). Monster Train is loved because "the degree to which the game allows you to break the mechanics is absurd" (225.5 h).
- **A won run must not drag.** Nubby: "the game is secured, but you have to go through the motions" (15.5 h). Ballionaire: "you spend 10-20 minutes on 4x speed on a single drop" (18.0 h).
- **The most repeated complaint of all: unlocks that make you weaker.** CloverPit "Unlocking stuff feels like a de-buff" (5.5 h); Ballionaire "strongly incentivized to NOT UNLOCK ANYTHING" (24.1 h); Monster Train "the more you unlock, the weaker you actually get" (15.5 h); the same in Wildfrost, Zoeti, Luck be a Landlord and both Spires. The praised cure is StarVaders': "Instead of diluting the card pool … you unlock synergistic bundles" (43.5 h).
- **Harder should mean different.** Slay the Spire 2 on cuts to gold: "it doesn't ask the player to make better decisions … it just reduces the number of possible decisions" (90.0 h). StarVaders done right: "it actually gets wackier, unpredictable and more fun" (18.8 h). Monster Train's 25 ranks one by one: a grind (28.9 h); ten more distinct ranks in the sequel: praised (933.8 h).
- **Lead with your best.** StarVaders: "S-tier characters are gated behind F-tier characters" (10.3 h).
- **A small, universal luck-fixer is the best-liked fix for bad draws.** StarVaders' tokens: "reroll for anything … takes out some of the randomness and adding a light risk reward decision" (9.2 h, 25.6 h).
- **Balatro holds back 45 of 150 jokers** behind unlocks ([guide](https://dood.gg/en/balatro/guides/unlock-guide/)); its runs last about 30 to 60 minutes ([comparison](https://www.thegamer.com/balatro-vs-slay-the-spire-comparison-which-game-is-better/)).

**We infer**

- Keep the pool the *same size* however much is unlocked: each run draws a few themes out of all the themes you own.
- A build should have an identity by the third or fourth customer and its first silly moment by the end of the first evening.
- Cap *time*, never power: finite haggles, tallies that speed up, and an in-world ending for endless loops.

## 3. Why people quit, refund or complain

**Sources say**

1. **Death decided by luck, made worse by length.** Slay the Spire: "I don't mind losing a 15 minute run … But to roll poorly one time 100 minutes into a run and lose there with no way out? That's not cool" (67.0 h). Balatro: "just into a boss that says 'no' and there's nothing you can do about it" (91.2 h).
2. **Punished for doing well.** Insider Trading, refunded: "the fact that you can lose the game by doing too good absolutely floored me" (0.9 h); "the whole mechanic of 'do not drive the price too high' just sucks" (1.5 h). Wildfrost turns your winning deck into the next final boss: "activerly punishing you for having created a fun and powerful built" (7.7 h).
3. **No warning.** Wildfrost: "It is NOT fun to lose a team you loved, with zero warning you were about to walk off a cliff" (34.2 h). Nubby: "The best roguelikes are the ones where you can see a loss coming from far away" (13.9 h).
4. **"Why did that happen?"** Dungeons & Degenerate Gamblers: "why did I burst? how did I win that?" (31.9 h). Griftlands: "bombarded with unexpected keywords … very confusing initial play sessions" (9.4 h). Monster Train 2: "there's too many keywords" (23.0 h).
5. **Hard counters.** Monster Train 2: "not fun when your build is just hard countered by an encounter and there's nothing you can do" (30.5 h). Zoeti: "not knowing the one boss mechanic made my build just doomed" (23.0 h).
6. **Slowness.** Roguebook: "an hour and a half when it could be done in less than 30 minutes if the animations weren't so awful" (12.7 h). CloverPit: "3 animations that are 2 seconds long … it adds up" (9.2 h). Duels without an end: "playing against the bouncer for an hour" (Dungeons & Degenerate Gamblers, 1.6 h, refunded).
7. **Bad writing, fast.** Zoeti: "The dialogue is so horrifically bad that I only got 15 minutes into the game before quitting forever" (0.3 h). Dealer's Life 2: "It's not just meme humor, it's DATED meme humor" (9.2 h). Monster Train 2's fans: "Skip the story" (139.0 h).
8. **One track, or one noise, forever.** Insider Trading: "just one song in the background the entire time" (6.6 h). Dungeons & Degenerate Gamblers: "they make an annoying chip scratching noise … It made me mute the game" (5.3 h).
9. **Lost saves.** Roguebook: "save gets corrupted mid run" (50.4 h).
10. **It looks cheap.** Goblin Sushi "feels a lot like a Mobile Game" (2.5 h); Monster Train "looks like a mobile game" (21.3 h). When players suspect careless generated assets they read the whole game as [unfinished](https://vgtimes.com/articles/177702-ai-in-steam-games-when-players-forgive-it.html).

**Selling and haggling games have their own list**

- **One move, forever.** Recettear: "Haggling consists entirely of raising or lowering a number" (7.7 h). Dealer's Life 2: "no gameplay difference between second hour and twentieth hour" (26.9 h). [PC Gamer](https://www.pcgamer.com/i-wish-every-shop-sim-made-ruthless-capitalism-this-relaxing/) calls Recettear-style price guessing "pretty repetitive and limiting".
- **A known right price.** Recettear: "they tell you exactly how to beat the game in the tutorial - 125% for selling" (5.5 h). Moonlighter 2: "after you find out good prices for each item the shop phase gets very boring" (28.6 h).
- **A game that rewards the timid sale.** Recettear: "you would think the goal is to maximize profit of each sale, but it actually isn't" (12.9 h).
- **Sales that cannot fail.** Moonlighter 2: "I cant say I ever had a 'bad day'. Everything will sell eventually" (23.6 h).
- **Customers who are only numbers, or who forget you.** Dealer's Life 2: "there's no relationships with the customers at all" (15.2 h). Six Kingdoms: "You can have made 10000 trades with someone, and they'll treat you exactly the same" (91.7 h).
- **Junk cards that breed junk cards.** Potionomics: "10% stress means your turns are basically over" (31.7 h). Signs of the Sojourner: "The more you play, the more your deck fills with trash" (6.3 h).
- **A calendar around a haggle people like.** Potionomics: "The haggling-card system is probably the most fun part" (65.1 h), but "I wanted a relaxing shopkeep game. Instead I get a stress simulator" (6.9 h). The same rent clock is loved when a run takes 20 minutes (Goblin Sushi: "the rent is due in two minutes and you're already in too deep", 3.6 h).
- **Negotiation that is just combat with other words.** Griftlands: "effectively just another form of combat using a separate health pool" (10.2 h).

**We infer**

- The brief's own rule, "push the price up but not past the point where they leave", is the rule Insider Trading was refunded for. It has to be rebuilt so that **going too far is a scene you chose, can see and can still win**, not a slap for playing well.
- Steam refunds within two hours of play, so the haggle must be funny and tense in its first two minutes; nothing else in the game can rescue it later.

## 4. What makes these games fun to watch

**Sources say**

- **Viewers must be able to read it.** Slay the Spire's intents started as a playtest problem ("all a guessing game"). Fuzzy damage brackets were "actually worse and required more thinking!"; exact numbers made it "both easy to play and streamable" ([Rock Paper Shotgun](https://www.rockpapershotgun.com/why-revealing-all-is-the-secret-of-slay-the-spires-success)). Hades asks of every feature: "Can they tell what's going on, is it fun and exciting to watch, and can viewers imagine themselves playing?" ([PCGamesN](https://www.pcgamesn.com/streaming-game-development)).
- **Viewers want to do better.** Players "saw their favorite streamer play the game over and over again and make mistakes and die often … they'd want to see if they could do better themselves" (Anthony Giovannetti, [same article](https://www.pcgamesn.com/streaming-game-development)).
- **Suspense needs something nobody knows yet.** Balatro shows no score preview on purpose: "more fun when you set up your Rube Goldberg machine and watch it go before knowing whether or not the hand will win". The price is that the number can be worked out by hand, so some players keep a calculator open ([Game Maker's Toolkit](https://gmtk.substack.com/p/balatros-cursed-design-problem)).
- **Guillotine moments.** CloverPit sold 750,000 copies in two weeks with refunds at 6.4% against a 9.5% median; its publisher credits "guillotine-like failure moments" that are "great for drama on livestreams" and breakable combos that lead to "viral videos" ([GameDiscoverCo](https://newsletter.gamediscover.co/p/real-data-how-cloverpit-hit-750k)). The designer's trick is "to build up value on the slot machine, to keep players anticipating" ([interview](https://indiegames.wtf/interviews/cloverpit/)).
- **Runs you can retell in one breath.** "I made $2 million dollars putting pennies in my piggybank that i got from jump roping into a brick wall after my ice cubes melted…" (Ballionaire, 3.8 h). Monster Train's studio head calls them "[poggable moments](https://screenrant.com/inkbound-monster-train-mark-cooke-interview/)".
- **A person on the other side of the table.** Inscryption: "You're locked in a cabin in the woods playing cards for your life against a demented game master" (26.9 h); once that person is gone, "No more interesting gamemaster that toys with you" (4.8 h). Dungeons & Degenerate Gamblers: "nothing as satisfying as having a smug enemy standing on a 21, you pull some shenanigans, make them go bust" (27.2 h).
- **Push-your-luck works** when the risk is real, the reward is worth it, the odds are clear and there are onlookers ([Tribality](https://www.tribality.com/articles/push-your-luck-and-the-eternal-temptation-to-risk-it-all-in-board-games/), [The Dice Drop](https://thedicedrop.com/posts/mechanic-deep-dive-push-your-luck/)).
- **Streams sell these games.** Balatro's wishlists went from 183 to 28,661 in seven weeks as two streamers picked it up ([LocalThunk](https://localthunk.com/blog/balatro-timeline-3aarh)). A competent deckbuilder without "a marketable hook" sold 703 copies in its first week, its developer says ([GameDiscoverCo](https://newsletter.gamediscover.co/p/why-did-this-excellent-roguelike)).

**We infer**

- The two schools (show everything / show nothing) do not conflict if we never hide what can be calculated. **Show exactly what a play will do; get the suspense from the one thing nobody can know, the next card in the pile, and show its odds.**
- The customer's body should be the score display. If the danger is a person walking to a door, a viewer who joins mid-stream understands the stakes with the sound off.
- We need one question a whole chat can shout at once. "One more?" is that question.

## 5. The setting: what we borrow and how we treat it

**Sources say**

- **The bazaar.** The Kapalıçarşı grew from Mehmed II's first cloth hall (built from 1455/56) into some 61 covered streets and 4,000 shops ([Wikipedia](https://en.wikipedia.org/wiki/Grand_Bazaar,_Istanbul)).
- **Siftah.** The day's first sale is called *siftah*. A shopkeeper who has had theirs sends the next customer to a neighbour who has not; traders there say it is still done and brings plenty ([İstanbul Ticaret](https://istanbulticaretgazetesi.com/yuzyillarin-gelenegi-ahilik-kapalicarsida-yasiyor)).
- **Tea and leaving.** Tea is hospitality, not a contract; walking away is a normal part of the bargain, as is being called back ([guide 1](https://www.haggly.io/guides/istanbul-haggling.html), [guide 2](https://istanbul.com/blog/grand-bazaar-shopping-guide-what-buy-bargaining-tips)).
- **The handshake.** In Turkish livestock markets buyer and seller lock hands and shake, hard and repeatedly, while a go-between holds them together until a price is agreed ([Mynet](https://haber.mynet.com/kurban-pazarlarinda-pazarlikta-el-sikisma-geri-dondu-110106829573)).
- **Karagöz.** Turkish shadow theatre, on UNESCO's list since 2009: figures cut from camel or ox hide, made translucent, dyed, jointed and held on rods against a lit cotton screen. A show opens with an introductory picture that vanishes to a shrill whistle; music, riddles and tongue-twisters follow ([UNESCO](https://ich.unesco.org/en/RL/karagoz-00180), [Kültür Portalı](https://www.kulturportali.gov.tr/portal/karagoz)). The figures are coloured and see-through, not black ([Evrim Ağacı](https://evrimagaci.org/karagoz-oyunu-nedir-ozellikleri-bolumleri-ve-baslica-tipleri-nelerdir-24315)).
- **Music.** The Hicaz tetrachord steps 5, 12, 5 commas; limping (*aksak*) metres such as 9/8 are common ([Turkish makam](https://en.wikipedia.org/wiki/Turkish_makam), [CompMusic](https://compmusic.upf.edu/examples-usul-mmt)).

**We infer**

- Shadow theatre is a perfect fit: it was made for comic haggling between two people in profile, it is built from flat, jointed, coloured shapes (which code can draw well), and we found no Steam game that uses Karagöz. The existing shadow-puppet games are platformers and a fencing game with black silhouettes.
- Traditional Karagöz casts include ethnic stock types. **We do not use them.** Our customers are types of *shopper*: the one who is only looking, the one on the phone, the one who read a book about haggling. Anyone from anywhere can be one, and the joke is always one the customer could laugh at.
- No genies, flying carpets, snake charmers or "mystic East" props.

## 6. The design rules we draw

| # | Rule | Mainly because of |
|---|---|---|
| **R1** | **Overshooting is a scene, not a slap.** Going too far starts something visible and winnable. | Insider Trading, Wildfrost |
| **R2** | **Greed pays.** The bold play must be worth more than the safe one, everywhere in the economy. | Recettear |
| **R3** | **Nothing that can be calculated is hidden; suspense comes only from the next card, with odds shown.** | Slay the Spire against Balatro |
| **R4** | **No single right price and no single right rhythm.** The limit depends on this person, this moment, this deck. | Recettear, Moonlighter 2 |
| **R5** | **Every customer asks for a new *move*, not a bigger number.** | Dealer's Life, Monster Train |
| **R6** | **A loss is seen coming, happens in stages, has a last chance, and leaves you something.** | Wildfrost, Nubby, Cobalt Core |
| **R7** | **Builds explode, early and often; we never patch out the fun ones.** | Cobalt Core, CloverPit, Slay the Spire 2 |
| **R8** | **Cap time, not power.** Haggles are finite; long chains speed up; an endless loop gets an in-world ending. | Dungeons & Degenerate Gamblers, Ballionaire |
| **R9** | **Counters bend a build, never void it,** and the final buyer's habits are known from the first day. | Monster Train 2, Breachway, Zoeti |
| **R10** | **One small, universal luck-fixer** that works on every offer. | StarVaders |
| **R11** | **Unlocks arrive as whole themes and never dilute the pool.** The best shopkeeper comes first. | CloverPit, Ballionaire, StarVaders |
| **R12** | **Difficulty adds rules and mischief, not smaller numbers;** a short ladder. | Slay the Spire 2, StarVaders |
| **R13** | **Customers are the content.** They come back, remember, hold grudges and turn up in your shop. | Recettear, Six Kingdoms, Inscryption |
| **R14** | **Jokes are short reactions during play.** No cutscenes to sit through, no memes, no references, nobody's origin is the joke. | Cobalt Core against Zoeti, Dealer's Life 2 |
| **R15** | **Few keywords, one word per thing,** explained where you are looking. | Griftlands, Monster Train 2 |
| **R16** | **Junk is fuel.** If a customer gives you clutter, you can burn it, spend it or build on it. | Potionomics, Sojourner |
| **R17** | **Fast by default.** Every wait can be sped up or skipped; the player can act before an animation ends. | Roguebook, CloverPit |
| **R18** | **Several pieces of music, and no noise that repeats unchanged.** | Insider Trading, Dungeons & Degenerate Gamblers |
| **R19** | **The save is sacred.** Written after every action, survives a crash, never blocks a restart. | Roguebook |
| **R20** | **Readable from across the room.** One stage, one big number, one danger; a silhouette nobody confuses with another game. | Hades, Slay the Spire, StarVaders |

## 7. Our closest relatives, and how we differ

| Game | What it does | What players like / dislike | How ours differs |
|---|---|---|---|
| **Potionomics** (2022) | Haggling as a card duel: raise interest before patience runs out; stress cards clog your hand | Loved haggle and faces; hated calendar, stress spiral, few viable decks | The limit is a *place*, not a meter: the customer walks. No self-feeding junk. A run is one sitting |
| **Insider Trading** (2026) | Deckbuilder about pumping a price; too high and you are priced out | Loved the pump; refunded over "lose the game by doing too good" | Overshooting is where our biggest multiplier lives (R1) |
| **Griftlands** (2021) | Negotiation as a second card game with resolve and arguments | Tense, but "another form of combat", many keywords, three-hour runs | No health bars, no attack and defence; one price, one carpet, one door |
| **Dealer's Life** (2019 to 2024) | Offer and counter-offer on a number | Great first hours, one move, customers are stats | Tricks are verbs; every customer changes the rules of the conversation |
| **Recettear** (2007) | Name a price as a share of value | Beloved regulars; a solved percentage | Regulars are our lasting items; there is no percentage to know |
| **Raccoons to Riches** (2026) | Shopkeeping deckbuilder; you sell item cards; loyal customers form a second deck | Liked theme fit and absurd builds; barely known | We stage one conversation at a time, with a person who moves, talks and can be lost |
| **Dungeons & Degenerate Gamblers** (2024) | Cheating at blackjack against odd opponents | Loved smug opponents; hated endless duels and unclear effects | Finite haggles, every price change itemised |
| **Balatro** (2024) | Poker hands times jokers | The reference for feel and escalation | No hands to rank, no two-part score; the multiplier is a distance you can see |
| **Announced:** [Haggle Saga](https://store.steampowered.com/app/4698350), [Haggle Battle](https://store.steampowered.com/app/3952520), [Console Dealer](https://store.steampowered.com/app/5013510) | Card bluffing with suits in a shop sim; pawn shop with "attacks"; first-person shop | Not out or too new to judge | They are shop management games with haggles in them. Ours is the haggle, as theatre |

**What no close relative has (we searched Steam and the web and found none):**

1. **The walk is the game.** A customer's distance from the door is at once the danger, the multiplier and the joke.
2. **The people you haggle with become your build.** Win someone over and the habit you fought sits on a stool in your shop and works for you.
3. **A sale ends with a handshake you can keep shaking.** A real custom, turned into the push-your-luck finish.

Checks on the name: no Steam game is called "Final Offer" (there is an announced "Final Offer: 100% Off", about shoplifting, and a small jam game on itch.io). We keep the name; the design gives it a second meaning at the end of a run.
