# PROGRESS — WW2 short-film series (rewrite from scratch)

Working notes (English). Reports for the client are in Turkish.
Last updated: 2026-12-10

## Stage
- [x] 0. Access check (archives, platform pages) — first note sent to the client
- [x] 1. Social media analysis → `01-social-media-analysis.md` (done 2026-12-09: 245 findings, 1,358 passages checked, 31 decisions; decisions summarised in English in tools/HANDBOOK.md §11; findings files with passages stay in `_work/analysis/`, uncommitted)
- [x] 2. Series plan → `02-series-plan.md` (done 2026-12-09: title "Six Years and a Day" / "Altı Yıl ve Bir Gün"; 45 episodes, 73 months, planned 3426 s = 57:06; map data and checks in `tools/planmap.py` (`check`, `table`, `budget`, `acts`, `titles`); regenerate the tables there if lengths or titles change)
- [x] 3. Pilot (episodes 1–3): research, EN + TR, ledger, length check, second check, re-check — CLOSED 2026-12-10
  - Second checks found 13 / 22 / 20 faults (no invented source, no misquoted passage: the faults were in what
    the wording, pictures and editing made of the sources). Writers applied the decisions
    (`_work/second-check/ep0N-resolution.md`); re-checks (`tools/RECHECK.md`) → `_work/second-check/ep0N-recheck.md`.
  - ep01 CLOSED (cee03b6): 78 s. ep02 CLOSED (81a6e7f): 76 s.
  - ep03 CLOSED: 80 s. Re-check R1–R7 applied, scene 9 lengthened for reading time (ac9d329); two addenda:
    R8 (Korea hatched with Manchuria and Jehol, on the Library of Congress and the Office of the Historian,
    056c9c6), R9 (TR count line), R10 (Library of Congress credited in the caption).
  - Method changes from the pilot: the list at the top of `tools/EPISODE_WORKFLOW.md` (§6a lessons, §9 second
    check → corrections → re-check), `tools/NAMES.md`, `tools/WRITER_BRIEF.md` (common brief for Stage 4 writers;
    each episode's own brief in `_work/briefs/epNN.md`, made from the plan row, the leads and the director's
    cautions). Pilot note sent to the client.
