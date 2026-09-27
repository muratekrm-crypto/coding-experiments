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
  pilots: ["German airmen, as reported from Amsterdam", "Amsterdam'dan bildirildiğine göre Alman pilotlar"],
  usgov: ["US government statement", "ABD hükümeti açıklaması"],
  alliedcomm: ["Official Allied announcement", "Müttefiklerin resmî açıklaması"]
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
            places: ["imbros", "canakkale", "narrows", "tenedos"], rank: 2,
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
              "İmroz'un doğu kıyısındaki Kusu Limanı'nda iki İngiliz monitörü demirliydi: kıyıları dövmek için yapılmış, ağır toplu, sığ gemiler. Demirli hâldeyken gafil avlandılar."] },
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
            { who: "nar", say: ["At Brest-Litovsk, peace talks between Soviet Russia and the Central Powers dragged on through the winter. Germany demanded vast territories on Russia's western borders.",
              "Brest-Litovsk'ta Sovyet Rusya ile İttifak Devletleri arasındaki barış görüşmeleri kış boyunca sürüncemede kaldı. Almanya, Rusya'nın batı sınır bölgelerinde geniş topraklar istiyordu."] },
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
              say: ["No military operations must again take place.", "Bundan böyle hiçbir askerî harekât yapılmamalıdır."] },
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
              "Osmanlı komutanlığı ilerleme emrini şubat ortasında, kışın en sert günlerinde, üstü başı perişan ve aç askerlerle verdi."], cue: "vehib:point:1.75" },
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
            { who: "nar", say: ["At the end of March, in Baku on the Caspian, Bolshevik and Armenian Dashnak forces crushed the Musavat party and Muslim armed units. Thousands of Muslim civilians were killed in the 'March Days'.",
              "Mart sonunda Hazar kıyısındaki Bakü'de Bolşevik ve Ermeni Taşnak kuvvetleri Müsavat Partisi'ni ve Müslüman silahlı birliklerini ezdi. 'Mart Olayları'nda binlerce Müslüman sivil öldürüldü."] },
            { who: "nar", say: ["Those killings would shape the Ottoman and Azerbaijani march on Baku later that year, and the violence that would follow it.",
              "Bu katliamlar, o yıl ilerleyen aylarda Osmanlı ve Azerbaycan kuvvetlerinin Bakü'ye yürüyüşünü ve ardından gelecek şiddeti derinden etkileyecekti."] }
          ]
        }
      ]
    }
  ]
});

/* ======================= APRIL 1918 ======================= */
GW.film("1918-04", {
  title: ["Backs to the Wall", "Sırtımız Duvara Dayalı"],
  date: ["April 1918", "Nisan 1918"],
  mood: "storm",
  poster: [0, 3, 0.5],
  topics: [
    {
      title: ["The Lys and Haig's Order", "Lys Muharebesi ve Haig'in Emri"],
      when: ["Flanders, 9–29 April 1918", "Flandre, 9–29 Nisan 1918"],
      shots: [
        {
          set: "map", mood: "amber", cam: { m: "push", at: [50.68, 2.75], k1: 1.12 },
          o: { view: "flanders", title: ["The Lys, April 1918", "Lys, Nisan 1918"], sub: ["Operation Georgette", "Georgette Harekâtı"],
            places: ["ypres", "messines", "passchendaele"],
            fronts: [{ key: "wf1918", side: "e", at: [0.02, 0.2] }],
            arrows: [{ from: [50.6, 3.02], to: [50.7, 2.6], side: "c", at: [0.3, 0.6], w: 30 }],
            notes: [{ at: [50.58, 2.9], t: 0.62, dx: 30, dy: 40, text: ["Portuguese 2nd Division", "Portekiz 2. Tümeni"] }],
            pins: [{ at: [50.72, 2.54], side: "e", t: 0.4, label: ["Hazebrouck", "Hazebrouck"] }] },
          beats: [
            { who: "nar", say: ["Ludendorff struck again, further north. On 9 April his armies attacked along the River Lys in Flanders, aiming for the Channel ports.",
              "Ludendorff bu kez daha kuzeyden vurdu. 9 Nisan'da orduları Flandre'da Lys Nehri boyunca, Manş limanlarını hedefleyerek saldırdı."] },
            { who: "nar", say: ["The blow fell first on the Portuguese 2nd Division: about 20,000 men, attacked by about 100,000 Germans on the very day they were due to be relieved.",
              "Darbe önce Portekiz 2. Tümeni'ne indi: yaklaşık 20.000 askere, tam da cepheden çekilecekleri gün yaklaşık 100.000 Alman saldırdı."] }
          ]
        },
        {
          set: "nml", mood: "dawn", cam: { m: "panL", hand: 1 }, fx: "fog",
          where: ["The Portuguese sector, the Lys · 9 April 1918", "Portekiz kesimi, Lys · 9 Nisan 1918"],
          o: { bursts: 4, every: 1800 },
          cast: [
            { id: "pt1", k: "soldier", side: "uk", yr: 1918, col: "#5d676d", x: 420, act: "aim" },
            { id: "pt2", k: "soldier", side: "uk", yr: 1918, col: "#5d676d", x: 610, act: "aim" },
            { id: "de1", k: "soldier", side: "de", yr: 1918, face: -1, act: "charge", move: [1750, 900, 0.12, 0.7] },
            { id: "de2", k: "soldier", side: "de", yr: 1918, face: -1, act: "charge", move: [1950, 1100, 0.16, 0.74] },
            { id: "de3", k: "soldier", side: "de", yr: 1918, face: -1, act: "charge", move: [2150, 1300, 0.2, 0.78] }
          ],
          beats: [
            { who: "nar", say: ["Outnumbered about five to one, the Portuguese lost some 7,000 men. The old story that they simply ran away does them no justice.",
              "Beşe bir oranında sayıca üstün bir düşmanla karşılaşan Portekizliler 7.000 kadar kayıp verdi. Onların kaçıp gittiğini söyleyen eski hikâye haksızlıktır."],
              cue: "+5 boom:470:770:1:1 pt1:fall shake:6" },
            { who: "nar", say: ["The Germans broke through and pushed towards Hazebrouck, a vital railway junction. Behind it lay the Channel coast.",
              "Almanlar cepheyi yardı ve hayati bir demiryolu kavşağı olan Hazebrouck'a doğru ilerledi. Onun ardında Manş kıyısı uzanıyordu."] }
          ]
        },
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [760, 560], k1: 1.14 },
          where: ["British General Headquarters · 11 April 1918", "İngiliz Genel Karargâhı · 11 Nisan 1918"],
          o: { kind: "office", mapView: "flanders", style: "war" },
          cast: [
            { id: "haigFM", k: "officer", side: "uk", mus: "walrus", x: 760, act: "sign" },
            { id: "adc", k: "officer", side: "uk", x: 1180, face: -1, act: "attention" }
          ],
          beats: [
            { who: "nar", say: ["On 11 April the British commander-in-chief, Field Marshal Sir Douglas Haig, issued a Special Order of the Day to all ranks.",
              "11 Nisan'da İngiliz başkomutanı Mareşal Sir Douglas Haig, bütün askerlere bir 'Özel Günlük Emir' yayımladı."] },
            { who: "haigFM", q: "doc", src: "Haig, Special Order of the Day, 11 Apr 1918 (facsimile, Imperial War Museum; text in the Bisbee Daily Review, 13 Apr 1918)",
              say: ["Three weeks ago to-day the enemy began his terrific attacks against us on a fifty-mile front. His objects are to separate us from the French, to take the Channel Ports and destroy the British Army.",
                "Üç hafta önce bugün düşman, elli millik bir cephede bize karşı korkunç saldırılarına başladı. Amacı bizi Fransızlardan ayırmak, Manş limanlarını almak ve İngiliz Ordusu'nu yok etmektir."] },
            { who: "haigFM", q: "doc", src: "Haig, Special Order of the Day, 11 Apr 1918",
              say: ["Many amongst us now are tired. To those I would say that Victory will belong to the side which holds out the longest. The French Army is moving rapidly and in great force to our support.",
                "Aramızda artık yorgun olan çok kişi var. Onlara şunu söylerim: Zafer, en uzun dayanan tarafın olacaktır. Fransız Ordusu büyük bir kuvvetle ve hızla yardımımıza geliyor."] }
          ]
        },
        {
          set: "trench", mood: "night", cam: { m: "push", at: [760, 600], k1: 1.12 },
          where: ["A British trench in Flanders", "Flandre'da bir İngiliz siperi"],
          o: { flares: 2, flashes: true },
          cast: [
            { id: "off", k: "officer", side: "uk", x: 560, act: "read", paper: true },
            { id: "s1", k: "soldier", side: "uk", yr: 1918, x: 800, face: -1, act: "attention" },
            { id: "s2", k: "soldier", side: "uk", yr: 1918, x: 960, face: -1 },
            { id: "s3", k: "soldier", side: "uk", yr: 1918, x: 1150, face: -1, act: "look", binoc: true }
          ],
          beats: [
            { who: "haigFM", q: "doc", src: "Haig, Special Order of the Day, 11 Apr 1918",
              say: ["There is no other course open to us but to fight it out. Every position must be held to the last man: there must be no retirement.",
                "Önümüzde sonuna kadar savaşmaktan başka yol yoktur. Her mevzi son adama kadar tutulmalıdır: geri çekilme olmayacaktır."], by: "off" },
            { who: "haigFM", q: "doc", src: "Haig, Special Order of the Day, 11 Apr 1918",
              say: ["With our backs to the wall and believing in the justice of our cause each one of us must fight on to the end.",
                "Sırtımız duvara dayalı ve davamızın haklılığına inanarak, her birimiz sonuna kadar savaşmalıyız."], by: "off" },
            { who: "haigFM", q: "doc", src: "Haig, Special Order of the Day, 11 Apr 1918",
              say: ["The safety of our homes and the Freedom of mankind alike depend upon the conduct of each one of us at this critical moment.",
                "Yurtlarımızın güvenliği de insanlığın özgürlüğü de bu kritik anda her birimizin nasıl davranacağına bağlıdır."], by: "off" },
            { who: "nar", say: ["The line bent but did not break. On 25 April the Germans took Mount Kemmel, but by 29 April their offensive had ground to a halt.",
              "Hat eğildi ama kırılmadı. Almanlar 25 Nisan'da Kemmel Tepesi'ni aldı; ancak 29 Nisan'a gelindiğinde taarruzları durmuştu."] },
            { who: "nar", say: ["Haig's order became one of the best-known British documents of the war. Its most famous words are still quoted whenever Britain is hard pressed.",
              "Haig'in emri, savaşın en tanınmış İngiliz belgelerinden biri oldu. En ünlü sözleri, Britanya ne zaman zor duruma düşse bugün de anılır."] }
          ]
        }
      ]
    },
    {
      title: ["The Red Baron and Zeebrugge", "Kızıl Baron ve Zeebrugge"],
      when: ["21–23 April 1918", "21–23 Nisan 1918"],
      shots: [
        {
          set: "sky", mood: "day", cam: { m: "panR", k: 1.06 },
          where: ["Over the Somme · morning, 21 April 1918", "Somme üzerinde · 21 Nisan 1918 sabahı"],
          cast: [
            { id: "may", k: "plane", x: -100, y: 420, s: 0.8, move: [-100, 1900, 0.05, 0.75] },
            { id: "red", k: "plane", plane: "tri", col: "#8f2a22", x: -420, y: 380, s: 0.9, move: [-420, 1700, 0.08, 0.85] },
            { id: "brown", k: "plane", x: -800, y: 300, s: 0.85, move: [-800, 1400, 0.12, 0.95] }
          ],
          beats: [
            { who: "nar", say: ["On 1 April 1918 Britain merged its army and naval air services into a single new force, the Royal Air Force.",
              "1 Nisan 1918'de Britanya, kara ve deniz hava birliklerini tek bir yeni kuvvette birleştirdi: Kraliyet Hava Kuvvetleri, yani RAF."] },
            { who: "nar", say: ["Three weeks later, on 21 April, Germany's most famous airman, Manfred von Richthofen, flew over the Somme valley in his red Fokker triplane.",
              "Üç hafta sonra, 21 Nisan'da, Almanya'nın en ünlü pilotu Manfred von Richthofen kırmızı Fokker üçlü kanatlı uçağıyla Somme vadisi üzerinde uçuyordu."] },
            { who: "nar", say: ["He was credited with 80 victories, more than any other pilot of the war. He is remembered as the Red Baron.",
              "Kendisine 80 zafer atfediliyordu; savaşın hiçbir pilotu bu sayıya ulaşamamıştı. Tarihe 'Kızıl Baron' olarak geçti."] }
          ]
        },
        {
          set: "field", mood: "day", cam: { m: "push", at: [900, 560], k1: 1.1 },
          where: ["Morlancourt Ridge · just after 11 a.m.", "Morlancourt Sırtı · saat 11'i biraz geçe"],
          o: { trees: "poplar", wire: false, stumps: false, bursts: 0 },
          cast: [
            { id: "mg1", k: "mg", x: 380, s: 1.2 },
            { id: "a1", k: "soldier", side: "au", x: 300, act: "kneel", rifle: false },
            { id: "a2", k: "soldier", side: "au", x: 520, act: "look", binoc: true },
            { id: "a3", k: "soldier", side: "au", x: 700, act: "aim" },
            { id: "red", k: "plane", plane: "tri", col: "#8f2a22", x: -300, y: 430, s: 0.8, sinkDur: 3200, sinkDir: -1, move: [-300, 1250, 0.05, 0.6] },
            { id: "cam2", k: "plane", x: -700, y: 360, s: 0.75, move: [-700, 1900, 0.08, 0.7] }
          ],
          beats: [
            { who: "nar", say: ["Chasing a British Camel low over Morlancourt Ridge, he was himself chased by Captain Roy Brown, while Australian machine-gunners fired from the ground.",
              "Morlancourt Sırtı üzerinde alçaktan bir İngiliz Camel uçağını kovalarken kendisi de Yüzbaşı Roy Brown tarafından kovalanıyordu; yerdeki Avustralyalı makineli tüfekçiler de ateş ediyordu."],
              cue: "+2 mg1:fire a3:aim" },
            { who: "nar", say: ["A single bullet struck him. Just after eleven the triplane came down in a field near the Australian lines. Richthofen was dead.",
              "Tek bir kurşun ona isabet etti. Saat on biri biraz geçe üçlü kanatlı uçak, Avustralya hatlarının yakınında bir tarlaya indi. Richthofen ölmüştü."],
              cue: "+1.5 red:sink +4.5 boom:1260:690:0.7:0.8" },
            { who: "nar", say: ["Who fired the fatal shot is still disputed. The RAF credited Brown. But the bullet passed from his right armpit to his left chest, and he kept flying after Brown's pass.",
              "Ölümcül atışı kimin yaptığı hâlâ tartışmalıdır. RAF başarıyı Brown'a verdi. Ama kurşun sağ koltuk altından göğsünün soluna geçmişti ve Richthofen, Brown'ın geçişinden sonra da uçmayı sürdürmüştü."] },
            { who: "nar", say: ["Many historians believe it came from Australian gunners on the ground. Sergeant Cedric Popkin is the man most often named, but it cannot be proved.",
              "Pek çok tarihçi kurşunun yerdeki Avustralyalı makineli tüfekçilerden geldiğine inanır. En sık adı geçen Çavuş Cedric Popkin'dir, ama bu kanıtlanamaz."] },
            { who: "pilots", q: "att", src: "Press paraphrase of the view of Richthofen's fellow pilots, cabled from Amsterdam, 23 Apr 1918 (Bisbee Daily Review, 24 Apr 1918)",
              say: ["He could not well have been hit by his opponent's fire… he was the victim of a chance shot from the ground.",
                "Rakibinin ateşiyle vurulmuş olması pek mümkün değil… yerden gelen rastgele bir kurşuna kurban gitti."] }
          ]
        },
        {
          set: "sea", mood: "night", cam: { m: "push", at: [900, 690], k1: 1.12, hand: 0.4 },
          where: ["Zeebrugge · night of 22–23 April 1918", "Zeebrugge · 22–23 Nisan 1918 gecesi"],
          o: { coast: "right", forts: true, searchlights: true, guns: true, clouds: 4 },
          cast: [
            { id: "vind", k: "ship", ship: "cruiser", x: 560, y: 745, s: 0.85, rate: 2600 },
            { id: "bl1", k: "ship", ship: "cruiser", x: -250, y: 690, s: 0.55, depth: 0.8, clip: 694, sinkDur: 12000, move: [-250, 1020, 0.05, 0.55] },
            { id: "bl2", k: "ship", ship: "cruiser", x: -600, y: 676, s: 0.45, depth: 0.75, clip: 680, sinkDur: 12000, move: [-600, 820, 0.08, 0.6] }
          ],
          beats: [
            { who: "nar", say: ["On the night of 22–23 April, St George's Day, the Royal Navy raided Zeebrugge and Ostend, the Belgian ports used by German U-boats.",
              "22–23 Nisan gecesi, Aziz George Günü'nde, Kraliyet Donanması Alman denizaltılarının kullandığı Belçika limanları Zeebrugge ve Ostende'ye baskın yaptı."],
              cue: "vind:fire +3 boom:640:720:0.9:1:w +6 boom:1180:640:0.8:0.5" },
            { who: "nar", say: ["The plan was to sink old cruisers, filled with concrete, across the canal entrances, while a landing party stormed the long harbour mole.",
              "Plan, içleri betonla doldurulmuş eski kruvazörleri kanal ağızlarında batırmaktı; bu sırada bir çıkarma birliği limanın uzun dalgakıranına saldıracaktı."] },
            { who: "nar", say: ["At Zeebrugge the blockships went down, but not quite in the right place. Within days U-boats could again slip past at high tide. The Ostend raid failed.",
              "Zeebrugge'de engel gemileri batırıldı, ama tam doğru yere değil. Birkaç gün içinde denizaltılar yükselen suda yeniden geçebiliyordu. Ostende baskını ise başarısız oldu."],
              cue: "+1 bl1:sink boom:1010:690:1:0.8:w +3 bl2:sink boom:810:676:0.9:0.75:w" },
            { who: "nar", say: ["Britain hailed the raid as a feat of courage, and it was one. Its effect on the U-boat war was small.",
              "Britanya baskını bir cesaret destanı olarak kutladı; gerçekten de öyleydi. Ama denizaltı savaşına etkisi küçük kaldı."] }
          ]
        }
      ]
    },
    {
      title: ["Batum and Foch's Title", "Batum ve Foch'un Unvanı"],
      when: ["14–25 April 1918", "14–25 Nisan 1918"],
      shots: [
        {
          set: "map", mood: "amber", cam: { m: "push", at: "batum", k1: 1.12 },
          o: { view: [38.4, 46.6, 38.7, 42.7], title: ["The Three Sanjaks retaken", "Elviye-i Selâse geri alınıyor"], sub: ["April 1918", "Nisan 1918"],
            places: ["batum", "kars", "ardahan", "erzurum", "tiflis", "erivan", "trabzon"],
            arrows: [{ from: [41.3, 41.25], to: "batum", side: "c", at: [0.3, 0.55] }, { from: "erzurum", to: "kars", side: "c", at: [0.6, 0.85] }],
            pins: [{ at: "batum", side: "c", t: 0.56, label: ["14 April", "14 Nisan"] }, { at: "kars", side: "c", t: 0.86, label: ["25 April", "25 Nisan"] }] },
          beats: [
            { who: "nar", say: ["At Brest-Litovsk Russia had promised to withdraw from Kars, Ardahan and Batum. But the new Transcaucasian government refused to hand them over.",
              "Rusya, Brest-Litovsk'ta Kars, Ardahan ve Batum'dan çekileceğine söz vermişti. Ama Güney Kafkasya'nın yeni hükümeti bu yerleri teslim etmeyi reddetti."] },
            { who: "nar", say: ["So the Ottoman armies pressed on. On 14 April their troops entered Batum, the port on the Black Sea.",
              "Bunun üzerine Osmanlı orduları ilerlemeyi sürdürdü. 14 Nisan'da Osmanlı birlikleri Karadeniz kıyısındaki Batum limanına girdi."] },
            { who: "nar", say: ["Batum had been lost to Russia forty years before, in 1878. Its harbour and its railway to Tiflis and Baku made it a key to the whole of the southern Caucasus.",
              "Batum kırk yıl önce, 1878'de Rusya'ya bırakılmıştı. Limanı ve Tiflis'e, Bakü'ye uzanan demiryoluyla bütün Güney Kafkasya'nın anahtarlarından biriydi."] },
            { who: "nar", say: ["In Turkish memory these provinces were bound up with the '93 War', the disaster of 1877–78, named after its year in the Ottoman calendar.",
              "Türk hafızasında bu vilayetler, adını Osmanlı takvimindeki yılından alan 1877–78 felaketine, yani '93 Harbi'ne bağlıydı."] }
          ]
        },
        {
          set: "skyline", mood: "dawn", cam: { m: "pull", k0: 1.1 },
          where: ["Batum · April 1918", "Batum · Nisan 1918"],
          o: { city: "town", harbor: true, occ: "bl" },
          cast: [{ id: "st", k: "ship", ship: "steamer", x: 1000, y: 760, s: 0.7, face: -1 }],
          beats: [
            { who: "nar", say: ["Under this pressure, on 22 April, the Transcaucasian parliament in Tiflis declared independence from Russia as a federal republic.",
              "Bu baskı altında, 22 Nisan'da Tiflis'teki Güney Kafkasya meclisi, federal bir cumhuriyet olarak Rusya'dan bağımsızlığını ilan etti."] },
            { who: "nar", say: ["It was a fragile union of Georgians, Armenians and Azerbaijanis, whose leaders hoped for very different things from the Ottoman advance.",
              "Bu, Gürcüler, Ermeniler ve Azerbaycanlılardan oluşan kırılgan bir birlikti; liderleri Osmanlı ilerleyişinden birbirinden çok farklı şeyler bekliyordu."] }
          ]
        },
        {
          set: "mountain", mood: "dawn", cam: { m: "panR", k: 1.06 },
          where: ["Kars · 25 April 1918", "Kars · 25 Nisan 1918"],
          o: { fort: true, column: true, n: 18 },
          cast: [
            { id: "k1", k: "soldier", side: "tr", x: 260, move: [260, 950, 0.05, 0.9], act: "march" },
            { id: "k2", k: "soldier", side: "tr", x: 120, move: [120, 810, 0.07, 0.92], act: "march" },
            { id: "k3", k: "officer", side: "tr", x: 400, move: [400, 1090, 0.03, 0.88] }
          ],
          beats: [
            { who: "nar", say: ["On 25 April Ottoman forces retook Kars, with its ring of forts. The frontier of 1877 had been restored, by treaty and by force of arms.",
              "25 Nisan'da Osmanlı kuvvetleri tabyalarla çevrili Kars'ı geri aldı. 1877'deki sınır, hem antlaşmayla hem de silah zoruyla yeniden kurulmuştu."] },
            { who: "nar", say: ["The advance did not stop there. In May it would push on beyond the old frontier, towards Gümrü and Erivan.",
              "İlerleyiş orada durmadı. Mayısta eski sınırın ötesine, Gümrü'ye ve Erivan'a doğru sürecekti."] }
          ]
        },
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [760, 540], k1: 1.12 },
          where: ["France · 14 April 1918", "Fransa · 14 Nisan 1918"],
          o: { kind: "office", mapView: "west", style: "ministry" },
          cast: [
            { id: "foch", k: "officer", side: "fr", mus: "walrus", x: 760, act: "sit" },
            { id: "clemenceau", k: "minister", mus: "walrus", x: 1170, face: -1 }
          ],
          beats: [
            { who: "nar", say: ["On the same day that Batum fell, 14 April, Ferdinand Foch received his new title: general-in-chief of the Allied armies in France.",
              "Batum'un alındığı gün, 14 Nisan'da, Ferdinand Foch yeni unvanını aldı: 'Fransa'daki müttefik orduların başkomutanı'."] },
            { who: "nar", say: ["The words 'in France' mattered. Foch did not command everywhere. On 2 May his authority was extended to the Italian front as well.",
              "'Fransa'daki' sözü önemliydi. Foch her yerde komuta etmiyordu. 2 Mayıs'ta yetkisi İtalyan cephesini de kapsayacak şekilde genişletildi."], cue: "clemenceau:point:1.5" },
            { who: "nar", say: ["Each national army kept its own commander. Foch directed strategy and the reserves; he did not give orders to every regiment.",
              "Her ulusal ordu kendi komutanını korudu. Foch stratejiyi ve yedekleri yönetiyordu; her alaya tek tek emir vermiyordu."] },
            { who: "nar", say: ["For the first time in the war, one man now co-ordinated the Allied effort in the west. The coming months would test him hard.",
              "Savaşta ilk kez batıdaki müttefik çabasını tek bir kişi yönlendiriyordu. Önümüzdeki aylar onu çok zorlayacaktı."] }
          ]
        }
      ]
    }
  ]
});

