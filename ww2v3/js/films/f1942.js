/* Month films, 1942 — FILMS-B.
   Data only; js/cinema.js plays them (SPEC §9.3). Each film is a title card
   followed by 4–6 scene shots. Subtitles narrate with dates and numbers;
   documented speech carries an upper-case speaker head (SPEC §9.4).
   Quotation sources are noted in comments beside each quoted line. */
window.WW2FILMS = window.WW2FILMS || {};
(function (F) {

/* ---------------------------------------------------------------- JANUARY 1942 */
F["1942-01"] = { shots: [
  { s: "title", d: 3.6, p: { t: { en: "JANUARY 1942", tr: "OCAK 1942" },
                             subT: { en: "Alliance and Abyss", tr: "İttifak ve Uçurum" } } },
  { s: "conf", d: 10.5,
    p: { n: 4, sign: true, flags: ["us", "uk", "su", "cn"], mood: "formal", room: "office" },
    cap: { en: "WASHINGTON · 1 JANUARY 1942", tr: "WASHINGTON · 1 OCAK 1942" },
    sub: [
      [.05, { en: "Twenty-six nations, called the United Nations by Roosevelt, vow to fight on together.",
              tr: "Roosevelt’in Birleşmiş Milletler dediği 26 ülke, birlikte savaşmaya ant içer." }],
      // Declaration by United Nations, 1 January 1942, preamble.
      [.47, { en: "THE DECLARATION: “…to preserve human rights and justice in their own lands as well as in other lands…”",
              tr: "BİLDİRGE: “…kendi topraklarında olduğu kadar başka topraklarda da insan haklarını ve adaleti korumak…”" }]
    ] },
  { s: "map", d: 10,
    p: { region: "east",
         title: { en: "GENERAL OFFENSIVE · JANUARY 1942", tr: "GENEL TAARRUZ · OCAK 1942" },
         ink: "axis_1941_12",
         labels: ["moscow", "leningrad", "rzhev", "vyazma", "kharkiv", "crimea"],
         arrows: [["kalinin", "rzhev", "allied"],
                  ["moscow", "vyazma", "allied"],
                  { from: [38.4, 49.3], to: [36.3, 48.85], side: "allied" }] },
    sub: [
      [.06, { en: "On 5 January, Stalin orders an offensive along the whole front, from Leningrad to the Crimea.",
              tr: "5 Ocak’ta Stalin, Leningrad’dan Kırım’a kadar bütün cephede taarruz emri verir." }],
      [.53, { en: "The Red Army is too worn for so much. Around Rzhev and Vyazma, the attacks bog down.",
              tr: "Kızıl Ordu bu kadarı için fazla yıpranmıştır. Rjev ve Vyazma çevresinde saldırılar tıkanır." }]
    ] },
  { s: "winter", d: 7,
    p: { n: 6, rifles: true, blizzard: true, ski: true, forest: true, dir: -1 },
    cap: { en: "RZHEV · JANUARY 1942", tr: "RJEV · OCAK 1942" },
    sub: [
      [.1, { en: "The Rzhev battles will last fifteen months and cost hundreds of thousands of Soviet lives.",
             tr: "Rjev muharebeleri on beş ay sürecek, yüz binlerce Sovyet askerinin canına mal olacak." }]
    ] },
  { s: "desert", d: 9,
    p: { tanks: 5, trucks: 2, dust: true },
    cap: { en: "CYRENAICA · 21 JANUARY 1942", tr: "SİRENAYKA · 21 OCAK 1942" },
    sub: [
      [.06, { en: "Rommel strikes back, catching the overstretched British by surprise.",
              tr: "Rommel karşı saldırıya geçer; hatları fazla uzamış İngilizleri gafil avlar." }],
      [.5, { en: "He retakes Benghazi on 29 January. The front settles at Gazala, west of Tobruk.",
             tr: "29 Ocak’ta Bingazi’yi geri alır. Cephe Tobruk’un batısında, Gazala’da durulur." }]
    ] },
  { s: "noir", d: 12, look: "winter",
    p: { desk: true, lamp: true, papers: true, blinds: true, figure: true, typewriter: true },
    cap: { en: "WANNSEE, BERLIN · 20 JANUARY 1942", tr: "WANNSEE, BERLİN · 20 OCAK 1942" },
    sub: [
      [.04, { en: "A lakeside villa. Reinhard Heydrich chairs a meeting of fifteen senior officials.",
              tr: "Göl kıyısında bir villa. Reinhard Heydrich on beş kişilik bir toplantıyı yönetir." }],
      [.4, { en: "Their task is to coordinate the murder of Europe’s Jews, already under way.",
             tr: "Görevleri, çoktan başlamış olan Avrupa Yahudilerinin katlini eşgüdüme bağlamak." }],
      [.74, { en: "The minutes list eleven million Jews, country by country.",
              tr: "Tutanak, ülke ülke on bir milyon Yahudi sayar." }]
    ] },
  { s: "memorial", d: 8.5,
    p: { candles: 6, star: true, stone: true,
         names: ["CHEŁMNO", "BEŁŻEC", "SOBIBÓR", "TREBLINKA", "MAJDANEK", "AUSCHWITZ-BIRKENAU"],
         inscription: { en: "In memory of the murdered Jews of Europe", tr: "Katledilen Avrupa Yahudilerinin anısına" } },
    sub: [
      [.08, { en: "The killing had already begun. Wannsee harnessed the state’s ministries to it.",
              tr: "Katliam çoktan başlamıştı. Wannsee, devletin bakanlıklarını bu işe koştu." }],
      [.55, { en: "Some six million Jewish men, women and children would be murdered.",
              tr: "Yaklaşık altı milyon Yahudi erkek, kadın ve çocuk katledilecekti." }]
    ] }
] };

/* --------------------------------------------------------------- FEBRUARY 1942 */
F["1942-02"] = { shots: [
  { s: "title", d: 3.6, p: { t: { en: "FEBRUARY 1942", tr: "ŞUBAT 1942" },
                             subT: { en: "No Safe Harbour", tr: "Güvenli Liman Yok" } } },
  { s: "air", d: 9.5,
    p: { skyMode: "day", kind: "biplane", bombers: 6, fighters: 4, tracers: true, flak: true },
    cap: { en: "STRAIT OF DOVER · 12 FEBRUARY 1942", tr: "DOVER BOĞAZI · 12 ŞUBAT 1942" },
    sub: [
      [.06, { en: "Three German warships run from Brest up the Channel, past Dover at midday.",
              tr: "Üç Alman savaş gemisi Brest’ten çıkıp öğle vakti Dover’ın önünden geçer." }],
      [.48, { en: "Six old Swordfish biplanes attack. All are shot down; 13 of their 18 airmen die.",
              tr: "Altı eski Swordfish çift kanatlı uçağı saldırır. Hepsi düşürülür; 18 havacıdan 13’ü ölür." }]
    ] },
  { s: "map", d: 10,
    p: { region: "pacific",
         title: { en: "THE JAPANESE TIDE · DECEMBER 1941 – JULY 1942", tr: "JAPON SELİ · ARALIK 1941 – TEMMUZ 1942" },
         ink: "japan_1941_12", inkTo: "japan_1942_07",
         labels: ["singapore", "java", "borneo", "manila", "rabaul", "darwin"],
         arrows: [{ from: [125.6, 7.1], to: "java", via: [[118.0, -1.0]], side: "axis" }] },
    sub: [
      [.06, { en: "In eight weeks, Japan has overrun Malaya. Next is Singapore, Britain’s naval fortress.",
              tr: "Japonya sekiz haftada Malaya’yı geçmiştir. Sırada İngiltere’nin deniz kalesi Singapur var." }],
      [.52, { en: "On 19 February, Japanese carrier planes bomb Darwin, in northern Australia.",
              tr: "19 Şubat’ta Japon uçak gemilerinden kalkan uçaklar kuzey Avustralya’da Darwin’i bombalar." }]
    ] },
  { s: "city", d: 11,
    p: { skyMode: "red", burn: 3, rubble: true, planes: 2 },
    cap: { en: "SINGAPORE · 15 FEBRUARY 1942", tr: "SİNGAPUR · 15 ŞUBAT 1942" },
    sub: [
      [.05, { en: "Percival surrenders to Yamashita’s smaller army. About 80,000 soldiers become prisoners.",
              tr: "Percival, Yamaşita’nın daha küçük ordusuna teslim olur. Yaklaşık 80.000 asker esir düşer." }],
      // Churchill, The Hinge of Fate (1951): "the worst disaster and largest capitulation in British history".
      [.5, { en: "CHURCHILL, in his memoirs: “…the worst disaster and largest capitulation in British history.”",
             tr: "CHURCHILL, anılarında: “…İngiliz tarihinin en kötü felaketi ve en büyük teslimiyeti.”" }]
    ] },
  { s: "naval", d: 10,
    p: { skyMode: "night", moon: true, ships: 1, types: ["small"] },
    cap: { en: "ISTANBUL · DECEMBER 1941 – FEBRUARY 1942", tr: "İSTANBUL · ARALIK 1941 – ŞUBAT 1942" },
    sub: [
      [.05, { en: "Since December, the Struma has lain at Istanbul, packed with Jewish refugees from Romania.",
              tr: "Struma, Romanya’dan kaçan Yahudi mültecilerle dolu, aralıktan beri İstanbul’da bekler." }],
      [.52, { en: "Britain will not admit them to Palestine; Türkiye will not let them ashore.",
              tr: "İngiltere onları Filistin’e kabul etmez; Türkiye de karaya çıkmalarına izin vermez." }]
    ] },
  { s: "memorial", d: 10,
    p: { candles: 5, star: true, wreath: true,
         inscription: { en: "STRUMA · 24 FEBRUARY 1942", tr: "STRUMA · 24 ŞUBAT 1942" } },
    cap: { en: "THE BLACK SEA, OFF ŞİLE", tr: "KARADENİZ, ŞİLE AÇIKLARI" },
    sub: [
      [.06, { en: "On 23 February the boat, its engine dead, is towed out off Şile and left adrift.",
              tr: "23 Şubat’ta motoru bozuk tekne Şile açıklarına çekilip kaderine terk edilir." }],
      [.48, { en: "At dawn a Soviet submarine sinks it. Of some 770–790 aboard, only David Stoliar survives.",
              tr: "Şafakta bir Sovyet denizaltısı tekneyi batırır. 770–790 kişiden yalnız David Stoliar kurtulur." }]
    ] }
] };

/* ------------------------------------------------------------------ MARCH 1942 */
F["1942-03"] = { shots: [
  { s: "title", d: 3.6, p: { t: { en: "MARCH 1942", tr: "MART 1942" },
                             subT: { en: "The Long Night", tr: "Uzun Gece" } } },
  { s: "map", d: 9.5,
    p: { region: "pacific",
         title: { en: "FROM CORREGIDOR TO AUSTRALIA · MARCH 1942", tr: "CORREGIDOR’DAN AVUSTRALYA’YA · MART 1942" },
         labels: ["corregidor", "manila", "java", "darwin", "rabaul"],
         arrows: [{ from: "corregidor", to: "darwin", via: [[124.8, 8.3]], side: "allied" }] },
    sub: [
      [.05, { en: "On 11 March, on Roosevelt’s orders, MacArthur slips out of Corregidor by torpedo boat.",
              tr: "11 Mart’ta Roosevelt’in emriyle MacArthur, bir torpido botuyla Corregidor’dan sıvışır." }],
      // MacArthur, statement at Terowie, South Australia, 20 March 1942.
      [.54, { en: "MacARTHUR, in Australia, 20 March: “I came through and I shall return.”",
              tr: "MacARTHUR, Avustralya’da, 20 Mart: “Yarıp geçtim ve geri döneceğim.”" }]
    ] },
  { s: "memorial", d: 9,
    p: { candles: 5, star: true, fence: true, stone: true, names: ["BEŁŻEC"],
         inscription: { en: "Bełżec · 17 March – December 1942", tr: "Bełżec · 17 Mart – Aralık 1942" } },
    cap: { en: "BEŁŻEC, OCCUPIED POLAND · 17 MARCH 1942", tr: "BEŁŻEC, İŞGAL ALTINDAKİ POLONYA · 17 MART 1942" },
    sub: [
      [.06, { en: "At Bełżec, the Germans begin gassing the Jews of the Lublin ghetto.",
              tr: "Bełżec’te Almanlar, Lublin gettosunun Yahudilerini gazla öldürmeye başlar." }],
      [.5, { en: "By December, 430,000–500,000 people are murdered there. Only a handful survive.",
             tr: "Aralığa dek orada 430.000–500.000 kişi öldürülür. Ancak bir avuç insan hayatta kalır." }]
    ] },
  { s: "city", d: 10,
    p: { skyMode: "day", burn: 2, planes: 5, bombs: true, rubble: true },
    cap: { en: "VALLETTA, MALTA · MARCH 1942", tr: "VALLETTA, MALTA · MART 1942" },
    sub: [
      [.06, { en: "Malta, Britain’s island base astride Rommel’s supply routes, is bombed day and night.",
              tr: "Rommel’in ikmal yollarının ortasındaki İngiliz adası Malta, gece gündüz bombalanır." }],
      [.52, { en: "The few ships that fight their way in are bombed and sunk in harbour.",
              tr: "Adaya ulaşmayı başaran birkaç gemi de limanda bombalanıp batırılır." }]
    ] },
  { s: "naval", d: 10,
    p: { skyMode: "night", ships: 3, types: ["warship", "small", "small"], flash: true, burnIdx: 0 },
    cap: { en: "ST-NAZAIRE · 28 MARCH 1942 · 1.34 A.M.", tr: "SAINT-NAZAIRE · 28 MART 1942 · 01.34" },
    sub: [
      [.05, { en: "To deny the Tirpitz a dock, HMS Campbeltown, packed with explosives, rams the gate.",
              tr: "Tirpitz’e havuz bırakmamak için patlayıcı dolu HMS Campbeltown havuz kapısına bindirir." }],
      [.5, { en: "Hours later it explodes and wrecks the dock. Of 612 raiders, 169 are killed.",
             tr: "Saatler sonra gemi patlar ve havuzu çökertir. Baskına katılan 612 kişiden 169’u ölür." }]
    ] },
  { s: "air", d: 9, look: "fire",
    p: { skyMode: "night", kind: "bomber", bombers: 7, flak: true, cityBelow: true },
    cap: { en: "LÜBECK · 28–29 MARCH 1942", tr: "LÜBECK · 28–29 MART 1942" },
    sub: [
      [.06, { en: "The RAF burns the medieval heart of Lübeck. Some 320 people die.",
              tr: "RAF, Lübeck’in Orta Çağ’dan kalma merkezini yakar. Yaklaşık 320 kişi ölür." }],
      [.52, { en: "In April, Hitler will answer with the Baedeker raids on England’s historic towns.",
              tr: "Hitler nisanda İngiltere’nin tarihî kentlerine Baedeker akınlarıyla karşılık verecek." }]
    ] }
] };

/* ------------------------------------------------------------------ APRIL 1942 */
F["1942-04"] = { shots: [
  { s: "title", d: 3.6, p: { t: { en: "APRIL 1942", tr: "NİSAN 1942" },
                             subT: { en: "Defiance and Surrender", tr: "Direniş ve Teslimiyet" } } },
  { s: "march", d: 10, look: "sepia",
    p: { n: 12, mood: "prisoners", dir: 1 },
    cap: { en: "BATAAN, THE PHILIPPINES · 9 APRIL 1942", tr: "BATAAN, FİLİPİNLER · 9 NİSAN 1942" },
    sub: [
      [.05, { en: "Starving and sick, some 75,000 American and Filipino troops on Bataan surrender.",
              tr: "Aç ve hasta yaklaşık 75.000 Amerikalı ve Filipinli asker Bataan’da teslim olur." }],
      [.5, { en: "On what becomes known as the Death March, thousands die of thirst, beatings and exhaustion.",
             tr: "Ölüm Yürüyüşü diye anılacak yolculukta binlercesi susuzluktan, dayaktan, bitkinlikten ölür." }]
    ] },
  { s: "city", d: 10,
    p: { skyMode: "dusk", burn: 1, rubble: true, crowd: 1, planes: 3 },
    cap: { en: "MALTA · 15 APRIL 1942", tr: "MALTA · 15 NİSAN 1942" },
    sub: [
      [.05, { en: "Malta is bombed almost daily. Its people live in rock shelters and go hungry.",
              tr: "Malta neredeyse her gün bombalanır. Halk kaya sığınaklarında yaşar, aç kalır." }],
      // King George VI to the Governor of Malta, 15 April 1942.
      [.45, { en: "KING GEORGE VI: “To honour her brave people I award the George Cross to the Island Fortress of Malta…”",
              tr: "KRAL VI. GEORGE: “Cesur halkını onurlandırmak için Malta Kale Adası’na George Haçı’nı veriyorum…”" }]
    ] },
  { s: "deck", d: 10, look: "dawn",
    p: { kind: "carrier", planes: 5, crowd: true },
    cap: { en: "USS HORNET, WESTERN PACIFIC · 18 APRIL 1942", tr: "USS HORNET, BATI PASİFİK · 18 NİSAN 1942" },
    sub: [
      [.05, { en: "Spotted by a Japanese picket boat, the Hornet launches sixteen B-25s hours early.",
              tr: "Bir Japon gözcü teknesine yakalanan Hornet, on altı B-25’i saatler erken havalandırır." }],
      [.5, { en: "Lieutenant Colonel Doolittle takes off first, from a deck built for much smaller planes.",
             tr: "İlk olarak Yarbay Doolittle, çok daha küçük uçaklar için yapılmış güverteden havalanır." }]
    ] },
  { s: "air", d: 8,
    p: { skyMode: "day", kind: "bomber", bombers: 4, flak: true, cityBelow: true },
    cap: { en: "TOKYO · 18 APRIL 1942", tr: "TOKYO · 18 NİSAN 1942" },
    sub: [
      [.06, { en: "At low level, the bombers hit Tokyo, Yokohama, Nagoya, Kobe and Osaka.",
              tr: "Alçak irtifadan Tokyo, Yokohama, Nagoya, Kobe ve Osaka’yı bombalarlar." }],
      [.52, { en: "The damage is slight. The shock, in Japan and in America, is immense.",
              tr: "Verilen hasar küçüktür; ama Japonya’da da Amerika’da da sarsıntı büyüktür." }]
    ] },
  { s: "map", d: 10,
    p: { region: "japan",
         title: { en: "THE DOOLITTLE RAID · 18 APRIL 1942", tr: "DOOLITTLE AKINI · 18 NİSAN 1942" },
         ink: "japan_1942_07",
         labels: ["tokyo", "osaka", "korea", { at: [119.6, 29.1], t: { en: "Zhejiang", tr: "Zhejiang" } }],
         arrows: [{ from: [151.8, 35.4], to: "tokyo", side: "allied" },
                  { from: "tokyo", to: [119.6, 29.1], via: [[131.0, 31.2]], side: "allied" }] },
    sub: [
      [.05, { en: "Out of fuel, the crews bail out or crash-land over China; eight are captured.",
              tr: "Yakıtı biten ekipler Çin üzerinde atlar ya da zorunlu iniş yapar; sekizi esir düşer." }],
      [.48, { en: "Japan’s reprisals in eastern China will kill vast numbers of civilians, perhaps 250,000.",
              tr: "Japonya’nın Doğu Çin’deki misillemeleri çok sayıda sivilin, belki 250.000 kişinin canını alacak." }]
    ] }
] };

/* -------------------------------------------------------------------- MAY 1942 */
F["1942-05"] = { shots: [
  { s: "title", d: 3.6, p: { t: { en: "MAY 1942", tr: "MAYIS 1942" },
                             subT: { en: "Beyond the Horizon", tr: "Ufkun Ötesinde" } } },
  { s: "naval", d: 12,
    p: { skyMode: "day", ships: 3, types: ["carrier", "warship", "warship"], planes: 5, burnIdx: 0 },
    cap: { en: "CORAL SEA · 4–8 MAY 1942", tr: "MERCAN DENİZİ · 4–8 MAYIS 1942" },
    sub: [
      [.04, { en: "In the first carrier battle, the fleets never come within sight of each other.",
              tr: "İlk uçak gemisi savaşında filolar birbirini hiç görmez; savaşı uçaklar yapar." }],
      // Lt Cdr Robert Dixon, radio report after the sinking of the Shōhō, 7 May 1942.
      [.38, { en: "DIXON, by radio, 7 May: “Scratch one flat top!”",
              tr: "DIXON, telsizle, 7 Mayıs: “Bir uçak gemisini listeden silin!”" }],
      [.64, { en: "The Lexington is lost, but the invasion of Port Moresby is called off.",
              tr: "Lexington batar; ama Japonlar Port Moresby çıkarmasından vazgeçer." }]
    ] },
  { s: "map", d: 10,
    p: { region: "east",
         title: { en: "KERCH AND KHARKIV · MAY 1942", tr: "KERÇ VE HARKOV · MAYIS 1942" },
         labels: ["kharkiv", "kerch", "sevastopol", "crimea", { at: [37.0, 48.9], t: { en: "Barvenkovo", tr: "Barvenkovo" } }],
         rivers: ["donets"],
         arrows: [{ from: [37.4, 49.1], to: "kharkiv", side: "allied" },
                  { from: [37.8, 48.5], to: [36.9, 49.45], side: "axis" },
                  { from: [35.3, 45.1], to: "kerch", side: "axis" }],
         stains: [{ at: "kerch", km: 30 }, { at: [36.9, 49.0], km: 40 }] },
    sub: [
      [.04, { en: "From 8 May, Manstein smashes the Kerch front; the Red Army loses 160,000–170,000 men.",
              tr: "8 Mayıs’tan itibaren Manstein Kerç cephesini ezer; Kızıl Ordu 160.000–170.000 asker yitirir." }],
      [.52, { en: "At Kharkiv, Timoshenko attacks on 12 May, straight into a German trap.",
              tr: "Harkov’da Timoşenko 12 Mayıs’ta taarruza geçer ve doğruca bir Alman tuzağına girer." }]
    ] },
  { s: "tanks", d: 9,
    p: { kind: "panzer", n: 5, dust: true, dir: 1, infantry: true },
    cap: { en: "SOUTH OF KHARKIV · 17–28 MAY 1942", tr: "HARKOV’UN GÜNEYİ · 17–28 MAYIS 1942" },
    sub: [
      [.06, { en: "German armour strikes the flank and closes the ring. Whole Soviet armies are trapped.",
              tr: "Alman zırhlıları yandan vurup çemberi kapatır. Koca Sovyet orduları kıstırılır." }],
      [.55, { en: "Germany reports 240,000 prisoners. The road to the Volga is opening.",
              tr: "Almanya 240.000 esir aldığını bildirir. Volga’ya giden yol açılmaktadır." }]
    ] },
  { s: "noir", d: 10,
    p: { desk: true, lamp: true, papers: true, figure: true, blinds: true, smoke: true },
    cap: { en: "PRAGUE · 27 MAY 1942", tr: "PRAG · 27 MAYIS 1942" },
    sub: [
      [.05, { en: "Two Czechoslovak parachutists from Britain ambush Reinhard Heydrich in his open car.",
              tr: "İngiltere’den gelen iki Çekoslovak paraşütçü, Heydrich’in üstü açık arabasına pusu kurar." }],
      [.5, { en: "He dies on 4 June. In revenge, the Germans raze Lidice and murder its people.",
             tr: "Heydrich 4 Haziran’da ölür. Almanlar öç almak için Lidice köyünü yerle bir eder, halkını katleder." }]
    ] },
  { s: "air", d: 9, look: "fire",
    p: { skyMode: "night", kind: "bomber", bombers: 9, flak: true, cityBelow: true },
    cap: { en: "COLOGNE · 30–31 MAY 1942", tr: "KÖLN · 30–31 MAYIS 1942" },
    sub: [
      [.06, { en: "Harris sends more than 1,000 bombers against one city for the first time.",
              tr: "Harris ilk kez tek bir kente 1.000’i aşkın bombardıman uçağı gönderir." }],
      [.5, { en: "Much of Cologne burns in a single night. Some 470–490 die; 45,000 lose their homes.",
             tr: "Köln tek gecede büyük ölçüde yanar. 470–490 kişi ölür; 45.000 kişi evsiz kalır." }]
    ] }
] };

/* ------------------------------------------------------------------- JUNE 1942 */
F["1942-06"] = { shots: [
  { s: "title", d: 3.6, p: { t: { en: "JUNE 1942", tr: "HAZİRAN 1942" },
                             subT: { en: "The Diary and the Storm", tr: "Günlük ve Fırtına" } } },
  { s: "deck", d: 9, look: "dawn",
    p: { kind: "carrier", planes: 6, crowd: true },
    cap: { en: "USS ENTERPRISE · 4 JUNE 1942", tr: "USS ENTERPRISE · 4 HAZİRAN 1942" },
    sub: [
      [.05, { en: "Codebreakers have read enough of Japan’s plan for Nimitz to lay an ambush.",
              tr: "Şifre kırıcılar Japon planını, Nimitz’in pusu kurmasına yetecek kadar çözmüştür." }],
      [.52, { en: "Off Midway, the American carriers send their planes to find the Japanese fleet.",
              tr: "Midway açıklarında Amerikan uçak gemileri, Japon filosunu bulmak için uçak kaldırır." }]
    ] },
  { s: "naval", d: 12,
    p: { skyMode: "day", ships: 3, types: ["carrier", "carrier", "carrier"], burnIdx: 0, planes: 6, flash: true },
    cap: { en: "MIDWAY · 4 JUNE 1942 · 10.20 A.M.", tr: "MIDWAY · 4 HAZİRAN 1942 · 10.20" },
    sub: [
      [.04, { en: "Within minutes, dive bombers set three Japanese carriers ablaze.",
              tr: "Pike bombardımancılar dakikalar içinde üç Japon uçak gemisini ateşe verir." }],
      [.37, { en: "The Hiryū is hit that afternoon. Four Japanese carriers are lost.",
              tr: "Hiryū da öğleden sonra vurulur. Japonya dört uçak gemisini yitirir." }],
      // Nimitz, CINCPAC communiqué of 6 June 1942.
      [.68, { en: "NIMITZ, 6 June: “Pearl Harbor has now been partially avenged.”",
              tr: "NIMITZ, 6 Haziran: “Pearl Harbor’ın öcü artık kısmen alınmıştır.”" }]
    ] },
  { s: "noir", d: 10.5, look: "sepia",
    p: { desk: true, lamp: true, papers: true, figure: true },
    cap: { en: "AMSTERDAM · 12 JUNE 1942", tr: "AMSTERDAM · 12 HAZİRAN 1942" },
    sub: [
      [.05, { en: "Anne Frank turns thirteen. Her present is a diary.",
              tr: "Anne Frank on üç yaşına basar; hediyesi bir günlüktür." }],
      // Anne Frank, diary, 12 June 1942 (SPEC Appendix A).
      [.34, { en: "ANNE FRANK, in her diary: “I hope I will be able to confide everything to you, as I have never been able to confide in anyone…”",
              tr: "ANNE FRANK, günlüğüne: “Umarım her şeyi sana açabileceğim; çünkü şimdiye dek hiç kimseye açılamadım…”" }]
    ] },
  { s: "desert", d: 12,
    p: { tanks: 4, trucks: 3, dust: true, guns: 2 },
    cap: { en: "TOBRUK · 21 JUNE 1942", tr: "TOBRUK · 21 HAZİRAN 1942" },
    sub: [
      [.04, { en: "Rommel storms Tobruk in a day. About 33,000 men go into captivity.",
              tr: "Rommel Tobruk’u bir günde düşürür. Yaklaşık 33.000 asker esir düşer." }],
      [.36, { en: "Churchill hears the news in Washington; Roosevelt asks how he can help.",
              tr: "Churchill haberi Washington’da alır; Roosevelt nasıl yardım edebileceğini sorar." }],
      // Churchill, The Hinge of Fate (1951), on the fall of Tobruk.
      [.7, { en: "CHURCHILL, in his memoirs: “Defeat is one thing; disgrace is another.”",
             tr: "CHURCHILL, anılarında: “Yenilgi bir şeydir, rezalet başka bir şey.”" }]
    ] },
  { s: "map", d: 10,
    p: { region: "east",
         title: { en: "CASE BLUE · 28 JUNE 1942", tr: "MAVİ HAREKÂTI · 28 HAZİRAN 1942" },
         front: [[37.0, 53.3], [37.3, 52.3], [37.3, 51.4], [36.9, 50.4], [37.3, 49.3], [37.9, 48.7], [38.6, 47.9], [38.9, 47.3]],
         arrows: [{ from: [37.5, 51.7], to: "voronezh", side: "axis" },
                  { from: [37.6, 49.5], to: "stalingrad", via: [[41.5, 49.4]], side: "axis" },
                  { from: [38.8, 47.6], to: "grozny", via: [[40.0, 46.0], [42.8, 44.6]], side: "axis" }],
         labels: ["voronezh", "stalingrad", "rostov", "maikop", "grozny", "kharkiv"],
         rivers: ["don", "volga"], seas: true },
    sub: [
      [.05, { en: "On 28 June, the Germans strike in the south, for the Volga and the oil of the Caucasus.",
              tr: "28 Haziran’da Almanlar güneyde saldırıya geçer; hedef Volga ve Kafkasya petrolüdür." }],
      [.5, { en: "Hitler has told his generals that without the oil of Maikop and Grozny, he must end the war.",
             tr: "Hitler, Maykop ve Grozni petrolü olmadan savaşı bitirmek zorunda kalacağını söylemiştir." }]
    ] }
] };

/* ------------------------------------------------------------------- JULY 1942 */
F["1942-07"] = { shots: [
  { s: "title", d: 3.6, p: { t: { en: "JULY 1942", tr: "TEMMUZ 1942" },
                             subT: { en: "The Hardest Summer", tr: "En Zor Yaz" } } },
  { s: "naval", d: 12,
    p: { skyMode: "day", ice: true, convoy: true, ships: 6, types: ["cargo", "cargo", "cargo", "cargo", "warship", "warship"],
         sink: true, sinkIdx: 1, planes: 3 },
    cap: { en: "BARENTS SEA · 4 JULY 1942", tr: "BARENTS DENİZİ · 4 TEMMUZ 1942" },
    sub: [
      [.04, { en: "Fearing the Tirpitz, the Admiralty sends an order to convoy PQ 17, bound for Russia.",
              tr: "Tirpitz’ten korkan Amirallik, Rusya yolundaki PQ 17 konvoyuna bir emir gönderir." }],
      // Admiralty signal to PQ 17, 4 July 1942 (SPEC Appendix A).
      [.4, { en: "THE ADMIRALTY, 4 July: “Convoy is to scatter.”",
             tr: "AMİRALLİK, 4 Temmuz: “Konvoy dağılsın.”" }],
      [.62, { en: "Alone, the merchant ships are hunted by U-boats and bombers. 24 of 35 are sunk.",
              tr: "Yalnız kalan ticaret gemileri denizaltılar ve uçaklarca avlanır. 35 gemiden 24’ü batar." }]
    ] },
  { s: "desert", d: 10,
    p: { tanks: 3, guns: 3, dust: true, wire: true },
    cap: { en: "EL ALAMEIN · 1–27 JULY 1942", tr: "EL ALAMEYN · 1–27 TEMMUZ 1942" },
    sub: [
      [.05, { en: "At El Alamein, 100 km from Alexandria, Auchinleck stops Rommel’s exhausted army.",
              tr: "İskenderiye’ye 100 km kala, El Alameyn’de Auchinleck Rommel’in bitkin ordusunu durdurur." }],
      [.5, { en: "Egypt and the Suez Canal are saved, for now. Both armies dig in.",
             tr: "Mısır ve Süveyş Kanalı şimdilik kurtulmuştur. İki ordu da siper kazar." }]
    ] },
  { s: "map", d: 11.5,
    p: { region: "east",
         title: { en: "THE ROAD TO THE VOLGA · JULY 1942", tr: "VOLGA YOLU · TEMMUZ 1942" },
         front: [[37.0, 53.3], [37.3, 52.3], [37.3, 51.4], [36.9, 50.4], [37.3, 49.3], [37.9, 48.7], [38.6, 47.9], [38.9, 47.3]],
         frontTo: [[37.0, 53.3], [38.1, 52.5], [39.2, 51.75], [40.1, 50.5], [41.3, 49.8], [42.6, 49.4], [43.3, 48.7], [41.5, 46.6]],
         arrows: [{ from: [41.6, 48.7], to: "stalingrad", side: "axis" },
                  { from: "rostov", to: [41.3, 45.6], side: "axis" }],
         labels: ["voronezh", "rostov", "stalingrad", "kharkiv"],
         rivers: ["don", "volga"] },
    sub: [
      [.04, { en: "Rostov falls on 23 July. The Germans reach the great bend of the Don.",
              tr: "Rostov 23 Temmuz’da düşer. Almanlar Don’un büyük dirseğine ulaşır." }],
      [.38, { en: "As the Red Army retreats, Stalin issues Order No. 227 on 28 July.",
              tr: "Kızıl Ordu geri çekilirken Stalin 28 Temmuz’da 227 sayılı emri yayımlar." }],
      // Order No. 227, 28 July 1942 (SPEC Appendix A).
      [.7, { en: "STALIN’S ORDER No. 227: “Not a step back!”",
             tr: "STALİN’İN 227 SAYILI EMRİ: “Bir adım bile geri yok!”" }]
    ] },
  { s: "train", d: 8.5,
    p: { grim: true, kind: "freight", dir: 1 },
    cap: { en: "WARSAW · 22 JULY 1942", tr: "VARŞOVA · 22 TEMMUZ 1942" },
    sub: [
      [.06, { en: "The Germans begin deporting the Jews of the Warsaw ghetto.",
              tr: "Almanlar Varşova gettosundaki Yahudileri sürgün etmeye başlar." }],
      [.5, { en: "Adam Czerniaków, head of the Jewish council, takes his own life the next day.",
             tr: "Yahudi Konseyi başkanı Adam Czerniaków ertesi gün canına kıyar." }]
    ] },
  { s: "memorial", d: 9,
    p: { candles: 7, star: true, stone: true, names: ["TREBLINKA"],
         inscription: { en: "The Warsaw ghetto · 1942", tr: "Varşova gettosu · 1942" } },
    cap: { en: "TREBLINKA · FROM 23 JULY 1942", tr: "TREBLİNKA · 23 TEMMUZ 1942’DEN İTİBAREN" },
    sub: [
      [.06, { en: "The trains go to Treblinka, a new death camp 80 km away.",
              tr: "Trenler 80 km ötedeki yeni ölüm kampı Treblinka’ya gider." }],
      [.42, { en: "By late September, some 265,000 people from the ghetto have been murdered there.",
              tr: "Eylül sonuna dek gettodan götürülen 265.000 kadar insan orada katledilir." }]
    ] }
] };

/* ----------------------------------------------------------------- AUGUST 1942 */
F["1942-08"] = { shots: [
  { s: "title", d: 3.6, p: { t: { en: "AUGUST 1942", tr: "AĞUSTOS 1942" },
                             subT: { en: "Fire on the Volga", tr: "Volga’da Yangın" } } },
  { s: "landing", d: 10,
    p: { jungle: true, craft: 4, beach: "sand" },
    cap: { en: "GUADALCANAL · 7 AUGUST 1942", tr: "GUADALCANAL · 7 AĞUSTOS 1942" },
    sub: [
      [.05, { en: "In America’s first offensive of the war, US Marines land on Guadalcanal and Tulagi.",
              tr: "ABD’nin savaştaki ilk taarruzunda deniz piyadeleri Guadalcanal ve Tulagi’ye çıkar." }],
      [.5, { en: "They seize a half-built Japanese airfield and name it Henderson Field.",
             tr: "Yarım kalmış bir Japon havaalanını ele geçirip adını Henderson Field koyarlar." }]
    ] },
  { s: "naval", d: 9,
    p: { skyMode: "night", ships: 4, types: ["warship", "warship", "warship", "warship"], flash: true, sink: true, sinkIdx: 1, burnIdx: 2 },
    cap: { en: "SAVO ISLAND · NIGHT OF 8–9 AUGUST 1942", tr: "SAVO ADASI · 8–9 AĞUSTOS 1942 GECESİ" },
    sub: [
      [.05, { en: "Two nights later, Japanese cruisers surprise the Allies off Savo Island.",
              tr: "İki gece sonra Japon kruvazörleri Savo açıklarında Müttefikleri gafil avlar." }],
      [.5, { en: "Four Allied heavy cruisers are sunk; more than 1,000 sailors die.",
             tr: "Dört Müttefik ağır kruvazörü batar; 1.000’i aşkın denizci ölür." }]
    ] },
  { s: "conf", d: 10.5,
    p: { n: 3, flags: ["uk", "su"], mood: "tense", room: "palace" },
    cap: { en: "THE KREMLIN, MOSCOW · 12 AUGUST 1942", tr: "KREMLİN, MOSKOVA · 12 AĞUSTOS 1942" },
    sub: [
      [.04, { en: "Churchill flies to Moscow to tell Stalin there will be no second front in 1942.",
              tr: "Churchill, 1942’de ikinci cephe olmayacağını Stalin’e söylemek için Moskova’ya uçar." }],
      // Churchill, The Hinge of Fate (1951), on his mission to Moscow.
      [.47, { en: "CHURCHILL, in his memoirs: “It was like carrying a large lump of ice to the North Pole.”",
              tr: "CHURCHILL, anılarında: “Kuzey Kutbu’na kocaman bir buz kalıbı taşımak gibiydi.”" }]
    ] },
  { s: "landing", d: 10,
    p: { beach: "shingle", craft: 5, cliff: true, smoke: true, tracers: true },
    cap: { en: "DIEPPE · 19 AUGUST 1942", tr: "DIEPPE · 19 AĞUSTOS 1942" },
    sub: [
      [.05, { en: "About 6,000 men, most of them Canadians, raid the French port of Dieppe.",
              tr: "Çoğu Kanadalı yaklaşık 6.000 asker, Fransa’nın Dieppe limanına baskın yapar." }],
      [.48, { en: "Within hours it fails. Of 5,000 Canadians, over 900 are killed and nearly 2,000 captured.",
              tr: "Birkaç saat içinde çöker. 5.000 Kanadalıdan 900’ü aşkın asker ölür, 2.000’e yakını esir düşer." }]
    ] },
  { s: "city", d: 10, look: "fire",
    p: { skyMode: "red", landmark: "stalingrad", burn: 3, planes: 6, bombs: true, rubble: true },
    cap: { en: "STALINGRAD · 23 AUGUST 1942", tr: "STALİNGRAD · 23 AĞUSTOS 1942" },
    sub: [
      [.05, { en: "Hundreds of German bombers set Stalingrad ablaze. Thousands of civilians die.",
              tr: "Yüzlerce Alman bombardıman uçağı Stalingrad’ı ateşe verir. Binlerce sivil ölür." }],
      [.48, { en: "That evening, German tanks reach the Volga just north of the city.",
              tr: "Aynı akşam Alman tankları kentin hemen kuzeyinde Volga’ya ulaşır." }]
    ] }
] };

})(window.WW2FILMS);
