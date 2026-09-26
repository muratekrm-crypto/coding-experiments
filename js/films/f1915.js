/* GW CINEMA — screenplays for 1915 (researched, subtitled; EN/TR) */
window.GW_FILMS = {

  /* ---------------- JANUARY ---------------- */
  m01: {
    title: { en: "The Reckoning of Sarıkamış", tr: "Sarıkamış'ın Bilançosu" },
    reel: "01 · 1915",
    src: "Fevzi Çakmak, Büyük Harp'te Şark Cephesi Harekâtı; Erickson; modern Turkish scholarship",
    shots: [
      { card: {
          en: { k: "GW CINEMA · JANUARY 1915", t: "The Reckoning", s: "The Caucasus, in the first days of the year" },
          tr: { k: "GW SİNEMA · OCAK 1915", t: "Bilanço", s: "Kafkasya, yılın ilk günleri" } } },
      { bg: "mountain", o: { mood: "night", column: 8 }, pan: "zo", fx: ["snow", "fog"],
        subs: [
          { en: "The encirclement has failed. Around Sarıkamış, frozen companies surrender; a corps commander is taken prisoner.",
            tr: "Kuşatma başarısız oldu. Sarıkamış çevresinde donmuş bölükler teslim oluyor; bir kolordu komutanı esir düşüyor." },
          { en: "The survivors of the Third Army — perhaps a fifth of its strength — stagger back through the drifts.",
            tr: "Üçüncü Ordu'nun sağ kalanları — gücünün belki beşte biri — kar yığınlarının içinden geri dönüyor." },
          { en: "Behind them, typhus moves into the crowded hospitals of Erzurum, killing soldier and civilian alike.",
            tr: "Arkalarında tifüs, Erzurum'un tıklım tıklım hastanelerine yerleşiyor; asker sivil demeden öldürüyor." } ] },
      { bg: "palace", o: { seated: 4 }, pan: "zi",
        cast: [["kalpak", 1230, 1, 1]],
        subs: [
          { en: "Enver Pasha returns to Istanbul and never again commands in the field. The catastrophe is kept out of the newspapers.",
            tr: "Enver Paşa İstanbul'a dönüyor ve bir daha asla cephede komuta etmiyor. Felaket gazetelerden uzak tutuluyor." },
          { en: "Fact against legend: the '90,000 frozen' figure comes from inflated early estimates. Fevzi Çakmak's staff study counts near 60,000 total losses; modern historians, 30–40,000 dead.",
            tr: "Efsaneye karşı olgu: 'Donan 90 bin' rakamı, şişirilmiş erken tahminlerden geliyor. Fevzi Çakmak'ın kurmay incelemesi 60 bin dolayında toplam kayıp sayıyor; modern tarihçiler 30–40 bin ölü diyor." },
          { en: "Terrible enough — without the arithmetic of myth.",
            tr: "Efsanenin matematiğine gerek olmayacak kadar korkunç." } ] },
      { card: {
          en: { k: "THE SAME WEEK, IN LONDON", t: "A new idea takes hold", s: "Force the Dardanelles — by ships alone. Continue with February." },
          tr: { k: "AYNI HAFTA, LONDRA'DA", t: "Yeni bir fikir kök salıyor", s: "Çanakkale'yi yalnız gemilerle zorlamak. Şubat ile devam edin." } } }
    ]
  },

  /* ---------------- FEBRUARY ---------------- */
  m02: {
    title: { en: "The Fleet Comes to the Straits", tr: "Donanma Boğaz'a Geliyor" },
    reel: "02 · 1915",
    src: "Churchill's War Council papers; Rogan; Erickson, Gallipoli: The Ottoman Campaign",
    shots: [
      { card: {
          en: { k: "GW CINEMA · FEBRUARY 1915", t: "The Fleet Comes", s: "Two new fronts open — at Suez, and at Çanakkale" },
          tr: { k: "GW SİNEMA · ŞUBAT 1915", t: "Donanma Geliyor", s: "İki yeni cephe açılıyor — Süveyş'te ve Çanakkale'de" } } },
      { bg: "desert", o: { mood: "night", camels: 3 }, pan: "lr",
        subs: [
          { en: "3 February. Cemal Pasha's expedition, having crossed Sinai in secret, storms the Suez Canal by night.",
            tr: "3 Şubat. Sina'yı gizlice aşan Cemal Paşa kuvvetleri, gece Süveyş Kanalı'na yükleniyor." },
          { en: "A few pontoons reach the far bank. The attack fails in two days — but it will pin an army to Egypt for years.",
            tr: "Birkaç tombaz karşı kıyıya varıyor. Taarruz iki günde kırılıyor — ama yıllarca koca bir orduyu Mısır'a çivileyecek." },
          { en: "Some 25,000 men, with pontoons hauled in sections across two hundred kilometres of waterless desert — a feat of staff work even the enemy will salute.",
            tr: "Yaklaşık 25 bin asker, parçalar halinde taşınan tombazlarla iki yüz kilometrelik susuz çölü aştı — düşmanın bile takdir edeceği bir kurmay başarısı." } ] },
      { bg: "sea", o: { mood: "steel", ships: [{ t: "dread", x: 420, s: 1, big: 1 }, { t: "dread", x: 900, s: 0.8 }, { t: "small", x: 1300, s: 0.7 }] }, pan: "zi", fx: ["flashes"],
        subs: [
          { en: "19 February. Anglo-French battleships open a methodical bombardment of the outer Dardanelles forts.",
            tr: "19 Şubat. İngiliz-Fransız zırhlıları Çanakkale'nin dış tabyalarını yöntemli biçimde dövmeye başlıyor." },
          { en: "The plan: silence the guns, sweep the mines, anchor off Istanbul — and knock the Ottoman Empire out of the war.",
            tr: "Plan: topları susturmak, mayınları taramak, İstanbul önünde demirlemek — ve Osmanlı'yı savaştan çıkarmak." },
          { en: "The outer forts fall silent. It looks easy. It is the last thing about this campaign that will.",
            tr: "Dış tabyalar susuyor. Kolay görünüyor. Bu seferde kolay görünecek son şey bu olacak." },
          { en: "The newest battleship afloat, Queen Elizabeth, fires 15-inch shells over the peninsula; by night, fishing trawlers try to sweep the minefields against the current — under the searchlights, under the guns.",
            tr: "Denizlerdeki en yeni zırhlı Queen Elizabeth, 38'lik mermilerini yarımadanın üzerinden aşırtıyor; geceleri ise balıkçı tekneleri akıntıya karşı mayın taramaya çalışıyor — ışıldakların ve topların altında." } ] },
      { card: {
          en: { k: "MEANWHILE", t: "Germany declares the seas a war zone", s: "Unrestricted submarine warfare begins around Britain — the seed of 1917." },
          tr: { k: "BU ARADA", t: "Almanya denizleri savaş bölgesi ilan ediyor", s: "Britanya çevresinde sınırsız denizaltı savaşı başlıyor — 1917'nin tohumu." } } }
    ]
  },

  /* ---------------- MARCH ---------------- */
  m03: {
    title: { en: "The Eighteenth of March", tr: "18 Mart" },
    reel: "03 · 1915",
    src: "Churchill's telegram to Carden; Turkish General Staff records; Massie; Moorehead",
    shots: [
      { card: {
          en: { k: "GW CINEMA · MARCH 1915", t: "The Eighteenth of March", s: "Çanakkale — the Narrows" },
          tr: { k: "GW SİNEMA · MART 1915", t: "18 Mart", s: "Çanakkale — Boğaz'ın dar yeri" } } },
      { bg: "sea", o: { mood: "night", moonx: 300, mine: [850], ships: [{ t: "small", x: 1050, s: 0.85, big: 1 }] }, pan: "rl", fx: ["fog"],
        subs: [
          { en: "The night of 8 March. The little minelayer Nusret slips down the Asian shore.",
            tr: "8 Mart gecesi. Küçük mayın gemisi Nusret, Anadolu kıyısından aşağı süzülüyor." },
          { en: "In Erenköy Bay — where the enemy battleships have been seen to turn — she lays a new line: twenty-six mines, parallel to the shore.",
            tr: "Düşman zırhlılarının manevra yaptığı görülen Erenköy Koyu'na yeni bir hat döşüyor: kıyıya paralel yirmi altı mayın." } ] },
      { bg: "map", o: { region: "europe", pins: [[700, 300], [760, 420]] }, pan: "zi",
        cast: [["officer_pt", 1180, 1, 1], ["sailor", 460, 0.95]],
        subs: [
          { who: { en: "Churchill · telegram to the admiral commanding", tr: "Churchill · komutan amirale telgraf" },
            en: "The results to be gained are great enough to justify loss of ships and men. The turning of the corner at the Dardanelles may decide the war.",
            tr: "Elde edilecek sonuçlar, gemi ve insan kaybını haklı çıkaracak kadar büyüktür. Çanakkale'de köşenin dönülmesi savaşı tayin edebilir." } ] },
      { bg: "sea", o: { mood: "steel", ships: [{ t: "dread", x: 380, s: 1, big: 1 }, { t: "dread", x: 950, s: 0.95, sink: 1, fire: 1 }, { t: "dread", x: 1380, s: 0.7 }] }, pan: "lr", fx: ["flashes", "quake"],
        subs: [
          { en: "18 March, afternoon. Sixteen battleships force the Narrows in broad daylight — and steam onto Nusret's unseen line.",
            tr: "18 Mart, öğleden sonra. On altı zırhlı güpegündüz Boğaz'ı zorluyor — ve Nusret'in görünmeyen hattının üzerine geliyor." },
          { en: "Bouvet strikes a mine and capsizes in two minutes, taking six hundred men. Irresistible and Ocean follow her to the bottom.",
            tr: "Bouvet mayına çarpıyor ve iki dakikada alabora oluyor; altı yüz denizciyle. Irresistible ile Ocean onu dibe izliyor." },
          { who: { en: "At Rumeli Mecidiye battery — Corporal Seyit", tr: "Rumeli Mecidiye tabyasında — Seyit Onbaşı" }, a: 1,
            en: "The hoist is smashed! Then I will carry the shell myself.",
            tr: "Vinç parçalandı! Öyleyse mermiyi sırtımda ben taşırım." } ] },
      { card: {
          en: { k: "A THIRD OF THE FLEET IS GONE", t: "The admirals never try again", s: "The generals will try instead — on the beaches. Continue with April." },
          tr: { k: "FİLONUN ÜÇTE BİRİ GİTTİ", t: "Amiraller bir daha denemiyor", s: "Artık sıra generallerde — kumsallarda. Nisan ile devam edin." } } }
    ]
  },

  /* ---------------- APRIL ---------------- */
  m04: {
    title: { en: "Landings — and a Darkening Cloud", tr: "Çıkarmalar — ve Kararan Bulut" },
    reel: "04 · 1915",
    src: "Mustafa Kemal's order (Ruşen Eşref interview); Erickson; Kévorkian; official records of 24 April",
    shots: [
      { card: {
          en: { k: "GW CINEMA · APRIL 1915", t: "The Landings", s: "Gallipoli, dawn, 25 April 1915" },
          tr: { k: "GW SİNEMA · NİSAN 1915", t: "Çıkarmalar", s: "Gelibolu, şafak, 25 Nisan 1915" } } },
      { bg: "sea", o: { mood: "dawn", ships: [{ t: "dread", x: 320, s: 0.85, big: 1 }, { t: "boat", x: 900, s: 1.1 }, { t: "boat", x: 1150, s: 0.9 }, { t: "boat", x: 1350, s: 0.8 }] }, pan: "zi", fx: ["flashes", "fog"],
        subs: [
          { en: "Before first light, towed lines of rowing boats close on the peninsula: the British at Helles — the Australians and New Zealanders at a cove that has no name yet.",
            tr: "Gün ağarmadan, yedekteki filika dizileri yarımadaya yaklaşıyor: İngilizler Seddülbahir'e — Avustralyalılarla Yeni Zelandalılar, henüz adı olmayan bir koya." },
          { en: "By noon the invaders cling to the cliffs. Above them, one Ottoman division commander refuses to wait for orders.",
            tr: "Öğlene doğru çıkarma birlikleri yamaçlara tutunmuş durumda. Yukarıda bir Osmanlı tümen komutanı, emir beklemeyi reddediyor." } ] },
      { bg: "field", o: { mood: "blood", bursts: 1, adv: { side: "tr", n: 5 } }, pan: "lr", fx: ["flashes"],
        cast: [["kalpak_pt", 260, 1.1]],
        subs: [
          { who: { en: "Lt-Col. Mustafa Kemal · to the 57th Regiment", tr: "Yb. Mustafa Kemal · 57. Alay'a" },
            en: "I do not order you to attack — I order you to die. In the time it takes us to die, other troops and commanders can arrive to take our place.",
            tr: "Ben size taarruzu emretmiyorum, ölmeyi emrediyorum. Biz ölünceye kadar geçecek zaman zarfında yerimize başka kuvvetler ve kumandanlar geçebilir." },
          { en: "The line holds on the ridge of Çonkbayırı. Within days, the beaches freeze into trench war.",
            tr: "Hat, Conkbayırı sırtında tutuluyor. Günler içinde kumsallar siper savaşına kilitleniyor." } ] },
      { bg: "trench", o: { mood: "gas" }, pan: "rl", fx: ["gas", "fog"],
        cast: [["uk", 520, 0.9], ["uk", 900, 0.85]],
        subs: [
          { en: "Three days earlier, at Ypres: German pioneers open six thousand cylinders of chlorine into the wind.",
            tr: "Üç gün önce, Ypres'te: Alman istihkâmcılar altı bin klor tüpünü rüzgâra açıyor." },
          { en: "A green-yellow cloud rolls over the French colonial trenches. Poison gas has entered the world's wars — for good.",
            tr: "Yeşilimsi sarı bir bulut Fransız sömürge siperlerinin üzerinden yuvarlanıyor. Zehirli gaz dünya savaşlarına girdi — bir daha çıkmamak üzere." } ] },
      { bg: "street", o: { mood: "night", crowd: 0, minarets: 1 }, pan: "zo", fx: ["fog"],
        cast: [["officer", 1150, 0.95, 1], ["civ", 640, 0.9], ["civ", 520, 0.85]],
        subs: [
          { en: "And in Istanbul, on the night of 24 April, some 250 Armenian notables and intellectuals are arrested and deported.",
            tr: "Ve İstanbul'da, 24 Nisan gecesi, 250 kadar Ermeni ileri geleni ve aydını tutuklanıp sürgüne gönderiliyor." },
          { en: "The date now marks the beginning of the destruction of the Ottoman Armenians. This site states the events — and the debate — plainly, on its pages.",
            tr: "Bu tarih bugün Osmanlı Ermenilerinin yıkımının başlangıcı sayılıyor. Bu site, olayları da tartışmayı da sayfalarında açıkça aktarıyor." } ] },
      { card: {
          en: { k: "TWO WARS NOW", t: "One at the front — one against a people", s: "Continue with May: Lusitania, Gorlice, and the Tehcir." },
          tr: { k: "ARTIK İKİ SAVAŞ", t: "Biri cephede — biri bir halka karşı", s: "Mayıs ile devam edin: Lusitania, Gorlice ve Tehcir." } } }
    ]
  },

  /* ---------------- MAY ---------------- */
  m05: {
    title: { en: "Lusitania, Gorlice, and the Tehcir", tr: "Lusitania, Gorlice ve Tehcir" },
    reel: "05 · 1915",
    src: "German Embassy notice (New York press, May 1915); Allied joint declaration of 24 May; Rogan; Kévorkian",
    shots: [
      { card: {
          en: { k: "GW CINEMA · MAY 1915", t: "Three Turnings", s: "The Atlantic — Galicia — Anatolia" },
          tr: { k: "GW SİNEMA · MAYIS 1915", t: "Üç Dönemeç", s: "Atlantik — Galiçya — Anadolu" } } },
      { bg: "sea", o: { mood: "steel", peri: 1150, ships: [{ t: "liner", x: 620, s: 1, big: 1 }] }, pan: "lr",
        subs: [
          { who: { en: "Imperial German Embassy · notice printed beside the sailing adverts", tr: "Alman Büyükelçiliği · sefer ilanlarının yanına basılan duyuru" },
            en: "Travellers intending to embark on the Atlantic voyage are reminded that a state of war exists… and that they do so at their own risk.",
            tr: "Atlantik yolculuğuna çıkacak yolculara hatırlatılır ki bir savaş hali mevcuttur… ve bu yolculuğu göze alanlar riski kendileri taşır." },
          { en: "7 May, off the Irish coast: one torpedo from U-20. The Lusitania sinks in eighteen minutes.",
            tr: "7 Mayıs, İrlanda açıkları: U-20'den tek bir torpido. Lusitania on sekiz dakikada batıyor." },
          { en: "1,198 civilians drown — 128 of them American. The United States stays neutral. It does not forget.",
            tr: "1.198 sivil boğuluyor — 128'i Amerikalı. ABD tarafsız kalıyor. Ama unutmuyor." } ] },
      { bg: "field", o: { mood: "blood", bursts: 1, adv: { side: "de", n: 5 } }, pan: "zi", fx: ["flashes"],
        subs: [
          { en: "In Galicia, Mackensen's guns tear the Russian front open at Gorlice-Tarnów.",
            tr: "Galiçya'da Mackensen'in topları, Gorlice-Tarnów'da Rus cephesini yarıyor." },
          { en: "It is the start of a rout that will cost Russia all of Poland by autumn — and Italy's month to choose a side: the Entente.",
            tr: "Bu, sonbahara kadar Rusya'ya bütün Polonya'yı kaybettirecek bozgunun başlangıcı — ve İtalya'nın saf seçme ayı: İtilaf." } ] },
      { bg: "desert", o: { mood: "dawn", camels: 0 }, pan: "rl", fx: ["fog"],
        cast: [["woman", 500, 0.9], ["woman", 640, 0.82], ["civ", 780, 0.85], ["woman", 900, 0.78], ["civ", 1030, 0.8]],
        subs: [
          { en: "27 May: the Tehcir Law. In the months that follow, the empire's Armenians are driven toward the Syrian desert.",
            tr: "27 Mayıs: Tehcir Kanunu. İzleyen aylarda imparatorluğun Ermenileri Suriye çölüne doğru sürülüyor." },
          { en: "Hundreds of thousands perish — by massacre, starvation, thirst and disease.",
            tr: "Yüz binlerce insan yok oluyor — katliamla, açlıkla, susuzlukla, hastalıkla." },
          { who: { en: "Joint Allied declaration · 24 May 1915", tr: "Müttefiklerin ortak bildirisi · 24 Mayıs 1915" },
            en: "For these crimes against humanity and civilisation, all members of the Ottoman government will be held personally responsible.",
            tr: "İnsanlığa ve medeniyete karşı bu suçlardan, Osmanlı hükûmetinin bütün üyeleri şahsen sorumlu tutulacaktır." } ] },
      { card: {
          en: { k: "THE DEBATE", t: "Genocide — or wartime catastrophe?", s: "Most international historians say genocide; Turkish official historiography, and İlber Ortaylı, dispute the term. See the Historians page." },
          tr: { k: "TARTIŞMA", t: "Soykırım mı — savaş felaketi mi?", s: "Uluslararası tarihçilerin çoğu soykırım diyor; resmî Türk tarihçiliği ve İlber Ortaylı bu terime itiraz ediyor. Tarihçiler sayfasına bakınız." } } }
    ]
  },

  /* ---------------- JUNE ---------------- */
  m06: {
    title: { en: "Isonzo and the Great Retreat", tr: "Isonzo ve Büyük Ricat" },
    reel: "06 · 1915",
    src: "Thompson, The White War; Stone, The Eastern Front",
    shots: [
      { card: {
          en: { k: "GW CINEMA · JUNE 1915", t: "Stone and Fire", s: "Italy opens its war on the Isonzo" },
          tr: { k: "GW SİNEMA · HAZİRAN 1915", t: "Taş ve Ateş", s: "İtalya, savaşını Isonzo'da açıyor" } } },
      { bg: "mountain", o: { mood: "steel" }, pan: "lr", fx: ["flashes"],
        cast: [["uk_adv", 500, 0.7], ["uk_adv", 700, 0.6], ["uk_adv", 900, 0.65]],
        subs: [
          { en: "On the stony river Isonzo, Italian infantry attack Austrian positions dug into the Karst plateau.",
            tr: "Taşlık Isonzo boyunda İtalyan piyadesi, Karst yaylasına gömülü Avusturya mevzilerine saldırıyor." },
          { en: "This is the First Battle of the Isonzo. There will be twelve. The pattern never changes: frontal attack, small gains, long lists.",
            tr: "Bu, Birinci Isonzo Muharebesi. Toplam on iki tane olacak. Desen hiç değişmiyor: cepheden taarruz, küçük kazanım, uzun listeler." },
          { en: "Italy fights for the 'unredeemed lands' — Trento and Trieste. Between them and Rome's armies stands the worst attacking country in Europe.",
            tr: "İtalya, 'kurtarılmamış topraklar' — Trento ve Trieste — için savaşıyor. Onlarla Roma'nın orduları arasında, Avrupa'nın taarruza en elverişsiz arazisi duruyor." },
          { en: "On the Karst, every shell-burst turns the limestone itself into shrapnel. Doctors here learn to dread stone as much as steel.",
            tr: "Karst'ta her mermi, kireçtaşının kendisini şarapnele çeviriyor. Buradaki hekimler taştan da çelik kadar korkmayı öğreniyor." } ] },
      { bg: "field", o: { mood: "blood", bursts: 0 }, pan: "rl", fx: ["embers", "fog"],
        cast: [["woman", 400, 0.85], ["civ", 560, 0.85], ["woman", 720, 0.78]],
        subs: [
          { en: "In the east, the Central Powers retake Przemyśl and Lemberg. The Russian 'Great Retreat' gathers pace.",
            tr: "Doğuda İttifak kuvvetleri Przemyśl ile Lemberg'i geri alıyor. Rusların 'Büyük Ricatı' hız kazanıyor." },
          { en: "Crops burn behind the armies. Hundreds of thousands of refugees are driven east — misery that will ferment into revolution.",
            tr: "Orduların ardında ekinler yanıyor. Yüz binlerce mülteci doğuya sürülüyor — devrime mayalanacak bir sefalet." },
          { en: "The Central Powers retake Przemyśl on 3 June and Lemberg on the 22nd. In six weeks, Russia has lost everything a year of blood had bought.",
            tr: "İttifak kuvvetleri 3 Haziran'da Przemyśl'i, 22'sinde Lemberg'i geri alıyor. Altı haftada Rusya, bir yıllık kanın satın aldığı her şeyi kaybetti." } ] },
      { card: {
          en: { k: "AT GALLIPOLI", t: "June's battles gain yards of scrub", s: "Dysentery kills as surely as shrapnel. Continue with July." },
          tr: { k: "GELİBOLU'DA", t: "Haziran muharebeleri bir avuç çalılık kazandırıyor", s: "Dizanteri, şarapnel kadar öldürücü. Temmuz ile devam edin." } } }
    ]
  },

  /* ---------------- JULY ---------------- */
  m07: {
    title: { en: "Poland Falls Away", tr: "Polonya Elden Çıkıyor" },
    reel: "07 · 1915",
    src: "Stone; Watson, Ring of Steel; Hart, Gallipoli",
    shots: [
      { card: {
          en: { k: "GW CINEMA · JULY 1915", t: "The Long Retreat", s: "Warsaw's last weeks — and Gallipoli's worst heat" },
          tr: { k: "GW SİNEMA · TEMMUZ 1915", t: "Uzun Ricat", s: "Varşova'nın son haftaları — ve Gelibolu'nun en ağır sıcağı" } } },
      { bg: "street", o: { mood: "dawn", crowd: 0, ruin: 1 }, pan: "lr", fx: ["embers"],
        cast: [["woman", 420, 0.9], ["civ", 560, 0.9], ["woman", 700, 0.8], ["de", 1230, 0.95, 1]],
        subs: [
          { en: "Three German and Austrian army groups squeeze Russian Poland from three sides.",
            tr: "Üç Alman-Avusturya ordular grubu, Rus Polonyası'nı üç yandan sıkıştırıyor." },
          { en: "Rather than lose his armies, the Grand Duke orders scorched earth and a general withdrawal. Warsaw's evacuation begins on the 22nd.",
            tr: "Ordularını kaybetmemek için Grandük, yakıp yıkarak genel çekilme emri veriyor. Varşova'nın boşaltılması ayın 22'sinde başlıyor." },
          { en: "Perhaps a million refugees clog the roads east, driving cattle before them. Typhus and hunger travel with the columns.",
            tr: "Belki bir milyon mülteci, önlerine kattıkları hayvanlarla doğu yollarını tıkıyor. Tifüs ve açlık, kafilelerle birlikte yolculuk ediyor." },
          { en: "The great fortresses surrender one after another: at Novogeorgievsk alone, 90,000 men and 1,600 guns pass into German hands.",
            tr: "Büyük kaleler birbiri ardına teslim oluyor: yalnız Novogeorgievsk'te 90 bin asker ve 1.600 top Almanların eline geçiyor." } ] },
      { bg: "trench", o: { mood: "gold" }, pan: "zi", fx: ["fog"],
        cast: [["tr", 480, 0.9], ["tr", 860, 0.85], ["uk", 1180, 0.8, 1]],
        subs: [
          { en: "At Helles and Anzac, July is siege war in furnace heat: mining, sniping, flies, dysentery.",
            tr: "Seddülbahir ve Arıburnu'nda temmuz, fırın sıcağında kuşatma savaşı: lağım, keskin nişancı, sinek, dizanteri." },
          { en: "Both armies sicken faster than they can be replaced. London quietly prepares one more throw — in August.",
            tr: "İki ordu da yerine konabileceğinden hızlı eriyip hastalanıyor. Londra sessizce son bir hamle hazırlıyor — ağustosta." },
          { en: "By high summer, four men in five at Anzac are unfit for duty by any peacetime standard. They stay in the line anyway.",
            tr: "Yaz ortasında Anzak'taki her beş askerden dördü, barış zamanı ölçütlerine göre göreve elverişsiz. Yine de hatta kalıyorlar." } ] },
      { card: {
          en: { k: "THE HOME FRONTS", t: "Bread cards in Germany · a National Register in Britain", s: "The blockade and the casualty lists begin to govern daily life." },
          tr: { k: "CEPHE GERİSİ", t: "Almanya'da ekmek karnesi · Britanya'da Ulusal Kayıt", s: "Abluka ve kayıp listeleri gündelik hayatı yönetmeye başlıyor." } } }
    ]
  },

  /* ---------------- AUGUST ---------------- */
  m08: {
    title: { en: "Suvla and Anafartalar", tr: "Suvla ve Anafartalar" },
    reel: "08 · 1915",
    src: "Mustafa Kemal's Anafartalar report; Erickson, Gallipoli; Rhodes James",
    shots: [
      { card: {
          en: { k: "GW CINEMA · AUGUST 1915", t: "Anafartalar", s: "The last throw at Gallipoli" },
          tr: { k: "GW SİNEMA · AĞUSTOS 1915", t: "Anafartalar", s: "Gelibolu'da son hamle" } } },
      { bg: "sea", o: { mood: "night", moonx: 400, ships: [{ t: "boat", x: 800, s: 1 }, { t: "boat", x: 1050, s: 0.85 }, { t: "small", x: 1350, s: 0.7 }] }, pan: "lr",
        subs: [
          { en: "The night of 6 August. A fresh corps lands at Suvla Bay against light opposition — and waits on the beach.",
            tr: "6 Ağustos gecesi. Taze bir kolordu, hafif direnç karşısında Suvla Koyu'na çıkıyor — ve kumsalda bekliyor." },
          { en: "Above Anzac, columns claw through the ravines toward the Sarı Bayır crest. New Zealanders reach Chunuk Bair.",
            tr: "Anzak'ın yukarısında kollar, vadilerden Sarı Bayır sırtına tırmanıyor. Yeni Zelandalılar Conkbayırı'na ulaşıyor." },
          { en: "Liman von Sanders hands the whole burning sector to a colonel of thirty-four: Mustafa Kemal.",
            tr: "Liman von Sanders, alev alev yanan bütün kesimi otuz dört yaşında bir albaya veriyor: Mustafa Kemal." },
          { en: "On Chunuk Bair, the Wellington Battalion holds the crest through a whole day of counterattacks: of its 760 men, 711 are killed or wounded.",
            tr: "Conkbayırı'nda Wellington Taburu, bütün gün süren karşı taarruzlara karşı zirveyi tutuyor: 760 askerinden 711'i ölüyor ya da yaralanıyor." } ] },
      { bg: "field", o: { mood: "dawn", bursts: 1, adv: { side: "tr", n: 6 } }, pan: "zi", fx: ["flashes", "quake"],
        cast: [["kalpak_pt", 220, 1.05]],
        subs: [
          { who: { en: "Mustafa Kemal · from his Anafartalar report", tr: "Mustafa Kemal · Anafartalar raporundan" },
            en: "You will not fire a shot. When you see my whip rise — you will all leap forward together.",
            tr: "Tek bir mermi atmayacaksınız. Kırbacımın kalktığını gördüğünüzde — hep birden ileri atılacaksınız." },
          { en: "At dawn on 10 August the counterattack sweeps the summit clear. A shell splinter smashes the watch over his heart.",
            tr: "10 Ağustos şafağında karşı taarruz zirveyi süpürüyor. Bir şarapnel parçası, kalbinin üstündeki saati parçalıyor." },
          { en: "The campaign's fate is sealed on that ridge — and a name is made that will outlast the empire.",
            tr: "Seferin kaderi o sırtta mühürleniyor — ve imparatorluğu aşacak bir isim doğuyor." },
          { en: "A shell splinter strikes him over the heart that morning — and shatters the pocket watch that stops it. He gives the watch to Liman von Sanders as a keepsake.",
            tr: "O sabah bir şarapnel parçası tam kalbinin üstüne isabet ediyor — ve onu durduran cep saatini paramparça ediyor. Saati, hatıra olarak Liman von Sanders'e veriyor." } ] },
      { card: {
          en: { k: "THE SAME WEEK", t: "Warsaw falls", s: "Tsarist Russia has lost an area larger than France. Continue with September." },
          tr: { k: "AYNI HAFTA", t: "Varşova düşüyor", s: "Çarlık Rusyası, Fransa'dan büyük bir toprağı yitirdi. Eylül ile devam edin." } } }
    ]
  },

  /* ---------------- SEPTEMBER ---------------- */
  m09: {
    title: { en: "The Tsar Takes Command", tr: "Çar Komutayı Alıyor" },
    reel: "09 · 1915",
    src: "Figes, A People's Tragedy; Lloyd, Loos; Kipling family records",
    shots: [
      { card: {
          en: { k: "GW CINEMA · SEPTEMBER 1915", t: "The Fatal Decision", s: "Mogilev — and the battlefield of Loos" },
          tr: { k: "GW SİNEMA · EYLÜL 1915", t: "Vahim Karar", s: "Mogilev — ve Loos muharebe alanı" } } },
      { bg: "railcar", o: {}, pan: "zi",
        subs: [
          { en: "5 September. Nicholas II dismisses the Grand Duke and takes supreme command of the army himself.",
            tr: "5 Eylül. II. Nikola, Grandük'ü azledip ordunun başkomutanlığını bizzat üstleniyor." },
          { en: "From now on, every defeat is the Tsar's own. In the capital, the government drifts to the Empress — and to Rasputin.",
            tr: "Bundan böyle her yenilgi doğrudan Çar'ın hanesine yazılacak. Başkentte hükûmet, Çariçe'nin — ve Rasputin'in — etkisine sürükleniyor." },
          { en: "The army's real work passes to his chief of staff, General Alexeyev. The Tsar reviews parades, writes tender letters home — and owns every disaster to come.",
            tr: "Ordunun gerçek işi, kurmay başkanı General Alekseyev'e kalıyor. Çar geçit törenlerini denetliyor, eve sevgi dolu mektuplar yazıyor — ve gelecek her felaketin sahibi oluyor." } ] },
      { bg: "trench", o: { mood: "gas" }, pan: "lr", fx: ["gas", "flashes"],
        cast: [["uk", 460, 0.9], ["uk", 700, 0.85], ["uk", 950, 0.82]],
        subs: [
          { en: "25 September, Loos. Britain attacks with gas for the first time — and sends Kitchener's volunteer 'New Army' over the top.",
            tr: "25 Eylül, Loos. Britanya ilk kez gazla saldırıyor — ve Kitchener'ın gönüllü 'Yeni Ordusu'nu siperden dışarı sürüyor." },
          { en: "The gains are villages; the cost, a quarter of a million men across the autumn offensives.",
            tr: "Kazanılan birkaç köy; bedel, sonbahar taarruzlarında çeyrek milyon insan." },
          { en: "Among the missing at Loos: Lieutenant John Kipling, eighteen — the poet's only son. 'Have you news of my boy Jack?'",
            tr: "Loos'un kayıpları arasında: Teğmen John Kipling, on sekiz yaşında — şairin tek oğlu. 'Oğlum Jack'ten haber var mı?'" },
          { en: "Where the second day's attack failed, German machine-gunners watched ten thousand men walk toward them in parade order. Their own war diary named the ground 'the corpse field of Loos'.",
            tr: "İkinci günün taarruzu kırıldığında Alman makineli tüfekçileri, on bin askerin tören düzeninde üzerlerine yürüyüşünü izledi. Kendi harp cerideleri o araziye 'Loos ceset tarlası' adını verdi." } ] },
      { card: {
          en: { k: "AND IN SOFIA", t: "Bulgaria signs with the Central Powers", s: "Serbia's hour is coming. Continue with October." },
          tr: { k: "VE SOFYA'DA", t: "Bulgaristan, İttifak'la imzalıyor", s: "Sırbistan'ın saati yaklaşıyor. Ekim ile devam edin." } } }
    ]
  },

  /* ---------------- OCTOBER ---------------- */
  m10: {
    title: { en: "Serbia Breaks", tr: "Sırbistan Kırılıyor" },
    reel: "10 · 1915",
    src: "Edith Cavell's last words (Rev. Stirling Gahan's account); Palmer, The Gardeners of Salonika",
    shots: [
      { card: {
          en: { k: "GW CINEMA · OCTOBER 1915", t: "Serbia Breaks", s: "Belgrade falls a second time — Bulgaria strikes from the east" },
          tr: { k: "GW SİNEMA · EKİM 1915", t: "Sırbistan Kırılıyor", s: "Belgrad ikinci kez düşüyor — Bulgaristan doğudan vuruyor" } } },
      { bg: "street", o: { mood: "blood", ruin: 1, crowd: 0 }, pan: "lr", fx: ["embers", "flashes"],
        cast: [["de", 1200, 0.95, 1], ["de", 1350, 0.9, 1]],
        subs: [
          { en: "6 October: Mackensen's armies cross the Danube. Belgrade falls in three days of street fighting.",
            tr: "6 Ekim: Mackensen'in orduları Tuna'yı aşıyor. Belgrad üç günlük sokak muharebesiyle düşüyor." },
          { en: "On the 14th Bulgaria declares war and cuts the railway south. The road from Berlin to Istanbul will soon be open.",
            tr: "Ayın 14'ünde Bulgaristan savaş ilan edip güneydeki demiryolunu kesiyor. Berlin–İstanbul yolu yakında açık olacak." },
          { en: "An Anglo-French force lands at Salonika to help — and arrives too late to matter.",
            tr: "Yardım için bir İngiliz-Fransız kuvveti Selanik'e çıkıyor — ama iş işten geçtikten sonra." },
          { en: "Against Serbia's 200,000 worn soldiers, Mackensen directs more than 300,000 — German, Austro-Hungarian and Bulgarian — from three directions at once.",
            tr: "Sırbistan'ın 200 bin yorgun askerine karşı Mackensen; Alman, Avusturya-Macar ve Bulgar 300 binden fazla askeri aynı anda üç yönden sevk ediyor." } ] },
      { bg: "ruins", o: { mood: "night", fires: 0 }, pan: "zi", fx: ["fog"],
        cast: [["woman", 640, 0.95], ["de", 1150, 0.95, 1], ["de", 1300, 0.9, 1]],
        subs: [
          { en: "Brussels, dawn, 12 October. The English nurse Edith Cavell — who hid two hundred Allied soldiers — faces the firing squad.",
            tr: "Brüksel, şafak, 12 Ekim. İki yüz Müttefik askerini saklayan İngiliz hemşire Edith Cavell, idam mangasının karşısında." },
          { who: { en: "Edith Cavell · her last recorded words", tr: "Edith Cavell · kayda geçen son sözleri" },
            en: "Patriotism is not enough. I must have no hatred or bitterness towards anyone.",
            tr: "Vatanseverlik yetmez. Kimseye karşı ne nefret ne de kırgınlık duymalıyım." },
          { en: "She had nursed German wounded as carefully as Allied ones. At dawn she is shot at the Tir National rifle range — and becomes the war's most famous nurse.",
            tr: "Alman yaralılarına da Müttefik yaralılar kadar özenle bakmıştı. Şafakta Tir National atış poligonunda kurşuna diziliyor — ve savaşın en ünlü hemşiresi oluyor." } ] },
      { card: {
          en: { k: "PROPAGANDA HAS ITS MARTYR", t: "Recruiting doubles within weeks", s: "Continue with November: the Albanian Golgotha." },
          tr: { k: "PROPAGANDA ŞEHİDİNİ BULDU", t: "Gönüllü sayısı haftalar içinde ikiye katlanıyor", s: "Kasım ile devam edin: Arnavutluk çilesi." } } }
    ]
  },

  /* ---------------- NOVEMBER ---------------- */
  m11: {
    title: { en: "The Albanian Golgotha — and Ctesiphon", tr: "Arnavutluk Çilesi — ve Selman-ı Pak" },
    reel: "11 · 1915",
    src: "Mitrović, Serbia's Great War; Townshend's despatches; Erickson",
    shots: [
      { card: {
          en: { k: "GW CINEMA · NOVEMBER 1915", t: "Two Retreats", s: "Over the Albanian mountains — and down the Tigris" },
          tr: { k: "GW SİNEMA · KASIM 1915", t: "İki Ricat", s: "Arnavutluk dağlarından — ve Dicle boyunca" } } },
      { bg: "mountain", o: { mood: "night", column: 14 }, pan: "lr", fx: ["snow", "fog"],
        subs: [
          { en: "Rather than surrender, the Serbian army — king, government, and tens of thousands of civilians — turns into the winter mountains, for the sea.",
            tr: "Teslim olmak yerine Sırp ordusu — kralı, hükûmeti ve on binlerce sivili ile — denize ulaşmak için kış dağlarına yöneliyor." },
          { en: "Cold, hunger and typhus take between 70,000 and 140,000 lives on the march. Allied ships carry the survivors to Corfu.",
            tr: "Yürüyüşte soğuk, açlık ve tifüs 70 ila 140 bin can alıyor. Müttefik gemileri sağ kalanları Korfu'ya taşıyor." },
          { en: "In proportion to its people, Serbia will lose more than any nation in this war.",
            tr: "Nüfusuna oranla Sırbistan, bu savaşta her milletten çok kaybedecek." },
          { en: "King Peter, seventy-one and ailing, makes the crossing with his soldiers — carried at times in an ox-cart, at times walking in the snow like the rest.",
            tr: "Yetmiş bir yaşındaki hasta Kral Petar da geçidi askerleriyle birlikte aşıyor — kimi zaman bir kağnıda, kimi zaman herkes gibi karda yürüyerek." } ] },
      { bg: "desert", o: { mood: "gold", walls: 1 }, pan: "rl", fx: ["flashes"],
        cast: [["tr", 380, 0.9], ["tr", 520, 0.85]],
        subs: [
          { en: "In Mesopotamia, Townshend's small army — pushed up the Tigris against all logistic sense — is fought to a standstill at Ctesiphon.",
            tr: "Irak'ta, her ikmal mantığına aykırı biçimde Dicle boyunca kuzeye sürülen Townshend'in küçük ordusu, Selman-ı Pak'ta durduruluyor." },
          { en: "He falls back on the river town of Kut al-Amara. In the first week of December, Nurettin Pasha's corps closes the ring.",
            tr: "Ordu, nehir kasabası Kût'ül-Amâre'ye çekiliyor. Aralığın ilk haftasında Nurettin Paşa'nın kolordusu çemberi kapatıyor." },
          { en: "Ctesiphon has cost each side some 4,600 men. The British wounded travel thirteen days downriver on open barges — a scandal that will shake India's government.",
            tr: "Selman-ı Pak iki tarafa da 4.600 dolayında insana mal oldu. İngiliz yaralıları, üstü açık mavnalarda nehirden on üç gün taşınıyor — Hindistan hükûmetini sarsacak bir skandal." } ] },
      { card: {
          en: { k: "AT GALLIPOLI", t: "A November blizzard drowns and freezes the trenches", s: "The case for leaving is now unanswerable. Continue with December." },
          tr: { k: "GELİBOLU'DA", t: "Kasım tipisi siperleri boğuyor, donduruyor", s: "Gitme kararının artık cevabı yok. Aralık ile devam edin." } } }
    ]
  },

  /* ---------------- DECEMBER ---------------- */
  m12: {
    title: { en: "The Perfect Retreat", tr: "Kusursuz Tahliye" },
    reel: "12 · 1915",
    src: "Aspinall-Oglander, official history; Erickson; Travers",
    shots: [
      { card: {
          en: { k: "GW CINEMA · DECEMBER 1915", t: "The Perfect Retreat", s: "Anzac and Suvla, the nights of 18–20 December" },
          tr: { k: "GW SİNEMA · ARALIK 1915", t: "Kusursuz Tahliye", s: "Anzak ve Suvla, 18–20 Aralık geceleri" } } },
      { bg: "trench", o: { mood: "night", flare: 1 }, pan: "zi",
        cast: [["uk", 620, 0.9]],
        subs: [
          { en: "The trenches must seem full while they empty. So: rifles rigged to fire themselves — a tin of dripping water pulling the trigger.",
            tr: "Siperler boşalırken dolu görünmeli. Çare: kendi kendine ateş eden tüfekler — tetiği, damlayan su dolu bir teneke çekiyor." },
          { en: "For days, the garrison keeps deliberate silences, teaching the defenders that quiet means nothing.",
            tr: "Günlerce bilinçli sessizlikler yaşatılıyor; savunmacılara sessizliğin bir anlam taşımadığı öğretiliyor." },
          { en: "The last parties — the self-named 'diehards' — hold the whole line in twos and threes, firing from different loopholes to sound like companies.",
            tr: "Kendilerine 'ölene kadarcılar' diyen son müfrezeler bütün hattı ikişer üçer kişiyle tutuyor; bölük gibi duyulmak için farklı mazgallardan ateş ediyorlar." } ] },
      { bg: "sea", o: { mood: "night", moonx: 300, ships: [{ t: "boat", x: 750, s: 1 }, { t: "boat", x: 1000, s: 0.85 }, { t: "small", x: 1320, s: 0.75 }] }, pan: "lr", fx: ["fog"],
        subs: [
          { en: "By the morning of 20 December, 80,000 men, with guns and animals, have vanished from Anzac and Suvla — almost without loss.",
            tr: "20 Aralık sabahına kadar 80 bin asker, topları ve hayvanlarıyla Anzak ile Suvla'dan yok oluyor — neredeyse kayıpsız." },
          { en: "The best-run operation of the whole campaign is the one that ends it. Helles will follow in January.",
            tr: "Bütün seferin en iyi yönetilen harekâtı, onu bitiren harekât oluyor. Seddülbahir ocakta izleyecek." },
          { en: "Not a man of the rearguard is lost. Behind them stays a campaign of roughly half a million casualties, shared almost evenly by the two sides.",
            tr: "Artçılardan tek bir asker bile kaybedilmiyor. Geride, iki tarafın hemen hemen eşit paylaştığı yarım milyon dolayında zayiatlık bir sefer kalıyor." } ] },
      { card: {
          en: { k: "IN FRANCE", t: "Haig takes command of the British armies", s: "His name will be written on the Somme. Continue with 1916." },
          tr: { k: "FRANSA'DA", t: "İngiliz ordularının komutasına Haig geçiyor", s: "Adı Somme'a yazılacak. 1916 ile devam edin." } } }
    ]
  }
};
