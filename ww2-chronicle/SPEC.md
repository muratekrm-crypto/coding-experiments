# THE SECOND WORLD WAR, MONTH BY MONTH — BUILD SPECIFICATION (v3)

This file is the binding contract for a clean-room, from-scratch build of a
bilingual (English / Turkish) educational website about the Second World War.
Twelve agents build independent parts in parallel and never see each other's
code; this document is the only shared interface. Where it is precise, follow
it exactly. Where it leaves room, use your best judgement, aiming for the best
possible quality.

---------------------------------------------------------------------------
## 0. What the user asked for (the requirements, in their order)

1. A website that explains the Second World War **month by month**, with **very,
   very detailed** information, researched against the work of known
   historians and **checked for truth**; a **classic design**; clear,
   **easy-to-understand language**; and an **EN/TR language button**.
2. Material from the **publications and talks of İlber Ortaylı and Celâl
   Şengör**.
3. That material **inside the month cards** (as margin notes), deepening the
   months themselves — not only in a separate section.
4. An **animated film for every month**, depicting that month's developments
   (agreements, conferences, battles). Dialogue researched from the most
   reliable sources; **no audio** — **subtitles carry the speech**. Stylized,
   high-quality, dark-toned animation in the spirit of *Batman: The Animated
   Series*. A **▶ play button under every month** plays that month's film.
5. The animation must look **premium and genuinely 20th-century**, modelled on
   an **analysis of twenty WWII-era and WWII-themed animated works**.
6. **Speaker names in the subtitles** whenever a line is spoken or quoted.

---------------------------------------------------------------------------
## 1. Hard rules (every agent)

- Work only inside `/home/user/coding-experiments/ww2v3/` (your own files) and
  your own folder under the scratchpad
  `/tmp/claude-0/-home-user-coding-experiments/09048fa1-9c0b-5352-87ae-49bf6d64b99e/scratchpad/`.
- **Clean room.** An earlier implementation exists in
  `/home/user/coding-experiments/ww2-chronicle/` and in git history. Do **not**
  open, read, copy or diff it, and do not use git to view earlier versions.
- No `git commit`/`git push`, no artifact publishing, no edits to files other
  agents own. Reading other agents' finished files for integration testing is
  fine.
- The site has **no runtime dependencies**: no CDN scripts, no web fonts, no
  images, no network. System fonts only (Georgia/`Times New Roman` serif,
  `Courier New` mono). It must work offline from `file://`.
- Every human-visible string is `{ en: "…", tr: "…" }`. Turkish must be natural,
  idiomatic, contemporary Turkish of equal richness — never thin translation.
- JavaScript: ES5 style (`var`, `function`, no arrow functions, no template
  strings, no `let`/`const`), each file an IIFE, no build step. Every file must
  pass `node --check`. Data files create namespaces defensively
  (`window.WW2 = window.WW2 || {}`) and must load in any order.
- Never write AI-model names or identifiers into any file.

---------------------------------------------------------------------------
## 2. Research and verification

- The chronicle rests on the consensus of the standard scholarly literature
  (Weinberg, Overy, Beevor, Evans, Kershaw, Friedländer, Hilberg, Longerich,
  Snyder, Tooze, Mazower, Hastings, Glantz & House, Merridale, Toll, Frank,
  Spector, Mitter, Deringil, Zürcher, Koçak and the official multi-volume
  histories). Write from that consensus; **verify** dates, figures and
  quotations you are not certain of.
- **WebSearch is shared and scarce**: about 199 searches for the whole build.
  Each agent has a **hard personal budget** stated in its brief — count your
  searches and stop at the cap. Spend them on what matters most (quotations,
  contested figures, uncertain dates), never on things you already know well.
- **Blocked hosts**: the network policy blocks direct fetching of almost every
  content site (Wikipedia, Wikisource, USHMM, Britannica, archive.org,
  Hürriyet, Milliyet, Cumhuriyet, DergiPark, national archives, museums).
  WebFetch/curl to them will fail — don't spend time on them. Search result
  snippets are your evidence. Reachable: `api.github.com`,
  `raw.githubusercontent.com`, `registry.npmjs.org`, `pypi.org`.
- **Contested figures use ranges** (never false precision):
  total dead 70–85 million; Soviet dead 24–27 million; China 15–20 million;
  Holocaust about six million Jewish victims; Dresden 22,700–25,000;
  Leningrad siege civilian dead about 0.8–1.1 million (some estimates higher);
  Bengal famine 2–3 million; Hiroshima about 90,000–166,000 dead by the end of
  1945; Nagasaki about 60,000–80,000.
- **Quotations** must be documented and worded accurately. If you cannot
  confirm the wording, paraphrase **without** quotation marks, or cut it.
  Paraphrase never sits inside quotation marks. Label recollections as such
  ("recalling it in 1965").
