# Brief: verifying the character profiles

The character profiles in `data/people/<id>.json` were written to `docs/people-brief.md`. While they
were written, live web search ran out (a shared budget of about 200 searches per turn), so many
quotations could not be confirmed online. Your job is to check and, where needed, correct them.
Work only on the profiles you are given; other agents are checking other profiles at the same time.

## Tools and budget

- Use **WebSearch**. WebFetch fails in this environment (DNS errors), so don't spend calls on it.
  A search-result extract that shows the wording on a reliable page counts as confirmation.
- The search budget is shared with the other checkers. Be economical: usually one exact-phrase
  search per quotation (put the distinctive part of the phrase in double quotes), a second only if
  the first is inconclusive. If search stops working, stop and report what is left unchecked.

## What counts as reliable

Archives, libraries and museums (National Archives, presidential libraries, IWM, USHMM, Yad Vashem,
Bundesarchiv, Avalon Project, German History in Documents and Images, marxists.org for published
Soviet texts, Hansard, the International Churchill Society, TBMM and ATAM for Turkish texts),
universities, established newspapers and encyclopaedias (Britannica), and scans of published books
(archive.org, Google Books). Quotation websites, social media and AI-written pages are not reliable.
Wikipedia can point you to a source but is not itself the confirmation.

## For each quotation in `en.quotes` (and its twin in `tr.quotes`) whose sources are all `checked: false`

1. Search for the exact wording.
2. **Confirmed as written:** set `checked: true` and the page's `url` on the source it cites (or add a
   new source entry with `checked: true` and the URL, and add its id to the quote's `sourceIds` in
   both `en` and `tr`). In the source's `note`, say how it was confirmed (e.g. "Exact wording
   confirmed in a search extract of this page").
3. **Confirmed, but the wording or date differs:** correct `text` (and `original`, `date`, `context`)
   to the confirmed version, update the Turkish twin to match, and mark the source as in step 2.
4. **Cannot be confirmed:** if the quotation is a standard, widely printed text (a famous speech or
   order) whose wording you have no reason to doubt, leave it, and say so in your report. If it is
   doubtful (no reliable trace, versions conflict, or it looks like a later paraphrase), remove it
   from both `en.quotes` and `tr.quotes` (keep the lists the same length and order), or move its
   substance into the narrative as a paraphrase without quotation marks.
5. Never invent a quotation, and never "improve" a confirmed one.

## Logging every change

Write your log to the file named in your task (`data/factcheck/<letter>.json`), in this format:

```json
{
  "checked": "Short description of what you checked.",
  "corrections": [
    {"chapter": "p-<id>", "file": "data/people/<id>.json", "field": "en.quotes[2].text",
     "before": "old fragment", "after": "new fragment",
     "reason": "Why, in one plain English sentence.", "reason_tr": "Aynı gerekçe, düzgün Türkçe ile."}
  ],
  "notes": ["Points where doubt remains, in plain English."]
}
```

Log the English and Turkish edits as separate entries. A removed quotation is logged with
`"after": "(removed)"`. Marking a source `checked: true` is not a correction and needs no entry.

## Before you finish

Run `python3 tools/people-check.py <ids>` from the `ww2-chronicle` folder and fix anything it reports.
Check your log is valid JSON. Do not commit. In your final message list, per profile: quotations
confirmed (with URLs), corrected, removed, and left unconfirmed (with why), and any other error you
noticed in passing.
