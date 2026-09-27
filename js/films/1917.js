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
  bolshevikCC: ["Bolshevik Central Committee", "Bolşevik Merkez Komitesi"],
  sassoon: ["2nd Lt. Siegfried Sassoon", "Teğmen Siegfried Sassoon"]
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
            { who: "nar", say: ["Life aboard was cramped, damp and cold. A crew of twenty to forty men lived for weeks among the torpedoes and the diesel engines, in air that stank of oil.",
              "Gemide hayat dar, rutubetli ve soğuktu. Yirmi ile kırk kişi arasındaki bir mürettebat, havası yağ kokan teknede haftalarca torpidoların ve dizel motorlarının arasında yaşıyordu."] },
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
          o: { kind: "office", style: "ministry", city: "berlin", mapView: "europe", hour: 11 },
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
                "Şubat'ın birinde sınırsız denizaltı savaşına başlamak niyetindeyiz. Buna rağmen Amerika Birleşik Devletleri'ni tarafsız tutmaya çalışacağız."] },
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
          o: { kind: "office", style: "war", city: "london", mapView: "atlantic", hour: 2, phone: true },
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
            routes: [{ pts: ["damascus", "amman", "maan", [27.8, 36.9], "medina"], side: "c", ship: false, at: [0.05, 0.4] }],
            notes: [{ at: [28.4, 37.0], t: 0.3, text: ["Hejaz Railway", "Hicaz Demiryolu"], dx: 24, dy: -6 }],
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
              "Fahreddin Paşa teslim olma çağrılarının hepsini reddetti. Medine'yi ve Peygamber'in kabrini, Mondros Mütarekesi'nden iki aydan fazla sonra, Ocak 1919'a kadar elinde tutacaktı."], cue: "fahreddin:point:1.7" },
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
              "Bir denizaltı çoğunlukla su altından torpido atarak saldırırdı ya da yavaş bir ticaret gemisini güverte topuyla batırmak için su üstüne çıkardı."],
              cue: "+4.5 boom:1050:700:1.2:0.8:w flash:0.35 shake:6 +5.5 freighter:sink" },
            { who: "nar", say: ["Survivors took to open boats, often far from land and in freezing winter seas. Many drowned or died of cold before anyone found them.",
              "Kurtulanlar, çoğu zaman karadan çok uzakta ve buz gibi kış denizinde açık filikalara bindi. Pek çoğu, kurtarılmayı beklerken boğuldu ya da soğuktan öldü."],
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
            { who: "nar", say: ["The operation was named Alberich, after the spiteful dwarf of German legend who steals the Rhine gold in Wagner's operas.",
              "Harekâta, Alman efsanelerindeki kinci cüce, Wagner'in operalarında Ren altınını çalan Alberich'in adı verildi."] }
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
              "16-20 Mart arasında Alman birlikleri sessizce yeni hatta çekildi. Artçılar ve makineli tüfek ekipleri, peşlerinden gelecek düşmanı yavaşlatmak için geride kaldı."] },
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
              "İtilaf devletlerinin bahar planları eski çıkıntıyı hedef alıyordu. Şimdi o toprakların çoğu boştu ve taarruzların başka yerlere kaydırılması gerekti."] },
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
              "Ocak ve Şubat boyunca Maude'un birlikleri nehir boyunca adım adım ilerledi ve Osmanlı siperlerini her nehir dirseğinde biraz daha geri itti."] }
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
              "İngilizler 24 Şubat'ta Kût'a yeniden girdi. Şehri geri almışlardı; ama Osmanlı kolordusu kurtulmuştu ve yeniden savaşmaya hazırdı."] }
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
          o: { kind: "office", style: "ministry", city: "petrograd", mapView: "russia", hour: 23, phone: true },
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
              "Kût'tan sonra Maude Dicle boyunca ilerlemeyi sürdürdü. Ordusu on beş günde 160 kilometreden fazla yol aldı; 6. Ordu önünden geri çekildi."] },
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
              "Gece yapılan çekilme, karanlıkta ve göz gözü görmeyen bir kum fırtınası içinde karmakarışık geçti. Ambarlar yakıldı ya da geride bırakıldı, pek çok birlik birbirini kaybetti."] }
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
            { who: "nar", say: ["Gaza was the gateway to Palestine. It was held by Ottoman troops, with German and Austro-Hungarian support, under the German officer Friedrich Kress von Kressenstein.",
              "Gazze, Filistin'in kapısıydı. Şehri, Alman ve Avusturya-Macaristan desteğiyle Osmanlı birlikleri tutuyordu; komutan Alman subayı Friedrich Kress von Kressenstein'dı."] },
            { who: "nar", say: ["The British field commander, General Charles Dobell, planned to take the town in a single day, before Ottoman reinforcements came and before his horses ran out of water.",
              "İngiliz cephe komutanı General Charles Dobell, şehri Osmanlı takviyeleri gelmeden ve atları susuz kalmadan tek bir günde almayı planladı."] }
          ]
        },
        {
          set: "field", mood: "dawn", fx: "fog", cam: { m: "panR", hand: 1 },
          where: ["Before Gaza · 26 March 1917", "Gazze önleri · 26 Mart 1917"],
          o: { bursts: 3, every: 3200, town: "kut", trees: "poplar", wire: false },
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
          o: { town: "kut", palms: true },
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
              "2 Nisan akşamı Başkan Wilson Kongre'nin ortak oturumuna çıktı. Kongre'den, Almanya'nın davranışlarının Amerika Birleşik Devletleri'ne karşı savaş anlamına geldiğini ilan etmesini istedi."] },
            { who: "wilson", q: "doc", src: "Wilson, war message to Congress, 2 Apr 1917 (History Matters, GMU; BYU WWI Document Archive)",
              say: ["The world must be made safe for democracy. Its peace must be planted upon the tested foundations of political liberty.",
                "Dünya demokrasi için güvenli hâle getirilmelidir. Onun barışı, siyasi özgürlüğün sınanmış temelleri üzerine kurulmalıdır."] },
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
          o: { kind: "office", style: "salon", city: "washington", mapView: "europe", hour: 13 },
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
              "9 Nisan'da, Paskalya Pazartesi günü, İngilizler Arras Muharebesi'ni başlattı. Saat 05.30'da, sulu kar altında, dört Kanada tümeni ilk kez birlikte saldırarak Vimy sırtına atıldı."],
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
          o: { town: "kut", palms: true },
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
              "Chemin des Dames'daki başarısızlıktan sonra Fransız ordusunda yeni bir şey oldu. Nisan sonundan, özellikle de Mayıs sonundan itibaren birlikler topluca yeniden saldırmayı reddetti."] },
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
              "Rakamlar hâlâ tartışılıyor. Olaylara katılan asker sayısına dair tahminler 40.000 ile 80.000 arasında değişir; onlarca tümen bundan etkilendi."] },
            { who: "nar", say: ["The failed offensive was only the spark. Leave had been cut, the food was poor, and news of the revolution in Russia had spread through the trenches.",
              "Başarısız taarruz yalnızca kıvılcımdı. İzinler kısılmış, yemekler kötüleşmişti; Rusya'daki devrimin haberi de siperlere yayılmıştı."] }
          ]
        },
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [700, 520], k1: 1.12 },
          where: ["French General Headquarters · May 1917", "Fransız Genel Karargâhı · Mayıs 1917"],
          o: { kind: "office", style: "war", city: "town", outside: "trees", mapView: "west", hour: 9 },
          cast: [
            { id: "petain", k: "officer", side: "fr", hat: "kepi", mus: "walrus", x: 600, face: 1 },
            { id: "foch", k: "officer", side: "fr", hat: "kepi", mus: "brush", x: 1080, face: -1, act: "read", paper: true }
          ],
          beats: [
            { who: "nar", say: ["On 15 May General Philippe Pétain, the defender of Verdun, replaced Nivelle as commander-in-chief. General Ferdinand Foch became chief of the general staff.",
              "15 Mayıs'ta Verdun'ün savunucusu General Philippe Pétain, Nivelle'in yerine başkomutan oldu. General Ferdinand Foch da genelkurmay başkanlığına getirildi."] },
            { who: "nar", say: ["Pétain went from division to division. He listened to the men and promised regular leave, better food, proper rest camps and no more hopeless offensives.",
              "Pétain tümen tümen dolaştı. Askerleri dinledi; düzenli izin, daha iyi yemek, gerçek dinlenme kampları ve bir daha umutsuz taarruz yapılmayacağı sözü verdi."], cue: "petain:point:1.6" },
            { who: "nar", say: ["His plan for the rest of 1917 was to defend, to make only small, well-prepared attacks, and to wait for the Americans and the new tanks.",
              "1917'nin geri kalanı için planı savunmada kalmak, yalnızca küçük ve iyi hazırlanmış taarruzlar yapmak, Amerikalıları ve yeni tankları beklemekti."] }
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
          o: { kind: "office", style: "war", city: "london", mapView: "atlantic", hour: 16 },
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
            { who: "nar", say: ["Junior officers also showed that the Admiralty had counted wrongly: far fewer ocean-going ships arrived each week than it had feared, so escorting them was possible.",
              "Genç subaylar Amirallik'in yanlış hesap yaptığını da gösterdi: her hafta gelen okyanus gemisi sanılandan çok daha azdı, yani onlara koruma gemisi ayırmak mümkündü."] },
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
              "Osmanlı Devleti'nde savaşın üçüncü yılı şehirlere açlık getirdi. İstanbul'da ekmek karneye bağlandı, fiyatlar her ay biraz daha yükseldi."] },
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
          o: { town: "damascus" },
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

