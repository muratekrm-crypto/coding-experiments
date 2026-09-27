# WW2 CHRONICLE — FROM-SCRATCH REBUILD SPECIFICATION (v2)

This is the binding contract for a clean-room rebuild of a bilingual WWII
educational website. Ten agents build independent parts in parallel; this file
is the ONLY shared interface. Follow it exactly — another agent's code will
call yours sight unseen.

## The user's commands (the requirements)

1. A website explaining the Second World War **month by month**, with **very,
   very detailed** information, researched against the standard scholarly
   literature (the corpus of known historians), facts checked; **classic
   design**, clear easy-to-understand language, and an **EN/TR language
   toggle**.
2. Incorporate material from the publications and talks of **İlber Ortaylı**
   and **Celâl Şengör**.
3. That material must appear **inside the month cards** (as margin notes), not
   only in a separate section — it must deepen the months themselves.
4. An **animated film for every month**, depicting that month's developments
   (agreements, congresses, battles). Dialogue researched from the most
   reliable sources; **no audio — subtitles carry the speech**. Stylized,
   high-quality, dark-toned animation in the spirit of *Batman: The Animated
   Series*. A **▶ play button under every month** triggers that month's film.
5. The animation must look **premium and genuinely 20th-century**: the look is
   defined by an analysis of **20 WWII-era / WWII-themed animated works** and
   the films must look like them (film-print treatment, period technique).
6. **Speaker names must appear in the subtitles** when a line is spoken.

## Hard rules (apply to every agent)

- Work ONLY inside `/home/user/coding-experiments/ww2v2/` (your assigned files)
  and your own subfolder of the scratchpad for tests:
  `/tmp/claude-0/-home-user-coding-experiments/09048fa1-9c0b-5352-87ae-49bf6d64b99e/scratchpad/`
- An older implementation exists at `/home/user/coding-experiments/ww2-chronicle/`.
  **Do NOT open, read, copy or reuse it.** This is a clean-room rebuild.
- Do NOT run `git commit`/`git push`, do NOT publish artifacts, do NOT touch
  files owned by other agents.
- No external dependencies of any kind: no CDN scripts, no web fonts, no
  images. System fonts only (Georgia serif + Courier New mono). The site must
  work offline from `file://`.
- Every human-visible string is a `{ en: "...", tr: "..." }` pair. Turkish must
  be natural, idiomatic, contemporary Turkish (not translationese). EN numbers
  `127,000`; TR numbers `127.000`. Dates: EN `10 May`, TR `10 Mayıs`.
  Typographic quotes “ ” in both languages.
- Do not put any AI-model identifiers into any file.
- JavaScript: ES5-compatible style (var, function), IIFE modules, no build
  step. Every file must pass `node --check`.

## Content ethics (non-negotiable)

- **Never draw or name-render hateful symbols** (no swastikas, SS runes, etc.).
  Banners/flags of the Third Reich are abstract dark shapes; Allied and Soviet
  flags may be drawn.
- **Holocaust content**: factual, sober prose in the timeline (it must not be
  omitted); in films, Holocaust-related scenes use ONLY a quiet candle-lit
  memorial treatment or silent restrained imagery (empty trains, falling snow).
  Never spectacle, never atrocity imagery.
- **Atomic bombings & Trinity**: the *Barefoot Gen* protocol — silence,
  white-out, drained colour, black rain. No triumphant mushroom-cloud
  spectacle.
- **Quotations**: only documented, historically attested quotes, worded
  accurately. If unsure of exact wording, verify with a web search or convert
  to unquoted narration. Paraphrases must never sit inside quotation marks.
- **Ortaylı and Şengör**: paraphrase only, each item with a named source
  (book / column / broadcast). İlber Ortaylı died on 13 March 2026 — always
  (1947–2026), never present him as living. Şengör (b. 1955).
- **Known fabrication to EXCLUDE**: the alleged 1932 Atatürk–MacArthur
  "prophecy" interview (a 1951 Cold War fabrication). Do not use it.
- **Contested figures use scholarly ranges**, never false precision:
  total dead 70–85 million; Soviet dead 24–27M; Holocaust ≈ six million Jewish
  victims; Dresden 22,700–25,000; Leningrad siege civilians ~0.8–1.1M; Bengal
  famine 2–3M; China 15–20M; Hiroshima ~90,000–166,000 by end of 1945;
  Nagasaki ~60,000–80,000.

