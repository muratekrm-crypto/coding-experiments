/* THE SECOND WORLD WAR, MONTH BY MONTH — month films, September–December 1939.
   Film data only (SPEC §9.3): silent, subtitled; speech carries a speaker label (§9.4).
   Quotations are documented wording (SPEC Appendix A or checked sources), trimmed with “…” only. */
window.WW2FILMS = window.WW2FILMS || {};
(function (F) {

/* ---------------------------------------------------------------- SEPTEMBER 1939 */
F["1939-09"] = { shots: [
  { s: "title", d: 4, p: {
      t: { en: "SEPTEMBER 1939", tr: "EYLÜL 1939" },
      subT: { en: "The Storm Breaks", tr: "Fırtına Kopuyor" } } },
  { s: "naval", d: 10, look: "dawn",
    p: { ships: 1, types: ["warship"], skyMode: "dawn", flash: true },
    cap: { en: "DANZIG · 1 SEPTEMBER 1939", tr: "DANZİG · 1 EYLÜL 1939" },
    sub: [
      [0.05, { en: "4.45 a.m. The battleship Schleswig-Holstein shells the Polish depot at Westerplatte.",
               tr: "Saat 04.45. Schleswig-Holstein zırhlısı Westerplatte’deki Polonya deposunu topa tutar." }],
      [0.52, { en: "HITLER, TO THE REICHSTAG: “Since 5.45 a.m. we have been returning the fire!”",
               tr: "HİTLER, REICHSTAG’DA: “Saat 05.45’ten beri ateşe karşılık veriyoruz!”" }]
    ] },
  { s: "radio", d: 10,
    p: { mic: true, family: true, dial: true },
    cap: { en: "LONDON · 3 SEPTEMBER · 11.15 A.M.", tr: "LONDRA · 3 EYLÜL · 11.15" },
    sub: [
      [0.04, { en: "At 11 a.m. Britain’s ultimatum to Berlin runs out unanswered.",
               tr: "İngiltere’nin ültimatomu saat 11.00’de cevapsız dolar." }],
      [0.38, { en: "CHAMBERLAIN, ON THE BBC: “…this country is at war with Germany.”",
               tr: "CHAMBERLAIN, BBC’DE: “…bu ülke Almanya ile savaş hâlindedir.”" }],
      [0.75, { en: "France follows at 5 p.m.",
               tr: "Fransa da saat 17.00’de savaşa girer." }]
    ] },
  { s: "map", d: 12,
    p: { region: "east",
         title: { en: "POLAND · SEPTEMBER 1939", tr: "POLONYA · EYLÜL 1939" },
         ink: "axis_1939_08", inkTo: "axis_1939_10",
         labels: ["berlin", "danzig", "warsaw", "krakow", "lviv", "brest_litovsk", "vilnius"],
         arrows: [
           { from: [16.4, 53.7], to: [18.9, 53.3], side: "axis" },
           { from: [20.6, 53.9], to: "warsaw", side: "axis" },
           { from: [18.2, 50.9], to: "warsaw", via: [[19.9, 51.6]], side: "axis" },
           { from: [19.3, 49.6], to: "lviv", via: [[22.3, 49.9]], side: "axis" },
           { from: [28.2, 54.4], to: "vilnius", side: "soviet" },
           { from: [27.8, 53.0], to: "brest_litovsk", via: [[25.4, 52.7]], side: "soviet" },
           { from: [27.4, 49.7], to: "lviv", side: "soviet" }
         ],
         rivers: ["vistula", "bug"] },
    sub: [
      [0.05, { en: "Some 1.5 million German troops invade from the north, west and south.",
               tr: "Yaklaşık 1,5 milyon Alman askeri kuzeyden, batıdan ve güneyden saldırır." }],
      [0.40, { en: "On 17 September the Red Army strikes from the east, under the secret Nazi–Soviet protocol.",
               tr: "17 Eylül’de Kızıl Ordu, Nazi–Sovyet Paktı’nın gizli protokolü uyarınca doğudan saldırır." }]
    ] },
  { s: "city", d: 12, look: "fire",
    p: { skyMode: "red", landmark: "warsaw", burn: 3, planes: 4, bombs: true, searchlights: 1, rubble: true },
    cap: { en: "WARSAW · 8–28 SEPTEMBER", tr: "VARŞOVA · 8–28 EYLÜL" },
    sub: [
      [0.04, { en: "In besieged Warsaw, Mayor Stefan Starzyński speaks on the radio every day.",
               tr: "Kuşatılan Varşova’da Belediye Başkanı Starzyński her gün radyodan seslenir." }],
      [0.39, { en: "STARZYŃSKI, 23 SEPTEMBER: “I wanted Warsaw to be great… And Warsaw is great.”",
               tr: "STARZYŃSKI, 23 EYLÜL: “Varşova’nın büyük olmasını istemiştim… Ve Varşova büyüktür.”" }],
      [0.76, { en: "Burning, Warsaw surrenders on 28 September.",
               tr: "Yanan Varşova 28 Eylül’de teslim olur." }]
    ] },
  { s: "march", d: 10,
    p: { n: 14, mood: "prisoners", dir: -1 },
    sub: [
      [0.06, { en: "Hundreds of thousands of Polish soldiers go into captivity, west and east.",
               tr: "Yüz binlerce Polonyalı asker, batıda ve doğuda esir düşer." }],
      [0.52, { en: "On 28 September Germany and the USSR sign a treaty that carves Poland in two.",
               tr: "28 Eylül’de Almanya ile SSCB, Polonya’yı ikiye bölen bir antlaşma imzalar." }]
    ] }
] };

/* ---------------------------------------------------------------- OCTOBER 1939 */
F["1939-10"] = { shots: [
  { s: "title", d: 4, p: {
      t: { en: "OCTOBER 1939", tr: "EKİM 1939" },
      subT: { en: "A Riddle Wrapped in a Mystery", tr: "Esrara Sarılmış Bir Bilmece" } } },
  { s: "radio", d: 10,
    p: { mic: true, family: true, dial: true },
    cap: { en: "LONDON · 1 OCTOBER 1939", tr: "LONDRA · 1 EKİM 1939" },
    sub: [
      [0.05, { en: "CHURCHILL, ON RUSSIA: “It is a riddle, wrapped in a mystery, inside an enigma…”",
               tr: "CHURCHILL, RUSYA ÜZERİNE: “Bir muammanın içinde, esrara sarılmış bir bilmecedir…”" }],
      [0.50, { en: "CHURCHILL: “…but perhaps there is a key. That key is Russian national interest.”",
               tr: "CHURCHILL: “…ama belki bir anahtarı vardır. O anahtar, Rusya’nın ulusal çıkarıdır.”" }]
    ] },
  { s: "map", d: 11,
    p: { region: "east",
         title: { en: "THE PARTITION · OCTOBER 1939", tr: "PAYLAŞIM · EKİM 1939" },
         ink: "axis_1939_10",
         labels: ["warsaw", "krakow", "lviv", "vilnius", "kaunas", "riga", "tallinn"],
         front: [[22.9, 54.3], [22.0, 53.1], [22.6, 52.4], "brest_litovsk", [24.1, 51.0], [24.2, 50.4],
                 [22.8, 49.8], [22.6, 49.1]],
         arrows: [
           { from: [30.2, 59.1], to: "tallinn", side: "soviet" },
           { from: [29.0, 56.4], to: "riga", side: "soviet" }
         ],
         rivers: ["bug"] },
    sub: [
      [0.05, { en: "Germany annexes western Poland and rules the rest as the General Government.",
               tr: "Almanya batı Polonya’yı ilhak eder, kalanını Genel Valilik olarak yönetir." }],
      [0.46, { en: "Moscow forces Estonia, Latvia and Lithuania to accept Soviet garrisons.",
               tr: "Moskova, Estonya, Letonya ve Litvanya’ya Sovyet garnizonlarını kabul ettirir." }]
    ] },
  { s: "naval", d: 10, look: "noir",
    p: { ships: 2, types: ["warship", "uboat"], skyMode: "night", sink: true, sinkIdx: 0, flash: true },
    cap: { en: "SCAPA FLOW · 14 OCTOBER 1939", tr: "SCAPA FLOW · 14 EKİM 1939" },
    sub: [
      [0.04, { en: "At night Prien’s U-47 slips into Scapa Flow, the fleet’s great anchorage.",
               tr: "Gece, Prien’in U-47 denizaltısı filonun büyük demir yeri Scapa Flow’a sızar." }],
      [0.46, { en: "Its torpedoes sink the battleship Royal Oak in minutes. 835 men and boys die.",
               tr: "Torpiller Royal Oak zırhlısını dakikalar içinde batırır; 835 kişi ölür." }]
    ] },
  { s: "conf", d: 12,
    p: { n: 3, sign: true, flags: ["tr", "uk", "fr"], mood: "formal", room: "palace" },
    cap: { en: "ANKARA · 19 OCTOBER 1939", tr: "ANKARA · 19 EKİM 1939" },
    sub: [
      [0.04, { en: "Foreign Minister Saracoğlu returns empty-handed from three weeks in Moscow.",
               tr: "Dışişleri Bakanı Saracoğlu, Moskova’da geçen üç haftanın ardından eli boş döner." }],
      [0.40, { en: "On 19 October Türkiye signs an alliance with Britain and France.",
               tr: "Türkiye 19 Ekim’de İngiltere ve Fransa ile ittifak antlaşması imzalar." }],
      [0.72, { en: "A protocol exempts Türkiye from any war with the USSR.",
               tr: "Ek bir protokol, Türkiye’yi SSCB’ye karşı savaştan muaf tutar." }]
    ] },
  { s: "memorial", d: 11,
    p: { candles: 9, stone: true,
         inscription: { en: "POLAND · AUTUMN 1939", tr: "POLONYA · 1939 SONBAHARI" } },
    cap: { en: "OCCUPIED POLAND", tr: "İŞGAL ALTINDAKİ POLONYA" },
    sub: [
      [0.06, { en: "Behind the front, German killing squads shoot teachers, priests, officials and Jews.",
               tr: "Cephe gerisinde Alman ölüm mangaları öğretmen, rahip, memur ve Yahudileri kurşuna dizer." }],
      [0.52, { en: "By the end of the year tens of thousands of Polish citizens have been murdered.",
               tr: "Yıl sonuna dek on binlerce Polonya vatandaşı öldürülür." }]
    ] }
] };

/* ---------------------------------------------------------------- NOVEMBER 1939 */
F["1939-11"] = { shots: [
  { s: "title", d: 4, p: {
      t: { en: "NOVEMBER 1939", tr: "KASIM 1939" },
      subT: { en: "Thirteen Minutes", tr: "On Üç Dakika" } } },
  { s: "factory", d: 10,
    p: { kind: "planes", line: true, sparks: true },
    cap: { en: "WASHINGTON · 4 NOVEMBER 1939", tr: "WASHINGTON · 4 KASIM 1939" },
    sub: [
      [0.06, { en: "A new US Neutrality Act lets Britain and France buy American arms.",
               tr: "Yeni ABD Tarafsızlık Yasası, İngiltere ve Fransa’ya silah satışına izin verir." }],
      [0.52, { en: "The rule is cash and carry — pay up front, ship it yourself.",
               tr: "Kural basit — peşin öde, kendi gemilerinle taşı." }]
    ] },
  { s: "noir", d: 12,
    p: { desk: true, lamp: true, figure: true, papers: true, smoke: true },
    cap: { en: "MUNICH · 8 NOVEMBER 1939", tr: "MÜNİH · 8 KASIM 1939" },
    sub: [
      [0.04, { en: "9.20 p.m. A bomb kills eight in the Bürgerbräukeller. Hitler had left 13 minutes earlier.",
               tr: "Saat 21.20. Bürgerbräukeller’de bomba sekiz kişiyi öldürür; Hitler 13 dakika önce çıkmıştı." }],
      [0.47, { en: "GEORG ELSER, UNDER INTERROGATION: “I also wanted to prevent even greater bloodshed through my deed.”",
               tr: "GEORG ELSER, SORGUDA: “Eylemimle daha da büyük bir kan dökülmesini de önlemek istedim.”" }]
    ] },
  { s: "march", d: 10,
    p: { n: 10, mood: "prisoners", city: true, dir: 1 },
    cap: { en: "PRAGUE · 17 NOVEMBER 1939", tr: "PRAG · 17 KASIM 1939" },
    sub: [
      [0.06, { en: "After student protests, the occupiers close all Czech universities.",
               tr: "Öğrenci gösterilerinin ardından işgalciler tüm Çek üniversitelerini kapatır." }],
      [0.50, { en: "Nine student leaders are shot; some 1,200 students go to Sachsenhausen.",
               tr: "Dokuz öğrenci önderi kurşuna dizilir; 1.200 kadar öğrenci Sachsenhausen’e gönderilir." }]
    ] },
  { s: "map", d: 12,
    p: { region: "north",
         title: { en: "THE WINTER WAR · 30 NOVEMBER 1939", tr: "KIŞ SAVAŞI · 30 KASIM 1939" },
         labels: ["helsinki", "viipuri", "leningrad", "lake_ladoga", "suomussalmi", "petsamo", "murmansk"],
         arrows: [
           { from: "leningrad", to: "viipuri", side: "soviet" },
           { from: [33.6, 62.2], to: [30.9, 62.0], side: "soviet" },
           { from: [32.2, 65.1], to: "suomussalmi", side: "soviet" },
           { from: "murmansk", to: "petsamo", side: "soviet" }
         ],
         countries: ["finland", "ussr"] },
    cap: { en: "KARELIAN ISTHMUS · 26–30 NOVEMBER", tr: "KARELYA KISTAĞI · 26–30 KASIM" },
    sub: [
      [0.04, { en: "Soviet guns shell Mainila, a Soviet border village; Moscow blames Finland.",
               tr: "Sovyet topları kendi sınır köyleri Mainila’yı döver; Moskova Finlandiya’yı suçlar." }],
      [0.42, { en: "On 30 November the Red Army invades Finland; bombs fall on Helsinki.",
               tr: "30 Kasım’da Kızıl Ordu Finlandiya’ya girer; Helsinki bombalanır." }],
      [0.74, { en: "Finland, a nation of 3.7 million, fights alone.",
               tr: "3,7 milyonluk Finlandiya tek başına savaşır." }]
    ] },
  { s: "winter", d: 10, look: "winter",
    p: { n: 8, ski: true, forest: true, rifles: true, dir: 1 },
    sub: [
      [0.05, { en: "Finnish ski troops in white strike from the forests, then vanish.",
               tr: "Beyazlar giymiş Fin kayakçıları ormandan vurur, sonra gözden kaybolur." }],
      [0.48, { en: "The main line of defence, the Mannerheim Line, bars the Karelian Isthmus.",
               tr: "Asıl savunma hattı olan Mannerheim Hattı, Karelya Kıstağı’nı boydan boya keser." }]
    ] }
] };

/* ---------------------------------------------------------------- DECEMBER 1939 */
F["1939-12"] = { shots: [
  { s: "title", d: 4, p: {
      t: { en: "DECEMBER 1939", tr: "ARALIK 1939" },
      subT: { en: "The Cruel Winter", tr: "Acımasız Kış" } } },
  { s: "naval", d: 11,
    p: { ships: 4, types: ["warship", "warship", "warship", "warship"], skyMode: "day", flash: true, burnIdx: 1 },
    cap: { en: "RIVER PLATE · 13 DECEMBER 1939", tr: "LA PLATA · 13 ARALIK 1939" },
    sub: [
      [0.05, { en: "Three British cruisers catch the raider Admiral Graf Spee off the River Plate.",
               tr: "Üç İngiliz kruvazörü, akıncı gemisi Admiral Graf Spee’yi La Plata açıklarında yakalar." }],
      [0.47, { en: "Exeter is battered; the damaged Graf Spee runs for neutral Montevideo.",
               tr: "Exeter ağır yara alır; hasarlı Graf Spee tarafsız Montevideo’ya sığınır." }]
    ] },
  { s: "noir", d: 12,
    p: { desk: true, lamp: true, papers: true, figure: true, blinds: true },
    cap: { en: "BUENOS AIRES · 19–20 DECEMBER", tr: "BUENOS AIRES · 19–20 ARALIK" },
    sub: [
      [0.04, { en: "On 17 December Captain Langsdorff scuttles his ship to spare his crew.",
               tr: "17 Aralık’ta Kaptan Langsdorff, mürettebatını kurtarmak için gemisini batırır." }],
      [0.40, { en: "LANGSDORFF, LAST LETTER: “…his personal fate cannot be separated from that of his ship.”",
               tr: "LANGSDORFF, SON MEKTUBU: “…kişisel kaderi, gemisinin kaderinden ayrı düşünülemez.”" }],
      [0.82, { en: "Then he shoots himself.",
               tr: "Sonra kendini vurur." }]
    ] },
  { s: "map", d: 11, look: "winter",
    p: { region: "north",
         title: { en: "SUOMUSSALMI · DECEMBER 1939", tr: "SUOMUSSALMI · ARALIK 1939" },
         labels: ["suomussalmi", "helsinki", "viipuri", "leningrad", "lake_ladoga"],
         arrows: [{ from: [32.2, 65.1], to: "suomussalmi", side: "soviet" }],
         stains: [{ at: "suomussalmi", km: 35 }],
         front: [[28.7, 60.33], [29.2, 60.45], [29.8, 60.5], [30.5, 60.56]],
         countries: ["finland", "ussr"] },
    sub: [
      [0.05, { en: "At Suomussalmi the Finns chop a Soviet division into pockets and destroy it.",
               tr: "Suomussalmi’de Finler bir Sovyet tümenini ceplere bölüp yok eder." }],
      [0.46, { en: "They call each pocket a motti — a stack of firewood waiting to be cut.",
               tr: "Her cebe motti derler — kesilmeyi bekleyen bir odun yığını." }]
    ] },
  { s: "winter", d: 9, look: "winter",
    p: { n: 6, blizzard: true, forest: true, fires: 2, dir: -1 },
    sub: [
      [0.06, { en: "On 14 December the League of Nations expels the Soviet Union.",
               tr: "14 Aralık’ta Milletler Cemiyeti Sovyetler Birliği’ni üyelikten çıkarır." }],
      [0.50, { en: "It is the League’s last act of any weight. Finland still fights alone.",
               tr: "Bu, Cemiyet’in son önemli kararıdır. Finlandiya ise hâlâ yalnız savaşır." }]
    ] },
  { s: "ruins", d: 12, look: "winter",
    p: { skyMode: "night", snow: true, n: 3 },
    cap: { en: "ERZINCAN · 27 DECEMBER 1939", tr: "ERZİNCAN · 27 ARALIK 1939" },
    sub: [
      [0.04, { en: "Just before 2 a.m. an earthquake of magnitude 7.8 destroys Erzincan.",
               tr: "Saat 02.00’ye doğru 7,8 büyüklüğünde bir deprem Erzincan’ı yerle bir eder." }],
      [0.40, { en: "Nearly 33,000 die in the rubble, the snow and the freezing night.",
               tr: "Enkazda, karda ve dondurucu gecede 33.000’e yakın kişi ölür." }],
      [0.72, { en: "The North Anatolian Fault has torn open along some 360 km.",
               tr: "Kuzey Anadolu Fayı yaklaşık 360 km boyunca kırılmıştır." }]
    ] }
] };

})(window.WW2FILMS);