- [ ] 4. Remaining episodes in batches (each batch second-checked and re-checked before the next; brief Part 9):
  A = ep04–12, B = ep13–22, C = ep23–30, D = ep31–41, E = ep42–45. Briefs for all of ep04–45 are written
  (`_work/briefs/`, with `cautions-A…E.md`).
  - Batch A: nine writers started 2026-12-09 ~23:10 UTC. Per episode on report: my review and the three checks →
    draft commit → independent second check (`tools/SECOND_CHECK.md`, slugs xNN-) → writer meets the findings
    (§9) → re-check (`tools/RECHECK.md`, slugs yNN-) → close.
  - Batch B (ep13–22): ten writers started 2026-12-10, once every batch A episode had been through its second
    check (brief Part 9). Writer brief updated (model episode ep09).
  - Batch A status 2026-12-10 (earlier): all nine drafts committed and second-checked except ep12 (second check running).
    Findings met and committed: ep05, ep06 (d2cff16), ep08 (cfbd073), ep09 (1d449b9), ep10 (040fde0); writers
    still meeting findings: ep04, ep07, ep11. Re-checks: ep08 (R1–R5) and ep09 (R1–R3) back, fixes with their
    writers; ep05, ep06, ep10 running. Series rules decided on the way are in the change list of
    `tools/EPISODE_WORKFLOW.md` and its §6b (lessons of batch A's second checks).
  - 2026-12-10: every agent stopped on the account's weekly usage limit (~02:26 UTC) and was resumed after the
    client's "continue" (~04:29 UTC); nothing was lost. Closed: ep05 (re-check R1–R3 met; the Kock line names the
    units), ep08, ep09, ep10. Re-check fixes with the writers: ep06, ep11; re-checks running: ep04, ep07; ep12
    meeting its second check. Rules added on the way: the opening headline stays in sentence case (lettering rule
    corrected); document frames (a page shown as a band cut straight across it, HANDBOOK §5).
  - Batch A status 2026-12-10 (later): CLOSED ep04 (4629748), ep05 (341d16e), ep06 (0848972), ep07 (0c74e57),
    ep08, ep09, ep10, ep11 (4c5642b). ep12: second-check findings met (7b45eec), re-check running. Rules added:
    Decision 15 gives way to the order of events (eeedbbd); Decision 31 names the treaty of 18 June 1941 by its
    own title, "treaty of friendship" (605b30f).
  - **Batch A CLOSED 2026-12-10**: ep12 closed a4a2d8f (re-check R1–R3 met). Plan updated with the real lengths,
    questions and the ep12 opening (5fd59f1): total 3424 s = 57:04. Open archive scenes in batch A ("search for:",
    each with a written replacement): ep10 scenes 1 and 5. Films still to be viewed before use: ep06 scenes 1, 2, 9;
    ep09 scene 1; ep11 scene 3. The full archive list for REPORT.md is compiled from the episode files at Stage 5.
  - Batch B status 2026-12-10: drafts committed and in second check: ep13 (b01d1da), ep21 (25764e1); writers
    at work on ep14–20 and ep22. Names reported so far are in `tools/NAMES.md` (294e1b4).
  - Batch B status 2026-12-10 (later): all ten drafts second-checked. CLOSED: ep13 (41f7897, 81 s), ep15 (78 s),
    ep21 (e3c1cba, 74 s). Findings met and committed, re-check running: ep14 (0527d2a, 74 s), ep16 (c68e6d8, 74 s),
    ep17 (d2ec183, 80 s; second, narrower re-check), ep20 (7cf4646, 78 s), ep22 (0360561, 84 s). Writers still
    meeting findings: ep18 (ceiling 80 s), ep19 (ceiling 84 s). Rules added in batch B (HANDBOOK and the change list
    of `tools/EPISODE_WORKFLOW.md`): captions at most 2,200 characters with the hashtags (Decision 24); reading time
    of on-screen lines (§7, `tools/check_reading.py`), and lines read in turn need their summed time inside the
    scene (§7, BY HAND list); Decision 15: a consequence after an episode's last scene is told in the next episode
    whose months contain it, in its own scene; propaganda-company photographs say so in their label (HANDBOOK §5).
  - Batch B status 2026-12-10 (latest): CLOSED also ep14 (47f2123, 74 s), ep16 (6715edf, 74 s), ep17 (d2ec183, 80 s), ep20 (455024c,
    78 s), ep22 (4a64867, 84 s): 8 of 10. Method: batch B lessons in EPISODE_WORKFLOW §6c; status after the second
    check (§9.3: `corrected` for a claim that says something new or different; a row only shortened keeps
    `verified` with a note); WRITER_BRIEF (model episode ep21; from batch C, at or under the planned length).
  - Batch B CLOSED 2026-12-10: ep18 (80 s) and ep19 (84 s) closed after their re-checks; 10 of 10.
  - Stage 5 work started early, on files no batch-B agent touches: reading time in the closed episodes 01–12
    (brief `_work/stage5/reading-fix-brief.md`; then the lead's review of the diff and one short re-check);
    ep21 TR scene 2 already fixed (1e3a8a3); ep16's two Turkish scenes wait for its re-check. Captions of all
    closed episodes are under 2,200. ep09 Bild 146-2004-0147: record read, no propaganda-company maker.
    `tools/report_data.py` gathers REPORT.md's counts and lists.
- [x] 5. Whole-series check, assembly (`SCRIPT_EN.md`, `SENARYO_TR.md`, .docx), `verification/REPORT.md` (done 2026-12-10: 18bf935 scripts; ac4a2cd REPORT)

## For REPORT.md (collected as episodes close)
- Holocaust events found after the plan (decisions table): LeMO's chronicle for 3 November 1943 (17,000 Jewish forced
  labourers murdered in Lublin on Himmler's orders) and for 1 December 1943 (Mussolini's order to arrest all Jews and
  send them to camps), found by the ep28 writer and raised again by its second checker (F8, Decision 18). Director's
  decision: the shootings of 3–4 November 1943 in the Lublin district ("Erntefest") go into ep28 in a scene of their
  own if two independent accepted sources hold (ep28 at most 82 s); Mussolini's order is left out (one source; the
  user may want it added).
