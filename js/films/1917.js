/* The Great War — films for 1917 (January–December).
   Screenplay format: see docs/film-dsl.md. Every part runs at least two minutes.
   Quotation marks in subtitles: q:"doc" documented, q:"para" close paraphrase, q:"att" attributed.
   Facts follow research/y1917.md; items the sheet marks [U] are given cautiously (ranges, "about", "usually"). */

Object.assign(GW.SPEAKERS, {
  rodzianko: ["Mikhail Rodzianko", "Mihail Rodzyanko"],
  kornilov: ["General Lavr Kornilov", "General Lavr Kornilov"],
  harington: ["Maj-Gen. Tim Harington", "Tümgeneral Tim Harington"],
  chauvel: ["Lt-Gen. Sir Harry Chauvel", "Korgeneral Sir Harry Chauvel"],
  benedict: ["Pope Benedict XV", "Papa XV. Benedictus"],
  stanton: ["Col. Charles E. Stanton", "Albay Charles E. Stanton"],
  bolshevikCC: ["Bolshevik Central Committee", "Bolşevik Merkez Komitesi"]
});

/* ======================= JANUARY 1917 ======================= */
GW.film("1917-01", {
  title: ["The Telegram", "Telgraf"],
  date: ["January 1917", "Ocak 1917"],
  mood: "amber",
  poster: [1, 0, 0.5],
  topics: [
    {
      title: ["The Gamble at Pless", "Pless'teki Kumar"],
      when: ["9 January 1917", "9 Ocak 1917"],
      shots: [
        {
          set: "map", mood: "amber", cam: { m: "push", at: "london", k1: 1.15 },
          o: { view: [-19, 13, 45.5, 60.5], title: ["The Sea Lanes", "Deniz Yolları"], sub: ["Britain's lifeline, winter 1916–17", "Britanya'nın can damarı, 1916-17 kışı"],
            places: ["london", "liverpool", "berlin", "wilhelmshaven", "zeebrugge"],
            routes: [
              { pts: [[47, -19], [49.8, -11], [52.6, -6], "liverpool"], side: "e", at: [0.04, 0.36], label: ["From America", "Amerika'dan"] },
              { pts: [[46, -19], [48.6, -7], [50, -2.5], [50.9, 1.2], "london"], side: "e", at: [0.1, 0.42] },
              { pts: ["wilhelmshaven", [56.5, 4.5], [59.3, -1.5], [57.5, -9], [52.5, -13.5]], side: "c", at: [0.5, 0.88], label: ["U-boats", "Denizaltılar"] }
            ],
            pins: [{ at: "berlin", side: "c", t: 0.18, label: ["Blockaded", "Abluka altında"] }],
            stamp: ["January 1917", "Ocak 1917"] },
          beats: [
            { who: "nar", say: ["Winter 1917, the third winter of the war. The Royal Navy was blockading Germany, and German cities went hungry. People called it the 'turnip winter'.",
              "1917 kışı, savaşın üçüncü kışı. İngiliz donanması Almanya'yı abluka altında tutuyordu ve Alman şehirleri açtı. Halk bu kışa 'şalgam kışı' adını verdi."] },
            { who: "nar", say: ["Britain, an island, lived on ships too. Grain, meat, oil and munitions crossed the Atlantic every day. Germany's admirals believed U-boats could cut that lifeline.",
              "Bir ada olan Britanya da gemilerle yaşıyordu. Tahıl, et, petrol ve cephane her gün Atlas Okyanusu'nu aşıyordu. Alman amiralleri bu can damarını denizaltılarla kesebileceklerine inanıyordu."] },
            { who: "nar", say: ["The chief of the naval staff, Admiral Henning von Holtzendorff, reckoned that sinking about 600,000 tons of shipping a month would force Britain to seek peace within five months.",
              "Deniz Kurmay Başkanı Amiral Henning von Holtzendorff'un hesabına göre, ayda 600.000 ton kadar gemi batırılırsa Britanya beş ay içinde barış istemek zorunda kalacaktı."] }
          ]
        },
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [780, 520], k1: 1.12 },
          where: ["Pless castle, Silesia · 9 January 1917", "Pless Şatosu, Silezya · 9 Ocak 1917"],
          o: { kind: "palace", portrait: "kaiser", windows: 2, outside: "trees", chandeliers: [[800, 170, 0.9]],
            props: [{ k: "table", x: 800, w: 380, map: true, cloth: true, front: true }] },
          cast: [
            { id: "wilhelm", k: "kaiser", x: 470, face: 1 },
            { id: "hindenburg", k: "officer", side: "de", hat: "peak", mus: "walrus", medals: true, x: 710, face: -1 },
            { id: "ludendorff", k: "officer", side: "de", hat: "peak", mus: "brush", x: 880, face: -1 },
            { id: "holtzendorff", k: "admiral", side: "de", mus: "beard", x: 1060, face: -1, act: "read", paper: true },
            { id: "bethmann", k: "minister", mus: "beard", x: 1270, face: -1 }
          ],
          beats: [
            { who: "nar", say: ["On 9 January 1917 Kaiser Wilhelm II met his leaders at Pless castle in Silesia, the headquarters of the German Supreme Army Command.",
              "9 Ocak 1917'de Kayzer II. Wilhelm, devletin önde gelenleriyle Alman Yüksek Ordu Komutanlığı'nın karargâhı olan Silezya'daki Pless Şatosu'nda toplandı."] },
            { who: "nar", say: ["Field Marshal Paul von Hindenburg and General Erich Ludendorff, who now directed Germany's war, sided with the admirals. The Kaiser gave his consent.",
              "Artık Almanya'nın savaşını yöneten Mareşal Paul von Hindenburg ile General Erich Ludendorff amirallerden yana çıktı. Kayzer de onay verdi."], cue: "+1.5 ludendorff:point:1.9 +6 wilhelm:point:1.6" },
            { who: "nar", say: ["From 1 February, U-boats would sink merchant ships in the seas around Britain, France and Italy without warning, even the ships of neutral countries.",
              "1 Şubat'tan itibaren denizaltılar, Britanya, Fransa ve İtalya çevresindeki denizlerde ticaret gemilerini, tarafsız ülkelerin gemileri de dâhil, uyarmadan batıracaktı."] },
            { who: "nar", say: ["The Chancellor, Theobald von Bethmann Hollweg, feared this would bring the United States into the war. He had resisted for months. At Pless he gave way.",
              "Şansölye Theobald von Bethmann Hollweg, bunun Amerika Birleşik Devletleri'ni savaşa sokacağından korkuyordu. Aylarca direnmişti; Pless'te boyun eğdi."], cue: "+6.5 bethmann:bow" },
            { who: "nar", say: ["The generals' answer: America had only a small army, and Britain would be beaten before American soldiers could reach Europe in large numbers.",
              "Generallerin cevabı şuydu: Amerika'nın ordusu küçüktü ve Amerikan askerleri Avrupa'ya büyük sayılarla ulaşamadan Britanya yenilmiş olacaktı."], cue: "hindenburg:point:1.7" },
            { who: "nar", say: ["A famous story has Bethmann Hollweg leaving the room murmuring 'Finis Germaniae', the end of Germany. No first-hand source for it has been found.",
              "Meşhur bir hikâyeye göre Bethmann Hollweg salondan 'Finis Germaniae', yani 'Almanya'nın sonu' diye mırıldanarak çıktı. Bu söze dair birinci elden bir kaynak bulunamamıştır."], cue: "bethmann:walk:1700" }
          ]
        },
        {
          set: "sea", mood: "dusk", cam: "panR",
          where: ["The North Sea · late January 1917", "Kuzey Denizi · Ocak 1917 sonu"],
          o: { coast: "left", horizon: 610 },
          cast: [
            { id: "ub", k: "ship", ship: "sub", x: 260, y: 752, s: 1.25, move: [260, 1150, 0.06, 0.96] },
            { id: "tug", k: "ship", ship: "steamer", x: 420, y: 648, s: 0.32 },
            { id: "far", k: "ship", ship: "destroyer", x: 1300, y: 640, s: 0.3, face: -1 }
          ],
          beats: [
            { who: "nar", say: ["In the last days of January the U-boats slipped out of Wilhelmshaven, Emden and the Belgian port of Zeebrugge, to be on station when the new rules began.",
              "Ocak ayının son günlerinde denizaltılar, yeni kurallar başladığında yerlerinde olmak için Wilhelmshaven'dan, Emden'den ve Belçika'daki Zeebrugge limanından sessizce çıktı."] },
            { who: "nar", say: ["Germany now had more submarines at sea than ever before, and new boats were leaving the shipyards every month.",
              "Almanya'nın denizde hiç olmadığı kadar çok denizaltısı vardı ve tersanelerden her ay yeni tekneler çıkıyordu."] }
          ]
        },
        {
          set: "hall", mood: "night", cam: { m: "push", at: [800, 520], k1: 1.1 },
          where: ["Aboard a U-boat", "Bir denizaltının içinde"],
          o: { kind: "sub" },
          cast: [
            { id: "kptl", k: "officer", side: "de", hat: "peak", x: 720, face: 1, act: "look" },
            { id: "helm", k: "sailor", side: "de", x: 430, face: 1, act: "sit" },
            { id: "rating", k: "sailor", side: "de", x: 1130, face: -1 }
          ],
          beats: [
            { who: "nar", say: ["Life aboard was cramped, damp and cold. A crew of thirty or forty men lived for weeks among the torpedoes and the diesel engines, in air that stank of oil.",
              "Gemide hayat dar, rutubetli ve soğuktu. Otuz-kırk kişilik bir mürettebat, havası yağ kokan teknede haftalarca torpidoların ve dizel motorlarının arasında yaşıyordu."] },
            { who: "nar", say: ["Everyone in Berlin knew the gamble: sink enough ships to break Britain before America could make a difference. Everything now hung on the numbers.",
              "Berlin'de herkes kumarın ne olduğunu biliyordu: Amerika ağırlığını koyamadan Britanya'yı çökertecek kadar gemi batırmak. Artık her şey rakamlara bağlıydı."], cue: "+4 rating:walk:1000" }
          ]
        }
      ]
    },
    {
      title: ["The Zimmermann Telegram", "Zimmermann Telgrafı"],
      when: ["16 January – 1 March 1917", "16 Ocak – 1 Mart 1917"],
      shots: [
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [640, 520], k1: 1.14 },
          where: ["Berlin · the Foreign Office · 16 January 1917", "Berlin · Dışişleri Bakanlığı · 16 Ocak 1917"],
          o: { kind: "office", city: "berlin", mapView: "europe", hour: 11 },
          cast: [
            { id: "zimmermann", k: "minister", mus: "brush", x: 600, face: 1, act: "read", paper: true },
            { id: "aide", k: "clerk", x: 1070, face: -1 }
          ],
          beats: [
            { who: "nar", say: ["Arthur Zimmermann had been Germany's Foreign Secretary since November 1916. He was preparing for the day the U-boats might bring America into the war.",
              "Arthur Zimmermann, Kasım 1916'dan beri Almanya'nın Dışişleri Bakanıydı. Denizaltıların Amerika'yı savaşa sokabileceği güne hazırlanıyordu."] },
            { who: "nar", say: ["His idea was to turn Mexico against the United States. Relations were already bad: in 1916 American troops had crossed the border to hunt the rebel Pancho Villa.",
              "Fikri, Meksika'yı Amerika Birleşik Devletleri'ne karşı kışkırtmaktı. İlişkiler zaten kötüydü: 1916'da Amerikan askerleri, isyancı Pancho Villa'yı yakalamak için sınırı geçmişti."] },
            { who: "nar", say: ["On 16 January he sent a coded telegram to the German minister in Mexico, Heinrich von Eckardt, by way of the German embassy in Washington.",
              "16 Ocak'ta Meksika'daki Alman elçisi Heinrich von Eckardt'a, Washington'daki Alman büyükelçiliği aracılığıyla şifreli bir telgraf gönderdi."], cue: "aide:walk:880" },
            { who: "zimmermann", q: "doc", src: "Zimmermann Telegram, dated 16 Jan 1917; decode and telegraph copy in US National Archives, RG 59 (NARA Milestone Documents)",
              say: ["We intend to begin on the first of February unrestricted submarine warfare. We shall endeavor in spite of this to keep the United States of America neutral.",
                "Bir Şubat'ta sınırsız denizaltı savaşına başlamak niyetindeyiz. Buna rağmen Amerika Birleşik Devletleri'ni tarafsız tutmaya çalışacağız."] },
            { who: "zimmermann", q: "doc", src: "Same telegram (NARA decode): the terms of the alliance offered to Mexico",
              say: ["…make war together, make peace together, generous financial support and an understanding on our part that Mexico is to reconquer the lost territory in Texas, New Mexico, and Arizona.",
                "…birlikte savaşmak, birlikte barış yapmak, cömert mali destek ve Meksika'nın Teksas, Yeni Meksika ve Arizona'daki kaybedilmiş topraklarını geri alacağına dair tarafımızca bir mutabakat."] },
            { who: "nar", say: ["Mexico had lost those lands to the United States in the war of 1846–48. The telegram also proposed that Mexico should invite Japan to join the alliance.",
              "Meksika bu toprakları 1846-48 savaşında Amerika Birleşik Devletleri'ne kaptırmıştı. Telgraf ayrıca Meksika'nın Japonya'yı da ittifaka davet etmesini öneriyordu."] }
          ]
        },
        {
          set: "map", mood: "amber", cam: { m: "push", at: "london", k1: 1.12 },
          o: { view: [-24, 20, 44, 61], title: ["The Telegram's Route", "Telgrafın Yolu"], sub: ["16–19 January 1917", "16-19 Ocak 1917"],
            places: ["berlin", "london"],
            routes: [{ pts: ["berlin", [55.68, 12.57], [53.5, 4], "london", [51.2, -10], [50, -21]], side: "c", ship: false, at: [0.06, 0.55], label: ["to Washington", "Washington'a"] }],
            pins: [{ at: [55.68, 12.57], side: "n", t: 0.2, label: ["Copenhagen", "Kopenhag"] }, { at: "london", side: "e", t: 0.42, label: ["Room 40", "Oda 40"] }],
            notes: [{ at: [47.2, -22.5], t: 0.7, text: ["Washington 18 Jan · Mexico City 19 Jan", "Washington 18 Ocak · Meksiko 19 Ocak"], dx: 10, dy: -30 }],
            stamp: ["Secret", "Gizli"] },
          beats: [
            { who: "nar", say: ["Britain had cut Germany's transatlantic cables in the first days of the war. So Berlin sent the message over an American diplomatic line, lent to it for peace talks.",
              "Britanya, savaşın ilk günlerinde Almanya'nın okyanus aşırı kablolarını kesmişti. Bu yüzden Berlin mesajı, barış görüşmeleri için kendisine açılan bir Amerikan diplomatik hattından yolladı."] },
            { who: "nar", say: ["That route ran through Copenhagen and through Britain. In London the Admiralty's code-breakers, known as Room 40, intercepted it and soon had a partial decode.",
              "Bu hat Kopenhag'dan ve Britanya'dan geçiyordu. Londra'da Amirallik'in 'Oda 40' denen şifre çözme bürosu telgrafı yakaladı ve kısa sürede bir kısmını çözdü."] },
            { who: "nar", say: ["The telegram reached Count Johann von Bernstorff, the German ambassador in Washington, on 18 January. On 19 January he sent it on to Mexico City.",
              "Telgraf 18 Ocak'ta Washington'daki Alman Büyükelçisi Kont Johann von Bernstorff'a ulaştı. Bernstorff 19 Ocak'ta onu Meksiko'ya iletti."] }
          ]
        },
        {
          set: "hall", mood: "night", cam: { m: "push", at: [820, 540], k1: 1.1 },
          where: ["London · the Admiralty, Room 40", "Londra · Amirallik, Oda 40"],
          o: { kind: "office", city: "london", mapView: "atlantic", hour: 2, phone: true },
          cast: [
            { id: "blinker", k: "officer", side: "uk", hat: "peak", x: 470, face: 1 },
            { id: "montgomery", k: "clerk", glasses: true, x: 820, act: "type" },
            { id: "degrey", k: "civ", hat: "bare", x: 1130, face: -1, act: "read", paper: true }
          ],
          beats: [
            { who: "nar", say: ["The code-breakers Nigel de Grey and the Reverend William Montgomery worked on the text. Their chief, Admiral William 'Blinker' Hall, decided to keep it secret.",
              "Şifre çözücüler Nigel de Grey ve Rahip William Montgomery metin üzerinde çalıştı. Şefleri Amiral William 'Blinker' Hall, telgrafı şimdilik gizli tutmaya karar verdi."] },
            { who: "nar", say: ["The reasons usually given: to hide that Britain was reading American cables, and to find a copy it could claim to have obtained in Mexico.",
              "Genellikle gösterilen sebepler şunlardır: Britanya'nın Amerikan telgraflarını okuduğunu gizlemek ve Meksika'da ele geçirildiği söylenebilecek bir nüsha bulmak."], cue: "degrey:walk:980" },
            { who: "nar", say: ["On 23 February the British showed the telegram to the American ambassador, Walter Page. He cabled it to Washington the next day.",
              "23 Şubat'ta İngilizler telgrafı Amerikan Büyükelçisi Walter Page'e gösterdi. Page ertesi gün telgrafı Washington'a iletti."], cue: "blinker:point:1.6" },
            { who: "nar", say: ["On 1 March the Zimmermann Telegram was on the front pages of American newspapers. Many readers thought it must be a British forgery.",
              "1 Mart'ta Zimmermann Telgrafı Amerikan gazetelerinin ön sayfalarındaydı. Pek çok okur bunun bir İngiliz sahtekârlığı olması gerektiğini düşündü."] }
          ]
        }
      ]
    },
    {
      title: ["Peace Without Victory; Medina Besieged", "Zafersiz Barış ve Kuşatılmış Medine"],
      when: ["22–31 January 1917", "22-31 Ocak 1917"],
      shots: [
        {
          set: "hall", mood: "day", cam: { m: "push", at: [800, 480], k1: 1.15 },
          where: ["Washington · the United States Senate · 22 January 1917", "Washington · ABD Senatosu · 22 Ocak 1917"],
          o: { kind: "parliament", flag: "us", cheer: 0.93, raised: 0.1 },
          cast: [{ id: "wilson", k: "minister", glasses: true, x: 800 }],
          beats: [
            { who: "nar", say: ["On 22 January 1917 President Woodrow Wilson spoke to the United States Senate. America was still neutral, and he offered a way to end the war by agreement.",
              "22 Ocak 1917'de Başkan Woodrow Wilson ABD Senatosu'nda konuştu. Amerika hâlâ tarafsızdı ve Wilson savaşı bir uzlaşmayla bitirmenin yolunu öneriyordu."] },
            { who: "wilson", q: "doc", src: "Wilson, address to the Senate, 22 Jan 1917 (American Presidency Project; BYU WWI Document Archive)",
              say: ["…it must be a peace without victory. It is not pleasant to say this. … Victory would mean peace forced upon the loser, a victor's terms imposed upon the vanquished.",
                "…bu, zafersiz bir barış olmalıdır. Bunu söylemek hoş değil. … Zafer, kaybedene zorla kabul ettirilen bir barış, galibin şartlarının yenilene dayatılması demek olurdu."] },
            { who: "wilson", q: "doc", src: "Same address, 22 Jan 1917",
              say: ["It would be accepted in humiliation, under duress, at an intolerable sacrifice, and would leave a sting, a resentment, a bitter memory…",
                "Böyle bir barış aşağılanarak, baskı altında, dayanılmaz bir fedakârlıkla kabul edilir; geride bir acı, bir kırgınlık, buruk bir hatıra bırakırdı…"] },
            { who: "wilson", q: "doc", src: "Same address, 22 Jan 1917",
              say: ["Only a peace between equals can last.", "Ancak eşitler arasındaki bir barış kalıcı olabilir."] },
            { who: "nar", say: ["He also proposed a league of nations to guard such a peace. But in London and Paris, after so many dead, 'peace without victory' sounded almost like an insult.",
              "Böyle bir barışı korumak için bir milletler birliği kurulmasını da önerdi. Ama bu kadar ölüden sonra Londra'da ve Paris'te 'zafersiz barış' neredeyse bir hakaret gibi duyuldu."] },
            { who: "nar", say: ["Nine days later, on 31 January, Germany informed Washington that its U-boats would sink without warning from the next day. Wilson's peace plan was dead.",
              "Dokuz gün sonra, 31 Ocak'ta Almanya, denizaltılarının ertesi günden itibaren uyarmadan batıracağını Washington'a bildirdi. Wilson'ın barış planı ölmüştü."] }
          ]
        },
        {
          set: "map", mood: "desert", cam: { m: "push", at: "medina", k1: 1.2 },
          o: { view: "arabia", title: ["The Hejaz", "Hicaz"], sub: ["The Arab Revolt, January 1917", "Arap İsyanı, Ocak 1917"],
            places: ["medina", "mecca", "damascus", "maan", "aqaba"],
            routes: [{ pts: ["damascus", "amman", "maan", [27.8, 36.9], "medina"], side: "c", ship: false, at: [0.05, 0.4], label: ["Hejaz Railway", "Hicaz Demiryolu"] }],
            pins: [{ at: [26.23, 36.47], side: "g", t: 0.66, label: ["Wejh · 24 Jan", "Vech · 24 Ocak"] }],
            rings: [{ at: "medina", t: 0.4, r: 40 }],
            stamp: ["January 1917", "Ocak 1917"] },
          beats: [
            { who: "nar", say: ["Far to the south the Ottoman Empire faced a revolt. In June 1916 Sharif Hussein of Mecca had risen against Istanbul, with British money, arms and advisers.",
              "Çok güneyde Osmanlı Devleti bir isyanla uğraşıyordu. Mekke Şerifi Hüseyin, Haziran 1916'da İngiliz parası, silahı ve danışmanlarıyla İstanbul'a karşı ayaklanmıştı."] },
            { who: "nar", say: ["Medina held out under Fahreddin Pasha. Its lifeline was the Hejaz Railway, which ran about 1,300 kilometres south from Damascus.",
              "Medine, Fahreddin Paşa'nın komutasında direniyordu. Şehrin can damarı, Şam'dan güneye doğru yaklaşık 1.300 kilometre uzanan Hicaz Demiryolu'ydu."] },
            { who: "nar", say: ["On 24 January Emir Faisal's Arab forces, backed by the Royal Navy, occupied the Red Sea port of Wejh. The revolt was moving north, towards the railway.",
              "24 Ocak'ta Emir Faysal'ın Arap kuvvetleri, İngiliz donanmasının desteğiyle Kızıldeniz kıyısındaki Vech limanını ele geçirdi. İsyan kuzeye, demiryoluna doğru ilerliyordu."] }
          ]
        },
        {
          set: "desert", mood: "dusk", cam: { m: "pull", k0: 1.12 },
          where: ["Medina · winter 1917", "Medine · 1917 kışı"],
          o: { town: "damascus", palms: true },
          cast: [
            { id: "fahreddin", k: "pasha", x: 600, face: 1 },
            { id: "sentry", k: "soldier", side: "tr", x: 900, face: -1, act: "attention" },
            { id: "s2", k: "soldier", side: "tr", x: 1180, face: -1, act: "stand" },
            { id: "cml", k: "camel", x: 1390, y: 790, s: 0.9, face: -1, rider: false }
          ],
          beats: [
            { who: "nar", say: ["Fahreddin Pasha refused every call to surrender. He would hold Medina and the tomb of the Prophet until January 1919, more than two months after the Ottoman armistice.",
              "Fahreddin Paşa teslim olma çağrılarının hepsini reddetti. Medine'yi ve Peygamber'in kabrini, Osmanlı mütarekesinden iki aydan fazla sonra, Ocak 1919'a kadar elinde tutacaktı."], cue: "fahreddin:point:1.7" },
            { who: "nar", say: ["To save food for the garrison, many townspeople were sent north by train to Syria. For those who stayed, the long siege meant hunger.",
              "Garnizonun erzakını korumak için şehir halkının önemli bir kısmı trenle kuzeye, Suriye'ye gönderildi. Kalanlar için uzun kuşatma açlık demekti."] },
            { who: "nar", say: ["In Sinai, on 9 January, British Empire troops took Rafa, the last Ottoman post in the peninsula. Ahead of them lay Gaza.",
              "Sina'da ise 9 Ocak'ta İngiliz İmparatorluğu birlikleri, yarımadadaki son Osmanlı karakolu olan Refah'ı aldı. Önlerinde artık Gazze vardı."] },
            { who: "nar", say: ["And on 10 January the Allies had told Wilson that one of their war aims was to drive the Ottoman Empire out of Europe. It was a gift to Ottoman propaganda.",
              "10 Ocak'ta da İtilaf devletleri Wilson'a, savaş amaçlarından birinin Osmanlı Devleti'ni Avrupa'dan çıkarmak olduğunu bildirmişti. Bu, Osmanlı propagandası için bulunmaz bir fırsattı."] }
          ]
        }
      ]
    }
  ]
});

