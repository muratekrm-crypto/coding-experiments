# WWI Animation Style Study: Dark Deco × Silent Era

**Status: PARTIAL.** Research was cut short. Written 2026-09-27.

- **Only 9 of the 35+ planned web searches ran.** Earlier work in this session had already used almost all of the session-wide WebSearch cap (200 calls). Three more queries were refused.
- **No page could be opened.** The network egress policy blocked every fetch attempted: `en.wikipedia.org`, `archive.org`, `www.cartoonbrew.com`, `www.engadget.com` and `www.thesixthaxis.com`. So every "source-backed" statement below rests on **search-result snippets**, not on reading the full article.
- **Coverage:**
  - 8 of the 20 works are verified (§1A).
  - 12 more are proposed as unverified candidates (§1B).
  - §2 (Batman: TAS) and §3 (silent-era conventions) are unsourced drafts written from background knowledge.
  - The design rules (§4) are usable now, but some rest on the unsourced drafts, and those are marked.
  - §5 lists what is needed to finish.
- **Ledger:** `style-sources.tsv` has **83** distinct URLs, every one taken from search results: 59 Y and 24 N. The 250-line target could not be reached without fetching pages, and no URL was added that was not actually encountered.

**Legend.** Every statement carries one tag:

| Tag | Meaning |
|---|---|
| **[S]** | Supported by search-result snippets captured this session. The URLs are listed. |
| **[U]** | Unverified. This comes from the analyst's background knowledge or memory of viewing the work. Check it against the work or a source before citing it. |
| **[P]** | Our own proposal for the canvas renderer. It is a design decision, not a claim about any work. |

**Scope of "make ours look like them."** We borrow techniques and principles: layering, tinting, silhouettes, cadence and texture. We do not copy characters, designs, frames, logos or trade dress from any of these works. That rules out Batman iconography, Valiant Hearts characters and Aardman designs.

Searches that ran (9):
1. Winsor McCay The Sinking of the Lusitania 1918 animation cels technique 25,000 drawings
2. Valiant Hearts The Great War art direction UbiArt comic book style interview
3. 11-11 Memories Retold painterly art style Aardman DigixArt interview impressionist
4. Battlefield 1 art direction color grading DICE lighting atmosphere GDC talk
5. They Shall Not Grow Old colourisation frame rate correction Park Road Post Peter Jackson process
6. Aardman "Flight of the Stories" Imperial War Museum animation
7. "25 April" Leanne Pooley animated documentary Gallipoli graphic novel style animation
8. Adama 2015 Simon Rouby animated film Verdun technique sculpted characters
9. Christmas truce 1914 animated short film animation

Three queries were refused by the cap: *Simple Gifts* (1977), *Aurora's Sunrise*, and the *Porco Rosso* WWI flashback.

---

## 1A. Verified works (8 of 20)

| # | Work | Year | Maker | Type |
|---|---|---|---|---|
| 1 | The Sinking of the Lusitania | 1918 | Winsor McCay | Silent hand-drawn animated short (cels over background) |
| 2 | Valiant Hearts: The Great War | 2014 | Ubisoft Montpellier (UbiArt Framework) | 2D "living comic" game |
| 3 | 11-11: Memories Retold | 2018 | DigixArt + Aardman Animations | Painterly-rendered 3D game |
| 4 | Battlefield 1 | 2016 | EA DICE | 3D shooter (atmosphere and lighting reference) |
| 5 | They Shall Not Grow Old | 2018 | Peter Jackson | Restored and colourised archival documentary (live-action reference 1 of max 4) |
| 6 | Flight of the Stories | 2014 | Aardman Animations for Imperial War Museums (dir. Darren Dubicki) | 90-second 2D/3D hybrid animated film |
| 7 | 25 April | 2015 | Leanne Pooley (New Zealand) | Animated documentary feature (Gallipoli) |
| 8 | Adama | 2015 | Simon Rouby (France) | Animated feature (Verdun) |

### 1. The Sinking of the Lusitania (1918)

**Maker.** Winsor McCay [S].

**Medium and technique [S]**
- Silent animated short, about 12 minutes, released 20 July 1918.
- Propaganda that re-creates the never-photographed 1915 sinking of the RMS *Lusitania*.
- Over 25,000 hand drawings made across about two years, most by McCay in his spare time.
- McCay's first film to use celluloid (cel) layers over a background, so the background did not have to be redrawn every frame.
- Described as the first animated film to depict a historical event as if it were a live-action documentary.

**Visual analysis [U] (viewing notes to confirm against the Internet Archive copies)**

| Aspect | Notes |
|---|---|
| Palette | Monochrome ink on white. Greys come only from the density of the pen hatching. |
| Lighting | There is no modelled light source. "Light" is bare paper and darkness is a pile-up of line, as in the smoke masses and the hull. |
| Texture | The sea is fields of short horizontal strokes, redrawn every drawing, so the surface "boils" with life. Smoke is drawn as heavy, rolling black volumes. |
| Composition | Mostly locked-off wide shots with a low horizon. The liner is a huge dark mass. People are tiny figures, which conveys scale and helplessness. Intertitles carry an editorial, testimonial voice. |
| Character design | Small, realistic human figures. The emotional climax is a single close image: a mother holding a child above the water. |
| Camera | Effectively static. The cel-over-background method favours fixed setups. |
| Motion and timing | Heavy things move slowly and inexorably (the list, the plunge). Smoke, splashes and falling figures carry the energy. |