/* ======================= JUNE 1917 ======================= */
GW.film("1917-06", {
  title: ["Messines", "Messines"],
  date: ["June 1917", "Haziran 1917"],
  mood: "night",
  poster: [0, 1, 0.5],
  topics: [
    {
      title: ["The Mines of Messines", "Messines Mayınları"],
      when: ["7–14 June 1917", "7-14 Haziran 1917"],
      shots: [
        {
          set: "map", mood: "amber", cam: { m: "push", at: "messines", k1: 1.3 },
          o: { view: [2.25, 3.55, 50.52, 51.08], title: ["The Messines Ridge", "Messines Sırtı"], sub: ["South of Ypres, June 1917", "Ypres'in güneyi, Haziran 1917"],
            places: ["ypres", "messines", "passchendaele"],
            fronts: [{ pts: [[50.87, 2.97], [50.83, 2.93], [50.81, 2.89], [50.79, 2.87], [50.76, 2.87], [50.73, 2.9], [50.7, 2.93]], side: "c", at: [0.03, 0.2] }],
            pins: [{ at: [50.82, 2.93], side: "e", t: 0.34 }, { at: [50.81, 2.885], side: "e", t: 0.38 }, { at: [50.79, 2.865], side: "e", t: 0.42 }, { at: [50.775, 2.85], side: "e", t: 0.46 },
              { at: [50.76, 2.865], side: "e", t: 0.5 }, { at: [50.745, 2.885], side: "e", t: 0.54 }],
            arrows: [{ from: [50.78, 2.8], to: [50.78, 2.97], side: "e", at: [0.7, 0.92], w: 22, label: ["Second Army", "2. Ordu"] }],
            stamp: ["June 1917", "Haziran 1917"] },
          beats: [
            { who: "nar", say: ["South of Ypres, the Messines ridge gave the Germans a view over the British lines. For more than a year British, Canadian and Australian tunnellers had been digging beneath it.",
              "Ypres'in güneyindeki Messines sırtı, Almanlara İngiliz hatlarını gören bir gözetleme yeri sağlıyordu. İngiliz, Kanadalı ve Avustralyalı lağımcılar bir yılı aşkın süredir sırtın altını kazıyordu."] },
            { who: "nar", say: ["Deep in the clay they packed more than twenty mines with explosives, roughly 450 tonnes in all, while German miners dug to find them.",
              "Killi toprağın derinliklerinde, toplam 450 ton kadar patlayıcıyla yirmiyi aşkın mayın döşediler; Alman lağımcılar da onları bulmak için karşı tüneller kazıyordu."] }
          ]
        },
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [760, 560], k1: 1.1 },
          where: ["Under the ridge · spring 1917", "Sırtın altında · 1917 baharı"],
          o: { kind: "cellar", bulb: false },
          cast: [
            { id: "miner1", k: "soldier", side: "uk", hat: "cap", rifle: false, pack: false, x: 470, face: -1, act: "kneel" },
            { id: "miner2", k: "soldier", side: "uk", hat: "cap", rifle: false, pack: false, bag: true, x: 760, face: 1, act: "crouch" },
            { id: "sapper", k: "officer", side: "uk", hat: "cap", lamp: true, x: 1060, face: -1 }
          ],
          beats: [
            { who: "nar", say: ["In the tunnels men worked in near silence, listening for the sound of enemy digging. A tunnel found by the other side could be blown in, burying its miners alive.",
              "Tünellerde adamlar neredeyse tam bir sessizlik içinde çalışıyor, düşmanın kazma seslerini dinliyordu. Karşı tarafın bulduğu bir tünel havaya uçurulabilir, lağımcılar diri diri gömülebilirdi."] },
            { who: "nar", say: ["The attack would be made by General Sir Herbert Plumer's Second Army. Plumer was known for patient, careful preparation.",
              "Taarruzu General Sir Herbert Plumer'ın 2. Ordusu yapacaktı. Plumer sabırlı ve titiz hazırlıklarıyla tanınıyordu."] }
          ]
        },
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [800, 520], k1: 1.12 },
          where: ["Second Army headquarters · 6 June 1917", "2. Ordu karargâhı · 6 Haziran 1917"],
          o: { kind: "club", windows: 2 },
          cast: [
            { id: "harington", k: "officer", side: "uk", hat: "peak", mus: "brush", x: 800, face: -1 },
            { id: "j1", k: "civ", hat: "bowler", paper: true, x: 440, face: 1, act: "read" },
            { id: "j2", k: "civ", hat: "bare", glasses: true, x: 590, face: 1 },
            { id: "j3", k: "civ", hat: "boater", x: 1080, face: -1, act: "read", paper: true }
          ],
          beats: [
            { who: "nar", say: ["On the eve of the battle, 6 June, Plumer's chief of staff, Major-General Charles 'Tim' Harington, briefed the war correspondents.",
              "Muharebenin arifesinde, 6 Haziran'da, Plumer'ın kurmay başkanı Tümgeneral Charles 'Tim' Harington savaş muhabirlerine bilgi verdi."] },
            { who: "harington", q: "att", src: "Attributed to Maj-Gen C. H. Harington in later British accounts of his press briefing of 6 June 1917; sometimes credited to Plumer; the wording varies (research/y1917.md)",
              say: ["Gentlemen, we may not make history tomorrow, but we shall certainly change the geography.",
                "Beyler, yarın tarih yazamayabiliriz, ama coğrafyayı kesinlikle değiştireceğiz."] }
          ]
        },
        {
          set: "nml", mood: "night", cam: { m: "push", k1: 1.12, hand: 0.6 },
          where: ["The Messines ridge · 03.10, 7 June 1917", "Messines sırtı · 7 Haziran 1917, saat 03.10"],
          o: { bursts: 0 },
          cast: [
            { id: "a1", k: "soldier", side: "uk", x: 200, t0: 0.62, act: "charge", move: [200, 900, 0.64, 0.95] },
            { id: "a2", k: "soldier", side: "au", x: 60, t0: 0.62, act: "charge", move: [60, 760, 0.66, 0.97] }
          ],
          beats: [
            { who: "nar", say: ["At 03:10 on 7 June nineteen mines went off within seconds of each other. The ground heaved, and columns of fire and earth rose along the ridge.",
              "7 Haziran saat 03.10'da on dokuz mayın birkaç saniye arayla patladı. Yer sarsıldı; sırt boyunca ateş ve toprak sütunları yükseldi."],
              cue: "+2 flash:0.9 shake:24 mine:720:640:2.4:0.55 boom:260:640:1.5:0.55 boom:720:630:1.5:0.55 +2.4 mine:1150:650:2:0.55 boom:1120:640:1.5:0.55 boom:1480:650:1.4:0.55 +3.2 boom:520:650:1.3:0.55 boom:960:645:1.3:0.55 shake:14" },
            { who: "nar", say: ["The blast was reportedly heard in London. How many Germans the mines killed is not known; the often-quoted figure of 10,000 has no firm basis.",
              "Patlamanın Londra'dan duyulduğu söylenir. Mayınların kaç Alman askerini öldürdüğü bilinmiyor; sık sık tekrarlanan 10.000 rakamının sağlam bir dayanağı yoktur."] },
            { who: "nar", say: ["Behind a huge barrage, nine divisions advanced with tanks in support. Stunned German survivors surrendered in their hundreds, and the crest of the ridge fell that morning.",
              "Muazzam bir baraj ateşinin arkasından dokuz tümen, tankların desteğiyle ilerledi. Sersemlemiş Alman askerlerinden yüzlercesi teslim oldu; sırtın tepesi o sabah düştü."],
              cue: "+3 boom:1200:700:0.9:0.7 +6 boom:800:690:0.8:0.7" }
          ]
        },
        {
          set: "field", mood: "dawn", cam: "panL",
          where: ["Messines · after the battle", "Messines · muharebeden sonra"],
          o: { stumps: true, wire: false, smoke: [[420, 620], [1180, 600]] },
          cast: [
            { id: "pw1", k: "soldier", side: "de", rifle: false, x: 1250, face: -1, act: "raise", move: [1250, 700, 0.05, 0.9] },
            { id: "pw2", k: "soldier", side: "de", rifle: false, x: 1400, face: -1, act: "raise", move: [1400, 850, 0.08, 0.93] },
            { id: "escort", k: "soldier", side: "uk", x: 1540, face: -1, move: [1540, 1000, 0.1, 0.95] }
          ],
          beats: [
            { who: "nar", say: ["Two of the charged mines were never fired. One exploded during a thunderstorm in 1955; the other still lies under a Belgian farm.",
              "Döşenen mayınlardan ikisi hiç ateşlenmedi. Biri 1955'te bir fırtına sırasında patladı; öteki hâlâ bir Belçika çiftliğinin altında yatıyor."] },
            { who: "nar", say: ["The battle ended on 14 June. Each side lost roughly 25,000 men; the German losses included some 7,000 prisoners.",
              "Muharebe 14 Haziran'da sona erdi. İki taraf da kabaca 25.000'er kayıp verdi; Alman kayıplarının 7.000 kadarı esirdi."] },
            { who: "nar", say: ["Messines showed what careful preparation could achieve. But Haig's much larger offensive at Ypres would not begin for another seven weeks.",
              "Messines, titiz bir hazırlığın neler başarabileceğini gösterdi. Ama Haig'in Ypres'teki çok daha büyük taarruzu yedi hafta daha başlamayacaktı."] }
          ]
        }
      ]
    },
    {
      title: ["Yıldırım and Allenby", "Yıldırım ve Allenby"],
      when: ["Summer 1917", "1917 yazı"],
      shots: [
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [760, 520], k1: 1.12 },
          where: ["Istanbul · the Ministry of War · summer 1917", "İstanbul · Harbiye Nezareti · 1917 yazı"],
          o: { kind: "office", style: "ottoman", mapView: "mideast", hour: 10 },
          cast: [
            { id: "enver", k: "pasha", x: 600, face: 1 },
            { id: "falkenhayn", k: "officer", side: "de", hat: "peak", mus: "brush", x: 1060, face: -1 }
          ],
          beats: [
            { who: "nar", say: ["In Istanbul the Minister of War, Enver Pasha, wanted Baghdad back. With German help he planned a new army group for the task, and named it Yıldırım, 'Thunderbolt'.",
              "İstanbul'da Harbiye Nazırı Enver Paşa Bağdat'ı geri almak istiyordu. Bu iş için Alman yardımıyla yeni bir ordular grubu tasarladı ve adını Yıldırım koydu."], cue: "enver:point:1.7" },
            { who: "nar", say: ["Its commander was General Erich von Falkenhayn, the former chief of the German general staff, who had led an army against Romania in 1916. He came with a large German staff.",
              "Grubun komutanı, eski Alman Genelkurmay Başkanı ve 1916'da Romanya'ya karşı bir orduya komuta etmiş olan General Erich von Falkenhayn'dı. Beraberinde kalabalık bir Alman kurmay heyeti geldi."] },
            { who: "nar", say: ["Germany also sent a special formation, the Asia Corps, with machine-gun companies, artillery, aircraft and technical troops.",
              "Almanya ayrıca makineli tüfek bölükleri, topçu, uçaklar ve teknik birliklerden oluşan özel bir kuvvet, Asya Kolordusu'nu gönderdi."] },
            { who: "nar", say: ["Many Ottoman officers resented a German at the top. Others doubted that the army could strike at Baghdad while the British threatened Palestine.",
              "Pek çok Osmanlı subayı en tepede bir Almanın bulunmasından hoşnut değildi. Bazıları da İngilizler Filistin'i tehdit ederken ordunun Bağdat'a yüklenebileceğinden şüpheliydi."], cue: "falkenhayn:point:1.6" }
          ]
        },
        {
          set: "map", mood: "amber", cam: { m: "push", at: "aleppo", k1: 1.15 },
          o: { view: [26, 49, 28.5, 41.5], title: ["Yıldırım", "Yıldırım"], sub: ["Army Group F, headquarters Aleppo", "F Ordular Grubu, karargâh Halep"],
            places: ["istanbul", "aleppo", "baghdad", "gaza", "jerusalem", "adana"],
            routes: [{ pts: ["istanbul", [39.78, 30.52], [37.87, 32.48], [37.4, 34.9], "adana", [36.9, 36.6], "aleppo", [36.7, 40.05], [37.07, 41.2]], side: "c", ship: false, at: [0.04, 0.4], label: ["Baghdad Railway", "Bağdat Demiryolu"] }],
            pins: [{ at: [37.35, 34.85], side: "k", t: 0.42 }, { at: [37.0, 36.55], side: "k", t: 0.46 }],
            notes: [{ at: [37.2, 35.6], t: 0.5, text: ["Gaps: Taurus and Amanus", "Boşluklar: Toros ve Amanos"], dx: -120, dy: 70 }],
            rings: [{ at: "aleppo", t: 0.6, r: 40 }],
            arrows: [{ from: [36.1, 38.2], to: [33.6, 43.9], side: "c", at: [0.7, 0.86], w: 20, label: ["Baghdad?", "Bağdat?"] }, { from: [35.7, 37.1], to: [31.9, 35.0], side: "c", at: [0.76, 0.92], w: 20 }],
            stamp: ["Summer 1917", "1917 yazı"] },
          beats: [
            { who: "nar", say: ["Everything depended on the railway. The Baghdad line still had gaps in the Taurus and Amanus mountains, where every load had to be taken off and carried round.",
              "Her şey demiryoluna bağlıydı. Bağdat hattında Toros ve Amanos dağlarında hâlâ boşluklar vardı; her yük oralarda indirilip dolaştırılarak taşınmak zorundaydı."] },
            { who: "nar", say: ["Yıldırım's headquarters were set up at Aleppo. From there its armies could turn east towards Baghdad, or south towards Palestine.",
              "Yıldırım'ın karargâhı Halep'te kuruldu. Ordular oradan doğuya, Bağdat'a ya da güneye, Filistin'e yönelebilirdi."] }
          ]
        },
        {
          set: "desert", mood: "dusk", cam: { m: "push", k1: 1.08 },
          where: ["Egypt · 28 June 1917", "Mısır · 28 Haziran 1917"],
          o: { palms: true },
          cast: [
            { id: "staffcar", k: "car", x: 420, y: 742, s: 1.7, depth: 0.9, occ: [[-62, "peak"], [20, "peak"]] },
            { id: "allenby", k: "officer", side: "uk", hat: "peak", mus: "brush", x: 820, face: 1 },
            { id: "adc", k: "officer", side: "uk", hat: "peak", x: 1080, face: -1, act: "salute" }
          ],
          beats: [
            { who: "nar", say: ["On the other side, a new British commander reached Egypt. General Sir Edmund Allenby took over the Egyptian Expeditionary Force on 28 June.",
              "Öteki tarafta Mısır'a yeni bir İngiliz komutan geldi. General Sir Edmund Allenby, 28 Haziran'da Mısır Seferî Kuvvetleri'nin komutasını devraldı."] },
            { who: "nar", q: "att", src: "Attributed by later historians, among them Allenby's biographer A. P. Wavell, to Lloyd George's instructions of June 1917; wording not verified in the research session",
              say: ["Prime Minister Lloyd George, it was said, wanted Jerusalem 'as a Christmas present for the British nation'.",
                "Söylendiğine göre Başbakan Lloyd George, Kudüs'ü 'İngiliz milletine bir Noel hediyesi olarak' istiyordu."] }
          ]
        },
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [760, 540], k1: 1.1 },
          where: ["Allenby's headquarters near the front · summer 1917", "Allenby'nin cepheye yakın karargâhı · 1917 yazı"],
          o: { kind: "tent" },
          cast: [
            { id: "allenby", k: "officer", side: "uk", hat: "peak", mus: "brush", x: 600, face: 1, act: "point", arg: 1.5 },
            { id: "chetwode", k: "officer", side: "uk", hat: "peak", x: 980, face: -1, act: "read", paper: true }
          ],
          beats: [
            { who: "nar", say: ["Allenby moved his headquarters from Cairo up towards the front and visited his units in person. He asked London for more divisions, guns and aircraft, and got them.",
              "Allenby karargâhını Kahire'den cepheye yakın bir yere taşıdı ve birliklerini bizzat dolaştı. Londra'dan daha fazla tümen, top ve uçak istedi; istediklerini aldı."] },
            { who: "nar", say: ["His men nicknamed him 'the Bull' for his temper. His plan was new: not another frontal attack on Gaza, but a blow at Beersheba, the eastern end of the line.",
              "Askerleri, huysuzluğu yüzünden ona 'Boğa' lakabını taktı. Planı yeniydi: Gazze'ye yeni bir cephe taarruzu değil, hattın doğu ucundaki Birüssebi'ye bir darbe."] },
            { who: "nar", say: ["Facing him, Ottoman and German troops under Kress von Kressenstein dug deeper along the Gaza–Beersheba line through the long, hot summer.",
              "Karşısında, Kress von Kressenstein komutasındaki Osmanlı ve Alman birlikleri uzun ve sıcak yaz boyunca Gazze-Birüssebi hattında siperlerini derinleştirdi."] }
          ]
        }
      ]
    },
    {
      title: ["Americans and Greeks", "Amerikalılar ve Yunanlılar"],
      when: ["June – 4 July 1917", "Haziran – 4 Temmuz 1917"],
      shots: [
        {
          set: "station", mood: "day", cam: { m: "push", k1: 1.08 },
          where: ["The United States · June 1917", "Amerika Birleşik Devletleri · Haziran 1917"],
          cast: [
            { id: "train", k: "train", x: 1500, y: 845, cars: 3 },
            { id: "u1", k: "soldier", side: "us", x: 420, face: 1, act: "wave" },
            { id: "u2", k: "soldier", side: "us", x: 600, face: 1 },
            { id: "mom", k: "woman", x: 250, face: 1, act: "wave" }
          ],
          beats: [
            { who: "nar", say: ["On 5 June nearly ten million American men registered for the draft. The army, about 200,000 strong in April, would grow to some four million by the war's end.",
              "5 Haziran'da yaklaşık on milyon Amerikalı erkek askerlik kaydı yaptırdı. Nisan'da 200.000 kadar olan ordu, savaşın sonunda dört milyona yaklaşacaktı."],
              cue: "+4 u2:walk:960 +5 u1:walk:840" }
          ]
        },
        {
          set: "sea", mood: "day", cam: "panL",
          where: ["Saint-Nazaire · 26 June 1917", "Saint-Nazaire · 26 Haziran 1917"],
          o: { coast: "right", horizon: 610 },
          cast: [
            { id: "troopship", k: "ship", ship: "liner", x: 760, y: 712, s: 0.9 },
            { id: "esc1", k: "ship", ship: "destroyer", x: 300, y: 650, s: 0.35 },
            { id: "lighter", k: "boat", x: 1100, y: 770, s: 0.9, men: 7, helmets: true }
          ],
          beats: [
            { who: "nar", say: ["On 13 June General John J. Pershing, commander of the American Expeditionary Forces, landed in France with his staff. Crowds cheered him through Paris.",
              "13 Haziran'da Amerikan Seferî Kuvvetleri komutanı General John J. Pershing kurmaylarıyla Fransa'ya ayak bastı. Paris'te kalabalıklar onu alkışlarla karşıladı."] },
            { who: "nar", say: ["On 26 June the first American troops, men of the 1st Division, came ashore at Saint-Nazaire on the Atlantic coast.",
              "26 Haziran'da ilk Amerikan askerleri, 1. Tümen'in erleri, Atlas Okyanusu kıyısındaki Saint-Nazaire'de karaya çıktı."], cue: "lighter:move:1500:0.03" },
            { who: "nar", say: ["They had crossed in a convoy guarded by warships. Over the next seventeen months about two million Americans would follow them to France.",
              "Savaş gemilerinin koruduğu bir konvoyla gelmişlerdi. Sonraki on yedi ay içinde iki milyon kadar Amerikalı onların ardından Fransa'ya gelecekti."] },
            { who: "nar", say: ["Many were raw recruits. They needed months of training before they faced the Germans; the first Americans killed in action would fall only in November.",
              "Pek çoğu acemi erdi. Almanların karşısına çıkmadan önce aylarca eğitim görmeleri gerekiyordu; çatışmada ölen ilk Amerikalılar ancak Kasım'da düşecekti."] }
          ]
        },
        {
          set: "street", mood: "day", cam: { m: "panR" },
          where: ["Paris · 4 July 1917", "Paris · 4 Temmuz 1917"],
          o: { vista: "eiffel", banners: "#27345a", lit: 0.1 },
          cast: [
            { id: "m1", k: "soldier", side: "us", x: 200, act: "march", move: [200, 700, 0.05, 0.9] },
            { id: "m2", k: "soldier", side: "us", x: 60, act: "march", move: [60, 560, 0.05, 0.9] },
            { id: "m3", k: "soldier", side: "us", x: -80, act: "march", flag: "#8f2a22", move: [-80, 420, 0.05, 0.9] },
            { id: "fw", k: "woman", x: 1150, face: -1, act: "wave" },
            { id: "fc", k: "civ", hat: "boater", x: 1320, face: -1, act: "cheer" }
          ],
          beats: [
            { who: "nar", say: ["On 4 July a battalion of them marched through Paris to the grave of Lafayette, the French nobleman who had fought for American independence.",
              "4 Temmuz'da bu askerlerden bir tabur, Amerikan bağımsızlığı için savaşmış Fransız soylusu Lafayette'in mezarına kadar Paris sokaklarında yürüdü."] },
            { who: "stanton", q: "att", src: "Reported in the press, 4 July 1917: spoken at Lafayette's tomb in Picpus Cemetery by Col. Charles E. Stanton; Pershing credited Stanton in his memoirs (1931)",
              say: ["Lafayette, we are here!", "Lafayette, işte buradayız!"] },
            { who: "nar", say: ["The words are often credited to Pershing. They were spoken by one of his officers, Colonel Charles E. Stanton, as Pershing himself later made clear.",
              "Bu söz çoğu zaman Pershing'e mal edilir. Oysa onu, Pershing'in de sonradan açıkça belirttiği gibi, subaylarından Albay Charles E. Stanton söylemişti."] }
          ]
        },
        {
          set: "map", mood: "amber", cam: { m: "push", at: "salonika", k1: 1.15 },
          o: { view: "balkans", title: ["Greece Joins the War", "Yunanistan Savaşa Giriyor"], sub: ["June 1917", "Haziran 1917"],
            places: ["athens", "salonika", "sofia", "istanbul"],
            fronts: [{ key: "macedonia", side: "c", at: [0.05, 0.3] }],
            pins: [{ at: "athens", side: "e", t: 0.45, label: ["Venizelos returns", "Venizelos dönüyor"] }, { at: "salonika", side: "e", t: 0.3 }],
            stamp: ["June 1917", "Haziran 1917"] },
          beats: [
            { who: "nar", say: ["Greece had been split in two. King Constantine, the Kaiser's brother-in-law, wanted to stay neutral; Eleftherios Venizelos had set up a rival government in Salonika.",
              "Yunanistan ikiye bölünmüştü. Kayzer'in eniştesi Kral Konstantin tarafsız kalmak istiyordu; Elefterios Venizelos ise Selanik'te rakip bir hükümet kurmuştu."] },
            { who: "nar", say: ["In June the Allies forced Constantine off the throne, backed by troops and a naval blockade. His second son, Alexander, became king.",
              "Haziran'da İtilaf devletleri, askerî güç ve deniz ablukasıyla Konstantin'i tahttan indirdi. Yerine ikinci oğlu Aleksandros kral oldu."] },
            { who: "nar", say: ["Venizelos returned to Athens as prime minister, and at the end of June Greece entered the war on the Allied side.",
              "Venizelos başbakan olarak Atina'ya döndü ve Haziran sonunda Yunanistan İtilaf devletlerinin yanında savaşa girdi."] },
            { who: "nar", say: ["For the Bulgarian and German troops on the Macedonian front, it meant new Greek divisions facing them north of Salonika.",
              "Makedonya cephesindeki Bulgar ve Alman birlikleri için bu, Selanik'in kuzeyinde karşılarına yeni Yunan tümenlerinin çıkması demekti."] }
          ]
        }
      ]
    }
  ]
});

