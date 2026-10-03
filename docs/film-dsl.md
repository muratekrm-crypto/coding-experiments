# Writing the monthly films

Every month on the site has a silent, subtitled animated film. The films are scripted as data in `js/films/*.js` and rendered live on a `<canvas>` by the engine in `js/film/`, which has no video files and no audio. This guide covers everything a screenwriter needs. Read it through once, then study `js/films/1914.js` (June 1914), which is the reference film.

## 1. What we are making

- **The look.** Premium, period animation in the manner of *Batman: The Animated Series*: "dark deco", with painted skies, rim-lit silhouettes, hard noir lighting, and a tinted silent-film finish (grain, flicker, iris). The engine supplies the look. Your job is staging and writing.
- **The history is serious.** Every fact on screen must match the research sheets in `research/`. The user asked that dialogue be "researched from the most reliable sources", which leads to the quotation rules in §9.
- **Two languages.** Every line exists in English and Turkish. The site has an EN/TR switch, and the subtitles follow it.
- **Speaker names.** The subtitles always show the speaker's name ("Narrator:", "Enver Pasha:"), so every beat has a `who`.
- **Length.** Every part (topic) of every film must run **at least 120 seconds**. A film has 2–3 parts.

## 2. Files and registration

```js
GW.film("1915-03", {                       // id: "YYYY-MM", or "aftermath"
  title: ["The Straits Hold", "Boğaz Geçilmez"],
  date:  ["March 1915", "Mart 1915"],
  mood:  "dawn",                           // default palette for shots without their own
  poster: [0, 1, 0.5],                     // [part, shot, fraction]: the frame used as the month's poster
  topics: [ /* 2–3 parts */ ]
});
```

- **Files.** One file per writer: `js/films/1914b.js`, `1915.js`, `1916.js`, `1917.js`, `1918.js`. Files are plain browser scripts, not modules.
- **New speakers.** Add them at the top of your file:
  `Object.assign(GW.SPEAKERS, { hakkiBey: ["Captain Hakkı Bey", "Yüzbaşı Hakkı Bey"] });`
  Check `js/films/speakers.js` first, since most people already exist there.
- **Validate constantly.** Run `node tools/validate-films.js js/films/yourfile.js`. It prints every part's running time and every error. Zero errors is required.
- **Look at your frames.** Render contact sheets and view the images:
  `NODE_PATH=/tmp/claude-0/-home-user-coding-experiments/83350925-01a8-5e7b-9e80-dfb519461298/scratchpad/node_modules node tools/film-sheet.js 1915-03 /tmp/claude-0/-home-user-coding-experiments/83350925-01a8-5e7b-9e80-dfb519461298/scratchpad/sheets/1915`
  Use it to check that figures aren't hidden, cars aren't toys, and ships sit on the water.

## 3. Structure

```js
topics: [{
  title: ["The Minefield", "Mayın Hattı"],               // shown on the part's title card
  when:  ["8 March 1915, night", "8 Mart 1915, gece"],   // optional line under the title
  shots: [{
    set: "sea", o: { coast: "straits", forts: true },    // scene and its options (§5)
    mood: "night",                                       // palette (§4)
    cam: "push",                                         // camera (§7)
    where: ["The Narrows · 8 March 1915", "Boğaz · 8 Mart 1915"],  // typed caption, first 9 s of the shot
    fx: "fog",                                           // optional weather: rain | snow | fog | gas
    cast: [ /* actors and vehicles (§6) */ ],
    cue: "ship:move:900",                                // optional cues at shot start (§8)
    beats: [ /* subtitles, in order (§9) */ ]
  }]
}]
```

**Timing.** The engine computes it from the text:

- **Beat length:** 2.4 s + 0.05 s × (characters of the longer language), clamped to 6–14.5 s. Add `hold: ms` to lengthen a beat, for example to let an action finish.
- **Shots:** each shot adds 2.6 s before its first beat and 2.4 s after its last.
- **Parts:** a part shorter than 120 s is stretched, at most ×1.6. Do not rely on stretching: write about 10–13 beats of 110–190 characters per part, so the raw time is already ≥ 120 s. The validator warns when a part is stretched a lot, and fails below 120 s.
- **Silent beats:** `{ pause: 4000 }` holds a moment of action without a subtitle. Use them rarely.

**Shots per part.** Use 3–5, and vary them. A good rhythm:

1. an establishing shot (map, skyline or landscape);
2. people in a room, where decisions are made;
3. the consequence outside (battle, crowd, sea, march);
4. back to a map or to the aftermath.

## 4. Moods (palettes)

| mood | use |
|---|---|
| `night` | blue moonlight, stars. Night attacks, secret meetings, sea at night |
| `dusk` | red-orange sky, the TAS "red sky". Ominous turning points, sunsets over armies |
| `dawn` | violet to peach. Landings, attacks at first light, armistice morning |
| `day` | sepia. Official ceremonies, city streets, documents |
| `amber` | lamplight. Interiors, offices, map rooms |
| `fire` | burning cities, bombardments, riots |
| `gas` | sickly green. Gas attacks only |
| `snow` | Sarıkamış, Carpathians, Russian winters |
| `desert` | Sinai, Mesopotamia, Arabia, Palestine |
| `storm` | grey-green. Naval battles, bad news, rain |

## 5. Sets (`set` + options `o`)

**Coordinates.** The frame is 1600 × 900. The visible band is y ≈ 96–804: letterbox bars cover the rest, and subtitles sit in the bottom bar.

- **People:** feet default to y = 800. They are about 250 px tall (scale `s` 1.4 is the default).
- **Positions:** x runs from 0 (left) to 1600 (right). Keep people within 150–1450.
- **Two people talking:** use x ≈ 560 and 1040, facing each other with `face: 1` / `face: -1`.

### Exteriors

- **`skyline`** — a city across water or roofs, at night or dusk.
  - `city`: istanbul, paris, london, berlin, vienna, petrograd, sarajevo, belgrade, jerusalem, baghdad, washington, ypres, reims, kut, erzurum, damascus, town, village, eastvillage (flat roofs, a small mosque, palms)
  - `harbor`: true adds water in front
  - `lights`: n searchlight beams
  - `zeppelin`: true
  - `fires`: [[x,y],...] burning points with smoke
  - `occ`: bl | br | both | b | tl | tr | none (a blurred foreground corner)