- Batch C rights and leads (so far): ep26's Hamburg photograph, bpk no. 30018945 (bpk-Bildagentur closed on 30 June
  2026: its own analogue collection is now the bpk-Fotoarchiv of the Staatsbibliothek zu Berlin, and partner
  institutions license their own pictures; the second check found the present holder, the bpk-Fotoarchiv of the
  Staatsbibliothek zu Berlin, record no. 30018945, row 26.17; GHDI serves only 1,200 px, so order a larger scan); ep26's opening film of crowds in Rome, 25–26 July 1943, is still "search for:" (Istituto Luce
  answered "Access Denied"; IWM and British Pathé untried; NARA NAID 14199, 111-ADC-392, "BOMBING OF ROME (ITALIAN
  FILM)", catalogued "Circa 1943", lists street demonstrations "Down with Mussolini" on its shot-list card: to be viewed); GHDI's aerial film
  of Hamburg (Bundesarchiv B 114282-1) was not viewed and is not a stand-in for ep26 scene 7 (stage 5 ruling). ep30: USHMM's scan of
  the Birkenau plan; TBMM minutes page 98 (scan and licence); photograph 77227 (USHMM / Yad Vashem). ep28: NARA
  films 111-ADC-310, -301, -335; USHMM's map "Aktion 'Erntefest', November 3, 1943" (online only 859 px: order a scan). ep27: Yad Vashem's Duckwitz portrait; USHMM map. ep25: USHMM ghetto map. ep24:
  DHM F 52/1073a (also akg-images and Stadtarchiv Ulm) and F 60/635 (full-resolution scans; F 60/1691 was dropped,
  row 24.20). ep23:
  Resmî Gazete page (licence).
- Months with no dated event of their own (month coverage passes on the episodes' spans): January 1940 (ep07),
  January–February 1941 (ep11), March 1943 (ep25); June 1943 depends on ep26 and February 1944 on ep29 — confirm
  at stage 5.
- ep23: the Istanbul capital-tax lists were posted on 17 December 1942 (two sources; scene 8, row 23.25).
- ep27 (decision on F3 of its second check): the Bengal famine's death estimates are in the caption only, with their
  owners and spans — every count runs past the episode's months and none stops at October 1943; a named departure
  from the director's caution (decisions table).
- February 1944 (ep29) has no dated event of its own either; add it to the months list above at stage 5.
- Stage 5 (series-wide): the Turkish Holocaust definition has a comma after "işbirlikçilerinin" in most episodes and none
  in a few; ep30's second check (F8) asks for none (a genitive subject is not cut from its verb). Normalise all episodes,
  scripts and ledger claim texts, in one pass.
- Time allowances granted so far (all on paper ≤ 58:00): ep24 84 s (+6, used), ep28 82 s (+8, used), ep25 ≤ 79 s (+3),
  ep23 ≤ 80 s (+2, only if its capital-tax assessments get a dated scene of their own; ≤ 79 s otherwise), ep32 and ep33
  at most +2 s each for the scenes episode 30's second check moved to them (the report made public abroad, June 1944; the
  end of the deportations from Hungary, July 1944). As written plus plan: 3,468 s = 57:48; worst case 3,477 s = 57:57.
  No more seconds can be granted. Update 2026-12-10 (batch D drafts): batch D came in 32 s under its plan (ep31 70 of
  80, ep36 71 of 72, ep39 69 of 72, ep41 76 of 78; ep32 76 with its +2, ep37 80 with +2 for its second check), so
  allowances for second-check fixes were granted again within the margin: ep34 ≤ 80 (+2, F1 and F2), ep36 ≤ 72 (+1),
  ep31 ≤ 72 (+2, only for reading time). As written (ep01–41, 3,146 s) plus the plan for ep42–45 (314 s): 3,460 s =
  57:40; worst case with these allowances 3,465 s = 57:45. Update 2026-12-10 (batch D second checks): ep33 ≤ 80 (+4;
  its Rhodes deportees' fate moved to ep34), ep34 ≤ 84 (+6 in all, with the Rhodes deportees' arrival at Auschwitz in
  a scene of its own, 16 August), ep36 at 72; ep31's +2 is not needed (the headline carried across the cut counts in
  both scenes; ep31 stays at 70). As written (ep01–41) 3,151 s plus the plan for ep42–45 (314 s): 3,465 s = 57:45;
  worst case (ep34 at 84) 3,471 s = 57:51.