/* ======================= JULY 1917 ======================= */
GW.film("1917-07", {
  title: ["Aqaba", "Akabe"],
  date: ["July 1917", "Temmuz 1917"],
  mood: "desert",
  poster: [1, 1, 0.5],
  topics: [
    {
      title: ["The Last Russian Offensive", "Rusya'nın Son Taarruzu"],
      when: ["1–31 July 1917", "1-31 Temmuz 1917"],
      shots: [
        {
          set: "map", mood: "amber", cam: { m: "push", at: "tarnopol", k1: 1.2 },
          o: { view: "galicia", title: ["The Kerensky Offensive", "Kerenski Taarruzu"], sub: ["Galicia, July 1917", "Galiçya, Temmuz 1917"],
            places: ["lemberg", "tarnopol", "czernowitz"],
            fronts: [{ key: "ef1917", side: "e", at: [0.02, 0.2] }],
            arrows: [{ from: [49.35, 25.4], to: [49.55, 24.45], side: "e", at: [0.3, 0.5], w: 22, label: ["1 July", "1 Temmuz"] },
              { from: [49.6, 24.9], to: [49.45, 26.1], side: "c", at: [0.72, 0.9], w: 26, label: ["19 July", "19 Temmuz"] }],
            stamp: ["July 1917", "Temmuz 1917"] },
          beats: [
            { who: "nar", say: ["Russia's new War Minister, Alexander Kerensky, toured the front making fiery speeches. Soldiers mocked him as the 'persuader-in-chief'.",
              "Rusya'nın yeni Savaş Bakanı Aleksandr Kerenski cepheyi dolaşıp ateşli konuşmalar yaptı. Askerler onunla 'başkomutan' yerine 'baş ikna edici' diye alay ediyordu."] },
            { who: "nar", say: ["He believed that a victory would strengthen the revolution and Russia's standing with its allies. On 1 July the Russian army attacked in Galicia, towards Lemberg.",
              "Bir zaferin devrimi ve Rusya'nın müttefikleri nezdindeki itibarını güçlendireceğine inanıyordu. 1 Temmuz'da Rus ordusu Galiçya'da Lemberg yönünde taarruza geçti."] },
            { who: "nar", say: ["Further north a women's unit, Maria Bochkareva's 'Battalion of Death', went into action that July, formed partly to shame the men into fighting.",
              "Daha kuzeyde, kısmen erkekleri savaşmaya utandırmak için kurulan bir kadın birliği, Mariya Boçkaryova'nın 'Ölüm Taburu', o Temmuz'da çatışmaya girdi."] },
            { who: "nar", say: ["After some early gains the attack stalled. Soldiers' committees debated their orders, and whole units refused to go forward.",
              "İlk kazanımlardan sonra taarruz tıkandı. Asker komiteleri emirleri tartışıyor, birlikler topluca ilerlemeyi reddediyordu."] },
            { who: "nar", say: ["On 19 July the Germans and Austro-Hungarians struck back near Tarnopol. The Russian front broke, and the army streamed east, looting as it went.",
              "19 Temmuz'da Almanlar ve Avusturya-Macaristan birlikleri Tarnopol yakınında karşı taarruza geçti. Rus cephesi çöktü; ordu yağmalayarak doğuya kaçtı."] }
          ]
        },
        {
          set: "street", mood: "dusk", cam: { m: "push", k1: 1.1, hand: 0.4 },
          where: ["Petrograd · the July Days · 16–17 July 1917", "Petrograd · Temmuz Günleri · 16-17 Temmuz 1917"],
          o: { vista: "admiralty", lit: 0.2 },
          cast: [
            { id: "ks1", k: "sailor", side: "ru", x: 360, act: "raise", move: [200, 560, 0.05, 0.6] },
            { id: "ks2", k: "sailor", side: "ru", x: 520, move: [380, 720, 0.05, 0.62] },
            { id: "sw1", k: "worker", x: 700, flag: "#8f2a22", move: [560, 860, 0.05, 0.64] },
            { id: "ss1", k: "soldier", side: "ru", hat: "papakha", x: 1080, face: -1, act: "raise" },
            { id: "ss2", k: "soldier", side: "ru", x: 1260, face: -1 }
          ],
          beats: [
            { who: "nar", say: ["In Petrograd, on 16 and 17 July, soldiers, sailors from the Kronstadt naval base and armed workers filled the streets, demanding 'all power to the Soviets'.",
              "Petrograd'da 16 ve 17 Temmuz'da askerler, Kronştad deniz üssünden gelen denizciler ve silahlı işçiler 'Bütün iktidar Sovyetlere!' diyerek sokakları doldurdu."] },
            { who: "nar", say: ["The Bolshevik leaders hesitated to lead them. Historians still argue whether the July Days were a failed rising or a protest that got out of hand.",
              "Bolşevik liderler onlara önderlik etmekte tereddüt etti. Tarihçiler, Temmuz Günleri'nin başarısız bir ayaklanma mı, yoksa kontrolden çıkmış bir protesto mu olduğunu hâlâ tartışır."] },
            { who: "nar", say: ["Loyal troops restored order. The government accused Lenin of being a German agent; leading Bolsheviks were arrested, and Lenin went into hiding, later slipping away to Finland.",
              "Hükümete sadık birlikler düzeni sağladı. Hükümet Lenin'i Alman ajanı olmakla suçladı; önde gelen Bolşevikler tutuklandı; Lenin saklandı, sonra da gizlice Finlandiya'ya geçti."],
              cue: "+4 muzzle:1200:610 flash:0.25 ks2:run:-200 sw1:run:-150" }
          ]
        },
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [760, 520], k1: 1.12 },
          where: ["Petrograd · the Winter Palace · late July 1917", "Petrograd · Kışlık Saray · Temmuz 1917 sonu"],
          o: { kind: "palace", windows: 3, outside: "city", city: "petrograd" },
          cast: [
            { id: "kerensky", k: "civ", hat: "bare", col: "#3b3a33", x: 640, face: 1, act: "point", arg: 1.6 },
            { id: "kornilov", k: "officer", side: "ru", hat: "papakha", mus: "goatee", x: 1000, face: -1, act: "salute" }
          ],
          beats: [
            { who: "nar", say: ["On 21 July Kerensky became head of the Provisional Government. He restored the death penalty at the front and made a tough general, Lavr Kornilov, commander-in-chief.",
              "21 Temmuz'da Kerenski Geçici Hükümet'in başına geçti. Cephede idam cezasını yeniden getirdi ve sert bir general olan Lavr Kornilov'u başkomutan yaptı."] },
            { who: "nar", say: ["He moved into the Winter Palace, the old home of the Tsars. Critics on both left and right began to call him a would-be Bonaparte.",
              "Çarların eski yuvası Kışlık Saray'a yerleşti. Hem soldaki hem sağdaki eleştirmenleri ona 'Bonapart heveslisi' demeye başladı."] },
            { who: "nar", say: ["Deserters went home in huge numbers, many to claim a share of the land they expected the revolution to give them.",
              "Asker kaçakları büyük kitleler hâlinde evlerine döndü; pek çoğu devrimin kendilerine vereceğini umdukları topraktan pay almaya gidiyordu."] },
            { who: "nar", say: ["On the Caucasus front the Russian army was melting away too. For the Ottoman Third Army in eastern Anatolia, the pressure began to ease.",
              "Kafkas cephesinde de Rus ordusu eriyip gidiyordu. Doğu Anadolu'daki Osmanlı 3. Ordusu üzerindeki baskı hafiflemeye başladı."] }
          ]
        }
      ]
    },
    {
      title: ["Aqaba", "Akabe"],
      when: ["9 May – 6 July 1917", "9 Mayıs – 6 Temmuz 1917"],
      shots: [
        {
          set: "map", mood: "desert", cam: { m: "push", at: "aqaba", k1: 1.2 },
          o: { view: [32.5, 41.5, 24.5, 33.3], title: ["The Ride to Aqaba", "Akabe Yolculuğu"], sub: ["May–July 1917", "Mayıs-Temmuz 1917"],
            places: ["aqaba", "maan", "damascus", "amman", "jerusalem"],
            routes: [{ pts: [[26.23, 36.47], [27.6, 37.6], [29.5, 38.4], [31.1, 37.6], [30.6, 36.4], [30.1, 35.62], "aqaba"], side: "g", ship: false, at: [0.05, 0.62], label: ["Arab force", "Arap kuvveti"] }],
            pins: [{ at: [26.23, 36.47], side: "g", t: 0.04, label: ["Wejh", "Vech"] }, { at: [30.1, 35.62], side: "g", t: 0.55, label: ["Abu el Lissal · 2 July", "Ebu'l-Lisan · 2 Temmuz"] }],
            rings: [{ at: "aqaba", t: 0.72, r: 34 }],
            stamp: ["July 1917", "Temmuz 1917"] },
          beats: [
            { who: "nar", say: ["On 9 May a small Arab force left Wejh on a long ride: north through the desert, far round to the east, and then back towards Aqaba on the Red Sea.",
              "9 Mayıs'ta küçük bir Arap kuvveti Vech'ten uzun bir yolculuğa çıktı: önce çölden kuzeye, sonra geniş bir yay çizerek doğuya, ardından da Kızıldeniz kıyısındaki Akabe'ye doğru."] },
            { who: "nar", say: ["It was led by Sharif Nasir of Medina and Auda abu Tayi, chief of the Howeitat tribe. Captain T. E. Lawrence, a British liaison officer, rode with them.",
              "Kuvvete Medineli Şerif Nasır ile Huveytat aşiretinin reisi Avde Ebu Tayi önderlik ediyordu. İngiliz irtibat subayı Yüzbaşı T. E. Lawrence de onlarla birlikteydi."] },
            { who: "nar", say: ["Aqaba's guns faced the sea, against a British landing. The Arabs meant to take it from the land side, where the Ottoman defences were thin.",
              "Akabe'nin topları bir İngiliz çıkarmasına karşı denize dönüktü. Araplar kasabayı, Osmanlı savunmasının zayıf olduğu kara tarafından almayı planlıyordu."] }
          ]
        },
        {
          set: "desert", mood: "dawn", cam: { m: "panR", hand: 0.8 },
          where: ["Abu el Lissal, near Ma'an · 2 July 1917", "Ebu'l-Lisan, Maan yakınları · 2 Temmuz 1917"],
          o: {},
          cast: [
            { id: "cm1", k: "camel", x: -120, y: 800, s: 1, move: [-120, 1000, 0.15, 0.7] },
            { id: "cm2", k: "camel", x: -380, y: 770, s: 0.85, depth: 0.85, move: [-380, 820, 0.18, 0.72] },
            { id: "hr1", k: "horse", x: -600, y: 790, s: 0.9, hat: "keffiyeh", move: [-600, 700, 0.2, 0.75] },
            { id: "ot1", k: "soldier", side: "tr", x: 1250, face: -1, act: "aim" },
            { id: "ot2", k: "soldier", side: "tr", x: 1420, face: -1, act: "aim" }
          ],
          beats: [
            { who: "nar", say: ["On 2 July, at Abu el Lissal in the hills near Ma'an, Auda's tribesmen overran an Ottoman battalion in a charge on camels and horses.",
              "2 Temmuz'da Maan yakınlarındaki tepelerde, Ebu'l-Lisan'da, Avde'nin aşiret savaşçıları develer ve atlarla hücum ederek bir Osmanlı taburunu dağıttı."],
              cue: "+3 muzzle:1180:610 +3.6 muzzle:1350:610 +7 ot2:fall" },
            { who: "nar", say: ["Hundreds of Ottoman soldiers were killed or taken prisoner. On the road down to the coast, the small Ottoman posts surrendered one after another.",
              "Yüzlerce Osmanlı askeri öldü ya da esir düştü. Kıyıya inen yol boyunca küçük Osmanlı karakolları birbiri ardına teslim oldu."], cue: "ot1:raise" }
          ]
        },
        {
          set: "beach", mood: "desert", cam: { m: "pull", k0: 1.1 },
          where: ["Aqaba · 6 July 1917", "Akabe · 6 Temmuz 1917"],
          cast: [
            { id: "nasir", k: "arab", x: 560, face: 1, flag: "#35553a" },
            { id: "auda", k: "arab", mus: "beard", x: 760, face: 1, act: "raise" },
            { id: "cm3", k: "camel", x: 1100, y: 800, s: 0.95, face: -1 },
            { id: "lawrence", k: "arab", col: "#e0d8c4", x: 330, face: 1 }
          ],
          beats: [
            { who: "nar", say: ["On 6 July the garrison of Aqaba surrendered. The Arab fighters rode into the little port, hungry and short of food and water.",
              "6 Temmuz'da Akabe garnizonu teslim oldu. Arap savaşçılar aç ve susuz bir hâlde küçük limana girdi."] },
            { who: "nar", say: ["Lawrence rode across Sinai to Suez to report, and to ask for food, gold and ships. The Royal Navy soon arrived with supplies.",
              "Lawrence haber vermek, yiyecek, altın ve gemi istemek için Sina'yı geçip Süveyş'e gitti. Kısa süre sonra İngiliz donanması erzakla geldi."], cue: "lawrence:walk:-200" },
            { who: "nar", say: ["Legend later made Aqaba 'Lawrence's victory'. It was won by Arab tribesmen under their own leaders; Lawrence helped to plan it and rode with them.",
              "Efsane sonradan Akabe'yi 'Lawrence'ın zaferi' yaptı. Oysa zaferi kendi liderlerinin komutasındaki Arap aşiret savaşçıları kazandı; Lawrence planlamaya yardım etmiş ve onlarla birlikte yol almıştı."] }
          ]
        },
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [740, 520], k1: 1.1 },
          where: ["Emir Faisal's camp · summer 1917", "Emir Faysal'ın karargâhı · 1917 yazı"],
          o: { kind: "tent" },
          cast: [
            { id: "faisal", k: "arab", mus: "beard", x: 620, face: 1 },
            { id: "liaison", k: "officer", side: "uk", hat: "peak", x: 1000, face: -1, act: "read", paper: true }
          ],
          beats: [
            { who: "nar", say: ["Aqaba gave the revolt a port close to Palestine. Emir Faisal's Arab Northern Army moved there, and became the right wing of Allenby's advance.",
              "Akabe, isyana Filistin'e yakın bir liman kazandırdı. Emir Faysal'ın Arap Kuzey Ordusu oraya taşındı ve Allenby'nin ilerleyişinin sağ kanadı oldu."], cue: "faisal:point:1.7" },
            { who: "nar", say: ["For the Ottomans the Red Sea flank was lost. The Hejaz Railway, Medina's lifeline, now lay open to raids along hundreds of kilometres.",
              "Osmanlılar için Kızıldeniz kanadı kaybedilmişti. Medine'nin can damarı Hicaz Demiryolu artık yüzlerce kilometre boyunca baskınlara açıktı."] },
            { who: "nar", say: ["Istanbul saw the Sharif's revolt as treason against the caliph in wartime; its supporters saw an Arab national rising. Both memories live on.",
              "İstanbul, Şerif'in isyanını savaş zamanında halifeye karşı bir ihanet olarak gördü; destekçileri ise bir Arap millî ayaklanması olarak. İki hafıza da bugün yaşıyor."] }
          ]
        }
      ]
    },
    {
      title: ["Passchendaele Begins", "Passchendaele Başlıyor"],
      when: ["12–31 July 1917", "12-31 Temmuz 1917"],
      shots: [
        {
          set: "map", mood: "amber", cam: { m: "push", at: "ypres", k1: 1.2 },
          o: { view: [2.2, 3.7, 50.62, 51.38], title: ["The Ypres Salient", "Ypres Çıkıntısı"], sub: ["Haig's plan, summer 1917", "Haig'in planı, 1917 yazı"],
            places: ["ypres", "passchendaele", "zeebrugge", "messines"],
            fronts: [{ pts: [[51.0, 2.88], [50.93, 2.9], [50.89, 2.97], [50.85, 3.0], [50.82, 2.97], [50.79, 2.93], [50.76, 2.95]], side: "c", at: [0.02, 0.2] }],
            arrows: [{ from: [50.86, 2.9], to: [50.92, 3.03], side: "e", at: [0.3, 0.5], w: 22 },
              { from: [50.93, 3.04], to: [51.2, 3.1], side: "e", at: [0.55, 0.75], w: 16, label: ["the coast?", "kıyı?"] }],
            stamp: ["July 1917", "Temmuz 1917"] },
          beats: [
            { who: "nar", say: ["Field Marshal Sir Douglas Haig planned a great offensive from the Ypres salient. He hoped to break out and reach the Belgian coast, where U-boats had bases.",
              "Mareşal Sir Douglas Haig, Ypres çıkıntısından büyük bir taarruz planladı. Cepheyi yarıp denizaltıların üslendiği Belçika kıyısına ulaşmayı umuyordu."] },
            { who: "nar", say: ["Prime Minister Lloyd George doubted the plan, but the War Cabinet let it go ahead. The French, recovering from the mutinies, wanted the Germans kept busy.",
              "Başbakan Lloyd George plandan kuşkuluydu, ama Savaş Kabinesi onay verdi. İsyanlardan toparlanmaya çalışan Fransızlar da Almanların oyalanmasını istiyordu."] },
            { who: "nar", say: ["For two weeks thousands of British guns pounded the German lines. The shelling also wrecked the drainage of the low, wet Flanders fields.",
              "İki hafta boyunca binlerce İngiliz topu Alman hatlarını dövdü. Bombardıman, Flandre'nin alçak ve ıslak tarlalarının drenajını da mahvetti."] }
          ]
        },
        {
          set: "trench", mood: "gas", fx: "gas", cam: { m: "push", k1: 1.08 },
          where: ["Near Ypres · the night of 12–13 July 1917", "Ypres yakınları · 12-13 Temmuz 1917 gecesi"],
          o: { flares: 1 },
          cast: [
            { id: "gs1", k: "soldier", side: "uk", x: 520, act: "crouch" },
            { id: "gs2", k: "soldier", side: "uk", x: 820, face: -1, act: "limp" },
            { id: "gs3", k: "soldier", side: "uk", x: 1080, face: -1, act: "sit" }
          ],
          beats: [
            { who: "nar", say: ["In mid-July, near Ypres, the Germans fired a new weapon for the first time: mustard gas. It blistered skin, eyes and lungs, and lingered in the ground for days.",
              "Temmuz ortasında Ypres yakınlarında Almanlar yeni bir silahı ilk kez kullandı: hardal gazı. Deriyi, gözleri ve ciğerleri yakıyor, günlerce toprağa sinip kalıyordu."] }
          ]
        },
        {
          set: "nml", mood: "dawn", cam: { m: "panR", hand: 1 },
          where: ["Pilckem Ridge · 03.50, 31 July 1917", "Pilckem sırtı · 31 Temmuz 1917, saat 03.50"],
          o: { bursts: 4, every: 2400 },
          cast: [
            { id: "t1", k: "soldier", side: "uk", act: "charge", x: 160, move: [160, 960, 0.1, 0.8] },
            { id: "t2", k: "soldier", side: "uk", act: "charge", x: 30, move: [30, 820, 0.14, 0.85] },
            { id: "t3", k: "soldier", side: "fr", act: "charge", x: 300, move: [300, 1100, 0.08, 0.75] },
            { id: "tank1", k: "tank", x: -200, y: 770, s: 0.7, depth: 0.85, move: [-200, 500, 0.2, 0.9] }
          ],
          beats: [
            { who: "nar", say: ["At 03:50 on 31 July the infantry went over the top. In the north, British and French troops took Pilckem Ridge.",
              "31 Temmuz saat 03.50'de piyade siperden çıktı. Kuzeyde İngiliz ve Fransız birlikleri Pilckem sırtını aldı."] },
            { who: "nar", say: ["In the centre, on the Gheluvelt plateau, the attack stalled against concrete pillboxes, machine guns and German counter-attacks.",
              "Merkezde, Gheluvelt yaylasında ise taarruz beton sığınaklar, makineli tüfekler ve Alman karşı taarruzları karşısında tıkandı."],
              cue: "+4 boom:760:760:1.1:0.9 t2:fall +6 tank1:stop" },
            { who: "nar", say: ["Tanks sank into the soft, broken ground and were knocked out one by one. The gains of the first day were far short of the plan.",
              "Tanklar yumuşak ve paramparça toprağa saplandı, birer birer vuruldu. İlk günün kazanımları planın çok gerisinde kaldı."] }
          ]
        },
        {
          set: "trench", mood: "storm", fx: "rain", cam: { m: "push", k1: 1.1 },
          where: ["Flanders · the afternoon of 31 July", "Flandre · 31 Temmuz öğleden sonra"],
          o: { water: true, flashes: true },
          cast: [
            { id: "w1", k: "soldier", side: "uk", x: 480, act: "crouch" },
            { id: "w2", k: "soldier", side: "uk", x: 760, act: "sit" },
            { id: "w3", k: "soldier", side: "uk", x: 1060, face: -1, act: "look", binoc: true }
          ],
          beats: [
            { who: "nar", say: ["That afternoon it began to rain. It rained, on and off, for much of August. Shell-holes filled with water, and the ground turned to deep mud.",
              "O öğleden sonra yağmur başladı. Ağustos'un büyük bölümünde aralıklarla yağdı. Mermi çukurları suyla doldu, toprak derin bir çamura döndü."] },
            { who: "nar", say: ["On the other side, German soldiers crouched in pillboxes and flooded shell-holes under the same rain and the same guns. Their commanders held the front thinly and counter-attacked.",
              "Öte yanda Alman askerleri aynı yağmurun ve aynı topların altında beton sığınaklarda ve su dolu çukurlarda büzülmüştü. Komutanları cepheyi ince tutuyor ve karşı taarruz yapıyordu."] },
            { who: "nar", say: ["The day before, in London, an officer and poet, Siegfried Sassoon, had his protest against the war read out in the House of Commons.",
              "Bir gün önce Londra'da, subay ve şair Siegfried Sassoon'un savaşa karşı protestosu Avam Kamarası'nda okunmuştu."] },
            { who: "sassoon", q: "para", src: "Sassoon, 'Finished with the War: A Soldier's Declaration', July 1917, read in the Commons on 30 July (standard text; not re-checked in the research session)",
              say: ["I believe that the War is being deliberately prolonged by those who have the power to end it.",
                "Savaşın, onu bitirme gücüne sahip olanlar tarafından kasten uzatıldığına inanıyorum."] },
            { who: "nar", say: ["The battle would last until November. Its official name is the Third Battle of Ypres, but it is remembered by the name of a village on the ridge: Passchendaele.",
              "Muharebe Kasım'a kadar sürecekti. Resmî adı Üçüncü Ypres Muharebesi'dir; ama sırttaki bir köyün adıyla hatırlanır: Passchendaele."] }
          ]
        }
      ]
    }
  ]
});