## File layout & ownership

```
ww2v2/
  index.html            AGENT-SHELL
  css/style.css         AGENT-SHELL
  js/app.js             AGENT-SHELL
  README.md             AGENT-SHELL
  js/cinema.js          AGENT-ENGINE
  CINEMA-STYLE.md       AGENT-ENGINE
  js/data/prelude.js    AGENT-DATA-A   (1919 – Aug 1939)
  js/data/y1939.js      AGENT-DATA-A
  js/data/y1940.js      AGENT-DATA-A
  js/data/y1941.js      AGENT-DATA-B
  js/data/y1942.js      AGENT-DATA-B
  js/data/y1943.js      AGENT-DATA-C
  js/data/y1944.js      AGENT-DATA-C
  js/data/y1945.js      AGENT-DATA-D
  js/data/extra.js      AGENT-DATA-D   (aftermath, stats, sources)
  js/data/voices.js     AGENT-VOICES
  js/data/notes.js      AGENT-VOICES
  js/films/f1939.js     AGENT-FILMS-A
  js/films/f1940.js     AGENT-FILMS-A
  js/films/f1941.js     AGENT-FILMS-A
  js/films/f1942.js     AGENT-FILMS-B
  js/films/f1943.js     AGENT-FILMS-B
  js/films/f1944.js     AGENT-FILMS-C
  js/films/f1945.js     AGENT-FILMS-C
```

`index.html` loads scripts in exactly this order:
prelude, y1939…y1945, voices, notes, extra, cinema.js, f1939…f1945, app.js.

## Data schemas

Every data file is defensive about namespace creation.

### Years & months (y19NN.js)

```js
window.WW2 = window.WW2 || {};
WW2.years = WW2.years || [];
WW2.years.push({
  y: 1940,
  title: { en: "The West Falls", tr: "Batı Düşüyor" },      // volume title
  intro: { en: "…2–3 sentences…", tr: "…" },                 // year intro
  months: [{
    m: 1,                                                    // 1–12
    title: { en: "The Coldest Winter", tr: "En Soğuk Kış" }, // month headline
    intro: { en: "…1–2 sentences…", tr: "…" },
    events: [{
      d: "10–15",                       // day or day-range, string, no month name
      h: { en: "…headline…", tr: "…" },
      x: { en: "…2–4 rich sentences…", tr: "…" },
      tags: ["west","dip"]              // 1–3 tags from the canonical set
    } /* 5–8 events per month */]
  } /* … */]
});
```

Month coverage (73 months total): 1939 → months 9–12; 1940–1944 → 1–12;
1945 → 1–9. `app.js` sorts years by `y` and months by `m` (load order never
matters).

Canonical tags (use only these):
`west` Western Front / Batı Cephesi · `east` Eastern Front / Doğu Cephesi ·
`pac` Pacific / Pasifik · `med` Mediterranean & Africa / Akdeniz ve Afrika ·
`sea` War at Sea / Deniz Savaşı · `air` Air War / Hava Savaşı ·
`hol` The Holocaust / Holokost · `tr` Türkiye / Türkiye ·
`dip` Politics & Diplomacy / Siyaset ve Diplomasi ·
`home` Home Fronts / Cephe Gerisi · `sci` Science & Production / Bilim ve Üretim ·
`asia` China–Burma–India / Çin-Burma-Hindistan

### Prelude (prelude.js)

```js
WW2.prelude = [ { d: "28 June 1919", dTr: "28 Haziran 1919",
  h: {en,tr}, x: {en,tr}, tags:[…] }, … ];   // ~18–22 entries, 1919–Aug 1939
```

### Extra (extra.js)

```js
WW2.aftermath = [ same shape as prelude, 1945–1957, ~12 entries ];
WW2.stats = [ { k: {en,tr}, v: {en,tr}, note: {en,tr} }, … ];  // ~13 rows, ranges
WW2.sources = [ { g: {en,tr},                                   // group name
                  items: [ { t: "Author, *Title* (Year)", n: {en,tr} }, … ] }, … ];
```

Sources must honestly present the scholarly corpus (Weinberg, Overy, Beevor,
Evans, Kershaw, Friedländer, Hastings, Toll, Frank, Snyder, Tooze, Mazower,
Shirer as period source, official multi-volume histories — UK, US Army green
books, Germany and the Second World War/DRZW, Soviet/Russian histories —
plus Turkish scholarship and the works of Ortaylı & Şengör), grouped, with a
one-line bilingual note each. ~9 groups.

