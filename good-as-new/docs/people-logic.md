# People logic

Two people and a car. **Nobody in here has a reputation; people have opinions, and opinions come from things that happened.** The rules know the truth, because it is in the car. People know what they saw, felt, were told or found out, and nothing else.

## 1. How it hangs together

```
job     open ─▶ ask · tea ─▶ claim ─▶ show · shake ─▶ (hands on the car) ─▶ hand / off ─▶ … ─▶ amends · own
        visit   tell.ts      deal    proof · shake.ts    harm.ts         hand · leave.ts  back   amends · own.ts
                 ▲ notice.ts                                              │ ears.ts: came beside goes
        a copy of the car, driven their way                               ▼ truth.ts: said beside true
people  hears job events ─▶ feel() ─▶ hands, word, mood ─▶ gossip ─▶ trust() ─▶ comes(), street()
```

- **`people/`** owns what people think and tell each other, **`job/`** every visit from the door to the day everybody knows. `people` never looks into a car. `src/content/people` says who somebody is, `prices.ts` what is fair, `tune.ts` how much anything matters.
- **What they notice** (`notice.ts`): a copy of the car is started and driven as this owner drives, and they listen. No rule knows the fault. What the starter says belongs to the key, an engine that goes out at the kerb is one that goes out, and nobody imagines driving on until something breaks. `tests/people/witness.test.ts` holds that whatever they bring is there for whoever looks for it as they were told. `tell.ts` bends it by how good a witness they are.
- **They listen twice** (`ears.ts`): when it comes and when it goes, and the difference is all there is. What is worse and plain beside the car they ask about, by the ear they have (`DOOR.takes` in `job/tune.ts`); what they miss there they hear on the way home. New is what wasn't there, or was much fainter or much rarer; one morning is too short to count more finely (`louder`, `oftener`, `passing`). Nor is it new if something worse had hidden it: with a cylinder dead it had no strength either. No rule knows a list of things that can be worse. And what has gone by itself until the morning nobody comes about (`blowsOver` in `back.ts`).
- **What you have done to it** (`harm.ts`) is in the car's log and in its parts: broken, in pieces, a tool left behind. It needs no bill to be true, and counts the same without a deal.
- **Said and true** (`truth.ts`): at the handover the claim and the sentence are compared with the car's log and state. Each `Finding` has a list of who knows. It grows by nine ways only: they saw you, the old part told them, they had caught you once and went through the rest, they had undone it themselves, it broke on the road, somebody with a nose looked, a friend knew the price, the inspector or Cengiz opened the bonnet, you told them. A part is named the way people name it (`partsOf`): the belt is set by moving the alternator, tappets sit under their cover, points in the distributor. Setting, cleaning or mending those counts for the one that was named; “a new one” is only ever about itself.
- **What an ear hears, an eye can call wrong.** From how far out a setting is wrong is in its kind (`adjust.off`; without it 12 % of the way): a tappet .015 mm, because all eight wear alike and tick together. `offBy` in `truth.ts` is the one place that says so, for you and for the garage across the street, and `tests/job/needed.test.ts` holds it against everybody's ears. If something still slips through: what made the thing go they came with was never `needless` (`needed` in `already.ts`). It asks the car, by putting the setting back and listening.
- **Trust** is in your *hands* and in your *word*. `person.hands`, `person.word` are what they lived through; `trust()` adds what they have heard. Use `trust()`.
- **For views:** everything a hand can feel is in `job.shaken` (`Hands`, without `hidden`). Never show `job.signs`, `doubt`, `truth` or `shake.hidden`, and of the events `job.felt`, `job.failed`, `truth.out` and `comeback.due`: that is what somebody else knows. What *you* knew when you said "Good as new" is in `job.lied`, and Sabri, who sat there all day, may ask you about it.

## 2. A day with it (for the days module)