/* ======================= MAY 1918 ======================= */
GW.film("1918-05", {
  title: ["The Aisne", "Aisne Taarruzu"],
  date: ["May 1918", "Mayıs 1918"],
  mood: "dawn",
  poster: [0, 3, 0.5],
  topics: [
    {
      title: ["Blücher: Back to the Marne", "Blücher: Yeniden Marne'da"],
      when: ["27 May – 1 June 1918", "27 Mayıs – 1 Haziran 1918"],
      shots: [
        {
          set: "map", mood: "amber", cam: { m: "push", at: "chateauthierry", k1: 1.12 },
          o: { view: "marne", title: ["The Aisne, May 1918", "Aisne, Mayıs 1918"], sub: ["Operation Blücher-Yorck", "Blücher-Yorck Harekâtı"],
            places: ["chemin", "soissons", "reims", "chateauthierry", "paris", "cantigny"],
            fronts: [{ key: "wf1918", side: "e", at: [0.72, 0.95], label: ["June 1918", "Haziran 1918"], lp: 0.62 }],
            arrows: [{ from: "chemin", to: "chateauthierry", side: "c", at: [0.35, 0.7], w: 32 }],
            rings: [{ at: "chateauthierry", t: 0.72, r: 34 }] },
          beats: [
            { who: "nar", say: ["After Flanders, Ludendorff turned south. He still hoped to finish off the British in the north, but first he had to draw the French reserves away.",
              "Flandre'dan sonra Ludendorff güneye döndü. Kuzeyde İngilizleri bitirmeyi hâlâ umuyordu; ama önce Fransız yedeklerini oradan uzaklaştırması gerekiyordu."] },
            { who: "nar", say: ["The blow fell on the Chemin des Dames, a long ridge above the River Aisne, held by tired French and British divisions that had been sent there to rest.",
              "Darbe, Aisne Nehri'ne bakan uzun bir sırt olan Chemin des Dames'a indi. Burayı, dinlenmek için oraya gönderilmiş yorgun Fransız ve İngiliz tümenleri tutuyordu."] }
          ]
        },
        {
          set: "nml", mood: "gas", cam: { m: "panL", hand: 1 }, fx: "gas",
          where: ["The Chemin des Dames · before dawn, 27 May 1918", "Chemin des Dames · 27 Mayıs 1918, şafaktan önce"],
          o: { bursts: 5, every: 1400 },
          cast: [
            { id: "f1", k: "soldier", side: "fr", yr: 1918, x: 900, face: -1, move: [900, 200, 0.35, 0.8], act: "run" },
            { id: "f2", k: "soldier", side: "uk", yr: 1918, x: 1100, face: -1, move: [1100, 380, 0.4, 0.85], act: "run" },
            { id: "f3", k: "soldier", side: "fr", yr: 1918, x: 700, act: "crouch" }
          ],
          beats: [
            { who: "nar", say: ["On 27 May, before dawn, a storm of shells and gas broke over the ridge. By evening the Germans had reached the Aisne and pushed across it.",
              "27 Mayıs'ta, şafaktan önce, sırtın üzerine bir mermi ve gaz fırtınası boşandı. Akşama kadar Almanlar Aisne'e ulaşmış ve nehrin öte yakasına geçmişti."],
              cue: "+4 boom:720:760:1.2:1 f3:fall shake:8" },
            { who: "nar", say: ["Within days German spearheads were racing south towards the Marne, the river where they had been turned back in 1914.",
              "Birkaç gün içinde Alman öncü birlikleri güneye, 1914'te geri püskürtüldükleri nehre, Marne'a doğru hızla ilerliyordu."] }
          ]
        },
        {
          set: "field", mood: "dawn", cam: { m: "panR", hand: 0.8 },
          where: ["Cantigny · 28 May 1918", "Cantigny · 28 Mayıs 1918"],
          o: { town: "village", bursts: 2, every: 2600 },
          cast: [
            { id: "u1", k: "soldier", side: "us", act: "charge", move: [100, 1000, 0.1, 0.75] },
            { id: "u2", k: "soldier", side: "us", act: "charge", move: [-80, 830, 0.14, 0.79] },
            { id: "u3", k: "soldier", side: "us", act: "charge", move: [-260, 660, 0.18, 0.83] },
            { id: "tk", k: "tank", x: 250, y: 760, s: 0.75, depth: 0.85, move: [250, 800, 0.05, 0.9] }
          ],
          beats: [
            { who: "nar", say: ["Further west, on 28 May, the US 1st Division attacked the village of Cantigny. It was the first American offensive of the war.",
              "Daha batıda, 28 Mayıs'ta ABD 1. Tümeni Cantigny köyüne saldırdı. Bu, savaşın ilk Amerikan taarruzuydu."] },
            { who: "ap", q: "doc", src: "Associated Press dispatch, 28 May 1918 (Bisbee Daily Review, 29 May 1918)",
              say: ["Tuesday's fighting in the vicinity of Montdidier will mark an epoch in the war, so far as the American troops are concerned.",
                "Montdidier civarında salı günü yaşanan çarpışmalar, Amerikan askerleri açısından savaşta yeni bir dönem açacaktır."] },
            { who: "ap", q: "doc", src: "Associated Press dispatch, 28 May 1918 (Bisbee Daily Review, 29 May 1918)",
              say: ["Here in an attack they captured their first village Cantigny, which lies northwest of Montdidier.",
                "Burada bir saldırıyla ilk köylerini, Montdidier'nin kuzeybatısındaki Cantigny'yi ele geçirdiler."] },
            { who: "nar", say: ["The attack took all its objectives in about three quarters of an hour. It was a small battle, but it showed that the new American army could fight.",
              "Saldırı bütün hedeflerini yaklaşık üç çeyrek saatte ele geçirdi. Küçük bir muharebeydi, ama yeni Amerikan ordusunun savaşabildiğini gösterdi."] }
          ]
        },
        {
          set: "river", mood: "dusk", cam: { m: "push", at: [700, 640], k1: 1.1 },
          where: ["Château-Thierry, on the Marne · 31 May – 1 June", "Marne kıyısında Château-Thierry · 31 Mayıs – 1 Haziran"],
          o: { town: "village", trees: true },
          cast: [
            { id: "mg1", k: "mg", x: 520, s: 1.2 }, { id: "g1", k: "soldier", side: "us", x: 440, act: "kneel", rifle: false },
            { id: "g2", k: "soldier", side: "us", x: 640, act: "aim" }, { id: "fr1", k: "soldier", side: "fr", yr: 1918, x: 900, act: "aim" },
            { id: "fr2", k: "officer", side: "fr", x: 1100, face: -1, act: "point", arg: 1.4 }
          ],
          beats: [
            { who: "nar", say: ["On 30 May the Germans reached the Marne at Château-Thierry, less than a hundred kilometres from Paris.",
              "30 Mayıs'ta Almanlar, Paris'e yüz kilometreden az uzaklıktaki Château-Thierry'de Marne'a ulaştı."], cue: "+3 boom:980:610:0.9:0.5 +6 boom:420:620:0.8:0.5" },
            { who: "nar", say: ["There, on 31 May and 1 June, machine-gunners of the US 3rd Division helped French troops hold the bridges.",
              "Orada, 31 Mayıs ve 1 Haziran'da ABD 3. Tümeni'nin makineli tüfekçileri, köprüleri tutan Fransız birliklerine yardım etti."], cue: "mg1:fire +1 g2:aim" },
            { who: "nar", say: ["It is often said that the Marines saved Château-Thierry. In fact the bridges were held by these army gunners and the French. The Marines fought nearby, at Belleau Wood.",
              "Château-Thierry'yi deniz piyadelerinin kurtardığı sık sık söylenir. Oysa köprüleri bu kara ordusu makineli tüfekçileri ve Fransızlar tuttu. Deniz piyadeleri yakındaki Belleau Ormanı'nda savaştı."] },
            { who: "nar", say: ["Once again the attackers had outrun their supplies, and the offensive slowed. But the new German bulge had brought the war close to Paris.",
              "Saldıranlar bir kez daha ikmallerinden kopmuştu ve taarruz yavaşladı. Ama cephedeki yeni Alman çıkıntısı savaşı Paris'in yakınına getirmişti."] }
          ]
        }
      ]
    },
    {
      title: ["Three Republics and Sardarapat", "Üç Cumhuriyet ve Serdarabad"],
      when: ["Transcaucasia, 11–28 May 1918", "Güney Kafkasya, 11–28 Mayıs 1918"],
      shots: [
        {
          set: "map", mood: "amber", cam: { m: "push", at: "erivan", k1: 1.14 },
          o: { view: [40.6, 47.4, 39.2, 42.4], title: ["Transcaucasia, May 1918", "Güney Kafkasya, Mayıs 1918"],
            places: ["kars", "erivan", "tiflis", "batum", "ardahan"],
            arrows: [{ from: "kars", to: [40.79, 43.85], side: "c", at: [0.08, 0.28] }, { from: [40.79, 43.85], to: [40.12, 44.0], side: "c", at: [0.42, 0.62] },
              { from: [40.79, 43.85], to: [40.5, 44.33], side: "c", at: [0.46, 0.66] }, { from: [40.95, 44.0], to: [40.82, 44.45], side: "c", at: [0.5, 0.7] }],
            pins: [{ at: [40.79, 43.85], side: "c", t: 0.3, label: ["Gümrü, 15 May", "Gümrü, 15 Mayıs"] }],
            rings: [{ at: [40.08, 44.0], t: 0.8, r: 26 }, { at: [40.46, 44.36], t: 0.83, r: 22 }, { at: [40.81, 44.49], t: 0.86, r: 22 }],
            notes: [{ at: [40.08, 44.0], t: 0.8, dx: -250, dy: 50, text: ["Sardarapat", "Serdarabad"] }] },
          beats: [
            { who: "nar", say: ["In May the Ottoman armies went beyond the old frontier of 1877. On 15 May Kâzım Karabekir's troops entered Gümrü, the Russian Alexandropol.",
              "Mayısta Osmanlı orduları 1877 sınırının ötesine geçti. 15 Mayıs'ta Kâzım Karabekir'in birlikleri, Rusların Aleksandropol dediği Gümrü'ye girdi."] },
            { who: "nar", say: ["Peace talks had opened at Batum on 11 May, but the Ottoman delegates now asked for more than Brest-Litovsk had given them.",
              "Batum'da barış görüşmeleri 11 Mayıs'ta başlamıştı; ama Osmanlı heyeti artık Brest-Litovsk'un verdiğinden fazlasını istiyordu."] },
            { who: "nar", say: ["The advance turned towards Erivan, the heart of Armenian settlement. At Sardarapat, Bash-Abaran and Karakilisa, Armenian forces stood and fought.",
              "İlerleyiş, Ermeni yerleşiminin kalbi Erivan'a yöneldi. Serdarabad, Başaparan ve Karakilise'de Ermeni kuvvetleri direndi."] }
          ]
        },
        {
          set: "field", mood: "dawn", cam: { m: "panL", hand: 0.8 },
          where: ["The plain of Sardarapat · late May 1918", "Serdarabad ovası · Mayıs 1918 sonu"],
          o: { bursts: 3, every: 2000, wire: false, trees: "poplar" },
          cast: [
            { id: "ar1", k: "soldier", side: "ru", x: 380, act: "aim" }, { id: "ar2", k: "soldier", side: "ru", x: 560, act: "aim" },
            { id: "ar3", k: "civ", hat: "papakha", rifle: true, x: 740, act: "aim" }, { id: "ar4", k: "worker", rifle: true, x: 900, act: "aim" },
            { id: "ar5", k: "officer", side: "ru", x: 1120, face: -1, act: "point", arg: 1.5 }
          ],
          beats: [
            { who: "nar", say: ["Between 21 and 29 May soldiers and armed villagers halted the Ottoman drive. Armenians remember Sardarapat as the battle that saved their nation.",
              "21–29 Mayıs arasında askerler ve silahlı köylüler Osmanlı ilerleyişini durdurdu. Ermeniler Serdarabad'ı ulusu kurtaran muharebe olarak anar."],
              cue: "+3 boom:1300:720:0.9:0.8 +6 boom:1180:740:0.8:0.8" },
            { who: "nar", say: ["These battles decided whether an Armenian state would survive at all, on a small, overcrowded piece of land around Erivan.",
              "Bu çarpışmalar, Erivan çevresindeki küçük ve kalabalık bir toprak parçasında bir Ermeni devletinin ayakta kalıp kalmayacağını belirledi."] },
            { who: "nar", say: ["The numbers of men and losses in these battles are uncertain, and Turkish and Armenian accounts tell them very differently.",
              "Bu çarpışmalardaki asker ve kayıp sayıları belirsizdir; Türk ve Ermeni anlatımları onları birbirinden çok farklı aktarır."] }
          ]
        },
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [800, 540], k1: 1.1 },
          where: ["Tiflis · 26–28 May 1918", "Tiflis · 26–28 Mayıs 1918"],
          o: { kind: "palace", plain: true, windows: 3, chandeliers: [[800, 150, 0.8]] },
          cast: [
            { id: "geo", k: "civ", hat: "bare", mus: "walrus", x: 420, move: [420, -150, 0.35, 0.75] },
            { id: "arm", k: "civ", hat: "bowler", mus: "brush", x: 800, face: -1 },
            { id: "aze", k: "civ", hat: "fez", mus: "brush", x: 1140, face: -1 }
          ],
          beats: [
            { who: "nar", say: ["In Tiflis the Transcaucasian federation broke apart after barely a month. On 26 May Georgia declared its independence.",
              "Tiflis'te Güney Kafkasya federasyonu daha bir ay dolmadan dağıldı. 26 Mayıs'ta Gürcistan bağımsızlığını ilan etti."] },
            { who: "nar", say: ["Two days later, on 28 May, Armenia and Azerbaijan declared independence too. Three republics were born in the space of three days.",
              "İki gün sonra, 28 Mayıs'ta, Ermenistan ve Azerbaycan da bağımsızlıklarını ilan etti. Üç gün içinde üç cumhuriyet doğmuştu."] },
            { who: "nar", say: ["Each looked to a different protector. Georgia turned to Germany and signed the Treaty of Poti with it on 28 May. Azerbaijan asked the Ottomans for help.",
              "Her biri farklı bir koruyucuya yöneldi. Gürcistan Almanya'ya döndü ve 28 Mayıs'ta onunla Poti Antlaşması'nı imzaladı. Azerbaycan ise Osmanlılardan yardım istedi."] },
            { who: "nar", say: ["Armenia, cut off and crowded with refugees, faced hunger and disease. Meanwhile the German and Ottoman allies were quarrelling over the Caucasus.",
              "Dünyadan kopmuş ve mültecilerle dolu Ermenistan açlık ve salgınla yüz yüzeydi. Bu arada Alman ve Osmanlı müttefikler Kafkasya yüzünden birbirine düşmüştü."] }
          ]
        },
        {
          set: "map", mood: "amber", cam: { m: "pull", k0: 1.1 },
          o: { view: [38.4, 50.6, 38.4, 43.2], title: ["Three republics", "Üç cumhuriyet"], sub: ["26–28 May 1918", "26–28 Mayıs 1918"],
            places: ["tiflis", "erivan", "baku", "batum"],
            pins: [{ at: "tiflis", side: "n", t: 0.1, label: ["Georgia", "Gürcistan"] }, { at: "erivan", side: "n", t: 0.16, label: ["Armenia", "Ermenistan"] },
              { at: [40.68, 46.36], side: "n", t: 0.22, label: ["Azerbaijan (Gence)", "Azerbaycan (Gence)"] }],
            rings: [{ at: "baku", t: 0.45, r: 36 }] },
          beats: [
            { who: "nar", say: ["The Azerbaijani government sat in Gence, because Baku, the capital it wanted, was held by the Bolsheviks and the Armenian Dashnaks.",
              "Azerbaycan hükümeti Gence'de oturuyordu; çünkü başkent yapmak istediği Bakü, Bolşeviklerin ve Ermeni Taşnakların elindeydi."] },
            { who: "nar", say: ["Enver Pasha, the Ottoman war minister, now looked beyond the lost provinces, to Baku and the Caspian. For that he would need a new army.",
              "Osmanlı Harbiye Nazırı Enver Paşa artık kaybedilen vilayetlerin ötesine, Bakü'ye ve Hazar'a bakıyordu. Bunun için yeni bir orduya ihtiyacı olacaktı."] }
          ]
        }
      ]
    },
    {
      title: ["The First Wave of Influenza", "Grip Salgınının İlk Dalgası"],
      when: ["Spring and summer 1918", "1918 ilkbaharı ve yazı"],
      shots: [
        {
          set: "map", mood: "amber", cam: { m: "pull", k0: 1.1 },
          o: { view: [-42, 22, 33, 60], title: ["Spring 1918", "1918 ilkbaharı"], sub: ["A new sickness", "Yeni bir hastalık"],
            places: ["london", "paris"],
            routes: [{ pts: [[41.5, -44], [44.5, -28], [47, -14], [48.3, -4.8]], side: "e", at: [0.45, 0.85], label: ["Troopships from America", "Amerika'dan asker gemileri"] }],
            pins: [{ at: [48.39, -4.49], side: "e", t: 0.86 }] },
          beats: [
            { who: "nar", say: ["In the spring of 1918 a new kind of influenza began to spread through army camps, troopships and trenches.",
              "1918 ilkbaharında yeni bir grip türü ordugâhlarda, asker gemilerinde ve siperlerde yayılmaya başladı."] },
            { who: "nar", say: ["Where it began is still debated. Some of the earliest recorded outbreaks were in army camps in the United States, in March 1918.",
              "Nerede başladığı hâlâ tartışmalıdır. Kayda geçen ilk salgınlardan bazıları, Mart 1918'de Amerika Birleşik Devletleri'ndeki ordugâhlarda görüldü."] },
            { who: "nar", say: ["By now hundreds of thousands of American soldiers were crossing the Atlantic to France every month. The virus crossed with them.",
              "Artık her ay yüz binlerce Amerikan askeri Atlantik'i geçip Fransa'ya varıyordu. Virüs de onlarla birlikte geçti."] }
          ]
        },
        {
          set: "hall", mood: "day", cam: { m: "push", at: [800, 560], k1: 1.1 },
          where: ["A military hospital in France · spring 1918", "Fransa'da bir askerî hastane · 1918 ilkbaharı"],
          o: { kind: "hospital" },
          cast: [
            { id: "n1", k: "nurse", x: 520, move: [520, 900, 0.2, 0.6] }, { id: "n2", k: "nurse", x: 1180, face: -1 },
            { id: "doc", k: "officer", side: "uk", hat: "bare", x: 1300, face: -1, act: "read", paper: true }
          ],
          beats: [
            { who: "nar", say: ["This first wave was usually mild. Soldiers ran a high fever for about three days and most recovered, but whole units could be laid low at once.",
              "Bu ilk dalga genellikle hafif geçti. Askerler üç gün kadar yüksek ateşle yatıyor, çoğu iyileşiyordu; ama koca birlikler bir anda yatağa düşebiliyordu."] },
            { who: "nar", say: ["It struck both sides alike, thinning the ranks of every army at the very moment when the great offensives needed every man.",
              "Hastalık iki tarafı da aynı biçimde vurdu; büyük taarruzların her askere ihtiyaç duyduğu bir anda bütün orduların saflarını seyreltti."] },
            { who: "nar", say: ["Doctors in 1918 had no vaccine and no antibiotics. They did not even know that influenza is caused by a virus; that was discovered only in 1933.",
              "1918'in doktorlarının ne aşısı ne de antibiyotiği vardı. Gribin bir virüsten kaynaklandığını bile bilmiyorlardı; bu ancak 1933'te keşfedildi."] }
          ]
        },
        {
          set: "street", mood: "day", cam: { m: "push", k1: 1.1 },
          where: ["Madrid · May 1918", "Madrid · Mayıs 1918"],
          o: { vista: "clock", lit: 0.1 },
          cast: [
            { id: "boy", k: "child", x: 700, act: "wave" }, { id: "r1", k: "civ", hat: "boater", x: 920, face: -1, act: "read", paper: true },
            { id: "r2", k: "woman", x: 1080, face: -1 }, { id: "r3", k: "civ", hat: "bowler", x: 480, act: "read", paper: true }
          ],
          beats: [
            { who: "nar", say: ["The warring countries censored news of the sickness to protect morale. Neutral Spain did not, and its newspapers reported the epidemic freely.",
              "Savaşan ülkeler moral bozulmasın diye hastalık haberlerini sansürledi. Tarafsız İspanya ise sansür uygulamadı; gazeteleri salgını serbestçe yazdı."] },
            { who: "nar", say: ["So the world called it the 'Spanish flu', although it had not started in Spain. In Ottoman Turkish it became the 'Spanish cold', İspanyol nezlesi.",
              "Böylece dünya ona 'İspanyol gribi' dedi; oysa hastalık İspanya'da başlamamıştı. Osmanlı Türkçesinde de 'İspanyol nezlesi' diye anıldı."] },
            { who: "nar", say: ["Among those who fell ill that summer was Mustafa Kemal Pasha, on sick leave in Vienna and Karlsbad. He caught influenza in Vienna.",
              "O yaz hastalananlar arasında, tedavi için Viyana ve Karlsbad'da bulunan Mustafa Kemal Paşa da vardı. Viyana'da gribe yakalandı."] }
          ]
        },
        {
          set: "hall", mood: "night", cam: { m: "pull", k0: 1.12 },
          where: ["Autumn 1918", "1918 sonbaharı"],
          o: { kind: "hospital" },
          cast: [{ id: "n3", k: "nurse", x: 800, act: "stand" }, { id: "n4", k: "nurse", x: 1150, face: -1, act: "bow" }],
          beats: [
            { who: "nar", say: ["In the autumn a second wave came, far deadlier than the first. It killed young adults above all, often within days, through pneumonia.",
              "Sonbaharda ilkinden çok daha ölümcül ikinci bir dalga geldi. En çok genç yetişkinleri, çoğu zaman birkaç gün içinde, zatürreeyle öldürdü."] },
            { who: "nar", say: ["By 1920 the pandemic had killed at least 17 million people, and perhaps 50 million or more. Estimates still vary widely.",
              "1920'ye gelindiğinde salgın en az 17 milyon, belki de 50 milyonu aşkın insanı öldürmüştü. Tahminler hâlâ büyük farklılıklar gösterir."] },
            { who: "nar", say: ["These deaths are counted apart from the war's. But the war, with its crowded camps and ships, helped carry the virus around the world.",
              "Bu ölümler savaş kayıplarından ayrı sayılır. Ama kalabalık ordugâhları ve gemileriyle savaş, virüsün dünyaya yayılmasına yardım etti."] }
          ]
        }
      ]
    }
  ]
});

