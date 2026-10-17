# THE SECOND WORLD WAR, MONTH BY MONTH — BUILD SPECIFICATION

This is the binding contract for a from-scratch build of a bilingual
(English / Turkish) educational website about the Second World War. Fifteen
agents build independent parts in parallel and never see each other's code;
this document is the only shared interface. Where it is precise, follow it
exactly. Where it leaves room, make the best decision you can.

---------------------------------------------------------------------------
## 0. The user's requirements

1. A website that explains the Second World War **month by month**, with **very,
   very detailed** information researched from the work of known historians and
   **checked for truth**; a **classic design**; clear, **easy-to-understand
   language**; an **EN/TR language button**.
2. Material from the **publications and talks of İlber Ortaylı and Celâl Şengör**,
   placed **inside the month cards** so it deepens the months themselves (plus a
   section of its own).
3. An **animated film for every month**, depicting that month's developments
   (agreements, conferences, battles), with dialogue researched from the most
   reliable sources; **no audio** — **subtitles carry the speech**, and **each
   spoken line shows the speaker's name**. A **▶ play button under every month**.
4. The animation must be **premium and genuinely 20th-century**, stylized and
   dark in the spirit of *Batman: The Animated Series*, modelled on an analysis
   of **twenty WWII-era and WWII-themed animated works**.
5. **It must look new.** Earlier attempts were rejected because they all looked
   alike: a light cream "newsprint/parchment" page in Georgia with a crimson
   accent, and sepia film-print animation with parchment maps. **None of that may
   return.** The page is a dark Art Deco design (§7), the films are widescreen
   colour "Technicolor noir" (§9.7), and the maps are a war-room plotting table
   (§9.6).

---------------------------------------------------------------------------
## 1. Hard rules (every agent)

- Build only inside `/home/user/coding-experiments/ww2-chronicle/` (your own
  files) and your own folder under the scratchpad
  (a session-specific temporary folder outside the repository).
  No earlier implementation exists; do not look for one in git history.
- No `git commit`/`git push`, no artifact publishing, no edits to files other
  agents own (reading them for integration tests is fine).
- The site has **no runtime network dependencies**: fonts ship in `fonts/`
  (§7.2), everything else is local. It must work offline from `file://`.
- Every human-visible string is `{ en: "…", tr: "…" }`. Turkish is natural,
  idiomatic, contemporary Turkish of equal richness — never thin translation.
- JavaScript: ES5 style (`var`, `function`; no arrow functions, template
  strings, `let`/`const`, classes), each file an IIFE, no build step. Every file
  passes `node --check`. Data files create namespaces defensively
  (`window.WW2 = window.WW2 || {}`) and load in any order.
- Never write AI-model names or identifiers into any file.
- Scratchpad tools: run node from inside the scratchpad so
  `require('playwright-core')` resolves; Chromium at
  `/opt/pw-browsers/chromium-1194/chrome-linux/chrome`. `registry.npmjs.org` is
  reachable for scratch tooling; the site itself stays dependency-free.

---------------------------------------------------------------------------
## 2. Research and verification

- Write from the consensus of the standard scholarly literature (Weinberg,
  Overy, Beevor, Evans, Kershaw, Friedländer, Hilberg, Longerich, Snyder, Tooze,
  Mazower, Hastings, Glantz & House, Merridale, Toll, Frank, Spector, Mitter,
  Deringil, Zürcher, Koçak and the official histories). **Verify** dates,
  figures and quotations you are not certain of.
- **WebSearch is shared and scarce** (about 200 searches for the whole build).
  Each agent has a **hard personal budget** in its brief: count your searches and
  stop at the cap. Spend them only where you are genuinely unsure.
- **Blocked hosts**: direct fetching of almost every content site fails
  (Wikipedia, USHMM, Britannica, archive.org, Turkish newspapers, DergiPark,
  national archives, museums) — work from search-result snippets. Reachable:
  `api.github.com`, `raw.githubusercontent.com`, `registry.npmjs.org`, `pypi.org`.
- **Contested figures use ranges**, never false precision: total dead 70–85
  million; Soviet dead 24–27 million; China 15–20 million; the Holocaust about
  six million Jewish victims; Dresden 22,700–25,000; Leningrad siege civilian
  dead about 0.8–1.1 million; Bengal famine 2–3 million; Hiroshima about
  90,000–166,000 dead by the end of 1945; Nagasaki about 60,000–80,000.
- **Quotations** must be documented and accurately worded (Appendix A). If you
  cannot confirm a wording, paraphrase **without** quotation marks or cut it.
  Label recollections ("recalling it in 1965").
- **Known pitfalls** (Appendix B) are already settled; do not repeat them.

---------------------------------------------------------------------------
## 3. Content ethics (non-negotiable)

- **No hateful symbols are ever drawn** (no swastika, no SS runes, no Nazi
  eagle). Third Reich flags, banners and insignia are abstract dark cloth.
- **No caricature** of any people, nation or leader. Leaders appear as dignified
  silhouettes identified by costume and props, never mocked.
- **The Holocaust** is covered factually, soberly and fully in the prose — never
  omitted. In films it appears only as quiet, restrained imagery (candle-lit
  memorials, an empty railway line, falling snow, names on stone). No atrocity
  imagery, no bodies, no spectacle.
- **The atomic bombings and Trinity** follow the *Barefoot Gen* protocol:
  silence, white-out, drained colour, black rain, human consequence — never a
  triumphant mushroom-cloud spectacle.
- **No technical weapon details** anywhere (bomb design, critical masses,
  chemical-agent properties, weapon mechanisms).
- Tone: sober, humane, precise; neither glorifying nor sensational.

---------------------------------------------------------------------------
## 4. Language and style

- **English**: clear, vivid, short sentences; explain terms at first use.
  **Turkish**: fluent, modern, natural prose.
- Numbers: EN `127,000`, TR `127.000`; decimals EN `1.5`, TR `1,5`; percent EN
  `18%`, TR `%18`; ranges with an en dash `70–85`.
- Dates: EN `22 June 1941`, TR `22 Haziran 1941`. **Turkish month names follow
  the TDK rule**: capitalised only in a full date (with a day, or month + year:
  `22 Haziran 1941’de`, `Mart 1943’te`) or a proper name (`Şubat Grevi`);
  otherwise lowercase without an apostrophe (`martta`, `haziran başında`).
- **Times of day use a period, never a colon**: EN `8.15 a.m.`, TR `08.15`
  (colon-space is reserved for speaker labels, §9.4).
- Typographic quotes `“ ”` and apostrophes `’` in both languages
  (`Varşova’ya`, `Churchill’in`).
- Japanese personal names in Western order without macrons (`Hideki Tojo`,
  `Isoroku Yamamoto`).
- EN place names: modern forms for Ukrainian cities (Kyiv, Kharkiv, Odesa,
  Lviv, Dnipro); historical names where the war used them (Stalingrad,
  Leningrad, Königsberg, Danzig, Rangoon, Calcutta). Use "Türkiye" in English.
- **Turkish termbase**: Allies/Axis → Müttefikler/Mihver · Red Army → Kızıl
  Ordu · offensive → taarruz · operation → harekât · encirclement → kuşatma
  çemberi · siege → kuşatma · armistice → mütareke · unconditional surrender →
  kayıtsız şartsız teslim · the Holocaust → Holokost · ghetto → getto · camp →
  kamp · Lend-Lease → Ödünç Verme ve Kiralama (Lend-Lease) · United Nations →
  Birleşmiş Milletler · the Big Three → Üç Büyükler · non-belligerent → savaş
  dışı · the Straits → Boğazlar · Montreux Convention → Montrö Boğazlar
  Sözleşmesi · National Chief → Millî Şef · Capital Tax → Varlık Vergisi ·
  Crimean Tatar deportation (1944) → Sürgün · D-Day → D-Day (D-Günü) · the
  Pacific (theatre) → Pasifik · battleship → zırhlı · destroyer → muhrip ·
  torpedo (the weapon) → torpil.
