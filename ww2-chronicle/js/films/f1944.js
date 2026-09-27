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
               tr: "Ama çıkarma birlikleri iç kesimlere ilerleyeceğine mevzilenir — Kesselring de çevrelerini tümenlerle kuşatır." }]
    ] },
  { s: "winter", d: 11, p: { n: 7, tanks: 3, blizzard: 1, dir: 1, rifles: 1 },
    sub: [
      [0.04, { en: "28 January. In a Ukrainian blizzard two Soviet fronts close a ring at Korsun. Nearly 60,000 German troops are trapped.",
               tr: "28 Ocak. Bir Ukrayna tipisinde iki Sovyet cephesi Korsun’da çemberi kapatır. 60.000’e yakın Alman askeri kıstırılır." }],
      [0.56, { en: "Only part of them will fight their way out, through the snow, in February.",
               tr: "Şubat’ta bunların ancak bir kısmı karların içinden savaşarak çemberi yarabilecek." }]
    ] }
] };

/* --------------------------------------------------------------- FEBRUARY */
F["1944-02"] = { shots: [
  { s: "title", d: 3.6, p: {
      t:    { en: "FEBRUARY 1944", tr: "ŞUBAT 1944" },
      subT: { en: "The Abbey on the Mountain", tr: "Dağdaki Manastır" } } },
  { s: "air", d: 12, p: { skyMode: "day", bombers: 9, fighters: 2, kind: "bomber" },
    sub: [
      [0.03, { en: "15 February. Monte Cassino — a 1,400-year-old abbey above the German line in Italy.",
               tr: "15 Şubat. Monte Cassino — İtalya’daki Alman hattına bakan 1.400 yıllık bir manastır." }],
      [0.35, { en: "229 bombers drop 1,150 tons of bombs on it. Some 230 civilians sheltering inside die.",
               tr: "229 bombardıman uçağı manastıra 1.150 ton bomba yağdırır. İçeri sığınan 230 kadar sivil ölür." }],
      [0.68, { en: "No German troops were inside. Now paratroopers move into the ruins and make them a fortress.",
               tr: "İçeride Alman askeri yoktu. Şimdi paraşütçüler yıkıntılara yerleşip orayı kaleye çevirir." }]
    ] },
  { s: "landing", d: 9, p: { craft: 3, smoke: 1, tracers: 1 },
    sub: [
      [0.04, { en: "16–20 February. At Anzio the Germans throw their full weight against the beachhead.",
               tr: "16–20 Şubat. Almanlar Anzio’daki çıkarma bölgesine bütün güçleriyle yüklenir." }],
      [0.52, { en: "The line bends, but holds — under the guns of the fleet and the bombers.",
               tr: "Hat eğilir ama kırılmaz — donanmanın topları ve bombardıman uçakları onu korur." }]
    ] },
  { s: "naval", d: 10, p: { ships: 4, types: ["carrier", "warship", "carrier", "small"], skyMode: "day", planes: 8, flash: 1 },
    sub: [
      [0.04, { en: "17–18 February. US carrier planes strike Truk, Japan’s great fleet anchorage in the central Pacific.",
               tr: "17–18 Şubat. ABD uçak gemilerinin uçakları, Japonya’nın Orta Pasifik’teki büyük donanma üssü Truk’u vurur." }],
      [0.52, { en: "Some 250 aircraft are destroyed and more than 40 ships sunk. Truk is finished as a base.",
               tr: "250 kadar uçak yok edilir, 40’tan fazla gemi batırılır. Truk artık üs olarak işe yaramaz." }]
    ] },
  { s: "air", d: 10, p: { skyMode: "day", bombers: 8, fighters: 6, contrails: 1, flak: 1, tracers: 1, kind: "bomber" },
    sub: [
      [0.04, { en: "20–25 February, Big Week. American bombers by day and the RAF by night hammer Germany’s aircraft factories.",
               tr: "20–25 Şubat, Büyük Hafta. Gündüz Amerikan, gece İngiliz bombardıman uçakları Almanya’nın uçak fabrikalarını döver." }],
      [0.54, { en: "Long-range Mustangs escort them all the way. The Luftwaffe’s fighter force starts to bleed out.",
               tr: "Uzun menzilli Mustang’lar onlara hedefe dek eşlik eder. Luftwaffe’nin avcı gücü erimeye başlar." }]
    ] },
  { s: "train", d: 9, p: { grim: 1, snow: 1, dir: 1 },
    sub: [
      [0.04, { en: "23 February. The NKVD begins deporting the whole Chechen and Ingush nations to Central Asia.",
               tr: "23 Şubat. NKVD, Çeçen ve İnguş halklarının tamamını Orta Asya’ya sürmeye başlar." }],
      [0.55, { en: "Nearly half a million people. At least a quarter of them will die in exile.",
               tr: "Yarım milyona yakın insan. En az dörtte biri sürgünde ölecek." }]
    ] }
] };

