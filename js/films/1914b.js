/* The Great War — films for July–December 1914 (ids "1914-07" … "1914-12").
   Screenplay format: see docs/film-dsl.md. Facts follow research/y1914.md (with its ✗ corrections).
   Every part runs at least two minutes. Quotation marks in subtitles:
   q:"doc" documented, q:"para" close paraphrase, q:"att" attributed or unverified wording. */

Object.assign(GW.SPEAKERS, {
  hoyos: ["Count Alexander Hoyos", "Kont Alexander Hoyos"],
  tschirschky: ["Ambassador Tschirschky", "Büyükelçi Tschirschky"],
  williams: ["Rifleman Graham Williams", "Er Graham Williams"]
});

/* ======================= JULY 1914 ======================= */
GW.film("1914-07", {
  title: ["Thirty-Seven Days", "Otuz Yedi Gün"],
  date: ["July 1914", "Temmuz 1914"],
  mood: "amber",
  poster: [1, 1, 0.3],
  topics: [
    {
      title: ["The Blank Cheque", "Açık Çek"],
      when: ["Potsdam, Berlin and Vienna, 4–7 July 1914", "Potsdam, Berlin ve Viyana, 4–7 Temmuz 1914"],
      shots: [
        {
          set: "map", mood: "amber", cam: { m: "push", at: "vienna", k1: 1.14 },
          o: { view: [8, 32, 41.5, 56], title: ["Vienna asks Berlin", "Viyana Berlin'e soruyor"], sub: ["The first week of July 1914", "Temmuz 1914'ün ilk haftası"],
            stamp: ["Secret", "Gizli"], places: ["vienna", "berlin", "belgrade", "sarajevo"],
            pins: [{ at: "vienna", side: "c", t: 0.08, label: ["Austria-Hungary", "Avusturya-Macaristan"] }, { at: "belgrade", side: "e", t: 0.13, label: ["Serbia", "Sırbistan"] },
              { at: "warsaw", side: "e", t: 0.24, label: ["Russia", "Rusya"] }, { at: "berlin", side: "c", t: 0.42, label: ["Germany", "Almanya"] }],
            routes: [{ pts: ["vienna", "berlin"], side: "c", ship: false, at: [0.5, 0.8] }],
            rings: [{ at: "belgrade", t: 0.75, r: 36 }] },
          beats: [
            { who: "nar", say: ["Sarajevo gave the hawks in Vienna their chance to settle accounts with Serbia. But Russia was Serbia's protector, and Austria-Hungary would not move without Germany.",
              "Saraybosna, Viyana'daki savaş yanlılarına Sırbistan'la hesaplaşma fırsatı verdi. Ama Rusya Sırbistan'ın hamisiydi; Avusturya-Macaristan Almanya olmadan harekete geçemezdi."] },
            { who: "nar", say: ["So on 4 July Count Alexander Hoyos, a senior Foreign Ministry official, took the night train to Berlin. He carried a letter from Franz Joseph: Serbia must cease to be a power in the Balkans.",
              "Bu yüzden 4 Temmuz'da Dışişleri'nin üst düzey memurlarından Kont Alexander Hoyos gece treniyle Berlin'e gitti. Taşıdığı mektuba göre Sırbistan, Balkanlar'da bir güç olmaktan çıkmalıydı."] }
          ]
        },
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [820, 560], k1: 1.14 },
          where: ["The Kaiser's desk · early July 1914", "Kayzer'in masası · Temmuz 1914 başı"],
          o: { kind: "office", outside: "trees", mapView: "balkans", hour: 9 },
          cast: [
            { id: "wilhelm", k: "kaiser", x: 820, act: "sign" },
            { id: "aide", k: "officer", side: "de", hat: "bare", x: 1150, face: -1, act: "attention" }
          ],
          beats: [
            { who: "nar", say: ["The Kaiser's own mood was plain. His ambassador in Vienna, Heinrich von Tschirschky, reported on 30 June that he was urging calm. Wilhelm covered the report with angry notes.",
              "Kayzer'in ruh hâli açıktı. Viyana Büyükelçisi Heinrich von Tschirschky, 30 Haziran tarihli raporunda itidal tavsiye ettiğini yazmıştı. Wilhelm raporu öfkeli notlarla doldurdu."] },
            { who: "wilhelm", q: "doc", src: "Wilhelm II's marginal notes on Tschirschky's report of 30 June 1914, read in early July: 'Jetzt oder nie!' … 'Mit den Serben muss aufgeräumt werden, und zwar bald.' (Geiss, Julikrise und Kriegsausbruch 1914)",
              say: ["Now or never! … The Serbs must be disposed of, and that right soon!", "Ya şimdi ya hiç! … Sırpların hakkından gelinmeli, hem de bir an önce!"], hold: 1200 }
          ]
        },
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [800, 580], k1: 1.1 },
          where: ["Potsdam, 5 July · Berlin, 6 July 1914", "Potsdam, 5 Temmuz · Berlin, 6 Temmuz 1914"],
          o: { kind: "palace", portrait: "kaiser", windows: 2, outside: "trees", chandeliers: [[800, 150, 0.8]],
            props: [{ k: "table", x: 800, w: 380, cloth: true, front: true }] },
          cast: [
            { id: "wilhelm", k: "kaiser", x: 560, paper: true },
            { id: "szogyeny", k: "diplomat", hat: "bare", x: 1040, face: -1, act: "read", paper: true },
            { id: "bethmann", k: "minister", mus: "beard", x: -300 },
            { id: "hoyos", k: "diplomat", hat: "bare", x: 1800, face: -1, depth: 0.96 }
          ],
          beats: [
            { who: "nar", say: ["On 5 July, over lunch at the Neues Palais in Potsdam, the Austro-Hungarian ambassador, Count László Szőgyény, gave the Kaiser the letter and the memorandum.",
              "5 Temmuz'da Potsdam'daki Yeni Saray'da öğle yemeğinde Avusturya-Macaristan Büyükelçisi Kont László Szőgyény, mektupla muhtırayı Kayzer'e sundu."],
              cue: "+3 szogyeny:bow +5.5 wilhelm:read +6 szogyeny:stand" },
            { who: "nar", say: ["Wilhelm promised Germany's faithful support, whatever Vienna did against Serbia and even if Russia intervened. Vienna, he said, should not delay.",
              "Wilhelm, Viyana Sırbistan'a karşı ne yaparsa yapsın, Rusya araya girse bile Almanya'nın sadık desteğini vaat etti. Ona göre Viyana hiç beklememeliydi."],
              cue: "+1.5 wilhelm:point:1.6" },
            { who: "nar", say: ["Next day the Chancellor, Theobald von Bethmann Hollweg, confirmed the pledge to Szőgyény and Hoyos and urged swift action. The ambassador wired Vienna:",
              "Ertesi gün Şansölye Theobald von Bethmann Hollweg bu sözü Szőgyény ile Hoyos'a teyit etti ve hızla harekete geçilmesini önerdi. Büyükelçi Viyana'ya şu telgrafı çekti:"],
              cue: "wilhelm:walk:-300 +4 bethmann:walk:560 hoyos:walk:1240 +10 bethmann:point:1.7" },
            { who: "szogyeny", q: "doc", src: "Szőgyény's telegram to Vienna, 6 July 1914, reporting the Chancellor (Geiss, July 1914; 1914-1918-online, 'Germany's Blank Cheque')",
              say: ["…whatever way we decide, we may always be certain that we will find Germany at our side…", "…nasıl karar verirsek verelim, Almanya'yı her zaman yanımızda bulacağımızdan emin olabiliriz…"], hold: 800 },
            { who: "nar", say: ["Historians call this the 'blank cheque'. Nothing was signed: the pledge was spoken, and we know it from the ambassador's reports. Then the Kaiser left on his summer cruise.",
              "Tarihçiler buna 'açık çek' der. Hiçbir şey imzalanmadı: söz sözlü olarak verildi ve onu büyükelçinin raporlarından biliyoruz. Ardından Kayzer her yaz yaptığı deniz gezisine çıktı."] }
          ]
        },
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [800, 560], k1: 1.12 },
          where: ["Vienna · the Common Council of Ministers · 7 July 1914", "Viyana · Ortak Bakanlar Kurulu · 7 Temmuz 1914"],
          o: { kind: "club", props: [{ k: "table", x: 800, w: 480, cloth: true, papers: 3, front: true }] },
          cast: [
            { id: "conrad", k: "officer", side: "at", hat: "bare", x: 250, depth: 0.97 },
            { id: "berchtold", k: "minister", x: 430 },
            { id: "stuergkh", k: "minister", mus: "beard", x: 610, depth: 0.98 },
            { id: "tisza", k: "minister", mus: "beard", glasses: true, x: 1170, face: -1 }
          ],
          beats: [
            { who: "nar", say: ["On 7 July the Common Council of Ministers met in Vienna under the Foreign Minister, Count Leopold Berchtold. All but one of the men at the table wanted war with Serbia.",
              "7 Temmuz'da Ortak Bakanlar Kurulu, Dışişleri Bakanı Kont Leopold Berchtold başkanlığında Viyana'da toplandı. Masadakilerin biri dışında hepsi Sırbistan'la savaş istiyordu."],
              cue: "+2 berchtold:point:1.7" },
            { who: "nar", say: ["The exception was Count István Tisza, the prime minister of Hungary. He feared that a war would bring in Russia, and perhaps Romania too.",
              "Tek istisna, Macaristan Başbakanı Kont István Tisza'ydı. Bir savaşın Rusya'yı, belki Romanya'yı da işin içine çekeceğinden korkuyordu."] },
            { who: "tisza", q: "para", src: "Minutes of the Common Ministerial Council, Vienna, 7 July 1914 (Geiss 1967): Tisza would never consent to a surprise attack on Serbia without prior diplomatic action",
              say: ["I will never agree to a surprise attack on Serbia without a diplomatic step first.", "Önce diplomatik bir adım atılmadan Sırbistan'a ani bir saldırıya asla onay vermem."], hold: 700 },
            { who: "nar", say: ["The others wanted demands so harsh that Serbia would almost certainly refuse them. By the middle of July Tisza too came round, and the note was drafted.",
              "Diğerleri, Sırbistan'ın büyük olasılıkla reddedeceği kadar ağır talepler istiyordu. Temmuz ortasında Tisza da ikna oldu ve nota kaleme alındı."],
              cue: "+2 conrad:point:1.7 +5 tisza:turn" }
          ]
        }
      ]
    },
    {
      title: ["The Ultimatum", "Ültimatom"],
      when: ["19–28 July 1914", "19–28 Temmuz 1914"],
      shots: [
        {
          set: "skyline", mood: "dusk", cam: "panL",
          where: ["St Petersburg · 20–23 July 1914", "Petersburg · 20–23 Temmuz 1914"],
          o: { city: "petrograd", harbor: true },
          cast: [{ id: "france", k: "ship", ship: "dread", x: 1180, y: 760, s: 0.62, face: -1, lights: true }],
          beats: [
            { who: "nar", say: ["On 19 July the ministers in Vienna approved the text of the note. Then they waited, because France's leaders were on a state visit to Russia.",
              "19 Temmuz'da Viyana'daki bakanlar notanın metnini onayladı. Sonra beklediler, çünkü Fransa'nın liderleri Rusya'ya resmî bir ziyaret yapıyordu."] },
            { who: "nar", say: ["President Poincaré and Prime Minister Viviani were in St Petersburg from 20 to 23 July. Vienna held the note back until they had sailed, so the allies could not plan a reply face to face.",
              "Cumhurbaşkanı Poincaré ve Başbakan Viviani 20–23 Temmuz'da Petersburg'daydı. Viyana, müttefikler yüz yüze bir karşılık planlamasın diye notayı onlar denize açılana kadar bekletti."],
              cue: "+3 france:move:-500" }
          ]
        },
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [760, 580], k1: 1.12 },
          where: ["Belgrade · the Serbian Foreign Ministry · 23 July, 18.00", "Belgrad · Sırbistan Dışişleri Bakanlığı · 23 Temmuz, 18.00"],
          o: { kind: "office", outside: "city", city: "belgrade", mapView: "serbia", hour: 6 },
          cast: [
            { id: "pacu", k: "minister", x: 860, face: -1, paper: true },
            { id: "giesl", k: "diplomat", x: -200, paper: true }
          ],
          cue: "giesl:walk:560",
          beats: [
            { who: "nar", say: ["At six in the evening on 23 July, the Austro-Hungarian minister in Belgrade, Baron Wladimir Giesl, handed over the note. Serbia had forty-eight hours to answer.",
              "23 Temmuz akşamı saat altıda Avusturya-Macaristan'ın Belgrad elçisi Baron Wladimir Giesl notayı teslim etti. Sırbistan'ın cevap vermek için kırk sekiz saati vardı."],
              cue: "+4 giesl:point:1.5 +6.5 pacu:read +7 giesl:stand" },
            { who: "nar", say: ["Prime Minister Nikola Pašić was away campaigning for an election, so the Finance Minister, Lazar Paču, received it. After a preamble came ten numbered demands.",
              "Başbakan Nikola Paşiç seçim gezisindeydi; notayı Maliye Bakanı Lazar Paçu aldı. Bir girişin ardından on madde hâlinde talepler sıralanıyordu."] },
            { who: "nar", say: ["Serbia was to ban hostile propaganda, dismiss officers and officials named by Vienna, arrest suspects, and let Austro-Hungarian officials join the inquiry on its soil.",
              "Sırbistan düşmanca propagandayı yasaklayacak, Viyana'nın göstereceği subay ve memurları görevden alacak, şüphelileri tutuklayacak, soruşturmaya da Avusturya-Macaristanlı görevlileri katacaktı."] },
            { who: "nar", say: ["In London, the Foreign Secretary, Sir Edward Grey, told the Austrian ambassador he had never seen one independent state send another so formidable a document.",
              "Londra'da Dışişleri Bakanı Sir Edward Grey, Avusturya büyükelçisine, bağımsız bir devletin bir başkasına bu kadar ağır bir belge gönderdiğini hiç görmediğini söyledi."] }
          ]
        },
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [820, 580], k1: 1.1 },
          where: ["The Austro-Hungarian legation, Belgrade · 25 July, 17.55", "Avusturya-Macaristan elçiliği, Belgrad · 25 Temmuz, 17.55"],
          o: { kind: "palace", plain: true, carpet: false, portrait: true, windows: 2, chandeliers: [[800, 150, 0.8]] },
          cast: [
            { id: "giesl", k: "diplomat", hat: "bare", x: 1000, face: -1, paper: true },
            { id: "sec", k: "clerk", x: 1240, face: -1, bag: true, depth: 0.97 },
            { id: "pasic", k: "minister", mus: "beard", x: -200, paper: true }
          ],
          beats: [
            { who: "nar", say: ["On 24 July Russia's Council of Ministers agreed in principle to a partial mobilisation against Austria-Hungary. Serbia could now hope for Russian backing.",
              "24 Temmuz'da Rus Bakanlar Kurulu, Avusturya-Macaristan'a karşı kısmi seferberliği prensipte kabul etti. Sırbistan artık Rusya'nın desteğini umabilirdi."] },
            { who: "nar", say: ["Serbia ordered mobilisation on the afternoon of 25 July. Then, about five minutes before the deadline, Pašić himself brought the reply to the Austro-Hungarian legation.",
              "Sırbistan 25 Temmuz öğleden sonra seferberlik ilan etti. Sürenin dolmasına beş dakika kala da Paşiç cevabı bizzat Avusturya-Macaristan elçiliğine getirdi."],
              cue: "+2 pasic:walk:660 +8.5 pasic:point:1.5 +9.5 giesl:read" },
            { who: "nar", say: ["It accepted most of the demands, several with conditions, but it refused to let Austro-Hungarian officials take part in the inquiry on Serbian soil.",
              "Cevap taleplerin çoğunu, bazılarını çekinceli olarak kabul ediyor; ama Avusturya-Macaristanlı görevlilerin Sırp topraklarındaki soruşturmaya katılmasını reddediyordu."],
              cue: "pasic:stand" },
            { who: "nar", say: ["Giesl's orders were clear: anything short of full acceptance meant a break. He broke off relations, and within about half an hour he was on a train out of Belgrade.",
              "Giesl'in emri açıktı: tam kabul dışındaki her cevap ilişkilerin kesilmesi demekti. İlişkileri kesti ve yarım saat kadar sonra Belgrad'dan ayrılan bir trendeydi."],
              cue: "+5 giesl:walk:1800 +5.6 sec:walk:1800" }
          ]
        },
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [640, 560], k1: 1.14 },
          where: ["The Neues Palais, Potsdam · 28 July, morning", "Yeni Saray, Potsdam · 28 Temmuz, sabah"],
          o: { kind: "office", outside: "trees", mapView: "balkans", hour: 8 },
          cast: [
            { id: "wilhelm", k: "kaiser", x: 600, act: "read", paper: true },
            { id: "aide", k: "officer", side: "de", hat: "bare", x: 1120, face: -1, act: "attention" }
          ],
          beats: [
            { who: "nar", say: ["The Kaiser was back from his cruise, but he read the full Serbian reply only on the morning of 28 July. On his copy he wrote:",
              "Kayzer deniz gezisinden dönmüştü; ama Sırp cevabının tam metnini ancak 28 Temmuz sabahı okudu. Kendi nüshasının üzerine şunları yazdı:"] },
            { who: "wilhelm", q: "doc", src: "Wilhelm II's note on his copy of the Serbian reply, 28 July 1914: '… Ein großer moralischer Erfolg für Wien; aber damit fällt jeder Kriegsgrund fort …' (Geiss)",
              say: ["A brilliant performance for a time limit of only 48 hours. … A great moral victory for Vienna; but with it every reason for war drops away.",
                "Yalnızca 48 saatlik bir süre için parlak bir başarı. … Viyana için büyük bir manevi zafer; ama bununla birlikte savaş için her gerekçe ortadan kalkıyor."] },
            { who: "nar", say: ["He did not mean 'stop'. He proposed a 'halt in Belgrade': Austria would occupy the city as a pledge and go no further. The idea reached Vienna late, and watered down.",
              "Bu 'durun' demek değildi. Kayzer 'Belgrad'da dur' diye bir plan önerdi: Avusturya şehri rehin olarak alacak, daha ileri gitmeyecekti. Öneri Viyana'ya geç ve yumuşatılmış olarak ulaştı."],
              cue: "+2 wilhelm:point:1.75" }
          ]
        }
      ]
    },
    {
      title: ["Telegrams and Mobilisation", "Telgraflar ve Seferberlik"],
      when: ["28–31 July 1914", "28–31 Temmuz 1914"],
      shots: [
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [900, 580], k1: 1.1 },
          where: ["Vienna · the Foreign Ministry · 28 July, 11.10", "Viyana · Dışişleri Bakanlığı · 28 Temmuz, 11.10"],
          o: { kind: "office", outside: "city", city: "vienna", hour: 11, props: [{ k: "telegraph", x: 1230, s: 1.3, front: true }] },
          cast: [
            { id: "berchtold", k: "minister", x: 540, act: "read", paper: true },
            { id: "clerk", k: "clerk", x: 1230, act: "type", face: -1 }
          ],
          beats: [
            { who: "nar", say: ["Vienna did not wait. At 11.10 on 28 July, Berchtold's declaration of war on Serbia went out by ordinary telegraph, uncoded and in French, the language of diplomacy.",
              "Viyana beklemedi. 28 Temmuz'da saat 11.10'da Berchtold'un Sırbistan'a savaş ilanı, diplomasinin dili olan Fransızcayla ve şifresiz olarak sıradan telgrafla yola çıktı."],
              cue: "+2 berchtold:point:1.7" },
            { who: "nar", say: ["It went by way of Bucharest. Pašić received it at 12.30 in Niš, where the government had moved. At first he wondered whether it was a trick. It was one month to the day since Sarajevo.",
              "Telgraf Bükreş üzerinden gitti. Paşiç onu hükümetin taşındığı Niş'te saat 12.30'da aldı ve önce bir aldatmaca olabileceğini düşündü. Saraybosna'nın üzerinden tam bir ay geçmişti."] }
          ]
        },
        {
          set: "skyline", mood: "night", cam: { m: "push", hand: 0.4 },
          where: ["Belgrade · 29 July, about 01.00", "Belgrad · 29 Temmuz, saat 01.00 sularında"],
          o: { city: "belgrade", harbor: true, occ: "none" },
          cast: [
            { id: "bodrog", k: "ship", ship: "destroyer", x: 330, y: 752, s: 0.5, face: 1, rate: 3000 },
            { id: "temes", k: "ship", ship: "destroyer", x: 1260, y: 772, s: 0.56, face: -1, rate: 3400 }
          ],
          beats: [
            { who: "nar", say: ["A little after midnight, at about one o'clock on 29 July, three Austro-Hungarian river monitors on the Danube opened fire on Belgrade.",
              "Gece yarısını biraz geçe, 29 Temmuz'da saat bir sularında, Tuna'daki üç Avusturya-Macaristan nehir monitörü Belgrad'ı topa tutmaya başladı."],
              cue: "+2.5 bodrog:fire +3.2 boom:760:612:0.8:0.6 +4.4 temes:fire +5.1 boom:1010:600:0.9:0.6 shake:5 +8.6 boom:560:622:0.7:0.6" },
            { who: "nar", say: ["The Bodrog, the Temes and the Szamos fired the first hostile shots of the war. The Serbian capital lay right on the frontier, facing Austria-Hungary across the rivers.",
              "Bodrog, Temes ve Szamos savaşın ilk düşmanca atışlarını yaptı. Sırp başkenti tam sınırdaydı; nehirlerin karşı kıyısı Avusturya-Macaristan'dı."],
              cue: "+1 boom:880:606:1:0.6 shake:6 +5 boom:680:618:0.8:0.6" }
          ]
        },
        {
          set: "hall", mood: "night", cam: { m: "push", at: [800, 560], k1: 1.12 },
          where: ["Peterhof, near St Petersburg · 29–30 July 1914", "Peterhof, Petersburg yakınları · 29–30 Temmuz 1914"],
          o: { kind: "palace", windows: 3, outside: "trees", chandeliers: [[560, 190, 0.9], [1040, 190, 0.9]] },
          cast: [
            { id: "nicholas", k: "tsar", x: 600, act: "read", paper: true },
            { id: "sazonov", k: "minister", mus: "brush", x: 1080, face: -1 }
          ],
          beats: [
            { who: "nar", say: ["At about one in the morning on 29 July, Tsar Nicholas II telegraphed his cousin the Kaiser, in English. They signed themselves 'Nicky' and 'Willy'.",
              "29 Temmuz gecesi saat bir sularında Çar II. Nikola, kuzeni Kayzer'e İngilizce bir telgraf çekti. Telgraflarını 'Nicky' ve 'Willy' diye imzalıyorlardı."] },
            { who: "nicholas", q: "doc", src: "Nicholas II to Wilhelm II, telegram of 29 July 1914, sent about 1 a.m.; original in English (BYU WWI Document Archive)",
              say: ["An ignoble war has been declared to a weak country. … I beg you in the name of our old friendship to do what you can to stop your allies from going too far.",
                "Zayıf bir ülkeye alçakça bir savaş ilan edildi. … Eski dostluğumuz adına, müttefiklerinizin fazla ileri gitmesini önlemek için elinizden geleni yapmanızı rica ediyorum."] },
            { who: "nar", say: ["It crossed with a telegram from the Kaiser. Russia announced a partial mobilisation. The Tsar signed a general order too, then cancelled it that night after another telegram from Willy.",
              "Telgraf, Kayzer'in gönderdiği bir telgrafla yolda kesişti. Rusya kısmi seferberlik ilan etti. Çar genel seferberlik emrini de imzaladı; ama Willy'nin yeni telgrafı üzerine o gece iptal etti."] },
            { who: "nar", say: ["On 30 July the Foreign Minister, Sergei Sazonov, persuaded him that a partial mobilisation would wreck the army's plans. General mobilisation began on 31 July.",
              "30 Temmuz'da Dışişleri Bakanı Sergey Sazonov, kısmi seferberliğin ordunun planlarını altüst edeceğine onu ikna etti. Genel seferberlik 31 Temmuz'da başladı."],
              cue: "+1 sazonov:point:1.7 +7 nicholas:stand" }
          ]
        },
        {
          set: "street", mood: "night", cam: { m: "push", at: [700, 600], k1: 1.14 },
          where: ["Paris · the Café du Croissant, rue Montmartre · 31 July, 21.40", "Paris · Café du Croissant, Montmartre Sokağı · 31 Temmuz, 21.40"],
          o: { vista: "none", lit: 0.55, props: [{ k: "table", x: 560, w: 240, cloth: true, front: true }] },
          cast: [
            { id: "jaures", k: "civ", hat: "bare", mus: "beard", x: 500, act: "sit" },
            { id: "friend", k: "civ", hat: "bare", x: 640, face: -1, act: "sit" },
            { id: "villain", k: "civ", hat: "boater", x: 1700, face: -1 }
          ],
          beats: [
            { who: "nar", say: ["In Paris, the socialist leader Jean Jaurès had spent the last days of July urging workers across Europe to stop the war. On the evening of the 31st he was dining at the Café du Croissant.",
              "Paris'te sosyalist lider Jean Jaurès temmuzun son günlerini Avrupa işçilerini savaşı durdurmaya çağırarak geçirmişti. 31 Temmuz akşamı Café du Croissant'da yemek yiyordu."],
              cue: "+3 villain:walk:1060" },
            { who: "nar", say: ["At 21.40 a young nationalist, Raoul Villain, fired through the open window. Jaurès died within minutes. In 1919 a jury would acquit his killer.",
              "Saat 21.40'ta genç bir milliyetçi olan Raoul Villain açık pencereden ateş etti. Jaurès birkaç dakika içinde öldü. 1919'da bir jüri katilini beraat ettirecekti."],
              cue: "+2.6 villain:shoot +3 flash:0.4 muzzle:974:604 +3.4 jaures:fall +3.6 friend:raise", hold: 800 }
          ]
        },
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [760, 560], k1: 1.12 },
          where: ["Constantinople · 22–24 July 1914", "İstanbul · 22–24 Temmuz 1914"],
          o: { kind: "office", outside: "city", city: "istanbul", mapView: "turkey", hour: 4 },
          cast: [
            { id: "enver", k: "pasha", x: 600, paper: true },
            { id: "wangenheim", k: "diplomat", hat: "bare", x: 1090, face: -1 }
          ],
          beats: [
            { who: "nar", say: ["In Constantinople, Ottoman leaders wanted a great-power ally to shield the empire after the Balkan Wars. On 22 July the War Minister, Enver Pasha, proposed an alliance to Germany.",
              "İstanbul'da Osmanlı yöneticileri, Balkan Savaşları'ndan sonra devleti koruyacak büyük bir müttefik arıyordu. 22 Temmuz'da Harbiye Nazırı Enver Paşa Almanya'ya ittifak önerdi."],
              cue: "+6 enver:point:1.6" },
            { who: "nar", say: ["Talat Bey and the Grand Vizier, Said Halim Pasha, backed him. The German ambassador, Hans von Wangenheim, had doubts, but on 24 July the Kaiser overruled him and talks began.",
              "Talat Bey ve Sadrazam Said Halim Paşa da onu destekliyordu. Alman Büyükelçisi Hans von Wangenheim kuşkuluydu; ama 24 Temmuz'da Kayzer onun itirazını bir kenara itti ve görüşmeler başladı."] },
            { who: "nar", say: ["Meanwhile, on the Tyne in England, an Ottoman crew under Captain Rauf (Orbay) waited to take over the new dreadnought Sultan Osman I. The Admiralty was moving to keep her.",
              "Bu sırada İngiltere'de Tyne Nehri'nde, Rauf Bey (Orbay) komutasındaki bir Osmanlı mürettebatı yeni drednot Sultan Osman-ı Evvel'i teslim almayı bekliyordu. Amirallik gemiyi alıkoymaya hazırlanıyordu."],
              cue: "+2 enver:read" }
          ]
        }
      ]
    }
  ]
});

