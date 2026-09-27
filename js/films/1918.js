/* The Great War — films for 1918 (January–November) and the epilogue "aftermath".
   Screenplay format: see docs/film-dsl.md. Every part runs at least two minutes.
   Facts and quotations follow research/y1918.md, including its corrections.
   Quotation marks in subtitles: q:"doc" documented, q:"para" close paraphrase, q:"att" attributed. */

Object.assign(GW.SPEAKERS, {
  admiralty: ["British Admiralty statement", "İngiliz Amiralliği açıklaması"],
  vorwaerts: ["Vorwärts, the Social Democratic daily", "Sosyal Demokrat günlük gazete Vorwärts"],
  sovietgov: ["Soviet government statement", "Sovyet hükümeti bildirisi"],
  germanghq: ["German General Headquarters", "Alman Başkomutanlığı"],
  ap: ["Associated Press correspondent", "Associated Press muhabiri"],
  diaz: ["General Armando Diaz", "General Armando Diaz"],
  cecil: ["Lord Robert Cecil", "Lord Robert Cecil"],
  guglielmotti: ["General Guglielmotti, Italian military attaché", "İtalyan askerî ataşesi General Guglielmotti"],
  liebknecht: ["Karl Liebknecht", "Karl Liebknecht"],
  frenchwo: ["French War Office", "Fransız Harbiye Nezareti"],
  britsummary: ["British official summary", "İngiliz resmî özeti"],
  haigFM: ["Field Marshal Sir Douglas Haig", "Mareşal Sir Douglas Haig"],
  pilots: ["German airmen, as reported from Amsterdam", "Amsterdam'dan bildirildiğine göre Alman pilotlar"]
});