- TR place forms: Varşova, Moskova, Leningrad, Stalingrad, Kiev, Harkov,
  Odessa, Sivastopol, Kırım, Kerç, Viyana, Prag, Budapeşte, Bükreş, Sofya,
  Belgrad, Atina, Selanik, Girit, Rodos, İstanköy, İleriye (Leros), Sisam, Oniki
  Ada, Roma, Napoli, Londra, Dunkerque, Normandiya, Brüksel, Anvers, Lahey,
  Kopenhag, Münih, Nürnberg, Köln, Tokyo, Hiroşima, Nagazaki, Okinava, Singapur,
  Şanghay, Nankin, Pekin, Mançurya, Birmanya, Kahire, İskenderiye, Trablusgarp,
  Bingazi, Tunus, Cezayir, Kazablanka, Cebelitarık, Sicilya, Kıbrıs, Tahran,
  Bağdat, Kudüs, Şam, Beyrut, Batum, Tiflis, Bakü, Kafkasya, Karadeniz, Akdeniz,
  Ege Denizi, Marmara Denizi, Manş Denizi, Kuzey Denizi, Baltık Denizi, Atlas
  Okyanusu, Büyük Okyanus (as a map label), Hint Okyanusu, Volga, Don, Dinyeper,
  Vistül, Oder, Ren, Tuna, Elbe, Nil, Orel.

---------------------------------------------------------------------------
## 5. Files and ownership

```
ww2-chronicle/
  index.html  css/style.css  js/app.js  README.md  fonts/      SHELL
  js/cinema-lib.js   js/cinema.js   CINEMA-STYLE.md             ENGINE-CORE
  js/scenes-a.js                                                 SCENES-A
  js/scenes-b.js                                                 SCENES-B
  js/geo.js                                                      GEO
  js/data/prelude.js  y1939.js  y1940.js                         DATA-A
  js/data/y1941.js  y1942.js                                     DATA-B
  js/data/y1943.js  y1944.js                                     DATA-C
  js/data/y1945.js  extra.js                                     DATA-D
  js/data/voices.js  notes.js                                    VOICES
  js/data/reference.js                                           REFERENCE
  js/data/narration.js  audio/en/  audio/tr/                     NARRATION
  js/films/f1939.js  f1940.js  f1941.js                          FILMS-A
  js/films/f1942.js  f1943.js                                    FILMS-B
  js/films/f1944.js  f1945.js                                    FILMS-C
  review/                                                        REVIEWERS (later)
```

`index.html` loads, in this order: `js/data/prelude.js`, `y1939.js` …
`y1945.js`, `voices.js`, `notes.js`, `extra.js`, `reference.js`, `narration.js`, `js/geo.js`,
`js/cinema-lib.js`, `js/scenes-a.js`, `js/scenes-b.js`, `js/cinema.js`,
`js/films/f1939.js` … `f1945.js`, `js/app.js`.

---------------------------------------------------------------------------
## 6. Data schemas

### 6.1 Years and months (`y19NN.js`)

```js
(function () {
  var W = window.WW2 = window.WW2 || {};
  W.years = W.years || [];
  W.years.push({
    y: 1940,
    title: { en: "…volume title…", tr: "…" },
    intro: { en: "…3–4 sentences…", tr: "…" },
    months: [{
      m: 5,
      title: { en: "…headline…", tr: "…" },
      intro: { en: "…2–3 sentences: the month in brief…", tr: "…" },
      why:   { en: "…2–3 sentences: why it mattered…", tr: "…" },
      events: [{
        d: "10",                                   // "10" or "10–14"; no month names
        h: { en: "…headline…", tr: "…" },
        x: { en: "…2–4 rich sentences…", tr: "…" },
        tags: ["west", "air"]                      // 1–3 canonical tags
      } /* 7–8 events, in date order */]
    }]
  });
})();
```

Coverage: 1939 → months 9–12; 1940–1944 → 1–12; 1945 → 1–9 (73 months).
Unknown day → a range (`"1–31"`); an event crossing a month boundary sits in
its starting month and gives the full dates in the text.

**Canonical tags** (EN / TR label): `west` Western Front / Batı Cephesi · `east`
Eastern Front / Doğu Cephesi · `pac` Pacific / Pasifik · `med` Mediterranean &
Africa / Akdeniz ve Afrika · `sea` War at Sea / Deniz Savaşı · `air` Air War /
Hava Savaşı · `hol` The Holocaust / Holokost · `tr` Türkiye / Türkiye · `dip`
Politics & Diplomacy / Siyaset ve Diplomasi · `home` Home Fronts / Cephe Gerisi
· `sci` Science & Production / Bilim ve Üretim · `asia` China–Burma–India /
Çin-Burma-Hindistan.

### 6.2 Prelude and aftermath

```js
W.prelude   = [{ d: "28 June 1919", dTr: "28 Haziran 1919", h: {en,tr}, x: {en,tr}, tags: [...] }];  // 22–26, 1919–Aug 1939
W.aftermath = [ same shape ];                                                                       // 12–16, 1945–1957
```

### 6.3 Statistics, sources, method (`extra.js`)

```js
W.stats   = [{ k: {en,tr}, lo: 70000000, hi: 85000000, v: {en,tr}, note: {en,tr} }];  // 12–16 rows; lo/hi numeric for charts
W.sources = [{ g: {en,tr}, n: {en,tr}, items: [{ t: "Author, *Title* (Year)", n: {en,tr} }] }];  // 9–12 groups
W.method  = { en: "…", tr: "…" };   // 2–3 paragraphs separated by \n\n: how the chronicle was compiled and checked, and its limits
```

### 6.4 Voices and margin notes (`voices.js`, `notes.js`)

```js
W.voices = {
  disclaimer: {en,tr},
  people: [{ id: "ortayli", name: "İlber Ortaylı", life: { en: "1947–2026", tr: "1947–2026" },
             bio: {en,tr}, views: [{ t: {en,tr}, x: {en,tr}, src: "named source, year" }] },
           { id: "sengor", name: "Celâl Şengör", life: { en: "born 1955", tr: "1955 doğumlu" }, … }]
};
W.notes = { "1943-01": [{ who: "o"|"s", x: {en,tr}, src: "…" }], … };   // keys are war months
```

### 6.5 Reference (`reference.js`)

```js
W.glossary = [{ k: {en,tr}, x: {en,tr} }];                              // 50–65 terms
W.people   = [{ n: "Winston Churchill", life: "1874–1965", role: {en,tr}, x: {en,tr},
                side: "allied"|"axis"|"neutral"|"tr" }];                // 45–55 people
```

### 6.6 Narration (`narration.js`, `audio/`)

Each month's heading, introduction and "Why it mattered" note, read aloud
(ElevenLabs, Eleven v3; English voice "K. V. Hagen", Turkish voice "Göksel").
The clips are `audio/<lang>/<yyyy-mm>.mp3`, loudness-normalised to one level (about -18 LUFS),
48 kbps mono. `clips` holds each clip's length in seconds; a month or language
without an entry gets no Listen button. Regenerate the clips whenever an
`intro`, `why` or month `title` changes.

