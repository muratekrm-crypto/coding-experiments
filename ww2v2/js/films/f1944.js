/* WW2 Chronicle — month films for 1944 (twelve films, 1944-01 … 1944-12).
   Film scripts for the cinema engine: scene names and params follow the
   SPEC.md scene registry only. Speech and quoted documents carry an
   ALL-CAPS speaker head in both languages; everything else is narration.
   Figures are given as scholarly ranges where they are contested. */
window.WW2FILMS = window.WW2FILMS || {};
(function (F) {

/* ---------------------------------------------------------------- JANUARY */
F["1944-01"] = { shots: [
  { s: "title", d: 3.6, p: {
      t:    { en: "JANUARY 1944", tr: "OCAK 1944" },
      subT: { en: "Leningrad Breathes Again", tr: "Leningrad Yeniden Nefes Alıyor" } } },
  { s: "city", d: 11, p: { skyMode: "night", snow: 1, burn: 1, searchlights: 1, landmark: "none" },
    sub: [
      [0.04, { en: "Leningrad, January 1944. The siege that began in September 1941 is not over; German guns still shell the city.",
               tr: "Leningrad, Ocak 1944. Eylül 1941’de başlayan kuşatma sürüyor; Alman topları şehri hâlâ dövüyor." }],
      [0.52, { en: "Between 800,000 and 1.1 million of its civilians have died, most of them of hunger.",
               tr: "Sivillerinden 800.000 ile 1,1 milyon arasında insan ölmüştür; çoğu açlıktan." }]
    ] },
  { s: "city", d: 10, p: { skyMode: "night", snow: 1, lights: 2, fireworks: 1, crowd: 1, landmark: "none" },
    sub: [
      [0.04, { en: "On 14 January the Red Army attacks. On the 27th the siege is declared lifted — after 872 days.",
               tr: "Kızıl Ordu 14 Ocak’ta taarruza geçer. 27 Ocak’ta kuşatmanın kalktığı ilan edilir — 872 gün sonra." }],
      [0.52, { en: "That evening 324 guns fire 24 salvos over the Neva. Leningraders pour into the snowy streets.",
               tr: "O akşam 324 top Neva üzerinde 24 salvo atar. Leningradlılar karlı sokaklara dökülür." }]
    ] },
  { s: "landing", d: 10, p: { night: 1, craft: 6 },
    sub: [
      [0.04, { en: "22 January. At Anzio, behind the German line in Italy, 36,000 Allied troops are ashore by nightfall, almost unopposed.",
               tr: "22 Ocak. İtalya’da Alman hattının gerisindeki Anzio’ya akşama dek 36.000 Müttefik askeri neredeyse direnişsiz çıkar." }],
      [0.54, { en: "But the beachhead digs in instead of striking inland — and Kesselring rings it with divisions.",
               tr: "Ama çıkarma bölgesi içeri atılacağına mevzilenir — Kesselring de çevresini tümenlerle kuşatır." }]
    ] },
  { s: "winter", d: 11, p: { n: 7, tanks: 3, blizzard: 1, dir: 1, rifles: 1 },
    sub: [
      [0.04, { en: "28 January. In a Ukrainian blizzard two Soviet fronts close a ring at Korsun. Nearly 60,000 German troops are trapped.",
               tr: "28 Ocak. Bir Ukrayna tipisinde iki Sovyet cephesi Korsun’da çemberi kapatır. 60.000’e yakın Alman askeri kıstırılır." }],
      [0.56, { en: "Only part of them will fight their way out, through the snow, in February.",
               tr: "Şubat’ta bunların ancak bir kısmı karların içinden savaşarak çemberi yarabilecek." }]
    ] }
] };

})(window.WW2FILMS);
