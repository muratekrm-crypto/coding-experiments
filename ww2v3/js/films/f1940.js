/* THE SECOND WORLD WAR, MONTH BY MONTH — month films, January–December 1940.
   Film data only (SPEC §9.3): silent, subtitled; speech carries a speaker label (§9.4).
   Quotations are documented wording (SPEC Appendix A or checked sources), trimmed with “…” only. */
window.WW2FILMS = window.WW2FILMS || {};
(function (F) {

/* ---------------------------------------------------------------- JANUARY 1940 */
F["1940-01"] = { shots: [
  { s: "title", d: 4, p: {
      t: { en: "JANUARY 1940", tr: "OCAK 1940" },
      subT: { en: "Forty Below", tr: "Eksi Kırk" } } },
  { s: "map", d: 12, look: "winter",
    p: { region: "north",
         title: { en: "THE RAATE ROAD · 1–7 JANUARY 1940", tr: "RAATE YOLU · 1–7 OCAK 1940" },
         labels: ["suomussalmi", { at: [29.95, 64.8], t: { en: "Raate", tr: "Raate" } },
                  "helsinki", "viipuri", "leningrad"],
         arrows: [{ from: [31.4, 64.85], to: [29.5, 64.83], side: "soviet" }],
         stains: [{ at: [29.5, 64.83], km: 30 }],
         countries: ["finland", "ussr"] },
    sub: [
      [0.05, { en: "On the Raate road the Finns trap a second Soviet division, strung out in the forest.",
               tr: "Raate yolunda Finler, ormanda uzayıp giden ikinci bir Sovyet tümenini kuşatır." }],
      [0.48, { en: "By 7 January it is destroyed, in cold that falls to minus 40.",
               tr: "7 Ocak’a dek tümen, eksi 40 dereceye varan soğukta yok edilir." }]
    ] },
  { s: "city", d: 10,
    p: { skyMode: "day", landmark: "bigben", crowd: 2 },
    cap: { en: "LONDON · 8 JANUARY 1940", tr: "LONDRA · 8 OCAK 1940" },
    sub: [
      [0.06, { en: "Britain rations bacon, butter and sugar. Ration books go into every home.",
               tr: "İngiltere’de domuz pastırması, tereyağı ve şeker karneye bağlanır; karne her eve girer." }],
      [0.50, { en: "In the West it is still the Phoney War, in the coldest winter in decades.",
               tr: "Batı’da, onlarca yılın en soğuk kışında Garip Savaş sürer." }]
    ] },
  { s: "noir", d: 12,
    p: { desk: true, lamp: true, papers: true, smoke: true, figure: true, phone: true },
    cap: { en: "MECHELEN-AAN-DE-MAAS · 10 JANUARY", tr: "MECHELEN-AAN-DE-MAAS · 10 OCAK" },
    sub: [
      [0.05, { en: "A lost German plane lands in Belgium. Aboard are plans for the attack in the West.",
               tr: "Kaybolan bir Alman uçağı Belçika’ya iner; içinde Batı’ya taarruz planları vardır." }],
      [0.47, { en: "Major Reinberger cannot burn them all. Hitler postpones; the plan will be recast.",
               tr: "Binbaşı Reinberger belgelerin hepsini yakamaz. Hitler erteler; plan yeniden yazılacaktır." }]
    ] },
  { s: "winter", d: 12, look: "winter",
    p: { n: 7, tanks: 2, forest: true, fires: 1, rifles: true, dir: -1 },
    sub: [
      [0.05, { en: "CHURCHILL, BY RADIO, 20 JANUARY: “…Finland shows what free men can do.”",
               tr: "CHURCHILL, RADYODA, 20 OCAK: “…Finlandiya, özgür insanların neler yapabileceğini gösteriyor.”" }],
      [0.50, { en: "But Moscow is massing fresh armies under Timoshenko for the Isthmus.",
               tr: "Ama Moskova, Timoşenko komutasında Kıstak’a yeni ordular yığar." }]
    ] }
] };

/* ---------------------------------------------------------------- FEBRUARY 1940 */
F["1940-02"] = { shots: [
  { s: "title", d: 4, p: {
      t: { en: "FEBRUARY 1940", tr: "ŞUBAT 1940" },
      subT: { en: "The Navy’s Here", tr: "Donanma Geldi" } } },
  { s: "map", d: 12, look: "winter",
    p: { region: "north",
         title: { en: "THE KARELIAN ISTHMUS · FEBRUARY 1940", tr: "KARELYA KISTAĞI · ŞUBAT 1940" },
         labels: ["viipuri", "leningrad", "lake_ladoga", "helsinki",
                  { at: [28.9, 60.52], t: { en: "Summa", tr: "Summa" } }],
         front: [[28.7, 60.33], [29.2, 60.45], [29.8, 60.5], [30.5, 60.56]],
         frontTo: [[28.55, 60.55], [28.95, 60.62], [29.5, 60.62], [30.1, 60.6], [30.5, 60.56]],
         arrows: [{ from: [29.6, 60.2], to: [28.95, 60.55], side: "soviet" }],
         countries: ["finland", "ussr"] },
    sub: [
      [0.05, { en: "On 1 February the Red Army opens a massive bombardment of the Mannerheim Line.",
               tr: "1 Şubat’ta Kızıl Ordu, Mannerheim Hattı’nı ağır bir bombardımana tutar." }],
      [0.42, { en: "In mid-February it breaks through at Summa; the Finns fall back on Viipuri.",
               tr: "Şubat ortasında Summa’da hattı yarar; Finler Viipuri’ye doğru çekilir." }],
      [0.76, { en: "London and Paris plan aid — via Narvik.",
               tr: "Londra ve Paris, Narvik üzerinden yardım planlar." }]
    ] },
  { s: "train", d: 11, look: "winter",
    p: { grim: true, snow: true, night: true, kind: "freight", dir: 1 },
    cap: { en: "EASTERN POLAND · 10 FEBRUARY 1940", tr: "DOĞU POLONYA · 10 ŞUBAT 1940" },
    sub: [
      [0.06, { en: "In deep frost the NKVD loads Polish families into freight wagons.",
               tr: "NKVD, dondurucu ayazda Polonyalı aileleri yük vagonlarına bindirir." }],
      [0.48, { en: "Some 140,000 are sent to the Russian north and Siberia in this first wave.",
               tr: "Bu ilk dalgada yaklaşık 140.000 kişi Rusya’nın kuzeyine ve Sibirya’ya sürülür." }]
    ] },
  { s: "naval", d: 12, look: "noir",
    p: { ships: 2, types: ["warship", "cargo"], skyMode: "night", ice: true },
    cap: { en: "JØSSINGFJORD, NORWAY · 16 FEBRUARY", tr: "JØSSINGFJORD, NORVEÇ · 16 ŞUBAT" },
    sub: [
      [0.03, { en: "HMS Cossack boards the Altmark, which holds 299 British seamen.",
               tr: "HMS Cossack, 299 İngiliz denizciyi tutan Altmark’ı borda eder." }],
      [0.33, { en: "BOARDERS, AS REPORTED: “Any British down there?”",
               tr: "BORDA EKİBİ, AKTARILANA GÖRE: “Aşağıda İngiliz var mı?”" }],
      [0.54, { en: "PRISONERS: “Yes! We’re all British!”",
               tr: "ESİRLER: “Evet! Hepimiz İngiliz’iz!”" }],
      [0.74, { en: "BOARDERS: “Come on up then. The Navy’s here!”",
               tr: "BORDA EKİBİ: “Çıkın o zaman. Donanma geldi!”" }]
    ] },
  { s: "noir", d: 11,
    p: { wallmap: true, lamp: true, desk: true, figure: true },
    cap: { en: "BERLIN · 17 FEBRUARY 1940", tr: "BERLİN · 17 ŞUBAT 1940" },
    sub: [
      [0.06, { en: "General von Manstein shows Hitler a bolder plan — the main blow through the Ardennes.",
               tr: "General von Manstein, Hitler’e daha cüretkâr bir plan sunar — asıl darbe Ardenler’den." }],
      [0.52, { en: "Within a week it becomes the plan for the attack in the West.",
               tr: "Bir hafta içinde Batı taarruzunun planı olur." }]
    ] }
] };

/* ---------------------------------------------------------------- MARCH 1940 */
F["1940-03"] = { shots: [
  { s: "title", d: 4, p: {
      t: { en: "MARCH 1940", tr: "MART 1940" },
      subT: { en: "A Hard Peace", tr: "Ağır Bir Barış" } } },
  { s: "map", d: 12,
    p: { region: "north",
         title: { en: "THE MOSCOW PEACE · 12 MARCH 1940", tr: "MOSKOVA BARIŞI · 12 MART 1940" },
         labels: ["helsinki", "viipuri", "leningrad", "lake_ladoga",
                  { at: [29.4, 61.25], t: { en: "CEDED KARELIA", tr: "TERK EDİLEN KARELYA" } },
                  { at: [22.95, 59.83], t: { en: "Hanko (leased)", tr: "Hanko (kiralık)" } }],
         front: [[27.8, 60.55], [28.6, 60.95], [29.3, 61.25], [30.2, 61.6], [30.7, 62.1]],
         countries: ["finland", "ussr", "sweden"] },
    sub: [
      [0.04, { en: "Peace is signed in Moscow on 12 March; the guns fall silent next morning.",
               tr: "12 Mart’ta Moskova’da barış imzalanır; silahlar ertesi sabah susar." }],
      [0.36, { en: "Finland cedes Viipuri and Karelia, about a tenth of its land.",
               tr: "Finlandiya, Viipuri ve Karelya’yla topraklarının onda birini bırakır." }],
      [0.68, { en: "Some 420,000 people leave the ceded lands.",
               tr: "Terk edilen topraklardan yaklaşık 420.000 kişi göç eder." }]
    ] },
  { s: "winter", d: 10, look: "winter",
    p: { n: 6, forest: true, rifles: true, dir: -1 },
    sub: [
      [0.06, { en: "About 26,000 Finns have died; Soviet dead number 127,000 or more.",
               tr: "Yaklaşık 26.000 Fin ölmüştür; Sovyet ölüleri en az 127.000’dir." }],
      [0.50, { en: "Mannerheim tells his troops the peace has given away the battlefields where they bled.",
               tr: "Mannerheim, askerlerine barışın kan döktükleri savaş alanlarını verdiğini söyler." }]
    ] },
  { s: "conf", d: 11,
    p: { n: 2, room: "train", mood: "formal", flags: ["dark", "it"] },
    cap: { en: "BRENNER PASS · 18 MARCH 1940", tr: "BRENNER GEÇİDİ · 18 MART 1940" },
    sub: [
      [0.05, { en: "Hitler and Mussolini meet in a railway carriage at the Brenner Pass.",
               tr: "Hitler ile Mussolini, Brenner Geçidi’nde bir tren vagonunda buluşur." }],
      [0.45, { en: "Mussolini promises that Italy will enter the war — when the moment is right.",
               tr: "Mussolini, İtalya’nın uygun anda savaşa gireceğine söz verir." }]
    ] },
  { s: "noir", d: 11,
    p: { wallmap: true, papers: true, lamp: true, desk: true, smoke: true },
    cap: { en: "PARIS · LONDON · MARCH 1940", tr: "PARİS · LONDRA · MART 1940" },
    sub: [
      [0.06, { en: "In Paris, Paul Reynaud replaces Daladier as prime minister on 21 March.",
               tr: "Paris’te 21 Mart’ta Paul Reynaud, Daladier’nin yerine başbakan olur." }],
      [0.48, { en: "On 28 March the Allies agree to mine Norway’s waters and cut Germany’s iron-ore route.",
               tr: "28 Mart’ta Müttefikler, Norveç sularını mayınlayıp Almanya’nın demir cevheri yolunu kesmeye karar verir." }]
    ] }
] };

/* ---------------------------------------------------------------- APRIL 1940 */
F["1940-04"] = { shots: [
  { s: "title", d: 4, p: {
      t: { en: "APRIL 1940", tr: "NİSAN 1940" },
      subT: { en: "Dawn in the Fjords", tr: "Fiyortlarda Şafak" } } },
  { s: "map", d: 12,
    p: { region: "north",
         title: { en: "WESERÜBUNG · 9 APRIL 1940", tr: "WESERÜBUNG · 9 NİSAN 1940" },
         labels: ["oslo", "bergen", "trondheim", "narvik", "stockholm"],
         arrows: [
           { from: [10.6, 57.4], to: "oslo", via: [[10.6, 58.8]], side: "axis" },
           { from: [5.8, 57.7], to: "bergen", side: "axis" },
           { from: [5.2, 58.6], to: "trondheim", via: [[4.2, 62.0]], side: "axis" },
           { from: [4.6, 60.8], to: "narvik", via: [[8.6, 65.6], [13.2, 67.9]], side: "axis" }
         ],
         countries: ["norway", "sweden"] },
    sub: [
      [0.04, { en: "CHAMBERLAIN, ON HITLER, 4 APRIL: “…he missed the bus.”",
               tr: "CHAMBERLAIN, HİTLER İÇİN, 4 NİSAN: “…treni kaçırdı.”" }],
      [0.30, { en: "Five days later, at dawn on 9 April, Germany invades Denmark and Norway.",
               tr: "Beş gün sonra, 9 Nisan şafağında Almanya Danimarka ve Norveç’e saldırır." }],
      [0.66, { en: "Denmark submits within hours. Norway fights.",
               tr: "Danimarka birkaç saatte teslim olur. Norveç direnir." }]
    ] },
  { s: "naval", d: 11, look: "noir",
    p: { ships: 1, types: ["warship"], skyMode: "night", flash: true, burnIdx: 0, sink: true, sinkIdx: 0 },
    cap: { en: "OSLOFJORD · 9 APRIL 1940", tr: "OSLO FİYORDU · 9 NİSAN 1940" },
    sub: [
      [0.05, { en: "In the Drøbak narrows, the old guns of Oscarsborg fortress hit the cruiser Blücher.",
               tr: "Drøbak boğazında Oscarsborg kalesinin eski topları Blücher kruvazörünü vurur." }],
      [0.47, { en: "She sinks with hundreds aboard. The delay lets the king and government escape Oslo.",
               tr: "Gemi yüzlerce kişiyle batar. Gecikme, kral ve hükümetin Oslo’dan kaçmasını sağlar." }]
    ] },
  { s: "radio", d: 11,
    p: { mic: true, dial: true },
    sub: [
      [0.05, { en: "That evening Vidkun Quisling proclaims himself prime minister on the radio.",
               tr: "O akşam Vidkun Quisling radyoda kendini başbakan ilan eder." }],
      [0.47, { en: "King Haakon refuses to appoint him; he would rather abdicate. Norway fights on.",
               tr: "Kral Haakon onu atamayı reddeder, tahtı bırakmayı yeğler. Norveç savaşmayı sürdürür." }]
    ] },
  { s: "naval", d: 11,
    p: { ships: 5, types: ["warship", "warship", "warship", "warship", "warship"], skyMode: "dusk",
         flash: true, sinkIdx: 3, burnIdx: 2 },
    cap: { en: "NARVIK · 10–13 APRIL 1940", tr: "NARVİK · 10–13 NİSAN 1940" },
    sub: [
      [0.05, { en: "At Narvik the Royal Navy attacks twice, with the battleship Warspite on the 13th.",
               tr: "Narvik’te Kraliyet Donanması iki kez saldırır; 13’ünde Warspite zırhlısı da gelir." }],
      [0.47, { en: "Ten German destroyers are lost — nearly half the German total.",
               tr: "On Alman muhribi batar — Almanya’nın muhriplerinin neredeyse yarısı." }]
    ] },
  { s: "memorial", d: 11,
    p: { candles: 9, stone: true, wreath: true,
         inscription: { en: "KATYN · SPRING 1940", tr: "KATYN · 1940 BAHARI" } },
    cap: { en: "SMOLENSK REGION · APRIL 1940", tr: "SMOLENSK BÖLGESİ · NİSAN 1940" },
    sub: [
      [0.06, { en: "In secret, the NKVD begins shooting captured Polish officers, police and professionals.",
               tr: "NKVD, esir Polonyalı subayları, polisleri ve aydınları gizlice kurşuna dizmeye başlar." }],
      [0.52, { en: "By May some 22,000 lie in mass graves at Katyn and other sites.",
               tr: "Mayıs’a dek yaklaşık 22.000 kişi Katyn’de ve başka yerlerde toplu mezarlara gömülür." }]
    ] }
] };

/* ---------------------------------------------------------------- MAY 1940 */
F["1940-05"] = { shots: [
  { s: "title", d: 4, p: {
      t: { en: "MAY 1940", tr: "MAYIS 1940" },
      subT: { en: "The Sickle Cut", tr: "Orak Darbesi" } } },
  { s: "airborne", d: 11, look: "dawn",
    p: { skyMode: "dawn", gliders: 5, planes: 2, flak: true, ground: "river" },
    cap: { en: "EBEN-EMAEL, BELGIUM · 10 MAY 1940", tr: "EBEN-EMAEL, BELÇİKA · 10 MAYIS 1940" },
    sub: [
      [0.05, { en: "At dawn, gliders land on the roof of Eben-Emael, Belgium’s strongest fort.",
               tr: "Şafakta planörler, Belçika’nın en güçlü kalesi Eben-Emael’in çatısına iner." }],
      [0.47, { en: "Fewer than 100 men put it out of action; it surrenders the next day.",
               tr: "100’den az asker kaleyi etkisiz bırakır; kale ertesi gün teslim olur." }]
    ] },
  { s: "city", d: 11,
    p: { skyMode: "dusk", landmark: "bigben", crowd: 1, lights: 1 },
    cap: { en: "WESTMINSTER · 13 MAY 1940", tr: "WESTMINSTER · 13 MAYIS 1940" },
    sub: [
      [0.06, { en: "On 10 May Churchill becomes prime minister. Three days later he faces the Commons.",
               tr: "Churchill 10 Mayıs’ta başbakan olur. Üç gün sonra Avam Kamarası’nın karşısındadır." }],
      [0.50, { en: "CHURCHILL: “I have nothing to offer but blood, toil, tears and sweat.”",
               tr: "CHURCHILL: “Kan, emek, gözyaşı ve terden başka sunabileceğim hiçbir şey yok.”" }]
    ] },
  { s: "map", d: 12,
    p: { region: "west",
         title: { en: "THE SICKLE CUT · 10–20 MAY 1940", tr: "ORAK DARBESİ · 10–20 MAYIS 1940" },
         ink: "axis_1939_10",
         labels: ["sedan", "dunkirk", "rotterdam", "brussels", "paris", "eben_emael",
                  { at: [1.83, 50.1], t: { en: "Abbeville", tr: "Abbeville" } }],
         arrows: [
           { from: [3.2, 50.6], to: [4.6, 50.85], side: "allied" },
           { from: [6.3, 51.65], to: "rotterdam", side: "axis" },
           { from: [6.2, 50.9], to: "brussels", side: "axis" },
           { from: [6.9, 50.3], to: "sedan", side: "axis" },
           { from: "sedan", to: [1.7, 50.18], via: [[3.6, 49.9]], side: "axis" }
         ],
         stains: [{ at: "dunkirk", km: 40 }],
         rivers: ["meuse", "somme"] },
    sub: [
      [0.03, { en: "The Allies rush into Belgium; the real blow comes through the Ardennes.",
               tr: "Müttefikler Belçika’ya koşar; asıl darbe Ardenler’den gelir." }],
      [0.36, { en: "Panzers cross the Meuse at Sedan on 13 May and race west.",
               tr: "Panzerler 13 Mayıs’ta Sedan’da Meuse’ü geçip batıya atılır." }],
      [0.64, { en: "On 20 May they reach the Channel; the Allied armies in the north are cut off.",
               tr: "20 Mayıs’ta Manş’a varırlar; kuzeydeki Müttefik orduları kuşatılır." }]
    ] },
  { s: "ruins", d: 11, look: "fire",
    p: { skyMode: "day", smoke: true, n: 3 },
    cap: { en: "ROTTERDAM · 14 MAY 1940", tr: "ROTTERDAM · 14 MAYIS 1940" },
    sub: [
      [0.05, { en: "During surrender talks, German bombers destroy the heart of Rotterdam.",
               tr: "Teslim görüşmeleri sürerken Alman bombardıman uçakları Rotterdam’ın merkezini yok eder." }],
      [0.47, { en: "Some 700 to 900 die; 80,000 are left homeless. The Dutch capitulate next day.",
               tr: "700 ile 900 arası kişi ölür, 80.000 kişi evsiz kalır. Hollanda ertesi gün teslim olur." }]
    ] },
  { s: "march", d: 10,
    p: { n: 14, mood: "weary", dir: -1 },
    sub: [
      [0.06, { en: "Belgium capitulates on 28 May. British and French troops fall back on Dunkirk.",
               tr: "Belçika 28 Mayıs’ta teslim olur. İngiliz ve Fransız birlikleri Dunkerque’e çekilir." }],
      [0.52, { en: "Since 26 May, Operation Dynamo — the evacuation by sea — has been under way.",
               tr: "26 Mayıs’tan beri Dinamo Harekâtı, yani denizden tahliye sürmektedir." }]
    ] }
] };

/* ---------------------------------------------------------------- JUNE 1940 */
F["1940-06"] = { shots: [
  { s: "title", d: 4, p: {
      t: { en: "JUNE 1940", tr: "HAZİRAN 1940" },
      subT: { en: "The Fall of France", tr: "Fransa’nın Düşüşü" } } },
  { s: "naval", d: 11, look: "dawn",
    p: { ships: 7, types: ["small", "small", "warship", "small", "liner", "small", "small"], little: true,
         skyMode: "dawn", planes: 2, burnIdx: 4 },
    cap: { en: "DUNKIRK · 26 MAY – 4 JUNE 1940", tr: "DUNKERQUE · 26 MAYIS – 4 HAZİRAN 1940" },
    sub: [
      [0.05, { en: "Destroyers, ferries and hundreds of little boats lift men off the beaches under fire.",
               tr: "Muhripler, feribotlar ve yüzlerce küçük tekne ateş altında askerleri kumsaldan alır." }],
      [0.47, { en: "By 4 June some 338,000 British and French soldiers have been brought to England.",
               tr: "4 Haziran’a dek yaklaşık 338.000 İngiliz ve Fransız askeri İngiltere’ye taşınır." }]
    ] },
  { s: "radio", d: 12,
    p: { mic: true, family: true, dial: true },
    sub: [
      [0.04, { en: "CHURCHILL, TO THE COMMONS, 4 JUNE: “…we shall fight on the beaches…”",
               tr: "CHURCHILL, AVAM KAMARASI’NDA, 4 HAZİRAN: “…kumsallarda savaşacağız…”" }],
      [0.36, { en: "CHURCHILL: “…we shall fight in the hills; we shall never surrender…”",
               tr: "CHURCHILL: “…tepelerde savaşacağız; asla teslim olmayacağız…”" }],
      [0.72, { en: "That evening the BBC reads his words to the nation.",
               tr: "Sözleri o akşam BBC’de ulusa okunur." }]
    ] },
  { s: "city", d: 10,
    p: { skyMode: "day", landmark: "eiffel", flags: ["dark"], crowd: 0 },
    cap: { en: "PARIS · 14 JUNE 1940", tr: "PARİS · 14 HAZİRAN 1940" },
    sub: [
      [0.05, { en: "Italy declares war on 10 June. On the 14th the Germans enter an undefended Paris.",
               tr: "İtalya 10 Haziran’da savaş ilan eder. 14’ünde Almanlar savunmasız Paris’e girer." }],
      [0.50, { en: "On 17 June Marshal Pétain, the new premier, asks for an armistice.",
               tr: "17 Haziran’da yeni başbakan Mareşal Pétain mütareke ister." }]
    ] },
  { s: "conf", d: 11,
    p: { n: 6, room: "train", sign: true, mood: "tense", flags: ["dark", "fr"] },
    cap: { en: "COMPIÈGNE · 22 JUNE 1940", tr: "COMPIÈGNE · 22 HAZİRAN 1940" },
    sub: [
      [0.05, { en: "Hitler has the armistice signed in the very railway carriage of November 1918.",
               tr: "Hitler, mütarekeyi Kasım 1918’deki vagonun ta kendisinde imzalatır." }],
      [0.47, { en: "After six weeks of fighting, some 1.8 million French soldiers are prisoners.",
               tr: "Altı haftalık savaşın sonunda 1,8 milyon kadar Fransız askeri esirdir." }]
    ] },
  { s: "map", d: 12,
    p: { region: "west",
         title: { en: "FRANCE DIVIDED · JUNE 1940", tr: "BÖLÜNMÜŞ FRANSA · HAZİRAN 1940" },
         ink: "axis_1939_10", inkTo: "axis_1940_07",
         labels: ["paris", "vichy", "compiegne", "bordeaux", "dunkirk", "london"] },
    sub: [
      [0.04, { en: "The armistice splits France — the north and west occupied, the south ruled from Vichy.",
               tr: "Mütareke Fransa’yı böler — kuzey ve batı işgal altında, güney Vichy’den yönetilir." }],
      [0.44, { en: "DE GAULLE, BBC, 18 JUNE: “Whatever happens, the flame of French resistance must not and shall not die.”",
               tr: "DE GAULLE, BBC, 18 HAZİRAN: “Ne olursa olsun, Fransız direnişinin alevi sönmemeli ve sönmeyecektir.”" }]
    ] }
] };

/* ---------------------------------------------------------------- JULY 1940 */
F["1940-07"] = { shots: [
  { s: "title", d: 4, p: {
      t: { en: "JULY 1940", tr: "TEMMUZ 1940" },
      subT: { en: "Britain Alone", tr: "Yalnız İngiltere" } } },
  { s: "naval", d: 12,
    p: { ships: 4, types: ["warship", "warship", "warship", "warship"], skyMode: "dusk", flash: true,
         burnIdx: 2, sink: true, sinkIdx: 1 },
    cap: { en: "MERS-EL-KÉBIR · 3 JULY 1940", tr: "MERS-EL-KEBİR · 3 TEMMUZ 1940" },
    sub: [
      [0.05, { en: "To keep the French fleet from Hitler, the Royal Navy fires on its former ally.",
               tr: "Fransız filosu Hitler’e kalmasın diye İngiliz donanması eski müttefikine ateş açar." }],
      [0.44, { en: "The battleship Bretagne blows up. 1,297 French sailors are killed.",
               tr: "Bretagne zırhlısı infilak eder; 1.297 Fransız denizci ölür." }]
    ] },
  { s: "city", d: 11,
    p: { skyMode: "night", landmark: "bigben", searchlights: 2, moon: true },
    cap: { en: "WESTMINSTER · 4 JULY 1940", tr: "WESTMINSTER · 4 TEMMUZ 1940" },
    sub: [
      [0.05, { en: "CHURCHILL, TO THE COMMONS: “I leave the judgment of our action, with confidence, to Parliament.”",
               tr: "CHURCHILL, AVAM KAMARASI’NDA: “Eylemimizin yargısını güvenle Parlamento’ya bırakıyorum.”" }],
      [0.52, { en: "CHURCHILL: “I leave it to the nation, and I leave it to the United States.”",
               tr: "CHURCHILL: “Ulusa bırakıyorum; Birleşik Devletler’e de bırakıyorum.”" }]
    ] },
  { s: "air", d: 11,
    p: { skyMode: "day", fighters: 4, bombers: 3, kind: "fighter", contrails: true, tracers: true },
    cap: { en: "THE CHANNEL · 10 JULY 1940", tr: "MANŞ DENİZİ · 10 TEMMUZ 1940" },
    sub: [
      [0.05, { en: "The Luftwaffe attacks convoys in the Channel. The Battle of Britain has begun.",
               tr: "Luftwaffe, Manş’taki konvoylara saldırır. Britanya Savaşı başlamıştır." }],
      [0.47, { en: "Radar stations and control rooms guide Fighter Command’s Spitfires and Hurricanes.",
               tr: "Radar istasyonları ve harekât odaları Spitfire ve Hurricane’leri yönlendirir." }]
    ] },
  { s: "map", d: 11,
    p: { region: "west",
         title: { en: "OPERATION SEA LION · THE PLAN", tr: "DENİZ ASLANI HAREKÂTI · PLAN" },
         ink: "axis_1940_07",
         labels: ["london", "dover", "portsmouth", "calais", "boulogne", "le_havre"],
         arrows: [
           { from: "calais", to: [1.1, 51.08], side: "axis" },
           { from: "boulogne", to: [0.45, 50.83], side: "axis" },
           { from: "le_havre", to: [-0.3, 50.82], side: "axis" }
         ],
         seas: true },
    cap: { en: "BERLIN · 16 JULY 1940", tr: "BERLİN · 16 TEMMUZ 1940" },
    sub: [
      [0.05, { en: "Directive No. 16 orders preparations to invade Britain — Operation Sea Lion.",
               tr: "Hitler’in 16 Numaralı Direktifi İngiltere’ye çıkarmayı hazırlatır — Deniz Aslanı." }],
      [0.46, { en: "On 19 July Hitler offers peace on his terms; Britain refuses.",
               tr: "19 Temmuz’da Hitler kendi koşullarıyla barış önerir; İngiltere reddeder." }]
    ] },
  { s: "conf", d: 10,
    p: { n: 5, room: "palace", mood: "tense", standing: true, flags: ["dark"] },
    cap: { en: "THE BERGHOF · 31 JULY 1940", tr: "BERGHOF · 31 TEMMUZ 1940" },
    sub: [
      [0.06, { en: "Hitler tells his generals that Britain’s last hope is Russia.",
               tr: "Hitler generallerine, İngiltere’nin son umudunun Rusya olduğunu söyler." }],
      [0.48, { en: "So Russia is to be destroyed — in a campaign in spring 1941.",
               tr: "Rusya bu yüzden 1941 baharında bir seferle yok edilecektir." }]
    ] }
] };

/* ---------------------------------------------------------------- AUGUST 1940 */
F["1940-08"] = { shots: [
  { s: "title", d: 4, p: {
      t: { en: "AUGUST 1940", tr: "AĞUSTOS 1940" },
      subT: { en: "The Few", tr: "Bir Avuç İnsan" } } },
  { s: "air", d: 11,
    p: { skyMode: "day", bombers: 5, fighters: 4, kind: "bomber", contrails: true, tracers: true, flak: true },
    cap: { en: "SOUTHERN ENGLAND · 13 AUGUST 1940", tr: "GÜNEY İNGİLTERE · 13 AĞUSTOS 1940" },
    sub: [
      [0.05, { en: "Eagle Day. The Luftwaffe turns on the RAF’s airfields and radar stations.",
               tr: "Kartal Günü. Luftwaffe, RAF’ın havaalanlarına ve radar istasyonlarına yüklenir." }],
      [0.47, { en: "For weeks the airfields of Kent and Sussex are bombed day after day.",
               tr: "Haftalarca Kent ve Sussex’teki havaalanları gün be gün bombalanır." }]
    ] },
  { s: "radio", d: 11,
    p: { family: true, dial: true },
    cap: { en: "LONDON · 20 AUGUST 1940", tr: "LONDRA · 20 AĞUSTOS 1940" },
    sub: [
      [0.05, { en: "CHURCHILL, TO THE COMMONS: “Never in the field of human conflict…”",
               tr: "CHURCHILL, AVAM KAMARASI’NDA: “İnsan çatışmalarının alanında hiçbir zaman…”" }],
      [0.42, { en: "CHURCHILL: “…was so much owed by so many to so few.”",
               tr: "CHURCHILL: “…bu kadar çok kişi bu kadar az kişiye bu kadar çok şey borçlu olmamıştı.”" }]
    ] },
  { s: "air", d: 11,
    p: { skyMode: "dusk", fighters: 3, kind: "fighter", contrails: true, fall: true },
    sub: [
      [0.05, { en: "The Few are some 3,000 airmen — Britons, Poles, Czechs, Canadians, New Zealanders and more.",
               tr: "Bu bir avuç insan, 3.000 kadar havacıdır — İngiliz, Polonyalı, Çek, Kanadalı, Yeni Zelandalı…" }],
      [0.52, { en: "Polish No. 303 Squadron becomes one of the highest-scoring units of the battle.",
               tr: "Polonyalı 303. Filo, muharebenin en başarılı birliklerinden biri olur." }]
    ] },
  { s: "map", d: 11,
    p: { region: "west",
         title: { en: "THE AIR WAR · AUGUST 1940", tr: "HAVA SAVAŞI · AĞUSTOS 1940" },
         ink: "axis_1940_07",
         labels: ["london", "berlin", "dover", "calais"],
         arrows: [
           { from: [2.0, 50.0], to: "london", side: "axis" },
           { from: [0.8, 52.6], to: "berlin", via: [[6.5, 53.3]], side: "allied" }
         ] },
    sub: [
      [0.05, { en: "On the night of 24 August stray German bombs fall on central London.",
               tr: "24 Ağustos gecesi yolunu şaşıran Alman bombaları Londra’nın merkezine düşer." }],
      [0.46, { en: "The next night the RAF bombs Berlin for the first time.",
               tr: "Ertesi gece RAF Berlin’i ilk kez bombalar." }]
    ] },
  { s: "conf", d: 10,
    p: { n: 4, room: "palace", mood: "tense", sign: true, flags: ["dark", "it", "hu", "ro"] },
    cap: { en: "VIENNA · 30 AUGUST 1940", tr: "VİYANA · 30 AĞUSTOS 1940" },
    sub: [
      [0.06, { en: "Berlin and Rome force Romania to hand northern Transylvania to Hungary.",
               tr: "Berlin ve Roma, Romanya’yı Kuzey Transilvanya’yı Macaristan’a vermeye zorlar." }],
      [0.50, { en: "Meanwhile the USSR formally annexes Estonia, Latvia and Lithuania.",
               tr: "Bu arada SSCB, Estonya, Letonya ve Litvanya’yı resmen ilhak eder." }]
    ] }
] };

/* ---------------------------------------------------------------- SEPTEMBER 1940 */
F["1940-09"] = { shots: [
  { s: "title", d: 4, p: {
      t: { en: "SEPTEMBER 1940", tr: "EYLÜL 1940" },
      subT: { en: "The Blitz Begins", tr: "Blitz Başlıyor" } } },
  { s: "city", d: 11, look: "fire",
    p: { skyMode: "red", landmark: "stpauls", burn: 3, searchlights: 3, planes: 6, bombs: true },
    cap: { en: "LONDON · 7 SEPTEMBER 1940", tr: "LONDRA · 7 EYLÜL 1940" },
    sub: [
      [0.05, { en: "Some 350 bombers hit London’s docks by day. The East End burns into the night.",
               tr: "350 kadar bombardıman uçağı gündüz Londra rıhtımlarını vurur; Doğu Yakası gece boyu yanar." }],
      [0.47, { en: "About 430 Londoners die. London will be bombed for 57 nights in a row.",
               tr: "Yaklaşık 430 Londralı ölür. Londra art arda 57 gece bombalanacaktır." }]
    ] },
  { s: "shelter", d: 11,
    p: { kind: "tube", n: 12, family: true },
    sub: [
      [0.06, { en: "Londoners take to the Underground. On 27 September some 177,000 sleep on its platforms.",
               tr: "Londralılar metroya sığınır. 27 Eylül gecesi 177.000 kadar kişi perronlarda uyur." }],
      [0.52, { en: "Most people shelter at home, in cellars or in garden shelters.",
               tr: "Çoğu insan ise evinde, bodrumlarda ya da bahçe sığınaklarında kalır." }]
    ] },
  { s: "noir", d: 12,
    p: { wallmap: true, figure: true, phone: true, lamp: true, smoke: true },
    cap: { en: "UXBRIDGE, NO. 11 GROUP · 15 SEPTEMBER", tr: "UXBRIDGE, 11. GRUP · 15 EYLÜL" },
    sub: [
      [0.04, { en: "In his memoirs Churchill recalls a visit to Keith Park’s operations room.",
               tr: "Churchill, anılarında Keith Park’ın harekât odasındaki o anı anlatır." }],
      [0.38, { en: "CHURCHILL: “What other reserves have we?”",
               tr: "CHURCHILL: “Başka hangi yedeklerimiz var?”" }],
      [0.63, { en: "PARK: “There are none.”",
               tr: "PARK: “Hiç yok.”" }]
    ] },
  { s: "air", d: 10,
    p: { skyMode: "day", bombers: 6, fighters: 5, kind: "fighter", contrails: true, tracers: true, fall: true },
    sub: [
      [0.05, { en: "By dusk the great daylight raids have been beaten off.",
               tr: "Akşama dek büyük gündüz akınları püskürtülmüştür." }],
      [0.47, { en: "On 17 September Hitler postpones Sea Lion indefinitely.",
               tr: "17 Eylül’de Hitler, Deniz Aslanı’nı süresiz erteler." }]
    ] },
  { s: "conf", d: 11,
    p: { n: 3, sign: true, flags: ["dark", "it", "jp"], mood: "formal", room: "palace" },
    cap: { en: "BERLIN · 27 SEPTEMBER 1940", tr: "BERLİN · 27 EYLÜL 1940" },
    sub: [
      [0.05, { en: "Germany, Italy and Japan sign the Tripartite Pact in Berlin.",
               tr: "Almanya, İtalya ve Japonya Berlin’de Üçlü Pakt’ı imzalar." }],
      [0.40, { en: "Each will aid the others if attacked by a power not yet at war — a warning to America.",
               tr: "Henüz savaşa girmemiş bir güç saldırırsa birbirlerine yardım edecekler — bu, Amerika’ya bir uyarıdır." }]
    ] }
] };

/* ---------------------------------------------------------------- OCTOBER 1940 */
F["1940-10"] = { shots: [
  { s: "title", d: 4, p: {
      t: { en: "OCTOBER 1940", tr: "EKİM 1940" },
      subT: { en: "Then It Is War", tr: "Öyleyse Savaş" } } },
  { s: "conf", d: 11,
    p: { n: 4, room: "train", mood: "tense", flags: ["dark", "gen"] },
    cap: { en: "HENDAYE · 23 OCTOBER 1940", tr: "HENDAYE · 23 EKİM 1940" },
    sub: [
      [0.05, { en: "At the Spanish border Hitler meets Franco, who wants too much for joining the war.",
               tr: "İspanya sınırında Hitler, savaşa girmek için çok şey isteyen Franco ile buluşur." }],
      [0.47, { en: "Hitler later says he would rather have three or four teeth pulled than meet him again.",
               tr: "Hitler sonradan, onunla yeniden görüşmektense üç dört dişini çektirmeyi yeğleyeceğini söyler." }]
    ] },
  { s: "radio", d: 11,
    p: { mic: true, family: true, dial: true },
    cap: { en: "VICHY · 30 OCTOBER 1940", tr: "VİCHY · 30 EKİM 1940" },
    sub: [
      [0.05, { en: "On 24 October Pétain shakes Hitler’s hand at Montoire.",
               tr: "24 Ekim’de Pétain, Montoire’da Hitler’in elini sıkar." }],
      [0.40, { en: "PÉTAIN, BY RADIO, 30 OCTOBER: “…today I enter upon the path of collaboration.”",
               tr: "PÉTAIN, RADYODA, 30 EKİM: “…bugün iş birliği yoluna giriyorum.”" }]
    ] },
  { s: "noir", d: 11,
    p: { lamp: true, figure: true, desk: true, papers: true },
    cap: { en: "ATHENS · 28 OCTOBER 1940 · 3 A.M.", tr: "ATİNA · 28 EKİM 1940 · 03.00" },
    sub: [
      [0.05, { en: "The Italian envoy wakes Metaxas with an ultimatum. Italy demands strategic points.",
               tr: "İtalyan elçisi Metaksas’ı bir ültimatomla uyandırır; İtalya stratejik noktalar ister." }],
      [0.47, { en: "METAXAS, AS REPORTED: “Alors, c’est la guerre.” (“Then it is war.”)",
               tr: "METAKSAS, AKTARILDIĞINA GÖRE: “Alors, c’est la guerre.” (“Öyleyse savaş.”)" }]
    ] },
  { s: "map", d: 10,
    p: { region: "med",
         title: { en: "ITALY INVADES GREECE · 28 OCTOBER 1940", tr: "İTALYA YUNANİSTAN’A SALDIRIYOR · 28 EKİM 1940" },
         labels: ["athens", "tirana", "salonika", "rome", "crete"],
         arrows: [
           { from: [20.1, 40.6], to: [20.85, 39.7], side: "axis" },
           { from: [20.7, 40.45], to: [21.2, 40.0], side: "axis" }
         ],
         countries: ["greece", "albania", "italy", "turkiye"] },
    sub: [
      [0.05, { en: "From Albania, which Italy seized in 1939, Mussolini invades Greece.",
               tr: "Mussolini, 1939’da ele geçirdiği Arnavutluk’tan Yunanistan’a saldırır." }],
      [0.47, { en: "Hitler is told only at the last moment.",
               tr: "Hitler’e ancak son anda haber verilir." }]
    ] },
  { s: "mountain", d: 11,
    p: { n: 8, mules: true, guns: true },
    cap: { en: "EPIRUS AND THE PINDUS", tr: "EPİR VE PİNDOS DAĞLARI" },
    sub: [
      [0.05, { en: "Italian divisions attack at dawn, into mountains and autumn rain.",
               tr: "İtalyan tümenleri şafakta dağlara, güz yağmurunun içine doğru saldırır." }],
      [0.47, { en: "The Greeks hold in the Pindus and on the Kalamas, and prepare to strike back.",
               tr: "Yunanlılar Pindos’ta ve Kalamas’ta direnir, karşı saldırıya hazırlanır." }]
    ] }
] };

/* ---------------------------------------------------------------- NOVEMBER 1940 */
F["1940-11"] = { shots: [
  { s: "title", d: 4, p: {
      t: { en: "NOVEMBER 1940", tr: "KASIM 1940" },
      subT: { en: "Father Forgive", tr: "Baba, Bağışla" } } },
  { s: "air", d: 11,
    p: { skyMode: "night", kind: "biplane", bombers: 6, flak: true, tracers: true },
    cap: { en: "TARANTO · 11 NOVEMBER 1940", tr: "TARANTO · 11 KASIM 1940" },
    sub: [
      [0.05, { en: "Twenty-one Swordfish biplanes from HMS Illustrious attack the Italian fleet at night.",
               tr: "HMS Illustrious’tan kalkan 21 Swordfish çift kanatlısı İtalyan filosuna gece saldırır." }],
      [0.47, { en: "Three battleships are hit in harbour. Navies everywhere take note — Japan’s too.",
               tr: "Limanda üç zırhlı vurulur. Japonya dâhil bütün donanmalar bundan ders çıkarır." }]
    ] },
  { s: "conf", d: 11,
    p: { n: 4, room: "office", mood: "tense", flags: ["dark", "su"] },
    cap: { en: "BERLIN · 12–13 NOVEMBER 1940", tr: "BERLİN · 12–13 KASIM 1940" },
    sub: [
      [0.05, { en: "In Berlin Hitler offers Molotov a share of the British Empire.",
               tr: "Berlin’de Hitler, Molotov’a İngiliz İmparatorluğu’ndan pay önerir." }],
      [0.44, { en: "Molotov presses instead on Finland, Bulgaria and the Turkish Straits.",
               tr: "Molotov ise Finlandiya, Bulgaristan ve Türk Boğazları üzerinde ısrar eder." }]
    ] },
  { s: "city", d: 11, look: "fire",
    p: { skyMode: "red", burn: 3, planes: 5, bombs: true, searchlights: 2, moon: true },
    cap: { en: "COVENTRY · 14 NOVEMBER 1940", tr: "COVENTRY · 14 KASIM 1940" },
    sub: [
      [0.05, { en: "Under a bright moon some 500 bombers pound Coventry for eleven hours.",
               tr: "Parlak ay ışığında 500 kadar bombardıman uçağı Coventry’yi on bir saat döver." }],
      [0.47, { en: "568 people die. The medieval cathedral burns to a shell.",
               tr: "568 kişi ölür. Orta Çağ’dan kalma katedral yanıp yıkılır." }]
    ] },
  { s: "ruins", d: 10, look: "sepia",
    p: { skyMode: "dawn", smoke: true, n: 2 },
    sub: [
      [0.06, { en: "In the ruins Provost Richard Howard later has two words carved on the wall.",
               tr: "Katedral başrahibi Richard Howard sonradan yıkık duvara iki kelime kazıtır." }],
      [0.55, { en: "THE CHANCEL WALL: “Father Forgive”",
               tr: "SUNAK DUVARI: “Baba, Bağışla”" }]
    ] },
  { s: "memorial", d: 11,
    p: { candles: 7, fence: true, star: true, stone: true,
         inscription: { en: "WARSAW · 16 NOVEMBER 1940", tr: "VARŞOVA · 16 KASIM 1940" } },
    sub: [
      [0.06, { en: "The Warsaw ghetto is sealed. Some 400,000 Jews are walled in.",
               tr: "Varşova gettosu dış dünyaya kapatılır. 400.000 kadar Yahudi duvarların ardına hapsedilir." }],
      [0.50, { en: "Nearly a third of the city’s people, crowded into less than 3% of its area.",
               tr: "Kentin nüfusunun üçte birine yakını, alanının %3’ünden azına sıkıştırılmıştır." }]
    ] }
] };

/* ---------------------------------------------------------------- DECEMBER 1940 */
F["1940-12"] = { shots: [
  { s: "title", d: 4, p: {
      t: { en: "DECEMBER 1940", tr: "ARALIK 1940" },
      subT: { en: "The Arsenal of Democracy", tr: "Demokrasinin Cephaneliği" } } },
  { s: "desert", d: 11,
    p: { tanks: 4, trucks: 3, dust: true, guns: true },
    cap: { en: "SIDI BARRANI, EGYPT · 9 DECEMBER 1940", tr: "SİDİ BARRANİ, MISIR · 9 ARALIK 1940" },
    sub: [
      [0.05, { en: "Operation Compass. O’Connor’s small force attacks the Italian army in Egypt.",
               tr: "Compass Harekâtı. O’Connor’ın küçük kuvveti Mısır’daki İtalyan ordusuna saldırır." }],
      [0.47, { en: "Sidi Barrani falls on 10 December; in three days some 38,000 Italians surrender.",
               tr: "Sidi Barrani 10 Aralık’ta düşer; üç günde 38.000 kadar İtalyan teslim olur." }]
    ] },
  { s: "memorial", d: 11,
    p: { candles: 5, star: true, stone: true,
         inscription: { en: "SALVADOR · SILIVRI · 12 DECEMBER 1940", tr: "SALVADOR · SİLİVRİ · 12 ARALIK 1940" } },
    cap: { en: "SEA OF MARMARA · 12 DECEMBER 1940", tr: "MARMARA DENİZİ · 12 ARALIK 1940" },
    sub: [
      [0.06, { en: "The Salvador, an overcrowded boat of Jewish refugees from Bulgaria, founders in a storm.",
               tr: "Bulgaristan’dan yola çıkan Yahudi mültecilerle dolu Salvador, fırtınada batar." }],
      [0.52, { en: "Off Silivri more than 200 drown, many of them children.",
               tr: "Silivri açıklarında, aralarında çok sayıda çocuk, 200’ü aşkın kişi boğulur." }]
    ] },
  { s: "noir", d: 11,
    p: { desk: true, lamp: true, typewriter: true, papers: true, wallmap: true },
    cap: { en: "BERLIN · 18 DECEMBER 1940", tr: "BERLİN · 18 ARALIK 1940" },
    sub: [
      [0.05, { en: "DIRECTIVE NO. 21: “The German Armed Forces must be prepared… to crush Soviet Russia in a rapid campaign…”",
               tr: "21 NUMARALI DİREKTİF: “Alman Silahlı Kuvvetleri… Sovyet Rusya’yı hızlı bir seferle ezmeye hazır olmalıdır…”" }],
      [0.60, { en: "Its code name is Barbarossa. Preparations must be complete by 15 May 1941.",
               tr: "Kod adı Barbarossa’dır. Hazırlıklar 15 Mayıs 1941’e kadar tamamlanmalıdır." }]
    ] },
  { s: "city", d: 11, look: "fire",
    p: { skyMode: "red", landmark: "stpauls", burn: 3, planes: 3, bombs: true, searchlights: 2 },
    cap: { en: "THE CITY OF LONDON · 29 DECEMBER 1940", tr: "LONDRA CITY · 29 ARALIK 1940" },
    sub: [
      [0.05, { en: "Firebombs set the City of London ablaze — the Second Great Fire of London.",
               tr: "Yangın bombaları Londra City’sini tutuşturur — Londra’nın İkinci Büyük Yangını." }],
      [0.47, { en: "St Paul’s stands amid the flames, saved by its fire-watchers.",
               tr: "St Paul Katedrali, yangın nöbetçilerinin çabasıyla alevlerin ortasında ayakta kalır." }]
    ] },
  { s: "radio", d: 11,
    p: { family: true, dial: true },
    cap: { en: "WASHINGTON · 29 DECEMBER 1940", tr: "WASHINGTON · 29 ARALIK 1940" },
    sub: [
      [0.05, { en: "The same night, Roosevelt speaks to Americans by radio.",
               tr: "Aynı gece Roosevelt, radyodan Amerikalılara seslenir." }],
      [0.40, { en: "ROOSEVELT: “We must be the great arsenal of democracy.”",
               tr: "ROOSEVELT: “Demokrasinin büyük cephaneliği olmalıyız.”" }]
    ] }
] };

})(window.WW2FILMS);