/* ======================= AUGUST 1917 ======================= */
GW.film("1917-08", {
  title: ["Mud", "Çamur"],
  date: ["August 1917", "Ağustos 1917"],
  mood: "storm",
  poster: [1, 1, 0.5],
  topics: [
    {
      title: ["Passchendaele in the Rain", "Yağmur Altında Passchendaele"],
      when: ["August 1917", "Ağustos 1917"],
      shots: [
        {
          set: "nml", mood: "storm", fx: "rain", cam: { m: "panR", hand: 0.7 },
          where: ["Langemarck · 16 August 1917", "Langemarck · 16 Ağustos 1917"],
          o: { bursts: 3, every: 3200 },
          cast: [
            { id: "l1", k: "soldier", side: "uk", x: 200, act: "walk", move: [200, 620, 0.08, 0.9] },
            { id: "l2", k: "soldier", side: "uk", x: 60, act: "walk", move: [60, 470, 0.12, 0.92] },
            { id: "l3", k: "officer", side: "uk", hat: "brodie", x: 330, act: "walk", move: [330, 760, 0.06, 0.88] }
          ],
          beats: [
            { who: "nar", say: ["August 1917 in Flanders was very wet. The fighting went on in rain and mud, across a landscape with no roads, trees or landmarks left.",
              "1917 Ağustos'u Flandre'de çok yağışlı geçti. Çarpışmalar yağmur ve çamur içinde, ne yolun, ne ağacın, ne de bir işaretin kaldığı bir arazide sürdü."] },
            { who: "nar", say: ["On 16 August General Hubert Gough's Fifth Army attacked again, at Langemarck. Small gains were bought at a heavy price.",
              "16 Ağustos'ta General Hubert Gough'un 5. Ordusu Langemarck'ta yeniden saldırdı. Küçük kazanımlar ağır bir bedelle satın alındı."], cue: "+6 boom:520:770:1:0.9 l2:fall" },
            { who: "nar", say: ["German machine-gun teams sheltered in pillboxes, concrete bunkers that shells could rarely break. Each had to be taken one by one, often with grenades.",
              "Alman makineli tüfek ekipleri, mermilerin nadiren delebildiği beton sığınaklarda korunuyordu. Her biri tek tek, çoğu zaman el bombalarıyla alınmak zorundaydı."] }
          ]
        },
        {
          set: "trench", mood: "storm", fx: "rain", cam: { m: "push", k1: 1.1 },
          where: ["The Ypres salient · August 1917", "Ypres çıkıntısı · Ağustos 1917"],
          o: { water: true, ladders: false, flashes: true },
          cast: [
            { id: "sgt", k: "soldier", side: "uk", x: 440, act: "point", arg: 1.4 },
            { id: "wounded", k: "soldier", side: "uk", rifle: false, x: 760, act: "limp", move: [900, 640, 0.1, 0.9], face: -1 },
            { id: "helper", k: "soldier", side: "uk", x: 860, face: -1, act: "walk", move: [1000, 760, 0.1, 0.9] }
          ],
          beats: [
            { who: "soldierUk", say: ["Keep to the duckboards! Step off them and you'll go under.", "Tahta yoldan ayrılma! Dışarı basarsan batarsın!"] },
            { who: "nar", say: ["Duckboard tracks, wooden walkways laid across the mud, were often the only way forward. A man who slipped off could sink to the waist; horses and mules drowned in the craters.",
              "Çamurun üstüne döşenen tahta yürüme yolları çoğu zaman ilerlemenin tek yoluydu. Ayağı kayıp düşen bir asker beline kadar batabilirdi; atlar ve katırlar kraterlerde boğuldu."] },
            { who: "nar", say: ["Stretcher-bearers worked in teams of four, six or even eight to carry one wounded man back through the mud, often under fire, for hours.",
              "Sedyeciler, tek bir yaralıyı çamurun içinden geri taşımak için dörtlü, altılı, hatta sekizli ekipler hâlinde, çoğu zaman ateş altında saatlerce uğraştı."] }
          ]
        },
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [760, 520], k1: 1.1 },
          where: ["British General Headquarters · late August 1917", "İngiliz Genel Karargâhı · Ağustos 1917 sonu"],
          o: { kind: "office", style: "war", city: "town", outside: "trees", mapView: "flanders", hour: 18 },
          cast: [
            { id: "haig", k: "officer", side: "uk", hat: "peak", mus: "walrus", medals: true, x: 600, face: 1 },
            { id: "plumer", k: "officer", side: "uk", hat: "peak", mus: "walrus", x: 1060, face: -1 }
          ],
          beats: [
            { who: "nar", say: ["By the end of August the British had lost tens of thousands of men for a few kilometres of mud.",
              "Ağustos sonunda İngilizler birkaç kilometrelik çamur için on binlerce asker kaybetmişti."] },
            { who: "nar", say: ["Haig now handed the main effort to General Plumer, the victor of Messines. Plumer asked for three weeks to prepare.",
              "Haig bunun üzerine asıl yükü Messines'in galibi General Plumer'a verdi. Plumer hazırlanmak için üç hafta istedi."], cue: "haig:point:1.6" },
            { who: "nar", say: ["His method became known as 'bite and hold': short advances behind massive barrages, then digging in before the German counter-attacks came.",
              "Yöntemi 'ısır ve tut' diye bilinecekti: muazzam baraj ateşlerinin ardından kısa ilerleyişler, sonra Alman karşı taarruzları gelmeden hemen mevzilenmek."] },
            { who: "nar", say: ["The French army was recovering too. On 20 August, at Verdun, Pétain launched a carefully limited attack and retook ground lost in 1916.",
              "Fransız ordusu da toparlanıyordu. 20 Ağustos'ta Verdun'de Pétain özenle sınırlandırılmış bir taarruz yaptı ve 1916'da kaybedilen toprakların bir kısmını geri aldı."] }
          ]
        },
        {
          set: "field", mood: "dusk", cam: { m: "panL", hand: 0.5 },
          where: ["Hill 70, near Lens · 15 August 1917", "Lens yakınlarında 70 Rakımlı Tepe · 15 Ağustos 1917"],
          o: { bursts: 3, every: 3000, town: "village", stumps: true },
          cast: [
            { id: "cn1", k: "soldier", side: "uk", x: 420, act: "aim" },
            { id: "cn2", k: "soldier", side: "uk", x: 640, act: "crouch" },
            { id: "de1", k: "soldier", side: "de", x: 1300, face: -1, act: "charge", move: [1500, 1050, 0.3, 0.7] }
          ],
          beats: [
            { who: "nar", say: ["Further south, near Lens, the Canadian Corps took Hill 70 on 15 August and beat off a series of fierce German counter-attacks.",
              "Daha güneyde, Lens yakınlarında Kanada Kolordusu 15 Ağustos'ta 70 Rakımlı Tepe'yi aldı ve bir dizi şiddetli Alman karşı taarruzunu püskürttü."], cue: "+6 de1:fall" },
            { who: "nar", say: ["For the German divisions sent into the line in Flanders, the battle meant the same mud, the same shelling and the same losses. Many were worn out there, one after another.",
              "Flandre'de hatta sürülen Alman tümenleri için de muharebe aynı çamur, aynı bombardıman ve aynı kayıplar demekti. Pek çoğu orada birbiri ardına tükendi."] }
          ]
        }
      ]
    },
    {
      title: ["Salonika Burns", "Selanik Yanıyor"],
      when: ["18–19 August 1917", "18-19 Ağustos 1917"],
      shots: [
        {
          set: "skyline", mood: "fire", cam: "panR",
          where: ["Salonika · 18 August 1917", "Selanik · 18 Ağustos 1917"],
          o: { city: "damascus", harbor: true, fires: [[380, 560], [700, 545], [1020, 570], [1250, 560]], occ: "bl" },
          beats: [
            { who: "nar", say: ["Salonika, the Greek Thessaloniki, had been an Ottoman city until 1912, and Mustafa Kemal was born there. In 1917 it was the base of a large Allied army.",
              "Selanik 1912'ye kadar bir Osmanlı şehriydi; Mustafa Kemal de orada doğmuştu. 1917'de şehir büyük bir İtilaf ordusunun üssüydü."] },
            { who: "nar", say: ["On the afternoon of 18 August 1917 a fire broke out in a poor quarter of the old town. A strong wind drove it through the narrow streets of wooden houses.",
              "18 Ağustos 1917 öğleden sonra eski şehrin yoksul bir mahallesinde yangın çıktı. Kuvvetli bir rüzgâr ateşi ahşap evlerle dolu dar sokaklara yaydı."] },
            { who: "nar", say: ["Water was short, much of it piped away to the army camps, and there were few fire engines. The fire burned for more than a day.",
              "Su kıttı; büyük kısmı ordu kamplarına aktarılıyordu ve itfaiye aracı da azdı. Yangın bir günden fazla sürdü."] }
          ]
        },
        {
          set: "street", mood: "fire", cam: { m: "push", hand: 0.5 },
          where: ["The old town · the night of 18–19 August", "Eski şehir · 18-19 Ağustos gecesi"],
          o: { vista: "minaret", lit: 0.05 },
          cast: [
            { id: "f1", k: "woman", bundle: true, x: 1000, face: -1, act: "run", move: [1000, 300, 0.05, 0.6] },
            { id: "f2", k: "child", x: 1100, face: -1, move: [1100, 420, 0.06, 0.62] },
            { id: "f3", k: "civ", hat: "fez", bag: true, x: 1250, face: -1, move: [1250, 560, 0.08, 0.66] },
            { id: "poilu", k: "soldier", side: "fr", rifle: false, x: 520, face: 1, act: "point", arg: 1.3 }
          ],
          beats: [
            { who: "nar", say: ["About 70,000 people lost their homes. The heart of the city, with its markets, churches, mosques and synagogues, was reduced to ashes.",
              "Yaklaşık 70.000 kişi evsiz kaldı. Çarşıları, kiliseleri, camileri ve sinagoglarıyla şehrin kalbi kül oldu."], cue: "+5 boom:1200:600:0.7:0.6" },
            { who: "nar", say: ["Most of the homeless were Jews, from the city's largest community. The Muslim and Christian quarters burned too.",
              "Evsiz kalanların çoğu, şehrin en kalabalık topluluğu olan Yahudilerdi. Müslüman ve Hristiyan mahalleleri de yandı."] },
            { who: "nar", say: ["Many of them were descended from Jews who had found refuge in the Ottoman Empire after being expelled from Spain in 1492. They still spoke a form of Spanish, Ladino.",
              "Bunların çoğu, 1492'de İspanya'dan sürülünce Osmanlı Devleti'ne sığınan Yahudilerin torunlarıydı ve hâlâ bir tür İspanyolca olan Ladino'yu konuşuyordu."] },
            { who: "nar", say: ["British and French soldiers fought the flames and set up camps for the homeless. Rumour blamed spies and arsonists, but the fire seems to have started by accident.",
              "İngiliz ve Fransız askerleri alevlerle mücadele etti ve evsizler için kamplar kurdu. Söylentiler casusları ve kundakçıları suçladı; ama yangın bir kaza sonucu çıkmış görünüyor."] }
          ]
        },
        {
          set: "map", mood: "amber", cam: { m: "push", at: "salonika", k1: 1.25 },
          o: { view: "macedonia", title: ["The Salonika Front", "Selanik Cephesi"], sub: ["Summer 1917", "1917 yazı"],
            places: ["salonika", "monastir", "doiran"],
            fronts: [{ key: "macedonia", side: "c", at: [0.05, 0.3], dir: -1 }],
            rings: [{ at: "salonika", t: 0.12, r: 36 }],
            stamp: ["August 1917", "Ağustos 1917"] },
          beats: [
            { who: "nar", say: ["The Greek government chose not to rebuild the old maze of streets. The French architect Ernest Hébrard drew up a new plan of broad avenues and squares.",
              "Yunan hükümeti eski dar sokak ağını yeniden kurmamaya karar verdi. Fransız mimar Ernest Hébrard geniş caddeler ve meydanlardan oluşan yeni bir plan çizdi."] },
            { who: "nar", say: ["The fire and the new plan broke up old neighbourhoods. The Ottoman and Jewish city of Selanik began to give way to a Greek Thessaloniki.",
              "Yangın ve yeni plan eski mahalleleri dağıttı. Osmanlı ve Yahudi Selanik'i, yerini yavaş yavaş Yunan Thessaloniki'sine bırakmaya başladı."] },
            { who: "nar", say: ["Many of the city's Muslims had already left after 1912. Those who remained would go in the population exchange between Greece and Turkey in 1923.",
              "Şehrin Müslümanlarının çoğu 1912'den sonra zaten ayrılmıştı. Kalanlar da 1923'te Yunanistan ile Türkiye arasındaki nüfus mübadelesiyle gidecekti."] }
          ]
        },
        {
          set: "hall", mood: "amber", cam: { m: "push", k1: 1.08 },
          where: ["An Allied hospital near Salonika · 1917", "Selanik yakınlarında bir İtilaf hastanesi · 1917"],
          o: { kind: "hospital" },
          cast: [
            { id: "sister", k: "nurse", x: 700, face: 1 },
            { id: "doc", k: "officer", side: "uk", hat: "bare", x: 980, face: -1, act: "read", paper: true }
          ],
          beats: [
            { who: "nar", say: ["North of the city the Macedonian front faced Bulgarian and German troops. The Allied army there mixed French, British, Serbian, Italian, Russian and now Greek soldiers.",
              "Şehrin kuzeyindeki Makedonya cephesi Bulgar ve Alman birlikleriyle karşı karşıyaydı. Buradaki İtilaf ordusunda Fransız, İngiliz, Sırp, İtalyan, Rus ve artık Yunan askerleri vardı."] },
            { who: "nar", say: ["That summer, as in every summer, malaria put far more Allied soldiers into hospital than the enemy did.",
              "O yaz da her yaz olduğu gibi sıtma, hastanelere düşmandan çok daha fazla İtilaf askeri gönderdi."] }
          ]
        }
      ]
    },
    {
      title: ["The Isonzo and the Pope", "İsonzo ve Papa"],
      when: ["1 August – 12 September 1917", "1 Ağustos – 12 Eylül 1917"],
      shots: [
        {
          set: "hall", mood: "day", cam: { m: "push", at: [760, 500], k1: 1.1 },
          where: ["Rome · the Vatican · August 1917", "Roma · Vatikan · Ağustos 1917"],
          o: { kind: "palace", plain: true, windows: 3, chandeliers: [[800, 170, 0.8]] },
          cast: [
            { id: "benedict", k: "civ", hat: "bare", coat: "robe", col: "#e6e0d2", glasses: true, x: 640, face: 1, act: "read", paper: true },
            { id: "cardinal", k: "civ", hat: "bare", coat: "robe", col: "#7a1f1a", x: 1000, face: -1 }
          ],
          beats: [
            { who: "nar", say: ["Pope Benedict XV had called for peace since the war began. In August 1917 he sent the warring governments a peace note, dated 1 August.",
              "Papa XV. Benedictus savaşın başından beri barış çağrısı yapıyordu. Ağustos 1917'de savaşan hükümetlere 1 Ağustos tarihli bir barış notası gönderdi."] },
            { who: "nar", say: ["He proposed disarmament, arbitration of disputes, freedom of the seas, the evacuation of occupied lands, and no indemnities.",
              "Notada silahsızlanma, anlaşmazlıkların hakemlikle çözülmesi, denizlerin serbestliği, işgal edilen toprakların boşaltılması ve savaş tazminatı alınmaması önerildi."] },
            { who: "benedict", q: "para", src: "Peace note dated 1 Aug 1917 (Italian: 'inutile strage'; the diplomatic text was issued in French); wording not re-checked in the research session",
              say: ["…this terrible struggle, which appears more and more as a useless slaughter.", "…her geçen gün daha çok anlamsız bir kıyım gibi görünen bu korkunç mücadele…"] },
            { who: "nar", say: ["The note reached the governments in mid-August. None accepted it. Wilson answered that the word of Germany's present rulers could not be trusted.",
              "Nota hükümetlere Ağustos ortasında ulaştı. Hiçbiri kabul etmedi. Wilson, Almanya'nın bugünkü yöneticilerinin sözüne güvenilemeyeceğini söyledi."] },
            { who: "nar", say: ["Germany's own reply avoided any promise to give up Belgium. In Paris and London many saw the Pope as leaning towards the Central Powers.",
              "Almanya'nın cevabı da Belçika'dan çekilme konusunda hiçbir söz vermedi. Paris ve Londra'da pek çok kişi Papa'yı İttifak devletlerine yakın buldu."] }
          ]
        },
        {
          set: "mountain", mood: "dawn", cam: { m: "panR", hand: 0.8 },
          where: ["The Bainsizza plateau · 19 August 1917", "Bainsizza platosu · 19 Ağustos 1917"],
          o: { column: true, n: 10 },
          cast: [
            { id: "b1", k: "soldier", side: "it", act: "charge", x: 160, move: [160, 860, 0.1, 0.8] },
            { id: "b2", k: "soldier", side: "it", act: "charge", x: 20, move: [20, 720, 0.14, 0.85] },
            { id: "b3", k: "soldier", side: "at", x: 1320, face: -1, act: "aim" }
          ],
          beats: [
            { who: "nar", say: ["On 19 August Cadorna opened his eleventh offensive on the Isonzo. The Italians crossed the river and pushed onto the Bainsizza plateau, their biggest advance there.",
              "19 Ağustos'ta Cadorna İsonzo'daki on birinci taarruzunu başlattı. İtalyanlar nehri geçip Bainsizza platosuna tırmandı; bu, oradaki en büyük ilerleyişleriydi."],
              cue: "+6 boom:1100:720:1:0.8 b3:fall" },
            { who: "nar", say: ["Then the attack ran out of strength among the rocky heights, short of supplies and water. By mid-September both armies were exhausted.",
              "Sonra taarruz, kayalık tepeler arasında, ikmal ve su sıkıntısı içinde gücünü yitirdi. Eylül ortasına gelindiğinde iki ordu da tükenmişti."] },
            { who: "nar", say: ["Cadorna ruled his army by fear. He sacked hundreds of officers, and some units were punished by decimation: soldiers chosen by lot were shot.",
              "Cadorna ordusunu korkuyla yönetiyordu. Yüzlerce subayı görevden aldı; bazı birlikler 'onda bir' cezasıyla cezalandırıldı: kurayla seçilen askerler kurşuna dizildi."] }
          ]
        },
        {
          set: "map", mood: "amber", cam: { m: "push", at: "gorizia", k1: 1.15 },
          o: { view: "isonzo", title: ["The Isonzo Front", "İsonzo Cephesi"], sub: ["After the eleventh battle, September 1917", "On birinci muharebeden sonra, Eylül 1917"],
            places: ["gorizia", "caporetto", "trieste", "udine"],
            fronts: [{ key: "it1915", side: "e", at: [0.03, 0.25] }],
            arrows: [{ from: [46.03, 13.58], to: [46.06, 13.74], side: "e", at: [0.3, 0.5], w: 20, label: ["Bainsizza", "Bainsizza"] }],
            stamp: ["September 1917", "Eylül 1917"] },
          beats: [
            { who: "nar", say: ["Italy had now fought eleven battles on the Isonzo in little more than two years.",
              "İtalya iki yılı biraz aşan bir sürede İsonzo'da on bir muharebe vermişti."] },
            { who: "nar", say: ["Austria-Hungary's army was close to breaking. Vienna asked Germany for help, and German divisions began to move south in secret.",
              "Avusturya-Macaristan ordusu çökmenin eşiğindeydi. Viyana Almanya'dan yardım istedi ve Alman tümenleri gizlice güneye kaydırılmaya başlandı."] },
            { who: "nar", say: ["Among them were mountain troops from Württemberg. One of their officers was a young first lieutenant named Erwin Rommel.",
              "Bunların arasında Württemberg'den gelen dağ birlikleri de vardı. Subaylarından biri, Erwin Rommel adında genç bir üsteğmendi."] },
            { who: "nar", say: ["Italy's home front was strained as well. In late August bread riots broke out in Turin; troops fired on the crowds, and dozens of people were killed.",
              "İtalya'nın cephe gerisi de gergindi. Ağustos sonunda Torino'da ekmek ayaklanmaları çıktı; askerler kalabalığa ateş açtı ve onlarca kişi öldü."] }
          ]
        }
      ]
    }
  ]
});

