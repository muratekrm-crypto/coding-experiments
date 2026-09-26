/* GW CINEMA — screenplays for 1914 (researched, subtitled; EN/TR) */
window.GW_FILMS = {

  /* ---------------- JUNE 1914 ---------------- */
  m06: {
    title: { en: "Two Pistol Shots", tr: "İki Tabanca Sesi" },
    reel: "06 · 1914",
    src: "Clark, The Sleepwalkers; MacMillan; trial record of G. Princip (1914); Count Harrach's testimony",
    shots: [
      { card: {
          en: { k: "GW CINEMA · JUNE 1914", t: "Two Pistol Shots", s: "Sarajevo, Bosnia — Sunday, 28 June 1914" },
          tr: { k: "GW SİNEMA · HAZİRAN 1914", t: "İki Tabanca Sesi", s: "Saraybosna, Bosna — 28 Haziran 1914, Pazar" } } },
      { bg: "street", o: { mood: "steel", crowd: 1, banners: 2 }, pan: "lr",
        cast: [["officer", 1330, 0.9, 1], ["civ", 190, 0.85]],
        subs: [
          { en: "Sunday, 28 June. The heir to the Habsburg throne drives through Sarajevo — past flags, crowds… and seven waiting conspirators.",
            tr: "28 Haziran Pazar. Habsburg tahtının varisi Saraybosna'dan geçiyor — bayrakların, kalabalıkların… ve pusudaki yedi suikastçının önünden." },
          { en: "A bomb has already bounced off the Archduke's car this morning. The visit, unbelievably, continues.",
            tr: "Bir bomba daha bu sabah Arşidükün arabasından sekti. Ziyaret, inanılmaz biçimde, devam ediyor." } ] },
      { bg: "street", o: { mood: "blood", crowd: 1 }, pan: "zi", fx: ["fog"],
        cast: [["civ", 760, 0.95]],
        subs: [
          { en: "By the Latin Bridge, the driver takes a wrong turning — and stops the car to reverse. Two paces away stands Gavrilo Princip, nineteen years old.",
            tr: "Latin Köprüsü'nün yanında şoför yanlış sokağa sapıyor — ve geri manevra için duruyor. İki adım ötede on dokuz yaşındaki Gavrilo Princip var." },
          { who: { en: "Archduke Franz Ferdinand — his last words", tr: "Arşidük Franz Ferdinand — son sözleri" }, a: 1,
            en: "Sophie, Sophie! Don't die — live for our children!",
            tr: "Sophie, Sophie! Ölme — çocuklarımız için yaşa!" } ] },
      { bg: "palace", o: { seated: 4 }, pan: "zo",
        cast: [["civ", 700, 0.9], ["officer_pt", 1240, 0.95, 1]],
        subs: [
          { who: { en: "Gavrilo Princip · at his trial", tr: "Gavrilo Princip · mahkemede" },
            en: "I am a Yugoslav nationalist. My aim was the union of all the South Slavs — free of Austria.",
            tr: "Ben bir Yugoslav milliyetçisiyim. Amacım bütün Güney Slavlarının birliğiydi — Avusturya'dan azade." },
          { en: "Too young, at nineteen, for the gallows. Europe's newspapers mourn the Archduke; almost no one expects war.",
            tr: "On dokuz yaşında, darağacı için fazla genç. Avrupa gazeteleri Arşidükün yasını tutuyor; savaş bekleyen neredeyse yok." } ] },
      { card: {
          en: { k: "THE FUSE IS LIT", t: "One quiet month follows", s: "Then, on 23 July — the ultimatum. Continue with July 1914." },
          tr: { k: "FİTİL ATEŞLENDİ", t: "Bir aylık sessizlik", s: "Sonra, 23 Temmuz'da — ültimatom. Temmuz 1914 ile devam edin." } } }
    ]
  },

  /* ---------------- JULY 1914 ---------------- */
  m07: {
    title: { en: "The Crisis of Thirty-Seven Days", tr: "Otuz Yedi Günlük Kriz" },
    reel: "07 · 1914",
    src: "Kaiser Wilhelm II's marginal notes (28 July); Willy–Nicky telegrams; Albertini; Clark",
    shots: [
      { card: {
          en: { k: "GW CINEMA · JULY 1914", t: "Thirty-Seven Days", s: "Vienna — Berlin — Belgrade — St Petersburg" },
          tr: { k: "GW SİNEMA · TEMMUZ 1914", t: "Otuz Yedi Gün", s: "Viyana — Berlin — Belgrad — St. Petersburg" } } },
      { bg: "palace", o: { seated: 6 }, pan: "zi",
        cast: [["officer_pt", 1250, 1, 1]],
        subs: [
          { en: "Berlin, 5–6 July. Austria asks whether Germany will stand behind a reckoning with Serbia. The answer is the famous 'blank cheque'.",
            tr: "Berlin, 5–6 Temmuz. Avusturya, Sırbistan'dan hesap sorarsa Almanya'nın arkasında durup durmayacağını soruyor. Cevap, meşhur 'açık çek'." },
          { who: { en: "Kaiser Wilhelm II · marginal note", tr: "Kayzer II. Wilhelm · derkenar notu" },
            en: "Now or never. The Serbs must be dealt with — and that right soon.",
            tr: "Ya şimdi ya hiç. Sırpların işi görülmeli — hem de gecikmeden." } ] },
      { bg: "map", o: { region: "europe" }, pan: "zo",
        cast: [["officer", 500, 1], ["officer_pt", 1160, 1, 1]],
        subs: [
          { en: "23 July: a 48-hour ultimatum is handed to Belgrade — written to be refused. Serbia accepts nearly all of it.",
            tr: "23 Temmuz: Belgrad'a, reddedilsin diye yazılmış 48 saatlik bir ültimatom veriliyor. Sırbistan hemen hepsini kabul ediyor." },
          { who: { en: "Wilhelm II · on reading Serbia's reply", tr: "II. Wilhelm · Sırp cevabını okuyunca" },
            en: "A great moral victory for Vienna! With it, every reason for war falls away.",
            tr: "Viyana için büyük bir manevi zafer! Bununla, savaş için her sebep ortadan kalkıyor." },
          { en: "His generals do not agree. Nor, by now, does Vienna.",
            tr: "Generalleri aynı fikirde değil. Artık Viyana da değil." } ] },
      { bg: "skyline", o: { mood: "night", lights: 1, nomoon: 0 }, pan: "lr", fx: ["flashes"],
        subs: [
          { en: "28 July — one month after Sarajevo — Austria-Hungary declares war on Serbia. By telegram.",
            tr: "28 Temmuz — Saraybosna'dan tam bir ay sonra — Avusturya-Macaristan, Sırbistan'a savaş ilan ediyor. Telgrafla." },
          { en: "That night, gunboats on the Danube open fire on Belgrade.",
            tr: "O gece Tuna'daki gambotlar Belgrad'ı ateş altına alıyor." } ] },
      { bg: "railcar", o: {}, pan: "rl",
        subs: [
          { who: { en: "Tsar Nicholas II · telegram to the Kaiser, 29 July", tr: "Çar II. Nikola · Kayzer'e telgraf, 29 Temmuz" },
            en: "To avoid a calamity such as a European war, I beg you, in the name of our old friendship: stop your allies before it is too late.",
            tr: "Bir Avrupa savaşı felaketini önlemek için, eski dostluğumuz adına yalvarırım: çok geç olmadan müttefiklerinizi durdurun." },
          { en: "'Willy' and 'Nicky' exchange telegrams in English, cousin to cousin. But the mobilisation timetables are now master of the men who signed them.",
            tr: "'Willy' ile 'Nicky', kuzen kuzene İngilizce telgraflaşıyor. Ama artık seferberlik tarifeleri, altına imza atanların efendisi olmuş durumda." } ] },
      { card: {
          en: { k: "30 JULY", t: "Russia mobilises", s: "The lamps are about to go out. Continue with August 1914." },
          tr: { k: "30 TEMMUZ", t: "Rusya seferber oluyor", s: "Lambalar sönmek üzere. Ağustos 1914 ile devam edin." } } }
    ]
  },

  /* ---------------- AUGUST 1914 ---------------- */
  m08: {
    title: { en: "The Guns of August", tr: "Ağustos Topları" },
    reel: "08 · 1914",
    src: "Grey, Twenty-Five Years; Ambassador Goschen's report (4 Aug 1914); Tuchman; Massie",
    shots: [
      { card: {
          en: { k: "GW CINEMA · AUGUST 1914", t: "The Guns of August", s: "In four days, a Balkan quarrel becomes a world war" },
          tr: { k: "GW SİNEMA · AĞUSTOS 1914", t: "Ağustos Topları", s: "Dört günde bir Balkan kavgası dünya savaşına dönüşüyor" } } },
      { bg: "palace", o: { seated: 2, mood: "night" }, pan: "zi",
        cast: [["officer", 480, 1], ["civ", 1200, 1, 1]],
        subs: [
          { en: "Berlin, 4 August. Germany has declared war on Russia and France — and its armies are marching through neutral Belgium.",
            tr: "Berlin, 4 Ağustos. Almanya, Rusya ile Fransa'ya savaş ilan etti — ve orduları tarafsız Belçika'nın içinden yürüyor." },
          { who: { en: "Chancellor Bethmann Hollweg · to the British ambassador", tr: "Şansölye Bethmann Hollweg · İngiliz büyükelçisine" },
            en: "Just for a scrap of paper, Great Britain is going to make war on a kindred nation?",
            tr: "Bir kâğıt parçası uğruna mı Britanya, kardeş bir millete savaş açacak?" },
          { en: "The 'scrap of paper' is the 1839 treaty guaranteeing Belgium. Britain declares war at eleven that night.",
            tr: "O 'kâğıt parçası', Belçika'yı güvence altına alan 1839 antlaşması. Britanya o gece saat on birde savaş ilan ediyor." } ] },
      { bg: "skyline", o: { mood: "blood", lights: 1 }, pan: "rl",
        cast: [["civ", 300, 1]],
        subs: [
          { who: { en: "Sir Edward Grey · Foreign Secretary, 3 August", tr: "Sir Edward Grey · Dışişleri Bakanı, 3 Ağustos" },
            en: "The lamps are going out all over Europe; we shall not see them lit again in our life-time.",
            tr: "Bütün Avrupa'da lambalar sönüyor; onların yeniden yandığını ömrümüzde göremeyeceğiz." } ] },
      { bg: "field", o: { mood: "blood", bursts: 1, adv: { side: "de", n: 4 } }, pan: "lr", fx: ["flashes"],
        subs: [
          { en: "On the frontiers, France attacks in red trousers and white gloves — into massed artillery.",
            tr: "Sınırlarda Fransa, kırmızı pantolonlar ve beyaz eldivenlerle taarruza kalkıyor — yığınak topçunun üzerine." },
          { en: "On 22 August alone, 27,000 French soldiers die: the bloodiest single day in France's military history.",
            tr: "Yalnız 22 Ağustos günü 27.000 Fransız askeri ölüyor: Fransız askeri tarihinin en kanlı günü." },
          { en: "In the east, at Tannenberg, an entire Russian army is encircled and destroyed.",
            tr: "Doğuda, Tannenberg'de, koca bir Rus ordusu kuşatılıp yok ediliyor." } ] },
      { bg: "skyline", o: { mood: "dawn", minarets: 1, harbor: 1, ships: [["dread", 420, 0.9], ["small", 1000, 0.8]] }, pan: "zo",
        subs: [
          { en: "10 August, the Dardanelles. Two German warships, hunted across the Mediterranean, slip into Ottoman waters: Goeben and Breslau.",
            tr: "10 Ağustos, Çanakkale. Akdeniz boyunca kovalanan iki Alman savaş gemisi Osmanlı sularına süzülüyor: Goeben ile Breslau." },
          { en: "A fictitious 'sale' renames them Yavuz and Midilli. Their guns — and their admiral — now point Ottoman policy.",
            tr: "Göstermelik bir 'satışla' adları Yavuz ve Midilli oluyor. Topları — ve amiralleri — artık Osmanlı siyasetine doğrultulmuş durumda." } ] },
      { card: {
          en: { k: "“YOU WILL BE HOME BEFORE THE LEAVES FALL” ⁘", t: "They would not be", s: "— promise attributed to the Kaiser, August 1914. Continue with September." },
          tr: { k: "“YAPRAKLAR DÖKÜLMEDEN EVDE OLACAKSINIZ” ⁘", t: "Olamayacaklardı", s: "— Kayzer'e atfedilen söz, Ağustos 1914. Eylül ile devam edin." } } }
    ]
  },

  /* ---------------- SEPTEMBER 1914 ---------------- */
  m09: {
    title: { en: "The Miracle on the Marne", tr: "Marne Mucizesi" },
    reel: "09 · 1914",
    src: "Joffre's Order of the Day (6 Sep 1914); Tuchman; Herwig, The Marne",
    shots: [
      { card: {
          en: { k: "GW CINEMA · SEPTEMBER 1914", t: "The Marne", s: "The German right wing is thirty miles from Paris" },
          tr: { k: "GW SİNEMA · EYLÜL 1914", t: "Marne", s: "Alman sağ kanadı Paris'e elli kilometrede" } } },
      { bg: "street", o: { mood: "night", crowd: 0 }, pan: "lr", fx: ["fog"],
        cast: [["civ", 620, 0.95], ["woman", 900, 0.9, 1], ["officer", 1240, 1, 1]],
        subs: [
          { en: "Paris empties. The government leaves for Bordeaux; the garrison digs in.",
            tr: "Paris boşalıyor. Hükûmet Bordeaux'ya taşınıyor; garnizon mevzileniyor." },
          { en: "Then the city's taxicabs are requisitioned — six hundred of them — to rush reserves to the front by night.",
            tr: "Sonra şehrin taksilerine el konuyor — tam altı yüzüne — ihtiyatları gece cepheye taşımak için." } ] },
      { bg: "field", o: { mood: "dawn", bursts: 1, adv: { side: "uk", n: 5 } }, pan: "zi", fx: ["flashes"],
        subs: [
          { who: { en: "Gen. Joffre · Order of the Day, 6 September", tr: "Gen. Joffre · Günlük Emir, 6 Eylül" },
            en: "Troops that can advance no farther must hold the ground they have won — and die where they stand rather than give way.",
            tr: "Daha fazla ilerleyemeyen birlikler kazandıkları toprağı tutacak — ve geri çekilmektense oldukları yerde ölecektir." },
          { en: "For seven days, two million men fight along the Marne. The German armies, exhausted, their flank open, fall back.",
            tr: "Yedi gün boyunca iki milyon insan Marne boyunca çarpışıyor. Yorgun düşen, yanı açılan Alman orduları geri çekiliyor." },
          { en: "The fatal gap between the German First and Second Armies was found from the air — reconnaissance aircraft, in the war's first weeks, have already changed how wars are seen.",
            tr: "Alman Birinci ve İkinci orduları arasındaki ölümcül boşluğu havadan keşif uçakları buldu — savaşın ilk haftalarında uçak, savaşların görülme biçimini şimdiden değiştirdi." } ] },
      { bg: "trench", o: { mood: "night", flare: 1 }, pan: "zo",
        cast: [["uk", 560, 0.9], ["uk", 940, 0.85]],
        subs: [
          { en: "They stop on the heights above the river Aisne — and dig.",
            tr: "Aisne Nehri'nin üzerindeki sırtlarda duruyorlar — ve kazıyorlar." },
          { en: "The spade will rule the next four years.",
            tr: "Önümüzdeki dört yıla bel küreği hükmedecek." } ] },
      { card: {
          en: { k: "THE RACE TO THE SEA", t: "Each side reaches for the open flank", s: "Until there is no flank left — only a line from the Alps to the sea." },
          tr: { k: "DENİZE KOŞU", t: "Herkes açık kanada uzanıyor", s: "Ta ki kanat kalmayana dek — Alpler'den denize tek bir hat." } } }
    ]
  },

  /* ---------------- OCTOBER 1914 ---------------- */
  m10: {
    title: { en: "The Powder Keg", tr: "Barut Fıçısı" },
    reel: "10 · 1914",
    src: "Souchon's letter to his wife (Massie, Castles of Steel); Aksakal, The Ottoman Road to War; Rogan",
    shots: [
      { card: {
          en: { k: "GW CINEMA · OCTOBER 1914", t: "The Powder Keg", s: "Istanbul — the Golden Horn, under 'armed neutrality'" },
          tr: { k: "GW SİNEMA · EKİM 1914", t: "Barut Fıçısı", s: "İstanbul — Haliç, 'silahlı tarafsızlık' günleri" } } },
      { bg: "skyline", o: { mood: "night", minarets: 1, harbor: 1, ships: [["dread", 480, 0.85], ["small", 1060, 0.75]] }, pan: "lr",
        subs: [
          { en: "For three months the empire has balanced on the edge of the war — mobilised, allied in secret to Berlin, and unpaid.",
            tr: "Üç aydır imparatorluk savaşın kıyısında dengede duruyor — seferber, Berlin'le gizlice müttefik ve kasası boş." },
          { en: "German gold arrives in October. With it, the pressure to act. The fleet — under Admiral Souchon — steams into the Black Sea for 'manoeuvres'.",
            tr: "Alman altını ekimde geliyor. Onunla birlikte harekete geçme baskısı da. Donanma — Amiral Souchon komutasında — 'manevra' için Karadeniz'e açılıyor." } ] },
      { bg: "sea", o: { mood: "night", ships: [{ t: "dread", x: 560, s: 1, big: 1 }, { t: "small", x: 1180, s: 0.8 }] }, pan: "zi", fx: ["flashes"],
        subs: [
          { en: "Dawn, 29 October. Without any declaration of war, Ottoman warships shell Odessa, Sevastopol, Feodosia and Novorossiysk.",
            tr: "29 Ekim şafağı. Ortada hiçbir savaş ilanı yokken Osmanlı gemileri Odessa'yı, Sivastopol'u, Feodosya'yı ve Novorossiysk'i topa tutuyor." },
          { who: { en: "Admiral Souchon · letter to his wife", tr: "Amiral Souchon · eşine mektubu" },
            en: "I have thrown the Turks into the powder-keg, and kindled war between Russia and Turkey.",
            tr: "Türkleri barut fıçısının içine attım ve Rusya ile Türkiye arasında savaşı tutuşturdum." } ] },
      { bg: "palace", o: { seated: 6 }, pan: "zo",
        cast: [["fez_pt", 1230, 1, 1], ["kalpak", 420, 1]],
        subs: [
          { en: "The cabinet learns of the raid after the guns have spoken. The Grand Vizier offers Russia an apology; Russia refuses it.",
            tr: "Kabine baskını, toplar konuştuktan sonra öğreniyor. Sadrazam Rusya'ya özür öneriyor; Rusya reddediyor." },
          { who: { en: "Cavid Bey · finance minister, resigning", tr: "Cavid Bey · Maliye Nazırı, istifa ederken" }, a: 1,
            en: "Even if we win — this war will be our ruin.",
            tr: "Kazansak bile — bu savaş bizim mahvımız olacak." },
          { en: "Four ministers resign. The empire is at war.",
            tr: "Dört nazır istifa ediyor. İmparatorluk artık savaşta." } ] },
      { card: {
          en: { k: "2 NOVEMBER", t: "Russia declares war", s: "Britain and France follow on the 5th. Continue with November." },
          tr: { k: "2 KASIM", t: "Rusya savaş ilan ediyor", s: "Britanya ile Fransa 5'inde izliyor. Kasım ile devam edin." } } }
    ]
  },

  /* ---------------- NOVEMBER 1914 ---------------- */
  m11: {
    title: { en: "A World War in Earnest", tr: "Artık Gerçek Bir Dünya Savaşı" },
    reel: "11 · 1914",
    src: "Rogan, The Fall of the Ottomans; Massie; Erickson, Ordered to Die",
    shots: [
      { card: {
          en: { k: "GW CINEMA · NOVEMBER 1914", t: "A World War in Earnest", s: "Declarations, jihad, and the war's first fronts" },
          tr: { k: "GW SİNEMA · KASIM 1914", t: "Artık Gerçek Bir Dünya Savaşı", s: "Savaş ilanları, cihat ve ilk cepheler" } } },
      { bg: "podium", o: { flag: 1 }, pan: "zi",
        cast: [["fez_pt", 1250, 1, 1, 600]],
        subs: [
          { en: "Istanbul, 11–14 November. The Sultan-Caliph proclaims holy war against Britain, France and Russia.",
            tr: "İstanbul, 11–14 Kasım. Padişah-Halife; Britanya, Fransa ve Rusya'ya karşı cihat ilan ediyor." },
          { en: "The call is drafted with German encouragement — Berlin dreams of empires undermined from within.",
            tr: "Çağrı Alman teşvikiyle kaleme alınmış — Berlin, içeriden çökertilecek imparatorluklar hayalinde." },
          { en: "It will move some volunteers. It will not move the millions Berlin imagined.",
            tr: "Çağrı bir miktar gönüllüyü harekete geçirecek. Ama Berlin'in hayal ettiği milyonları asla." } ] },
      { bg: "sea", o: { mood: "night", moonx: 350, ships: [{ t: "dread", x: 500, s: 0.9, big: 1 }, { t: "dread", x: 1150, s: 0.75, sink: 1, fire: 1 }] }, pan: "rl", fx: ["flashes"],
        subs: [
          { en: "Off the coast of Chile, at Coronel, von Spee's squadron destroys a British force — the Royal Navy's first defeat in a century.",
            tr: "Şili açıklarında, Coronel'de, von Spee'nin filosu bir İngiliz filosunu yok ediyor — Kraliyet Donanması'nın bir asırdır ilk yenilgisi." },
          { en: "Good Hope and Monmouth go down with every man aboard: one thousand six hundred sailors.",
            tr: "Good Hope ile Monmouth tüm mürettebatıyla batıyor: bin altı yüz denizci." } ] },
      { bg: "desert", o: { mood: "gold", walls: 1, palms: 1 }, pan: "lr",
        cast: [["uk", 1150, 0.9], ["uk", 1290, 0.85]],
        subs: [
          { en: "At the head of the Persian Gulf, British-Indian troops land at Fao — to guard the oil — and take Basra before the month is out.",
            tr: "Basra Körfezi'nin başında İngiliz-Hint birlikleri, petrolü korumak için Fav'a çıkıyor — ve ay bitmeden Basra'yı alıyor." },
          { en: "The Ottoman Empire now faces war in the Caucasus, at the Straits, in Mesopotamia, on the Suez — at once.",
            tr: "Osmanlı artık Kafkasya'da, Boğazlar'da, Irak'ta, Süveyş'te — aynı anda savaşla yüz yüze." } ] },
      { card: {
          en: { k: "THE STRAITS ARE SHUT", t: "Russia is sealed off", s: "Grain cannot leave; munitions cannot enter. The slow strangulation begins." },
          tr: { k: "BOĞAZLAR KAPALI", t: "Rusya mühürlendi", s: "Tahıl çıkamıyor, cephane giremiyor. Yavaş boğulma başlıyor." } } }
    ]
  },

  /* ---------------- DECEMBER 1914 ---------------- */
  m12: {
    title: { en: "Snow and Silence", tr: "Kar ve Sessizlik" },
    reel: "12 · 1914",
    src: "Enver Pasha's proclamation (Turkish General Staff records); Rifleman G. Williams (IWM); Fevzi Çakmak's staff study",
    shots: [
      { card: {
          en: { k: "GW CINEMA · DECEMBER 1914", t: "Snow and Silence", s: "The Caucasus — and a Christmas on the Western Front" },
          tr: { k: "GW SİNEMA · ARALIK 1914", t: "Kar ve Sessizlik", s: "Kafkasya — ve Batı Cephesi'nde bir Noel" } } },
      { bg: "mountain", o: { mood: "night", column: 12 }, pan: "lr", fx: ["snow"],
        cast: [["kalpak_pt", 320, 1.05]],
        subs: [
          { en: "22 December. Enver Pasha hurls the Third Army through the passes toward Sarıkamış — a winter Tannenberg, on paper.",
            tr: "22 Aralık. Enver Paşa, Üçüncü Ordu'yu geçitlerden Sarıkamış'a sürüyor — kâğıt üzerinde bir kış Tannenberg'i." },
          { who: { en: "Enver Pasha · proclamation to the Third Army", tr: "Enver Paşa · Üçüncü Ordu'ya beyannamesi" },
            en: "Soldiers! I have visited you all. I saw that you have no sandals on your feet, no coat on your back. But the enemy before you is afraid of you. Soon we shall attack — and enter the Caucasus.",
            tr: "Askerler! Hepinizi ziyaret ettim. Ayağınızda çarığınız, sırtınızda paltonuz olmadığını gördüm. Fakat karşınızdaki düşman sizden korkuyor. Yakın zamanda saldırarak Kafkasya'ya gireceğiz!" } ] },
      { bg: "mountain", o: { mood: "night", column: 14 }, pan: "zi", fx: ["snow", "fog"],
        subs: [
          { en: "The flanking corps march through the Allahuekber mountains — roadless, at thirty degrees below zero, in summer uniforms.",
            tr: "Kuşatma kolorduları Allahuekber Dağları'ndan yürüyor — yolsuz arazide, sıfırın altında otuz derecede, yazlık üniformalarla." },
          { en: "Whole divisions lie down in the snow before the battle is even joined.",
            tr: "Daha muharebe başlamadan tümenler karın içinde kalıyor." } ] },
      { bg: "trench", o: { mood: "night", flare: 0 }, pan: "zo", fx: ["snow"],
        cast: [["uk", 480, 0.9], ["de", 1060, 0.9, 1], ["uk", 700, 0.82], ["de", 880, 0.8, 1]],
        subs: [
          { who: { en: "Rifleman Graham Williams · Christmas Eve, Flanders", tr: "Er Graham Williams · Noel arifesi, Flandre" },
            en: "First the Germans would sing one of their carols, and then we would sing one of ours.",
            tr: "Önce Almanlar kendi ilahilerinden birini söylüyor, sonra biz bizimkilerden birini söylüyorduk." },
          { en: "On Christmas Day, men climb out, shake hands, bury their dead, exchange tobacco. It will never be allowed again.",
            tr: "Noel günü askerler siperlerden çıkıyor, el sıkışıyor, ölülerini gömüyor, tütün değiş tokuş ediyor. Bir daha asla izin verilmeyecek." } ] },
      { card: {
          en: { k: "THE YEAR CLOSES", t: "A million men are already dead", s: "And the war is five months old. Continue with 1915." },
          tr: { k: "YIL KAPANIYOR", t: "Bir milyon insan çoktan öldü", s: "Ve savaş daha beş aylık. 1915 ile devam edin." } } }
    ]
  }
};
