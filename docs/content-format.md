# Writing the month pages

Each year page (`1914.html` … `1918.html`) is generated from a content file (`content/1914.js` … `content/1918.js`) by `tools/build.js`. A content file is a CommonJS module that exports one object. **Every text field is a pair `[English, Turkish]`.** The site shows one language at a time, and the reader switches with the EN/TR button.

The reference is **June 1914 in `content/1914.js`**. Match its depth, tone and bilingual quality.

## Year object

```js
module.exports = {
  year: 1915,
  title: ["1915 — …", "1915 — …"],          // page heading
  lede:  ["one-sentence summary of the year", "…"],
  intro: [["para", "para", "para"], ["paragraf", "paragraf", "paragraf"]],   // 3 paragraphs
  glance: [ { v: "≈500,000", l: ["label", "etiket"] }, … ],                  // exactly 4 key figures for the year
  months: [ /* one object per month, in order */ ]
};
```

## Month object

| field | contents |
|---|---|
| `id` | `"1915-03"`, the same id as the month's film (1918's file also has `"aftermath"`). |
| `name` | `["March 1915", "Mart 1915"]` |
| `title` | `["The Straits Hold", "Boğaz Geçilmez"]`, the same title as the film (see `docs/month-plan.md`). |
| `lede` | One or two sentences summing up the month. |
| `narrative` | `[[en paragraphs…], [tr paragraphs…]]`. **This is the heart of the page: "very, very detailed", as the user asked.** Write 8–11 paragraphs (≈ 800–1,200 English words), with the same number of paragraphs in both languages. Tell the month's story in chronological or thematic order. Cover every major front that month (West, East, Italy, the Balkans, the sea, the air, the home fronts) and give the Ottoman fronts real weight. Give dates, names, places and numbers (as ranges where the sources disagree). Explain *why* things happened and what they meant. Plain, vivid, easy-to-understand language: explain every term the first time it appears. |
| `diary` | 6–12 entries laid out like the British Army's war-diary form (Army Form C. 2118): `{ d: "18 Mar", h: "11.50", p: [place, yer], e: [summary of events, olayların özeti], r: [remarks, açıklamalar] }`. `h` (hour) and `r` may be `""` / `["", ""]`. Use `r` for reliability notes ("Time varies by account", "Figure disputed"). |
| `ottoman` | `{ t: [heading, başlık], p: [[en…], [tr…]] }`: 2–4 paragraphs on the Ottoman front or home front that month. In months with major Ottoman events, this box adds context and does not repeat the narrative. |
| `voices` | 2–4 historians' views: `{ who, work, k: "quote" \| "para", q: [en, tr], rel?, src? }`. `k: "quote"` only for words you are confident are verbatim from the named work; otherwise `"para"` (a paraphrase of the historian's argument). Draw on known historians: Strachan, Clark, MacMillan, Keegan, Stevenson, Sheffield, Philpott, Horne, McMeekin, Rogan, Erickson, Aksakal, Ulrichsen, Macleod, Travers, Prior & Wilson, Watson, Herwig, Showalter, Tunstall, Afflerbach, Kramer, Hastings, Keçeci, İlber Ortaylı, Kemal Karpat… |
| `myths` | 0–3 items: `{ m: [myth], r: [the record], v: "false" \| "legend" \| "disputed" \| "partly" \| "true" }`. Take them from `research/myths.md` and the ✗ corrections in the year sheets. |
| `numbers` | 3–5 key figures for the month: `{ v: "215 kg", l: [label, etiket] }`. |
| `sources` | 4–8 short references: books with years, documents, archives. |

## İlber Ortaylı and Celâl Şengör

The user asked for the speeches and publications of İlber Ortaylı and Celâl Şengör. `research/perspectives.md` lists the Ortaylı items found so far, each with a reliability grade (PRIMARY / REPORTED / WEAK) and a check type (Q = wording returned verbatim by search, T = title or headline, S = summary only).

- Where an item fits a month (Enver 1914, Sarıkamış, Çanakkale, Kut …), add it to `voices` with `who: "İlber Ortaylı"`, `work` naming the venue and date, `rel` set to the grade, and `src` set to the URL.
  - Quote Turkish wording only for Q items: `k: "quote"`, with the original Turkish in the TR slot and a faithful English translation.
  - T and S items are paraphrases (`k: "para"`), and must say what kind of source they are, e.g. "In a 2016 Hürriyet column he argued…".
  - WEAK items must be labelled in the text ("a quotation circulated by a fan account, not verified").
- **No Şengör statement on the First World War has been verified.** Do not attribute any view about the war to him in the month pages. His views appear only on the Perspectives page, handled separately.

## Accuracy

- `research/y19xx.md` is authoritative. Apply every ✗ correction.
  - Items marked ⚠, [U] or unverified may be used as background, cautiously worded ("according to …", "about …").
  - Quotations marked LEGEND, disputed, or "do not script yet" must be presented as such, never as fact.
- Films and pages must agree: read the month's film in `js/films/19xx.js` if it exists, and follow `docs/month-plan.md`.
- **The Armenian deportations and massacres of 1915–16** must be covered in the relevant months (from April 1915 on). Use the research sheets' careful, sourced language:
  - state the facts: arrests, the deportation law, death marches, massacres, the scale estimated by historians;
  - note that the term "genocide" is used by most historians and many states and rejected by the Turkish state;
  - make no polemic either way.
- Balanced, non-nationalist history on every side.

## Turkish

Write natural, educated Turkish with full diacritics. Use Turkish historical names:

- Çanakkale, Arıburnu, Seddülbahir, Conkbayırı, Anafartalar
- Kût'ül-Amâre, Sarıkamış
- Kudüs, Şam, Halep, Bağdat, Basra, Medine, Mekke
- Viyana, Petersburg/Petrograd, Selanik, Varşova, Bükreş, Mondros, Sevr, Lozan

Use the Ottoman titles: Enver Paşa, Mustafa Kemal Bey/Paşa. Dates are written "18 Mart 1915".

## Check your file

`node -e "const c=require('./content/1915.js'); console.log(c.months.length)"` must run without errors. Then run `node tools/check-content.js content/1915.js`, which checks the structure and the language pairs.