- **Known pitfalls** (already checked — do not repeat these errors):
  - "Sink the Bismarck!" is a 1960 film title, not a documented signal.
  - "The kilometre was replaced by the metre" (Stalingrad) comes from
    General Hans Doerr's postwar study, not an anonymous soldier's letter.
  - "The Italian navigator has landed in the new world" (2 December 1942) was
    Arthur Compton's coded telephone call to James Conant, not a cable.
  - Midway: three Japanese carriers were hit within minutes after about
    10.20 a.m. on 4 June 1942; *Hiryū* was hit that afternoon.
  - The Kerch disaster (German Operation Trappenjagd) was 8–19 May 1942.
    Tassafaronga was 30 November 1942. The Bermuda Conference was 19–30 April
    1943. The Vrba–Wetzler report reached the West in June 1944.
  - The BEF crossed to France from September 1939, not December.
  - Churchill called Lend-Lease "the most unsordid act…" on 10 November 1941.
  - The Brest Fortress wall inscription is dated 20 July 1941.
  - Stauffenberg's last words are reported in two versions — attribute them
    as reported.
  - The Missouri flyover (2 September 1945) was several hundred carrier planes
    and B-29s — not an exact "thousand".
  - The famous Hiroshima "human shadow" on bank steps is not documented as a
    child's; do not say so.
  - The alleged 1932 Atatürk–MacArthur "prophecy" interview is a later
    fabrication. **Never use it.**
  - *Tarihin Arka Odası* is Murat Bardakçı's programme (Ortaylı appeared as a
    guest). Şengör's *Dahi Diktatör* is about Atatürk.
  - İlber Ortaylı died on **13 March 2026** — always "(1947–2026)", always the
    past tense.

---------------------------------------------------------------------------
## 3. Content ethics (non-negotiable)

- **No hateful symbols are ever drawn or spelled out as graphics** (no
  swastika, no SS runes). Third Reich flags and banners are abstract dark
  cloth. Allied, Soviet, Turkish and neutral flags may be drawn.
- **The Holocaust** is covered factually, soberly and fully in the prose — it
  must never be omitted. In films it appears only as quiet, restrained imagery
  (candle-lit memorials, an empty railway line, falling snow, names on
  stone). No atrocity imagery, no bodies, no spectacle.
- **The atomic bombings and Trinity** follow the *Barefoot Gen* protocol:
  silence, white-out, drained colour, black rain, human consequence — never a
  triumphant mushroom-cloud spectacle.
- **No technical weapon details** anywhere: no bomb-design or critical-mass
  figures, no chemical-agent properties, no weapon mechanisms. Stay with
  historical, political and human facts.
- Tone: sober, humane, precise; neither glorifying nor sensational.

---------------------------------------------------------------------------
## 4. Language and style

- **English**: clear and vivid; short sentences; explain terms the first time
  (the glossary helps). **Turkish**: fluent, modern, natural Turkish prose.
- Numbers: EN `127,000`, TR `127.000`; decimals EN `1.5`, TR `1,5`; percent
  EN `18%`, TR `%18`; ranges with an en dash `70–85`.
- Dates: EN `22 June 1941`, TR `22 Haziran 1941`.
- **Times of day use a period, never a colon**: EN `8.15 a.m.` / `5 p.m.`,
  TR `08.15` / `17.00`. (A colon followed by a space is reserved for speaker
  labels in subtitles — see §9.4.)
- Typographic quotes `“ ”` in both languages; apostrophes `’` in both
  (TR suffixes: `Varşova’ya`, `Churchill’in`).
- EN place names: modern forms for Ukrainian cities (Kyiv, Kharkiv, Odesa,
  Lviv, Dnipro), historical names where the war used them (Stalingrad,
  Leningrad, Königsberg, Danzig, Rangoon, Calcutta, Peking→Beijing is fine).
- **Turkish termbase** — use these forms consistently:

| EN | TR |
|---|---|
| the Allies / the Axis | Müttefikler / Mihver |
| Red Army | Kızıl Ordu |
| Wehrmacht, Luftwaffe, RAF, U-boat | Wehrmacht, Luftwaffe, RAF, denizaltı (U-botu) |
| offensive / encirclement / siege | taarruz / kuşatma çemberi / kuşatma |
| operation (military) | harekât |
| armistice / unconditional surrender | mütareke / kayıtsız şartsız teslim |
| the Holocaust / ghetto / camp | Holokost / getto / kamp |
| Lend-Lease | Ödünç Verme ve Kiralama (Lend-Lease) |
| United Nations | Birleşmiş Milletler |
| the Big Three | Üç Büyükler |
| non-belligerent / neutrality | savaş dışı / tarafsızlık |
| the Straits / Montreux Convention | Boğazlar / Montrö Boğazlar Sözleşmesi |
| National Chief (İnönü) | Millî Şef |
| Capital Tax | Varlık Vergisi |
| Crimean Tatar deportation (1944) | Sürgün (Kırım Tatarlarının sürgünü) |
| D-Day | D-Day (D-Günü) |

- TR place forms: Varşova, Moskova, Leningrad, Stalingrad, Kiev, Harkov,
  Odessa, Sivastopol, Kırım, Kerç, Viyana, Prag, Budapeşte, Bükreş, Sofya,
  Belgrad, Atina, Selanik, Girit, Rodos, İstanköy, İleriye (Leros), Sisam,
  Oniki Ada, Roma, Napoli, Londra, Dunkerque, Normandiya, Brüksel, Anvers,
  Lahey, Kopenhag, Münih, Nürnberg, Köln, Tokyo, Hiroşima, Nagazaki,
  Okinava, Singapur, Şanghay, Nankin, Pekin, Mançurya, Birmanya, Kahire,
  İskenderiye, Trablusgarp, Bingazi, Tunus, Cezayir, Kazablanka, Cebelitarık,
  Sicilya, Kıbrıs, Tahran, Bağdat, Kudüs, Şam, Beyrut, Batum, Tiflis, Bakü,
  Kafkasya, Karadeniz, Akdeniz, Ege Denizi, Marmara Denizi, Manş Denizi,
  Kuzey Denizi, Baltık Denizi, Atlas Okyanusu, Pasifik (map label: Büyük Okyanus),
  Hint Okyanusu, Volga, Don, Dinyeper, Vistül, Oder, Ren, Tuna, Elbe, Nil.