**Emulate in canvas [P]**
1. **Cel-over-background compositing.** Bake each shot's static painted background once into an `OffscreenCanvas`. Per frame, draw only the moving "cel" layers. Keep the camera locked.
2. **Line-boil hatching** for sea and sky. Draw N horizontal polylines, each `y = y0 + A·sin(kx+φ) + noise(x, seed)`. Re-seed the noise every 2nd or 3rd film frame (a 12 or 8 fps "boil") while holding the geometry otherwise. Line alpha and spacing are driven by depth.
3. **Mass-versus-scale staging.** Use vast dark silhouettes (ship, smoke column) against tiny figures. Build ink smoke from blob particles filled near-black, with a lighter hatched core, growing and drifting along a wind vector.

**Sources [S]**
- https://en.wikipedia.org/wiki/The_Sinking_of_the_Lusitania
- https://www.britannica.com/topic/The-Sinking-of-the-Lusitania
- https://www.openculture.com/2025/11/watch-winsor-mccays-the-sinking-of-the-lusitania.html
- https://animation.fandom.com/wiki/The_Sinking_of_the_Lusitania
- https://thehorseshead.blog/2018/11/09/285-the-sinking-of-the-lusitania-1918/
- Viewing copies: https://archive.org/details/Sinking_of_the_Lusitania · https://archive.org/details/1917-sinking-of-lusitania-edit-to-frame-and-with-sound
- Preliminary drawing: https://www.artnet.com/artists/winsor-mccay/sinking-of-the-lusitania-preliminary-animation-G3Z6QUkm9VZFya_i_KBSMQ2

### 2. Valiant Hearts: The Great War (2014)

**Maker.** Ubisoft Montpellier, the Rayman Legends developer. The UbiArt Framework engine was built in Montpellier [S].

**Origin and interviews [S].** The concept grew from artist Paul Tumelaire's emotionally powerful sketches. Interviews on record:
- Simon Chocquet-Bottani, in *The Skinny*.
- Guillaume Cerda, in *TheSixthAxis*, on the letters and emotions that inspired the game.

**Medium and technique [S]**
- A 2D adventure built in UbiArt, which runs 2D art at 60 fps / 1080p without cutting art quality.
- Presented as a living comic book, and billed by Ubisoft as an "Interactive Comic" (article title). Characters move like cardboard cut-outs, and action is punctuated by picture-in-picture comic panels.
- The comic-book idiom lets a serious subject be handled in a lighter, tragicomic way: colourful moments alongside the horrors of war.
- **The palette darkens as the player progresses.**

**Visual analysis [U]**
- Bold dark contours and flat colour fields with painted texture, in a simplification close to bande dessinée.
- Parallax stage sets.
- Stylised smoke and fire shapes.
- Collectible historical fact cards with period photographs.

**Emulate in canvas [P]**
1. **Cut-out rigs.** Build characters as hierarchies of flat shapes with pivot transforms and rotation keys, plus a slight paper wobble. This is ideal for silhouettes.
2. **Inset comic panels.** At a key beat, clip a bordered rectangle and render a close-up of the same scene through a second camera transform. It pops in over 2 frames and holds 1.5–2.5 s.
3. **Story-progress grade.** A global grade is interpolated by chapter index: saturation and value go down, and hue drifts cold.

**Sources [S]**
- https://en.wikipedia.org/wiki/Valiant_Hearts:_The_Great_War
- https://news.ubisoft.com/en-us/article/50ITr78VlLHkrN1Nuc20XU/valiant-hearts-the-great-war-interactive-comic
- https://www.theskinny.co.uk/tech/gaming/the-emotion-within-ubisofts-simon-chocquet-bottani-on-valiant-hearts-the-great-war
- https://www.thesixthaxis.com/2014/05/15/guillaume-cerda-on-the-letters-and-emotions-that-inspired-valiant-hearts/
- https://www.godisageek.com/2013/09/valiant-hearts-great-war-preview/
- https://gamesbeat.com/ubisoft-takes-a-chance-on-valiant-hearts-a-game-about-the-great-war/
- https://gamingbolt.com/valiant-hearts-the-great-war-interview-the-horrors-of-war
- https://www.videogamer.com/news/rayman-legends-devs-next-game-is-wwi-adventure-valiant-hearts-the-great-war/
- https://www.dualshockers.com/first-developer-diary-for-valiant-hearts-talks-about-art-and-emotion/

### 3. 11-11: Memories Retold (2018)

**Maker [S].** DigixArt, whose game director is named in snippets only as "Yoan", with Aardman Animations. Named contributors:
- Dan Efergan, Aardman group creative director.
- Bram Ttwheam, Aardman.
- Alexander Birke, graphics programmer.

The director's full name (Yoan Fanise) and the publisher (Bandai Namco) are [U].

**Medium and technique [S]**
- A 3D game rendered through a custom **painterly render pipeline** built by Birke, so that scenes read as moving impressionist paintings. Press headlines: "like being inside a living painting" (Gamereactor) and "How Aardman made a WWI game look like an oil painting" (Engadget).
- Aardman first tried styles associated with the WWI period, **Futurism and Cubism**, then moved to **Impressionism**, partly to avoid a low-poly look.
- The style derives from Aardman's IWM film *Flight of the Stories* (item 6).
- Efergan described the job, in paraphrase, as having to teach the computer how to paint.
- Ttwheam said the soft impressionist style suited a non-combatant story and let the team tell it subjectively through colour and brushstroke choices.

**Visual analysis [U]**
- Strokes shimmer and re-orient as the camera moves.
- Edges dissolve into strokes.
- Colour is strongly subjective: warm lamplit interiors against cold exteriors.
- Detail concentrates at the point of focus.

**Emulate in canvas [P]**
1. **Stroke pass.** Render the scene to a low-resolution offscreen buffer and read it once per film frame (`getImageData`). Keep a pool of short strokes whose colour is sampled from the buffer. Orientation comes from the luminance gradient or a slow noise flow field. Replace 5–10% of strokes per frame, so the image breathes rather than boils.
2. **Focus-driven abstraction.** Stroke length and width grow with depth and with distance from the focal subject.
3. **Emotional palette keyed to memory.** Each scene has a named palette (for example "letter home" or "gas attack"), not a naturalistic one.

