# WW2 Chronicle — Content & Research Guide (for research/writing agents)

This project is a bilingual (English / Turkish) website that explains the Second World War
**month by month**, from September 1939 to September 1945, plus a Prologue (1919 – August 1939)
and an Epilogue (aftermath). Every month also gets a short animated film (see `FILM_KITS.md`).

Readers are general audiences (students, curious adults) in Turkey and abroad. The text must be
**very detailed but easy to understand**: short, clear sentences, every technical term explained
the first time it appears, no jargon walls, no purple prose.

---------------------------------------------------------------------------------------------------

## 1. Research rules (non-negotiable)

1. **Verify every fact you write** (dates, numbers, names, places, who said what) with the
   `WebSearch` tool. Load it first with `ToolSearch` (`select:WebSearch`). Note: `WebFetch` is
   blocked for most sites in this environment; rely on `WebSearch` result summaries. Prefer
   reputable sources: academic/university pages, museums and archives (IWM, National WWII Museum,
   USHMM Holocaust Encyclopedia, Yad Vashem, US Army Center of Military History, Naval History and
   Heritage Command, UK National Archives, Bundesarchiv, Avalon Project, Churchill Archive/
   International Churchill Society, FDR Library, Truman Library, Britannica, History.com as a last
   resort), newspapers of record, and published works of **known historians**.
2. **Cross-check** anything important with at least two independent sources. When sources disagree
   (e.g., casualty figures), give a range and say that estimates vary.
3. **Never invent quotations.** A quotation may be used only if you found it attributed in reliable
   sources, with the date/context. Speeches, broadcasts, official documents, diaries and memoirs
   are good. If wording differs between translations, use the most standard English wording and
   note "(translation)" in `context` where relevant.
4. **Historians' views:** paraphrase interpretations from real works of known historians (e.g.
   Antony Beevor, Max Hastings, Richard Overy, Gerhard L. Weinberg, Ian Kershaw, Richard J. Evans,
   Andrew Roberts, John Keegan, Martin Gilbert, Timothy Snyder, David Glantz, Rana Mitter,
   Ian W. Toll, Rick Atkinson, Adam Tooze, Evan Mawdsley, Richard B. Frank, Tsuyoshi Hasegawa,
   Laurence Rees, Catherine Merridale, Christopher Browning, Raul Hilberg, Saul Friedländer,
   Norman Davies, Williamson Murray & Allan R. Millett, Phillips O'Brien, Paul Kennedy, Keith Lowe,
   Stephen Kotkin, Robert Service, John W. Dower, Herbert Bix, Edward Drea, Jonathan Fenby,
   Winston Churchill's own memoir-history, Chester Wilmot, B. H. Liddell Hart, A. J. P. Taylor, …).
   Do not put words in their mouths: use "X argues that…" only when your searches confirm that this
   is indeed the argument of that work. No invented page numbers.
5. **Turkish perspective:** for every month, write what happened in/for **Turkey** (neutrality
   diplomacy under İsmet İnönü, treaties, trade such as chromite, economy, bread rationing,
   Varlık Vergisi, earthquakes along the North Anatolian Fault, espionage in Ankara/Istanbul,
   refugees and rescue, the Straits, relations with Britain, Germany and the USSR, etc.). If the
   month was quiet for Turkey, say briefly what the general situation was and connect it to the
   month's events (e.g., how Ankara read the news).
   **Search specifically for the views of İlber Ortaylı and Celal Şengör** relevant to your months
   (e.g. `İlber Ortaylı İkinci Dünya Savaşı İnönü`, `İlber Ortaylı Stalingrad`, `Celal Şengör Hitler`,
   `Celal Şengör İkinci Dünya Savaşı`, `Celal Şengör Kuzey Anadolu Fayı 1939 Erzincan`, `Ortaylı Varlık
   Vergisi`, etc.). Include their views in `historians` **only** when you actually found them in
   sources (interviews, columns, books, lectures reported by the press). Never fabricate their words.
6. Balance and sensitivity: be factual and humane. Name crimes plainly (the Holocaust, Nanjing,
   Katyn, the Bengal famine, the bombing of cities, mass rapes, forced labour, deportations),
   whoever committed them. No glorification of any regime or army. Use numbers carefully.
7. Log **every source you relied on** (see §4). Target **at least 18 distinct sources per month**
   (web pages you saw in search results and relied on, plus books/scholarly works you are certain
   exist). Quality over quantity, but we need breadth: the whole project must exceed 1,000 sources.

