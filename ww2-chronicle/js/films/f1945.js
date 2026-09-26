/* Month films — 1945 (EN/TR) */
window.WW2FILMS = window.WW2FILMS || {};
(function (F) {

F["1945-01"] = { shots: [
  { s: "title", d: 3.4, p: { t: { en: "JANUARY 1945", tr: "OCAK 1945" }, subT: { en: "The Doors Open", tr: "Kapılar Açılıyor" } } },
  { s: "winter", d: 7, p: { tanks: 4, n: 8, rifles: 1, blizzard: 1, dir: -1 },
    sub: [[.06, { en: "12 January: from the Vistula bridgeheads, two million men erupt westward.", tr: "12 Ocak: Vistül köprübaşlarından iki milyon asker batıya boşanıyor." }],
          [.55, { en: "In three weeks the front moves 500 kilometres — to the Oder, 70 from Berlin.", tr: "Cephe üç haftada 500 kilometre ilerliyor — Oder'e, Berlin'e 70 kilometreye." }]] },
  { s: "memorial", d: 10, p: { candles: 9, lines: [
      { en: "Auschwitz. 27 January 1945.", tr: "Auschwitz. 27 Ocak 1945." },
      { en: "The soldiers find seven thousand survivors — and warehouses of shoes, spectacles, human hair.", tr: "Askerler yedi bin sağ kalan buluyor — ve ayakkabı, gözlük, insan saçı dolu depolar." },
      { en: "At this one place: some 1.1 million people, a million of them Jews.", tr: "Yalnız bu tek yerde: Yaklaşık 1,1 milyon insan — bir milyonu Yahudi." },
      { en: "The date becomes the world's day of remembrance.", tr: "Bu tarih, dünyanın anma günü olacak." }] } },
  { s: "naval", d: 7, p: { ships: 1, big: 1, sink: 1, ice: 1, snow: 1, moon: true },
    sub: [[.08, { en: "In the frozen Baltic, a torpedoed liner takes perhaps nine thousand refugees down with her —", tr: "Donmuş Baltık'ta torpillenen bir gemi, belki dokuz bin mülteciyle birlikte batıyor —" }],
          [.6, { en: "the deadliest sinking in history, inside a flight of two million.", tr: "tarihin en ölümcül deniz faciası — iki milyonluk bir kaçışın ortasında." }]] }
] };

F["1945-02"] = { shots: [
  { s: "title", d: 3.4, p: { t: { en: "FEBRUARY 1945", tr: "ŞUBAT 1945" }, subT: { en: "Yalta — and a Declaration", tr: "Yalta — ve Bir İlan" } } },
  { s: "conf", d: 7, p: { n: 3, banners: 1 },
    sub: [[.06, { en: "Yalta, 4–11 February. Occupation zones, a United Nations conference, Soviet war on Japan —", tr: "Yalta, 4–11 Şubat. İşgal bölgeleri, Birleşmiş Milletler konferansı, Sovyetlerin Japonya'ya savaşı —" }],
          [.55, { en: "and promises of free elections that will not be kept where the Red Army stands.", tr: "ve Kızıl Ordu'nun durduğu yerlerde tutulmayacak serbest seçim vaatleri." }]] },
  { s: "city", d: 7, p: { burn: 1, planes: 6, skyMode: "red" },
    sub: [[.06, { en: "Dresden, night of 13 February. A firestorm in a city of refugees.", tr: "Dresden, 13 Şubat gecesi. Mültecilerle dolu bir şehirde ateş fırtınası." }],
          [.5, { en: "An independent commission will one day count 22,700–25,000 dead — and the question will remain.", tr: "Bağımsız bir komisyon bir gün 22.700–25.000 ölü sayacak — ve soru hep kalacak." }]] },
  { s: "flagraise", d: 7, p: { x: .5, y: .35 },
    sub: [[.06, { en: "Iwo Jima, 23 February: on Mount Suribachi, six men raise a flag over the black sand.", tr: "İvo Cima, 23 Şubat: Suribaçi Dağı'nda altı asker, kara kumun üzerine bayrak dikiyor." }],
          [.55, { en: "NIMITZ, of this battle: “Uncommon valor was a common virtue.”", tr: "NİMİTZ, bu muharebe için: “Olağanüstü yiğitlik, sıradan bir erdemdi.”" }]] },
  { s: "conf", d: 7, p: { n: 6, sign: 1 },
    sub: [[.08, { en: "Ankara, 23 February. On Saracoğlu's motion, parliament votes unanimously: war on Germany and Japan.", tr: "Ankara, 23 Şubat. Saracoğlu'nun önergesiyle Meclis oybirliğiyle karar veriyor: Almanya'ya ve Japonya'ya savaş." }],
          [.55, { en: "No Turkish soldier will fire a shot. The signature buys the founders' table at the United Nations.", tr: "Tek bir Türk askeri ateş etmeyecek. Bu imza, Birleşmiş Milletler'in kurucular masasını satın alıyor." }]] }
] };

F["1945-03"] = { shots: [
  { s: "title", d: 3.4, p: { t: { en: "MARCH 1945", tr: "MART 1945" }, subT: { en: "The Bridge and the Fire", tr: "Köprü ve Ateş" } } },
  { s: "map", d: 7, p: { labels: [{ x: .45, y: .35, t: { en: "REMAGEN", tr: "REMAGEN" }, s: 14 }, { x: .3, y: .6, t: { en: "THE RHINE", tr: "REN" }, s: 13 }],
      dots: [[.47, .4]], arrows: [[.25, .45, .44, .4], [.3, .7, .5, .55], [.2, .25, .42, .32]] },
    sub: [[.06, { en: "7 March: at Remagen, a Rhine bridge is captured still standing — by one hour.", tr: "7 Mart: Remagen'de bir Ren köprüsü ayakta ele geçiriliyor — bir saat farkla." }],
          [.55, { en: "By month's end the Rhine is crossed from Oppenheim to Wesel. The last wall is behind them.", tr: "Ay sonunda Ren, Oppenheim'dan Wesel'e kadar aşılmış durumda. Son duvar artık geride." }]] },
  { s: "city", d: 8, p: { burn: 1, planes: 6, skyMode: "red" },
    sub: [[.05, { en: "Tokyo, night of 9 March. 279 bombers, stripped of guns, loaded with fire.", tr: "Tokyo, 9 Mart gecesi. Silahları sökülmüş, ateşle doldurulmuş 279 uçak." }],
          [.45, { en: "A hundred thousand people die in one night — the deadliest air raid in history.", tr: "Tek gecede yüz bin insan ölüyor — tarihin en ölümcül hava saldırısı." }],
          [.8, { en: "Sixty more cities will burn by summer.", tr: "Yaza kadar altmış şehir daha yanacak." }]] },
  { s: "noir", d: 6, p: { desk: 1 },
    sub: [[.1, { en: "19 March, the “Nero Decree”: Hitler orders Germany itself destroyed. Speer quietly disobeys.", tr: "19 Mart, “Neron Kararnamesi”: Hitler, bizzat Almanya'nın yok edilmesini emrediyor. Speer sessizce emri boşa çıkarıyor." }]] }
] };

F["1945-04"] = { shots: [
  { s: "title", d: 3.4, p: { t: { en: "APRIL 1945", tr: "NİSAN 1945" }, subT: { en: "Götterdämmerung", tr: "Tanrıların Alacakaranlığı" } } },
  { s: "memorial", d: 8, p: { candles: 7, lines: [
      { en: "Ohrdruf, Buchenwald, Belsen, Dachau.", tr: "Ohrdruf, Buchenwald, Belsen, Dachau." },
      { en: "The Western armies walk into the camps.", tr: "Batılı ordular kampların kapılarından giriyor." },
      { en: "EISENHOWER: “The things I saw beggar description.”", tr: "EISENHOWER: “Gördüklerimi tarif etmek imkânsız.”" }] } },
  { s: "radio", d: 6, p: { flagHalf: 1 },
    sub: [[.06, { en: "12 April: Roosevelt dies at Warm Springs. Flags lower even in Moscow.", tr: "12 Nisan: Roosevelt, Warm Springs'te ölüyor. Bayraklar Moskova'da bile yarıya iniyor." }],
          [.55, { en: "TRUMAN, to reporters: “Boys, if you ever pray, pray for me now.”", tr: "TRUMAN, gazetecilere: “Çocuklar, dua etmeyi biliyorsanız, şimdi benim için edin.”" }]] },
  { s: "tanks", d: 7, p: { n: 6, searchlights: 1 },
    sub: [[.05, { en: "16 April, the Seelow Heights: the Berlin offensive opens behind blinding searchlights.", tr: "16 Nisan, Seelow Tepeleri: Berlin taarruzu, kör edici ışıldakların arkasından açılıyor." }],
          [.55, { en: "2.5 million men, 41,600 guns. By the 25th, the city is encircled.", tr: "2,5 milyon asker, 41.600 top. Ayın 25'inde şehir kuşatılmış durumda." }]] },
  { s: "city", d: 8, p: { burn: 1, flak: 1, searchlights: 1, skyMode: "red" },
    sub: [[.05, { en: "In the bunker under the burning capital, on 30 April, Hitler shoots himself.", tr: "Yanan başkentin altındaki sığınakta, 30 Nisan'da, Hitler kendini vuruyor." }],
          [.45, { en: "His testament blames the Jews one final time for the war he began.", tr: "Vasiyeti, başlattığı savaş için son bir kez Yahudileri suçluyor." }],
          [.78, { en: "Two days earlier, partisans hung Mussolini upside down in a Milan square.", tr: "İki gün önce partizanlar, Mussolini'yi Milano'da bir meydanda baş aşağı asmıştı." }]] },
  { s: "flagraise", d: 6, p: { ruin: 1, red: 1, x: .42, y: .3 },
    sub: [[.1, { en: "Over the Reichstag's broken dome, a red banner — photographed for history.", tr: "Reichstag'ın yıkık kubbesinin üzerinde kızıl bayrak — tarih için fotoğraflanıyor." }]] }
] };

F["1945-05"] = { shots: [
  { s: "title", d: 3.4, p: { t: { en: "MAY 1945", tr: "MAYIS 1945" }, subT: { en: "Victory in Europe", tr: "Avrupa'da Zafer" } } },
  { s: "conf", d: 8, p: { n: 5, sign: 1, banners: 1 },
    sub: [[.05, { en: "Reims, 7 May, 02:41: the unconditional surrender of Germany is signed.", tr: "Reims, 7 Mayıs, 02.41: Almanya'nın kayıtsız şartsız teslimiyeti imzalanıyor." }],
          [.5, { en: "Repeated for Stalin at Karlshorst before midnight on the 8th — which is why the East keeps the 9th.", tr: "8'i gece yarısından önce Karlshorst'ta Stalin için yineleniyor — Doğu'nun 9 Mayıs'ı kutlaması bundan." }]] },
  { s: "city", d: 8, p: { fireworks: 1, lights: 2, crowd: 1, searchlights: 1, skyMode: "night" },
    sub: [[.05, { en: "London, New York, Moscow, Paris: the lights come on.", tr: "Londra, New York, Moskova, Paris: Işıklar yeniden yanıyor." }],
          [.45, { en: "CHURCHILL, to the crowds: “This is your victory.” — THE CROWD: “No — it is yours!”", tr: "CHURCHILL, kalabalığa: “Bu sizin zaferiniz.” — KALABALIK: “Hayır — sizin!”" }],
          [.8, { en: "In the ruins between the Elbe and the Volga, no one is dancing.", tr: "Elbe ile Volga arasındaki enkazda ise kimse dans etmiyor." }]] },
  { s: "barricade", d: 6, p: { flag: true },
    sub: [[.1, { en: "Prague rises on the 5th; the last shots of Europe's war are fired here, after the surrender.", tr: "Prag ayın 5'inde ayaklanıyor; Avrupa savaşının son kurşunları, teslimiyetten sonra burada sıkılıyor." }]] },
  { s: "memorial", d: 6, p: { candles: 5, lines: [
      { en: "Sétif, Algeria, 8 May.", tr: "Sétif, Cezayir, 8 Mayıs." },
      { en: "On victory day itself, a colonial massacre. The next wars are already stirring.", tr: "Zafer gününün ta kendisinde bir sömürge katliamı. Sıradaki savaşlar şimdiden kımıldıyor." }] } }
] };

F["1945-06"] = { shots: [
  { s: "title", d: 3.4, p: { t: { en: "JUNE 1945", tr: "HAZİRAN 1945" }, subT: { en: "The Terrible Arithmetic", tr: "Korkunç Aritmetik" } } },
  { s: "landing", d: 8, p: { craft: 3, jungle: 1, night: 1 },
    sub: [[.05, { en: "Okinawa ends after 82 days: 110,000 Japanese soldiers, 12,500 Americans —", tr: "Okinava 82 günün sonunda bitiyor: 110.000 Japon askeri, 12.500 Amerikalı —" }],
          [.45, { en: "and perhaps a third of the island's civilians.", tr: "ve adanın sivillerinin belki üçte biri." }],
          [.78, { en: "The planners project the invasion of Japan from these numbers, and shudder.", tr: "Planlamacılar, Japonya işgalini bu sayılardan hesaplıyor — ve ürperiyor." }]] },
  { s: "conf", d: 7, p: { n: 8, sign: 1 },
    sub: [[.06, { en: "San Francisco, 26 June: fifty nations — Türkiye among the founders — sign the Charter:", tr: "San Francisco, 26 Haziran: Türkiye'nin de kurucusu olduğu elli ulus, Şart'ı imzalıyor:" }],
          [.55, { en: "THE CHARTER: “…to save succeeding generations from the scourge of war.”", tr: "BM ŞARTI: “…gelecek kuşakları savaş belasından kurtarmak için.”" }]] },
  { s: "noir", d: 7, p: { desk: 1 },
    sub: [[.06, { en: "Moscow, 7 June. Molotov names the price of friendship to Türkiye's ambassador:", tr: "Moskova, 7 Haziran. Molotov, Türkiye Büyükelçisi'ne dostluğun bedelini bildiriyor:" }],
          [.45, { en: "bases on the Straits; Kars and Ardahan.", tr: "Boğazlar'da üsler; Kars ve Ardahan." }],
          [.75, { en: "Ankara refuses outright. For Türkiye, the Cold War begins here.", tr: "Ankara kesin biçimde reddediyor. Türkiye için Soğuk Savaş burada başlıyor." }]] }
] };

F["1945-07"] = { shots: [
  { s: "title", d: 3.4, p: { t: { en: "JULY 1945", tr: "TEMMUZ 1945" }, subT: { en: "Trinity", tr: "Trinity" } } },
  { s: "flash", d: 10, p: { tower: 1, pre: { en: "Alamogordo, New Mexico — 16 July, 05:29", tr: "Alamogordo, New Mexico — 16 Temmuz, 05.29" } },
    sub: [[.36, { en: "The desert turns to glass; night becomes noon.", tr: "Çöl cama dönüyor; gece, öğlen oluyor." }],
          [.6, { en: "OPPENHEIMER, recalling the moment: “Now I am become Death, the destroyer of worlds.”", tr: "OPPENHEIMER, o ânı anımsarken: “Şimdi Ölüm oldum ben, dünyaların yok edicisi.”" }],
          [.85, { en: "At Potsdam, Truman is handed a coded cable: “Babies satisfactorily born.”", tr: "Potsdam'daki Truman'a şifreli telgraf ulaşıyor: “Bebekler sağ salim doğdu.”" }]] },
  { s: "conf", d: 7, p: { n: 3, banners: 1 },
    sub: [[.06, { en: "Potsdam: Truman, Stalin — and mid-conference, Churchill is voted out; Attlee takes his chair.", tr: "Potsdam: Truman, Stalin — ve konferansın ortasında Churchill seçimi kaybediyor; koltuğa Attlee oturuyor." }],
          [.55, { en: "The declaration to Japan: surrender, or face “prompt and utter destruction”.", tr: "Japonya'ya bildiri: Teslim olun — yoksa sizi “derhâl ve topyekûn yıkım” bekliyor." }]] },
  { s: "naval", d: 7, p: { ships: 1, big: 1, sink: 1, moon: true },
    sub: [[.08, { en: "Four days after delivering the bomb's uranium, the cruiser Indianapolis is torpedoed at midnight.", tr: "Bombanın uranyumunu teslim ettikten dört gün sonra Indianapolis kruvazörü gece yarısı torpilleniyor." }],
          [.55, { en: "Four days in the water. Of 1,195 men, 316 come home.", tr: "Suda dört gün. 1.195 kişiden eve dönen: 316." }]] }
] };

F["1945-08"] = { shots: [
  { s: "title", d: 3.4, p: { t: { en: "AUGUST 1945", tr: "AĞUSTOS 1945" }, subT: { en: "The Threshold", tr: "Eşik" } } },
  { s: "flash", d: 10, p: { city: 1, pre: { en: "Hiroshima — 6 August, 08:15", tr: "Hiroşima — 6 Ağustos, 08.15" } },
    sub: [[.38, { en: "One aircraft. One bomb. A city.", tr: "Tek uçak. Tek bomba. Bir şehir." }],
          [.6, { en: "Perhaps 70,000 die at once; by December, some 140,000.", tr: "Belki 70.000 insan bir anda ölüyor; aralığa kadar yaklaşık 140.000." }],
          [.85, { en: "Three days later: Nagasaki.", tr: "Üç gün sonra: Nagasaki." }]] },
  { s: "map", d: 6, p: { labels: [{ x: .5, y: .4, t: { en: "MANCHURIA", tr: "MANÇURYA" } }], arrows: [[.2, .25, .45, .4], [.5, .12, .52, .35], [.8, .3, .58, .45]] },
    sub: [[.08, { en: "8 August: as promised at Yalta, the USSR declares war; 1.5 million men crash into Manchuria.", tr: "8 Ağustos: Yalta'daki söz uyarınca SSCB savaş ilan ediyor; 1,5 milyon asker Mançurya'ya dalıyor." }],
          [.6, { en: "Tokyo's last hope — Moscow as mediator — dies overnight.", tr: "Tokyo'nun son umudu — arabulucu Moskova — bir gecede ölüyor." }]] },
  { s: "radio", d: 9, p: {},
    sub: [[.05, { en: "Noon, 15 August. For the first time in history, Japan hears its Emperor's voice:", tr: "15 Ağustos, öğle. Japonya, tarihinde ilk kez İmparator'unun sesini duyuyor:" }],
          [.4, { en: "HIROHITO: “…by enduring the unendurable and suffering what is insufferable…”", tr: "HİROHİTO: “…katlanılmaza katlanarak, çekilmeze tahammül ederek…”" }],
          [.75, { en: "The Second World War's guns begin, at last, to fall silent.", tr: "İkinci Dünya Savaşı'nın silahları nihayet susmaya başlıyor." }]] }
] };

F["1945-09"] = { shots: [
  { s: "title", d: 3.4, p: { t: { en: "SEPTEMBER 1945", tr: "EYLÜL 1945" }, subT: { en: "These Proceedings Are Closed", tr: "Bu Merasim Sona Ermiştir" } } },
  { s: "deck", d: 10, p: {},
    sub: [[.05, { en: "Tokyo Bay, 2 September. Aboard the battleship Missouri, under Perry's flag of 1853.", tr: "Tokyo Körfezi, 2 Eylül. Missouri zırhlısının güvertesinde, Perry'nin 1853 bayrağının altında." }],
          [.4, { en: "MACARTHUR: “It is my earnest hope… that from this solemn occasion a better world shall emerge…”", tr: "MACARTHUR: “En içten umudum… bu ağırbaşlı törenden daha iyi bir dünyanın doğmasıdır…”" }],
          [.72, { en: "MACARTHUR: “These proceedings are closed.” — A thousand aircraft sweep overhead.", tr: "MACARTHUR: “Bu merasim sona ermiştir.” — Bin uçak, alçaktan geçiyor." }]] },
  { s: "city", d: 8, p: { lights: 2, crowd: 1, skyMode: "night", moon: 1 },
    sub: [[.06, { en: "Six years and one day after Westerplatte: 2,194 days; 70 to 85 million dead.", tr: "Westerplatte'den altı yıl bir gün sonra: 2.194 gün; 70 ila 85 milyon ölü." }],
          [.5, { en: "Across the world, the lights come back on — over ruins, and over homecomings.", tr: "Bütün dünyada ışıklar yeniden yanıyor — enkazların ve eve dönüşlerin üzerinde." }],
          [.82, { en: "The chronicle continues below: the trials, the ruins, the new world.", tr: "Kronik aşağıda sürüyor: Mahkemeler, yıkıntılar, yeni dünya." }]] }
] };

})(window.WW2FILMS);
