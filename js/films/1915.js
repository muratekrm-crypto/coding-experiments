/* The Great War — films for 1915 (January–December).
   Screenplay format: see docs/film-dsl.md. Every part runs at least two minutes.
   Facts follow research/y1915.md (with its corrections), research/myths.md and the Gallipoli totals in research/y1916.md.
   Quotation marks in subtitles: q:"doc" documented, q:"para" close paraphrase, q:"att" attributed. */

Object.assign(GW.SPEAKERS, {
  warcouncil: ["War Council minutes", "Savaş Konseyi tutanağı"], hankey: ["Maurice Hankey", "Maurice Hankey"],
  deAdmiralty: ["German Admiralty declaration", "Alman Amiralliği bildirisi"], usnote: ["US note to Germany", "ABD'nin Almanya'ya notası"],
  embassy: ["German Embassy notice", "Alman Büyükelçiliği ilanı"], morgenthau: ["Ambassador Henry Morgenthau", "Büyükelçi Henry Morgenthau"]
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
              "Kâğıt üzerinde ordunun mevcudu 112.000 ile 118.000 arasındaydı; ama savaşan asker ancak 75.000 kadardı. Pek çoğunun yeterli kışlık giysisi yoktu."] }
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
              "Yürüyüşün planlanmasında Alman subaylar da görev aldı; bunlardan biri Friedrich Kress von Kressenstein'dı. Kaynaklar onun kurmay başkanı mı, danışman mı olduğu konusunda ayrılır."] },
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
              "Beatty'nin amiral gemisi HMS Lion ağır hasar alıp hattan çıktı. Karışık bayrak işaretleri yüzünden bütün İngiliz filosu en yavaş Alman gemisi Blücher'e yüklendi."],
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
              "19 Şubat'ta İngiliz ve Fransız zırhlıları Boğaz'ın ağzındaki Seddülbahir ve Kumkale tabyalarını topa tuttu. Elde edilen sonuç sınırlı kaldı."],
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
  poster: [1, 1, 0.16],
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
            { who: "nar", say: ["In London, Churchill was growing impatient. On 13 March he told Vice-Admiral Carden to press on with the minesweeping, whatever the cost.",
              "Londra'da Churchill sabırsızlanıyordu. 13 Mart'ta Koramiral Carden'a, bedeli ne olursa olsun mayın taramayı sürdürmesini bildirdi."] },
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
              "Avrupa yakasındaki Rumeli Mecidiye Tabyası'nda bir topun mermi kaldırma donanımı hasar görmüştü. Topçu Onbaşı Seyit Ali Çabuk, bir mermiyi sırtlanıp topa taşıdı."] },
            { who: "nar", say: ["In the usual account he carried three shells. A surviving shell of that type has been weighed at 215 kilograms, not the 276 so often quoted.",
              "Yaygın anlatıma göre üç mermi taşıdı. Aynı türden, bugüne ulaşan bir mermi tartıldığında 215 kilo geldi; sık tekrarlanan 276 kilo değil."],
              cue: "+6 gun1:fire +6.2 muzzle:1250:600:1.2 shake:6" }
          ]
        },
        {
          set: "field", mood: "day", cam: { m: "push", at: [700, 600], k1: 1.28 },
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

/* ======================= APRIL 1915 ======================= */
GW.film("1915-04", {
  title: ["Gas and the Landings", "Gaz ve Çıkarmalar"],
  date: ["April 1915", "Nisan 1915"],
  mood: "dawn",
  poster: [2, 1, 0.5],
  topics: [
    {
      title: ["Gas at Ypres", "Ypres'te Gaz"],
      when: ["Thursday 22 April 1915, about 17:00", "22 Nisan 1915 Perşembe, saat 17.00 sularında"],
      shots: [
        {
          set: "map", mood: "amber", cam: { m: "push", at: "ypres", k1: 1.2 },
          o: { view: "flanders", title: ["The Ypres salient", "Ypres çıkıntısı"], sub: ["22 April 1915", "22 Nisan 1915"],
            places: ["ypres", "dixmude", "passchendaele", "messines"], stamp: ["Gas", "Gaz"],
            fronts: [{ key: "wf1914", side: "c", at: [0.02, 0.2], w: 4 }],
            arrows: [{ from: [50.95, 2.97], to: [50.885, 2.9], side: "c", at: [0.45, 0.75], w: 30, bend: 0.1, label: ["Chlorine cloud", "Klor bulutu"] }],
            notes: [{ at: [50.93, 2.93], t: 0.3, text: ["22 April, about 17:00", "22 Nisan, saat 17.00 sularında"], dx: 40, dy: -60 }] },
          beats: [
            { who: "nar", say: ["On 22 April 1915, at about five in the afternoon, German troops north of Ypres in Belgium opened the valves of thousands of steel cylinders.",
              "22 Nisan 1915'te, saat beş sularında, Belçika'da Ypres'in kuzeyindeki Alman askerleri binlerce çelik tüpün vanalarını açtı."] },
            { who: "nar", say: ["Some 170 tonnes of chlorine, released from about 5,700 cylinders, drifted on the wind across a front of about four miles, six and a half kilometres.",
              "5.700 kadar tüpten salınan yaklaşık 170 ton klor, rüzgârın önünde altı buçuk kilometrelik bir cephe boyunca ilerledi."] },
            { who: "nar", say: ["It was the first large-scale use of poison gas in war, organised by the German chemist Fritz Haber. Germany argued that gas from cylinders did not break the Hague ban on gas shells.",
              "Bu, savaşta zehirli gazın ilk büyük çaplı kullanımıydı ve Alman kimyager Fritz Haber'in eseriydi. Almanya, tüplerden salınan gazın Lahey'deki gaz mermisi yasağını çiğnemediğini savundu."] }
          ]
        },
        {
          set: "nml", mood: "gas", fx: "gas", cam: { m: "panL", hand: 0.7 },
          where: ["North of Ypres · the French line", "Ypres'in kuzeyi · Fransız hattı"],
          o: { bursts: 1, every: 6000 },
          cast: [
            { id: "f1", k: "soldier", side: "fr", yr: 1915, hat: "fez", x: 980, face: -1, act: "crouch" },
            { id: "f2", k: "soldier", side: "fr", yr: 1915, hat: "fez", x: 1180, face: -1, act: "crouch" },
            { id: "f3", k: "soldier", side: "fr", yr: 1915, hat: "kepi", x: 760, face: -1, act: "kneel" },
            { id: "f4", k: "soldier", side: "fr", yr: 1915, hat: "kepi", x: 1380, face: -1, act: "stand" }
          ],
          beats: [
            { who: "nar", say: ["A yellow-green cloud rolled towards the French lines, held by Algerian and French territorial troops. The gas burned eyes, throats and lungs.",
              "Sarımsı yeşil bir bulut, Cezayirli askerlerle Fransız yedek birliklerinin tuttuğu hatlara doğru yuvarlandı. Gaz gözleri, boğazları ve ciğerleri yakıyordu."],
              cue: "+5 f4:turn f1:stand" },
            { who: "nar", say: ["Men choked, coughed blood and died in their trenches. Those who could, ran. Within an hour a gap several kilometres wide had opened in the Allied line.",
              "Askerler boğuldu, kan öksürdü ve siperlerinde can verdi. Kaçabilen kaçtı. Bir saat içinde İtilaf hattında birkaç kilometrelik bir gedik açılmıştı."],
              cue: "+1 f1:run:-200 +1.6 f2:run:-150 +2.4 f4:run:-100 +3 f3:fall" },
            { who: "nar", say: ["The Germans themselves were surprised by the effect. They had few reserves ready, and they advanced carefully behind the cloud, wary of their own gas.",
              "Etkiye Almanlar bile şaşırdı. Hazırda pek yedekleri yoktu; kendi gazlarından çekinerek bulutun ardından temkinle ilerlediler."] }
          ]
        },
        {
          set: "trench", mood: "gas", fx: "gas", cam: { m: "push", k1: 1.12 },
          where: ["St Julien · 24 April 1915", "Saint-Julien · 24 Nisan 1915"],
          o: { flares: 1 },
          cast: [
            { id: "c1", k: "soldier", side: "uk", yr: 1915, x: 470, face: 1, act: "crouch" },
            { id: "c2", k: "soldier", side: "uk", yr: 1915, x: 650, face: -1, act: "kneel" },
            { id: "c3", k: "soldier", side: "uk", yr: 1915, x: 900, face: 1, act: "look", binoc: true }
          ],
          beats: [
            { who: "nar", say: ["Canadian troops on the flank helped to close the gap. Two days later, on 24 April, the Germans used gas against the Canadians themselves near St Julien.",
              "Yandaki Kanadalı birlikler gediğin kapatılmasına yardım etti. İki gün sonra, 24 Nisan'da, Almanlar Saint-Julien yakınlarında gazı Kanadalılara karşı da kullandı."] },
            { who: "nar", say: ["There were no gas masks yet. Soldiers held wet cloths or handkerchiefs over their faces, some soaked in urine, which was said to weaken the chlorine.",
              "Henüz gaz maskesi yoktu. Askerler yüzlerine ıslak bez ya da mendil bastırdı; bazıları, klorun etkisini azalttığı söylenen idrarla ıslatılmıştı."],
              cue: "+3 c2:crouch" },
            { who: "nar", say: ["Within weeks both sides were issuing crude gas masks, and Britain and France were soon making gas of their own. A new horror had joined the war.",
              "Birkaç hafta içinde iki taraf da askerlerine ilkel gaz maskeleri dağıtıyordu; Britanya ve Fransa da kısa sürede kendi gazlarını üretti. Savaşa yeni bir dehşet eklenmişti."] }
          ]
        },
        {
          set: "ruins", mood: "dusk", cam: "pull",
          where: ["Ypres · May 1915", "Ypres · Mayıs 1915"],
          o: { town: "ypres", fires: [[520, 790], [1150, 800]] },
          cast: [
            { id: "s1", k: "soldier", side: "uk", yr: 1915, x: 820, face: -1, act: "march", move: [1000, 700, 0.1, 0.8] }
          ],
          beats: [
            { who: "nar", say: ["The Second Battle of Ypres went on until 25 May. The Allies were pushed back towards the ruined town, but they held it for the rest of the war.",
              "İkinci Ypres Muharebesi 25 Mayıs'a kadar sürdü. İtilaf kuvvetleri harabeye dönen şehre doğru geri itildi; ama şehri savaşın sonuna dek ellerinde tuttular."] },
            { who: "nar", say: ["Gas killed far fewer men than shells and bullets. But it became the war's most feared weapon, and a symbol of science turned to slaughter.",
              "Gaz, top mermileri ve kurşunlardan çok daha az insan öldürdü. Ama savaşın en korkulan silahı ve katliama alet edilen bilimin simgesi oldu."] }
          ]
        }
      ]
    },
    {
      title: ["24 April in Constantinople", "İstanbul'da 24 Nisan"],
      when: ["The night of 24 April 1915", "24 Nisan 1915 gecesi"],
      shots: [
        {
          set: "street", mood: "night", cam: { m: "push", at: [800, 620], k1: 1.12 },
          where: ["Constantinople · the night of 24 April 1915", "İstanbul · 24 Nisan 1915 gecesi"],
          o: { vista: "minaret", lit: 0.12 },
          cast: [
            { id: "pol1", k: "officer", side: "tr", hat: "fez", x: 560, face: 1 },
            { id: "pol2", k: "soldier", side: "tr", yr: 1915, x: 400, face: 1 },
            { id: "arm1", k: "civ", hat: "fez", x: 900, face: -1, act: "stand" },
            { id: "arm2", k: "woman", x: 1060, face: -1 }
          ],
          beats: [
            { who: "nar", say: ["On the night of 24 April 1915, police in Constantinople began arresting leading members of the city's Armenian community.",
              "24 Nisan 1915 gecesi İstanbul'da polis, şehrin Ermeni cemaatinin önde gelenlerini tutuklamaya başladı."],
              cue: "+4 pol1:point:1.5" },
            { who: "nar", say: ["They were writers, doctors, lawyers, teachers, clergymen, journalists and politicians. Between 235 and 270 were taken on that first night.",
              "Tutuklananlar yazarlar, doktorlar, avukatlar, öğretmenler, din adamları, gazeteciler ve siyasetçilerdi. İlk gece 235 ile 270 arasında kişi gözaltına alındı."],
              cue: "+3 arm1:walk:640 +5 arm2:raise" },
            { who: "nar", say: ["The order came from the Interior Minister, Talat Pasha. In the end some 2,345 people were arrested or deported from the capital.",
              "Emir Dâhiliye Nazırı Talat Paşa'dan gelmişti. Sonunda başkentte 2.345 kadar kişi tutuklandı ya da sürgüne gönderildi."] }
          ]
        },
        {
          set: "station", mood: "night", cam: "panR",
          where: ["Haydarpaşa station", "Haydarpaşa Garı"],
          cast: [
            { id: "tr1", k: "train", x: 1500, y: 812, s: 1.0, cars: 3, lit: false },
            { id: "g1", k: "soldier", side: "tr", yr: 1915, x: 380, face: 1 },
            { id: "d1", k: "civ", hat: "fez", x: 560, act: "walk", move: [520, 820, 0.05, 0.6] },
            { id: "d2", k: "civ", hat: "bowler", x: 700, act: "walk", move: [660, 960, 0.08, 0.62] },
            { id: "d3", k: "clerk", x: 860, act: "walk", move: [820, 1120, 0.1, 0.65] }
          ],
          beats: [
            { who: "nar", say: ["Many were taken across the Bosphorus to Haydarpaşa station, and sent by train to Çankırı and Ayaş in central Anatolia.",
              "Pek çoğu Boğaz'ın karşı yakasındaki Haydarpaşa Garı'na götürüldü ve trenle Orta Anadolu'da Çankırı'ya ve Ayaş'a gönderildi."] },
            { who: "nar", say: ["Most never came back. The poets Daniel Varujan and Siamanto were killed that summer. The composer Komitas survived, but never recovered from what he saw.",
              "Çoğu bir daha dönmedi. Şairler Daniel Varujan ve Siamanto o yaz öldürüldü. Besteci Komitas hayatta kaldı; ama gördüklerinin etkisinden hiç kurtulamadı."] }
          ]
        },
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [700, 560], k1: 1.12 },
          where: ["Constantinople · the Ministry of the Interior", "İstanbul · Dâhiliye Nezareti"],
          o: { kind: "office", mapView: "turkey", outside: "city", city: "istanbul", hour: 23 },
          cast: [
            { id: "talat", k: "minister", side: "tr", x: 600, face: 1, act: "read", paper: true },
            { id: "sec", k: "clerk", x: 1050, face: -1, act: "attention" }
          ],
          beats: [
            { who: "nar", say: ["The government said it was acting against Armenian revolutionary committees in wartime. Russian armies stood on the eastern border, with Armenian volunteers among them.",
              "Hükûmet, savaş koşullarında Ermeni ihtilal komitelerine karşı harekete geçtiğini söylüyordu. Doğu sınırında Rus orduları vardı; aralarında Ermeni gönüllüler de bulunuyordu."] },
            { who: "nar", say: ["In the eastern city of Van, fighting had broken out on 20 April between Armenians and government forces. One side calls it a rebellion, the other self-defence.",
              "Doğudaki Van şehrinde 20 Nisan'da Ermenilerle hükûmet kuvvetleri arasında çatışma çıkmıştı. Bir taraf buna isyan, öbür taraf meşru müdafaa der."] }
          ]
        },
        {
          set: "map", mood: "amber", cam: { m: "pull", k0: 1.12 },
          o: { view: "turkey", title: ["Anatolia, April 1915", "Anadolu, Nisan 1915"], sub: ["The arrests and the first deportations", "Tutuklamalar ve ilk sürgünler"],
            places: ["istanbul", "ankara", "van", "erzurum", "adana", "aleppo"], rank: 2,
            routes: [{ pts: ["istanbul", [40.75, 30.4], [40.6, 33.6]], side: "k", at: [0.1, 0.4], ship: false, label: ["Çankırı and Ayaş", "Çankırı ve Ayaş"] }],
            pins: [{ at: "van", side: "k", t: 0.3, label: ["Van, 20 April", "Van, 20 Nisan"] }],
            rings: [{ at: "istanbul", t: 0.05, r: 34 }] },
          beats: [
            { who: "nar", say: ["The arrests of 24 April are usually taken as the start of the deportation and destruction of the Ottoman Armenians. Armenians remember the day every year.",
              "24 Nisan tutuklamaları, genellikle Osmanlı Ermenilerinin sürgün ve yok edilişinin başlangıcı sayılır. Ermeniler bu günü her yıl anar."] },
            { who: "nar", say: ["Deportations from some towns in Cilicia had begun earlier that month. In the months that followed they spread across most of Anatolia.",
              "O ay Kilikya'daki bazı kasabalardan sürgünler daha önce başlamıştı. Sonraki aylarda sürgün Anadolu'nun büyük bölümüne yayıldı."] },
            { who: "nar", say: ["What followed is still fiercely debated. Most genocide scholars, many historians, and many parliaments and governments call it genocide.",
              "Bundan sonra yaşananlar bugün de şiddetle tartışılıyor. Soykırım araştırmacılarının çoğu, pek çok tarihçi, parlamento ve hükûmet bunu soykırım olarak nitelendirir."] },
            { who: "nar", say: ["The Turkish state rejects the term. It speaks of a wartime relocation in which many died, in a war that also brought terrible suffering to the Muslims of the east.",
              "Türkiye Cumhuriyeti bu nitelemeyi reddeder; doğudaki Müslümanlara da büyük acılar yaşatan bir savaşın ortasında, pek çok kişinin öldüğü bir savaş dönemi tehcirinden söz eder."] }
          ]
        }
      ]
    },
    {
      title: ["The Landings", "Çıkarmalar"],
      when: ["Sunday 25 April 1915", "25 Nisan 1915 Pazar"],
      shots: [
        {
          set: "map", mood: "amber", cam: { m: "push", at: "achibaba", k1: 1.14 },
          o: { view: "dardanelles", title: ["The Gallipoli peninsula", "Gelibolu Yarımadası"], sub: ["25 April 1915", "25 Nisan 1915"],
            places: ["anzac", "helles", "kumkale", "chunuk", "krithia", "achibaba"],
            arrows: [{ from: [40.1, 25.98], to: "helles", side: "e", at: [0.2, 0.45], w: 22, label: ["29th Division", "29. Tümen"] },
              { from: [40.3, 26.05], to: "anzac", side: "e", at: [0.52, 0.75], w: 22, label: ["ANZAC", "ANZAK"] },
              { from: [39.92, 26.05], to: "kumkale", side: "e", at: [0.62, 0.85], w: 18, label: ["French", "Fransızlar"] }] },
          beats: [
            { who: "nar", say: ["Before dawn on 25 April, Allied troops landed on the Gallipoli peninsula. The British 29th Division came ashore at Seddülbahir, Cape Helles, on its tip.",
              "25 Nisan'da şafaktan önce İtilaf askerleri Gelibolu Yarımadası'na çıkarma yaptı. İngiliz 29. Tümeni, yarımadanın ucundaki Seddülbahir'e çıktı."] },
            { who: "nar", say: ["Further north, Australian and New Zealand troops, the Anzacs, landed near Arıburnu. The French made a diversionary landing at Kumkale, on the Asian shore.",
              "Daha kuzeyde Avustralyalı ve Yeni Zelandalı askerler, yani Anzaklar, Arıburnu yakınlarında karaya çıktı. Fransızlar ise Anadolu yakasındaki Kumkale'ye oyalama çıkarması yaptı."] }
          ]
        },
        {
          set: "beach", mood: "dawn", cam: { m: "panR", hand: 0.6 },
          where: ["Arıburnu (Anzac Cove) · about 04:30", "Arıburnu (Anzak Koyu) · saat 04.30 sularında"],
          o: { sphinx: true },
          cast: [
            { id: "bt1", k: "boat", x: -160, y: 792, s: 0.95, men: 6, helmets: false, move: [-160, 360, 0, 0.3] },
            { id: "bt2", k: "boat", x: -420, y: 798, s: 1.0, men: 6, move: [-420, 120, 0.04, 0.34] },
            { id: "a1", k: "soldier", side: "au", yr: 1915, hat: "slouch", x: 420, t0: 0.3 },
            { id: "a2", k: "soldier", side: "au", yr: 1915, hat: "slouch", x: 330, t0: 0.32 },
            { id: "a3", k: "soldier", side: "au", yr: 1915, x: 250, t0: 0.34 }
          ],
          beats: [
            { who: "nar", say: ["The Anzacs came ashore in the half-light at about half past four, north of their planned beach, beneath steep ridges covered in scrub.",
              "Anzaklar alacakaranlıkta, saat dört buçuk sularında, planlanan sahilin kuzeyinde, fundalıklarla kaplı sarp sırtların dibinde karaya çıktı."],
              cue: "+5 muzzle:960:560:0.6 +7 boom:620:770:0.7:0.9:w +9 muzzle:1180:540:0.6" },
            { who: "nar", say: ["Only a small Ottoman force held the heights. Its fire could not stop the landing, but it slowed the climb and bought precious time.",
              "Tepeleri yalnızca küçük bir Osmanlı kuvveti tutuyordu. Ateşleri çıkarmayı durduramadı; ama tırmanışı yavaşlattı ve çok değerli zaman kazandırdı."],
              cue: "a1:run:1100 +0.5 a2:run:1000 +1 a3:run:900 +4 muzzle:1000:560:0.6 +6 boom:860:760:0.8:0.95 a3:fall" }
          ]
        },
        {
          set: "beach", mood: "dawn", cam: { m: "push", at: [700, 700], k1: 1.12, hand: 0.5 },
          where: ["Seddülbahir · V Beach · morning of 25 April", "Seddülbahir · V Sahili · 25 Nisan sabahı"],
          o: { sphinx: false },
          cast: [
            { id: "clyde", k: "ship", ship: "steamer", x: 300, y: 804, s: 1.0, face: 1 },
            { id: "u1", k: "soldier", side: "uk", yr: 1915, x: 560, face: 1, act: "run", move: [520, 760, 0.1, 0.5] },
            { id: "u2", k: "soldier", side: "uk", yr: 1915, x: 700, face: 1, act: "run", move: [650, 900, 0.15, 0.55] },
            { id: "u3", k: "soldier", side: "uk", yr: 1915, x: 840, face: 1, act: "crouch" }
          ],
          beats: [
            { who: "nar", say: ["At Seddülbahir the landings met disaster on two beaches. At V Beach the collier River Clyde was run aground to land two thousand men through doors cut in her sides.",
              "Seddülbahir'de iki sahilde çıkarma felakete dönüştü. V Sahili'nde River Clyde adlı kömür gemisi, yanlarına açılan kapılardan iki bin askeri indirmek için karaya oturtuldu."],
              cue: "+5 muzzle:1100:560:0.6 +6 muzzle:1250:580:0.6" },
            { who: "nar", say: ["Ottoman soldiers dug in above the beach, under Major Mahmut Sabri Bey, poured fire into the boats and the ship's doors. Many men died before they reached the sand.",
              "Sahilin yukarısında mevzilenen, Binbaşı Mahmut Sabri Bey komutasındaki Osmanlı askerleri filikalara ve geminin kapılarına ateş yağdırdı. Pek çok asker kumsala varamadan öldü."],
              cue: "+1 muzzle:1100:560:0.6 +2 u1:fall +3 muzzle:1250:580:0.6 +4 u2:fall +6 boom:640:770:0.8:0.9:w" }
          ]
        },
        {
          set: "mountain", mood: "day", cam: { m: "push", at: [700, 600], k1: 1.14, hand: 0.4 },
          where: ["The ridges above Arıburnu · about 10:00", "Arıburnu sırtları · saat 10.00 sularında"],
          o: { snow: false },
          cast: [
            { id: "kemal", k: "officer", side: "tr", hat: "kalpak", x: 560, face: 1 },
            { id: "t1", k: "soldier", side: "tr", yr: 1915, x: 330, face: 1, act: "kneel" },
            { id: "t2", k: "soldier", side: "tr", yr: 1915, x: 820, face: 1, act: "crouch" },
            { id: "t3", k: "soldier", side: "tr", yr: 1915, x: 180, face: 1, act: "stand" },
            { id: "t4", k: "soldier", side: "tr", yr: 1915, x: 980, face: 1, act: "kneel" }
          ],
          beats: [
            { who: "nar", say: ["On the ridges above Arıburnu, the commander of the 19th Division, Lieutenant-Colonel Mustafa Kemal, hurried forward with the 57th Regiment.",
              "Arıburnu'nun üstündeki sırtlarda 19. Tümen Komutanı Yarbay Mustafa Kemal, 57. Alay'la birlikte ileri atıldı."] },
            { who: "nar", say: ["By his own account, he met soldiers falling back because their ammunition was gone. He ordered them to fix bayonets and lie down facing the enemy.",
              "Kendi anlatımına göre, cephanesi bittiği için geri çekilen askerlerle karşılaştı. Onlara süngü takıp düşmana dönük olarak yere yatmalarını emretti."],
              cue: "+4 kemal:point:1.6 +6 t3:kneel" },
            { who: "kemal", q: "att", src: "Mustafa Kemal's own later account (interview with Ruşen Eşref Ünaydın, published 1918; also his Arıburnu report). No written order with these words survives; published wordings differ",
              say: ["I do not order you to attack, I order you to die. In the time which passes until we die, other troops and commanders can take our place.",
                "Ben size taarruzu emretmiyorum, ölmeyi emrediyorum. Biz ölünceye kadar geçecek zaman zarfında yerimize başka kuvvetler gelir, başka komutanlar hâkim olabilir."],
              cue: "+8 t1:charge:1400 t2:charge:1450 t4:charge:1500 +8.4 t3:charge:1350" },
            { who: "nar", say: ["These words come from his own later account. The 57th was not wiped out that day, but over the first ten days it lost about two-thirds of its men.",
              "Bu sözler onun sonraki anlatımından gelir. 57. Alay o gün yok olmadı; ama ilk on günde gücünün yaklaşık üçte ikisini kaybetti."] }
          ]
        },
        {
          set: "sea", mood: "night", cam: { m: "push", k1: 1.1 },
          where: ["Off Arıburnu · the night of 25 to 26 April", "Arıburnu açıkları · 25'i 26 Nisan'a bağlayan gece"],
          o: { coast: "cliffs" },
          cast: [
            { id: "qe", k: "ship", ship: "dread", x: 1100, y: 690, s: 0.55, face: -1, lights: true },
            { id: "tp", k: "ship", ship: "liner", x: 420, y: 670, s: 0.42, face: 1, lights: true },
            { id: "bt", k: "boat", x: 780, y: 790, s: 1.0, men: 5 }
          ],
          beats: [
            { who: "nar", say: ["The counter-attack stopped the Anzacs short of the heights of Conkbayırı. That night their commanders even talked of taking the troops off again.",
              "Karşı taarruz, Anzakları Conkbayırı sırtlarına varmadan durdurdu. O gece komutanları, askerleri yeniden gemilere bindirmeyi bile konuştu."] },
            { who: "hamilton", q: "para", src: "Hamilton's message to Birdwood, night of 25–26 April 1915, as printed in C. E. W. Bean, Official History of Australia in the War, vol. I",
              say: ["There is nothing for it but to dig yourselves right in and stick it out… you have only to dig, dig, dig, until you are safe.",
                "Yapılacak tek şey, iyice toprağa gömülüp dayanmak… Artık tek yapmanız gereken kazmak, kazmak, kazmak; güvende olana dek."] },
            { who: "nar", say: ["They stayed. In the days that followed, both sides dug lines of trenches that would hardly move for the next eight months.",
              "Kaldılar. Sonraki günlerde iki taraf da sekiz ay boyunca neredeyse hiç kıpırdamayacak siper hatları kazdı."] }
          ]
        }
      ]
    }
  ]
});