/* ======================= JANUARY 1918 ======================= */
GW.film("1918-01", {
  title: ["Fourteen Points", "On Dört İlke"],
  date: ["January 1918", "Ocak 1918"],
  mood: "amber",
  poster: [2, 1, 0.55],
  topics: [
    {
      title: ["Wilson's Fourteen Points", "Wilson'un On Dört İlkesi"],
      when: ["Washington, 8 January 1918", "Washington, 8 Ocak 1918"],
      shots: [
        {
          set: "map", mood: "amber", cam: { m: "push", at: "brest", k1: 1.14 },
          o: { view: "europe", title: ["Europe, January 1918", "Avrupa, Ocak 1918"], sub: ["The fourth winter of the war", "Savaşın dördüncü kışı"],
            places: ["brest", "petrograd", "berlin", "vienna", "istanbul"], rings: [{ at: "brest", t: 0.18, r: 40 }],
            pins: [{ at: "brest", side: "n", t: 0.22, label: ["Peace talks", "Barış görüşmeleri"] }, { at: "istanbul", side: "c", t: 0.5 }],
            stamp: ["January 1918", "Ocak 1918"] },
          beats: [
            { who: "nar", say: ["January 1918, the fourth winter of the war. Russia, shaken by two revolutions, had stopped fighting and was negotiating peace with the Central Powers at Brest-Litovsk.",
              "Ocak 1918, savaşın dördüncü kışı. İki devrimle sarsılan Rusya çarpışmayı bırakmış, Brest-Litovsk'ta İttifak Devletleri'yle barış görüşüyordu."] },
            { who: "nar", say: ["The Bolsheviks had also published the Allies' secret treaties, which shared out enemy lands in advance, large parts of the Ottoman Empire among them.",
              "Bolşevikler, İtilaf Devletleri'nin düşman topraklarını önceden paylaştıran gizli antlaşmalarını da yayımlamıştı. Paylaşılanlar arasında Osmanlı topraklarının büyük bölümü de vardı."] },
            { who: "nar", say: ["People in every warring country were asking what they were still fighting for. On 8 January the American president, Woodrow Wilson, gave his answer.",
              "Savaşan her ülkede insanlar artık ne için savaştıklarını soruyordu. 8 Ocak'ta ABD Başkanı Woodrow Wilson kendi cevabını verdi."] }
          ]
        },
        {
          set: "hall", mood: "day", cam: { m: "push", at: [800, 470], k1: 1.14 },
          where: ["Washington · the Capitol · 8 January 1918", "Washington · Kongre Binası · 8 Ocak 1918"],
          o: { kind: "parliament", flag: "us", cheer: 0.96 },
          cast: [{ id: "wilson", k: "minister", glasses: true, x: 800 }],
          beats: [
            { who: "nar", say: ["Wilson spoke in person to a joint session of Congress. He set out fourteen points: a programme, he argued, for a peace that could last.",
              "Wilson, Kongre'nin ortak oturumunda bizzat konuştu. On dört madde sıraladı: ona göre bunlar kalıcı olabilecek bir barışın programıydı."] },
            { who: "wilson", q: "doc", src: "Fourteen Points address, 8 Jan 1918, Point I (AP text, Bisbee Daily Review, 9 Jan 1918)",
              say: ["Open covenants of peace, openly arrived at, after which there shall be no private international understandings of any kind, but diplomacy shall proceed always frankly and in the public view.",
                "Açıkça varılmış açık barış antlaşmaları; bundan sonra hiçbir türden gizli uluslararası anlaşma olmayacak, diplomasi her zaman dürüstçe ve kamuoyunun gözü önünde yürüyecek."] },
            { who: "nar", say: ["Other points asked for freedom of the seas, lower trade barriers and fewer arms. Belgium was to be evacuated and restored, and Russia left free to choose its own path.",
              "Öteki maddeler denizlerde serbestlik, ticaret engellerinin kaldırılması ve silahların azaltılmasını istiyordu. Belçika boşaltılıp onarılacak, Rusya kendi yolunu seçmekte serbest bırakılacaktı."] },
            { who: "nar", say: ["The peoples of Austria-Hungary were offered 'autonomous development', and the last point proposed a general association of nations: the future League of Nations.",
              "Avusturya-Macaristan halklarına 'özerk gelişme' imkânı tanınıyor, son madde ise genel bir milletler birliği öneriyordu: ileride kurulacak Milletler Cemiyeti."] },
            { who: "nar", say: ["Point Twelve dealt with the Ottoman Empire, Germany's ally. In a single sentence, it made three separate promises.",
              "On İkinci Madde, Almanya'nın müttefiki Osmanlı Devleti'yle ilgiliydi. Tek bir cümlede birbirinden ayrı üç vaat içeriyordu."] },
            { who: "wilson", q: "doc", src: "Point XII, National Archives transcript ('portion'; the 1918 AP text reads 'portions')",
              say: ["The Turkish portion of the present Ottoman Empire should be assured a secure sovereignty,",
                "Bugünkü Osmanlı İmparatorluğu'nun Türk kesimine güvenli bir egemenlik sağlanmalıdır;"], cue: "wilson:point:1.9" },
            { who: "wilson", q: "doc", src: "Point XII, National Archives transcript",
              say: ["but the other nationalities which are now under Turkish rule should be assured an undoubted security of life and an absolutely unmolested opportunity of autonomous development,",
                "ama şu anda Türk yönetimi altındaki öteki milletlere de kesin bir can güvenliği ve hiçbir engelle karşılaşmadan özerk gelişme imkânı sağlanmalıdır;"] },
            { who: "wilson", q: "doc", src: "Point XII, National Archives transcript",
              say: ["and the Dardanelles should be permanently opened as a free passage to the ships and commerce of all nations under international guarantees.",
                "Çanakkale Boğazı da uluslararası güvenceler altında, bütün milletlerin gemilerine ve ticaretine serbest bir geçit olarak sürekli açık tutulmalıdır."] }
          ]
        },
        {
          set: "map", mood: "amber", cam: { m: "pull", k0: 1.12 },
          o: { view: [22, 50, 18, 46], title: ["Point XII", "12. Madde"], sub: ["The Ottoman Empire in Wilson's programme", "Wilson'un programında Osmanlı Devleti"],
            places: ["istanbul", "canakkale", "ankara", "erzurum", "baghdad", "damascus", "jerusalem", "mecca"],
            notes: [{ at: [38.9, 33.4], t: 0.08, text: ["'Turkish portion': secure sovereignty", "'Türk kesimi': güvenli egemenlik"] },
              { at: [31.4, 37.2], t: 0.2, text: ["Other nationalities: autonomous development", "Öteki milletler: özerk gelişme"] },
              { at: "canakkale", t: 0.42, dx: 26, dy: 52, text: ["Straits: open to all", "Boğazlar: herkese açık"] }],
            rings: [{ at: "canakkale", t: 0.4, r: 34 }] },
          beats: [
            { who: "nar", say: ["In plain words: the Turkish heartland would keep its sovereignty. The Arabs, Armenians and other peoples under Ottoman rule were promised safety and self-rule.",
              "Açık bir dille: Türk yurdu egemenliğini koruyacaktı. Osmanlı yönetimindeki Araplara, Ermenilere ve öteki halklara ise can güvenliği ve kendi kendini yönetme hakkı vaat ediliyordu."] },
            { who: "nar", say: ["And the Straits, closed to the Allies since 1914, were to be opened to the ships of every nation under international guarantees.",
              "1914'ten beri İtilaf gemilerine kapalı olan Boğazlar ise uluslararası güvenceler altında bütün milletlerin gemilerine açılacaktı."] },
            { who: "nar", say: ["It was no promise to keep the empire whole. Point Twelve put the future of its non-Turkish provinces on the agenda of the coming peace conference.",
              "Bu, imparatorluğun bütünlüğünü koruma sözü değildi. On İkinci Madde, Türk olmayan vilayetlerin geleceğini yapılacak barış konferansının gündemine koyuyordu."] },
            { who: "nar", say: ["Berlin and Vienna did not take up the offer. Ten months later, facing defeat, Germany would ask for an armistice on the basis of these very points.",
              "Berlin ve Viyana bu çağrıya uymadı. On ay sonra, yenilgiyle yüz yüze gelen Almanya, tam da bu ilkeler temelinde ateşkes isteyecekti."] }
          ]
        }
      ]
    },
    {
      title: ["Bread and Peace", "Ekmek ve Barış"],
      when: ["Vienna and Berlin, January 1918", "Viyana ve Berlin, Ocak 1918"],
      shots: [
        {
          set: "street", mood: "snow", cam: { m: "panR", k: 1.06 }, fx: "snow",
          where: ["Wiener Neustadt and Vienna · January 1918", "Wiener Neustadt ve Viyana · Ocak 1918"],
          o: { vista: "spire", lit: 0.12 },
          cast: [
            { id: "q1", k: "woman", x: 230, face: 1 }, { id: "q2", k: "woman", x: 300, face: 1, bundle: true }, { id: "q3", k: "child", x: 360, face: 1 },
            { id: "w1", k: "worker", x: 560, move: [560, 1450, 0.3, 0.95], flag: "#8f2a22" },
            { id: "w2", k: "worker", x: 460, move: [460, 1330, 0.33, 0.97] },
            { id: "w3", k: "worker", x: 380, move: [380, 1230, 0.36, 1] }
          ],
          beats: [
            { who: "nar", say: ["Behind the lines, the fourth winter of the war meant hunger. In January 1918 Austria-Hungary cut the flour ration again, this time by half.",
              "Cephe gerisinde savaşın dördüncü kışı açlık demekti. Ocak 1918'de Avusturya-Macaristan un tayınını bir kez daha, bu kez yarı yarıya düşürdü."] },
            { who: "nar", say: ["The workers of the Daimler motor works at Wiener Neustadt, south of Vienna, downed tools. Within days the strike had spread to Vienna and far beyond.",
              "Viyana'nın güneyindeki Wiener Neustadt'ta, Daimler motor fabrikasının işçileri iş bıraktı. Birkaç gün içinde grev Viyana'ya ve çok daha uzaklara yayıldı."] },
            { who: "nar", say: ["A report at the time said the strike took more than a million men and women from their work, most of them in the war industries.",
              "Dönemin bir haberine göre grev, çoğu savaş sanayisinde çalışan bir milyonu aşkın kadını ve erkeği işinden alıkoydu."] },
            { who: "nar", say: ["For days no newspaper appeared in Vienna except a strike sheet of the socialist Arbeiter-Zeitung. By Monday, 21 January, the strike had virtually ended.",
              "Günlerce Viyana'da sosyalist Arbeiter-Zeitung'un grev bülteni dışında hiçbir gazete çıkmadı. 21 Ocak Pazartesi sabahı grev fiilen sona ermişti."] }
          ]
        },
        {
          set: "street", mood: "night", cam: { m: "push", k1: 1.12 },
          where: ["Berlin · 28 January 1918", "Berlin · 28 Ocak 1918"],
          o: { vista: "gate", lit: 0.3 },
          cast: [
            { id: "b1", k: "worker", x: 520, act: "raise", flag: "#8f2a22" }, { id: "b2", k: "worker", x: 700, act: "raise" },
            { id: "b3", k: "woman", x: 860, hat: "bun" }, { id: "b4", k: "worker", x: 1020, face: -1 }, { id: "b5", k: "worker", x: 1180, face: -1, act: "raise" }
          ],
          beats: [
            { who: "nar", say: ["On 28 January the strike reached Berlin. Munitions and metal workers walked out, called by the Revolutionary Shop Stewards under Richard Müller.",
              "28 Ocak'ta grev Berlin'e ulaştı. Richard Müller önderliğindeki Devrimci Fabrika Temsilcileri'nin çağrısıyla mühimmat ve metal işçileri iş bıraktı."] },
            { who: "nar", say: ["How many struck? The organisers spoke of some 400,000 in Berlin alone. German officials claimed that only 99,000 had failed to appear for work.",
              "Kaç kişi greve katıldı? Örgütleyiciler yalnızca Berlin'de 400.000 kadar grevciden söz ediyordu. Alman yetkilileri ise işe gelmeyenlerin yalnızca 99.000 kişi olduğunu ileri sürdü."] },
            { who: "nar", say: ["Across Germany, estimates run from half a million to more than a million strikers. In Berlin they elected a workers' council of 414 members.",
              "Almanya genelinde tahminler yarım milyon ile bir milyonu aşkın grevci arasında değişir. Berlin'deki grevciler 414 üyeli bir işçi konseyi seçti."] },
            { who: "vorwaerts", q: "doc", src: "Vorwärts, c. 29 Jan 1918, in the English wire translation printed by the Bisbee Daily Review, 30 Jan 1918 (German original not checked)",
              say: ["They want food and peace and Germany free outwardly and inwardly.", "İstedikleri yiyecek ve barış; dışta ve içte özgür bir Almanya."], cue: "b2:cheer" }
          ]
        },
        {
          set: "square", mood: "storm", cam: { m: "pull", k0: 1.14 },
          where: ["Berlin · the end of January 1918", "Berlin · Ocak 1918'in sonu"],
          o: { building: "palace", steps: true, crowd: { hats: ["flatcap", "flatcap", "bowler", "womanhat", "bare"], raised: 0.18, flags: "#8f2a22" } },
          cast: [
            { id: "s1", k: "soldier", side: "de", yr: 1918, x: 610, y: 624, s: 0.6, depth: 0.46, act: "attention" },
            { id: "s2", k: "soldier", side: "de", yr: 1918, x: 700, y: 624, s: 0.6, depth: 0.46, act: "attention" },
            { id: "s3", k: "officer", side: "de", x: 800, y: 624, s: 0.6, depth: 0.46, act: "read", paper: true },
            { id: "s4", k: "soldier", side: "de", yr: 1918, x: 900, y: 624, s: 0.6, depth: 0.46, act: "attention" },
            { id: "s5", k: "soldier", side: "de", yr: 1918, x: 990, y: 624, s: 0.6, depth: 0.46, act: "attention" }
          ],
          beats: [
            { who: "nar", say: ["The authorities struck back. A German newspaper reported that Field Marshal Hindenburg had warned the strikers to stop their movement at once.",
              "Yetkililer karşılık verdi. Bir Alman gazetesinin haberine göre Mareşal Hindenburg, grevcileri hareketlerine derhâl son vermeleri için uyardı."] },
            { who: "nar", say: ["On 31 January Berlin was placed under a sharper state of siege. Big factories came under military control, and many strikers were called up to the army.",
              "31 Ocak'ta Berlin'de sıkıyönetim ağırlaştırıldı. Büyük fabrikalar askerî denetime alındı, grevcilerin birçoğu askere çağrıldı."], cue: "s3:point:1.6" },
            { who: "nar", say: ["In early February the strike collapsed. But it had shown that hunger and war-weariness were eating away at the Central Powers from within.",
              "Şubat başında grev çöktü. Ama açlığın ve savaş yorgunluğunun İttifak Devletleri'ni içten içe kemirdiğini göstermişti."] },
            { who: "nar", say: ["Germany's generals drew their own conclusion. With Russia out of the war, they would stake everything on one great offensive in the west before the Americans arrived.",
              "Almanya'nın generalleri kendi sonuçlarını çıkardı. Rusya savaştan çekildiğine göre, Amerikalılar gelmeden batıda büyük bir taarruza her şeyi yatıracaklardı."] }
          ]
        }
      ]
    },
    {
      title: ["Imbros: the Last Sortie", "İmroz: Son Akın"],
      when: ["The Aegean, 20–26 January 1918", "Ege Denizi, 20–26 Ocak 1918"],
      shots: [
        {
          set: "map", mood: "amber", cam: { m: "push", at: "imbros", k1: 1.12 },
          o: { view: [25.1, 26.8, 39.72, 40.62], title: ["The Dardanelles", "Çanakkale Boğazı"], sub: ["20 January 1918", "20 Ocak 1918"],
            places: ["imbros", "canakkale", "narrows", "mudros", "tenedos"],
            routes: [{ pts: ["narrows", [40.03, 26.24], [40.02, 26.1], [40.1, 25.98]], side: "c", at: [0.3, 0.62], label: ["Yavuz and Midilli", "Yavuz ve Midilli"] }],
            pins: [{ at: [40.12, 25.93], side: "e", t: 0.7, label: ["Kusu Bay", "Kusu Limanı"] }],
            stamp: ["20 January 1918", "20 Ocak 1918"] },
          beats: [
            { who: "nar", say: ["Since August 1914 the German warships Goeben and Breslau had sailed under the Ottoman flag as Yavuz and Midilli, still with mostly German crews.",
              "Ağustos 1914'ten beri Alman savaş gemileri Goeben ve Breslau, Yavuz ve Midilli adlarıyla Osmanlı sancağı altında yüzüyordu; mürettebatları hâlâ çoğunlukla Almandı."] },
            { who: "nar", say: ["At dawn on 20 January 1918 the two ships slipped out of the Dardanelles. Their target was the British squadron watching the Straits from the island of Imbros.",
              "20 Ocak 1918 şafağında iki gemi gizlice Çanakkale Boğazı'ndan çıktı. Hedefleri, Boğaz'ı İmroz Adası'ndan gözetleyen İngiliz gemileriydi."] },
            { who: "nar", say: ["It would be the Ottoman navy's last battle of the war. Turkish historians still call it by that name: 'the last battle of the Ottoman fleet'.",
              "Bu, Osmanlı donanmasının savaştaki son muharebesi olacaktı. Türk tarih yazımı onu bugün de bu adla anar: 'Osmanlı donanmasının son savaşı'."] }
          ]
        },
        {
          set: "sea", mood: "dawn", cam: { m: "panL", k: 1.06 },
          where: ["Kusu Bay, Imbros · 20 January 1918", "Kusu Limanı, İmroz · 20 Ocak 1918"],
          o: { coast: "left", clouds: 6 },
          cast: [
            { id: "raglan", k: "ship", ship: "pre", x: 420, y: 686, s: 0.5, depth: 0.7, clip: 690, sinkDur: 9000 },
            { id: "m28", k: "ship", ship: "steamer", x: 650, y: 694, s: 0.45, depth: 0.7, clip: 698, sinkDur: 4000 },
            { id: "yavuz", k: "ship", ship: "bc", x: 1850, y: 768, s: 0.9, face: -1, move: [1850, 1230, 0, 0.3] },
            { id: "midilli", k: "ship", ship: "cruiser", x: 2050, y: 730, s: 0.65, face: -1, depth: 0.85, move: [2050, 1440, 0.02, 0.32] }
          ],
          beats: [
            { who: "nar", say: ["In Kusu Bay, on the east coast of Imbros, lay two British monitors: shallow ships with heavy guns, built to bombard coasts. They were caught at anchor.",
              "İmroz'un doğu kıyısındaki Kusu Limanı'nda iki İngiliz monitörü demirliydi: kıyıları dövmek için yapılmış, ağır toplu, sığ gemiler. Demir üstünde yakalandılar."] },
            { who: "nar", say: ["Yavuz opened fire. The monitor Raglan was sunk with 127 dead. The small monitor M28 was hit and blew up; eleven of her crew were killed.",
              "Yavuz ateş açtı. Raglan monitörü battı; 127 kişi öldü. Küçük M28 monitörü de isabet alıp infilak etti; mürettebatından on bir kişi öldü."],
              cue: "yavuz:fire midilli:fire +1.6 boom:430:676:1:0.7:w +3 boom:400:670:1.3:0.7 flash:0.3 raglan:sink +5.2 boom:655:684:1.5:0.7 flash:0.45 shake:6 m28:sink", hold: 1500 },
            { who: "nar", say: ["Then the two ships turned away from Imbros, heading south-west. Their course led them straight into a British minefield.",
              "Ardından iki gemi İmroz'dan ayrılıp güneybatıya yöneldi. Rotaları onları doğruca bir İngiliz mayın tarlasına götürdü."], cue: "yavuz:move:2100:0.05 midilli:move:2300:0.05" }
          ]
        },
        {
          set: "sea", mood: "storm", cam: { m: "push", at: [880, 700], k1: 1.14 },
          where: ["South of Imbros · morning, 20 January", "İmroz'un güneyi · 20 Ocak sabahı"],
          o: { clouds: 9 },
          cast: [
            { id: "midilli", k: "ship", ship: "cruiser", x: 880, y: 742, s: 0.85, face: -1, clip: 746, sinkDur: 16000, sinkDir: -1 },
            { id: "yavuz", k: "ship", ship: "bc", x: 1480, y: 700, s: 0.6, face: -1, depth: 0.8, speed: 0.04 }
          ],
          beats: [
            { who: "nar", say: ["Midilli struck mine after mine, about five in all, and sank. Most of her crew went down with her.",
              "Midilli art arda mayınlara çarptı; toplam beş kadar mayın patladı ve gemi battı. Mürettebatının büyük bölümü onunla birlikte sulara gömüldü."],
              cue: "+0.8 boom:960:738:1.2:1:w shake:5 +2.4 boom:820:740:1:1:w +3.8 boom:900:734:1.4:1:w flash:0.3 +4.2 midilli:sink +5.6 boom:780:742:1:1:w", hold: 2500 },
            { who: "nar", say: ["Yavuz struck a mine too, and then two more. Listing and taking in water, she turned back towards the Straits.",
              "Yavuz da bir mayına, ardından iki mayına daha çarptı. Yana yatmış, su alan gemi Boğaz'a doğru geri döndü."],
              cue: "+1 boom:1400:696:1:0.8:w shake:4 +3 boom:1380:698:0.8:0.8:w +4 yavuz:move:1900:0.03" }
          ]
        },
        {
          set: "sea", mood: "day", cam: { m: "push", at: [800, 650], k1: 1.1 },
          where: ["Nara Point, the Dardanelles · 20–26 January", "Nara Burnu, Çanakkale Boğazı · 20–26 Ocak"],
          o: { coast: "straits", horizon: 610, clouds: 7 },
          cast: [
            { id: "yavuz", k: "ship", ship: "bc", x: 760, y: 690, s: 0.7, face: -1, wake: false },
            { id: "p1", k: "plane", x: -200, y: 250, s: 0.6 }, { id: "p2", k: "plane", x: -520, y: 320, s: 0.5 },
            { id: "turgut", k: "ship", ship: "pre", x: 1900, y: 700, s: 0.6, face: -1, depth: 0.9 }
          ],
          beats: [
            { who: "nar", say: ["Near Nara Point, inside the Dardanelles, Yavuz stuck fast on a sandbank. For days British aircraft came over to bomb her.",
              "Boğaz'ın içinde, Nara Burnu yakınında Yavuz bir kum sığlığına saplanıp kaldı. İngiliz uçakları günlerce onu bombalamaya geldi."],
              cue: "p1:move:1900:0.3 p2:move:1900:0.3 +4 boom:690:688:0.8:1:w +5 boom:880:692:0.7:1:w" },
            { who: "admiralty", q: "doc", src: "British Admiralty statement, London, 22 Jan 1918, as printed in the Bisbee Daily Review, 23 Jan 1918",
              say: ["The Goeben now was in such a damaged condition that she steered for the shore and beached at the extreme end of Nagara point about 100 yards from the lighthouse.",
                "Goeben o sırada öyle hasarlıydı ki kıyıya yöneldi ve Nağara Burnu'nun en ucunda, fenere yaklaşık yüz yarda uzaklıkta karaya oturtuldu."] },
            { who: "nar", say: ["That was the British version. Turkish accounts say that Yavuz, limping home, ran aground on the Nara shoal by accident, through an error of navigation.",
              "Bu, İngiliz tarafının anlatımıydı. Türk kaynaklarına göre ise yaralı hâlde dönen Yavuz, bir seyir hatası yüzünden kazara Nara sığlığına oturdu."] },
            { who: "nar", say: ["Yavuz survived the air raids, and one British seaplane failed to return. On 26 January the old battleship Turgut Reis towed her off the shoal.",
              "Yavuz hava saldırılarını atlattı; bir İngiliz deniz uçağı üssüne dönmedi. 26 Ocak'ta eski zırhlı Turgut Reis onu sığlıktan çekip kurtardı."],
              cue: "turgut:move:1180:0.06" },
            { who: "nar", say: ["Imbros cost the Ottoman navy its most modern cruiser and left Yavuz badly damaged. The fleet's power to strike at sea was spent.",
              "İmroz, Osmanlı donanmasına en modern kruvazörüne mal oldu ve Yavuz'u ağır hasarlı bıraktı. Filonun denizde saldırı gücü tükenmişti."] }
          ]
        }
      ]
    }
  ]
});

