/* THE SECOND WORLD WAR, MONTH BY MONTH — month films, January–December 1941.
   Film data only (SPEC §9.3): silent, subtitled; speech carries a speaker label (§9.4).
   Quotations are documented wording (SPEC Appendix A or checked sources), trimmed with “…” only. */
window.WW2FILMS = window.WW2FILMS || {};
(function (F) {

/* ---------------------------------------------------------------- JANUARY 1941 */
F["1941-01"] = { shots: [
  { s: "title", d: 4, p: {
      t: { en: "JANUARY 1941", tr: "OCAK 1941" },
      subT: { en: "Four Freedoms", tr: "Dört Özgürlük" } } },
  { s: "desert", d: 11,
    p: { tanks: 3, trucks: 2, dust: true, wire: true, guns: true },
    cap: { en: "BARDIA, LIBYA · 3–5 JANUARY 1941", tr: "BARDİA, LİBYA · 3–5 OCAK 1941" },
    sub: [
      [0.05, { en: "The Australian 6th Division storms the Italian fortress of Bardia.",
               tr: "Avustralya 6. Tümeni, İtalyanların Bardia kalesine hücum eder." }],
      [0.47, { en: "In three days 36,000–40,000 Italians are taken prisoner.",
               tr: "Üç günde 36.000–40.000 İtalyan esir alınır." }]
    ] },
  { s: "radio", d: 12,
    p: { mic: true, family: true, dial: true },
    cap: { en: "WASHINGTON · 6 JANUARY 1941", tr: "WASHINGTON · 6 OCAK 1941" },
    sub: [
      [0.04, { en: "ROOSEVELT, TO CONGRESS: “…freedom of speech and expression…”",
               tr: "ROOSEVELT, KONGRE’DE: “…konuşma ve ifade özgürlüğü…”" }],
      [0.33, { en: "ROOSEVELT: “…freedom of every person to worship God in his own way…”",
               tr: "ROOSEVELT: “…herkesin Tanrı’ya kendi yolunca ibadet etme özgürlüğü…”" }],
      [0.66, { en: "ROOSEVELT: “…freedom from want… freedom from fear…”",
               tr: "ROOSEVELT: “…yoksunluktan kurtulma özgürlüğü… korkudan kurtulma özgürlüğü…”" }]
    ] },
  { s: "naval", d: 11,
    p: { ships: 3, types: ["carrier", "warship", "warship"], skyMode: "day", planes: 4, flash: true, burnIdx: 0 },
    cap: { en: "OFF MALTA · 10 JANUARY 1941", tr: "MALTA AÇIKLARI · 10 OCAK 1941" },
    sub: [
      [0.05, { en: "German dive-bombers, newly arrived in Sicily, hit the carrier Illustrious.",
               tr: "Sicilya’ya yeni gelen Alman pike uçakları Illustrious uçak gemisini vurur." }],
      [0.47, { en: "She survives, burning. The Luftwaffe has come to the Mediterranean.",
               tr: "Gemi yanarak da olsa kurtulur. Luftwaffe artık Akdeniz’dedir." }]
    ] },
  { s: "memorial", d: 10,
    p: { candles: 6, star: true, stone: true,
         inscription: { en: "BUCHAREST · 21–23 JANUARY 1941", tr: "BÜKREŞ · 21–23 OCAK 1941" } },
    sub: [
      [0.06, { en: "In Bucharest the Iron Guard rises against Antonescu, who crushes the revolt.",
               tr: "Bükreş’te Demir Muhafızlar Antonescu’ya karşı ayaklanır; Antonescu isyanı ezer." }],
      [0.50, { en: "In the pogrom that goes with it, some 125 Jews are murdered.",
               tr: "Ayaklanmaya eşlik eden pogromda 125 kadar Yahudi katledilir." }]
    ] },
  { s: "map", d: 11,
    p: { region: "med",
         title: { en: "INTO LIBYA · JANUARY 1941", tr: "LİBYA’YA DOĞRU · OCAK 1941" },
         labels: ["sidi_barrani", "bardia", "tobruk", "benghazi", "alexandria", "cairo"],
         arrows: [
           { from: "sidi_barrani", to: "bardia", side: "allied" },
           { from: "bardia", to: "tobruk", side: "allied" },
           { from: "tobruk", to: [21.6, 32.6], side: "allied" }
         ],
         stains: [{ at: "bardia", km: 25 }, { at: "tobruk", km: 25 }],
         rivers: ["nile"] },
    sub: [
      [0.05, { en: "Tobruk falls on 22 January, with some 25,000 more prisoners.",
               tr: "Tobruk 22 Ocak’ta düşer; 25.000 kadar esir daha alınır." }],
      [0.47, { en: "O’Connor’s men push on across Cyrenaica towards Benghazi.",
               tr: "O’Connor’ın birlikleri Sirenayka’yı aşarak Bingazi’ye ilerler." }]
    ] }
] };

/* ---------------------------------------------------------------- FEBRUARY 1941 */
F["1941-02"] = { shots: [
  { s: "title", d: 4, p: {
      t: { en: "FEBRUARY 1941", tr: "ŞUBAT 1941" },
      subT: { en: "Give Us the Tools", tr: "Bize Aletleri Verin" } } },
  { s: "desert", d: 11,
    p: { tanks: 4, trucks: 4, dust: true, guns: true },
    cap: { en: "BEDA FOMM, LIBYA · 5–7 FEBRUARY 1941", tr: "BEDA FOMM, LİBYA · 5–7 ŞUBAT 1941" },
    sub: [
      [0.05, { en: "British armour cuts across the desert and blocks the Italian retreat at Beda Fomm.",
               tr: "İngiliz zırhlı birlikleri çölü keserek Beda Fomm’da İtalyan geri çekilişinin önünü tıkar." }],
      [0.47, { en: "The Italian Tenth Army is destroyed. In two months Compass has taken 130,000 prisoners.",
               tr: "İtalyan 10. Ordusu yok edilir. Compass iki ayda 130.000 esir almıştır." }]
    ] },
  { s: "radio", d: 12,
    p: { mic: true, family: true, dial: true },
    cap: { en: "LONDON · 9 FEBRUARY 1941", tr: "LONDRA · 9 ŞUBAT 1941" },
    sub: [
      [0.05, { en: "As Congress debates Lend-Lease, Churchill speaks to America by radio.",
               tr: "Kongre Ödünç Verme ve Kiralama yasa tasarısını tartışırken Churchill radyodan Amerika’ya seslenir." }],
      [0.50, { en: "CHURCHILL: “Give us the tools, and we will finish the job.”",
               tr: "CHURCHILL: “Bize aletleri verin, işi biz bitiririz.”" }]
    ] },
  { s: "map", d: 10,
    p: { region: "med",
         title: { en: "THE AFRIKA KORPS ARRIVES · FEBRUARY 1941", tr: "AFRİKA KOLORDUSU GELİYOR · ŞUBAT 1941" },
         labels: ["tripoli", "benghazi", "tobruk", "cairo",
                  { at: [20.25, 31.6], t: { en: "Beda Fomm", tr: "Beda Fomm" } }],
         arrows: [
           { from: "tobruk", to: [20.3, 31.65], via: [[22.4, 31.9]], side: "allied" },
           { from: [14.2, 36.6], to: "tripoli", side: "axis" }
         ],
         stains: [{ at: [20.25, 31.6], km: 30 }] },
    cap: { en: "TRIPOLI · 12 FEBRUARY 1941", tr: "TRABLUSGARP · 12 ŞUBAT 1941" },
    sub: [
      [0.05, { en: "On 12 February General Erwin Rommel lands at Tripoli.",
               tr: "12 Şubat’ta General Erwin Rommel Trablusgarp’a ayak basar." }],
      [0.47, { en: "His Afrika Korps is sent to save Italy’s last foothold in Libya.",
               tr: "Afrika Kolordusu, İtalya’nın Libya’daki son dayanağını kurtarmak için gönderilir." }]
    ] },
  { s: "conf", d: 10,
    p: { n: 2, sign: true, flags: ["tr", "bg"], mood: "formal", room: "office" },
    cap: { en: "ANKARA · 17 FEBRUARY 1941", tr: "ANKARA · 17 ŞUBAT 1941" },
    sub: [
      [0.06, { en: "Türkiye and Bulgaria declare they will not attack each other.",
               tr: "Türkiye ile Bulgaristan birbirlerine saldırmayacaklarını bildirir." }],
      [0.50, { en: "It frees Bulgaria’s hands — German troops enter the country two weeks later.",
               tr: "Bu, Bulgaristan’ın elini rahatlatır; iki hafta sonra Alman askerleri ülkeye girer." }]
    ] },
  { s: "memorial", d: 10,
    p: { candles: 6, star: true, stone: true,
         inscription: { en: "AMSTERDAM · 25 FEBRUARY 1941", tr: "AMSTERDAM · 25 ŞUBAT 1941" } },
    sub: [
      [0.06, { en: "After 425 Jewish men are seized in raids, Amsterdam goes on strike.",
               tr: "Baskınlarda 425 Yahudi erkeğin yakalanması üzerine Amsterdam genel greve gider." }],
      [0.50, { en: "It is the only mass strike against the persecution of Jews in occupied Europe.",
               tr: "İşgal altındaki Avrupa’da Yahudilere yapılan zulme karşı yapılmış tek kitlesel grevdir." }]
    ] }
] };

/* ---------------------------------------------------------------- MARCH 1941 */
F["1941-03"] = { shots: [
  { s: "title", d: 4, p: {
      t: { en: "MARCH 1941", tr: "MART 1941" },
      subT: { en: "Better War than the Pact", tr: "Pakttansa Savaş" } } },
  { s: "map", d: 11,
    p: { region: "turkey",
         title: { en: "GERMAN TROOPS ENTER BULGARIA · 2 MARCH 1941", tr: "ALMAN ORDUSU BULGARİSTAN’DA · 2 MART 1941" },
         labels: ["sofia", "bucharest", "edirne", "istanbul", "ankara", "salonika", "athens"],
         arrows: [
           { from: [25.4, 44.4], to: "sofia", via: [[24.6, 43.4]], side: "axis" },
           { from: [25.9, 43.9], to: [26.1, 42.0], side: "axis" }
         ],
         rivers: ["danube"],
         countries: ["bulgaria", "turkiye", "greece", "yugoslavia", "romania"] },
    sub: [
      [0.05, { en: "Bulgaria joins the Axis on 1 March; German troops cross the Danube into it.",
               tr: "Bulgaristan 1 Mart’ta Mihver’e katılır; Alman birlikleri Tuna’yı geçer." }],
      [0.44, { en: "On 25 March Moscow pledges neutrality if Türkiye is attacked; Ankara pledges the same.",
               tr: "25 Mart’ta Moskova, Türkiye saldırıya uğrarsa tarafsız kalacağını açıklar; Ankara da aynı güvenceyi verir." }]
    ] },
  { s: "march", d: 11,
    p: { n: 12, dir: 1 },
    cap: { en: "PIRAEUS · MARCH 1941", tr: "PİRE · MART 1941" },
    sub: [
      [0.06, { en: "From 7 March some 58,000 British, Australian and New Zealand troops land in Greece.",
               tr: "7 Mart’tan itibaren 58.000 kadar İngiliz, Avustralyalı ve Yeni Zelandalı asker Yunanistan’a çıkar." }],
      [0.55, { en: "They dig in on the Aliakmon line, north of Mount Olympus.",
               tr: "Olimpos Dağı’nın kuzeyinde, Aliakmon hattında mevzilenirler." }]
    ] },
  { s: "factory", d: 11,
    p: { kind: "planes", women: true, line: true, sparks: true },
    cap: { en: "WASHINGTON · 11 MARCH 1941", tr: "WASHINGTON · 11 MART 1941" },
    sub: [
      [0.05, { en: "On 11 March Roosevelt signs the Lend-Lease Act.",
               tr: "11 Mart’ta Roosevelt, Ödünç Verme ve Kiralama (Lend-Lease) Yasası’nı imzalar." }],
      [0.44, { en: "Britain — and later others — can take American arms now and pay later.",
               tr: "İngiltere, sonra başkaları da, Amerikan silahlarını şimdi alıp bedelini sonra ödeyebilir." }]
    ] },
  { s: "city", d: 12,
    p: { skyMode: "day", crowd: 2, flags: ["yu"] },
    cap: { en: "BELGRADE · 27 MARCH 1941", tr: "BELGRAD · 27 MART 1941" },
    sub: [
      [0.04, { en: "Two days after joining the Axis pact, Yugoslavia’s government is overthrown.",
               tr: "Mihver paktına katılışından iki gün sonra Yugoslav hükümeti devrilir." }],
      [0.38, { en: "THE CROWDS: “Bolje rat nego pakt!” (“Better war than the pact!”)",
               tr: "KALABALIK: “Bolje rat nego pakt!” (“Pakttansa savaş!”)" }],
      [0.68, { en: "CHURCHILL: “Early this morning the Yugoslav nation found its soul.”",
               tr: "CHURCHILL: “Bu sabah erken saatlerde Yugoslav ulusu ruhunu buldu.”" }]
    ] },
  { s: "naval", d: 11,
    p: { ships: 5, types: ["warship", "warship", "warship", "warship", "warship"], skyMode: "night",
         flash: true, sinkIdx: 2, burnIdx: 3 },
    cap: { en: "CAPE MATAPAN · 28 MARCH 1941", tr: "MATAPAN BURNU · 28 MART 1941" },
    sub: [
      [0.05, { en: "At night off Cape Matapan, Cunningham’s battleships surprise the Italian fleet.",
               tr: "Gece Matapan Burnu açıklarında Cunningham’ın zırhlıları İtalyan filosunu gafil avlar." }],
      [0.47, { en: "Three heavy cruisers and two destroyers are sunk; some 2,300 Italian sailors die.",
               tr: "Üç ağır kruvazör ve iki muhrip batar; 2.300 kadar İtalyan denizci ölür." }]
    ] }
] };

/* ---------------------------------------------------------------- APRIL 1941 */
F["1941-04"] = { shots: [
  { s: "title", d: 4, p: {
      t: { en: "APRIL 1941", tr: "NİSAN 1941" },
      subT: { en: "The Balkans Ablaze", tr: "Balkanlar Alevler İçinde" } } },
  { s: "city", d: 11, look: "fire",
    p: { skyMode: "dawn", burn: 3, planes: 6, bombs: true, rubble: true },
    cap: { en: "BELGRADE · 6 APRIL 1941", tr: "BELGRAD · 6 NİSAN 1941" },
    sub: [
      [0.05, { en: "Without warning, the Luftwaffe bombs Belgrade at dawn — Operation Punishment.",
               tr: "Luftwaffe, savaş ilanı olmadan şafakta Belgrad’ı bombalar — Ceza Harekâtı." }],
      [0.47, { en: "Thousands of civilians die. German, Italian and Hungarian armies invade.",
               tr: "Binlerce sivil ölür. Alman, İtalyan ve Macar orduları ülkeye girer." }]
    ] },
  { s: "map", d: 12,
    p: { region: "med",
         title: { en: "THE BALKANS · APRIL 1941", tr: "BALKANLAR · NİSAN 1941" },
         labels: ["belgrade", "sofia", "salonika", "athens", "crete", "tobruk"],
         arrows: [
           { from: "sofia", to: "belgrade", via: [[21.9, 43.3]], side: "axis" },
           { from: [23.1, 41.6], to: "salonika", side: "axis" },
           { from: "salonika", to: "athens", via: [[22.4, 39.8]], side: "axis" },
           { from: "athens", to: "crete", side: "allied" }
         ],
         stains: [{ at: "tobruk", km: 20 }] },
    sub: [
      [0.04, { en: "Yugoslavia is overrun in eleven days and surrenders on 17 April.",
               tr: "Yugoslavya on bir günde çiğnenir ve 17 Nisan’da teslim olur." }],
      [0.36, { en: "The Greek and British lines are broken; Athens falls on 27 April.",
               tr: "Yunan ve İngiliz hatları yarılır; Atina 27 Nisan’da düşer." }],
      [0.68, { en: "Some 50,000 Allied troops are evacuated by sea, many to Crete.",
               tr: "50.000 kadar Müttefik askeri denizden, çoğu Girit’e tahliye edilir." }]
    ] },
  { s: "conf", d: 9,
    p: { n: 3, sign: true, flags: ["jp", "su"], mood: "formal", room: "office" },
    cap: { en: "MOSCOW · 13 APRIL 1941", tr: "MOSKOVA · 13 NİSAN 1941" },
    sub: [
      [0.06, { en: "Japan and the USSR sign a neutrality pact in Moscow.",
               tr: "Japonya ile SSCB Moskova’da bir tarafsızlık paktı imzalar." }],
      [0.48, { en: "Tokyo’s eyes turn south; Stalin’s back is covered in the East.",
               tr: "Tokyo’nun gözü güneye döner; Stalin de doğuda arkasını güvenceye alır." }]
    ] },
  { s: "desert", d: 11,
    p: { night: true, wire: true, guns: true, tanks: 2, dust: true },
    cap: { en: "TOBRUK · FROM 10 APRIL 1941", tr: "TOBRUK · 10 NİSAN 1941’DEN İTİBAREN" },
    sub: [
      [0.05, { en: "Rommel strikes back and drives the British out of Cyrenaica in two weeks.",
               tr: "Rommel karşı saldırıya geçer ve İngilizleri iki haftada Sirenayka’dan atar." }],
      [0.47, { en: "But Tobruk holds. Its Australian-led garrison will stand a siege of 241 days.",
               tr: "Ama Tobruk direnir. Avustralyalıların önderliğindeki garnizon 241 gün kuşatmaya dayanacaktır." }]
    ] },
  { s: "radio", d: 11,
    p: { mic: true, family: true, dial: true },
    cap: { en: "LONDON · 27 APRIL 1941", tr: "LONDRA · 27 NİSAN 1941" },
    sub: [
      [0.05, { en: "On the day Athens falls, Churchill ends a broadcast with lines by the poet Clough.",
               tr: "Atina’nın düştüğü gün Churchill radyo konuşmasını Clough’un dizeleriyle bitirir." }],
      [0.47, { en: "CHURCHILL, QUOTING CLOUGH: “But westward, look, the land is bright.”",
               tr: "CHURCHILL, CLOUGH’TAN: “Ama batıya bak, toprak aydınlık.”" }]
    ] }
] };

/* ---------------------------------------------------------------- MAY 1941 */
F["1941-05"] = { shots: [
  { s: "title", d: 4, p: {
      t: { en: "MAY 1941", tr: "MAYIS 1941" },
      subT: { en: "Fallen Giants", tr: "Düşen Devler" } } },
  { s: "city", d: 11, look: "fire",
    p: { skyMode: "red", landmark: "bigben", burn: 3, planes: 4, bombs: true, searchlights: 3 },
    cap: { en: "LONDON · 10–11 MAY 1941", tr: "LONDRA · 10–11 MAYIS 1941" },
    sub: [
      [0.05, { en: "London’s worst raid kills 1,436. The Commons chamber is destroyed.",
               tr: "Londra’nın en ağır baskınında 1.436 kişi ölür; Avam Kamarası salonu yıkılır." }],
      [0.44, { en: "That night Hitler’s deputy Rudolf Hess parachutes into Scotland, hoping to make peace.",
               tr: "Aynı gece Hitler’in yardımcısı Rudolf Hess, barış umuduyla İskoçya’ya paraşütle iner." }]
    ] },
  { s: "airborne", d: 11,
    p: { skyMode: "day", planes: 5, chutes: 30, gliders: 2, flak: true, ground: "mountain" },
    cap: { en: "CRETE · 20 MAY 1941", tr: "GİRİT · 20 MAYIS 1941" },
    sub: [
      [0.05, { en: "Thousands of German paratroopers drop on Crete, around Maleme, Rethymno and Heraklion.",
               tr: "Binlerce Alman paraşütçüsü Girit’te Maleme, Resmo ve Kandiye çevresine atlar." }],
      [0.47, { en: "Losses are terrible, but they take the airfield at Maleme.",
               tr: "Kayıplar çok ağırdır, ama Maleme havaalanı ele geçirilir." }]
    ] },
  { s: "naval", d: 11, look: "dawn",
    p: { ships: 4, types: ["warship", "warship", "warship", "warship"], skyMode: "dawn", flash: true,
         sink: true, sinkIdx: 0 },
    cap: { en: "DENMARK STRAIT · 24 MAY 1941", tr: "DANİMARKA BOĞAZI · 24 MAYIS 1941" },
    sub: [
      [0.05, { en: "Breaking out into the Atlantic, the Bismarck meets HMS Hood at dawn.",
               tr: "Atlantik’e açılmaya çalışan Bismarck, şafakta HMS Hood ile karşılaşır." }],
      [0.44, { en: "Hood blows up and sinks in minutes; of 1,418 men, three survive.",
               tr: "Hood infilak edip dakikalar içinde batar; 1.418 kişiden yalnızca üçü kurtulur." }]
    ] },
  { s: "naval", d: 12,
    p: { ships: 3, types: ["warship", "warship", "warship"], skyMode: "day", flash: true, planes: 3,
         sink: true, sinkIdx: 0, burnIdx: 0 },
    cap: { en: "NORTH ATLANTIC · 26–27 MAY 1941", tr: "KUZEY ATLANTİK · 26–27 MAYIS 1941" },
    sub: [
      [0.04, { en: "A Swordfish torpedo from the Ark Royal jams the Bismarck’s rudder.",
               tr: "Ark Royal’den kalkan bir Swordfish’in torpili Bismarck’ın dümenini kilitler." }],
      [0.36, { en: "LÜTJENS, BY RADIO: “Ship unmanoeuvrable. We will fight to the last shell…”",
               tr: "LÜTJENS, TELSİZLE: “Gemi manevra yapamıyor. Son mermiye kadar savaşacağız…”" }],
      [0.70, { en: "She sinks on 27 May; of some 2,200 men, only 114 survive.",
               tr: "27 Mayıs’ta batar; 2.200 kadar kişiden yalnızca 114’ü kurtulur." }]
    ] },
  { s: "mountain", d: 10,
    p: { n: 6 },
    cap: { en: "CRETE · 1 JUNE 1941", tr: "GİRİT · 1 HAZİRAN 1941" },
    sub: [
      [0.06, { en: "Cretan civilians fight beside the soldiers. By 1 June the island has fallen.",
               tr: "Giritli siviller askerlerle omuz omuza savaşır. 1 Haziran’da ada düşmüştür." }],
      [0.50, { en: "Airborne losses are so heavy that Hitler never again risks a large airborne invasion.",
               tr: "Paraşütçü kayıpları öyle ağırdır ki Hitler bir daha büyük bir hava indirme harekâtına girişmez." }]
    ] }
] };

/* ---------------------------------------------------------------- JUNE 1941 */
F["1941-06"] = { shots: [
  { s: "title", d: 4, p: {
      t: { en: "JUNE 1941", tr: "HAZİRAN 1941" },
      subT: { en: "Our Cause Is Just", tr: "Davamız Haklı" } } },
  { s: "conf", d: 10,
    p: { n: 2, sign: true, flags: ["tr", "dark"], mood: "formal", room: "office" },
    cap: { en: "ANKARA · 18 JUNE 1941", tr: "ANKARA · 18 HAZİRAN 1941" },
    sub: [
      [0.06, { en: "Saracoğlu and Ambassador von Papen sign a German–Turkish treaty of friendship.",
               tr: "Saracoğlu ile Büyükelçi von Papen, Türk–Alman Dostluk Antlaşması’nı imzalar." }],
      [0.50, { en: "Türkiye keeps its alliance with Britain. Four days later Germany invades the USSR.",
               tr: "Türkiye, İngiltere ile ittifakını korur. Dört gün sonra Almanya SSCB’ye saldırır." }]
    ] },
  { s: "map", d: 12,
    p: { region: "east",
         title: { en: "OPERATION BARBAROSSA · 22 JUNE 1941", tr: "BARBAROSSA HAREKÂTI · 22 HAZİRAN 1941" },
         ink: "axis_1941_06",
         labels: ["leningrad", "moscow", "riga", "minsk", "smolensk", "brest_litovsk", "kyiv"],
         arrows: [
           { from: [21.8, 55.2], to: "leningrad", via: [[25.5, 57.0], [28.5, 58.3]], side: "axis" },
           { from: "brest_litovsk", to: "smolensk", via: [[27.6, 53.9]], side: "axis" },
           { from: [23.9, 50.3], to: "kyiv", via: [[27.0, 50.4]], side: "axis" }
         ],
         stains: [{ at: "bialystok", km: 45 }, { at: "minsk", km: 55 }],
         rivers: ["dnieper", "daugava"] },
    sub: [
      [0.04, { en: "At 3.15 a.m. on 22 June over three million German troops invade the USSR.",
               tr: "22 Haziran saat 03.15’te üç milyonu aşkın Alman askeri SSCB’ye saldırır." }],
      [0.38, { en: "About 1,200 Soviet planes are destroyed on day one, most on the ground.",
               tr: "İlk gün 1.200 kadar Sovyet uçağı, çoğu yerde, imha edilir." }],
      [0.70, { en: "By 28 June panzers close a vast pocket around Minsk.",
               tr: "28 Haziran’da panzerler Minsk çevresinde dev bir çember kapatır." }]
    ] },
  { s: "radio", d: 11,
    p: { square: true },
    cap: { en: "MOSCOW · 22 JUNE 1941 · NOON", tr: "MOSKOVA · 22 HAZİRAN 1941 · 12.00" },
    sub: [
      [0.05, { en: "Not Stalin but Molotov tells the nation. Crowds gather under the loudspeakers.",
               tr: "Halka Stalin değil Molotov seslenir. Kalabalıklar hoparlörlerin altında toplanır." }],
      [0.47, { en: "MOLOTOV: “Our cause is just. The enemy will be defeated. Victory will be ours.”",
               tr: "MOLOTOV: “Davamız haklıdır. Düşman yenilecek. Zafer bizim olacak.”" }]
    ] },
  { s: "tanks", d: 11,
    p: { n: 5, kind: "panzer", dust: true, dir: 1, infantry: true },
    sub: [
      [0.05, { en: "CHURCHILL, BY RADIO: “Any man or state who fights on against Nazidom will have our aid.”",
               tr: "CHURCHILL, RADYODA: “Nazizme karşı savaşı sürdüren her insan ya da devlet yardımımızı görecektir.”" }],
      [0.54, { en: "Italy, Romania, Finland and Hungary join the war on the USSR.",
               tr: "İtalya, Romanya, Finlandiya ve Macaristan da SSCB’ye karşı savaşa girer." }]
    ] },
  { s: "barricade", d: 11,
    p: { fires: 2, n: 6, ruins: true, flags: ["red"] },
    cap: { en: "BREST FORTRESS · FROM 22 JUNE 1941", tr: "BREST KALESİ · 22 HAZİRAN 1941’DEN İTİBAREN" },
    sub: [
      [0.05, { en: "On the border, the garrison of the Brest Fortress fights on, cut off, for weeks.",
               tr: "Sınırdaki Brest Kalesi’nin garnizonu, kuşatma altında haftalarca direnir." }],
      [0.47, { en: "A WALL INSCRIPTION, DATED 20 JULY: “I am dying, but I do not surrender. Farewell, Motherland.”",
               tr: "DUVARDAKİ BİR YAZI, 20 TEMMUZ TARİHLİ: “Ölüyorum ama teslim olmuyorum. Elveda, Vatan.”" }]
    ] }
] };

/* ---------------------------------------------------------------- JULY 1941 */
F["1941-07"] = { shots: [
  { s: "title", d: 4, p: {
      t: { en: "JULY 1941", tr: "TEMMUZ 1941" },
      subT: { en: "Brothers and Sisters", tr: "Kardeşlerim" } } },
  { s: "radio", d: 12,
    p: { mic: true, family: true, dial: true },
    cap: { en: "MOSCOW · 3 JULY 1941", tr: "MOSKOVA · 3 TEMMUZ 1941" },
    sub: [
      [0.04, { en: "After eleven days of silence, Stalin speaks on the radio.",
               tr: "On bir günlük sessizlikten sonra Stalin radyoda konuşur." }],
      [0.34, { en: "STALIN: “Comrades! Citizens! Brothers and sisters! Men of our army and navy!”",
               tr: "STALİN: “Yoldaşlar! Yurttaşlar! Kardeşlerim! Ordumuzun ve donanmamızın askerleri!”" }],
      [0.74, { en: "He calls for scorched earth and partisan war.",
               tr: "Kavrulmuş toprak ve partizan savaşı çağrısı yapar." }]
    ] },
  { s: "conf", d: 10,
    p: { n: 4, sign: true, flags: ["uk", "su"], mood: "formal", room: "office" },
    cap: { en: "MOSCOW · 12 JULY 1941", tr: "MOSKOVA · 12 TEMMUZ 1941" },
    sub: [
      [0.06, { en: "Britain and the USSR agree to help each other and make no separate peace.",
               tr: "İngiltere ile SSCB birbirine yardım etmeye ve ayrı barış yapmamaya söz verir." }],
      [0.50, { en: "Old suspicions give way to a new alliance.",
               tr: "Eski kuşkular yerini yeni bir ittifaka bırakır." }]
    ] },
  { s: "map", d: 12,
    p: { region: "east",
         title: { en: "SMOLENSK · JULY 1941", tr: "SMOLENSK · TEMMUZ 1941" },
         ink: "axis_1941_06",
         labels: ["minsk", "smolensk", "vyazma", "moscow", "leningrad", "kyiv"],
         arrows: [
           { from: "minsk", to: "smolensk", via: [[29.2, 54.5]], side: "axis" },
           { from: "vyazma", to: [33.0, 54.9], side: "allied" }
         ],
         stains: [{ at: "smolensk", km: 60 }],
         rivers: ["dnieper"] },
    sub: [
      [0.04, { en: "The panzers cross the Dnieper. Smolensk falls on 16 July.",
               tr: "Panzerler Dinyeper’i geçer. Smolensk 16 Temmuz’da düşer." }],
      [0.36, { en: "But fierce Soviet counter-attacks around it cost the Germans weeks.",
               tr: "Ama sert Sovyet karşı saldırıları Almanlara haftalar kaybettirir." }],
      [0.68, { en: "The Blitzkrieg is behind schedule for the first time.",
               tr: "Yıldırım savaşı ilk kez takvimin gerisine düşer." }]
    ] },
  { s: "memorial", d: 10,
    p: { candles: 8, star: true, stone: true,
         inscription: { en: "THE EAST · SUMMER 1941", tr: "DOĞU · 1941 YAZI" } },
    sub: [
      [0.06, { en: "Behind the front, SS and police units shoot Jews in town after town.",
               tr: "Cephenin gerisinde SS ve polis birlikleri kasaba kasaba Yahudileri kurşuna dizer." }],
      [0.50, { en: "At first they kill mostly men. Within weeks, women and children too.",
               tr: "Önce çoğunlukla erkekleri öldürürler. Birkaç hafta içinde kadınları ve çocukları da." }]
    ] },
  { s: "naval", d: 11,
    p: { ships: 5, types: ["cargo", "cargo", "warship", "cargo", "warship"], convoy: true, skyMode: "day" },
    cap: { en: "SOUTHERN INDOCHINA · 28 JULY 1941", tr: "GÜNEY ÇİNHİNDİ · 28 TEMMUZ 1941" },
    sub: [
      [0.05, { en: "With Vichy’s consent, Japanese troops land in southern Indochina.",
               tr: "Vichy’nin onayıyla Japon birlikleri güney Çinhindi’ne çıkar." }],
      [0.44, { en: "Washington freezes Japanese assets; by 1 August an oil embargo follows.",
               tr: "Washington Japon varlıklarını dondurur; 1 Ağustos’ta petrol ambargosu gelir." }]
    ] }
] };

/* ---------------------------------------------------------------- AUGUST 1941 */
F["1941-08"] = { shots: [
  { s: "title", d: 4, p: {
      t: { en: "AUGUST 1941", tr: "AĞUSTOS 1941" },
      subT: { en: "The Atlantic Charter", tr: "Atlantik Bildirisi" } } },
  { s: "deck", d: 11,
    p: { kind: "battleship", crowd: true, guns: true },
    cap: { en: "PLACENTIA BAY · 9–12 AUGUST 1941", tr: "PLACENTIA KÖRFEZİ · 9–12 AĞUSTOS 1941" },
    sub: [
      [0.05, { en: "Off Newfoundland, Churchill and Roosevelt meet for the first time as leaders.",
               tr: "Newfoundland açıklarında Churchill ile Roosevelt ilk kez lider olarak buluşur." }],
      [0.44, { en: "On the deck of HMS Prince of Wales, British and American sailors sing hymns together.",
               tr: "Prince of Wales zırhlısının güvertesinde İngiliz ve Amerikalı denizciler birlikte ilahi söyler." }]
    ] },
  { s: "noir", d: 12,
    p: { papers: true, typewriter: true, lamp: true, desk: true },
    sub: [
      [0.05, { en: "ATLANTIC CHARTER: “…the right of all peoples to choose the form of government under which they will live…”",
               tr: "ATLANTİK BİLDİRİSİ: “…bütün halkların, altında yaşayacakları yönetim biçimini seçme hakkı…”" }],
      [0.58, { en: "Published on 14 August, it will become a founding text of the United Nations.",
               tr: "14 Ağustos’ta yayımlanan bildiri, Birleşmiş Milletler’in temel metinlerinden biri olur." }]
    ] },
  { s: "map", d: 12,
    p: { region: "east",
         title: { en: "THE KYIV SALIENT · AUGUST 1941", tr: "KİEV ÇIKINTISI · AĞUSTOS 1941" },
         labels: ["leningrad", "moscow", "smolensk", "kyiv", "dnipro", "odesa"],
         front: [[29.5, 59.8], [31.3, 59.4], "novgorod", [31.4, 57.9], [30.6, 56.4], [32.0, 55.6],
                 [32.8, 55.0], [33.3, 54.6], [32.9, 53.9], [33.3, 52.3], [31.7, 51.5], [30.6, 50.6],
                 [30.5, 50.3], [32.0, 49.4], [33.4, 49.1], "dnipro", [35.1, 47.8], [33.4, 46.7], [32.6, 46.6]],
         arrows: [
           { from: [32.4, 53.3], to: [33.0, 50.4], via: [[32.9, 51.9]], side: "axis" },
           { from: [33.4, 48.9], to: [33.1, 50.0], side: "axis" }
         ],
         stains: [{ at: "odesa", km: 35 }],
         rivers: ["dnieper"] },
    sub: [
      [0.04, { en: "Hitler overrules his generals. Guderian’s panzers turn south, towards Kyiv.",
               tr: "Hitler generallerini dinlemez. Guderian’ın panzerleri güneye, Kiev’e döner." }],
      [0.38, { en: "Stalin forbids any retreat from Kyiv.",
               tr: "Stalin Kiev’den her türlü geri çekilmeyi yasaklar." }],
      [0.70, { en: "In the south, Odesa is under siege from early August.",
               tr: "Güneyde Odessa ağustos başından beri kuşatma altındadır." }]
    ] },
  { s: "tanks", d: 11,
    p: { n: 4, kind: "mixed", dust: true, dir: -1, infantry: true },
    cap: { en: "IRAN · 25 AUGUST 1941", tr: "İRAN · 25 AĞUSTOS 1941" },
    sub: [
      [0.05, { en: "British and Soviet forces invade neutral Iran from south and north.",
               tr: "İngiliz ve Sovyet kuvvetleri tarafsız İran’a güneyden ve kuzeyden girer." }],
      [0.44, { en: "They seize its oil and a supply route to Russia. Reza Shah will soon abdicate.",
               tr: "Petrolü ve Rusya’ya giden ikmal yolunu ele geçirirler. Rıza Şah yakında tahtı bırakacaktır." }]
    ] },
  { s: "memorial", d: 10,
    p: { candles: 9, star: true, stone: true,
         inscription: { en: "KAMIANETS-PODILSKYI · 26–28 AUGUST 1941", tr: "KAMENETS-PODOLSKİ · 26–28 AĞUSTOS 1941" } },
    sub: [
      [0.06, { en: "At Kamianets-Podilskyi, in three days, German units murder some 23,600 Jews.",
               tr: "Kamenets-Podolski’de Alman birlikleri üç günde 23.600 kadar Yahudiyi katleder." }],
      [0.52, { en: "Many were refugees just expelled from Hungary. It is the largest massacre yet.",
               tr: "Çoğu Macaristan’dan yeni sürülmüş mültecilerdir. O güne dek en büyük katliamdır." }]
    ] }
] };

/* ---------------------------------------------------------------- SEPTEMBER 1941 */
F["1941-09"] = { shots: [
  { s: "title", d: 4, p: {
      t: { en: "SEPTEMBER 1941", tr: "EYLÜL 1941" },
      subT: { en: "The Ring Closes", tr: "Çember Kapanıyor" } } },
  { s: "city", d: 11,
    p: { skyMode: "dusk", burn: 2, planes: 3, bombs: true, searchlights: 1 },
    cap: { en: "LENINGRAD · 8 SEPTEMBER 1941", tr: "LENİNGRAD · 8 EYLÜL 1941" },
    sub: [
      [0.05, { en: "Shlisselburg falls. Leningrad is cut off by land; the siege begins.",
               tr: "Şlisselburg düşer. Leningrad’ın kara bağlantısı kesilir; kuşatma başlar." }],
      [0.44, { en: "That day bombs set the Badayev food warehouses ablaze.",
               tr: "Aynı gün bombalar Badayev gıda depolarını tutuşturur." }]
    ] },
  { s: "map", d: 12,
    p: { region: "east",
         title: { en: "THE KYIV POCKET · SEPTEMBER 1941", tr: "KİEV KUŞATMA ÇEMBERİ · EYLÜL 1941" },
         labels: ["kyiv", "kharkiv", "smolensk", "moscow", "leningrad", "odesa",
                  { at: [33.27, 50.36], t: { en: "Lokhvytsia", tr: "Lohvitsa" } }],
         arrows: [
           { from: [32.4, 53.3], to: [33.1, 50.45], via: [[33.0, 51.8]], side: "axis" },
           { from: [33.4, 49.1], to: [33.2, 50.2], side: "axis" }
         ],
         stains: [{ at: "kyiv", km: 130 }],
         rivers: ["dnieper"] },
    sub: [
      [0.04, { en: "On 14–16 September the pincers meet at Lokhvytsia, far east of Kyiv.",
               tr: "14–16 Eylül’de kıskaçlar Kiev’in çok doğusunda, Lohvitsa’da birleşir." }],
      [0.38, { en: "Kyiv falls on 19 September. Whole Soviet armies are trapped.",
               tr: "Kiev 19 Eylül’de düşer. Koca Sovyet orduları çemberde kalır." }],
      [0.70, { en: "The Red Army loses over 600,000 men, most as prisoners.",
               tr: "Kızıl Ordu 600.000’i aşkın asker kaybeder; çoğu esir düşer." }]
    ] },
  { s: "noir", d: 11,
    p: { papers: true, typewriter: true, lamp: true, desk: true },
    cap: { en: "GERMAN NAVAL STAFF · SEPTEMBER 1941", tr: "ALMAN DENİZ KURMAYI · EYLÜL 1941" },
    sub: [
      [0.07, { en: "A DIRECTIVE: “The Führer is determined to make the city of Petersburg vanish from the face of the earth.”",
               tr: "BİR YÖNERGE: “Führer, Petersburg kentini yeryüzünden silmeye kararlıdır.”" }],
      [0.62, { en: "The city is to be starved and shelled, not taken.",
               tr: "Kent alınmayacak; açlığa ve bombardımana terk edilecektir." }]
    ] },
  { s: "memorial", d: 12,
    p: { candles: 12, star: true, stone: true,
         inscription: { en: "BABI YAR · 29–30 SEPTEMBER 1941", tr: "BABİ YAR · 29–30 EYLÜL 1941" } },
    cap: { en: "KYIV · 29–30 SEPTEMBER 1941", tr: "KİEV · 29–30 EYLÜL 1941" },
    sub: [
      [0.06, { en: "The Jews of Kyiv are ordered to assemble, told they will be resettled.",
               tr: "Kiev’in Yahudileri, başka yere götürülecekleri söylenerek toplanır." }],
      [0.40, { en: "At the Babi Yar ravine, in two days, 33,771 people are shot.",
               tr: "Babi Yar vadisinde iki günde 33.771 kişi kurşuna dizilir." }],
      [0.72, { en: "Men, women and children — whole families.",
               tr: "Erkekler, kadınlar, çocuklar — koca aileler." }]
    ] }
] };

/* ---------------------------------------------------------------- OCTOBER 1941 */
F["1941-10"] = { shots: [
  { s: "title", d: 4, p: {
      t: { en: "OCTOBER 1941", tr: "EKİM 1941" },
      subT: { en: "Typhoon and Mud", tr: "Tayfun ve Çamur" } } },
  { s: "map", d: 12,
    p: { region: "east",
         title: { en: "OPERATION TYPHOON · 2 OCTOBER 1941", tr: "TAYFUN HAREKÂTI · 2 EKİM 1941" },
         labels: ["moscow", "vyazma", "kalinin", "tula", "orel", "leningrad", "kharkiv",
                  { at: [34.37, 53.25], t: { en: "Bryansk", tr: "Bryansk" } }],
         front: [[30.3, 59.8], [31.0, 59.9], [32.0, 59.45], "novgorod", [31.35, 58.0], [32.5, 57.3],
                 [32.6, 56.3], [32.9, 55.6], [32.8, 55.0], [33.2, 54.6], [33.2, 53.9], [33.6, 52.8],
                 [33.9, 51.7], [34.8, 50.9], [35.3, 49.6], [35.1, 48.5], [35.2, 47.8], [35.4, 46.8]],
         frontTo: [[30.3, 59.8], [31.0, 59.9], [32.1, 59.45], [31.4, 58.5], [31.35, 58.0], [32.5, 57.4],
                   [33.6, 57.0], [35.1, 57.0], "kalinin", [36.0, 56.2], [36.2, 55.6], [36.7, 55.3],
                   [36.9, 54.9], [37.1, 54.5], [37.5, 54.1], [37.0, 53.3], [36.6, 52.6], [36.6, 51.8],
                   [37.0, 50.8], [36.8, 50.0], [37.5, 49.0], [38.0, 48.2], [38.9, 47.25]],
         arrows: [
           { from: [32.2, 55.2], to: "vyazma", via: [[33.8, 55.5]], side: "axis" },
           { from: [33.6, 54.3], to: "vyazma", via: [[34.4, 54.9]], side: "axis" },
           { from: [34.0, 52.0], to: "orel", side: "axis" },
           { from: "vyazma", to: "moscow", via: [[36.0, 55.5]], side: "axis" }
         ],
         stains: [{ at: "vyazma", km: 60 }, { at: [34.37, 53.25], km: 45 }] },
    sub: [
      [0.04, { en: "On 2 October the Germans launch Typhoon, the drive on Moscow.",
               tr: "2 Ekim’de Almanlar Moskova’ya yönelik Tayfun Harekâtı’nı başlatır." }],
      [0.36, { en: "By 7 October two vast pockets close at Vyazma and Bryansk.",
               tr: "7 Ekim’e dek Vyazma ve Bryansk’ta iki dev çember kapanır." }],
      [0.68, { en: "More than half a million Soviet soldiers are captured.",
               tr: "Yarım milyonu aşkın Sovyet askeri esir düşer." }]
    ] },
  { s: "tanks", d: 11, look: "sepia",
    p: { n: 4, kind: "panzer", mud: true, dir: 1, infantry: true },
    cap: { en: "THE ROAD TO MOSCOW · MID-OCTOBER", tr: "MOSKOVA YOLU · EKİM ORTASI" },
    sub: [
      [0.05, { en: "Then the autumn rains come. Roads dissolve into mud; the advance slows to a crawl.",
               tr: "Sonra güz yağmurları gelir. Yollar çamura döner; ilerleyiş kaplumbağa hızına düşer." }],
      [0.47, { en: "Russians call it the rasputitsa — the season without roads.",
               tr: "Ruslar buna rasputitsa der — yolların yok olduğu mevsim." }]
    ] },
  { s: "city", d: 11,
    p: { skyMode: "dusk", landmark: "kremlin", crowd: 2, rain: true },
    cap: { en: "MOSCOW · 16 OCTOBER 1941", tr: "MOSKOVA · 16 EKİM 1941" },
    sub: [
      [0.05, { en: "Government offices and embassies are evacuated to Kuibyshev. Moscow panics.",
               tr: "Devlet daireleri ve elçilikler Kuybışev’e taşınır. Moskova’yı panik sarar." }],
      [0.44, { en: "Stalin stays. On 19 October a state of siege is declared.",
               tr: "Stalin kalır. 19 Ekim’de kentte kuşatma hâli ilan edilir." }]
    ] },
  { s: "noir", d: 8,
    p: { figure: true, desk: true, lamp: true, blinds: true },
    cap: { en: "TOKYO · 18 OCTOBER 1941", tr: "TOKYO · 18 EKİM 1941" },
    sub: [
      [0.06, { en: "In Tokyo, General Hideki Tōjō becomes prime minister.",
               tr: "Tokyo’da General Hideki Tōjō başbakan olur." }],
      [0.50, { en: "Japan edges closer to war with America.",
               tr: "Japonya, Amerika ile savaşa bir adım daha yaklaşır." }]
    ] },
  { s: "memorial", d: 11,
    p: { candles: 10, star: true, stone: true,
         inscription: { en: "ODESA · 22–24 OCTOBER 1941", tr: "ODESSA · 22–24 EKİM 1941" } },
    sub: [
      [0.06, { en: "After a bomb kills Romanian officers in Odesa, the occupiers take revenge on the Jews.",
               tr: "Odessa’da bir bomba Romen subaylarını öldürünce işgalciler öcü Yahudilerden alır." }],
      [0.52, { en: "In three days Romanian and German units murder 25,000–34,000 people.",
               tr: "Romen ve Alman birlikleri üç günde 25.000–34.000 kişiyi katleder." }]
    ] }
] };

/* ---------------------------------------------------------------- NOVEMBER 1941 */
F["1941-11"] = { shots: [
  { s: "title", d: 4, p: {
      t: { en: "NOVEMBER 1941", tr: "KASIM 1941" },
      subT: { en: "Parade in the Snow", tr: "Karda Geçit Töreni" } } },
  { s: "march", d: 12, look: "winter",
    p: { n: 14, snow: true, flags: ["red"], city: true, dir: 1 },
    cap: { en: "RED SQUARE, MOSCOW · 7 NOVEMBER 1941", tr: "KIZIL MEYDAN, MOSKOVA · 7 KASIM 1941" },
    sub: [
      [0.04, { en: "The front is under 100 km away. Stalin holds the Revolution Day parade.",
               tr: "Cephe 100 km’den yakınken Stalin, Devrim Günü geçit törenini yapar." }],
      [0.38, { en: "STALIN: “Let the manly images of our great ancestors… inspire you in this war!”",
               tr: "STALİN: “Büyük atalarımızın yiğit suretleri… bu savaşta size ilham versin!”" }],
      [0.76, { en: "The troops march on to the front.",
               tr: "Birlikler meydandan doğruca cepheye yürür." }]
    ] },
  { s: "factory", d: 11,
    p: { kind: "tanks", women: true, line: true, sparks: true },
    cap: { en: "LONDON · 10 NOVEMBER 1941", tr: "LONDRA · 10 KASIM 1941" },
    sub: [
      [0.06, { en: "American aid now flows to Britain — and, from 7 November, to the Soviet Union too.",
               tr: "Amerikan yardımı İngiltere’ye akar; 7 Kasım’dan itibaren Sovyetler Birliği’ne de." }],
      [0.50, { en: "CHURCHILL, ON LEND-LEASE: “…the most unsordid act in the whole of recorded history.”",
               tr: "CHURCHILL, ÖDÜNÇ VERME VE KİRALAMA İÇİN: “…kayda geçmiş bütün tarihin en çıkar gözetmeyen eylemi.”" }]
    ] },
  { s: "desert", d: 10,
    p: { tanks: 5, trucks: 2, dust: true, guns: true },
    cap: { en: "LIBYA · 18 NOVEMBER 1941", tr: "LİBYA · 18 KASIM 1941" },
    sub: [
      [0.05, { en: "Operation Crusader. The British Eighth Army attacks to relieve Tobruk.",
               tr: "Crusader Harekâtı. İngiliz 8. Ordusu Tobruk’u kurtarmak için saldırır." }],
      [0.47, { en: "Weeks of tank battles follow; by early December Rommel must pull back.",
               tr: "Haftalarca tank savaşları sürer; Aralık başında Rommel geri çekilmek zorunda kalır." }]
    ] },
  { s: "map", d: 11,
    p: { region: "east",
         title: { en: "THE HIGH TIDE · NOVEMBER 1941", tr: "EN İLERİ NOKTA · KASIM 1941" },
         ink: "axis_1941_12",
         labels: ["leningrad", "tikhvin", "kalinin", "moscow", "tula", "kharkiv", "rostov", "sevastopol"],
         arrows: [
           { from: [40.6, 47.7], to: "rostov", side: "allied" },
           { from: "rostov", to: [38.7, 47.3], side: "allied" }
         ],
         rivers: ["don"] },
    sub: [
      [0.04, { en: "Rostov falls on 21 November. A week later the Red Army takes it back.",
               tr: "Rostov 21 Kasım’da düşer. Bir hafta sonra Kızıl Ordu kenti geri alır." }],
      [0.40, { en: "It is the first major German retreat of the war.",
               tr: "Bu, savaşın ilk büyük Alman geri çekilişidir." }],
      [0.70, { en: "Near Moscow, the last German push stalls in the frost.",
               tr: "Moskova önünde son Alman hamlesi ayazda tıkanır." }]
    ] },
  { s: "memorial", d: 10,
    p: { candles: 9, star: true, stone: true,
         inscription: { en: "RUMBULA · 30 NOVEMBER 1941", tr: "RUMBULA · 30 KASIM 1941" } },
    sub: [
      [0.06, { en: "In the Rumbula forest near Riga, the ghetto’s Jews are marched out and shot.",
               tr: "Riga yakınındaki Rumbula ormanında getto sakinleri yürütülüp kurşuna dizilir." }],
      [0.52, { en: "On 30 November and 8 December, some 25,000 people are killed.",
               tr: "30 Kasım ve 8 Aralık’ta 25.000 kadar kişi öldürülür." }]
    ] }
] };

/* ---------------------------------------------------------------- DECEMBER 1941 */
F["1941-12"] = { shots: [
  { s: "title", d: 4, p: {
      t: { en: "DECEMBER 1941", tr: "ARALIK 1941" },
      subT: { en: "A Date Which Will Live in Infamy", tr: "Utançla Anılacak Bir Gün" } } },
  { s: "winter", d: 11, look: "winter",
    p: { n: 10, rifles: true, ski: true, tanks: 2, forest: true, dir: 1 },
    cap: { en: "BEFORE MOSCOW · 5–6 DECEMBER 1941", tr: "MOSKOVA ÖNLERİ · 5–6 ARALIK 1941" },
    sub: [
      [0.05, { en: "In deep frost, Zhukov’s fresh reserves strike back before Moscow.",
               tr: "Dondurucu soğukta Jukov’un taze yedekleri Moskova önünde karşı saldırıya geçer." }],
      [0.44, { en: "Kalinin, Klin and Tikhvin are retaken. The Wehrmacht suffers its first great defeat.",
               tr: "Kalinin, Klin ve Tihvin geri alınır. Wehrmacht ilk büyük yenilgisini yaşar." }]
    ] },
  { s: "naval", d: 12, look: "dawn",
    p: { ships: 5, types: ["warship", "warship", "warship", "warship", "small"], skyMode: "dawn", planes: 4,
         burnIdx: 1 },
    cap: { en: "PEARL HARBOR, HAWAII · SUNDAY 7 DECEMBER", tr: "PEARL HARBOR, HAVAİ · 7 ARALIK PAZAR" },
    sub: [
      [0.03, { en: "Just before 8 a.m. on a Sunday, Japanese carrier planes attack.",
               tr: "Pazar sabahı 08.00’e doğru, uçak gemilerinden kalkan Japon uçakları saldırır." }],
      [0.37, { en: "NAVY RADIO: “AIR RAID PEARL HARBOR. THIS IS NOT DRILL.”",
               tr: "TELSİZ: “PEARL HARBOR’A HAVA SALDIRISI. BU TATBİKAT DEĞİL.”" }],
      [0.66, { en: "2,403 Americans are killed — 1,177 of them aboard the battleship Arizona.",
               tr: "2.403 Amerikalı ölür; bunların 1.177’si Arizona zırhlısındadır." }]
    ] },
  { s: "radio", d: 12,
    p: { family: true, dial: true },
    cap: { en: "WASHINGTON · 8 DECEMBER 1941", tr: "WASHINGTON · 8 ARALIK 1941" },
    sub: [
      [0.03, { en: "ROOSEVELT, TO CONGRESS: “Yesterday, December 7th, 1941—a date which will live in infamy—…”",
               tr: "ROOSEVELT, KONGRE’DE: “Dün, 7 Aralık 1941—utançla anılacak bir tarih—…”" }],
      [0.43, { en: "ROOSEVELT: “…the United States of America was suddenly and deliberately attacked…”",
               tr: "ROOSEVELT: “…Amerika Birleşik Devletleri ani ve kasıtlı bir saldırıya uğradı…”" }],
      [0.82, { en: "Congress declares war that afternoon.",
               tr: "Kongre o öğleden sonra savaş ilan eder." }]
    ] },
  { s: "map", d: 11,
    p: { region: "pacific",
         title: { en: "WAR IN THE PACIFIC · 7–8 DECEMBER 1941", tr: "PASİFİK’TE SAVAŞ · 7–8 ARALIK 1941" },
         ink: "japan_1941_12",
         labels: ["tokyo", "pearl_harbor", "midway", "wake", "guam", "manila", "hong_kong"],
         arrows: [
           { from: [150.0, 41.0], to: "pearl_harbor", via: [[172.0, 40.0], [196.0, 30.0]], side: "axis" },
           { from: [113.9, 22.9], to: "hong_kong", side: "axis" },
           { from: [120.6, 22.4], to: "manila", side: "axis" },
           { from: [145.7, 15.2], to: "guam", side: "axis" },
           { from: [167.7, 9.2], to: "wake", side: "axis" }
         ] },
    sub: [
      [0.04, { en: "Japan also strikes Malaya, Hong Kong, the Philippines and Wake.",
               tr: "Japonya Malaya, Hong Kong, Filipinler ve Wake’e de saldırır." }],
      [0.36, { en: "Off Malaya, the Prince of Wales and Repulse are sunk from the air.",
               tr: "Malaya açıklarında Prince of Wales ve Repulse havadan batırılır." }],
      [0.68, { en: "Hitler declares war on the US. Hong Kong falls at Christmas.",
               tr: "Hitler ABD’ye savaş ilan eder. Hong Kong Noel’de düşer." }]
    ] },
  { s: "memorial", d: 11, look: "winter",
    p: { candles: 12, star: true, stone: true,
         inscription: { en: "CHEŁMNO · 8 DECEMBER 1941", tr: "CHEŁMNO · 8 ARALIK 1941" } },
    sub: [
      [0.06, { en: "On 8 December, at Chełmno in occupied Poland, the first killing centre begins its work.",
               tr: "8 Aralık’ta işgal altındaki Polonya’da, Chełmno’da ilk ölüm merkezi faaliyete geçer." }],
      [0.52, { en: "Jews from nearby towns are murdered in gas vans. At least 150,000 will die there.",
               tr: "Yakın kasabaların Yahudileri gaz kamyonlarında öldürülür. Burada en az 150.000 kişi can verecektir." }]
    ] }
] };

})(window.WW2FILMS);