---------------------------------------------------------------------------
## 5. Files and ownership

```
ww2v3/
  index.html              SHELL      css/style.css   SHELL
  js/app.js               SHELL      README.md       SHELL
  js/cinema.js            ENGINE     CINEMA-STYLE.md ENGINE
  js/geo.js               GEO
  js/data/prelude.js      DATA-A     (1919 – August 1939)
  js/data/y1939.js        DATA-A     js/data/y1940.js  DATA-A
  js/data/y1941.js        DATA-B     js/data/y1942.js  DATA-B
  js/data/y1943.js        DATA-C     js/data/y1944.js  DATA-C
  js/data/y1945.js        DATA-D     js/data/extra.js  DATA-D
  js/data/voices.js       VOICES     js/data/notes.js  VOICES
  js/data/reference.js    REFERENCE  (glossary + who's who)
  js/films/f1939.js … f1941.js   FILMS-A
  js/films/f1942.js , f1943.js   FILMS-B
  js/films/f1944.js , f1945.js   FILMS-C
  review/                 REVIEWERS (a later phase)
```

`index.html` loads, in this order: `js/data/prelude.js`, `y1939.js` …
`y1945.js`, `voices.js`, `notes.js`, `extra.js`, `reference.js`, `js/geo.js`,
`js/cinema.js`, `js/films/f1939.js` … `f1945.js`, `js/app.js`.

---------------------------------------------------------------------------
## 6. Data schemas

### 6.1 Years and months (`y19NN.js`)

```js
(function () {
  var W = window.WW2 = window.WW2 || {};
  W.years = W.years || [];
  W.years.push({
    y: 1940,
    title: { en: "The West Falls, Britain Stands", tr: "…" },   // volume title
    intro: { en: "…3–4 sentences…", tr: "…" },
    months: [{
      m: 5,                                       // 1–12
      title: { en: "The Sickle Cut", tr: "Orak Darbesi" },
      intro: { en: "…2–3 sentences: the month in brief…", tr: "…" },
      why:   { en: "…2–3 sentences: why this month mattered…", tr: "…" },
      events: [{
        d: "10",                                  // day or "10–14"; no month names
        h: { en: "…headline…", tr: "…" },
        x: { en: "…2–4 rich sentences…", tr: "…" },
        tags: ["west", "air"]                     // 1–3 canonical tags
      } /* 6–8 events, in date order */]
    }]
  });
})();
```

Coverage: 1939 → months 9–12; 1940–1944 → 1–12; 1945 → 1–9 (73 months).
Events whose day is unknown use a range (`"1–31"`); an event that crosses a
month boundary sits in its starting month and states the full dates in text.

**Canonical tags**: `west` Western Front / Batı Cephesi · `east` Eastern
Front / Doğu Cephesi · `pac` Pacific / Pasifik · `med` Mediterranean & Africa
/ Akdeniz ve Afrika · `sea` War at Sea / Deniz Savaşı · `air` Air War / Hava
Savaşı · `hol` The Holocaust / Holokost · `tr` Türkiye / Türkiye · `dip`
Politics & Diplomacy / Siyaset ve Diplomasi · `home` Home Fronts / Cephe
Gerisi · `sci` Science & Production / Bilim ve Üretim · `asia`
China–Burma–India / Çin-Burma-Hindistan.

### 6.2 Prelude and aftermath

```js
W.prelude   = [{ d: "28 June 1919", dTr: "28 Haziran 1919",
                 h: {en,tr}, x: {en,tr}, tags: [...] }, …];   // 20–24, 1919–Aug 1939
W.aftermath = [ same shape ];                                  // 12–15, 1945–1957
```

### 6.3 Statistics, sources, method (`extra.js`)

```js
W.stats   = [{ k: {en,tr}, v: {en,tr}, note: {en,tr} }, …];     // 12–15 rows, ranges
W.sources = [{ g: {en,tr}, n: {en,tr},                          // group + one-line note
               items: [{ t: "Author, *Title* (Year)", n: {en,tr} }, …] }, …]; // 9–11 groups
W.method  = { en: "…", tr: "…" };   // 2–3 short paragraphs (\n\n): how this chronicle
                                    // was compiled and checked, honestly, incl. its limits
```

### 6.4 Voices and margin notes (`voices.js`, `notes.js`)

```js
W.voices = {
  disclaimer: {en,tr},       // paraphrases, not quotations; each source named
  people: [{
    id: "ortayli", name: "İlber Ortaylı", life: { en: "1947–2026", tr: "1947–2026" },
    bio: {en,tr},            // 4–5 accurate sentences
    views: [{ t: {en,tr}, x: {en,tr}, src: "named book / column / broadcast, year" }]
  }, { id: "sengor", name: "Celâl Şengör", life: { en: "born 1955", tr: "1955 doğumlu" }, … }]
};
W.notes = { "1943-01": [{ who: "o"|"s", x: {en,tr}, src: "…" }], … };  // keys = war months
```