/* ======================= FEBRUARY 1918 ======================= */
GW.film("1918-02", {
  title: ["Neither War nor Peace", "Ne Savaş Ne Barış"],
  date: ["February 1918", "Şubat 1918"],
  mood: "snow",
  poster: [1, 2, 0.5],
  topics: [
    {
      title: ["Neither War nor Peace", "Ne Savaş Ne Barış"],
      when: ["Brest-Litovsk and the Eastern Front, 9–23 February 1918", "Brest-Litovsk ve Doğu Cephesi, 9–23 Şubat 1918"],
      shots: [
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [860, 520], k1: 1.12 },
          where: ["Brest-Litovsk · the peace conference", "Brest-Litovsk · barış konferansı"],
          o: { kind: "club", windows: 3, props: [{ k: "table", x: 640, w: 700, cloth: true, papers: 5, front: true }] },
          cast: [
            { id: "hoffmann", k: "officer", side: "de", hat: "bare", x: 380, act: "sit" },
            { id: "kuhlmann", k: "minister", x: 520, act: "sit" },
            { id: "czernin", k: "minister", x: 660, act: "sit", mus: "walrus" },
            { id: "ottoman", k: "minister", side: "tr", x: 800, act: "sit", mus: "brush" },
            { id: "trotsky", k: "civ", hat: "bare", glasses: true, mus: "goatee", x: 1140, face: -1 }
          ],
          beats: [
            { who: "nar", say: ["At Brest-Litovsk, peace talks between Soviet Russia and the Central Powers dragged on through the winter. Germany demanded vast lands in the west.",
              "Brest-Litovsk'ta Sovyet Rusya ile İttifak Devletleri arasındaki barış görüşmeleri kış boyunca sürüncemede kaldı. Almanya batıda geniş topraklar istiyordu."] },
            { who: "nar", say: ["On 9 February the Central Powers signed a separate peace with the new Ukrainian People's Republic. It promised them grain, and became known as the 'Bread Peace'.",
              "9 Şubat'ta İttifak Devletleri yeni Ukrayna Halk Cumhuriyeti ile ayrı bir barış imzaladı. Kendilerine tahıl vaat eden bu antlaşma 'Ekmek Barışı' diye anıldı."], cue: "kuhlmann:sign" },
            { who: "nar", say: ["Leon Trotsky, the Soviet commissar for foreign affairs, played for time. He hoped revolution would break out in Germany and Austria before Russia had to sign.",
              "Sovyet Dışişleri Halk Komiseri Lev Troçki zaman kazanmaya çalışıyordu. Rusya imzalamak zorunda kalmadan Almanya'da ve Avusturya'da devrim çıkacağını umuyordu."] },
            { who: "nar", say: ["On 10 February he announced that Russia would neither sign the German terms nor go on fighting. It declared the war over and demobilised its army.",
              "10 Şubat'ta Rusya'nın Alman şartlarını ne imzalayacağını ne de savaşı sürdüreceğini açıkladı. Rusya savaşı bitmiş sayıyor ve ordusunu terhis ediyordu."], cue: "trotsky:point:1.5" },
            { who: "trotsky", q: "att", src: "The usual summary formula for Trotsky's declaration of 10 Feb 1918 (Britannica; History Today; T. Cliff), not a verified verbatim sentence",
              say: ["Neither war nor peace.", "Ne savaş ne barış."] },
            { who: "nar", say: ["That famous formula sums up his declaration; it is not a sentence he is known to have spoken. The German generals were not impressed.",
              "Bu ünlü formül onun bildirisinin özetidir; söylediği bilinen bir cümle değildir. Alman generalleri ise hiç etkilenmedi."], cue: "hoffmann:sitTalk" }
          ]
        },
        {
          set: "trench", mood: "snow", cam: { m: "panL", k: 1.06 }, fx: "snow",
          where: ["The Russian front · February 1918", "Rus cephesi · Şubat 1918"],
          o: { flares: 0, dugout: false },
          cast: [
            { id: "r1", k: "soldier", side: "ru", x: 700, move: [700, -200, 0.15, 0.75], pack: true },
            { id: "r2", k: "soldier", side: "ru", x: 900, move: [900, -150, 0.25, 0.85], rifle: false, bundle: true },
            { id: "r3", k: "soldier", side: "ru", x: 1150, rifle: false, face: -1 },
            { id: "r4", k: "soldier", side: "ru", x: 1300, face: -1, move: [1300, 300, 0.45, 1] }
          ],
          beats: [
            { who: "sovietgov", q: "doc", src: "Soviet statement received in London, 12 Feb 1918 (English wire text, Bisbee Daily Review, 13 Feb 1918)",
              say: ["The peace negotiations are at an end.", "Barış görüşmeleri sona ermiştir."] },
            { who: "sovietgov", q: "doc", src: "Soviet order to the troops, in the same dispatch (Bisbee Daily Review, 13 Feb 1918)",
              say: ["No military operations must again take place.", "Artık hiçbir askerî harekât yapılmayacaktır."] },
            { who: "nar", say: ["All along the front, Russian soldiers were already going home. Whole sectors of trenches stood almost empty in the snow.",
              "Cephe boyunca Rus askerleri zaten evlerinin yolunu tutmuştu. Siperlerin koca kesimleri karın ortasında neredeyse bomboş duruyordu."] }
          ]
        },
        {
          set: "station", mood: "snow", cam: { m: "panR", k: 1.06 },
          where: ["A railway station in the east · 18–22 February 1918", "Doğuda bir tren istasyonu · 18–22 Şubat 1918"],
          cast: [
            { id: "train", k: "train", x: 1260, y: 790, s: 0.9, depth: 0.85, cars: 3 },
            { id: "g1", k: "soldier", side: "de", yr: 1918, x: 150, move: [150, 760, 0.05, 0.5], act: "march" },
            { id: "g2", k: "soldier", side: "de", yr: 1918, x: 40, move: [40, 650, 0.08, 0.53], act: "march" },
            { id: "g3", k: "soldier", side: "de", yr: 1918, x: -70, move: [-70, 540, 0.11, 0.56], act: "march" },
            { id: "gof", k: "officer", side: "de", x: 1000, face: -1, act: "point", arg: 1.6 }
          ],
          beats: [
            { who: "nar", say: ["Germany's answer came eight days later. On 18 February its armies moved east again, in an operation called Faustschlag: 'Punch'.",
              "Almanya'nın cevabı sekiz gün sonra geldi. 18 Şubat'ta orduları yeniden doğuya yürüdü. Harekâtın adı 'Faustschlag', yani 'Yumruk Darbesi'ydi."] },
            { who: "germanghq", q: "doc", src: "German GHQ statement, 18 Feb 1918, English wire text (Bisbee Daily Review, 19 Feb 1918)",
              say: ["On the great Russian front hostilities began today at noon with an advance on Dvinsk. The Dvina has been crossed without fighting.",
                "Büyük Rus cephesinde çatışmalar bugün öğlen, Dvinsk'e doğru bir ilerleyişle başladı. Dvina Nehri çarpışmasız geçildi."] },
            { who: "nar", say: ["There was almost no resistance. General Max Hoffmann, German chief of staff in the east, described the advance in his diary on 22 February.",
              "Neredeyse hiç direnişle karşılaşılmadı. Doğudaki Alman kurmay başkanı General Max Hoffmann, 22 Şubat'ta bu ilerleyişi günlüğüne şöyle anlattı."] },
            { who: "hoffmann", q: "doc", src: "Max Hoffmann, diary, 22 Feb 1918, trans. Eric Sutton, War Diaries and Other Papers, vol. 1 (1929)",
              say: ["It is the most comical war I have ever known. We put a handful of infantrymen with machine guns and one gun onto a train and rush them off to the next station;",
                "Bu, gördüğüm en gülünç savaş. Bir avuç piyadeyi makineli tüfekleri ve tek bir topla trene bindirip hemen bir sonraki istasyona gönderiyoruz;"] },
            { who: "hoffmann", q: "doc", src: "Max Hoffmann, diary, 22 Feb 1918, trans. Eric Sutton (1929)",
              say: ["they take it, make prisoners of the Bolsheviks, pick up a few more troops, and so on. This proceeding has, at any rate, the charm of novelty.",
                "orayı alıyorlar, Bolşevikleri esir ediyorlar, biraz daha asker alıp yola devam ediyorlar. Bu usulün hiç değilse yenilik gibi bir çekiciliği var."] }
          ]
        },
        {
          set: "map", mood: "amber", cam: { m: "push", at: "pskov", k1: 1.12 },
          o: { view: [18, 40, 47.5, 60.5], title: ["Operation Faustschlag", "Faustschlag Harekâtı"], sub: ["18 February – 3 March 1918", "18 Şubat – 3 Mart 1918"],
            places: ["dvinsk", "riga", "pskov", "petrograd", "brest", "kiev", "moscow"],
            fronts: [{ key: "ef1917", side: "e", at: [0.02, 0.2], label: ["Front of 1917", "1917 cephesi"] }],
            arrows: [{ from: "dvinsk", to: "pskov", side: "c", at: [0.15, 0.45] }, { from: "riga", to: [59.3, 25.2], side: "c", at: [0.2, 0.5] },
              { from: [51.2, 25.4], to: "kiev", side: "c", at: [0.25, 0.55] }],
            rings: [{ at: "petrograd", t: 0.55, r: 40 }] },
          beats: [
            { who: "nar", say: ["In a single week the Central Powers advanced more than 240 kilometres, largely by rail. Even Petrograd, the capital, seemed within reach.",
              "İttifak Devletleri tek bir haftada, çoğunlukla demiryoluyla, 240 kilometreden fazla ilerledi. Başkent Petrograd bile ulaşılabilir görünüyordu."] },
            { who: "nar", say: ["Lenin argued that Russia had no army left to fight with. On 23 February the Bolshevik leaders voted to accept Germany's new and harsher terms.",
              "Lenin, Rusya'nın savaşacak bir ordusu kalmadığını savundu. 23 Şubat'ta Bolşevik liderler, Almanya'nın yeni ve çok daha ağır şartlarını kabul etmeyi oyladı."] }
          ]
        }
      ]
    },
    {
      title: ["Back to Erzincan and Trabzon", "Erzincan ve Trabzon'a Dönüş"],
      when: ["Eastern Anatolia, February 1918", "Doğu Anadolu, Şubat 1918"],
      shots: [
        {
          set: "map", mood: "amber", cam: { m: "push", at: "erzincan", k1: 1.1 },
          o: { view: [36.8, 45.6, 38.2, 42.4], title: ["The Caucasus front", "Kafkas Cephesi"], sub: ["Winter 1917–18", "1917–18 kışı"],
            places: ["trabzon", "erzincan", "erzurum", "sarikamis", "kars", "ardahan", "batum"],
            fronts: [{ key: "caucasus1916", side: "e", at: [0.03, 0.25], label: ["Russian line, 1916–17", "Rus hattı, 1916–17"] }],
            arrows: [{ from: [39.55, 38.55], to: "erzincan", side: "c", at: [0.62, 0.82] }, { from: [40.95, 38.95], to: [41.05, 39.4], side: "c", at: [0.7, 0.9] }] },
          beats: [
            { who: "nar", say: ["In 1916 the Russians had taken Erzurum, Trabzon and Erzincan. For almost two years the Ottoman Third Army faced them across snowbound mountains.",
              "Ruslar 1916'da Erzurum'u, Trabzon'u ve Erzincan'ı almıştı. Osmanlı 3. Ordusu neredeyse iki yıl boyunca karlı dağlarda onlarla karşı karşıya kaldı."] },
            { who: "nar", say: ["In December 1917 an armistice was signed at Erzincan. Then the Russian army on this front simply melted away, as its soldiers left for home.",
              "Aralık 1917'de Erzincan'da bir ateşkes imzalandı. Ardından bu cephedeki Rus ordusu, askerleri evlerine döndükçe adeta eriyip dağıldı."] },
            { who: "nar", say: ["Armenian units and local bands tried to hold the line. As the front fell apart, Muslim and Armenian villagers alike suffered killings, reprisals and flight.",
              "Ermeni birlikleri ve yerel çeteler cepheyi tutmaya çalıştı. Cephe dağılırken hem Müslüman hem Ermeni köylüler katliamlar, misillemeler ve göçle sarsıldı."] }
          ]
        },
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [720, 540], k1: 1.12 },
          where: ["Third Army headquarters · January–February 1918", "3. Ordu karargâhı · Ocak–Şubat 1918"],
          o: { kind: "tent", outside: "none" },
          cast: [
            { id: "vehib", k: "pasha", x: 600, act: "point", arg: 1.3 },
            { id: "kazim", k: "officer", side: "tr", x: 930, face: -1 },
            { id: "aide", k: "officer", side: "tr", hat: "kabalak", x: 1080, face: -1, act: "attention" }
          ],
          beats: [
            { who: "nar", say: ["The Third Army, under Vehib Pasha, prepared to retake the lost provinces. On 28 January Kâzım Bey, later known as Karabekir, took over the I Caucasian Corps.",
              "Vehib Paşa komutasındaki 3. Ordu, kaybedilen vilayetleri geri almaya hazırlandı. 28 Ocak'ta, sonradan Karabekir soyadını alacak olan Kâzım Bey, 1. Kafkas Kolordusu'nun başına geçti."] },
            { who: "nar", say: ["The Ottoman command ordered the advance in the middle of February, in the depth of winter, with ragged and hungry troops.",
              "Osmanlı komutanlığı, kışın tam ortasında, üstü başı perişan ve aç askerlerle şubat ortasında ilerleme emrini verdi."], cue: "vehib:point:1.75" },
            { who: "nar", say: ["The Ottoman army had suffered terribly. Over the whole war, more of its soldiers died of disease, cold and hunger than in battle.",
              "Osmanlı ordusu korkunç kayıplar vermişti. Savaş boyunca askerlerinin daha büyük kısmı çarpışmalarda değil; hastalık, soğuk ve açlık yüzünden öldü."] }
          ]
        },
        {
          set: "mountain", mood: "snow", cam: { m: "panR", k: 1.08 }, fx: "snow",
          where: ["The road to Erzincan · February 1918", "Erzincan yolu · Şubat 1918"],
          o: { snow: true, column: true, n: 22 },
          cast: [
            { id: "t1", k: "soldier", side: "tr", x: 200, move: [200, 900, 0.05, 0.95], act: "march" },
            { id: "t2", k: "soldier", side: "tr", x: 70, move: [70, 770, 0.07, 0.97], act: "march" },
            { id: "t3", k: "officer", side: "tr", x: 340, move: [340, 1040, 0.03, 0.93], act: "walk" }
          ],
          beats: [
            { who: "nar", say: ["Erzincan was retaken on 13 February. On the Black Sea coast, Vakfıkebir followed on the 14th and Akçaabat on the 18th.",
              "Erzincan 13 Şubat'ta geri alındı. Karadeniz kıyısında 14 Şubat'ta Vakfıkebir, 18 Şubat'ta Akçaabat bunu izledi."] },
            { who: "nar", say: ["The soldiers marched through a devastated land. Villages had been burned and emptied, and the survivors of every community were hungry.",
              "Askerler harabeye dönmüş bir ülkeden geçiyordu. Köyler yakılmış, boşaltılmıştı; her topluluktan hayatta kalanlar açtı."] }
          ]
        },
        {
          set: "street", mood: "dawn", cam: { m: "push", k1: 1.1 },
          where: ["Trabzon · 24 February 1918", "Trabzon · 24 Şubat 1918"],
          o: { vista: "minaret", lit: 0.2 },
          cast: [
            { id: "m1", k: "soldier", side: "tr", x: 420, move: [420, 900, 0.1, 0.6], act: "march" },
            { id: "m2", k: "soldier", side: "tr", x: 300, move: [300, 780, 0.12, 0.62], act: "march" },
            { id: "m3", k: "officer", side: "tr", x: 540, move: [540, 1020, 0.08, 0.58] },
            { id: "c1", k: "civ", hat: "fez", x: 1250, face: -1, act: "wave" }, { id: "c2", k: "woman", hat: "bun", x: 1360, face: -1 },
            { id: "c3", k: "civ", hat: "bowler", x: 1440, face: -1 }
          ],
          beats: [
            { who: "nar", say: ["On 24 February the Third Army entered Trabzon, which had been under Russian occupation for nearly two years.",
              "24 Şubat'ta 3. Ordu, yaklaşık iki yıldır Rus işgali altında bulunan Trabzon'a girdi."] },
            { who: "nar", say: ["Turkish sources celebrate the day as the city's liberation, its kurtuluş. The Western press of 1918 wrote instead that 'Turks occupy Trebizond'.",
              "Türk kaynakları bu günü şehrin kurtuluşu olarak kutlar. 1918'in Batı basını ise 'Türkler Trabzon'u işgal etti' diye yazmıştı."] },
            { who: "nar", say: ["Trabzon was home to Turks, Greeks and Armenians. What one community celebrated as liberation, others would remember very differently.",
              "Trabzon; Türklerin, Rumların ve Ermenilerin yurduydu. Bir topluluğun kurtuluş diye kutladığını, ötekiler çok farklı hatırlayacaktı."] },
            { who: "nar", say: ["Next came Erzurum, the great fortress lost in 1916. Beyond it lay Kars, Ardahan and Batum, the provinces lost to Russia in 1878.",
              "Sırada 1916'da kaybedilen büyük kale Erzurum vardı. Onun ötesinde, 1878'de Rusya'ya bırakılan Kars, Ardahan ve Batum uzanıyordu."] }
          ]
        }
      ]
    },
    {
      title: ["Jericho", "Eriha"],
      when: ["Palestine, 19–21 February 1918", "Filistin, 19–21 Şubat 1918"],
      shots: [
        {
          set: "map", mood: "amber", cam: { m: "push", at: "jericho", k1: 1.14 },
          o: { view: [34.35, 36.35, 31.3, 32.45], title: ["Palestine, February 1918", "Filistin, Şubat 1918"], sub: ["After the fall of Jerusalem", "Kudüs düştükten sonra"],
            places: ["jerusalem", "jericho", "jaffa", "nablus", "amman"],
            fronts: [{ key: "judea1917", side: "c", at: [0.03, 0.25], label: ["Ottoman line", "Osmanlı hattı"] }],
            arrows: [{ from: "jerusalem", to: "jericho", side: "e", at: [0.55, 0.8] }], pins: [{ at: "jericho", side: "e", t: 0.82 }] },
          beats: [
            { who: "nar", say: ["In Palestine, Jerusalem had surrendered to the British in December 1917. The Ottoman armies held a new line north of the city and east towards the Jordan.",
              "Filistin'de Kudüs, Aralık 1917'de İngilizlere teslim olmuştu. Osmanlı orduları şehrin kuzeyinde, doğuda Ürdün (Şeria) Nehri'ne uzanan yeni bir hat tuttu."] },
            { who: "nar", say: ["General Allenby wanted to push his right flank down into the Jordan valley, to shield Jerusalem and to prepare raids across the river.",
              "General Allenby, Kudüs'ü korumak ve nehrin ötesine akınlar hazırlamak için sağ kanadını Ürdün vadisine kadar indirmek istiyordu."] },
            { who: "nar", say: ["From the hills of Judea to Jericho the road drops more than a thousand metres. Jericho lies about 250 metres below sea level, in one of the lowest valleys on earth.",
              "Yahudiye tepelerinden Eriha'ya inen yol bin metreden fazla alçalır. Eriha, deniz seviyesinin yaklaşık 250 metre altında, dünyanın en alçak vadilerinden birindedir."] }
          ]
        },
        {
          set: "mountain", mood: "desert", cam: { m: "panL", k: 1.08, hand: 0.4 },
          where: ["The Judean hills · 19–20 February 1918", "Yahudiye tepeleri · 19–20 Şubat 1918"],
          o: { column: true, n: 16 },
          cast: [
            { id: "u1", k: "soldier", side: "uk", yr: 1918, x: 1350, face: -1, move: [1350, 700, 0.1, 0.8], act: "walk" },
            { id: "u2", k: "soldier", side: "uk", yr: 1918, x: 1480, face: -1, move: [1480, 830, 0.13, 0.83], act: "walk" },
            { id: "u3", k: "soldier", side: "au", x: 1600, face: -1, move: [1600, 960, 0.16, 0.86], act: "walk" },
            { id: "o1", k: "soldier", side: "tr", x: 260, act: "aim", face: 1 }
          ],
          beats: [
            { who: "nar", say: ["The attack began on 19 February. British and Anzac troops fought their way down the barren slopes against Ottoman rearguards.",
              "Taarruz 19 Şubat'ta başladı. İngiliz ve Anzak birlikleri çıplak yamaçlardan aşağı, Osmanlı artçılarıyla çarpışarak indi."],
              cue: "+2 boom:900:640:0.8:0.6 +5 boom:1150:660:0.7:0.6 +7 o1:aim" },
            { who: "nar", say: ["The Ottoman troops fought delaying actions, then pulled back across the Jordan to its eastern bank.",
              "Osmanlı birlikleri geciktirme muharebeleri verdi, ardından Ürdün Nehri'nin doğu yakasına çekildi."], cue: "+3 o1:run:-200" }
          ]
        },
        {
          set: "desert", mood: "dawn", cam: { m: "push", k1: 1.1 },
          where: ["Jericho · 21 February 1918", "Eriha · 21 Şubat 1918"],
          o: { palms: true, town: "village" },
          cast: [
            { id: "h1", k: "horse", x: -150, s: 1.1, move: [-150, 700, 0.05, 0.45] },
            { id: "h2", k: "horse", x: -380, s: 1.05, move: [-380, 480, 0.08, 0.48] },
            { id: "h3", k: "horse", x: -600, s: 1, depth: 0.9, move: [-600, 260, 0.1, 0.5] },
            { id: "a1", k: "arab", x: 1250, face: -1, rifle: false }, { id: "a2", k: "child", x: 1330, face: -1 }
          ],
          beats: [
            { who: "nar", say: ["On Thursday, 21 February, Australian horsemen of the Light Horse rode into Jericho. The town was small and poor, but its name was known the world over.",
              "21 Şubat Perşembe günü Avustralyalı hafif süvariler Eriha'ya girdi. Kasaba küçük ve yoksuldu, ama adı bütün dünyada bilinirdi."] },
            { who: "nar", say: ["For soldiers raised on the Bible, this was the city whose walls had fallen to Joshua's trumpets. Now it was a dusty village of palms and ruins.",
              "Kutsal Kitap'la büyümüş askerler için burası, surları Yeşu'nun borularıyla yıkılan şehirdi. Şimdiyse hurmalıklar ve yıkıntılar arasında tozlu bir köydü."] },
            { who: "nar", say: ["The valley's winter was mild, but its summer was brutal: heat, dust and malaria. The British would hold it through 1918, at a heavy cost in sickness.",
              "Vadinin kışı ılıktı ama yazı acımasızdı: sıcak, toz ve sıtma. İngilizler vadiyi 1918 boyunca elde tutacak, bunun bedelini hastalıkla ağır biçimde ödeyecekti."] }
          ]
        },
        {
          set: "map", mood: "amber", cam: { m: "pull", k0: 1.12 },
          o: { view: [32, 42.5, 23.5, 34], title: ["The Hejaz Railway", "Hicaz Demiryolu"], sub: ["Lifeline to Medina", "Medine'nin can damarı"],
            places: ["jericho", "amman", "maan", "aqaba", "medina", "damascus"],
            routes: [{ pts: ["damascus", "amman", "maan", "medina"], side: "c", ship: false, at: [0.05, 0.3], label: ["Hejaz Railway", "Hicaz Demiryolu"] }],
            rings: [{ at: "medina", t: 0.3, r: 36 }], pins: [{ at: "amman", side: "c", t: 0.66 }] },
          beats: [
            { who: "nar", say: ["East of the Jordan ran the Hejaz railway, the Ottoman lifeline to Medina. Far to the south, Fahreddin Pasha still held the holy city under siege.",
              "Ürdün'ün doğusundan Hicaz Demiryolu geçiyordu; Osmanlı'nın Medine'ye uzanan can damarıydı. Çok güneyde Fahreddin Paşa, kuşatma altındaki kutsal şehri hâlâ savunuyordu."] },
            { who: "nar", say: ["Arab forces under Emir Faisal, with British advisers such as T. E. Lawrence, raided the line again and again. From Jericho, Allenby planned to strike at Amman.",
              "Emir Faysal komutasındaki Arap kuvvetleri, T. E. Lawrence gibi İngiliz danışmanlarla birlikte hattı defalarca bastı. Allenby ise Eriha'dan Amman'a saldırmayı planlıyordu."] },
            { who: "nar", say: ["Both raids across the Jordan, in March and in April, would fail. Ottoman and German troops held Amman and the high plateau.",
              "Mart ve nisan aylarında Ürdün'ün ötesine yapılan iki akın da başarısız olacaktı. Osmanlı ve Alman birlikleri Amman'ı ve yüksek yaylayı elde tuttu."] },
            { who: "nar", say: ["Most Arab soldiers in the Ottoman army stayed loyal to the end. The revolt was fought by a minority, yet it tied down troops the empire badly needed.",
              "Osmanlı ordusundaki Arap askerlerin çoğu sonuna kadar sadık kaldı. İsyanı bir azınlık yürütüyordu; yine de imparatorluğun çok ihtiyaç duyduğu birlikleri bağladı."] }
          ]
        }
      ]
    }
  ]
});