/* ======================= JUNE 1918 ======================= */
GW.film("1918-06", {
  title: ["Belleau Wood and the Piave", "Belleau Ormanı ve Piave"],
  date: ["June 1918", "Haziran 1918"],
  mood: "dusk",
  poster: [1, 0, 0.55],
  topics: [
    {
      title: ["Belleau Wood", "Belleau Ormanı"],
      when: ["1–26 June 1918", "1–26 Haziran 1918"],
      shots: [
        {
          set: "map", mood: "amber", cam: { m: "push", at: "belleau", k1: 1.16 },
          o: { view: [2.2, 4.6, 48.7, 49.6], title: ["Belleau Wood", "Belleau Ormanı"], sub: ["June 1918", "Haziran 1918"],
            places: ["belleau", "chateauthierry", "soissons", "reims"],
            fronts: [{ key: "wf1918", side: "e", at: [0.02, 0.22] }], rings: [{ at: "belleau", t: 0.3, r: 30 }],
            pins: [{ at: "chateauthierry", side: "e", t: 0.45 }] },
          beats: [
            { who: "nar", say: ["West of Château-Thierry lay Belleau Wood, a patch of trees and boulders. Early in June the US 2nd Division, including a brigade of Marines, went into the line there.",
              "Château-Thierry'nin batısında, ağaçlık ve kayalık bir alan olan Belleau Ormanı uzanıyordu. Haziran başında, bir deniz piyadesi tugayını da içeren ABD 2. Tümeni burada cepheye girdi."] },
            { who: "nar", say: ["Their task was to help stop the German advance towards Paris, and then to drive the Germans out of the wood.",
              "Görevleri, Almanların Paris'e doğru ilerleyişini durdurmaya yardım etmek, sonra da onları ormandan atmaktı."] },
            { who: "nar", say: ["The division had one brigade of army infantry and one of Marines, America's naval infantry. For the Marines this was their first great battle in France.",
              "Tümende bir kara ordusu piyade tugayı ve bir deniz piyadesi tugayı vardı. Amerika'nın deniz piyadeleri için bu, Fransa'daki ilk büyük muharebeydi."] }
          ]
        },
        {
          set: "field", mood: "day", cam: { m: "panR", hand: 1 },
          where: ["Hill 142 and Belleau Wood · 6 June 1918", "142 Tepesi ve Belleau Ormanı · 6 Haziran 1918"],
          o: { bursts: 3, every: 1900, wire: false, trees: "poplar" },
          cast: [
            { id: "m1", k: "soldier", side: "us", act: "charge", move: [120, 1060, 0.1, 0.8] },
            { id: "m2", k: "soldier", side: "us", act: "charge", move: [-60, 900, 0.13, 0.84] },
            { id: "m3", k: "soldier", side: "us", act: "charge", move: [-250, 720, 0.16, 0.88] },
            { id: "m4", k: "officer", side: "us", hat: "brodie", act: "run", move: [-420, 560, 0.2, 0.9] }
          ],
          beats: [
            { who: "nar", say: ["On 6 June the Marines attacked across open wheat fields towards Hill 142 and the wood. German machine-gunners cut them down in rows.",
              "6 Haziran'da deniz piyadeleri açık buğday tarlalarından geçerek 142 Tepesi'ne ve ormana saldırdı. Alman makineli tüfekçiler onları sıra sıra biçti."],
              cue: "+4 boom:700:770:1:1 m2:fall shake:6 +6 boom:420:780:0.9:1 m3:fall" },
            { who: "nar", say: ["It was the bloodiest day in the history of the Marine Corps up to that time. Yet by nightfall the Marines had a foothold in the wood.",
              "Bu, o güne kadar Deniz Piyadeleri tarihinin en kanlı günüydü. Yine de akşama kadar deniz piyadeleri ormanda tutunmayı başardı."] }
          ]
        },
        {
          set: "forest", mood: "dusk", cam: { m: "push", k1: 1.12, hand: 0.6 }, fx: "fog",
          where: ["Belleau Wood · June 1918", "Belleau Ormanı · Haziran 1918"],
          o: { shattered: true },
          cast: [
            { id: "w1", k: "soldier", side: "us", x: 420, act: "aim" }, { id: "w2", k: "soldier", side: "us", x: 640, act: "crouch" },
            { id: "w3", k: "soldier", side: "de", yr: 1918, x: 1180, face: -1, act: "aim" }
          ],
          beats: [
            { who: "nar", say: ["For three weeks they fought from tree to tree and rock to rock, often at close quarters, through gas and shellfire.",
              "Üç hafta boyunca ağaçtan ağaca, kayadan kayaya, çoğu zaman göğüs göğüse, gaz ve top ateşi altında çarpıştılar."],
              cue: "+3 boom:900:740:0.9:0.9 +5 w2:charge:1000" },
            { who: "frenchwo", q: "doc", src: "French War Office, official evening report, 11 Jun 1918 (Bisbee Daily Review, 12 Jun 1918)",
              say: ["American troops brilliantly carried Belleau Wood this morning, taking 300 prisoners.",
                "Amerikan birlikleri bu sabah parlak bir saldırıyla Belleau Ormanı'nı ele geçirdi ve 300 esir aldı."] },
            { who: "nar", say: ["That report of 11 June was premature. The fighting went on for two more weeks, until the wood was finally cleared on 26 June.",
              "11 Haziran tarihli bu rapor erkendi. Çarpışmalar iki hafta daha sürdü; orman ancak 26 Haziran'da tamamen temizlendi."] },
            { who: "nar", say: ["The French later renamed it the 'Wood of the Marine Brigade'. The Americans had paid for it with thousands of casualties.",
              "Fransızlar ormanın adını sonradan 'Deniz Piyadesi Tugayı Ormanı' olarak değiştirdi. Amerikalılar bu orman için binlerce kayıp vermişti."] }
          ]
        },
        {
          set: "street", mood: "day", cam: { m: "push", k1: 1.1 },
          where: ["An American city · summer 1918", "Bir Amerikan şehri · 1918 yazı"],
          o: { vista: "clock", lit: 0.15, banners: "#8f2a22" },
          cast: [
            { id: "boy", k: "child", x: 760, act: "wave" }, { id: "c1", k: "civ", hat: "boater", x: 980, face: -1, act: "read", paper: true },
            { id: "c2", k: "woman", x: 1130, face: -1 }, { id: "c3", k: "civ", hat: "bowler", x: 520, act: "read", paper: true }
          ],
          beats: [
            { who: "nar", say: ["A famous story says the Germans called the Marines 'Teufelshunde', 'devil dogs'. No German source for it has been found; it is best treated as a legend.",
              "Ünlü bir hikâyeye göre Almanlar deniz piyadelerine 'Teufelshunde', yani 'şeytan köpekleri' diyordu. Buna dair hiçbir Alman kaynağı bulunamamıştır; bir efsane saymak en doğrusudur."] },
            { who: "nar", say: ["What is certain is that by August 1918 American newspapers were proudly calling the Marines 'Devil Dogs'.",
              "Kesin olan şu: Ağustos 1918'de Amerikan gazeteleri deniz piyadelerinden gururla 'Şeytan Köpekleri' diye söz ediyordu."] },
            { who: "nar", say: ["Belleau Wood became a legend in America. Like many legends, it gathered famous words that cannot be traced to any reliable source.",
              "Belleau Ormanı Amerika'da bir efsaneye dönüştü. Pek çok efsane gibi o da hiçbir güvenilir kaynağa dayandırılamayan ünlü sözlerle süslendi."] }
          ]
        }
      ]
    },
    {
      title: ["The Piave", "Piave Muharebesi"],
      when: ["10–23 June 1918", "10–23 Haziran 1918"],
      shots: [
        {
          set: "sea", mood: "night", cam: { m: "push", at: [820, 690], k1: 1.12 },
          where: ["Off the Dalmatian islands · dawn, 10 June 1918", "Dalmaçya adaları açıkları · 10 Haziran 1918, şafak"],
          o: { coast: "left", clouds: 5 },
          cast: [
            { id: "szent", k: "ship", ship: "dread", x: 820, y: 712, s: 0.85, depth: 0.9, clip: 716, sinkDur: 22000, sinkDir: 1, move: [760, 860, 0, 0.3] },
            { id: "teg", k: "ship", ship: "dread", x: 1300, y: 672, s: 0.5, depth: 0.7, move: [1260, 1340, 0, 0.4] },
            { id: "mas1", k: "ship", ship: "destroyer", x: -200, y: 770, s: 0.35, move: [-200, 1900, 0.08, 0.5] },
            { id: "mas2", k: "ship", ship: "destroyer", x: -420, y: 786, s: 0.32, move: [-420, 1700, 0.1, 0.52] }
          ],
          beats: [
            { who: "nar", say: ["Before dawn on 10 June, two small Italian torpedo boats surprised an Austro-Hungarian squadron off the Dalmatian islands.",
              "10 Haziran'da şafaktan önce iki küçük İtalyan torpido botu, Dalmaçya adaları açıklarında bir Avusturya-Macaristan filosunu gafil avladı."] },
            { who: "nar", say: ["Their torpedoes sank the dreadnought Szent István. Her slow capsizing was filmed from a nearby ship, and the images became famous.",
              "Torpidoları Szent István drednotunu batırdı. Geminin ağır ağır alabora oluşu yakındaki bir gemiden filme alındı; bu görüntüler ünlendi."],
              cue: "+1 boom:760:716:1.2:0.9:w shake:5 +2.4 boom:880:718:1.1:0.9:w +3.5 szent:sink" },
            { who: "nar", say: ["The Austro-Hungarian fleet had sailed to strike at the Allied barrage in the Straits of Otranto. After this loss it turned back to port.",
              "Avusturya-Macaristan donanması, Otranto Boğazı'ndaki müttefik ablukasına saldırmak için yola çıkmıştı. Bu kayıptan sonra limana geri döndü."] }
          ]
        },
        {
          set: "map", mood: "amber", cam: { m: "push", at: "piave", k1: 1.12 },
          o: { view: [10.6, 13.5, 45.2, 46.55], title: ["The Piave, June 1918", "Piave, Haziran 1918"], sub: ["The last Austro-Hungarian offensive", "Son Avusturya-Macaristan taarruzu"],
            places: ["piave", "grappa", "asiago", "venice", "trento", "vittorio"],
            fronts: [{ key: "piave1917", side: "e", at: [0.02, 0.2] }],
            arrows: [{ from: [45.9, 12.55], to: [45.72, 12.25], side: "c", at: [0.3, 0.6] }, { from: [46.0, 11.55], to: [45.8, 11.6], side: "c", at: [0.35, 0.62] },
              { from: [45.95, 12.0], to: [45.82, 11.95], side: "c", at: [0.38, 0.64] }] },
          beats: [
            { who: "nar", say: ["On 15 June Austria-Hungary launched what would be its last great offensive, along the River Piave and in the mountains to the north.",
              "15 Haziran'da Avusturya-Macaristan, son büyük taarruzu olacak saldırısını Piave Nehri boyunca ve kuzeydeki dağlarda başlattı."] },
            { who: "nar", say: ["Its soldiers were hungry and poorly equipped. The Italians, rebuilt after Caporetto and supported by British and French divisions, were waiting.",
              "Askerleri aç ve donanımsızdı. Caporetto'dan sonra yeniden toparlanan ve İngiliz, Fransız tümenlerince desteklenen İtalyanlar ise onları bekliyordu."] },
            { who: "nar", say: ["Its generals could not agree on a single plan, so the attack was split between the mountains and the river, and it was strong nowhere.",
              "Generalleri tek bir plan üzerinde anlaşamadı; bu yüzden taarruz dağlarla nehir arasında bölündü ve hiçbir yerde yeterince güçlü olamadı."] }
          ]
        },
        {
          set: "river", mood: "dawn", cam: { m: "panL", hand: 0.8 },
          where: ["The Piave · 15–23 June 1918", "Piave · 15–23 Haziran 1918"],
          o: { trees: true },
          cast: [
            { id: "b1", k: "boat", x: 1500, y: 700, s: 0.9, depth: 0.8, face: -1, helmets: true, move: [1500, 700, 0.05, 0.6] },
            { id: "b2", k: "boat", x: 1750, y: 735, s: 1, depth: 0.85, face: -1, helmets: true, move: [1750, 950, 0.08, 0.64] },
            { id: "i1", k: "soldier", side: "it", yr: 1918, x: 300, act: "aim" }, { id: "i2", k: "soldier", side: "it", yr: 1918, x: 470, act: "aim" },
            { id: "gun", k: "gun", x: 150, s: 1, depth: 0.95, elev: 0.25 }
          ],
          beats: [
            { who: "nar", say: ["The attackers crossed the river and dug in on the far bank. Then the Piave rose in flood and swept away many of their bridges.",
              "Saldıranlar nehri geçip karşı kıyıda tutundu. Sonra Piave taştı ve köprülerinin çoğunu sürükleyip götürdü."],
              cue: "gun:fire +2 boom:1100:710:1:0.8:w +4.5 boom:860:730:1.1:0.85:w" },
            { who: "nar", say: ["Cut off from their supplies, pounded by guns and aircraft, they clung to the right bank for eight days.",
              "İkmallerinden kopan, toplar ve uçaklarca dövülen bu birlikler sekiz gün boyunca nehrin sağ kıyısına tutundu."], cue: "i1:aim +2 boom:640:720:0.9:0.8:w" },
            { who: "nar", say: ["For Italy, holding the Piave wiped away much of the shame of Caporetto. Its soldiers now fought with a new confidence.",
              "İtalya için Piave'yi tutmak, Caporetto'nun utancını büyük ölçüde sildi. Askerleri artık yeni bir özgüvenle savaşıyordu."] }
          ]
        },
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [700, 560], k1: 1.12 },
          where: ["Italian Supreme Command · 24 June 1918", "İtalyan Başkomutanlığı · 24 Haziran 1918"],
          o: { kind: "tent", outside: "none" },
          cast: [
            { id: "diaz", k: "officer", side: "it", x: 620, act: "read", paper: true, mus: "brush" },
            { id: "aide", k: "officer", side: "it", x: 1000, face: -1, act: "attention" }
          ],
          beats: [
            { who: "diaz", q: "doc", src: "Diaz, message cabled 24 Jun 1918, English cable translation (Bisbee Daily Review, 25 Jun 1918); Italian original not checked",
              say: ["Yesterday we obtained a great victory… the enemy, after having desperately clung for eight days at the cost of appalling losses to the right bank of the Piave,",
                "Dün büyük bir zafer kazandık… Düşman, korkunç kayıplar pahasına sekiz gün boyunca Piave'nin sağ kıyısına umutsuzca tutunduktan sonra,"] },
            { who: "diaz", q: "doc", src: "Diaz, message cabled 24 Jun 1918 (Bisbee Daily Review, 25 Jun 1918)",
              say: ["on the night of the 23rd began to retreat to the left bank under our terrific fire.",
                "23'ü gecesi müthiş ateşimiz altında sol kıyıya çekilmeye başladı."] },
            { who: "nar", say: ["Diaz claimed more than 40,000 prisoners. Historians' estimates of the Austro-Hungarian losses vary, but that army never recovered.",
              "Diaz 40.000'i aşkın esir alındığını açıkladı. Tarihçilerin Avusturya-Macaristan kayıpları için verdiği tahminler farklıdır; ama o ordu bir daha toparlanamadı."] },
            { who: "nar", say: ["For the Habsburg monarchy the Piave was the beginning of the end. Its peoples were losing faith in the war and in the dynasty.",
              "Habsburg monarşisi için Piave sonun başlangıcıydı. Halkları hem savaşa hem de hanedana olan inancını yitiriyordu."] }
          ]
        }
      ]
    },
    {
      title: ["The Army of Islam Marches on Baku", "Kafkas İslam Ordusu Bakü Yolunda"],
      when: ["June 1918", "Haziran 1918"],
      shots: [
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [620, 560], k1: 1.12 },
          where: ["Batum · 4 June 1918", "Batum · 4 Haziran 1918"],
          o: { kind: "club", windows: 3, props: [{ k: "table", x: 640, w: 520, cloth: true, papers: 4, front: true }] },
          cast: [
            { id: "otm", k: "minister", side: "tr", mus: "brush", x: 560, act: "sit" },
            { id: "d1", k: "civ", hat: "bare", mus: "walrus", x: 1010, face: -1 },
            { id: "d2", k: "civ", hat: "bowler", x: 1120, face: -1 },
            { id: "d3", k: "civ", hat: "fez", mus: "brush", x: 1230, face: -1 },
            { id: "d4", k: "pasha", x: 1350, face: -1 }
          ],
          beats: [
            { who: "nar", say: ["On 4 June, at Batum, the Ottoman Empire signed peace treaties with Georgia and Armenia, and a separate treaty with Azerbaijan.",
              "4 Haziran'da Batum'da Osmanlı Devleti, Gürcistan ve Ermenistan ile barış antlaşmaları, Azerbaycan ile de ayrı bir antlaşma imzaladı."], cue: "+3 otm:sign" },
            { who: "nar", say: ["Armenia was left with a small, landlocked territory around Erivan, and Georgia had to give up land in the south. It was the high-water mark of Ottoman power in the Caucasus.",
              "Ermenistan'a Erivan çevresinde denize kıyısı olmayan küçük bir toprak kaldı; Gürcistan da güneyde toprak bırakmak zorunda kaldı. Bu, Osmanlı gücünün Kafkasya'daki en yüksek noktasıydı."], cue: "otm:sit" }
          ]
        },
        {
          set: "map", mood: "amber", cam: { m: "push", at: "baku", k1: 1.12 },
          o: { view: [40.4, 50.6, 38.3, 42.6], title: ["The road to Baku", "Bakü yolu"], sub: ["Summer 1918", "1918 yazı"],
            places: ["tiflis", "baku", "batum", "erivan"],
            pins: [{ at: [40.68, 46.36], side: "c", t: 0.15, label: ["Gence", "Gence"] }, { at: [42.15, 41.67], side: "c", t: 0.7, label: ["Poti: Germans", "Poti: Almanlar"] }],
            arrows: [{ from: [40.68, 46.36], to: [40.5, 49.4], side: "c", at: [0.35, 0.65], w: 30 }],
            rings: [{ at: "baku", t: 0.6, r: 36 }] },
          beats: [
            { who: "nar", say: ["Enver Pasha formed a new force to answer Azerbaijan's call: the Caucasian Army of Islam, under his brother Nuri Pasha.",
              "Enver Paşa, Azerbaycan'ın çağrısına cevap vermek için yeni bir kuvvet kurdu: kardeşi Nuri Paşa komutasındaki Kafkas İslam Ordusu."] },
            { who: "nar", say: ["Its core was an Ottoman division, joined by Azerbaijani volunteers. Its goal was Baku, the oil city on the Caspian, held by the Bolshevik-led Baku Commune.",
              "Çekirdeğini bir Osmanlı tümeni oluşturuyor, Azerbaycanlı gönüllüler ona katılıyordu. Hedefi, Hazar kıyısındaki petrol şehri Bakü'ydü; şehir Bolşeviklerin yönettiği Bakü Komünü'nün elindeydi."] },
            { who: "nar", say: ["Germany wanted Baku's oil too. It had sent troops to Georgia, and it bargained with Moscow to keep the Ottomans out.",
              "Almanya da Bakü petrolünü istiyordu. Gürcistan'a asker göndermişti; Osmanlıları uzak tutmak için Moskova ile pazarlık ediyordu."] },
            { who: "nar", say: ["Azerbaijanis spoke a Turkic language close to Anatolian Turkish, although most of them were Shia rather than Sunni Muslims.",
              "Azerbaycanlılar Anadolu Türkçesine yakın bir Türk dili konuşuyordu; ama çoğunluğu Sünni değil, Şii Müslümandı."] }
          ]
        },
        {
          set: "road", mood: "dusk", cam: { m: "panR", k: 1.06 },
          where: ["Azerbaijan · June 1918", "Azerbaycan · Haziran 1918"],
          o: { hills: true, n: 20, rifles: true },
          cast: [
            { id: "t1", k: "soldier", side: "tr", x: 200, move: [200, 900, 0.05, 0.95], act: "march" },
            { id: "t2", k: "soldier", side: "tr", x: 60, move: [60, 760, 0.07, 0.97], act: "march" },
            { id: "v1", k: "civ", hat: "papakha", rifle: true, x: 360, move: [360, 1060, 0.04, 0.94], act: "walk" },
            { id: "np", k: "horse", hat: "kalpak", x: -250, s: 1, move: [-250, 560, 0.02, 0.9] }
          ],
          beats: [
            { who: "nar", say: ["The allies had become rivals. Ottoman and German officers quarrelled bitterly over railways, oil and who would control the Caucasus.",
              "Müttefikler rakibe dönüşmüştü. Osmanlı ve Alman subayları demiryolları, petrol ve Kafkasya'ya kimin hâkim olacağı konusunda sert biçimde çekişiyordu."] },
            { who: "nar", say: ["At the end of June the Army of Islam defeated the Baku Soviet's troops near Göyçay, and the road to Baku began to open.",
              "Haziran sonunda Kafkas İslam Ordusu, Göyçay yakınlarında Bakü Sovyeti'nin kuvvetlerini yendi ve Bakü yolu açılmaya başladı."] },
            { who: "nar", say: ["For Azerbaijanis the campaign meant national survival, and the memory of the March Days hung over it. For Baku's Armenians it brought mortal fear.",
              "Azerbaycanlılar için bu sefer ulusal varlık demekti ve Mart Olayları'nın hatırası üzerinde asılıydı. Bakü Ermenileri içinse ölümcül bir korku getirdi."] }
          ]
        },
        {
          set: "map", mood: "amber", cam: { m: "pull", k0: 1.1 },
          o: { view: "mideast", title: ["Two directions", "İki yön"], sub: ["Ottoman fronts, summer 1918", "Osmanlı cepheleri, 1918 yazı"],
            places: ["istanbul", "baku", "nablus", "baghdad", "aleppo", "damascus"],
            rings: [{ at: "baku", t: 0.1, r: 34 }, { at: "nablus", t: 0.45, r: 30 }],
            fronts: [{ key: "sharon1918", side: "c", at: [0.4, 0.55] }] },
          beats: [
            { who: "nar", say: ["Meanwhile, far to the south, the Ottoman armies in Palestine and Mesopotamia were short of men, food and guns.",
              "Bu arada çok güneyde, Filistin'deki ve Irak'taki Osmanlı orduları asker, yiyecek ve top sıkıntısı çekiyordu."] },
            { who: "nar", say: ["In Palestine the Ottoman line still held, from the coast north of Jaffa to the Jordan. But it faced a British army far stronger in men, guns and aircraft.",
              "Filistin'de Osmanlı hattı, Yafa'nın kuzeyindeki kıyıdan Ürdün Nehri'ne kadar hâlâ dayanıyordu. Ama asker, top ve uçak bakımından çok daha güçlü bir İngiliz ordusuyla karşı karşıyaydı."] },
            { who: "nar", say: ["Critics then and since have asked whether the drive to the Caspian cost the empire troops it needed to defend Syria.",
              "O günden bu yana eleştirmenler, Hazar'a yönelik bu atılımın imparatorluğa Suriye'yi savunmak için gereken birliklere mal olup olmadığını sorar."] }
          ]
        }
      ]
    }
  ]
});