/* ------------------------------------------------------------------ MARCH */
F["1944-03"] = { shots: [
  { s: "title", d: 3.6, p: {
      t:    { en: "MARCH 1944", tr: "MART 1944" },
      subT: { en: "Under the Wire", tr: "Tellerin Altından" } } },
  { s: "train", d: 10, p: { grim: 1, dir: 1 },
    sub: [
      [0.04, { en: "19 March. German troops occupy Hungary, their wavering ally. Adolf Eichmann arrives with them.",
               tr: "19 Mart. Alman birlikleri, kararsızlaşan müttefikleri Macaristan’ı işgal eder. Adolf Eichmann da onlarla gelir." }],
      [0.52, { en: "Some 800,000 Jews live in Hungary — the last great Jewish community within Nazi reach.",
               tr: "Macaristan’da yaklaşık 800.000 Yahudi yaşıyor — Nazilerin erişebildiği son büyük Yahudi topluluğu." }]
    ] },
  { s: "noir", d: 10, p: { desk: 1, lamp: 1, papers: 1, figure: 1 },
    sub: [
      [0.04, { en: "Stalag Luft III, Silesia. Allied airmen have secretly dug a tunnel, Harry — 9 m deep and 102 m long.",
               tr: "Stalag Luft III esir kampı, Silezya. Havacı esirler gizlice Harry adlı bir tünel kazdı — 9 m derinde, 102 m boyunda." }],
      [0.56, { en: "In the huts, forgers make identity papers and tailors turn uniforms into civilian suits.",
               tr: "Barakalarda sahte evrak ustaları kimlik hazırlar, terziler üniformaları sivil kıyafete çevirir." }]
    ] },
  { s: "winter", d: 11, p: { n: 5, dir: 1 },
    sub: [
      [0.04, { en: "Night of 24–25 March. 76 men crawl out of the tunnel into the snow.",
               tr: "24’ü 25 Mart’a bağlayan gece. 76 kişi tünelden karların içine sürünerek çıkar." }],
      [0.36, { en: "73 are recaptured. On Hitler’s orders, 50 of them are shot by the Gestapo.",
               tr: "73’ü yeniden yakalanır. Hitler’in emriyle bunlardan 50’si Gestapo tarafından kurşuna dizilir." }],
      [0.7,  { en: "Only three reach freedom — two Norwegians and a Dutchman.",
               tr: "Özgürlüğe yalnızca üç kişi ulaşır — iki Norveçli ve bir Hollandalı." }]
    ] },
  { s: "landing", d: 10, p: { jungle: 1, craft: 3 },
    sub: [
      [0.04, { en: "In Burma, three Japanese divisions cross the Chindwin, heading for Imphal and Kohima — the gates of India.",
               tr: "Burma’da üç Japon tümeni Chindwin Nehri’ni geçip Hindistan’ın kapıları Imphal ve Kohima’ya yönelir." }],
      [0.54, { en: "They carry food for three weeks, counting on captured British supplies. The monsoon is coming.",
               tr: "Yanlarında üç haftalık erzak var; gerisini İngiliz depolarından ele geçirmeyi umuyorlar. Muson yaklaşıyor." }]
    ] }
] };

/* ------------------------------------------------------------------ APRIL */
F["1944-04"] = { shots: [
  { s: "title", d: 3.6, p: {
      t:    { en: "APRIL 1944", tr: "NİSAN 1944" },
      subT: { en: "Warnings and Rehearsals", tr: "Uyarılar ve Provalar" } } },
  { s: "tanks", d: 8, p: { n: 5, mud: 1, dir: -1 },
    sub: [
      [0.05, { en: "The spring thaw turns Ukraine to mud. The Soviet tanks keep rolling, and cross into Romania.",
               tr: "Eriyen karlar Ukrayna’yı çamur deryasına çevirir. Sovyet tankları durmaz, Romanya topraklarına girer." }]
    ] },
  { s: "map", d: 11, p: {
      compass: 1,
      labels: [
        { x: 0.30, y: 0.30, t: { en: "Odessa", tr: "Odessa" } },
        { x: 0.12, y: 0.24, t: { en: "ROMANIA", tr: "ROMANYA" } },
        { x: 0.56, y: 0.50, t: { en: "CRIMEA", tr: "KIRIM" }, s: 1.3 },
        { x: 0.47, y: 0.71, t: { en: "Sevastopol", tr: "Sivastopol" } },
        { x: 0.72, y: 0.47, t: { en: "Kerch", tr: "Kerç" } },
        { x: 0.44, y: 0.87, t: { en: "BLACK SEA", tr: "KARADENİZ" }, s: 1.2 }
      ],
      arrows: [[0.46, 0.14, 0.32, 0.27], [0.30, 0.16, 0.16, 0.20], [0.54, 0.24, 0.55, 0.44],
               [0.76, 0.52, 0.63, 0.56], [0.56, 0.58, 0.50, 0.66]],
      dots: [[0.30, 0.34], [0.49, 0.67]] },
    sub: [
      [0.04, { en: "10 April. The Red Army retakes Odessa; two days earlier it broke into the Crimea.",
               tr: "10 Nisan. Kızıl Ordu Odessa’yı geri alır; iki gün önce de Kırım’a girmişti." }],
      [0.52, { en: "By the end of the month German and Romanian troops are penned into Sevastopol, backs to the sea.",
               tr: "Ay sonunda Alman ve Rumen birlikleri, sırtları denize dayalı hâlde Sivastopol’e sıkışmıştır." }]
    ] },
  { s: "noir", d: 12, p: { desk: 1, lamp: 1, papers: 1 },
    sub: [
      [0.03, { en: "7 April. Two Slovak Jews, Rudolf Vrba and Alfred Wetzler, escape from Auschwitz.",
               tr: "7 Nisan. İki Slovak Yahudi, Rudolf Vrba ve Alfred Wetzler, Auschwitz’ten kaçar." }],
      [0.33, { en: "In Žilina they write down what they saw, and warn that Hungary’s Jews are next.",
               tr: "Žilina’da gördüklerini yazar ve sıranın Macaristan Yahudilerinde olduğunu bildirirler." }],
      [0.63, { en: "The report reaches the free world only in June — after deportations from Hungary have begun.",
               tr: "Rapor özgür dünyaya ancak Haziran’da ulaşır — Macaristan’dan sürgünler başladıktan sonra." }]
    ] },
  { s: "factory", d: 9, p: { sparks: 1, tanks: 1 },
    sub: [
      [0.05, { en: "21 April. Under Allied pressure, Türkiye halts its chrome exports to Germany.",
               tr: "21 Nisan. Müttefiklerin baskısıyla Türkiye, Almanya’ya krom ihracatını durdurur." }],
      [0.5,  { en: "Chrome goes into armour plate and machine tools. Germany must now live on its stockpiles.",
               tr: "Krom, zırh levhası ve takım tezgâhı demektir. Almanya artık stoklarıyla idare edecek." }]
    ] },
  { s: "naval", d: 10, p: { skyMode: "night", ships: 5, types: ["small", "small", "small", "small", "small"], convoy: 1, flash: 1, burnIdx: 1, sink: 1, sinkIdx: 2 },
    sub: [
      [0.04, { en: "27–28 April, Lyme Bay. German torpedo boats catch American landing ships rehearsing the invasion.",
               tr: "27–28 Nisan, Lyme Körfezi. Alman torpido botları çıkarma provası yapan Amerikan gemilerini yakalar." }],
      [0.54, { en: "749 men die. The disaster is kept secret — nothing may endanger the real landings.",
               tr: "749 kişi ölür. Felaket gizli tutulur — asıl çıkarmayı hiçbir şey tehlikeye atmamalıdır." }]
    ] }
] };

