/* =====================================================================
   films/f1941.js · THE SECOND WORLD WAR, MONTH BY MONTH · film scripts
   January–December 1941: the desert war, Lend-Lease, the Balkans, Crete, Barbarossa, Moscow, Pearl Harbor.
   Format: SPEC §9.3 (shots, sub, cap, look, trans); speaker labels §9.4;
   scenes, flags and landmarks §9.5; map params §9.6 with gazetteer §8.3.
   Quotations follow SPEC Appendix A or are documented (see the film notes);
   everything else is narration. The engine appends its own end card.
   ===================================================================== */
window.WW2FILMS = window.WW2FILMS || {};
(function (F) {
  'use strict';

  /* ---- JANUARY 1941 · Bardia, the Four Freedoms, H.R. 1776, Tobruk ----- */
  F["1941-01"] = { shots: [
    { s: "title", d: 4, p: { t: { en: "JANUARY 1941", tr: "OCAK 1941" },
                             subT: { en: "Four Freedoms", tr: "Dört Özgürlük" } } },

    { s: "desert", d: 10, trans: "dissolve",
      p: { tanks: 3, trucks: 2, dust: true, wire: true, guns: 2 },
      cap: { en: "BARDIA · LIBYA · 3 JANUARY 1941", tr: "BARDİA · LİBYA · 3 OCAK 1941" },
      sub: [
        [.03, { en: "At dawn on 3 January, Australian infantry and British tanks storm Bardia.",
                tr: "3 Ocak şafağında Avustralya piyadesi ve İngiliz tankları Bardia’ya saldırır." }],
        [.50, { en: "The fortress falls in three days; tens of thousands of Italians surrender.",
                tr: "Kale üç günde düşer; on binlerce İtalyan teslim olur." }]
      ] },

    { s: "conf", d: 12, trans: "wipe",
      p: { n: 8, standing: true, flags: ["us"], mood: "formal", room: "palace" },
      cap: { en: "CONGRESS · WASHINGTON · 6 JANUARY 1941", tr: "KONGRE · WASHINGTON · 6 OCAK 1941" },
      sub: [
        [.02, { en: "On 6 January, Roosevelt names four freedoms.",
                tr: "6 Ocak’ta Roosevelt dört özgürlüğü sayar." }],
        [.24, { en: "ROOSEVELT: “…freedom of speech and expression… freedom of every person to worship God in his own way…”",
                tr: "ROOSEVELT: “…konuşma ve ifade özgürlüğü… herkesin Tanrı’ya kendi yolunca ibadet etme özgürlüğü…”" }],
        [.70, { en: "ROOSEVELT: “…freedom from want… freedom from fear…”",
                tr: "ROOSEVELT: “…yoksunluktan kurtulma özgürlüğü… korkudan kurtulma özgürlüğü…”" }]
      ] },

    { s: "noir", d: 9, trans: "cut",
      p: { desk: true, lamp: true, papers: true, typewriter: true, figure: true },
      cap: { en: "WASHINGTON · 10 JANUARY 1941", tr: "WASHINGTON · 10 OCAK 1941" },
      sub: [
        [.03, { en: "On 10 January, the Lend-Lease bill goes to Congress.",
                tr: "10 Ocak’ta Ödünç Verme ve Kiralama (Lend-Lease) tasarısı Kongre’ye sunulur." }],
        [.50, { en: "Its number, H.R. 1776, recalls the year of American independence.",
                tr: "Numarası H.R. 1776’dır; Amerikan bağımsızlığının yılı." }]
      ] },

    { s: "naval", d: 9, trans: "cut",
      p: { ships: 3, types: ["carrier", "warship", "warship"], skyMode: "day", planes: 4, flash: true, burnIdx: 0 },
      cap: { en: "OFF MALTA · 10 JANUARY 1941", tr: "MALTA AÇIKLARI · 10 OCAK 1941" },
      sub: [
        [.03, { en: "German dive-bombers, newly arrived in Sicily, hit the carrier Illustrious.",
                tr: "Sicilya’ya yeni gelen Alman pike bombardıman uçakları, Illustrious’ı vurur." }],
        [.50, { en: "Burning, she limps into Malta. The Luftwaffe has come to the Mediterranean.",
                tr: "Yanan gemi Malta’ya sığınır. Luftwaffe Akdeniz’e gelmiştir." }]
      ] },

    { s: "map", d: 11, trans: "wipe",
      p: { region: "med",
           title: { en: "THE DESERT WAR · JANUARY 1941", tr: "ÇÖL SAVAŞI · OCAK 1941" },
           ink: "axis_1940_07",
           labels: ["bardia", "tobruk", "benghazi", "alexandria",
                    { at: [22.64, 32.77], t: { en: "Derna", tr: "Derne" } }],
           arrows: [
             { from: "sidi_barrani", to: "bardia", side: "allied" },
             { from: "bardia", to: "tobruk", side: "allied" },
             { from: "tobruk", to: [22.64, 32.77], side: "allied" }
           ],
           countries: ["libya", "egypt"] },
      sub: [
        [.02, { en: "Tobruk, the next Italian stronghold, falls on 22 January.",
                tr: "Sıradaki İtalyan kalesi Tobruk 22 Ocak’ta düşer." }],
        [.36, { en: "Its harbour will be a prize both sides fight for.",
                tr: "Limanı, iki tarafın da uğruna savaşacağı bir ganimet olacaktır." }],
        [.68, { en: "By month’s end, O’Connor’s men are pushing on to Derna.",
                tr: "Ay sonunda O’Connor’ın askerleri Derne’ye ilerlemektedir." }]
      ] }
  ] };
})(window.WW2FILMS);