/* ======================= JULY 1918 ======================= */
GW.film("1918-07", {
  title: ["The Tide Turns", "Rüzgâr Dönüyor"],
  date: ["July 1918", "Temmuz 1918"],
  mood: "dawn",
  poster: [0, 3, 0.5],
  topics: [
    {
      title: ["The Second Marne", "İkinci Marne Muharebesi"],
      when: ["4–24 July 1918", "4–24 Temmuz 1918"],
      shots: [
        {
          set: "field", mood: "dawn", cam: { m: "panR", hand: 0.8 },
          where: ["Hamel, near the Somme · 4 July 1918", "Somme yakınlarında Hamel · 4 Temmuz 1918"],
          o: { bursts: 2, every: 2400, town: "village" },
          cast: [
            { id: "tk", k: "tank", x: 150, y: 765, s: 0.8, depth: 0.88, move: [150, 900, 0.05, 0.9] },
            { id: "a1", k: "soldier", side: "au", hat: "brodie", act: "charge", move: [60, 1000, 0.1, 0.82] },
            { id: "a2", k: "soldier", side: "au", hat: "brodie", act: "charge", move: [-120, 830, 0.13, 0.85] },
            { id: "us1", k: "soldier", side: "us", act: "charge", move: [-300, 660, 0.16, 0.88] }
          ],
          beats: [
            { who: "nar", say: ["On 4 July, American Independence Day, Australian troops attacked the village of Hamel near the Somme, together with American detachments and tanks.",
              "4 Temmuz'da, Amerika'nın Bağımsızlık Günü'nde, Avustralyalı birlikler Amerikan müfrezeleri ve tanklarla birlikte Somme yakınlarındaki Hamel köyüne saldırdı."] },
            { who: "haigFM", q: "doc", src: "Haig's report on Hamel, 4 Jul 1918 (Bisbee Daily Review, 5 Jul 1918)",
              say: ["The operation this morning south of the Somme was completely successful. It was carried out by Australian troops assisted by some detachments of American infantry and supported by tanks.",
                "Bu sabah Somme'un güneyindeki harekât tam bir başarıyla sonuçlandı. Harekâtı, bazı Amerikan piyade müfrezelerinin yardımıyla ve tankların desteğinde Avustralyalı birlikler yaptı."] },
            { who: "nar", q: "para", src: "John Monash, The Australian Victories in France in 1918 (1920); only the phrase 'a score for an orchestral composition' is verified",
              say: ["The Australian commander, General John Monash, planned every detail. He later compared a battle plan to 'a score for an orchestral composition'.",
                "Avustralya kolordusunun komutanı General John Monash her ayrıntıyı planlamıştı. Sonradan bir savaş planını 'orkestra için yazılmış bir partisyona' benzetecekti."] }
          ]
        },
        {
          set: "map", mood: "amber", cam: { m: "push", at: "reims", k1: 1.1 },
          o: { view: "marne", title: ["The Second Marne", "İkinci Marne"], sub: ["15–18 July 1918", "15–18 Temmuz 1918"],
            places: ["reims", "soissons", "chateauthierry", "paris", "chemin"],
            fronts: [{ key: "wf1918", side: "e", at: [0.02, 0.15] }],
            arrows: [{ from: [49.2, 3.7], to: [48.98, 3.72], side: "c", at: [0.2, 0.42] }, { from: [49.25, 4.35], to: [49.08, 4.4], side: "c", at: [0.25, 0.45] },
              { from: [49.25, 3.05], to: [49.3, 3.45], side: "e", at: [0.7, 0.92], w: 30 }] },
          beats: [
            { who: "nar", say: ["On 15 July Ludendorff attacked again, on both sides of Reims. The Germans called it the Friedensturm, the 'peace offensive': one last blow to force an end.",
              "15 Temmuz'da Ludendorff, Reims'in iki yanında yeniden saldırdı. Almanlar buna 'Friedensturm', yani 'barış hücumu' diyordu: savaşı bitirmeye zorlayacak son bir darbe."] },
            { who: "nar", say: ["This time the French knew it was coming. East of Reims they left their front line almost empty, and the German bombardment fell on nothing.",
              "Bu kez Fransızlar saldırının geleceğini biliyordu. Reims'in doğusunda ön hatlarını neredeyse boş bıraktılar; Alman topçusu boş mevzileri dövdü."] },
            { who: "nar", say: ["Ludendorff still meant to strike the British in Flanders afterwards. Once more, the attack on the Marne was supposed to pull the French reserves away.",
              "Ludendorff hâlâ ardından Flandre'da İngilizlere vurmayı düşünüyordu. Marne saldırısı bir kez daha Fransız yedeklerini oradan uzaklaştırmak içindi."] }
          ]
        },
        {
          set: "river", mood: "night", cam: { m: "panL", hand: 0.8 },
          where: ["The Marne · night of 14–15 July 1918", "Marne · 14–15 Temmuz 1918 gecesi"],
          o: { town: "village", trees: true },
          cast: [
            { id: "b1", k: "boat", x: -150, y: 705, s: 0.9, depth: 0.8, helmets: true, move: [-150, 800, 0.05, 0.6] },
            { id: "b2", k: "boat", x: -420, y: 740, s: 1, depth: 0.85, helmets: true, move: [-420, 600, 0.1, 0.66] }
          ],
          beats: [
            { who: "nar", say: ["West of Reims the Germans crossed the Marne in boats and on pontoon bridges, under a storm of Allied shells and air attacks.",
              "Reims'in batısında Almanlar, müttefik top ateşi ve hava saldırıları altında sandallarla ve duba köprülerle Marne'ı geçti."],
              cue: "+2 boom:600:700:1:0.8:w flash:0.3 +4 boom:950:730:1.1:0.85:w +6.5 boom:380:720:0.9:0.8:w" },
            { who: "nar", say: ["They won a bridgehead a few kilometres deep, but could go no further. Within three days the offensive had failed.",
              "Birkaç kilometre derinliğinde bir köprübaşı kazandılar ama daha ileri gidemediler. Üç gün içinde taarruz başarısız olmuştu."] },
            { who: "nar", say: ["Allied aircraft bombed the bridges again and again. The German troops on the south bank now had the river at their backs.",
              "Müttefik uçakları köprüleri defalarca bombaladı. Güney kıyıdaki Alman birliklerinin artık arkasında nehir vardı."] }
          ]
        },
        {
          set: "field", mood: "dawn", cam: { m: "panR", hand: 1 }, fx: "fog",
          where: ["Near Soissons · 18 July 1918", "Soissons yakınları · 18 Temmuz 1918"],
          o: { bursts: 3, every: 2000, trees: "poplar" },
          cast: [
            { id: "t1", k: "tank", x: 100, y: 760, s: 0.7, depth: 0.85, move: [100, 950, 0.05, 0.95] },
            { id: "t2", k: "tank", x: -250, y: 780, s: 0.75, depth: 0.9, move: [-250, 650, 0.08, 0.95] },
            { id: "f1", k: "soldier", side: "fr", yr: 1918, act: "charge", move: [0, 1100, 0.12, 0.85] },
            { id: "f2", k: "soldier", side: "us", act: "charge", move: [-200, 900, 0.15, 0.88] }
          ],
          beats: [
            { who: "nar", say: ["On 18 July Foch struck back. French and American divisions, with hundreds of light tanks, hit the German flank near Soissons without a long bombardment.",
              "18 Temmuz'da Foch karşı saldırıya geçti. Fransız ve Amerikan tümenleri, yüzlerce hafif tankla, uzun bir top hazırlığı yapmadan Soissons yakınlarında Alman yanını vurdu."] },
            { who: "nar", say: ["The surprise was complete. The Germans had to fall back from the Marne, and they would never again attack in the west.",
              "Baskın tam başarılı oldu. Almanlar Marne'dan geri çekilmek zorunda kaldı; batıda bir daha asla taarruz edemeyeceklerdi."] },
            { who: "nar", say: ["Fresh American divisions were now arriving every week. On 24 July Foch told the Allied commanders that the time had come to attack everywhere.",
              "Taze Amerikan tümenleri artık her hafta geliyordu. 24 Temmuz'da Foch, müttefik komutanlarına her yerde taarruza geçme zamanının geldiğini söyledi."] }
          ]
        }
      ]
    },
    {
      title: ["The Romanovs", "Romanovlar"],
      when: ["Yekaterinburg, 16–17 July 1918", "Yekaterinburg, 16–17 Temmuz 1918"],
      shots: [
        {
          set: "map", mood: "amber", cam: { m: "push", at: "moscow", k1: 1.08 },
          o: { view: "russia", title: ["Russia, summer 1918", "Rusya, 1918 yazı"], sub: ["The civil war begins", "İç savaş başlıyor"],
            places: ["moscow", "petrograd", "kiev"],
            notes: [{ at: [57.6, 42.2], t: 0.15, dx: 10, dy: -20, text: ["Yekaterinburg: 1,400 km east →", "Yekaterinburg: 1.400 km doğuda →"] },
              { at: [53.6, 42.8], t: 0.5, dx: 10, dy: 10, text: ["Czechoslovak Legion →", "Çekoslovak Lejyonu →"] }],
            rings: [{ at: "moscow", t: 0.08, r: 30 }] },
          beats: [
            { who: "nar", say: ["Nicholas II had abdicated in March 1917. The family was held first near Petrograd, then sent to Tobolsk in Siberia.",
              "II. Nikola Mart 1917'de tahttan çekilmişti. Aile önce Petrograd yakınlarında tutuldu, sonra Sibirya'daki Tobolsk'a gönderildi."] },
            { who: "nar", say: ["In the spring of 1918 the Bolsheviks moved them to Yekaterinburg, in the Urals, a city firmly under Bolshevik control.",
              "1918 ilkbaharında Bolşevikler onları, tamamen kendi denetimlerindeki Ural şehri Yekaterinburg'a götürdü."] },
            { who: "nar", say: ["Russia was sliding into civil war. The Czechoslovak Legion, made up of former prisoners of war, had risen against the Bolsheviks along the Trans-Siberian Railway.",
              "Rusya bir iç savaşa sürükleniyordu. Eski savaş esirlerinden oluşan Çekoslovak Lejyonu, Trans-Sibirya Demiryolu boyunca Bolşeviklere karşı ayaklanmıştı."] },
            { who: "nar", say: ["By July, anti-Bolshevik forces were closing in on Yekaterinburg. The Bolsheviks were determined that the family should not be freed.",
              "Temmuza gelindiğinde Bolşevik karşıtı kuvvetler Yekaterinburg'a yaklaşıyordu. Bolşevikler ailenin kurtarılmasına izin vermemeye kararlıydı."] }
          ]
        },
        {
          set: "hall", mood: "night", cam: { m: "push", at: [760, 560], k1: 1.1 },
          where: ["Yekaterinburg · the Ipatiev House", "Yekaterinburg · İpatiyev Evi"],
          o: { kind: "palace", plain: true, carpet: false, windows: 2, chandeliers: [[800, 150, 0.5]] },
          cast: [
            { id: "nicholas", k: "tsar", x: 520 }, { id: "alix", k: "woman", col: "#4a4540", x: 640 },
            { id: "alexei", k: "child", x: 740 }, { id: "d1", k: "woman", hat: "bun", x: 840 }, { id: "d2", k: "woman", hat: "bun", x: 930 },
            { id: "gd", k: "soldier", side: "ru", x: 1260, face: -1, act: "attention" }
          ],
          beats: [
            { who: "nar", say: ["The family was held in the house of a merchant named Ipatiev, which the guards called the 'House of Special Purpose'.",
              "Aile, muhafızların 'Özel Amaçlı Ev' dediği, İpatiyev adlı bir tüccarın evinde tutuluyordu."] },
            { who: "nar", say: ["There were five children: Olga, Tatiana, Maria and Anastasia, and the heir, Alexei, who suffered from haemophilia.",
              "Beş çocuk vardı: Olga, Tatyana, Mariya, Anastasya ve hemofili hastası veliaht Aleksey."] },
            { who: "nar", say: ["Shortly after midnight on the night of 16–17 July, the family and four of their servants were woken and taken down to a basement room.",
              "16'yı 17 Temmuz'a bağlayan gece, gece yarısından kısa süre sonra aile ve dört hizmetkârı uyandırılıp bodrumdaki bir odaya indirildi."] }
          ]
        },
        {
          set: "hall", mood: "night", cam: { m: "push", at: [700, 560], k1: 1.08 },
          where: ["The basement · night of 16–17 July", "Bodrum · 16–17 Temmuz gecesi"],
          o: { kind: "cellar", bulb: true },
          cast: [
            { id: "nicholas", k: "tsar", x: 470, t1: 0.52 }, { id: "alix", k: "woman", col: "#4a4540", x: 590, t1: 0.52 },
            { id: "alexei", k: "child", x: 680, t1: 0.52 }, { id: "d1", k: "woman", hat: "bun", x: 770, t1: 0.52 },
            { id: "d2", k: "woman", hat: "bun", x: 860, t1: 0.52 },
            { id: "g1", k: "soldier", side: "ru", face: -1, move: [1700, 1180, 0.12, 0.3] }, { id: "g2", k: "soldier", side: "ru", face: -1, move: [1850, 1330, 0.14, 0.32] }
          ],
          beats: [
            { who: "nar", say: ["They were told they were being moved for their own safety. Then a squad of guards came into the room.",
              "Kendilerine güvenlikleri için başka bir yere götürülecekleri söylendi. Sonra bir grup muhafız odaya girdi."] },
            { pause: 3600, cue: "+1 flash:0.55 +1.3 flash:0.4 +1.7 flash:0.3" },
            { who: "nar", say: ["Nicholas, Alexandra, their son Alexei, their four daughters and the four servants were shot. Eleven people died.",
              "Nikola, Aleksandra, oğulları Aleksey, dört kızları ve dört hizmetkâr kurşuna dizildi. On bir kişi öldü."] }
          ]
        },
        {
          set: "hall", mood: "day", cam: { m: "pull", k0: 1.1 },
          where: ["London · 24 July 1918", "Londra · 24 Temmuz 1918"],
          o: { kind: "palace", portrait: true, windows: 3 },
          cast: [
            { id: "george", k: "officer", side: "uk", mus: "beard", x: 700, act: "read", paper: true },
            { id: "eq", k: "officer", side: "uk", x: 1060, face: -1, act: "attention" }
          ],
          beats: [
            { who: "nar", say: ["The first Soviet announcement spoke only of the Tsar's execution and hid the fate of his family. Western papers reported his killing a few days later.",
              "İlk Sovyet açıklaması yalnızca Çar'ın idamından söz etti, ailesinin akıbetini gizledi. Batı gazeteleri öldürülüşünü birkaç gün sonra duyurdu."] },
            { who: "nar", say: ["In London, King George V, Nicholas's cousin, ordered four weeks of court mourning. In 1917 a British offer of asylum for the family had been quietly withdrawn.",
              "Londra'da, Nikola'nın kuzeni Kral V. George dört haftalık saray yası ilan etti. 1917'de aileye yapılan İngiliz sığınma teklifi sessizce geri çekilmişti."] },
            { who: "nar", say: ["The killings shocked Europe. The Soviet state kept the full story hidden for decades; the remains were found and identified only in the 1990s and 2000s.",
              "Cinayetler Avrupa'yı sarstı. Sovyet devleti olayın tamamını onlarca yıl gizledi; kalıntılar ancak 1990'larda ve 2000'lerde bulunup kimlikleri belirlendi."] }
          ]
        }
      ]
    },
    {
      title: ["A Sultan Dies", "Bir Padişah Ölüyor"],
      when: ["Istanbul, 3–14 July 1918", "İstanbul, 3–14 Temmuz 1918"],
      shots: [
        {
          set: "skyline", mood: "night", cam: { m: "push", k1: 1.1 },
          where: ["Istanbul · 3 July 1918", "İstanbul · 3 Temmuz 1918"],
          o: { city: "istanbul", harbor: true, occ: "bl" },
          beats: [
            { who: "nar", say: ["In Istanbul, Sultan Mehmed V Reşad died on the night of Wednesday, 3 July 1918. He was 73 and had reigned since 1909.",
              "İstanbul'da Sultan V. Mehmed Reşad, 3 Temmuz 1918 Çarşamba gecesi vefat etti. 73 yaşındaydı ve 1909'dan beri tahttaydı."] },
            { who: "nar", say: ["He had been a gentle and largely powerless ruler. Real power lay with the leaders of the Committee of Union and Progress: Talat, Enver and Cemal.",
              "Yumuşak huylu ve büyük ölçüde yetkisiz bir hükümdardı. Asıl güç İttihat ve Terakki Cemiyeti'nin liderleri Talat, Enver ve Cemal'in elindeydi."] },
            { who: "nar", say: ["He was buried in his own tomb at Eyüp, on the Golden Horn. He was the last Ottoman sultan to die on the throne.",
              "Haliç kıyısındaki Eyüp'te, kendi türbesine defnedildi. Tahttayken ölen son Osmanlı padişahıydı."] }
          ]
        },
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [800, 520], k1: 1.12 },
          where: ["Topkapı Palace · the throne room · 4 July 1918", "Topkapı Sarayı · taht odası · 4 Temmuz 1918"],
          o: { kind: "palace", throne: true, portrait: "fez", windows: 3 },
          cast: [
            { id: "vahdettin", k: "sultan", x: 800 },
            { id: "p1", k: "pasha", x: 520, act: "bow" }, { id: "p2", k: "minister", side: "tr", x: 400 },
            { id: "p3", k: "pasha", x: 1080, face: -1 }, { id: "p4", k: "imam", x: 1210, face: -1 }
          ],
          beats: [
            { who: "nar", say: ["His brother, Mehmed Vahdettin, became Sultan Mehmed VI. On 4 July the dignitaries swore allegiance to him in the throne room of Topkapı Palace.",
              "Kardeşi Mehmed Vahdettin, VI. Mehmed adıyla tahta çıktı. 4 Temmuz'da Topkapı Sarayı'nın taht odasında devlet ileri gelenleri ona biat etti."],
              cue: "+2 p3:bow +3 p2:bow +4 p4:bow" },
            { who: "nar", say: ["Some American papers named the wrong heir, Prince Yusuf İzzeddin. He had died in 1916; the throne passed to the eldest living member of the dynasty.",
              "Bazı Amerikan gazeteleri veliaht olarak yanlışlıkla Şehzade Yusuf İzzeddin'in adını verdi. Oysa o 1916'da ölmüştü; taht hanedanın hayattaki en yaşlı üyesine geçti."] },
            { who: "nar", say: ["Vahdettin was 57. He distrusted the Unionist leaders, and his reign would see the defeat, the armistice and the occupation.",
              "Vahdettin 57 yaşındaydı. İttihatçı liderlere güvenmiyordu; yenilgi, mütareke ve işgal onun saltanatında yaşanacaktı."] },
            { who: "nar", say: ["A few months earlier, as crown prince, he had visited Germany. His companion on that journey was a young general: Mustafa Kemal Pasha.",
              "Birkaç ay önce, veliahtken Almanya'yı ziyaret etmişti. Bu yolculukta yanında genç bir general vardı: Mustafa Kemal Paşa."] }
          ]
        },
        {
          set: "street", mood: "dusk", cam: { m: "push", k1: 1.1 },
          where: ["Istanbul · summer 1918", "İstanbul · 1918 yazı"],
          o: { vista: "mosque", lit: 0.15 },
          cast: [
            { id: "q1", k: "woman", hat: "bun", col: "#2a2624", x: 560 }, { id: "q2", k: "woman", hat: "bun", col: "#2a2624", x: 650, bundle: true },
            { id: "q3", k: "child", x: 720 }, { id: "q4", k: "civ", hat: "fez", x: 820 },
            { id: "q5", k: "soldier", side: "tr", rifle: false, x: 1150, face: -1, act: "limp" }
          ],
          beats: [
            { who: "nar", say: ["The capital the new sultan inherited was hungry and exhausted. Bread was scarce, prices had soared, and almost every family had lost someone.",
              "Yeni padişahın devraldığı başkent aç ve bitkindi. Ekmek kıttı, fiyatlar fırlamıştı ve hemen her aile birini kaybetmişti."] },
            { who: "nar", say: ["Desertion from the army had become a flood, and in many Anatolian villages there were no men left to bring in the harvest.",
              "Ordudan firarlar sel gibi artmıştı; pek çok Anadolu köyünde hasadı kaldıracak erkek kalmamıştı."] }
          ]
        },
        {
          set: "map", mood: "amber", cam: { m: "push", at: "batum", k1: 1.1 },
          o: { view: [38.4, 46.6, 38.7, 42.7], title: ["The Three Sanjaks", "Elviye-i Selâse"], sub: ["The vote of July 1918", "Temmuz 1918 oylaması"],
            places: ["batum", "kars", "ardahan", "tiflis", "erivan"],
            rings: [{ at: "batum", t: 0.15, r: 30 }, { at: "kars", t: 0.2, r: 30 }, { at: "ardahan", t: 0.25, r: 30 }],
            notes: [{ at: "batum", t: 0.3, dx: -290, dy: -50, text: ["Vote in Batum: 14 July", "Batum'da oylama: 14 Temmuz"] }] },
          beats: [
            { who: "nar", say: ["Meanwhile, in the east, the Ottoman authorities held their popular vote in the Three Sanjaks. In Batum it took place on 14 July.",
              "Bu arada doğuda Osmanlı yönetimi Elviye-i Selâse'de halkoylaması yaptı. Batum'daki oylama 14 Temmuz'da gerçekleşti."] },
            { who: "nar", say: ["The official result favoured union with the Ottoman Empire, and it was used to annex the three provinces. Georgia, Armenia and Russia rejected it.",
              "Resmî sonuç Osmanlı Devleti'ne katılma yönündeydi ve üç vilayetin ilhakında kullanıldı. Gürcistan, Ermenistan ve Rusya bu sonucu tanımadı."] },
            { who: "nar", say: ["The provinces would stay Ottoman for only a few months. Under the armistice that autumn, the troops had to withdraw from the Caucasus.",
              "Bu vilayetler yalnızca birkaç ay Osmanlı'da kalacaktı. O sonbahar imzalanan mütareke gereği askerler Kafkasya'dan çekilmek zorunda kaldı."] },
            { who: "nar", say: ["Kars and Ardahan would be recovered by the Turkish national movement in 1920–21. Batum would not; it stayed with Georgia.",
              "Kars ve Ardahan, 1920–21'de Türk millî hareketi tarafından yeniden kazanılacaktı. Batum ise kazanılamadı; Gürcistan'da kaldı."] }
          ]
        }
      ]
    }
  ]
});

/* ======================= AUGUST 1918 ======================= */
GW.film("1918-08", {
  title: ["The Black Day", "Kara Gün"],
  date: ["August 1918", "Ağustos 1918"],
  mood: "dawn",
  poster: [0, 0, 0.55],
  topics: [
    {
      title: ["Amiens", "Amiens Muharebesi"],
      when: ["8–14 August 1918", "8–14 Ağustos 1918"],
      shots: [
        {
          set: "field", mood: "dawn", cam: { m: "panR", hand: 0.9 }, fx: "fog",
          where: ["East of Amiens · dawn, 8 August 1918", "Amiens'in doğusu · 8 Ağustos 1918, şafak"],
          o: { bursts: 3, every: 2100, trees: "poplar" },
          cast: [
            { id: "t1", k: "tank", x: 120, y: 765, s: 0.8, depth: 0.88, move: [120, 980, 0.04, 0.95] },
            { id: "t2", k: "tank", x: -300, y: 785, s: 0.7, depth: 0.82, move: [-300, 640, 0.07, 0.95] },
            { id: "c1", k: "soldier", side: "uk", yr: 1918, col: "#6f6440", act: "charge", move: [0, 1080, 0.1, 0.86] },
            { id: "a1", k: "soldier", side: "au", hat: "brodie", act: "charge", move: [-180, 900, 0.13, 0.9] }
          ],
          beats: [
            { who: "nar", say: ["At dawn on 8 August 1918, in thick mist, the British Fourth Army and the French First Army attacked east and south-east of Amiens.",
              "8 Ağustos 1918 şafağında, yoğun sisin içinde, İngiliz 4. Ordusu ve Fransız 1. Ordusu Amiens'in doğusunda ve güneydoğusunda taarruza geçti."] },
            { who: "nar", say: ["Australian and Canadian troops led the British attack, supported by hundreds of tanks and aircraft, and with no long bombardment to warn the enemy.",
              "İngiliz taarruzunun öncülüğünü Avustralya ve Kanada birlikleri yaptı; yüzlerce tank ve uçak onları destekledi, düşmanı uyaracak uzun bir bombardıman yapılmadı."] },
            { who: "nar", say: ["The German front collapsed. By evening the attackers had advanced more than ten kilometres in places, and whole German units had surrendered.",
              "Alman cephesi çöktü. Akşama kadar saldıranlar yer yer on kilometreden fazla ilerlemişti; koca Alman birlikleri teslim olmuştu."] },
            { who: "nar", say: ["It was the start of what the British later called the Hundred Days: the Allied offensives that would run from here to the armistice.",
              "Bu, İngilizlerin sonradan 'Yüz Gün' adını vereceği dönemin başlangıcıydı: buradan ateşkese kadar sürecek müttefik taarruzları."] }
          ]
        },
        {
          set: "road", mood: "day", cam: { m: "panL", k: 1.06 },
          where: ["The road to Amiens · August 1918", "Amiens yolu · Ağustos 1918"],
          o: { hills: true, n: 14 },
          cast: [
            { id: "p1", k: "soldier", side: "de", yr: 1918, rifle: false, pack: false, face: -1, move: [1500, 500, 0.02, 0.95], act: "walk" },
            { id: "p2", k: "soldier", side: "de", yr: 1918, rifle: false, pack: false, face: -1, move: [1650, 650, 0.04, 0.97], act: "walk" },
            { id: "p3", k: "soldier", side: "de", yr: 1918, rifle: false, face: -1, move: [1800, 800, 0.06, 0.99], act: "limp" },
            { id: "g1", k: "soldier", side: "au", hat: "slouch", face: -1, move: [1950, 950, 0.08, 1], act: "walk" }
          ],
          beats: [
            { who: "alliedcomm", q: "doc", src: "Official Allied announcement, as printed in the Bisbee Daily Review, 16 Aug 1918",
              say: ["In the week of fighting on the Picardy front, 30,244 prisoners have fallen into the hands of the British fourth and the French first army… Of this number the British captured 21,844.",
                "Pikardi cephesindeki bir haftalık çarpışmalarda İngiliz 4. ve Fransız 1. Ordusu 30.244 esir aldı… Bu sayının 21.844'ünü İngilizler ele geçirdi."] },
            { who: "nar", say: ["What alarmed the German command most was not the lost ground but the spirit of its men. Many had surrendered in whole groups.",
              "Alman komutanlığını en çok korkutan, kaybedilen topraklar değil askerlerinin ruh hâliydi. Pek çoğu toplu hâlde teslim olmuştu."] },
            { who: "nar", say: ["The Allied advance rolled on. At the end of August New Zealanders retook Bapaume, and Australians stormed Mont St-Quentin above Péronne.",
              "Müttefik ilerleyişi sürdü. Ağustos sonunda Yeni Zelandalılar Bapaume'u geri aldı, Avustralyalılar da Péronne'a bakan Mont Saint-Quentin tepesini hücumla ele geçirdi."] }
          ]
        },
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [760, 540], k1: 1.12 },
          where: ["German Supreme Command · August 1918", "Alman Başkomutanlığı · Ağustos 1918"],
          o: { kind: "office", mapView: "west", style: "war" },
          cast: [
            { id: "ludendorff", k: "officer", side: "de", hat: "bare", x: 700, act: "read", paper: true },
            { id: "hindenburg", k: "officer", side: "de", hat: "bare", mus: "walrus", x: 1100, face: -1 }
          ],
          beats: [
            { who: "nar", say: ["General Erich Ludendorff, the man who in practice directed Germany's war, looked back on that day in his memoirs, written in 1919.",
              "Almanya'nın savaşını fiilen yöneten General Erich Ludendorff, 1919'da yazdığı anılarında o güne şöyle dönüp bakacaktı."] },
            { who: "ludendorff", q: "doc", src: "Ludendorff, My War Memories / Meine Kriegserinnerungen (1919), as quoted by Philip Gibbs (1920); German original not checked here",
              say: ["August 8th was the black day of the German Army in the history of this war.",
                "8 Ağustos, bu savaşın tarihinde Alman Ordusu'nun kara günüydü."] },
            { who: "nar", say: ["Those words were written a year later, with hindsight. But the loss of hope was real. The German army had passed its peak.",
              "Bu sözler bir yıl sonra, geriye dönüp bakılarak yazıldı. Ama umudun yitirildiği gerçekti. Alman ordusu zirvesini geride bırakmıştı."] }
          ]
        },
        {
          set: "hall", mood: "dusk", cam: { m: "push", at: [800, 540], k1: 1.1 },
          where: ["Spa, Belgium · 13–14 August 1918", "Spa, Belçika · 13–14 Ağustos 1918"],
          o: { kind: "palace", portrait: "kaiser", windows: 3, outside: "trees" },
          cast: [
            { id: "wilhelm", k: "kaiser", x: 620 },
            { id: "hindenburg", k: "officer", side: "de", hat: "bare", mus: "walrus", x: 960, face: -1 },
            { id: "ludendorff", k: "officer", side: "de", hat: "bare", x: 1110, face: -1 }
          ],
          beats: [
            { who: "nar", say: ["At Spa, on 13 and 14 August, Germany's leaders admitted to one another that the war could no longer be won by force of arms.",
              "13 ve 14 Ağustos'ta Spa'da Almanya'nın liderleri, savaşın artık silah zoruyla kazanılamayacağını birbirlerine itiraf etti."] },
            { who: "nar", say: ["Yet they did not ask for an armistice. They decided only to seek peace 'at a suitable moment'. Six more weeks of fighting would pass before they asked.",
              "Yine de ateşkes istemediler. Yalnızca 'uygun bir anda' barış aramaya karar verdiler. Bunu istemeleri için altı hafta daha savaşılacaktı."] }
          ]
        }
      ]
    },
    {
      title: ["Intervention in Russia", "Rusya'ya Müdahale"],
      when: ["Summer 1918", "1918 yazı"],
      shots: [
        {
          set: "map", mood: "amber", cam: { m: "pull", k0: 1.1 },
          o: { view: [18, 52, 54, 70], title: ["Northern Russia, 1918", "Kuzey Rusya, 1918"], sub: ["The Allies land", "Müttefikler çıkarma yapıyor"],
            places: ["petrograd", "moscow"],
            pins: [{ at: [68.97, 33.08], side: "e", t: 0.35, label: ["Murmansk", "Murmansk"] }, { at: [64.54, 40.54], side: "e", t: 0.6, label: ["Archangel", "Arhangelsk"] }] },
          beats: [
            { who: "nar", say: ["Russia's exit from the war alarmed the Allies. They feared that Germany would seize the huge stores of Allied munitions piled up in Russian ports.",
              "Rusya'nın savaştan çekilmesi müttefikleri alarma geçirdi. Rus limanlarında yığılı duran büyük müttefik cephane stoklarının Almanya'nın eline geçmesinden korkuyorlardı."] },
            { who: "nar", say: ["They also hoped to help the Czechoslovak Legion, and perhaps to rebuild a front in the east. British troops had been at Murmansk, in the far north, since the spring.",
              "Ayrıca Çekoslovak Lejyonu'na yardım etmeyi, belki de doğuda yeniden bir cephe kurmayı umuyorlardı. İngiliz askerleri ilkbahardan beri kuzeyin uç noktasındaki Murmansk'taydı."] }
          ]
        },
        {
          set: "sea", mood: "day", cam: { m: "panR", k: 1.06 },
          where: ["Archangel, on the White Sea · August 1918", "Beyaz Deniz kıyısında Arhangelsk · Ağustos 1918"],
          o: { coast: "right", clouds: 6 },
          cast: [
            { id: "cr", k: "ship", ship: "cruiser", x: 400, y: 690, s: 0.6, depth: 0.8 },
            { id: "tr", k: "ship", ship: "steamer", x: 150, y: 740, s: 0.8, move: [150, 520, 0.05, 0.5] },
            { id: "b1", k: "boat", x: 600, y: 770, s: 1, helmets: true, move: [600, 1250, 0.1, 0.7] }
          ],
          beats: [
            { who: "nar", say: ["At the beginning of August an Allied force landed at Archangel, on the White Sea. American troops took part in the landing.",
              "Ağustos başında bir müttefik kuvveti Beyaz Deniz kıyısındaki Arhangelsk'e çıkarma yaptı. Amerikan askerleri de bu çıkarmaya katıldı."] },
            { who: "nar", say: ["Anti-Bolshevik groups had already risen in the town. Some Russians welcomed the landing; others bitterly resented it.",
              "Kasabada Bolşevik karşıtı gruplar zaten ayaklanmıştı. Çıkarmayı bazı Ruslar sevinçle karşıladı, bazıları ise derin bir öfkeyle."] }
          ]
        },
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [760, 560], k1: 1.1 },
          where: ["Washington · early August 1918", "Washington · Ağustos 1918 başı"],
          o: { kind: "office", mapView: "russia", style: "ministry" },
          cast: [{ id: "usgov", k: "minister", x: 760, act: "sign" }, { id: "clk", k: "clerk", x: 1150, face: -1 }],
          beats: [
            { who: "nar", say: ["President Wilson had long resisted intervention. In early August his government explained, in a public statement, why it had agreed to take part.",
              "Başkan Wilson müdahaleye uzun süre direnmişti. Ağustos başında hükümeti, neden katılmayı kabul ettiğini kamuya açık bir açıklamayla anlattı."] },
            { who: "usgov", q: "doc", src: "Statement given to the press by the acting US Secretary of State, printed in the Bisbee Daily Review, 4 Aug 1918 (OCR checked); abridged",
              say: ["…military intervention in Russia would be more likely to add to the present sad confusion there than to cure it, and would injure Russia rather than help her…",
                "…Rusya'ya askerî müdahalenin oradaki acıklı karışıklığı gidermekten çok artırması, Rusya'ya yardım etmekten çok ona zarar vermesi daha olasıdır…"] },
            { who: "usgov", q: "doc", src: "Same statement (Bisbee Daily Review, 4 Aug 1918); abridged",
              say: ["Whether from Vladivostok or from Murmansk and Archangel, the only present object for which American troops will be employed will be to guard military stores…",
                "İster Vladivostok'tan ister Murmansk ve Arhangelsk'ten olsun, Amerikan askerlerinin şimdilik kullanılacağı tek amaç askerî depoları korumak olacaktır…"] },
            { who: "usgov", q: "doc", src: "Same statement (Bisbee Daily Review, 4 Aug 1918)",
              say: ["The government of the United States has, therefore, proposed to the government of Japan that each of the two governments send a force of a few thousand men to Vladivostok…",
                "Birleşik Devletler hükümeti bu nedenle Japonya hükümetine, iki hükümetin her birinin Vladivostok'a birkaç bin kişilik bir kuvvet göndermesini önermiştir…"] }
          ]
        },
        {
          set: "station", mood: "dusk", cam: { m: "panR", k: 1.06 },
          where: ["Vladivostok · August 1918", "Vladivostok · Ağustos 1918"],
          cast: [
            { id: "train", k: "train", x: 1250, y: 790, s: 0.9, depth: 0.85, cars: 3 },
            { id: "cz1", k: "soldier", side: "ru", x: 420, act: "attention" }, { id: "cz2", k: "soldier", side: "ru", x: 540, act: "attention" },
            { id: "us1", k: "soldier", side: "us", x: 820, face: -1 }, { id: "uso", k: "officer", side: "us", hat: "campaign", x: 960, face: -1, act: "salute" }
          ],
          beats: [
            { who: "nar", say: ["In August American, Japanese, British and French troops were landing at Vladivostok, on the Pacific. Japan sent far more soldiers than it had agreed to.",
              "Ağustosta Amerikan, Japon, İngiliz ve Fransız birlikleri Pasifik kıyısındaki Vladivostok'a çıkıyordu. Japonya anlaştığından çok daha fazla asker gönderdi."] },
            { who: "nar", say: ["The intervention was too small to change the war against Germany, but large enough to entangle the Allies in Russia's civil war.",
              "Müdahale, Almanya'ya karşı savaşın gidişini değiştiremeyecek kadar küçüktü; ama müttefikleri Rus iç savaşının içine çekecek kadar büyüktü."] },
            { who: "nar", say: ["Allied troops stayed on into 1919 and 1920. Soviet history would remember the intervention as a foreign invasion.",
              "Müttefik askerleri 1919'a, 1920'ye kadar kaldı. Sovyet tarihi bu müdahaleyi bir yabancı istilası olarak hatırlayacaktı."] }
          ]
        }
      ]
    },
    {
      title: ["Baku: Dunsterforce and the Army of Islam", "Bakü: Dunsterforce ve Kafkas İslam Ordusu"],
      when: ["Baku, July–August 1918", "Bakü, Temmuz–Ağustos 1918"],
      shots: [
        {
          set: "map", mood: "amber", cam: { m: "push", at: "baku", k1: 1.12 },
          o: { view: [42.5, 52.5, 36.2, 42.2], title: ["Baku, summer 1918", "Bakü, 1918 yazı"], places: ["baku", "tiflis"],
            routes: [{ pts: [[37.5, 49.5], [38.6, 49.8], [39.8, 50.1], [40.35, 49.95]], side: "e", at: [0.25, 0.6], label: ["Dunsterforce", "Dunsterforce"] }],
            arrows: [{ from: [40.68, 46.36], to: [40.45, 49.5], side: "c", at: [0.55, 0.85] }],
            pins: [{ at: [37.47, 49.46], side: "e", t: 0.22, label: ["Enzeli (Persia)", "Enzeli (İran)"] }] },
          beats: [
            { who: "nar", say: ["In the summer of 1918 the British sent a small force from Persia towards the Caucasus under Major-General Lionel Dunsterville. It was known as 'Dunsterforce'.",
              "1918 yazında İngilizler, Tümgeneral Lionel Dunsterville komutasında İran'dan Kafkasya'ya doğru küçük bir kuvvet gönderdi. Bu kuvvet 'Dunsterforce' diye anıldı."] },
            { who: "nar", say: ["Its aim was to keep Baku's oil, and the Caspian Sea, out of Ottoman and German hands.",
              "Amacı, Bakü petrolünü ve Hazar Denizi'ni Osmanlıların ve Almanların eline geçmekten korumaktı."] },
            { who: "nar", say: ["At the end of July the Bolshevik Baku Commune fell. The new local government, the 'Centrocaspian Dictatorship', invited the British in.",
              "Temmuz sonunda Bolşeviklerin Bakü Komünü düştü. Yeni yerel yönetim, yani 'Sentrokaspi Diktatörlüğü', İngilizleri şehre çağırdı."] }
          ]
        },
        {
          set: "skyline", mood: "dusk", cam: { m: "push", k1: 1.1 },
          where: ["Baku, on the Caspian · August 1918", "Hazar kıyısında Bakü · Ağustos 1918"],
          o: { city: "town", harbor: true, fires: [[380, 640], [1220, 650]], occ: "br" },
          cast: [{ id: "st", k: "ship", ship: "steamer", x: 1500, y: 760, s: 0.8, face: -1, move: [1500, 900, 0.05, 0.6] }],
          beats: [
            { who: "nar", say: ["The first British detachments landed at Baku in early August. They were only a small force, far too few to hold the city alone.",
              "İlk İngiliz birlikleri ağustos başında Bakü'ye çıktı. Şehri tek başına tutamayacak kadar küçük bir kuvvetti."] },
            { who: "nar", say: ["Baku, with its oil wells and refineries, was one of the richest oil fields in the world. Its people were Muslims, Armenians and Russians, in their own quarters.",
              "Bakü, petrol kuyuları ve rafinerileriyle dünyanın en zengin petrol bölgelerinden biriydi. Halkı kendi mahallelerinde yaşayan Müslümanlar, Ermeniler ve Ruslardı."] },
            { who: "nar", say: ["The city's defence rested mainly on Armenian units, who feared for their people if the Ottoman army and its Azerbaijani allies broke in.",
              "Şehrin savunması daha çok Ermeni birliklerine dayanıyordu; Osmanlı ordusu ve Azerbaycanlı müttefikleri şehre girerse halklarının başına gelecekten korkuyorlardı."] }
          ]
        },
        {
          set: "field", mood: "dusk", cam: { m: "panR", hand: 1 },
          where: ["The heights above Baku · 5 August 1918", "Bakü'ye bakan tepeler · 5 Ağustos 1918"],
          o: { bursts: 3, every: 1800, wire: false, stumps: false },
          cast: [
            { id: "o1", k: "soldier", side: "tr", act: "charge", move: [80, 900, 0.1, 0.6] },
            { id: "o2", k: "soldier", side: "tr", act: "charge", move: [-100, 740, 0.13, 0.63] },
            { id: "o3", k: "civ", hat: "papakha", rifle: true, act: "charge", move: [-280, 580, 0.16, 0.66] }
          ],
          beats: [
            { who: "nar", say: ["On 5 August the Army of Islam made its first assault on Baku. It was driven back.",
              "5 Ağustos'ta Kafkas İslam Ordusu Bakü'ye ilk saldırısını yaptı ve geri püskürtüldü."],
              cue: "+4 boom:760:770:1:1 o1:fall shake:5 +5.5 o2:stop o3:stop" },
            { who: "nar", say: ["Nuri Pasha waited for reinforcements and tightened his ring around the city. Inside, food ran short and the defenders quarrelled among themselves.",
              "Nuri Paşa takviye bekledi ve şehrin çevresindeki çemberi daralttı. İçeride yiyecek azalıyor, savunucular birbirleriyle çekişiyordu."] },
            { who: "nar", say: ["The attackers were Ottoman regular troops and Azerbaijani volunteers, fighting side by side.",
              "Saldıranlar, omuz omuza savaşan Osmanlı nizamiye askerleri ve Azerbaycanlı gönüllülerdi."] }
          ]
        },
        {
          set: "map", mood: "amber", cam: { m: "pull", k0: 1.1 },
          o: { view: [26, 52, 36, 58], title: ["Rival allies", "Rakip müttefikler"], sub: ["Berlin, Moscow and Baku oil", "Berlin, Moskova ve Bakü petrolü"],
            places: ["berlin", "moscow", "istanbul", "baku"],
            rings: [{ at: "baku", t: 0.1, r: 34 }],
            routes: [{ pts: ["berlin", "moscow"], side: "c", ship: false, at: [0.55, 0.8] }] },
          beats: [
            { who: "newspaper", q: "doc", src: "News summary in the Bisbee Daily Review, 2 Aug 1918 (OCR checked)",
              say: ["The Germans are trying to prevent the Turks from occupying Baku, on which a Turkish attack appears to be imminent.",
                "Almanlar, Türklerin Bakü'yü ele geçirmesini önlemeye çalışıyor; şehre bir Türk saldırısı yakın görünüyor."] },
            { who: "nar", say: ["Late in August Germany even promised Soviet Russia to keep other powers away from Baku, in return for a share of its oil.",
              "Ağustos sonunda Almanya, petrolünden pay alması karşılığında öteki devletleri Bakü'den uzak tutacağına dair Sovyet Rusya'ya söz bile verdi."] },
            { who: "nar", say: ["German troops stood in Georgia, Ottoman troops in Azerbaijan. Between them ran the pipeline and the railway from Baku to Batum on the Black Sea.",
              "Alman askerleri Gürcistan'da, Osmanlı askerleri Azerbaycan'daydı. Aralarında Bakü'den Karadeniz'deki Batum'a uzanan boru hattı ve demiryolu vardı."] },
            { who: "nar", say: ["The Ottoman command ignored its ally's objections. In mid-September the Army of Islam would try again.",
              "Osmanlı komutanlığı müttefikinin itirazlarına aldırmadı. Eylül ortasında Kafkas İslam Ordusu yeniden deneyecekti."] }
          ]
        }
      ]
    }
  ]
});