### Voices (voices.js)

```js
WW2.voices = {
  disclaimer: {en,tr},           // "paraphrases, not quotations; sources named"
  people: [{
    id: "ortayli",
    name: "İlber Ortaylı",
    life: "1947–2026",
    bio: {en,tr},                // 3–4 sentences, accurate
    views: [{ t: {en,tr},        // topic title
              x: {en,tr},        // 3–5 sentence faithful paraphrase
              src: "named book/column/broadcast" }, …]  // ≥4 views
  }, { id: "sengor", name: "Celâl Şengör", life: "b. 1955", … }]
};
```

### Margin notes (notes.js)

```js
WW2.notes = {
  "1943-01": [{ who: "o"|"s", x: {en,tr}, src: "…" }],   // 1–2 notes per key
  …  // 20–24 month keys total, only months they demonstrably wrote/spoke about
};
```

## Design system (SHELL owns it; ENGINE must harmonise)

Classic "wartime dispatch archive": aged newsprint & letterpress.

```css
:root {
  --paper:#ebe4d1; --paper2:#e2d8bf; --ink:#211c13; --ink2:#4a4136;
  --crimson:#8e1b1b; --brass:#8a6d2f; --rule:#b5a98c;
  --serif:Georgia,'Times New Roman',serif; --mono:'Courier New',monospace;
}
```

- Masthead: huge letterpress serif site title (EN/TR swaps), small-caps mono
  kicker, thin double rules. Sticky year navigation (1919–39 · 1939 … 1945 ·
  aftermath · voices · cost · sources) + EN|TR toggle (also in masthead).
- Month card: mono datestamp column (e.g. `TEMMUZ 1943`), serif body; event
  rows with day, bold headline, tag chips (small-caps mono, muted), 2–4
  sentence body. Margin notes render inside the card as indented marginalia:
  brass left rule, italic serif, signature line "Kenar notu — İlber Ortaylı"
  plus source in mono small print.
- Under every month: `.month-film` strip with
  `<button class="film-btn" data-film="YYYY-MM" data-mname="July 1943">▶ …</button>`
  and a short mono note. Strings: EN "▶ Watch this month's film" /
  TR "▶ Bu ayın filmini izle".
- Print stylesheet hides nav, `.month-film`, `.cinema-overlay`.
- Responsive to 360px; no horizontal scroll.

### Language behaviour (app.js)

- `localStorage 'ww2.lang'`; default from `navigator.language` (`tr*` → tr).
- Toggle re-renders in place, preserves scroll position, sets
  `document.documentElement.lang`.
- Month names: EN January… / TR Ocak, Şubat, Mart, Nisan, Mayıs, Haziran,
  Temmuz, Ağustos, Eylül, Ekim, Kasım, Aralık.
- `app.js` binds ONE delegated click handler: `[data-film]` →
  `CINEMA.play(key, { lang: currentLang, title: btn.dataset.mname })`.
  Render film strip only when `window.WW2FILMS && WW2FILMS[key]` exists.

## THE CINEMA — engine contract (cinema.js)

Global `window.CINEMA`:

- `CINEMA.play(key, opts)` → bool. `opts = { lang:'en'|'tr', title:'June 1944', rate:1 }`
  (`rate` multiplies playback speed, for tests). Builds overlay if needed,
  locks scroll (`html.cinema-lock{overflow:hidden}`), plays the film.
- `CINEMA.close()`, `CINEMA.seek(seconds)`, `CINEMA.scenes` (the registry
  object, scene name → function), `CINEMA._state()` →
  `{ t, dur, done, paused, shots:[{name, at, d}] }` or null.
- Canvas 960×540. Overlay DOM (exact classes — CSS lives in style.css, but
  the ENGINE injects any cinema-specific extra styles itself if needed):

```
.cinema-overlay > .cinema-frame >
  .cinema-bar > .cinema-title | .cinema-hint | button.cinema-close
  .cinema-stage > canvas | .cinema-subs | button.cinema-replay
  .cinema-progress > i
```

- Click canvas = pause/resume; Esc = close; ✕ = close; replay button appears
  at the end. Hint text localized ("click to pause · Esc to close" /
  "duraklat: tıkla · kapat: Esc").
- The render loop MUST be crash-proof: re-arm requestAnimationFrame FIRST,
  then draw inside try/catch. A drawing bug may never freeze the player.

