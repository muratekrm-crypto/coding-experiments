# Research: why incremental games catch on, and why people leave them

Collected 2026-12-23. **[S]** marks what a source says. **[I]** marks what I infer.

How far to trust it: Steam review pages show only the first ten "top rated" reviews to a script, so
broad review sentiment comes from Vaporlens, a site that summarises Steam reviews automatically and
gives each theme a weight. Its weights are relative and vary in scale between pages. I read pages as text; I did not
watch the videos or play the games. I found refund *rates*, but no source that lists refund *reasons*.

## 1. The games

| Game | Reception | Length players report | The one-line hook |
|---|---|---|---|
| Nodebuster | 97% positive [[1]](https://www.predygames.com/en/media/articles/steam-incremental-recommendations/) | 2–7 h, often one sitting [[2]](https://vaporlens.app/app/3107330/nodebuster.md) | Hover to break squares, spend on a big tree |
| Tower Wizard | 96% [[1]](https://www.predygames.com/en/media/articles/steam-incremental-recommendations/), ~555K copies [[3]](https://appmagic.rocks/research/idle-steam-games-2026) | 3–5 h [[4]](https://vaporlens.app/app/3372980/tower_wizard.md) | Summon spirits, watch the tower grow |
| Quadrillion Carrots | 89% of 1,332 English reviews, released 3 Dec 2026 [[5]](https://store.steampowered.com/app/5152560/Quadrillion_Carrots/) | 5–12 h in visible reviews [[6]](https://steamcommunity.com/app/5152560/reviews/?browsefilter=toprated) | Pull every carrot, by hand, then by grenade |
| Shleep | 4.8/5 from 740 ratings on itch [[7]](https://bippinbits.itch.io/shleep) | 18–26 min | Count sheep to fall asleep; the dream gets strange |
| Bills Must Be Paid | 96% of 7,833 English reviews [[8]](https://store.steampowered.com/app/4421010/Bills_Must_Be_Paid/) | 3–5 h [[9]](https://steamcommunity.com/app/4421010/reviews/?browsefilter=toprated) | Smash piggy banks before the bill is due |
| Cookie Clicker | 96% [[1]](https://www.predygames.com/en/media/articles/steam-incremental-recommendations/) | endless | Click the cookie |
| (the) Gnorp Apologue | 94% [[1]](https://www.predygames.com/en/media/articles/steam-incremental-recommendations/), 120K+ sold in the first month, 3.1% refunds [[10]](https://newsletter.gamediscover.co/p/how-this-solo-dev-incremental-game) | ~10 h | Thousands of little creatures hit a rock |
| Digseum | 98% of 1,639 [[11]](https://gamesradar.com/games/puzzle/this-devs-first-steam-release-a-usd3-banger-with-3-hours-of-fun-is-now-one-of-the-highest-rated-games-of-the-past-month-at-1-639-reviews-averaging-98-percent-positive) | ~2.5 h | Dig relics, fill a museum |
| *Weak:* Incrempire | 59% [[12]](https://vaporlens.app/app/4301300/incrempire) | ~2.5 h | Genre blend with a thin skill tree |
| *Weak:* Diggin | 61% [[13]](https://vaporlens.app/app/4157430/diggin) | ~4 h | Dig down |
| *Weak:* Idle Chapel | 73% [[14]](https://vaporlens.app/app/4102010/idle_chapel) | ~3.5 h | Dark clicker with prestige |
| *Weak:* Smashing Bottles | 75% [[15]](https://vaporlens.app/app/4637870/smashing_bottles) | ~3 h | Smash bottles |

## 2. The first five minutes

- **[S]** Cookie Clicker's big object reacts to the pointer before any instruction; the first minutes are dense with rewards, which then space out [[16]](https://gamedeveloper.com/design/the-recipe-behind-cookie-clicker).
- **[S]** Its author's own explanation: "We just tapped into the core psychological appeal behind a lot of games: getting something done" [[17]](https://www.vice.com/en/article/cookie-clicker-wasnt-meant-to-be-fun-why-is-it-so-popular-8-years-later).
- **[S]** On Steam, instantly understandable hooks and loops work, and virality comes from humour and looks [[3]](https://appmagic.rocks/research/idle-steam-games-2026).
- **[S]** Bills Must Be Paid took a standard incremental and gave it strong graphics and game feel; an industry writer calls that its key innovation [[18]](https://howtomarketagame.com/2026/08/20/part-2-the-week-of-the-golden-age/).
- **[S]** The opposite: a streamer called the early part of Quadrillion Carrots plain and tough, and said a viewer could easily quit there [[19]](https://note.com/k0ta0uchi/n/ncee067c61443?hl=en).
- **[I]** The first *action* has to be the fun part. If the first purchase is what makes it fun, the opening is a queue.

## 3. What keeps them to the end

- **[S]** Upgrades that change behaviour. Gnorp's blueprint: an upgrade changes what the unit *does*, is not mandatory, and combines with others [[20]](https://gamedeveloper.com/design/interview-the-gnorp-apologue).
- **[S]** Seeing the number. Its designer wanted "2,000 gnorps hitting a rock and 20,000 shards flying in the air" [[20]](https://gamedeveloper.com/design/interview-the-gnorp-apologue).
- **[S]** New mechanics over time, and a prestige that does not punish, are praised in Tower Wizard [[4]](https://vaporlens.app/app/3372980/tower_wizard.md).
- **[S]** Surprise in the middle. Shleep's players talk about the wolves, the stop-and-go scene and the baby [[21]](https://bippinbits.itch.io/shleep/comments?after=57).
- **[S]** A visible end. A critic of Nodebuster found that its three-hour length is what stops it being malicious [[22]](https://blog.lauramichet.com/played-nodebuster/).
- **[I]** Three things carry a short incremental: a toy that is good on its own, a picture that visibly changes, and a finish line you can say aloud.

## 4. How costs, upgrades and mechanics are paced

- **[S]** The standard: `cost = base × rate^owned` (1.07 in the worked example), exponential costs against linear or polynomial income. Stagger the multipliers so that the best purchase keeps changing; if the newest always wins, decisions stop mattering [[23]](https://gamedeveloper.com/design/the-math-of-idle-games-part-i).
- **[S]** Nodebuster is criticised at both ends: slow start, then overpowered, then a dull grind [[2]](https://vaporlens.app/app/3107330/nodebuster.md). One player needed "about half the game to unlock any damaging mechanics", and said that "by the last 45 minutes ... all fighting felt like a chore" [[22]](https://blog.lauramichet.com/played-nodebuster/).
- **[S]** In Quadrillion Carrots, a streamer vacuumed for about 30 minutes for one tool [[19]](https://note.com/k0ta0uchi/n/ncee067c61443?hl=en).
- **[S]** Bills Must Be Paid's due dates act as a forced prestige [[18]](https://howtomarketagame.com/2026/08/20/part-2-the-week-of-the-golden-age/).
- **[I]** The final quarter is where nearly all of these sag. It needs *more* new material than the middle, not just larger prices.

## 5. Why people quit, refund or complain

- **[S]** *A tedious late game* is the most repeated complaint: Smashing Bottles, Diggin, Incrempire, Idle Chapel, Nodebuster and Bills Must Be Paid [[2]](https://vaporlens.app/app/3107330/nodebuster.md) [[12]](https://vaporlens.app/app/4301300/incrempire) [[13]](https://vaporlens.app/app/4157430/diggin) [[14]](https://vaporlens.app/app/4102010/idle_chapel) [[15]](https://vaporlens.app/app/4637870/smashing_bottles) [[24]](https://treeshateyou.com/games/bills-must-be-paid).
- **[S]** *Number-only upgrades*: "upgrades are mostly numerical", "limited and meaningless upgrades", "no meaningful choices" [[14]](https://vaporlens.app/app/4102010/idle_chapel) [[15]](https://vaporlens.app/app/4637870/smashing_bottles).
- **[S]** *A broken promise.* Quadrillion Carrots ends at 707,777 carrots. A thread titled "I feel cheated" says it "just didn't deliver what it said it would be" [[25]](https://steamcommunity.com/app/5152560/discussions/0/562549571047332038/), and the top negative review is "There are NOT a quadrillion carrots" [[6]](https://steamcommunity.com/app/5152560/reviews/?browsefilter=toprated).
- **[S]** *Unreadable failure*: "died for reasons I couldn't understand" [[22]](https://blog.lauramichet.com/played-nodebuster/).
- **[S]** *Bricked runs and opaque builds* are Gnorp's top complaints [[26]](https://vaporlens.app/app/1473350/the_gnorp_apologue.md). A player of Shleep got stuck on the last scene [[21]](https://bippinbits.itch.io/shleep/comments?after=57).
- **[S]** *Discomfort and performance*: shake, flashes, GPU load, lag late in the game [[2]](https://vaporlens.app/app/3107330/nodebuster.md) [[7]](https://bippinbits.itch.io/shleep).
- **[S]** *Too short*, even in well-loved games [[9]](https://steamcommunity.com/app/4421010/reviews/?browsefilter=toprated). **[I]** From happy players this is mostly a wish for more, and a reason for a small post-game.
- **[S]** *Sameness.* "Node busters are flooding the market" [[27]](https://gamedev.net/news/3928-incremental-games-have-a-creativity-problem/). 54 idlers launched in one week; a PC Gamer writer notes how alike they look, down to one dark blue, and that most disclose AI use [[28]](https://pcgamer.com/gaming-industry/steam-week-in-review-54-idle-games-released-on-steam-last-week-and-many-look-eerily-similar).
- **[S]** Refunds: the average across Steam is 10.8% and the median 9.5%; more playtime goes with fewer refunds [[29]](https://gamedevreports.substack.com/p/gamediscoverco-steam-refunds-research).

## 6. What makes them fun to watch

- **[S]** Going from one-by-one work to thousands-fold automation is what YouTubers love, and videos drove much of Gnorp's discovery; its developer calls the characters the biggest hook [[10]](https://newsletter.gamediscover.co/p/how-this-solo-dev-incremental-game).
- **[S]** A streamer's favourite moments in Quadrillion Carrots were explosions that scatter everything, and a maze that appeared without warning [[19]](https://note.com/k0ta0uchi/n/ncee067c61443?hl=en).
- **[S]** On softness, from the makers of *Rubblar*: make the whole world wobble together, add reactions with no function, keep sounds "on the border between being genuine and kitsch", and spend the most time on the one core movement [[30]](https://gamedeveloper.com/design/inside-a-world-of-wobbles-wiggles-and-sticky-hand-thievery-in-i-rubblar-i-).
- **[I]** Press-your-luck is the best thing to put on camera: chat can shout "one more" or "go". The danger has to be visible to a viewer who joined ten seconds ago, so it must be on the bus and not in a bar.

## 7. The dolmuş

- **[S]** The word means "seemingly stuffed"; the first ones did not leave until full [[31]](https://en.wikipedia.org/wiki/Dolmu%C5%9F).
- **[S]** Drivers are "kaptan"; an aide collects fares, seats people and signals when it is full; loud arabesque music; "inecek var" means that someone wants to get off [[32]](https://t2m.org/the-dolmus-and-minibus-of-istanbul-two-different-shared-vehicles-and-cultures-of-urban-transportation-part-2).
- Passing the fare forward hand to hand is common knowledge of the custom, not taken from these pages.

## 8. Design rules for our game

1. **The toy comes first.** Shoving one person in is fun with nothing bought (§2).
2. **Danger lives on the bus.** Its eyes, seams and sound tell you, never only a meter. Every burst has a visible cause (§5, §6).
3. **The million is literal.** 1,000,000 people, in one bus, at the same time, each one drawn (§5, the carrots).
4. **One verb, new things to use it on.** The act changes how you play; bigger numbers alone never count as new (§3, §4).
5. **The last hour has the most surprises** (§4, §5).
6. **An upgrade is something you can see or do.** Pure percentages are at most a fifth of the list (§3, §5).
7. **Something new at least every 3 minutes at first and every 6 later**; no purchase more than about 5 minutes away (§4).
8. **Nothing is lost.** No reset, no bricked build, no dead end; a burst helps you a little (§5).
9. **No skill-tree web, no dark blue.** We look like nothing else on the page (§5).
10. **Burst is comedy, not punishment**: loud, over in seconds, and different each time (§6).
11. **It ends**, in 3–4 hours, with a joke worth telling a friend; a small post-game follows (§3, §5).
12. **Comfort**: shake and flash settings, stable frame rate, any window size (§5).
