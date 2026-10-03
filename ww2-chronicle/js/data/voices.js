/*
 * voices.js — Voices from Türkiye: İlber Ortaylı (1947–2026) and Celâl Şengör (born 1955).
 * Owner: VOICES. Schema: SPEC §6.4 (W.voices). Margin notes live in notes.js (W.notes).
 *
 * RULES FOLLOWED
 *   Every text is a PARAPHRASE in our own words (no quotation marks), past tense for Ortaylı,
 *   and every view/note names a concrete source. Research was done from search-result
 *   snippets only (direct fetches to Turkish news sites and DergiPark are blocked).
 *   Where a column's year could not be confirmed, the src gives outlet + exact column title
 *   and omits the year rather than guess it.
 *
 * EVIDENCE (URLs consulted; what each grounds)
 *
 * ORTAYLI — biography
 *   https://www.tarihistan.org/ilber-ortaylinin-dogdugu-multeci-kampi/39565
 *   https://www.iscihaber.net/magazin/sefika-ortayli-kimdir-ilber-ortaylinin-annesi-nereli-kokeni-nereye-dayaniyor/213402
 *   https://www.star.com.tr/pazar/hayati-multeci-kampinda-baslayan-bir-bilim-adami-haber-708496/
 *   https://velev.press/portre/ilber-ortayli-multeci-kampinda-dogdu-populer-tarihciligin-zirvesine-cikti/
 *   https://en.wikipedia.org/wiki/%C4%B0lber_Ortayl%C4%B1
 *     -> born 21 May 1947 in the Alberschwende refugee camp near Bregenz, Austria; Crimean Tatar
 *        parents (mother Şefika left Crimea via Akyar/Sevastopol in May 1944; father Kemal from
 *        Ortay near Kefe); family settled in Ankara when he was two; mother taught Russian at
 *        Ankara University. Death on 13 March 2026: build brief and SPEC Appendix B.
 *
 * ORTAYLI — views and notes
 *   [A] Hürriyet, "2. Dünya Savaşı bitti ama etkileri devam ediyor" (May 2017)
 *       https://www.hurriyet.com.tr/yazarlar/ilber-ortayli/2-dunya-savasi-bitti-ama-etkileri-devam-ediyor-40449733
 *       https://t24.com.tr/haber/prof-ilber-ortayli-2-dunya-savasi-bitti-ama-etkileri-devam-ediyor,403105
 *       -> war in Europe ended 7 May 1945 but its effects continue; the real disaster, unnoticed even by
 *          some Europeans, was in science and art (German, Polish, European universities and literature
 *          lost their strength); Far East crisis (China, Japan, Korea) stems entirely from WWII; European
 *          Jewry annihilated, the same for Europe's Roma; death camps a product of advanced bureaucracy,
 *          engineering, chemistry and technology, unknown to humanity before.
 *   [B] Hürriyet, "İkinci Cihan Harbi'nde Türkiye'nin tarafsızlığı" (year not confirmed)
 *       https://www.hurriyet.com.tr/yazarlar/ilber-ortayli/ikinci-cihan-harbinde-turkiyenin-tarafsizligi-41831056
 *       -> İnönü-era policy's key achievement: no illusions, not swept along with Germany, on the
 *          lesson of WWI; Germany not the ally Türkiye wanted; pro-German claims baseless; bureaucracy
 *          not pro-German bar exceptions; İnönü's unspoken antipathy to Germany a basic principle;
 *          Türkiye lived each day in anxiety.
 *   [C] Hürriyet, "80. yıl" (May 2025)
 *       https://www.hurriyet.com.tr/yazarlar/ilber-ortayli/80-yil-42796780
 *       -> June 1941 attack from Brest on an unprepared USSR; Hitler's aim Ukraine's coal and Baku's
 *          oil (Romanian oil insufficient); İnönü reportedly laughed aloud and danced a zeybek when the
 *          news came that morning, Türkiye's anxious wait being over; Red Army to the Elbe and Berlin.
 *   [D] Milliyet (Pazar), "Stalingrad kahraman şehir unvanını hak eden bir yerdi", 7 Feb 2010
 *       https://www.milliyet.com.tr/yazarlar/ilber-ortayli/stalingrad-kahraman-sehir-unvanini-hak-eden-bir-yerdi-1195656
 *       (legacy URL carries the date: .../pazar/yazardetay/07.02.2010/1195656/default.htm)
 *       -> turning point of the great war at Stalingrad; the city deserved the hero-city title; no one
 *          could explain to Hitler that supplying hundreds of thousands so far away was impossible; not
 *          even the harsh winter of 1942 brought him into line; taking the Volga point would open the way
 *          to the Caspian and Baku oil.
 *   [E] Hürriyet, "Çıkarmanın 75. yılı", 16 June 2019
 *       https://www.hurriyet.com.tr/yazarlar/ilber-ortayli/cikarmanin-75-yili-41245442
 *       -> landing planned since 1942, sought above all by Stalin; fixed for May 1944 at Tehran; Normandy
 *          chosen from four targets as most suitable and relatively weakest German point; weather delay;
 *          Utah/Omaha US, Gold/Sword British, Juno Canadian.
 *   [F] Hürriyet, "2. Dünya Savaşı sonrası dünya" (year not confirmed)
 *       https://www.hurriyet.com.tr/yazarlar/ilber-ortayli/2-dunya-savasi-sonrasi-dunya-42456175
 *       -> Germany's fate decided at Tehran, Yalta and Potsdam. (The column's Tehran claim about a plan
 *          to de-industrialise Germany was NOT used: as summarised it conflates the 1944 Morgenthau Plan.)
 *   [G] Hürriyet, "Uğursuz şafak" and "Hitler'in iktidara yürüyüşü" (years not confirmed)
 *       https://www.hurriyet.com.tr/yazarlar/ilber-ortayli/ugursuz-safak-41015392
 *       https://www.hurriyet.com.tr/yazarlar/ilber-ortayli/hitlerin-iktidara-yuruyusu-41728865
 *       -> WWI's economic devastation bred and strengthened regimes such as Nazism; Hitler and the Nazis
 *          came to power in 1933 not by force but with popular support.
 *   [H] Zaman Kaybolmaz (book-length interview with Ortaylı by Nilgün Uysal; İş Bankası Kültür Yayınları, later Kronik)
 *       surfaced with https://www.salom.com.tr/arsiv/haber/85474/varlik-vergisini-aklama-cabalari-
 *       and https://eksisozluk.com/varlik-vergisi--97725?p=3
 *       -> the Varlık Vergisi was not applied to Christians alone; it was a disgrace, not a
 *          minority-or-majority matter.
 *   [I] T24, "İlber Ortaylı: Kırım Türkleri Osmanlı'dır" (2014)
 *       https://t24.com.tr/haber/ilber-ortayli-kirim-turkleri-osmanlidir,254142
 *       -> Crimean Turks are Ottomans whatever name is used; Türkiye must protect their cultural continuity.
 *
 * ŞENGÖR — biography
 *   https://en.wikipedia.org/wiki/Cel%C3%A2l_%C5%9Eeng%C3%B6r
 *   https://blog.baruthotels.com/en/the-life-and-career-of-professor-doctor-celal-sengor
 *   https://2base.com/en/stories/celal-sengor-geologist-turkey-tectonics-earth-science/
 *   https://onedio.co/content/celal-sengoer-a-trailblazing-geologist-with-global-recognition-25176
 *     -> born 24 March 1955 İstanbul; İTÜ professor from 1992, retired 2022; foreign member of the
 *        American Philosophical Society, US National Academy of Sciences, Russian Academy of Sciences;
 *        Bigsby (1999), Gustav Steinmann (2010), Arthur Holmes (2018) medals.
 *   https://www.kayseriolay.com/kayseri-de-dogdu-jeolojinin-babasi-oldu/181583
 *     -> Şengör called İhsan Ketin his teacher in interviews and memorials; he sat in Ketin's İTÜ classes.
 *
 * ŞENGÖR — views and notes
 *   [J] Şengör et al., "The North Anatolian Fault: A New Look", Annu. Rev. Earth Planet. Sci. 33 (2005) 37–112
 *       https://www.annualreviews.org/doi/abs/10.1146/annurev.earth.32.101802.120415
 *       https://www.researchgate.net/publication/344312602_THE_NORTH_ANATOLIAN_FAULT_A_New_Look
 *       https://en.wikipedia.org/wiki/%C4%B0hsan_Ketin
 *       https://www.webtekno.com/jeolojinin-babasi-ihsan-ketin-h132989.html
 *       -> figure: shocks and ruptures since the 26/27 Dec 1939 Erzincan earthquake, with a remarkable
 *          east-to-west migration first emphasized by Egeran & Lahn (1944); Ketin mapped the 1939
 *          ruptures and in 1948 identified one great strike-slip fault along which Anatolia moves west
 *          relative to the Black Sea mountains; Erzincan c. 32,000 dead.
 *   [K] Şalom, "Atatürk akılcılığına sıkı sıkı sarılalım" (2019)
 *       https://www.salom.com.tr/arsiv/haber/112557/ataturk-akilciligina-siki-siki-sarilalim
 *       mirror dated Nov 2019: http://www.karelvalansi.com/2019/11/ataturk-aklclgna-sk-sk-sarlalm.html
 *       -> scholars fleeing Hitler's Germany filled the new İstanbul University in 1933; thanks to
 *          Atatürk, Türkiye became rich overnight.
 *   [L] Webtekno interview by Deniz Şen (April 2025)
 *       https://www.webtekno.com/celal-sengor-roportaj-h158033.html
 *       https://onedio.com/haber/prof-dr-celal-sengor-webtekno-ya-konustu-ezberleri-bozan-aciklamalar-geldi-1287133
 *       -> wars, especially WWII, drove major advances; without WWII he is unsure we would have reached
 *          the Moon, the first steps being the German V-1 and especially V-2; von Braun built the V-2 and
 *          the Saturn V; in a sense the Germans went to the Moon and the Americans did the driving.
 *   [M] KAFA TV, "Olmasaydı Ne Olurdu" (weekly series with Şengör; running by May 2024)
 *       https://eksiseyler.com/celal-sengorun-iddia-ettigi-gibi-ataturk-yasasaydi-ii-dunya-savasina-girer-miydi
 *       https://www.youtube.com/watch?v=hkNdbw7ceic  (series premiere: Atatürk 10 Yıl Daha Yaşasaydı Ne Olurdu?)
 *       https://www.youtube.com/watch?v=Xp8ibArJd0c  (Türkiye 2. Dünya Savaşı'nda Olsaydı Ne Olurdu?, May 2024)
 *       -> with Atatürk, Türkiye would have entered WWII very profitably, possibly taking Mosul and Kirkuk,
 *          without harm; İsmet Paşa tried in February 1945 but too late. Critics cited peace at home,
 *          peace in the world. The remark is widely reported; search summaries place it in this series
 *          (most likely the premiere) — exact episode and date not independently confirmed.
 *   [N] Dahi Diktatör (first edition Ka Kitap, November 2014; later reissued by İnkılâp Kitabevi)
 *       https://www.kitapyurdu.com/kitap/dahi-diktator/459400.html
 *       https://www.idefix.com/dahi-diktator-p-398204
 *       https://1000kitap.com/kitap/dahi-diktator--23453
 *       -> an analysis above all of Atatürk's rationalism; reforms meant to turn the people, under the
 *          guidance of reason, into a fully modern civilised society; takes on whether he was a dictator.
 *   [O] Is the Present the Key to the Past or the Past the Key to the Present? GSA Special Paper 355 (2001)
 *       https://www.researchgate.net/publication/237979123
 *       https://www.amazon.com/Present-Key-Past-Abraham-Geological/dp/0813723558
 *       https://books.google.com/books/about/Is_the_Present_the_Key_to_the_Past_Or_is.html?id=HVwYxAEACAAJ
 *       -> Hutton & Smith read history through the present, Werner & Marx the present through history;
 *          positivism tends to non-actualistic methods, critical rationalism to actualism.
 *
 * SEARCHED BUT NOT GROUNDED (therefore omitted)
 *   Ortaylı: the 1945 Soviet demands and the turn to the West; the Sürgün in his own words (only family
 *   biography and the 2014 Crimean Tatar remarks were found); Yalta beyond the Tehran–Yalta–Potsdam line;
 *   the content of his Milliyet column Varlık Vergisine Yeniden Bakın (2011).
 *   Şengör: scientists' responsibility after the atomic bomb / Oppenheimer; the Einstein letter and the
 *   refugee physicists; the Nazi state's damage to German science in his own words (only the Turkish
 *   side of the 1933 story was found); his position in the Teke Tek (Habertürk) episode with Can Kozcaz
 *   on whether German scientists hid the bomb from Hitler (topic confirmed, position not visible);
 *   the content of his KAFA TV episodes on Türkiye in the war and on who won it.
 */
