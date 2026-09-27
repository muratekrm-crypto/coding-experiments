/* The Great War — films for 1915 (January–December).
   Screenplay format: see docs/film-dsl.md. Every part runs at least two minutes.
   Facts follow research/y1915.md (with its corrections), research/myths.md and the Gallipoli totals in research/y1916.md.
   Quotation marks in subtitles: q:"doc" documented, q:"para" close paraphrase, q:"att" attributed. */

Object.assign(GW.SPEAKERS, {
  fisher: ["Admiral Lord Fisher", "Amiral Lord Fisher"], hankey: ["Maurice Hankey", "Maurice Hankey"],
  warcouncil: ["War Council minutes", "Savaş Konseyi tutanağı"], kress: ["Kress von Kressenstein", "Kress von Kressenstein"],
  deAdmiralty: ["German Admiralty declaration", "Alman Amiralliği bildirisi"], usnote: ["US note to Germany", "ABD'nin Almanya'ya notası"],
  embassy: ["German Embassy notice", "Alman Büyükelçiliği ilanı"], kusmanek: ["General Hermann Kusmanek", "General Hermann Kusmanek"],
  mackensen: ["General August von Mackensen", "General August von Mackensen"], morgenthau: ["Ambassador Henry Morgenthau", "Büyükelçi Henry Morgenthau"],
  stopford: ["General Sir Frederick Stopford", "General Sir Frederick Stopford"], malone: ["Lt-Col. William Malone", "Yarbay William Malone"],
  nixon: ["General Sir John Nixon", "General Sir John Nixon"], putnik: ["Field Marshal Radomir Putnik", "Mareşal Radomir Putnik"],
  peterSerbia: ["King Peter I of Serbia", "Sırbistan Kralı I. Petar"], ferdinandBg: ["Tsar Ferdinand of Bulgaria", "Bulgar Çarı Ferdinand"],
  gahan: ["Rev. Stirling Gahan", "Rahip Stirling Gahan"], signal: ["Flag signal", "Bayrak işareti"],
  sailorTr: ["An Ottoman sailor", "Bir Osmanlı denizcisi"], soldierIn: ["An Indian soldier", "Bir Hintli asker"],
  soldierRs: ["A Serbian soldier", "Bir Sırp askeri"]
});

