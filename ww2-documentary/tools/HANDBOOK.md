# HANDBOOK — how an episode is researched, written, entered in the ledger and checked

Working document (English). It condenses the client's brief into the rules every writer and every
checker follows. Where this handbook and the brief ever seem to differ, the brief wins.
Section 11 (decisions of the social-media analysis) and the series plan `02-series-plan.md` complete it.

## 1. The five requirements, in order of force

1. **Nothing in the films is untrue** — not a sentence, a quotation, a number, a caption, a map or a detail of a picture.
2. **Every video runs 60–90 seconds** (planned: 62–88 s).
3. **All videos together run no longer than one hour** (planned: 58:00 or less).
4. The script is written to fit the **decisions of the social-media analysis** (`01-social-media-analysis.md`, section 4).
5. There is **one English script and one Turkish script** of the same series: same episodes, scenes, timings.

When they pull against each other: truth, then the time limits, then the analysis, then taste.
The four kinds of judgement at work are the analyst's, the historian's, the fact-checker's and the
screenwriter-director's; **the fact-checker has the last word.**

## 2. What "verified" means

A claim may enter the script only if, during this work, a source that supports it was READ, and the wording
in the script says no more than the source does.

- **Read the source itself.** Memory is a lead, never a source. A search-result line is not a source. A summary
  of a page written by a model is not a source. Download the page (`tools/fetch.py`) and work from the saved text.
- **What a source can establish.** A primary document establishes what it is: that these words were said or
  written, by whom and when; that this order was given, this treaty signed. It does NOT establish that what it
  says about the world is true. A communiqué, a speech, a newspaper, a newsreel is evidence of what was CLAIMED.
  What actually happened rests on **at least two independent sources** from the accepted groups.
- **Accepted sources**, in order of weight:
  1. *Primary*: original documents, official records, parliamentary and conference transcripts, orders,
     directives, letters, telegrams, contemporary diaries, recordings, court records — reached through the
     archive that holds them or a scholarly edition. A transcription counts as the document when a university,
     library, archive or scholarly project publishes it and names the edition it was taken from; any other
     transcription must be matched against a second copy.
  2. *Scholarly literature*: books by recognised historians of the field, peer-reviewed journals, official war
     histories, edited reference works with named scholarly authors — where the passage itself was read
     (a publisher's or library's preview counts; a remembered book does not).
  3. *Institutional*: national archives, museums and memorial institutions (USHMM, Yad Vashem, US National
     Archives, Bundesarchiv, DHM/LeMO, Australian War Memorial, National Army Museum, …) and learned societies
     that publish signed, documented work. An institution's own channel counts as the institution.
- **Not accepted**: Wikipedia, Wikiquote and other user-edited encyclopedias, quotation sites, social media,
  forums, popular blogs and content sites, YouTube videos, AI-generated text. Present-day journalism is a lead.
  A government website counts as institutional only for its official history pages and the documents it
  publishes; its press-office pages and blogs are leads, like journalism (decided 2026-12-10).
  The rule is about ministries' and governments' press offices: a state historical institute, archive or museum
  (the IPN, the Bundesarchiv, a national archive) counts as institutional on any of its pages, its branches' articles
  included, whatever its domain (decided 2026-12-10, episode 5).
  A publication its own institution has retired is not accepted: the U.S. Office of the Historian's essays
  "Milestones in the History of U.S. Foreign Relations" (history.state.gov/milestones; the Office's notice: "has been
  retired", "no longer being maintained") count for no claim; Foreign Relations of the United States (FRUS, its
  documents edition) stays accepted (decided 2026-12-10, episode 38).
- **Independent** = different authors and institutions, and neither gives the other as its source for the fact.
- When good sources disagree: follow the scholarly consensus, give a figure as a RANGE and say whose estimate
  it is; where there is no consensus say it is disputed or leave it out. A judgement ("the turning point") is
  used only when historians broadly make it, and it is verified like any other claim.
