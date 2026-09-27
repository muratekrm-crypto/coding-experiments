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
         title: { en: "THE RAATE ROAD · 1–8 JANUARY 1940", tr: "RAATE YOLU · 1–8 OCAK 1940" },
         labels: ["suomussalmi", { at: [29.95, 64.8], t: { en: "Raate", tr: "Raate" } },
                  "helsinki", "viipuri", "leningrad"],
         arrows: [{ from: [31.4, 64.85], to: [29.5, 64.83], side: "soviet" }],
         stains: [{ at: [29.5, 64.83], km: 30 }],
         countries: ["finland", "ussr"] },
    sub: [
      [0.05, { en: "On the Raate road the Finns trap a second Soviet division, strung out in the forest.",
               tr: "Raate yolunda Finler, ormanda uzayıp giden ikinci bir Sovyet tümenini kuşatır." }],
      [0.48, { en: "By 8 January it is destroyed, in cold that falls to minus 40.",
               tr: "8 Ocak’a dek tümen, eksi 40 dereceye varan soğukta yok edilir." }]
    ] },
  { s: "city", d: 10,
    p: { skyMode: "day", landmark: "bigben", crowd: 2 },
    cap: { en: "LONDON · 8 JANUARY 1940", tr: "LONDRA · 8 OCAK 1940" },
    sub: [
      [0.06, { en: "Britain rations bacon, butter and sugar. Ration books go into every home.",
               tr: "İngiltere’de domuz pastırması, tereyağı ve şeker karneye bağlanır." }],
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
      [0.42, { en: "It breaks through at Summa on 13 February; the Finns fall back on Viipuri.",
               tr: "13 Şubat’ta Summa’da hattı yarar; Finler Viipuri’ye doğru çekilir." }],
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
      [0.33, { en: "BOARDERS, AS REPORTED: “Any Englishmen here?”",
               tr: "BORDA EKİBİ, AKTARILANA GÖRE: “İngiliz var mı?”" }],
      [0.54, { en: "PRISONERS: “Yes! We are all British!”",
               tr: "ESİRLER: “Evet! Hepimiz İngiliz’iz!”" }],
      [0.74, { en: "BOARDERS: “Well, the Navy’s here!”",
               tr: "BORDA EKİBİ: “Öyleyse Donanma geldi!”" }]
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
      [0.04, { en: "Peace is signed in Moscow on 12 March. The guns fall silent.",
               tr: "12 Mart’ta Moskova’da barış imzalanır. Silahlar susar." }],
      [0.36, { en: "Finland cedes Viipuri and Karelia, about a tenth of its land.",
               tr: "Finlandiya, Viipuri ve Karelya ile toprağının onda birini kaybeder." }],
      [0.68, { en: "Some 420,000 people leave the ceded lands.",
               tr: "Terk edilen topraklardan yaklaşık 420.000 kişi göç eder." }]
    ] },
  { s: "winter", d: 10, look: "winter",
    p: { n: 6, forest: true, rifles: true, dir: -1 },
    sub: [
      [0.06, { en: "About 25,000 Finns have died. Soviet dead number at least 126,000.",
               tr: "Yaklaşık 25.000 Fin ölmüştür. Sovyet kayıpları en az 126.000 ölüdür." }],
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
           { from: [10.4, 56.3], to: "oslo", via: [[10.6, 58.8]], side: "axis" },
           { from: [6.4, 56.6], to: "bergen", side: "axis" },
           { from: [5.2, 58.6], to: "trondheim", via: [[4.2, 62.0]], side: "axis" },
           { from: [4.6, 60.8], to: "narvik", via: [[8.6, 65.6], [13.2, 67.9]], side: "axis" }
         ],
         countries: ["norway", "sweden", "denmark"] },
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
               tr: "Gemi yüzlerce kişiyle batar. Gecikme, kral ve hükûmetin Oslo’dan kaçmasını sağlar." }]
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
               tr: "Mayısa dek yaklaşık 22.000 kişi Katyn’de ve başka yerlerde toplu mezarlara gömülür." }]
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
               tr: "CHURCHILL: “Kan, emek, gözyaşı ve terden başka sunacak hiçbir şeyim yok.”" }]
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
      [0.47, { en: "Between 600 and 900 die; 80,000 are left homeless. The Dutch capitulate next day.",
               tr: "600 ile 900 arası kişi ölür, 80.000 kişi evsiz kalır. Hollanda ertesi gün teslim olur." }]
    ] },
  { s: "march", d: 10,
    p: { n: 14, mood: "weary", dir: -1 },
    sub: [
      [0.06, { en: "Belgium capitulates on 28 May. British and French troops fall back on Dunkirk.",
               tr: "Belçika 28 Mayıs’ta teslim olur. İngiliz ve Fransız birlikleri Dunkerque’e çekilir." }],
      [0.52, { en: "Since 26 May, Operation Dynamo — the evacuation by sea — has been under way.",
               tr: "26 Mayıs’tan beri denizden tahliye, Dynamo Harekâtı sürmektedir." }]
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
               tr: "DE GAULLE, BBC, 18 HAZİRAN: “Ne olursa olsun, Fransız direnişinin ateşi sönmemeli ve sönmeyecektir.”" }]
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
               tr: "Luftwaffe, Manş’taki konvoylara saldırır. Britanya Muharebesi başlamıştır." }],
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
               tr: "Hitler’in 16 numaralı direktifi İngiltere’ye çıkarmayı hazırlatır — Deniz Aslanı." }],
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

})(window.WW2FILMS);