/* -------------------------------------------------------------------- MAY */
F["1944-05"] = { shots: [
  { s: "title", d: 3.6, p: {
      t:    { en: "MAY 1944", tr: "MAYIS 1944" },
      subT: { en: "Ruins and Exile", tr: "Yıkıntılar ve Sürgün" } } },
  { s: "barricade", d: 9, p: { ruins: 1, fires: 1, n: 6 },
    sub: [
      [0.04, { en: "9 May. After a final assault on the Sapun heights, Sevastopol falls to the Red Army.",
               tr: "9 Mayıs. Sapun sırtlarına son saldırının ardından Sivastopol Kızıl Ordu’nun eline geçer." }],
      [0.54, { en: "The Crimea is Soviet again. Thousands of Axis troops are lost at sea in the evacuation.",
               tr: "Kırım yeniden Sovyet toprağıdır. Tahliye sırasında binlerce Mihver askeri denizde can verir." }]
    ] },
  { s: "train", d: 12, p: { grim: 1, dir: -1 },
    sub: [
      [0.03, { en: "18 May, before dawn. NKVD troops knock on every Crimean Tatar door. Families get minutes to pack.",
               tr: "18 Mayıs, şafaktan önce. NKVD her Kırım Tatarı kapısını çalar; ailelere birkaç dakika verilir." }],
      [0.36, { en: "The whole nation is accused of treason. In three days, more than 190,000 people are loaded into cattle cars.",
               tr: "Bütün bir halk vatan hainliğiyle suçlanır. Üç günde 190.000’i aşkın insan hayvan vagonlarına bindirilir." }],
      [0.74, { en: "Most are sent to Uzbekistan. The journey east lasts weeks.",
               tr: "Çoğu Özbekistan’a gönderilir. Doğuya yolculuk haftalar sürer." }]
    ] },
  { s: "memorial", d: 12, p: { candles: 9 },
    sub: [
      [0.03, { en: "Thousands die on the way and in the first months, of hunger, thirst and disease.",
               tr: "Binlercesi yolda ve ilk aylarda açlıktan, susuzluktan ve hastalıktan ölür." }],
      [0.35, { en: "Estimates of the dead in the first years run from a fifth to nearly half of the deportees.",
               tr: "İlk yıllardaki ölümlerin tahminleri, sürülenlerin beşte birinden neredeyse yarısına uzanır." }],
      [0.67, { en: "Not until 1989 may Crimean Tatars return home. They remember it as Sürgün — the Exile.",
               tr: "Kırım Tatarları ancak 1989’da yurtlarına dönebilecek. Bu acıyı Sürgün diye anarlar." }]
    ] },
  { s: "flagraise", d: 10, p: { hill: 1, ruins: 1, n: 3 },
    sub: [
      [0.04, { en: "18 May. After four months and four battles, Anders’ Polish soldiers enter the ruined abbey of Monte Cassino.",
               tr: "18 Mayıs. Dört ay ve dört muharebeden sonra Anders’in Polonyalı askerleri Monte Cassino’nun yıkık manastırına girer." }],
      [0.56, { en: "Over the ruins they raise the Polish flag. The road to Rome is open.",
               tr: "Yıkıntıların üzerine Polonya bayrağını dikerler. Roma yolu açılmıştır." }]
    ] },
  { s: "naval", d: 8, p: { convoy: 1, ships: 7, types: ["warship", "small", "liner", "small", "small", "warship", "small"], skyMode: "dusk" },
    sub: [
      [0.05, { en: "In the ports of southern England, the invasion fleet gathers.",
               tr: "Güney İngiltere limanlarında çıkarma filosu toplanıyor." }],
      [0.5,  { en: "The date is set for early June. Everything now depends on the weather.",
               tr: "Tarih Haziran başı olarak belirlendi. Artık her şey havaya bağlı." }]
    ] }
] };

