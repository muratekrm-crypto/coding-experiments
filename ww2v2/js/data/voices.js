/* WW2 Chronicle — js/data/voices.js
 * "Voices from Türkiye": İlber Ortaylı (1947–2026) and Celâl Şengör (b. 1955).
 *
 * Rules for this file (see SPEC.md):
 *  - Paraphrase only. Nothing here is a quotation; nothing sits inside
 *    quotation marks. Every view names its source (book, column, broadcast,
 *    scientific paper).
 *  - İlber Ortaylı died on 13 March 2026: he is always written of in the past.
 *  - A view that could not be traced to a named source is left out.
 *
 * Provenance (for editors):
 *  Hürriyet columns by İlber Ortaylı — hurriyet.com.tr/yazarlar/ilber-ortayli/
 *    ikinci-cihan-harbinde-turkiyenin-tarafsizligi-41831056 (13.06.2021)
 *    yeni-cizilen-sinirlar-41816381 (23.05.2021)
 *    yakin-tarih-carpitmalari-42390428 (14.01.2024)
 *    olumunun-50-yilinda-ismet-inonu-42387070 (07.01.2024)
 *    birinci-dunya-savasina-girisimizden-evvelki-ak-l-ses-ismet-pasa-41710568 (2020)
 *    2-dunya-savasi-sonrasi-dunya-42456175 (2024)
 *    2-dunya-savasi-bitti-ama-etkileri-devam-ediyor-40449733 (07.05.2017)
 *    ugursuz-safak-41015392 (10.11.2018)
 *    80-yil-42796780 (2025)
 *  Milliyet columns — milliyet.com.tr/yazarlar/ilber-ortayli/
 *    buyuk-savasin-bitisi-1462155 (13.11.2011)
 *    stalingrad-kahraman-sehir-unvanini-hak-eden-bir-yerdi-1195656 (07.02.2010)
 *    kirim-olaylari-1855698 (2014)
 *  Atlas dergisi — atlasdergisi.com/kesfet/kultur/kirim-ilber-ortayli-yazdi.html
 *  Sputnik Türkiye, 07.05.2015 — anlatilaninotesi.com.tr/20150507/1015361052.html
 *  CNN Türk, Gündem Özel, 15.02.2019 (with Çağrı Erhan)
 *  Habertürk TV, Tarihin Arka Odası (guest of Murat Bardakçı)
 *  Nilgün Uysal, Zaman Kaybolmaz: İlber Ortaylı Kitabı (İş Bankası Kültür Yay., 2006)
 *  A. M. C. Şengör, GSA Special Paper 355 (2001)
 *  Şengör, Tüysüz, İmren, Sakınç, Eyidoğan et al., The North Anatolian Fault:
 *    A New Look, Annual Review of Earth and Planetary Sciences 33: 37–112 (2005)
 */