```js
W.narration = {
  path: "audio/",
  voices: { en: "K. V. Hagen", tr: "Göksel" },
  clips: { "1939-09": { en: 60.3, tr: 62.3 }, … }
};
```

---------------------------------------------------------------------------
## 7. The page (SHELL owns it; ENGINE harmonises with it)

### 7.1 Direction: "The Picture Palace" — dark Art Deco, classic and grave

The page is a 1940s cinema palace and memorial hall at once: a dark, warm
lacquer ground; gilt Deco ornament used sparingly (stepped frames, fan and
sunburst motifs, fine double rules); monumental Deco display lettering; a calm,
highly readable serif for the history itself. It must read as **classic** and
**dignified** — a place for remembrance and study — never as a gaming or
"cyberpunk" dark mode.

Palette (deliberately single-theme dark; set `color-scheme: dark` on `:root`,
define every color as a token on bare `:root`, paint `body` explicitly):

| token | hex | role |
|---|---|---|
| `--night` | `#0e0d0b` | page ground (warm near-black) |
| `--lacquer` | `#17140f` | panels |
| `--lacquer-2` | `#201b14` | raised panels, hover |
| `--ivory` | `#ece3cf` | primary text |
| `--ivory-dim` | `#b6aa91` | secondary text |
| `--gilt` | `#c9a352` | ornament, rules, display accents, focus |
| `--gilt-dim` | `#8a7240` | hairlines |
| `--oxblood` | `#8c2b22` | rare emphasis (the film button, Holocaust mourning rule) |
| `--steel` | `#7f95a4` | links, secondary accent |

Contrast: body text ≥ 7:1 on its panel; secondary ≥ 4.5:1.

### 7.2 Typography (bundled; OFL; install from npm `@fontsource/*` into your scratch folder, copy only the `latin` and `latin-ext` woff2 files you use into `fonts/` with the OFL license text)

| alias (CSS family) | face | use |
|---|---|---|
| `"WW Display"` | Limelight 400 | month and year titles, section titles, film title cards |
| `"WW Caps"` | Josefin Sans 300/400/600/700 | kickers, navigation, labels, tags (letter-spaced caps) |
| `"WW Serif"` | Crimson Pro 400/400i/600/700 | all running text |
| `"WW Mono"` | Courier Prime 400/700 | datestamps, day numbers, captions, sources |

Always declare fallbacks (`"WW Serif", Georgia, serif` etc.). The engine draws
on canvas with the same aliases. Running text near 65 characters per line;
headings `text-wrap: balance`.

### 7.3 Structure

- **Proscenium** (header, sized to its content, not 100vh): the title in
  Limelight (EN "THE SECOND WORLD WAR" / TR "İKİNCİ DÜNYA SAVAŞI"), the subtitle
  "Month by Month / Ay Ay", a one-line thesis, EN|TR toggle, a Deco gilt
  ornament. Optionally a still from a film (via `CINEMA.poster`) framed like a
  screen.
- **Marquee**: a horizontal strip of the 73 months (compact tiles such as
  `IX · 39`) linking to each month; scrolls sideways inside its own container.
- **Sticky navigation** (top uses `env(safe-area-inset-top, 0px)`): 1919–39 ·
  1939 … 1945 · Aftermath · Voices · The Cost · Glossary · People · Sources, a
  search button and EN|TR.
- **Year chapters** open with a monumental Deco numeral, the volume title and
  intro.
