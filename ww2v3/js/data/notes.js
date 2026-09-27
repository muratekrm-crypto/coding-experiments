/*
 * notes.js — margin notes for the month cards (SPEC §6.4):
 *   W.notes = { "YYYY-MM": [{ who: "o"|"s", x: {en,tr}, src: "…" }], … }
 * who: "o" = İlber Ortaylı (1947–2026, always past tense), "s" = Celâl Şengör.
 * Every note paraphrases (never quotes) something they demonstrably wrote or said and
 * names its source; any sentence of context about the month is the chronicle's own.
 * The evidence URLs behind every source are listed in the header of voices.js.
 */
(function () {
  var W = window.WW2 = window.WW2 || {};
  var N = W.notes = W.notes || {};

  N["1939-09"] = [{
    who: "o",
    x: {
      en: "Ortaylı read this war as the sequel to the last one. In a Milliyet column on the First World War he observed that twenty-five years after 1914, in September, the same country once again started a world war — this time with even more open aggression.",
      tr: "Ortaylı bu savaşı bir öncekinin devamı olarak okudu. Milliyet’te Birinci Dünya Savaşı üzerine yazdığı bir yazıda, 1914’ten yirmi beş yıl sonra, Eylül ayında aynı ülkenin bir kez daha, üstelik çok daha açık bir saldırganlıkla dünya savaşı başlattığını hatırlattı."
    },
    src: "Milliyet: I. Dünya Savaşı (2014)"
  }];

  N["1939-10"] = [{
    who: "s",
    x: {
      en: "In his book Cehaletten Kurtulma Sanatı, Şengör tells how the American bomb project began. Physicists who had fled Germany grew alarmed when the Reich stopped the export of uranium from occupied Czechoslovakia, and Leo Szilard drafted a warning to President Roosevelt for Albert Einstein to sign. The letter, dated 2 August 1939, was handed to Roosevelt on 11 October; the road to the Manhattan Project began there.",
      tr: "Şengör, Cehaletten Kurtulma Sanatı adlı kitabında Amerikan atom bombası projesinin nasıl başladığını anlatır. Almanya’dan kaçmış fizikçiler, Nazi yönetiminin işgal altındaki Çekoslovakya’dan uranyum ihracatını durdurduğunu duyunca kaygıya kapılmış, Leo Szilard da Başkan Roosevelt’i uyarmak için Albert Einstein’ın imzalayacağı bir mektup kaleme almıştı. 2 Ağustos 1939 tarihli mektup 11 Ekim’de Roosevelt’e ulaştırıldı; Manhattan Projesi’ne giden yol orada açıldı."
    },
    src: "Cehaletten Kurtulma Sanatı"
  }];

  N["1939-12"] = [{
    who: "s",
    x: {
      en: "Şengör, a student of İhsan Ketin, recalls that after this earthquake Ketin and other scientists urged İnönü to rebuild Erzincan on safer ground. In 2023 he warned that the city still sits in the wrong place, on the floor of a sunken basin along the fault, and called it the riskiest city in the event of another disaster.",
      tr: "İhsan Ketin’in öğrencisi olan Şengör, bu depremden sonra Ketin’in ve başka bilim insanlarının İnönü’ye Erzincan’ın daha güvenli bir yerde yeniden kurulmasını önerdiğini anlatır. 2023’te kentin hâlâ yanlış yerde, fay boyunca uzanan bir çöküntü ovasının tabanında durduğu uyarısında bulundu ve Erzincan’ı olası bir felakette en riskli şehir olarak niteledi."
    },
    src: "Hürriyet, Milliyet (2023)"
  }];

  N["1940-04"] = [{
    who: "s",
    x: {
      en: "The law founding the Village Institutes passed on 17 April 1940, and Hasan-Âli Yücel’s Translation Bureau began its work the same year, putting the world’s classics into Turkish. In his book on Yücel, Şengör stresses that for the minister these translations were a policy to bring light to a horizon darkened for centuries, teaching people to think scientifically — and in the same spirit he rates the Village Institutes very highly.",
      tr: "Köy Enstitüleri Kanunu 17 Nisan 1940’ta kabul edildi; Hasan-Âli Yücel’in Tercüme Bürosu da aynı yıl dünya klasiklerini Türkçeye kazandırma çalışmalarına başladı. Şengör, Yücel üzerine yazdığı kitapta bu çevirilerin bakan için yüzyıllardır kararmış bir ufku aydınlatacak, insanlara bilimsel düşünmeyi öğretecek bir politika olduğunu vurgular; aynı gözle Köy Enstitüleri’ni de çok değerli bulur."
    },
    src: "Hasan-Âli Yücel ve Türk Aydınlanması"
  }];

  N["1940-06"] = [{
    who: "o",
    x: {
      en: "As France fell and Italy entered the war, many expected a German victory; Türkiye, allied to Britain and France since October 1939, stayed out as a non-belligerent. For Ortaylı, the chief merit of İnönü’s wartime diplomacy was sobriety; it fell for no illusions and, remembering 1914–18, kept its distance from Germany.",
      tr: "Fransa çökerken ve İtalya savaşa girerken pek çok kişi Almanya’nın kazanacağını düşünüyordu; Ekim 1939’dan beri İngiltere ve Fransa’nın müttefiki olan Türkiye ise savaş dışı kaldı. Ortaylı’ya göre İnönü döneminin savaş diplomasisinin asıl erdemi soğukkanlılığıydı; hiçbir hayale kapılmadı ve 1914–18’in dersini unutmadan Almanya’ya mesafeli durdu."
    },
    src: "Hürriyet: İkinci Cihan Harbi’nde Türkiye’nin tarafsızlığı (13.6.2021)"
  }];

  N["1941-06"] = [{
    who: "o",
    x: {
      en: "For the Soviet Union, Ortaylı wrote, the war came suddenly, with the German attack across the frontier at Brest. For Türkiye the same news ended a long and tense wait, and Ortaylı passed on the story that İnönü laughed when it reached him.",
      tr: "Ortaylı’nın yazdığına göre savaş Sovyetler Birliği’ne ansızın, Brest’te sınırı aşan Alman saldırısıyla geldi. Aynı haber Türkiye’de uzun ve gergin bir bekleyişi sona erdirdi; Ortaylı, haber geldiğinde İnönü’nün güldüğünü anlatan rivayeti de aktardı."
    },
    src: "Hürriyet: 80. yıl (2025)"
  }];

  N["1942-01"] = [{
    who: "o",
    x: {
      en: "Among the consequences of the war that still weighed on Europe, Ortaylı named the destruction of its Jews; European Jewry, he wrote, was subjected to an operation of extermination. On 20 January 1942, senior Nazi officials meeting at Wannsee, near Berlin, coordinated that murder across the continent.",
      tr: "Ortaylı, savaşın Avrupa’nın üzerinde hâlâ ağırlığını hissettiren sonuçları arasında Yahudilerin yok edilişini saydı; yazdığına göre Avrupa Yahudileri bir imha operasyonuna maruz kaldı. 20 Ocak 1942’de Berlin yakınlarındaki Wannsee’de toplanan üst düzey Nazi yöneticileri, bu katliamın kıta çapında yürütülmesini eşgüdüme bağladı."
    },
    src: "Hürriyet: 2. Dünya Savaşı bitti ama etkileri devam ediyor (7.5.2017)"
  }];

  N["1942-08"] = [{
    who: "o",
    x: {
      en: "Ortaylı stressed the material aims behind Hitler’s war in the East — the rich coal of Ukraine and the oil of Baku, since Romanian oil was not enough and German coal had to stretch to allies such as Italy. This month the German drive toward the Caucasus reached Maikop, the first of the oil towns, only to find its wells wrecked; Baku stayed out of reach.",
      tr: "Ortaylı, Hitler’in Doğu’daki savaşının ardında Ukrayna’nın zengin kömürü ve Bakü’nün petrolü gibi maddi hedefler bulunduğunun altını çizdi. Ona göre Romanya petrolü yetmiyordu, Alman kömürü de İtalya gibi müttefiklerle paylaşılınca tükenecekti. Kafkasya’ya yönelen Alman taarruzu bu ay petrol kentlerinin ilki olan Maykop’a ulaştı, ama kuyuları tahrip edilmiş buldu; Bakü ise hiç ele geçirilemedi."
    },
    src: "Hürriyet: 80. yıl (2025)"
  }];

  N["1942-12"] = [{
    who: "o",
    x: {
      en: "Ortaylı held that the war’s greatest loss for Europe, one even some Europeans failed to notice, lay in science and art. On 2 December 1942 the first controlled nuclear chain reaction was achieved in Chicago under Enrico Fermi, who had left Fascist Italy in 1938; Leo Szilard, who had fled Germany in 1933, was among his colleagues.",
      tr: "Ortaylı, savaşın Avrupa’ya verdiği ve bazı Avrupalıların bile fark etmediği en büyük kaybın bilim ve sanat alanında olduğunu savundu. 2 Aralık 1942’de Chicago’da ilk denetimli nükleer zincirleme tepkime, 1938’de Faşist İtalya’dan ayrılan Enrico Fermi’nin yönetiminde gerçekleştirildi; 1933’te Almanya’dan kaçan Leo Szilard da ekibindeydi."
    },
    src: "Hürriyet: 2. Dünya Savaşı bitti ama etkileri devam ediyor (7.5.2017)"
  }];

  N["1943-01"] = [{
    who: "s",
    x: {
      en: "At Adana on 30–31 January, Churchill pressed İnönü to join the Allies, and failed. Şengör takes the opposite line to the usual praise of İnönü’s caution. In an episode of his online series of what-if conversations he argued that Atatürk, had he lived, would have taken Türkiye into the war without harm to the country and brought it out well — he would not have been surprised, he said, if Mosul and Kirkuk had been won.",
      tr: "Churchill 30–31 Ocak’ta Adana’da İnönü’yü Müttefiklerin safında savaşa girmeye ikna etmeye çalıştı, ama başaramadı. Şengör, İnönü’nün temkinliliğine yöneltilen yaygın övgüye karşı çıkar. Varsayımsal tarih sorularını tartıştığı internet dizisinin bir bölümünde, Atatürk yaşasaydı Türkiye’yi ülkeye zarar vermeden savaşa sokacağını ve savaştan kazançlı çıkaracağını savundu; Musul ile Kerkük’ün alınmasına bile şaşırmayacağını söyledi."
    },
    src: "YouTube, Celâl Şengör ile Olmasaydı Ne Olurdu?: Atatürk 10 Yıl Daha Yaşasaydı Ne Olurdu? (ca. 2023); Aydınlık"
  }];

  N["1943-02"] = [{
    who: "o",
    x: {
      en: "Ortaylı wrote in Milliyet that Stalingrad truly deserved its title of hero city. The last German troops in the ruins surrendered on 2 February 1943; Stalin first named Stalingrad a hero city in May 1945, and the title became a formal Soviet honour in 1965, by which time the city had been renamed Volgograd.",
      tr: "Ortaylı, Milliyet’teki bir yazısında Stalingrad’ın kahraman şehir unvanını gerçekten hak ettiğini yazdı. Harabelerdeki son Alman birlikleri 2 Şubat 1943’te teslim oldu; Stalin kente kahraman şehir adını ilk kez Mayıs 1945’te verdi, unvan 1965’te resmî bir Sovyet nişanına dönüştüğünde ise kentin adı çoktan Volgograd olmuştu."
    },
    src: "Milliyet: Stalingrad kahraman şehir unvanını hak eden bir yerdi (ca. 2010)"
  }];

  N["1943-11"] = [{
    who: "o",
    x: {
      en: "Ortaylı linked the two fronts. Once the Soviets had won at Stalingrad, he wrote, Stalin, Churchill and Roosevelt met at Tehran, from 28 November to 1 December 1943, and fixed May 1944 for the invasion of France. The landing came about a month later than planned, on 6 June 1944.",
      tr: "Ortaylı iki cepheyi birbirine bağladı. Yazdığına göre Sovyetler Stalingrad’ı kazandıktan sonra Stalin, Churchill ve Roosevelt 28 Kasım–1 Aralık 1943’te Tahran’da bir araya geldi ve Fransa’ya yapılacak çıkarmayı Mayıs 1944’e bağladı. Çıkarma, planlanandan yaklaşık bir ay sonra, 6 Haziran 1944’te gerçekleşti."
    },
    src: "Hürriyet: 80. yıl (2025)"
  }];

  N["1943-12"] = [{
    who: "o",
    x: {
      en: "At Cairo, from 4 to 6 December, İnönü met Roosevelt and Churchill and again avoided a commitment to enter the war. Ortaylı defended that refusal. Had Türkiye taken up Britain’s offer of a fighting alliance, he argued, Germany would have occupied its western coasts, and the Red Army would then have come in as well.",
      tr: "İnönü 4–6 Aralık’ta Kahire’de Roosevelt ve Churchill’le görüştü ve savaşa girme taahhüdünden yine kaçındı. Ortaylı bu tutumu savundu. Ona göre Türkiye, İngiltere’nin kendisini savaşa sokacak ittifak teklifini kabul etseydi, Almanya batı kıyılarını işgal edecek, ardından Kızıl Ordu da devreye girecekti."
    },
    src: "Hürriyet: İkinci Cihan Harbi’nde Türkiye’nin tarafsızlığı (13.6.2021)"
  }];

  N["1944-02"] = [{
    who: "s",
    x: {
      en: "The Bolu–Gerede earthquake of 1 February 1944 was the fourth great shock in just over four years to move westward along northern Anatolia, after Erzincan (1939), Niksar–Erbaa (1942) and Tosya–Ladik (1943). From this sequence İhsan Ketin concluded in 1948 that one great fault crossed the whole region; Şengör and McKenzie later called his paper one of the most important forerunners of modern studies of how continents deform, and Şengör’s 2005 review of the North Anatolian Fault was dedicated to Ketin’s memory.",
      tr: "1 Şubat 1944’teki Bolu–Gerede depremi, Erzincan (1939), Niksar–Erbaa (1942) ve Tosya–Ladik (1943) depremlerinin ardından, dört yılı biraz aşan bir sürede Kuzey Anadolu boyunca batıya doğru ilerleyen dördüncü büyük sarsıntıydı. İhsan Ketin 1948’de bu diziden, bütün bölgeyi kat eden tek bir büyük fay bulunduğu sonucunu çıkardı. Şengör ve McKenzie bu makaleyi sonradan kıtaların nasıl deforme olduğunu inceleyen modern çalışmaların en önemli habercilerinden biri saydı; Şengör’ün 2005 tarihli Kuzey Anadolu Fayı derlemesi de Ketin’in anısına ithaf edildi."
    },
    src: "Şengör & McKenzie (1997); Şengör et al., Annual Review of Earth and Planetary Sciences 33 (2005)"
  }];

  N["1944-05"] = [{
    who: "o",
    x: {
      en: "The upheaval of May 1944 was family history for Ortaylı. His mother left Crimea by sea that month as the Red Army retook the peninsula, and reached a camp for displaced Crimeans in Austria, where he was born in 1947. In his book İmparatorluğun Son Nefesi he counted the Crimean Turks as part of the Ottoman world and held that their cultural continuity had to be preserved.",
      tr: "Mayıs 1944’ün altüst oluşu Ortaylı için bir aile tarihiydi. Annesi, Kızıl Ordu yarımadayı geri alırken o ay Kırım’dan deniz yoluyla ayrıldı ve Avusturya’da yerinden edilmiş Kırımlıların kaldığı bir kampa ulaştı; Ortaylı 1947’de orada dünyaya geldi. İmparatorluğun Son Nefesi adlı kitabında Kırım Türklerini Osmanlı dünyasının bir parçası saydı ve kültürel sürekliliklerinin korunması gerektiğini savundu."
    },
    src: "İmparatorluğun Son Nefesi (T24, 2014); Nuriye Ortaylı, T24"
  }];

  N["1944-06"] = [{
    who: "o",
    x: {
      en: "Ortaylı counted the Straits among the successes of Türkiye’s wartime diplomacy. The country, he wrote, applied the Montreux Convention well and opened the Straits to no belligerent’s navy. The rule was sorely tested this month, when British protests that armed German vessels had been let through in the guise of merchant ships cost Foreign Minister Numan Menemencioğlu his post.",
      tr: "Ortaylı, Boğazlar meselesini Türkiye’nin savaş dönemi diplomasisinin başarıları arasında saydı. Yazdığına göre ülke Montrö Boğazlar Sözleşmesi’ni iyi uyguladı ve Boğazları hiçbir savaşan tarafın donanmasına açmadı. Bu kural bu ay ağır bir sınavdan geçti; silahlı Alman gemilerinin ticaret gemisi kılığında Boğazlardan geçirildiğine dair İngiliz protestoları, Dışişleri Bakanı Numan Menemencioğlu’na görevini kaybettirdi."
    },
    src: "Hürriyet: İkinci Cihan Harbi’nde Türkiye’nin tarafsızlığı (13.6.2021)"
  }];

  N["1944-08"] = [{
    who: "o",
    x: {
      en: "Ortaylı named Europe’s Roma, alongside its Jews, among the peoples subjected to extermination in the war. On the night of 2–3 August 1944, the SS murdered the last prisoners of the Roma and Sinti family camp at Auschwitz-Birkenau; 2 August is now a day of remembrance for the Roma genocide.",
      tr: "Ortaylı, savaşta imhaya maruz kalan halklar arasında Avrupa Yahudilerinin yanında Avrupa’nın Romanlarını da saydı. 2–3 Ağustos 1944 gecesi SS, Auschwitz-Birkenau’daki Roman ve Sinti aile kampının son tutsaklarını öldürdü; 2 Ağustos bugün Roman soykırımını anma günüdür."
    },
    src: "Hürriyet: 2. Dünya Savaşı bitti ama etkileri devam ediyor (7.5.2017)"
  }];

  N["1945-02"] = [{
    who: "s",
    x: {
      en: "Türkiye declared war on Germany and Japan on 23 February, in time to qualify for the founding conference of the United Nations. In Şengör’s view, İnönü was trying to do what Atatürk would have done, entering the war on terms that served Türkiye, but by February 1945 it was too late.",
      tr: "Türkiye 23 Şubat’ta Almanya’ya ve Japonya’ya savaş ilan etti ve Birleşmiş Milletler’in kuruluş konferansına katılma hakkını son anda kazandı. Şengör’e göre İnönü, Atatürk’ün yapacağı şeyi, yani Türkiye’nin çıkarına olacak koşullarla savaşa girmeyi deniyordu, ama Şubat 1945’te artık çok geçti."
    },
    src: "YouTube, Celâl Şengör ile Olmasaydı Ne Olurdu?: Atatürk 10 Yıl Daha Yaşasaydı Ne Olurdu? (ca. 2023); Aydınlık"
  }, {
    who: "o",
    x: {
      en: "At Yalta this month the Big Three shaped Europe’s postwar order. Ortaylı counted the division of Europe among the war’s longest shadows. When the continent reunited after four decades of communist rule in the East, he wrote, the gap between East and West that had existed before 1940 turned out to have grown wider still.",
      tr: "Üç Büyükler bu ay Yalta’da Avrupa’nın savaş sonrası düzenini biçimlendirdi. Ortaylı, Avrupa’nın bölünmesini savaşın en uzun gölgeleri arasında saydı. Yazdığına göre kıta, Doğu’daki kırk yıllık komünist yönetimin ardından yeniden birleştiğinde, Doğu ile Batı arasında 1940’tan önce de var olan uçurumun daha da derinleştiği görüldü."
    },
    src: "Hürriyet: 2. Dünya Savaşı bitti ama etkileri devam ediyor (7.5.2017)"
  }];

  N["1945-04"] = [{
    who: "o",
    x: {
      en: "In Ortaylı’s telling of the war’s last act, the Red Army took German territory up to the Elbe and then the capital itself. American and Soviet troops met on the Elbe at Torgau on 25 April; on 30 April Hitler killed himself in his Berlin bunker, and the city surrendered on 2 May.",
      tr: "Ortaylı’nın anlattığı son perdede Kızıl Ordu Alman topraklarını Elbe’ye kadar ele geçirdi, ardından başkentin kendisini aldı. Amerikan ve Sovyet askerleri 25 Nisan’da Elbe kıyısındaki Torgau’da buluştu; Hitler 30 Nisan’da Berlin’deki sığınağında intihar etti, kent 2 Mayıs’ta teslim oldu."
    },
    src: "Hürriyet: 80. yıl (2025)"
  }];

  N["1945-05"] = [{
    who: "o",
    x: {
      en: "Ortaylı dated the end of the war in Europe to 7 May 1945, the day of the German surrender at Reims. Its effects, he argued, lived on, for no war had so devastated the continent that led the world in interpreting events and writing history.",
      tr: "Ortaylı, Avrupa’daki savaşın sonunu Almanya’nın Reims’te teslim olduğu 7 Mayıs 1945’e tarihledi. Ona göre savaşın etkileri sürüyordu; çünkü hiçbir savaş, dünyayı yorumlamada ve tarih yazımında öncülük eden bu kıtayı bu kadar yıkmamıştı."
    },
    src: "Hürriyet: 2. Dünya Savaşı bitti ama etkileri devam ediyor (7.5.2017); Hürriyet: 80. yıl (2025)"
  }, {
    who: "s",
    x: {
      en: "Şengör has warned that ideologies discarded by history can come back — Nazism and Fascism among them, and in his view Marxism too. His remedy is to cling to Atatürk’s rationalism, which for him is simply another name for reason.",
      tr: "Şengör, tarihin bir kenara attığı ideolojilerin geri dönebileceği uyarısında bulunuyor; bunların arasında Nazizm ve Faşizm var, ona göre Marksizm de. Çare olarak, aklın öbür adı saydığı Atatürk akılcılığına sımsıkı tutunmayı öneriyor."
    },
    src: "Şalom: Atatürk akılcılığına sıkı sıkı sarılalım (2019)"
  }];

  N["1945-07"] = [{
    who: "o",
    x: {
      en: "Ortaylı traced Germany’s postwar fate through three conferences of the Big Three — Tehran, Yalta and this month’s meeting at Potsdam. Roosevelt, he noted, had been drawn to the idea of an agrarian Germany stripped of its industry; Stalin wanted a Germany left standing and did not favour that model.",
      tr: "Ortaylı, Almanya’nın savaş sonrası kaderini Üç Büyükler’in üç konferansı — Tahran, Yalta ve bu ay toplanan Potsdam — üzerinden izledi. Onun belirttiğine göre Roosevelt, sanayisinden arındırılmış bir tarım ülkesi Almanya fikrine ilgi duymuştu; Stalin ise ayakta kalan bir Almanya istiyordu ve bu modeli benimsemiyordu."
    },
    src: "Hürriyet: 2. Dünya Savaşı sonrası dünya (ca. 2024)"
  }];

  N["1945-08"] = [{
    who: "s",
    x: {
      en: "Şengör condemns the atomic bombing of Japan without qualification. In a 2023 episode of his online series of what-if conversations he called the dropping of the bomb murder. Hiroshima was bombed on 6 August and Nagasaki on 9 August; by the end of 1945 about 90,000–166,000 people had died in Hiroshima and 60,000–80,000 in Nagasaki.",
      tr: "Şengör, Japonya’ya atom bombası atılmasını hiçbir çekince koymadan mahkûm eder. Varsayımsal tarih sorularını tartıştığı internet dizisinin 2023’teki bir bölümünde bombanın atılmasını cinayet olarak niteledi. Hiroşima 6 Ağustos’ta, Nagazaki 9 Ağustos’ta bombalandı; 1945’in sonuna kadar Hiroşima’da yaklaşık 90.000–166.000, Nagazaki’de 60.000–80.000 kişi hayatını kaybetti."
    },
    src: "YouTube, Celâl Şengör ile Olmasaydı Ne Olurdu?: Atom Bombası Japonya’ya Atılmasaydı? (2023)"
  }];

  N["1945-09"] = [{
    who: "o",
    x: {
      en: "Ortaylı traced the tensions that still divide the Far East, between China, Japan and Korea, straight back to the war years. On 2 September Japan formally surrendered, and Korea, freed from Japanese rule, was divided at the 38th parallel between Soviet and American occupation.",
      tr: "Ortaylı, Uzak Doğu’yu bugün de bölen Çin, Japonya ve Kore arasındaki gerilimlerin kökünü doğrudan savaş yıllarına bağladı. Japonya 2 Eylül’de resmen teslim oldu; Japon yönetiminden kurtulan Kore ise 38. paralel boyunca Sovyet ve Amerikan işgal bölgelerine ayrıldı."
    },
    src: "Hürriyet: 2. Dünya Savaşı bitti ama etkileri devam ediyor (7.5.2017)"
  }];
})();