/* ======================= SEPTEMBER 1917 ======================= */
GW.film("1917-09", {
  title: ["Explosions", "Patlamalar"],
  date: ["September 1917", "Eylül 1917"],
  mood: "dusk",
  poster: [2, 1, 0.12],
  topics: [
    {
      title: ["The Kornilov Affair", "Kornilov Olayı"],
      when: ["9–14 September 1917 (27 August – 1 September, Old Style)", "9-14 Eylül 1917 (eski takvimle 27 Ağustos – 1 Eylül)"],
      shots: [
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [700, 520], k1: 1.1 },
          where: ["Army headquarters, Mogilev · September 1917", "Mogilev'deki ordu karargâhı · Eylül 1917"],
          o: { kind: "office", style: "war", city: "town", outside: "trees", mapView: "russia", hour: 7 },
          cast: [
            { id: "kornilov", k: "officer", side: "ru", hat: "papakha", mus: "goatee", x: 600, face: 1 },
            { id: "stavka", k: "officer", side: "ru", hat: "peak", x: 1060, face: -1, act: "read", paper: true }
          ],
          beats: [
            { who: "nar", say: ["In July Kerensky had made General Lavr Kornilov commander-in-chief. Kornilov, the son of a Cossack, wanted discipline restored in the army and order in the rear.",
              "Kerenski Temmuz'da General Lavr Kornilov'u başkomutan yapmıştı. Bir Kazak'ın oğlu olan Kornilov, orduda disiplinin, cephe gerisinde de düzenin yeniden kurulmasını istiyordu."] },
            { who: "nar", say: ["Russia still used the old calendar, so the events that followed are dated 27 August to 1 September Old Style: 9 to 14 September by the Western calendar.",
              "Rusya hâlâ eski takvimi kullanıyordu; bu yüzden sonraki olaylar eski takvimle 27 Ağustos – 1 Eylül, Batı takvimiyle 9-14 Eylül tarihlidir."] },
            { who: "nar", say: ["After the Germans took Riga in early September, many feared a march on Petrograd, and believed the capital itself was slipping out of control.",
              "Eylül başında Almanlar Riga'yı alınca pek çok kişi Petrograd'a yürüneceğinden korktu; başkentin de kontrolden çıktığına inanıyordu."] }
          ]
        },
        {
          set: "hall", mood: "night", cam: { m: "push", at: [760, 520], k1: 1.12 },
          where: ["Petrograd · the Winter Palace · 9 September 1917", "Petrograd · Kışlık Saray · 9 Eylül 1917"],
          o: { kind: "office", style: "salon", city: "petrograd", hour: 23, phone: true },
          cast: [
            { id: "kerensky", k: "civ", hat: "bare", col: "#3b3a33", x: 620, face: 1, act: "read", paper: true },
            { id: "vlvov", k: "civ", hat: "bare", mus: "beard", x: 1060, face: -1 }
          ],
          beats: [
            { who: "nar", say: ["Messages between the two men passed through a go-between, the former minister Vladimir Lvov. Each came to believe that the other was plotting against him.",
              "İki adam arasındaki mesajlar eski bakan Vladimir Lvov aracılığıyla gidip geliyordu. Sonunda her biri ötekinin kendisine karşı komplo kurduğuna inandı."] },
            { who: "nar", say: ["On 9 September Kerensky dismissed Kornilov. Kornilov refused to go, and sent cavalry towards Petrograd.",
              "9 Eylül'de Kerenski, Kornilov'u görevden aldı. Kornilov gitmeyi reddetti ve Petrograd üzerine süvari birlikleri gönderdi."], cue: "kerensky:point:1.6" },
            { who: "kornilov", q: "para", src: "Kornilov's appeal of 27 Aug OS / 9 Sep 1917 (standard text; not re-checked in the research session)",
              say: ["I, General Kornilov, son of a Cossack peasant, declare to all and sundry that I personally desire nothing but the preservation of a Great Russia…",
                "Ben, bir Kazak köylüsünün oğlu General Kornilov, herkese ilan ediyorum ki şahsen Büyük Rusya'nın korunmasından başka hiçbir şey istemiyorum…"] },
            { who: "nar", say: ["Whether Kornilov was planning a coup, or acted on a misunderstanding, is still debated by historians.",
              "Kornilov'un bir darbe mi planladığı, yoksa bir yanlış anlamayla mı hareket ettiği tarihçiler arasında hâlâ tartışılıyor."] }
          ]
        },
        {
          set: "station", mood: "dusk", cam: { m: "push", k1: 1.08 },
          where: ["On the railway to Petrograd · September 1917", "Petrograd demiryolunda · Eylül 1917"],
          cast: [
            { id: "troop", k: "train", x: 1480, y: 845, cars: 3 },
            { id: "agit", k: "worker", x: 560, face: 1, act: "point", arg: 1.8 },
            { id: "rail", k: "worker", hat: "cap", lamp: true, x: 380, face: 1 },
            { id: "cos1", k: "soldier", side: "ru", hat: "papakha", x: 780, face: -1 },
            { id: "cos2", k: "soldier", side: "ru", hat: "papakha", x: 940, face: -1, act: "stand" }
          ],
          beats: [
            { who: "nar", say: ["Kerensky turned to the Soviet for help. Railwaymen blocked the lines, and agitators went among Kornilov's soldiers and talked them out of fighting.",
              "Kerenski Sovyet'ten yardım istedi. Demiryolcular hatları kesti; ajitatörler Kornilov'un askerlerinin arasına karışıp onları savaşmaktan vazgeçirdi."] },
            { who: "nar", say: ["Workers' Red Guards were handed rifles, many of them Bolsheviks, and Bolshevik leaders jailed after the July Days were set free.",
              "Çoğu Bolşeviklerden oluşan işçi Kızıl Muhafızlara tüfek dağıtıldı; Temmuz Günleri'nden sonra hapsedilen Bolşevik liderler serbest bırakıldı."], cue: "cos2:turn" }
          ]
        },
        {
          set: "street", mood: "night", cam: { m: "push", k1: 1.08 },
          where: ["Petrograd · mid-September 1917", "Petrograd · Eylül 1917 ortası"],
          o: { vista: "admiralty", lit: 0.15 },
          cast: [
            { id: "rg1", k: "soldier", hat: "flatcap", col: "#34322e", legs: "#2a2826", pack: false, x: 520, act: "march", move: [300, 700, 0.05, 0.8] },
            { id: "rg2", k: "soldier", hat: "flatcap", col: "#3a3530", legs: "#2a2826", pack: false, x: 380, act: "march", move: [160, 560, 0.05, 0.8] },
            { id: "rgf", k: "worker", flag: "#8f2a22", x: 700, move: [440, 840, 0.05, 0.8] }
          ],
          beats: [
            { who: "nar", say: ["On 14 September Kornilov was arrested, and Russia was proclaimed a republic. The real winners were the Bolsheviks, who now looked like the defenders of the revolution.",
              "14 Eylül'de Kornilov tutuklandı ve Rusya cumhuriyet ilan edildi. Asıl kazançlı çıkanlar, artık devrimin savunucusu gibi görünen Bolşeviklerdi."] },
            { who: "nar", say: ["In September the Bolsheviks won majorities in the Petrograd and Moscow soviets. From his hiding place in Finland, Lenin began to urge an armed rising.",
              "Eylül'de Bolşevikler Petrograd ve Moskova sovyetlerinde çoğunluğu kazandı. Finlandiya'daki saklandığı yerden Lenin silahlı bir ayaklanma için baskı yapmaya başladı."] }
          ]
        }
      ]
    },
    {
      title: ["Riga Falls", "Riga Düşüyor"],
      when: ["1–3 September 1917", "1-3 Eylül 1917"],
      shots: [
        {
          set: "map", mood: "amber", cam: { m: "push", at: "riga", k1: 1.2 },
          o: { view: [20.5, 30.5, 55.3, 59.6], title: ["Riga", "Riga"], sub: ["The Baltic front, September 1917", "Baltık cephesi, Eylül 1917"],
            places: ["riga", "dvinsk", "pskov"],
            fronts: [{ pts: [[57.0, 23.62], [56.9, 23.85], [56.83, 24.3], [56.83, 24.5], [56.7, 25.0], [56.5, 25.86], [55.87, 26.4]],
              to: [[57.35, 24.45], [57.1, 24.6], [56.85, 25.4], [56.6, 25.7], [56.5, 25.86], [55.87, 26.4]], side: "e", at: [0.62, 0.9] }],
            arrows: [{ from: [56.72, 24.4], to: [56.92, 24.6], side: "c", at: [0.3, 0.46], w: 22, label: ["1 Sept", "1 Eylül"] },
              { from: [56.92, 24.5], to: [56.97, 24.18], side: "c", at: [0.5, 0.64], w: 18 }],
            stamp: ["September 1917", "Eylül 1917"] },
          beats: [
            { who: "nar", say: ["On the Baltic front the Russians still held a bridgehead around Riga, a great port on the Dvina river and the largest city in the Baltic provinces.",
              "Baltık cephesinde Ruslar, Düna nehri kıyısındaki büyük liman ve Baltık eyaletlerinin en büyük şehri Riga'nın çevresinde hâlâ bir köprübaşı tutuyordu."] },
            { who: "nar", say: ["On 1 September the German Eighth Army under General Oskar von Hutier crossed the Dvina upstream of the city.",
              "1 Eylül'de General Oskar von Hutier komutasındaki Alman 8. Ordusu şehrin yukarısında Düna'yı geçti."] },
            { who: "nar", say: ["Riga had belonged to Russia since 1710. Its old ruling class was largely Baltic German, while most of its people were Latvians, Russians and Jews.",
              "Riga 1710'dan beri Rusya'ya aitti. Eski yönetici sınıfı büyük ölçüde Baltık Almanlarından oluşuyordu; halkının çoğu ise Letonyalı, Rus ve Yahudiydi."] }
          ]
        },
        {
          set: "river", mood: "dawn", fx: "fog", cam: { m: "panR", hand: 0.7 },
          where: ["The Dvina, above Riga · dawn, 1 September 1917", "Düna, Riga'nın yukarısı · 1 Eylül 1917, şafak"],
          o: { trees: "poplar" },
          cast: [
            { id: "bt1", k: "boat", x: -150, y: 705, s: 0.95, men: 6, helmets: true },
            { id: "bt2", k: "boat", x: -450, y: 738, s: 1.05, men: 6, helmets: true },
            { id: "gr1", k: "soldier", side: "de", x: 200, act: "charge", move: [200, 620, 0.35, 0.8] }
          ],
          beats: [
            { who: "nar", say: ["The artillery expert Georg Bruchmüller planned a short, violent bombardment with gas and smoke, instead of days of shelling that gave the game away.",
              "Topçu uzmanı Georg Bruchmüller, niyeti günler öncesinden ele veren uzun bombardımanlar yerine gaz ve sis mermileriyle kısa ve şiddetli bir ateş planladı."],
              cue: "+2 boom:900:620:1:0.55 boom:1300:630:1.1:0.55 +3 boom:1100:640:0.9:0.55 flash:0.3" },
            { who: "nar", say: ["Assault troops crossed in boats and over pontoon bridges, and pushed on fast, bypassing strong points and leaving them for the troops behind.",
              "Hücum birlikleri kayıklarla ve duba köprülerden geçip hızla ilerledi; direnek noktalarını atlayıp arkadan gelen birliklere bıraktı."],
              cue: "bt1:move:1200:0.08 +1.5 bt2:move:1400:0.08" },
            { who: "nar", say: ["The whole operation had been prepared in secret. Troops and guns moved up only at night, and the bombardment began just a few hours before the crossing.",
              "Bütün harekât gizlilik içinde hazırlanmıştı. Birlikler ve toplar yalnızca geceleri ilerletilmiş, bombardıman geçişten ancak birkaç saat önce başlamıştı."] },
            { who: "nar", say: ["Many Russian units fell back without much of a fight. Others fought hard to cover the retreat, among them Latvian riflemen defending their own homeland.",
              "Pek çok Rus birliği fazla direnmeden geri çekildi. Kendi yurtlarını savunan Letonyalı tüfekçiler gibi bazıları ise geri çekilmeyi korumak için sıkı çarpıştı."] }
          ]
        },
        {
          set: "street", mood: "day", cam: { m: "push", k1: 1.08 },
          where: ["Riga · 3 September 1917", "Riga · 3 Eylül 1917"],
          o: { vista: "spire", lit: 0.05 },
          cast: [
            { id: "gm1", k: "soldier", side: "de", x: 300, act: "march", move: [120, 700, 0.05, 0.85] },
            { id: "gm2", k: "soldier", side: "de", x: 160, act: "march", move: [-20, 560, 0.05, 0.85] },
            { id: "gof", k: "officer", side: "de", hat: "peak", x: 420, move: [260, 840, 0.05, 0.85] },
            { id: "rw", k: "woman", x: 1150, face: -1 },
            { id: "rc", k: "civ", hat: "bowler", x: 1310, face: -1 }
          ],
          beats: [
            { who: "nar", say: ["On 3 September German troops marched into Riga. The road to Petrograd, about 500 kilometres away, seemed to be opening.",
              "3 Eylül'de Alman birlikleri Riga'ya girdi. 500 kilometre kadar ötedeki Petrograd'ın yolu açılıyor gibiydi."] },
            { who: "nar", say: ["German losses were light. Thousands of Russian soldiers were taken prisoner, and many guns were abandoned in the retreat.",
              "Alman kayıpları hafifti. Binlerce Rus askeri esir düştü ve geri çekilme sırasında pek çok top geride bırakıldı."] },
            { who: "nar", say: ["In Petrograd panic spread; some feared that the government would abandon the capital. Within a week came the Kornilov affair.",
              "Petrograd'da panik yayıldı; bazıları hükümetin başkenti terk edeceğinden korkuyordu. Bir hafta içinde Kornilov olayı patlak verdi."] },
            { who: "nar", say: ["The Allies later spoke of 'Hutier tactics'. In fact these methods had grown up across the whole German army, and would be used on a far larger scale in the West in 1918.",
              "İtilaf devletleri sonradan 'Hutier taktikleri'nden söz etti. Oysa bu yöntemler bütün Alman ordusunda gelişmişti ve 1918'de Batı'da çok daha büyük ölçekte kullanılacaktı."] },
            { who: "nar", say: ["Six weeks later, in October, German forces would land on the islands at the mouth of the Gulf of Riga, bringing the war still closer to Petrograd.",
              "Altı hafta sonra, Ekim'de, Alman kuvvetleri Riga Körfezi'nin ağzındaki adalara çıkarma yaparak savaşı Petrograd'a bir adım daha yaklaştıracaktı."] }
          ]
        }
      ]
    },
    {
      title: ["The Haydarpaşa Explosion", "Haydarpaşa Patlaması"],
      when: ["6–29 September 1917", "6-29 Eylül 1917"],
      shots: [
        {
          set: "skyline", mood: "dusk", cam: "panL",
          where: ["Istanbul · September 1917", "İstanbul · Eylül 1917"],
          o: { city: "istanbul", harbor: true, occ: "bl" },
          beats: [
            { who: "nar", say: ["Haydarpaşa station stood on the Asian shore of Istanbul, facing the old city across the water. The Anatolian and Baghdad railways began there: it was the gate to every front in Asia.",
              "Haydarpaşa Garı, İstanbul'un Asya yakasında, suyun karşısındaki tarihî yarımadaya bakıyordu. Anadolu ve Bağdat demiryolları oradan başlıyordu: Asya'daki bütün cephelerin kapısıydı."] },
            { who: "nar", say: ["It was a hungry, blacked-out city. That summer a British bomber flying from the Aegean islands had raided it.",
              "Şehir aç ve karanlıktı. O yaz Ege adalarından kalkan bir İngiliz bombardıman uçağı şehre saldırmıştı."] },
            { who: "nar", say: ["In September 1917 the station's sidings and warehouses were packed with ammunition and supplies gathered for the Yıldırım army group.",
              "Eylül 1917'de garın hatları ve depoları, Yıldırım Orduları Grubu için toplanan cephane ve malzemeyle doluydu."] }
          ]
        },
        {
          set: "station", mood: "fire", cam: { m: "push", k1: 1.1, hand: 0.5 },
          where: ["Haydarpaşa station · 6 September 1917", "Haydarpaşa Garı · 6 Eylül 1917"],
          o: { props: [{ k: "crate", x: 260 }, { k: "crate", x: 330, s: 0.8 }, { k: "crate", x: 1250 }] },
          cast: [
            { id: "ammo", k: "train", x: 1520, y: 845, cars: 3 },
            { id: "hamal", k: "worker", hat: "fez", shell: true, x: 520, act: "carry", move: [520, 760, 0.02, 0.2] },
            { id: "guard1", k: "soldier", side: "tr", x: 960, face: -1 },
            { id: "clerkH", k: "clerk", hat: "fez", x: 1120, face: -1, act: "read", paper: true }
          ],
          beats: [
            { who: "nar", say: ["On 6 September a huge explosion tore through the station. Ammunition wagons blew up one after another, and fire spread along the quays.",
              "6 Eylül'de garda büyük bir patlama oldu. Cephane vagonları birbiri ardına infilak etti ve yangın rıhtımlar boyunca yayıldı."],
              cue: "+3 flash:0.9 shake:24 mine:1150:700:2.6:0.8 boom:1150:700:1.6:0.8 guard1:fall clerkH:fall +3.6 boom:700:690:1.3:0.8 hamal:fall +5 boom:300:700:1.2:0.8 shake:14" },
            { who: "nar", say: ["Many soldiers and railwaymen were killed; the exact number is uncertain. Stores meant for Yıldırım, and much of the station, were destroyed.",
              "Pek çok asker ve demiryolu işçisi öldü; kesin sayı belirsizdir. Yıldırım için toplanan malzeme ve garın büyük bölümü yok oldu."], cue: "+4 boom:1350:690:0.9:0.7" },
            { who: "nar", say: ["Sabotage by British agents was suspected, and some later claimed the credit, but it has never been proven. It may have been an accident.",
              "İngiliz ajanlarının sabotajından şüphelenildi ve bazıları sonradan bunu üstlendi; ama hiçbir zaman kanıtlanamadı. Bir kaza da olabilirdi."] }
          ]
        },
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [800, 540], k1: 1.1 },
          where: ["Seventh Army headquarters · 20 September 1917", "7. Ordu karargâhı · 20 Eylül 1917"],
          o: { kind: "office", style: "ottoman", mapView: "palestine", hour: 21 },
          cast: [
            { id: "kemal", k: "pasha", x: 820, act: "sign" },
            { id: "yaver", k: "officer", side: "tr", hat: "kalpak", x: 1120, face: -1, act: "attention" }
          ],
          beats: [
            { who: "nar", say: ["Two weeks later, on 20 September, Mustafa Kemal Pasha, commander of the Seventh Army in the Yıldırım group, sent a long report to Istanbul.",
              "İki hafta sonra, 20 Eylül'de, Yıldırım grubundaki 7. Ordu'nun komutanı Mustafa Kemal Paşa İstanbul'a uzun bir rapor gönderdi."] },
            { who: "nar", say: ["He warned that the country was exhausted and its people worn down, that a march on Baghdad was beyond the Empire's means, and that the army should defend Syria and Palestine instead.",
              "Raporda memleketin tükendiğini ve halkın bitap düştüğünü, Bağdat üzerine yürümenin devletin gücünü aştığını, ordunun bunun yerine Suriye ve Filistin'i savunması gerektiğini yazdı."] },
            { who: "nar", say: ["He also objected to placing Ottoman armies under German command. After clashing with Falkenhayn, he gave up his command in early October and returned to Istanbul.",
              "Osmanlı ordularının Alman komutasına verilmesine de itiraz etti. Falkenhayn'la ters düştükten sonra Ekim başında komutayı bıraktı ve İstanbul'a döndü."] }
          ]
        },
        {
          set: "map", mood: "amber", cam: { m: "push", at: "jerusalem", k1: 1.12 },
          o: { view: [30, 47, 29, 38.5], title: ["Yıldırım Turns South", "Yıldırım Güneye Dönüyor"], sub: ["Autumn 1917", "1917 sonbaharı"],
            places: ["aleppo", "baghdad", "gaza", "jerusalem", "ramadi", "damascus"],
            arrows: [{ from: [35.9, 37.0], to: [32.1, 35.1], side: "c", at: [0.15, 0.4], w: 24, label: ["Yıldırım", "Yıldırım"] }],
            pins: [{ at: "ramadi", side: "e", t: 0.66, label: ["Ramadi · 28–29 Sept", "Ramadi · 28-29 Eylül"] }],
            stamp: ["September 1917", "Eylül 1917"] },
          beats: [
            { who: "nar", say: ["Enver changed course too. With the British threatening Gaza, the Yıldırım forces were sent south to Palestine, and the march on Baghdad was never made.",
              "Enver de rota değiştirdi. İngilizler Gazze'yi tehdit ettiği için Yıldırım kuvvetleri güneye, Filistin'e gönderildi; Bağdat üzerine yürüyüş hiç yapılmadı."] },
            { who: "nar", say: ["On the Euphrates, meanwhile, the British took Ramadi on 28–29 September, and its Ottoman garrison surrendered.",
              "Bu arada Fırat'ta İngilizler 28-29 Eylül'de Ramadi'yi aldı ve oradaki Osmanlı garnizonu teslim oldu."] }
          ]
        }
      ]
    }
  ]
});