/* ======================= JANUARY 1915 ======================= */
GW.film("1915-01", {
  title: ["Sarıkamış", "Sarıkamış"],
  date: ["January 1915", "Ocak 1915"],
  mood: "snow",
  poster: [0, 1, 0.55],
  topics: [
    {
      title: ["The Catastrophe Ends", "Felaketin Sonu"],
      when: ["22 December 1914 to mid-January 1915", "22 Aralık 1914 – Ocak 1915 ortası"],
      shots: [
        {
          set: "map", mood: "amber", cam: { m: "push", at: "sarikamis", k1: 1.2 },
          o: { view: "sarikamis", title: ["The Caucasus front", "Kafkas Cephesi"], sub: ["Enver's winter offensive", "Enver Paşa'nın kış taarruzu"],
            places: ["sarikamis", "erzurum", "kars", "allahuekber", "koprukoy", "ardahan"], stamp: ["Third Army", "3. Ordu"],
            fronts: [{ key: "caucasus1914", side: "c", at: [0.02, 0.2], w: 4 }],
            arrows: [{ from: [40.66, 41.96], to: "sarikamis", side: "c", at: [0.36, 0.6], bend: 0.3, w: 22, label: ["X Corps", "X. Kolordu"] },
              { from: [40.2, 42.02], to: "sarikamis", side: "c", at: [0.42, 0.66], bend: -0.2, w: 22, label: ["IX Corps", "IX. Kolordu"] },
              { from: "kars", to: "sarikamis", side: "e", at: [0.8, 0.96], w: 18, bend: 0.1 }],
            rings: [{ at: "sarikamis", t: 0.62, r: 36 }] },
          beats: [
            { who: "nar", say: ["On 22 December 1914 the Minister of War, Enver Pasha, sent the Ottoman Third Army on the attack in the Caucasus mountains, in the depth of winter.",
              "22 Aralık 1914'te Harbiye Nazırı Enver Paşa, Osmanlı Üçüncü Ordusu'yla kışın en sert günlerinde Kafkasya'nın karlı dağlarında taarruza geçti."] },
            { who: "nar", say: ["His plan was daring. Two army corps would cross the Allahuekber Mountains, get behind the Russians and trap them at the railhead of Sarıkamış.",
              "Planı çok cüretliydi: iki kolordu Allahuekber Dağları'nı aşacak, Rusların gerisine dolanacak ve onları demiryolunun ucundaki Sarıkamış'ta kıskaca alacaktı."] },
            { who: "nar", say: ["On paper the army counted 112,000 to 118,000 men, but only about 75,000 were fighting soldiers. Many had no proper winter clothing.",
              "Kâğıt üzerinde ordunun mevcudu 112.000 ile 118.000 arasındaydı; ama savaşan asker ancak 75.000 kadardı. Pek çoğunun doğru dürüst kışlık giysisi yoktu."] }
          ]
        },
        {
          set: "mountain", mood: "snow", fx: "snow", cam: "panL",
          where: ["The heights around Sarıkamış · late December 1914", "Sarıkamış sırtları · Aralık 1914 sonu"],
          o: { snow: true, column: true, n: 26, period: 110000 },
          cast: [
            { id: "s1", k: "soldier", side: "tr", yr: 1914, x: 260, act: "limp", move: [220, 620, 0.02, 0.5] },
            { id: "s2", k: "soldier", side: "tr", yr: 1914, x: 520, act: "limp", move: [440, 820, 0.05, 0.55] },
            { id: "s3", k: "soldier", side: "tr", yr: 1914, x: 980, face: -1, act: "kneel" },
            { id: "r1", k: "soldier", side: "ru", yr: 1914, x: 1380, face: -1, act: "aim", t0: 0.45 }
          ],
          beats: [
            { who: "nar", say: ["The columns climbed narrow tracks through blizzards, far below freezing. Thousands of men froze or fell behind before they ever saw the enemy.",
              "Kollar tipide, sıfırın çok altındaki soğukta dar patikalardan tırmandı. Binlerce asker daha düşmanı görmeden dondu ya da yolda kaldı."] },
            { who: "nar", say: ["At the end of December the leading units reached the edge of Sarıkamış, exhausted and far fewer than planned. The Russians rushed in reinforcements by rail.",
              "Aralık sonunda öncü birlikler bitkin bir hâlde ve planlanandan çok daha az sayıda Sarıkamış'ın eteklerine ulaştı. Ruslar demiryoluyla hemen takviye getirdi."] },
            { who: "nar", say: ["For days the two sides fought in the streets and on the slopes around the town. The Russian defenders suffered from the cold too, but they held on.",
              "Günlerce iki taraf kasabanın sokaklarında ve çevresindeki yamaçlarda çarpıştı. Rus savunucular da soğuktan çok çekti, ama mevzilerini bırakmadı."],
              cue: "+1.5 boom:1150:700:0.8:0.6 +4 boom:760:720:0.9:0.6 r1:aim +6 muzzle:1330:640:0.8 +7.5 boom:1300:690:0.7:0.6" },
            { who: "nar", say: ["By about 4 January the envelopment had collapsed. What remained of the IX Corps, its commander and staff among them, was surrounded and captured.",
              "4 Ocak'a doğru çevirme harekâtı çökmüştü. IX. Kolordu'dan geriye kalanlar, komutanı ve karargâhıyla birlikte kuşatılıp esir alındı."],
              cue: "+2 s3:raise +3 s2:stop" }
          ]
        },
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [800, 560], k1: 1.1 },
          where: ["Third Army headquarters · January 1915", "Üçüncü Ordu karargâhı · Ocak 1915"],
          o: { kind: "tent" },
          cast: [
            { id: "enver", k: "pasha", x: 560, face: 1 },
            { id: "hafizhakki", k: "officer", side: "tr", hat: "kalpak", x: 1040, face: -1, act: "attention" }
          ],
          beats: [
            { who: "nar", say: ["Enver handed the shattered army to Hafız Hakkı Pasha, the young commander of the X Corps, and returned to Constantinople.",
              "Enver, dağılan orduyu X. Kolordu'nun genç komutanı Hafız Hakkı Paşa'ya bırakıp İstanbul'a döndü."],
              cue: "+3 enver:point:1.5 +7 hafizhakki:salute" },
            { who: "nar", say: ["Turkish historians date the encirclement operation from 22 December to 5 January. Western accounts end the battle, with the last fighting, on 17 January.",
              "Türk tarihçiler çevirme harekâtını 22 Aralık – 5 Ocak arasına tarihler. Batılı kaynaklar ise son çarpışmalarla birlikte muharebeyi 17 Ocak'ta bitirir."] }
          ]
        },
        {
          set: "hall", mood: "amber", cam: "panR",
          where: ["Erzurum · a military hospital", "Erzurum · bir askerî hastane"],
          o: { kind: "hospital" },
          cast: [
            { id: "n1", k: "nurse", x: 540, face: 1 },
            { id: "doc", k: "officer", side: "tr", hat: "fez", sword: false, x: 820, face: -1, act: "read", paper: true },
            { id: "w1", k: "soldier", side: "tr", yr: 1914, rifle: false, pack: false, x: 1180, face: -1, act: "limp", move: [1300, 1060, 0.1, 0.6] }
          ],
          beats: [
            { who: "nar", say: ["Behind the lines, typhus swept through the crowded hospitals of Erzurum, then along the roads to Erzincan, Harput, Diyarbakır and beyond.",
              "Cephe gerisinde tifüs, Erzurum'un tıklım tıklım hastanelerini kasıp kavurdu; oradan yollar boyunca Erzincan'a, Harput'a, Diyarbakır'a ve ötesine yayıldı."] },
            { who: "nar", say: ["Doctors, nurses and townspeople died with the soldiers. On 12 February typhus killed the army's new commander, Hafız Hakkı Pasha, in Erzurum.",
              "Askerlerle birlikte doktorlar, hemşireler ve kasaba halkı da öldü. 12 Şubat'ta tifüs, ordunun yeni komutanı Hafız Hakkı Paşa'yı da Erzurum'da alıp götürdü."] }
          ]
        },
        {
          set: "mountain", mood: "snow", fx: "snow", cam: "pull",
          where: ["Allahuekber Mountains · the reckoning", "Allahuekber Dağları · bilanço"],
          o: { snow: true },
          cue: "d1:fall d2:fall",
          cast: [
            { id: "d1", k: "soldier", side: "tr", yr: 1914, x: 520, face: 1 },
            { id: "d2", k: "soldier", side: "tr", yr: 1914, x: 860, face: -1 },
            { id: "s1", k: "soldier", side: "tr", yr: 1914, x: 1220, face: -1, act: "limp", move: [1320, 1080, 0.05, 0.95] }
          ],
          beats: [
            { who: "nar", say: ["How many were lost? Fevzi Çakmak, later Chief of the General Staff, counted about 60,000: 33,000 killed, 10,000 dead in hospital, 7,000 captured, 10,000 wounded.",
              "Kayıp ne kadardı? Sonradan Genelkurmay Başkanı olan Fevzi Çakmak 60.000 kadar kayıp saydı: 33.000 şehit, hastanede ölen 10.000, esir 7.000, yaralı 10.000."] },
            { who: "nar", say: ["Cold and sickness took tens of thousands of lives. Estimates of those who died of frost and disease run from about 20,000 to 30,000.",
              "Soğuk ve hastalık on binlerce can aldı. Donarak ya da hastalıktan ölenler için yapılan tahminler 20.000 ile 30.000 arasında değişir."] },
            { who: "nar", say: ["The famous '90,000 frozen' is not a count. It is the highest estimate, and it seems to mix up the army's whole strength with its losses.",
              "Meşhur '90.000 asker dondu' sözü bir sayım değildir. En yüksek tahmindir ve ordunun toplam mevcuduyla kaybını birbirine karıştırıyor gibi görünür."] },
            { who: "nar", say: ["Nor did the men die 'without firing a shot'. They fought hard battles in the snow. The failure lay in the plan, the season and the lack of supplies.",
              "Askerler 'tek kurşun atmadan' da ölmedi; karın içinde çetin muharebeler verdiler. Başarısızlığın nedeni plandaydı, mevsimdeydi ve ikmalin yokluğundaydı."] }
          ]
        }
      ]
    },
    {
      title: ["Toward the Canal", "Kanal'a Doğru"],
      when: ["January 1915", "Ocak 1915"],
      shots: [
        {
          set: "map", mood: "amber", cam: { m: "push", at: "ismailia", k1: 1.15 },
          o: { view: "sinai", title: ["Sinai and the Canal", "Sina ve Kanal"], sub: ["The first Canal expedition", "Birinci Kanal Harekâtı"],
            places: ["beersheba", "ismailia", "suez", "portsaid", "cairo", "gaza", "jerusalem"],
            fronts: [{ key: "suez", side: "e", at: [0.04, 0.2], w: 5, label: ["Suez Canal", "Süveyş Kanalı"] }],
            pins: [{ at: "cairo", side: "e", t: 0.3, label: ["British protectorate", "İngiliz himayesi"] }],
            routes: [{ pts: ["beersheba", [30.95, 34.05], [30.7, 33.2], [30.6, 32.45]], side: "c", at: [0.6, 0.95], ship: false, label: ["Cemal Pasha's force", "Cemal Paşa'nın kuvvetleri"] }] },
          beats: [
            { who: "nar", say: ["Far to the south-west a second Ottoman offensive was under way. Its target was the Suez Canal, the lifeline joining Britain to India and Australia.",
              "Güneybatıda, çok uzaklarda ikinci bir Osmanlı taarruzu başlamıştı. Hedefi, Britanya'yı Hindistan'a ve Avustralya'ya bağlayan can damarı Süveyş Kanalı'ydı."] },
            { who: "nar", say: ["Egypt had been nominally Ottoman since 1517. In December 1914 Britain declared it a protectorate and deposed the Khedive, who had sided with Constantinople.",
              "Mısır, 1517'den beri kâğıt üzerinde Osmanlı'ya bağlıydı. Britanya, Aralık 1914'te onu himayesine aldığını ilan etti ve İstanbul'dan yana olan Hidiv'i tahttan indirdi."] },
            { who: "nar", say: ["In mid-January an expeditionary force of 20,000 to 25,000 men set out from southern Palestine into the Sinai: more than 200 kilometres of sand and rock.",
              "Ocak ortasında 20.000 ile 25.000 kişilik bir sefer kuvveti, güney Filistin'den Sina Çölü'ne girdi: önlerinde 200 kilometreyi aşan kum ve kayalık vardı."] }
          ]
        },
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [800, 540], k1: 1.12 },
          where: ["Damascus · Fourth Army headquarters", "Şam · Dördüncü Ordu karargâhı"],
          o: { kind: "office", mapView: "sinai", outside: "city", city: "damascus", hour: 21 },
          cast: [
            { id: "cemal", k: "pasha", x: 560, face: 1 },
            { id: "kress", k: "officer", side: "de", hat: "kalpak", x: 1040, face: -1 }
          ],
          beats: [
            { who: "nar", say: ["The expedition was led by Cemal Pasha, the Navy Minister, now commanding the Fourth Army in Syria. He was one of the three most powerful men in the empire.",
              "Harekâtı, Bahriye Nazırı ve artık Suriye'deki Dördüncü Ordu'nun komutanı olan Cemal Paşa yönetiyordu. Cemal, imparatorluğun en güçlü üç adamından biriydi."],
              cue: "+4 cemal:point:1.6" },
            { who: "nar", say: ["German officers helped to plan the march, among them Friedrich Kress von Kressenstein. Sources differ on his post: chief of staff, or adviser.",
              "Yürüyüşün planlanmasında Alman subaylar da görev aldı; bunlardan biri Friedrich Kress von Kressenstein'dı. Kaynaklar onun kurmay başkanı mı, danışman mı olduğunda ayrılır."] },
            { who: "nar", say: ["They hoped a successful crossing would spark a rising against the British in Egypt. Even a short closure of the Canal would be a heavy blow to Britain.",
              "Kanal'ın geçilmesinin Mısır'da İngilizlere karşı bir ayaklanma başlatacağını umuyorlardı. Kanal'ı kısa bir süre bile kapatmak Britanya'ya ağır bir darbe olacaktı."] }
          ]
        },
        {
          set: "desert", mood: "night", cam: "panR",
          where: ["The Sinai desert · January 1915", "Sina Çölü · Ocak 1915"],
          o: { column: true, n: 18 },
          cast: [
            { id: "cam1", k: "camel", rider: false, x: 160, y: 790, s: 1.25, depth: 0.95, move: [100, 1000, 0, 1] },
            { id: "cam2", k: "camel", rider: false, x: -200, y: 790, s: 1.2, depth: 0.95, move: [-260, 700, 0.1, 1] },
            { id: "cart1", k: "cart", x: -400, y: 790, s: 1.1, depth: 0.95, move: [-420, 420, 0.15, 1] },
            { id: "s1", k: "soldier", side: "tr", yr: 1914, x: 480, act: "march", move: [420, 1200, 0, 1] },
            { id: "s2", k: "soldier", side: "tr", yr: 1914, x: 300, act: "march", move: [240, 1020, 0.02, 1] }
          ],
          beats: [
            { who: "nar", say: ["Water was the real enemy. The troops marched mostly by night and rested by day, while thousands of camels carried water from one well to the next.",
              "Asıl düşman susuzluktu. Askerler çoğunlukla geceleri yürüyüp gündüzleri dinlendi; binlerce deve suyu bir kuyudan ötekine taşıdı."] },
            { who: "nar", say: ["They hauled sheet-metal pontoon boats across the sand. At the Canal the boats would be launched to ferry the first assault troops over.",
              "Saç dubaları da kumların üzerinde sürükleyerek götürdüler. Kanal'a varınca bu dubalar suya indirilecek ve ilk hücum birliklerini karşıya geçirecekti."] },
            { who: "nar", say: ["The crossing of the desert was in itself a remarkable feat of organisation and endurance. By the start of February the force was close to the Canal.",
              "Çölün geçilmesi, başlı başına büyük bir düzen ve dayanıklılık başarısıydı. Şubat başında sefer kuvveti Kanal'a iyice yaklaşmıştı."] }
          ]
        },
        {
          set: "desert", mood: "dusk", cam: { m: "push", at: [1100, 640], k1: 1.14 },
          where: ["The east bank of the Canal, near Ismailia", "Kanal'ın doğu kıyısı, İsmailiye yakınları"],
          o: { river: true, palms: true },
          cast: [
            { id: "ship", k: "ship", ship: "cruiser", x: 1180, y: 712, s: 0.34, face: -1, depth: 0.6 },
            { id: "off", k: "officer", side: "tr", hat: "kalpak", x: 520, face: 1, act: "look", binoc: true },
            { id: "s1", k: "soldier", side: "tr", yr: 1914, x: 330, face: 1, act: "crouch" },
            { id: "s2", k: "soldier", side: "tr", yr: 1914, x: 760, face: 1, act: "crouch" }
          ],
          beats: [
            { who: "nar", say: ["On the far bank waited some 30,000 defenders: mostly Indian troops, with Egyptian gunners and, in reserve, Australian and New Zealand soldiers.",
              "Karşı kıyıda 30.000 kadar savunucu bekliyordu: çoğu Hint askeriydi; yanlarında Mısırlı topçular, yedekte de Avustralyalı ve Yeni Zelandalı askerler vardı."] },
            { who: "nar", say: ["British and French warships lay in the Canal itself, their guns turned on the eastern bank. Surprise was the attackers' only real hope.",
              "Kanal'ın içinde İngiliz ve Fransız savaş gemileri bekliyordu; topları doğu kıyısına çevrilmişti. Saldıranların tek gerçek umudu baskındı."] },
            { who: "nar", say: ["In the first days of February the Ottoman troops crept up to the water's edge near Ismailia. The attack would go in on the night of 2 to 3 February.",
              "Şubat'ın ilk günlerinde Osmanlı askerleri İsmailiye yakınlarında su kıyısına kadar sokuldu. Hücum, 2'yi 3 Şubat'a bağlayan gece yapılacaktı."] }
          ]
        }
      ]
    },
    {
      title: ["The North Sea", "Kuzey Denizi"],
      when: ["19 to 24 January 1915", "19–24 Ocak 1915"],
      shots: [
        {
          set: "skyline", mood: "night", cam: { m: "rise" },
          where: ["Great Yarmouth, Norfolk · the night of 19 January 1915", "Great Yarmouth, Norfolk · 19 Ocak 1915 gecesi"],
          o: { city: "town", harbor: true, occ: "bl" },
          cast: [{ id: "z1", k: "zeppelin", x: -320, y: 250, s: 0.5 }],
          cue: "z1:move:1900:0.13",
          beats: [
            { who: "nar", say: ["On the night of 19 January 1915 two German naval airships crossed the North Sea and appeared over the coast of Norfolk, in eastern England.",
              "19 Ocak 1915 gecesi iki Alman donanma zeplini Kuzey Denizi'ni aşarak doğu İngiltere'de, Norfolk kıyılarının üzerinde belirdi."] },
            { who: "nar", say: ["Their bombs fell on Great Yarmouth, King's Lynn and nearby villages. Four people were killed and sixteen hurt: the first British civilians killed from the air.",
              "Bombalar Great Yarmouth'a, King's Lynn'e ve civar köylere düştü. Dört kişi öldü, on altı kişi yaralandı: Britanya'da havadan öldürülen ilk sivillerdi bunlar."],
              cue: "+2 boom:640:700:0.9:0.55 flash:0.3 +5.5 boom:1040:690:0.8:0.55 +8 boom:820:710:0.7:0.55" },
            { who: "nar", say: ["The Kaiser had approved raids on Britain but kept London off limits for now. In the dark, from high above, the airships could barely aim at all.",
              "Kayzer İngiltere'ye hava akınlarını onaylamış, ama Londra'yı şimdilik yasak tutmuştu. Karanlıkta ve bu yükseklikten zeplinler neredeyse hiç nişan alamıyordu."] }
          ]
        },
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [760, 560], k1: 1.12 },
          where: ["London · the Admiralty, Room 40", "Londra · Amirallik, 40 Numaralı Oda"],
          o: { kind: "office", mapView: "northsea", outside: "city", city: "london", hour: 23,
            props: [{ k: "table", x: 560, w: 300, papers: true }, { k: "telegraph", x: 470, y: 728 }] },
          cast: [
            { id: "c1", k: "clerk", x: 470, face: 1, act: "read", paper: true },
            { id: "c2", k: "clerk", x: 700, face: -1, act: "read", paper: true },
            { id: "adm", k: "admiral", x: 1080, face: -1 }
          ],
          beats: [
            { who: "nar", say: ["In London a secret team at the Admiralty, known as Room 40, was reading German naval wireless signals with codebooks captured in 1914.",
              "Londra'da Amirallik'te '40 Numaralı Oda' denen gizli bir ekip, 1914'te ele geçirilen şifre kitaplarıyla Alman donanmasının telsiz mesajlarını okuyordu."] },
            { who: "nar", say: ["On 23 January they learned that German battlecruisers under Rear-Admiral Franz Hipper would sail that night for the Dogger Bank, in the middle of the North Sea.",
              "23 Ocak'ta, Tuğamiral Franz Hipper komutasındaki Alman muharebe kruvazörlerinin o gece Kuzey Denizi'nin ortasındaki Dogger Sığlığı'na çıkacağını öğrendiler."],
              cue: "+3 c2:turn +5 adm:point:1.5" },
            { who: "nar", say: ["The Admiralty sent Vice-Admiral Sir David Beatty's battlecruisers out from Scotland, with light cruisers and destroyers, to meet them at dawn.",
              "Amirallik, Koramiral Sir David Beatty'nin muharebe kruvazörlerini, hafif kruvazörler ve muhriplerle birlikte, şafakta onları karşılamak üzere İskoçya'dan denize çıkardı."] }
          ]
        },
        {
          set: "sea", mood: "storm", cam: { m: "panR", hand: 0.4 },
          where: ["The Dogger Bank · 24 January 1915", "Dogger Sığlığı · 24 Ocak 1915"],
          o: { clouds: 10 },
          cast: [
            { id: "b2", k: "ship", ship: "bc", x: 180, y: 664, s: 0.42, face: 1 },
            { id: "lion", k: "ship", ship: "bc", x: 360, y: 770, s: 0.95, face: 1 },
            { id: "seyd", k: "ship", ship: "bc", x: 1380, y: 650, s: 0.36, face: 1 },
            { id: "bl", k: "ship", ship: "cruiser", x: 1140, y: 742, s: 0.8, face: 1, sinkDur: 16000, sinkDir: -1 }
          ],
          cue: "lion:fire b2:fire",
          beats: [
            { who: "nar", say: ["Early on 24 January the two squadrons sighted each other. Outnumbered, Hipper turned for home, and a long chase across the grey sea began.",
              "24 Ocak sabahı erkenden iki filo birbirini gördü. Sayıca üstün bir kuvvetle karşılaşan Hipper üssüne doğru döndü ve gri denizde uzun bir kovalamaca başladı."],
              cue: "+3 boom:1260:700:0.7:0.5:w +7 boom:1040:735:0.9:0.8:w" },
            { who: "nar", say: ["The British opened fire at long range. The battlecruiser Seydlitz was hit hard: a fire in her after turrets nearly blew her up.",
              "İngilizler uzak mesafeden ateş açtı. Alman muharebe kruvazörü Seydlitz ağır isabet aldı; kıç taretlerinde çıkan yangın gemiyi neredeyse havaya uçuruyordu."],
              cue: "+2 boom:1380:640:0.6:0.4 flash:0.25 +6 boom:420:745:0.8:0.9:w" },
            { who: "nar", say: ["Beatty's flagship, HMS Lion, was badly damaged and fell out of line. Confusing flag signals then turned the whole British squadron on the slowest German ship, Blücher.",
              "Beatty'nin amiral gemisi HMS Lion ağır hasar alıp saftan düştü. Karışık bayrak işaretleri yüzünden bütün İngiliz filosu en yavaş Alman gemisi Blücher'e yüklendi."],
              cue: "+1 boom:380:720:0.9:0.9 shake:6 +5 boom:1180:720:1:0.8 +8 boom:1100:740:1.1:0.8:w" },
            { who: "nar", say: ["The armoured cruiser Blücher was pounded until she rolled over and sank. Hundreds of her men died; British ships pulled survivors from the icy water.",
              "Zırhlı kruvazör Blücher alabora olup batana dek dövüldü. Mürettebatından yüzlercesi öldü; İngiliz gemileri sağ kalanları buz gibi sudan çekip çıkardı."],
              cue: "+1 boom:1150:720:1.1:0.8 flash:0.3 +2 bl:sink" }
          ]
        },
        {
          set: "map", mood: "amber", cam: { m: "pull", k0: 1.14 },
          o: { view: "northsea", title: ["The Dogger Bank", "Dogger Sığlığı"], sub: ["24 January 1915", "24 Ocak 1915"],
            places: ["wilhelmshaven", "scarborough", "scapa"], stamp: ["Blücher sunk", "Blücher battı"],
            routes: [{ pts: [[56.0, -3.2], [55.6, -0.5], [54.9, 2.0]], side: "e", at: [0.05, 0.35], label: ["Beatty", "Beatty"] },
              { pts: ["wilhelmshaven", [54.2, 6.5], [54.7, 3.2]], side: "c", at: [0.08, 0.38], label: ["Hipper", "Hipper"] }],
            rings: [{ at: [54.75, 2.6], t: 0.4, r: 40 }] },
          beats: [
            { who: "nar", say: ["The rest of Hipper's squadron escaped. Britain celebrated a victory, but the navy knew that a far greater chance had slipped away.",
              "Hipper'in filosunun geri kalanı kaçmayı başardı. Britanya bir zafer kutladı; ama donanma çok daha büyük bir fırsatın elden kaçtığını biliyordu."] },
            { who: "nar", say: ["Germany drew its own lessons. The fleet commander, Admiral von Ingenohl, was replaced, and the High Seas Fleet was handled even more cautiously.",
              "Almanya da kendi derslerini çıkardı. Filo komutanı Amiral von Ingenohl görevden alındı ve Açık Deniz Filosu daha da temkinli kullanılmaya başlandı."] },
            { who: "nar", say: ["Seydlitz's narrow escape also taught the Germans to protect their ammunition from flash fires. The British would learn that lesson later, at great cost, at Jutland.",
              "Seydlitz'in kıl payı atlattığı felaket, Almanlara cephanelerini alev sızmasına karşı korumayı öğretti. İngilizler aynı dersi sonradan Jutland'de çok ağır ödeyerek öğrenecekti."] }
          ]
        }
      ]
    }
  ]
});