**Sources [S]**
- https://en.wikipedia.org/wiki/11-11:_Memories_Retold
- https://www.thesixthaxis.com/2018/10/17/playing-with-history-the-impressionist-art-of-11-11-memories-retold/
- https://www.engadget.com/2018-11-15-11-11-memories-retold-paint-art-aardman.html
- https://mcvuk.com/development-news/aardman-on-learning-the-craft-of-games-and-why-11-11-memories-retold-is-like-marmite/
- https://www.gamereactor.eu/1111-memories-retold-is-like-being-inside-a-living-painting/
- https://www.playstationlifestyle.net/2018/11/08/11-11-memories-retold-gameplay-and-art-discussed-by-bram-ttwheam/
- https://wccftech.com/11-11-memories-retold-interview/
- https://www.bigredbarrel.com/2018/11/11/11-11-memories-retold-developer-interview/

### 4. Battlefield 1 (2016)

**Maker.** EA DICE [S]. The Frostbite engine is [U].

**Medium [S].** A 3D first-person shooter set in the First World War. It is used here only as an **atmosphere and lighting reference**, not as a 2D style model.

**Production notes [S]**
- The GDC talk "Redefining the Sound of the Great War: Soundscape of Battlefield 1".
- A GDC 2018 session by DICE's Ryan Duffin on post-launch animation and design.
- A Polycount thread titled "How we created fluidmeshes and clouds for Battlefield 1" (VFX and cloud work).

The snippets said nothing specific about colour grading.

**Visual analysis [U]**
- Atmosphere *is* the art direction: stacked fog, dust, smoke and weather.
- Backlit smoke with glowing edges, and god rays.
- Fire-orange against mud, khaki and grey-green.
- Gas as a low, coloured, creeping fog.
- In the prologue, each player death is marked by a memorial caption: a soldier's name with birth and death years.

**Emulate in canvas [P]**
1. **Depth-haze stack.** Blend each parallax layer toward a scene haze colour: `mix(layer, haze, depth^1.5)`. The haze colour follows the scene tint (§3).
2. **Backlit smoke.** Brighten puff edges in proportion to how far the key light is behind the puff: rim factor = `max(0, -dot(viewDir, lightDir))`. Keep puff cores dense and dark.
3. **Gas and memorial devices.** Gas is a yellow-green, low-frequency noise volume hugging the ground plane. For casualties, use a restrained name-and-dates card, and only with verified records (rule 14).

**Sources [S]**
- https://en.wikipedia.org/wiki/Battlefield_1
- https://www.gdcvault.com/play/1024111/Redefining-the-Sound-of-the
- https://www.youtube.com/watch?v=p9i-iqs_CO4
- https://polycount.com/discussion/184595/how-we-created-fluidmeshes-and-clouds-for-battlefield-1

### 5. They Shall Not Grow Old (2018) (live-action lighting/grading reference, 1 of max 4)

**Maker [S].**
- Director: Peter Jackson.
- Footage: hundreds of hours of Imperial War Museum archive material.
- Post-production: Park Road Post Production, Wellington, on SGO Mistika.
- Rotoscoping, colourisation and 3D conversion: Stereo D, Los Angeles.
- Producer: Clare Olssen.

The commissioning bodies (14-18 NOW and IWM, with the BBC) are [U].

**Technique [S]**
- The hand-cranked source footage ran at irregular speeds, about 13–16 fps and sometimes summarised as 12 fps. It was retimed to **24 fps**, with computer interpolation adding the missing frames to remove the jerky motion.
- Timing decisions per shot were made with the director and retimed live in the Mistika suite.
- Restored black-and-white frames were colourised with colour reference gathered for each clip.

**Critical note [S].** Nursing Clio's review is titled "Colorizing and Fictionalizing the Past". Colourisation is an interpretation, and our educational site should label reconstructions as such.

**Visual analysis [U]**
- Home-front and training sections stay black-and-white in a small, window-boxed frame.
- As the men reach the front, the frame widens and colour arrives.
- The palette is restrained and earthy (khaki, mud, grey-green), with grain retained.
- Sound and lip-read dialogue were added.

**Emulate in canvas [P]**
1. **One-time reveal.** Move from a toned monochrome, 4:3 window-boxed frame to full frame and limited colour. Frame and saturation ease together over 2–3 s.
2. **Two cadences.** "Archival" interludes step at 16–18 fps with ±1 fps jitter. "Restored" narrative runs at a steady 24 fps film cadence (rule 9).
3. **Restrained grade.** Colour is desaturated toward khaki and mud, skin tones are natural, and grain and softness are kept.

**Sources [S]**
- https://en.wikipedia.org/wiki/They_Shall_Not_Grow_Old
- https://www.imdb.com/title/tt7905466/
- https://www.sgo.es/tsngo-case-study/
- https://blog.frame.io/2019/06/06/peter-jackson-they-shall-not-grow-old/
- https://variety.com/2019/artisans/production/peter-jackson-wwi-documentary-1203130466/
- https://blog.pond5.com/22379-how-peter-jackson-used-archival-footage-to-bring-wwi-to-the-present/
- https://nursingclio.org/2019/02/12/colorizing-and-fictionalizing-the-past-a-review-of-peter-jacksons-they-shall-not-grow-old/

### 6. Flight of the Stories (2014)

**Maker [S].** Aardman Animations, directed by Darren Dubicki, with UK agency Johnny Fearless, for Imperial War Museums.