/* ======================= FEBRUARY 1917 ======================= */
GW.film("1917-02", {
  title: ["Unrestricted", "Sınırsız Savaş"],
  date: ["February 1917", "Şubat 1917"],
  mood: "night",
  poster: [1, 1, 0.45],
  topics: [
    {
      title: ["The U-Boats Strike", "Denizaltılar Saldırıyor"],
      when: ["1–26 February 1917", "1-26 Şubat 1917"],
      shots: [
        {
          set: "map", mood: "storm", cam: { m: "push", at: [51, -8], k1: 1.14 },
          o: { view: [-20, 11, 42.5, 62], title: ["The War Zone", "Savaş Bölgesi"], sub: ["Declared by Germany from 1 February 1917", "Almanya'nın 1 Şubat 1917'den itibaren ilan ettiği bölge"],
            places: ["london", "liverpool", "brest", "wilhelmshaven"],
            areas: [{ pts: [[61.5, -3], [62, 4.5], [57, 7.5], [53.5, 6.5], [52.3, 4.3], [51.1, 2.4], [50.1, 1.4], [49.1, -1.6], [47.3, -2.6], [45.8, -1.3], [43.5, -1.8], [43.3, -9.3], [47, -19], [58, -19]], side: "c", at: [0.08, 0.3] }],
            notes: [{ at: [57.5, -17.5], t: 0.2, text: ["Sink on sight", "Görüldüğü yerde batır"], dx: 0, dy: -20 }],
            pins: [{ at: [49.93, -6.3], side: "n", t: 0.55, label: ["Housatonic · 3 Feb", "Housatonic · 3 Şubat"] },
              { at: [51.6, -11.8], side: "e", t: 0.72, label: ["Laconia · 25 Feb", "Laconia · 25 Şubat"] }],
            stamp: ["February 1917", "Şubat 1917"] },
          beats: [
            { who: "nar", say: ["From 1 February 1917 the U-boats could sink any ship they met in the war zones around Britain and France, and in the Mediterranean, without warning.",
              "1 Şubat 1917'den itibaren denizaltılar, Britanya ve Fransa çevresindeki savaş bölgelerinde ve Akdeniz'de rastladıkları her gemiyi uyarmadan batırabiliyordu."] },
            { who: "nar", say: ["Neutral countries were told to keep their ships out. In the first weeks many neutral shipowners simply kept their vessels in port.",
              "Tarafsız ülkelere gemilerini bu sulardan uzak tutmaları bildirildi. İlk haftalarda pek çok tarafsız armatör gemilerini limandan hiç çıkarmadı."] },
            { who: "nar", say: ["In February the U-boats sank roughly half a million tons of shipping. It was a heavy blow, though still short of the admirals' target of 600,000 tons a month.",
              "Şubat'ta denizaltılar kabaca yarım milyon tonluk gemi batırdı. Bu ağır bir darbeydi; yine de amirallerin ayda 600.000 tonluk hedefinin altında kalıyordu."] }
          ]
        },
        {
          set: "sea", mood: "night", cam: { m: "push", at: [900, 640], k1: 1.1 },
          where: ["The Western Approaches · February 1917", "Batı Yaklaşımları · Şubat 1917"],
          o: { coast: "none", horizon: 620 },
          cast: [
            { id: "ub", k: "ship", ship: "sub", x: 330, y: 770, s: 1.1 },
            { id: "freighter", k: "ship", ship: "steamer", x: 1060, y: 690, s: 0.8, face: -1, lights: true, sinkDur: 14000 },
            { id: "lifeboat", k: "boat", x: 1010, y: 742, s: 0.7, men: 5, t0: 0.45 }
          ],
          beats: [
            { who: "nar", say: ["A U-boat usually attacked with a torpedo fired from under the water, or surfaced to sink a slow merchant ship with its deck gun.",
              "Bir denizaltı çoğunlukla su altından torpido atarak saldırır ya da yavaş bir ticaret gemisini güverte topuyla batırmak için su üstüne çıkardı."],
              cue: "+4.5 boom:1050:700:1.2:0.8:w flash:0.35 shake:6 +5.5 freighter:sink" },
            { who: "nar", say: ["Survivors took to open boats, often far from land and in freezing winter seas. Many drowned or died of cold before anyone found them.",
              "Kurtulanlar, çoğu zaman karadan çok uzakta ve buz gibi kış denizinde açık filikalara bindi. Pek çoğu biri onları bulamadan boğuldu ya da soğuktan öldü."],
              cue: "lifeboat:move:700:0.03" },
            { who: "nar", say: ["On 25 February a U-boat sank the Cunard liner Laconia off Ireland. Americans were among the dead, and the news filled the American papers.",
              "25 Şubat'ta bir denizaltı, Cunard şirketinin yolcu gemisi Laconia'yı İrlanda açıklarında batırdı. Ölenler arasında Amerikalılar da vardı ve haber Amerikan gazetelerini doldurdu."],
              cue: "ub:dive" }
          ]
        },
        {
          set: "hall", mood: "day", cam: { m: "push", at: [800, 480], k1: 1.15 },
          where: ["Washington · the Capitol · 3 February 1917", "Washington · Kongre Binası · 3 Şubat 1917"],
          o: { kind: "parliament", flag: "us", cheer: 0.62, raised: 0.15 },
          cast: [{ id: "wilson", k: "minister", glasses: true, x: 800 }],
          beats: [
            { who: "nar", say: ["On 3 February Wilson went before a joint session of Congress. He announced that the United States had broken off relations with Germany.",
              "3 Şubat'ta Wilson, Kongre'nin ortak oturumuna çıktı ve Amerika Birleşik Devletleri'nin Almanya ile ilişkilerini kestiğini açıkladı."] },
            { who: "wilson", q: "para", src: "Wilson, address to Congress, 3 Feb 1917 (American Presidency Project; Miller Center); exact wording to be re-checked",
              say: ["I have directed the Secretary of State to announce to the German Ambassador that all diplomatic relations between the United States and the German Empire are severed.",
                "Dışişleri Bakanı'na, Alman Büyükelçisi'ne Amerika Birleşik Devletleri ile Alman İmparatorluğu arasındaki bütün diplomatik ilişkilerin kesildiğini bildirmesi talimatını verdim."] },
            { who: "nar", say: ["Ambassador Bernstorff was handed his passports. That same day a U-boat sank the American freighter Housatonic off the Scilly Isles, after warning her crew.",
              "Büyükelçi Bernstorff'a pasaportu verildi. Aynı gün bir denizaltı, Amerikan yük gemisi Housatonic'i mürettebatını önceden uyararak Scilly Adaları açıklarında batırdı."] },
            { who: "nar", say: ["Still Wilson waited. He hoped Germany would not strike at American ships directly, and on 26 February he asked Congress for the right to arm merchant ships.",
              "Wilson yine de bekledi. Almanya'nın Amerikan gemilerine doğrudan saldırmayacağını umuyordu; 26 Şubat'ta Kongre'den ticaret gemilerini silahlandırma yetkisi istedi."] }
          ]
        },
        {
          set: "skyline", mood: "night", cam: "panL",
          where: ["Washington · late February 1917", "Washington · Şubat 1917 sonu"],
          o: { city: "washington", occ: "bl" },
          beats: [
            { who: "nar", say: ["Most Americans still did not want war. The Midwest was far from the sea, and millions of German and Irish Americans had no love for Britain.",
              "Amerikalıların çoğu hâlâ savaş istemiyordu. Ortabatı denizden çok uzaktı ve milyonlarca Alman ve İrlanda kökenli Amerikalı Britanya'ya hiç sempati duymuyordu."] },
            { who: "nar", say: ["But each sinking brought war closer. And in London the British were about to hand Washington a telegram signed by Arthur Zimmermann.",
              "Ama her batan gemi savaşı biraz daha yaklaştırıyordu. Londra'da ise İngilizler, Washington'a Arthur Zimmermann imzalı bir telgraf vermek üzereydi."] }
          ]
        }
      ]
    },
    {
      title: ["Operation Alberich", "Alberich Harekâtı"],
      when: ["9 February – 20 March 1917", "9 Şubat – 20 Mart 1917"],
      shots: [
        {
          set: "map", mood: "amber", cam: { m: "push", at: "stquentin", k1: 1.12 },
          o: { view: [1.4, 4.6, 49.15, 50.55], title: ["The Siegfried Line", "Siegfried Hattı"], sub: ["The British called it the Hindenburg Line", "İngilizler buna Hindenburg Hattı dedi"],
            places: ["arras", "cambrai", "stquentin", "peronne", "noyon", "soissons"],
            areas: [{ pts: [[50.29, 2.78], [50.2, 2.72], [50.1, 2.68], [50.06, 2.89], [49.99, 2.93], [49.93, 2.91], [49.82, 2.8], [49.7, 2.79], [49.59, 2.84], [49.51, 2.95], [49.43, 3.1], [49.4, 3.35], [49.43, 3.52],
              [49.52, 3.43], [49.62, 3.38], [49.72, 3.33], [49.85, 3.28], [49.95, 3.23], [50.02, 3.16], [50.11, 3.09], [50.18, 3.0], [50.22, 2.9]], side: "k", at: [0.52, 0.72] }],
            fronts: [
              { pts: [[50.29, 2.78], [50.2, 2.72], [50.1, 2.68], [50.06, 2.89], [49.99, 2.93], [49.93, 2.91], [49.82, 2.8], [49.7, 2.79], [49.59, 2.84], [49.51, 2.95], [49.43, 3.1], [49.4, 3.35], [49.43, 3.52]], side: "c", at: [0.02, 0.2] },
              { pts: [[50.29, 2.8], [50.22, 2.9], [50.18, 3.0], [50.11, 3.09], [50.02, 3.16], [49.95, 3.23], [49.85, 3.28], [49.72, 3.33], [49.62, 3.38], [49.52, 3.43], [49.43, 3.52]], side: "k", at: [0.26, 0.5], label: ["Siegfriedstellung", "Siegfried Hattı"] }
            ],
            stamp: ["Alberich", "Alberich"] },
          beats: [
            { who: "nar", say: ["In the west, after the slaughter on the Somme, Ludendorff decided to shorten his line. Behind the front the Germans had built a strong new defensive position.",
              "Batıda, Somme'daki kıyımdan sonra Ludendorff cepheyi kısaltmaya karar verdi. Almanlar cephenin gerisinde güçlü, yeni bir savunma hattı kurmuştu."] },
            { who: "nar", say: ["They called it the Siegfried Line; the British called it the Hindenburg Line. It cut straight across the base of the great bulge between Arras and Soissons.",
              "Almanlar buna Siegfried Hattı, İngilizler ise Hindenburg Hattı dedi. Hat, Arras ile Soissons arasındaki büyük çıkıntının tabanını dümdüz kesiyordu."] },
            { who: "nar", say: ["Falling back to it would shorten the front by about 25 miles, some 40 kilometres, and free thirteen or fourteen divisions for the reserve.",
              "Bu hatta çekilmek cepheyi yaklaşık 40 kilometre kısaltacak ve on üç-on dört tümeni yedeğe ayırmayı mümkün kılacaktı."] },
            { who: "nar", say: ["The operation was named Alberich, after the spiteful dwarf of the old German legend who guards the treasure in Wagner's operas.",
              "Harekâta, eski Alman efsanesinde geçen ve Wagner'in operalarında hazineyi bekleyen kinci cüce Alberich'in adı verildi."] }
          ]
        },
        {
          set: "ruins", mood: "fire", cam: { m: "panR", hand: 0.4 },
          where: ["Northern France · February 1917", "Kuzey Fransa · Şubat 1917"],
          o: { fires: [[300, 560], [1150, 590]], town: "village" },
          cast: [
            { id: "pio1", k: "soldier", side: "de", x: 360, act: "kneel" },
            { id: "pio2", k: "soldier", side: "de", x: 560, face: -1, act: "point", arg: 1.4 },
            { id: "w1", k: "woman", bundle: true, x: 1000, face: -1, move: [1000, 760, 0.12, 0.9] },
            { id: "kid", k: "child", x: 1090, face: -1, move: [1090, 850, 0.12, 0.9] },
            { id: "old", k: "civ", hat: "flatcap", cane: true, x: 1250, face: -1, move: [1250, 1010, 0.18, 0.95] }
          ],
          beats: [
            { who: "nar", say: ["From 9 February German engineers began to destroy everything in the land they would give up: houses, bridges, roads, railways, wells and orchards.",
              "9 Şubat'tan itibaren Alman istihkâmcılar, bırakacakları topraklardaki her şeyi yok etmeye başladı: evler, köprüler, yollar, demiryolları, kuyular ve meyve bahçeleri."],
              cue: "+4 boom:1180:560:1.3:0.55 shake:6 +8 boom:260:600:0.9:0.6" },
            { who: "nar", say: ["About 1,500 square kilometres of northern France were laid waste. Wells were fouled, fruit trees cut down, and buildings blown up or booby-trapped.",
              "Kuzey Fransa'da yaklaşık 1.500 kilometrekarelik bir alan harabeye çevrildi. Kuyular kirletildi, meyve ağaçları kesildi, binalar havaya uçuruldu ya da tuzaklandı."] },
            { who: "nar", say: ["The inhabitants were moved out. Popular histories speak of some 140,000 people deported, many of them to forced labour, but the exact number is uncertain.",
              "Halk bölgeden çıkarıldı. Popüler tarih kitapları, çoğu zorla çalıştırılmak üzere götürülen 140.000 kadar kişiden söz eder; ama kesin sayı belirsizdir."] }
          ]
        },
        {
          set: "road", mood: "dusk", cam: "panL",
          where: ["The withdrawal · 16–20 March 1917", "Geri çekilme · 16-20 Mart 1917"],
          o: { hills: true, n: 14 },
          cast: [
            { id: "rg", k: "officer", side: "de", hat: "stahl", binoc: true, x: 440, face: -1, act: "look" },
            { id: "mgun", k: "mg", x: 700, y: 800, face: -1 },
            { id: "gunner", k: "soldier", side: "de", x: 760, face: -1, act: "crouch" }
          ],
          beats: [
            { who: "nar", say: ["Between 16 and 20 March the German troops slipped back to the new line. Rearguards and machine-gunners stayed behind to slow down any pursuit.",
              "16-20 Mart arasında Alman birlikleri sessizce yeni hatta çekildi. Artçılar ve makineli tüfek ekipleri, izleyecek düşmanı yavaşlatmak için geride kaldı."] },
            { who: "nar", say: ["The divisions saved by the shorter front went into reserve. Some of them would soon face the French and British spring offensives.",
              "Kısalan cephe sayesinde artan tümenler yedeğe alındı. Bunların bir kısmı çok geçmeden Fransız ve İngiliz bahar taarruzlarının karşısına çıkacaktı."] }
          ]
        },
        {
          set: "field", mood: "day", cam: { m: "panR", hand: 0.3 },
          where: ["The abandoned zone · March 1917", "Boşaltılan bölge · Mart 1917"],
          o: { stumps: true, wire: false, town: "village", smoke: [[380, 600], [1240, 610]] },
          cast: [
            { id: "t1", k: "soldier", side: "uk", x: 240, move: [240, 760, 0.05, 0.85] },
            { id: "t2", k: "soldier", side: "uk", x: 110, move: [110, 600, 0.1, 0.9] },
            { id: "t3", k: "officer", side: "uk", hat: "brodie", x: 380, move: [380, 900, 0.08, 0.8] }
          ],
          beats: [
            { who: "nar", say: ["British and French patrols followed into a wasteland of craters, ruined villages and hidden charges. Some mines were set to explode days or weeks later.",
              "İngiliz ve Fransız devriyeleri kraterler, yıkık köyler ve gizlenmiş patlayıcılarla dolu bir çorak araziye girdi. Bazı mayınlar günler, hatta haftalar sonra patlayacak şekilde kurulmuştu."],
              cue: "+7 boom:1220:640:1.1:0.6 shake:5 t1:stop t3:crouch" },
            { who: "nar", say: ["The Allies' spring plans had been aimed at the old bulge. Now much of that ground lay empty, and their attacks had to be shifted elsewhere.",
              "Müttefiklerin bahar planları eski çıkıntıyı hedef alıyordu. Şimdi o toprakların çoğu boştu ve taarruzların başka yerlere kaydırılması gerekti."] },
            { who: "nar", say: ["Allied propaganda held up the ruins as proof of German barbarism; the German army called them military necessity. Both were describing the same wasteland.",
              "İtilaf propagandası bu yıkıntıları Alman barbarlığının kanıtı olarak gösterdi; Alman ordusu ise askerî zorunluluk dedi. İkisi de aynı harabeyi anlatıyordu."] }
          ]
        }
      ]
    },
    {
      title: ["Kut Changes Hands", "Kût'ül-Amâre El Değiştiriyor"],
      when: ["23–24 February 1917", "23-24 Şubat 1917"],
      shots: [
        {
          set: "map", mood: "desert", cam: { m: "push", at: "kut", k1: 1.2 },
          o: { view: "kut", title: ["The Tigris Front", "Dicle Cephesi"], sub: ["Mesopotamia, February 1917", "Irak, Şubat 1917"],
            places: ["kut", "baghdad", "ctesiphon"],
            rings: [{ at: "kut", t: 0.12, r: 34 }],
            arrows: [{ from: [32.44, 45.93], to: [32.55, 45.72], side: "e", at: [0.55, 0.75], w: 20, bend: -0.3, label: ["Shumran · 23 Feb", "Şumran · 23 Şubat"] },
              { from: [32.6, 45.7], to: [33.05, 44.75], side: "c", at: [0.8, 0.97], w: 18 }],
            stamp: ["February 1917", "Şubat 1917"] },
          beats: [
            { who: "nar", say: ["In April 1916, at Kut al-Amara on the Tigris, a besieged British army under General Charles Townshend had surrendered to the Ottoman Sixth Army.",
              "Nisan 1916'da Dicle kıyısındaki Kût'ül-Amâre'de, General Charles Townshend komutasındaki kuşatılmış İngiliz ordusu Osmanlı 6. Ordusu'na teslim olmuştu."] },
            { who: "nar", say: ["Since then Britain had rebuilt its Tigris army under General Stanley Maude, with new railways, river steamers, fresh divisions and plenty of guns.",
              "O günden beri Britanya, General Stanley Maude komutasındaki Dicle ordusunu yeniden kurmuştu: yeni demiryolları, nehir vapurları, taze tümenler ve bol top."] },
            { who: "nar", say: ["Facing them, Halil Pasha's Sixth Army was short of men, food and ammunition. Kâzım Karabekir's XVIII Corps held the lines around Kut.",
              "Karşılarındaki Halil Paşa'nın 6. Ordusu'nda asker, erzak ve cephane kıttı. Kût çevresindeki hatları Kâzım Karabekir Bey'in 18. Kolordusu tutuyordu."] },
            { who: "nar", say: ["Through January and February Maude's troops ground forward along the river, forcing the Ottoman trenches back bend by bend.",
              "Ocak ve Şubat boyunca Maude'un birlikleri nehir boyunca adım adım ilerleyerek Osmanlı siperlerini dirsek dirsek geri itti."] }
          ]
        },
        {
          set: "river", mood: "dawn", cam: { m: "panR", hand: 0.5 },
          where: ["The Shumran bend of the Tigris · 05.30, 23 February 1917", "Dicle'nin Şumran dirseği · 23 Şubat 1917, saat 05.30"],
          o: { trees: "palm" },
          cast: [
            { id: "b1", k: "boat", x: -120, y: 700, s: 0.95, men: 6 },
            { id: "b2", k: "boat", x: -420, y: 735, s: 1.05, men: 6 },
            { id: "g1", k: "soldier", side: "in", x: 170, act: "aim" },
            { id: "g2", k: "soldier", side: "in", x: 300, act: "crouch" }
          ],
          beats: [
            { who: "nar", say: ["At 05:30 on 23 February, men of the 2nd/9th Gurkha Rifles and other battalions of the 37th Indian Brigade rowed across the Tigris at the Shumran bend, upstream of Kut.",
              "23 Şubat sabahı saat 05.30'da 2/9. Gurka Tüfekçileri ve 37. Hint Tugayı'nın diğer taburları, Kût'un yukarısındaki Şumran dirseğinde kayıklarla Dicle'yi geçti."],
              cue: "b1:move:1150:0.07 +1.5 b2:move:1350:0.07 +6 boom:760:690:0.7:0.8:w +8 boom:1040:720:0.8:0.8:w" },
            { who: "nar", say: ["Ottoman rifles and machine guns hit many of the boats, but the crossings went on. Before nightfall the engineers had bridged the river.",
              "Osmanlı tüfekleri ve makineli tüfekleri kayıkların pek çoğunu vurdu, ama geçişler sürdü. Hava kararmadan istihkâmcılar nehrin üzerine köprü kurmuştu."],
              cue: "+3 boom:520:710:0.8:0.8:w +5 g2:aim" }
          ]
        },
        {
          set: "hall", mood: "night", cam: { m: "push", at: [760, 520], k1: 1.1 },
          where: ["XVIII Corps headquarters · 24 February 1917", "18. Kolordu karargâhı · 24 Şubat 1917"],
          o: { kind: "tent" },
          cast: [
            { id: "karabekir", k: "officer", side: "tr", hat: "kalpak", mus: "brush", x: 620, face: 1 },
            { id: "aide", k: "officer", side: "tr", hat: "kabalak", x: 980, face: -1, act: "attention" }
          ],
          beats: [
            { who: "nar", say: ["Kâzım Karabekir saw that his corps could be cut off. On 24 February he pulled his troops out of the Kut lines and led them up the Tigris in good order.",
              "Kâzım Karabekir Bey kolordusunun kuşatılabileceğini gördü. 24 Şubat'ta birliklerini Kût hatlarından çekti ve onları düzen içinde Dicle boyunca kuzeye götürdü."],
              cue: "karabekir:point:1.7 +5 aide:salute" },
            { who: "nar", say: ["British cavalry and river gunboats pressed the pursuit. They took prisoners and guns, and even recaptured the gunboat Firefly, lost in 1915.",
              "İngiliz süvarileri ve nehir gambotları takibi sürdürdü. Esir ve top aldılar; 1915'te kaybettikleri Firefly gambotunu bile geri ele geçirdiler."] },
            { who: "nar", say: ["The British reoccupied Kut on 24 February. They had won back the town, but the Ottoman corps had escaped to fight again.",
              "İngilizler 24 Şubat'ta Kût'e yeniden girdi. Şehri geri almışlardı, ama Osmanlı kolordusu kaçmayı başarmış, yeniden savaşmak üzere kurtulmuştu."] }
          ]
        },
        {
          set: "skyline", mood: "dusk", cam: { m: "pull", k0: 1.1 },
          where: ["Kut al-Amara · 24 February 1917", "Kût'ül-Amâre · 24 Şubat 1917"],
          o: { city: "kut", harbor: true, occ: "br" },
          beats: [
            { who: "nar", say: ["For Istanbul, losing Kût'ül-Amâre wiped out the Empire's great victory of 1916. The road to Baghdad now lay open.",
              "İstanbul için Kût'ül-Amâre'nin kaybı, 1916'daki büyük zaferin hükmünü silmek demekti. Bağdat yolu artık açıktı."] },
            { who: "nar", say: ["That month there was also a change at the top. Talat Pasha, the leader of the Committee of Union and Progress, became Grand Vizier.",
              "O ay yönetimin tepesinde de bir değişiklik oldu. İttihat ve Terakki Cemiyeti'nin lideri Talat Paşa sadrazam oldu."] }
          ]
        }
      ]
    }
  ]
});

