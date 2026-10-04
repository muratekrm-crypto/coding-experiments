/* =====================================================================
   films/f1941.js · THE SECOND WORLD WAR, MONTH BY MONTH · film scripts
   January–December 1941: the desert war, Lend-Lease, the Balkans, Crete, Barbarossa, Moscow, Pearl Harbor.
   Format: SPEC §9.3 (shots, sub, cap, look, trans); speaker labels §9.4;
   scenes, flags and landmarks §9.5; map params §9.6 with gazetteer §8.3.
   Quotations follow SPEC Appendix A or are documented (see the film notes);
   everything else is narration. The engine appends its own end card.
   ===================================================================== */
window.WW2FILMS = window.WW2FILMS || {};
(function (F) {
  'use strict';

  /* ---- JANUARY 1941 · Bardia, the Four Freedoms, H.R. 1776, Tobruk ----- */
  F["1941-01"] = { shots: [
    { s: "title", d: 4, p: { t: { en: "JANUARY 1941", tr: "OCAK 1941" },
                             subT: { en: "Four Freedoms", tr: "Dört Özgürlük" } } },

    { s: "desert", d: 10, trans: "dissolve",
      p: { tanks: 3, trucks: 2, dust: true, wire: true, guns: 2 },
      cap: { en: "BARDIA · LIBYA · 3 JANUARY 1941", tr: "BARDİA · LİBYA · 3 OCAK 1941" },
      sub: [
        [.03, { en: "At dawn on 3 January, Australian infantry and British tanks storm Bardia.",
                tr: "3 Ocak şafağında Avustralya piyadesi ve İngiliz tankları Bardia’ya saldırır." }],
        [.50, { en: "The fortress falls in three days; tens of thousands of Italians surrender.",
                tr: "Kale üç günde düşer; on binlerce İtalyan teslim olur." }]
      ] },

    { s: "conf", d: 12, trans: "wipe",
      p: { n: 8, standing: true, flags: ["us"], mood: "formal", room: "palace" },
      cap: { en: "CONGRESS · WASHINGTON · 6 JANUARY 1941", tr: "KONGRE · WASHINGTON · 6 OCAK 1941" },
      sub: [
        [.02, { en: "On 6 January, Roosevelt names four freedoms.",
                tr: "6 Ocak’ta Roosevelt dört özgürlüğü sayar." }],
        [.24, { en: "ROOSEVELT: “…freedom of speech and expression… freedom of every person to worship God in his own way…”",
                tr: "ROOSEVELT: “…konuşma ve ifade özgürlüğü… herkesin Tanrı’ya kendi yolunca ibadet etme özgürlüğü…”" }],
        [.70, { en: "ROOSEVELT: “…freedom from want… freedom from fear…”",
                tr: "ROOSEVELT: “…yoksunluktan kurtulma özgürlüğü… korkudan kurtulma özgürlüğü…”" }]
      ] },

    { s: "noir", d: 9, trans: "cut",
      p: { desk: true, lamp: true, papers: true, typewriter: true, figure: true },
      cap: { en: "WASHINGTON · 10 JANUARY 1941", tr: "WASHINGTON · 10 OCAK 1941" },
      sub: [
        [.03, { en: "On 10 January, the Lend-Lease bill goes to Congress.",
                tr: "10 Ocak’ta Ödünç Verme ve Kiralama (Lend-Lease) tasarısı Kongre’ye sunulur." }],
        [.50, { en: "Its number, H.R. 1776, recalls the year of American independence.",
                tr: "Numarası H.R. 1776’dır; Amerikan bağımsızlığının yılı." }]
      ] },

    { s: "naval", d: 9, trans: "cut",
      p: { ships: 3, types: ["carrier", "warship", "warship"], skyMode: "day", planes: 4, flash: true, burnIdx: 0 },
      cap: { en: "OFF MALTA · 10 JANUARY 1941", tr: "MALTA AÇIKLARI · 10 OCAK 1941" },
      sub: [
        [.03, { en: "German dive-bombers, newly arrived in Sicily, hit the carrier Illustrious.",
                tr: "Sicilya’ya yeni gelen Alman Stukaları, Illustrious uçak gemisini vurur." }],
        [.50, { en: "Burning, she limps into Malta. The Luftwaffe has come to the Mediterranean.",
                tr: "Yanan gemi Malta’ya sığınır. Luftwaffe Akdeniz’e gelmiştir." }]
      ] },

    { s: "map", d: 11, trans: "wipe",
      p: { region: "med",
           title: { en: "THE DESERT WAR · JANUARY 1941", tr: "ÇÖL SAVAŞI · OCAK 1941" },
           ink: "axis_1940_07",
           labels: ["bardia", "tobruk", "benghazi", "alexandria",
                    { at: [22.64, 32.77], t: { en: "Derna", tr: "Derne" } }],
           arrows: [
             { from: "sidi_barrani", to: "bardia", side: "allied" },
             { from: "bardia", to: "tobruk", side: "allied" },
             { from: "tobruk", to: [22.64, 32.77], side: "allied" }
           ],
           countries: ["libya", "egypt"] },
      sub: [
        [.02, { en: "Tobruk, the next Italian stronghold, falls on 22 January.",
                tr: "Sıradaki İtalyan kalesi Tobruk 22 Ocak’ta düşer." }],
        [.36, { en: "Its harbour will be a prize both sides fight for.",
                tr: "Limanı, iki tarafın da uğruna savaşacağı bir ganimet olacaktır." }],
        [.68, { en: "By month’s end, O’Connor’s men are pushing on to Derna.",
                tr: "Ay sonunda O’Connor’ın askerleri Derne’ye ilerlemektedir." }]
      ] }
  ] };

  /* ---- FEBRUARY 1941 · Beda Fomm, the tools, Rommel, Ankara, Amsterdam -- */
  F["1941-02"] = { shots: [
    { s: "title", d: 4, p: { t: { en: "FEBRUARY 1941", tr: "ŞUBAT 1941" },
                             subT: { en: "The Wind Turns in the Desert", tr: "Çölde Rüzgâr Dönüyor" } } },

    { s: "map", d: 12, trans: "dissolve",
      p: { region: "med",
           title: { en: "BEDA FOMM · 5–7 FEBRUARY 1941", tr: "BEDA FOMM · 5–7 ŞUBAT 1941" },
           ink: "axis_1940_07",
           labels: ["benghazi", "tobruk", "tripoli",
                    { at: [20.2, 31.4], t: { en: "Beda Fomm", tr: "Beda Fomm" } }],
           arrows: [
             { from: "tobruk", to: [20.3, 31.45], via: [[22.27, 32.18], [21.1, 31.65]], side: "allied" },
             { from: "benghazi", to: [20.2, 31.2] }
           ],
           stains: [{ at: [20.25, 31.35], km: 30 }],
           countries: ["libya", "egypt"] },
      sub: [
        [.02, { en: "O’Connor’s tanks race across the desert to cut the coast road.",
                tr: "O’Connor’ın tankları sahil yolunu kesmek için çölü aşar." }],
        [.34, { en: "At Beda Fomm, on 5–7 February, the retreating Italian army is trapped.",
                tr: "5–7 Şubat’ta Beda Fomm’da geri çekilen İtalyan ordusu kapana kısılır." }],
        [.67, { en: "In two months, some 130,000 Italians have been taken prisoner.",
                tr: "İki ayda 130.000 kadar İtalyan esir alınmıştır." }]
      ] },

    { s: "radio", d: 10, trans: "wipe",
      p: { mic: true },
      cap: { en: "LONDON · 9 FEBRUARY 1941", tr: "LONDRA · 9 ŞUBAT 1941" },
      sub: [
        [.03, { en: "On 9 February, Churchill speaks by radio — to Britain, and to America.",
                tr: "9 Şubat’ta Churchill radyodan hem İngiltere’ye hem Amerika’ya seslenir." }],
        [.45, { en: "CHURCHILL: “Give us the tools, and we will finish the job.”",
                tr: "CHURCHILL: “Bize araçları verin, işi biz bitiririz.”" }]
      ] },

    { s: "tanks", d: 10, trans: "cut",
      p: { n: 4, kind: "panzer", dust: true, dir: -1 },
      cap: { en: "TRIPOLI · 12 FEBRUARY 1941", tr: "TRABLUSGARP · 12 ŞUBAT 1941" },
      sub: [
        [.03, { en: "On 12 February, General Erwin Rommel lands at Tripoli.",
                tr: "12 Şubat’ta General Erwin Rommel Trablusgarp’a iner." }],
        [.50, { en: "German tanks follow — the Afrika Korps, sent to save Hitler’s ally.",
                tr: "Ardından Alman tankları gelir; Hitler’in müttefikini kurtarmaya gönderilen Afrika Kolordusu." }]
      ] },

    { s: "conf", d: 9, trans: "wipe",
      p: { n: 4, sign: true, flags: ["tr", "bg"], mood: "formal", room: "office" },
      cap: { en: "ANKARA · 17 FEBRUARY 1941", tr: "ANKARA · 17 ŞUBAT 1941" },
      sub: [
        [.03, { en: "On 17 February, Türkiye and Bulgaria pledge not to attack each other.",
                tr: "17 Şubat’ta Türkiye ile Bulgaristan birbirine saldırmama sözü verir." }],
        [.50, { en: "Two weeks later, Bulgaria joins the Axis.",
                tr: "İki hafta sonra Bulgaristan Mihver’e katılır." }]
      ] },

    { s: "march", d: 12, trans: "dissolve",
      p: { n: 12, mood: "grim", city: true, dir: 1 },
      cap: { en: "AMSTERDAM · 25 FEBRUARY 1941", tr: "AMSTERDAM · 25 ŞUBAT 1941" },
      sub: [
        [.02, { en: "In raids on 22–23 February, 425 Jewish men are seized in Amsterdam.",
                tr: "22–23 Şubat baskınlarında Amsterdam’da 425 Yahudi erkek yakalanır." }],
        [.33, { en: "On 25 February, the city’s workers strike in protest.",
                tr: "25 Şubat’ta kentin işçileri ‘Şubat Grevi’ne çıkar." }],
        [.62, { en: "It is the first mass protest in occupied Europe against the persecution of Jews.",
                tr: "Bu, işgal altındaki Avrupa’da Yahudilere yönelik zulme karşı ilk kitlesel protestodur." }]
      ] }
  ] };

  /* ---- MARCH 1941 · Bulgaria, Lend-Lease, the Belgrade coup, Matapan --- */
  F["1941-03"] = { shots: [
    { s: "title", d: 4, p: { t: { en: "MARCH 1941", tr: "MART 1941" },
                             subT: { en: "Better War Than the Pact", tr: "Paktansa Savaş" } } },

    { s: "map", d: 12, trans: "dissolve",
      p: { region: "europe",
           title: { en: "THE AXIS SPREADS · MARCH 1941", tr: "MİHVER GENİŞLİYOR · MART 1941" },
           ink: "axis_1940_07",
           labels: ["sofia", "belgrade", "athens", "istanbul"],
           arrows: [
             { from: [26.0, 44.2], to: "sofia" },
             { from: "sofia", to: [26.0, 41.9] }
           ],
           countries: ["bulgaria", "yugoslavia", "greece", "turkiye"] },
      sub: [
        [.02, { en: "On 1 March, Bulgaria joins the Tripartite Pact.",
                tr: "1 Mart’ta Bulgaristan Üçlü Pakt’a katılır." }],
        [.28, { en: "German troops cross the Danube and head south.",
                tr: "Alman birlikleri Tuna’yı geçip güneye iner." }],
        [.54, { en: "On 4 March, a letter from Hitler assures İnönü his troops will keep clear of the Turkish border.",
                tr: "4 Mart’ta İnönü’ye ulaşan mektubunda Hitler, askerlerinin Türk sınırından uzak duracağını bildirir." }]
      ] },

    { s: "factory", d: 10, trans: "wipe",
      p: { kind: "planes", women: true, sparks: true, line: true },
      cap: { en: "WASHINGTON · 11 MARCH 1941", tr: "WASHINGTON · 11 MART 1941" },
      sub: [
        [.03, { en: "On 11 March, Roosevelt signs the Lend-Lease Act.",
                tr: "11 Mart’ta Roosevelt, Ödünç Verme ve Kiralama (Lend-Lease) Yasası’nı imzalar." }],
        [.50, { en: "Britain can now get American arms without paying cash; Congress votes $7 billion.",
                tr: "İngiltere artık Amerikan silahlarını peşin ödemeden alabilir; Kongre 7 milyar dolar ayırır." }]
      ] },

    { s: "conf", d: 8, trans: "wipe",
      p: { n: 4, sign: true, flags: ["yu", "dark"], mood: "tense", room: "palace" },
      cap: { en: "VIENNA · 25 MARCH 1941", tr: "VİYANA · 25 MART 1941" },
      sub: [
        [.03, { en: "On 25 March in Vienna, Yugoslavia signs the Tripartite Pact.",
                tr: "25 Mart’ta Viyana’da Yugoslavya Üçlü Pakt’ı imzalar." }],
        [.50, { en: "Two days later, officers in Belgrade overthrow the government.",
                tr: "İki gün sonra Belgrad’da subaylar hükümeti devirir." }]
      ] },

    { s: "city", d: 10, trans: "cut",
      p: { skyMode: "day", crowd: 2, flags: ["yu"] },
      cap: { en: "BELGRADE · 27 MARCH 1941", tr: "BELGRAD · 27 MART 1941" },
      sub: [
        [.03, { en: "CROWDS IN BELGRADE: “Better war than the pact! Better a grave than a slave!”",
                tr: "BELGRAD’DA KALABALIKLAR: “Paktansa savaş! Köle olmaktansa mezar!”" }],
        [.45, { en: "Hitler, enraged, orders that Yugoslavia be crushed.",
                tr: "Öfkelenen Hitler, Yugoslavya’nın ezilmesini emreder." }]
      ] },

    { s: "naval", d: 12, trans: "wipe",
      p: { ships: 5, types: ["warship", "warship", "warship", "warship", "warship"], skyMode: "night",
           flash: true, burnIdx: 3, sink: true, sinkIdx: 4 },
      cap: { en: "CAPE MATAPAN · 28 MARCH 1941", tr: "MATAPAN BURNU · 28 MART 1941" },
      sub: [
        [.02, { en: "On 28 March, British carrier planes damage the Vittorio Veneto.",
                tr: "28 Mart’ta İngiliz uçak gemisinin uçakları Vittorio Veneto’yu vurur." }],
        [.34, { en: "That night, Cunningham’s battleships sink three cruisers at close range.",
                tr: "O gece Cunningham’ın zırhlıları üç kruvazörü yakın mesafeden batırır." }],
        [.68, { en: "About 2,300 Italian sailors die; the British lose one aircraft.",
                tr: "2.300 kadar İtalyan denizci ölür; İngilizler tek bir uçak kaybeder." }]
      ] },

    { s: "desert", d: 8, trans: "cut",
      p: { tanks: 3, trucks: 2, dust: true },
      cap: { en: "MERSA BREGA · 31 MARCH 1941", tr: "MERSA BREGA · 31 MART 1941" },
      sub: [
        [.03, { en: "On 31 March, Rommel attacks at Mersa Brega — against orders to wait.",
                tr: "31 Mart’ta Rommel, bekleme emrine rağmen Mersa Brega’da saldırır." }],
        [.50, { en: "The British, weakened to help Greece, fall back.",
                tr: "Yunanistan’a asker gönderdiği için zayıflayan İngilizler geri çekilir." }]
      ] }
  ] };

  /* ---- APRIL 1941 · Belgrade bombed, the Balkans overrun, Tobruk, Athens -- */
  F["1941-04"] = { shots: [
    { s: "title", d: 4, p: { t: { en: "APRIL 1941", tr: "NİSAN 1941" },
                             subT: { en: "The Balkan Storm", tr: "Balkan Fırtınası" } } },

    { s: "city", d: 10, trans: "dissolve",
      p: { skyMode: "dawn", burn: 2, planes: 6, bombs: true, rubble: true },
      cap: { en: "BELGRADE · 6 APRIL 1941", tr: "BELGRAD · 6 NİSAN 1941" },
      sub: [
        [.03, { en: "At dawn on 6 April, with no declaration of war, German bombers strike Belgrade.",
                tr: "6 Nisan şafağında Alman uçakları, savaş ilan etmeden Belgrad’ı bombalar." }],
        [.50, { en: "Thousands of civilians are killed. Germany invades Yugoslavia and Greece at once.",
                tr: "Binlerce sivil ölür. Almanya, Yugoslavya ve Yunanistan’a aynı anda girer." }]
      ] },

    { s: "map", d: 12, trans: "wipe",
      p: { region: "turkey",
           title: { en: "THE BALKANS · APRIL 1941", tr: "BALKANLAR · NİSAN 1941" },
           ink: "axis_1940_07", inkTo: "axis_1941_06",
           labels: ["salonika", "athens", "sofia", "edirne", "istanbul", "crete",
                    { at: [23.6, 41.45], t: { en: "Metaxas Line", tr: "Metaksas Hattı" } }],
           arrows: [
             { from: [22.9, 41.9], to: "salonika", via: [[22.6, 41.3]] },
             { from: "sofia", to: [21.43, 42.0] },
             { from: "salonika", to: "athens", via: [[22.4, 39.6]] }
           ],
           countries: ["greece", "turkiye", "bulgaria"] },
      sub: [
        [.02, { en: "German armies strike from several directions at once.",
                tr: "Alman orduları birçok yönden birden saldırır." }],
        [.33, { en: "Bypassing the Metaxas Line, they reach Salonika on 9 April.",
                tr: "Metaksas Hattı’nı dolanıp 9 Nisan’da Selanik’e ulaşırlar." }],
        [.63, { en: "Yugoslavia surrenders on 17 April. German troops reach the Turkish border.",
                tr: "Yugoslavya 17 Nisan’da teslim olur. Alman askerleri Türk sınırına dayanır." }]
      ] },

    { s: "conf", d: 9, trans: "wipe",
      p: { n: 4, sign: true, flags: ["su", "jp"], mood: "formal", room: "palace" },
      cap: { en: "MOSCOW · 13 APRIL 1941", tr: "MOSKOVA · 13 NİSAN 1941" },
      sub: [
        [.03, { en: "On 13 April, Japan and the Soviet Union sign a neutrality pact in Moscow.",
                tr: "13 Nisan’da Japonya ve SSCB, Moskova’da tarafsızlık paktı imzalar." }],
        [.50, { en: "Stalin himself sees Foreign Minister Matsuoka off at the station.",
                tr: "Stalin, Dışişleri Bakanı Matsuoka’yı istasyonda bizzat uğurlar." }]
      ] },

    { s: "desert", d: 11, trans: "cut",
      p: { wire: true, guns: 3, dust: true, tanks: 2 },
      cap: { en: "TOBRUK · APRIL 1941", tr: "TOBRUK · NİSAN 1941" },
      sub: [
        [.02, { en: "In Libya, Rommel’s counter-attack retakes Cyrenaica in two weeks.",
                tr: "Libya’da Rommel iki haftada Sirenayka’yı geri alır." }],
        [.36, { en: "Only Tobruk holds out, besieged from 11 April.",
                tr: "Yalnızca 11 Nisan’dan beri kuşatılan Tobruk direnir." }],
        [.68, { en: "Its Australian garrison calls itself the ‘Rats of Tobruk’.",
                tr: "Avustralyalı savunucular kendilerine ‘Tobruk Fareleri’ der." }]
      ] },

    { s: "naval", d: 11, trans: "dissolve",
      p: { ships: 6, types: ["warship", "small", "small", "liner", "small", "small"], little: true,
           shore: false, skyMode: "night", moon: true },
      cap: { en: "GREECE · 24–30 APRIL 1941", tr: "YUNANİSTAN · 24–30 NİSAN 1941" },
      sub: [
        [.02, { en: "By night, the Royal Navy evacuates some 50,000 troops from Greece.",
                tr: "İngiliz gemileri geceleri 50.000 kadar askeri Yunanistan’dan tahliye eder." }],
        [.36, { en: "Many of them are carried to Crete.",
                tr: "Birçoğu Girit’e götürülür." }],
        [.68, { en: "On 27 April, German troops enter Athens.",
                tr: "27 Nisan’da Alman birlikleri Atina’ya girer." }]
      ] }
  ] };

  /* ---- MAY 1941 · Hess, the last great raid, Crete, the Hood and the Bismarck */
  F["1941-05"] = { shots: [
    { s: "title", d: 4, p: { t: { en: "MAY 1941", tr: "MAYIS 1941" },
                             subT: { en: "Wings over Crete", tr: "Girit Üzerinde Kanatlar" } } },

    { s: "air", d: 12, trans: "dissolve",
      p: { skyMode: "night", kind: "he111", bombers: 1, fighters: 0, tracers: false, flak: 0 },
      cap: { en: "SCOTLAND · 10 MAY 1941", tr: "İSKOÇYA · 10 MAYIS 1941" },
      sub: [
        [.02, { en: "On 10 May, Rudolf Hess, Hitler’s deputy, flies alone to Scotland.",
                tr: "10 Mayıs’ta Hitler’in yardımcısı Rudolf Hess, tek başına İskoçya’ya uçar." }],
        [.36, { en: "He hopes to make peace; he will never be free again.",
                tr: "Barış yapmayı umar; bir daha asla özgürlüğüne kavuşmayacaktır." }],
        [.66, { en: "That night, London’s worst raid of the Blitz kills 1,436 people.",
                tr: "Aynı gece Blitz’in en ağır saldırısı Londra’da 1.436 kişiyi öldürür." }]
      ] },

    { s: "airborne", d: 12, trans: "wipe",
      p: { skyMode: "day", planes: 5, chutes: 30, gliders: 3, flak: true, ground: "mountain", side: "axis" },
      cap: { en: "MALEME · CRETE · 20 MAY 1941", tr: "MALEME · GİRİT · 20 MAYIS 1941" },
      sub: [
        [.02, { en: "On 20 May, German paratroops and gliders descend on Crete.",
                tr: "20 Mayıs’ta Alman paraşütçüleri ve planörleri Girit’e iner." }],
        [.30, { en: "Many are shot as they land, but they take Maleme airfield.",
                tr: "Birçoğu inerken vurulur, ama Maleme havaalanını alırlar." }],
        [.62, { en: "By 1 June Crete falls; its cost deters Hitler from big airborne attacks again.",
                tr: "1 Haziran’da Girit düşer; ağır bedel Hitler’i yeni büyük hava indirmelerinden caydırır." }]
      ] },

    { s: "naval", d: 10, trans: "wipe",
      p: { ships: 2, types: ["warship", "warship"], skyMode: "dawn", flash: true, sink: true, sinkIdx: 0 },
      cap: { en: "DENMARK STRAIT · 24 MAY 1941", tr: "DANİMARKA BOĞAZI · 24 MAYIS 1941" },
      sub: [
        [.03, { en: "At dawn on 24 May, the battleship Bismarck sinks the battlecruiser Hood.",
                tr: "24 Mayıs şafağında Bismarck zırhlısı, Hood muharebe kruvazörünü batırır." }],
        [.50, { en: "Of Hood’s crew of 1,418, three survive.",
                tr: "Hood’un 1.418 kişilik mürettebatından yalnızca üçü kurtulur." }]
      ] },

    { s: "map", d: 11, trans: "wipe",
      p: { region: "atlantic",
           title: { en: "THE HUNT FOR THE BISMARCK · 24–27 MAY 1941", tr: "BISMARCK AVI · 24–27 MAYIS 1941" },
           labels: ["reykjavik", "bergen", "brest_fr", "gibraltar"],
           arrows: [
             { from: "bergen", to: [-16.2, 48.2], via: [[-2.0, 64.0], [-24.0, 66.3], [-31.8, 63.3], [-33.0, 56.0], [-24.0, 50.0]] },
             { from: "scapa_flow", to: [-17.0, 48.9], via: [[-12.0, 55.0]], side: "allied" },
             { from: "gibraltar", to: [-15.8, 47.6], via: [[-12.0, 41.0]], side: "allied" }
           ],
           seas: true },
      sub: [
        [.02, { en: "The Royal Navy throws every ship it can into the hunt.",
                tr: "Kraliyet Donanması bulabildiği her gemiyi ava katar." }],
        [.36, { en: "On 26 May, a Swordfish torpedo jams her rudder.",
                tr: "26 Mayıs’ta bir Swordfish torpili dümenini kilitler." }],
        [.68, { en: "Unable to steer, she turns back toward her pursuers.",
                tr: "Dümensiz kalan gemi, takipçilerine doğru döner." }]
      ] },

    { s: "naval", d: 9, trans: "cut",
      p: { ships: 3, types: ["warship", "warship", "warship"], skyMode: "dawn", flash: true,
           burnIdx: 0, sink: true, sinkIdx: 0 },
      cap: { en: "NORTH ATLANTIC · 27 MAY 1941", tr: "KUZEY ATLANTİK · 27 MAYIS 1941" },
      sub: [
        [.03, { en: "On the morning of 27 May, British battleships and cruisers sink the Bismarck.",
                tr: "27 Mayıs sabahı İngiliz zırhlıları ve kruvazörleri Bismarck’ı batırır." }],
        [.50, { en: "More than 2,000 of her crew die; just over a hundred are rescued.",
                tr: "Mürettebatından 2.000’i aşkın kişi ölür; yalnızca yüz küsur kişi kurtarılır." }]
      ] }
  ] };

  /* ---- JUNE 1941 · The Ankara treaty, Barbarossa, Molotov, Brest, Churchill */
  F["1941-06"] = { shots: [
    { s: "title", d: 4, p: { t: { en: "JUNE 1941", tr: "HAZİRAN 1941" },
                             subT: { en: "The Shortest Night", tr: "En Kısa Gece" } } },

    { s: "conf", d: 12, trans: "dissolve",
      p: { n: 4, sign: true, flags: ["tr", "dark"], mood: "formal", room: "office" },
      cap: { en: "ANKARA · 18 JUNE 1941", tr: "ANKARA · 18 HAZİRAN 1941" },
      sub: [
        [.02, { en: "On 18 June, Türkiye and Germany sign a treaty of friendship in Ankara.",
                tr: "18 Haziran’da Ankara’da Türk-Alman Dostluk Antlaşması imzalanır." }],
        [.35, { en: "Saracoğlu signs for Türkiye, Franz von Papen for Germany.",
                tr: "Türkiye adına Saracoğlu, Almanya adına Franz von Papen imzalar." }],
        [.67, { en: "The British alliance stands. Four days later, the storm breaks.",
                tr: "İngiliz ittifakı yürürlükte kalır. Dört gün sonra fırtına kopar." }]
      ] },

    { s: "map", d: 12, trans: "wipe",
      p: { region: "east",
           title: { en: "BARBAROSSA · 22 JUNE 1941", tr: "BARBAROSSA · 22 HAZİRAN 1941" },
           ink: "axis_1941_06",
           labels: ["moscow", "leningrad", "kyiv", "minsk", "brest_litovsk", "riga", "lviv"],
           arrows: [
             { from: [21.8, 55.0], to: [28.3, 57.8], via: [[25.3, 55.9]] },
             { from: [23.3, 54.2], to: "minsk", via: [[25.0, 54.4]] },
             { from: "brest_litovsk", to: "minsk", via: [[26.0, 53.0]] },
             { from: [23.9, 50.6], to: "kyiv", via: [[26.3, 50.6], [28.7, 50.3]] }
           ],
           stains: [{ at: [25.2, 53.4], km: 120 }] },
      sub: [
        [.02, { en: "At 3.15 a.m. on 22 June, Germany invades the Soviet Union.",
                tr: "22 Haziran’da saat 03.15’te Almanya, Sovyetler Birliği’ne saldırır." }],
        [.34, { en: "Over three million troops strike from the Baltic to the Black Sea.",
                tr: "Üç milyonu aşkın asker, Baltık’tan Karadeniz’e uzanan cephede ilerler." }],
        [.66, { en: "By 28 June, German pincers close around Minsk.",
                tr: "28 Haziran’da Alman kıskacı Minsk’te kapanır." }]
      ] },

    { s: "radio", d: 11, trans: "cut",
      p: { mic: true, square: true },
      cap: { en: "MOSCOW · 22 JUNE 1941 · 12.15 P.M.", tr: "MOSKOVA · 22 HAZİRAN 1941 · 12.15" },
      sub: [
        [.02, { en: "It is Molotov who speaks.",
                tr: "Konuşan Molotov’dur." }],
        [.17, { en: "MOLOTOV, by radio: “Our cause is just. The enemy will be defeated. Victory will be ours.”",
                tr: "MOLOTOV, radyoda: “Davamız haklıdır. Düşman yenilecek. Zafer bizim olacak.”" }],
        [.56, { en: "Across the country, crowds listen under the street loudspeakers.",
                tr: "Ülkenin dört bir yanında halk, sokak hoparlörlerinin altında dinler." }]
      ] },

    { s: "barricade", d: 11, trans: "wipe",
      p: { ruins: true, fires: 2, n: 5 },
      cap: { en: "BREST FORTRESS · 22 JUNE 1941", tr: "BREST KALESİ · 22 HAZİRAN 1941" },
      sub: [
        [.02, { en: "At Brest, on the Bug, the old fortress is cut off within hours.",
                tr: "Bug kıyısındaki eski Brest Kalesi ilk saatlerde kuşatılır." }],
        [.36, { en: "Its garrison and their families fight on for a week.",
                tr: "Garnizon, aileleriyle birlikte bir hafta direnir." }],
        [.68, { en: "Scattered defenders hold out in its cellars for weeks.",
                tr: "Dağınık savunucular mahzenlerinde haftalarca dayanır." }]
      ] },

    { s: "radio", d: 9, trans: "dissolve",
      p: { mic: true },
      cap: { en: "LONDON · 22 JUNE 1941", tr: "LONDRA · 22 HAZİRAN 1941" },
      sub: [
        [.03, { en: "That evening, Churchill, a lifelong anti-communist, speaks.",
                tr: "O akşam ömür boyu komünizm karşıtı olan Churchill konuşur." }],
        [.40, { en: "CHURCHILL, by radio: “Any man or state who fights on against Nazidom will have our aid.”",
                tr: "CHURCHILL, radyoda: “Nazizme karşı savaşmayı sürdüren her insan ya da devlet yardımımızı görecektir.”" }]
      ] }
  ] };

  /* ---- JULY 1941 · Stalin speaks, Smolensk, Brest's wall, Indochina ----- */
  F["1941-07"] = { shots: [
    { s: "title", d: 4, p: { t: { en: "JULY 1941", tr: "TEMMUZ 1941" },
                             subT: { en: "Brothers and Sisters", tr: "Kardeşlerim" } } },

    { s: "radio", d: 12, trans: "dissolve",
      p: { mic: true, family: true },
      cap: { en: "MOSCOW · 3 JULY 1941", tr: "MOSKOVA · 3 TEMMUZ 1941" },
      sub: [
        [.02, { en: "For eleven days, Stalin has been silent.",
                tr: "On bir gündür Stalin sessizdir." }],
        [.26, { en: "STALIN, by radio: “Comrades! Citizens! Brothers and sisters! Men of our army and navy!”",
                tr: "STALİN, radyoda: “Yoldaşlar! Yurttaşlar! Kardeşlerim! Ordumuzun ve donanmamızın askerleri!”" }],
        [.60, { en: "He calls for scorched earth and a partisan war behind German lines.",
                tr: "Düşmana hiçbir şey bırakmamayı ve Alman hatlarının gerisinde partizan savaşını ister." }]
      ] },

    { s: "map", d: 11, trans: "wipe",
      p: { region: "east",
           title: { en: "SMOLENSK · JULY 1941", tr: "SMOLENSK · TEMMUZ 1941" },
           ink: "axis_1941_06",
           labels: ["moscow", "smolensk", "minsk", "vyazma", "kyiv"],
           arrows: [
             { from: "minsk", to: "smolensk", via: [[28.5, 54.3]] },
             { from: [27.8, 55.5], to: [32.9, 55.0], via: [[30.2, 55.2]] },
             { from: "vyazma", to: [33.0, 54.9], side: "soviet" }
           ],
           stains: [{ at: "smolensk", km: 70 }] },
      sub: [
        [.02, { en: "German armour races east and enters Smolensk on 16 July.",
                tr: "Alman tankları doğuya koşar ve 16 Temmuz’da Smolensk’e girer." }],
        [.34, { en: "Encircled Soviet armies fight on; the battle lasts for weeks.",
                tr: "Kuşatılan Sovyet orduları direnir; muharebe haftalarca sürer." }],
        [.66, { en: "Hundreds of thousands are captured, but the German advance slows.",
                tr: "Yüz binlerce asker esir düşer, ama Alman ilerleyişi yavaşlar." }]
      ] },

    { s: "conf", d: 8, trans: "wipe",
      p: { n: 4, sign: true, flags: ["uk", "su"], mood: "formal", room: "palace" },
      cap: { en: "MOSCOW · 12 JULY 1941", tr: "MOSKOVA · 12 TEMMUZ 1941" },
      sub: [
        [.03, { en: "On 12 July, Britain and the Soviet Union sign a pact of mutual aid.",
                tr: "12 Temmuz’da İngiltere ve SSCB karşılıklı yardım anlaşması imzalar." }],
        [.50, { en: "Neither will make a separate peace with Germany.",
                tr: "İki taraf da Almanya ile ayrı barış yapmayacaktır." }]
      ] },

    { s: "ruins", d: 10, trans: "dissolve",
      p: { skyMode: "dusk", smoke: true },
      cap: { en: "BREST FORTRESS · 20 JULY 1941", tr: "BREST KALESİ · 20 TEMMUZ 1941" },
      sub: [
        [.03, { en: "An unknown defender scratches words into a wall.",
                tr: "Kimliği bilinmeyen bir savunucu duvara şu sözleri kazır." }],
        [.36, { en: "INSCRIPTION, BREST FORTRESS: “I am dying, but I do not surrender. Farewell, Motherland.” (20 July 1941)",
                tr: "YAZIT, BREST KALESİ: “Ölüyorum ama teslim olmuyorum. Elveda, Anayurt.” (20 Temmuz 1941)" }]
      ] },

    { s: "memorial", d: 11, trans: "dissolve",
      p: { candles: 6, stone: true, star: true,
           inscription: { en: "SUMMER 1941", tr: "1941 YAZI" } },
      sub: [
        [.02, { en: "Behind the front, SS Einsatzgruppen and police shoot Jews.",
                tr: "Cephe gerisinde Einsatzgruppen ve polis, Yahudileri kurşuna dizer." }],
        [.36, { en: "At first mostly men; soon whole communities.",
                tr: "Önce çoğunlukla erkekleri; kısa sürede bütün toplulukları." }],
        [.68, { en: "On 31 July, Göring orders Heydrich to plan a ‘final solution’.",
                tr: "31 Temmuz’da Göring, Heydrich’ten ‘nihai çözüm’ planı ister." }]
      ] },

    { s: "naval", d: 9, trans: "wipe",
      p: { ships: 5, types: ["warship", "cargo", "cargo", "cargo", "warship"], convoy: true, skyMode: "dawn" },
      cap: { en: "SAIGON · LATE JULY 1941", tr: "SAYGON · TEMMUZ 1941 SONU" },
      sub: [
        [.03, { en: "At the end of July, Japanese troops move into southern Indochina.",
                tr: "Temmuz sonunda Japon birlikleri Güney Çinhindi’ne girer." }],
        [.50, { en: "Roosevelt freezes Japan’s assets; soon America cuts off its oil.",
                tr: "Roosevelt Japon varlıklarını dondurur; ardından ABD petrol satışını keser." }]
      ] }
  ] };

  /* ---- AUGUST 1941 · Placentia Bay, Dervish, Uman, Iran, Kamianets ---- */
  F["1941-08"] = { shots: [
    { s: "title", d: 4, p: { t: { en: "AUGUST 1941", tr: "AĞUSTOS 1941" },
                             subT: { en: "A Charter at Sea", tr: "Denizde Bir Bildiri" } } },

    { s: "deck", d: 12, trans: "dissolve",
      p: { kind: "battleship", crowd: true, guns: true, crew: "mixed" },
      cap: { en: "PLACENTIA BAY · NEWFOUNDLAND · 10 AUGUST 1941", tr: "PLACENTIA KÖRFEZİ · NEWFOUNDLAND · 10 AĞUSTOS 1941" },
      sub: [
        [.02, { en: "Churchill and Roosevelt meet off Newfoundland, 9–12 August.",
                tr: "Churchill ve Roosevelt, 9–12 Ağustos’ta denizde buluşur." }],
        [.30, { en: "Their sailors sing hymns together on Sunday.",
                tr: "Pazar günü denizciler birlikte ilahi söyler." }],
        [.56, { en: "THE ATLANTIC CHARTER, 14 AUGUST: “…the right of all peoples to choose the form of government under which they will live…”",
                tr: "ATLANTİK BİLDİRİSİ, 14 AĞUSTOS: “…bütün halkların, altında yaşayacakları yönetim biçimini seçme hakkı…”" }]
      ] },

    { s: "naval", d: 9, trans: "wipe",
      p: { ships: 6, types: ["cargo", "cargo", "warship", "cargo", "cargo", "warship"], convoy: true, skyMode: "dusk" },
      cap: { en: "ICELAND · 21 AUGUST 1941", tr: "İZLANDA · 21 AĞUSTOS 1941" },
      sub: [
        [.03, { en: "On 21 August, the first Arctic convoy, ‘Dervish’, sails for Arkhangelsk.",
                tr: "21 Ağustos’ta ilk Arktik konvoyu ‘Dervish’ Arhangelsk’e yola çıkar." }],
        [.50, { en: "British aid to the Soviet Union has begun.",
                tr: "İngiltere’nin Sovyetlere yardımı başlamıştır." }]
      ] },

    { s: "map", d: 12, trans: "wipe",
      p: { region: "east",
           title: { en: "THE EASTERN FRONT · AUGUST 1941", tr: "DOĞU CEPHESİ · AĞUSTOS 1941" },
           ink: "axis_1941_06",
           labels: ["kyiv", "uman", "smolensk", "moscow", "odesa"],
           arrows: [
             { from: [28.7, 49.9], to: "uman" },
             { from: [32.9, 53.9], to: [33.4, 50.9], via: [[33.0, 52.6]] }
           ],
           stains: [{ at: "uman", km: 60 }] },
      sub: [
        [.02, { en: "Early in August, two Soviet armies are trapped at Uman.",
                tr: "Ağustos başında iki Sovyet ordusu Uman’da kuşatılır." }],
        [.34, { en: "Then Hitler turns Guderian’s tanks south, away from Moscow.",
                tr: "Ardından Hitler, Guderian’ın tanklarını Moskova’dan güneye çevirir." }],
        [.66, { en: "They drive into the rear of the armies defending Kyiv.",
                tr: "Tanklar Kiev’i savunan orduların gerisine dalar." }]
      ] },

    { s: "train", d: 10, trans: "cut",
      p: { kind: "freight", dir: 1 },
      cap: { en: "IRAN · 25 AUGUST 1941", tr: "İRAN · 25 AĞUSTOS 1941" },
      sub: [
        [.03, { en: "On 25 August, British and Soviet troops invade Iran.",
                tr: "25 Ağustos’ta İngiliz ve Sovyet birlikleri İran’a girer." }],
        [.50, { en: "Within days it yields. Its railway will carry aid to the Soviet Union.",
                tr: "İran günler içinde boyun eğer; demiryolu Sovyetlere yardım taşıyacaktır." }]
      ] },

    { s: "memorial", d: 11, trans: "dissolve",
      p: { candles: 7, stone: true, star: true,
           inscription: { en: "KAMIANETS-PODILSKYI · 1941", tr: "KAMYANETS-PODİLSKİ · 1941" } },
      cap: { en: "KAMIANETS-PODILSKYI · 26–28 AUGUST 1941", tr: "KAMYANETS-PODİLSKİ · 26–28 AĞUSTOS 1941" },
      sub: [
        [.03, { en: "SS and police units murder some 23,600 Jews in three days.",
                tr: "SS ve polis birlikleri üç günde 23.600 kadar Yahudiyi öldürür." }],
        [.40, { en: "More than half had been expelled from Hungary.",
                tr: "Yarıdan fazlası Macaristan’dan sürülmüştü." }],
        [.70, { en: "It is the largest massacre of Jews so far.",
                tr: "Bu, o güne dek Yahudilere yönelik en büyük katliamdır." }]
      ] }
  ] };

  /* ---- SEPTEMBER 1941 · Leningrad cut off, the Kyiv pocket, Babi Yar --- */
  F["1941-09"] = { shots: [
    { s: "title", d: 4, p: { t: { en: "SEPTEMBER 1941", tr: "EYLÜL 1941" },
                             subT: { en: "The Ring Closes", tr: "Çember Kapanıyor" } } },

    { s: "city", d: 12, trans: "dissolve",
      p: { skyMode: "dusk", burn: 2, planes: 4, bombs: true, searchlights: 1 },
      cap: { en: "LENINGRAD · 8 SEPTEMBER 1941", tr: "LENİNGRAD · 8 EYLÜL 1941" },
      sub: [
        [.02, { en: "On 8 September, the Germans take Shlisselburg on Lake Ladoga.",
                tr: "8 Eylül’de Almanlar Ladoga Gölü kıyısındaki Şlisselburg’u alır." }],
        [.36, { en: "Leningrad is cut off by land. That evening, its food stores burn.",
                tr: "Leningrad’ın kara bağlantısı kesilir. O akşam gıda depoları yanar." }],
        [.68, { en: "The siege will last 872 days.",
                tr: "Kuşatma 872 gün sürecektir." }]
      ] },

    { s: "map", d: 12, trans: "wipe",
      p: { region: "east",
           title: { en: "THE KYIV POCKET · SEPTEMBER 1941", tr: "KİEV KUŞATMA ÇEMBERİ · EYLÜL 1941" },
           ink: "axis_1941_06",
           labels: ["kyiv", "kharkiv", "moscow", "leningrad"],
           arrows: [
             { from: [33.0, 52.6], to: [33.3, 50.5] },
             { from: [33.4, 49.07], to: [33.3, 50.25] }
           ],
           stains: [{ at: [32.2, 50.3], km: 150 }] },
      sub: [
        [.02, { en: "In mid-September, German pincers meet far east of Kyiv.",
                tr: "Eylül ortasında Alman kıskaçları Kiev’in çok doğusunda birleşir." }],
        [.34, { en: "Stalin has refused to let his armies retreat; they are trapped.",
                tr: "Stalin geri çekilmeye izin vermemiştir; ordular kapana kısılır." }],
        [.66, { en: "Kyiv falls on 19 September. Germany claims 665,000 prisoners.",
                tr: "Kiev 19 Eylül’de düşer. Almanlar 665.000 esir aldıklarını açıklar." }]
      ] },

    { s: "march", d: 9, trans: "cut",
      p: { n: 16, mood: "prisoners", dir: -1, rain: true },
      sub: [
        [.03, { en: "Columns of prisoners march west, into camps without shelter or food.",
                tr: "Esir kolları batıya, barınağı ve yiyeceği olmayan kamplara yürür." }],
        [.50, { en: "Of 5.7 million Soviet prisoners, some 3 million will die in German hands.",
                tr: "5,7 milyon Sovyet esirinden üç milyon kadarı Alman elinde ölecektir." }]
      ] },

    { s: "conf", d: 9, trans: "wipe",
      p: { n: 6, sign: true, flags: ["uk", "us", "su"], mood: "formal", room: "palace" },
      cap: { en: "MOSCOW · 29 SEPTEMBER 1941", tr: "MOSKOVA · 29 EYLÜL 1941" },
      sub: [
        [.03, { en: "On 29 September, Beaverbrook and Harriman open talks in Moscow.",
                tr: "29 Eylül’de Beaverbrook ve Harriman Moskova’da görüşmelere başlar." }],
        [.50, { en: "Britain and America promise tanks, aircraft and raw materials.",
                tr: "İngiltere ve Amerika tank, uçak ve hammadde sözü verir." }]
      ] },

    { s: "memorial", d: 12, trans: "dissolve",
      p: { candles: 9, stone: true, star: true,
           inscription: { en: "BABYN YAR · 29–30 SEPTEMBER 1941", tr: "BABİ YAR · 29–30 EYLÜL 1941" } },
      cap: { en: "KYIV · 29–30 SEPTEMBER 1941", tr: "KİEV · 29–30 EYLÜL 1941" },
      sub: [
        [.03, { en: "The Jews of Kyiv are ordered to assemble on 29 September.",
                tr: "Kiev Yahudilerine 29 Eylül’de toplanmaları emredilir." }],
        [.36, { en: "At the Babyn Yar ravine, SS and police murder 33,771 in two days.",
                tr: "Babi Yar vadisinde SS ve polis iki günde 33.771 kişiyi öldürür." }],
        [.68, { en: "Men, women and children. Killings there go on until 1943.",
                tr: "Kadın, erkek, çocuk. Vadide cinayetler 1943’e dek sürecektir." }]
      ] }
  ] };

  /* ---- OCTOBER 1941 · Typhoon, the mud, Zhukov, the Moscow panic ------- */
  F["1941-10"] = { shots: [
    { s: "title", d: 4, p: { t: { en: "OCTOBER 1941", tr: "EKİM 1941" },
                             subT: { en: "Typhoon and Mud", tr: "Tayfun ve Çamur" } } },

    { s: "map", d: 12, trans: "dissolve",
      p: { region: "east",
           title: { en: "TYPHOON · OCTOBER 1941", tr: "TAYFUN · EKİM 1941" },
           labels: ["moscow", "vyazma", "tula", "orel", "kalinin",
                    { at: [34.37, 53.25], t: { en: "Bryansk", tr: "Bryansk" } }],
           arrows: [
             { from: [32.4, 55.3], to: "vyazma", via: [[33.6, 55.4]] },
             { from: [32.9, 53.95], to: "vyazma", via: [[34.0, 54.6]] },
             { from: [33.9, 51.9], to: "orel", via: [[35.0, 52.5]] },
             { from: "orel", to: "tula" },
             { from: "vyazma", to: [36.0, 55.5] }
           ],
           stains: [{ at: "vyazma", km: 60 }, { at: [34.37, 53.25], km: 55 }] },
      sub: [
        [.02, { en: "On 2 October, Army Group Centre launches Operation Typhoon.",
                tr: "2 Ekim’de Merkez Ordular Grubu Tayfun Harekâtı’nı başlatır." }],
        [.34, { en: "By 7 October, Soviet armies are encircled at Vyazma and Bryansk.",
                tr: "7 Ekim’de Sovyet orduları Vyazma ve Bryansk’ta kuşatılmıştır." }],
        [.66, { en: "Hundreds of thousands are captured. The road to Moscow lies open.",
                tr: "Yüz binlercesi esir düşer. Moskova yolu açık kalmıştır." }]
      ] },

    { s: "tanks", d: 10, trans: "cut",
      p: { n: 3, kind: "panzer", mud: true, infantry: true, dir: 1 },
      sub: [
        [.03, { en: "Then the autumn rains come. The Russians call the season rasputitsa.",
                tr: "Ardından sonbahar yağmurları gelir; Ruslar bu mevsime rasputitsa der." }],
        [.50, { en: "Roads become rivers of mud; trucks and guns sink to their axles, horses to their bellies.",
                tr: "Yollar çamur deresine döner; kamyonlar ve toplar dingillerine, atlar karınlarına kadar batar." }]
      ] },

    { s: "barricade", d: 9, trans: "wipe",
      p: { n: 8 },
      cap: { en: "MOSCOW · OCTOBER 1941", tr: "MOSKOVA · EKİM 1941" },
      sub: [
        [.03, { en: "Georgy Zhukov takes command of the front before Moscow on 10 October.",
                tr: "10 Ekim’de Georgi Jukov, Moskova önlerindeki cephenin komutasını alır." }],
        [.50, { en: "Muscovites, most of them women, dig anti-tank ditches round the city.",
                tr: "Çoğu kadın olan Moskovalılar kentin çevresine tanksavar hendekleri kazar." }]
      ] },

    { s: "city", d: 12, trans: "cut",
      p: { skyMode: "dusk", landmark: "kremlin", crowd: 2, searchlights: 1 },
      cap: { en: "MOSCOW · 16 OCTOBER 1941", tr: "MOSKOVA · 16 EKİM 1941" },
      sub: [
        [.02, { en: "On 15 October, the government is ordered east to Kuibyshev.",
                tr: "15 Ekim’de hükümetin doğuya, Kuybışev’e taşınması emredilir." }],
        [.34, { en: "Next day panic grips Moscow; crowds jam the roads and stations.",
                tr: "Ertesi gün Moskova’yı panik sarar; yollar ve istasyonlar dolar taşar." }],
        [.66, { en: "Stalin stays. On 19 October, a state of siege is declared.",
                tr: "Stalin kalır. 19 Ekim’de kentte kuşatma hâli ilan edilir." }]
      ] },

    { s: "train", d: 10, trans: "dissolve",
      p: { grim: true, night: true, kind: "passenger", dir: 1 },
      cap: { en: "VIENNA · 15 OCTOBER 1941", tr: "VİYANA · 15 EKİM 1941" },
      sub: [
        [.03, { en: "On 15 October, a train from Vienna to Łódź opens the mass deportation of the Reich’s Jews.",
                tr: "15 Ekim’de Reich Yahudilerinin toplu sürgünü, Viyana’dan Łódź’a giden bir trenle başlar." }],
        [.50, { en: "Prague, Luxembourg, Berlin and other cities follow within days.",
                tr: "Prag, Lüksemburg, Berlin ve başka kentler günler içinde onu izler." }]
      ] }
  ] };

  /* ---- NOVEMBER 1941 · Red Square, Lend-Lease, Crusader, Ladoga, Rostov -- */
  F["1941-11"] = { shots: [
    { s: "title", d: 4, p: { t: { en: "NOVEMBER 1941", tr: "KASIM 1941" },
                             subT: { en: "From Parade to Front", tr: "Geçit Töreninden Cepheye" } } },

    { s: "city", d: 11, trans: "dissolve",
      p: { skyMode: "dawn", landmark: "kremlin", snow: true, crowd: 2, flags: ["su"] },
      cap: { en: "RED SQUARE · MOSCOW · 7 NOVEMBER 1941", tr: "KIZIL MEYDAN · MOSKOVA · 7 KASIM 1941" },
      sub: [
        [.02, { en: "On 7 November, in falling snow, troops parade through Red Square.",
                tr: "7 Kasım’da, yağan karın altında birlikler Kızıl Meydan’dan geçer." }],
        [.36, { en: "Stalin invokes heroes of the past, from Nevsky to Kutuzov.",
                tr: "Stalin, Nevski’den Kutuzov’a geçmişin kahramanlarını anar." }],
        [.68, { en: "From the square, many units march straight to the front.",
                tr: "Pek çok birlik meydandan doğruca cepheye yürür." }]
      ] },

    { s: "conf", d: 9, trans: "wipe",
      p: { n: 6, standing: true, flags: ["uk", "us"], mood: "formal", room: "palace" },
      cap: { en: "LONDON · 10 NOVEMBER 1941", tr: "LONDRA · 10 KASIM 1941" },
      sub: [
        [.03, { en: "Churchill thanks America for Lend-Lease.",
                tr: "Churchill, Lend-Lease için Amerika’ya teşekkür eder." }],
        [.40, { en: "CHURCHILL: “…the most unsordid act in the whole of recorded history.”",
                tr: "CHURCHILL: “…bütün yazılı tarihin en çıkarsız eylemi.”" }]
      ] },

    { s: "desert", d: 9, trans: "cut",
      p: { tanks: 5, trucks: 2, dust: true, guns: 2 },
      cap: { en: "LIBYA · 18 NOVEMBER 1941", tr: "LİBYA · 18 KASIM 1941" },
      sub: [
        [.03, { en: "On 18 November, the British Eighth Army attacks to relieve Tobruk.",
                tr: "18 Kasım’da İngiliz 8. Ordusu, Tobruk’u kurtarmak için saldırır." }],
        [.50, { en: "Weeks of confused tank battles follow around Sidi Rezegh.",
                tr: "Sidi Rezegh çevresinde haftalarca karmaşık tank muharebeleri sürer." }]
      ] },

    { s: "march", d: 11, trans: "dissolve", look: "snow",
      p: { n: 10, mood: "weary", snow: true, dir: 1 },
      cap: { en: "LAKE LADOGA · 22 NOVEMBER 1941", tr: "LADOGA GÖLÜ · 22 KASIM 1941" },
      sub: [
        [.02, { en: "From 20 November, many Leningraders get 125 grams of bread a day.",
                tr: "20 Kasım’dan itibaren birçok Leningradlıya günde 125 gram ekmek düşer." }],
        [.36, { en: "On 22 November, the first trucks cross the frozen Lake Ladoga.",
                tr: "22 Kasım’da ilk kamyonlar donmuş Ladoga Gölü’nü geçer." }],
        [.68, { en: "Leningraders call it the ‘Road of Life’.",
                tr: "Leningradlılar ona ‘Hayat Yolu’ der." }]
      ] },

    { s: "map", d: 11, trans: "wipe",
      p: { region: "east",
           title: { en: "MOSCOW AND ROSTOV · NOVEMBER 1941", tr: "MOSKOVA VE ROSTOV · KASIM 1941" },
           ink: "axis_1941_12",
           labels: ["moscow", "rostov", "kalinin", "tula"],
           arrows: [
             { from: "kalinin", to: [37.3, 56.2] },
             { from: [36.6, 53.6], to: [38.0, 54.3] },
             { from: [40.3, 48.1], to: "rostov", side: "soviet" },
             { from: [40.6, 47.0], to: "rostov", side: "soviet" }
           ] },
      sub: [
        [.02, { en: "On frozen ground, the Germans renew their drive on Moscow.",
                tr: "Donmuş toprakta Almanlar Moskova’ya yeniden yüklenir." }],
        [.34, { en: "By month’s end, they are about 30 kilometres from the Kremlin.",
                tr: "Ay sonunda Kremlin’e 30 kilometre kadar yaklaşmışlardır." }],
        [.66, { en: "In the south, the Red Army retakes Rostov on 29 November.",
                tr: "Güneyde Kızıl Ordu 29 Kasım’da Rostov’u geri alır." }]
      ] },

    { s: "naval", d: 9, trans: "dissolve",
      p: { ships: 6, types: ["carrier", "carrier", "warship", "carrier", "warship", "carrier"], skyMode: "dawn" },
      cap: { en: "HITOKAPPU BAY · KURIL ISLANDS · 26 NOVEMBER 1941", tr: "HITOKAPPU KÖRFEZİ · KURİL ADALARI · 26 KASIM 1941" },
      sub: [
        [.03, { en: "On 26 November, six Japanese carriers slip out to sea under radio silence.",
                tr: "26 Kasım’da altı Japon uçak gemisi telsiz sessizliği içinde denize açılır." }],
        [.50, { en: "The same day, Washington demands that Japan leave China.",
                tr: "Aynı gün Washington, Japonya’nın Çin’den çekilmesini ister." }]
      ] }
  ] };

  /* ---- DECEMBER 1941 · Moscow strikes back, Pearl Harbor, infamy, Chełmno */
  F["1941-12"] = { shots: [
    { s: "title", d: 4, p: { t: { en: "DECEMBER 1941", tr: "ARALIK 1941" },
                             subT: { en: "Frost and Fire", tr: "Ayaz ve Ateş" } } },

    { s: "winter", d: 10, trans: "dissolve",
      p: { n: 12, rifles: true, ski: true, forest: true, blizzard: true, dir: 1, tanks: 2 },
      cap: { en: "BEFORE MOSCOW · 5–6 DECEMBER 1941", tr: "MOSKOVA ÖNLERİ · 5–6 ARALIK 1941" },
      sub: [
        [.02, { en: "On 5–6 December, in deep frost, the Red Army strikes back.",
                tr: "5–6 Aralık’ta, sert ayazda Kızıl Ordu karşı taarruza geçer." }],
        [.36, { en: "Fresh divisions, many from the Far East, lead the way.",
                tr: "Çoğu Uzak Doğu’dan gelen taze tümenler başı çeker." }],
        [.68, { en: "The Germans, without winter clothing, are thrown back.",
                tr: "Kışlık giysisi olmayan Almanlar geri atılır." }]
      ] },

    { s: "deck", d: 8, trans: "wipe", look: "dawn",
      p: { kind: "battleship", crowd: true, guns: true },
      cap: { en: "PEARL HARBOR · HAWAII · 7 DECEMBER 1941", tr: "PEARL HARBOR · HAWAII · 7 ARALIK 1941" },
      sub: [
        [.03, { en: "Sunday morning. Sailors muster on deck to raise the flag at 8 a.m.",
                tr: "Pazar sabahı. Denizciler saat 08.00’de bayrak törenine dizilir." }],
        [.50, { en: "Just before 8 a.m., the first Japanese planes appear over the harbour.",
                tr: "Saat 08.00’e doğru ilk Japon uçakları limanın üzerinde belirir." }]
      ] },

    { s: "naval", d: 10, trans: "cut",
      p: { ships: 6, types: ["warship", "warship", "warship", "warship", "warship", "warship"], skyMode: "day",
           planes: 6, flash: true, burnIdx: 1, sink: true, sinkIdx: 2 },
      sub: [
        [.03, { en: "In two hours, 2,403 Americans are killed.",
                tr: "İki saatte 2.403 Amerikalı hayatını kaybeder." }],
        [.33, { en: "On the Arizona alone, 1,177 men die.",
                tr: "Yalnızca Arizona’da 1.177 kişi ölür." }],
        [.60, { en: "Mess attendant Doris Miller mans a machine gun he was never trained to use.",
                tr: "Kamarot Doris Miller, eğitimini hiç almadığı bir makineli tüfeğin başına geçer." }]
      ] },

    { s: "conf", d: 11, trans: "wipe",
      p: { n: 8, standing: true, flags: ["us"], mood: "tense", room: "palace" },
      cap: { en: "CONGRESS · WASHINGTON · 8 DECEMBER 1941", tr: "KONGRE · WASHINGTON · 8 ARALIK 1941" },
      sub: [
        [.02, { en: "ROOSEVELT: “Yesterday, December 7th, 1941—a date which will live in infamy—…”",
                tr: "ROOSEVELT: “Dün, 7 Aralık 1941—utançla anılacak bir tarih—…”" }],
        [.38, { en: "ROOSEVELT: “…the United States of America was suddenly and deliberately attacked…”",
                tr: "ROOSEVELT: “…Amerika Birleşik Devletleri ani ve kasıtlı bir saldırıya uğradı…”" }],
        [.74, { en: "Congress declares war the same day.",
                tr: "Kongre aynı gün savaş ilan eder." }]
      ] },

    { s: "map", d: 12, trans: "wipe",
      p: { region: "pacific",
           title: { en: "JAPAN STRIKES · DECEMBER 1941", tr: "JAPONYA SALDIRIYOR · ARALIK 1941" },
           ink: "japan_1941_12",
           labels: ["pearl_harbor", "kota_bharu", "hong_kong", "manila", "guam", "wake", "singapore"],
           arrows: [
             { from: [150.0, 38.5], to: "pearl_harbor", via: [[178.0, 36.0]] },
             { from: [109.0, 18.0], to: "kota_bharu" },
             { from: [114.0, 23.6], to: "hong_kong" },
             { from: [121.5, 22.5], to: "manila" },
             { from: [147.6, 18.6], to: "guam" },
             { from: [167.7, 9.0], to: "wake" }
           ],
           seas: true },
      sub: [
        [.02, { en: "An hour before Pearl Harbor, Japan lands troops at Kota Bharu, Malaya.",
                tr: "Pearl Harbor’dan bir saat önce Japonlar Malaya’da Kota Bharu’ya çıkar." }],
        [.34, { en: "Hong Kong is attacked too; it surrenders on Christmas Day.",
                tr: "Hong Kong da saldırıya uğrar; Noel günü teslim olur." }],
        [.66, { en: "On 11 December, Germany and Italy declare war on the United States.",
                tr: "11 Aralık’ta Almanya ve İtalya, ABD’ye savaş ilan eder." }]
      ] },

    { s: "memorial", d: 10, trans: "dissolve",
      p: { candles: 8, stone: true, star: true,
           inscription: { en: "CHEŁMNO · FROM 8 DECEMBER 1941", tr: "CHEŁMNO · 8 ARALIK 1941’DEN İTİBAREN" } },
      sub: [
        [.02, { en: "On 8 December, at Chełmno in Poland, the SS begin murdering Jews.",
                tr: "8 Aralık’ta Polonya’daki Chełmno’da SS, Yahudileri öldürmeye başlar." }],
        [.40, { en: "It is the first camp set up only for killing.",
                tr: "Burası yalnızca öldürmek için kurulan ilk kamptır." }],
        [.70, { en: "At least 150,000 people will be murdered there.",
                tr: "Orada en az 150.000 kişi öldürülecektir." }]
      ] }
  ] };
})(window.WW2FILMS);