### Film data format (what film agents write)

```js
window.WW2FILMS = window.WW2FILMS || {};
(function (F) {
F["1944-06"] = { shots: [
  { s: "title", d: 3.4, p: { t: { en:"JUNE 1944", tr:"HAZİRAN 1944" },
                             subT: { en:"The Longest Day", tr:"En Uzun Gün" } } },
  { s: "landing", d: 10, p: { craft: 5, cliff: 1 },
    sub: [[.05, { en:"…", tr:"…" }], [.55, { en:"…", tr:"…" }]] },
  …
] };
})(window.WW2FILMS);
```

- `d` = seconds (3–12). `sub` = `[fractionOfShot, {en,tr}]`, ascending
  fractions in [0,1); each subtitle shows until the next one (or shot end).
- Every film: 4–6 shots, 35–60 s total, first shot is a `title` card with the
  month name and an evocative episode subtitle. The engine auto-appends a
  `— FIN — / — SON —` card; film agents must NOT add one.
- **Speaker convention (command 6)**: a subtitle that is speech or a quoted
  document starts with an ALL-CAPS head and a colon:
  `"CHURCHILL: “We shall never surrender.”"`,
  `"A SOLDIER'S LETTER: “…”"`, `"EISENHOWER, to the invasion force: “…”"`.
  The engine splits a head whose first word is uppercase (or a fully
  uppercase head) into a name label rendered in brass small-caps ABOVE the
  italic ivory subtitle line (`.cinema-who` above `.cinema-line`). Timestamps
  like `17:00` and ordinary narration must never split. Use the prefix in BOTH
  languages. Plain narration takes no prefix.

### Scene registry (ENGINE must implement all; FILMS may use only these)

Params listed are the contract; unknown params are ignored; every param is
optional with sensible defaults; unknown scene name → engine renders `noir`
fallback (never crash).

| scene | purpose | params |
|---|---|---|
| `title` | letterpress title card | `t:{en,tr}`, `subT:{en,tr}`, `small`, `end` |
| `city` | skyline (Blitz, liberation, home front) | `skyMode:'night'\|'day'\|'dusk'\|'dawn'\|'red'`, `burn`, `searchlights:0–3`, `planes:int`, `bombs`, `rain`, `snow`, `landmark:'eiffel'\|'bigben'\|'kremlin'\|'brandenburg'\|'liberty'\|'galata'\|'none'`, `crowd`, `lights:0–2`, `fireworks`, `moon`, `flags` |
| `map` | parchment briefing map | `labels:[{x,y,t:{en,tr},s?}]`, `arrows:[[x0,y0,x1,y1],…]`, `dots:[[x,y],…]`, `front:[[x,y],…]`, `frontShift:px`, `stain:{x,y,r}`, `compass` (coords are 0–1 fractions) |
| `conf` | conference / signing room | `n:int figures`, `sign`, `flags`, `banners`, `mood:'tense'\|'formal'` |
| `naval` | sea war | `ships:int`, `types:['warship'\|'carrier'\|'uboat'\|'liner'\|'small',…]`, `skyMode`, `moon`, `flash`, `sink`, `sinkIdx`, `burnIdx`, `ice`, `little`, `convoy`, `planes:int` |
| `desert` | North Africa armour | `night`, `tanks:int`, `dust`, `wire`, `guns` |
| `winter` | snowbound column | `n:int`, `rifles`, `blizzard`, `dir:-1\|1`, `tanks:int`, `fires` |
| `air` | air battle | `skyMode`, `bombers:int`, `fighters:int`, `tracers`, `flak`, `contrails`, `cityBelow`, `kind:'bomber'\|'stuka'\|'b29'\|'fighter'\|'biplane'` |
| `radio` | broadcast / listeners | `mic`, `family`, `dial` |
| `march` | column on the move | `n:int`, `mood:'grim'\|'victory'\|'weary'`, `snow`, `flags`, `dir`, `city` |
| `memorial` | quiet remembrance | `candles:int`, `names`, `star`, `fence` |
| `landing` | amphibious assault | `night`, `craft:int`, `cliff`, `jungle`, `tracers`, `smoke` |
| `flash` | atomic protocol ONLY | `desert` (Trinity) else city silhouette; time-driven: drained scene → silent white-out → negative beat → drained grey + black rain |
| `deck` | carrier/battleship deck | `table`, `crowd`, `planes:int`, `guns` |
| `noir` | desk, documents, lamplight | `desk`, `lamp`, `blinds`, `papers`, `figure` |
| `train` | train across landscape | `grim` (deportation → silent, dark, restrained), `snow`, `dir` |
| `flagraise` | flag over ruins/summit | `hill`, `ruins`, `n:int` |
| `tanks` | armour advance | `n:int`, `snow`, `mud`, `dir`, `wrecks` |
| `barricade` | uprising / street fight | `fires`, `n:int`, `flags`, `ruins` |
| `factory` | war production | `planes`, `tanks`, `women`, `sparks` |

