# Month narration

Every month from 1939-09 to 1945-09 has a spoken summary of about a minute, in English and in
Turkish. The chapter page plays it with the **Listen to this month / Bu ayı dinle** button under
the headline (`listenBlock` and the NARRATION section of `assets/js/app.js`).

## The recordings

- `assets/audio/en/<yyyy-mm>.mp3`, `assets/audio/tr/<yyyy-mm>.mp3`: 146 clips, 48 kbps mono MP3,
  about -18 LUFS (measured -19.4 to -17.0), true peak at most -0.5 dBTP.
- Made with ElevenLabs, model Eleven v3, voices from its library: "K. V. Hagen" (English) and
  "Göksel" (Turkish). They were recorded in the Claude session "World War Two website voiceover"
  for an earlier edition of this chronicle, and copied unchanged from commit `a681c47` on the
  branch `claude/intelligent-cray-gpqx24`.
- What each clip says is that edition's month title, introduction and "Why it mattered" note.
  The text is kept in the month file as `narration.en` / `narration.tr` (`title`, `intro`,
  `why`) and shown under **Read along**; `narration.secs` holds each clip's length and
  `narration.voice` the voice names.

## Checking

Before the clips were added, three checkers compared every narration, claim by claim and in
both languages, with this edition's month files and the scholarly consensus. A recording cannot
be edited, so whatever they found inexact or wrong is printed under the read-along text from
`narration.notes.en` / `narration.notes.tr` (a list of short corrections in that language).

If a clip is ever re-recorded, update its `narration` text and `secs`, and drop the notes that
the new recording no longer needs.

## Playback

The clip is fetched and played through Web Audio (one at a time), so the page needs nothing but
a fetch of a published file. The same button pauses and resumes, the hairline under it seeks,
a language switch or leaving the page stops it, and opening a film pauses it.

## Publishing

The host allows 511 files in a version. To make room for the clips, `tools/publish_page.py`
copies each chapter's source list (`data/srcmap/<id>.json`) and film brief
(`data/films/<id>.json`) into its published month file as `srcmap` and `brief`, and the site
reads those keys first.