### 6.5 Reference (`reference.js`)

```js
W.glossary = [{ k: {en,tr}, x: {en,tr} }, …];   // 45–60 terms, plain definitions
W.people   = [{ n: "Winston Churchill", life: "1874–1965",
                role: {en,tr}, x: {en,tr},       // 1–2 sentences
                side: "allied"|"axis"|"neutral"|"tr" }, …];  // 40–50 people
```

---------------------------------------------------------------------------
## 7. Design system (SHELL owns it; ENGINE harmonises with it)

A classic **wartime dispatch archive**: aged newsprint, letterpress, the
restraint of a fine printed history.

```css
:root{
  --paper:#ebe4d1; --paper2:#e2d8bf; --ink:#211c13; --ink2:#4a4136;
  --crimson:#8e1b1b; --brass:#8a6d2f; --rule:#b5a98c;
  --serif:Georgia,'Times New Roman',serif; --mono:'Courier New',monospace;
}
```

- Masthead: large letterpress title (EN/TR), mono small-caps kicker line, thin
  double rules; EN|TR toggle. Contents page. Sticky navigation (1919–39 ·
  1939 … 1945 · Aftermath · Voices · Cost · Glossary · People · Sources) with
  its own EN|TR toggle.
- Year volumes open like title pages. Month cards: datestamp (e.g.
  `TEMMUZ 1943`), title, intro, a **“Why it mattered / Neden önemliydi”**
  box, events (day · headline · theatre tags · text), **margin notes**
  (Ortaylı/Şengör) set as marginalia inside the card, then the film strip.
- Film strip under every month that has a film:
  `<button class="film-btn" data-film="1943-07" data-mname="July 1943">▶ Watch
  this month’s film</button>` (TR `▶ Bu ayın filmini izle`) plus a mono note
  with the film's duration (computed from `WW2FILMS`).
- A theatre filter and a text search over events (both languages).
- Print stylesheet (hides nav, filters, film strips, overlay). Responsive down
  to 360px without horizontal scroll. Keyboard accessible, visible focus.

### 7.1 App behaviour (`app.js`)

- Language: `localStorage` key `ww2.lang` (wrap in try/catch); first visit
  follows `navigator.language` (`tr*` → TR). Switching re-renders in place,
  keeps the reading position, sets `document.documentElement.lang`.
- Month names EN January… / TR Ocak, Şubat, Mart, Nisan, Mayıs, Haziran,
  Temmuz, Ağustos, Eylül, Ekim, Kasım, Aralık.
- One delegated click handler: `[data-film]` →
  `CINEMA.play(key, { lang: currentLang, title: btn.getAttribute('data-mname') })`.
  Render the film strip only if `window.WW2FILMS && WW2FILMS[key]`.
- Defensive: missing or malformed data never throws; the page renders what
  exists. Expose `window.WW2APP = { lang(), setLang(l), render() }`.

---------------------------------------------------------------------------
## 8. The map system (`geo.js`, GEO owns it; ENGINE draws it)

Real geography from Natural Earth (public domain), already downloaded to
`scratchpad/geo-src/`: `package/land-10m.json`, `land-50m.json`,
`land-110m.json` (world-atlas TopoJSON), `ne_10m_land.geojson`,
`ne_50m_rivers_lake_centerlines.geojson`,
`ne_10m_rivers_lake_centerlines.geojson`, `ne_50m_lakes.geojson`.

### 8.1 Regions and projection

Each region fills the 16:9 frame. Projection (normalised coordinates, 0–1):

```
x = 0.5 + (lon − lon0) · cos(lat0) / (span · 16/9)
y = 0.5 − (lat − lat0) / span
```

(`span` = latitude span of the frame in degrees). For `pacific`, `japan` and
`asia`, a negative longitude is first shifted by +360.

| region | centre (lon0, lat0) | span | use |
|---|---|---|---|
| `europe` | 18, 47 | 36 | the whole European war incl. N. Africa coast |
| `west` | 4, 49.5 | 12 | Channel, France, Low Countries, western Germany |
| `normandy` | −0.6, 49.35 | 1.1 | the D-Day beaches (10m data) |
| `east` | 34, 52 | 21 | Eastern Front, Baltic to Caucasus |
| `med` | 14, 36 | 20 | Mediterranean & North Africa |
| `turkey` | 32, 39.5 | 12 | Türkiye, the Straits, Aegean, Black Sea, Caucasus |
| `atlantic` | −30, 52 | 36 | North Atlantic convoy war |
| `north` | 20, 64 | 16 | Scandinavia, Finland, Arctic convoys |
| `pacific` | 155, 15 | 60 | the Pacific war, Singapore to Hawaii |
| `japan` | 135, 33 | 18 | Japan, Okinawa, Iwo Jima, Korea, China coast |
| `asia` | 106, 29 | 34 | China–Burma–India, Manchuria |

### 8.2 `window.WW2GEO` interface