/* ======================= OCTOBER 1917 ======================= */
GW.film("1917-10", {
  title: ["Caporetto and Beersheba", "Caporetto ve Birüssebi"],
  date: ["October 1917", "Ekim 1917"],
  mood: "dusk",
  poster: [1, 2, 0.45],
  topics: [
    {
      title: ["Caporetto", "Caporetto"],
      when: ["24 October – November 1917", "24 Ekim – Kasım 1917"],
      shots: [
        {
          set: "map", mood: "amber", cam: { m: "push", at: "caporetto", k1: 1.2 },
          o: { view: "isonzo", title: ["The Breakthrough at Caporetto", "Caporetto Yarması"], sub: ["24 October 1917", "24 Ekim 1917"],
            places: ["caporetto", "gorizia", "udine", "trieste"],
            fronts: [{ key: "it1915", side: "e", at: [0.02, 0.18] }],
            arrows: [{ from: [46.18, 13.76], to: [46.24, 13.55], side: "c", at: [0.3, 0.5], w: 24 }, { from: [46.33, 13.6], to: [46.2, 13.4], side: "c", at: [0.36, 0.58], w: 20 },
              { from: [46.24, 13.55], to: [46.1, 13.3], side: "c", at: [0.6, 0.85], w: 26 }],
            stamp: ["October 1917", "Ekim 1917"] },
          beats: [
            { who: "nar", say: ["In the early hours of 24 October, German and Austro-Hungarian guns opened fire on the upper Isonzo, near the small town of Caporetto, today Kobarid in Slovenia.",
              "24 Ekim'in ilk saatlerinde Alman ve Avusturya-Macaristan topları, yukarı İsonzo'da, bugün Slovenya'da Kobarid adını taşıyan küçük Caporetto kasabası yakınlarında ateş açtı."] },
            { who: "nar", say: ["The attack was made by a new German and Austro-Hungarian army under the German general Otto von Below, using the methods tried out at Riga.",
              "Taarruzu, Alman generali Otto von Below komutasında kurulan yeni bir Alman-Avusturya ordusu, Riga'da denenen yöntemlerle yaptı."] },
            { who: "nar", say: ["Gas shells killed many Italian soldiers in their positions. Then, in fog and rain, the attackers pushed along the valley floors instead of storming the heights.",
              "Gaz mermileri pek çok İtalyan askerini mevzisinde öldürdü. Sonra saldıranlar sis ve yağmur altında, tepelere yüklenmek yerine vadi tabanlarından ilerledi."] }
          ]
        },
        {
          set: "mountain", mood: "storm", fx: "fog", cam: { m: "rise", k1: 1.08 },
          where: ["Towards Monte Matajur · 25–26 October 1917", "Matajur Dağı'na doğru · 25-26 Ekim 1917"],
          o: {},
          cast: [
            { id: "rommel", k: "officer", side: "de", hat: "cap", binoc: true, x: 360, act: "look" },
            { id: "gb1", k: "soldier", side: "de", hat: "cap", x: 120, act: "walk", move: [120, 640, 0.05, 0.8] },
            { id: "gb2", k: "soldier", side: "de", hat: "cap", x: -40, act: "walk", move: [-40, 500, 0.08, 0.85] },
            { id: "ip1", k: "soldier", side: "it", rifle: false, x: 1150, face: -1, act: "raise", t0: 0.45 },
            { id: "ip2", k: "soldier", side: "it", rifle: false, x: 1300, face: -1, act: "raise", t0: 0.48 }
          ],
          beats: [
            { who: "nar", say: ["German mountain troops climbed the heights behind the Italian lines. Among them was the young first lieutenant Erwin Rommel.",
              "Alman dağ birlikleri İtalyan hatlarının gerisindeki tepelere tırmandı. Aralarında genç üsteğmen Erwin Rommel de vardı."] },
            { who: "nar", say: ["On 26 October Rommel's detachment of a few companies took Monte Matajur. He later claimed some 9,000 prisoners in about fifty hours of fighting.",
              "26 Ekim'de Rommel'in birkaç bölükten oluşan müfrezesi Matajur Dağı'nı aldı. Rommel sonradan yaklaşık elli saatlik çarpışmada 9.000 kadar esir aldığını ileri sürdü."] }
          ]
        },
        {
          set: "road", mood: "storm", fx: "rain", cam: "panL",
          where: ["The retreat · late October 1917", "Geri çekilme · Ekim 1917 sonu"],
          o: { hills: true, n: 16 },
          cast: [
            { id: "rt1", k: "soldier", side: "it", x: 1200, face: -1, act: "limp", move: [1300, 700, 0.03, 0.97] },
            { id: "rt2", k: "soldier", side: "it", rifle: false, x: 1400, face: -1, move: [1500, 900, 0.05, 0.97] },
            { id: "rfw", k: "woman", bundle: true, x: 1000, face: -1, move: [1100, 500, 0.05, 0.97] },
            { id: "rcart", k: "cart", x: 1650, y: 800, face: -1, move: [1750, 1150, 0.05, 0.97] }
          ],
          beats: [
            { who: "nar", say: ["The Italian Second Army broke. Soldiers and refugees streamed west along roads jammed with carts, guns and animals, in pouring rain.",
              "İtalyan 2. Ordusu çöktü. Askerler ve mülteciler, sağanak yağmur altında, arabalar, toplar ve hayvanlarla tıkanmış yollardan batıya aktı."] },
            { who: "nar", say: ["Italy lost some 265,000 to 300,000 men taken prisoner, and more than 3,000 guns. Hundreds of thousands more were cut off from their units.",
              "İtalya 265.000 ile 300.000 arasında esir ve 3.000'den fazla top kaybetti. Yüz binlerce asker de birliklerinden koptu."] },
            { who: "nar", say: ["On 28 October Cadorna's war bulletin blamed units of the Second Army that, he said, had retreated like cowards or surrendered.",
              "28 Ekim'de Cadorna'nın harp tebliği, suçu korkakça geri çekildiğini ya da teslim olduğunu iddia ettiği 2. Ordu birliklerine yükledi."] },
            { who: "nar", say: ["Historians point instead to failures of command, poor communications and an exhausted army.",
              "Tarihçiler ise asıl sebep olarak komuta hatalarını, kötü haberleşmeyi ve tükenmiş bir orduyu gösterir."] }
          ]
        },
        {
          set: "map", mood: "amber", cam: { m: "pull", k0: 1.15 },
          o: { view: "italy", title: ["To the Piave", "Piave'ye Kadar"], sub: ["October–November 1917", "Ekim-Kasım 1917"],
            places: ["venice", "piave", "udine", "caporetto", "trieste", "grappa"],
            fronts: [{ key: "it1915", to: "piave1917", side: "e", at: [0.12, 0.55] }],
            stamp: ["November 1917", "Kasım 1917"] },
          beats: [
            { who: "nar", say: ["The Italians fell back to the Tagliamento river, and then further, to the Piave, only about 30 kilometres from Venice. There, in November, the line held.",
              "İtalyanlar önce Tagliamento nehrine, sonra daha geriye, Venedik'e yalnızca 30 kilometre kadar uzaklıktaki Piave'ye çekildi. Kasım'da hat orada tutundu."] },
            { who: "nar", say: ["Cadorna was replaced by General Armando Diaz, and Britain and France rushed divisions to Italy. On 30 October Vittorio Emanuele Orlando became prime minister.",
              "Cadorna'nın yerine General Armando Diaz getirildi; Britanya ve Fransa İtalya'ya aceleyle tümenler gönderdi. 30 Ekim'de Vittorio Emanuele Orlando başbakan oldu."] },
            { who: "nar", say: ["The disaster did not knock Italy out of the war. Defending their own homes on the Piave, many Italians fought with a new determination.",
              "Felaket İtalya'yı savaş dışı bırakmadı. Piave'de artık kendi evlerini savunan pek çok İtalyan yeni bir kararlılıkla savaştı."] }
          ]
        }
      ]
    },
    {
      title: ["Beersheba", "Birüssebi"],
      when: ["31 October 1917", "31 Ekim 1917"],
      shots: [
        {
          set: "map", mood: "desert", cam: { m: "push", at: "beersheba", k1: 1.3 },
          o: { view: [33.9, 35.7, 30.85, 32.25], title: ["Gaza and Beersheba", "Gazze ve Birüssebi"], sub: ["Allenby's plan, October 1917", "Allenby'nin planı, Ekim 1917"],
            places: ["gaza", "beersheba", "jerusalem", "jaffa"],
            fronts: [{ key: "gaza1917", side: "c", at: [0.02, 0.18], dir: -1 }],
            arrows: [{ from: [31.36, 34.3], to: [31.47, 34.42], side: "e", at: [0.2, 0.36], w: 16, label: ["feint", "aldatma"] },
              { from: [31.05, 34.62], to: [31.23, 34.77], side: "e", at: [0.4, 0.58], w: 22 }, { from: [31.12, 35.05], to: [31.25, 34.83], side: "e", at: [0.45, 0.62], w: 22 }],
            rings: [{ at: "beersheba", t: 0.66, r: 30 }],
            stamp: ["October 1917", "Ekim 1917"] },
          beats: [
            { who: "nar", say: ["Allenby did not repeat Murray's mistakes. He planned to feint at Gaza, while his main blow fell on Beersheba, the eastern end of the Ottoman line.",
              "Allenby, Murray'nin hatalarını tekrarlamadı. Gazze'ye aldatma saldırısı yaparken asıl darbeyi Osmanlı hattının doğu ucundaki Birüssebi'ye indirmeyi planladı."] },
            { who: "nar", say: ["Beersheba had wells, and water decided everything. If the town was not taken in a single day, the horses of the Desert Mounted Corps would have to turn back.",
              "Birüssebi'de kuyular vardı ve her şeyi su belirliyordu. Kasaba tek bir günde alınamazsa Çöl Atlı Kolordusu'nun atları geri dönmek zorunda kalacaktı."] },
            { who: "nar", say: ["The sector was held by the Ottoman III Corps under İsmet Bey, the future İsmet İnönü. Beersheba's own garrison numbered only a few thousand men.",
              "Bölgeyi, ileride İsmet İnönü adını alacak olan İsmet Bey komutasındaki Osmanlı 3. Kolordusu tutuyordu. Birüssebi garnizonu ise yalnızca birkaç bin kişiydi."] }
          ]
        },
        {
          set: "desert", mood: "day", cam: { m: "push", k1: 1.08 },
          where: ["Before Beersheba · 31 October 1917", "Birüssebi önleri · 31 Ekim 1917"],
          o: { town: "kut", wells: true },
          cast: [
            { id: "chauvel", k: "officer", side: "au", hat: "slouch", binoc: true, x: 520, act: "look" },
            { id: "grant", k: "officer", side: "au", hat: "slouch", x: 840, face: -1, act: "salute" },
            { id: "far1", k: "horse", x: 1150, y: 700, s: 0.5, depth: 0.7, face: -1 },
            { id: "far2", k: "horse", x: 1260, y: 705, s: 0.5, depth: 0.7, face: -1 }
          ],
          beats: [
            { who: "nar", say: ["All day on 31 October British infantry and Anzac horsemen closed in on the town from the west and the east. By late afternoon Beersheba still held, and time and water were running out.",
              "31 Ekim boyunca İngiliz piyadesi ve Anzak süvarileri kasabayı batıdan ve doğudan kuşattı. Öğleden sonra geç saatlerde Birüssebi hâlâ direniyordu; zaman da su da tükeniyordu."] },
            { who: "nar", say: ["The corps commander, Lieutenant-General Harry Chauvel, turned to the 4th Light Horse Brigade under Brigadier-General William Grant.",
              "Kolordu komutanı Korgeneral Harry Chauvel, Tuğgeneral William Grant komutasındaki 4. Hafif Süvari Tugayı'na döndü."] },
            { who: "chauvel", q: "att", src: "Attributed to Chauvel, 31 Oct 1917, as reported in the Australian official history (H. S. Gullett, 1923); not checked in the research session",
              say: ["Put Grant straight at it.", "Grant'i doğrudan üstüne sürün."] }
          ]
        },
        {
          set: "desert", mood: "dusk", cam: { m: "panR", hand: 1 },
          where: ["The charge · about 16.30, 31 October 1917", "Hücum · 31 Ekim 1917, saat 16.30 sularında"],
          o: { town: "kut", palms: true },
          cast: [
            { id: "lh1", k: "horse", x: -200, y: 800, s: 1, hat: "slouch", move: [-200, 1250, 0.08, 0.6] },
            { id: "lh2", k: "horse", x: -420, y: 790, s: 0.95, hat: "slouch", move: [-420, 1100, 0.1, 0.62] },
            { id: "lh3", k: "horse", x: -640, y: 760, s: 0.8, depth: 0.85, hat: "slouch", move: [-640, 980, 0.12, 0.64] },
            { id: "lh4", k: "horse", x: -860, y: 745, s: 0.7, depth: 0.8, hat: "slouch", move: [-860, 900, 0.14, 0.66] },
            { id: "def1", k: "soldier", side: "tr", x: 1320, face: -1, act: "aim" },
            { id: "def2", k: "soldier", side: "tr", x: 1460, face: -1, act: "aim" }
          ],
          beats: [
            { who: "nar", say: ["At about half past four some 800 men of the 4th and 12th Australian Light Horse Regiments charged across open ground at the gallop.",
              "Saat dört buçuk sularında 4. ve 12. Avustralya Hafif Süvari alaylarından 800 kadar asker açık arazide dörtnala hücuma kalktı."],
              cue: "+3 boom:700:760:1:0.9 +5 boom:1000:740:0.9:0.85 +7 muzzle:1270:600 muzzle:1410:600" },
            { who: "nar", say: ["They were mounted infantry, not cavalry, and held their bayonets like swords. The Ottoman gunners could not lower their sights fast enough.",
              "Bunlar süvari değil atlı piyadeydi; süngülerini kılıç gibi tutuyorlardı. Osmanlı topçuları nişan açılarını yeterince hızlı düşüremedi."], cue: "+4 def1:fall +5 def2:raise" },
            { who: "nar", say: ["The horsemen jumped the trenches and galloped into the town. Most of the wells were captured intact, though some had been blown up.",
              "Atlılar siperlerin üzerinden atlayıp kasabaya daldı. Kuyuların çoğu sağlam ele geçirildi; ama bazıları havaya uçurulmuştu."] }
          ]
        },
        {
          set: "desert", mood: "night", cam: { m: "pull", k0: 1.1 },
          where: ["Beersheba · the night of 31 October", "Birüssebi · 31 Ekim gecesi"],
          o: { town: "kut", wells: true },
          cast: [
            { id: "pr1", k: "soldier", side: "tr", rifle: false, x: 560, face: 1, act: "stand" },
            { id: "pr2", k: "soldier", side: "tr", rifle: false, x: 700, face: 1, act: "sit" },
            { id: "lhg", k: "soldier", side: "au", x: 1000, face: -1 },
            { id: "lhh", k: "horse", x: 1260, y: 800, s: 0.95, face: -1, rider: false }
          ],
          beats: [
            { who: "nar", say: ["By the usual count about 31 Australians were killed in the charge. Much of the Ottoman garrison was captured.",
              "Yaygın hesaba göre hücumda 31 kadar Avustralyalı öldü. Osmanlı garnizonunun büyük kısmı esir düştü."] },
            { who: "nar", say: ["It is often called the last great cavalry charge. It was not: other mounted charges followed, and a week later British yeomanry charged Ottoman guns at Huj.",
              "Bu hücuma çoğu zaman 'son büyük süvari hücumu' denir. Oysa değildi: başka atlı hücumlar da oldu; bir hafta sonra İngiliz gönüllü süvarileri Huc'ta Osmanlı toplarına saldırdı."] },
            { who: "nar", say: ["For the Ottoman army, losing Birüssebi unhinged the whole Gaza–Beersheba line. Within a week its armies were falling back.",
              "Osmanlı ordusu için Birüssebi'nin kaybı bütün Gazze-Birüssebi hattını sarstı. Bir hafta içinde ordular geri çekilmeye başladı."] }
          ]
        }
      ]
    },
    {
      title: ["The Bolsheviks Prepare", "Bolşevikler Hazırlanıyor"],
      when: ["October 1917", "Ekim 1917"],
      shots: [
        {
          set: "sea", mood: "storm", cam: { m: "push", k1: 1.08 },
          where: ["The Gulf of Riga · 12–20 October 1917", "Riga Körfezi · 12-20 Ekim 1917"],
          o: { coast: "left", horizon: 620 },
          cast: [
            { id: "de1", k: "ship", ship: "dread", x: 1180, y: 690, s: 0.7, face: -1 },
            { id: "de2", k: "ship", ship: "dread", x: 1420, y: 660, s: 0.45, face: -1 },
            { id: "slava", k: "ship", ship: "pre", x: 420, y: 700, s: 0.75, sinkDur: 16000 }
          ],
          beats: [
            { who: "nar", say: ["In mid-October German forces landed on the islands at the mouth of the Gulf of Riga, in Operation Albion. Within a week the islands were in German hands.",
              "Ekim ortasında Alman kuvvetleri Albion Harekâtı'yla Riga Körfezi'nin ağzındaki adalara çıktı. Bir hafta içinde adalar Almanların elindeydi."],
              cue: "+2 de1:fire +3 de2:fire" },
            { who: "nar", say: ["The Russian Baltic Fleet fought, then fell back. Its old battleship Slava was badly damaged and scuttled by her crew.",
              "Rus Baltık Filosu çarpıştı, sonra geri çekildi. Eski zırhlısı Slava ağır hasar aldı ve mürettebatı tarafından batırıldı."],
              cue: "+1 boom:420:690:1.1:0.8:w flash:0.3 +3 slava:sink" }
          ]
        },
        {
          set: "hall", mood: "night", cam: { m: "push", at: [800, 540], k1: 1.1 },
          where: ["Petrograd · a flat on the Karpovka · 23 October 1917", "Petrograd · Karpovka kıyısında bir ev · 23 Ekim 1917"],
          o: { kind: "office", style: "salon", city: "petrograd", desk: false, hour: 22,
            props: [{ k: "table", x: 800, w: 420, cloth: true, papers: 4, front: true }, { k: "lamp", x: 800, y: 712 }] },
          cast: [
            { id: "lenin", k: "lenin", x: 560, face: 1, act: "point", arg: 1.7 },
            { id: "trotsky", k: "civ", hat: "bare", glasses: true, mus: "goatee", x: 1040, face: -1 },
            { id: "zinoviev", k: "civ", hat: "bare", x: 720, face: 1, act: "sit" },
            { id: "kamenev", k: "civ", hat: "bare", mus: "beard", glasses: true, x: 900, face: -1, act: "sit" }
          ],
          beats: [
            { who: "nar", say: ["Lenin had been in hiding since July, most of the time in Finland. In October he slipped back into Petrograd, clean-shaven and wearing a wig.",
              "Lenin Temmuz'dan beri, çoğu zaman Finlandiya'da olmak üzere, saklanıyordu. Ekim'de sakalını kazıtıp peruk takarak gizlice Petrograd'a döndü."] },
            { who: "nar", say: ["On the night of 23 October, the 10th by the Russian calendar, the Bolshevik Central Committee met in secret in a flat in the city. Trotsky and Stalin were among the twelve who came.",
              "23 Ekim gecesi, Rus takvimiyle 10 Ekim'de, Bolşevik Merkez Komitesi şehirdeki bir evde gizlice toplandı. Gelen on iki kişinin arasında Troçki ve Stalin de vardı."] },
            { who: "bolshevikCC", q: "para", src: "Resolution of the Bolshevik Central Committee, 10 Oct OS / 23 Oct 1917 (standard text; not re-checked in the research session)",
              say: ["…recognising that an armed uprising is inevitable, and that the time for it is fully ripe…", "…silahlı ayaklanmanın kaçınılmaz olduğunu ve zamanının tamamen olgunlaştığını kabul ederek…"] },
            { who: "nar", say: ["The vote was ten to two. The two against, Grigory Zinoviev and Lev Kamenev, then made their opposition public in a newspaper.",
              "Karar, ikiye karşı on oyla alındı. Karşı çıkan iki kişi, Grigori Zinovyev ve Lev Kamenev, sonra itirazlarını bir gazetede kamuoyuna açıkladı."], cue: "zinoviev:raise" }
          ]
        },
        {
          set: "street", mood: "night", cam: { m: "push", k1: 1.08 },
          where: ["Petrograd · late October 1917", "Petrograd · Ekim 1917 sonu"],
          o: { vista: "admiralty", lit: 0.1 },
          cast: [
            { id: "dr1", k: "soldier", hat: "flatcap", col: "#34322e", legs: "#2a2826", pack: false, x: 520, act: "attention" },
            { id: "dr2", k: "soldier", hat: "flatcap", col: "#3a3530", legs: "#2a2826", pack: false, x: 680, act: "attention" },
            { id: "dr3", k: "soldier", hat: "flatcap", col: "#302e2a", legs: "#2a2826", pack: false, x: 840, act: "attention" },
            { id: "instr", k: "sailor", side: "ru", x: 1100, face: -1, act: "point", arg: 1.5 }
          ],
          beats: [
            { who: "nar", say: ["The Petrograd Soviet, now chaired by Trotsky, set up a Military Revolutionary Committee. In the name of defending the city, it took control of the garrison.",
              "Artık Troçki'nin başkanlık ettiği Petrograd Sovyeti bir Askerî Devrim Komitesi kurdu. Komite, şehri savunmak adına garnizonun denetimini ele geçirdi."] },
            { who: "nar", say: ["Workers' Red Guards drilled in the factory yards. After the newspaper article, few people in the city doubted that a rising was coming.",
              "İşçi Kızıl Muhafızları fabrika avlularında talim yapıyordu. Gazetedeki yazıdan sonra şehirde bir ayaklanmanın geleceğinden kuşku duyan pek kalmamıştı."] }
          ]
        },
        {
          set: "skyline", mood: "night", cam: "panR",
          where: ["Petrograd · early November 1917", "Petrograd · Kasım 1917 başı"],
          o: { city: "petrograd", lights: 2, occ: "b" },
          beats: [
            { who: "nar", say: ["Kerensky believed a Bolshevik rising would fail. But most of the capital's soldiers would no longer obey his government.",
              "Kerenski bir Bolşevik ayaklanmasının başarısız olacağına inanıyordu. Ama başkentteki askerlerin çoğu artık hükümetinin emirlerini dinlemiyordu."] },
            { who: "nar", say: ["Across Russia, peasants were seizing the land and soldiers were leaving the front. The government had promised elections to a Constituent Assembly, but kept putting them off.",
              "Rusya'nın dört bir yanında köylüler toprağa el koyuyor, askerler cepheyi bırakıyordu. Hükümet bir Kurucu Meclis seçimi vaat etmişti, ama seçimi sürekli erteliyordu."] },
            { who: "nar", say: ["The Second Congress of Soviets was due to meet in early November. Lenin wanted power seized before it opened, so that the Congress would face a fact.",
              "İkinci Sovyetler Kongresi Kasım başında toplanacaktı. Lenin, Kongre bir oldubittiyle karşılaşsın diye iktidarın kongre açılmadan ele geçirilmesini istiyordu."] }
          ]
        }
      ]
    }
  ]
});

