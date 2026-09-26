/* GW CINEMA — screenplays for 1916 (researched, subtitled; EN/TR) */
window.GW_FILMS = {

  /* ---------------- JANUARY ---------------- */
  m01: {
    title: { en: "Gallipoli Closed", tr: "Gelibolu Kapanıyor" },
    reel: "01 · 1916",
    src: "Aspinall-Oglander; Erickson; İlber Ortaylı's published lectures",
    shots: [
      { card: {
          en: { k: "GW CINEMA · JANUARY 1916", t: "Gallipoli Closed", s: "Helles, the night of 8–9 January" },
          tr: { k: "GW SİNEMA · OCAK 1916", t: "Gelibolu Kapanıyor", s: "Seddülbahir, 8–9 Ocak gecesi" } } },
      { bg: "sea", o: { mood: "night", moonx: 350, ships: [{ t: "boat", x: 820, s: 1 }, { t: "small", x: 1250, s: 0.8 }] }, pan: "zo", fx: ["fog"],
        subs: [
          { en: "The last boats pull away from Helles. After eight and a half months, the Gallipoli campaign is over.",
            tr: "Son filikalar Seddülbahir'den açılıyor. Sekiz buçuk ayın sonunda Çanakkale Muharebeleri bitti." },
          { en: "Each side has suffered roughly a quarter of a million casualties. Ottoman dead: 56,000–87,000. Allied dead: 44,000–56,000.",
            tr: "İki taraf da aşağı yukarı çeyrek milyon zayiat verdi. Osmanlı ölüsü: 56–87 bin. Müttefik ölüsü: 44–56 bin." },
          { en: "Among the fallen: thousands of teachers, students and educated men a young country will one day miss.",
            tr: "Düşenler arasında: genç bir ülkenin bir gün yokluğunu duyacağı binlerce öğretmen, öğrenci, okumuş insan." } ] },
      { card: {
          en: { k: "A HISTORIAN'S NOTE ⁘", t: "“A cadre of well-schooled young officers carried this war beyond expectation — and would found a republic.”", s: "— after İlber Ortaylı. Mustafa Kemal's generation graduates from Gallipoli." },
          tr: { k: "TARİHÇİ NOTU ⁘", t: "“İyi yetişmiş genç subay kadrosu bu savaşı umulmayacak kadar başarıyla götürdü — ve bir cumhuriyet kuracaktı.”", s: "— İlber Ortaylı'dan naklen. Mustafa Kemal'in kuşağı Gelibolu'dan mezun oluyor." } } },
      { bg: "trench", o: { mood: "dawn", flare: 0 }, pan: "zo", fx: ["fog"],
        cast: [["tr", 540, 0.9], ["kalpak_pt", 380, 0.95]],
        subs: [
          { en: "At first light, Ottoman patrols walk down onto silent beaches: smoking dugouts, tinned rations, rifles rigged with water-cans — and not one enemy soldier.",
            tr: "İlk ışıkla Osmanlı devriyeleri sessiz kumsallara iniyor: tüten sığınaklar, konserveler, su tenekeli tüfekler — ve tek bir düşman askeri yok." },
          { who: { en: "attributed to Atatürk · words of 1934", tr: "Atatürk'e atfedilen · 1934 sözleri" }, a: 1,
            en: "There is no difference between the Johnnies and the Mehmets to us where they lie side by side, here in this country of ours… they have become our sons as well.",
            tr: "Bu memleketin toprakları üstünde kanlarını döken kahramanlar! Burada dost bir vatanın toprağındasınız… Sizler artık bizim de evlatlarımızsınız." },
          { en: "Every 25 April since, at dawn, Australians and New Zealanders keep vigil on these shores. The whole peninsula is one memorial now.",
            tr: "O günden beri her 25 Nisan şafağında Avustralyalılar ve Yeni Zelandalılar bu kıyılarda nöbet tutuyor. Bütün yarımada artık tek bir anıt." } ] },
      { card: {
          en: { k: "MEANWHILE AT VERDUN", t: "German railways stockpile shells in secret", s: "The operation's code-name: 'Gericht' — judgement. Continue with February." },
          tr: { k: "BU ARADA VERDUN'DE", t: "Alman demiryolları gizlice mermi yığıyor", s: "Harekâtın kod adı: 'Gericht' — hüküm. Şubat ile devam edin." } } }
    ]
  },

  /* ---------------- FEBRUARY ---------------- */
  m02: {
    title: { en: "Verdun — and the Loss of Erzurum", tr: "Verdun — ve Erzurum'un Kaybı" },
    reel: "02 · 1916",
    src: "Horne, The Price of Glory; Falkenhayn's memoirs (the disputed 'Christmas memorandum'); Pétain's Order of 10 April",
    shots: [
      { card: {
          en: { k: "GW CINEMA · FEBRUARY 1916", t: "They Shall Not Pass", s: "Verdun, 21 February — 1,200 guns open fire" },
          tr: { k: "GW SİNEMA · ŞUBAT 1916", t: "Geçemeyecekler", s: "Verdun, 21 Şubat — 1.200 top ateş açıyor" } } },
      { bg: "field", o: { mood: "blood", bursts: 1 }, pan: "zi", fx: ["flashes", "quake", "embers"],
        subs: [
          { en: "At dawn the heaviest bombardment yet seen falls on the little fortress city. Forests are erased from the map.",
            tr: "Şafakta, o güne dek görülmüş en ağır bombardıman küçük kale şehrinin üzerine iniyor. Ormanlar haritadan siliniyor." },
          { who: { en: "Falkenhayn · his postwar account of the plan", tr: "Falkenhayn · plana dair savaş sonrası anlatımı" }, a: 1,
            en: "France must be made to throw in every man she has. Her forces will bleed to death.",
            tr: "Fransa elindeki her insanı buraya sürmeye mecbur bırakılmalı. Kuvvetleri kan kaybından ölecek." },
          { en: "Four days in, the 'impregnable' Fort Douaumont falls without a fight — to a handful of German pioneers.",
            tr: "Dördüncü günde 'zapt edilemez' Douaumont Tabyası tek kurşun atılmadan düşüyor — bir avuç Alman istihkâmcıya." } ] },
      { bg: "field", o: { mood: "night", bursts: 0 }, pan: "lr", fx: ["fog"],
        cast: [["officer_pt", 300, 1.05], ["uk", 700, 0.85], ["uk", 850, 0.8]],
        subs: [
          { en: "France gives the sector to Pétain. He organises the one road in — the Sacred Way — and rotates whole divisions through the furnace.",
            tr: "Fransa kesimi Pétain'e veriyor. O, içeri giren tek yolu — Kutsal Yol'u — örgütlüyor ve tümenleri fırının içinden nöbetleşe geçiriyor." },
          { who: { en: "Pétain · Order of the Day", tr: "Pétain · Günlük Emir" },
            en: "Courage! We shall get them! — Courage, on les aura!",
            tr: "Cesaret! Onları alt edeceğiz! — Courage, on les aura!" } ] },
      { bg: "mountain", o: { mood: "night", fort: 1, column: 10 }, pan: "rl", fx: ["snow"],
        subs: [
          { en: "Five days before Verdun opened, on the far side of Europe: Yudenich's Russians storm Erzurum, the great fortress of the east.",
            tr: "Verdun açılmadan beş gün önce, Avrupa'nın öbür ucunda: Yudeniç'in Rusları doğunun büyük kalesi Erzurum'u alıyor." },
          { en: "The road into Anatolia lies open. Columns of refugees move west through the snow.",
            tr: "Anadolu'ya giden yol açık. Mülteci kafileleri kar içinde batıya yürüyor." } ] },
      { card: {
          en: { k: "TEN MONTHS OF THIS FOLLOW", t: "Verdun", s: "Some 300,000 men of both nations will die on this ground. Continue with March." },
          tr: { k: "BUNUN ON AYI GELECEK", t: "Verdun", s: "İki milletten yaklaşık 300 bin insan bu toprakta ölecek. Mart ile devam edin." } } }
    ]
  },

  /* ---------------- MARCH ---------------- */
  m03: {
    title: { en: "Mud at Naroch", tr: "Naroch'ta Çamur" },
    reel: "03 · 1916",
    src: "Stone, The Eastern Front; Horne",
    shots: [
      { card: {
          en: { k: "GW CINEMA · MARCH 1916", t: "The Allies Keep Their Word", s: "— and learn what promises cost" },
          tr: { k: "GW SİNEMA · MART 1916", t: "Müttefikler Sözünü Tutuyor", s: "— ve sözün bedelini öğreniyor" } } },
      { bg: "field", o: { mood: "steel", bursts: 1 }, pan: "lr", fx: ["rain", "fog"],
        subs: [
          { en: "To relieve Verdun, Russia attacks at Lake Naroch — straight into the spring thaw.",
            tr: "Verdun'ü rahatlatmak için Rusya, Naroch Gölü'nde taarruza geçiyor — dosdoğru bahar çamurunun içine." },
          { en: "Guns sink, men wade, nothing moves. Perhaps 100,000 Russians are lost for no gain at all.",
            tr: "Toplar batıyor, askerler suda yürüyor, hiçbir şey ilerlemiyor. Belki 100 bin Rus, hiçbir kazanım olmadan kaybediliyor." },
          { en: "At Verdun the battle spreads to hills whose names need no translation: Le Mort-Homme — the Dead Man.",
            tr: "Verdun'de muharebe, adları çeviri istemeyen tepelere yayılıyor: Le Mort-Homme — Ölü Adam." } ] },
      { bg: "field", o: { mood: "blood", bursts: 1 }, pan: "rl", fx: ["flashes", "rain"],
        subs: [
          { en: "On the Meuse's left bank the fight settles onto two hills for three months: Le Mort-Homme and Côte 304 change hands, crest by crest.",
            tr: "Meuse'ün sol yakasında muharebe üç ay boyunca iki tepeye kilitleniyor: Mort-Homme ile 304 Rakımlı Tepe, sırt sırt el değiştiriyor." },
          { en: "Pétain's 'noria' keeps France sane: divisions rotate through the furnace before they break. In the end, 259 of the army's 330 infantry regiments will have passed through Verdun.",
            tr: "Pétain'in 'noria' düzeni Fransa'yı ayakta tutuyor: tümenler kırılmadan fırından nöbetleşe geçiriliyor. Sonunda ordunun 330 piyade alayından 259'u Verdun'den geçmiş olacak." },
          { en: "It is this spring that a phrase enters the French language for good: 'They shall not pass.'",
            tr: "Fransızcaya bir sözün kesin olarak yerleştiği bahar, bu bahar: 'Geçemeyecekler.'" } ] },
      { card: {
          en: { k: "AND AT KUT", t: "The relief attacks fail, one after another", s: "Inside the town, the food is nearly gone. Continue with April." },
          tr: { k: "VE KÛT'TA", t: "Kurtarma taarruzları birbiri ardına kırılıyor", s: "Kasabanın içinde yiyecek bitmek üzere. Nisan ile devam edin." } } }
    ]
  },

  /* ---------------- APRIL ---------------- */
  m04: {
    title: { en: "Dublin Rises, Kut Falls", tr: "Dublin Ayaklanıyor, Kût Düşüyor" },
    reel: "04 · 1916",
    src: "Townshend's farewell communiqué; Proclamation of the Irish Republic; Erickson; Crowley, Kut 1916",
    shots: [
      { card: {
          en: { k: "GW CINEMA · APRIL 1916", t: "Two Sieges", s: "A post office in Dublin — a town on the Tigris" },
          tr: { k: "GW SİNEMA · NİSAN 1916", t: "İki Kuşatma", s: "Dublin'de bir postane — Dicle'de bir kasaba" } } },
      { bg: "street", o: { mood: "blood", ruin: 1, crowd: 0, banners: 1 }, pan: "zi", fx: ["embers", "flashes"],
        cast: [["civ", 520, 0.95], ["uk", 1240, 0.9, 1]],
        subs: [
          { en: "Easter Monday, Dublin. Irish republicans seize the General Post Office and proclaim a republic.",
            tr: "Paskalya Pazartesisi, Dublin. İrlandalı cumhuriyetçiler Merkez Postane'yi ele geçirip cumhuriyet ilan ediyor." },
          { who: { en: "Proclamation of the Irish Republic · Easter 1916", tr: "İrlanda Cumhuriyeti Bildirisi · Paskalya 1916" },
            en: "Ireland, through us, summons her children to her flag, and strikes for her freedom.",
            tr: "İrlanda, bizim aracılığımızla evlatlarını bayrağına çağırıyor ve hürriyeti için vuruyor." },
          { en: "The rising is crushed in a week. The executions that follow turn its failure into a founding sacrifice.",
            tr: "Ayaklanma bir haftada eziliyor. Ardından gelen idamlar, yenilgiyi kurucu bir fedakârlığa dönüştürüyor." } ] },
      { bg: "desert", o: { mood: "gold", walls: 1 }, pan: "lr", fx: ["fog"],
        cast: [["uk", 600, 0.9], ["tr", 1150, 0.95, 1], ["tr", 1300, 0.9, 1]],
        subs: [
          { en: "Kut al-Amara, 29 April. After 147 days of siege and four failed relief expeditions — 23,000 casualties — the garrison surrenders.",
            tr: "Kût'ül-Amâre, 29 Nisan. 147 günlük kuşatmanın ve 23 bin zayiata mal olan dört başarısız kurtarma seferinin ardından garnizon teslim oluyor." },
          { who: { en: "Gen. Townshend · farewell communiqué", tr: "Gen. Townshend · veda tebliği" },
            en: "Whatever has happened, my comrades, you can only be proud of yourselves.",
            tr: "Ne olmuş olursa olsun, silah arkadaşlarım, kendinizle ancak gurur duyabilirsiniz." },
          { en: "Thirteen thousand British and Indian troops go into captivity — the largest British surrender in history to that day. Nearly half will die on the marches into Anatolia.",
            tr: "On üç bin İngiliz ve Hint askeri esarete gidiyor — o güne dek İngiliz tarihinin en büyük teslimiyeti. Yarıya yakını Anadolu'ya yürüyüşlerde ölecek." },
          { en: "Before the white flag, London had secretly offered two million pounds and captured guns for the garrison's release; Aubrey Herbert and T. E. Lawrence carried the offer upriver. Halil Pasha refused it.",
            tr: "Beyaz bayraktan önce Londra, garnizonun salıverilmesi için gizlice iki milyon sterlin ve toplar önermişti; teklifi nehirden Aubrey Herbert ile T. E. Lawrence götürdü. Halil Paşa reddetti." } ] },
      { card: {
          en: { k: "VICTORY AND SHADOW", t: "Kut stands beside Çanakkale in Ottoman memory", s: "Its prisoners' fate stains the ledger. Honest history keeps both. Continue with May." },
          tr: { k: "ZAFER VE GÖLGESİ", t: "Kût, Osmanlı hafızasında Çanakkale'nin yanındadır", s: "Esirlerinin akıbeti deftere gölge düşürür. Dürüst tarih ikisini de tutar. Mayıs ile devam edin." } } }
    ]
  },

  /* ---------------- MAY ---------------- */
  m05: {
    title: { en: "Secret Maps and the Clash of Fleets", tr: "Gizli Haritalar ve Filoların Çarpışması" },
    reel: "05 · 1916",
    src: "Sykes to the War Committee (16 Dec 1915); Beatty at Jutland (Chatfield's account); Massie, Castles of Steel",
    shots: [
      { card: {
          en: { k: "GW CINEMA · MAY 1916", t: "Lines and Battle Lines", s: "A map room in London — the North Sea off Jutland" },
          tr: { k: "GW SİNEMA · MAYIS 1916", t: "Çizgiler ve Cepheler", s: "Londra'da bir harita odası — Jutland açıkları" } } },
      { bg: "map", o: { region: "anatolia", pins: [[560, 420], [980, 430], [760, 300]], line: "480,460 760,430 1050,450" }, pan: "zi",
        cast: [["officer_pt", 1180, 1, 1], ["civ", 420, 0.95]],
        subs: [
          { who: { en: "Sir Mark Sykes · to the War Committee", tr: "Sir Mark Sykes · Savaş Komitesi'ne" },
            en: "I should like to draw a line from the 'e' in Acre to the last 'k' in Kirkuk.",
            tr: "Akkâ'daki 'e' harfinden Kerkük'teki son 'k' harfine bir çizgi çekmek isterim." },
          { en: "On 16 May, Sykes and Picot initial the secret agreement dividing the Ottoman Middle East into British and French spheres.",
            tr: "16 Mayıs'ta Sykes ile Picot, Osmanlı Ortadoğusu'nu İngiliz ve Fransız nüfuz alanlarına bölen gizli anlaşmayı paraflıyor." },
          { en: "The region still lives with the line.",
            tr: "Bölge o çizgiyle hâlâ yaşıyor." },
          { en: "Russia assents in a separate exchange of notes — its promised share is Constantinople and the Straits: the oldest dream of the Tsars, on paper at last.",
            tr: "Rusya ayrı bir nota teatisiyle onay veriyor — vaat edilen payı İstanbul ve Boğazlar: Çarların en eski rüyası, nihayet kâğıt üzerinde." } ] },
      { bg: "sea", o: { mood: "steel", ships: [{ t: "dread", x: 350, s: 0.95, big: 1 }, { t: "dread", x: 800, s: 0.8 }, { t: "dread", x: 1250, s: 0.9, fire: 1 }] }, pan: "lr", fx: ["flashes", "quake"],
        subs: [
          { en: "31 May, Jutland: 250 warships — the only full battle of the dreadnought fleets. Beatty's battlecruisers begin exploding.",
            tr: "31 Mayıs, Jutland: 250 savaş gemisi — dretnot filolarının tek büyük muharebesi. Beatty'nin muharebe kruvazörleri infilak etmeye başlıyor." },
          { who: { en: "Adm. Beatty · to his flag captain", tr: "Amiral Beatty · sancak süvarisine" },
            en: "There seems to be something wrong with our bloody ships today, Chatfield.",
            tr: "Bugün bizim kahrolası gemilerde bir terslik var, Chatfield." },
          { en: "Britain loses more ships and twice the men. Germany's fleet escapes — and never seriously comes out again.",
            tr: "Britanya daha çok gemi ve iki kat insan kaybediyor. Alman filosu kurtuluyor — ve bir daha ciddi biçimde denize çıkmıyor." },
          { en: "Three battlecruisers — Indefatigable, Queen Mary, Invincible — vanish in magazine explosions, each taking a thousand men. Speed of fire had been bought at the price of safe ammunition handling.",
            tr: "Üç muharebe kruvazörü — Indefatigable, Queen Mary, Invincible — cephanelik infilaklarıyla yok oluyor; her biri bin adamıyla. Atış hızı, güvenli cephane düzeninden çalınarak satın alınmıştı." } ] },
      { card: {
          en: { k: "AN AMERICAN VERDICT", t: "“The German fleet has assaulted its jailer — but it is still in jail.”", s: "Continue with June: Brusilov, Kitchener, and the Arab Revolt." },
          tr: { k: "BİR AMERİKAN HÜKMÜ", t: "“Alman filosu gardiyanına saldırdı — ama hâlâ hapiste.”", s: "Haziran ile devam edin: Brusilov, Kitchener ve Arap İsyanı." } } }
    ]
  },

  /* ---------------- JUNE ---------------- */
  m06: {
    title: { en: "Brusilov's Hammer", tr: "Brusilov'un Çekici" },
    reel: "06 · 1916",
    src: "Stone; Rogan; Dockrill; Royal Navy records on HMS Hampshire",
    shots: [
      { card: {
          en: { k: "GW CINEMA · JUNE 1916", t: "The Hammer Falls", s: "Galicia — the Orkneys — the Hejaz" },
          tr: { k: "GW SİNEMA · HAZİRAN 1916", t: "Çekiç İniyor", s: "Galiçya — Orkney — Hicaz" } } },
      { bg: "field", o: { mood: "dawn", bursts: 1, adv: { side: "uk", n: 6 } }, pan: "lr", fx: ["flashes"],
        subs: [
          { en: "4 June. Brusilov attacks along three hundred kilometres at once — short bombardment, surprise everywhere, no single point to reinforce.",
            tr: "4 Haziran. Brusilov, üç yüz kilometrede birden saldırıyor — kısa bombardıman, her yerde baskın, takviye edilecek tek bir nokta yok." },
          { en: "Austria-Hungary's front caves in. Within weeks the Habsburg army has lost three-quarters of a million men.",
            tr: "Avusturya-Macaristan cephesi çöküyor. Birkaç haftada Habsburg ordusu, dörtte üç milyon insan kaybediyor." },
          { en: "It is Russia's greatest victory of the war. It will also be the last.",
            tr: "Bu, Rusya'nın savaştaki en büyük zaferi. Aynı zamanda sonuncusu olacak." } ] },
      { bg: "sea", o: { mood: "night", moonx: 1250, mine: [700], ships: [{ t: "dread", x: 450, s: 0.9, sink: 1 }] }, pan: "zi", fx: ["rain"],
        subs: [
          { en: "5 June, off Orkney: HMS Hampshire, bound for Russia, strikes a mine in a gale.",
            tr: "5 Haziran, Orkney açıkları: Rusya'ya gitmekte olan HMS Hampshire, fırtınada mayına çarpıyor." },
          { en: "Among the drowned: Lord Kitchener himself — the face on a million recruiting posters.",
            tr: "Boğulanlar arasında: bizzat Lord Kitchener — bir milyon askere alma afişinin yüzü." } ] },
      { bg: "desert", o: { mood: "gold", walls: 1, camels: 3 }, pan: "rl",
        subs: [
          { en: "And in the Hejaz, Sharif Hussein of Mecca raises revolt against the Sultan-Caliph — encouraged by British promises of an Arab kingdom.",
            tr: "Ve Hicaz'da Mekke Şerifi Hüseyin, Padişah-Halife'ye karşı isyan bayrağını açıyor — bir Arap krallığı vaat eden İngiliz teşvikleriyle." },
          { en: "Promises which, on a map in London, Sykes and Picot have already quietly contradicted.",
            tr: "Londra'daki bir haritada Sykes ile Picot'nun çoktan sessizce yalanladığı vaatlerle." } ] },
      { card: {
          en: { k: "ON THE SOMME", t: "A seven-day bombardment begins", s: "A million and a half shells. Continue with July." },
          tr: { k: "SOMME'DA", t: "Yedi günlük bombardıman başlıyor", s: "Bir buçuk milyon mermi. Temmuz ile devam edin." } } }
    ]
  },

  /* ---------------- JULY ---------------- */
  m07: {
    title: { en: "The First Day on the Somme", tr: "Somme'un İlk Günü" },
    reel: "07 · 1916",
    src: "Middlebrook, The First Day on the Somme; Sassoon's diary (1 July); Philpott",
    shots: [
      { card: {
          en: { k: "GW CINEMA · JULY 1916", t: "Zero Hour", s: "7.30 a.m., 1 July 1916 — the whistles blow" },
          tr: { k: "GW SİNEMA · TEMMUZ 1916", t: "Sıfır Saati", s: "1 Temmuz 1916, 07.30 — düdükler çalıyor" } } },
      { bg: "trench", o: { mood: "dawn", flare: 0 }, pan: "zi",
        cast: [["uk", 420, 0.92], ["uk", 640, 0.88], ["uk", 900, 0.9], ["officer_pt", 1180, 0.95, 1]],
        subs: [
          { en: "The bombardment lifts. Thirteen divisions climb their ladders and walk — walk, as ordered — toward the German wire.",
            tr: "Bombardıman ileri kayıyor. On üç tümen merdivenlerden çıkıyor ve emredildiği gibi — yürüyerek — Alman tellerine ilerliyor." },
          { en: "Much of the wire is uncut. The deep dugouts have kept the machine-gunners alive. They are already running up the steps.",
            tr: "Tellerin çoğu kesilmemiş. Derin sığınaklar makineli tüfekçileri sağ tutmuş. Merdivenleri şimdiden koşarak çıkıyorlar." },
          { en: "At 7.20 the great Hawthorn Ridge mine goes up — ten minutes early, and filmed by Geoffrey Malins: the most famous shot of the war, and a ten-minute warning handed to the defenders.",
            tr: "7.20'de büyük Hawthorn Sırtı lağımı ateşleniyor — on dakika erken ve Geoffrey Malins'in kamerasıyla: savaşın en ünlü görüntüsü ve savunmacılara verilmiş on dakikalık bir ihbar." } ] },
      { bg: "field", o: { mood: "blood", bursts: 1, adv: { side: "uk", n: 6 } }, pan: "lr", fx: ["flashes"],
        subs: [
          { who: { en: "Siegfried Sassoon · diary, 1 July", tr: "Siegfried Sassoon · günlük, 1 Temmuz" },
            en: "I am staring at a sunlit picture of Hell.",
            tr: "Güneş vurmuş bir cehennem tablosuna bakıyorum." },
          { en: "By nightfall the British Army has lost 57,470 men — 19,240 of them dead. The worst day in its history.",
            tr: "Gece olduğunda İngiliz ordusu 57.470 insan kaybetmiş durumda — 19.240'ı ölü. Tarihinin en kara günü." },
          { en: "The volunteer 'Pals' battalions' die street by street, workplace by workplace, together.",
            tr: "Gönüllü 'ahbap taburları' sokak sokak, işyeri işyeri, hep birlikte ölüyor." },
          { en: "At Beaumont-Hamel the Newfoundland Regiment goes forward around 800 strong. At roll-call next morning, sixty-eight answer. An island grieves to this day.",
            tr: "Beaumont-Hamel'de Newfoundland Alayı 800 dolayında mevcutla ileri atılıyor. Ertesi sabah yoklamada altmış sekiz kişi 'burada' diyor. Bir ada bugün hâlâ yas tutuyor." } ] },
      { card: {
          en: { k: "THE BATTLE DOES NOT END", t: "It grinds on until November", s: "Meanwhile in the east, Bayburt and Erzincan fall to Russia. Continue with August." },
          tr: { k: "MUHAREBE BİTMİYOR", t: "Kasıma kadar öğüterek sürüyor", s: "Bu arada doğuda Bayburt ile Erzincan Rusya'nın eline geçiyor. Ağustos ile devam edin." } } }
    ]
  },

  /* ---------------- AUGUST ---------------- */
  m08: {
    title: { en: "Romania's Wager", tr: "Romanya'nın Kumarı" },
    reel: "08 · 1916",
    src: "Herwig; Watson; Turkish General Staff records (Bitlis–Muş)",
    shots: [
      { card: {
          en: { k: "GW CINEMA · AUGUST 1916", t: "The Wager", s: "Bucharest chooses its moment" },
          tr: { k: "GW SİNEMA · AĞUSTOS 1916", t: "Kumar", s: "Bükreş anını seçiyor" } } },
      { bg: "palace", o: { seated: 6 }, pan: "zi",
        subs: [
          { en: "27 August. Impressed by Brusilov and tempted by Transylvania, Romania declares war — and invades Hungary that night.",
            tr: "27 Ağustos. Brusilov'dan etkilenen ve Transilvanya'ya heveslenen Romanya savaş ilan ediyor — ve aynı gece Macaristan'a giriyor." },
          { who: { en: "Wilhelm II · on hearing the news", tr: "II. Wilhelm · haberi alınca" }, a: 1,
            en: "The war is lost!",
            tr: "Savaş kaybedilmiştir!" },
          { en: "It is not — but Falkenhayn is finished. Hindenburg and Ludendorff take command of Germany's war, and increasingly of Germany.",
            tr: "Kaybedilmedi — ama Falkenhayn bitti. Almanya'nın savaşını, giderek Almanya'nın kendisini, Hindenburg ile Ludendorff devralıyor." },
          { en: "Romania marches with twenty-three divisions of brave infantry — and the artillery, doctrine and railways of a war forty years gone.",
            tr: "Romanya, yirmi üç tümenlik cesur piyadeyle yürüyor — ama kırk yıl öncesinin topçusu, öğretisi ve demiryollarıyla." } ] },
      { bg: "mountain", o: { mood: "dawn", column: 10 }, pan: "rl",
        cast: [["kalpak_pt", 350, 1]],
        subs: [
          { en: "On the Caucasus front, a corps under Mustafa Kemal — fresh from Gallipoli — retakes Muş and Bitlis from the Russians.",
            tr: "Kafkas cephesinde, Çanakkale'den yeni gelen Mustafa Kemal'in kolordusu, Muş ile Bitlis'i Ruslardan geri alıyor." },
          { en: "One of the few Ottoman bright spots in a dark eastern year.",
            tr: "Karanlık bir doğu yılında Osmanlı'nın az sayıdaki parlak anından biri." },
          { en: "Promoted that spring at thirty-five, Mustafa Kemal is the army's youngest pasha. Bitlis and Muş are his answer, on a second front, to those who thought Anafartalar was luck.",
            tr: "O bahar otuz beş yaşında paşalığa yükselen Mustafa Kemal, ordunun en genç paşası. Bitlis ile Muş; Anafartalar'ı şans sayanlara ikinci bir cepheden verdiği cevap." } ] },
      { card: {
          en: { k: "AND FOR ROMANIA", t: "The wager looks shrewd for two weeks", s: "Then Falkenhayn and Mackensen arrive. Continue with September." },
          tr: { k: "ROMANYA İÇİNSE", t: "Kumar iki hafta akıllıca görünüyor", s: "Sonra Falkenhayn ile Mackensen geliyor. Eylül ile devam edin." } } }
    ]
  },

  /* ---------------- SEPTEMBER ---------------- */
  m09: {
    title: { en: "The Tank Crawls Onto the Stage", tr: "Tank Sahneye Çıkıyor" },
    reel: "09 · 1916",
    src: "RFC contact report, Flers, 15 Sep 1916; Pidgeon, Tanks at Flers",
    shots: [
      { card: {
          en: { k: "GW CINEMA · SEPTEMBER 1916", t: "The Landships", s: "Flers-Courcelette, 15 September" },
          tr: { k: "GW SİNEMA · EYLÜL 1916", t: "Kara Gemileri", s: "Flers-Courcelette, 15 Eylül" } } },
      { bg: "field", o: { mood: "dawn", bursts: 1, adv: { side: "uk", n: 4 } }, pan: "lr", fx: ["fog", "flashes"],
        cast: [["tank", 1050, 0.9], ["tank", 500, 0.6]],
        subs: [
          { en: "Forty-nine armoured 'landships' lurch into battle for the first time. Most break down or ditch.",
            tr: "Kırk dokuz zırhlı 'kara gemisi' ilk kez muharebeye yalpalayarak giriyor. Çoğu arızalanıyor ya da hendeğe saplanıyor." },
          { who: { en: "Royal Flying Corps · contact report", tr: "Kraliyet Uçuş Kolordusu · temas raporu" },
            en: "A tank is walking up the High Street of Flers with the British Army cheering behind it.",
            tr: "Bir tank, Flers ana caddesinde yürüyor; ardında İngiliz ordusu tezahürat yapıyor." },
          { en: "The machine will need two more years to matter. But the future of land war has shown its face.",
            tr: "Makinenin kesin sonuç alması için iki yıl daha gerekecek. Ama kara savaşının geleceği yüzünü gösterdi." } ] },
      { bg: "field", o: { mood: "steel", wrecks: 1 }, pan: "zo", fx: ["fog"],
        cast: [["uk", 400, 0.9], ["officer_pt", 560, 0.95]],
        subs: [
          { en: "The ledger of the first tank day: of forty-nine machines, thirty-two reached the start line, nine crossed the German trenches. The rest lie ditched or broken in the mud.",
            tr: "İlk tank gününün defteri: kırk dokuz makineden otuz ikisi başlangıç hattına ulaştı, dokuzu Alman siperlerini aştı. Gerisi çamurda saplanmış ya da arızalı yatıyor." },
          { en: "Inside each: eight men, fifty degrees of heat, engine fumes — and carrier pigeons for a radio.",
            tr: "Her birinin içinde: sekiz adam, elli derece sıcak, motor dumanı — ve telsiz yerine posta güvercinleri." },
          { en: "Berlin reads the reports and is unimpressed: Germany will build barely twenty tanks of its own. The bill for that judgement falls due in 1918.",
            tr: "Berlin raporları okuyor ve etkilenmiyor: Almanya kendi tankından topu topu yirmi tane üretecek. Bu hükmün faturası 1918'de kesilecek." } ] },
      { card: {
          en: { k: "IN THE DOBRUJA", t: "Mackensen's counterblow — Bulgarians, Germans, and an Ottoman corps", s: "Romania's nightmare begins. Continue with October." },
          tr: { k: "DOBRUCA'DA", t: "Mackensen'in karşı darbesi — Bulgarlar, Almanlar ve bir Osmanlı kolordusu", s: "Romanya'nın kâbusu başlıyor. Ekim ile devam edin." } } }
    ]
  },

  /* ---------------- OCTOBER ---------------- */
  m10: {
    title: { en: "Verdun Turns", tr: "Verdun Dönüyor" },
    reel: "10 · 1916",
    src: "French communiqué of 24 Oct 1916; Horne",
    shots: [
      { card: {
          en: { k: "GW CINEMA · OCTOBER 1916", t: "Douaumont Retaken", s: "The 'school of Verdun' answers February" },
          tr: { k: "GW SİNEMA · EKİM 1916", t: "Douaumont Geri Alınıyor", s: "'Verdun okulu' şubata cevap veriyor" } } },
      { bg: "field", o: { mood: "night", bursts: 1, adv: { side: "uk", n: 5 } }, pan: "zi", fx: ["flashes", "rain"],
        subs: [
          { en: "24 October. Behind a creeping barrage timed to the minute, fresh colonial divisions retake in hours what was lost in February in a quarter of one.",
            tr: "24 Ekim. Dakikası dakikasına ayarlanmış yürüyen barajın ardında taze sömürge tümenleri, şubatta çeyrek saatte kaybedileni saatler içinde geri alıyor." },
          { who: { en: "French communiqué · that evening", tr: "Fransız resmî tebliği · o akşam" },
            en: "Douaumont is retaken.",
            tr: "Douaumont geri alınmıştır." },
          { en: "The counterstroke's author, General Nivelle, becomes a national hero overnight. France will pay for that in April.",
            tr: "Karşı darbenin mimarı General Nivelle bir gecede milli kahraman oluyor. Fransa bunun bedelini nisanda ödeyecek." } ] },
      { bg: "skyline", o: { mood: "blood", harbor: 1, nomoon: 1, fires: 1, ships: [["small", 500, 0.8], ["dread", 1000, 0.7]] }, pan: "lr", fx: ["embers"],
        subs: [
          { en: "On the Black Sea the same week: Mackensen's Bulgarians, Germans and Ottomans storm into Constanța. The grain silos of Romania's great port burn along the waterfront.",
            tr: "Aynı hafta Karadeniz'de: Mackensen'in Bulgarları, Almanları ve Osmanlıları Köstence'ye dalıyor. Romanya'nın büyük limanında tahıl siloları rıhtım boyunca yanıyor." },
          { en: "Falkenhayn forces the mountain passes from the north-west, Mackensen presses from the south. Bucharest is caught between closing pincers.",
            tr: "Falkenhayn kuzeybatıdan dağ geçitlerini zorluyor, Mackensen güneyden bastırıyor. Bükreş, kapanan bir kıskacın arasında." },
          { en: "Romania's wheat and oil will feed the Central Powers through the blockade's leanest winters — the campaign's real prize.",
            tr: "Romanya'nın buğdayı ve petrolü, ablukanın en kıt kışlarında İttifak devletlerini besleyecek — seferin asıl ganimeti bu." } ] },
      { card: {
          en: { k: "ON THE BLACK SEA COAST", t: "Constanța falls to Mackensen", s: "Romania is being dismembered. Continue with November." },
          tr: { k: "KARADENİZ KIYISINDA", t: "Köstence, Mackensen'in eline geçiyor", s: "Romanya parçalanıyor. Kasım ile devam edin." } } }
    ]
  },

  /* ---------------- NOVEMBER ---------------- */
  m11: {
    title: { en: "An Emperor Dies, the Somme Ends", tr: "Bir İmparator Ölüyor, Somme Bitiyor" },
    reel: "11 · 1916",
    src: "Capt. von Hentig (German official account of the Somme); Herwig",
    shots: [
      { card: {
          en: { k: "GW CINEMA · NOVEMBER 1916", t: "The Ledger of 1916", s: "Sleet on the Ancre — silence at Schönbrunn" },
          tr: { k: "GW SİNEMA · KASIM 1916", t: "1916'nın Defteri", s: "Ancre'da sulusepken — Schönbrunn'da sessizlik" } } },
      { bg: "field", o: { mood: "steel", bursts: 0 }, pan: "zo", fx: ["rain", "fog"],
        cast: [["uk", 500, 0.9], ["de", 1100, 0.9, 1]],
        subs: [
          { en: "18 November. The Somme is closed down in freezing sleet, five miles short of its first day's objectives.",
            tr: "18 Kasım. Somme, ilk günkü hedeflerinin sekiz kilometre berisinde, dondurucu sulusepken altında kapatılıyor." },
          { en: "The bill: roughly 420,000 British, 200,000 French, and perhaps 450–500,000 German casualties. Historians still argue the German figure.",
            tr: "Fatura: kabaca 420 bin İngiliz, 200 bin Fransız ve belki 450–500 bin Alman zayiatı. Tarihçiler Alman rakamını hâlâ tartışıyor." },
          { who: { en: "Capt. von Hentig · German official account", tr: "Yzb. von Hentig · Alman resmî tarihi" },
            en: "The Somme was the muddy grave of the German field army.",
            tr: "Somme, Alman sahra ordusunun çamurdan mezarı oldu." } ] },
      { bg: "palace", o: { seated: 0, mood: "night" }, pan: "zi",
        cast: [["officer", 600, 0.95], ["woman", 900, 0.9, 1]],
        subs: [
          { en: "21 November, Schönbrunn. Franz Joseph — Emperor of Austria for sixty-eight years — dies at his desk routines' end.",
            tr: "21 Kasım, Schönbrunn. Altmış sekiz yıldır Avusturya İmparatoru olan Franz Joseph ölüyor." },
          { en: "His great-nephew Karl inherits a monarchy already searching for a way out of the war.",
            tr: "Tahtı devralan yeğeninin torunu Karl'a kalan, savaştan çıkış yolu arayan bir monarşi." },
          { en: "Vienna gives the old emperor a funeral from another century — plumed horses, the Capuchin crypt, the knocking at the door. It buries an era with him.",
            tr: "Viyana, yaşlı imparatora başka bir yüzyıldan kalma bir cenaze düzenliyor — sorguçlu atlar, Kapusen mahzeni, kapının üç kez vuruluşu. Onunla birlikte bir çağ gömülüyor." } ] },
      { card: {
          en: { k: "IN AMERICA", t: "Wilson is re-elected", s: "Slogan: 'He kept us out of war.' Give it five months. Continue with December." },
          tr: { k: "AMERİKA'DA", t: "Wilson yeniden seçiliyor", s: "Slogan: 'Bizi savaştan uzak tuttu.' Beş ay bekleyin. Aralık ile devam edin." } } }
    ]
  },

  /* ---------------- DECEMBER ---------------- */
  m12: {
    title: { en: "Peace Notes and Poison", tr: "Barış Notaları ve Zehir" },
    reel: "12 · 1916",
    src: "Lloyd George's 'knockout blow' interview (Sep 1916); Nivelle's promises (Horne); Figes",
    shots: [
      { card: {
          en: { k: "GW CINEMA · DECEMBER 1916", t: "No Way Out", s: "Bucharest — London — Petrograd" },
          tr: { k: "GW SİNEMA · ARALIK 1916", t: "Çıkış Yok", s: "Bükreş — Londra — Petrograd" } } },
      { bg: "street", o: { mood: "night", crowd: 1 }, pan: "lr",
        cast: [["de", 1250, 0.9, 1]],
        subs: [
          { en: "6 December: Mackensen enters Bucharest. Romania's oil and grain now feed the German war economy.",
            tr: "6 Aralık: Mackensen Bükreş'e giriyor. Romanya'nın petrolü ve tahılı artık Alman savaş ekonomisini besliyor." },
          { en: "Berlin, hungry in the 'turnip winter', floats a peace note — offering no terms. It is rejected within days.",
            tr: "'Şalgam kışında' aç kalan Berlin, hiçbir şart içermeyen bir barış notası dolaştırıyor. Günler içinde reddediliyor." },
          { en: "Romania's oil, at least, is denied them for months: ahead of the advance, a British engineer — 'Empire Jack' Norton-Griffiths — wrecks the derricks of Ploiești with a sledgehammer.",
            tr: "Hiç değilse Romanya petrolü aylarca onlara zehir ediliyor: ilerlemenin önünden giden İngiliz mühendis 'İmparatorluk Jack'i' Norton-Griffiths, Ploiești'nin sondaj kulelerini balyozla tahrip ediyor." } ] },
      { bg: "podium", o: { flag: 0 }, pan: "zi",
        cast: [["civ", 1230, 1, 1, 600]],
        subs: [
          { who: { en: "Lloyd George · now Prime Minister", tr: "Lloyd George · artık başbakan" },
            en: "The fight must be to a finish — to a knockout.",
            tr: "Bu kavga sonuna kadar sürecek — nakavta kadar." },
          { who: { en: "Gen. Nivelle · replacing Joffre", tr: "Gen. Nivelle · Joffre'un yerine geçerken" }, a: 1,
            en: "We have the formula. Victory is certain.",
            tr: "Formül elimizde. Zafer kesindir." } ] },
      { bg: "palace", o: { seated: 0, mood: "night" }, pan: "zo", fx: ["snow"],
        subs: [
          { en: "And in Petrograd, on the penultimate night of the year, aristocratic conspirators murder Rasputin — imagining they are saving the monarchy.",
            tr: "Ve Petrograd'da, yılın sondan bir önceki gecesi, aristokrat komplocular Rasputin'i öldürüyor — monarşiyi kurtardıklarını sanarak." },
          { en: "They are ten weeks early — and three years late.",
            tr: "On hafta erken kalmışlar — ve üç yıl geç." } ] },
      { card: {
          en: { k: "BERLIN DRAWS A CONCLUSION", t: "The U-boats must be unleashed", s: "Continue with 1917." },
          tr: { k: "BERLİN SONUCU ÇIKARIYOR", t: "Denizaltılar zincirinden boşaltılmalı", s: "1917 ile devam edin." } } }
    ]
  }
};