/* ======================= SEPTEMBER 1918 ======================= */
GW.film("1918-09", {
  title: ["Collapse in the East", "Doğuda Çöküş"],
  date: ["September 1918", "Eylül 1918"],
  mood: "desert",
  poster: [0, 2, 0.5],
  topics: [
    {
      title: ["Megiddo", "Megiddo (Nablus) Muharebesi"],
      when: ["Palestine, 1–25 September 1918", "Filistin, 1–25 Eylül 1918"],
      shots: [
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [700, 560], k1: 1.12 },
          where: ["Seventh Army headquarters, Nablus · September 1918", "7. Ordu karargâhı, Nablus · Eylül 1918"],
          o: { kind: "tent", outside: "none" },
          cast: [
            { id: "kemal", k: "pasha", x: 620, act: "look", binoc: false },
            { id: "cevat", k: "officer", side: "tr", x: 980, face: -1, act: "attention" }
          ],
          beats: [
            { who: "nar", say: ["In August Mustafa Kemal Pasha, recovered from his illness, was given command of the Ottoman Seventh Army in Palestine. He reached its headquarters at Nablus on 1 September.",
              "Ağustosta hastalığını atlatan Mustafa Kemal Paşa, Filistin'deki Osmanlı 7. Ordusu'nun komutanlığına getirildi. 1 Eylül'de Nablus'taki karargâhına ulaştı."], cue: "kemal:stand" },
            { who: "nar", say: ["He found the front far weaker than Enver Pasha had reported. The divisions were understrength and hungry, and short of guns and ammunition.",
              "Cepheyi, Enver Paşa'nın bildirdiğinden çok daha zayıf buldu. Tümenlerin mevcudu eksikti; askerler açtı, top ve cephane yetersizdi."] },
            { who: "nar", say: ["The Yıldırım Army Group, under the German general Liman von Sanders, held a line from the coast north of Jaffa across the hills to the Jordan.",
              "Alman General Liman von Sanders komutasındaki Yıldırım Orduları Grubu, Yafa'nın kuzeyindeki kıyıdan tepeler boyunca Ürdün'e uzanan bir hattı tutuyordu."] }
          ]
        },
        {
          set: "map", mood: "amber", cam: { m: "push", at: "megiddo", k1: 1.12 },
          o: { view: [34.2, 36.4, 31.6, 33.1], title: ["Megiddo", "Megiddo"], sub: ["19–21 September 1918", "19–21 Eylül 1918"],
            places: ["jaffa", "nablus", "megiddo", "haifa", "jericho", "amman"],
            fronts: [{ key: "sharon1918", side: "c", at: [0.02, 0.15] }],
            arrows: [{ from: [32.12, 34.86], to: [32.5, 34.93], side: "e", at: [0.12, 0.35], w: 30 },
              { from: [32.5, 34.93], to: "megiddo", side: "e", at: [0.38, 0.58] }, { from: "megiddo", to: [32.7, 35.4], side: "e", at: [0.58, 0.78] }],
            rings: [{ at: "nablus", t: 0.8, r: 30 }] },
          beats: [
            { who: "nar", say: ["General Allenby had secretly massed his forces on the coast. At dawn on 19 September, after a short and violent bombardment, his infantry broke through by the sea.",
              "General Allenby kuvvetlerini gizlice kıyıda toplamıştı. 19 Eylül şafağında, kısa ve şiddetli bir bombardımandan sonra piyadesi deniz kenarında cepheyi yardı."] },
            { who: "nar", say: ["Through the gap poured the cavalry. They rode north up the coastal plain and then inland, across the ancient battlefield of Megiddo, deep behind the Ottoman lines.",
              "Açılan gedikten süvariler aktı. Kıyı ovası boyunca kuzeye, sonra içeriye, eski Megiddo savaş alanının üzerinden Osmanlı hatlarının çok gerisine daldılar."] },
            { who: "nar", say: ["Aircraft bombed Ottoman headquarters and telephone exchanges. The command was blinded, and the Eighth Army was cut off and destroyed.",
              "Uçaklar Osmanlı karargâhlarını ve telefon santrallerini bombaladı. Komuta kör oldu; 8. Ordu kuşatılıp yok edildi."] },
            { who: "nar", say: ["The British named the battle after Megiddo, the Armageddon of the Bible. Turkish historians often call it the Battle of Nablus.",
              "İngilizler muharebeye, Kutsal Kitap'taki Armageddon olan Megiddo'nun adını verdi. Türk tarihçiler ise ona çoğunlukla Nablus Muharebesi der."] }
          ]
        },
        {
          set: "road", mood: "desert", cam: { m: "panL", hand: 0.6 },
          where: ["The roads to the Jordan · 20–22 September", "Ürdün'e giden yollar · 20–22 Eylül"],
          o: { hills: true, n: 16 },
          cast: [
            { id: "r1", k: "soldier", side: "tr", face: -1, act: "limp", move: [1400, 600, 0.02, 0.98] },
            { id: "r2", k: "soldier", side: "tr", face: -1, act: "walk", move: [1560, 760, 0.04, 1] },
            { id: "cart", k: "cart", x: 1250, face: -1, move: [1700, 950, 0.03, 0.95] },
            { id: "pl1", k: "plane", x: -200, y: 260, s: 0.6, move: [-200, 1900, 0.3, 0.6] }, { id: "pl2", k: "plane", x: -420, y: 320, s: 0.55, move: [-420, 1800, 0.33, 0.63] }
          ],
          beats: [
            { who: "nar", say: ["Mustafa Kemal's Seventh Army fought its way back across the Jordan and then north towards Damascus, under constant attack from the air.",
              "Mustafa Kemal'in 7. Ordusu, sürekli hava saldırısı altında çarpışarak Ürdün'ün ötesine geçti, ardından kuzeye, Şam'a doğru çekildi."] },
            { who: "nar", say: ["British aircraft caught the retreating columns in narrow valleys. Men, horses and wagons died together on the roads.",
              "İngiliz uçakları geri çekilen kolları dar vadilerde yakaladı. Askerler, atlar ve arabalar yollarda birlikte can verdi."],
              cue: "+2 boom:900:760:1:0.95 shake:5 +3.5 boom:600:770:0.9:0.95 +4.5 r1:fall" },
            { who: "nar", say: ["On the first day alone, a press report counted 3,000 prisoners. In the days that followed, many thousands more were taken.",
              "Yalnızca ilk gün için bir basın haberi 3.000 esirden söz ediyordu. Sonraki günlerde binlercesi daha esir düştü."] }
          ]
        },
        {
          set: "hall", mood: "night", cam: { m: "push", at: [700, 560], k1: 1.1 },
          where: ["Mustafa Kemal's headquarters · 20 September 1918", "Mustafa Kemal'in karargâhı · 20 Eylül 1918"],
          o: { kind: "tent", outside: "none" },
          cast: [{ id: "kemal", k: "pasha", x: 640, act: "read", paper: true }, { id: "tel", k: "officer", side: "tr", x: 1000, face: -1, act: "attention" }],
          beats: [
            { who: "nar", say: ["On 20 September Mustafa Kemal telegraphed the Sultan's chief aide, Naci Bey, urging that the government should seek an armistice.",
              "20 Eylül'de Mustafa Kemal, Padişahın başyaveri Naci Bey'e çektiği telgrafta hükümetin ateşkes istemesi gerektiğini bildirdi."] },
            { who: "nar", say: ["In a matter of days the Palestine front had collapsed. The road to Damascus lay open.",
              "Filistin cephesi birkaç gün içinde çökmüştü. Şam yolu açıktı."] }
          ]
        }
      ]
    },
    {
      title: ["Dobro Pole and Baku", "Dobro Pole ve Bakü"],
      when: ["15–30 September 1918", "15–30 Eylül 1918"],
      shots: [
        {
          set: "mountain", mood: "dawn", cam: { m: "panR", hand: 0.8 },
          where: ["Dobro Pole, Macedonia · 15 September 1918", "Dobro Pole, Makedonya · 15 Eylül 1918"],
          o: { fort: false },
          cast: [
            { id: "s1", k: "soldier", side: "rs", act: "charge", move: [80, 900, 0.1, 0.8] },
            { id: "s2", k: "soldier", side: "rs", act: "charge", move: [-100, 740, 0.13, 0.83] },
            { id: "f1", k: "soldier", side: "fr", yr: 1918, act: "charge", move: [-280, 580, 0.16, 0.86] }
          ],
          beats: [
            { who: "nar", say: ["On the Salonika front in Macedonia the Allies had waited for almost three years. On 15 September Serbian and French troops stormed the mountain positions of Dobro Pole.",
              "Makedonya'daki Selanik cephesinde müttefikler neredeyse üç yıldır bekliyordu. 15 Eylül'de Sırp ve Fransız birlikleri Dobro Pole'nin dağ mevzilerine hücum etti."],
              cue: "+3 boom:1100:600:0.9:0.6 +5 boom:1300:640:0.8:0.6" },
            { who: "nar", say: ["They took the peaks of Vetrenik, Dobro Pole and Sokol. For the Serbian soldiers, the road home, lost in 1915, was open at last.",
              "Vetrenik, Dobro Pole ve Sokol zirvelerini ele geçirdiler. 1915'te yurtlarını yitiren Sırp askerleri için eve dönüş yolu sonunda açılmıştı."] },
            { who: "nar", say: ["On 18 September British and Greek troops attacked at Doiran and were thrown back with heavy losses. But the Bulgarian front was already breaking.",
              "18 Eylül'de İngiliz ve Yunan birlikleri Doyran'da saldırdı ve ağır kayıplarla geri püskürtüldü. Ama Bulgar cephesi zaten çöküyordu."] }
          ]
        },
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [620, 560], k1: 1.12 },
          where: ["Salonika · 29 September 1918", "Selanik · 29 Eylül 1918"],
          o: { kind: "club", windows: 3, props: [{ k: "table", x: 640, w: 520, cloth: true, papers: 3, front: true }] },
          cast: [
            { id: "bg1", k: "minister", mus: "walrus", x: 560, act: "sit" },
            { id: "fr1", k: "officer", side: "fr", mus: "walrus", x: 1020, face: -1 }, { id: "fr2", k: "officer", side: "fr", x: 1140, face: -1 },
            { id: "uk1", k: "officer", side: "uk", x: 1260, face: -1 }
          ],
          beats: [
            { who: "nar", say: ["Weary Bulgarian soldiers began to go home. On 29 September Bulgaria signed an armistice at Salonika, and it took effect the next day.",
              "Savaştan bıkan Bulgar askerleri evlerine dönmeye başladı. 29 Eylül'de Bulgaristan Selanik'te bir ateşkes imzaladı; ateşkes ertesi gün yürürlüğe girdi."], cue: "+3.5 bg1:sign" },
            { who: "britsummary", q: "doc", src: "British official summary, London, 30 Sep 1918 (Bisbee Daily Review, 1 Oct 1918)",
              say: ["The armistice concluded with Bulgaria by the entente allies is a purely military convention and contains no provisions of a political character.",
                "İtilaf Devletleri'nin Bulgaristan ile yaptığı ateşkes tamamen askerî bir sözleşmedir ve siyasi nitelikte hiçbir hüküm içermez."], cue: "bg1:sit" },
            { who: "ap", q: "doc", src: "Associated Press, London, 30 Sep 1918 (Bisbee Daily Review, 1 Oct 1918)",
              say: ["The armistice means a complete military surrender and Bulgaria ceases to be a belligerent.",
                "Ateşkes tam bir askerî teslimiyet anlamına geliyor; Bulgaristan artık savaşan bir devlet değil."] }
          ]
        },
        {
          set: "map", mood: "amber", cam: { m: "push", at: "istanbul", k1: 1.1 },
          o: { view: "balkans", title: ["The Balkans, October 1918", "Balkanlar, Ekim 1918"], sub: ["Bulgaria leaves the war", "Bulgaristan savaştan çekiliyor"],
            places: ["salonika", "sofia", "istanbul", "belgrade", "edirne"],
            fronts: [{ key: "macedonia", side: "c", at: [0.02, 0.15] }],
            arrows: [{ from: "dobropole", to: [42.4, 21.6], side: "e", at: [0.15, 0.4] }],
            routes: [{ pts: ["belgrade", "sofia", "edirne", "istanbul"], side: "c", ship: false, at: [0.45, 0.7], label: ["Railway to Istanbul: cut", "İstanbul demiryolu: kesildi"] }],
            rings: [{ at: "istanbul", t: 0.75, r: 36 }] },
          beats: [
            { who: "nar", say: ["The armistice gave the Allies free passage through Bulgaria. The railway linking Germany to Istanbul was cut, and Thrace and the Ottoman capital lay exposed.",
              "Ateşkes müttefiklere Bulgaristan'dan serbest geçiş hakkı tanıdı. Almanya'yı İstanbul'a bağlayan demiryolu kesildi; Trakya ve Osmanlı başkenti savunmasız kaldı."] },
            { who: "nar", say: ["Within days, on 3 October, Tsar Ferdinand of Bulgaria abdicated in favour of his son Boris. The first of the Central Powers had fallen.",
              "Birkaç gün sonra, 3 Ekim'de, Bulgar Çarı Ferdinand oğlu Boris lehine tahttan çekildi. İttifak Devletleri'nin ilki düşmüştü."] }
          ]
        },
        {
          set: "skyline", mood: "fire", cam: { m: "push", k1: 1.1 },
          where: ["Baku · 15 September 1918", "Bakü · 15 Eylül 1918"],
          o: { city: "town", harbor: true, fires: [[300, 640], [760, 650], [1250, 645]], occ: "br" },
          cast: [{ id: "st", k: "ship", ship: "steamer", x: 900, y: 760, s: 0.8, move: [900, 1900, 0.3, 0.7] }],
          beats: [
            { who: "nar", say: ["Far to the east, on 15 September, the Army of Islam took Baku. The small British force withdrew by sea to Persia.",
              "Çok doğuda, 15 Eylül'de Kafkas İslam Ordusu Bakü'yü aldı. Küçük İngiliz kuvveti deniz yoluyla İran'a çekildi."] },
            { who: "nar", say: ["It was the last great Ottoman success of the war. In the days that followed, thousands of Armenian civilians in the city were massacred.",
              "Bu, Osmanlı'nın savaştaki son büyük başarısıydı. Sonraki günlerde şehirdeki binlerce Ermeni sivil katledildi."] },
            { who: "nar", say: ["Armenian and Azerbaijani accounts of Baku in 1918 still differ sharply. What is certain is that civilians of both peoples were killed there, in March and in September.",
              "1918 Bakü'süne dair Ermeni ve Azerbaycan anlatımları bugün de keskin biçimde ayrışır. Kesin olan şu ki, martta ve eylülde her iki halktan da siviller orada öldürüldü."] },
            { who: "nar", say: ["Baku became the capital of the Azerbaijani republic. But the victory came too late: within weeks the Ottoman Empire itself would sue for peace.",
              "Bakü, Azerbaycan Cumhuriyeti'nin başkenti oldu. Ama zafer çok geç gelmişti: birkaç hafta içinde Osmanlı Devleti'nin kendisi barış isteyecekti."] }
          ]
        }
      ]
    },
    {
      title: ["The Hindenburg Line Broken", "Hindenburg Hattı Yarıldı"],
      when: ["12–29 September 1918", "12–29 Eylül 1918"],
      shots: [
        {
          set: "field", mood: "dawn", cam: { m: "panR", hand: 0.8 }, fx: "rain",
          where: ["St-Mihiel · 12 September 1918", "Saint-Mihiel · 12 Eylül 1918"],
          o: { bursts: 3, every: 2000 },
          cast: [
            { id: "tk", k: "tank", x: 100, y: 765, s: 0.7, depth: 0.86, move: [100, 900, 0.05, 0.95] },
            { id: "u1", k: "soldier", side: "us", act: "charge", move: [0, 1050, 0.1, 0.85] },
            { id: "u2", k: "soldier", side: "us", act: "charge", move: [-180, 880, 0.13, 0.88] },
            { id: "f1", k: "soldier", side: "fr", yr: 1918, act: "charge", move: [-360, 700, 0.16, 0.9] }
          ],
          beats: [
            { who: "nar", say: ["On 12 September the new American First Army, assisted by French units, attacked the German salient at St-Mihiel, south of Verdun.",
              "12 Eylül'de yeni kurulan Amerikan 1. Ordusu, Fransız birliklerinin yardımıyla Verdun'un güneyindeki Saint-Mihiel çıkıntısına saldırdı."] },
            { who: "pershing", q: "doc", src: "Pershing's communiqué, 12 Sep 1918 (Bisbee Daily Review, 13 Sep 1918)",
              say: ["This morning, our troops, operating in the St. Mihiel sector made considerable gains. Assisted by French units, they broke the enemy resistance and advanced at some points to a depth of five miles.",
                "Bu sabah Saint-Mihiel kesiminde harekât yapan birliklerimiz önemli ilerlemeler kaydetti. Fransız birliklerinin yardımıyla düşman direncini kırdılar ve bazı noktalarda beş mil derinliğe kadar ilerlediler."] },
            { who: "pershing", q: "doc", src: "Pershing's communiqué, 12 Sep 1918",
              say: ["We have counted 8000 prisoners up to the present. The operation is still in progress.",
                "Şu ana kadar 8.000 esir saydık. Harekât sürüyor."] },
            { who: "nar", say: ["The salient had been in German hands since 1914. Within two days it was gone, and by 14 September the Americans claimed more than 20,000 prisoners.",
              "Bu çıkıntı 1914'ten beri Almanların elindeydi. İki gün içinde ortadan kalktı; 14 Eylül'e gelindiğinde Amerikalılar 20.000'i aşkın esir aldıklarını açıkladı."] }
          ]
        },
        {
          set: "forest", mood: "dawn", cam: { m: "push", k1: 1.1, hand: 0.6 }, fx: "fog",
          where: ["The Argonne Forest · 26 September 1918", "Argonne Ormanı · 26 Eylül 1918"],
          o: { shattered: true },
          cast: [
            { id: "a1", k: "soldier", side: "us", act: "walk", move: [200, 900, 0.05, 0.9] },
            { id: "a2", k: "soldier", side: "us", act: "walk", move: [40, 740, 0.08, 0.93] },
            { id: "a3", k: "officer", side: "us", hat: "brodie", act: "walk", move: [-120, 580, 0.11, 0.96] }
          ],
          beats: [
            { who: "nar", say: ["On 26 September the greatest American battle of the war began: the Meuse-Argonne offensive, through forests and ravines, side by side with the French.",
              "26 Eylül'de savaşın en büyük Amerikan muharebesi başladı: Fransızlarla omuz omuza, ormanlar ve vadiler arasından yürütülen Meuse-Argonne taarruzu."] },
            { who: "communique", q: "doc", src: "French official communiqué, Paris, 26 Sep 1918 (Bisbee Daily Review, 27 Sep 1918)",
              say: ["The Franco-American attack on both sides of the Argonne is continuing satisfactorily.",
                "Argonne'un iki yanındaki Fransız-Amerikan saldırısı memnuniyet verici biçimde sürüyor."] },
            { who: "nar", say: ["The fighting would go on until the armistice. It would be the costliest battle of the war for the United States.",
              "Çarpışmalar ateşkese kadar sürecekti. Bu, Birleşik Devletler için savaşın en kanlı muharebesi olacaktı."] }
          ]
        },
        {
          set: "river", mood: "dawn", cam: { m: "panL", hand: 0.6 }, fx: "fog",
          where: ["The St-Quentin Canal · 29 September 1918", "Saint-Quentin Kanalı · 29 Eylül 1918"],
          o: { trees: true },
          cast: [
            { id: "b1", k: "boat", x: 250, y: 710, s: 0.9, depth: 0.8, helmets: true, move: [250, 900, 0.05, 0.6] },
            { id: "k1", k: "soldier", side: "uk", yr: 1918, x: 300, act: "run", move: [300, 700, 0.3, 0.9] },
            { id: "k2", k: "soldier", side: "uk", yr: 1918, x: 150, act: "run", move: [150, 560, 0.33, 0.93] }
          ],
          beats: [
            { who: "nar", say: ["British, Belgian and French armies now attacked all along the line. The last great barrier was the Hindenburg Line, with the St-Quentin Canal as its moat.",
              "İngiliz, Belçika ve Fransız orduları artık bütün hat boyunca saldırıyordu. Son büyük engel, Saint-Quentin Kanalı'nı hendek olarak kullanan Hindenburg Hattı'ydı."] },
            { who: "nar", say: ["On 29 September, in morning fog, the British 46th Division crossed the canal north of Bellenglise and broke into the Hindenburg Line.",
              "29 Eylül'de sabah sisi içinde İngiliz 46. Tümeni, Bellenglise'in kuzeyinde kanalı geçti ve Hindenburg Hattı'na girdi."],
              cue: "+2 boom:1000:700:0.9:0.8:w +4 boom:1200:720:0.8:0.8" }
          ]
        },
        {
          set: "hall", mood: "dusk", cam: { m: "push", at: [800, 540], k1: 1.1 },
          where: ["Spa · 29 September 1918", "Spa · 29 Eylül 1918"],
          o: { kind: "palace", portrait: "kaiser", windows: 3, outside: "trees" },
          cast: [
            { id: "wilhelm", k: "kaiser", x: 620 },
            { id: "hindenburg", k: "officer", side: "de", hat: "bare", mus: "walrus", x: 960, face: -1 },
            { id: "ludendorff", k: "officer", side: "de", hat: "bare", x: 1110, face: -1, act: "point", arg: 1.4 }
          ],
          beats: [
            { who: "nar", say: ["That same day, at Spa, Hindenburg and Ludendorff told the Kaiser that Germany must ask for an armistice at once.",
              "Aynı gün Spa'da Hindenburg ve Ludendorff, Kayzer'e Almanya'nın derhâl ateşkes istemesi gerektiğini söyledi."] },
            { who: "nar", say: ["Bulgaria had surrendered, the Ottoman front in Palestine had collapsed, and the Western Front was breaking. The generals also wanted a new, more democratic government to make the request.",
              "Bulgaristan teslim olmuş, Filistin'deki Osmanlı cephesi çökmüş, Batı Cephesi yarılıyordu. Generaller ateşkes talebini yeni ve daha demokratik bir hükümetin yapmasını da istedi."] },
            { who: "nar", say: ["Later, the same men would claim that the army had never been beaten, only 'stabbed in the back' at home. The record of these weeks says otherwise.",
              "Aynı adamlar sonradan ordunun hiç yenilmediğini, yalnızca cephe gerisinde 'arkadan hançerlendiğini' ileri sürecekti. Bu haftaların kayıtları bunun tersini söyler."] }
          ]
        }
      ]
    }
  ]
});