/* ------------------------------------------------------------------- JUNE */
F["1944-06"] = { shots: [
  { s: "title", d: 3.4, p: {
      t:    { en: "JUNE 1944", tr: "HAZİRAN 1944" },
      subT: { en: "The Longest Day", tr: "En Uzun Gün" } } },
  { s: "noir", d: 11, p: { desk: 1, lamp: 1, papers: 1 },
    sub: [
      [0.03, { en: "4 June. Rome falls — the first Axis capital taken. Across the Channel, a greater blow is ready.",
               tr: "4 Haziran. Roma düşer — ele geçirilen ilk Mihver başkenti. Manş’ın öte yakasında daha büyük darbe hazır." }],
      [0.46, { en: "EISENHOWER, Order of the Day: “The eyes of the world are upon you. The hopes and prayers of liberty-loving people everywhere march with you.”",
               tr: "EISENHOWER, günlük emrinde: “Dünyanın gözü üzerinizde. Her yerde özgürlüğü seven insanların umutları ve duaları sizinle birlikte yürüyor.”" }]
    ] },
  { s: "naval", d: 9, p: { convoy: 1, ships: 8, types: ["warship", "small", "small", "liner", "small", "warship", "small", "small"], skyMode: "night", moon: 1 },
    sub: [
      [0.04, { en: "Night of 5–6 June. Nearly 7,000 vessels cross the Channel through a break in the storm.",
               tr: "5’i 6 Haziran’a bağlayan gece. Fırtınadaki kısa bir aralıkta 7.000’e yakın gemi Manş’ı geçer." }],
      [0.54, { en: "After midnight, some 23,000 paratroopers and glider troops land behind the beaches.",
               tr: "Gece yarısından sonra yaklaşık 23.000 paraşütçü ve planör askeri kıyıların gerisine iner." }]
    ] },
  { s: "landing", d: 12, p: { craft: 6, cliff: 1, tracers: 1, smoke: 1 },
    sub: [
      [0.03, { en: "From 06:30, wave after wave hits five beaches — Utah, Omaha, Gold, Juno, Sword.",
               tr: "Saat 06.30’dan itibaren dalga dalga beş kıyıya çıkılır — Utah, Omaha, Gold, Juno, Sword." }],
      [0.36, { en: "At Omaha the first waves are cut down at the water’s edge — and the survivors climb the bluffs anyway.",
               tr: "Omaha’da ilk dalgalar su kıyısında biçilir — sağ kalanlar yine de yamaçlara tırmanır." }],
      [0.72, { en: "Omaha alone costs some 2,400 casualties.",
               tr: "Yalnız Omaha’nın bedeli 2.400 kadar kayıptır." }]
    ] },
  { s: "map", d: 12, p: {
      compass: 1,
      labels: [
        { x: 0.13, y: 0.30, t: { en: "London", tr: "Londra" } },
        { x: 0.10, y: 0.53, t: { en: "Normandy", tr: "Normandiya" } },
        { x: 0.18, y: 0.63, t: { en: "Paris", tr: "Paris" } },
        { x: 0.46, y: 0.36, t: { en: "Berlin", tr: "Berlin" } },
        { x: 0.61, y: 0.45, t: { en: "Warsaw", tr: "Varşova" } },
        { x: 0.75, y: 0.33, t: { en: "Minsk", tr: "Minsk" } },
        { x: 0.92, y: 0.20, t: { en: "Moscow", tr: "Moskova" } },
        { x: 0.70, y: 0.25, t: { en: "ARMY GROUP CENTRE", tr: "MERKEZ ORDULAR GRUBU" }, s: 0.9 }
      ],
      arrows: [[0.10, 0.40, 0.10, 0.49], [0.15, 0.41, 0.14, 0.50], [0.21, 0.49, 0.15, 0.34],
               [0.88, 0.26, 0.77, 0.31], [0.87, 0.38, 0.77, 0.36], [0.84, 0.50, 0.74, 0.42]],
      dots: [[0.13, 0.34], [0.46, 0.40], [0.75, 0.37], [0.92, 0.24]],
      front: [[0.80, 0.08], [0.83, 0.22], [0.82, 0.36], [0.74, 0.50], [0.68, 0.64], [0.66, 0.82]],
      frontShift: -40 },
    sub: [
      [0.03, { en: "By nightfall some 156,000 Allied troops are ashore. More than 4,000 have died.",
               tr: "Akşama dek 156.000 kadar Müttefik askeri karaya çıkmıştır. 4.000’den fazlası ölmüştür." }],
      [0.36, { en: "13 June. The first V-1 flying bombs fall on London.",
               tr: "13 Haziran. İlk V-1 uçan bombaları Londra’ya düşer." }],
      [0.6,  { en: "22 June — three years to the day after Barbarossa — Operation Bagration tears Army Group Centre apart.",
               tr: "22 Haziran — Barbarossa’dan tam üç yıl sonra — Bagration Harekâtı Alman Merkez Ordular Grubu’nu parçalar." }]
    ] },
  { s: "naval", d: 9, p: { ships: 5, types: ["carrier", "warship", "carrier", "small", "warship"], skyMode: "day", planes: 9, flash: 1 },
    sub: [
      [0.04, { en: "19–20 June. The Philippine Sea — the largest carrier battle in history.",
               tr: "19–20 Haziran. Filipin Denizi — tarihin en büyük uçak gemisi muharebesi." }],
      [0.46, { en: "Japan loses three carriers and some 600 aircraft. American pilots liken it to a turkey shoot.",
               tr: "Japonya üç uçak gemisi ve 600 kadar uçak yitirir. Amerikalı pilotlar bunu hindi avına benzetir." }]
    ] }
] };

