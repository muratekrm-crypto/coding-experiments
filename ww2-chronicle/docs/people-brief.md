# Brief: character profiles for the Characters section

The chronicle (a bilingual English/Turkish month-by-month history of the Second World War,
1939–1945) is getting a **Characters** section: one profile page per historical figure. You are
researching and writing one or more of these profiles. Write each profile to
`data/people/<id>.json` (UTF-8, valid JSON, 2-space indent). Touch no other file in the repository,
and do not commit; the lead will.

## Principles (the same as the rest of the site)

- **Accuracy first.** Verify dates, numbers, names, places and offices. Where historians disagree,
  give the range or the competing views and say so ("estimates range from … to …").
- **Never invent a quotation.** Every quotation must be one you have confirmed, with its date,
  occasion and a source. Use live web search (WebSearch, WebFetch) to confirm the exact wording of
  every quotation and every contested fact. Good sources online: archive.org scans, university and
  museum sites (Avalon Project at Yale, USHMM, IWM, the National WWII Museum, the FDR Library,
  the Churchill Project at Hillsdale, the International Churchill Society, marxists.org for Lenin's
  and Stalin's published works, the German History in Documents and Images site, Britannica).
  Wikipedia may lead you to sources but is not itself a source to cite. If you cannot confirm a
  quotation's wording, leave it out. Famous misattributions (for example Stalin's "one death is a
  tragedy…", Churchill's "success is not final…") must not appear as genuine; you may mention in a
  "didYouKnow" item that a famous line is misattributed, if that is itself well documented.
- **Name crimes plainly, whoever committed them.** The Holocaust, the war of annihilation in the
  East, the Great Terror, the Gulag, the Red Terror, famines caused by policy, Nanjing, Unit 731,
  the bombing of cities, the internment of Japanese Americans, the Bengal famine debate: say what
  happened and who was responsible, with numbers where known, without euphemism and without
  sensationalism. No glorification of anyone, and no caricature either: explain how these people
  thought and why they acted, so that a reader understands.
- **Plain, clear language.** The site's readers are general readers, many of them young. Short
  sentences, concrete detail, no jargon without a short explanation. Classic, calm tone.
- **Turkish is a full translation, not a summary.** Natural Turkish prose, not word-for-word.
  Use the site's terms: Mihver (Axis), Müttefikler (Allies), Kızıl Ordu, Sovyetler Birliği,
  İngiltere (in running text; Birleşik Krallık for the state where precise), Holokost, Führer,
  Başbakan, Mareşal, Ekim Devrimi, Bolşevikler, Wehrmacht, SS. Turkish spellings of names follow
  the site: Josef Stalin, Vyaçeslav Molotov, Çan Kay-şek, İmparator Hirohito, Franklin D.
  Roosevelt, Winston Churchill, Adolf Hitler, Vladimir İlyiç Lenin, Benito Mussolini. Place
  names as Turkish readers know them (Moskova, Varşova, Münih, Versay, Stalingrad, Leningrad,
  Kırım). Dates in Turkish style ("22 Haziran 1941").
- Quotations from German, Russian, Italian, French or Japanese: give the original wording in
  `original` when you have confirmed it, plus a faithful English and Turkish translation.

## How long

- **Featured profiles** (Hitler, Churchill, Roosevelt, Stalin, Lenin): very detailed. English body
  text (sections) of about 4,000–5,500 words; `war` 20–35 entries; `quotes` 8–12; `debates` 3–5;
  `historians` 6–9; `didYouKnow` 6–8; `sources` 20–35.
- **Other profiles**: English body text of about 1,600–2,600 words; `war` 8–16 entries; `quotes`
  3–6; `debates` 1–3; `historians` 3–5; `didYouKnow` 3–5; `sources` 10–18.

## File format (`data/people/<id>.json`)

```json
{
  "id": "churchill",
  "featured": true,
  "camp": "allies",
  "born": "1874-11-30",
  "died": "1965-01-24",
  "months": ["1939-09", "1940-05", "1940-06"],
  "sources": [
    {"id": "churchill-01", "type": "book", "author": "Andrew Roberts", "title": "Churchill: Walking with Destiny",
     "publisher": "Allen Lane", "year": "2018", "url": "", "note": "Standard one-volume life.", "checked": false},
    {"id": "churchill-02", "type": "speech", "author": "Winston Churchill", "title": "We Shall Fight on the Beaches, House of Commons, 4 June 1940",
     "publisher": "International Churchill Society", "year": "1940", "url": "https://winstonchurchill.org/…", "note": "Full text.", "checked": true}
  ],
  "en": {
    "name": "Winston Churchill",
    "fullName": "Sir Winston Leonard Spencer Churchill",
    "role": "Prime Minister of the United Kingdom, 1940–1945 and 1951–1955",
    "nation": "United Kingdom",
    "bornPlace": "Blenheim Palace, Oxfordshire, England",
    "diedPlace": "London, England",
    "deathNote": "",
    "summary": "Three to five sentences: who he was and why he matters to the war.",
    "facts": [["Party", "Conservative (Liberal 1904–1924)"], ["Married", "Clementine Hozier, 1908"]],
    "sections": [
      {"heading": "A soldier and a writer", "paragraphs": ["…", "…"]}
    ],
    "war": [
      {"date": "1940-05-10", "month": "1940-05", "text": "Becomes Prime Minister on the day Germany attacks in the West."}
    ],
    "quotes": [
      {"text": "We shall fight on the beaches…", "original": "", "date": "1940-06-04",
       "context": "House of Commons, after the Dunkirk evacuation.", "sourceIds": ["churchill-02"]}
    ],
    "debates": [
      {"question": "Did Churchill's government make the Bengal famine of 1943 worse?", "positions": ["…", "…"]}
    ],
    "historians": [
      {"historian": "Andrew Roberts", "work": "Churchill: Walking with Destiny (2018)", "point": "…"}
    ],
    "legacy": ["…", "…"],
    "didYouKnow": ["…", "…"]
  },
  "tr": { "…the same keys, all text in Turkish; historian names and work titles stay as published,
            'point' is translated; 'war' entries keep the same date and month…" }
}
```

Field notes:

- `camp`: `allies`, `axis`, `neutral` (for example İnönü's Turkey, Franco's Spain) or `prewar`
  (people who died before September 1939: Lenin, Atatürk).
- `born`, `died`: ISO dates (`YYYY-MM-DD`).
- `months`: the site's chapter ids (`1939-09` … `1945-09`, plus `prologue` and `epilogue`) where this
  person plays a real part, in time order. Each `war` entry's `month` must be one of these chapter ids
  (use `prologue` for events before September 1939 and `epilogue` for events after September 1945).
- `sources[].type`: `book`, `memoir`, `document`, `speech`, `article`, `web`, `archive`.
  `checked`: true only when you opened the source (or a reliable copy of it) online during this
  research and confirmed what you cite it for; then also give its `url`. Standard books you cite
  from your knowledge of the historiography stay `checked: false` with an empty `url`.
- `quotes[].sourceIds` must point to entries in `sources`, ideally ones with `checked: true`.
- `sections`: the biography, in time order, each with a clear heading. For wartime leaders the war
  years get the most space, period by period. Cover early life, formation, rise, years in power,
  the war, the end, and what happened afterwards (trials, memory). Include the private person where
  it helps understanding (health, family, habits) but stay sober.
- `facts`: 5–9 short label/value pairs (offices with dates, party, spouse, military rank, etc.).
- `debates`: the real controversies and the historians' positions on them.
- `historians`: well-known historians and biographers and what each argues. Real books only, with
  the correct title and year.
- `legacy`: 2–4 paragraphs: how the person is remembered, in their own country and elsewhere, and
  where memory and history disagree.
- `didYouKnow`: short, surprising but well-documented facts.

## Before you finish

1. Run `python3 tools/people-check.py <id>` from the `ww2-chronicle` folder and fix every problem
   it reports (valid JSON; `en` and `tr` with the same keys and the same number of entries in every
   list; every `war[].month` in `months`; every `sourceIds` entry present in `sources`).
2. Read your Turkish once more as a Turkish reader would: natural sentences, correct suffixes,
   no English left untranslated.
3. In your final message, report: the word count of the English sections, how many quotations you
   confirmed online (with their URLs), anything you could not confirm and left out, and any point
   where reputable historians disagree that the reader should know about.