/* ======================= AUGUST 1914 ======================= */
GW.film("1914-08", {
  title: ["The Lamps Go Out", "Lambalar Sönüyor"],
  date: ["August 1914", "Ağustos 1914"],
  mood: "dusk",
  poster: [0, 1, 0.5],
  topics: [
    {
      title: ["Declarations", "Savaş İlanları"],
      when: ["1–4 August 1914", "1–4 Ağustos 1914"],
      shots: [
        {
          set: "map", mood: "amber", cam: { m: "push", at: "brussels", k1: 1.16 },
          o: { view: [-5, 26, 43.5, 57], title: ["Europe goes to war", "Avrupa savaşa giriyor"], sub: ["1–4 August 1914", "1–4 Ağustos 1914"],
            places: ["berlin", "paris", "brussels", "london", "warsaw"],
            pins: [{ at: "berlin", side: "c", t: 0.06, label: ["Germany", "Almanya"] }, { at: "warsaw", side: "e", t: 0.14, label: ["Russia", "Rusya"] },
              { at: "paris", side: "e", t: 0.32, label: ["France", "Fransa"] }, { at: [49.61, 6.13], side: "c", t: 0.44, label: ["Luxembourg", "Lüksemburg"] },
              { at: "brussels", side: "n", t: 0.56, label: ["Belgium", "Belçika"] }],
            rings: [{ at: "brussels", t: 0.78, r: 40 }] },
          beats: [
            { who: "nar", say: ["Germany had demanded that Russia stop mobilising, and Russia did not comply. At about 19.10 on 1 August, Ambassador Pourtalès handed Sazonov Germany's declaration of war.",
              "Almanya, Rusya'dan seferberliği durdurmasını istemişti; Rusya buna uymadı. 1 Ağustos'ta saat 19.10 sularında Büyükelçi Pourtalès, Almanya'nın savaş ilanını Sazonov'a verdi."] },
            { who: "nar", say: ["Germany's war plan meant war with France as well. France and Germany both ordered general mobilisation that afternoon, and on 2 August German troops occupied Luxembourg.",
              "Almanya'nın savaş planı Fransa'yla da savaş demekti. Fransa ve Almanya o öğleden sonra genel seferberlik ilan etti; 2 Ağustos'ta Alman birlikleri Lüksemburg'u işgal etti."] },
            { who: "nar", say: ["That evening Germany gave Belgium twelve hours to let its armies through. Belgian neutrality had been guaranteed since 1839 by the great powers, Prussia and Britain among them.",
              "O akşam Almanya, ordularına yol vermesi için Belçika'ya on iki saat tanıdı. Belçika'nın tarafsızlığı 1839'dan beri, Prusya ve İngiltere dahil büyük devletlerin güvencesindeydi."] },
            { who: "nar", say: ["On 3 August Belgium refused. That evening, at 18.45, Germany declared war on France, citing French air raids on Nuremberg that had never taken place.",
              "3 Ağustos'ta Belçika reddetti. O akşam saat 18.45'te Almanya, Nürnberg'e yapıldığını ileri sürdüğü, hiç yaşanmamış Fransız hava akınlarını bahane ederek Fransa'ya savaş ilan etti."] }
          ]
        },
        {
          set: "hall", mood: "dusk", cam: { m: "push", at: [1060, 520], k1: 1.14 },
          where: ["London · the Foreign Office · 3 August 1914, dusk", "Londra · Dışişleri Bakanlığı · 3 Ağustos 1914, akşam karanlığı"],
          o: { kind: "office", outside: "city", city: "london", mapView: "west", deskX: 420, hour: 8 },
          cast: [
            { id: "spender", k: "civ", hat: "bare", x: 870, face: 1 },
            { id: "grey", k: "minister", x: 1190, face: 1 }
          ],
          beats: [
            { who: "nar", say: ["In London that evening, the Foreign Secretary, Sir Edward Grey, stood at a window of the Foreign Office with a friend, the editor J. A. Spender, as the lamps were lit below.",
              "O akşam Londra'da Dışişleri Bakanı Sir Edward Grey, dostu gazeteci J. A. Spender'la birlikte bakanlıktaki odasının penceresinde duruyor, aşağıda yakılan lambaları seyrediyordu."] },
            { who: "grey", q: "att", src: "Grey, Twenty-Five Years 1892–1916 (1925), giving the words as his friend (J. A. Spender) remembered them; a private remark of 3 August 1914",
              say: ["The lamps are going out all over Europe; we shall not see them lit again in our life-time.", "Bütün Avrupa'da lambalar sönüyor; onların yeniden yandığını ömrümüz boyunca göremeyeceğiz."],
              cue: "+1 grey:turn", hold: 1200 },
            { who: "nar", say: ["It was a private remark, not a speech. It was first printed in Grey's memoirs in 1925, as his friend remembered it, and it is often misquoted with 'lights' for 'lamps'.",
              "Bu bir nutuk değil, özel bir sözdü. İlk kez 1925'te Grey'in anılarında, dostunun hatırladığı biçimiyle yayımlandı; sık sık 'lambalar' yerine 'ışıklar' diye yanlış aktarılır."] }
          ]
        },
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [820, 560], k1: 1.12 },
          where: ["Berlin · the Chancellery · 4 August 1914, evening", "Berlin · Şansölyelik · 4 Ağustos 1914, akşam"],
          o: { kind: "palace", plain: true, portrait: "kaiser", windows: 2, chandeliers: [[800, 150, 0.8]] },
          cast: [
            { id: "bethmann", k: "minister", mus: "beard", x: 600, face: 1, paper: true, act: "read" },
            { id: "goschen", k: "diplomat", hat: "bare", x: 1800, face: -1 }
          ],
          beats: [
            { who: "nar", say: ["On the morning of 4 August German troops crossed into Belgium. In the Reichstag, Bethmann Hollweg admitted it was a wrong, but pleaded that necessity knows no law.",
              "4 Ağustos sabahı Alman birlikleri Belçika'ya girdi. Reichstag'da Bethmann Hollweg bunun bir haksızlık olduğunu kabul etti, ama zaruretin kanun tanımadığını söyledi."] },
            { who: "nar", say: ["Britain demanded that Germany respect Belgian neutrality, by midnight Berlin time. That evening the British ambassador, Sir Edward Goschen, called on the Chancellor.",
              "İngiltere, Almanya'dan Berlin saatiyle gece yarısına kadar Belçika'nın tarafsızlığına saygı göstermesini istedi. O akşam İngiliz Büyükelçisi Sir Edward Goschen Şansölye'ye gitti."],
              cue: "+3 goschen:walk:1050 +4 bethmann:stand" },
            { who: "bethmann", q: "att", src: "Reported by Ambassador Goschen in his despatch to Grey, published by the Foreign Office in August 1914; the words are known only from Goschen's account",
              say: ["Just for a word, 'neutrality', a word which in war time had so often been disregarded, just for a scrap of paper Great Britain was going to make war on a kindred nation…",
                "Sırf bir kelime, savaş zamanında pek çok kez hiçe sayılmış 'tarafsızlık' kelimesi için, sırf bir kâğıt parçası için Büyük Britanya soydaş bir millete savaş açacaktı…"],
              cue: "+1 bethmann:point:1.6" },
            { who: "nar", say: ["Goschen's report of those words made 'the scrap of paper' a British rallying cry. The ultimatum expired at 23.00 London time, and Britain was at war.",
              "Goschen'in aktardığı bu sözlerle 'kâğıt parçası' İngiltere'de bir savaş sloganına dönüştü. Ültimatomun süresi Londra saatiyle 23.00'te doldu ve İngiltere savaşa girdi."],
              cue: "+2 goschen:bow +4.5 goschen:walk:1800" }
          ]
        },
        {
          set: "street", mood: "night", cam: { m: "push", at: [800, 540], k1: 1.1 },
          where: ["London · Whitehall · 4 August 1914, 23.00", "Londra · Whitehall · 4 Ağustos 1914, 23.00"],
          o: { vista: "clock", lit: 0.75 },
          cast: [
            { id: "c1", k: "civ", hat: "boater", x: 380, act: "cheer" },
            { id: "w1", k: "woman", x: 520, face: -1, act: "wave" },
            { id: "c2", k: "civ", hat: "bowler", x: 700, act: "raise" },
            { id: "c3", k: "worker", x: 980, face: -1 },
            { id: "w2", k: "woman", hat: "bun", x: 1120, face: -1 },
            { id: "c4", k: "civ", hat: "bowler", x: 1280, face: -1, act: "cheer" }
          ],
          beats: [
            { who: "nar", say: ["Crowds had filled Whitehall and the Mall outside Buckingham Palace. When Big Ben struck eleven, many cheered. It was thirty-seven days since the shots in Sarajevo.",
              "Kalabalıklar Whitehall'u ve Buckingham Sarayı önündeki Mall'u doldurmuştu. Big Ben on biri vurduğunda birçoğu alkışladı. Saraybosna'daki kurşunların üzerinden otuz yedi gün geçmişti."],
              cue: "+5 c3:cheer w2:wave c2:cheer" },
            { who: "nar", say: ["Britain's decision also took in its empire. India, Canada, Australia, New Zealand, South Africa and the colonies were at war too, without being asked.",
              "İngiltere'nin kararı imparatorluğunu da bağladı. Hindistan, Kanada, Avustralya, Yeni Zelanda, Güney Afrika ve sömürgeler de kendilerine sorulmadan savaşa girmiş oldu."],
              cue: "c1:stand c3:stand w1:stand" }
          ]
        }
      ]
    },
    {
      title: ["The Ottoman Choice", "Osmanlı'nın Tercihi"],
      when: ["Constantinople and the Mediterranean, 2–16 August 1914", "İstanbul ve Akdeniz, 2–16 Ağustos 1914"],
      shots: [
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [800, 560], k1: 1.12 },
          where: ["Constantinople · 2 August 1914", "İstanbul · 2 Ağustos 1914"],
          o: { kind: "office", outside: "city", city: "istanbul", mapView: "turkey", hour: 3 },
          cast: [
            { id: "talat", k: "minister", side: "tr", mus: "walrus", x: 330, depth: 0.97 },
            { id: "enver", k: "pasha", x: 510 },
            { id: "saidhalim", k: "minister", side: "tr", mus: "brush", x: 820, act: "sit" },
            { id: "wangenheim", k: "diplomat", hat: "bare", x: 1150, face: -1 }
          ],
          beats: [
            { who: "nar", say: ["On 2 August, the day after Germany declared war on Russia, the Grand Vizier, Said Halim Pasha, and Ambassador Wangenheim signed a secret alliance in Constantinople.",
              "Almanya'nın Rusya'ya savaş ilan etmesinin ertesi günü, 2 Ağustos'ta Sadrazam Said Halim Paşa ile Büyükelçi Wangenheim İstanbul'da gizli bir ittifak antlaşması imzaladı."],
              cue: "+4 saidhalim:sign" },
            { who: "nar", say: ["Only a handful of men knew of it: Said Halim, Enver, Talat and Halil (Menteşe), the speaker of the Chamber of Deputies. Most of the cabinet was kept in the dark.",
              "Antlaşmadan yalnızca bir avuç kişinin haberi vardı: Said Halim, Enver, Talat ve Meclis-i Mebusan Reisi Halil (Menteşe). Kabinenin çoğu habersiz bırakıldı."],
              cue: "saidhalim:sit" },
            { who: "nar", say: ["The treaty was aimed at Russia. Germany promised to defend Ottoman territory, and its military mission was to have a real say in running the Ottoman army.",
              "Antlaşma Rusya'ya karşıydı. Almanya Osmanlı topraklarını savunmayı üstleniyor, Alman askerî heyeti de ordunun sevk ve idaresinde söz sahibi oluyordu."],
              cue: "+2 wangenheim:point:1.6" },
            { who: "nar", say: ["Yet Constantinople did not go to war. It declared 'armed neutrality' and ordered general mobilisation, the seferberlik, while it played for time.",
              "Yine de İstanbul savaşa girmedi. 'Silahlı tarafsızlık' ilan etti ve genel seferberlik emri verdi; bir yandan da zaman kazanmaya çalışıyordu."],
              cue: "+2 enver:point:1.7" }
          ]
        },
        {
          set: "street", mood: "day", cam: { m: "panR" },
          where: ["Constantinople · the seferberlik, August 1914", "İstanbul · seferberlik, Ağustos 1914"],
          o: { vista: "minaret", lit: 0.1 },
          cast: [
            { id: "crier", k: "civ", hat: "fez", x: 760, act: "read", paper: true },
            { id: "r1", k: "worker", hat: "fez", x: 1500, face: -1, bundle: true, move: [1500, 250, 0.08, 0.92] },
            { id: "r2", k: "civ", hat: "fez", x: 1680, face: -1, bundle: true, move: [1680, 420, 0.2, 0.98] },
            { id: "mother", k: "woman", hat: "bun", x: 1040, face: -1 },
            { id: "boy", k: "child", x: 1130, face: -1 }
          ],
          beats: [
            { who: "nar", say: ["Across the empire, criers and posters called up the reservists. Men left their fields and workshops in the middle of the harvest.",
              "İmparatorluğun dört bir yanında tellallar ve ilanlar yedekleri silah altına çağırdı. Erkekler, hasadın tam ortasında tarlalarını ve dükkânlarını bırakıp gitti."],
              cue: "+4 mother:wave" },
            { who: "nar", say: ["On 5 August Enver even sounded out Russia's military attaché about an understanding. The Ottoman leaders were still keeping their options open.",
              "5 Ağustos'ta Enver, bir anlaşma ihtimali için Rusya'nın askerî ataşesinin bile nabzını yokladı. Osmanlı yöneticileri seçeneklerini hâlâ açık tutuyordu."],
              cue: "mother:stand" }
          ]
        },
        {
          set: "sea", mood: "storm", cam: "pull",
          where: ["The Tyne, England · 2–3 August 1914", "Tyne Nehri, İngiltere · 2–3 Ağustos 1914"],
          o: { coast: "both" },
          cast: [
            { id: "osman", k: "ship", ship: "dread", x: 930, y: 770, s: 1.15, face: -1 },
            { id: "launch", k: "boat", x: -220, y: 800, s: 0.9 }
          ],
          beats: [
            { who: "nar", say: ["In Britain, the Admiralty under Winston Churchill took over the two Ottoman dreadnoughts, Sultan Osman I and Reşadiye, just as they were due to be handed over.",
              "İngiltere'de Winston Churchill'in yönettiği Amirallik, tam teslim edilecekleri sırada iki Osmanlı drednotuna, Sultan Osman-ı Evvel ile Reşadiye'ye el koydu."],
              cue: "+2 launch:move:560" },
            { who: "nar", say: ["Ottoman opinion was furious. Part of the price had been raised by public subscription through the Navy League: in towns and villages, people had given what they could.",
              "Osmanlı kamuoyu büyük bir öfkeye kapıldı. Bedelin bir kısmı Donanma Cemiyeti'nin kampanyalarıyla halktan toplanmıştı; kasabalarda, köylerde insanlar ellerinden geleni vermişti."] },
            { who: "nar", say: ["The seizure did not cause the alliance, which was signed on 2 August, but it turned opinion against Britain. The ships became HMS Agincourt and HMS Erin.",
              "El koyma ittifakın sebebi değildi; antlaşma 2 Ağustos'ta imzalanmıştı. Ama kamuoyunu İngiltere'ye karşı çevirdi. Gemiler HMS Agincourt ve HMS Erin oldu."] }
          ]
        },
        {
          set: "map", mood: "amber", cam: { m: "push", at: "canakkale", k1: 1.12 },
          o: { view: "mediterranean", title: ["The escape of the Goeben", "Goeben'in kaçışı"], sub: ["4–10 August 1914", "4–10 Ağustos 1914"],
            places: ["canakkale", "istanbul"],
            routes: [{ pts: [[37.2, 6.9], [38.19, 15.55], [36.3, 22.4], [37.0, 25.2], [40.02, 26.15], "canakkale"], side: "c", at: [0.1, 0.88], label: ["Goeben and Breslau", "Goeben ve Breslau"] },
              { pts: [[35.9, 14.5], [36.6, 20.6], [37.2, 23.9]], side: "e", at: [0.56, 0.86] }],
            notes: [{ at: [38.19, 15.55], t: 0.52, text: ["Messina", "Messina"], dx: 18, dy: -34 }, { at: [37.0, 7.3], t: 0.5, text: ["Algeria, 4 Aug", "Cezayir, 4 Ağu"], dx: -30, dy: 42 }],
            rings: [{ at: "canakkale", t: 0.86, r: 34 }] },
          beats: [
            { who: "nar", say: ["Meanwhile two German warships were on the run in the Mediterranean: the battlecruiser Goeben and the light cruiser Breslau, under Rear-Admiral Wilhelm Souchon.",
              "Bu sırada iki Alman savaş gemisi Akdeniz'de kaçıyordu: Tuğamiral Wilhelm Souchon komutasındaki muharebe kruvazörü Goeben ile hafif kruvazör Breslau."] },
            { who: "nar", say: ["After shelling French ports in Algeria on 4 August, they coaled at Messina and slipped away from the British. On 10 August they were let into the Dardanelles.",
              "4 Ağustos'ta Cezayir'deki Fransız limanlarını bombaladıktan sonra Messina'da kömür aldılar ve İngilizlerden sıyrıldılar. 10 Ağustos'ta Çanakkale Boğazı'na alındılar."] }
          ]
        },
        {
          set: "sea", mood: "dusk", cam: { m: "push", at: [760, 640], k1: 1.1 },
          where: ["The Dardanelles · August 1914", "Çanakkale Boğazı · Ağustos 1914"],
          o: { coast: "straits", forts: true },
          cast: [
            { id: "goeben", k: "ship", ship: "bc", x: 420, y: 768, s: 1.0, face: 1 },
            { id: "breslau", k: "ship", ship: "cruiser", x: 1180, y: 690, s: 0.5, face: 1 }
          ],
          cue: "goeben:move:760:0.012",
          beats: [
            { who: "nar", say: ["On 16 August both ships hoisted the Ottoman flag as the Yavuz Sultan Selim and the Midilli. The government announced that it had bought them.",
              "16 Ağustos'ta iki gemi Osmanlı sancağını çekti ve Yavuz Sultan Selim ile Midilli adlarını aldı. Hükûmet onları satın aldığını duyurdu."] },
            { who: "nar", say: ["The sale was a fiction. The German crews stayed aboard, now in fezzes, under Souchon's command. With them, Constantinople was bound more tightly to Berlin.",
              "Satış göstermelikti. Alman mürettebat, artık başlarında fesle, Souchon'un komutasında gemilerde kaldı. Bu gemilerle İstanbul, Berlin'e daha sıkı bağlandı."] }
          ]
        }
      ]
    },
    {
      title: ["The First Battles", "İlk Muharebeler"],
      when: ["Belgium, France and East Prussia, August 1914", "Belçika, Fransa ve Doğu Prusya, Ağustos 1914"],
      shots: [
        {
          set: "map", mood: "amber", cam: { m: "push", at: "mons", k1: 1.14 },
          o: { view: "west", title: ["The Western Front opens", "Batı Cephesi açılıyor"], sub: ["August 1914", "Ağustos 1914"],
            places: ["liege", "brussels", "mons", "paris", "nancy", "sedan"],
            arrows: [{ from: [50.85, 6.35], to: "brussels", side: "c", at: [0.1, 0.32], w: 32, bend: -0.15 },
              { from: "brussels", to: [49.7, 2.9], side: "c", at: [0.52, 0.66], w: 30, bend: 0.1 },
              { from: "nancy", to: [48.95, 7.2], side: "e", at: [0.7, 0.8], w: 24 },
              { from: "sedan", to: [49.85, 5.75], side: "e", at: [0.76, 0.86], w: 24 }],
            rings: [{ at: "liege", t: 0.4, r: 30 }],
            pins: [{ at: "brussels", side: "c", t: 0.6, label: ["20 August", "20 Ağustos"] }] },
          beats: [
            { who: "nar", say: ["Germany's war plan was to knock out France quickly with a great wheel through Belgium, then turn east against Russia. Everything depended on speed.",
              "Almanya'nın savaş planı, Belçika'dan geçen büyük bir çark hareketiyle Fransa'yı hızla saf dışı bırakmak, sonra doğuya, Rusya'ya dönmekti. Her şey hıza bağlıydı."] },
            { who: "nar", say: ["The ring of forts around Liège held out from 5 to 16 August, until huge German and Austrian siege howitzers smashed them. On 20 August German troops entered Brussels.",
              "Liège'i çevreleyen kaleler 5–16 Ağustos arasında direndi; sonunda dev Alman ve Avusturya kuşatma havanları onları paramparça etti. 20 Ağustos'ta Almanlar Brüksel'e girdi."] },
            { who: "nar", say: ["The French, meanwhile, attacked in Lorraine and the Ardennes. In the Battle of the Frontiers, men in blue coats and red trousers ran into machine guns and artillery.",
              "Fransızlar ise Lorraine'de ve Ardennes'de saldırıya geçti. Sınırlar Muharebesi'nde mavi ceketli, kırmızı pantolonlu askerler makineli tüfeklerin ve topların önüne düştü."] }
          ]
        },
        {
          set: "field", mood: "dawn", cam: { m: "panR", hand: 1 },
          where: ["The Ardennes · 22 August 1914", "Ardennes · 22 Ağustos 1914"],
          o: { bursts: 3, every: 2400, trees: true, smoke: [[300, 640], [1250, 620]] },
          cast: [
            { id: "lt", k: "officer", side: "fr", yr: 1914, hat: "kepi", x: -100, move: [-100, 1350, 0.06, 0.4], act: "charge" },
            { id: "f1", k: "soldier", side: "fr", yr: 1914, x: -200, move: [-200, 1300, 0.1, 0.46], act: "charge" },
            { id: "f2", k: "soldier", side: "fr", yr: 1914, x: -60, move: [-60, 560, 0.1, 0.235], act: "charge" },
            { id: "f3", k: "soldier", side: "fr", yr: 1914, x: -160, move: [-160, 880, 0.12, 0.337], act: "charge" },
            { id: "f4", k: "soldier", side: "fr", yr: 1914, x: -300, move: [-300, 1250, 0.45, 0.85], act: "charge" },
            { id: "f5", k: "soldier", side: "fr", yr: 1914, x: -250, move: [-250, 700, 0.42, 0.608], act: "charge" }
          ],
          beats: [
            { who: "nar", say: ["22 August was the deadliest day in French military history. By one historian's reconstruction, about 27,000 French soldiers were killed in the Ardennes and on the Sambre.",
              "22 Ağustos, Fransız askerî tarihinin en kanlı günü oldu. Bir tarihçinin yeniden hesaplamasına göre Ardennes'de ve Sambre boyunca yaklaşık 27.000 Fransız askeri öldü."],
              cue: "+3.4 boom:600:760:1.1 f2:fall shake:8 +6 boom:900:748:1 f3:fall" },
            { who: "nar", say: ["French losses in the Battle of the Frontiers, counting killed, wounded, missing and captured, are generally put well above 200,000.",
              "Sınırlar Muharebesi'ndeki Fransız kayıpları, ölü, yaralı, kayıp ve esirler birlikte sayıldığında, genellikle 200.000'in çok üzerinde gösterilir."],
              cue: "+2 boom:700:756:1.2 f5:fall shake:6" }
          ]
        },
        {
          set: "field", mood: "day", cam: { m: "panL" },
          where: ["Mons · the canal · 23 August 1914", "Mons · kanal boyu · 23 Ağustos 1914"],
          o: { river: true, town: "town", bursts: 2, every: 3200, wire: false, parapet: true },
          cast: [
            { id: "uk1", k: "soldier", side: "uk", yr: 1914, x: 360, act: "aim" },
            { id: "uk2", k: "soldier", side: "uk", yr: 1914, x: 640, act: "aim" },
            { id: "uk3", k: "soldier", side: "uk", yr: 1914, x: 920, act: "aim" },
            { id: "sgt", k: "officer", side: "uk", yr: 1914, x: 1180, face: -1, act: "point", arg: 1.9 }
          ],
          beats: [
            { who: "nar", say: ["On 23 August the small British Expeditionary Force fought its first battle, along the canal at Mons. Its trained riflemen held for a day, then joined the long retreat.",
              "23 Ağustos'ta küçük İngiliz Seferî Kuvveti ilk muharebesini Mons'taki kanal boyunca verdi. İyi eğitimli tüfekçileri bir gün dayandı, sonra uzun geri çekilmeye katıldı."],
              cue: "+2 muzzle:470:690:0.8 +3.1 muzzle:750:690:0.8 +4.4 muzzle:1030:690:0.8 +6 muzzle:470:690:0.8 +7.2 muzzle:750:690:0.8" },
            { who: "nar", say: ["Britain lost about 1,600 men at Mons. Stories of angels shielding the troops came later: they grew out of a short story by Arthur Machen, published in September.",
              "İngilizler Mons'ta 1.600 kadar kayıp verdi. Askerleri koruyan meleklerle ilgili hikâyeler sonradan çıktı: Arthur Machen'in eylülde yayımlanan bir öyküsünden doğdular."],
              cue: "+1 boom:760:720:0.9:0.8 +4 uk1:stand uk2:stand uk3:stand sgt:walk:-200" }
          ]
        },
        {
          set: "ruins", mood: "fire", cam: { m: "push", hand: 0.4 },
          where: ["Louvain · 25–28 August 1914", "Louvain · 25–28 Ağustos 1914"],
          o: { fires: [[380, 560], [900, 500], [1270, 580]] },
          cast: [
            { id: "old", k: "civ", hat: "bowler", x: 1100, face: -1, act: "limp", move: [1100, 330, 0.08, 0.9] },
            { id: "mum", k: "woman", x: 1260, face: -1, bundle: true, move: [1260, 470, 0.1, 0.94] },
            { id: "kid", k: "child", x: 1340, face: -1, move: [1340, 560, 0.1, 0.94] },
            { id: "guard", k: "soldier", side: "de", yr: 1914, x: 1480, face: -1, move: [1480, 1180, 0.3, 0.7] }
          ],
          beats: [
            { who: "nar", say: ["The invasion fell hard on civilians. Claiming to face snipers, German troops killed about 6,500 civilians in Belgium and France by October; 674 died at Dinant on 23 August.",
              "İstila sivilleri de vurdu. Keskin nişancılarla karşılaştıklarını ileri süren Alman birlikleri ekime kadar Belçika ve Fransa'da 6.500 kadar sivil öldürdü; Dinant'ta 23 Ağustos'ta 674 kişi öldü."] },
            { who: "nar", say: ["At Louvain, from 25 August, 248 people were killed and the university library burned, with an estimated 230,000 to 300,000 volumes. The world was shocked.",
              "Louvain'de 25 Ağustos'tan itibaren 248 kişi öldürüldü; üniversite kütüphanesi, tahminen 230.000 ile 300.000 arası kitabıyla birlikte yandı. Dünya dehşete düştü."],
              cue: "+2 boom:900:560:0.8:0.6" }
          ]
        },
        {
          set: "map", mood: "amber", cam: { m: "push", at: "tannenberg", k1: 1.18 },
          o: { view: "prussia", title: ["East Prussia", "Doğu Prusya"], sub: ["17–30 August 1914", "17–30 Ağustos 1914"],
            places: ["tannenberg", "konigsberg", "masuria", "warsaw"],
            arrows: [{ from: [54.7, 23.4], to: [54.55, 22.1], side: "e", at: [0.08, 0.26], w: 26, label: ["1st Army", "1. Ordu"] },
              { from: [52.8, 21.0], to: [53.4, 20.35], side: "e", at: [0.18, 0.34], w: 26, label: ["2nd Army", "2. Ordu"] },
              { from: [53.8, 19.3], to: [53.45, 19.95], side: "c", at: [0.4, 0.56], w: 28 },
              { from: [54.1, 20.9], to: [53.5, 20.55], side: "c", at: [0.46, 0.62], w: 28 }],
            notes: [{ at: [54.57, 22.19], t: 0.28, text: ["Gumbinnen, 20 Aug", "Gumbinnen, 20 Ağu"], dx: 16, dy: 46 }],
            rings: [{ at: "tannenberg", t: 0.68, r: 44 }] },
          beats: [
            { who: "nar", say: ["In the east, two Russian armies invaded East Prussia sooner than Germany expected. On 20 August the Russian First Army won a battle at Gumbinnen.",
              "Doğuda iki Rus ordusu Doğu Prusya'ya Almanya'nın beklediğinden erken girdi. 20 Ağustos'ta Rus Birinci Ordusu Gumbinnen'de bir muharebe kazandı."] },
            { who: "nar", say: ["The new German commanders, Paul von Hindenburg and Erich Ludendorff, turned on the Second Army under General Samsonov and encircled it between 26 and 30 August.",
              "Almanların yeni komutanları Paul von Hindenburg ve Erich Ludendorff, General Samsonov'un İkinci Ordusu'na yüklendi ve onu 26–30 Ağustos arasında kuşattı."] },
            { who: "nar", say: ["The Germans counted about 92,000 prisoners. Samsonov shot himself in a forest on the night of 29 to 30 August. The victory was named Tannenberg, to avenge a defeat of 1410.",
              "Almanlar yaklaşık 92.000 esir saydı. Samsonov 29'u 30'una bağlayan gece bir ormanda kendini vurdu. Zafere, 1410'daki bir yenilginin öcü olarak Tannenberg adı verildi."] }
          ]
        }
      ]
    }
  ]
});