- Named departures so far for REPORT's decisions table (besides those listed above): ep26's opening replacement (a camera
  move over a still map until the Rome film is found; Decision 2). (ep23's case b was not needed: two sources date
  the Istanbul lists, case a.)
- Captions above the 2,100 aim (Decision 24; all within the 2,200 limit), so far: ep13 EN 2,104; ep23 TR 2,119 (lead
  trimmed it from 2,193); ep24 EN 2,165, TR 2,179; ep25 TR 2,106; ep28 EN 2,139, TR 2,138; also, as `tools/check_captions.py` (added 2026-12-10) shows, ep17 TR 2,141, ep18 TR 2,136, ep19 TR 2,148. Stage 5: run `tools/check_captions.py` on every episode and list its output in REPORT.
- Sources lines (ep25 re-check R6, decisions table): a page that names no author is cited by its institution with no
  year; pages that name their authors keep author and year. Institution names in the NAMES form (USHMM's full English
  name corrected in ep13, ep25, ep28); stage 5: check every Sources line against NAMES.
- Turkish spelling of the Holocaust definition (ep29 re-check R3, decisions table): "işbirlikçileri" stays in the
  closed form, USHMM's own Turkish wording, in every episode; TDK writes "iş birlikçi"; recorded in NAMES (Terms).
- Turkish month names: "martta", "nisanda" etc. without a day are common nouns (no apostrophe), capitalised only at
  the start of a sentence (ep29 re-check note; HANDBOOK §8).
- Decision 4 as applied (decisions table): the promise of title, cover and first line is paid before half the length,
  by the clock; a headline that is the period's question (Decision 2) is the episode's dramatic question and is
  answered by the end. Ruled at episode 11's second check, applied at episodes 21, 28 (re-check point: the
  answer at 0:49.1 of 82 s) and 29; EPISODE_WORKFLOW §6c.8 reworded to say so (629ddcd).
- Batch B rights and fees: Bundesarchiv Bild 183-B22631 and Bild 183-J20503 (ep22) are not free of charge (order and
  licence both); ep21's Warsaw ghetto photograph (USHMM pa19592) needs the USHMM licence and the Ghetto Fighters'
  House agency agreement; ep13's ZaöRV page (© Max-Planck-Institut) and Zarya Vostoka page (National Parliamentary
  Library of Georgia): licence and clean scans.
- Process deviations in batch B: the ep13 and ep15 second checkers opened the lead's private notes (findings do not
  rest on them; notes moved; SECOND_CHECK.md names the files to open). Rules decided during batch B were applied
  back to closed episodes (reading time; captions ≤ 2,200).