/* ======================= OCTOBER 1918 ======================= */
GW.film("1918-10", {
  title: ["Mudros", "Mondros"],
  date: ["October 1918", "Ekim 1918"],
  mood: "dusk",
  poster: [1, 2, 0.5],
  topics: [
    {
      title: ["Damascus and Aleppo", "Şam ve Halep"],
      when: ["Syria and Mesopotamia, 1–31 October 1918", "Suriye ve Irak, 1–31 Ekim 1918"],
      shots: [
        {
          set: "desert", mood: "dawn", cam: { m: "panR", k: 1.06 },
          where: ["Damascus · 1 October 1918", "Şam · 1 Ekim 1918"],
          o: { palms: true, town: "damascus" },
          cast: [
            { id: "h1", k: "horse", x: -150, s: 1.05, move: [-150, 760, 0.04, 0.6] },
            { id: "h2", k: "horse", x: -400, s: 1, depth: 0.92, move: [-400, 520, 0.07, 0.63] },
            { id: "c1", k: "camel", hat: "keffiyeh", x: 1750, s: 1, face: -1, move: [1750, 1120, 0.1, 0.7] },
            { id: "ar", k: "arab", x: 1900, face: -1, flag: "#35553a", rifle: false, move: [1900, 1300, 0.12, 0.72] }
          ],
          beats: [
            { who: "nar", say: ["On 1 October 1918 Australian Light Horsemen and the Arab forces of Emir Faisal entered Damascus, the great city of Syria.",
              "1 Ekim 1918'de Avustralyalı hafif süvariler ve Emir Faysal'ın Arap kuvvetleri Suriye'nin büyük şehri Şam'a girdi."] },
            { who: "nar", say: ["Who got there first became a lasting dispute. Australians rode through the city at dawn; Arab forces raised their flag and claimed it for the Arab cause.",
              "Şehre önce kimin girdiği uzun süre tartışıldı. Avustralyalılar şafakta şehrin içinden geçti; Arap kuvvetleri ise bayraklarını dikip şehri Arap davası adına sahiplendi."] },
            { who: "nar", say: ["A press report spoke of more than 7,000 Ottoman prisoners taken there. Thousands more lay sick or wounded, in a city short of food and medicine.",
              "Bir basın haberi orada 7.000'i aşkın Osmanlı askerinin esir alındığını bildirdi. Yiyeceği ve ilacı kıt bir şehirde binlercesi de hasta ya da yaralı yatıyordu."] },
            { who: "nar", say: ["Faisal himself arrived on 3 October and set up an Arab administration in the city. What would become of Syria was now a question for the Allies.",
              "Faysal 3 Ekim'de bizzat geldi ve şehirde bir Arap yönetimi kurdu. Suriye'nin geleceği artık müttefiklerin önündeki bir soruydu."] }
          ]
        },
        {
          set: "map", mood: "amber", cam: { m: "push", at: "aleppo", k1: 1.12 },
          o: { view: [34.4, 39.8, 32.6, 37.3], title: ["Syria, October 1918", "Suriye, Ekim 1918"],
            places: ["damascus", "beirut", "aleppo", "adana"],
            arrows: [{ from: "damascus", to: [34.73, 36.72], side: "e", at: [0.08, 0.3] }, { from: [34.73, 36.72], to: "aleppo", side: "e", at: [0.3, 0.52] }],
            pins: [{ at: [34.73, 36.72], side: "e", t: 0.3, label: ["Homs", "Humus"] }, { at: [36.26, 37.08], side: "c", t: 0.62, label: ["Haritan, 26 Oct.", "Haritan, 26 Ekim"] }],
            fronts: [{ pts: [[36.75, 36.1], [36.45, 36.7], [36.35, 37.05], [36.45, 37.6], [36.6, 38.3]], side: "c", at: [0.7, 0.88], label: ["Ottoman line", "Osmanlı hattı"] }] },
          beats: [
            { who: "nar", say: ["The British and Arab advance went on north, through Homs and Hama. Mustafa Kemal gathered what was left of the armies to defend Aleppo.",
              "İngiliz ve Arap ilerleyişi Humus ve Hama üzerinden kuzeye doğru sürdü. Mustafa Kemal, ordulardan geriye kalanları Halep'i savunmak için topladı."] },
            { who: "nar", say: ["The distances were huge: from Damascus to Aleppo is some 350 kilometres. The pursuing cavalry was itself worn out, and many of its men were falling sick.",
              "Mesafeler çok büyüktü: Şam'dan Halep'e yaklaşık 350 kilometre vardır. Takip eden süvariler de bitkindi ve pek çoğu hastalanıyordu."] },
            { who: "nar", say: ["Aleppo fell on 25 or 26 October; Turkish and British accounts give different dates. On 26 October Kemal's rearguard fought at Haritan, north of the city.",
              "Halep 25 ya da 26 Ekim'de düştü; Türk ve İngiliz kaynakları farklı tarihler verir. 26 Ekim'de Mustafa Kemal'in artçıları şehrin kuzeyindeki Haritan'da çarpıştı."] },
            { who: "nar", say: ["There the Ottoman line held. It ran north of Aleppo, not far from where the southern border of modern Turkey would later be drawn.",
              "Osmanlı hattı orada tutundu. Bu hat Halep'in kuzeyinden geçiyordu; sonradan modern Türkiye'nin güney sınırının çizileceği yerlerden pek uzak değildi."] }
          ]
        },
        {
          set: "hall", mood: "dusk", cam: { m: "push", at: [700, 560], k1: 1.1 },
          where: ["North of Aleppo · late October 1918", "Halep'in kuzeyi · Ekim 1918 sonu"],
          o: { kind: "tent", outside: "none" },
          cast: [{ id: "kemal", k: "pasha", x: 640, act: "point", arg: 1.4 }, { id: "o1", k: "officer", side: "tr", x: 1000, face: -1, act: "attention" }],
          beats: [
            { who: "nar", say: ["Haritan is remembered in Turkey as the last battle of the Syrian front. On 31 October Mustafa Kemal took over the Yıldırım Army Group from Liman von Sanders.",
              "Haritan, Türkiye'de Suriye cephesinin son muharebesi olarak anılır. 31 Ekim'de Mustafa Kemal, Yıldırım Orduları Grubu'nun komutanlığını Liman von Sanders'ten devraldı."] },
            { who: "nar", say: ["Most Arab officers and soldiers in the Ottoman army had stayed loyal to the end. The saying that 'the Arabs stabbed us in the back' is a later simplification.",
              "Osmanlı ordusundaki Arap subay ve askerlerin çoğu sonuna kadar sadık kalmıştı. 'Araplar bizi arkadan vurdu' sözü sonradan yapılmış bir basitleştirmedir."] }
          ]
        },
        {
          set: "map", mood: "amber", cam: { m: "push", at: "mosul", k1: 1.12 },
          o: { view: "mesopotamia", title: ["Mesopotamia, October 1918", "Irak cephesi, Ekim 1918"], places: ["baghdad", "mosul", "kut"],
            arrows: [{ from: "baghdad", to: [35.45, 43.25], side: "e", at: [0.1, 0.45] }],
            pins: [{ at: [35.45, 43.25], side: "e", t: 0.45, label: ["Sharqat", "Şırgat"] }], rings: [{ at: "mosul", t: 0.62, r: 34 }] },
          beats: [
            { who: "nar", say: ["In Mesopotamia too, the British pushed north up the Tigris towards Mosul. At Sharqat, at the end of October, the main Ottoman force on the Tigris surrendered.",
              "Irak'ta da İngilizler Dicle boyunca kuzeye, Musul'a doğru ilerledi. Ekim sonunda Şırgat'ta Dicle üzerindeki ana Osmanlı kuvveti teslim oldu."] },
            { who: "nar", say: ["The British occupied Mosul only after the armistice. Whether Mosul belonged to Turkey or to Iraq would remain in dispute until 1926.",
              "İngilizler Musul'u ancak mütarekeden sonra işgal etti. Musul'un Türkiye'ye mi Irak'a mı ait olduğu 1926'ya kadar tartışma konusu olarak kalacaktı."] }
          ]
        }
      ]
    },
    {
      title: ["The Armistice of Mudros", "Mondros Mütarekesi"],
      when: ["Mudros, 27 October – 2 November 1918", "Mondros, 27 Ekim – 2 Kasım 1918"],
      shots: [
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [760, 560], k1: 1.1 },
          where: ["Istanbul · the Sublime Porte · October 1918", "İstanbul · Bâbıâli · Ekim 1918"],
          o: { kind: "office", style: "ottoman", mapView: "turkey" },
          cast: [{ id: "izzet", k: "pasha", x: 760, act: "sit" }, { id: "rauf", k: "admiral", hat: "fez", x: 1150, face: -1, act: "attention" }],
          beats: [
            { who: "nar", say: ["In Istanbul the Unionist cabinet that had taken the empire into the war resigned. The news reached the world on 8 October.",
              "İstanbul'da imparatorluğu savaşa sokan İttihatçı kabine istifa etti. Haber 8 Ekim'de dünyaya duyuldu."] },
            { who: "nar", say: ["The new grand vizier, Ahmed İzzet Pasha, a respected soldier, was given one task above all others: to end the war.",
              "Yeni sadrazam, saygın bir asker olan Ahmed İzzet Paşa'ya her şeyden önce tek bir görev verildi: savaşı bitirmek."] },
            { who: "nar", say: ["He sent a delegation led by the Minister of Marine, Rauf Bey, to meet the British admiral commanding in the Aegean.",
              "İzzet Paşa, Bahriye Nazırı Rauf Bey başkanlığındaki bir heyeti Ege'deki İngiliz amiraliyle görüşmeye gönderdi."], cue: "izzet:sitTalk" }
          ]
        },
        {
          set: "sea", mood: "dusk", cam: { m: "push", at: [880, 700], k1: 1.1 },
          where: ["Mudros harbour, Lemnos · 27 October 1918", "Mondros Limanı, Limni · 27 Ekim 1918"],
          o: { coast: "both", clouds: 6 },
          cast: [
            { id: "agam", k: "ship", ship: "pre", x: 880, y: 722, s: 0.85, lights: true },
            { id: "sh2", k: "ship", ship: "cruiser", x: 1350, y: 668, s: 0.45, depth: 0.7 },
            { id: "launch", k: "boat", x: -150, y: 770, s: 0.9, men: 5, row: false, move: [-150, 600, 0.08, 0.6] }
          ],
          beats: [
            { who: "nar", say: ["On 27 October the talks began on board the battleship HMS Agamemnon, anchored in the harbour of Mudros on the island of Lemnos.",
              "27 Ekim'de görüşmeler, Limni Adası'ndaki Mondros Limanı'nda demirli İngiliz zırhlısı Agamemnon'da başladı."] },
            { who: "nar", say: ["Admiral Sir Somerset Calthorpe negotiated for all the Allies. The French, who wanted their own share of the victory, were kept out.",
              "Bütün müttefikler adına Amiral Sir Somerset Calthorpe görüştü. Zaferden kendi paylarını isteyen Fransızlar dışarıda bırakıldı."] }
          ]
        },
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [800, 560], k1: 1.12 },
          where: ["HMS Agamemnon · the wardroom · 30 October 1918", "HMS Agamemnon · subay salonu · 30 Ekim 1918"],
          o: { kind: "wardroom" },
          cast: [
            { id: "rauf", k: "admiral", hat: "fez", x: 620, act: "sit" },
            { id: "calthorpe", k: "admiral", x: 980, face: -1, act: "sit" },
            { id: "tr2", k: "officer", side: "tr", x: 330, act: "attention" },
            { id: "uk2", k: "admiral", x: 1260, face: -1, act: "attention" }
          ],
          beats: [
            { who: "nar", say: ["On 30 October Rauf Bey and Admiral Calthorpe signed the armistice. It had 25 articles.",
              "30 Ekim'de Rauf Bey ve Amiral Calthorpe mütarekeyi imzaladı. Mütareke 25 maddeden oluşuyordu."], cue: "+2 rauf:sign +5 calthorpe:sign", hold: 1500 },
            { who: "nar", say: ["The Straits were to be opened and their forts occupied by the Allies. The army was to be demobilised, and the garrisons in the Hejaz and Syria were to surrender.",
              "Boğazlar açılacak, tabyaları müttefiklerce işgal edilecekti. Ordu terhis edilecek, Hicaz ve Suriye'deki garnizonlar teslim olacaktı."], cue: "rauf:sit calthorpe:sit" },
            { who: "treaty", q: "doc", src: "Armistice of Mudros, 30 Oct 1918, Art. VII (English text as printed in the Bisbee Daily Review, 2 Nov 1918)",
              say: ["The Allies to have the right to occupy any strategic points in the event of any situation arising which threatens the security of the Allies.",
                "Müttefikler, güvenliklerini tehdit eden herhangi bir durum ortaya çıkması hâlinde herhangi bir stratejik noktayı işgal etme hakkına sahip olacaktır."] },
            { who: "nar", say: ["Note the word 'any'. Article 7 let the Allies decide for themselves when their security was threatened, and where to land their troops.",
              "'Herhangi bir' sözüne dikkat edin. 7. Madde, güvenliklerinin ne zaman tehdit edildiğine ve askerlerini nereye çıkaracaklarına müttefiklerin kendilerinin karar vermesine izin veriyordu."] },
            { who: "nar", say: ["Article 24 named the 'six Armenian vilayets' of eastern Anatolia: in case of disorder there, the Allies could occupy any part of them.",
              "24. Madde doğu Anadolu'daki 'altı Ermeni vilayetini' anıyordu: buralarda karışıklık çıkarsa müttefikler bu vilayetlerin herhangi bir bölümünü işgal edebilecekti."] },
            { who: "treaty", q: "doc", src: "Armistice of Mudros, Art. XXV (Bisbee Daily Review, 2 Nov 1918)",
              say: ["Hostilities between the Allies and Turkey shall cease from noon, local time, Thursday, the 31st of October, 1918.",
                "Müttefikler ile Türkiye arasındaki çatışmalar, 31 Ekim 1918 Perşembe günü yerel saatle öğleden itibaren sona erecektir."] }
          ]
        },
        {
          set: "skyline", mood: "day", cam: { m: "pull", k0: 1.1 },
          where: ["London and Istanbul · 1 November 1918", "Londra ve İstanbul · 1 Kasım 1918"],
          o: { city: "istanbul", harbor: true, occ: "bl" },
          beats: [
            { who: "cecil", q: "doc", src: "Lord Robert Cecil to the Associated Press, 1 Nov 1918 (Bisbee Daily Review, 2 Nov 1918); two separate phrases",
              say: ["…complete and unconditional surrender… No secret understandings or engagements have been made with Turkey as far as the British government is concerned.",
                "…tam ve kayıtsız şartsız teslimiyet… İngiliz hükümeti açısından Türkiye ile hiçbir gizli anlaşma ya da taahhüt yapılmamıştır."] },
            { who: "nar", say: ["In Turkey, Mudros is remembered as one of the darkest documents of the nation's history: the doorway to occupation.",
              "Türkiye'de Mondros, millî tarihin en karanlık belgelerinden biri, işgale açılan kapı olarak hatırlanır."] }
          ]
        },
        {
          set: "skyline", mood: "night", cam: { m: "panR", k: 1.06 },
          where: ["Istanbul · night of 1–2 November 1918", "İstanbul · 1–2 Kasım 1918 gecesi"],
          o: { city: "istanbul", harbor: true, occ: "br" },
          cast: [{ id: "ship", k: "ship", ship: "steamer", x: 500, y: 760, s: 0.85, lights: true, move: [500, 1900, 0.25, 0.95] }],
          beats: [
            { who: "nar", say: ["On the night of 1–2 November Enver, Talat and Cemal Pasha, the leaders who had taken the empire into the war, left Istanbul secretly on a German ship.",
              "1'i 2 Kasım'a bağlayan gece, imparatorluğu savaşa sokan liderler Enver, Talat ve Cemal Paşa gizlice bir Alman gemisiyle İstanbul'dan ayrıldı."] },
            { who: "nar", say: ["In Britain there were already calls to put them on trial. By late November newspapers reported Enver and Talat in Berlin, 'disguised as German officers'.",
              "Britanya'da onların yargılanması şimdiden isteniyordu. Kasım sonunda gazeteler Enver ve Talat'ın 'Alman subayı kılığında' Berlin'de olduğunu yazdı."] }
          ]
        }
      ]
    },
    {
      title: ["Vittorio Veneto and the Kiel Mutiny", "Vittorio Veneto ve Kiel İsyanı"],
      when: ["24 October – 6 November 1918", "24 Ekim – 6 Kasım 1918"],
      shots: [
        {
          set: "map", mood: "amber", cam: { m: "push", at: "vittorio", k1: 1.12 },
          o: { view: [10.6, 14.2, 45.2, 46.6], title: ["Vittorio Veneto", "Vittorio Veneto"], sub: ["24 October – 4 November 1918", "24 Ekim – 4 Kasım 1918"],
            places: ["piave", "vittorio", "trento", "trieste", "venice", "grappa"],
            fronts: [{ key: "piave1917", side: "c", at: [0.02, 0.15] }],
            arrows: [{ from: [45.72, 12.35], to: "vittorio", side: "e", at: [0.2, 0.45] }, { from: "grappa", to: "trento", side: "e", at: [0.5, 0.75] },
              { from: [45.75, 12.8], to: "trieste", side: "e", at: [0.55, 0.8] }],
            pins: [{ at: "trento", side: "e", t: 0.78 }, { at: "trieste", side: "e", t: 0.82 }] },
          beats: [
            { who: "nar", say: ["On 24 October, exactly a year after Caporetto, the Italian army attacked on the Piave and in the mountains, with British and French divisions alongside.",
              "24 Ekim'de, Caporetto'dan tam bir yıl sonra, İtalyan ordusu yanındaki İngiliz ve Fransız tümenleriyle birlikte Piave'de ve dağlarda taarruza geçti."] },
            { who: "nar", say: ["After days of hard fighting the Austro-Hungarian front broke. Whole units, many of them Czech, Polish or Hungarian, refused to fight on for a dying empire.",
              "Günlerce süren çetin çarpışmalardan sonra Avusturya-Macaristan cephesi çöktü. Çoğu Çek, Polonyalı ya da Macar olan koca birlikler, can çekişen bir imparatorluk için savaşmayı reddetti."] },
            { who: "nar", say: ["Italy claimed some 300,000 prisoners and 5,000 guns. The armistice of Villa Giusti took effect at three in the afternoon on 4 November.",
              "İtalya yaklaşık 300.000 esir ve 5.000 top ele geçirdiğini açıkladı. Villa Giusti Mütarekesi 4 Kasım'da öğleden sonra saat üçte yürürlüğe girdi."] },
            { who: "guglielmotti", q: "doc", src: "Gen. Guglielmotti, Italian military attaché in Washington, 4 Nov 1918 (Bisbee Daily Review, 5 Nov 1918); abridged",
              say: ["Today, November the fourth, the Italian flag flies over the castle of Trento and on the tower of St. Giusto at Trieste…",
                "Bugün, 4 Kasım'da, İtalyan bayrağı Trento kalesinde ve Trieste'deki San Giusto kulesinde dalgalanıyor…"] }
          ]
        },
        {
          set: "square", mood: "day", cam: { m: "push", k1: 1.1 },
          where: ["Prague · 28 October 1918", "Prag · 28 Ekim 1918"],
          o: { building: "townhall", crowd: { cheer: 0.25, hats: ["bowler", "bare", "womanhat", "flatcap", "boater"], flags: "#d8d1bf" }, banners: ["#d8d1bf", "#8f2a22", "#27345a"] },
          beats: [
            { who: "nar", say: ["Austria-Hungary was falling apart. On 28 October a Czechoslovak state was proclaimed in Prague; the next day the South Slavs broke away in Zagreb.",
              "Avusturya-Macaristan dağılıyordu. 28 Ekim'de Prag'da bir Çekoslovak devleti ilan edildi; ertesi gün Zagreb'de Güney Slavlar da ayrıldı."] },
            { who: "nar", say: ["In Budapest revolution broke out on 31 October. The former prime minister István Tisza, who had once doubted the war, was murdered in his home.",
              "Budapeşte'de 31 Ekim'de devrim çıktı. Bir zamanlar savaşa kuşkuyla bakan eski başbakan István Tisza evinde öldürüldü."] },
            { who: "nar", say: ["Emperor Karl, who had come to the throne in 1916 hoping to make peace, could only watch. The Habsburg monarchy, six centuries old, was coming to an end.",
              "1916'da barış yapmayı umarak tahta çıkan İmparator Karl olup biteni yalnızca seyredebildi. Altı yüzyıllık Habsburg monarşisi sona eriyordu."] }
          ]
        },
        {
          set: "sea", mood: "night", cam: { m: "push", at: [800, 680], k1: 1.1 },
          where: ["Wilhelmshaven · end of October 1918", "Wilhelmshaven · Ekim 1918 sonu"],
          o: { coast: "left", clouds: 5 },
          cast: [
            { id: "bb1", k: "ship", ship: "dread", x: 700, y: 712, s: 0.8, lights: true, wake: false },
            { id: "bb2", k: "ship", ship: "dread", x: 1250, y: 672, s: 0.5, depth: 0.75, lights: true, wake: false }
          ],
          beats: [
            { who: "nar", say: ["In Germany the naval command planned one last sortie against the British fleet. At Wilhelmshaven, at the end of October, sailors refused to raise steam.",
              "Almanya'da deniz komutanlığı İngiliz filosuna karşı son bir çıkış planlıyordu. Ekim sonunda Wilhelmshaven'da denizciler gemileri harekete hazırlamayı reddetti."] },
            { who: "nar", say: ["They feared a suicidal battle, fought for honour weeks before the end. Hundreds of mutineers were arrested and taken to Kiel.",
              "Savaşın bitmesine haftalar kala, onur uğruna verilecek intihar niteliğinde bir savaştan korkuyorlardı. Yüzlerce isyancı tutuklanıp Kiel'e götürüldü."] }
          ]
        },
        {
          set: "street", mood: "night", cam: { m: "push", k1: 1.12, hand: 0.5 },
          where: ["Kiel · 3–6 November 1918", "Kiel · 3–6 Kasım 1918"],
          o: { vista: "spire", lit: 0.3 },
          cast: [
            { id: "sa1", k: "sailor", x: 520, flag: "#8f2a22", act: "march", move: [300, 700, 0.1, 0.5] },
            { id: "sa2", k: "sailor", x: 400, act: "raise", move: [180, 580, 0.12, 0.52] },
            { id: "wk1", k: "worker", x: 250, act: "raise", move: [60, 460, 0.14, 0.54] },
            { id: "tp", k: "soldier", side: "de", yr: 1918, x: 1250, face: -1, act: "aim" }
          ],
          beats: [
            { who: "nar", say: ["On 3 November sailors and workers marched through Kiel to demand the prisoners' release. Troops fired on them, and the mutiny became a revolution.",
              "3 Kasım'da denizciler ve işçiler, tutukluların serbest bırakılması için Kiel sokaklarında yürüdü. Askerler üzerlerine ateş açtı ve isyan bir devrime dönüştü."],
              cue: "+4.5 muzzle:1180:640 flash:0.3 +4.8 wk1:fall" },
            { who: "nar", say: ["By 6 November, a report said, mutinous sailors held the battleships Kaiser and Schleswig-Holstein. Red flags flew over Kiel, and the revolt spread across Germany.",
              "6 Kasım'da bir habere göre isyancı denizciler Kaiser ve Schleswig-Holstein zırhlılarını ele geçirmişti. Kiel'de kızıl bayraklar dalgalanıyor, isyan bütün Almanya'ya yayılıyordu."] }
          ]
        }
      ]
    }
  ]
});

