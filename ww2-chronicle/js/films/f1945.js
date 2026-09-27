/* WW2 Chronicle — month films for 1945 (nine films, 1945-01 … 1945-09).
   Film scripts for the cinema engine: scene names and params follow the
   SPEC.md scene registry only. Speech and quoted documents carry an
   ALL-CAPS speaker head in both languages; everything else is narration.
   Holocaust passages use only the quiet memorial / empty-train treatment;
   Trinity, Hiroshima and Nagasaki use only the "flash" protocol — silent,
   drained, human, never triumphant. Contested figures are given as ranges. */
window.WW2FILMS = window.WW2FILMS || {};
(function (F) {

/* ---------------------------------------------------------------- JANUARY */
F["1945-01"] = { shots: [
  { s: "title", d: 3.6, p: {
      t:    { en: "JANUARY 1945", tr: "OCAK 1945" },
      subT: { en: "Snow on the Rails", tr: "Raylarda Kar" } } },
  { s: "tanks", d: 10, p: { n: 6, snow: 1, dir: -1 },
    sub: [
      [0.04, { en: "12 January. From its bridgeheads on the Vistula, the Red Army opens its winter offensive.",
               tr: "12 Ocak. Kızıl Ordu, Vistül’deki köprübaşlarından kış taarruzunu başlatır." }],
      [0.52, { en: "In under three weeks it drives some 480 kilometres, to the Oder — about 70 kilometres from Berlin.",
               tr: "Üç haftadan kısa sürede 480 kilometre kadar ilerleyip Oder’e dayanır — Berlin’e 70 kilometre kala." }]
    ] },
  { s: "city", d: 9, p: { skyMode: "dawn", snow: 1, landmark: "none" },
    sub: [
      [0.04, { en: "17 January. Soviet and Polish troops enter Warsaw. They find ruins, and silence.",
               tr: "17 Ocak. Sovyet ve Polonya birlikleri Varşova’ya girer. Buldukları yıkıntı ve sessizliktir." }],
      [0.52, { en: "Some 85 percent of its buildings have been destroyed.",
               tr: "Binalarının yaklaşık yüzde 85’i yok edilmiştir." }]
    ] },
  { s: "city", d: 8, p: { skyMode: "night", snow: 1, landmark: "none" },
    sub: [
      [0.05, { en: "18 January. In Budapest, Pest falls; Soviet troops free 50,000 to 70,000 Jews in the ghetto.",
               tr: "18 Ocak. Budapeşte’de Peşte düşer; Sovyetler gettodaki 50.000 ile 70.000 arası Yahudiyi kurtarır." }],
      [0.55, { en: "Buda, on its hills, holds out for another month.",
               tr: "Tepelerdeki Buda bir ay daha direnir." }]
    ] },
  { s: "train", d: 10, p: { grim: 1, snow: 1, dir: 1 },
    sub: [
      [0.04, { en: "17–21 January. As the front nears, the SS drives some 58,000 prisoners out of Auschwitz, west through the snow.",
               tr: "17–21 Ocak. Cephe yaklaşırken SS, 58.000 kadar tutsağı Auschwitz’ten çıkarıp karlar içinde batıya sürer." }],
      [0.54, { en: "On foot, then in open freight wagons. Thousands die on these death marches.",
               tr: "Önce yaya, sonra üstü açık yük vagonlarında. Bu ölüm yürüyüşlerinde binlerce kişi can verir." }]
    ] },
  { s: "memorial", d: 12, p: { candles: 12, names: 1, fence: 1 },
    sub: [
      [0.03, { en: "27 January. Soviet soldiers reach Auschwitz. About 7,000 prisoners are still alive there.",
               tr: "27 Ocak. Sovyet askerleri Auschwitz’e ulaşır. Kampta hâlâ yaşayan 7.000 kadar tutsak vardır." }],
      [0.37, { en: "Some 1.1 million people were murdered here. About one million of them were Jews.",
               tr: "Burada yaklaşık 1,1 milyon insan öldürüldü. Bunların bir milyon kadarı Yahudiydi." }],
      [0.69, { en: "Poles, Roma and Soviet prisoners of war were murdered here too.",
               tr: "Polonyalılar, Romanlar ve Sovyet savaş esirleri de burada öldürüldü." }]
    ] }
] };

/* --------------------------------------------------------------- FEBRUARY */
F["1945-02"] = { shots: [
  { s: "title", d: 3.6, p: {
      t:    { en: "FEBRUARY 1945", tr: "ŞUBAT 1945" },
      subT: { en: "The Map Table", tr: "Harita Masası" } } },
  { s: "conf", d: 12, p: { n: 3, mood: "formal", flags: ["us", "uk", "su"], sign: 1 },
    sub: [
      [0.03, { en: "4–11 February. At Yalta, Roosevelt, Churchill and Stalin shape the postwar world.",
               tr: "4–11 Şubat. Yalta’da Roosevelt, Churchill ve Stalin savaş sonrası dünyayı biçimlendirir." }],
      [0.33, { en: "Germany to be split into zones; Poland moved west; Moscow to enter the war on Japan.",
               tr: "Almanya bölgelere ayrılacak, Polonya batıya kayacak, Moskova Japonya’ya savaş açacak." }],
      [0.63, { en: "Only states at war by 1 March may found the UN. On 23 February, Türkiye declares war on Germany and Japan.",
               tr: "BM’nin kurucuları 1 Mart’a dek savaşa girenler olacak. Türkiye 23 Şubat’ta Almanya ve Japonya’ya savaş açar." }]
    ] },
  { s: "city", d: 10, p: { skyMode: "red", burn: 1, landmark: "none" },
    sub: [
      [0.04, { en: "13–15 February. British and American bombers strike Dresden, crowded with refugees from the east.",
               tr: "13–15 Şubat. İngiliz ve Amerikan bombardıman uçakları, doğudan kaçan mültecilerle dolu Dresden’i vurur." }],
      [0.52, { en: "A firestorm engulfs the old city. A historians’ commission later puts the dead at 22,700 to 25,000.",
               tr: "Eski şehri ateş fırtınası yutar. Tarihçiler komisyonuna göre 22.700 ile 25.000 kişi ölür." }]
    ] },
  { s: "memorial", d: 8, p: { candles: 6 },
    sub: [
      [0.05, { en: "3 February–3 March. The battle for Manila.",
               tr: "3 Şubat–3 Mart. Manila muharebesi." }],
      [0.36, { en: "Some 100,000 Filipino civilians die — in the crossfire, and in massacres by Japanese troops.",
               tr: "Yaklaşık 100.000 Filipinli sivil ölür — çatışmaların arasında ve Japon askerlerinin katliamlarında." }]
    ] },
  { s: "landing", d: 10, p: { craft: 6, tracers: 1, smoke: 1 },
    sub: [
      [0.04, { en: "19 February. US Marines land on Iwo Jima — 21 square kilometres of black volcanic sand.",
               tr: "19 Şubat. ABD deniz piyadeleri Iwo Jima’ya çıkar — 21 kilometrekarelik siyah volkanik kum." }],
      [0.52, { en: "Some 21,000 Japanese defenders wait underground, in tunnels. Almost none will survive.",
               tr: "Yaklaşık 21.000 Japon savunucu yeraltında, tünellerde beklemektedir. Neredeyse hiçbiri sağ kalmayacak." }]
    ] },
  { s: "flagraise", d: 11, p: { hill: 1, n: 6 },
    sub: [
      [0.04, { en: "23 February. Marines raise the Stars and Stripes on Mount Suribachi. The battle has a month still to run.",
               tr: "23 Şubat. Deniz piyadeleri Suribachi Dağı’na ABD bayrağını diker. Muharebenin bitmesine daha bir ay var." }],
      [0.5,  { en: "NIMITZ, after the battle: “Among the Americans who served on Iwo Island, uncommon valor was a common virtue.”",
               tr: "NIMITZ, muharebeden sonra: “Iwo Adası’nda görev yapan Amerikalılar arasında olağanüstü cesaret olağan bir erdemdi.”" }]
    ] }
] };

/* ------------------------------------------------------------------ MARCH */
F["1945-03"] = { shots: [
  { s: "title", d: 3.6, p: {
      t:    { en: "MARCH 1945", tr: "MART 1945" },
      subT: { en: "Bridges and Fire", tr: "Köprüler ve Ateş" } } },
  { s: "tanks", d: 10, p: { n: 4, dir: 1 },
    sub: [
      [0.04, { en: "7 March. At Remagen, American troops find a Rhine bridge still standing, and rush across before it can be blown.",
               tr: "7 Mart. Remagen’de Amerikalılar Ren üzerinde yıkılmamış bir köprü bulur ve havaya uçurulmadan karşıya atılır." }],
      [0.52, { en: "The Ludendorff Bridge stands for ten days, then collapses into the river. By then the bridgehead is secure.",
               tr: "Ludendorff Köprüsü on gün dayanır, sonra nehre çöker. O zamana dek köprübaşı sağlama alınmıştır." }]
    ] },
  { s: "city", d: 9, p: { skyMode: "red", burn: 1, landmark: "none" },
    sub: [
      [0.04, { en: "Night of 9–10 March. 279 B-29s fly low over Tokyo and drop incendiaries on its wooden districts.",
               tr: "9–10 Mart gecesi. 279 B-29, Tokyo’nun ahşap mahallelerine alçaktan yangın bombaları yağdırır." }],
      [0.52, { en: "Driven by the wind, the fire burns some 40 square kilometres in a single night.",
               tr: "Rüzgârın körüklediği yangın tek gecede 40 kilometrekare kadar alanı yakar." }]
    ] },
  { s: "memorial", d: 10, p: { candles: 10 },
    sub: [
      [0.04, { en: "More than 90,000 people die, perhaps over 100,000, most of them civilians — the deadliest air raid in history.",
               tr: "90.000’i aşkın, belki 100.000’den fazla insan ölür, çoğu sivil — tarihin en ölümcül hava saldırısı." }],
      [0.52, { en: "A million people are left homeless.",
               tr: "Bir milyon kişi evsiz kalır." }]
    ] },
  { s: "noir", d: 10, p: { desk: 1, lamp: 1, papers: 1, figure: 1 },
    sub: [
      [0.04, { en: "19 March. Hitler orders everything of use to the enemy — bridges, factories, power plants — destroyed.",
               tr: "19 Mart. Hitler, düşmanın işine yarayacak her şeyin — köprü, fabrika, santral — yıkılmasını emreder." }],
      [0.52, { en: "The Nero Decree. His armaments minister, Albert Speer, quietly works to keep it from being carried out.",
               tr: "Nero Emri. Silahlanma Bakanı Albert Speer, emrin uygulanmaması için sessizce çalışır." }]
    ] },
  { s: "landing", d: 9, p: { craft: 5, smoke: 1 },
    sub: [
      [0.04, { en: "22–24 March. The Allies cross the Rhine in force — Patton at Oppenheim, Montgomery near Wesel.",
               tr: "22–24 Mart. Müttefikler Ren’i büyük bir güçle geçer — Patton Oppenheim’da, Montgomery Wesel yakınında." }],
      [0.54, { en: "Germany’s last great natural barrier in the West is gone.",
               tr: "Almanya’nın batıdaki son büyük doğal engeli aşılmıştır." }]
    ] }
] };

/* ------------------------------------------------------------------ APRIL */
F["1945-04"] = { shots: [
  { s: "title", d: 3.6, p: {
      t:    { en: "APRIL 1945", tr: "NİSAN 1945" },
      subT: { en: "The Ring Closes", tr: "Çember Kapanıyor" } } },
  { s: "naval", d: 10, p: { ships: 5, types: ["warship", "carrier", "small", "warship", "small"], skyMode: "day", planes: 6, flash: 1, burnIdx: 2 },
    sub: [
      [0.04, { en: "1 April, Easter Sunday. American troops land on Okinawa, 550 kilometres from Japan’s home islands.",
               tr: "1 Nisan, Paskalya Pazarı. Amerikan birlikleri, Japon anayurduna 550 kilometre uzaklıktaki Okinava’ya çıkar." }],
      [0.52, { en: "Offshore, kamikazes strike the fleet in waves. By June, 36 ships are sunk and nearly 5,000 sailors dead.",
               tr: "Açıkta kamikazeler filoyu dalga dalga vurur. Haziran’a dek 36 gemi batar, 5.000’e yakın denizci ölür." }]
    ] },
  { s: "radio", d: 10, p: { mic: 1 },
    sub: [
      [0.04, { en: "12 April. At Warm Springs, Georgia, President Roosevelt dies. Harry Truman is sworn in that evening.",
               tr: "12 Nisan. Başkan Roosevelt, Georgia’daki Warm Springs’te ölür. Harry Truman aynı akşam yemin eder." }],
      [0.52, { en: "TRUMAN, to reporters the next day: “Boys, if you ever pray, pray for me now.”",
               tr: "TRUMAN, ertesi gün gazetecilere: “Çocuklar, eğer dua ediyorsanız, şimdi benim için dua edin.”" }]
    ] },
  { s: "memorial", d: 11, p: { candles: 8, fence: 1 },
    sub: [
      [0.04, { en: "April. Allied troops enter Buchenwald, Bergen-Belsen, Dachau. What they find is filmed and photographed.",
               tr: "Nisan. Müttefik askerleri Buchenwald’a, Bergen-Belsen’e, Dachau’ya girer. Buldukları filme alınır, fotoğraflanır." }],
      [0.52, { en: "EISENHOWER, after Ohrdruf, to Marshall: “The things I saw beggar description.”",
               tr: "EISENHOWER, Ohrdruf’tan sonra Marshall’a: “Gördüğüm şeyler tarifin ötesinde.”" }]
    ] },
  { s: "map", d: 12, p: {
      compass: 1,
      labels: [
        { x: 0.50, y: 0.39, t: { en: "Berlin", tr: "Berlin" }, s: 1.2 },
        { x: 0.67, y: 0.35, t: { en: "Seelow", tr: "Seelow" } },
        { x: 0.76, y: 0.24, t: { en: "ODER", tr: "ODER" } },
        { x: 0.26, y: 0.45, t: { en: "ELBE", tr: "ELBE" } },
        { x: 0.40, y: 0.76, t: { en: "Torgau", tr: "Torgau" } }
      ],
      arrows: [[0.82, 0.34, 0.57, 0.40], [0.72, 0.14, 0.54, 0.33], [0.74, 0.66, 0.55, 0.48],
               [0.64, 0.82, 0.44, 0.72], [0.16, 0.62, 0.37, 0.70]],
      dots: [[0.50, 0.44], [0.40, 0.70]],
      stain: { x: 0.50, y: 0.44, r: 0.12 } },
    sub: [
      [0.03, { en: "Vienna falls on the 13th. On the 16th, Soviet armies storm the Seelow Heights before Berlin.",
               tr: "Viyana 13’ünde düşer. 16’sında Sovyet orduları Berlin önündeki Seelow Tepeleri’ne saldırır." }],
      [0.4,  { en: "25 April. Berlin is encircled; Soviet and American troops meet on the Elbe at Torgau; and in San Francisco, the conference to found the United Nations opens.",
               tr: "25 Nisan. Berlin kuşatılır; Sovyet ve Amerikan askerleri Elbe’de, Torgau’da buluşur; San Francisco’da ise Birleşmiş Milletler’i kuracak konferans açılır." }]
    ] },
  { s: "noir", d: 9, p: { desk: 1, lamp: 1 },
    sub: [
      [0.04, { en: "28 April. Mussolini, caught fleeing toward Switzerland, is shot by Italian partisans.",
               tr: "28 Nisan. İsviçre’ye kaçarken yakalanan Mussolini, İtalyan partizanlarca kurşuna dizilir." }],
      [0.5,  { en: "30 April. In his bunker beneath the Chancellery, with Soviet troops close by, Hitler kills himself.",
               tr: "30 Nisan. Başbakanlık binasının altındaki sığınağında, Sovyet askerleri yakındayken Hitler intihar eder." }]
    ] }
] };

/* -------------------------------------------------------------------- MAY */
F["1945-05"] = { shots: [
  { s: "title", d: 3.6, p: {
      t:    { en: "MAY 1945", tr: "MAYIS 1945" },
      subT: { en: "Victory in Europe", tr: "Avrupa’da Zafer" } } },
  { s: "flagraise", d: 9, p: { ruins: 1, n: 3 },
    sub: [
      [0.04, { en: "2 May. Berlin surrenders. Over the Reichstag flies the red banner of the Soviet army.",
               tr: "2 Mayıs. Berlin teslim olur. Reichstag’ın üzerinde Sovyet ordusunun kızıl bayrağı dalgalanır." }],
      [0.54, { en: "The Berlin operation has cost the Red Army some 80,000 dead.",
               tr: "Berlin harekâtı Kızıl Ordu’ya 80.000 kadar ölüye mal olmuştur." }]
    ] },
  { s: "conf", d: 12, p: { n: 6, sign: 1, mood: "formal", flags: ["us", "uk", "su", "fr"] },
    sub: [
      [0.03, { en: "7 May, 02:41. At Reims, General Jodl signs Germany’s unconditional surrender.",
               tr: "7 Mayıs, 02.41. Reims’te General Jodl kayıtsız şartsız teslim belgesini imzalar." }],
      [0.33, { en: "Stalin insists on a second signing. At Karlshorst, Keitel signs late on 8 May — already the 9th in Moscow.",
               tr: "Stalin ikinci bir imza töreni ister. Keitel, 8 Mayıs gecesi Karlshorst’ta imzalar — Moskova’da tarih 9 Mayıs’tır." }],
      [0.72, { en: "9 May. The Red Army enters Prague, which rose against the Germans on the 5th.",
               tr: "9 Mayıs. 5 Mayıs’ta ayaklanan Prag’a Kızıl Ordu girer." }]
    ] },
  { s: "city", d: 11, p: { skyMode: "dusk", landmark: "bigben", crowd: 1, lights: 2, fireworks: 1, flags: 1 },
    sub: [
      [0.04, { en: "8 May, Victory in Europe Day. After nearly six years of blackout, London is floodlit.",
               tr: "8 Mayıs, Avrupa’da Zafer Günü. Altı yıla yakın karartmadan sonra Londra ışıl ışıl." }],
      [0.4,  { en: "CHURCHILL, from a Whitehall balcony: “This is your victory.”",
               tr: "CHURCHILL, Whitehall’da bir balkondan: “Bu sizin zaferiniz.”" }],
      [0.7,  { en: "THE CROWD: “No — it is yours!”",
               tr: "KALABALIK: “Hayır — sizin zaferiniz!”" }]
    ] },
  { s: "noir", d: 10, p: { desk: 1, lamp: 1, blinds: 1 },
    sub: [
      [0.04, { en: "The same day, in Sétif, in French Algeria, a victory march carrying Algerian flags ends in gunfire.",
               tr: "Aynı gün Fransız Cezayiri’ndeki Sétif’te, Cezayir bayraklı bir zafer yürüyüşü silah sesleriyle biter." }],
      [0.52, { en: "Rioters kill 102 Europeans; weeks of French reprisals follow. Estimates of the Algerian dead run from 3,000 to 45,000.",
               tr: "Ayaklanmada 102 Avrupalı ölür; ardından haftalarca misilleme gelir. Cezayirli ölü tahminleri 3.000 ile 45.000 arası." }]
    ] },
  { s: "landing", d: 9, p: { night: 1, tracers: 1, craft: 2, smoke: 1 },
    sub: [
      [0.04, { en: "On Okinawa there is no victory yet. American troops grind against the Shuri Line in the May rains.",
               tr: "Okinava’da henüz zafer yok. Amerikan birlikleri Mayıs yağmurları altında Shuri Hattı’nı zorluyor." }],
      [0.56, { en: "For Japan, the war goes on — alone.",
               tr: "Japonya için savaş sürüyor — artık tek başına." }]
    ] }
] };

/* ------------------------------------------------------------------- JUNE */
F["1945-06"] = { shots: [
  { s: "title", d: 3.6, p: {
      t:    { en: "JUNE 1945", tr: "HAZİRAN 1945" },
      subT: { en: "The Price of Peace", tr: "Barışın Bedeli" } } },
  { s: "noir", d: 12, p: { blinds: 1, lamp: 1, desk: 1, figure: 1 },
    sub: [
      [0.03, { en: "7 June, Moscow. Molotov tells Ambassador Selim Sarper the Soviet price for a new treaty.",
               tr: "7 Haziran, Moskova. Molotov, Büyükelçi Selim Sarper’e yeni antlaşmanın bedelini bildirir." }],
      [0.35, { en: "Kars and Ardahan handed back; Soviet bases on the Straits; the Montreux Convention revised.",
               tr: "Kars ve Ardahan’ın iadesi, Boğazlarda Sovyet üsleri, Montrö Sözleşmesi’nin değiştirilmesi." }],
      [0.68, { en: "Ankara refuses. Türkiye turns to the West — a choice that will shape its whole Cold War.",
               tr: "Ankara reddeder. Türkiye yönünü Batı’ya çevirir — Soğuk Savaş boyunca sürecek bir tercih." }]
    ] },
  { s: "memorial", d: 11, p: { candles: 10 },
    sub: [
      [0.04, { en: "22 June. The battle for Okinawa ends. Both commanders are dead — Buckner by shellfire, Ushijima by his own hand.",
               tr: "22 Haziran. Okinava muharebesi sona erer. İki komutan da ölmüştür — Buckner top ateşiyle, Ushijima kendi eliyle." }],
      [0.52, { en: "Between 40,000 and 150,000 Okinawan civilians have died, out of some 450,000.",
               tr: "Yaklaşık 450.000 kişilik ada halkından 40.000 ile 150.000 arası sivil hayatını kaybetmiştir." }]
    ] },
  { s: "conf", d: 12, p: { n: 8, sign: 1, flags: ["us", "uk", "su", "cn", "fr", "tr"], banners: 1, mood: "formal" },
    sub: [
      [0.03, { en: "26 June. In San Francisco, fifty nations sign the Charter of the United Nations. Türkiye is among the founders.",
               tr: "26 Haziran. San Francisco’da elli ülke Birleşmiş Milletler Şartı’nı imzalar. Türkiye de kurucular arasındadır." }],
      [0.42, { en: "THE UN CHARTER: “…to save succeeding generations from the scourge of war, which twice in our lifetime has brought untold sorrow to mankind…”",
               tr: "BM ŞARTI, 1945 Türkçe metni: “…bir insan ömrü içinde iki kere beşeriyete tarif olunmaz acılar yükleyen harb belâsından, geleceğin nesillerini korumaya…”" }]
    ] },
  { s: "march", d: 10, p: { n: 10, mood: "weary", dir: -1 },
    sub: [
      [0.04, { en: "In Europe the armies begin to go home. Millions of soldiers, prisoners and displaced people crowd the roads.",
               tr: "Avrupa’da ordular evlerine dönmeye başlar. Milyonlarca asker, esir ve yerinden edilmiş insan yollardadır." }],
      [0.56, { en: "In the Pacific, the war goes on.",
               tr: "Pasifik’te ise savaş sürüyor." }]
    ] }
] };

/* ------------------------------------------------------------------- JULY */
F["1945-07"] = { shots: [
  { s: "title", d: 3.6, p: {
      t:    { en: "JULY 1945", tr: "TEMMUZ 1945" },
      subT: { en: "Before Dawn", tr: "Şafaktan Önce" } } },
  /* flash protocol: drained desert, silent white-out, negative beat, grey */
  { s: "flash", d: 12, p: { desert: 1 },
    sub: [
      [0.02, { en: "16 July, 05:29:45. New Mexico. Trinity — the first atomic test.",
               tr: "16 Temmuz, 05.29.45. New Mexico. Trinity — ilk atom denemesi." }],
      [0.3,  { en: "…", tr: "…" }],
      [0.58, { en: "OPPENHEIMER, recalling it in 1965: “Now I am become Death, the destroyer of worlds.”",
               tr: "OPPENHEIMER, 1965’te o anı anarken: “Şimdi ben Ölüm oldum, dünyaların yok edicisi.”" }]
    ] },
  { s: "conf", d: 12, p: { n: 3, mood: "formal", flags: ["us", "uk", "su"] },
    sub: [
      [0.03, { en: "17 July. The Big Three meet at Potsdam, with new faces. Truman sits in Roosevelt’s place.",
               tr: "17 Temmuz. Üç Büyükler Potsdam’da buluşur; Roosevelt’in yerinde artık Truman oturur." }],
      [0.36, { en: "24 July. Truman tells Stalin of a new weapon. Stalin, informed by his spies, shows little surprise.",
               tr: "24 Temmuz. Truman, Stalin’e yeni bir silahtan söz eder. Casuslarından haberdar olan Stalin şaşırmaz." }],
      [0.7,  { en: "26 July. Churchill learns he has lost the election; Clement Attlee takes his seat.",
               tr: "26 Temmuz. Churchill seçimi kaybettiğini öğrenir; masadaki yerini Clement Attlee alır." }]
    ] },
  { s: "noir", d: 11, p: { papers: 1, lamp: 1, desk: 1 },
    sub: [
      [0.04, { en: "26 July. The United States, Britain and China call on Japan to surrender unconditionally.",
               tr: "26 Temmuz. ABD, İngiltere ve Çin, Japonya’yı kayıtsız şartsız teslim olmaya çağırır." }],
      [0.4,  { en: "THE POTSDAM DECLARATION: “The alternative for Japan is prompt and utter destruction.”",
               tr: "POTSDAM BİLDİRGESİ: “Japonya’nın önündeki diğer seçenek, derhal ve topyekûn yıkımdır.”" }],
      [0.74, { en: "Prime Minister Suzuki says his government will ignore it.",
               tr: "Başbakan Suzuki, hükümetinin bildiriyi görmezden geleceğini söyler." }]
    ] },
  { s: "naval", d: 11, p: { ships: 1, types: ["warship"], skyMode: "night", moon: 1, sink: 1, sinkIdx: 0 },
    sub: [
      [0.04, { en: "30 July, after midnight. The cruiser Indianapolis, which delivered the bomb’s parts to Tinian, is torpedoed.",
               tr: "30 Temmuz, gece yarısından sonra. Bombanın parçalarını Tinian’a taşımış olan kruvazör Indianapolis torpillenir." }],
      [0.52, { en: "Hundreds of men drift in the sea for four days before anyone looks for them. Only 316 of 1,195 survive.",
               tr: "Yüzlerce denizci, onları arayan olmadan dört gün denizde sürüklenir. 1.195 kişiden yalnızca 316’sı kurtulur." }]
    ] }
] };

/* ----------------------------------------------------------------- AUGUST */
F["1945-08"] = { shots: [
  { s: "title", d: 3.8, p: {
      t:    { en: "AUGUST 1945", tr: "AĞUSTOS 1945" },
      subT: { en: "Two Cities", tr: "İki Şehir" } } },
  /* flash protocol: drained city, silent white-out, negative beat, grey + black rain */
  { s: "flash", d: 12, p: {},
    sub: [
      [0.02, { en: "6 August 1945, 08:15. Hiroshima. A clear summer morning.",
               tr: "6 Ağustos 1945, saat 08.15. Hiroşima. Berrak bir yaz sabahı." }],
      [0.3,  { en: "…", tr: "…" }],
      [0.6,  { en: "One bomb. Within the hour, a black rain begins to fall on the survivors.",
               tr: "Tek bir bomba. Bir saat geçmeden sağ kalanların üzerine kara bir yağmur yağmaya başlar." }]
    ] },
  { s: "memorial", d: 11, p: { candles: 9 },
    sub: [
      [0.04, { en: "By the end of 1945, between 90,000 and 166,000 people in Hiroshima have died.",
               tr: "1945’in sonuna dek Hiroşima’da 90.000 ile 166.000 arası insan hayatını kaybeder." }],
      [0.5,  { en: "In the city’s Peace Memorial Museum stands a small, rusted tricycle. Its rider, Shinichi Tetsutani, was three.",
               tr: "Şehrin Barış Anıtı Müzesi’nde küçük, paslı bir üç tekerlekli bisiklet durur. Sahibi Shinichi Tetsutani üç yaşındaydı." }]
    ] },
  { s: "tanks", d: 10, p: { n: 6, dir: -1 },
    sub: [
      [0.04, { en: "9 August, just after midnight. The Soviet Union attacks Japan in Manchuria with some 1.5 million men.",
               tr: "9 Ağustos, gece yarısını az geçe. Sovyetler Birliği 1,5 milyon kadar askerle Mançurya’da Japonya’ya saldırır." }],
      [0.52, { en: "Japan’s last hope — that Moscow might broker a peace — is gone.",
               tr: "Japonya’nın son umudu — Moskova’nın barışa aracılık etmesi — sönmüştür." }]
    ] },
  /* flash protocol again: briefer, quieter still */
  { s: "flash", d: 9, p: {},
    sub: [
      [0.02, { en: "9 August, 11:02. Nagasaki.",
               tr: "9 Ağustos, saat 11.02. Nagazaki." }],
      [0.28, { en: "…", tr: "…" }],
      [0.6,  { en: "By the end of the year, between 60,000 and 80,000 are dead.",
               tr: "Yıl sonuna dek 60.000 ile 80.000 arası insan ölür." }]
    ] },
  { s: "radio", d: 12, p: { family: 1, dial: 1 },
    sub: [
      [0.03, { en: "15 August, noon. Japan hears its emperor’s voice for the first time — on the radio.",
               tr: "15 Ağustos, öğle. Japonya imparatorunun sesini ilk kez duyar — radyoda." }],
      [0.33, { en: "HIROHITO: “…by enduring the unendurable and suffering what is insufferable.”",
               tr: "HIROHITO: “…dayanılmaza dayanarak ve katlanılmaza katlanarak.”" }],
      [0.62, { en: "Many bow before their radios. Few can follow the court language, but everyone understands.",
               tr: "Radyoların başında eğilen insanlar saray dilini zor anlar — ama ne olduğunu herkes bilir." }]
    ] }
] };

/* -------------------------------------------------------------- SEPTEMBER */
F["1945-09"] = { shots: [
  { s: "title", d: 3.8, p: {
      t:    { en: "SEPTEMBER 1945", tr: "EYLÜL 1945" },
      subT: { en: "Six Years and a Day", tr: "Altı Yıl ve Bir Gün" } } },
  { s: "deck", d: 12, p: { table: 1, crowd: 1, guns: 1 },
    sub: [
      [0.03, { en: "2 September, Tokyo Bay. The battleship Missouri — under the flag Perry flew in 1853.",
               tr: "2 Eylül, Tokyo Körfezi. Missouri zırhlısı — Perry’nin 1853’te taşıdığı bayrağın altında." }],
      [0.34, { en: "MACARTHUR: “It is my earnest hope and indeed the hope of all mankind that from this solemn occasion a better world shall emerge out of the blood and carnage of the past…”",
               tr: "MACARTHUR: “En içten umudum, hatta bütün insanlığın umudu, bu ciddi törenden geçmişin kanı ve kıyımı içinden daha iyi bir dünyanın doğmasıdır…”" }]
    ] },
  { s: "air", d: 10, p: { skyMode: "day", bombers: 9, fighters: 6, kind: "b29", contrails: 1 },
    sub: [
      [0.04, { en: "Japan’s envoys sign, then the Allied representatives, one by one.",
               tr: "Önce Japon temsilciler imzalar, ardından Müttefik temsilciler, birer birer." }],
      [0.36, { en: "MACARTHUR: “These proceedings are closed.”",
               tr: "MACARTHUR: “Bu tören sona ermiştir.”" }],
      [0.62, { en: "Overhead pass some 450 carrier planes and 462 B-29s.",
               tr: "Tepeden 450 kadar uçak gemisi uçağı ve 462 B-29 geçer." }]
    ] },
  { s: "memorial", d: 12, p: { candles: 14, names: 1 },
    sub: [
      [0.03, { en: "From 1 September 1939 to 2 September 1945 — six years and one day.",
               tr: "1 Eylül 1939’dan 2 Eylül 1945’e — altı yıl ve bir gün." }],
      [0.36, { en: "Between 70 and 85 million people are dead. Most of them were civilians.",
               tr: "70 ile 85 milyon arası insan hayatını kaybetmiştir. Çoğu sivildi." }],
      [0.68, { en: "Among them, some six million Jews murdered in the Holocaust.",
               tr: "Aralarında Holokost’ta öldürülen yaklaşık altı milyon Yahudi de var." }]
    ] },
  { s: "city", d: 10, p: { skyMode: "day", landmark: "none", crowd: 1 },
    sub: [
      [0.04, { en: "The survivors begin again — in ruined cities, in camps for displaced persons, in countries with new borders.",
               tr: "Hayatta kalanlar yeniden başlar — yıkık şehirlerde, yerinden edilmişler kamplarında, sınırları değişmiş ülkelerde." }],
      [0.52, { en: "On 24 October the UN Charter comes into force. The world they rebuild is, in large part, still ours.",
               tr: "24 Ekim’de BM Şartı yürürlüğe girer. Yeniden kurdukları dünya, büyük ölçüde hâlâ bizim dünyamız." }]
    ] }
] };

})(window.WW2FILMS);