/* ======================= MAY 1915 ======================= */
GW.film("1915-05", {
  title: ["Lusitania", "Lusitania"],
  date: ["May 1915", "Mayıs 1915"],
  mood: "day",
  poster: [0, 1, 0.62],
  topics: [
    {
      title: ["The Sinking of the Lusitania", "Lusitania'nın Batışı"],
      when: ["1 to 10 May 1915", "1–10 Mayıs 1915"],
      shots: [
        {
          set: "street", mood: "day", cam: { m: "push", at: [800, 600], k1: 1.1 },
          where: ["New York · Saturday 1 May 1915", "New York · 1 Mayıs 1915 Cumartesi"],
          o: { vista: "none", lit: 0.2 },
          cast: [
            { id: "r1", k: "civ", hat: "bowler", x: 560, face: 1, act: "read", paper: true },
            { id: "w1", k: "woman", x: 770, face: -1 },
            { id: "r2", k: "civ", hat: "boater", x: 1040, face: -1, act: "read", paper: true }
          ],
          beats: [
            { who: "nar", say: ["On 1 May 1915 the Cunard liner Lusitania, one of the fastest ships afloat, sailed from New York for Liverpool with 1,959 people aboard.",
              "1 Mayıs 1915'te dünyanın en hızlı gemilerinden, Cunard şirketinin yolcu gemisi Lusitania, 1.959 kişiyle New York'tan Liverpool'a doğru yola çıktı."] },
            { who: "nar", say: ["That morning some New York newspapers printed a notice from the German Embassy, placed right beside Cunard's own sailing advertisement.",
              "O sabah bazı New York gazeteleri, Cunard'ın sefer ilanının hemen yanında Alman Büyükelçiliği'nin bir duyurusunu yayımladı."] },
            { who: "embassy", q: "para", src: "Imperial German Embassy notice dated 22 April 1915, printed in US newspapers on 1 May 1915",
              say: ["Travellers sailing in the war zone on ships of Great Britain or her allies do so at their own risk.",
                "Savaş bölgesinde Büyük Britanya'ya ya da müttefiklerine ait gemilerle yolculuk edenler, bunu kendi sorumluluklarında yaparlar."],
              cue: "+2 w1:turn" }
          ]
        },
        {
          set: "sea", mood: "day", cam: { m: "push", at: [620, 680], k1: 1.12 },
          where: ["Off the Old Head of Kinsale, Ireland · 7 May 1915, about 14:10", "İrlanda, Old Head of Kinsale açıkları · 7 Mayıs 1915, saat 14.10 sularında"],
          o: { coast: "right", clouds: 5 },
          cast: [{ id: "lus", k: "ship", ship: "liner", x: 420, y: 716, s: 0.78, face: 1, sinkDur: 17000, sinkDir: -1, move: [360, 560, 0, 0.45] }],
          beats: [
            { who: "nar", say: ["On the afternoon of 7 May, off the Old Head of Kinsale in southern Ireland, the German submarine U-20 sighted the liner.",
              "7 Mayıs öğleden sonra, güney İrlanda'da Old Head of Kinsale açıklarında, Alman denizaltısı U-20 gemiyi gördü."] },
            { who: "nar", say: ["Her commander, Kapitänleutnant Walther Schwieger, fired a single torpedo. It struck the starboard side, and a second, larger explosion followed.",
              "Denizaltının komutanı Yüzbaşı Walther Schwieger tek bir torpido attı. Torpido geminin sancak tarafına çarptı; ardından ikinci ve daha büyük bir patlama geldi."],
              cue: "+5 boom:560:716:1.3:0.9:w flash:0.4 shake:6 +7 boom:590:690:1.7:0.9 flash:0.55 shake:10" },
            { who: "nar", say: ["Lusitania listed so steeply that many lifeboats could not be launched. She sank in about eighteen minutes.",
              "Lusitania öyle hızla yan yattı ki filikaların çoğu suya indirilemedi. Gemi yaklaşık on sekiz dakikada battı."],
              cue: "lus:sink" }
          ]
        },
        {
          set: "sea", mood: "dusk", cam: "panR",
          where: ["The Irish coast · evening of 7 May", "İrlanda kıyısı · 7 Mayıs akşamı"],
          o: { coast: "right" },
          cast: [
            { id: "lb1", k: "boat", x: 420, y: 786, s: 0.95, men: 6, row: false },
            { id: "lb2", k: "boat", x: 1000, y: 770, s: 0.8, men: 5 },
            { id: "fb", k: "ship", ship: "dhow", x: 1400, y: 700, s: 0.6, face: -1, move: [1450, 1150, 0, 0.8] }
          ],
          beats: [
            { who: "nar", say: ["About 1,198 people died, among them 128 Americans and nearly a hundred children. Fishing boats and steamers from the Irish coast picked up the survivors.",
              "Yaklaşık 1.198 kişi öldü; aralarında 128 Amerikalı ve yüze yakın çocuk vardı. Sağ kalanları İrlanda kıyısından gelen balıkçı tekneleri ve vapurlar topladı."] },
            { who: "nar", say: ["Germany said the ship was an armed auxiliary carrying war materials. She was not armed, but her cargo did include rifle ammunition and shell fuses.",
              "Almanya, geminin savaş malzemesi taşıyan silahlı bir yardımcı gemi olduğunu ileri sürdü. Gemi silahlı değildi; ama yükünde tüfek mermileri ve top tapaları da vardı."] },
            { who: "nar", say: ["Whether that cargo caused the second explosion is still debated. A boiler explosion or coal dust are among the other possible causes.",
              "İkinci patlamanın bu yükten kaynaklanıp kaynaklanmadığı hâlâ tartışılıyor. Bir kazan patlaması ya da kömür tozu, öteki olası nedenler arasında sayılır."] }
          ]
        },
        {
          set: "hall", mood: "day", cam: { m: "push", at: [800, 500], k1: 1.14 },
          where: ["Philadelphia · Convention Hall · 10 May 1915", "Philadelphia · Convention Hall · 10 Mayıs 1915"],
          o: { kind: "parliament", flag: "us", lectern: true, cheer: 0.62, hats: ["bowler", "boater", "bare", "womanhat"] },
          cast: [{ id: "wilson", k: "minister", side: "us", x: 800, y: 700, s: 1.1, depth: 0.8, glasses: true }],
          beats: [
            { who: "nar", say: ["Anger swept Britain and the United States. In several British cities, crowds attacked shops owned by people of German origin.",
              "Britanya'da ve Amerika'da büyük bir öfke dalgası kabardı. İngiltere'nin birçok şehrinde kalabalıklar Alman kökenli kişilerin dükkânlarına saldırdı."] },
            { who: "wilson", q: "doc", src: "Woodrow Wilson, address to newly naturalised citizens, Convention Hall, Philadelphia, 10 May 1915",
              say: ["There is such a thing as a man being too proud to fight. There is such a thing as a nation being so right that it does not need to convince others by force that it is right.",
                "Savaşamayacak kadar gururlu olmak diye bir şey vardır. Haklı olduğuna başkalarını zorla inandırmaya gerek duymayacak kadar haklı bir millet olmak diye bir şey vardır."] },
            { who: "nar", say: ["Wilson sent Berlin a series of stern notes instead. In June his Secretary of State, William Jennings Bryan, resigned, fearing they would drag America into the war.",
              "Wilson bunun yerine Berlin'e bir dizi sert nota gönderdi. Dışişleri Bakanı William Jennings Bryan, bu notaların Amerika'yı savaşa sürükleyeceğinden korkarak Haziran'da istifa etti."] }
          ]
        }
      ]
    },
    {
      title: ["Gorlice and Rome", "Gorlice ve Roma"],
      when: ["26 April to 24 May 1915", "26 Nisan – 24 Mayıs 1915"],
      shots: [
        {
          set: "map", mood: "amber", cam: { m: "push", at: "tarnow", k1: 1.15 },
          o: { view: "galicia", title: ["Gorlice–Tarnów", "Gorlice–Tarnów"], sub: ["The breakthrough of 2 May 1915", "2 Mayıs 1915 yarması"],
            places: ["gorlice", "tarnow", "przemysl", "lemberg", "krakow"],
            fronts: [{ key: "ef1914", side: "e", at: [0.02, 0.2], w: 4 }],
            arrows: [{ from: [49.75, 20.6], to: [49.85, 22.4], side: "c", at: [0.4, 0.8], w: 30, bend: -0.12, label: ["Mackensen", "Mackensen"] }] },
          beats: [
            { who: "nar", say: ["On 2 May German and Austro-Hungarian troops struck the Russian line in Galicia, between the small towns of Gorlice and Tarnów.",
              "2 Mayıs'ta Alman ve Avusturya-Macaristan birlikleri, Galiçya'da Gorlice ile Tarnów kasabaları arasında Rus hattına yüklendi."] },
            { who: "nar", say: ["The attack was led by General August von Mackensen and a new German Eleventh Army. It opened with one of the heaviest bombardments yet seen in the East.",
              "Taarruzu General August von Mackensen ve yeni kurulan Alman 11. Ordusu yönetiyordu. Saldırı, Doğu'da o güne dek görülmüş en ağır bombardımanlardan biriyle başladı."] }
          ]
        },
        {
          set: "field", mood: "dawn", cam: { m: "panR", hand: 0.8 },
          where: ["Near Gorlice · 2 May 1915", "Gorlice yakınları · 2 Mayıs 1915"],
          o: { bursts: 3, every: 3600, trees: "poplar" },
          cast: [
            { id: "r1", k: "soldier", side: "ru", yr: 1915, x: 1100, face: -1, act: "crouch" },
            { id: "r2", k: "soldier", side: "ru", yr: 1915, x: 1300, face: -1, act: "kneel" },
            { id: "g1", k: "soldier", side: "de", yr: 1915, x: -100, act: "march", move: [-100, 420, 0.35, 0.95] },
            { id: "g2", k: "soldier", side: "de", yr: 1915, x: -260, act: "march", move: [-260, 260, 0.38, 0.97] }
          ],
          beats: [
            { who: "nar", say: ["The Russian Third Army was short of shells, and even of rifles. Its shallow trenches were smashed, and the front broke open.",
              "Rus 3. Ordusu'nun top mermisi, hatta tüfeği bile kıttı. Sığ siperleri darmadağın oldu ve cephe yarıldı."],
              cue: "+3 boom:1150:760:1.1:0.95 shake:8 +5 r1:run:1700 +5.5 r2:run:1700" },
            { who: "nar", say: ["Within days the Russians were in full retreat across Galicia. The gains of 1914 melted away, and by the end of June hundreds of thousands had been captured.",
              "Birkaç gün içinde Ruslar Galiçya boyunca tam bir geri çekilmeye başladı. 1914'te kazandıkları yerler eriyip gitti; Haziran sonuna dek yüz binlercesi esir düştü."] }
          ]
        },
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [760, 560], k1: 1.1 },
          where: ["Rome · the government of Antonio Salandra", "Roma · Antonio Salandra hükûmeti"],
          o: { kind: "palace", windows: 2, chandeliers: [[800, 160, 0.8]], outside: "city", city: "town",
            props: [{ k: "table", x: 700, w: 360, cloth: true, papers: true, front: true }] },
          cast: [
            { id: "salandra", k: "minister", side: "it", x: 560, face: 1, act: "read", paper: true },
            { id: "sonnino", k: "minister", side: "it", x: 1000, face: -1, mus: "walrus" }
          ],
          beats: [
            { who: "nar", say: ["Meanwhile Italy had made its choice. On 26 April, in London, it secretly signed a treaty with Britain, France and Russia.",
              "Bu arada İtalya seçimini yapmıştı. 26 Nisan'da Londra'da Britanya, Fransa ve Rusya'yla gizli bir antlaşma imzaladı."] },
            { who: "nar", say: ["Italy was promised Trentino, South Tyrol, Trieste and much of the Adriatic coast, and a share of Anatolia around Antalya if the Ottoman Empire was divided.",
              "İtalya'ya Trentino, Güney Tirol, Trieste ve Adriyatik kıyısının büyük kısmı; Osmanlı Devleti paylaşılırsa da Antalya çevresinde Anadolu'dan bir pay vaat edildi."],
              cue: "+4 sonnino:point:1.5" },
            { who: "nar", say: ["In return Italy would enter the war within a month. Prime Minister Antonio Salandra had spoken of Italy's 'sacred egoism': its own interests came first.",
              "Karşılığında İtalya bir ay içinde savaşa girecekti. Başbakan Antonio Salandra, İtalya'nın 'kutsal bencilliği'nden söz etmişti: önce kendi çıkarları gelirdi."] }
          ]
        },
        {
          set: "square", mood: "dusk", cam: { m: "push", k1: 1.1 },
          where: ["Rome · 'Radiant May' 1915", "Roma · 1915'in 'Parlak Mayıs'ı"],
          o: { building: "townhall", drape: "it", banners: ["it", "it"], flicker: true, crowd: { cheer: 0.35, hats: ["boater", "bowler", "bare", "womanhat", "flatcap"], flags: "#35553a" } },
          cast: [{ id: "dannunzio", k: "civ", hat: "bare", x: 800, y: 430, s: 0.5, depth: 0.46, act: "raise" }],
          beats: [
            { who: "nar", say: ["Most members of parliament, and most Italians, had wanted to stay neutral. But that May, noisy crowds calling for war filled the squares.",
              "Milletvekillerinin çoğu ve İtalyanların büyük kısmı tarafsız kalmak istiyordu. Ama o Mayıs, savaş isteyen gürültülü kalabalıklar meydanları doldurdu."] },
            { who: "nar", say: ["One of their loudest voices was the poet Gabriele D'Annunzio. On 20 May parliament gave the government its war powers.",
              "En gür seslerinden biri şair Gabriele D'Annunzio'ydu. 20 Mayıs'ta parlamento hükûmete savaş yetkileri verdi."], cue: "cheer" },
            { who: "nar", say: ["On 23 May 1915 Italy declared war on Austria-Hungary. It would not declare war on Germany until August 1916.",
              "23 Mayıs 1915'te İtalya Avusturya-Macaristan'a savaş ilan etti. Almanya'ya savaş ilanı ise Ağustos 1916'ya kadar gecikecekti."] }
          ]
        },
        {
          set: "map", mood: "amber", cam: { m: "push", at: "gorizia", k1: 1.14 },
          o: { view: "italy", title: ["The Italian front", "İtalya Cephesi"], sub: ["From 24 May 1915", "24 Mayıs 1915'ten itibaren"],
            places: ["trento", "trieste", "gorizia", "udine", "venice", "vienna"],
            fronts: [{ key: "it1915", side: "c", at: [0.05, 0.4], w: 5 }],
            pins: [{ at: "trieste", side: "c", t: 0.5, label: ["Goal: Trieste", "Hedef: Trieste"] }] },
          beats: [
            { who: "nar", say: ["A new front opened along the mountains, from Switzerland to the Adriatic. The Italians' first goal lay on the river Isonzo, on the road to Trieste.",
              "İsviçre'den Adriyatik'e uzanan dağlar boyunca yeni bir cephe açıldı. İtalyanların ilk hedefi, Trieste yolundaki Isonzo Nehri'ydi."] },
            { who: "nar", say: ["Austria-Hungary, already reeling in Galicia, now faced three enemies at once: Russia, Serbia and Italy.",
              "Galiçya'da zaten sarsılan Avusturya-Macaristan artık aynı anda üç düşmanla karşı karşıyaydı: Rusya, Sırbistan ve İtalya."] }
          ]
        }
      ]
    },
    {
      title: ["Deadlock, and the Deportation Law", "Kilitlenme ve Tehcir Kanunu"],
      when: ["May 1915", "Mayıs 1915"],
      shots: [
        {
          set: "sea", mood: "night", cam: { m: "push", k1: 1.12 },
          where: ["Morto Bay, near Seddülbahir · night of 12 to 13 May", "Morto Koyu, Seddülbahir yakınları · 12'yi 13 Mayıs'a bağlayan gece"],
          o: { coast: "left" },
          cast: [
            { id: "goliath", k: "ship", ship: "pre", x: 760, y: 748, s: 0.9, face: -1, sinkDur: 9000, sinkDir: 1 },
            { id: "muavenet", k: "ship", ship: "destroyer", x: 1500, y: 690, s: 0.46, face: -1, move: [1560, 1150, 0, 0.35] }
          ],
          beats: [
            { who: "nar", say: ["At sea the Allies kept losing ships. On the night of 13 May the Ottoman destroyer Muavenet-i Milliye slipped into Morto Bay and torpedoed HMS Goliath.",
              "Denizde İtilaf devletleri gemi kaybetmeyi sürdürdü. 13 Mayıs gecesi Osmanlı muhribi Muavenet-i Milliye Morto Koyu'na sızdı ve HMS Goliath'ı torpilledi."],
              cue: "+7 boom:780:752:1.3:0.9:w flash:0.4 +8.5 boom:720:748:1.1:0.9:w +9 goliath:sink" },
            { who: "nar", say: ["Goliath sank within minutes, and most of her crew were lost. Later in May a German submarine, U-21, sank the battleships Triumph and Majestic.",
              "Goliath birkaç dakikada battı; mürettebatının çoğu hayatını kaybetti. Mayıs sonunda Alman denizaltısı U-21, Triumph ve Majestic zırhlılarını da batırdı."],
              cue: "muavenet:move:1700:0.12" }
          ]
        },
        {
          set: "nml", mood: "night", cam: { m: "panL", hand: 0.8 },
          where: ["The Anzac line · before dawn, 19 May 1915", "Anzak hattı · 19 Mayıs 1915, şafaktan önce"],
          o: { wire: false, bursts: 1, every: 5000 },
          cast: [
            { id: "t1", k: "soldier", side: "tr", yr: 1915, x: 1500, face: -1, act: "charge", move: [1500, 900, 0.1, 0.5] },
            { id: "t2", k: "soldier", side: "tr", yr: 1915, x: 1650, face: -1, act: "charge", move: [1650, 1100, 0.12, 0.52] },
            { id: "t3", k: "soldier", side: "tr", yr: 1915, x: 1750, face: -1, act: "charge", move: [1750, 1280, 0.15, 0.55] },
            { id: "a1", k: "soldier", side: "au", yr: 1915, hat: "slouch", x: 220, face: 1, act: "aim" }
          ],
          beats: [
            { who: "nar", say: ["On land, the Ottoman command tried to drive the Anzacs into the sea. Before dawn on 19 May, some 40,000 men attacked the Anzac line.",
              "Karada Osmanlı komutanlığı Anzakları denize dökmek istiyordu. 19 Mayıs'ta şafaktan önce 40.000 kadar asker Anzak hattına saldırdı."] },
            { who: "nar", say: ["The Anzacs had been warned, and were waiting. Rifles and machine guns cut the attackers down in the open ground between the trenches.",
              "Anzaklar önceden uyarılmıştı ve hazır bekliyordu. Tüfekler ve makineli tüfekler, siperlerin arasındaki açık arazide saldıranları biçti."],
              cue: "+1 muzzle:300:690:0.8 +2 muzzle:300:690:0.8 +3 t1:fall +4 muzzle:300:690:0.8 +5 t3:fall +6 boom:1000:740:0.9:0.6" },
            { who: "nar", say: ["By most accounts the Ottomans lost about 10,000 men, some 3,000 of them killed. Anzac losses were a few hundred.",
              "Pek çok kaynağa göre Osmanlılar 10.000 kadar kayıp verdi; bunların 3.000 kadarı şehit düştü. Anzakların kaybı birkaç yüz kişiydi."],
              cue: "+2 t2:fall" }
          ]
        },
        {
          set: "field", mood: "day", cam: { m: "push", at: [800, 620], k1: 1.1 },
          where: ["Between the lines at Arıburnu · 24 May 1915", "Arıburnu'nda iki hattın arası · 24 Mayıs 1915"],
          o: { wire: false, stumps: false, smoke: [] },
          cue: "d1:fall d2:fall d3:fall",
          cast: [
            { id: "d1", k: "soldier", side: "tr", yr: 1915, x: 330, face: 1 },
            { id: "d2", k: "soldier", side: "au", yr: 1915, x: 1320, face: -1 },
            { id: "d3", k: "soldier", side: "tr", yr: 1915, x: 820, face: -1 },
            { id: "au1", k: "soldier", side: "au", yr: 1915, hat: "slouch", rifle: false, x: 600, face: 1 },
            { id: "tr1", k: "soldier", side: "tr", yr: 1915, rifle: false, x: 1040, face: -1 },
            { id: "flag", k: "officer", side: "tr", hat: "kalpak", x: 820, y: 720, s: 1.1, depth: 0.8, flag: "#e6e0d0" }
          ],
          beats: [
            { who: "nar", say: ["The dead lay in their thousands between the lines, rotting in the heat. On 24 May both sides agreed to a truce of about nine hours to bury them.",
              "Siperlerin arasında binlerce ölü yatıyor, sıcakta çürüyordu. 24 Mayıs'ta iki taraf, ölüleri gömmek için dokuz saat kadar süren bir ateşkeste anlaştı."] },
            { who: "nar", say: ["Burial parties from both armies worked side by side. Men who had tried to kill each other days before swapped cigarettes and a few words.",
              "İki ordunun gömme mangaları yan yana çalıştı. Birkaç gün önce birbirini öldürmeye çalışan adamlar sigara ve birkaç kelime alıp verdi."],
              cue: "+3 au1:shake tr1:shake" },
            { who: "nar", say: ["In the afternoon both sides went back to their trenches, and the firing began again. The campaign had settled into a bloody deadlock.",
              "Öğleden sonra herkes siperine döndü ve ateş yeniden başladı. Harekât kanlı bir kilitlenmeye dönüşmüştü."],
              cue: "+2 au1:walk:-200 tr1:walk:1800" }
          ]
        },
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [720, 560], k1: 1.12 },
          where: ["Constantinople · the Council of Ministers · May 1915", "İstanbul · Meclis-i Vükelâ · Mayıs 1915"],
          o: { kind: "office", mapView: "turkey", outside: "city", city: "istanbul", hour: 20 },
          cast: [
            { id: "talat", k: "minister", side: "tr", x: 560, face: 1, act: "read", paper: true },
            { id: "saidhalim", k: "minister", side: "tr", x: 1040, face: -1, mus: "walrus" }
          ],
          beats: [
            { who: "nar", say: ["On 24 May Britain, France and Russia publicly warned that they would hold members of the Ottoman government personally responsible for the massacres of Armenians.",
              "24 Mayıs'ta Britanya, Fransa ve Rusya, Ermenilere yönelik katliamlardan Osmanlı hükûmetinin üyelerini şahsen sorumlu tutacaklarını açıkça ilan etti."] },
            { who: "nar", say: ["On 27 May the Ottoman government issued a temporary law allowing army commanders to deport any population they judged a threat to security.",
              "27 Mayıs'ta Osmanlı hükûmeti, ordu komutanlarına güvenlik için tehlikeli gördükleri halkı sürgün etme yetkisi veren geçici bir kanun çıkardı."] },
            { who: "nar", say: ["The law, known in Turkish as the Tehcir law, did not name the Armenians. In practice it was used to uproot the Armenians of most of Anatolia, far from any front.",
              "Tehcir Kanunu diye bilinen bu kanun Ermenilerin adını anmıyordu; ama uygulamada, cepheden çok uzak yerlerde bile, Anadolu Ermenilerinin çoğunu yurtlarından koparmak için kullanıldı."] }
          ]
        },
        {
          set: "road", mood: "dusk", cam: "panR",
          where: ["Anatolia · early summer 1915", "Anadolu · 1915 yazının başı"],
          o: { n: 22, rifles: false, hills: true },
          cast: [
            { id: "w1", k: "woman", x: 300, act: "walk", move: [240, 900, 0, 1] },
            { id: "c1", k: "child", x: 380, act: "walk", move: [320, 980, 0, 1] },
            { id: "e1", k: "civ", hat: "fez", x: 140, act: "limp", move: [80, 640, 0, 1] },
            { id: "g1", k: "soldier", side: "tr", yr: 1915, x: 1200, face: -1 }
          ],
          beats: [
            { who: "nar", say: ["Families were given days, sometimes hours, to leave. Homes, fields and shops were left behind, and convoys set out on foot towards the south.",
              "Ailelere ayrılmak için birkaç gün, bazen yalnızca birkaç saat verildi. Evler, tarlalar ve dükkânlar geride kaldı; kafileler yaya olarak güneye doğru yola çıktı."] }
          ]
        }
      ]
    }
  ]
});