/* ======================= MARCH 1917 ======================= */
GW.film("1917-03", {
  title: ["The Tsar Falls", "Çar Düşüyor"],
  date: ["March 1917", "Mart 1917"],
  mood: "snow",
  poster: [0, 3, 0.5],
  topics: [
    {
      title: ["Bread and Revolution", "Ekmek ve Devrim"],
      when: ["8–16 March 1917 (23 February – 3 March, Old Style)", "8-16 Mart 1917 (eski takvimle 23 Şubat – 3 Mart)"],
      shots: [
        {
          set: "skyline", mood: "snow", fx: "snow", cam: "panR",
          where: ["Petrograd · March 1917", "Petrograd · Mart 1917"],
          o: { city: "petrograd", occ: "b" },
          beats: [
            { who: "nar", say: ["Petrograd, March 1917. Russia had lost millions of men, killed, wounded or captured. In the capital bread was short, the queues were long and the winter bitterly cold.",
              "Petrograd, Mart 1917. Rusya milyonlarca askerini ölü, yaralı ya da esir olarak kaybetmişti. Başkentte ekmek kıttı, kuyruklar uzundu ve kış dondurucu soğuktu."] },
            { who: "nar", say: ["Russia still used the old Julian calendar, thirteen days behind the West. So the 'February Revolution' began on 8 March by our calendar.",
              "Rusya hâlâ Batı'dan on üç gün geride olan eski Jülyen takvimini kullanıyordu. Bu yüzden 'Şubat Devrimi' bizim takvimimize göre 8 Mart'ta başladı."] }
          ]
        },
        {
          set: "street", mood: "snow", fx: "snow", cam: { m: "push", k1: 1.1 },
          where: ["Petrograd · 8–11 March 1917", "Petrograd · 8-11 Mart 1917"],
          o: { vista: "admiralty", lit: 0.25 },
          cast: [
            { id: "w1", k: "woman", flag: "#8f2a22", x: 330, move: [330, 640, 0.04, 0.6] },
            { id: "w2", k: "woman", x: 480, act: "raise", move: [480, 790, 0.04, 0.6] },
            { id: "wk1", k: "worker", x: 170, act: "raise", move: [170, 480, 0.06, 0.62] },
            { id: "wk2", k: "worker", x: 60, move: [60, 360, 0.08, 0.64] },
            { id: "cossack", k: "soldier", side: "ru", hat: "papakha", x: 1330, face: -1, act: "aim", t0: 0.62 },
            { id: "cossack2", k: "soldier", side: "ru", hat: "papakha", x: 1450, face: -1, act: "aim", t0: 0.62 }
          ],
          beats: [
            { who: "nar", say: ["On 8 March, International Women's Day, women textile workers walked out and marched through the streets for bread. Men from the big factories soon joined them.",
              "8 Mart'ta, Uluslararası Kadınlar Günü'nde, dokuma işçisi kadınlar işi bırakıp ekmek için sokaklarda yürüdü. Büyük fabrikaların erkek işçileri de çok geçmeden onlara katıldı."] },
            { who: "nar", say: ["The strikes spread across the city: accounts of the first day's strikers run from about 90,000 to 130,000. Crowds shouted 'Bread!' and 'Down with the autocracy!'",
              "Grevler bütün şehre yayıldı; ilk günkü grevci sayısı kaynaklara göre 90.000 ile 130.000 arasında değişir. Kalabalıklar 'Ekmek!' ve 'Kahrolsun mutlakiyet!' diye bağırıyordu."] },
            { who: "nar", say: ["From army headquarters at Mogilev, Tsar Nicholas II ordered the disorder ended by force. On 11 March troops fired on the crowds, and dozens were killed.",
              "Mogilev'deki ordu karargâhından Çar II. Nikola kargaşanın zorla bastırılmasını emretti. 11 Mart'ta askerler kalabalığa ateş açtı; onlarca kişi öldü."],
              cue: "+5 muzzle:1270:600 flash:0.3 +5.4 muzzle:1390:600 +6 wk2:fall w2:turn wk1:run:-200" }
          ]
        },
        {
          set: "hall", mood: "night", cam: { m: "push", at: [640, 520], k1: 1.12 },
          where: ["Petrograd · the office of the Duma's president · 11 March", "Petrograd · Duma Başkanı'nın odası · 11 Mart"],
          o: { kind: "office", city: "petrograd", mapView: "russia", hour: 23, phone: true },
          cast: [
            { id: "rodzianko", k: "civ", hat: "bare", mus: "beard", s: 1.52, x: 590, act: "read", paper: true },
            { id: "tg", k: "clerk", x: 820, act: "type" }
          ],
          beats: [
            { who: "rodzianko", q: "para", src: "Rodzianko to Nicholas II, telegram of 26 Feb OS / 11 Mar 1917 (standard text; not re-checked in the research session)",
              say: ["The situation is serious. There is anarchy in the capital. The government is paralysed.",
                "Durum ciddidir. Başkentte anarşi var. Hükümet felç olmuştur."] },
            { who: "nar", say: ["Mikhail Rodzianko, president of the Duma, Russia's parliament, begged the Tsar to appoint a government the people could trust. Instead, Nicholas suspended the Duma.",
              "Rusya'nın meclisi Duma'nın başkanı Mihail Rodzyanko, Çar'a halkın güvenebileceği bir hükümet kurması için yalvardı. Nikola ise Duma'nın çalışmalarını askıya aldı."] }
          ]
        },
        {
          set: "square", mood: "dusk", cam: { m: "push", k1: 1.12 },
          where: ["Petrograd · 12 March 1917", "Petrograd · 12 Mart 1917"],
          o: { building: "winter", crowd: { cheer: 0.3, raised: 0.45, hats: ["papakha", "flatcap", "cap", "bare", "womanhat"], flags: "#8f2a22" }, banners: ["red", "red"], lit: 0.3 },
          cast: [
            { id: "vol1", k: "soldier", side: "ru", hat: "papakha", x: 470, act: "raise" },
            { id: "vol2", k: "soldier", side: "ru", x: 650, face: -1, act: "cheer" },
            { id: "sailor1", k: "sailor", side: "ru", x: 930, act: "wave" },
            { id: "wk", k: "worker", x: 1130, face: -1, flag: "#8f2a22" }
          ],
          beats: [
            { who: "nar", say: ["On 12 March the soldiers changed sides. The Volynsky Regiment mutinied first; others followed, and armed soldiers poured into the streets to join the crowds.",
              "12 Mart'ta askerler taraf değiştirdi. Önce Volinski Alayı ayaklandı; diğerleri onu izledi ve silahlı askerler kalabalıklara katılmak için sokaklara döküldü."], cue: "+2 cheer" },
            { who: "nar", say: ["Two new powers now met in the Tauride Palace: a committee of Duma members, and the Petrograd Soviet, a council of workers' and soldiers' deputies.",
              "Tavrida Sarayı'nda artık iki yeni güç toplanıyordu: Duma üyelerinden oluşan bir komite ve işçi ve asker temsilcilerinden oluşan Petrograd Sovyeti."] }
          ]
        },
        {
          set: "hall", mood: "night", cam: { m: "push", at: [700, 520], k1: 1.1 },
          where: ["The imperial train at Pskov · 15 March 1917", "Pskov'daki imparatorluk treni · 15 Mart 1917"],
          o: { kind: "carriage", tableX: 620, tableW: 360 },
          cast: [
            { id: "nicholas", k: "tsar", x: 540, act: "sit" },
            { id: "guchkov", k: "civ", hat: "bare", mus: "beard", x: 990, face: -1 },
            { id: "shulgin", k: "civ", hat: "bare", mus: "brush", x: 1140, face: -1 },
            { id: "ruzsky", k: "officer", side: "ru", hat: "peak", glasses: true, x: 1300, face: -1, act: "attention" }
          ],
          beats: [
            { who: "nar", say: ["Nicholas tried to return to his capital, but his train was stopped and sent to Pskov. There his generals told him that the army wanted him to go.",
              "Nikola başkentine dönmeye çalıştı, ama treni durdurulup Pskov'a gönderildi. Orada generalleri ona ordunun tahttan çekilmesini istediğini söyledi."] },
            { who: "nar", say: ["On 15 March, late in the evening, he renounced the throne for himself and for his sick son Alexei, in favour of his brother, Grand Duke Michael.",
              "15 Mart akşamı geç saatte, hem kendisi hem de hasta oğlu Aleksey adına tahttan feragat etti ve tahtı kardeşi Grandük Mihail'e bıraktı."], cue: "+2 nicholas:sign" },
            { who: "nicholas", q: "doc", src: "Act of abdication, Pskov, 2 Mar OS / 15 Mar 1917 (Rosarkhiv facsimile; hist.msu.ru). The act is timed 15:05, though signed that evening",
              say: ["In agreement with the Imperial Duma We have thought it well to renounce the Throne of the Russian Empire and to lay down the supreme power.",
                "İmparatorluk Duması ile mutabık kalarak Rus İmparatorluğu tahtından feragat etmeyi ve yüce iktidarı bırakmayı uygun gördük."] },
            { who: "nicholas", q: "doc", src: "Nicholas II, diary, 2 Mar OS 1917 (Tsarskoye Selo Museum; alexanderpalace.org)",
              say: ["At one in the morning I left Pskov with a heavy feeling of what I had lived through. All around me there is treason, cowardice and deceit.",
                "Gece saat birde, yaşadıklarımın ağır duygusuyla Pskov'dan ayrıldım. Her yanda ihanet, korkaklık ve aldatma!"] },
            { who: "nar", say: ["The next day Michael declined the crown unless an elected Constituent Assembly offered it to him. After three centuries, the rule of the Romanovs was over.",
              "Ertesi gün Mihail, seçilmiş bir Kurucu Meclis kendisine sunmadıkça tacı kabul etmeyeceğini bildirdi. Üç yüzyıllık Romanov yönetimi sona ermişti."] }
          ]
        }
      ]
    },
    {
      title: ["The Fall of Baghdad", "Bağdat'ın Düşüşü"],
      when: ["10–19 March 1917", "10-19 Mart 1917"],
      shots: [
        {
          set: "map", mood: "desert", cam: { m: "push", at: "baghdad", k1: 1.2 },
          o: { view: [42.8, 47.2, 31.6, 34.8], title: ["The Road to Baghdad", "Bağdat Yolu"], sub: ["Maude's advance, March 1917", "Maude'un ilerleyişi, Mart 1917"],
            places: ["baghdad", "kut", "ctesiphon"],
            arrows: [{ from: [32.55, 45.75], to: [33.22, 44.5], side: "e", at: [0.08, 0.45], w: 24, bend: 0.25, label: ["Maude", "Maude"] },
              { from: [33.4, 44.35], to: [34.15, 43.9], side: "c", at: [0.62, 0.9], w: 18 }],
            pins: [{ at: [34.2, 43.87], side: "c", t: 0.88, label: ["Samarra", "Samarra"] }],
            stamp: ["March 1917", "Mart 1917"] },
          beats: [
            { who: "nar", say: ["After Kut, Maude pushed on up the Tigris. His army marched more than 100 miles, about 160 kilometres, in fifteen days, and the Sixth Army fell back before it.",
              "Kût'ten sonra Maude Dicle boyunca ilerlemeyi sürdürdü. Ordusu on beş günde 160 kilometreden fazla yol aldı; 6. Ordu önünden geri çekildi."] },
            { who: "nar", say: ["Halil Pasha tried to hold the line of the Diyala, a river that joins the Tigris just below Baghdad, but his thin forces could not stop the crossing.",
              "Halil Paşa, Bağdat'ın hemen güneyinde Dicle'ye karışan Diyala nehri boyunca tutunmaya çalıştı; ama azalmış kuvvetleri geçişi durduramadı."] }
          ]
        },
        {
          set: "hall", mood: "night", cam: { m: "push", at: [700, 520], k1: 1.1 },
          where: ["Sixth Army headquarters, Baghdad · 10 March 1917, evening", "6. Ordu karargâhı, Bağdat · 10 Mart 1917, akşam"],
          o: { kind: "tent" },
          cast: [
            { id: "halil", k: "pasha", x: 620, act: "read", paper: true },
            { id: "staff", k: "officer", side: "tr", hat: "kabalak", x: 980, face: -1, act: "attention" }
          ],
          beats: [
            { who: "nar", say: ["On the evening of 10 March, at about eight o'clock by Turkish accounts, Halil Pasha gave the order to evacuate Baghdad.",
              "10 Mart akşamı, Türk kaynaklarına göre saat sekiz sularında, Halil Paşa Bağdat'ın boşaltılması emrini verdi."], cue: "+5 halil:point:1.7 +7 staff:salute" },
            { who: "nar", say: ["The night withdrawal was confused, in darkness and a blinding dust storm. Stores were burned or left behind, and many units lost touch with one another.",
              "Gece yapılan çekilme karmakarışık oldu; karanlıkta ve göz gözü görmeyen bir kum fırtınasında yapıldı. Ambarlar yakıldı ya da geride bırakıldı, pek çok birlik birbirini kaybetti."] }
          ]
        },
        {
          set: "desert", mood: "night", fx: "fog", cam: "panL",
          where: ["North of Baghdad · the night of 10–11 March", "Bağdat'ın kuzeyi · 10-11 Mart gecesi"],
          o: { river: true, palms: true, column: true, n: 18 },
          cast: [
            { id: "r1", k: "soldier", side: "tr", x: 1000, face: -1, act: "limp", move: [1050, 650, 0.05, 0.95] },
            { id: "r2", k: "soldier", side: "tr", x: 1180, face: -1, move: [1220, 820, 0.08, 0.95] },
            { id: "cart1", k: "cart", x: 1450, y: 800, face: -1, move: [1500, 1000, 0.1, 0.95] }
          ],
          beats: [
            { who: "nar", say: ["The Sixth Army retreated north along the Tigris towards Samarra. In the whole campaign about 9,000 Ottoman soldiers had been taken prisoner.",
              "6. Ordu Dicle boyunca kuzeye, Samarra'ya doğru çekildi. Bütün harekât boyunca yaklaşık 9.000 Osmanlı askeri esir düşmüştü."] }
          ]
        },
        {
          set: "skyline", mood: "dawn", cam: { m: "pull", k0: 1.1 },
          where: ["Baghdad · 11 March 1917", "Bağdat · 11 Mart 1917"],
          o: { city: "baghdad", harbor: true, occ: "bl" },
          beats: [
            { who: "nar", say: ["On 11 March Maude's troops entered Baghdad without a fight. There had been looting in the night, after the Ottoman garrison left.",
              "11 Mart'ta Maude'un birlikleri Bağdat'a çatışmasız girdi. Osmanlı garnizonu ayrıldıktan sonra gece şehirde yağma olmuştu."] },
            { who: "nar", say: ["Baghdad, the old capital of the Abbasid caliphs, had been Ottoman since Sultan Murad IV retook it in 1638. Its loss was a heavy blow to the Empire's prestige.",
              "Abbasi halifelerinin eski başkenti Bağdat, Sultan IV. Murad'ın 1638'de yeniden fethinden beri Osmanlı'daydı. Kaybı, devletin itibarına ağır bir darbe oldu."] }
          ]
        },
        {
          set: "square", mood: "day", cam: { m: "push", k1: 1.1 },
          where: ["Baghdad · 19 March 1917", "Bağdat · 19 Mart 1917"],
          o: { building: "mosque", steps: true, crowd: { hats: ["fez", "turban", "keffiyeh", "bare", "fez"] } },
          cast: [
            { id: "reader", k: "officer", side: "uk", hat: "peak", x: 820, y: 624, s: 0.6, depth: 0.46, face: -1, act: "read", paper: true },
            { id: "notable", k: "imam", x: 700, y: 624, s: 0.6, depth: 0.46, face: 1 }
          ],
          beats: [
            { who: "nar", say: ["On 19 March a proclamation in Maude's name was issued to the people of Baghdad. It had been drafted in London by Sir Mark Sykes.",
              "19 Mart'ta Maude adına Bağdat halkına bir bildiri yayımlandı. Bildiriyi Londra'da Sir Mark Sykes kaleme almıştı."] },
            { who: "maude", q: "doc", src: "Proclamation of Baghdad, 19 Mar 1917, drafted by Mark Sykes (GWPDA/BYU WWI Document Archive; History Today)",
              say: ["Our armies do not come into your cities and lands as conquerors or enemies, but as liberators.",
                "Ordularımız şehirlerinize ve topraklarınıza fatih ya da düşman olarak değil, kurtarıcı olarak geliyor."] },
            { who: "nar", say: ["Behind the words, Britain meant to hold the country. Under the secret Sykes–Picot agreement of 1916, Baghdad and Basra were already marked for British rule.",
              "Sözlerin ardında Britanya'nın ülkeyi elinde tutma niyeti vardı. 1916'daki gizli Sykes-Picot anlaşmasında Bağdat ve Basra şimdiden İngiliz yönetimine ayrılmıştı."] },
            { who: "nar", say: ["Three years later, in 1920, much of Iraq would rise in revolt against British rule.",
              "Üç yıl sonra, 1920'de, Irak'ın büyük bölümü İngiliz yönetimine karşı ayaklanacaktı."] }
          ]
        }
      ]
    },
    {
      title: ["First Gaza", "Birinci Gazze Muharebesi"],
      when: ["26–27 March 1917", "26-27 Mart 1917"],
      shots: [
        {
          set: "map", mood: "desert", cam: { m: "push", at: "gaza", k1: 1.25 },
          o: { view: [32.2, 36.4, 30.3, 32.9], title: ["Southern Palestine", "Güney Filistin"], sub: ["March 1917", "Mart 1917"],
            places: ["gaza", "beersheba", "jerusalem", "jaffa"],
            routes: [{ pts: [[30.95, 32.35], [31.13, 33.8], [31.29, 34.25]], side: "e", ship: false, at: [0.04, 0.35], label: ["Railway and pipeline", "Demiryolu ve su borusu"] }],
            fronts: [{ key: "gaza1917", side: "c", at: [0.35, 0.6], dir: -1 }],
            pins: [{ at: [31.29, 34.25], side: "e", t: 0.3, label: ["Rafa", "Refah"] }],
            arrows: [{ from: [31.3, 34.3], to: [31.48, 34.45], side: "e", at: [0.7, 0.92], w: 18 }],
            stamp: ["March 1917", "Mart 1917"] },
          beats: [
            { who: "nar", say: ["Southern Palestine, March 1917. The British Egyptian Expeditionary Force had crossed Sinai, laying a railway and a water pipeline behind it as it went.",
              "Güney Filistin, Mart 1917. İngiliz Mısır Seferî Kuvvetleri, arkasından bir demiryolu ve bir su borusu döşeyerek Sina'yı geçmişti."] },
            { who: "nar", say: ["Gaza was the gateway to Palestine. It was held by Ottoman troops, with German and Austro-Hungarian support, under the German general Friedrich Kress von Kressenstein.",
              "Gazze, Filistin'in kapısıydı. Şehri, Alman ve Avusturya-Macaristan desteğiyle Osmanlı birlikleri tutuyordu; komutan Alman generali Friedrich Kress von Kressenstein'dı."] },
            { who: "nar", say: ["The British field commander, General Charles Dobell, planned to take the town in a single day, before Ottoman reinforcements came and before his horses ran out of water.",
              "İngiliz cephe komutanı General Charles Dobell, şehri Osmanlı takviyeleri gelmeden ve atları susuz kalmadan tek bir günde almayı planladı."] }
          ]
        },
        {
          set: "field", mood: "dawn", fx: "fog", cam: { m: "panR", hand: 1 },
          where: ["Before Gaza · 26 March 1917", "Gazze önleri · 26 Mart 1917"],
          o: { bursts: 3, every: 3200, town: "village", trees: "poplar", wire: false },
          cast: [
            { id: "i1", k: "soldier", side: "uk", act: "charge", x: 150, move: [150, 900, 0.12, 0.85] },
            { id: "i2", k: "soldier", side: "uk", act: "charge", x: 20, move: [20, 760, 0.16, 0.9] },
            { id: "i3", k: "officer", side: "uk", hat: "brodie", act: "charge", x: 260, move: [260, 1050, 0.1, 0.8] },
            { id: "lh1", k: "horse", x: -250, y: 690, s: 0.55, depth: 0.7, hat: "slouch", move: [-250, 1850, 0.45, 0.98] },
            { id: "lh2", k: "horse", x: -420, y: 700, s: 0.55, depth: 0.7, hat: "slouch", move: [-420, 1700, 0.48, 0.98] }
          ],
          beats: [
            { who: "nar", say: ["On 26 March thick sea fog delayed the attack for hours. Then British infantry fought their way up Ali Muntar, the hill that guarded Gaza from the south-east.",
              "26 Mart'ta yoğun bir deniz sisi taarruzu saatlerce geciktirdi. Sonra İngiliz piyadesi, Gazze'yi güneydoğudan koruyan Ali Muntar tepesine çarpışarak tırmandı."],
              cue: "+6 boom:900:760:1:0.9 i2:fall" },
            { who: "nar", say: ["Meanwhile Australian, New Zealand and British horsemen swung round the town to the north and east. By dusk some had pushed into Gaza's outskirts.",
              "Bu arada Avustralyalı, Yeni Zelandalı ve İngiliz süvariler şehrin kuzeyinden ve doğusundan dolandı. Akşama doğru bazıları Gazze'nin kenar mahallelerine girmişti."] }
          ]
        },
        {
          set: "trench", mood: "night", cam: { m: "push", k1: 1.1 },
          where: ["Gaza · the Ottoman lines · night of 26 March", "Gazze · Osmanlı hatları · 26 Mart gecesi"],
          o: { flares: 2, flashes: true },
          cast: [
            { id: "d1", k: "soldier", side: "tr", x: 470, act: "aim" },
            { id: "d2", k: "soldier", side: "tr", x: 730, act: "crouch" },
            { id: "tiller", k: "officer", side: "tr", hat: "kalpak", x: 1040, face: -1, act: "point", arg: 1.6 }
          ],
          beats: [
            { who: "nar", say: ["Inside Gaza the garrison of a few thousand men held on. Kress sent reinforcements, and the defenders' commander refused to give in.",
              "Gazze'nin içinde birkaç bin kişilik garnizon direnmeyi sürdürdü. Kress takviye kuvvetler gönderdi; savunmanın komutanı teslim olmayı reddetti."] },
            { who: "nar", say: ["The British commanders, fearing those reinforcements and with their horses still unwatered, called off the attack at nightfall. Men pulled back from ground they had won.",
              "İngiliz komutanlar, bu takviyelerden çekinerek ve atları hâlâ susuz olduğu için akşam karanlığında taarruzu durdurdu. Askerler kazandıkları mevzilerden geri çekildi."] },
            { who: "nar", say: ["On 27 March Ottoman counter-attacks retook the lost positions. The First Battle of Gaza was an Ottoman victory.",
              "27 Mart'ta Osmanlı karşı taarruzları kaybedilen mevzileri geri aldı. Birinci Gazze Muharebesi bir Osmanlı zaferiyle sonuçlandı."], cue: "d2:aim +4 tiller:raise" }
          ]
        },
        {
          set: "desert", mood: "dusk", cam: { m: "pull", k0: 1.1 },
          where: ["Gaza · after the battle", "Gazze · muharebeden sonra"],
          o: { town: "village", palms: true },
          cast: [
            { id: "obs", k: "officer", side: "tr", hat: "kabalak", binoc: true, x: 620, act: "look" },
            { id: "sv1", k: "soldier", side: "tr", x: 880, face: -1 },
            { id: "sv2", k: "soldier", side: "tr", x: 1080, face: -1, act: "sit" }
          ],
          beats: [
            { who: "nar", say: ["The British lost about 4,000 men, 523 of them killed. Ottoman losses were about 2,400.",
              "İngilizler 523'ü ölü olmak üzere 4.000 kadar kayıp verdi. Osmanlı kayıpları yaklaşık 2.400'dü."] },
            { who: "nar", say: ["The British commander in Egypt, General Sir Archibald Murray, reported the battle to London as a near success. London told him to try again, and soon.",
              "Mısır'daki İngiliz komutan General Sir Archibald Murray, muharebeyi Londra'ya neredeyse başarılı olmuş gibi bildirdi. Londra ondan bir an önce yeniden denemesini istedi."] },
            { who: "nar", say: ["In April the Ottoman authorities ordered Gaza's civilians to leave, and the town became a fortress. For the army in Palestine the victory came as a welcome relief after Baghdad.",
              "Nisan'da Osmanlı yönetimi Gazze'nin sivil halkına şehri terk etmesini emretti ve şehir bir kaleye dönüştü. Filistin'deki ordu için bu zafer, Bağdat'tan sonra ilaç gibi gelmişti."] }
          ]
        }
      ]
    }
  ]
});