/* ------------------------------------------------------------------- JULY */
F["1944-07"] = { shots: [
  { s: "title", d: 3.6, p: {
      t:    { en: "JULY 1944", tr: "TEMMUZ 1944" },
      subT: { en: "The Briefcase", tr: "Evrak Çantası" } } },
  { s: "march", d: 10, p: { n: 14, mood: "grim", city: 1, dir: 1 },
    sub: [
      [0.04, { en: "3 July. Minsk is liberated. East of the city, some 100,000 German soldiers are cut off.",
               tr: "3 Temmuz. Minsk kurtarılır. Şehrin doğusunda yaklaşık 100.000 Alman askeri kuşatmada kalır." }],
      [0.52, { en: "17 July. 57,000 of the prisoners are marched through Moscow. Behind them, water trucks wash the streets.",
               tr: "17 Temmuz. Esirlerden 57.000’i Moskova sokaklarından geçirilir. Arkalarından arazözler yolları yıkar." }]
    ] },
  { s: "deck", d: 9, p: { guns: 1, planes: 4 },
    sub: [
      [0.04, { en: "9 July. Saipan falls. From its airfields, B-29s will be able to reach Tokyo.",
               tr: "9 Temmuz. Saipan düşer. Adadaki havaalanlarından kalkan B-29’lar artık Tokyo’ya ulaşabilecek." }],
      [0.56, { en: "18 July. In Tokyo, Prime Minister Tojo resigns.",
               tr: "18 Temmuz. Tokyo’da Başbakan Tojo istifa eder." }]
    ] },
  { s: "noir", d: 12, p: { blinds: 1, lamp: 1, desk: 1, figure: 1 },
    sub: [
      [0.03, { en: "20 July, 12:42. At Hitler’s headquarters, the bomb in Colonel Stauffenberg’s briefcase explodes.",
               tr: "20 Temmuz, 12.42. Hitler’in karargâhında Albay Stauffenberg’in çantasındaki bomba patlar." }],
      [0.36, { en: "Hitler survives. By night the coup has failed; Stauffenberg is shot in Berlin after midnight.",
               tr: "Hitler kurtulur. Darbe akşama çöker; Stauffenberg gece yarısı Berlin’de kurşuna dizilir." }],
      [0.7,  { en: "STAUFFENBERG, as witnesses recalled: “Long live sacred Germany!”",
               tr: "STAUFFENBERG, tanıkların aktardığına göre: “Yaşasın kutsal Almanya!”" }]
    ] },
  { s: "memorial", d: 11, p: { candles: 7, fence: 1 },
    sub: [
      [0.04, { en: "23–24 July. Soviet troops reach Majdanek, near Lublin — the first major Nazi camp the Allies enter.",
               tr: "23–24 Temmuz. Sovyet askerleri Lublin yakınındaki Majdanek’e ulaşır — Müttefiklerin girdiği ilk büyük Nazi kampı." }],
      [0.5,  { en: "Tens of thousands were murdered here, most of them Jews. Soon the cameras arrive; the world begins to see.",
               tr: "Burada on binlerce insan öldürüldü, çoğu Yahudiydi. Kısa süre sonra kameralar gelir; dünya görmeye başlar." }]
    ] },
  { s: "city", d: 8, p: { skyMode: "dusk", landmark: "none", lights: 1 },
    sub: [
      [0.05, { en: "Late July. The Red Army nears Warsaw, and Moscow radio calls on the city to rise.",
               tr: "Temmuz sonu. Kızıl Ordu Varşova’ya yaklaşır; Moskova radyosu şehri ayaklanmaya çağırır." }],
      [0.55, { en: "The Home Army sets its hour — 17:00 on 1 August.",
               tr: "Armia Krajowa saatini belirler — 1 Ağustos, saat 17.00." }]
    ] }
] };

/* ----------------------------------------------------------------- AUGUST */
F["1944-08"] = { shots: [
  { s: "title", d: 3.6, p: {
      t:    { en: "AUGUST 1944", tr: "AĞUSTOS 1944" },
      subT: { en: "Cities Rise", tr: "Şehirler Ayaklanıyor" } } },
  { s: "barricade", d: 11, p: { fires: 1, flags: 1, n: 8, ruins: 1 },
    sub: [
      [0.04, { en: "1 August, 17:00 — W-hour. Warsaw rises. Tens of thousands of Home Army fighters, most without weapons, attack the Germans.",
               tr: "1 Ağustos, saat 17.00 — W saati. Varşova ayaklanır. Çoğu silahsız on binlerce Armia Krajowa savaşçısı Almanlara saldırır." }],
      [0.52, { en: "They count on the Red Army across the Vistula. It halts — and Stalin denies Allied supply planes his airfields.",
               tr: "Vistül’ün karşısındaki Kızıl Ordu’ya güvenirler. Ordu durur; Stalin, Müttefik ikmal uçaklarına havaalanlarını kapatır." }]
    ] },
  { s: "noir", d: 10, p: { desk: 1, lamp: 1, papers: 1, blinds: 1 },
    sub: [
      [0.04, { en: "2 August. In Ankara, the Grand National Assembly votes to break off relations with Germany.",
               tr: "2 Ağustos. Ankara’da Türkiye Büyük Millet Meclisi, Almanya ile ilişkilerin kesilmesini onaylar." }],
      [0.5,  { en: "23 August. In Bucharest, King Michael has Marshal Antonescu arrested. Romania changes sides — and Germany loses its oil.",
               tr: "23 Ağustos. Bükreş’te Kral Mihai, Mareşal Antonescu’yu tutuklatır. Romanya saf değiştirir — Almanya petrolünü yitirir." }]
    ] },
  { s: "landing", d: 9, p: { craft: 5, smoke: 1 },
    sub: [
      [0.04, { en: "15 August. Operation Dragoon. Allied troops land on the French Riviera, between Toulon and Cannes.",
               tr: "15 Ağustos. Dragoon Harekâtı. Müttefik askerleri Toulon ile Cannes arasında Fransız Rivierası’na çıkar." }],
      [0.54, { en: "French divisions come ashore with them. Within two weeks, Toulon and Marseille are free.",
               tr: "Fransız tümenleri de onlarla karaya çıkar. İki hafta içinde Toulon ve Marsilya kurtulur." }]
    ] },
  { s: "tanks", d: 9, p: { n: 3, wrecks: 1, dir: 1 },
    sub: [
      [0.04, { en: "21 August. Polish and Canadian troops close the Falaise pocket.",
               tr: "21 Ağustos. Polonyalı ve Kanadalı birlikler Falaise cebini kapatır." }],
      [0.46, { en: "Some 10,000 to 15,000 Germans die inside it; 40,000 to 50,000 are taken prisoner.",
               tr: "Cepte 10.000 ile 15.000 arası Alman askeri ölür; 40.000 ile 50.000 arası esir düşer." }]
    ] },
  { s: "city", d: 11, p: { skyMode: "day", landmark: "eiffel", crowd: 1, flags: 1 },
    sub: [
      [0.04, { en: "25 August. Paris rose on the 19th; now Leclerc’s tanks and American infantry roll in.",
               tr: "25 Ağustos. 19’unda ayaklanan Paris’e Leclerc’in zırhlıları ve Amerikan piyadeleri girer." }],
      [0.44, { en: "DE GAULLE, at the Hôtel de Ville: “Paris! Paris outraged! Paris broken! Paris martyred! But Paris liberated!”",
               tr: "DE GAULLE, Paris Belediye Sarayı’nda: “Paris! Aşağılanmış Paris! Kırılmış Paris! Şehit edilmiş Paris! Ama kurtulmuş Paris!”" }]
    ] }
] };