- ep17: the hours of the strikes on Pearl Harbor and in Asia are not claimed (sources disagree; "Where the sources
  disagree" in its ledger).
- Decision 2 departures: ep02 (camera move over the newspaper of 30 January 1933; no catalogued film of the
  day). ep01 only if its NARA film cannot be cleared (fallback: the AWM postcard).
- Highlighted lines read below 1000 px because the edition's full-size file is smaller and the larger copy is
  behind a login (closed): ep01 rows 1.9 (685 px), 1.15 (978 px), 1.17 (650 px); ep02 row 2.13 (650 px).
  Order high-resolution scans with the licences.
- ep02: Khlevniuk's endnote to the 5–7 million figure not read (the script says "according to Khlevniuk").
- ep01 films (NARA 111-H-1233, 111-H-1243) described from their shot lists only; licences "possibly
  restricted".
- ep03 opening film (NARA MT-MTT-667KKMM) identified from NARA's 720 × 480 access copy with burned-in time
  code; order a full-resolution copy and confirm the return and Chamberlain on it. If it cannot be cleared or
  confirmed, the fallback (IWM HU 4255 with a push-in) is a Decision 2 departure.
- Open archive scenes ("search for:", each with a written replacement): ep02 scene 9 (a catalogued photograph of
  unemployed people in Germany dated 1932; the Bundesarchiv picture is dated "1932 ca."); ep03 scene 8
  (Chamberlain at 10 Downing Street, or the crowd there, 30 September 1938).
- Archive films still to be viewed before use (batch A; each with a written replacement): ep06 scenes 1, 2, 9
  (Universal Newsreel vol. 11 release 831, NARA NAID 234272503; release sheet read, film not viewed); ep09 scene 1
  (NARA 111-ADC-1736, German footage; shot cards read, film not online); ep10 scenes 1 and 5 ("search for:");
  ep11 (Universal Newsreel vol. 12 release 926, NARA NAID 234272597, not yet online). ep12 to be added after its
  second check. Final list at batch A close.

## How the work is organised
- `tools/fetch.py` downloads a source and saves its own text to `_sources/<slug>/text.txt` (never committed).
  `--browser` renders JS pages. A manifest is kept at `_sources/manifest.tsv`.
- `tools/check_passages.py FILE…` confirms every `passage:` is word for word in its saved source.
- `tools/check_lengths.py` — the length check of Part 2 of the brief (both languages, month coverage).
- `tools/check_ledger.py` — every LEDGER number exists and is verified/corrected; passages and quotations
  are word for word in the saved sources; spoken quotations are backed by quotation rows.
- `tools/assemble.py [--docx]` builds the two scripts from `episodes/`.
- Always run Python with `-I`.

## Access (tested 2026-12-09 from this cloud machine)
Open: historic Hansard (api.parliament.uk), Avalon, history.state.gov (FRUS), Truman and Eisenhower libraries,
American Presidency Project, NARA (archives.gov), USHMM, Yad Vashem, Auschwitz Memorial, Anne Frank House,
Bundesarchiv, DHM LeMO, bpb, 1000dokumente.de, germanhistorydocs.org, Nuremberg (Harvard), AWM, National Army
Museum, RAF Museum, NPS, UK National Archives, Churchill Archives Centre, JACAR, NDL Japan, West Point atlases
(dhc.westpoint.edu/atlases), TBMM, Devlet Arşivleri, ATAM, TTK, DergiPark, İslam Ansiklopedisi, NSArchive (GWU),
AHF/nuclearmuseum, OSTI, Hiroshima and Nagasaki museums, Internet Archive full-text search (snippets).
Closed (bot challenge / access denied): Imperial War Museums, current Hansard + parliament.uk, Britannica,
National WWII Museum, HathiTrust, LOC collection pages, UNESDOC, US Army CMH, army.mil/defense.gov/navy.mil,
USMCU, NIOD, Europeana, Gallica, NYTimes.
Closed (no answer / TLS failure): NHHC (history.navy.mil), fdrlibrary.org, Wilson Center Digital Archive,
Wayback Machine, afhistory.af.mil, old GHDI host, DVA Australia, LAC Canada, atomicarchive.com.
Platforms: TikTok/Instagram/YouTube help and policy pages open (TikTok help centre needs --browser);
YouTube channel pages readable; Instagram profiles behind login (not observed).
Picture catalogues (for ARCHIVE scenes): Bundesarchiv picture database open (bild.bundesarchiv.de, signatures such
as "Bild 183-H26306"); NARA catalogue open with `--browser` (catalog.archives.gov). Closed: USHMM collections
search (418), IWM collections (bot challenge). CriticalPast is a stock reseller, not an institution (lead only).
Also closed: core.ac.uk PDFs (bot challenge), Project MUSE, prlib.ru (security check), bigenc.ru (401),
blog.nationalarchives.gov.uk (→ UK Government Web Archive human verification), nls.uk (human verification),
archiveshub.ac.uk (connection reset), teyit.org (bot challenge), IHRA PDFs (bot challenge), Springer chapters
(client challenge), Blackwell's (bot challenge). ataturkansiklopedisi.gov.tr renders empty; islamansiklopedisi.org.tr
partly (some entries JS-only). senate.gov main pages 404 (inaugural.senate.gov works). Michigan State University's
"Seventeen Moments in Soviet History" (soviethistory.msu.edu, translated documents with named originals) accepted as a
university scholarly project (used in S.8). Internet Archive full-text search sometimes returns no JSON: retry.

- Process note (batch B): the ep13 second checker opened the series lead's private notes file by mistake (it was in
  `_work/second-check/`); its findings do not rest on it. Notes moved to `_work/lead-notes/`; SECOND_CHECK.md now
  tells the reader to open only the files it names.