---------------------------------------------------------------------------------------------------

## 2. Month file format

Write one file per month: `ww2-chronicle/data/months/YYYY-MM.json` (UTF-8, valid JSON, no comments,
no trailing commas). Validate each file with `python3 -m json.tool FILE > /dev/null`.

```json
{
  "id": "1939-09",
  "year": 1939,
  "month": 9,
  "theaters": ["europe-east", "atlantic", "diplomacy", "home-front"],
  "en": {
    "title": "Poland Falls, Europe Goes to War",
    "dek": "One-sentence standfirst (max ~30 words) that tells the reader what this month was about.",
    "summary": ["Paragraph 1 …", "Paragraph 2 …"],
    "keyDates": [
      { "date": "1939-09-01", "text": "04:45 — German forces invade Poland; the battleship Schleswig-Holstein opens fire on the Westerplatte depot in Danzig." }
    ],
    "sections": [
      { "theater": "europe-east", "heading": "The Destruction of Poland", "paragraphs": ["…", "…", "…"] }
    ],
    "turkey": { "heading": "Turkey: …", "paragraphs": ["…", "…"] },
    "voices": [
      { "quote": "…exact words…", "speaker": "Neville Chamberlain", "role": "British Prime Minister",
        "date": "1939-09-03", "context": "Radio broadcast from 10 Downing Street, 11:15 a.m.",
        "sourceIds": ["g01-004"] }
    ],
    "historians": [
      { "historian": "Richard J. Evans", "work": "The Third Reich at War (2008)",
        "point": "Paraphrase of the interpretation relevant to this month.", "sourceIds": ["g01-021"] }
    ],
    "numbers": [ { "value": "≈ 1.5 million", "label": "German soldiers who invaded Poland" } ],
    "whyItMatters": "One paragraph on the month's significance for the course of the war."
  },
  "tr": { "…": "exactly the same keys and the same number of items, written in natural Turkish" },
  "sourceIds": ["g01-001", "g01-002", "…every source used for this month…"]
}
```

### Theater tags (use these ids for `theaters` and `sections[].theater`)
`europe-west`, `europe-east`, `europe-north`, `balkans`, `mediterranean`, `africa`, `middle-east`,
`atlantic`, `air-war`, `pacific`, `china`, `southeast-asia`, `diplomacy`, `home-front`,
`holocaust`, `resistance`, `science-tech`, `turkey`.

### Size and depth targets (per month, per language)
- `summary`: 2 paragraphs, 180–300 words together.
- `keyDates`: 15–35 entries, strictly chronological, ISO dates (`YYYY-MM-DD`; use `YYYY-MM` only if
  the day is truly unknown). Each entry 1–2 sentences, concrete (who, what, where; numbers if known).
- `sections`: 5–8 sections covering **every active theater that month** (fronts, sea, air,
  diplomacy, occupation & Holocaust, home fronts, science/intelligence when relevant). Each section
  3–5 paragraphs of 70–160 words. **Total for sections: at least 1,800 words.** Explain causes,
  decisions, the people involved, what happened on the ground, and consequences.
- `turkey`: 2–4 paragraphs.
- `voices`: 3–6 verified quotations (see rule 3).
- `historians`: 2–4 entries (include Ortaylı/Şengör when genuinely relevant and sourced).
- `numbers`: 4–8 key figures (forces, losses, production, tonnage sunk, refugees…). Use "≈" and
  ranges honestly.
- `whyItMatters`: 80–150 words.

### Writing style — English
Clear, vivid, precise. Explain terms ("*Blitzkrieg* — 'lightning war', the German method of…").
Give dates in the text as "1 September". Use metric first with imperial if useful. Avoid clichés.

### Writing style — Turkish
Write natural, fluent, correct Turkish (not word-for-word translation). Use Turkish date style
("1 Eylül 1939"), Turkish place-name forms where standard (Varşova, Moskova, Londra, Viyana,
Prag, Roma, Atina, Belgrad, Bükreş, Budapeşte, Kopenhag, Brüksel, Lahey, Hiroşima, Nankin,
Kırım, Sivastopol, Kafkasya, Bakü, Harkov, Singapur, Normandiya, Cezayir, Tunus, Trablusgarp).
Keep proper nouns of people in their usual Turkish spelling (Hitler, Churchill, Stalin,
Roosevelt, Mussolini, de Gaulle, Göring, Himmler, Montgomery, Eisenhower, MacArthur, Tojo).
Quotations are translated faithfully; keep the meaning exact.

