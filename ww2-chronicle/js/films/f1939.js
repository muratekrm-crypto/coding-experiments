/* =====================================================================
   films/f1939.js · THE SECOND WORLD WAR, MONTH BY MONTH · film scripts
   September–December 1939: Poland, the partition, the Ankara treaty, the Winter War, the River Plate, Erzincan.
   Format: SPEC §9.3 (shots, sub, cap, look, trans); speaker labels §9.4;
   scenes, flags and landmarks §9.5; map params §9.6 with gazetteer §8.3.
   Quotations follow SPEC Appendix A or are documented (see the film notes);
   everything else is narration. The engine appends its own end card.
   ===================================================================== */
window.WW2FILMS = window.WW2FILMS || {};
(function (F) {
  'use strict';

  /* ---- SEPTEMBER 1939 · Poland ---------------------------------------- */
  F["1939-09"] = { shots: [
    { s: "title", d: 4, p: { t: { en: "SEPTEMBER 1939", tr: "EYLÜL 1939" },
                             subT: { en: "The Longest September", tr: "En Uzun Eylül" } } },

    { s: "naval", d: 11, trans: "dissolve",
      p: { ships: 1, types: ["warship"], skyMode: "dawn", flash: true },
      cap: { en: "WESTERPLATTE · DANZIG · 1 SEPTEMBER 1939", tr: "WESTERPLATTE · DANZİG · 1 EYLÜL 1939" },
      sub: [
        [.03, { en: "At 4.45 a.m. on 1 September, the battleship Schleswig-Holstein fires on Westerplatte.",
                tr: "1 Eylül’de saat 04.45’te zırhlı Schleswig-Holstein, Westerplatte’ye ateş açar." }],
        [.50, { en: "Germany invades Poland. At the Danzig depot, about 200 Polish soldiers hold out for seven days.",
                tr: "Almanya Polonya’ya saldırır. Danzig’deki depoda 200 kadar Polonyalı asker yedi gün direnir." }]
      ] },

    { s: "radio", d: 12, trans: "wipe",
      p: { mic: true, family: true },
      cap: { en: "LONDON · 3 SEPTEMBER 1939 · 11.15 A.M.", tr: "LONDRA · 3 EYLÜL 1939 · 11.15" },
      sub: [
        [.02, { en: "The ultimatum has expired. Chamberlain speaks to the nation.",
                tr: "Ültimatomun süresi dolmuştur. Chamberlain ulusa seslenir." }],
        [.31, { en: "CHAMBERLAIN, by radio: “…I have to tell you now that no such undertaking has been received…”",
                tr: "CHAMBERLAIN, radyoda: “…şimdi size bildirmeliyim ki böyle bir taahhüt alınmamıştır…”" }],
        [.64, { en: "CHAMBERLAIN: “…and that consequently this country is at war with Germany.”",
                tr: "CHAMBERLAIN: “…ve dolayısıyla bu ülke Almanya ile savaş hâlindedir.”" }]
      ] },

    { s: "map", d: 12, trans: "wipe",
      p: { region: "east",
           title: { en: "POLAND · SEPTEMBER 1939", tr: "POLONYA · EYLÜL 1939" },
           ink: "axis_1939_08", inkTo: "axis_1939_10",
           labels: ["warsaw", "danzig", "krakow", "lviv", "brest_litovsk", "vilnius"],
           arrows: [
             { from: [20.6, 53.9], to: "warsaw" },
             { from: [16.3, 53.5], to: [18.7, 53.45] },
             { from: [18.2, 50.9], to: "warsaw", via: [[19.7, 51.4]] },
             { from: [19.9, 49.3], to: "krakow" },
             { from: "krakow", to: "lviv", via: [[21.9, 50.0]] },
             { from: [27.3, 54.3], to: "vilnius", side: "soviet" },
             { from: [26.9, 52.7], to: "brest_litovsk", side: "soviet" },
             { from: [26.3, 49.7], to: "lviv", side: "soviet" }
           ],
           stains: [{ at: [19.8, 52.2], km: 35 }, { at: "warsaw", km: 22 }],
           rivers: ["vistula", "bug"],
           countries: ["poland", "germany"] },
      sub: [
        [.02, { en: "German armies strike from three sides. In the west, the Allies barely move.",
                tr: "Alman orduları üç yönden saldırır. Batıda Müttefikler neredeyse kıpırdamaz." }],
        [.35, { en: "On the Bzura river, Poland’s largest counter-attack is surrounded.",
                tr: "Bzura Irmağı’nda en büyük karşı taarruzu yapan Polonya orduları kuşatılır." }],
        [.67, { en: "On 17 September, the Red Army invades from the east.",
                tr: "17 Eylül’de Kızıl Ordu da doğudan saldırır." }]
      ] },

    { s: "city", d: 12, trans: "cut",
      p: { skyMode: "red", landmark: "warsaw", burn: 2, planes: 4, bombs: true, rubble: true },
      cap: { en: "WARSAW · 25 SEPTEMBER 1939", tr: "VARŞOVA · 25 EYLÜL 1939" },
      sub: [
        [.03, { en: "Mayor Stefan Starzyński rallies besieged Warsaw on the radio.",
                tr: "Belediye Başkanı Stefan Starzyński kuşatılan kente radyodan seslenir." }],
        [.37, { en: "On 25 September, hundreds of bombers pound the city all day.",
                tr: "25 Eylül’de yüzlerce bombardıman uçağı kenti gün boyu döver." }],
        [.70, { en: "Without water or food, Warsaw surrenders on 28 September.",
                tr: "Susuz ve aç kalan Varşova 28 Eylül’de teslim olur." }]
      ] },

    { s: "march", d: 9, trans: "dissolve",
      p: { n: 14, mood: "prisoners", dir: -1 },
      sub: [
        [.04, { en: "Some 66,000–70,000 Polish soldiers have died in the campaign.",
                tr: "Seferde 66.000–70.000 kadar Polonyalı asker hayatını kaybetmiştir." }],
        [.52, { en: "Hundreds of thousands march into German and Soviet captivity.",
                tr: "Yüz binlercesi Alman ve Sovyet esaretine doğru yürür." }]
      ] }
  ] };

  /* ---- OCTOBER 1939 · The partition, Scapa Flow, the Ankara treaty ---- */
  F["1939-10"] = { shots: [
    { s: "title", d: 4, p: { t: { en: "OCTOBER 1939", tr: "EKİM 1939" },
                             subT: { en: "The Divided Land", tr: "Bölünen Topraklar" } } },

    { s: "radio", d: 11, trans: "dissolve",
      p: { mic: true, family: true },
      cap: { en: "LONDON · 1 OCTOBER 1939", tr: "LONDRA · 1 EKİM 1939" },
      sub: [
        [.02, { en: "Churchill, now at the Admiralty, speaks on the BBC.",
                tr: "Bahriye Bakanı Churchill BBC’de konuşur." }],
        [.30, { en: "CHURCHILL, on Russia: “It is a riddle, wrapped in a mystery, inside an enigma…”",
                tr: "CHURCHILL, Rusya üzerine: “Bu, bir gizeme sarılmış, bir muammanın içindeki bir bilmecedir…”" }],
        [.66, { en: "CHURCHILL: “…but perhaps there is a key. That key is Russian national interest.”",
                tr: "CHURCHILL: “…ama belki bir anahtarı vardır. O anahtar, Rus ulusal çıkarıdır.”" }]
      ] },

    { s: "map", d: 12, trans: "wipe",
      p: { region: "east",
           title: { en: "THE PARTITION · OCTOBER 1939", tr: "BÖLÜŞÜM · EKİM 1939" },
           ink: "axis_1939_10",
           labels: ["warsaw", "krakow", "lviv", "brest_litovsk", "danzig",
                    { at: [22.45, 51.64], t: { en: "Kock", tr: "Kock" } },
                    { at: [20.6, 50.75], t: { en: "GENERAL GOVERNMENT", tr: "GENEL VALİLİK" } }],
           rivers: ["bug", "vistula"],
           countries: ["germany", "ussr"] },
      sub: [
        [.02, { en: "On 6 October, Poland’s last field army surrenders at Kock.",
                tr: "6 Ekim’de Polonya’nın son sahra ordusu Kock’ta teslim olur." }],
        [.35, { en: "Germany annexes the west; the rest becomes the ‘General Government’.",
                tr: "Almanya batıyı ilhak eder; geri kalanı ‘Genel Valilik’ olur." }],
        [.68, { en: "After staged votes on 22 October, the USSR annexes the east.",
                tr: "22 Ekim’deki göstermelik seçimlerin ardından SSCB doğuyu ilhak eder." }]
      ] },

    { s: "naval", d: 10, trans: "cut",
      p: { ships: 2, types: ["warship", "uboat"], skyMode: "night", flash: true, sink: true, sinkIdx: 0 },
      cap: { en: "SCAPA FLOW · 14 OCTOBER 1939", tr: "SCAPA FLOW · 14 EKİM 1939" },
      sub: [
        [.03, { en: "On 14 October, U-47 slips into Scapa Flow, the fleet’s anchorage.",
                tr: "14 Ekim’de U-47 denizaltısı, filonun demir yeri Scapa Flow’a sızar." }],
        [.50, { en: "Its torpedoes sink the battleship Royal Oak; 835 men and boys die.",
                tr: "Torpilleri zırhlı Royal Oak’u batırır; 835 denizci ölür, bazıları henüz çocuktur." }]
      ] },

    { s: "conf", d: 12, trans: "wipe",
      p: { n: 5, sign: true, flags: ["tr", "uk", "fr"], mood: "formal", room: "palace" },
      cap: { en: "ANKARA · 19 OCTOBER 1939", tr: "ANKARA · 19 EKİM 1939" },
      sub: [
        [.02, { en: "Saracoğlu’s talks in Moscow have failed.",
                tr: "Saracoğlu’nun Moskova görüşmeleri sonuçsuz kalmıştır." }],
        [.30, { en: "On 19 October, Türkiye signs a mutual aid treaty with Britain and France.",
                tr: "19 Ekim’de Türkiye, İngiltere ve Fransa ile yardımlaşma antlaşması imzalar." }],
        [.66, { en: "A protocol spares Türkiye any war with the Soviet Union.",
                tr: "Ek protokol, Türkiye’yi SSCB ile savaşa girmekten muaf tutar." }]
      ] },

    { s: "memorial", d: 12, trans: "dissolve",
      p: { candles: 7, stone: true,
           inscription: { en: "POLAND · AUTUMN 1939", tr: "POLONYA · 1939 SONBAHARI" } },
      sub: [
        [.03, { en: "SS and police units shoot Polish teachers, priests and officials.",
                tr: "SS ve polis birlikleri öğretmen, rahip ve memurları kurşuna dizer." }],
        [.38, { en: "Jews are robbed, beaten and driven from their homes.",
                tr: "Yahudiler soyulur, dövülür, evlerinden sürülür." }],
        [.69, { en: "In October, the first ghetto is set up at Piotrków Trybunalski.",
                tr: "Ekimde ilk getto Piotrków Trybunalski’de kurulur." }]
      ] }
  ] };

  /* ---- NOVEMBER 1939 · Elser's bomb, Prague, the Winter War ----------- */
  F["1939-11"] = { shots: [
    { s: "title", d: 4, p: { t: { en: "NOVEMBER 1939", tr: "KASIM 1939" },
                             subT: { en: "Winter Comes Early", tr: "Kış Erken Geldi" } } },

    { s: "noir", d: 12, trans: "dissolve",
      p: { desk: true, lamp: true, figure: true, smoke: true },
      cap: { en: "MUNICH · 8 NOVEMBER 1939", tr: "MÜNİH · 8 KASIM 1939" },
      sub: [
        [.02, { en: "Night after night, carpenter Georg Elser hides a bomb in a beer hall.",
                tr: "Marangoz Georg Elser geceler boyu bir birahane sütununa bomba yerleştirir." }],
        [.36, { en: "At 9.20 p.m. it explodes — 13 minutes after Hitler left. Eight die.",
                tr: "Saat 21.20’de patlar; Hitler 13 dakika önce ayrılmıştır. Sekiz kişi ölür." }],
        [.68, { en: "ELSER, under Gestapo questioning: “I wanted, through my deed, to prevent even greater bloodshed.”",
                tr: "ELSER, Gestapo sorgusunda: “Eylemimle daha da büyük bir kan dökülmesini önlemek istedim.”" }]
      ] },

    { s: "march", d: 10, trans: "cut",
      p: { n: 10, mood: "prisoners", city: true, dir: 1 },
      cap: { en: "PRAGUE · 17 NOVEMBER 1939", tr: "PRAG · 17 KASIM 1939" },
      sub: [
        [.03, { en: "In Prague on 17 November, the Germans shut the Czech universities.",
                tr: "17 Kasım’da Prag’da Almanlar Çek üniversitelerini kapatır." }],
        [.48, { en: "Nine student leaders are shot; some 1,200 students go to Sachsenhausen.",
                tr: "Dokuz öğrenci önderi kurşuna dizilir; 1.200 kadar öğrenci Sachsenhausen’e yollanır." }]
      ] },

    { s: "map", d: 12, trans: "wipe",
      p: { region: "north",
           title: { en: "THE WINTER WAR · 30 NOVEMBER 1939", tr: "KIŞ SAVAŞI · 30 KASIM 1939" },
           labels: ["helsinki", "viipuri", "leningrad", "suomussalmi", "petsamo", "lake_ladoga"],
           arrows: [
             { from: "leningrad", to: "viipuri", side: "soviet" },
             { from: [33.0, 62.3], to: [30.4, 62.1], side: "soviet" },
             { from: [31.0, 65.0], to: "suomussalmi", side: "soviet" },
             { from: [30.3, 67.0], to: [28.7, 66.85], side: "soviet" },
             { from: "murmansk", to: "petsamo", side: "soviet" }
           ],
           countries: ["finland", "ussr", "sweden"] },
      sub: [
        [.02, { en: "Finland refuses Stalin’s demands for land and bases.",
                tr: "Finlandiya, Stalin’in toprak ve üs taleplerini reddeder." }],
        [.34, { en: "On 26 November, Moscow fakes a border incident at Mainila.",
                tr: "26 Kasım’da Moskova, Mainila’da sahte bir sınır olayı tezgâhlar." }],
        [.67, { en: "On 30 November, the Red Army invades without a declaration of war.",
                tr: "30 Kasım’da Kızıl Ordu, savaş ilan etmeden Finlandiya’ya girer." }]
      ] },

    { s: "city", d: 10, trans: "cut",
      p: { skyMode: "day", burn: 1, planes: 5, bombs: true, crowd: 1 },
      cap: { en: "HELSINKI · 30 NOVEMBER 1939", tr: "HELSİNKİ · 30 KASIM 1939" },
      sub: [
        [.03, { en: "Soviet bombers strike Helsinki on the very first day.",
                tr: "Sovyet bombardıman uçakları daha ilk gün Helsinki’yi vurur." }],
        [.48, { en: "Molotov claims they drop food; Finns name their petrol bombs ‘Molotov cocktails’.",
                tr: "Molotov uçakların yiyecek attığını iddia eder; Finler benzin şişelerine ‘Molotof kokteyli’ der." }]
      ] },

    { s: "winter", d: 11, trans: "dissolve",
      p: { n: 8, rifles: true, ski: true, forest: true, dir: -1 },
      sub: [
        [.02, { en: "Over 400,000 Soviet troops attack a nation of 3.7 million.",
                tr: "400.000’i aşkın Sovyet askeri, 3,7 milyonluk bir ulusa saldırır." }],
        [.36, { en: "The Finns, on skis and in white, strike from the forests.",
                tr: "Beyazlar giymiş kayaklı Finler ormanlardan vurur." }],
        [.68, { en: "Marshal Carl Gustaf Mannerheim leads the defence.",
                tr: "Savunmayı Mareşal Carl Gustaf Mannerheim yönetir." }]
      ] }
  ] };

  /* ---- DECEMBER 1939 · The River Plate, Suomussalmi, Erzincan --------- */
  F["1939-12"] = { shots: [
    { s: "title", d: 4, p: { t: { en: "DECEMBER 1939", tr: "ARALIK 1939" },
                             subT: { en: "Sea, Snow and Stone", tr: "Deniz, Kar ve Taş" } } },

    { s: "naval", d: 12, trans: "dissolve",
      p: { ships: 4, types: ["warship", "warship", "warship", "warship"], skyMode: "dawn", flash: true, burnIdx: 1 },
      cap: { en: "OFF THE RIVER PLATE · 13 DECEMBER 1939", tr: "LA PLATA AÇIKLARI · 13 ARALIK 1939" },
      sub: [
        [.02, { en: "At dawn on 13 December, three British cruisers engage the Graf Spee.",
                tr: "13 Aralık şafağında üç İngiliz kruvazörü Graf Spee ile çarpışır." }],
        [.35, { en: "Exeter is battered; the damaged Graf Spee runs for Montevideo.",
                tr: "Exeter ağır yara alır; hasarlı Graf Spee, Montevideo’ya sığınır." }],
        [.68, { en: "Seventy-two British and 36 German sailors are killed.",
                tr: "72 İngiliz ve 36 Alman denizci hayatını kaybeder." }]
      ] },

    { s: "naval", d: 9, trans: "dissolve",
      p: { ships: 1, types: ["warship"], skyMode: "dusk", flash: true, sink: true, sinkIdx: 0, burnIdx: 0 },
      cap: { en: "MONTEVIDEO · 17 DECEMBER 1939", tr: "MONTEVIDEO · 17 ARALIK 1939" },
      sub: [
        [.03, { en: "His time in port up, Captain Langsdorff scuttles his ship on 17 December.",
                tr: "Süre dolunca Kaptan Langsdorff, 17 Aralık’ta gemisini kendi eliyle batırır." }],
        [.50, { en: "Three days later, in Buenos Aires, he takes his own life.",
                tr: "Üç gün sonra Buenos Aires’te canına kıyar." }]
      ] },

    { s: "winter", d: 11, trans: "cut",
      p: { n: 9, rifles: true, ski: true, forest: true, fires: 3, dir: 1 },
      cap: { en: "SUOMUSSALMI · FINLAND · DECEMBER 1939", tr: "SUOMUSSALMİ · FİNLANDİYA · ARALIK 1939" },
      sub: [
        [.02, { en: "At Suomussalmi, Finnish ski troops cut the Soviet columns apart.",
                tr: "Suomussalmi’de kayaklı Finler Sovyet kollarını parçalara böler." }],
        [.36, { en: "The trapped pockets are called ‘mottis’ — stacks of firewood.",
                tr: "Kuşatılan cepler ‘motti’ diye anılır — odun yığınları gibi." }],
        [.68, { en: "By the end of December, the Soviet 163rd Division is broken.",
                tr: "Aralık sonunda Sovyet 163. Tümeni dağılmıştır." }]
      ] },

    { s: "ruins", d: 12, trans: "dissolve", look: "snow",
      p: { skyMode: "night", smoke: true, snow: true, n: 5 },
      cap: { en: "ERZINCAN · 27 DECEMBER 1939", tr: "ERZİNCAN · 27 ARALIK 1939" },
      sub: [
        [.02, { en: "Shortly before 2 a.m. on 27 December, an earthquake strikes Erzincan.",
                tr: "27 Aralık’ta saat 02.00’ye doğru Erzincan’ı büyük bir deprem vurur." }],
        [.35, { en: "In the dark and the deep snow, nearly 33,000 people die.",
                tr: "Karanlıkta ve derin karda 33.000’e yakın kişi hayatını kaybeder." }],
        [.68, { en: "It opens a chain of great quakes along the North Anatolian Fault.",
                tr: "Kuzey Anadolu Fayı boyunca sürecek büyük depremler zincirinin ilkidir." }]
      ] },

    { s: "train", d: 9, trans: "dissolve", look: "snow",
      p: { kind: "freight", snow: true, dir: 1 },
      sub: [
        [.03, { en: "Soldiers, the Red Crescent and relief trains race through the frost.",
                tr: "Askerler, Kızılay ve yardım trenleri ayazda bölgeye koşar." }],
        [.50, { en: "More than 116,000 buildings have been destroyed.",
                tr: "116.000’den fazla bina yıkılmıştır." }]
      ] }
  ] };
})(window.WW2FILMS);