**Medium and technique [S]**
- A 90-second cinema and web film. It promoted IWM London's new First World War Galleries (opening 19 July) and marked the centenary; it screened from Monday 7 July.
- A **hybrid of 2D illustration and 3D CG**, meant to bring to life the bold landscapes and muted palettes of the era's war artists. The 11-11 coverage says it used 3D objects in a stylised impressionist manner.
- As lines are read from letters and diaries entrusted to the museum, bird-like characters emerge and gather into a flock. The flock flies from Northern France across the Channel and over London, and comes to rest at IWM.
- It won a D&AD 2015 Wood Pencil in Animation for Film Advertising.

**Visual analysis.** Only the sourced points above. Anything more needs viewing.

**Emulate in canvas [P]**
1. **Paper flock.** Letter-fragment particles are small quads carrying procedurally generated handwriting strokes, driven by boids rules (separation, alignment, cohesion) plus a path attractor.
2. **2.5D camera.** Flat illustrated planes are projected through a virtual camera (`scale = f/(z - camZ)`), giving 3D-feeling moves over 2D art.
3. **War-artist palette.** Muted ochres, grey-greens, chalk blues and bruised violets. Study war artists of 1914–18 directly; our suggestion is to verify and look at Paul Nash and C.R.W. Nevinson [U].

**Sources [S]**
- https://www.aardman.com/short-form-commercials/imperial-war-museum-flight-of-the-stories/
- https://www.awn.com/news/aardman-creates-new-ad-imperial-war-museums
- https://www.dandad.org/awards/professional/2015/film-advertising-crafts/24818/flight-of-the-stories/
- https://www.shootonline.com/shoot_video2/cinemaweb-short-imperial-war-museums-flight-stories/
- https://www.luerzersarchive.com/en/features/audiovisual/audiovisual:-the-imperial-war-museums-poignant-film-621.html
- http://www.animatormag.com/events/aardman-imperial-war-museums/
- http://www.centenarynews.com/videoPlayer?vid=88

### 7. 25 April (2015)

**Maker [S].** Directed by Leanne Pooley, written by Pooley and Tim Woodhouse. New Zealand.

**Medium and technique [S]**
- An 85-minute animated documentary on New Zealand at Gallipoli.
- Animated talking-head interviews are built from the diaries, letters and memoirs of six people who were there, performed by live actors and captured with **motion capture**.
- The events themselves are rendered in **graphic-novel-like animation** in vibrant, dynamic colour.
- It premiered at TIFF 2015 and was one of nine features in competition at Annecy.
- It was on the 2016 Oscar long-list, the first New Zealand animated feature to qualify for Academy consideration.

**Visual analysis [U].** Graphic-novel inking with hard shadow shapes. The interviews are staged with documentary grammar. Confirm the specifics from the trailer before relying on them.

**Emulate in canvas [P]**
1. **Testimony frame.** A half-length figure on a dark field, keyed from one side. Idle "breathing" comes from low-frequency noise on the rig. Subtitles use period typography.
2. **Two-tone graphic shading.** A flat base plus a single hard-edged shadow shape: threshold `N·L` into one shadow tone, with no gradients.
3. **Naturalistic human timing** (the mocap feel) against stylised backgrounds. Use noise-perturbed easing curves rather than perfect splines.

**Sources [S]**
- https://en.wikipedia.org/wiki/25_April_(film)
- https://www.nzfilm.co.nz/films/25-april
- https://www.nzonscreen.com/title/25-april-2015
- https://www.hrc.co.nz/news/anzac-day-leanne-pooley-discusses-her-gallipoli-doc-25-april/
- https://www.newshub.co.nz/home/entertainment/2016/04/25-april-brings-gallipoli-to-life-in-animation.html
- https://en.wikipedia.org/wiki/Leanne_Pooley

### 8. Adama (2015)

**Maker [S].** Simon Rouby (director), France. The production company is [U] and not stated here.

**Medium and technique [S]**
- A 12-year-old West African boy leaves his cliff-ringed village to find his brother. His journey takes him across the sea to the cold, dark North and on to the hell of Verdun.
- The faces were first **sculpted in clay**, then **laser-scanned with open-source tools** and brought into Maya.
- **3D characters sit over 2D backgrounds.**
- About eight years in the making.
- Cartoon Brew's review headline: it "pushes CG animation in a stunning new direction".

**Visual analysis [U]**
- Characters have a tactile, hand-sculpted surface.
- Backgrounds are painterly.
- The palette follows the journey, from a warm homeland to a cold North to a fire-lit Verdun.

**Emulate in canvas [P]**
1. **Sculpted silhouettes.** Inside the silhouette clip, shade with a noise-derived pseudo-normal map lit by the key light, giving clay facets. Keep the outline and rim.
2. **Figure/ground separation by technique.** Painterly 2D plates behind more volumetric-looking characters.
3. **Journey palette.** Colour temperature shifts by act: warm ochre, then cold blue-grey, then red and black at the front.

**Sources [S]**
- https://en.wikipedia.org/wiki/Adama_(film)
- https://en.wikipedia.org/wiki/Simon_Rouby
- https://www.institutfrancais.com/en/magazine/work/adama-by-simon-rouby
- https://variety.com/2015/film/festivals/simon-rouby-adama-philippe-aigle-1201601251/
- https://cineuropa.org/en/newsdetail/301880/
- https://www.cartoonbrew.com/feature-film/review-simon-roubys-adama-pushes-cg-animation-in-a-stunning-new-direction-120861.html
- https://www.simonrouby.com/2015/06/adama.html
- https://en.unifrance.org/movie/37856/adama

---

## 1B. Candidates for the remaining 12 slots (UNVERIFIED: do not cite yet)