/* ======================= SEPTEMBER 1914 ======================= */
GW.film("1914-09", {
  title: ["The Marne", "Marne"],
  date: ["September 1914", "Eylül 1914"],
  mood: "dawn",
  poster: [0, 2, 0.45],
  topics: [
    {
      title: ["Turning Point on the Marne", "Marne'da Dönüm Noktası"],
      when: ["5–14 September 1914", "5–14 Eylül 1914"],
      shots: [
        {
          set: "map", mood: "amber", cam: { m: "push", at: "meaux", k1: 1.14 },
          o: { view: "marne", title: ["The Battle of the Marne", "Marne Muharebesi"], sub: ["5–12 September 1914", "5–12 Eylül 1914"],
            places: ["paris", "meaux", "verdun", "reims", "compiegne"],
            arrows: [{ from: [50.25, 3.05], to: [49.2, 2.85], side: "c", at: [0.08, 0.3], w: 30, label: ["Kluck", "Kluck"] },
              { from: [49.2, 2.95], to: [48.85, 3.35], side: "c", at: [0.38, 0.6], w: 28, bend: 0.25 },
              { from: [48.9, 2.45], to: [49.08, 2.95], side: "e", at: [0.68, 0.8], w: 26, label: ["6th Army", "6. Ordu"] }],
            fronts: [{ key: "marne1914", side: "c", at: [0.72, 0.94], dir: 1 }],
            rings: [{ at: "paris", t: 0.12, r: 30 }] },
          beats: [
            { who: "nar", say: ["By early September the German armies had marched deep into France. On 2 September the French government left Paris for Bordeaux.",
              "Eylül başında Alman orduları Fransa'nın içlerine kadar ilerlemişti. 2 Eylül'de Fransız hükümeti Paris'i bırakıp Bordeaux'ya taşındı."] },
            { who: "nar", say: ["But General von Kluck's First Army, on the German right, turned south-east and passed east of Paris instead of around it. Its flank now lay open to the city's garrison.",
              "Ama Alman sağ kanadındaki General von Kluck'un Birinci Ordusu Paris'in çevresinden dolaşmak yerine güneydoğuya döndü ve şehrin doğusundan geçti. Böylece yanı Paris garnizonuna açıldı."] },
            { who: "nar", say: ["On 5 September the French Sixth Army, urged on by the military governor of Paris, General Gallieni, struck that flank on the Ourcq. Next day the whole Allied line turned and attacked.",
              "5 Eylül'de Paris Askerî Valisi General Gallieni'nin de zorlamasıyla Fransız Altıncı Ordusu bu kanada Ourcq Nehri'nde yüklendi. Ertesi gün bütün Müttefik hattı dönüp saldırıya geçti."] }
          ]
        },
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [620, 560], k1: 1.14 },
          where: ["French headquarters · Joffre's order of the day, 6 September 1914", "Fransız karargâhı · Joffre'un günlük emri, 6 Eylül 1914"],
          o: { kind: "office", outside: "trees", mapView: "marne", hour: 7 },
          cast: [
            { id: "joffre", k: "officer", side: "fr", hat: "bare", mus: "walrus", x: 580, s: 1.5, act: "read", paper: true },
            { id: "staff", k: "officer", side: "fr", hat: "bare", x: 1120, face: -1, act: "attention" }
          ],
          beats: [
            { who: "joffre", q: "para", src: "Joffre's order of the day, 6 September 1914 (French official history, Les Armées françaises dans la Grande Guerre); close paraphrase, published translations vary",
              say: ["The moment for looking back is past. Every effort must now go into attacking the enemy and driving him back.",
                "Artık geriye bakma zamanı değildir. Bütün çaba düşmana saldırmaya ve onu geri püskürtmeye harcanmalıdır."] },
            { who: "joffre", q: "para", src: "Joffre's order of the day, 6 September 1914 (AFGG): 'Une troupe qui ne peut plus avancer devra, coûte que coûte, garder le terrain conquis et se faire tuer sur place plutôt que de reculer.'",
              say: ["A unit that can no longer advance must hold the ground it has won, whatever the cost, and be killed where it stands rather than fall back.",
                "İlerleyemeyen birlik, ne pahasına olursa olsun kazandığı toprağı tutmalı; geri çekilmektense olduğu yerde ölmelidir."],
              cue: "+1 joffre:point:1.75", hold: 1500 }
          ]
        },
        {
          set: "street", mood: "night", cam: { m: "panR" },
          where: ["Paris · the night of 7 September 1914", "Paris · 7 Eylül 1914 gecesi"],
          o: { vista: "eiffel", lit: 0.4 },
          cast: [
            { id: "taxi1", k: "taxi", x: -300, y: 742, s: 1.7, depth: 0.9 },
            { id: "taxi2", k: "taxi", x: -300, y: 742, s: 1.7, depth: 0.9 },
            { id: "taxi3", k: "taxi", x: -300, y: 742, s: 1.7, depth: 0.9 },
            { id: "p1", k: "soldier", side: "fr", yr: 1914, x: 260, face: 1 },
            { id: "p2", k: "soldier", side: "fr", yr: 1914, x: 1240, face: -1 },
            { id: "p3", k: "soldier", side: "fr", yr: 1914, x: 1380, face: -1 }
          ],
          cue: "taxi1:move:1950:0.08 +4.5 taxi2:move:1950:0.08 +9 taxi3:move:1950:0.08",
          beats: [
            { who: "nar", say: ["On the nights of 7 and 8 September about 600 Paris taxis carried some 4,000 to 6,000 soldiers towards the front near Nanteuil-le-Haudouin.",
              "7 ve 8 Eylül gecelerinde yaklaşık 600 Paris taksisi, 4.000 ile 6.000 arası askeri Nanteuil-le-Haudouin yakınlarındaki cepheye taşıdı."] },
            { who: "nar", say: ["The meters ran, and the Treasury paid the fares. The taxis became a legend, but most reinforcements came by train, and the cabs did not decide the battle.",
              "Taksimetreler işliyordu; ücretleri Hazine ödedi. Taksiler bir efsaneye dönüştü; ama takviyelerin çoğu trenle geldi ve muharebeyi taksiler kazanmadı."],
              cue: "+1 taxi1:move:1950:0.08 +5 p2:walk:1650 p3:walk:1700" }
          ]
        },
        {
          set: "hall", mood: "night", cam: { m: "push", at: [860, 560], k1: 1.12 },
          where: ["German Second Army headquarters · 8 September 1914", "Alman İkinci Ordusu karargâhı · 8 Eylül 1914"],
          o: { kind: "tent", outside: "none" },
          cast: [
            { id: "bulow", k: "officer", side: "de", hat: "bare", mus: "walrus", x: 560 },
            { id: "hentsch", k: "officer", side: "de", x: 1500, face: -1 }
          ],
          cue: "+2 hentsch:walk:1130",
          beats: [
            { who: "nar", say: ["At German headquarters in Luxembourg, Moltke had lost touch with his armies. On 8 September he sent a staff officer, Lieutenant-Colonel Richard Hentsch, to see for himself.",
              "Lüksemburg'daki Alman karargâhında Moltke ordularıyla bağlantısını yitirmişti. 8 Eylül'de durumu yerinde görmesi için kurmay subay Yarbay Richard Hentsch'i gönderdi."] },
            { who: "nar", say: ["Hentsch found a gap of some fifty kilometres between the First and Second Armies, with British and French troops moving into it. He carried authority to coordinate a retreat.",
              "Hentsch, Birinci ve İkinci Ordular arasında İngiliz ve Fransız birliklerinin içine girdiği elli kilometre kadar bir boşluk buldu. Geri çekilmeyi düzenleme yetkisini de taşıyordu."],
              cue: "+2 bulow:point:1.5" },
            { who: "nar", say: ["On 9 September, with his agreement, General von Bülow's Second Army and then Kluck's First began to fall back. Paris was saved.",
              "9 Eylül'de onun da onayıyla önce General von Bülow'un İkinci Ordusu, ardından Kluck'un Birinci Ordusu geri çekilmeye başladı. Paris kurtulmuştu."],
              cue: "+3 hentsch:turn" }
          ]
        },
        {
          set: "map", mood: "amber", cam: { m: "pull", k0: 1.12 },
          o: { view: "marne", title: ["To the Aisne", "Aisne'e doğru"], sub: ["9–14 September 1914", "9–14 Eylül 1914"],
            places: ["paris", "soissons", "reims", "verdun", "chemin"],
            fronts: [{ key: "marne1914", to: [[49.52, 2.9], [49.44, 3.1], [49.38, 3.32], [49.44, 3.65], [49.35, 3.95], [49.29, 4.1], [49.2, 4.5], [49.2, 4.95], [49.16, 5.38]], side: "c", at: [0.12, 0.45], dir: 1 }],
            notes: [{ at: "chemin", t: 0.4, text: ["Dug in, 13 Sept", "Siperde, 13 Eylül"], dx: 16, dy: -44 }] },
          beats: [
            { who: "nar", say: ["By 12 September the Germans had pulled back some sixty kilometres to the heights above the river Aisne. There they dug in, and the Allied advance stalled.",
              "12 Eylül'e gelindiğinde Almanlar altmış kilometre kadar geri çekilip Aisne Nehri'ne bakan tepelere yerleşmişti. Orada siper kazdılar ve Müttefiklerin ilerleyişi durdu."] },
            { who: "nar", say: ["The quick victory had failed. On 14 September the exhausted Moltke was replaced by Erich von Falkenhayn, though the change was kept secret until November.",
              "Hızlı zafer planı çökmüştü. 14 Eylül'de bitkin Moltke'nin yerine Erich von Falkenhayn getirildi; ama bu değişiklik kasıma kadar gizli tutuldu."] },
            { who: "nar", say: ["Casualty figures for the Marne alone are unreliable. The totals often quoted, around 250,000 on each side, usually include the retreat and fighting that came before.",
              "Yalnızca Marne'a ait kayıp rakamları güvenilir değildir. Sık anılan, iki taraf için de 250.000 civarındaki toplamlar genellikle öncesindeki geri çekilmeyi ve çarpışmaları da kapsar."] }
          ]
        }
      ]
    },
    {
      title: ["Disaster in Galicia", "Galiçya'da Felaket"],
      when: ["Galicia, late August – September 1914", "Galiçya, Ağustos sonu – Eylül 1914"],
      shots: [
        {
          set: "map", mood: "amber", cam: { m: "push", at: "lemberg", k1: 1.16 },
          o: { view: "galicia", title: ["Galicia", "Galiçya"], sub: ["Austria-Hungary against Russia, 1914", "Avusturya-Macaristan Rusya'ya karşı, 1914"],
            places: ["lemberg", "przemysl", "krakow", "warsaw"],
            arrows: [{ from: [50.2, 22.6], to: [50.9, 22.3], side: "c", at: [0.06, 0.2], w: 26 }, { from: [50.1, 23.3], to: [50.75, 23.25], side: "c", at: [0.1, 0.24], w: 26 },
              { from: [50.4, 26.6], to: [49.95, 24.6], side: "e", at: [0.36, 0.56], w: 30 }, { from: [49.3, 26.6], to: [49.6, 24.4], side: "e", at: [0.42, 0.6], w: 30 }],
            pins: [{ at: "lemberg", side: "e", t: 0.74, label: ["3 September", "3 Eylül"] }] },
          beats: [
            { who: "nar", say: ["Austria-Hungary's chief of staff, Conrad, sent his main armies north into Russian Poland in late August. At first they won battles at Kraśnik and Komarów.",
              "Avusturya-Macaristan Genelkurmay Başkanı Conrad, ağustos sonunda ana ordularını kuzeye, Rus Polonyası'na sürdü. Bu ordular önce Kraśnik'te ve Komarów'da muharebe kazandı."] },
            { who: "nar", say: ["But two Russian armies were advancing from the east into Galicia, Austria's province north of the Carpathians. The thin Austrian line in the east broke.",
              "Ama iki Rus ordusu doğudan, Avusturya'nın Karpatlar'ın kuzeyindeki eyaleti Galiçya'ya giriyordu. Doğudaki ince Avusturya hattı çöktü."] },
            { who: "nar", say: ["On 3 September Russian troops entered Lemberg, the capital of Galicia and today's Lviv in Ukraine. Its fall shocked Vienna.",
              "3 Eylül'de Rus birlikleri Galiçya'nın başkenti Lemberg'e, bugünkü Ukrayna'daki Lviv'e girdi. Şehrin düşüşü Viyana'yı sarstı."] }
          ]
        },
        {
          set: "street", mood: "day", cam: { m: "panL" },
          where: ["Lemberg · 3 September 1914", "Lemberg · 3 Eylül 1914"],
          o: { vista: "spire", lit: 0.1 },
          cast: [
            { id: "ru1", k: "soldier", side: "ru", yr: 1914, x: 1700, face: -1, act: "march", move: [1700, 300, 0.05, 0.85] },
            { id: "ru2", k: "soldier", side: "ru", yr: 1914, x: 1880, face: -1, act: "march", move: [1880, 480, 0.08, 0.88] },
            { id: "ru3", k: "soldier", side: "ru", yr: 1914, x: 2060, face: -1, act: "march", move: [2060, 660, 0.11, 0.91] },
            { id: "cw", k: "woman", hat: "bun", x: 230, face: 1 }, { id: "cm", k: "civ", hat: "bowler", x: 1420, face: -1, depth: 0.95 }
          ],
          beats: [
            { who: "nar", say: ["The Russians set up a military government and ran eastern Galicia as Russian land. Jews and Ukrainian Greek Catholics suffered especially under the occupation.",
              "Ruslar bir askerî yönetim kurdu ve Doğu Galiçya'yı Rus toprağı gibi yönetti. İşgal altında özellikle Yahudiler ve Ukraynalı Grek Katolikler acı çekti."] },
            { who: "nar", say: ["For Austria-Hungary the blow was double. In August its first invasion of Serbia had been thrown back at Cer, the first Allied victory of the war.",
              "Avusturya-Macaristan için darbe ikiydi. Ağustosta Sırbistan'a yaptığı ilk istila Cer'de geri püskürtülmüştü; bu, savaşın ilk Müttefik zaferiydi."] }
          ]
        },
        {
          set: "hall", mood: "night", cam: { m: "push", at: [800, 560], k1: 1.14 },
          where: ["Austro-Hungarian headquarters · September 1914", "Avusturya-Macaristan karargâhı · Eylül 1914"],
          o: { kind: "tent", outside: "none" },
          cast: [
            { id: "conrad", k: "officer", side: "at", hat: "bare", mus: "walrus", x: 560, act: "look" },
            { id: "aideAt", k: "officer", side: "at", hat: "kepi", x: 1180, face: -1, paper: true, act: "read" }
          ],
          beats: [
            { who: "nar", say: ["Conrad tried to turn the battle round at Rawa Ruska, north-west of Lemberg. Facing more men and more guns, his armies failed.",
              "Conrad, Lemberg'in kuzeybatısındaki Rawa Ruska'da muharebenin seyrini değiştirmeye çalıştı. Daha çok askere ve topa sahip Ruslar karşısında orduları başarısız oldu."],
              cue: "conrad:stand +2 conrad:point:1.5" },
            { who: "nar", say: ["On 11 September he ordered a general retreat, first to the river San and then further west. His own son, Herbert, was among the dead.",
              "11 Eylül'de genel geri çekilme emri verdi; ordular önce San Nehri'ne, sonra daha batıya çekildi. Ölenler arasında Conrad'ın kendi oğlu Herbert de vardı."],
              cue: "+3 aideAt:attention" },
            { who: "nar", say: ["The great fortress of Przemyśl was left behind the Russian lines, and its first siege began. It would become a symbol of Austria-Hungary's war.",
              "Büyük Przemyśl kalesi Rus hatlarının gerisinde kaldı ve ilk kuşatması başladı. Kale, Avusturya-Macaristan'ın savaşının simgelerinden biri olacaktı."] }
          ]
        },
        {
          set: "road", mood: "storm", cam: { m: "panL" }, fx: "rain",
          where: ["Galicia · the retreat, September 1914", "Galiçya · geri çekilme, Eylül 1914"],
          o: { hills: true, n: 5 },
          cast: [
            { id: "a1", k: "soldier", side: "at", yr: 1914, x: 1500, face: -1, act: "limp", move: [1500, 520, 0.05, 0.95] },
            { id: "a2", k: "soldier", side: "at", yr: 1914, x: 1700, face: -1, act: "limp", move: [1700, 760, 0.1, 0.98] },
            { id: "cart", k: "cart", x: 1900, y: 742, s: 1.2, depth: 0.9, face: -1 },
            { id: "a3", k: "soldier", side: "at", yr: 1914, x: 1300, face: -1, act: "limp", rifle: false, move: [1300, 300, 0.02, 0.9] }
          ],
          cue: "cart:move:600:0.04",
          beats: [
            { who: "nar", say: ["The retreat through autumn rain and mud became a catastrophe. By the end of September Austria-Hungary had lost some 300,000 to 400,000 men in Galicia, about 100,000 of them prisoners.",
              "Sonbahar yağmurunda ve çamurda geri çekilme bir felakete dönüştü. Avusturya-Macaristan eylül sonuna kadar Galiçya'da, 100.000 kadarı esir, 300.000 ile 400.000 arası asker yitirdi."] },
            { who: "nar", say: ["Many of its best-trained officers and men were gone. From now on the Habsburg army would lean more and more on German help.",
              "En iyi yetişmiş subay ve askerlerinin çoğu yitip gitmişti. Habsburg ordusu bundan sonra giderek daha çok Alman yardımına dayanacaktı."] },
            { who: "nar", say: ["In the south the war with Serbia went on. Early in September Austria-Hungary launched a second invasion across the Drina.",
              "Güneyde Sırbistan'la savaş sürüyordu. Eylül başında Avusturya-Macaristan Drina Nehri'ni geçerek ikinci bir istila başlattı."] }
          ]
        }
      ]
    },
    {
      title: ["Constantinople Prepares", "İstanbul Hazırlanıyor"],
      when: ["Constantinople and the Straits, September 1914", "İstanbul ve Boğazlar, Eylül 1914"],
      shots: [
        {
          set: "street", mood: "day", cam: { m: "push", at: [800, 560], k1: 1.1 },
          where: ["Constantinople · September 1914", "İstanbul · Eylül 1914"],
          o: { vista: "mosque", lit: 0.1, banners: "#8f2a22" },
          cast: [
            { id: "s1", k: "civ", hat: "fez", x: 420, act: "cheer" },
            { id: "s2", k: "worker", hat: "fez", x: 600, face: 1 },
            { id: "s3", k: "civ", hat: "fez", x: 1010, face: -1, act: "read", paper: true },
            { id: "s4", k: "imam", x: 1180, face: -1 },
            { id: "s5", k: "civ", hat: "fez", x: 1330, face: -1, act: "raise", flag: "#8f2a22" }
          ],
          beats: [
            { who: "nar", say: ["For centuries the capitulations had given foreigners in the Ottoman Empire special rights: their own consular courts, low fixed customs duties, even their own post offices.",
              "Kapitülasyonlar yüzyıllardır Osmanlı ülkesindeki yabancılara özel haklar tanıyordu: kendi konsolosluk mahkemeleri, sabit ve düşük gümrük vergileri, hatta kendi postaneleri."] },
            { who: "nar", say: ["On 9 September the government told the powers that the capitulations would be abolished from 1 October. At home the news was greeted with joy, as the end of a badge of subjection.",
              "9 Eylül'de hükümet, kapitülasyonların 1 Ekim'den itibaren kaldırılacağını devletlere bildirdi. Haber yurt içinde bir boyunduruk işaretinin sona ermesi olarak sevinçle karşılandı."],
              cue: "+3 s2:cheer s4:raise +5 s3:cheer" },
            { who: "nar", say: ["The Entente powers protested, and so did the empire's secret allies, Germany and Austria-Hungary. The decision stood.",
              "İtilaf devletleri itiraz etti; imparatorluğun gizli müttefikleri Almanya ve Avusturya-Macaristan da onlara katıldı. Ama karar yürürlükte kaldı."],
              cue: "s2:stand s4:stand" }
          ]
        },
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [760, 560], k1: 1.12 },
          where: ["Constantinople · September 1914", "İstanbul · Eylül 1914"],
          o: { kind: "office", outside: "city", city: "istanbul", mapView: "blacksea", hour: 5 },
          cast: [
            { id: "enver", k: "pasha", x: 560 },
            { id: "wangenheim", k: "diplomat", hat: "bare", x: 1100, face: -1 }
          ],
          beats: [
            { who: "nar", say: ["After the Marne, Berlin needed the Ottomans to strike at Russia and Britain and draw off their troops. German pressure on Constantinople grew week by week.",
              "Marne'dan sonra Berlin, Rusya'yı ve İngiltere'yi oyalayıp birliklerini başka yöne çekecek bir Osmanlı saldırısına ihtiyaç duyuyordu. İstanbul üzerindeki Alman baskısı her hafta arttı."],
              cue: "+2 wangenheim:point:1.6" },
            { who: "nar", say: ["Enver was ready to act. But many ministers, above all the Finance Minister, Cavid Bey, wanted to keep the empire out of the war for as long as possible.",
              "Enver harekete geçmeye hazırdı. Ama başta Maliye Nazırı Cavid Bey olmak üzere birçok nazır, devleti savaşın dışında olabildiğince uzun süre tutmak istiyordu."] },
            { who: "nar", say: ["Germany's military mission under General Otto Liman von Sanders had been in Constantinople since December 1913, helping to rebuild the army after the Balkan Wars.",
              "General Otto Liman von Sanders'in başındaki Alman askerî heyeti Aralık 1913'ten beri İstanbul'daydı ve Balkan Savaşları'ndan sonra ordunun yeniden kurulmasına yardım ediyordu."],
              cue: "+2 enver:point:1.6" }
          ]
        },
        {
          set: "sea", mood: "dawn", cam: { m: "push", at: [760, 660], k1: 1.1 },
          where: ["The Bosphorus · September 1914", "İstanbul Boğazı · Eylül 1914"],
          o: { coast: "both", clouds: 4 },
          cast: [
            { id: "yavuz", k: "ship", ship: "bc", x: 760, y: 770, s: 1.05, face: -1 },
            { id: "midilli", k: "ship", ship: "cruiser", x: 1260, y: 694, s: 0.46, face: -1 },
            { id: "boat", k: "boat", x: 1800, y: 800, s: 0.85, face: -1 }
          ],
          beats: [
            { who: "nar", say: ["The British naval mission under Admiral Arthur Limpus, which had been advising the Ottoman fleet, was withdrawn in September.",
              "Osmanlı donanmasına danışmanlık yapan Amiral Arthur Limpus komutasındaki İngiliz deniz heyeti eylülde geri çekildi."],
              cue: "+2 boat:move:1150" },
            { who: "nar", say: ["German officers took its place. On or about 23 September Rear-Admiral Souchon was made commander of the Ottoman fleet, with the Yavuz as his flagship.",
              "Yerini Alman subaylar aldı. 23 Eylül sularında Tuğamiral Souchon Osmanlı donanmasının başına getirildi; sancak gemisi Yavuz'du."] },
            { who: "nar", say: ["German naval officers and gunners also arrived to strengthen the forts and minefields of the Dardanelles. The Straits were being made ready for war.",
              "Alman deniz subayları ve topçular Çanakkale Boğazı'ndaki tabyaları ve mayın hatlarını güçlendirmek için de geldi. Boğazlar savaşa hazırlanıyordu."] }
          ]
        },
        {
          set: "map", mood: "amber", cam: { m: "push", at: "canakkale", k1: 1.16 },
          o: { view: [22, 36, 38, 47.5], title: ["The Straits close", "Boğazlar kapanıyor"], sub: ["27 September 1914", "27 Eylül 1914"],
            places: ["odessa", "sevastopol", "istanbul", "canakkale"],
            routes: [{ pts: ["odessa", [43.2, 29.6], [41.3, 29.1], "istanbul", [40.7, 27.8], [40.35, 26.9], "canakkale", [39.85, 25.9], [38.6, 25.0]], side: "e", at: [0.06, 0.4], label: ["Russian grain", "Rus tahılı"] }],
            rings: [{ at: "canakkale", t: 0.5, r: 34 }, { at: "istanbul", t: 0.56, r: 30 }],
            notes: [{ at: "canakkale", t: 0.54, text: ["Closed, 27 Sept", "Kapatıldı, 27 Eylül"], dx: -210, dy: 40 }] },
          beats: [
            { who: "nar", say: ["On 26 September a British squadron turned back an Ottoman torpedo boat at the mouth of the Dardanelles. Next day the Straits were closed to all shipping.",
              "26 Eylül'de bir İngiliz filosu, Çanakkale Boğazı'nın ağzında bir Osmanlı torpidobotunu geri çevirdi. Ertesi gün Boğazlar bütün gemilere kapatıldı."] },
            { who: "nar", say: ["Mines were laid and the lighthouses put out. Russia's main sea road to the world, which carried most of its grain exports, was cut.",
              "Mayınlar döşendi, fenerler söndürüldü. Rusya'nın, tahıl ihracatının büyük kısmını taşıyan ana deniz yolu kesildi."] },
            { who: "nar", say: ["The Ottoman Empire was still officially neutral. But with German admirals at sea and the Straits shut, the road back to peace was narrowing.",
              "Osmanlı Devleti resmen hâlâ tarafsızdı. Ama denizde Alman amiralleri varken ve Boğazlar kapalıyken barışa dönüş yolu giderek daralıyordu."] }
          ]
        }
      ]
    }
  ]
});

