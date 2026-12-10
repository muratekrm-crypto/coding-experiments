# EPISODE WORKFLOW — research, write, ledger, check (one episode)

Working document (English). Read it with `tools/HANDBOOK.md` (the rules; read it FULLY first) and the series
plan `02-series-plan.md` (Turkish: the episode map in §4, picture identity §7, sound §8, recurring images and
endings §10.2–10.3). The plan is a plan: every fact in it is unverified until you verify it. Where the plan and
the record disagree, the record wins — change the episode and say so in your report.

Today is 10 December 2026. Work in `/home/user/coding-experiments/ww2-documentary`. Always run Python with `-I`.

**Changes to this method** (newest first; if you started before a change, re-check what it names):
- 2026-12-10, stage 5: every ARCHIVE or DOCUMENT scene says "check the licence" in its VISUAL line (the brief);
  17 scenes in 14 episodes that lacked the words now have them, and a scene that shows again an item of an earlier
  scene names that scene ("Check the licence (the item of scene 1).").
- 2026-12-10, stage 5 (episode 44): a date stamp whose span runs past the month strip's last cell (September 1945)
  outlines no cell (Decision 22); a label identifies the picture and is not counted, while facts about a person beyond
  that (age, workplace, distance) make a name line, which is counted (HANDBOOK §7).
- 2026-12-10, stage 5: the caption's framing line names the episode, not the series: "A documentary series on the
  Second World War; this episode is told with …" / "İkinci Dünya Savaşı üzerine bir belgesel dizi; bu bölüm …
  anlatılıyor." (§6c.12); every closed episode brought to it.
- 2026-12-10, stage 5: Turkish apostrophes made consistent across the series (§6b.11): none before a suffix on the
  name of an institution, body or committee (TDK); place names and military formations keep it.
- 2026-12-10, batch D (episode 38): `tools/check_reading.py` reads an on-screen item from its “ to the ” that
  matches it, so a quotation nested inside an item (“‘…by the term “Associated Nations” was meant…’”) is counted
  whole; write nested quotations with the usual marks.
- 2026-12-10, batch D (episode 38): the Office of the Historian's "Milestones" essays are retired and count for no
  claim (HANDBOOK §2); FRUS stays accepted. Episodes that cited them are being given other sources at stage 5.
- 2026-12-10, batch D (episode 31): `tools/check_reading.py` now counts a headline carried across a cut as the rule
  of episode 19 says: write in the scene's TRANSITION "the headline stays on over the cut and fades out at M:SS" and
  list the same line in the next scene's ON-SCREEN TEXT; the line then has the time from its scene's start to the fade.
- 2026-12-10, batch B (episode 20): status after the second check (§9.3): `corrected` for a claim that now says
  something new or different and for every new row; a row only shortened, renumbered or given one more source keeps
  `verified`, with a note saying what changed. §6c lists the lessons of batch B's second checks: read it before you
  write.
- 2026-12-10, batch B (episode 22): lines are read in turn (HANDBOOK §7): the counted lines of a scene need their
  summed time inside it, whatever their order; only a line carried across a cut (say so in the VISUAL) may be read
  partly in another scene. Name captions count; a quotation the narrator reads aloud at the same moment does not
  count again. `tools/check_reading.py` now also prints BY HAND for each narrated scene whose lines together need
  more than the scene: answer each in your report (words cut, seconds added, or a line carried across a cut). A second date item ("OCTOBER 1942") counts as a stamp; "SOURCES:" / "KAYNAKLAR:", "DIRECT
  QUOTATION" and "DOĞRUDAN ALINTI" are credits or labels.
- 2026-12-10, batch B (episode 19): reading time (HANDBOOK §7). A headline, figure line or quotation on screen stays
  at least its words ÷ the narration pace (EN 140, TR 115 words a minute; a number is one word). A silent scene
  counts all its lines except stamp, labels and small credits. Cut words before adding seconds.
  `tools/check_reading.py --only NN` flags every line that cannot be read within its whole scene (a necessary
  condition: a line that appears late can still fail). A headline that stays on into the next scene: say so in the
  VISUAL and count its time across both.
- 2026-12-10, batch B (episodes 18–19): Decision 15. Where the documented consequence of perpetrators' words falls
  after the episode's last scene, the next episode whose months contain it tells it in its own scene, in order. A
  caption alone is not enough.
