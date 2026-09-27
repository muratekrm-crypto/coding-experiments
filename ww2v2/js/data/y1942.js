/* WW2 Chronicle — data volume 1942 (months 1–12).
   Figures follow the standard scholarly literature; contested numbers are
   given as ranges. Quotations are limited to documented wording. */
(function () {
  "use strict";
  var W = window.WW2 = window.WW2 || {};
  W.years = W.years || [];

  W.years.push({
    y: 1942,
    title: { en: "The Hinge of Fate", tr: "Kaderin Dönüm Noktası" },
    intro: {
      en: "1942 opened with Axis triumphs on every front: Japan conquered Southeast Asia in a hundred days, U-boats ravaged the American coast, and German armies drove to the Volga and the Caucasus. In occupied Europe the “Final Solution” became an industrial programme of murder — some 2.7 million Jews, nearly half of all the Holocaust’s victims, were killed in this single year. Yet by December the tide had turned at Midway, El Alamein, Guadalcanal and Stalingrad.",
      tr: "1942 her cephede Mihver zaferleriyle açıldı: Japonya Güneydoğu Asya’yı yüz günde fethetti, denizaltılar Amerikan kıyılarını kasıp kavurdu, Alman orduları Volga’ya ve Kafkasya’ya dayandı. İşgal altındaki Avrupa’da “Nihai Çözüm” endüstriyel bir katliam programına dönüştü: Holokost kurbanlarının neredeyse yarısı, 2,7 milyon kadar Yahudi, yalnızca bu yıl içinde öldürüldü. Ama Aralık’a gelindiğinde Midway’de, El Alameyn’de, Guadalcanal’da ve Stalingrad’da rüzgâr dönmüştü."
    },
    months: [

      /* ───────────────────────── JANUARY 1942 ───────────────────────── */
      {
        m: 1,
        title: { en: "United Nations", tr: "Birleşmiş Milletler" },
        intro: {
          en: "Twenty-six nations bound themselves together against the Axis, while at Wannsee the machinery of genocide was coordinated, U-boats struck at America’s shores and Japan swept down the Malay Peninsula.",
          tr: "Yirmi altı ülke Mihver’e karşı birbirine bağlandı; bu sırada Wannsee’de soykırım makinesinin koordinasyonu yapıldı, denizaltılar Amerika’nın kıyılarını vurdu ve Japonya Malaya Yarımadası’nı boydan boya geçti."
        },
        events: [
          {
            d: "1",
            h: { en: "The Declaration by United Nations", tr: "Birleşmiş Milletler Beyannamesi" },
            x: {
              en: "In Washington, Roosevelt, Churchill, the Soviet ambassador Maxim Litvinov and China’s T. V. Soong signed a “Declaration by United Nations” — a name Roosevelt had coined — and 22 more governments added their signatures the next day. The 26 signatories endorsed the principles of the Atlantic Charter, pledged their full resources against the Axis and promised not to make a separate peace. On 13 January the governments-in-exile, meeting at St James’s Palace in London, declared the punishment of war crimes one of their principal war aims.",
              tr: "Washington’da Roosevelt, Churchill, Sovyet büyükelçisi Maksim Litvinov ve Çin’den T. V. Soong, adını Roosevelt’in koyduğu “Birleşmiş Milletler Beyannamesi”ni imzaladı; ertesi gün 22 hükümet daha imzasını ekledi. 26 imzacı Atlantik Bildirgesi’nin ilkelerini benimsedi, bütün kaynaklarını Mihver’e karşı seferber edeceğini ve ayrı barış yapmayacağını taahhüt etti. 13 Ocak’ta Londra’daki St James’s Sarayı’nda toplanan sürgündeki hükümetler, savaş suçlarının cezalandırılmasını başlıca savaş amaçlarından biri ilan etti."
            },
            tags: ["dip"]
          },
          {
            d: "6",
            h: { en: "Roosevelt’s production targets", tr: "Roosevelt’in üretim hedefleri" },
            x: {
              en: "In his State of the Union message Roosevelt set targets that stunned even his own advisers: 60,000 aircraft, 45,000 tanks, 20,000 anti-aircraft guns and 8 million tons of merchant shipping in 1942, and 125,000 aircraft and 75,000 tanks in 1943. Within weeks the car plants of Detroit stopped building civilian cars and turned to bombers, tanks and engines. The goals were not fully met, but by 1943 American factories were out-producing Germany, Italy and Japan combined in most categories of weapons.",
              tr: "Roosevelt yıllık Kongre mesajında kendi danışmanlarını bile şaşırtan hedefler koydu: 1942’de 60.000 uçak, 45.000 tank, 20.000 uçaksavar topu ve 8 milyon tonluk ticaret gemisi; 1943’te 125.000 uçak ve 75.000 tank. Birkaç hafta içinde Detroit’in otomobil fabrikaları sivil araç üretimini durdurup bombardıman uçağı, tank ve motor yapımına geçti. Hedeflere tam olarak ulaşılamadı; ama 1943’e gelindiğinde Amerikan fabrikaları silahların çoğu kaleminde Almanya, İtalya ve Japonya’nın toplamından fazla üretiyordu."
            },
            tags: ["sci", "home"]
          },
          {
            d: "7–8",
            h: { en: "Stalin’s general offensive: Rzhev and Leningrad", tr: "Stalin’in genel taarruzu: Rjev ve Leningrad" },
            x: {
              en: "Convinced that the Germans were beaten, Stalin ordered offensives along the entire front. From 7–8 January the Volkhov Front struck towards Lyuban to break the Leningrad blockade, and the Kalinin and Western Fronts attacked the German salient around Rzhev and Vyazma — the start of fourteen months of battles so costly that soldiers called Rzhev the “meat-grinder”; the first operation alone cost some 770,000 Soviet casualties by April. Inside Leningrad close to 100,000 people died each month that winter, and from 22 January more than half a million were evacuated across the frozen Lake Ladoga.",
              tr: "Almanların yenildiğine inanan Stalin bütün cephe boyunca taarruz emretti. 7–8 Ocak’tan itibaren Volhov Cephesi Leningrad ablukasını kırmak için Lyuban’a doğru saldırdı; Kalinin ve Batı Cepheleri de Rjev ve Vyazma çevresindeki Alman çıkıntısına yüklendi. Bu, askerlerin Rjev’e “kıyma makinesi” adını takmasına yol açacak kadar kanlı, on dört ay sürecek muharebelerin başlangıcıydı; yalnızca ilk harekât Nisan’a kadar Sovyetlere 770.000 kadar kayba mal oldu. Leningrad’ın içinde o kış her ay 100.000’e yakın insan öldü; 22 Ocak’tan itibaren yarım milyonu aşkın kişi donmuş Ladoga Gölü’nün üzerinden tahliye edildi."
            },
            tags: ["east", "home"]
          },
          {
            d: "11–31",
            h: { en: "Malaya collapses", tr: "Malaya çöküyor" },
            x: {
              en: "Kuala Lumpur fell on 11 January, the same day Japanese forces began their invasion of the Dutch East Indies at Tarakan and in Celebes; Rabaul, in New Britain, followed on 23 January. Outflanked again and again by infantry moving on bicycles and by landings behind their lines, the Commonwealth forces fell back down the peninsula; at Parit Sulong on 22 January Japanese soldiers massacred some 150 wounded Australian and Indian prisoners. On 31 January the last troops crossed the causeway to Singapore island and blew a gap in it behind them.",
              tr: "Kuala Lumpur 11 Ocak’ta düştü; aynı gün Japon kuvvetleri Tarakan’da ve Selebes’te Hollanda Doğu Hint Adaları’nın istilasına başladı, Yeni Britanya’daki Rabaul da 23 Ocak’ta onu izledi. Bisikletle ilerleyen piyadeler ve hatlarının gerisine yapılan çıkarmalarla sürekli kuşatılan Milletler Topluluğu kuvvetleri yarımada boyunca geri çekildi; 22 Ocak’ta Parit Sulong’da Japon askerleri yaralı 150 kadar Avustralyalı ve Hintli esiri katletti. 31 Ocak’ta son birlikler Singapur adasına uzanan set yolundan geçti ve arkalarından bu yolu havaya uçurdu."
            },
            tags: ["pac"]
          },
          {
            d: "13–14",
            h: { en: "Operation Drumbeat off the American coast", tr: "Amerikan kıyılarında Davul Harekâtı" },
            x: {
              en: "Five long-range U-boats opened Operation Paukenschlag (“Drumbeat”) off the east coast of the United States; on 14 January U-123 sank the tanker Norness off Long Island. With coastal cities still lit at night and no convoy system yet in place, ships silhouetted against the shore lights made easy targets, and U-boat crews called it their second “happy time”. By the summer hundreds of ships had been sunk in American waters, until convoys, air patrols and a coastal dim-out closed the hunting ground.",
              tr: "Beş uzun menzilli denizaltı ABD’nin doğu kıyısı açıklarında Paukenschlag (“Davul Vuruşu”) Harekâtı’nı başlattı; 14 Ocak’ta U-123 Long Island açıklarında Norness tankerini batırdı. Kıyı şehirlerinin ışıkları geceleri hâlâ yanarken ve henüz bir konvoy sistemi yokken, kıyı ışıklarının önünde siluetleri beliren gemiler kolay hedeflerdi; denizaltıcılar bu döneme ikinci “mutlu zamanları” dedi. Yaz gelene kadar Amerikan sularında yüzlerce gemi batırıldı; ancak konvoylar, hava devriyeleri ve kıyı ışıklarının karartılması bu av sahasını kapattı."
            },
            tags: ["sea"]
          },
          {
            d: "14",
            h: { en: "Bread rationing in Türkiye", tr: "Türkiye’de ekmek karnesi" },
            x: {
              en: "Faced with poor harvests, an army kept on a war footing and widespread hoarding, Türkiye introduced bread rationing: from 14 January in Istanbul, and then in other cities, bread was sold only against ration cards — half a loaf (375 grams) a day for an adult, a full loaf for heavy labourers and a quarter-loaf for small children. Though neutral, Türkiye felt the war in queues, black markets and soaring prices, and the ration card would remain until 1946. Inflation and the state’s hunger for revenue would soon lead to the Capital Tax.",
              tr: "Kötü hasatlar, savaşa hazır tutulan bir ordu ve yaygın karaborsacılık karşısında Türkiye ekmeği karneye bağladı: 14 Ocak’tan itibaren İstanbul’da, ardından başka şehirlerde ekmek yalnızca karneyle satıldı; yetişkinlere günde yarım ekmek (375 gram), ağır işçilere bir ekmek, küçük çocuklara çeyrek ekmek. Tarafsız olsa da Türkiye savaşı kuyruklarda, karaborsada ve fırlayan fiyatlarda hissetti; ekmek karnesi 1946’ya kadar sürecekti. Enflasyon ve devletin gelir ihtiyacı kısa süre sonra Varlık Vergisi’ne yol açacaktı."
            },
            tags: ["tr", "home"]
          },
          {
            d: "20",
            h: { en: "The Wannsee Conference", tr: "Wannsee Konferansı" },
            x: {
              en: "In a lakeside villa at Wannsee in Berlin, Reinhard Heydrich chaired a meeting of fifteen senior officials of the SS, the Nazi Party and the state ministries to coordinate the “Final Solution of the Jewish Question”. The minutes, drafted in euphemisms by Adolf Eichmann, listed some 11 million Jews in Europe — including those of Britain, Switzerland, Spain and the European part of Türkiye — to be “evacuated to the East”, worked to death or otherwise “treated accordingly”. The meeting, which lasted about ninety minutes, did not decide on genocide, which was already under way; it secured the bureaucracy’s cooperation in extending it to the whole continent.",
              tr: "Berlin’in Wannsee semtindeki göl kıyısı bir köşkte Reinhard Heydrich, “Yahudi Sorununun Nihai Çözümü”nü koordine etmek üzere SS’in, Nazi Partisi’nin ve bakanlıkların on beş üst düzey yöneticisinden oluşan bir toplantıya başkanlık etti. Adolf Eichmann’ın örtmeceli bir dille kaleme aldığı tutanak, Avrupa’da —Britanya, İsviçre, İspanya ve Türkiye’nin Avrupa kısmı dahil— “Doğu’ya tahliye edilecek”, çalıştırılarak öldürülecek ya da başka biçimde “gereği gibi muamele görecek” yaklaşık 11 milyon Yahudi sayıyordu. Doksan dakika kadar süren toplantı soykırıma karar vermedi, çünkü soykırım zaten sürüyordu; bürokrasinin onu bütün kıtaya yaymak için işbirliğini güvenceye aldı."
            },
            tags: ["hol", "dip"]
          },
          {
            d: "21–29",
            h: { en: "Rommel strikes back", tr: "Rommel karşı saldırıda" },
            x: {
              en: "Barely two weeks after completing his retreat to El Agheila, Rommel attacked again on 21 January with fresh tanks landed at Tripoli. The inexperienced British 1st Armoured Division was mauled, Benghazi fell on 28–29 January, and by early February the Eighth Army had fallen back to a line at Gazala, west of Tobruk. The pendulum of the desert war had swung once more.",
              tr: "El Agheila’ya çekilmesini tamamlamasının üzerinden daha iki hafta geçmişti ki Rommel, Trablus’a yeni çıkarılmış tanklarla 21 Ocak’ta yeniden saldırdı. Deneyimsiz İngiliz 1. Zırhlı Tümeni ağır darbe aldı, Bingazi 28–29 Ocak’ta düştü ve Şubat başına gelindiğinde 8. Ordu, Tobruk’un batısındaki Gazala hattına çekilmişti. Çöl savaşının sarkacı bir kez daha yön değiştirmişti."
            },
            tags: ["med"]
          }
        ]
      },

      /* ───────────────────────── FEBRUARY 1942 ───────────────────────── */
      {
        m: 2,
        title: { en: "The Fall of Singapore", tr: "Singapur’un Düşüşü" },
        intro: {
          en: "Singapore surrendered in the greatest capitulation in British history, Darwin burned, Japanese Americans were ordered from their homes — and off Istanbul the refugee ship Struma was sunk with almost everyone aboard.",
          tr: "Singapur, İngiliz tarihinin en büyük teslimiyetiyle düştü, Darwin yandı, Japon kökenli Amerikalılar evlerinden çıkarıldı; İstanbul açıklarında ise mülteci gemisi Struma neredeyse bütün yolcularıyla birlikte batırıldı."
        },
        events: [
          {
            d: "8",
            h: { en: "Speer takes over German armaments", tr: "Speer Alman silah üretiminin başına geçiyor" },
            x: {
              en: "When Armaments Minister Fritz Todt was killed in a plane crash after leaving Hitler’s headquarters, Hitler appointed his favourite architect, Albert Speer, in his place. Speer centralised production through industrial committees, standardised designs and drew on the millions of forced labourers and prisoners the regime was bringing into the Reich. German arms output roughly tripled between early 1942 and mid-1944 — a “miracle” Speer later claimed as his own, though historians such as Adam Tooze show that it rested largely on reforms already under way and on slave labour.",
              tr: "Silahlanma Bakanı Fritz Todt Hitler’in karargâhından ayrıldıktan sonra bir uçak kazasında ölünce Hitler, gözde mimarı Albert Speer’i onun yerine atadı. Speer üretimi sanayi komiteleri aracılığıyla merkezileştirdi, tasarımları standartlaştırdı ve rejimin Reich’a getirdiği milyonlarca zorla çalıştırılan işçiye ve tutukluya dayandı. Almanya’nın silah üretimi 1942 başı ile 1944 ortası arasında aşağı yukarı üç katına çıktı; Speer sonradan bu “mucize”yi kendine mal etti, ama Adam Tooze gibi tarihçiler bunun büyük ölçüde zaten başlamış reformlara ve köle emeğine dayandığını gösteriyor."
            },
            tags: ["sci", "home"]
          },
          {
            d: "11–13",
            h: { en: "The Channel Dash — and the radar war", tr: "Manş’tan kaçış ve radar savaşı" },
            x: {
              en: "Breaking out of Brest on the night of 11 February, the battleships Scharnhorst and Gneisenau and the cruiser Prinz Eugen raced up the English Channel in daylight, shielded by fighters and by the jamming of British coastal radar. British reactions were slow and piecemeal: all six Swordfish of Lieutenant-Commander Eugene Esmonde’s torpedo attack were shot down, and he was awarded a posthumous Victoria Cross. The ships reached Germany on 13 February, damaged by mines, amid a storm of indignation in the British press. The radar war was now in the open: on the night of 27–28 February British paratroopers raided Bruneval on the French coast and carried off the key parts of a German Würzburg radar.",
              tr: "11 Şubat gecesi Brest’ten çıkan Scharnhorst ve Gneisenau zırhlıları ile Prinz Eugen kruvazörü, avcı uçaklarının ve İngiliz kıyı radarlarını karıştıran elektronik yayınların koruması altında güpegündüz Manş Denizi’ni boydan boya geçti. İngilizlerin tepkisi yavaş ve dağınıktı: Binbaşı Eugene Esmonde’un torpido saldırısındaki altı Swordfish’in hepsi düşürüldü, kendisine ölümünden sonra Victoria Haçı verildi. Mayınlarla hasar görmüş gemiler 13 Şubat’ta Almanya’ya ulaştı; İngiliz basınında büyük bir öfke fırtınası koptu. Radar savaşı artık açıktan veriliyordu: 27–28 Şubat gecesi İngiliz paraşütçüler Fransa kıyısındaki Bruneval’e baskın düzenleyip bir Alman Würzburg radarının kilit parçalarını alıp götürdü."
            },
            tags: ["sea", "air", "sci"]
          },
          {
            d: "15",
            h: { en: "Singapore surrenders", tr: "Singapur teslim oluyor" },
            x: {
              en: "Japanese troops crossed the Johore Strait on the night of 8–9 February; with the city’s water supply failing and civilians dying under bombardment, General Arthur Percival surrendered at the Ford factory at Bukit Timah on 15 February. Some 80,000 British, Indian and Australian soldiers went into captivity — about 130,000 in the whole Malayan campaign — to an attacking force of some 30,000–35,000 men; Churchill later called it the worst disaster and largest capitulation in British history. In the Sook Ching “purge” that followed, the Japanese massacred tens of thousands of Chinese civilians — estimates range from about 25,000 to 50,000.",
              tr: "Japon birlikleri 8–9 Şubat gecesi Johor Boğazı’nı geçti; şehrin su şebekesi çökerken ve siviller bombardıman altında ölürken General Arthur Percival 15 Şubat’ta Bukit Timah’taki Ford fabrikasında teslim oldu. 80.000 kadar İngiliz, Hintli ve Avustralyalı asker —bütün Malaya seferinde yaklaşık 130.000 kişi— 30.000–35.000 kişilik bir saldırı kuvvetine esir düştü; Churchill bunu sonradan İngiliz tarihinin en büyük felaketi ve en büyük teslimiyeti diye nitelendirdi. Ardından gelen Sook Ching “temizliği”nde Japonlar on binlerce Çinli sivili katletti; tahminler 25.000 ile 50.000 arasında değişiyor."
            },
            tags: ["pac"]
          },
          {
            d: "19",
            h: { en: "Darwin bombed", tr: "Darwin bombalanıyor" },
            x: {
              en: "Four days after Singapore fell, 188 aircraft from four of the carriers that had struck Pearl Harbor, followed by land-based bombers, attacked Darwin in two raids — the heaviest ever mounted against Australia. Eight ships were sunk in the harbour, the town and airfield were wrecked, and around 240 people were killed. Northern Australia would be bombed some hundred times over the next two years, and Canberra insisted on bringing its divisions home from the Middle East.",
              tr: "Singapur’un düşüşünden dört gün sonra, Pearl Harbor’a saldıran uçak gemilerinden dördünden kalkan 188 uçak ve ardından karadan kalkan bombardıman uçakları Darwin’e iki saldırı düzenledi: Avustralya’ya karşı yapılmış en ağır saldırıydı bu. Limanda sekiz gemi batırıldı, kasaba ve havaalanı harap oldu, 240 kadar kişi öldü. Kuzey Avustralya sonraki iki yılda yüz kadar kez bombalanacaktı; Canberra hükümeti de tümenlerinin Orta Doğu’dan geri getirilmesinde ısrar etti."
            },
            tags: ["pac", "air"]
          },
          {
            d: "19",
            h: { en: "Executive Order 9066", tr: "9066 Sayılı Başkanlık Kararnamesi" },
            x: {
              en: "Amid wartime fear and long-standing racial prejudice on the West Coast, Roosevelt signed Executive Order 9066, authorising the army to designate military areas from which “any or all persons” could be excluded. Some 120,000 people of Japanese ancestry — two-thirds of them American citizens — were forced from their homes and held, most of them in ten remote camps, many for the rest of the war. In 1988 the United States formally apologised and paid compensation to the survivors.",
              tr: "Savaşın yarattığı korku ve Batı Kıyısı’nda köklü ırkçı önyargılar ortamında Roosevelt, orduya “herhangi bir kişinin ya da herkesin” dışlanabileceği askerî bölgeler belirleme yetkisi veren 9066 sayılı kararnameyi imzaladı. Üçte ikisi ABD vatandaşı olan 120.000 kadar Japon kökenli insan evlerinden çıkarılarak çoğu ıssız yerlerdeki on kampta tutuldu; pek çoğu savaşın sonuna kadar orada kaldı. ABD 1988’de resmen özür diledi ve hayatta kalanlara tazminat ödedi."
            },
            tags: ["home"]
          },
          {
            d: "24",
            h: { en: "The Struma disaster", tr: "Struma faciası" },
            x: {
              en: "The Struma, a decrepit former Danube cattle boat crammed with Jewish refugees from Romania, had reached Istanbul with a failed engine on 15 December 1941. For ten weeks its passengers were held aboard: Britain refused them entry certificates for Palestine, and Türkiye, unwilling to shelter refugees whom Britain would not admit, let only a handful ashore. On 23 February Turkish police towed the engineless ship out into the Black Sea, and at dawn on 24 February a Soviet submarine torpedoed it off Şile; about 781 refugees — earlier counts said 768 — and 10 crew died, and 19-year-old David Stoliar was the sole survivor.",
              tr: "Romanya’dan kaçan Yahudi mültecilerle tıka basa dolu, eskiden Tuna’da hayvan taşımış köhne bir tekne olan Struma, 15 Aralık 1941’de motoru arızalı hâlde İstanbul’a ulaşmıştı. Yolcular on hafta boyunca gemide tutuldu: Britanya onlara Filistin’e giriş belgesi vermeyi reddetti; Britanya’nın kabul etmediği mültecilere sığınak olmak istemeyen Türkiye de ancak bir avuç kişinin karaya çıkmasına izin verdi. 23 Şubat’ta Türk polisi motorsuz gemiyi yedekte Karadeniz’e çıkardı; 24 Şubat şafağında bir Sovyet denizaltısı onu Şile açıklarında torpilledi. 781 kadar mülteci —eski sayımlara göre 768— ve 10 mürettebat öldü; 19 yaşındaki David Stoliar tek kurtulan oldu."
            },
            tags: ["tr", "hol"]
          },
          {
            d: "24",
            h: { en: "A bomb for Papen in Ankara", tr: "Ankara’da Papen’e suikast girişimi" },
            x: {
              en: "The same morning in Ankara, a bomb exploded on Atatürk Boulevard a few paces behind Ambassador Franz von Papen and his wife as they walked to the German embassy; the bomber was blown to pieces, and the Papens escaped with bruises. Turkish police traced the plot to Soviet intelligence: two employees of the Soviet mission were tried in Ankara alongside local accomplices and sentenced to long prison terms. The affair poisoned Turkish–Soviet relations and showed how neutral Ankara had become a battlefield of spies.",
              tr: "Aynı sabah Ankara’da, Büyükelçi Franz von Papen ve eşi Alman büyükelçiliğine yürürken Atatürk Bulvarı’nda birkaç adım arkalarında bir bomba patladı; bombacı paramparça oldu, Papen çifti ise hafif yaralarla kurtuldu. Türk polisi komplonun izini Sovyet istihbaratına kadar sürdü: Sovyet temsilciliğinin iki çalışanı yerli suç ortaklarıyla birlikte Ankara’da yargılandı ve uzun hapis cezalarına çarptırıldı. Olay Türk–Sovyet ilişkilerini zehirledi ve tarafsız Ankara’nın nasıl bir casuslar savaş alanına dönüştüğünü gösterdi."
            },
            tags: ["tr", "dip"]
          },
          {
            d: "27",
            h: { en: "The Battle of the Java Sea", tr: "Cava Denizi Muharebesi" },
            x: {
              en: "Rear Admiral Karel Doorman’s mixed American, British, Dutch and Australian squadron sailed to stop the Japanese invasion convoy bound for Java. Japanese cruisers and destroyers, armed with superior long-range torpedoes, sank the Dutch cruisers De Ruyter and Java and three destroyers, and Doorman went down with his flagship; over the next two days the survivors, including USS Houston, HMAS Perth and HMS Exeter, were hunted down. The Allied fleet in the Far East had ceased to exist, and on 1 March the Japanese landed on Java.",
              tr: "Tuğamiral Karel Doorman’ın Amerikan, İngiliz, Hollanda ve Avustralya gemilerinden oluşan karma filosu, Cava’ya giden Japon çıkarma konvoyunu durdurmak için denize açıldı. Üstün uzun menzilli torpidolarla donanmış Japon kruvazörleri ve muhripleri Hollanda kruvazörleri De Ruyter ile Java’yı ve üç muhribi batırdı; Doorman amiral gemisiyle birlikte battı. Sonraki iki gün içinde aralarında USS Houston, HMAS Perth ve HMS Exeter’in de bulunduğu sağ kalan gemiler tek tek avlandı. Uzak Doğu’daki Müttefik filosu artık yoktu; 1 Mart’ta Japonlar Cava’ya çıktı."
            },
            tags: ["sea", "pac"]
          }
        ]
      },

      /* ───────────────────────── MARCH 1942 ───────────────────────── */
      {
        m: 3,
        title: { en: "The Tide of Conquest", tr: "Fetih Dalgası" },
        intro: {
          en: "Java and Rangoon fell, MacArthur left the Philippines, and Bełżec began its work — while Britain struck back with a daring raid on Saint-Nazaire and fire over Lübeck.",
          tr: "Cava ve Rangun düştü, MacArthur Filipinler’i terk etti, Bełżec işlemeye başladı; Britanya ise Saint-Nazaire’e cüretkâr bir baskınla ve Lübeck’i ateşe veren bir bombardımanla karşılık verdi."
        },
        events: [
          {
            d: "1–9",
            h: { en: "Java and Rangoon fall", tr: "Cava ve Rangun düşüyor" },
            x: {
              en: "Japanese troops landed on Java on 1 March, and on 8 March the Dutch command capitulated: the oil of the Indies — the prize for which Japan had gone to war — was in Japanese hands, and some 100,000 European civilians were soon interned in camps. The same day Japanese troops entered Rangoon, abandoned by the British, whose new commander in Burma, General Harold Alexander, had narrowly escaped encirclement north of the city. The loss of Rangoon closed the port through which supplies had reached China along the Burma Road.",
              tr: "Japon birlikleri 1 Mart’ta Cava’ya çıktı ve 8 Mart’ta Hollanda komutanlığı teslim oldu: Japonya’nın uğruna savaşa girdiği ödül, Hint Adaları’nın petrolü artık Japonların elindeydi; 100.000 kadar Avrupalı sivil çok geçmeden kamplara kapatıldı. Aynı gün Japon birlikleri İngilizlerin terk ettiği Rangun’a girdi; İngilizlerin Birmanya’daki yeni komutanı General Harold Alexander şehrin kuzeyinde kuşatılmaktan kıl payı kurtulmuştu. Rangun’un kaybıyla, Birmanya Yolu üzerinden Çin’e malzeme ulaştıran liman da kapanmış oldu."
            },
            tags: ["pac", "asia"]
          },
          {
            d: "11–20",
            h: { en: "MacArthur: “I shall return”", tr: "MacArthur: “Geri döneceğim”" },
            x: {
              en: "Ordered by Roosevelt to leave the besieged Philippines, General Douglas MacArthur slipped away from Corregidor by PT boat on the night of 11 March with his family and staff, then flew on to Australia. On 20 March, at Terowie railway station in South Australia, he told reporters that the President had ordered him to break through the Japanese lines: “I came through and I shall return.” Left behind, some 80,000 American and Filipino troops on Bataan, starving on half rations and riddled with malaria, fought on.",
              tr: "Roosevelt’ten kuşatma altındaki Filipinler’i terk etme emri alan General Douglas MacArthur, 11 Mart gecesi ailesi ve kurmaylarıyla birlikte bir torpido botuyla Corregidor’dan gizlice ayrıldı, oradan uçakla Avustralya’ya geçti. 20 Mart’ta Güney Avustralya’daki Terowie tren istasyonunda gazetecilere Başkan’ın kendisine Japon hatlarını yarıp geçme emri verdiğini anlattı: “Yarıp geçtim ve geri döneceğim.” Geride kalan ve yarım tayınla açlık çeken, sıtmadan kırılan 80.000 kadar Amerikalı ve Filipinli asker Bataan’da çarpışmayı sürdürdü."
            },
            tags: ["pac"]
          },
          {
            d: "17",
            h: { en: "Bełżec: Operation Reinhard begins", tr: "Bełżec: Reinhard Harekâtı başlıyor" },
            x: {
              en: "The SS began gassing Jews at Bełżec, the first of three camps built for Operation Reinhard — the murder of the Jews of the General Government; the first transports came from the Lublin ghetto and from Lviv. Victims were told they had reached a transit camp, forced to undress and driven into gas chambers fed with engine exhaust; within four weeks some 30,000 of Lublin’s 37,000 Jews had been murdered. By the end of 1942 at least 434,508 people had been killed at Bełżec, according to an SS report intercepted by British intelligence; only a handful of prisoners survived the camp.",
              tr: "SS, Genel Valilik Yahudilerinin katledilmesi demek olan Reinhard Harekâtı için kurulan üç kampın ilki Bełżec’te Yahudileri gazla öldürmeye başladı; ilk trenler Lublin gettosundan ve Lviv’den geldi. Kurbanlara bir transit kampa geldikleri söyleniyor, soyunmaya zorlanıyor ve motor egzozuyla beslenen gaz odalarına sürülüyordu; dört hafta içinde Lublin’in 37.000 Yahudisinden 30.000 kadarı katledilmişti. İngiliz istihbaratının ele geçirdiği bir SS raporuna göre 1942 sonuna kadar Bełżec’te en az 434.508 kişi öldürüldü; kamptan sağ çıkan mahkûmlar bir elin parmaklarını geçmez."
            },
            tags: ["hol"]
          },
          {
            d: "22",
            h: { en: "Malta under siege: the Second Battle of Sirte", tr: "Kuşatma altında Malta: İkinci Sirte Muharebesi" },
            x: {
              en: "With the Luftwaffe back in Sicily, Malta endured its worst ordeal: through March and April the island was bombed almost daily, its docks and airfields cratered, its people living in rock shelters on dwindling rations. On 22 March, in the Second Battle of Sirte, Rear Admiral Philip Vian’s cruisers and destroyers used smoke and torpedo attacks to hold off an Italian fleet led by the battleship Littorio. But the convoy’s merchant ships were bombed at sea and in harbour, and only a fraction of their cargo was ever landed.",
              tr: "Luftwaffe’nin Sicilya’ya dönmesiyle Malta en ağır sınavını yaşadı: Mart ve Nisan boyunca ada neredeyse her gün bombalandı; rıhtımları ve havaalanları kraterlerle doldu, halkı gittikçe azalan tayınlarla kaya sığınaklarında yaşadı. 22 Mart’taki İkinci Sirte Muharebesi’nde Tuğamiral Philip Vian’ın kruvazörleri ve muhripleri sis perdesi ve torpido saldırılarıyla Littorio zırhlısının önderliğindeki bir İtalyan filosunu uzak tuttu. Ama konvoyun ticaret gemileri denizde ve limanda bombalandı; yüklerinin ancak küçük bir kısmı karaya çıkarılabildi."
            },
            tags: ["med", "sea", "air"]
          },
          {
            d: "22",
            h: { en: "The Cripps mission to India", tr: "Cripps’in Hindistan misyonu" },
            x: {
              en: "With Japanese armies on the borders of India, the War Cabinet sent Sir Stafford Cripps, who reached India on 22 March, with an offer of full dominion status after the war — including the right of provinces to stay out — in return for Indian cooperation now. The Congress leaders, who demanded real power over the government and defence at once, rejected it in April, as did the Muslim League for its own reasons. The failure set the stage for Gandhi’s “Quit India” campaign that summer.",
              tr: "Japon orduları Hindistan sınırlarına dayanmışken Savaş Kabinesi, savaştan sonra —eyaletlerin dışarıda kalma hakkı da dahil— tam dominyon statüsü karşılığında bugünden Hint işbirliğini isteyen bir teklifle Sir Stafford Cripps’i gönderdi; Cripps 22 Mart’ta Hindistan’a vardı. Hükümet ve savunma üzerinde hemen gerçek yetki isteyen Kongre liderleri teklifi Nisan’da reddetti; Müslüman Birliği de kendi gerekçeleriyle reddetti. Bu başarısızlık, o yaz Gandi’nin “Hindistan’ı Terk Edin” kampanyasının zeminini hazırladı."
            },
            tags: ["asia", "dip"]
          },
          {
            d: "26–27",
            h: { en: "The first transports to Auschwitz", tr: "Auschwitz’e ilk sürgün trenleri" },
            x: {
              en: "On 26 March a train carrying 999 young Jewish women from Poprad in Slovakia arrived at Auschwitz — the first transport organised by Eichmann’s office as part of the “Final Solution”; the next day the first deportation train left France for Auschwitz with 1,112 Jewish men. That same month, in a converted farmhouse at Birkenau known as “Bunker 1”, the SS had begun to kill people with Zyklon B. Slovakia’s clerical-fascist government paid Germany 500 Reichsmarks for every Jew deported.",
              tr: "26 Mart’ta Slovakya’nın Poprad kentinden 999 genç Yahudi kadını taşıyan bir tren Auschwitz’e ulaştı: Eichmann’ın dairesinin “Nihai Çözüm” kapsamında düzenlediği ilk sürgündü bu; ertesi gün Fransa’dan Auschwitz’e 1.112 Yahudi erkeği taşıyan ilk sürgün treni yola çıktı. Aynı ay Birkenau’da “Bunker 1” diye bilinen, gaz odasına çevrilmiş bir çiftlik evinde SS insanları Zyklon B ile öldürmeye başlamıştı. Slovakya’nın ruhban-faşist hükümeti sürülen her Yahudi için Almanya’ya 500 Reichsmark ödedi."
            },
            tags: ["hol"]
          },
          {
            d: "28",
            h: { en: "The raid on Saint-Nazaire", tr: "Saint-Nazaire baskını" },
            x: {
              en: "In the early hours the old destroyer HMS Campbeltown, disguised as a German torpedo boat and packed with explosives, rammed the gate of the great Normandie dry dock at Saint-Nazaire — the only dock on the Atlantic coast able to take the battleship Tirpitz. Commandos stormed ashore to wreck the dock machinery; of some 600 raiders, 169 were killed and more than 200 captured. Late that morning the delayed charges in Campbeltown exploded, killing many of the Germans who had gone aboard, and the dock was out of action for the rest of the war; five Victoria Crosses were awarded.",
              tr: "Sabaha karşı Alman torpido botu kılığına sokulmuş ve patlayıcıyla doldurulmuş eski muhrip HMS Campbeltown, Saint-Nazaire’deki büyük Normandie kuru havuzunun kapısına bindirdi: Atlantik kıyısında Tirpitz zırhlısını alabilecek tek havuzdu burası. Komandolar havuzun makinelerini tahrip etmek için karaya hücum etti; 600 kadar baskıncıdan 169’u öldü, 200’ü aşkını esir düştü. O sabahın ilerleyen saatlerinde Campbeltown’daki gecikmeli patlayıcılar infilak ederek gemiye çıkmış Almanların birçoğunu öldürdü; havuz savaşın sonuna kadar kullanılamadı. Beş Victoria Haçı verildi."
            },
            tags: ["sea", "west"]
          },
          {
            d: "28–29",
            h: { en: "Lübeck burns: the area offensive begins", tr: "Lübeck yanıyor: bölge bombardımanı başlıyor" },
            x: {
              en: "The Area Bombing Directive of 14 February had made the morale of the German civilian population, above all the industrial workers, the primary target, and on 22 February Arthur Harris took over Bomber Command. On the night of 28–29 March his bombers attacked the old Hanseatic city of Lübeck with a high proportion of incendiaries; its largely timber-built medieval centre burned, and more than 300 people were killed. Hitler ordered reprisals against historic English towns — the so-called Baedeker raids on Exeter, Bath, Norwich and York followed in April and May.",
              tr: "14 Şubat tarihli Bölge Bombardımanı Direktifi, başta sanayi işçileri olmak üzere Alman sivil halkının moralini birincil hedef yapmıştı; 22 Şubat’ta da Arthur Harris Bombardıman Komutanlığı’nın başına geçti. 28–29 Mart gecesi Harris’in uçakları eski Hansa şehri Lübeck’i yüksek oranda yangın bombasıyla vurdu; büyük kısmı ahşap olan Orta Çağ merkezi yandı ve 300’ü aşkın kişi öldü. Hitler tarihî İngiliz şehirlerine misilleme emretti: Nisan ve Mayıs’ta Exeter, Bath, Norwich ve York’a yönelik “Baedeker saldırıları” geldi."
            },
            tags: ["air"]
          }
        ]
      },

      /* ───────────────────────── APRIL 1942 ───────────────────────── */
      {
        m: 4,
        title: { en: "Bataan and Tokyo", tr: "Bataan ve Tokyo" },
        intro: {
          en: "The defenders of Bataan surrendered and were driven on a death march, Malta received the George Cross, Japan’s carriers raided Ceylon — and sixteen American bombers brought the war to Tokyo.",
          tr: "Bataan’ın savunucuları teslim olup bir ölüm yürüyüşüne sürüldü, Malta George Haçı’nı aldı, Japon uçak gemileri Seylan’a baskın yaptı; on altı Amerikan bombardıman uçağı ise savaşı Tokyo’ya taşıdı."
        },
        events: [
          {
            d: "5–9",
            h: { en: "Japanese carriers in the Indian Ocean", tr: "Hint Okyanusu’nda Japon uçak gemileri" },
            x: {
              en: "Admiral Nagumo’s carrier force, fresh from Pearl Harbor and Darwin, swept into the Indian Ocean. On Easter Sunday, 5 April, its aircraft attacked Colombo and sank the British heavy cruisers Dorsetshire and Cornwall at sea; on 9 April they struck Trincomalee and sank the small carrier Hermes, while a separate force sank more than 20 merchant ships in the Bay of Bengal. The British Eastern Fleet withdrew to East Africa, but Japan did not follow up: the raid marked the western high-water mark of its naval power.",
              tr: "Pearl Harbor ve Darwin’den yeni dönmüş olan Amiral Nagumo’nun uçak gemisi kuvveti Hint Okyanusu’na daldı. 5 Nisan Paskalya Pazarı’nda uçakları Kolombo’ya saldırdı ve İngiliz ağır kruvazörleri Dorsetshire ile Cornwall’u açık denizde batırdı; 9 Nisan’da Trincomalee’yi vurup küçük uçak gemisi Hermes’i batırdılar; ayrı bir kuvvet de Bengal Körfezi’nde 20’yi aşkın ticaret gemisini batırdı. İngiliz Doğu Filosu Doğu Afrika’ya çekildi; ama Japonya bunun ardını getirmedi: baskın, Japon deniz gücünün batıda ulaştığı en uç noktaydı."
            },
            tags: ["sea", "asia"]
          },
          {
            d: "6",
            h: { en: "Hunger reaches the Reich: rations cut", tr: "Açlık Reich’a ulaşıyor: tayınlar kısılıyor" },
            x: {
              en: "From 6 April German civilians suffered the first major cuts in their food rations: bread, meat and fat allowances were reduced, a shock that the secret morale reports of the SS security service recorded with alarm. To feed the Reich, the regime squeezed occupied Europe harder still — above all Poland and the occupied Soviet territories, where its planners had long accepted that millions would starve. In Britain soap had been rationed since February, and in the United States sugar rationing began in May with the first ration books.",
              tr: "6 Nisan’dan itibaren Alman sivil halkı gıda tayınlarında ilk büyük kesintilerle karşılaştı: ekmek, et ve yağ payları azaltıldı; SS güvenlik servisinin gizli moral raporları bu sarsıntıyı kaygıyla kaydetti. Reich’ı doyurmak için rejim işgal altındaki Avrupa’yı daha da sıktı; başta, planlamacılarının milyonlarca insanın açlıktan öleceğini çoktan kabullendiği Polonya ve işgal altındaki Sovyet toprakları olmak üzere. Britanya’da sabun Şubat’tan beri karneyle veriliyordu; ABD’de ise Mayıs’ta ilk karne defterleriyle şeker tayını başladı."
            },
            tags: ["home"]
          },
          {
            d: "9",
            h: { en: "Bataan surrenders: the Death March", tr: "Bataan teslim oluyor: Ölüm Yürüyüşü" },
            x: {
              en: "Major General Edward King surrendered the starving, malaria-ridden defenders of Bataan — some 76,000 American and Filipino soldiers, the largest surrender in American military history. On the march of roughly 100 kilometres to Camp O’Donnell, prisoners were beaten, denied water, and bayoneted or shot when they fell behind; between 500 and 650 Americans and an estimated 5,000–18,000 Filipinos died. Thousands more perished in the camp in the weeks that followed.",
              tr: "Tümgeneral Edward King, açlıktan kırılan ve sıtmayla boğuşan Bataan savunucularını —76.000 kadar Amerikalı ve Filipinli askeri— teslim etti: ABD askerlik tarihinin en büyük teslimiyetiydi bu. Camp O’Donnell’e kadar yaklaşık 100 kilometrelik yürüyüşte esirler dövüldü, susuz bırakıldı, geride kalanlar süngülendi ya da vuruldu; 500 ila 650 Amerikalı ve tahminen 5.000–18.000 Filipinli öldü. Sonraki haftalarda kampta binlercesi daha hayatını kaybetti."
            },
            tags: ["pac"]
          },
          {
            d: "15",
            h: { en: "The George Cross for Malta", tr: "Malta’ya George Haçı" },
            x: {
              en: "King George VI awarded Britain’s highest civilian decoration for gallantry to an entire island: “To honour her brave people I award the George Cross to the Island Fortress of Malta to bear witness to a heroism and devotion that will long be famous in history.” That month the Axis dropped some 6,700 tons of bombs on Malta, and most of the 47 Spitfires flown in from the US carrier Wasp on 20 April were destroyed within days. Relief came only with the Pedestal convoy in August and the Allied advance in North Africa that autumn.",
              tr: "Kral VI. George, Britanya’nın sivillere verilen en yüksek cesaret nişanını bütün bir adaya verdi: “Cesur halkını onurlandırmak için, tarihte uzun süre anılacak bir kahramanlığın ve bağlılığın tanığı olsun diye George Haçı’nı Malta Kale Adası’na veriyorum.” O ay Mihver, Malta’ya 6.700 ton kadar bomba yağdırdı; 20 Nisan’da ABD uçak gemisi Wasp’tan uçurulan 47 Spitfire’ın çoğu birkaç gün içinde yok edildi. Rahatlama ancak Ağustos’taki Pedestal konvoyu ve o sonbahar Kuzey Afrika’daki Müttefik ilerleyişiyle geldi."
            },
            tags: ["med", "air"]
          },
          {
            d: "18",
            h: { en: "The Doolittle raid", tr: "Doolittle baskını" },
            x: {
              en: "Sixteen B-25 bombers under Lieutenant Colonel James Doolittle took off from the carrier Hornet some 1,200 kilometres from Japan and bombed Tokyo, Yokohama, Nagoya and Kobe; about 50 Japanese were killed. The damage was slight, most crews crash-landed in China or bailed out, and of eight airmen captured three were executed. But the shock helped win support for Yamamoto’s plan to seize Midway — and in revenge the Japanese army ravaged the Chinese provinces of Zhejiang and Jiangxi, where the raiders had come down, killing an estimated 250,000 civilians.",
              tr: "Yarbay James Doolittle komutasındaki on altı B-25 bombardıman uçağı Japonya’dan 1.200 kilometre kadar uzakta Hornet uçak gemisinden havalanarak Tokyo’yu, Yokohama’yı, Nagoya’yı ve Kobe’yi bombaladı; 50 kadar Japon öldü. Hasar önemsizdi; mürettebatın çoğu Çin’e zorunlu iniş yaptı ya da paraşütle atladı, esir düşen sekiz havacıdan üçü idam edildi. Ama yaşanan şok, Yamamoto’nun Midway’i ele geçirme planına destek kazandırdı; intikam için Japon ordusu, baskıncıların indiği Çin’in Zhejiang ve Jiangxi eyaletlerini kasıp kavurdu ve tahminen 250.000 sivili öldürdü."
            },
            tags: ["pac", "air", "asia"]
          },
          {
            d: "18",
            h: { en: "Laval returns to power in Vichy", tr: "Laval Vichy’de yeniden iktidarda" },
            x: {
              en: "Under German pressure, Marshal Pétain recalled Pierre Laval as head of the Vichy government. Laval made collaboration a policy: in June he declared on the radio that he wished for a German victory, because without it Bolshevism would establish itself everywhere, and he offered French workers for German factories in exchange for the release of prisoners of war — one prisoner for every three workers. His government would place the French police at the service of the deportations that began that summer.",
              tr: "Alman baskısı altındaki Mareşal Pétain, Pierre Laval’i yeniden Vichy hükümetinin başına getirdi. Laval işbirliğini bir politika hâline getirdi: Haziran’da radyoda Almanya’nın zaferini dilediğini, çünkü onsuz Bolşevizmin her yere yerleşeceğini söyledi ve savaş esirlerinin serbest bırakılması karşılığında Alman fabrikalarına Fransız işçi —her üç işçiye bir esir— teklif etti. Hükümeti, o yaz başlayacak sürgünlerde Fransız polisini Almanların hizmetine verecekti."
            },
            tags: ["dip", "west"]
          },
          {
            d: "26",
            h: { en: "Hitler becomes “Supreme Judge”", tr: "Hitler “Yüce Yargıç” oluyor" },
            x: {
              en: "At what proved to be the Reichstag’s last session, the deputies acclaimed a resolution making Hitler “Supreme Judge” of the German people, free to dismiss any official, judge or officer without regard to existing law or procedure. Hitler had complained of lenient courts and of failures during the winter crisis in the East. The last formal restraint of law on his power was gone.",
              tr: "Reichstag’ın son oturumu olduğu anlaşılacak toplantıda milletvekilleri, Hitler’i Alman halkının “Yüce Yargıcı” yapan ve ona hiçbir yasa ya da usule bağlı kalmadan her memuru, yargıcı ve subayı görevden alma yetkisi veren bir kararı alkışlarla kabul etti. Hitler yumuşak mahkemelerden ve Doğu’daki kış krizi sırasındaki başarısızlıklardan yakınıyordu. İktidarı üzerindeki son biçimsel hukuk sınırı da kalkmıştı."
            },
            tags: ["dip", "home"]
          },
          {
            d: "29",
            h: { en: "The Burma Road is cut; the Hump begins", tr: "Birmanya Yolu kesiliyor; “Kambur” başlıyor" },
            x: {
              en: "Japanese columns took Lashio, the Burmese end of the Burma Road, on 29 April, severing China’s last land link with the outside world, while British, Indian and Chinese troops retreated towards India and Yunnan. Supplies for Chiang Kai-shek now had to be flown from Assam over the eastern Himalayas — “the Hump” — in the most dangerous air-supply operation of the war, which began that April and would cost hundreds of aircraft and crews. China’s isolation deepened just as its armies faced another Japanese offensive.",
              tr: "Japon kolları 29 Nisan’da Birmanya Yolu’nun Birmanya’daki başlangıç noktası Lashio’yu alarak Çin’in dış dünyayla son kara bağlantısını kopardı; İngiliz, Hint ve Çin birlikleri Hindistan’a ve Yunnan’a doğru çekiliyordu. Çang Kay-şek’e gidecek malzeme artık Assam’dan doğu Himalayalar’ın —“Kambur”un— üzerinden uçakla taşınmak zorundaydı: o Nisan başlayan ve yüzlerce uçağa ve mürettebata mal olacak bu hava ikmali, savaşın en tehlikelisiydi. Çin’in yalnızlığı, orduları yeni bir Japon taarruzuyla karşı karşıyayken daha da derinleşti."
            },
            tags: ["asia", "air"]
          }
        ]
      },

      /* ───────────────────────── MAY 1942 ───────────────────────── */
      {
        m: 5,
        title: { en: "Coral Sea and Kharkov", tr: "Mercan Denizi ve Harkov" },
        intro: {
          en: "Japan’s advance was checked for the first time in the Coral Sea, while in Ukraine and the Crimea Soviet offensives ended in disaster; in Prague Heydrich was struck down, and a thousand bombers set Cologne ablaze.",
          tr: "Japon ilerleyişi ilk kez Mercan Denizi’nde durduruldu; Ukrayna’da ve Kırım’da ise Sovyet taarruzları felaketle sonuçlandı. Prag’da Heydrich vuruldu, bin bombardıman uçağı Köln’ü ateşe verdi."
        },
        events: [
          {
            d: "4–8",
            h: { en: "The Battle of the Coral Sea", tr: "Mercan Denizi Muharebesi" },
            x: {
              en: "Forewarned by codebreakers, two American carrier groups intercepted a Japanese force covering an invasion convoy bound for Port Moresby in New Guinea. On 7 May American aircraft sank the light carrier Shōhō — prompting the famous radio call “Scratch one flat top!” — and on 8 May the main carrier forces struck each other: the Lexington was lost and the Yorktown damaged, while the Shōkaku was badly hit and the Zuikaku lost much of her air group. It was the first naval battle in which the opposing ships never sighted each other; tactically a draw, it turned back the invasion of Port Moresby and kept two Japanese carriers out of the coming battle at Midway.",
              tr: "Şifre çözücüler tarafından önceden uyarılan iki Amerikan uçak gemisi grubu, Yeni Gine’deki Port Moresby’ye giden bir çıkarma konvoyunu koruyan Japon kuvvetinin önünü kesti. 7 Mayıs’ta Amerikan uçakları hafif uçak gemisi Shōhō’yu batırdı —ünlü “Bir uçak gemisini listeden silin!” telsiz anonsu bu anın ürünüdür— ve 8 Mayıs’ta ana uçak gemisi kuvvetleri birbirini vurdu: Lexington kaybedildi, Yorktown hasar gördü; Shōkaku ağır yara aldı, Zuikaku ise hava grubunun büyük kısmını yitirdi. Karşı tarafların gemilerinin birbirini hiç görmediği ilk deniz muharebesiydi bu; taktik açıdan berabere biten muharebe Port Moresby çıkarmasını geri çevirdi ve iki Japon uçak gemisini yaklaşan Midway muharebesinin dışında bıraktı."
            },
            tags: ["pac", "sea"]
          },
          {
            d: "6",
            h: { en: "Corregidor surrenders", tr: "Corregidor teslim oluyor" },
            x: {
              en: "After a month of relentless shelling and a Japanese landing on the night of 5–6 May, General Jonathan Wainwright surrendered the island fortress of Corregidor in Manila Bay — and, under Japanese pressure, all American and Filipino forces in the Philippines. Some 11,000 men on the island became prisoners. Wainwright spent the rest of the war in captivity, while Filipino guerrillas fought on in the mountains.",
              tr: "Bir ay süren amansız bir bombardımanın ve 5–6 Mayıs gecesi yapılan Japon çıkarmasının ardından General Jonathan Wainwright, Manila Körfezi’ndeki ada kalesi Corregidor’u —ve Japon baskısı altında Filipinler’deki bütün Amerikan ve Filipinli kuvvetleri— teslim etti. Adadaki 11.000 kadar asker esir düştü. Wainwright savaşın geri kalanını esarette geçirdi; Filipinli gerillalar ise dağlarda savaşmayı sürdürdü."
            },
            tags: ["pac"]
          },
          {
            d: "8–19",
            h: { en: "Disaster on the Kerch Peninsula", tr: "Kerç Yarımadası’nda felaket" },
            x: {
              en: "Manstein’s 11th Army launched Operation Trappenjagd (“Bustard Hunt”) against three Soviet armies crowded onto the Kerch Peninsula in eastern Crimea. Driven by Stalin’s political watchdog Lev Mekhlis to prepare attacks rather than dig in, the Crimean Front collapsed within days, and by 19 May the Germans claimed some 170,000 prisoners; survivors who took refuge in the Adzhimushkay quarries held out underground for months. Manstein could now turn his whole strength against Sevastopol.",
              tr: "Manstein’in 11. Ordusu, doğu Kırım’daki Kerç Yarımadası’na yığılmış üç Sovyet ordusuna karşı Trappenjagd (“Toy Avı”) Harekâtı’nı başlattı. Stalin’in siyasi bekçisi Lev Mehlis tarafından mevzi kazmak yerine saldırı hazırlamaya zorlanan Kırım Cephesi birkaç gün içinde çöktü; 19 Mayıs’a kadar Almanlar 170.000 kadar esir aldıklarını açıkladı. Acımuşkay taş ocaklarına sığınan hayatta kalanlar yer altında aylarca direndi. Manstein artık bütün gücünü Sivastopol’a yöneltebilirdi."
            },
            tags: ["east"]
          },
          {
            d: "12–28",
            h: { en: "The Second Battle of Kharkov", tr: "İkinci Harkov Muharebesi" },
            x: {
              en: "Marshal Timoshenko launched an offensive from the Izium salient south of Kharkov — straight into the flank of German forces massing for their own summer campaign. On 17 May Kleist’s panzers counter-attacked from the south, Stalin refused permission to halt until it was too late, and by 28 May three Soviet armies had been destroyed. The Germans claimed some 240,000 prisoners; Soviet archives record about 170,000 men killed, missing or captured — a catastrophe that opened the road to the Don and the Volga.",
              tr: "Mareşal Timoşenko, Harkov’un güneyindeki İzyum çıkıntısından bir taarruz başlattı; ama bu taarruz kendi yaz seferi için yığınak yapan Alman kuvvetlerinin tam kanadına çarptı. 17 Mayıs’ta Kleist’in panzerleri güneyden karşı saldırıya geçti; Stalin taarruzun durdurulmasına iş işten geçene kadar izin vermedi ve 28 Mayıs’a gelindiğinde üç Sovyet ordusu yok edilmişti. Almanlar 240.000 kadar esir aldıklarını açıkladı; Sovyet arşivleri 170.000 kadar ölü, kayıp ya da esir kaydediyor. Bu felaket Don’a ve Volga’ya giden yolu açtı."
            },
            tags: ["east"]
          },
          {
            d: "22–26",
            h: { en: "Mexico goes to war; an Anglo-Soviet alliance", tr: "Meksika savaşa giriyor; İngiliz–Sovyet ittifakı" },
            x: {
              en: "After German U-boats sank the Mexican tankers Potrero del Llano and Faja de Oro, Mexico entered the war against the Axis on 22 May; its 201st Fighter Squadron would later fly in the Philippines. On 26 May in London, Molotov and Eden signed a twenty-year Anglo-Soviet treaty of alliance. Molotov flew on to Washington, where the joint communiqué spoke of a “full understanding” on the urgent task of creating a second front in Europe in 1942 — a promise that could not be kept.",
              tr: "Alman denizaltıları Meksika tankerleri Potrero del Llano ile Faja de Oro’yu batırınca Meksika 22 Mayıs’ta Mihver’e karşı savaşa girdi; 201. Avcı Filosu ileride Filipinler’de uçacaktı. 26 Mayıs’ta Londra’da Molotov ile Eden yirmi yıllık bir İngiliz–Sovyet ittifak antlaşması imzaladı. Oradan Washington’a uçan Molotov’un ziyaretinin ardından yayımlanan ortak bildiri, 1942’de Avrupa’da ikinci bir cephe açılması yönündeki acil görev konusunda “tam bir anlayışa” varıldığından söz ediyordu; tutulamayacak bir sözdü bu."
            },
            tags: ["dip"]
          },
          {
            d: "26",
            h: { en: "Gazala and Bir Hakeim", tr: "Gazala ve Bir Hakeim" },
            x: {
              en: "On the night of 26–27 May Rommel swung his armour around the southern end of the British Gazala line, past the desert fort of Bir Hakeim. General Koenig’s Free French brigade held Bir Hakeim for two weeks against repeated assaults before breaking out on the night of 10–11 June, while Rommel, nearly trapped among the minefields of the “Cauldron”, fought his way out and destroyed the British armour piecemeal. The Eighth Army’s line collapsed, opening the road to Tobruk.",
              tr: "26–27 Mayıs gecesi Rommel zırhlı birliklerini İngilizlerin Gazala hattının güney ucundan, Bir Hakeim çöl kalesinin yanından dolandırdı. General Koenig’in Hür Fransız tugayı Bir Hakeim’i tekrar tekrar gelen saldırılara karşı iki hafta tuttu ve 10–11 Haziran gecesi çemberi yarıp çıktı; “Kazan” denen mayın tarlaları arasında az kalsın kapana kısılan Rommel ise yolunu açarak İngiliz zırhlılarını parça parça yok etti. 8. Ordu’nun hattı çöktü ve Tobruk’un yolu açıldı."
            },
            tags: ["med"]
          },
          {
            d: "27",
            h: { en: "Heydrich assassinated in Prague", tr: "Heydrich Prag’da suikaste uğruyor" },
            x: {
              en: "Two Czechoslovak soldiers parachuted in from Britain, Jozef Gabčík and Jan Kubiš, ambushed Reinhard Heydrich’s open car on a bend in Prague; Gabčík’s Sten gun jammed, but Kubiš’s bomb wounded Heydrich, who died of his injuries on 4 June. Head of the Reich Security Main Office, Deputy Reich Protector of Bohemia and Moravia since September 1941 and chairman of the Wannsee Conference, Heydrich was one of the principal organisers of the Holocaust. The murder programme in the General Government came to be called “Operation Reinhard”, generally taken to be in his memory; its second camp, Sobibór, had begun gassing Jews that month.",
              tr: "İngiltere’den paraşütle indirilmiş iki Çekoslovak asker, Jozef Gabčík ile Jan Kubiš, Prag’da bir virajda Reinhard Heydrich’in üstü açık otomobiline pusu kurdu; Gabčík’in Sten hafif makineli tüfeği tutukluk yaptı, ama Kubiš’in bombası Heydrich’i yaraladı ve Heydrich 4 Haziran’da aldığı yaralardan öldü. Reich Güvenlik Ana Dairesi’nin şefi, Eylül 1941’den beri Bohemya ve Moravya Reich Koruyucu Vekili ve Wannsee Konferansı’nın başkanı olan Heydrich, Holokost’un başlıca örgütleyicilerinden biriydi. Genel Valilik’teki katliam programı, genellikle onun anısına verildiği kabul edilen “Reinhard Harekâtı” adıyla anılır oldu; programın ikinci kampı Sobibór o ay Yahudileri gazla öldürmeye başlamıştı."
            },
            tags: ["hol", "dip"]
          },
          {
            d: "30–31",
            h: { en: "The first thousand-bomber raid", tr: "İlk bin uçaklık bombardıman" },
            x: {
              en: "Harris scraped together training units to reach a symbolic figure and sent 1,047 bombers against Cologne in Operation Millennium. In some ninety minutes about 1,450 tons of bombs, two-thirds of them incendiaries, destroyed thousands of buildings; some 470 people were killed and 45,000 made homeless, while 41 bombers were lost. The raid showed that a concentrated “bomber stream” could swamp the German defences and secured Bomber Command’s future — though German war production scarcely faltered.",
              tr: "Harris simgesel bir sayıya ulaşmak için eğitim birliklerini bile topladı ve Milenyum Harekâtı’nda 1.047 bombardıman uçağını Köln’e gönderdi. Yaklaşık doksan dakikada, üçte ikisi yangın bombası olan 1.450 ton kadar bomba binlerce binayı yok etti; 470 kadar kişi öldü, 45.000 kişi evsiz kaldı, 41 bombardıman uçağı kaybedildi. Baskın, yoğunlaştırılmış bir “bombardıman akını”nın Alman savunmasını boğabileceğini gösterdi ve Bombardıman Komutanlığı’nın geleceğini güvenceye aldı; oysa Alman savaş üretimi neredeyse hiç sekmedi."
            },
            tags: ["air"]
          }
        ]
      },

      /* ───────────────────────── JUNE 1942 ───────────────────────── */
      {
        m: 6,
        title: { en: "Midway", tr: "Midway" },
        intro: {
          en: "In a few minutes off Midway the Pacific war turned; in North Africa Tobruk fell, in Russia the Germans launched their summer offensive — and the first reports of the murder of Europe’s Jews reached the Western public.",
          tr: "Midway açıklarında birkaç dakika içinde Pasifik savaşı yön değiştirdi; Kuzey Afrika’da Tobruk düştü, Rusya’da Almanlar yaz taarruzunu başlattı. Avrupa Yahudilerinin katledildiğine dair ilk haberler de Batı kamuoyuna ulaştı."
        },
        events: [
          {
            d: "2",
            h: { en: "The Bund report: “700,000 Jews murdered”", tr: "Bund raporu: “700.000 Yahudi öldürüldü”" },
            x: {
              en: "The BBC broadcast the core of a report smuggled out of Warsaw by the Jewish socialist Bund: the Germans, it said, had already murdered some 700,000 Polish Jews, and it described the gas vans of Chełmno. On 25 June the Daily Telegraph published it under the headline “Germans murder 700,000 Jews in Poland”. The true figure was already far higher, and the report’s central warning — that the Germans meant to kill every Jew in Europe — was widely disbelieved or ignored.",
              tr: "BBC, Yahudi sosyalist Bund örgütünün Varşova’dan gizlice dışarı çıkardığı bir raporun özünü yayımladı: Rapora göre Almanlar 700.000 kadar Polonyalı Yahudiyi çoktan öldürmüştü; metin Chełmno’nun gaz kamyonlarını da anlatıyordu. 25 Haziran’da Daily Telegraph raporu “Almanlar Polonya’da 700.000 Yahudiyi katletti” başlığıyla yayımladı. Gerçek rakam çoktan çok daha yüksekti; raporun asıl uyarısı —Almanların Avrupa’daki bütün Yahudileri öldürmeye niyetli olduğu— ise geniş çevrelerde inanılmadan ya da görmezden gelinerek karşılandı."
            },
            tags: ["hol", "dip"]
          },
          {
            d: "2",
            h: { en: "The final assault on Sevastopol", tr: "Sivastopol’a son saldırı" },
            x: {
              en: "On 2 June German and Romanian artillery — among it the giant 80-centimetre railway gun “Dora” — and massed Luftwaffe squadrons began a five-day bombardment of Sevastopol, and on 7 June Manstein’s infantry attacked. For almost four weeks the defenders fought from forts, caves and ruins; the Soviet command evacuated its senior officers by submarine and aircraft at the end of June, and organised resistance ended on 4 July. Some 90,000 Soviet soldiers were captured, and Manstein was made a field marshal.",
              tr: "2 Haziran’da aralarında 80 santimetrelik dev demiryolu topu “Dora”nın da bulunduğu Alman ve Romen topçusu ile yığınak hâlindeki Luftwaffe filoları Sivastopol’u beş gün sürecek bir bombardımana tuttu; 7 Haziran’da Manstein’in piyadesi saldırıya geçti. Savunanlar dört hafta kadar kalelerden, mağaralardan ve yıkıntılardan çarpıştı; Sovyet komutanlığı Haziran sonunda üst düzey subaylarını denizaltı ve uçaklarla tahliye etti, örgütlü direniş 4 Temmuz’da sona erdi. 90.000 kadar Sovyet askeri esir düştü, Manstein de mareşalliğe yükseltildi."
            },
            tags: ["east"]
          },
          {
            d: "4–7",
            h: { en: "The Battle of Midway", tr: "Midway Muharebesi" },
            x: {
              en: "Having broken much of the Japanese naval code, Admiral Nimitz knew that Yamamoto’s target was Midway — confirmed by a ruse in which the island reported its water plant broken — and set an ambush with the carriers Enterprise, Hornet and the hastily repaired Yorktown. On the morning of 4 June, as the Japanese carriers were rearming their aircraft, American dive-bombers struck within minutes and set Akagi, Kaga and Sōryū ablaze; Hiryū, whose aircraft crippled the Yorktown in reply, was sunk that afternoon. Japan lost four fleet carriers, a heavy cruiser, some 250 aircraft and about 3,000 men; the United States lost the Yorktown, a destroyer and 307 men. Six months after Pearl Harbor, the balance of naval power in the Pacific had shifted.",
              tr: "Japon deniz şifresinin önemli bir kısmını çözmüş olan Amiral Nimitz, Yamamoto’nun hedefinin Midway olduğunu biliyordu —adanın su arıtma tesisinin bozulduğunu bildiren bir tuzak mesajla bu doğrulanmıştı— ve Enterprise, Hornet ve aceleyle onarılmış Yorktown uçak gemileriyle bir pusu kurdu. 4 Haziran sabahı Japon uçak gemileri uçaklarını yeniden silahlandırırken Amerikan pike bombardıman uçakları birkaç dakika içinde Akagi, Kaga ve Sōryū’yu alevler içinde bıraktı; uçakları karşılık olarak Yorktown’u ağır yaralayan Hiryū ise o öğleden sonra batırıldı. Japonya dört büyük uçak gemisi, bir ağır kruvazör, 250 kadar uçak ve yaklaşık 3.000 kişi kaybetti; ABD Yorktown’u, bir muhribi ve 307 kişiyi yitirdi. Pearl Harbor’dan altı ay sonra Pasifik’teki deniz gücü dengesi değişmişti."
            },
            tags: ["pac", "sea"]
          },
          {
            d: "10",
            h: { en: "Lidice", tr: "Lidice" },
            x: {
              en: "In reprisal for Heydrich’s death, and on the false pretext that the village had helped his assassins, German police surrounded Lidice near Kladno on the night of 9–10 June. All 173 men found there were shot; the women were sent to the Ravensbrück concentration camp, and 82 of the children were later murdered in gas vans at Chełmno, while a few judged “racially suitable” were handed to German families. The village was burned and levelled, and Ležáky suffered the same fate on 24 June; the regime publicised the crime, and around the world towns renamed themselves Lidice in answer.",
              tr: "Heydrich’in ölümüne misilleme olarak ve köyün suikastçılara yardım ettiği yolundaki asılsız bir bahaneyle Alman polisi 9–10 Haziran gecesi Kladno yakınlarındaki Lidice’yi kuşattı. Orada bulunan 173 erkeğin hepsi kurşuna dizildi; kadınlar Ravensbrück toplama kampına gönderildi, çocuklardan 82’si daha sonra Chełmno’da gaz kamyonlarında öldürüldü, “ırken uygun” bulunan birkaçı ise Alman ailelere verildi. Köy yakılıp yerle bir edildi; 24 Haziran’da Ležáky de aynı akıbete uğradı. Rejim bu suçu ilan etti; dünyanın dört bir yanında kasabalar buna cevap olarak adlarını Lidice’ye çevirdi."
            },
            tags: ["home"]
          },
          {
            d: "12",
            h: { en: "Anne Frank’s diary begins", tr: "Anne Frank’ın günlüğü başlıyor" },
            x: {
              en: "On her thirteenth birthday Anne Frank, a German-Jewish refugee girl living in Amsterdam, received a red-and-white checked autograph book and began a diary in it. On 6 July, the day after her sister Margot was summoned for “labour service in the East”, the family went into hiding in the secret annex behind her father’s business at Prinsengracht 263. Her diary, kept until their arrest in August 1944, became the most widely read personal document of the Holocaust; Anne died in Bergen-Belsen in early 1945.",
              tr: "Amsterdam’da yaşayan Alman-Yahudi mülteci bir kız olan Anne Frank, on üçüncü doğum gününde kırmızı-beyaz kareli bir hatıra defteri aldı ve ona günlük tutmaya başladı. Ablası Margot’nun “Doğu’da çalışma hizmeti” için çağrıldığı günün ertesinde, 6 Temmuz’da aile, babasının Prinsengracht 263’teki iş yerinin arkasındaki gizli bölmede saklanmaya başladı. Ağustos 1944’teki tutuklanmalarına kadar tutulan günlük, Holokost’un en çok okunan kişisel belgesi oldu; Anne 1945’in başlarında Bergen-Belsen’de öldü."
            },
            tags: ["hol", "home"]
          },
          {
            d: "21",
            h: { en: "Tobruk falls", tr: "Tobruk düşüyor" },
            x: {
              en: "After breaking the Gazala line, Rommel turned on Tobruk, which had withstood eight months of siege in 1941 but was now poorly prepared. The assault began at dawn on 20 June, and the next morning the South African General Klopper surrendered the fortress with some 33,000 men and huge stocks of fuel and supplies. Churchill heard the news in Roosevelt’s study in the White House; the President asked what he could do to help, and 300 Sherman tanks were soon on their way to Egypt. Hitler made Rommel a field marshal, and the Axis armies drove on into Egypt.",
              tr: "Gazala hattını yaran Rommel, 1941’de sekiz ay kuşatmaya dayanmış ama bu kez hazırlıksız yakalanmış Tobruk’a yöneldi. Saldırı 20 Haziran şafağında başladı; ertesi sabah Güney Afrikalı General Klopper, 33.000 kadar askerle ve büyük yakıt ve ikmal stoklarıyla birlikte kaleyi teslim etti. Churchill haberi Beyaz Saray’da Roosevelt’in çalışma odasında aldı; Başkan nasıl yardım edebileceğini sordu ve çok geçmeden 300 Sherman tankı Mısır’a doğru yola çıktı. Hitler Rommel’i mareşalliğe yükseltti; Mihver orduları Mısır’ın içlerine doğru ilerledi."
            },
            tags: ["med"]
          },
          {
            d: "28",
            h: { en: "Case Blue: the German summer offensive", tr: "Mavi Plan: Alman yaz taarruzu" },
            x: {
              en: "Army Group South opened Operation Blue, the German summer offensive aimed at the oil of the Caucasus, striking east towards Voronezh, with the 6th Army joining the attack on 30 June. Soviet forces, fearing another encirclement after the Kharkov disaster, fell back across the open steppe, and within days German spearheads had reached the Don. Hitler believed the Red Army was finished; in fact it was trading space for time.",
              tr: "Güney Ordular Grubu, Kafkasya petrolünü hedefleyen Alman yaz taarruzu Mavi Harekât’ı başlattı ve Voronej’e doğru doğuya yüklendi; 6. Ordu da 30 Haziran’da taarruza katıldı. Harkov felaketinin ardından yeni bir kuşatmadan korkan Sovyet kuvvetleri açık bozkır boyunca geri çekildi ve birkaç gün içinde Alman öncü birlikleri Don’a ulaştı. Hitler Kızıl Ordu’nun bittiğine inanıyordu; oysa Kızıl Ordu toprak vererek zaman kazanıyordu."
            },
            tags: ["east"]
          },
          {
            d: "30",
            h: { en: "Auschwitz-Birkenau becomes a death factory", tr: "Auschwitz-Birkenau bir ölüm fabrikasına dönüşüyor" },
            x: {
              en: "By the end of June a second converted farmhouse at Birkenau, “Bunker 2”, was working beside the first, as trains of Jews arrived from Slovakia, France and nearby Upper Silesia, with the Netherlands to follow in mid-July. From 4 July the SS subjected every transport to a “selection” on arrival: a minority judged fit for labour were registered as prisoners, and the rest — the old, the sick, mothers and children — were led straight to the gas chambers. Auschwitz was becoming the largest killing centre of the Holocaust, where some 1.1 million people, about a million of them Jews, would be murdered.",
              tr: "Haziran sonuna gelindiğinde Birkenau’da gaz odasına çevrilmiş ikinci bir çiftlik evi, “Bunker 2”, ilkinin yanında çalışmaya başlamıştı; Yahudileri taşıyan trenler Slovakya’dan, Fransa’dan ve yakındaki Yukarı Silezya’dan geliyordu, Temmuz ortasından itibaren Hollanda da bunlara eklenecekti. 4 Temmuz’dan itibaren SS her treni varışta bir “seçme”den geçirdi: çalışmaya elverişli bulunan azınlık mahkûm olarak kaydediliyor, geri kalanlar —yaşlılar, hastalar, anneler ve çocuklar— doğrudan gaz odalarına götürülüyordu. Auschwitz, yaklaşık bir milyonu Yahudi olmak üzere 1,1 milyon kadar insanın katledileceği Holokost’un en büyük öldürme merkezi hâline geliyordu."
            },
            tags: ["hol"]
          }
        ]
      },

      /* ───────────────────────── JULY 1942 ───────────────────────── */
      {
        m: 7,
        title: { en: "Not a Step Back", tr: "Bir Adım Bile Geri Yok" },
        intro: {
          en: "Rommel was stopped at El Alamein while the Germans swept across the steppe to Rostov; Stalin answered with “Not a step back!” — and in Paris and Warsaw the great deportations began.",
          tr: "Rommel El Alameyn’de durduruldu, Almanlar ise bozkırı aşarak Rostov’a ulaştı; Stalin “Bir adım bile geri yok!” emriyle karşılık verdi. Paris’te ve Varşova’da büyük sürgünler başladı."
        },
        events: [
          {
            d: "1–27",
            h: { en: "The First Battle of El Alamein", tr: "Birinci El Alameyn Muharebesi" },
            x: {
              en: "Pursuing the beaten Eighth Army into Egypt, Rommel reached the narrow neck of desert between the sea at El Alamein and the impassable Qattara Depression, barely 100 kilometres from Alexandria. In Cairo, British headquarters burned its secret files on 1 July — “Ash Wednesday” — and the fleet left Alexandria. But Auchinleck, now commanding the army in person, fought Rommel to a standstill in a series of hard battles through July, at Ruweisat Ridge and Tel el Eisa; by the end of the month the Axis had only a few dozen serviceable tanks and had to go over to the defensive.",
              tr: "Yenik düşmüş 8. Ordu’yu Mısır içlerine kadar kovalayan Rommel, İskenderiye’ye ancak 100 kilometre uzaklıkta, El Alameyn’de deniz ile geçilmez Kattara Çukuru arasındaki dar çöl boğazına ulaştı. Kahire’deki İngiliz karargâhı 1 Temmuz’da gizli dosyalarını yaktı —bu güne “Kül Çarşambası” dendi— ve filo İskenderiye’yi terk etti. Ama orduyu artık bizzat yöneten Auchinleck, Temmuz boyunca Ruweisat Sırtı’nda ve Tel el Eisa’da verilen çetin muharebelerle Rommel’i durdurdu; ay sonunda Mihver’in elinde birkaç düzine kullanılabilir tank kalmıştı ve savunmaya geçmek zorunda kaldı."
            },
            tags: ["med"]
          },
          {
            d: "4",
            h: { en: "Convoy PQ 17 is ordered to scatter", tr: "PQ 17 konvoyuna dağılma emri" },
            x: {
              en: "On the evening of 4 July, fearing an attack by the battleship Tirpitz, the Admiralty in London ordered the escorts of Arctic convoy PQ 17 to withdraw and its merchant ships to scatter. Tirpitz sortied only briefly, but U-boats and aircraft hunted down the dispersed ships one by one: 24 of the 35 merchantmen were sunk, taking with them some 3,300 vehicles, 430 tanks and 210 aircraft bound for Russia. The disaster led to the suspension of the Arctic convoys until September and deepened Stalin’s distrust of his allies.",
              tr: "4 Temmuz akşamı Tirpitz zırhlısının saldırısından korkan Londra’daki Amirallik, Kuzey Kutbu konvoyu PQ 17’nin refakat gemilerine çekilme, ticaret gemilerine de dağılma emri verdi. Tirpitz ancak kısa bir süre denize açıldı; ama denizaltılar ve uçaklar dağılmış gemileri tek tek avladı: 35 ticaret gemisinden 24’ü, Rusya’ya giden 3.300 kadar araç, 430 tank ve 210 uçakla birlikte batırıldı. Felaket Kuzey Kutbu konvoylarının Eylül’e kadar askıya alınmasına yol açtı ve Stalin’in müttefiklerine duyduğu güvensizliği derinleştirdi."
            },
            tags: ["sea"]
          },
          {
            d: "9",
            h: { en: "Saracoğlu becomes prime minister", tr: "Saracoğlu başbakan oluyor" },
            x: {
              en: "Prime Minister Refik Saydam died suddenly on 8 July, and the next day President İnönü appointed his foreign minister, Şükrü Saracoğlu, to head the government. Saracoğlu promised a firm hand against profiteers and the black market, and his government, desperate for revenue amid soaring inflation, would prepare the Capital Tax that fell hardest on non-Muslim citizens. In foreign policy he remained an architect of Türkiye’s wary neutrality; at the end of July the men of the “Twenty Classes” labour battalions were finally sent home.",
              tr: "Başbakan Refik Saydam 8 Temmuz’da aniden öldü; ertesi gün Cumhurbaşkanı İnönü hükümeti kurmakla Dışişleri Bakanı Şükrü Saracoğlu’nu görevlendirdi. Saracoğlu vurguncular ve karaborsaya karşı sert davranacağını vaat etti; fırlayan enflasyon karşısında gelire muhtaç hükümeti, yükünü en çok gayrimüslim vatandaşların taşıyacağı Varlık Vergisi’ni hazırlayacaktı. Dış politikada Türkiye’nin temkinli tarafsızlığının mimarlarından biri olmayı sürdürdü; Temmuz sonunda “Yirmi Kura” amele taburlarındaki askerler nihayet terhis edildi."
            },
            tags: ["tr", "dip", "home"]
          },
          {
            d: "16–17",
            h: { en: "The Vel’ d’Hiv roundup", tr: "Vel’ d’Hiv baskını" },
            x: {
              en: "At dawn on 16 July French police began a two-day roundup of foreign and stateless Jews in Paris, arresting 13,152 people, among them 4,115 children. Families were held for days in the Vélodrome d’Hiver cycling stadium with almost no water, food or sanitation, then taken to camps at Drancy, Pithiviers and Beaune-la-Rolande. The parents were deported to Auschwitz first; the children followed alone in August, and almost none survived. Only in 1995 did a French president, Jacques Chirac, acknowledge the responsibility of the French state.",
              tr: "16 Temmuz şafağında Fransız polisi Paris’te yabancı ve vatansız Yahudilere yönelik iki gün sürecek bir baskın başlattı ve aralarında 4.115 çocuğun da bulunduğu 13.152 kişiyi tutukladı. Aileler neredeyse hiç su, yiyecek ve tuvalet olmadan günlerce Vélodrome d’Hiver bisiklet stadyumunda tutuldu, sonra Drancy, Pithiviers ve Beaune-la-Rolande kamplarına götürüldü. Önce ebeveynler Auschwitz’e sürüldü; çocuklar Ağustos’ta yalnız başlarına onları izledi ve neredeyse hiçbiri hayatta kalmadı. Fransız devletinin sorumluluğunu bir Fransa cumhurbaşkanı, Jacques Chirac, ancak 1995’te kabul etti."
            },
            tags: ["hol", "west"]
          },
          {
            d: "18",
            h: { en: "The Me 262 flies on jet power", tr: "Me 262 jet gücüyle uçuyor" },
            x: {
              en: "At Leipheim in Bavaria, test pilot Fritz Wendel flew the Messerschmitt Me 262 for the first time on jet power alone, reaching speeds no piston-engined fighter could match. Engine problems, shortages of heat-resistant alloys and Hitler’s later insistence that it serve as a bomber delayed its combat debut until 1944. The world’s first operational jet fighter arrived too late, and in too few numbers, to change the air war.",
              tr: "Bavyera’daki Leipheim’da test pilotu Fritz Wendel, Messerschmitt Me 262’yi ilk kez yalnızca jet gücüyle uçurarak pistonlu hiçbir avcının ulaşamayacağı hızlara çıktı. Motor sorunları, ısıya dayanıklı alaşım kıtlığı ve Hitler’in daha sonra uçağın bombardıman uçağı olarak kullanılmasında ısrar etmesi, muharebeye girişini 1944’e kadar geciktirdi. Dünyanın ilk operasyonel jet avcısı hava savaşını değiştiremeyecek kadar geç ve az sayıda geldi."
            },
            tags: ["sci", "air"]
          },
          {
            d: "22–23",
            h: { en: "The Warsaw ghetto deportations; Treblinka opens", tr: "Varşova gettosundan sürgünler; Treblinka açılıyor" },
            x: {
              en: "On 22 July the SS ordered the Warsaw ghetto’s Jewish council to deliver 6,000 people a day for “resettlement in the East”; the next day its chairman, Adam Czerniaków, took his own life rather than sign the lists. Also on 23 July the first train reached Treblinka, a new killing centre north-east of Warsaw: by 21 September some 265,000 Jews had been taken from the Umschlagplatz to their deaths there. Three days before the deportations began, Himmler had ordered the “resettlement” of the entire Jewish population of the General Government completed by 31 December; by the end of the year Treblinka alone had murdered more than 700,000 people.",
              tr: "22 Temmuz’da SS, Varşova gettosunun Yahudi konseyine “Doğu’ya iskân” için günde 6.000 kişi teslim etmesini emretti; ertesi gün konsey başkanı Adam Czerniaków listeleri imzalamaktansa canına kıydı. Yine 23 Temmuz’da Varşova’nın kuzeydoğusundaki yeni öldürme merkezi Treblinka’ya ilk tren ulaştı: 21 Eylül’e kadar 265.000 kadar Yahudi Umschlagplatz’tan oraya, ölüme götürüldü. Sürgünlerin başlamasından üç gün önce Himmler, Genel Valilik’teki bütün Yahudi nüfusunun “iskânının” 31 Aralık’a kadar tamamlanmasını emretmişti; yıl sonuna kadar yalnızca Treblinka’da 700.000’i aşkın insan katledildi."
            },
            tags: ["hol"]
          },
          {
            d: "23",
            h: { en: "Rostov falls; Hitler divides his armies", tr: "Rostov düşüyor; Hitler ordularını bölüyor" },
            x: {
              en: "German troops took Rostov-on-Don on 23–24 July, as Soviet defenders abandoned the city with little resistance. That day Hitler’s Directive No. 45 split his southern forces: Army Group A was to overrun the Caucasus and its oilfields, while Army Group B took Stalingrad on the Volga — two diverging offensives with no reserves behind them. It was the moment of Hitler’s greatest confidence, and of his fatal overreach.",
              tr: "Alman birlikleri 23–24 Temmuz’da Don üzerindeki Rostov’u aldı; Sovyet savunucular şehri pek direnmeden terk etti. Aynı gün Hitler’in 45 No’lu Direktifi güneydeki kuvvetlerini ikiye böldü: A Ordular Grubu Kafkasya’yı ve petrol sahalarını ele geçirecek, B Ordular Grubu ise Volga kıyısındaki Stalingrad’ı alacaktı. Arkalarında hiçbir yedek olmadan birbirinden uzaklaşan iki taarruzdu bu. Hitler’in özgüveninin doruğa çıktığı, aynı zamanda ölümcül biçimde haddini aştığı andı."
            },
            tags: ["east"]
          },
          {
            d: "28",
            h: { en: "Order No. 227: “Not a step back!”", tr: "227 No’lu Emir: “Bir adım bile geri yok!”" },
            x: {
              en: "With the southern front collapsing, Stalin issued Order No. 227, read out to every unit: “Not a step back!” It admitted frankly that the Soviet Union had already lost territory with more than 70 million inhabitants, and it decreed penal battalions for officers and men guilty of cowardice, and “blocking detachments” behind unreliable units to shoot those who retreated without orders. Harsh as it was, the order coincided with a real hardening of Soviet resistance on the approaches to Stalingrad.",
              tr: "Güney cephesi çökerken Stalin, her birliğe okunan 227 No’lu Emri yayımladı: “Bir adım bile geri yok!” Emir Sovyetler Birliği’nin nüfusu 70 milyonu aşan toprakları çoktan kaybettiğini açıkça kabul ediyor, korkaklıktan suçlu subay ve erler için ceza taburları, güvenilmez birliklerin arkasında da emirsiz geri çekilenleri vuracak “engelleme müfrezeleri” kuruyordu. Ne kadar acımasız olsa da emir, Stalingrad’ın yaklaşma yollarında Sovyet direnişinin gerçekten sertleştiği bir döneme denk geldi."
            },
            tags: ["east"]
          }
        ]
      },

      /* ───────────────────────── AUGUST 1942 ───────────────────────── */
      {
        m: 8,
        title: { en: "Guadalcanal and the Volga", tr: "Guadalcanal ve Volga" },
        intro: {
          en: "America went over to the offensive at Guadalcanal, a battered convoy saved Malta, Canadians died on the beach at Dieppe — and German tanks reached the Volga as Stalingrad burned.",
          tr: "ABD Guadalcanal’da taarruza geçti, hırpalanmış bir konvoy Malta’yı kurtardı, Kanadalılar Dieppe sahilinde can verdi; Stalingrad yanarken Alman tankları Volga’ya ulaştı."
        },
        events: [
          {
            d: "4–16",
            h: { en: "Churchill in Cairo and Moscow", tr: "Churchill Kahire’de ve Moskova’da" },
            x: {
              en: "Flying to Cairo, Churchill dismissed Auchinleck and gave the Middle East Command to General Harold Alexander and — after the designated commander, William Gott, was shot down and killed — the Eighth Army to Bernard Montgomery, who took over on 13 August. From 12 to 16 August he was in Moscow with Roosevelt’s envoy Averell Harriman to tell Stalin that there would be no second front in France in 1942, only landings in French North Africa. Stalin taunted him that the British were afraid to fight the Germans, but the two leaders parted after a night-long dinner in the Kremlin with the alliance intact.",
              tr: "Kahire’ye uçan Churchill, Auchinleck’i görevden aldı; Orta Doğu Komutanlığı’nı General Harold Alexander’a, 8. Ordu’yu ise —atanan komutan William Gott’un uçağı düşürülüp öldürülünce— 13 Ağustos’ta göreve başlayan Bernard Montgomery’ye verdi. 12–16 Ağustos’ta Roosevelt’in özel temsilcisi Averell Harriman’la Moskova’daydı: Stalin’e 1942’de Fransa’da ikinci bir cephe açılmayacağını, yalnızca Fransız Kuzey Afrikası’na çıkarma yapılacağını söyledi. Stalin, İngilizlerin Almanlarla savaşmaktan korktuğunu söyleyerek onu iğneledi; ama iki lider Kremlin’de sabaha kadar süren bir akşam yemeğinden sonra ittifakı sağlam bırakarak ayrıldı."
            },
            tags: ["dip", "med"]
          },
          {
            d: "5–8",
            h: { en: "Korczak’s orphans — and the Riegner telegram", tr: "Korczak’ın yetimleri ve Riegner telgrafı" },
            x: {
              en: "On 5 or 6 August — accounts differ — the educator and writer Janusz Korczak walked with some 190 children of his Warsaw orphanage and its staff to the Umschlagplatz; he had refused offers to save himself, and all were murdered at Treblinka. On 8 August in Geneva, Gerhart Riegner of the World Jewish Congress, drawing on information from the German industrialist Eduard Schulte, cabled London and Washington that a plan was under consideration in Hitler’s headquarters to exterminate the Jews of occupied Europe “at one blow”. The US State Department withheld the cable from Rabbi Stephen Wise, who received it through London and was asked to keep silent until the reports could be confirmed — as they were, publicly, only in late November.",
              tr: "5 ya da 6 Ağustos’ta —kaynaklar farklı tarih veriyor— eğitimci ve yazar Janusz Korczak, Varşova’daki yetimhanesinin 190 kadar çocuğu ve çalışanlarıyla birlikte Umschlagplatz’a yürüdü; kendini kurtarma tekliflerini geri çevirmişti, hepsi Treblinka’da katledildi. 8 Ağustos’ta Cenevre’de Dünya Yahudi Kongresi’nden Gerhart Riegner, Alman sanayici Eduard Schulte’den gelen bilgilere dayanarak Londra’ya ve Washington’a bir telgraf çekti: Hitler’in karargâhında işgal altındaki Avrupa’nın Yahudilerini “tek bir darbede” yok etmeyi öngören bir plan tartışılıyordu. ABD Dışişleri Bakanlığı telgrafı Haham Stephen Wise’a iletmedi; Wise onu Londra üzerinden aldı ve haberler doğrulanana kadar susması istendi. Doğrulama ancak Kasım sonunda kamuoyuna açıklandı."
            },
            tags: ["hol", "dip"]
          },
          {
            d: "7–9",
            h: { en: "Guadalcanal — and disaster off Savo Island", tr: "Guadalcanal ve Savo Adası açıklarında felaket" },
            x: {
              en: "On 7 August the 1st Marine Division landed on Guadalcanal and Tulagi in the Solomon Islands — the first American offensive of the Pacific war — and seized the nearly finished Japanese airfield, soon named Henderson Field. In the early hours of 9 August a Japanese cruiser force under Admiral Mikawa surprised the Allied screen off Savo Island and sank four heavy cruisers — USS Quincy, Vincennes and Astoria and HMAS Canberra — killing more than 1,000 sailors, one of the worst defeats in the US Navy’s history. The transports withdrew with much of their cargo still aboard, leaving the Marines to hold the airfield alone: the six-month struggle for Guadalcanal had begun.",
              tr: "7 Ağustos’ta 1. Deniz Piyade Tümeni, Solomon Adaları’ndaki Guadalcanal’a ve Tulagi’ye çıkarma yaptı —Pasifik savaşının ilk Amerikan taarruzuydu bu— ve Japonların neredeyse bitirdiği, kısa süre sonra Henderson Field adı verilecek havaalanını ele geçirdi. 9 Ağustos’un ilk saatlerinde Amiral Mikawa komutasındaki bir Japon kruvazör kuvveti Savo Adası açıklarında Müttefik perdesini gafil avlayarak dört ağır kruvazörü —USS Quincy, Vincennes ve Astoria ile HMAS Canberra’yı— batırdı ve 1.000’i aşkın denizciyi öldürdü: ABD Donanması tarihinin en ağır yenilgilerinden biriydi. Nakliye gemileri yüklerinin büyük kısmı hâlâ güvertedeyken çekildi ve deniz piyadelerini havaalanını tek başına tutmaya bıraktı: Guadalcanal için altı ay sürecek mücadele başlamıştı."
            },
            tags: ["pac", "sea"]
          },
          {
            d: "9",
            h: { en: "“Quit India”: Gandhi arrested", tr: "“Hindistan’ı Terk Edin”: Gandi tutuklanıyor" },
            x: {
              en: "On 8 August the Congress Party, meeting in Bombay, demanded that the British “Quit India”, and Gandhi urged Indians to “do or die”. Before dawn the next day Gandhi, Nehru and the entire Congress leadership were arrested. Strikes, sabotage and attacks on railways and police stations followed; the government crushed the revolt with troops, police and even aircraft, killing about a thousand people by official count and arresting tens of thousands, while the Muslim League strengthened its position.",
              tr: "8 Ağustos’ta Bombay’da toplanan Kongre Partisi İngilizlerin “Hindistan’ı Terk Etmesini” talep etti; Gandi de Hintlilere “ya yap ya öl” çağrısında bulundu. Ertesi gün şafaktan önce Gandi, Nehru ve bütün Kongre liderliği tutuklandı. Grevler, sabotajlar, demiryollarına ve karakollara saldırılar birbirini izledi; hükümet ayaklanmayı asker, polis ve hatta uçaklarla bastırdı, resmî sayıma göre bin kadar kişiyi öldürüp on binlercesini tutukladı. Bu arada Müslüman Birliği konumunu güçlendirdi."
            },
            tags: ["asia", "dip"]
          },
          {
            d: "10–15",
            h: { en: "Operation Pedestal saves Malta", tr: "Pedestal Harekâtı Malta’yı kurtarıyor" },
            x: {
              en: "To save Malta from starvation and surrender, 14 merchant ships sailed from Gibraltar under the heaviest escort ever given a Mediterranean convoy. For four days U-boats, Italian and German aircraft, torpedo boats and mines tore it apart: the carrier Eagle, two cruisers and a destroyer were sunk, and only five merchantmen got through. The last, the crippled tanker Ohio, was towed into Grand Harbour lashed between two destroyers on 15 August, the feast of Santa Marija; her fuel kept Malta’s aircraft striking at Rommel’s supply lines.",
              tr: "Malta’yı açlıktan ve teslim olmaktan kurtarmak için 14 ticaret gemisi, Akdeniz’de bir konvoya o güne kadar verilmiş en güçlü refakatle Cebelitarık’tan yola çıktı. Dört gün boyunca denizaltılar, İtalyan ve Alman uçakları, torpido botları ve mayınlar konvoyu parçaladı: Eagle uçak gemisi, iki kruvazör ve bir muhrip batırıldı; yalnızca beş ticaret gemisi hedefe ulaştı. Sonuncusu, ağır hasarlı Ohio tankeri, 15 Ağustos’ta, Santa Marija yortusunda, iki muhribin arasına bağlanmış hâlde Büyük Liman’a çekildi; taşıdığı yakıt, Malta’daki uçakların Rommel’in ikmal hatlarını vurmayı sürdürmesini sağladı."
            },
            tags: ["med", "sea"]
          },
          {
            d: "19",
            h: { en: "The Dieppe raid", tr: "Dieppe baskını" },
            x: {
              en: "Some 6,000 troops — nearly 5,000 of them Canadians, with British commandos and a small party of American Rangers — landed at Dieppe in a large-scale raid on the French coast. Pinned on the shingle beaches beneath the cliffs, their tanks unable to climb the sea wall, they were cut down; in under ten hours more than 900 Canadians were killed and nearly 2,000 captured, and the RAF lost over 100 aircraft. The disaster taught hard lessons about amphibious assault — above all, not to attack a defended port head-on — that were applied in Normandy two years later.",
              tr: "Yaklaşık 5.000’i Kanadalı olmak üzere, İngiliz komandolarla ve küçük bir Amerikan korucu birliğiyle birlikte 6.000 kadar asker, Fransa kıyısına yapılan büyük çaplı bir baskında Dieppe’e çıktı. Yalıyarların dibindeki çakıllı sahillerde mahsur kalan, tankları dalgakıranı aşamayan askerler biçildi: on saatten kısa sürede 900’ü aşkın Kanadalı öldü, 2.000’e yakını esir düştü; RAF 100’den fazla uçak kaybetti. Felaket, çıkarma harekâtı hakkında acı dersler verdi —her şeyden önce, savunulan bir limana cepheden saldırılmaması gerektiğini— ve bu dersler iki yıl sonra Normandiya’da uygulandı."
            },
            tags: ["west"]
          },
          {
            d: "23",
            h: { en: "Stalingrad burns; the Germans reach the Volga", tr: "Stalingrad yanıyor; Almanlar Volga’ya ulaşıyor" },
            x: {
              en: "On the afternoon of 23 August the 16th Panzer Division broke through to the Volga at Rynok, just north of Stalingrad, and the same day Luftflotte 4 launched the heaviest raid yet flown on the Eastern Front, with well over a thousand sorties against the city. Wooden houses and oil tanks burned in a firestorm, and civilians — whom Stalin had not allowed to be evacuated — died in their thousands, although the figure of 40,000 given in Soviet accounts cannot be verified. The battle for the city that bore Stalin’s name had begun.",
              tr: "23 Ağustos öğleden sonra 16. Panzer Tümeni, Stalingrad’ın hemen kuzeyindeki Rınok’ta Volga’ya ulaştı; aynı gün 4. Hava Filosu şehre binin epey üzerinde uçuşla Doğu Cephesi’nde o güne kadarki en ağır hava saldırısını gerçekleştirdi. Ahşap evler ve petrol tankları bir yangın fırtınasında yandı; Stalin’in tahliyesine izin vermediği sivillerden binlercesi öldü, ama Sovyet anlatımlarında geçen 40.000 rakamı doğrulanamıyor. Stalin’in adını taşıyan şehir için muharebe başlamıştı."
            },
            tags: ["east", "air"]
          },
          {
            d: "25–31",
            h: { en: "Milne Bay: Japan’s first defeat on land", tr: "Milne Körfezi: Japonya’nın karadaki ilk yenilgisi" },
            x: {
              en: "On the night of 25–26 August some 2,000 Japanese naval troops landed at Milne Bay on the eastern tip of New Guinea to seize its airstrips. Australian infantry, supported by RAAF Kittyhawks flying from the very strips under attack, fought them in mud and torrential rain, and by early September the survivors had been evacuated. It was the first time a Japanese amphibious assault had been defeated on land — as General Slim later acknowledged, a victory that broke the spell of Japanese invincibility.",
              tr: "25–26 Ağustos gecesi 2.000 kadar Japon deniz piyadesi, havaalanlarını ele geçirmek için Yeni Gine’nin doğu ucundaki Milne Körfezi’ne çıktı. Saldırı altındaki pistlerin ta kendisinden kalkan RAAF Kittyhawk’larının desteklediği Avustralya piyadesi onlarla çamurda ve sağanak yağmur altında çarpıştı; Eylül başına gelindiğinde sağ kalanlar tahliye edilmişti. Bir Japon çıkarma saldırısı ilk kez karada bozguna uğratılmıştı; General Slim’in sonradan kabul ettiği gibi, Japon yenilmezliği efsanesini yıkan bir zaferdi bu."
            },
            tags: ["pac"]
          }
        ]
      },

      /* ───────────────────────── SEPTEMBER 1942 ───────────────────────── */
      {
        m: 9,
        title: { en: "The War of the Rats", tr: "Sıçanların Savaşı" },
        intro: {
          en: "Axis power reached its furthest extent — from the Atlantic to the Volga and the Caucasus — yet in the ruins of Stalingrad, on the ridges of Guadalcanal and on the Kokoda Track its advance began to stall.",
          tr: "Mihver gücü Atlantik’ten Volga’ya ve Kafkasya’ya uzanarak en geniş sınırlarına ulaştı; ama Stalingrad’ın yıkıntılarında, Guadalcanal’ın sırtlarında ve Kokoda Patikası’nda ilerleyişi duraksamaya başladı."
        },
        events: [
          {
            d: "4–12",
            h: { en: "“Give me your children”: the Łódź ghetto", tr: "“Çocuklarınızı bana verin”: Łódź gettosu" },
            x: {
              en: "In the Łódź ghetto the Germans demanded the surrender of all children under ten, the elderly over sixty-five and the sick. On 4 September the head of the ghetto’s Jewish council, Mordechai Chaim Rumkowski, begged the assembled inhabitants to comply, in a speech remembered for its terrible plea: “Give me your children!” During the curfew that followed, German police and the ghetto’s Jewish police dragged some 15,000 people from homes and hospitals; they were murdered in the gas vans of Chełmno.",
              tr: "Almanlar Łódź gettosunda on yaşın altındaki bütün çocukların, altmış beş yaşın üstündeki yaşlıların ve hastaların teslim edilmesini istedi. 4 Eylül’de gettonun Yahudi konseyi başkanı Mordechai Chaim Rumkowski, toplanan getto halkına boyun eğmeleri için yalvardı; konuşması o korkunç yakarışla hatırlanır: “Çocuklarınızı bana verin!” Ardından gelen sokağa çıkma yasağı sırasında Alman polisi ve gettonun Yahudi polisi 15.000 kadar kişiyi evlerinden ve hastanelerden sürükleyip çıkardı; hepsi Chełmno’nun gaz kamyonlarında öldürüldü."
            },
            tags: ["hol"]
          },
          {
            d: "9",
            h: { en: "The Axis at its high tide", tr: "Mihver’in doruk noktası" },
            x: {
              en: "Frustrated that Army Group A was stalled in the Caucasus short of Grozny, Baku and the Black Sea ports, Hitler dismissed its commander, Field Marshal List, on 9 September and took command himself from his headquarters in Ukraine; on 24 September he replaced the army chief of staff, Halder, with Kurt Zeitzler. The Axis empire had reached its greatest extent: from the Atlantic coast to the Volga, from the North Cape to the Egyptian desert, and from the Pyrenees to the Caucasus, where German mountain troops had planted their flag on Mount Elbrus on 21 August. It was an empire stretched far beyond its strength.",
              tr: "A Ordular Grubu’nun Kafkasya’da Grozni’ye, Bakü’ye ve Karadeniz limanlarına varamadan saplanıp kalmasına öfkelenen Hitler, 9 Eylül’de grup komutanı Mareşal List’i görevden aldı ve Ukrayna’daki karargâhından komutayı bizzat üstlendi; 24 Eylül’de de Kara Kuvvetleri Genelkurmay Başkanı Halder’in yerine Kurt Zeitzler’i getirdi. Mihver imparatorluğu en geniş sınırlarına ulaşmıştı: Atlantik kıyısından Volga’ya, Kuzey Burnu’ndan Mısır çölüne, Pireneler’den Alman dağ birliklerinin 21 Ağustos’ta bayraklarını diktiği Elbruz Dağı’na kadar. Gücünü çok aşacak kadar gerilmiş bir imparatorluktu bu."
            },
            tags: ["east", "dip"]
          },
          {
            d: "12–15",
            h: { en: "Edson’s Ridge and the loss of the Wasp", tr: "Edson Sırtı ve Wasp’ın kaybı" },
            x: {
              en: "On the nights of 12–14 September some 3,000 Japanese troops under General Kawaguchi attacked a ridge south of Henderson Field held by Lieutenant Colonel Merritt Edson’s Raiders and parachute battalion; in savage close-quarter fighting the Marines held, and the Japanese lost more than 800 dead. On 15 September the submarine I-19 fired a spread of torpedoes that sank the carrier Wasp and damaged the battleship North Carolina and a destroyer. Guadalcanal had become a battle of attrition by land, sea and air.",
              tr: "12–14 Eylül gecelerinde General Kawaguchi komutasındaki 3.000 kadar Japon askeri, Henderson Field’ın güneyinde Yarbay Merritt Edson’ın akıncı ve paraşütçü taburlarının tuttuğu bir sırta saldırdı; vahşi göğüs göğse çarpışmalarda deniz piyadeleri mevzilerini korudu, Japonlar 800’ü aşkın ölü verdi. 15 Eylül’de I-19 denizaltısının attığı torpido demeti Wasp uçak gemisini batırdı, North Carolina zırhlısını ve bir muhribi hasara uğrattı. Guadalcanal karada, denizde ve havada bir yıpratma savaşına dönüşmüştü."
            },
            tags: ["pac"]
          },
          {
            d: "12–17",
            h: { en: "The Laconia incident", tr: "Laconia olayı" },
            x: {
              en: "On 12 September U-156 torpedoed the British troopship Laconia off West Africa, then discovered that she was carrying some 1,800 Italian prisoners of war as well as British servicemen and civilians. Her commander, Werner Hartenstein, surfaced to rescue survivors, towing lifeboats under a Red Cross flag and broadcasting an offer of safe passage, but on 16 September an American bomber attacked the U-boats. Admiral Dönitz responded with the “Laconia Order”, forbidding all rescue attempts; some 1,600 people died in the sinking and its aftermath.",
              tr: "12 Eylül’de U-156, Batı Afrika açıklarında İngiliz asker gemisi Laconia’yı torpilledi; sonra geminin İngiliz askerleri ve sivillerin yanı sıra 1.800 kadar İtalyan savaş esiri taşıdığını fark etti. Komutanı Werner Hartenstein kazazedeleri kurtarmak için su yüzüne çıktı, cankurtaran sandallarını Kızılhaç bayrağı altında yedeğe aldı ve güvenli geçiş teklif eden bir yayın yaptı; ama 16 Eylül’de bir Amerikan bombardıman uçağı denizaltılara saldırdı. Amiral Dönitz, her türlü kurtarma girişimini yasaklayan “Laconia Emri”yle karşılık verdi; batışta ve sonrasında 1.600 kadar kişi öldü."
            },
            tags: ["sea"]
          },
          {
            d: "13–27",
            h: { en: "Rattenkrieg: fighting in the streets of Stalingrad", tr: "Rattenkrieg: Stalingrad sokaklarında savaş" },
            x: {
              en: "On 13 September the 6th Army launched its assault on the centre of Stalingrad, where General Vasily Chuikov had just taken command of the 62nd Army; the next day German troops reached the central landing stage, and that night Rodimtsev’s 13th Guards Division began crossing the Volga under fire to hold the riverbank. Around the grain elevator, the railway station and Mamayev Kurgan, the burial mound that dominated the city, positions changed hands again and again; from 27 September Sergeant Yakov Pavlov’s men held a four-storey apartment block for two months. The Germans called it Rattenkrieg, the war of rats: fought room by room, in cellars and sewers, it cancelled their advantage in tanks and aircraft — and the city bearing Stalin’s name became a symbol that neither dictator could afford to lose.",
              tr: "13 Eylül’de 6. Ordu, General Vasiliy Çuykov’un 62. Ordu’nun komutasını daha yeni devraldığı Stalingrad’ın merkezine saldırıya geçti; ertesi gün Alman birlikleri merkezdeki iskeleye ulaştı, o gece Rodimtsev’in 13. Muhafız Tümeni ateş altında Volga’yı geçip nehir kıyısını tutmaya başladı. Tahıl silosu, tren istasyonu ve şehre hâkim höyük Mamayev Kurgan çevresinde mevziler defalarca el değiştirdi; 27 Eylül’den itibaren Çavuş Yakov Pavlov’un adamları dört katlı bir apartmanı iki ay boyunca tuttu. Almanlar buna Rattenkrieg, “sıçanların savaşı” dedi: oda oda, bodrumlarda ve kanalizasyonlarda verilen bu savaş tank ve uçak üstünlüklerini sıfırladı. Stalingrad’ın anlamı da burada yatıyordu: Stalin’in adını taşıyan, Volga’nın petrol ve tahıl yolunu tutan şehir, iki diktatörün de kaybetmeyi göze alamayacağı bir simgeye dönüşmüştü."
            },
            tags: ["east"]
          },
          {
            d: "16–26",
            h: { en: "Ioribaiwa: the Kokoda Track turns", tr: "Ioribaiwa: Kokoda Patikası’nda dönüm noktası" },
            x: {
              en: "On the Kokoda Track across New Guinea’s Owen Stanley Range, the Japanese South Seas Force had pushed Australian militia and veterans back through jungle and mountain mud until, in mid-September, it reached Ioribaiwa Ridge, some 40–50 kilometres from Port Moresby. There, exhausted, starving and at the end of a broken supply line, the Japanese were ordered to withdraw from 24–26 September — their commanders now needed every man for Guadalcanal. The Australians followed them back over the ranges in some of the war’s grimmest fighting, sustained by Papuan carriers who bore supplies forward and the wounded back.",
              tr: "Yeni Gine’nin Owen Stanley Dağları’nı aşan Kokoda Patikası’nda Japon Güney Denizleri Kuvveti, Avustralyalı milisleri ve kıdemli askerleri ormanda ve dağ çamurunda geri iterek Eylül ortasında Port Moresby’ye 40–50 kilometre uzaklıktaki Ioribaiwa Sırtı’na ulaşmıştı. Orada bitkin, aç ve kopmuş bir ikmal hattının ucundaki Japonlara 24–26 Eylül’den itibaren geri çekilme emri verildi; komutanları artık her askere Guadalcanal için ihtiyaç duyuyordu. Avustralyalılar, ön cepheye erzak taşıyıp yaralıları geri getiren Papualı hamallar sayesinde, savaşın en çetin çarpışmalarından bazılarını vererek onları dağların öbür yakasına kadar izledi."
            },
            tags: ["pac"]
          },
          {
            d: "17–19",
            h: { en: "Groves takes over the Manhattan Project", tr: "Groves Manhattan Projesi’nin başına geçiyor" },
            x: {
              en: "On 17 September the army engineer Colonel Leslie Groves — promoted to brigadier general days later — was given command of the Manhattan Engineer District, the atomic-bomb project created in August. Within two days he had bought 1,250 tons of high-grade Congolese uranium ore stored on Staten Island and approved the site at Oak Ridge, Tennessee, for the uranium plants; Los Alamos and Hanford followed. The project would grow to employ some 130,000 people and cost about $2 billion.",
              tr: "17 Eylül’de ordu mühendisi Albay Leslie Groves —birkaç gün sonra tuğgeneralliğe yükseltilecekti— Ağustos’ta kurulan atom bombası projesi Manhattan Mühendislik Bölgesi’nin başına getirildi. İki gün içinde Staten Island’da depolanan 1.250 ton yüksek tenörlü Kongo uranyum cevherini satın aldı ve uranyum tesisleri için Tennessee’deki Oak Ridge arazisini onayladı; ardından Los Alamos ve Hanford geldi. Proje zamanla 130.000 kadar kişiyi istihdam edecek ve yaklaşık 2 milyar dolara mal olacaktı."
            },
            tags: ["sci"]
          },
          {
            d: "30",
            h: { en: "Hitler’s Sportpalast speech", tr: "Hitler’in Sportpalast konuşması" },
            x: {
              en: "Opening the winter relief campaign in Berlin’s Sportpalast, Hitler assured his audience that Stalingrad would be taken and that no power on earth would ever drive the Germans out of it. In the same speech he returned once more to his “prophecy” of 1939, mocking the Jews who, he said, had once laughed at it and would soon laugh no longer. By then the murder he alluded to was being carried out daily at Bełżec, Sobibór, Treblinka and Auschwitz.",
              tr: "Berlin’deki Sportpalast’ta kış yardımı kampanyasını açan Hitler, dinleyicilerine Stalingrad’ın alınacağına ve hiçbir gücün Almanları bir daha oradan çıkaramayacağına dair güvence verdi. Aynı konuşmada 1939’daki “kehaneti”ne bir kez daha döndü ve bir zamanlar ona güldüklerini söylediği Yahudilerin artık gülemeyeceğini söyleyerek alay etti. O tarihte ima ettiği katliam Bełżec’te, Sobibór’da, Treblinka’da ve Auschwitz’te her gün uygulanıyordu."
            },
            tags: ["dip", "hol"]
          }
        ]
      },

      /* ───────────────────────── OCTOBER 1942 ───────────────────────── */
      {
        m: 10,
        title: { en: "Alamein", tr: "El Alameyn" },
        intro: {
          en: "The first V-2 reached the edge of space, Stalingrad’s factories became a killing ground, and at El Alamein and on Guadalcanal the Allies fought the battles that would turn the war.",
          tr: "İlk V-2 uzayın eşiğine ulaştı, Stalingrad’ın fabrikaları bir mezbahaya döndü; El Alameyn’de ve Guadalcanal’da Müttefikler savaşın seyrini değiştirecek muharebelere girişti."
        },
        events: [
          {
            d: "3",
            h: { en: "The first successful V-2 launch", tr: "İlk başarılı V-2 fırlatışı" },
            x: {
              en: "At Peenemünde on the Baltic coast, Wernher von Braun’s team achieved the first fully successful flight of the A4 rocket — later known as the V-2: it climbed to some 85 kilometres, the edge of space, and came down about 190 kilometres downrange. The army’s rocket chief, Walter Dornberger, told his engineers that the spaceship had been born. The weapon it became killed several thousand people in London and Antwerp in 1944–45 — while more prisoners died building it, in the tunnels of Mittelbau-Dora, than were killed by its warheads.",
              tr: "Baltık kıyısındaki Peenemünde’de Wernher von Braun’un ekibi, sonradan V-2 adıyla bilinecek A4 roketinin ilk tam başarılı uçuşunu gerçekleştirdi: roket uzayın eşiği sayılan 85 kilometre kadar yüksekliğe çıktı ve yaklaşık 190 kilometre ileriye düştü. Ordunun roket şefi Walter Dornberger mühendislerine uzay gemisinin doğduğunu söyledi. Dönüştüğü silah 1944–45’te Londra’da ve Anvers’te birkaç bin kişiyi öldürdü; oysa Mittelbau-Dora tünellerinde onu üretirken ölen tutsakların sayısı, savaş başlıklarının öldürdüklerinden fazlaydı."
            },
            tags: ["sci"]
          },
          {
            d: "5",
            h: { en: "Dubno and the second wave of massacres", tr: "Dubno ve ikinci katliam dalgası" },
            x: {
              en: "Near Dubno in Volhynia, the German engineer Hermann Gräbe watched SS men and Ukrainian auxiliaries shoot the town’s Jews family by family at pits beside an airfield; his sworn account, read at Nuremberg in 1946, became one of the most quoted testimonies of the Holocaust. That autumn a second wave of killings destroyed the surviving ghettos of Volhynia, Polesie and western Belarus: in Brest and Pinsk alone tens of thousands of Jews were shot in a few days each. By the end of 1942 the Jewish communities of the occupied Soviet territories had been almost entirely annihilated.",
              tr: "Volhinya’daki Dubno yakınlarında Alman mühendis Hermann Gräbe, SS’lerin ve Ukraynalı yardımcı polislerin kasabanın Yahudilerini bir havaalanının yanındaki çukurların başında aile aile kurşuna dizdiğini gördü; 1946’da Nürnberg’de okunan yeminli ifadesi Holokost’un en çok alıntılanan tanıklıklarından biri oldu. O sonbahar ikinci bir katliam dalgası Volhinya’nın, Polesya’nın ve batı Beyaz Rusya’nın geriye kalan gettolarını yok etti: yalnızca Brest’te ve Pinsk’te birkaç gün içinde on binlerce Yahudi kurşuna dizildi. 1942 sonunda işgal altındaki Sovyet topraklarındaki Yahudi toplulukları neredeyse tamamen yok edilmişti."
            },
            tags: ["hol", "east"]
          },
          {
            d: "11–14",
            h: { en: "Cape Esperance and “the Bombardment”", tr: "Esperance Burnu ve “Bombardıman”" },
            x: {
              en: "On the night of 11–12 October an American cruiser force ambushed a Japanese squadron off Cape Esperance, sinking a cruiser and a destroyer and mortally wounding Admiral Gotō — the first US night victory in the Solomons. Two nights later the battleships Kongō and Haruna steamed into the channel and pounded Henderson Field with nearly a thousand heavy shells, destroying about half its aircraft and most of its fuel. The Marines remembered it simply as “the Bombardment”.",
              tr: "11–12 Ekim gecesi bir Amerikan kruvazör kuvveti Esperance Burnu açıklarında bir Japon filosuna pusu kurarak bir kruvazör ile bir muhribi batırdı ve Amiral Gotō’yu ölümcül biçimde yaraladı: ABD’nin Solomonlar’daki ilk gece zaferiydi bu. İki gece sonra Kongō ve Haruna zırhlıları kanala girip Henderson Field’ı bine yakın ağır mermiyle dövdü; uçakların yaklaşık yarısını ve yakıtın çoğunu yok etti. Deniz piyadeleri o geceyi kısaca “Bombardıman” diye hatırladı."
            },
            tags: ["pac", "sea"]
          },
          {
            d: "14",
            h: { en: "Stalingrad: the battle for the factories", tr: "Stalingrad: fabrikalar için muharebe" },
            x: {
              en: "After regrouping, Paulus threw fresh divisions against the factory district in the north of Stalingrad; on 14 October, after one of the heaviest bombardments of the battle, the Germans took the Dzerzhinsky Tractor Factory and reached the Volga, splitting Chuikov’s 62nd Army. The defenders clung on in the Barrikady gun works, the Red October steel plant and strips of riverbank a few hundred metres deep, supplied nightly by boats crossing the Volga under fire. Hitler, who had declared in the Sportpalast on 30 September that no one would ever drive the Germans out of Stalingrad, was now a prisoner of his own words.",
              tr: "Birliklerini yeniden düzenleyen Paulus, Stalingrad’ın kuzeyindeki fabrika bölgesine taze tümenler sürdü; 14 Ekim’de muharebenin en ağır bombardımanlarından birinin ardından Almanlar Dzerjinski Traktör Fabrikası’nı aldı ve Volga’ya ulaşarak Çuykov’un 62. Ordusu’nu ikiye böldü. Savunanlar Barrikadı top fabrikasında, Kızıl Ekim çelik tesisinde ve birkaç yüz metre derinliğindeki kıyı şeritlerinde tutunmayı sürdürdü; her gece ateş altında Volga’yı geçen teknelerle ikmal ediliyorlardı. 30 Eylül’de Sportpalast’ta hiç kimsenin Almanları Stalingrad’dan çıkaramayacağını ilan etmiş olan Hitler, artık kendi sözlerinin esiriydi."
            },
            tags: ["east"]
          },
          {
            d: "18",
            h: { en: "Hitler’s Commando Order", tr: "Hitler’in Komando Emri" },
            x: {
              en: "Enraged by British commando raids and by reports that German prisoners had been tied up during a raid on the Channel Island of Sark, Hitler issued a secret order that Allied commandos, even in uniform and trying to surrender, were to be killed to the last man. Many were executed under it — among them the survivors of a British glider raid on the Norwegian heavy-water plant in November and Royal Marines captured after the canoe raid on Bordeaux in December. At Nuremberg the order was judged a war crime.",
              tr: "İngiliz komando baskınlarından ve Manş Adaları’ndan Sark’a yapılan bir baskında Alman esirlerin bağlandığı haberinden öfkelenen Hitler, Müttefik komandolarının üniformalı olsalar ve teslim olmaya çalışsalar bile son adamına kadar öldürülmesini emreden gizli bir emir yayımladı. Bu emir uyarınca pek çok kişi idam edildi; aralarında Kasım’da Norveç’teki ağır su tesisine planörle yapılan İngiliz baskınının sağ kalanları ve Aralık’taki Bordeaux kano baskınından sonra yakalanan Kraliyet Deniz Piyadeleri de vardı. Emir Nürnberg’de savaş suçu sayıldı."
            },
            tags: ["west", "dip"]
          },
          {
            d: "23",
            h: { en: "The Second Battle of El Alamein opens", tr: "İkinci El Alameyn Muharebesi başlıyor" },
            x: {
              en: "Having beaten off Rommel’s last offensive at Alam Halfa in early September, Montgomery struck at 21:40 on 23 October: some 900 guns opened the heaviest barrage yet seen in Africa, and the Eighth Army — nearly 200,000 men and more than 1,000 tanks, against some 100,000 Germans and Italians with about 500 tanks — began clearing lanes through the minefields Rommel called his “Devil’s Gardens”. Rommel, on sick leave in Germany, hurried back after his stand-in, General Stumme, died of a heart attack under fire on 24 October. For more than a week the battle ground on as a brutal “dogfight” of attrition around Kidney Ridge and the Snipe outpost, with heavy losses on both sides, until Montgomery was ready to break out.",
              tr: "Eylül başında Rommel’in Alam Halfa’daki son taarruzunu püskürten Montgomery, 23 Ekim saat 21.40’ta darbesini indirdi: 900 kadar top Afrika’da o güne kadar görülmüş en ağır baraj ateşini açtı ve 200.000’e yakın asker ve 1.000’i aşkın tanka sahip 8. Ordu, 500 kadar tankı olan 100.000 kadar Alman ve İtalyan askerine karşı, Rommel’in “Şeytan Bahçeleri” dediği mayın tarlalarında geçitler açmaya başladı. Almanya’da hastalık izninde olan Rommel, yerine bakan General Stumme 24 Ekim’de ateş altında kalp krizinden ölünce aceleyle geri döndü. Muharebe bir haftadan uzun süre, Kidney Sırtı ve Snipe mevzisi çevresinde iki tarafa da ağır kayıplar verdiren acımasız bir yıpratma “boğuşması”na dönüştü; ta ki Montgomery yarma harekâtına hazır olana dek."
            },
            tags: ["med"]
          },
          {
            d: "23–26",
            h: { en: "The battle for Henderson Field", tr: "Henderson Field muharebesi" },
            x: {
              en: "After a gruelling march through the jungle, the Japanese 2nd Division attacked the southern perimeter of Henderson Field on the nights of 23–26 October. Marines and US Army soldiers — among them Lieutenant Colonel Lewis “Chesty” Puller’s battalion and the machine-gunner John Basilone, who won the Medal of Honor — cut down wave after wave; the Japanese lost well over 2,000 dead, the Americans a small fraction of that number. It was the last major Japanese ground offensive on Guadalcanal.",
              tr: "Ormanda yaptığı yorucu bir yürüyüşün ardından Japon 2. Tümeni 23–26 Ekim gecelerinde Henderson Field’ın güney çevresine saldırdı. Aralarında Yarbay Lewis “Chesty” Puller’ın taburu ve Onur Madalyası kazanan makineli tüfekçi John Basilone’un da bulunduğu deniz piyadeleri ve ABD Kara Kuvvetleri askerleri dalga dalga gelen saldırganları biçti; Japonlar 2.000’i epey aşan ölü verdi, Amerikalıların kaybı bunun küçük bir kesriydi. Bu, Guadalcanal’daki son büyük Japon kara taarruzuydu."
            },
            tags: ["pac"]
          },
          {
            d: "26",
            h: { en: "The Battle of the Santa Cruz Islands", tr: "Santa Cruz Adaları Muharebesi" },
            x: {
              en: "North of Guadalcanal, American and Japanese carrier forces clashed again. The Hornet was sunk and the Enterprise damaged, leaving the United States for a time with no undamaged carrier in the Pacific, while two Japanese carriers were badly hit. Tactically a Japanese victory, the battle cost Japan some 150 irreplaceable veteran aircrew — more than it had lost at Midway — and its carriers played no further part in the Guadalcanal campaign.",
              tr: "Guadalcanal’ın kuzeyinde Amerikan ve Japon uçak gemisi kuvvetleri yeniden karşı karşıya geldi. Hornet batırıldı, Enterprise hasar gördü ve ABD bir süre Pasifik’te hasarsız tek bir uçak gemisi bile olmadan kaldı; iki Japon uçak gemisi de ağır darbe aldı. Taktik açıdan bir Japon zaferiydi; ama Japonya’ya yerine konulamayacak 150 kadar kıdemli uçucuya —Midway’de kaybettiğinden fazlasına— mal oldu ve Japon uçak gemileri Guadalcanal seferinde bir daha rol oynamadı."
            },
            tags: ["pac", "sea"]
          }
        ]
      },

      /* ───────────────────────── NOVEMBER 1942 ───────────────────────── */
      {
        m: 11,
        title: { en: "The End of the Beginning", tr: "Başlangıcın Sonu" },
        intro: {
          en: "Within three weeks Rommel was in full retreat, Allied armies landed in North Africa, Vichy France was occupied and its fleet scuttled — and at Stalingrad the Red Army closed its trap around the German 6th Army.",
          tr: "Üç hafta içinde Rommel tam bir geri çekilişe geçti, Müttefik orduları Kuzey Afrika’ya çıktı, Vichy Fransası işgal edildi ve donanması batırıldı; Stalingrad’da ise Kızıl Ordu Alman 6. Ordusu’nun etrafındaki kapanı kapattı."
        },
        events: [
          {
            d: "2–4",
            h: { en: "The Alamein breakthrough", tr: "El Alameyn’de yarma" },
            x: {
              en: "In Operation Supercharge, launched in the early hours of 2 November, New Zealand and British infantry and armour broke through the Axis line at Tel el Aqqaqir. On 3 November Hitler ordered Rommel to show his troops no road other than the one to victory or death; Rommel hesitated, then retreated on 4 November, abandoning much of his Italian infantry and leaving some 30,000 prisoners. In Britain church bells, silent since 1940 except to warn of invasion, rang out on 15 November; at the Mansion House on 10 November Churchill had cautioned: “Now this is not the end. It is not even the beginning of the end. But it is, perhaps, the end of the beginning.”",
              tr: "2 Kasım’ın ilk saatlerinde başlatılan Supercharge Harekâtı’nda Yeni Zelandalı ve İngiliz piyade ve zırhlı birlikleri Tel el Akakir’de Mihver hattını yardı. 3 Kasım’da Hitler, Rommel’e askerlerine zafere ya da ölüme giden yoldan başka yol göstermemesini emretti; Rommel duraksadı, sonra 4 Kasım’da geri çekildi, İtalyan piyadesinin büyük kısmını geride bıraktı ve 30.000 kadar asker esir düştü. İngiltere’de 1940’tan beri yalnızca istila uyarısı için çalınması öngörülen kilise çanları 15 Kasım’da zafer için çaldı; Churchill ise 10 Kasım’da Mansion House’ta uyarmıştı: “Bu son değil. Sonun başlangıcı bile değil. Ama belki de başlangıcın sonu.”"
            },
            tags: ["med", "dip"]
          },
          {
            d: "8",
            h: { en: "Operation Torch", tr: "Meşale Harekâtı" },
            x: {
              en: "Before dawn Anglo-American forces under General Dwight D. Eisenhower landed in Vichy French North Africa around Casablanca, Oran and Algiers — more than 100,000 men in three task forces, one of them sailing directly from the United States. Vichy troops resisted for up to three days; off Casablanca French warships sortied against the American fleet and the unfinished battleship Jean Bart traded fire with USS Massachusetts, until the French squadron was sunk or driven ashore. That evening in Munich, Hitler boasted to the Nazi Party’s old guard that Stalingrad was all but taken, with only a few small pockets left to clear.",
              tr: "General Dwight D. Eisenhower komutasındaki İngiliz-Amerikan kuvvetleri şafaktan önce Vichy yönetimindeki Fransız Kuzey Afrikası’na, Kazablanka, Oran ve Cezayir çevresine çıktı: biri doğrudan ABD’den gelen üç görev kuvvetinde toplam 100.000’i aşkın asker. Vichy birlikleri üç güne kadar direndi; Kazablanka açıklarında Fransız savaş gemileri Amerikan filosuna karşı denize açıldı, tamamlanmamış Jean Bart zırhlısı USS Massachusetts ile ateş teati etti ve Fransız filosu sonunda batırıldı ya da karaya oturtuldu. O akşam Münih’te Hitler, Nazi Partisi’nin eski muhafızlarına Stalingrad’ın neredeyse alındığını, temizlenecek yalnızca birkaç küçük direniş noktası kaldığını söyleyerek böbürlendi."
            },
            tags: ["med", "sea", "dip"]
          },
          {
            d: "11",
            h: { en: "The Capital Tax (Varlık Vergisi)", tr: "Varlık Vergisi" },
            x: {
              en: "The Turkish parliament passed Law No. 4305, the Capital Tax, a one-time levy meant to soak up wartime profits and curb inflation. Assessments were fixed by local commissions without right of appeal, and in practice non-Muslim citizens — Greeks, Armenians and Jews — and foreign nationals were taxed at rates many times those of Muslim Turks of similar wealth. Those unable to pay within weeks had their property seized and auctioned, and from January 1943 more than 1,200 defaulters were sent to labour camps at Aşkale and elsewhere in eastern Anatolia, where at least 21 died; the law was repealed in March 1944, but it had accelerated the transfer of much of Istanbul’s commerce out of minority hands.",
              tr: "TBMM, savaş dönemi kazançlarını emmek ve enflasyonu dizginlemek amacıyla bir defaya mahsus alınacak bir vergi olan 4305 sayılı Varlık Vergisi Kanunu’nu kabul etti. Vergi miktarları itiraz hakkı tanınmadan yerel komisyonlarca belirlendi; uygulamada gayrimüslim vatandaşlar —Rumlar, Ermeniler ve Yahudiler— ile yabancı uyruklular, benzer servete sahip Müslüman Türklerin katbekat üstünde oranlarla vergilendirildi. Birkaç hafta içinde ödeyemeyenlerin mallarına el konup satışa çıkarıldı; Ocak 1943’ten itibaren 1.200’ü aşkın borçlu Aşkale’deki ve Doğu Anadolu’nun başka yerlerindeki çalışma kamplarına gönderildi, en az 21’i orada hayatını kaybetti. Kanun Mart 1944’te kaldırıldı; ama İstanbul ticaretinin büyük bölümünün azınlıkların elinden çıkmasını hızlandırmıştı."
            },
            tags: ["tr", "home"]
          },
          {
            d: "11–27",
            h: { en: "Vichy France occupied; the fleet scuttled at Toulon", tr: "Vichy Fransası işgal ediliyor; filo Toulon’da batırılıyor" },
            x: {
              en: "Admiral Darlan, who happened to be in Algiers, ordered French forces in North Africa to cease fire and was recognised by the Americans as their chief — a cynical “Darlan deal” that caused outrage in Britain and America. On 11 November German and Italian troops occupied the whole of Vichy France in Case Anton, while German forces were already being flown into Tunisia. When German troops reached Toulon on 27 November to seize the French fleet, its crews scuttled it at its moorings: some 77 vessels, including three battleships and seven cruisers, went to the bottom, and only a handful of submarines escaped.",
              tr: "Tesadüfen Cezayir’de bulunan Amiral Darlan, Kuzey Afrika’daki Fransız kuvvetlerine ateşkes emri verdi ve Amerikalılar tarafından onların başı olarak tanındı; Britanya’da ve Amerika’da öfke uyandıran, kinik bir “Darlan pazarlığı”ydı bu. 11 Kasım’da Alman ve İtalyan birlikleri Anton Harekâtı’yla Vichy Fransası’nın tamamını işgal etti; bu arada Alman kuvvetleri havadan Tunus’a taşınmaya başlamıştı. Alman birlikleri 27 Kasım’da Fransız filosunu ele geçirmek için Toulon’a vardığında mürettebat gemileri demirli oldukları yerde batırdı: aralarında üç zırhlı ve yedi kruvazörün de bulunduğu 77 kadar gemi dibi boyladı, yalnızca birkaç denizaltı kaçabildi."
            },
            tags: ["west", "dip", "sea"]
          },
          {
            d: "12–15",
            h: { en: "The Naval Battle of Guadalcanal", tr: "Guadalcanal Deniz Muharebesi" },
            x: {
              en: "In a confused night action on 13 November, American cruisers and destroyers blocked a Japanese force coming to shell Henderson Field; Rear Admirals Daniel Callaghan and Norman Scott were both killed, the cruisers Atlanta and Juneau were lost — Juneau with nearly 700 men, among them the five Sullivan brothers — and the crippled battleship Hiei was sunk by aircraft. On 14 November aircraft from Henderson Field sank seven troop transports, and that night the battleship Washington’s radar-directed guns sank the battleship Kirishima. Japan never again tried to reinforce Guadalcanal on such a scale.",
              tr: "13 Kasım’daki karmakarışık bir gece muharebesinde Amerikan kruvazörleri ve muhripleri, Henderson Field’ı topa tutmaya gelen bir Japon kuvvetinin yolunu kesti; Tuğamiraller Daniel Callaghan ve Norman Scott öldü, Atlanta ve Juneau kruvazörleri kaybedildi —Juneau, aralarında beş Sullivan kardeşin de bulunduğu 700’e yakın denizciyle birlikte battı— ağır yaralı Hiei zırhlısı ise uçaklar tarafından batırıldı. 14 Kasım’da Henderson Field’dan kalkan uçaklar yedi asker nakliye gemisini batırdı; o gece Washington zırhlısının radar güdümlü topları Kirishima zırhlısını batırdı. Japonya bir daha Guadalcanal’a bu ölçekte takviye göndermeyi denemedi."
            },
            tags: ["pac", "sea"]
          },
          {
            d: "19–23",
            h: { en: "Operation Uranus: the 6th Army encircled", tr: "Uranüs Harekâtı: 6. Ordu kuşatılıyor" },
            x: {
              en: "In the early morning of 19 November, in freezing fog, some 3,500 Soviet guns and mortars opened fire north-west of Stalingrad, and the Southwestern and Don Fronts smashed through the Romanian Third Army; the next day the Stalingrad Front attacked from the south, shattering the Romanian Fourth Army. On 23 November the two pincers met at Sovetsky near Kalach on the Don, trapping the German 6th Army, part of the 4th Panzer Army and Romanian units — some 250,000–300,000 men. Göring promised to supply them by air; the pocket needed at least 500 tons a day, and the Luftwaffe would average barely a fifth of that.",
              tr: "19 Kasım sabahı erkenden, dondurucu bir siste, Stalingrad’ın kuzeybatısında 3.500 kadar Sovyet topu ve havanı ateş açtı; Güneybatı ve Don Cepheleri Romen 3. Ordusu’nu yarıp geçti. Ertesi gün Stalingrad Cephesi güneyden saldırarak Romen 4. Ordusu’nu dağıttı. 23 Kasım’da iki kıskaç Don üzerindeki Kalaç yakınlarında, Sovyetski’de birleşti ve Alman 6. Ordusu’nu, 4. Panzer Ordusu’nun bir kısmını ve Romen birliklerini —250.000–300.000 kadar askeri— kuşattı. Göring onları havadan ikmal edeceğine söz verdi; cebin günde en az 500 tona ihtiyacı vardı, Luftwaffe’nin ortalaması bunun ancak beşte birine ulaşacaktı."
            },
            tags: ["east"]
          },
          {
            d: "24–26",
            h: { en: "The truth confirmed — and a ship from Oslo", tr: "Gerçek doğrulanıyor ve Oslo’dan bir gemi" },
            x: {
              en: "On 24 November, after the State Department confirmed the Riegner reports, Rabbi Stephen Wise told the press in Washington that some two million Jews had already been murdered in a campaign of extermination. Two days later the German transport ship Donau left Oslo with 532 Norwegian Jews, arrested by Norwegian police, bound for Stettin and Auschwitz; only nine of them survived the war. That same month the Polish underground courier Jan Karski, who had been smuggled into the Warsaw ghetto and a transit camp near Bełżec, reached London to bear witness to what he had seen.",
              tr: "24 Kasım’da, Dışişleri Bakanlığı’nın Riegner raporlarını doğrulamasının ardından Haham Stephen Wise Washington’da basına iki milyon kadar Yahudinin bir imha kampanyasında çoktan öldürüldüğünü açıkladı. İki gün sonra Alman nakliye gemisi Donau, Norveç polisinin tutukladığı 532 Norveçli Yahudiyi Stettin üzerinden Auschwitz’e götürmek üzere Oslo’dan ayrıldı; bunlardan yalnızca dokuzu savaşın sonunu görebildi. Aynı ay Varşova gettosuna ve Bełżec yakınlarındaki bir transit kampa gizlice sokulmuş olan Polonya yeraltı kuryesi Jan Karski, gördüklerine tanıklık etmek için Londra’ya ulaştı."
            },
            tags: ["hol", "dip"]
          },
          {
            d: "30",
            h: { en: "Tassafaronga", tr: "Tassafaronga" },
            x: {
              en: "On the night of 30 November Rear Admiral Raizō Tanaka’s eight destroyers, running drums of supplies to Guadalcanal, were surprised by an American cruiser force off Tassafaronga. Caught unready, Tanaka turned and fired his long-range “Long Lance” torpedoes: the heavy cruiser Northampton was sunk and Minneapolis, New Orleans and Pensacola were crippled, for the loss of a single Japanese destroyer. It was a tactical humiliation for the US Navy — yet the “Tokyo Express” could no longer keep the island’s starving garrison supplied.",
              tr: "30 Kasım gecesi Guadalcanal’a variller içinde erzak taşıyan Tuğamiral Raizō Tanaka’nın sekiz muhribi, Tassafaronga açıklarında bir Amerikan kruvazör kuvvetine yakalandı. Hazırlıksız yakalanan Tanaka dönüş yaparak uzun menzilli “Long Lance” torpidolarını ateşledi: ağır kruvazör Northampton battı, Minneapolis, New Orleans ve Pensacola ağır yara aldı; Japonların kaybı tek bir muhripti. ABD Donanması için taktik bir rezaletti bu; ama “Tokyo Ekspresi” adadaki aç garnizonu artık besleyemiyordu."
            },
            tags: ["pac", "sea"]
          }
        ]
      },

      /* ───────────────────────── DECEMBER 1942 ───────────────────────── */
      {
        m: 12,
        title: { en: "Winter Storm", tr: "Kış Fırtınası" },
        intro: {
          en: "The relief of Stalingrad failed, the first nuclear reactor went critical in Chicago, and the Allies publicly condemned the extermination of Europe’s Jews — while Bengal slid towards famine.",
          tr: "Stalingrad’ı kurtarma girişimi başarısız oldu, Chicago’da ilk nükleer reaktör kritik hâle geldi, Müttefikler Avrupa Yahudilerinin imhasını kamuoyu önünde kınadı; Bengal ise kıtlığa doğru sürükleniyordu."
        },
        events: [
          {
            d: "1",
            h: { en: "The Beveridge Report", tr: "Beveridge Raporu" },
            x: {
              en: "Sir William Beveridge’s report on Social Insurance and Allied Services proposed a comprehensive system of social security for every citizen and named the five giants to be slain on the road of reconstruction: Want, Disease, Ignorance, Squalor and Idleness. It sold more than 600,000 copies, and people queued outside government bookshops to buy it. The report became the blueprint for Britain’s post-war welfare state — and a promise of what the war was being fought for.",
              tr: "Sir William Beveridge’in Sosyal Sigorta ve Bağlantılı Hizmetler raporu her yurttaş için kapsamlı bir sosyal güvenlik sistemi öneriyor ve yeniden inşa yolunda alt edilmesi gereken beş devi sayıyordu: Yoksulluk, Hastalık, Cehalet, Sefalet ve İşsizlik. Rapor 600.000’i aşkın sattı; insanlar onu almak için devlet kitapçılarının önünde kuyruk oldu. Britanya’nın savaş sonrası refah devletinin planı hâline geldi ve savaşın ne uğruna verildiğine dair bir söz oldu."
            },
            tags: ["home"]
          },
          {
            d: "2",
            h: { en: "Chicago Pile-1: the first chain reaction", tr: "Chicago Pile-1: ilk zincirleme reaksiyon" },
            x: {
              en: "Beneath the west stands of the disused football stadium at the University of Chicago, Enrico Fermi’s team withdrew the last control rod from a pile of graphite blocks and uranium at 15:25, and the world’s first self-sustaining nuclear chain reaction ran for about four and a half minutes. Arthur Compton telephoned the news to James Conant in a prearranged code: “The Italian navigator has landed in the new world.” Asked how the natives were, he replied: “Very friendly.” Chicago Pile-1 showed that plutonium could be produced on an industrial scale — and that an atomic bomb could be built.",
              tr: "Chicago Üniversitesi’nin kullanılmayan futbol stadyumunun batı tribünlerinin altında Enrico Fermi’nin ekibi, saat 15.25’te grafit bloklar ve uranyumdan oluşan bir yığından son kontrol çubuğunu çekti ve dünyanın ilk kendi kendini sürdüren nükleer zincirleme reaksiyonu dört buçuk dakika kadar sürdü. Arthur Compton haberi James Conant’a önceden kararlaştırılmış bir şifreyle telefonda iletti: “İtalyan denizci yeni dünyaya ayak bastı.” Yerlilerin nasıl olduğu sorulunca da “Çok dostça” diye yanıt verdi. Chicago Pile-1, plütonyumun endüstriyel ölçekte üretilebileceğini ve bir atom bombasının yapılabileceğini gösterdi."
            },
            tags: ["sci"]
          },
          {
            d: "9–31",
            h: { en: "Gona taken; Japan decides to abandon Guadalcanal", tr: "Gona alınıyor; Japonya Guadalcanal’ı bırakmaya karar veriyor" },
            x: {
              en: "In New Guinea, Australian troops took Gona on 9 December after weeks of fighting against Japanese bunkers in swamp and jungle, while American and Australian forces closed in on Buna, which fell on 2 January. On 31 December Japan’s Imperial General Headquarters decided to abandon Guadalcanal, where the garrison was starving and wasting away from disease; the survivors would be evacuated by night in February. Japan had begun a retreat in the Pacific that would not end until 1945.",
              tr: "Yeni Gine’de Avustralya birlikleri bataklıkta ve ormanda Japon sığınaklarına karşı haftalarca süren çarpışmaların ardından 9 Aralık’ta Gona’yı aldı; Amerikan ve Avustralya kuvvetleri de 2 Ocak’ta düşecek olan Buna’yı sıkıştırıyordu. 31 Aralık’ta Japon İmparatorluk Genel Karargâhı, garnizonun açlıktan ve hastalıktan eridiği Guadalcanal’ı terk etmeye karar verdi; hayatta kalanlar Şubat’ta geceleri tahliye edilecekti. Japonya Pasifik’te 1945’e kadar sürecek bir geri çekilişe başlamıştı."
            },
            tags: ["pac"]
          },
          {
            d: "12–23",
            h: { en: "Operation Winter Storm fails", tr: "Kış Fırtınası Harekâtı başarısız oluyor" },
            x: {
              en: "On 12 December Manstein launched Operation Winter Storm from Kotelnikovo to break through to the trapped 6th Army, and Hoth’s panzers fought their way to the Myshkova River, less than 50 kilometres from the pocket. Paulus, short of fuel and without Hitler’s permission, did not break out to meet them. On 16 December the Red Army’s Operation Little Saturn smashed the Italian 8th Army on the middle Don, threatening Rostov and the entire German southern wing; on 23 December Manstein had to strip a panzer division from the relief force, and the attempt was abandoned — the last chance for the men in the pocket was gone.",
              tr: "12 Aralık’ta Manstein kuşatılmış 6. Ordu’ya ulaşmak için Kotelnikovo’dan Kış Fırtınası Harekâtı’nı başlattı; Hoth’un panzerleri çarpışa çarpışa cebe 50 kilometreden az mesafedeki Mışkova Nehri’ne kadar ilerledi. Yakıtı kıt olan ve Hitler’den izin alamayan Paulus onları karşılamak için çemberi yarmaya kalkışmadı. 16 Aralık’ta Kızıl Ordu’nun Küçük Satürn Harekâtı orta Don’da İtalyan 8. Ordusu’nu ezdi, Rostov’u ve bütün Alman güney kanadını tehdit etti; 23 Aralık’ta Manstein kurtarma kuvvetinden bir panzer tümenini çekmek zorunda kaldı ve girişimden vazgeçildi. Cepteki askerler için son şans da kaybolmuştu."
            },
            tags: ["east"]
          },
          {
            d: "16",
            h: { en: "The Auschwitz Decree against the Roma", tr: "Romanlara karşı Auschwitz Kararnamesi" },
            x: {
              en: "Heinrich Himmler signed the so-called Auschwitz Decree, ordering the deportation of Sinti and Roma from the German Reich to Auschwitz-Birkenau. From February 1943 some 23,000 men, women and children from across Europe were held there in a separate “Gypsy family camp”, where most died of hunger, disease and gassing. Across occupied Europe the genocide of the Roma claimed an estimated 220,000–500,000 lives.",
              tr: "Heinrich Himmler, Sinti ve Romanların Alman Reich’ından Auschwitz-Birkenau’ya sürülmesini emreden, “Auschwitz Kararnamesi” diye bilinen belgeyi imzaladı. Şubat 1943’ten itibaren Avrupa’nın dört bir yanından getirilen 23.000 kadar erkek, kadın ve çocuk orada ayrı bir “Çingene aile kampı”nda tutuldu; çoğu açlıktan, hastalıktan ve gaz odalarında öldü. İşgal altındaki Avrupa’da Romanlara yönelik soykırım tahminen 220.000–500.000 cana mal oldu."
            },
            tags: ["hol"]
          },
          {
            d: "17",
            h: { en: "The Allies condemn the extermination of the Jews", tr: "Müttefikler Yahudilerin imhasını kınıyor" },
            x: {
              en: "In the House of Commons, Foreign Secretary Anthony Eden read a joint declaration of eleven Allied governments and the French National Committee: the German authorities were “now carrying into effect Hitler’s oft-repeated intention to exterminate the Jewish people in Europe”, and Poland had been made “the principal Nazi slaughterhouse”. The declaration warned that those responsible would not escape retribution, and when Eden had finished the members of the House rose and stood in silence. It promised retribution but no rescue; in occupied Poland the underground Council for Aid to Jews, Żegota, founded on 4 December, was trying to hide Jews at the risk of death.",
              tr: "Avam Kamarası’nda Dışişleri Bakanı Anthony Eden, on bir Müttefik hükümeti ile Fransız Ulusal Komitesi’nin ortak bildirisini okudu: Alman makamları “Hitler’in sık sık dile getirdiği, Avrupa’daki Yahudi halkını yok etme niyetini şimdi uygulamaya koyuyordu” ve Polonya “Nazilerin başlıca mezbahası” hâline getirilmişti. Bildiri sorumluların cezadan kaçamayacağı uyarısında bulunuyordu; Eden okumayı bitirdiğinde milletvekilleri ayağa kalkıp sessizce saygı duruşunda bulundu. Bildiri ceza vaat ediyor ama kurtuluş sunmuyordu; işgal altındaki Polonya’da ise 4 Aralık’ta kurulan yeraltı Yahudilere Yardım Konseyi Żegota, ölümü göze alarak Yahudileri saklamaya çalışıyordu."
            },
            tags: ["hol", "dip"]
          },
          {
            d: "20",
            h: { en: "Bombs on Calcutta; warnings from Bengal", tr: "Kalküta’ya bombalar; Bengal’den uyarılar" },
            x: {
              en: "On the night of 20 December Japanese aircraft bombed Calcutta for the first time, setting off panic and a flight of workers from the city. Bengal was already sliding towards catastrophe: the fall of Burma had cut off rice imports, the British “denial policy” had removed boats and rice stocks from coastal districts for fear of a Japanese invasion, and a cyclone on 16 October had devastated the rice crop of Midnapore. As prices soared and hoarding spread, warnings went largely unheeded; the famine that followed in 1943 killed an estimated 2–3 million people.",
              tr: "20 Aralık gecesi Japon uçakları Kalküta’yı ilk kez bombaladı; şehirde panik çıktı ve işçiler kaçmaya başladı. Bengal zaten felakete doğru kayıyordu: Birmanya’nın düşmesi pirinç ithalatını kesmişti, İngilizlerin “esirgeme politikası” bir Japon istilası korkusuyla kıyı bölgelerindeki tekneleri ve pirinç stoklarını toplatmıştı, 16 Ekim’deki bir kasırga da Midnapur’un pirinç hasadını mahvetmişti. Fiyatlar fırlarken ve stokçuluk yayılırken uyarılar büyük ölçüde kulak ardı edildi; ardından 1943’te gelen kıtlık tahminen 2–3 milyon insanın ölümüne yol açtı."
            },
            tags: ["asia", "home"]
          },
          {
            d: "24",
            h: { en: "Darlan assassinated in Algiers", tr: "Darlan Cezayir’de suikaste kurban gidiyor" },
            x: {
              en: "On Christmas Eve a 20-year-old monarchist, Fernand Bonnier de La Chapelle, shot Admiral Darlan in his headquarters in Algiers; he was tried by a military court and executed within two days. Darlan’s death removed a deeply compromising partner for the Allies, and General Henri Giraud took his place. The rivalry between Giraud and de Gaulle for the leadership of Fighting France would dominate the months ahead.",
              tr: "Noel arifesinde 20 yaşındaki monarşist Fernand Bonnier de La Chapelle, Amiral Darlan’ı Cezayir’deki karargâhında vurdu; askerî mahkemede yargılandı ve iki gün içinde idam edildi. Darlan’ın ölümü Müttefikleri son derece zor durumda bırakan bir ortaktan kurtardı; yerine General Henri Giraud geçti. Giraud ile de Gaulle arasında Savaşan Fransa’nın liderliği için verilecek mücadele sonraki aylara damgasını vuracaktı."
            },
            tags: ["dip", "med"]
          }
        ]
      }
    ]
  });
})();
