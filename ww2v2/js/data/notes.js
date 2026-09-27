/* WW2 Chronicle — js/data/notes.js
 * Margin notes inside the month cards: İlber Ortaylı (1947–2026) = "o",
 * Celâl Şengör (b. 1955) = "s".
 *
 * Rules (see SPEC.md): paraphrase only, never quotation; every note names its
 * source; 1–2 notes per month; Ortaylı is always written of in the past.
 * Sources and their URLs are listed in the header of js/data/voices.js.
 * A note sits on the month whose events its subject bears on; where a short
 * factual clause links the note to the month (e.g. who signed a treaty), it
 * is ordinary historical context, not attributed wording.
 */
(function () {
  var W = (window.WW2 = window.WW2 || {});

  var HUR_NEUTRAL = "Hürriyet, 13.06.2021 · İkinci Cihan Harbi’nde Türkiye’nin tarafsızlığı";
  var HUR_LEGACY = "Hürriyet, 07.05.2017 · 2. Dünya Savaşı bitti ama etkileri devam ediyor";
  var HUR_POSTWAR = "Hürriyet, 2024 · 2. Dünya Savaşı sonrası dünya";
  var HUR_80 = "Hürriyet, 2025 · 80. yıl";
  var NAF = "Annual Review of Earth and Planetary Sciences 33 (2005) · Şengör et al., The North Anatolian Fault: A New Look";
  var ZAMAN = "Zaman Kaybolmaz: İlber Ortaylı Kitabı · N. Uysal (İş Bankası Kültür Yayınları, 2006)";

  W.notes = {
    "1939-09": [
      {
        who: "o",
        x: {
          en: "Ortaylı called the interwar decades an ominous dawn. In his account the economic ruin left by the Great War bred upheaval and fascism — Béla Kun’s short-lived revolution in Hungary, Mussolini’s March on Rome, the Spanish Civil War — until Hitler came to power in 1933 carried by genuine popular support. The war that began this month grew, in his telling, out of those years.",
          tr: "Ortaylı iki savaş arası yılları uğursuz bir şafak olarak nitelendirdi. Onun anlatımında Büyük Savaş’ın bıraktığı ekonomik yıkım, Macaristan’da Béla Kun’un kısa ömürlü devriminden Mussolini’nin Roma Yürüyüşü’ne ve İspanya İç Savaşı’na uzanan çalkantıları ve faşizmi besledi; sonunda Hitler 1933’te gerçek bir halk desteğiyle iktidara geldi. Bu ay başlayan savaş, onun gözünde o yılların içinden doğdu."
        },
        src: "Hürriyet, 10.11.2018 · Uğursuz şafak"
      }
    ],

    "1939-10": [
      {
        who: "o",
        x: {
          en: "Of all the countries that stayed out of the war, Ortaylı stressed, Türkiye alone kept a steady, courteous line toward Britain, never shifting it in trade, in diplomacy or even in military contacts. He also recalled that airmen who came down and sailors whose ships went down in Turkish territory were treated humanely — Axis crews exactly like Allied ones.",
          tr: "Ortaylı’nın vurguladığı gibi, savaşın dışında kalan ülkeler arasında İngiltere’ye karşı nazik ve istikrarlı çizgisini ticarette, diplomaside, hatta askerî temaslarda hiç değiştirmeyen tek ülke Türkiye’ydi. Türk topraklarına ve sularına düşen havacılara, gemisi batan denizcilere insanca davranıldığını da hatırlattı; Mihver mürettebatı da Müttefiklerinkiyle aynı muameleyi gördü."
        },
        src: HUR_NEUTRAL
      }
    ],

    "1939-12": [
      {
        who: "s",
        x: {
          en: "The earthquake that levelled Erzincan in the night of 26–27 December 1939, killing about 33,000 people in the first winter of the war, came from the North Anatolian Fault. In their 2005 review Şengör and his colleagues describe it as a right-lateral fault more than 1,000 km long — the northern boundary of the Anatolian block, which moves westward relative to Eurasia — and re-examine how it originated and grew. Erzincan opened a chain of great ruptures that marched west along the fault through the war years.",
          tr: "26’yı 27 Aralık 1939’a bağlayan gece Erzincan’ı yerle bir eden ve savaşın ilk kışında yaklaşık 33.000 kişinin ölümüne yol açan deprem, Kuzey Anadolu Fayı’ndan geldi. Şengör ve çalışma arkadaşları 2005 tarihli derlemelerinde bu fayı, Avrasya’ya göre batıya hareket eden Anadolu blokunun kuzey sınırını oluşturan, 1.000 kilometreyi aşkın sağ yanal bir fay olarak tanımlar; kökenini ve nasıl büyüdüğünü de yeniden ele alır. Erzincan, savaş yıllarında fay hattı üzerinde batıya doğru ilerleyen büyük kırılmalar zincirinin ilk halkası oldu."
        },
        src: NAF
      }
    ],

    "1940-01": [
      {
        who: "o",
        x: {
          en: "Neutrality, Ortaylı reminded his readers, came at a price. İnönü’s Türkiye lived through years of wartime scarcity: foreign trade was strangled, men were taken from productive work into the army, and requisitioned draught animals had to be stabled in derelict mosques for want of barns. In his judgment it was still a price worth paying to stay out of the fighting.",
          tr: "Ortaylı, tarafsızlığın bir bedeli olduğunu okurlarına hatırlattı. İnönü Türkiyesi yıllarca savaşın getirdiği darlığı yaşadı: dış ticaret tıkandı, insanlar üretimden koparılıp askere alındı, el konulan çift hayvanları ahır bulunamadığı için harap camilerde barındırıldı. Yine de ona göre bu, savaşın dışında kalmak için ödenmeye değer bir bedeldi."
        },
        src: HUR_NEUTRAL
      }
    ],

    "1940-06": [
      {
        who: "o",
        x: {
          en: "For Ortaylı the Great War really ended in the forest of Compiègne, with the armistice of 11 November 1918. The victors, he wrote, were as exhausted as the vanquished, nationalism and national hatred were at their height, and the peace then imposed on Germany at Versailles was France’s revenge for 1870 — one of the roots of the Second World War.",
          tr: "Ortaylı’ya göre Büyük Savaş asıl olarak 11 Kasım 1918’de Compiègne Ormanı’nda imzalanan mütarekeyle bitti. Galipler de yenikler kadar tükenmişti, milliyetçilik ve milletler arası nefret doruktaydı; ardından Versay’da Almanya’ya dayatılan barış, Fransa’nın 1870’in rövanşını almasıydı ve İkinci Dünya Savaşı’nın köklerinden biri oldu."
        },
        src: "Milliyet, 13.11.2011 · Büyük savaşın bitişi"
      }
    ],

    "1941-06": [
      {
        who: "o",
        x: {
          en: "Looking back eighty years later, Ortaylı stressed how suddenly the war fell on the Soviet Union. German armies struck across the frontier at Brest into a country that was not ready, because Moscow had placed too much trust in its 1939 pact with Berlin.",
          tr: "Ortaylı, seksen yıl sonra geriye bakarken savaşın Sovyetler Birliği’nin üzerine ne kadar ansızın çöktüğünü vurguladı. Alman orduları Brest’te sınırı aşarak hazırlıksız bir ülkeye girdi; çünkü Moskova 1939’da Berlin’le imzaladığı pakta fazlasıyla güvenmişti."
        },
        src: HUR_80
      },
      {
        who: "o",
        x: {
          en: "On the Turkish side of the month, Ortaylı argued that the pro-German airs of statesmen such as Şükrü Saracoğlu — the foreign minister who signed the friendship treaty with Germany on 18 June — and Numan Menemencioğlu were not private sympathies but a role played on orders. İnönü, in his reading, was deliberately staging a piece of theatre as part of the balancing act that kept Türkiye out of the war.",
          tr: "Ayın Türkiye cephesinde Ortaylı, 18 Haziran’da Almanya ile dostluk antlaşmasını imzalayan Dışişleri Bakanı Şükrü Saracoğlu’nun ve Numan Menemencioğlu’nun Alman yanlısı görüntüsünün kişisel bir sempati değil, emirle oynanan bir rol olduğunu savundu. Onun okumasıyla İnönü, Türkiye’yi savaşın dışında tutan denge oyununun bir parçası olarak bilinçli bir tiyatro sahneliyordu."
        },
        src: "Gündem Özel · CNN Türk, 15.02.2019"
      }
    ],

    "1942-01": [
      {
        who: "o",
        x: {
          en: "Ortaylı counted the destruction of European Jewry — and of the Roma — among the war’s defining facts, and stressed what made it unprecedented: the Nazi camps were products of an advanced bureaucracy, of engineering, chemistry and technology. Nothing comparable, he wrote, had existed before in human history; millions were annihilated.",
          tr: "Ortaylı, Avrupa Yahudilerinin ve Romanların yok edilişini savaşın belirleyici gerçekleri arasında saydı ve onu eşsiz kılan şeyin altını çizdi: Nazi kampları gelişmiş bir bürokrasinin, mühendisliğin, kimyanın ve teknolojinin ürünüydü. Yazdığına göre insanlık tarihinde benzeri daha önce görülmemişti; milyonlarca insan yok edildi."
        },
        src: HUR_LEGACY
      }
    ],

    "1942-09": [
      {
        who: "o",
        x: {
          en: "Stalingrad was family history for Ortaylı. As Murat Bardakçı’s guest on the television programme Tarihin Arka Odası he recounted how his mother Şefika, a young Crimean Tatar woman who had studied Russian language and literature in the city, lived through the battle for Stalingrad. After long, separate journeys out of Crimea, his parents met as refugees in wartime Austria, where he was born in 1947.",
          tr: "Stalingrad, Ortaylı için bir aile hikâyesiydi. Murat Bardakçı’nın Tarihin Arka Odası programına konuk olduğunda, şehirde Rus dili ve edebiyatı okumuş genç bir Kırım Tatarı olan annesi Şefika Hanım’ın Stalingrad muharebesini nasıl yaşadığını anlattı. Anne babası Kırım’dan ayrı ayrı uzun yolculuklardan sonra savaş yıllarında Avusturya’da mülteci olarak tanıştı; Ortaylı 1947’de orada doğdu."
        },
        src: "Tarihin Arka Odası · Habertürk TV; " + ZAMAN
      }
    ],

    "1942-11": [
      {
        who: "o",
        x: {
          en: "The Capital Tax passed this month fell hardest on non-Muslim merchants. Ortaylı called it a plain disgrace, and insisted it should not be filed away as a quarrel between minority and majority: in provincial towns such as Bartın he had found old Muslim families, the Yirmibeşoğlu family among them, ruined by it too.",
          tr: "Bu ay çıkarılan Varlık Vergisi’nin en ağır yükü gayrimüslim tüccarlara bindi. Ortaylı vergiyi düpedüz bir rezalet olarak niteledi ve bunun bir azınlık-çoğunluk meselesine indirgenmemesi gerektiğini söyledi: Bartın gibi taşra kentlerinde Yirmibeşoğulları gibi köklü Müslüman ailelerin de bu vergiyle çöktüğünü görmüştü."
        },
        src: ZAMAN
      }
    ],

    "1943-01": [
      {
        who: "o",
        x: {
          en: "Ortaylı warned against reducing İnönü — the man Churchill came to Adana this month to win over — to the head of an authoritarian one-party republic. In his reading İnönü embodied the whole evolution that twentieth-century Turkish politics and administration went through.",
          tr: "Ortaylı, Churchill’in bu ay Adana’ya gelip ikna etmeye çalıştığı İnönü’yü otoriter bir tek parti cumhuriyetinin başkanından ibaret görmeye karşı uyardı. Onun okumasıyla İnönü, 20. yüzyıl Türk siyasetinin ve devlet idaresinin geçirdiği bütün evrimi temsil ediyordu."
        },
        src: "Hürriyet, 07.01.2024 · Ölümünün 50. yılında İsmet İnönü"
      }
    ],

    "1943-02": [
      {
        who: "o",
        x: {
          en: "When the German Sixth Army — which he put at some 250,000 men — surrendered on 2 February, Stalingrad had, in Ortaylı’s judgment, fully earned its title of hero city: its people had held out street by street. He added that the party’s political commissar there was Nikita Khrushchev, a stubborn and ruthless party man who made his career at Stalingrad — and who later renamed the city Volgograd, wiping Stalin’s name off the Soviet map.",
          tr: "Ortaylı’ya göre, 250.000 kişilik olduğunu belirttiği Alman 6. Ordusu 2 Şubat’ta teslim olduğunda Stalingrad kahraman şehir unvanını sonuna kadar hak etmişti: halkı sokak sokak direnmişti. Şehirdeki parti siyasi komiserinin, kariyerini Stalingrad’da yapan inatçı ve acımasız Nikita Kruşçev olduğunu da hatırlattı; Kruşçev daha sonra şehrin adını Volgograd yapacak, Stalin’in adını Sovyet haritasından silecekti."
        },
        src: "Milliyet, 07.02.2010 · Stalingrad kahraman şehir unvanını hak eden bir yerdi"
      }
    ],

    "1943-11": [
      {
        who: "o",
        x: {
          en: "Ortaylı wrote that Germany’s post-war fate was decided at the Big Three meetings in Tehran and, later, Yalta. In those years Roosevelt put forward the idea of turning Germany into a purely agricultural country stripped of industry, while Stalin — against expectation — wanted a Germany left standing and brushed the American model aside.",
          tr: "Ortaylı, Almanya’nın savaş sonrası kaderinin Üç Büyükler’in Tahran’daki ve ardından Yalta’daki buluşmalarında belirlendiğini yazdı. O yıllarda Roosevelt Almanya’yı sanayiden arındırılmış bir tarım ülkesine dönüştürme fikrini ortaya atarken Stalin, beklenenin aksine, ayakta kalan bir Almanya istedi ve Amerikan modelini bir kenara itti."
        },
        src: HUR_POSTWAR
      }
    ],

    "1943-12": [
      {
        who: "o",
        x: {
          en: "At Cairo this month Roosevelt and Churchill pressed İnönü once more to bring Türkiye into the war. Whether his refusal was a great success or a blunder is still argued in Türkiye; Ortaylı took up the quarrel in a column on the distortions of recent history, and his own verdict, repeated across many columns, was that staying out had been right.",
          tr: "Roosevelt ve Churchill bu ay Kahire’de Türkiye’yi savaşa sokması için İnönü’yü bir kez daha zorladı. İnönü’nün bu baskıyı geri çevirmesinin büyük bir başarı mı yoksa bir hata mı olduğu Türkiye’de hâlâ tartışılır; Ortaylı bu tartışmayı yakın tarihin çarpıtılmasını konu alan bir yazısında ele aldı. Pek çok yazısında tekrarladığı kendi hükmü ise savaşın dışında kalmanın doğru olduğuydu."
        },
        src: "Hürriyet, 14.01.2024 · Yakın tarih çarpıtmaları"
      }
    ],

    "1944-02": [
      {
        who: "s",
        x: {
          en: "Barely four years after Erzincan, the North Anatolian Fault broke again on 1 February 1944, around Bolu and Gerede — its fourth great rupture since 1939, after Erzincan, Erbaa–Niksar (1942) and Tosya–Ladik (1943). In the picture drawn by Şengör and his colleagues the fault is the northern boundary of the westward-moving Anatolian block; these wartime shocks were part of a westward march of ruptures that would reach İzmit and Düzce in 1999.",
          tr: "Erzincan’dan ancak dört yıl sonra, 1 Şubat 1944’te Kuzey Anadolu Fayı Bolu ve Gerede çevresinde yeniden kırıldı: Erzincan, Erbaa–Niksar (1942) ve Tosya–Ladik’in (1943) ardından bu, 1939’dan beri dördüncü büyük kırılmaydı. Şengör ve çalışma arkadaşlarının çizdiği tabloda fay, batıya hareket eden Anadolu blokunun kuzey sınırıdır; savaş yıllarının bu sarsıntıları, 1999’da İzmit ve Düzce’ye ulaşacak olan, batıya doğru ilerleyen kırılmalar dizisinin parçasıydı."
        },
        src: NAF
      }
    ],

    "1944-05": [
      {
        who: "o",
        x: {
          en: "Ortaylı — himself born in 1947 to Crimean Tatar parents in an Austrian refugee camp — wrote that in May 1944 the Crimean peninsula was emptied of most of its people: the Tatars above all, together with its other small minorities, were removed by deportation and destruction. Seventy years on, as Crimea changed hands again, he was still pleading that the Tatars’ civil rights, schools and culture be protected, since they could not go back to the villages cleared in 1944.",
          tr: "1947’de Avusturya’da bir mülteci kampında Kırım Tatarı bir anne babanın çocuğu olarak doğan Ortaylı, Mayıs 1944’te Kırım yarımadasının, halkının büyük kısmından boşaltıldığını yazdı: başta Tatarlar olmak üzere yarımadanın öteki küçük azınlıkları da sürgün ve imhayla yurtlarından koparıldı. Yetmiş yıl sonra, Kırım yeniden el değiştirirken, 1944’te boşaltılan köylerine dönemeyen Tatarların medeni haklarının, okullarının ve kültürlerinin korunması çağrısını yineliyordu."
        },
        src: "Milliyet, 2014 · Kırım olayları"
      },
      {
        who: "o",
        x: {
          en: "Ortaylı also traced the long aftermath. Even after a later Soviet decree opened the way home on paper, return stayed blocked in practice for many years — and among the very few Muslims exceptionally allowed back were, tellingly, vine-growers and winemakers.",
          tr: "Ortaylı sürgünün uzun süren sonrasını da anlattı. Sonraki bir Sovyet kararnamesi dönüşün yolunu kâğıt üzerinde açtıktan sonra bile geri dönüş uzun yıllar fiilen engellendi; istisnai olarak geri dönmesine izin verilen bir avuç Müslüman arasında, dikkat çekici biçimde, bağcılıktan ve şarapçılıktan anlayanlar vardı."
        },
        src: "Atlas dergisi · Kırım"
      }
    ],

    "1944-06": [
      {
        who: "o",
        x: {
          en: "Ortaylı gave the Red Army the main credit for beating the Nazis and driving them out of Russia and Eastern Europe. But he named two forces that freed Europe: Soviet fighting power, made effective by Allied weapons aid, and the Western armies that came in through Italy and — from this month — Normandy.",
          tr: "Ortaylı, Nazileri yenip Rusya’dan ve Doğu Avrupa’dan söküp atmanın her şeyden önce Kızıl Ordu’nun eseri olduğunu söyledi. Ama Avrupa’yı Nazizmden kurtaran iki güçten söz etti: Müttefik silah yardımıyla etkili hâle gelen Sovyet savaş gücü ve İtalya’dan, bu aydan itibaren de Normandiya’dan giren Batılı ordular."
        },
        src: "Sputnik Türkiye, 07.05.2015"
      }
    ],

    "1944-08": [
      {
        who: "o",
        x: {
          en: "The heart of İnönü’s wartime diplomacy, Ortaylı argued, was that it harboured no illusions: remembering where the German alliance of 1914 had led, Ankara stayed clear of both a German alliance and German ideology. In another column he recalled that İsmet had already been a voice of reason in 1914, before the Ottoman plunge into the First World War.",
          tr: "Ortaylı’ya göre İnönü’nün savaş dönemi diplomasisinin özü hiçbir hayale kapılmamasıydı: 1914’teki Alman ittifakının nereye vardığını unutmayan Ankara hem Almanya ile ittifaktan hem de Alman ideolojisinden uzak durdu. Başka bir yazısında da İsmet’in daha 1914’te, Osmanlı’nın Birinci Dünya Savaşı’na girişinden önce akıl sesi olduğunu hatırlattı."
        },
        src: HUR_NEUTRAL + "; Hürriyet, 2020 · Birinci Dünya Savaşı’na girişimizden evvelki akîl ses: İsmet Paşa"
      }
    ],

    "1945-02": [
      {
        who: "o",
        x: {
          en: "Writing about Yalta, Ortaylı argued that the conference proved İnönü right. Had Türkiye entered the war, he reasoned, it would not have come out of it like Greece: along with the other Balkan countries it would have been abandoned to the Soviet sphere.",
          tr: "Ortaylı, Yalta üzerine yazarken konferansın İnönü’yü haklı çıkardığını savundu. Ona göre Türkiye savaşa girseydi Yunanistan gibi paçayı kurtaramaz, öteki Balkan ülkeleriyle birlikte Sovyet nüfuz alanına terk edilirdi."
        },
        src: "Hürriyet, 23.05.2021 · Yeni çizilen sınırlar"
      }
    ],

    "1945-04": [
      {
        who: "o",
        x: {
          en: "Marking eighty years since the war’s end, Ortaylı described how the Red Army swept across German territory as far as the Elbe and took Berlin itself. That strength, he stressed, had been rebuilt above all from the winter of 1943, when the vast Soviet army was re-equipped around Stalingrad.",
          tr: "Savaşın bitişinin 80. yılında Ortaylı, Kızıl Ordu’nun Alman topraklarını Elbe’ye kadar nasıl silip süpürdüğünü ve başkent Berlin’i ele geçirdiğini anlattı. Bu gücün her şeyden önce 1943 kışından itibaren, dev Sovyet ordusunun Stalingrad çevresinde yeniden donatılmasıyla toparlandığını vurguladı."
        },
        src: HUR_80
      }
    ],

    "1945-05": [
      {
        who: "o",
        x: {
          en: "The war in Europe ended on 7 May 1945, Ortaylı wrote, but its effects did not. Europe was split in two, and only when the communist regimes fell forty years later did it become clear how far East and West had drifted apart. The least noticed loss was in science and art: when Germans in the 1960s asked whether they were still a nation of poets and thinkers, the answer was no.",
          tr: "Ortaylı’ya göre Avrupa’da savaş 7 Mayıs 1945’te bitti ama etkileri bitmedi. Avrupa ikiye bölündü; Doğu ile Batı’nın birbirinden ne kadar uzaklaştığı ancak kırk yıl sonra komünist rejimler çöktüğünde anlaşıldı. En az fark edilen kayıp bilimde ve sanattaydı: 1960’larda Almanlar hâlâ bir şairler ve düşünürler milleti olup olmadıklarını sorduğunda cevap hayırdı."
        },
        src: HUR_LEGACY
      }
    ],

    "1945-07": [
      {
        who: "o",
        x: {
          en: "Ortaylı considered the later legend of a new Germany built from zero an exaggeration. In war, he argued, the most important factor of production is people — and Germany had kept its engineers and scientists away from the front lines, which is why, in his view, the post-war country did not have to start from nothing.",
          tr: "Ortaylı, yeni bir Almanya’nın sıfırdan kurulduğu yolundaki sonradan yaygınlaşan efsaneyi abartılı buldu. Ona göre savaşta en önemli üretim faktörü insandır ve Almanya mühendislerini, bilim insanlarını cepheden uzak tutmuştu; savaş sonrası Almanya’nın sıfırdan başlamak zorunda kalmamasının nedeni de buydu."
        },
        src: HUR_POSTWAR
      }
    ],

    "1945-09": [
      {
        who: "o",
        x: {
          en: "Ortaylı traced the tensions of our own day among China, Japan and Korea straight back to the Second World War: the crisis of the Far East, he wrote, stems entirely from those years. It was one of his reasons for insisting that the war, though long over, never stopped producing effects.",
          tr: "Ortaylı, günümüzde Çin, Japonya ve Kore arasındaki gerginlikleri doğrudan İkinci Dünya Savaşı’na bağladı; Uzakdoğu’daki krizin tümüyle o yıllardan kaynaklandığını yazdı. Savaşın çoktan bitmiş olsa da etkilerini üretmeyi hiç bırakmadığı yolundaki ısrarının gerekçelerinden biri buydu."
        },
        src: HUR_LEGACY
      }
    ]
  };
})();