/* -------------------------------------------------------------- SEPTEMBER */
F["1944-09"] = { shots: [
  { s: "title", d: 3.6, p: {
      t:    { en: "SEPTEMBER 1944", tr: "EYLÜL 1944" },
      subT: { en: "A Bridge Too Far", tr: "Fazla Uzak Bir Köprü" } } },
  { s: "tanks", d: 9, p: { n: 4, dir: 1 },
    sub: [
      [0.04, { en: "3 September. British tanks enter Brussels — five years to the day after Britain went to war.",
               tr: "3 Eylül. İngiliz tankları Brüksel’e girer — İngiltere’nin savaşa girişinden tam beş yıl sonra." }],
      [0.52, { en: "Next day Antwerp falls, its port intact — but the Germans still hold the estuary to the sea.",
               tr: "Ertesi gün Anvers limanıyla birlikte sağlam ele geçer — ama denize açılan haliç Almanlarda kalır." }]
    ] },
  { s: "city", d: 9, p: { skyMode: "night", landmark: "bigben" },
    sub: [
      [0.04, { en: "8 September, 18:40. A V-2 rocket falls on Chiswick, in west London. Three people are killed.",
               tr: "8 Eylül, saat 18.40. Bir V-2 roketi Londra’nın batısında Chiswick’e düşer. Üç kişi ölür." }],
      [0.54, { en: "It falls faster than sound. No siren, no warning — nothing to hear until the blast.",
               tr: "Sesten hızlı düşer. Ne siren vardır ne uyarı — patlamaya dek duyulacak hiçbir şey yoktur." }]
    ] },
  { s: "air", d: 10, p: { skyMode: "day", bombers: 10, fighters: 4, flak: 1, kind: "bomber" },
    sub: [
      [0.04, { en: "17 September. Market Garden — the largest airborne operation yet. Some 35,000 men will land in Holland.",
               tr: "17 Eylül. Market Garden — o güne dek en büyük hava indirme harekâtı. Hollanda’ya 35.000 kadar asker inecek." }],
      [0.52, { en: "They must hold a chain of bridges for the tanks. The last one, over the Rhine, is at Arnhem.",
               tr: "Tanklar için bir köprüler zincirini tutmaları gerek. Sonuncusu Arnhem’de, Ren’in üzerinde." }]
    ] },
  { s: "march", d: 10, p: { n: 10, mood: "weary", dir: -1 },
    sub: [
      [0.04, { en: "At Arnhem, some 740 British paratroopers hold one end of the bridge for nearly four days. The tanks never come.",
               tr: "Arnhem’de 740 kadar İngiliz paraşütçü köprünün bir ucunu dört güne yakın tutar. Tanklar hiç gelmez." }],
      [0.54, { en: "Night of 25 September. Of some 10,000 men landed at Arnhem, about 2,400 get back across the Rhine.",
               tr: "25 Eylül gecesi. Arnhem’e inen yaklaşık 10.000 kişiden ancak 2.400 kadarı Ren’in öte yakasına geçebilir." }]
    ] },
  { s: "barricade", d: 9, p: { fires: 1, flags: 1, ruins: 1, n: 6 },
    sub: [
      [0.04, { en: "In Warsaw, the Old Town falls on 2 September; its defenders escape through the sewers.",
               tr: "Varşova’da Eski Şehir 2 Eylül’de düşer; savunucuları kanalizasyondan kaçar." }],
      [0.52, { en: "On 14 September the Soviets take Praga, across the river — and go no further. Warsaw fights on alone.",
               tr: "14 Eylül’de Sovyetler nehrin karşısındaki Praga’yı alır — ve durur. Varşova tek başına savaşır." }]
    ] }
] };

