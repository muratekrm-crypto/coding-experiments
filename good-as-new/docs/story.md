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
- **What it asks of the rules**: `order: 'open' | 'greet' | 'let go' | 'rest' | 'close' | 'pass' | 'over'`. Nothing else in a scene changes the game.

The conditions and facts, with a line on each, are in `types.ts`; places in `places.ts`; everything one can be seen doing in `acts.ts`.

## An act

`'hayri.lid': act('thermos', 8, '{who} unscrews a thermos, …')`: the movement it is made of, how long it takes, and what one **sees**. Never why. The movements have the names one asks a person for (`person.do(like, { how, at, with })`); those nobody has made yet are the list `Missing` in `acts.ts`. `funny` is for the curve below, `leaves` for whoever is gone afterwards, `pose` for standing about. `any.lid` serves everybody who has none of their own; a new `fikret.lid` replaces it for Fikret alone.

## When nothing asks anything of them

- `habits.ts`: at least eight each, with a reason or a place and a `rest`. `pull: 4` and more is for what has just happened: a bolt has dropped, and nobody looks at the calendar.
- `talks.ts`: small talk (a row of the stock, and when there is a reason for it), and what the body does with a line of the rules.

## Six rules

1. **You are in charge.** They can walk out, do the last thing first, or stand there for ten minutes. Read each step and ask what it does then.
2. **Everybody reacts once.** After that life goes on.
3. **Nobody shows the way to the fault**: no look, no word, no pause. Sabri Usta answers a question with something about listening, or about tea. `ear` is what the noise tells him, never whether you were right.
4. **Silence is a beat.** Give it a step of its own, and something small to look at.
5. **Never a joke.** Say exactly what one sees, and stop one sentence early.
6. **A scene says a moment.** The words come from the stock; if there is no row for it, ask for one: the moment, who, and what it has to do.

## Trying it

```
node tools/story.ts /tmp/game new 3            a new game, seed 3
node tools/story.ts /tmp/game "pull the chain; wait; ask Sabri"
node tools/story.ts /tmp/game back             sit down again tomorrow
node tools/story.ts curve 3                    honest, crooked, careless: what is new, funny and quiet, minute by minute
npm test -- tests/story
```

Aim for something worth looking at every two minutes, something funny every five, and one silence that hurts. `tests/story/scenes.test.ts` plays a new scene to its end without being told about it: with somebody who does what it waits for, somebody who does it from the back, somebody who does nothing and somebody who does two hundred other things.

## For whoever shows it

`director.hear(events)` with what the game drained and with `you.*`, `director.tick(dt, signals)`, then `director.people`: a list of `{ who, does, at, with, looks, says, since }`, one thing per person. `says` has the bubbles and when they end; `hushed` is a silence that belongs to a scene. `director.orders()` go through `commandOf()` to the rules. `director.save()` is a string, at any moment, and belongs in the save beside the game's. After loading, `{ type: 'you.wakes' }`: people are where they were, and say what one says to somebody who has been away for a minute.
