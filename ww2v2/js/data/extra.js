/* ==========================================================================
   WW2 CHRONICLE — js/data/extra.js                         (AGENT-DATA-D)
   WW2.aftermath — the post-war world, 1945–1957
   WW2.stats     — the cost of the war, as honest scholarly ranges
   WW2.sources   — the scholarly corpus on which the chronicle rests
   ========================================================================== */
(function () {
  "use strict";
  var WW2 = window.WW2 = window.WW2 || {};

  /* ------------------------------------------------------------ AFTERMATH */
  WW2.aftermath = [
    {
      d: "1945–1950", dTr: "1945–1950",
      h: { en: "The expulsion of the Germans", tr: "Almanların sürgünü" },
      x: {
        en: "Between the last months of the war and 1950 some 12 to 14 million Germans fled or were expelled from east-central Europe — from the lands east of the Oder–Neisse line placed under Poland, and from Czechoslovakia, Hungary, Romania and Yugoslavia — in the largest forced migration in modern European history. The Potsdam Conference had called for the transfers to be carried out “in an orderly and humane manner”, but the reality, above all in 1945, included internment camps, forced labour and mass violence. Estimates of the dead range from around half a million to far higher figures and remain disputed. Integrating the expellees became one of West Germany’s great post-war tasks.",
        tr: "Savaşın son aylarından 1950’ye kadar 12 ila 14 milyon Alman, Doğu-Orta Avrupa’dan — Oder-Neisse hattının doğusunda Polonya yönetimine bırakılan topraklardan, Çekoslovakya’dan, Macaristan’dan, Romanya’dan ve Yugoslavya’dan — kaçtı ya da sürüldü; bu, modern Avrupa tarihinin en büyük zorunlu göçüydü. Potsdam Konferansı nakillerin “düzenli ve insancıl bir biçimde” yapılmasını öngörmüştü; ama gerçekte, özellikle 1945’te, gözaltı kampları, zorla çalıştırma ve kitlesel şiddet de yaşandı. Ölü sayısına ilişkin tahminler yarım milyon civarından çok daha yüksek rakamlara uzanıyor ve hâlâ tartışmalı. Sürgünlerin topluma kazandırılması, Batı Almanya’nın savaş sonrasındaki en büyük sınavlarından biri oldu."
      },
      tags: ["dip", "home"]
    },
    {
      d: "20 November 1945", dTr: "20 Kasım 1945",
      h: { en: "The Nuremberg trial opens", tr: "Nürnberg davası başlıyor" },
      x: {
        en: "Before the International Military Tribunal set up by the four victorious powers, twenty-one leading Nazis sat in the dock at Nuremberg — a twenty-second, Martin Bormann, was tried in absentia — charged with conspiracy, crimes against peace, war crimes and crimes against humanity. The American prosecutor Robert H. Jackson called the victors’ decision to submit their captive enemies to the judgment of the law “one of the most significant tributes that Power has ever paid to Reason.” On 1 October 1946 twelve defendants were sentenced to death, seven to prison and three acquitted; Göring poisoned himself on the eve of the executions. The trial’s vast documentary record remains one of the foundations of Holocaust history.",
        tr: "Dört galip gücün kurduğu Uluslararası Askerî Mahkeme önünde, Nürnberg’de yirmi bir önde gelen Nazi sanık sandalyesine oturdu — yirmi ikincisi Martin Bormann gıyabında yargılandı; suçlamalar komplo, barışa karşı suçlar, savaş suçları ve insanlığa karşı suçlardı. Amerikalı savcı Robert H. Jackson, galiplerin esir aldıkları düşmanlarını hukukun yargısına teslim etmesini “Gücün Akla bugüne dek sunduğu en anlamlı saygı ifadelerinden biri” olarak niteledi. 1 Ekim 1946’da on iki sanık ölüme, yedisi hapse mahkûm edildi, üçü beraat etti; Göring infazların arifesinde zehir içerek intihar etti. Davanın devasa belge arşivi bugün de Holokost tarihinin temel dayanaklarından biridir."
      },
      tags: ["dip", "hol"]
    },
    {
      d: "5 March 1946", dTr: "5 Mart 1946",
      h: { en: "The Iron Curtain speech", tr: "Demir Perde konuşması" },
      x: {
        en: "Out of office but still the most famous voice in the West, Churchill spoke at Westminster College in Fulton, Missouri, with President Truman beside him on the platform. “From Stettin in the Baltic to Trieste in the Adriatic,” he declared, “an iron curtain has descended across the Continent.” He called for a “special relationship” between the British Commonwealth and the United States; Stalin replied by likening him to Hitler. The wartime alliance was turning into the Cold War.",
        tr: "Artık iktidarda olmasa da Batı’nın en tanınmış sesi olan Churchill, Başkan Truman’ın da kürsüde yanında bulunduğu Missouri’nin Fulton kasabasındaki Westminster College’da konuştu: “Baltık’taki Stettin’den Adriyatik’teki Trieste’ye kadar kıtanın üzerine bir demir perde indi.” İngiliz Milletler Topluluğu ile ABD arasında bir “özel ilişki” çağrısında bulundu; Stalin ise onu Hitler’e benzeterek karşılık verdi. Savaş ittifakı Soğuk Savaş’a dönüşüyordu."
      },
      tags: ["dip"]
    },
    {
      d: "3 May 1946", dTr: "3 Mayıs 1946",
      h: { en: "The Tokyo trial", tr: "Tokyo davası" },
      x: {
        en: "The International Military Tribunal for the Far East, with judges from eleven nations, tried twenty-eight Japanese wartime leaders for crimes against peace, war crimes and crimes against humanity. When the judgments came in November 1948, seven — among them the former prime minister Tōjō Hideki — were sentenced to death and sixteen to life imprisonment; the Indian judge Radhabinod Pal dissented from the whole verdict. The emperor was never charged, a decision taken by the Americans to smooth the occupation. Japan regained its sovereignty under the San Francisco peace treaty, which came into force on 28 April 1952.",
        tr: "On bir ülkeden yargıçların görev yaptığı Uzak Doğu Uluslararası Askerî Mahkemesi, savaş döneminin yirmi sekiz Japon liderini barışa karşı suçlar, savaş suçları ve insanlığa karşı suçlarla yargıladı. Kasım 1948’de açıklanan kararlarda aralarında eski başbakan Hideki Tojo’nun da bulunduğu yedi sanık ölüme, on altısı ömür boyu hapse mahkûm edildi; Hintli yargıç Radhabinod Pal kararın bütününe karşı oy kullandı. İşgali kolaylaştırmak isteyen Amerikalıların kararıyla imparator hiçbir zaman yargılanmadı. Japonya egemenliğini, 28 Nisan 1952’de yürürlüğe giren San Francisco Barış Antlaşması’yla yeniden kazandı."
      },
      tags: ["dip", "pac"]
    },
    {
      d: "12 March 1947", dTr: "12 Mart 1947",
      h: { en: "Türkiye and the Truman Doctrine", tr: "Türkiye ve Truman Doktrini" },
      x: {
        en: "Soviet pressure on Türkiye had not let up: in April 1946 the battleship USS Missouri brought the body of the Turkish ambassador Münir Ertegün home to Istanbul, an unmistakable signal of American support, and in August 1946 a Soviet note demanding a joint Soviet–Turkish defence of the Straits was rejected by Ankara with Washington and London behind it. When Britain announced that it could no longer sustain Greece and Türkiye, Truman asked Congress for $400 million, declaring that the United States must “support free peoples who are resisting attempted subjugation by armed minorities or by outside pressures.” Of that sum, $100 million went to Türkiye — the start of an alliance that has shaped its foreign policy ever since.",
        tr: "Sovyetlerin Türkiye üzerindeki baskısı azalmamıştı: Nisan 1946’da USS Missouri zırhlısı Büyükelçi Münir Ertegün’ün naaşını İstanbul’a getirerek Amerikan desteğine dair açık bir mesaj verdi; Ağustos 1946’da Boğazların Sovyet-Türk ortak savunmasını isteyen Sovyet notası ise Washington ve Londra’nın desteğini arkasına alan Ankara tarafından reddedildi. İngiltere Yunanistan’a ve Türkiye’ye artık destek olamayacağını açıklayınca Truman Kongre’den 400 milyon dolar istedi ve ABD’nin “silahlı azınlıkların ya da dış baskıların boyunduruk altına alma girişimlerine direnen özgür halkları desteklemesi” gerektiğini ilan etti. Bu paranın 100 milyon doları Türkiye’ye ayrıldı; o günden bu yana Türk dış politikasını biçimlendiren bir ittifakın başlangıcıydı bu."
      },
      tags: ["tr", "dip"]
    },
    {
      d: "5 June 1947", dTr: "5 Haziran 1947",
      h: { en: "The Marshall Plan", tr: "Marshall Planı" },
      x: {
        en: "At Harvard, Secretary of State George C. Marshall offered American help for Europe’s recovery, insisting that the policy was directed “not against any country or doctrine but against hunger, poverty, desperation and chaos.” Between 1948 and 1952 the European Recovery Program sent some $13 billion to western Europe, Türkiye included, while Moscow forbade its satellites to take part. The plan revived trade, steadied western European democracies and pushed their economies toward integration.",
        tr: "Dışişleri Bakanı George C. Marshall, Harvard’da Avrupa’nın toparlanması için Amerikan yardımı önerdi ve bu politikanın “herhangi bir ülkeye ya da öğretiye karşı değil, açlığa, yoksulluğa, çaresizliğe ve kaosa karşı” olduğunu vurguladı. 1948–1952 arasında Avrupa İmar Programı, Türkiye de dahil Batı Avrupa’ya yaklaşık 13 milyar dolar aktardı; Moskova ise uydularının programa katılmasını yasakladı. Plan ticareti canlandırdı, Batı Avrupa demokrasilerini istikrara kavuşturdu ve ekonomilerini bütünleşmeye yöneltti."
      },
      tags: ["dip"]
    },
    {
      d: "14 May 1948", dTr: "14 Mayıs 1948",
      h: { en: "The State of Israel and the DP camps", tr: "İsrail Devleti ve yerinden edilmişler kampları" },
      x: {
        en: "Three years after liberation some 250,000 Jewish survivors were still living in displaced persons’ camps in Germany, Austria and Italy, most unable or unwilling to return to the countries where their families had been murdered. Many tried to reach Palestine, where Britain restricted immigration, and in November 1947 the United Nations voted to partition the mandate. On 14 May 1948 David Ben-Gurion proclaimed the State of Israel, which was at once at war with its Arab neighbours; for the Palestinians, some 700,000 of whom fled or were expelled, 1948 became the Nakba, the catastrophe. By the early 1950s most of the Jewish DP camps had closed, their residents resettled in Israel, the United States and elsewhere.",
        tr: "Kurtuluştan üç yıl sonra, Holokost’tan sağ kurtulan yaklaşık 250.000 Yahudi hâlâ Almanya, Avusturya ve İtalya’daki yerinden edilmiş kişiler kamplarında yaşıyordu; çoğu, ailelerinin öldürüldüğü ülkelere dönemiyor ya da dönmek istemiyordu. Pek çoğu İngiltere’nin göçü kısıtladığı Filistin’e ulaşmaya çalıştı; Kasım 1947’de Birleşmiş Milletler manda topraklarının bölünmesine karar verdi. 14 Mayıs 1948’de David Ben-Gurion İsrail Devleti’ni ilan etti ve yeni devlet hemen Arap komşularıyla savaşa tutuştu; yaklaşık 700.000’i kaçan ya da sürülen Filistinliler için 1948 Nekbe, yani felaket yılı oldu. 1950’lerin başında Yahudi kamplarının çoğu kapanmış, sakinleri İsrail’e, ABD’ye ve başka ülkelere yerleşmişti."
      },
      tags: ["hol", "dip"]
    },
    {
      d: "24 June 1948", dTr: "24 Haziran 1948",
      h: { en: "The Berlin Airlift", tr: "Berlin Hava Köprüsü" },
      x: {
        en: "When the Western powers introduced a new currency in their zones, the Soviet Union cut every land and water route into West Berlin, leaving some two million people dependent on whatever could be flown in. For almost a year American and British aircraft carried food, coal and medicine into the city, landing at Tempelhof every few minutes at the height of the operation — more than 2.3 million tonnes in all. Moscow lifted the blockade on 12 May 1949; 101 people had died in accidents during the airlift.",
        tr: "Batılı güçler kendi bölgelerinde yeni bir para birimi çıkarınca Sovyetler Birliği Batı Berlin’e giden bütün kara ve su yollarını kesti; yaklaşık iki milyon insan havadan taşınabilecek olana muhtaç kaldı. Yaklaşık bir yıl boyunca Amerikan ve İngiliz uçakları şehre yiyecek, kömür ve ilaç taşıdı; harekâtın doruğunda Tempelhof’a birkaç dakikada bir uçak iniyordu ve taşınan yük toplam 2,3 milyon tonu aştı. Moskova ablukayı 12 Mayıs 1949’da kaldırdı; hava köprüsü sırasında kazalarda 101 kişi hayatını kaybetmişti."
      },
      tags: ["dip", "air"]
    },
    {
      d: "4 April 1949", dTr: "4 Nisan 1949",
      h: { en: "NATO is founded — and Türkiye joins", tr: "NATO kuruluyor — ve Türkiye katılıyor" },
      x: {
        en: "Twelve Western nations signed the North Atlantic Treaty in Washington, agreeing that an armed attack against one of them in Europe or North America would be considered an attack against them all. Türkiye, seeking a firm guarantee against Soviet pressure, applied to join; the Democrat Party government that had come to power in the elections of May 1950 sent a brigade of some 5,000 men to fight under the UN flag in Korea, where it won renown at Kunu-ri that November. On 18 February 1952 Türkiye and Greece became members — the first enlargement of the alliance.",
        tr: "On iki Batılı ülke Washington’da Kuzey Atlantik Antlaşması’nı imzalayarak Avrupa’da ya da Kuzey Amerika’da içlerinden birine yönelik silahlı bir saldırının hepsine yapılmış sayılacağını kabul etti. Sovyet baskısına karşı sağlam bir güvence arayan Türkiye ittifaka katılmak için başvurdu; Mayıs 1950 seçimleriyle iktidara gelen Demokrat Parti hükümeti, BM bayrağı altında savaşmak üzere Kore’ye yaklaşık 5.000 kişilik bir tugay gönderdi ve tugay aynı yılın kasımında Kunu-ri’de büyük bir ün kazandı. 18 Şubat 1952’de Türkiye ve Yunanistan ittifaka üye oldu — NATO’nun ilk genişlemesiydi bu."
      },
      tags: ["tr", "dip"]
    },
    {
      d: "23 May 1949", dTr: "23 Mayıs 1949",
      h: { en: "Two German states", tr: "İki Alman devleti" },
      x: {
        en: "On 23 May the Basic Law of the Federal Republic of Germany was proclaimed in the three western zones, with Bonn as provisional capital, and in September Konrad Adenauer was elected its first chancellor. On 7 October the Soviet zone became the German Democratic Republic. The division of Germany, which the victors had never formally planned, would last until 1990.",
        tr: "23 Mayıs’ta üç batı bölgesinde, geçici başkenti Bonn olan Almanya Federal Cumhuriyeti’nin Temel Yasası ilan edildi; eylülde Konrad Adenauer ilk şansölye seçildi. 7 Ekim’de Sovyet bölgesi Alman Demokratik Cumhuriyeti oldu. Galiplerin hiçbir zaman resmen tasarlamadığı Almanya’nın bölünmüşlüğü 1990’a kadar sürecekti."
      },
      tags: ["dip"]
    },
    {
      d: "12 August 1949", dTr: "12 Ağustos 1949",
      h: { en: "The Geneva Conventions", tr: "Cenevre Sözleşmeleri" },
      x: {
        en: "Shaped by the experience of the war, a diplomatic conference in Geneva adopted four conventions protecting the wounded and sick on land and at sea, prisoners of war and — for the first time in a treaty of their own — civilians in wartime and under occupation. They built on two texts adopted by the United Nations the previous December: the Genocide Convention of 9 December 1948, which made genocide, a word coined in 1944 by the Polish-Jewish jurist Raphael Lemkin, a crime under international law, and the Universal Declaration of Human Rights of 10 December. Together they were the post-war world’s answer to the crimes of 1939–1945.",
        tr: "Savaşın deneyimleriyle biçimlenen bir Cenevre diplomatik konferansı; karada ve denizde yaralı ve hastaları, savaş esirlerini ve — ilk kez kendilerine ait bir antlaşmayla — savaş ve işgal altındaki sivilleri koruyan dört sözleşme kabul etti. Sözleşmeler, Birleşmiş Milletler’in bir önceki aralıkta kabul ettiği iki metnin üzerine kuruldu: Polonyalı Yahudi hukukçu Raphael Lemkin’in 1944’te türettiği soykırım kavramını uluslararası hukukta suç hâline getiren 9 Aralık 1948 tarihli Soykırım Sözleşmesi ve 10 Aralık tarihli İnsan Hakları Evrensel Beyannamesi. Bu metinler birlikte, savaş sonrası dünyanın 1939–1945 suçlarına verdiği yanıt oldu."
      },
      tags: ["dip", "hol"]
    },
    {
      d: "5 March 1953", dTr: "5 Mart 1953",
      h: { en: "Stalin dies", tr: "Stalin ölüyor" },
      x: {
        en: "Joseph Stalin died at his dacha near Moscow after a stroke, at the height of a new wave of persecution. His successors eased the terror and released many Gulag prisoners, and in a note of 30 May 1953 Moscow formally renounced its claims on Kars, Ardahan and the Straits — too late to reverse Türkiye’s alignment with the West. In 1956 Khrushchev’s secret speech denounced Stalin’s crimes, though not the system that had made them possible.",
        tr: "Josef Stalin, yeni bir baskı dalgasının doruğunda, Moskova yakınlarındaki kır evinde geçirdiği felcin ardından öldü. Halefleri terörü yumuşatıp Gulag mahkûmlarının pek çoğunu serbest bıraktı; Moskova 30 Mayıs 1953 tarihli bir notayla Kars, Ardahan ve Boğazlar üzerindeki taleplerinden resmen vazgeçti — ama Türkiye’nin Batı’ya yönelişini tersine çevirmek için artık çok geçti. 1956’da Hruşçov gizli konuşmasında Stalin’in suçlarını mahkûm etti; o suçları mümkün kılan sistemi ise değil."
      },
      tags: ["dip", "tr"]
    },
    {
      d: "25 March 1957", dTr: "25 Mart 1957",
      h: { en: "The Treaties of Rome: enemies become partners", tr: "Roma Antlaşmaları: düşmanlar ortak oluyor" },
      x: {
        en: "In Rome, France, West Germany, Italy, Belgium, the Netherlands and Luxembourg signed the treaties founding the European Economic Community and Euratom, declaring themselves determined to lay the foundations of “an ever closer union among the peoples of Europe.” Twelve years after the war, nations that had fought one another three times in less than a century were building a common market, following the Coal and Steel Community of 1951. Türkiye applied for association with the EEC in 1959 and signed the Ankara Agreement in 1963.",
        tr: "Fransa, Batı Almanya, İtalya, Belçika, Hollanda ve Lüksemburg, Roma’da Avrupa Ekonomik Topluluğu’nu ve Euratom’u kuran antlaşmaları imzalayarak “Avrupa halkları arasında giderek daha sıkı bir birliğin” temellerini atmaya kararlı olduklarını ilan etti. Savaştan on iki yıl sonra, bir yüzyıldan kısa sürede birbirleriyle üç kez savaşmış uluslar, 1951’deki Kömür ve Çelik Topluluğu’nun ardından ortak bir pazar kuruyordu. Türkiye 1959’da AET’ye ortaklık için başvurdu ve 1963’te Ankara Anlaşması’nı imzaladı."
      },
      tags: ["dip"]
    }
  ];

  /* ---------------------------------------------------------------- STATS */
  WW2.stats = [
    {
      k: { en: "Total dead", tr: "Toplam ölü" },
      v: { en: "70–85 million", tr: "70–85 milyon" },
      note: {
        en: "The consensus range of modern scholarship — some 3 per cent of the world’s 1940 population. The uncertainty lies above all in China, the Soviet Union and the famines of Asia.",
        tr: "Modern akademik çalışmaların uzlaştığı aralık — 1940 dünya nüfusunun yaklaşık yüzde üçü. Belirsizlik en çok Çin’de, Sovyetler Birliği’nde ve Asya’daki kıtlıklarda yoğunlaşıyor."
      }
    },
    {
      k: { en: "Military dead", tr: "Asker ölü" },
      v: { en: "≈21–25 million", tr: "≈21–25 milyon" },
      note: {
        en: "Including some 5 million prisoners of war who died in captivity, most of them Soviet soldiers in German hands.",
        tr: "Esaret altında ölen ve çoğu Almanların elindeki Sovyet askerleri olan yaklaşık 5 milyon savaş esiri dahil."
      }
    },
    {
      k: { en: "Civilian dead", tr: "Sivil ölü" },
      v: { en: "≈50–55 million", tr: "≈50–55 milyon" },
      note: {
        en: "Victims of genocide, massacre, bombing and forced labour, and some 19–28 million deaths from war-related famine and disease — among them 2–3 million in the Bengal famine of 1943.",
        tr: "Soykırım, katliam, bombardıman ve zorla çalıştırma kurbanları ile savaşa bağlı kıtlık ve salgınlarda ölen 19–28 milyon kişi — bunların 2–3 milyonu 1943 Bengal kıtlığında."
      }
    },
    {
      k: { en: "Soviet Union", tr: "Sovyetler Birliği" },
      v: { en: "24–27 million", tr: "24–27 milyon" },
      note: {
        en: "About one in seven of the pre-war population: some 8.7 million military dead by the General Staff’s count (Krivosheev), the rest civilians — among them the victims of occupation, of the Holocaust and of the siege of Leningrad (≈0.8–1.1 million).",
        tr: "Savaş öncesi nüfusun yaklaşık yedide biri: Genelkurmay sayımına (Krivoşeyev) göre yaklaşık 8,7 milyon asker, geri kalanı sivil — işgalin, Holokost’un ve Leningrad kuşatmasının (≈0,8–1,1 milyon) kurbanları dahil."
      }
    },
    {
      k: { en: "China", tr: "Çin" },
      v: { en: "15–20 million", tr: "15–20 milyon" },
      note: {
        en: "Over the whole war of 1937–1945, mostly civilians, while some 80–100 million people became refugees; the least certain figures of any major belligerent.",
        tr: "1937–1945 savaşının tamamında, büyük çoğunluğu sivil; 80–100 milyon insan mülteci durumuna düştü. Büyük savaşanlar arasında en belirsiz rakamlar bunlardır."
      }
    },
    {
      k: { en: "Poland", tr: "Polonya" },
      v: { en: "≈5.6–5.9 million", tr: "≈5,6–5,9 milyon" },
      note: {
        en: "About one in six of its pre-war citizens — the heaviest proportional loss of any state — including some 3 million Polish Jews murdered in the Holocaust.",
        tr: "Savaş öncesi yurttaşlarının yaklaşık altıda biri — oransal olarak en ağır kayıp — Holokost’ta öldürülen yaklaşık 3 milyon Polonyalı Yahudi dahil."
      }
    },
    {
      k: { en: "Germany", tr: "Almanya" },
      v: { en: "≈6.6–8.8 million", tr: "≈6,6–8,8 milyon" },
      note: {
        en: "Some 4.4–5.3 million military dead (Overmans), plus civilians killed by bombing (≈350,000–600,000), in the final battles and in flight and expulsion; totals vary with borders and definitions.",
        tr: "Yaklaşık 4,4–5,3 milyon asker (Overmans) ile bombardımanlarda (≈350.000–600.000), son muharebelerde, kaçış ve sürgün sırasında ölen siviller; toplamlar sınırlara ve tanımlara göre değişiyor."
      }
    },
    {
      k: { en: "Japan", tr: "Japonya" },
      v: { en: "≈2.5–3.1 million", tr: "≈2,5–3,1 milyon" },
      note: {
        en: "About 2.1–2.3 million military dead, a large share of them from starvation and disease in cut-off garrisons, and 550,000–800,000 civilians — among them the dead of the fire raids, Okinawa, Hiroshima and Nagasaki.",
        tr: "Önemli bir bölümü kuşatılmış garnizonlarda açlık ve hastalıktan ölen yaklaşık 2,1–2,3 milyon asker ile 550.000–800.000 sivil — yangın bombardımanlarının, Okinawa’nın, Hiroşima’nın ve Nagazaki’nin ölüleri dahil."
      }
    },
    {
      k: { en: "The Holocaust", tr: "Holokost" },
      v: { en: "≈6 million Jews", tr: "≈6 milyon Yahudi" },
      note: {
        en: "Nearly two-thirds of Europe’s Jews. Nazi Germany also murdered 200,000–500,000 Roma and some 250,000 people with disabilities, and about 3.3 million of the 5.7 million Soviet prisoners of war it captured died in its custody, most of them deliberately starved.",
        tr: "Avrupa Yahudilerinin yaklaşık üçte ikisi. Nazi Almanyası ayrıca 200.000–500.000 Romanı ve yaklaşık 250.000 engelliyi öldürdü; esir aldığı 5,7 milyon Sovyet askerinin yaklaşık 3,3 milyonu, çoğu kasıtlı olarak aç bırakılarak, onun elinde can verdi."
      }
    },
    {
      k: { en: "United Kingdom", tr: "Birleşik Krallık" },
      v: { en: "≈450,000", tr: "≈450.000" },
      note: {
        en: "About 384,000 service personnel and some 67,000 civilians, most of them killed in the Blitz and by V-weapons; the wider Empire and Commonwealth lost far more.",
        tr: "Yaklaşık 384.000 asker ile çoğu Blitz’te ve V silahlarıyla ölen 67.000 kadar sivil; İmparatorluk ve Commonwealth’in geneli çok daha ağır kayıplar verdi."
      }
    },
    {
      k: { en: "United States", tr: "Amerika Birleşik Devletleri" },
      v: { en: "≈418,000", tr: "≈418.000" },
      note: {
        en: "Some 407,000 military dead and 11,000–12,000 civilians, most of them merchant seamen; the only great power whose homeland was essentially untouched.",
        tr: "Yaklaşık 407.000 asker ve çoğu ticaret gemisi denizcisi olan 11.000–12.000 sivil; anavatanı savaştan neredeyse hiç etkilenmeyen tek büyük güç."
      }
    },
    {
      k: { en: "Türkiye", tr: "Türkiye" },
      v: { en: "No battle deaths", tr: "Savaşta kayıp yok" },
      note: {
        en: "Non-belligerent until its declaration of war on 23 February 1945, Türkiye fought no battles, but it kept more than a million men under arms and paid for it in rationing, inflation, a steep fall in national income and the discriminatory Capital Tax of 1942. Lives were lost at sea: 168 military personnel on the Refah in 1941, and on 24 February 1942 the Struma, a refugee ship towed out of Istanbul’s harbour into the Black Sea, was sunk by a Soviet submarine — some 781 Jewish refugees and 10 crew died; one survived.",
        tr: "23 Şubat 1945’teki savaş ilanına kadar savaş dışı kalan Türkiye hiçbir muharebeye girmedi; ama bir milyonu aşkın askeri silah altında tuttu ve bunun bedelini karneyle, enflasyonla, milli gelirdeki sert düşüşle ve gayrimüslimleri hedef alan 1942 Varlık Vergisi’yle ödedi. Denizde can kayıpları da yaşandı: 1941’de Refah şilebinde 168 asker öldü; 24 Şubat 1942’de ise İstanbul limanından Karadeniz’e çekilen mülteci gemisi Struma bir Sovyet denizaltısınca batırıldı — yaklaşık 781 Yahudi mülteci ile 10 mürettebat hayatını kaybetti, yalnızca bir kişi kurtuldu."
      }
    },
    {
      k: { en: "Uprooted", tr: "Yerinden edilenler" },
      v: { en: "≈40–60 million", tr: "≈40–60 milyon" },
      note: {
        en: "In Europe alone — refugees, expellees, forced labourers, prisoners and camp survivors. In May 1945 some 10–12 million displaced persons awaited repatriation, about 8 million of them in Germany; tens of millions more were uprooted in China and across Asia.",
        tr: "Yalnızca Avrupa’da — mülteciler, sürgünler, zorla çalıştırılanlar, esirler ve kamplardan sağ kurtulanlar. Mayıs 1945’te yaklaşık 8 milyonu Almanya’da olmak üzere 10–12 milyon yerinden edilmiş kişi ülkesine dönmeyi bekliyordu; Çin’de ve Asya’nın genelinde on milyonlarca insan daha yurdundan olmuştu."
      }
    }
  ];

  /* -------------------------------------------------------------- SOURCES */
  WW2.sources = [
    {
      g: { en: "General histories", tr: "Genel tarihler" },
      n: {
        en: "Broad syntheses of the whole war; the chronicle follows their consensus and, where historians disagree, gives their range.",
        tr: "Savaşın bütününü ele alan kapsamlı sentezler; kronoloji onların uzlaştığı noktaları izler, tarihçilerin ayrıldığı yerlerde ise aralık verir."
      },
      items: [
        { t: "Gerhard L. Weinberg, *A World at Arms: A Global History of World War II* (1994)",
          n: { en: "The standard one-volume global history, built on decades of archival research.", tr: "Onlarca yıllık arşiv araştırmasına dayanan, standart tek ciltlik küresel tarih." } },
        { t: "Richard Overy, *Why the Allies Won* (1995)",
          n: { en: "How production, technology, leadership and morale decided the outcome.", tr: "Üretimin, teknolojinin, liderliğin ve moralin savaşın sonucunu nasıl belirlediğini inceler." } },
        { t: "Richard Overy, *Blood and Ruins: The Great Imperial War, 1931–1945* (2021)",
          n: { en: "Reframes the conflict as the last war of territorial empire, from Manchuria to Tokyo Bay.", tr: "Çatışmayı Mançurya’dan Tokyo Körfezi’ne uzanan son büyük toprak imparatorluğu savaşı olarak yeniden yorumlar." } },
        { t: "Antony Beevor, *The Second World War* (2012)",
          n: { en: "A narrative joining high command to the experience of soldiers and civilians.", tr: "Yüksek komutayı askerlerin ve sivillerin deneyimiyle birleştiren bir anlatı." } },
        { t: "Max Hastings, *All Hell Let Loose: The World at War 1939–1945* (2011)",
          n: { en: "The war told largely through the testimony of those who lived it.", tr: "Savaşı büyük ölçüde onu yaşayanların tanıklıklarıyla anlatır." } },
        { t: "Andrew Roberts, *The Storm of War: A New History of the Second World War* (2009)",
          n: { en: "A military history focused on strategy and on Hitler’s decisions.", tr: "Stratejiye ve Hitler’in kararlarına odaklanan bir askerî tarih." } },
        { t: "Norman Davies, *Europe at War 1939–1945: No Simple Victory* (2006)",
          n: { en: "Puts the Eastern Front and east-central Europe at the centre of the story.", tr: "Doğu Cephesi’ni ve Doğu-Orta Avrupa’yı hikâyenin merkezine koyar." } },
        { t: "Rick Atkinson, *The Guns at Last Light: The War in Western Europe, 1944–1945* (2013)",
          n: { en: "The final campaign in the west, from Normandy to the Elbe.", tr: "Batıdaki son harekât: Normandiya’dan Elbe’ye." } },
        { t: "John Ferris, Evan Mawdsley et al. (eds), *The Cambridge History of the Second World War* (3 vols, 2015)",
          n: { en: "The present state of research, theme by theme, from dozens of specialists.", tr: "Onlarca uzmanın kaleminden, konu konu güncel araştırmaların durumu." } }
      ]
    },
    {
      g: { en: "The Eastern Front", tr: "Doğu Cephesi" },
      n: {
        en: "The Soviet–German war, where most of the war’s fighting and dying took place.",
        tr: "Savaştaki çarpışmaların ve ölümlerin büyük bölümünün yaşandığı Sovyet-Alman savaşı."
      },
      items: [
        { t: "David M. Glantz & Jonathan M. House, *When Titans Clashed: How the Red Army Stopped Hitler* (1995; rev. 2015)",
          n: { en: "The operational history of the Eastern Front, drawing on Soviet archives.", tr: "Sovyet arşivlerine dayanan Doğu Cephesi harekât tarihi." } },
        { t: "John Erickson, *The Road to Stalingrad* (1975) and *The Road to Berlin* (1983)",
          n: { en: "The classic two-volume study of Stalin’s war.", tr: "Stalin’in savaşı üzerine iki ciltlik klasik çalışma." } },
        { t: "Evan Mawdsley, *Thunder in the East: The Nazi–Soviet War, 1941–1945* (2005)",
          n: { en: "A balanced modern synthesis of the war in the east.", tr: "Doğudaki savaşın dengeli, modern bir sentezi." } },
        { t: "Catherine Merridale, *Ivan’s War: Life and Death in the Red Army, 1939–1945* (2005)",
          n: { en: "The Red Army soldier’s war, from letters, diaries and interviews.", tr: "Mektuplar, günlükler ve söyleşilerle Kızıl Ordu erinin savaşı." } },
        { t: "Rodric Braithwaite, *Moscow 1941: A City and Its People at War* (2006)",
          n: { en: "The capital in its year of crisis, by a former British ambassador in Moscow.", tr: "Kriz yılında başkent; eski bir İngiliz Moskova büyükelçisinin kaleminden." } },
        { t: "Antony Beevor, *Berlin: The Downfall 1945* (2002)",
          n: { en: "The final Soviet offensive and the fall of the capital.", tr: "Son Sovyet taarruzu ve başkentin düşüşü." } },
        { t: "Krisztián Ungváry, *The Siege of Budapest: One Hundred Days in World War II* (2005)",
          n: { en: "The standard account of the Budapest siege and its civilian toll.", tr: "Budapeşte kuşatmasının ve sivil bilançosunun standart anlatısı." } }
      ]
    },
    {
      g: { en: "The Holocaust", tr: "Holokost" },
      n: {
        en: "The murder of Europe’s Jews and the regime’s other victims, and what liberation meant.",
        tr: "Avrupa Yahudilerinin katli, rejimin öteki kurbanları ve kurtuluşun anlamı."
      },
      items: [
        { t: "Raul Hilberg, *The Destruction of the European Jews* (1961; 3rd ed. 2003)",
          n: { en: "The founding study of the bureaucratic machinery of destruction.", tr: "İmhanın bürokratik mekanizması üzerine kurucu çalışma." } },
        { t: "Saul Friedländer, *Nazi Germany and the Jews* (2 vols, 1997–2007)",
          n: { en: "An integrated history that restores the victims’ voices; the second volume, The Years of Extermination, won the Pulitzer Prize.", tr: "Kurbanların sesini tarihe geri veren bütünleşik bir anlatı; ikinci cildi The Years of Extermination Pulitzer Ödülü aldı." } },
        { t: "Timothy Snyder, *Bloodlands: Europe Between Hitler and Stalin* (2010)",
          n: { en: "The lands between Berlin and Moscow, where the two regimes killed some 14 million non-combatants.", tr: "İki rejimin yaklaşık 14 milyon sivili öldürdüğü, Berlin ile Moskova arasındaki topraklar." } },
        { t: "Peter Longerich, *Holocaust: The Nazi Persecution and Murder of the Jews* (2010)",
          n: { en: "How persecution radicalised step by step into genocide.", tr: "Zulmün adım adım soykırıma nasıl dönüştüğünü gösterir." } },
        { t: "Christopher R. Browning, *Ordinary Men* (1992)",
          n: { en: "How a battalion of middle-aged policemen became mass killers.", tr: "Orta yaşlı polislerden oluşan bir taburun nasıl toplu katillere dönüştüğünü anlatır." } },
        { t: "David Cesarani, *Final Solution: The Fate of the Jews 1933–1949* (2016)",
          n: { en: "Stresses improvisation, war and chaos, and follows the survivors to 1949.", tr: "Doğaçlamayı, savaşı ve kaosu vurgular; hayatta kalanları 1949’a kadar izler." } },
        { t: "Daniel Blatman, *The Death Marches: The Final Phase of Nazi Genocide* (2011)",
          n: { en: "The evacuations of 1945, in which some 250,000 prisoners died.", tr: "Yaklaşık 250.000 mahkûmun öldüğü 1945 tahliyeleri." } },
        { t: "Dan Stone, *The Liberation of the Camps: The End of the Holocaust and Its Aftermath* (2015)",
          n: { en: "What liberation meant, and did not mean, for the survivors.", tr: "Kurtuluşun hayatta kalanlar için ne anlama geldiğini — ve gelmediğini — inceler." } }
      ]
    },
    {
      g: { en: "The Pacific and Asia", tr: "Pasifik ve Asya" },
      n: {
        en: "Japan’s war from China to Tokyo Bay, and how it ended.",
        tr: "Japonya’nın Çin’den Tokyo Körfezi’ne savaşı ve nasıl sona erdiği."
      },
      items: [
        { t: "Ian W. Toll, *Pacific Crucible* (2012), *The Conquering Tide* (2015) and *Twilight of the Gods* (2020)",
          n: { en: "A three-volume history of the war in the Pacific, 1941–1945.", tr: "1941–1945 Pasifik savaşının üç ciltlik tarihi." } },
        { t: "Richard B. Frank, *Downfall: The End of the Imperial Japanese Empire* (1999)",
          n: { en: "Japan’s last months and the decisions behind the surrender, drawing on decrypted intelligence.", tr: "Çözülmüş istihbarat kayıtlarıyla Japonya’nın son ayları ve teslimin ardındaki kararlar." } },
        { t: "Richard B. Frank, *Tower of Skulls: A History of the Asia-Pacific War, July 1937–May 1942* (2020)",
          n: { en: "First volume of a trilogy that puts China at the heart of the Asia-Pacific war.", tr: "Çin’i Asya-Pasifik savaşının merkezine koyan bir üçlemenin ilk cildi." } },
        { t: "Ronald H. Spector, *Eagle Against the Sun: The American War with Japan* (1985)",
          n: { en: "The classic one-volume history of America’s war against Japan.", tr: "Amerika’nın Japonya’ya karşı savaşının tek ciltlik klasik tarihi." } },
        { t: "Tsuyoshi Hasegawa, *Racing the Enemy: Stalin, Truman, and the Surrender of Japan* (2005)",
          n: { en: "How the Soviet entry into the war and the atomic bombs together brought Japan’s surrender.", tr: "Sovyetlerin savaşa girişi ile atom bombalarının Japonya’yı birlikte nasıl teslime götürdüğünü anlatır." } },
        { t: "John W. Dower, *Embracing Defeat: Japan in the Wake of World War II* (1999)",
          n: { en: "The occupation and the remaking of Japanese society.", tr: "İşgal ve Japon toplumunun yeniden biçimlenişi." } },
        { t: "Rana Mitter, *China’s War with Japan, 1937–1945: The Struggle for Survival* (2013)",
          n: { en: "China’s eight-year war and its enormous human cost.", tr: "Çin’in sekiz yıllık savaşı ve devasa insani bedeli." } },
        { t: "Christopher Bayly & Tim Harper, *Forgotten Armies: The Fall of British Asia, 1941–1945* (2004)",
          n: { en: "Burma, India and Malaya, and the beginning of the end of empire in Asia.", tr: "Burma, Hindistan ve Malaya ile Asya’da imparatorluğun sonunun başlangıcı." } }
      ]
    },
    {
      g: { en: "Air, sea and the bomb", tr: "Hava, deniz ve atom bombası" },
      n: {
        en: "Strategic bombing, the war at sea and the making of the atomic bomb.",
        tr: "Stratejik bombardıman, deniz savaşı ve atom bombasının yapımı."
      },
      items: [
        { t: "Richard Overy, *The Bombing War: Europe 1939–1945* (2013)",
          n: { en: "The bombing of Europe seen from both sides, with sober casualty figures.", tr: "Avrupa’nın bombalanması, iki taraftan ve ölçülü kayıp rakamlarıyla." } },
        { t: "Phillips Payson O’Brien, *How the War Was Won: Air-Sea Power and Allied Victory in World War II* (2015)",
          n: { en: "Argues that air and sea power, and the production behind them, decided the war.", tr: "Savaşı hava ve deniz gücünün ve bunların ardındaki üretimin belirlediğini savunur." } },
        { t: "Clay Blair, *Hitler’s U-Boat War* (2 vols, 1996–1998)",
          n: { en: "The detailed, statistical history of the German submarine campaign.", tr: "Alman denizaltı harekâtının ayrıntılı, istatistiklere dayalı tarihi." } },
        { t: "Craig L. Symonds, *World War II at Sea: A Global History* (2018)",
          n: { en: "The naval war on every ocean, in one volume.", tr: "Bütün okyanuslardaki deniz savaşı, tek ciltte." } },
        { t: "Frederick Taylor, *Dresden: Tuesday, 13 February 1945* (2004)",
          n: { en: "A careful reconstruction of the raid and of the myths about its toll.", tr: "Saldırının ve bilançosuna dair efsanelerin dikkatli bir yeniden kurgusu." } },
        { t: "Richard Rhodes, *The Making of the Atomic Bomb* (1986)",
          n: { en: "From nuclear physics to Hiroshima; winner of the Pulitzer Prize.", tr: "Nükleer fizikten Hiroşima’ya; Pulitzer Ödülü sahibi." } },
        { t: "Kai Bird & Martin J. Sherwin, *American Prometheus: The Triumph and Tragedy of J. Robert Oppenheimer* (2005)",
          n: { en: "The life of the physicist who directed the Los Alamos laboratory.", tr: "Los Alamos laboratuvarını yöneten fizikçinin yaşamı." } }
      ]
    },
    {
      g: { en: "The Reich and its war", tr: "Reich ve savaşı" },
      n: {
        en: "Nazi Germany’s politics, economy and empire, down to its final collapse.",
        tr: "Nazi Almanyası’nın siyaseti, ekonomisi ve imparatorluğu, son çöküşüne dek."
      },
      items: [
        { t: "Richard J. Evans, *The Coming of the Third Reich* (2003), *The Third Reich in Power* (2005) and *The Third Reich at War* (2008)",
          n: { en: "The standard three-volume history of Nazi Germany.", tr: "Nazi Almanyası’nın standart üç ciltlik tarihi." } },
        { t: "Ian Kershaw, *Hitler* (2 vols, 1998–2000)",
          n: { en: "The standard biography, and a study of how the dictator’s power worked.", tr: "Standart biyografi; diktatörün iktidarının nasıl işlediğine dair bir inceleme." } },
        { t: "Ian Kershaw, *The End: Hitler’s Germany, 1944–45* (2011)",
          n: { en: "Why Germany fought on to total destruction.", tr: "Almanya’nın neden topyekûn yıkıma dek savaştığını sorgular." } },
        { t: "Adam Tooze, *The Wages of Destruction: The Making and Breaking of the Nazi Economy* (2006)",
          n: { en: "The economics of Hitler’s war, and why it could not be won.", tr: "Hitler’in savaşının ekonomisi ve bu savaşın neden kazanılamayacağı." } },
        { t: "Mark Mazower, *Hitler’s Empire: Nazi Rule in Occupied Europe* (2008)",
          n: { en: "How the Nazis ruled — and plundered — the continent.", tr: "Nazilerin kıtayı nasıl yönettiği ve yağmaladığı." } },
        { t: "Hugh Trevor-Roper, *The Last Days of Hitler* (1947)",
          n: { en: "The first investigation of the end in the bunker, by a British intelligence officer.", tr: "Sığınaktaki sonun ilk soruşturması; bir İngiliz istihbarat subayının kaleminden." } }
      ]
    },
    {
      g: { en: "Memoirs and primary sources", tr: "Anılar ve birincil kaynaklar" },
      n: {
        en: "The voices of the time, and the records against which the chronicle’s quotations were checked.",
        tr: "Dönemin sesleri ve kronolojideki alıntıların doğrulandığı kayıtlar."
      },
      items: [
        { t: "Winston S. Churchill, *The Second World War* (6 vols, 1948–1953)",
          n: { en: "Indispensable, but a participant’s defence of his own record.", tr: "Vazgeçilmez; ama kendi sicilini savunan bir aktörün anlatısı." } },
        { t: "Charles de Gaulle, *Mémoires de guerre* (3 vols, 1954–1959)",
          n: { en: "Free France and the Liberation in de Gaulle’s own lofty prose.", tr: "Özgür Fransa ve Kurtuluş, de Gaulle’ün görkemli üslubuyla." } },
        { t: "Vasily Grossman, *A Writer at War* (ed. Antony Beevor & Luba Vinogradova, 2005)",
          n: { en: "The Red Army correspondent’s notebooks, from Stalingrad to Treblinka and Berlin.", tr: "Kızıl Ordu muhabirinin Stalingrad’dan Treblinka’ya ve Berlin’e not defterleri." } },
        { t: "Anne Frank, *Het Achterhuis* (1947)",
          n: { en: "The diary of a Jewish girl in hiding in Amsterdam; she died at Bergen-Belsen in 1945.", tr: "Amsterdam’da saklanan Yahudi bir kızın günlüğü; Anne Frank 1945’te Bergen-Belsen’de öldü." } },
        { t: "Primo Levi, *Se questo è un uomo* (1947)",
          n: { en: "A survivor’s account of Auschwitz, ending with its liberation.", tr: "Auschwitz’ten sağ kurtulan birinin, kampın kurtuluşuyla biten tanıklığı." } },
        { t: "William L. Shirer, *Berlin Diary* (1941) and *The Rise and Fall of the Third Reich* (1960)",
          n: { en: "A period source: an American correspondent’s eyewitness diary and his later best-selling history.", tr: "Bir dönem kaynağı: Amerikalı bir muhabirin görgü tanıklığına dayalı günlüğü ve sonraki çok satan tarihi." } },
        { t: "William Slim, *Defeat into Victory* (1956)",
          n: { en: "The Burma campaign told by the general who won it.", tr: "Burma harekâtı, onu kazanan generalin kaleminden." } },
        { t: "US Department of State, *Foreign Relations of the United States: The Conferences at Malta and Yalta, 1945* (1955) and *The Conference of Berlin (Potsdam), 1945* (2 vols, 1960)",
          n: { en: "The official record of the wartime summits.", tr: "Savaş dönemi zirvelerinin resmî kayıtları." } },
        { t: "US, British & French editors, *Documents on German Foreign Policy 1918–1945*, Series C and D (1949–1983)",
          n: { en: "The captured German Foreign Ministry archives, published by the Allied governments.", tr: "Ele geçirilen Alman Dışişleri arşivleri; Müttefik hükümetlerce yayımlandı." } },
        { t: "International Military Tribunal, *Trial of the Major War Criminals* (42 vols, 1947–1949)",
          n: { en: "The Nuremberg record: transcripts and documentary evidence.", tr: "Nürnberg kayıtları: duruşma tutanakları ve belgesel kanıtlar." } }
      ]
    },
    {
      g: { en: "Official multi-volume histories", tr: "Resmî çok ciltli tarihler" },
      n: {
        en: "Hundreds of volumes compiled by the belligerents’ official historians — the documentary bedrock beneath every modern synthesis.",
        tr: "Savaşan devletlerin resmî tarihçilerince hazırlanan yüzlerce cilt — her modern sentezin altındaki belge temeli."
      },
      items: [
        { t: "J. R. M. Butler (ed.), *History of the Second World War: United Kingdom Military Series* (HMSO, from 1952)",
          n: { en: "Britain’s official history, including the six-volume Grand Strategy, Roskill’s The War at Sea and Webster and Frankland’s Strategic Air Offensive.", tr: "Britanya’nın resmî tarihi; altı ciltlik Grand Strategy, Roskill’in The War at Sea’si ve Webster ile Frankland’ın Strategic Air Offensive’i dahil." } },
        { t: "F. H. Hinsley et al., *British Intelligence in the Second World War* (5 vols, 1979–1990)",
          n: { en: "The official history of British intelligence, including Ultra.", tr: "Ultra dahil İngiliz istihbaratının resmî tarihi." } },
        { t: "US Army Center of Military History, *United States Army in World War II* (c. 78 vols, from 1947)",
          n: { en: "The Army’s campaign-by-campaign official history, known from its bindings as the Green Books.", tr: "ABD Ordusu’nun harekât harekât resmî tarihi; ciltlerinin renginden ötürü Yeşil Kitaplar diye anılır." } },
        { t: "Samuel Eliot Morison, *History of United States Naval Operations in World War II* (15 vols, 1947–1962)",
          n: { en: "The Navy’s semi-official history, by a historian who sailed with the fleet.", tr: "Donanmayla birlikte seyreden bir tarihçinin kaleminden ABD Donanması’nın yarı resmî tarihi." } },
        { t: "Wesley F. Craven & James L. Cate (eds), *The Army Air Forces in World War II* (7 vols, 1948–1958)",
          n: { en: "The official history of the American air war.", tr: "Amerikan hava savaşının resmî tarihi." } },
        { t: "Militärgeschichtliches Forschungsamt, *Das Deutsche Reich und der Zweite Weltkrieg* (10 vols in 13 books, 1979–2008; English ed. *Germany and the Second World War*, 1990–2017)",
          n: { en: "The German military history research office’s monumental and critical history of Germany’s war.", tr: "Alman askerî tarih araştırma dairesinin, Almanya’nın savaşına dair anıtsal ve eleştirel tarihi." } },
        { t: "Soviet Ministry of Defence, *Istoriya Vtoroi mirovoi voiny 1939–1945* (12 vols, 1973–1982); Russian Ministry of Defence, *Velikaya Otechestvennaya voina 1941–1945 godov* (12 vols, 2011–2015)",
          n: { en: "The Soviet and Russian official histories: rich in data, shaped by the politics of their day.", tr: "Sovyet ve Rus resmî tarihleri: veri bakımından zengin, döneminin siyasetiyle biçimlenmiş." } },
        { t: "G. F. Krivosheev (ed.), *Soviet Casualties and Combat Losses in the Twentieth Century* (1997; Russian ed. 1993)",
          n: { en: "The first official count of Soviet military losses, from the General Staff archives.", tr: "Genelkurmay arşivlerine dayanan ilk resmî Sovyet asker kayıpları sayımı." } },
        { t: "Japan Defense Agency, *Senshi Sōsho* (102 vols, 1966–1980)",
          n: { en: "Japan’s official war history series.", tr: "Japonya’nın resmî savaş tarihi dizisi." } },
        { t: "Gavin Long (ed.), *Australia in the War of 1939–1945* (22 vols, 1952–1977)",
          n: { en: "Australia’s official history, from the desert to Borneo.", tr: "Çölden Borneo’ya Avustralya’nın resmî tarihi." } },
        { t: "Genelkurmay ATASE, *Altıncı Askerî Tarih Semineri Bildirileri I: İkinci Dünya Harbi ve Türkiye* (1998–1999)",
          n: { en: "Proceedings of the Turkish General Staff’s military history seminar on Türkiye and the Second World War.", tr: "Genelkurmay’ın İkinci Dünya Savaşı ve Türkiye konulu askerî tarih seminerinin bildirileri." } },
        { t: "TBMM, *Zabıt Ceridesi* (1939–1945)",
          n: { en: "The minutes of the Grand National Assembly, including the session of 23 February 1945.", tr: "Büyük Millet Meclisi tutanakları; 23 Şubat 1945 oturumu dahil." } },
        { t: "Nezihe Selcen Korkmazcan, *İkinci Dünya Savaşında Türk Diplomasisi* (Türk Tarih Kurumu, 2018)",
          n: { en: "A Turkish Historical Society study drawing on Turkish, British and American archives.", tr: "Türk, İngiliz ve Amerikan arşivlerine dayanan bir Türk Tarih Kurumu yayını." } }
      ]
    },
    {
      g: { en: "Türkiye and the war", tr: "Türkiye ve savaş" },
      n: {
        en: "Ankara’s active neutrality, the home front and the Soviet crisis of 1945–1946.",
        tr: "Ankara’nın etkin tarafsızlığı, cephe gerisi ve 1945–1946 Sovyet bunalımı."
      },
      items: [
        { t: "Selim Deringil, *Turkish Foreign Policy during the Second World War: An ‘Active’ Neutrality* (1989)",
          n: { en: "The standard study of how İnönü’s Türkiye stayed out of the war.", tr: "İnönü Türkiyesi’nin savaşın dışında nasıl kaldığına dair standart çalışma." } },
        { t: "Edward Weisband, *Turkish Foreign Policy, 1943–1945: Small State Diplomacy and Great Power Politics* (1973)",
          n: { en: "Ankara between the Allies and the Soviet threat in the war’s last years.", tr: "Savaşın son yıllarında Müttefikler ile Sovyet tehdidi arasında Ankara." } },
        { t: "Frank G. Weber, *The Evasive Neutral: Germany, Britain and the Quest for a Turkish Alliance in the Second World War* (1979)",
          n: { en: "Berlin and London’s rival courtship of Türkiye.", tr: "Berlin ile Londra’nın Türkiye’yi kazanma yarışı." } },
        { t: "Cemil Koçak, *Türkiye’de Millî Şef Dönemi (1938–1945)* (1986; 2 vols, 1996)",
          n: { en: "The fundamental study of the politics and society of the İnönü years.", tr: "İnönü yıllarının siyaseti ve toplumu üzerine temel çalışma." } },
        { t: "Erik J. Zürcher, *Turkey: A Modern History* (1993; 4th ed. 2017)",
          n: { en: "The standard modern history, setting the war years in context.", tr: "Savaş yıllarını bağlamına oturtan standart modern tarih." } },
        { t: "A. Suat Bilge, Mehmet Gönlübol et al., *Olaylarla Türk Dış Politikası (1919–1965)* (1969)",
          n: { en: "The classic Ankara University survey of Turkish diplomacy.", tr: "Türk diplomasisinin Ankara Üniversitesi Siyasal Bilgiler Fakültesi’nce hazırlanmış klasik incelemesi." } },
        { t: "Baskın Oran (ed.), *Türk Dış Politikası: Kurtuluş Savaşından Bugüne Olgular, Belgeler, Yorumlar*, vol. 1 (2001)",
          n: { en: "A collective reference work on Turkish foreign policy, with documents.", tr: "Belgeleriyle Türk dış politikası üzerine kolektif bir başvuru eseri." } },
        { t: "Corry Guttstadt, *Turkey, the Jews, and the Holocaust* (2013)",
          n: { en: "Türkiye’s policies toward Jewish refugees and toward Turkish Jews in Nazi-occupied Europe.", tr: "Türkiye’nin Yahudi mültecilere ve Nazi işgali altındaki Avrupa’da yaşayan Türk Yahudilerine yönelik politikaları." } },
        { t: "Rıfat N. Bali, *The Varlık Vergisi Affair: A Study on Its Legacy* (2005)",
          n: { en: "The discriminatory Capital Tax of 1942 and its legacy, with documents.", tr: "1942’deki ayrımcı Varlık Vergisi ve mirası, belgeleriyle." } },
        { t: "İlber Ortaylı (1947–2026), *Yakın Tarihin Gerçekleri* (2012)",
          n: { en: "Essays on late Ottoman and Republican history, including the single-party era and the Second World War years.", tr: "Tek parti dönemi ve İkinci Dünya Savaşı yılları dahil, Osmanlı’nın son dönemi ile Cumhuriyet tarihi üzerine yazılar." } },
        { t: "İlber Ortaylı (1947–2026) & İsmail Küçükkaya, *Cumhuriyet’in İlk Yüzyılı (1923–2023)* (2012)",
          n: { en: "Conversations on the Republic’s first century, including the İnönü years.", tr: "İnönü yılları dahil, Cumhuriyet’in ilk yüzyılı üzerine söyleşiler." } },
        { t: "İlber Ortaylı (1947–2026), columns in *Milliyet* and *Hürriyet* and televised talks (various years)",
          n: { en: "Decades of newspaper columns and broadcasts on history; cited in this chronicle only as paraphrase.", tr: "Tarih üzerine onlarca yıllık gazete yazıları ve yayınlar; bu kronolojide yalnızca aktarım olarak anılır." } },
        { t: "Celâl Şengör (b. 1955), *Zümrütnâme* (1999) and *Zümrüt Ayna* (2003)",
          n: { en: "Collected essays on science, history and scientific thought; the first volume gathers his columns from Cumhuriyet’s science supplement.", tr: "Bilim, tarih ve bilimsel düşünce üzerine derlenmiş denemeler; ilk cilt Cumhuriyet’in bilim ekindeki yazılarını bir araya getirir." } },
        { t: "Celâl Şengör (b. 1955), *Dahi Diktatör* (2014)",
          n: { en: "An essay on Atatürk as the founder of a science-minded republic.", tr: "Atatürk’ü bilimi merkeze alan bir cumhuriyetin kurucusu olarak ele alan bir deneme." } },
        { t: "Celâl Şengör (b. 1955), broadcast talks on *Teke Tek Bilim* (Habertürk, with Fatih Altaylı; various years)",
          n: { en: "Televised conversations on science and history; cited in this chronicle only as paraphrase.", tr: "Bilim ve tarih üzerine televizyon söyleşileri; bu kronolojide yalnızca aktarım olarak anılır." } }
      ]
    }
  ];
})();
