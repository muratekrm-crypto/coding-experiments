# The Second World War, Month by Month · İkinci Dünya Savaşı, Ay Ay

A bilingual (English / Turkish) educational chronicle of the Second World War,
told one month at a time — from the invasion of Poland on 1 September 1939 to
the surrender signed in Tokyo Bay on 2 September 1945. It is set as a classic
“wartime dispatch archive”: aged newsprint, letterpress headings, typewritten
datestamps, and a short silent film under every month.

## Features

- **73 monthly dispatches** (September 1939 – September 1945) in seven volumes.
  Each month has a headline, a short overview and 5–8 dated events, every event
  tagged by theatre (Western/Eastern Front, Pacific, Mediterranean & Africa,
  War at Sea, Air War, the Holocaust, Türkiye, Politics & Diplomacy, Home
  Fronts, Science & Production, China–Burma–India).
- **Prologue and epilogue**: *The Road to War* (1919 – August 1939) and
  *Aftermath* (1945–1957).
- **EN | TR toggle** in the masthead and in the sticky year navigation. The
  choice is remembered (`localStorage`, key `ww2.lang`); the first visit follows
  the browser language. Switching re-renders in place and keeps your reading
  position.
- **A film for every month** — press **▶** under a month card. The films are
  silent, stylised period animations drawn live on a canvas; the subtitles carry
  the speech, and whenever a line is spoken or quoted the **speaker's name**
  appears in brass small caps above it. Their look — film-print grain, gate
  weave, grading, animation on twos, multiplane silhouettes — follows an
  analysis of twenty WWII-era and WWII-themed animated works, documented in
  [`CINEMA-STYLE.md`](CINEMA-STYLE.md).
- **İlber Ortaylı (1947–2026) and Celâl Şengör (b. 1955)**: their views appear
  as margin notes *inside* the month cards they illuminate, and in a *Voices*
  section with short biographies. Every item is a paraphrase — never inside
  quotation marks — and names its source (book, column or broadcast).
- **The Human Cost**: contested figures are given as scholarly ranges (for
  example 70–85 million dead in total), never with false precision.
- **Sources**: a grouped bibliography of the standard scholarly literature,
  each work with a one-line note.
- Print stylesheet; responsive down to 360 px; keyboard accessible.

## Running it

No build step and no dependencies. Either open `index.html` directly in a
browser (it works offline from `file://`), or serve the folder:

```sh
cd ww2-chronicle
python3 -m http.server 8000
# then visit http://localhost:8000/
```

## Structure

```
ww2-chronicle/
  index.html            page shell; loads data, engine, films, then the renderer
  css/style.css         design system (archive / letterpress), cinema overlay, print
  js/app.js             bilingual renderer, language toggle, ▶ film buttons
  js/cinema.js          the animation engine (canvas 960×540, film-print treatment)
  CINEMA-STYLE.md       the period-animation study and the rules the engine follows
  js/data/prelude.js    The Road to War, 1919 – August 1939
  js/data/y1939.js …    one file per year, 1939–1945 (73 months in all)
  js/data/y1945.js
  js/data/voices.js     Ortaylı and Şengör: biographies and paraphrased views
  js/data/notes.js      margin notes, keyed by month ("1943-07")
  js/data/extra.js      aftermath (1945–1957), the human cost, sources
  js/films/f1939.js …   one film per month, grouped by year
  js/films/f1945.js
  SPEC.md               the data formats and the engine contract
```

Scripts load in a fixed order (data, then `cinema.js`, then the films, then
`app.js`), but the renderer sorts years and months itself, so the order of the
data never matters. Every data and film file is optional: if one is missing or
malformed, the page still renders everything else (a month without a film simply
shows no ▶ button). All JavaScript is plain ES5 in self-contained modules, with
no build step. For tests and the console, `window.WW2APP` exposes `lang()`,
`setLang('en' | 'tr')` and `render()`.

## A note on accuracy

The text was written and checked against the standard scholarly literature on
the war (Weinberg, Overy, Beevor, Evans, Kershaw, Friedländer, Hastings, Toll,
Frank, Snyder, Tooze, Mazower, the official multi-volume histories, and Turkish
scholarship — see *Sources* on the page). A few principles apply throughout:

- Quotations are limited to documented, attested wording; anything less certain
  is given as unquoted narration.
- Ortaylı and Şengör are paraphrased, never quoted, and each note names its
  source. The alleged 1932 Atatürk–MacArthur “prophecy” interview, a later
  fabrication, is deliberately left out.
- Contested totals (overall dead, Soviet losses, Dresden, the Leningrad siege,
  the Bengal famine, China, Hiroshima and Nagasaki) are given as ranges.
- The Holocaust is described in sober, factual prose and never omitted; in the
  films it is shown only through quiet, restrained imagery. The atomic bombings
  are shown without spectacle. Third Reich insignia are never drawn.

The films are interpretive reconstructions for teaching, not documentary
footage. Corrections are welcome.