/* ======================= JUNE 1915 ======================= */
GW.film("1915-06", {
  title: ["Summer of Attrition", "Yıpratma Yazı"],
  date: ["June 1915", "Haziran 1915"],
  mood: "day",
  poster: [0, 1, 0.5],
  topics: [
    {
      title: ["Gallipoli in Summer", "Gelibolu'da Yaz"],
      when: ["June to early July 1915", "Haziran – Temmuz başı 1915"],
      shots: [
        {
          set: "map", mood: "amber", cam: { m: "push", at: "krithia", k1: 1.14 },
          o: { view: [26.05, 26.45, 39.97, 40.2], title: ["Seddülbahir front", "Seddülbahir Cephesi"], sub: ["June–July 1915", "Haziran–Temmuz 1915"],
            places: ["helles", "krithia", "achibaba", "kumkale"], rank: 3,
            fronts: [{ key: "helles", side: "e", at: [0.02, 0.2], w: 5 }],
            arrows: [{ from: [40.068, 26.22], to: "krithia", side: "e", at: [0.4, 0.7], w: 20, bend: 0.1 }],
            notes: [{ at: [40.087, 26.205], t: 0.72, text: ["Gully Ravine · Zığındere", "Zığındere · Gully Ravine"], dx: -260, dy: -40 }] },
          beats: [
            { who: "nar", say: ["At the tip of the peninsula the British and French tried again and again to break through towards the village of Krithia and the hill of Achi Baba.",
              "Yarımadanın ucunda İngilizler ve Fransızlar, Kirte köyüne ve Alçıtepe'ye doğru yarma yapmayı tekrar tekrar denedi."] },
            { who: "nar", say: ["On 4 June came the Third Battle of Krithia. The attackers gained a few hundred metres in places, then lost most of them again to Ottoman counter-attacks.",
              "4 Haziran'da Üçüncü Kirte Muharebesi yapıldı. Saldıranlar yer yer birkaç yüz metre ilerledi; ama bunların çoğunu Osmanlı karşı taarruzlarıyla yeniden yitirdi."] }
          ]
        },
        {
          set: "nml", mood: "day", cam: { m: "panR", hand: 0.8 },
          where: ["Before Kirte (Krithia) · 4 June 1915", "Kirte önleri · 4 Haziran 1915"],
          o: { bursts: 3, every: 3800 },
          cast: [
            { id: "u1", k: "soldier", side: "uk", yr: 1915, x: 120, act: "charge", move: [120, 900, 0.08, 0.7] },
            { id: "u2", k: "soldier", side: "uk", yr: 1915, x: -60, act: "charge", move: [-60, 760, 0.1, 0.72] },
            { id: "u3", k: "soldier", side: "fr", yr: 1915, hat: "kepi", x: -220, act: "charge", move: [-220, 640, 0.12, 0.75] }
          ],
          beats: [
            { who: "nar", say: ["Thousands fell on both sides for a few fields of scrub and stone. Machine guns and barbed wire gave the defenders a terrible advantage.",
              "Birkaç tarla büyüklüğündeki çalılık ve taşlık için iki taraftan da binlerce asker düştü. Makineli tüfekler ve dikenli teller savunana korkunç bir üstünlük veriyordu."],
              cue: "+4 boom:700:740:1:0.95 u2:fall +7 boom:500:760:0.9:0.95" },
            { who: "nar", say: ["The French fought beside the British at Seddülbahir, with many soldiers from Senegal and North Africa in their ranks.",
              "Seddülbahir'de İngilizlerin yanında Fransızlar da savaşıyordu; saflarında Senegal'den ve Kuzey Afrika'dan pek çok asker vardı."] },
            { who: "nar", say: ["From 28 June the British attacked along Gully Ravine, which the Turks call Zığındere, on the Aegean side of the peninsula.",
              "28 Haziran'dan itibaren İngilizler, yarımadanın Ege kıyısındaki Zığındere boyunca taarruza geçti."] },
            { who: "nar", say: ["The Ottoman counter-attacks that followed, pressed for days across open ground, cost many thousands of lives. The line barely moved.",
              "Ardından günlerce açık arazide sürdürülen Osmanlı karşı taarruzları binlerce cana mal oldu. Hat ise neredeyse hiç kıpırdamadı."] }
          ]
        },
        {
          set: "trench", mood: "desert", cam: { m: "push", k1: 1.1 },
          where: ["An Ottoman trench · July 1915", "Bir Osmanlı siperi · Temmuz 1915"],
          o: { flares: 0 },
          cast: [
            { id: "t1", k: "soldier", side: "tr", yr: 1915, x: 440, face: 1, act: "sit" },
            { id: "t2", k: "soldier", side: "tr", yr: 1915, x: 700, face: -1, act: "crouch" },
            { id: "t3", k: "soldier", side: "tr", yr: 1915, x: 960, face: 1, act: "look", binoc: true }
          ],
          beats: [
            { who: "nar", say: ["Then came the summer heat. Unburied bodies lay between the trenches, and swarms of flies covered everything: food, water and the wounded.",
              "Sonra yaz sıcakları geldi. Siperlerin arasında gömülemeyen cesetler yatıyordu; sinek sürüleri yiyeceği, suyu ve yaralıları, her şeyi kaplıyordu."] },
            { who: "nar", say: ["Dysentery and typhoid spread on both sides. Water was scarce, and often had to be carried up steep slopes under fire.",
              "İki tarafta da dizanteri ve tifo yayıldı. Su kıttı; çoğu zaman ateş altında, sarp yamaçlardan yukarı taşınması gerekiyordu."] }
          ]
        },
        {
          set: "hall", mood: "amber", cam: "panR",
          where: ["A hospital behind the lines", "Cephe gerisinde bir hastane"],
          o: { kind: "hospital" },
          cast: [
            { id: "n1", k: "nurse", x: 520, face: 1 },
            { id: "n2", k: "nurse", x: 1100, face: -1 },
            { id: "w1", k: "soldier", side: "uk", yr: 1915, rifle: false, pack: false, x: 820, face: -1, act: "limp", move: [900, 760, 0.1, 0.7] }
          ],
          beats: [
            { who: "nar", say: ["On the Allied side, more men left the peninsula sick than wounded. Hospital ships carried them to Mudros, Malta and Egypt.",
              "İtilaf tarafında hastalık yüzünden cepheden ayrılanlar yaralananlardan fazlaydı. Hastane gemileri onları Mondros'a, Malta'ya ve Mısır'a taşıdı."] },
            { who: "nar", say: ["Ottoman sick and wounded went by boat and by road to hospitals in Çanakkale and Constantinople. Red Crescent doctors and nurses worked beside the army's medics.",
              "Osmanlı hasta ve yaralıları deniz ve kara yoluyla Çanakkale'deki ve İstanbul'daki hastanelere taşındı. Hilal-i Ahmer'in doktor ve hemşireleri ordunun sağlıkçılarıyla birlikte çalıştı."] },
            { who: "nar", say: ["By midsummer both armies were worn out. Each side was bringing in fresh divisions for a new trial of strength in August.",
              "Yaz ortasına gelindiğinde iki ordu da tükenmişti. Her iki taraf da Ağustos'taki yeni güç denemesi için taze tümenler getiriyordu."] }
          ]
        }
      ]
    },
    {
      title: ["The First Battle of the Isonzo", "Birinci Isonzo Muharebesi"],
      when: ["23 June to 7 July 1915", "23 Haziran – 7 Temmuz 1915"],
      shots: [
        {
          set: "map", mood: "amber", cam: { m: "push", at: "gorizia", k1: 1.16 },
          o: { view: "isonzo", title: ["The Isonzo", "Isonzo"], sub: ["The first battle, 23 June – 7 July 1915", "Birinci muharebe, 23 Haziran – 7 Temmuz 1915"],
            places: ["caporetto", "gorizia", "trieste", "udine"],
            fronts: [{ key: "it1915", side: "c", at: [0.02, 0.25], w: 5 }],
            arrows: [{ from: [45.98, 13.25], to: [45.93, 13.55], side: "e", at: [0.45, 0.75], w: 24, label: ["Italian attack", "İtalyan taarruzu"] }],
            notes: [{ at: [45.83, 13.6], t: 0.55, text: ["The Karst plateau", "Karst yaylası"], dx: 20, dy: 50 }] },
          beats: [
            { who: "nar", say: ["On the Isonzo, the Italian commander, General Luigi Cadorna, planned to break through towards Gorizia and on to Trieste.",
              "Isonzo'da İtalyan komutanı General Luigi Cadorna, Gorizia'ya ve oradan Trieste'ye doğru bir yarma planlıyordu."] },
            { who: "nar", say: ["The river ran between steep mountains in the north and, in the south, the Karst: a bare limestone plateau where shells shattered rock into deadly splinters.",
              "Nehir kuzeyde sarp dağların, güneyde ise Karst'ın arasından akıyordu: Karst, mermilerin kayaları ölümcül kıymıklara dönüştürdüğü çıplak bir kireçtaşı yaylasıydı."] },
            { who: "nar", say: ["Italy's army was large but poorly equipped. It had too few machine guns and heavy guns, and most of its generals had never fought a modern war.",
              "İtalyan ordusu kalabalıktı ama donanımı zayıftı. Makineli tüfeği ve ağır topu azdı; generallerinin çoğu modern bir savaş hiç görmemişti."] }
          ]
        },
        {
          set: "mountain", mood: "dusk", cam: { m: "panR", hand: 0.7 },
          where: ["The heights above the Isonzo · late June 1915", "Isonzo'ya bakan tepeler · Haziran 1915 sonu"],
          o: { snow: false },
          cast: [
            { id: "i1", k: "soldier", side: "it", yr: 1915, hat: "kepi", x: 160, act: "charge", move: [160, 820, 0.1, 0.7] },
            { id: "i2", k: "soldier", side: "it", yr: 1915, hat: "kepi", x: 0, act: "charge", move: [0, 700, 0.12, 0.72] },
            { id: "i3", k: "soldier", side: "it", yr: 1915, hat: "kepi", x: -160, act: "charge", move: [-160, 560, 0.14, 0.75] }
          ],
          beats: [
            { who: "nar", say: ["The first Battle of the Isonzo began on 23 June. Italian infantry attacked uphill, against Austro-Hungarian troops dug in on the heights.",
              "Birinci Isonzo Muharebesi 23 Haziran'da başladı. İtalyan piyadeleri, tepelere yerleşmiş Avusturya-Macaristan askerlerine karşı yokuş yukarı saldırdı."] },
            { who: "nar", say: ["The Italians were short of heavy guns and of wire-cutters. Attack after attack broke down in front of barbed wire and machine guns.",
              "İtalyanların ağır topu ve tel makası azdı. Dikenli tellerin ve makineli tüfeklerin önünde saldırılar birbiri ardına çöktü."],
              cue: "+2 boom:760:760:1:0.95 +4 i2:fall +6 boom:560:740:0.9:0.95 +7 i3:fall" },
            { who: "nar", say: ["When the battle ended on 7 July the gains were tiny, and the losses heavy on both sides.",
              "Muharebe 7 Temmuz'da sona erdiğinde kazanılan toprak çok azdı; iki tarafın kaybı ise ağırdı."] },
            { who: "nar", say: ["Further north, in the Alps and the Dolomites, small units fought at two and three thousand metres, where cold and avalanches killed as surely as bullets.",
              "Daha kuzeyde, Alpler'de ve Dolomitler'de küçük birlikler iki üç bin metre yükseklikte savaştı; orada soğuk ve çığlar da kurşunlar kadar öldürücüydü."] }
          ]
        },
        {
          set: "trench", mood: "day", cam: { m: "push", k1: 1.1 },
          where: ["An Austro-Hungarian trench on the Karst", "Karst'ta bir Avusturya-Macaristan siperi"],
          o: { dugout: false },
          cast: [
            { id: "mg", k: "mg", x: 640, s: 1.3, face: 1 },
            { id: "a1", k: "soldier", side: "at", yr: 1915, x: 470, face: 1, act: "crouch" },
            { id: "a2", k: "soldier", side: "at", yr: 1915, x: 900, face: 1, act: "aim" },
            { id: "a3", k: "officer", side: "at", hat: "kepi", x: 1180, face: -1 }
          ],
          cue: "mg:fire",
          beats: [
            { who: "nar", say: ["The Austro-Hungarian defenders came from every corner of the empire: Croats, Slovenes, Hungarians, Bosnians, Czechs and Austrian Germans.",
              "Avusturya-Macaristan'ın savunucuları imparatorluğun dört bir yanından gelmişti: Hırvatlar, Slovenler, Macarlar, Boşnaklar, Çekler ve Avusturyalı Almanlar."] },
            { who: "nar", say: ["They were led by General Svetozar Boroević, a Croatian-born officer who would hold the Isonzo line for more than two years.",
              "Onları Hırvatistan doğumlu General Svetozar Boroević yönetiyordu; Boroević, Isonzo hattını iki yılı aşkın bir süre elde tutacaktı."], cue: "+4 a3:point:1.4" }
          ]
        },
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [760, 560], k1: 1.12 },
          where: ["Udine · Italian supreme headquarters", "Udine · İtalyan başkomutanlık karargâhı"],
          o: { kind: "tent" },
          cast: [
            { id: "cadorna", k: "officer", side: "it", hat: "peak", mus: "walrus", x: 560, face: 1 },
            { id: "st", k: "officer", side: "it", hat: "peak", x: 1040, face: -1, act: "attention" }
          ],
          beats: [
            { who: "nar", say: ["Cadorna was a stern commander who believed in attack at any cost. He sacked officers by the hundred and punished retreats with great harshness.",
              "Cadorna, ne pahasına olursa olsun saldırıya inanan sert bir komutandı. Yüzlerce subayı görevden aldı, geri çekilmeleri büyük bir acımasızlıkla cezalandırdı."],
              cue: "+3 cadorna:point:1.5" },
            { who: "nar", say: ["There would be eleven more battles on the Isonzo. Most would look much like the first: frontal attacks, heavy losses, a few kilometres gained.",
              "Isonzo'da on bir muharebe daha yapılacaktı. Çoğu birincisine benzeyecekti: cepheden saldırılar, ağır kayıplar ve kazanılan birkaç kilometre."] }
          ]
        }
      ]
    },
    {
      title: ["Lemberg, and the Deportations", "Lemberg ve Sürgünler"],
      when: ["June and July 1915", "Haziran ve Temmuz 1915"],
      shots: [
        {
          set: "map", mood: "amber", cam: { m: "push", at: "lemberg", k1: 1.16 },
          o: { view: "galicia", title: ["Galicia", "Galiçya"], sub: ["The Russian retreat, June 1915", "Rus geri çekilmesi, Haziran 1915"],
            places: ["przemysl", "lemberg", "gorlice", "tarnopol"],
            fronts: [{ key: "ef1914", side: "e", at: [0.02, 0.15], w: 3 }],
            arrows: [{ from: [49.8, 21.5], to: [49.8, 22.7], side: "c", at: [0.15, 0.35], w: 22 }, { from: [49.8, 22.9], to: [49.85, 23.9], side: "c", at: [0.45, 0.7], w: 22 }],
            pins: [{ at: "przemysl", side: "c", t: 0.35, label: ["3 June", "3 Haziran"] }, { at: "lemberg", side: "c", t: 0.72, label: ["22 June", "22 Haziran"] }] },
          beats: [
            { who: "nar", say: ["In Galicia the Russians kept falling back. On 3 June the Central Powers retook Przemyśl, and on 22 June Austro-Hungarian troops marched back into Lemberg.",
              "Galiçya'da Ruslar gerilemeyi sürdürdü. 3 Haziran'da İttifak Devletleri Przemyśl'i geri aldı; 22 Haziran'da da Avusturya-Macaristan birlikleri yeniden Lemberg'e girdi."] },
            { who: "nar", say: ["Mackensen was made a field marshal. Russia's hold on the whole Polish salient was now in danger, and a far larger retreat was coming.",
              "Mackensen mareşalliğe yükseltildi. Rusya'nın bütün Polonya çıkıntısındaki konumu artık tehlikedeydi; çok daha büyük bir geri çekilme yaklaşıyordu."] }
          ]
        },
        {
          set: "street", mood: "day", cam: { m: "push", at: [800, 620], k1: 1.1 },
          where: ["Lemberg (Lviv) · 22 June 1915", "Lemberg (Lviv) · 22 Haziran 1915"],
          o: { vista: "spire", banners: true, lit: 0.1 },
          cast: [
            { id: "s1", k: "soldier", side: "at", yr: 1915, x: -100, act: "march", move: [-100, 700, 0.05, 0.8] },
            { id: "s2", k: "soldier", side: "at", yr: 1915, x: -280, act: "march", move: [-280, 520, 0.07, 0.82] },
            { id: "w1", k: "woman", x: 1100, face: -1 }, { id: "c1", k: "civ", hat: "bowler", x: 1260, face: -1 }
          ],
          beats: [
            { who: "nar", say: ["Lemberg, today's Lviv, was the capital of Galicia. Its Polish, Jewish and Ukrainian people had lived under Russian occupation since September 1914.",
              "Bugünkü Lviv olan Lemberg, Galiçya'nın başkentiydi. Leh, Yahudi ve Ukraynalı halkı Eylül 1914'ten beri Rus işgali altında yaşamıştı."] },
            { who: "nar", say: ["Each change of rulers brought arrests and reprisals against people accused of having sided with the enemy.",
              "Yönetimin her el değiştirmesi, düşmanla işbirliği yapmakla suçlananlara karşı tutuklamalar ve misillemeler getirdi."] }
          ]
        },
        {
          set: "map", mood: "amber", cam: { m: "push", at: "aleppo", k1: 1.1 },
          o: { view: "turkey", title: ["Anatolia, summer 1915", "Anadolu, 1915 yazı"], sub: ["The deportation routes", "Sürgün yolları"],
            places: ["erzurum", "trabzon", "aleppo", "adana", "van"], rank: 2,
            routes: [{ pts: ["trabzon", "erzurum", [38.9, 40.5], [38.35, 38.3], [37.1, 37.4], "aleppo"], side: "k", at: [0.12, 0.6], ship: false },
              { pts: [[39.75, 37.02], [38.35, 38.3], [37.1, 37.4], "aleppo", [35.33, 40.14]], side: "k", at: [0.3, 0.8], ship: false, label: ["Deir ez-Zor", "Deyrizor"] }] },
          beats: [
            { who: "nar", say: ["Across Anatolia the deportations of Armenians spread through the summer: from Erzurum, Trabzon, Sivas, Harput, Diyarbakır and many other provinces.",
              "Anadolu'da Ermenilerin sürgünü yaz boyunca yayıldı: Erzurum, Trabzon, Sivas, Harput, Diyarbakır ve daha pek çok vilayetten."] }
          ]
        },
        {
          set: "road", mood: "desert", cam: "panR",
          where: ["On the road to Aleppo · summer 1915", "Halep yolunda · 1915 yazı"],
          o: { n: 26, rifles: false, hills: true },
          cast: [
            { id: "w1", k: "woman", x: 300, act: "limp", move: [220, 760, 0, 1] },
            { id: "c1", k: "child", x: 400, act: "walk", move: [320, 860, 0, 1] },
            { id: "w2", k: "woman", hat: "bun", x: 160, act: "walk", move: [60, 620, 0, 1] },
            { id: "g1", k: "soldier", side: "tr", yr: 1915, x: 1250, face: -1, act: "march", move: [1300, 1100, 0.2, 0.8] }
          ],
          beats: [
            { who: "nar", say: ["Men were often separated from their families and killed. Women, children and the old were marched for weeks towards Aleppo and the Syrian desert.",
              "Erkekler çoğu zaman ailelerinden ayrılıp öldürüldü. Kadınlar, çocuklar ve yaşlılar haftalarca Halep'e ve Suriye çölüne doğru yürütüldü."] },
            { who: "nar", say: ["Hunger, thirst, disease and attacks on the road killed great numbers of them. Many who reached the camps at Deir ez-Zor died there.",
              "Açlık, susuzluk, salgınlar ve yolda uğranan saldırılar onların çok büyük bir kısmını öldürdü. Deyrizor'daki kamplara varanların pek çoğu da orada can verdi."] },
            { who: "nar", say: ["Some Ottoman officials refused to carry out the orders and were removed. Some Muslim neighbours hid Armenians. Others joined in the killing and plunder.",
              "Bazı Osmanlı yöneticileri emirleri uygulamayı reddetti ve görevden alındı. Bazı Müslüman komşular Ermenileri sakladı. Başkaları ise öldürme ve yağmaya katıldı."] }
          ]
        },
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [700, 560], k1: 1.12 },
          where: ["Constantinople · the American Embassy · July 1915", "İstanbul · Amerikan Büyükelçiliği · Temmuz 1915"],
          o: { kind: "office", mapView: "turkey", outside: "city", city: "istanbul", hour: 22 },
          cast: [
            { id: "morgenthau", k: "civ", hat: "bare", glasses: true, x: 580, face: 1, act: "read", paper: true },
            { id: "sec", k: "clerk", x: 1040, face: -1 }
          ],
          beats: [
            { who: "morgenthau", q: "para", src: "Ambassador Henry Morgenthau, telegram to the Secretary of State, 16 July 1915 (FRUS 1915, Supplement)",
              say: ["Harrowing reports of eyewitnesses show that a campaign of race extermination is in progress, under a pretext of reprisal against rebellion.",
                "Görgü tanıklarının yürek parçalayan raporları, isyana karşı misilleme bahanesiyle bir ırkı yok etme kampanyasının sürdüğünü gösteriyor."] },
            { who: "nar", say: ["Estimates of the Armenian dead vary widely, from several hundred thousand to more than a million. Assyrian Christians in the south-east were massacred too.",
              "Ermeni ölülerine ilişkin tahminler, birkaç yüz binden bir milyonun üzerine kadar büyük farklılık gösterir. Güneydoğudaki Süryani Hristiyanlar da katliamlara uğradı."] },
            { who: "nar", say: ["After the war, in 1919–20, Ottoman courts-martial tried leaders of the ruling party for the deportations and massacres, and sentenced Talat to death in absentia.",
              "Savaştan sonra, 1919–20'de, Osmanlı divan-ı harpleri iktidar partisinin önde gelenlerini sürgün ve katliamlar nedeniyle yargıladı ve Talat'ı gıyabında ölüme mahkûm etti."] },
            { who: "nar", say: ["Many Turkish historians see those trials as shaped by the Allied occupation of the capital. The meaning of 1915 remains one of the most painful debates of the war.",
              "Pek çok Türk tarihçi bu davaları başkentin işgal koşullarının gölgesinde görür. 1915'in anlamı, savaşın en acı tartışmalarından biri olmayı sürdürüyor."] }
          ]
        }
      ]
    }
  ]
});

