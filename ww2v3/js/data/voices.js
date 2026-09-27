/*
 * voices.js — Voices from Türkiye: İlber Ortaylı (1947–2026) and Celâl Şengör (born 1955).
 * Schema: SPEC §6.4 (W.voices = { disclaimer, people: [{ id, name, life, bio, views }] }).
 * Margin notes for the month cards live in notes.js.
 *
 * Rules followed: every view is a PARAPHRASE (no quotation marks), names a concrete
 * source, and is grounded in something the person demonstrably wrote or said.
 * Ortaylı died on 13 March 2026 and is always written about in the past tense.
 * Evidence = web-search result snippets (the pages themselves could not be fetched).
 *
 * EVIDENCE — İlber Ortaylı
 *   Hürriyet, 80. yıl (2025): end of the war in Europe; Germany's aims (Ukraine's coal,
 *     Baku oil; Romanian oil insufficient; coal shared with Italy); sudden attack from
 *     Brest; after Stalingrad, Tehran fixed May 1944; Red Army to the Elbe and Berlin;
 *     İnönü reportedly laughed at the news of June 1941
 *     https://www.hurriyet.com.tr/yazarlar/ilber-ortayli/80-yil-42796780
 *   Hürriyet, İkinci Cihan Harbi'nde Türkiye'nin tarafsızlığı (13 June 2021)
 *     https://www.hurriyet.com.tr/yazarlar/ilber-ortayli/ikinci-cihan-harbinde-turkiyenin-tarafsizligi-41831056
 *   Hürriyet, 2. Dünya Savaşı bitti ama etkileri devam ediyor (7 May 2017)
 *     https://www.hurriyet.com.tr/yazarlar/ilber-ortayli/2-dunya-savasi-bitti-ama-etkileri-devam-ediyor-40449733
 *     https://t24.com.tr/yasam/prof-ilber-ortayli-2-dunya-savasi-bitti-ama-etkileri-devam-ediyor,403105
 *   Hürriyet, 2. Dünya Savaşı sonrası dünya (undated online; about 2024)
 *     https://www.hurriyet.com.tr/yazarlar/ilber-ortayli/2-dunya-savasi-sonrasi-dunya-42456175
 *   Milliyet, Stalingrad kahraman şehir unvanını hak eden bir yerdi (undated online; about 2010)
 *     https://www.milliyet.com.tr/yazarlar/ilber-ortayli/stalingrad-kahraman-sehir-unvanini-hak-eden-bir-yerdi-1195656
 *   Milliyet, I. Dünya Savaşı (2014, the war's centenary year; dated from the archive id)
 *     https://www.milliyet.com.tr/yazarlar/ilber-ortayli/i-dunya-savasi-1933310
 *   İmparatorluğun Son Nefesi (book), as quoted by T24 (2014): Crimean Turks and the Ottoman world
 *     https://t24.com.tr/haber/ilber-ortayli-kirim-turkleri-osmanlidir,254142
 *   Atlas magazine, Kırım: Hanlar ve Hanedanlar (feature by Ortaylı)
 *     https://www.atlasdergisi.com/kesfet/kultur/kirim-ilber-ortayli-yazdi.html
 *   Biography and family history (Bregenz camp; mother Şefika left Crimea by ship in 1944)
 *     https://en.wikipedia.org/wiki/%C4%B0lber_Ortayl%C4%B1
 *     https://t24.com.tr/yazarlar/serfiraz-ergun/nuriye-ortayli-annem-sefikayi-anlatti-okumaktan-keyif-alirdi-karinlarini-zor-doyurduklari-icin-para-kazanmaya-da-gayret-ederdi,55658
 *     https://www.tarihistan.org/ilber-ortaylinin-dogdugu-multeci-kampi/39565
 *     https://www.karar.com/yazarlar/yildiray-ogur/bregenzdeki-bir-multeci-kampindan-1597821
 *
 * EVIDENCE — Celâl Şengör
 *   Erzincan 1939: Ketin and others urged İnönü to move the town; Erzincan sits in a
 *   sunken basin, built in the wrong place (remarks, 2023)
 *     https://www.hurriyet.com.tr/gundem/prof-dr-celal-sengor-erzincandaki-tehlikeye-dikkat-cekti-sakat-bir-yerde-cokuntu-oyvasinda-oturuyor-42224124
 *     https://www.milliyet.com.tr/gundem/celal-sengor-erzincan-yanlis-yere-insa-edilmis-6907845
 *   Ketin's 1948 paper judged a harbinger of modern continental-deformation studies
 *   (Şengör & McKenzie 1997); Şengör et al. 2005 review dedicated to Ketin
 *     https://en.wikipedia.org/wiki/%C4%B0hsan_Ketin
 *     https://www.annualreviews.org/content/journals/10.1146/annurev.earth.32.101802.120415
 *     https://research.itu.edu.tr/en/publications/the-north-anatolian-fault-a-new-look/
 *   Şengör as Ketin's student at İTÜ (search snippets)
 *     https://www.webtekno.com/jeolojinin-babasi-ihsan-ketin-h132989.html
 *     https://cuneytyardimci.com/ihsan-ketin-i-unutmanin-bedelini-oduyoruz/
 *   Counterfactual: had Atatürk lived, Türkiye would have entered the war and done well
 *   (Mosul, Kirkuk); İnönü tried in February 1945, too late
 *     https://www.aydinlik.com.tr/haber/celal-sengor-yanitladi-ataturk-10-yil-daha-yasasaydi-455946
 *     https://www.youtube.com/watch?v=hkNdbw7ceic
 *     https://eksiseyler.com/celal-sengorun-iddia-ettigi-gibi-ataturk-yasasaydi-ii-dunya-savasina-girer-miydi
 *   Dropping the atomic bomb was murder (series episode, 2023)
 *     https://www.youtube.com/watch?v=58sGCIqm2iA
 *     https://www.youtube.com/watch?v=k0LRqdPkJI0
 *   Cehaletten Kurtulma Sanatı (book): refugee physicists, Szilard, Einstein's letter
 *     https://1000kitap.com/kitap/cehaletten-kurtulma-sanati--433021/duvar?sayfa=2
 *   Şalom interview, Atatürk akılcılığına sıkı sıkı sarılalım (November 2019)
 *     https://www.salom.com.tr/arsiv/haber/112557/ataturk-akilciligina-siki-siki-sarilalim
 *     http://www.karelvalansi.com/2019/11/ataturk-aklclgna-sk-sk-sarlalm.html
 *   Dahi Diktatör (first published 2014): Atatürk as a scientist-statesman
 *     https://www.goodreads.com/book/show/23592682-dahi-diktat-r
 *     https://1000kitap.com/kitap/dahi-diktator--23453
 *   Hasan-Âli Yücel ve Türk Aydınlanması (book): the classics, the Village Institutes
 *     https://www.kitapyurdu.com/kitap/hasan-ali-yucel-ve-turk-aydinlanmasi/379005.html
 *     https://www.goodreads.com/book/show/20320152-hasan-ali-y-cel-ve-t-rk-ayd-nlanmas
 *   Biography
 *     https://en.wikipedia.org/wiki/Cel%C3%A2l_%C5%9Eeng%C3%B6r
 *     https://www.nasonline.org/directory-entry/a-m-celal-sengor-4qvy5k/
 *     https://www.researchgate.net/profile/Ali-Mehmet-Celal-Sengor
 *
 * NOT USED (could not be grounded in their own words with a nameable source):
 *   Ortaylı on the Varlık Vergisi (remark found only second-hand, book unconfirmed), on
 *   the 1945 Soviet demands, Churchill at Adana, Versailles as such, the United Nations,
 *   and on the Sürgün itself; Şengör on the 1933 university reform and the émigré
 *   professors, on Popper, Lysenko or Nazi physics, and the content of several of his
 *   talks whose titles alone were visible (Türkiye in the war, who won the war,
 *   the atomic bomb and the Germans, a joint Teke Tek programme with Ortaylı).
 */