### The premium period look (command 5) — the quality bar

The ENGINE agent analyses these twenty works (verify details by web search as
needed) and writes `CINEMA-STYLE.md`: a reference table (work → what it
contributes) plus the implementation rules, then implements them:

*Why We Fight* Capra/Disney map units · Disney *Victory Through Air Power* ·
Disney *Education for Death* · Disney *Der Fuehrer's Face* (tone NOT adopted) ·
Fleischer *Superman* shorts · Warner *Private Snafu* · Halas & Batchelor MOI
shorts · Soyuzmultfilm wartime film-posters · McLaren *V for Victory* ·
McCay *The Sinking of the Lusitania* · *Momotaro, Sacred Sailors* ·
Halas & Batchelor *Animal Farm* · *Batman: The Animated Series* ·
*Grave of the Fireflies* · *Barefoot Gen* · *In This Corner of the World* ·
*The Wind Rises* · *Waltz with Bashir* · *Band of Brothers* main title ·
*They Shall Not Grow Old*.

Minimum implemented techniques (all of them):

1. **Film-print pass on every frame**: rounded film gate, gate weave (±1px,
   ~12 Hz), silver grain (overlay-composited, centred at neutral 128 — grain
   must darken/texture, never grey-fog), low-frequency mottle, projector
   flicker, dust motes, occasional hairline & emulsion scratch, splice-flash
   on every cut, iris-in at film start / iris-out at end.
2. **Per-mood grading**: every shot graded through a look (noir night / fire /
   sepia briefing / winter / day / mono memorial) via a full-frame
   `ctx.filter` pass (feature-detect; skip gracefully) plus multiply & screen
   tint fills, so all shots feel printed on one stock.
3. **Animation on twos**: subject motion (walks, wheels, flames, flags)
   quantised to 12 fps; only the camera glides smoothly (two clocks).
4. **A moving camera on every shot**: slow push-in or drift (Ken Burns),
   seeded per shot; gentler on title cards and maps.
5. **Multiplane depth**: ≥3 silhouette planes with atmospheric haze between;
   painterly cloud sprites; parallax.
6. **Light as subject**: searchlights, window glow, fire underlighting smoke,
   flare-amber on black, venetian shafts; warm rim light on silhouettes.
7. **Maps as briefing documents**: parchment texture with mottle & fold
   creases, wobbling ink coastlines, letterpress place names, tapered
   brush-stroke arrows, conquest as a spreading black ink stain, compass rose.
8. **Drawn fire**: flickering flame tongues on twos, rising embers, billowing
   blob smoke — never a plain gradient.
9. **Period silhouettes**: greatcoats & helmets, riveted tanks with road
   wheels, gull-winged dive bombers / heavy bombers / B-29s, tripod-mast
   warships, carriers, U-boats, cathedral radios — profile libraries, not
   rectangles.
10. **Period typography**: condensed engraved-serif caps with letterpress
    shadow, double-rule frames, small-caps kickers, FIN/SON cards.
11. **Restraint clauses** (see Content ethics).
12. **Performance & robustness**: sprites cached per shot; no canvas
    allocation per frame; 60 fps target; every draw guarded.

## Acceptance criteria (the orchestrator will verify)

1. `node --check` passes on every JS file.
2. 73 months, 73 films, 73 ▶ buttons; every film's scenes exist in
   `CINEMA.scenes`; every `{en}` string has a non-empty `{tr}`.
3. Zero page errors on load, on language toggle, and across a seek-sweep of
   every shot of every film in BOTH languages.
4. Month depth: ≥5 events/month average, margin notes present in ≥20 months.
5. Screenshots must read as a treated 1940s film print (gate, grain, grading,
   silhouettes), and title cards as letterpress.
6. Speaker labels render above quoted lines in both languages.