(function () {
  var W = (window.WW2 = window.WW2 || {});

  W.voices = {
    disclaimer: {
      en: "Everything in this section, and in the margin notes inside the month cards, is paraphrase, not quotation. The wording is ours; the views belong to İlber Ortaylı (1947–2026) and Celâl Şengör (b. 1955) as they appear in the books, newspaper columns, broadcasts and scientific papers named under each item, and none of it should be cited as their own words. Where a view could not be traced to a named source, it has been left out.",
      tr: "Bu bölümdeki ve ay kartlarındaki kenar notlarındaki her şey birebir alıntı değil, kendi cümlelerimizle yapılmış bir aktarımdır. Görüşler, her maddenin altında adı verilen kitap, gazete yazısı, yayın ve bilimsel makalelerde göründükleri biçimiyle İlber Ortaylı’ya (1947–2026) ve Celâl Şengör’e (d. 1955) aittir; hiçbiri onların kendi sözleri olarak aktarılmamalıdır. Adı belirtilen bir kaynağa dayandırılamayan görüşlere yer verilmemiştir."
    },

    people: [
      {
        id: "ortayli",
        name: "İlber Ortaylı",
        life: "1947–2026",
        bio: {
          en: "İlber Ortaylı was born on 21 May 1947 in a refugee camp at Bregenz, Austria, to Crimean Tatar parents whom the war and Stalin’s repression had driven from Crimea; the family settled in Türkiye when he was two. A historian of the late Ottoman Empire and modern Türkiye, he taught at Ankara University’s Faculty of Political Science, at Bilkent and at Galatasaray, and directed the Topkapı Palace Museum from 2005 to 2012. For a quarter of a century he wrote a weekly column, first in Milliyet and then in Hürriyet, and through television series and best-selling books such as Yakın Tarihin Gerçekleri (2012) and Türkiye’nin Yakın Tarihi (2018) he became the country’s best-known public historian. He died in Istanbul on 13 March 2026, aged 78.",
          tr: "İlber Ortaylı, 21 Mayıs 1947’de Avusturya’nın Bregenz kentindeki bir mülteci kampında, savaş ve Stalin baskısı yüzünden Kırım’dan kopmuş Kırım Tatarı bir anne babanın çocuğu olarak doğdu; aile o iki yaşındayken Türkiye’ye yerleşti. Son dönem Osmanlı ve modern Türkiye tarihçisi olarak Ankara Üniversitesi Siyasal Bilgiler Fakültesi’nde, Bilkent’te ve Galatasaray’da ders verdi; 2005–2012 yılları arasında Topkapı Sarayı Müzesi’ni yönetti. Çeyrek yüzyıl boyunca önce Milliyet’te, sonra Hürriyet’te haftalık köşe yazıları yazdı; televizyon programları ve Yakın Tarihin Gerçekleri (2012), Türkiye’nin Yakın Tarihi (2018) gibi çok satan kitaplarıyla ülkenin en tanınmış kamusal tarihçisi oldu. 13 Mart 2026’da İstanbul’da, 78 yaşında hayatını kaybetti."
        },
        views: [
          {
            t: { en: "The second act of the Great War", tr: "Büyük Savaş’ın ikinci perdesi" },
            x: {
              en: "Ortaylı read the Second World War as the sequel to the First. The Great War ended in the forest of Compiègne on 11 November 1918 with the victors as exhausted as the vanquished and nationalism and national hatred at their height, and the peace imposed on Germany at Versailles was, for France, revenge for 1870 — in his account one of the roots of the next war. The interwar years were an ominous dawn: the economic ruin left by the war bred upheaval and fascism, from Béla Kun’s revolution in Hungary and Mussolini’s March on Rome to the Spanish Civil War, until Hitler came to power in 1933 carried by genuine popular support.",
              tr: "Ortaylı, İkinci Dünya Savaşı’nı Birincisinin devamı olarak okudu. Büyük Savaş 11 Kasım 1918’de Compiègne Ormanı’nda sona erdiğinde galipler de yenikler kadar tükenmişti, milliyetçilik ve milletler arası nefret doruktaydı; Versay’da Almanya’ya dayatılan barış ise Fransa için 1870’in rövanşıydı ve onun anlatımında bir sonraki savaşın köklerinden biri oldu. İki savaş arası yıllar uğursuz bir şafaktı: savaşın bıraktığı ekonomik yıkım, Macaristan’daki Béla Kun devriminden Mussolini’nin Roma Yürüyüşü’ne ve İspanya İç Savaşı’na uzanan çalkantıları ve faşizmi besledi; sonunda Hitler 1933’te gerçek bir halk desteğiyle iktidara geldi."
            },
            src: "Milliyet, 13.11.2011 · Büyük savaşın bitişi; Hürriyet, 10.11.2018 · Uğursuz şafak"
          },
          {
            t: { en: "İnönü’s neutrality: costly, but right", tr: "İnönü’nün tarafsızlığı: pahalı ama doğru" },
            x: {
              en: "Ortaylı counted İnönü’s refusal to enter the war as the defining success of his foreign policy. Its secret, he argued, was having no illusions: remembering where the German alliance of 1914 had led, Ankara stayed clear of both a German alliance and German ideology, while remaining — alone among the non-belligerents — steadily courteous to Britain in trade, diplomacy and military contacts. Neutrality was not free: foreign trade was strangled, men were taken from productive work into the army, and requisitioned draught animals were stabled in derelict mosques for want of barns. Yet had Türkiye joined the war, he wrote with Yalta in mind, it would not have come out of it like Greece; together with the other Balkan countries it would have been abandoned to the Soviet sphere.",
              tr: "Ortaylı, İnönü’nün savaşa girmeyi reddetmesini dış politikasının belirleyici başarısı saydı. Ona göre işin sırrı hiçbir hayale kapılmamaktı: 1914’teki Alman ittifakının nereye vardığını unutmayan Ankara hem Almanya ile ittifaktan hem de Alman ideolojisinden uzak durdu; bu arada savaş dışı ülkeler arasında İngiltere’ye karşı ticarette, diplomaside ve askerî temaslarda nezaketini hiç bozmayan tek ülke oldu. Tarafsızlığın bedeli ağırdı: dış ticaret tıkandı, insanlar üretimden koparılıp askere alındı, el konulan çift hayvanları ahır bulunamadığı için harap camilerde barındırıldı. Yine de Yalta’yı değerlendirirken yazdığı gibi, Türkiye savaşa girseydi Yunanistan gibi paçayı kurtaramaz, öteki Balkan ülkeleriyle birlikte Sovyet nüfuz alanına terk edilirdi."
            },
            src: "Hürriyet, 13.06.2021 · İkinci Cihan Harbi’nde Türkiye’nin tarafsızlığı; Hürriyet, 23.05.2021 · Yeni çizilen sınırlar"
          },
          {
            t: { en: "Crimea, May 1944", tr: "Kırım, Mayıs 1944" },
            x: {
              en: "The deportation of the Crimean Tatars reached into Ortaylı’s own story: his parents were Crimean Tatars uprooted by the war who met as refugees in Austria, and he was born in a camp at Bregenz in 1947. He recalled that in May 1944 the peninsula was emptied of most of its people — the Tatars above all, together with its other small minorities — through deportation and destruction, and that even after a later Soviet decree opened the way home on paper, return stayed blocked in practice for many years; among the very few Muslims allowed back were, tellingly, vine-growers and winemakers. When Crimea changed hands again in 2014 he urged that the Tatars’ civil rights, schools and culture be protected, since they still could not return to the villages emptied in 1944.",
              tr: "Kırım Tatarlarının sürgünü Ortaylı’nın kendi hikâyesine de dokunuyordu: anne babası, savaşın yurtlarından kopardığı ve Avusturya’da mülteci olarak tanışmış Kırım Tatarlarıydı; kendisi de 1947’de Bregenz’de bir kampta doğdu. Mayıs 1944’te yarımadanın, başta Tatarlar olmak üzere öteki küçük azınlıklarla birlikte halkının büyük kısmından sürgün ve imhayla boşaltıldığını; sonraki bir Sovyet kararnamesi dönüşün yolunu kâğıt üzerinde açtıktan sonra bile geri dönüşün uzun yıllar fiilen engellendiğini yazdı. Geri dönmesine izin verilen bir avuç Müslüman arasında, dikkat çekici biçimde, bağcılıktan ve şarapçılıktan anlayanlar vardı. Kırım 2014’te yeniden el değiştirdiğinde, 1944’te boşaltılan köylerine hâlâ dönemeyen Tatarların medeni haklarının, okullarının ve kültürlerinin korunması çağrısında bulundu."
            },
            src: "Milliyet, 2014 · Kırım olayları; Atlas dergisi · Kırım; Zaman Kaybolmaz: İlber Ortaylı Kitabı · N. Uysal (2006)"
          },
          {
            t: { en: "Stalingrad and the Red Army", tr: "Stalingrad ve Kızıl Ordu" },
            x: {
              en: "Ortaylı never played down the Soviet share of the victory. Defeating the Nazis and driving them out of Russia and Eastern Europe was, he said, the work of the Red Army, made effective by Allied weapons aid, while the Western armies came in through Italy and Normandy. He stressed how unready the Soviet Union had been in June 1941 after trusting its 1939 pact with Germany too far, and judged that Stalingrad, whose people held out street by street until the German Sixth Army surrendered in February 1943, fully deserved its title of hero city. The battle was also family memory: his mother, a young Crimean Tatar woman who had studied in the city, lived through it.",
              tr: "Ortaylı, zaferdeki Sovyet payını hiçbir zaman küçümsemedi. Nazileri yenip Rusya’dan ve Doğu Avrupa’dan söküp atmanın, Müttefik silah yardımıyla etkili hâle gelen Kızıl Ordu’nun eseri olduğunu söyledi; Batılı ordular ise İtalya’dan ve Normandiya’dan girmişti. Sovyetler Birliği’nin 1939’da Almanya ile yaptığı pakta fazla güvendiği için Haziran 1941’de ne kadar hazırlıksız yakalandığını vurguladı; halkı, Alman 6. Ordusu Şubat 1943’te teslim olana dek sokak sokak direnen Stalingrad’ın kahraman şehir unvanını sonuna kadar hak ettiğini yazdı. Bu muharebe aynı zamanda bir aile hatırasıydı: şehirde okumuş genç bir Kırım Tatarı olan annesi Stalingrad’ı bizzat yaşamıştı."
            },
            src: "Sputnik Türkiye, 07.05.2015; Milliyet, 07.02.2010 · Stalingrad kahraman şehir unvanını hak eden bir yerdi; Hürriyet, 2025 · 80. yıl; Tarihin Arka Odası · Habertürk TV"
          },
          {
            t: { en: "The war that never ended", tr: "Bitmeyen savaş" },
            x: {
              en: "For Ortaylı, the war that ended in Europe on 7 May 1945 never stopped producing effects. In its course European Jewry and the Roma were annihilated in Nazi camps that were products of advanced bureaucracy, engineering and chemistry — something without precedent in human history. The war split Europe in two, a divide whose depth became visible only when the communist regimes fell forty years later, and it left behind the tensions among China, Japan and Korea. The least noticed loss was intellectual: when Germans in the 1960s asked whether they were still a nation of poets and thinkers, the answer was no, and the universities and letters of Germany, Poland and Europe seemed to have lost their former power.",
              tr: "Ortaylı’ya göre Avrupa’da 7 Mayıs 1945’te sona eren savaş, etkilerini üretmeyi hiç bırakmadı. Savaş boyunca Avrupa Yahudileri ve Romanlar, gelişmiş bir bürokrasinin, mühendisliğin ve kimyanın ürünü olan Nazi kamplarında yok edildi; bu, insanlık tarihinde benzeri görülmemiş bir şeydi. Savaş Avrupa’yı ikiye böldü — bu ayrılığın derinliği ancak kırk yıl sonra komünist rejimler çöktüğünde görülebildi — ve ardında Çin, Japonya ve Kore arasındaki gerginlikleri bıraktı. En az fark edilen kayıp düşünce alanındaydı: 1960’larda Almanlar hâlâ bir şairler ve düşünürler milleti olup olmadıklarını sorduğunda cevap hayırdı; Almanya’nın, Polonya’nın ve Avrupa’nın üniversiteleri ve edebiyatı eski güçlerini yitirmiş görünüyordu."
            },
            src: "Hürriyet, 07.05.2017 · 2. Dünya Savaşı bitti ama etkileri devam ediyor"
          },
          {
            t: { en: "Deciding Germany’s fate", tr: "Almanya’nın kaderi" },
            x: {
              en: "Ortaylı wrote that Germany’s post-war fate was settled at the Big Three’s meetings in Tehran and Yalta. Roosevelt put forward the idea of turning Germany into a purely agricultural country without industry, while Stalin, contrary to expectation, wanted a Germany left standing and brushed the American model aside. Nor did Ortaylı accept the later legend of a new Germany built from zero: in war the most important factor of production is people, and Germany had kept its engineers and scientists away from the front.",
              tr: "Ortaylı, Almanya’nın savaş sonrası kaderinin Üç Büyükler’in Tahran ve Yalta buluşmalarında belirlendiğini yazdı. Roosevelt Almanya’yı sanayisiz, salt bir tarım ülkesine dönüştürme fikrini ortaya atarken Stalin, beklenenin aksine, ayakta kalan bir Almanya istedi ve Amerikan modelini bir kenara itti. Ortaylı, yeni bir Almanya’nın sıfırdan kurulduğu yolundaki sonradan yaygınlaşan efsaneyi de kabul etmedi: savaşta en önemli üretim faktörü insandır ve Almanya mühendislerini, bilim insanlarını cepheden uzak tutmuştu."
            },
            src: "Hürriyet, 2024 · 2. Dünya Savaşı sonrası dünya"
          },
          {
            t: { en: "Against caricature: İnönü and recent history", tr: "Karikatüre karşı: İnönü ve yakın tarih" },
            x: {
              en: "Ortaylı warned that Türkiye’s recent history is routinely distorted and exaggerated in public argument, and took up the running quarrel over whether staying out of the Second World War was İnönü’s great success or his great error. Marking fifty years since İnönü’s death, he argued that the man cannot be reduced to the head of an authoritarian one-party republic: his career embodied the whole evolution that twentieth-century Turkish politics and administration went through. He even portrayed the staff officer of 1914 as a voice of reason before the Ottoman plunge into the First World War — the lesson that, in Ortaylı’s reading, İnönü carried into the Second.",
              tr: "Ortaylı, Türkiye’nin yakın tarihinin kamuoyu tartışmalarında sıklıkla çarpıtılıp abartıldığı uyarısında bulundu ve İkinci Dünya Savaşı’nın dışında kalmanın İnönü’nün büyük başarısı mı yoksa büyük hatası mı olduğu yolundaki bitmeyen tartışmayı ele aldı. İnönü’nün ölümünün 50. yılında, onun otoriter bir tek parti cumhuriyetinin başkanı olmaya indirgenemeyeceğini savundu: İnönü’nün hayatı, 20. yüzyıl Türk siyasetinin ve devlet idaresinin geçirdiği bütün evrimi temsil ediyordu. 1914’ün kurmay subayını bile, Osmanlı’nın Birinci Dünya Savaşı’na girişinden önce yükselen akıl sesi olarak anlattı; Ortaylı’nın okumasıyla İnönü bu dersi İkinci Savaş’a taşıdı."
            },
            src: "Hürriyet, 14.01.2024 · Yakın tarih çarpıtmaları; Hürriyet, 07.01.2024 · Ölümünün 50. yılında İsmet İnönü; Hürriyet, 2020 · Birinci Dünya Savaşı’na girişimizden evvelki akîl ses: İsmet Paşa"
          },
          {
            t: { en: "The Capital Tax of 1942", tr: "1942 Varlık Vergisi" },
            x: {
              en: "Ortaylı did not pass over the darker pages of wartime Türkiye. The Capital Tax of November 1942 fell hardest on non-Muslim merchants, and he called it a plain disgrace — while refusing to reduce it to a quarrel between minority and majority, since in provincial towns such as Bartın he had found old Muslim families, the Yirmibeşoğlu family among them, ruined by it as well. He made the point in Zaman Kaybolmaz, the long interview-book in which he looked back over his first sixty years.",
              tr: "Ortaylı savaş yıllarının karanlık sayfalarını da görmezden gelmedi. Kasım 1942’de çıkarılan Varlık Vergisi’nin en ağır yükü gayrimüslim tüccarlara bindi; Ortaylı vergiyi düpedüz bir rezalet olarak niteledi, ama bunu bir azınlık-çoğunluk meselesine indirgemeyi reddetti, çünkü Bartın gibi taşra kentlerinde Yirmibeşoğulları gibi köklü Müslüman ailelerin de bu vergiyle çöktüğünü görmüştü. Bu değerlendirmeyi, ilk altmış yılına dönüp baktığı uzun söyleşi kitabı Zaman Kaybolmaz’da dile getirdi."
            },
            src: "Zaman Kaybolmaz: İlber Ortaylı Kitabı · N. Uysal (İş Bankası Kültür Yayınları, 2006)"
          }
        ]
      },

      {
        id: "sengor",
        name: "Celâl Şengör",
        life: "b. 1955",
        bio: {
          en: "A. M. Celâl Şengör was born in Istanbul on 24 March 1955 into a family of immigrants from Rumelia. After Robert College he studied at the State University of New York at Albany (PhD 1982) and made his career at Istanbul Technical University, becoming one of the world’s leading tectonic geologists: the youngest founding member of the Turkish Academy of Sciences, the first Turkish member of Academia Europaea, a foreign member of the US National Academy of Sciences, the American Philosophical Society and the Russian Academy of Sciences, and a recipient of the Gustav Steinmann Medal. He is also a historian of scientific ideas and an outspoken public intellectual who has long written a weekly popular-science column in Cumhuriyet. His last recorded conversation with İlber Ortaylı and the journalist Fatih Altaylı was released in March 2026, days after Ortaylı’s death.",
          tr: "A. M. Celâl Şengör, 24 Mart 1955’te İstanbul’da Rumeli göçmeni bir ailede dünyaya geldi. Robert Kolej’den sonra State University of New York at Albany’de okudu (doktora 1982), meslek hayatını İstanbul Teknik Üniversitesi’nde sürdürdü ve dünyanın önde gelen tektonik jeologlarından biri oldu: Türkiye Bilimler Akademisi’nin en genç kurucu üyesi, Academia Europaea’nın ilk Türk üyesi, ABD Ulusal Bilimler Akademisi’nin, American Philosophical Society’nin ve Rusya Bilimler Akademisi’nin yabancı üyesidir; Gustav Steinmann Madalyası sahibidir. Bilimsel fikirlerin tarihçisi ve sözünü sakınmayan bir kamusal aydın olan Şengör, uzun süredir Cumhuriyet’te haftalık popüler bilim yazıları yazıyor. İlber Ortaylı ve gazeteci Fatih Altaylı ile kaydettiği son sohbet, Ortaylı’nın ölümünden birkaç gün sonra, Mart 2026’da yayımlandı."
        },
        views: [
          {
            t: { en: "Two ways of reading the past", tr: "Geçmişi okumanın iki yolu" },
            x: {
              en: "In a monograph published by the Geological Society of America in 2001, Şengör set two traditions of explaining the past side by side. One, which he traced to the geologist James Hutton and the economist Adam Smith, reconstructs the past from processes that can still be observed and tested in the present; the other, which he traced to the mineralogist Abraham Gottlob Werner and to Karl Marx, reads the present as the product of a set sequence of past stages. By pairing a founder of modern geology with the founder of classical economics, and a Neptunist mineralogist with the theorist of historical materialism, he carried a question of scientific method into the political ideologies of the modern age.",
              tr: "Şengör, Amerika Jeoloji Derneği’nin 2001’de yayımladığı bir monografide geçmişi açıklamanın iki geleneğini yan yana koydu. Jeolog James Hutton’a ve iktisatçı Adam Smith’e dayandırdığı birincisi, geçmişi bugün de gözlenip sınanabilen süreçlerden hareketle yeniden kurar; mineralog Abraham Gottlob Werner’e ve Karl Marx’a dayandırdığı ikincisi ise bugünü, önceden belirlenmiş bir geçmiş evreler dizisinin ürünü olarak okur. Modern jeolojinin kurucularından birini klasik iktisadın kurucusuyla, Neptüncü bir mineralogu da tarihsel materyalizmin kuramcısıyla eşleştirerek bir bilimsel yöntem sorusunu modern çağın siyasi ideolojilerine taşıdı."
            },
            src: "Geological Society of America Special Paper 355 (2001) · Is the Present the Key to the Past or the Past the Key to the Present?"
          },
          {
            t: { en: "The fault beneath wartime Türkiye", tr: "Savaş yıllarında Türkiye’yi sarsan fay" },
            x: {
              en: "In their 2005 review, Şengör and his colleagues describe the North Anatolian Fault as a right-lateral fault more than 1,000 km long — the northern boundary of the Anatolian block, which moves westward relative to Eurasia — and re-examine how it originated and grew. It was this fault that broke under Erzincan in the night of 26–27 December 1939, killing about 33,000 people in the first winter of the war, and again while the war went on, at Erbaa–Niksar (1942), Tosya–Ladik (1943) and Bolu–Gerede (1944). Those wartime shocks belonged to a westward-marching series of great earthquakes that reached İzmit and Düzce in 1999.",
              tr: "Şengör ve çalışma arkadaşları 2005 tarihli derlemelerinde Kuzey Anadolu Fayı’nı, Avrasya’ya göre batıya hareket eden Anadolu blokunun kuzey sınırını oluşturan, 1.000 kilometreyi aşkın sağ yanal bir fay olarak tanımlar ve kökenini, nasıl büyüdüğünü yeniden ele alır. 26’yı 27 Aralık 1939’a bağlayan gece Erzincan’ın altında kırılarak savaşın ilk kışında yaklaşık 33.000 kişinin ölümüne yol açan fay buydu; savaş sürerken de Erbaa–Niksar’da (1942), Tosya–Ladik’te (1943) ve Bolu–Gerede’de (1944) yeniden kırıldı. Savaş yıllarının bu sarsıntıları, 1999’da İzmit ve Düzce’ye ulaşan, batıya doğru ilerleyen büyük depremler dizisinin parçasıydı."
            },
            src: "Annual Review of Earth and Planetary Sciences 33 (2005) · Şengör et al., The North Anatolian Fault: A New Look"
          }
        ]
      }
    ]
  };
})();