```js
WW2GEO = {
  version: 1,
  regions: {
    europe: {
      c: [18, 47], span: 36,
      land:   [ ring, … ],   // ring = flat array [x0,y0,x1,y1,…] of integers in
      lakes:  [ ring, … ],   //   0–10000 map units (x across, y down; points up to
      rivers: [ { k: "volga", pts: [x0,y0,…] }, … ]   //   ±15% outside the frame allowed)
    }, …
  },
  project: function (region, lon, lat) { /* → [x, y] in 0–1 */ },
  places:  { warsaw: { ll: [21.01, 52.23], en: "Warsaw", tr: "Varşova", kind: "capital" }, … },
  rivers:  { volga: { en: "Volga", tr: "Volga" }, … },           // names for labels
  control: { axis_1942_11: { d: { en: "November 1942", tr: "Kasım 1942" },
             layers: [ { style: "axis"|"aligned"|"soviet"|"japan",
                         rings: [ [lon,lat,lon,lat,…], … ] } ] }, … }
};
```

- Land/lakes pre-projected, simplified to look crisp at 960×540 (roughly
  1,500–4,000 points per region). Total `geo.js` under ~600 KB.
- **Control presets** are occupation zones in lon/lat. Their sea sides can be
  rough, because the engine clips them to land; land fronts must follow the
  historical front lines closely. Neutral states inside (Switzerland, Sweden,
  Spain, Portugal, Türkiye, Ireland) are holes or excluded. Styles: `axis` =
  Germany/Italy and occupied territory; `aligned` = Axis allies, satellites
  and Vichy; `soviet` = Soviet annexations of 1939–40; `japan` = Japanese
  empire and occupied territory.

**Control presets** (all required):
`axis_1939_08` (eve of war) · `axis_1939_10` (Poland partitioned; Soviet
zone as `soviet`) · `axis_1940_07` (after the fall of France; Vichy as
`aligned`) · `axis_1941_06` (eve of Barbarossa) · `axis_1941_12` (before
Moscow) · `axis_1942_11` (high tide: Caucasus, Stalingrad, El Alamein) ·
`axis_1943_12` · `axis_1944_09` · `axis_1945_04` · `japan_1937_12` ·
`japan_1941_12` (eve of Pearl Harbor) · `japan_1942_07` (maximum) ·
`japan_1944_10` · `japan_1945_08`.

### 8.3 Gazetteer keys (all required in `WW2GEO.places`, with EN/TR names)

`kind` ∈ capital · city · port · town · site · island · sea · strait · lake ·
region · country.

- **Europe**: london paris berlin rome madrid lisbon dublin brussels amsterdam
  rotterdam the_hague luxembourg bern vienna prague warsaw danzig krakow lodz
  lublin budapest bucharest ploiesti sofia belgrade zagreb sarajevo athens
  salonika tirana oslo bergen trondheim narvik copenhagen stockholm helsinki
  viipuri moscow leningrad kyiv kharkiv odesa lviv minsk brest_litovsk
  bialystok vilnius kaunas riga tallinn konigsberg memel smolensk vyazma rzhev
  tula kalinin orel kursk belgorod voronezh stalingrad rostov krasnodar maikop
  grozny baku novorossiysk kerch sevastopol simferopol yalta zaporizhzhia
  dnipro korsun uman murmansk arkhangelsk novgorod tikhvin kuibyshev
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
  mersa_matruh el_alamein alexandria cairo suez port_said malta palermo
  messina syracuse naples salerno anzio cassino ortona taranto bari genoa
  milan turin florence crete maleme heraklion rhodes leros kos samos cyprus
  beirut damascus jerusalem haifa baghdad basra habbaniya tehran dakar
  cape_matapan
- **Türkiye**: ankara istanbul izmir adana yenice mersin iskenderun antakya
  erzurum erzincan kars ardahan trabzon samsun edirne canakkale silivri sile
  batumi tbilisi yerevan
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
  dardanelles strait_of_gibraltar suez_canal lake_ladoga lake_ilmen
  lake_peipus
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

**River keys** (drawn from Natural Earth where present; labelled on request):
rhine meuse moselle seine loire somme marne scheldt elbe oder vistula bug
dnieper dniester prut donets don volga danube sava po tiber neva volkhov
daugava berezina pripyat nile tigris euphrates yangtze yellow_river irrawaddy
chindwin salween mekong.

---------------------------------------------------------------------------
## 9. THE CINEMA — engine contract (`cinema.js`)

### 9.1 API

- `CINEMA.play(key, opts)` → `true|false`. `opts = { lang:'en'|'tr', title:
  'June 1944', rate: 1 }` (`rate` speeds playback, for tests).
- `CINEMA.close()`, `CINEMA.seek(seconds)`, `CINEMA.scenes` (registry object,
  name → draw function), `CINEMA._state()` → `{ t, dur, done, paused,
  shots: [{ name, at, d }] }` or `null`, `CINEMA._split(text)` → speaker split
  (for tests), `CINEMA.version`.
- Canvas 960×540 (internal). The render loop re-arms `requestAnimationFrame`
  **first**, then draws inside try/catch: a scene bug must never freeze or
  kill playback. Unknown scene name → the `noir` scene. Unknown params are
  ignored; every param is optional with sensible defaults.

### 9.2 Overlay DOM and CSS contract