(function () {
  var W = window.WW2 = window.WW2 || {};

  W.voices = {
    title: { en: "Voices from Türkiye", tr: "Türkiye’den Sesler" },

    disclaimer: {
      en: "This section listens to two Turkish scholars who wrote and spoke about the Second World War and the world it made. One is the historian İlber Ortaylı (1947–2026), the other the geologist and historian of science Celâl Şengör. Everything attributed to them here is our own paraphrase, never a quotation, and every view and margin note names the book, article, column, interview or broadcast it draws on, so that readers can go back to the original. The opinions are theirs, and some are contested. They stand beside the chronicle to deepen it, not to replace the scholarly consensus on which it rests.",
      tr: "Bu bölümde, İkinci Dünya Savaşı ve onun biçimlendirdiği dünya üzerine yazıp konuşmuş iki Türk bilim insanına kulak veriyoruz. Biri tarihçi İlber Ortaylı (1947–2026), diğeri jeolog ve bilim tarihçisi Celâl Şengör. Onlara atfedilen her şey kendi sözcüklerimizle yaptığımız serbest bir aktarımdır, hiçbiri doğrudan alıntı değildir; her görüş ve kenar notu dayandığı kitabı, makaleyi, köşe yazısını, söyleşiyi ya da yayını belirtir, böylece okur özgün kaynağa dönebilir. Görüşler kendilerine aittir ve bazıları tartışmalıdır. Kroniğin dayandığı akademik uzlaşmanın yerine geçmek için değil, onu derinleştirmek için buradadırlar."
    },

    people: [
      {
        id: "ortayli",
        who: "o",
        name: "İlber Ortaylı",
        life: { en: "1947–2026", tr: "1947–2026" },
        bio: {
          en: "İlber Ortaylı was one of Türkiye’s best-known historians of the Ottoman Empire and the modern Republic, and a tireless public teacher in lecture halls, on television and in his newspaper columns. He was born on 21 May 1947 in a refugee camp near Bregenz, Austria, to Crimean Tatar parents who had fled their homeland during the Second World War; the family settled in Ankara when he was two, and his mother taught Russian at Ankara University for many years. He studied in Ankara, Vienna and Chicago, where he worked with the Ottoman historian Halil İnalcık, and taught for decades at Ankara University’s Faculty of Political Science before moving on to Galatasaray and Bilkent universities. From 2005 to 2012 he directed the Topkapı Palace Museum, and his many books, among them the classic İmparatorluğun En Uzun Yüzyılı (The Empire’s Longest Century, 1983), made history one of the most widely read subjects in Türkiye. He died on 13 March 2026.",
          tr: "İlber Ortaylı, Osmanlı İmparatorluğu ve Cumhuriyet tarihinin Türkiye’de en çok tanınan isimlerinden biriydi; konferans salonlarında, televizyonda ve gazete köşelerinde yorulmak bilmez bir halk öğretmeniydi. 21 Mayıs 1947’de Avusturya’da, Bregenz yakınlarındaki bir mülteci kampında, İkinci Dünya Savaşı sırasında yurtlarını terk etmek zorunda kalmış Kırım Tatarı bir anne ile babanın çocuğu olarak doğdu; aile o iki yaşındayken Ankara’ya yerleşti, annesi de uzun yıllar Ankara Üniversitesinde Rusça okuttu. Ankara, Viyana ve Chicago’da okudu, Chicago’da Osmanlı tarihçisi Halil İnalcık’la çalıştı; uzun yıllar Ankara Üniversitesi Siyasal Bilgiler Fakültesinde ders verdikten sonra Galatasaray ve Bilkent üniversitelerinde öğretim üyeliğini sürdürdü. 2005–2012 yıllarında Topkapı Sarayı Müzesinin müdürlüğünü yaptı; aralarında klasikleşmiş İmparatorluğun En Uzun Yüzyılı’nın (1983) da bulunduğu çok sayıda kitabı, tarihi Türkiye’de en çok okunan konulardan biri hâline getirdi. 13 Mart 2026’da hayatını kaybetti."
        },
        views: [
          {
            t: { en: "A war born of the last one", tr: "Bir önceki savaşın çocuğu" },
            x: {
              en: "Ortaylı traced the Second World War back to the wreckage of the First. The economic devastation left by the war of 1914–1918, he wrote, bred and strengthened regimes such as German Nazism. He stressed that Hitler and his party took power in 1933 not by force but with popular support.",
              tr: "Ortaylı, İkinci Dünya Savaşı’nın kökünü Birinci Dünya Savaşı’nın enkazında arıyordu. 1914–1918 savaşının bıraktığı ekonomik yıkımın Alman Nazizmi gibi rejimleri doğurup güçlendirdiğini yazdı. Hitler ile partisinin 1933’te iktidara zorla değil, halkın desteğiyle geldiğinin altını çizdi."
            },
            src: "Hürriyet, Uğursuz şafak; Hürriyet, Hitler’in iktidara yürüyüşü"
          },
          {
            t: { en: "No illusions", tr: "Hayale kapılmamak" },
            x: {
              en: "Ortaylı judged that the great achievement of İnönü’s wartime foreign policy was to fall for no illusions and to keep out of Germany’s orbit, a lesson learned the hard way in the First World War. Germany, he wrote, was never the ally Türkiye wanted, and the charge that wartime Ankara leaned toward Berlin was baseless; apart from a few exceptions, the state’s officials shared no such sympathies. İnönü never voiced his antipathy toward Germany, but in Ortaylı’s view it was one of his fixed principles. Türkiye, he added, became a country that lived each day in anxiety.",
              tr: "Ortaylı’ya göre İnönü’nün savaş yıllarındaki dış politikasının en büyük başarısı, hiçbir hayale kapılmamak ve Almanya’nın yörüngesine girmemekti; bu, Birinci Dünya Savaşı’nda acı biçimde öğrenilmiş bir dersti. Almanya’nın hiçbir zaman Türkiye’nin istediği müttefik olmadığını, savaş yıllarında Ankara’nın Berlin’e yakın durduğu iddiasının asılsız olduğunu yazdı; birkaç istisna dışında devlet kadrolarında böyle bir yakınlık yoktu. Ortaylı’nın gözünde İnönü, Almanya’ya duyduğu antipatiyi hiç dile getirmese de bunu temel ilkelerinden biri olarak koruyordu. Türkiye ise, diye ekledi, her gününü kaygı içinde geçiren bir ülke hâline gelmişti."
            },
            src: "Hürriyet, İkinci Cihan Harbi’nde Türkiye’nin tarafsızlığı"
          },
          {
            t: { en: "The turning point on the Volga", tr: "Volga kıyısındaki dönüm noktası" },
            x: {
              en: "For Ortaylı the turning point of the whole war came at Stalingrad, a city he thought fully deserved its Soviet title of hero city. Taking that strategic point on the Volga, he explained, would have opened the Germans’ way down to the Caspian and the oil of Baku. No one could make Hitler understand that food and ammunition could not reach hundreds of thousands of soldiers so far away, he wrote, and not even the hard winter of 1942 brought him to reason.",
              tr: "Ortaylı’ya göre savaşın asıl dönüm noktası Stalingrad’dı; bu şehrin, Sovyetlerin verdiği kahraman şehir unvanını sonuna kadar hak ettiğini düşünüyordu. Volga üzerindeki bu stratejik noktayı almanın Almanlara Hazar’a ve Bakü petrollerine inen yolu açacağını anlattı. Yazdığına göre, o kadar uzaktaki yüz binlerce askere erzak ve cephane ulaştırılamayacağını Hitler’e kimse anlatamamıştı; 1942’nin sert kışı bile onu yola getirememişti."
            },
            src: "Milliyet, Stalingrad kahraman şehir unvanını hak eden bir yerdi, 2010"
          },
          {
            t: { en: "A morning in Ankara", tr: "Ankara’da bir sabah" },
            x: {
              en: "Writing eighty years after the German defeat, Ortaylı recalled how the war reached the Soviet Union in June 1941, with a German attack across the frontier at Brest-Litovsk that found the country unprepared. Hitler’s real aim, he argued, was economic. Romania’s oil was not enough, so Hitler wanted the rich coal of Ukraine and the oil of Baku. Ortaylı also retold how the news reached Ankara early that morning, when İnönü reportedly laughed aloud and then danced a zeybek, an Aegean folk dance, because Türkiye’s anxious wait was over.",
              tr: "Alman yenilgisinin 80. yılında kaleme aldığı yazıda Ortaylı, savaşın Sovyetler Birliği’ne Haziran 1941’de, Brest-Litovsk’tan sınırı aşan ve ülkeyi hazırlıksız yakalayan bir Alman saldırısıyla geldiğini hatırlattı. Hitler’in asıl amacının ekonomik olduğunu savundu. Romanya petrolü yetmiyordu; bu yüzden Hitler Ukrayna’nın zengin kömür yataklarını ve Bakü petrolünü istiyordu. Ortaylı’nın aktardığına göre haber o sabah erkenden Ankara’ya ulaştığında İnönü önce kahkahalarla gülmüş, ardından zeybek oynamıştı; çünkü Türkiye’nin kaygılı bekleyişi sona ermişti."
            },
            src: "Hürriyet, 80. yıl, 2025"
          },
          {
            t: { en: "What the war destroyed", tr: "Savaşın yıktıkları" },
            x: {
              en: "Looking back in 2017, Ortaylı argued that the war’s effects had not ended with the German surrender of 7 May 1945. The greatest disaster, he wrote, was one that even some European countries failed to notice, the loss in science and art. German, Polish and other European universities, and Europe’s literature too, never regained their former strength. He traced even today’s tensions between China, Japan and Korea entirely to the war years.",
              tr: "Ortaylı 2017’de geriye bakarken, savaşın etkilerinin 7 Mayıs 1945’teki Alman teslimiyetiyle sona ermediğini savundu. Ona göre asıl büyük felaket, bazı Avrupa ülkelerinin bile farkına varmadığı bilim ve sanat alanındaki kayıptı. Alman, Polonya ve öteki Avrupa üniversiteleri de, Avrupa edebiyatı da eski güçlerine bir daha kavuşamadı. Çin, Japonya ve Kore arasındaki bugünkü gerginlikleri bile bütünüyle savaş yıllarına bağladı."
            },
            src: "Hürriyet, 2. Dünya Savaşı bitti ama etkileri devam ediyor, 2017"
          },
          {
            t: { en: "Death made by bureaucracy", tr: "Bürokrasinin ürettiği ölüm" },
            x: {
              en: "Ortaylı wrote that the Jews of Europe suffered annihilation in the war, and that Europe’s Roma shared the same fate. The death camps, he stressed, were something humanity had never known before. What set them apart was that they were the product of advanced bureaucracy, engineering, chemistry and technology.",
              tr: "Ortaylı, Avrupa Yahudilerinin savaşta imha edildiğini, Avrupa’daki Romanların da aynı akıbete uğradığını yazdı. Ölüm kamplarının insanlığın daha önce hiç tanımadığı bir şey olduğunun altını çizdi. Onları öncekilerden ayıran, ileri bir bürokrasinin, mühendisliğin, kimyanın ve teknolojinin ürünü olmalarıydı."
            },
            src: "Hürriyet, 2. Dünya Savaşı bitti ama etkileri devam ediyor, 2017"
          },
          {
            t: { en: "The Capital Tax", tr: "Varlık Vergisi" },
            x: {
              en: "Ortaylı called the Capital Tax of 1942, a one-off wartime levy on wealth whose assessments fell hardest on non-Muslim citizens, a disgrace. He refused to reduce it to a question of minority against majority, pointing out that it had not been imposed on Christians alone. He made the point in Zaman Kaybolmaz, a book-length interview with Nilgün Uysal.",
              tr: "Ortaylı, varlıklı kesimlerden bir kereliğine alınan ve yükü en ağır biçimde gayrimüslim yurttaşlara bindirilen 1942 tarihli Varlık Vergisi’ni utanç verici bir uygulama olarak niteledi. Konuyu bir azınlık-çoğunluk meselesine indirgemeyi reddetti ve verginin yalnızca Hristiyanlara uygulanmadığını hatırlattı. Bu görüşünü, Nilgün Uysal’ın kendisiyle yaptığı uzun söyleşiden oluşan Zaman Kaybolmaz’da dile getirdi."
            },
            src: "Zaman Kaybolmaz, Nilgün Uysal"
          },
          {
            t: { en: "Decided at the conference table", tr: "Masada verilen kararlar" },
            x: {
              en: "Ortaylı held that Germany’s postwar fate was decided step by step at the conference table, at Tehran in late 1943, at Yalta in February 1945 and finally at Potsdam. It was at Tehran, he noted, that the Big Three fixed May 1944 for the landing in France, a second front planned since 1942 and pressed for above all by Stalin. When it came on 6 June 1944, Normandy had been chosen from four possible targets as the most suitable place and the relatively weakest point of the German defences, and bad weather had already forced a postponement.",
              tr: "Ortaylı’ya göre Almanya’nın savaş sonrasındaki kaderi masa başında, adım adım belirlendi; önce 1943 sonunda Tahran’da, ardından Şubat 1945’te Yalta’da, en son da Potsdam’da. Üç Büyüklerin Fransa’ya yapılacak çıkarma için Mayıs 1944’ü Tahran’da kararlaştırdığını hatırlattı; bu, 1942’den beri planlanan ve en çok Stalin’in istediği ikinci cepheydi. Çıkarma 6 Haziran 1944’te geldiğinde Normandiya, dört olası hedef arasından en uygun yer ve Alman savunmasının görece en zayıf noktası olarak seçilmiş, kötü hava ise harekâtı çoktan erteletmişti."
            },
            src: "Hürriyet, 2. Dünya Savaşı sonrası dünya; Hürriyet, Çıkarmanın 75. yılı, 2019"
          }
        ]
      },
      {
        id: "sengor",
        who: "s",
        name: "Celâl Şengör",
        life: { en: "born 1955", tr: "1955 doğumlu" },
        bio: {
          en: "Celâl Şengör, born in İstanbul in 1955, is a geologist whose work on how continents are assembled and torn apart, from the vanished Tethys Ocean to the mountain belts of Central Asia and the North Anatolian Fault, made him one of the best-known earth scientists of his generation. Trained at İstanbul Technical University (İTÜ) and at the State University of New York at Albany, he was a professor at İTÜ from 1992 until he retired in 2022. He is a foreign member of the US National Academy of Sciences, the American Philosophical Society and the Russian Academy of Sciences, and has received the Bigsby, Gustav Steinmann and Arthur Holmes medals. A student of İhsan Ketin, the geologist who recognised the North Anatolian Fault after the earthquakes of the war years, he has written widely on the history of geology and of science. He is also a prolific essayist and public speaker in Turkish, and his book Dahi Diktatör (Genius Dictator) portrays Atatürk as a leader guided by reason.",
          tr: "1955’te İstanbul’da doğan Celâl Şengör, kıtaların nasıl bir araya gelip parçalandığı üzerine, yitik Tetis Okyanusu’ndan Orta Asya’nın dağ kuşaklarına ve Kuzey Anadolu Fayı’na uzanan çalışmalarıyla kuşağının en tanınmış yer bilimcilerinden biri oldu. İstanbul Teknik Üniversitesinde (İTÜ) ve New York Eyalet Üniversitesinde (Albany) yetişti; 1992’den 2022’de emekli oluncaya dek İTÜ’de profesör olarak çalıştı. ABD Ulusal Bilimler Akademisinin, Amerikan Felsefe Derneğinin ve Rusya Bilimler Akademisinin yabancı üyesidir; Bigsby, Gustav Steinmann ve Arthur Holmes madalyalarıyla onurlandırılmıştır. Savaş yıllarının depremlerinin ardından Kuzey Anadolu Fayı’nı tanımlayan jeolog İhsan Ketin’in öğrencisi olan Şengör, jeoloji tarihi ve genel olarak bilim tarihi üzerine de çok yazmıştır. Türkçede üretken bir deneme yazarı ve konuşmacıdır; Dahi Diktatör adlı kitabında Atatürk’ü aklı kendine rehber edinmiş bir lider olarak ele alır."
        },
        views: [
          {
            t: { en: "The fault the war years revealed", tr: "Savaş yıllarının ortaya çıkardığı fay" },
            x: {
              en: "Şengör, who studied under İhsan Ketin, has done much to tell how the North Anatolian Fault was discovered. The review of the fault that he led in 2005 shows how the great shocks that followed the Erzincan earthquake of 26–27 December 1939 marched remarkably from east to west along the same line, a pattern first stressed by Egeran and Lahn in 1944. Ketin, who had mapped the ground ruptures in the field, concluded in 1948 that they belonged to one great strike-slip fault, along which Anatolia slides westward past the mountains of the Black Sea coast. On a strike-slip fault the two sides move past each other horizontally.",
              tr: "İhsan Ketin’in öğrencisi olan Şengör, Kuzey Anadolu Fayı’nın nasıl keşfedildiğinin anlatılmasına büyük katkı yaptı. İlk yazarı olduğu 2005 tarihli derleme makalesi, 26–27 Aralık 1939 Erzincan depremini izleyen büyük sarsıntıların aynı hat boyunca dikkat çekici biçimde doğudan batıya ilerlediğini gösterir; bu örüntüyü ilk vurgulayanlar 1944’te Egeran ile Lahn olmuştu. Yüzey kırıklarını arazide haritalayan Ketin ise 1948’de bunların tek bir büyük doğrultu atımlı faya ait olduğu, Anadolu’nun bu fay boyunca Karadeniz kıyısındaki dağlara göre batıya kaydığı sonucuna vardı. Doğrultu atımlı bir fayda iki blok birbirinin yanından yatay olarak kayar."
            },
            src: "Şengör et al., The North Anatolian Fault — A New Look, Annual Review of Earth and Planetary Sciences 33, 2005"
          },
          {
            t: { en: "Rich overnight", tr: "Bir gecede zenginleşen ülke" },
            x: {
              en: "Şengör has pointed to what Türkiye gained from Hitler’s war on scholarship. From 1933, professors dismissed in Germany for their Jewish origins or their politics filled the chairs of the new İstanbul University, which Atatürk’s university reform created in place of the old Ottoman Darülfünun. Thanks to Atatürk, Şengör said, Türkiye grew rich overnight. He tied the point to a wider plea to hold fast to Atatürk’s rationalism.",
              tr: "Şengör, Hitler’in bilime açtığı savaştan Türkiye’nin ne kazandığına dikkat çekti. 1933’ten itibaren Almanya’da Yahudi kökenleri ya da siyasi görüşleri yüzünden görevden atılan profesörler, Atatürk’ün üniversite reformuyla eski Osmanlı Darülfünununun yerine kurulan yeni İstanbul Üniversitesinin kürsülerini doldurdu. Şengör’e göre Türkiye, Atatürk sayesinde bir gecede zenginleşti. Bu tespiti, Atatürk’ün akılcılığına sıkı sıkıya sarılma çağrısına bağladı."
            },
            src: "Şalom, Atatürk akılcılığına sıkı sıkı sarılalım, 2019"
          },
          {
            t: { en: "From the V-2 to the Moon", tr: "V-2’den Ay’a" },
            x: {
              en: "Şengör has argued that wars, and above all the Second World War, drove some of the most important advances in technology. Without that war, he said, he could not be sure humanity would ever have reached the Moon, because the first steps were Germany’s V-1 and above all V-2 rockets — weapons built largely by forced labourers and concentration-camp prisoners, thousands of whom died. The engineer behind the V-2, Wernher von Braun, later built the Saturn V that carried Americans to the Moon, and Şengör joked that it was really the Germans who went to the Moon, with the Americans doing the driving.",
              tr: "Şengör’e göre savaşlar, en başta da İkinci Dünya Savaşı, teknolojideki en önemli ilerlemelerin bazılarını tetikledi. O savaş olmasaydı insanlığın Ay’a gidip gidemeyeceğinden emin olamayacağını söyledi; çünkü ilk adımlar Almanların V-1 ve özellikle V-2 roketleriydi; bu silahları büyük ölçüde zorla çalıştırılan işçiler ve binlercesi hayatını kaybeden toplama kampı mahkûmları üretmişti. V-2’yi yapan mühendis Wernher von Braun, Amerikalıları Ay’a götüren Saturn V roketini de yaptı; Şengör’ün esprili ifadesiyle Ay’a aslında Almanlar gitti, Amerikalılar da şoförlük yaptı."
            },
            src: "Webtekno, Deniz Şen, 2025"
          },
          {
            t: { en: "Had Atatürk lived", tr: "Atatürk yaşasaydı" },
            x: {
              en: "Şengör has made a what-if argument that runs against the usual view of Türkiye’s neutrality. Had Türkiye entered the Second World War under Atatürk, he argued, it would have come out with great profit, and he would not have been surprised to see Mosul and Kirkuk won; Atatürk, in his view, would have entered that war without harming the country. İnönü, Şengör added, tried to do the same in February 1945, but by then it was far too late. Critics answered with Atatürk’s own motto, peace at home, peace in the world.",
              tr: "Şengör, Türkiye’nin savaş dışı kalışına dair yaygın görüşe ters düşen bir varsayım ileri sürdü. Türkiye İkinci Dünya Savaşı’na Atatürk’le girseydi çok kârlı çıkacağını, Musul ile Kerkük’ün alınmasına bile şaşırmayacağını söyledi; ona göre Atatürk bu savaşa ülkeye zarar vermeden girerdi. İnönü’nün aynı şeyi Şubat 1945’te denediğini, ama artık çok geç kalındığını ekledi. Eleştirmenler buna Atatürk’ün Yurtta sulh, cihanda sulh ilkesiyle karşılık verdi."
            },
            src: "KAFA TV, Olmasaydı Ne Olurdu"
          },
          {
            t: { en: "Reason as a guide", tr: "Rehber olarak akıl" },
            x: {
              en: "In Dahi Diktatör (Genius Dictator), Şengör reads Atatürk above all as a rationalist. The founder of the Republic, in his account, showed what reason can achieve, and the aim of all his reforms was to turn the people of Türkiye, under the guidance of reason, into a fully modern and civilised society. The provocative title confronts head-on the question of whether Atatürk was a dictator.",
              tr: "Şengör, Dahi Diktatör’de Atatürk’ü her şeyden önce bir akılcı olarak okur. Ona göre Cumhuriyet’in kurucusu aklın neler başarabileceğini göstermiştir; bütün devrimlerinin amacı, Türkiye halkını aklın rehberliğinde tümüyle çağdaş ve uygar bir topluma dönüştürmekti. Kitabın kışkırtıcı adı, Atatürk’ün bir diktatör olup olmadığı sorusuyla doğrudan yüzleşir."
            },
            src: "Dahi Diktatör, 2014"
          },
          {
            t: { en: "Two ways of reading history", tr: "Tarihi okumanın iki yolu" },
            x: {
              en: "In a monograph published by the Geological Society of America in 2001, Şengör compared how two students of nature, James Hutton and Abraham Gottlob Werner, and two students of society, Adam Smith and Karl Marx, interpreted history. Smith and Hutton, he argued, read the past in the light of the present, whereas Marx and Werner read the present in the light of the past. In his account the positivist habit of mind tends to produce histories that ignore the processes at work today, while Karl Popper’s critical rationalism, which tests bold guesses against evidence, leads to actualism, the principle that processes we can watch now are the key to understanding the past.",
              tr: "Şengör, 2001’de Amerika Jeoloji Derneğinin yayımladığı bir monografide, iki doğa bilimcisinin (James Hutton ile Abraham Gottlob Werner) ve iki toplum düşünürünün (Adam Smith ile Karl Marx) tarihi nasıl yorumladığını karşılaştırdı. Ona göre Smith ile Hutton geçmişi bugünün ışığında okurken, Marx ile Werner bugünü geçmişin ışığında okudu. Pozitivist düşünme alışkanlığının bugün iş başındaki süreçleri göz ardı eden tarih yazımlarına, Karl Popper’ın cesur tahminleri kanıtla sınayan eleştirel akılcılığının ise aktüalizme, yani bugün gözlediğimiz süreçlerin geçmişi anlamanın anahtarı olduğu ilkesine götürdüğünü savundu."
            },
            src: "Is the Present the Key to the Past or the Past the Key to the Present?, Geological Society of America Special Paper 355, 2001"
          }
        ]
      }
    ]
  };
})();
