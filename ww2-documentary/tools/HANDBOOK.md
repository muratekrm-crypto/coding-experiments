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
  such on screen.
- A viewer must always be able to tell a re-created or generated image from a real one. Reconstructions are
  stylised and labelled; a generated image is never dressed up as period footage.
- In a reconstruction **every visible detail is a claim**. Show what the record gives (place, people present,
  the document, the hour). Where the record is silent (weather, furniture, the look on a face) FRAME THE SHOT
  SO THAT IT DOES NOT SHOW. Known period details must be right (the US flag of these years has 48 stars).
  A dated photograph or film in an institution's collection can support a picture detail by itself.
- A **map** shows only what a cited map from an accepted source shows for that date (one such map is enough;
  what it does not show stays off ours). Main source: West Point atlases, https://dhc.westpoint.edu/atlases/ .
- **ARCHIVE scenes**: find the real item where possible and give the holding institution and its catalogue
  reference; describe an item ONLY as its catalogue entry describes it (we cannot watch film). Where no item is
  found write `search for:` — what the picture must show to be usable — and name the MAP or DOCUMENT shot that
  replaces it if nothing is found. Add `check the licence` to every archive item. Never use an image known to
  be staged or manipulated as if it showed the genuine moment.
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
  MAP → HARİTA · DOCUMENT → BELGE · ORIGINAL WORDS → ÖZGÜN SÖZLER · PROPAGANDA FOOTAGE → PROPAGANDA ÇEKİMİ ·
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

(to be filled in from `01-social-media-analysis.md`, section 4)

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
