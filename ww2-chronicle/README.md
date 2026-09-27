# The Second World War, Month by Month · Ay Ay İkinci Dünya Savaşı

A bilingual (English / Turkish) educational chronicle of the Second World War,
told one month at a time from September 1939 to September 1945: what
happened, where, and why it mattered. It is written in plain language from the
consensus of the standard histories, set like a fine printed book, and every
month comes with a short animated film.

The site is a single static page. It needs no server, no installation and no
network: open it and read.

## Features

- **73 months, seven volumes.** Each year opens like the title page of a
  volume; each month is a card with a datestamp, a short introduction, a
  **Why it mattered / Neden önemliydi** box and six to eight dated events
  tagged by theatre of war.
- **English and Turkish.** One button switches every word on the page (and the
  films' subtitles). The Turkish is written as natural Turkish prose, not
  translated line by line. Your choice is remembered in this browser; on a
  first visit the page follows your browser's language. Switching keeps your
  place on the page.
- **A film for every month.** Each month has a ▶ button that plays a silent
  animated film of about a minute on its agreements, conferences and battles.
  Subtitles carry the speech, and every spoken or quoted line is headed by its
  speaker's name (for example `CHURCHILL, to the Commons`). The animation is
  dark-toned, stylised and deliberately period in feel: film grain, gate
  weave, iris transitions and silhouettes lit like an animated noir series,
  following the style analysis of twenty wartime and war-themed animated works
  in `CINEMA-STYLE.md`.
- **Real maps.** The briefing maps in the films are drawn from Natural Earth
  coastlines, rivers and lakes, with occupation zones that spread like ink.
- **İlber Ortaylı and Celâl Şengör.** Margin notes set beside the months, and a
  Voices section, paraphrase the historian İlber Ortaylı (1947–2026) and the
  geologist Celâl Şengör. Each note names its source, and nothing is presented
  as a quotation.
- **Reference.** A theatre filter and a full-text search over every event (in
  the language you are reading, accent-insensitive), a prologue from 1919 and
  an aftermath to 1957, the human cost as a ledger of scholarly ranges, a
  glossary, a who's who grouped by side, and the sources with a statement of
  method.
- **Made to be read anywhere.** Works offline and from `file://`; readable on a
  phone (down to 360 px wide); keyboard accessible with visible focus;
  respects reduced-motion settings; prints cleanly.

## How to run

Open `index.html` in a current browser (Chrome, Edge, Firefox or Safari). That
is all.

If your browser is strict about local files, serve the folder instead:

```sh
cd ww2-chronicle
python3 -m http.server 8000
```

and visit <http://localhost:8000/>.

## Structure

```
ww2-chronicle/
  index.html            the page: loads the data, the maps, the film engine and the films
  css/style.css         the design system: typography, layout, print, the film overlay
  js/app.js             the renderer: builds the bilingual page from the data
  js/data/prelude.js    the road to war, 1919 – August 1939
  js/data/y1939.js …    one file per year of the war (1939 … 1945)
  js/data/voices.js     İlber Ortaylı and Celâl Şengör: portraits and paraphrased views
  js/data/notes.js      the margin notes, keyed by month
  js/data/extra.js      the aftermath, the human cost, sources and method
  js/data/reference.js  glossary and who's who
  js/geo.js             Natural Earth geography, gazetteer and occupation zones
  js/cinema.js          the animation engine (canvas, no audio)
  js/films/f1939.js …   the films, one file per year, written as shot lists
  CINEMA-STYLE.md       the style analysis behind the animation
  SPEC.md               the build specification: data formats, engine and map contracts
  review/               the fact-check and Turkish review logs
```

All content lives in plain JavaScript data files that fill a shared
`window.WW2` object (films fill `window.WW2FILMS`), so the text can be
corrected without touching the code. Every visible string exists in both
languages as `{ en: "…", tr: "…" }`. There is no build step and no third-party
code; every script is plain ES5 and passes `node --check`.

## Accuracy and review

The chronicle rests on the consensus of the standard scholarly literature
(among others Weinberg, Overy, Beevor, Evans, Kershaw, Friedländer, Hilberg,
Snyder, Tooze, Hastings, Glantz and House, Mitter, Deringil, Zürcher and
Koçak, and the official histories); the full list is in the Sources section of
the page. Dates, figures and quotations that were not beyond doubt were checked
again. Contested figures are given as ranges rather than false precision (for
example 70–85 million dead in all). Words appear in quotation marks only where
the wording is documented; everything else is paraphrased. After drafting, the
text went through a separate review of facts and of the Turkish; every factual
and quotation correction is logged, with its reason, in `review/R1.md`–`R3.md`.

The films follow the same rules, and a few more: no hateful symbol is ever
drawn; the Holocaust appears only in quiet, restrained images of remembrance;
the atomic bombings are shown through silence and their human cost, never as
spectacle; and no technical weapon details appear anywhere.

This is a summary for learning, not original research. Errors may remain;
readers who want to go further should turn to the books listed under Sources.

## Credits

- Map data: [Natural Earth](https://www.naturalearthdata.com/), public domain.
- Typefaces: Georgia and Courier New (or your system's equivalents); nothing is
  downloaded.
- The margin notes and the Voices section paraphrase published books, columns
  and recorded talks of İlber Ortaylı and Celâl Şengör; each is cited in place.