/* ======================= NOVEMBER 1917 ======================= */
GW.film("1917-11", {
  title: ["Revolutions and Declarations", "Devrimler ve Bildirgeler"],
  date: ["November 1917", "Kasım 1917"],
  mood: "night",
  poster: [0, 1, 0.5],
  topics: [
    {
      title: ["The October Revolution", "Ekim Devrimi"],
      when: ["7–8 November 1917 (25–26 October, Old Style)", "7-8 Kasım 1917 (eski takvimle 25-26 Ekim)"],
      shots: [
        {
          set: "skyline", mood: "night", cam: "panR",
          where: ["Petrograd · 7 November 1917", "Petrograd · 7 Kasım 1917"],
          o: { city: "petrograd", harbor: true, lights: 3, occ: "bl" },
          cast: [{ id: "aurora", k: "ship", ship: "cruiser", x: 1120, y: 735, s: 0.62, lights: true }],
          beats: [
            { who: "nar", say: ["Petrograd, 7 November 1917: 25 October by the Russian calendar. Overnight, Red Guards and soldiers of the Military Revolutionary Committee had taken the bridges, stations and telephone exchange.",
              "Petrograd, 7 Kasım 1917; Rus takvimiyle 25 Ekim. Gece boyunca Kızıl Muhafızlar ve Askerî Devrim Komitesi'nin askerleri köprüleri, garları ve telefon santralini ele geçirmişti."] },
            { who: "lenin", q: "para", src: "Lenin, proclamation 'To the Citizens of Russia!', 25 Oct OS / 7 Nov 1917, 10 a.m. (standard text; not re-checked in the research session)",
              say: ["To the Citizens of Russia! The Provisional Government has been deposed.", "Rusya yurttaşlarına! Geçici Hükümet devrilmiştir."] },
            { who: "nar", say: ["That evening the cruiser Aurora, anchored in the Neva, fired a blank shot as a signal. Kerensky had already left the city to look for loyal troops.",
              "O akşam Neva'da demirli Aurora kruvazörü işaret olarak bir kuru sıkı atış yaptı. Kerenski ise sadık birlikler bulmak için şehirden çoktan ayrılmıştı."],
              cue: "+3 aurora:fire flash:0.2" }
          ]
        },
        {
          set: "square", mood: "night", cam: { m: "push", k1: 1.1 },
          where: ["The Winter Palace · the night of 7–8 November", "Kışlık Saray · 7-8 Kasım gecesi"],
          o: { building: "winter", crowd: { cheer: 0.62, raised: 0.35, hats: ["papakha", "flatcap", "sailor", "cap"], flags: "#8f2a22" }, lit: 0.55, flicker: true },
          cast: [
            { id: "rgA", k: "soldier", hat: "flatcap", col: "#34322e", legs: "#2a2826", pack: false, x: 520, act: "aim" },
            { id: "salA", k: "sailor", side: "ru", x: 760, act: "raise" },
            { id: "rgB", k: "soldier", hat: "flatcap", col: "#3a3530", legs: "#2a2826", pack: false, x: 1010, face: -1, act: "point", arg: 2.1 }
          ],
          beats: [
            { who: "nar", say: ["Only the Winter Palace held out, defended by military cadets, a few Cossacks and a women's battalion. Inside sat the ministers of the Provisional Government.",
              "Yalnızca Kışlık Saray direniyordu; onu askerî öğrenciler, birkaç Kazak ve bir kadın taburu savunuyordu. İçeride Geçici Hükümet'in bakanları oturuyordu."] },
            { who: "nar", say: ["In the night of 7–8 November the attackers got into the palace and arrested the ministers. The 'storming' was far less bloody than later films made it look.",
              "7-8 Kasım gecesi saldıranlar saraya girdi ve bakanları tutukladı. Bu 'baskın', sonraki filmlerin gösterdiğinden çok daha az kanlıydı."], cue: "+3 cheer" }
          ]
        },
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [800, 470], k1: 1.15 },
          where: ["The Smolny Institute · the Second Congress of Soviets · 7–8 November", "Smolnı Enstitüsü · İkinci Sovyetler Kongresi · 7-8 Kasım"],
          o: { kind: "parliament", flag: "red", cheer: 0.8, raised: 0.5, hats: ["papakha", "flatcap", "sailor", "bare"] },
          cast: [{ id: "lenin", k: "lenin", x: 800 }],
          beats: [
            { who: "nar", say: ["At the Second Congress of Soviets, the moderate socialists walked out in protest at the seizure of power. Trotsky shouted after them.",
              "İkinci Sovyetler Kongresi'nde ılımlı sosyalistler iktidarın zorla ele geçirilmesini protesto ederek salonu terk etti. Troçki arkalarından seslendi."] },
            { who: "trotsky", q: "att", src: "Reported in memoir accounts (N. Sukhanov; Trotsky's own History of the Russian Revolution); the wording varies",
              say: ["Go where you belong from now on: into the dustbin of history!", "Bundan böyle ait olduğunuz yere gidin: tarihin çöp sepetine!"] },
            { who: "nar", say: ["On 8 November the Congress adopted Lenin's Decree on Peace. It called on all the warring peoples and their governments to open peace talks at once.",
              "8 Kasım'da Kongre, Lenin'in Barış Kararnamesi'ni kabul etti. Kararname bütün savaşan halkları ve hükümetlerini derhâl barış görüşmelerine çağırıyordu."] },
            { who: "lenin", q: "para", src: "Decree on Peace, 26 Oct OS / 8 Nov 1917 (standard text; not re-checked in the research session)",
              say: ["…an immediate peace without annexations (that is, without the seizure of foreign lands) and without indemnities.",
                "…ilhaksız (yani yabancı toprakları zorla almadan) ve tazminatsız, derhâl bir barış…"] },
            { who: "nar", say: ["A Decree on Land handed the great estates to the peasants. A new government, the Council of People's Commissars, was formed with Lenin at its head.",
              "Toprak Kararnamesi büyük malikâneleri köylülere verdi. Başında Lenin'in bulunduğu yeni bir hükümet, Halk Komiserleri Konseyi kuruldu."] }
          ]
        },
        {
          set: "map", mood: "amber", cam: { m: "pull", k0: 1.12 },
          o: { view: [22, 48, 38, 61], title: ["Russia Leaves the War", "Rusya Savaştan Çekiliyor"], sub: ["November 1917", "Kasım 1917"],
            places: ["petrograd", "moscow", "kars", "batum", "ardahan", "istanbul"],
            pins: [{ at: "petrograd", side: "red", t: 0.1, label: ["Soviet power", "Sovyet iktidarı"] }],
            rings: [{ at: "kars", t: 0.55, r: 30 }, { at: "batum", t: 0.6, r: 26 }],
            stamp: ["November 1917", "Kasım 1917"] },
          beats: [
            { who: "nar", say: ["Russia's allies refused to recognise the new government. For Germany it meant that the war in the east might soon be over.",
              "Rusya'nın müttefikleri yeni hükümeti tanımadı. Almanya için bu, doğudaki savaşın yakında bitebileceği anlamına geliyordu."] },
            { who: "nar", say: ["For the Ottomans it raised the hope of recovering Kars, Ardahan and Batum, the three provinces lost to Russia in 1878.",
              "Osmanlılar içinse bu, 1878'de Rusya'ya kaptırılan Elviye-i Selâse'yi, yani Kars, Ardahan ve Batum'u geri alma umudu demekti."] }
          ]
        }
      ]
    },
    {
      title: ["A Letter and a City", "Bir Mektup ve Bir Şehir"],
      when: ["2–16 November 1917", "2-16 Kasım 1917"],
      shots: [
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [820, 540], k1: 1.12 },
          where: ["London · the Foreign Office · 2 November 1917", "Londra · Dışişleri Bakanlığı · 2 Kasım 1917"],
          o: { kind: "office", style: "ministry", city: "london", mapView: "palestine", hour: 15 },
          cast: [
            { id: "balfour", k: "minister", x: 820, act: "sign" },
            { id: "fo", k: "clerk", x: 1120, face: -1, act: "attention" }
          ],
          beats: [
            { who: "nar", say: ["On 2 November 1917 the British Foreign Secretary, Arthur Balfour, signed a letter to Lord Rothschild, a leader of Britain's Jewish community.",
              "2 Kasım 1917'de İngiliz Dışişleri Bakanı Arthur Balfour, Britanya Yahudi toplumunun önde gelenlerinden Lord Rothschild'e bir mektup imzaladı."] },
            { who: "balfour", q: "doc", src: "Balfour to Lord Rothschild, 2 Nov 1917 (British Library Add MS 41178); standard text, not re-checked in the research session",
              say: ["His Majesty's Government view with favour the establishment in Palestine of a national home for the Jewish people, and will use their best endeavours to facilitate the achievement of this object…",
                "Majestelerinin Hükümeti, Filistin'de Yahudi halkı için bir ulusal yurt kurulmasını olumlu karşılamaktadır ve bu amacın gerçekleşmesini kolaylaştırmak için elinden gelen çabayı gösterecektir…"] },
            { who: "balfour", q: "doc", src: "Same letter",
              say: ["…it being clearly understood that nothing shall be done which may prejudice the civil and religious rights of existing non-Jewish communities in Palestine…",
                "…Filistin'deki mevcut Yahudi olmayan toplulukların medeni ve dinî haklarına zarar verebilecek hiçbir şey yapılmayacağı açıkça anlaşılmak kaydıyla…"] },
            { who: "nar", say: ["Zionist leaders such as Chaim Weizmann had lobbied for months. Some British Jews opposed it, among them the only Jewish member of the cabinet, Edwin Montagu.",
              "Haim Weizmann gibi Siyonist liderler aylarca lobi yapmıştı. Bazı İngiliz Yahudileri ise karşı çıktı; kabinedeki tek Yahudi bakan Edwin Montagu da bunlardandı."] },
            { who: "nar", say: ["The letter promised a 'national home', not a state, and was made public a week later. Palestine was still Ottoman, and most of its people were Arabs.",
              "Mektup bir devlet değil, bir 'ulusal yurt' vaat ediyordu ve bir hafta sonra kamuoyuna açıklandı. Filistin hâlâ Osmanlı toprağıydı ve halkının çoğu Araptı."] },
            { who: "nar", say: ["Britain had also made promises to Sharif Hussein, and had agreed with France to divide the region. These promises would prove very hard to reconcile.",
              "Britanya ayrıca Şerif Hüseyin'e de sözler vermiş, bölgeyi paylaşmak için Fransa ile anlaşmıştı. Bu vaatleri birbiriyle bağdaştırmak çok zor olacaktı."] }
          ]
        },
        {
          set: "map", mood: "desert", cam: { m: "push", at: "jaffa", k1: 1.2 },
          o: { view: [33.9, 35.8, 30.9, 32.3], title: ["The Gaza Line Breaks", "Gazze Hattı Çöküyor"], sub: ["November 1917", "Kasım 1917"],
            places: ["gaza", "jaffa", "jerusalem", "beersheba"],
            fronts: [{ key: "gaza1917", to: "judea1917", side: "c", at: [0.25, 0.7], dir: -1 }],
            pins: [{ at: "gaza", side: "e", t: 0.3, label: ["Gaza · 7 Nov", "Gazze · 7 Kasım"] }, { at: "jaffa", side: "e", t: 0.72, label: ["Jaffa · 16 Nov", "Yafa · 16 Kasım"] }],
            stamp: ["November 1917", "Kasım 1917"] },
          beats: [
            { who: "nar", say: ["After Beersheba the Gaza line gave way. On the night of 6–7 November the Ottoman troops left Gaza, and British troops entered its ruins on 7 November.",
              "Birüssebi'den sonra Gazze hattı çöktü. 6-7 Kasım gecesi Osmanlı birlikleri Gazze'yi boşalttı; İngiliz askerleri 7 Kasım'da şehrin yıkıntılarına girdi."] },
            { who: "nar", say: ["On 8 November, at Huj, British yeomanry charged and captured the guns covering the retreat.",
              "8 Kasım'da Huc'ta İngiliz gönüllü süvarileri, geri çekilmeyi koruyan toplara hücum edip onları ele geçirdi."] },
            { who: "nar", say: ["The Ottoman Seventh and Eighth Armies fell back to the north and into the Judean hills. Jaffa fell on 16 November.",
              "Osmanlı 7. ve 8. orduları kuzeye ve Yahudiye tepelerine çekildi. Yafa 16 Kasım'da düştü."] },
            { who: "nar", say: ["The Seventh Army was now led by Fevzi Pasha, who had replaced Mustafa Kemal, and the Eighth by Kress von Kressenstein. They fought delaying battles all the way north.",
              "7. Ordu'yu artık Mustafa Kemal'in yerine gelen Fevzi Paşa, 8. Ordu'yu ise Kress von Kressenstein yönetiyordu. Kuzeye doğru her adımda geciktirme muharebeleri verdiler."] }
          ]
        },
        {
          set: "ruins", mood: "night", cam: { m: "panL", hand: 0.4 },
          where: ["Gaza · the night of 6–7 November 1917", "Gazze · 6-7 Kasım 1917 gecesi"],
          o: { fires: [[520, 590], [1180, 600]], town: "kut" },
          cast: [
            { id: "rgd1", k: "soldier", side: "tr", x: 420, act: "aim" },
            { id: "rgd2", k: "soldier", side: "tr", x: 820, face: -1, move: [900, 560, 0.2, 0.9] },
            { id: "rgoff", k: "officer", side: "tr", hat: "kalpak", x: 1120, face: -1, act: "point", arg: 1.4 }
          ],
          beats: [
            { who: "nar", say: ["Gaza itself was a ruin. Its people had been sent away months before, and it had been shelled for months from land and sea.",
              "Gazze'nin kendisi bir yıkıntıya dönmüştü. Halkı aylar önce şehirden çıkarılmıştı ve şehir aylardır karadan ve denizden bombalanıyordu."] },
            { who: "nar", say: ["The retreat was costly, but it was not a rout. Ottoman rearguards fought hard, and Allenby's horses were exhausted and short of water.",
              "Geri çekilme pahalıya mal oldu, ama bir bozgun değildi. Osmanlı artçıları sıkı çarpıştı; Allenby'nin atları ise bitkin ve susuzdu."] }
          ]
        }
      ]
    },
    {
      title: ["Tanks and Treaties", "Tanklar ve Antlaşmalar"],
      when: ["16–30 November 1917", "16-30 Kasım 1917"],
      shots: [
        {
          set: "field", mood: "dawn", fx: "fog", cam: { m: "panR", hand: 0.6 },
          where: ["Cambrai · dawn, 20 November 1917", "Cambrai · 20 Kasım 1917, şafak"],
          o: { wire: true, smoke: [[900, 620], [1300, 610]] },
          cast: [
            { id: "tk1", k: "tank", x: -300, y: 792, s: 1, move: [-300, 900, 0.05, 0.85] },
            { id: "tk2", k: "tank", x: -700, y: 742, s: 0.7, depth: 0.8, move: [-700, 700, 0.08, 0.9] },
            { id: "inf1", k: "soldier", side: "uk", x: -520, move: [-520, 560, 0.12, 0.9] },
            { id: "inf2", k: "soldier", side: "uk", x: -640, move: [-640, 420, 0.14, 0.92] }
          ],
          beats: [
            { who: "nar", say: ["At dawn on 20 November, near Cambrai, the British attacked with tanks in mass for the first time: about 380 fighting tanks, with nearly a hundred more for supply and signals.",
              "20 Kasım şafağında Cambrai yakınlarında İngilizler ilk kez tankları toplu hâlde kullanarak saldırdı: 380 kadar muharebe tankı ve ikmal ile muhabere için yüze yakın tank daha."] },
            { who: "nar", say: ["There was no long bombardment to warn the enemy. The guns opened fire only at zero hour, and the tanks crushed paths through the barbed wire.",
              "Düşmanı uyaracak uzun bir bombardıman yapılmadı. Toplar ancak taarruz anında ateş açtı ve tanklar dikenli tellerin arasından yol açtı."] },
            { who: "nar", say: ["Within hours they had broken several kilometres into the Hindenburg Line. In Britain, church bells were rung to celebrate.",
              "Birkaç saat içinde Hindenburg Hattı'nda kilometrelerce ilerlediler. Britanya'da zafer için kilise çanları çalındı."] },
            { who: "nar", say: ["On 30 November the Germans counter-attacked with storm troops and took back most of the ground. The bells had rung too soon.",
              "30 Kasım'da Almanlar hücum birlikleriyle karşı taarruza geçip toprakların çoğunu geri aldı. Çanlar erken çalmıştı."], cue: "+3 boom:600:760:1.1:0.9 tk1:stop" }
          ]
        },
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [800, 470], k1: 1.15 },
          where: ["Paris · the Chamber of Deputies · 20 November 1917", "Paris · Temsilciler Meclisi · 20 Kasım 1917"],
          o: { kind: "parliament", flag: "fr", cheer: 0.5, raised: 0.2 },
          cast: [{ id: "clemenceau", k: "civ", hat: "bare", mus: "walrus", x: 800 }],
          beats: [
            { who: "nar", say: ["In France Georges Clemenceau, seventy-six years old, became prime minister on 16 November. He promised to wage war without compromise and to hunt down defeatists.",
              "Fransa'da yetmiş altı yaşındaki Georges Clemenceau 16 Kasım'da başbakan oldu. Savaşı tavizsiz sürdüreceğine ve bozgunculuğun peşine düşeceğine söz verdi."] },
            { who: "clemenceau", q: "para", src: "Ministerial declaration to the Chamber, 20 Nov 1917 ('Ni trahison, ni demi-trahison : la guerre. Rien que la guerre.'); not re-checked in the research session",
              say: ["No treason, no half-treason: war. Nothing but war.", "Ne ihanet, ne yarım ihanet: savaş. Savaştan başka bir şey değil."] },
            { who: "nar", say: ["His more famous words, 'Je fais la guerre', 'I wage war', come from a later speech, of 8 March 1918.",
              "Daha meşhur sözü olan 'Je fais la guerre', yani 'Ben savaş yapıyorum', 8 Mart 1918'deki daha sonraki bir konuşmasına aittir."] }
          ]
        },
        {
          set: "hall", mood: "night", cam: { m: "push", at: [700, 520], k1: 1.1 },
          where: ["Petrograd · the Foreign Ministry · November 1917", "Petrograd · Dışişleri Bakanlığı · Kasım 1917"],
          o: { kind: "office", style: "ministry", city: "petrograd", mapView: "mideast", hour: 1 },
          cast: [
            { id: "trotsky", k: "civ", hat: "bare", glasses: true, mus: "goatee", x: 600, act: "read", paper: true },
            { id: "typist", k: "clerk", x: 820, act: "type" }
          ],
          beats: [
            { who: "nar", say: ["In Petrograd Trotsky, now People's Commissar for Foreign Affairs, opened the files of the tsarist foreign ministry.",
              "Petrograd'da artık Dışişleri Halk Komiseri olan Troçki, Çarlık dışişleri bakanlığının dosyalarını açtı."] },
            { who: "nar", say: ["From late November the Bolshevik press printed the Allies' secret treaties, among them the Sykes–Picot agreement dividing the Ottoman Arab lands.",
              "Kasım sonundan itibaren Bolşevik basını, aralarında Osmanlı'nın Arap topraklarını paylaştıran Sykes-Picot anlaşmasının da bulunduğu gizli İtilaf antlaşmalarını yayımladı."] }
          ]
        },
        {
          set: "square", mood: "dusk", cam: { m: "push", k1: 1.1 },
          where: ["Beirut · early December 1917", "Beyrut · Aralık 1917 başı"],
          o: { building: "townhall", steps: true, crowd: { hats: ["fez", "keffiyeh", "turban", "bare", "fez"] } },
          cast: [{ id: "cemal", k: "pasha", x: 800, y: 624, s: 0.6, depth: 0.46, act: "point", arg: 1.6 }],
          beats: [
            { who: "nar", say: ["In Britain the Manchester Guardian printed the Sykes–Picot text on 26 November. Readers learned how the Allies had planned to divide the Ottoman lands.",
              "Britanya'da Manchester Guardian, Sykes-Picot metnini 26 Kasım'da yayımladı. Okurlar, İtilaf devletlerinin Osmanlı topraklarını nasıl bölüşmeyi planladığını öğrendi."] },
            { who: "nar", say: ["In early December, in Beirut, Cemal Pasha used the text to show the Arabs how Britain and France meant to share their lands.",
              "Aralık başında Beyrut'ta Cemal Paşa bu metni, İngiltere ile Fransa'nın Arap topraklarını nasıl paylaşmak istediğini göstermek için kullandı."] },
            { who: "nar", say: ["Cemal also wrote secretly to Emir Faisal, offering terms. The Sharif's family showed the letters to the British, asked for explanations, and kept fighting.",
              "Cemal Paşa, Emir Faysal'a gizlice mektup yazıp şartlar da önerdi. Şerif'in ailesi mektupları İngilizlere gösterdi, açıklama istedi ve savaşmayı sürdürdü."] }
          ]
        }
      ]
    }
  ]
});