These are real works as far as the analyst knows, but **none has been verified in this session**. Titles, years and makers are background knowledge [U] until checked. The visual notes are hypotheses. Live-action count if all are adopted: 3 of the maximum 4 (items 5, 19 and 20).

| # | Candidate | Year | Maker (to verify) | Type | Why it matters for us [U] |
|---|---|---|---|---|---|
| 9 | Porco Rosso | 1992 | Hayao Miyazaki / Studio Ghibli | Animated feature with a WWI flashback | Aerial dogfight memory. The image of fallen pilots' planes rising into a band of cloud is a model for memorial imagery through sky and light. |
| 10 | It's the Great Pumpkin, Charlie Brown | 1966 | Bill Melendez (dir.), Charles M. Schulz, Lee Mendelson | TV special | Snoopy's WWI Flying Ace sequence, which crosses a ruined French countryside at dusk. Painted backgrounds, silhouette comedy. |
| 11 | War Game | 2001 | Dave Unwin (dir.), from Michael Foreman's book | Animated short | Christmas-truce football. Snippet-level support only: a search summary mentions an animated adaptation of Michael Foreman's story about the truce football match. |
| 12 | Aurora's Sunrise | 2022 | Inna Sahakyan | Animated documentary | Painted animation intercut with archival footage and surviving fragments of a 1919 silent film. A direct model for mixing animation with the silent-film look. |
| 13 | Sgt. Stubby: An American Hero | 2018 | Richard Lanni / Fun Academy Motion Pictures | CG feature | Family-audience WWI. A counter-example for tone (bright, not Dark Deco). |
| 14 | The Good Soldier Švejk | 1954–55 | Jiří Trnka | Puppet animation | Czech satirical WWI. Stylised period costume and a theatrical lighting vocabulary. |
| 15 | Bosko the Doughboy | 1931 | Hugh Harman & Rudolf Ising (Warner Bros.) | Early sound cartoon | Trench warfare in rubber-hose style: how 1930s cartoons abstracted the war. |
| 16 | WWI cartoons by Lancelot Speed (e.g. the "Bully Boy" series) | 1914–15 | Lancelot Speed (UK) | Silent propaganda animation | The British counterpart to McCay: chalk-and-line cartoon idiom, text-heavy cards. Verify titles and years. |
| 17 | Cartoons of the Moment | 1915 | Harry Julius (Australia) | Silent propaganda animation | The Australian wartime cartoon film. Verify title and year. |
| 18 | Valiant Hearts: Coming Home | 2023 | Old Skull Games / Ubisoft (Netflix) | 2D game | Sequel to #2. How the comic idiom evolved. |
| 19 | 1917 | 2019 | Sam Mendes; cinematographer Roger Deakins | Live-action lighting reference | The flare-lit night sequence in a burning town is the best available reference for a moving key light, silhouettes and rim light. |
| 20 | All Quiet on the Western Front | 2022 | Edward Berger; cinematographer James Friend | Live-action grading reference | Cold, desaturated mud-and-fog grade. |

**Alternates [U]**
- *What Have We Learned, Charlie Brown?* (1983, Bill Melendez), with its Ypres / "In Flanders Fields" segment.
- *Simple Gifts* (1977, PBS animated anthology). A snippet says it includes a reading of Capt. Edward Hulse's Christmas-truce letter. Snippet sources: https://thetvdb.com/movies/simple-gifts and https://www.military.com/feature/2025/12/22/1914-christmas-truce-screen-every-movie-and-tv-project-recreates-wwi-ceasefire.html
- *Wings* (1990, Cinemaware), a WWI flight game with diary-style story screens.
- *The Peanuts Movie* (2015, Steve Martino / Blue Sky), with its Flying Ace vs. Red Baron thread.

**Christmas-truce leads.** These were seen in search results; whether each is animated, and who made it, is unknown:
- IMDb tt6406650 ("Christmas Truce of 1914", 2014 video)
- IMDb tt11559242 ("Christmas Truce – 1914.", 2019 short)
- A WMU Photography & Intermedia post on a stop-motion "Peace on Earth"
- A Marginalian post, "The animated story of the Christmas Truce of 1914"
- A search summary also mentioned an animated short from the National WWI Museum and Memorial. That is unconfirmed.

Sainsbury's "1914" (2014), which the summary called animated, is to our knowledge live-action [U].

---

## 2. Batman: The Animated Series (1992): visual language (UNSOURCED DRAFT)

No BTAS source could be searched or fetched in this session. Everything in this section is **[U]**, well-known production lore to be confirmed. Verify against producer interviews, the Warner Bros. home-video featurettes and the Wikipedia article before citing.

**Production**
- Warner Bros. Animation. Premiered on Fox Kids in September 1992.
- Developed by **Bruce Timm** and **Eric Radomski**, with Alan Burnett as producer and Paul Dini among the key writers.
- **Timm** drove the streamlined character design: geometric and broad-shouldered, with square jaws, few lines and large readable shapes.
- **Radomski** drove the background and art direction, including the **painted-on-black-paper** method.

**"Dark Deco."** This is the name used for the look: Art Deco architecture plus film-noir lighting, in a deliberately **timeless Gotham**. It mixes 1930s–40s cars, fedoras, zeppelin-like blimps and black-and-white TV with modern elements.

**Backgrounds on black paper.** Painters laid light colours onto black board instead of darks onto white. Darkness is the default; every lit surface, window, rim and searchlight is a deliberate addition. The result is deep, unified blacks and light that seems carved out of shadow.

**Influences**
- **Tim Burton's *Batman* (1989)** and its Anton Furst Gotham.
- The **Fleischer *Superman* cartoons (1941–43)**: heroic silhouettes, Deco skylines, dramatic lighting, cinematic staging.
- **Film noir**: hard single-source keys, venetian-blind shadows, low angles, wet streets.