/* ======================= JULY 1915 ======================= */
GW.film("1915-07", {
  title: ["The Great Retreat", "Büyük Geri Çekilme"],
  date: ["July 1915", "Temmuz 1915"],
  mood: "dusk",
  poster: [0, 1, 0.5],
  topics: [
    {
      title: ["Russia Falls Back", "Rusya Geri Çekiliyor"],
      when: ["July to September 1915", "Temmuz – Eylül 1915"],
      shots: [
        {
          set: "map", mood: "amber", cam: { m: "push", at: "warsaw", k1: 1.14 },
          o: { view: "east", title: ["The Eastern Front", "Doğu Cephesi"], sub: ["The Great Retreat, summer 1915", "Büyük Geri Çekilme, 1915 yazı"],
            places: ["warsaw", "brest", "vilna", "lemberg", "riga", "kovel"],
            fronts: [{ key: "ef1914", to: "ef1915", side: "e", at: [0.35, 0.9], w: 5 }],
            arrows: [{ from: [53.4, 20.7], to: [52.7, 22.6], side: "c", at: [0.12, 0.35], w: 26, bend: 0.1 }, { from: [50.7, 22.4], to: [51.8, 23.3], side: "c", at: [0.16, 0.4], w: 26, bend: -0.1 }] },
          beats: [
            { who: "nar", say: ["In July the Germans and Austro-Hungarians struck again, from the north and the south, at the great Russian salient around Warsaw.",
              "Temmuz'da Almanlar ve Avusturya-Macaristanlılar, Varşova çevresindeki büyük Rus çıkıntısına kuzeyden ve güneyden yeniden yüklendi."] },
            { who: "nar", say: ["The Russian high command decided not to be trapped. It ordered a general withdrawal from Poland, which became known as the Great Retreat.",
              "Rus başkomutanlığı kuşatmaya düşmemek için Polonya'dan genel bir geri çekilme emri verdi. Bu, Büyük Geri Çekilme olarak anılacaktı."] },
            { who: "nar", say: ["The commander-in-chief, Grand Duke Nicholas, a member of the imperial family, chose to give up ground in order to save the army from encirclement.",
              "İmparatorluk ailesinden olan Başkomutan Grandük Nikolay, orduyu kuşatılmaktan kurtarmak için toprak feda etmeyi seçti."] },
            { who: "nar", say: ["By the autumn the front had moved back hundreds of kilometres in places. Poland, Lithuania and much of Courland were lost.",
              "Sonbahara gelindiğinde cephe yer yer yüzlerce kilometre gerilemişti. Polonya, Litvanya ve Kurland'ın büyük kısmı elden çıkmıştı."] }
          ]
        },
        {
          set: "road", mood: "dusk", cam: "panR",
          where: ["A road east of the Vistula · August 1915", "Vistül'ün doğusunda bir yol · Ağustos 1915"],
          o: { n: 24, rifles: false },
          cast: [
            { id: "cart1", k: "cart", x: 100, y: 800, s: 1.1, depth: 0.95, move: [60, 700, 0, 1] },
            { id: "w1", k: "woman", x: 420, act: "walk", move: [380, 980, 0, 1] },
            { id: "c1", k: "child", x: 500, act: "walk", move: [460, 1060, 0, 1] },
            { id: "r1", k: "soldier", side: "ru", yr: 1915, x: 760, act: "limp", move: [700, 1250, 0, 1] }
          ],
          beats: [
            { who: "nar", say: ["The retreating army tried to leave nothing behind. Crops were burned, bridges blown and villages emptied, and millions of civilians fled or were driven east.",
              "Geri çekilen ordu arkasında hiçbir şey bırakmamaya çalıştı. Ekinler yakıldı, köprüler havaya uçuruldu, köyler boşaltıldı; milyonlarca sivil doğuya kaçtı ya da sürüldü."] },
            { who: "nar", say: ["Refugees clogged the roads into Russia. Hunger and epidemics followed them, and many thousands died on the way.",
              "Rusya'ya giden yollar mültecilerle tıkandı. Açlık ve salgınlar peşlerini bırakmadı; binlercesi yolda öldü."] },
            { who: "nar", say: ["Suspecting them of disloyalty, the Russian command expelled hundreds of thousands of Jews and ethnic Germans from the front zone.",
              "Onları sadakatsizlikle suçlayan Rus komutanlığı, yüz binlerce Yahudiyi ve Alman asıllı halkı cephe bölgesinden sürdü."] }
          ]
        },
        {
          set: "station", mood: "night", cam: "panL",
          where: ["Warsaw · a railway station · July 1915", "Varşova · bir tren istasyonu · Temmuz 1915"],
          o: { props: [{ k: "crate", x: 420 }, { k: "crate", x: 470, s: 0.8 }, { k: "crate", x: 1180 }] },
          cast: [
            { id: "tr1", k: "train", x: 1550, y: 812, s: 1.0, cars: 4 },
            { id: "s1", k: "soldier", side: "ru", yr: 1915, rifle: false, x: 560, act: "carry", move: [520, 780, 0.1, 0.6] },
            { id: "s2", k: "worker", x: 900, face: -1 },
            { id: "o1", k: "officer", side: "ru", x: 1300, face: -1, act: "point", arg: 1.4 }
          ],
          beats: [
            { who: "nar", say: ["Factories, machinery and even church bells were loaded onto trains and carried east. Much of Warsaw's industry was stripped before the Germans arrived.",
              "Fabrikalar, makineler, hatta kilise çanları bile trenlere yüklenip doğuya taşındı. Varşova sanayisinin büyük kısmı, Almanlar gelmeden boşaltıldı."] },
            { who: "nar", say: ["The shortage of shells and rifles turned into a scandal. In June the War Minister, Vladimir Sukhomlinov, had been dismissed; he would later be arrested.",
              "Top mermisi ve tüfek kıtlığı büyük bir skandala dönüştü. Harbiye Nazırı Vladimir Suhomlinov Haziran'da görevden alınmıştı; daha sonra tutuklanacaktı."] }
          ]
        },
        {
          set: "ruins", mood: "dusk", cam: "pull",
          where: ["A burning village in Poland", "Polonya'da yanan bir köy"],
          o: { town: "village", fires: [[380, 790], [900, 800], [1300, 790]] },
          cast: [{ id: "r1", k: "soldier", side: "ru", yr: 1915, x: 600, act: "march", move: [500, 1300, 0.05, 0.95] }],
          beats: [
            { who: "nar", say: ["Russia lost enormous numbers of men that summer, many of them as prisoners. Yet its armies were not destroyed, and the front would steady again in the autumn.",
              "Rusya o yaz çok büyük sayıda asker kaybetti; bunların pek çoğu esir düştü. Yine de orduları yok olmadı; cephe sonbaharda yeniden tutunacaktı."] },
            { who: "nar", say: ["The retreat also cost the Tsar's government much of its authority. More and more Russians began to ask who was to blame.",
              "Geri çekilme, Çar hükûmetinin otoritesini de derinden sarstı. Giderek daha fazla Rus, suçun kimde olduğunu sormaya başladı."] },
            { who: "nar", say: ["Warsaw, the great city of Russian Poland, now lay within the Germans' reach. It would fall in the first days of August.",
              "Rus Polonyası'nın büyük şehri Varşova artık Almanların erişebileceği yerdeydi. Ağustos'un ilk günlerinde düşecekti."] }
          ]
        }
      ]
    },
    {
      title: ["The Road to Kut", "Kût Yolu"],
      when: ["April to July 1915", "Nisan – Temmuz 1915"],
      shots: [
        {
          set: "map", mood: "amber", cam: { m: "push", at: "qurna", k1: 1.16 },
          o: { view: "mesopotamia", title: ["Mesopotamia", "Irak Cephesi"], sub: ["The British advance, 1915", "İngiliz ilerleyişi, 1915"],
            places: ["basra", "qurna", "kut", "baghdad"],
            routes: [{ pts: ["qurna", [31.5, 47.3], [31.84, 47.14]], side: "e", at: [0.35, 0.55], label: ["Amara, 3 June", "Amara, 3 Haziran"] },
              { pts: ["qurna", [31.03, 46.9], [31.05, 46.26]], side: "e", at: [0.55, 0.75], ship: false, label: ["Nasiriyah, 24 July", "Nasıriye, 24 Temmuz"] }],
            pins: [{ at: [30.38, 47.7], side: "c", t: 0.12, label: ["Shaiba", "Şuaybe"] }] },
          beats: [
            { who: "nar", say: ["In Mesopotamia, British and Indian troops had held Basra since November 1914. In April 1915 an Ottoman attack at Shaiba, near Basra, was beaten off.",
              "Irak'ta İngiliz ve Hint birlikleri Kasım 1914'ten beri Basra'yı elinde tutuyordu. Nisan 1915'te Basra yakınlarındaki Şuaybe'de bir Osmanlı taarruzu püskürtüldü."] },
            { who: "nar", say: ["The Ottoman commander, Süleyman Askerî Bey, wounded and in despair after the defeat, took his own life.",
              "Osmanlı komutanı Süleyman Askerî Bey, yaralı ve yenilginin getirdiği umutsuzluk içinde canına kıydı."] }
          ]
        },
        {
          set: "river", mood: "desert", cam: { m: "track", id: "st1" },
          where: ["The Tigris · June 1915", "Dicle · Haziran 1915"],
          o: { trees: "palm" },
          cast: [
            { id: "st1", k: "ship", ship: "steamer", x: 200, y: 706, s: 0.62, face: 1, move: [150, 1250, 0, 1] },
            { id: "b1", k: "boat", x: 20, y: 744, s: 0.8, men: 6, move: [-60, 1000, 0.05, 1] },
            { id: "b2", k: "boat", x: -200, y: 752, s: 0.85, men: 6, move: [-260, 820, 0.08, 1] }
          ],
          beats: [
            { who: "nar", say: ["The new British commander, General Sir John Nixon, wanted to push up the rivers. In June Major-General Charles Townshend advanced up the Tigris with a flotilla of boats.",
              "Yeni İngiliz komutanı General Sir John Nixon nehirler boyunca kuzeye ilerlemek istiyordu. Haziran'da Tümgeneral Charles Townshend, bir tekne filosuyla Dicle'den yukarı çıktı."] },
            { who: "nar", say: ["His men called it 'Townshend's Regatta'. On 3 June the town of Amara surrendered to a handful of his men who arrived by steamer.",
              "Askerleri buna 'Townshend'in Regatası' dedi. 3 Haziran'da Amara kasabası, vapurla gelen bir avuç askerine teslim oldu."] },
            { who: "nar", say: ["The Arab tribes of the region watched warily. Some fought for the Ottomans, some helped the British, and many waited to see who would win.",
              "Bölgedeki Arap aşiretleri temkinle izliyordu. Kimi Osmanlılar için savaştı, kimi İngilizlere yardım etti; pek çoğu da kimin kazanacağını bekledi."] }
          ]
        },
        {
          set: "desert", mood: "desert", cam: { m: "panR", hand: 0.7 },
          where: ["Nasiriyah, on the Euphrates · 24 July 1915", "Fırat kıyısında Nasıriye · 24 Temmuz 1915"],
          o: { palms: true, river: true },
          cast: [
            { id: "i1", k: "soldier", side: "in", yr: 1915, x: 100, act: "charge", move: [100, 860, 0.15, 0.7] },
            { id: "i2", k: "soldier", side: "in", yr: 1915, x: -80, act: "charge", move: [-80, 700, 0.18, 0.72] },
            { id: "u1", k: "soldier", side: "uk", yr: 1915, hat: "slouch", x: -240, act: "charge", move: [-240, 560, 0.2, 0.75] }
          ],
          beats: [
            { who: "nar", say: ["On the Euphrates, General George Gorringe's column fought its way through marshes and blistering heat towards Nasiriyah.",
              "Fırat üzerinde General George Gorringe'in kolu, bataklıklar ve kavurucu sıcak içinde Nasıriye'ye doğru savaşarak ilerledi."] },
            { who: "nar", say: ["After a hard fight, Nasiriyah fell on 24 July. The Ottoman defenders lost heavily, and many were taken prisoner.",
              "Çetin bir muharebeden sonra Nasıriye 24 Temmuz'da düştü. Osmanlı savunucuları ağır kayıp verdi; pek çoğu esir alındı."],
              cue: "+2 boom:900:720:1:0.8 +4 boom:1200:700:0.8:0.7 +6 muzzle:1350:680:0.7" },
            { who: "nar", say: ["The British force came from many lands: Punjabis, Gurkhas, Pathans and Sikhs served beside British regiments, in a war far from their homes.",
              "İngiliz kuvvetleri pek çok farklı yerden gelmişti: Pencaplılar, Gurkalar, Peştunlar ve Sihler, yurtlarından çok uzakta İngiliz alaylarıyla yan yana savaşıyordu."] },
            { who: "nar", say: ["The heat was the other enemy. The temperature passed 45 degrees in the shade, and sickness spread through both armies.",
              "Öteki düşman sıcaktı. Gölgede sıcaklık 45 dereceyi aşıyor, iki orduda da hastalık yayılıyordu."] }
          ]
        },
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [800, 560], k1: 1.12 },
          where: ["Basra · British headquarters · summer 1915", "Basra · İngiliz karargâhı · 1915 yazı"],
          o: { kind: "tent" },
          cast: [
            { id: "nixon", k: "officer", side: "uk", hat: "peak", mus: "walrus", x: 560, face: 1 },
            { id: "townshend", k: "officer", side: "uk", hat: "peak", mus: "brush", x: 1040, face: -1 }
          ],
          beats: [
            { who: "nar", say: ["Success bred ambition. Nixon now looked further up the Tigris, to Kut al-Amara, and beyond it to Baghdad itself.",
              "Başarı iştahı kabarttı. Nixon artık Dicle'nin daha yukarısına, Kût'ül-Amâre'ye, onun ötesinde de Bağdat'ın kendisine bakıyordu."],
              cue: "+3 nixon:point:1.5" },
            { who: "nar", say: ["Officers worried about the long, thin supply line along the river. There were far too few boats, and too few doctors and medicines.",
              "Subaylar nehir boyunca uzanan uzun ve ince ikmal hattından kaygılıydı. Tekneler çok azdı; doktor ve ilaç da yetersizdi."] },
            { who: "nar", say: ["On the Ottoman side, Iraq was far from the capital. Reinforcements took weeks to arrive, by rail, on foot and on rafts floating down the rivers.",
              "Osmanlı tarafında Irak başkente çok uzaktı. Takviyeler trenle, yaya ve nehirlerde keleklerle ancak haftalar içinde ulaşabiliyordu."] }
          ]
        }
      ]
    },
    {
      title: ["Gallipoli Waits for August", "Gelibolu Ağustos'u Bekliyor"],
      when: ["July 1915", "Temmuz 1915"],
      shots: [
        {
          set: "trench", mood: "day", cam: { m: "push", k1: 1.1 },
          where: ["Quinn's Post, Arıburnu · July 1915", "Bomba Sırtı, Arıburnu · Temmuz 1915"],
          o: { flares: 0 },
          cast: [
            { id: "a1", k: "soldier", side: "au", yr: 1915, hat: "slouch", x: 420, face: 1, act: "look", binoc: true },
            { id: "a2", k: "soldier", side: "au", yr: 1915, x: 640, face: 1, act: "crouch" },
            { id: "a3", k: "soldier", side: "au", yr: 1915, hat: "slouch", x: 900, face: -1, act: "sit" }
          ],
          beats: [
            { who: "nar", say: ["At Arıburnu the trenches were in places only a few metres apart. Men threw home-made bombs across the gap, some made from old jam tins.",
              "Arıburnu'nda siperler yer yer yalnızca birkaç metre arayla uzanıyordu. Askerler aradaki boşluğa, bazısı eski reçel tenekelerinden yapılmış el yapımı bombalar atıyordu."],
              cue: "+4 boom:700:280:0.9:0.3 shake:5 +8 boom:980:300:0.7:0.3" },
            { who: "nar", say: ["Snipers watched every gap in the parapets. Soldiers looked over the top with periscopes, and tunnellers dug towards the enemy's lines below ground.",
              "Keskin nişancılar siper duvarlarındaki her aralığı gözlüyordu. Askerler dışarıya periskoplarla bakıyor, lağımcılar yerin altından düşman hatlarına doğru tüneller kazıyordu."] }
          ]
        },
        {
          set: "trench", mood: "night", cam: { m: "push", k1: 1.12 },
          where: ["An Ottoman trench at Bomba Sırtı · July 1915", "Bomba Sırtı'nda bir Osmanlı siperi · Temmuz 1915"],
          o: { flares: 2 },
          cast: [
            { id: "t1", k: "soldier", side: "tr", yr: 1915, x: 440, face: 1, act: "read", paper: true },
            { id: "t2", k: "soldier", side: "tr", yr: 1915, x: 700, face: -1, act: "sit" },
            { id: "t3", k: "soldier", side: "tr", yr: 1915, x: 940, face: 1, act: "aim" }
          ],
          beats: [
            { who: "nar", say: ["The Turks called one of these places Bomba Sırtı, 'Bomb Ridge'. The Anzacs knew it as Quinn's Post. Neither side could push the other back.",
              "Türkler bu yerlerden birine Bomba Sırtı diyordu; Anzaklar orayı Quinn Karakolu olarak biliyordu. İki taraf da ötekini geri itemiyordu."] },
            { who: "nar", say: ["In quieter moments, some letters tell, tins of food and packets of cigarettes were thrown from one line to the other.",
              "Daha sakin anlarda, bazı mektupların anlattığına göre, bir hattan ötekine konserve kutuları ve sigara paketleri atılıyordu."] },
            { who: "nar", say: ["On both sides soldiers wrote home about the heat and the flies, about the food, and about the friends they had lost.",
              "İki taraftaki askerler de evlerine sıcağı ve sinekleri, yiyecekleri ve kaybettikleri arkadaşlarını anlatan mektuplar yazdı."] }
          ]
        },
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [800, 560], k1: 1.12 },
          where: ["Imbros · Hamilton's headquarters · July 1915", "İmroz · Hamilton'ın karargâhı · Temmuz 1915"],
          o: { kind: "tent" },
          cast: [
            { id: "hamilton", k: "officer", side: "uk", hat: "peak", x: 560, face: 1 },
            { id: "birdwood", k: "officer", side: "uk", hat: "slouch", x: 1040, face: -1 }
          ],
          beats: [
            { who: "nar", say: ["On the island of Imbros, General Sir Ian Hamilton planned a new offensive. Kitchener had sent him five fresh divisions from Britain.",
              "İmroz Adası'nda General Sir Ian Hamilton yeni bir taarruz planlıyordu. Kitchener ona Britanya'dan beş yeni tümen göndermişti."] },
            { who: "nar", say: ["The plan was to break out of the Anzac beachhead by night and seize the heights of Sari Bair: Chunuk Bair and Hill 971, which the Turks call Conkbayırı and Kocaçimen.",
              "Plana göre Anzak çıkarma bölgesinden gece yarma yapılacak ve Sarı Bayır sırtındaki Conkbayırı ile Kocaçimen tepeleri ele geçirilecekti."],
              cue: "+3 hamilton:point:1.6" },
            { who: "nar", say: ["At the same time a new corps would land further north, at Suvla Bay, while diversionary attacks pinned the defenders at Helles and at Lone Pine.",
              "Aynı anda yeni bir kolordu daha kuzeyde Suvla Koyu'na çıkacak; Seddülbahir'de ve Kanlısırt'ta yapılacak şaşırtma saldırıları da savunucuları yerinde tutacaktı."] }
          ]
        },
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [700, 560], k1: 1.1 },
          where: ["Fifth Army headquarters · July 1915", "5. Ordu karargâhı · Temmuz 1915"],
          o: { kind: "office", mapView: "dardanelles", outside: "trees", hour: 17 },
          cast: [
            { id: "liman", k: "officer", side: "de", hat: "kalpak", x: 580, face: 1 },
            { id: "esat", k: "pasha", x: 1040, face: -1 }
          ],
          beats: [
            { who: "nar", say: ["Liman von Sanders expected a new landing, but not where it would come. He kept reserves back, watching the coast from Saros Bay to the Asian shore.",
              "Liman von Sanders yeni bir çıkarma bekliyordu; ama nereye yapılacağını bilmiyordu. Saros Körfezi'nden Anadolu yakasına kadar kıyıyı gözleyerek yedeklerini geride tuttu."] },
            { who: "nar", say: ["At Arıburnu the Northern Group was commanded by Esat Pasha. Mustafa Kemal, now a colonel, led the 19th Division facing the Anzacs.",
              "Arıburnu'nda Kuzey Grubu'na Esat Paşa komuta ediyordu. Artık albay olan Mustafa Kemal, Anzakların karşısındaki 19. Tümen'in başındaydı."] }
          ]
        },
        {
          set: "map", mood: "amber", cam: { m: "push", at: "chunuk", k1: 1.16 },
          o: { view: "dardanelles", title: ["The August plan", "Ağustos planı"], sub: ["Sari Bair and Suvla", "Sarı Bayır ve Suvla"],
            places: ["anzac", "suvla", "chunuk", "anafarta", "lonepine", "helles"], stamp: ["Secret", "Gizli"],
            arrows: [{ from: [40.25, 26.27], to: "chunuk", side: "e", at: [0.25, 0.6], w: 16, bend: -0.3 }, { from: [40.33, 26.1], to: "suvla", side: "e", at: [0.35, 0.7], w: 16 }] },
          beats: [
            { who: "nar", say: ["Hamilton's troops would move on the night of 6 August. Both armies, sick and exhausted after three months of fighting, prepared for the decisive round.",
              "Hamilton'ın birlikleri 6 Ağustos gecesi harekete geçecekti. Üç aylık çarpışmalardan sonra hasta ve bitkin düşen iki ordu da belirleyici hesaplaşmaya hazırlanıyordu."] }
          ]
        }
      ]
    }
  ]
});

