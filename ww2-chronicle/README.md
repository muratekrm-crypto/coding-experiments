# The Second World War — A Month-by-Month Chronicle
# İkinci Dünya Savaşı — Ay Ay Kronik

A bilingual (English / Turkish) educational website that tells the story of the
Second World War month by month, from the invasion of Poland in September 1939
to the surrender aboard USS *Missouri* in September 1945 — all 73 months of the
war, plus the road to war (1919–1939), the aftermath (1945–1957), casualty
statistics, and a full bibliography of the leading historians the chronicle is
compiled from.

## Features

- **73 month cards** across seven "volumes" (1939–1945), ~420 dated entries,
  each written in both English and Turkish
- **EN / TR language toggle** — remembers the choice, defaults to the browser
  language, and keeps your reading position when switching
- **Classic "wartime dispatch archive" design** — aged-newsprint palette,
  letterpress serif typography, typewriter datestamps; system fonts only,
  no external dependencies, works fully offline
- Theatre tags on every entry (Eastern Front, Pacific, the Holocaust, Türkiye…),
  collapsible months, per-year month index, print-friendly stylesheet
- **73 animated month films (“The Cinema”)**: a ▶ button under every month
  plays a ~50-second stylized short rendered as a period film print —
  rounded film gate with gate weave, silver grain, projector flicker, dust
  and scratches, iris-in/out, per-mood colour grading, subject animation
  on twos, multiplane skylines, drawn fire and searchlights, and
  Capra-style parchment campaign maps — with bilingual subtitles built on
  documented quotations. The look was defined by analysing twenty WWII-era
  and WWII-themed animated works (see `CINEMA-STYLE.md`); Holocaust-related
  scenes use a deliberately quiet memorial treatment and the atomic-bomb
  shots follow the restrained *Barefoot Gen* convention
- Sections: The Road to War · 1939–1945 · Aftermath & Legacy ·
  Voices from Türkiye (İlber Ortaylı & Celâl Şengör) ·
  The Human Cost (with scholarly ranges) · Sources & Historiography
- **Voices from Türkiye**: paraphrased perspectives from the historian
  İlber Ortaylı (1947–2026) and the geologist Celâl Şengör, drawn from their
  books, columns and broadcast talks, with sources named per entry
- **Margin notes in the months**: 23 in-timeline commentary notes from
  Ortaylı and Şengör attached to the months they wrote and spoke about
  (Adana, Stalingrad, D-Day, the Sürgün, Trinity…), each with its source

## Running it

No build step. Open `index.html` in any browser, or serve the folder:

```
cd ww2-chronicle
python3 -m http.server 8000
# → http://localhost:8000
```

For GitHub Pages: enable Pages for the repository and point it at this folder
(or the repository root with a redirect).

## Structure

```
index.html          page shell (all rendering is client-side)
css/style.css       the design system
js/app.js           bilingual renderer, language toggle, interactions
js/data/prelude.js  1919–1939, the road to war
js/data/y1939.js …  one file per war year (events in EN + TR)
js/data/y1945.js
js/data/extra.js    aftermath timeline, statistics, bibliography
```

## A note on accuracy

The chronology and figures follow the consensus of the standard scholarly
literature (Weinberg, Overy, Beevor, Evans, Kershaw, Friedländer, Toll, Frank
and others — see the Sources section of the site). Where serious historians
disagree — Dresden's death toll, famine figures, Prokhorovka — the site gives
the current scholarly range rather than a single number.

An educational, non-commercial project.