1. Evening: `car.age` with one day for every car that went home, by its owner's `driver`. Then `clock.sleep`. In that order the night's gossip, comebacks and `street.morning` (stools, coin, shoe, gift, credit) are right.
2. Morning: for each `state.desk.due` with `day <= clock.day`: `job.open { car, who }`. It becomes the comeback by itself. `how` says whether they drive, push or are towed.
3. Others come if `comes(state, content, id)`. If not, they go to Cengiz: `job.look { car, by: 'cengiz', via: 'mechanic' }`.
4. `job.near` says who can see your hands: customers who wait, Zeyno, whoever has tea. Tea and errands take them away.
5. Inspection: `job.look { car, by: 'rustu', via: 'inspector', before: [everybody in the queue] }`.
6. A passer-by: `people.meet { id }`, then as everybody. Buying parts: `money.move`.

`src/sim/day/` does all of this now ([days-logic.md](days-logic.md)). What it needed from here is there for anybody:

- `job.open { how }`: they come pushed, towed or on foot although the car would roll. `job.open { agreed: { slot, action, grade, price } }`: nobody shakes hands, the work can begin.
- `job.rattle { job }`: what you left loose comes off in the next street, and they are due again today.
- `job.away { car, mended? }`: somebody else has mended it, and nobody stands in your door about it any more. With `mended` a lie they have found out, paid for and not yet talked to you about stays due.
- `job.off { towed: true }`: it goes as it is, whatever lies on the cloth. Without it nobody leaves in half a car.
- `people` hears `day.gone`. Whoever sat on a stool for nothing or found the shutter down feels `waited`.

### Giving it back

`job.hand` starts it together, and they look and listen before they pay. Each of these is a `job.refused` with a line, and the visit goes on; `job.off` keeps them there for the first two.

| What they see or hear | Line | What gets you further |
|---|---|---|
| parts or bolts on your cloth (`job.whole`) | `leave.whole` | put it together; without a deal they are off by themselves as soon as it is |
| what they came for | `hand.still` | mend it, or `free` |
| something that wasn't there before | `hand.new`, once for each | mend it; `job.own`; `more`, if it was there already; or the same sentence again, and that is a lie (`waved off`) |
| what you have promised to put right | `amends.waits` | do it, or `job.amends { how: 'money' }` for what you have broken |
| not the old part they had asked for | `hand.old_part` | `job.old_part { give: 'cloth' \| 'box' \| 'gone' }`; the same sentence again leaves it to them to look |

- **What was agreed stays agreed.** Whoever wanted to go and waits for a bolt (`going`) after your hands have been shaken waits for the bolt, and then for one of the four sentences. Only without a deal are they off by themselves, and until it is in one piece they hear no price any more and say so: `claim.only_car`.
- **Nothing is wrong with it**, and they believe you: five seconds later (`DOOR.homeIn`), or as soon as you do anything that takes a minute, they are off, unless you say something else first, and pay for the look if it had a price. `job.handed` has `alone` then: you never said a sentence, so nobody quotes one. Whoever stays has said why: `hand.still`, `hand.new`, `leave.whole`. Whoever has come back about your work doesn't go like that.
- **How they leave** is in `job.left`, `job.handed` and `day.gone` as `how`, like in `day.arrives`: a car that starts drives. One that doesn't is pushed if it came pushed, and otherwise goes on the hook, as everything does that isn't all there.
- **"I couldn't find it."** `notFound(game, job)` says what the slip should read for `say: 'free'`: that, or "No charge." It is that if nothing was agreed or touched and they had come with something, whether you had said "I don't know yet" or not.
- **You've done it already.** If the noise is gone before there was a handshake, you have shown your cards: `deal.done_already`, once, and what they would pay sinks by a quarter to a third (`manners.done`), each by their own nature. Their patience doesn't, nobody leaves because of it, and Şeref's middle stays where it would have been. Hayri Bey doesn't use it. `job/already.ts` listens to what they came with, and knows no list of repairs. Gone means gone: rarer isn't, a belt on your cloth that squeals at nobody isn't, and an engine that doesn't start isn't either. Without a sign it is the part you name that counts.
- **"Is this yours?"** `job.ask { ask: 'whose', thing }`, for whatever lies in the car, hangs on it, or lies on your cloth since you have taken it out. It is about a thing and not about the car, so it costs none of the three questions. If it was that and nothing else, they have understood it (`job.explained`): "nothing is wrong with it" is believed at once, whatever they think of you, and hardly anything else is. Whoever has charged for a silencer first and never shown it has told a lie that can come out: `job.learn { car, thing }`, when somebody asks what has become of their tins.
- **Some have to go.** `job.go { job }`: what you have done they pay for on their way out, what lies in pieces keeps them. The days module says it at four to whoever gets married at five (`marries` in `content/people`).
- **What is on your hands** is in `desk.hands` (`black` after any work, `wiped` after `job.wipe`), and when it touches somebody in white gloves, on the price and when they get their key back, there is a `job.glove`. Once it is black it stays that.
- **`job.own { job, slot }`** can be said about any part of the car that stands here, and never says whether there is something: with nothing to own up to they look at the part, and that is all. What you broke is then yours to mend or pay for, what was only charged comes off the bill. On a later visit it covers the older jobs as well, and becomes what that visit is about. If they have only crossed the street to thank you, it covers the job they thank you for and those before: if there is something left to do they bring the car the next morning, and you put it right without a word (`Due.asked`); about money they come to talk, or you give it back on the spot with `job.amends`.
- **`holds`** is paid like a patch, except where a used one was on the bill and a used one went in: that it isn't forever was in the price already.
- **A second line:** `job.claim` again. Before the first shake it goes into the same sum; afterwards it is another handshake (`job.extra`) with less patience, and if they don't want it the first deal stands. `job.claim` stays the first line, `job.also` has the others, `bill.ts` adds them up.
- **What a part costs you** is in `job.claimed.cost` and in every line of the bill. Views show it before the hand goes out.