**Red skies.** Skies are often red, orange or sepia gradients behind black-silhouetted architecture. The sky works as a coloured light box; buildings are flat black cut-outs with a few lit windows.

**Blimps.** Police and advertising blimps with searchlights drift over the city, including in the opening. They are a period-futurist signature prop.

**Title cards.** Each episode opens on a painted title card in the spirit of 1930s–40s film titles and posters. The wordless opening sequence famously shows no series title.

**Character shading.**
- Characters are mostly flat-coloured with minimal tonal rendering.
- Black is used as a design shape: Batman is often a pure silhouette with white eye-slits and a cape-shaped void.
- Night scenes use darker colour models.
- Drama comes from staging and background lighting, not from rendering on the characters.

**Production pipeline.** Overseas animation was split across several studios, including Tokyo Movie Shinsha, Spectrum, Dong Yang and AKOM, so quality varied by episode.

### 2.1 Translating Dark Deco to 1914–18 [P]

| BTAS device [U] | WWI equivalent for our films [P] |
|---|---|
| Black-paper backgrounds | Every plate starts at near-black. Add light with `screen`/`lighter` strokes only. |
| Red skies behind Deco towers | Bombardment and dusk skies: blood-orange to black gradients behind ruined churches, shattered trees, factory chimneys and wire. |
| Police blimps and searchlights | Zeppelins, observation balloons, searchlight cones, and star shells or flares drifting down. |
| Episode title cards | Painted chapter cards styled as 1910s posters and intertitles. Keep Deco geometry out of the lettering (rule 11). |
| Flat characters, black as shape | Near-black silhouettes. Identity comes from period silhouettes (helmets, greatcoats, puttees, rifles), plus a single-side rim. |
| Anachronistic timelessness | **Avoid for facts.** Art Deco postdates the war; the name derives from the 1925 Paris exposition [U]. Use Deco only as a stylisation of shape and light, never in period props, uniforms or text. |

---

## 3. Silent-era conventions to simulate (UNSOURCED DRAFT, except where marked [S])

No archive or restoration source could be opened. Only the frame-rate facts about WWI footage are backed by this session's snippets (see item 5). Before citing anything else here, verify it against:
- Kodak's period booklet on tinting and toning Eastman positive film.
- Barbara Flueckiger's *Timeline of Historical Film Colors*.
- A film-archive or restoration source such as the BFI, the George Eastman Museum or EYE Filmmuseum.

### 3.1 Tinting and toning [U]

- **Tinting** dyes the base or gelatine uniformly. Highlights and mid-tones take the colour; **blacks stay black**.
- **Toning** chemically converts or mordants the silver image. The **dark image takes the colour**; clear highlights stay white.
- **Tint plus tone** gives two-colour effects, such as a blue-toned sea under a pink- or amber-tinted sky at sunset.
- Other methods: stencil colour (e.g. Pathécolor), hand colouring and, later, pre-tinted release stocks. By the 1920s most features carried some tinting.

### 3.2 Colour conventions [U]

These were customary, not rules. Practice varied by studio, country and year.

| Scene meaning | Typical treatment | Our tint / tone [P] |
|---|---|---|
| Night exterior (often shot day-for-night) | Blue tint | tint `#6F8FB8`, tone `#0E1624` |
| Moonlight / cold dawn | Blue or blue-green | tint `#7FA3A8`, tone `#0C1718` |
| Interior lamplight, candlelight, evening interiors | Amber / yellow-orange tint | tint `#E0A95A`, tone `#2B1A0C` |
| Daylight exteriors | Straw / amber tint or sepia-brown tone | tint `#EFE2C4`, tone `#3A2615` |
| Fire, explosion, battle, danger, passion | Red / orange-red tint | tint `#D86A3A`, tone `#2A0D08` |
| Nature, sea, eerie or ghostly (for us: gas) | Green tint | tint `#9FB57A`, tone `#121A0F` |
| Dawn, sunset, romance (for us: memorial) | Rose / pink / orange | tint `#E7A7A0`, tone `#2A1418` |

### 3.3 Intertitles [U]

- **Types.** *Expository* titles set time, place and context. *Dialogue* titles carry quoted speech.
- **Design.**
  - White or cream lettering on black. Usually serif or hand-lettered, with thin rule borders and modest ornaments.
  - Studios often placed monograms or logos on cards as anti-piracy marks.
  - *Art titles* in the 1920s added illustrated backgrounds.
  - Titles carry one idea per card and are held long enough for slow readers.
- **For 1914–18 authenticity**, use Edwardian and late Art Nouveau lettering conventions, not 1920s–30s Deco display faces.

### 3.4 Iris shots, masks and in-camera transitions [U]

- **Iris in and iris out**: a circular mask opening on, or closing to, a subject. This is the signature transition of the 1910s–20s.
- **Masks**: vignettes, and binocular, keyhole or porthole shapes.
- **Fades** were made in the camera.
- Cross-cutting and title cards did most of the scene-change work. Modern wipes and whip-pans read as anachronistic.

### 3.5 Frame rates and cadence

- **[S]** WWI actuality footage was hand-cranked at irregular speeds, about 13–16 fps (often summarised as 12). *They Shall Not Grow Old* retimed it to 24 fps with interpolation because the raw speed looked jerky.
- **[U]** There was no standard speed in the silent era. Cameras were hand-cranked at roughly 16–18 fps in the 1910s, rising toward 20–24 fps by the late 1920s. Projection was often faster than shooting, hence the "sped-up" look. **24 fps** became standard with synchronised sound around 1927–29.

### 3.6 Film artifacts [U]