```
div.cinema-overlay            (hidden with the `hidden` attribute or removed)
  div.cinema-frame
    div.cinema-bar  > span.cinema-title | span.cinema-hint | button.cinema-close
    div.cinema-stage > canvas | div.cinema-subs (aria-live="polite") | button.cinema-replay
    div.cinema-progress > i   (width driven every frame via style.width)
```

- SHELL styles every class above. `.cinema-overlay` and `.cinema-replay` are
  visible by default in CSS; the engine hides them with the `hidden`
  attribute. `.cinema-progress > i` defaults to `width:100%`.
- While playing, `document.documentElement` has the class `cinema-lock`
  (CSS: no page scroll); the engine removes it on close (SHELL watches for
  that to return focus to the ▶ button).
- Hint text: EN `click to pause · Esc to close`, TR `duraklat: tıkla · kapat:
  Esc`. Click on canvas = pause/resume; Space = pause; Esc and ✕ = close;
  replay button at the end.
- Subtitles render inside `.cinema-subs` as `<span class="cinema-who">` (only
  for speaker lines) above `<span class="cinema-line">`. SHELL styles them:
  `.cinema-who` brass small caps, `.cinema-line` italic ivory.

### 9.3 Film data format (film agents write this)

```js
window.WW2FILMS = window.WW2FILMS || {};
(function (F) {
F["1944-06"] = { shots: [
  { s: "title", d: 3.6, p: { t: { en: "JUNE 1944", tr: "HAZİRAN 1944" },
                             subT: { en: "The Longest Day", tr: "En Uzun Gün" } } },
  { s: "map", d: 9,
    p: { region: "normandy", title: { en: "OVERLORD · 6 JUNE 1944", tr: "OVERLORD · 6 HAZİRAN 1944" },
         labels: ["utah","omaha","gold","juno","sword","caen"],
         arrows: [{ from: [-0.9, 50.2], to: "omaha", side: "allied" }] },
    cap: { en: "NORMANDY · 6.30 A.M.", tr: "NORMANDİYA · 06.30" },
    sub: [[.05, { en: "…", tr: "…" }], [.55, { en: "…", tr: "…" }]] },
  …
] };
})(window.WW2FILMS);
```

- Every film: a `title` shot first (month name + an evocative episode title),
  then 4–6 scene shots; **45–62 s** in total. Each shot `d` = 3–12 s. The
  engine appends a `— FIN — / — SON —` card itself; never add one.
- `sub`: `[startFraction, {en,tr}]` or `[start, {en,tr}, endFraction]`,
  ascending in [0,1). A line shows until its end, the next line, or the shot
  end. Keep reading speed ≤ 20 characters per second and at most ~110
  characters per line.
- Optional per-shot fields: `cap: {en,tr}` — a typewritten date/place caption
  shown at the start of the shot; `look: "noir"|"fire"|"sepia"|"winter"|"day"|
  "mono"|"dawn"` to override the automatic grade.

### 9.4 Speaker labels (requirement 6)

A subtitle that is speech or a quoted document **starts with an upper-case
head and a colon-space**: `"CHURCHILL: “We shall never surrender.”"`,
`"EISENHOWER, to the invasion force: “…”"`, `"A LETTER HOME: “…”"`. Use the
same convention in Turkish (`"CHURCHILL, Avam Kamarası’nda: “…”"`).
The engine splits when the text before the first `": "` is 2–48 characters,
contains no quotation marks, and either its first word is upper case
(letters A–Z plus Ç Ğ İ Ö Ş Ü Â Î Û, digits, `’ ' . -`, with a `Mc`/`Mac`
prefix tolerated) or the head has no lower-case letters at all. Plain
narration never contains `": "`.

### 9.5 Scene registry (ENGINE implements all; FILMS use only these)

Common: `skyMode` ∈ night · day · dusk · dawn · red. Flag codes (arrays):
`us uk su fr fr_free pl tr cn nl be no gr it jp yu cz dk fi ca au eg hu ro bg
red white gen dark` (`dark` = the Reich: an abstract dark cloth, never a
symbol; `red` = a plain red banner with a small star; `white` = surrender).
Landmarks: `eiffel bigben stpauls kremlin brandenburg reichstag liberty
capitol galata hagia ankara colosseum warsaw stalingrad diet fuji pagoda
genbaku`.

