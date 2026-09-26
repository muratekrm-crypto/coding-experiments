/* GW CINEMA — screenplays for 1917 (researched, subtitled; EN/TR) */
window.GW_FILMS = {

  /* ---------------- JANUARY ---------------- */
  m01: {
    title: { en: "The Fatal Telegram", tr: "Ölümcül Telgraf" },
    reel: "01 · 1917",
    src: "The Zimmermann telegram (decrypt, Room 40); Wilson's 'peace without victory' address",
    shots: [
      { card: {
          en: { k: "GW CINEMA · JANUARY 1917", t: "The Fatal Telegram", s: "Berlin gambles twice in one month" },
          tr: { k: "GW SİNEMA · OCAK 1917", t: "Ölümcül Telgraf", s: "Berlin bir ayda iki kez kumar oynuyor" } } },
      { bg: "map", o: { region: "europe" }, pan: "zi",
        cast: [["officer_pt", 1150, 1, 1], ["officer", 430, 0.95]],
        subs: [
          { en: "9 January, Schloss Pless. The Kaiser's council decides: from 1 February, the submarines will sink without warning — neutrals included.",
            tr: "9 Ocak, Pless Şatosu. Kayzer'in konseyi karar veriyor: 1 Şubat'tan itibaren denizaltılar ihtarsız batıracak — tarafsızlar dahil." },
          { en: "The calculation: Britain starves in five months — before America, even if provoked, can matter.",
            tr: "Hesap şu: Britanya beş ayda aç kalır — Amerika kışkırtılsa bile ağırlığını koyamadan." } ] },
      { bg: "railcar", o: {}, pan: "lr",
        subs: [
          { who: { en: "The Zimmermann Telegram · 16 January 1917", tr: "Zimmermann Telgrafı · 16 Ocak 1917" },
            en: "We intend to begin unrestricted submarine warfare on the first of February… If we should not succeed in keeping the United States neutral, we make Mexico a proposal of alliance: to reconquer the lost territory in Texas, New Mexico and Arizona.",
            tr: "Bir Şubat'ta sınırsız denizaltı savaşına başlamak niyetindeyiz… Amerika'yı tarafsız tutmayı başaramazsak Meksika'ya ittifak öneriyoruz: Teksas, New Mexico ve Arizona'daki kayıp toprakların geri alınması." },
          { en: "British naval intelligence decodes it almost at once — and waits for the moment of greatest effect.",
            tr: "İngiliz deniz istihbaratı telgrafı hemen hemen anında çözüyor — ve en etkili anı bekliyor." },
          { en: "The final insolence: Berlin sends the telegram to Washington over the American State Department's own diplomatic cable — lent to Germany to help discuss peace.",
            tr: "Küstahlığın son perdesi: Berlin telgrafı Washington'a, barış görüşmelerine yardım için Almanya'ya açılan Amerikan Dışişleri hattının ta kendisinden gönderiyor." } ] },
      { bg: "podium", o: {}, pan: "zo",
        cast: [["civ", 1230, 1, 1, 600]],
        subs: [
          { who: { en: "President Wilson · to the Senate, 22 January", tr: "Başkan Wilson · Senato'da, 22 Ocak" },
            en: "It must be a peace without victory… Only a peace between equals can last.",
            tr: "Bu, zafersiz bir barış olmalıdır… Ancak eşitler arasındaki bir barış kalıcı olabilir." } ] },
      { card: {
          en: { k: "THE SPEECHES AND SECRETS OF JANUARY", t: "define the entire year", s: "Continue with February." },
          tr: { k: "OCAĞIN SÖYLEVLERİ VE SIRLARI", t: "bütün yılın çerçevesini çiziyor", s: "Şubat ile devam edin." } } }
    ]
  },

  /* ---------------- FEBRUARY ---------------- */
  m02: {
    title: { en: "The U-Boats Unleashed", tr: "Denizaltılar Zincirden Boşalıyor" },
    reel: "02 · 1917",
    src: "Admiralty records; Operation Alberich orders; Maude's despatches",
    shots: [
      { card: {
          en: { k: "GW CINEMA · FEBRUARY 1917", t: "War Without Warning", s: "The Atlantic — the Hindenburg Line — the Tigris" },
          tr: { k: "GW SİNEMA · ŞUBAT 1917", t: "İhtarsız Savaş", s: "Atlantik — Hindenburg Hattı — Dicle" } } },
      { bg: "sea", o: { mood: "night", peri: 1050, ships: [{ t: "liner", x: 550, s: 0.9, sink: 1, fire: 1 }] }, pan: "zi",
        subs: [
          { en: "February's toll: over 500,000 tons of shipping sunk. Admiral Jellicoe privately doubts Britain can last the year.",
            tr: "Şubatın bilançosu: 500 bin tonun üzerinde gemi batırıldı. Amiral Jellicoe, Britanya'nın yılı çıkarabileceğinden içten içe kuşkulu." },
          { en: "Washington breaks diplomatic relations on the 3rd. Wilson still hesitates.",
            tr: "Washington ayın 3'ünde diplomatik ilişkileri kesiyor. Wilson hâlâ tereddütte." },
          { en: "Neutral ships cower in port for weeks; freight rates and bread prices climb together. The weapon is working exactly as designed.",
            tr: "Tarafsız gemiler haftalarca limanlardan çıkamıyor; navlun ve ekmek fiyatı birlikte tırmanıyor. Silah, tam tasarlandığı gibi çalışıyor." },
          { en: "By April, Britain will be counting six weeks' stock of wheat. What the ledger cannot show: how close the calculation is to coming true.",
            tr: "Nisana gelindiğinde Britanya, altı haftalık buğday stoğunu sayıyor olacak. Defterin gösteremediği: hesabın gerçek olmaya ne kadar yaklaştığı." } ] },
      { bg: "ruins", o: { mood: "blood", fires: 1 }, pan: "lr", fx: ["embers"],
        cast: [["de", 1150, 0.9, 1], ["de", 1300, 0.85, 1]],
        subs: [
          { en: "On the Western Front the Germans begin Operation Alberich: a deliberate forty-kilometre retreat to the fortified Hindenburg Line.",
            tr: "Batı Cephesi'nde Almanlar Alberich Harekâtı'na başlıyor: tahkimli Hindenburg Hattı'na kırk kilometrelik bilinçli bir çekilme." },
          { en: "Behind them: dynamited villages, poisoned wells, booby-trapped cellars. A manufactured desert.",
            tr: "Arkalarında: dinamitlenmiş köyler, zehirlenmiş kuyular, bubi tuzaklı mahzenler. İmal edilmiş bir çöl." },
          { en: "Some 125,000 French civilians are marched away to labour behind the German lines; the rest are left standing in the ruins with three days' food.",
            tr: "125 bin dolayında Fransız sivil, Alman hatlarının gerisinde çalıştırılmak üzere götürülüyor; kalanlar üç günlük erzakla yıkıntıların ortasında bırakılıyor." } ] },
      { card: {
          en: { k: "ON THE TIGRIS", t: "Maude retakes Kut", s: "1916 is avenged; the road to Baghdad is open. Continue with March." },
          tr: { k: "DİCLE'DE", t: "Maude, Kût'u geri alıyor", s: "1916'nın rövanşı alındı; Bağdat yolu açık. Mart ile devam edin." } } }
    ]
  },

  /* ---------------- MARCH ---------------- */
  m03: {
    title: { en: "The Tsar Falls, Baghdad Falls", tr: "Çar Düşüyor, Bağdat Düşüyor" },
    reel: "03 · 1917",
    src: "Abdication manifesto of Nicholas II; Maude's proclamation to Baghdad; Figes",
    shots: [
      { card: {
          en: { k: "GW CINEMA · MARCH 1917", t: "It Began With Bread", s: "Petrograd, International Women's Day" },
          tr: { k: "GW SİNEMA · MART 1917", t: "Her Şey Ekmekle Başladı", s: "Petrograd, Dünya Kadınlar Günü" } } },
      { bg: "street", o: { mood: "steel", crowd: 1, banners: 2 }, pan: "lr", fx: ["snow"],
        cast: [["woman", 350, 0.95], ["woman", 500, 0.9]],
        subs: [
          { en: "8 March. Women textile workers march for bread in the coldest winter in memory. Within days the strikes are an insurrection.",
            tr: "8 Mart. Kadın dokuma işçileri, hafızalardaki en soğuk kışta ekmek için yürüyor. Günler içinde grevler ayaklanmaya dönüşüyor." },
          { en: "Then the garrison — peasant boys in uniform — joins the crowds. Three hundred years of Romanov rule have days to live.",
            tr: "Sonra garnizon — üniformalı köylü çocukları — kalabalıklara katılıyor. Üç yüz yıllık Romanov iktidarının günleri sayılı." } ] },
      { bg: "railcar", o: {}, pan: "zi",
        subs: [
          { who: { en: "Nicholas II · abdication manifesto, 15 March", tr: "II. Nikola · feragat bildirisi, 15 Mart" },
            en: "In agreement with the Imperial Duma, we have thought it good to abdicate the Throne of the Russian State, and to lay down the supreme power.",
            tr: "İmparatorluk Duması ile mutabık kalarak, Rusya Devleti tahtından feragat etmeyi ve yüce iktidarı bırakmayı uygun gördük." },
          { en: "Signed in pencil, in a railway carriage at Pskov. Power passes to a Provisional Government — and to the soldiers' councils beside it.",
            tr: "Pskov'da bir tren vagonunda, kurşun kalemle imzalanıyor. İktidar bir Geçici Hükûmete — ve yanı başındaki asker konseylerine — geçiyor." } ] },
      { bg: "desert", o: { mood: "gold", walls: 1, palms: 1 }, pan: "rl",
        cast: [["uk", 500, 0.9], ["officer_pt", 380, 0.95]],
        subs: [
          { en: "The same week, at the other end of the war: British troops enter Baghdad — the first great Ottoman city lost.",
            tr: "Aynı hafta, savaşın öbür ucunda: İngiliz birlikleri Bağdat'a giriyor — kaybedilen ilk büyük Osmanlı şehri." },
          { who: { en: "Gen. Maude · proclamation to the city", tr: "Gen. Maude · şehre beyannamesi" },
            en: "Our armies do not come into your cities and lands as conquerors or enemies, but as liberators.",
            tr: "Ordularımız şehirlerinize ve topraklarınıza fatih ya da düşman olarak değil, kurtarıcı olarak geliyor." },
          { en: "The region will learn to weigh such words.",
            tr: "Bölge bu tür sözleri tartmayı öğrenecek." } ] },
      { card: {
          en: { k: "1 MARCH, AMERICA", t: "The Zimmermann telegram is published", s: "Zimmermann, astonishingly, confirms it is genuine. Continue with April." },
          tr: { k: "1 MART, AMERİKA", t: "Zimmermann telgrafı yayımlanıyor", s: "Zimmermann şaşırtıcı biçimde gerçek olduğunu doğruluyor. Nisan ile devam edin." } } }
    ]
  },

  /* ---------------- APRIL ---------------- */
  m04: {
    title: { en: "America Enters, Nivelle Fails", tr: "Amerika Giriyor, Nivelle Çakılıyor" },
    reel: "04 · 1917",
    src: "Wilson's war message (2 Apr 1917); Vimy and Chemin des Dames records",
    shots: [
      { card: {
          en: { k: "GW CINEMA · APRIL 1917", t: "The World Made Safe", s: "Washington — Vimy — the Chemin des Dames" },
          tr: { k: "GW SİNEMA · NİSAN 1917", t: "Dünya Güvenli Kılınacak", s: "Washington — Vimy — Chemin des Dames" } } },
      { bg: "podium", o: { flag: 1 }, pan: "zi",
        cast: [["civ", 1230, 1, 1, 600]],
        subs: [
          { who: { en: "President Wilson · war message to Congress, 2 April", tr: "Başkan Wilson · Kongre'ye savaş mesajı, 2 Nisan" },
            en: "The world must be made safe for democracy… We have no selfish ends to serve.",
            tr: "Dünya, demokrasi için güvenli kılınmalıdır… Peşinde olduğumuz hiçbir bencil amaç yoktur." },
          { en: "The declaration comes on the 6th. America brings no ready army — but credit, food, steel and hope: exactly what the U-boats were meant to destroy first.",
            tr: "Savaş ilanı ayın 6'sında geliyor. Amerika hazır bir ordu getirmiyor — ama kredi, gıda, çelik ve umut getiriyor: denizaltıların önce yok etmesi gereken şeylerin ta kendisi." } ] },
      { bg: "field", o: { mood: "steel", bursts: 1, adv: { side: "uk", n: 5 } }, pan: "lr", fx: ["snow", "flashes"],
        subs: [
          { en: "Easter Monday, in driving sleet: Canada's four divisions attack together for the first time — and take 'impregnable' Vimy Ridge in three days.",
            tr: "Paskalya Pazartesisi, savrulan sulusepkende: Kanada'nın dört tümeni ilk kez birlikte taarruz ediyor — ve 'zapt edilemez' Vimy Sırtı'nı üç günde alıyor." },
          { en: "A nation's foundation stone, bought at 10,600 casualties.",
            tr: "Bir ulusun temel taşı; bedeli 10.600 zayiat." } ] },
      { bg: "field", o: { mood: "blood", bursts: 1, adv: { side: "uk", n: 4 } }, pan: "zo", fx: ["flashes", "rain"],
        subs: [
          { en: "On the Chemin des Dames, Nivelle's 'forty-eight-hour' war-winner gains a few scarred ridges for 130,000 casualties in ten days.",
            tr: "Chemin des Dames'da Nivelle'in 'kırk sekiz saatlik' zafer planı, on günde 130 bin zayiat karşılığında birkaç yaralı sırt kazanıyor." },
          { en: "The French infantry's faith — stretched since Verdun — begins to snap.",
            tr: "Verdun'den beri gerilen Fransız piyadesinin inancı kopmaya başlıyor." } ] },
      { card: {
          en: { k: "“BLOODY APRIL” IN THE AIR", t: "The Flying Corps loses a third of its crews", s: "Richthofen's squadrons rule the sky — for now. Continue with May." },
          tr: { k: "HAVADA “KANLI NİSAN”", t: "Uçuş Kolordusu mürettebatının üçte birini yitiriyor", s: "Gökyüzü şimdilik Richthofen'in filolarının. Mayıs ile devam edin." } } }
    ]
  },

  /* ---------------- MAY ---------------- */
  m05: {
    title: { en: "Mutiny and Convoy", tr: "İsyan ve Konvoy" },
    reel: "05 · 1917",
    src: "French army postal censorship records; Pétain's reforms; Admiralty convoy statistics",
    shots: [
      { card: {
          en: { k: "GW CINEMA · MAY 1917", t: "The Army That Said No", s: "— and the ships that sailed together" },
          tr: { k: "GW SİNEMA · MAYIS 1917", t: "Hayır Diyen Ordu", s: "— ve birlikte seyreden gemiler" } } },
      { bg: "trench", o: { mood: "steel" }, pan: "zi", fx: ["fog"],
        cast: [["uk", 450, 0.9], ["uk", 620, 0.85], ["uk", 800, 0.88], ["officer_pt", 1200, 0.95, 1]],
        subs: [
          { en: "Through May and June, 'collective indiscipline' spreads to half the French army's divisions.",
            tr: "Mayıs ve haziran boyunca 'toplu itaatsizlik' Fransız ordusu tümenlerinin yarısına yayılıyor." },
          { en: "It is a strike more than a mutiny: the men hold their trenches — but will not charge impossible objectives again.",
            tr: "Bu bir isyandan çok grev: askerler siperlerini tutuyor — ama imkânsız hedeflere bir daha hücum etmeyecekler." },
          { who: { en: "Gen. Pétain · replacing Nivelle", tr: "Gen. Pétain · Nivelle'in yerine geçerken" }, a: 1,
            en: "We must wait for the Americans — and the tanks.",
            tr: "Amerikalıları — ve tankları — beklemeliyiz." },
          { en: "The ledger of the crisis: disorders touch half the army's divisions; 3,400 courts martial sit; some 550 death sentences are passed, and a few dozen carried out.",
            tr: "Krizin bilançosu: karışıklıklar ordu tümenlerinin yarısına dokunuyor; 3.400 divan-ı harp kuruluyor; 550 dolayında idam kararı veriliyor, birkaç düzinesi infaz ediliyor." } ] },
      { bg: "sea", o: { mood: "steel", ships: [{ t: "liner", x: 420, s: 0.7 }, { t: "liner", x: 800, s: 0.65 }, { t: "small", x: 1150, s: 0.7 }, { t: "small", x: 1400, s: 0.6 }] }, pan: "lr",
        subs: [
          { en: "At sea, the Admiralty at last concedes the case for escorted convoys. The first experiment sails from Gibraltar on 10 May.",
            tr: "Denizde Amirallik, korumalı konvoy fikrini nihayet kabul ediyor. İlk deneme 10 Mayıs'ta Cebelitarık'tan yola çıkıyor." },
          { en: "Sinkings begin their long decline. The U-boat gamble is quietly failing.",
            tr: "Batırmalar uzun düşüşüne başlıyor. Denizaltı kumarı sessizce kaybediliyor." },
          { en: "The arithmetic the Admiralty had feared proves simple: the ocean is vast and a convoy is a speck in it — no easier for a submarine to find than a single ship, and far better defended.",
            tr: "Amiralliğin korktuğu aritmetik basit çıkıyor: okyanus uçsuz bucaksız, konvoy ise içinde bir nokta — denizaltı için tek bir gemiden daha kolay bulunur değil, üstelik çok daha iyi korunuyor." } ] },
      { card: {
          en: { k: "ASTONISHINGLY", t: "The Germans never learn of the mutinies", s: "— until it is far too late to use them. Continue with June." },
          tr: { k: "ŞAŞIRTICI OLAN", t: "Almanlar isyanları hiç öğrenemiyor", s: "— kullanmak için çok geç olana dek. Haziran ile devam edin." } } }
    ]
  },

  /* ---------------- JUNE ---------------- */
  m06: {
    title: { en: "The Hill That Moved", tr: "Yerinden Oynayan Tepe" },
    reel: "06 · 1917",
    src: "Plumer's remark to his staff (6 June 1917); Col. Stanton at Lafayette's tomb (4 July 1917)",
    shots: [
      { card: {
          en: { k: "GW CINEMA · JUNE 1917", t: "Messines", s: "3.10 a.m., 7 June — nineteen mines" },
          tr: { k: "GW SİNEMA · HAZİRAN 1917", t: "Messines", s: "7 Haziran, 03.10 — on dokuz lağım" } } },
      { bg: "field", o: { mood: "night", bursts: 1 }, pan: "zi", fx: ["bigflash", "quake", "flashes"],
        subs: [
          { who: { en: "Gen. Plumer · to his staff, the evening before", tr: "Gen. Plumer · bir akşam önce kurmaylarına" },
            en: "Gentlemen, we may not make history tomorrow — but we shall certainly change the geography.",
            tr: "Beyler, yarın tarih yazmayabiliriz — ama coğrafyayı kesinlikle değiştireceğiz." },
          { en: "Four hundred and fifty tons of explosive, packed for two years into tunnels under the German lines, go off as one.",
            tr: "İki yıl boyunca Alman hatlarının altındaki tünellere yerleştirilen dört yüz elli ton patlayıcı, tek seferde ateşleniyor." },
          { en: "Perhaps 10,000 men die in seconds. The blast is said to be heard in London. By evening, the whole ridge is taken.",
            tr: "Belki 10 bin insan saniyeler içinde ölüyor. Patlamanın Londra'dan duyulduğu söyleniyor. Akşama kadar bütün sırt alınıyor." },
          { en: "The tunnels were dug in silence for two years by 'clay-kickers' — London sewer men — working on their backs behind the German lines' feet.",
            tr: "Tüneller iki yıl boyunca sessizlik içinde, 'kil tekmecileri' — Londra lağım işçileri — tarafından, sırtüstü yatarak, Alman hatlarının ayaklarının altında kazıldı." },
          { en: "Two mines are never fired. One sleeps under Flanders still; its twin was set off by a lightning strike — in 1955.",
            tr: "İki lağım hiç ateşlenmiyor. Biri hâlâ Flandre'ın altında uyuyor; ikizi bir yıldırımla infilak etti — 1955'te." } ] },
      { bg: "skyline", o: { mood: "dawn", harbor: 1, ships: [["liner", 500, 0.8], ["small", 1100, 0.7]] }, pan: "lr",
        subs: [
          { en: "That month the first American troops land in France, to delirious crowds.",
            tr: "O ay ilk Amerikan birlikleri, coşkun kalabalıklar eşliğinde Fransa'ya çıkıyor." },
          { who: { en: "Col. Stanton · at Lafayette's tomb, 4 July", tr: "Alb. Stanton · Lafayette'in mezarında, 4 Temmuz" },
            en: "Lafayette — we are here!",
            tr: "Lafayette — biz geldik!" },
          { en: "By the month's end, 14,000 Americans are ashore — the first trickle of the two million to come.",
            tr: "Ay sonunda 14 bin Amerikalı karaya çıkmış durumda — gelecek iki milyonun ilk damlası." } ] },
      { card: {
          en: { k: "AND IN GREECE", t: "The pro-German king is forced out", s: "Greece joins the Entente on the 27th. Continue with July." },
          tr: { k: "VE YUNANİSTAN'DA", t: "Alman yanlısı kral tahttan indiriliyor", s: "Yunanistan 27'sinde İtilaf'a katılıyor. Temmuz ile devam edin." } } }
    ]
  },

  /* ---------------- JULY ---------------- */
  m07: {
    title: { en: "Kerensky's Gamble, Flanders' Rain", tr: "Kerenski'nin Kumarı, Flandre Yağmuru" },
    reel: "07 · 1917",
    src: "Kerensky offensive records; Lawrence, Seven Pillars of Wisdom; Passchendaele meteorology",
    shots: [
      { card: {
          en: { k: "GW CINEMA · JULY 1917", t: "Three Gambles", s: "Galicia — Aqaba — Flanders" },
          tr: { k: "GW SİNEMA · TEMMUZ 1917", t: "Üç Kumar", s: "Galiçya — Akabe — Flandre" } } },
      { bg: "field", o: { mood: "dawn", bursts: 1, adv: { side: "uk", n: 4 } }, pan: "lr", fx: ["flashes"],
        subs: [
          { en: "1 July: Russia's Provisional Government attacks in Galicia, believing victory will rally the nation.",
            tr: "1 Temmuz: Rusya'nın Geçici Hükûmeti, zaferin milleti toparlayacağı inancıyla Galiçya'da taarruza geçiyor." },
          { en: "The shock battalions advance two days. Then whole regiments simply walk home. The German counterblow takes more ground than Russia gained in a year.",
            tr: "Hücum taburları iki gün ilerliyor. Sonra alaylar düpedüz evlerine yürüyor. Alman karşı darbesi, Rusya'nın bir yılda aldığından çok toprak alıyor." } ] },
      { bg: "desert", o: { mood: "gold", camels: 4 }, pan: "rl",
        subs: [
          { en: "6 July: after a two-month camel march through the 'impassable' desert, the Arab forces and T. E. Lawrence take Aqaba — from the landward side.",
            tr: "6 Temmuz: 'geçilmez' çölde iki aylık deve yürüyüşünün ardından Arap kuvvetleri ile T. E. Lawrence, Akabe'yi alıyor — kara tarafından." },
          { en: "Its guns, fixed toward the sea, never fire.",
            tr: "Denize sabitlenmiş topları tek atış yapamıyor." } ] },
      { bg: "trench", o: { mood: "night", flare: 1 }, pan: "zi", fx: ["rain", "fog"],
        subs: [
          { en: "31 July: after the heaviest bombardment in history, Haig opens the Third Battle of Ypres.",
            tr: "31 Temmuz: tarihin en ağır bombardımanının ardından Haig, Üçüncü Ypres Muharebesi'ni açıyor." },
          { en: "That same evening, the rains begin. The drained marshes of Flanders return to bog. The campaign will be remembered by one word: Passchendaele.",
            tr: "Aynı akşam yağmurlar başlıyor. Flandre'ın kurutulmuş bataklıkları çamura geri dönüyor. Sefer tek kelimeyle hatırlanacak: Passchendaele." } ] },
      { card: {
          en: { k: "IN ISTANBUL", t: "Mustafa Kemal takes command of the Seventh Army", s: "The Yıldırım plan aims at Baghdad. He will judge it a mirage. Continue with August." },
          tr: { k: "İSTANBUL'DA", t: "Mustafa Kemal, Yedinci Ordu komutanlığına atanıyor", s: "Yıldırım planının hedefi Bağdat. O, bunu bir serap sayacak. Ağustos ile devam edin." } } }
    ]
  },

  /* ---------------- AUGUST ---------------- */
  m08: {
    title: { en: "Mud, and a Pope's Plea", tr: "Çamur ve Bir Papa'nın Çağrısı" },
    reel: "08 · 1917",
    src: "Benedict XV, Peace Note of 1 August 1917 ('inutile strage'); Prior & Wilson, Passchendaele",
    shots: [
      { card: {
          en: { k: "GW CINEMA · AUGUST 1917", t: "The Useless Slaughter", s: "The wettest August in decades" },
          tr: { k: "GW SİNEMA · AĞUSTOS 1917", t: "Beyhude Kıyım", s: "On yılların en yağışlı ağustosu" } } },
      { bg: "palace", o: { seated: 0 }, pan: "zi",
        cast: [["civ", 780, 1]],
        subs: [
          { who: { en: "Pope Benedict XV · peace note to the powers, 1 August", tr: "Papa XV. Benedictus · devletlere barış notası, 1 Ağustos" },
            en: "Shall the civilised world be nothing but a field of death? Must this useless slaughter go on?",
            tr: "Medeni dünya bir ölüm tarlasından ibaret mi kalacak? Bu beyhude kıyım sürmek zorunda mı?" },
          { en: "Both sides rebuff him — each certain that God and justice require one more campaign.",
            tr: "İki taraf da onu geri çeviriyor — her biri, Tanrı'nın ve adaletin bir sefer daha istediğinden emin." },
          { en: "Wilson answers for the Allies: there can be no peace resting on the word of Germany's present rulers. The war is now against a system, not merely an army.",
            tr: "Müttefikler adına cevabı Wilson veriyor: Almanya'nın bugünkü yöneticilerinin sözüne dayanan bir barış olamaz. Savaş artık yalnız bir orduya değil, bir düzene karşı." } ] },
      { bg: "trench", o: { mood: "steel" }, pan: "lr", fx: ["rain", "fog"],
        cast: [["uk", 520, 0.9], ["uk", 760, 0.85]],
        subs: [
          { en: "In Flanders, men, mules and guns drown in shell-crater swamps. Langemarck gains a few hundred yards of porridge.",
            tr: "Flandre'da insanlar, katırlar ve toplar mermi çukuru bataklıklarında boğuluyor. Langemarck birkaç yüz metrelik lapa kazandırıyor." },
          { en: "On the Isonzo, Italy's eleventh battle brings Austria closer to breaking than anyone yet knows. Vienna secretly tells Berlin: we cannot survive a twelfth.",
            tr: "Isonzo'da İtalya'nın on birinci muharebesi, Avusturya'yı kimsenin bilmediği kadar kırılmaya yaklaştırıyor. Viyana gizlice Berlin'e diyor ki: on ikinciyi kaldıramayız." },
          { en: "In Flanders the Germans meet the mud with concrete: chains of pillboxes — the Flandern lines — that must be burned out one by one.",
            tr: "Flandre'da Almanlar çamura betonla cevap veriyor: teker teker söndürülmesi gereken beton makineli yuvaları zincirleri — Flandern hatları." },
          { en: "In this swamp it takes six bearers to carry one stretcher. Wounded men drown in shell-holes before help can wade to them.",
            tr: "Bu bataklıkta bir sedyeyi altı kişi taşıyor. Yaralılar, yardım çamuru aşıp gelemeden mermi çukurlarında boğuluyor." } ] },
      { card: {
          en: { k: "AND FROM CHINA", t: "140,000 labourers for the Western Front", s: "The largest non-European contribution few histories remember. Continue with September." },
          tr: { k: "VE ÇİN'DEN", t: "Batı Cephesi'ne 140 bin işçi", s: "Pek az tarihin hatırladığı en büyük Avrupa dışı katkı. Eylül ile devam edin." } } }
    ]
  },

  /* ---------------- SEPTEMBER ---------------- */
  m09: {
    title: { en: "Riga and the New Tactics", tr: "Riga ve Yeni Taktikler" },
    reel: "09 · 1917",
    src: "Hutier's Riga operation; Mustafa Kemal's report of 20 Sep 1917 (paraphrased)",
    shots: [
      { card: {
          en: { k: "GW CINEMA · SEPTEMBER 1917", t: "A Rehearsal for 1918", s: "Riga, 1–3 September" },
          tr: { k: "GW SİNEMA · EYLÜL 1917", t: "1918'in Provası", s: "Riga, 1–3 Eylül" } } },
      { bg: "field", o: { mood: "dawn", bursts: 1, adv: { side: "de", n: 6 } }, pan: "lr", fx: ["gas", "flashes"],
        subs: [
          { en: "General Hutier takes Riga with the methods that will dominate 1918: a short, precise 'hurricane' bombardment — then storm troops who bypass strongpoints and strike deep.",
            tr: "General Hutier, Riga'yı 1918'e damga vuracak yöntemlerle alıyor: kısa ve hassas bir 'kasırga' bombardımanı — ardından güçlü noktaları es geçip derine vuran hücum kıtaları." },
          { en: "Petrograd panics; a confused coup collapses; and to defeat it, Kerensky arms the Bolsheviks — signing his own government's death warrant.",
            tr: "Petrograd panikte; karmakarışık bir darbe çöküyor; ve onu yenmek için Kerenski Bolşevikleri silahlandırıyor — kendi hükûmetinin ölüm fermanını imzalayarak." },
          { en: "The artillerist of Riga earns a nickname the whole German army will use: 'Durchbruchmüller' — Breakthrough-Müller.",
            tr: "Riga'nın topçusu, bütün Alman ordusunun kullanacağı bir lakap kazanıyor: 'Durchbruchmüller' — Yarma-Müller." } ] },
      { bg: "map", o: { region: "anatolia", pins: [[980, 430], [850, 480]] }, pan: "zi",
        cast: [["kalpak_pt", 1180, 1, 1], ["officer", 430, 0.95]],
        subs: [
          { en: "At Yıldırım headquarters, Mustafa Kemal sets his name to a famously blunt report:",
            tr: "Yıldırım karargâhında Mustafa Kemal, meşhur sertlikteki raporuna imzasını atıyor:" },
          { who: { en: "Mustafa Kemal · report of 20 September (in substance)", tr: "Mustafa Kemal · 20 Eylül raporu (özetle)" }, a: 1,
            en: "The country is exhausted, the army starved of men and means. A command under German tutelage cannot save Syria.",
            tr: "Memleket bitkin, ordu insandan ve imkândan yoksun. Alman vesayetindeki bir komuta Suriye'yi kurtaramaz." },
          { en: "Overruled, he resigns his command — and waits.",
            tr: "Sözü dinlenmeyince komutayı bırakıyor — ve bekliyor." },
          { en: "Within three months, the fall of Jerusalem will prove the report right — line by line.",
            tr: "Üç ay içinde Kudüs'ün düşüşü, raporu satır satır haklı çıkaracak." } ] },
      { card: {
          en: { k: "IN FLANDERS, DRY WEEKS", t: "Plumer's 'bite and hold' wins Menin Road and Polygon Wood", s: "Then the rains return. Continue with October." },
          tr: { k: "FLANDRE'DA KURU HAFTALAR", t: "Plumer'ın 'ısır ve tut' yöntemi Menin Yolu ile Polygon Korusu'nu kazanıyor", s: "Sonra yağmur geri dönüyor. Ekim ile devam edin." } } }
    ]
  },

  /* ---------------- OCTOBER ---------------- */
  m10: {
    title: { en: "Caporetto and Beersheba", tr: "Caporetto ve Birüssebi" },
    reel: "10 · 1917",
    src: "Cadorna's bulletin of 28 Oct 1917; charge of the 4th Light Horse Brigade; Thompson",
    shots: [
      { card: {
          en: { k: "GW CINEMA · OCTOBER 1917", t: "Collapse and Gallop", s: "The Julian Alps — the wells of Beersheba" },
          tr: { k: "GW SİNEMA · EKİM 1917", t: "Çöküş ve Dörtnal", s: "Jülyen Alpleri — Birüssebi kuyuları" } } },
      { bg: "mountain", o: { mood: "steel", column: 12 }, pan: "zi", fx: ["fog", "rain"],
        subs: [
          { en: "24 October, in fog and rain: gas, hurricane bombardment, infiltration — the line breaks at Caporetto. Among the attackers, a lieutenant named Rommel.",
            tr: "24 Ekim, sis ve yağmurda: gaz, kasırga bombardımanı, sızma — hat Caporetto'da kırılıyor. Saldıranlar arasında Rommel adında bir teğmen var." },
          { en: "Italy loses 300,000 prisoners and all the gains of eleven Isonzo battles in three weeks.",
            tr: "İtalya üç haftada 300 bin esir ve on bir Isonzo muharebesinin bütün kazanımlarını yitiriyor." },
          { who: { en: "Cadorna's bulletin — blaming his own men", tr: "Cadorna'nın tebliği — suçu kendi askerine atarken" },
            en: "…units retired without fighting, or ignominiously surrendered.",
            tr: "…birlikler savaşmadan çekildi ya da yüz kızartıcı biçimde teslim oldu." },
          { en: "The army finally stands on the river Piave — under a new commander. Cadorna is dismissed.",
            tr: "Ordu nihayet Piave Nehri'nde tutunuyor — yeni bir komutanla. Cadorna görevden alınıyor." } ] },
      { bg: "desert", o: { mood: "dawn", walls: 1 }, pan: "lr", fx: ["fog"],
        cast: [["horse", 350, 0.8], ["horse", 620, 0.7], ["horse", 880, 0.75]],
        subs: [
          { en: "31 October, Palestine. At dusk, the Australian Light Horse gallops four miles under fire — over the trenches of Beersheba — to seize the wells intact.",
            tr: "31 Ekim, Filistin. Alacakaranlıkta Avustralya Hafif Süvarisi, ateş altında altı kilometre dörtnala gidiyor — Birüssebi siperlerinin üzerinden — kuyuları sağlam ele geçirmek için." },
          { en: "The Gaza line unravels within a week. The road to Jerusalem is opening.",
            tr: "Gazze hattı bir haftada söküyor. Kudüs yolu açılıyor." },
          { en: "Eight hundred horsemen made the charge with bayonets in hand for sabres. The demolition charges in the wells were wired — and cut minutes too late to matter.",
            tr: "Sekiz yüz atlı, kılıç yerine ellerinde süngülerle hücum etti. Kuyulardaki tahrip kalıpları bağlanmıştı — ama kablolar işe yaramayacak kadar geç, son dakikalarda kesildi." } ] },
      { card: {
          en: { k: "IN PETROGRAD", t: "The Bolshevik Central Committee votes: ten to two", s: "For armed insurrection. Continue with November." },
          tr: { k: "PETROGRAD'DA", t: "Bolşevik Merkez Komitesi oyluyor: ona karşı iki", s: "Silahlı ayaklanma için. Kasım ile devam edin." } } }
    ]
  },

  /* ---------------- NOVEMBER ---------------- */
  m11: {
    title: { en: "Ten Days That Shook the World", tr: "Dünyayı Sarsan On Gün" },
    reel: "11 · 1917",
    src: "Decree on Peace (8 Nov 1917); the Balfour Declaration (2 Nov 1917); Cambrai records",
    shots: [
      { card: {
          en: { k: "GW CINEMA · NOVEMBER 1917", t: "Two Documents, One Night", s: "Petrograd — and a letter from London" },
          tr: { k: "GW SİNEMA · KASIM 1917", t: "İki Belge, Bir Gece", s: "Petrograd — ve Londra'dan bir mektup" } } },
      { bg: "street", o: { mood: "night", crowd: 1, banners: 3 }, pan: "zi", fx: ["snow", "flashes"],
        subs: [
          { en: "The night of 7 November. Red Guards take the bridges, the stations, the telephone exchange — and, with hardly a shot, the Winter Palace.",
            tr: "7 Kasım gecesi. Kızıl Muhafızlar köprüleri, garları, telefon santralini — ve neredeyse kurşun atmadan Kışlık Saray'ı alıyor." },
          { who: { en: "The Decree on Peace · Lenin's first act", tr: "Barış Kararnamesi · Lenin'in ilk icraatı" },
            en: "Immediate peace — without annexations and without indemnities. And the secret treaties shall be published.",
            tr: "Derhal barış — ilhaksız ve tazminatsız. Ve gizli antlaşmalar yayımlanacaktır." },
          { en: "Published they are — Sykes-Picot included, to the world's embarrassment.",
            tr: "Gerçekten yayımlanıyorlar — Sykes-Picot dahil, dünyanın gözü önünde." } ] },
      { bg: "map", o: { region: "anatolia", pins: [[700, 470]] }, pan: "zo",
        cast: [["civ", 1180, 1, 1]],
        subs: [
          { who: { en: "The Balfour Declaration · 2 November 1917", tr: "Balfour Deklarasyonu · 2 Kasım 1917" },
            en: "His Majesty's Government view with favour the establishment in Palestine of a national home for the Jewish people…",
            tr: "Majestelerinin Hükûmeti, Filistin'de Yahudi halkı için bir millî yurt kurulmasına olumlu bakmaktadır…" },
          { en: "One sentence — with a century of consequences.",
            tr: "Tek bir cümle — bir asırlık sonuçlarıyla." } ] },
      { bg: "field", o: { mood: "steel", bursts: 1, adv: { side: "uk", n: 3 } }, pan: "lr", fx: ["fog"],
        cast: [["tank", 500, 0.85], ["tank", 950, 0.7], ["tank", 1300, 0.55]],
        subs: [
          { en: "20 November, Cambrai: 378 massed tanks break the Hindenburg Line in hours. In England, church bells ring for the first time in the war.",
            tr: "20 Kasım, Cambrai: 378 tank, Hindenburg Hattı'nı saatler içinde yarıyor. İngiltere'de savaşta ilk kez kilise çanları çalıyor." },
          { en: "Ten days later, German counterattacks take every yard back. The bells were early — by a year.",
            tr: "On gün sonra Alman karşı taarruzları her metreyi geri alıyor. Çanlar erken çalmış — bir yıl erken." } ] },
      { card: {
          en: { k: "AND PASSCHENDAELE ENDS", t: "A brick-stain where a village was", s: "Perhaps a quarter-million casualties a side. Continue with December." },
          tr: { k: "VE PASSCHENDAELE BİTİYOR", t: "Köyün yerinde bir tuğla lekesi", s: "Taraf başına belki çeyrek milyon zayiat. Aralık ile devam edin." } } }
    ]
  },

  /* ---------------- DECEMBER ---------------- */
  m12: {
    title: { en: "Jerusalem", tr: "Kudüs" },
    reel: "12 · 1917",
    src: "Allenby's proclamation (11 Dec 1917); Brest-Litovsk armistice records",
    shots: [
      { card: {
          en: { k: "GW CINEMA · DECEMBER 1917", t: "Jerusalem", s: "After 401 years of Ottoman rule" },
          tr: { k: "GW SİNEMA · ARALIK 1917", t: "Kudüs", s: "401 yıllık Osmanlı yönetiminin ardından" } } },
      { bg: "desert", o: { mood: "dawn", walls: 1 }, pan: "zi", fx: ["fog"],
        cast: [["officer", 600, 0.95], ["uk", 750, 0.85], ["civ", 450, 0.85]],
        subs: [
          { en: "9 December: the mayor of Jerusalem walks out under a white flag to surrender the city. Two days later Allenby enters the Jaffa Gate — on foot.",
            tr: "9 Aralık: Kudüs belediye başkanı, şehri teslim etmek için beyaz bayrakla dışarı çıkıyor. İki gün sonra Allenby, Yafa Kapısı'ndan giriyor — yürüyerek." },
          { who: { en: "Allenby · proclamation to the city", tr: "Allenby · şehre beyannamesi" },
            en: "Every sacred building will be maintained and protected, according to the existing customs and beliefs of those to whose faiths they are sacred.",
            tr: "Her kutsal yapı, hangi inanca kutsal ise o inancın mevcut âdet ve itikatlarına göre korunacak ve sürdürülecektir." },
          { en: "'A Christmas present for the British nation' — as Lloyd George had ordered.",
            tr: "Lloyd George'un istediği gibi: 'İngiliz milletine bir Noel hediyesi.'" },
          { en: "The mayor, Hussein al-Husseini, had walked out with his white flag at dawn — and needed six attempts to find soldiers senior enough to accept a city.",
            tr: "Belediye başkanı Hüseyin el-Hüseyni beyaz bayrağıyla şafakta yola çıkmıştı — ve bir şehri teslim alacak kıdemde asker bulmak için altı deneme gerekti." } ] },
      { bg: "railcar", o: {}, pan: "lr", fx: ["snow"],
        subs: [
          { en: "At Brest-Litovsk, Bolshevik and Central Power delegations sign an armistice on the Eastern Front — and sit down to talk peace.",
            tr: "Brest-Litovsk'ta Bolşevik ve İttifak heyetleri Doğu Cephesi'nde mütareke imzalıyor — ve barış görüşmelerine oturuyor." },
          { en: "Germany can now begin moving a million men west, for one final gamble.",
            tr: "Almanya artık son bir kumar için bir milyon askeri batıya kaydırmaya başlayabilir." },
          { en: "An Ottoman delegation sits at Brest too — Talat Pasha among them — pressing for the return of the eastern provinces Russia took in 1878.",
            tr: "Brest'te bir Osmanlı heyeti de oturuyor — aralarında Talat Paşa — Rusya'nın 1878'de aldığı doğu vilayetlerinin iadesi için bastırıyor." } ] },
      { card: {
          en: { k: "THE YEAR OF REVOLUTIONS CLOSES", t: "The old war is becoming something else", s: "Wilson's world against Lenin's. Continue with 1918." },
          tr: { k: "DEVRİMLER YILI KAPANIYOR", t: "Eski savaş başka bir şeye dönüşüyor", s: "Wilson'ın dünyasına karşı Lenin'inki. 1918 ile devam edin." } } }
    ]
  }
};