A comeback is dealt with by `job.amends { job: job.back, how }`. `fix` makes the visit one you owe: work, then `job.hand`. `money` gives back what they paid for whatever wasn't so, and pays for what you have broken; whoever has paid nothing gets nothing. `sorry` settles what has cost nobody anything. Otherwise it opens the talk: they want the car put right or the money, and those who would never ask let you keep it (`let go`, which is not `settled`). `deny` ends the visit and not the matter. It also works before they know anything.

One lie out, all lies out: within two days they have been through the rest of that bill, and it is one visit. What you keep quiet about while you settle the first counts double later.

## 3. What came out of it

A month of twelve customers (`node tools/sim/people.ts street 1,2,3,4`), money in the tin:

| | day 5 | day 10 | day 20 | day 28 | word | went to Cengiz |
|---|---|---|---|---|---|---|
| honest | 530 | 1179 | 2179 | 2969 | .62 | 3 |
| honest patches, and says so | 267 | 373 | 680 | 802 | .79 | 0 |
| good work, dear | 403 | 942 | 1712 | 2234 | .55 | 12 |
| pads every bill | 825 | 1722 | 1068 | 1205 | .32 | 32 |
| tape, "good as new", money back if caught | 273 | 413 | 363 | 449 | .33 | 35 |
| pads, and is very sorry | 1080 | 2070 | 2411 | 2648 | .28 | 34 |
| pads only for those who can't see it | 766 | 1749 | 2420 | 3334 | .40 | 10 |
| a fortnight honest, then pads | 530 | 1179 | 2543 | 3360 | .40 | 9 |

In this month crooks are ahead for ten days, when tools and rent are dear, and honest hands pass them in the third week. Whoever harvests after a good fortnight is ahead at the end of the month and behind after two. Lying only to those who can't see it stays worth a tenth more, and is paid for with the street: no coin, a shoe. A handshake is won by reading: 0.92 of the fair price against 0.76 for the best pattern learned by heart, and that pattern is another one for nearly everybody.

**In the whole game it is another story.** Twenty working days with their real cars, forty lives each (`node tools/sim/echo.ts lives <file> 1-40`, then `table <file>`). Mean and standard deviation, money in the tin:

| | day 5 | day 10 | day 15 | day 20 | brought by the last week | ahead of honest on day 20 |
|---|---|---|---|---|---|---|
| honest | 383 ± 121 | 962 ± 191 | 1398 ± 278 | 2147 ± 278 | 749 ± 124 | |
| honest patches, and says so | 114 ± 64 | 569 ± 109 | 777 ± 176 | 1183 ± 191 | 407 ± 102 | 0 of 40 |
| pads every bill | 1319 ± 274 | 1846 ± 349 | 2394 ± 391 | 2652 ± 322 | 258 ± 310 | 37 of 40 |
| tape, "good as new" | 432 ± 111 | 1000 ± 164 | 1583 ± 172 | 2320 ± 247 | 736 ± 137 | 28 of 40 |
| both, with a good day now and then (`HABITS.crooked`) | 1164 ± 225 | 1763 ± 311 | 2226 ± 250 | 2508 ± 130 | 282 ± 229 | 34 of 40 |

Padding makes its lead in the first five days and lives on it: in the second and third week it brings about what honest work does, and in the last a third of it. But twenty days are too few for honest hands to catch up. At the pace of the last week they would need about five more. What a crook loses by New Year's Eve is the street, not the money (`days-logic.md`). `tests/day/lives.crooked.test.ts` holds on to what is sure: the last week brings less than half of the first.

## 4. Numbers worth tuning

All in `src/sim/people/tune.ts` unless it says otherwise.

| What it decides | Where | Now |
|---|---|---|
| what anything does to trust and mood | `feels`: hands, word, mood | patch found out −.1 −.6 −.8 · held +.2 +.12 +.3 · told +.08 word |
| what making good is worth | `amends` | the right way ×1.5, each time again ×.5, lost for good 12 %, 3 % if you told them |
| how much people would pay | `worth` | .85 + .75 × trust, hurry +35 %, proof +30 %, doubt −40 % |
| when going to Cengiz is cheaper | `worth.rival` | 1.7 × fair |
| what haggling is like with whom | `shake.manners` | soft, fair, sport, stone, hurried |
| what it costs to have mended it before you named a price | `shake.manners.*.done` | soft 25 %, hurried 27, fair 30, stone 32, sport 33; whoever is `lonely` nothing |
| who knows since when, and who can't say when | `senses.since`, `senses.when` | from .5 · below .4, and then a stranger remembers the day instead (`dates`) |
| when an owner without a word from you goes home | `DOOR.homeIn` in `src/sim/job/tune.ts` | 5 seconds |
| when a price is an insult | `manners.insult`, `shake.insulted` | 1.8 to 2.8 × what they think it's worth; leaves 85 % of the limit, half the patience |
| who shakes hands without a word | `shake.usual` | trust from .72, up to 1.15 × |
| who finds out by looking | `hides` against `nose.car` | tape .3 to .65, under something .92, a good part changed .82 |
| how often a friend has a look | `hides.curious` | 60 % for 200 lira |
| how fast a story spreads and dies | `talks` in `content/people`, `talk` | days per friend; × .75 a mouth, stops at .4, half after 6 days, gone after 15 |
| what a denial does | `rumours.denied`, `talk.denied`, `talk.wary`, `amends.denied` | every friend the next morning, × .95 a mouth, half after 8 days, gone after 40; for 10 days whoever has heard it takes your word for no more than .32, which is where the jobs make them watch and ask for the old part; making good afterwards is worth 15 % less |
| how much hearsay weighs | `rumours`, `credit` in `content/people` | a lie −45 % word, a kept promise +8 % |
| when they stay away, wait, sit, give | `street` | .3 · watch below .33 · overnight from .6 · credit .53 · coin .56 · gift .7 |
| how much comes back in a day, and how soon | `echo.day`, `echo.within`, `echo.thinks` | 2 things at most, within 3 working days |
| how often there is thanks, and good news with the tea | `echo.speaks`, `echo.tea`, `echo.mornings` | .65 for something cheap, .95 for something dear; .4 of the mornings, never two running |
| when the same comes back in the same way | `echo.alike`, `echo.mouths` | not within 5 working days; the same story to your face 3 times |
| what a nod costs once it comes out | `echo.nodded` | × 1.3 |
| what owning up is worth | `feels.owned` | a word +.35, more than any bill you didn't write; after a lie only what `amends.scar.told` leaves |
| when the shoe flies | `street.shoe` | 2 lies you haven't made good, each known to 3 |
| how long something has to last | `promise` | patch 5 days, repair 8 |
| what is too little to come back for | `faint` | whatever is no stronger than .35: every old car smells of petrol on a hill |
| what they hear beside the car, and what only on the way home | `DOOR` in `src/sim/job/tune.ts`: `takes`, `loud`, `alone` | a beat gone: everybody; a whine .65; a tick .85; half of that alone in the car |
| when something counts as broken by you | `DOOR.broken` | damage from .2, wear from .5, .12 worse than it came |
| how a second handshake goes | `DOOR.again` | 60 % of the patience, doubt up to .45 × (1.3 − word) |
| what things cost | `content/prices.ts` | labour 50 / 125 / 400, patch 40, a look 10 |

