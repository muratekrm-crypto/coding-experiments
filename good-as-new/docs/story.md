# Who does what while somebody else says nothing

The rules (`src/sim`) decide what is true, the stock (`docs/words.md`) has the sentences. This is about everything between two sentences. You write data in `src/content/story/`; `src/story/` plays it, four times a second, and never asks what is really wrong with a car: only what somebody in the room could see, hear or smell.

## A scene

```ts
{
  id: 'the lid', about: 'he has only one, and wipes it twice',
  rank: 'own', cast: ['hayri'], needs: ['hayri'], again: 'never',
  if: { all: [{ is: 'owner', of: 'hayri' }, { is: 'engine', of: false }, { is: 'silent', of: { min: 7 } }] },
  steps: [
    { name: 'wipes', does: [{ who: 'hayri', does: 'hayri.lid', at: 'your side', with: 'thermos', looks: 'thermos' }] },
    { name: 'offers', does: [{ who: 'hayri', does: 'hayri.offers', at: 'calendar', looks: 'calendar' }],
      until: { any: [{ on: 'you.drinks' }, { after: 40 }] }, then: [{ if: { on: 'you.drinks' }, go: 'drunk' }] },
    { name: 'cold', does: [{ who: 'hayri', does: 'hayri.drinks it', at: 'your side' }], then: 'end' },
    { name: 'drunk', does: [{ who: 'hayri', does: 'hayri.wipes again', at: 'your side', looks: 'you' }] },
  ],
}
```

- **What sets it off.** `on` is something that happens (any event of the rules, or `you.pulls`, `you.leaves`, `you.asks`, …), `if` is how things have to be. With only an `if` it begins as soon as that is so. `keeps: 40`: it waits so many seconds for its people to be free.
- **Who.** A name, or `owner` (of the car before you), or `comer` (whom the event is about). Whoever is in the `cast` has no ideas of their own meanwhile. Whoever isn't here is left out, unless the scene `needs` them.
- **Which wins.** `street` < `own` < `visit` < `start`. A higher one takes people out of a lower one, which goes on afterwards where it was; what the street does is lost.
- **How often.** `again: 'never' | 'day' | 'visit' |` seconds. Several scenes with the same `tells` are several ways to tell one thing: the first that can is enough. `instead` names lines of the rules this scene says in its own way.
- **A step** is over when everything in it has been done and said, or with `until`. The next is the one below it, or what `then` says. `meanwhile` answers something without leaving the step. `quiet: true`: nobody opens their mouth, whatever they have on their mind, until it is over or *you* say something.
- **Clocks.** `after` (seconds in this step) and `still` (seconds nobody has spoken or touched anything) only ever stand in an `any`, beside something that can happen. And every `until` has one: whoever does nothing still gets to see the end.
- **What it asks of the rules**: `order: 'open' | 'greet' | 'let go' | 'send off' | 'rest' | 'convoy' | 'close' | 'pass' | 'over'`. Nothing else in a scene changes the game.

The conditions and facts, with a line on each, are in `types.ts`; places in `places.ts`; everything one can be seen doing in `acts.ts`.

## An act

`'hayri.lid': act('thermos', 8, '{who} unscrews a thermos, …')`: the movement it is made of, how long it takes, and what one **sees**. Never why. The movements have the names one asks a person for (`person.do(like, { how, at, with })`); those nobody has made yet are the list `Missing` in `acts.ts`. `funny` is for the curve below, `pose` for standing about. `any.lid` serves everybody who has none of their own; a new `fikret.lid` replaces it for Fikret alone.

**Nothing twice.** An act is seen as often on one day as there are ways to say it, and never a third time. So write two, or let it be once. What has to come back is another act (`fikret.roof`, `fikret.roof again`), and the third time is the payoff (`fikret.stops drumming`). When it is used up a habit is passed over, and in a scene the row above it for the same person is taken, or they simply stand there; whatever they had to say is said all the same. Nobody begins a day with what they did on the last one. `{ played: 'sabri.asks tarp', day: 'today' }` and `day: 'before'` ask for the same thing in a condition.