/* ======================= NOVEMBER 1918 ======================= */
GW.film("1918-11", {
  title: ["The Eleventh Hour", "On Birinci Saat"],
  date: ["November 1918", "Kasım 1918"],
  mood: "dawn",
  poster: [1, 0, 0.5],
  topics: [
    {
      title: ["Revolution in Germany", "Almanya'da Devrim"],
      when: ["7–10 November 1918", "7–10 Kasım 1918"],
      shots: [
        {
          set: "street", mood: "night", cam: { m: "push", k1: 1.1 },
          where: ["Munich · 7 November 1918", "Münih · 7 Kasım 1918"],
          o: { vista: "spire", lit: 0.35 },
          cast: [
            { id: "w1", k: "worker", x: 480, flag: "#8f2a22", act: "march", move: [480, 820, 0.1, 0.6] },
            { id: "s1", k: "soldier", side: "de", yr: 1918, rifle: false, x: 380, act: "raise" },
            { id: "sl", k: "sailor", x: 980, face: -1, act: "cheer" }, { id: "w2", k: "worker", x: 1120, face: -1, act: "raise" }
          ],
          beats: [
            { who: "nar", say: ["From Kiel the revolt spread from city to city. Sailors, soldiers and workers set up councils and took over town halls and barracks.",
              "İsyan Kiel'den şehirden şehre yayıldı. Denizciler, askerler ve işçiler konseyler kurdu; belediye binalarını ve kışlaları ele geçirdi."] },
            { who: "nar", say: ["On 7 November, in Munich, the socialist Kurt Eisner proclaimed a Bavarian republic. The king of Bavaria fled.",
              "7 Kasım'da Münih'te sosyalist Kurt Eisner bir Bavyera cumhuriyeti ilan etti. Bavyera kralı kaçtı."] },
            { who: "nar", say: ["In Berlin, Prince Max's government was losing control of events. The Social Democrats, its partners, demanded that the Kaiser go.",
              "Berlin'de Prens Max'ın hükümeti olayların denetimini yitiriyordu. Hükümet ortağı Sosyal Demokratlar Kayzer'in gitmesini istiyordu."] },
            { who: "nar", say: ["On 7 November, too, a premature report that the armistice had been signed set off celebrations in the United States. It was false; the fighting went on.",
              "Yine 7 Kasım'da, ateşkesin imzalandığını bildiren erken bir haber Birleşik Devletler'de kutlamalara yol açtı. Haber yanlıştı; savaş sürüyordu."] }
          ]
        },
        {
          set: "square", mood: "dusk", cam: { m: "push", at: [800, 480], k1: 1.14 },
          where: ["Berlin · the Reichstag · 9 November 1918", "Berlin · Reichstag · 9 Kasım 1918"],
          o: { building: "palace", crowd: { hats: ["flatcap", "bowler", "cap", "bare", "womanhat"], raised: 0.1, flags: "#8f2a22" } },
          cast: [{ id: "scheidemann", k: "civ", hat: "bare", mus: "goatee", glasses: true, x: 800, y: 430, s: 0.5, depth: 0.46 }],
          beats: [
            { who: "nar", say: ["On 9 November, in Berlin, the chancellor, Prince Max of Baden, announced on his own authority that the Kaiser had abdicated. Wilhelm had not yet signed anything.",
              "9 Kasım'da Berlin'de Şansölye Baden Prensi Max, kendi yetkisiyle Kayzer'in tahttan çekildiğini açıkladı. Wilhelm henüz hiçbir şey imzalamamıştı."] },
            { who: "ap", q: "para", src: "Associated Press summary of Prince Max's decree, 9 Nov 1918 (Bisbee Daily Review, 10 Nov 1918): a press paraphrase of the German text",
              say: ["William Hohenzollern, German emperor and King of Prussia, has decided to renounce the throne.",
                "Alman İmparatoru ve Prusya Kralı Wilhelm Hohenzollern tahttan feragat etmeye karar vermiştir."] },
            { who: "nar", say: ["That afternoon the Social Democrat Philipp Scheidemann spoke to the crowd from a window of the Reichstag and proclaimed a republic.",
              "O öğleden sonra Sosyal Demokrat Philipp Scheidemann, Reichstag binasının bir penceresinden kalabalığa seslendi ve cumhuriyeti ilan etti."] },
            { who: "scheidemann", q: "att", src: "Scheidemann's own version in his memoirs (1928); versions differ, and the well-known sound recording was made later",
              say: ["The old and rotten, the monarchy, has collapsed. Long live the new! Long live the German Republic!",
                "Eski ve çürümüş olan, yani monarşi, çöktü. Yaşasın yeni olan! Yaşasın Alman Cumhuriyeti!"], cue: "+3 cheer" },
            { who: "nar", say: ["These are the words as Scheidemann himself set them down years later; accounts of the day differ. Hours later Karl Liebknecht proclaimed a 'free socialist republic' from the royal palace.",
              "Bunlar, Scheidemann'ın yıllar sonra kendi kaleme aldığı sözlerdir; o güne dair anlatımlar farklıdır. Birkaç saat sonra Karl Liebknecht saraydan 'özgür bir sosyalist cumhuriyet' ilan etti."] },
            { who: "nar", say: ["Friedrich Ebert, leader of the Social Democrats, became head of the government. Two revolutions were now competing for Germany's future.",
              "Sosyal Demokratların lideri Friedrich Ebert hükümetin başına geçti. Almanya'nın geleceği için artık iki devrim yarışıyordu."] }
          ]
        },
        {
          set: "station", mood: "dawn", cam: { m: "panL", k: 1.06 },
          where: ["Eijsden, the Dutch border · 10 November 1918", "Eijsden, Hollanda sınırı · 10 Kasım 1918"],
          cast: [
            { id: "train", k: "train", x: 1300, y: 790, s: 0.9, depth: 0.85, cars: 2, lit: false },
            { id: "wilhelm", k: "kaiser", x: 1050, face: -1, move: [1050, 520, 0.2, 0.75], act: "walk" },
            { id: "adc", k: "officer", side: "de", x: 1180, face: -1, move: [1180, 650, 0.22, 0.77], act: "walk" },
            { id: "nl", k: "soldier", side: "de", col: "#4f5a5e", hat: "cap", rifle: true, x: 300, act: "attention" }
          ],
          beats: [
            { who: "nar", say: ["At Spa his generals told Wilhelm that the army would no longer fight for him. Early on 10 November he crossed into the neutral Netherlands at Eijsden.",
              "Spa'da generalleri Wilhelm'e ordunun artık onun için savaşmayacağını söyledi. 10 Kasım sabahı erkenden Eijsden'de tarafsız Hollanda'ya geçti."] },
            { who: "nar", say: ["He would live in exile in the Netherlands until his death in 1941. He never returned to Germany.",
              "1941'deki ölümüne kadar Hollanda'da sürgünde yaşayacaktı. Almanya'ya bir daha hiç dönmedi."] },
            { who: "nar", say: ["He signed a formal act of abdication only on 28 November, in exile. By then Germany was already a republic.",
              "Resmî feragat belgesini ancak 28 Kasım'da, sürgündeyken imzaladı. O zamana kadar Almanya çoktan bir cumhuriyet olmuştu."] }
          ]
        }
      ]
    },
    {
      title: ["Compiègne", "Compiègne"],
      when: ["8–11 November 1918", "8–11 Kasım 1918"],
      shots: [
        {
          set: "forest", mood: "dawn", cam: { m: "push", k1: 1.1 }, fx: "fog",
          where: ["The forest of Compiègne · 8 November 1918", "Compiègne Ormanı · 8 Kasım 1918"],
          o: { rail: true },
          cast: [
            { id: "trainF", k: "train", x: 1100, y: 812, s: 0.75, depth: 0.9, cars: 2, lit: true },
            { id: "sen", k: "soldier", side: "fr", yr: 1918, x: 420, act: "attention" },
            { id: "erzberger", k: "civ", hat: "bowler", glasses: true, x: -100, move: [-100, 560, 0.15, 0.6], act: "walk" }
          ],
          beats: [
            { who: "nar", say: ["On 8 November a German delegation led by Matthias Erzberger, a politician of the Catholic Centre Party, reached a railway siding in the forest of Compiègne.",
              "8 Kasım'da Katolik Merkez Partisi'nden politikacı Matthias Erzberger başkanlığındaki bir Alman heyeti, Compiègne Ormanı'ndaki bir demiryolu yan hattına ulaştı."] },
            { who: "nar", say: ["Waiting for them in his railway carriage was Ferdinand Foch, made a Marshal of France in August.",
              "Onları vagonunda, ağustosta Fransa Mareşali yapılan Ferdinand Foch bekliyordu."] }
          ]
        },
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [800, 540], k1: 1.1 },
          where: ["Marshal Foch's carriage · 8 November 1918", "Mareşal Foch'un vagonu · 8 Kasım 1918"],
          o: { kind: "carriage" },
          cast: [
            { id: "erzberger", k: "civ", hat: "bare", glasses: true, x: 600, act: "sit" },
            { id: "de2", k: "officer", side: "de", hat: "bare", x: 720, act: "sit" },
            { id: "weygand", k: "officer", side: "fr", x: 1000, face: -1, act: "read", paper: true },
            { id: "foch", k: "officer", side: "fr", mus: "walrus", x: 1130, face: -1 },
            { id: "wemyss", k: "admiral", x: 1260, face: -1 }
          ],
          beats: [
            { who: "nar", say: ["Foch's chief of staff, General Weygand, read out the Allied terms. They were not open to negotiation, and the Germans had 72 hours to accept.",
              "Foch'un kurmay başkanı General Weygand müttefik şartlarını okudu. Şartlar pazarlığa açık değildi; Almanların kabul etmek için 72 saati vardı."] },
            { who: "nar", say: ["Germany was to leave all occupied territory and Alsace-Lorraine, hand over thousands of guns, machine guns and aircraft, and surrender its U-boats.",
              "Almanya işgal ettiği bütün toprakları ve Alsace-Lorraine'i boşaltacak; binlerce top, makineli tüfek ve uçak teslim edecek, denizaltılarını da verecekti."] },
            { who: "nar", say: ["The Allies would occupy the left bank of the Rhine, and the blockade of Germany would go on. The terms were designed to make a return to war impossible.",
              "Müttefikler Ren'in sol yakasını işgal edecek, Almanya'ya uygulanan abluka sürecekti. Şartlar savaşa geri dönmeyi imkânsız kılmak için hazırlanmıştı."] }
          ]
        },
        {
          set: "hall", mood: "night", cam: { m: "push", at: [620, 560], k1: 1.14 },
          where: ["The carriage · early hours of 11 November 1918", "Vagon · 11 Kasım 1918, sabaha karşı"],
          o: { kind: "carriage" },
          cast: [
            { id: "erzberger", k: "civ", hat: "bare", glasses: true, x: 560, act: "sit" },
            { id: "foch", k: "officer", side: "fr", mus: "walrus", x: 1040, face: -1 },
            { id: "wemyss", k: "admiral", x: 1170, face: -1 },
            { id: "weygand", k: "officer", side: "fr", x: 1290, face: -1, act: "attention" }
          ],
          beats: [
            { who: "nar", say: ["In the early hours of 11 November, after long arguments over details, the Germans signed. The document is dated five o'clock in the morning, French time.",
              "11 Kasım'ın ilk saatlerinde, ayrıntılar üzerindeki uzun tartışmalardan sonra Almanlar imzaladı. Belgenin tarihi Fransa saatiyle sabah beştir."], cue: "+3 erzberger:sign", hold: 1200 },
            { who: "radio", q: "doc", src: "German High Command wireless message, 11 Nov 1918, relayed by British wireless (Bisbee Daily Review, 12 Nov 1918)",
              say: ["Armistice was signed at 5 o'clock in the morning, French time. It comes into force at 11 o'clock in the morning, French time.",
                "Ateşkes Fransa saatiyle sabah saat beşte imzalandı. Fransa saatiyle sabah saat on birde yürürlüğe giriyor."], cue: "erzberger:sit" },
            { who: "nar", say: ["The exact minutes of the signing are often quoted, but they are not certain. What is certain is the deadline: eleven o'clock.",
              "İmzanın tam dakikaları sık sık verilir, ama kesin değildir. Kesin olan son saattir: on bir."] }
          ]
        },
        {
          set: "trench", mood: "dawn", cam: { m: "push", k1: 1.08 }, fx: "fog",
          where: ["The Western Front · morning, 11 November 1918", "Batı Cephesi · 11 Kasım 1918 sabahı"],
          o: { flares: 0, flashes: false },
          cast: [
            { id: "t1", k: "soldier", side: "uk", yr: 1918, x: 420, act: "crouch" },
            { id: "t2", k: "soldier", side: "fr", yr: 1918, x: 700, act: "crouch" },
            { id: "t3", k: "soldier", side: "us", x: 980, act: "look", binoc: true },
            { id: "t4", k: "soldier", side: "uk", yr: 1918, x: 1220, act: "crouch" }
          ],
          beats: [
            { who: "nar", say: ["At the front the fighting went on all morning. Some commanders attacked until the last minute, and men were killed in the very last hours.",
              "Cephede çarpışmalar bütün sabah sürdü. Bazı komutanlar son dakikaya kadar saldırdı; askerler son saatlerde bile öldü."],
              cue: "+2 boom:900:560:0.9:0.6 +4.5 boom:500:580:0.8:0.6 +7 boom:1250:570:0.7:0.6" },
            { who: "nar", say: ["At the eleventh hour of the eleventh day of the eleventh month, the guns fell silent.",
              "On birinci ayın on birinci gününün on birinci saatinde toplar sustu."] },
            { pause: 5000 },
            { who: "nar", say: ["Along the line men climbed out of their trenches, cautiously at first. Some cheered, some wept, and many simply stood in the strange quiet.",
              "Hat boyunca askerler siperlerinden, önce çekinerek, dışarı çıktı. Kimi sevinçle bağırdı, kimi ağladı; pek çoğu da bu tuhaf sessizliğin içinde öylece durdu."],
              cue: "t1:stand t2:stand +1 t3:stand +2 t4:cheer +3 t2:raise" }
          ]
        }
      ]
    },
    {
      title: ["The Fleet off Istanbul", "İtilaf Donanması İstanbul'da"],
      when: ["Istanbul, 11–13 November 1918", "İstanbul, 11–13 Kasım 1918"],
      shots: [
        {
          set: "map", mood: "amber", cam: { m: "push", at: "istanbul", k1: 1.1 },
          o: { view: [24.9, 30.3, 39.3, 41.7], title: ["The Straits", "Boğazlar"], sub: ["12–13 November 1918", "12–13 Kasım 1918"],
            places: ["istanbul", "canakkale", "gelibolu", "imbros"],
            routes: [{ pts: [[39.95, 25.95], [40.05, 26.2], "narrows", [40.4, 26.67], [40.75, 27.6], [40.95, 28.6], "istanbul"], side: "e", at: [0.1, 0.65], label: ["Allied fleet", "Müttefik donanması"] }],
            rings: [{ at: "istanbul", t: 0.7, r: 36 }] },
          beats: [
            { who: "nar", say: ["Under the armistice of Mudros the Straits were open. On 12 November an Allied fleet steamed through the Dardanelles, where it had been stopped in 1915.",
              "Mondros Mütarekesi gereği Boğazlar açıktı. 12 Kasım'da bir müttefik donanması, 1915'te durdurulduğu Çanakkale Boğazı'ndan geçti."] },
            { who: "nar", say: ["The next day, 13 November, the warships anchored off Istanbul. It was the practical beginning of the occupation of the Ottoman capital.",
              "Ertesi gün, 13 Kasım'da, savaş gemileri İstanbul önlerine demir attı. Bu, Osmanlı başkentinin işgalinin fiilen başlangıcıydı."] }
          ]
        },
        {
          set: "skyline", mood: "storm", cam: { m: "pull", k0: 1.1 },
          where: ["The Bosphorus · 13 November 1918", "İstanbul Boğazı · 13 Kasım 1918"],
          o: { city: "istanbul", harbor: true, occ: "none" },
          cast: [
            { id: "d1", k: "ship", ship: "dread", x: 1900, y: 770, s: 0.8, face: -1, move: [1900, 1050, 0.02, 0.45] },
            { id: "d2", k: "ship", ship: "bc", x: 2300, y: 745, s: 0.6, depth: 0.85, face: -1, move: [2300, 520, 0.05, 0.55] },
            { id: "d3", k: "ship", ship: "cruiser", x: 2600, y: 730, s: 0.45, depth: 0.75, face: -1, move: [2600, 1350, 0.1, 0.6] }
          ],
          beats: [
            { who: "nar", say: ["British, French, Italian and Greek warships lined the Bosphorus. Turkish sources speak of some sixty ships, though the exact number is uncertain.",
              "İngiliz, Fransız, İtalyan ve Yunan savaş gemileri Boğaz'ı doldurdu. Türk kaynakları altmış kadar gemiden söz eder; kesin sayı belirsizdir."] },
            { who: "nar", say: ["Many of the city's Greek and Armenian inhabitants greeted the fleet with flags. For most Muslim Turks it was a day of humiliation and grief.",
              "Şehrin pek çok Rum ve Ermeni sakini donanmayı bayraklarla karşıladı. Müslüman Türklerin çoğu içinse bu, bir aşağılanma ve yas günüydü."] },
            { who: "nar", say: ["It was the beginning of an occupation that would last almost five years. Allied troops finally left Istanbul in October 1923.",
              "Bu, yaklaşık beş yıl sürecek bir işgalin başlangıcıydı. Müttefik askerleri İstanbul'dan ancak Ekim 1923'te ayrıldı."] }
          ]
        },
        {
          set: "skyline", mood: "dusk", cam: { m: "push", at: [520, 660], k1: 1.12 },
          where: ["Haydarpaşa · 13 November 1918", "Haydarpaşa · 13 Kasım 1918"],
          o: { city: "istanbul", harbor: true, occ: "none" },
          cast: [
            { id: "f1", k: "ship", ship: "dread", x: 1100, y: 760, s: 0.7, face: -1, wake: false },
            { id: "f2", k: "ship", ship: "cruiser", x: 1450, y: 735, s: 0.45, depth: 0.8, face: -1, wake: false },
            { id: "kemal", k: "pasha", x: 360, y: 905, s: 1.5, face: 1 },
            { id: "cevat", k: "officer", side: "tr", x: 190, y: 905, s: 1.45, face: 1 }
          ],
          beats: [
            { who: "nar", say: ["That same day Mustafa Kemal Pasha arrived at Haydarpaşa station from the south. His army group had been dissolved on 7 November.",
              "Aynı gün Mustafa Kemal Paşa güneyden Haydarpaşa Garı'na geldi. Komutasındaki ordular grubu 7 Kasım'da lağvedilmişti."] },
            { who: "nar", say: ["He had wanted to resist a British landing at Iskenderun by force, and had been overruled by the government in Istanbul.",
              "İskenderun'a yapılacak bir İngiliz çıkarmasına silahla karşı koymak istemiş, ama İstanbul hükümeti onu durdurmuştu."] },
            { who: "nar", say: ["According to his aide, Cevat Abbas, Kemal looked at the enemy ships lying off the city and said:",
              "Yaveri Cevat Abbas'ın anlattığına göre Mustafa Kemal, şehrin önünde yatan düşman gemilerine baktı ve şöyle dedi:"] },
            { who: "kemal", q: "att", src: "Recollection of his aide Cevat Abbas (Gürer); attributed, not a documented utterance; the primary publication of the aide's account was not seen",
              say: ["They will go as they came.", "Geldikleri gibi giderler."], hold: 1500 },
            { who: "nar", say: ["The words rest on his aide's memory, not on a written record. But they would become one of the best-known sentences in modern Turkish history.",
              "Bu söz yazılı bir kayda değil, yaverinin hatırasına dayanır. Ama modern Türk tarihinin en bilinen cümlelerinden biri olacaktı."] }
          ]
        },
        {
          set: "street", mood: "dusk", cam: { m: "push", k1: 1.08 },
          where: ["Istanbul · November 1918", "İstanbul · Kasım 1918"],
          o: { vista: "mosque", lit: 0.2 },
          cast: [
            { id: "c1", k: "civ", hat: "fez", x: 560, face: 1 }, { id: "c2", k: "woman", hat: "bun", col: "#2a2624", x: 680 },
            { id: "c3", k: "child", x: 760 }, { id: "c4", k: "soldier", side: "tr", rifle: false, x: 1120, face: -1, act: "limp" }
          ],
          beats: [
            { who: "nar", say: ["A new grand vizier, Ahmed Tevfik Pasha, had taken office on 11 November. His government hoped that cooperating with the victors would bring a mild peace.",
              "11 Kasım'da yeni sadrazam Ahmed Tevfik Paşa göreve başlamıştı. Hükümeti, galiplerle iş birliği yapmanın yumuşak bir barış getireceğini umuyordu."] },
            { who: "nar", say: ["In London there were already calls for the 'criminal Turkish ministers' to be tried. The empire's fate would be decided at the peace conference.",
              "Londra'da 'suçlu Türk nazırlarının' yargılanması şimdiden isteniyordu. İmparatorluğun kaderi barış konferansında belirlenecekti."] }
          ]
        }
      ]
    }
  ]
});

