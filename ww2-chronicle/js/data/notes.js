/*
 * notes.js — margin voices for the month exhibits (SPEC §6.4, W.notes).
 * Owner: VOICES. who: "o" = İlber Ortaylı (1947–2026, always past tense), "s" = Celâl Şengör (born 1955).
 * Every note is a paraphrase (no quotation marks) with a concrete source. The evidence URLs for each
 * source, keyed [A]–[O], are listed in the header of voices.js. A note sits in the month whose events
 * it illuminates; it never claims that the speaker wrote about that month's event unless he did.
 *
 *   1939-09 o [G]  war as the child of 1914–1918; Nazis to power with popular support
 *   1939-10 o [B]  Germany never the ally Türkiye wanted (month of the Anglo-French-Turkish treaty)
 *   1939-11 o [A]  the ruin of European universities (month of Sonderaktion Krakau, Czech closures)
 *           s [K]  the émigré professors of 1933 enriched Türkiye
 *   1939-12 s [J]  Erzincan earthquake; Ketin; the review Şengör led
 *   1940-06 o [B]  no illusions, the lesson of 1914 (France falls, Türkiye stays out)
 *   1941-04 o [B]  a country living each day in anxiety (Germans reach the Thracian border)
 *   1941-06 o [C]  İnönü's zeybek at the news of Barbarossa
 *   1942-01 o [A]  death camps as products of bureaucracy and technology (Wannsee month)
 *   1942-08 o [C][D] a war for coal and Baku oil; Stalingrad as the gate to the Caspian
 *   1942-11 o [H]  the Capital Tax a disgrace (law of 11 November 1942)
 *   1942-12 s [J]  Niksar–Erbaa earthquake; the westward march of shocks
 *   1943-01 o [D]  Hitler would not be told; the winter of 1942
 *   1943-02 o [D]  Stalingrad the turning point; hero city
 *   1943-11 o [E]  Tehran fixes May 1944 for the landing
 *   1944-02 s [J]  Bolu–Gerede earthquake; Ketin's 1948 insight
 *   1944-05 o [I]  the Crimean Tatars as Ottomans (the Sürgün month)
 *   1944-06 o [E]  why Normandy; the five beaches
 *   1944-08 o [A]  the Roma shared the Jews' fate (month of the Auschwitz Roma camp liquidation)
 *   1944-09 s [L]  the V-2 and the road to the Moon
 *   1945-02 s [M]  Türkiye's declaration of war came too late
 *   1945-04 o [C]  the Red Army to the Elbe and Berlin
 *   1945-05 o [A]  the war ended on 7 May, its effects did not
 *   1945-07 o [F]  Germany's fate decided at Tehran, Yalta, Potsdam
 *   1945-08 o [A]  East Asia's tensions rooted in the war
 *   1945-09 s [L]  von Braun to America; the Saturn V
 */