/* ======================= AUGUST 1915 ======================= */
GW.film("1915-08", {
  title: ["Anafartalar", "Anafartalar"],
  date: ["August 1915", "Ağustos 1915"],
  mood: "dawn",
  poster: [0, 4, 0.55],
  topics: [
    {
      title: ["Sarı Bayır and Suvla", "Sarı Bayır ve Suvla"],
      when: ["6 to 10 August 1915", "6–10 Ağustos 1915"],
      shots: [
        {
          set: "map", mood: "amber", cam: { m: "push", at: "chunuk", k1: 1.12 },
          o: { view: [26.08, 26.5, 40.16, 40.38], title: ["The August offensive", "Ağustos taarruzu"], sub: ["6–10 August 1915", "6–10 Ağustos 1915"],
            places: ["anzac", "suvla", "chunuk", "anafarta", "lonepine"], rank: 3,
            arrows: [{ from: [40.252, 26.268], to: "chunuk", side: "e", at: [0.12, 0.4], w: 16, bend: -0.35 },
              { from: [40.315, 26.16], to: [40.3, 26.235], side: "e", at: [0.3, 0.55], w: 18 },
              { from: "anafarta", to: [40.3, 26.27], side: "c", at: [0.72, 0.9], w: 16 },
              { from: [40.235, 26.36], to: [40.222, 26.325], side: "c", at: [0.78, 0.95], w: 16 }] },
          beats: [
            { who: "nar", say: ["On the night of 6 August columns of New Zealanders, Australians, British and Indian troops, Gurkhas among them, climbed out of the Anzac lines towards the heights.",
              "6 Ağustos gecesi Yeni Zelandalı, Avustralyalı, İngiliz ve aralarında Gurkaların da bulunduğu Hint askerlerinden oluşan kollar, Anzak hatlarından tepelere doğru tırmanmaya başladı."] },
            { who: "nar", say: ["The same night British troops of the IX Corps landed at Suvla Bay, to the north. Only a few Ottoman battalions, under the German Major Wilhelm Willmer, stood in their way.",
              "Aynı gece İngiliz IX. Kolordusu daha kuzeyde Suvla Koyu'na çıktı. Önlerinde yalnızca Alman Binbaşı Wilhelm Willmer komutasındaki birkaç Osmanlı taburu vardı."] }
          ]
        },
        {
          set: "mountain", mood: "night", cam: "panR",
          where: ["The ravines below Sarı Bayır · night of 6 to 7 August", "Sarı Bayır'ın altındaki dereler · 6'yı 7 Ağustos'a bağlayan gece"],
          o: { snow: false, column: [[-100, 780], [400, 752], [800, 716], [1200, 680], [1700, 650]], n: 18, period: 150000 },
          cast: [
            { id: "n1", k: "soldier", side: "au", yr: 1915, hat: "campaign", x: 300, act: "walk", move: [260, 760, 0, 1] },
            { id: "g1", k: "soldier", side: "in", yr: 1915, x: 120, act: "walk", move: [80, 560, 0.05, 1] }
          ],
          beats: [
            { who: "nar", say: ["The night climb went badly. In a maze of ravines and scrub, columns lost their way, and by dawn most were still far from their objectives.",
              "Gece tırmanışı kötü gitti. Dere ve fundalıktan oluşan bir labirentte kollar yolunu şaşırdı; şafak söktüğünde çoğu hâlâ hedeflerinden çok uzaktaydı."] },
            { who: "nar", say: ["At Suvla the landing succeeded, but its commander, General Sir Frederick Stopford, did not push inland quickly. Precious hours, then a whole day, were lost.",
              "Suvla'da çıkarma başarılı oldu; ama komutanı General Sir Frederick Stopford karanın içlerine hızla ilerlemedi. Değerli saatler, ardından koca bir gün kaybedildi."] }
          ]
        },
        {
          set: "mountain", mood: "dawn", cam: { m: "push", at: [760, 620], k1: 1.12, hand: 0.6 },
          where: ["The summit of Conkbayırı (Chunuk Bair) · 8 August 1915", "Conkbayırı'nın tepesi · 8 Ağustos 1915"],
          o: { snow: false },
          cast: [
            { id: "malone", k: "officer", side: "au", hat: "campaign", x: 620, face: 1 },
            { id: "w1", k: "soldier", side: "au", yr: 1915, hat: "campaign", x: 860, face: 1, act: "aim" },
            { id: "w2", k: "soldier", side: "au", yr: 1915, hat: "campaign", x: 1080, face: 1, act: "aim" },
            { id: "w3", k: "soldier", side: "au", yr: 1915, hat: "campaign", x: 400, face: 1, act: "kneel" }
          ],
          beats: [
            { who: "nar", say: ["At dawn on 8 August the Wellington Battalion from New Zealand, under Lieutenant-Colonel William Malone, reached the summit of Chunuk Bair, Conkbayırı.",
              "8 Ağustos şafağında Yarbay William Malone komutasındaki Yeni Zelanda'nın Wellington Taburu, Conkbayırı'nın tepesine ulaştı."],
              cue: "+4 malone:point:1.7" },
            { who: "nar", say: ["From the top they could see the Narrows, the goal of the whole campaign. All day they held on, under fire from three sides.",
              "Tepeden bütün harekâtın hedefi olan Boğaz'ın dar yerini görebiliyorlardı. Bütün gün üç yandan gelen ateş altında dayandılar."],
              cue: "+2 boom:1000:740:1:0.95 +5 boom:700:760:0.9:0.95 w2:fall +8 boom:1250:730:0.8:0.9" },
            { who: "nar", say: ["By nightfall Malone was dead, and most of his battalion had been killed or wounded. Fresh British battalions took over the summit.",
              "Akşam olduğunda Malone ölmüştü; taburunun büyük kısmı da ölmüş ya da yaralanmıştı. Tepeyi taze İngiliz taburları devraldı."],
              cue: "+2 boom:640:750:1.1:0.95 flash:0.3 malone:fall" }
          ]
        },
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [800, 560], k1: 1.12 },
          where: ["Fifth Army headquarters · evening of 8 August", "5. Ordu karargâhı · 8 Ağustos akşamı"],
          o: { kind: "tent" },
          cast: [
            { id: "liman", k: "officer", side: "de", hat: "kalpak", x: 560, face: 1 },
            { id: "kemal", k: "officer", side: "tr", hat: "kalpak", x: 1040, face: -1, act: "attention" }
          ],
          beats: [
            { who: "nar", say: ["That evening Liman von Sanders gave Colonel Mustafa Kemal command of all the Ottoman troops on the Anafartalar front.",
              "O akşam Liman von Sanders, Anafartalar cephesindeki bütün Osmanlı birliklerinin komutasını Albay Mustafa Kemal'e verdi."],
              cue: "+4 kemal:salute" },
            { who: "nar", say: ["On 9 August Kemal's troops stopped the British advance from Suvla on the ridges of Anafartalar. Then he turned to Conkbayırı.",
              "9 Ağustos'ta Mustafa Kemal'in birlikleri Suvla'dan gelen İngiliz ilerleyişini Anafartalar sırtlarında durdurdu. Ardından Conkbayırı'na yöneldi."] }
          ]
        },
        {
          set: "mountain", mood: "dawn", cam: { m: "push", at: [640, 600], k1: 1.16, hand: 0.5 },
          where: ["Conkbayırı · about 04:30, 10 August 1915", "Conkbayırı · 10 Ağustos 1915, saat 04.30 sularında"],
          o: { snow: false },
          cast: [
            { id: "kemal", k: "officer", side: "tr", hat: "kalpak", x: 640, face: 1 },
            { id: "t1", k: "soldier", side: "tr", yr: 1915, x: 400, face: 1, act: "kneel" },
            { id: "t2", k: "soldier", side: "tr", yr: 1915, x: 240, face: 1, act: "kneel" },
            { id: "t3", k: "soldier", side: "tr", yr: 1915, x: 860, face: 1, act: "crouch" },
            { id: "t4", k: "soldier", side: "tr", yr: 1915, x: 1040, face: 1, act: "kneel" }
          ],
          beats: [
            { who: "kemal", q: "att", src: "Mustafa Kemal's own account of the morning of 10 August 1915, in his memoirs of the Anafartalar battles; wording varies between editions",
              say: ["Soldiers, we will certainly defeat the enemy in front of us. Don't rush. Let me go first. When you see me raise my whip, all of you charge together.",
                "Askerler! Karşımızdaki düşmanı mutlaka mağlup edeceğiz. Siz acele etmeyin; önce ben önden gideyim. Kamçımı kaldırdığımı görünce hep birlikte atılın."],
              cue: "+8 kemal:raise" },
            { who: "nar", say: ["At first light the Ottoman counter-attack swept over Conkbayırı and drove the British off the summit. The Allies never took it again.",
              "Gün ağarırken Osmanlı karşı taarruzu Conkbayırı'nı süpürdü ve İngilizleri tepeden attı. İtilaf kuvvetleri tepeyi bir daha hiç alamadı."],
              cue: "t1:charge:1500 t2:charge:1450 t3:charge:1600 t4:charge:1650 +0.6 kemal:walk:900 +4 boom:1250:740:1:0.95 +6 boom:1450:720:0.9:0.9" },
            { who: "nar", say: ["A shrapnel fragment struck Kemal in the chest, but it was stopped by the watch in his breast pocket. The story rests mainly on his own account; the watch is lost.",
              "Bir şarapnel parçası Mustafa Kemal'in göğsüne çarptı; ama göğüs cebindeki saate takılıp kaldı. Hikâye esas olarak onun kendi anlatımına dayanır; saat bugün kayıptır."],
              cue: "+2 boom:980:700:0.6:0.9 flash:0.3 kemal:crouch +4.5 kemal:stand" }
          ]
        }
      ]
    },
    {
      title: ["Lone Pine and The Nek", "Kanlısırt ve Nek"],
      when: ["6 and 7 August 1915", "6–7 Ağustos 1915"],
      shots: [
        {
          set: "map", mood: "amber", cam: { m: "push", at: "lonepine", k1: 1.12 },
          o: { view: [26.24, 26.35, 40.21, 40.275], title: ["The Anzac front", "Arıburnu cephesi"], sub: ["6–7 August 1915", "6–7 Ağustos 1915"],
            places: ["anzac", "lonepine", "chunuk"], rank: 3,
            pins: [{ at: "lonepine", side: "e", t: 0.3, label: ["Lone Pine, 6 Aug", "Kanlısırt, 6 Ağu"] }, { at: [40.2455, 26.2895], side: "e", t: 0.6, label: ["The Nek, 7 Aug", "Nek, 7 Ağu"] }] },
          beats: [
            { who: "nar", say: ["To draw Ottoman reserves away from the main attack, the Australians struck late on 6 August at Lone Pine, which the Turks call Kanlısırt.",
              "Asıl taarruzdan Osmanlı yedeklerini uzaklaştırmak için Avustralyalılar 6 Ağustos akşamüstü, Türklerin Kanlısırt dediği Lone Pine'a saldırdı."] }
          ]
        },
        {
          set: "nml", mood: "dusk", cam: { m: "panR", hand: 0.8 },
          where: ["Kanlısırt (Lone Pine) · 17:30, 6 August", "Kanlısırt · 6 Ağustos, saat 17.30"],
          o: { bursts: 2, every: 4200, wire: false },
          cast: [
            { id: "a1", k: "soldier", side: "au", yr: 1915, x: 100, act: "charge", move: [100, 1000, 0.08, 0.6] },
            { id: "a2", k: "soldier", side: "au", yr: 1915, x: -60, act: "charge", move: [-60, 880, 0.1, 0.62] },
            { id: "a3", k: "soldier", side: "au", yr: 1915, hat: "slouch", x: -220, act: "charge", move: [-220, 760, 0.12, 0.66] }
          ],
          beats: [
            { who: "nar", say: ["They ran across open ground and found the Ottoman trenches roofed over with heavy pine logs. Some tore at the timbers; others dropped in through the gaps.",
              "Açık araziyi koşarak geçtiler ve Osmanlı siperlerinin üstünün kalın çam kütükleriyle örtülü olduğunu gördüler. Kimi kütükleri sökmeye çalıştı, kimi aralıklardan içeri atladı."],
              cue: "+3 boom:820:750:1:0.95 a2:fall +6 boom:500:760:0.8:0.95" },
            { who: "nar", say: ["For four days the two sides fought for the trenches at close quarters, with bayonets, bombs and bare hands, in the dark beneath the logs.",
              "Dört gün boyunca iki taraf siperler için göğüs göğse, süngüyle, bombayla, çıplak elle, kütüklerin altındaki karanlıkta çarpıştı."] }
          ]
        },
        {
          set: "trench", mood: "night", cam: { m: "push", k1: 1.12, hand: 0.6 },
          where: ["Inside the Lone Pine trenches · 7–9 August", "Kanlısırt siperlerinin içi · 7–9 Ağustos"],
          o: { flares: 2, dugout: false },
          cue: "d1:fall",
          cast: [
            { id: "d1", k: "soldier", side: "tr", yr: 1915, x: 760, face: -1 },
            { id: "a1", k: "soldier", side: "au", yr: 1915, x: 380, face: 1, act: "aim" },
            { id: "t1", k: "soldier", side: "tr", yr: 1915, x: 1500, face: -1, act: "charge", move: [1500, 1080, 0.15, 0.45] },
            { id: "t2", k: "soldier", side: "tr", yr: 1915, x: 1650, face: -1, act: "charge", move: [1650, 1240, 0.18, 0.48] }
          ],
          beats: [
            { who: "nar", say: ["Ottoman battalions counter-attacked again and again. The dead lay so thick in the trenches that the living had to climb over them.",
              "Osmanlı taburları tekrar tekrar karşı taarruza kalktı. Siperlerde ölüler o kadar sıktı ki yaşayanlar onların üzerinden geçmek zorunda kalıyordu."],
              cue: "+3 boom:900:320:0.8:0.3 +5 muzzle:470:640:0.7 +6 t1:fall" },
            { who: "nar", say: ["The Australians held what they had taken. They lost about 2,300 men; Ottoman losses ran to several thousand. Seven Australians won the Victoria Cross.",
              "Avustralyalılar aldıkları yeri korudu. 2.300 kadar kayıp verdiler; Osmanlı kaybı birkaç bini buluyordu. Yedi Avustralyalı Victoria Haçı aldı."] }
          ]
        },
        {
          set: "nml", mood: "dawn", cam: { m: "push", at: [700, 680], k1: 1.12, hand: 0.7 },
          where: ["The Nek · 04:30, 7 August 1915", "Nek · 7 Ağustos 1915, saat 04.30"],
          o: { wire: false, stumps: false },
          cast: [
            { id: "mg", k: "mg", x: 1330, y: 700, s: 0.75, depth: 0.7, face: -1 },
            { id: "l1", k: "soldier", side: "au", yr: 1915, hat: "slouch", x: 120, act: "charge", t0: 0.3, move: [120, 520, 0.3, 0.45] },
            { id: "l2", k: "soldier", side: "au", yr: 1915, hat: "slouch", x: -40, act: "charge", t0: 0.3, move: [-40, 420, 0.31, 0.47] },
            { id: "l3", k: "soldier", side: "au", yr: 1915, hat: "slouch", x: -200, act: "charge", t0: 0.3, move: [-200, 340, 0.33, 0.5] }
          ],
          beats: [
            { who: "nar", say: ["At dawn on 7 August, dismounted men of the Australian Light Horse attacked at The Nek, a narrow ridge hardly wider than a tennis court.",
              "7 Ağustos şafağında Avustralya Hafif Süvarisinin atsız askerleri, bir tenis kortundan pek geniş olmayan Nek adlı dar sırtta saldırıya kalktı."] },
            { who: "nar", say: ["The naval bombardment ended minutes too early. When the first line went over, the Ottoman defenders were already back at their rifles and machine guns.",
              "Denizden yapılan bombardıman birkaç dakika erken bitti. İlk dalga siperden çıktığında Osmanlı askerleri tüfeklerinin ve makineli tüfeklerinin başına dönmüştü bile."],
              cue: "+4 mg:fire +6 l1:fall +7 l2:fall +8 l3:fall" },
            { who: "nar", say: ["Four waves went forward, one after another. More than 230 men were killed in minutes, most within a few metres of their own trench.",
              "Dört dalga birbiri ardına ileri atıldı. Birkaç dakika içinde 230'dan fazla asker öldü; çoğu kendi siperinin birkaç metre ötesinde düştü."] }
          ]
        },
        {
          set: "field", mood: "dusk", cam: "pull",
          where: ["The peninsula · after the August battles", "Yarımada · Ağustos muharebelerinden sonra"],
          o: { wire: false, stumps: true, smoke: [[500, 650]] },
          cast: [
            { id: "t1", k: "soldier", side: "tr", yr: 1915, x: 560, face: 1, act: "stand" },
            { id: "a1", k: "soldier", side: "au", yr: 1915, hat: "slouch", x: 1040, face: -1, act: "stand" }
          ],
          beats: [
            { who: "nar", say: ["At Helles, too, a British attack on 6 August failed. The diversions had cost thousands of lives, and the main attack on the heights had still not succeeded.",
              "Seddülbahir'de de 6 Ağustos'taki bir İngiliz saldırısı başarısız oldu. Şaşırtma saldırıları binlerce cana mal olmuştu; tepelere yönelik asıl taarruz ise hâlâ sonuç vermemişti."] },
            { who: "nar", say: ["Today Lone Pine and The Nek are among the most visited places on the peninsula, close to the Turkish memorials to the men who defended them.",
              "Bugün Kanlısırt ve Nek, yarımadanın en çok ziyaret edilen yerleri arasındadır; hemen yakınlarında onları savunanların Türk anıtları yükselir."] }
          ]
        }
      ]
    },
    {
      title: ["Warsaw Falls", "Varşova Düşüyor"],
      when: ["August and early September 1915", "Ağustos ve Eylül başı 1915"],
      shots: [
        {
          set: "street", mood: "day", cam: { m: "push", at: [800, 620], k1: 1.1 },
          where: ["Warsaw · 5 August 1915", "Varşova · 5 Ağustos 1915"],
          o: { vista: "spire", lit: 0.1 },
          cast: [
            { id: "g1", k: "soldier", side: "de", yr: 1915, x: -100, act: "march", move: [-100, 760, 0.05, 0.85] },
            { id: "g2", k: "soldier", side: "de", yr: 1915, x: -280, act: "march", move: [-280, 580, 0.07, 0.87] },
            { id: "g3", k: "officer", side: "de", hat: "pickel", x: -440, act: "walk", move: [-440, 420, 0.09, 0.9] },
            { id: "p1", k: "woman", x: 1150, face: -1 }, { id: "p2", k: "civ", hat: "bowler", x: 1300, face: -1 }
          ],
          beats: [
            { who: "nar", say: ["On 5 August 1915 German troops marched into Warsaw. The Russians had left the day before, blowing up the bridges over the Vistula behind them.",
              "5 Ağustos 1915'te Alman birlikleri Varşova'ya girdi. Ruslar bir gün önce şehirden çekilmiş, arkalarından Vistül üzerindeki köprüleri havaya uçurmuştu."] },
            { who: "nar", say: ["After a century of Russian rule, some Poles greeted the change with hope. They soon learned that the new occupiers wanted grain, labour and soldiers.",
              "Yüzyıllık Rus yönetiminden sonra bazı Polonyalılar bu değişikliği umutla karşıladı. Ama yeni işgalcilerin tahıl, işgücü ve asker istediğini çok geçmeden anladılar."] }
          ]
        },
        {
          set: "map", mood: "amber", cam: { m: "pull", k0: 1.14 },
          o: { view: "east", title: ["The fortresses fall", "Kaleler düşüyor"], sub: ["August–September 1915", "Ağustos–Eylül 1915"],
            places: ["warsaw", "novogeorgievsk", "brest", "vilna", "riga"],
            fronts: [{ key: "ef1914", to: "ef1915", side: "e", at: [0.2, 0.8], w: 5 }],
            pins: [{ at: "warsaw", side: "c", t: 0.08, label: ["5 Aug", "5 Ağu"] }, { at: [54.9, 23.9], side: "c", t: 0.22, label: ["Kovno, 18 Aug", "Kovno, 18 Ağu"] },
              { at: "novogeorgievsk", side: "c", t: 0.32, label: ["20 Aug", "20 Ağu"] }, { at: "brest", side: "c", t: 0.42, label: ["26 Aug", "26 Ağu"] }] },
          beats: [
            { who: "nar", say: ["Fortress after fortress fell: Kovno on 18 August, Novogeorgievsk with a huge garrison on 20 August, and Brest-Litovsk on 26 August.",
              "Kaleler birbiri ardına düştü: 18 Ağustos'ta Kovno, 20 Ağustos'ta kalabalık garnizonuyla Novogeorgiyevsk, 26 Ağustos'ta Brest-Litovsk."] },
            { who: "nar", say: ["In the north, German troops also pushed into Courland, on the Baltic coast, towards the great port of Riga.",
              "Kuzeyde Alman birlikleri Baltık kıyısında Kurland'a, büyük liman şehri Riga'ya doğru da ilerledi."] },
            { who: "nar", say: ["The Germans and Austro-Hungarians divided occupied Poland between them, with Warsaw in the German zone and Lublin in the Austro-Hungarian one.",
              "Almanlar ve Avusturya-Macaristanlılar işgal ettikleri Polonya'yı aralarında paylaştı: Varşova Alman bölgesinde, Lublin ise Avusturya-Macaristan bölgesinde kaldı."] },
            { who: "nar", say: ["By the autumn the Russian armies had escaped encirclement. But they had given up Poland and lost hundreds of thousands of men.",
              "Sonbahara gelindiğinde Rus orduları kuşatılmaktan kurtulmuştu. Ama Polonya'yı bırakmış ve yüz binlerce asker yitirmişlerdi."] }
          ]
        },
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [760, 560], k1: 1.12 },
          where: ["Tsarskoye Selo, near Petrograd · August 1915", "Petrograd yakınında Tsarskoye Selo · Ağustos 1915"],
          o: { kind: "palace", windows: 2, chandeliers: [[800, 160, 0.9]], outside: "trees" },
          cast: [
            { id: "nicholas", k: "tsar", x: 560, face: 1 },
            { id: "alexandra", k: "woman", col: "#4a4038", x: 360, face: 1 },
            { id: "min1", k: "minister", side: "ru", x: 1000, face: -1, act: "bow" },
            { id: "min2", k: "minister", side: "ru", x: 1180, face: -1 }
          ],
          beats: [
            { who: "nar", say: ["In Petrograd the Tsar decided to take supreme command of the army himself, in place of Grand Duke Nicholas.",
              "Petrograd'da Çar, Grandük Nikolay'ın yerine ordunun başkomutanlığını bizzat üstlenmeye karar verdi."] },
            { who: "nar", say: ["Nicholas believed it was his sacred duty to share his soldiers' fate. Yet he had no experience of commanding an army.",
              "Nikola, askerlerinin kaderini paylaşmanın kutsal görevi olduğuna inanıyordu. Oysa hiç ordu yönetme deneyimi yoktu."] },
            { who: "nar", say: ["Most of his ministers begged him not to. They feared that every future defeat would now be blamed on the Tsar himself.",
              "Bakanlarının çoğu vazgeçmesi için yalvardı. Bundan sonraki her yenilginin doğrudan Çar'a yükleneceğinden korkuyorlardı."],
              cue: "+2 min2:point:1.3" },
            { who: "nar", say: ["The Empress Alexandra urged him on. With the Tsar away at headquarters, she would have a large say in the government, and so would her adviser, Rasputin.",
              "İmparatoriçe Aleksandra ise onu yüreklendirdi. Çar karargâhtayken hükûmet işlerinde onun, dolayısıyla danışmanı Rasputin'in de sözü çok geçecekti."] }
          ]
        },
        {
          set: "station", mood: "night", cam: "panR",
          where: ["The imperial train to Mogilev · September 1915", "Mogilev'e giden imparatorluk treni · Eylül 1915"],
          cast: [
            { id: "tr1", k: "train", x: 1550, y: 812, s: 1.0, cars: 3, lit: true },
            { id: "nicholas", k: "tsar", x: 520, act: "walk", move: [480, 820, 0.1, 0.55] },
            { id: "o1", k: "officer", side: "ru", x: 1100, face: -1, act: "salute" }
          ],
          beats: [
            { who: "nar", say: ["On 5 September 1915, 23 August by the old Russian calendar, Nicholas II took command at army headquarters in Mogilev. The Grand Duke was sent to the Caucasus.",
              "5 Eylül 1915'te, eski Rus takvimiyle 23 Ağustos'ta, II. Nikola Mogilev'deki ordu karargâhında komutayı devraldı. Grandük ise Kafkasya'ya gönderildi."] },
            { who: "nar", say: ["As Viceroy of the Caucasus, the Grand Duke would soon direct a new offensive against the Ottoman Third Army, aimed at Erzurum.",
              "Kafkasya Genel Valisi olan Grandük, çok geçmeden Osmanlı Üçüncü Ordusu'na karşı Erzurum'u hedefleyen yeni bir taarruzu yönetecekti."] }
          ]
        }
      ]
    }
  ]
});