/* ---------------------------------------------------------------- OCTOBER */
F["1944-10"] = { shots: [
  { s: "title", d: 3.6, p: {
      t:    { en: "OCTOBER 1944", tr: "EKİM 1944" },
      subT: { en: "Surrender and Return", tr: "Teslim ve Dönüş" } } },
  { s: "memorial", d: 11, p: { candles: 8 },
    sub: [
      [0.04, { en: "2 October. After 63 days, Warsaw capitulates. Between 150,000 and 200,000 of its civilians are dead.",
               tr: "2 Ekim. 63 günün sonunda Varşova teslim olur. Sivillerinden 150.000 ile 200.000 arası hayatını kaybetmiştir." }],
      [0.52, { en: "The survivors are driven out. On Hitler’s order, demolition squads begin to raze the empty city, street by street.",
               tr: "Hayatta kalanlar şehirden sürülür. Hitler’in emriyle yıkım birlikleri boşaltılan şehri sokak sokak yerle bir etmeye başlar." }]
    ] },
  { s: "noir", d: 10, p: { desk: 1, lamp: 1, blinds: 1, figure: 1 },
    sub: [
      [0.04, { en: "14 October. Two generals call on Rommel near Ulm. Linked to the July plot, he is given a choice — poison, or a trial.",
               tr: "14 Ekim. İki general Rommel’in kapısını çalar. Suikastla adı anılan mareşale bir seçim sunulur — zehir ya da mahkeme." }],
      [0.54, { en: "To protect his family he takes the poison. Germany is told he died of his wounds; he gets a state funeral.",
               tr: "Ailesini korumak için zehri seçer. Almanya’ya yaralarından öldüğü söylenir; devlet töreniyle gömülür." }]
    ] },
  { s: "tanks", d: 8, p: { n: 3, dir: 1, wrecks: 1 },
    sub: [
      [0.05, { en: "21 October. Aachen, Charlemagne’s city, surrenders — the first German city to fall to the Allies.",
               tr: "21 Ekim. Şarlman’ın şehri Aachen teslim olur — Müttefiklerin aldığı ilk Alman şehri." }],
      [0.55, { en: "It is a field of rubble. Beyond it, the Hürtgen Forest waits.",
               tr: "Şehir bir moloz yığınıdır. Ötesinde Hürtgen Ormanı beklemektedir." }]
    ] },
  { s: "landing", d: 10, p: { craft: 5, jungle: 1 },
    sub: [
      [0.04, { en: "20 October. American troops land on Leyte, in the central Philippines.",
               tr: "20 Ekim. Amerikan birlikleri Filipinler’in ortasındaki Leyte adasına çıkar." }],
      [0.4,  { en: "MACARTHUR, on the beach: “People of the Philippines, I have returned. By the grace of Almighty God our forces stand again on Philippine soil.”",
               tr: "MACARTHUR, kumsalda: “Filipinler halkı, geri döndüm. Yüce Tanrı’nın izniyle kuvvetlerimiz yeniden Filipin topraklarında.”" }]
    ] },
  { s: "naval", d: 12, p: { ships: 6, types: ["carrier", "small", "small", "warship", "warship", "carrier"], skyMode: "day", flash: 1, planes: 6, burnIdx: 0 },
    sub: [
      [0.03, { en: "23–26 October. Leyte Gulf, the largest naval battle ever fought.",
               tr: "23–26 Ekim. Leyte Körfezi, tarihin en büyük deniz savaşı." }],
      [0.27, { en: "Off Samar, Taffy 3’s destroyers charge Kurita’s battleships to save their carriers. Kurita turns back.",
               tr: "Samar’da Taffy 3’ün muhripleri, gemilerini korumak için Kurita’nın zırhlılarına atılır. Kurita geri çekilir." }],
      [0.63, { en: "Japan loses four carriers and the giant battleship Musashi. The first kamikazes strike the fleet.",
               tr: "Japonya dört uçak gemisini ve dev zırhlı Musashi’yi yitirir. İlk kamikazeler filoyu vurur." }]
    ] }
] };

/* --------------------------------------------------------------- NOVEMBER */
F["1944-11"] = { shots: [
  { s: "title", d: 3.6, p: {
      t:    { en: "NOVEMBER 1944", tr: "KASIM 1944" },
      subT: { en: "The Long Autumn", tr: "Uzun Sonbahar" } } },
  { s: "radio", d: 9, p: { mic: 1, dial: 1 },
    sub: [
      [0.05, { en: "7 November. Roosevelt is elected to a fourth term — no other president has won more than two.",
               tr: "7 Kasım. Roosevelt dördüncü kez başkan seçilir — ikiden fazla dönem kazanan tek başkan." }],
      [0.56, { en: "Few voters know how ill he is.",
               tr: "Seçmenlerin pek azı onun ne kadar hasta olduğunu bilir." }]
    ] },
  { s: "naval", d: 10, p: { ships: 1, types: ["warship"], ice: 1, flash: 1, sink: 1, sinkIdx: 0, planes: 6, skyMode: "day" },
    sub: [
      [0.04, { en: "12 November. Off Tromsø, in Arctic Norway, RAF Lancasters drop 5.4-tonne Tallboy bombs on the battleship Tirpitz.",
               tr: "12 Kasım. Kuzey Norveç’te Tromsø açıklarında RAF’ın Lancaster’ları Tirpitz zırhlısına 5,4 tonluk Tallboy bombaları atar." }],
      [0.54, { en: "Hit at least twice, she capsizes within minutes. Between 940 and 1,204 of her crew die.",
               tr: "En az iki isabet alan gemi dakikalar içinde alabora olur. Mürettebatından 940 ile 1.204 arası kişi ölür." }]
    ] },
  { s: "tanks", d: 9, p: { n: 4, mud: 1, dir: 1 },
    sub: [
      [0.04, { en: "In Lorraine, Patton’s Third Army slogs through rain and mud for Metz. The city falls on 22 November.",
               tr: "Lorraine’de Patton’ın 3. Ordusu yağmur ve çamur içinde Metz için boğuşur. Şehir 22 Kasım’da düşer." }],
      [0.52, { en: "Next day, Leclerc’s French armour breaks through the Vosges to Strasbourg, on the Rhine.",
               tr: "Ertesi gün Leclerc’in Fransız zırhlıları Vosges Dağları’nı aşıp Ren kıyısındaki Strazburg’a girer." }]
    ] },
  { s: "air", d: 10, p: { skyMode: "day", bombers: 7, kind: "b29", contrails: 1, flak: 1 },
    sub: [
      [0.04, { en: "24 November. 111 B-29 Superfortresses fly from the Marianas to Tokyo — the first raid on the capital since 1942.",
               tr: "24 Kasım. 111 B-29 Superfortress Marianalar’dan Tokyo’ya uçar — 1942’den beri başkente yapılan ilk saldırı." }],
      [0.54, { en: "At 9,000 metres the jet stream scatters their bombs. The planners will soon change their tactics.",
               tr: "9.000 metrede jet akımı bombalarını savurur. Planlamacılar yakında taktik değiştirecek." }]
    ] },
  { s: "naval", d: 9, p: { convoy: 1, ships: 6, types: ["liner", "small", "liner", "liner", "small", "liner"], skyMode: "day" },
    sub: [
      [0.04, { en: "The Scheldt estuary is cleared at last, at a cost of 12,873 Allied casualties — half of them Canadian.",
               tr: "Scheldt Halici sonunda temizlenir; bedeli 12.873 Müttefik kaybıdır — yarısı Kanadalı." }],
      [0.52, { en: "28 November. The first convoy docks at Antwerp. The Allied armies finally have their port.",
               tr: "28 Kasım. İlk konvoy Anvers’e yanaşır. Müttefik orduları nihayet limanlarına kavuşur." }]
    ] }
] };