(function () {
  var W = window.WW2 = window.WW2 || {};

  var S_A = "Hürriyet, 2. Dünya Savaşı bitti ama etkileri devam ediyor, 2017";
  var S_B = "Hürriyet, İkinci Cihan Harbi’nde Türkiye’nin tarafsızlığı";
  var S_C = "Hürriyet, 80. yıl, 2025";
  var S_D = "Milliyet, Stalingrad kahraman şehir unvanını hak eden bir yerdi, 2010";
  var S_E = "Hürriyet, Çıkarmanın 75. yılı, 2019";
  var S_F = "Hürriyet, 2. Dünya Savaşı sonrası dünya";
  var S_G = "Hürriyet, Uğursuz şafak; Hürriyet, Hitler’in iktidara yürüyüşü";
  var S_H = "Zaman Kaybolmaz, Nilgün Uysal";
  var S_I = "T24, Kırım Türkleri Osmanlı’dır, 2014";
  var S_J = "Şengör et al., The North Anatolian Fault — A New Look, Annual Review of Earth and Planetary Sciences 33, 2005";
  var S_K = "Şalom, Atatürk akılcılığına sıkı sıkı sarılalım, 2019";
  var S_L = "Webtekno, Deniz Şen, 2025";
  var S_M = "KAFA TV, Olmasaydı Ne Olurdu";

  var N = {
    "1939-09": [{
      who: "o",
      x: {
        en: "Ortaylı saw this war as the child of the last one. The economic ruin left by 1914–1918, he wrote, bred regimes such as German Nazism, and Hitler’s party had come to power in 1933 not by force but with popular support.",
        tr: "Ortaylı bu savaşı bir öncekinin çocuğu olarak görüyordu. 1914–1918’in bıraktığı ekonomik yıkımın Alman Nazizmi gibi rejimleri doğurduğunu, Hitler’in partisinin de 1933’te iktidara zorla değil, halk desteğiyle geldiğini yazdı."
      },
      src: S_G
    }],

    "1939-10": [{
      who: "o",
      x: {
        en: "Ortaylı rejected the idea that wartime Ankara leaned toward Berlin. Germany, he wrote, was never the ally Türkiye wanted, and apart from a few exceptions its officials shared no such sympathies. İnönü never voiced his antipathy toward Germany, but in Ortaylı’s view it was one of his fixed principles.",
        tr: "Ortaylı, savaş yıllarında Ankara’nın Berlin’e yakın durduğu fikrini reddetti. Almanya’nın hiçbir zaman Türkiye’nin istediği müttefik olmadığını, birkaç istisna dışında devlet kadrolarında böyle bir yakınlık bulunmadığını yazdı. Ona göre İnönü, Almanya’ya duyduğu antipatiyi hiç dile getirmese de bunu temel ilkelerinden biri saymıştı."
      },
      src: S_B
    }],

    "1939-11": [{
      who: "o",
      x: {
        en: "Ortaylı counted the damage to science and art among the war’s gravest losses, and among the least noticed. German, Polish and other European universities, he wrote, never regained their former strength, and neither did Europe’s literature.",
        tr: "Ortaylı, bilimin ve sanatın uğradığı yıkımı savaşın en ağır ama en az fark edilen kayıpları arasında sayıyordu. Alman, Polonya ve öteki Avrupa üniversitelerinin de, Avrupa edebiyatının da eski güçlerine bir daha kavuşamadığını yazdı."
      },
      src: S_A
    }, {
      who: "s",
      x: {
        en: "Şengör has pointed to the other side of the Nazi assault on scholarship. From 1933 professors driven out of Hitler’s Germany filled the chairs of Atatürk’s new İstanbul University, and thanks to Atatürk, he said, Türkiye grew rich overnight.",
        tr: "Şengör, Nazilerin bilime saldırısının öbür yüzüne dikkat çekti. 1933’ten itibaren Hitler Almanya’sından kovulan profesörler Atatürk’ün kurduğu yeni İstanbul Üniversitesinin kürsülerine geçti; Şengör’e göre Türkiye, Atatürk sayesinde bir gecede zenginleşti."
      },
      src: S_K
    }],

    "1939-12": [{
      who: "s",
      x: {
        en: "The Erzincan earthquake of 26–27 December 1939 killed more than 32,000 people. It was the first of the great shocks that struck one line across northern Anatolia during the war years, and Şengör’s teacher İhsan Ketin went into the field to map its ground ruptures. The 2005 review of the North Anatolian Fault that Şengör led traces the modern understanding of the fault back to this wartime sequence.",
        tr: "26–27 Aralık 1939 Erzincan depremi 32.000’den fazla insanın ölümüne yol açtı. Savaş yıllarında Kuzey Anadolu’da aynı hat üzerinde art arda gelen büyük sarsıntıların ilkiydi; Şengör’ün hocası İhsan Ketin, depremin yüzey kırıklarını haritalamak için araziye çıktı. Şengör’ün ilk yazarı olduğu 2005 tarihli Kuzey Anadolu Fayı derlemesi, fayın bugünkü anlaşılışının kökenini savaş yıllarının bu deprem dizisinde bulur."
      },
      src: S_J
    }],

    "1940-06": [{
      who: "o",
      x: {
        en: "Ortaylı judged that the chief achievement of İnönü’s wartime diplomacy was to fall for no illusions and to stay out of Germany’s orbit. Behind that caution, he argued, lay the bitter experience of the First World War.",
        tr: "Ortaylı’ya göre İnönü’nün savaş yıllarındaki diplomasisinin en büyük başarısı, hiçbir hayale kapılmamak ve Almanya’nın yörüngesine girmemekti. Bu ihtiyatın ardında, diye savundu, Birinci Dünya Savaşı’nın acı tecrübesi yatıyordu."
      },
      src: S_B
    }],

    "1941-04": [{
      who: "o",
      x: {
        en: "As German armies overran Yugoslavia and Greece this month and reached Türkiye’s border in Thrace, the mood Ortaylı described took hold. Wartime Türkiye, he wrote, became a country that lived each day in anxiety.",
        tr: "Alman orduları bu ay Yugoslavya ile Yunanistan’ı istila edip Trakya’da Türkiye sınırına dayandığında, Ortaylı’nın tarif ettiği ruh hâli iyice belirginleşti. Ona göre savaş yıllarının Türkiye’si, her gününü kaygı içinde geçiren bir ülke hâline gelmişti."
      },
      src: S_B
    }],

    "1941-06": [{
      who: "o",
      x: {
        en: "Ortaylı retold how the news reached Ankara. When word of the German attack on the Soviet Union arrived early on the morning of 22 June 1941, İnönü reportedly laughed aloud and then danced a zeybek, an Aegean folk dance, because Türkiye’s anxious wait was over. The war in the East, Ortaylı noted, began with a German onslaught at Brest-Litovsk against an unprepared Soviet Union.",
        tr: "Ortaylı, haberin Ankara’ya nasıl ulaştığını anlattı. Alman ordularının Sovyetler Birliği’ne saldırdığı haberi 22 Haziran 1941 sabahı erkenden geldiğinde İnönü önce kahkahalarla gülmüş, ardından zeybek oynamıştı; çünkü Türkiye’nin kaygılı bekleyişi sona ermişti. Ortaylı’nın belirttiği gibi Doğu’daki savaş, Brest-Litovsk’ta hazırlıksız bir Sovyetler Birliği’ne yönelen Alman saldırısıyla başlamıştı."
      },
      src: S_C
    }],

    "1942-01": [{
      who: "o",
      x: {
        en: "Ortaylı called the death camps something humanity had never known before. They were, he wrote, the product of advanced bureaucracy, engineering, chemistry and technology, and they served the annihilation of Europe’s Jews.",
        tr: "Ortaylı, ölüm kamplarını insanlığın daha önce hiç tanımadığı bir şey olarak niteledi. Bunların ileri bir bürokrasinin, mühendisliğin, kimyanın ve teknolojinin ürünü olduğunu, Avrupa Yahudilerinin imhasına hizmet ettiğini yazdı."
      },
      src: S_A
    }],

    "1942-08": [{
      who: "o",
      x: {
        en: "For Ortaylı the German drive toward the Volga and the Caucasus was a war for fuel. Romania’s oil was not enough, so Hitler wanted the coal of Ukraine and the oil of Baku, and taking Stalingrad on the Volga, Ortaylı explained, would have opened the way down to the Caspian.",
        tr: "Ortaylı’ya göre Almanların Volga’ya ve Kafkasya’ya yönelen taarruzu bir yakıt savaşıydı. Romanya petrolü yetmediği için Hitler Ukrayna’nın kömürünü ve Bakü petrolünü istiyordu; Ortaylı’nın anlattığına göre Volga kıyısındaki Stalingrad’ı almak, Hazar’a inen yolu açacaktı."
      },
      src: S_D + "; " + S_C
    }],

    "1942-11": [{
      who: "o",
      x: {
        en: "Ortaylı called the Capital Tax, passed this month, a disgrace. He refused to reduce it to a matter of minority against majority, noting that it had not been imposed on Christians alone.",
        tr: "Ortaylı, bu ay çıkarılan Varlık Vergisi’ni utanç verici bir uygulama olarak niteledi. Konuyu bir azınlık-çoğunluk meselesine indirgemeyi reddetti ve verginin yalnızca Hristiyanlara uygulanmadığını hatırlattı."
      },
      src: S_H
    }],

    "1942-12": [{
      who: "s",
      x: {
        en: "On 20 December 1942 another great earthquake struck northern Anatolia, this time at Niksar and Erbaa, west of Erzincan. In the 2005 review of the North Anatolian Fault that Şengör led, the great shocks of these years line up in a remarkable march from east to west, a pattern first stressed by Egeran and Lahn in 1944.",
        tr: "20 Aralık 1942’de Kuzey Anadolu’yu bu kez Erzincan’ın batısında, Niksar ve Erbaa’da büyük bir deprem daha sarstı. Şengör’ün ilk yazarı olduğu 2005 tarihli Kuzey Anadolu Fayı derlemesinde bu yılların büyük sarsıntıları doğudan batıya dikkat çekici bir ilerleyiş gösterir; bu örüntüyü ilk vurgulayanlar 1944’te Egeran ile Lahn olmuştu."
      },
      src: S_J
    }],

    "1943-01": [{
      who: "o",
      x: {
        en: "No one, Ortaylı wrote, could make Hitler understand that food and ammunition could not reach hundreds of thousands of soldiers so far from home. Not even the hard winter of 1942 brought the stubborn Führer to reason.",
        tr: "Ortaylı’nın yazdığına göre, bu kadar uzaktaki yüz binlerce askere erzak ve cephane ulaştırılamayacağını Hitler’e kimse anlatamamıştı. 1942’nin sert kışı bile inatçı Führer’i yola getirememişti."
      },
      src: S_D
    }],

    "1943-02": [{
      who: "o",
      x: {
        en: "For Ortaylı the turning point of the great war came at Stalingrad. He wrote that the city fully deserved its Soviet title of hero city.",
        tr: "Ortaylı’ya göre büyük savaşın dönüm noktası Stalingrad’da yaşandı. Şehrin, Sovyetlerin verdiği kahraman şehir unvanını sonuna kadar hak ettiğini yazdı."
      },
      src: S_D
    }],

    "1943-11": [{
      who: "o",
      x: {
        en: "At Tehran this month, Ortaylı noted, the Big Three fixed May 1944 for the landing in France. It was a second front planned since 1942 and pressed for above all by Stalin, who came to Tehran as the victor of Stalingrad.",
        tr: "Ortaylı’nın hatırlattığı gibi Üç Büyükler bu ay Tahran’da, Fransa’ya yapılacak çıkarma için Mayıs 1944’ü kararlaştırdı. Bu, 1942’den beri planlanan ve en çok, Tahran’a Stalingrad’ın galibi olarak gelen Stalin’in istediği ikinci cepheydi."
      },
      src: S_E
    }],

    "1944-02": [{
      who: "s",
      x: {
        en: "The earthquake that struck Bolu and Gerede on 1 February 1944 was the westernmost of the great wartime shocks on the same fault. From the ruptures of 1939–1944, Şengör’s teacher İhsan Ketin concluded in 1948 that northern Anatolia is cut by one great strike-slip fault, whose two sides slide past each other horizontally, with Anatolia moving westward along it. In the review of the fault that Şengör led in 2005, that insight stands at the start of modern research on the North Anatolian Fault.",
        tr: "1 Şubat 1944’te Bolu ve Gerede’yi sarsan deprem, aynı fay üzerindeki büyük savaş yılları depremlerinin en batıdakiydi. Şengör’ün hocası İhsan Ketin, 1939–1944 kırıklarından yola çıkarak 1948’de Kuzey Anadolu’nun, iki yakası birbirine göre yatay kayan tek bir büyük doğrultu atımlı fayla kesildiği ve Anadolu’nun bu fay boyunca batıya kaydığı sonucuna vardı. Şengör’ün ilk yazarı olduğu 2005 tarihli derlemede bu kavrayış, Kuzey Anadolu Fayı üzerine modern araştırmaların başlangıcında yer alır."
      },
      src: S_J
    }],

    "1944-05": [{
      who: "o",
      x: {
        en: "For Ortaylı, himself the son of Crimean Tatar refugees, the Crimean Tatars torn from their homeland in this month’s deportation, the Sürgün, were Ottomans, heirs of a shared culture whatever name they went by. In a 2014 interview he argued that Türkiye had a duty to protect the cultural continuity of these Turks.",
        tr: "Kendisi de Kırım Tatarı mültecilerin çocuğu olan Ortaylı’ya göre bu ay Sürgün’le yurtlarından koparılan Kırım Tatarları, hangi adla anılırlarsa anılsınlar, ortak bir kültürün mirasçısı Osmanlılardı. 2014’teki bir söyleşisinde Türkiye’nin bu Türklerin kültürel sürekliliğini korumakla yükümlü olduğunu savundu."
      },
      src: S_I
    }],

    "1944-06": [{
      who: "o",
      x: {
        en: "Writing on the landing’s 75th anniversary, Ortaylı recalled that Normandy had been chosen from four possible targets as the most suitable place and the relatively weakest point of the German defences. Bad weather had already forced a postponement, and on the morning of 6 June the Americans went ashore at Utah and Omaha, the British at Gold and Sword and the Canadians at Juno.",
        tr: "Çıkarmanın 75. yılında yazan Ortaylı, Normandiya’nın dört olası hedef arasından en uygun yer ve Alman savunmasının görece en zayıf noktası olarak seçildiğini hatırlattı. Kötü hava harekâtı zaten erteletmişti; 6 Haziran sabahı Amerikalılar Utah ve Omaha’ya, İngilizler Gold ve Sword’a, Kanadalılar da Juno’ya çıktı."
      },
      src: S_E
    }],

    "1944-08": [{
      who: "o",
      x: {
        en: "When Ortaylı wrote of the annihilation of Europe’s Jews, he made a point of adding that the same fate fell on Europe’s Roma. He counted both among the consequences of the war that Europe still lives with.",
        tr: "Ortaylı, Avrupa Yahudilerinin imhasından söz ederken aynı akıbetin Avrupa’daki Romanların da başına geldiğini özellikle vurguladı. Her ikisini de Avrupa’nın hâlâ taşıdığı savaş mirası arasında saydı."
      },
      src: S_A
    }],

    "1944-09": [{
      who: "s",
      x: {
        en: "Şengör has argued that the road to the Moon began with weapons like the V-2, first launched against Paris and London this month. Without the Second World War, he said, he could not be sure humanity would ever have got there, since the first steps were the German V-1 and above all the V-2.",
        tr: "Şengör’e göre Ay’a giden yol, bu ay ilk kez Paris’e ve Londra’ya atılan V-2 gibi silahlarla başladı. İkinci Dünya Savaşı olmasaydı insanlığın Ay’a gidebileceğinden emin olamayacağını söyledi; çünkü ilk adımlar Almanların V-1 ve özellikle V-2 roketleriydi."
      },
      src: S_L
    }],

    "1945-02": [{
      who: "s",
      x: {
        en: "Şengör has argued that Türkiye’s declaration of war this month came far too late. Had Atatürk lived, he said, Türkiye would have entered the war without harm and come out of it with great profit, perhaps even winning Mosul and Kirkuk, while İnönü tried the same only when the chance had passed. Critics answered with Atatürk’s own motto, peace at home, peace in the world.",
        tr: "Şengör’e göre Türkiye’nin bu ay yaptığı savaş ilanı çok geç kalmış bir adımdı. Atatürk yaşasaydı Türkiye’nin savaşa zarar görmeden girip büyük kazançla çıkacağını, belki Musul ile Kerkük’ü bile alacağını söyledi; İnönü ise aynı şeyi ancak fırsat kaçtıktan sonra denemişti. Eleştirmenler buna Atatürk’ün Yurtta sulh, cihanda sulh ilkesiyle karşılık verdi."
      },
      src: S_M
    }],

    "1945-04": [{
      who: "o",
      x: {
        en: "Writing eighty years on, Ortaylı recalled how the Red Army overran German territory as far as the Elbe and captured Berlin itself. The same Soviet Union, he reminded readers, had been caught unprepared by the German attack of June 1941.",
        tr: "Aradan seksen yıl geçtikten sonra yazan Ortaylı, Kızıl Ordu’nun Alman topraklarını Elbe’ye kadar ele geçirip Berlin’i de aldığını hatırlattı. Aynı Sovyetler Birliği’nin Haziran 1941’deki Alman saldırısına hazırlıksız yakalandığını da okurlarına anımsattı."
      },
      src: S_C
    }],

    "1945-05": [{
      who: "o",
      x: {
        en: "The war in Europe ended with the German surrender of 7 May 1945, Ortaylı wrote, but its effects did not. Writing in 2017, he argued that Europe and the wider world were still living with them.",
        tr: "Ortaylı’ya göre Avrupa’daki savaş 7 Mayıs 1945’teki Alman teslimiyetiyle sona erdi, ama etkileri sona ermedi. 2017’de yazdığı yazıda Avrupa’nın ve dünyanın bu etkilerle yaşamayı sürdürdüğünü savundu."
      },
      src: S_A
    }],

    "1945-07": [{
      who: "o",
      x: {
        en: "In Ortaylı’s account, Potsdam completed what Tehran and Yalta had begun. Germany’s postwar fate, he wrote, was decided step by step at those three conference tables.",
        tr: "Ortaylı’ya göre Potsdam, Tahran’da ve Yalta’da başlayan süreci tamamladı. Almanya’nın savaş sonrasındaki kaderinin bu üç konferans masasında adım adım belirlendiğini yazdı."
      },
      src: S_F
    }],

    "1945-08": [{
      who: "o",
      x: {
        en: "Ortaylı traced the tensions that still divide China, Japan and Korea straight back to the war years. In 2017 he wrote that the crisis of the Far East stems entirely from the Second World War.",
        tr: "Ortaylı, bugün hâlâ Çin’i, Japonya’yı ve Kore’yi birbirinden ayıran gerginliklerin kökünü doğrudan savaş yıllarında görüyordu. 2017’de Uzak Doğu’daki krizin bütünüyle İkinci Dünya Savaşı’ndan kaynaklandığını yazdı."
      },
      src: S_A
    }],

    "1945-09": [{
      who: "s",
      x: {
        en: "This month Wernher von Braun, the engineer behind the V-2 — a rocket built by concentration-camp prisoners, thousands of whom died — was flown to the United States. Şengör has noted that von Braun went on to build the Saturn V that carried Americans to the Moon, and joked that it was really the Germans who went to the Moon, with the Americans doing the driving.",
        tr: "Binlercesi hayatını kaybeden toplama kampı mahkûmlarına ürettirilen V-2’nin arkasındaki mühendis Wernher von Braun, bu ay uçakla Amerika Birleşik Devletleri’ne getirildi. Şengör, von Braun’un daha sonra Amerikalıları Ay’a taşıyan Saturn V roketini yaptığını belirtti ve esprili bir dille Ay’a aslında Almanların gittiğini, Amerikalıların ise şoförlük yaptığını söyledi."
      },
      src: S_L
    }]
  };

  // Merge defensively: keep anything already registered for a month, append ours.
  var target = W.notes = W.notes || {};
  var k;
  for (k in N) {
    if (Object.prototype.hasOwnProperty.call(N, k)) {
      target[k] = (target[k] && target[k].length) ? target[k].concat(N[k]) : N[k];
    }
  }
})();
