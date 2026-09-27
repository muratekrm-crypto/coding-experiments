# The Great War · Büyük Savaş

A bilingual (English / Turkish) educational website about the First World War, told month by month from June 1914 to November 1918, with an epilogue on the peace settlements.

- **An animated film for every month.** Each film runs in two or three parts of at least two minutes each. The films are silent and subtitled, and every line names its speaker.
- **A detailed chronicle for every month.** Each month page has a war diary, an Ottoman-front insert, historians' views, and a myth-versus-record fact check.

## Pages

| Page | Contents |
|---|---|
| `index.html` | Home page, with a live film loop, the causes of the war, the belligerents, key numbers and the research method |
| `1914.html` … `1918.html` | The month-by-month chronicle, with a film for each month |
| `perspectives.html` | İlber Ortaylı and Celâl Şengör, and the historians' debate. Every statement is graded by how reliable its source is |
| `films.html` | How the films are made, the twenty works studied for the look, and an index of all films |
| `sources.html` | Bibliography, a searchable fact-check of 34 popular claims, and the full research ledgers |

The **EN / TR** button switches the whole site, the films included.

## How the films work

There are no video files. Each film is a screenplay (`js/films/*.js`) played live on a `<canvas>` by the engine in `js/film/`:

| File | Role |
|---|---|
| `core.js` | Maths, noise, colour, textures, the map projection, language |
| `geo-land.js`, `geo-places.js` | Natural Earth coastlines (public domain) and the war's places, rivers, fronts and map views |
| `art.js` | Moods, skies, terrain and period architecture |
| `actors.js` | Rim-lit silhouette figures in 1914–18 uniforms, poses and actions, crowds, ships, aircraft, trains, cars, horses and camels |
| `fx.js` | Smoke, fire, explosions, water, rain, snow, fog and gas |
| `sets.js` | Exterior scenes |
| `sets2.js` | Interiors, the animated staff map, and public squares |
| `player.js` | Timeline, the multiplane camera, a silent-era film finish (tint, grain, flicker, weave, iris), intertitles, subtitles with speaker names, the modal player, posters, and the home-page loop |

The screenplay format is documented in `docs/film-dsl.md`. The plan of every film is in `docs/month-plan.md`.

## Building

```sh
node tools/build.js            # regenerate the HTML pages from content/ and js/films/
node tools/build.js --dist     # also write dist/ for the online preview
node tools/validate-films.js   # check every screenplay: vocabulary, bilingual lines, speakers, ≥ 2 minutes per part
node tools/check-content.js    # check the month-page content files
```

The page text is in `content/`: `1914.js` … `1918.js`, `pages.js` and `factcheck.js`. The format is in `docs/content-format.md`.

## Research

`research/` holds the fact sheets that the pages and films were written from:

- one sheet per year;
- one sheet each for myths, Turkish perspectives and film style;
- their source ledgers: about 2,000 source records, published in full on `sources.html`.

Each claim is marked as checked, not yet checked, or corrected. Quotations are graded as documented, attributed or legend. The subtitles mark documented quotations with ⁘, close paraphrases with ≈, and attributed sayings with ⁘?.

The limits are stated on the site itself. A search cap and a network filter meant that much of the checking relied on search-result extracts rather than full pages. Unconfirmed items are worded cautiously, marked, or left out. No statement by Celâl Şengör about the war could be verified word for word, so none is quoted. What was found is listed with grades: a 2024 talk on Gallipoli known from press reports, his 2014 book on Mustafa Kemal, a reported 2019 remark on the Ottoman state, and a programme not yet reviewed.
