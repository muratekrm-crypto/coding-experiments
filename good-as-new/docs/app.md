# The frame and the set

The frame (`src/app/app.ts`) owns the window, the papers, the saves, the sound and the picture. What is played in it is a **scene** (`src/app/scene.ts`): it owns a game and everything one sees and hears of it. The address by itself opens the shop, `?scene=onebolt` the first build there was. The shop is `src/world/scenes/shop.ts`, and beside it in `shop/` lies one file for each thing it owns.

## Who owns what

| | |
|---|---|
| `shop.game` | The one game. Changed by `dispatch` alone. After a save has been opened it is another object, so nobody keeps it. |
| `shop.cars` | Every car that is here: `bay`, `get(id)`, each with `view`, `signals`, `spot`, `pose`, `seats`. `leave`, `put`; `load(who, …)` for somebody who gets in. What a car looks like is made in one place only, ahead of time (`views.ts`): what all of them have in common while the game loads, and every body in small steps, one in each picture, as soon as somebody `expect`s it. Whoever comes next gets the same body: whatever you have hung on it is taken off when its owner drives away. Whose turn it is in the yard decides `traffic.ts`. |
| `shop.hands` | Your two hands (`hands.ts`), on the car that has come to rest in the bay, and on none while one rolls. `hands.verbs` is what `docs/hands.md` tells about: a verb, a tool or a sense joins in the constructor, beside `equip`. `hands.senses` is what they find out with: rod, bottles, fingers, tea. `hands.parts` for new parts out of a box. `hands.lid.go(true)` lifts the bonnet. |
| `shop.day` | Whoever comes and goes. `comes(car, how)` has somebody turn in by the arch, and before that their body is painted with their rust, a few parts in every frame: all at once it would be felt. With `greets = false` nobody is greeted any more just by standing in the bay; `give(car)` hands one back, as two slaps on its roof do (`farewell.ts`). |
| `shop.room`, `shop.ground` | The building, its lamps and its doors; where one can walk. `ground.gate(name, …)` puts something in the way, or takes it out. |
| `shop.things` | What a click does something with: `things.add({ name, box, use })`, with `on` if it hangs on something that moves. What opens on the car in the bay is there by itself (`openings.ts`): `bonnet`, `boot`, `door_fl` and so on. What a ray meets first is meant, so a box ends where the thing ends: the roof's is the sheet alone, and the doors' end below the glass. The driver's door, when it is shut, is its handle: everything one sees through its window is `window` or `seats`, and leads to the key. |
| `shop.air`, `shop.street`, `shop.foley` | What the room, the street and hands sound like. |
| `shop.hour`, `shop.weather`, `shop.light` | What time it is to look at, what falls from the sky, and the light that comes of both. |

## A frame

1. **input** `scene.frame`: legs, head, hands.
2. **sim** `scene.step`: the shutter and the doors → whoever drives works the pedals → hands → `game.tick` → `day.step` → for every event `day.hear`, then `hear` of the parts → the light → the cars are brought up to date, and what hands hold of them → `step` of the parts → air and street.
3. **view** `scene.view`: the camera has its place → `view` of the parts → everything gets as fine as it has to be from there.
4. **render** `stage.draw`.

Some commands of the rules think for longer than a frame has, because somebody drives a car for a morning or a night. So they are asked for where nothing moves that one could see stop:

| Command | What is thought over | Asked for |
|---|---|---|
| `day.begin` | what has happened to the cars that come today | once the shutter is up to `OPEN` (`day.ts`). Whoever lays a paper over the morning asks for it behind that |
| `day.end` | a night for every car | when the shutter is down. Then a copy of the game begins the next day, so that their bodies can be made |
| `day.pass` | a day between the weeks | behind whatever tells of the little town |
| `day.arrives` (an event) | what they have noticed about their car | by the rules themselves, when somebody turns up and is still behind the arch. `day.greet` only reads it |
| `job.hand` | what they hear of the car now | when the last word is said. The longest of all that happen in plain sight |

What is done for the first time takes many times as long. `#rehearse` in `shop.ts` does all of it once while the game loads.

Behind a screen `dt` is 0 for the first and nothing else runs but the last two. Behind the title `idle` runs instead of `step`: the same without the game and without events.

## Where your part goes in