/* ======================= FEBRUARY 1915 ======================= */
GW.film("1915-02", {
  title: ["The Canal and the Straits", "Kanal ve Boğaz"],
  date: ["February 1915", "Şubat 1915"],
  mood: "night",
  poster: [1, 2, 0.5],
  topics: [
    {
      title: ["The Night Attack on the Canal", "Kanal'a Gece Hücumu"],
      when: ["2 to 4 February 1915", "2–4 Şubat 1915"],
      shots: [
        {
          set: "map", mood: "amber", cam: { m: "push", at: [30.52, 32.4], k1: 1.18 },
          o: { view: [31.6, 33.2, 29.95, 31.4], title: ["The Suez Canal", "Süveyş Kanalı"], sub: ["Night of 2–3 February 1915", "2–3 Şubat 1915 gecesi"],
            places: ["ismailia", "portsaid", "suez"], rank: 3,
            fronts: [{ key: "suez", side: "e", at: [0.02, 0.15], w: 5 }],
            arrows: [{ from: [30.5, 32.85], to: [30.51, 32.37], side: "c", at: [0.3, 0.6], w: 26, bend: 0.05 }],
            notes: [{ at: [30.51, 32.37], t: 0.62, text: ["3 February, about 03:00", "3 Şubat, saat 03.00 sularında"], dx: 30, dy: 70 }] },
          beats: [
            { who: "nar", say: ["In the dark before dawn on 3 February, Ottoman troops carried their pontoons down to the Canal south of Ismailia, between Lake Timsah and the Bitter Lakes.",
              "3 Şubat'ın şafak öncesi karanlığında Osmanlı askerleri dubalarını, İsmailiye'nin güneyinde, Timsah Gölü ile Acı Göller arasında Kanal'ın kıyısına indirdi."] },
            { who: "nar", say: ["The attack began at about three in the morning. The first boats were to seize the far bank, so that bridges could be thrown across behind them.",
              "Hücum saat üç sularında başladı. İlk dubalar karşı kıyıyı tutacak, arkalarından da Kanal'ın üzerine köprüler kurulacaktı."] }
          ]
        },
        {
          set: "nml", mood: "night", cam: { m: "push", at: [800, 700], k1: 1.1, hand: 0.4 },
          where: ["The west bank of the Canal · 3 February, before dawn", "Kanal'ın batı kıyısı · 3 Şubat, şafaktan önce"],
          o: { river: true, wire: false, stumps: false },
          cast: [
            { id: "p1", k: "boat", x: 420, y: 758, s: 0.64, depth: 0.6, men: 6, move: [360, 600, 0, 0.55] },
            { id: "p2", k: "boat", x: 980, y: 762, s: 0.66, depth: 0.6, men: 6, move: [900, 1120, 0.04, 0.6] },
            { id: "p3", k: "boat", x: 1350, y: 760, s: 0.6, depth: 0.6, men: 5, move: [1420, 1250, 0.1, 0.62] },
            { id: "sentry", k: "soldier", side: "in", yr: 1915, x: 230, face: 1, act: "aim" },
            { id: "in2", k: "soldier", side: "in", yr: 1915, x: 1400, face: -1, act: "aim" }
          ],
          beats: [
            { who: "sentry", say: ["Boats! Boats on the water! Stand to, stand to!", "Dubalar! Suda dubalar var! Herkes mevziye!"],
              cue: "+1.2 flash:0.2" },
            { who: "nar", say: ["The defenders heard the boats splash into the water. Rifles, machine guns and the guns of the warships in the Canal opened up along the bank.",
              "Savunucular dubaların suya inişini duymuştu. Kıyı boyunca tüfekler, makineli tüfekler ve Kanal'daki savaş gemilerinin topları ateş açtı."],
              cue: "+1 muzzle:300:660:0.8 +1.6 muzzle:1330:660:0.8 +3 boom:520:752:0.8:0.6:w +5 boom:1040:756:0.9:0.6:w +6.5 muzzle:300:660:0.8 +8 boom:1300:752:0.7:0.6:w" },
            { who: "nar", say: ["Most pontoons were holed or sunk before they reached the middle. Only three got across; the men who landed on the west bank were killed or captured.",
              "Dubaların çoğu daha Kanal'ın ortasına varmadan delindi ya da battı. Yalnızca üçü karşıya geçebildi; batı kıyısına çıkan askerler öldürüldü ya da esir alındı."],
              cue: "+1 boom:600:756:1:0.6:w p1:sink +4 boom:1100:760:0.9:0.6:w p2:sink +6 muzzle:1330:660:0.8" },
            { who: "nar", say: ["When day broke, both sides kept up a heavy fire across the water. But the attackers could not get more men over, and the bridges were never built.",
              "Gün ağardığında iki taraf su üzerinden yoğun ateşi sürdürdü. Ama saldıranlar karşıya daha fazla asker geçiremedi; köprüler hiç kurulamadı."],
              cue: "+2 boom:760:690:1:0.5 +6 boom:1220:700:0.9:0.5" }
          ]
        },
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [800, 560], k1: 1.12 },
          where: ["Cemal Pasha's headquarters · evening of 3 February", "Cemal Paşa'nın karargâhı · 3 Şubat akşamı"],
          o: { kind: "tent" },
          cast: [
            { id: "cemal", k: "pasha", x: 560, face: 1 },
            { id: "kress", k: "officer", side: "de", hat: "kalpak", x: 1040, face: -1 }
          ],
          beats: [
            { who: "nar", say: ["On the evening of 3 February Cemal Pasha weighed up the day. His German advisers, Kress among them, wanted to attack again the next morning.",
              "3 Şubat akşamı Cemal Paşa günün hesabını yaptı. Kress'in de aralarında bulunduğu Alman danışmanları ertesi sabah yeniden saldırmak istiyordu."],
              cue: "+4 kress:point:1.6" },
            { who: "nar", say: ["Cemal refused. Surprise was lost and the Canal was strongly held. He chose to save his army, and ordered the retreat to Beersheba.",
              "Cemal buna yanaşmadı. Baskın etkisi kaybolmuş, Kanal güçlü biçimde savunuluyordu. Ordusunu kurtarmayı seçti ve Birüssebi'ye çekilme emrini verdi."],
              cue: "+3 cemal:point:1.4" }
          ]
        },
        {
          set: "desert", mood: "desert", cam: "panL",
          where: ["The Sinai · the march back", "Sina · dönüş yürüyüşü"],
          o: { column: true, n: 14 },
          cast: [
            { id: "cam1", k: "camel", x: 1300, y: 790, s: 1.2, depth: 0.95, face: -1, move: [1350, 500, 0, 1] },
            { id: "s1", k: "soldier", side: "tr", yr: 1914, x: 1000, face: -1, act: "walk", move: [1050, 250, 0, 1] },
            { id: "s2", k: "soldier", side: "tr", yr: 1914, x: 1180, face: -1, act: "walk", move: [1250, 450, 0.03, 1] }
          ],
          beats: [
            { who: "nar", say: ["The British did not follow far into the desert, and the force marched back across the Sinai largely intact.",
              "İngilizler çölün içlerine kadar takip etmedi; sefer kuvveti büyük ölçüde dağılmadan Sina'yı yeniden geçti."] },
            { who: "nar", say: ["Turkish sources put Ottoman losses at about 1,410 killed, wounded and missing, and British losses at 25 killed and 150 wounded. British records may differ.",
              "Türk kaynakları Osmanlı kaybını ölü, yaralı ve kayıp olarak 1.410 kadar, İngiliz kaybını ise 25 ölü ve 150 yaralı olarak verir. İngiliz kayıtları farklı olabilir."] },
            { who: "nar", say: ["No rising broke out in Egypt. The call to holy war, proclaimed in Constantinople in November 1914, found little echo on the banks of the Nile.",
              "Mısır'da ayaklanma çıkmadı. Kasım 1914'te İstanbul'da ilan edilen cihat çağrısı Nil kıyılarında pek karşılık bulmadı."] },
            { who: "nar", say: ["The Canal was never closed. But Britain now had to keep a large army in Egypt to guard it, and the Ottomans would come back to the Sinai in 1916.",
              "Kanal hiç kapanmadı. Ama Britanya onu korumak için Mısır'da büyük bir ordu tutmak zorunda kaldı; Osmanlılar da 1916'da Sina'ya geri dönecekti."] }
          ]
        }
      ]
    },
    {
      title: ["Guns at the Straits", "Boğaz'da Toplar"],
      when: ["January to early March 1915", "Ocak – Mart 1915 başı"],
      shots: [
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [700, 560], k1: 1.12 },
          where: ["London · the Admiralty · January 1915", "Londra · Amirallik · Ocak 1915"],
          o: { kind: "office", mapView: "straits", outside: "city", city: "london", hour: 22 },
          cast: [
            { id: "churchill", k: "minister", side: "uk", x: 600, face: 1 },
            { id: "fisher", k: "admiral", x: 1060, face: -1 }
          ],
          beats: [
            { who: "nar", say: ["At the start of 1915 the Russians, hard pressed in the Caucasus, asked their allies for help. In London, eyes turned to the Dardanelles, the gateway to Constantinople.",
              "1915'in başında Kafkasya'da sıkışan Ruslar müttefiklerinden yardım istedi. Londra'da gözler, İstanbul'un kapısı olan Çanakkale Boğazı'na çevrildi."] },
            { who: "churchill", q: "doc", src: "Churchill (First Lord of the Admiralty) to Vice-Adm. Carden, telegram of 3 January 1915 (Churchill, The World Crisis)",
              say: ["Do you consider the forcing of the Dardanelles by ships alone a practicable operation? … Importance of results would justify severe loss.",
                "Çanakkale Boğazı'nın yalnızca gemilerle zorlanmasını uygulanabilir bir harekât olarak görüyor musunuz? … Sonuçların önemi ağır kayıpları haklı kılar."],
              cue: "+2 churchill:point:1.5" },
            { who: "carden", q: "doc", src: "Vice-Adm. Carden's reply, received in London on 5 January 1915 (one transcription reads 'a large number')",
              say: ["I do not consider Dardanelles can be rushed. They might be forced by extended operations with large number of ships.",
                "Çanakkale'nin bir hamlede geçilebileceğini sanmıyorum. Çok sayıda gemiyle yürütülecek uzun soluklu harekâtla zorlanabilir."],
              cue: "fisher:read" }
          ]
        },
        {
          set: "map", mood: "amber", cam: { m: "push", at: "istanbul", k1: 1.12 },
          o: { view: "straits", title: ["The road to Constantinople", "İstanbul yolu"], sub: ["The naval plan of January 1915", "Ocak 1915 deniz planı"],
            places: ["istanbul", "canakkale", "gelibolu", "narrows"], stamp: ["War Council", "Savaş Konseyi"],
            routes: [{ pts: [[39.9, 25.9], "narrows", [40.45, 26.75], [40.8, 27.9], "istanbul"], side: "e", at: [0.08, 0.5], label: ["Allied fleet", "İtilaf donanması"] }],
            rings: [{ at: "istanbul", t: 0.52, r: 40 }] },
          beats: [
            { who: "warcouncil", q: "doc", src: "Conclusion of the War Council, 13 January 1915, minuted by its secretary Maurice Hankey (one extract reads 'as the objective')",
              say: ["…the Admiralty should prepare for a naval expedition in February to bombard and take the Gallipoli Peninsula, with Constantinople as its objective.",
                "…Amirallik, Şubat'ta Gelibolu Yarımadası'nı bombalayıp ele geçirmek üzere, hedefi İstanbul olan bir deniz seferine hazırlanmalıdır."] },
            { who: "kitchener", q: "para", src: "War Council minute of 13 January 1915, reported speech",
              say: ["We could leave off the bombardment if it did not prove effective.", "Bombardıman etkili olmazsa ona son verebiliriz."] },
            { who: "nar", say: ["It was to be a naval operation, with no troops. Doubts grew quickly. On 10 February the War Council's secretary, Maurice Hankey, wrote:",
              "Bu, asker kullanılmadan yapılacak bir deniz harekâtı olacaktı. Kuşkular çabuk büyüdü. 10 Şubat'ta Savaş Konseyi'nin sekreteri Maurice Hankey şöyle yazdı:"] },
            { who: "hankey", q: "doc", src: "Maurice Hankey, written note of 10 February 1915",
              say: ["From Lord Fisher downwards, every naval officer in the Admiralty who is in on the secret believes the Navy cannot take the Dardanelles position without troops.",
                "Lord Fisher'dan başlayarak, Amirallik'te sırra vâkıf her deniz subayı, donanmanın Çanakkale mevziini kara kuvvetleri olmadan alamayacağına inanıyor."] }
          ]
        },
        {
          set: "sea", mood: "dawn", cam: { m: "push", k1: 1.1 },
          where: ["The mouth of the Dardanelles · 19 February 1915", "Çanakkale Boğazı'nın ağzı · 19 Şubat 1915"],
          o: { coast: "straits", forts: true, guns: true },
          cast: [
            { id: "f1", k: "ship", ship: "pre", x: 520, y: 668, s: 0.46, face: 1 },
            { id: "f2", k: "ship", ship: "pre", x: 1060, y: 652, s: 0.38, face: -1 },
            { id: "qe", k: "ship", ship: "dread", x: 760, y: 780, s: 1.05, face: 1, rate: 3800 }
          ],
          cue: "qe:fire",
          beats: [
            { who: "nar", say: ["On 19 February British and French battleships opened fire on the forts at the mouth of the Straits, at Seddülbahir and Kumkale. The results were meagre.",
              "19 Şubat'ta İngiliz ve Fransız zırhlıları Boğaz'ın ağzındaki Seddülbahir ve Kumkale tabyalarını topa tuttu. Sonuç pek azdı."],
              cue: "+2 f1:fire +3 boom:210:470:0.7:0.25 +6 boom:1290:480:0.8:0.25 +8 f2:fire" },
            { who: "nar", say: ["Bad weather stopped the shelling for days. On 25 February it began again: the outer forts were silenced, and minesweepers started to clear the entrance.",
              "Kötü hava bombardımanı günlerce durdurdu. 25 Şubat'ta yeniden başlandı; dış tabyalar susturuldu ve mayın tarama gemileri Boğaz'ın girişini temizlemeye koyuldu."],
              cue: "+2 boom:190:480:1:0.25 flash:0.2 +5 boom:1310:470:1:0.25 +9 boom:880:760:0.8:0.9:w" },
            { who: "nar", say: ["Ashore, the Straits were held by the Çanakkale fortress command under Cevat Pasha. German officers and gunners served beside the Ottoman crews.",
              "Kıyıda Boğaz'ı Cevat Paşa komutasındaki Çanakkale Müstahkem Mevkii savunuyordu. Osmanlı topçularının yanında Alman subay ve topçular da görev yapıyordu."] }
          ]
        },
        {
          set: "beach", mood: "dawn", cam: { m: "panR", hand: 0.4 },
          where: ["Seddülbahir · 26 February 1915", "Seddülbahir · 26 Şubat 1915"],
          o: { sphinx: false, fire: false },
          cast: [
            { id: "boat1", k: "boat", x: -160, y: 794, s: 0.9, men: 6, move: [-160, 460, 0, 0.3] },
            { id: "gun1", k: "gun", x: 1180, y: 706, s: 0.62, depth: 0.62, face: -1, elev: 0.1 },
            { id: "m1", k: "soldier", side: "uk", yr: 1915, x: 480, t0: 0.3 },
            { id: "m2", k: "soldier", side: "uk", yr: 1915, x: 420, t0: 0.3 }
          ],
          beats: [
            { who: "nar", say: ["On 26 February parties of Royal Marines landed at Kumkale and Seddülbahir, to blow up the guns that the ships had failed to destroy.",
              "26 Şubat'ta Kraliyet Deniz Piyadelerinden yıkım takımları, gemilerin yok edemediği topları havaya uçurmak için Kumkale'ye ve Seddülbahir'e çıktı."],
              cue: "+8 m1:run:980 m2:run:900" },
            { who: "nar", say: ["The raids went on until 3 March and wrecked about fifty guns, for small losses. These were the first Allied soldiers to set foot on Ottoman soil at the Straits.",
              "Baskınlar 3 Mart'a kadar sürdü ve küçük kayıplarla elli kadar top tahrip edildi. Bunlar, Boğaz'da Osmanlı topraklarına ayak basan ilk İtilaf askerleriydi."],
              cue: "+3 m1:crouch m2:crouch +5 boom:1180:690:1.2:0.62 flash:0.4 shake:8" },
            { who: "nar", say: ["The outer defences had fallen, and London grew confident. But the real barrier lay further in: the minefields of the Narrows and the guns that guarded them.",
              "Dış savunma düşmüştü ve Londra'da iyimserlik arttı. Ama asıl engel daha içerideydi: Boğaz'ın dar yerindeki mayın hatları ve onları koruyan toplar."] }
          ]
        }
      ]
    },
    {
      title: ["The War Zone and the Winter Battle", "Savaş Bölgesi ve Kış Muharebesi"],
      when: ["4 to 22 February 1915", "4–22 Şubat 1915"],
      shots: [
        {
          set: "hall", mood: "night", cam: { m: "push", at: [800, 520], k1: 1.1 },
          where: ["A German U-boat · February 1915", "Bir Alman denizaltısı · Şubat 1915"],
          o: { kind: "sub" },
          cast: [
            { id: "cdr", k: "officer", side: "de", hat: "peak", x: 740, face: 1, act: "look", binoc: true },
            { id: "sl1", k: "sailor", side: "de", x: 470, face: 1 },
            { id: "sl2", k: "sailor", side: "de", x: 1090, face: -1 }
          ],
          beats: [
            { who: "nar", say: ["Britain's naval blockade was choking Germany's trade. On 4 February 1915 Germany struck back with its newest weapon, the submarine.",
              "Britanya'nın deniz ablukası Almanya'nın ticaretini boğuyordu. Almanya 4 Şubat 1915'te en yeni silahıyla karşılık verdi: denizaltı."] },
            { who: "deAdmiralty", q: "doc", src: "German Admiralty declaration, 4 February 1915 (Reichsanzeiger); English text as quoted in Corbett, Naval Operations II",
              say: ["All the waters surrounding Great Britain and Ireland, including the whole of the English Channel, are hereby declared to be a war zone.",
                "Büyük Britanya ve İrlanda'yı çevreleyen bütün sular, Manş Denizi'nin tamamı dâhil, bu bildiriyle savaş bölgesi ilan edilmiştir."] },
            { who: "deAdmiralty", q: "doc", src: "German Admiralty declaration, 4 February 1915",
              say: ["From February 18 onwards every enemy merchant vessel found within this war zone will be destroyed without it always being possible to avoid danger to the crews and passengers.",
                "18 Şubat'tan itibaren bu bölgede bulunan her düşman ticaret gemisi yok edilecektir; mürettebatı ve yolcuları tehlikeden korumak her zaman mümkün olmayacaktır."] },
            { who: "deAdmiralty", q: "doc", src: "German Admiralty declaration, 4 February 1915",
              say: ["Neutral ships will also be exposed to danger in the war zone… it is impossible to avoid attacks being made on neutral ships in mistake for those of the enemy.",
                "Tarafsız gemiler de savaş bölgesinde tehlikeye maruz kalacaktır… tarafsız gemilere düşman gemisi sanılarak saldırılmasını önlemek imkânsızdır."] }
          ]
        },
        {
          set: "sea", mood: "storm", cam: "panL",
          where: ["The Western Approaches · February 1915", "Britanya'nın batı açıkları · Şubat 1915"],
          o: { clouds: 9 },
          cast: [
            { id: "st", k: "ship", ship: "steamer", x: 300, y: 680, s: 0.55, face: 1, move: [300, 900, 0, 1] },
            { id: "ub", k: "ship", ship: "sub", x: 1150, y: 772, s: 0.9, face: -1 }
          ],
          beats: [
            { who: "nar", say: ["Germany had only a small number of U-boats. Under the old prize rules, a submarine was meant to stop a ship and let the crew take to the boats before sinking her.",
              "Almanya'nın elinde az sayıda denizaltı vardı. Eski ganimet kurallarına göre bir denizaltı, gemiyi batırmadan önce durdurmalı ve mürettebatın filikalara binmesine izin vermeliydi."] },
            { who: "nar", say: ["But surfacing made a small submarine easy prey for an armed merchant ship. More and more captains would fire their torpedoes without warning.",
              "Ama su üstüne çıkmak, küçük bir denizaltıyı silahlı bir ticaret gemisine kolay av yapıyordu. Giderek daha fazla kaptan torpidolarını uyarı yapmadan atacaktı."],
              cue: "+6 ub:dive" },
            { who: "usnote", q: "para", src: "US note to Germany of 10 February 1915, sent by Secretary of State W. J. Bryan (FRUS 1915, Supplement; transcriptions differ)",
              say: ["If American ships or lives are lost, the United States will hold the Imperial German Government to a strict accountability, and will act to protect its citizens.",
                "Amerikan gemileri ya da canları yitirilirse Birleşik Devletler, İmparatorluk Alman Hükûmeti'ni bundan kesinlikle sorumlu tutacak ve vatandaşlarını korumak için harekete geçecektir."] }
          ]
        },
        {
          set: "map", mood: "amber", cam: { m: "push", at: [53.9, 22.6], k1: 1.16 },
          o: { view: "prussia", title: ["East Prussia", "Doğu Prusya"], sub: ["The Winter Battle of Masuria, 7–22 February 1915", "Mazurya Kış Muharebesi, 7–22 Şubat 1915"],
            places: ["masuria", "konigsberg", "warsaw", "memel"],
            fronts: [{ key: "ef1914", side: "e", at: [0.02, 0.2], w: 4 }],
            arrows: [{ from: [54.45, 21.4], to: [54.0, 23.2], side: "c", at: [0.3, 0.6], w: 24, bend: -0.15 },
              { from: [53.55, 21.2], to: [53.75, 22.7], side: "c", at: [0.35, 0.65], w: 22, bend: 0.15 }],
            rings: [{ at: [53.84, 22.98], t: 0.7, r: 34 }],
            notes: [{ at: [53.84, 22.98], t: 0.72, text: ["Augustów forest", "Augustów ormanı"], dx: 30, dy: 50 }] },
          beats: [
            { who: "nar", say: ["In the East, on 7 February, the Germans opened a winter offensive from East Prussia against the Russian Tenth Army, in driving snowstorms.",
              "Doğu'da Almanlar 7 Şubat'ta, savrulan kar fırtınaları içinde, Doğu Prusya'dan Rus 10. Ordusu'na karşı bir kış taarruzu başlattı."] },
            { who: "nar", say: ["It became known as the Winter Battle of Masuria. The Russians were driven out of East Prussia, never to return in this war.",
              "Bu muharebe, Mazurya Kış Muharebesi olarak anıldı. Ruslar Doğu Prusya'dan atıldı ve bu savaşta oraya bir daha giremedi."] }
          ]
        },
        {
          set: "forest", mood: "snow", fx: "snow", cam: { m: "push", k1: 1.1 },
          where: ["The Augustów forest · February 1915", "Augustów ormanı · Şubat 1915"],
          o: { shattered: false },
          cast: [
            { id: "r1", k: "soldier", side: "ru", yr: 1915, x: 520, face: 1, act: "limp" },
            { id: "r2", k: "soldier", side: "ru", yr: 1915, x: 700, face: 1, act: "crouch" },
            { id: "g1", k: "soldier", side: "de", yr: 1915, x: 1180, face: -1, act: "aim" }
          ],
          beats: [
            { who: "nar", say: ["In the Augustów forest the Russian XX Corps was surrounded. After days of fighting in deep snow, most of its men surrendered on 21 February.",
              "Augustów ormanında Rus XX. Kolordusu kuşatıldı. Derin karda günlerce süren çarpışmalardan sonra askerlerinin çoğu 21 Şubat'ta teslim oldu."],
              cue: "+6 r1:raise r2:raise" },
            { who: "nar", say: ["Tens of thousands were taken prisoner. Yet the Germans could not turn victory into a breakthrough, and the Russian line soon held again further east.",
              "On binlerce asker esir düştü. Ama Almanlar zaferi büyük bir yarmaya dönüştüremedi; Rus hattı kısa süre sonra daha doğuda yeniden tutundu."] },
            { who: "nar", say: ["Further south, Austria-Hungary was losing hundreds of thousands of men in the frozen Carpathians, trying in vain to relieve its besieged fortress of Przemyśl.",
              "Daha güneyde Avusturya-Macaristan, kuşatılmış Przemyśl kalesini kurtarmak için donmuş Karpatlar'da boşuna uğraşırken yüz binlerce asker yitiriyordu."] }
          ]
        }
      ]
    }
  ]
});

