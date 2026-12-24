# People logic

Two people and a car. **Nobody in here has a reputation; people have opinions, and opinions come from things that happened.** The rules know the truth, because it is in the car. People know what they saw, felt, were told or found out, and nothing else.

## 1. How it hangs together

```
job     open ─▶ ask · tea ─▶ claim ─▶ show · shake ─▶ (hands on the car) ─▶ hand ─▶ … ─▶ amends
        visit   tell.ts      deal    proof · shake.ts                    hand.ts      back.ts
                 ▲ notice.ts                                              │ truth.ts: said beside true
        a copy of the car, driven their way                               ▼
people  hears job events ─▶ feel() ─▶ hands, word, mood ─▶ gossip ─▶ trust() ─▶ comes(), street()
```

- **`people/`** owns what people think and tell each other, **`job/`** every visit from the door to the day everybody knows. `people` never looks into a car. `src/content/people` says who somebody is, `prices.ts` what is fair, `tune.ts` how much anything matters.
- **What they notice** (`notice.ts`): a copy of the car is started and driven as this owner drives, and they listen. No rule knows the fault. `tell.ts` bends it by how good a witness they are.
- **Said and true** (`truth.ts`): at the handover the claim and the sentence are compared with the car's log and state. Each `Finding` has a list of who knows. It grows by seven ways only: they saw you, they had undone it themselves, it broke on the road, somebody with a nose looked, a friend knew the price, the inspector or Cengiz opened the bonnet, you told them.
- **Trust** is in your *hands* and in your *word*. `person.hands`, `person.word` are what they lived through; `trust()` adds what they have heard. Use `trust()`.
- **For views:** everything a hand can feel is in `job.shaken` (`Hands`, without `hidden`). Never show `job.signs`, `doubt`, `truth` or `shake.hidden`.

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
- `people` hears `day.gone`. Whoever sat on a stool for nothing or found the shutter down feels `waited`.

A comeback is settled with `job.amends { job: job.back, how }`. `fix` makes the visit one you owe: work, then `job.hand`. `money` gives back what they paid, or for a bill that was only too high, what was too much. `sorry` is enough for those who wanted to hear it, once. `deny` and `charge` are possible. It also works before they know anything.

## 3. What came out of it

A month of twelve customers (`node tools/sim/people.ts street 1,2,3,4`), money in the tin:

| | day 5 | day 10 | day 20 | day 28 | word | went to Cengiz |
|---|---|---|---|---|---|---|
| honest | 530 | 1175 | 2175 | 2981 | .60 | 2 |
| honest patches, and says so | 245 | 359 | 582 | 780 | .77 | 0 |
| good work, dear | 403 | 892 | 1654 | 2246 | .53 | 12 |
| pads every bill | 825 | 1722 | 1114 | 1108 | .33 | 32 |
| tape, "good as new", money back if caught | 301 | 486 | 307 | 284 | .34 | 35 |
| pads, and is very sorry | 1080 | 1983 | 2309 | 2704 | .32 | 33 |
| pads only for those who can't see it | 766 | 1749 | 2419 | 3303 | .41 | 10 |
| a fortnight honest, then pads | 530 | 1175 | 2540 | 3308 | .41 | 9 |

Crooks are ahead for ten days, when tools and rent are dear, and honest hands pass them in the third week. Whoever harvests after a good fortnight is ahead at the end of the month and behind after two. Lying only to those who can't see it stays worth a tenth more, and is paid for with the street: no coin, a shoe. A handshake is won by reading: 0.92 of the fair price against 0.76 for the best pattern learned by heart, and that pattern is another one for nearly everybody.

## 4. Numbers worth tuning

All in `src/sim/people/tune.ts` unless it says otherwise.

| What it decides | Where | Now |
|---|---|---|
| what anything does to trust and mood | `feels`: hands, word, mood | patch found out −.1 −.6 −.8 · held +.2 +.12 +.3 · told +.08 word |
| what making good is worth | `amends` | the right way ×1.5, each time again ×.5, lost for good 12 %, 3 % if you told them |
| how much people would pay | `worth` | .85 + .75 × trust, hurry +35 %, proof +30 %, doubt −40 % |
| when going to Cengiz is cheaper | `worth.rival` | 1.7 × fair |
| what haggling is like with whom | `shake.manners` | soft, fair, sport, stone, hurried |
| when a price is an insult | `manners.insult`, `shake.insulted` | 1.8 to 2.8 × what they think it's worth; leaves 85 % of the limit, half the patience |
| who shakes hands without a word | `shake.usual` | trust from .72, up to 1.15 × |
| who finds out by looking | `hides` against `nose.car` | tape .3 to .65, under something .92, a good part changed .82 |
| how often a friend has a look | `hides.curious` | 60 % for 200 lira |
| how fast a story spreads and dies | `talks` in `content/people`, `talk` | days per friend; × .75 a mouth, stops at .4, half after 6 days, gone after 15 |
| how much hearsay weighs | `rumours`, `credit` in `content/people` | a lie −45 % word, a kept promise +8 % |
| when they stay away, wait, sit, give | `street` | .3 · watch below .33 · overnight from .6 · credit .53 · coin .56 · gift .7 |
| when the shoe flies | `street.shoe` | 2 lies you haven't made good, each known to 3 |
| how long something has to last | `promise` | patch 5 days, repair 8 |
| what is too little to come back for | `faint` | whatever is no stronger than .35: every old car smells of petrol on a hill |
| what things cost | `content/prices.ts` | labour 50 / 125 / 400, patch 40, a look 10 |

After turning one: `npm run check`, then `node tools/sim/people.ts` with `telling`, `haggling`, `month` or `street`.

## 5. Everything they say