After turning one: `npm run check`, then `node tools/sim/people.ts` with `telling`, `haggling`, `month` or `street`.

## 5. Everything they say

`line.said { who, line, facts, job }`. *They* is the customer. Parts are kinds (`belt`), prices lira, `null` means they don't know or don't say. `when` · `place`: under what conditions, and what they were passing. `denied`: you had told them that it wasn't you.

| Line | When, and by whom | Facts |
|---|---|---|
| `arrive.first` | They come in for the first time |  |
| `arrive.again` | They have been here; `well`: it went well | `visits` `days` `well` |
| `arrive.across` | It had stopped dead, and Doktor Cengiz has had it since: what cost most on his bill, right or wrong. Once | `part` |
| `arrive.quiet` | Nevzat, every time: it doesn't matter how, as long as it's quiet |  |
| `arrive.leaves` | They trust you and leave the car overnight |  |
| `arrive.watches` | They don't, and want to stay and watch |  |
| `arrive.heard` | What they have heard about you, once, after they've said what the car does | `story` `from` `whom` `part` `price` `what` `material` `action` `grade` `denied` `thanked` |
| `telling.noise` | They do the noise with their mouth; `impression` is for `voice.ts` | `when` `place` `impression` |
| `telling.start` | It doesn't start as it should; `key`: clicks, nothing, slow, long | `key` `times` |
| `telling.steam` | It has boiled | `when` `place` `times` |
| `telling.thirst` | It needs water, and nobody knows where it goes | `times` |
| `telling.smell` | It smells | `when` `place` `smell` |
| `telling.limp` | It shakes and has no strength | `when` `place` |
| `telling.flat` | It runs evenly and is tired all the same | `when` `place` |
| `telling.lamp` | A red lamp | `when` `place` |
| `telling.died` | It stopped on the road, or (`kerb`) it goes out whenever they stand still with it | `when` `place` `times` `kerb` |
| `telling.service` | Nothing is wrong, it is only time |  |
| `telling.also` | And another thing, from those who love drama or notice everything | `what` |
| `telling.notes` | Hayri has written it down | `since` `rain` |
| `telling.cousin` | Onur: his cousin says it is this | `part` |
| `telling.expert` | Perihan "knows nothing about cars" and says a word too much | `part` |
| `telling.hides` | Adem leaves something out, because of Nevzat | `what` |
| `telling.wants` | You did it for `from`, and now they want it as well, whatever their own car has | `part` `action` `from` |
| `answer.about` | "What brings you back?" First of all what they have come about: a gap (`patch`, `unchanged` …), `died`, `failed`, `still`, `worse`, `dear`, or `asked`: you had. `action`: what you had said you'd do; `say`: your sentence when you gave it back, `null` if you didn't; `denied`: you had said it wasn't you | `about` `part` `action` `say` `days` `denied` |
| `answer.now` | "What does it do?" What it does today, first visit or fifth. `smell`, `key` as in `telling` | `when` `place` `what` `impression` `smell` `key` |
| `answer.when` | Asked when; `also`: and at other times | `when` `place` `also` |
| `answer.since` | Asked since when, and since `what`: `you` (since they had it back from you), `work` (somebody else had just been at it), `road` (something happened on the way), `sudden`, `slow`; `null` if nothing is wrong | `days` `what` |
| `answer.who` | Asked who was at it before you | `who` `part` `days` |
| `answer.smell` | Asked about a smell, and there is one | `smell` |
| `answer.did` | Asked what they did to it, and they say so | `part` `act` |
| `answer.no` | It isn't so, and they would know; `ask: 'what'`: it does nothing today | `ask` |
| `answer.unnoticed` | They can't say, and why not belongs to them | `ask` |
| `answer.needs` | Asked what they need it for. `until`: so many nights from now, null: every day | `what` `until` |
| `answer.mine` | "Is this yours?" It is. `was`: it is what they had come about, and they have just understood that | `thing` `was` |
| `answer.not_mine` | And it isn't: somebody else has left it in there | `thing` `was` |
| `answer.lies` | They deny it, with one detail too many: where it was | `ask` `slip` |
| `claim.believes` | You have said what it is, and they believe it | `part` `action` |
| `claim.doubts` | They don't, because they know cars or because they feel it | `part` `action` `why` |
| `claim.old_part` | Little trust: they want to have the old one | `part` |
| `deal.done_already` | You name a price, and the noise is `gone` already. `uses`: they will pay less, each in their `manner`; not `uses`: they are ashamed for you, and pay. In place of `claim.believes` | `part` `action` `gone` `uses` `manner` |
| `claim.relieved` | You have said there is nothing wrong; `shown`: they have seen what it was, and not only heard it from you | `price` `shown` |
| `claim.waits` | "Come back later"; `stays`: they leave the car | `stays` |
| `claim.only_car` | They have let go of your hand, and you name another price; `apart`: they stand there until it is in one piece | `apart` |
| `claim.overnight` | "Can it stay here overnight?"; `apart`: it lies in pieces and has to; `need`: what they need it for before you open again | `stays` `apart` `need` |
| `also.declines` | Something else, while you are in there. Not today, or not for that | `part` `price` |
| `proof.convinces` | You have shown them something, and it works | `what` `part` |
| `proof.shrugs` | It says nothing to them | `what` `part` |
| `proof.backfires` | Out of the box of broken parts, to somebody who can tell | `what` `part` |
| `shake.usual` | They trust you and shake on it at once | `price` |
| `shake.insulted` | Your first price was a slap | `price` |
| `shake.offers` | After every shake, their number | `count` `yours` `theirs` |
| `shake.not_yet` | You clapped on yours, and they can't live with it | `yours` `theirs` |
| `shake.deal` | It is agreed; `whose` number it was; `done`: the work is, too, so nobody says "start" | `price` `opened` `whose` `done` |
| `shake.leaves` | They let go of your hand and go | `yours` `theirs` |
| `shake.middle` | Şeref puts his hand on top, after eight shakes. Clap, or let yours sink with the two on top of it (`give`), and it is his number; hold on, and all three come apart | `price` |
| `hand.still` | You give it back, and they can still hear it | `what` |
| `hand.new` | You give it back, and there is something that wasn't there when it came | `what` |
| `leave.whole` | They want to go, and this still lies on your cloth; `more`: how many other parts do | `part` `more` |
| `hand.old_part` | Before they pay: they had asked for the old one | `part` |
| `old_part.right` | They have it in their hand and believe that it is theirs | `part` |
| `old_part.wrong` | It came out of your box, and they can tell | `part` |
| `old_part.gone` | You have thrown it away; `again`: like the last one | `part` `again` |
| `own.hears` | "That was me." `what` it was, or `nothing`; or `failed`: good work that hasn't lasted; `mended`: it is right again already; `here`: their car stands in the shop; `action`: what you had said you would do; `grade`: what is in there instead | `part` `what` `mended` `here` `action` `grade` |
| `hand.takes` | They take the car, after your sentence `say`; not `found`: you haven't found what it is, said or not; `minds`: that has cost them something; `seen`: they were here and have seen you work on it | `say` `price` `found` `minds` `seen` |
| `hand.senses` | Gülizar and other noses: something wasn't true just now | `say` |
| `hand.pays` | They pay; `agreed` before "it'll hold" or "no charge"; `with` fish, labour; `less`: than you had shaken on, and then they say why, always | `price` `agreed` `with` `less` |
| `comeback.patch_sold_as_new` | Back: you said "good as new", and it was this | `part` `price` `days` `how` `denied` `material` |
| `comeback.part_not_changed` | Back: you had promised a new one, and it is the old one. `action` is always `replace` | `part` `price` `days` `how` `denied` `action` |
| `comeback.not_done` | Back: you had said you'd set, clean or mend it (`action`), and nobody has | `part` `price` `days` `how` `denied` `action` |
| `comeback.part_not_needed` | Back: there was nothing wrong with it before | `part` `price` `days` `how` `denied` `action` |
| `comeback.used_sold_as_new` | Back: the new one isn't new | `part` `price` `days` `how` `denied` `grade` |
| `comeback.danger_kept_quiet` | Back: you saw it, and you let them drive | `part` `price` `days` `how` `denied` |
| `comeback.overpriced` | Here about something else, and there is still last time's bill | `part` `price` `days` `how` `denied` `fair` |
| `comeback.left_loose` | Back: you forgot to do something up | `part` `price` `days` `how` `denied` |
| `comeback.made_up` | Back: what you said was coming isn't coming | `part` `price` `days` `how` `denied` |
| `comeback.patch_died_early` | Back: an honest patch, and it was too short | `part` `price` `days` `how` `denied` `material` `promised` |
| `comeback.repair_failed` | Back: a repair that didn't last | `part` `price` `days` `how` `denied` |
| `comeback.still_there` | Back: what they came for was still there on the way home | `part` `price` `days` `how` `denied` `what` |
| `comeback.worse` | Back: it does something it never did before you had it; `waved`: they had asked you | `part` `price` `days` `how` `denied` `what` `waved` |
| `comeback.broken` | Back: it was whole when they brought it | `part` `price` `days` `how` `denied` |
| `comeback.tool` | Back, with something of yours; `struck`: what it has hit in there | `part` `price` `days` `how` `denied` `thing` `struck` |
| `comeback.and` | After any of these: what else they have found on that bill | `part` `what` `action` `grade` |
| `comeback.thanked` | Back, and they had thanked you, and you had nodded | `days` |
| `comeback.wants` | After each of these: fix, money, sorry, or `heart`, which is nothing at all | `want` |
| `amends.surprised` | You have told them before they knew | `how` |
| `amends.waits` | You give it back, and what they came about isn't done | `part` |
| `amends.not_enough` | You are sorry. And their money? | `want` |
| `amends.keeps` | You are sorry, and they would never ask for the money | `price` |
| `amends.accepts` | It is made good; `matched`: it was what they `wanted` | `how` `wanted` `matched` |
| `amends.refuses` | You have denied it, or want money again | `how` |
| `thanks.says` | It went well, as far as they know: for what you said you did. `why`: work, holds, nothing, free; `need`: it got them there; `ails`: they have come with the same car because of something else | `why` `part` `action` `say` `days` `need` `gone` `ails` |
| `thanks.through` | The same from a friend | `why` `part` `action` `say` `days` `from` |
| `tea.takes` | You have offered tea |  |
| `watch.stays` | You tried to get rid of them |  |
| `gossip.tells` | At night, one to another; what they have forgotten is `null` | `to` `story` `whom` `part` `price` |
| `street.seref` | Şeref, with the first tea: from last night's talk what you'd most like to know, or least | `story` `from` `whom` `part` `price` `what` `material` `action` `grade` `denied` `thanked` |
| `street.gift` | In the morning, from somebody who has every reason to | `with` |

