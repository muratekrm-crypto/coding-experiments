/* WWII Chronicle · data · aftermath, the cost, sources and method (DATA-D)
   Schema: SPEC §6.2 (W.aftermath, same shape as W.prelude) and §6.3 (W.stats, W.sources, W.method).
   Contested figures are ranges (SPEC §2); stats carry numeric lo/hi for the range-bar chart. */
(function () {
  var W = window.WW2 = window.WW2 || {};

  /* ============================================================ AFTERMATH */
  W.aftermath = [
    {
      d: "1945–1950",
      dTr: "1945–1950",
      h: { en: "The expulsion of the Germans", tr: "Almanların sürülmesi" },
      x: {
        en: "Between 1945 and 1950 some 12–14 million Germans fled or were expelled from the eastern lands given to Poland and the Soviet Union and from Czechoslovakia, Hungary, Romania and Yugoslavia. The ‘wild expulsions’ of 1945 were often brutal, and the organised transfers promised at Potsdam were seldom humane; estimates of the dead range from about 500,000 to 2 million and are still debated. It was the largest forced migration in European history, and most of the expellees made new lives in the two German states.",
        tr: "1945–1950 yılları arasında 12–14 milyon Alman, Polonya’ya ve Sovyetler Birliği’ne bırakılan doğu topraklarından ve Çekoslovakya, Macaristan, Romanya ve Yugoslavya’dan kaçtı ya da sürüldü. 1945’in ‘vahşi sürgünleri’ çoğu zaman acımasızdı, Potsdam’da vaat edilen düzenli nakiller de nadiren insancıldı; ölenlerin sayısına ilişkin tahminler yaklaşık 500.000 ile 2 milyon arasında değişiyor ve hâlâ tartışılıyor. Bu, Avrupa tarihinin en büyük zorunlu göçüydü; sürülenlerin çoğu hayatlarını iki Alman devletinde yeniden kurdu."
      },
      tags: ["home", "dip"]
    },
    {
      d: "20 November 1945",
      dTr: "20 Kasım 1945",
      h: { en: "The Nuremberg trial", tr: "Nürnberg davası" },
      x: {
        en: "In the Palace of Justice at Nuremberg, judges from the United States, Britain, France and the Soviet Union opened the trial of 22 leaders of the Third Reich — among them Göring, Ribbentrop, Keitel and Speer; one of them, Martin Bormann, was tried in his absence. For the first time, crimes against peace and crimes against humanity were tried before an international court, and the prosecution’s films and documents laid out the Holocaust in detail. On 1 October 1946 twelve defendants were sentenced to death, seven to prison and three acquitted; Göring poisoned himself on the eve of his scheduled execution.",
        tr: "Nürnberg’deki Adalet Sarayı’nda ABD’li, İngiliz, Fransız ve Sovyet yargıçlar, aralarında Göring, Ribbentrop, Keitel ve Speer’in bulunduğu 22 Üçüncü Reich liderini yargılamaya başladı; bunlardan Martin Bormann gıyabında yargılandı. Barışa karşı suçlar ve insanlığa karşı suçlar ilk kez uluslararası bir mahkemede yargılandı; iddia makamının filmleri ve belgeleri Holokost’u bütün ayrıntılarıyla ortaya koydu. 1 Ekim 1946’da on iki sanık idama, yedisi hapse mahkûm edildi, üçü beraat etti; Göring, asılacağı günün arifesinde zehir içerek canına kıydı."
      },
      tags: ["dip", "hol"]
    },
    {
      d: "5 March 1946",
      dTr: "5 Mart 1946",
      h: { en: "The Iron Curtain speech", tr: "Demir Perde konuşması" },
      x: {
        en: "Speaking at Westminster College in Fulton, Missouri, with President Truman on the platform, Churchill warned that “from Stettin in the Baltic to Trieste in the Adriatic, an iron curtain has descended across the Continent.” Behind it, he said, lay the capitals of the ancient states of central and eastern Europe, now in the Soviet sphere. Stalin compared him to Hitler, and the speech became one of the founding texts of the Cold War.",
        tr: "Fulton, Missouri’deki Westminster Koleji’nde, Başkan Truman’ın da kürsüde bulunduğu bir konuşmada Churchill, “Baltık’taki Stettin’den Adriyatik’teki Trieste’ye kadar kıtanın üzerine bir demir perde indi” uyarısında bulundu. Churchill’e göre perdenin ardında kalan Orta ve Doğu Avrupa’nın kadim devletlerinin başkentleri artık Sovyet nüfuz alanındaydı. Stalin onu Hitler’e benzetti; konuşma Soğuk Savaş’ın kurucu metinlerinden biri oldu."
      },
      tags: ["dip"]
    },
    {
      d: "3 May 1946",
      dTr: "3 Mayıs 1946",
      h: { en: "The Tokyo trial", tr: "Tokyo davası" },
      x: {
        en: "The International Military Tribunal for the Far East, with judges from eleven nations, opened in Tokyo to try 28 Japanese leaders, among them the former prime minister Hideki Tojo. After two and a half years it convicted all 25 defendants still on trial; seven, including Tojo, were hanged in December 1948. The emperor was never charged, and the Indian judge Radhabinod Pal dissented from the entire judgment — a sign of how contested the tribunal’s justice remains in Asia.",
        tr: "On bir ülkeden yargıçların görev yaptığı Uzak Doğu Uluslararası Askerî Mahkemesi, aralarında eski başbakan Hideki Tojo’nun da bulunduğu 28 Japon lideri yargılamak üzere Tokyo’da toplandı. Mahkeme iki buçuk yıl sonra, yargılanmaya devam eden 25 sanığın hepsini mahkûm etti; Tojo dâhil yedisi Aralık 1948’de asıldı. İmparator hiç yargılanmadı; Hint yargıç Radhabinod Pal ise kararın tamamına karşı muhalefet şerhi yazdı. Bu, mahkemenin adaletinin Asya’da ne kadar tartışmalı kaldığının bir işaretiydi."
      },
      tags: ["dip", "pac"]
    },
    {
      d: "21 July 1946",
      dTr: "21 Temmuz 1946",
      h: { en: "Türkiye’s first multi-party election", tr: "Türkiye’nin ilk çok partili seçimi" },
      x: {
        en: "In November 1945 President İnönü had signalled that Türkiye would open up to opposition parties, and in January 1946 Bayar, Menderes, Koraltan and Köprülü founded the Democrat Party. The election of 21 July 1946, the first in which deputies were chosen directly, was held with an open vote and a secret count and without judicial supervision; the Republican People’s Party kept about 395 of the 465 seats, and the Democrats won 61–66, depending on the source. Critics called the result rigged, but the one-party era was over, and in the free election of 1950 the Democrats swept to power.",
        tr: "Cumhurbaşkanı İnönü Kasım 1945’te muhalefet partilerine kapı açılacağının işaretini vermiş, Ocak 1946’da Bayar, Menderes, Koraltan ve Köprülü Demokrat Parti’yi kurmuştu. Milletvekillerinin ilk kez doğrudan seçildiği 21 Temmuz 1946 seçimleri açık oy, gizli tasnif usulüyle ve yargı denetimi olmadan yapıldı; Cumhuriyet Halk Partisi 465 sandalyenin 395 kadarını korudu, Demokratlar ise kaynağa göre 61 ile 66 arasında milletvekilliği kazandı. Eleştirmenler sonuca hile karıştığını söyledi, ama tek parti dönemi kapanmıştı; 1950’nin serbest seçiminde Demokratlar iktidara geldi."
      },
      tags: ["tr", "home"]
    },
    {
      d: "12 March 1947",
      dTr: "12 Mart 1947",
      h: { en: "The Truman Doctrine", tr: "Truman Doktrini" },
      x: {
        en: "Through 1945 and 1946 Moscow kept up the pressure on Türkiye; a Soviet note of 7 August 1946 demanded joint Soviet–Turkish defence of the Straits, which Ankara rejected with American and British backing, and in April 1946 the battleship Missouri had sailed into Istanbul carrying home the body of the late ambassador in Washington, Münir Ertegün — a gesture everyone understood. On 12 March 1947, after Britain said it could no longer support Greece and Türkiye, Truman asked Congress for $400 million in aid for both countries and declared that the United States would support free peoples resisting subjugation. The Truman Doctrine tied Türkiye to the West for the decades that followed.",
        tr: "Moskova 1945 ve 1946 boyunca Türkiye üzerindeki baskıyı sürdürdü; 7 Ağustos 1946 tarihli bir Sovyet notası Boğazların Türkiye ile Sovyetler Birliği tarafından ortaklaşa savunulmasını istedi, Ankara da Amerikan ve İngiliz desteğiyle bu talebi reddetti. Nisan 1946’da Missouri zırhlısı, Washington’da ölen Büyükelçi Münir Ertegün’ün naaşını getirmek için İstanbul’a gelmişti; herkesin anladığı bir jestti bu. İngiltere Yunanistan’a ve Türkiye’ye artık destek veremeyeceğini açıklayınca Truman 12 Mart 1947’de Kongre’den iki ülke için 400 milyon dolarlık yardım istedi ve ABD’nin boyunduruk altına alınmaya direnen özgür halkları destekleyeceğini ilan etti. Truman Doktrini, Türkiye’yi sonraki on yıllar boyunca Batı’ya bağladı."
      },
      tags: ["tr", "dip"]
    },
    {
      d: "5 June 1947",
      dTr: "5 Haziran 1947",
      h: { en: "The Marshall Plan", tr: "Marshall Planı" },
      x: {
        en: "At Harvard University, Secretary of State George Marshall offered American help for Europe’s recovery if the Europeans drew up a joint programme. From 1948 to 1952 the European Recovery Program provided about $13 billion in grants and loans to the countries of western and southern Europe, Türkiye among them. The Soviet Union refused to take part and made Poland and Czechoslovakia withdraw, deepening the division of Europe.",
        tr: "Dışişleri Bakanı George Marshall, Harvard Üniversitesi’nde yaptığı konuşmada, Avrupalılar ortak bir program hazırlarsa ABD’nin Avrupa’nın toparlanmasına yardım edeceğini açıkladı. 1948–1952 arasında Avrupa İmar Programı, aralarında Türkiye’nin de bulunduğu Batı ve Güney Avrupa ülkelerine hibe ve kredi olarak yaklaşık 13 milyar dolar sağladı. Sovyetler Birliği katılmayı reddetti, Polonya ile Çekoslovakya’yı da geri çekilmeye zorladı; Avrupa’nın bölünmesi derinleşti."
      },
      tags: ["dip"]
    },
    {
      d: "14 May 1948",
      dTr: "14 Mayıs 1948",
      h: { en: "Israel and the survivors", tr: "İsrail ve hayatta kalanlar" },
      x: {
        en: "In 1947 some 250,000 Jewish survivors were living in displaced-persons camps in Germany, Austria and Italy, most of them unable or unwilling to go back to the places where their families had been murdered. When David Ben-Gurion proclaimed the State of Israel in Tel Aviv on 14 May 1948, the camps began to empty. War with the Arab states followed at once, and some 700,000 Palestinian Arabs fled or were driven from their homes; Türkiye recognised Israel in March 1949, the first Muslim-majority country to do so.",
        tr: "Holokost’tan sağ kurtulan 250.000 kadar Yahudi, 1947’de Almanya, Avusturya ve İtalya’daki yerinden edilmiş kişiler kamplarında yaşıyordu; çoğu, ailelerinin katledildiği yerlere dönemiyor ya da dönmek istemiyordu. David Ben-Gurion 14 Mayıs 1948’de Tel Aviv’de İsrail Devleti’ni ilan edince kamplar boşalmaya başladı. Hemen ardından Arap devletleriyle savaş başladı ve 700.000 kadar Filistinli Arap evlerinden kaçtı ya da sürüldü; Türkiye İsrail’i Mart 1949’da tanıdı ve bunu yapan ilk Müslüman çoğunluklu ülke oldu."
      },
      tags: ["dip", "hol"]
    },
    {
      d: "24 June 1948",
      dTr: "24 Haziran 1948",
      h: { en: "The Berlin Airlift", tr: "Berlin Hava Köprüsü" },
      x: {
        en: "When the Western powers introduced a new currency in their zones, the Soviet Union cut all road, rail and water links to West Berlin, leaving some two million people dependent on supplies from outside. The Americans and British answered with an airlift — at its height a plane landed every few minutes — that carried about 2.3 million tons of food, coal and other supplies until the Soviets lifted the blockade in May 1949. The crisis turned the former enemy capital into a symbol of Western resolve and hastened the division of Germany.",
        tr: "Batılı güçler kendi bölgelerinde yeni bir para birimi çıkarınca Sovyetler Birliği Batı Berlin’in bütün kara, demiryolu ve su bağlantılarını kesti; yaklaşık iki milyon insan dışarıdan gelecek erzaka muhtaç kaldı. Amerikalılar ve İngilizler buna bir hava köprüsüyle karşılık verdi — en yoğun döneminde birkaç dakikada bir uçak iniyordu — ve Sovyetler Mayıs 1949’da ablukayı kaldırana dek 2,3 milyon ton kadar yiyecek, kömür ve malzeme taşıdı. Kriz, dünün düşman başkentini Batı’nın kararlılığının simgesine dönüştürdü ve Almanya’nın bölünmesini hızlandırdı."
      },
      tags: ["air", "dip"]
    },
    {
      d: "9 December 1948",
      dTr: "9 Aralık 1948",
      h: { en: "Law against genocide and war crimes", tr: "Soykırıma ve savaş suçlarına karşı hukuk" },
      x: {
        en: "The UN General Assembly adopted the Convention on the Prevention and Punishment of the Crime of Genocide, a word coined during the war by the Polish-Jewish lawyer Raphael Lemkin, and the next day the Universal Declaration of Human Rights. On 12 August 1949 the four Geneva Conventions followed, among them the first devoted to protecting civilians in wartime. These texts turned the lessons of the war into international law, even if the world would often fail to live up to them.",
        tr: "BM Genel Kurulu, adını Polonyalı Yahudi hukukçu Raphael Lemkin’in savaş sırasında türettiği bir kavramdan alan Soykırım Suçunun Önlenmesi ve Cezalandırılması Sözleşmesi’ni, ertesi gün de İnsan Hakları Evrensel Beyannamesi’ni kabul etti. 12 Ağustos 1949’da dört Cenevre Sözleşmesi bunları izledi; aralarında savaş zamanında sivillerin korunmasına ayrılmış ilk sözleşme de vardı. Bu metinler savaşın derslerini uluslararası hukuka dönüştürdü, dünya çoğu zaman onların gereğini yerine getiremese de."
      },
      tags: ["dip", "hol"]
    },
    {
      d: "4 April 1949",
      dTr: "4 Nisan 1949",
      h: { en: "NATO is founded", tr: "NATO kuruluyor" },
      x: {
        en: "Twelve states of North America and western Europe signed the North Atlantic Treaty in Washington, pledging that an armed attack on one would be treated as an attack on all. For the United States it was the first peacetime military alliance since the eighteenth century. Türkiye, left outside at first, set out to win a place in it.",
        tr: "Kuzey Amerika ve Batı Avrupa’dan on iki devlet Washington’da Kuzey Atlantik Antlaşması’nı imzaladı ve birine yapılacak silahlı saldırının hepsine yapılmış sayılacağını taahhüt etti. Bu, ABD’nin on sekizinci yüzyıldan bu yana barış zamanında girdiği ilk askerî ittifaktı. Başlangıçta dışarıda bırakılan Türkiye, ittifakta yer almak için çabaya girişti."
      },
      tags: ["dip"]
    },
    {
      d: "23 May 1949",
      dTr: "23 Mayıs 1949",
      h: { en: "Two German states", tr: "İki Alman devleti" },
      x: {
        en: "The Basic Law of the Federal Republic of Germany, uniting the three western zones, was proclaimed in Bonn, and in September Konrad Adenauer became its first chancellor. On 7 October the Soviet zone became the German Democratic Republic. Germany would remain divided for forty years, until the fall of the Berlin Wall in 1989 and reunification in 1990.",
        tr: "Batıdaki üç işgal bölgesini birleştiren Federal Almanya Cumhuriyeti’nin Temel Yasası Bonn’da ilan edildi; eylülde Konrad Adenauer ilk şansölye oldu. 7 Ekim’de Sovyet bölgesi Alman Demokratik Cumhuriyeti’ne dönüştü. Almanya, 1989’da Berlin Duvarı’nın yıkılmasına ve 1990’daki yeniden birleşmeye kadar kırk yıl bölünmüş kaldı."
      },
      tags: ["dip", "home"]
    },
    {
      d: "8 September 1951",
      dTr: "8 Eylül 1951",
      h: { en: "Peace with Japan", tr: "Japonya ile barış" },
      x: {
        en: "In San Francisco 48 nations signed a peace treaty with Japan, which regained its sovereignty when the treaty took effect in April 1952; the same day Japan and the United States signed a security treaty that kept American bases in the country. The Soviet Union refused to sign and neither Chinese government was invited, so Japan’s peace with its neighbours was left incomplete. Okinawa remained under American administration until 1972.",
        tr: "San Francisco’da 48 ülke Japonya ile barış antlaşması imzaladı; Japonya, antlaşmanın Nisan 1952’de yürürlüğe girmesiyle egemenliğine yeniden kavuştu. Aynı gün Japonya ile ABD, ülkedeki Amerikan üslerini koruyan bir güvenlik antlaşması imzaladı. Sovyetler Birliği imzalamayı reddetti, iki Çin hükümetinden hiçbiri de çağrılmadı; bu yüzden Japonya’nın komşularıyla barışı eksik kaldı. Okinava 1972’ye kadar Amerikan yönetiminde kaldı."
      },
      tags: ["pac", "dip"]
    },
    {
      d: "18 February 1952",
      dTr: "18 Şubat 1952",
      h: { en: "Türkiye joins NATO", tr: "Türkiye NATO’ya katılıyor" },
      x: {
        en: "When the Korean War broke out in June 1950, the Menderes government decided to send a brigade of about 5,000 men to fight under the United Nations command. At Kunu-ri in November 1950 and in later battles the Turkish Brigade won a reputation for tenacity, and more than 700 Turkish soldiers died in Korea. That sacrifice helped overcome the doubts of some allies, and on 18 February 1952 Türkiye and Greece joined NATO — the lasting answer to the pressure from Moscow that had begun in 1945.",
        tr: "Haziran 1950’de Kore Savaşı patlak verince Menderes hükümeti, Birleşmiş Milletler komutasında savaşmak üzere yaklaşık 5.000 kişilik bir tugay gönderme kararı aldı. Kasım 1950’de Kunuri’de ve sonraki muharebelerde Türk Tugayı direngenliğiyle ün kazandı; Kore’de 700’ü aşkın Türk askeri hayatını kaybetti. Bu fedakârlık bazı müttefiklerin kuşkularını gidermeye yardım etti ve 18 Şubat 1952’de Türkiye ile Yunanistan NATO’ya katıldı; bu, 1945’te Moskova’dan gelen baskıya verilen kalıcı yanıttı."
      },
      tags: ["tr", "dip"]
    },
    {
      d: "30 May 1953",
      dTr: "30 Mayıs 1953",
      h: { en: "Moscow drops its claims", tr: "Moskova taleplerinden vazgeçiyor" },
      x: {
        en: "Stalin died on 5 March 1953, and his successors moved to ease tensions with their neighbours. On 30 May a Soviet note from Foreign Minister Molotov declared that the USSR had no territorial claims on Türkiye and that the security of the Straits could be assured on terms acceptable to both countries. The claims to Kars and Ardahan and to bases on the Straits, first raised in June 1945, were thus abandoned — but by then Türkiye was firmly anchored in the Western alliance.",
        tr: "Stalin 5 Mart 1953’te öldü; halefleri komşularıyla gerginliği azaltmaya yöneldi. 30 Mayıs’ta Dışişleri Bakanı Molotov’un verdiği bir Sovyet notası, Sovyetler Birliği’nin Türkiye’den hiçbir toprak talebi olmadığını ve Boğazların güvenliğinin iki ülkenin de kabul edebileceği koşullarda sağlanabileceğini bildirdi. İlk kez Haziran 1945’te dile getirilen Kars, Ardahan ve Boğazlarda üs talepleri böylece terk edildi; ama o zamana kadar Türkiye Batı ittifakına sıkıca demir atmıştı."
      },
      tags: ["tr", "dip"]
    },
    {
      d: "25 March 1957",
      dTr: "25 Mart 1957",
      h: { en: "The Treaty of Rome", tr: "Roma Antlaşması" },
      x: {
        en: "Twelve years after the war, France, West Germany, Italy, Belgium, the Netherlands and Luxembourg signed the Treaty of Rome, founding the European Economic Community. Built on the Coal and Steel Community of 1951, it bound together the economies of former enemies so closely that another war between them became unthinkable. It grew into today’s European Union; Türkiye applied for association in 1959 and signed the Ankara Agreement with the Community in 1963.",
        tr: "Savaştan on iki yıl sonra Fransa, Batı Almanya, İtalya, Belçika, Hollanda ve Lüksemburg, Avrupa Ekonomik Topluluğu’nu kuran Roma Antlaşması’nı imzaladı. 1951’de kurulan Avrupa Kömür ve Çelik Topluluğu’nun üzerine inşa edilen Topluluk, dünün düşmanlarının ekonomilerini birbirine öylesine bağladı ki aralarında yeni bir savaş düşünülemez hâle geldi. Topluluk bugünkü Avrupa Birliği’ne dönüştü; Türkiye 1959’da ortaklık başvurusunda bulundu ve 1963’te Toplulukla Ankara Anlaşması’nı imzaladı."
      },
      tags: ["dip"]
    }
  ];

  /* ============================================================ THE COST */
  W.stats = [
    {
      k: { en: "All deaths in the war", tr: "Savaşta ölenlerin tümü" },
      lo: 70000000, hi: 85000000,
      v: { en: "70–85 million", tr: "70–85 milyon" },
      note: {
        en: "About 3% of the world’s population in 1940, including those who died of war-related famine and disease. The uncertainty comes above all from China, the Soviet Union and the famines of Asia.",
        tr: "1940’taki dünya nüfusunun yaklaşık %3’ü; savaşla bağlantılı kıtlık ve salgınlarda ölenler de dâhil. Belirsizlik en çok Çin’den, Sovyetler Birliği’nden ve Asya’daki kıtlıklardan kaynaklanıyor."
      }
    },
    {
      k: { en: "Military dead", tr: "Ölen askerler" },
      lo: 21000000, hi: 25000000,
      v: { en: "21–25 million", tr: "21–25 milyon" },
      note: {
        en: "About a third of all deaths, including millions of prisoners of war who died in captivity — above all Soviet soldiers in German hands.",
        tr: "Bütün ölümlerin üçte biri kadarı; esaret altında ölen milyonlarca savaş esiri de buna dâhil, bunların başında da Alman elindeki Sovyet askerleri geliyor."
      }
    },
    {
      k: { en: "Civilian dead, including famine and disease", tr: "Ölen siviller (kıtlık ve salgınlar dâhil)" },
      lo: 50000000, hi: 55000000,
      v: { en: "50–55 million", tr: "50–55 milyon" },
      note: {
        en: "Roughly two in three of the dead were civilians, killed by genocide, massacre, bombing, siege and deportation, and by hunger and disease. The Bengal famine alone took 2–3 million lives, and the siege of Leningrad about 0.8–1.1 million.",
        tr: "Ölenlerin kabaca üçte ikisi sivillerdi; soykırımda, katliamlarda, bombardımanlarda, kuşatmalarda ve sürgünlerde, açlıktan ve salgınlardan can verdiler. Yalnızca Bengal kıtlığı 2–3 milyon, Leningrad kuşatması ise yaklaşık 0,8–1,1 milyon insanın hayatına mal oldu."
      }
    },
    {
      k: { en: "Soviet Union", tr: "Sovyetler Birliği" },
      lo: 24000000, hi: 27000000,
      v: { en: "24–27 million", tr: "24–27 milyon" },
      note: {
        en: "Roughly one in seven of the prewar population. Military dead are usually put at 8.7–11 million; the rest were civilians killed by occupation, starvation, reprisals and the Holocaust.",
        tr: "Savaş öncesi nüfusun kabaca yedide biri. Asker kayıpları genellikle 8,7–11 milyon olarak verilir; geri kalanlar işgalde, açlıktan, misillemelerde ve Holokost’ta ölen sivillerdir."
      }
    },
    {
      k: { en: "China", tr: "Çin" },
      lo: 15000000, hi: 20000000,
      v: { en: "15–20 million", tr: "15–20 milyon" },
      note: {
        en: "The dead of the war with Japan from 1937 — soldiers, victims of massacres and bombing, and the millions who died of famine, flood and disease. Chinese official figures are higher.",
        tr: "1937’den itibaren Japonya ile savaşta ölenler; askerler, katliam ve bombardıman kurbanları ile kıtlıkta, selde ve salgınlarda ölen milyonlar. Çin’in resmî rakamları daha yüksektir."
      }
    },
    {
      k: { en: "Jews murdered in the Holocaust", tr: "Holokost’ta katledilen Yahudiler" },
      lo: 5100000, hi: 6000000,
      v: { en: "about 6 million", tr: "yaklaşık 6 milyon" },
      note: {
        en: "Major studies range from about 5.1 million (Hilberg) to about 6 million; the figure of about six million, used by Yad Vashem and the US Holocaust Memorial Museum, reflects the consensus. About two in three of Europe’s Jews were killed.",
        tr: "Başlıca çalışmalar yaklaşık 5,1 milyon (Hilberg) ile 6 milyon arasında değişir; Yad Vashem’in ve ABD Holokost Anıt Müzesi’nin kullandığı yaklaşık altı milyon rakamı genel kabulü yansıtır. Avrupa Yahudilerinin kabaca üçte ikisi öldürüldü."
      }
    },
    {
      k: { en: "Poland (citizens of all faiths)", tr: "Polonya (her inançtan yurttaşlar)" },
      lo: 5600000, hi: 6000000,
      v: { en: "5.6–6 million", tr: "5,6–6 milyon" },
      note: {
        en: "About 3 million of them were Polish Jews. The loss, some 16–17% of the prewar population, was among the heaviest suffered by any country.",
        tr: "Bunların 3 milyon kadarı Polonyalı Yahudilerdi. Savaş öncesi nüfusun yaklaşık %16–17’sine denk gelen bu kayıp, herhangi bir ülkenin uğradığı en ağır kayıplar arasındadır."
      }
    },
    {
      k: { en: "Germany", tr: "Almanya" },
      lo: 6900000, hi: 7500000,
      v: { en: "6.9–7.5 million", tr: "6,9–7,5 milyon" },
      note: {
        en: "About 5.3 million soldiers of the German armed forces died (Overmans), the great majority of them in the war against the Soviet Union. Civilians died in the bombing, in the flight and expulsions from the east, and as victims of Nazi persecution.",
        tr: "Alman silahlı kuvvetlerinden yaklaşık 5,3 milyon asker öldü (Overmans); bunların büyük çoğunluğu Sovyetler Birliği’ne karşı savaşta can verdi. Siviller bombardımanlarda, doğudan kaçış ve sürgünlerde ve Nazi zulmünün kurbanı olarak can verdi."
      }
    },
    {
      k: { en: "Japan", tr: "Japonya" },
      lo: 2500000, hi: 3100000,
      v: { en: "2.5–3.1 million", tr: "2,5–3,1 milyon" },
      note: {
        en: "Japan’s government counts about 3.1 million, including some 2.1–2.3 million military dead — many from starvation and disease on cut-off islands — and the civilians killed in the fire raids, at Hiroshima and Nagasaki, on Okinawa and in Manchuria.",
        tr: "Japon hükümeti yaklaşık 3,1 milyon ölü sayar; bunların 2,1–2,3 milyon kadarı askerdir ve pek çoğu bağlantısı kesilmiş adalarda açlıktan ve hastalıktan ölmüştür. Gerisi yangın bombardımanlarında, Hiroşima’da ve Nagazaki’de, Okinava’da ve Mançurya’da ölen sivillerdir."
      }
    },
    {
      k: { en: "Soviet prisoners of war who died in German captivity", tr: "Alman esaretinde ölen Sovyet savaş esirleri" },
      lo: 3000000, hi: 3300000,
      v: { en: "3–3.3 million", tr: "3–3,3 milyon" },
      note: {
        en: "Of about 5.7 million Soviet soldiers captured by Germany, more than half died — starved, frozen, shot or left to die of disease, above all in 1941–42.",
        tr: "Almanya’nın esir aldığı yaklaşık 5,7 milyon Sovyet askerinin yarıdan fazlası öldü; açlıktan, soğuktan, kurşuna dizilerek ya da hastalık içinde ölüme terk edilerek, en çok da 1941–42’de."
      }
    },
    {
      k: { en: "Roma and Sinti murdered", tr: "Katledilen Romanlar ve Sintiler" },
      lo: 200000, hi: 500000,
      v: { en: "200,000–500,000", tr: "200.000–500.000" },
      note: {
        en: "Estimates range from about 200,000 to 500,000, because many killings went unrecorded and prewar numbers are uncertain. Romani communities remember the genocide as the Porajmos or Samudaripen.",
        tr: "Tahminler yaklaşık 200.000 ile 500.000 arasında değişiyor; çünkü pek çok cinayet kayda geçmedi ve savaş öncesi nüfus belirsiz. Roman toplulukları bu soykırımı Porajmos ya da Samudaripen adıyla anıyor."
      }
    },
    {
      k: { en: "People with disabilities murdered in the ‘euthanasia’ killings", tr: "‘Ötanazi’ cinayetlerinde öldürülen engelliler" },
      lo: 200000, hi: 300000,
      v: { en: "200,000–300,000", tr: "200.000–300.000" },
      note: {
        en: "Patients of psychiatric hospitals and care homes, children among them — about 70,000 in the first, centralised phase (Aktion T4, 1940–41) alone, and many more killed by starvation, drugs and shooting in the Reich and the occupied east.",
        tr: "Kurbanlar, aralarında çocukların da bulunduğu psikiyatri hastanesi ve bakımevi hastalarıydı; yalnızca ilk, merkezî evrede (Aktion T4, 1940–41) yaklaşık 70.000 kişi öldürüldü, Reich’ta ve işgal altındaki doğuda daha pek çoğu açlıkla, ilaçla ve kurşunla can verdi."
      }
    },
    {
      k: { en: "United Kingdom", tr: "Birleşik Krallık" },
      lo: 450000, hi: 450000,
      v: { en: "about 450,000", tr: "yaklaşık 450.000" },
      note: {
        en: "Some 384,000 in uniform and about 67,000 civilians, most of them killed in air raids — more than 40,000 in the Blitz of 1940–41. The wider Empire lost many more, among them about 87,000 soldiers from India.",
        tr: "Yaklaşık 384.000 asker ile çoğu hava saldırılarında ölen 67.000 kadar sivil; sivillerin 40.000’den fazlası 1940–41’deki Blitz’de can verdi. İmparatorluğun geri kalanı çok daha fazlasını yitirdi; bunlar arasında Hindistan’dan yaklaşık 87.000 asker vardı."
      }
    },
    {
      k: { en: "United States", tr: "Amerika Birleşik Devletleri" },
      lo: 405000, hi: 420000,
      v: { en: "about 405,000–420,000", tr: "yaklaşık 405.000–420.000" },
      note: {
        en: "About 405,000 service members died, some 292,000 of them in battle; merchant seamen and civilians add over 10,000 more deaths.",
        tr: "Yaklaşık 405.000 asker öldü, bunların 292.000 kadarı çarpışmalarda; ticaret gemisi denizcileri ve siviller bu sayıya 10.000’i aşkın ölü daha ekliyor."
      }
    },
    {
      k: { en: "Türkiye — soldiers who died under arms, none in combat", tr: "Türkiye — silah altındayken ölen askerler (hiçbiri çarpışmada değil)" },
      lo: 22000, hi: 29000,
      v: { en: "about 22,000–29,000", tr: "yaklaşık 22.000–29.000" },
      note: {
        en: "Türkiye fought no battles, but it kept about a million men mobilised through the war, and more than 20,000 died in barracks and camps, nearly all of disease bred by poor shelter, food and hygiene. In parliament in 1951 the retired general Ali İhsan Sâbis claimed close to 100,000; the defence minister replied that 22,663 soldiers had died in hospital from late 1939 to 1944, not counting men sent home on sick leave who died there. Later research puts the total at about 28,700. At home the war years also brought bread rationing, inflation and the Capital Tax of 1942.",
        tr: "Türkiye hiçbir muharebeye girmedi, ama savaş boyunca yaklaşık bir milyon kişiyi silah altında tuttu; kışlalarda ve ordugâhlarda 20.000’i aşkın asker, neredeyse tamamı yetersiz barınma, beslenme ve temizlik koşullarında yayılan hastalıklardan öldü. Emekli general Ali İhsan Sâbis 1951’de TBMM’de sayının 100.000’e yaklaştığını ileri sürdü; Millî Savunma Bakanı ise 1939 sonundan 1944’e kadar hastanelerde 22.663 askerin öldüğünü, hava değişimiyle memleketine gönderilip orada ölenlerin bu sayıya dâhil olmadığını açıkladı. Sonraki araştırmalar toplamı 28.700 kadar olarak verir. Savaş yılları cephe gerisinde ekmek karnesini, enflasyonu ve 1942’deki Varlık Vergisi’ni de getirdi."
      }
    },
    {
      k: { en: "People uprooted in Europe (not a death toll)", tr: "Avrupa’da yurdundan kopan insanlar (ölü sayısı değil)" },
      lo: 55000000, hi: 65000000,
      v: { en: "55–65 million", tr: "55–65 milyon" },
      note: {
        en: "This row counts the displaced, not the dead: everyone the war forced from home — forced labourers, prisoners of war, evacuees, refugees and the bombed-out — and afterwards 12–14 million Germans expelled from the east. In May 1945 some 11 million displaced persons were in Europe, 8 million of them in Germany; in China alone, tens of millions more had fled the fighting.",
        tr: "Bu satır ölüleri değil, yerinden edilenleri sayar: savaşın yurdundan ettiği herkes, yani zorla çalıştırılanlar, savaş esirleri, tahliye edilenler, mülteciler ve evleri bombalananlar, ardından da doğudan sürülen 12–14 milyon Alman. Mayıs 1945’te Avrupa’da yaklaşık 11 milyon yerinden edilmiş kişi vardı, bunların 8 milyonu Almanya’daydı; yalnızca Çin’de on milyonlarca insan daha çatışmalardan kaçmıştı."
      }
    }
  ];

  /* ============================================================= SOURCES */
  function it(t, en, tr) { return { t: t, n: { en: en, tr: tr } }; }

  W.sources = [
    {
      g: { en: "General histories", tr: "Genel tarihler" },
      n: { en: "Accounts of the whole war, from single volumes to collaborative histories.", tr: "Savaşın bütününü anlatan eserler; tek ciltlik anlatılardan ortak yazılmış tarihlere." },
      items: [
        it("Gerhard L. Weinberg, *A World at Arms* (1994)", "The standard global history, strongest on strategy and diplomacy.", "Standart küresel tarih; strateji ve diplomaside özellikle güçlü."),
        it("Richard Overy, *Why the Allies Won* (1995)", "How production, organisation and morale decided the outcome.", "Üretimin, örgütlenmenin ve moralin savaşın sonucunu nasıl belirlediği."),
        it("Richard Overy, *Blood and Ruins* (2021)", "The war as the last great imperial war, 1931–1945.", "Savaşı son büyük emperyal savaş olarak yorumlar, 1931–1945."),
        it("Antony Beevor, *The Second World War* (2012)", "A vivid one-volume narrative joining all the fronts.", "Bütün cepheleri birleştiren canlı, tek ciltlik bir anlatı."),
        it("Max Hastings, *All Hell Let Loose* (2011)", "The war as ordinary people lived it.", "Savaş, sıradan insanların yaşadığı biçimiyle."),
        it("Williamson Murray and Allan R. Millett, *A War to Be Won* (2000)", "An operational history of how the war was fought.", "Savaşın nasıl yürütüldüğünü anlatan bir harekât tarihi."),
        it("Evan Mawdsley, *World War II — A New History* (2009)", "A concise global survey.", "Özlü bir küresel inceleme."),
        it("Norman Davies, *Europe at War 1939–1945* (2006)", "Europe’s war seen from the east as well as the west.", "Avrupa’nın savaşına batının yanı sıra doğudan da bakar."),
        it("John Ferris, Evan Mawdsley et al. (eds.), *The Cambridge History of the Second World War*, 3 vols (2015)", "The current scholarly reference work.", "Güncel akademik başvuru eseri.")
      ]
    },
    {
      g: { en: "The Eastern Front", tr: "Doğu Cephesi" },
      n: { en: "The German–Soviet war and the lands between Berlin and Moscow.", tr: "Alman-Sovyet savaşı ve Berlin ile Moskova arasındaki topraklar." },
      items: [
        it("David M. Glantz and Jonathan M. House, *When Titans Clashed* (1995)", "The Red Army’s war, drawn from Soviet sources.", "Sovyet kaynaklarına dayanan bir Kızıl Ordu tarihi."),
        it("Catherine Merridale, *Ivan’s War* (2005)", "Life and death in the Red Army.", "Kızıl Ordu’da yaşam ve ölüm."),
        it("Richard Overy, *Russia’s War* (1997)", "The Soviet war effort in brief.", "Sovyet savaş çabasının özlü anlatımı."),
        it("Antony Beevor, *Stalingrad* (1998)", "The battle that turned the war in the east.", "Doğudaki savaşın yönünü değiştiren muharebe."),
        it("Antony Beevor, *The Fall of Berlin 1945* (2002)", "The last battle and its victims; the British edition is titled Berlin — The Downfall.", "Son muharebe ve kurbanları; İngiltere baskısının adı Berlin — The Downfall."),
        it("Timothy Snyder, *Bloodlands* (2010)", "Mass killing by both regimes between Berlin and Moscow, 1933–1945.", "İki rejimin Berlin ile Moskova arasında gerçekleştirdiği toplu katliamlar, 1933–1945."),
        it("Anna Reid, *Leningrad* (2011)", "The siege and its civilians, 1941–44.", "Kuşatma ve sivilleri, 1941–44."),
        it("Krisztián Ungváry, *The Siege of Budapest* (2005)", "The siege of 1944–45 and its civilian toll.", "1944–45 kuşatması ve sivil kayıpları."),
        it("G. F. Krivosheev (ed.), *Soviet Casualties and Combat Losses in the Twentieth Century* (1997)", "The standard Russian statistical study of Soviet military losses.", "Sovyet askerî kayıplarına dair standart Rus istatistik çalışması.")
      ]
    },
    {
      g: { en: "The Holocaust", tr: "Holokost" },
      n: { en: "The murder of Europe’s Jews and of the other victims of Nazi racial policy.", tr: "Avrupa Yahudilerinin ve Nazi ırk politikasının öteki kurbanlarının katledilmesi." },
      items: [
        it("Raul Hilberg, *The Destruction of the European Jews* (1961)", "The founding study of how the genocide was organised.", "Soykırımın nasıl örgütlendiğini inceleyen kurucu çalışma."),
        it("Saul Friedländer, *The Years of Extermination* (2007)", "The Holocaust told with the voices of its victims.", "Kurbanlarının sesleriyle anlatılan Holokost."),
        it("Peter Longerich, *Holocaust* (2010)", "How persecution became systematic murder.", "Zulmün sistematik katliama nasıl dönüştüğü."),
        it("Christopher R. Browning, *Ordinary Men* (1992)", "How a unit of middle-aged policemen became killers.", "Orta yaşlı polislerden oluşan bir birliğin nasıl katillere dönüştüğü."),
        it("David Cesarani, *Final Solution* (2016)", "The fate of the Jews, 1933–1949.", "Yahudilerin akıbeti, 1933–1949."),
        it("Nikolaus Wachsmann, *KL* (2015)", "The history of the Nazi concentration camps.", "Nazi toplama kamplarının tarihi."),
        it("Daniel Blatman, *The Death Marches* (2011)", "The final phase of the genocide, 1944–45.", "Soykırımın son evresi, 1944–45."),
        it("Dan Stone, *The Liberation of the Camps* (2015)", "Liberation and what came after for the survivors.", "Kurtuluş ve hayatta kalanları bekleyen sonrası."),
        it("Henry Friedlander, *The Origins of Nazi Genocide* (1995)", "From the ‘euthanasia’ killings to the Final Solution.", "‘Ötanazi’ cinayetlerinden Nihai Çözüm’e."),
        it("Guenter Lewy, *The Nazi Persecution of the Gypsies* (2000)", "The persecution and murder of the Roma and Sinti.", "Romanlara ve Sintilere yönelik zulüm ve katliam."),
        it("Christian Streit, *Keine Kameraden* (1978)", "The fate of Soviet prisoners of war in German hands.", "Alman elindeki Sovyet savaş esirlerinin akıbeti."),
        it("Wolfgang Benz (ed.), *Dimension des Völkermords* (1991)", "A country-by-country count of the Jewish victims.", "Yahudi kurbanların ülke ülke sayımı.")
      ]
    },
    {
      g: { en: "The Pacific and Asia", tr: "Pasifik ve Asya" },
      n: { en: "Japan’s war, China’s war and the end of empire in Asia.", tr: "Japonya’nın savaşı, Çin’in savaşı ve Asya’da imparatorlukların sonu." },
      items: [
        it("Ronald H. Spector, *Eagle Against the Sun* (1985)", "The American war with Japan.", "ABD’nin Japonya ile savaşı."),
        it("Ian W. Toll, *Twilight of the Gods* (2020)", "The Pacific war in 1944–45.", "1944–45’te Pasifik savaşı."),
        it("Richard B. Frank, *Downfall* (1999)", "The end of the Japanese empire and the decision to surrender.", "Japon imparatorluğunun sonu ve teslim kararı."),
        it("Tsuyoshi Hasegawa, *Racing the Enemy* (2005)", "Stalin, Truman and the surrender of Japan.", "Stalin, Truman ve Japonya’nın teslimi."),
        it("Rana Mitter, *China’s War with Japan, 1937–1945* (2013)", "China’s struggle for survival; the American edition is titled Forgotten Ally.", "Çin’in varoluş mücadelesi; ABD baskısının adı Forgotten Ally."),
        it("Hans van de Ven, *China at War* (2017)", "The war and the making of modern China.", "Savaş ve modern Çin’in oluşumu."),
        it("John W. Dower, *Embracing Defeat* (1999)", "Japan under American occupation.", "Amerikan işgali altında Japonya."),
        it("Herbert P. Bix, *Hirohito and the Making of Modern Japan* (2000)", "The emperor’s role in the war and the surrender.", "İmparatorun savaştaki ve teslimdeki rolü."),
        it("Christopher Bayly and Tim Harper, *Forgotten Armies* (2004)", "The fall of British Asia, 1941–45.", "İngiliz Asya’sının çöküşü, 1941–45."),
        it("George Feifer, *Tennozan* (1992)", "The battle of Okinawa and its civilians.", "Okinava muharebesi ve sivilleri."),
        it("James M. Scott, *Rampage* (2018)", "MacArthur, Yamashita and the battle of Manila.", "MacArthur, Yamashita ve Manila muharebesi.")
      ]
    },
    {
      g: { en: "Air and sea", tr: "Hava ve deniz" },
      n: { en: "The bombing war and the war at sea.", tr: "Bombardıman savaşı ve deniz savaşı." },
      items: [
        it("Richard Overy, *The Bombing War* (2013)", "The bombing war in Europe (1939–45) and those who suffered it.", "Avrupa’da bombardıman savaşı (1939–45) ve ona maruz kalanlar."),
        it("Frederick Taylor, *Dresden* (2004)", "The raid of February 1945 in context.", "Şubat 1945 saldırısı, bağlamıyla birlikte."),
        it("Jörg Friedrich, *Der Brand* (2002)", "The bombing of Germany as its civilians experienced it.", "Almanya’nın bombalanması, sivillerin yaşadığı biçimiyle."),
        it("Kenneth P. Werrell, *Blankets of Fire* (1996)", "The American bombing of Japan.", "Japonya’nın Amerikan bombardımanı."),
        it("Craig L. Symonds, *World War II at Sea* (2018)", "A global history of the naval war.", "Deniz savaşının küresel tarihi."),
        it("Lynn Vincent and Sara Vladic, *Indianapolis* (2018)", "The sinking of the cruiser and the ordeal of its crew.", "Kruvazörün batışı ve mürettebatının çilesi."),
        it("Cathryn J. Prince, *Death in the Baltic* (2013)", "The sinking of the Wilhelm Gustloff.", "Wilhelm Gustloff’un batışı.")
      ]
    },
    {
      g: { en: "Germany and the Nazi state", tr: "Almanya ve Nazi devleti" },
      n: { en: "The regime, its leaders, its economy and its end.", tr: "Rejim, liderleri, ekonomisi ve sonu." },
      items: [
        it("Ian Kershaw, *Hitler*, 2 vols (1998–2000)", "The standard biography.", "Standart biyografi."),
        it("Ian Kershaw, *The End* (2011)", "Why Germany fought on to the bitter end, 1944–45.", "Almanya’nın 1944–45’te neden sonuna dek savaştığı."),
        it("Richard J. Evans, *The Third Reich at War* (2008)", "The final volume of his history of Nazi Germany.", "Nazi Almanyası tarihinin son cildi."),
        it("Adam Tooze, *The Wages of Destruction* (2006)", "The economics of the Nazi war.", "Nazi savaşının ekonomisi."),
        it("Mark Mazower, *Hitler’s Empire* (2008)", "Nazi rule in occupied Europe.", "İşgal altındaki Avrupa’da Nazi yönetimi."),
        it("Nicholas Stargardt, *The German War* (2015)", "Germans’ experience of the war, from their letters and diaries.", "Mektuplarından ve günlüklerinden Almanların savaş deneyimi."),
        it("Richard Bessel, *Germany 1945* (2009)", "From war to peace in the year of defeat.", "Yenilgi yılında savaştan barışa."),
        it("Volker Ullrich, *Acht Tage im Mai* (2020)", "The last week of the Third Reich.", "Üçüncü Reich’ın son haftası.")
      ]
    },
    {
      g: { en: "Memoirs and primary sources", tr: "Anılar ve birincil kaynaklar" },
      n: { en: "Documents, diaries and recollections, to be read with care, since their authors had purposes of their own.", tr: "Belgeler, günlükler ve anılar; yazarlarının kendi amaçları olduğundan dikkatle okunmalı." },
      items: [
        it("Winston S. Churchill, *The Second World War*, 6 vols (1948–1953)", "The war as Churchill wished it to be remembered.", "Savaş, Churchill’in hatırlanmasını istediği biçimiyle."),
        it("Harry S. Truman, *Memoirs*, 2 vols (1955–1956)", "His own account of Potsdam and the decision on the bomb.", "Potsdam’ın ve bomba kararının kendi kaleminden anlatımı."),
        it("Dwight D. Eisenhower, *Crusade in Europe* (1948)", "The Supreme Commander’s memoir.", "Başkomutanın anıları."),
        it("Primo Levi, *If This Is a Man* (1947)", "Survival in Auschwitz.", "Auschwitz’te hayatta kalmak."),
        it("Anne Frank, *The Diary of a Young Girl* (1947)", "The diary kept in hiding in Amsterdam, 1942–44.", "Amsterdam’da saklanırken tutulan günlük, 1942–44."),
        it("Victor Klemperer, *Ich will Zeugnis ablegen bis zum letzten* (1995)", "A Jewish scholar’s diaries in Dresden, 1933–45; in English, I Will Bear Witness.", "Dresden’de bir Yahudi akademisyenin günlükleri, 1933–45."),
        it("Anonymous, *A Woman in Berlin* (1954)", "A diary of the spring of 1945.", "1945 baharının günlüğü."),
        it("John Hersey, *Hiroshima* (1946)", "Six survivors of the bombing.", "Bombadan sağ kurtulan altı kişi."),
        it("US Department of State, *Foreign Relations of the United States — The Conferences at Malta and Yalta, 1945* (1955)", "The official record of Yalta.", "Yalta’nın resmî kayıtları."),
        it("US Department of State, *Foreign Relations of the United States — The Conference of Berlin (The Potsdam Conference), 1945*, 2 vols (1960)", "The official record of Potsdam.", "Potsdam’ın resmî kayıtları."),
        it("International Military Tribunal, *Trial of the Major War Criminals*, 42 vols (1947–1949)", "The Nuremberg record, known as the Blue Series.", "‘Mavi Seri’ diye bilinen Nürnberg tutanakları.")
      ]
    },
    {
      g: { en: "Official histories", tr: "Resmî tarihler" },
      n: { en: "Multi-volume histories written from government archives.", tr: "Devlet arşivlerine dayanan çok ciltli tarihler." },
      items: [
        it("J. R. M. Butler (ed.), *Grand Strategy*, 6 vols (1956–1976)", "The British official history of the war’s higher direction.", "Savaşın üst düzeyde yönetimine dair İngiliz resmî tarihi."),
        it("US Army Center of Military History, *United States Army in World War II* (1947–1998)", "The US Army’s official history, the ‘Green Books’.", "ABD Ordusu’nun ‘Yeşil Kitaplar’ diye bilinen resmî tarihi."),
        it("Samuel Eliot Morison, *History of United States Naval Operations in World War II*, 15 vols (1947–1962)", "The semi-official history of the US Navy’s war.", "ABD Donanması’nın savaşının yarı resmî tarihi."),
        it("Wesley Frank Craven and James Lea Cate (eds.), *The Army Air Forces in World War II*, 7 vols (1948–1958)", "The official history of the American air war.", "Amerikan hava savaşının resmî tarihi."),
        it("Charles Webster and Noble Frankland, *The Strategic Air Offensive against Germany 1939–1945*, 4 vols (1961)", "The British official history of the bombing of Germany.", "Almanya’nın bombalanmasına dair İngiliz resmî tarihi."),
        it("Militärgeschichtliches Forschungsamt, *Das Deutsche Reich und der Zweite Weltkrieg*, 10 vols (1979–2008)", "The German military history office’s great history of the war.", "Alman askerî tarih dairesinin savaşa dair kapsamlı tarihi."),
        it("National Defense College of Japan, *Senshi Sosho*, 102 vols (1966–1980)", "The Japanese official war history.", "Japonya’nın resmî savaş tarihi."),
        it("United States Strategic Bombing Survey, *Summary Report (Pacific War)* (1946)", "The postwar American survey of the bombing of Japan and its effects.", "Japonya’nın bombalanmasına ve etkilerine dair savaş sonrası Amerikan incelemesi.")
      ]
    },
    {
      g: { en: "Türkiye and the war", tr: "Türkiye ve savaş" },
      n: { en: "Neutrality, diplomacy and society in wartime Türkiye, and the pressure that followed.", tr: "Savaş yıllarında Türkiye’de tarafsızlık, diplomasi ve toplum; ardından gelen baskı." },
      items: [
        it("Selim Deringil, *Turkish Foreign Policy during the Second World War* (1989)", "The classic study of Ankara’s ‘active neutrality’.", "Ankara’nın ‘etkin tarafsızlığı’ üzerine klasik çalışma."),
        it("Edward Weisband, *Turkish Foreign Policy 1943–1945* (1973)", "Small-state diplomacy between the great powers.", "Büyük güçler arasında küçük devlet diplomasisi."),
        it("Cemil Koçak, *Türkiye’de Millî Şef Dönemi (1938–1945)* (1986)", "The İnönü years at home and abroad, from Turkish and foreign archives.", "İç ve dış politikasıyla İnönü yılları, Türk ve yabancı arşivlerden."),
        it("Erik J. Zürcher, *Turkey — A Modern History* (1993)", "The standard modern history of Türkiye.", "Modern Türkiye’nin standart tarihi."),
        it("Corry Guttstadt, *Turkey, the Jews, and the Holocaust* (2013)", "Jews of Turkish nationality in Europe and Ankara’s policy during the Holocaust.", "Avrupa’daki Türk uyruklu Yahudiler ve Holokost sırasında Ankara’nın politikası."),
        it("Rıdvan Akar, *Aşkale Yolcuları* (1999)", "The Capital Tax and its labour camps.", "Varlık Vergisi ve çalışma kampları."),
        it("Ayhan Aktar, *Varlık Vergisi ve “Türkleştirme” Politikaları* (2000)", "The Capital Tax in the setting of Turkification policies.", "Varlık Vergisi, Türkleştirme politikaları bağlamında."),
        it("Faik Ökte, *Varlık Vergisi Faciası* (1951)", "The memoir of the Istanbul finance director who applied the tax.", "Vergiyi uygulayan İstanbul defterdarının anıları."),
        it("Rıfat N. Bali, *Cumhuriyet Yıllarında Türkiye Yahudileri* (1999)", "Turkish Jews and Turkification, 1923–1945.", "Türkiye Yahudileri ve Türkleştirme, 1923–1945."),
        it("Bruce R. Kuniholm, *The Origins of the Cold War in the Near East* (1980)", "Soviet pressure on Iran, Türkiye and Greece, and the American response.", "İran’a, Türkiye’ye ve Yunanistan’a Sovyet baskısı ve Amerikan yanıtı."),
        it("Kemal H. Karpat, *Turkey’s Politics* (1959)", "The transition to a multi-party system.", "Çok partili sisteme geçiş."),
        it("İsmet İnönü, *Hatıralar*, 2 vols (1985–1987)", "The memoirs of the wartime president.", "Savaş yıllarının cumhurbaşkanının anıları.")
      ]
    },
    {
      g: { en: "İlber Ortaylı and Celâl Şengör", tr: "İlber Ortaylı ve Celâl Şengör" },
      n: { en: "Works behind the margin notes. The notes are paraphrases, not quotations.", tr: "Kenar notlarının dayandığı eserler. Notlar alıntı değil, serbest aktarımdır." },
      items: [
        it("İlber Ortaylı, *İmparatorluğun En Uzun Yüzyılı* (1983)", "The Ottoman nineteenth century and the roots of the modern state.", "Osmanlı’nın on dokuzuncu yüzyılı ve modern devletin kökleri."),
        it("İlber Ortaylı, *Gazi Mustafa Kemal Atatürk* (2018)", "His biography of Atatürk.", "Atatürk biyografisi."),
        it("İlber Ortaylı, *Bir Ömür Nasıl Yaşanır?* (2019)", "Conversations with Yenal Bilgici on life, learning and history.", "Yenal Bilgici ile hayat, öğrenme ve tarih üzerine söyleşiler."),
        it("İlber Ortaylı, “Stalingrad kahraman şehir unvanını hak eden bir yerdi”, *Milliyet* (2010)", "Newspaper column on Stalingrad as the turning point.", "Dönüm noktası olarak Stalingrad üzerine gazete yazısı."),
        it("İlber Ortaylı, “2. Dünya Savaşı bitti ama etkileri devam ediyor”, *Hürriyet* (2017)", "Newspaper column on the war’s lasting effects in Europe and East Asia.", "Savaşın Avrupa’da ve Doğu Asya’da süren etkileri üzerine gazete yazısı."),
        it("İlber Ortaylı, “Çıkarmanın 75. yılı”, *Hürriyet* (2019)", "Newspaper column on the Normandy landings.", "Normandiya çıkarması üzerine gazete yazısı."),
        it("İlber Ortaylı, “80. yıl”, *Hürriyet* (2025)", "Newspaper column on the war in the east, from 1941 to Berlin.", "1941’den Berlin’e doğudaki savaş üzerine gazete yazısı."),
        it("A. M. Celâl Şengör, *The Cimmeride Orogenic System and the Tectonics of Eurasia* (1984)", "His classic monograph on the tectonics of Eurasia.", "Avrasya tektoniği üzerine klasik monografisi."),
        it("A. M. Celâl Şengör, *Is the Present the Key to the Past or the Past the Key to the Present?* (2001)", "On the philosophy of history in the sciences.", "Bilimlerde tarih felsefesi üzerine."),
        it("A. M. Celâl Şengör et al., *The North Anatolian Fault — A New Look* (2005)", "Review of the fault behind the Erzincan earthquake of December 1939.", "Aralık 1939 Erzincan depreminin ardındaki fay üzerine derleme."),
        it("A. M. Celâl Şengör, *Dahi Diktatör* (2014)", "An essay on Atatürk’s rationalism.", "Atatürk’ün akılcılığı üzerine bir deneme."),
        it("A. M. Celâl Şengör, interview with Deniz Şen, *Webtekno* (2025)", "On war, science and the road from the V-2 to the Moon.", "Savaş, bilim ve V-2’den Ay’a giden yol üzerine.")
      ]
    },
    {
      g: { en: "Aftermath and the peace", tr: "Savaş sonrası ve barış" },
      n: { en: "Trials, expulsions, displaced persons, the Cold War and the new international order.", tr: "Davalar, sürgünler, yerinden edilmiş insanlar, Soğuk Savaş ve yeni uluslararası düzen." },
      items: [
        it("Tony Judt, *Postwar* (2005)", "Europe after 1945.", "1945 sonrası Avrupa."),
        it("Keith Lowe, *Savage Continent* (2012)", "Violence and chaos in Europe after the war.", "Savaştan sonra Avrupa’da şiddet ve kaos."),
        it("Ben Shephard, *The Long Road Home* (2010)", "The displaced persons of 1945 and after.", "1945’in ve sonrasının yerinden edilmiş insanları."),
        it("R. M. Douglas, *Orderly and Humane* (2012)", "The expulsion of the Germans after the war.", "Savaştan sonra Almanların sürülmesi."),
        it("S. M. Plokhy, *Yalta* (2010)", "The conference and the price of peace.", "Konferans ve barışın bedeli."),
        it("Michael Neiberg, *Potsdam* (2015)", "The end of the war and the remaking of Europe.", "Savaşın sonu ve Avrupa’nın yeniden biçimlenmesi."),
        it("Stephen C. Schlesinger, *Act of Creation* (2003)", "The founding of the United Nations at San Francisco.", "Birleşmiş Milletler’in San Francisco’da kuruluşu."),
        it("Yuma Totani, *The Tokyo War Crimes Trial* (2008)", "The Tokyo tribunal reconsidered.", "Tokyo mahkemesine yeniden bakış.")
      ]
    }
  ];

  /* ============================================================== METHOD */
  W.method = {
    en: "This chronicle is a work of synthesis. It follows the consensus of the standard scholarly literature listed here — general and specialist histories, official histories and published documents — rather than original archival research, and where historians disagree it says so. Dates, figures and quotations were checked against these works and, where doubt remained, against the publications of museums, archives and research institutions. Words appear in quotation marks only when their wording is documented; otherwise they are paraphrased, and later recollections are labelled as such.\n\nNumbers of the dead are estimates, often made long after the events from incomplete records, so they are given as ranges wherever serious estimates differ — among them the total of 70–85 million, the Soviet and Chinese dead, Dresden, Okinawa, Hiroshima and Nagasaki. The margin notes drawn from İlber Ortaylı and Celâl Şengör are paraphrases of their published work and public talks, not quotations. The text was drafted with the help of AI writing tools; each section then went through a separate fact-check and a review of the Turkish text.\n\nThe limits are real. A month-by-month form favours events that can be dated over slow catastrophes such as hunger, forced labour and occupation; Asia, Africa and the home fronts receive less room than they deserve; and a survey of this size will contain errors despite every check. The works listed here are the place to go further.",
    tr: "Bu kronik bir sentez çalışmasıdır. Özgün arşiv araştırmasına değil, burada sıralanan standart akademik literatürün — genel ve özel tarihlerin, resmî tarihlerin ve yayımlanmış belgelerin — ortak kabullerine dayanır; tarihçilerin ayrıştığı yerlerde bunu açıkça belirtir. Tarihler, sayılar ve alıntılar bu eserlerle, kuşku kalan yerlerde ise müzelerin, arşivlerin ve araştırma kurumlarının yayınlarıyla karşılaştırıldı. Tırnak içinde yalnızca sözcükleri belgelenmiş ifadeler yer alır; öteki sözler serbestçe aktarılmış, sonradan yapılmış anlatımların da anı olduğu belirtilmiştir.\n\nÖlü sayıları, çoğu zaman olaylardan çok sonra eksik kayıtlardan yapılmış tahminlerdir; bu yüzden ciddi tahminlerin ayrıştığı her yerde aralık olarak verilmiştir. 70–85 milyonluk toplam, Sovyet ve Çin kayıpları, Dresden, Okinava, Hiroşima ve Nagazaki bunlar arasındadır. İlber Ortaylı ve Celâl Şengör’den derlenen kenar notları, onların yayımlanmış eserlerinin ve konuşmalarının serbest aktarımıdır, alıntı değildir. Metin yapay zekâ destekli yazım araçlarının yardımıyla hazırlanmış, her bölüm ardından ayrı bir doğruluk denetiminden ve Türkçe metnin gözden geçirilmesinden geçirilmiştir.\n\nBu çalışmanın sınırları gerçektir. Ay ay ilerleyen bir anlatı, tarihlenebilen olayları açlık, zorla çalıştırma ve işgal gibi yavaş işleyen felaketlerin önüne çıkarır; Asya, Afrika ve cephe gerisi hak ettiklerinden az yer bulur; bu büyüklükte bir derleme her denetime karşın hatalar içerecektir. Daha derine inmek isteyenler için doğru adres burada sıralanan eserlerdir."
  };
})();