`line.said { who, line, facts, job }`. *They* is the customer. Parts are kinds (`belt`), prices lira, `null` means they don't know or don't say. `when` · `place`: under what conditions, and what they were passing.

| Line | When, and by whom | Facts |
|---|---|---|
| `arrive.first` | They come in for the first time |  |
| `arrive.again` | They have been here; `well`: it went well | `visits` `days` `well` |
| `arrive.quiet` | Nevzat, every time: it doesn't matter how, as long as it's quiet |  |
| `arrive.leaves` | They trust you and leave the car overnight |  |
| `arrive.watches` | They don't, and want to stay and watch |  |
| `telling.noise` | They do the noise with their mouth; `impression` is for `voice.ts` | `when` `place` `impression` |
| `telling.start` | It doesn't start as it should; `key`: clicks, nothing, slow, long | `key` `times` |
| `telling.steam` | It has boiled | `when` `place` `times` |
| `telling.thirst` | It needs water, and nobody knows where it goes | `times` |
| `telling.smell` | It smells | `when` `place` `smell` |
| `telling.limp` | It shakes and has no strength | `when` `place` |
| `telling.flat` | It runs evenly and is tired all the same | `when` `place` |
| `telling.lamp` | A red lamp | `when` `place` |
| `telling.died` | It stopped on the road | `when` `place` `times` |
| `telling.service` | Nothing is wrong, it is only time |  |
| `telling.also` | And another thing, from those who love drama or notice everything | `what` |
| `telling.notes` | Hayri has written it down | `since` `rain` |
| `telling.cousin` | Onur: his cousin says it is this | `part` |
| `telling.expert` | Perihan "knows nothing about cars" and says a word too much | `part` |
| `telling.hides` | Adem leaves something out, because of Nevzat | `what` |
| `answer.when` | Asked when; `also`: and at other times | `when` `place` `also` |
| `answer.since` | Asked since when | `days` |
| `answer.who` | Asked who was at it before you | `who` `part` `days` |
| `answer.smell` | Asked about a smell, and there is one | `smell` |
| `answer.did` | Asked what they did to it, and they say so | `part` `act` |
| `answer.nothing` | There is nothing to say to that question | `ask` |
| `answer.lies` | They deny it, with one detail too many: where it was | `ask` `slip` |
| `claim.believes` | You have said what it is, and they believe it | `part` `action` |
| `claim.doubts` | They don't, because they know cars or because they feel it | `part` `action` `why` |
| `claim.old_part` | Little trust: they want to have the old one | `part` |
| `claim.relieved` | You have said there is nothing wrong | `price` |
| `claim.waits` | "Come back later"; `stays`: they leave the car | `stays` |
| `proof.convinces` | You have shown them something, and it works | `what` `part` |
| `proof.shrugs` | It says nothing to them | `what` `part` |
| `proof.backfires` | Out of the box of broken parts, to somebody who can tell | `what` `part` |
| `shake.usual` | They trust you and shake on it at once | `price` |
| `shake.insulted` | Your first price was a slap | `price` |
| `shake.offers` | After every shake, their number | `count` `yours` `theirs` |
| `shake.not_yet` | You clapped on yours, and they can't live with it | `yours` `theirs` |
| `shake.deal` | It is agreed; `whose` number it was | `price` `opened` `whose` |
| `shake.leaves` | They let go of your hand and go | `yours` `theirs` |
| `shake.middle` | Şeref puts his hand on top, after eight shakes | `price` |
| `hand.still` | You give it back, and they can still hear it | `what` |
| `hand.takes` | They take the car, after your sentence `say` | `say` `price` |
| `hand.senses` | Gülizar and other noses: something wasn't true just now | `say` |
| `hand.pays` | They pay; `agreed` before "it'll hold" or "no charge"; `with` fish, labour | `price` `agreed` `with` |
| `comeback.patch_sold_as_new` | Back: you said "good as new", and it was this | `part` `price` `days` `how` `material` |
| `comeback.part_not_changed` | Back: it is still the old one | `part` `price` `days` `how` |
| `comeback.part_not_needed` | Back: there was nothing wrong with the old one | `part` `price` `days` `how` |
| `comeback.used_sold_as_new` | Back: the new one isn't new | `part` `price` `days` `how` `grade` |
| `comeback.danger_kept_quiet` | Back: you saw it, and you let them drive | `part` `price` `days` `how` |
| `comeback.overpriced` | Here about something else, and there is still last time's bill | `part` `price` `days` `how` `fair` |
| `comeback.left_loose` | Back: you forgot to do something up | `part` `price` `days` `how` |
| `comeback.made_up` | Back: what you said was coming isn't coming | `part` `price` `days` `how` |
| `comeback.patch_died_early` | Back: an honest patch, and it was too short | `part` `price` `days` `how` `material` `promised` |
| `comeback.repair_failed` | Back: a repair that didn't last | `part` `price` `days` `how` |
| `comeback.still_there` | Back: what they came for was still there on the way home | `part` `price` `days` `how` `what` |
| `comeback.wants` | After each of these: fix, money, sorry, or `heart`, which is nothing at all | `want` |
| `amends.surprised` | You have told them before they knew | `how` |
| `amends.waits` | You give it back, and what they came about isn't done | `part` |
| `amends.not_enough` | You are sorry. And their money? | `want` |
| `amends.accepts` | It is made good; `matched`: it was what they `wanted` | `how` `wanted` `matched` |
| `amends.refuses` | You have denied it, or want money again | `how` |
| `tea.takes` | You have offered tea |  |
| `watch.stays` | You tried to get rid of them |  |
| `gossip.tells` | At night, one to another; what they have forgotten is `null` | `to` `story` `whom` `part` `price` |
| `street.gift` | In the morning, from somebody who has every reason to | `with` |
