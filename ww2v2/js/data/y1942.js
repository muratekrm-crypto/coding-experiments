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
              tr: "Kuala Lumpur 11 Ocak’ta düştü; aynı gün Japon kuvvetleri Tarakan’da ve Selebes’te Hollanda Doğu Hint Adaları’nın istilasına başladı, Yeni Britanya’daki Rabaul da 23 Ocak’ta onu izledi. Bisikletle ilerleyen piyadeler ve hatlarının gerisine yapılan çıkarmalarla sürekli kuşatılan Milletler Topluluğu kuvvetleri yarımada boyunca geri çekildi; 22 Ocak’ta Parit Sulong’da Japon askerleri yaralı 150 kadar Avustralyalı ve Hintli esiri katletti. 31 Ocak’ta son birlikler Singapur adasına giden geçidi aştı ve arkalarından onu havaya uçurdu."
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
              en: "Four days after Singapore fell, 188 aircraft from the same carriers that had struck Pearl Harbor, followed by land-based bombers, attacked Darwin in two raids — the heaviest ever mounted against Australia. Eight ships were sunk in the harbour, the town and airfield were wrecked, and around 240 people were killed. Northern Australia would be bombed some hundred times over the next two years, and Canberra insisted on bringing its divisions home from the Middle East.",
              tr: "Singapur’un düşüşünden dört gün sonra, Pearl Harbor’a saldıran uçak gemilerinden kalkan 188 uçak ve ardından karadan kalkan bombardıman uçakları Darwin’e iki saldırı düzenledi: Avustralya’ya karşı yapılmış en ağır saldırıydı bu. Limanda sekiz gemi batırıldı, kasaba ve havaalanı harap oldu, 240 kadar kişi öldü. Kuzey Avustralya sonraki iki yılda yüz kadar kez bombalanacaktı; Canberra hükümeti de tümenlerinin Orta Doğu’dan geri getirilmesinde ısrar etti."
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
              en: "Japanese troops landed on Java on 1 March, and on 8 March the Dutch command capitulated: the oil of the Indies — the prize for which Japan had gone to war — was in Japanese hands, and some 100,000 European civilians were soon interned in camps. The same day Japanese troops entered Rangoon, abandoned by the British, whose new commander in Burma, General Harold Alexander, had narrowly escaped encirclement north of the city. The loss of Rangoon cut the Burma Road from the sea, severing China’s last overland supply route.",
              tr: "Japon birlikleri 1 Mart’ta Cava’ya çıktı ve 8 Mart’ta Hollanda komutanlığı teslim oldu: Japonya’nın uğruna savaşa girdiği ödül, Hint Adaları’nın petrolü artık Japonların elindeydi; 100.000 kadar Avrupalı sivil çok geçmeden kamplara kapatıldı. Aynı gün Japon birlikleri İngilizlerin terk ettiği Rangun’a girdi; İngilizlerin Birmanya’daki yeni komutanı General Harold Alexander şehrin kuzeyinde kuşatılmaktan kıl payı kurtulmuştu. Rangun’un kaybı Birmanya Yolu’nun denizle bağlantısını keserek Çin’in son kara ikmal yolunu kopardı."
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
              en: "Japanese columns took Lashio on 29 April, cutting the Burma Road, China’s last land link with the outside world, while British, Indian and Chinese troops retreated towards India and Yunnan. Supplies for Chiang Kai-shek now had to be flown from Assam over the eastern Himalayas — “the Hump” — in the most dangerous air-supply operation of the war, which began that April and would cost hundreds of aircraft and crews. China’s isolation deepened just as its armies faced another Japanese offensive.",
              tr: "Japon kolları 29 Nisan’da Lashio’yu alarak Çin’in dış dünyayla son kara bağlantısı olan Birmanya Yolu’nu kesti; İngiliz, Hint ve Çin birlikleri Hindistan’a ve Yunnan’a doğru çekiliyordu. Çang Kay-şek’e gidecek malzeme artık Assam’dan doğu Himalayalar’ın —“Kambur”un— üzerinden uçakla taşınmak zorundaydı: o Nisan başlayan ve yüzlerce uçağa ve mürettebata mal olacak bu hava ikmali, savaşın en tehlikelisiydi. Çin’in yalnızlığı, orduları yeni bir Japon taarruzuyla karşı karşıyayken daha da derinleşti."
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
              tr: "Şifre çözücüler tarafından önceden uyarılan iki Amerikan uçak gemisi grubu, Yeni Gine’deki Port Moresby’ye giden bir çıkarma konvoyunu koruyan Japon kuvvetinin önünü kesti. 7 Mayıs’ta Amerikan uçakları hafif uçak gemisi Shōhō’yu batırdı —ünlü “Bir düz güverte eksildi!” telsiz anonsu bu anın ürünüdür— ve 8 Mayıs’ta ana uçak gemisi kuvvetleri birbirini vurdu: Lexington kaybedildi, Yorktown hasar gördü; Shōkaku ağır yara aldı, Zuikaku ise hava grubunun büyük kısmını yitirdi. Karşı tarafların gemilerinin birbirini hiç görmediği ilk deniz muharebesiydi bu; taktik açıdan berabere biten muharebe Port Moresby çıkarmasını geri çevirdi ve iki Japon uçak gemisini yaklaşan Midway muharebesinin dışında bıraktı."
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
              tr: "İngiltere’den paraşütle indirilmiş iki Çekoslovak asker, Jozef Gabčík ile Jan Kubiš, Prag’da bir virajda Reinhard Heydrich’in üstü açık otomobiline pusu kurdu; Gabčík’in Sten tabancası tutukluk yaptı, ama Kubiš’in bombası Heydrich’i yaraladı ve Heydrich 4 Haziran’da aldığı yaralardan öldü. Reich Güvenlik Ana Dairesi’nin şefi, Eylül 1941’den beri Bohemya ve Moravya Reich Koruyucu Vekili ve Wannsee Konferansı’nın başkanı olan Heydrich, Holokost’un başlıca örgütleyicilerinden biriydi. Genel Valilik’teki katliam programı, genellikle onun anısına verildiği kabul edilen “Reinhard Harekâtı” adıyla anılır oldu; programın ikinci kampı Sobibór o ay Yahudileri gazla öldürmeye başlamıştı."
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
      }
      /*@@MONTHS@@*/
    ]
  });
})();