/* ======================= APRIL 1917 ======================= */
GW.film("1917-04", {
  title: ["America", "Amerika"],
  date: ["April 1917", "Nisan 1917"],
  mood: "day",
  poster: [0, 1, 0.6],
  topics: [
    {
      title: ["Safe for Democracy", "Demokrasi İçin Güvenli Bir Dünya"],
      when: ["1 March – 20 April 1917", "1 Mart – 20 Nisan 1917"],
      shots: [
        {
          set: "street", mood: "day", cam: { m: "push", k1: 1.08 },
          where: ["New York · 1 March 1917", "New York · 1 Mart 1917"],
          o: { vista: "clock", lit: 0.1 },
          cast: [
            { id: "newsboy", k: "child", paper: true, x: 520, act: "wave" },
            { id: "reader1", k: "civ", hat: "bowler", x: 800, act: "read", paper: true },
            { id: "reader2", k: "woman", x: 1000, face: -1 },
            { id: "reader3", k: "civ", hat: "boater", x: 1180, face: -1, act: "read", paper: true }
          ],
          beats: [
            { who: "nar", say: ["On 1 March 1917 the Zimmermann Telegram was printed in newspapers across the United States. Germany, readers learned, had offered Mexico part of the American South-West.",
              "1 Mart 1917'de Zimmermann Telgrafı Amerika'nın dört bir yanında gazetelerde yayımlandı. Okurlar, Almanya'nın Meksika'ya Amerika'nın güneybatısından toprak vaat ettiğini öğrendi."] },
            { who: "nar", say: ["Some Americans called it a British forgery. On 3 March Zimmermann settled the question himself, when the Hearst reporter William Bayard Hale asked him about it.",
              "Bazı Amerikalılar bunun bir İngiliz sahtekârlığı olduğunu söyledi. 3 Mart'ta Hearst muhabiri William Bayard Hale sorunca, meseleyi bizzat Zimmermann çözdü."] },
            { who: "zimmermann", q: "att", src: "Reported by Hearst correspondent William Bayard Hale, Berlin, 3 Mar 1917 (National WWI Museum); German wording not found",
              say: ["I cannot deny it. It is true.", "Bunu inkâr edemem. Doğrudur."] },
            { who: "nar", say: ["In March U-boats sank several American merchant ships, with loss of life. And the fall of the Tsar meant that America would not be fighting beside an autocrat.",
              "Mart ayında denizaltılar birkaç Amerikan ticaret gemisini batırdı; can kaybı da oldu. Çar'ın düşüşü ise Amerika'nın artık bir mutlak hükümdarın yanında savaşmayacağı anlamına geliyordu."] }
          ]
        },
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [800, 470], k1: 1.18 },
          where: ["Washington · the Capitol · 2 April 1917, evening", "Washington · Kongre Binası · 2 Nisan 1917, akşam"],
          o: { kind: "parliament", flag: "us", cheer: 0.84, raised: 0.35 },
          cast: [{ id: "wilson", k: "minister", glasses: true, x: 800 }],
          beats: [
            { who: "nar", say: ["On the evening of 2 April President Wilson went before a joint session of Congress. He asked it to declare that Germany's actions amounted to war on the United States.",
              "2 Nisan akşamı Başkan Wilson Kongre'nin ortak oturumuna çıktı. Almanya'nın davranışlarının Amerika Birleşik Devletleri'ne karşı savaş anlamına geldiğini ilan etmesini istedi."] },
            { who: "wilson", q: "doc", src: "Wilson, war message to Congress, 2 Apr 1917 (History Matters, GMU; BYU WWI Document Archive)",
              say: ["The world must be made safe for democracy. Its peace must be planted upon the tested foundations of political liberty.",
                "Dünya demokrasi için güvenli hâle getirilmelidir. Barışı, siyasi özgürlüğün sınanmış temelleri üzerine kurulmalıdır."] },
            { who: "wilson", q: "doc", src: "Same speech, closing passage",
              say: ["But the right is more precious than peace, and we shall fight for the things which we have always carried nearest our hearts—for democracy…",
                "Ama hak, barıştan daha değerlidir ve her zaman kalbimize en yakın tuttuğumuz şeyler için savaşacağız: demokrasi için…"] },
            { who: "nar", say: ["He also welcomed the revolution in Russia, which had swept away the Tsar a few weeks before. When he finished, the chamber rose to cheer him.",
              "Birkaç hafta önce Çar'ı deviren Rusya'daki devrimi de selamladı. Konuşması bitince salondakiler ayağa kalkıp onu alkışladı."] }
          ]
        },
        {
          set: "hall", mood: "day", cam: { m: "push", at: [820, 560], k1: 1.1 },
          where: ["The White House · 6 April 1917", "Beyaz Saray · 6 Nisan 1917"],
          o: { kind: "office", city: "washington", mapView: "europe", hour: 13 },
          cast: [
            { id: "wilson", k: "minister", glasses: true, x: 820, act: "sit" },
            { id: "aide", k: "civ", hat: "bare", x: 1110, face: -1, act: "attention" },
            { id: "aide2", k: "officer", side: "us", hat: "peak", x: 470, face: 1 }
          ],
          beats: [
            { who: "nar", say: ["The Senate voted for war on 4 April, by 82 votes to 6. The House of Representatives followed on 6 April, by 373 votes to 50.",
              "Senato 4 Nisan'da 6'ya karşı 82 oyla savaş kararı aldı. Temsilciler Meclisi de 6 Nisan'da 50'ye karşı 373 oyla onu izledi."] },
            { who: "nar", say: ["Among the fifty who voted no was Jeannette Rankin of Montana, the first woman ever elected to Congress.",
              "Hayır diyen elli kişi arasında, Kongre'ye seçilen ilk kadın olan Montanalı Jeannette Rankin de vardı."] },
            { who: "nar", say: ["Wilson signed the declaration the same day. The United States was at war with Germany, not yet with Austria-Hungary, and never with the Ottoman Empire or Bulgaria.",
              "Wilson savaş ilanını aynı gün imzaladı. Amerika Birleşik Devletleri artık Almanya ile savaştaydı; Avusturya-Macaristan ile henüz değil, Osmanlı Devleti ve Bulgaristan ile ise hiçbir zaman."],
              cue: "+1.5 wilson:sign" }
          ]
        },
        {
          set: "skyline", mood: "dusk", cam: "panR",
          where: ["Istanbul · April 1917", "İstanbul · Nisan 1917"],
          o: { city: "istanbul", harbor: true, occ: "br" },
          beats: [
            { who: "nar", say: ["On 20 April the Ottoman government broke off relations with Washington. The two countries never went to war, and American colleges and relief work in the Empire largely carried on.",
              "20 Nisan'da Osmanlı hükümeti Washington ile ilişkilerini kesti. İki ülke hiçbir zaman savaşmadı; Amerikan kolejleri ve imparatorluktaki yardım çalışmaları büyük ölçüde sürdü."] },
            { who: "nar", say: ["America had only a small army. But its money, its ships, its food and its millions of young men changed every calculation in Berlin, Vienna and Istanbul.",
              "Amerika'nın ordusu küçüktü. Ama parası, gemileri, gıdası ve milyonlarca genç erkeği Berlin'de, Viyana'da ve İstanbul'da bütün hesapları değiştirdi."] }
          ]
        }
      ]
    },
    {
      title: ["The Sealed Train", "Mühürlü Vagon"],
      when: ["9–17 April 1917", "9-17 Nisan 1917"],
      shots: [
        {
          set: "station", mood: "day", cam: { m: "push", at: [760, 560], k1: 1.1 },
          where: ["Zurich station · 9 April 1917", "Zürih garı · 9 Nisan 1917"],
          cast: [
            { id: "train", k: "train", x: 1480, y: 845, cars: 3 },
            { id: "lenin", k: "lenin", x: 380, face: 1 },
            { id: "krupskaya", k: "woman", col: "#3a3a3a", x: 250, face: 1 },
            { id: "exile1", k: "civ", hat: "bowler", bag: true, x: 560, face: 1 },
            { id: "exile2", k: "civ", hat: "flatcap", x: 130, face: 1 }
          ],
          beats: [
            { who: "nar", say: ["In Switzerland the exiled Russian revolutionary Vladimir Lenin was desperate to get home. The Allies would not let him through; the only road lay across Germany.",
              "İsviçre'de sürgündeki Rus devrimci Vladimir Lenin ülkesine dönmek için can atıyordu. İtilaf devletleri ona yol vermiyordu; tek yol Almanya'dan geçiyordu."] },
            { who: "nar", say: ["Berlin agreed to let him cross. The German government hoped that Lenin, who wanted Russia out of the war, would weaken its enemy from within.",
              "Berlin geçişine izin verdi. Alman hükümeti, Rusya'nın savaştan çekilmesini isteyen Lenin'in düşmanı içeriden zayıflatacağını umuyordu."] },
            { who: "nar", say: ["On 9 April Lenin, his wife Nadezhda Krupskaya and about thirty other exiles left Zurich. Their carriage was 'sealed': they would not leave it or talk to Germans on the way.",
              "9 Nisan'da Lenin, eşi Nadejda Krupskaya ve otuz kadar sürgün Zürih'ten yola çıktı. Vagonları 'mühürlü'ydü: yolda vagondan inmeyecek, Almanlarla konuşmayacaklardı."],
              cue: "lenin:walk:900 +0.6 krupskaya:walk:760 +1 exile1:walk:1040 exile2:walk:640" }
          ]
        },
        {
          set: "map", mood: "amber", cam: { m: "pull", k0: 1.1 },
          o: { view: [4, 34, 45.5, 67], title: ["Lenin's Journey", "Lenin'in Yolculuğu"], sub: ["9–16 April 1917", "9-16 Nisan 1917"],
            places: ["berlin", "petrograd"],
            routes: [{ pts: [[47.37, 8.54], [50.1, 8.7], "berlin", [54.51, 13.64], [55.38, 13.16], [59.33, 18.07], [63.8, 20.3], [65.85, 24.15], [62.6, 25.7], [60.17, 24.94], "petrograd"], side: "red", ship: false, at: [0.05, 0.7] }],
            pins: [{ at: [47.37, 8.54], side: "red", t: 0.05, label: ["Zurich", "Zürih"] }, { at: [59.33, 18.07], side: "n", t: 0.35, label: ["Stockholm", "Stokholm"] },
              { at: [65.85, 24.15], side: "n", t: 0.5, label: ["Tornio", "Tornio"] }],
            stamp: ["April 1917", "Nisan 1917"] },
          beats: [
            { who: "nar", say: ["The train crossed Germany to the Baltic coast. A ferry took the travellers to Sweden, and they went on by rail round the Gulf of Bothnia into Russian Finland.",
              "Tren Almanya'yı boydan boya geçip Baltık kıyısına ulaştı. Yolcular bir feribotla İsveç'e geçti, oradan trenle Botni Körfezi'ni dolanarak Rusya'ya bağlı Finlandiya'ya girdi."] },
            { who: "nar", say: ["Germany also gave money to the Bolsheviks. Historians agree that money came, but still argue about how much there was and how much difference it made.",
              "Almanya Bolşeviklere para da verdi. Tarihçiler paranın geldiği konusunda hemfikirdir; ama miktarını ve ne kadar etkili olduğunu hâlâ tartışır."] }
          ]
        },
        {
          set: "station", mood: "night", cam: { m: "push", at: [800, 560], k1: 1.12 },
          where: ["Petrograd · the Finland Station · 16 April 1917, near midnight", "Petrograd · Finlandiya Garı · 16 Nisan 1917, gece yarısına doğru"],
          cast: [
            { id: "train", k: "train", x: 700, y: 845, cars: 2, lit: true },
            { id: "lenin", k: "lenin", x: 820, face: 1, act: "raise" },
            { id: "sailorA", k: "sailor", side: "ru", x: 1040, face: -1, act: "cheer" },
            { id: "soldA", k: "soldier", side: "ru", hat: "papakha", x: 1200, face: -1, flag: "#8f2a22" },
            { id: "workA", k: "worker", x: 1360, face: -1, act: "raise" }
          ],
          beats: [
            { who: "nar", say: ["Late on 16 April, 3 April by the Russian calendar, Lenin reached the Finland Station in Petrograd. Workers, soldiers and sailors were waiting with red banners.",
              "16 Nisan gecesi, Rus takvimiyle 3 Nisan'da, Lenin Petrograd'daki Finlandiya Garı'na vardı. İşçiler, askerler ve denizciler onu kızıl bayraklarla bekliyordu."] },
            { who: "nar", say: ["Russia was now ruled by a Provisional Government under Prince Georgy Lvov. It had promised the Allies that Russia would fight on.",
              "Rusya'yı artık Prens Georgi Lvov başkanlığındaki Geçici Hükümet yönetiyordu. Bu hükümet, Rusya'nın savaşmaya devam edeceğine dair müttefiklere söz vermişti."] },
            { who: "nar", say: ["Lenin did not praise it. Standing on an armoured car outside the station, he called instead for a socialist revolution across the world.",
              "Lenin bu hükümeti övmedi. Garın önünde bir zırhlı otomobilin üzerine çıkıp bunun yerine bütün dünyada bir sosyalist devrim çağrısı yaptı."], cue: "lenin:point:2.2" }
          ]
        },
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [800, 520], k1: 1.12 },
          where: ["Petrograd · the Tauride Palace · 17 April 1917", "Petrograd · Tavrida Sarayı · 17 Nisan 1917"],
          o: { kind: "club", windows: 3 },
          cast: [
            { id: "lenin", k: "lenin", x: 800, face: 1, act: "point", arg: 1.8 },
            { id: "b1", k: "worker", x: 420, face: 1 },
            { id: "b2", k: "soldier", side: "ru", hat: "papakha", rifle: false, x: 1080, face: -1 },
            { id: "b3", k: "civ", hat: "bare", glasses: true, x: 1250, face: -1, act: "read", paper: true }
          ],
          beats: [
            { who: "nar", say: ["On 17 April he set out his programme, soon known as the April Theses: no support for the Provisional Government, and no support for the war.",
              "17 Nisan'da kısa sürede 'Nisan Tezleri' diye anılacak programını açıkladı: Geçici Hükümet'e destek yok, savaşa destek yok."] },
            { who: "nar", say: ["He demanded 'all power to the Soviets', the councils of workers and soldiers. Many Bolsheviks thought him extreme at first; within weeks he had won the party over.",
              "'Bütün iktidar Sovyetlere', yani işçi ve asker konseylerine, diye talep etti. Pek çok Bolşevik önce onu aşırı buldu; ama Lenin birkaç hafta içinde partiyi kazandı."] },
            { who: "nar", say: ["His slogans were short and simple: peace, land and bread. To exhausted soldiers and hungry workers, they were hard to resist.",
              "Sloganları kısa ve basitti: barış, toprak ve ekmek. Bitkin askerler ve aç işçiler için bunlara karşı koymak zordu."], cue: "b1:raise" }
          ]
        }
      ]
    },
    {
      title: ["Vimy, the Chemin des Dames and Gaza", "Vimy, Chemin des Dames ve Gazze"],
      when: ["9–19 April 1917", "9-19 Nisan 1917"],
      shots: [
        {
          set: "nml", mood: "dawn", fx: "snow", cam: { m: "panR", hand: 1 },
          where: ["Vimy Ridge · 05.30, 9 April 1917", "Vimy sırtı · 9 Nisan 1917, saat 05.30"],
          o: { bursts: 4, every: 2600 },
          cast: [
            { id: "c1", k: "soldier", side: "uk", act: "charge", x: 150, move: [150, 1000, 0.12, 0.8] },
            { id: "c2", k: "soldier", side: "uk", act: "charge", x: 20, move: [20, 880, 0.16, 0.85] },
            { id: "c3", k: "officer", side: "uk", hat: "brodie", act: "charge", x: 300, move: [300, 1120, 0.1, 0.78] }
          ],
          beats: [
            { who: "nar", say: ["On 9 April, Easter Monday, the British opened the Battle of Arras. At 05:30, in sleet and snow, the four Canadian divisions stormed Vimy Ridge, attacking together for the first time.",
              "9 Nisan Paskalya Pazartesisi'nde İngilizler Arras Muharebesi'ni başlattı. Saat 05.30'da, sulu kar altında, dört Kanada tümeni ilk kez birlikte saldırarak Vimy sırtına atıldı."],
              cue: "+7 boom:1100:760:1.1:0.9 c2:fall" },
            { who: "nar", say: ["Behind a creeping barrage, more than 15,000 Canadian infantry overran the German front line. By 12 April the whole ridge was theirs.",
              "Sürünen bir baraj ateşinin arkasından 15.000'i aşkın Kanadalı piyade Alman ön hattını çiğnedi. 12 Nisan'da bütün sırt onların elindeydi."] },
            { who: "nar", say: ["It cost 10,602 Canadian casualties, 3,598 of them killed. They fought as part of a British army, with British guns and a British brigade alongside them.",
              "Bunun bedeli, 3.598'i ölü olmak üzere 10.602 Kanadalı kayıptı. Kanadalılar bir İngiliz ordusunun parçası olarak, İngiliz toplarıyla ve yanlarında bir İngiliz tugayıyla savaştı."] }
          ]
        },
        {
          set: "sky", mood: "dawn", cam: "panR",
          where: ["The sky over Arras · April 1917", "Arras semaları · Nisan 1917"],
          o: { city: "town" },
          cast: [
            { id: "p1", k: "plane", x: -120, y: 300, s: 0.9, move: [-120, 1750, 0.04, 0.85] },
            { id: "p2", k: "plane", x: -380, y: 380, s: 0.8, move: [-380, 1650, 0.08, 0.9] },
            { id: "p3", k: "plane", x: 1800, y: 240, s: 0.7, face: -1, move: [1800, -250, 0.15, 0.95] }
          ],
          beats: [
            { who: "nar", say: ["Above Arras the British flying corps had its worst month of the war. By the common count some 245 British aircraft were lost in April. Pilots called it 'Bloody April'.",
              "Arras semalarında İngiliz hava kuvvetleri savaşın en kötü ayını yaşadı. Yaygın hesaba göre Nisan'da 245 kadar İngiliz uçağı kaybedildi. Pilotlar buna 'Kanlı Nisan' dedi."],
              cue: "+6 boom:980:330:0.6:0.7" }
          ]
        },
        {
          set: "map", mood: "amber", cam: { m: "push", at: "chemin", k1: 1.2 },
          o: { view: [2.2, 5, 48.9, 50.5], title: ["The Nivelle Offensive", "Nivelle Taarruzu"], sub: ["16 April 1917", "16 Nisan 1917"],
            places: ["chemin", "soissons", "reims", "arras", "vimy"],
            fronts: [{ pts: [[50.29, 2.8], [50.18, 3.0], [49.85, 3.28], [49.62, 3.38], [49.43, 3.52], [49.44, 3.75], [49.41, 3.95], [49.3, 4.1], [49.2, 4.3], [49.18, 4.54]], side: "c", at: [0.03, 0.25] }],
            arrows: [{ from: [49.2, 3.5], to: [49.52, 3.62], side: "e", at: [0.45, 0.62], w: 22, label: ["Nivelle", "Nivelle"] },
              { from: [49.15, 3.9], to: [49.47, 3.95], side: "e", at: [0.5, 0.66], w: 22 }],
            stamp: ["April 1917", "Nisan 1917"] },
          beats: [
            { who: "nar", say: ["Further south the new French commander, General Robert Nivelle, promised to break the German line within 48 hours, and without heavy losses.",
              "Daha güneyde yeni Fransız başkomutanı General Robert Nivelle, Alman hattını 48 saat içinde ve ağır kayıp vermeden yaracağına söz verdi."] },
            { who: "nar", say: ["On 16 April at 06:00, after ten days of bombardment, the French attacked along the Chemin des Dames, a long ridge above the river Aisne, on a front of 40 kilometres.",
              "16 Nisan saat 06.00'da, on günlük bir bombardımanın ardından Fransızlar, Aisne nehrine bakan uzun Chemin des Dames sırtı boyunca 40 kilometrelik bir cephede saldırdı."] }
          ]
        },
        {
          set: "nml", mood: "storm", fx: "rain", cam: { m: "panR", hand: 1 },
          where: ["The Chemin des Dames · 16 April 1917", "Chemin des Dames · 16 Nisan 1917"],
          o: { bursts: 5, every: 2200 },
          cast: [
            { id: "f1", k: "soldier", side: "fr", act: "charge", x: 140, move: [140, 900, 0.08, 0.7] },
            { id: "f2", k: "soldier", side: "fr", act: "charge", x: 10, move: [10, 760, 0.12, 0.75] },
            { id: "f3", k: "officer", side: "fr", hat: "adrian", act: "charge", x: 280, move: [280, 1000, 0.06, 0.66] },
            { id: "mgde", k: "mg", x: 1420, y: 700, s: 0.8, depth: 0.8, face: -1 }
          ],
          beats: [
            { who: "nar", say: ["The Germans had seen it coming. Their machine guns survived in deep shelters and old quarries, and cut the French down as they climbed the slopes.",
              "Almanlar taarruzu önceden sezmişti. Makineli tüfekleri derin sığınaklarda ve eski taş ocaklarında sağ kalmıştı; yamaçlara tırmanan Fransızları biçtiler."],
              cue: "mgde:fire +5 f3:fall +6.5 f1:fall" },
            { who: "nar", say: ["In ten days the French lost about 130,000 men, some 30,000 of them killed. The promised breakthrough never came, and the army's trust in its generals began to break.",
              "On günde Fransızlar, 30.000 kadarı ölü olmak üzere yaklaşık 130.000 kayıp verdi. Vaat edilen yarma hiç gerçekleşmedi ve ordunun generallerine duyduğu güven sarsılmaya başladı."] }
          ]
        },
        {
          set: "desert", mood: "day", cam: { m: "panR", hand: 0.6 },
          where: ["Second Gaza · 17–19 April 1917", "İkinci Gazze · 17-19 Nisan 1917"],
          o: { town: "village", palms: true },
          cast: [
            { id: "tk", k: "tank", x: 260, y: 790, s: 1.05, move: [260, 700, 0.1, 0.7] },
            { id: "e1", k: "soldier", side: "uk", act: "charge", x: 60, move: [60, 520, 0.2, 0.7] },
            { id: "o1", k: "soldier", side: "tr", x: 1180, face: -1, act: "aim" },
            { id: "o2", k: "soldier", side: "tr", x: 1360, face: -1, act: "aim" }
          ],
          beats: [
            { who: "nar", say: ["In Palestine the British tried again at Gaza on 17–19 April, now with a few tanks and gas shells. The Ottoman defenders had dug a line of trenches towards Beersheba.",
              "Filistin'de İngilizler 17-19 Nisan'da, bu kez birkaç tank ve gaz mermisiyle, Gazze'yi yeniden denedi. Osmanlı savunucuları Birüssebi'ye doğru uzanan bir siper hattı kazmıştı."] },
            { who: "nar", say: ["The frontal attack failed. The British lost about 6,444 men, the defenders about 2,000. It was the Ottoman army's greatest defensive victory in Palestine that year.",
              "Cepheden yapılan taarruz başarısız oldu. İngilizler 6.444 kadar, savunanlar ise yaklaşık 2.000 kayıp verdi. Bu, Osmanlı ordusunun o yıl Filistin'deki en büyük savunma zaferiydi."],
              cue: "+3 boom:720:760:1.2:0.95 shake:8 tk:stop +4 e1:fall" },
            { who: "nar", say: ["Murray was recalled. In his place London sent General Sir Edmund Allenby, who had just led the British Third Army at Arras.",
              "Murray geri çağrıldı. Londra onun yerine, Arras'ta İngiliz 3. Ordusu'nu yöneten General Sir Edmund Allenby'yi gönderdi."] }
          ]
        }
      ]
    }
  ]
});