/* ======================= MARCH 1915 ======================= */
GW.film("1915-03", {
  title: ["The Straits Hold", "Boğaz Geçilmez"],
  date: ["March 1915", "Mart 1915"],
  mood: "dawn",
  poster: [1, 1, 0.3],
  topics: [
    {
      title: ["Nusret's Mines", "Nusret'in Mayınları"],
      when: ["Early March 1915, and the night of 7 to 8 March", "Mart 1915 başı ve 7'yi 8 Mart'a bağlayan gece"],
      shots: [
        {
          set: "map", mood: "amber", cam: { m: "push", at: "erenkoy", k1: 1.2 },
          o: { view: "dardanelles", title: ["The Dardanelles", "Çanakkale Boğazı"], sub: ["The minefields, March 1915", "Mayın hatları, Mart 1915"],
            places: ["kilitbahir", "canakkale", "narrows", "erenkoy", "helles", "kumkale"], stamp: ["Secret", "Gizli"],
            fronts: [{ pts: [[40.085, 26.33], [40.1, 26.378]], side: "k", at: [0.08, 0.2], w: 3, label: ["Minefields", "Mayın hatları"] },
              { pts: [[40.098, 26.34], [40.112, 26.385]], side: "k", at: [0.12, 0.24], w: 3 },
              { pts: [[40.111, 26.35], [40.124, 26.39]], side: "k", at: [0.16, 0.28], w: 3 },
              { key: "mines", side: "c", at: [0.72, 0.9], w: 4 }],
            rings: [{ at: "erenkoy", t: 0.64, r: 44 }] },
          beats: [
            { who: "nar", say: ["By March 1915 the road to Constantinople ran through the Narrows, where the Straits shrink to little more than a kilometre. Rows of mines lay across the channel.",
              "Mart 1915'te İstanbul yolu, Boğaz'ın bir kilometreyi biraz aşan genişliğe indiği dar yerden geçiyordu. Suyun altında sıra sıra mayın hatları uzanıyordu."] },
            { who: "nar", say: ["Allied minesweepers, mostly fishing trawlers with civilian crews, tried night after night to clear them. Searchlights and shore guns drove them back.",
              "Çoğu balıkçı teknesinden bozma, sivil mürettebatlı İtilaf mayın tarayıcıları geceler boyu hatları temizlemeye çalıştı. Işıldaklar ve kıyı topları onları geri püskürttü."] },
            { who: "nar", say: ["Ottoman officers had noticed something else. When the battleships came in to shell the forts, they turned in Erenköy Bay, close to the Asian shore.",
              "Osmanlı subayları başka bir şeyin de farkına varmıştı: Tabyaları bombalamaya gelen zırhlılar, Anadolu kıyısına yakın Erenköy Koyu'nda dönüş yapıyordu."] }
          ]
        },
        {
          set: "hall", mood: "night", cam: { m: "push", at: [800, 540], k1: 1.1 },
          where: ["The minelayer Nusret · night of 7 to 8 March 1915", "Nusret mayın gemisi · 7'yi 8 Mart'a bağlayan gece"],
          o: { kind: "bridge" },
          cast: [
            { id: "hakki", k: "officer", side: "tr", hat: "fez", col: "#1f2633", sword: false, x: 560, face: 1, act: "look", binoc: true },
            { id: "nazmi", k: "officer", side: "tr", hat: "fez", col: "#1f2633", sword: false, x: 1040, face: -1 }
          ],
          beats: [
            { who: "nar", say: ["On the night of 7 to 8 March the small minelayer Nusret slipped down the Straits with her lights out. Her name means 'divine help'.",
              "7'yi 8 Mart'a bağlayan gece küçük mayın gemisi Nusret, ışıklarını karartarak Boğaz'dan aşağı süzüldü. Adı 'Allah'ın yardımı' anlamına geliyordu."] },
            { who: "nar", say: ["Her captain was Tophaneli İsmail Hakkı Bey. The laying was directed by the commander of the mine group, Hafız Nazmi Bey. Four German sailors were also aboard.",
              "Geminin komutanı Tophaneli İsmail Hakkı Bey'di. Mayınların dökülmesini mayın grubu komutanı Hafız Nazmi Bey yönetti. Gemide dört Alman denizci de vardı."],
              cue: "+5 nazmi:point:1.6" }
          ]
        },
        {
          set: "sea", mood: "night", cam: { m: "track", id: "nusret" },
          where: ["Erenköy Bay · before dawn, 8 March 1915", "Erenköy Koyu · 8 Mart 1915, şafaktan önce"],
          o: { coast: "right", searchlights: true },
          cast: [{ id: "nusret", k: "ship", ship: "minelayer", x: 120, y: 748, s: 1.05, face: 1, move: [120, 1250, 0, 1] }],
          beats: [
            { who: "nar", say: ["One by one, 26 mines were rolled off her stern into the dark water of Erenköy Bay, in a single line running parallel to the shore.",
              "26 mayın, birer birer kıç tarafından Erenköy Koyu'nun karanlık sularına bırakıldı; kıyıya paralel uzanan tek bir hat boyunca."],
              cue: "+2.5 boom:200:752:0.22:1:w +4.6 boom:262:752:0.22:1:w +6.7 boom:326:752:0.22:1:w +8.8 boom:392:752:0.22:1:w" },
            { who: "nar", say: ["The Allies never found this new line. Their sweepers were searching the main minefields further up; nobody expected mines where the battleships turned.",
              "İtilaf donanması bu yeni hattı hiç fark etmedi. Mayın tarayıcılar daha yukarıdaki asıl mayın hatlarında arama yapıyordu; zırhlıların döndüğü yerde kimse mayın beklemiyordu."] },
            { who: "nar", say: ["Nusret was back before dawn. For ten days her mines waited, unseen, beneath the waters of Erenköy Bay.",
              "Nusret şafaktan önce geri dönmüştü. Mayınları on gün boyunca, kimse görmeden, Erenköy Koyu'nun sularında bekledi."] }
          ]
        },
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [640, 560], k1: 1.12 },
          where: ["London · the Admiralty · 13 March 1915", "Londra · Amirallik · 13 Mart 1915"],
          o: { kind: "office", mapView: "dardanelles", outside: "city", city: "london", hour: 18 },
          cast: [
            { id: "churchill", k: "minister", side: "uk", x: 600, face: 1 },
            { id: "sec", k: "clerk", x: 1060, face: -1, act: "read", paper: true }
          ],
          beats: [
            { who: "nar", say: ["In London, Churchill was growing impatient. On 13 March he told Admiral Carden to press on with the minesweeping, whatever the cost.",
              "Londra'da Churchill sabırsızlanıyordu. 13 Mart'ta Amiral Carden'a, bedeli ne olursa olsun mayın taramayı sürdürmesini bildirdi."] },
            { who: "churchill", q: "doc", src: "Churchill's orders to Carden, 13 March 1915 (Churchill Archive for Schools, Source 6); wording from the archive extract",
              say: ["Two or three hundred casualties would be a moderate price to pay for sweeping up as far as the Narrows.",
                "Boğaz'ın dar yerine kadar taramak için iki üç yüz kayıp, ödenmesi makul bir bedel olur."], cue: "+2 churchill:point:1.5" },
            { who: "nar", say: ["Two days later Carden fell ill and gave up his command. His deputy, Vice-Admiral John de Robeck, would lead the great attack planned for 18 March.",
              "İki gün sonra Carden hastalanıp komutayı bıraktı. 18 Mart'a planlanan büyük saldırıyı yardımcısı Koramiral John de Robeck yönetecekti."] }
          ]
        }
      ]
    },
    {
      title: ["18 March", "18 Mart"],
      when: ["Thursday 18 March 1915", "18 Mart 1915 Perşembe"],
      shots: [
        {
          set: "sea", mood: "day", cam: { m: "push", k1: 1.1 },
          where: ["The Dardanelles · 18 March 1915, late morning", "Çanakkale Boğazı · 18 Mart 1915, öğleye doğru"],
          o: { coast: "straits", forts: true, guns: true },
          cast: [
            { id: "a1", k: "ship", ship: "dread", x: 330, y: 690, s: 0.55, face: 1, rate: 3400 },
            { id: "a2", k: "ship", ship: "pre", x: 720, y: 668, s: 0.46, face: 1, rate: 3000 },
            { id: "a3", k: "ship", ship: "pre", x: 1060, y: 652, s: 0.38, face: 1, rate: 3600 },
            { id: "qe", k: "ship", ship: "dread", x: 860, y: 786, s: 1.1, face: 1, rate: 4200 }
          ],
          cue: "qe:fire a1:fire",
          beats: [
            { who: "nar", say: ["On the morning of 18 March the biggest fleet the Straits had ever seen steamed in: 18 battleships by one count, 16 by another, with cruisers and destroyers.",
              "18 Mart sabahı Boğaz'ın o güne dek gördüğü en büyük filo içeri girdi: kimine göre 18, kimine göre 16 zırhlı; yanlarında kruvazörler ve muhripler."] },
            { who: "nar", say: ["Towards midday the first line opened fire on the forts of the Narrows. Then the French battleships moved in closer, to draw the forts' fire.",
              "Öğleye doğru ilk hat, Boğaz'ın dar yerindeki tabyalara ateş açtı. Ardından Fransız zırhlıları, tabyaların ateşini üzerlerine çekmek için daha yakına sokuldu."],
              cue: "+1 a2:fire +3 boom:200:470:0.9:0.25 +5 boom:1300:480:1:0.25 flash:0.2 +8 a3:fire" },
            { who: "nar", say: ["Ottoman gunners answered from both shores. Mobile howitzers hidden in the hills kept changing position, and the ships could not silence them.",
              "Osmanlı topçuları iki kıyıdan da karşılık verdi. Tepelere gizlenmiş seyyar obüs bataryaları durmadan yer değiştirdiği için gemiler onları susturamadı."],
              cue: "+2 boom:760:780:0.9:0.9:w +5 boom:420:700:0.7:0.6:w +7.5 boom:980:772:0.8:0.9:w" }
          ]
        },
        {
          set: "sea", mood: "day", cam: { m: "push", at: [820, 700], k1: 1.14, hand: 0.3 },
          where: ["Erenköy Bay · 18 March 1915, afternoon", "Erenköy Koyu · 18 Mart 1915, öğleden sonra"],
          o: { coast: "right", guns: true },
          cast: [
            { id: "ocean", k: "ship", ship: "pre", x: 250, y: 668, s: 0.42, face: 1, sinkDur: 24000 },
            { id: "irr", k: "ship", ship: "pre", x: 520, y: 684, s: 0.5, face: 1, sinkDur: 24000, sinkDir: -1 },
            { id: "infl", k: "ship", ship: "bc", x: 1250, y: 650, s: 0.36, face: -1 },
            { id: "bouvet", k: "ship", ship: "pre", x: 840, y: 768, s: 1.0, face: -1, sinkDur: 7000, sinkDir: -1 }
          ],
          beats: [
            { who: "nar", say: ["In the early afternoon the French battleship Bouvet, turning in Erenköy Bay, struck a mine. She rolled over and sank in about two minutes.",
              "Öğleden sonra Fransız zırhlısı Bouvet, Erenköy Koyu'nda dönerken bir mayına çarptı. Gemi alabora oldu ve yaklaşık iki dakikada battı."],
              cue: "+3 boom:820:772:1.5:1:w flash:0.5 shake:10 +4 bouvet:sink" },
            { who: "nar", say: ["639 of her 710 men went down with her. Rescue boats found only a few dozen survivors. At first the Allies blamed a lucky shell, and the attack went on.",
              "710 kişilik mürettebatından 639'u gemiyle birlikte sulara gömüldü; ancak birkaç düzine kişi kurtarılabildi. İtilaf komutanları önce isabetli bir mermiden şüphelendi ve saldırı sürdü."] },
            { who: "nar", say: ["Late in the afternoon the battlecruiser Inflexible hit a mine and limped out of the fight. Minutes later HMS Irresistible struck another and began to settle.",
              "Öğleden sonra geç saatlerde muharebe kruvazörü Inflexible bir mayına çarptı ve güçlükle çarpışmadan çekildi. Az sonra HMS Irresistible de bir mayına çarptı ve batmaya başladı."],
              cue: "+2 boom:1250:655:0.7:0.4:w +6 boom:520:688:0.9:0.6:w flash:0.25 +7 irr:sink" },
            { who: "nar", say: ["HMS Ocean, sent to help her, struck a mine too. Both ships were abandoned and sank after dark. The French Suffren was badly damaged by gunfire.",
              "Yardımına gönderilen HMS Ocean da mayına çarptı. İki gemi de terk edildi ve karanlık çöktükten sonra battı. Fransız Suffren ise top ateşiyle ağır hasar gördü."],
              cue: "+2 boom:260:672:0.9:0.55:w +3 ocean:sink" }
          ]
        },
        {
          set: "field", mood: "day", cam: { m: "track", id: "seyit" },
          where: ["The Rumeli Mecidiye battery · 18 March 1915", "Rumeli Mecidiye Tabyası · 18 Mart 1915"],
          o: { wire: false, stumps: false, bursts: 2, every: 5200, smoke: [[300, 640], [1250, 650]] },
          cast: [
            { id: "gun1", k: "gun", x: 1120, s: 1.35, face: 1, elev: 0.32, rate: 7000 },
            { id: "seyit", k: "soldier", side: "tr", yr: 1915, hat: "bare", rifle: false, pack: false, shell: true, x: 260, act: "carry", move: [240, 900, 0.1, 0.62] },
            { id: "g2", k: "soldier", side: "tr", yr: 1915, rifle: false, pack: false, x: 1340, face: -1, act: "point", arg: 1.3 }
          ],
          beats: [
            { who: "nar", say: ["At the Rumeli Mecidiye battery on the European shore, the loading gear of a gun had been damaged. A gunner, Corporal Seyit Ali Çabuk, lifted a shell by hand.",
              "Avrupa yakasındaki Rumeli Mecidiye Tabyası'nda bir topun mermi kaldırma donanımı hasar görmüştü. Topçu Seyit Ali Çabuk, bir mermiyi sırtlanıp topa taşıdı."] },
            { who: "nar", say: ["In the usual account he carried three shells. A surviving shell of that type has been weighed at 215 kilograms, not the 276 so often quoted.",
              "Yaygın anlatıma göre üç mermi taşıdı. Aynı türden, bugüne ulaşan bir mermi tartıldığında 215 kilo geldi; sık tekrarlanan 276 kilo değil."],
              cue: "+6 gun1:fire +6.2 muzzle:1250:600:1.2 shake:6" }
          ]
        },
        {
          set: "field", mood: "day", cam: { m: "push", at: [760, 600], k1: 1.1 },
          where: ["Some months later · a photograph is posed", "Birkaç ay sonra · bir fotoğraf çekiliyor"],
          o: { wire: false, stumps: false, smoke: [] },
          cast: [
            { id: "seyit", k: "soldier", side: "tr", yr: 1915, hat: "bare", rifle: false, pack: false, shell: true, x: 640, act: "carry" },
            { id: "photo", k: "civ", hat: "bowler", x: 1060, face: -1, act: "look", binoc: true }
          ],
          beats: [
            { who: "nar", say: ["The famous photograph of Seyit with a shell on his back was taken later, with a wooden dummy, because he could not lift a real shell again.",
              "Seyit'i sırtında mermiyle gösteren ünlü fotoğraf sonradan çekildi; gerçek bir mermiyi yeniden kaldıramadığı için tahta bir maket kullanıldı."] },
            { who: "nar", say: ["Tradition also says his shells hit HMS Ocean. That is disputed: Ocean was lost in the mined waters of Erenköy Bay.",
              "Geleneksel anlatıya göre taşıdığı mermiler HMS Ocean'ı da vurdu. Bu tartışmalıdır: Ocean, Erenköy Koyu'nun mayınlı sularında kaybedildi."] }
          ]
        },
        {
          set: "map", mood: "amber", cam: { m: "pull", k0: 1.16 },
          o: { view: "dardanelles", title: ["18 March 1915", "18 Mart 1915"], sub: ["The naval attack fails", "Deniz harekâtı başarısız"],
            places: ["erenkoy", "narrows", "canakkale", "kilitbahir"], stamp: ["The Straits hold", "Boğaz geçilmedi"],
            fronts: [{ key: "mines", side: "c", at: [0.02, 0.12], w: 4 }],
            pins: [{ at: [40.035, 26.315], side: "e", t: 0.15, label: ["Bouvet", "Bouvet"] }, { at: [40.05, 26.345], side: "e", t: 0.25, label: ["Irresistible", "Irresistible"] },
              { at: [40.02, 26.33], side: "e", t: 0.35, label: ["Ocean", "Ocean"] }] },
          beats: [
            { who: "nar", say: ["At dusk de Robeck called off the attack. Three battleships had been sunk and others crippled. The Straits had held.",
              "Akşam karanlığında de Robeck saldırıyı durdurdu. Üç zırhlı batmış, başkaları ağır yara almıştı. Boğaz geçilememişti."] },
            { who: "nar", say: ["In Turkey the day is remembered as the naval victory of Çanakkale. Days later, de Robeck and General Sir Ian Hamilton agreed that the army must land first.",
              "Türkiye'de bu gün Çanakkale Deniz Zaferi olarak anılır. Birkaç gün sonra de Robeck ile General Sir Ian Hamilton, önce ordunun karaya çıkması gerektiğinde anlaştı."] }
          ]
        }
      ]
    },
    {
      title: ["Przemyśl and a Secret Promise", "Przemyśl ve Gizli Bir Vaat"],
      when: ["March 1915", "Mart 1915"],
      shots: [
        {
          set: "map", mood: "amber", cam: { m: "push", at: "przemysl", k1: 1.2 },
          o: { view: "galicia", title: ["Galicia", "Galiçya"], sub: ["The siege of Przemyśl", "Przemyśl kuşatması"],
            places: ["przemysl", "lemberg", "krakow", "gorlice"], stamp: ["133 days", "133 gün"],
            fronts: [{ key: "ef1914", side: "e", at: [0.03, 0.25], w: 4 }],
            rings: [{ at: "przemysl", t: 0.3, r: 40 }] },
          beats: [
            { who: "nar", say: ["Far to the north, the Austro-Hungarian fortress of Przemyśl, in Galicia, had been besieged by the Russians since November 1914.",
              "Çok kuzeyde, Galiçya'daki Avusturya-Macaristan kalesi Przemyśl, Kasım 1914'ten beri Rus kuşatması altındaydı."] },
            { who: "nar", say: ["Inside, more than a hundred thousand soldiers and thousands of civilians ate their horses and waited for a relief army that never got across the Carpathians.",
              "İçeride yüz binden fazla asker ve binlerce sivil, atlarını yiyerek Karpatlar'ı bir türlü aşamayan kurtarma ordusunu bekliyordu."] }
          ]
        },
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [800, 560], k1: 1.1 },
          where: ["Przemyśl · the fortress command", "Przemyśl · kale komutanlığı"],
          o: { kind: "cellar", flicker: true },
          cast: [
            { id: "kusmanek", k: "officer", side: "at", hat: "kepi", x: 560, face: 1, act: "read", paper: true },
            { id: "o2", k: "officer", side: "at", hat: "kepi", x: 1040, face: -1, act: "attention" }
          ],
          beats: [
            { who: "nar", say: ["When the food ran out, the commander, General Hermann Kusmanek, ordered a last attempt to break out. It collapsed within hours.",
              "Erzak tükenince kale komutanı General Hermann Kusmanek son bir yarma denemesi emretti. Deneme birkaç saat içinde çöktü."] },
            { who: "nar", say: ["On 22 March, after 133 days, the garrison blew up its forts, guns and bridges, and surrendered.",
              "133 günün sonunda, 22 Mart'ta garnizon tabyalarını, toplarını ve köprülerini havaya uçurdu ve teslim oldu."],
              cue: "+2 flash:0.35 shake:9 +4.5 flash:0.25 shake:6 +6 o2:salute" }
          ]
        },
        {
          set: "road", mood: "snow", cam: "panR",
          where: ["Outside Przemyśl · 22 March 1915", "Przemyśl önleri · 22 Mart 1915"],
          o: { snow: true, n: 24, rifles: false },
          cast: [
            { id: "p1", k: "soldier", side: "at", yr: 1915, rifle: false, x: 420, act: "walk", move: [300, 900, 0, 1] },
            { id: "p2", k: "soldier", side: "at", yr: 1915, rifle: false, x: 250, act: "limp", move: [120, 700, 0.05, 1] },
            { id: "g1", k: "soldier", side: "ru", yr: 1915, x: 1240, face: -1 }
          ],
          beats: [
            { who: "nar", say: ["Between 117,000 and 119,500 men went into captivity, with about a thousand guns. For Austria-Hungary it was a bitter humiliation.",
              "117.000 ile 119.500 arasında asker, bin kadar topla birlikte esir düştü. Bu, Avusturya-Macaristan için acı bir aşağılanmaydı."] },
            { who: "nar", say: ["Russia's victory impressed the neutral states. Italy, still weighing whether to enter the war, watched with close attention.",
              "Rusya'nın bu zaferi tarafsız devletleri etkiledi. Savaşa girip girmemeyi hâlâ tartan İtalya da olanları dikkatle izliyordu."] }
          ]
        },
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [800, 560], k1: 1.1 },
          where: ["Petrograd · the Foreign Ministry · March 1915", "Petrograd · Dışişleri Bakanlığı · Mart 1915"],
          o: { kind: "palace", windows: 2, chandeliers: [[800, 160, 0.8]], outside: "city", city: "petrograd" },
          cast: [
            { id: "sazonov", k: "minister", side: "ru", x: 560, face: 1, act: "read", paper: true },
            { id: "amb1", k: "diplomat", x: 980, face: -1 },
            { id: "amb2", k: "diplomat", x: 1160, face: -1 }
          ],
          beats: [
            { who: "nar", say: ["Russia now pressed another claim. On 4 March its Foreign Minister, Sergei Sazonov, set out what Russia wanted from the war with the Ottoman Empire.",
              "Rusya şimdi başka bir talebin peşine düştü. 4 Mart'ta Dışişleri Bakanı Sergey Sazonov, Osmanlı Devleti'yle savaştan ne istediğini açıkça ortaya koydu."] },
            { who: "nar", say: ["Russia wanted Constantinople itself, the European shores of the Straits with southern Thrace, and a strip of the Asian shore along the Bosphorus.",
              "Rusya, İstanbul'un kendisini, Güney Trakya ile birlikte boğazların Avrupa kıyılarını ve İstanbul Boğazı boyunca Anadolu yakasından bir şeridi istiyordu."], cue: "+3 sazonov:point:1.5" },
            { who: "nar", say: ["In notes exchanged in March and April, Britain and France secretly agreed, provided the war was won and their own claims in the region were met.",
              "Mart ve Nisan'da karşılıklı verilen notalarla Britanya ve Fransa buna gizlice razı oldu; şartları savaşın kazanılması ve bölgedeki kendi isteklerinin karşılanmasıydı."],
              cue: "+4 amb1:bow" }
          ]
        },
        {
          set: "map", mood: "amber", cam: { m: "push", at: "istanbul", k1: 1.14 },
          o: { view: "straits", title: ["The Constantinople Agreement", "İstanbul Anlaşması"], sub: ["March–April 1915", "Mart–Nisan 1915"],
            places: ["istanbul", "gelibolu", "canakkale"], stamp: ["Secret", "Gizli"],
            areas: [{ pts: [[40.72, 26.08], [41.6, 28.1], [41.23, 29.1], [41.12, 30.3], [40.76, 29.93], [40.88, 29.25], [40.98, 29.03], [41.0, 28.9], [41.07, 28.25], [40.98, 27.5], [40.61, 27.11], [40.41, 26.67], [40.15, 26.38], [40.05, 26.18], [40.33, 26.25], [40.52, 26.78]], side: "e", at: [0.05, 0.3] }],
            pins: [{ at: "gelibolu", side: "c", t: 0.72, label: ["Fifth Army", "5. Ordu"] }] },
          beats: [
            { who: "nar", say: ["This deal became known as the Constantinople Agreement. It was the first of the secret agreements to share out the lands of the Ottoman Empire.",
              "Bu uzlaşma İstanbul Anlaşması olarak bilinir. Osmanlı topraklarını paylaşmaya yönelik gizli anlaşmaların ilkiydi."] },
            { who: "nar", say: ["Its text stayed secret until the Bolsheviks published it in November 1917. Meanwhile the Ottomans prepared to defend the Straits on land.",
              "Metni, Bolşevikler Kasım 1917'de yayımlayana dek gizli kaldı. Bu arada Osmanlılar Boğaz'ı karada savunmaya hazırlanıyordu."] },
            { who: "nar", say: ["On 24 March Enver offered Liman von Sanders the command of a new Fifth Army to defend the Straits. Two days later Liman set up his headquarters at Gelibolu.",
              "24 Mart'ta Enver, Boğaz'ı savunacak yeni 5. Ordu'nun komutasını Liman von Sanders'e önerdi. İki gün sonra Liman karargâhını Gelibolu'da kurdu."] }
          ]
        }
      ]
    }
  ]
});