**What it names is there.** If the words speak of rain, the sun, tape, a car or somebody else, `when.ts` says so, once, for every place the act is ever used in. `tests/story/mentions.ts` knows the words. The same goes for you: whatever needs your hand, your ear or your sleeve asks whether you are in here (`{ not: { is: 'you', of: 'out' } }`), for you may be standing in the street. What a row of the stock takes for granted stands in `src/content/words/scenes.ts` and holds here as well: if it isn't so, nobody says it or does it, and in a scene the row above it is taken.

**People are in one place.** `leaves`: gone home. Nobody goes home on foot who only waits until their car is in one piece again (`only`): they'd leave it standing there. `out`: gone for a while, at `'away'`. After either of them they do nothing and say nothing until an act with `comes` brings them in again, so a scene that needs somebody back asks for that first.

## When nothing asks anything of them

- `habits.ts`: at least eight each, with a reason or a place and a `rest`. `pull: 4` and more is for what has just happened: a bolt has dropped, and nobody looks at the calendar.
- `scenes/hours.ts`: when the clock on the wall goes on by an hour or more at once (`on: 'hours'`), one sees the street, the light on the floor, and what the old man eats and out of what.
- `talks.ts`: small talk (a row of the stock, and when there is a reason for it), and what the body does with a line of the rules.

## Somebody new

They get a file of scenes, eight habits and a dozen acts of their own; coming, haggling, waiting and leaving they can do from the first day, because `any.…` does it for them. Two places are easy to miss. When the pit is empty, *the last car has gone* (`scenes/evening.ts`) lets the rest of the day go by at once, to half past five: whatever is meant to come between that and the shutter is a scene of rank `start` on its own event, takes Sabri Usta out of his evening, and gives him back afterwards. And the car under the tarpaulin has one moment on each evening and no more. If yours ends there, let his farewell (step *the tarpaulin*) ask whether it has been played.

## Six rules

1. **You are in charge.** They can walk out, do the last thing first, or stand there for ten minutes. Read each step and ask what it does then.
2. **Everybody reacts once.** After that life goes on.
3. **Nobody shows the way to the fault, and nobody says that it was right**: no look, no word, no pause. Sabri Usta answers a question with something about listening, or about tea, and he doesn't nod at you, ever. What you get when it is quiet is the noise that isn't there any more, somebody who lets go of a breath, and an old man who has to look for the line in his newspaper. `ear` is what the noise tells him; two cars that sound alike get the same faces (`tests/story/faces.test.ts`). When there is nothing to be heard he has nothing to know: "I know what it is", said over a sound engine, sent a stranger hunting for an hour.
4. **Silence is a beat.** Give it a step of its own, and something small to look at.
5. **Never a joke.** Say exactly what one sees, and stop one sentence early.
6. **A scene says a moment.** The words come from the stock; if there is no row for it, ask for one: the moment, who, and what it has to do.

## Trying it

```
node tools/story.ts /tmp/game new 3            a new game, seed 3
node tools/story.ts /tmp/game "pull the chain; wait; ask Sabri"
node tools/story.ts /tmp/game back             sit down again tomorrow
node tools/story.ts curve 3                    honest, crooked, careless: what is new, funny and quiet, minute by minute, and what comes most often
npm test -- tests/story
```

Aim for something new every forty seconds, something funny every three or four minutes, and one silence that hurts. Before you hand anything in, play fifty games of each kind: `GAN_SEEDS=50 node --test tests/story/days.test.ts tests/story/contrary.test.ts`. `tests/story/scenes.test.ts` plays a new scene to its end without being told about it: with somebody who does what it waits for, somebody who does it from the back, somebody who does nothing and somebody who does two hundred other things.

## For whoever shows it

`director.hear(events)` with what the game drained and with `you.*`, `director.tick(dt, signals)`, then `director.people`: a list of `{ who, does, at, with, looks, says, since }`, one thing per person. `says` has the bubbles and when they end; `hushed` is a silence that belongs to a scene. `director.orders()` go through `commandOf()` to the rules. `director.save()` is a string, at any moment, and belongs in the save beside the game's. After loading, `{ type: 'you.wakes' }`: people are where they were, and say what one says to somebody who has been away for a minute.
