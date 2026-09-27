/* Month films, 1943 — FILMS-B.
   Data only; js/cinema.js plays them (SPEC §9.3). Each film is a title card
   followed by 4–6 scene shots. Subtitles narrate with dates and numbers;
   documented speech carries an upper-case speaker head (SPEC §9.4).
   Quotation sources are noted in comments beside each quoted line. */
window.WW2FILMS = window.WW2FILMS || {};
(function (F) {

/* ---------------------------------------------------------------- JANUARY 1943 */
F["1943-01"] = { shots: [
  { s: "title", d: 3.6, p: { t: { en: "JANUARY 1943", tr: "OCAK 1943" },
                             subT: { en: "Unconditional", tr: "Kayıtsız Şartsız" } } },
  { s: "conf", d: 11,
    p: { n: 4, flags: ["us", "uk"], mood: "formal", room: "palace" },
    cap: { en: "CASABLANCA · 14–24 JANUARY 1943", tr: "KAZABLANKA · 14–24 OCAK 1943" },
    sub: [
      [.04, { en: "At Casablanca, Roosevelt and Churchill decide that Sicily comes next.",
              tr: "Kazablanka’da Roosevelt ve Churchill, sırada Sicilya olduğuna karar verir." }],
      [.4, { en: "On 24 January, Roosevelt states the Allied terms.",
             tr: "24 Ocak’ta Roosevelt Müttefik şartlarını açıklar." }],
      // Roosevelt, press conference at Casablanca, 24 January 1943 (SPEC Appendix A).
      [.7, { en: "ROOSEVELT: “…unconditional surrender…”",
             tr: "ROOSEVELT: “…kayıtsız şartsız teslim…”" }]
    ] },
  { s: "map", d: 10,
    p: { region: "east",
         title: { en: "THE TIDE TURNS · JANUARY 1943", tr: "DÖNÜM · OCAK 1943" },
         arrows: [{ from: [43.2, 47.8], to: "rostov", via: [[41.5, 47.3]], side: "allied" },
                  { from: [43.9, 44.0], to: "krasnodar", side: "axis" }],
         stains: [{ at: "stalingrad", km: 30 }],
         labels: ["leningrad", "lake_ladoga", "stalingrad", "rostov", "krasnodar",
                  { at: [31.05, 59.95], t: { en: "Shlisselburg", tr: "Şlisselburg" } }],
         rivers: ["don", "volga"] },
    sub: [
      [.05, { en: "On 18 January, the Red Army opens a narrow land corridor to besieged Leningrad.",
              tr: "18 Ocak’ta Kızıl Ordu, kuşatılmış Leningrad’a dar bir kara koridoru açar." }],
      [.48, { en: "In the south, the Germans pull out of the Caucasus as the Stalingrad pocket is crushed.",
              tr: "Güneyde Almanlar Kafkasya’dan çekilirken Stalingrad çemberi ezilir." }]
    ] },
  { s: "ruins", d: 10,
    p: { skyMode: "dawn", snow: true, smoke: true, n: 3, landmark: "stalingrad" },
    cap: { en: "STALINGRAD · 31 JANUARY 1943", tr: "STALİNGRAD · 31 OCAK 1943" },
    sub: [
      [.05, { en: "Hitler promotes Paulus to field marshal. No German field marshal has ever surrendered.",
              tr: "Hitler Paulus’u mareşal yapar. O güne dek hiçbir Alman mareşali teslim olmamıştır." }],
      [.5, { en: "On 31 January, in the cellar of a ruined department store, Paulus surrenders.",
             tr: "31 Ocak’ta, yıkık bir mağazanın bodrumunda Paulus teslim olur." }]
    ] },
  { s: "train", d: 8,
    p: { kind: "passenger", dir: -1 },
    cap: { en: "YENICE STATION, NEAR ADANA · 30 JANUARY 1943", tr: "YENİCE İSTASYONU, ADANA · 30 OCAK 1943" },
    sub: [
      [.05, { en: "Churchill flies to Adana to meet President İnönü.",
              tr: "Churchill, Cumhurbaşkanı İnönü ile görüşmek için Adana’ya uçar." }],
      [.45, { en: "At Yenice station, they talk for two days in İnönü’s train.",
              tr: "Yenice istasyonunda, İnönü’nün treninde iki gün görüşürler." }]
    ] },
  { s: "conf", d: 10,
    p: { n: 6, flags: ["uk", "tr"], mood: "formal", room: "train" },
    cap: { en: "THE ADANA CONFERENCE · 30–31 JANUARY 1943", tr: "ADANA KONFERANSI · 30–31 OCAK 1943" },
    sub: [
      [.05, { en: "Churchill hopes to bring Türkiye into the war. İnönü asks for arms and guarantees.",
              tr: "Churchill, Türkiye’yi savaşa sokmayı umar. İnönü silah ve güvence ister." }],
      [.5, { en: "Britain promises weapons. Türkiye stays out of the war, and nothing is signed.",
             tr: "İngiltere silah sözü verir. Türkiye savaş dışı kalır; hiçbir şey imzalanmaz." }]
    ] }
] };

/* --------------------------------------------------------------- FEBRUARY 1943 */
F["1943-02"] = { shots: [
  { s: "title", d: 3.6, p: { t: { en: "FEBRUARY 1943", tr: "ŞUBAT 1943" },
                             subT: { en: "The White Rose", tr: "Beyaz Gül" } } },
  { s: "march", d: 10, look: "winter",
    p: { n: 14, mood: "prisoners", snow: true, dir: -1 },
    cap: { en: "STALINGRAD · 2 FEBRUARY 1943", tr: "STALİNGRAD · 2 ŞUBAT 1943" },
    sub: [
      [.05, { en: "On 2 February, the last Germans in the northern pocket surrender. The battle is over.",
              tr: "2 Şubat’ta kuzey çemberindeki son Almanlar da teslim olur. Muharebe sona ermiştir." }],
      [.5, { en: "About 91,000 prisoners march into captivity. Only some 5,000–6,000 will ever come home.",
             tr: "Yaklaşık 91.000 esir yola çıkar. Aralarından yalnızca 5.000–6.000 kişi evine dönebilecek." }]
    ] },
  { s: "map", d: 7,
    p: { region: "east",
         title: { en: "THE SOVIET WINTER OFFENSIVE · FEBRUARY 1943", tr: "SOVYET KIŞ TAARRUZU · ŞUBAT 1943" },
         arrows: [{ from: [38.4, 51.9], to: "kursk", side: "allied" },
                  { from: [37.9, 50.2], to: "kharkiv", side: "allied" },
                  { from: [41.2, 47.4], to: "rostov", side: "allied" }],
         labels: ["kursk", "kharkiv", "rostov", "belgorod", "stalingrad"],
         rivers: ["don", "donets"] },
    sub: [
      [.05, { en: "The Red Army rolls west. It frees Kursk on 8 February, Rostov on the 14th, Kharkiv on the 16th.",
              tr: "Kızıl Ordu batıya ilerler; 8 Şubat’ta Kursk’u, 14’ünde Rostov’u, 16’sında Harkov’u kurtarır." }]
    ] },
  { s: "radio", d: 9, look: "noir",
    p: { mic: true, square: true },
    cap: { en: "SPORTPALAST, BERLIN · 18 FEBRUARY 1943", tr: "SPORTPALAST, BERLİN · 18 ŞUBAT 1943" },
    sub: [
      [.05, { en: "Before a hand-picked crowd in Berlin, Goebbels demands the nation’s last reserves.",
              tr: "Goebbels, Berlin’de özenle seçilmiş bir kalabalığın önünde ulusun son gücünü ister." }],
      // Goebbels, Sportpalast speech, 18 February 1943 (SPEC Appendix A).
      [.52, { en: "GOEBBELS: “Do you want total war?”",
              tr: "GOEBBELS: “Topyekûn savaş istiyor musunuz?”" }],
      [.76, { en: "The hall roars its answer.",
              tr: "Salon gürleyerek yanıt verir." }]
    ] },
  { s: "noir", d: 10.5,
    p: { desk: true, lamp: true, papers: true, typewriter: true, figure: true },
    cap: { en: "UNIVERSITY OF MUNICH · 18 FEBRUARY 1943", tr: "MÜNİH ÜNİVERSİTESİ · 18 ŞUBAT 1943" },
    sub: [
      [.04, { en: "Hans and Sophie Scholl of the White Rose scatter anti-Nazi leaflets at their university.",
              tr: "Beyaz Gül’den Hans ve Sophie Scholl, üniversitelerinde Nazi karşıtı bildiriler saçar." }],
      [.48, { en: "Arrested with their friend Christoph Probst, they are tried and beheaded on 22 February.",
              tr: "Arkadaşları Christoph Probst’la birlikte yargılanıp 22 Şubat’ta idam edilirler." }]
    ] },
  { s: "memorial", d: 12,
    p: { candles: 3, stone: true, wreath: true, names: ["SOPHIE SCHOLL", "HANS SCHOLL", "CHRISTOPH PROBST"] },
    cap: { en: "MUNICH · 22 FEBRUARY 1943", tr: "MÜNİH · 22 ŞUBAT 1943" },
    sub: [
      // Sophie Scholl's words as recorded by her cellmate Else Gebel (letter to the family, 1945).
      [.04, { en: "SOPHIE SCHOLL, as her cellmate recalled: “Such a fine, sunny day, and I have to go…”",
              tr: "SOPHIE SCHOLL, hücre arkadaşına göre: “Böyle güzel, güneşli bir gün ve ben gitmek zorundayım…”" }],
      [.44, { en: "SOPHIE SCHOLL: “…what does my death matter, if through us thousands of people are awakened and stirred to action?”",
              tr: "SOPHIE SCHOLL: “…bizim sayemizde binlerce insan uyanır ve harekete geçerse, benim ölümümün ne önemi var?”" }]
    ] },
  { s: "desert", d: 9.5,
    p: { tanks: 5, guns: 2, dust: true },
    cap: { en: "KASSERINE PASS, TUNISIA · 19–22 FEBRUARY 1943", tr: "KASSERİN GEÇİDİ, TUNUS · 19–22 ŞUBAT 1943" },
    sub: [
      [.05, { en: "In Tunisia, Rommel strikes the green American troops and breaks through at Kasserine.",
              tr: "Tunus’ta Rommel deneyimsiz Amerikalılara saldırır ve Kasserin’de cepheyi yarar." }],
      [.5, { en: "The Allies rush in reinforcements and hold. The US Army learns fast from its first defeat.",
             tr: "Müttefikler takviye yetiştirip tutunur. ABD ordusu ilk yenilgisinden hızla ders çıkarır." }]
    ] }
] };

})(window.WW2FILMS);