- If a claim cannot be supported this way it does not go into the film. Cut it, or rebuild the scene around
  what the record supports. Never keep it by softening ("probably", "reportedly", "it is said"). Never give a
  reference that was not seen.
- Common knowledge no source would trouble to state (London is in England) needs no row. Anything about the past does.

### Everything is a claim
Narration (including adjectives and verbs: "the largest", "for the first time", "forced"); every quoted word and
who said it, when, where, to whom; every on-screen text; every map (borders, fronts, occupied territory on that
date); every picture direction (who is present, place, hour, season, weather, uniforms, insignia, flags,
vehicles, aircraft, ships, buildings, objects on a desk); every sound that asserts something (a named broadcast,
a siren, a crowd); what the editing implies (cause, co-presence, simultaneity); the packaging (hook, title,
cover text, caption, hashtags). Balance is part of truth: the Eastern Front, China and the Pacific, the
Holocaust and the home fronts get weight in proportion to their real part in the war.

## 3. Quoted words

- People speak only words they actually said or wrote. Quote **verbatim**; shorten only with "…" where the cut
  does not change the meaning. Never reword, merge two statements, or improve a phrase.
- Trace every quotation to the text, transcript or recording itself, or a scholarly edition, and COPY it from
  the saved text. `check_ledger.py` confirms that the original-language words are in the saved source.
- Label each: **direct quotation** (recording, transcript or text exists) · **recollection** (what the person
  said later about the moment — never staged as if spoken then) · **reported speech** (someone else's record:
  say whose) · **document** (order, directive, declaration, inscription).
- Every quotation carries a short on-screen reference: speaker · occasion · date.
- Words first spoken or written in another language: keep the original in the ledger, translate faithfully,
  mark the on-screen reference "translation" / "çeviri". Where an established scholarly translation exists use
  it and name it. For the Turkish script translate from the ORIGINAL language wherever it can be read.
- Real statements may be cut against each other only if each carries its own date and place on screen and no
  viewer could think the speakers were face to face. Recorded encounters (summit transcripts, exchanged
  letters, notes kept in the room) may be used as the dialogue they were; say who kept the record.
- Never: invented dialogue; meetings that did not happen; fictional or "representative" people; undocumented
  thoughts, feelings, expressions or gestures; misattributed or disputed quotations.
- The narrator is an unnamed, impartial documentary voice — not a character or witness — bound by the same rule.

## 4. Figures, dates, titles

- Dates and clock times exact, with the time zone in mind (Pearl Harbor: 7 December in Hawaii, 8 December in Japan).
- Disputed figures as ranges with their source. No false precision.
- Everyone carries the title and rank held ON THAT DATE. Nobody acts or speaks after their death.

## 5. Pictures, maps, sound

- Every scene is labelled by what its picture is: **ARCHIVE** (real footage/photographs of the period) ·
  **RECONSTRUCTION** (a documented moment re-created) · **ILLUSTRATIVE** (atmosphere that claims no particular
  moment or person, still accurate to place and period) · **MAP** · **DOCUMENT** · **TITLE** (text card only).
  A scene that mixes kinds names each (`ARCHIVE + MAP`) and each shot says which it is. The first three labels
  are shown on screen in small type. Propaganda footage and staged or retouched photographs are labelled as
  such on screen. A photograph whose catalogue names a propaganda unit as its maker (the Bundesarchiv's
  "PK-Aufnahme", or "PK" with a name) carries that maker on its label: "GERMAN PROPAGANDA COMPANY PHOTO" /
  "ALMAN PROPAGANDA BÖLÜĞÜ FOTOĞRAFI" (decided 2026-12-10, episode 22).
- A viewer must always be able to tell a re-created or generated image from a real one. Reconstructions are
  stylised and labelled; a generated image is never dressed up as period footage.
- In a reconstruction **every visible detail is a claim**. Show what the record gives (place, people present,
  the document, the hour). Where the record is silent (weather, furniture, the look on a face) FRAME THE SHOT
  SO THAT IT DOES NOT SHOW. Known period details must be right (the US flag of these years has 48 stars).
  A dated photograph or film in an institution's collection can support a picture detail by itself.