/* ======================= OCTOBER 1914 ======================= */
GW.film("1914-10", {
  title: ["Into the Black Sea", "Karadeniz'e Doğru"],
  date: ["October 1914", "Ekim 1914"],
  mood: "dawn",
  poster: [0, 2, 0.45],
  topics: [
    {
      title: ["The Black Sea Raid", "Karadeniz Baskını"],
      when: ["Constantinople and the Black Sea, October 1914", "İstanbul ve Karadeniz, Ekim 1914"],
      shots: [
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [800, 560], k1: 1.12 },
          where: ["Constantinople · October 1914", "İstanbul · Ekim 1914"],
          o: { kind: "office", outside: "city", city: "istanbul", mapView: "blacksea", hour: 10 },
          cast: [
            { id: "enver", k: "pasha", x: 560, paper: true },
            { id: "souchon", k: "admiral", mus: "brush", x: 1110, face: -1 }
          ],
          beats: [
            { who: "nar", say: ["In October Germany sent a large loan in gold to Constantinople. The Ottoman war party had asked for it before it would act.",
              "Ekimde Almanya İstanbul'a altın olarak büyük bir borç gönderdi. Osmanlı yönetimindeki savaş yanlıları harekete geçmeden önce bu parayı istemişti."] },
            { who: "nar", say: ["Enver authorised Admiral Souchon to take the fleet into the Black Sea and attack the Russians. Talat and the Navy Minister, Cemal, knew; most other ministers did not.",
              "Enver, Amiral Souchon'a donanmayı Karadeniz'e çıkarıp Ruslara saldırma izni verdi. Talat ve Bahriye Nazırı Cemal bunu biliyordu; diğer nazırların çoğunun haberi yoktu."],
              cue: "+3 enver:point:1.5 +6 souchon:salute" },
            { who: "nar", say: ["Enver's written order is often quoted, but its exact wording has never been traced to an archive. That he authorised the attack is not in doubt.",
              "Enver'in yazılı emri sık sık alıntılanır, ama tam metni hiçbir arşiv belgesine dayandırılamamıştır. Saldırıya onun izin verdiğinden ise şüphe yoktur."],
              cue: "souchon:stand" }
          ]
        },
        {
          set: "map", mood: "amber", cam: { m: "push", at: "sevastopol", k1: 1.12 },
          o: { view: "blacksea", title: ["The Black Sea raid", "Karadeniz baskını"], sub: ["29 October 1914", "29 Ekim 1914"],
            places: ["istanbul", "odessa", "sevastopol", "feodosia", "novorossiysk"],
            routes: [{ pts: ["istanbul", [42.6, 29.6], "odessa"], side: "c", at: [0.14, 0.44], label: ["Muavenet, Gayret", "Muavenet, Gayret"] },
              { pts: ["istanbul", [42.6, 31.4], "sevastopol"], side: "c", at: [0.2, 0.5], label: ["Yavuz", "Yavuz"] },
              { pts: ["istanbul", [42.4, 33.6], "feodosia"], side: "c", at: [0.3, 0.6], label: ["Hamidiye", "Hamidiye"] },
              { pts: ["istanbul", [42.2, 36.0], "novorossiysk"], side: "c", at: [0.36, 0.66], label: ["Midilli", "Midilli"] }],
            rings: [{ at: "odessa", t: 0.62, r: 28 }, { at: "sevastopol", t: 0.7, r: 28 }, { at: "feodosia", t: 0.76, r: 26 }, { at: "novorossiysk", t: 0.82, r: 26 }] },
          beats: [
            { who: "nar", say: ["Late in October the fleet sailed into the Black Sea, officially on manoeuvres. Before dawn on 29 October it split up and struck the Russian coast at four points.",
              "Ekimin sonlarında donanma, resmî olarak tatbikat için Karadeniz'e açıldı. 29 Ekim'de şafaktan önce gemiler ayrıldı ve Rus kıyılarını dört ayrı noktadan vurdu."] },
            { who: "nar", say: ["The torpedo boats Muavenet and Gayret raided Odessa. The Yavuz shelled Sevastopol, the Midilli Novorossiysk, and the cruiser Hamidiye Feodosia.",
              "Muavenet ve Gayret torpidobotları Odessa'ya baskın yaptı. Yavuz Sivastopol'ü, Midilli Novorossiysk'i, Hamidiye kruvazörü de Feodosya'yı topa tuttu."] }
          ]
        },
        {
          set: "sea", mood: "dawn", cam: { m: "push", at: [700, 640], hand: 0.4 },
          where: ["Off Sevastopol · 29 October 1914", "Sivastopol açıkları · 29 Ekim 1914"],
          o: { coast: "left", forts: true, guns: true },
          cast: [
            { id: "yavuz", k: "ship", ship: "bc", x: 1020, y: 772, s: 1.05, face: -1, rate: 3200 },
            { id: "prut", k: "ship", ship: "minelayer", x: 520, y: 690, s: 0.42, face: 1, sinkDur: 12000 }
          ],
          cue: "+2 yavuz:fire",
          beats: [
            { who: "nar", say: ["At Odessa the Russian gunboat Donets was sunk, and off Sevastopol the minelayer Prut was scuttled by her crew. The Midilli also laid mines in the Kerch Strait.",
              "Odessa'da Rus gambotu Donets batırıldı; Sivastopol açıklarında da mayın gemisi Prut kendi mürettebatınca batırıldı. Midilli ayrıca Kerç Boğazı'na mayın döktü."],
              cue: "+1 boom:300:600:0.9:0.6 +4 boom:520:694:0.7:0.8:w +6 prut:sink" },
            { who: "souchon", q: "att", src: "Said to come from a letter to his wife after the raid; widely quoted in English-language histories, but the letter itself has not been traced",
              say: ["I have thrown the Turks into the powder-keg and kindled war between Russia and Turkey.", "Türkleri barut fıçısının içine attım ve Rusya ile Türkiye arasında savaşı tutuşturdum."], hold: 800 },
            { who: "nar", say: ["Those words are said to come from a letter to his wife, but the letter has never been traced. And Souchon had not acted alone: Enver had given the order.",
              "Bu sözlerin karısına yazdığı bir mektuptan alındığı söylenir, ama mektup hiç bulunamamıştır. Üstelik Souchon tek başına davranmamıştı: emri Enver vermişti."],
              cue: "+1 boom:260:610:0.8:0.6" }
          ]
        },
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [800, 560], k1: 1.1 },
          where: ["Constantinople · the cabinet crisis, 30 October 1914", "İstanbul · kabine bunalımı, 30 Ekim 1914"],
          o: { kind: "club", props: [{ k: "table", x: 800, w: 440, cloth: true, papers: 4, front: true }] },
          cast: [
            { id: "saidhalim", k: "minister", side: "tr", mus: "brush", x: 470 },
            { id: "talat", k: "minister", side: "tr", mus: "walrus", x: 300, depth: 0.97 },
            { id: "cavid", k: "minister", side: "tr", mus: "brush", x: 1110, face: -1 },
            { id: "mahmud", k: "pasha", x: 1270, face: -1, depth: 0.98 }
          ],
          beats: [
            { who: "nar", say: ["The government in Constantinople blamed Russian provocation. But the Grand Vizier, Said Halim Pasha, had not been told of the attack, and he threatened to resign.",
              "İstanbul'daki hükümet olayı Rus kışkırtmasına bağladı. Ama Sadrazam Said Halim Paşa'ya saldırıdan haber verilmemişti; o da istifa etmekle tehdit etti."],
              cue: "+3 saidhalim:point:1.6" },
            { who: "nar", say: ["Four ministers did resign in protest: Cavid Bey of Finance, Çürüksulu Mahmud Pasha, Süleyman al-Bustani and Oskan Efendi (Mardikyan).",
              "Dört nazır protesto için gerçekten istifa etti: Maliye Nazırı Cavid Bey, Çürüksulu Mahmud Paşa, Süleyman el-Bustani ve Oskan Efendi (Mardikyan)."],
              cue: "+4 cavid:walk:1800 +5 mahmud:walk:1800" },
            { who: "nar", say: ["Said Halim stayed in office, and his attempt to calm Russia failed. At the turn of the month the Russian, British and French ambassadors left Constantinople.",
              "Said Halim görevde kaldı; Rusya'yı yatıştırma girişimi ise sonuçsuz kaldı. Ay dönümünde Rus, İngiliz ve Fransız büyükelçileri İstanbul'dan ayrıldı."] },
            { who: "nar", say: ["The raid had made the empire's entry into the war a fact. The formal declarations would follow in the first days of November.",
              "Baskın, imparatorluğun savaşa girişini oldubittiye getirmişti. Resmî savaş ilanları kasımın ilk günlerinde gelecekti."],
              cue: "+2 talat:turn" }
          ]
        }
      ]
    },
    {
      title: ["The Race to the Sea", "Denize Koşu"],
      when: ["Belgium and Flanders, October 1914", "Belçika ve Flandre, Ekim 1914"],
      shots: [
        {
          set: "map", mood: "amber", cam: { m: "push", at: "ypres", k1: 1.14 },
          o: { view: [0.6, 5.9, 49.2, 51.5], title: ["The race to the sea", "Denize koşu"], sub: ["September–October 1914", "Eylül–Ekim 1914"],
            places: ["ypres", "antwerp", "nieuwpoort", "dixmude", "arras", "lille"],
            arrows: [{ from: [49.5, 2.7], to: [49.95, 2.55], side: "e", at: [0.08, 0.18], w: 22 }, { from: [49.75, 3.25], to: [50.2, 3.0], side: "c", at: [0.14, 0.24], w: 22 },
              { from: [50.05, 2.45], to: [50.5, 2.5], side: "e", at: [0.2, 0.3], w: 22 }, { from: [50.45, 3.35], to: [50.85, 3.1], side: "c", at: [0.26, 0.36], w: 22 }],
            routes: [{ pts: ["antwerp", [51.1, 3.8], [51.1, 3.2], [51.05, 2.85]], side: "e", ship: false, at: [0.44, 0.64], label: ["Belgian army", "Belçika ordusu"] }],
            rings: [{ at: "antwerp", t: 0.4, r: 30 }],
            notes: [{ at: [50.63, 3.06], t: 0.8, text: ["Lille, 13 Oct", "Lille, 13 Ekim"], dx: 18, dy: 40 }] },
          beats: [
            { who: "nar", say: ["After the Aisne, each side tried to get round the other's open northern flank. Their lines crept north, battle by battle, towards the Channel: the 'race to the sea'.",
              "Aisne'den sonra iki taraf da birbirinin açık kuzey kanadını dolanmaya çalıştı. Cepheler muharebe muharebe kuzeye, Manş'a doğru uzadı: buna 'denize koşu' dendi."] },
            { who: "nar", say: ["In Belgium the Germans besieged Antwerp from 28 September. The Belgian field army slipped out westwards before the city surrendered on 10 October.",
              "Belçika'da Almanlar 28 Eylül'den itibaren Anvers'i kuşattı. Belçika sahra ordusu, şehir 10 Ekim'de teslim olmadan önce batıya çekilmeyi başardı."] },
            { who: "nar", say: ["German troops also took Lille on 12–13 October. The great industrial city would stay under occupation until October 1918.",
              "Alman birlikleri 12–13 Ekim'de Lille'i de aldı. Bu büyük sanayi kenti Ekim 1918'e kadar işgal altında kalacaktı."] }
          ]
        },
        {
          set: "hall", mood: "night", cam: { m: "push", at: [860, 560], k1: 1.12 },
          where: ["Belgian headquarters, Furnes · late October 1914", "Belçika karargâhı, Veurne · Ekim 1914 sonu"],
          o: { kind: "tent", outside: "none" },
          cast: [
            { id: "albert", k: "officer", col: "#2f3440", glasses: true, x: 560, s: 1.5 },
            { id: "engineer", k: "officer", col: "#2f3440", hat: "kepi", x: 1150, face: -1, paper: true, act: "read" }
          ],
          beats: [
            { who: "nar", say: ["The Belgians made their stand behind the little river Yser, in the last corner of their country. King Albert stayed with his army.",
              "Belçikalılar, ülkelerinin son köşesinde, küçük Yser Nehri'nin gerisinde direnişe geçti. Kral Albert ordusunun yanında kaldı."] },
            { who: "nar", say: ["From 18 October the Germans attacked along the Yser. The worn-out Belgians, helped by French marines at Dixmude, were close to breaking.",
              "18 Ekim'den itibaren Almanlar Yser boyunca saldırdı. Diksmuide'de Fransız deniz piyadelerinin de yardım ettiği yorgun Belçikalılar çökmenin eşiğindeydi."],
              cue: "+2 albert:point:1.5" },
            { who: "nar", say: ["Local men who knew the old drainage sluices at Nieuwpoort showed the engineers how to let in the sea. Between 27 and 30 October, at high tide, the gates were opened.",
              "Nieuwpoort'taki eski su savaklarını bilen yerel adamlar, mühendislere denizi içeri almanın yolunu gösterdi. 27–30 Ekim arasında, met zamanında savakların kapakları açıldı."],
              cue: "+2 engineer:point:1.4" }
          ]
        },
        {
          set: "trench", mood: "night", cam: { m: "push", hand: 0.3 }, fx: "fog",
          where: ["The Yser plain · end of October 1914", "Yser ovası · Ekim 1914 sonu"],
          o: { water: true, flares: 1, ladders: false, dugout: false },
          cast: [
            { id: "g1", k: "soldier", side: "de", yr: 1914, x: 500, act: "crouch" },
            { id: "g2", k: "soldier", side: "de", yr: 1914, x: 820, face: -1, act: "look", binoc: true },
            { id: "g3", k: "soldier", side: "de", yr: 1914, x: 1150, face: -1, act: "limp", move: [1150, 1700, 0.5, 0.95] }
          ],
          beats: [
            { who: "nar", say: ["The water spread across the low fields between the Yser and a railway embankment, a strip several kilometres wide. There the German advance came to a halt.",
              "Su, Yser ile bir demiryolu seti arasındaki, birkaç kilometre genişliğindeki alçak tarlalara yayıldı. Almanların oradaki ilerleyişi durdu."] },
            { who: "nar", say: ["A small strip of Belgium stayed free for the rest of the war. The front would soon run unbroken from the North Sea to the Swiss border.",
              "Belçika'nın küçük bir parçası savaş boyunca özgür kaldı. Cephe yakında Kuzey Denizi'nden İsviçre sınırına kadar kesintisiz uzanacaktı."] }
          ]
        },
        {
          set: "nml", mood: "dawn", cam: { m: "panR", hand: 0.8 },
          where: ["Near Ypres · 21–31 October 1914", "Ypres yakınları · 21–31 Ekim 1914"],
          o: { bursts: 3, every: 2600 },
          cast: [
            { id: "d1", k: "soldier", side: "de", yr: 1914, x: -100, s: 1.15, depth: 0.85, move: [-100, 1500, 0.1, 0.6], act: "charge" },
            { id: "d2", k: "soldier", side: "de", yr: 1914, x: -250, s: 1.1, depth: 0.84, move: [-250, 640, 0.12, 0.294], act: "charge" },
            { id: "d3", k: "soldier", side: "de", yr: 1914, x: -400, s: 1.12, depth: 0.85, move: [-400, 900, 0.16, 0.392], act: "charge" },
            { id: "d4", k: "soldier", side: "de", yr: 1914, x: -300, s: 1.1, depth: 0.84, move: [-300, 1500, 0.62, 0.95], act: "charge" }
          ],
          beats: [
            { who: "nar", say: ["Just to the south lay the old cloth town of Ypres. There, from 19 October, the British and French met the last great German offensive of the year.",
              "Hemen güneyde eski dokumacılık kenti Ypres vardı. Orada 19 Ekim'den itibaren İngilizler ve Fransızlar, Almanların o yılki son büyük taarruzunu karşıladı."],
              cue: "+8 boom:640:742:1:0.85 d2:fall shake:5" },
            { who: "nar", say: ["Between 21 and 24 October new German reserve corps, with many young volunteers in their ranks, attacked near Langemarck and Bixschoote. They lost heavily.",
              "21–24 Ekim arasında, saflarında çok sayıda genç gönüllü bulunan yeni Alman yedek kolordular Langemarck ve Bixschoote yakınlarında saldırdı. Ağır kayıplar verdiler."],
              cue: "+1.4 boom:900:736:1:0.85 d3:fall" },
            { who: "nar", say: ["On 31 October the Germans broke into the line at Gheluvelt, on the road to Ypres. A British counter-attack closed the gap. The battle would go on into November.",
              "31 Ekim'de Almanlar, Ypres yolundaki Gheluvelt'te hattı yardı. Bir İngiliz karşı saldırısı gediği kapattı. Muharebe kasıma kadar sürecekti."] }
          ]
        }
      ]
    },
    {
      title: ["The Sarajevo Trial", "Saraybosna Davası"],
      when: ["Sarajevo, 12–28 October 1914", "Saraybosna, 12–28 Ekim 1914"],
      shots: [
        {
          set: "hall", mood: "day", cam: { m: "push", at: [700, 520], k1: 1.08 },
          where: ["Sarajevo · the trial opens, 12 October 1914", "Saraybosna · dava başlıyor, 12 Ekim 1914"],
          o: { kind: "court", occ: "br", props: [{ k: "table", x: 800, y: 370, s: 0.74, w: 640, cloth: true, papers: 3, front: true }] },
          cast: [
            { id: "j1", k: "clerk", col: "#26242a", x: 660, y: 368, s: 0.74, act: "sit", depth: 0.99 },
            { id: "j2", k: "clerk", col: "#26242a", x: 800, y: 368, s: 0.74, act: "sit", depth: 0.99 },
            { id: "j3", k: "clerk", col: "#26242a", x: 940, y: 368, s: 0.74, act: "sit", depth: 0.99, face: -1 },
            { id: "cabrinovic", k: "civ", hat: "bare", x: 220, depth: 0.98 },
            { id: "princip", k: "civ", hat: "bare", x: 340 },
            { id: "grabez", k: "civ", hat: "bare", x: 450, depth: 0.98 },
            { id: "guard", k: "soldier", side: "at", yr: 1914, x: 620, act: "attention" },
            { id: "prosecutor", k: "clerk", x: 1080, face: -1, paper: true }
          ],
          beats: [
            { who: "nar", say: ["In Sarajevo, the trial of the assassins and those who had helped them opened on 12 October. More than twenty men sat in the dock.",
              "Saraybosna'da suikastçıların ve onlara yardım edenlerin davası 12 Ekim'de başladı. Sanık sırasında yirmiyi aşkın kişi oturuyordu."] },
            { who: "nar", say: ["Besides Princip, Čabrinović and their friends, the accused included the organiser, Danilo Ilić, and villagers and townsmen who had helped carry the weapons across Bosnia.",
              "Princip, Çabrinoviç ve arkadaşlarının yanı sıra örgütleyici Danilo İliç ile silahların Bosna'dan geçirilmesine yardım eden köylüler ve kasabalılar da yargılanıyordu."] },
            { who: "nar", say: ["The prosecution tried to show that official Serbia had planned the killing. The evidence pointed instead to officers of the Black Hand, not to the Serbian government.",
              "Savcılık cinayetin arkasında resmî Sırbistan'ın olduğunu kanıtlamaya çalıştı. Deliller ise Sırp hükümetini değil, Kara El örgütünün subaylarını gösteriyordu."],
              cue: "+1 prosecutor:point:1.6" }
          ]
        },
        {
          set: "hall", mood: "day", cam: { m: "push", at: [360, 560], k1: 1.2 },
          where: ["The courtroom · October 1914", "Mahkeme salonu · Ekim 1914"],
          o: { kind: "court", occ: "br", props: [{ k: "table", x: 800, y: 370, s: 0.74, w: 640, cloth: true, papers: 3, front: true }] },
          cast: [
            { id: "j1", k: "clerk", col: "#26242a", x: 660, y: 368, s: 0.74, act: "sit", depth: 0.99 },
            { id: "j2", k: "clerk", col: "#26242a", x: 800, y: 368, s: 0.74, act: "sit", depth: 0.99 },
            { id: "j3", k: "clerk", col: "#26242a", x: 940, y: 368, s: 0.74, act: "sit", depth: 0.99, face: -1 },
            { id: "cabrinovic", k: "civ", hat: "bare", x: 220, depth: 0.98 },
            { id: "princip", k: "civ", hat: "bare", x: 340 },
            { id: "grabez", k: "civ", hat: "bare", x: 450, depth: 0.98 },
            { id: "guard", k: "soldier", side: "at", yr: 1914, x: 620, act: "attention" }
          ],
          beats: [
            { who: "nar", say: ["Gavrilo Princip had turned twenty in July, but he had been under twenty on the day of the crime. By law that saved him from the gallows. Questioned in court, he said:",
              "Gavrilo Princip temmuzda yirmi yaşına girmişti; ama suç günü yirmisinden küçüktü. Yasaya göre bu onu idamdan kurtarıyordu. Mahkemede sorulan sorulara şöyle cevap verdi:"] },
            { who: "princip", q: "doc", src: "Stenographic record of the Sarajevo trial, October 1914; English edition: W. A. Dolph Owings, The Sarajevo Trial (1984)",
              say: ["I am a Yugoslav nationalist, aiming for the unification of all Yugoslavs, and I do not care what form of state, but it must be free from Austria.",
                "Ben bir Yugoslav milliyetçisiyim; amacım bütün Yugoslavların birleşmesidir. Devletin biçimi umurumda değil, ama Avusturya'dan kurtulmuş olmalıdır."], hold: 1000 },
            { who: "nar", say: ["Colonel Dimitrijević, 'Apis', the Black Hand's leader, never faced this court. In 1917 Serbia's own government tried him at Salonika on other charges and had him shot.",
              "Kara El'in lideri Albay Dimitriyeviç, yani 'Apis', bu mahkemenin karşısına hiç çıkmadı. 1917'de Sırbistan'ın kendi hükümeti onu Selanik'te başka suçlamalarla yargılattı ve kurşuna dizdirdi."] }
          ]
        },
        {
          set: "hall", mood: "night", cam: { m: "push", at: [800, 580], k1: 1.1 },
          where: ["The verdicts · 28 October 1914", "Kararlar · 28 Ekim 1914"],
          o: { kind: "cellar", bulb: false, props: [{ k: "bench", x: 800 }] },
          cast: [{ id: "princip", k: "civ", hat: "bare", x: 800, act: "sit" }],
          beats: [
            { who: "nar", say: ["On 28 October the court gave its verdicts. Five men were sentenced to death. Three of them, Ilić among them, were hanged in February 1915.",
              "28 Ekim'de mahkeme kararlarını açıkladı. Beş kişi ölüm cezasına çarptırıldı. İliç'in de aralarında bulunduğu üçü Şubat 1915'te asıldı."] },
            { who: "nar", say: ["Princip, Čabrinović and Trifko Grabež, all under twenty at the time of the crime, were given twenty years. None of the three lived to see the end of the war.",
              "Suç günü yirmi yaşından küçük olan Princip, Çabrinoviç ve Trifko Grabej yirmişer yıl hapis cezası aldı. Üçü de savaşın sonunu göremedi."] },
            { who: "nar", say: ["Princip died of tuberculosis in the fortress prison of Theresienstadt on 28 April 1918. He was twenty-three.",
              "Princip, 28 Nisan 1918'de Theresienstadt kale hapishanesinde veremden öldü. Yirmi üç yaşındaydı."] }
          ]
        },
        {
          set: "skyline", mood: "dusk", cam: { m: "pull", k0: 1.1 },
          where: ["Sarajevo · autumn 1914", "Saraybosna · 1914 sonbaharı"],
          o: { city: "sarajevo" },
          beats: [
            { who: "nar", say: ["Few people outside Bosnia paid much attention to the trial. By then the war that the shots had set off had already killed hundreds of thousands of soldiers.",
              "Bosna dışında pek az kişi davayla ilgilendi. O sırada kurşunların başlattığı savaş şimdiden yüz binlerce askerin canını almıştı."] },
            { who: "nar", say: ["In Bosnia itself, the authorities arrested and interned many Serbs as suspected enemies, and military courts sent a number of them to the gallows.",
              "Bosna'nın kendisinde ise yetkililer birçok Sırp'ı düşman şüphelisi olarak tutuklayıp gözaltı kamplarına gönderdi; askerî mahkemeler bir kısmını darağacına yolladı."] }
          ]
        }
      ]
    }
  ]
});

