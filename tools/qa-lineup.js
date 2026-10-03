/* QA film "qa-lineup": every kind of figure in every kind of light, for judging figure styles.
   Not part of the site. Render with tools/render-frames.js --extra tools/qa-lineup.js qa-lineup:1.N@b1+2 */
Object.assign(GW.SPEAKERS, {
  qaPasha: ["Pasha", "Paşa"], qaOfficer: ["Officer", "Subay"], qaKaiser: ["Kaiser", "Kayzer"], qaLenin: ["Speaker", "Hatip"],
  qaBey: ["Bey", "Bey"], qaSgt: ["Sergeant", "Çavuş"]
});
GW.film("qa-lineup", {
  title: ["Figure lineup", "Figür dizisi"], date: ["QA", "QA"], mood: "night",
  topics: [{
    title: ["Lineup", "Dizi"],
    shots: [
      { set: "hall", mood: "amber", o: { kind: "office", style: "ottoman" }, cam: { m: "still" },
        cast: [
          { id: "qaPasha", k: "pasha", x: 560, face: 1, mus: "brush" },
          { id: "min", k: "minister", side: "tr", x: 820, face: -1, act: "sit" },
          { id: "ger", k: "officer", side: "de", yr: 1915, hat: "pickel", x: 1180, face: -1, mus: "kaiser" },
          { id: "clk", k: "clerk", x: 1380, face: -1, paper: true, act: "read" }],
        beats: [{ who: "nar", say: ["An Ottoman ministry office, lit by a lamp.", "Lambayla aydınlanan bir Osmanlı nezareti odası."] },
                { who: "qaPasha", say: ["We shall march before the snows close the passes.", "Kar geçitleri kapatmadan yürüyeceğiz."] }] },
      { set: "trench", mood: "night", o: { flares: 1 }, cam: { m: "still" },
        cast: [
          { id: "s1", k: "soldier", side: "uk", yr: 1916, x: 380, act: "aim" },
          { id: "s2", k: "soldier", side: "uk", yr: 1916, x: 600, act: "sit" },
          { id: "qaOfficer", k: "officer", side: "uk", hat: "peak", mus: "walrus", x: 860, face: -1, binoc: true },
          { id: "s3", k: "soldier", side: "uk", yr: 1916, x: 1100, act: "look", binoc: true },
          { id: "s4", k: "soldier", side: "uk", yr: 1916, x: 1320, act: "dead" }],
        beats: [{ who: "nar", say: ["A front-line trench at night, under a star shell.", "Bir işaret fişeği altında gece cephe hattı."] },
                { who: "qaOfficer", say: ["Stand to. They will come at dawn.", "Hazır olun. Şafakta gelecekler."] }] },
      { set: "desert", mood: "desert", o: { palms: true }, cam: { m: "still" },
        cast: [
          { id: "t1", k: "soldier", side: "tr", x: 300, act: "march" },
          { id: "t2", k: "soldier", side: "tr", x: 440, act: "march" },
          { id: "ar", k: "arab", x: 700 },
          { id: "cm", k: "camel", x: 980, hat: "keffiyeh" },
          { id: "qaBey", k: "officer", side: "tr", x: 1300, face: -1, act: "point" }],
        beats: [{ who: "nar", say: ["Ottoman infantry and Arab irregulars in the desert.", "Çölde Osmanlı piyadesi ve Arap düzensiz kuvvetleri."] },
                { who: "qaBey", say: ["The wells are two hours ahead.", "Kuyular iki saat ileride."] }] },
      { set: "hall", mood: "amber", o: { kind: "palace" }, cam: { m: "still" },
        cast: [
          { id: "qaKaiser", k: "kaiser", x: 380, face: 1 },
          { id: "fj", k: "emperor", x: 600, face: 1 },
          { id: "tsar", k: "tsar", x: 820, face: -1 },
          { id: "sul", k: "sultan", x: 1020, face: -1 },
          { id: "w1", k: "woman", x: 1220, face: -1 },
          { id: "ch", k: "child", x: 1330, face: -1 },
          { id: "nu", k: "nurse", x: 1460, face: -1 }],
        beats: [{ who: "nar", say: ["Monarchs, a mother, a child and a nurse.", "Hükümdarlar, bir anne, bir çocuk ve bir hemşire."] },
                { who: "qaKaiser", say: ["I did not want this war.", "Bu savaşı ben istemedim."] }] },
      { set: "street", mood: "day", cam: { m: "still" },
        cast: [
          { id: "f1", k: "soldier", side: "fr", yr: 1914, x: 260, act: "march" },
          { id: "f2", k: "soldier", side: "fr", yr: 1914, x: 400, act: "march" },
          { id: "cv", k: "civ", x: 700, face: 1 },
          { id: "wk", k: "worker", x: 860, face: -1 },
          { id: "qaLenin", k: "lenin", x: 1060, face: -1, act: "raise" },
          { id: "w2", k: "woman", hat: "scarf", x: 1260, face: -1 }],
        beats: [{ who: "nar", say: ["A city street: soldiers, a clerk, a worker, an orator.", "Bir şehir sokağı: askerler, bir memur, bir işçi, bir hatip."] },
                { who: "qaLenin", say: ["Peace, bread and land!", "Barış, ekmek ve toprak!"] }] },
      { set: "field", mood: "dawn", cam: { m: "still" },
        cast: [
          { id: "g1", k: "soldier", side: "de", yr: 1917, x: 380, act: "charge" },
          { id: "g2", k: "soldier", side: "de", yr: 1917, x: 560, act: "charge" },
          { id: "g3", k: "soldier", side: "de", yr: 1917, x: 700, act: "fall" },
          { id: "qaSgt", k: "soldier", side: "uk", yr: 1917, x: 1050, face: -1, gasmask: true, act: "aim" },
          { id: "fo", k: "officer", side: "fr", yr: 1917, hat: "adrian", x: 1300, face: -1, act: "point" }],
        beats: [{ who: "nar", say: ["An attack at dawn across open ground.", "Şafakta açık arazide bir taarruz."] },
                { who: "qaSgt", say: ["Gas! Masks on!", "Gaz! Maskeler takılsın!"] }] }
    ]
  }, { title: ["Second", "İkinci"], shots: [{ set: "field", cast: [], beats: [{ who: "nar", say: ["End.", "Son."] }] }] }]
});