/* ======================= DECEMBER 1917 ======================= */
GW.film("1917-12", {
  title: ["Jerusalem", "Kudüs"],
  date: ["December 1917", "Aralık 1917"],
  mood: "dawn",
  poster: [0, 2, 0.5],
  topics: [
    {
      title: ["Jerusalem", "Kudüs"],
      when: ["8–11 December 1917", "8-11 Aralık 1917"],
      shots: [
        {
          set: "map", mood: "amber", cam: { m: "push", at: "jerusalem", k1: 1.25 },
          o: { view: [34.4, 35.8, 31.3, 32.3], title: ["The Road to Jerusalem", "Kudüs Yolu"], sub: ["December 1917", "Aralık 1917"],
            places: ["jerusalem", "jaffa", "jericho"],
            fronts: [{ key: "judea1917", side: "c", at: [0.02, 0.2], dir: -1 }],
            arrows: [{ from: [31.86, 34.95], to: [31.8, 35.15], side: "e", at: [0.3, 0.5], w: 20 }, { from: [31.55, 35.1], to: [31.73, 35.2], side: "e", at: [0.35, 0.55], w: 20 }],
            rings: [{ at: "jerusalem", t: 0.62, r: 34 }],
            stamp: ["December 1917", "Aralık 1917"] },
          beats: [
            { who: "nar", say: ["In early December British troops closed in on Jerusalem from the west and the south, through rain and cold in the Judean hills. Neither side wanted to fight in the Holy City.",
              "Aralık başında İngiliz birlikleri, Yahudiye tepelerinin yağmuru ve soğuğu içinde, Kudüs'e batıdan ve güneyden yaklaştı. İki taraf da Kutsal Şehir'de çarpışmak istemiyordu."] },
            { who: "nar", say: ["The fighting in the hills around the city had been hard. In late November Ottoman troops held on for days around the hilltop of Nebi Samwil, north-west of Jerusalem.",
              "Şehri çevreleyen tepelerdeki çarpışmalar çetin geçmişti. Kasım sonunda Osmanlı birlikleri, Kudüs'ün kuzeybatısındaki Nebi Samuil tepesi çevresinde günlerce direndi."] },
            { who: "nar", say: ["On the night of 8–9 December the Ottoman troops withdrew. Jerusalem had been under Ottoman rule for four centuries, since 1516–17.",
              "8-9 Aralık gecesi Osmanlı birlikleri şehirden çekildi. Kudüs, 1516-17'den beri, dört yüz yıldır Osmanlı yönetimindeydi."] }
          ]
        },
        {
          set: "street", mood: "dawn", cam: { m: "push", k1: 1.08 },
          where: ["Jerusalem · the morning of 9 December 1917", "Kudüs · 9 Aralık 1917 sabahı"],
          o: { vista: "mosque", lit: 0.05 },
          cast: [
            { id: "husseini", k: "civ", hat: "fez", flag: "#e8e4da", x: 380, move: [300, 700, 0.1, 0.55] },
            { id: "comp1", k: "civ", hat: "fez", x: 220, move: [140, 540, 0.12, 0.57] },
            { id: "sgt1", k: "soldier", side: "uk", x: 1080, face: -1, act: "aim" },
            { id: "sgt2", k: "soldier", side: "uk", x: 1230, face: -1 }
          ],
          beats: [
            { who: "nar", say: ["On the morning of 9 December the mayor, Hussein Salim al-Husseini, went out with a white flag and the Ottoman governor's letter of surrender.",
              "9 Aralık sabahı Belediye Başkanı Hüseyin Selim el-Hüseyni, elinde beyaz bir bayrak ve Osmanlı mutasarrıfının teslim mektubuyla şehirden çıktı."] },
            { who: "nar", say: ["He offered the surrender first to two British sergeants on patrol, then to more and more senior officers, until the city was formally handed over.",
              "Teslimi önce devriye gezen iki İngiliz çavuşa, sonra giderek daha kıdemli subaylara sundu; sonunda şehir resmen teslim edildi."], cue: "sgt1:stop +2 sgt1:attention" },
            { who: "nar", say: ["Photographers from Jerusalem's American Colony recorded the scene: the mayor's party with its white flag, and the first British soldiers they met.",
              "Kudüs'teki Amerikan Kolonisi'nin fotoğrafçıları bu anı görüntüledi: beyaz bayraklı belediye başkanı heyeti ve karşılaştıkları ilk İngiliz askerleri."] }
          ]
        },
        {
          set: "street", mood: "day", cam: { m: "push", k1: 1.1 },
          where: ["Jerusalem · the Jaffa Gate · 11 December 1917", "Kudüs · Yafa Kapısı · 11 Aralık 1917"],
          o: { vista: "mosque", lit: 0.05 },
          cast: [
            { id: "allenby", k: "officer", side: "uk", hat: "peak", mus: "brush", x: 300, move: [240, 780, 0.08, 0.7] },
            { id: "staff1", k: "officer", side: "uk", hat: "peak", x: 120, move: [60, 600, 0.08, 0.72] },
            { id: "onl1", k: "civ", hat: "fez", x: 1120, face: -1 },
            { id: "onl2", k: "woman", x: 1260, face: -1 },
            { id: "onl3", k: "arab", x: 1400, face: -1 }
          ],
          beats: [
            { who: "nar", say: ["On 11 December General Allenby entered the Old City on foot, through the Jaffa Gate. He wanted no conqueror's parade on horseback.",
              "11 Aralık'ta General Allenby Eski Şehir'e Yafa Kapısı'ndan yaya olarak girdi. Atlı bir fatih geçidi istemiyordu."] },
            { who: "allenby", q: "para", src: "Allenby's proclamation read at the Citadel, 11 Dec 1917 (text as printed in the press, e.g. The Times, 12 Dec 1917); not re-checked in the research session",
              say: ["…every sacred building, monument, holy spot, shrine, traditional site … of the three religions will be maintained and protected according to the existing customs and beliefs…",
                "…üç dine ait her kutsal yapı, anıt, kutsal mekân, türbe ve geleneksel ziyaret yeri, mevcut gelenek ve inançlara göre korunacak ve muhafaza edilecektir…"] },
            { who: "nar", say: ["The proclamation was read at the Citadel in several languages, among them Arabic and Hebrew. In London, Lloyd George had his Jerusalem a fortnight before Christmas.",
              "Bildiri, Kale'de aralarında Arapça ve İbranicenin de bulunduğu birkaç dilde okundu. Londra'da Lloyd George, Kudüs'e Noel'den iki hafta önce kavuşmuştu."] },
            { who: "nar", say: ["Some newspapers spoke of a last crusade. Allenby avoided such language, and the line 'Today the wars of the Crusades are completed' has no reliable source.",
              "Bazı gazeteler son bir Haçlı seferinden söz etti. Allenby böyle bir dilden kaçındı; 'Bugün Haçlı seferleri tamamlandı' sözünün ise güvenilir bir kaynağı yoktur."] }
          ]
        },
        {
          set: "mountain", mood: "night", fx: "rain", cam: "panL",
          where: ["The Judean hills · December 1917", "Yahudiye tepeleri · Aralık 1917"],
          o: { column: true, n: 12 },
          cast: [
            { id: "ret1", k: "soldier", side: "tr", x: 1200, face: -1, act: "limp", move: [1300, 700, 0.05, 0.95] },
            { id: "ret2", k: "soldier", side: "tr", x: 1400, face: -1, move: [1500, 900, 0.08, 0.95] },
            { id: "retoff", k: "officer", side: "tr", hat: "kalpak", x: 1550, face: -1, move: [1650, 1050, 0.1, 0.95] }
          ],
          beats: [
            { who: "nar", say: ["For the Ottoman Empire, the loss of Kudüs, the third holiest city of Islam, was a bitter blow. The front settled north of the city for the winter.",
              "Osmanlı Devleti için İslam'ın üçüncü kutsal şehri Kudüs'ün kaybı acı bir darbeydi. Cephe kış boyunca şehrin kuzeyinde durulacaktı."] },
            { who: "nar", say: ["The city's people had lived through hunger, epidemics and the hardships of war. Many were simply relieved that Jerusalem had been spared a battle.",
              "Şehir halkı açlığı, salgınları ve savaşın sıkıntılarını yaşamıştı. Pek çoğu Kudüs'ün bir muharebeden kurtulmasına sadece sevindi."] }
          ]
        }
      ]
    },
    {
      title: ["Truce in the East", "Doğuda Ateşkes"],
      when: ["15–22 December 1917", "15-22 Aralık 1917"],
      shots: [
        {
          set: "mountain", mood: "snow", fx: "snow", cam: { m: "push", k1: 1.08 },
          where: ["Erzincan · 18 December 1917", "Erzincan · 18 Aralık 1917"],
          o: { snow: true },
          cast: [
            { id: "vehip", k: "pasha", x: 640, face: 1, act: "shake" },
            { id: "rusoff", k: "officer", side: "ru", hat: "papakha", x: 900, face: -1, act: "shake" },
            { id: "flagman", k: "soldier", side: "tr", flag: "#e8e4da", x: 380, face: 1 }
          ],
          beats: [
            { who: "nar", say: ["On the Caucasus front the Russian army had been dissolving since the spring. Its soldiers were deserting and going home in their thousands.",
              "Kafkas cephesinde Rus ordusu bahardan beri dağılıyordu. Binlerce asker firar edip evine dönüyordu."] },
            { who: "nar", say: ["On this front both sides had suffered terribly. Many Ottoman soldiers had died of cold, typhus and hunger in the mountain winters.",
              "Bu cephede iki taraf da korkunç acılar çekmişti. Pek çok Osmanlı askeri dağlardaki kışlarda soğuktan, tifüsten ve açlıktan ölmüştü."] },
            { who: "nar", say: ["On 18 December, at Erzincan, the Ottoman Third Army under Vehip Pasha signed an armistice with the Russian Caucasus Army. The fighting in the east stopped.",
              "18 Aralık'ta Erzincan'da Vehip Paşa komutasındaki Osmanlı 3. Ordusu, Rus Kafkas Ordusu ile bir ateşkes imzaladı. Doğudaki çarpışmalar durdu."] },
            { who: "nar", say: ["At that moment the Russians still held a broad belt of Ottoman territory, from Trabzon on the Black Sea through Erzincan and Erzurum to Van.",
              "O sırada Ruslar hâlâ Karadeniz kıyısındaki Trabzon'dan Erzincan ve Erzurum üzerinden Van'a kadar uzanan geniş bir Osmanlı toprağını elinde tutuyordu."] },
            { who: "nar", say: ["As the Russian troops streamed home, Armenian units and local militias were left to hold the lands the Russians had occupied.",
              "Rus askerleri evlerine dönerken, Rusların işgal ettiği toprakları tutmak Ermeni birliklerine ve yerel milislere kaldı."] }
          ]
        },
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [800, 520], k1: 1.1 },
          where: ["Brest-Litovsk · December 1917", "Brest-Litovsk · Aralık 1917"],
          o: { kind: "club", windows: 3, props: [{ k: "table", x: 800, w: 820, cloth: true, papers: 6, front: true }] },
          cast: [
            { id: "hoffmann", k: "officer", side: "de", hat: "bare", glasses: true, x: 450, face: 1, act: "sitTalk" },
            { id: "kuhlmann", k: "minister", x: 600, face: 1, act: "sit" },
            { id: "ottomandel", k: "minister", side: "tr", x: 740, face: 1, act: "sit" },
            { id: "joffe", k: "civ", hat: "bare", mus: "beard", glasses: true, x: 1000, face: -1, act: "sitTalk" },
            { id: "bitsenko", k: "woman", x: 1150, face: -1, act: "sit" },
            { id: "peasant", k: "civ", hat: "cap", mus: "beard", x: 1300, face: -1, act: "sit" }
          ],
          beats: [
            { who: "nar", say: ["At Brest-Litovsk, the German headquarters in the east, Soviet envoys and the Central Powers signed an armistice on 15 December. It took effect two days later.",
              "Almanların doğudaki karargâhı Brest-Litovsk'ta Sovyet temsilcileri ile İttifak devletleri 15 Aralık'ta bir ateşkes imzaladı. Ateşkes iki gün sonra yürürlüğe girdi."] },
            { who: "nar", say: ["Peace talks opened on 22 December. Germany's foreign secretary, Richard von Kühlmann, and General Max Hoffmann faced a delegation of revolutionaries led by Adolf Joffe.",
              "Barış görüşmeleri 22 Aralık'ta başladı. Almanya Dışişleri Bakanı Richard von Kühlmann ile General Max Hoffmann, Adolf Yoffe'nin başkanlığındaki devrimci heyetin karşısına oturdu."] },
            { who: "nar", say: ["To show the new Russia, the Soviet delegation had brought a worker, a sailor, a soldier, a woman revolutionary and a peasant.",
              "Sovyet heyeti yeni Rusya'yı göstermek için yanında bir işçi, bir denizci, bir asker, devrimci bir kadın ve bir köylü getirmişti."] },
            { who: "nar", say: ["An Ottoman delegation sat with the Central Powers. Istanbul hoped to win back Kars, Ardahan and Batum, lost to Russia in 1878.",
              "Bir Osmanlı heyeti de İttifak devletleriyle birlikte masadaydı. İstanbul, 1878'de Rusya'ya kaptırılan Kars, Ardahan ve Batum'u geri almayı umuyordu."] },
            { who: "nar", say: ["The Bolsheviks called for peace without annexations, and published the talks for the world to read. The Germans meant to keep the lands they occupied.",
              "Bolşevikler ilhaksız bir barış istiyor ve görüşmeleri bütün dünya okusun diye yayımlıyordu. Almanlar ise işgal ettikleri toprakları elde tutmaya kararlıydı."] }
          ]
        },
        {
          set: "map", mood: "amber", cam: { m: "pull", k0: 1.1 },
          o: { view: [16, 48, 36, 62.5], title: ["The Eastern Truce", "Doğu Ateşkesi"], sub: ["December 1917", "Aralık 1917"],
            places: ["brest", "petrograd", "erzincan", "istanbul", "kars", "batum"],
            fronts: [{ key: "ef1917", side: "e", at: [0.03, 0.25] }],
            pins: [{ at: "brest", side: "c", t: 0.3, label: ["Brest-Litovsk · 15 Dec", "Brest-Litovsk · 15 Aralık"] }, { at: "erzincan", side: "c", t: 0.45, label: ["Erzincan · 18 Dec", "Erzincan · 18 Aralık"] },
              { at: [60.17, 24.94], side: "n", t: 0.6, label: ["Finland · 6 Dec", "Finlandiya · 6 Aralık"] }],
            stamp: ["December 1917", "Aralık 1917"] },
          beats: [
            { who: "nar", say: ["For Russia's former allies the east was lost. Germany could now move dozens of divisions to the west, for a great offensive in the spring of 1918.",
              "Rusya'nın eski müttefikleri için doğu kaybedilmişti. Almanya artık onlarca tümeni batıya kaydırıp 1918 baharında büyük bir taarruz yapabilirdi."] },
            { who: "nar", say: ["The old empire was breaking apart. Finland had declared its independence on 6 December, and other nations would soon follow.",
              "Eski imparatorluk parçalanıyordu. Finlandiya 6 Aralık'ta bağımsızlığını ilan etmişti; başka milletler de çok geçmeden onu izleyecekti."] }
          ]
        }
      ]
    },
    {
      title: ["Halifax, and War with Austria-Hungary", "Halifax ve Avusturya-Macaristan'a Savaş"],
      when: ["6–7 December 1917", "6-7 Aralık 1917"],
      shots: [
        {
          set: "sea", mood: "day", cam: { m: "push", at: [800, 650], k1: 1.1 },
          where: ["Halifax, Nova Scotia · the morning of 6 December 1917", "Halifax, Yeni İskoçya · 6 Aralık 1917 sabahı"],
          o: { coast: "both", horizon: 600 },
          cast: [
            { id: "montblanc", k: "ship", ship: "steamer", x: 200, y: 705, s: 0.85, sinkDur: 3000 },
            { id: "imo", k: "ship", ship: "steamer", x: 1420, y: 718, s: 0.85, face: -1 },
            { id: "crewboat", k: "boat", x: 760, y: 770, s: 0.7, men: 5, t0: 0.42 }
          ],
          beats: [
            { who: "nar", say: ["Halifax, on Canada's Atlantic coast, was a busy wartime port. Convoys gathered there before crossing the ocean, and ships came and went day and night.",
              "Kanada'nın Atlas Okyanusu kıyısındaki Halifax hareketli bir savaş limanıydı. Konvoylar okyanusu geçmeden önce orada toplanıyor, gemiler gece gündüz gelip gidiyordu."] },
            { who: "nar", say: ["On the morning of 6 December 1917 the French freighter Mont-Blanc, loaded with explosives for the war in Europe, was entering the harbour.",
              "6 Aralık 1917 sabahı, Avrupa'daki savaş için patlayıcı yüklü Fransız yük gemisi Mont-Blanc limana giriyordu."],
              cue: "montblanc:move:720:0.1 imo:move:900:0.1" },
            { who: "nar", say: ["In the Narrows she collided with the Norwegian ship Imo. Fire broke out on her deck, and her crew abandoned ship and rowed for the shore.",
              "Limanın dar geçidinde Norveç gemisi Imo ile çarpıştı. Güvertesinde yangın çıktı; mürettebatı gemiyi terk edip kürek çekerek kıyıya kaçtı."],
              cue: "+1 boom:810:690:0.5:0.8 +4 crewboat:move:120:0.06" },
            { who: "nar", say: ["At 09:04 the Mont-Blanc blew up. It was one of the largest man-made explosions before the atomic bomb.",
              "Saat 09.04'te Mont-Blanc infilak etti. Bu, atom bombasından önceki en büyük insan yapımı patlamalardan biriydi."],
              cue: "+2.5 flash:1 shake:30 mine:800:640:3:0.75 boom:760:640:2:0.8 boom:900:620:1.6:0.7 +2.7 montblanc:sink" }
          ]
        },
        {
          set: "ruins", mood: "snow", fx: "snow", cam: "panR",
          where: ["Halifax · 7 December 1917", "Halifax · 7 Aralık 1917"],
          o: { town: "town", fires: [[420, 600]] },
          cast: [
            { id: "resc1", k: "civ", hat: "flatcap", x: 520, act: "kneel" },
            { id: "nurseH", k: "nurse", x: 760, face: -1 },
            { id: "resc2", k: "soldier", side: "uk", hat: "cap", x: 1000, face: -1, act: "point", arg: 1.4 }
          ],
          beats: [
            { who: "nar", say: ["About 2,000 people were killed and some 9,000 injured. Whole districts were flattened, and many people were blinded by flying glass.",
              "Yaklaşık 2.000 kişi öldü, 9.000 kadar kişi yaralandı. Koca mahalleler yerle bir oldu; pek çok kişi uçuşan camlar yüzünden kör oldu."] },
            { who: "nar", say: ["The next day a blizzard struck the ruined city. Help came by train from across Canada and from Boston, which Halifax still thanks every year with a Christmas tree.",
              "Ertesi gün yıkık şehri bir kar fırtınası vurdu. Yardım trenlerle Kanada'nın dört bir yanından ve Boston'dan geldi; Halifax bugün hâlâ her yıl Boston'a bir Noel ağacıyla teşekkür eder."] }
          ]
        },
        {
          set: "hall", mood: "day", cam: { m: "push", at: [800, 480], k1: 1.15 },
          where: ["Washington · the Capitol · 7 December 1917", "Washington · Kongre Binası · 7 Aralık 1917"],
          o: { kind: "parliament", flag: "us", cheer: 0.6, raised: 0.2 },
          cast: [{ id: "wilson", k: "minister", glasses: true, x: 800 }],
          beats: [
            { who: "nar", say: ["On 7 December the United States declared war on Austria-Hungary. After Caporetto, Italy's need for help had become urgent.",
              "7 Aralık'ta Amerika Birleşik Devletleri Avusturya-Macaristan'a savaş ilan etti. Caporetto'dan sonra İtalya'nın yardıma ihtiyacı acil hâle gelmişti."] },
            { who: "nar", say: ["Wilson argued that Austria-Hungary was no longer acting for itself, but for Germany.",
              "Wilson, Avusturya-Macaristan'ın artık kendi adına değil, Almanya adına hareket ettiğini savundu."] },
            { who: "nar", say: ["America never declared war on the Ottoman Empire or on Bulgaria. American missionaries and relief workers stayed on in Anatolia and Syria.",
              "Amerika, Osmanlı Devleti'ne ve Bulgaristan'a hiçbir zaman savaş ilan etmedi. Amerikalı misyonerler ve yardım görevlileri Anadolu'da ve Suriye'de kalmayı sürdürdü."] }
          ]
        },
        {
          set: "map", mood: "amber", cam: { m: "pull", k0: 1.12 },
          o: { view: [-10, 50, 29, 62], title: ["The End of 1917", "1917'nin Sonu"], sub: ["The balance at the year's end", "Yıl sonunda durum"],
            places: ["petrograd", "baghdad", "jerusalem", "berlin", "istanbul"],
            pins: [{ at: "petrograd", side: "red", t: 0.1, label: ["Revolution", "Devrim"] }, { at: "baghdad", side: "e", t: 0.25, label: ["Lost · March", "Kaybedildi · Mart"] },
              { at: "jerusalem", side: "e", t: 0.32, label: ["Lost · December", "Kaybedildi · Aralık"] }, { at: [48.5, -8], side: "e", t: 0.45, label: ["Americans arriving", "Amerikalılar geliyor"] }],
            stamp: ["December 1917", "Aralık 1917"] },
          beats: [
            { who: "nar", say: ["So 1917 ended. Russia was leaving the war, America had joined it, and the Ottoman Empire had lost Baghdad and Jerusalem.",
              "1917 böyle bitti. Rusya savaştan çekiliyordu, Amerika savaşa girmişti; Osmanlı Devleti ise Bağdat'ı ve Kudüs'ü kaybetmişti."] },
            { who: "nar", say: ["In Istanbul and across Anatolia the year ended in hunger and soaring prices. Every village had sent its men to fronts that were now falling back.",
              "İstanbul'da ve Anadolu'nun dört bir yanında yıl açlık ve hızla yükselen fiyatlarla sona erdi. Her köy erkeklerini, artık geri çekilen cephelere göndermişti."] },
            { who: "nar", say: ["Germany would gamble once more, on a great offensive in the west before the Americans arrived in strength. The last and hardest year was about to begin.",
              "Almanya bir kez daha kumar oynayacaktı: Amerikalılar büyük sayılarla gelmeden batıda büyük bir taarruz. Savaşın son ve en zor yılı başlamak üzereydi."] }
          ]
        }
      ]
    }
  ]
});
