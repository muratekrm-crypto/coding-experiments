/* THE SECOND WORLD WAR, MONTH BY MONTH: films for 1943.
   Twelve silent, subtitled films (SPEC 9.3). Each film is a title card and
   four to six scene shots; subtitles carry dated narration and documented
   speech with speaker labels (SPEC 9.4). Quoted words are documented wording,
   trimmed only with an ellipsis; recollections are labelled as such. */
window.WW2FILMS = window.WW2FILMS || {};
(function (F) {

F["1943-01"] = { shots: [
  { s: "title", d: 4.5, p: { t: { en: "JANUARY 1943", tr: "OCAK 1943" },
    subT: { en: "Unconditional", tr: "Kayıtsız Şartsız" } } },

  { s: "conf", d: 12, trans: "dissolve",
    p: { n: 4, room: "palace", mood: "formal", flags: ["us", "uk"] },
    cap: { en: "ANFA, CASABLANCA · 14–24 JANUARY 1943", tr: "ANFA, KAZABLANKA · 14–24 OCAK 1943" },
    sub: [
      [0.03, { en: "14–24 January. Roosevelt and Churchill meet at Casablanca. Stalin, with Stalingrad to finish, stays away.",
               tr: "14–24 Ocak. Roosevelt ve Churchill Kazablanka’da buluşuyor. Stalingrad’la uğraşan Stalin gelmiyor." }],
      [0.48, { en: "ROOSEVELT, to reporters: “…unconditional surrender…”",
               tr: "ROOSEVELT, gazetecilere: “…kayıtsız şartsız teslim…”" }],
      [0.7, { en: "The Allies will accept nothing less from Germany, Italy and Japan.",
              tr: "Müttefikler Almanya, İtalya ve Japonya’dan daha azına razı olmayacak." }]
    ] },

  { s: "winter", d: 11, trans: "wipe",
    p: { n: 8, rifles: true, dir: 1, forest: true },
    cap: { en: "LAKE LADOGA · 18 JANUARY 1943", tr: "LADOGA GÖLÜ · 18 OCAK 1943" },
    sub: [
      [0.04, { en: "18 January. Soviet troops break the siege ring of Leningrad along the shore of Lake Ladoga.",
               tr: "18 Ocak. Sovyet birlikleri Ladoga Gölü kıyısında Leningrad kuşatmasını yarıyor." }],
      [0.5, { en: "The corridor is only 8–11 km wide, but by 7 February trains reach the city again.",
              tr: "Koridor yalnızca 8–11 km genişliğinde; ama 7 Şubat’ta trenler yeniden şehre ulaşıyor." }]
    ] },

  { s: "map", d: 10, trans: "wipe",
    p: { region: "turkey",
         title: { en: "THE ADANA MEETING · 30–31 JANUARY 1943", tr: "ADANA GÖRÜŞMESİ · 30–31 OCAK 1943" },
         labels: ["yenice", "adana", "mersin", "ankara", "istanbul", "cyprus"],
         countries: ["turkiye", "syria"],
         seas: true },
    sub: [
      [0.05, { en: "Churchill flies on from Casablanca and Cairo to meet Türkiye’s President İnönü near Adana.",
               tr: "Churchill, Kazablanka ve Kahire’nin ardından İnönü’yle görüşmek için Adana’ya uçuyor." }],
      [0.52, { en: "Bound to Britain by a 1939 treaty, Türkiye has stayed non-belligerent.",
               tr: "1939’da İngiltere’yle ittifak kuran Türkiye, savaş dışı kalmayı sürdürüyor." }]
    ] },

  { s: "conf", d: 11, trans: "dissolve",
    p: { n: 4, room: "train", mood: "formal", flags: ["tr", "uk"] },
    cap: { en: "YENICE STATION, NEAR ADANA · 30 JANUARY 1943", tr: "YENİCE İSTASYONU, ADANA YAKINI · 30 OCAK 1943" },
    sub: [
      [0.04, { en: "In a railway car at Yenice, Churchill urges İnönü to bring Türkiye into the war.",
               tr: "Yenice’de bir tren vagonunda Churchill, İnönü’den Türkiye’yi savaşa sokmasını ısrarla istiyor." }],
      [0.5, { en: "İnönü, wary of Soviet aims and his army’s weakness, asks for arms first and makes no commitment.",
              tr: "Sovyet emellerinden ve ordusunun eksiklerinden kaygılı İnönü önce silah istiyor, hiçbir taahhütte bulunmuyor." }]
    ] },

  { s: "ruins", d: 11, trans: "wipe",
    p: { skyMode: "dawn", snow: true, smoke: true, n: 3, landmark: "stalingrad" },
    cap: { en: "STALINGRAD · 31 JANUARY 1943", tr: "STALİNGRAD · 31 OCAK 1943" },
    sub: [
      [0.04, { en: "On 30 January Hitler makes Paulus a field marshal. No German field marshal has ever surrendered.",
               tr: "30 Ocak’ta Hitler, Paulus’u mareşal yapıyor. Teslim olmuş tek bir Alman mareşali yok." }],
      [0.5, { en: "Next morning Paulus surrenders in the cellar of a ruined department store.",
              tr: "Ertesi sabah Paulus, yıkık bir mağazanın bodrumunda teslim oluyor." }]
    ] }
] };

F["1943-02"] = { shots: [
  { s: "title", d: 4.5, p: { t: { en: "FEBRUARY 1943", tr: "ŞUBAT 1943" },
    subT: { en: "After Stalingrad", tr: "Stalingrad’dan Sonra" } } },

  { s: "march", d: 11, trans: "dissolve",
    p: { n: 16, mood: "prisoners", snow: true, dir: 1 },
    cap: { en: "STALINGRAD · 2 FEBRUARY 1943", tr: "STALİNGRAD · 2 ŞUBAT 1943" },
    sub: [
      [0.04, { en: "2 February. The last Germans in Stalingrad surrender. Some 91,000 men march into captivity.",
               tr: "2 Şubat. Stalingrad’daki son Alman birlikleri teslim oluyor. 91.000 kadar asker esir düşüyor." }],
      [0.5, { en: "Only about 5,000–6,000 of them will ever see home again.",
              tr: "Bunlardan ancak 5.000–6.000 kadarı yurduna dönebilecek." }]
    ] },

  { s: "radio", d: 11, trans: "wipe",
    p: { mic: true, family: true, dial: true },
    cap: { en: "BERLIN SPORTPALAST · 18 FEBRUARY 1943", tr: "BERLİN SPORTPALAST · 18 ŞUBAT 1943" },
    sub: [
      [0.04, { en: "18 February. Goebbels addresses a hand-picked crowd; the speech is broadcast across the Reich.",
               tr: "18 Şubat. Goebbels özenle seçilmiş bir kalabalığa sesleniyor; konuşma bütün Reich’ta yayınlanıyor." }],
      [0.5, { en: "GOEBBELS: “Do you want total war?”",
              tr: "GOEBBELS: “Topyekûn savaş istiyor musunuz?”" }],
      [0.74, { en: "The hall roars back its answer.",
               tr: "Salon gürleyerek yanıt veriyor." }]
    ] },

  { s: "tanks", d: 11, trans: "wipe",
    p: { n: 4, kind: "panzer", dust: true, dir: -1, wrecks: true },
    cap: { en: "KASSERINE PASS, TUNISIA · 19–24 FEBRUARY 1943", tr: "KASSERİN GEÇİDİ, TUNUS · 19–24 ŞUBAT 1943" },
    sub: [
      [0.04, { en: "In Tunisia, Rommel strikes the inexperienced Americans and breaks through the Kasserine Pass.",
               tr: "Tunus’ta Rommel deneyimsiz Amerikalılara saldırıp Kasserin Geçidi’ni yarıyor." }],
      [0.5, { en: "The line holds at Thala. The US Army learns fast; in March, Patton takes over II Corps.",
              tr: "Hat Thala’da tutunuyor. ABD Ordusu çabuk öğreniyor; martta II. Kolordu’yu Patton devralıyor." }]
    ] },

  { s: "noir", d: 12, trans: "iris", look: "day",
    p: { blinds: true, figure: "woman" },
    cap: { en: "MUNICH · 22 FEBRUARY 1943", tr: "MÜNİH · 22 ŞUBAT 1943" },
    sub: [
      [0.03, { en: "18 February. Hans and Sophie Scholl scatter White Rose leaflets at Munich University and are arrested.",
               tr: "18 Şubat. Hans ve Sophie Scholl, Münih Üniversitesinde Beyaz Gül bildirilerini saçıyor ve tutuklanıyor." }],
      [0.5, { en: "SOPHIE SCHOLL, as her cellmate recalled: “Such a fine, sunny day, and I have to go…”",
              tr: "SOPHIE SCHOLL, hücre arkadaşının anlatımıyla: “Böyle güzel, güneşli bir gün ve ben gitmek zorundayım…”" }]
    ] },

  { s: "memorial", d: 10, trans: "dissolve",
    p: { candles: 3, names: ["Sophie Scholl", "Hans Scholl", "Christoph Probst"], wreath: true, stone: true },
    sub: [
      [0.05, { en: "Condemned by the People’s Court on 22 February, the three are executed that afternoon.",
               tr: "22 Şubat’ta Halk Mahkemesi’nce ölüme mahkûm edilen üçü, aynı öğleden sonra idam ediliyor." }],
      [0.52, { en: "Sophie was 21. Their last leaflet reaches Britain; the RAF will drop it over Germany.",
               tr: "Sophie 21 yaşındaydı. Son bildirileri İngiltere’ye ulaşıyor; RAF onu Almanya üzerine atacak." }]
    ] }
] };

F["1943-03"] = { shots: [
  { s: "title", d: 4.5, p: { t: { en: "MARCH 1943", tr: "MART 1943" },
    subT: { en: "The Convoy Crisis", tr: "Konvoy Buhranı" } } },

  { s: "map", d: 12, trans: "dissolve",
    p: { region: "east",
         title: { en: "MANSTEIN’S COUNTERSTROKE · MARCH 1943", tr: "MANSTEIN’IN KARŞI DARBESİ · MART 1943" },
         labels: ["kharkiv", "belgorod", "kursk", "orel", "dnipro"],
         front: [[36.4, 52.6], [35.3, 52.3], [34.5, 52.1], [34.4, 51.2], [34.8, 50.5], [35.2, 49.8],
                 [35.4, 49.2], [35.8, 48.4], [37.2, 48.0], [38.8, 48.0], [38.9, 47.3]],
         frontTo: [[36.4, 52.6], [35.3, 52.3], [34.5, 52.1], [34.7, 51.6], [35.3, 51.2], [36.0, 50.8],
                   [36.6, 50.6], [36.8, 50.0], [37.3, 49.2], [38.8, 48.0], [38.9, 47.3]],
         arrows: [{ from: [35.6, 48.8], to: "kharkiv", side: "axis" },
                  { from: "kharkiv", to: "belgorod", side: "axis" }],
         rivers: ["donets", "dnieper"] },
    sub: [
      [0.04, { en: "Manstein counter-attacks. The SS Panzer Corps retakes Kharkiv on 14–15 March and Belgorod on the 18th.",
               tr: "Manstein karşı taarruzda. SS Zırhlı Kolordusu 14–15 Mart’ta Harkov’u, 18 Mart’ta Belgorod’u geri alıyor." }],
      [0.5, { en: "Then the spring thaw halts both armies. A great bulge is left in the line around Kursk.",
              tr: "Sonra bahar çamuru iki orduyu da durduruyor. Cephede Kursk çevresinde büyük bir çıkıntı kalıyor." }]
    ] },

  { s: "naval", d: 11, trans: "wipe",
    p: { ships: 5, types: ["cargo", "cargo", "uboat", "cargo", "warship"], skyMode: "night", convoy: true, sink: true, sinkIdx: 1, flash: true },
    cap: { en: "NORTH ATLANTIC · 16–20 MARCH 1943", tr: "KUZEY ATLANTİK · 16–20 MART 1943" },
    sub: [
      [0.04, { en: "16–20 March. Some 40 U-boats fall on convoys HX 229 and SC 122; 22 merchant ships are sunk.",
               tr: "16–20 Mart. 40 kadar denizaltı HX 229 ve SC 122 konvoylarına saldırıyor; 22 ticaret gemisi batıyor." }],
      [0.5, { en: "Only one U-boat is lost. The Admiralty fears the convoy system itself is failing.",
              tr: "Yalnızca bir denizaltı kayıp. Amirallik, konvoy sisteminin çökmekte olduğundan korkuyor." }]
    ] },

  { s: "noir", d: 10, trans: "cut",
    p: { desk: true, lamp: true, wallmap: true, figure: true, smoke: true },
    cap: { en: "LONDON · MARCH 1943", tr: "LONDRA · MART 1943" },
    sub: [
      [0.04, { en: "CHURCHILL, writing in 1949: “The only thing that ever really frightened me during the war was the U-boat peril.”",
               tr: "CHURCHILL, 1949’da yazdığı anılarında: “Savaş boyunca beni gerçekten korkutan tek şey denizaltı tehlikesiydi.”" }],
      [0.55, { en: "By May, new escorts, long-range aircraft and broken codes will turn the tide.",
               tr: "Mayısta yeni refakatçiler, uzun menzilli uçaklar ve çözülen şifreler dengeyi değiştirecek." }]
    ] },

  { s: "train", d: 10, trans: "dissolve",
    p: { grim: true, kind: "freight", dir: 1 },
    cap: { en: "SALONIKA · 15 MARCH 1943", tr: "SELANİK · 15 MART 1943" },
    sub: [
      [0.05, { en: "15 March. The first deportation train leaves Salonika for Auschwitz.",
               tr: "15 Mart. İlk sürgün treni Selanik’ten Auschwitz’e yola çıkıyor." }],
      [0.5, { en: "By August some 45,000 people, most of the city’s Jews, have been deported.",
              tr: "Ağustosa dek şehrin Yahudilerinin çoğu, yaklaşık 45.000 kişi, sürülüyor." }]
    ] },

  { s: "memorial", d: 10, trans: "dissolve",
    p: { candles: 7, stone: true, star: true, inscription: { en: "SALONIKA · 1943", tr: "SELANİK · 1943" } },
    sub: [
      [0.05, { en: "For 450 years Salonika was a great Sephardic city, its Jews speaking Ladino.",
               tr: "Selanik 450 yıl boyunca Ladino konuşan Sefarad Yahudilerinin büyük şehriydi." }],
      [0.52, { en: "Almost all of those deported are murdered at Auschwitz-Birkenau.",
               tr: "Sürülenlerin neredeyse tamamı Auschwitz-Birkenau’da öldürülüyor." }]
    ] }
] };

F["1943-04"] = { shots: [
  { s: "title", d: 4.5, p: { t: { en: "APRIL 1943", tr: "NİSAN 1943" },
    subT: { en: "The Ghetto Fights", tr: "Getto Direniyor" } } },

  { s: "map", d: 10, trans: "dissolve",
    p: { region: "med",
         title: { en: "TUNISIA · APRIL 1943", tr: "TUNUS · NİSAN 1943" },
         labels: ["tunis", "bizerte", "kasserine", { at: [10.76, 34.74], t: { en: "SFAX", tr: "SFAKS" } }],
         arrows: [{ from: [10.1, 33.9], to: [10.4, 36.1], side: "allied" },
                  { from: [8.4, 35.5], to: [9.6, 36.6], side: "allied" }],
         seas: true },
    sub: [
      [0.04, { en: "6 April. The Eighth Army breaks the Axis line at Wadi Akarit and drives north.",
               tr: "6 Nisan. 8. Ordu, Vadi Akarit’te Mihver hattını yarıp kuzeye ilerliyor." }],
      [0.5, { en: "British and American armies squeeze the Axis into the northeast corner of Tunisia.",
              tr: "İngiliz ve Amerikan orduları Mihver’i Tunus’un kuzeydoğu ucuna sıkıştırıyor." }]
    ] },

  { s: "radio", d: 12, trans: "wipe",
    p: { dial: true, family: true },
    cap: { en: "BERLIN RADIO · 13 APRIL 1943", tr: "BERLİN RADYOSU · 13 NİSAN 1943" },
    sub: [
      [0.03, { en: "13 April. Berlin radio announces mass graves of Polish officers in the Katyn forest.",
               tr: "13 Nisan. Berlin radyosu Katyn ormanında Polonyalı subayların toplu mezarlarını duyuruyor." }],
      [0.45, { en: "The NKVD had shot some 22,000 Poles in 1940. Moscow blames Berlin and breaks with Poland’s exiled government.",
               tr: "NKVD 1940’ta 22.000 kadar Polonyalıyı vurmuştu. Moskova Almanları suçlayıp sürgün hükümetiyle bağı koparıyor." }]
    ] },

  { s: "air", d: 11, trans: "wipe",
    p: { skyMode: "day", kind: "g4m", fighters: 5, bombers: 1, tracers: true, fall: true, chutes: false },
    cap: { en: "BOUGAINVILLE · 18 APRIL 1943", tr: "BOUGAINVILLE · 18 NİSAN 1943" },
    sub: [
      [0.04, { en: "Codebreakers read Admiral Yamamoto’s travel plans. On 18 April, US fighters wait over Bougainville.",
               tr: "Şifreler çözülmüş; Amiral Yamamoto’nun güzergâhı biliniyor. 18 Nisan’da ABD avcıları pusuda." }],
      [0.5, { en: "His bomber is shot down into the jungle. Japan loses the architect of Pearl Harbor.",
              tr: "Uçağı ormana düşürülüyor. Japonya, Pearl Harbor baskınının mimarını yitiriyor." }]
    ] },

  { s: "barricade", d: 12, trans: "cut",
    p: { fires: 2, n: 5, ruins: true },
    cap: { en: "WARSAW GHETTO · 19 APRIL 1943", tr: "VARŞOVA GETTOSU · 19 NİSAN 1943" },
    sub: [
      [0.03, { en: "19 April, the eve of Passover. The SS come to deport the ghetto’s last Jews and are met with gunfire.",
               tr: "19 Nisan, Hamursuz Bayramı arifesi. Son Yahudileri sürmeye gelen SS, gettoda kurşunla karşılanıyor." }],
      [0.46, { en: "ANIELEWICZ, in his last letter, 23 April: “The dream of my life has risen to become fact… Jewish armed resistance and revenge are facts.”",
               tr: "ANIELEWICZ, son mektubunda, 23 Nisan: “Hayatımın düşü gerçeğe dönüştü… Yahudi silahlı direnişi ve intikamı artık birer gerçek.”" }]
    ] },

  { s: "memorial", d: 11, trans: "dissolve",
    p: { candles: 7, stone: true, star: true, inscription: { en: "19 · IV · 1943", tr: "19 · IV · 1943" } },
    sub: [
      [0.05, { en: "The same day, an Anglo-American refugee conference opens in Bermuda. It will achieve almost nothing.",
               tr: "Aynı gün Bermuda’da İngiliz-Amerikan mülteci konferansı açılıyor. Neredeyse hiçbir sonuç vermeyecek." }],
      [0.52, { en: "The fighting lasts almost four weeks. Anielewicz dies on 8 May in the bunker at Miła 18.",
               tr: "Çarpışmalar dört hafta kadar sürüyor. Anielewicz 8 Mayıs’ta Miła 18’deki sığınakta ölüyor." }]
    ] }
] };

F["1943-05"] = { shots: [
  { s: "title", d: 4.5, p: { t: { en: "MAY 1943", tr: "MAYIS 1943" },
    subT: { en: "Black May", tr: "Kara Mayıs" } } },

  { s: "map", d: 11, trans: "dissolve",
    p: { region: "med",
         title: { en: "TUNISIA · 7–13 MAY 1943", tr: "TUNUS · 7–13 MAYIS 1943" },
         labels: ["tunis", "bizerte", "malta", { at: [10.95, 36.95], t: { en: "CAPE BON", tr: "BON BURNU" } }],
         arrows: [{ from: [9.3, 36.5], to: "tunis", side: "allied" },
                  { from: [9.3, 37.05], to: "bizerte", side: "allied" }],
         seas: true },
    sub: [
      [0.04, { en: "7 May. British troops enter Tunis, Americans Bizerte. The Axis armies are cornered on Cape Bon.",
               tr: "7 Mayıs’ta İngilizler Tunus’a, Amerikalılar Bizerte’ye giriyor; Mihver Bon Burnu’nda kıstırılıyor." }],
      [0.5, { en: "Some 230,000–250,000 Axis soldiers surrender. The Germans will call it “Tunisgrad”.",
              tr: "230.000–250.000 kadar Mihver askeri teslim oluyor. Almanlar buna “Tunisgrad” diyecek." }]
    ] },

  { s: "noir", d: 11, trans: "cut",
    p: { desk: true, lamp: true, typewriter: true, figure: "uk", papers: true },
    cap: { en: "TUNISIA · 13 MAY 1943", tr: "TUNUS · 13 MAYIS 1943" },
    sub: [
      [0.04, { en: "ALEXANDER, signal to Churchill: “Sir, it is my duty to report that the Tunisian campaign is over…”",
               tr: "ALEXANDER, Churchill’e telgrafla: “Efendim, Tunus seferinin sona erdiğini bildirmek görevimdir…”" }],
      [0.46, { en: "ALEXANDER: “…We are masters of the North African shores.”",
               tr: "ALEXANDER: “…Kuzey Afrika kıyılarının hâkimiyiz.”" }],
      [0.74, { en: "The Mediterranean route is open again. Sicily is next.",
               tr: "Akdeniz yolu yeniden açık. Sırada Sicilya var." }]
    ] },

  { s: "air", d: 11, trans: "wipe",
    p: { skyMode: "night", kind: "lancaster", bombers: 3, flak: true, tracers: true },
    cap: { en: "THE RUHR DAMS · 16–17 MAY 1943", tr: "RUHR BARAJLARI · 16–17 MAYIS 1943" },
    sub: [
      [0.04, { en: "Night of 16–17 May. Nineteen Lancasters of 617 Squadron attack the Ruhr dams at low level.",
               tr: "16–17 Mayıs gecesi. 617. Filo’nun 19 Lancaster’ı Ruhr barajlarına alçaktan saldırıyor." }],
      [0.48, { en: "The Möhne and Eder dams break. Some 1,300–1,600 people drown, many of them Soviet forced labourers.",
              tr: "Möhne ve Eder barajları yıkılıyor. Aralarında çok sayıda Sovyet zorunlu işçi olan 1.300–1.600 kişi boğuluyor." }]
    ] },

  { s: "naval", d: 11, trans: "wipe",
    p: { ships: 4, types: ["uboat", "warship", "cargo", "cargo"], skyMode: "day", planes: 2, convoy: true, sink: true, sinkIdx: 0 },
    cap: { en: "NORTH ATLANTIC · MAY 1943", tr: "KUZEY ATLANTİK · MAYIS 1943" },
    sub: [
      [0.04, { en: "Escort groups, long-range aircraft and decoded signals turn the hunters into the hunted.",
               tr: "Refakat grupları, uzun menzilli uçaklar ve çözülen telsiz mesajları avcıları av yapıyor." }],
      [0.5, { en: "In May alone 41 U-boats are lost. On the 24th Dönitz withdraws from the North Atlantic.",
              tr: "Yalnızca mayısta 41 denizaltı kaybediliyor. 24 Mayıs’ta Dönitz Kuzey Atlantik’ten çekiliyor." }]
    ] },

  { s: "conf", d: 10, trans: "dissolve",
    p: { n: 4, room: "office", mood: "formal", flags: ["us", "uk"] },
    cap: { en: "WASHINGTON · 12–25 MAY 1943", tr: "WASHINGTON · 12–25 MAYIS 1943" },
    sub: [
      [0.05, { en: "12–25 May. At the Trident conference in Washington, Roosevelt and Churchill set a date.",
               tr: "12–25 Mayıs. Washington’da Trident Konferansı’nda Roosevelt ve Churchill tarih belirliyor." }],
      [0.52, { en: "The invasion of France is fixed for May 1944.",
               tr: "Fransa çıkarması Mayıs 1944’e bağlanıyor." }]
    ] }
] };

F["1943-06"] = { shots: [
  { s: "title", d: 4.5, p: { t: { en: "JUNE 1943", tr: "HAZİRAN 1943" },
    subT: { en: "The Calm Before Kursk", tr: "Kursk’tan Önceki Sessizlik" } } },

  { s: "noir", d: 11, trans: "dissolve",
    p: { desk: true, lamp: true, wallmap: true, figure: true, papers: true, smoke: true },
    cap: { en: "LONDON · 10 JUNE 1943", tr: "LONDRA · 10 HAZİRAN 1943" },
    sub: [
      [0.04, { en: "10 June. The Pointblank directive puts Germany’s fighter force first on the bombers’ target list.",
               tr: "10 Haziran. Pointblank yönergesi, bombardıman taarruzunda Alman avcı gücünü ilk hedef yapıyor." }],
      [0.5, { en: "THE CASABLANCA DIRECTIVE, restated in June: “…the progressive destruction and dislocation of the German military, industrial and economic system…”",
              tr: "KAZABLANKA YÖNERGESİ, haziranda yinelenen: “…Alman askerî, sanayi ve ekonomik sisteminin giderek yıkılması ve altüst edilmesi…”" }]
    ] },

  { s: "air", d: 10, trans: "wipe",
    p: { skyMode: "day", kind: "b17", bombers: 7, fighters: 3, contrails: true, flak: true, tracers: true },
    cap: { en: "HÜLS, THE RUHR · 22 JUNE 1943", tr: "HÜLS, RUHR · 22 HAZİRAN 1943" },
    sub: [
      [0.04, { en: "By day the Americans fly in tight formations; by night the RAF pounds the Ruhr.",
               tr: "Gündüz Amerikalılar sıkı düzende uçuyor; geceleri RAF Ruhr’u dövüyor." }],
      [0.5, { en: "22 June. B-17s strike the synthetic rubber plant at Hüls, their first big raid on the Ruhr.",
              tr: "22 Haziran. B-17’ler Hüls’teki sentetik kauçuk fabrikasını vuruyor; Ruhr’a ilk büyük gündüz akını." }]
    ] },

  { s: "map", d: 11, trans: "wipe",
    p: { region: "east",
         title: { en: "THE KURSK SALIENT · JUNE 1943", tr: "KURSK ÇIKINTISI · HAZİRAN 1943" },
         labels: ["kursk", "orel", "belgorod", "kharkiv", "prokhorovka"],
         front: [[34.3, 53.9], [37.0, 53.0], [36.5, 52.4], [34.5, 52.15], [34.7, 51.6], [35.3, 51.2],
                 [35.4, 50.8], [36.6, 50.6], [36.8, 50.0], [37.3, 49.2], [38.8, 48.0]],
         rivers: ["donets", "dnieper"] },
    sub: [
      [0.04, { en: "Around the Kursk bulge the Red Army digs in, belt after belt of trenches, mines and anti-tank guns.",
               tr: "Kursk çıkıntısında Kızıl Ordu kat kat siper, mayın ve tanksavar mevziiyle toprağa gömülüyor." }],
      [0.5, { en: "Some 300,000 civilians help dig. Hitler delays his attack again and again, waiting for new tanks.",
              tr: "300.000 kadar sivil de kazıya katılıyor. Hitler, yeni tankları beklerken taarruzu tekrar tekrar erteliyor." }]
    ] },

  { s: "tanks", d: 11, trans: "cut",
    p: { n: 4, kind: "t34", dust: true, dir: 1, infantry: true },
    cap: { en: "KURSK · JUNE 1943", tr: "KURSK · HAZİRAN 1943" },
    sub: [
      [0.04, { en: "Warned by intelligence, Soviet commanders choose to absorb the blow first, then strike back.",
               tr: "İstihbaratla uyarılan Sovyet komutanları, önce darbeyi karşılayıp sonra karşılık vermeyi seçiyor." }],
      [0.5, { en: "Behind the salient a whole reserve front waits, ready for the counterstroke.",
              tr: "Çıkıntının gerisinde, karşı darbe için bütün bir yedek cephe bekliyor." }]
    ] },

  { s: "landing", d: 10, trans: "wipe",
    p: { craft: 4, beach: "sand", jungle: true, smoke: true },
    cap: { en: "RENDOVA, NEW GEORGIA · 30 JUNE 1943", tr: "RENDOVA, YENİ GEORGIA · 30 HAZİRAN 1943" },
    sub: [
      [0.05, { en: "30 June. American troops land on Rendova in the New Georgia islands.",
               tr: "30 Haziran. Amerikan birlikleri Yeni Georgia adalarında Rendova’ya çıkıyor." }],
      [0.5, { en: "Operation Cartwheel begins. The great Japanese base at Rabaul will be cut off rather than stormed.",
              tr: "Cartwheel Harekâtı başlıyor. Rabaul’daki büyük Japon üssüne saldırılmayacak, üs yalıtılacak." }]
    ] }
] };

F["1943-07"] = { shots: [
  { s: "title", d: 4.5, p: { t: { en: "JULY 1943", tr: "TEMMUZ 1943" },
    subT: { en: "Steel, Sea and Fire", tr: "Çelik, Deniz ve Ateş" } } },

  { s: "map", d: 11, trans: "dissolve",
    p: { region: "east",
         title: { en: "OPERATION CITADEL · 5 JULY 1943", tr: "KALE HAREKÂTI · 5 TEMMUZ 1943" },
         labels: ["kursk", "orel", "belgorod", "prokhorovka"],
         front: [[34.3, 53.9], [37.0, 53.0], [36.5, 52.4], [34.5, 52.15], [34.7, 51.6], [35.3, 51.2],
                 [35.4, 50.8], [36.6, 50.6], [36.8, 50.0], [37.3, 49.2], [38.8, 48.0]],
         arrows: [{ from: "orel", to: "kursk", via: [[36.3, 52.4]], side: "axis" },
                  { from: "belgorod", to: "kursk", via: [[36.5, 51.0]], side: "axis" }],
         rivers: ["donets"] },
    sub: [
      [0.04, { en: "5 July. Germany attacks both flanks of the Kursk salient. The Soviet defences are waiting.",
               tr: "5 Temmuz. Almanya, Kursk çıkıntısının iki yanına saldırıyor. Sovyet savunması hazır bekliyor." }],
      [0.5, { en: "In the north the attack stalls within days. In the south the SS panzers push on toward Prokhorovka.",
              tr: "Kuzeyde saldırı birkaç günde tıkanıyor. Güneyde SS tankları Prohorovka’ya doğru ilerliyor." }]
    ] },

  { s: "tanks", d: 12, trans: "cut",
    p: { n: 5, kind: "mixed", dust: true, wrecks: true, dir: 1 },
    cap: { en: "PROKHOROVKA · 12 JULY 1943", tr: "PROHOROVKA · 12 TEMMUZ 1943" },
    sub: [
      [0.03, { en: "12 July. Near Prokhorovka, a Soviet tank army charges the SS Panzer Corps head-on.",
               tr: "12 Temmuz. Prohorovka yakınında bir Sovyet tank ordusu SS Zırhlı Kolordusu’na cepheden yükleniyor." }],
      [0.45, { en: "Hailed as history’s greatest tank battle, it was smaller than the legend and far costlier for the Soviets.",
               tr: "Tarihin en büyük tank muharebesi diye anılan çarpışma, efsaneden küçük ve Sovyetler için çok daha pahalıydı." }]
    ] },

  { s: "landing", d: 11, trans: "wipe",
    p: { craft: 5, beach: "sand", night: true, smoke: true, tracers: true },
    cap: { en: "SICILY · 10 JULY 1943", tr: "SİCİLYA · 10 TEMMUZ 1943" },
    sub: [
      [0.04, { en: "10 July. Allied armies land in Sicily, the largest seaborne invasion yet attempted.",
               tr: "10 Temmuz. Müttefik orduları Sicilya’ya çıkıyor; o güne dek denenmiş en büyük denizden çıkarma." }],
      [0.5, { en: "On 13 July Hitler calls off Citadel, shifting troops toward Italy as the Red Army strikes at Orel.",
              tr: "13 Temmuz’da Hitler, Kızıl Ordu Orel’e yüklenirken Kale Harekâtı’nı durdurup İtalya’ya asker kaydırıyor." }]
    ] },

  { s: "radio", d: 12, trans: "wipe", look: "night",
    p: { mic: true, family: true, square: true },
    cap: { en: "ROME · 25 JULY 1943", tr: "ROMA · 25 TEMMUZ 1943" },
    sub: [
      [0.04, { en: "25 July. The Fascist Grand Council turns on Mussolini. The King dismisses him and has him arrested.",
               tr: "25 Temmuz. Faşist Büyük Konsey Mussolini’ye sırt çeviriyor; kral onu görevden alıp tutuklatıyor." }],
      [0.48, { en: "BADOGLIO, on the radio that night: “The war goes on.”",
               tr: "BADOGLIO, o gece radyoda: “Savaş devam ediyor.”" }],
      [0.72, { en: "Crowds tear down Fascist emblems in the streets.",
               tr: "Kalabalıklar sokaklarda faşist amblemleri söküyor." }]
    ] },

  { s: "ruins", d: 11, trans: "dissolve",
    p: { skyMode: "dawn", smoke: true, n: 3 },
    cap: { en: "HAMBURG · 28 JULY 1943", tr: "HAMBURG · 28 TEMMUZ 1943" },
    sub: [
      [0.04, { en: "Night of 27–28 July. RAF bombs raise a firestorm over the working-class districts of Hamburg.",
               tr: "27–28 Temmuz gecesi. RAF bombaları Hamburg’un işçi mahallelerinde bir ateş fırtınası başlatıyor." }],
      [0.5, { en: "In ten days of raids some 34,000–42,000 people die, many of them in shelters and cellars.",
              tr: "On günlük akınlarda 34.000–42.000 kadar insan ölüyor; birçoğu sığınaklarda ve bodrumlarda." }]
    ] }
] };

F["1943-08"] = { shots: [
  { s: "title", d: 4.5, p: { t: { en: "AUGUST 1943", tr: "AĞUSTOS 1943" },
    subT: { en: "Fire and Secrets", tr: "Ateş ve Sırlar" } } },

  { s: "memorial", d: 12, trans: "dissolve",
    p: { candles: 7, stone: true, names: ["WARSZAWA", "BIAŁYSTOK", "RADOM", "KIELCE", "CZĘSTOCHOWA", "SIEDLCE"],
         inscription: { en: "TREBLINKA", tr: "TREBLİNKA" } },
    cap: { en: "TREBLINKA · 2 AUGUST 1943", tr: "TREBLİNKA · 2 AĞUSTOS 1943" },
    sub: [
      [0.03, { en: "2 August. Prisoners at Treblinka seize weapons and set the camp on fire. Some 200–300 break out.",
               tr: "2 Ağustos. Treblinka’daki tutsaklar silah ele geçirip kampı ateşe veriyor; 200–300 kişi kaçıyor." }],
      [0.44, { en: "Most are hunted down; only about 70 survive the war.",
               tr: "Çoğu yakalanıyor; savaşın sonunu ancak 70 kadarı görüyor." }],
      [0.7, { en: "At Treblinka today, 17,000 stones stand for the lost communities.",
              tr: "Bugün Treblinka’da 17.000 taş, yok edilen toplulukları simgeliyor." }]
    ] },

  { s: "city", d: 10, trans: "wipe",
    p: { skyMode: "night", landmark: "kremlin", fireworks: true, crowd: 2, lights: 1 },
    cap: { en: "MOSCOW · 5 AUGUST 1943", tr: "MOSKOVA · 5 AĞUSTOS 1943" },
    sub: [
      [0.05, { en: "5 August. Orel and Belgorod are freed. That night Moscow fires its first victory salute.",
               tr: "5 Ağustos. Orel ve Belgorod kurtarılıyor. O gece Moskova ilk zafer selamını topla veriyor." }],
      [0.52, { en: "From now on each great victory will be greeted the same way.",
               tr: "Bundan sonra her büyük zafer aynı biçimde selamlanacak." }]
    ] },

  { s: "air", d: 11, trans: "wipe",
    p: { skyMode: "night", kind: "lancaster", bombers: 6, fighters: 2, flak: true, tracers: true },
    cap: { en: "PEENEMÜNDE · 17–18 AUGUST 1943", tr: "PEENEMÜNDE · 17–18 AĞUSTOS 1943" },
    sub: [
      [0.04, { en: "Night of 17–18 August. Some 600 RAF bombers attack the secret rocket centre at Peenemünde.",
               tr: "17–18 Ağustos gecesi. 600 kadar RAF uçağı Peenemünde’deki gizli roket merkezini bombalıyor." }],
      [0.5, { en: "Rocket work is set back by weeks. Hundreds of forced labourers die in a camp nearby.",
              tr: "Roket çalışmaları haftalarca gecikiyor. Yakındaki bir kampta yüzlerce zorunlu işçi ölüyor." }]
    ] },

  { s: "conf", d: 12, trans: "dissolve",
    p: { n: 4, room: "palace", mood: "formal", flags: ["us", "uk", "ca"], sign: true },
    cap: { en: "THE CITADEL, QUEBEC · 17–24 AUGUST 1943", tr: "CITADEL, QUEBEC · 17–24 AĞUSTOS 1943" },
    sub: [
      [0.03, { en: "17–24 August. At Quebec, Roosevelt and Churchill confirm Overlord for May 1944.",
               tr: "17–24 Ağustos. Quebec’te Roosevelt ve Churchill, Overlord’u Mayıs 1944 için onaylıyor." }],
      [0.42, { en: "THE QUEBEC AGREEMENT, signed in secret: “…we will never use this agency against each other.”",
               tr: "QUEBEC ANLAŞMASI, gizlice imzalanan: “…bu gücü asla birbirimize karşı kullanmayacağız.”" }],
      [0.72, { en: "The “agency” is the atomic bomb project.",
               tr: "Sözü edilen güç, atom bombası projesidir." }]
    ] },

  { s: "map", d: 11, trans: "wipe",
    p: { region: "east",
         title: { en: "TOWARD THE DNIEPER · AUGUST 1943", tr: "DİNYEPER’E DOĞRU · AĞUSTOS 1943" },
         labels: ["orel", "kursk", "belgorod", "kharkiv", "smolensk"],
         front: [[34.3, 53.9], [37.0, 53.0], [36.5, 52.4], [34.5, 52.15], [34.7, 51.6], [35.3, 51.2],
                 [35.4, 50.8], [36.6, 50.6], [36.8, 50.0], [37.3, 49.2], [38.8, 48.0]],
         frontTo: [[33.6, 54.0], [34.3, 53.2], [34.0, 52.5], [34.0, 51.9], [34.4, 51.3], [35.0, 50.6],
                   [35.7, 50.0], [36.0, 49.6], [37.0, 49.0], [37.9, 48.3], [38.6, 47.4]],
         arrows: [{ from: "belgorod", to: "kharkiv", side: "soviet" }],
         rivers: ["dnieper", "donets"] },
    sub: [
      [0.04, { en: "The Red Army rolls west. On 23 August Kharkiv, fought over four times, is freed for good.",
               tr: "Kızıl Ordu batıya ilerliyor. Dört kez el değiştiren Harkov, 23 Ağustos’ta kesin olarak kurtuluyor." }],
      [0.5, { en: "By the end of the month the whole southern front is moving toward the Dnieper.",
              tr: "Ay sonunda bütün güney cephesi Dinyeper’e doğru kayıyor." }]
    ] }
] };

F["1943-09"] = { shots: [
  { s: "title", d: 4.5, p: { t: { en: "SEPTEMBER 1943", tr: "EYLÜL 1943" },
    subT: { en: "Italy Changes Sides", tr: "İtalya Saf Değiştiriyor" } } },

  { s: "conf", d: 12, trans: "dissolve",
    p: { n: 3, room: "tent", sign: true, mood: "tense", flags: ["us", "uk", "it"] },
    cap: { en: "CASSIBILE, SICILY · 3 SEPTEMBER 1943", tr: "CASSIBILE, SİCİLYA · 3 EYLÜL 1943" },
    sub: [
      [0.03, { en: "3 September. As British troops cross to Calabria, Italy secretly signs an armistice at Cassibile.",
               tr: "3 Eylül. İngilizler Calabria’ya geçerken İtalya, Cassibile’de gizlice mütareke imzalıyor." }],
      [0.46, { en: "EISENHOWER, on Radio Algiers, 8 September: “The Italian government has surrendered its armed forces unconditionally.”",
               tr: "EISENHOWER, 8 Eylül’de Cezayir Radyosunda: “İtalyan hükümeti silahlı kuvvetlerini kayıtsız şartsız teslim etmiştir.”" }]
    ] },

  { s: "landing", d: 11, trans: "wipe",
    p: { craft: 5, beach: "sand", night: true, smoke: true, tracers: true },
    cap: { en: "SALERNO · 9 SEPTEMBER 1943", tr: "SALERNO · 9 EYLÜL 1943" },
    sub: [
      [0.04, { en: "9 September. The Fifth Army, American and British, lands at Salerno. The Germans are ready for them.",
               tr: "9 Eylül. Amerikalı ve İngiliz askerlerle 5. Ordu Salerno’ya çıkıyor; Almanlar hazır bekliyor." }],
      [0.5, { en: "German counter-attacks nearly drive them back into the sea before the beachhead holds.",
              tr: "Alman karşı saldırıları onları neredeyse denize döküyor; sonunda köprübaşı tutunuyor." }]
    ] },

  { s: "deck", d: 11, trans: "cut",
    p: { kind: "battleship", guns: true, crowd: 1, crew: "rn" },
    cap: { en: "MALTA · 11 SEPTEMBER 1943", tr: "MALTA · 11 EYLÜL 1943" },
    sub: [
      [0.04, { en: "The Italian fleet sails to surrender. On the way, German bombers sink the battleship Roma.",
               tr: "İtalyan donanması teslim olmaya gidiyor; yolda Alman uçakları Roma zırhlısını batırıyor." }],
      [0.5, { en: "CUNNINGHAM, to the Admiralty: “…the Italian battle fleet now lies at anchor under the guns of the fortress of Malta.”",
              tr: "CUNNINGHAM, Londra’ya çektiği telgrafta: “…İtalyan savaş filosu şimdi Malta kalesinin toplarının altında demirli yatıyor.”" }]
    ] },

  { s: "map", d: 11, trans: "wipe",
    p: { region: "turkey",
         title: { en: "THE DODECANESE · SEPTEMBER 1943", tr: "ONİKİ ADA · EYLÜL 1943" },
         labels: ["rhodes", "kos", "leros", "samos", "izmir", { at: [27.43, 37.04], t: { en: "BODRUM", tr: "BODRUM" } }],
         arrows: [{ from: "cyprus", to: "kos", via: [[30.2, 35.7]], side: "allied" },
                  { from: "cyprus", to: "leros", via: [[29.0, 36.1]], side: "allied" }],
         countries: ["turkiye", "greece"],
         seas: true },
    sub: [
      [0.04, { en: "British troops land on Kos, Leros and Samos, welcomed by the Italians. The Germans take Rhodes.",
               tr: "İngilizler İstanköy, İleriye ve Sisam’a çıkıyor; İtalyanlar karşılıyor. Rodos’u Almanlar alıyor." }],
      [0.5, { en: "Supply boats hug the Turkish coast. Ankara looks the other way but stays out of the war.",
              tr: "İkmal tekneleri Türk kıyısına sokularak ilerliyor. Ankara göz yumuyor ama savaşa girmiyor." }]
    ] },

  { s: "bridge", d: 10, trans: "wipe",
    p: { kind: "pontoon", night: true, n: 6 },
    cap: { en: "THE DNIEPER · SEPTEMBER 1943", tr: "DİNYEPER · EYLÜL 1943" },
    sub: [
      [0.05, { en: "Late September. The Red Army reaches the Dnieper and crosses it under fire on rafts and boats.",
               tr: "Eylül sonu. Kızıl Ordu Dinyeper’e varıyor, salla ve kayıkla ateş altında karşıya geçiyor." }],
      [0.54, { en: "Smolensk is freed on 25 September. Kyiv lies ahead.",
               tr: "25 Eylül’de Smolensk kurtarılıyor. Sırada Kiev var." }]
    ] }
] };

F["1943-10"] = { shots: [
  { s: "title", d: 4.5, p: { t: { en: "OCTOBER 1943", tr: "EKİM 1943" },
    subT: { en: "Boats in the Night", tr: "Gecedeki Tekneler" } } },

  { s: "ruins", d: 10, trans: "dissolve",
    p: { skyMode: "day", smoke: true, n: 4 },
    cap: { en: "NAPLES · 1 OCTOBER 1943", tr: "NAPOLİ · 1 EKİM 1943" },
    sub: [
      [0.04, { en: "27–30 September. Neapolitans rise against the German occupiers in the Four Days of Naples.",
               tr: "27–30 Eylül. Napolililer, Napoli’nin Dört Günü’nde Alman işgalcilere karşı ayaklanıyor." }],
      [0.5, { en: "1 October. Allied troops enter a free city, but its port lies wrecked.",
              tr: "1 Ekim. Müttefik birlikleri özgür bir şehre giriyor; ama limanı harabe." }]
    ] },

  { s: "naval", d: 11, trans: "dissolve",
    p: { ships: 3, types: ["small", "small", "small"], little: true, shore: false, skyMode: "night", moon: true },
    cap: { en: "THE ØRESUND · OCTOBER 1943", tr: "ÖRESUND BOĞAZI · EKİM 1943" },
    sub: [
      [0.04, { en: "Warned by a German diplomat, Denmark’s Jews go into hiding before the round-up of 1–2 October.",
               tr: "Bir Alman diplomatın uyarısıyla Danimarka Yahudileri 1–2 Ekim baskınından önce saklanıyor." }],
      [0.5, { en: "Fishing boats carry some 7,200 of them, with 700 non-Jewish relatives, across the sound to Sweden.",
              tr: "Balıkçı tekneleri 7.200 kadar Yahudiyi ve Yahudi olmayan 700 yakınını boğazın öte yanına, İsveç’e taşıyor." }]
    ] },

  { s: "memorial", d: 11, trans: "dissolve",
    p: { candles: 7, stone: true, star: true, fence: true, inscription: { en: "SOBIBÓR", tr: "SOBIBÓR" } },
    cap: { en: "SOBIBÓR · 14 OCTOBER 1943", tr: "SOBIBÓR · 14 EKİM 1943" },
    sub: [
      [0.05, { en: "14 October. Led by Alexander Pechersky and Leon Feldhendler, prisoners revolt at Sobibór.",
               tr: "14 Ekim. Alexander Peçerski ve Leon Feldhendler önderliğinde Sobibór’daki tutsaklar ayaklanıyor." }],
      [0.52, { en: "About 300 break out; some 50–60 survive the war. Some 170,000–250,000 people were murdered there.",
               tr: "Yaklaşık 300 kişi kaçıyor; savaşın sonunu 50–60 kadarı görüyor. Burada 170.000–250.000 kişi öldürülmüştü." }]
    ] },

  { s: "air", d: 11, trans: "wipe",
    p: { skyMode: "day", kind: "b17", bombers: 6, fighters: 4, flak: true, contrails: true, fall: true, tracers: true },
    cap: { en: "SCHWEINFURT · 14 OCTOBER 1943", tr: "SCHWEINFURT · 14 EKİM 1943" },
    sub: [
      [0.04, { en: "The same day, 291 B-17s strike Schweinfurt’s ball-bearing plants, far beyond fighter escort.",
               tr: "Aynı gün 291 B-17, refakat avcılarının menzili dışındaki Schweinfurt’un bilye fabrikalarını vuruyor." }],
      [0.52, { en: "Sixty bombers are lost with some 600 men. Deep raids without escort are halted.",
              tr: "Altmış bombardıman uçağı ve 600 kadar havacı kayıp. Refakatsiz derin akınlar durduruluyor." }]
    ] },

  { s: "noir", d: 11, trans: "dissolve", look: "night",
    p: { desk: true, lamp: true, blinds: true, papers: true, figure: true, smoke: true },
    cap: { en: "ANKARA · OCTOBER 1943", tr: "ANKARA · EKİM 1943" },
    sub: [
      [0.04, { en: "In Ankara, the British ambassador’s valet, Elyesa Bazna, photographs secret papers from his safe.",
               tr: "Ankara’da İngiliz büyükelçisinin uşağı Elyesa Bazna, kasadaki gizli belgelerin fotoğrafını çekiyor." }],
      [0.5, { en: "The Germans code-name him Cicero and pay him largely in forged British banknotes.",
              tr: "Almanlar ona Çiçero adını veriyor ve parasını büyük ölçüde sahte İngiliz sterliniyle ödüyor." }]
    ] }
] };

F["1943-11"] = { shots: [
  { s: "title", d: 4.5, p: { t: { en: "NOVEMBER 1943", tr: "KASIM 1943" },
    subT: { en: "The Road to Tehran", tr: "Tahran Yolu" } } },

  { s: "memorial", d: 11, trans: "dissolve",
    p: { candles: 7, stone: true, star: true, inscription: { en: "MAJDANEK · TRAWNIKI · PONIATOWA", tr: "MAJDANEK · TRAWNIKI · PONIATOWA" } },
    cap: { en: "LUBLIN DISTRICT · 3–4 NOVEMBER 1943", tr: "LUBLİN BÖLGESİ · 3–4 KASIM 1943" },
    sub: [
      [0.05, { en: "3–4 November. At Majdanek, Trawniki and Poniatowa, the SS shoots some 42,000 Jews in two days.",
               tr: "3–4 Kasım. SS, Majdanek, Trawniki ve Poniatowa’da iki günde 42.000 kadar Yahudiyi kurşuna diziyor." }],
      [0.52, { en: "The SS calls it Operation Harvest Festival, one of the largest massacres of the Holocaust.",
               tr: "SS buna Hasat Bayramı Harekâtı diyor; Holokost’un en büyük katliamlarından biri." }]
    ] },

  { s: "map", d: 10, trans: "wipe",
    p: { region: "east",
         title: { en: "THE DNIEPER · NOVEMBER 1943", tr: "DİNYEPER · KASIM 1943" },
         ink: "axis_1943_12",
         labels: ["kyiv", "kharkiv", "zaporizhzhia", "dnipro", "crimea"],
         arrows: [{ from: [30.4, 50.9], to: "kyiv", side: "soviet" },
                  { from: "kharkiv", to: "dnipro", side: "soviet" }],
         rivers: ["dnieper"] },
    sub: [
      [0.04, { en: "6 November. Striking from a bridgehead north of the city, the Red Army frees Kyiv.",
               tr: "6 Kasım. Şehrin kuzeyindeki köprübaşından saldıran Kızıl Ordu Kiev’i kurtarıyor." }],
      [0.5, { en: "The city is devastated. At Babyn Yar the Germans had tried to burn the evidence of their massacre.",
              tr: "Şehir harabe. Almanlar Babi Yar’da işledikleri katliamın izlerini yakarak silmeye çalışmıştı." }]
    ] },

  { s: "airborne", d: 10, trans: "wipe",
    p: { skyMode: "day", planes: 3, chutes: true, flak: true, ground: "mountain", side: "axis" },
    cap: { en: "LEROS · 12–16 NOVEMBER 1943", tr: "İLERİYE (LEROS) · 12–16 KASIM 1943" },
    sub: [
      [0.05, { en: "12–16 November. German paratroopers and seaborne troops retake Leros from the British.",
               tr: "12–16 Kasım. Alman paraşütçüleri ve çıkarma birlikleri İleriye’yi İngilizlerden geri alıyor." }],
      [0.52, { en: "The Aegean gamble has failed, a short sail from the Turkish coast.",
               tr: "Türk kıyılarına yakın sularda oynanan Ege kumarı kaybedilmiş oluyor." }]
    ] },

  { s: "landing", d: 11, trans: "wipe",
    p: { craft: 5, beach: "sand", obstacles: true, smoke: true, tracers: true },
    cap: { en: "BETIO, TARAWA ATOLL · 20 NOVEMBER 1943", tr: "BETIO, TARAWA ATOLÜ · 20 KASIM 1943" },
    sub: [
      [0.04, { en: "20 November. Marines assault Betio, on Tarawa. A low tide strands their landing craft on the reef.",
               tr: "20 Kasım. Deniz piyadeleri Tarawa’da Betio’ya çıkıyor; sığ suda çıkarma araçları resife takılıyor." }],
      [0.5, { en: "In 76 hours about 1,000 Americans die. Of some 4,800 Japanese troops and Korean labourers, 146 survive.",
              tr: "76 saatte 1.000 kadar Amerikalı ölüyor. 4.800 kadar Japon askeri ve Koreli işçiden 146’sı sağ kalıyor." }]
    ] },

  { s: "conf", d: 12, trans: "dissolve",
    p: { n: 3, room: "palace", mood: "formal", flags: ["su", "us", "uk"] },
    cap: { en: "TEHRAN · 28 NOVEMBER – 1 DECEMBER 1943", tr: "TAHRAN · 28 KASIM – 1 ARALIK 1943" },
    sub: [
      [0.03, { en: "28 November. The Big Three meet at last. Overlord is set for May 1944; Stalin promises war on Japan.",
               tr: "28 Kasım. Üç Büyükler ilk kez buluşuyor. Overlord Mayıs 1944’e bağlanıyor; Stalin Japonya’yla da savaşacak." }],
      [0.5, { en: "THE DECLARATION OF THE THREE POWERS: “We came here with hope and determination. We leave here, friends in fact, in spirit and in purpose.”",
              tr: "ÜÇ DEVLETİN BİLDİRİSİ: “Buraya umut ve kararlılıkla geldik. Buradan fiilen, ruhen ve amaçta dost olarak ayrılıyoruz.”" }]
    ] }
] };

F["1943-12"] = { shots: [
  { s: "title", d: 4.5, p: { t: { en: "DECEMBER 1943", tr: "ARALIK 1943" },
    subT: { en: "Cairo to North Cape", tr: "Kahire’den Kuzey Burnu’na" } } },

  { s: "conf", d: 12, trans: "dissolve",
    p: { n: 3, room: "palace", mood: "formal", flags: ["us", "tr", "uk"] },
    cap: { en: "CAIRO · 4–6 DECEMBER 1943", tr: "KAHİRE · 4–6 ARALIK 1943" },
    sub: [
      [0.03, { en: "4–6 December. Back from Tehran, Roosevelt and Churchill meet President İnönü in Cairo.",
               tr: "4–6 Aralık. Tahran dönüşü Roosevelt ve Churchill, Kahire’de Cumhurbaşkanı İnönü’yle görüşüyor." }],
      [0.48, { en: "Pressed to enter the war, İnönü agrees in principle, but asks for arms first and sets no date.",
               tr: "Savaşa girmesi için sıkıştırılan İnönü ilke olarak kabul ediyor, ama önce silah istiyor ve tarih vermiyor." }]
    ] },

  { s: "map", d: 10, trans: "wipe",
    p: { region: "med",
         title: { en: "THE WINTER LINE · DECEMBER 1943", tr: "KIŞ HATTI · ARALIK 1943" },
         ink: "axis_1943_12",
         labels: ["ortona", "cassino", "naples", "rome", "cairo", "ankara"],
         front: [[13.1, 41.25], [13.8, 41.5], [14.2, 41.9], [14.45, 42.3]],
         countries: ["italy", "turkiye", "egypt"] },
    sub: [
      [0.04, { en: "In Italy, the Allied advance stalls in mud and snow before the German Winter Line.",
               tr: "İtalya’da Müttefik ilerleyişi, Alman Kış Hattı önünde çamur ve karda tıkanıyor." }],
      [0.5, { en: "On the Adriatic coast, the Canadians fight their way into the town of Ortona.",
              tr: "Adriyatik kıyısında Kanadalılar Ortona kasabasına dövüşerek giriyor." }]
    ] },

  { s: "barricade", d: 11, trans: "cut",
    p: { fires: 2, n: 5, ruins: true, nation: "uk" },
    cap: { en: "ORTONA · 20–28 DECEMBER 1943", tr: "ORTONA · 20–28 ARALIK 1943" },
    sub: [
      [0.04, { en: "20–28 December. Canadians and German paratroopers fight house to house through Ortona.",
               tr: "20–28 Aralık. Kanadalılar ve Alman paraşütçüleri Ortona’da evden eve çarpışıyor." }],
      [0.5, { en: "Soldiers blast through the walls between houses. The press calls Ortona “Little Stalingrad”.",
              tr: "Askerler evlerin arasındaki duvarları patlatarak ilerliyor. Basın Ortona’ya “Küçük Stalingrad” diyor." }]
    ] },

  { s: "naval", d: 11, trans: "wipe",
    p: { ships: 3, types: ["warship", "warship", "warship"], skyMode: "night", flash: true, sink: true, sinkIdx: 0 },
    cap: { en: "NORTH CAPE · 26 DECEMBER 1943", tr: "KUZEY BURNU · 26 ARALIK 1943" },
    sub: [
      [0.04, { en: "26 December. In the Arctic night, the Scharnhorst hunts for convoy JW 55B.",
               tr: "26 Aralık. Kutup gecesinde Scharnhorst, JW 55B konvoyunu arıyor." }],
      [0.45, { en: "Admiral Fraser’s Duke of York catches her. Of 1,968 men aboard the Scharnhorst, 36 survive.",
               tr: "Amiral Fraser’in Duke of York zırhlısı onu yakalıyor. Scharnhorst’taki 1.968 kişiden 36’sı kurtuluyor." }]
    ] },

  { s: "deck", d: 10, trans: "cut",
    p: { kind: "battleship", guns: true, crowd: 1, crew: "rn" },
    cap: { en: "HMS DUKE OF YORK · 26 DECEMBER 1943", tr: "HMS DUKE OF YORK · 26 ARALIK 1943" },
    sub: [
      [0.04, { en: "FRASER, to his officers: “Gentlemen, the battle against Scharnhorst has ended in victory for us.”",
               tr: "FRASER, subaylarına: “Beyler, Scharnhorst’a karşı muharebe zaferimizle sona erdi.”" }],
      [0.46, { en: "FRASER: “…you will command your ship as gallantly as Scharnhorst was commanded today.”",
               tr: "FRASER: “…geminize, bugün Scharnhorst’a komuta edildiği kadar yiğitçe komuta edersiniz.”" }]
    ] }
] };

})(window.WW2FILMS);