/* ======================= SEPTEMBER 1915 ======================= */
GW.film("1915-09", {
  title: ["Loos and Kut", "Loos ve Kût"],
  date: ["September 1915", "Eylül 1915"],
  mood: "dawn",
  poster: [0, 2, 0.5],
  topics: [
    {
      title: ["Loos and Champagne", "Loos ve Champagne"],
      when: ["25 September to October 1915", "25 Eylül – Ekim 1915"],
      shots: [
        {
          set: "map", mood: "amber", cam: { m: "push", at: "loos", k1: 1.12 },
          o: { view: "west", title: ["The Western Front", "Batı Cephesi"], sub: ["The autumn offensive, 25 September 1915", "Sonbahar taarruzu, 25 Eylül 1915"],
            places: ["loos", "arras", "reims", "paris", "ypres"],
            fronts: [{ key: "wf1914", side: "c", at: [0.02, 0.2], w: 4 }],
            arrows: [{ from: [50.47, 2.45], to: [50.47, 2.9], side: "e", at: [0.45, 0.7], w: 22, label: ["British, Loos", "İngilizler, Loos"] },
              { from: [48.95, 4.45], to: [49.3, 4.6], side: "e", at: [0.55, 0.8], w: 24, label: ["French, Champagne", "Fransızlar, Champagne"] }] },
          beats: [
            { who: "nar", say: ["In September the French and the British launched their biggest offensive of the year, to break the German line in France and to help the hard-pressed Russians.",
              "Eylül'de Fransızlar ve İngilizler, Fransa'daki Alman hattını yarmak ve sıkışan Ruslara yardım etmek için yılın en büyük taarruzunu başlattı."] },
            { who: "nar", say: ["On 25 September the French attacked in Champagne and in Artois, while the British First Army, under General Sir Douglas Haig, attacked at Loos.",
              "25 Eylül'de Fransızlar Champagne'da ve Artois'da saldırdı; General Sir Douglas Haig komutasındaki İngiliz 1. Ordusu ise Loos'ta taarruza geçti."] }
          ]
        },
        {
          set: "trench", mood: "gas", fx: "gas", cam: { m: "push", k1: 1.1 },
          where: ["The British line before Loos · dawn, 25 September", "Loos önünde İngiliz hattı · 25 Eylül, şafak"],
          o: { flares: 0 },
          cast: [
            { id: "b1", k: "soldier", side: "uk", yr: 1915, x: 440, face: 1, act: "crouch" },
            { id: "b2", k: "soldier", side: "uk", yr: 1915, x: 700, face: 1, act: "crouch" },
            { id: "o1", k: "officer", side: "uk", hat: "peak", x: 960, face: -1, act: "look", binoc: true }
          ],
          beats: [
            { who: "nar", say: ["At Loos the British used poison gas for the first time. Released from cylinders at dawn, it drifted slowly; in places the wind blew it back into their own trenches.",
              "İngilizler Loos'ta ilk kez zehirli gaz kullandı. Şafakta tüplerden salınan gaz ağır ağır ilerledi; bazı yerlerde rüzgâr onu İngilizlerin kendi siperlerine geri üfledi."],
              cue: "+6 b2:kneel" }
          ]
        },
        {
          set: "nml", mood: "dawn", cam: { m: "panR", hand: 0.8 },
          where: ["Loos · 25 and 26 September 1915", "Loos · 25–26 Eylül 1915"],
          o: { bursts: 3, every: 3600, town: "village" },
          cast: [
            { id: "s1", k: "soldier", side: "uk", yr: 1915, x: 100, act: "charge", move: [100, 950, 0.05, 0.55] },
            { id: "s2", k: "soldier", side: "uk", yr: 1915, x: -60, act: "charge", move: [-60, 820, 0.07, 0.58] },
            { id: "s3", k: "soldier", side: "uk", yr: 1915, x: -220, act: "charge", move: [-220, 700, 0.1, 0.6] }
          ],
          beats: [
            { who: "nar", say: ["Even so, the first assault broke through. Scottish battalions took the mining village of Loos and reached Hill 70 beyond it.",
              "Buna rağmen ilk hücum yarma yaptı. İskoç taburları madenci köyü Loos'u aldı ve ardındaki 70 Rakımlı Tepe'ye ulaştı."] },
            { who: "nar", say: ["But the reserves had been held too far back, under the control of the commander-in-chief, Sir John French. By the time they arrived, the Germans had closed the gap.",
              "Ama yedekler, başkomutan Sir John French'in denetiminde çok geride tutulmuştu. Onlar yetiştiğinde Almanlar gediği kapatmıştı."] },
            { who: "nar", say: ["On 26 September two fresh divisions of new volunteers attacked the German second line across open ground. Machine guns cut them down in their thousands.",
              "26 Eylül'de yeni gönüllülerden oluşan iki taze tümen, açık arazide Alman ikinci hattına saldırdı. Makineli tüfekler onları binlercesiyle biçti."],
              cue: "+2 boom:820:740:1:0.95 s2:fall +5 s3:fall +7 boom:600:760:0.9:0.95" }
          ]
        },
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [700, 560], k1: 1.12 },
          where: ["Bateman's, Sussex · the Kipling family home", "Bateman's, Sussex · Kipling ailesinin evi"],
          o: { kind: "office", outside: "trees", hour: 16, mapView: "west" },
          cast: [
            { id: "rk", k: "civ", hat: "bare", mus: "walrus", glasses: true, x: 580, face: 1, act: "read", paper: true },
            { id: "ck", k: "woman", x: 1000, face: -1 }
          ],
          beats: [
            { who: "nar", say: ["Among the missing was Lieutenant John Kipling of the Irish Guards, eighteen years old, the only son of the writer Rudyard Kipling.",
              "Kayıplar arasında İrlanda Muhafızları'ndan on sekiz yaşındaki Teğmen John Kipling de vardı; yazar Rudyard Kipling'in tek oğluydu."] },
            { who: "nar", say: ["His father had helped him into the army despite his poor eyesight. His body was not identified during the war, and the family never learned how he died.",
              "Babası, gözlerinin zayıflığına rağmen onun orduya girmesine yardım etmişti. Cesedi savaş sırasında teşhis edilemedi; ailesi onun nasıl öldüğünü hiç öğrenemedi."] }
          ]
        },
        {
          set: "ruins", mood: "dusk", cam: "pull",
          where: ["Loos · October 1915", "Loos · Ekim 1915"],
          o: { town: "village", fires: [[460, 790], [1250, 800]] },
          cast: [{ id: "w1", k: "soldier", side: "uk", yr: 1915, rifle: false, x: 700, act: "limp", move: [900, 520, 0.05, 0.9], face: -1 }],
          beats: [
            { who: "nar", say: ["When the fighting died down in October, British losses at Loos had reached around 60,000. The French offensives cost even more, for small gains.",
              "Çarpışmalar Ekim'de durulduğunda İngilizlerin Loos'taki kaybı 60.000 civarına ulaşmıştı. Fransız taarruzları küçük kazançlar için çok daha pahalıya mal oldu."] },
            { who: "nar", say: ["The failure at Loos damaged Sir John French. Before the year was out, Haig would replace him as commander of the British army in France.",
              "Loos'taki başarısızlık Sir John French'i yıprattı. Yıl bitmeden Haig, Fransa'daki İngiliz ordusunun komutanı olarak onun yerini alacaktı."] }
          ]
        }
      ]
    },
    {
      title: ["Townshend Takes Kut", "Townshend Kût'u Alıyor"],
      when: ["September 1915", "Eylül 1915"],
      shots: [
        {
          set: "map", mood: "amber", cam: { m: "push", at: "kut", k1: 1.18 },
          o: { view: "kut", title: ["The Tigris", "Dicle"], sub: ["The advance on Kut, September 1915", "Kût'e ilerleyiş, Eylül 1915"],
            places: ["kut", "baghdad", "ctesiphon", "qurna"],
            routes: [{ pts: [[31.84, 47.14], [32.2, 46.6], [32.45, 46.1], "kut"], side: "e", at: [0.2, 0.6], label: ["Townshend", "Townshend"] }],
            notes: [{ at: [32.5, 45.97], t: 0.65, text: ["Es Sinn, 28 September", "Es Sinn, 28 Eylül"], dx: 30, dy: 60 }] },
          beats: [
            { who: "nar", say: ["In September Townshend's division pushed on up the Tigris from Amara, towards Kut al-Amara, a small town in a loop of the river.",
              "Eylül'de Townshend'in tümeni Amara'dan Dicle boyunca, nehrin bir kıvrımındaki küçük Kût'ül-Amâre kasabasına doğru ilerledi."] },
            { who: "nar", say: ["The Ottoman commander, Colonel Nureddin Bey, had dug strong lines across both banks at Es Sinn, a few miles below the town.",
              "Osmanlı komutanı Miralay Nureddin Bey, kasabanın birkaç kilometre aşağısında, Es Sinn'de nehrin iki yakasına sağlam mevziler kazdırmıştı."] }
          ]
        },
        {
          set: "desert", mood: "night", cam: "panR",
          where: ["Near Es Sinn · night of 27 to 28 September", "Es Sinn yakınları · 27'yi 28 Eylül'e bağlayan gece"],
          o: { column: true, n: 20 },
          cast: [
            { id: "c1", k: "soldier", side: "in", yr: 1915, x: 300, act: "march", move: [240, 1000, 0, 1] },
            { id: "c2", k: "soldier", side: "uk", yr: 1915, hat: "slouch", x: 120, act: "march", move: [60, 820, 0.03, 1] }
          ],
          beats: [
            { who: "nar", say: ["On the night of 27 September Townshend sent part of his force on a long march around the northern end of the Ottoman lines.",
              "27 Eylül gecesi Townshend, kuvvetlerinin bir kısmını Osmanlı hatlarının kuzey ucunu dolanmak üzere uzun bir gece yürüyüşüne gönderdi."] },
            { who: "nar", say: ["The march took longer than planned, as the guides lost their way among the marshes. The attack came late, in the heat of the day.",
              "Kılavuzlar bataklıklar arasında yolunu şaşırdığı için yürüyüş planlanandan uzun sürdü. Saldırı gecikti ve günün sıcağında yapıldı."] }
          ]
        },
        {
          set: "desert", mood: "desert", cam: { m: "panR", hand: 0.7 },
          where: ["Es Sinn · 28 September 1915", "Es Sinn · 28 Eylül 1915"],
          o: { river: true },
          cast: [
            { id: "i1", k: "soldier", side: "in", yr: 1915, x: 80, act: "charge", move: [80, 820, 0.1, 0.6] },
            { id: "i2", k: "soldier", side: "in", yr: 1915, x: -100, act: "charge", move: [-100, 680, 0.12, 0.62] },
            { id: "t1", k: "soldier", side: "tr", yr: 1915, x: 1350, face: -1, act: "aim" }
          ],
          beats: [
            { who: "nar", say: ["On 28 September, after a day of hard fighting, the Ottoman flank gave way. That night Nureddin withdrew his army up the river in good order.",
              "28 Eylül'de bütün gün süren çetin çarpışmalardan sonra Osmanlı kanadı çözüldü. O gece Nureddin ordusunu nehir boyunca düzenli bir şekilde geri çekti."],
              cue: "+2 boom:900:720:1:0.8 +3 muzzle:1290:640:0.7 +4 i2:fall +6 boom:1150:700:0.9:0.7 +7 t1:walk:1800" },
            { who: "nar", say: ["Townshend's cavalry and river boats could not catch them. The low water of autumn left his steamers stuck on mud banks.",
              "Townshend'in süvarileri ve nehir tekneleri onlara yetişemedi. Sonbaharın alçalan suları vapurlarını çamur sığlıklarında karaya oturttu."] }
          ]
        },
        {
          set: "river", mood: "desert", cam: { m: "push", at: [800, 640], k1: 1.1 },
          where: ["Kut al-Amara · end of September 1915", "Kût'ül-Amâre · Eylül 1915 sonu"],
          o: { town: "kut", trees: "palm" },
          cast: [
            { id: "st1", k: "ship", ship: "steamer", x: 300, y: 700, s: 0.55, face: 1, move: [150, 600, 0, 0.6] },
            { id: "ar1", k: "arab", rifle: false, x: 980, face: -1 },
            { id: "ar2", k: "arab", rifle: false, x: 1160, face: -1 },
            { id: "sd1", k: "soldier", side: "uk", yr: 1915, hat: "slouch", x: 700, face: 1 }
          ],
          beats: [
            { who: "nar", say: ["The British entered Kut at the end of September. Its people, mostly Arab farmers and traders, now lived under a new occupier.",
              "İngilizler Eylül sonunda Kût'e girdi. Çoğu Arap çiftçi ve tüccar olan kasaba halkı artık yeni bir işgalcinin yönetimindeydi."] },
            { who: "nar", say: ["It was Townshend's greatest success so far. Baghdad lay less than 200 kilometres away as the crow flies.",
              "Bu, Townshend'in o güne dek en büyük başarısıydı. Bağdat kuş uçuşu 200 kilometreden az uzaktaydı."] },
            { who: "nar", say: ["Townshend himself warned that his tired division was too weak to go further without reinforcements. But in London and in India, the prize of Baghdad was tempting.",
              "Townshend, yorgun tümeninin takviye almadan daha ileri gidemeyecek kadar zayıf olduğunu bizzat bildirdi. Ama Londra'da ve Hindistan'da Bağdat ödülü çok cazip görünüyordu."] }
          ]
        },
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [800, 560], k1: 1.12 },
          where: ["Selman-ı Pak (Ctesiphon) · October 1915", "Selman-ı Pak · Ekim 1915"],
          o: { kind: "tent" },
          cast: [
            { id: "nureddin", k: "officer", side: "tr", hat: "kalpak", x: 560, face: 1 },
            { id: "st", k: "officer", side: "tr", hat: "kalpak", x: 1040, face: -1, act: "attention" }
          ],
          beats: [
            { who: "nar", say: ["Nureddin fell back to strong positions at Selman-ı Pak, near the ruins of ancient Ctesiphon, and waited for reinforcements from Anatolia.",
              "Nureddin, eski Ktesifon harabelerinin yakınındaki Selman-ı Pak'ta sağlam mevzilere çekildi ve Anadolu'dan gelecek takviyeleri beklemeye başladı."],
              cue: "+4 nureddin:point:1.5" },
            { who: "nar", say: ["Ottoman reinforcements were on their way, and a new Sixth Army was being formed to defend Iraq, under the elderly German Field Marshal Colmar von der Goltz.",
              "Osmanlı takviyeleri yoldaydı; Irak'ı savunmak için yaşlı Alman Mareşal Colmar von der Goltz komutasında yeni bir 6. Ordu kuruluyordu."] }
          ]
        }
      ]
    },
    {
      title: ["Bulgaria Chooses", "Bulgaristan Seçimini Yapıyor"],
      when: ["September 1915", "Eylül 1915"],
      shots: [
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [760, 560], k1: 1.12 },
          where: ["Sofia · the royal palace", "Sofya · kraliyet sarayı"],
          o: { kind: "palace", windows: 2, chandeliers: [[800, 160, 0.9]], outside: "city", city: "town", portrait: true },
          cast: [
            { id: "ferdinandBg", k: "tsar", col: "#3a3f36", x: 560, face: 1 },
            { id: "rad", k: "minister", side: "bg", mus: "walrus", x: 1000, face: -1 },
            { id: "dip", k: "diplomat", x: 1180, face: -1 }
          ],
          beats: [
            { who: "nar", say: ["For a year both sides had courted Bulgaria. Its ruler, Tsar Ferdinand, wanted Macedonia, lost to Serbia in the Second Balkan War of 1913.",
              "İki taraf da bir yıldır Bulgaristan'ı kendi yanına çekmeye çalışıyordu. Hükümdarı Çar Ferdinand, 1913'teki İkinci Balkan Savaşı'nda Sırbistan'a kaptırılan Makedonya'yı istiyordu."] },
            { who: "nar", say: ["The Central Powers could promise it, because Macedonia was Serbian land. The Allies, who needed Serbia, could not.",
              "İttifak Devletleri bunu vaat edebilirdi, çünkü Makedonya Sırbistan'ın elindeydi. Sırbistan'a ihtiyaç duyan İtilaf devletleri ise edemezdi."],
              cue: "+3 dip:bow" },
            { who: "nar", say: ["Russia's defeats in Poland, and the Allied failure at the Dardanelles, helped Bulgaria decide which side was likely to win.",
              "Rusya'nın Polonya'daki yenilgileri ve İtilaf devletlerinin Çanakkale'deki başarısızlığı, Bulgaristan'ın kimin kazanacağına karar vermesine yardımcı oldu."] }
          ]
        },
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [620, 600], k1: 1.14 },
          where: ["6 September 1915 · the alliance is signed", "6 Eylül 1915 · ittifak imzalanıyor"],
          o: { kind: "club", props: [{ k: "table", x: 640, w: 380, cloth: true, papers: true, front: true }] },
          cast: [
            { id: "bg1", k: "officer", side: "bg", hat: "peak", x: 540, act: "sit" },
            { id: "de1", k: "officer", side: "de", hat: "pickel", x: 1020, face: -1 },
            { id: "at1", k: "officer", side: "at", hat: "kepi", x: 1200, face: -1 }
          ],
          beats: [
            { who: "nar", say: ["On 6 September 1915 Bulgaria signed a treaty of alliance and a military convention with Germany and Austria-Hungary.",
              "6 Eylül 1915'te Bulgaristan, Almanya ve Avusturya-Macaristan'la bir ittifak antlaşması ve askerî bir sözleşme imzaladı."], cue: "+2 bg1:sign" },
            { who: "nar", say: ["In a separate agreement the Ottoman Empire gave Bulgaria a strip of Thrace along the Meriç river, so that its railway to the Aegean ran on Bulgarian soil.",
              "Ayrı bir anlaşmayla Osmanlı Devleti, Bulgaristan'ın Ege'ye inen demiryolu kendi topraklarından geçsin diye, Meriç boyunca Trakya'dan bir şeridi ona bıraktı."] }
          ]
        },
        {
          set: "map", mood: "amber", cam: { m: "push", at: "sofia", k1: 1.1 },
          o: { view: "balkans", title: ["The road to Constantinople", "İstanbul'a giden yol"], sub: ["Bulgaria joins the Central Powers", "Bulgaristan İttifak Devletleri'ne katılıyor"],
            places: ["vienna", "belgrade", "nis", "sofia", "edirne", "istanbul"],
            routes: [{ pts: ["vienna", "budapest", "belgrade", "nis", "sofia", "edirne", "istanbul"], side: "c", at: [0.3, 0.8], ship: false, label: ["The railway", "Demiryolu"] }],
            areas: [{ pts: [[41.68, 26.5], [41.45, 26.62], [41.15, 26.42], [40.86, 26.28], [40.86, 26.08], [41.2, 26.22], [41.55, 26.33]], side: "c", at: [0.08, 0.25] }] },
          beats: [
            { who: "nar", say: ["For Constantinople the real prize was a land route to Germany. Once Serbia was crushed, trains could run from Berlin through Belgrade and Sofia to the Ottoman capital.",
              "İstanbul için asıl kazanç Almanya'ya uzanan bir kara yoluydu. Sırbistan ezildiğinde trenler Berlin'den Belgrad ve Sofya üzerinden Osmanlı başkentine gidebilecekti."] },
            { who: "nar", say: ["That meant German guns and shells for the defenders of Gallipoli. In the last week of September, Bulgaria mobilised its army.",
              "Bu da Gelibolu'nun savunucuları için Alman topları ve mermileri demekti. Eylül'ün son haftasında Bulgaristan ordusunu seferber etti."] }
          ]
        },
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [800, 560], k1: 1.1 },
          where: ["Mogilev · Russian army headquarters", "Mogilev · Rus ordu karargâhı"],
          o: { kind: "tent" },
          cast: [
            { id: "nicholas", k: "tsar", x: 560, face: 1 },
            { id: "alek", k: "officer", side: "ru", mus: "walrus", x: 1040, face: -1, act: "point", arg: 1.3 }
          ],
          beats: [
            { who: "nar", say: ["In Russia the Tsar settled into army headquarters at Mogilev. The real work was done by his able chief of staff, General Mikhail Alekseyev.",
              "Rusya'da Çar, Mogilev'deki ordu karargâhına yerleşti. Asıl işi ise yetenekli kurmay başkanı General Mihail Alekseyev yürütüyordu."] }
          ]
        },
        {
          set: "map", mood: "amber", cam: { m: "pull", k0: 1.12 },
          o: { view: "east", title: ["The front holds", "Cephe tutunuyor"], sub: ["Autumn 1915", "1915 sonbaharı"],
            places: ["vilna", "riga", "dvinsk", "pinsk", "tarnopol"],
            fronts: [{ key: "ef1915", side: "e", at: [0.1, 0.5], w: 5 }],
            pins: [{ at: "vilna", side: "c", t: 0.2, label: ["19 September", "19 Eylül"] }] },
          beats: [
            { who: "nar", say: ["On 19 September Vilna fell to the Germans. But by the end of the month the front was holding at last, on a line from Riga to the Romanian border.",
              "19 Eylül'de Vilnius Almanların eline geçti. Ama ay sonunda cephe nihayet Riga'dan Romanya sınırına uzanan bir hat üzerinde tutunmuştu."] },
            { who: "nar", say: ["The Great Retreat was over. Russia had survived, but what it had lost in men, land and confidence would weigh on it heavily in the years to come.",
              "Büyük Geri Çekilme sona ermişti. Rusya ayakta kalmıştı; ama insan, toprak ve güven olarak yitirdikleri, sonraki yıllarda üzerine ağır bir yük olacaktı."] }
          ]
        }
      ]
    }
  ]
});

/* ======================= OCTOBER 1915 ======================= */
GW.film("1915-10", {
  title: ["Serbia Falls", "Sırbistan Düşüyor"],
  date: ["October 1915", "Ekim 1915"],
  mood: "storm",
  poster: [0, 2, 0.5],
  topics: [
    {
      title: ["Serbia Invaded", "Sırbistan İstila Ediliyor"],
      when: ["5 to 31 October 1915", "5–31 Ekim 1915"],
      shots: [
        {
          set: "map", mood: "amber", cam: { m: "push", at: "belgrade", k1: 1.12 },
          o: { view: "serbia", title: ["Serbia", "Sırbistan"], sub: ["Invaded from three sides, October 1915", "Üç yandan istila, Ekim 1915"],
            places: ["belgrade", "nis", "sofia", "salonika", "monastir"],
            arrows: [{ from: [45.25, 20.45], to: "belgrade", side: "c", at: [0.15, 0.4], w: 24, label: ["Mackensen", "Mackensen"] },
              { from: [44.85, 19.0], to: [44.45, 19.8], side: "c", at: [0.2, 0.45], w: 20 },
              { from: "sofia", to: [43.3, 22.2], side: "c", at: [0.6, 0.85], w: 22, label: ["Bulgaria", "Bulgaristan"] },
              { from: "salonika", to: [41.5, 22.2], side: "e", at: [0.7, 0.95], w: 18 }] },
          beats: [
            { who: "nar", say: ["On 6 October 1915 German and Austro-Hungarian armies under Field Marshal von Mackensen crossed the Danube and the Sava into Serbia.",
              "6 Ekim 1915'te Mareşal von Mackensen komutasındaki Alman ve Avusturya-Macaristan orduları Tuna'yı ve Sava'yı geçerek Sırbistan'a girdi."] },
            { who: "nar", say: ["Serbia had beaten back two Austro-Hungarian invasions in 1914. This time the attack was far stronger, and soon it came from two directions.",
              "Sırbistan 1914'te Avusturya-Macaristan'ın iki istilasını püskürtmüştü. Bu kez saldırı çok daha güçlüydü ve kısa süre sonra iki yönden gelecekti."] }
          ]
        },
        {
          set: "river", mood: "night", cam: { m: "panR", hand: 0.5 },
          where: ["The Danube at Belgrade · 7 October 1915", "Belgrad önünde Tuna · 7 Ekim 1915"],
          o: { town: "belgrade" },
          cast: [
            { id: "b1", k: "boat", x: 200, y: 752, s: 1.0, men: 6, helmets: true, move: [120, 700, 0.05, 0.8] },
            { id: "b2", k: "boat", x: -100, y: 768, s: 1.12, men: 6, helmets: true, move: [-180, 480, 0.1, 0.85] }
          ],
          beats: [
            { who: "nar", say: ["Under a heavy bombardment, troops crossed the rivers in boats and on pontoons. Belgrade, the Serbian capital, fell on 9 October after bitter street fighting.",
              "Ağır bir bombardıman altında askerler nehirleri teknelerle ve dubalarla geçti. Sırp başkenti Belgrad, şiddetli sokak çarpışmalarından sonra 9 Ekim'de düştü."],
              cue: "+2 boom:560:720:0.9:0.7:w +4 boom:900:610:1:0.3 +6 boom:300:740:0.8:0.8:w +8 boom:1150:600:0.9:0.3" },
            { who: "nar", say: ["The Serbian army, led by the old and ailing Field Marshal Radomir Putnik, fought a stubborn rearguard action as it fell back south.",
              "Yaşlı ve hasta Mareşal Radomir Putnik'in yönettiği Sırp ordusu, güneye çekilirken inatçı bir savunma savaşı verdi."] }
          ]
        },
        {
          set: "skyline", mood: "fire", cam: "rise",
          where: ["Belgrade burns · October 1915", "Belgrad yanıyor · Ekim 1915"],
          o: { city: "belgrade", harbor: true, fires: [[520, 640], [900, 660], [1220, 650]] },
          beats: [
            { who: "nar", say: ["On 14 October Bulgaria declared war on Serbia and attacked from the east. Within days it had cut the railway south to Salonika.",
              "14 Ekim'de Bulgaristan Sırbistan'a savaş ilan etti ve doğudan saldırdı. Birkaç gün içinde güneyde Selanik'e giden demiryolunu kesti."] },
            { who: "nar", say: ["Britain and France declared war on Bulgaria. Within days Italy and Russia did the same.",
              "Britanya ve Fransa Bulgaristan'a savaş ilan etti. Birkaç gün içinde İtalya ve Rusya da aynısını yaptı."] }
          ]
        },
        {
          set: "sea", mood: "day", cam: "panR",
          where: ["Salonika · October 1915", "Selanik · Ekim 1915"],
          o: { coast: "left" },
          cast: [
            { id: "tp1", k: "ship", ship: "steamer", x: 520, y: 690, s: 0.55, face: 1 },
            { id: "tp2", k: "ship", ship: "liner", x: 1120, y: 668, s: 0.42, face: -1 },
            { id: "bt", k: "boat", x: 900, y: 784, s: 1.0, men: 6, helmets: true, move: [1000, 700, 0.1, 0.8] }
          ],
          beats: [
            { who: "nar", say: ["The Allies tried to help. From 5 October British and French troops landed at the Greek port of Salonika, invited by the Greek prime minister, Eleftherios Venizelos.",
              "İtilaf devletleri yardım etmeye çalıştı. 5 Ekim'den itibaren İngiliz ve Fransız askerleri, Yunan Başbakanı Elefterios Venizelos'un davetiyle Yunan limanı Selanik'e çıktı."] },
            { who: "nar", say: ["But Greece was officially neutral, and King Constantine forced Venizelos to resign. The Allied troops who pushed north up the Vardar were too few and too late.",
              "Ama Yunanistan resmen tarafsızdı ve Kral Konstantin, Venizelos'u istifaya zorladı. Vardar vadisinden kuzeye ilerleyen İtilaf askerleri hem az hem de geç kalmıştı."] },
            { who: "nar", say: ["Salonika had been an Ottoman city until 1912; Mustafa Kemal was born there. Now it became a vast Allied camp, and remained one for the rest of the war.",
              "Selanik 1912'ye kadar bir Osmanlı şehriydi; Mustafa Kemal orada doğmuştu. Şimdi dev bir İtilaf ordugâhına dönüştü ve savaşın sonuna kadar öyle kaldı."] }
          ]
        },
        {
          set: "road", mood: "storm", cam: "panR",
          where: ["Southern Serbia · late October 1915", "Güney Sırbistan · Ekim 1915 sonu"],
          o: { n: 22, rifles: true, hills: true },
          cast: [
            { id: "rs1", k: "soldier", side: "rs", yr: 1915, x: 500, act: "march", move: [420, 1000, 0, 1] },
            { id: "w1", k: "woman", x: 300, act: "walk", move: [200, 760, 0, 1] },
            { id: "cart1", k: "cart", x: 0, y: 800, s: 1.05, depth: 0.95, move: [-100, 500, 0, 1] }
          ],
          beats: [
            { who: "nar", say: ["Caught between three armies, the Serbs fell back towards Kosovo. Behind them came a flood of civilians, fleeing with whatever they could carry.",
              "Üç ordunun arasında kalan Sırplar Kosova'ya doğru çekildi. Arkalarından, taşıyabildikleri her şeyi alıp kaçan bir sivil seli geliyordu."] },
            { who: "nar", say: ["By the end of October most of Serbia was lost. The retreat that followed would become one of the great tragedies of the war.",
              "Ekim sonunda Sırbistan'ın büyük kısmı elden çıkmıştı. Ardından gelecek geri çekilme ise savaşın büyük trajedilerinden biri olacaktı."] }
          ]
        }
      ]
    },
    {
      title: ["Edith Cavell", "Edith Cavell"],
      when: ["August to 12 October 1915", "Ağustos – 12 Ekim 1915"],
      shots: [
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [700, 560], k1: 1.1 },
          where: ["Brussels · the Berkendael nursing school", "Brüksel · Berkendael hemşirelik okulu"],
          o: { kind: "hospital" },
          cast: [
            { id: "cavell", k: "nurse", x: 560, face: 1 },
            { id: "sd", k: "soldier", side: "uk", yr: 1915, rifle: false, pack: false, x: 900, face: -1, act: "sit" },
            { id: "n2", k: "nurse", x: 1180, face: -1 }
          ],
          beats: [
            { who: "nar", say: ["In occupied Brussels, Edith Cavell ran a training school for nurses. She was British, forty-nine years old, and the daughter of a clergyman.",
              "İşgal altındaki Brüksel'de Edith Cavell bir hemşirelik okulunu yönetiyordu. Kırk dokuz yaşındaki bu İngiliz hemşire bir papazın kızıydı."] },
            { who: "nar", say: ["She nursed wounded soldiers of both sides. She also helped some 200 Allied soldiers trapped behind the lines to escape to the neutral Netherlands.",
              "İki taraftan da yaralı askerlere baktı. Ama cephe gerisinde kalan 200 kadar İtilaf askerinin tarafsız Hollanda'ya kaçmasına da yardım etti."] },
            { who: "nar", say: ["She worked with a network of Belgian and French helpers, who hid the men and found them guides and false papers.",
              "Askerleri saklayan, onlara kılavuz ve sahte belge bulan Belçikalı ve Fransız yardımcılardan oluşan bir ağla birlikte çalıştı."] }
          ]
        },
        {
          set: "hall", mood: "day", cam: { m: "push", at: [800, 540], k1: 1.1 },
          where: ["Brussels · a German military court · 7 and 8 October 1915", "Brüksel · bir Alman askerî mahkemesi · 7–8 Ekim 1915"],
          o: { kind: "court" },
          cast: [
            { id: "cavell", k: "nurse", x: 420, face: 1 },
            { id: "judge", k: "officer", side: "de", hat: "pickel", x: 1080, face: -1, act: "read", paper: true }
          ],
          beats: [
            { who: "nar", say: ["The Germans arrested her on 5 August 1915. In October she was tried by a German military court, together with many of the others in the network.",
              "Almanlar onu 5 Ağustos 1915'te tutukladı. Ekim'de ağdaki pek çok kişiyle birlikte bir Alman askerî mahkemesinde yargılandı."] },
            { who: "nar", say: ["She did not deny what she had done. Under German military law, helping enemy soldiers to escape was a crime punishable by death.",
              "Yaptıklarını inkâr etmedi. Alman askerî hukukuna göre düşman askerlerinin kaçmasına yardım etmek, cezası ölüm olan bir suçtu."] },
            { who: "nar", say: ["She and the Belgian architect Philippe Baucq were sentenced to be shot. American and Spanish diplomats in Brussels pleaded for mercy, in vain.",
              "Cavell ve Belçikalı mimar Philippe Baucq kurşuna dizilmeye mahkûm edildi. Brüksel'deki Amerikan ve İspanyol diplomatların af dilekleri sonuçsuz kaldı."] },
            { who: "nar", say: ["Several others in the network were also sentenced to death, but their sentences were commuted. Others received long terms of prison or hard labour.",
              "Ağdaki başka birkaç kişi de ölüme mahkûm edildi, ama cezaları hafifletildi. Diğerleri uzun hapis ya da ağır çalışma cezaları aldı."] }
          ]
        },
        {
          set: "hall", mood: "night", cam: { m: "push", at: [760, 560], k1: 1.14 },
          where: ["St Gilles prison · the night of 11 October 1915", "Saint-Gilles hapishanesi · 11 Ekim 1915 gecesi"],
          o: { kind: "cellar", bulb: false },
          cast: [
            { id: "cavell", k: "nurse", x: 600, face: 1, act: "sit" },
            { id: "gahan", k: "civ", hat: "bare", col: "#1d1c22", x: 980, face: -1 }
          ],
          beats: [
            { who: "nar", say: ["On the night before her execution, the Anglican chaplain in Brussels, the Reverend Stirling Gahan, was allowed to visit her in her cell.",
              "İdamından önceki gece, Brüksel'deki Anglikan rahip Stirling Gahan'ın hücresinde onu ziyaret etmesine izin verildi."] },
            { who: "cavell", q: "att", src: "Reported by the Rev. H. Stirling Gahan, who visited her on the night of 11 October 1915; the wording varies between versions",
              say: ["Patriotism is not enough. I must have no hatred or bitterness towards anyone.", "Vatanseverlik yetmez. Kimseye karşı içimde nefret ya da kin olmamalı."] }
          ]
        },
        {
          set: "forest", mood: "dawn", cam: { m: "push", k1: 1.08 },
          where: ["The Tir National rifle range · dawn, 12 October 1915", "Tir National atış alanı · 12 Ekim 1915, şafak"],
          cast: [
            { id: "g1", k: "soldier", side: "de", yr: 1915, x: 1000, face: -1, act: "aim" },
            { id: "g2", k: "soldier", side: "de", yr: 1915, x: 1150, face: -1, act: "aim" },
            { id: "g3", k: "soldier", side: "de", yr: 1915, x: 1300, face: -1, act: "aim" },
            { id: "of", k: "officer", side: "de", hat: "pickel", x: 820, face: -1 }
          ],
          beats: [
            { who: "nar", say: ["At dawn on 12 October 1915, Edith Cavell and Philippe Baucq were shot by a German firing squad at the Tir National rifle range in Brussels.",
              "12 Ekim 1915 şafağında Edith Cavell ve Philippe Baucq, Brüksel'deki Tir National atış alanında bir Alman idam mangası tarafından kurşuna dizildi."],
              cue: "+6 of:point:1.2 +8 flash:0.35 muzzle:930:620:0.6 muzzle:1080:620:0.6 muzzle:1230:620:0.6" },
            { who: "nar", say: ["Her death caused outrage around the world, and it was used widely in Allied propaganda and recruiting. Germany insisted that the trial had been lawful.",
              "Ölümü bütün dünyada öfke uyandırdı; İtilaf propagandasında ve asker toplamada yaygın olarak kullanıldı. Almanya ise yargılamanın hukuka uygun olduğunda ısrar etti."] },
            { who: "nar", say: ["The words she is said to have spoken the night before are carved on her memorial in London, near Trafalgar Square.",
              "Ölümünden önceki gece söylediği aktarılan sözler, bugün Londra'da Trafalgar Meydanı yakınındaki anıtına kazılıdır."] }
          ]
        }
      ]
    },
    {
      title: ["Hamilton Recalled", "Hamilton Geri Çağrılıyor"],
      when: ["October 1915", "Ekim 1915"],
      shots: [
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [760, 560], k1: 1.12 },
          where: ["Imbros · Hamilton's headquarters · October 1915", "İmroz · Hamilton'ın karargâhı · Ekim 1915"],
          o: { kind: "tent" },
          cast: [
            { id: "hamilton", k: "officer", side: "uk", hat: "peak", x: 560, face: 1, act: "read", paper: true },
            { id: "st", k: "officer", side: "uk", hat: "peak", x: 1040, face: -1, act: "attention" }
          ],
          beats: [
            { who: "nar", say: ["After the failure of August, criticism of the Gallipoli campaign grew. An Australian journalist, Keith Murdoch, wrote a scathing letter about it to his prime minister.",
              "Ağustos'taki başarısızlıktan sonra Gelibolu harekâtına yönelik eleştiriler büyüdü. Avustralyalı gazeteci Keith Murdoch, başbakanına harekâtı yerden yere vuran bir mektup yazdı."] },
            { who: "nar", say: ["The British war correspondent Ellis Ashmead-Bartlett also spoke out against the way the campaign was being run.",
              "İngiliz savaş muhabiri Ellis Ashmead-Bartlett de harekâtın yürütülüş biçimine açıkça karşı çıktı."] },
            { who: "nar", say: ["On 16 October Hamilton was recalled to London. He left the peninsula he had failed to conquer, and never held a field command again.",
              "16 Ekim'de Hamilton Londra'ya geri çağrıldı. Ele geçiremediği yarımadadan ayrıldı ve bir daha hiçbir sahra komutanlığı almadı."] }
          ]
        },
        {
          set: "sea", mood: "dusk", cam: "panL",
          where: ["Off Imbros · October 1915", "İmroz açıkları · Ekim 1915"],
          o: { coast: "cliffs" },
          cast: [{ id: "cr", k: "ship", ship: "cruiser", x: 1000, y: 720, s: 0.72, face: -1, move: [1000, 300, 0.05, 1] }],
          beats: [
            { who: "nar", say: ["His successor was General Sir Charles Monro, who came from the Western Front. He arrived at the end of October.",
              "Yerine Batı Cephesi'nden gelen General Sir Charles Monro atandı. Monro Ekim sonunda geldi."] }
          ]
        },
        {
          set: "beach", mood: "day", cam: { m: "push", at: [700, 640], k1: 1.1 },
          where: ["Arıburnu (Anzac Cove) · 30 October 1915", "Arıburnu (Anzak Koyu) · 30 Ekim 1915"],
          o: { sphinx: true, fire: false },
          cast: [
            { id: "monro", k: "officer", side: "uk", hat: "peak", x: 380, act: "walk", move: [300, 700, 0.05, 0.5] },
            { id: "birdwood", k: "officer", side: "uk", hat: "slouch", x: 220, act: "walk", move: [140, 560, 0.06, 0.52] },
            { id: "a1", k: "soldier", side: "au", yr: 1915, x: 1000, face: -1, act: "salute" }
          ],
          beats: [
            { who: "nar", say: ["Monro toured the three fronts, at Helles, Anzac and Suvla, in a single day. What he saw convinced him that the campaign could not succeed.",
              "Monro, Seddülbahir, Arıburnu ve Suvla'daki üç cepheyi tek bir günde dolaştı. Gördükleri, harekâtın başarılı olamayacağına onu ikna etti."] },
            { who: "nar", say: ["The troops were worn down by sickness, winter was coming, and German shells would soon reach the Ottomans by rail through Bulgaria.",
              "Askerler hastalıktan tükenmişti, kış yaklaşıyordu ve Alman mermileri yakında Bulgaristan üzerinden demiryoluyla Osmanlılara ulaşacaktı."] },
            { who: "nar", say: ["He recommended evacuating the whole peninsula. He warned that the withdrawal itself might cost a large part of the force.",
              "Bütün yarımadanın boşaltılmasını önerdi. Çekilmenin kendisinin de kuvvetlerin büyük bir kısmına mal olabileceği uyarısında bulundu."] }
          ]
        },
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [640, 560], k1: 1.12 },
          where: ["London · the War Office · November 1915", "Londra · Harbiye Nezareti · Kasım 1915"],
          o: { kind: "office", mapView: "dardanelles", outside: "city", city: "london", hour: 21 },
          cast: [
            { id: "kitchener", k: "officer", side: "uk", hat: "peak", mus: "walrus", x: 600, face: 1, act: "read", paper: true },
            { id: "aide", k: "clerk", x: 1040, face: -1 }
          ],
          beats: [
            { who: "nar", say: ["In London, Kitchener was dismayed by Monro's report. He decided to go to Gallipoli and see for himself.",
              "Londra'da Kitchener, Monro'nun raporu karşısında büyük bir hayal kırıklığına uğradı. Gelibolu'ya gidip durumu kendi gözleriyle görmeye karar verdi."] },
            { who: "nar", say: ["Kitchener also feared what a retreat would do to British prestige in Egypt and India, where Britain worried about the Ottoman call to holy war.",
              "Kitchener, bir geri çekilmenin, Britanya'nın Osmanlı cihat çağrısından çekindiği Mısır'da ve Hindistan'da İngiliz itibarına vereceği zarardan da korkuyordu."] },
            { who: "churchill", q: "doc", src: "Winston Churchill on Monro, The World Crisis, vol. II (1923), written years after the event",
              say: ["He came, he saw, he capitulated.", "Geldi, gördü, teslim oldu."] },
            { who: "nar", say: ["Churchill wrote that line years later, bitter at the end of the campaign he had championed. In fact Monro's advice would save many lives.",
              "Churchill bu satırı yıllar sonra, savunduğu harekâtın sona ermesinin acısıyla yazdı. Oysa Monro'nun önerisi pek çok hayat kurtaracaktı."] },
            { who: "nar", say: ["On the Ottoman side, the link with Germany through Serbia and Bulgaria was about to open, and the defenders prepared for a winter on the peninsula.",
              "Osmanlı tarafında Sırbistan ve Bulgaristan üzerinden Almanya'yla bağlantı açılmak üzereydi; savunucular yarımadada bir kışa hazırlanıyordu."] }
          ]
        }
      ]
    }
  ]
});