| scene | purpose | params |
|---|---|---|
| `title` | letterpress title card | `t`, `subT`, `small`, `end` |
| `city` | skylines: Blitz, liberation, home front | `skyMode`, `landmark`, `burn` 0–3, `searchlights` 0–3, `planes`, `bombs`, `rain`, `snow`, `crowd` 0–2, `lights` 0–2, `fireworks`, `moon`, `flags`, `rubble` |
| `map` | briefing map with real geography | see §9.6 |
| `conf` | conference / signing | `n` 2–8, `sign`, `flags`, `banners`, `mood` formal·tense, `room` palace·tent·train·office, `standing` |
| `naval` | war at sea | `ships`, `types` [warship·carrier·uboat·liner·cargo·small], `skyMode`, `moon`, `flash`, `sink`, `sinkIdx`, `burnIdx`, `ice`, `little`, `convoy`, `planes` |
| `desert` | North Africa | `night`, `tanks`, `trucks`, `dust`, `wire`, `guns` |
| `winter` | snowbound front | `n`, `rifles`, `blizzard`, `dir` −1·1, `tanks`, `fires`, `ski`, `forest` |
| `air` | air war | `skyMode`, `bombers`, `fighters`, `kind` bomber·lancaster·b17·b29·stuka·fighter·zero·biplane, `tracers`, `flak`, `contrails`, `cityBelow`, `fall` |
| `airborne` | parachute and glider drops | `skyMode` (night default), `planes`, `chutes`, `gliders`, `flak`, `ground` fields·bocage·river·mountain |
| `radio` | broadcast and listeners | `mic`, `family`, `dial`, `square` (loudspeaker, crowd) |
| `march` | columns | `n`, `mood` grim·victory·weary·prisoners, `snow`, `rain`, `flags`, `dir`, `city` |
| `memorial` | quiet remembrance | `candles`, `names` [strings], `star` (engraved Star of David), `fence`, `stone`, `wreath`, `inscription` {en,tr} |
| `landing` | amphibious assault | `night`, `craft`, `cliff`, `jungle`, `tracers`, `smoke`, `beach` sand·shingle·volcanic, `obstacles` |
| `flash` | atomic protocol only | `desert` (Trinity) else a city (`landmark: "genbaku"` optional). Timeline: drained scene 0–.28 → silent white-out .28–.45 → negative beat .45–.60 → drained grey with black rain .60–1 |
| `deck` | carrier / battleship deck | `table`, `crowd`, `planes`, `guns`, `kind` carrier·battleship |
| `noir` | offices, documents, lamplight | `desk`, `lamp`, `blinds`, `papers`, `figure`, `phone`, `typewriter`, `wallmap`, `smoke` (no params = full default scene) |
| `train` | trains | `grim` (deportation: silent, dark, empty track, restrained), `snow`, `night`, `dir`, `kind` freight·passenger·armoured |
| `flagraise` | flag over summit or ruins | `hill`, `ruins`, `n`, `flag` (code) |
| `tanks` | armour | `n`, `kind` panzer·tiger·t34·sherman·mixed, `snow`, `mud`, `dust`, `night`, `dir`, `wrecks`, `infantry` |
| `barricade` | uprising, street fighting | `fires`, `n`, `flags`, `ruins` |
| `factory` | war production | `kind` planes·tanks·ships·shells, `women`, `sparks`, `line` |
| `bridge` | bridges and rivers | `kind` steel·stone·pontoon, `tanks`, `blown`, `night`, `rain`, `n` |
| `jungle` | Burma, New Guinea, Guadalcanal | `rain`, `n`, `mud`, `river`, `night`, `tracers` |
| `mountain` | Cassino, Caucasus, Kokoda | `snow`, `monastery`, `n`, `guns`, `mules`, `night` |
| `shelter` | air-raid shelters | `kind` tube·cellar, `n`, `family`, `dust` |
| `ruins` | the morning after | `skyMode`, `smoke`, `n` (survivors), `snow`, `rain`, `landmark` |

### 9.6 The `map` scene

```js
p: {
  region: "east",                              // §8.1, default "europe"
  title: { en: "OPERATION BARBAROSSA · 22 JUNE 1941", tr: "…" },  // cartouche
  ink: "axis_1941_06", inkTo: "axis_1941_12",  // control presets; inkTo dissolves in
  labels: ["moscow", "leningrad", { at: [37.6, 55.7], t: { en: "…", tr: "…" } }],
  arrows: [ ["brest_litovsk", "smolensk"],              // shorthand: axis side
            ["kursk", "kharkiv", "allied"],             // with side
            { from: "warsaw", to: "moscow", via: [[28, 54.5]], side: "axis" } ],
  front: ["leningrad", [31, 57], "rzhev", "orel"],    // keys or [lon, lat]
  frontTo: [ … ],                              // the front moves to this line
  stains: [{ at: "stalingrad", km: 60 }],      // encirclements, spreading ink
  rivers: ["volga", "don"],                    // label these rivers
  seas: true,                                  // label seas that fall in the frame
  countries: ["germany", "ussr"]               // country labels
}
```

`side: "axis"` arrows are black ink; `"allied"` arrows are crimson; `"soviet"`
arrows are dark red (Soviet moves of 1939–41, before the USSR joined the Allies). Labels
resolve gazetteer keys to the current language. Anything not in the
gazetteer uses `{ at: [lon, lat], t: {en,tr} }`.

### 9.7 The look (requirement 5) — the quality bar