/* ======================= AFTERMATH 1919–1923 ======================= */
GW.film("aftermath", {
  title: ["The Peace and Its Price", "Barış ve Bedeli"],
  date: ["1919–1923", "1919–1923"],
  mood: "amber",
  poster: [0, 2, 0.5],
  topics: [
    {
      title: ["Versailles", "Versay"],
      when: ["Paris, 18 January – 28 June 1919", "Paris, 18 Ocak – 28 Haziran 1919"],
      shots: [
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [800, 540], k1: 1.1 },
          where: ["Paris · the Peace Conference · 1919", "Paris · Barış Konferansı · 1919"],
          o: { kind: "palace", windows: 3, chandeliers: [[800, 150, 0.9]], props: [{ k: "table", x: 800, w: 720, cloth: true, papers: 5, front: true }] },
          cast: [
            { id: "orlando", k: "minister", mus: "brush", x: 540, act: "sitTalk" },
            { id: "lloydgeorge", k: "minister", mus: "walrus", x: 690, act: "sit" },
            { id: "clemenceau", k: "minister", mus: "walrus", x: 910, act: "sit", face: -1 },
            { id: "wilson", k: "minister", glasses: true, x: 1060, act: "sit", face: -1 }
          ],
          beats: [
            { who: "nar", say: ["On 18 January 1919 the Paris Peace Conference opened. The victors met without the defeated: Germany and its allies were not invited to the talks.",
              "18 Ocak 1919'da Paris Barış Konferansı açıldı. Galipler yenilenler olmadan toplandı: Almanya ve müttefikleri görüşmelere çağrılmadı."] },
            { who: "nar", say: ["The decisions were made by the leaders of the great powers: Wilson of the United States, Lloyd George of Britain, Clemenceau of France and Orlando of Italy.",
              "Kararları büyük devletlerin liderleri verdi: ABD'den Wilson, Britanya'dan Lloyd George, Fransa'dan Clemenceau ve İtalya'dan Orlando."] },
            { who: "nar", say: ["Wilson wanted a peace built on his Fourteen Points and a League of Nations. Clemenceau wanted security for France, which had suffered most in the west.",
              "Wilson, On Dört İlke'sine ve bir Milletler Cemiyeti'ne dayanan bir barış istiyordu. Clemenceau ise batıda en çok acı çeken Fransa için güvenlik istiyordu."] }
          ]
        },
        {
          set: "sea", mood: "storm", cam: { m: "pull", k0: 1.1 },
          where: ["Scapa Flow, Orkney · 21 June 1919", "Scapa Flow, Orkney Adaları · 21 Haziran 1919"],
          o: { coast: "both", clouds: 8 },
          cast: [
            { id: "g1", k: "ship", ship: "dread", x: 650, y: 735, s: 0.8, clip: 739, sinkDur: 16000, sinkDir: 1, wake: false },
            { id: "g2", k: "ship", ship: "bc", x: 1150, y: 690, s: 0.55, depth: 0.8, clip: 694, sinkDur: 14000, sinkDir: -1, wake: false },
            { id: "g3", k: "ship", ship: "cruiser", x: 300, y: 680, s: 0.4, depth: 0.7, clip: 684, sinkDur: 12000, wake: false }
          ],
          beats: [
            { who: "nar", say: ["On 21 June, at Scapa Flow in the Orkneys, the crews of the interned German fleet opened the sea-cocks and scuttled their own ships rather than hand them over.",
              "21 Haziran'da Orkney Adaları'ndaki Scapa Flow'da, gözetim altındaki Alman donanmasının mürettebatı, gemilerini teslim etmektense deniz musluklarını açıp onları batırdı."],
              cue: "+2 g3:sink +4 g2:sink +6 g1:sink", hold: 3000 }
          ]
        },
        {
          set: "hall", mood: "day", cam: { m: "push", at: [620, 540], k1: 1.14 },
          where: ["Versailles · the Hall of Mirrors · 28 June 1919", "Versay · Aynalı Salon · 28 Haziran 1919"],
          o: { kind: "versailles", tableX: 640, tableW: 520 },
          cast: [
            { id: "germandel", k: "minister", mus: "brush", glasses: true, x: 560, act: "sit" },
            { id: "clemenceau", k: "minister", mus: "walrus", x: 1010, face: -1 },
            { id: "wilson", k: "minister", glasses: true, x: 1130, face: -1 },
            { id: "lloydgeorge", k: "minister", mus: "walrus", x: 1250, face: -1 }
          ],
          beats: [
            { who: "nar", say: ["On 28 June 1919, five years to the day after the shots at Sarajevo, the German delegates signed the treaty in the Hall of Mirrors at Versailles.",
              "28 Haziran 1919'da, Saraybosna'daki kurşunlardan tam beş yıl sonra, Alman delegeler antlaşmayı Versay Sarayı'nın Aynalı Salonu'nda imzaladı."], cue: "+3 germandel:sign" },
            { who: "nar", say: ["It was the hall where the German Empire had been proclaimed in 1871, after France's defeat. The choice was deliberate.",
              "Burası, 1871'de Fransa'nın yenilgisinin ardından Alman İmparatorluğu'nun ilan edildiği salondu. Bu seçim bilinçliydi."], cue: "germandel:sit" },
            { who: "treaty", q: "doc", src: "Treaty of Versailles, 28 Jun 1919, Art. 231 (text as transcribed from the Avalon Project)",
              say: ["The Allied and Associated Governments affirm and Germany accepts the responsibility of Germany and her allies for causing all the loss and damage",
                "Müttefik ve Ortak Hükümetler teyit eder, Almanya da kabul eder: Almanya ve müttefikleri, bütün kayıp ve zararlara yol açmaktan sorumludur;"] },
            { who: "treaty", q: "doc", src: "Treaty of Versailles, Art. 231",
              say: ["to which the Allied and Associated Governments and their nationals have been subjected as a consequence of the war imposed upon them by the aggression of Germany and her allies.",
                "Müttefik ve Ortak Hükümetlerin ve vatandaşlarının, Almanya ve müttefiklerinin saldırısıyla kendilerine dayatılan savaşın sonucu olarak uğradıkları bütün kayıp ve zararlara."] },
            { who: "nar", say: ["Article 231 never uses the words 'war guilt'. It was written as a legal basis for reparations, and similar articles appear in the treaties with Germany's allies.",
              "231. Madde'de 'savaş suçu' sözü hiç geçmez. Tazminata hukuki bir temel olarak yazılmıştı; benzer maddeler Almanya'nın müttefikleriyle yapılan antlaşmalarda da vardır."] },
            { who: "nar", say: ["Germany lost its colonies and a large part of its territory, and its army was limited to 100,000 men. In 1921 reparations were fixed at 132 billion gold marks.",
              "Almanya sömürgelerini ve topraklarının önemli bir bölümünü yitirdi; ordusu 100.000 kişiyle sınırlandı. 1921'de savaş tazminatı 132 milyar altın mark olarak belirlendi."] }
          ]
        },
        {
          set: "map", mood: "amber", cam: { m: "pull", k0: 1.1 },
          o: { view: "europe", title: ["Europe after the war", "Savaştan sonra Avrupa"], sub: ["New states, 1918–1920", "Yeni devletler, 1918–1920"],
            places: ["warsaw", "belgrade", "vienna", "budapest", "riga"],
            pins: [{ at: "warsaw", side: "n", t: 0.1, label: ["Poland", "Polonya"] }, { at: [50.08, 14.43], side: "n", t: 0.16, label: ["Czechoslovakia", "Çekoslovakya"] },
              { at: "belgrade", side: "n", t: 0.22, label: ["Serbs, Croats, Slovenes", "Sırp-Hırvat-Sloven"] }, { at: "vienna", side: "n", t: 0.28, label: ["Austria", "Avusturya"] },
              { at: "budapest", side: "n", t: 0.34 }, { at: "riga", side: "n", t: 0.4, label: ["Baltic states", "Baltık devletleri"] }] },
          beats: [
            { who: "nar", say: ["Other treaties followed with Austria, Hungary and Bulgaria. New states appeared on the map: Poland, Czechoslovakia and the Kingdom of Serbs, Croats and Slovenes.",
              "Avusturya, Macaristan ve Bulgaristan ile başka antlaşmalar izledi. Haritada yeni devletler belirdi: Polonya, Çekoslovakya ve Sırp-Hırvat-Sloven Krallığı."] },
            { who: "nar", say: ["The League of Nations was created. But the United States Senate refused to ratify the treaty, and America never joined the League.",
              "Milletler Cemiyeti kuruldu. Ama ABD Senatosu antlaşmayı onaylamayı reddetti ve Amerika Cemiyet'e hiç katılmadı."] }
          ]
        }
      ]
    },
    {
      title: ["From Samsun to Lausanne", "Samsun'dan Lozan'a"],
      when: ["1919–1923", "1919–1923"],
      shots: [
        {
          set: "map", mood: "amber", cam: { m: "push", at: "samsun", k1: 1.1 },
          o: { view: "turkey", title: ["Anatolia, 1919", "Anadolu, 1919"], sub: ["Occupation and resistance", "İşgal ve direniş"],
            places: ["istanbul", "samsun", "ankara", "erzurum"],
            areas: [{ pts: [[38.0, 26.3], [37.9, 27.9], [38.6, 28.6], [39.3, 28.1], [39.4, 26.8], [38.8, 26.3]], side: "e", at: [0.08, 0.25] }],
            pins: [{ at: [38.42, 27.14], side: "e", t: 0.1, label: ["İzmir, 15 May", "İzmir, 15 Mayıs"] }, { at: "samsun", side: "k", t: 0.5, label: ["Samsun, 19 May", "Samsun, 19 Mayıs"] }],
            routes: [{ pts: ["samsun", [40.65, 35.83], "erzurum", [39.75, 37.02], "ankara"], side: "k", ship: false, at: [0.6, 0.95] }],
            rings: [{ at: "istanbul", t: 0.2, r: 30 }] },
          beats: [
            { who: "nar", say: ["The armistice was followed by occupation. Allied troops held the Straits and parts of Anatolia, and on 15 May 1919 Greek troops landed at İzmir.",
              "Mütarekeyi işgal izledi. Müttefik askerleri Boğazları ve Anadolu'nun bazı bölgelerini tuttu; 15 Mayıs 1919'da da Yunan askerleri İzmir'e çıktı."] },
            { who: "nar", say: ["Four days later, on 19 May 1919, Mustafa Kemal Pasha landed at Samsun on the Black Sea coast, officially as an army inspector, with a small staff.",
              "Dört gün sonra, 19 Mayıs 1919'da Mustafa Kemal Paşa, resmen bir ordu müfettişi olarak, küçük bir kurmay heyetiyle Karadeniz kıyısındaki Samsun'a çıktı."] }
          ]
        },
        {
          set: "sea", mood: "dawn", cam: { m: "push", at: [700, 700], k1: 1.1 },
          where: ["Samsun · 19 May 1919", "Samsun · 19 Mayıs 1919"],
          o: { coast: "right", clouds: 6 },
          cast: [
            { id: "bandirma", k: "ship", ship: "steamer", x: 400, y: 715, s: 0.75, move: [150, 620, 0, 0.4] },
            { id: "boat", k: "boat", x: 700, y: 772, s: 0.9, men: 5, move: [700, 1180, 0.4, 0.85] }
          ],
          beats: [
            { who: "nar", say: ["He had crossed from Istanbul on an old steamer, the Bandırma. In Turkey this day marks the start of the War of Independence, and it is a national holiday.",
              "İstanbul'dan eski bir vapur olan Bandırma ile gelmişti. Türkiye'de bu gün Kurtuluş Savaşı'nın başlangıcı sayılır ve ulusal bayram olarak kutlanır."] },
            { who: "nar", say: ["Years later, in his great speech of 1927 known as Nutuk, Atatürk recalled the resolve he had reached on landing:",
              "Yıllar sonra, Nutuk olarak bilinen 1927 tarihli büyük konuşmasında Atatürk, karaya çıktığında vardığı kararı şöyle anlatacaktı:"] },
            { who: "kemal", q: "para", src: "Nutuk (speech of 15–20 Oct 1927), modern Turkish rendering as quoted in the TBMM record of 10 Jan 2019; the 1927 wording was not checked; a retrospective account of May 1919",
              say: ["Such a nation had better perish than live in captivity.", "Böyle bir millet, esir yaşamaktansa mahvolsun, daha iyidir."] },
            { who: "kemal", q: "doc", src: "Nutuk (1927), recalling his resolve in May 1919: documented as a 1927 text, not a verified 1919 utterance",
              say: ["Either independence or death!", "Ya istiklâl ya ölüm!"], hold: 1000 }
          ]
        },
        {
          set: "hall", mood: "day", cam: { m: "push", at: [800, 480], k1: 1.1 },
          where: ["Ankara · the Grand National Assembly · 23 April 1920", "Ankara · Büyük Millet Meclisi · 23 Nisan 1920"],
          o: { kind: "parliament", flag: "tr", cheer: 0.7, hats: ["fez", "kalpak", "bare", "turban"] },
          cast: [{ id: "dep", k: "minister", side: "tr", mus: "brush", x: 800 }],
          beats: [
            { who: "nar", say: ["Congresses at Erzurum and Sivas in the summer of 1919 united the resistance. On 23 April 1920 a Grand National Assembly opened in Ankara.",
              "1919 yazında Erzurum ve Sivas kongreleri direnişi birleştirdi. 23 Nisan 1920'de Ankara'da Büyük Millet Meclisi açıldı."] },
            { who: "nar", say: ["A month earlier, on 16 March 1920, the Allies had formally occupied Istanbul, raided the Ottoman parliament and arrested deputies.",
              "Bir ay önce, 16 Mart 1920'de, müttefikler İstanbul'u resmen işgal etmiş, Osmanlı Meclis-i Mebusanı'nı basıp mebusları tutuklamıştı."] }
          ]
        },
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [620, 560], k1: 1.12 },
          where: ["Sèvres, near Paris · 10 August 1920", "Paris yakınlarında Sevr · 10 Ağustos 1920"],
          o: { kind: "palace", plain: true, windows: 3, props: [{ k: "table", x: 640, w: 520, cloth: true, papers: 3, front: true }] },
          cast: [
            { id: "otd", k: "minister", side: "tr", mus: "brush", x: 560, act: "sit" },
            { id: "a1", k: "diplomat", x: 1010, face: -1 }, { id: "a2", k: "diplomat", x: 1130, face: -1 }, { id: "a3", k: "officer", side: "fr", x: 1250, face: -1 }
          ],
          beats: [
            { who: "nar", say: ["On 10 August 1920 the Sultan's government signed the Treaty of Sèvres. It left the Turks only part of Anatolia and put the Straits under international control.",
              "10 Ağustos 1920'de Padişahın hükümeti Sevr Antlaşması'nı imzaladı. Antlaşma Türklere Anadolu'nun yalnızca bir bölümünü bırakıyor, Boğazları uluslararası denetime veriyordu."], cue: "+3 otd:sign" },
            { who: "nar", say: ["The Ankara government rejected it, and Sèvres was never ratified. The war went on: against Armenia in the east, France in the south and, above all, Greece in the west.",
              "Ankara hükümeti antlaşmayı reddetti; Sevr hiçbir zaman onaylanmadı. Savaş sürdü: doğuda Ermenistan'a, güneyde Fransa'ya ve her şeyden önce batıda Yunanistan'a karşı."], cue: "otd:sit" }
          ]
        },
        {
          set: "field", mood: "dawn", cam: { m: "panR", hand: 0.8 },
          where: ["Western Anatolia · 26 August 1922", "Batı Anadolu · 26 Ağustos 1922"],
          o: { bursts: 2, every: 2400, wire: false, trees: "poplar" },
          cast: [
            { id: "b1", k: "soldier", side: "tr", act: "charge", move: [60, 980, 0.1, 0.85] },
            { id: "b2", k: "soldier", side: "tr", act: "charge", move: [-120, 820, 0.13, 0.88] },
            { id: "b3", k: "officer", side: "tr", act: "run", move: [-300, 660, 0.16, 0.9] }
          ],
          beats: [
            { who: "nar", say: ["On 26 August 1922 the Turkish army launched its Great Offensive. On 9 September it entered İzmir.",
              "26 Ağustos 1922'de Türk ordusu Büyük Taarruz'u başlattı. 9 Eylül'de İzmir'e girdi."] },
            { who: "nar", say: ["On 1 November 1922 the Grand National Assembly abolished the sultanate. Mehmed VI Vahdettin, the last sultan, left Istanbul aboard a British warship.",
              "1 Kasım 1922'de Büyük Millet Meclisi saltanatı kaldırdı. Son padişah VI. Mehmed Vahdettin bir İngiliz savaş gemisiyle İstanbul'dan ayrıldı."] }
          ]
        },
        {
          set: "hall", mood: "day", cam: { m: "push", at: [620, 540], k1: 1.12 },
          where: ["Lausanne, Switzerland · 24 July 1923", "Lozan, İsviçre · 24 Temmuz 1923"],
          o: { kind: "palace", windows: 3, outside: "trees", props: [{ k: "table", x: 640, w: 520, cloth: true, papers: 4, front: true }] },
          cast: [
            { id: "ismet", k: "minister", hat: "bare", mus: "brush", x: 560, act: "sit" },
            { id: "l1", k: "diplomat", hat: "bare", x: 1010, face: -1 }, { id: "l2", k: "diplomat", hat: "bare", x: 1130, face: -1 },
            { id: "l3", k: "diplomat", hat: "bare", mus: "walrus", x: 1250, face: -1 }
          ],
          beats: [
            { who: "nar", say: ["On 24 July 1923, at Lausanne in Switzerland, İsmet Pasha signed a new peace with the Allies. Turkey's independence and its frontiers were recognised.",
              "24 Temmuz 1923'te İsviçre'nin Lozan şehrinde İsmet Paşa müttefiklerle yeni bir barış imzaladı. Türkiye'nin bağımsızlığı ve sınırları tanındı."], cue: "+3 ismet:sign" },
            { who: "nar", say: ["The capitulations were abolished. On 29 October 1923 the Republic of Turkey was proclaimed. The Ottoman Empire had passed into history.",
              "Kapitülasyonlar kaldırıldı. 29 Ekim 1923'te Türkiye Cumhuriyeti ilan edildi. Osmanlı Devleti tarihe karışmıştı."], cue: "ismet:sit" }
          ]
        }
      ]
    },
    {
      title: ["The Cost of the War and Its Memory", "Savaşın Bedeli ve Hafızası"],
      when: ["1914–1918, and after", "1914–1918 ve sonrası"],
      shots: [
        {
          set: "map", mood: "amber", cam: { m: "pull", k0: 1.12 },
          o: { view: "europe", title: ["The cost", "Bedel"], sub: ["The war in numbers", "Rakamlarla savaş"],
            notes: [{ at: [55, -6], t: 0.08, text: ["Mobilised: 65–70 million", "Seferber edilen: 65–70 milyon"] },
              { at: [49, -7], t: 0.25, text: ["Soldiers dead: 8.5–10 million", "Ölen asker: 8,5–10 milyon"] },
              { at: [43, -7], t: 0.45, text: ["Civilians dead: 6–13 million", "Ölen sivil: 6–13 milyon"] }] },
          beats: [
            { who: "nar", say: ["Between 65 and 70 million men were mobilised in the war. Some 8.5 to 10 million soldiers died, and more than 20 million were wounded.",
              "Savaşta 65 ile 70 milyon arasında insan silah altına alındı. 8,5 ile 10 milyon arasında asker öldü, 20 milyondan fazlası yaralandı."] },
            { who: "nar", say: ["Estimates of civilian deaths range from about 6 to 13 million, depending on how famine and disease are counted.",
              "Sivil ölümlerin tahmini, kıtlık ve salgınların nasıl sayıldığına bağlı olarak 6 ile 13 milyon arasında değişir."] },
            { who: "nar", say: ["Artillery, not the machine gun or gas, was the great killer. Gas harmed more than a million men but killed relatively few: some 90,000 to 100,000.",
              "Asıl öldüren makineli tüfek ya da gaz değil, topçuydu. Gaz bir milyonu aşkın kişiye zarar verdi ama görece az kişiyi öldürdü: 90.000 ile 100.000 arası."] }
          ]
        },
        {
          set: "field", mood: "dusk", cam: { m: "push", k1: 1.08 },
          where: ["Anatolia and the Levant", "Anadolu ve Doğu Akdeniz"],
          o: { bursts: 0, wire: false, stumps: false, trees: "poplar" },
          cast: [
            { id: "m1", k: "woman", hat: "bun", col: "#2a2624", x: 620 }, { id: "m2", k: "child", x: 700 },
            { id: "m3", k: "civ", hat: "fez", x: 980, face: -1, act: "bow" }
          ],
          beats: [
            { who: "nar", say: ["The Ottoman Empire mobilised some 2.8 to 2.9 million men. By one detailed count, 771,844 of its soldiers died, more of them from disease than in battle.",
              "Osmanlı Devleti 2,8 ile 2,9 milyon arasında asker seferber etti. Ayrıntılı bir hesaba göre askerlerinden 771.844'ü öldü; bunların çoğu çarpışmada değil, hastalıktan öldü."] },
            { who: "nar", say: ["Ottoman civilian losses were far larger still. Famine struck Syria and Mount Lebanon, and epidemics, flight and deportation swept across Anatolia.",
              "Osmanlı sivil kayıpları çok daha büyüktü. Suriye'yi ve Lübnan Dağı'nı kıtlık vurdu; Anadolu'yu salgınlar, göçler ve sürgünler kasıp kavurdu."] },
            { who: "nar", say: ["Among civilians the Ottoman Armenians suffered most. Deportations and massacres from 1915 killed an estimated 600,000 to 1.5 million people.",
              "Siviller arasında en ağır kaybı Osmanlı Ermenileri verdi. 1915'ten itibaren tehcir ve katliamlarda tahminen 600.000 ile 1,5 milyon arasında insan öldü."] },
            { who: "nar", say: ["Most historians and many states call this a genocide. The Turkish state rejects the term, and the question remains bitterly contested.",
              "Tarihçilerin çoğu ve pek çok devlet bunu soykırım olarak niteler. Türkiye devleti bu nitelendirmeyi reddeder; konu bugün de derin bir tartışma konusudur."] },
            { who: "nar", say: ["Assyrian communities were devastated too, and after the war Greeks and Turks were uprooted in a vast exchange of populations. Perhaps 13 to 15 per cent of the empire's people died.",
              "Süryani toplulukları da büyük yıkıma uğradı; savaştan sonra Rumlar ve Türkler büyük bir nüfus mübadelesiyle yurtlarından koparıldı. İmparatorluk nüfusunun belki yüzde 13–15'i öldü."] }
          ]
        },
        {
          set: "square", mood: "storm", cam: { m: "push", k1: 1.08 },
          where: ["11 November, every year", "Her yıl 11 Kasım"],
          o: { building: "townhall", steps: true, crowd: { hats: ["bowler", "bare", "womanhat", "flatcap", "cap"] } },
          cast: [{ id: "bug", k: "soldier", side: "uk", yr: 1918, x: 800, y: 624, s: 0.6, depth: 0.46, act: "attention", rifle: false }],
          beats: [
            { who: "nar", say: ["After the war, nations built memorials and set aside days to remember. In Britain and France, 11 November became a day of silence.",
              "Savaştan sonra uluslar anıtlar dikti ve anma günleri belirledi. Britanya'da ve Fransa'da 11 Kasım bir sessizlik günü oldu."] },
            { pause: 4000 },
            { who: "nar", say: ["In 1920 unknown soldiers were buried in London and in Paris, to stand for all the dead who had no known grave.",
              "1920'de Londra'da ve Paris'te, mezarı bilinmeyen bütün ölüleri temsil etmek üzere kimliği belirsiz askerler toprağa verildi."] }
          ]
        },
        {
          set: "beach", mood: "dusk", cam: { m: "pull", k0: 1.1 },
          where: ["Gallipoli · today", "Gelibolu · bugün"],
          o: { sphinx: true },
          beats: [
            { who: "nar", say: ["In Australia and New Zealand, 25 April, the day of the Gallipoli landings, became Anzac Day. In Turkey, 18 March is marked as the day of the Çanakkale victory.",
              "Avustralya ve Yeni Zelanda'da Gelibolu çıkarmalarının günü olan 25 Nisan, Anzak Günü oldu. Türkiye'de ise 18 Mart, Çanakkale Zaferi'nin yıl dönümü olarak anılır."] },
            { who: "nar", say: ["Every year people from these countries meet on the beaches and hills where their great-grandparents fought. Memory can divide, but here it also brings people together.",
              "Her yıl bu ülkelerden insanlar, büyük dedelerinin savaştığı sahillerde ve tepelerde buluşur. Hafıza insanları ayırabilir; ama burada bir araya da getirir."] }
          ]
        },
        {
          set: "map", mood: "amber", cam: { m: "pull", k0: 1.14 },
          o: { view: "europe", title: ["Four empires", "Dört imparatorluk"], sub: ["Gone by 1922", "1922'ye kadar yok oldu"],
            places: ["berlin", "vienna", "petrograd", "istanbul"],
            pins: [{ at: "berlin", side: "k", t: 0.1, label: ["German Empire", "Alman İmparatorluğu"] }, { at: "vienna", side: "k", t: 0.16, label: ["Austria-Hungary", "Avusturya-Macaristan"] },
              { at: "petrograd", side: "k", t: 0.22, label: ["Russian Empire", "Rus İmparatorluğu"] }, { at: "istanbul", side: "k", t: 0.28, label: ["Ottoman Empire", "Osmanlı Devleti"] }] },
          beats: [
            { who: "nar", say: ["The war destroyed four empires: the German, the Austro-Hungarian, the Russian and the Ottoman. From their ruins came new nations, new borders and new conflicts.",
              "Savaş dört imparatorluğu yıktı: Alman, Avusturya-Macaristan, Rus ve Osmanlı. Yıkıntılarından yeni uluslar, yeni sınırlar ve yeni çatışmalar doğdu."] },
            { who: "nar", say: ["Its survivors called it the Great War, and hoped there would never be another like it. Twenty-one years later, another world war began.",
              "Hayatta kalanlar ona Büyük Savaş dedi ve bir benzerinin asla yaşanmamasını umdu. Yirmi bir yıl sonra yeni bir dünya savaşı başladı."] }
          ]
        }
      ]
    }
  ]
});