- 2026-12-10, batch B (episode 16): caption length (HANDBOOK Decision 24): at most 2,200 characters with the hashtag
  line (Instagram's limit), aim at 2,100; shorten the retelling of the narration first; never drop the framing line,
  the note on pictures or a source. Count with Python on the CAPTION/AÇIKLAMA line plus the HASHTAGS/HASHTAG line.
- 2026-12-10, batch B (episode 22): a photograph whose catalogue names a propaganda unit as its maker (Bundesarchiv
  "PK-Aufnahme", "PK" with a name) is labelled "GERMAN PROPAGANDA COMPANY PHOTO" / "ALMAN PROPAGANDA BÖLÜĞÜ
  FOTOĞRAFI" (HANDBOOK §5). A photograph's release date in Turkish is "YAYIM: …" ("GÖSTERİM: …" is for a film).
- 2026-12-10, batch B (episodes 13–14): whose words fall under Decision 15 (HANDBOOK §11): words that order, plan,
  justify or announce a crime or aggression, whoever speaks them. A leader of a state under attack speaking of its
  defence (Molotov 22 June 1941, Stalin 3 July 1941) is not a perpetrator there: no consequence needed, but short,
  verbatim, labelled (who, when, occasion), no archive audio, never the last line, title or cover (Decision 16).
- 2026-12-10, batch B (episode 13): Decision 31 (HANDBOOK §11, analysis): the treaty of 18 June 1941 is
  named "treaty of friendship" / "dostluk antlaşması", as in the plan (the title of its German official text; the
  Turkish text calls it only "Muahede"); not "non-aggression treaty". Quote a treaty's Turkish words from its Turkish
  original (Resmî Gazete), not translated back from another language (episode 13, F1).
- 2026-12-10, batch A (episode 7): Decision 15 and the order of events (HANDBOOK §11): where a perpetrator's words
  are quoted and their consequence lies beyond scenes that must come between, follow the words in their own scene
  with the consequence that falls within that scene's time (the order approved, signed, issued); tell the later
  consequence in its own scene. No line may tell a later event ahead of its scene, not even to meet Decision 15.
- 2026-12-10, batch A (episode 11): document frames (HANDBOOK §5, plan §7.2): the one highlighted line stays in
  the safe box; where a full-frame crop of the page would bring into frame lines the scene must keep out
  (Decision 15), show the page as a band cut straight across it, on the series' paper, inside the safe box.
- 2026-12-10, batch A (episode 5): map lettering corrected: the opening headline, quotations and subtitles are
  in sentence case, as in every episode so far; capitals are for the date stamp, labels and text lines on maps.
- 2026-12-10, closing batch A: §6b lists the lessons of batch A's second checks: read it before you write.
- 2026-12-10, batch A: sources (HANDBOOK §2): a government website counts only for its official history pages and
  the documents it publishes; press-office pages and blogs are leads.
- 2026-12-10, batch A: Decision 15's scope (HANDBOOK §11): perpetrators' words are their own words, verbatim or
  translated, spoken or shown (the highlighted line of an order, an on-screen rendering of its sentence). A
  narrator's report in neutral words of what an order set is a claim about the record and may stand at an ending.
- 2026-12-10, batch A: date stamps (HANDBOOK §5): where the stamp gives a picture's date that differs from the
  date of the event told, it says what it dates ("PHOTOGRAPHED: …" / "FOTOĞRAF: …", "FILMED: …" / "ÇEKİM: …",
  "RELEASED: …" / "GÖSTERİM: …"); the event keeps its own dated line. Covers give a day or a month range within the
  episode's months (no seasons), on a frame from a scene inside those months.
- 2026-12-10, batch A: month strip (Decision 22): a scene whose date stamp falls outside the episode's months
  outlines that month's cell; the episode's own months stay lit.
- 2026-12-10, batch A: map fills (HANDBOOK §5, plan §7.5): a neutral country that is invaded is drawn in the
  colour of the paper from the day of the invasion — not beige, not Allied blue — until a cited plate marks it
  occupied (hatched in the occupier's colour) or a cited source puts it on a side.
- 2026-12-10, batch A: hatching, contradicted fills, lines and dates on maps (HANDBOOK §5, plan §7.5): land
  annexed or occupied from March 1938 on is hatched (Germany within its 1937 frontiers, the Rhineland included,
  is solid); a country attacked while on a side keeps its colour on the day of the attack; a fill the plate
  for the date contradicts drops to the colour of the paper; lines of a country in paper colour are charcoal;
  a map of coasts, names and dots only may carry the narration's date, anything dated carries the plate's.
- 2026-12-10, batch A: map lettering (HANDBOOK §5, plan §7.5): names written on a map at their place are lower
  case in both languages; text lines set on a map (a name joined to a date or an event), the date stamp and
  the “MAP · SOURCE” label are capitals (the opening headline is not: see the correction above).
- 2026-12-10, batch A: `check_ledger.py` now tells state institutions apart under gouv.fr, go.jp, gob.*,
  govt.nz and gc.ca (e.g. the Archives nationales and the Ministère des Armées are two sites), and counts each
  item on archive.org and each DergiPark article as its own site (two books read on archive.org can be two
  sources; whether they are independent is still judged); `find_passage.py`
  is quick only with `--in <prefix>`: give the slug prefix of the sources you mean.
- 2026-12-10, batch A: `tr_skeleton.py --sync-directions epNN` copies every production direction from the
  English file into the Turkish one, keeping the Turkish narration and on-screen lines: edit directions in the
  English file only, then run it.
- 2026-12-10, batch A: a highlighted line in an image smaller than 1000 px is read on the largest copy the
  holding institution serves, with its size stated, and listed as a scan to order (§5).
- 2026-12-10, batch A: `tr_skeleton.py --fix-counts epNN` writes the NARRATION/ANLATIM line and the
  voice-over footer of both files; `check_lengths.py` now fails when either line is out of date.
- 2026-12-09, closing the pilot: after the second check comes a re-check (`tools/RECHECK.md`) of what the
  writer changed: a row is `corrected` only once its new wording has been through it (§9).
- 2026-12-09, after the pilot's second check: §6a lessons (the cut is a claim; titles on the date shown;
  quotation labels; judgements; mass death; maps; pictures; decisions checked by the clock).
- 2026-12-09, after the pilot: PDFs saved as reading-order text + layout text + one file per page (§2);
  `tools/find_passage.py` finds the exact span the check accepts, and sources already saved by other episodes
  are reused (§2); `tools/tr_skeleton.py` makes the Turkish file from the English one, `--counts` prints the
  narration line (§4); the length check compares the directions EN/TR word for word and fails on «TR: (§7);
  `viewed:` lines for what an image shows, in picture-detail and map rows, read on a copy ≥ 1000 px (§5);
  "Where the sources disagree" block in the ledger (§5); one spelling per name from `tools/NAMES.md`, Turkish
  capitals with i → İ for every word (§4).

## 1. What you produce

| File | Content |
|---|---|
| `episodes/epNN.en.md` | English script of the episode (format §4) |
| `episodes/epNN.tr.md` | Turkish script: same scenes, timings, labels, ledger numbers; production directions repeated in English, everything the audience hears or reads in Turkish (format §4) |
| `verification/epNN.md` | Ledger (format §5): one row per claim in the finished episode; the list **Removed (could not be verified)** at the top |
| `_work/research/epNN-notes.md` | Your working notes (not committed): sources tried, closed doors, open questions |

## 2. Research

- Every claim — narration, on-screen text, picture detail, map, sound that asserts something, hook, ending,
  title, cover, caption — needs a ledger row (HANDBOOK §2 "Everything is a claim").
- "What happened" rests on **two independent accepted sources** (HANDBOOK §2). What someone said or wrote
  rests on the document itself or a scholarly edition (a quotation row). Recurring facts (offices, titles,
  standing dates) may cite the series ledger `verification/series.md` (`support: series ledger S.n`) — read the
  row there first and use it only for exactly what it says.
- Download every source you rely on and work from the saved text:
      python3 -I tools/fetch.py "<URL>" --id <slug>          (add --browser for JavaScript pages)
  The text is saved to `_sources/<slug>/text.txt`. Slugs: lowercase, letters/digits/hyphens, prefixed `eNN-`.
  Copy passages from that file (copy-paste, never retype). For a PDF, `text.txt` holds the reading-order
  text first (the columns of a two-column page one after the other) and then, after a marked line, the
  layout text; `_sources/<slug>/pages/p0001.txt …` hold one PDF page each — find the page a passage is on
  with `grep -l "<words>" _sources/<slug>/pages/*` (PDF page index; read the printed page number from
  the page text). A page that answers with a bot challenge, a login
  wall or "Access Denied" is CLOSED: do not try to get round it; find the same material at another holder.
- Before downloading, look for the page among the sources already saved by other episodes
  (`grep -i "<words>" _sources/manifest.tsv`) and reuse its slug. To write a passage, find the exact span
  the check accepts with `python3 -I tools/find_passage.py "<words>" [--in eNN-]` and copy it.
- Scholarly books on the Internet Archive: `python3 -I tools/iasearch.py find "<words>"` lists items;
  `python3 -I tools/iasearch.py IDENTIFIER "exact phrase" --id <slug>` saves the library's own text fragments
  around the phrase. Fragments are short: a claim resting on them must be equally narrow.
- Web search finds leads only. Wikipedia, Wikiquote, quote sites, social media, forums, popular blogs and content
  sites, YouTube and AI text are never sources; present-day journalism is a lead only (HANDBOOK §2).
- Quotations: verbatim, from the text itself, in the original language in the ledger (`quote-original`), with
  faithful English and Turkish renderings; label (direct quotation · recollection · reported speech ·
  document); on-screen reference speaker · occasion · date; "translation" / "çeviri" where translated. For the
  Turkish script translate from the original language when you can read it. Hitler, Goebbels and other
  perpetrators: short, attributed, followed at once by the documented consequence (Decision 15).
- Figures: exact where the record is exact; ranges with whose estimate where historians differ.
- Titles and offices as held ON THAT DATE. Time zones for clock times.

## 3. Pictures, maps, sound

- **ARCHIVE**: name a real item where you can: institution + catalogue reference, described ONLY as the
  catalogue entry describes it (we cannot watch film), + `check the licence`. Open catalogues: Bundesarchiv
  picture database (`https://www.bild.bundesarchiv.de/`, signatures like "Bild 183-H26306"; search pages may need
  `--browser`), NARA catalogue (`https://catalog.archives.gov/`, use `--browser`), the Library of Congress
  item pages where they open, national and memorial museum item pages. Where no item is found write
  `search for: <what the picture must show>` and name the MAP or DOCUMENT shot that replaces it if nothing is
  found. Never use an image known to be staged, re-filmed or retouched as if it showed the genuine moment
  (HANDBOOK §12; label it on screen if it is used as what it is).
- **MAP**: only what a cited map from an accepted source shows for that date. West Point atlas plates are
  listed in `_work/MAP_INDEX.md`: download the plate (`fetch.py` saves `raw.jpg`) and LOOK at it with the Read
  tool before citing it; the ledger row is `kind: map`, `support: cited map`, the source is the plate, and the
  passage is the plate's title as printed in the index line or its caption text.
- **RECONSTRUCTION**: stylised charcoal/graphite drawing on light grey paper with one muted brick-red accent
  (plan §7.2–7.3); every visible detail is a claim; frame out what the record does not give (weather,
  furniture, faces); real people only as hands, figures from behind or far off, objects; no face close-ups, no
  speech or lip movement; dictators never heroic (low angle, back-lit silhouette, slow motion). At most one
  third of the episode (checked). No generated images in Holocaust or other mass-death scenes (Decision 13).
- Generated images never show Nazi symbols (no blank or invented emblem either). No bodies, executions,
  moment of death, burning or exploding vehicles — archive included (Decision 17).
- **Sound**: one narrator reads everything; no archive speech tracks; effects/ambience from archive only;
  sound added to silent archive film must not assert more than the picture shows; music per plan §8.2 (write
  where it starts AND where it stops); never Nazi marches or songs.

## 4. Episode file format (the checkers parse it — keep the keys exactly)

English file `episodes/epNN.en.md`:

    # EPISODE 01 / 45 · November 1917 – January 1924 · Armistice, and a letter about Stalin
    - COVERS: background
    - LENGTH: 78 s
    - FOCAL FIGURE: Vladimir Lenin
    - DRAMATIC QUESTION: Who will inherit the unfinished peace?
    - NARRATION: 141 words · 60.4 s at 140 wpm · 77% of the episode
    - LEDGER: 1.1 · 1.2

    ## SCENES

    SCENE 1 · 0:00–0:04 · ARCHIVE
    EXT. FOREST OF COMPIÈGNE, FRANCE — 11 NOVEMBER 1918
    VISUAL: shot size, angle, camera movement, light; who and what is seen. For ARCHIVE: the item, the institution and its catalogue reference, or "search for: …" with its replacement shot; "check the licence".
    NARRATOR: …
    ON-SCREEN TEXT: “11 NOVEMBER 1918” · “ARCHIVE · COMPIÈGNE, FRANCE”
    MUSIC/SFX: what is heard, and where the music stops
    TRANSITION: …
    LEDGER: 1.3 · 1.4

    SCENE 2 · 0:04–0:13 · RECONSTRUCTION
    …
    NARRATOR: —                     (a scene without narration)
    …

    ## VOICE-OVER ONLY

    One line per narrated scene, in scene order: the narration exactly as in the NARRATOR lines but with every
    number, date and abbreviation written out as spoken, no bracketed notes, and pauses as <break time="0.8s" />.
    A line made only of break tags is a pause between scenes.
    Words: 141 · Estimated reading time: 60.4 s

    ## PUBLISHING

    - TITLE: Armistice, and a letter about Stalin
    - COVER TEXT: 11 November 1918 · <2–4 words>
    - CAPTION: <what, when, where with search words> <framing line> <reconstruction note, Decision 12> Sources: <institutions/authors>
    - HASHTAGS: #… #… #…
    - AI LABEL: on — scenes 2 and 5 are AI-generated reconstruction drawings | off — no generated images
    - LEDGER: 1.1 · 1.2 · …

- COVERS for a wartime episode: `1939-10 → 1939-12` (single month: `1939-09 → 1939-09`); background: `background`.
- The narrator line may carry a production note in square brackets after a quotation:
  `[direct quotation · BBC broadcast, 3 September 1939]` — not read aloud, not counted.
- Every spoken quotation is in typographic quotes “ ” and must equal the `quote-en` (or `quote-tr`) of a
  quotation row cited in that scene's LEDGER line.
- Numbers in NARRATOR lines are written as on screen (digits allowed); in the VOICE-OVER block they are words.
- NARRATION in the header: words = the voice-over block's word count; seconds = words / wpm × 60; share = seconds / length.

Turkish file `episodes/epNN.tr.md` — same structure; keys in Turkish where shown; production directions in English.
Make it from the finished English file, never by hand from scratch:

    python3 -I tools/tr_skeleton.py epNN            (writes the skeleton: directions copied word for word,
                                                     «TR: …» around every text to write in Turkish)
    python3 -I tools/tr_skeleton.py --counts episodes/epNN.tr.md   (prints the ANLATIM line and the footer)
    python3 -I tools/tr_skeleton.py --sync-directions epNN   (copies the directions EN → TR)
    python3 -I tools/tr_skeleton.py --fix-counts epNN   (writes the count lines of BOTH files in place; run it
                                                     after every narration change — the length check fails on stale counts)

Replace each «TR: …» whole. If you change a direction later, change it in both files: the length check
compares heading, VISUAL, MUSIC/SFX and TRANSITION word for word and fails on any «TR: left over.

    # BÖLÜM 01 / 45 · Kasım 1917 – Ocak 1924 · Ateşkes ve Stalin hakkında bir mektup
    - KAPSAM: arka plan                      (wartime: 1939-10 → 1939-12, the same as the English file)
    - SÜRE: 78 sn
    - ODAK KİŞİ: Vladimir Lenin
    - DRAMATİK SORU: …
    - ANLATIM: 116 kelime · 60,5 sn (dakikada 115 kelime) · bölümün %78'i
    - LEDGER: 1.1 · 1.2

    ## SAHNELER

    SCENE 1 · 0:00–0:04 · ARCHIVE                (English heading, English VISUAL / MUSIC/SFX / TRANSITION, in full)
    EXT. FOREST OF COMPIÈGNE, FRANCE — 11 NOVEMBER 1918
    VISUAL: (the same directions as in the English file, written out in full)
    ANLATICI: …
    EKRAN YAZISI: “11 KASIM 1918” · “ARŞİV · COMPIÈGNE, FRANSA”
    MUSIC/SFX: (as in the English file, in full)
    TRANSITION: …
    LEDGER: 1.3 · 1.4

    ## YALNIZCA SESLENDİRME
    …
    Kelime: 116 · Tahmini okuma süresi: 60,5 sn

    ## YAYIN SATIRLARI
    - BAŞLIK: …
    - KAPAK YAZISI: …
    - AÇIKLAMA: … Kaynaklar: …
    - HASHTAG: #… #… #…
    - YAPAY ZEKÂ ETİKETİ: …
    - LEDGER: …

Names: one spelling per name in both scripts, from `tools/NAMES.md` (people, places, institutions; Turkish
capitals with i → İ for every word). Turkish conventions (HANDBOOK §8): "Türkiye"; Kiev, Varşova, Moskova, Münih, Hiroşima, Nagazaki, Mançurya…;
month names capitalised only in a specific date (22 Haziran 1941'de, Mart 1943'te, but "haziran başında");
127.000 · %18 · 1,5; times 08.15; the Turkish terms list; on-screen labels ARŞİV · CANLANDIRMA · TEMSİLÎ ·
HARİTA · BELGE · ÖZGÜN SÖZLER · ÇEVİRİ. Fluent contemporary Turkish that never reads like a translation.

## 5. Ledger format (`verification/epNN.md`)

    # Ledger — Episode 01: Armistice, and a letter about Stalin

    ## Removed (could not be verified)
    - <claim you wanted and cut> — <why: what you looked for, where, what you found>

    ## Where the sources disagree
    - <the point> — <source A says …; source B says …> — <what the script says and why (the figure all
      support, a range with whose estimate, or the point left out)> — rows <n.n>

    ## Rows

    ### 1.1
    - claim: <the claim as worded in the English script>
    - scenes: header | 1, 3 | publishing
    - kind: fact | quotation | figure | title/date | picture detail | map | judgement
    - source: <slug> | <institution or author, title> | <url>
    - passage: "<copied from _sources/<slug>/text.txt, in the source's language>"
    - source: <second slug> | … | <url>
    - passage: "<copied>"
    - support: document itself | two independent sources | dated photograph or film in an institution's collection | cited map | series ledger S.n
    - status: verified
    - note: <limits of the support; why the wording says no more than the sources>

Quotation rows add, directly under the source the words come from: `quote-original`, `quote-lang`,
`quote-en`, `quote-tr`, `label` (HANDBOOK §9).

What a facsimile, photograph or map image SHOWS (a typed name, a date line, a highlighted line, who stands
where) may rest on the image itself, looked at with the Read tool: under its source line write
`- viewed: raw.jpg — <exactly what the image shows that the claim needs>` (the file must be in
`_sources/<slug>/`; for a PDF page, render it there first, e.g.
`pdftoppm -f 6 -l 6 -r 110 -png _sources/<slug>/raw.pdf _sources/<slug>/page`, and name the file it writes).
Allowed only in `kind: picture detail` and `kind: map` rows (for a map: the plate's own labels, lines and
shading that the scene copies); what a document MEANS, or WHEN and BY WHOM it was made, still needs text
sources. Any line of an image that the scene highlights or quotes must be read on a copy at least 1000 px
wide (a IIIF region, a full-resolution file, or a PDF page rendered at 200 dpi or more): small screen copies
cause misreadings. Name that copy in the `viewed:` line. If the holding institution serves no copy that
wide, use the largest one it serves, give its size in the `viewed:` line, and list it in your report as a scan
to order; do not look for a larger copy elsewhere. The reading must still agree with a text source (an edition
or the institution's transcription).

Statuses: verified | corrected | cut | open; the finished script cites only verified/corrected rows. A `passage:` must be word for word in the saved text of the source above it
(… allowed between parts in order).

## 6. Writing (brief Part 6; analysis decisions in HANDBOOK §11)

- Scene 1 ≤ 4 s: a moving first frame, a one-line headline, the date stamp; narration starts at once.
  Who/when/where within 10 s. The hook's promise is paid in the first half; the dramatic question is answered
  by the end; the last 3–5 s are the true forward-pointing fact (plan §10.3, verified like any claim); end card
  ≤ 1 s; no "follow"/"to be continued".
- The opening may show a later moment of the episode's own period with its date on screen; then the order of
  events is kept strictly.
- Narration ≤ 85% of the episode at 140 / 115 wpm, and each scene's narration fits its seconds (checked).
  Turkish at 115 wpm is usually the tighter limit: draft each Turkish sentence as soon as its English one is
  settled and count both (`tr_skeleton.py --counts`), so that the scene is cut once, not twice.
  Leave breathing room; let the picture carry what it can; the narrator never describes what is on screen.
  Concrete, exact sentences, strong verbs, no stock phrases or inflation. Put years on screen rather than in speech.
- A scene is a unit of meaning of a few seconds (usually 3–10 s). Plan the music's stops.
- On screen: date stamp, labels (ARCHIVE place · date; RECONSTRUCTION; MAP · Source: …), name captions
  ("NEVILLE CHAMBERLAIN · PRIME MINISTER"), source credit for the key figure and every quotation (Decision 19).
- Holocaust: defined from zero where it appears (who did what to whom, where, how many), sourced numbers, named
  people, documents, maps; ARCHIVE/DOCUMENT/MAP/TITLE only.
- Türkiye: told in place, the same in both languages; TR "savaş dışı", EN "non-belligerent" / "stayed out of
  the fighting"; no myths; Atatürk only in documented words (Decision 31).

## 6a. Lessons from the pilot's second check (where the pilot leaked — check each before you report)

The second readers found no false passage in the pilot. Every fault was in what the script made of its sources:

1. **The cut is a claim.** A shot placed under a sentence, a date stamp or a sound cue (a clock that stops, a
   tick) claims that it shows that moment. Describe every film shot as the archive's own shot list describes it:
   for NARA films open the production file linked from the catalogue entry ("Download Complete Production File",
   PDF at `https://catalog.archives.gov/medialz/mopix/<RG>/<series>/production/pdf/<Local ID>.pdf`), render the
   page and add a `viewed:` line. Unedited footage is used only where a shot list or a viewing identifies the shot.
   People seen under a sentence must not be mistaken for the people the sentence is about (name or caption them,
   or choose another picture).
2. **Titles on the date shown.** A name caption's office must be held on the date in the date stamp of that
   scene; if it starts later, date it ("… FROM 8 NOVEMBER 1917").
3. **Quotations.** Every cut is marked with "…", including a cut at the end. The label "direct quotation" needs a
   contemporary text, transcript or recording that you actually read; words known only from biographies and
   later books are "reported speech" (credit the books). Translations into Turkish must not tilt a disputed point
   ("X adına yazılmış" = written on X's behalf: say "X’in adını taşıyan").
4. **Judgements.** A verb that judges ("give in", "betray", "fail") needs two independent sources that make that
   judgement, and the historian is named (Decision 19); otherwise use the neutral verb the sources use ("agree").
5. **Holocaust and mass death.** Never set a definition or a total ("six million") under a single date; say "part
   of the Holocaust" with "1933–1945". Where sources give the dead (even "hundreds"), say it (Decision 18); give
   ranges with whose estimate, on screen if not in speech. An episode that names the Holocaust speaks the series'
   definition once, in its words — "the persecution and murder of six million European Jews by Nazi Germany and its
   collaborators" (Turkish "Nazi Almanyası ve işbirlikçilerinin Avrupa'daki altı milyon Yahudiye karşı yürüttüğü zulüm
   ve katliam") — over a text-only card stamped 1933–1945 (no month cell outlined, Decision 22), sources USHMM · Yad
   Vashem, and the caption carries it too: each film may be the only one a viewer sees (decided 2026-12-10, episode 29,
   lead's item L4; rows 6.7, 21.6, 25.9, 28.20, 29.20 hold the passages).
6. **Maps.** The date stamp is the plate's own date for what is drawn (a plate of "drives in 1937" is "1937", not
   "July 1937"); hatching means occupied; no border, name or area the cited plate does not show for that date
   (coastlines only elsewhere). Look at the plate before citing it.
7. **Pictures.** Describe a Bundesarchiv item by its picture-database title and caption (not a gallery caption) and
   quote the caption in the row. Look at the full-size image for a centred Nazi symbol before choosing it
   (Decision 14); if one is centred, choose another picture. Never name an edition or reference you have not seen.
8. **Decisions that are checked by the clock or the frame:**
   - Decision 2: scene 1 is archive film, a map animation or a moving-camera reconstruction — a camera move over a
     still or a document is not enough. If none exists, say so in your report (a named departure).
   - Decision 4: compute when the words that pay the title's promise are heard (scene start + preceding words at
     140/115 wpm + pauses); they must be heard before half the episode's length, in both languages.
   - Decision 7: every document frame has one highlighted line; no whole-page frame without one.
   - Decision 23: the title states the event, key word first (no leading "The"), nothing withheld.
   - Decision 14: "If a swastika is centred, choose another photograph" — not "keep it brief".

## 6b. Lessons from batch A's second checks (episodes 4–12 — check each before you report)

Again no ledger passage was false; about a hundred findings were in what the scripts made of their sources:

1. **Order inside the episode.** No sentence, on-screen line, stamp or label may tell an event from outside the run
   of the scenes around it: not "Moscow will blame the Germans until 1990", not "it reaches him only in October", not
   "the Phoney War lasts until May 1940", not a stamp "September–October" before a scene of 27 September. A later fact
   goes into the caption or into the episode that tells it. A deadline or plan set earlier may be named at the end only
   as a deadline already set ("In December, Hitler had set …"), never by cutting back to the earlier document.
2. **Keep every qualifier the source gives.** "The first Nazi ghetto", not "the first ghetto"; "the longer
   preparations", not "the preparations"; "on the Western Front", not "in the West" (there was a war at sea); "in the
   event of", not "is to be split"; "is to occupy", not "occupies"; "troops", not "tanks", where the sources say
   infantry crossed first. A list after a colon reads as complete: write "among them". A duration takes no shorter
   span than the sources allow ("in April and May", not "about six weeks").
3. **Figures.** Where institutions give different figures, give the range and whose each figure is. Compare like with
   like: the same scope, the same period (not all German aircraft against RAF fighters only). Label a perpetrators'
   own count as such, however many later works repeat it. A figure known from one source only is cut, not shown with
   that source's name: attribution is not a second source.
4. **Sources that are not what they seem.** Read a museum page's own source list: a passage copied from Wikipedia is
   not accepted. Government press-office pages and blogs are leads (HANDBOOK §2). Quote a translated document in the
   established scholarly edition and name it on screen ("TRANSLATION: …"), not a teaching site's version.
5. **Maps.** A traced line, a fill or a lit area under a sentence reads as what the sentence says (a partition line, a
   landing area, an unoccupied country). Light a name instead of tracing a whole river; draw no frontier, perimeter
   or area that the cited plate does not date to the stamp; fills follow HANDBOOK §5. A plate's 1939 frontiers are not
   Germany's border in 1940.
6. **Pictures under sentences.** Add the catalogue's own words where the picture could be taken for the act told
   ("AFTER THE SIGNING"); frame out people who could be taken for those the sentence names. A newsreel's commentary is
   its claim: shots are placed only by a viewing or a shot list. Every search-for and VISUAL of war footage excludes,
   in writing: Nazi symbols (the Finnish air force's blue swastika roundel of 1939–1940 too), the dead and wounded,
   burning or exploding vehicles (Decisions 14 and 17).
7. **Hooks.** A picture whose catalogue gives no date is not stamped with one; a drawing of "no particular set or
   listener" is ILLUSTRATIVE, not a RECONSTRUCTION of a dated evening. A film not yet viewed keeps a named moving
   replacement (a map beat with its own label, stamp and row).
8. **Perpetrators' words** (Decision 15 as scoped in HANDBOOK §11): the documented consequence follows in the same
   scene, with who, where and when on screen; never the episode's last text.
9. **The dramatic question** is one the episode answers by its end.
10. **Lettering.** Every word on a map or card (place names, unit names, labels) is listed in the ON-SCREEN TEXT of both
    files, in each language's form from `tools/NAMES.md`.
11. **Turkish.** Idiom, not calque ("yargısız", "ağır sivil kayıplar veren"); put the object first where a long
    possessive would mislead the ear ("savunmasını Başkan’ın … hayati saydığı"); TDK spelling ("dâhil"); times as
    05.45; the same scope as the English ("bir saldırı Akdeniz’de savaşa yol açarsa"). No apostrophe before a suffix on
    the name of an institution, body or committee (TDK, "Kesme İşareti": "Hiroşima Belediyesinin", "Münih
    Üniversitesinde", "Merkez Komitesinden"); place names and the names of military formations (armies, army groups,
    fronts, fleets, divisions), which that rule does not name, keep it as proper names ("Batı Cephesi’nde", "6.
    Ordusu’nu", "Pasifik Filosu’na") (stage 5, 10 December 2026).
12. **The new series rules** of 10 December (list "Changes to this method" above): map fills, month strip, date stamps
    that name a picture's date, cover dates, Decision 15's scope, government websites.

## 6c. Lessons from batch B's second checks (episodes 13–22 — check each before you report)

No passage was false again; about 110 findings were in what the scripts and ledgers made of their sources:

1. **Follow the footnote: is the second source independent?** Read whom a source cites and who wrote it. Spector's
   Bataan figures are Falk's (his note 58); a brochure written by Falk's assistant is not a third voice; two accounts
   by one witness, published by two institutions, are one source; a page that follows another institution's article
   point by point is that article; FRUS and the Department of State Bulletin are one department; MacArthur's Reports
   were "prepared by his general staff", not the U.S. Army's account. A primary document shows what its author
   wrote, not that the world was as it says (HANDBOOK §2). A communiqué's "met at sea" is what was claimed; the ships
   lay at anchor.
2. **Clocks and calendars.** Find the time zone of every time you cite (Morton gives Tokyo time; Parker gives GMT,
   "Z") and convert before you compare or date: the episode uses local dates, and a relation between two times
   ("hours later", "already 8 December in Asia") needs both in one zone, with the conversion in the note. A colon or a
   single date before a list dates every item in it: give each item's day (Hiryu was scuttled on 5 June, not 4).
3. **What a figure counts.** The dead of the whole attack on Oahu are not "the dead at Pearl Harbor"; 780 who
   boarded are not 780 dead; a ghetto's population at its height is not its population when the deportations begin;
   two camps' totals each with its camp; two institutions' totals each with its owner and span, never joined into one
   range. Say what each number counts, where and when, in the row and on screen.
4. **Qualifiers, again (§6b.2).** "Ethnic group", not "group"; "light carrier"; "mostly Indian brigades"; "first in
   the Pacific"; "to break into the centre of the city"; "most of the women"; "probably"; "company to division
   commanders"; "most of the nine held permits". A list of perpetrators or places reads as complete: add the army
   where a source names it, or write "among them". Give every aim the sources give, in their order (Yamamoto's
   island and his fleet battle), and the reason the documents give, not the one assumed.
5. **Pictures that can be taken for what they are not (§6a.1, §6b.6).** Under a sentence and a stamp a picture reads
   as that place and day: an industrial ruin under the tractor-factory sentence; an orphanage group under "All are
   murdered" (who in it was deported?); two men in an unidentified film named as the two leaders; an indoor photo under
   an EXT heading; a catalogue date for one sentence carried to the next shot. Describe each item by its catalogue
   entry's own caption, not an encyclopedia's. A Bundesarchiv "PK-Aufnahme" is labelled as propaganda (HANDBOOK §5).
6. **Frame it on the scan before you write it.** A full-height 9:16 window is the image height × 9/16 wide; work out
   where the subject and every face fall in the 1080 × 1920 frame and keep them inside the safe box (x 120–888,
   y 288–1248; Decision 8), with no bars (Decision 9). Look at what enters at the end of a pan (a boat packed with
   people). Write the crop as pixel spans of the named scan.
7. **Reading time (HANDBOOK §7).** The counted lines of a scene are read in turn and need their summed time inside
   it; name captions count; a line belongs to the shot its picture is in. A map or card is not mostly lettering
   (Decision 7): move figures to the caption. Run `check_reading.py` and answer every BY HAND line.
8. **Standalone (Decision 3) and the question (Decision 4).** Name the side, army and front ("the Soviet 62nd Army";
   "in the south" of what?); tell the premise of the question in this episode; the headline is a fact or the
   period's question, never the episode's question answered by later historians. By the clock (§6a.8): the promise of
   the title, the cover and the first line is paid before half the length; a headline that is the period's question
   is the episode's dramatic question and is answered by the end (Decision 4, as ruled at episodes 11, 21 and 28).
9. **Hooks (Decision 2).** A push over a still map with one dot is a camera move over a still; a hook film the
   director's caution names is searched for, and while it is not found, viewed and cleared, a named moving
   replacement stands with every search recorded as "where · what · result".
10. **Consequences in their own scene (Decision 15, §6b.1).** A consequence that falls after the episode is told by
    the episode whose months hold it, in its own scene (the end of the Warsaw deportations on 21 September, episode
    22): a caption alone is not enough, and the earlier episode's ledger points to that scene.
11. **Quotations.** Mark every cut, the last one too; a cut that changes what the words belong to is a misquotation;
    quote a Russian order from its text in an accepted edition, not from an edition's title; name only editions that
    exist (no volume 15 in Moscow in 1967); a signature's form needs the page that carries it; every quotation has
    speaker · occasion · date on screen; quote a treaty's Turkish words from its Turkish original.
12. **Captions and publishing lines.** At most 2,200 characters with the hashtag line (Decision 24); every source
    with its author(s) and year, described as what it is; the framing line says only what is shown, in the form "A documentary series on the Second World War; this episode is
    told with …" / "İkinci Dünya Savaşı üzerine bir belgesel dizi; bu bölüm … anlatılıyor." (stage 5: "…, told from …"
    read as a description of the whole series); the publishing
    LEDGER line lists every row the caption, cover and maps rest on. A cover names whose (Japanese carriers, not
    "four carriers": five were hit that day).
13. **Turkish.** armistice → mütareke; killings → katliamlar; an offensive "başlıyor", not "açılıyor"; "ithaf" is a
    dedication, not an inscription; one subject keeps one verb number; months lower case except in a specific date;
    institutions as NAMES.md gives them (ABD Kara Kuvvetleri Askerî Tarih Merkezi).
14. **The ledger says what was done.** "Where the sources disagree" quotes the decisions as they now stand; a Removed
    entry says what a search found and within which window; a row claims only what its passages show; after the
    second check, status follows §9.3.

## 7. Checks (all must pass before you report)

    python3 -I tools/check_passages.py verification/epNN.md
    python3 -I tools/check_ledger.py epNN
    python3 -I tools/check_lengths.py --only epNN
    python3 -I tools/check_reading.py --only NN
    python3 -I tools/check_captions.py --only NN    (caption + hashtags: limit 2,200, aim 2,100; Decision 24)

Then read both scripts once more, cold, looking for anything that asserts something without a row.

## 8. Report (your final message)

Plain text, short: files written; length (s), EN/TR word counts and shares; number of ledger rows (verified /
corrected); the Removed list; ARCHIVE scenes still "search for:"; closed sources you met; any place where you
departed from the plan or from a decision, and why; anything you are unsure of; names you used that are not
in `tools/NAMES.md`, with the forms you chose.

## 9. After your report: second check, corrections, re-check

1. An independent reader checks the episode (`tools/SECOND_CHECK.md`) and writes `_work/second-check/epNN.md`.
2. You meet every finding. The finding's own fix is the default. Choose a different fix only if it is
   stricter (cuts or narrows more), or if the finding's wording does not fit the scene's seconds or say the
   same in both languages; say which findings you met differently, and why, in your report. A question of
   policy that §6a does not settle goes into your report as a question; do not guess.
3. Every changed claim gets status `corrected`, its new wording, its passages and a note naming the finding
   ("second check F5"); every claim cut goes to Removed. A changed claim is one that now says something new or
   different, and every new row. A row only shortened (words cut, nothing added: for the caption's length, say),
   only renumbered (scenes) or given one more source keeps `verified`, and its note says what changed and why
   (decided 2026-12-10, episode 20 re-check R2).
4. Run the three checks of §7 again and report, as in §8, per finding.
5. A second reader re-checks what you changed (`tools/RECHECK.md`); what that finds is met the same way.