/* ======================= NOVEMBER 1914 ======================= */
GW.film("1914-11", {
  title: ["Holy War", "Cihad-ı Ekber"],
  date: ["November 1914", "Kasım 1914"],
  mood: "dusk",
  poster: [0, 3, 0.4],
  topics: [
    {
      title: ["Declarations and the Call to Jihad", "Savaş İlanları ve Cihat Çağrısı"],
      when: ["2–14 November 1914", "2–14 Kasım 1914"],
      shots: [
        {
          set: "map", mood: "amber", cam: { m: "push", at: "istanbul", k1: 1.12 },
          o: { view: "mideast", title: ["The Ottoman Empire at war", "Savaştaki Osmanlı Devleti"], sub: ["November 1914", "Kasım 1914"],
            places: ["istanbul", "koprukoy", "erzurum", "canakkale", "basra", "cyprus"],
            arrows: [{ from: [40.7, 43.5], to: "koprukoy", side: "e", at: [0.14, 0.4], w: 26, label: ["Bergmann", "Bergmann"] }],
            notes: [{ at: "canakkale", t: 0.45, text: ["The Straits", "Boğazlar"], dx: -200, dy: 44 }],
            pins: [{ at: "koprukoy", side: "e", t: 0.3, label: ["Caucasus", "Kafkasya"] }, { at: "canakkale", side: "e", t: 0.44 },
              { at: "basra", side: "e", t: 0.5, label: ["Mesopotamia", "Irak"] }, { at: "suez", side: "e", t: 0.56, label: ["Suez", "Süveyş"] }] },
          beats: [
            { who: "nar", say: ["Russia declared war on the Ottoman Empire on 2 November. That same day General Bergmann's I Caucasus Corps crossed the frontier towards Köprüköy, east of Erzurum.",
              "Rusya 2 Kasım'da Osmanlı Devleti'ne savaş ilan etti. Aynı gün General Bergmann'ın I. Kafkas Kolordusu sınırı geçerek Erzurum'un doğusundaki Köprüköy'e yöneldi."] },
            { who: "nar", say: ["The empire now faced enemies on several fronts at once: in the Caucasus, at the Straits, in Mesopotamia, and soon on the road to Egypt.",
              "Osmanlı Devleti artık aynı anda birçok cephede düşmanla karşı karşıyaydı: Kafkasya'da, Boğazlar'da, Irak'ta ve yakında Mısır yolunda."] },
            { who: "nar", say: ["The Sultan was commander-in-chief in name. In practice the war was run by Enver Pasha, as Deputy Commander-in-Chief, with German officers in key staff posts.",
              "Padişah kâğıt üzerinde başkomutandı. Savaşı fiilen Başkomutan Vekili sıfatıyla Enver Paşa yönetiyordu; kilit kurmay görevlerinde Alman subaylar vardı."] }
          ]
        },
        {
          set: "sea", mood: "dawn", cam: { m: "push", at: [620, 600], hand: 0.3 },
          where: ["The mouth of the Dardanelles · 3 November 1914", "Çanakkale Boğazı'nın ağzı · 3 Kasım 1914"],
          o: { coast: "straits", forts: true, guns: true },
          cast: [
            { id: "bb1", k: "ship", ship: "bc", x: 1130, y: 700, s: 0.55, face: -1, rate: 2600 },
            { id: "bb2", k: "ship", ship: "pre", x: 1400, y: 676, s: 0.42, face: -1, rate: 3000 }
          ],
          cue: "+2.5 bb1:fire +3.4 bb2:fire",
          beats: [
            { who: "nar", say: ["On 3 November British and French warships shelled the outer forts of the Dardanelles. A shell struck the magazine of the fort at Seddülbahir, which blew up.",
              "3 Kasım'da İngiliz ve Fransız savaş gemileri Çanakkale Boğazı'nın dış tabyalarını bombaladı. Bir mermi Seddülbahir tabyasının cephaneliğine isabet etti ve cephanelik havaya uçtu."],
              cue: "+3 boom:260:590:0.8:0.6 +6.5 boom:230:580:1.6:0.6 flash:0.5 shake:10" },
            { who: "nar", say: ["The bombardment was short, but it served as a warning. Ottoman and German officers set to work strengthening the forts and minefields of the Straits.",
              "Bombardıman kısa sürdü, ama bir uyarı oldu. Osmanlı ve Alman subayları Boğaz'ın tabyalarını ve mayın hatlarını güçlendirmeye koyuldu."] }
          ]
        },
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [800, 560], k1: 1.12 },
          where: ["Constantinople · the palace, 11 November 1914", "İstanbul · saray, 11 Kasım 1914"],
          o: { kind: "palace", portrait: "fez", windows: 2, outside: "city", city: "istanbul", chandeliers: [[800, 160, 0.85]] },
          cast: [
            { id: "mehmed5", k: "sultan", x: 620, act: "read", paper: true },
            { id: "mustafaefendi", k: "imam", x: 1040, face: -1 }
          ],
          beats: [
            { who: "nar", say: ["On 5 November Britain and France declared war. Britain also annexed Cyprus, which it had run since 1878 but which had still belonged, in name, to the Sultan.",
              "5 Kasım'da İngiltere ve Fransa savaş ilan etti. İngiltere ayrıca 1878'den beri yönettiği, ama adı hâlâ Osmanlı toprağı olan Kıbrıs'ı ilhak etti."] },
            { who: "nar", say: ["On 11 November Sultan Mehmed V Reşad issued his proclamation of war. With it came five fatwas from the Şeyhülislam, Ürgüplü Hayri Efendi, declaring a holy war.",
              "11 Kasım'da Sultan V. Mehmed Reşad savaş beyannamesini yayımladı. Onunla birlikte Şeyhülislam Ürgüplü Hayri Efendi'nin cihat ilan eden beş fetvası da çıktı."],
              cue: "+3 mustafaefendi:bow" },
            { who: "nar", say: ["The fatwas called on Muslims everywhere, including those living under British, French and Russian rule, to fight against those powers.",
              "Fetvalar, İngiliz, Fransız ve Rus yönetimi altında yaşayanlar dahil bütün Müslümanları bu devletlere karşı savaşmaya çağırıyordu."],
              cue: "mustafaefendi:stand +2 mustafaefendi:point:1.6" },
            { who: "nar", say: ["As caliph, the Sultan claimed the religious leadership of Muslims everywhere. Constantinople and Berlin hoped the call would stir revolt in India, Egypt and the Caucasus.",
              "Padişah, halife sıfatıyla bütün Müslümanların dinî önderliğini üstleniyordu. İstanbul ve Berlin, çağrının Hindistan'da, Mısır'da ve Kafkasya'da isyan çıkaracağını umuyordu."],
              cue: "mehmed5:stand" }
          ]
        },
        {
          set: "square", mood: "day", cam: { m: "push", k1: 1.12 },
          where: ["Constantinople · the Fatih Mosque, 14 November 1914", "İstanbul · Fatih Camii, 14 Kasım 1914"],
          o: { building: "mosque", steps: true, crowd: { cheer: 0.2, raised: 0.3, hats: ["fez", "turban", "fez", "kalpak", "fez"], flags: "#8f2a22" }, banners: ["tr", "tr"] },
          cast: [{ id: "reader", k: "imam", x: 800, y: 624, s: 0.6, depth: 0.46, act: "read", paper: true }],
          beats: [
            { who: "nar", say: ["On 14 November the fatwas were read out to a great crowd at the Fatih Mosque in Constantinople. Rallies and processions followed across the city.",
              "14 Kasım'da fetvalar İstanbul'da Fatih Camii'nde büyük bir kalabalığa okundu. Ardından şehrin dört bir yanında mitingler ve yürüyüşler yapıldı."],
              cue: "+6 cheer" },
            { who: "nar", say: ["Germany, and its orientalist Max von Oppenheim, had encouraged the idea. But the jihad was an Ottoman decision, issued by the Sultan's own religious authority.",
              "Almanya ve onun doğubilimcisi Max von Oppenheim bu fikri teşvik etmişti. Ama cihat bir Osmanlı kararıydı ve padişahın kendi dinî makamınca ilan edilmişti."] },
            { who: "nar", say: ["Most Muslims under Entente rule did not rise. Many served in the British, French and Russian armies, and some would fight against Ottoman troops.",
              "İtilaf yönetimindeki Müslümanların çoğu ayaklanmadı. Pek çoğu İngiliz, Fransız ve Rus ordularında hizmet etti; bir kısmı Osmanlı askerlerine karşı savaşacaktı."] }
          ]
        }
      ]
    },
    {
      title: ["Fao and Basra", "Fav ve Basra"],
      when: ["The Persian Gulf and the Shatt al-Arab, 6–23 November 1914", "Basra Körfezi ve Şattülarap, 6–23 Kasım 1914"],
      shots: [
        {
          set: "map", mood: "amber", cam: { m: "push", at: "basra", k1: 1.16 },
          o: { view: [43.8, 51.5, 26.0, 33.8], title: ["The head of the Gulf", "Körfezin başı"], sub: ["November 1914", "Kasım 1914"],
            places: ["basra", "fao", "qurna", "baghdad", "kut"],
            routes: [{ pts: [[26.2, 50.6], [28.2, 49.9], [29.6, 49.0], "fao"], side: "e", at: [0.76, 0.92], label: ["IEF D", "IEF D"] }],
            notes: [{ at: [30.34, 48.3], t: 0.14, text: ["Abadan refinery", "Abadan rafinerisi"], dx: 22, dy: 36 }, { at: [26.2, 50.6], t: 0.74, text: ["Bahrain", "Bahreyn"], dx: -120, dy: 34 }],
            rings: [{ at: [30.34, 48.3], t: 0.12, r: 26 }, { at: "fao", t: 0.92, r: 28 }] },
          beats: [
            { who: "nar", say: ["At the head of the Persian Gulf lay a British interest worth protecting: the oil refinery of the Anglo-Persian Oil Company at Abadan, on the Persian bank of the Shatt al-Arab.",
              "Basra Körfezi'nin ucunda İngiltere'nin korumak istediği bir çıkar vardı: Şattülarap'ın İran kıyısındaki Abadan'da, Anglo-Persian Petrol Şirketi'nin rafinerisi."] },
            { who: "nar", say: ["Britain also wanted to impress the Arab rulers of the Gulf. Sheikh Khazal of Muhammara, whose lands held the refinery, was already on Britain's side.",
              "İngiltere, Körfez'deki Arap yöneticileri de etkilemek istiyordu. Rafinerinin bulunduğu toprakların sahibi Muhammara Şeyhi Hazal zaten İngiltere'nin yanındaydı."] },
            { who: "nar", say: ["The expedition was run not from London but by the Government of India. Most of its soldiers were Indian, led by British officers.",
              "Sefer Londra'dan değil, Hindistan Hükûmeti'nden yönetiliyordu. Askerlerinin çoğu Hintliydi ve başlarında İngiliz subaylar vardı."] },
            { who: "nar", say: ["A brigade of the Indian Army, Indian Expeditionary Force D, had been waiting off Bahrain. On 6 November it landed at Fao, at the mouth of the river.",
              "Hint Ordusu'na bağlı bir tugay, Hint Seferî Kuvveti D, Bahreyn açıklarında bekliyordu. 6 Kasım'da nehrin ağzındaki Fav'a çıkarma yaptı."] }
          ]
        },
        {
          set: "sea", mood: "dawn", cam: { m: "push", at: [600, 640], k1: 1.1 },
          where: ["Fao · 6 November 1914", "Fav · 6 Kasım 1914"],
          o: { coast: "left", forts: true, horizon: 640 },
          cast: [
            { id: "odin", k: "ship", ship: "cruiser", x: 1150, y: 712, s: 0.6, face: -1, rate: 3000 },
            { id: "transport", k: "ship", ship: "steamer", x: 1420, y: 676, s: 0.42, face: -1 },
            { id: "boat1", k: "boat", x: 1500, y: 770, s: 0.9, face: -1 },
            { id: "boat2", k: "boat", x: 1750, y: 792, s: 1.0, face: -1 }
          ],
          cue: "+2 odin:fire +3 boat1:move:420 +5 boat2:move:560",
          beats: [
            { who: "nar", say: ["The old fort at Fao was shelled and taken. The Ottoman forces around Basra were thin: many of their best troops had been sent to other fronts.",
              "Fav'daki eski tabya bombalanıp ele geçirildi. Basra çevresindeki Osmanlı kuvvetleri zayıftı: en iyi birliklerin çoğu başka cephelere gönderilmişti."],
              cue: "+2 boom:230:610:0.9:0.6 +5 boom:300:620:0.7:0.6" },
            { who: "nar", say: ["More troops of the 6th (Poona) Division arrived with General Sir Arthur Barrett, and the British and Indian force pushed up the Shatt al-Arab.",
              "General Sir Arthur Barrett'le birlikte 6. (Poona) Tümeni'nin başka birlikleri de geldi ve İngiliz-Hint kuvveti Şattülarap boyunca ilerlemeye başladı."] }
          ]
        },
        {
          set: "desert", mood: "desert", cam: { m: "panL", hand: 0.4 },
          where: ["The Shatt al-Arab · 15–17 November 1914", "Şattülarap · 15–17 Kasım 1914"],
          o: { palms: true, river: true },
          cast: [
            { id: "i1", k: "soldier", side: "in", yr: 1914, x: 1500, face: -1, act: "march", move: [1500, 700, 0.06, 0.6] },
            { id: "i2", k: "soldier", side: "in", yr: 1914, x: 1680, face: -1, act: "march", move: [1680, 880, 0.08, 0.62] },
            { id: "bo", k: "officer", side: "uk", yr: 1914, x: 1860, face: -1, move: [1860, 1060, 0.1, 0.64] },
            { id: "t1", k: "soldier", side: "tr", yr: 1914, x: 260, face: 1, act: "aim" },
            { id: "a1", k: "arab", x: 420, face: 1, act: "aim" }
          ],
          beats: [
            { who: "nar", say: ["They fought their way upriver at Saihan and Sahil. Ottoman soldiers were joined by Arab tribal fighters, and the rain turned the ground to mud.",
              "Saihan'da ve Sahil'de çarpışarak nehrin yukarısına ilerlediler. Osmanlı askerlerine Arap aşiret savaşçıları da katıldı; yağmur toprağı çamura çevirdi."],
              cue: "+2 muzzle:350:690:0.7 +4 muzzle:510:690:0.7 +6 boom:1000:740:0.8:0.8" },
            { who: "nar", say: ["In Najaf and Karbala, leading Shi'i clerics also called for resistance to the British, and volunteers came forward to fight beside the Ottomans.",
              "Necef'te ve Kerbela'da önde gelen Şii din adamları da İngilizlere karşı direniş çağrısı yaptı; Osmanlıların yanında savaşmak için gönüllüler ortaya çıktı."],
              cue: "+2 muzzle:350:690:0.7 +3.5 muzzle:510:690:0.7" }
          ]
        },
        {
          set: "desert", mood: "dusk", cam: { m: "push", k1: 1.1 },
          where: ["Basra · 22–23 November 1914", "Basra · 22–23 Kasım 1914"],
          o: { palms: true, town: "baghdad", river: true },
          cast: [
            { id: "m1", k: "soldier", side: "in", yr: 1914, x: -150, act: "march", move: [-150, 700, 0.1, 0.55] },
            { id: "m2", k: "soldier", side: "in", yr: 1914, x: -330, act: "march", move: [-330, 520, 0.12, 0.57] },
            { id: "m3", k: "officer", side: "uk", yr: 1914, x: -500, move: [-500, 360, 0.14, 0.59] },
            { id: "l1", k: "arab", rifle: false, x: 1140, face: -1 }, { id: "l2", k: "arab", rifle: false, x: 1290, face: -1, depth: 0.96 }
          ],
          beats: [
            { who: "nar", say: ["On 21 November the Ottoman garrison pulled out of Basra and withdrew up the river. British and Indian troops entered the city the next day, 22 November.",
              "21 Kasım'da Osmanlı garnizonu Basra'yı boşaltıp nehrin yukarısına çekildi. İngiliz ve Hint birlikleri ertesi gün, 22 Kasım'da şehre girdi."] },
            { who: "nar", say: ["The Ottoman troops fell back to Qurna, where the Tigris and the Euphrates meet, to make a new stand there.",
              "Osmanlı birlikleri orada yeni bir savunma kurmak için Dicle ile Fırat'ın birleştiği Kurna'ya çekildi."] },
            { who: "nar", say: ["On 23 November the occupation was formally proclaimed. Basra, the port of Iraq, had been under Ottoman rule since the sixteenth century.",
              "23 Kasım'da işgal resmen ilan edildi. Irak'ın limanı Basra, 16. yüzyıldan beri Osmanlı yönetimindeydi."],
              cue: "m1:stand m2:stand +2 m3:point:1.8" },
            { who: "nar", say: ["It was the start of a campaign that would draw British and Indian armies up the Tigris towards Baghdad for four years.",
              "Bu, İngiliz ve Hint ordularını dört yıl boyunca Dicle boyunca Bağdat'a doğru sürükleyecek bir seferin başlangıcıydı."] }
          ]
        }
      ]
    },
    {
      title: ["Langemarck and Köprüköy", "Langemarck ve Köprüköy"],
      when: ["Flanders and the Caucasus, November 1914", "Flandre ve Kafkasya, Kasım 1914"],
      shots: [
        {
          set: "nml", mood: "dawn", cam: { m: "panR", hand: 0.8 },
          where: ["Near Bixschoote, north of Ypres · 10 November 1914", "Bixschoote yakınları, Ypres'in kuzeyi · 10 Kasım 1914"],
          o: { bursts: 3, every: 2400 },
          cast: [
            { id: "y1", k: "soldier", side: "de", yr: 1914, x: -120, s: 1.15, depth: 0.85, move: [-120, 1450, 0.12, 0.8], act: "charge" },
            { id: "y2", k: "soldier", side: "de", yr: 1914, x: -280, s: 1.1, depth: 0.84, move: [-280, 560, 0.14, 0.491], act: "charge" },
            { id: "y3", k: "soldier", side: "de", yr: 1914, x: -420, s: 1.12, depth: 0.85, move: [-420, 820, 0.18, 0.649], act: "charge" }
          ],
          beats: [
            { who: "nar", say: ["At Ypres the Germans tried again. On 10 November young reserve regiments attacked near Bixschoote, north of the town, and lost heavily.",
              "Ypres'te Almanlar yeniden denedi. 10 Kasım'da genç yedek alayları kentin kuzeyinde, Bixschoote yakınlarında saldırdı ve ağır kayıplar verdi."],
              cue: "+8.3 boom:560:742:1:0.85 y2:fall shake:5" },
            { who: "nar", say: ["The next day's army communiqué turned their sacrifice into a story that Germany would retell for decades:",
              "Ertesi günkü ordu tebliği onların fedakârlığını, Almanya'nın on yıllarca anlatacağı bir hikâyeye dönüştürdü:"],
              cue: "+2.4 boom:820:736:1:0.85 y3:fall" }
          ]
        },
        {
          set: "hall", mood: "night", cam: { m: "push", at: [760, 600], k1: 1.14 },
          where: ["A German dugout · November 1914", "Bir Alman sığınağı · Kasım 1914"],
          o: { kind: "dugout", shells: 2 },
          cast: [
            { id: "reader", k: "soldier", side: "de", yr: 1914, x: 720, act: "read", paper: true, rifle: false },
            { id: "mate", k: "soldier", side: "de", yr: 1914, x: 1010, face: -1, act: "sit", rifle: false }
          ],
          beats: [
            { who: "communique", q: "att", src: "German army (OHL) communiqué of 11 November 1914, as usually quoted; its content is propaganda (Unruh 1986); wording not checked here",
              say: ["West of Langemarck young regiments broke forward against the first line of the enemy positions singing 'Deutschland, Deutschland über alles', and took it.",
                "Langemarck'ın batısında genç alaylar 'Deutschland, Deutschland über alles' şarkısını söyleyerek düşmanın ilk hat mevzilerine atıldı ve onları ele geçirdi."] },
            { who: "nar", say: ["So began the legend of Langemarck: brave students dying with a song on their lips. In fact the attack took place near Bixschoote, and the singing cannot be verified.",
              "Langemarck efsanesi böyle doğdu: dudaklarında şarkıyla ölen yiğit öğrenciler. Oysa saldırı Bixschoote yakınlarında yapılmıştı ve şarkı söylendiği doğrulanamıyor."] },
            { who: "nar", say: ["Students and schoolboys were a minority even in the new reserve corps, which were made up mostly of older reservists and fresh recruits. The Nazis later made the legend a cult.",
              "Yeni yedek kolordularda bile öğrenciler ve liseliler azınlıktaydı; askerlerin çoğu yaşlı yedekler ve yeni acemilerdi. Naziler daha sonra efsaneyi bir külte dönüştürdü."] }
          ]
        },
        {
          set: "ruins", mood: "fire", cam: { m: "pull", k0: 1.12 },
          where: ["Ypres · November 1914", "Ypres · Kasım 1914"],
          o: { fires: [[520, 520], [1050, 560]], town: "ypres" },
          cast: [
            { id: "tommy", k: "soldier", side: "uk", yr: 1914, x: 640, face: 1, act: "limp", move: [640, 980, 0.1, 0.8] },
            { id: "tommy2", k: "soldier", side: "uk", yr: 1914, x: 1180, face: -1 }
          ],
          beats: [
            { who: "nar", say: ["On 11 November the Prussian Guard attacked at Nonne Bosschen. It was the last big German push at Ypres, and it failed. The battle ended on 22 November.",
              "11 Kasım'da Prusya Muhafız birlikleri Nonne Bosschen'de saldırdı. Bu, Almanların Ypres'teki son büyük hamlesiydi ve başarısız oldu. Muharebe 22 Kasım'da sona erdi."] },
            { who: "nar", say: ["Britain lost some 54,000 to 58,000 men, Germany more than 130,000, and France heavily too. Much of Britain's small pre-war regular army was gone.",
              "İngiltere 54.000 ile 58.000 arası, Almanya 130.000'i aşkın asker yitirdi; Fransız kayıpları da ağırdı. İngiltere'nin savaş öncesi küçük profesyonel ordusunun büyük kısmı yok olmuştu."] }
          ]
        },
        {
          set: "map", mood: "amber", cam: { m: "push", at: "koprukoy", k1: 1.16 },
          o: { view: "caucasus", title: ["The Caucasus front", "Kafkas Cephesi"], sub: ["2–16 November 1914", "2–16 Kasım 1914"],
            places: ["erzurum", "koprukoy", "sarikamis", "kars", "batum", "trabzon"],
            fronts: [{ key: "caucasus1914", side: "e", at: [0.05, 0.25], dir: -1 }],
            arrows: [{ from: [40.25, 42.85], to: [40.0, 42.05], side: "e", at: [0.14, 0.36], w: 26, label: ["Bergmann", "Bergmann"] },
              { from: [39.9, 41.4], to: [40.08, 42.3], side: "c", at: [0.56, 0.8], w: 28, label: ["3rd Army", "3. Ordu"] }],
            rings: [{ at: "koprukoy", t: 0.42, r: 30 }] },
          beats: [
            { who: "nar", say: ["In the east, the Caucasus front had opened. Bergmann's Russians pushed into Ottoman territory towards Köprüköy, on the road to Erzurum.",
              "Doğuda Kafkas Cephesi açılmıştı. Bergmann'ın Rus birlikleri Osmanlı topraklarına girerek Erzurum yolu üzerindeki Köprüköy'e doğru ilerledi."] },
            { who: "nar", say: ["The Ottoman Third Army under Hasan İzzet Pasha counter-attacked at Köprüköy and Azap, and by mid-November it had pushed the Russians back towards the frontier.",
              "Hasan İzzet Paşa komutasındaki Osmanlı 3. Ordusu Köprüköy'de ve Azap'ta karşı saldırıya geçti ve kasım ortasına kadar Rusları sınıra doğru geri itti."] }
          ]
        },
        {
          set: "hall", mood: "snow", cam: { m: "push", at: [800, 560], k1: 1.12 },
          where: ["Third Army headquarters, near Erzurum · November 1914", "3. Ordu karargâhı, Erzurum yakınları · Kasım 1914"],
          o: { kind: "tent", outside: "none" },
          cast: [
            { id: "hasanizzet", k: "pasha", mus: "walrus", x: 560 },
            { id: "kurmay", k: "officer", side: "tr", x: 1150, face: -1, paper: true, act: "read" }
          ],
          beats: [
            { who: "nar", say: ["It was a real success, won in bitter cold. Losses were heavy on both sides, and winter was closing in on the high plateau.",
              "Bu, dondurucu soğukta kazanılmış gerçek bir başarıydı. İki taraf da ağır kayıp verdi; yüksek yaylada kış bastırıyordu."] },
            { who: "nar", say: ["In Constantinople, Enver saw the chance of something far bigger: to encircle the Russian army in the Caucasus, in the middle of winter.",
              "İstanbul'da Enver çok daha büyük bir fırsat görüyordu: kışın ortasında Kafkasya'daki Rus ordusunu kuşatmak."],
              cue: "+2 kurmay:attention" },
            { who: "nar", say: ["Hasan İzzet Pasha doubted that his poorly supplied army could fight a winter campaign in the mountains. Those doubts would end in his resignation in December.",
              "Hasan İzzet Paşa, iaşesi yetersiz ordusunun dağlarda bir kış harekâtı yapabileceğinden kuşkuluydu. Bu kuşkular aralıkta onun istifasıyla sonuçlanacaktı."],
              cue: "+2 hasanizzet:point:1.4 +7 hasanizzet:turn" }
          ]
        }
      ]
    }
  ]
});