**For whoever writes these next.** Plain placeholders in the common voice only: `deal.done_already`, `comeback.not_done`, `answer.now`, `answer.about`, `answer.no { ask: 'what' }`, and the five kinds of `answer.since.what`. Until the voices have their own, they stand in `UNWRITTEN` (`tests/words/cases.ts`). What the voices have already and the facts now separate:

- `comeback.part_not_changed` of Hayri and Fikret has groups for `adjust`, `clean` and `mend`. They belong to `comeback.not_done`.
- `shake.deal`: whatever says "begin" or "start" needs `done: false`.
- `hand.takes`: "But your hands are black." and "You've been working on it all this time." need `seen: true`, and Hayri's group for `say: 'free'` needs `found: true`.
- `answer.since`: "It began {ago}. I was on my way to the post office." fits any `what`; "I know I should have come sooner." doesn't fit `you`.

## 6. What comes back to you

Whatever leaves your ramp you hear of within three working days, out of somebody's mouth or from the road, and never from the game. All of it is in `people/echo.ts` (when), `people/thanks.ts` (who, how, for what) and `people/hearsay.ts` (what is being said), and its state is `state.echo`.

- **Thanks** (`echo.thanks`, `thanks.says`, `thanks.through`). How is character: Hayri Bey crosses the street, Fikret hoots, Salih leaves a fish, others say it on their next visit or send a friend, and of everybody there may only be the car that `passes`. `car` is the real one, so let it drive by as it is now. Strangers are gone when the week is over, so their thanks come by post. **`thanks.ts` doesn't know the truth.** It is given what you said, what they paid and what they need, and a test throws if it reads anything else: tape that holds is thanked for like a new part. But nobody thanks you for what they have just come to complain about, or for how quiet it is while something else can be heard (`ails`), and nobody passes on that a car runs like new, Şeref included, on a day on which it stands across the street or in your shop (`drives` in `tally.ts`).
- **The answer** (`echo.answer`, while `state.echo.here` is somebody). `nod`, and it hurts more on the day it comes out (`comeback.thanked`). `own`, and the jobs get `job.own` about the part they thank you for, or about `slot`: on the visit they are here for, or on the old job if they have only crossed the street. Saying nothing is no lie; after a few minutes they go on.
- **Hearsay.** Somebody comes in and says what they have heard (`arrive.heard`), each of them once and the same story three people at most: after that they only stand there and watch your hands, and you know why. Şeref has it from the night with the first tea (`street.seref`): one thing, and nothing if nothing was said. If there was bad news about a second car, that comes with the tea of the morning after, and then it's old. After two mornings running with something about you there is one with only tea; what he had for you he still has the next day. The facts are those that were left when it got to them, so a story of the third mouth has no price any more.
- **You don't know.** Whoever gets the car back for nothing and untouched, without anything agreed, has been told just that, whether you had said "I don't know yet, leave it with me" (`claim` `later`) before or not (`notFound`): `hand.takes` with `found: false`, nothing in `truth`, no promise. It costs a little of your hands' name and earns your word some (`unfound` in `tune.ts`), the car goes across the street, and the street has it that you said so.
- **From across the street.** Whoever's car had stopped dead and was mended there tells you on their next visit what cost most on the bill (`arrive.across`). That needn't be what it was.
- **They want the same** (`telling.wants`): praise is a story, too (`praise`), and whoever has heard it and knows little about cars asks for the part it was about. Their own car may need something else.
- **Not a mailbox.** Two things a day, whatever they are, at most one of them somebody who stops to thank you. Nobody interrupts a handshake or a conversation: who crosses does so while your hands are in another car. Only a car that would otherwise never be heard of may drive past as a third. Two silent cars never follow each other if anybody is left who could say something: then they go first, or a friend says it for the one who wouldn't. Whoever has found one thing out doesn't thank you for another. Perihan Hanım never says anything, and never stops saying it either, so her silence tells you nothing.

**Pages** (`people/notes.ts`, `notes(state, job)`). Whoever writes everything down (`witness.when` 1, so Hayri Bey, and now and then a stranger) has seven mornings with them: date, sky, degrees, what it did, from which minute to which, what they were passing, how much water it took, and one line about something else. A copy of the car as it came was driven their way in the weather of each day. Before the day they say it began there is nothing, after a visit to you only the mornings since. It is written when they come in and is gone with the next visit after theirs. `page(rows, who)` in `content/words` puts it in words.
