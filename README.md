# The Great War · Büyük Harp (1914–1918)

A bilingual (English / Turkish) educational website telling the history of the
First World War **month by month**, from the assassination at Sarajevo
(June 1914) to the Armistice (November 1918) and its aftermath.

## Pages

| File | Content |
|---|---|
| `index.html` | Home: causes of the war, the two alliance blocs, the war in numbers |
| `1914.html` – `1918.html` | Month-by-month chronicle of each year (narrative + dated event lists) |
| `historians.html` | The historiographical debates, plus dedicated sections on İlber Ortaylı and Celâl Şengör |
| `sources.html` | Bibliography (~100 principal works) and the fact-checking method |
| `js/cinema.js` + `css/cinema.css` | **GW Cinema** — the animated-short engine (scenes, sprites, effects, player) |
| `js/films/f1914.js` – `f1918.js` | 55 researched, subtitled screenplays — one per month section, plus the aftermath |

## Features

- **GW Cinema — an animated short for every month.** A ▶ play button beneath each
  month opens a letterboxed player styled after a study of twenty benchmark
  WWI works (see `docs/animation-style-notes.md` — from Winsor McCay's
  *The Sinking of the Lusitania*, 1918, to *Valiant Hearts*, *11-11: Memories
  Retold* and *Battlefield 1*): painterly turbulence-textured layers, five
  parallax depth planes with haze veils, backlit rim-lit silhouettes, blooming
  light sources, and silent-era artifacts — grain, hairline scratches, gate
  weave, flicker and an iris-in on every shot. Dialogue
  is drawn from documents, memoirs and dispatches (Grey's "lamps", Enver Pasha's
  Sarıkamış proclamation, Mustafa Kemal's 57th Regiment order, the Zimmermann
  telegram, Haig's "backs to the wall", Mudros Article 7…); subtitles follow the
  site language, and lines that are attributed rather than documented are
  marked ⁘. Controls: play/pause, previous/next shot, Esc to close.
- **EN / TR language toggle** — button in the top-right corner; the choice is
  remembered in `localStorage`, and first-time visitors with a Turkish browser
  locale get Turkish automatically.
- **Classic archival design** — parchment palette, serif typography, small-caps
  headings; pure static HTML/CSS/JS, no frameworks, no build step.
- **Ottoman-front sidebars** on relevant months (Sarıkamış, Çanakkale, Kut,
  Mudros…), and historian commentary boxes.
- **Fact-checked figures** — casualty numbers are given as scholarly ranges;
  popular legends (e.g. the "90,000 frozen at Sarıkamış") are contrasted with
  the documented record.

## Running it

It is a static site — open `index.html` in a browser, or serve the folder:

```sh
python3 -m http.server 8000
```

To publish with GitHub Pages: Settings → Pages → deploy from branch, root folder.