## Next
- Status 2026-12-10 (late): CLOSED ep01–44 (44 episodes; each after its second check, the writer's phase 2
  and an independent re-check whose new points the lead met: `_work/second-check/epNN-*`; ep42 needed a third
  phase and a second, narrow re-check for its Okinawa ending, 9a898f7). ep45: the writer met its second check
  (f3954ed); the independent re-check is running.
- Stage 5 done so far: the retired Milestones essays removed from the support of 20 rows (91d26fd; report and lead's
  review `_work/lead-notes/milestones-sweep-report.md`); reading fixes for ep01–12 (9f2efad); check_reading.py counts
  carried headlines (16e756b), quotation labels as labels, and nested quotations (714fa40); Turkish apostrophes made
  consistent (ed64962; §6b.11); every caption's framing line names the episode (824c1f8; §6c.12); Sources lines checked
  against NAMES.md (institutions all listed; authors and titles stay in the original language).
- Stage 5, later: "Check the licence" added to the 17 ARCHIVE/DOCUMENT scenes in 14 episodes that lacked it
  (d317b5d, f3954ed); front matter: on-screen positions are pixels in the plan's bands, and no text may cross a face
  (94e7bd8).
- Checks on the whole series (2026-12-10, late; ep45 as of f3954ed): check_lengths PASSED, total 3,466 s = 57:46
  (planning limit 58:00), every episode 62–88 s, all 73 months covered; check_captions PASSED (90 captions, none over
  2,200, 35 above the 2,100 aim); check_ledger PASSED (1,016 rows: 566 verified, 439 corrected, 11 cut, 0 open;
  6,029 passages found word for word in the saved sources).
- 2026-12-10 (late): ep45 CLOSED after its re-check (a29fb00: R1 Turkish word order; R2 shot (1) from 4:48.5, cut
  at 0:06.5). All 45 episodes closed. Whole-series checks passed again (lengths 57:46, captions, ledger, reading);
  scripts assembled with `assemble.py --docx` (18bf935: SCRIPT_EN.md/.docx, SENARYO_TR.md/.docx, 487 scenes each).
- 2026-12-10 (end): `verification/REPORT.md` (Turkish) built from `_work/report/` (parts, removed-tr, REPORT-draft) and
  committed (ac4a2cd). Checked against fresh runs: the length output in §2 is identical to `check_lengths.py`; the
  counts table in §3 is identical to `report_data.py counts` (984 episode rows: 539 verified, 434 corrected, 11 cut,
  0 open; plus 32 series rows = 1,016); `check_passages.py` over the 45 ledgers and series.md: 6,086 found, 0 not
  found; `check_ledger`, `check_captions`, `check_reading` PASSED. `assemble.py --docx` re-run: no change to the
  scripts (the .docx differed only in their timestamps and were left as committed). The appendix's Turkish removed
  list has 756 bullets for the ledgers' 718 entries (long entries split for reading; said in the appendix).
- Stage 5 done. Left for the client (REPORT §4 "Size bırakılanlar", §5, §7): licences and masters; the films
  described from catalogue records to be viewed before use; positions to be re-measured on the masters and with
  the final type; three titles the client may restore (ep01, ep12, ep43); Mussolini's order of 1 December 1943
  (one source); Khlevniuk's footnote not read; six months without a dated scene of their own.