Terminology (use consistently):
| English | Türkçe |
|---|---|
| the Axis | Mihver Devletleri (Mihver) |
| the Allies | Müttefikler |
| Western Front / Eastern Front | Batı Cephesi / Doğu Cephesi |
| Operation Barbarossa | Barbarossa Harekâtı |
| Blitzkrieg | Blitzkrieg (yıldırım savaşı) |
| Phoney War | Garip Savaş (Oturan Savaş) |
| Battle of Britain / the Blitz | Britanya Muharebesi / Blitz (Londra bombardımanları) |
| Battle of the Atlantic | Atlantik Muharebesi |
| U-boat | U-botu (Alman denizaltısı) |
| Red Army | Kızıl Ordu |
| Royal Air Force | Kraliyet Hava Kuvvetleri (RAF) |
| Lend-Lease | Ödünç Verme ve Kiralama Yasası (Lend-Lease) |
| unconditional surrender | kayıtsız şartsız teslimiyet |
| Free French / Vichy France | Özgür Fransızlar / Vichy Fransası |
| the Holocaust | Holokost (Yahudi Soykırımı) |
| concentration camp / extermination camp | toplama kampı / imha kampı |
| Einsatzgruppen | Einsatzgruppen (SS ölüm mangaları) |
| Final Solution | "Nihai Çözüm" |
| ghetto | getto |
| D-Day / Normandy landings | D-Günü / Normandiya Çıkarması |
| Siege of Leningrad | Leningrad Kuşatması |
| Pearl Harbor attack | Pearl Harbor Baskını |
| Manhattan Project | Manhattan Projesi |
| armistice / ceasefire | mütareke / ateşkes |
| non-aggression pact | saldırmazlık paktı |
| Tripartite Pact | Üçlü Pakt |
| Atlantic Charter | Atlantik Bildirisi |
| United Nations | Birleşmiş Milletler |
| National Chief (İnönü) | Millî Şef |
| Capital Tax (1942) | Varlık Vergisi |
| Anglo-French-Turkish Treaty (19 Oct 1939) | Türk-İngiliz-Fransız Üçlü İttifak Antlaşması |
| Turkish-German Friendship Treaty (18 Jun 1941) | Türk-Alman Dostluk ve Saldırmazlık Antlaşması |
| Adana Conference (Jan 1943) | Adana Görüşmesi |
| Montreux Convention | Montrö Boğazlar Sözleşmesi |

---------------------------------------------------------------------------------------------------

## 3. Film brief (one per month)

Also write `ww2-chronicle/data/films/YYYY-MM.json` following `FILM_KITS.md`.

---------------------------------------------------------------------------------------------------

## 4. Source log

Write `ww2-chronicle/data/sources/<AGENT_CODE>.json` — a JSON array. One object per distinct source:

```json
{ "id": "g01-001", "type": "web", "title": "Invasion of Poland, Fall 1939",
  "author": "United States Holocaust Memorial Museum", "publisher": "Holocaust Encyclopedia",
  "year": "", "url": "https://encyclopedia.ushmm.org/content/en/article/invasion-of-poland-fall-1939",
  "months": ["1939-09"], "note": "Dates of invasion, Soviet invasion 17 Sept, losses." }
```

- `type`: `web` | `book` | `article` | `document` | `archive` | `speech` | `memoir` | `video`.
- For books: `author`, `title`, `publisher`, `year`; `url` may be empty.
- IDs: `<agent code>-<3 digits>`, unique within your file. Reuse the same id when a source serves
  several months (add the month to `months`).
- Only list sources you actually used or verified. URLs must come from real search results.
- Keep the file valid JSON at all times (rewrite the whole file, then validate).

---------------------------------------------------------------------------------------------------

## 5. Final check before you finish
- Every file validates as JSON; `en` and `tr` have identical structure and item counts.
- All `sourceIds` exist in your source log.
- Dates in `keyDates` are in order and inside the month (except clearly marked context).
- Re-read your own text once, specifically hunting for factual errors and awkward Turkish.
- In your final reply, report: files written, word counts (EN/TR) per month, number of sources,
  and any facts that remained uncertain.
