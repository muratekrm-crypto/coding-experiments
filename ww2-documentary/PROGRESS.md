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
- [ ] 5. Whole-series check, assembly (`SCRIPT_EN.md`, `SENARYO_TR.md`, .docx), `verification/REPORT.md`

## For REPORT.md (collected as episodes close)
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
- Plan §12 item 9 (a longer episode is balanced by a shorter one): ep03 went 78 → 80 s without a balancing cut
  (plan 57:06 → 57:08). Balance at batch A close, from the real lengths of ep01–12, by shortening later
  episodes' planned lengths (and regenerating their briefs).
- Batch A (ep04–12): as each writer reports → review, checks, draft commit, second check; then corrections and
  re-checks; short Turkish note to the client when the batch closes; then batch B.
