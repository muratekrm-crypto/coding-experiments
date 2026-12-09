# PROGRESS — WW2 short-film series (rewrite from scratch)

Working notes (English). Reports for the client are in Turkish.
Last updated: 2026-12-09

## Stage
- [x] 0. Access check (archives, platform pages) — first note sent to the client
- [ ] 1. Social media analysis → `01-social-media-analysis.md` (research running)
- [ ] 2. Series plan → `02-series-plan.md`
- [ ] 3. Pilot (episodes 1–3): research, EN + TR, ledger, length check, second check
- [ ] 4. Remaining episodes in batches (each batch second-checked before the next)
- [ ] 5. Whole-series check, assembly (`SCRIPT_EN.md`, `SENARYO_TR.md`, .docx), `verification/REPORT.md`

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

## Next
- Collect the six analysis research files in `_work/analysis/`, verify passages, write the report.
