/* WW2 CHRONICLE — month films, 1942 (AGENT-FILMS-B)
   Format per SPEC: a title card + 3–5 shots per month, 35–60 s in all.
   sub = [fractionOfShot, {en,tr}], computed by A(): after a short lead-in,
   each line is held on screen in proportion to its length (the longer of
   EN/TR), so every shot reads at a steady pace.
   Speech and quoted documents carry an ALL-CAPS speaker head followed by
   ": " — plain narration never contains ": " and so can never be split.
   Holocaust scenes use only the grim train or the candle-lit memorial. */
window.WW2FILMS = window.WW2FILMS || {};
(function (F) {
  "use strict";

  function T(en, tr) { return { en: en, tr: tr }; }
  function L(x, y, en, tr) { return { x: x, y: y, t: T(en, tr) }; }

  /* lines = [[en, tr], …] → [[fraction, {en,tr}], …] (ascending, < 1) */
  function A(lines) {
    var lead = 0.04, w = [], sum = 0, i, f = lead, out = [];
    for (i = 0; i < lines.length; i++) {
      w.push(Math.max(lines[i][0].length, lines[i][1].length) + 12);
      sum += w[i];
    }
    for (i = 0; i < lines.length; i++) {
      out.push([Math.round(f * 1000) / 1000, T(lines[i][0], lines[i][1])]);
      f += (1 - lead) * w[i] / sum;
    }
    return out;
  }
  function shot(s, d, p, lines) { return { s: s, d: d, p: p, sub: A(lines) }; }
  function title(en, tr, subEn, subTr) {
    return { s: "title", d: 3.4, p: { t: T(en, tr), subT: T(subEn, subTr) } };
  }

  /* ───────────────────────── JANUARY 1942 ───────────────────────── */
  F["1942-01"] = { shots: [
    title("JANUARY 1942", "OCAK 1942", "Two Tables", "İki Masa"),
    shot("conf", 11, { n: 4, sign: 1, flags: 1, mood: "formal" }, [
      ["1 January, Washington. Twenty-six nations sign the Declaration by United Nations.",
       "1 Ocak, Washington. Yirmi altı ülke Birleşmiş Milletler Beyannamesi'ni imzalıyor."],
      ["THE DECLARATION: “…complete victory over their enemies is essential to defend life, liberty, independence and religious freedom…”",
       "BEYANNAME: “…düşmanlarına karşı tam zafer; yaşamı, özgürlüğü, bağımsızlığı ve din özgürlüğünü savunmak için zorunludur…”"]
    ]),
    shot("noir", 12, { desk: 1, lamp: 1, blinds: 1, papers: 1 }, [
      ["20 January, a villa at Wannsee, Berlin. Fifteen senior officials meet for about ninety minutes.",
       "20 Ocak, Berlin'de, Wannsee'de bir villa. On beş üst düzey yönetici doksan dakika kadar toplanıyor."],
      ["The agenda is the “final solution of the Jewish question”. The minutes count eleven million people.",
       "Gündem, “Yahudi sorununun nihai çözümü”. Tutanak on bir milyon insanı sayıyor."]
    ]),
    shot("memorial", 9, { candles: 5, names: 1 }, [
      ["Even neutral countries are listed — among them 55,500 Jews in the European part of Türkiye.",
       "Tarafsız ülkeler bile listede — aralarında Türkiye'nin Avrupa topraklarındaki 55.500 Yahudi de var."],
      ["The killing has already begun. Here it becomes the business of the whole state.",
       "Öldürme çoktan başlamıştı. Burada bütün devletin işine dönüşüyor."]
    ]),
    shot("desert", 10, { tanks: 4, dust: 1 }, [
      ["21 January, Libya. Weeks after retreating, Rommel strikes back from El Agheila.",
       "21 Ocak, Libya. Geri çekilişinden haftalar sonra Rommel, El Agheila'dan karşı saldırıya geçiyor."],
      ["Benghazi falls again on the 29th; the British fall back to the Gazala line.",
       "Bingazi 29'unda yeniden düşüyor; İngilizler Gazala hattına çekiliyor."]
    ])
  ] };

  /* ───────────────────────── FEBRUARY 1942 ───────────────────────── */
  F["1942-02"] = { shots: [
    title("FEBRUARY 1942", "ŞUBAT 1942", "The Fortress and the Ship", "Kale ve Gemi"),
    shot("map", 12, {
        labels: [L(.34, .2, "MALAYA", "MALAYA"), L(.6, .8, "SINGAPORE", "SİNGAPUR"), L(.8, .3, "SOUTH CHINA SEA", "GÜNEY ÇİN DENİZİ")],
        arrows: [[.28, .1, .5, .66]], stain: { x: .58, y: .78, r: .1 }, compass: 1 }, [
      ["15 February. Singapore, Britain's fortress in the East, surrenders.",
       "15 Şubat. İngiltere'nin Doğu'daki kalesi Singapur teslim oluyor."],
      ["Some 80,000 British, Indian and Australian troops go into captivity.",
       "80.000 kadar İngiliz, Hintli ve Avustralyalı asker esir düşüyor."],
      ["CHURCHILL, in his memoirs: “…the worst disaster and largest capitulation in British history.”",
       "CHURCHILL, anılarında: “…İngiliz tarihinin en kötü felaketi ve en büyük teslimiyeti.”"]
    ]),
    shot("naval", 9, { ships: 3, types: ["warship", "warship", "warship"], skyMode: "day", planes: 3 }, [
      ["11–12 February. Scharnhorst, Gneisenau and Prinz Eugen dash up the English Channel in daylight.",
       "11–12 Şubat. Scharnhorst, Gneisenau ve Prinz Eugen güpegündüz Manş'tan geçip kaçıyor."],
      ["A humiliation for Britain — but the big ships have left the Atlantic for good.",
       "İngiltere için ağır bir utanç — ama büyük gemiler Atlantik'ten temelli çekiliyor."]
    ]),
    shot("march", 8, { n: 7, mood: "weary" }, [
      ["19 February. Executive Order 9066 sends some 120,000 people of Japanese ancestry, most of them US citizens, to camps.",
       "19 Şubat. 9066 sayılı kararname, çoğu ABD vatandaşı 120.000 kadar Japon kökenli insanı kamplara gönderiyor."]
    ]),
    shot("naval", 11, { ships: 1, types: ["small"], skyMode: "night", little: 1 }, [
      ["Istanbul. The Struma has lain at anchor for ten weeks with 781 Jewish refugees from Romania.",
       "İstanbul. Struma, Romanya'dan kaçan 781 Yahudi mülteciyle on haftadır demirli."],
      ["Britain will not admit them to Palestine; Türkiye will not let them land. On the 23rd the engineless ship is towed out to sea.",
       "İngiltere onları Filistin'e almıyor, Türkiye karaya çıkarmıyor. 23'ünde makinesi bozuk gemi açık denize çekiliyor."]
    ]),
    shot("memorial", 8, { candles: 7 }, [
      ["At dawn on the 24th a Soviet submarine torpedoes her. Of some 790 people aboard, one survives.",
       "24'ünün şafağında bir Sovyet denizaltısı gemiyi torpilliyor. Gemideki 790 kadar kişiden yalnızca biri kurtuluyor."],
      ["The dead of the Struma have no grave but the sea.",
       "Struma'nın ölülerinin denizden başka mezarı yok."]
    ])
  ] };

  /* ───────────────────────── MARCH 1942 ───────────────────────── */
  F["1942-03"] = { shots: [
    title("MARCH 1942", "MART 1942", "Fire and Silence", "Ateş ve Sessizlik"),
    shot("train", 11, { grim: 1 }, [
      ["17 March. At Bełżec, in occupied Poland, a death camp begins its work.",
       "17 Mart. İşgal altındaki Polonya'da, Bełżec'te bir ölüm kampı işlemeye başlıyor."],
      ["The first trains come from Lublin and Lwów. Almost everyone who arrives is murdered within hours.",
       "İlk trenler Lublin ve Lvov'dan geliyor. Gelenlerin neredeyse tamamı birkaç saat içinde öldürülüyor."]
    ]),
    shot("memorial", 9, { candles: 6, fence: 1 }, [
      ["By December about 435,000 Jews have been murdered at Bełżec. Of the very few who escaped, two lived to testify.",
       "Aralık ayına dek Bełżec'te yaklaşık 435.000 Yahudi öldürülüyor. Kaçabilen bir avuç insandan yalnızca ikisi yaşayıp tanıklık edecek."]
    ]),
    shot("naval", 12, { ships: 2, types: ["warship", "small"], skyMode: "night", flash: 1 }, [
      ["28 March, St-Nazaire. HMS Campbeltown, packed with explosives, rams the gate of the only Atlantic dock that could take the Tirpitz.",
       "28 Mart, Saint-Nazaire. Patlayıcı yüklü HMS Campbeltown, Atlantik'te Tirpitz'i alabilecek tek havuzun kapısına bindiriyor."],
      ["She blows up hours later; the dock is out of action for the rest of the war. Of some 600 raiders, 169 are killed.",
       "Gemi saatler sonra infilak ediyor; havuz savaş boyunca kullanılamıyor. 600 kadar akıncıdan 169'u ölüyor."]
    ]),
    shot("city", 10, { skyMode: "night", burn: 1, bombs: 1, planes: 3, searchlights: 1 }, [
      ["28–29 March. 234 RAF bombers set the medieval heart of Lübeck ablaze.",
       "28–29 Mart. 234 İngiliz bombardıman uçağı Lübeck'in ortaçağ merkezini tutuşturuyor."],
      ["Arthur Harris now leads Bomber Command. The area bombing of German cities has become policy.",
       "Bombardıman Komutanlığı'nın başında artık Arthur Harris var. Alman şehirlerinin toptan bombalanması resmî politika oldu."]
    ])
  ] };

  /* ───────────────────────── APRIL 1942 ───────────────────────── */
  F["1942-04"] = { shots: [
    title("APRIL 1942", "NİSAN 1942", "The Long Road", "Uzun Yol"),
    shot("march", 12, { n: 10, mood: "grim" }, [
      ["9 April. On Bataan, in the Philippines, some 76,000 American and Filipino troops surrender.",
       "9 Nisan. Filipinler'de, Bataan'da 76.000 kadar Amerikalı ve Filipinli asker teslim oluyor."],
      ["They are marched about 100 km in tropical heat, beaten and denied water.",
       "Tropik sıcakta dövülerek, susuz bırakılarak 100 km kadar yürütülüyorlar."],
      ["Thousands die on the way — between 5,000 and 18,000 Filipinos, and some 500–650 Americans.",
       "Binlercesi yolda ölüyor — 5.000 ile 18.000 arası Filipinli ve 500–650 kadar Amerikalı."]
    ]),
    shot("deck", 9, { planes: 4 }, [
      ["18 April. Sixteen B-25 army bombers take off from the carrier Hornet.",
       "18 Nisan. On altı B-25 kara bombardıman uçağı Hornet uçak gemisinden havalanıyor."],
      ["Lieutenant Colonel James Doolittle leads them to Tokyo and other cities.",
       "Yarbay James Doolittle onları Tokyo'ya ve başka şehirlere götürüyor."]
    ]),
    shot("air", 11, { skyMode: "day", bombers: 4, kind: "bomber", cityBelow: 1, flak: 1 }, [
      ["The damage is slight, but the shock ends all debate in Tokyo over Yamamoto's plan to strike at Midway.",
       "Hasar hafif; ama bu şok, Tokyo'da Yamamoto'nun Midway planına dair tartışmayı bitiriyor."],
      ["Most crews bail out over China. Japanese reprisals there kill tens of thousands of civilians.",
       "Mürettebatın çoğu Çin üzerinde paraşütle atlıyor. Japonların oradaki misillemeleri on binlerce sivili öldürüyor."]
    ]),
    shot("city", 11, { skyMode: "day", burn: 1, bombs: 1, planes: 3 }, [
      ["Malta, the most bombed place on earth that spring. Food, fuel and fighters are running out.",
       "Malta, o bahar dünyanın en çok bombalanan yeri. Yiyecek, yakıt ve avcı uçağı tükeniyor."],
      ["GEORGE VI, 15 April: “To honour her brave people I award the George Cross to the Island Fortress of Malta…”",
       "KRAL VI. GEORGE, 15 Nisan: “Cesur halkını onurlandırmak için Ada Kalesi Malta'ya George Haçı'nı veriyorum…”"]
    ])
  ] };

  /* ───────────────────────── MAY 1942 ───────────────────────── */
  F["1942-05"] = { shots: [
    title("MAY 1942", "MAYIS 1942", "Beyond the Horizon", "Ufkun Ötesinde"),
    shot("naval", 12, { ships: 3, types: ["carrier", "carrier", "warship"], skyMode: "day", planes: 5, burnIdx: 1 }, [
      ["4–8 May, the Coral Sea. The first carrier battle — the two fleets never sight each other.",
       "4–8 Mayıs, Mercan Denizi. İlk uçak gemisi savaşı — filolar birbirini hiç görmüyor."],
      ["LT CDR ROBERT DIXON, by radio, 7 May: “Scratch one flat top!”",
       "BİNBAŞI ROBERT DIXON, telsizden, 7 Mayıs: “Listeden bir uçak gemisi silin!”"],
      ["Shōhō is sunk, Lexington lost. The invasion fleet bound for Port Moresby turns back.",
       "Shōhō batıyor, Lexington kaybediliyor. Port Moresby'ye giden çıkarma filosu geri dönüyor."]
    ]),
    shot("map", 10, {
        labels: [L(.3, .24, "KHARKOV", "HARKOV"), L(.44, .46, "IZYUM", "İZYUM"), L(.62, .82, "KERCH", "KERÇ"), L(.2, .84, "CRIMEA", "KIRIM")],
        arrows: [[.52, .56, .36, .32], [.18, .3, .4, .5], [.6, .36, .44, .52]],
        stain: { x: .42, y: .46, r: .1 }, dots: [[.62, .8]], compass: 1 }, [
      ["8–19 May, Crimea. Manstein's offensive at Kerch destroys three Soviet armies.",
       "8–19 Mayıs, Kırım. Manstein'ın Kerç taarruzu üç Sovyet ordusunu yok ediyor."],
      ["12–28 May, Kharkov. A Soviet offensive is encircled — over 170,000 men killed, missing or captured.",
       "12–28 Mayıs, Harkov. Bir Sovyet taarruzu kuşatılıyor — 170.000'i aşkın asker ölü, kayıp ya da esir."]
    ]),
    shot("air", 9, { skyMode: "night", bombers: 6, kind: "bomber", cityBelow: 1, flak: 1 }, [
      ["30–31 May. In the first thousand-bomber raid, 1,047 RAF aircraft strike Cologne.",
       "30–31 Mayıs. İlk “bin uçaklık akın”da 1.047 İngiliz uçağı Köln'ü vuruyor."],
      ["In ninety minutes about 470 people are killed and 45,000 made homeless.",
       "Doksan dakikada 470 kadar kişi ölüyor, 45.000 kişi evsiz kalıyor."]
    ]),
    shot("noir", 11, { figure: 1, lamp: 1, papers: 1 }, [
      ["27 May, Prague. Czechoslovak parachutists Jozef Gabčík and Jan Kubiš ambush Reinhard Heydrich's car.",
       "27 Mayıs, Prag. Çekoslovak paraşütçüler Jozef Gabčík ve Jan Kubiš, Reinhard Heydrich'in arabasını pusuya düşürüyor."],
      ["One of the architects of the Holocaust dies on 4 June. In reprisal, the village of Lidice is wiped out.",
       "Holokost'un mimarlarından biri 4 Haziran'da ölüyor. Misilleme olarak Lidice köyü yeryüzünden siliniyor."]
    ])
  ] };

  /* ───────────────────────── JUNE 1942 ───────────────────────── */
  F["1942-06"] = { shots: [
    title("JUNE 1942", "HAZİRAN 1942", "Six Minutes", "Altı Dakika"),
    shot("deck", 10, { planes: 5, guns: 1 }, [
      ["4 June, off Midway. Warned by codebreakers, three US carriers wait for Admiral Nagumo's four.",
       "4 Haziran, Midway açıkları. Şifre çözücülerin uyardığı üç ABD uçak gemisi, Amiral Nagumo'nun dördünü bekliyor."],
      ["All morning American torpedo planes attack and are shot down almost to the last.",
       "Sabah boyunca saldıran Amerikan torpido uçakları neredeyse son uçağına dek düşürülüyor."]
    ]),
    shot("naval", 12, { ships: 4, types: ["carrier", "carrier", "carrier", "carrier"], skyMode: "day", flash: 1, burnIdx: 1, planes: 4 }, [
      ["At 10:22, dive bombers from Enterprise and Yorktown fall out of the sky.",
       "Saat 10.22'de Enterprise ve Yorktown'un pike bombardıman uçakları gökten dalıyor."],
      ["In some six minutes Akagi, Kaga and Sōryū are ablaze. Hiryū follows that afternoon.",
       "Altı dakikada Akagi, Kaga ve Sōryū alev alev. Hiryū da öğleden sonra vuruluyor."],
      ["Japan loses four carriers and some 3,000 men; the US, the Yorktown. The tide turns.",
       "Japonya dört uçak gemisi ve 3.000 kadar adam, ABD Yorktown'u yitiriyor. Rüzgâr dönüyor."]
    ]),
    shot("noir", 12, { desk: 1, lamp: 1, papers: 1 }, [
      ["12 June, Amsterdam. Anne Frank turns thirteen and begins a diary.",
       "12 Haziran, Amsterdam. On üç yaşına basan Anne Frank bir günlük tutmaya başlıyor."],
      ["ANNE FRANK: “I hope I will be able to confide everything to you, as I have never been able to confide in anyone, and I hope you will be a great source of comfort and support.”",
       "ANNE FRANK: “Umarım şimdiye dek kimseye açamadığım her şeyi sana açabilirim; umarım bana büyük bir teselli ve destek kaynağı olursun.”"]
    ]),
    shot("desert", 9, { tanks: 3, dust: 1, guns: 1 }, [
      ["21 June. Tobruk falls to Rommel in a day; some 33,000 men surrender.",
       "21 Haziran. Tobruk bir günde Rommel'in eline geçiyor; 33.000 kadar asker teslim oluyor."],
      ["CHURCHILL, recalling the moment in his memoirs: “Defeat is one thing; disgrace is another.”",
       "CHURCHILL, o anı anılarında anlatırken: “Yenilgi başka şeydir, rezillik başka.”"]
    ]),
    shot("map", 11, {
        labels: [L(.2, .3, "KURSK", "KURSK"), L(.66, .4, "STALINGRAD", "STALİNGRAD"), L(.78, .2, "VOLGA", "VOLGA"),
                 L(.6, .84, "CAUCASUS", "KAFKASYA"), L(.16, .8, "SEVASTOPOL", "SİVASTOPOL")],
        arrows: [[.18, .36, .6, .42], [.3, .58, .56, .8]], dots: [[.14, .76]], compass: 1 }, [
      ["28 June. Case Blue opens — the German drive toward the Volga and the oil of the Caucasus.",
       "28 Haziran. Mavi Harekât başlıyor — Almanlar Volga'ya ve Kafkasya petrolüne yükleniyor."],
      ["In Crimea, the last assault on Sevastopol began on 7 June. After 250 days of siege the city falls on 4 July.",
       "Kırım'da Sivastopol'a son saldırı 7 Haziran'da başladı. 250 günlük kuşatmanın ardından şehir 4 Temmuz'da düşüyor."]
    ])
  ] };

  /*@@1942-H2@@*/
})(window.WW2FILMS);