- **`street`** — a one-point perspective street.
  - `vista`: spire | minaret | mosque | eiffel | admiralty | gate (the Brandenburg Gate) | citywall (Jerusalem's walls, the Citadel and the Jaffa Gate) | clock | none
  - `banners`: a colour ("#8f2a22") or `true` for red
  - `banners`, `lit` (0–1, fraction of lit windows), `vy` (horizon)
- **`quay`** — Sarajevo's Appel Quay with the river, the Latin Bridge and a corner building on the right. It also works as any riverside boulevard.
- **`trench`** — inside a trench, looking at the parados.
  - `flares`: n (star shells)
  - `flashes`: true (gun flashes on the horizon)
  - `dugout`: false, `ladders`: false, `water`: true
- **`field`** — a battlefield panorama.
  - `bursts`: n (shell bursts that repeat), `every` (ms)
  - `town`: city key on the horizon; `true` gives a generic town, `"none"` or `false` nothing
  - `trees`: poplar, `river`: true, `wire`: false, `stumps`: false
  - `smoke`: [[x,y]...], `parapet`: true (a sandbag foreground)
- **`nml`** — no man's land seen over a parapet (a field with a parapet).
- **`sea`** — open sea or straits. The horizon is at y 620 (`horizon` to change it).
  - `coast`: straits | left | right | both | cliffs
  - `forts`: true, `searchlights`: true, `guns`: true (flashes from coastal batteries)
  - Ships: far ones at y 630–700 with `s` 0.3–0.6; near ones at y 740–800 with `s` 0.8–1.3.
- **`beach`** — a landing beach under cliffs (Anzac Cove / Helles). Options: `sphinx`: true (the Anzac "Sphinx" crag), `fire`.
- **`mountain`** — ridges.
  - `snow`: true, `fort`: true, `column`: true (a distant marching column)
  - `n` (the column's size), `period`
- **`desert`**
  - `palms`, `town` (`true` gives Baghdad, `"village"` an eastern village), `river`: true (Tigris/Euphrates), `wells`, `arch`: true or an x position (Taq Kasra, the great arch of Ctesiphon)
  - `column`: true (a caravan or army column), `n`
- **`river`** — a riverbank with a town. Options: `town`, `trees`.
- **`station`** — a railway-station hall. Put a `train` in the cast.
- **`forest`** — tree trunks (Compiègne, Argonne). Options: `rail`: true (a railway siding), `shattered`: true.
- **`sky`** — open sky for aircraft. Option: `city` below.
- **`ruins`** — a ruined town. Options: `fires` [[x,y]], `town`.
- **`road`** — a road across country. Options: `hills`, `rifles`, `snow`, `n` (marching figures).

### Interiors: `set: "hall"` with `o.kind`

Rooms are lit like film noir, with window shafts, chandeliers and lamp pools. `occ: "none"` removes the blurred foreground drape or pillar.

- **`palace`** — a grand room with tall windows and drapes.
  - `portrait`: kaiser | fez | true (a painting on the back wall)
  - `throne`: true, `windows`: n, `chandeliers`: [[x,y,scale]...]
  - `outside`: city | trees, `city`: key
  - `plain`: true (simpler walls), `carpet`: false
- **`club`** — a plain palace variant (officers' club, conference room such as Brest-Litovsk).
- **`office`** — a minister's study: bookcase, wall map, window on the city, and a desk with a green lamp.
  - `mapView`: view key or [w,e,s,n]
  - `outside`: trees | city, `city`
  - `hour` (the clock), `desk`: false, `deskX`, `phone`: true
- **`parliament`** — tiers of members, a gallery and a rostrum.
  - `flag`: de | uk | us | fr | tr | …
  - `cheer`: fraction of the shot when the members cheer, `raised`: fraction of raised hands
  - `hats`: list, `lectern`: true (a lectern instead of the rostrum)
  - The speaker stands behind the rostrum at x 800.
- **`carriage`** — the Compiègne railway carriage: panelled, a row of windows onto the forest, a long table. Options: `tableX`, `tableW`, `map`: true.
- **`wardroom`** — a warship interior with portholes and a swinging lamp (Mudros armistice on HMS *Agamemnon*).
- **`sub`** — a U-boat control room with gauges and a periscope at x 800, under red lamps.
- **`versailles`** — the Hall of Mirrors, with a long table.
- **`court`** — a courtroom (Sarajevo trial, courts-martial). It has a judges' bench; `dock`: false removes the dock.
- **`cellar`** — a vaulted cellar or fort gallery with one bulb. Options: `bulb`: false (a lantern instead), `flicker`: true.
- **`hospital`** — a long ward with beds.
- **`tent`** — a field HQ tent with a lantern, a map table and an open flap. Option: `outside`: none.
- **`bridge`** — a warship's bridge: windows on the sea, distant gun flashes, a wheel.
- **`dugout`** — a trench dugout: candle, field telephone, map, bunk. Option: `shells`: n (dust falling from shellfire).

**Props.** Any set accepts `props: [{ k, x, y, s, face, front, flag, w }]`:

- `table` (options `w`, `cloth`, `papers`, `map`)
- `desk`, `lectern`, `rostrum`, `chair`, `armchair`, `throne`
- `telegraph`, `typewriter`, `globe`, `flagstand` (with `flag`), `easel`, `mapboard`
- `bed`, `bunk`, `crate`, `phone`, `candle`, `lamp`, `wheel`, `binnacle`, `dock`, `bench`, `stove`, `bust`, `pillar`, `gramophone`

`front: true` draws the prop in front of the actors, as a table in front of seated delegates is.

### Maps: `set: "map"`

A lamp-lit staff map on aged paper, with coastlines, rivers, graticule, cartouche, compass and scale. Use one map in most parts to orient the viewer.

- **Frame and labels**
  - `view`: a key in `js/film/geo-places.js → GW.VIEWS` (europe, west, flanders, somme, verdun, marne, channel, east, prussia, galicia, balkans, serbia, italy, isonzo, dardanelles, straits, turkey, caucasus, sarikamis, mesopotamia, kut, palestine, sinai, arabia, mideast, blacksea, northsea, atlantic, russia, macedonia, romania, baltic, mediterranean), or a box `[west, east, south, north]`
  - `title`, `sub`: [en, tr] for the cartouche
  - `stamp`: [en, tr], a violet rubber stamp ("Secret", "June 1914")
  - `places`: keys that must be labelled, emphasised. The keys are listed in `GW.PLACES`.
  - `rank`: 1–3, how many minor places to show
- **Fronts** — `fronts: [{ key | pts, side, dir, at:[f0,f1], label:[en,tr], w }]`
  - The line draws itself between fractions f0 and f1 of the shot.
  - `key` names a line in `GW.FRONTS`: wf1914, marne1914, wf1918, wf1111, ef1914, ef1915, ef1916, ef1917, it1915, piave1917, macedonia, caucasus1914, caucasus1916, gaza1917, judea1917, sharon1918, suez, anzac, helles, mines. Or give `pts: [[lat,lon],...]`.
  - `dir`: 1 | -1 flips which side the teeth point.
  - Morph one front into another with `{ key: "wf1914", to: "marne1914", at: [0.3, 0.7] }`.
- **Moves and marks**
  - `arrows: [{ from, to, side, at:[f0,f1], w, bend, label }]` — thick hatched advance arrows. `from`/`to` are a place key or [lat, lon].
  - `routes: [{ pts:[place|[lat,lon],...], side, at, ship: false, label }]` — dashed voyages with a ship glyph.
  - `pins: [{ at, side, t, label }]` — flag pins that drop in at fraction t.
  - `rings: [{ at, t, r }]` — a hand-drawn red ring.
  - `notes: [{ at, t, text:[en,tr], dx, dy }]` — a typed paper slip.
  - `areas: [{ pts:[[lat,lon],...], side, at }]` — hatched occupied or claimed territory.
- **Sides (colours):** e = Entente (red), c = Central Powers (dark blue-black), n = neutral (ochre), g = Arab Revolt (green), k = black.
- **Camera:** `{ m: "push", at: "sarajevo" }` pushes in on a place.

### Squares: `set: "square"`

A crowd before a building, with a speaker on a balcony or on steps.

- `building`: palace (Berlin), winter (the Winter Palace, with the Alexander Column), mosque (Fatih), townhall, moorish (Sarajevo's Vijećnica)
- `balcony`: [x, y] (default [800, 430]), or `steps`: true (default [800, 600])
- `drape`: flag key hung on the balcony
- `crowd: { cheer: fraction, raised, hats: [...], flags: "#8f2a22" }`
- `banners`: [flag keys], `city`, `lit`, `flicker`: true (torches)
- **The speaker:** put them in the cast at the balcony, `{ x: 800, y: 430, s: 0.5, depth: 0.46 }`, or on the steps, `{ y: 624, s: 0.6, depth: 0.46 }`.

## 6. Cast

```js
{ id: "enver", k: "pasha", x: 600, face: 1, act: "stand" }
```

**Common fields**

- `id` — name the actor with the speaker id, so the figure gestures while that speaker's line is on screen, or set `who: "speakerId"`
- `x`, `y` (default: the floor, y 800), `s` (default 1.4), `face` (1 right, -1 left), `depth` (below 1 is further back: drawn behind nearer things, with slower parallax)
- `act` — the starting action (§8), `arg`
- `move: [x0, x1, f0, f1]` — walk from x0 to x1 between fractions f0 and f1 of the shot
- `t0`, `t1` — appear and disappear, as fractions of the shot

**Figures: `k` (kind)**

`soldier`, `officer`, `pasha` (kalpak, epaulettes), `kaiser`, `emperor` (Franz Joseph, Karl), `tsar`, `sultan` (fez and frock coat), `diplomat` (top hat), `minister` (bareheaded frock coat; fez if `side: "tr"`), `civ` (bowler), `worker` (flat cap), `lenin`, `woman`, `nurse`, `sailor`, `admiral`, `arab` (keffiyeh and robe), `imam`, `clerk`, `child`, `pope` (white cassock), `priest` (black cassock, biretta), `orthodox` (black robe, kalimavkion, beard).

Riders of `horse` and `camel` (and the driver of a `lorry`) take `hat` too, e.g. `hat: "kalpak"` for an Ottoman cavalryman; `rider: false` leaves the saddle empty.

- **`side`** chooses the uniform colour and, for soldiers, the helmet by year (`yr`, which defaults to the film's year): de, at, fr, uk, tr, ru, us, it, rs (Serbia), bg, au (Anzac), in (India), arab, be (Belgium: dark blue in 1914, khaki from 1915), gr (Greece), pt (Portugal), ro (Romania), jp (Japan), ie (Irish Volunteers, 1916), me (Montenegro), cz (the Czechoslovak Legion). The French in 1914 wear blue coats and red trousers automatically. Germans wear the Stahlhelm from 1916, the British the Brodie from 1916, the French, Italians and Belgians the Adrian from 1916, and the Austro-Hungarians the Stahlhelm from 1917.
- **Costume overrides**
  - `hat`: peak, cap, boater, pickel, stahl, brodie, adrian, kepi, kabalak, kalpak, fez, papakha, top, bowler, slouch, campaign, keffiyeh, turban, sailor, flatcap, nurse, womanhat, bun, bare, zucchetto, biretta, kalimavkion, scarf (a headscarf; `bun` is hair gathered at the back)
  - `mus`: kaiser, walrus, brush, beard, goatee, mutton
  - `col`: "#hex" uniform or coat colour, `legs`: "#hex", `coat`: great | officer | frock | suit | dress | robe
  - `glasses`, `medals`, `cane`, `binoc`, `paper` (holds a sheet when reading), `flag`: "#hex" (carries a flag)
  - `rifle`: false, `sword`: false, `pack`: false, `bag`, `bundle`, `lamp`, `shell` (carries a big shell on the shoulder, as Seyit Onbaşı did, with `act: "carry"`)
  - `gasmask`: true (a respirator with goggles and hose), `camera`: true (a plate camera on a tripod; use with `act: "look"`)
  - Seated figures (`sit`, `sitTalk`, `sign`, `type`) get a seat that suits the place: a chair indoors and in streets, a stool in cellars, tents and submarines, a crate in trenches and dugouts, a rock in the desert and mountains. No seat is added when a seat prop (chair, bench, crate, bunk…) stands within 70 px. Set `seat: "chair"|"stool"|"crate"|"rock"` to choose, or `noChair: true` for none.
  - `yr` sets the year of the uniform (helmets and colours change over the war). It defaults to the film's year, so it only needs setting to show an earlier or later kit.

**Vehicles: `k`**

- **`ship`**
  - `ship`: dread | pre | bc | cruiser | destroyer | minelayer | steamer | liner | sub | barge | dhow (a sailing boat or yacht)
  - `lights`: true
  - Cues: `id:fire` (repeats every `rate` ms), `id:sink` (with `sinkDur`, `sinkDir`), `id:dive` (subs), `id:move:x[:speed]`. Speed is in px/ms per unit of scale; 0.05 is the default for ships.
- **`boat`** — a ship's boat or launch full of men.
- **`plane`** — `plane: "tri"` for a triplane; `bank` for tilt. Planes fly at y 200–500.
- **`zeppelin`**
- **`tank`**
- **`train`** — `cars`: n, `lit`.
- **`car`** — an open staff car.
  - `occ: [[dx, "hat", plume?], ...]` gives the passengers.
  - **Put cars a little behind the people:** `y: 742, depth: 0.9, s: 1.7`. A car on the same line as the actors at scale 1.4 looks like a toy.
- **`lorry`** — a lorry with a canvas tilt (the Voie Sacrée, supply columns). Same staging as `car`, at `s` 1.1–1.5.
- **`taxi`**
- **`gun`** — a field gun. Options: `elev` (radians), `rate`. Cue `id:fire` makes it recoil with a muzzle flash and smoke.
- **`mg`** — a machine gun; `id:fire` gives continuous flashes.
- **`horse`** (`rider`: false for a riderless horse), `camel`, `cart`, `table`

## 7. Camera: `cam`

| value | effect |
|---|---|
| `"still"` | a slight drift |
| `"push"` / `"pull"` | a slow zoom in or out |
| `"panL"` / `"panR"` | a lateral drift |
| `"rise"` / `"sink"` | a vertical move |
| `{ m: "track", id: "car" }` | follows an actor |

- **Object form:** `{ m: "push", at: [x, y] | "actorId" | placeKey (maps), k0, k1, hand: 1 }`
- **`hand`** adds a handheld jitter, for battle only.
- **Parallax:** the camera moves the layers at different speeds.

## 8. Actions and cues

Cues from the shot's own `cue` and from every beat are gathered and run in time order, so a move cued on the shot and a later move cued on a beat chain up correctly.

**Actions** (cast `act`, or cues `id:action[:arg[:speed]]`)

- **Standing and posture:** `stand`, `idle`, `attention`, `sit`, `sitTalk`, `kneel`, `crouch`, `bow`
- **Moving:** `walk:x`, `march:x`, `run:x`, `charge:x`, `limp`, `carry:x` (holds something overhead; use with `shell: true` for Seyit), `stop`, `turn`, `face:1|-1`
- **Paperwork:** `sign` (seated, writing), `type`, `read`
- **Gestures:** `point[:angle]` (arm angle in radians; 1.75 is level, 2.4 raised, as in a throw), `salute`, `raise` (fist or arm up), `cheer`, `wave`, `shake` (hand held out; stage two actors facing each other), `look` (binoculars)
- **Fighting:** `aim` (kneeling with rifle), `shoot` (pistol), `fall` (falls and stays where he fell), `dead` (already lying on the ground; as a starting `act` or a cue)

**Cue strings** hang on a beat (`cue: "..."`) or on the shot.

- Tokens run left to right. `+2.5` sets the offset in seconds from the start of the beat for the tokens that follow it.
- `id:action[:arg[:speed]]`, for example `enver:walk:900`, `car:move:1500:0.12`, `ship1:fire`, `ship2:sink`.
- `boom:x:y[:size[:z[:w]]]` — an explosion. Size is around 0.5–1.5. z is the depth (1 is the actor plane, 0.6 is middle distance). A `w` at the end makes a water splash.
- `mine:x:y[:size[:z]]` — a great mine or ammunition explosion (Messines, Haydarpaşa, Halifax): a blast, then a column of fire and earth that lasts about nine seconds. Size is around 1.5–3.
- `flash[:0-1]` (a screen flash), `shake[:px]`, `muzzle:x:y[:size]`, `cheer` (the set's crowd cheers).

Put action on the beat that talks about it: the signing on the line that says "signed", the explosion on "the bomb burst". Always check the timing in a contact sheet at several fractions.

## 9. Beats and the quotation rules

```js
{ who: "enver", say: ["English line", "Türkçe satır"], q: "doc", src: "Source, date, archive or edition", cue: "enver:point", hold: 1500 }
```

- **`who`** — a speaker id from `GW.SPEAKERS`, or an inline `["A Kurdish shepherd", "Kürt bir çoban"]`. The narrator is `"nar"`.
- **`q` marks quotations.** The subtitle shows the mark.
  - `q: "doc"` (shown as ⁘) — the words are documented: a surviving text such as a telegram, speech, order, diary, treaty or trial record, translated faithfully. `src` is required.
  - `q: "para"` (shown as ≈) — a close paraphrase of a documented statement. `src` is required.
  - `q: "att"` (shown as ⁘?) — an attributed saying, reported by a witness or a later memoir, or disputed. `src` must name who reported it.
  - **No `q`** — dramatised narration or dialogue. It must never put a specific false claim, promise or famous-sounding line into a real person's mouth. Keep invented dialogue plain and functional ("Signal the fleet." / "They are through the wire!"), or give the words to the narrator. When in doubt, use the narrator.
- **Never invent quotations.** If the research sheet marks a quote ⚠, LEGEND or unverified, either leave it out or use it as `q: "att"` while saying in the narration that it is disputed. For example: *"He later claimed he had said…"*, *"The famous words 'Ils ne passeront pas' were a later condensation of Nivelle's order."*
- **Apply the corrections in `research/*.md`** (the ✗ items). Examples:
  - **Sarıkamış:** about 60,000 total losses (Çakmak), not 90,000.
  - **Seyit Onbaşı:** the shell weighed 215 kg, not 276, and the famous photograph was staged later.
  - **Nusret:** commanded by Hakkı Bey; the mining was directed by Hafız Nazmi Bey.
  - **Ölmeyi emrediyorum:** attributed, from Kemal's own account, and the regiment was not wiped out that day.
  - **"Johnnies and Mehmets":** no text of it exists before 1953.
  - **Numbers:** give casualty figures as ranges when the sources disagree.
- **Line length:** about 110–190 characters per line in each language. Split longer thoughts into two beats.

### Close-ups and dialogue scenes

- **The camera covers dialogue by itself.** When a beat's `who` is an actor on screen (the cast `id`, or the cast's `who`), the player cuts to a close shot of that actor, from about the knees up, with look room ahead of the face and the scenery thrown out of focus. When the line ends it cuts back to the shot's own camera. Narration stays wide. Two actors speaking in turn give shot and reverse shot. Turn it off with `cover: false` on a beat, a shot or the whole film (for example when the speaker is tiny in a vast landscape and the wide view matters).
- **Stage dialogue for the close-up.** Give the speakers room (at least 220 px apart), face them towards each other, keep them clear of the frame edges and of foreground props, and give them a gesture cue (`point`, `raise`, `salute`, `shake`, `read`) on their line.
- **Dialogue makes a film, not narration alone.** Aim for at least three or four spoken lines per part where the story has people in it: real people with documented words (`q: "doc"`, `"para"`, `"att"` with `src`), and unnamed people (a sentry, a nurse, a stretcher-bearer, a villager) with plain dramatised lines grounded in letters, diaries and oral histories of the time. Never give a real, named person invented words.

## 10. Language and tone

- **The register is clear, vivid and easy to understand.** The user asked for "good language, easy to understand". Use short sentences, concrete nouns, no jargon, no purple prose, and one idea per beat.
- **Teach as you go.** Say who someone is on first appearance ("Enver Pasha, the Minister of War…") and why a place matters.
- **Turkish must be natural, educated Turkish,** not word-for-word. Use correct diacritics (ç ğ ı İ ö ş ü, and â/î/û where standard, as in *Kût'ül-Amâre*, *hâlâ*, *Âlî*). Use Turkish historical usage for names and places:
  - İstanbul (Constantinople in English), Çanakkale, Boğaz, Arıburnu (Anzac Cove), Seddülbahir (Helles), Conkbayırı (Chunuk Bair), Anafartalar
  - Kût'ül-Amâre, Sarıkamış, Kafkas Cephesi, Kudüs, Bağdat, Şam, Halep, Musul, Basra, Medine, Mekke, Süveyş Kanalı
  - Saraybosna, Viyana, Petersburg/Petrograd, Selanik, Varşova, Sofya, Bükreş
  - Titles: Enver Paşa, Talat Paşa, Cemal Paşa, Mustafa Kemal (Bey until 1916, then Paşa), Mareşal Liman von Sanders
  - Dates: "18 Mart 1915"
- **English** uses British spelling (manoeuvre, defence), and the period names Constantinople and Petrograd where natural.
- **Balance.** Show the war from every side, and give the Ottoman fronts proper weight: this is a Turkish-English site. Avoid nationalist myth-making on any side. Civilians count too: refugees, famine, the Armenian deportations of 1915 (use the neutral, accurate language of the research sheets and say what the sources say), prisoners and the wounded.

## 11. Staging recipes

- **Signing a treaty.** Use `hall` with kind carriage, versailles or palace. Seat the signer at `x: 540, act: "sit"`; witnesses stand at x 1000–1200 facing left. On the "signed" beat, cue `signer:sign`.
- **A speech.** Use `parliament`, with the speaker id at x 800 (the rostrum covers the legs) and `o.cheer` for the applause. Or use `square` with a balcony speaker.
- **Deciding a war.** Use `office` or `palace`. Two or three figures; one reads a telegram (`act: "read", paper: true`); cue `point` on the decisive line; `cam: "push"`.
- **An infantry attack.**
  - Use `field` or `nml` with bursts, mood dawn or dusk, `cam: { m: "panR", hand: 1 }`.
  - Soldiers: `act: "charge", move: [150, 1100, 0.1, 0.9]`.
  - On the fatal beat, cue `boom`s at y 700–790 and `soldierId:fall`.
- **Trench life.** Use `trench` with flares, 2–3 soldiers (`crouch`, `look` with `binoc: true`, `sit`), and a sentry.
- **A naval action.**
  - Use `sea` with mood storm or dawn; ships at y 660–790; cue `id:fire`, then `boom:x:y:1:1:w` (splashes) near the enemy, then `id:sink`.
  - A mine: cue `boom` at the ship's waterline with `w`, then `sink`.
- **Gallipoli landing.** Use `beach` at dawn; `boat` actors moving in (`move`); soldiers running with `run:x`.
- **Winter march.** Use `mountain` with `snow: true, column: true`, `fx: "snow"`; figures `limp`.
- **Desert.** Use `desert` with a `camel` and `arab` figures, or a British `column`.
- **Railway.** Use `station` with a `train` (Lenin's sealed train, mobilisation); `forest` with `rail: true` for Compiègne.
- **Explaining strategy.** Use `map` with fronts, arrows and pins, `cam: { m: "push", at: placeKey }`, and time `at` to match the beats. A shot of 3 beats runs about 30 s, so `at: [0.2, 0.55]` lands during the second beat.

## 12. Checklist before you finish

- [ ] `node tools/validate-films.js js/films/<file>.js`: 0 errors, and every part ≥ 120 s.
- [ ] Every line is in both languages. The Turkish is natural, with diacritics.
- [ ] Every `q` has a `src`. No legends are presented as fact.
- [ ] Numbers and dates match the research sheets, corrections included.
- [ ] Contact sheets checked: nobody is hidden behind props, and the staging reads.
