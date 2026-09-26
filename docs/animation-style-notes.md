# GW Cinema — Style Study: Twenty Benchmarks

The reference set analysed before the v2 "premium period" rebuild of the film
engine. Mixed media on purpose: animation, games, graded archive film and title
design — each contributes one measurable ingredient. Live-action entries are
used strictly as *grading/lighting* references.

## The twenty works

| # | Work | Year | What it teaches |
|---|------|------|-----------------|
| 1 | *The Sinking of the Lusitania* — Winsor McCay | 1918 | The founding WWI animation: ink-wash monochrome, documentary framing, smoke and sea as protagonists, sober intertitles. Realism over cartoon. |
| 2 | *Valiant Hearts: The Great War* — Ubisoft | 2014 | Illustrated, textured 2D planes stacked front-to-back; play of light and shadow; staging in foreground/background layers. |
| 3 | *11-11: Memories Retold* — Aardman/DigixArt | 2018 | Turner/Monet impressionism: visible brushwork, soft edges, "a living painting". Nothing is a flat fill. |
| 4 | *Battlefield 1* — DICE | 2016 | Muted despair palette pierced by strategic warm light; backlit silhouettes; the air itself visible (dust, smoke, haze). |
| 5 | *They Shall Not Grow Old* — P. Jackson | 2018 | The true period palette: mud khakis, desaturated greens/browns, smoky neutrals — never saturated primaries. |
| 6 | *Apocalypse: World War I* | 2014 | Colourised-archive grade: crushed blacks, warm mid-tones, gentle bloom on skies. |
| 7 | *Sgt. Stubby: An American Hero* | 2018 | Stylised characters kept dignified by restrained colour and soft rim light. |
| 8 | *Adama* | 2015 | Dreamlike painted texture; faces simplified, landscapes monumental. |
| 9 | *War Horse* (film + NT stage) | 2011 | The painted-sky finale: silhouettes against a graded band of fire-colour; puppetry proves suggestion beats detail. |
| 10 | *Wonder Woman* — No Man's Land sequence | 2017 | One figure against cold blue mud and warm shellfire; complementary two-tone scene lighting. |
| 11 | *1917* — night flare sequence | 2019 | A single moving light source (flares) carving black architecture; oranges against ink. |
| 12 | *Verdun* / *Tannenberg* — M2H | 2015–17 | Khaki-on-khaki discipline; weather as constant presence. |
| 13 | *War Game* — Illuminated Films | 2002 | The Christmas-truce watercolour look: paper texture under every frame. |
| 14 | Sainsbury's *1914* (Christmas truce) | 2014 | Period grade for frost, breath, lamplight; gentle vignette. |
| 15 | TED-Ed WWI lessons | 2010s | The counter-example: clean flat vectors read "modern explainer" — exactly what to avoid. |
| 16 | Epic History TV — *The Great War* maps | 2010s | Parchment, grain and drop-shadow give even diagrams a period body. |
| 17 | *The Great War* (YouTube) map style | 2014–18 | Muted map fields, aged-paper UI framing. |
| 18 | *Poppies* — RBL animated tribute | 2014 | One saturated accent (poppy red) against monochrome earns its emotion. |
| 19 | Louis Raemaekers' war cartoons / McCay's editorial ink | 1914–18 | High-contrast ink: rough organic edges, hatching, no perfect geometry. |
| 20 | Tardi, *C'était la guerre des tranchées* / *Charley's War* | 1993/1979 | Horizontal trench compositions; mud-brown ink; foreground debris framing every panel. |

## Derived rules (implemented in `js/cinema.js` v2 + `css/cinema.css`)

1. **No flat fills.** Every large surface carries turbulence texture; every
   silhouette edge is roughened by displacement (ink/brush, not vector).
2. **Five depth planes** — sky / far / mid / near / foreground-occluder — with
   atmospheric haze veils between them and an out-of-focus ink occluder
   framing at least one corner of every shot (Tardi, Valiant Hearts).
3. **One key light per scene**, and everything obeys it: celestial body gets a
   real bloom; silhouettes get a warm rim on the lit side (BF1, Wonder Woman).
4. **Period palette:** desaturated earth and smoke tones unified by a global
   sepia-leaning grade; at most one warm accent (fire, lamp, flare) per shot.
5. **Visible air:** fog banks, drifting smoke, dust in light beams — always
   something breathing between camera and subject.
6. **1910s film artifacts:** grain, hairline scratches, gate weave, flicker,
   iris-in on every shot, heavy corner falloff, ornate silent-era intertitles.
7. **Slow, deliberate camera:** pans and push-ins with parallax between planes;
   subjects idle (breathing, rocking march) — nothing frozen, nothing fast.
8. **Suggestion over detail:** faces never drawn; posture and staging carry the
   acting (War Horse, silhouette tradition).