Write `src/world/scenes/shop/<yours>.ts` with a function `(shop) => Part` and add its name to `PARTS` in `parts.ts`. It may return a promise and comes when it is there. All of these may be left out:

| | called | gets |
|---|---|---|
| `hear` | once for each event, after the rules, before `step` | the event |
| `step` | every frame that isn't behind a screen | seconds |
| `view` | every frame, with the camera where it is drawn from | seconds |
| `lit` | when the hour, the weather or a brightness has changed, and once at first | the light |
| `keep`, `stand` | at every save; at every beginning and every opened save | – ; what `keep` gave, or `undefined` |
| `wake`, `stop` | when sound is allowed; for good | – |

- **People**: a part, `shop/people.ts`; who does what is told in `docs/cast.md`. What they say goes to `shop.subtitles`. Marks are in `content/places/shop.ts`, seats are the nodes `sit:*` (`shop.room.small.find('sit:sabri')`), in a car `cars.get(id).seats.driver`. Whoever stands about is a `ground.gate` and one of the `things`, by the name of the person. `shop.alone` is true behind the side door: nobody comes in there, and a car greets you itself.
- **What flies and drips**: a part with `step`; where it comes from says `cars.bay?.view.at('exhaust', out)`, how much of it `cars.bay?.signals`.
- **Dirt on a car**: `cars.bay?.view`, in `view`. It has been brought up to date when you get there.
- **Sounds one sees**: `seen.ts` has two lots of torn paper, one for whoever is in the bay, one for whoever runs within 14 m of you. They change cars and are never made while somebody plays. `shop.sounds` says who wants to see them and how large (`Scene.sounds`, set by the app from the settings).
- **What the papers of the interface sound like**: `App.ui` tells `src/app/paper-sounds.ts`, which knows nothing of the shop.
- **Patches**: `cars.bay?.view.part(slot)` is where to put one, `hear` tells when one is made.
- **The driver's window**: `window.ts` has a place to lean in there (`WINDOW`), and a hand for `key`, `lights` and `horn`, which are things as long as one leans in. What moves inside a car, key, knobs and the glass of that door, is in `inside.ts`. If somebody sits at the wheel (`seats.driver` has a child) no hand goes in past them, and a click on the key is a sign. Whoever has seated them says what comes of it:

  ```ts
  const window = shop.part('window') as DriversWindow;
  window.asks = (what) => { … };      // 'start' or 'stop': nod, and then car.wish
  window.taken = () => zeyno.sits;    // if a child of the seat says too little
  ```

  Left alone, it happens after a second. For the cast `people.ts` says it: whoever has come with the car and still sits in it has the key.
- **Weather**: set `shop.weather`; the light and the sound of the room follow. Drops are a part. Each day brings its own (`forecast` in `shop/hour.ts`), also the nights that go by behind the shutter.
- **Baked light**: `Room` makes the `Place` of the shop. That one call is what changes, and its `#shine` says what each lamp gives.

## What is loaded when

- **Now**, in `Shop.build`: what the title and the first minute can't do without. The strip on the title waits for it, and it is full: 25 MB.
- **Soon**, a part that returns a promise: fetched as soon as the room stands, beside the title and while the chain is pulled. Nobody waits for it; `shop.soon` holds the promises, and only a play waits until all of it is there. People belong here, for none is seen before `shop.room.shutter.gap` is a hand's width; the tow truck comes this way too.
- **Later**, a part when it first needs it: what only some days have. Nothing so far.

Whatever comes soon or later is drawn once where nobody sees it, as `views.ts` does with a car. Otherwise the graphics card first meets it in the middle of a step, and one feels that.

## The side door

`?visit=<cause>&seed=<n>&who=<owner>&at=<morning|noon|afternoon|evening>&up` opens the shop with exactly that car in the bay, with `up` its bonnet too; the cause `none` is a car that has nothing. Its saves lie in a drawer of their own. Under `?test=1` (docs/testing.md) `state()`, `text()` and `hit(name)` know every one of the things, and `send` takes `shutter`, `minute`, `weather`, `lamps`, `use`, `to`, `put`, `arrive`, `leave` `you` (what only people understand: a nod, a question) and any `command` of the rules (`src/app/shop.ts`). `state().people` says of everybody who, where and what he is doing, `state().story` which scenes run and which are due. The plays are in `tools/plays/shop/`.
