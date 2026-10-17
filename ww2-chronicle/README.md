# The Second World War, Month by Month

A bilingual (English / Turkish) educational website that tells the Second World War one month at a time, from September 1939 to September 1945: 73 months, each with a short introduction, a "Why it mattered" note and seven or eight dated events. Every month's introduction can be heard read aloud in either language, and every month also has a short silent animated film whose dialogue appears as subtitles.

The design is called "The Picture Palace": a dark Art Deco page in the manner of a 1940s cinema and memorial hall.

## Features

- **EN | TR switch** in the header and the navigation bar. The choice is remembered (`localStorage` key `ww2.lang`). A first visit follows the browser language. Switching keeps your place on the page.
- **Month exhibits**, each with a datestamp, introduction, "Why it mattered" and a timeline of events. Each event is tagged with small medal ribbons for its theatre (Western Front, Eastern Front, Pacific, and so on).
- **Margin notes** from the historian İlber Ortaylı (1947–2026) and the geologist and historian of science Celâl Şengör, placed in the months they discuss. They are paraphrases with named sources, not quotations.
- **Narration for every month**: press **▶ Listen to this month** under a month's title to hear its introduction and "Why it mattered" read aloud, in English or in Turkish to match the page. The same button pauses and resumes; a gilt hairline shows the progress. The clips were generated with ElevenLabs (Eleven v3) in the library voices "K. V. Hagen" (English) and "Göksel" (Turkish).
- **A film for every month**, shown on a widescreen still. Press **▶ Watch this month’s film** to play it. There is no sound; each spoken line appears as a subtitle with the speaker's name above it. A click or Space pauses, ← and → seek, and Esc closes.
- **The Road to War** (1919–1939) and **Aftermath** (1945–1957) timelines.
- **Voices**: the two scholars' views, with sources.
- **The Cost**: estimated death tolls drawn to scale as ranges, with notes for every figure and a table view. Figures that measure something other than deaths are shown separately.
- **Glossary** (alphabetical in each language), **People** (grouped by the state each person served or lived under) and **Sources** with a note on method.
- **Find** (the search button, or press `/`): search every event in the current language, ignoring accents and apostrophes, and filter by theatre ribbon.
- Works offline, including from `file://`. It has no network dependencies and no build step.
- Designed for keyboard use, with a visible gilt focus ring. Respects "reduced motion". Works down to 360 px wide screens.

## How to run

Open `index.html` in a browser.

To serve it locally instead, run this inside `ww2-chronicle/`:

```sh
python3 -m http.server
```

Then visit <http://localhost:8000/>.

## Structure

```
index.html            the page shell; loads every script in order (see SPEC.md §5)
css/style.css         the whole visual system, including the film player's overlay
js/app.js             the bilingual renderer and page behaviour (window.WW2APP)
js/data/*.js          the chronicle: prelude, y1939–y1945, voices, notes, extra, reference, narration
audio/en, audio/tr    the spoken month introductions (MP3, one per month and language)
js/geo.js             map geography for the films (Natural Earth)
js/cinema-lib.js      shared drawing library for the films
js/cinema.js          the film player (window.CINEMA)
js/scenes-a.js, scenes-b.js   film scenes
js/films/f1939–f1945.js       the month films (window.WW2FILMS)
fonts/                bundled WOFF2 fonts (latin and latin-ext) and their licence
review/               review and fact-check logs
SPEC.md               the build specification
```

Every data file adds to the shared `window.WW2` namespace, and the files can load in any order. The page still renders if a data file is missing or malformed. Missing sections are left out.

## Accuracy and review

The chronicle follows the consensus of the standard scholarly literature listed under Sources. Contested figures are given as ranges, never with false precision. Quotations are used only where the wording is documented; otherwise the text paraphrases without quotation marks. The Holocaust is covered factually and soberly. The films never show atrocity or spectacle. Review and fact-check logs are kept in `review/`.

## Credits

- Narration: generated with [ElevenLabs](https://elevenlabs.io/) (Eleven v3), voices "K. V. Hagen" (English) and "Göksel" (Turkish) from the ElevenLabs Voice Library.
- Map data: [Natural Earth](https://www.naturalearthdata.com/), public domain.
- Typefaces, all under the SIL Open Font License 1.1 (full text and copyright notices in `fonts/OFL.txt`):
  - Limelight by Eben Sorkin (Sorkin Type Co)
  - Josefin Sans by Santiago Orozco
  - Crimson Pro by Jacques Le Bailly
  - Courier Prime by Alan Dague-Greene
