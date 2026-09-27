/* WW2 CHRONICLE — month films, 1942 (AGENT-FILMS-B)
   Format per SPEC: a title card + 3–5 shots per month, 35–60 s in all.
   sub = [fractionOfShot, {en,tr}]. Speech and quoted documents carry an
   ALL-CAPS speaker head followed by a colon and a space; plain narration never
   contains ": " so it can never be mistaken for a speaker line.
   Holocaust scenes: train (grim) / memorial only — quiet, factual. */
window.WW2FILMS = window.WW2FILMS || {};
(function (F) {
  "use strict";

  function T(en, tr) { return { en: en, tr: tr }; }
  function S(f, en, tr) { return [f, { en: en, tr: tr }]; }
  function title(en, tr, subEn, subTr) {
    return { s: "title", d: 3.4, p: { t: T(en, tr), subT: T(subEn, subTr) } };
  }
  function L(x, y, en, tr) { return { x: x, y: y, t: T(en, tr) }; }

  /* ───────────────────────── JANUARY 1942 ───────────────────────── */
  F["1942-01"] = { shots: [
    title("JANUARY 1942", "OCAK 1942", "Two Tables", "İki Masa"),
    { s: "conf", d: 10, p: { n: 4, sign: 1, flags: 1, mood: "formal" },
      sub: [
        S(.04, "1 January, Washington. Twenty-six nations sign the Declaration by United Nations and pledge that none will make a separate peace.",
               "1 Ocak, Washington. Yirmi altı ülke Birleşmiş Milletler Beyannamesi'ni imzalıyor ve hiçbiri ayrı barış yapmayacağına söz veriyor."),
        S(.5,  "THE DECLARATION: “…complete victory over their enemies is essential to defend life, liberty, independence and religious freedom…”",
               "BEYANNAME: “…düşmanlarına karşı tam zafer; yaşamı, özgürlüğü, bağımsızlığı ve din özgürlüğünü savunmak için zorunludur…”")
      ] },
    { s: "noir", d: 11, p: { desk: 1, lamp: 1, blinds: 1, papers: 1 },
      sub: [
        S(.04, "20 January, a lakeside villa at Wannsee, Berlin. Fifteen senior officials of the German state, the Party and the SS meet for about ninety minutes.",
               "20 Ocak, Berlin'de Wannsee gölü kıyısında bir villa. Alman devletinin, partinin ve SS'in on beş üst düzey yöneticisi doksan dakika kadar toplanıyor."),
        S(.4,  "The agenda is the “final solution of the Jewish question”. The minutes count eleven million people, country by country.",
               "Gündem, “Yahudi sorununun nihai çözümü”. Tutanak, ülke ülke sayarak on bir milyon insanı listeliyor."),
        S(.72, "Even neutral countries are listed — among them 55,500 Jews in the European part of Türkiye.",
               "Tarafsız ülkeler bile listede — aralarında Türkiye'nin Avrupa topraklarındaki 55.500 Yahudi de var.")
      ] },
    { s: "memorial", d: 7, p: { candles: 5, names: 1 },
      sub: [
        S(.06, "The killing has already begun in the East. At Wannsee it becomes an administrative task for the whole state.",
               "Doğu'da öldürme çoktan başlamıştı. Wannsee'de bütün devletin idari bir görevine dönüşüyor.")
      ] },
    { s: "desert", d: 9, p: { tanks: 4, dust: 1 },
      sub: [
        S(.05, "21 January, Libya. Only weeks after his retreat, Rommel strikes back from El Agheila.",
               "21 Ocak, Libya. Geri çekilişinin üzerinden yalnızca birkaç hafta geçmişken Rommel, El Agheila'dan karşı taarruza geçiyor."),
        S(.52, "Benghazi falls again on the 29th, and the British fall back to the Gazala line.",
               "Bingazi 29'unda yeniden düşüyor; İngilizler Gazala hattına çekiliyor.")
      ] }
  ] };

  /* ───────────────────────── FEBRUARY 1942 ───────────────────────── */
  F["1942-02"] = { shots: [
    title("FEBRUARY 1942", "ŞUBAT 1942", "The Fortress and the Ship", "Kale ve Gemi"),
    { s: "map", d: 11, p: {
        labels: [L(.34, .2, "MALAYA", "MALAYA"), L(.6, .8, "SINGAPORE", "SİNGAPUR"), L(.8, .3, "SOUTH CHINA SEA", "GÜNEY ÇİN DENİZİ")],
        arrows: [[.28, .1, .5, .66]], stain: { x: .58, y: .78, r: .1 }, compass: 1 },
      sub: [
        S(.04, "In seventy days the Japanese drive the length of the Malay Peninsula to Singapore, the empire's great naval fortress.",
               "Japonlar yetmiş günde Malaya Yarımadası'nı boydan boya geçip imparatorluğun büyük deniz kalesi Singapur'a dayanıyor."),
        S(.5,  "15 February. General Percival surrenders. Some 80,000 British, Indian and Australian soldiers go into captivity.",
               "15 Şubat. General Percival teslim oluyor. 80.000 kadar İngiliz, Hintli ve Avustralyalı asker esir düşüyor.")
      ] },
    { s: "march", d: 9, p: { n: 9, mood: "grim" },
      sub: [
        S(.05, "CHURCHILL, in his memoirs: “…the worst disaster and largest capitulation in British history.”",
               "CHURCHILL, anılarında: “…İngiliz tarihinin en kötü felaketi ve en büyük teslimiyeti.”"),
        S(.58, "For the prisoners, three and a half years of hunger, disease and forced labour begin.",
               "Esirler için üç buçuk yıl sürecek açlık, hastalık ve zorla çalıştırma başlıyor.")
      ] },
    { s: "naval", d: 8, p: { ships: 3, types: ["warship", "warship", "warship"], skyMode: "day", planes: 3 },
      sub: [
        S(.05, "11–12 February. The battleships Scharnhorst and Gneisenau and the cruiser Prinz Eugen dash from Brest up the English Channel in daylight.",
               "11–12 Şubat. Scharnhorst ve Gneisenau zırhlıları ile Prinz Eugen kruvazörü Brest'ten çıkıp güpegündüz Manş'tan geçiyor."),
        S(.56, "Every British attack fails — a humiliation at sea, though the ships have left the Atlantic for good.",
               "İngilizlerin bütün saldırıları boşa çıkıyor — denizde ağır bir küçük düşme; ama gemiler Atlantik'ten temelli çekilmiş oluyor.")
      ] },
    { s: "march", d: 8, p: { n: 7, mood: "weary" },
      sub: [
        S(.05, "19 February. Roosevelt signs Executive Order 9066.",
               "19 Şubat. Roosevelt 9066 sayılı Başkanlık Kararnamesi'ni imzalıyor."),
        S(.34, "Some 120,000 people of Japanese ancestry — two-thirds of them American citizens — are removed from the West Coast to camps.",
               "Çoğu Amerikan vatandaşı olan, Japon kökenli 120.000 kadar insan Batı Kıyısı'ndan kamplara sürülüyor.")
      ] },
    { s: "naval", d: 11, p: { ships: 1, types: ["small"], skyMode: "night", little: 1 },
      sub: [
        S(.04, "Istanbul. The Struma, an old Danube cattle boat, has lain at anchor for ten weeks with 781 Jewish refugees from Romania aboard.",
               "İstanbul. Eski bir Tuna hayvan teknesi olan Struma, Romanya'dan kaçan 781 Yahudi mülteciyle on haftadır demirli bekliyor."),
        S(.38, "Britain will not admit them to Palestine; Türkiye will not let them land. On 23 February the engineless ship is towed into the Black Sea.",
               "İngiltere onları Filistin'e kabul etmiyor; Türkiye karaya çıkarmıyor. 23 Şubat'ta makinesi çalışmayan gemi Karadeniz'e çekiliyor."),
        S(.72, "At dawn on the 24th a Soviet submarine torpedoes her. Of some 790 people aboard, one survives — David Stoliar.",
               "24'ünün şafağında bir Sovyet denizaltısı gemiyi torpilliyor. Gemideki 790 kadar kişiden yalnızca biri, David Stoliar, kurtuluyor.")
      ] },
    { s: "memorial", d: 6, p: { candles: 7 },
      sub: [
        S(.08, "The dead of the Struma have no grave but the sea.",
               "Struma'nın ölülerinin denizden başka mezarı yok.")
      ] }
  ] };

  /* ───────────────────────── MARCH 1942 ───────────────────────── */
  F["1942-03"] = { shots: [
    title("MARCH 1942", "MART 1942", "Fire and Silence", "Ateş ve Sessizlik"),
    { s: "train", d: 10, p: { grim: 1 },
      sub: [
        S(.05, "17 March. At Bełżec, in occupied Poland, a death camp begins its work. The first trains come from Lublin and Lwów.",
               "17 Mart. İşgal altındaki Polonya'da, Bełżec'te bir ölüm kampı işlemeye başlıyor. İlk trenler Lublin ve Lvov'dan geliyor."),
        S(.55, "Bełżec has no barracks for prisoners. Almost everyone who arrives is murdered within hours.",
               "Bełżec'te tutsaklar için baraka bile yok. Gelenlerin neredeyse tamamı birkaç saat içinde öldürülüyor.")
      ] },
    { s: "memorial", d: 8, p: { candles: 6, fence: 1 },
      sub: [
        S(.06, "By December about 435,000 Jews have been murdered there. Of the very few who escaped, two lived to testify.",
               "Aralık ayına dek orada yaklaşık 435.000 Yahudi öldürülüyor. Kaçabilen bir avuç insandan yalnızca ikisi yaşayıp tanıklık edebilecek.")
      ] },
    { s: "naval", d: 10, p: { ships: 2, types: ["warship", "small"], skyMode: "night", flash: 1 },
      sub: [
        S(.05, "28 March, St-Nazaire. HMS Campbeltown, an old destroyer packed with explosives, rams the gate of the only Atlantic dock big enough for the Tirpitz.",
               "28 Mart, Saint-Nazaire. Patlayıcıyla doldurulmuş eski muhrip HMS Campbeltown, Atlantik'te Tirpitz'i alabilecek tek havuzun kapısına bindiriyor."),
        S(.56, "She blows up late that morning; the dock is out of action for the rest of the war. Of some 600 raiders, 169 are killed.",
               "Gemi o sabahın geç saatlerinde infilak ediyor; havuz savaş sonuna dek kullanılamıyor. 600 kadar akıncıdan 169'u ölüyor.")
      ] },
    { s: "city", d: 10, p: { skyMode: "night", burn: 1, bombs: 1, planes: 3, searchlights: 1 },
      sub: [
        S(.05, "28–29 March, the night before Palm Sunday. 234 RAF bombers set the medieval heart of Lübeck ablaze with incendiaries.",
               "28–29 Mart, Paskalya'dan önceki pazar gecesi. 234 İngiliz bombardıman uçağı, yangın bombalarıyla Lübeck'in ortaçağdan kalma merkezini tutuşturuyor."),
        S(.55, "Air Marshal Arthur Harris now leads Bomber Command. Area bombing of German cities has become policy.",
               "Bombardıman Komutanlığı'nın başında artık Hava Mareşali Arthur Harris var. Alman şehirlerinin toptan bombalanması resmî politika oldu.")
      ] }
  ] };

  /* ───────────────────────── APRIL 1942 ───────────────────────── */
  F["1942-04"] = { shots: [
    title("APRIL 1942", "NİSAN 1942", "The Long Road", "Uzun Yol"),
    { s: "march", d: 11, p: { n: 10, mood: "grim" },
      sub: [
        S(.04, "9 April, the Philippines. On Bataan some 76,000 starving, sick American and Filipino soldiers surrender.",
               "9 Nisan, Filipinler. Bataan'da aç ve hasta 76.000 kadar Amerikalı ve Filipinli asker teslim oluyor."),
        S(.38, "They are driven on foot for about 100 kilometres in tropical heat — beaten, and refused water.",
               "Tropik sıcakta, dövülerek ve susuz bırakılarak 100 kilometre kadar yürütülüyorlar."),
        S(.7,  "Thousands die on the road. Estimates run from 5,000 to 18,000 Filipinos and 500 to 650 Americans.",
               "Binlercesi yolda ölüyor. Tahminler 5.000 ile 18.000 Filipinli, 500 ile 650 Amerikalı arasında.")
      ] },
    { s: "deck", d: 8, p: { planes: 4 },
      sub: [
        S(.05, "18 April. Sixteen B-25 bombers take off from the carrier Hornet — heavy army planes never built for a flight deck.",
               "18 Nisan. On altı B-25 bombardıman uçağı Hornet uçak gemisinden kalkıyor — uçak gemisi için yapılmamış ağır kara uçakları."),
        S(.6,  "Lieutenant Colonel James Doolittle leads them to Tokyo and four other cities.",
               "Yarbay James Doolittle onları Tokyo'ya ve dört şehre daha götürüyor.")
      ] },
    { s: "air", d: 9, p: { skyMode: "day", bombers: 4, kind: "bomber", cityBelow: 1, flak: 1 },
      sub: [
        S(.05, "The damage is slight, but the shock ends all debate in Tokyo about Admiral Yamamoto's plan to strike at Midway.",
               "Hasar hafif; ama bu şok, Tokyo'da Amiral Yamamoto'nun Midway'e saldırı planı üzerine tartışmayı bitiriyor."),
        S(.56, "Most crews bail out over China. Japanese reprisals there kill civilians by the tens of thousands — by some estimates, 250,000.",
               "Mürettebatın çoğu Çin üzerinde paraşütle atlıyor. Japonların oradaki misillemeleri on binlerce sivili öldürüyor — bazı tahminlere göre 250.000.")
      ] },
    { s: "city", d: 10, p: { skyMode: "day", burn: 1, bombs: 1, planes: 3 },
      sub: [
        S(.05, "Malta, the most bombed place on earth that spring. Food, fuel and fighter planes are running out.",
               "Malta, o bahar dünyanın en çok bombalanan yeri. Yiyecek, yakıt ve avcı uçağı tükenmek üzere."),
        S(.45, "GEORGE VI, 15 April: “To honour her brave people I award the George Cross to the Island Fortress of Malta…”",
               "KRAL VI. GEORGE, 15 Nisan: “Cesur halkını onurlandırmak için Ada Kalesi Malta'ya George Haçı'nı veriyorum…”")
      ] }
  ] };

  /* ───────────────────────── MAY 1942 ───────────────────────── */
  F["1942-05"] = { shots: [
    title("MAY 1942", "MAYIS 1942", "Beyond the Horizon", "Ufkun Ötesinde"),
    { s: "naval", d: 11, p: { ships: 3, types: ["carrier", "carrier", "warship"], skyMode: "day", planes: 5, burnIdx: 1 },
      sub: [
        S(.04, "4–8 May, the Coral Sea. The first battle between aircraft carriers — the fleets never see each other; only their planes meet.",
               "4–8 Mayıs, Mercan Denizi. Uçak gemileri arasındaki ilk savaş — filolar birbirini hiç görmüyor, yalnızca uçakları karşılaşıyor."),
        S(.42, "LT CDR ROBERT DIXON, by radio, 7 May: “Scratch one flat top!”",
               "BİNBAŞI ROBERT DIXON, telsizden, 7 Mayıs: “Listeden bir uçak gemisi silin!”"),
        S(.66, "The light carrier Shōhō is sunk; Lexington is lost the next day. The seaborne invasion of Port Moresby is called off.",
               "Hafif uçak gemisi Shōhō batıyor; ertesi gün Lexington kaybediliyor. Port Moresby'ye deniz çıkarması iptal ediliyor.")
      ] },
    { s: "map", d: 10, p: {
        labels: [L(.3, .24, "KHARKOV", "HARKOV"), L(.44, .46, "IZYUM", "İZYUM"), L(.62, .82, "KERCH", "KERÇ"), L(.2, .84, "CRIMEA", "KIRIM")],
        arrows: [[.52, .56, .36, .32], [.18, .3, .4, .5], [.6, .36, .44, .52]],
        stain: { x: .42, y: .46, r: .1 }, dots: [[.62, .8]], compass: 1 },
      sub: [
        S(.04, "8–19 May, Crimea. Manstein's offensive at Kerch destroys three Soviet armies.",
               "8–19 Mayıs, Kırım. Manstein'ın Kerç taarruzu üç Sovyet ordusunu yok ediyor."),
        S(.42, "12–28 May, Kharkov. A Soviet offensive runs into a German counterstroke and is encircled — more than 170,000 men killed, missing or captured.",
               "12–28 Mayıs, Harkov. Bir Sovyet taarruzu Alman karşı darbesine çarpıp kuşatılıyor — 170.000'i aşkın asker ölüyor, kayboluyor ya da esir düşüyor.")
      ] },
    { s: "air", d: 9, p: { skyMode: "night", bombers: 6, kind: "bomber", cityBelow: 1, flak: 1 },
      sub: [
        S(.05, "30–31 May. In the first thousand-bomber raid, 1,047 RAF aircraft strike Cologne in about ninety minutes.",
               "30–31 Mayıs. İlk “bin uçaklık akın”da 1.047 İngiliz uçağı doksan dakika kadar içinde Köln'ü vuruyor."),
        S(.55, "About 470 people are killed and 45,000 left homeless. Harris has shown what his force can do.",
               "470 kadar kişi ölüyor, 45.000 kişi evsiz kalıyor. Harris, elindeki gücün neler yapabileceğini gösterdi.")
      ] },
    { s: "noir", d: 9, p: { figure: 1, lamp: 1, papers: 1 },
      sub: [
        S(.05, "27 May, Prague. Two Czechoslovak parachutists sent from London, Jozef Gabčík and Jan Kubiš, ambush Reinhard Heydrich's open car.",
               "27 Mayıs, Prag. Londra'dan gönderilen iki Çekoslovak paraşütçü, Jozef Gabčík ile Jan Kubiš, Reinhard Heydrich'in üstü açık otomobilini pusuya düşürüyor."),
        S(.56, "One of the architects of the Holocaust dies on 4 June. The reprisals are savage — on 10 June the village of Lidice is wiped out.",
               "Holokost'un mimarlarından biri 4 Haziran'da ölüyor. Misillemeler vahşice — 10 Haziran'da Lidice köyü yeryüzünden siliniyor.")
      ] }
  ] };

  /* ───────────────────────── JUNE 1942 ───────────────────────── */
  F["1942-06"] = { shots: [
    title("JUNE 1942", "HAZİRAN 1942", "Six Minutes", "Altı Dakika"),
    { s: "deck", d: 8, p: { planes: 5, guns: 1 },
      sub: [
        S(.05, "4 June, off Midway. Warned by their codebreakers, three American carriers lie in wait for Admiral Nagumo's four.",
               "4 Haziran, Midway açıkları. Şifre çözücülerinin uyardığı üç Amerikan uçak gemisi, Amiral Nagumo'nun dört gemisini bekliyor."),
        S(.56, "All morning, American torpedo planes attack — and are shot down almost to the last.",
               "Sabah boyunca saldıran Amerikan torpido uçakları neredeyse son uçağına dek düşürülüyor.")
      ] },
    { s: "naval", d: 11, p: { ships: 4, types: ["carrier", "carrier", "carrier", "carrier"], skyMode: "day", flash: 1, burnIdx: 1, planes: 4 },
      sub: [
        S(.04, "At 10:22 the Dauntless dive bombers of Enterprise and Yorktown fall out of the sky.",
               "Saat 10.22'de Enterprise ve Yorktown'un Dauntless pike bombardıman uçakları gökten dalıyor."),
        S(.34, "In about six minutes Akagi, Kaga and Sōryū are burning wrecks. Hiryū is hit that afternoon.",
               "Altı dakika kadar içinde Akagi, Kaga ve Sōryū yanan enkaza dönüyor. Hiryū da öğleden sonra vuruluyor."),
        S(.68, "Japan loses four fleet carriers and some 3,000 men; America loses the Yorktown. The Pacific war turns.",
               "Japonya dört büyük uçak gemisini ve 3.000 kadar adamını, Amerika ise Yorktown'u kaybediyor. Pasifik'te savaşın yönü dönüyor.")
      ] },
    { s: "noir", d: 12, p: { desk: 1, lamp: 1, papers: 1 },
      sub: [
        S(.04, "12 June, Amsterdam. Anne Frank turns thirteen and makes the checked album she is given into her diary.",
               "12 Haziran, Amsterdam. On üç yaşına basan Anne Frank, hediye edilen kareli defteri günlüğü yapıyor."),
        S(.42, "ANNE FRANK: “I hope I will be able to confide everything to you, as I have never been able to confide in anyone, and I hope you will be a great source of comfort and support.”",
               "ANNE FRANK: “Umarım şimdiye dek kimseye açamadığım her şeyi sana açabilirim; umarım bana büyük bir teselli ve destek kaynağı olursun.”")
      ] },
    { s: "desert", d: 8, p: { tanks: 3, dust: 1, guns: 1 },
      sub: [
        S(.05, "21 June. Tobruk falls to Rommel in a single day; some 33,000 men surrender.",
               "21 Haziran. Tobruk tek günde Rommel'in eline geçiyor; 33.000 kadar asker teslim oluyor."),
        S(.5,  "CHURCHILL, recalling the moment in his memoirs: “Defeat is one thing; disgrace is another.”",
               "CHURCHILL, o anı anılarında anlatırken: “Yenilgi başka şeydir, rezillik başka.”")
      ] },
    { s: "map", d: 10, p: {
        labels: [L(.2, .3, "KURSK", "KURSK"), L(.66, .4, "STALINGRAD", "STALİNGRAD"), L(.78, .2, "VOLGA", "VOLGA"),
                 L(.6, .84, "CAUCASUS", "KAFKASYA"), L(.16, .8, "SEVASTOPOL", "SİVASTOPOL")],
        arrows: [[.18, .36, .6, .42], [.3, .58, .56, .8]], dots: [[.14, .76]], compass: 1 },
      sub: [
        S(.05, "28 June. Case Blue opens — the German summer offensive toward the Volga and the oil of the Caucasus.",
               "28 Haziran. Mavi Harekât başlıyor — Volga'ya ve Kafkasya petrolüne yönelen Alman yaz taarruzu."),
        S(.55, "In Crimea the last assault on Sevastopol has raged since 7 June. After 250 days of siege the city falls on 4 July.",
               "Kırım'da Sivastopol'a son saldırı 7 Haziran'dan beri sürüyor. 250 günlük kuşatmanın ardından şehir 4 Temmuz'da düşüyor.")
      ] }
  ] };

  /* ───────────────────────── JULY 1942 ───────────────────────── */
  F["1942-07"] = { shots: [
    title("JULY 1942", "TEMMUZ 1942", "Not a Step Back", "Bir Adım Bile Geri Yok"),
    { s: "desert", d: 8, p: { tanks: 3, guns: 1, dust: 1, wire: 1 },
      sub: [
        S(.05, "1–27 July, El Alamein. About 100 kilometres west of Alexandria, Auchinleck's Eighth Army stops Rommel.",
               "1–27 Temmuz, El Alamein. İskenderiye'nin 100 kilometre kadar batısında Auchinleck'in 8. Ordusu Rommel'i durduruyor."),
        S(.55, "Neither side can break through. Egypt and the Suez Canal are safe — for now.",
               "İki taraf da yarıp geçemiyor. Mısır ve Süveyş Kanalı şimdilik güvende.")
      ] },
    { s: "naval", d: 11, p: { ships: 5, types: ["liner", "liner", "small", "liner", "warship"], skyMode: "day", ice: 1, convoy: 1, planes: 2, sink: 1, sinkIdx: 1 },
      sub: [
        S(.04, "4 July, the Barents Sea. Convoy PQ 17 is carrying tanks and aircraft to Russia when the Admiralty fears the Tirpitz is at sea.",
               "4 Temmuz, Barents Denizi. PQ 17 konvoyu Rusya'ya tank ve uçak taşırken Amirallik, Tirpitz'in denize açıldığından korkuyor."),
        S(.38, "THE ADMIRALTY, that evening: “Convoy is to scatter.”",
               "AMİRALLİK, o akşam: “Konvoy dağılacaktır.”"),
        S(.56, "Alone in the endless Arctic daylight, the merchantmen are hunted down by U-boats and aircraft. 24 of 35 are sunk; the Tirpitz never reaches them.",
               "Bitmeyen kutup gündüzünde yalnız kalan ticaret gemileri denizaltılarca ve uçaklarca tek tek avlanıyor. 35 gemiden 24'ü batıyor; Tirpitz ise onlara hiç ulaşmıyor.")
      ] },
    { s: "march", d: 10, p: { n: 9, mood: "weary" },
      sub: [
        S(.04, "28 July. With the Germans on the Don, Stalin issues Order No. 227. It is not printed for the public — it is read aloud to every unit.",
               "28 Temmuz. Almanlar Don'a dayanmışken Stalin 227 sayılı emri çıkarıyor. Emir halka duyurulmuyor; her birliğe yüksek sesle okunuyor."),
        S(.42, "ORDER No. 227: “Not a step back!”",
               "STALİN'İN 227 SAYILI EMRİ: “Bir adım bile geri yok!”"),
        S(.64, "Penal battalions and blocking detachments behind the lines will enforce it.",
               "Ceza taburları ve cephe gerisindeki engelleme birlikleri emri zorla uygulatacak.")
      ] },
    { s: "train", d: 9, p: { grim: 1 },
      sub: [
        S(.05, "22 July, Warsaw. The “Great Action” begins — every day, trains leave the ghetto.",
               "22 Temmuz, Varşova. “Büyük Operasyon” başlıyor — gettodan her gün trenler kalkıyor."),
        S(.5,  "They go to Treblinka, a new death camp opened on the 23rd. Nearly all who arrive are murdered within hours.",
               "Trenler 23'ünde açılan yeni ölüm kampı Treblinka'ya gidiyor. Gelenlerin neredeyse tamamı birkaç saat içinde öldürülüyor.")
      ] },
    { s: "memorial", d: 9, p: { candles: 6, names: 1 },
      sub: [
        S(.05, "23 July. Adam Czerniaków, head of the ghetto's Jewish council, takes his own life rather than organise the deportations.",
               "23 Temmuz. Gettonun Yahudi konseyinin başkanı Adam Czerniaków, sürgünleri örgütlemektense kendi canına kıyıyor."),
        S(.54, "By 21 September some 265,000 people from the Warsaw ghetto have been deported to their deaths.",
               "21 Eylül'e dek Varşova gettosundan 265.000 kadar insan ölüme gönderiliyor.")
      ] }
  ] };

  /* ───────────────────────── AUGUST 1942 ───────────────────────── */
  F["1942-08"] = { shots: [
    title("AUGUST 1942", "AĞUSTOS 1942", "Red Sky over the Volga", "Volga'da Kızıl Gök"),
    { s: "landing", d: 9, p: { jungle: 1, craft: 4 },
      sub: [
        S(.05, "7 August. Some 11,000 US Marines land on Guadalcanal in the Solomon Islands — America's first offensive of the war.",
               "7 Ağustos. 11.000 kadar ABD deniz piyadesi Solomon Adaları'ndaki Guadalcanal'a çıkıyor — Amerika'nın savaştaki ilk taarruzu."),
        S(.56, "They seize a half-built Japanese airfield and name it Henderson Field.",
               "Yarım kalmış bir Japon havaalanını ele geçirip adını Henderson Field koyuyorlar.")
      ] },
    { s: "naval", d: 8, p: { ships: 4, types: ["warship", "warship", "warship", "warship"], skyMode: "night", flash: 1, sink: 1, sinkIdx: 1 },
      sub: [
        S(.05, "8–9 August, off Savo Island. Japanese cruisers strike in the dark and sink four Allied heavy cruisers in well under an hour.",
               "8–9 Ağustos, Savo Adası açıkları. Japon kruvazörleri karanlıkta saldırıp bir saat bile dolmadan dört Müttefik ağır kruvazörünü batırıyor."),
        S(.58, "More than 1,000 Allied sailors die. The transports withdraw, leaving the Marines short of supplies.",
               "1.000'i aşkın Müttefik denizci ölüyor. Nakliye gemileri çekiliyor; deniz piyadeleri ikmalsiz kalıyor.")
      ] },
    { s: "conf", d: 9, p: { n: 2, mood: "tense" },
      sub: [
        S(.05, "12–16 August, the Kremlin. Churchill meets Stalin for the first time — to tell him there will be no second front in Europe in 1942.",
               "12–16 Ağustos, Kremlin. Churchill, Stalin'le ilk kez yüz yüze görüşüyor — ona 1942'de Avrupa'da ikinci cephe açılmayacağını söylemek için."),
        S(.56, "CHURCHILL, later: “It was like carrying a large lump of ice to the North Pole.”",
               "CHURCHILL, sonradan: “Kuzey Kutbu'na koca bir buz kütlesi taşımak gibiydi.”")
      ] },
    { s: "landing", d: 9, p: { cliff: 1, tracers: 1, smoke: 1, craft: 4 },
      sub: [
        S(.05, "19 August, Dieppe. Some 6,000 men, most of them Canadians, raid the French coast.",
               "19 Ağustos, Dieppe. Çoğu Kanadalı 6.000 kadar asker Fransız kıyısına baskın yapıyor."),
        S(.45, "It is over within hours. Of about 5,000 Canadians, more than 3,300 are killed, wounded or captured — a costly lesson for the invasion to come.",
               "Birkaç saatte her şey bitiyor. 5.000 kadar Kanadalıdan 3.300'ü aşkını ölüyor, yaralanıyor ya da esir düşüyor — gelecek çıkarma için pahalı bir ders.")
      ] },
    { s: "city", d: 10, p: { skyMode: "red", burn: 1, bombs: 1, planes: 5 },
      sub: [
        S(.05, "23 August. German tanks reach the Volga just north of Stalingrad. That afternoon the Luftwaffe begins to set the city on fire.",
               "23 Ağustos. Alman tankları Stalingrad'ın hemen kuzeyinde Volga'ya ulaşıyor. O öğleden sonra Luftwaffe şehri ateşe vermeye başlıyor."),
        S(.55, "Oil tanks and wooden suburbs burn; thousands of civilians die. By the river, the young women of an anti-aircraft regiment turn their guns on the tanks.",
               "Petrol depoları ve ahşap mahalleler yanıyor; binlerce sivil ölüyor. Nehir kıyısında bir uçaksavar alayının genç kadın topçuları namlularını tanklara çeviriyor.")
      ] }
  ] };

  /* ───────────────────────── SEPTEMBER 1942 ───────────────────────── */
  F["1942-09"] = { shots: [
    title("SEPTEMBER 1942", "EYLÜL 1942", "Measured in Metres", "Metreyle Ölçülen Savaş"),
    { s: "barricade", d: 10, p: { fires: 1, ruins: 1, n: 6 },
      sub: [
        S(.04, "13 September. The Germans storm the centre of Stalingrad. On the night of the 14th, Rodimtsev's 13th Guards Division crosses the Volga under fire.",
               "13 Eylül. Almanlar Stalingrad'ın merkezine yükleniyor. 14'ünü 15'ine bağlayan gece Rodimtsev'in 13. Muhafız Tümeni ateş altında Volga'yı geçiyor."),
        S(.5,  "The concrete grain elevator holds out for a week. Mamayev Kurgan, the hill above the city, changes hands again and again. The Germans call it Rattenkrieg — the war of the rats.",
               "Beton tahıl ambarı bir hafta direniyor. Şehre hâkim Mamayev Kurgan tepesi defalarca el değiştiriyor. Almanlar buna Rattenkrieg, yani “fare savaşı” diyor.")
      ] },
    { s: "noir", d: 11, p: { desk: 1, lamp: 1, papers: 1 },
      sub: [
        S(.04, "GENERAL HANS DOERR, a German staff officer at Stalingrad, writing in 1955: “The mile, as a measure of distance, was replaced by the yard.”",
               "STALİNGRAD'DA BULUNMUŞ ALMAN KURMAY SUBAYI GENERAL HANS DOERR, 1955'te: “Mesafe ölçüsü olarak milin yerini yarda aldı.”"),
        S(.42, "DOERR: “For every house, workshop, water-tower, railway embankment, wall, cellar and every pile of ruins, a bitter battle was waged.”",
               "DOERR: “Her ev, her atölye, her su kulesi, her demiryolu seti, her duvar, her mahzen ve her yıkıntı yığını için çetin bir savaş verildi.”")
      ] },
    { s: "landing", d: 10, p: { jungle: 1, craft: 2, smoke: 1 },
      sub: [
        S(.05, "New Guinea. At Milne Bay, Australian troops throw a Japanese landing back into the sea — one of Japan's first defeats on land.",
               "Yeni Gine. Milne Körfezi'nde Avustralya birlikleri bir Japon çıkarmasını denize döküyor — Japonya'nın karadaki ilk yenilgilerinden biri."),
        S(.52, "On the Kokoda Track the Japanese get within about 50 kilometres of Port Moresby — then, late in the month, they are ordered back.",
               "Kokoda Yolu'nda Japonlar Port Moresby'ye 50 kilometre kadar yaklaşıyor — ama ay sonunda geri çekilme emri alıyorlar.")
      ] },
    { s: "map", d: 11, p: {
        labels: [L(.6, .3, "STALINGRAD", "STALİNGRAD"), L(.7, .5, "CAUCASUS", "KAFKASYA"), L(.42, .7, "EL ALAMEIN", "EL ALAMEIN"),
                 L(.14, .32, "ATLANTIC", "ATLANTİK")],
        front: [[.56, .06], [.58, .22], [.62, .32], [.68, .48], [.6, .56]],
        stain: { x: .38, y: .36, r: .28 }, dots: [[.6, .32], [.42, .66]], compass: 1 },
      sub: [
        S(.04, "September is the high tide of the Axis. Its armies stand on the Volga, in the Caucasus, at El Alamein and in the mountains above Port Moresby.",
               "Eylül, Mihver'in en yüksek dalgası. Orduları Volga'da, Kafkasya'da, El Alamein'da ve Port Moresby'nin yukarısındaki dağlarda."),
        S(.44, "In August German mountain troops climbed Mount Elbrus. They will never reach Grozny or Baku.",
               "Ağustosta Alman dağ birlikleri Elbruz'a tırmandı. Ama Grozni'ye ve Bakü'ye hiçbir zaman ulaşamayacaklar."),
        S(.7,  "At Alam el Halfa, 30 August – 5 September, Rommel's last push toward the Nile fails.",
               "Alam Halfa'da, 30 Ağustos – 5 Eylül arasında, Rommel'in Nil'e son atılımı boşa çıkıyor.")
      ] }
  ] };

  /* ───────────────────────── OCTOBER 1942 ───────────────────────── */
  F["1942-10"] = { shots: [
    title("OCTOBER 1942", "EKİM 1942", "The Barrage", "Baraj Ateşi"),
    { s: "barricade", d: 9, p: { fires: 1, ruins: 1, n: 5 },
      sub: [
        S(.05, "14 October, Stalingrad. The heaviest German assault yet takes the Tractor Factory. The defenders cling to a strip of riverbank a few hundred metres deep.",
               "14 Ekim, Stalingrad. Almanların en ağır saldırısı Traktör Fabrikası'nı düşürüyor. Savunmacılar birkaç yüz metre derinliğindeki bir kıyı şeridine tutunuyor."),
        S(.58, "Every night, boats bring men and ammunition across the Volga under fire.",
               "Her gece kayıklar ateş altında Volga'yı geçip asker ve cephane taşıyor.")
      ] },
    { s: "desert", d: 10, p: { night: 1, guns: 1 },
      sub: [
        S(.05, "23 October, El Alamein. At 21:40 nearly 900 British guns open fire along the whole front at once.",
               "23 Ekim, El Alamein. Saat 21.40'ta 900'e yakın İngiliz topu bütün cephe boyunca aynı anda ateş açıyor."),
        S(.52, "Behind the barrage, sappers clear lanes through the minefields the Germans call the Devil's Gardens.",
               "Baraj ateşinin ardından istihkâmcılar, Almanların “Şeytan Bahçeleri” dediği mayın tarlalarında geçit açıyor.")
      ] },
    { s: "desert", d: 9, p: { tanks: 5, dust: 1, guns: 1 },
      sub: [
        S(.05, "Montgomery's Eighth Army has about twice as many tanks as Rommel. For twelve days the two armies grind each other down.",
               "Montgomery'nin 8. Ordusu'nun tankları Rommel'inkilerin iki katı kadar. On iki gün boyunca iki ordu birbirini yıpratıyor."),
        S(.56, "In early November the Axis line will break, and Rommel will retreat west — never to return to Egypt.",
               "Kasım başında Mihver hattı çökecek; Rommel batıya çekilecek ve Mısır'a bir daha dönemeyecek.")
      ] },
    { s: "naval", d: 10, p: { ships: 3, types: ["carrier", "warship", "carrier"], skyMode: "day", planes: 5, flash: 1, burnIdx: 0 },
      sub: [
        S(.05, "Guadalcanal, 23–26 October. The Japanese army throws itself at Henderson Field and is thrown back with heavy losses.",
               "Guadalcanal, 23–26 Ekim. Japon ordusu Henderson Field'a yükleniyor ve ağır kayıplarla püskürtülüyor."),
        S(.52, "26 October, Santa Cruz. The carrier Hornet is sunk. Japan wins the day but loses veteran aircrew it cannot replace.",
               "26 Ekim, Santa Cruz. Hornet uçak gemisi batıyor. Günü Japonya kazanıyor, ama yerini dolduramayacağı deneyimli pilotlarını yitiriyor.")
      ] }
  ] };

  /* ───────────────────────── NOVEMBER 1942 ───────────────────────── */
  F["1942-11"] = { shots: [
    title("NOVEMBER 1942", "KASIM 1942", "The End of the Beginning", "Başlangıcın Sonu"),
    { s: "landing", d: 12, p: { craft: 5, smoke: 1 },
      sub: [
        S(.03, "8 November. Operation Torch — American and British troops land in French North Africa at Casablanca, Oran and Algiers.",
               "8 Kasım. Meşale Harekâtı — Amerikan ve İngiliz birlikleri Fransız Kuzey Afrikası'nda Kazablanka, Oran ve Cezayir'e çıkıyor."),
        S(.34, "Vichy forces resist until Admiral Darlan orders a ceasefire. Hitler occupies the rest of France; on the 27th the French fleet at Toulon scuttles itself.",
               "Vichy kuvvetleri Amiral Darlan ateşkes emri verene dek direniyor. Hitler Fransa'nın geri kalanını işgal ediyor; 27'sinde Toulon'daki Fransız filosu kendini batırıyor."),
        S(.68, "CHURCHILL, 10 November: “Now this is not the end. It is not even the beginning of the end. But it is, perhaps, the end of the beginning.”",
               "CHURCHILL, 10 Kasım: “Bu son değil. Sonun başlangıcı bile değil. Ama belki de başlangıcın sonu.”")
      ] },
    { s: "radio", d: 9, p: { mic: 1 },
      sub: [
        S(.05, "8 November, Munich. Hitler addresses the party's old guard — and boasts about Stalingrad.",
               "8 Kasım, Münih. Hitler partinin eski kadrosuna konuşuyor ve Stalingrad'la övünüyor."),
        S(.4,  "HITLER: “I wanted to reach the Volga… at a particular city. By chance it bears the name of Stalin himself.”",
               "HİTLER: “Volga'ya ulaşmak istiyordum… belirli bir şehirde. Tesadüf bu ya, o şehir Stalin'in kendi adını taşıyor.”"),
        S(.76, "He assures the hall that only a few small pockets are left to take.",
               "Salondakilere, alınacak yalnızca birkaç küçük cep kaldığını söylüyor.")
      ] },
    { s: "map", d: 9, p: {
        labels: [L(.56, .44, "STALINGRAD", "STALİNGRAD"), L(.38, .54, "KALACH", "KALAÇ"), L(.24, .26, "DON", "DON"), L(.76, .26, "VOLGA", "VOLGA")],
        arrows: [[.3, .14, .39, .48], [.64, .82, .42, .57]], dots: [[.4, .52]], stain: { x: .5, y: .47, r: .08 }, compass: 1 },
      sub: [
        S(.05, "19 November. Operation Uranus — the Red Army smashes the Romanian armies guarding the flanks north and south of Stalingrad.",
               "19 Kasım. Uranüs Harekâtı — Kızıl Ordu, Stalingrad'ın kuzeyinde ve güneyinde kanatları koruyan Rumen ordularını ezip geçiyor."),
        S(.55, "On the 23rd the two pincers meet at Kalach. Between 250,000 and 300,000 Axis soldiers are trapped.",
               "23'ünde iki kıskaç Kalaç'ta birleşiyor. 250.000 ile 300.000 arasında Mihver askeri çemberde kalıyor.")
      ] },
    { s: "winter", d: 8, p: { tanks: 4, n: 6, dir: 1 },
      sub: [
        S(.06, "The Sixth Army is sealed in. Hitler forbids a breakout; Göring promises to supply it by air.",
               "6. Ordu çembere alındı. Hitler çıkışı yasaklıyor; Göring orduyu havadan besleyeceğine söz veriyor.")
      ] },
    { s: "naval", d: 9, p: { ships: 4, types: ["warship", "warship", "warship", "warship"], skyMode: "night", flash: 1, sink: 1, sinkIdx: 2 },
      sub: [
        S(.05, "12–15 November, Guadalcanal. In two savage night battles the US Navy turns back a Japanese convoy bringing reinforcements.",
               "12–15 Kasım, Guadalcanal. İki çetin gece çarpışmasında ABD Donanması, takviye taşıyan bir Japon konvoyunu geri çeviriyor."),
        S(.52, "Two American admirals are killed; the cruiser Juneau goes down with the five Sullivan brothers. Japan loses the battleships Hiei and Kirishima.",
               "İki Amerikan amirali ölüyor; Juneau kruvazörü beş Sullivan kardeşle birlikte batıyor. Japonya Hiei ve Kirishima zırhlılarını kaybediyor.")
      ] }
  ] };

  /* ───────────────────────── DECEMBER 1942 ───────────────────────── */
  F["1942-12"] = { shots: [
    title("DECEMBER 1942", "ARALIK 1942", "A New World", "Yeni Bir Dünya"),
    { s: "winter", d: 10, p: { tanks: 4, blizzard: 1, n: 5, dir: 1 },
      sub: [
        S(.05, "12 December. Operation Winter Storm — Manstein's panzers drive north to break through to the trapped Sixth Army.",
               "12 Aralık. Kış Fırtınası Harekâtı — Manstein'ın tankları kuşatılmış 6. Ordu'ya ulaşmak için kuzeye yükleniyor."),
        S(.5,  "They come within about 50 kilometres of the pocket, but the Sixth Army does not move. On the 16th a new Soviet offensive shatters the Italian army on the Don.",
               "Çembere 50 kilometre kadar yaklaşıyorlar; ama 6. Ordu yerinden kıpırdamıyor. 16'sında yeni bir Sovyet taarruzu Don'daki İtalyan ordusunu dağıtıyor.")
      ] },
    { s: "factory", d: 11, p: { sparks: 1 },
      sub: [
        S(.04, "2 December, Chicago. Beneath the stands of Stagg Field, Enrico Fermi's pile of graphite and uranium achieves the first controlled nuclear chain reaction.",
               "2 Aralık, Chicago. Stagg Field tribünlerinin altında Enrico Fermi'nin grafit ve uranyum yığını, ilk denetimli nükleer zincirleme tepkimeyi gerçekleştiriyor."),
        S(.42, "COMPTON, telephoning James Conant in an improvised code: “…the Italian navigator has just landed in the new world.”",
               "COMPTON, James Conant'ı arayıp o an uydurduğu şifreyle: “…İtalyan denizci az önce yeni dünyaya ayak bastı.”"),
        S(.76, "COMPTON, asked about the natives: “Everyone landed safe and happy.”",
               "COMPTON, yerliler sorulunca: “Herkes sağ salim ve mutlu karaya çıktı.”")
      ] },
    { s: "memorial", d: 8, p: { candles: 6, names: 1 },
      sub: [
        S(.05, "17 December. Eleven Allied governments and the Free French publicly condemn the murder of Europe's Jews. In the House of Commons, members stand in silence.",
               "17 Aralık. On bir Müttefik hükümeti ve Özgür Fransızlar, Avrupa Yahudilerinin katledilişini açıkça kınıyor. Avam Kamarası'nda milletvekilleri saygı duruşunda bulunuyor."),
        S(.56, "THE ALLIED DECLARATION: “…this bestial policy of cold-blooded extermination.”",
               "MÜTTEFİK BİLDİRİSİ: “…bu vahşi, soğukkanlı imha politikası.”")
      ] },
    { s: "noir", d: 7, p: { figure: 1, lamp: 1, blinds: 1 },
      sub: [
        S(.06, "24 December, Algiers. Admiral Darlan, whom the Allies had accepted as French leader in North Africa, is shot dead by a young monarchist.",
               "24 Aralık, Cezayir. Müttefiklerin Kuzey Afrika'da Fransız lideri olarak kabul ettiği Amiral Darlan, genç bir kralcı tarafından vurularak öldürülüyor.")
      ] },
    { s: "winter", d: 10, p: { fires: 1, n: 5 },
      sub: [
        S(.05, "Inside the pocket, rations are cut again and again. The airlift brings barely a third of the 300 tons a day the army needs.",
               "Çemberin içinde tayınlar durmadan azalıyor. Hava köprüsü, ordunun günde gereksindiği 300 tonun ancak üçte birini getirebiliyor."),
        S(.54, "On Christmas Eve an army doctor, Kurt Reuber, draws a Madonna on the back of a Soviet map and writes three words — “Light, Life, Love.”",
               "Noel arifesinde ordu doktoru Kurt Reuber, bir Sovyet haritasının arkasına Meryem Ana'yı çiziyor ve üç kelime yazıyor — “Işık, Hayat, Sevgi.”")
      ] }
  ] };
})(window.WW2FILMS);