/* ======================= NOVEMBER 1915 ======================= */
GW.film("1915-11", {
  title: ["Ctesiphon", "Selman-ı Pak"],
  date: ["November 1915", "Kasım 1915"],
  mood: "desert",
  poster: [0, 1, 0.5],
  topics: [
    {
      title: ["Selman-ı Pak", "Selman-ı Pak"],
      when: ["22 to 25 November 1915", "22–25 Kasım 1915"],
      shots: [
        {
          set: "map", mood: "amber", cam: { m: "push", at: "ctesiphon", k1: 1.18 },
          o: { view: "kut", title: ["The road to Baghdad", "Bağdat yolu"], sub: ["November 1915", "Kasım 1915"],
            places: ["kut", "ctesiphon", "baghdad"],
            routes: [{ pts: ["kut", [32.75, 45.4], [33.0, 44.85], [33.07, 44.62]], side: "e", at: [0.25, 0.6], label: ["Townshend", "Townshend"] }],
            pins: [{ at: "ctesiphon", side: "c", t: 0.68, label: ["22–25 November", "22–25 Kasım"] }] },
          beats: [
            { who: "nar", say: ["In October the British government approved an advance on Baghdad. It hoped that a triumph in the East would make up for the failure at Gallipoli.",
              "Ekim'de İngiliz hükûmeti Bağdat'a ilerlemeyi onayladı. Doğu'da kazanılacak parlak bir zaferin Gelibolu'daki başarısızlığı telafi edeceğini umuyordu."] },
            { who: "nar", say: ["In November Townshend marched up the Tigris with a force weakened by sickness. At Selman-ı Pak, Nureddin Bey waited with a larger army behind strong trenches.",
              "Kasım'da Townshend hastalıkla zayıflamış kuvvetleriyle Dicle boyunca ilerledi. Selman-ı Pak'ta Nureddin Bey, sağlam siperlerin gerisinde daha kalabalık bir orduyla onu bekliyordu."] },
            { who: "nar", say: ["Selman-ı Pak is named after the tomb of Salman the Persian, a companion of the Prophet Muhammad. The British named the battle after nearby Ctesiphon, an ancient capital.",
              "Selman-ı Pak adını Hz. Muhammed'in sahabelerinden Selman-ı Farisi'nin türbesinden alır. İngilizler ise muharebeye, yakındaki antik başkent Ktesifon'un adını verdi."] }
          ]
        },
        {
          set: "desert", mood: "dawn", cam: { m: "panR", hand: 0.8 },
          where: ["Selman-ı Pak · 22 November 1915", "Selman-ı Pak · 22 Kasım 1915"],
          o: { palms: false },
          cast: [
            { id: "i1", k: "soldier", side: "in", yr: 1915, x: 100, act: "charge", move: [100, 780, 0.08, 0.5] },
            { id: "i2", k: "soldier", side: "in", yr: 1915, x: -80, act: "charge", move: [-80, 640, 0.1, 0.52] },
            { id: "u1", k: "soldier", side: "uk", yr: 1915, hat: "slouch", x: -240, act: "charge", move: [-240, 520, 0.12, 0.55] },
            { id: "t1", k: "soldier", side: "tr", yr: 1915, x: 1300, face: -1, act: "aim" },
            { id: "t2", k: "soldier", side: "tr", yr: 1915, x: 1450, face: -1, act: "aim" }
          ],
          beats: [
            { who: "nar", say: ["On 22 November Townshend attacked. His men took the first line of trenches, but the Ottoman defenders fell back to a second line and fought on.",
              "22 Kasım'da Townshend saldırdı. Askerleri ilk siper hattını aldı; ama Osmanlı savunucuları ikinci hatta çekilip çarpışmayı sürdürdü."],
              cue: "+2 muzzle:1240:640:0.7 +3 boom:760:740:1:0.95 i2:fall +5 muzzle:1390:640:0.7 +6 boom:560:760:0.9:0.95" },
            { who: "nar", say: ["The Ottoman trenches were deep and well sited. Above the battlefield towered the great brick arch of the ruined Sasanian palace of Ctesiphon.",
              "Osmanlı siperleri derin ve iyi yerleştirilmişti. Muharebe alanının üzerinde, yıkık Sasani sarayının dev tuğla kemeri yükseliyordu."] },
            { who: "nar", say: ["Fresh Ottoman divisions, among them veteran Anatolian troops, counter-attacked. For three days the two armies fought each other to exhaustion.",
              "Aralarında deneyimli Anadolu birliklerinin de bulunduğu taze Osmanlı tümenleri karşı taarruza geçti. Üç gün boyunca iki ordu birbirini tüketircesine çarpıştı."],
              cue: "+3 t1:charge:300 +3.4 t2:charge:420" }
          ]
        },
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [800, 560], k1: 1.12 },
          where: ["Ottoman headquarters at Selman-ı Pak", "Selman-ı Pak'ta Osmanlı karargâhı"],
          o: { kind: "tent" },
          cast: [
            { id: "nureddin", k: "officer", side: "tr", hat: "kalpak", x: 560, face: 1 },
            { id: "st", k: "officer", side: "tr", hat: "kalpak", x: 1040, face: -1, act: "salute" }
          ],
          beats: [
            { who: "nar", say: ["Command of the new Ottoman Sixth Army had passed to Field Marshal von der Goltz, but it was Nureddin who directed the battle on the ground.",
              "Yeni kurulan Osmanlı 6. Ordusu'nun komutası Mareşal von der Goltz'a geçmişti; ama muharebeyi sahada yöneten Nureddin'di."],
              cue: "+4 nureddin:point:1.5" },
            { who: "nar", say: ["Both sides lost heavily. Townshend lost about a third of his men. On 25 November, with no reserves left, he ordered a retreat.",
              "İki taraf da ağır kayıp verdi. Townshend askerlerinin yaklaşık üçte birini yitirdi. 25 Kasım'da, hiç yedeği kalmayınca geri çekilme emri verdi."] }
          ]
        },
        {
          set: "river", mood: "dusk", cam: "panL",
          where: ["The Tigris · the retreat to Kut, late November 1915", "Dicle · Kût'e geri çekiliş, Kasım 1915 sonu"],
          o: { trees: "palm" },
          cast: [
            { id: "st1", k: "ship", ship: "steamer", x: 1200, y: 704, s: 0.6, face: -1, move: [1300, 500, 0, 1] },
            { id: "bg1", k: "ship", ship: "barge", x: 1500, y: 716, s: 0.7, face: -1, move: [1600, 800, 0, 1] },
            { id: "w1", k: "soldier", side: "in", yr: 1915, rifle: false, x: 1100, face: -1, act: "limp", move: [1200, 600, 0.05, 1] },
            { id: "w2", k: "soldier", side: "uk", yr: 1915, hat: "slouch", x: 1300, face: -1, act: "limp", move: [1400, 800, 0.05, 1] }
          ],
          beats: [
            { who: "nar", say: ["The retreat to Kut took more than a week. The wounded lay crammed on open barges, with little food, water or medical care.",
              "Kût'e geri çekilme bir haftadan uzun sürdü. Yaralılar açık mavnalara tıkış tıkış yığıldı; yiyecek, su ve tıbbi bakım yok denecek kadar azdı."] },
            { who: "nar", say: ["Ottoman troops and Arab horsemen harried the column all the way. On 3 December Townshend's exhausted division reached Kut.",
              "Osmanlı birlikleri ve Arap atlıları kolu yol boyunca taciz etti. Townshend'in bitkin tümeni 3 Aralık'ta Kût'e ulaştı."] },
            { who: "nar", say: ["In Constantinople the news was welcomed as a victory. The British advance on Baghdad had been stopped.",
              "İstanbul'da haber bir zafer olarak karşılandı. İngilizlerin Bağdat'a yönelik ilerleyişi durdurulmuştu."] }
          ]
        }
      ]
    },
    {
      title: ["The Serbian Retreat", "Sırp Geri Çekilmesi"],
      when: ["November 1915 to early 1916", "Kasım 1915 – 1916 başı"],
      shots: [
        {
          set: "map", mood: "amber", cam: { m: "push", at: "scutari", k1: 1.14 },
          o: { view: "balkans", title: ["The retreat to the sea", "Denize doğru geri çekilme"], sub: ["Winter 1915–16", "1915–16 kışı"],
            places: ["belgrade", "nis", "scutari", "durazzo", "cetinje", "corfu"],
            routes: [{ pts: [[42.66, 21.16], [42.21, 20.74], [42.1, 20.0], "scutari"], side: "e", at: [0.3, 0.65], ship: false },
              { pts: [[42.66, 21.16], [42.4, 20.3], [41.8, 19.9], "durazzo"], side: "e", at: [0.35, 0.7], ship: false },
              { pts: ["durazzo", [40.6, 19.3], "corfu"], side: "e", at: [0.72, 0.95], label: ["To Corfu", "Korfu'ya"] }],
            rings: [{ at: [42.66, 21.16], t: 0.1, r: 34 }] },
          beats: [
            { who: "nar", say: ["By late November the Serbian army and government were trapped on the plain of Kosovo. Enemy armies were closing in from the north, the east and the south.",
              "Kasım sonunda Sırp ordusu ve hükûmeti Kosova Ovası'nda kıstırılmıştı. Düşman orduları kuzeyden, doğudan ve güneyden yaklaşıyordu."] },
            { who: "nar", say: ["Rather than surrender, they chose to retreat west, in winter, across the mountains of Montenegro and Albania to the Adriatic coast.",
              "Teslim olmak yerine, kışın ortasında Karadağ ve Arnavutluk dağlarını aşarak batıya, Adriyatik kıyısına çekilmeyi seçtiler."] },
            { who: "nar", say: ["Montenegro, Serbia's small ally, held out a few weeks longer. In January 1916 it too would be overrun.",
              "Sırbistan'ın küçük müttefiki Karadağ birkaç hafta daha direndi. Ocak 1916'da o da istila edilecekti."] }
          ]
        },
        {
          set: "mountain", mood: "snow", fx: "snow", cam: "panR",
          where: ["The mountains of Albania · December 1915", "Arnavutluk dağları · Aralık 1915"],
          o: { snow: true, column: true, n: 24, period: 130000 },
          cast: [
            { id: "cart1", k: "cart", x: 200, y: 800, s: 1.05, depth: 0.95, move: [120, 620, 0, 1] },
            { id: "peterSerbia", k: "officer", side: "rs", hat: "cap", mus: "walrus", cane: true, x: 780, act: "limp", move: [700, 1000, 0.05, 1] },
            { id: "rs1", k: "soldier", side: "rs", yr: 1915, x: 1050, act: "limp", move: [980, 1300, 0.05, 1] }
          ],
          beats: [
            { who: "nar", say: ["Old King Peter went with his soldiers, riding in an ox-cart. Field Marshal Putnik, too ill to walk, was carried in a closed chair.",
              "Yaşlı Kral Petar askerleriyle birlikte bir öküz arabasında yol aldı. Yürüyemeyecek kadar hasta olan Mareşal Putnik ise kapalı bir tahtırevanla taşındı."] },
            { who: "nar", say: ["Soldiers, civilians, schoolboys and thousands of Austro-Hungarian prisoners struggled along narrow paths through snow and ice.",
              "Askerler, siviller, okul çağındaki çocuklar ve binlerce Avusturya-Macaristan esiri, kar ve buz içinde dar patikalarda ilerlemeye çalıştı."] },
            { who: "nar", say: ["Tens of thousands died of cold, hunger and disease, or in attacks along the way. Serbs remember the march as the 'Albanian Golgotha'.",
              "On binlercesi soğuktan, açlıktan, hastalıktan ya da yolda uğradıkları saldırılarda öldü. Sırplar bu yürüyüşü 'Arnavutluk Golgotası' olarak anar."] }
          ]
        },
        {
          set: "road", mood: "snow", fx: "snow", cam: "panR",
          where: ["Towards the Adriatic · December 1915", "Adriyatik'e doğru · Aralık 1915"],
          o: { snow: true, n: 26, rifles: false, hills: true },
          cast: [
            { id: "w1", k: "woman", x: 360, act: "limp", move: [300, 800, 0, 1] },
            { id: "c1", k: "child", x: 460, act: "walk", move: [400, 900, 0, 1] },
            { id: "rs2", k: "soldier", side: "rs", yr: 1915, x: 180, act: "limp", move: [100, 620, 0, 1] }
          ],
          beats: [
            { who: "nar", say: ["In the Albanian mountains some armed local bands attacked the columns. Memories of the Serbian army's harsh conduct in Albania during the Balkan Wars were still fresh.",
              "Arnavutluk dağlarında bazı yerel silahlı gruplar kollara saldırdı. Sırp ordusunun Balkan Savaşları sırasında Arnavutluk'taki sert davranışlarının hatırası hâlâ tazeydi."] },
            { who: "nar", say: ["Those who reached the coast, at Scutari, Durazzo and San Giovanni di Medua, found little food waiting. Many more died on the shore.",
              "İşkodra'ya, Dıraç'a ve San Giovanni di Medua'ya ulaşanlar orada da pek yiyecek bulamadı. Daha pek çoğu kıyıda can verdi."] }
          ]
        },
        {
          set: "sea", mood: "storm", cam: "panL",
          where: ["The Adriatic · early 1916", "Adriyatik · 1916 başı"],
          o: { coast: "left", clouds: 10 },
          cast: [
            { id: "tp1", k: "ship", ship: "steamer", x: 900, y: 690, s: 0.55, face: -1 },
            { id: "tp2", k: "ship", ship: "liner", x: 1300, y: 660, s: 0.4, face: -1 },
            { id: "bt", k: "boat", x: 500, y: 786, s: 0.95, men: 6, move: [420, 820, 0.1, 0.8] }
          ],
          beats: [
            { who: "nar", say: ["In the first months of 1916, French, Italian and British ships carried the survivors to the Greek island of Corfu.",
              "1916'nın ilk aylarında Fransız, İtalyan ve İngiliz gemileri sağ kalanları Yunanistan'ın Korfu Adası'na taşıdı."] },
            { who: "nar", say: ["There, and in hospitals in Tunisia, thousands more died of exhaustion. Those who recovered went back to fight on the Salonika front.",
              "Orada ve Tunus'taki hastanelerde binlercesi daha bitkinlikten öldü. İyileşenler Selanik cephesinde yeniden savaşmaya döndü."] },
            { who: "nar", say: ["The retreat of 1915 remains one of the most painful memories in Serbian history. A Serbian mausoleum on the islet of Vido, off Corfu, keeps it alive.",
              "1915 geri çekilmesi Sırp tarihinin en acı hatıralarından biridir. Korfu açıklarındaki Vido adacığında bulunan Sırp anıt mezarı bu hatırayı yaşatır."] }
          ]
        }
      ]
    },
    {
      title: ["Kitchener and the Blizzard", "Kitchener ve Tipi"],
      when: ["November 1915", "Kasım 1915"],
      shots: [
        {
          set: "beach", mood: "day", cam: { m: "push", at: [700, 640], k1: 1.1 },
          where: ["Arıburnu (Anzac Cove) · 13 November 1915", "Arıburnu (Anzak Koyu) · 13 Kasım 1915"],
          o: { sphinx: true, fire: false },
          cast: [
            { id: "kitchener", k: "officer", side: "uk", hat: "peak", mus: "walrus", x: 400, act: "walk", move: [300, 720, 0.05, 0.55] },
            { id: "birdwood", k: "officer", side: "uk", hat: "slouch", x: 240, act: "walk", move: [140, 560, 0.06, 0.57] },
            { id: "a1", k: "soldier", side: "au", yr: 1915, x: 980, face: -1 },
            { id: "a2", k: "soldier", side: "au", yr: 1915, hat: "slouch", x: 1150, face: -1 }
          ],
          beats: [
            { who: "nar", say: ["In mid-November Lord Kitchener himself arrived at Gallipoli. He toured the beaches and climbed up to the front lines at Anzac.",
              "Kasım ortasında Lord Kitchener bizzat Gelibolu'ya geldi. Sahilleri dolaştı ve Arıburnu'nda ön hatlara kadar tırmandı."] },
            { who: "nar", say: ["Soldiers who knew his face from the recruiting posters crowded round to see the famous field marshal in person.",
              "Onu asker toplama afişlerinden tanıyan askerler, ünlü mareşali yakından görmek için etrafına toplandı."],
              cue: "+2 a1:cheer a2:wave" },
            { who: "nar", say: ["The steep ridges and the narrow beaches shocked him. He saw how little ground had been won, and at what cost.",
              "Sarp sırtlar ve dar sahiller onu sarstı. Ne kadar az toprak kazanıldığını ve bunun bedelini gördü."] }
          ]
        },
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [800, 560], k1: 1.12 },
          where: ["Mudros · November 1915", "Mondros · Kasım 1915"],
          o: { kind: "tent" },
          cast: [
            { id: "kitchener", k: "officer", side: "uk", hat: "peak", mus: "walrus", x: 560, face: 1 },
            { id: "monro", k: "officer", side: "uk", hat: "peak", x: 1000, face: -1 },
            { id: "birdwood", k: "officer", side: "uk", hat: "slouch", x: 1180, face: -1 }
          ],
          beats: [
            { who: "nar", say: ["Kitchener came round to Monro's view. He recommended giving up Anzac and Suvla, while keeping Helles for the time being.",
              "Kitchener de Monro'nun görüşüne yaklaştı. Arıburnu ile Suvla'nın bırakılmasını, Seddülbahir'in ise şimdilik tutulmasını önerdi."],
              cue: "+3 kitchener:point:1.5" },
            { who: "nar", say: ["In London the government hesitated for weeks. Many still hoped to find some way of avoiding the humiliation of a retreat.",
              "Londra'da hükûmet haftalarca tereddüt etti. Pek çoğu, bir geri çekilmenin utancından kaçınmanın bir yolunu hâlâ umuyordu."] }
          ]
        },
        {
          set: "trench", mood: "storm", fx: "rain", cam: { m: "push", k1: 1.1, hand: 0.4 },
          where: ["Suvla · 26 November 1915", "Suvla · 26 Kasım 1915"],
          o: { water: true, flares: 0 },
          cast: [
            { id: "b1", k: "soldier", side: "uk", yr: 1915, x: 440, face: 1, act: "crouch" },
            { id: "b2", k: "soldier", side: "uk", yr: 1915, x: 700, face: -1, act: "limp", move: [760, 560, 0.2, 0.8] },
            { id: "b3", k: "soldier", side: "uk", yr: 1915, x: 980, face: 1, act: "stand" }
          ],
          cue: "flash:0.3",
          beats: [
            { who: "nar", say: ["Then, on 26 November, the weather broke. A violent thunderstorm flooded the trenches, above all at Suvla, where water poured down the gullies.",
              "Sonra 26 Kasım'da hava bozdu. Şiddetli bir fırtına siperleri su bastı; en çok da suların derelerden aşağı boşaldığı Suvla'da."],
              cue: "+3 flash:0.4 +7 flash:0.3" },
            { who: "nar", say: ["Men drowned in their trenches, and the bodies of the dead were washed down into the lines. Both sides were forced out onto higher ground.",
              "Askerler siperlerinde boğuldu; ölülerin cesetleri sularla hatlara sürüklendi. İki taraf da daha yüksek yerlere çıkmak zorunda kaldı."] }
          ]
        },
        {
          set: "trench", mood: "snow", fx: "snow", cam: { m: "push", k1: 1.1 },
          where: ["Suvla · 27 and 28 November 1915", "Suvla · 27–28 Kasım 1915"],
          o: { flares: 0 },
          cast: [
            { id: "b1", k: "soldier", side: "uk", yr: 1915, x: 480, face: 1, act: "crouch" },
            { id: "b2", k: "soldier", side: "uk", yr: 1915, x: 760, face: -1, act: "sit" }
          ],
          beats: [
            { who: "nar", say: ["The rain turned to snow, and then to hard frost. For two days a blizzard swept the peninsula, and men froze to death at their posts.",
              "Yağmur kara, ardından sert bir ayaza döndü. İki gün boyunca yarımadayı tipi kasıp kavurdu; askerler nöbet yerlerinde donarak öldü."] },
            { who: "nar", say: ["The British lost hundreds of men to drowning and cold, and thousands more had to be evacuated with frostbite.",
              "İngilizler boğulma ve soğuk yüzünden yüzlerce asker kaybetti; binlercesi de donma nedeniyle tahliye edilmek zorunda kaldı."] }
          ]
        },
        {
          set: "trench", mood: "snow", fx: "snow", cam: { m: "pull", k0: 1.12 },
          where: ["An Ottoman trench at Anafartalar · November 1915", "Anafartalar'da bir Osmanlı siperi · Kasım 1915"],
          o: { flares: 0, ladders: false },
          cast: [
            { id: "t1", k: "soldier", side: "tr", yr: 1915, x: 460, face: 1, act: "crouch" },
            { id: "t2", k: "soldier", side: "tr", yr: 1915, x: 720, face: 1, act: "sit" },
            { id: "t3", k: "soldier", side: "tr", yr: 1915, x: 980, face: -1, act: "limp", move: [1040, 880, 0.2, 0.8] }
          ],
          beats: [
            { who: "nar", say: ["Ottoman soldiers, many of them in thin uniforms and worn-out boots, suffered just as badly in their own flooded and frozen trenches.",
              "Pek çoğunun üniforması ince, postalları yıpranmış olan Osmanlı askerleri de kendi su basmış ve donmuş siperlerinde en az onlar kadar acı çekti."] },
            { who: "nar", say: ["For many in London, the storm settled the argument: the Allied troops could not spend the winter in those exposed trenches.",
              "Fırtına, Londra'daki pek çok kişi için tartışmayı bitirdi: İtilaf askerleri o korunaksız siperlerde kışı geçiremezdi."] }
          ]
        }
      ]
    }
  ]
});