(function () {
  var W = window.WW2 = window.WW2 || {};

  W.voices = {
    disclaimer: {
      en: "The views in this section and the margin notes in the months paraphrase what İlber Ortaylı (1947–2026) and Celâl Şengör wrote or said about the war and its world. None of them is a quotation, and no words are put in their mouths. Each view and note names its source — a book, a newspaper column with its outlet and date, or a recorded talk — under its original Turkish title. Where a note sets a view beside the events of a month, the pairing is ours; unless the note says so, it does not mean they wrote about that event.",
      tr: "Bu bölümdeki görüşler ve aylara eklenen kenar notları, İlber Ortaylı’nın (1947–2026) ve Celâl Şengör’ün savaş ve savaşın dünyası hakkında yazdıklarını ya da söylediklerini kendi cümlelerimizle aktarır. Hiçbiri doğrudan alıntı değildir ve onların ağzından tek bir söz uydurulmamıştır. Her görüş ve not kaynağını — kitap, yayın organı ve tarihiyle köşe yazısı ya da kayda geçmiş bir konuşma — özgün Türkçe adıyla belirtir. Bir not, bir görüşü ayın olaylarının yanına koyduğunda bu eşleştirme bize aittir; notta açıkça söylenmedikçe, onların o olay hakkında yazdığı anlamına gelmez."
    },

    people: [
      {
        id: "ortayli",
        name: "İlber Ortaylı",
        life: { en: "1947–2026", tr: "1947–2026" },
        bio: {
          en: "İlber Ortaylı was born on 21 May 1947 in a refugee camp at Bregenz, Austria, to Crimean Tatar parents whom the war had uprooted; the family soon settled in Türkiye. Trained in Ankara, Vienna and Chicago, he became one of the leading historians of the late Ottoman Empire and of its passage to the Republic, and his İmparatorluğun En Uzun Yüzyılı (1983) became a classic. He taught at Ankara University’s Faculty of Political Science and later at Galatasaray University, and directed the Topkapı Palace Museum from 2005 to 2012. Through his columns in Milliyet and Hürriyet, his lectures and his television appearances he became the best-known public historian in the country. He died on 13 March 2026.",
          tr: "İlber Ortaylı, 21 Mayıs 1947’de Avusturya’nın Bregenz kentindeki bir mülteci kampında, savaşın yurtlarından kopardığı Kırım Tatarı bir anne babanın çocuğu olarak dünyaya geldi; aile kısa süre sonra Türkiye’ye yerleşti. Ankara, Viyana ve Chicago’da yetişti; geç dönem Osmanlı İmparatorluğu’nun ve Cumhuriyet’e geçişin önde gelen tarihçilerinden biri oldu, İmparatorluğun En Uzun Yüzyılı (1983) adlı kitabı bir klasiğe dönüştü. Ankara Üniversitesi Siyasal Bilgiler Fakültesi’nde, ardından Galatasaray Üniversitesi’nde ders verdi; 2005–2012 yılları arasında Topkapı Sarayı Müzesi’nin müdürlüğünü yaptı. Milliyet ve Hürriyet’teki köşe yazıları, konferansları ve televizyon programlarıyla ülkenin en tanınan tarihçisi oldu. 13 Mart 2026’da hayatını kaybetti."
        },
        views: [
          {
            t: { en: "Twenty-five years on", tr: "Yirmi beş yıl sonra" },
            x: {
              en: "Ortaylı read the Second World War as the sequel to the First. In a Milliyet column on the First World War he observed that twenty-five years after 1914, in September, the same country once again started a world war — this time with even more open aggression. He credited Türkiye’s wartime leaders with having learned that lesson; the chief merit of İnönü’s foreign policy, in his view, was that it fell for no illusions and, remembering 1914–18, kept its distance from Germany.",
              tr: "Ortaylı, İkinci Dünya Savaşı’nı Birinci Dünya Savaşı’nın devamı olarak okudu. Milliyet’te Birinci Dünya Savaşı üzerine yazdığı bir yazıda, 1914’ten yirmi beş yıl sonra, Eylül ayında aynı ülkenin bir kez daha, üstelik çok daha açık bir saldırganlıkla dünya savaşı başlattığını hatırlattı. Türkiye’nin savaş yıllarındaki yöneticilerinin bu dersi aldığını da teslim etti; ona göre İnönü dış politikasının asıl erdemi, hiçbir hayale kapılmaması ve 1914–18 tecrübesini unutmadan Almanya’ya mesafeli durmasıydı."
            },
            src: "Milliyet: I. Dünya Savaşı (2014); Hürriyet: İkinci Cihan Harbi’nde Türkiye’nin tarafsızlığı (13.6.2021)"
          },
          {
            t: { en: "Why Türkiye stayed out", tr: "Türkiye neden savaşa girmedi" },
            x: {
              en: "Ortaylı defended the decision to stay out of the war. Turning down Britain’s offer of a fighting alliance was right, he argued, since accepting it would have brought a German occupation of Türkiye’s western coasts and then the intervention of the Red Army. The country also applied the Montreux Convention well, he added, and opened the Straits to no belligerent’s warships. For Türkiye the long, tense wait ended in June 1941, when Germany attacked the Soviet Union — and İnönü, as Ortaylı recounted the story, laughed when the news reached him.",
              tr: "Ortaylı, savaşın dışında kalma kararını savundu. Ona göre İngiltere’nin, Türkiye’yi savaşa sokacak ittifak teklifini geri çevirmek doğruydu; teklif kabul edilseydi Almanya Türkiye’nin batı kıyılarını işgal edecek, ardından Kızıl Ordu devreye girecekti. Ülkenin Montrö Boğazlar Sözleşmesi’ni iyi uyguladığını ve Boğazları hiçbir savaşan tarafın savaş gemilerine açmadığını da vurguladı. Türkiye’deki uzun ve gergin bekleyiş, Almanya Haziran 1941’de Sovyetler Birliği’ne saldırınca sona erdi; Ortaylı’nın aktardığı rivayete göre haber geldiğinde İnönü gülmüştü."
            },
            src: "Hürriyet: İkinci Cihan Harbi’nde Türkiye’nin tarafsızlığı (13.6.2021); Hürriyet: 80. yıl (2025)"
          },
          {
            t: { en: "A war for coal and oil", tr: "Kömür ve petrol için bir savaş" },
            x: {
              en: "Ortaylı stressed the material motives behind Hitler’s war in the East. Germany, he wrote, was after the rich coal of Ukraine and the oil of Baku, since Romanian oil was not enough and German coal would run short once it was shared with allies such as Italy. For the Soviet Union the blow fell suddenly in June 1941, with the German attack across the frontier at Brest.",
              tr: "Ortaylı, Hitler’in Doğu’daki savaşının ardındaki maddi hedeflerin altını çizdi. Yazdığına göre Almanya’nın gözü Ukrayna’nın zengin kömür yataklarında ve Bakü petrolündeydi; çünkü Romanya petrolü yetmiyordu, Alman kömürü de İtalya gibi müttefiklerle paylaşıldıkça tükenecekti. Sovyetler Birliği için darbe Haziran 1941’de, Brest’te sınırı aşan Alman saldırısıyla ansızın geldi."
            },
            src: "Hürriyet: 80. yıl (2025)"
          },
          {
            t: { en: "From the Volga to the Elbe", tr: "Volga’dan Elbe’ye" },
            x: {
              en: "In a Milliyet column Ortaylı wrote that Stalingrad had truly earned its title of hero city. In his account of the war’s course, the Soviet victory there opened the way to Tehran, where Stalin, Churchill and Roosevelt fixed May 1944 for the invasion of France. The end came from the east as well — the Red Army took German territory up to the Elbe and then Berlin itself — and he dated the end of the war in Europe to 7 May 1945.",
              tr: "Ortaylı, Milliyet’teki bir yazısında Stalingrad’ın kahraman şehir unvanını gerçekten hak ettiğini yazdı. Savaşın seyrine dair anlatımında, orada kazanılan Sovyet zaferi Tahran’ın yolunu açtı; Stalin, Churchill ve Roosevelt Tahran’da Fransa’ya yapılacak çıkarmayı Mayıs 1944’e bağladı. Son da doğudan geldi; Kızıl Ordu Alman topraklarını Elbe’ye kadar ele geçirdi, ardından Berlin’i aldı. Ortaylı Avrupa’daki savaşın sonunu 7 Mayıs 1945’e tarihledi."
            },
            src: "Milliyet: Stalingrad kahraman şehir unvanını hak eden bir yerdi (ca. 2010); Hürriyet: 80. yıl (2025)"
          },
          {
            t: { en: "Germany’s fate in three conferences", tr: "Üç konferansta Almanya’nın kaderi" },
            x: {
              en: "Ortaylı traced Germany’s postwar fate through three conferences of the Big Three — Tehran, Yalta and Potsdam. Roosevelt, he noted, was drawn to the idea of turning Germany into an agricultural country stripped of its industry. Stalin, by contrast, wanted a Germany left standing and did not favour Roosevelt’s model.",
              tr: "Ortaylı, Almanya’nın savaş sonrası kaderini Üç Büyükler’in üç konferansı — Tahran, Yalta ve Potsdam — üzerinden izledi. Onun belirttiğine göre Roosevelt, Almanya’yı sanayisinden arındırılmış bir tarım ülkesine dönüştürme fikrine ilgi duyuyordu. Stalin ise ayakta kalan bir Almanya istiyordu ve Roosevelt’in modelini benimsemiyordu."
            },
            src: "Hürriyet: 2. Dünya Savaşı sonrası dünya (ca. 2024)"
          },
          {
            t: { en: "A war whose effects never ended", tr: "Etkileri bitmeyen savaş" },
            x: {
              en: "The war ended in Europe on 7 May 1945, Ortaylı wrote, but its effects lived on. No war, in his view, had so devastated the continent that led the world in interpreting events and writing history. European Jewry was subjected to an operation of extermination, and so were Europe’s Roma. Europe was split in two, and when it reunited after four decades, the gap between East and West that had existed before 1940 turned out to have grown wider. He traced the tensions of the Far East, between China, Japan and Korea, straight back to the war years — and he held that the greatest loss of all, one even some Europeans failed to notice, lay in science and art.",
              tr: "Ortaylı’nın yazdığına göre savaş Avrupa’da 7 Mayıs 1945’te bitti, ama etkileri sürdü. Ona göre hiçbir savaş, dünyayı yorumlamada ve tarih yazımında öncülük eden bu kıtayı bu kadar yıkmamıştı. Avrupa Yahudileri bir imha operasyonuna maruz kaldı, aynı akıbet Avrupa’nın Romanlarının da başına geldi. Avrupa ikiye bölündü; kırk yıl sonra yeniden birleştiğinde, Doğu ile Batı arasında 1940’tan önce de var olan farkların daha da büyüdüğü görüldü. Ortaylı, Çin, Japonya ve Kore arasındaki Uzak Doğu gerilimlerinin kökünü doğrudan savaş yıllarında buldu; en büyük kaybın ise bazı Avrupalıların bile fark etmediği bilim ve sanat alanında yaşandığını savundu."
            },
            src: "Hürriyet: 2. Dünya Savaşı bitti ama etkileri devam ediyor (7.5.2017)"
          },
          {
            t: { en: "Crimea, a family history", tr: "Kırım, bir aile tarihi" },
            x: {
              en: "The war was family history for Ortaylı. His mother left Crimea by sea in May 1944, as the Red Army retook the peninsula and in the very month the Soviet state deported the Crimean Tatars; she reached a camp for displaced Crimeans in Austria, where he was born in 1947. In his book İmparatorluğun Son Nefesi he counted the Crimean Turks as part of the Ottoman world and held that their cultural continuity had to be preserved. He also wrote a feature on the peninsula’s khans and dynasties for Atlas magazine.",
              tr: "Savaş, Ortaylı için bir aile tarihiydi. Annesi, Kızıl Ordu yarımadayı geri alırken, Kırım Tatarlarının sürgüne gönderildiği Mayıs 1944’te Kırım’dan deniz yoluyla ayrıldı ve Avusturya’da yerinden edilmiş Kırımlıların kaldığı bir kampa ulaştı; Ortaylı 1947’de orada dünyaya geldi. İmparatorluğun Son Nefesi adlı kitabında Kırım Türklerini Osmanlı dünyasının bir parçası saydı ve kültürel sürekliliklerinin korunması gerektiğini savundu. Atlas dergisi için yarımadanın hanlarını ve hanedanlarını anlatan bir yazı da kaleme aldı."
            },
            src: "İmparatorluğun Son Nefesi (T24, 2014); Atlas: Kırım – Hanlar ve Hanedanlar; Nuriye Ortaylı, T24"
          }
        ]
      },
      {
        id: "sengor",
        name: "Celâl Şengör",
        life: { en: "born 1955", tr: "1955 doğumlu" },
        bio: {
          en: "Celâl Şengör was born in Istanbul on 24 March 1955. A student of İhsan Ketin, the geologist who recognised the North Anatolian Fault, he took his doctorate at the State University of New York at Albany in 1982 and became a professor in the Faculty of Mines of Istanbul Technical University in 1992. A specialist in tectonics — the architecture and movement of the Earth’s crust — and a historian of geology, he is an international member of the US National Academy of Sciences and a foreign member of the Russian Academy of Sciences, among other academies. He is also a prolific essayist and speaker on science, reason and the Turkish Enlightenment, in books such as Dahi Diktatör, his study of Atatürk, and in an online series of what-if conversations.",
          tr: "Celâl Şengör 24 Mart 1955’te İstanbul’da doğdu. Kuzey Anadolu Fayı’nı tanımlayan jeolog İhsan Ketin’in öğrencisi olan Şengör, doktorasını 1982’de New York Eyalet Üniversitesi’nde (Albany) tamamladı ve 1992’de İstanbul Teknik Üniversitesi Maden Fakültesi’nde profesör oldu. Yer kabuğunun yapısını ve hareketlerini inceleyen tektonik biliminin önde gelen isimlerinden biri ve aynı zamanda bir jeoloji tarihçisi olan Şengör, ABD Ulusal Bilimler Akademisi’nin ve Rusya Bilimler Akademisi’nin yabancı üyesidir; başka akademilere de üyedir. Bilim, akıl ve Türk Aydınlanması üzerine üretken bir deneme yazarı ve konuşmacıdır; Atatürk’ü incelediği Dahi Diktatör gibi kitaplarında ve varsayımsal tarih sorularını tartıştığı internet söyleşi dizisinde bu konuları işler."
        },
        views: [
          {
            t: { en: "The earthquake that revealed a fault", tr: "Bir fayı ortaya çıkaran deprem" },
            x: {
              en: "Şengör, a student of İhsan Ketin, has written and spoken about the Erzincan earthquake of December 1939, which killed nearly 33,000 people. It was the first in a run of great shocks along northern Anatolia from which Ketin concluded in 1948 that a single great fault crossed the region; Şengör and McKenzie later called Ketin’s paper one of the most important forerunners of modern studies of how continents deform, and Şengör’s 2005 review of the North Anatolian Fault was dedicated to Ketin’s memory. He also recalls that after the disaster Ketin and other scientists urged İnönü to move the town. In 2023 he warned that Erzincan still sits in the wrong place, on the floor of a sunken basin along the fault.",
              tr: "İhsan Ketin’in öğrencisi olan Şengör, yaklaşık 33.000 kişinin öldüğü Aralık 1939 Erzincan depremini hem yazılarında hem konuşmalarında ele aldı. Bu deprem, Kuzey Anadolu boyunca birbirini izleyen büyük sarsıntıların ilkiydi; Ketin 1948’de bu diziden, bölgeyi baştan başa kat eden tek bir büyük fay bulunduğu sonucuna vardı. Şengör ve McKenzie sonradan Ketin’in makalesini, kıtaların nasıl deforme olduğunu inceleyen modern çalışmaların en önemli habercilerinden biri saydı; Şengör’ün 2005 tarihli Kuzey Anadolu Fayı derlemesi de Ketin’in anısına ithaf edildi. Şengör, felaketten sonra Ketin’in ve başka bilim insanlarının İnönü’ye kenti taşımayı önerdiğini anlatır; 2023’te de Erzincan’ın hâlâ yanlış yerde, fay boyunca uzanan bir çöküntü ovasının tabanında durduğu uyarısında bulundu."
            },
            src: "Şengör & McKenzie (1997); Şengör et al., Annual Review of Earth and Planetary Sciences 33 (2005); Hürriyet, Milliyet (2023)"
          },
          {
            t: { en: "Had Atatürk lived", tr: "Atatürk yaşasaydı" },
            x: {
              en: "Şengör dissents from the usual praise of wartime neutrality. In an episode of his online series of what-if conversations he argued that, had Atatürk lived, he would have taken Türkiye into the Second World War without harming the country and brought it out well; he would not have been surprised, he said, if Mosul and Kirkuk had been won in the process. İnönü, in his view, tried to do the same in February 1945, but by then it was too late. Ortaylı, by contrast, defended the decision to stay out.",
              tr: "Şengör, savaş yıllarındaki tarafsızlığa yöneltilen yaygın övgüye katılmaz. Varsayımsal tarih sorularını tartıştığı internet dizisinin bir bölümünde, Atatürk yaşasaydı Türkiye’yi ülkeye zarar vermeden İkinci Dünya Savaşı’na sokacağını ve savaştan kazançlı çıkaracağını savundu; Musul ile Kerkük’ün alınmasına bile şaşırmayacağını söyledi. Ona göre İnönü aynı şeyi Şubat 1945’te denedi, ama artık çok geçti. Ortaylı ise savaşın dışında kalma kararını savunmuştu."
            },
            src: "YouTube, Celâl Şengör ile Olmasaydı Ne Olurdu?: Atatürk 10 Yıl Daha Yaşasaydı Ne Olurdu? (ca. 2023); Aydınlık"
          },
          {
            t: { en: "Refugees, a letter and the bomb", tr: "Mülteciler, bir mektup ve bomba" },
            x: {
              en: "Şengör tells the origin of the atomic bomb as a story of people driven out of Germany. In his book Cehaletten Kurtulma Sanatı he describes how refugee physicists grew alarmed when the Reich stopped the export of uranium from occupied Czechoslovakia, and how Leo Szilard drafted a warning to President Roosevelt for Albert Einstein to sign; the Manhattan Project grew out of that letter. He is equally blunt about the weapon’s use; in a 2023 episode of his online series he called the dropping of the atomic bomb on Japan murder.",
              tr: "Şengör, atom bombasının doğuşunu Almanya’dan kaçmak zorunda kalan insanların hikâyesi olarak anlatır. Cehaletten Kurtulma Sanatı adlı kitabında, Almanya işgal ettiği Çekoslovakya’dan uranyum ihracatını durdurunca mülteci fizikçilerin nasıl kaygıya kapıldığını ve Leo Szilard’ın, Albert Einstein’ın imzalayacağı, Başkan Roosevelt’i uyaran mektubu nasıl kaleme aldığını aktarır; Manhattan Projesi bu mektuptan doğdu. Silahın kullanılması konusunda da aynı ölçüde açık sözlüdür; internet dizisinin 2023’teki bir bölümünde Japonya’ya atom bombası atılmasını cinayet olarak niteledi."
            },
            src: "Cehaletten Kurtulma Sanatı; YouTube, Celâl Şengör ile Olmasaydı Ne Olurdu?: Atom Bombası Japonya’ya Atılmasaydı? (2023)"
          },
          {
            t: { en: "Reason against ideology", tr: "İdeolojiye karşı akıl" },
            x: {
              en: "In Dahi Diktatör (2014) Şengör portrays Atatürk as a statesman who applied the method of science to almost every field of his life, and calls him an outstanding social scientist. In a 2019 interview with the Istanbul weekly Şalom he recalled that Atatürk refused to give his party a fixed doctrine, because a doctrine would freeze the movement. The same interview carried a warning. Ideologies that history has discarded, Nazism, Fascism and Marxism among them, can return, and the remedy is to cling to Atatürk’s rationalism, which for Şengör is simply another name for reason.",
              tr: "Şengör, Dahi Diktatör’de (2014) Atatürk’ü bilimin yöntemini hayatının neredeyse her alanına uygulayan bir devlet adamı olarak resmeder ve onu üstün bir sosyal bilimci sayar. İstanbul’da yayımlanan haftalık Şalom gazetesine 2019’da verdiği söyleşide, Atatürk’ün partisine sabit bir doktrin vermeyi reddettiğini, çünkü doktrinin hareketi donduracağını düşündüğünü anlattı. Aynı söyleşide bir uyarıda da bulundu; ona göre tarihin bir kenara attığı Nazizm, Faşizm ve Marksizm gibi ideolojiler geri dönebilir, çare de aklın öbür adı olan Atatürk akılcılığına sımsıkı tutunmaktır."
            },
            src: "Dahi Diktatör (2014); Şalom: Atatürk akılcılığına sıkı sıkı sarılalım (2019)"
          },
          {
            t: { en: "Enlightenment by translation", tr: "Çeviriyle aydınlanma" },
            x: {
              en: "Şengör devoted a book, Hasan-Âli Yücel ve Türk Aydınlanması, to the minister of education whose great projects took shape in the war years. He stresses that for Yücel the translation of the world’s classics was a policy to bring light to a horizon darkened for centuries, one through which people long neglected would learn to think scientifically. In the same spirit he rates the Village Institutes, founded in 1940, very highly.",
              tr: "Şengör, büyük projeleri savaş yıllarında biçimlenen Millî Eğitim Bakanı’na Hasan-Âli Yücel ve Türk Aydınlanması adlı bir kitap ayırdı. Kitapta, Yücel için dünya klasiklerini Türkçeye çevirmenin yüzyıllardır kararmış bir ufku aydınlatacak bir politika olduğunu, uzun zamandır ihmal edilmiş insanların klasikler sayesinde bilimsel düşünmeyi öğreneceğini vurgular. Aynı gözle, 1940’ta kurulan Köy Enstitüleri’ni de çok değerli bulur."
            },
            src: "Hasan-Âli Yücel ve Türk Aydınlanması"
          }
        ]
      }
    ]
  };
})();
