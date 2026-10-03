/* =====================================================================
   films/f1940.js · THE SECOND WORLD WAR, MONTH BY MONTH · film scripts
   January–December 1940: Finland, Norway, the fall of France, the Battle of Britain, the Blitz, Greece, Taranto.
   Format: SPEC §9.3 (shots, sub, cap, look, trans); speaker labels §9.4;
   scenes, flags and landmarks §9.5; map params §9.6 with gazetteer §8.3.
   Quotations follow SPEC Appendix A or are documented (see the film notes);
   everything else is narration. The engine appends its own end card.
   ===================================================================== */
window.WW2FILMS = window.WW2FILMS || {};
(function (F) {
  'use strict';

  /* ---- JANUARY 1940 · The Raate road, Mechelen, the crocodile, rations --- */
  F["1940-01"] = { shots: [
    { s: "title", d: 4, p: { t: { en: "JANUARY 1940", tr: "OCAK 1940" },
                             subT: { en: "The Frozen Road", tr: "Donmuş Yol" } } },

    { s: "winter", d: 12, trans: "dissolve",
      p: { n: 10, rifles: true, ski: true, forest: true, fires: 2, blizzard: true, dir: -1 },
      cap: { en: "THE RAATE ROAD · FINLAND · JANUARY 1940", tr: "RAATE YOLU · FİNLANDİYA · OCAK 1940" },
      sub: [
        [.02, { en: "Another Soviet division, the 44th, is strung out along the Raate road.",
                tr: "Bir başka Sovyet tümeni, 44. Tümen, Raate yolu boyunca uzanır." }],
        [.35, { en: "In the first week of January, the Finns cut it into pieces.",
                tr: "Ocağın ilk haftasında Finler onu parça parça böler." }],
        [.68, { en: "Thousands of Soviet soldiers die in the frost and the forest.",
                tr: "Binlerce Sovyet askeri ayazda ve ormanda can verir." }]
      ] },

    { s: "city", d: 11, trans: "dissolve",
      p: { skyMode: "day", landmark: "bigben", crowd: 2, snow: true },
      cap: { en: "BRITAIN · 8 JANUARY 1940", tr: "İNGİLTERE · 8 OCAK 1940" },
      sub: [
        [.03, { en: "On 8 January, Britain rations bacon, butter and sugar.",
                tr: "8 Ocak’ta İngiltere’de domuz pastırması, tereyağı ve şeker karneye bağlanır." }],
        [.48, { en: "Each person may buy four ounces each of bacon and butter, and twelve of sugar, a week.",
                tr: "Kişi başına haftada 113’er gram pastırma ve tereyağı, 340 gram şeker düşer." }]
      ] },

    { s: "noir", d: 12, trans: "wipe",
      p: { desk: true, lamp: true, papers: true, figure: true, phone: true, smoke: true },
      cap: { en: "BELGIUM · 10 JANUARY 1940", tr: "BELÇİKA · 10 OCAK 1940" },
      sub: [
        [.02, { en: "On 10 January, a German plane lost in fog lands in Belgium.",
                tr: "10 Ocak’ta siste yolunu kaybeden bir Alman uçağı Belçika’ya iner." }],
        [.35, { en: "A staff officer aboard carries plans for the attack in the west.",
                tr: "Uçaktaki bir kurmay subay, batıdaki saldırının planlarını taşımaktadır." }],
        [.68, { en: "He fails to burn them. Hitler postpones — and the plan is rewritten.",
                tr: "Planları yakamaz. Hitler saldırıyı erteler; plan yeniden yazılır." }]
      ] },

    { s: "radio", d: 12, trans: "cut",
      p: { mic: true, family: true },
      cap: { en: "LONDON · 20 JANUARY 1940", tr: "LONDRA · 20 OCAK 1940" },
      sub: [
        [.02, { en: "Churchill addresses the neutral nations by radio.",
                tr: "Churchill radyodan tarafsız ülkelere seslenir." }],
        [.27, { en: "CHURCHILL: “Each one hopes that if he feeds the crocodile enough, the crocodile will eat him last.”",
                tr: "CHURCHILL: “Her biri, timsahı yeterince beslerse timsahın kendisini en son yiyeceğini umar.”" }],
        [.68, { en: "CHURCHILL: “…But I fear—I fear greatly—the storm will not pass.”",
                tr: "CHURCHILL: “…Ama korkarım, çok korkarım ki fırtına dinmeyecek.”" }]
      ] }

  ] };

  /* ---- FEBRUARY 1940 · Summa, the deportations, the Altmark, Manstein -- */
  F["1940-02"] = { shots: [
    { s: "title", d: 4, p: { t: { en: "FEBRUARY 1940", tr: "ŞUBAT 1940" },
                             subT: { en: "The Navy’s Here", tr: "Donanma Geldi" } } },

    { s: "winter", d: 12, trans: "dissolve",
      p: { n: 12, rifles: true, fires: 3, dir: 1, forest: true },
      cap: { en: "SUMMA · KARELIAN ISTHMUS · FEBRUARY 1940", tr: "SUMMA · KARELYA KISTAĞI · ŞUBAT 1940" },
      sub: [
        [.02, { en: "On 1 February, the Red Army begins pounding the Mannerheim Line.",
                tr: "1 Şubat’ta Kızıl Ordu, Mannerheim Hattı’nı dövmeye başlar." }],
        [.35, { en: "Under Semyon Timoshenko, it masses guns, tanks and fresh troops.",
                tr: "Semyon Timoşenko komutasında toplar, tanklar ve taze birlikler yığılır." }],
        [.68, { en: "At Summa, the line breaks in mid-February; the Finns fall back.",
                tr: "Hat, şubat ortasında Summa’da yarılır; Finler geri çekilir." }]
      ] },

    { s: "train", d: 10, trans: "dissolve",
      p: { grim: true, snow: true, night: true, kind: "freight", dir: 1 },
      cap: { en: "EASTERN POLAND · 10 FEBRUARY 1940", tr: "DOĞU POLONYA · 10 ŞUBAT 1940" },
      sub: [
        [.04, { en: "On 10 February, in Soviet-occupied Poland, the NKVD begins mass deportations.",
                tr: "10 Şubat’ta Sovyet işgalindeki Polonya’da NKVD toplu sürgünlere başlar." }],
        [.52, { en: "About 140,000 people are sent east in freight wagons, in deep frost.",
                tr: "Yaklaşık 140.000 kişi, dondurucu soğukta yük vagonlarıyla doğuya gönderilir." }]
      ] },

    { s: "naval", d: 12, trans: "wipe",
      p: { ships: 2, types: ["warship", "cargo"], skyMode: "night", ice: true },
      cap: { en: "JØSSINGFJORD · NORWAY · 16 FEBRUARY 1940", tr: "JØSSINGFJORD · NORVEÇ · 16 ŞUBAT 1940" },
      sub: [
        [.02, { en: "On 16 February, in a Norwegian fjord, HMS Cossack boards the Altmark.",
                tr: "16 Şubat’ta bir Norveç fiyordunda Cossack muhribi Altmark’a rampa eder." }],
        [.36, { en: "BOARDING PARTY, as a prisoner recalled: “Any Englishmen here?”",
                tr: "RAMPA EKİBİ, bir esirin anlatımıyla: “Burada İngiliz var mı?”" }],
        [.58, { en: "THE PRISONERS: “Yes! We are all British!”",
                tr: "ESİRLER: “Evet! Hepimiz İngiliziz!”" }],
        [.78, { en: "BOARDING PARTY: “Well, the Navy’s here!”",
                tr: "RAMPA EKİBİ: “O hâlde, donanma geldi!”" }]
      ] },

    { s: "noir", d: 12, trans: "cut",
      p: { desk: true, lamp: true, wallmap: true, papers: true, figure: true },
      cap: { en: "BERLIN · FEBRUARY 1940", tr: "BERLİN · ŞUBAT 1940" },
      sub: [
        [.02, { en: "The 299 seamen go free; Hitler hurries his plans to seize Norway.",
                tr: "299 denizci kurtulur; Hitler Norveç’i işgal planını hızlandırır." }],
        [.35, { en: "On 17 February, he hears General Erich von Manstein’s plan for the west.",
                tr: "17 Şubat’ta General Erich von Manstein’ın batı planını dinler." }],
        [.68, { en: "The main blow will go through the wooded Ardennes.",
                tr: "Ana darbe ormanlık Ardenler’den gelecektir." }]
      ] }
  ] };

  /* ---- MARCH 1940 · Katyn ordered, the Moscow peace, the Brenner ------- */
  F["1940-03"] = { shots: [
    { s: "title", d: 4, p: { t: { en: "MARCH 1940", tr: "MART 1940" },
                             subT: { en: "A Hard Peace", tr: "Ağır Bir Barış" } } },

    { s: "noir", d: 12, trans: "dissolve",
      p: { desk: true, lamp: true, papers: true, figure: true, blinds: true },
      cap: { en: "MOSCOW · 5 MARCH 1940", tr: "MOSKOVA · 5 MART 1940" },
      sub: [
        [.02, { en: "On 5 March, Stalin and the Politburo order Polish prisoners shot.",
                tr: "5 Mart’ta Stalin ve Politbüro, Polonyalı tutsakların infazını onaylar." }],
        [.36, { en: "Officers, policemen, doctors, teachers — the elite of a nation.",
                tr: "Subaylar, polisler, doktorlar, öğretmenler; bir ulusun seçkinleri." }],
        [.68, { en: "In April and May, about 22,000 are murdered at Katyn and other sites.",
                tr: "Nisan ve mayısta 22.000 kadarı Katyn’de ve başka yerlerde öldürülür." }]
      ] },

    { s: "conf", d: 12, trans: "wipe",
      p: { n: 6, sign: true, flags: ["fi", "su"], mood: "tense", room: "palace" },
      cap: { en: "MOSCOW · 12 MARCH 1940", tr: "MOSKOVA · 12 MART 1940" },
      sub: [
        [.02, { en: "With its army near breaking, Finland signs a hard peace in Moscow.",
                tr: "Ordusu tükenen Finlandiya, Moskova’da ağır bir barış imzalar." }],
        [.34, { en: "The guns fall silent at 11 a.m. on 13 March.",
                tr: "Silahlar 13 Mart’ta saat 11.00’de susar." }],
        [.62, { en: "Finland has lost about 26,000 dead; the Red Army, at least 126,000.",
                tr: "Finlandiya 26.000 kadar, Kızıl Ordu en az 126.000 ölü vermiştir." }]
      ] },

    { s: "map", d: 12, trans: "wipe",
      p: { region: "north",
           title: { en: "THE MOSCOW PEACE · 12 MARCH 1940", tr: "MOSKOVA BARIŞI · 12 MART 1940" },
           labels: ["viipuri", "helsinki", "leningrad", "lake_ladoga", "karelia",
                    { at: [22.95, 59.83], t: { en: "Hanko", tr: "Hanko" } },
                    { at: [28.66, 66.83], t: { en: "Salla", tr: "Salla" } }],
           countries: ["finland", "ussr", "sweden"] },
      sub: [
        [.02, { en: "Finland gives up about a tenth of its land — Viipuri and most of its Karelia.",
                tr: "Finlandiya topraklarının onda birini, Viipuri ve Karelya’sının çoğunu bırakır." }],
        [.36, { en: "It must also lease the Hanko peninsula to the Soviets for 30 years.",
                tr: "Hanko Yarımadası’nı da 30 yıllığına Sovyetlere kiralamak zorundadır." }],
        [.68, { en: "More than 400,000 Karelians leave their homes rather than stay.",
                tr: "400.000’i aşkın Karelyalı, kalmaktansa yurdunu terk eder." }]
      ] },

    { s: "march", d: 9, trans: "dissolve",
      p: { n: 12, mood: "weary", snow: true, dir: -1 },
      sub: [
        [.04, { en: "They trek west through the snow, with carts, cattle and what they can carry.",
                tr: "Arabaları, hayvanları ve taşıyabildikleriyle karda batıya yürürler." }],
        [.52, { en: "Finland has kept its independence, at a heavy price.",
                tr: "Finlandiya bağımsızlığını korur, ama ağır bir bedelle." }]
      ] },

    { s: "conf", d: 10, trans: "wipe",
      p: { n: 4, flags: ["dark", "it"], mood: "formal", room: "train" },
      cap: { en: "BRENNER PASS · 18 MARCH 1940", tr: "BRENNER GEÇİDİ · 18 MART 1940" },
      sub: [
        [.03, { en: "On 18 March, Hitler and Mussolini meet in a railway carriage at the Brenner Pass.",
                tr: "18 Mart’ta Hitler ile Mussolini, Brenner Geçidi’nde bir tren vagonunda buluşur." }],
        [.50, { en: "Mussolini promises that Italy will enter the war — when the moment is right.",
                tr: "Mussolini, İtalya’nın savaşa gireceğine söz verir; ama zamanı gelince." }]
      ] }
  ] };

  /* ---- APRIL 1940 · Weserübung, Oscarsborg, the king's refusal, Narvik -- */
  F["1940-04"] = { shots: [
    { s: "title", d: 4, p: { t: { en: "APRIL 1940", tr: "NİSAN 1940" },
                             subT: { en: "The Northern Gamble", tr: "Kuzeydeki Kumar" } } },

    { s: "map", d: 12, trans: "dissolve",
      p: { region: "north",
           title: { en: "WESERÜBUNG · 9 APRIL 1940", tr: "WESERÜBUNG · 9 NİSAN 1940" },
           labels: ["oslo", "bergen", "trondheim", "narvik",
                    { at: [8.0, 58.15], t: { en: "Kristiansand", tr: "Kristiansand" } },
                    { at: [5.73, 58.97], t: { en: "Stavanger", tr: "Stavanger" } }],
           arrows: [
             { from: [10.6, 57.2], to: "oslo" },
             { from: [7.6, 57.0], to: [8.0, 58.15] },
             { from: [5.2, 57.1], to: [5.73, 58.97] },
             { from: [2.8, 58.6], to: "bergen", via: [[3.9, 59.9]] },
             { from: [2.5, 61.6], to: "trondheim", via: [[6.2, 63.3]] },
             { from: [5.0, 64.8], to: "narvik", via: [[12.5, 67.9]] }
           ],
           seas: true,
           countries: ["norway", "sweden"] },
      sub: [
        [.02, { en: "At dawn on 9 April, Germany strikes Denmark and Norway.",
                tr: "9 Nisan şafağında Almanya, Danimarka ve Norveç’e saldırır." }],
        [.30, { en: "Denmark yields within hours.",
                tr: "Danimarka birkaç saatte teslim olur." }],
        [.52, { en: "Warships land troops from Kristiansand to Narvik.",
                tr: "Gemiler Kristiansand’dan Narvik’e kadar asker çıkarır." }],
        [.78, { en: "Paratroops seize the airfield at Stavanger.",
                tr: "Paraşütçüler Stavanger havaalanını ele geçirir." }]
      ] },

    { s: "naval", d: 11, trans: "cut",
      p: { ships: 1, types: ["warship"], skyMode: "night", flash: true, sink: true, sinkIdx: 0, burnIdx: 0 },
      cap: { en: "OSLOFJORD · 9 APRIL 1940", tr: "OSLO FİYORDU · 9 NİSAN 1940" },
      sub: [
        [.02, { en: "In the Oslofjord, the old guns of Oscarsborg fortress open fire.",
                tr: "Oslo Fiyordu’nda Oscarsborg kalesinin eski topları ateş açar." }],
        [.36, { en: "The heavy cruiser Blücher is hit, torpedoed and sunk.",
                tr: "Ağır kruvazör Blücher isabet alır, torpillenir ve batar." }],
        [.68, { en: "Oslo falls instead to troops flown in to Fornebu airfield.",
                tr: "Oslo ise Fornebu havaalanına uçakla indirilen birliklere düşer." }]
      ] },

    { s: "conf", d: 12, trans: "wipe",
      p: { n: 5, flags: ["no"], mood: "tense", room: "office" },
      cap: { en: "NYBERGSUND · 10 APRIL 1940", tr: "NYBERGSUND · 10 NİSAN 1940" },
      sub: [
        [.02, { en: "On 9 April, Vidkun Quisling proclaims himself premier on the radio.",
                tr: "9 Nisan’da Vidkun Quisling, radyodan kendini başbakan ilan eder." }],
        [.34, { en: "King Haakon VII refuses to appoint him; he would sooner abdicate.",
                tr: "Kral VII. Haakon onu atamayı reddeder; tahttan çekilmeyi yeğler." }],
        [.67, { en: "The king, the government and the gold reserves escape north.",
                tr: "Kral ve hükümet, altın rezervleriyle birlikte kuzeye kaçar." }]
      ] },

    { s: "naval", d: 12, trans: "wipe",
      p: { ships: 5, types: ["warship", "warship", "warship", "warship", "warship"], skyMode: "day",
           flash: true, burnIdx: 2, sink: true, sinkIdx: 3 },
      cap: { en: "NARVIK · 10–13 APRIL 1940", tr: "NARVİK · 10–13 NİSAN 1940" },
      sub: [
        [.02, { en: "On 10 April, British destroyers raid Narvik in a snowstorm.",
                tr: "10 Nisan’da İngiliz muhripleri kar fırtınasında Narvik’e baskın yapar." }],
        [.35, { en: "On 13 April, the battleship Warspite leads a second attack.",
                tr: "13 Nisan’da zırhlı Warspite ikinci saldırıya öncülük eder." }],
        [.68, { en: "All ten German destroyers at Narvik are lost — half the navy’s destroyers.",
                tr: "Narvik’teki on Alman muhribi, donanmanın muhriplerinin yarısı, yok olur." }]
      ] },

    { s: "mountain", d: 11, trans: "dissolve",
      p: { snow: true, n: 8, guns: 1 },
      cap: { en: "CENTRAL NORWAY · APRIL 1940", tr: "ORTA NORVEÇ · NİSAN 1940" },
      sub: [
        [.03, { en: "From 14 April, British and French troops land at Namsos, Åndalsnes and near Narvik.",
                tr: "14 Nisan’dan itibaren İngiliz ve Fransız askerleri Namsos, Åndalsnes ve Narvik yakınına çıkar." }],
        [.50, { en: "Without air cover or skis, they are driven back; by 3 May they have left central Norway.",
                tr: "Hava desteği ve kayak olmadan geri püskürtülürler; 3 Mayıs’a dek orta Norveç’ten çekilirler." }]
      ] }
  ] };

  /* ---- MAY 1940 · Eben-Emael, Churchill, Rotterdam, the sickle cut ----- */
  F["1940-05"] = { shots: [
    { s: "title", d: 4, p: { t: { en: "MAY 1940", tr: "MAYIS 1940" },
                             subT: { en: "The Sickle Cut", tr: "Orak Darbesi" } } },

    { s: "airborne", d: 10, trans: "dissolve",
      p: { skyMode: "dawn", planes: 3, gliders: 6, chutes: 0, ground: "river", side: "axis" },
      cap: { en: "EBEN-EMAEL · BELGIUM · 10 MAY 1940", tr: "EBEN-EMAEL · BELÇİKA · 10 MAYIS 1940" },
      sub: [
        [.03, { en: "Before dawn on 10 May, gliders land silently on the roof of Eben-Emael.",
                tr: "10 Mayıs şafağından önce planörler Eben-Emael kalesinin çatısına sessizce iner." }],
        [.50, { en: "Fewer than a hundred men disable Belgium’s strongest fort; it falls the next day.",
                tr: "Yüzden az asker Belçika’nın en güçlü kalesini susturur; kale ertesi gün düşer." }]
      ] },

    { s: "conf", d: 11, trans: "wipe",
      p: { n: 8, standing: true, flags: ["uk"], mood: "tense", room: "palace" },
      cap: { en: "HOUSE OF COMMONS · 13 MAY 1940", tr: "AVAM KAMARASI · 13 MAYIS 1940" },
      sub: [
        [.02, { en: "Churchill, prime minister since 10 May, faces the House of Commons.",
                tr: "10 Mayıs’tan beri başbakan olan Churchill, Avam Kamarası’na çıkar." }],
        [.40, { en: "CHURCHILL: “I have nothing to offer but blood, toil, tears and sweat.”",
                tr: "CHURCHILL: “Kan, zahmet, gözyaşı ve terden başka sunacak hiçbir şeyim yok.”" }]
      ] },

    { s: "city", d: 10, trans: "cut",
      p: { skyMode: "day", burn: 3, planes: 6, bombs: true, rubble: true },
      cap: { en: "ROTTERDAM · 14 MAY 1940", tr: "ROTTERDAM · 14 MAYIS 1940" },
      sub: [
        [.03, { en: "On 14 May, as surrender talks go on, German bombers destroy central Rotterdam.",
                tr: "14 Mayıs’ta teslim görüşmeleri sürerken Alman uçakları Rotterdam’ın merkezini yıkar." }],
        [.50, { en: "Hundreds die and tens of thousands are left homeless. The Dutch surrender.",
                tr: "Yüzlerce kişi ölür, on binlercesi evsiz kalır. Hollanda teslim olur." }]
      ] },

    { s: "noir", d: 12, trans: "cut",
      p: { desk: true, lamp: true, phone: true, figure: true, blinds: true },
      cap: { en: "LONDON · 15 MAY 1940", tr: "LONDRA · 15 MAYIS 1940" },
      sub: [
        [.02, { en: "On the morning of 15 May, French premier Paul Reynaud telephones Churchill.",
                tr: "15 Mayıs sabahı Fransa Başbakanı Paul Reynaud, Churchill’i arar." }],
        [.34, { en: "REYNAUD, as Churchill recalled: “We have been defeated. We are beaten; we have lost the battle.”",
                tr: "REYNAUD, Churchill’in anlatımıyla: “Yenilgiye uğradık. Yenildik; muharebeyi kaybettik.”" }],
        [.67, { en: "Next day in Paris, Churchill sees officials burning their archives.",
                tr: "Ertesi gün Paris’te Churchill, arşivlerin yakıldığını görür." }]
      ] },

    { s: "map", d: 12, trans: "wipe",
      p: { region: "west",
           title: { en: "THE SICKLE CUT · 10–20 MAY 1940", tr: "ORAK DARBESİ · 10–20 MAYIS 1940" },
           ink: "axis_1939_10",
           labels: ["sedan", "dunkirk", "brussels", "rotterdam", "paris",
                    { at: [1.83, 50.1], t: { en: "Abbeville", tr: "Abbeville" } }],
           arrows: [
             { from: [6.8, 51.8], to: "rotterdam", via: [[5.5, 51.75]] },
             { from: "aachen", to: "brussels", via: [[5.7, 50.8]] },
             { from: [3.1, 50.55], to: [4.6, 50.85], side: "allied" },
             { from: [6.6, 50.2], to: [1.8, 50.15], via: [[4.95, 49.72], [3.2, 49.85]] }
           ],
           stains: [{ at: [3.0, 50.8], km: 70 }],
           rivers: ["meuse", "somme"],
           countries: ["france", "belgium", "netherlands", "germany"] },
      sub: [
        [.02, { en: "Allied armies rush north into Belgium.",
                tr: "Müttefik orduları kuzeye, Belçika’ya koşar." }],
        [.24, { en: "The real blow comes through the Ardennes.",
                tr: "Asıl darbe Ardenler’den gelir." }],
        [.46, { en: "On 13 May, the Germans cross the Meuse at Sedan.",
                tr: "13 Mayıs’ta Almanlar Sedan’da Meuse’ü geçer." }],
        [.70, { en: "On 20 May they reach the Channel, trapping the northern armies.",
                tr: "20 Mayıs’ta Manş’a ulaşırlar; kuzeydeki ordular kapana kısılır." }]
      ] }
  ] };

  /* ---- JUNE 1940 · Dunkirk, the beaches, Paris, de Gaulle, Compiègne --- */
  F["1940-06"] = { shots: [
    { s: "title", d: 4, p: { t: { en: "JUNE 1940", tr: "HAZİRAN 1940" },
                             subT: { en: "The Flame Must Not Die", tr: "Alev Sönmemeli" } } },

    { s: "naval", d: 12, trans: "dissolve",
      p: { ships: 9, types: ["small", "small", "warship", "small", "small", "liner", "small", "small", "small"],
           little: true, skyMode: "dawn", planes: 2 },
      cap: { en: "DUNKIRK · 26 MAY – 4 JUNE 1940", tr: "DUNKERQUE · 26 MAYIS – 4 HAZİRAN 1940" },
      sub: [
        [.02, { en: "At Dunkirk, the trapped armies wait on the beaches and the mole.",
                tr: "Dunkerque’da sıkışan ordular kumsalda ve dalgakıranda bekler." }],
        [.34, { en: "Destroyers and hundreds of little boats cross the Channel.",
                tr: "Muhripler ve yüzlerce küçük sivil tekne Manş’ı aşar." }],
        [.64, { en: "By 4 June, about 338,000 British and French soldiers are saved.",
                tr: "4 Haziran’a dek 338.000 kadar İngiliz ve Fransız askeri kurtarılır." }]
      ] },

    { s: "conf", d: 12, trans: "wipe",
      p: { n: 8, standing: true, flags: ["uk"], mood: "tense", room: "palace" },
      cap: { en: "HOUSE OF COMMONS · 4 JUNE 1940", tr: "AVAM KAMARASI · 4 HAZİRAN 1940" },
      sub: [
        [.03, { en: "CHURCHILL: “…we shall fight on the beaches, we shall fight on the landing grounds…”",
                tr: "CHURCHILL: “…sahillerde savaşacağız, iniş alanlarında savaşacağız…”" }],
        [.38, { en: "CHURCHILL: “…we shall fight in the fields and in the streets, we shall fight in the hills…”",
                tr: "CHURCHILL: “…tarlalarda ve sokaklarda savaşacağız, tepelerde savaşacağız…”" }],
        [.80, { en: "CHURCHILL: “…we shall never surrender…”",
                tr: "CHURCHILL: “…asla teslim olmayacağız…”" }]
      ] },

    { s: "city", d: 9, trans: "wipe",
      p: { skyMode: "dawn", landmark: "eiffel", crowd: 0, lights: 0 },
      cap: { en: "PARIS · 14 JUNE 1940", tr: "PARİS · 14 HAZİRAN 1940" },
      sub: [
        [.03, { en: "Italy declares war on 10 June. On 14 June, German troops enter Paris.",
                tr: "İtalya 10 Haziran’da savaş ilan eder. 14 Haziran’da Almanlar Paris’e girer." }],
        [.50, { en: "Declared an open city, it is taken without a fight; millions have fled south.",
                tr: "Açık şehir ilan edilen Paris savaşsız düşer; milyonlar güneye kaçmıştır." }]
      ] },

    { s: "radio", d: 12, trans: "dissolve",
      p: { mic: true },
      cap: { en: "BBC · LONDON · 18 JUNE 1940", tr: "BBC · LONDRA · 18 HAZİRAN 1940" },
      sub: [
        [.02, { en: "On 17 June, Marshal Pétain tells the French they must stop fighting.",
                tr: "17 Haziran’da Mareşal Pétain, savaşın bırakılması gerektiğini açıklar." }],
        [.36, { en: "Next day, a little-known general speaks from London.",
                tr: "Ertesi gün az tanınan bir general Londra’dan seslenir." }],
        [.62, { en: "DE GAULLE, on the BBC: “Whatever happens, the flame of French resistance must not and shall not die.”",
                tr: "DE GAULLE, BBC’de: “Ne olursa olsun, Fransız direnişinin alevi sönmemeli ve sönmeyecektir.”" }]
      ] },

    { s: "conf", d: 11, trans: "wipe",
      p: { n: 6, sign: true, flags: ["fr", "dark"], mood: "tense", room: "train" },
      cap: { en: "COMPIÈGNE FOREST · 22 JUNE 1940", tr: "COMPIÈGNE ORMANI · 22 HAZİRAN 1940" },
      sub: [
        [.02, { en: "On 22 June, in the very carriage of 1918, France signs an armistice.",
                tr: "22 Haziran’da Fransa, 1918’deki vagonun ta kendisinde mütareke imzalar." }],
        [.40, { en: "Hitler has had it brought to the same forest clearing.",
                tr: "Hitler vagonu aynı orman açıklığına getirtmiştir." }],
        [.70, { en: "Germany will hold the north and the Atlantic coast.",
                tr: "Almanya kuzeyi ve Atlantik kıyısını elinde tutacaktır." }]
      ] }
  ] };

  /* ---- JULY 1940 · Mers-el-Kébir, Vichy, the Channel, the Berghof ------ */
  F["1940-07"] = { shots: [
    { s: "title", d: 4, p: { t: { en: "JULY 1940", tr: "TEMMUZ 1940" },
                             subT: { en: "Britain Alone", tr: "Yapayalnız Britanya" } } },

    { s: "naval", d: 12, trans: "dissolve",
      p: { ships: 4, types: ["warship", "warship", "warship", "warship"], skyMode: "dusk",
           flash: true, sink: true, sinkIdx: 1, burnIdx: 2 },
      cap: { en: "MERS-EL-KÉBIR · ALGERIA · 3 JULY 1940", tr: "MERS-EL-KEBİR · CEZAYİR · 3 TEMMUZ 1940" },
      sub: [
        [.02, { en: "On 3 July, a British squadron arrives off Mers-el-Kébir.",
                tr: "3 Temmuz’da bir İngiliz filosu Mers-el-Kebir önlerine gelir." }],
        [.33, { en: "The French fleet must join Britain, sail far away or scuttle itself.",
                tr: "Fransız filosu İngilizlere katılmalı, uzaklaşmalı ya da kendini batırmalı." }],
        [.66, { en: "Admiral Gensoul refuses; British shells kill 1,297 French sailors.",
                tr: "Amiral Gensoul reddeder; İngiliz mermileri 1.297 Fransız denizciyi öldürür." }]
      ] },

    { s: "conf", d: 10, trans: "wipe",
      p: { n: 8, standing: true, flags: ["fr"], mood: "tense", room: "palace" },
      cap: { en: "VICHY · 10 JULY 1940", tr: "VICHY · 10 TEMMUZ 1940" },
      sub: [
        [.03, { en: "On 10 July, in Vichy’s casino, parliament votes Pétain full powers, 569 to 80.",
                tr: "10 Temmuz’da Vichy kumarhanesinde meclis, 80’e karşı 569 oyla Pétain’e tam yetki verir." }],
        [.52, { en: "The Third Republic ends; the ‘French State’ begins.",
                tr: "Üçüncü Cumhuriyet sona erer; ‘Fransız Devleti’ doğar." }]
      ] },

    { s: "air", d: 10, trans: "cut",
      p: { skyMode: "day", kind: "stuka", bombers: 4, fighters: 5, tracers: true, contrails: true, flak: true },
      cap: { en: "THE CHANNEL · 10 JULY 1940", tr: "MANŞ · 10 TEMMUZ 1940" },
      sub: [
        [.03, { en: "From 10 July, German aircraft attack convoys in the Channel.",
                tr: "10 Temmuz’dan itibaren Alman uçakları Manş’taki konvoylara saldırır." }],
        [.50, { en: "The Battle of Britain has begun. Radar gives the RAF warning.",
                tr: "Britanya Muharebesi başlamıştır. Radar, RAF’ı önceden uyarır." }]
      ] },

    { s: "map", d: 11, trans: "wipe",
      p: { region: "west",
           title: { en: "BRITAIN ALONE · JULY 1940", tr: "YAPAYALNIZ BRİTANYA · TEMMUZ 1940" },
           ink: "axis_1940_07",
           labels: ["london", "dover", "portsmouth", "calais", "cherbourg", "paris", "vichy"],
           arrows: [
             { from: "calais", to: [1.25, 50.95] },
             { from: "cherbourg", to: [-1.2, 50.45] }
           ],
           seas: true,
           countries: ["britain", "france"] },
      sub: [
        [.02, { en: "Germany holds the coast from Norway to Spain.",
                tr: "Almanya, Norveç’ten İspanya’ya dek kıyıyı tutar." }],
        [.36, { en: "Southern France is left to Pétain’s regime at Vichy.",
                tr: "Güney Fransa, Pétain’in Vichy rejimine kalır." }],
        [.68, { en: "On 16 July, Hitler orders plans for a landing in England.",
                tr: "16 Temmuz’da Hitler, İngiltere’ye çıkarma hazırlığı emreder." }]
      ] },

    { s: "noir", d: 12, trans: "dissolve",
      p: { desk: true, lamp: true, wallmap: true, papers: true, figure: true },
      cap: { en: "THE BERGHOF · 31 JULY 1940", tr: "BERGHOF · 31 TEMMUZ 1940" },
      sub: [
        [.02, { en: "Britain rejects Hitler’s ‘peace offer’ of 19 July.",
                tr: "İngiltere, Hitler’in 19 Temmuz’daki ‘barış teklifini’ reddeder." }],
        [.32, { en: "On 31 July, Hitler tells his generals he will strike Russia in spring 1941.",
                tr: "31 Temmuz’da Hitler, generallerine 1941 baharında Rusya’ya saldıracağını söyler." }],
        [.66, { en: "Crush Russia, he argues, and Britain’s last hope is gone.",
                tr: "Rusya ezilirse, der, İngiltere’nin son umudu da yok olur." }]
      ] }
  ] };

  /* ---- AUGUST 1940 · Eagle Day, the Few, London and Berlin, Vienna ------ */
  F["1940-08"] = { shots: [
    { s: "title", d: 4, p: { t: { en: "AUGUST 1940", tr: "AĞUSTOS 1940" },
                             subT: { en: "The Few", tr: "Bir Avuç Pilot" } } },

    { s: "map", d: 12, trans: "dissolve",
      p: { region: "west",
           title: { en: "EAGLE DAY · 13 AUGUST 1940", tr: "KARTAL GÜNÜ · 13 AĞUSTOS 1940" },
           ink: "axis_1940_07",
           labels: ["london", "dover", "portsmouth", "calais", "le_havre",
                    { at: [1.35, 51.34], t: { en: "Manston", tr: "Manston" } }],
           arrows: [
             ["calais", "london"],
             ["le_havre", "portsmouth"],
             { from: [2.6, 50.5], to: [1.35, 51.34] }
           ],
           countries: ["britain", "france"] },
      sub: [
        [.02, { en: "On 13 August, ‘Eagle Day’, the Luftwaffe opens its all-out attack.",
                tr: "13 Ağustos’ta, ‘Kartal Günü’, Luftwaffe topyekûn saldırıya geçer." }],
        [.33, { en: "It targets RAF airfields, radar stations and factories.",
                tr: "Hedef RAF havaalanları, radar istasyonları ve fabrikalardır." }],
        [.63, { en: "From 24 August, the raids hit Fighter Command’s bases around London.",
                tr: "24 Ağustos’tan itibaren saldırılar Londra çevresindeki avcı üslerini vurur." }]
      ] },

    { s: "air", d: 12, trans: "cut",
      p: { skyMode: "day", kind: "fighter", fighters: 7, bombers: 3, tracers: true, contrails: true, fall: true },
      sub: [
        [.02, { en: "Spitfires and Hurricanes climb to meet them, day after day.",
                tr: "Spitfire ve Hurricane’ler gün be gün onları karşılamaya yükselir." }],
        [.33, { en: "Many pilots are barely twenty and fly several times a day.",
                tr: "Pilotların birçoğu ancak yirmi yaşındadır; günde birkaç kez uçarlar." }],
        [.64, { en: "Poles, Czechs, Canadians and New Zealanders fly with them.",
                tr: "Polonyalı, Çek, Kanadalı ve Yeni Zelandalı pilotlar da onlarla uçar." }]
      ] },

    { s: "conf", d: 11, trans: "wipe",
      p: { n: 8, standing: true, flags: ["uk"], mood: "formal", room: "palace" },
      cap: { en: "HOUSE OF COMMONS · 20 AUGUST 1940", tr: "AVAM KAMARASI · 20 AĞUSTOS 1940" },
      sub: [
        [.02, { en: "On 20 August, Churchill pays tribute to the airmen.",
                tr: "20 Ağustos’ta Churchill havacıları selamlar." }],
        [.34, { en: "CHURCHILL: “Never in the field of human conflict was so much owed by so many to so few.”",
                tr: "CHURCHILL: “İnsanlık çatışmalarında hiçbir zaman bu kadar çok kişi bu kadar az kişiye bu kadar çok şey borçlu olmadı.”" }]
      ] },

    { s: "city", d: 12, trans: "cut",
      p: { skyMode: "night", landmark: "brandenburg", searchlights: 3, planes: 3, bombs: true, burn: 1 },
      cap: { en: "BERLIN · 25 AUGUST 1940", tr: "BERLİN · 25 AĞUSTOS 1940" },
      sub: [
        [.02, { en: "On 24 August, German bombs fall on central London, probably by mistake.",
                tr: "24 Ağustos gecesi Londra’nın merkezine, muhtemelen yanlışlıkla, bomba düşer." }],
        [.36, { en: "The next night, the RAF bombs Berlin for the first time.",
                tr: "Ertesi gece RAF ilk kez Berlin’i bombalar." }],
        [.68, { en: "Hitler, enraged, will turn the Luftwaffe on London.",
                tr: "Öfkelenen Hitler, Luftwaffe’yi Londra’ya çevirecektir." }]
      ] },

    { s: "conf", d: 9, trans: "wipe",
      p: { n: 6, sign: true, flags: ["dark", "it", "hu", "ro"], mood: "tense", room: "palace" },
      cap: { en: "VIENNA · 30 AUGUST 1940", tr: "VİYANA · 30 AĞUSTOS 1940" },
      sub: [
        [.03, { en: "On 30 August in Vienna, Germany and Italy force Romania to yield.",
                tr: "30 Ağustos’ta Viyana’da Almanya ve İtalya, Romanya’yı boyun eğmeye zorlar." }],
        [.50, { en: "Northern Transylvania goes to Hungary; the Balkans fall under Berlin’s shadow.",
                tr: "Kuzey Transilvanya Macaristan’a verilir; Balkanlar Berlin’in gölgesine girer." }]
      ] }
  ] };

  /* ---- SEPTEMBER 1940 · The Blitz, Egypt, 15 September, the Tube, the Pact */
  F["1940-09"] = { shots: [
    { s: "title", d: 4, p: { t: { en: "SEPTEMBER 1940", tr: "EYLÜL 1940" },
                             subT: { en: "Fifty-Seven Nights", tr: "Elli Yedi Gece" } } },

    { s: "city", d: 12, trans: "dissolve",
      p: { skyMode: "red", landmark: "stpauls", burn: 3, searchlights: 2, planes: 5, bombs: true },
      cap: { en: "LONDON · 7 SEPTEMBER 1940", tr: "LONDRA · 7 EYLÜL 1940" },
      sub: [
        [.02, { en: "On 7 September, some 350 bombers strike London’s docks.",
                tr: "7 Eylül’de 350 kadar bombardıman uçağı Londra’nın rıhtımlarını vurur." }],
        [.35, { en: "The fires light the way for the night raiders. The Blitz has begun.",
                tr: "Yangınlar gece bombardıman uçaklarına yol gösterir. Blitz başlamıştır." }],
        [.68, { en: "London will be bombed for 57 nights in a row.",
                tr: "Londra 57 gece aralıksız bombalanacaktır." }]
      ] },

    { s: "desert", d: 9, trans: "wipe",
      p: { tanks: 2, trucks: 5, dust: true, guns: 1 },
      cap: { en: "EGYPT · 13 SEPTEMBER 1940", tr: "MISIR · 13 EYLÜL 1940" },
      sub: [
        [.03, { en: "On 13 September, Italy’s army in Libya invades Egypt.",
                tr: "13 Eylül’de Libya’daki İtalyan ordusu Mısır’a girer." }],
        [.50, { en: "It halts at Sidi Barrani, 100 kilometres inside the border, and digs in.",
                tr: "Sınırdan 100 kilometre içerideki Sidi Barrani’de durup mevzilenir." }]
      ] },

    { s: "noir", d: 12, trans: "wipe",
      p: { desk: true, lamp: true, wallmap: true, phone: true, figure: true },
      cap: { en: "NO. 11 GROUP · UXBRIDGE · 15 SEPTEMBER 1940", tr: "11. GRUP · UXBRIDGE · 15 EYLÜL 1940" },
      sub: [
        [.02, { en: "15 September. Churchill watches the battle at Uxbridge.",
                tr: "15 Eylül. Churchill çarpışmayı Uxbridge’den izler." }],
        [.30, { en: "Every squadron is in the air.",
                tr: "Bütün filolar havadadır." }],
        [.52, { en: "CHURCHILL, as he recalled it: “What other reserves have we?”",
                tr: "CHURCHILL, anılarında: “Başka ne yedeğimiz var?”" }],
        [.74, { en: "AIR VICE-MARSHAL PARK: “There are none.”",
                tr: "HAVA TÜMGENERALİ PARK: “Hiç yok.”" }]
      ] },

    { s: "shelter", d: 12, trans: "dissolve",
      p: { kind: "tube", n: 14, family: true },
      cap: { en: "LONDON UNDERGROUND · SEPTEMBER 1940", tr: "LONDRA METROSU · EYLÜL 1940" },
      sub: [
        [.02, { en: "The raids are beaten off. On 17 September, Hitler shelves the invasion.",
                tr: "Saldırılar püskürtülür. 17 Eylül’de Hitler çıkarmayı erteler." }],
        [.36, { en: "Londoners shelter in the Tube; 177,000 sleep there on 27 September.",
                tr: "Londralılar metroya sığınır; 27 Eylül gecesi 177.000 kişi orada uyur." }],
        [.68, { en: "Most stay home or in garden shelters, and go to work each morning.",
                tr: "Çoğu evinde ya da bahçe sığınağında kalır, sabah yine işe gider." }]
      ] },

    { s: "conf", d: 11, trans: "wipe",
      p: { n: 6, sign: true, flags: ["dark", "it", "jp"], mood: "formal", room: "palace" },
      cap: { en: "BERLIN · 27 SEPTEMBER 1940", tr: "BERLİN · 27 EYLÜL 1940" },
      sub: [
        [.02, { en: "On 27 September, Germany, Italy and Japan sign the Tripartite Pact.",
                tr: "27 Eylül’de Almanya, İtalya ve Japonya Üçlü Pakt’ı imzalar." }],
        [.36, { en: "Each will aid the others if attacked by a power not yet at war.",
                tr: "Savaşa girmemiş bir güç saldırırsa birbirlerine yardım edecekler." }],
        [.68, { en: "The warning is aimed at the United States.",
                tr: "Bu uyarı ABD’ye yöneliktir." }]
      ] }
  ] };

  /* ---- OCTOBER 1940 · Hendaye, Montoire, Metaxas's answer, Epirus ------ */
  F["1940-10"] = { shots: [
    { s: "title", d: 4, p: { t: { en: "OCTOBER 1940", tr: "EKİM 1940" },
                             subT: { en: "The Answer Was No", tr: "Cevap Hayırdı" } } },

    { s: "conf", d: 12, trans: "dissolve",
      p: { n: 4, flags: ["dark"], mood: "tense", room: "train", standing: true },
      cap: { en: "HENDAYE · 23 OCTOBER 1940", tr: "HENDAYE · 23 EKİM 1940" },
      sub: [
        [.02, { en: "On 23 October, at Hendaye on the Spanish border, Hitler meets Franco.",
                tr: "23 Ekim’de İspanya sınırındaki Hendaye’de Hitler, Franco ile görüşür." }],
        [.36, { en: "Franco’s price for entering the war is too high; Spain sets no date.",
                tr: "Franco’nun savaşa girme bedeli çok yüksektir; İspanya tarih vermez." }],
        [.68, { en: "Next day at Montoire, Marshal Pétain shakes Hitler’s hand.",
                tr: "Ertesi gün Montoire’da Mareşal Pétain, Hitler’in elini sıkar." }]
      ] },

    { s: "radio", d: 8, trans: "cut",
      p: { family: true },
      cap: { en: "VICHY · 30 OCTOBER 1940", tr: "VICHY · 30 EKİM 1940" },
      sub: [
        [.03, { en: "By radio on 30 October, Pétain announces a policy of ‘collaboration’.",
                tr: "30 Ekim’de Pétain radyoda ‘işbirliği’ yoluna girdiğini duyurur." }],
        [.52, { en: "The word will define Vichy’s place in the war.",
                tr: "Bu sözcük, Vichy’nin savaştaki yerini belirleyecektir." }]
      ] },

    { s: "noir", d: 12, trans: "wipe",
      p: { desk: true, lamp: true, figure: true, papers: true },
      cap: { en: "ATHENS · 28 OCTOBER 1940 · 3 A.M.", tr: "ATİNA · 28 EKİM 1940 · 03.00" },
      sub: [
        [.02, { en: "At 3 a.m., Italy’s envoy Emanuele Grazzi hands Metaxas an ultimatum.",
                tr: "Saat 03.00’te İtalyan elçi Emanuele Grazzi, Metaksas’a ültimatom verir." }],
        [.36, { en: "METAXAS, as reported: “Alors, c’est la guerre.” (“Then it is war.”)",
                tr: "METAKSAS, aktarıldığına göre: “Alors, c’est la guerre.” (“Öyleyse savaş.”)" }],
        [.62, { en: "Greeks remember the answer as one word — ‘Ohi’, No.",
                tr: "Yunanlar bu cevabı tek bir sözcükle hatırlar — ‘Ohi’, yani Hayır." }]
      ] },

    { s: "map", d: 11, trans: "wipe",
      p: { region: "med",
           title: { en: "ITALY INVADES GREECE · 28 OCTOBER 1940", tr: "İTALYA YUNANİSTAN’A SALDIRIYOR · 28 EKİM 1940" },
           ink: "axis_1940_07",
           labels: ["athens", "tirana", "salonika",
                    { at: [20.85, 39.66], t: { en: "Ioannina", tr: "Yanya" } }],
           arrows: [
             { from: [19.9, 40.6], to: [20.9, 39.5] },
             { from: [20.8, 40.7], to: [21.4, 39.9] }
           ],
           countries: ["greece", "albania", "italy"] },
      sub: [
        [.02, { en: "At 5.30 a.m., Italian troops cross from Albania into Epirus.",
                tr: "Saat 05.30’da İtalyan birlikleri Arnavutluk’tan Epir’e geçer." }],
        [.36, { en: "Mussolini had not told Hitler in advance.",
                tr: "Mussolini, Hitler’e önceden haber vermemiştir." }],
        [.68, { en: "In autumn rain, the Greeks hold the mountain passes.",
                tr: "Sonbahar yağmurunda Yunanlar dağ geçitlerini tutar." }]
      ] },

    { s: "mountain", d: 12, trans: "dissolve",
      p: { n: 9, mules: true, guns: 2 },
      cap: { en: "EPIRUS · OCTOBER 1940", tr: "EPİR · EKİM 1940" },
      sub: [
        [.02, { en: "Soldiers, mules and village women carry shells up the mountain paths.",
                tr: "Askerler, katırlar ve köylü kadınlar dağ yollarından mermi taşır." }],
        [.36, { en: "By early November, the Italian attack has stalled.",
                tr: "Kasım başında İtalyan taarruzu tıkanmıştır." }],
        [.68, { en: "It will be the Axis’s first great defeat on land.",
                tr: "Bu, Mihver’in karadaki ilk büyük yenilgisi olacaktır." }]
      ] }
  ] };

  /* ---- NOVEMBER 1940 · Taranto, Korçë, Molotov, Coventry, the ghetto ---- */
  F["1940-11"] = { shots: [
    { s: "title", d: 4, p: { t: { en: "NOVEMBER 1940", tr: "KASIM 1940" },
                             subT: { en: "Moonlight and Ashes", tr: "Ay Işığı ve Kül" } } },

    { s: "air", d: 11, trans: "dissolve",
      p: { skyMode: "night", kind: "biplane", bombers: 6, flak: true, tracers: true },
      cap: { en: "TARANTO · 11 NOVEMBER 1940", tr: "TARANTO · 11 KASIM 1940" },
      sub: [
        [.02, { en: "On 11 November, 21 Swordfish biplanes fly from HMS Illustrious.",
                tr: "11 Kasım gecesi Illustrious’tan 21 çift kanatlı Swordfish havalanır." }],
        [.36, { en: "Their torpedoes cripple three Italian battleships in harbour.",
                tr: "Torpilleri limandaki üç İtalyan zırhlısını saf dışı bırakır." }],
        [.68, { en: "Two aircraft are lost. In Tokyo, naval planners take note.",
                tr: "İki uçak kaybedilir. Tokyo’da deniz kurmayları not alır." }]
      ] },

    { s: "map", d: 11, trans: "wipe",
      p: { region: "med",
           title: { en: "TARANTO AND KORÇË · NOVEMBER 1940", tr: "TARANTO VE GÖRİCE · KASIM 1940" },
           ink: "axis_1940_07",
           labels: ["taranto", "tirana", "athens",
                    { at: [20.78, 40.62], t: { en: "Korçë", tr: "Görice" } }],
           arrows: [
             { from: [19.9, 38.3], to: "taranto", side: "allied" },
             { from: [21.4, 40.1], to: [20.78, 40.62], side: "allied" },
             { from: [20.7, 39.7], to: [20.1, 40.3], side: "allied" }
           ],
           countries: ["greece", "albania", "italy"] },
      sub: [
        [.02, { en: "On 14 November, the Greeks counter-attack into Albania.",
                tr: "14 Kasım’da Yunanlar karşı taarruza geçip Arnavutluk’a girer." }],
        [.36, { en: "On 22 November they take Korçë; the Italians are driven back.",
                tr: "22 Kasım’da Görice’yi alırlar; İtalyanlar geri püskürtülür." }],
        [.68, { en: "Hitler begins planning to rescue his ally in the Balkans.",
                tr: "Hitler, müttefikini Balkanlar’da kurtarmayı planlamaya başlar." }]
      ] },

    { s: "conf", d: 12, trans: "wipe",
      p: { n: 4, flags: ["su", "dark"], mood: "tense", room: "palace" },
      cap: { en: "BERLIN · 12–13 NOVEMBER 1940", tr: "BERLİN · 12–13 KASIM 1940" },
      sub: [
        [.02, { en: "On 12 November, Molotov arrives in Berlin for talks with Hitler.",
                tr: "12 Kasım’da Molotov, Hitler’le görüşmek için Berlin’e gelir." }],
        [.34, { en: "He seeks a free hand in Finland and Bulgaria, and bases on the Straits.",
                tr: "Finlandiya ve Bulgaristan’da serbestlik, Boğazlar’da üs ister." }],
        [.66, { en: "British bombs send the talks into a shelter; Stalin’s terms go unanswered.",
                tr: "Görüşme, RAF baskını yüzünden sığınakta sürer; Stalin’e cevap verilmez." }]
      ] },

    { s: "city", d: 11, trans: "cut",
      p: { skyMode: "night", moon: true, burn: 3, planes: 5, bombs: true, searchlights: 1 },
      cap: { en: "COVENTRY · 14 NOVEMBER 1940", tr: "COVENTRY · 14 KASIM 1940" },
      sub: [
        [.02, { en: "On the moonlit night of 14 November, some 500 bombers hit Coventry.",
                tr: "14 Kasım’ın mehtaplı gecesinde 500 kadar uçak Coventry’yi vurur." }],
        [.36, { en: "The raid lasts eleven hours; the medieval cathedral burns.",
                tr: "Saldırı on bir saat sürer; Orta Çağ’dan kalma katedral yanar." }],
        [.68, { en: "In all, 568 people are killed.",
                tr: "Toplam 568 kişi hayatını kaybeder." }]
      ] },

    { s: "memorial", d: 11, trans: "dissolve",
      p: { candles: 5, fence: true, star: true, stone: true,
           inscription: { en: "WARSAW · 16 NOVEMBER 1940", tr: "VARŞOVA · 16 KASIM 1940" } },
      sub: [
        [.03, { en: "On 16 November, the Warsaw ghetto is sealed.",
                tr: "16 Kasım’da Varşova gettosu dış dünyaya kapatılır." }],
        [.40, { en: "About 400,000 Jews are shut behind its walls.",
                tr: "400.000 kadar Yahudi duvarların ardına hapsedilir." }],
        [.70, { en: "Hunger and typhus will kill tens of thousands there.",
                tr: "Açlık ve tifüs orada on binlerce kişiyi öldürecektir." }]
      ] }
  ] };

  /* ---- DECEMBER 1940 · Compass, the hose, Directive 21, the City burns -- */
  F["1940-12"] = { shots: [
    { s: "title", d: 4, p: { t: { en: "DECEMBER 1940", tr: "ARALIK 1940" },
                             subT: { en: "The Arsenal and the Fire", tr: "Cephanelik ve Yangın" } } },

    { s: "desert", d: 11, trans: "dissolve",
      p: { tanks: 4, trucks: 3, dust: true, guns: 2, wire: true },
      cap: { en: "SIDI BARRANI · 9 DECEMBER 1940", tr: "SİDİ BARRANİ · 9 ARALIK 1940" },
      sub: [
        [.02, { en: "On 9 December, O’Connor’s small force strikes the Italian camps.",
                tr: "9 Aralık’ta O’Connor’ın küçük kuvveti İtalyan kamplarına saldırır." }],
        [.36, { en: "Planned as a five-day raid, Operation Compass becomes a rout.",
                tr: "Beş günlük baskın diye planlanan Pusula Harekâtı bir bozguna dönüşür." }],
        [.68, { en: "In three days, some 38,000 Italians are taken prisoner.",
                tr: "Üç günde 38.000 kadar İtalyan esir alınır." }]
      ] },

    { s: "factory", d: 9, trans: "wipe",
      p: { kind: "planes", women: true, sparks: true, line: true },
      cap: { en: "WASHINGTON · 17 DECEMBER 1940", tr: "WASHINGTON · 17 ARALIK 1940" },
      sub: [
        [.03, { en: "Britain is running out of dollars to pay for American arms.",
                tr: "İngiltere’nin Amerikan silahlarını ödeyecek doları tükenmektedir." }],
        [.50, { en: "On 17 December, Roosevelt likens aid to lending a neighbour your garden hose.",
                tr: "17 Aralık’ta Roosevelt yardımı, yangında komşuya hortum ödünç vermeye benzetir." }]
      ] },

    { s: "noir", d: 12, trans: "cut",
      p: { desk: true, lamp: true, papers: true, typewriter: true, wallmap: true, figure: true },
      cap: { en: "BERLIN · 18 DECEMBER 1940", tr: "BERLİN · 18 ARALIK 1940" },
      sub: [
        [.02, { en: "On 18 December, Hitler signs Directive No. 21, ‘Barbarossa’.",
                tr: "18 Aralık’ta Hitler, 21 sayılı ‘Barbarossa’ direktifini imzalar." }],
        [.29, { en: "DIRECTIVE No. 21: “The German Wehrmacht must be prepared to crush Soviet Russia in a quick campaign…”",
                tr: "21 SAYILI DİREKTİF: “Alman Wehrmacht’ı, Sovyet Rusya’yı hızlı bir seferle ezmeye hazır olmalıdır…”" }],
        [.66, { en: "DIRECTIVE No. 21: “…even before the conclusion of the war against England.”",
                tr: "21 SAYILI DİREKTİF: “…İngiltere’ye karşı savaş sona ermeden önce bile.”" }]
      ] },

    { s: "city", d: 12, trans: "cut",
      p: { skyMode: "red", landmark: "stpauls", burn: 3, searchlights: 1, planes: 3, bombs: true },
      cap: { en: "LONDON · 29 DECEMBER 1940", tr: "LONDRA · 29 ARALIK 1940" },
      sub: [
        [.02, { en: "On 29 December, incendiary bombs set the City of London ablaze.",
                tr: "29 Aralık’ta yangın bombaları Londra’nın City bölgesini tutuşturur." }],
        [.34, { en: "Londoners will call it the Second Great Fire.",
                tr: "Londralılar buna İkinci Büyük Yangın diyecektir." }],
        [.66, { en: "Fire-watchers save St Paul’s as the streets around it burn.",
                tr: "Yangın gözcüleri, çevresi yanarken St Paul’s Katedrali’ni kurtarır." }]
      ] },

    { s: "radio", d: 10, trans: "dissolve",
      p: { mic: true },
      cap: { en: "WASHINGTON · 29 DECEMBER 1940", tr: "WASHINGTON · 29 ARALIK 1940" },
      sub: [
        [.03, { en: "That same night, Roosevelt gives a fireside chat to the nation.",
                tr: "Aynı gece Roosevelt, radyodan ulusa ‘ocak başı sohbeti’ yapar." }],
        [.42, { en: "ROOSEVELT: “We must be the great arsenal of democracy.”",
                tr: "ROOSEVELT: “Demokrasinin büyük cephaneliği olmalıyız.”" }]
      ] }
  ] };
})(window.WW2FILMS);
