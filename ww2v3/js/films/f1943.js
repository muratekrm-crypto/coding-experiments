/* Month films, 1943 — FILMS-B.
   Data only; js/cinema.js plays them (SPEC §9.3). Each film is a title card
   followed by 4–6 scene shots. Subtitles narrate with dates and numbers;
   documented speech carries an upper-case speaker head (SPEC §9.4).
   Quotation sources are noted in comments beside each quoted line. */
window.WW2FILMS = window.WW2FILMS || {};
(function (F) {

/* ---------------------------------------------------------------- JANUARY 1943 */
F["1943-01"] = { shots: [
  { s: "title", d: 3.6, p: { t: { en: "JANUARY 1943", tr: "OCAK 1943" },
                             subT: { en: "Unconditional", tr: "Kayıtsız Şartsız" } } },
  { s: "conf", d: 11,
    p: { n: 4, flags: ["us", "uk"], mood: "formal", room: "palace" },
    cap: { en: "CASABLANCA · 14–24 JANUARY 1943", tr: "KAZABLANKA · 14–24 OCAK 1943" },
    sub: [
      [.04, { en: "At Casablanca, Roosevelt and Churchill decide that Sicily comes next.",
              tr: "Kazablanka’da Roosevelt ve Churchill, sırada Sicilya olduğuna karar verir." }],
      [.4, { en: "On 24 January, Roosevelt states the Allied terms.",
             tr: "24 Ocak’ta Roosevelt Müttefik şartlarını açıklar." }],
      // Roosevelt, press conference at Casablanca, 24 January 1943 (SPEC Appendix A).
      [.7, { en: "ROOSEVELT: “…unconditional surrender…”",
             tr: "ROOSEVELT: “…kayıtsız şartsız teslim…”" }]
    ] },
  { s: "map", d: 10,
    p: { region: "east",
         title: { en: "THE TIDE TURNS · JANUARY 1943", tr: "DÖNÜM · OCAK 1943" },
         arrows: [{ from: [43.2, 47.8], to: "rostov", via: [[41.5, 47.3]], side: "allied" },
                  { from: [43.9, 44.0], to: "krasnodar", side: "axis" }],
         stains: [{ at: "stalingrad", km: 30 }],
         labels: ["leningrad", "lake_ladoga", "stalingrad", "rostov", "krasnodar",
                  { at: [31.05, 59.95], t: { en: "Shlisselburg", tr: "Şlisselburg" } }],
         rivers: ["don", "volga"] },
    sub: [
      [.05, { en: "On 18 January, the Red Army opens a narrow land corridor to besieged Leningrad.",
              tr: "18 Ocak’ta Kızıl Ordu, kuşatılmış Leningrad’a dar bir kara koridoru açar." }],
      [.48, { en: "In the south, the Germans pull out of the Caucasus as the Stalingrad pocket is crushed.",
              tr: "Güneyde Almanlar Kafkasya’dan çekilirken Stalingrad çemberi ezilir." }]
    ] },
  { s: "ruins", d: 10,
    p: { skyMode: "dawn", snow: true, smoke: true, n: 3, landmark: "stalingrad" },
    cap: { en: "STALINGRAD · 31 JANUARY 1943", tr: "STALİNGRAD · 31 OCAK 1943" },
    sub: [
      [.05, { en: "Hitler promotes Paulus to field marshal. No German field marshal has ever surrendered.",
              tr: "Hitler Paulus’u mareşal yapar. O güne dek hiçbir Alman mareşali teslim olmamıştır." }],
      [.5, { en: "On 31 January, in the cellar of a ruined department store, Paulus surrenders.",
             tr: "31 Ocak’ta, yıkık bir mağazanın bodrumunda Paulus teslim olur." }]
    ] },
  { s: "train", d: 8,
    p: { kind: "passenger", dir: -1 },
    cap: { en: "YENICE STATION, NEAR ADANA · 30 JANUARY 1943", tr: "YENİCE İSTASYONU, ADANA · 30 OCAK 1943" },
    sub: [
      [.05, { en: "Churchill flies to Adana to meet President İnönü.",
              tr: "Churchill, Cumhurbaşkanı İnönü ile görüşmek için Adana’ya uçar." }],
      [.45, { en: "At Yenice station, they talk for two days in İnönü’s train.",
              tr: "Yenice istasyonunda, İnönü’nün treninde iki gün görüşürler." }]
    ] },
  { s: "conf", d: 10,
    p: { n: 6, flags: ["uk", "tr"], mood: "formal", room: "train" },
    cap: { en: "THE ADANA CONFERENCE · 30–31 JANUARY 1943", tr: "ADANA KONFERANSI · 30–31 OCAK 1943" },
    sub: [
      [.05, { en: "Churchill hopes to bring Türkiye into the war. İnönü asks for arms and guarantees.",
              tr: "Churchill, Türkiye’yi savaşa sokmayı umar. İnönü silah ve güvence ister." }],
      [.5, { en: "Britain promises weapons. Türkiye stays out of the war, and nothing is signed.",
             tr: "İngiltere silah sözü verir. Türkiye savaş dışı kalır; hiçbir şey imzalanmaz." }]
    ] }
] };

/* --------------------------------------------------------------- FEBRUARY 1943 */
F["1943-02"] = { shots: [
  { s: "title", d: 3.6, p: { t: { en: "FEBRUARY 1943", tr: "ŞUBAT 1943" },
                             subT: { en: "The White Rose", tr: "Beyaz Gül" } } },
  { s: "march", d: 10, look: "winter",
    p: { n: 14, mood: "prisoners", snow: true, dir: -1 },
    cap: { en: "STALINGRAD · 2 FEBRUARY 1943", tr: "STALİNGRAD · 2 ŞUBAT 1943" },
    sub: [
      [.05, { en: "On 2 February, the last Germans in the northern pocket surrender. The battle is over.",
              tr: "2 Şubat’ta kuzey çemberindeki son Almanlar da teslim olur. Muharebe sona ermiştir." }],
      [.5, { en: "About 91,000 prisoners march into captivity. Only some 5,000–6,000 will ever come home.",
             tr: "Yaklaşık 91.000 esir yola çıkar. Aralarından yalnızca 5.000–6.000 kişi evine dönebilecek." }]
    ] },
  { s: "map", d: 7,
    p: { region: "east",
         title: { en: "THE SOVIET WINTER OFFENSIVE · FEBRUARY 1943", tr: "SOVYET KIŞ TAARRUZU · ŞUBAT 1943" },
         arrows: [{ from: [38.4, 51.9], to: "kursk", side: "allied" },
                  { from: [37.9, 50.2], to: "kharkiv", side: "allied" },
                  { from: [41.2, 47.4], to: "rostov", side: "allied" }],
         labels: ["kursk", "kharkiv", "rostov", "belgorod", "stalingrad"],
         rivers: ["don", "donets"] },
    sub: [
      [.05, { en: "The Red Army rolls west. It frees Kursk on 8 February, Rostov on the 14th, Kharkiv on the 16th.",
              tr: "Kızıl Ordu batıya ilerler; 8 Şubat’ta Kursk’u, 14’ünde Rostov’u, 16’sında Harkov’u kurtarır." }]
    ] },
  { s: "radio", d: 9, look: "noir",
    p: { mic: true, square: true },
    cap: { en: "SPORTPALAST, BERLIN · 18 FEBRUARY 1943", tr: "SPORTPALAST, BERLİN · 18 ŞUBAT 1943" },
    sub: [
      [.05, { en: "Before a hand-picked crowd in Berlin, Goebbels demands the nation’s last reserves.",
              tr: "Goebbels, Berlin’de özenle seçilmiş bir kalabalığın önünde ulusun son gücünü ister." }],
      // Goebbels, Sportpalast speech, 18 February 1943 (SPEC Appendix A).
      [.52, { en: "GOEBBELS: “Do you want total war?”",
              tr: "GOEBBELS: “Topyekûn savaş istiyor musunuz?”" }],
      [.76, { en: "The hall roars its answer.",
              tr: "Salon gürleyerek yanıt verir." }]
    ] },
  { s: "noir", d: 10.5,
    p: { desk: true, lamp: true, papers: true, typewriter: true, figure: true },
    cap: { en: "UNIVERSITY OF MUNICH · 18 FEBRUARY 1943", tr: "MÜNİH ÜNİVERSİTESİ · 18 ŞUBAT 1943" },
    sub: [
      [.04, { en: "Hans and Sophie Scholl of the White Rose scatter anti-Nazi leaflets at their university.",
              tr: "Beyaz Gül’den Hans ve Sophie Scholl, üniversitelerinde Nazi karşıtı bildiriler saçar." }],
      [.48, { en: "Arrested with their friend Christoph Probst, they are tried and beheaded on 22 February.",
              tr: "Arkadaşları Christoph Probst’la birlikte yargılanıp 22 Şubat’ta idam edilirler." }]
    ] },
  { s: "memorial", d: 12,
    p: { candles: 3, stone: true, wreath: true, names: ["SOPHIE SCHOLL", "HANS SCHOLL", "CHRISTOPH PROBST"] },
    cap: { en: "MUNICH · 22 FEBRUARY 1943", tr: "MÜNİH · 22 ŞUBAT 1943" },
    sub: [
      // Sophie Scholl's words as recorded by her cellmate Else Gebel (letter to the family, 1945).
      [.04, { en: "SOPHIE SCHOLL, as her cellmate recalled: “Such a fine, sunny day, and I have to go…”",
              tr: "SOPHIE SCHOLL, hücre arkadaşına göre: “Böyle güzel, güneşli bir gün ve ben gitmek zorundayım…”" }],
      [.44, { en: "SOPHIE SCHOLL: “…what does my death matter, if through us thousands of people are awakened and stirred to action?”",
              tr: "SOPHIE SCHOLL: “…bizim sayemizde binlerce insan uyanır ve harekete geçerse, benim ölümümün ne önemi var?”" }]
    ] },
  { s: "desert", d: 9.5,
    p: { tanks: 5, guns: 2, dust: true },
    cap: { en: "KASSERINE PASS, TUNISIA · 19–22 FEBRUARY 1943", tr: "KASSERİN GEÇİDİ, TUNUS · 19–22 ŞUBAT 1943" },
    sub: [
      [.05, { en: "In Tunisia, Rommel strikes the green American troops and breaks through at Kasserine.",
              tr: "Tunus’ta Rommel deneyimsiz Amerikalılara saldırır ve Kasserin’de cepheyi yarar." }],
      [.5, { en: "The Allies rush in reinforcements and hold. The US Army learns fast from its first defeat.",
             tr: "Müttefikler takviye yetiştirip tutunur. ABD ordusu ilk yenilgisinden hızla ders çıkarır." }]
    ] }
] };

/* ------------------------------------------------------------------ MARCH 1943 */
F["1943-03"] = { shots: [
  { s: "title", d: 3.6, p: { t: { en: "MARCH 1943", tr: "MART 1943" },
                             subT: { en: "The Backhand Blow", tr: "Ters Darbe" } } },
  { s: "map", d: 10,
    p: { region: "east",
         title: { en: "MANSTEIN’S COUNTERSTROKE · FEBRUARY–MARCH 1943", tr: "MANSTEIN’IN KARŞI DARBESİ · ŞUBAT–MART 1943" },
         front: [[36.9, 53.3], [36.3, 52.8], [35.6, 52.6], [35.2, 52.3], [34.9, 51.6], [34.7, 50.9],
                 [34.5, 50.2], [35.2, 49.2], [35.9, 48.6], [37.2, 48.3], [38.3, 47.7], [38.9, 47.3]],
         frontTo: [[36.9, 53.3], [36.4, 52.4], [35.1, 52.4], [34.5, 52.1], [34.7, 51.5], [35.3, 51.0],
                   [36.3, 50.8], [36.7, 50.5], [36.9, 49.8], [37.4, 49.2], [38.4, 47.8], [38.9, 47.3]],
         arrows: [{ from: [35.0, 48.7], to: "kharkiv", via: [[35.4, 49.4]], side: "axis" },
                  { from: "kharkiv", to: "belgorod", side: "axis" }],
         labels: ["kharkiv", "belgorod", "kursk", "orel", "dnipro"],
         rivers: ["donets", "dnieper"] },
    sub: [
      [.05, { en: "Manstein lets the Soviet spearheads overreach, then strikes them from the flank.",
              tr: "Manstein, Sovyet öncü birliklerinin fazla uzamasını bekler, sonra yandan vurur." }],
      [.48, { en: "The SS Panzer Corps retakes Kharkiv on 15 March and Belgorod three days later.",
              tr: "SS Panzer Kolordusu 15 Mart’ta Harkov’u, üç gün sonra Belgorod’u geri alır." }]
    ] },
  { s: "tanks", d: 9,
    p: { kind: "tiger", n: 4, snow: true, mud: true, dir: 1 },
    cap: { en: "KHARKIV · MARCH 1943", tr: "HARKOV · MART 1943" },
    sub: [
      [.05, { en: "Then the spring thaw turns the roads to mud, and the front freezes in place.",
              tr: "Sonra bahar çözülmesi yolları çamura çevirir ve cephe olduğu yerde donar." }],
      [.5, { en: "It leaves a great Soviet bulge around Kursk. Both sides now plan for the summer.",
             tr: "Geriye Kursk çevresinde büyük bir Sovyet çıkıntısı kalır. İki taraf da yazı planlar." }]
    ] },
  { s: "naval", d: 12,
    p: { skyMode: "night", convoy: true, ships: 6, types: ["cargo", "cargo", "cargo", "cargo", "warship", "uboat"],
         sink: true, sinkIdx: 2, flash: true },
    cap: { en: "NORTH ATLANTIC · 16–20 MARCH 1943", tr: "KUZEY ATLANTİK · 16–20 MART 1943" },
    sub: [
      [.04, { en: "About forty U-boats fall on convoys HX 229 and SC 122 in mid-ocean.",
              tr: "Kırk kadar denizaltı, açık denizde HX 229 ve SC 122 konvoylarına saldırır." }],
      [.36, { en: "In four days, 22 merchant ships are sunk for the loss of one U-boat.",
              tr: "Dört günde 22 ticaret gemisi batar; Almanlar tek bir denizaltı yitirir." }],
      [.68, { en: "Never had the Germans come so close to cutting Britain’s lifeline.",
              tr: "Almanlar İngiltere’nin can damarını kesmeye hiç bu kadar yaklaşmamıştı." }]
    ] },
  { s: "train", d: 10,
    p: { grim: true, kind: "freight", dir: -1 },
    cap: { en: "THRACE AND MACEDONIA · MARCH 1943", tr: "TRAKYA VE MAKEDONYA · MART 1943" },
    sub: [
      [.05, { en: "Bulgaria hands over some 11,000 Jews from the Thrace and Macedonia it occupies.",
              tr: "Bulgaristan, işgal ettiği Trakya ve Makedonya’dan 11.000 kadar Yahudiyi teslim eder." }],
      [.5, { en: "They are murdered at Treblinka. The Jews of Bulgaria itself, some 48,000, are spared.",
             tr: "Treblinka’da katledilirler. Bulgaristan’ın kendi Yahudileri, 48.000 kadar kişi, kurtulur." }]
    ] },
  { s: "memorial", d: 9,
    p: { candles: 6, star: true, stone: true,
         inscription: { en: "The Jews of Salonika · 1943", tr: "Selanik Yahudileri · 1943" } },
    cap: { en: "SALONIKA · 15 MARCH 1943", tr: "SELANİK · 15 MART 1943" },
    sub: [
      [.05, { en: "From 15 March, trains take the Jews of Salonika to Auschwitz.",
              tr: "15 Mart’tan itibaren trenler Selanik Yahudilerini Auschwitz’e götürür." }],
      [.45, { en: "By August, more than 45,000 have been deported. Very few will return.",
              tr: "Ağustosa dek 45.000’i aşkın kişi sürgün edilir. Pek azı geri dönecek." }]
    ] }
] };

/* ------------------------------------------------------------------ APRIL 1943 */
F["1943-04"] = { shots: [
  { s: "title", d: 3.6, p: { t: { en: "APRIL 1943", tr: "NİSAN 1943" },
                             subT: { en: "Revolt and Revelation", tr: "Ayaklanma ve İfşa" } } },
  { s: "radio", d: 11,
    p: { mic: true, dial: true, family: true },
    cap: { en: "BERLIN RADIO · 13 APRIL 1943", tr: "BERLİN RADYOSU · 13 NİSAN 1943" },
    sub: [
      [.04, { en: "Berlin radio announces mass graves of Polish officers in the Katyn forest.",
              tr: "Berlin radyosu Katin ormanında Polonyalı subayların toplu mezarlarını duyurur." }],
      [.46, { en: "The Soviet NKVD shot some 22,000 Polish prisoners in 1940. Moscow will admit it only in 1990.",
              tr: "Sovyet NKVD’si 1940’ta 22.000 kadar Polonyalı esiri kurşuna dizmişti. Moskova bunu ancak 1990’da kabul edecek." }]
    ] },
  { s: "air", d: 10.5,
    p: { skyMode: "day", kind: "fighter", fighters: 6, bombers: 1, tracers: true },
    cap: { en: "BOUGAINVILLE · 18 APRIL 1943", tr: "BOUGAINVILLE · 18 NİSAN 1943" },
    sub: [
      [.04, { en: "Codebreakers learn the flight plan of Admiral Yamamoto, architect of Pearl Harbor.",
              tr: "Şifre kırıcılar, Pearl Harbor baskınının mimarı Amiral Yamamoto’nun uçuş planını öğrenir." }],
      [.48, { en: "American P-38s shoot down his plane over Bougainville, a year to the day after Doolittle’s raid.",
              tr: "Amerikan P-38’leri, Doolittle akınından tam bir yıl sonra, uçağını Bougainville üzerinde düşürür." }]
    ] },
  { s: "conf", d: 10,
    p: { n: 6, flags: ["uk", "us"], mood: "formal", room: "office" },
    cap: { en: "BERMUDA · 19–30 APRIL 1943", tr: "BERMUDA · 19–30 NİSAN 1943" },
    sub: [
      [.05, { en: "On 19 April, British and American officials meet in Bermuda to discuss the refugee crisis.",
              tr: "19 Nisan’da İngiliz ve Amerikalı yetkililer mülteci sorununu Bermuda’da görüşmeye başlar." }],
      [.52, { en: "They agree to almost nothing. The same day, in Warsaw, the ghetto rises.",
              tr: "Neredeyse hiçbir karar çıkmaz. Aynı gün Varşova’da getto ayaklanır." }]
    ] },
  { s: "barricade", d: 11,
    p: { fires: 3, n: 5, ruins: true },
    cap: { en: "THE WARSAW GHETTO · 19 APRIL 1943", tr: "VARŞOVA GETTOSU · 19 NİSAN 1943" },
    sub: [
      [.04, { en: "On the eve of Passover, German troops enter the ghetto to deport the last Jews.",
              tr: "Hamursuz Bayramı arifesinde Alman birlikleri son Yahudileri sürmek için gettoya girer." }],
      [.44, { en: "Young fighters of the Jewish Combat Organization open fire. They hold out for almost a month.",
              tr: "Yahudi Savaş Örgütü’nün genç savaşçıları ateş açar. Yaklaşık bir ay direnirler." }]
    ] },
  { s: "memorial", d: 12,
    p: { candles: 7, star: true, stone: true, names: ["MIŁA 18"],
         inscription: { en: "The Warsaw Ghetto Uprising · 19 April – 16 May 1943", tr: "Varşova Gettosu Ayaklanması · 19 Nisan – 16 Mayıs 1943" } },
    cap: { en: "THE WARSAW GHETTO · 23 APRIL 1943", tr: "VARŞOVA GETTOSU · 23 NİSAN 1943" },
    sub: [
      // Mordechai Anielewicz to Yitzhak Zuckerman, 23 April 1943 (Yad Vashem translation).
      [.04, { en: "ANIELEWICZ, in his last letter: “The dream of my life has risen to become fact… Jewish armed resistance and revenge are facts.”",
              tr: "ANIELEWICZ, son mektubunda: “Hayatımın düşü gerçeğe dönüştü… Yahudi silahlı direnişi ve intikamı artık birer gerçek.”" }],
      [.58, { en: "He dies on 8 May in the bunker at Miła 18. On 16 May, the Germans blow up the Great Synagogue.",
              tr: "8 Mayıs’ta Miła 18’deki sığınakta ölür. 16 Mayıs’ta Almanlar Büyük Sinagog’u havaya uçurur." }]
    ] }
] };

/* -------------------------------------------------------------------- MAY 1943 */
F["1943-05"] = { shots: [
  { s: "title", d: 3.6, p: { t: { en: "MAY 1943", tr: "MAYIS 1943" },
                             subT: { en: "Masters of the Shores", tr: "Kıyıların Hâkimleri" } } },
  { s: "map", d: 10,
    p: { region: "med",
         title: { en: "THE END IN AFRICA · MAY 1943", tr: "AFRİKA’DA SON · MAYIS 1943" },
         arrows: [{ from: [8.6, 36.3], to: "bizerte", side: "allied" },
                  { from: [9.1, 36.1], to: "tunis", side: "allied" },
                  { from: [10.3, 35.6], to: [10.85, 36.65], side: "allied" }],
         labels: ["tunis", "bizerte", "kasserine", "malta", "palermo",
                  { at: [11.05, 37.05], t: { en: "Cape Bon", tr: "Bon Burnu" } }],
         seas: true },
    sub: [
      [.05, { en: "Allied armies close in from west and south. Tunis and Bizerte fall on 7 May.",
              tr: "Müttefik orduları batıdan ve güneyden yaklaşır. Tunus ve Bizerte 7 Mayıs’ta düşer." }],
      [.5, { en: "On 13 May, the last Axis troops in Africa surrender, around a quarter of a million men.",
             tr: "13 Mayıs’ta Afrika’daki son Mihver birlikleri teslim olur; çeyrek milyon kadar asker." }]
    ] },
  { s: "march", d: 10, look: "sepia",
    p: { n: 14, mood: "prisoners", dir: 1 },
    cap: { en: "TUNISIA · 13 MAY 1943", tr: "TUNUS · 13 MAYIS 1943" },
    sub: [
      // General Alexander to Churchill, 13 May 1943 (SPEC Appendix A).
      [.04, { en: "ALEXANDER, to Churchill: “Sir, it is my duty to report that the Tunisian campaign is over…”",
              tr: "ALEXANDER, Churchill’e: “Efendim, Tunus seferinin sona erdiğini bildirmek görevimdir…”" }],
      [.52, { en: "ALEXANDER: “We are masters of the North African shores.”",
              tr: "ALEXANDER: “Kuzey Afrika kıyılarının hâkimiyiz.”" }]
    ] },
  { s: "conf", d: 8,
    p: { n: 5, flags: ["us", "uk"], mood: "formal", room: "office" },
    cap: { en: "THE TRIDENT CONFERENCE, WASHINGTON · 12–25 MAY 1943", tr: "TRIDENT KONFERANSI, WASHINGTON · 12–25 MAYIS 1943" },
    sub: [
      [.06, { en: "In Washington, Roosevelt and Churchill fix the invasion of France for 1 May 1944.",
              tr: "Washington’da Roosevelt ve Churchill, Fransa çıkarmasını 1 Mayıs 1944’e bağlar." }]
    ] },
  { s: "air", d: 10,
    p: { skyMode: "night", kind: "lancaster", bombers: 4, flak: true },
    cap: { en: "THE MÖHNE AND EDER DAMS · 16–17 MAY 1943", tr: "MÖHNE VE EDER BARAJLARI · 16–17 MAYIS 1943" },
    sub: [
      [.05, { en: "Nineteen Lancasters attack the Ruhr dams by moonlight; eight do not return.",
              tr: "On dokuz Lancaster ay ışığında Ruhr barajlarına saldırır; sekizi geri dönmez." }],
      [.48, { en: "Two dams burst. The floods kill some 1,300–1,600 people, many of them forced labourers.",
              tr: "İki baraj yıkılır. Sel 1.300–1.600 kişiyi öldürür; aralarında çok sayıda zorla çalıştırılan işçi var." }]
    ] },
  { s: "naval", d: 12,
    p: { skyMode: "day", convoy: true, ships: 5, types: ["cargo", "cargo", "warship", "warship", "uboat"], sink: true, sinkIdx: 4, planes: 2 },
    cap: { en: "NORTH ATLANTIC · MAY 1943", tr: "KUZEY ATLANTİK · MAYIS 1943" },
    sub: [
      [.03, { en: "Escort groups, long-range aircraft and broken codes turn the battle of the Atlantic.",
              tr: "Refakat grupları, uzun menzilli uçaklar ve çözülen şifreler Atlantik’te dengeyi bozar." }],
      [.4, { en: "In May, over 40 U-boats are lost, one with Dönitz’s son aboard.",
             tr: "Mayısta 40’ı aşkın denizaltı batar; birinde Dönitz’in oğlu vardır." }],
      [.7, { en: "On 24 May, Dönitz withdraws his U-boats from the North Atlantic.",
             tr: "24 Mayıs’ta Dönitz denizaltılarını Kuzey Atlantik’ten çeker." }]
    ] }
] };

/* ------------------------------------------------------------------- JUNE 1943 */
F["1943-06"] = { shots: [
  { s: "title", d: 3.6, p: { t: { en: "JUNE 1943", tr: "HAZİRAN 1943" },
                             subT: { en: "The Calm Before Kursk", tr: "Kursk’tan Önceki Sessizlik" } } },
  { s: "map", d: 11,
    p: { region: "east",
         title: { en: "OPERATION CITADEL, THE PLAN · JUNE 1943", tr: "KALE HAREKÂTI PLANI · HAZİRAN 1943" },
         front: [[34.2, 54.5], [35.9, 53.9], [36.9, 53.3], [36.4, 52.4], [35.1, 52.4], [34.5, 52.1],
                 [34.7, 51.5], [35.3, 51.0], [36.3, 50.8], [36.7, 50.5], [36.9, 49.8], [37.4, 49.2]],
         arrows: [{ from: [36.2, 52.8], to: "kursk", side: "axis" },
                  { from: [36.3, 50.6], to: "kursk", side: "axis" }],
         labels: ["kursk", "orel", "belgorod", "kharkiv"],
         rivers: ["donets"] },
    sub: [
      [.04, { en: "Hitler plans to pinch off the great bulge around Kursk, but postpones again and again.",
              tr: "Hitler, Kursk çevresindeki büyük çıkıntıyı kıskaca almayı planlar, ama saldırıyı sürekli erteler." }],
      [.5, { en: "He is waiting for new Tiger and Panther tanks. The Red Army uses every week.",
             tr: "Yeni Tiger ve Panther tanklarını beklemektedir. Kızıl Ordu her haftayı değerlendirir." }]
    ] },
  { s: "tanks", d: 10,
    p: { kind: "tiger", n: 4, dust: true, dir: 1 },
    cap: { en: "ARMY GROUP SOUTH · JUNE 1943", tr: "GÜNEY ORDULAR GRUBU · HAZİRAN 1943" },
    sub: [
      // Paraphrase (no quotation marks) of Hitler's remark to Guderian, 10 May 1943, from Guderian's memoirs.
      [.04, { en: "In May, Hitler had admitted to Guderian, as the general recalled, that the attack turned his stomach.",
              tr: "Guderian’ın anlattığına göre Hitler, mayısta ona bu saldırıyı düşündükçe midesinin bulandığını söylemişti." }],
      [.58, { en: "Soviet intelligence, meanwhile, knows the outline of the German plan.",
              tr: "Sovyet istihbaratı ise Alman planının ana hatlarını bilmektedir." }]
    ] },
  { s: "march", d: 9,
    p: { n: 12, mood: "weary", dir: -1 },
    cap: { en: "THE KURSK SALIENT · JUNE 1943", tr: "KURSK ÇIKINTISI · HAZİRAN 1943" },
    sub: [
      [.05, { en: "Soldiers and hundreds of thousands of civilians dig belt after belt of defences.",
              tr: "Askerler ve yüz binlerce sivil, kat kat savunma hattı kazar." }],
      [.52, { en: "The Red Army will meet the attack in depth, then strike back.",
              tr: "Kızıl Ordu saldırıyı derinlemesine karşılayıp ardından karşı taarruza geçecek." }]
    ] },
  { s: "air", d: 10,
    p: { skyMode: "day", kind: "b17", bombers: 6, fighters: 3, contrails: true, flak: true },
    cap: { en: "THE POINTBLANK DIRECTIVE · 10 JUNE 1943", tr: "POINTBLANK DİREKTİFİ · 10 HAZİRAN 1943" },
    sub: [
      [.05, { en: "The Allies aim their bombers first at the German fighter force and its factories.",
              tr: "Müttefikler bombardıman uçaklarını önce Alman avcı gücüne ve fabrikalarına yöneltir." }],
      [.5, { en: "The RAF bombs by night and the Americans by day, around the clock.",
             tr: "RAF geceleri, Amerikalılar gündüzleri bombalar; saldırı gece gündüz sürer." }]
    ] },
  { s: "landing", d: 9,
    p: { jungle: true, craft: 5, beach: "sand" },
    cap: { en: "RENDOVA AND NEW GEORGIA · 30 JUNE 1943", tr: "RENDOVA VE YENİ GEORGIA · 30 HAZİRAN 1943" },
    sub: [
      [.05, { en: "In the Pacific, Operation Cartwheel begins, a two-pronged drive on Rabaul.",
              tr: "Pasifik’te Rabaul’u iki koldan hedef alan Çark Harekâtı başlar." }],
      [.5, { en: "US troops land in New Georgia; MacArthur’s forces advance in New Guinea.",
             tr: "ABD birlikleri Yeni Georgia’ya çıkar; MacArthur’un kuvvetleri Yeni Gine’de ilerler." }]
    ] }
] };

/* ------------------------------------------------------------------- JULY 1943 */
F["1943-07"] = { shots: [
  { s: "title", d: 3.6, p: { t: { en: "JULY 1943", tr: "TEMMUZ 1943" },
                             subT: { en: "Steel and Fire", tr: "Çelik ve Ateş" } } },
  { s: "map", d: 10.5,
    p: { region: "east",
         title: { en: "THE BATTLE OF KURSK · 5–23 JULY 1943", tr: "KURSK MUHAREBESİ · 5–23 TEMMUZ 1943" },
         front: [[34.2, 54.5], [35.9, 53.9], [36.9, 53.3], [36.4, 52.4], [35.1, 52.4], [34.5, 52.1],
                 [34.7, 51.5], [35.3, 51.0], [36.3, 50.8], [36.7, 50.5], [36.9, 49.8], [37.4, 49.2]],
         arrows: [{ from: [36.2, 52.8], to: [36.35, 52.25], side: "axis" },
                  { from: [36.3, 50.6], to: [36.45, 51.0], side: "axis" },
                  { from: [35.3, 54.1], to: "orel", side: "allied" },
                  { from: [37.4, 53.0], to: "orel", side: "allied" }],
         labels: ["kursk", "orel", "belgorod", { at: [36.47, 51.04], t: { en: "Prokhorovka", tr: "Prohorovka" } }] },
    sub: [
      [.05, { en: "On 5 July the Germans attack the bulge from north and south, into the Soviet defences.",
              tr: "5 Temmuz’da Almanlar çıkıntıya kuzeyden ve güneyden, Sovyet savunmasının içine saldırır." }],
      [.5, { en: "In the north they stall within days. In the south they grind forward toward Prokhorovka.",
             tr: "Kuzeyde birkaç günde tıkanırlar. Güneyde Prohorovka’ya doğru güçlükle ilerlerler." }]
    ] },
  { s: "tanks", d: 12,
    p: { kind: "mixed", n: 6, dust: true, wrecks: true, dir: 1 },
    cap: { en: "PROKHOROVKA · 12 JULY 1943", tr: "PROHOROVKA · 12 TEMMUZ 1943" },
    sub: [
      [.04, { en: "A Soviet tank army charges the SS panzer corps and loses hundreds of tanks.",
              tr: "Bir Sovyet tank ordusu SS zırhlı kolordusuna saldırır, yüzlerce tank yitirir." }],
      [.37, { en: "German losses are light; the legend of a giant tank duel is not borne out.",
              tr: "Alman kayıpları azdır; dev bir tank düellosu efsanesi kayıtlarla doğrulanmaz." }],
      [.7, { en: "Yet the offensive is spent. On 13 July, Hitler calls off Citadel.",
             tr: "Yine de taarruz tükenmiştir. 13 Temmuz’da Hitler harekâtı durdurur." }]
    ] },
  { s: "landing", d: 10, look: "dawn",
    p: { beach: "sand", craft: 6, smoke: true },
    cap: { en: "SICILY · 10 JULY 1943", tr: "SİCİLYA · 10 TEMMUZ 1943" },
    sub: [
      [.05, { en: "British and American armies land in Sicily, the largest seaborne assault yet.",
              tr: "İngiliz ve Amerikan orduları Sicilya’ya çıkar; bugüne dek en büyük denizden çıkarma." }],
      [.5, { en: "Palermo falls on 22 July. By mid-August the Germans slip across to the mainland.",
             tr: "Palermo 22 Temmuz’da düşer. Ağustos ortasında Almanlar anakaraya sıvışır." }]
    ] },
  { s: "conf", d: 12,
    p: { n: 8, flags: ["it"], mood: "tense", room: "palace" },
    cap: { en: "PALAZZO VENEZIA, ROME · 24–25 JULY 1943", tr: "VENEDİK SARAYI, ROMA · 24–25 TEMMUZ 1943" },
    sub: [
      [.04, { en: "Through the night, the Fascist Grand Council votes against Mussolini.",
              tr: "Faşist Büyük Konsey, gece boyu süren toplantıda Mussolini’ye karşı oy verir." }],
      [.38, { en: "Next day the king dismisses him and has him arrested. Rome celebrates in the streets.",
              tr: "Ertesi gün kral onu görevden alıp tutuklatır. Roma sokaklarda kutlama yapar." }],
      // Badoglio's radio proclamation, 25 July 1943: "La guerra continua."
      [.76, { en: "BADOGLIO, on the radio: “The war continues.”",
              tr: "BADOGLIO, radyoda: “Savaş devam ediyor.”" }]
    ] },
  { s: "ruins", d: 10,
    p: { skyMode: "dawn", smoke: true, n: 4 },
    cap: { en: "HAMBURG · 27–28 JULY 1943", tr: "HAMBURG · 27–28 TEMMUZ 1943" },
    sub: [
      [.05, { en: "RAF bombs ignite a firestorm in Hamburg’s working-class districts.",
              tr: "RAF bombaları Hamburg’un işçi mahallelerinde bir ateş fırtınası başlatır." }],
      [.45, { en: "Across the raids of late July, some 34,000–42,000 people die; hundreds of thousands flee.",
              tr: "Temmuz sonundaki akınlarda 34.000–42.000 kişi ölür; yüz binlercesi kenti terk eder." }]
    ] }
] };

/* ----------------------------------------------------------------- AUGUST 1943 */
F["1943-08"] = { shots: [
  { s: "title", d: 3.6, p: { t: { en: "AUGUST 1943", tr: "AĞUSTOS 1943" },
                             subT: { en: "The First Salute", tr: "İlk Selam Atışı" } } },
  { s: "memorial", d: 10,
    p: { candles: 6, star: true, stone: true, fence: true, names: ["TREBLINKA"],
         inscription: { en: "Treblinka · 2 August 1943", tr: "Treblinka · 2 Ağustos 1943" } },
    cap: { en: "TREBLINKA · 2 AUGUST 1943", tr: "TREBLİNKA · 2 AĞUSTOS 1943" },
    sub: [
      [.05, { en: "Prisoners at Treblinka seize weapons and set the camp ablaze. Some 200 escape.",
              tr: "Treblinka’daki mahkûmlar silah ele geçirip kampı ateşe verir. 200 kadarı kaçmayı başarır." }],
      [.5, { en: "About 70 survive the war. In all, 700,000–900,000 people were murdered at Treblinka.",
             tr: "Savaştan 70 kadarı sağ çıkacak. Treblinka’da toplam 700.000–900.000 kişi katledildi." }]
    ] },
  { s: "map", d: 10,
    p: { region: "east",
         title: { en: "FROM OREL TO KHARKIV · AUGUST 1943", tr: "OREL’DEN HARKOV’A · AĞUSTOS 1943" },
         front: [[34.2, 54.5], [35.9, 53.9], [36.9, 53.3], [36.4, 52.4], [35.1, 52.4], [34.5, 52.1],
                 [34.7, 51.5], [35.3, 51.0], [36.3, 50.8], [36.7, 50.5], [36.9, 49.8], [37.4, 49.2]],
         frontTo: [[33.5, 54.3], [34.3, 53.9], [34.8, 53.3], [34.9, 52.6], [34.6, 52.0], [34.3, 51.4],
                   [34.8, 50.9], [35.4, 50.4], [35.9, 50.0], [36.1, 49.7], [36.9, 49.3], [37.4, 49.2]],
         arrows: [{ from: [36.6, 53.7], to: "orel", side: "allied" },
                  { from: [36.5, 50.9], to: "kharkiv", via: [[35.9, 50.4]], side: "allied" }],
         labels: ["moscow", "orel", "kursk", "belgorod", "kharkiv"],
         rivers: ["donets", "dnieper"] },
    sub: [
      [.05, { en: "After Kursk, the Red Army strikes the Orel bulge and the Belgorod–Kharkiv front.",
              tr: "Kursk’un ardından Kızıl Ordu, Orel çıkıntısına ve Belgorod–Harkov cephesine yüklenir." }],
      [.5, { en: "Orel and Belgorod fall on 5 August. Kharkiv, fought over four times, is freed on the 23rd.",
             tr: "Orel ve Belgorod 5 Ağustos’ta, dört kez el değiştiren Harkov 23’ünde kurtarılır." }]
    ] },
  { s: "city", d: 8.5,
    p: { skyMode: "night", landmark: "kremlin", fireworks: true, crowd: 2, lights: 1 },
    cap: { en: "MOSCOW · 5 AUGUST 1943", tr: "MOSKOVA · 5 AĞUSTOS 1943" },
    sub: [
      [.06, { en: "Moscow’s guns fire the first victory salute of the war, for Orel and Belgorod.",
              tr: "Moskova’nın topları, Orel ve Belgorod için savaşın ilk zafer selamını atar." }],
      [.55, { en: "Hundreds more will follow before the war is over.",
              tr: "Savaş bitene dek yüzlercesi daha gelecek." }]
    ] },
  { s: "air", d: 10,
    p: { skyMode: "night", kind: "lancaster", bombers: 6, flak: true },
    cap: { en: "PEENEMÜNDE · 17–18 AUGUST 1943", tr: "PEENEMÜNDE · 17–18 AĞUSTOS 1943" },
    sub: [
      [.05, { en: "Nearly 600 RAF bombers strike Peenemünde, Germany’s rocket base on the Baltic.",
              tr: "600’e yakın RAF uçağı, Almanya’nın Baltık kıyısındaki roket üssü Peenemünde’yi vurur." }],
      [.5, { en: "Forty bombers are lost. Hundreds of forced labourers die in their barracks nearby.",
             tr: "Kırk uçak düşürülür. Yakındaki barakalarında yüzlerce zorla çalıştırılan işçi ölür." }]
    ] },
  { s: "conf", d: 10,
    p: { n: 5, flags: ["us", "uk", "ca"], mood: "formal", room: "palace" },
    cap: { en: "QUEBEC · 17–24 AUGUST 1943", tr: "QUEBEC · 17–24 AĞUSTOS 1943" },
    sub: [
      [.05, { en: "At Quebec, Roosevelt and Churchill confirm the invasion of France for May 1944.",
              tr: "Quebec’te Roosevelt ve Churchill, Fransa çıkarmasını 1944 Mayısı için onaylar." }],
      [.5, { en: "Canada’s Mackenzie King is the host. In Sicily, the campaign ends on 17 August.",
             tr: "Ev sahibi Kanada Başbakanı Mackenzie King’dir. Sicilya’da harekât 17 Ağustos’ta sona erer." }]
    ] }
] };

/* -------------------------------------------------------------- SEPTEMBER 1943 */
F["1943-09"] = { shots: [
  { s: "title", d: 3.6, p: { t: { en: "SEPTEMBER 1943", tr: "EYLÜL 1943" },
                             subT: { en: "Italy Changes Sides", tr: "İtalya Saf Değiştiriyor" } } },
  { s: "conf", d: 9,
    p: { n: 4, sign: true, flags: ["us", "uk", "it"], mood: "tense", room: "tent" },
    cap: { en: "CASSIBILE, SICILY · 3 SEPTEMBER 1943", tr: "CASSIBILE, SİCİLYA · 3 EYLÜL 1943" },
    sub: [
      [.05, { en: "In a tent in an olive grove, an Italian general secretly signs an armistice.",
              tr: "Bir zeytinlikteki çadırda bir İtalyan generali gizlice mütareke imzalar." }],
      [.5, { en: "The same day, Montgomery’s Eighth Army crosses to the toe of Italy.",
             tr: "Aynı gün Montgomery’nin 8. Ordusu İtalya çizmesinin burnuna geçer." }]
    ] },
  { s: "radio", d: 10,
    p: { mic: true, family: true, dial: true },
    cap: { en: "RADIO ALGIERS · 8 SEPTEMBER 1943 · 6.30 P.M.", tr: "CEZAYİR RADYOSU · 8 EYLÜL 1943 · 18.30" },
    sub: [
      // Eisenhower's broadcast announcing the armistice, 8 September 1943.
      [.04, { en: "EISENHOWER, on the radio: “The Italian Government has surrendered its armed forces unconditionally.”",
              tr: "EISENHOWER, radyoda: “İtalyan Hükûmeti silahlı kuvvetlerini kayıtsız şartsız teslim etmiştir.”" }],
      [.56, { en: "Within days, German troops disarm the Italian army and seize Rome.",
              tr: "Birkaç günde Almanlar İtalyan ordusunu silahsızlandırır, Roma’yı ele geçirir." }]
    ] },
  { s: "landing", d: 10, look: "dawn",
    p: { beach: "sand", craft: 6, smoke: true, tracers: true },
    cap: { en: "SALERNO · 9 SEPTEMBER 1943", tr: "SALERNO · 9 EYLÜL 1943" },
    sub: [
      [.05, { en: "Allied troops land at Salerno. The Germans are waiting for them.",
              tr: "Müttefik birlikleri Salerno’ya çıkar. Almanlar onları beklemektedir." }],
      [.45, { en: "German counterattacks nearly throw them back into the sea before the beachhead holds.",
              tr: "Alman karşı saldırıları onları neredeyse denize döker; sonunda çıkarma başı tutunur." }]
    ] },
  { s: "airborne", d: 8.5,
    p: { skyMode: "day", planes: 2, gliders: 8, ground: "mountain" },
    cap: { en: "GRAN SASSO · 12 SEPTEMBER 1943", tr: "GRAN SASSO · 12 EYLÜL 1943" },
    sub: [
      [.06, { en: "German glider troops free Mussolini from a mountain hotel on the Gran Sasso.",
              tr: "Alman planörcü birlikler, Gran Sasso’daki bir dağ otelinden Mussolini’yi kurtarır." }],
      [.55, { en: "Hitler sets him up as head of a puppet state in the north.",
              tr: "Hitler onu kuzeyde kukla bir devletin başına geçirir." }]
    ] },
  { s: "map", d: 12,
    p: { region: "turkey",
         title: { en: "THE DODECANESE · SEPTEMBER–NOVEMBER 1943", tr: "ONİKİ ADA · EYLÜL–KASIM 1943" },
         arrows: [{ from: "cyprus", to: "kos", via: [[29.8, 35.9]], side: "allied" },
                  { from: "athens", to: "kos", via: [[25.6, 36.9]], side: "axis" },
                  { from: "kos", to: "leros", side: "axis" }],
         labels: ["rhodes", "kos", "leros", "samos", "izmir", "athens"],
         countries: ["turkiye", "greece"], seas: true },
    sub: [
      [.04, { en: "British troops land on Kos, Leros and Samos, islands just off the Turkish coast.",
              tr: "İngilizler, Türkiye kıyısının hemen açığında İstanköy, İleriye ve Sisam’a çıkar." }],
      [.38, { en: "Germany holds Rhodes and rules the air. Kos falls on 3 October, Leros on 16 November.",
              tr: "Almanya Rodos’u tutar, havaya hâkimdir. İstanköy 3 Ekim’de, İleriye 16 Kasım’da düşer." }],
      [.74, { en: "Hundreds of survivors escape to the Turkish shore.",
              tr: "Yüzlerce hayatta kalan, Türkiye kıyılarına kaçar." }]
    ] }
] };

})(window.WW2FILMS);
