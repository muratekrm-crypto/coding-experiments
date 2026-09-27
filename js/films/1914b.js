/* The Great War — films for July–December 1914 (ids "1914-07" … "1914-12").
   Screenplay format: see docs/film-dsl.md. Facts follow research/y1914.md (with its ✗ corrections).
   Every part runs at least two minutes. Quotation marks in subtitles:
   q:"doc" documented, q:"para" close paraphrase, q:"att" attributed or unverified wording. */

Object.assign(GW.SPEAKERS, {
  hoyos: ["Count Alexander Hoyos", "Kont Alexander Hoyos"],
  tschirschky: ["Ambassador Tschirschky", "Büyükelçi Tschirschky"]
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
              "Başbakan Nikola Pašić seçim gezisindeydi; notayı Maliye Bakanı Lazar Paču aldı. Bir girişin ardından on madde hâlinde talepler sıralanıyordu."] },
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
              "Sırbistan 25 Temmuz öğleden sonra seferberlik ilan etti. Sürenin dolmasına beş dakika kala da Pašić cevabı bizzat Avusturya-Macaristan elçiliğine getirdi."],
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
              "Telgraf Bükreş üzerinden gitti. Pašić onu hükümetin taşındığı Niş'te saat 12.30'da aldı ve önce bir aldatmaca olabileceğini düşündü. Saraybosna'nın üzerinden tam bir ay geçmişti."] }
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
            { who: "nar", say: ["Ottoman opinion was furious. Much of the price had been raised by public subscription through the Navy League: in towns and villages, people had given what they could.",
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