/* ======================= DECEMBER 1914 ======================= */
GW.film("1914-12", {
  title: ["Snow and Silence", "Kar ve Sessizlik"],
  date: ["December 1914", "Aralık 1914"],
  mood: "snow",
  poster: [0, 2, 0.5],
  topics: [
    {
      title: ["Into the Snow: Sarıkamış", "Karın İçine: Sarıkamış"],
      when: ["The Caucasus front, December 1914", "Kafkas Cephesi, Aralık 1914"],
      shots: [
        {
          set: "map", mood: "amber", cam: { m: "push", at: "sarikamis", k1: 1.16 },
          o: { view: "sarikamis", title: ["Enver's plan", "Enver'in planı"], sub: ["22 December 1914", "22 Aralık 1914"],
            places: ["sarikamis", "kars", "koprukoy", "allahuekber", "ardahan", "erzurum"],
            fronts: [{ key: "caucasus1914", side: "e", at: [0.04, 0.2], dir: -1 }],
            arrows: [{ from: [39.95, 41.6], to: [40.0, 42.1], side: "c", at: [0.38, 0.5], w: 24, label: ["XI", "XI"] },
              { from: [40.12, 41.85], to: "sarikamis", side: "c", at: [0.4, 0.52], w: 26, bend: -0.35, label: ["IX", "IX"] },
              { from: [40.35, 41.7], to: [40.45, 42.52], side: "c", at: [0.5, 0.68], w: 26, bend: -0.45, label: ["X", "X"] }],
            pins: [{ at: "sarikamis", side: "e", t: 0.44, label: ["Railhead", "Demiryolu başı"] }],
            rings: [{ at: "allahuekber", t: 0.62, r: 34 }] },
          beats: [
            { who: "nar", say: ["In the Caucasus, Enver planned a stroke to match the German victory at Tannenberg: to encircle the Russian army in the middle of winter.",
              "Enver, Kafkasya'da Almanların Tannenberg zaferine denk bir darbe planladı: Rus ordusunu kışın ortasında kuşatmak."] },
            { who: "nar", say: ["The XI Corps would hold the Russians in front. The IX and X Corps would march round their flank through the Allahuekber Mountains and seize Sarıkamış, the Russian railhead.",
              "XI. Kolordu Rusları cepheden oyalayacaktı. IX. ve X. Kolordular ise Allahuekber Dağları'ndan dolanıp Rusların demiryolu başı olan Sarıkamış'ı ele geçirecekti."] },
            { who: "nar", say: ["The X Corps, under Colonel Hafız Hakkı Bey, swung wide to the north by way of Oltu before turning south towards Sarıkamış, over the highest ground of all.",
              "Miralay Hafız Hakkı Bey komutasındaki X. Kolordu önce Oltu üzerinden kuzeye doğru geniş bir yay çizdi; sonra en yüksek dağları aşarak güneye, Sarıkamış'a yöneldi."] },
            { who: "nar", say: ["By the Turkish General Staff's count the Third Army had about 112,000 men on its ration strength, some 75,000 of them fighting troops. Fevzi Çakmak's figure is higher.",
              "Türk Genelkurmayı'nın hesabına göre 3. Ordu'nun iaşe mevcudu 112.000 kadardı; bunların 75.000 kadarı muharip askerdi. Fevzi Çakmak'ın verdiği rakam daha yüksektir."] }
          ]
        },
        {
          set: "hall", mood: "night", cam: { m: "push", at: [760, 560], k1: 1.14 },
          where: ["Third Army headquarters, Köprüköy · December 1914", "3. Ordu karargâhı, Köprüköy · Aralık 1914"],
          o: { kind: "tent", outside: "none" },
          cast: [
            { id: "enver", k: "pasha", x: 560 },
            { id: "kurmay", k: "officer", side: "tr", x: 1150, face: -1, act: "attention" }
          ],
          beats: [
            { who: "nar", say: ["Hasan İzzet Pasha urged caution. When Enver pressed on, he resigned, and in mid-December Enver took personal command of the Third Army.",
              "Hasan İzzet Paşa ihtiyatlı davranılmasını istedi. Enver ısrar edince istifa etti; aralık ortasında Enver 3. Ordu'nun komutasını bizzat üstlendi."] },
            { who: "enver", q: "att", src: "Proclamation attributed to Enver on the eve of the offensive (c. 21–22 December 1914); widely printed in Turkish books, but no dated archival source has been traced",
              say: ["Soldiers! I have visited you all. I saw that you have no sandals on your feet and no coats on your backs…",
                "Askerler! Hepinizi ziyaret ettim. Ayağınızda çarığınız, sırtınızda paltonuz olmadığını gördüm…"],
              cue: "+1 enver:point:1.7", hold: 1000 },
            { who: "nar", say: ["These famous words are attributed to Enver, but no one has traced them to an archive or a dated order. What they describe was real: the army was not equipped for winter.",
              "Bu ünlü sözler Enver'e atfedilir, ama hiçbir arşiv belgesine ya da tarihli bir emre dayandırılamamıştır. Anlattıkları ise gerçekti: ordu kışa hazır değildi."] }
          ]
        },
        {
          set: "mountain", mood: "snow", cam: { m: "panR" }, fx: "snow",
          where: ["The march begins · 22 December 1914", "Yürüyüş başlıyor · 22 Aralık 1914"],
          o: { snow: true, column: true, n: 16 },
          cast: [
            { id: "m1", k: "soldier", side: "tr", yr: 1914, x: -120, act: "march", move: [-120, 1150, 0.05, 0.95] },
            { id: "m2", k: "soldier", side: "tr", yr: 1914, x: -320, act: "limp", move: [-320, 557, 0.08, 0.72] },
            { id: "m3", k: "officer", side: "tr", x: -520, move: [-520, 660, 0.1, 0.98] },
            { id: "m4", k: "soldier", side: "tr", yr: 1914, x: -700, act: "limp", move: [-700, 430, 0.14, 0.99] }
          ],
          beats: [
            { who: "nar", say: ["The offensive began on 22 December. The troops marched along narrow mountain tracks, in deep snow and bitter cold, many without proper boots or coats.",
              "Taarruz 22 Aralık'ta başladı. Askerler dar dağ yollarında, derin karda ve dondurucu soğukta, çoğu düzgün çizme ve paltodan yoksun olarak yürüdü."] },
            { who: "nar", say: ["The X Corps crossed the Allahuekber Mountains by night in a blizzard. Thousands of men froze to death or fell behind along the way.",
              "X. Kolordu, Allahuekber Dağları'nı gece vakti tipinin içinde aştı. Binlerce asker yolda donarak öldü ya da geride kaldı."] },
            { who: "nar", say: ["Supply columns could not keep up on the snowbound tracks. Frostbite, hunger and exhaustion took a terrible toll long before the fighting began.",
              "İkmal kolları karla kaplı yollarda birliklere yetişemedi. Soğuk ısırığı, açlık ve bitkinlik, çarpışmalar başlamadan çok önce korkunç kayıplara yol açtı."],
              cue: "+3 m2:fall" }
          ]
        },
        {
          set: "mountain", mood: "night", cam: { m: "push", k1: 1.1 }, fx: "snow",
          where: ["Near Sarıkamış · the last days of December 1914", "Sarıkamış yakınları · Aralık 1914'ün son günleri"],
          o: { snow: true },
          cast: [
            { id: "s1", k: "soldier", side: "tr", yr: 1914, x: 460, act: "crouch" },
            { id: "s2", k: "soldier", side: "tr", yr: 1914, x: 700, face: -1, act: "sit", rifle: false },
            { id: "s3", k: "officer", side: "tr", x: 1000, act: "look", binoc: true }
          ],
          beats: [
            { who: "nar", say: ["In the last days of December exhausted Ottoman units reached the edge of Sarıkamış. For a moment the Russian command considered retreat.",
              "Aralığın son günlerinde bitkin Osmanlı birlikleri Sarıkamış'ın kıyısına ulaştı. Rus komutanlığı bir ara geri çekilmeyi bile düşündü."] },
            { who: "nar", say: ["But the Russians brought up reinforcements by rail and held on. What happened next, in the first days of January, belongs to the story of 1915.",
              "Ama Ruslar demiryoluyla takviye getirip direndi. Bundan sonrası, ocak ayının ilk günlerinde yaşananlar, 1915'in hikâyesine aittir."],
              cue: "+3 boom:1250:640:0.8:0.6 +6 s3:turn" }
          ]
        }
      ]
    },
    {
      title: ["The Christmas Truce", "Noel Ateşkesi"],
      when: ["The Western Front, 24–25 December 1914", "Batı Cephesi, 24–25 Aralık 1914"],
      shots: [
        {
          set: "trench", mood: "night", cam: { m: "push", k1: 1.1 },
          where: ["Flanders · Christmas Eve 1914", "Flandre · Noel arifesi, 1914"],
          o: { flares: 1 },
          cast: [
            { id: "b1", k: "soldier", side: "uk", yr: 1914, x: 480, act: "look", binoc: true },
            { id: "b2", k: "soldier", side: "uk", yr: 1914, x: 780, face: -1, act: "sit" },
            { id: "b3", k: "soldier", side: "uk", yr: 1914, x: 1080, face: -1 }
          ],
          beats: [
            { who: "nar", say: ["On the Western Front the armies now faced each other from trenches that ran from the North Sea to Switzerland. In places they were only a few dozen metres apart.",
              "Batı Cephesi'nde ordular artık Kuzey Denizi'nden İsviçre'ye uzanan siperlerde karşı karşıyaydı. Bazı yerlerde aralarında yalnızca birkaç düzine metre vardı."] },
            { who: "nar", say: ["Pope Benedict XV had called for a truce at Christmas, and the governments ignored him. But on Christmas Eve, along parts of the line, the guns fell quiet on their own.",
              "Papa XV. Benedictus Noel için ateşkes çağrısı yapmıştı; hükümetler kulak asmadı. Ama Noel arifesinde cephenin bazı kesimlerinde silahlar kendiliğinden sustu."] },
            { who: "nar", say: ["Opposite the British lines, German soldiers set small Christmas trees with candles on their parapets, and began to sing.",
              "İngiliz hatlarının karşısında Alman askerleri siperlerinin üstüne mumlu küçük Noel ağaçları dizdi ve şarkı söylemeye başladı."],
              cue: "+3 b2:stand +4 b3:turn" }
          ]
        },
        {
          set: "trench", mood: "night", cam: { m: "push", at: [760, 560], k1: 1.16 },
          where: ["The London Rifle Brigade · Christmas Eve 1914", "Londra Tüfekli Tugayı · Noel arifesi, 1914"],
          o: { flares: 0, dugout: false },
          cast: [
            { id: "williams", k: "soldier", side: "uk", yr: 1914, x: 700 },
            { id: "pal", k: "soldier", side: "uk", yr: 1914, x: 960, face: -1, act: "sit" }
          ],
          beats: [
            { who: "williams", q: "att", src: "Rifleman Graham Williams, 1/5th London (London Rifle Brigade), recalling Christmas Eve 1914 decades later; an oral recollection, widely reproduced, not a 1914 document",
              say: ["First the Germans would sing one of their carols and then we would sing one of ours, until when we started up 'O Come, All Ye Faithful' the Germans immediately joined in…",
                "Önce Almanlar kendi ilahilerinden birini söylüyordu, sonra biz kendimizinkinden birini; derken biz 'O Come, All Ye Faithful' ilahisine başlayınca Almanlar hemen katıldı…"] },
            { who: "williams", q: "att", src: "Graham Williams, the same recollection",
              say: ["And I thought, well, this was really a most extraordinary thing: two nations both singing the same carol in the middle of a war.",
                "Düşündüm ki bu gerçekten olağanüstü bir şeydi: savaşın ortasında iki millet aynı ilahiyi söylüyordu."] },
            { who: "nar", say: ["Williams told this story many years later. It is a memory, not a diary from 1914, but many letters written that week describe the same scenes.",
              "Williams bu hikâyeyi yıllar sonra anlattı. Bu, 1914'te tutulmuş bir günlük değil, bir hatıradır; ama o hafta yazılmış pek çok mektup aynı sahneleri anlatır."] }
          ]
        },
        {
          set: "field", mood: "snow", cam: { m: "push", at: [800, 600], k1: 1.1 },
          where: ["No man's land · Christmas Day 1914", "İki hat arası · Noel günü, 1914"],
          o: { wire: true, stumps: true, bursts: 0, smoke: [] },
          cast: [
            { id: "u1", k: "soldier", side: "uk", yr: 1914, x: 300, rifle: false, act: "kneel" },
            { id: "u2", k: "soldier", side: "uk", yr: 1914, x: 520, rifle: false, act: "wave" },
            { id: "u3", k: "soldier", side: "uk", yr: 1914, x: 740, rifle: false },
            { id: "g1", k: "soldier", side: "de", yr: 1914, x: 860, face: -1, rifle: false },
            { id: "g2", k: "soldier", side: "de", yr: 1914, x: 1080, face: -1, rifle: false },
            { id: "g3", k: "soldier", side: "de", yr: 1914, x: 1290, face: -1, rifle: false, act: "wave" }
          ],
          beats: [
            { who: "nar", say: ["On Christmas Day men climbed out and met in no man's land. They shook hands and swapped cigarettes, food, buttons and addresses.",
              "Noel günü askerler siperlerden çıkıp iki hat arasındaki ölü bölgede buluştu. El sıkıştılar; sigara, yiyecek, düğme ve adres değiş tokuş ettiler."],
              cue: "+2 u3:shake g1:shake +6 g2:wave" },
            { who: "nar", say: ["They also buried their dead, who had lain between the lines for weeks. In some places the burials were followed by services attended by both sides.",
              "Haftalardır iki hat arasında yatan ölülerini de gömdüler. Bazı yerlerde cenazelerin ardından iki tarafın da katıldığı dualar okundu."],
              cue: "u3:stand g1:stand g2:stand u2:bow" },
            { who: "nar", say: ["Here and there a ball was kicked about. These were informal games among groups of men, not organised matches between the armies.",
              "Yer yer top da oynandı. Bunlar ordular arasında düzenlenmiş maçlar değil, asker grupları arasında kendiliğinden çıkan oyunlardı."],
              cue: "u2:stand +2 g3:run:1500 +2.5 u2:run:900" }
          ]
        },
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [700, 580], k1: 1.12 },
          where: ["A British dugout · late December 1914", "Bir İngiliz sığınağı · Aralık 1914 sonu"],
          o: { kind: "dugout" },
          cast: [
            { id: "capt", k: "officer", side: "uk", yr: 1914, x: 700, act: "read", paper: true },
            { id: "sgt", k: "soldier", side: "uk", yr: 1914, x: 1000, face: -1, act: "attention" }
          ],
          beats: [
            { who: "nar", say: ["The truce was patchy, mostly in sectors where British and German troops faced each other. Elsewhere the fighting went on, and men were killed on Christmas Day.",
              "Ateşkes her yerde yaşanmadı; daha çok İngiliz ve Alman birliklerinin karşı karşıya olduğu kesimlerde görüldü. Başka yerlerde çarpışma sürdü; Noel günü de insanlar öldü."] },
            { who: "nar", say: ["Commanders on both sides disapproved and issued orders against fraternising. A few local truces happened again at Christmas 1915, but nothing on the same scale.",
              "İki taraftaki komutanlar da bunu onaylamadı ve düşmanla kaynaşmayı yasaklayan emirler verdi. 1915 Noel'inde bazı yerlerde yine küçük ateşkesler oldu, ama aynı ölçüde değil."],
              cue: "+3 capt:point:1.5" }
          ]
        }
      ]
    },
    {
      title: ["Serbia Holds, Egypt Is Lost", "Sırbistan Direniyor, Mısır Elden Çıkıyor"],
      when: ["Serbia, Egypt and Mesopotamia, December 1914", "Sırbistan, Mısır ve Irak, Aralık 1914"],
      shots: [
        {
          set: "map", mood: "amber", cam: { m: "push", at: "kolubara", k1: 1.16 },
          o: { view: "serbia", title: ["The Kolubara", "Kolubara"], sub: ["16 November – 15 December 1914", "16 Kasım – 15 Aralık 1914"],
            places: ["belgrade", "kolubara", "nis", "sarajevo"],
            arrows: [{ from: [44.6, 19.2], to: [44.3, 20.0], side: "c", at: [0.08, 0.26], w: 26 }, { from: [44.95, 20.3], to: "belgrade", side: "c", at: [0.22, 0.36], w: 22 },
              { from: [44.05, 20.45], to: [44.35, 19.85], side: "e", at: [0.72, 0.9], w: 28, label: ["Putnik", "Putnik"] }],
            pins: [{ at: "belgrade", side: "c", t: 0.34, label: ["2 December", "2 Aralık"] }],
            rings: [{ at: "kolubara", t: 0.16, r: 34 }] },
          beats: [
            { who: "nar", say: ["In Serbia, General Potiorek's third invasion had driven the Serbs back. The Battle of the Kolubara began on 16 November, and on 2 December Austro-Hungarian troops entered Belgrade.",
              "Sırbistan'da General Potiorek'in üçüncü istilası Sırpları geri çekilmeye zorlamıştı. Kolubara Muharebesi 16 Kasım'da başladı; 2 Aralık'ta Avusturya-Macaristan birlikleri Belgrad'a girdi."] },
            { who: "nar", say: ["The date had been chosen with care: it was the anniversary of Franz Joseph's accession to the throne in 1848.",
              "Tarih özenle seçilmişti: Franz Joseph'in 1848'de tahta çıkışının yıl dönümüydü."] },
            { who: "nar", say: ["But the Serbs had received new shells from France, and their commander, Field Marshal Radomir Putnik, saw that the invaders were overstretched. On 3 December he struck back.",
              "Ama Sırplara Fransa'dan yeni top mermileri ulaşmıştı; komutanları Voyvoda Radomir Putnik de istilacıların fazla yayıldığını görmüştü. 3 Aralık'ta karşı saldırıya geçti."] }
          ]
        },
        {
          set: "field", mood: "storm", cam: { m: "panR", hand: 1 }, fx: "rain",
          where: ["The heights of Suvobor · December 1914", "Suvobor tepeleri · Aralık 1914"],
          o: { bursts: 3, every: 2600, trees: true },
          cast: [
            { id: "sr0", k: "officer", side: "rs", x: -100, move: [-100, 1350, 0.06, 0.5], act: "charge" },
            { id: "sr1", k: "soldier", side: "rs", yr: 1914, x: -250, move: [-250, 1250, 0.08, 0.54], act: "charge" },
            { id: "sr2", k: "soldier", side: "rs", yr: 1914, x: -420, move: [-420, 1150, 0.12, 0.6], act: "charge" },
            { id: "sr3", k: "soldier", side: "rs", yr: 1914, x: -600, move: [-600, 1300, 0.4, 0.92], act: "charge" }
          ],
          beats: [
            { who: "nar", say: ["The First Army under General Živojin Mišić led the attack from the heights of Suvobor. Within days the Austro-Hungarian armies were in full retreat.",
              "General Jivojin Mişiç komutasındaki Birinci Ordu, Suvobor tepelerinden saldırıya öncülük etti. Birkaç gün içinde Avusturya-Macaristan orduları tam bir geri çekilişe geçti."],
              cue: "+3 boom:1200:748:1:0.9 +6 boom:1320:736:0.9:0.9" },
            { who: "nar", say: ["On 15 December Serbian troops re-entered Belgrade. Serbia was clear of the invaders, and Potiorek was soon dismissed.",
              "15 Aralık'ta Sırp birlikleri Belgrad'a yeniden girdi. Sırbistan istilacılardan temizlenmişti; Potiorek kısa süre sonra görevden alındı."] }
          ]
        },
        {
          set: "skyline", mood: "dawn", cam: { m: "pull", k0: 1.1 },
          where: ["Belgrade · 15 December 1914", "Belgrad · 15 Aralık 1914"],
          o: { city: "belgrade", harbor: true },
          beats: [
            { who: "nar", say: ["It was one of the great upsets of 1914. But Serbia's losses were heavy, and that winter typhus swept through the exhausted country, killing soldiers, civilians and prisoners alike.",
              "Bu, 1914'ün en büyük sürprizlerinden biriydi. Ama Sırbistan'ın kayıpları ağırdı ve o kış tifüs bitkin ülkeyi kasıp kavurdu; askerleri, sivilleri ve esirleri ayırt etmeden öldürdü."] }
          ]
        },
        {
          set: "street", mood: "day", cam: { m: "push", at: [800, 560], k1: 1.1 },
          where: ["Cairo · 18–19 December 1914", "Kahire · 18–19 Aralık 1914"],
          o: { vista: "minaret", lit: 0.1 },
          cast: [
            { id: "herald", k: "civ", hat: "fez", x: 760, act: "read", paper: true },
            { id: "e1", k: "civ", hat: "fez", x: 540, face: 1 },
            { id: "e2", k: "worker", hat: "fez", x: 1000, face: -1 },
            { id: "e3", k: "imam", x: 1150, face: -1, depth: 0.97 },
            { id: "tommyEg", k: "soldier", side: "uk", yr: 1914, x: 1330, face: -1, act: "attention" }
          ],
          beats: [
            { who: "nar", say: ["Egypt had been occupied by Britain since 1882, but in law it still belonged to the Ottoman Empire. On 18 December Britain proclaimed a protectorate over it.",
              "Mısır 1882'den beri İngiliz işgali altındaydı, ama hukuken hâlâ Osmanlı Devleti'ne bağlıydı. 18 Aralık'ta İngiltere Mısır üzerinde himaye ilan etti."] },
            { who: "nar", say: ["Next day the Khedive, Abbas Hilmi II, who was in Constantinople and had sided with the Ottomans, was deposed. His uncle, Hüseyin Kâmil, was made Sultan of Egypt.",
              "Ertesi gün, İstanbul'da bulunan ve Osmanlıların yanında yer alan Hidiv Abbas Hilmi Paşa tahttan indirildi. Amcası Hüseyin Kâmil, Mısır Sultanı yapıldı."],
              cue: "+2 e2:turn +4 e1:raise" },
            { who: "nar", say: ["Egypt was not annexed, but Ottoman sovereignty there, dating back to 1517, was ended. Egypt became Britain's base for the campaigns at Suez, Gallipoli and in Palestine.",
              "Mısır ilhak edilmedi, ama 1517'den beri süren Osmanlı egemenliği sona erdi. Mısır, İngiltere'nin Süveyş, Çanakkale ve Filistin seferleri için üssü oldu."],
              cue: "e1:stand" }
          ]
        },
        {
          set: "map", mood: "amber", cam: { m: "pull", k0: 1.12 },
          o: { view: "mideast", title: ["The end of 1914", "1914'ün sonu"], sub: ["The Ottoman fronts", "Osmanlı cepheleri"],
            places: ["istanbul", "canakkale", "sarikamis", "qurna", "basra", "suez", "cairo"],
            pins: [{ at: "qurna", side: "e", t: 0.12, label: ["Qurna, 9 Dec", "Kurna, 9 Ara"] }, { at: "sarikamis", side: "c", t: 0.4, label: ["Caucasus", "Kafkasya"] },
              { at: "suez", side: "e", t: 0.47, label: ["Suez Canal", "Süveyş Kanalı"] }, { at: "canakkale", side: "c", t: 0.54 }],
            notes: [{ at: "canakkale", t: 0.55, text: ["Dardanelles", "Çanakkale Boğazı"], dx: -210, dy: 44 }],
            rings: [{ at: "qurna", t: 0.14, r: 26 }] },
          beats: [
            { who: "nar", say: ["In Mesopotamia the Ottoman garrison of Qurna, under Subhi Bey, surrendered on 9 December, and the British held the whole of the Shatt al-Arab.",
              "Irak'ta Subhi Bey komutasındaki Kurna garnizonu 9 Aralık'ta teslim oldu ve bütün Şattülarap İngilizlerin eline geçti."] },
            { who: "nar", say: ["As 1914 ended, the Ottoman Empire was fighting in the Caucasus and in Mesopotamia, preparing to strike at the Suez Canal, and expecting an attack on the Dardanelles.",
              "1914 sona ererken Osmanlı Devleti Kafkasya'da ve Irak'ta savaşıyor, Süveyş Kanalı'na saldırmaya hazırlanıyor ve Çanakkale'ye bir saldırı bekliyordu."] },
            { who: "nar", say: ["Across Europe, the short war that so many had hoped for had not come. Millions of men were now in uniform, and every nation was counting its dead.",
              "Avrupa'nın dört bir yanında pek çok kişinin umduğu kısa savaş gerçekleşmemişti. Milyonlarca insan artık silah altındaydı ve her ülke ölülerini sayıyordu."] }
          ]
        }
      ]
    }
  ]
});