/* ======================= DECEMBER 1915 ======================= */
GW.film("1915-12", {
  title: ["Kut and the Evacuation", "Kût ve Tahliye"],
  date: ["December 1915", "Aralık 1915"],
  mood: "night",
  poster: [1, 2, 0.5],
  topics: [
    {
      title: ["The Siege of Kut Begins", "Kût Kuşatması Başlıyor"],
      when: ["3 to 25 December 1915", "3–25 Aralık 1915"],
      shots: [
        {
          set: "map", mood: "amber", cam: { m: "push", at: "kut", k1: 1.2 },
          o: { view: "kut", title: ["Kut al-Amara", "Kût'ül-Amâre"], sub: ["The siege begins, 7 December 1915", "Kuşatma başlıyor, 7 Aralık 1915"],
            places: ["kut", "ctesiphon", "baghdad", "basra"], stamp: ["Besieged", "Kuşatma altında"],
            fronts: [{ pts: [[32.6, 45.7], [32.64, 45.83], [32.6, 45.96]], side: "c", at: [0.3, 0.5], w: 5 }],
            rings: [{ at: "kut", t: 0.2, r: 36 }],
            notes: [{ at: "kut", t: 0.55, text: ["7 December 1915", "7 Aralık 1915"], dx: 40, dy: 70 }] },
          beats: [
            { who: "nar", say: ["On 3 December Townshend's division reached Kut al-Amara. He decided to stand there, in a loop of the Tigris, and wait for relief.",
              "3 Aralık'ta Townshend'in tümeni Kût'ül-Amâre'ye ulaştı. Townshend, Dicle'nin bir kıvrımındaki bu kasabada durup yardım beklemeye karar verdi."] },
            { who: "nar", say: ["On 7 December Ottoman troops closed the ring around the town. The siege of Kut had begun. It would last almost five months.",
              "7 Aralık'ta Osmanlı birlikleri kasabanın çevresindeki çemberi kapattı. Kût kuşatması başlamıştı ve yaklaşık beş ay sürecekti."] },
            { who: "nar", say: ["Downstream, a British relief force under General Fenton Aylmer began to gather. Its first attempts to break through would come in January 1916.",
              "Nehrin aşağısında General Fenton Aylmer komutasındaki bir İngiliz kurtarma kuvveti toplanmaya başladı. İlk yarma denemeleri Ocak 1916'da gelecekti."] }
          ]
        },
        {
          set: "river", mood: "dusk", cam: { m: "push", at: [800, 640], k1: 1.1 },
          where: ["Kut al-Amara · December 1915", "Kût'ül-Amâre · Aralık 1915"],
          o: { town: "kut", trees: "palm" },
          cast: [
            { id: "st1", k: "ship", ship: "steamer", x: 1150, y: 702, s: 0.55, face: -1 },
            { id: "s1", k: "soldier", side: "in", yr: 1915, x: 420, face: 1, act: "crouch" },
            { id: "s2", k: "soldier", side: "uk", yr: 1915, hat: "slouch", x: 640, face: 1, act: "kneel" },
            { id: "ar1", k: "arab", rifle: false, x: 960, face: -1 },
            { id: "ar2", k: "woman", hat: "bare", col: "#2e2622", x: 1100, face: -1 }
          ],
          beats: [
            { who: "nar", say: ["Inside were more than ten thousand British and Indian soldiers, thousands of Indian camp followers, and the Arab people of the town.",
              "İçeride on binden fazla İngiliz ve Hint askeri, binlerce Hintli yardımcı ve kasabanın Arap halkı vardı."] },
            { who: "nar", say: ["The garrison dug trenches across the neck of the river loop and waited. Townshend expected to be relieved within weeks.",
              "Garnizon nehir kıvrımının boynu boyunca siperler kazdı ve beklemeye koyuldu. Townshend birkaç hafta içinde kurtarılacağını umuyordu."] },
            { who: "nar", say: ["He kept the townspeople inside rather than sending them away. They would share the hunger and disease of the siege.",
              "Kasaba halkını dışarı göndermek yerine içeride tuttu. Onlar da kuşatmanın açlığını ve salgınlarını paylaşacaktı."] }
          ]
        },
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [800, 560], k1: 1.12 },
          where: ["The Sixth Army before Kut · December 1915", "Kût önlerinde 6. Ordu · Aralık 1915"],
          o: { kind: "tent" },
          cast: [
            { id: "goltz", k: "officer", side: "de", hat: "kalpak", mus: "walrus", glasses: true, x: 560, face: 1 },
            { id: "nureddin", k: "officer", side: "tr", hat: "kalpak", x: 1040, face: -1 }
          ],
          beats: [
            { who: "nar", say: ["Field Marshal von der Goltz arrived to direct the Sixth Army. The Ottoman commanders first tried to take the town by storm.",
              "Mareşal von der Goltz 6. Ordu'yu yönetmek üzere geldi. Osmanlı komutanları önce kasabayı hücumla almayı denedi."],
              cue: "+4 goltz:point:1.5" },
            { who: "nar", say: ["Ottoman troops also dug in further down the Tigris, to block the British relief force that was gathering near the Gulf.",
              "Osmanlı birlikleri ayrıca körfez yakınlarında toplanan İngiliz kurtarma kuvvetini durdurmak için Dicle boyunca daha aşağıda da mevzilendi."] },
            { who: "nar", say: ["The besiegers faced hardships of their own: long supply lines, winter rain and mud, and disease in the camps. Von der Goltz himself would die of illness in Baghdad in April 1916.",
              "Kuşatanların da kendi sıkıntıları vardı: uzun ikmal hatları, kış yağmurları, çamur ve ordugâhlardaki salgınlar. Von der Goltz da Nisan 1916'da Bağdat'ta hastalıktan ölecekti."] }
          ]
        },
        {
          set: "desert", mood: "night", cam: { m: "panL", hand: 0.8 },
          where: ["The fort at Kut · night of 24 December 1915", "Kût'teki kale · 24 Aralık 1915 gecesi"],
          o: { palms: true },
          cast: [
            { id: "t1", k: "soldier", side: "tr", yr: 1915, x: 1500, face: -1, act: "charge", move: [1500, 700, 0.08, 0.5] },
            { id: "t2", k: "soldier", side: "tr", yr: 1915, x: 1660, face: -1, act: "charge", move: [1660, 860, 0.1, 0.52] },
            { id: "t3", k: "soldier", side: "tr", yr: 1915, x: 1820, face: -1, act: "charge", move: [1820, 1000, 0.12, 0.55] }
          ],
          beats: [
            { who: "nar", say: ["On the night of 24 December Ottoman troops stormed the old fort at the corner of the British lines. Some broke in before they were driven out again.",
              "24 Aralık gecesi Osmanlı askerleri İngiliz hatlarının köşesindeki eski kaleye hücum etti. Bir kısmı içeri girmeyi başardı, ama yeniden dışarı atıldı."],
              cue: "+2 muzzle:260:650:0.8 +3 muzzle:360:660:0.8 +4 boom:760:740:1:0.9 +5 t2:fall +6 muzzle:260:650:0.8 +7 boom:1000:730:0.9:0.9" },
            { who: "nar", say: ["The assault cost the attackers dearly, and it was not repeated. From now on the Ottomans would try to starve the garrison into surrender.",
              "Hücum saldıranlara pahalıya mal oldu ve tekrarlanmadı. Bundan sonra Osmanlılar garnizonu açlıkla teslim almaya çalışacaktı."],
              cue: "+2 t3:fall" },
            { who: "nar", say: ["The siege would end on 29 April 1916, 144 days after it began, with one of the largest surrenders in British history.",
              "Kuşatma, başlamasından 144 gün sonra, 29 Nisan 1916'da, İngiliz tarihinin en büyük teslimiyetlerinden biriyle sona erecekti."] }
          ]
        }
      ]
    },
    {
      title: ["The Silent Evacuation", "Sessiz Tahliye"],
      when: ["7 to 20 December 1915", "7–20 Aralık 1915"],
      shots: [
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [760, 560], k1: 1.1 },
          where: ["London · the Cabinet · 7 December 1915", "Londra · Kabine · 7 Aralık 1915"],
          o: { kind: "club", props: [{ k: "table", x: 780, w: 460, cloth: true, papers: true, front: true }] },
          cast: [
            { id: "asquith", k: "minister", side: "uk", x: 560, face: 1, act: "sit" },
            { id: "kitchener", k: "officer", side: "uk", hat: "peak", mus: "walrus", x: 1040, face: -1 },
            { id: "m2", k: "minister", side: "uk", x: 1220, face: -1 }
          ],
          beats: [
            { who: "nar", say: ["On 7 December the British government decided to evacuate Anzac and Suvla. Helles would be held for a few weeks more.",
              "7 Aralık'ta İngiliz hükûmeti Arıburnu ile Suvla'nın boşaltılmasına karar verdi. Seddülbahir birkaç hafta daha tutulacaktı."] },
            { who: "nar", say: ["Monro had warned that a withdrawal under fire might cost a large part of the force. The planners had to deceive the enemy completely.",
              "Monro, ateş altında yapılacak bir çekilmenin kuvvetlerin büyük bir kısmına mal olabileceği uyarısında bulunmuştu. Planlamacılar düşmanı tamamen aldatmak zorundaydı."] }
          ]
        },
        {
          set: "trench", mood: "night", cam: { m: "push", k1: 1.12 },
          where: ["Arıburnu · the last nights", "Arıburnu · son geceler"],
          o: { flares: 1 },
          cast: [
            { id: "a1", k: "soldier", side: "au", yr: 1915, x: 520, face: 1, act: "kneel" },
            { id: "a2", k: "soldier", side: "au", yr: 1915, hat: "slouch", x: 820, face: -1, act: "walk", move: [820, -100, 0.4, 0.95] },
            { id: "a3", k: "soldier", side: "au", yr: 1915, x: 1000, face: -1, act: "walk", move: [1000, -60, 0.45, 1] }
          ],
          beats: [
            { who: "nar", say: ["For days the troops kept up their normal routine by day and slipped away by night. Long silences were ordered, so the Ottomans would grow used to the quiet.",
              "Askerler günlerce gündüzleri olağan düzeni sürdürdü, geceleri ise sessizce ayrıldı. Osmanlılar sessizliğe alışsın diye uzun süre ateş kesildi."] },
            { who: "nar", say: ["A few rifles were rigged to fire on their own after the last men had gone, using water dripping into a tin. How much they mattered is debated.",
              "Son askerler gittikten sonra kendi kendine ateş etsin diye birkaç tüfeğe, bir tenekeye damlayan suyla çalışan düzenekler kuruldu. Ne kadar işe yaradıkları tartışmalıdır."] }
          ]
        },
        {
          set: "beach", mood: "night", cam: { m: "panR" },
          where: ["Anzac Cove · the night of 19 to 20 December 1915", "Arıburnu · 19'u 20 Aralık 1915'e bağlayan gece"],
          o: { sphinx: true, fire: false },
          cast: [
            { id: "bt1", k: "boat", x: 300, y: 794, s: 0.95, men: 6, row: false, move: [300, -300, 0.5, 0.95] },
            { id: "bt2", k: "boat", x: 620, y: 798, s: 1.0, men: 5, row: false },
            { id: "s1", k: "soldier", side: "au", yr: 1915, x: 1200, face: -1, act: "walk", move: [1300, 700, 0.05, 0.5] },
            { id: "s2", k: "soldier", side: "au", yr: 1915, hat: "slouch", x: 1350, face: -1, act: "walk", move: [1450, 820, 0.07, 0.52] }
          ],
          beats: [
            { who: "nar", say: ["On the nights of 18 and 19 December the last troops filed down to the beaches in silence, their boots wrapped in sacking, and were taken off by boat.",
              "18 ve 19 Aralık gecelerinde son askerler, postallarına çuval bezi sarılmış hâlde sessizce sahillere indi ve teknelerle gemilere taşındı."] },
            { who: "nar", say: ["By dawn on 20 December Anzac and Suvla were empty. Tens of thousands of men had been taken off with almost no losses.",
              "20 Aralık şafağında Arıburnu ve Suvla boşalmıştı. On binlerce asker neredeyse hiç kayıp vermeden gemilere alınmıştı."] }
          ]
        },
        {
          set: "sea", mood: "night", cam: { m: "pull", k0: 1.12 },
          where: ["Off Suvla Bay · before dawn, 20 December 1915", "Suvla Koyu açıkları · 20 Aralık 1915, şafaktan önce"],
          o: { coast: "cliffs" },
          cast: [
            { id: "tp1", k: "ship", ship: "steamer", x: 700, y: 700, s: 0.6, face: -1, move: [700, 200, 0.1, 1] },
            { id: "tp2", k: "ship", ship: "cruiser", x: 1150, y: 680, s: 0.5, face: -1, move: [1150, 700, 0.2, 1] }
          ],
          beats: [
            { who: "nar", say: ["As the last boats pulled away, mines were exploded under the Ottoman lines at The Nek, and piles of stores left behind on the beaches were set on fire.",
              "Son tekneler uzaklaşırken Nek'teki Osmanlı hatlarının altında mayınlar patlatıldı; sahillerde bırakılan erzak yığınları da ateşe verildi."],
              cue: "+3 boom:980:520:1.2:0.25 flash:0.3 +6 boom:420:540:0.9:0.25 +8 boom:1300:530:0.8:0.25" }
          ]
        },
        {
          set: "trench", mood: "dawn", cam: { m: "panR" },
          where: ["The empty Anzac trenches · 20 December 1915", "Boşalan Anzak siperleri · 20 Aralık 1915"],
          o: { flares: 0 },
          cast: [
            { id: "t1", k: "soldier", side: "tr", yr: 1915, x: 200, act: "walk", move: [120, 700, 0.1, 0.7] },
            { id: "t2", k: "soldier", side: "tr", yr: 1915, x: 60, act: "walk", move: [-40, 520, 0.14, 0.72] },
            { id: "t3", k: "officer", side: "tr", hat: "kalpak", x: 1050, face: -1, act: "look", binoc: true }
          ],
          beats: [
            { who: "nar", say: ["At first light Ottoman soldiers crept forward and found the enemy trenches empty. Whether they had noticed the withdrawal in time is still debated.",
              "Gün ağarırken Osmanlı askerleri ileri süzüldü ve düşman siperlerini boş buldu. Çekilmeyi zamanında fark edip etmedikleri bugün de tartışılır."] },
            { who: "nar", say: ["They found huge quantities of food, equipment and ammunition left behind, and the graves of thousands of Allied soldiers.",
              "Geride bırakılmış büyük miktarda yiyecek, teçhizat ve cephane buldular; bir de binlerce İtilaf askerinin mezarını."] },
            { who: "nar", say: ["Helles would be evacuated in the same way on 8 and 9 January 1916. The Gallipoli campaign, so costly to both sides, was nearly over.",
              "Seddülbahir de 8–9 Ocak 1916'da aynı biçimde boşaltılacaktı. İki tarafa da çok pahalıya mal olan Gelibolu harekâtı sona ermek üzereydi."] }
          ]
        }
      ]
    },
    {
      title: ["Haig and Chantilly", "Haig ve Chantilly"],
      when: ["December 1915", "Aralık 1915"],
      shots: [
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [800, 560], k1: 1.1 },
          where: ["The château of Chantilly · 6 to 8 December 1915", "Chantilly Şatosu · 6–8 Aralık 1915"],
          o: { kind: "palace", windows: 3, outside: "trees", props: [{ k: "table", x: 800, w: 560, cloth: true, papers: true, front: true }] },
          cast: [
            { id: "joffre", k: "officer", side: "fr", hat: "kepi", mus: "walrus", x: 800, face: 1 },
            { id: "uk1", k: "officer", side: "uk", hat: "peak", x: 520, face: 1 },
            { id: "it1", k: "officer", side: "it", hat: "peak", x: 1080, face: -1 },
            { id: "ru1", k: "officer", side: "ru", x: 1260, face: -1 }
          ],
          beats: [
            { who: "nar", say: ["From 6 to 8 December the Allied commanders met at French headquarters in the château of Chantilly, north of Paris.",
              "6–8 Aralık'ta İtilaf komutanları, Paris'in kuzeyindeki Chantilly Şatosu'nda, Fransız başkomutanlık karargâhında toplandı."] },
            { who: "nar", say: ["Under General Joseph Joffre they agreed to attack on all the main fronts at the same time in 1916, so that the Central Powers could not shift troops between them.",
              "General Joseph Joffre'nin başkanlığında, İttifak Devletleri birliklerini cepheler arasında kaydıramasın diye, 1916'da bütün ana cephelerde aynı anda saldırmaya karar verdiler."],
              cue: "+4 joffre:point:1.5" },
            { who: "nar", say: ["The plan would lead to the Somme, to Brusilov's offensive in Russia and to new battles on the Isonzo. But Germany would strike first, at Verdun.",
              "Bu plan Somme'a, Rusya'da Brusilov taarruzuna ve Isonzo'da yeni muharebelere yol açacaktı. Ama ilk darbeyi Almanya Verdun'da vuracaktı."] }
          ]
        },
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [760, 560], k1: 1.12 },
          where: ["British GHQ, Saint-Omer · December 1915", "İngiliz başkarargâhı, Saint-Omer · Aralık 1915"],
          o: { kind: "office", mapView: "west", outside: "trees", hour: 12 },
          cast: [
            { id: "french", k: "officer", side: "uk", hat: "peak", mus: "walrus", x: 560, face: 1 },
            { id: "haig", k: "officer", side: "uk", hat: "peak", mus: "brush", x: 1040, face: -1, act: "attention" }
          ],
          beats: [
            { who: "nar", say: ["The British commander in France, Sir John French, was blamed for the failure at Loos and had lost the government's trust.",
              "Fransa'daki İngiliz komutanı Sir John French, Loos'taki başarısızlıktan sorumlu tutuldu ve hükûmetin güvenini yitirdi."] },
            { who: "nar", say: ["In mid-December he was made to resign. On 19 December General Sir Douglas Haig took command of the British armies in France and Flanders.",
              "Aralık ortasında istifaya zorlandı. 19 Aralık'ta General Sir Douglas Haig, Fransa ve Flandre'daki İngiliz ordularının komutasını devraldı."],
              cue: "+5 haig:salute +6 french:salute" },
            { who: "nar", say: ["In London, General Sir William Robertson became Chief of the Imperial General Staff, with wide powers to direct the war.",
              "Londra'da General Sir William Robertson, savaşı yönetmek için geniş yetkilerle İmparatorluk Genelkurmay Başkanı oldu."] },
            { who: "nar", say: ["In Britain, volunteers were no longer enough to fill the ranks. A law bringing in conscription was being prepared, and would pass in the new year.",
              "Britanya'da gönüllüler artık safları doldurmaya yetmiyordu. Zorunlu askerliği getiren bir yasa hazırlanıyordu; yasa yeni yılda çıkacaktı."] }
          ]
        },
        {
          set: "map", mood: "amber", cam: { m: "pull", k0: 1.1 },
          o: { view: "europe", title: ["Europe at the end of 1915", "1915 sonunda Avrupa"], sub: ["The fronts in December", "Aralık'ta cepheler"],
            places: ["paris", "berlin", "vienna", "istanbul", "salonika", "riga"], stamp: ["December 1915", "Aralık 1915"],
            fronts: [{ key: "wf1914", side: "c", at: [0.02, 0.2], w: 4 }, { key: "ef1915", side: "e", at: [0.08, 0.26], w: 4 },
              { key: "it1915", side: "c", at: [0.14, 0.3], w: 4 }, { key: "macedonia", side: "e", at: [0.2, 0.36], w: 4 }],
            pins: [{ at: "gelibolu", side: "e", t: 0.42, label: ["Gallipoli", "Gelibolu"] }, { at: "belgrade", side: "c", t: 0.5, label: ["Serbia overrun", "Sırbistan işgal altında"] }] },
          beats: [
            { who: "nar", say: ["So 1915 ended. In the West the lines had hardly moved, despite a year of offensives. In the East, Russia had lost Poland but survived.",
              "1915 böyle bitti. Batı'da bir yıl süren taarruzlara rağmen hatlar neredeyse kımıldamamıştı. Doğu'da Rusya Polonya'yı kaybetmiş, ama ayakta kalmıştı."] },
            { who: "nar", say: ["Serbia had been overrun, Bulgaria had joined the Central Powers, and Italy had entered the war on the Allied side.",
              "Sırbistan istila edilmiş, Bulgaristan İttifak Devletleri'ne katılmış, İtalya ise İtilaf safında savaşa girmişti."] },
            { who: "nar", say: ["For the Ottoman Empire it had been a year of disaster and of triumph: Sarıkamış and the Canal, but also the Straits, Anafartalar and Selman-ı Pak.",
              "Osmanlı Devleti için felaketlerin ve zaferlerin yılı olmuştu: Sarıkamış ve Kanal, ama aynı zamanda Boğaz, Anafartalar ve Selman-ı Pak."] }
          ]
        },
        {
          set: "skyline", mood: "night", cam: "pull",
          where: ["Constantinople · the last night of 1915", "İstanbul · 1915'in son gecesi"],
          o: { city: "istanbul", harbor: true, occ: "br" },
          beats: [
            { who: "nar", say: ["It had also been the year of the Armenian deportations, and of hunger and disease behind the lines. For every nation at war, the worst was yet to come.",
              "Bu yıl aynı zamanda Ermeni tehcirinin, cephe gerisinde açlığın ve salgınların yılı olmuştu. Savaşan bütün milletler için en kötüsü henüz gelmemişti."] }
          ]
        }
      ]
    }
  ]
});
