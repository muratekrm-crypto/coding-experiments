/* WW2 CHRONICLE — month films, 1942 (AGENT-FILMS-B)
   Format per SPEC: a title card + 3–5 shots per month, 35–60 s in all.
   sub = [fractionOfShot, {en,tr}], computed by A(): after a short lead-in,
   each line is held on screen in proportion to its length (the longer of
   EN/TR), so every shot reads at a steady pace.
   Speech and quoted documents carry an ALL-CAPS speaker head followed by
   ": " — plain narration never contains ": " and so can never be split.
   Holocaust scenes use only the grim train or the candle-lit memorial.
   `flags` is given as a list of country codes ("us", "uk", "su", "tr" …):
   still truthy for the SPEC contract, and it lets the engine draw the
   nations actually present instead of generic flags. */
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
    shot("conf", 12, { n: 4, sign: 1, flags: ["us", "uk", "su", "cn"], mood: "formal" }, [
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
    shot("memorial", 11, { candles: 5, names: 1 }, [
      ["Even neutral countries are listed — among them 55,500 Jews in the European part of Türkiye.",
       "Tarafsız ülkeler bile listede — aralarında Türkiye'nin Avrupa topraklarındaki 55.500 Yahudi de var."],
      ["The killing has already begun. Here it becomes the business of the whole state.",
       "Öldürme çoktan başlamıştı. Burada bütün devletin işine dönüşüyor."]
    ]),
    shot("desert", 11, { tanks: 4, dust: 1 }, [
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
    shot("naval", 11, { ships: 3, types: ["warship", "warship", "warship"], skyMode: "day", planes: 3 }, [
      ["11–12 February. Scharnhorst, Gneisenau and Prinz Eugen dash up the English Channel in daylight.",
       "11–12 Şubat. Scharnhorst, Gneisenau ve Prinz Eugen güpegündüz Manş'tan geçip kaçıyor."],
      ["A humiliation for Britain — but the big ships have left the Atlantic for good.",
       "İngiltere için ağır bir utanç — ama büyük gemiler Atlantik'ten temelli çekiliyor."]
    ]),
    shot("train", 8, { dir: 1 }, [
      ["19 February. Executive Order 9066 opens the way to sending some 120,000 people of Japanese ancestry, most of them US citizens, to camps.",
       "19 Şubat. 9066 sayılı kararname, çoğu ABD vatandaşı 120.000 kadar Japon kökenli insanın kamplara gönderilmesinin yolunu açıyor."]
    ]),
    shot("naval", 12, { ships: 1, types: ["small"], skyMode: "night", little: 1 }, [
      ["Istanbul. The Struma has lain at anchor for ten weeks with 781 Jewish refugees from Romania.",
       "İstanbul. Struma, Romanya'dan kaçan 781 Yahudi mülteciyle on haftadır demirli."],
      ["Britain will not admit them to Palestine; Türkiye will not let them land. On the 23rd the disabled ship is towed out to sea.",
       "İngiltere onları Filistin'e almıyor, Türkiye karaya çıkarmıyor. 23'ünde makinesi bozuk gemi açık denize çekiliyor."]
    ]),
    shot("memorial", 10, { candles: 7 }, [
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
    shot("city", 12, { skyMode: "night", burn: 1, bombs: 1, planes: 3, searchlights: 1 }, [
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
    shot("deck", 10, { planes: 4 }, [
      ["18 April. Sixteen B-25 army bombers take off from the carrier Hornet.",
       "18 Nisan. On altı B-25 kara bombardıman uçağı Hornet uçak gemisinden havalanıyor."],
      ["Lieutenant Colonel James Doolittle leads them to Tokyo and other cities.",
       "Yarbay James Doolittle onları Tokyo'ya ve başka şehirlere götürüyor."]
    ]),
    shot("air", 12, { skyMode: "day", bombers: 4, kind: "bomber", cityBelow: 1, flak: 1 }, [
      ["The damage is slight, but the shock ends all debate in Tokyo over Yamamoto's plan to strike at Midway.",
       "Hasar hafif; ama bu şok, Tokyo'da Yamamoto'nun Midway planına dair tartışmayı bitiriyor."],
      ["Most crews bail out over China. Japanese reprisals there kill tens of thousands of civilians.",
       "Mürettebatın çoğu Çin üzerinde paraşütle atlıyor. Japonların oradaki misillemeleri on binlerce sivili öldürüyor."]
    ]),
    shot("city", 12, { skyMode: "day", burn: 1, bombs: 1, planes: 3 }, [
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
    shot("map", 11, {
        labels: [L(.3, .24, "KHARKOV", "HARKOV"), L(.44, .46, "IZYUM", "İZYUM"), L(.62, .82, "KERCH", "KERÇ"), L(.2, .84, "CRIMEA", "KIRIM")],
        arrows: [[.52, .56, .36, .32], [.18, .3, .4, .5], [.6, .36, .44, .52]],
        stain: { x: .42, y: .46, r: .1 }, dots: [[.62, .8]], compass: 1 }, [
      ["8–19 May, Crimea. Manstein's offensive at Kerch destroys three Soviet armies.",
       "8–19 Mayıs, Kırım. Manstein'ın Kerç taarruzu üç Sovyet ordusunu yok ediyor."],
      ["12–28 May, Kharkov. A Soviet offensive is encircled — over 170,000 men killed, missing or captured.",
       "12–28 Mayıs, Harkov. Bir Sovyet taarruzu kuşatılıyor — 170.000'i aşkın asker ölü, kayıp ya da esir."]
    ]),
    shot("air", 10, { skyMode: "night", bombers: 6, kind: "bomber", cityBelow: 1, flak: 1 }, [
      ["30–31 May. In the first thousand-bomber raid, 1,047 RAF aircraft strike Cologne.",
       "30–31 Mayıs. İlk “bin uçaklık akın”da 1.047 İngiliz uçağı Köln'ü vuruyor."],
      ["In ninety minutes about 470 people are killed and 45,000 made homeless.",
       "Doksan dakikada 470 kadar kişi ölüyor, 45.000 kişi evsiz kalıyor."]
    ]),
    shot("noir", 12, { figure: 1, lamp: 1, papers: 1 }, [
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
      ["At 10.22 a.m., dive bombers from Enterprise and Yorktown fall out of the sky.",
       "Saat 10.22'de Enterprise ve Yorktown'un pike bombardıman uçakları gökten dalıyor."],
      ["In some six minutes Akagi, Kaga and Sōryū are ablaze. Hiryū follows that afternoon.",
       "Altı dakikada Akagi, Kaga ve Sōryū alev alev. Hiryū da öğleden sonra vuruluyor."],
      ["Japan loses four carriers and some 3,000 men; the US, the Yorktown. The tide turns.",
       "Japonya dört uçak gemisi ve 3.000 kadar adam yitiriyor, ABD ise Yorktown'u. Rüzgâr dönüyor."]
    ]),
    shot("noir", 12, { desk: 1, lamp: 1 }, [
      ["12 June, Amsterdam. Anne Frank turns thirteen and begins a diary.",
       "12 Haziran, Amsterdam. On üç yaşına basan Anne Frank bir günlük tutmaya başlıyor."],
      ["ANNE FRANK: “I hope I will be able to confide everything to you, as I have never been able to confide in anyone, and I hope you will be a great source of comfort and support.”",
       "ANNE FRANK: “Umarım şimdiye dek kimseye açamadığım her şeyi sana açabilirim; umarım bana büyük bir teselli ve destek kaynağı olursun.”"]
    ]),
    shot("desert", 10, { tanks: 3, dust: 1, guns: 1 }, [
      ["21 June. Tobruk falls to Rommel in a day; some 33,000 men surrender.",
       "21 Haziran. Tobruk bir günde Rommel'in eline geçiyor; 33.000 kadar asker teslim oluyor."],
      ["CHURCHILL, in his memoirs: “Defeat is one thing; disgrace is another.”",
       "CHURCHILL, anılarında: “Yenilgi başka şeydir, rezillik başka.”"]
    ]),
    shot("map", 11, {
        labels: [L(.2, .3, "KURSK", "KURSK"), L(.66, .4, "STALINGRAD", "STALİNGRAD"), L(.78, .2, "VOLGA", "VOLGA"),
                 L(.6, .84, "CAUCASUS", "KAFKASYA"), L(.16, .8, "SEVASTOPOL", "SİVASTOPOL")],
        arrows: [[.18, .36, .6, .42], [.3, .58, .56, .8]], dots: [[.14, .76]], compass: 1 }, [
      ["28 June. Case Blue opens — the German drive toward the Volga and the oil of the Caucasus.",
       "28 Haziran. Mavi Harekât başlıyor — Almanlar Volga'ya ve Kafkasya petrolüne yükleniyor."],
      ["In Crimea, the last assault on Sevastopol began on 7 June. After some 250 days of siege the city falls on 4 July.",
       "Kırım'da Sivastopol'a son saldırı 7 Haziran'da başladı. 250 gün kadar süren kuşatmanın ardından şehir 4 Temmuz'da düşüyor."]
    ])
  ] };

  /* ───────────────────────── JULY 1942 ───────────────────────── */
  F["1942-07"] = { shots: [
    title("JULY 1942", "TEMMUZ 1942", "Not a Step Back", "Bir Adım Bile Geri Yok"),
    shot("desert", 9, { tanks: 3, guns: 1, dust: 1, wire: 1 }, [
      ["1–27 July, El Alamein. Some 100 km from Alexandria, Auchinleck's Eighth Army stops Rommel.",
       "1–27 Temmuz, El Alamein. İskenderiye'ye 100 km kadar mesafede Auchinleck'in 8. Ordusu Rommel'i durduruyor."],
      ["Egypt and the Suez Canal are safe — for now.",
       "Mısır ve Süveyş Kanalı şimdilik güvende."]
    ]),
    shot("naval", 12, { ships: 5, types: ["liner", "liner", "small", "liner", "warship"], skyMode: "day", ice: 1, convoy: 1, planes: 2, sink: 1, sinkIdx: 1 }, [
      ["4 July, the Arctic Ocean. The Admiralty fears the Tirpitz is closing on Convoy PQ 17.",
       "4 Temmuz, Kuzey Buz Denizi. Amirallik, Tirpitz'in PQ 17 konvoyuna yaklaştığından korkuyor."],
      ["THE ADMIRALTY, that evening: “Convoy is to scatter.”",
       "AMİRALLİK, o akşam: “Konvoy dağılacaktır.”"],
      ["Alone in the endless Arctic day, 24 of 35 merchant ships are hunted down. The Tirpitz never comes.",
       "Bitmeyen kutup gündüzünde yalnız kalan 35 gemiden 24'ü avlanıyor. Tirpitz ise hiç gelmiyor."]
    ]),
    shot("march", 12, { n: 9, mood: "weary" }, [
      ["28 July. With the Germans on the Don, Stalin's Order No. 227 is read aloud to every unit.",
       "28 Temmuz. Almanlar Don'a dayanmışken Stalin'in 227 sayılı emri her birliğe yüksek sesle okunuyor."],
      ["ORDER No. 227: “Not a step back!”",
       "STALİN'İN 227 SAYILI EMRİ: “Bir adım bile geri yok!”"],
      ["Penal battalions and blocking detachments will enforce it.",
       "Ceza taburları ve engelleme birlikleri emri zorla uygulatacak."]
    ]),
    shot("train", 11, { grim: 1 }, [
      ["22 July, Warsaw. The “Great Action” begins — trains leave the ghetto every day.",
       "22 Temmuz, Varşova. “Büyük Operasyon” başlıyor — gettodan her gün trenler kalkıyor."],
      ["They go to Treblinka, a new death camp. Nearly all who arrive are murdered within hours.",
       "Trenler yeni ölüm kampı Treblinka'ya gidiyor. Gelenlerin neredeyse tamamı birkaç saat içinde öldürülüyor."]
    ]),
    shot("memorial", 11, { candles: 6, names: 1 }, [
      ["Adam Czerniaków, head of the ghetto's Jewish council, takes his own life rather than organise the deportations.",
       "Gettonun Yahudi konseyinin başkanı Adam Czerniaków, sürgünleri örgütlemektense kendi canına kıyıyor."],
      ["By 21 September some 265,000 people have been deported from the ghetto to their deaths.",
       "21 Eylül'e dek gettodan 265.000 kadar insan ölüme gönderiliyor."]
    ])
  ] };

  /* ───────────────────────── AUGUST 1942 ───────────────────────── */
  F["1942-08"] = { shots: [
    title("AUGUST 1942", "AĞUSTOS 1942", "Red Sky over the Volga", "Volga'da Kızıl Gök"),
    shot("landing", 10, { jungle: 1, craft: 4 }, [
      ["7 August. Some 11,000 US Marines land on Guadalcanal — the first major American offensive of the war.",
       "7 Ağustos. 11.000 kadar ABD deniz piyadesi Guadalcanal'a çıkıyor — Amerika'nın savaştaki ilk büyük taarruzu."],
      ["They take a half-built Japanese airfield and name it Henderson Field.",
       "Yarım kalmış bir Japon havaalanını alıp adını Henderson Field koyuyorlar."]
    ]),
    shot("naval", 12, { ships: 4, types: ["warship", "warship", "warship", "warship"], skyMode: "night", flash: 1, sink: 1, sinkIdx: 1 }, [
      ["8–9 August, Savo Island. In a night attack Japanese cruisers sink four Allied heavy cruisers.",
       "8–9 Ağustos, Savo Adası. Japon kruvazörleri bir gece baskınında dört Müttefik ağır kruvazörünü batırıyor."],
      ["Over 1,000 Allied sailors die. The transports withdraw; the Marines are left short of supplies.",
       "1.000'i aşkın Müttefik denizci ölüyor. Nakliye gemileri çekiliyor; deniz piyadeleri ikmalsiz kalıyor."]
    ]),
    shot("conf", 10, { n: 2, flags: ["uk", "su"], mood: "tense" }, [
      ["12–16 August, Moscow. Churchill meets Stalin for the first time — with no second front to offer in 1942.",
       "12–16 Ağustos, Moskova. Churchill, Stalin'le ilk kez görüşüyor — 1942'de ikinci cephe sözü veremeden."],
      ["CHURCHILL, later: “It was like carrying a large lump of ice to the North Pole.”",
       "CHURCHILL, sonradan: “Kuzey Kutbu'na koca bir buz kütlesi taşımak gibiydi.”"]
    ]),
    shot("landing", 11, { cliff: 1, tracers: 1, smoke: 1, craft: 4 }, [
      ["19 August, Dieppe. Some 6,000 men, most of them Canadian, raid the French coast.",
       "19 Ağustos, Dieppe. Çoğu Kanadalı 6.000 kadar asker Fransız kıyısına baskın yapıyor."],
      ["Within hours, over 3,300 of about 5,000 Canadians are dead, wounded or captured — a costly lesson.",
       "Birkaç saatte 5.000 kadar Kanadalının 3.300'ü aşkını ölüyor, yaralanıyor ya da esir düşüyor — pahalı bir ders."]
    ]),
    shot("city", 12, { skyMode: "red", burn: 1, bombs: 1, planes: 5 }, [
      ["23 August. German tanks reach the Volga north of Stalingrad, and the Luftwaffe sets the city on fire.",
       "23 Ağustos. Alman tankları Stalingrad'ın kuzeyinde Volga'ya ulaşıyor; Luftwaffe şehri ateşe veriyor."],
      ["Thousands of civilians die. By the river, young women of an anti-aircraft regiment turn their guns on the tanks.",
       "Binlerce sivil ölüyor. Nehir kıyısında bir uçaksavar alayının genç kadın topçuları namlularını tanklara çeviriyor."]
    ])
  ] };

  /* ───────────────────────── SEPTEMBER 1942 ───────────────────────── */
  F["1942-09"] = { shots: [
    title("SEPTEMBER 1942", "EYLÜL 1942", "Measured in Metres", "Metreyle Ölçülen Savaş"),
    shot("barricade", 12, { fires: 1, ruins: 1, n: 6 }, [
      ["13 September. The Germans storm central Stalingrad; on the 14th Rodimtsev's Guards cross the Volga.",
       "13 Eylül. Almanlar Stalingrad'ın merkezine yükleniyor; 14'ünde Rodimtsev'in muhafızları Volga'yı geçiyor."],
      ["The grain elevator holds out for a week; Mamayev Kurgan changes hands again and again.",
       "Tahıl ambarı bir hafta direniyor; Mamayev Kurgan tepesi defalarca el değiştiriyor."],
      ["The Germans call it Rattenkrieg — the war of the rats.",
       "Almanlar buna Rattenkrieg, “fare savaşı” diyor."]
    ]),
    shot("noir", 12, { desk: 1, lamp: 1, papers: 1 }, [
      ["HANS DOERR, German general, 1955: “The mile, as a measure of distance, was replaced by the yard.”",
       "ALMAN GENERAL HANS DOERR, 1955: “Mesafe ölçüsü olarak milin yerini yarda aldı.”"],
      ["DOERR: “For every house, workshop, water-tower, railway embankment, wall, cellar and every pile of ruins, a bitter battle was waged.”",
       "DOERR: “Her ev, her atölye, her su kulesi, her demiryolu seti, her duvar, her mahzen ve her yıkıntı yığını için çetin bir savaş verildi.”"]
    ]),
    shot("landing", 12, { jungle: 1, craft: 2, smoke: 1 }, [
      ["New Guinea. At Milne Bay, Australians throw a Japanese landing back into the sea.",
       "Yeni Gine. Milne Körfezi'nde Avustralyalılar bir Japon çıkarmasını denize döküyor."],
      ["On the Kokoda Track the Japanese come within about 50 km of Port Moresby — then are ordered back.",
       "Kokoda Yolu'nda Japonlar Port Moresby'ye 50 km kadar yaklaşıyor — sonra geri çekilme emri alıyorlar."]
    ]),
    shot("map", 12, {
        labels: [L(.6, .3, "STALINGRAD", "STALİNGRAD"), L(.7, .5, "CAUCASUS", "KAFKASYA"), L(.42, .7, "EL ALAMEIN", "EL ALAMEIN"),
                 L(.14, .32, "ATLANTIC", "ATLANTİK")],
        front: [[.56, .06], [.58, .22], [.62, .32], [.68, .48], [.6, .56]],
        stain: { x: .38, y: .36, r: .28 }, dots: [[.6, .32], [.42, .66]], compass: 1 }, [
      ["The Axis reaches its high tide — on the Volga, in the Caucasus, at El Alamein, above Port Moresby.",
       "Mihver en geniş sınırlarına ulaşıyor — Volga'da, Kafkasya'da, El Alamein'da, Port Moresby'nin kapısında."],
      ["At Alam el Halfa, Rommel's last push toward the Nile fails.",
       "Alam Halfa'da Rommel'in Nil'e son atılımı boşa çıkıyor."],
      ["Germans have climbed Mount Elbrus, but will never reach Grozny or Baku.",
       "Almanlar Elbruz'a tırmandı, ama Grozni'ye ve Bakü'ye asla ulaşamayacaklar."]
    ])
  ] };

  /* ───────────────────────── OCTOBER 1942 ───────────────────────── */
  F["1942-10"] = { shots: [
    title("OCTOBER 1942", "EKİM 1942", "The Barrage", "Baraj Ateşi"),
    shot("barricade", 12, { fires: 1, ruins: 1, n: 5 }, [
      ["14 October, Stalingrad. The heaviest German assault yet takes the Tractor Factory.",
       "14 Ekim, Stalingrad. Almanların en ağır saldırısı Traktör Fabrikası'nı düşürüyor."],
      ["The defenders cling to a strip of riverbank; every night, boats bring men across the Volga.",
       "Savunmacılar ince bir kıyı şeridine tutunuyor; her gece kayıklar Volga'nın öbür yakasından asker getiriyor."]
    ]),
    shot("desert", 12, { night: 1, guns: 1 }, [
      ["23 October, El Alamein. At 9.40 p.m. nearly 900 British guns open fire at once.",
       "23 Ekim, El Alamein. Saat 21.40'ta 900'e yakın İngiliz topu aynı anda ateş açıyor."],
      ["Behind the barrage, sappers clear lanes through the minefields the Germans call the Devil's Gardens.",
       "Ardından istihkâmcılar, Almanların “Şeytan Bahçeleri” dediği mayın tarlalarında geçit açıyor."]
    ]),
    shot("desert", 12, { tanks: 5, dust: 1, guns: 1 }, [
      ["Montgomery has about twice Rommel's tanks. For twelve days the armies grind each other down.",
       "Montgomery'nin tankları Rommel'inkilerin iki katı kadar. On iki gün boyunca iki ordu birbirini yıpratıyor."],
      ["In early November the Axis line breaks, and Rommel retreats — never to return to Egypt.",
       "Kasım başında Mihver hattı çöküyor; Rommel geri çekiliyor ve Mısır'a bir daha dönemeyecek."]
    ]),
    shot("naval", 12, { ships: 3, types: ["carrier", "warship", "carrier"], skyMode: "day", planes: 5, flash: 1, burnIdx: 0 }, [
      ["23–26 October, Guadalcanal. Japanese attacks on Henderson Field are thrown back with heavy losses.",
       "23–26 Ekim, Guadalcanal. Henderson Field'a yönelen Japon saldırıları ağır kayıplarla püskürtülüyor."],
      ["26 October, Santa Cruz. The carrier Hornet is sunk. Japan wins the day but loses veteran aircrew it cannot replace.",
       "26 Ekim, Santa Cruz. Hornet uçak gemisi batıyor. Japonya günü kazanıyor, ama yerine koyamayacağı deneyimli pilotlarını yitiriyor."]
    ])
  ] };

  /* ───────────────────────── NOVEMBER 1942 ───────────────────────── */
  F["1942-11"] = { shots: [
    title("NOVEMBER 1942", "KASIM 1942", "The End of the Beginning", "Başlangıcın Sonu"),
    shot("landing", 12, { craft: 5, smoke: 1 }, [
      ["8 November. Operation Torch — US and British troops land in French North Africa.",
       "8 Kasım. Meşale Harekâtı — ABD ve İngiliz birlikleri Fransız Kuzey Afrikası'na çıkıyor."],
      ["Vichy troops resist, then stand down. Germany occupies the rest of France.",
       "Vichy birlikleri direnip silah bırakıyor. Almanya Fransa'nın geri kalanını işgal ediyor."],
      ["On the 27th the French fleet at Toulon scuttles itself rather than be seized.",
       "27'sinde Toulon'daki Fransız filosu, Almanlara kalmamak için kendini batırıyor."]
    ]),
    shot("radio", 10, { mic: 1 }, [
      ["8 November, Munich. Hitler boasts to the party's old guard about Stalingrad.",
       "8 Kasım, Münih. Hitler partinin eski kadrosuna Stalingrad'la övünüyor."],
      ["HITLER: “I wanted to reach the Volga… at a particular city. By chance it bears the name of Stalin himself.”",
       "HİTLER: “Volga'ya ulaşmak istiyordum… belirli bir şehirde. Tesadüf bu ya, o şehir Stalin'in kendi adını taşıyor.”"]
    ]),
    shot("city", 11, { skyMode: "day", landmark: "bigben", crowd: 1, flags: ["uk"] }, [
      ["10 November, London. Rommel is in retreat and the Allies are ashore in Africa.",
       "10 Kasım, Londra. Rommel geri çekiliyor, Müttefikler Afrika'ya çıktı."],
      ["CHURCHILL: “Now this is not the end. It is not even the beginning of the end. But it is, perhaps, the end of the beginning.”",
       "CHURCHILL: “Bu son değil. Sonun başlangıcı bile değil. Ama belki de başlangıcın sonu.”"]
    ]),
    shot("naval", 10, { ships: 4, types: ["warship", "warship", "warship", "warship"], skyMode: "night", flash: 1, sink: 1, sinkIdx: 2 }, [
      ["12–15 November, Guadalcanal. Two savage night battles turn back a Japanese reinforcement convoy.",
       "12–15 Kasım, Guadalcanal. İki çetin gece çarpışması, takviye getiren bir Japon konvoyunu geri çeviriyor."],
      ["Juneau sinks with the five Sullivan brothers; Japan loses the battleships Hiei and Kirishima.",
       "Juneau beş Sullivan kardeşle batıyor; Japonya Hiei ve Kirishima zırhlılarını yitiriyor."]
    ]),
    shot("map", 12, {
        labels: [L(.56, .44, "STALINGRAD", "STALİNGRAD"), L(.38, .54, "KALACH", "KALAÇ"), L(.24, .26, "DON", "DON"), L(.76, .26, "VOLGA", "VOLGA")],
        arrows: [[.3, .14, .39, .48], [.64, .82, .42, .57]], dots: [[.4, .52]], stain: { x: .5, y: .47, r: .08 }, compass: 1 }, [
      ["19 November. Operation Uranus — Soviet pincers crush the Romanian armies on Stalingrad's flanks.",
       "19 Kasım. Uranüs Harekâtı — Sovyet kıskaçları Stalingrad'ın kanatlarındaki Rumen ordularını eziyor."],
      ["On the 23rd they meet at Kalach — 250,000 to 300,000 Axis troops are trapped.",
       "23'ünde Kalaç'ta birleşiyorlar — 250.000 ile 300.000 arası Mihver askeri çemberde."],
      ["Hitler forbids a breakout. Göring promises an airlift.",
       "Hitler çıkışı yasaklıyor. Göring hava köprüsü sözü veriyor."]
    ])
  ] };

  /* ───────────────────────── DECEMBER 1942 ───────────────────────── */
  F["1942-12"] = { shots: [
    title("DECEMBER 1942", "ARALIK 1942", "A New World", "Yeni Bir Dünya"),
    shot("winter", 11, { tanks: 4, blizzard: 1, n: 5, dir: 1 }, [
      ["12 December. Operation Winter Storm — Manstein's panzers try to break through to the Sixth Army.",
       "12 Aralık. Kış Fırtınası Harekâtı — Manstein'ın tankları 6. Ordu'ya ulaşmaya çalışıyor."],
      ["They get within about 50 km of the pocket. The trapped army does not move to meet them.",
       "Çembere 50 km kadar yaklaşıyorlar. Kuşatılmış ordu onlara doğru kıpırdamıyor."]
    ]),
    shot("factory", 12, { sparks: 1 }, [
      ["2 December, Chicago. Fermi's pile achieves the first controlled nuclear chain reaction.",
       "2 Aralık, Chicago. Fermi'nin reaktörü ilk denetimli nükleer zincirleme tepkimeyi başarıyor."],
      ["COMPTON, phoning Conant in code: “…the Italian navigator has just landed in the new world.”",
       "COMPTON, Conant'a şifreyle: “…İtalyan denizci az önce yeni dünyaya ayak bastı.”"],
      ["COMPTON, asked about the natives: “Everyone landed safe and happy.”",
       "COMPTON, yerliler sorulunca: “Herkes sağ salim ve mutlu karaya çıktı.”"]
    ]),
    shot("memorial", 12, { candles: 6, names: 1 }, [
      ["17 December. The Allies publicly condemn the murder of Europe's Jews. The House of Commons stands in silence.",
       "17 Aralık. Müttefikler, Avrupa Yahudilerinin katledilişini açıkça kınıyor. Avam Kamarası saygı duruşunda bulunuyor."],
      ["THE ALLIED DECLARATION: “…this bestial policy of cold-blooded extermination.”",
       "MÜTTEFİK BİLDİRİSİ: “…bu vahşi, soğukkanlı imha politikası.”"]
    ]),
    shot("noir", 8, { figure: 1, lamp: 1, blinds: 1 }, [
      ["24 December, Algiers. Admiral Darlan, the Allies' awkward partner in North Africa, is shot dead by a young monarchist.",
       "24 Aralık, Cezayir. Müttefiklerin Kuzey Afrika'daki tartışmalı ortağı Amiral Darlan, genç bir kralcı tarafından vuruluyor."]
    ]),
    shot("winter", 12, { fires: 1, n: 5 }, [
      ["In the pocket, rations shrink. The airlift brings barely a third of the 300 tons a day the army needs.",
       "Çemberde tayınlar giderek azalıyor. Hava köprüsü, günde gereken 300 tonun ancak üçte birini getiriyor."],
      ["On Christmas Eve an army doctor, Kurt Reuber, draws a Madonna on a Soviet map and writes “Light, Life, Love.”",
       "Noel arifesinde ordu doktoru Kurt Reuber bir Sovyet haritasına Meryem Ana'yı çizip “Işık, Hayat, Sevgi” yazıyor."]
    ])
  ] };
})(window.WW2FILMS);