| Artifact | What it is and what causes it |
|---|---|
| **Grain** | Random silver-halide clumps that change every frame. Coarser in dense, dark areas of the negative and under dupe generations. |
| **Scratches ("rain")** | Vertical lines that persist across many frames, from abrasion in cameras, printers or projectors. An emulsion scratch on the *print* projects bright. One on the *negative* prints dark. Base scratches are soft and darker. |
| **Dust, hair, dirt** | One-frame specks. Dark if on the print, bright sparkle if on the negative. |
| **Flicker / density "breathing"** | Frame-to-frame brightness changes from uneven hand-cranked exposure, processing and printing. (The nickname "flicks" refers to early projection flicker.) |
| **Gate weave** | Small vertical and lateral frame-to-frame instability, from perforation and registration tolerances. The whole image drifts a pixel or two. |
| **Vignetting / hot spot** | Lens falloff plus uneven projector illumination: a brighter centre and darker corners. |
| **Orthochromatic rendering** | Early stocks were insensitive to red. Reds go dark, blues go light, and skies often blow out to blank white. Useful for "archival" interludes: render skies near-white and reds near-black. |
| **Splices and frame lines** | Occasional frame-line slips, splice bumps and density jumps at shot changes. |

### 3.7 Simulation recipe for canvas [P]

Parameters are for a 1920×1080 canvas. Scale them by `canvas.height / 1080`.

| Effect | Narrative (default) | "Archival" interlude | Notes |
|---|---|---|---|
| Film cadence | 24 fps; characters on 2s (12/s), solemn holds on 3s | 16–18 fps, ±1 fps jitter | Hold rendered frames on 60 Hz displays. Update weave, grain and flicker at film cadence only. |
| Grain | `overlay`, α 0.05–0.08 | α 0.10–0.14 | 4–8 pre-baked 256² luminance-noise tiles, random tile and offset per film frame. |
| Flicker | exposure ×(1 ± 0.02–0.03) | ×(1 ± 0.05) | Smoothed noise. No full-frame change faster than 3 flashes/s (WCAG 2.3.1). |
| Gate weave | ≤ 0.6 px x, ≤ 1.0 px y, ≤ 0.03° | ≤ 1.2 px x, ≤ 2 px y, ≤ 0.06° | Smoothed noise per film frame. Vertical weave larger than horizontal. |
| Scratches | 0–1 active | 0–3 active | Life 4–40 frames, x drift ≤ 0.5 px/frame, α 0.15–0.4, mostly bright with some dark. |
| Dust | 0–1 per frame | 0–4 per frame | 1-frame life, irregular 1–6 px blobs, mostly dark. |
| Vignette | edges −20% | edges −35%, centre +5% | Radial gradient in `multiply`, plus a soft hot spot. |
| Tint/tone | per scene (§3.2) | per scene, stronger | Tone = `screen` with a dark colour (colours the shadows); tint = `multiply` (colours the highlights). |
| Iris | 0.6–1.0 s, 2–4 px soft edge | same | Centre on the subject. Ease in-out. |

```js
// [P] Tint/tone pass. Run after the scene is drawn and before grain/scratches.
// tone: screen with a DARK colour -> blacks become the tone colour, whites stay white
// tint: multiply -> whites become the tint colour, blacks stay black
function tintTone(ctx, w, h, look) {
  ctx.save();
  ctx.globalCompositeOperation = 'screen';   ctx.fillStyle = look.tone; ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = look.tint; ctx.fillRect(0, 0, w, h);
  ctx.restore();
}
// Keep tone colours dark (value <= ~20%) so Dark Deco blacks survive.

// [P] Single-side rim light from a silhouette canvas.
// lightDir points from the figure toward the light (unit vector); px = rim width.
function rimLight(sil, lightDir, px, color) {
  const c = new OffscreenCanvas(sil.width, sil.height), g = c.getContext('2d');
  g.drawImage(sil, 0, 0);
  g.globalCompositeOperation = 'destination-out';          // subtract a copy shifted AWAY from the light
  g.drawImage(sil, -lightDir.x * px, -lightDir.y * px);    // leaves only the light-facing edge
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = color; g.fillRect(0, 0, c.width, c.height);
  return c;                                                 // composite over the figure with 'screen'
}
```

---

## 4. Design rules (15)

Basis tags point to §1–3. Rules that lean on the unsourced §2 and §3 are provisional until those sections are verified.

