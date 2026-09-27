/* THE SECOND WORLD WAR, MONTH BY MONTH: films for 1942.
   Twelve silent, subtitled films (SPEC 9.3). Each film is a title card and
   four to six scene shots; subtitles carry dated narration and documented
   speech with speaker labels (SPEC 9.4). Quoted words are documented wording,
   trimmed only with an ellipsis; recollections are labelled as such. */
window.WW2FILMS = window.WW2FILMS || {};
(function (F) {

F["1942-01"] = { shots: [
  { s: "title", d: 4.5, p: { t: { en: "JANUARY 1942", tr: "OCAK 1942" },
    subT: { en: "Two Tables in Winter", tr: "Kış Ortasında İki Masa" } } },

  { s: "conf", d: 12, trans: "dissolve",
    p: { n: 4, room: "office", mood: "formal", sign: true, flags: ["us", "uk", "su", "cn"] },
    cap: { en: "WASHINGTON · 1 JANUARY 1942", tr: "WASHİNGTON · 1 OCAK 1942" },
    sub: [
      [0.03, { en: "1 January. Roosevelt and Churchill sign with the Soviet and Chinese representatives; 22 nations follow.",
               tr: "1 Ocak. Roosevelt ve Churchill, Sovyet ve Çin temsilcileriyle imzalıyor; ertesi gün 22 ülke katılıyor." }],
      [0.5, { en: "THE DECLARATION BY UNITED NATIONS: “…to defend life, liberty, independence and religious freedom, and to preserve human rights and justice…”",
              tr: "BİRLEŞMİŞ MİLLETLER BEYANNAMESİ: “…yaşamı, özgürlüğü, bağımsızlığı ve din özgürlüğünü savunmak, insan haklarını ve adaleti korumak için…”" }]
    ] },

  { s: "map", d: 11, trans: "wipe",
    p: { region: "east",
         title: { en: "THE WINTER COUNTER-OFFENSIVE · JANUARY 1942", tr: "KIŞ KARŞI TAARRUZU · OCAK 1942" },
         ink: "axis_1941_12",
         labels: ["moscow", "rzhev", "vyazma", "kalinin", "smolensk"],
         arrows: [{ from: "kalinin", to: "rzhev", side: "soviet" },
                  { from: [36.8, 55.0], to: "vyazma", side: "soviet" }],
         rivers: ["volga", "dnieper"] },
    sub: [
      [0.04, { en: "8 January. The Red Army widens its winter offensive toward Rzhev and Vyazma.",
               tr: "8 Ocak. Kızıl Ordu kış taarruzunu Rjev ve Vyazma yönünde genişletiyor." }],
      [0.5, { en: "The Germans cling to Rzhev. The fighting there will last 14 months and cost hundreds of thousands of lives.",
              tr: "Almanlar Rjev’e tutunuyor. Oradaki çarpışmalar 14 ay sürecek, yüz binlerce cana mal olacak." }]
    ] },

  { s: "desert", d: 10, trans: "wipe",
    p: { tanks: 4, trucks: 3, dust: true },
    cap: { en: "CYRENAICA · 21 JANUARY 1942", tr: "SİRENAYKA · 21 OCAK 1942" },
    sub: [
      [0.04, { en: "21 January. Resupplied, Rommel strikes back from El Agheila, catching the British off guard.",
               tr: "21 Ocak. İkmal alan Rommel, El Agheila’dan karşı taarruza geçip İngilizleri gafil avlıyor." }],
      [0.52, { en: "Benghazi falls again at the end of the month. By early February the front stands at Gazala.",
               tr: "Bingazi ay sonunda yeniden düşüyor. Şubat başında cephe Gazala’da duruyor." }]
    ] },

  { s: "noir", d: 12, trans: "dissolve", look: "snow",
    p: { desk: true, papers: true, typewriter: true, blinds: true },
    cap: { en: "WANNSEE, BERLIN · 20 JANUARY 1942", tr: "WANNSEE, BERLİN · 20 OCAK 1942" },
    sub: [
      [0.03, { en: "20 January. Fifteen senior officials meet at a lakeside villa for about ninety minutes.",
               tr: "20 Ocak. On beş üst düzey yönetici, göl kıyısındaki bir villada doksan dakika kadar toplanıyor." }],
      [0.5, { en: "Reinhard Heydrich coordinates the murder of Europe’s Jews. Adolf Eichmann’s minutes count 11 million.",
              tr: "Reinhard Heydrich, Avrupa Yahudilerinin katlini eşgüdümlüyor; Eichmann’ın tutanağı 11 milyon kişi sayıyor." }]
    ] },

  { s: "memorial", d: 10, trans: "dissolve",
    p: { candles: 5, stone: true, star: true, inscription: { en: "20 · I · 1942", tr: "20 · I · 1942" } },
    sub: [
      [0.05, { en: "The list reaches into neutral countries too, down to the Jews of Türkiye’s European part.",
               tr: "Liste tarafsız ülkelere de uzanıyor; Türkiye’nin Avrupa kısmındaki Yahudiler bile sayılmış." }],
      [0.52, { en: "By 1945 about six million Jewish men, women and children will have been murdered.",
               tr: "1945’e dek yaklaşık altı milyon Yahudi kadın, erkek ve çocuk öldürülmüş olacak." }]
    ] }
] };

F["1942-02"] = { shots: [
  { s: "title", d: 4.5, p: { t: { en: "FEBRUARY 1942", tr: "ŞUBAT 1942" },
    subT: { en: "No Safe Harbour", tr: "Sığınacak Liman Yok" } } },

  { s: "air", d: 11, trans: "dissolve",
    p: { skyMode: "day", kind: "biplane", bombers: 6, fighters: 3, flak: true, tracers: true, fall: true },
    cap: { en: "STRAIT OF DOVER · 12 FEBRUARY 1942", tr: "DOVER BOĞAZI · 12 ŞUBAT 1942" },
    sub: [
      [0.04, { en: "12 February. Scharnhorst, Gneisenau and Prinz Eugen run up the Channel from Brest in daylight.",
               tr: "12 Şubat. Scharnhorst, Gneisenau ve Prinz Eugen, Brest’ten güpegündüz Manş’ı geçiyor." }],
      [0.5, { en: "Six Swordfish biplanes under Eugene Esmonde attack. All are shot down; 13 of 18 airmen die.",
              tr: "Eugene Esmonde’un altı Swordfish çift kanatlısı saldırıyor; hepsi düşürülüyor, 18 havacıdan 13’ü ölüyor." }]
    ] },

  { s: "map", d: 11, trans: "wipe",
    p: { region: "pacific",
         title: { en: "THE FALL OF SINGAPORE · 15 FEBRUARY 1942", tr: "SİNGAPUR’UN DÜŞÜŞÜ · 15 ŞUBAT 1942" },
         ink: "japan_1941_12",
         labels: ["singapore", "batavia", "darwin", "manila", "rabaul"],
         arrows: [["kota_bharu", "singapore"], ["balikpapan", "batavia"],
                  { from: [128.0, -6.5], to: "darwin", side: "axis" }],
         seas: true },
    sub: [
      [0.04, { en: "15 February. General Percival surrenders Singapore to General Tomoyuki Yamashita.",
               tr: "15 Şubat. General Percival, Singapur’u General Tomoyuki Yamashita’ya teslim ediyor." }],
      [0.5, { en: "About 80,000 British, Indian and Australian troops are taken prisoner. On the 19th, Darwin is bombed.",
              tr: "Yaklaşık 80.000 İngiliz, Hintli ve Avustralyalı asker esir düşüyor. 19 Şubat’ta Darwin bombalanıyor." }]
    ] },

  { s: "radio", d: 10, trans: "cut",
    p: { mic: true, family: true, dial: true },
    cap: { en: "LONDON · 15 FEBRUARY 1942", tr: "LONDRA · 15 ŞUBAT 1942" },
    sub: [
      [0.04, { en: "CHURCHILL, on the BBC: “I speak to you all under the shadow of a heavy and far-reaching military defeat.”",
               tr: "CHURCHILL, BBC’de: “Hepinize, ağır ve sonuçları geniş bir askerî yenilginin gölgesinde sesleniyorum.”" }],
      [0.55, { en: "CHURCHILL: “It is a British and Imperial defeat. Singapore has fallen.”",
               tr: "CHURCHILL: “Bu bir İngiliz ve İmparatorluk yenilgisidir. Singapur düşmüştür.”" }]
    ] },

  { s: "naval", d: 11, trans: "dissolve", look: "night",
    p: { ships: 1, types: ["small"], skyMode: "night", sink: true, sinkIdx: 0 },
    cap: { en: "OFF ŞİLE, BLACK SEA · 24 FEBRUARY 1942", tr: "ŞİLE AÇIKLARI, KARADENİZ · 24 ŞUBAT 1942" },
    sub: [
      [0.04, { en: "The Struma, packed with Jewish refugees from Romania, has lain crippled at Istanbul for ten weeks.",
               tr: "Romanya’dan kaçan Yahudi mültecilerle dolu Struma, on haftadır İstanbul’da arızalı bekliyor." }],
      [0.5, { en: "Britain bars them from Palestine, Türkiye from landing. On 23 February she is towed out and cast adrift.",
              tr: "İngiltere Filistin’e, Türkiye karaya çıkmalarına izin vermiyor. 23 Şubat’ta gemi açığa çekilip bırakılıyor." }]
    ] },

  { s: "memorial", d: 10, trans: "dissolve",
    p: { candles: 7, stone: true, star: true, inscription: { en: "STRUMA · 24 FEBRUARY 1942", tr: "STRUMA · 24 ŞUBAT 1942" } },
    sub: [
      [0.05, { en: "Early on 24 February, the Soviet submarine Shch-213 torpedoes her off Şile.",
               tr: "24 Şubat sabahı erkenden Sovyet denizaltısı Shch-213, gemiyi Şile açıklarında torpilliyor." }],
      [0.52, { en: "Some 770–790 people die. There is one survivor, David Stoliar, aged 19.",
               tr: "Yaklaşık 770–790 kişi ölüyor. Tek kurtulan, 19 yaşındaki David Stoliar." }]
    ] }
] };

F["1942-03"] = { shots: [
  { s: "title", d: 4.5, p: { t: { en: "MARCH 1942", tr: "MART 1942" },
    subT: { en: "Spring Without Mercy", tr: "Merhametsiz Bahar" } } },

  { s: "radio", d: 11, trans: "dissolve",
    p: { mic: true, square: true },
    cap: { en: "TEROWIE, SOUTH AUSTRALIA · 20 MARCH 1942", tr: "TEROWİE, GÜNEY AVUSTRALYA · 20 MART 1942" },
    sub: [
      [0.04, { en: "Ordered out of the Philippines, MacArthur escapes Corregidor by PT boat on 11 March.",
               tr: "Filipinler’i bırakması emredilen MacArthur, 11 Mart’ta Corregidor’dan hücumbotla çıkıyor." }],
      [0.48, { en: "MacARTHUR, at a railway halt in Australia: “…I came through and I shall return.”",
               tr: "MacARTHUR, Avustralya’da bir istasyonda: “…Geçip geldim ve geri döneceğim.”" }],
      [0.76, { en: "Bataan and Corregidor fight on without him.",
               tr: "Bataan ve Corregidor onsuz direnmeyi sürdürüyor." }]
    ] },

  { s: "map", d: 11, trans: "wipe",
    p: { region: "europe",
         title: { en: "RAIDS FROM BRITAIN · MARCH 1942", tr: "İNGİLTERE’DEN BASKINLAR · MART 1942" },
         ink: "axis_1941_12",
         labels: ["st_nazaire", "london", { at: [10.69, 53.87], t: { en: "LÜBECK", tr: "LÜBECK" } }],
         arrows: [{ from: [-5.1, 50.1], to: "st_nazaire", via: [[-6.2, 48.2]], side: "allied" },
                  { from: [0.3, 52.9], to: [10.69, 53.87], side: "allied" }] },
    sub: [
      [0.04, { en: "28 March. Commandos raid St-Nazaire to wreck the one Atlantic dock that could take the Tirpitz.",
               tr: "28 Mart. Komandolar Saint-Nazaire’de Tirpitz’i alabilecek tek Atlantik havuzunu hedef alıyor." }],
      [0.5, { en: "The next night, 234 RAF bombers burn the old heart of Lübeck; more than 300 people die.",
              tr: "Ertesi gece 234 RAF bombardıman uçağı Lübeck’in tarihî merkezini yakıyor; 300’den fazla kişi ölüyor." }]
    ] },

  { s: "naval", d: 11, trans: "cut",
    p: { ships: 3, types: ["warship", "small", "small"], skyMode: "night", flash: true, burnIdx: 1 },
    cap: { en: "ST-NAZAIRE · 28 MARCH 1942 · 1.34 A.M.", tr: "SAİNT-NAZAİRE · 28 MART 1942 · 01.34" },
    sub: [
      [0.04, { en: "The old destroyer Campbeltown, packed with explosives, rams the dock gate.",
               tr: "Patlayıcıyla dolu eski muhrip Campbeltown, havuz kapısına bindiriyor." }],
      [0.48, { en: "Hours later she blows up and wrecks the dock for the rest of the war. 169 raiders are killed.",
               tr: "Saatler sonra infilak edip havuzu savaş boyunca kullanılamaz hâle getiriyor. Baskıncılardan 169’u ölüyor." }]
    ] },

  { s: "train", d: 10, trans: "dissolve",
    p: { grim: true, kind: "freight", night: true, dir: 1 },
    cap: { en: "LUBLIN · 17 MARCH 1942", tr: "LUBLİN · 17 MART 1942" },
    sub: [
      [0.05, { en: "Mid-March. The first trains take Jews from the Lublin ghetto to a new camp at Bełżec.",
               tr: "Mart ortası. İlk trenler Lublin gettosundaki Yahudileri Bełżec’teki yeni kampa götürüyor." }],
      [0.52, { en: "Bełżec exists only to kill. The SS will call this programme Operation Reinhard.",
               tr: "Bełżec yalnızca öldürmek için var. SS bu programa Reinhard Harekâtı adını verecek." }]
    ] },

  { s: "memorial", d: 10, trans: "dissolve",
    p: { candles: 6, stone: true, star: true, inscription: { en: "BEŁŻEC · 1942", tr: "BEŁŻEC · 1942" } },
    sub: [
      [0.05, { en: "By the end of 1942, at least 434,000 Jews have been murdered at Bełżec.",
               tr: "1942 sonuna dek Bełżec’te en az 434.000 Yahudi öldürülüyor." }],
      [0.52, { en: "Only a handful survive. Two of them, Rudolf Reder and Chaim Hirszman, will bear witness.",
               tr: "Yalnızca birkaç kişi kurtuluyor; bunlardan Rudolf Reder ve Chaim Hirszman tanıklık edecek." }]
    ] }
] };

F["1942-04"] = { shots: [
  { s: "title", d: 4.5, p: { t: { en: "APRIL 1942", tr: "NİSAN 1942" },
    subT: { en: "Courage and Captivity", tr: "Cesaret ve Esaret" } } },

  { s: "march", d: 11, trans: "dissolve", look: "dawn",
    p: { n: 14, mood: "prisoners", dir: 1 },
    cap: { en: "BATAAN, PHILIPPINES · 9 APRIL 1942", tr: "BATAAN, FİLİPİNLER · 9 NİSAN 1942" },
    sub: [
      [0.04, { en: "9 April. Starving and sick, some 76,000 American and Filipino troops surrender on Bataan.",
               tr: "9 Nisan. Aç ve hasta, 76.000 kadar Amerikalı ve Filipinli asker Bataan’da teslim oluyor." }],
      [0.5, { en: "Forced to march some 100 km to Camp O’Donnell, thousands die on the way.",
              tr: "O’Donnell Kampı’na 100 km kadar yürütülen esirlerden binlercesi yolda ölüyor." }]
    ] },

  { s: "city", d: 11, trans: "wipe",
    p: { skyMode: "dusk", burn: 1, planes: 4, bombs: true, searchlights: 1, rubble: true, crowd: 1 },
    cap: { en: "VALLETTA, MALTA · 15 APRIL 1942", tr: "VALLETTA, MALTA · 15 NİSAN 1942" },
    sub: [
      [0.04, { en: "Through March and April, Malta is bombed almost every day. Its people shelter in the rock.",
               tr: "Mart ve nisan boyunca Malta neredeyse her gün bombalanıyor. Halk kayalara oyulmuş sığınaklarda." }],
      [0.5, { en: "GEORGE VI: “To honour her brave people I award the George Cross to the Island Fortress of Malta…”",
              tr: "KRAL VI. GEORGE: “Cesur halkını onurlandırmak için George Haçı’nı Ada Kalesi Malta’ya veriyorum…”" }]
    ] },

  { s: "deck", d: 12, trans: "wipe",
    p: { kind: "carrier", planes: 6, crowd: 1 },
    cap: { en: "USS HORNET, PACIFIC · APRIL 1942", tr: "USS HORNET, PASİFİK · NİSAN 1942" },
    sub: [
      [0.03, { en: "2 April. The Hornet sails with 16 Army B-25 bombers on her deck.",
               tr: "2 Nisan. Hornet, güvertesinde 16 B-25 bombardıman uçağıyla denize açılıyor." }],
      [0.36, { en: "MITSCHER, the Hornet’s captain: “This force is bound for Tokyo.”",
               tr: "MITSCHER, Hornet’in komutanı: “Bu kuvvet Tokyo’ya gidiyor.”" }],
      [0.62, { en: "18 April. Spotted by a picket boat, the bombers take off early, far out at sea.",
               tr: "18 Nisan. Bir gözcü teknesince görülen filo, uçakları çok açıktan, erken kaldırıyor." }]
    ] },

  { s: "air", d: 10, trans: "cut",
    p: { skyMode: "day", kind: "bomber", bombers: 4, flak: true, cityBelow: true },
    cap: { en: "TOKYO · 18 APRIL 1942", tr: "TOKYO · 18 NİSAN 1942" },
    sub: [
      [0.04, { en: "Around noon, Doolittle’s raiders bomb Tokyo, Yokohama, Nagoya and Kobe.",
               tr: "Öğleye doğru Doolittle’ın akıncıları Tokyo, Yokohama, Nagoya ve Kobe’yi bombalıyor." }],
      [0.5, { en: "About 50 people are killed. The damage is slight; the shock to Japan’s leaders is not.",
              tr: "Yaklaşık 50 kişi ölüyor. Hasar küçük, ama Japon liderlerinin yaşadığı şok büyük." }]
    ] },

  { s: "map", d: 10, trans: "wipe",
    p: { region: "japan",
         title: { en: "THE DOOLITTLE RAID · 18 APRIL 1942", tr: "DOOLİTTLE AKINI · 18 NİSAN 1942" },
         labels: ["tokyo", "yokohama", "osaka", "shanghai"],
         arrows: [{ from: [153.5, 35.6], to: [119.7, 29.2], via: [[139.7, 35.7], [131.0, 32.0]], side: "allied" }],
         seas: true },
    sub: [
      [0.04, { en: "Out of fuel, most crews bail out or crash-land in China; one lands in the Soviet Union.",
               tr: "Yakıtı biten ekipler Çin’de atlıyor ya da zorla iniyor; bir uçak Sovyetler’e iniyor." }],
      [0.5, { en: "Japan’s reprisals in eastern China cost perhaps 250,000 civilian lives.",
              tr: "Japonya’nın doğu Çin’deki misillemeleri belki 250.000 sivilin canına mal oluyor." }]
    ] }
] };

F["1942-05"] = { shots: [
  { s: "title", d: 4.5, p: { t: { en: "MAY 1942", tr: "MAYIS 1942" },
    subT: { en: "Over the Horizon", tr: "Ufkun Ötesinde" } } },

  { s: "deck", d: 12, trans: "dissolve",
    p: { kind: "carrier", planes: 5, crowd: 1 },
    cap: { en: "CORAL SEA · 7 MAY 1942", tr: "MERCAN DENİZİ · 7 MAYIS 1942" },
    sub: [
      [0.03, { en: "4–8 May. In the Coral Sea, carrier fleets fight without ever sighting each other.",
               tr: "4–8 Mayıs. Mercan Denizi’nde uçak gemisi filoları, birbirini hiç görmeden çarpışıyor." }],
      [0.4, { en: "DIXON, by radio, 7 May: “Scratch one flattop!”",
              tr: "DIXON, 7 Mayıs’ta telsizle: “Listeden bir uçak gemisi silin!”" }],
      [0.62, { en: "The Shoho is sunk, the Lexington lost. Japan calls off its invasion of Port Moresby.",
               tr: "Shoho batıyor, Lexington kaybediliyor. Japonya Port Moresby çıkarmasından vazgeçiyor." }]
    ] },

  { s: "noir", d: 12, trans: "cut",
    p: { desk: true, lamp: true, papers: true, figure: true, phone: true },
    cap: { en: "MALINTA TUNNEL, CORREGIDOR · 6 MAY 1942", tr: "MALİNTA TÜNELİ, CORREGİDOR · 6 MAYIS 1942" },
    sub: [
      [0.04, { en: "6 May. After weeks of shelling, Corregidor surrenders. General Wainwright signals Roosevelt.",
               tr: "6 Mayıs. Haftalarca dövülen Corregidor teslim oluyor; Wainwright Roosevelt’e telgraf çekiyor." }],
      [0.46, { en: "WAINWRIGHT: “With broken heart and head bowed in sadness but not in shame…”",
               tr: "WAINWRIGHT: “Kırık bir yürekle, başım hüzünle eğik ama utançla değil…”" }]
    ] },

  { s: "map", d: 11, trans: "wipe",
    p: { region: "east",
         title: { en: "KHARKIV AND KERCH · MAY 1942", tr: "HARKOV VE KERÇ · MAYIS 1942" },
         ink: "axis_1941_12",
         labels: ["kharkiv", "kerch", "sevastopol", "rostov"],
         arrows: [{ from: [37.4, 49.1], to: "kharkiv", side: "soviet" },
                  { from: [37.6, 48.4], to: [37.1, 49.3], side: "axis" },
                  { from: [35.3, 45.1], to: "kerch", side: "axis" }],
         stains: [{ at: [36.9, 49.0], km: 40 }],
         rivers: ["donets", "dnieper", "don"] },
    sub: [
      [0.04, { en: "12 May. Timoshenko strikes at Kharkiv. By the 23rd a German pincer has trapped his armies.",
               tr: "12 Mayıs. Timoşenko Harkov’a yükleniyor; 23 Mayıs’ta Alman kıskacı ordularını kuşatıyor." }],
      [0.5, { en: "8–19 May, at Kerch, Manstein smashes the Crimean Front. The two disasters cost over 400,000 men.",
              tr: "8–19 Mayıs’ta Manstein Kerç’te Kırım Cephesi’ni dağıtıyor. İki felaket 400.000’i aşkın askere mal oluyor." }]
    ] },

  { s: "city", d: 11, trans: "wipe",
    p: { skyMode: "day", crowd: 1 },
    cap: { en: "PRAGUE · 27 MAY 1942", tr: "PRAG · 27 MAYIS 1942" },
    sub: [
      [0.04, { en: "27 May. Czechoslovak parachutists Jozef Gabčík and Jan Kubiš ambush Reinhard Heydrich’s car.",
               tr: "27 Mayıs. Çekoslovak paraşütçüler Gabčík ve Kubiš, Reinhard Heydrich’in arabasını pusuya düşürüyor." }],
      [0.5, { en: "Heydrich, who chaired the Wannsee meeting, dies on 4 June. The reprisals will be terrible.",
              tr: "Wannsee toplantısına başkanlık eden Heydrich 4 Haziran’da ölüyor. Misillemeler korkunç olacak." }]
    ] },

  { s: "air", d: 11, trans: "cut",
    p: { skyMode: "night", kind: "bomber", bombers: 7, flak: true, cityBelow: true },
    cap: { en: "COLOGNE · 30–31 MAY 1942", tr: "KÖLN · 30–31 MAYIS 1942" },
    sub: [
      [0.04, { en: "Night of 30–31 May. Arthur Harris sends 1,047 bombers against Cologne, the first “thousand raid”.",
               tr: "30–31 Mayıs gecesi. Arthur Harris, Köln’e 1.047 bombardıman uçağı gönderiyor; ilk “bin uçak” akını." }],
      [0.5, { en: "Some 470–490 people are killed and about 45,000 lose their homes.",
              tr: "Yaklaşık 470–490 kişi ölüyor, 45.000 kadar kişi evsiz kalıyor." }]
    ] }
] };

F["1942-06"] = { shots: [
  { s: "title", d: 4.5, p: { t: { en: "JUNE 1942", tr: "HAZİRAN 1942" },
    subT: { en: "Four Carriers and a Diary", tr: "Dört Uçak Gemisi ve Bir Günlük" } } },

  { s: "naval", d: 12, trans: "dissolve",
    p: { ships: 3, types: ["carrier", "carrier", "carrier"], skyMode: "day", planes: 5, flash: true, burnIdx: 1 },
    cap: { en: "MIDWAY · 4 JUNE 1942 · 10.20 A.M.", tr: "MİDWAY · 4 HAZİRAN 1942 · 10.20" },
    sub: [
      [0.03, { en: "American codebreakers have read Japan’s plan. On 4 June, Nimitz’s carriers are waiting off Midway.",
               tr: "ABD’li şifre çözücüler Japon planını okumuş. 4 Haziran’da Nimitz’in uçak gemileri Midway açığında pusuda." }],
      [0.5, { en: "Just after 10.20 a.m., dive-bombers set three Japanese carriers ablaze within minutes.",
              tr: "Saat 10.20’yi geçerken pike bombardıman uçakları üç Japon uçak gemisini dakikalar içinde tutuşturuyor." }]
    ] },

  { s: "noir", d: 11, trans: "cut",
    p: { desk: true, lamp: true, wallmap: true, figure: true, phone: true },
    cap: { en: "PEARL HARBOR · JUNE 1942", tr: "PEARL HARBOR · HAZİRAN 1942" },
    sub: [
      [0.04, { en: "The Hiryu is hit that afternoon. Japan loses four fleet carriers; the Americans lose the Yorktown.",
               tr: "Hiryu da öğleden sonra vuruluyor. Japonya dört uçak gemisini, Amerikalılar Yorktown’u kaybediyor." }],
      [0.5, { en: "NIMITZ, in his communiqué: “Pearl Harbor has now been partially avenged.”",
              tr: "NIMITZ, bildirisinde: “Pearl Harbor’ın öcü artık kısmen alınmıştır.”" }]
    ] },

  { s: "noir", d: 11, trans: "iris", look: "dawn",
    p: { desk: true, lamp: true, papers: true, figure: true },
    cap: { en: "AMSTERDAM · 12 JUNE 1942", tr: "AMSTERDAM · 12 HAZİRAN 1942" },
    sub: [
      [0.04, { en: "12 June. Anne Frank turns 13. One of her presents is a red-and-white checked diary.",
               tr: "12 Haziran. Anne Frank 13 yaşında. Hediyelerinden biri kırmızı-beyaz kareli bir günlük." }],
      [0.48, { en: "ANNE FRANK, in her diary: “I hope I will be able to confide everything to you, as I have never been able to confide in anyone…”",
               tr: "ANNE FRANK, günlüğünde: “Umarım sana her şeyi açabileceğim; çünkü bugüne dek hiç kimseye açılamadım…”" }]
    ] },

  { s: "conf", d: 12, trans: "wipe",
    p: { n: 2, room: "office", mood: "tense", flags: ["us", "uk"] },
    cap: { en: "THE WHITE HOUSE · 21 JUNE 1942", tr: "BEYAZ SARAY · 21 HAZİRAN 1942" },
    sub: [
      [0.04, { en: "21 June. Tobruk falls to Rommel; some 33,000 men are captured. Churchill hears it in Washington.",
               tr: "21 Haziran. Tobruk Rommel’e düşüyor, 33.000 kadar asker esir. Churchill haberi Washington’da alıyor." }],
      [0.48, { en: "ROOSEVELT, as Churchill remembered it: “What can we do to help?”",
               tr: "ROOSEVELT, Churchill’in anlatımıyla: “Yardım için ne yapabiliriz?”" }],
      [0.72, { en: "The answer is 300 new Sherman tanks, shipped to Egypt.",
               tr: "Yanıt, Mısır’a gönderilen 300 yeni Sherman tankı olacak." }]
    ] },

  { s: "map", d: 10, trans: "wipe",
    p: { region: "east",
         title: { en: "CASE BLUE · 28 JUNE 1942", tr: "MAVİ HAREKÂTI · 28 HAZİRAN 1942" },
         ink: "axis_1941_12",
         labels: ["voronezh", "stalingrad", "rostov", "maikop", "kursk", "sevastopol"],
         arrows: [["kursk", "voronezh"],
                  { from: "kharkiv", to: "stalingrad", via: [[40.5, 49.3]], side: "axis" },
                  { from: [38.3, 47.6], to: "maikop", via: [[39.8, 46.9]], side: "axis" }],
         rivers: ["don", "volga", "donets"] },
    sub: [
      [0.04, { en: "28 June. Germany opens Case Blue, its great summer offensive in the south.",
               tr: "28 Haziran. Almanya güneyde büyük yaz taarruzunu, Mavi Harekâtı’nı başlatıyor." }],
      [0.5, { en: "The prize is the oil of the Caucasus. Besieged Sevastopol falls in the first days of July.",
              tr: "Hedef Kafkasya petrolü. Kuşatılmış Sivastopol temmuzun ilk günlerinde düşüyor." }]
    ] }
] };

F["1942-07"] = { shots: [
  { s: "title", d: 4.5, p: { t: { en: "JULY 1942", tr: "TEMMUZ 1942" },
    subT: { en: "The Long Summer", tr: "Uzun Yaz" } } },

  { s: "noir", d: 12, trans: "dissolve",
    p: { desk: true, lamp: true, wallmap: true, phone: true, figure: true, smoke: true },
    cap: { en: "THE ADMIRALTY, LONDON · 4 JULY 1942", tr: "AMİRALLİK, LONDRA · 4 TEMMUZ 1942" },
    sub: [
      [0.03, { en: "Convoy PQ 17 is bound for Arkhangelsk. The Admiralty fears the Tirpitz has put to sea.",
               tr: "PQ 17 konvoyu Arhangelsk yolunda. Amirallik, Tirpitz’in denize açıldığından korkuyor." }],
      [0.44, { en: "THE ADMIRALTY, signal of 4 July: “Convoy is to scatter.”",
               tr: "AMİRALLİK, 4 Temmuz tarihli emir: “Konvoy dağılsın.”" }],
      [0.66, { en: "Hunted one by one under the midnight sun, 24 of its 35 merchant ships are sunk.",
               tr: "Gece yarısı güneşinde tek tek avlanan 35 ticaret gemisinden 24’ü batırılıyor." }]
    ] },

  { s: "desert", d: 11, trans: "wipe",
    p: { tanks: 3, guns: true, dust: true, wire: true },
    cap: { en: "EL ALAMEIN · JULY 1942", tr: "EL ALAMEYN · TEMMUZ 1942" },
    sub: [
      [0.04, { en: "1–27 July. At El Alamein, some 100 km from Alexandria, Auchinleck stops Rommel.",
               tr: "1–27 Temmuz. İskenderiye’nin 100 km batısında, El Alameyn’de Auchinleck Rommel’i durduruyor." }],
      [0.5, { en: "Both armies are exhausted. The front freezes between the sea and the Qattara Depression.",
              tr: "İki ordu da tükenmiş. Cephe, deniz ile Kattara Çöküntüsü arasında donup kalıyor." }]
    ] },

  { s: "march", d: 12, trans: "wipe",
    p: { n: 12, mood: "weary", dir: -1, nation: "su" },
    cap: { en: "THE DON STEPPE · 28 JULY 1942", tr: "DON BOZKIRI · 28 TEMMUZ 1942" },
    sub: [
      [0.04, { en: "Rostov has fallen and the Germans race for the Don. Stalin signs Order No. 227.",
               tr: "Rostov düşmüş, Almanlar Don’a koşuyor. Stalin 227 sayılı emri imzalıyor." }],
      [0.44, { en: "ORDER No. 227: “Not a step back!”",
               tr: "227 SAYILI EMİR: “Bir adım bile geri yok!”" }],
      [0.64, { en: "Blocking detachments stand behind the lines; penal units are formed.",
               tr: "Hatların ardına engelleme müfrezeleri konuyor; ceza birlikleri kuruluyor." }]
    ] },

  { s: "train", d: 10, trans: "dissolve",
    p: { grim: true, kind: "freight", dir: 1 },
    cap: { en: "WARSAW · 22 JULY 1942", tr: "VARŞOVA · 22 TEMMUZ 1942" },
    sub: [
      [0.05, { en: "22 July. The Germans begin emptying the Warsaw ghetto. The trains go to Treblinka.",
               tr: "22 Temmuz. Almanlar Varşova gettosunu boşaltmaya başlıyor. Trenler Treblinka’ya gidiyor." }],
      [0.52, { en: "Next day Adam Czerniaków, head of the Jewish Council, takes his own life rather than comply.",
               tr: "Ertesi gün Yahudi Konseyi başkanı Adam Czerniaków, buna ortak olmaktansa canına kıyıyor." }]
    ] },

  { s: "memorial", d: 10, trans: "dissolve",
    p: { candles: 7, stone: true, star: true, inscription: { en: "TREBLINKA", tr: "TREBLİNKA" } },
    sub: [
      [0.05, { en: "By 21 September some 265,000 of the ghetto’s Jews have been deported and murdered.",
               tr: "21 Eylül’e dek gettodaki Yahudilerden yaklaşık 265.000’i sürülüp öldürülüyor." }],
      [0.52, { en: "At Treblinka, some 870,000–925,000 people will be murdered in little more than a year.",
               tr: "Treblinka’da bir yılı biraz aşkın sürede yaklaşık 870.000–925.000 kişi öldürülecek." }]
    ] }
] };

F["1942-08"] = { shots: [
  { s: "title", d: 4.5, p: { t: { en: "AUGUST 1942", tr: "AĞUSTOS 1942" },
    subT: { en: "Firestorm on the Volga", tr: "Volga’da Ateş Fırtınası" } } },

  { s: "jungle", d: 11, trans: "dissolve",
    p: { n: 5, river: true },
    cap: { en: "GUADALCANAL · 7 AUGUST 1942", tr: "GUADALCANAL · 7 AĞUSTOS 1942" },
    sub: [
      [0.04, { en: "7 August. US Marines land on Guadalcanal and Tulagi, America’s first offensive of the Pacific war.",
               tr: "7 Ağustos. Deniz piyadeleri Guadalcanal ve Tulagi’ye çıkıyor; Amerika ilk kez taarruzda." }],
      [0.5, { en: "They seize the unfinished Japanese airfield and name it Henderson Field.",
              tr: "Yapımı süren Japon havaalanını ele geçirip adını Henderson Sahası koyuyorlar." }]
    ] },

  { s: "naval", d: 10, trans: "cut",
    p: { ships: 3, types: ["warship", "warship", "warship"], skyMode: "night", flash: true, burnIdx: 0 },
    cap: { en: "SAVO ISLAND · 9 AUGUST 1942", tr: "SAVO ADASI · 9 AĞUSTOS 1942" },
    sub: [
      [0.04, { en: "Night of 8–9 August. Japanese cruisers surprise the Allied squadron off Savo Island.",
               tr: "8–9 Ağustos gecesi Japon kruvazörleri, Savo açığında Müttefik filosunu gafil avlıyor." }],
      [0.5, { en: "Four Allied heavy cruisers are lost; more than 1,000 sailors die.",
              tr: "Müttefikler dört ağır kruvazör kaybediyor; 1.000’i aşkın denizci ölüyor." }]
    ] },

  { s: "conf", d: 12, trans: "wipe",
    p: { n: 3, room: "palace", mood: "tense", flags: ["uk", "su"] },
    cap: { en: "THE KREMLIN · 12 AUGUST 1942", tr: "KREMLİN · 12 AĞUSTOS 1942" },
    sub: [
      [0.03, { en: "Churchill flies to Moscow with bad news. There will be no second front in Europe in 1942.",
               tr: "Churchill kötü haberle Moskova’ya uçuyor. 1942’de Avrupa’da ikinci cephe olmayacak." }],
      [0.41, { en: "He sketches a crocodile. Strike its soft belly, he explains, in North Africa.",
               tr: "Bir timsah çiziyor; yumuşak karnına, Kuzey Afrika’dan vurulacaktır." }],
      [0.74, { en: "STALIN, as Churchill recorded it: “May God prosper this undertaking.”",
               tr: "STALİN, Churchill’in aktardığına göre: “Tanrı bu girişimi başarılı kılsın.”" }]
    ] },

  { s: "landing", d: 10, trans: "wipe", look: "dawn",
    p: { craft: 4, beach: "shingle", cliff: true, smoke: true, tracers: true },
    cap: { en: "DIEPPE · 19 AUGUST 1942", tr: "DİEPPE · 19 AĞUSTOS 1942" },
    sub: [
      [0.04, { en: "19 August. Nearly 5,000 Canadians and 1,000 British commandos storm Dieppe.",
               tr: "19 Ağustos. Yaklaşık 5.000 Kanadalı ve 1.000 İngiliz komando Dieppe’e saldırıyor." }],
      [0.5, { en: "Within hours some 3,400 Canadians are dead, wounded or captured. The lessons will shape D-Day.",
              tr: "Saatler içinde 3.400 kadar Kanadalı ölü, yaralı ya da esir. Alınan dersler D-Day’e yön verecek." }]
    ] },

  { s: "city", d: 11, trans: "cut",
    p: { skyMode: "red", landmark: "stalingrad", burn: 3, planes: 6, bombs: true },
    cap: { en: "STALINGRAD · 23 AUGUST 1942", tr: "STALİNGRAD · 23 AĞUSTOS 1942" },
    sub: [
      [0.04, { en: "23 August. Hundreds of German bombers set Stalingrad ablaze in a single afternoon.",
               tr: "23 Ağustos. Yüzlerce Alman bombardıman uçağı Stalingrad’ı tek bir öğleden sonrada ateşe veriyor." }],
      [0.5, { en: "Thousands of civilians die. By evening German tanks stand on the Volga north of the city.",
              tr: "Binlerce sivil ölüyor. Akşama doğru Alman tankları şehrin kuzeyinde Volga kıyısına varıyor." }]
    ] }
] };

F["1942-09"] = { shots: [
  { s: "title", d: 4.5, p: { t: { en: "SEPTEMBER 1942", tr: "EYLÜL 1942" },
    subT: { en: "Street by Street", tr: "Sokak Sokak" } } },

  { s: "desert", d: 10, trans: "dissolve",
    p: { night: true, tanks: 3, guns: true, wire: true, dust: true },
    cap: { en: "ALAM HALFA · 31 AUGUST 1942", tr: "ALAM HALFA · 31 AĞUSTOS 1942" },
    sub: [
      [0.04, { en: "30–31 August. At Alam Halfa ridge, Rommel makes his last bid for the Nile.",
               tr: "30–31 Ağustos. Rommel, Alam Halfa sırtında Nil’e ulaşmak için son hamlesini yapıyor." }],
      [0.5, { en: "Montgomery, newly in command, holds the ridge. Within a week Rommel pulls back.",
              tr: "Komutayı yeni devralan Montgomery sırtı tutuyor. Bir hafta içinde Rommel geri çekiliyor." }]
    ] },

  { s: "map", d: 10, trans: "wipe",
    p: { region: "east",
         title: { en: "HIGH TIDE · SEPTEMBER 1942", tr: "EN İLERİ NOKTA · EYLÜL 1942" },
         ink: "axis_1942_11",
         labels: ["stalingrad", "grozny", "novorossiysk", "maikop", "rostov", "voronezh"],
         arrows: [{ from: "rostov", to: [44.0, 48.8], via: [[42.0, 48.5]], side: "axis" },
                  { from: "maikop", to: [44.6, 43.7], via: [[42.5, 44.0]], side: "axis" }],
         rivers: ["volga", "don"] },
    sub: [
      [0.04, { en: "In the Caucasus, German spearheads stall short of the oilfields of Grozny.",
               tr: "Kafkasya’da Alman öncüleri Grozni petrol sahalarına varamadan duraksıyor." }],
      [0.5, { en: "Both dictators now stake their prestige on the city that bears Stalin’s name.",
              tr: "İki diktatör de prestijini artık Stalin’in adını taşıyan şehre bağlıyor." }]
    ] },

  { s: "ruins", d: 11, trans: "wipe",
    p: { skyMode: "dusk", smoke: true, n: 3, landmark: "stalingrad" },
    cap: { en: "STALINGRAD · 13 SEPTEMBER 1942", tr: "STALİNGRAD · 13 EYLÜL 1942" },
    sub: [
      [0.04, { en: "13 September. The German Sixth Army drives into central Stalingrad.",
               tr: "13 Eylül. Alman 6. Ordusu Stalingrad’ın merkezine giriyor." }],
      [0.4, { en: "Rodimtsev’s Guards cross the Volga under fire and hold a strip of riverbank a few hundred metres deep.",
              tr: "Rodimtsev’in muhafızları ateş altında Volga’yı geçip birkaç yüz metrelik bir kıyı şeridini tutuyor." }]
    ] },

  { s: "jungle", d: 11, trans: "cut",
    p: { n: 5, night: true, tracers: true },
    cap: { en: "GUADALCANAL · 12–14 SEPTEMBER 1942", tr: "GUADALCANAL · 12–14 EYLÜL 1942" },
    sub: [
      [0.04, { en: "On Guadalcanal, Japanese troops attack the ridge south of Henderson Field for two nights.",
               tr: "Guadalcanal’da Japon birlikleri iki gece boyunca Henderson Sahası’nın güneyindeki sırta saldırıyor." }],
      [0.5, { en: "Colonel Merritt Edson’s Marines hold. The island becomes a battle of attrition.",
              tr: "Albay Merritt Edson’un deniz piyadeleri direniyor. Ada bir yıpratma savaşına dönüşüyor." }]
    ] },

  { s: "barricade", d: 12, trans: "cut",
    p: { fires: 2, n: 5, ruins: true },
    cap: { en: "STALINGRAD · SEPTEMBER 1942", tr: "STALİNGRAD · EYLÜL 1942" },
    sub: [
      [0.03, { en: "The Germans call it Rattenkrieg, the war of rats. Men fight for single houses, floors, even rooms.",
               tr: "Almanlar buna Rattenkrieg, fare savaşı diyor. Tek tek evler, katlar, hatta odalar için dövüşülüyor." }],
      [0.46, { en: "HANS DOERR, German general, writing in 1955: “The mile, as a measure of distance, was replaced by the yard.”",
               tr: "HANS DOERR, Alman generali, 1955’te: “Mesafe ölçüsü olarak kilometrenin yerini metre aldı.”" }]
    ] }
] };

F["1942-10"] = { shots: [
  { s: "title", d: 4.5, p: { t: { en: "OCTOBER 1942", tr: "EKİM 1942" },
    subT: { en: "The Night of the Guns", tr: "Topların Gecesi" } } },

  { s: "ruins", d: 9, trans: "dissolve",
    p: { skyMode: "dusk", smoke: true, n: 2 },
    cap: { en: "STALINGRAD · 14 OCTOBER 1942", tr: "STALİNGRAD · 14 EKİM 1942" },
    sub: [
      [0.05, { en: "14 October. At Stalingrad, the Germans storm the Tractor Factory.",
               tr: "14 Ekim. Stalingrad’da Almanlar Traktör Fabrikası’na saldırıyor." }],
      [0.5, { en: "They take most of the city, but Chuikov’s men cling to the Volga bank.",
              tr: "Şehrin çoğunu alıyorlar ama Çuykov’un askerleri Volga kıyısına tutunuyor." }]
    ] },

  { s: "noir", d: 11, trans: "wipe",
    p: { desk: true, lamp: true, papers: true, figure: true, wallmap: true },
    cap: { en: "EIGHTH ARMY HQ · 23 OCTOBER 1942", tr: "8. ORDU KARARGÂHI · 23 EKİM 1942" },
    sub: [
      [0.04, { en: "23 October. Montgomery’s message is read to every man of the Eighth Army.",
               tr: "23 Ekim. Montgomery’nin mesajı 8. Ordu’nun her askerine okunuyor." }],
      [0.45, { en: "MONTGOMERY: “We are ready NOW. The battle which is now about to begin will be one of the decisive battles of history.”",
               tr: "MONTGOMERY: “ŞİMDİ hazırız. Şimdi başlamak üzere olan muharebe, tarihin belirleyici muharebelerinden biri olacak.”" }]
    ] },

  { s: "desert", d: 11, trans: "cut",
    p: { night: true, guns: true, tanks: 2, dust: true },
    cap: { en: "EL ALAMEIN · 23 OCTOBER 1942 · 9.40 P.M.", tr: "EL ALAMEYN · 23 EKİM 1942 · 21.40" },
    sub: [
      [0.04, { en: "9.40 p.m. Nearly 900 guns open fire along the front at once.",
               tr: "Saat 21.40. Yaklaşık 900 top aynı anda ateş açıyor." }],
      [0.4, { en: "Behind the barrage, infantry and sappers push into the minefields the Germans call the Devil’s Gardens.",
              tr: "Baraj ateşinin ardından piyade ve istihkâmcılar, Almanların “Şeytan Bahçeleri” dediği mayınlıklara dalıyor." }]
    ] },

  { s: "naval", d: 11, trans: "wipe",
    p: { ships: 3, types: ["carrier", "warship", "warship"], skyMode: "day", planes: 5, flash: true, burnIdx: 0 },
    cap: { en: "SANTA CRUZ ISLANDS · 26 OCTOBER 1942", tr: "SANTA CRUZ ADALARI · 26 EKİM 1942" },
    sub: [
      [0.04, { en: "26 October. As Japan attacks Henderson Field ashore, the carriers clash off the Santa Cruz Islands.",
               tr: "26 Ekim. Japonlar Henderson Sahası’na yüklenirken Santa Cruz açığında uçak gemileri çarpışıyor." }],
      [0.5, { en: "The Hornet is lost. The damaged Enterprise is the last US carrier left in the South Pacific.",
              tr: "Hornet batıyor. Hasarlı Enterprise, Güney Pasifik’te ABD’nin elinde kalan son uçak gemisi." }]
    ] },

  { s: "tanks", d: 11, trans: "cut",
    p: { n: 4, kind: "sherman", dust: true, dir: 1, wrecks: true },
    cap: { en: "EL ALAMEIN · OCTOBER 1942", tr: "EL ALAMEYN · EKİM 1942" },
    sub: [
      [0.04, { en: "For days the armies grind at each other. The Shermans sent from America join the fight.",
               tr: "Ordular günlerce birbirini öğütüyor. Amerika’dan gelen Shermanlar da çarpışmaya giriyor." }],
      [0.5, { en: "Rommel rushes back from sick leave to find too little fuel and too few tanks.",
              tr: "Hastalık izninden dönen Rommel, yakıtın da tankların da yetmediğini görüyor." }]
    ] }
] };

F["1942-11"] = { shots: [
  { s: "title", d: 4.5, p: { t: { en: "NOVEMBER 1942", tr: "KASIM 1942" },
    subT: { en: "The End of the Beginning", tr: "Başlangıcın Sonu" } } },

  { s: "landing", d: 11, trans: "dissolve",
    p: { craft: 4, beach: "sand", night: true },
    cap: { en: "NORTH AFRICA · 8 NOVEMBER 1942", tr: "KUZEY AFRİKA · 8 KASIM 1942" },
    sub: [
      [0.04, { en: "8 November. Operation Torch puts some 100,000 Allied troops ashore in Morocco and Algeria.",
               tr: "8 Kasım. Meşale Harekâtı, Fas ve Cezayir’e yaklaşık 100.000 Müttefik askerini çıkarıyor." }],
      [0.5, { en: "Vichy French forces resist for three days. Hitler answers by occupying the rest of France.",
              tr: "Vichy birlikleri üç gün direniyor. Hitler de Fransa’nın kalanını işgal ederek karşılık veriyor." }]
    ] },

  { s: "radio", d: 11, trans: "wipe",
    p: { mic: true, family: true },
    cap: { en: "MANSION HOUSE, LONDON · 10 NOVEMBER 1942", tr: "MANSİON HOUSE, LONDRA · 10 KASIM 1942" },
    sub: [
      [0.04, { en: "Alamein is won; Rommel is in full retreat. Churchill speaks at the Lord Mayor’s luncheon.",
               tr: "El Alameyn kazanıldı, Rommel çekiliyor. Churchill, Lord Mayor’un öğle yemeğinde konuşuyor." }],
      [0.46, { en: "CHURCHILL: “Now this is not the end. It is not even the beginning of the end. But it is, perhaps, the end of the beginning.”",
               tr: "CHURCHILL: “Şimdi, bu son değildir. Sonun başlangıcı bile değildir. Ama belki de başlangıcın sonudur.”" }]
    ] },

  { s: "noir", d: 11, trans: "dissolve",
    p: { desk: true, lamp: true, papers: true, typewriter: true, blinds: true },
    cap: { en: "ANKARA · 11 NOVEMBER 1942", tr: "ANKARA · 11 KASIM 1942" },
    sub: [
      [0.04, { en: "11 November. Türkiye passes the Capital Tax, a one-off levy, officially against war profiteering.",
               tr: "11 Kasım. Türkiye, resmî gerekçesi savaş vurgunculuğu olan bir defalık Varlık Vergisi’ni çıkarıyor." }],
      [0.5, { en: "Non-Muslims are assessed at many times Muslim rates; defaulters will be sent to labour at Aşkale.",
              tr: "Gayrimüslimlere Müslümanların kat kat üstünde vergi biçiliyor; ödeyemeyenler Aşkale’de çalıştırılacak." }]
    ] },

  { s: "map", d: 11, trans: "wipe",
    p: { region: "east",
         title: { en: "OPERATION URANUS · 19–23 NOVEMBER 1942", tr: "URANÜS HAREKÂTI · 19–23 KASIM 1942" },
         ink: "axis_1942_11",
         labels: ["stalingrad", "kalach", "rostov", "voronezh"],
         arrows: [{ from: [42.3, 50.0], to: "kalach", side: "soviet" },
                  { from: [45.2, 47.9], to: "kalach", via: [[44.2, 48.1]], side: "soviet" }],
         stains: [{ at: "kalach", km: 60 }],
         rivers: ["don", "volga"] },
    sub: [
      [0.04, { en: "19 November. The Red Army strikes the Romanian armies guarding the German flanks at Stalingrad.",
               tr: "19 Kasım. Kızıl Ordu, Stalingrad’daki Alman kanatlarını koruyan Romen ordularına yükleniyor." }],
      [0.5, { en: "On 23 November the pincers meet at Kalach. Between 250,000 and 330,000 Axis soldiers are trapped.",
              tr: "23 Kasım’da kıskaç Kalaç’ta kapanıyor. 250.000 ile 330.000 arası Mihver askeri kuşatma çemberinde." }]
    ] },

  { s: "naval", d: 12, trans: "cut",
    p: { ships: 3, types: ["warship", "warship", "warship"], skyMode: "night", flash: true, burnIdx: 0, sink: true, sinkIdx: 2 },
    cap: { en: "OFF GUADALCANAL · 13–30 NOVEMBER 1942", tr: "GUADALCANAL AÇIKLARI · 13–30 KASIM 1942" },
    sub: [
      [0.04, { en: "13–15 November. Two night battles off Guadalcanal cost Japan two battleships and most of a troop convoy.",
               tr: "13–15 Kasım. Guadalcanal açığındaki iki gece savaşında Japonya iki zırhlı ve bir konvoyun çoğunu yitiriyor." }],
      [0.5, { en: "30 November. At Tassafaronga, Tanaka’s destroyers torpedo four US cruisers and sink one.",
              tr: "30 Kasım. Tassafaronga’da Tanaka’nın muhripleri dört ABD kruvazörünü torpilliyor, birini batırıyor." }]
    ] }
] };

F["1942-12"] = { shots: [
  { s: "title", d: 4.5, p: { t: { en: "DECEMBER 1942", tr: "ARALIK 1942" },
    subT: { en: "The Truth Is Spoken", tr: "Gerçek Dile Geliyor" } } },

  { s: "noir", d: 12, trans: "dissolve",
    p: { desk: true, lamp: true, phone: true, figure: true },
    cap: { en: "CHICAGO · 2 DECEMBER 1942", tr: "CHİCAGO · 2 ARALIK 1942" },
    sub: [
      [0.03, { en: "Under a Chicago stadium, Enrico Fermi’s team achieves the first controlled nuclear chain reaction.",
               tr: "Chicago’da bir stadyumun altında, Fermi’nin ekibi ilk denetimli nükleer zincir tepkimesini başarıyor." }],
      [0.5, { en: "COMPTON, by telephone to Conant: “The Italian navigator has just landed in the new world.”",
              tr: "COMPTON, telefonla Conant’a: “İtalyan denizci az önce yeni dünyaya ayak bastı.”" }]
    ] },

  { s: "map", d: 11, trans: "wipe",
    p: { region: "east",
         title: { en: "WINTER STORM · 12–23 DECEMBER 1942", tr: "KIŞ FIRTINASI · 12–23 ARALIK 1942" },
         ink: "axis_1942_11",
         labels: ["stalingrad", "kalach", "rostov", { at: [43.14, 47.63], t: { en: "KOTELNIKOVO", tr: "KOTELNİKOVO" } }],
         arrows: [{ from: [43.14, 47.63], to: [43.9, 48.25], side: "axis" },
                  { from: [40.4, 50.1], to: [41.3, 48.3], side: "soviet" }],
         stains: [{ at: [44.1, 48.75], km: 40 }],
         rivers: ["don", "volga"] },
    sub: [
      [0.04, { en: "12 December. Manstein sends Hoth’s panzers to break through to Paulus in Stalingrad.",
               tr: "12 Aralık. Manstein, Paulus’a ulaşsın diye Hoth’un tanklarını yola çıkarıyor." }],
      [0.5, { en: "They come within about 50 km. Paulus does not break out; a new Soviet blow forces them back.",
              tr: "Çembere 50 km kadar yaklaşıyorlar. Paulus çıkış yapmıyor; yeni bir Sovyet darbesi onları geri itiyor." }]
    ] },

  { s: "winter", d: 11, trans: "cut",
    p: { n: 6, rifles: true, blizzard: true, dir: -1, fires: 1, nation: "de" },
    cap: { en: "THE STALINGRAD POCKET · CHRISTMAS 1942", tr: "STALİNGRAD ÇEMBERİ · NOEL 1942" },
    sub: [
      [0.04, { en: "In the pocket, rations shrink week by week. The airlift brings a fraction of what is needed.",
               tr: "Çemberde tayınlar her hafta azalıyor. Hava köprüsü gerekenin ancak küçük bir kısmını getiriyor." }],
      [0.5, { en: "Frost and hunger now kill as surely as the guns.",
              tr: "Artık ayaz ve açlık da silahlar kadar öldürüyor." }]
    ] },

  { s: "conf", d: 12, trans: "dissolve",
    p: { n: 6, room: "palace", mood: "formal", standing: true },
    cap: { en: "HOUSE OF COMMONS · 17 DECEMBER 1942", tr: "AVAM KAMARASI · 17 ARALIK 1942" },
    sub: [
      [0.04, { en: "17 December. Eleven Allied governments and the Free French denounce the murder of Europe’s Jews.",
               tr: "17 Aralık. On bir Müttefik hükümeti ve Özgür Fransızlar, Avrupa Yahudilerinin katlini kınıyor." }],
      [0.46, { en: "EDEN, reading the declaration: “…this bestial policy of cold-blooded extermination.”",
               tr: "EDEN, bildiriyi okurken: “…bu canavarca, soğukkanlı imha politikası…”" }],
      [0.74, { en: "The House rises and stands in silence.",
               tr: "Meclis ayağa kalkıp sessizce saygı duruşunda bulunuyor." }]
    ] },

  { s: "memorial", d: 10, trans: "dissolve",
    p: { candles: 9, stone: true, star: true, inscription: { en: "17 · XII · 1942", tr: "17 · XII · 1942" } },
    sub: [
      [0.05, { en: "The declaration promises retribution. It offers no plan of rescue.",
               tr: "Bildiri suçlulara hesap sorulacağını vaat ediyor; ama bir kurtarma planı sunmuyor." }],
      [0.52, { en: "1942 is the deadliest year of the Holocaust.",
               tr: "1942, Holokost’un en ölümcül yılı oluyor." }]
    ] }
] };

})(window.WW2FILMS);