- **Month exhibits** (the heart of the page), each an `id="m-YYYY-MM"` panel:
  - header: month and year in Limelight; a mono datestamp (`HAZİRAN 1944 ·
    No. 58/73`);
  - intro; a **“Why it mattered / Neden önemliydi”** block (gilt rule, larger
    serif);
  - events on a vertical gilt timeline: day in mono, headline, **ribbon tags**
    (§7.4), text;
  - **margin voices**: Ortaylı/Şengör notes as medallion cards (monogram in a
    gilt ring, name, life dates, the paraphrase, source line "Paraphrase ·
    Source: …" / "Serbest aktarım · Kaynak: …") in a side column on wide
    screens, inline on narrow ones;
  - **the film**: a 2.35:1 screen showing a poster still of the month's film
    (drawn lazily with `CINEMA.poster`; before it is drawn, a styled
    placeholder with the month name), and **beneath it** the play button:
    `<button class="film-btn" data-film="1944-06" data-mname="June 1944">▶ Watch
    this month’s film</button>` (TR `▶ Bu ayın filmini izle`) plus the duration
    (from `WW2FILMS`: sum of shot `d` + about 3 s for the end card).
- **The Road to War** (prelude) and **Aftermath** as timelines; **Voices** (the
  paraphrase disclaimer prominent; bios; views); **The Cost** (stats with a
  range-bar chart drawn to scale from `lo`/`hi` — load the `dataviz` skill
  before building it); **Glossary** (sorted per language; Turkish via
  `localeCompare('tr')`); **People** (grouped by side); **Sources** with
  `W.method`; a colophon (Natural Earth credit, font licences).
- **Find**: a theatre filter (by ribbon) and text search over all events in the
  current language, accent-insensitive.

### 7.4 Ribbon tags (a detail only this subject has)

Each theatre tag is drawn as a small medal ribbon (CSS gradients, about 30×10
px, before the label), after the campaign medals of the war; a legend in the
Find panel names the medal behind each ribbon. Verify ribbon designs if unsure.

| tag | ribbon |
|---|---|
| `west` | France and Germany Star (blue · white · red · white · blue) |
| `east` | Soviet victory-medal ribbon of St George (black and orange stripes) |
| `pac` | Pacific Star (dark green, red edges, central yellow, thin dark and light blue) |
| `med` | Africa Star (sand/buff, central red, dark and light blue stripes) |
| `sea` | Atlantic Star (blue, white and sea green, shaded) |
| `air` | Air Crew Europe Star (light blue, black edges, narrow yellow stripes) |
| `asia` | Burma Star (dark blue, central red, orange stripes) |
| `home` | Defence Medal (flame orange, green edges, thin black stripes) |
| `dip` | 1939–1945 Star (dark blue · red · light blue) |
| `sci` | War Medal 1939–1945 (red, white and blue) |
| `hol` | no medal: a black mourning ribbon with a thin ivory centre line |
| `tr` | no medal: red with a white central stripe (the flag's colours) |

### 7.5 Behaviour (`app.js`)

- Language: `localStorage` key `ww2.lang` (always in try/catch); first visit
  follows `navigator.language` (`tr*` → TR). Switching re-renders in place,
  keeps the reading position, sets `document.documentElement.lang`, and
  refreshes posters in the new language.
- One delegated click handler; `[data-film]` →
  `CINEMA.play(key, { lang: currentLang, title: btn.getAttribute('data-mname') })`.
  Render the film block only if `window.WW2FILMS && WW2FILMS[key]`.
- Narration: `[data-listen]` toggles one shared `Audio` element on
  `audio/<lang>/<key>.mp3` (play, pause, resume; another month starts afresh).
  The button shows elapsed / total time and a gilt hairline of progress, uses
  `aria-pressed`, and says so if the file cannot be played. Switching language
  or starting a film stops or pauses it.
- Posters: IntersectionObserver + `requestIdleCallback` (fallback
  `setTimeout`) → `CINEMA.poster(key, canvas, { lang })`; never block the first
  paint; the page is complete at rest without them.
- Defensive: missing or malformed data never throws. Expose
  `window.WW2APP = { lang(), setLang(l), render() }`.
- Month names EN January… / TR Ocak, Şubat, Mart, Nisan, Mayıs, Haziran,
  Temmuz, Ağustos, Eylül, Ekim, Kasım, Aralık.
- Responsive to 360 px (16 px side gutter, no horizontal page scroll), keyboard
  accessible with a visible gilt focus ring, `prefers-reduced-motion` honoured.

### 7.6 Publishing contract (the orchestrator bundles the site into one page)

The page must work when its `<title>`, `<style>`, markup and scripts are
concatenated into a single file wrapped in a host skeleton (which supplies
doctype, charset and viewport). So: do not rely on attributes written in
`index.html`'s `<html>` or `<body>` tags (set them from `app.js` if needed); the
page's `<title>` is **WWII Chronicle**; the only markup in `<body>` is
`<div id="app"></div>`; fonts are referenced from `css/style.css` as
`url("../fonts/<file>.woff2")` (the orchestrator inlines them as data URIs).
The narration clips stay external: publish `audio/` beside the page, or leave
`narration.js` out and the Listen buttons disappear.

---------------------------------------------------------------------------
## 8. The map data (`geo.js`, GEO owns it; ENGINE draws it)

Real geography from Natural Earth (public domain). GEO downloads the data itself
(`npm pack world-atlas@2` gives land 10m/50m/110m TopoJSON; the natural-earth-vector
GeoJSON — `ne_50m_rivers_lake_centerlines`, `ne_10m_rivers_lake_centerlines`,
`ne_50m_lakes`, `ne_10m_land`, `ne_10m_minor_islands` — is on
`raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/`).

### 8.1 Regions and projection

Each region fills the 2.35:1 film frame. Projection to normalised coordinates:

```
x = 0.5 + (lon − lon0) · cos(lat0) / (span · 2.35)
y = 0.5 − (lat − lat0) / span
```

(`span` = latitude span of the frame, degrees). For `pacific`, `japan` and
`asia`, a negative longitude is first shifted by +360.

| region | centre (lon0, lat0) | span | use |
|---|---|---|---|
| `europe` | 17, 47 | 30 | the European war incl. the North African coast |
| `west` | 3, 49.5 | 10 | Channel, France, Low Countries, western Germany |
| `normandy` | −0.55, 49.3 | 0.95 | the D-Day beaches |
| `east` | 33, 51.5 | 17 | Eastern Front, Baltic to Caucasus |
| `med` | 15, 36 | 16 | Mediterranean & North Africa |
| `turkey` | 32, 39.5 | 10 | Türkiye, the Straits, Aegean, Black Sea, Caucasus |
| `atlantic` | −32, 50 | 34 | North Atlantic convoy war |
| `north` | 22, 64 | 14 | Scandinavia, Finland, Arctic convoys |
| `pacific` | 157, 12 | 52 | the Pacific war, Singapore to Hawaii |
| `japan` | 134, 32 | 15 | Japan, Okinawa, Iwo Jima, Korea, China coast |
| `asia` | 106, 31 | 32 | China–Burma–India, Manchuria, Korea (≈15–47°N, 62–150°E) |

### 8.2 `window.WW2GEO`

```js
WW2GEO = {
  version: 1,
  regions: { europe: { c: [17, 47], span: 30,
             land: [ring…], lakes: [ring…],          // ring = flat [x0,y0,x1,y1,…] integers 0–10000
             rivers: [{ k: "volga", pts: [x0,y0,…] }] }, … },   // (x across, y down; ±15% overflow allowed)
  project: function (region, lon, lat) { /* → [x, y] in 0–1 */ },
  places:  { warsaw: { ll: [21.01, 52.23], en: "Warsaw", tr: "Varşova", kind: "capital" }, … },
  rivers:  { volga: { en: "Volga", tr: "Volga" }, … },
  control: { axis_1942_11: { d: { en: "November 1942", tr: "Kasım 1942" },
             layers: [{ style: "axis"|"aligned"|"soviet"|"japan", rings: [[lon,lat,lon,lat,…]] }] }, … }
};
```

Land and lakes pre-projected and simplified to look crisp at 1280 px width;
total file under ~650 KB (compact encodings decoded at load are fine if the
runtime structure is exactly the above). Keep militarily significant small
islands (Malta, Crete, Rhodes, Leros, Kos, Iwo Jima, Okinawa, Saipan, Tinian,
Guam, Midway, Wake, Tarawa, Guadalcanal, Peleliu, Corregidor, Leyte). Omit
post-1945 reservoirs. **Control presets** (occupation zones, lon/lat) may be
rough over sea (the engine clips them to land) but must follow the historical
land fronts closely; neutral states (Switzerland, Sweden, Spain, Portugal,
Türkiye, Ireland) are never inked. Required presets: `axis_1939_08`
`axis_1939_10` (Soviet zone as `soviet`) `axis_1940_07` (Vichy as `aligned`)
`axis_1941_06` `axis_1941_12` `axis_1942_11` `axis_1943_12` `axis_1944_09`
`axis_1945_04` `japan_1937_12` `japan_1941_12` `japan_1942_07` `japan_1944_10`
`japan_1945_08`.

### 8.3 Gazetteer keys (all required in `WW2GEO.places`, with EN/TR names)

`kind` ∈ capital · city · port · town · site · island · sea · strait · lake ·
region · country.

- **Europe**: london paris berlin rome madrid lisbon dublin brussels amsterdam
  rotterdam the_hague luxembourg bern vienna prague warsaw danzig krakow lodz
  lublin budapest bucharest ploiesti sofia belgrade zagreb sarajevo athens
  salonika tirana oslo bergen trondheim narvik copenhagen stockholm helsinki
  viipuri moscow leningrad kyiv kharkiv odesa lviv minsk brest_litovsk
  bialystok vilnius kaunas riga tallinn konigsberg memel smolensk vyazma rzhev
  tula kalinin orel kursk prokhorovka belgorod voronezh stalingrad kalach rostov
  krasnodar maikop grozny baku novorossiysk kerch sevastopol simferopol yalta
  zaporizhzhia dnipro korsun uman murmansk arkhangelsk novgorod tikhvin kuibyshev
- **West**: dunkirk calais boulogne dieppe le_havre cherbourg caen falaise
  st_lo avranches brest_fr st_nazaire lorient bordeaux toulon marseille lyon
  vichy sedan compiegne reims metz strasbourg bastogne st_vith malmedy liege
  antwerp arnhem nijmegen eindhoven eben_emael aachen cologne remagen
  dusseldorf essen hamburg bremen kiel wilhelmshaven dresden leipzig munich
  nuremberg stuttgart frankfurt peenemunde rastenburg berchtesgaden torgau
  luneburg flensburg coventry plymouth portsmouth southampton dover
  scapa_flow liverpool glasgow belfast
- **Normandy**: utah omaha gold juno sword pointe_du_hoc ste_mere_eglise
  carentan pegasus_bridge bayeux arromanches
- **Mediterranean & Middle East**: gibraltar casablanca oran mers_el_kebir
  algiers tunis bizerte kasserine tripoli benghazi tobruk bardia sidi_barrani
  mersa_matruh el_alamein alexandria cairo suez port_said malta palermo messina
  syracuse naples salerno anzio cassino ortona taranto bari genoa milan turin
  florence crete maleme heraklion rhodes leros kos samos cyprus beirut damascus
  jerusalem haifa baghdad basra habbaniya tehran dakar cape_matapan
- **Türkiye**: ankara istanbul izmir adana yenice mersin iskenderun antakya
  erzurum erzincan kars ardahan trabzon samsun edirne canakkale silivri sile
  gerede batumi tbilisi yerevan
- **Atlantic & North**: new_york washington halifax st_johns placentia_bay
  reykjavik azores petsamo suomussalmi lofoten altafjord tromso north_cape
- **Pacific**: pearl_harbor midway wake guam saipan tinian iwo_jima okinawa
  tokyo yokohama hiroshima nagasaki kure osaka truk rabaul guadalcanal tulagi
  bougainville tarawa kwajalein port_moresby kokoda buna milne_bay darwin
  singapore kota_bharu manila bataan corregidor leyte peleliu balikpapan
  batavia hong_kong shanghai taipei
- **Asia**: beijing marco_polo_bridge tianjin nanjing wuhan changsha chongqing
  kunming lashio mandalay rangoon imphal kohima myitkyina calcutta delhi
  chittagong hanoi saigon bangkok mukden harbin seoul vladivostok khalkhin_gol
- **Seas, straits, lakes**: english_channel north_sea baltic_sea norwegian_sea
  barents_sea white_sea black_sea sea_of_azov caspian_sea mediterranean_sea
  aegean_sea adriatic_sea tyrrhenian_sea ionian_sea sea_of_marmara
  bay_of_biscay atlantic_ocean arctic_ocean red_sea persian_gulf pacific_ocean
  sea_of_japan east_china_sea south_china_sea yellow_sea philippine_sea
  coral_sea java_sea solomon_sea bay_of_bengal indian_ocean bosphorus
  dardanelles strait_of_gibraltar suez_canal lake_ladoga lake_ilmen lake_peipus
- **Countries**: britain ireland france spain portugal germany italy
  switzerland austria czechoslovakia poland hungary romania bulgaria
  yugoslavia greece albania turkiye ussr finland sweden norway denmark
  netherlands belgium egypt libya tunisia algeria morocco palestine syria iraq
  iran china japan korea manchukuo india burma thailand indochina malaya
  philippines dutch_east_indies australia usa canada iceland
- **Regions**: normandy brittany ardennes ruhr saar alsace rhineland
  sudetenland east_prussia bessarabia karelia ukraine belorussia baltic_states
  caucasus crimea kuban pripet_marshes cyrenaica manchuria borneo sumatra java
  new_guinea solomon_islands marianas marshall_islands gilbert_islands
  caroline_islands kyushu honshu dodecanese thrace anatolia

**River keys** (from Natural Earth; draw every river visible in a region, label
on request): rhine meuse moselle seine loire somme marne scheldt elbe oder
vistula bug dnieper dniester prut donets don volga danube sava po tiber neva
volkhov daugava berezina pripyat nile tigris euphrates yangtze yellow_river
irrawaddy chindwin salween mekong.

---------------------------------------------------------------------------
## 9. THE CINEMA — engine contract

The engine is three files by three agents: `cinema-lib.js` (the shared art
library) and `cinema.js` (player, post-processing, core scenes) by ENGINE-CORE;
`scenes-a.js` and `scenes-b.js` by SCENES-A and SCENES-B.

### 9.1 Player API (`cinema.js`)

- `CINEMA.play(key, opts)` → `true|false`; `opts = { lang:'en'|'tr', title:'June 1944', rate: 1 }` (`rate` for tests).
- `CINEMA.close()`, `CINEMA.pause()`, `CINEMA.resume()`, `CINEMA.seek(seconds)`.
- `CINEMA.poster(key, canvas, { lang, shot, at })` → draws one representative,
  fully graded still (default: the first non-title shot at 55 %) into `canvas`
  at that canvas's size; returns `true|false`; never throws.
- `CINEMA.scenes` → the merged registry; `CINEMA._state()` → `{ t, dur, done,
  paused, shots: [{ name, at, d }] }` or `null`; `CINEMA._split(text)` → the
  speaker split (§9.4); `CINEMA.version`.
- Canvas: logical **1280 × 544** (2.35:1), drawn at up to 1.5× device pixel
  ratio when the device keeps up. The frame loop re-arms `requestAnimationFrame`
  **first**, then draws inside try/catch: a scene error never freezes playback;
  unknown scenes fall back to `noir`; unknown params are ignored.
- Fonts: before the first frame, wait (max 1.5 s) for `document.fonts.load` of
  the four aliases; draw with fallbacks if they are unavailable.

### 9.2 Overlay DOM and CSS contract (CORE builds the DOM; SHELL styles it)

```
div.cinema-overlay            role="dialog" aria-modal="true"; hidden via the `hidden` attribute
  div.cinema-frame
    header.cinema-bar  > span.cinema-title | span.cinema-hint | button.cinema-close (aria-label)
    div.cinema-stage   > canvas.cinema-canvas | button.cinema-replay[hidden] | div.cinema-paused[hidden]
    div.cinema-subs    aria-live="polite" > span.cinema-who (speaker lines only) + span.cinema-line
    div.cinema-progress > i (width via style.width) + span.cinema-marks > b (one per shot boundary)
```

The subtitles sit **below** the picture (widescreen cinema). While playing,
`document.documentElement` carries the class `cinema-lock` (no page scroll);
it is removed on close (SHELL watches for that to return focus to the ▶
button). Hint text: EN `click to pause · Esc to close`, TR `duraklat: tıkla ·
kapat: Esc`. Click = pause/resume; Space = pause; ←/→ = seek 5 s; Esc and ✕ =
close; replay at the end. CORE may inject a minimal fallback stylesheet, placed
first in `<head>` so SHELL's rules win.

### 9.3 Film data format (film agents write this)

```js
window.WW2FILMS = window.WW2FILMS || {};
(function (F) {
F["1944-06"] = { shots: [
  { s: "title", d: 4, p: { t: { en: "JUNE 1944", tr: "HAZİRAN 1944" },
                           subT: { en: "The Longest Day", tr: "En Uzun Gün" } } },
  { s: "map", d: 9, trans: "wipe",
    p: { region: "normandy", title: { en: "OVERLORD · 6 JUNE 1944", tr: "OVERLORD · 6 HAZİRAN 1944" },
         labels: ["utah", "omaha", "gold", "juno", "sword", "caen"],
         arrows: [{ from: [-0.9, 50.1], to: "omaha", side: "allied" }] },
    cap: { en: "NORMANDY · 6.30 A.M.", tr: "NORMANDİYA · 06.30" },
    sub: [[.05, { en: "…", tr: "…" }], [.55, { en: "…", tr: "…" }]] },
  …
] };
})(window.WW2FILMS);
```

- Every film: a `title` shot first (month name + an evocative episode title),
  then 4–6 scene shots; **48–66 s** in total; each shot `d` 3–12 s. The engine
  appends its own end card; never add one.
- `sub`: `[startFraction, {en,tr}]` or `[start, {en,tr}, endFraction]`,
  ascending in [0,1). A line shows until its end, the next line, or the shot
  end. Reading speed ≤ 20 characters per second (count the line without the
  speaker head); at most ~110 characters per line.
- Optional per shot: `cap: {en,tr}` (typewritten date/place caption at the
  shot's start); `look` (override the mood, §9.7); `trans` — transition INTO
  this shot: `cut` (default) · `dissolve` · `wipe` (a 1940s newsreel diagonal
  wipe) · `iris`.

### 9.4 Speaker labels

A subtitle that is speech or a quoted document **starts with an upper-case head
and a colon-space**: `"CHURCHILL: “We shall never surrender.”"`,
`"EISENHOWER, to the invasion force: “…”"`, `"A LETTER HOME: “…”"` — in both
languages (`"CHURCHILL, Avam Kamarası’nda: “…”"`). The engine splits when the
text before the first `": "` is 2–48 characters, contains no quotation marks,
and either its first word is upper case (A–Z plus Ç Ğ İ Ö Ş Ü Â Î Û, digits,
`’ ' . -`, a `Mc`/`Mac` prefix tolerated) or the head has no lower-case letters.
Plain narration never contains `": "`. While a speaker line is on screen the
engine sets `env.speaking = true` and `env.speaker` = the head text, so scenes
can animate the speaker (§9.5).

### 9.5 Scenes and the scene environment

Scenes are registered in `window.CINEMA_SCENES` (created defensively by every
file); `cinema.js` merges them at play time:

```js
window.CINEMA_SCENES = window.CINEMA_SCENES || {};
CINEMA_SCENES.city = function (g, t, p, env) { /* draw the whole frame */ };
CINEMA_SCENES.city.mood = function (p) { return p.burn ? 'fire' : 'night'; };   // default mood
```

- `g`: the 2D context, already transformed by the camera; draw in logical
  coordinates 0…1280 × 0…544, and **overdraw ~10 % beyond every edge** (the
  camera pushes and drifts). Paint the full frame (opaque). Never reset the
  transform (use `save`/`restore`).
- `t`: shot progress 0…1. `p`: the params with every `{en,tr}` already resolved
  to the current language's string.
- `env`: `{ W:1280, H:544, time, tq, dur, lang, seed, rand(i), cache, speaking,
  speaker, mood, pal, quality, font(role, px) }` — `time` seconds since shot
  start (smooth), `tq` the same quantised to 12 fps (**animate subjects with
  `tq`, on twos**), `rand(i)` deterministic 0…1, `cache` a per-shot object for
  sprites (build once, reuse), `pal` the mood palette (§9.7), `quality` 0…1
  (reduce particle counts when < 0.6), `font('display'|'caps'|'serif'|'mono',
  px)` → a CSS font string.
- Scenes are pure drawing (no DOM), deterministic for a given `t` and `env`, and
  must render a frame in < 12 ms on a typical laptop after caches warm.

**`cinema-lib.js`** (`window.CINEMA_LIB`) is the shared art library that keeps
every scene one visual world. ENGINE-CORE writes it **first** and documents each
function's signature in the file header; SCENES-A/B use it for figures,
vehicles, aircraft, ships, flags, fire, smoke, weather and light, and add only
scene-specific drawing of their own. Minimum contents: people (soldier and
civilian figures by nation — British, American, German (no insignia), Soviet,
Japanese, French, Polish, Turkish — in poses: stand, walk, run, march, kneel,
aim, salute, sit, speak (gesture), grieve; crowds; leaders identified by costume
and props: Churchill, Roosevelt, Stalin, de Gaulle, İnönü, Truman, Eisenhower,
MacArthur, Hirohito, with Hitler and Mussolini only as distant, insignia-free
silhouettes), vehicles (Panzer IV, Tiger, T-34, Sherman, trucks, jeeps), aircraft
(Spitfire, Hurricane, Bf 109, Ju 87 with gull wings, He 111, Lancaster, B-17,
B-29, Zero, C-47, Ju 52, Swordfish biplane), ships (battleship with tripod mast,
carrier, cruiser, destroyer, U-boat, Liberty ship, liner, small craft, LCVP with
bow ramp and helmets), flags (codes below; `dark` = the Reich as an abstract dark
cloth), and effects (flame tongues on twos, embers, billowing smoke, searchlight
beams, flak bursts, tracers, rain, snow, fog banks, god rays, rim light,
explosions without gore).

| scene | owner | purpose | params |
|---|---|---|---|
| `title` | CORE | Deco title card; also the end card | `t`, `subT`, `small`, `end` |
| `map` | CORE | war-room plotting table (§9.6) | see §9.6 |
| `conf` | CORE | conference / signing | `n` 2–8, `sign`, `flags`, `banners`, `mood` formal·tense, `room` palace·tent·train·office, `standing` |
| `noir` | CORE | offices, documents, lamplight | `desk`, `lamp`, `blinds`, `papers`, `figure`, `phone`, `typewriter`, `wallmap`, `smoke` |
| `radio` | CORE | broadcast and listeners | `mic`, `family`, `dial`, `square` |
| `memorial` | CORE | quiet remembrance | `candles`, `names` [strings], `star`, `fence`, `stone`, `wreath`, `inscription` |
| `flash` | CORE | atomic protocol only | `desert` (Trinity) else a city (`landmark: "genbaku"`); timeline: drained scene 0–.28 → silent white-out .28–.45 → negative beat .45–.60 → drained grey with black rain .60–1 |
| `deck` | CORE | carrier / battleship deck | `table`, `crowd`, `planes`, `guns`, `kind` carrier·battleship |
| `city` | A | skylines: Blitz, liberation, home front | `skyMode`, `landmark`, `burn` 0–3, `searchlights` 0–3, `planes`, `bombs`, `rain`, `snow`, `crowd` 0–2, `lights` 0–2, `fireworks`, `moon`, `flags`, `rubble` |
| `air` | A | air war | `skyMode`, `bombers`, `fighters`, `kind` bomber·lancaster·b17·b29·stuka·fighter·zero·biplane, `tracers`, `flak`, `contrails`, `cityBelow`, `fall` |
| `airborne` | A | parachute and glider drops | `skyMode`, `planes`, `chutes`, `gliders`, `flak`, `ground` fields·bocage·river·mountain |
| `naval` | A | war at sea | `ships`, `types` [warship·carrier·uboat·liner·cargo·small], `skyMode`, `moon`, `flash`, `sink`, `sinkIdx`, `burnIdx`, `ice`, `little`, `convoy`, `planes` |
| `landing` | A | amphibious assault | `night`, `craft`, `cliff`, `jungle`, `tracers`, `smoke`, `beach` sand·shingle·volcanic, `obstacles` |
| `shelter` | A | air-raid shelters | `kind` tube·cellar, `n`, `family`, `dust` |
| `ruins` | A | the morning after | `skyMode`, `smoke`, `n`, `snow`, `rain`, `landmark` |
| `factory` | A | war production | `kind` planes·tanks·ships·shells, `women`, `sparks`, `line` |
| `train` | A | trains | `grim` (deportation: silent, near-dark, empty track, restrained), `snow`, `night`, `dir`, `kind` freight·passenger·armoured |
| `desert` | B | North Africa | `night`, `tanks`, `trucks`, `dust`, `wire`, `guns` |
| `winter` | B | snowbound front | `n`, `rifles`, `blizzard`, `dir` −1·1, `tanks`, `fires`, `ski`, `forest` |
| `march` | B | columns | `n`, `mood` grim·victory·weary·prisoners, `snow`, `rain`, `flags`, `dir`, `city` |
| `tanks` | B | armour | `n`, `kind` panzer·tiger·t34·sherman·mixed, `snow`, `mud`, `dust`, `night`, `dir`, `wrecks`, `infantry` |
| `barricade` | B | uprising, street fighting | `fires`, `n`, `flags`, `ruins` |
| `bridge` | B | bridges and rivers | `kind` steel·stone·pontoon, `tanks`, `blown`, `night`, `rain`, `n` |
| `jungle` | B | Burma, New Guinea, Guadalcanal | `rain`, `n`, `mud`, `river`, `night`, `tracers` |
| `mountain` | B | Cassino, Caucasus, Kokoda | `snow`, `monastery`, `n`, `guns`, `mules`, `night` |
| `flagraise` | B | flag over summit or ruins | `hill`, `ruins`, `n`, `flag` (code) |

`skyMode` ∈ night · day · dusk · dawn · red. **Flag codes**: `us uk su fr fr_free
pl tr cn nl be no gr it jp yu cz dk fi ca au eg hu ro bg red white gen dark`.
**Landmarks** (drawn by `city`, `ruins`, `flash`): `eiffel bigben stpauls
kremlin brandenburg reichstag liberty capitol galata hagia ankara colosseum
warsaw stalingrad diet fuji pagoda genbaku`. Scenes with people use
`env.speaking` to animate the speaking figure (a gesture, a lean to the
microphone) whenever a speaker line is on screen.

### 9.6 The `map` scene — the war-room plotting table

A 1940s operations-room table seen from above under a hanging lamp: deep
teal-black sea with a faint plotting grid; land in warm bronze and olive with
subtle hatching; crisp gilt coastlines; rivers as thin steel lines; lakes; place
labels in `"WW Caps"` letter-spaced capitals (capitals bolder, seas in italic
serif, countries large and faint); plotting markers for sites; arrows as heavy
tapered lacquer arrows that grow along their path (`axis` = black lacquer with a
red rim, `allied` = ivory-steel, `soviet` = red); occupation presets as a
translucent oxblood wash with hatching that spreads outward (`inkTo` dissolves
to a second preset); `front` → `frontTo` as a moving line of front pins;
encirclements (`stains`) as a closing ring; a brass title plate for `title`; a
brass compass and a scale bar in kilometres; the lamp's pool of light and a
vignette. Labels never overlap each other, markers or arrowheads (place with
collision avoidance; river labels slide along their river or are dropped).

```js
p: { region: "east", title: {en,tr}, ink: "axis_1941_06", inkTo: "axis_1941_12",
     labels: ["moscow", "leningrad", { at: [37.6, 55.7], t: {en,tr} }],
     arrows: [["brest_litovsk", "smolensk"], ["kursk", "kharkiv", "allied"],
              { from: "warsaw", to: "moscow", via: [[28, 54.5]], side: "axis" }],
     front: ["leningrad", [31, 57], "rzhev"], frontTo: [ … ],
     stains: [{ at: "stalingrad", km: 60 }], rivers: ["volga", "don"],
     seas: true, countries: ["germany", "ussr"] }
```

Arrow shorthand `[from, to]` is `axis`; `[from, to, "allied"|"soviet"]` sets the
side. Anything not in the gazetteer uses `{ at: [lon, lat], t: {en,tr} }`.

### 9.7 The look — "Technicolor noir", widescreen (the quality bar)

ENGINE-CORE analyses the twenty works below and records the analysis in
`CINEMA-STYLE.md` (work → what it teaches; the rules; which function implements
each rule). SCENES-A/B follow the rules in this section from the start.

*Why We Fight* (Capra's map units) · Disney *Victory Through Air Power* · Disney
*Education for Death* · Disney *Der Fuehrer's Face* (tone NOT adopted) ·
Fleischer *Superman* shorts · Warner *Private Snafu* · Halas & Batchelor MOI
shorts · Soyuzmultfilm wartime film-posters · McLaren *V for Victory* · McCay
*The Sinking of the Lusitania* · *Momotaro, Sacred Sailors* · Halas & Batchelor
*Animal Farm* · *Batman: The Animated Series* · *Grave of the Fireflies* ·
*Barefoot Gen* · *In This Corner of the World* · *The Wind Rises* · *Waltz with
Bashir* · *Band of Brothers* main title · *They Shall Not Grow Old*.

Rules for every frame:
1. **Colour, not sepia.** Rich but aged three-strip Technicolor palettes (the
   Fleischer *Superman* shorts) on *BTAS* "black paper": deep coloured darks,
   luminous accents. Never a brown/sepia monochrome wash (only `memorial` and
   the atomic protocol drain colour).
2. **Light is the subject.** Every shot has a motivated key light (moon,
   searchlight, fire, lamp, window, flare, sunrise) and silhouettes carry a rim
   of that light's colour; value separation between planes — never black on
   black.
3. **Shape language.** Bold, simplified, confident shapes with two-tone shading
   (light side / shadow side), no outlines except rim light; Deco architecture;
   heroic, slightly elongated human proportions (7–7.5 heads), no faces beyond a
   suggestion of features; hands and props read clearly.
4. **Depth.** At least three planes (foreground occluders, midground action,
   painted background) separated by atmospheric haze; parallax with the camera.
5. **Camera.** Every shot moves: slow push, drift, tilt or crane (seeded); low
   angles for power, high angles for loss; composition on thirds.
6. **Animation on twos** for subjects (`env.tq`); the camera glides smoothly.
7. **Weather and atmosphere** as storytelling: fog, rain, snow, smoke, heat
   haze, god rays, dust in beams.
8. **Period finish, lightly.** A fine film grain, a faint flicker, soft
   halation around bright lights, a gentle vignette, very rare dust — no heavy
   scratches, no thick rounded gate, no sepia toning. The picture is framed by
   the page's Deco gilt frame, not by a fake film gate.
9. **Transitions** are period: newsreel diagonal wipes, dissolves, an iris-in
   at the start and an iris-out before the end card.
10. **Titles** are Deco: `"WW Display"` lettering, gilt on lacquer, stepped
    frames, fans and sunbursts; a reel line ("THE SECOND WORLD WAR · REEL 58").
11. **Restraint** exactly as §3.

Mood palettes (`env.pal`), extend as needed but keep these anchors:

| mood | sky / ground | key light | rim / accent |
|---|---|---|---|
| `night` | `#070a12` → `#1b2a44` | sodium amber `#f3c77a` | moonlight `#8fb8d8` |
| `fire` | `#120605` → `#5a1409` → `#c2461a` | flame `#ffb347` | ember `#ff8a3d` |
| `dawn` | `#1a1b2e` → `#6b3a4f` → `#e0875a` | `#ffd9a0` | `#f5b27a` |
| `day` | `#3b4a57` → `#8a9aa3` | `#e8e0cc` | `#cfd8dc` |
| `snow` | `#2b3848` → `#9fb1c2`, ground `#d7e1ea` | `#f2f5f7` | `#a9c6dd` |
| `desert` | `#d9b27a` → `#f1d7a6`, ground `#b8864b` | `#fff1d0` | `#e0a05a` |
| `jungle` | `#0f1f14` → `#2f4a2a` | shafts `#d7e38f` | `#9cc47a` |
| `sea` | `#0b1622` → `#1f3b52` | `#cfe3ef` | foam `#e6eef2` |
| `deco` | `#0f0d0a`, gilt `#c9a352`, oxblood `#6d1f1a` | `#efe6d2` | `#c9a352` |
| `memorial` | near-monochrome `#0b0b0c` → `#2a2724` | candle `#ffcf7a` | stone `#6b6660` |
| `ash` | drained greys `#9a9a96` → `#d8d8d2`; black rain `#111` | — | — |
| `warroom` | sea `#0f2a33` → `#173e48`, land `#6b5a3a` → `#8a7447` | lamp `#ffe2a8` | gilt `#d4b35e` |

A shot's `look` may be any mood name.

---------------------------------------------------------------------------
## 10. Acceptance (the orchestrator checks all of this)

1. `node --check` passes on every JS file.
2. 73 months, 73 films, 73 ▶ buttons; every film scene exists; every map key,
   control preset, region, flag code and landmark used by a film exists;
   every `en` has a non-empty `tr`.
3. Zero page errors on load, on language switch, and across a seek-sweep of
   every shot of every film in both languages; posters render.
4. Depth: 7–8 events per month, a `why` in every month, margin notes in 22+
   months, glossary and who's-who present.
5. **The page and the films are visibly new**: a dark Deco page with bundled
   Deco typography and ribbon tags; colour widescreen films; war-room maps.
6. Speaker labels appear above quoted lines in both languages; the speaking
   figure animates.

---------------------------------------------------------------------------
## Appendix A — Pre-verified quotations (use this wording; translate faithfully)

Trim with “…” but never reword. Items marked *verify* have variant translations.

| When | Speaker / source | Wording |
|---|---|---|
| 3 Sep 1939 | Chamberlain, radio | “…I have to tell you now that no such undertaking has been received, and that consequently this country is at war with Germany.” |
| 13 May 1940 | Churchill, Commons | “I have nothing to offer but blood, toil, tears and sweat.” |
| 4 Jun 1940 | Churchill, Commons | “…we shall fight on the beaches, we shall fight on the landing grounds, we shall fight in the fields and in the streets, we shall fight in the hills; we shall never surrender…” |
| 18 Jun 1940 | Churchill, Commons | “…This was their finest hour.” |
| 18 Jun 1940 | de Gaulle, BBC | “Whatever happens, the flame of French resistance must not and shall not die.” |
| 20 Aug 1940 | Churchill, Commons | “Never in the field of human conflict was so much owed by so many to so few.” |
| 15 Sep 1940 | Churchill / Park (Churchill's memoirs) | “What other reserves have we?” — “There are none.” |
| 28 Oct 1940 | Metaxas (reported) | “Alors, c'est la guerre.” (“Then it is war.”) |
| 29 Dec 1940 | Roosevelt, fireside chat | “We must be the great arsenal of democracy.” |
| 6 Jan 1941 | Roosevelt | the Four Freedoms: “freedom of speech and expression… freedom of every person to worship God in his own way… freedom from want… freedom from fear” |
| 9 Feb 1941 | Churchill, broadcast | “Give us the tools, and we will finish the job.” |
| 22 Jun 1941 | Molotov, radio | “Our cause is just. The enemy will be defeated. Victory will be ours.” |
| 3 Jul 1941 | Stalin, radio | “Comrades! Citizens! Brothers and sisters! Men of our army and navy!” |
| 20 Jul 1941 | Brest Fortress wall inscription | “I am dying, but I do not surrender. Farewell, Motherland.” |
| 10 Nov 1941 | Churchill on Lend-Lease | “…the most unsordid act in the whole of recorded history.” |
| 8 Dec 1941 | Roosevelt, Congress | “Yesterday, December 7th, 1941—a date which will live in infamy—the United States of America was suddenly and deliberately attacked…” |
| 20 Mar 1942 | MacArthur, Terowie | “…I came through and I shall return.” |
| 12 Jun 1942 | Anne Frank, diary | “I hope I will be able to confide everything to you, as I have never been able to confide in anyone…” |
| 4 Jul 1942 | Admiralty signal to PQ 17 | “Convoy is to scatter.” |
| 28 Jul 1942 | Order No. 227 | “Not a step back!” |
| 10 Nov 1942 | Churchill, Mansion House | “Now this is not the end. It is not even the beginning of the end. But it is, perhaps, the end of the beginning.” |
| 2 Dec 1942 | Compton to Conant, by telephone | “The Italian navigator has just landed in the new world.” |
| 24 Jan 1943 | Roosevelt, Casablanca | “…unconditional surrender…” |
| 18 Feb 1943 | Goebbels, Sportpalast | “Do you want total war?” |
| 22 Feb 1943 | Sophie Scholl, as her cellmate Else Gebel recalled | “Such a fine, sunny day, and I have to go…” |
| 23 Apr 1943 | Anielewicz, last letter (*verify*) | “The dream of my life has risen to become fact…” |
| 13 May 1943 | Alexander to Churchill | “Sir, it is my duty to report that the Tunisian campaign is over… We are masters of the North African shores.” |
| 6 Jun 1944 | Eisenhower, Order of the Day | “You are about to embark upon the Great Crusade… The eyes of the world are upon you.” |
| 20 Jul 1944 | Stauffenberg, as reported | “Long live sacred Germany!” (a variant has “secret”) |
| 25 Aug 1944 | de Gaulle, Hôtel de Ville | “Paris! Paris outraged! Paris broken! Paris martyred! But Paris liberated!” |
| 20 Oct 1944 | MacArthur, Leyte | “People of the Philippines, I have returned!” |
| 22 Dec 1944 | McAuliffe, written reply | “NUTS!” |
| Mar 1945 | Nimitz, on Iwo Jima | “Among the Americans who served on Iwo Island, uncommon valor was a common virtue.” |
| 13 Apr 1945 | Truman, to reporters | “Boys, if you ever pray, pray for me now.” |
| 15 Apr 1945 | Eisenhower to Marshall (Ohrdruf) | “The things I saw beggar description.” |
| 8 May 1945 | Churchill, Whitehall balcony | “This is your victory.” — the crowd: “No — it is yours!” |
| 26 Jun 1945 | UN Charter, preamble | “…to save succeeding generations from the scourge of war…” |
| 26 Jul 1945 | Potsdam Declaration | “…prompt and utter destruction.” |
| 1965 | Oppenheimer, recalling 16 Jul 1945 | “Now I am become Death, the destroyer of worlds.” |
| 15 Aug 1945 | Hirohito, rescript (official translation) | “…by enduring the unendurable and suffering what is insufferable.” |
| 2 Sep 1945 | MacArthur, USS *Missouri* | “…a better world shall emerge out of the blood and carnage of the past…” and “These proceedings are closed.” |

---------------------------------------------------------------------------
## Appendix B — Known pitfalls (settled; do not repeat)

- "Sink the Bismarck!" is a 1960 film title, not a documented signal.
- "The kilometre was replaced by the metre" (Stalingrad) is General Hans Doerr's
  postwar line, not an anonymous soldier's letter.
- The "Italian navigator" message (2 December 1942) was a telephone call.
- Midway: three Japanese carriers were hit within minutes after about 10.20
  a.m. on 4 June 1942; *Hiryū* that afternoon.
- The Kerch disaster (Operation Trappenjagd) was 8–19 May 1942; Tassafaronga was
  30 November 1942; the Bermuda Conference 19–30 April 1943; the Vrba–Wetzler
  report reached the West in June 1944.
- The BEF crossed to France from September 1939, not December.
- Hitler's 30 January 1939 "prophecy" was conditional in form; quote it or
  describe it accurately.
- Oslo fell to airborne and air-landed troops (9 April 1940), not to a landing
  from the sea; the Germans bypassed the Metaxas Line through Yugoslavia.
- Kota Bharu came about an hour before Pearl Harbor.
- Anne Frank was arrested (4 August 1944) by an SD officer and Dutch policemen.
- The Missouri flyover (2 September 1945) was several hundred aircraft — not an
  exact "thousand".
- The famous Hiroshima "human shadow" on bank steps is not documented as a
  child's.
- The alleged 1932 Atatürk–MacArthur "prophecy" interview is a later
  fabrication. **Never use it.**
- *Tarihin Arka Odası* is Murat Bardakçı's programme (Ortaylı appeared as a
  guest). Şengör's *Dahi Diktatör* is a book about Atatürk.
- İlber Ortaylı died on **13 March 2026** — always "(1947–2026)", always the
  past tense.