/* ======================= MARCH 1918 ======================= */
GW.film("1918-03", {
  title: ["Brest-Litovsk and Michael", "Brest-Litovsk ve Michael Taarruzu"],
  date: ["March 1918", "Mart 1918"],
  mood: "dawn",
  poster: [1, 1, 0.5],
  topics: [
    {
      title: ["The Treaty of Brest-Litovsk", "Brest-Litovsk Antlaşması"],
      when: ["3 March 1918", "3 Mart 1918"],
      shots: [
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [640, 560], k1: 1.14 },
          where: ["Brest-Litovsk · 3 March 1918", "Brest-Litovsk · 3 Mart 1918"],
          o: { kind: "club", windows: 3, props: [{ k: "table", x: 640, w: 520, cloth: true, papers: 3, front: true }] },
          cast: [
            { id: "sov", k: "civ", hat: "bare", mus: "brush", x: 560, act: "sit" },
            { id: "de1", k: "officer", side: "de", hat: "bare", x: 1010, face: -1 },
            { id: "at1", k: "officer", side: "at", x: 1120, face: -1 },
            { id: "tr1", k: "minister", side: "tr", mus: "brush", x: 1230, face: -1 },
            { id: "bg1", k: "officer", side: "bg", x: 1340, face: -1 }
          ],
          beats: [
            { who: "nar", say: ["On 3 March 1918, in the fortress town of Brest-Litovsk, Soviet Russia signed a peace treaty with Germany, Austria-Hungary, Bulgaria and the Ottoman Empire.",
              "3 Mart 1918'de kale kenti Brest-Litovsk'ta Sovyet Rusya; Almanya, Avusturya-Macaristan, Bulgaristan ve Osmanlı Devleti ile bir barış antlaşması imzaladı."], cue: "+3 sov:sign" },
            { who: "nar", say: ["The terms were far harsher than those Trotsky had refused in February. The Soviet side signed because it no longer had an army to fight with.",
              "Şartlar, Troçki'nin şubatta reddettiklerinden çok daha ağırdı. Sovyet tarafı imzaladı, çünkü artık savaşacak bir ordusu kalmamıştı."], cue: "sov:sit" }
          ]
        },
        {
          set: "map", mood: "amber", cam: { m: "pull", k0: 1.12 },
          o: { view: [14, 42, 44, 61.5], title: ["What Russia gave up", "Rusya'nın bıraktıkları"], sub: ["Treaty of Brest-Litovsk", "Brest-Litovsk Antlaşması"],
            places: ["petrograd", "moscow", "kiev", "warsaw", "riga", "brest"],
            areas: [{ pts: [[59.5, 23.2], [59.4, 28.1], [57.8, 27.6], [56.2, 28.2], [55.6, 26.6], [54.0, 25.5], [53.9, 23.5], [55.3, 21.3], [56.5, 21.0], [57.6, 21.6], [58.5, 23.5]], side: "c", at: [0.08, 0.3] },
              { pts: [[54.3, 18.6], [54.3, 22.8], [53.0, 23.9], [51.6, 23.6], [50.4, 24.1], [49.8, 22.7], [50.3, 19.5], [51.2, 18.4], [52.8, 17.5]], side: "c", at: [0.12, 0.34] },
              { pts: [[52.1, 23.7], [52.2, 33.5], [51.4, 35.4], [50.1, 38.0], [48.3, 39.8], [47.1, 38.0], [46.3, 33.0], [46.1, 30.2], [48.3, 26.9], [48.6, 24.1], [49.8, 23.4], [50.9, 23.9]], side: "n", at: [0.18, 0.4] }],
            notes: [{ at: [57.2, 23.2], t: 0.3, text: ["Baltic provinces", "Baltık vilayetleri"] }, { at: [52.2, 19.2], t: 0.34, text: ["Poland", "Polonya"] },
              { at: [49.2, 30.2], t: 0.4, text: ["Ukraine", "Ukrayna"] }] },
          beats: [
            { who: "nar", say: ["Russia gave up Poland, the Baltic provinces and Finland, and recognised an independent Ukraine. With them went much of its farmland, coal and industry.",
              "Rusya; Polonya'dan, Baltık vilayetlerinden ve Finlandiya'dan vazgeçti, bağımsız Ukrayna'yı tanıdı. Bu topraklarla birlikte tarım arazisinin, kömürünün ve sanayisinin büyük bölümü de gitti."] },
            { who: "nar", say: ["For the Central Powers the treaty looked like victory in the east. In Germany, many now expected a victorious peace in the west as well.",
              "İttifak Devletleri için antlaşma doğuda kazanılmış bir zafer gibi görünüyordu. Almanya'da pek çok kişi artık batıda da zaferle gelecek bir barış bekliyordu."] },
            { who: "nar", say: ["The treaty would last barely eight months. After Germany's defeat in November, it was annulled.",
              "Antlaşma sekiz ay bile sürmeyecekti. Almanya'nın kasımdaki yenilgisinden sonra geçersiz sayıldı."] }
          ]
        },
        {
          set: "map", mood: "amber", cam: { m: "push", at: "kars", k1: 1.12 },
          o: { view: [38.4, 46.6, 38.7, 42.7], title: ["The Three Sanjaks", "Elviye-i Selâse"], sub: ["Brest-Litovsk, Article IV", "Brest-Litovsk, 4. Madde"],
            places: ["kars", "ardahan", "batum", "erzurum", "tiflis", "erivan", "sarikamis"],
            rings: [{ at: "kars", t: 0.1, r: 30 }, { at: "ardahan", t: 0.13, r: 30 }, { at: "batum", t: 0.16, r: 30 }],
            notes: [{ at: [39.3, 40.2], t: 0.62, text: ["No plebiscite in the text", "Metinde halkoylaması yok"] },
              { at: "batum", t: 0.75, dx: -300, dy: -52, text: ["Ottoman vote: 14 July", "Osmanlı oylaması: 14 Temmuz"] }] },
          beats: [
            { who: "nar", say: ["One article mattered above all to the Ottomans. Article IV dealt with Kars, Ardahan and Batum, the 'Three Sanjaks' lost to Russia in 1878.",
              "Osmanlılar için bir madde her şeyden önemliydi. 4. Madde, 1878'de Rusya'ya bırakılan Kars, Ardahan ve Batum'u, yani Elviye-i Selâse'yi ilgilendiriyordu."] },
            { who: "treaty", q: "doc", src: "Treaty of Brest-Litovsk, 3 Mar 1918, Art. IV (English text in the BYU WWI Document Archive and firstworldwar.com)",
              say: ["The districts of Erdehan, Kars, and Batum will likewise and without delay be cleared of the Russian troops.",
                "Ardahan, Kars ve Batum bölgeleri de aynı şekilde ve gecikmeksizin Rus askerlerinden boşaltılacaktır."] },
            { who: "treaty", q: "doc", src: "Treaty of Brest-Litovsk, Art. IV",
              say: ["Russia will not interfere in the reorganization of the national and international relations of these districts, but leave it to the population of these districts,",
                "Rusya, bu bölgelerin ulusal ve uluslararası ilişkilerinin yeniden düzenlenmesine karışmayacak, bu işi bu bölgelerin halkına bırakacaktır;"] },
            { who: "treaty", q: "doc", src: "Treaty of Brest-Litovsk, Art. IV",
              say: ["to carry out this reorganization in agreement with the neighboring States, especially with Turkey.",
                "halk bu yeniden düzenlemeyi komşu devletlerle, özellikle de Türkiye ile anlaşarak gerçekleştirecektir."] },
            { who: "nar", say: ["Note what the article does not say: it contains no plebiscite. It left the future of the districts to their people, 'in agreement with' their neighbours, above all Turkey.",
              "Maddenin ne söylemediğine dikkat edin: içinde halkoylaması yoktur. Bölgelerin geleceğini, komşularla, özellikle Türkiye ile 'anlaşarak' karar verecek halka bırakıyordu."] },
            { who: "nar", say: ["The Ottoman government later organised a popular vote itself, held in Batum on 14 July. Georgians, Armenians and Russians called it illegitimate.",
              "Osmanlı hükümeti daha sonra kendisi bir halkoylaması düzenledi; oylama 14 Temmuz'da Batum'da yapıldı. Gürcüler, Ermeniler ve Ruslar bu oylamayı meşru saymadı."] },
            { who: "nar", say: ["Meanwhile the new government of Transcaucasia refused to recognise the treaty at all. The Three Sanjaks would be taken by force.",
              "Bu arada Güney Kafkasya'nın yeni hükümeti antlaşmayı hiç tanımadı. Üç Sancak silah zoruyla alınacaktı."] }
          ]
        }
      ]
    },
    {
      title: ["Operation Michael", "Michael Taarruzu"],
      when: ["21 March – 5 April 1918", "21 Mart – 5 Nisan 1918"],
      shots: [
        {
          set: "field", mood: "night", cam: { m: "push", k1: 1.12, hand: 0.5 }, fx: "fog",
          where: ["Near St-Quentin · 04:40, 21 March 1918", "Saint-Quentin yakınları · 21 Mart 1918, saat 04.40"],
          o: { bursts: 0, wire: true, stumps: true },
          cast: [
            { id: "gun1", k: "gun", x: 330, s: 1.1, elev: 0.4 }, { id: "gun2", k: "gun", x: 820, s: 0.95, depth: 0.9, elev: 0.45 },
            { id: "gun3", k: "gun", x: 1290, s: 1.1, elev: 0.38 },
            { id: "c1", k: "soldier", side: "de", yr: 1918, x: 200, act: "crouch", rifle: false }, { id: "c2", k: "soldier", side: "de", yr: 1918, x: 1170, act: "crouch", rifle: false }
          ],
          beats: [
            { who: "nar", say: ["With Russia out of the war, Germany moved dozens of divisions to the west. Ludendorff meant to win before the Americans arrived in strength.",
              "Rusya savaştan çekilince Almanya onlarca tümeni batıya kaydırdı. Ludendorff, Amerikalılar büyük sayılarla gelmeden savaşı kazanmak istiyordu."] },
            { who: "nar", say: ["At 04:40 on 21 March 1918, about 6,600 German guns and some 3,500 trench mortars opened fire on the British Fifth and Third Armies around St-Quentin.",
              "21 Mart 1918 sabahı saat 04.40'ta yaklaşık 6.600 Alman topu ve 3.500 kadar siper havanı, Saint-Quentin çevresindeki İngiliz 5. ve 3. Ordularına ateş açtı."],
              cue: "+2 gun1:fire flash:0.35 +2.4 gun3:fire +2.8 gun2:fire +3 shake:4" },
            { who: "nar", say: ["Gas shells were mixed with high explosive. They were aimed at batteries, headquarters and telephone lines, to blind and paralyse the defence.",
              "Yüksek patlayıcı mermilerin arasına gaz mermileri karıştırılmıştı. Hedef bataryalar, karargâhlar ve telefon hatlarıydı: savunmayı kör etmek ve felç etmek."] }
          ]
        },
        {
          set: "nml", mood: "dawn", cam: { m: "panR", hand: 1 }, fx: "fog",
          where: ["The British front · morning, 21 March", "İngiliz cephesi · 21 Mart sabahı"],
          o: { bursts: 3, every: 2200 },
          cast: [
            { id: "st1", k: "soldier", side: "de", yr: 1918, act: "charge", move: [120, 1050, 0.08, 0.7] },
            { id: "st2", k: "soldier", side: "de", yr: 1918, act: "charge", move: [-60, 880, 0.12, 0.74] },
            { id: "st3", k: "soldier", side: "de", yr: 1918, act: "charge", move: [-240, 700, 0.16, 0.78] },
            { id: "bt1", k: "soldier", side: "uk", yr: 1918, x: 1340, face: -1, act: "raise", rifle: false }
          ],
          beats: [
            { who: "nar", say: ["Then the infantry went forward through thick morning fog. Small groups of stormtroopers slipped past strongpoints and pushed deep into the British positions.",
              "Ardından piyade, sabahın yoğun sisi içinde ileri atıldı. Küçük hücum grupları direnek noktalarının yanından sızarak İngiliz mevzilerinin derinliklerine daldı."] },
            { who: "nar", say: ["By the usual count, the British lost about 38,000 men on the first day, some 21,000 of them taken prisoner. The Fifth Army was falling apart.",
              "Genel kabul gören hesaba göre İngilizler ilk gün 38.000 kadar asker kaybetti; bunların yaklaşık 21.000'i esir düştü. 5. Ordu dağılıyordu."] },
            { who: "nar", say: ["Within days the Germans had advanced further than any army on the Western Front since 1914, across the old Somme battlefields towards Amiens.",
              "Birkaç gün içinde Almanlar, 1914'ten beri Batı Cephesi'nde hiçbir ordunun ilerleyemediği kadar ilerledi; eski Somme savaş alanlarını aşıp Amiens'e yöneldi."] }
          ]
        },
        {
          set: "map", mood: "amber", cam: { m: "push", at: "amiens", k1: 1.12 },
          o: { view: "somme", title: ["Operation Michael", "Michael Taarruzu"], sub: ["21 March – 5 April 1918", "21 Mart – 5 Nisan 1918"],
            places: ["amiens", "stquentin", "arras", "peronne", "albert", "villersbret"],
            fronts: [{ pts: [[50.32, 2.95], [50.12, 3.1], [49.95, 3.2], [49.82, 3.3], [49.64, 3.42], [49.5, 3.55]], side: "e", at: [0.02, 0.18], label: ["21 March", "21 Mart"] },
              { key: "wf1918", side: "e", at: [0.5, 0.8], label: ["5 April", "5 Nisan"], lp: 0.3 }],
            arrows: [{ from: "stquentin", to: [49.84, 2.62], side: "c", at: [0.15, 0.48], w: 30 }, { from: [50.15, 3.05], to: [50.02, 2.72], side: "c", at: [0.2, 0.5] }],
            rings: [{ at: "amiens", t: 0.55, r: 36 }] },
          beats: [
            { who: "nar", say: ["But the attackers outran their guns and supplies. Exhausted, hungry men stopped to loot British stores of food and drink.",
              "Ama taarruz birlikleri toplarından ve ikmallerinden koptu. Bitkin ve aç askerler, İngiliz depolarındaki yiyecek ve içkileri yağmalamak için duraksadı."] },
            { who: "nar", say: ["In front of Amiens the advance ran out of strength, and on 5 April the offensive was stopped. The Germans had won ground, but not the breakthrough they needed.",
              "Amiens önlerinde ilerleyişin gücü tükendi; 5 Nisan'da taarruz durduruldu. Almanlar toprak kazanmıştı, ama ihtiyaç duydukları yarmayı elde edememişlerdi."] }
          ]
        },
        {
          set: "skyline", mood: "dawn", cam: { m: "push", k1: 1.1 },
          where: ["Paris · 07:18, 23 March 1918", "Paris · 23 Mart 1918, saat 07.18"],
          o: { city: "paris", occ: "br" },
          beats: [
            { who: "nar", say: ["On 23 March, at 07:18, a shell burst on the Quai de la Seine in Paris. No aircraft was overhead. It had been fired from a gun about 120 kilometres away.",
              "23 Mart sabahı saat 07.18'de Paris'te Quai de la Seine'de bir mermi patladı. Gökyüzünde uçak yoktu. Mermi yaklaşık 120 kilometre uzaktaki bir toptan atılmıştı."],
              cue: "+5.5 boom:980:650:0.9:0.3 flash:0.25" },
            { who: "nar", say: ["About twenty shells fell that day, killing 15 people and wounding 36. At first, experts refused to believe that any gun could reach so far.",
              "O gün yirmi kadar mermi düştü; 15 kişi öldü, 36 kişi yaralandı. Uzmanlar önce hiçbir topun bu kadar uzağa ulaşabileceğine inanmadı."],
              cue: "+3 boom:520:660:0.8:0.3 +8 boom:1240:655:0.8:0.3" },
            { who: "nar", say: ["These were the Paris Guns, firing from near Crépy. They are often called 'Big Bertha', but that was another weapon: the heavy Krupp howitzer of 1914.",
              "Bunlar, Crépy yakınlarından ateş eden Paris Topları'ydı. Çoğu zaman 'Büyük Bertha' diye anılırlar; oysa o başka bir silahtı: 1914'ün ağır Krupp obüsü."] }
          ]
        },
        {
          set: "street", mood: "day", cam: { m: "push", k1: 1.12 },
          where: ["Paris · the church of Saint-Gervais · Good Friday, 29 March", "Paris · Saint-Gervais Kilisesi · 29 Mart, Kutsal Cuma"],
          o: { vista: "spire", lit: 0.05 },
          cast: [
            { id: "p1", k: "woman", x: 520, face: 1 }, { id: "p2", k: "civ", hat: "bowler", x: 1080, face: -1 },
            { id: "p3", k: "woman", hat: "bun", x: 1200, face: -1 }, { id: "p4", k: "child", x: 610, face: 1 }
          ],
          beats: [
            { who: "nar", say: ["On Good Friday, 29 March, a shell struck the church of Saint-Gervais during the service, bringing down part of the roof on the worshippers.",
              "29 Mart Kutsal Cuma günü bir mermi ayin sırasında Saint-Gervais Kilisesi'ne isabet etti; çatının bir bölümü cemaatin üzerine çöktü."],
              cue: "+4 boom:800:470:1.1:0.4 flash:0.35 shake:7 +4.6 p2:turn p3:turn +5 p1:run:-200 p4:run:-200" },
            { who: "communique", q: "doc", src: "French official communiqué, evening of 29 Mar 1918, as cabled (Bisbee Daily Review, 30 Mar 1918); abridged; the figures were later revised",
              say: ["Seventy-five persons were killed and 90 wounded, most of them women and children, when a shell fired by a German long range gun fell on a church…",
                "Bir Alman uzun menzilli topunun attığı mermi bir kiliseye düştüğünde yetmiş beş kişi öldü, 90 kişi yaralandı; çoğu kadın ve çocuktu…"] },
            { who: "nar", say: ["Later counts put the dead at 88. The Paris Guns killed civilians, but they did not break the city's nerve.",
              "Sonraki sayımlar ölü sayısını 88 olarak verdi. Paris Topları sivilleri öldürdü, ama şehrin direncini kıramadı."] }
          ]
        }
      ]
    },
    {
      title: ["Unity of Command, and Erzurum", "Tek Komuta ve Erzurum"],
      when: ["12–30 March 1918", "12–30 Mart 1918"],
      shots: [
        {
          set: "map", mood: "amber", cam: { m: "push", at: "amiens", k1: 1.12 },
          o: { view: "somme", title: ["Doullens, 26 March 1918", "Doullens, 26 Mart 1918"], places: ["amiens", "arras", "albert"],
            fronts: [{ key: "wf1918", side: "e", at: [0.02, 0.2] }],
            pins: [{ at: [50.157, 2.34], side: "e", t: 0.25, label: ["Doullens", "Doullens"] }], rings: [{ at: "amiens", t: 0.5, r: 36 }],
            notes: [{ at: [50.45, 1.55], t: 0.62, text: ["British armies", "İngiliz orduları"] }, { at: [49.45, 1.7], t: 0.66, text: ["French armies", "Fransız orduları"] }] },
          beats: [
            { who: "nar", say: ["The German blow threatened to split the Allies apart. The British worried most about the Channel ports; the French about Paris.",
              "Alman darbesi müttefikleri birbirinden koparmakla tehdit ediyordu. İngilizlerin en büyük kaygısı Manş limanları, Fransızlarınki ise Paris'ti."] },
            { who: "nar", say: ["Doullens lay about 30 kilometres north of Amiens, the railway hub where the British and French armies joined. If Amiens fell, they could be torn apart.",
              "Doullens, İngiliz ve Fransız ordularının birleştiği demiryolu kavşağı Amiens'in yaklaşık 30 kilometre kuzeyindeydi. Amiens düşerse iki ordu birbirinden kopabilirdi."] }
          ]
        },
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [760, 540], k1: 1.12 },
          where: ["Doullens · the town hall · 26 March 1918", "Doullens · belediye binası · 26 Mart 1918"],
          o: { kind: "palace", plain: true, carpet: false, windows: 2, chandeliers: [[800, 160, 0.7]], props: [{ k: "table", x: 560, w: 460, cloth: true, papers: 4, front: true }] },
          cast: [
            { id: "poincare", k: "minister", x: 420, act: "sit", mus: "goatee" },
            { id: "clemenceau", k: "minister", x: 620, act: "sit", mus: "walrus" },
            { id: "foch", k: "officer", side: "fr", x: 900, face: -1, mus: "walrus" },
            { id: "petain", k: "officer", side: "fr", x: 1050, face: -1, mus: "walrus" },
            { id: "haig", k: "officer", side: "uk", x: 1200, face: -1, mus: "walrus" }
          ],
          beats: [
            { who: "nar", say: ["On 26 March British and French leaders met in the town hall of Doullens: President Poincaré, Prime Minister Clemenceau, Haig, Pétain and General Foch.",
              "26 Mart'ta İngiliz ve Fransız liderler Doullens belediye binasında toplandı: Cumhurbaşkanı Poincaré, Başbakan Clemenceau, Haig, Pétain ve General Foch."] },
            { who: "nar", say: ["They agreed that Foch would co-ordinate the action of the Allied armies on the Western Front. It was not yet supreme command: only co-ordination.",
              "Foch'un Batı Cephesi'ndeki müttefik orduların hareketlerini koordine etmesinde anlaştılar. Bu henüz başkomutanlık değildi; yalnızca koordinasyondu."], cue: "foch:point:1.5" },
            { who: "nar", say: ["More powers followed: 'strategic direction' at Beauvais on 3 April, then on 14 April the title of general-in-chief of the Allied armies in France.",
              "Ardından yeni yetkiler geldi: 3 Nisan'da Beauvais'de 'stratejik yönetim', 14 Nisan'da da 'Fransa'daki müttefik orduların başkomutanı' unvanı."] },
            { who: "nar", say: ["Two days after Doullens, the American commander, General Pershing, placed the forces he had in France at Foch's disposal for the battle.",
              "Doullens'dan iki gün sonra Amerikan komutanı General Pershing, Fransa'daki kuvvetlerini muharebe için Foch'un emrine verdi."] }
          ]
        },
        {
          set: "skyline", mood: "dawn", cam: { m: "panR", k: 1.06 },
          where: ["Erzurum · dawn, 12 March 1918", "Erzurum · 12 Mart 1918, şafak"],
          o: { city: "erzurum", occ: "none" },
          cast: [
            { id: "e1", k: "soldier", side: "tr", x: 300, move: [300, 1000, 0.05, 0.9], act: "march" },
            { id: "e2", k: "soldier", side: "tr", x: 160, move: [160, 860, 0.07, 0.92], act: "march" },
            { id: "e3", k: "officer", side: "tr", x: 460, move: [460, 1160, 0.03, 0.88] }
          ],
          beats: [
            { who: "nar", say: ["Two weeks before Doullens, far to the east, Ottoman troops had marched into Erzurum at dawn on 12 March. The fortress city had been in Russian hands since February 1916.",
              "Doullens'dan iki hafta önce, çok doğuda, Osmanlı birlikleri 12 Mart şafağında Erzurum'a girmişti. Kale şehir Şubat 1916'dan beri Rusların elindeydi."] },
            { who: "nar", say: ["The city was retaken by the forces of Kâzım Karabekir. In Turkey, 12 March is still marked as the day of Erzurum's liberation.",
              "Şehri Kâzım Karabekir'in kuvvetleri geri aldı. Türkiye'de 12 Mart bugün de Erzurum'un kurtuluş günü olarak kutlanır."] },
            { who: "nar", say: ["The departing forces left a ruined city behind them. In the region around it, Muslim and Armenian civilians had both suffered terribly.",
              "Çekilen kuvvetler arkalarında harap bir şehir bıraktı. Çevresindeki bölgede Müslüman ve Ermeni siviller korkunç acılar yaşamıştı."] }
          ]
        },
        {
          set: "map", mood: "amber", cam: { m: "push", at: "baku", k1: 1.1 },
          o: { view: [38.3, 50.6, 38.2, 42.9], title: ["Transcaucasia, March 1918", "Güney Kafkasya, Mart 1918"],
            places: ["trabzon", "erzurum", "kars", "batum", "tiflis", "erivan", "baku"],
            pins: [{ at: "trabzon", side: "n", t: 0.1, label: ["Peace talks, 14 March", "Barış görüşmeleri, 14 Mart"] }], rings: [{ at: "baku", t: 0.45, r: 36 }] },
          beats: [
            { who: "nar", say: ["On 14 March Ottoman and Transcaucasian delegates met at Trabzon to talk peace. The Transcaucasian side refused to accept Brest-Litovsk, and the talks stalled.",
              "14 Mart'ta Osmanlı ve Güney Kafkasya heyetleri barışı görüşmek üzere Trabzon'da bir araya geldi. Güney Kafkasya heyeti Brest-Litovsk'u tanımadı; görüşmeler tıkandı."] },
            { who: "nar", say: ["At the end of March, in Baku on the Caspian, Bolshevik and Armenian Dashnak forces crushed the Muslim parties. Thousands of Muslim civilians were killed in the 'March Days'.",
              "Mart sonunda Hazar kıyısındaki Bakü'de Bolşevik ve Ermeni Taşnak kuvvetleri Müslüman partileri ezdi. 'Mart Olayları'nda binlerce Müslüman sivil öldürüldü."] },
            { who: "nar", say: ["Those killings would shape the Ottoman and Azerbaijani march on Baku later that year, and the violence that would follow it.",
              "Bu katliamlar, o yıl ilerleyen aylarda Osmanlı ve Azerbaycan kuvvetlerinin Bakü'ye yürüyüşünü ve ardından gelecek şiddeti derinden etkileyecekti."] }
          ]
        }
      ]
    }
  ]
});