ENGINE analyses twenty works and records the analysis in `CINEMA-STYLE.md`
(table: work → what it teaches, then numbered rules mapped to code):
*Why We Fight* (Capra's map units) · Disney *Victory Through Air Power* ·
Disney *Education for Death* · Disney *Der Fuehrer's Face* (tone NOT adopted)
· Fleischer *Superman* shorts · Warner *Private Snafu* · Halas & Batchelor
MOI shorts · Soyuzmultfilm wartime film-posters · McLaren *V for Victory* ·
McCay *The Sinking of the Lusitania* · *Momotaro, Sacred Sailors* · Halas &
Batchelor *Animal Farm* · *Batman: The Animated Series* · *Grave of the
Fireflies* · *Barefoot Gen* · *In This Corner of the World* · *The Wind
Rises* · *Waltz with Bashir* · *Band of Brothers* main title · *They Shall
Not Grow Old*.

Every frame, at minimum:
1. **Film print**: rounded gate, gate weave, silver grain (overlay-composited,
   neutral grey centre — texture, never fog), mottle, flicker, sparse dust and
   hairlines, splice flash on cuts, iris-in and iris-out.
2. **Grading per mood** (noir · fire · sepia · winter · day · mono · dawn):
   a full-frame filter pass (feature-detected) plus multiply/screen tints —
   one stock for the whole film.
3. **Animation on twos**: subjects move at 12 fps; the camera glides smoothly.
4. **A moving camera** on every shot (seeded push-in or drift; gentle on
   titles and maps).
5. **Multiplane depth**: 3+ silhouette planes separated by haze; parallax.
6. **Light as the subject** (*BTAS* black-paper method): searchlights, window
   glow, fire-lit smoke, flare amber, rim light on silhouettes; silhouettes
   separated from backgrounds by value and rim — never black on black.
7. **Maps as briefing documents** (§9.6): parchment, fold creases, graticule,
   compass rose, scale bar, inked coasts and rivers, letterpress labels,
   tapered brush arrows, occupation as spreading ink.
8. **Drawn fire and smoke**: flame tongues on twos, embers, billowing masses.
9. **Period silhouettes**: helmeted and greatcoated soldiers, civilians in
   coats and headscarves; Panzer IV/Tiger/T-34/Sherman profiles with road
   wheels; Spitfire, Bf 109, Ju 87 (gull wing), He 111, Lancaster, B-17,
   B-29, Zero, C-47; battleships with tripod masts, carriers, U-boats,
   Liberty ships, LCVPs with bow ramp and helmets. Profiles, not rectangles.
10. **Period type**: engraved-serif capitals with letterpress shadow,
    double-rule frames, reel numbers, FIN / SON.
11. **Restraint** exactly as §3.
12. **Robust and fast**: sprites cached per shot, no canvas allocation per
    frame, graceful quality governor on slow devices, every draw guarded.

---------------------------------------------------------------------------
## 10. Acceptance (the orchestrator checks all of this)

1. `node --check` passes on every JS file.
2. 73 months, 73 films, 73 ▶ buttons; every film scene exists; every map key,
   control preset, region, flag code and landmark used by a film exists;
   every `en` string has a non-empty `tr`.
3. Zero page errors on load, on language switch, and across a seek-sweep of
   every shot of every film in both languages.
4. Depth: 6–8 events per month, a `why` in every month, margin notes in 22+
   months, glossary and who's-who present.
5. Frames read as a treated 1940s film print; maps show real geography.
6. Speaker labels appear above quoted lines in both languages.

---------------------------------------------------------------------------
## Appendix A — Pre-verified quotations (use this wording; translate faithfully)

Checked against primary texts in an earlier research pass. Films and data may
quote any of them (trim with “…” but do not reword). Items marked *verify*
have variant translations — confirm the wording or paraphrase without quotes.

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
| 22 Jun 1941 | Molotov, radio | “Our cause is just. The enemy will be defeated. Victory will be ours.” |
| 3 Jul 1941 | Stalin, radio | “Comrades! Citizens! Brothers and sisters! Men of our army and navy!” |
| 20 Jul 1941 | Brest Fortress wall inscription | “I am dying, but I do not surrender. Farewell, Motherland.” |
| 10 Nov 1941 | Churchill on Lend-Lease | “…the most unsordid act in the whole of recorded history.” |
| 8 Dec 1941 | Roosevelt, Congress | “Yesterday, December 7th, 1941—a date which will live in infamy—the United States of America was suddenly and deliberately attacked…” |
| 12 Jun 1942 | Anne Frank, diary | “I hope I will be able to confide everything to you, as I have never been able to confide in anyone…” |
| 4 Jul 1942 | Admiralty signal to PQ 17 | “Convoy is to scatter.” |
| 28 Jul 1942 | Order No. 227 | “Not a step back!” |
| 10 Nov 1942 | Churchill, Mansion House | “Now this is not the end. It is not even the beginning of the end. But it is, perhaps, the end of the beginning.” |
| 2 Dec 1942 | Compton to Conant, by telephone | “The Italian navigator has just landed in the new world.” |
| 24 Jan 1943 | Roosevelt, Casablanca | “…unconditional surrender…” |
| 18 Feb 1943 | Goebbels, Sportpalast | “Do you want total war?” |
| 22 Feb 1943 | Sophie Scholl, as her cellmate recalled (*verify*) | “Such a fine, sunny day, and I have to go…” |
| 23 Apr 1943 | Anielewicz, last letter (*verify*) | “The dream of my life has come true…” |
| 13 May 1943 | Alexander to Churchill | “Sir, it is my duty to report that the Tunisian campaign is over… We are masters of the North African shores.” |
| 6 Jun 1944 | Eisenhower, Order of the Day | “You are about to embark upon the Great Crusade… The eyes of the world are upon you.” |
| 20 Jul 1944 | Stauffenberg, as reported | “Long live sacred Germany!” (a variant has “secret”) |
| 25 Aug 1944 | de Gaulle, Hôtel de Ville | “Paris! Paris outraged! Paris broken! Paris martyred! But Paris liberated!” |
| 20 Oct 1944 | MacArthur, Leyte | “People of the Philippines: I have returned!” |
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