/* --------------------------------------------------------------- DECEMBER */
F["1944-12"] = { shots: [
  { s: "title", d: 3.6, p: {
      t:    { en: "DECEMBER 1944", tr: "ARALIK 1944" },
      subT: { en: "Fog in the Ardennes", tr: "Ardenler’de Sis" } } },
  { s: "winter", d: 10, p: { n: 6, tanks: 3, blizzard: 1, dir: 1, rifles: 1 },
    sub: [
      [0.04, { en: "16 December, 05:30. Out of fog and snow, three German armies strike the thinly held Ardennes front.",
               tr: "16 Aralık, saat 05.30. Sis ve karın içinden üç Alman ordusu, zayıf tutulan Ardenler cephesine saldırır." }],
      [0.52, { en: "Hitler’s last gamble in the West aims at Antwerp. Low cloud keeps Allied aircraft on the ground.",
               tr: "Hitler’in Batı’daki son kumarının hedefi Anvers’tir. Alçak bulutlar Müttefik uçaklarını yerde tutar." }]
    ] },
  { s: "memorial", d: 9, p: { candles: 5 },
    sub: [
      [0.04, { en: "17 December. At the Baugnez crossroads near Malmedy, SS troops shoot 84 American prisoners in a snowy field.",
               tr: "17 Aralık. Malmedy yakınındaki Baugnez kavşağında SS askerleri 84 Amerikan esirini karlı bir tarlada kurşuna dizer." }],
      [0.56, { en: "Word of it spreads along the front within hours.",
               tr: "Haber birkaç saat içinde bütün cepheye yayılır." }]
    ] },
  { s: "noir", d: 12, p: { desk: 1, lamp: 1, papers: 1 },
    sub: [
      [0.03, { en: "Bastogne is surrounded. On 22 December, German envoys bring a written demand to surrender.",
               tr: "Bastogne kuşatılmıştır. 22 Aralık’ta Alman elçileri yazılı bir teslim çağrısı getirir." }],
      [0.34, { en: "GENERAL McAULIFFE, in writing: “To the German Commander. NUTS! The American Commander.”",
               tr: "GENERAL McAULIFFE, yazılı yanıtında: “Alman Komutana. NUTS! Amerikan Komutan.”" }],
      [0.68, { en: "Colonel Harper explains to the baffled envoys — in plain English, go to hell.",
               tr: "Albay Harper şaşkın elçilere açıklar — NUTS, kabaca cehenneme kadar yolunuz var demek." }]
    ] },
  { s: "air", d: 10, p: { skyMode: "day", fighters: 7, contrails: 1, kind: "fighter" },
    sub: [
      [0.04, { en: "23 December. The skies clear. Supplies drop onto Bastogne; Allied fighter-bombers hunt the German columns.",
               tr: "23 Aralık. Gökyüzü açılır. Bastogne’a paraşütle ikmal atılır; Müttefik avcı-bombardıman uçakları Alman kollarını avlar." }],
      [0.54, { en: "26 December. Patton’s tanks reach Bastogne. Out of fuel, the German spearheads stall before the Meuse.",
               tr: "26 Aralık. Patton’ın tankları Bastogne’a ulaşır. Yakıtı biten Alman öncüleri Meuse’e varamadan durur." }]
    ] },
  { s: "city", d: 8, p: { skyMode: "night", snow: 1, burn: 1, landmark: "none" },
    sub: [
      [0.05, { en: "26 December. Far to the east, the Red Army closes its ring around Budapest.",
               tr: "26 Aralık. Çok doğuda, Kızıl Ordu Budapeşte’nin çevresindeki çemberi kapatır." }],
      [0.52, { en: "Some 800,000 civilians are trapped inside for a siege of seven weeks.",
               tr: "Yaklaşık 800.000 sivil, yedi hafta sürecek bir kuşatmanın içinde kalır." }]
    ] }
] };

})(window.WW2FILMS);