1. **Paint on black.**
   - Every background plate starts at near-black (`#0B0A0C`–`#15110E`), and light is only ever added.
   - Aim for ≥ 60% of frame area below 20% luminance. Reserve the top 25% of the value range for motivated light: rims, flares, fire, lamps, intertitle text.
   - *Basis:* BTAS black paper (§2 [U]); Lusitania darkness-by-line (#1 [U]).
2. **Characters are silhouettes first.**
   - Use flat near-black fills that read at thumbnail size.
   - Identity comes from period-accurate silhouettes. Helmets date a scene: Pickelhaube early in the war, then the French Adrian, the British Brodie and the German Stahlhelm from about 1915–16 [U: verify dates].
   - *Basis:* Valiant Hearts cut-outs (#2 [S]); BTAS (§2 [U]).
3. **One motivated key light per shot, one rim.**
   - The rim is 1–2 px at 1080p, drawn only on the edge facing the light (§3.7 code), in the key's colour.
   - For close-ups, add at most one hard-edged shadow shape: two-tone, with no gradients on characters.
   - *Basis:* 25 April graphic-novel look (#7 [S]); Battlefield 1 backlighting (#4 [U]).
4. **The sky is the light box.**
   - Dusk and bombardment skies are blood-orange to black gradients; night skies are cold steel-blue.
   - Architecture, trees, wire and figures sit on top as flat black cut-outs.
   - Zeppelins, observation balloons, searchlights and descending flares replace BTAS's blimps.
   - *Basis:* §2 [U] and §2.1 [P].
5. **Tint by meaning, per scene rather than per shot.**
   - Night is blue, lamplit interiors amber, fire and battle red, day sepia, gas and eerie scenes green, dawn and memorial rose.
   - Implement as tone (screen, colours the shadows) plus tint (multiply, colours the highlights). Keep tone colours dark.
   - *Basis:* §3.1–3.2 [U]; §3.7 [P].
6. **Monochrome by default; colour is an event.**
   - Chapters open in toned monochrome.
   - Colour, or a single accent (a flare, a poppy, fire), arrives at emotional peaks.
   - Use the black-and-white to colour reveal with frame-widening **once per film**.
   - *Basis:* They Shall Not Grow Old (#5 [S]/[U]).
7. **Painterly depth, breathing not boiling.**
   - Use 4–6 parallax planes. Far planes get broader strokes, lower contrast and haze colour; near planes get crisp silhouettes.
   - The "living painting" pass replaces ≤ 10% of strokes per film frame.
   - *Basis:* 11-11 (#3 [S]); Flight of the Stories (#6 [S]).
8. **Atmosphere is the set dressing.**
   - Fog, smoke, dust, rain, ash and gas, with at most 2–3 particle systems per shot.
   - Smoke glows at the edges when the key is behind it. Gas is a low, creeping yellow-green volume.
   - *Basis:* Battlefield 1 (#4 [S]/[U]).
9. **Animate on twos, hold on threes.**
   - Film cadence is 24 fps, with characters on 2s and solemn beats on 3s with long holds.
   - "Archival" interludes step at 16–18 fps with ±1 fps jitter.
   - Grain, weave and flicker update at film cadence, never at display rate.
   - *Basis:* WWI hand-cranked speeds (#5 [S]); §3.5 [U].
10. **The film layer is seasoning, not the meal.**
    - Grain is always present but subtle. Flicker stays within ±2–3% (±5% archival). Weave is ≤ 1 px (≤ 2 px archival). Scratches and dust are sparse. Vignette is always on.
    - Double the intensity only for archival interludes.
    - *Basis:* §3.6 [U]; §3.7 [P].
11. **Intertitles are period, not Deco.**
    - Black card with warm off-white serif or hand-lettered text, a thin double-rule border and modest ornaments (Edwardian / late Art Nouveau).
    - One idea per card, held for about 1.5 s + 0.3 s per word (minimum 3 s). Text contrast is ≥ 7:1 even under grain and flicker.
    - Deco geometry is reserved for chapter title cards (the BTAS homage) and site UI.
    - *Basis:* §3.3 [U]; §2.1.
12. **Transitions from the silent toolbox.**
    - Iris in/out centred on the subject, fades to black, and occasional masks (periscope, binocular, keyhole).
    - No modern wipes, whip-pans or lens flares.
    - *Basis:* §3.4 [U].
13. **Comic insets for detail, sparingly.**
    - At most one picture-in-picture panel per scene, for a hand, a letter or a face.
    - *Basis:* Valiant Hearts (#2 [S]).
14. **Testimony anchors the drama.**
    - Real letters, diaries and memoirs carry the narration.
    - Every quoted line, name and date is verified and attributed.
    - Memorial name-and-date cards are used only with checked records.
    - Reconstructions and colourised material are labelled as interpretation.
    - *Basis:* Flight of the Stories and 25 April (#6, #7 [S]); Valiant Hearts letters (#2 [S]); the colourisation critique (#5 [S]).
15. **Safety, accessibility, restraint.**
    - Honour `prefers-reduced-motion`: turn off flicker, weave and strobing flares.
    - Keep explosions and muzzle flashes under WCAG 2.3.1 (no more than 3 flashes per second).
    - Show death through absence and silhouette, not gore.
    - Emulate techniques; never copy characters, frames or logos from the referenced works.

---

## 5. To finish this study

**1. Unblock the environment**
- Raise the per-session web-search cap (`CLAUDE_CODE_MAX_WEB_SEARCHES_PER_SESSION`) or start a fresh session.
- In the cloud environment's **Network access** settings, choose a broader access level or allow at least these hosts: `en.wikipedia.org`, `archive.org`, `www.cartoonbrew.com`, `www.engadget.com`, `www.thesixthaxis.com`. Allowing them would also let the ledger grow from the pages' own reference lists.

**2. Run the remaining 26+ queries.** Each one should confirm title, year and maker and add at least one primary source:

| Area | Queries |
|---|---|
| Candidates 9–20 and alternates | Porco Rosso WWI flashback · Great Pumpkin Flying Ace backgrounds · War Game Dave Unwin Michael Foreman · Aurora's Sunrise technique · Sgt. Stubby animation studio · Trnka Švejk puppet film · Bosko the Doughboy 1931 · Lancelot Speed Bully Boy BFI · Harry Julius Cartoons of the Moment · Valiant Hearts Coming Home art · 1917 Deakins flare sequence · All Quiet 2022 James Friend grade · Simple Gifts 1977 Hulse segment · What Have We Learned, Charlie Brown Ypres |
| BTAS | Radomski black paper · "Dark Deco" origin · title cards · Fleischer Superman influence · Timm character design · overseas studios |
| Silent era | Kodak tinting and toning booklet · filmcolors.org tinting conventions · intertitle design / art titles · iris shot history · silent frame rates · gate weave · scratches and flicker in restoration · orthochromatic film |
| Discovery | Annecy WWI shorts (2014 and 2018 centenary) · BBC centenary animation · Australian Gallipoli animation · Belgian WWI animation |

**3. Rework the tags.** Convert every [U] above to [S] with a URL, or remove it. Then re-check the "provisional" design rules (2, 4, 5, 9–12) against the verified material.