/* ======================= MAY 1917 ======================= */
GW.film("1917-05", {
  title: ["Mutiny", "Başkaldırı"],
  date: ["May 1917", "Mayıs 1917"],
  mood: "storm",
  poster: [0, 0, 0.5],
  topics: [
    {
      title: ["The French Army Says No", "Fransız Ordusu 'Hayır' Diyor"],
      when: ["Late April – June 1917", "Nisan sonu – Haziran 1917"],
      shots: [
        {
          set: "trench", mood: "night", cam: { m: "push", k1: 1.1 },
          where: ["Behind the Chemin des Dames · May 1917", "Chemin des Dames'ın gerisi · Mayıs 1917"],
          o: { flares: 1, flashes: true },
          cast: [
            { id: "p1", k: "soldier", side: "fr", x: 420, act: "sit" },
            { id: "p2", k: "soldier", side: "fr", x: 640, act: "sit" },
            { id: "p3", k: "soldier", side: "fr", x: 880, face: -1, act: "raise" },
            { id: "lt", k: "officer", side: "fr", hat: "kepi", x: 1200, face: -1, act: "point", arg: 1.5 }
          ],
          beats: [
            { who: "nar", say: ["After the failure on the Chemin des Dames, something new happened in the French army. From late April, and above all from late May, whole units refused to attack again.",
              "Chemin des Dames'daki başarısızlıktan sonra Fransız ordusunda yeni bir şey oldu. Nisan sonundan, özellikle de Mayıs sonundan itibaren koca birlikler yeniden saldırmayı reddetti."] },
            { who: "nar", say: ["Most did not desert or turn on their officers. They would hold their trenches, but they would not go over the top. Historians often compare it to a strike.",
              "Çoğu firar etmedi, subaylarına da saldırmadı. Siperlerini tutacaklardı ama siperden çıkıp saldırmayacaklardı. Tarihçiler bunu çoğu zaman bir greve benzetir."] },
            { who: "soldierFr", q: "att", src: "Slogan recorded in French army reports, May–June 1917, as cited in the studies of Pedroncini and later historians; not re-checked in the research session",
              say: ["Down with the war!", "Kahrolsun savaş!"], cue: "p3:raise" },
            { who: "nar", say: ["They asked for leave, better food and rest, and an end to pointless attacks. Some units sang the 'Internationale'; a few talked of marching on Paris.",
              "İzin, daha iyi yemek ve dinlenme istiyor, anlamsız taarruzlara son verilmesini talep ediyorlardı. Bazı birlikler 'Enternasyonal'i söyledi; birkaçı Paris'e yürümekten söz etti."] }
          ]
        },
        {
          set: "road", mood: "dusk", cam: "panR",
          where: ["The Aisne · June 1917", "Aisne · Haziran 1917"],
          o: { hills: true, n: 0 },
          cast: [
            { id: "r1", k: "soldier", side: "fr", x: 380, act: "sit" },
            { id: "r2", k: "soldier", side: "fr", x: 560, face: -1, act: "sit" },
            { id: "r3", k: "soldier", side: "fr", x: 800, act: "stand" },
            { id: "r4", k: "soldier", side: "fr", x: 1010, face: -1, act: "sit" }
          ],
          beats: [
            { who: "nar", say: ["The numbers are still argued over. Estimates of the soldiers involved run from about 40,000 to 80,000, and dozens of divisions were affected.",
              "Rakamlar hâlâ tartışılıyor. Olaylara katılan asker sayısına dair tahminler 40.000 ile 80.000 arasında değişir; onlarca tümen bundan etkilendi."] }
          ]
        },
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [700, 520], k1: 1.12 },
          where: ["French General Headquarters · May 1917", "Fransız Genel Karargâhı · Mayıs 1917"],
          o: { kind: "office", city: "town", outside: "trees", mapView: "west", hour: 9 },
          cast: [
            { id: "petain", k: "officer", side: "fr", hat: "kepi", mus: "walrus", x: 600, face: 1 },
            { id: "foch", k: "officer", side: "fr", hat: "kepi", mus: "brush", x: 1080, face: -1, act: "read", paper: true }
          ],
          beats: [
            { who: "nar", say: ["On 15 May General Philippe Pétain, the defender of Verdun, replaced Nivelle as commander-in-chief. General Ferdinand Foch became chief of the general staff.",
              "15 Mayıs'ta Verdun'ün savunucusu General Philippe Pétain, Nivelle'in yerine başkomutan oldu. General Ferdinand Foch da genelkurmay başkanlığına getirildi."] },
            { who: "nar", say: ["Pétain went from division to division. He listened to the men and promised regular leave, better food, proper rest camps and no more hopeless offensives.",
              "Pétain tümen tümen dolaştı. Askerleri dinledi; düzenli izin, daha iyi yemek, gerçek dinlenme kampları ve bir daha umutsuz taarruz yapılmayacağı sözü verdi."], cue: "petain:point:1.6" },
            { who: "petain", q: "att", src: "Widely attributed to Pétain in 1917 ('J'attends les Américains et les chars'); no contemporary source located in the research session",
              say: ["I am waiting for the Americans and the tanks.", "Amerikalıları ve tankları bekliyorum."] }
          ]
        },
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [800, 500], k1: 1.1 },
          where: ["A court-martial · June 1917", "Bir divan-ı harp · Haziran 1917"],
          o: { kind: "court" },
          cast: [
            { id: "judge", k: "officer", side: "fr", hat: "kepi", x: 800, y: 700, s: 1.1, depth: 0.8, act: "read", paper: true },
            { id: "accused", k: "soldier", side: "fr", rifle: false, x: 460, face: 1, act: "attention" },
            { id: "guard", k: "soldier", side: "fr", x: 1180, face: -1 }
          ],
          beats: [
            { who: "nar", say: ["Pétain also used the courts. According to the historian Guy Pedroncini, 3,427 soldiers were convicted, 554 were sentenced to death and 49 were shot.",
              "Pétain mahkemeleri de kullandı. Tarihçi Guy Pedroncini'ye göre 3.427 asker mahkûm edildi, 554'ü ölüm cezasına çarptırıldı ve 49'u kurşuna dizildi."] },
            { who: "nar", say: ["Other historians count differently. One study finds 671 death sentences; others count only about thirty executions for acts of mutiny itself.",
              "Başka tarihçiler farklı sayar. Bir araştırma 671 ölüm cezası bulur; bazıları ise doğrudan isyan eylemleri için yalnızca otuz kadar idam sayar."] },
            { who: "nar", say: ["By the summer, order had returned. For the rest of 1917 the French army made only limited attacks, carefully prepared.",
              "Yaz geldiğinde düzen yeniden sağlanmıştı. Fransız ordusu 1917'nin geri kalanında yalnızca dikkatle hazırlanmış sınırlı taarruzlar yaptı."] }
          ]
        }
      ]
    },
    {
      title: ["Convoys", "Konvoylar"],
      when: ["April – May 1917", "Nisan – Mayıs 1917"],
      shots: [
        {
          set: "map", mood: "storm", cam: { m: "push", at: [49, -9], k1: 1.12 },
          o: { view: [-20, 8, 35, 60], title: ["The Worst Month", "En Kötü Ay"], sub: ["U-boat sinkings, April 1917", "Denizaltıların batırdığı gemiler, Nisan 1917"],
            places: ["london", "liverpool", "brest"],
            pins: [{ at: [50.5, -12], side: "c", t: 0.1 }, { at: [49, -8], side: "c", t: 0.15 }, { at: [51.8, -9.5], side: "c", t: 0.2 }, { at: [48, -6.5], side: "c", t: 0.25 },
              { at: [53.5, -12], side: "c", t: 0.3 }, { at: [46.5, -10], side: "c", t: 0.35 }, { at: [50, -4], side: "c", t: 0.4 }, { at: [36, -6.5], side: "c", t: 0.45 }],
            routes: [{ pts: [[36.1, -5.4], [38, -12], [45, -14], [49.5, -9], "liverpool"], side: "e", at: [0.55, 0.95], label: ["Gibraltar convoy, 10–20 May", "Cebelitarık konvoyu, 10-20 Mayıs"] }],
            stamp: ["April 1917", "Nisan 1917"] },
          beats: [
            { who: "nar", say: ["April 1917 was the U-boats' best month of the war. By the standard figures they sank about 860,000 tons of shipping.",
              "Nisan 1917, denizaltıların savaş boyunca en başarılı olduğu aydı. Standart rakamlara göre yaklaşık 860.000 tonluk gemi batırdılar."] },
            { who: "nar", say: ["Ships were going down faster than British yards could build them, and neutral owners were afraid to sail.",
              "Gemiler İngiliz tersanelerinin yenilerini yapabildiğinden daha hızlı batıyordu; tarafsız armatörler de denize açılmaktan korkuyordu."] }
          ]
        },
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [760, 520], k1: 1.12 },
          where: ["London · the Admiralty · April 1917", "Londra · Amirallik · Nisan 1917"],
          o: { kind: "office", city: "london", mapView: "atlantic", hour: 16 },
          cast: [
            { id: "jellicoe", k: "admiral", side: "uk", x: 600, face: 1 },
            { id: "sims", k: "admiral", side: "us", x: 1070, face: -1, act: "read", paper: true }
          ],
          beats: [
            { who: "nar", say: ["In London the American admiral William Sims was shown the real losses. He later wrote that the First Sea Lord, Admiral Sir John Jellicoe, told him plainly:",
              "Londra'da Amerikalı Amiral William Sims'e gerçek kayıplar gösterildi. Sims sonradan, Birinci Deniz Lordu Amiral Sir John Jellicoe'nun kendisine açıkça şöyle dediğini yazdı:"] },
            { who: "jellicoe", q: "att", src: "As recalled by Rear-Adm. William S. Sims, The Victory at Sea (1920); not checked in the research session",
              say: ["It is impossible for us to go on with the war if losses like this continue.", "Kayıplar böyle sürerse savaşa devam etmemiz imkânsız."] },
            { who: "nar", say: ["The answer was an old one: the convoy. Merchant ships would sail together in groups, guarded by warships, instead of one by one.",
              "Çözüm eskiydi: konvoy. Ticaret gemileri tek tek değil, savaş gemilerinin koruması altında gruplar hâlinde yol alacaktı."] },
            { who: "nar", say: ["Many admirals had resisted it: convoys were slow, and ports would be jammed. But a group of ships was hardly easier to find at sea than a single one.",
              "Pek çok amiral buna karşı çıkmıştı: konvoylar yavaştı, limanlar tıkanacaktı. Ama açık denizde bir gemi grubunu bulmak, tek bir gemiyi bulmaktan pek de kolay değildi."], cue: "sims:point:1.6" },
            { who: "nar", say: ["In late April the Admiralty agreed to try. Prime Minister Lloyd George later claimed the credit, though the Admiralty had begun to move before his visit on 30 April.",
              "Nisan sonunda Amirallik bunu denemeyi kabul etti. Başbakan Lloyd George sonradan başarıyı kendine mal etti; oysa Amirallik, onun 30 Nisan'daki ziyaretinden önce harekete geçmişti."] }
          ]
        },
        {
          set: "sea", mood: "dawn", cam: "panR",
          where: ["A convoy at sea · 1917", "Denizde bir konvoy · 1917"],
          o: { coast: "none", horizon: 620 },
          cast: [
            { id: "m1", k: "ship", ship: "steamer", x: 300, y: 690, s: 0.75, move: [300, 700, 0.02, 1] },
            { id: "m2", k: "ship", ship: "steamer", x: 650, y: 700, s: 0.8, move: [650, 1050, 0.02, 1] },
            { id: "m3", k: "ship", ship: "liner", x: 980, y: 668, s: 0.45, move: [980, 1300, 0.02, 1] },
            { id: "m4", k: "ship", ship: "steamer", x: 520, y: 650, s: 0.4, move: [520, 820, 0.02, 1] },
            { id: "esc", k: "ship", ship: "destroyer", x: 150, y: 772, s: 1.05, move: [150, 900, 0.02, 1] }
          ],
          beats: [
            { who: "nar", say: ["On 10 May a first trial convoy sailed from Gibraltar. It reached Britain on 20 May without losing a single ship.",
              "10 Mayıs'ta ilk deneme konvoyu Cebelitarık'tan yola çıktı. 20 Mayıs'ta tek bir gemi bile kaybetmeden Britanya'ya ulaştı."] },
            { who: "nar", say: ["American destroyers began arriving at Queenstown in Ireland in May, to help hunt the U-boats and guard the convoys.",
              "Mayıs ayında Amerikan muhripleri, denizaltıları avlamaya ve konvoyları korumaya yardım etmek için İrlanda'daki Queenstown limanına gelmeye başladı."] },
            { who: "nar", say: ["Regular Atlantic convoys followed from the summer. Losses fell, although the U-boats went on sinking ships until the last weeks of the war.",
              "Yazdan itibaren düzenli Atlas Okyanusu konvoyları başladı. Kayıplar azaldı; yine de denizaltılar savaşın son haftalarına kadar gemi batırmayı sürdürdü."] }
          ]
        },
        {
          set: "hall", mood: "fire", cam: { m: "push", at: [800, 520], k1: 1.08 },
          where: ["Aboard a U-boat · depth charges", "Bir denizaltının içinde · derinlik bombaları"],
          o: { kind: "sub" },
          cast: [
            { id: "cdr", k: "officer", side: "de", hat: "peak", x: 700, face: 1, act: "look" },
            { id: "sa", k: "sailor", side: "de", x: 450, act: "crouch" },
            { id: "sb", k: "sailor", side: "de", x: 1110, face: -1, act: "crouch" }
          ],
          beats: [
            { who: "nar", say: ["For the U-boat crews the sea grew emptier and more dangerous. Depth charges, hydrophones and minefields took a rising toll of boats and men.",
              "Denizaltı mürettebatı için deniz giderek hem ıssızlaştı hem tehlikeli hâle geldi. Derinlik bombaları, hidrofonlar ve mayın tarlaları gittikçe daha çok tekne ve can aldı."],
              cue: "+3 shake:9 flash:0.2 +7 shake:12 sb:fall" }
          ]
        }
      ]
    },
    {
      title: ["The Isonzo and the Hungry Home Front", "İsonzo ve Aç Cephe Gerisi"],
      when: ["May 1917", "Mayıs 1917"],
      shots: [
        {
          set: "mountain", mood: "day", cam: { m: "panR", hand: 0.8 },
          where: ["The Isonzo front · 12 May 1917", "İsonzo cephesi · 12 Mayıs 1917"],
          o: { fort: false },
          cast: [
            { id: "it1", k: "soldier", side: "it", act: "charge", x: 160, move: [160, 820, 0.1, 0.8] },
            { id: "it2", k: "soldier", side: "it", act: "charge", x: 30, move: [30, 700, 0.14, 0.85] },
            { id: "it3", k: "officer", side: "it", hat: "adrian", act: "charge", x: 300, move: [300, 960, 0.08, 0.75] }
          ],
          beats: [
            { who: "nar", say: ["On the Italian front General Luigi Cadorna opened his tenth offensive on the Isonzo on 12 May, over bare limestone hills north of Trieste.",
              "İtalyan cephesinde General Luigi Cadorna 12 Mayıs'ta, Trieste'nin kuzeyindeki çıplak kireçtaşı tepelerde, İsonzo'daki onuncu taarruzunu başlattı."],
              cue: "+5 boom:980:700:1:0.8 +7 boom:620:740:0.8:0.9 it2:fall" },
            { who: "nar", say: ["Shells shattered the rock into splinters that wounded like shrapnel. The Italians gained a few kilometres, at a heavy price on both sides.",
              "Mermiler kayayı paramparça ediyor, taş kıymıkları şarapnel gibi yaralıyordu. İtalyanlar birkaç kilometre ilerledi; bedeli iki taraf için de ağır oldu."] },
            { who: "nar", say: ["Austria-Hungary was bleeding too. Its young emperor, Karl, had secretly sounded out France about peace through his brother-in-law, Prince Sixtus of Bourbon-Parma. Nothing came of it.",
              "Avusturya-Macaristan da kan kaybediyordu. Genç İmparator Karl, kayınbiraderi Bourbon-Parma Prensi Sixtus aracılığıyla Fransa'nın barışa yatkın olup olmadığını gizlice yoklamıştı. Sonuç çıkmadı."] }
          ]
        },
        {
          set: "street", mood: "day", cam: { m: "push", k1: 1.08 },
          where: ["Istanbul · spring 1917", "İstanbul · 1917 baharı"],
          o: { vista: "mosque", lit: 0.05 },
          cast: [
            { id: "q1", k: "woman", hat: "bun", col: "#2a2a30", x: 420, face: 1 },
            { id: "q2", k: "woman", col: "#34302c", x: 560, face: 1 },
            { id: "q3", k: "civ", hat: "fez", cane: true, x: 700, face: 1 },
            { id: "q4", k: "child", x: 800, face: 1 },
            { id: "baker", k: "worker", hat: "fez", x: 1080, face: -1, act: "read", paper: true }
          ],
          beats: [
            { who: "nar", say: ["In the Ottoman Empire the third year of war brought hunger to the cities. Bread was rationed in Istanbul, and prices rose month after month.",
              "Osmanlı Devleti'nde savaşın üçüncü yılı şehirlere açlık getirdi. İstanbul'da ekmek karneye bağlandı, fiyatlar ay be ay yükseldi."] },
            { who: "nar", say: ["Paper money, the 'evrak-ı nakdiye', lost much of its value, and people trusted only gold and silver. Those who grew rich by hoarding were called 'harp zengini', the war-rich.",
              "Kâğıt para, yani 'evrak-ı nakdiye', değerinin büyük kısmını yitirdi; halk yalnızca altına ve gümüşe güveniyordu. İstifçilikle zengin olanlara 'harp zengini' deniyordu."] },
            { who: "nar", say: ["The capital's food supply was run by companies close to the ruling Committee of Union and Progress. Many Istanbulites blamed them for the shortages.",
              "Başkentin iaşesi, iktidardaki İttihat ve Terakki'ye yakın şirketlerin elindeydi. Pek çok İstanbullu kıtlığın sorumlusu olarak onları görüyordu."] },
            { who: "nar", say: ["With the men at the front, women worked the fields, and more and more of them took jobs in offices, workshops and factories.",
              "Erkekler cephedeyken tarlada kadınlar çalıştı; gittikçe daha çok kadın bürolarda, atölyelerde ve fabrikalarda işe girdi."] }
          ]
        },
        {
          set: "desert", mood: "dusk", cam: { m: "pull", k0: 1.1 },
          where: ["Mount Lebanon and Syria · 1915–1918", "Lübnan Dağı ve Suriye · 1915-1918"],
          o: { town: "village" },
          cast: [
            { id: "mother", k: "woman", bundle: true, x: 700, face: -1, act: "limp", move: [760, 560, 0.1, 0.9] },
            { id: "boy", k: "child", x: 820, face: -1, move: [860, 660, 0.12, 0.9] },
            { id: "oldman", k: "civ", hat: "turban", cane: true, x: 1100, face: -1, act: "sit" }
          ],
          beats: [
            { who: "nar", say: ["Far worse was the famine in Syria and Mount Lebanon. Blockade, locusts, army requisitions and hoarding combined; tens of thousands died, probably far more.",
              "Suriye ve Lübnan Dağı'ndaki kıtlık çok daha korkunçtu. Abluka, çekirge istilası, ordunun el koymaları ve istifçilik bir araya geldi; on binlerce, muhtemelen çok daha fazla insan öldü."] },
            { who: "nar", say: ["In Anatolia, too, villages lost their men and their draught animals to the army. Deserters gathered in the hills, some of them in armed bands.",
              "Anadolu'da da köyler erkeklerini ve çift hayvanlarını orduya kaptırdı. Asker kaçakları dağlarda toplandı; bir kısmı silahlı çeteler oluşturdu."] }
          ]
        },
        {
          set: "map", mood: "amber", cam: { m: "push", at: "istanbul", k1: 1.1 },
          o: { view: [14, 50, 25, 52], title: ["Stretched Thin", "İnce Bir Çizgi"], sub: ["Ottoman commitments, spring 1917", "Osmanlı'nın yükü, 1917 baharı"],
            places: ["istanbul", "baghdad", "gaza", "medina"],
            pins: [{ at: [49.4, 24.6], side: "c", t: 0.15, label: ["Galicia", "Galiçya"] }, { at: [44.4, 26.1], side: "c", t: 0.22, label: ["Romania", "Romanya"] },
              { at: [41.2, 22.6], side: "c", t: 0.29, label: ["Macedonia", "Makedonya"] }, { at: [39.8, 40.5], side: "c", t: 0.36, label: ["Caucasus", "Kafkasya"] }],
            rings: [{ at: "baghdad", t: 0.6, r: 36 }],
            stamp: ["May 1917", "Mayıs 1917"] },
          beats: [
            { who: "nar", say: ["Several Ottoman corps were still fighting in Europe beside Germany, in Galicia, Romania and Macedonia, while the fronts in Iraq and Palestine went short of men.",
              "Birkaç Osmanlı kolordusu hâlâ Avrupa'da, Galiçya'da, Romanya'da ve Makedonya'da Almanya'nın yanında savaşıyordu; Irak ve Filistin cepheleri ise asker sıkıntısı çekiyordu."] },
            { who: "nar", say: ["Enver Pasha now planned, with German help, to take back Baghdad. Far to the south, a small Arab party had left Wejh on 9 May, on a long ride towards Aqaba.",
              "Enver Paşa şimdi Alman yardımıyla Bağdat'ı geri almayı planlıyordu. Çok güneyde ise küçük bir Arap birliği 9 Mayıs'ta Vech'ten Akabe'ye doğru uzun bir yolculuğa çıkmıştı."] }
          ]
        }
      ]
    }
  ]
});