- A **map** shows only what a cited map from an accepted source shows for that date (one such map is enough;
  what it does not show stays off ours). Main source: West Point atlases, https://dhc.westpoint.edu/atlases/ .
- **Map fills** (plan §7.5; decided 2026-12-10). A fill is a claim. Allies blue, Axis dark grey, the Soviet Union
  rust, neutral countries beige, each only from the date a cited source supports. A neutral country that is
  invaded loses its beige on the day of the invasion and is drawn in the colour of the paper (no side; not Allied
  blue) until a cited plate marks it occupied (then hatched in the occupier's colour) or a cited source puts it
  on a side. Where nothing cited supports a fill for the date shown, the country stays in the colour of the paper.
- **Hatching, contradicted fills, lines and dates on maps** (plan §7.5; decided 2026-12-10, episodes 5 and 6).
  Land a power annexed or occupied from March 1938 on (Austria, the Sudetenland, Bohemia–Moravia, Memel; later
  its conquests) is hatched in that power's colour; Germany within its 1937 frontiers, the Rhineland included,
  is solid. Where the plate for the date draws such land inside Germany without a frontier, its edge comes from
  another cited plate and it is hatched all the same. A country attacked while it is on a side keeps that side's
  colour on the day of the attack (Poland is Allied blue on 1 September 1939, its side resting on a cited source).
  A fill that the cited plate for the date shown contradicts (a country filled whole while the plate shows it
  partly overrun) drops to the colour of the paper. Frontiers, fortified lines and fronts of a country in the
  colour of the paper are drawn in charcoal. A map that draws only coasts, names and dots may carry the date the
  narration gives; anything dated on it (a front, a frontier, a fill, an arrow) carries the cited plate's date.
- **Map lettering** (plan §7.5; decided 2026-12-10). Names written on a map at their place (countries, regions,
  cities, seas, rivers, units, and a date written along a line) are lower case in both languages (“poland”,
  “english channel”, “13 may”; Turkish lower case: I → ı, İ → i, so “polonya”, “manş denizi”). Text lines set on a
  map (a name joined to a date or an event, such as “MEMEL · MARCH 1939”), the date stamp and the
  “MAP · SOURCE: …” label are capitals, like the other labels and lines on screen. The opening headline,
  quotations and the subtitles are not: they are in sentence case (Decision 7; corrected 2026-12-10 after
  episode 5's re-check).
- **ARCHIVE scenes**: find the real item where possible and give the holding institution and its catalogue
  reference; describe an item ONLY as its catalogue entry describes it (we cannot watch film). Where no item is
  found write `search for:` — what the picture must show to be usable — and name the MAP or DOCUMENT shot that
  replaces it if nothing is found. Add `check the licence` to every archive item. Never use an image known to
  be staged or manipulated as if it showed the genuine moment.
- **Date stamp and picture date** (decided 2026-12-10). A date stamp under a sentence reads as the date of what
  the sentence tells. Where the stamp gives the date of the picture instead, and that differs from the date of the
  event told (a photograph taken the next day, a film released weeks later), the stamp says so: "PHOTOGRAPHED:
  9 NOVEMBER 1939" / "FOTOĞRAF: 9 KASIM 1939", "FILMED: …" / "ÇEKİM: …", "RELEASED: …" / "GÖSTERİM: …" (a film; a photograph's release: "YAYIM: …"); the event
  keeps its own dated line.
- **Document frames** (decided 2026-12-10, episode 11). A DOCUMENT scene keeps its main subject (the one
  highlighted line) inside the safe box (Decision 8). Where a full-frame crop of the page cannot do that without
  bringing into frame lines the scene must keep out (a perpetrator's sentence under Decision 15, say), the page
  is shown as a band cut straight across it and laid on the series' light grey paper inside the safe box. The cut
  is plain (no mask, blur, shadow or border); nothing beyond the cut is ever in frame, camera moves included; the
  VISUAL says where the cut runs ("top of page 1, cut above the first paragraph").
- **Sound**: one narrator reads everything, including the documented words of the characters, and says each
  time whose words they are. No actors, no imitation of voices or accents, no cloned voices. Archive film with
  speech is used without its speech track and without lip-sync; only effects and ambience come from archive.
  Only licensed or royalty-free music; never Nazi marches or songs.

## 6. Respect and safety

- Generated or drawn images never show the swastika, SS runes or the Nazi eagle: compose so that flags,
  armbands and insignia fall outside the frame, are turned away, or are lost in shadow or soft focus. Never put
  a blank flag or an invented emblem in their place (that would be a false detail). Archive footage containing
  these symbols is not lingered on or framed in close-up.
- No blood, no bodies, no images of atrocity. The Holocaust is told seriously and in full with spare,
  respectful pictures: empty tracks, names, documents, the testimony of survivors.
- The atomic bombings are never a triumphant mushroom cloud: silence, light, human consequences.
- Nothing that explains how a weapon is built or used. Naming a weapon and its documented effect is history.
- Real people are re-created in a stylised way, never as photorealistic deepfakes; such scenes carry the
  RECONSTRUCTION label and the platform's AI label is switched on wherever its rules call for it.
- Dictators and war criminals are never glorified: no heroic slow motion, no epic music, no "edit" aesthetics.
  Hateful and propagandistic words are kept short and never left to stand alone: their real consequences are
  shown in the same scene or the next. Propaganda is always set beside the facts. No leader or nation is caricatured.
- Tone: grave, humane, exact; neither glorifying nor sensational; still quick, and it makes the viewer want the next part.

## 7. Time

- Each episode 62–88 s on paper; scene timings continuous from 0:00; the two languages identical in scene
  numbers, timings and labels.
- Planning pace: **English 140 words a minute, Turkish 115** (see `tools/config.json`). At that pace narration
  fills no more than 85% of the episode, and each scene's narration (plus its marked pauses) fits the scene.
- Numbers and dates are counted as spoken (the VOICE-OVER ONLY block writes them out). A year costs 2–3 words
  in English and 4–5 in Turkish: put years on screen and speak them sparingly.
- Compression must stay honest: the viewer always knows which month they are in; events are never reordered,
  and separate events never made to look like one. Only the OPENING may begin on a later moment of the
  episode's own period, with the date on screen, before going back to the order of events.
- On-screen lines are read at the narration's pace (decided 2026-12-10, episode 19): a headline, a figure line or a
  quotation stays on screen at least as long as its words take at 140 (English) / 115 (Turkish) words a minute,
  each number counting as one word. In a scene without narration, count every line except the date stamp, labels
  and small source credits. These are the lines that carry a figure, a name or a quotation, which Decisions 18
  and 19 require; a line too brief to read is not told. Cut words before adding seconds.
- Lines are read in turn (decided 2026-12-10, episode 22): the lines of a scene need their summed time inside it,
  whether they appear together or one after another; a line that appears late gets its time from its appearance.
  Only a line carried across a cut, as the VISUAL says, may be read partly in the next or the previous scene.
  Name captions count: they carry a name. A label identifies the picture (holder, place, date, what it shows) and is not counted; facts about a person beyond that (age, workplace, distance) make a name line, which is counted (decided 2026-12-10, episode 44). A quotation the narrator reads aloud at the same moment is read along
  with the voice and is not counted again. `check_reading.py` lists the scenes whose lines together need more
  than the scene as BY HAND; the writer answers each in the report (words cut, seconds added, or a line carried
  across a cut).
- Check by calculation: `python3 -I tools/check_lengths.py --only epNN` (full run without `--only`).

## 8. Language

- **English**: clear, vivid, short sentences; a term is explained the first time it appears. Dates
  "22 June 1941"; numbers 127,000 · 18% · 1.5; times 8.15 a.m.; "Türkiye"; Kyiv, Kharkiv, Odesa, Lviv, but the
  names of the time where the war made them known (Stalingrad, Leningrad, Königsberg, Danzig).
- **Turkish**: fluent, natural, contemporary Turkish that never reads like a translation; same facts, scenes,
  timings; tighten sentences without losing a fact. Month names capitalised only in a specific date
  (22 Haziran 1941'de, Mart 1943'te, but "haziran başında"); numbers 127.000 · %18 · 1,5; times 08.15.
  Established Turkish place names (Varşova, Moskova, Kiev, Budapeşte, Atina, Londra, Normandiya, Münih,
  Hiroşima, Nagazaki, Mançurya, Birmanya).
- **Both**: typographic quotation marks “ ” and apostrophes ’; Japanese names in Western order (Hideki Tojo).
- **Production directions** (scene heading, VISUAL, MUSIC/SFX, TRANSITION) are in English in BOTH scripts and
  are repeated in full in the Turkish file. Everything the audience hears or reads in the Turkish script is in
  Turkish (headers, narration, on-screen text, voice-over block, publishing lines) apart from proper names and
  established terms (D-Day, Lend-Lease, Luftwaffe).
- **Turkish terms**: Allies/Axis → Müttefikler/Mihver · Red Army → Kızıl Ordu · offensive → taarruz ·
  operation → harekât · siege → kuşatma · armistice → mütareke · unconditional surrender → kayıtsız şartsız
  teslim · the Holocaust → Holokost · ghetto → getto · Lend-Lease → Ödünç Verme ve Kiralama (Lend-Lease) ·
  the Big Three → Üç Büyükler · the Straits → Boğazlar · National Chief → Millî Şef · D-Day → D Günü (D-Day) ·
  battleship → zırhlı (zırhlı savaş gemisi where it could be taken for an armoured vehicle) · destroyer →
  muhrip · torpedo → torpil.
- **Turkish on-screen labels**: ARCHIVE → ARŞİV · RECONSTRUCTION → CANLANDIRMA · ILLUSTRATIVE → TEMSİLÎ ·
  MAP → HARİTA · DOCUMENT → BELGE · ORIGINAL WORDS → ÖZGÜN SÖZLER · PROPAGANDA FOOTAGE → PROPAGANDA ÇEKİMİ · GERMAN PROPAGANDA COMPANY PHOTO → ALMAN PROPAGANDA BÖLÜĞÜ FOTOĞRAFI ·
  STAGED AT THE TIME → DÖNEMİNDE SAHNELENMİŞ · RETOUCHED → RÖTUŞLU · direct quotation → doğrudan alıntı ·
  recollection → hatıra · reported speech → aktarılan söz · document → belge · translation → çeviri.

## 9. The ledger (`verification/epNN.md`, and `verification/series.md` for recurring facts)

One numbered row per claim in the finished episode (`### 7.12` = episode 7, row 12; series rows `### S.4`).

    ### 7.12
    - claim: <the claim as it is worded in the English script>
    - scenes: header | 3, 4 | publishing
    - kind: fact | quotation | figure | title/date | picture detail | map | judgement
    - source: <slug> | <institution or author, title> | <url>
    - passage: "<copied from _sources/<slug>/text.txt, in the source's own language>"
    - source: <second slug> | … | <url>
    - passage: "<copied>"
    - support: document itself | two independent sources | dated photograph or film in an institution's collection | cited map | series ledger S.n
    - status: verified | corrected | cut | open
    - note: <limits of the support; why the wording says no more than the sources>

Quotation rows add, directly under the source the words come from:

    - quote-original: "<the words in their original language, exactly as used (… allowed)>"
    - quote-lang: en | de | ru | fr | ja | it | tr | pl | …
    - quote-en: "<the English words spoken in the script>"
    - quote-tr: "<the Turkish words spoken in the script>"
    - label: direct quotation | recollection | reported speech | document

Rules:
- A `passage:` belongs to the `source:` directly above it and must be word for word in that source's saved text
  (line breaks, spacing and quotation-mark style aside). Copy and paste; never retype.
- `two independent sources` needs two sources on different sites, by different authors/institutions.
- A finished script contains only claims whose rows are `verified` or `corrected`. A corrected claim is a new
  claim: it goes back through the second check before the row is closed.
- Record only checks actually made. If a page would not open the row says so; it does not say "verified".
- Every scene ends with `LEDGER:` and the numbers of the rows that support it; so do the header and the
  publishing lines. Each episode ledger opens with the list **Removed (could not be verified)**.
- Check: `python3 -I tools/check_ledger.py epNN`.

## 10. The second check (independent reader)

Each batch of finished episodes goes, with its ledgers and none of the writer's reasoning, to a reader who did
not write it and who (1) tries to refute each row by getting the source text itself and comparing it with the
wording in the script — a check that does not quote the passage it found is not a check; (2) reads the script
cold, in both languages, for anything that asserts something and has no row; (3) compares each episode with
the numbered decisions of the analysis and names every departure. Every finding is resolved by correcting the
script or cutting the claim.

## 11. Decisions of the social-media analysis

Working summary in English of `01-social-media-analysis.md` §4 (the Turkish text there governs; codes point to its Appendix B). Every episode and every second check is held against this list.

**A. Structure**
1. 45 episodes (4 background + 41 war); each planned ~70–80 s (lower half of 62–88), total ≤ 58:00; one main event or decision per episode; busy months get their own episode (split if needed), quiet months grouped.
2. Opening: first frame is moving (archive film, map animation or a moving-camera reconstruction) + one-line on-screen headline (concrete fact or the period's real question) + date stamp; narration starts within 0.5 s; no jargon in the first sentence; no logo, titles, greeting, "Part N", "previously". Scene 1 ≤ 4 s. Only the opening may start on a later moment of its own stretch, date on screen.
3. Standalone: who/when/where within the first 10 s; nothing assumed from earlier episodes; month strip shows position; never "to be continued".
4. The promise of title, cover and first line is paid within the first half; the dramatic question is answered by the end; the strongest moment is not saved for the end.
5. Ending: last 3–5 s = a true forward-pointing fact (date of the next turning point or the documented result of the decision); end card ≤ 1 s; no "follow/like" call; series' first and last images answer each other.
6. Pace 140 wpm EN / 115 wpm TR; narration ≤ 85% of the episode; the rest (music, sound, silence) is written into the script.

**B. Picture and screen**
7. Full narration burned in as large (not capitalised) subtitles, word for word, names spelled right; document/map frames never mostly lettering (one highlighted line); upload the caption file on YouTube; switch off platform auto-captions where they would double ours.
8. Safe box on 1080×1920: all text (subtitles, headline, date stamp, labels, month strip, source credit) inside x 120–888, y 288–1248 px; main subject too.
9. Archive: no colourisation, AI upscaling/sharpening or animated photographs; vertical crop only if meaning unchanged; no blurred bars, frames or borders (slow pan instead); place + date in small type on every archive shot, plus ARCHIVE label; never cut, reorder or re-time real people's footage to suggest an act they did not do (technical frame-rate correction only).
10. Reconstructions: stylised (pencil, ink, engraving texture), not photoreal; small burned-in RECONSTRUCTION/CANLANDIRMA label on every such scene; ≤ one third of an episode's running time; no identifiable private people; no fake period look (grain, scratches, sepia).
11. Real people in reconstructions: no face close-ups, speech, lip movement or voice; hands, figures from behind/afar, objects (desk, pen, telegram, map); dictators never in heroic composition (low angle, back-lit silhouette, slow motion).
12. Platform AI disclosure switched on on all three platforms for any episode with generated images; provenance metadata (C2PA) never stripped; caption names exactly which scenes are AI-made ("Scenes 3 and 6: AI-generated reconstruction drawings. Archive film and documents are real.").
13. No generated images at all in Holocaust or other mass-atrocity scenes: ARCHIVE, DOCUMENT, MAP, TITLE only; first-person only through documented words (diary, testimony, letter), labelled and sourced; no "POV", no "if you were…", no voice speaking for the victims.

**C. Words, symbols, violence, Holocaust**
14. Nazi symbols never in generated images (kept out of frame; no blank or invented emblems); archive shots with the symbol centred are not chosen; if unavoidable: short, and the narration in the same shot says what it is and what it led to; framing line in the caption.
15. Perpetrators' words (Hitler, Goebbels…): short; on screen who/where/when; immediately followed by the documented consequence; never the last line, the title or the cover; no archive speech audio; never AI-translated or cloned voices. Scope (decided 2026-12-10): the perpetrators' own words, verbatim or translated, spoken or shown — the highlighted line of an order and an on-screen rendering of its sentence count as their words. A narrator's report, in the narrator's own neutral words, of what happened or of what an order set (a deadline, a date) is a claim about the record, not their words. Order of events comes first (the client's brief): where the consequence lies beyond scenes that must come between, the words are followed in their own scene by the documented consequence that falls within that scene's time (the order approved, signed or issued), and the later consequence is told in its own scene, in order; no line tells a later event ahead of its scene (decided 2026-12-10, episode 7). Where the later consequence falls after the episode's last scene, the next episode whose months contain it tells it in its own scene, in order; a caption alone is not enough (decided 2026-12-10, episodes 18–19). Whose words (decided 2026-12-10, episodes 13–14): perpetrators' words are words that order, plan, justify or announce a crime or an act of aggression, whoever speaks them (Soviet leaders included: the Katyn decision, the invasion of Poland or of Finland). The words of the leader or minister of a state under attack about its defence (Molotov on 22 June 1941, Stalin on 3 July 1941) are not perpetrators' words and need no consequence after them; they are still a dictator's or his minister's words (Decision 16): short, verbatim, labelled with who, when and the occasion (the place only where a read source gives it), no archive speech audio, never the last line, the title or the cover, never over a heroic picture.
16. No glorifying aesthetics: no dictator slideshows, trending or "dark" sounds, reverb beats, neon/"fashwave" palettes, slow-motion hero shots; no dictator portrait on a cover.
17. Violence: never bodies, wounded bodies, burning people, executions, torture, moment of death — archive included; no burning or exploding vehicles; distant smoke and damaged buildings allowed; war told with maps, documents, moving units/ships/aircraft, ruins, before/after.
18. Holocaust told fully: defined from zero where it first appears (who did what to whom, where, how many); exact sourced numbers, ranges with whose estimate; named people, documents, maps; no shock survey figures; accept possible age restriction / reduced reach.
19. Source credit on screen in small type for each episode's key figure and every quotation ("Source: USHMM", "Hansard, 4 June 1940"); when a historian's assessment is used, the historian is named in the narration.

**D. Sound**
20. One human narrator per language; no synthetic voice, voice clone or AI dubbing.
21. One original theme changing colour per act; written licence (three platforms, commercial, perpetual) that also bars third-party registration in Content ID/Rights Manager; no platform libraries or trending sounds; music low and sparse under narration; never Nazi marches or period propaganda music; music, narration and effects delivered as separate stems.

**E. Packaging**
22. Recurring devices: 73-cell month strip (Sep 1939–Sep 1945, the episode's months lit; a year strip in background episodes), same date stamp, map style and cover layout throughout. A scene whose date stamp falls outside the episode's months outlines that month's cell, the episode's own months staying lit (decided 2026-12-10). A stamp that gives a span of years, not a month, outlines no cell. A stamp whose span runs past the strip's last cell (September 1945) outlines no cell either (decided 2026-12-10, episode 44).
23. Title: the event itself, key word first, plain, ≲ 60 characters; no capitals, exclamation, "shock", withheld curiosity or "what if"; no episode number; digits only where needed for meaning.
24. Caption order: (1) what, when, where with search words; (2) framing line (neutral, documentary intent clear); (3) reconstruction note (decision 12); (4) "Sources:" line; (5) three hashtags. Caption length (decided 2026-12-10, episode 16): at most 2,200 characters with the hashtag line included (Instagram: Meta's developer reference for the caption field, "Maximum 2200 characters, 30 hashtags, and 20 @ tags"); aim at 2,100 or less, to leave room for a correction. Shorten the retelling of the narration first; never drop the framing line, the note on pictures or a source (a source may be named more briefly: author or institution and short title).
25. Cover: date + 2–4-word headline; 9:16 with text inside the central 1:1.55 crop and away from edges; same layout throughout; no dictator portrait. The date is a day or a month range within the episode's months (no seasons), and the cover frame comes from a scene inside those months (decided 2026-12-10).

**F. Publishing** (user's domain; recorded for the publishing lines)
26. Separate EN and TR accounts; TR priority Instagram → YouTube → TikTok; EN priority YouTube → Instagram → TikTok.
27. Upload settings: YouTube private first, publish only if Checks show no copyright match; Shorts series tool; remix off; auto-dubbing off/manual review. Instagram AI label, Link a reel, cover. TikTok AI label, caption language, Content Check Lite + sound pre-check, playlist if available.
28. Comments: keyword filters in both languages; Holocaust episodes held for approval at first; pinned comment with sources; replies within 7 days; calm sourced answers to wrong "corrections".
29. Corrections: caption fix + dated pinned "Correction:"; picture/narration error → immediate pinned correction, corrected re-upload, old one removed, note in the next caption; corrections log.
30. Fixed day and time, EN and TR together; suggestion three episodes a week (~15 weeks).

**G. Türkiye**
31. Türkiye's war years told in place in the chronology, the same in both languages (alliance with Britain and France, treaty of friendship with Germany (18 June 1941: the title of its German official text; the Turkish text, of equal value, calls it only "Muahede" and speaks of "samimî dostluk"; not "non-aggression treaty"; corrected 2026-12-10, episode 13), Struma, Varlık Vergisi, Adana and Cairo talks, end of chrome sales, break with Germany, declaration of war on Germany and Japan); every date verified in its own ledger; TR "savaş dışı", EN "non-belligerent" / "stayed out of the fighting"; no myths (MacArthur "prophecy", unverified Atatürk/İnönü sayings, "Türkiye rescued the Jews" as a generalisation); Atatürk only in documented words.

## 12. Errors of the kind the client means (a sample, not a checklist — and each needs checking itself)

Lenin died on 21 January 1924 (pre-war background only) · on 22 June 1941 Molotov announced the invasion;
Stalin first spoke on 3 July · no reliable source for Stalin's "one death is a tragedy…" · Yamamoto's "sleeping
giant" is from the 1970 film · many "Churchill quotations" are invented: check Hansard · exact wordings:
"peace for our time", "a date which will live in infamy", "blood, toil, tears and sweat" · Rauschning's
*Hitler Speaks* unreliable; *Table Talk* disputed · 1 September 1939: Hitler said "since 5.45", the attack began
about 4.45, the "Polish attacks" were staged (Gleiwitz) — propaganda is always set beside the facts · no Polish
cavalry charge against tanks with lances (Krojanty legend) · Dunkirk: about 240,000 of roughly 338,000 left from
the harbour and mole · "We shall fight on the beaches" (4 June 1940) was not recorded or broadcast then; the
recording is from 1949 · Hitler's "jig" after the fall of France was made in the editing room · Khaldei's
Reichstag photograph was staged on 2 May 1945 and retouched · Rosenthal's Iwo Jima photograph shows the second
flag; identities corrected in 2016 and 2019 · the word "surrender" does not appear in Hirohito's broadcast ·
the Atatürk–MacArthur "prophecy" is not confirmed by documents · 1 September 1939 to 2 September 1945 touched
73 calendar months but lasted six years and a day.
