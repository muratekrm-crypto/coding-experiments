/* The Second World War, month by month — 1942 (DATA-B). ES5, IIFE, loads in any order. */
(function () {
  var W = window.WW2 = window.WW2 || {};
  W.years = W.years || [];
  W.years.push({
    y: 1942,
    title: { en: "High Tide and Turning", tr: "Doruk ve Dönüm" },
    intro: {
      en: "In the first half of 1942 the Axis reached the height of its power, from the Channel to the Volga and from Burma to the Aleutians. In the second half the tide began to turn, at Midway and Guadalcanal, at El Alamein and in the rubble of Stalingrad. It was also the deadliest year of the Holocaust, when the death camps of occupied Poland murdered millions. Neutral Türkiye lived on bread rations and, late in the year, imposed a Capital Tax that fell hardest on its non-Muslim citizens.",
      tr: "1942’nin ilk yarısında Mihver, Manş’tan Volga’ya, Birmanya’dan Aleut Adaları’na uzanan gücünün doruğuna ulaştı. İkinci yarıda ise Midway’de ve Guadalcanal’da, El Alameyn’de ve Stalingrad’ın yıkıntıları arasında savaşın seyri değişmeye başladı. 1942 aynı zamanda Holokost’un en ölümcül yılıydı; işgal altındaki Polonya’daki ölüm kamplarında milyonlarca insan öldürüldü. Tarafsız Türkiye ekmek karnesiyle geçindi ve yılın sonlarına doğru, en ağır yükü gayrimüslim yurttaşlarına bindiren Varlık Vergisi’ni çıkardı."
    },
    months: [
      {
        m: 1,
        title: { en: "United Nations, Wannsee", tr: "Birleşmiş Milletler ve Wannsee" },
        intro: {
          en: "Twenty-six nations signed the Declaration by United Nations, binding themselves to fight the Axis together until victory. Japanese armies drove down Malaya and into Burma, and U-boats began sinking ships within sight of the American coast. At a villa by a Berlin lake, senior officials met to coordinate the murder of Europe’s Jews.",
          tr: "Yirmi altı ülke Birleşmiş Milletler Beyannamesi’ni imzalayarak Mihver’e karşı zafere kadar birlikte savaşmayı taahhüt etti. Japon orduları Malaya boyunca güneye indi ve Birmanya’ya girdi; denizaltılar Amerikan kıyılarının görüş mesafesinde gemi batırmaya başladı. Berlin’de bir göl kıyısındaki villada üst düzey yetkililer, Avrupa Yahudilerinin öldürülmesini eşgüdümlemek için toplandı."
        },
        why: {
          en: "The Declaration by United Nations created the coalition, and the name, under which the war would be won and the post-war order built. The Wannsee Conference did not decide on the murder of the Jews, which was already under way, but it harnessed the whole machinery of the German state to carrying it out across Europe.",
          tr: "Birleşmiş Milletler Beyannamesi, savaşın kazanılacağı ve savaş sonrası düzenin kurulacağı koalisyonu da, onun adını da yarattı. Wannsee Konferansı Yahudilerin öldürülmesine karar vermedi, çünkü cinayetler zaten sürüyordu; ama Alman devletinin bütün aygıtını bu işin Avrupa çapında yürütülmesine koştu."
        },
        events: [
          {
            d: "1",
            h: { en: "The Declaration by United Nations", tr: "Birleşmiş Milletler Beyannamesi" },
            x: {
              en: "In Washington, Roosevelt, Churchill, the Soviet ambassador Maxim Litvinov and China’s foreign minister T. V. Soong signed the Declaration by United Nations, and 22 more governments added their signatures the next day. Each pledged to use its full resources against the Axis members it was fighting and not to make a separate peace, and all endorsed the principles of the Atlantic Charter. At the Arcadia conference, which lasted until 14 January, the Americans and British also confirmed that Germany would be defeated first and set up a Combined Chiefs of Staff.",
              tr: "Washington’da Roosevelt, Churchill, Sovyet büyükelçisi Maksim Litvinov ve Çin Dışişleri Bakanı T. V. Soong Birleşmiş Milletler Beyannamesi’ni imzaladı; ertesi gün 22 hükümet daha imzasını ekledi. Her biri savaştığı Mihver devletlerine karşı bütün kaynaklarını seferber etmeyi ve ayrı barış yapmamayı taahhüt etti; hepsi Atlantik Bildirisi’nin ilkelerini benimsedi. 14 Ocak’a kadar süren Arcadia Konferansı’nda Amerikalılar ve İngilizler ayrıca önce Almanya’nın yenilmesi ilkesini teyit etti ve bir Birleşik Kurmay Başkanları Komitesi kurdu."
            },
            tags: ["dip"]
          },
          {
            d: "5",
            h: { en: "Stalin overreaches; Leningrad starves", tr: "Stalin fazla yükleniyor; Leningrad açlıkla boğuşuyor" },
            x: {
              en: "At a meeting of the Soviet high command on 5 January, Stalin, overconfident after the victory before Moscow, ordered a general offensive along the entire front. The Red Army regained more ground and in February surrounded some 95,000 Germans at Demyansk, who were then supplied by air, but its strength was spread too thin, and by the spring the offensive had stalled with huge losses. In besieged Leningrad, meanwhile, roughly 100,000 people a month were dying in January and February.",
              tr: "5 Ocak’ta Sovyet başkomutanlığının toplantısında, Moskova önündeki zaferden sonra aşırı özgüvene kapılan Stalin bütün cephe boyunca genel bir taarruz emretti. Kızıl Ordu bir miktar daha toprak geri aldı ve şubatta Demyansk’ta 95.000 kadar Alman askerini kuşattı; bu askerler havadan ikmal edildi. Ama Kızıl Ordu’nun gücü fazla dağılmıştı ve taarruz ilkbaharda ağır kayıplarla tıkandı. Kuşatma altındaki Leningrad’da ise ocak ve şubat aylarında ayda aşağı yukarı 100.000 kişi ölüyordu."
            },
            tags: ["east", "home"]
          },
          {
            d: "6",
            h: { en: "Targets that seemed impossible", tr: "İmkânsız görünen hedefler" },
            x: {
              en: "In his State of the Union address Roosevelt set production goals for 1942 that stunned even his own officials — 60,000 aircraft, 45,000 tanks and 8 million tons of merchant shipping — with far higher targets for 1943. A War Production Board was set up on 16 January to direct the conversion of industry, and on 10 February the last civilian car for the duration rolled off an American assembly line. Not every target was met in 1942, but by 1944 the United States was building nearly 100,000 aircraft a year.",
              tr: "Roosevelt, Birliğin Durumu konuşmasında 1942 için kendi yetkililerini bile şaşkına çeviren üretim hedefleri açıkladı. 60.000 uçak, 45.000 tank ve 8 milyon ton ticaret gemisi üretilecek, 1943’te bu hedefler çok daha yükseltilecekti. 16 Ocak’ta sanayinin savaş üretimine geçişini yönetmek üzere Savaş Üretim Kurulu kuruldu; 10 Şubat’ta Amerikan montaj hatlarından savaş bitene dek son sivil otomobil çıktı. Hedeflerin hepsine 1942’de ulaşılamadı, ama 1944’te ABD yılda 100.000’e yakın uçak üretiyordu."
            },
            tags: ["sci", "home"]
          },
          {
            d: "11–31",
            h: { en: "Malaya lost; Burma invaded", tr: "Malaya kaybediliyor; Birmanya işgal ediliyor" },
            x: {
              en: "In Malaya, Japanese troops moving fast on bicycles, light tanks and landing craft drove the British, Indian and Australian defenders down the peninsula; Kuala Lumpur fell on 11 January, and on 31 January the last defenders crossed the causeway to Singapore island and blew a gap in it behind them. On 20 January the Japanese Fifteenth Army crossed from Thailand into southern Burma, aiming for Rangoon, the port through which supplies reached China along the Burma Road. On 23 January Japanese forces also seized Rabaul in New Britain, which became their great base in the South Pacific.",
              tr: "Malaya’da bisikletler, hafif tanklar ve çıkarma botlarıyla hızla ilerleyen Japon birlikleri İngiliz, Hint ve Avustralyalı savunucuları yarımada boyunca güneye sürdü; Kuala Lumpur 11 Ocak’ta düştü, 31 Ocak’ta son savunucular Singapur adasına geçti ve adayı ana karaya bağlayan set yolunu arkalarından havaya uçurdu. 20 Ocak’ta Japon 15. Ordusu Tayland’dan Birmanya’nın güneyine girdi; hedefi, Çin’e giden ikmalin Birmanya Yolu’na aktarıldığı Rangun limanıydı. 23 Ocak’ta Japon kuvvetleri Yeni Britanya’daki Rabaul’u da ele geçirdi; burası Güney Pasifik’teki büyük üsleri olacaktı."
            },
            tags: ["pac", "asia"]
          },
          {
            d: "12",
            h: { en: "U-boats off the American coast", tr: "Amerikan kıyılarında denizaltılar" },
            x: {
              en: "In Operation Drumbeat a handful of long-range U-boats began attacking shipping off the east coast of North America; on 14 January the tanker Norness was sunk within sight of Long Island. Coastal cities kept their lights on, silhouetting ships for the submarines, and the US Navy was slow to introduce convoys. In the first half of 1942 U-boats sank hundreds of ships in American waters, a period their crews called the second happy time.",
              tr: "Davul Vuruşu Harekâtı’nda (Paukenschlag) bir avuç uzun menzilli denizaltı Kuzey Amerika’nın doğu kıyısı açıklarında gemilere saldırmaya başladı; 14 Ocak’ta Norness tankeri Long Island’ın görüş mesafesinde batırıldı. Kıyı kentleri ışıklarını karartmadı; bu ışıklar önlerinden geçen gemilerin siluetini denizaltılara hedef tahtası gibi sundu. ABD Donanması da konvoy sistemine geçmekte ağır davrandı. 1942’nin ilk yarısında denizaltılar Amerikan sularında yüzlerce gemi batırdı; denizaltıcılar bu döneme ikinci mutlu dönem adını verdi."
            },
            tags: ["sea"]
          },
          {
            d: "14",
            h: { en: "Bread on ration in Türkiye", tr: "Türkiye’de ekmek karneye bağlanıyor" },
            x: {
              en: "Bread rationing began in Istanbul on 14 January and in Ankara three days later; adults were allowed 375 grams a day, heavy labourers 750 grams and small children half the adult ration. Poor harvests, the call-up of hundreds of thousands of farmers and hoarding had driven prices up, and queues formed outside bakeries. The ration was cut further in the spring, and bread cards stayed in use until 1946.",
              tr: "Ekmek karnesi uygulaması 14 Ocak’ta İstanbul’da, üç gün sonra Ankara’da başladı; yetişkinlere günde 375 gram, ağır işçilere 750 gram, küçük çocuklara ise yetişkin tayınının yarısı kadar ekmek veriliyordu. Kötü hasatlar, yüz binlerce çiftçinin askere alınması ve istifçilik fiyatları yükseltmiş, fırınların önünde kuyruklar oluşmuştu. Tayın ilkbaharda daha da azaltıldı ve ekmek karnesi 1946’ya kadar yürürlükte kaldı."
            },
            tags: ["tr", "home"]
          },
          {
            d: "20",
            h: { en: "The Wannsee Conference", tr: "Wannsee Konferansı" },
            x: {
              en: "Fifteen senior officials of the SS, the Nazi party and the state ministries met for about 90 minutes at a villa by the Wannsee lake in Berlin, chaired by Reinhard Heydrich, to coordinate what they called the final solution of the Jewish question. The minutes, kept in euphemistic language by Adolf Eichmann, listed some 11 million Jews in every country of Europe, neutral and enemy states included, among them 55,500 in European Türkiye; they were to be deported east and worked to death, and any survivors were to be dealt with accordingly, a euphemism for murder. Four days earlier, deportations from the Łódź ghetto to the gas vans of Chełmno had begun.",
              tr: "SS’in, Nazi partisinin ve devlet bakanlıklarının on beş üst düzey yöneticisi, Reinhard Heydrich başkanlığında Berlin’de Wannsee gölü kıyısındaki bir villada yaklaşık 90 dakika toplandı ve kendi deyişleriyle Yahudi sorununun nihai çözümünü eşgüdümledi. Adolf Eichmann’ın örtmeceli bir dille tuttuğu tutanak, tarafsız ve düşman devletler dâhil Avrupa’nın bütün ülkelerindeki 11 milyon kadar Yahudiyi ülke ülke sıralıyordu; bunların 55.500’ü Türkiye’nin Avrupa topraklarındaydı. Yahudiler doğuya sürülecek, ağır işlerde çalıştırılarak tüketilecek, sağ kalanlara da gereği yapılacaktı; bu son ifade, öldürmenin örtmeceli adıydı. Dört gün önce Łódź gettosundan Chełmno’nun gaz kamyonlarına sürgünler başlamıştı."
            },
            tags: ["hol", "tr"]
          },
          {
            d: "21",
            h: { en: "Rommel strikes back", tr: "Rommel karşılık veriyor" },
            x: {
              en: "Only weeks after retreating to El Agheila, Rommel attacked again with fresh tanks landed at Tripoli, catching the overstretched Eighth Army off balance. Benghazi fell on 28–29 January, and the British fell back to a line at Gazala, west of Tobruk. Both sides then paused to rebuild their strength for the spring.",
              tr: "El Agheila’ya çekilmesinin üzerinden yalnızca birkaç hafta geçmişken Rommel, Trablusgarp’a çıkarılan yeni tanklarla yeniden saldırdı ve ikmal hatları fazla uzamış 8. Ordu’yu hazırlıksız yakaladı. Bingazi 28–29 Ocak’ta düştü ve İngilizler Tobruk’un batısındaki Gazala hattına çekildi. Ardından iki taraf da ilkbahara kadar güç toplamak için soluklandı."
            },
            tags: ["med"]
          }
        ]
      },
      {
        m: 2,
        title: { en: "Singapore and the Struma", tr: "Singapur ve Struma" },
        intro: {
          en: "Singapore, the fortress on which British power in Asia rested, surrendered after a week of fighting, and Japanese bombers struck Darwin in northern Australia. In the United States an executive order opened the way to removing Japanese Americans from the West Coast. Off Şile, near the mouth of the Bosphorus, a Soviet submarine sank the refugee ship Struma, and in Ankara a bomb meant for the German ambassador exploded on a boulevard.",
          tr: "Britanya’nın Asya’daki gücünün dayandığı kale Singapur bir haftalık çarpışmadan sonra teslim oldu; Japon bombardıman uçakları Avustralya’nın kuzeyindeki Darwin’i vurdu. ABD’de bir başkanlık kararnamesi Japon kökenli Amerikalıların Batı Kıyısı’ndan uzaklaştırılmasının yolunu açtı. İstanbul Boğazı’nın ağzına yakın Şile açıklarında bir Sovyet denizaltısı mülteci gemisi Struma’yı batırdı; Ankara’da ise Alman büyükelçisini hedef alan bir bomba bir bulvarın ortasında patladı."
        },
        why: {
          en: "The fall of Singapore was the largest surrender in British military history and destroyed the myth of European invincibility in Asia. The Struma, whose passengers were refused both by British-ruled Palestine and by Türkiye, became a symbol of a world that had closed its doors to Jews fleeing Europe.",
          tr: "Singapur’un düşüşü İngiliz askerî tarihinin en büyük teslimiyetiydi ve Asya’da Avrupalıların yenilmezliği efsanesini yıktı. Yolcularını ne İngiliz yönetimindeki Filistin’in ne de Türkiye’nin kabul ettiği Struma, Avrupa’dan kaçan Yahudilere kapılarını kapatmış bir dünyanın simgesi oldu."
        },
        events: [
          {
            d: "1",
            h: { en: "Bletchley goes blind", tr: "Bletchley kör kalıyor" },
            x: {
              en: "The U-boat command began using a new version of its Enigma cipher machine, fitted with a fourth rotor, for its Atlantic boats. For the next ten months Bletchley Park could not read the U-boats’ signals, a blackout that coincided with the heaviest Allied shipping losses of the war. The break back into the code in December would owe much to papers seized from a sinking U-boat.",
              tr: "Denizaltı komutanlığı Atlantik’teki denizaltıları için Enigma şifre makinesinin dördüncü bir rotorla donatılmış yeni bir modelini kullanmaya başladı. Sonraki on ay boyunca Bletchley Park denizaltıların telsiz mesajlarını okuyamadı; bu karanlık dönem, Müttefiklerin savaştaki en ağır gemi kayıplarıyla çakıştı. Aralıkta şifrenin yeniden kırılmasında batmakta olan bir denizaltıdan ele geçirilen belgeler büyük rol oynayacaktı."
            },
            tags: ["sci", "sea"]
          },
          {
            d: "8",
            h: { en: "Speer takes over German armaments", tr: "Alman silahlanması Speer’e geçiyor" },
            x: {
              en: "Fritz Todt, the armaments minister, died when his plane crashed just after taking off from Hitler’s headquarters at Rastenburg, and Hitler appointed his architect, Albert Speer, in his place. Speer centralised production planning and took credit for a rapid rise in German arms output in 1942, later celebrated as an armaments miracle. Historians such as Adam Tooze have shown that much of it rested on reforms already under way and on the ruthless exploitation of forced labour.",
              tr: "Silahlanma Bakanı Fritz Todt, uçağı Hitler’in Rastenburg’daki karargâhından kalktıktan hemen sonra düşünce hayatını kaybetti; Hitler yerine mimarı Albert Speer’i atadı. Speer üretim planlamasını merkezileştirdi ve 1942’de Alman silah üretimindeki hızlı artışı kendine mal etti; bu artış sonradan silahlanma mucizesi diye yüceltildi. Adam Tooze gibi tarihçiler, bunun büyük ölçüde önceden başlamış reformlara ve zorla çalıştırılan işçilerin acımasızca sömürülmesine dayandığını göstermiştir."
            },
            tags: ["sci", "home"]
          },
          {
            d: "8–15",
            h: { en: "The fall of Singapore", tr: "Singapur’un düşüşü" },
            x: {
              en: "Japanese troops crossed the Johor Strait on the night of 8 February and fought their way across Singapore island, seizing the reservoirs that supplied the city’s water. On 15 February General Arthur Percival surrendered some 80,000 British, Indian and Australian soldiers to General Tomoyuki Yamashita, whose own force was smaller; Churchill later wrote of it as the worst disaster and largest capitulation in British history. Within days the Japanese began the Sook Ching, a massacre of Chinese men in Singapore whose victims are estimated at 25,000 to 50,000.",
              tr: "Japon birlikleri 8 Şubat gecesi Johor Boğazı’nı geçti ve kentin suyunu sağlayan su depolarını ele geçirerek Singapur adasında ilerledi. 15 Şubat’ta General Arthur Percival, kendi kuvveti daha küçük olan General Tomoyuki Yamashita’ya 80.000 kadar İngiliz, Hint ve Avustralyalı askerle teslim oldu; Churchill daha sonra bunu İngiliz tarihinin en kötü felaketi ve en büyük teslimiyeti diye andı. Birkaç gün içinde Japonlar, Singapur’daki Çinli erkeklere yönelik Sook Ching katliamını başlattı; kurbanların sayısı 25.000 ile 50.000 arasında tahmin ediliyor."
            },
            tags: ["pac", "asia"]
          },
          {
            d: "11–13",
            h: { en: "The Channel Dash", tr: "Manş’tan kaçış" },
            x: {
              en: "The battleships Scharnhorst and Gneisenau and the heavy cruiser Prinz Eugen left Brest and steamed up the English Channel in daylight, past Dover, under a strong fighter umbrella. British attacks were late and scattered, and six Swordfish torpedo planes were shot down with the loss of most of their crews. A British newspaper called it the most humiliating episode in home waters since the 17th century, yet strategically the ships had withdrawn from the Atlantic.",
              tr: "Scharnhorst ve Gneisenau muharebe gemileri ile ağır kruvazör Prinz Eugen Brest’ten ayrıldı ve güçlü bir avcı uçağı şemsiyesi altında, güpegündüz Manş Denizi’nden geçerek Dover önünden kuzeye yol aldı. İngiliz saldırıları geç ve dağınık kaldı; altı Swordfish torpido uçağı düşürüldü ve mürettebatlarının çoğu öldü. Bir İngiliz gazetesi bunu 17. yüzyıldan beri kendi sularında yaşanan en onur kırıcı olay diye niteledi; oysa stratejik açıdan gemiler Atlas Okyanusu’ndan çekilmiş oluyordu."
            },
            tags: ["sea", "air"]
          },
          {
            d: "19",
            h: { en: "Darwin bombed", tr: "Darwin bombalanıyor" },
            x: {
              en: "Two raids by some 240 Japanese aircraft, many from the carriers that had struck Pearl Harbor, hit the northern Australian port of Darwin, sinking ships in the harbour and wrecking the airfield. About 240 people were killed, the heaviest loss of life from a single attack on Australian soil. The raids fed fears of invasion, although Japan’s leaders soon ruled out a landing in Australia as beyond their strength.",
              tr: "Birçoğu Pearl Harbor’a saldıran uçak gemilerinden kalkan 240 kadar Japon uçağının iki baskını Avustralya’nın kuzeyindeki Darwin limanını vurdu; limandaki gemiler batırıldı, havaalanı harap oldu. Yaklaşık 240 kişi öldü; bu, Avustralya topraklarına yapılmış tek bir saldırıda yaşanan en büyük can kaybıydı. Baskınlar istila korkusunu körükledi; oysa Japon yöneticiler, Avustralya’ya çıkarma yapmayı çok geçmeden güçlerini aşan bir iş sayarak bir kenara bıraktı."
            },
            tags: ["pac", "air"]
          },
          {
            d: "19",
            h: { en: "Executive Order 9066", tr: "9066 sayılı kararname" },
            x: {
              en: "Roosevelt signed an order allowing the army to exclude any person from designated military areas. Under it some 120,000 people of Japanese ancestry on the West Coast, two-thirds of them American citizens, were forced from their homes and businesses, and most were sent to remote camps behind barbed wire. No Japanese American was ever convicted of espionage or sabotage during the war, and in 1988 the United States formally apologised.",
              tr: "Roosevelt, orduya belirlenen askerî bölgelerden herhangi bir kişiyi uzaklaştırma yetkisi veren bir kararname imzaladı. Buna dayanarak Batı Kıyısı’ndaki, üçte ikisi Amerikan vatandaşı 120.000 kadar Japon kökenli insan evlerinden ve işlerinden koparıldı; çoğu uzak bölgelerdeki dikenli telli kamplara gönderildi. Savaş boyunca hiçbir Japon kökenli Amerikalı casusluk ya da sabotajdan mahkûm olmadı; ABD 1988’de resmen özür diledi."
            },
            tags: ["home"]
          },
          {
            d: "24",
            h: { en: "The Struma", tr: "Struma" },
            x: {
              en: "The Struma, a decrepit, overcrowded former cattle boat carrying Jewish refugees from Romania, had reached Istanbul on 15 December 1941 with a broken engine. For ten weeks its passengers were kept aboard in the harbour, because Britain refused them entry to Palestine and Türkiye would not let them land; only a handful were allowed ashore. On 23 February Turkish police towed the ship, still without power, out into the Black Sea, and early on 24 February the Soviet submarine Shch-213 torpedoed it off Şile. Some 780 refugees, about 100 of them children, and 10 crew died; there was a single survivor, 19-year-old David Stoliar.",
              tr: "Romanya’dan Yahudi mültecileri taşıyan, eskiden hayvan taşımakta kullanılmış köhne ve aşırı kalabalık bir tekne olan Struma, motoru arızalı hâlde 15 Aralık 1941’de İstanbul’a varmıştı. İngiltere yolcuların Filistin’e girmesine izin vermediği, Türkiye de onları karaya çıkarmadığı için mülteciler on hafta boyunca limanda, gemide tutuldu; yalnızca bir avuç kişinin karaya çıkmasına izin verildi. 23 Şubat’ta Türk polisi hâlâ motoru çalışmayan gemiyi Karadeniz’e çekip bıraktı ve 24 Şubat sabahı erken saatlerde Sovyet denizaltısı Shch-213 gemiyi Şile açıklarında torpilledi. Aralarında 100 kadar çocuğun bulunduğu yaklaşık 780 mülteci ve 10 mürettebat öldü; hayatta kalan tek kişi 19 yaşındaki David Stoliar’dı."
            },
            tags: ["tr", "hol", "sea"]
          },
          {
            d: "24",
            h: { en: "A bomb for von Papen", tr: "Von Papen’e bomba" },
            x: {
              en: "On the morning of 24 February, as Ambassador Franz von Papen and his wife walked along Atatürk Boulevard in Ankara, a bomb exploded some 17 metres away, killing the man carrying it; the Papens were only slightly hurt. Turkish police traced the plot to two officials of the Soviet trade mission and two Turkish accomplices, whom a Turkish court convicted in June; after the Cold War, former Soviet intelligence officers confirmed that the NKVD had organised the attack. The affair strained relations between Ankara and Moscow at a delicate moment.",
              tr: "24 Şubat sabahı Büyükelçi Franz von Papen ve eşi Ankara’da Atatürk Bulvarı’nda yürürken 17 metre kadar ötede bir bomba patladı ve onu taşıyan adamı öldürdü; Papen çifti hafif yaralarla kurtuldu. Türk polisi komplonun izini Sovyet ticaret temsilciliğinden iki görevliye ve iki Türk suç ortağına kadar sürdü; bir Türk mahkemesi dördünü de haziranda mahkûm etti. Soğuk Savaş’tan sonra eski Sovyet istihbaratçıları da saldırıyı NKVD’nin düzenlediğini doğruladı. Olay, Ankara ile Moskova arasındaki ilişkileri hassas bir anda gerdi."
            },
            tags: ["tr", "dip"]
          }
        ]
      },
      {
        m: 3,
        title: { en: "Operation Reinhard Begins", tr: "Reinhard Operasyonu Başlıyor" },
        intro: {
          en: "The first of the Operation Reinhard death camps, Bełżec, began murdering the Jews of the Lublin district and Galicia, and the first transports of Jews from Slovakia and France left for Auschwitz. Java surrendered and Rangoon fell, completing the collapse of the Allied position in Southeast Asia. Britain began burning German cities by night, and commandos wrecked the great dock at Saint-Nazaire.",
          tr: "Reinhard Operasyonu ölüm kamplarının ilki olan Bełżec, Lublin bölgesi ve Galiçya Yahudilerini öldürmeye başladı; Slovakya’dan ve Fransa’dan ilk Yahudi kafileleri Auschwitz’e doğru yola çıktı. Cava teslim oldu, Rangun düştü ve Müttefiklerin Güneydoğu Asya’daki konumu tümüyle çöktü. İngiltere geceleri Alman şehirlerini yakmaya başladı, komandolar da Saint-Nazaire’deki büyük havuzu kullanılmaz hâle getirdi."
        },
        why: {
          en: "March 1942 opened the most intense phase of the Holocaust. The historian Christopher Browning has pointed out that in mid-March 1942 some 75–80% of the Holocaust’s eventual victims were still alive, and that eleven months later the proportions had been reversed.",
          tr: "Mart 1942, Holokost’un en yoğun evresini başlattı. Tarihçi Christopher Browning’in belirttiği gibi, Mart 1942’nin ortasında Holokost’un nihai kurbanlarının %75–80 kadarı henüz hayattaydı; on bir ay sonra ise oranlar tersine dönmüştü."
        },
        events: [
          {
            d: "1",
            h: { en: "The Dutch East Indies fall", tr: "Hollanda Doğu Hint Adaları düşüyor" },
            x: {
              en: "In the Battle of the Java Sea on 27 February a mixed Dutch, British, American and Australian squadron under Rear-Admiral Karel Doorman was destroyed while trying to stop a Japanese invasion convoy, and Doorman went down with his flagship; on 1 March the cruisers USS Houston and HMAS Perth were sunk in the Sunda Strait. Japanese troops landed on Java, and on 8–9 March the Dutch forces surrendered. Japan now held the oil of Borneo and Sumatra, the main prize of its southern offensive, and some 100,000 European civilians, most of them Dutch, were soon interned in camps.",
              tr: "27 Şubat’taki Cava Denizi Muharebesi’nde, bir Japon çıkarma konvoyunu durdurmaya çalışan Tuğamiral Karel Doorman komutasındaki karma Hollanda, İngiliz, Amerikan ve Avustralya filosu yok edildi ve Doorman amiral gemisiyle birlikte sulara gömüldü; 1 Mart’ta USS Houston ve HMAS Perth kruvazörleri Sunda Boğazı’nda batırıldı. Japon birlikleri Cava’ya çıktı ve 8–9 Mart’ta Hollanda kuvvetleri teslim oldu. Japonya artık güney taarruzunun asıl ödülü olan Borneo ve Sumatra petrolünü elinde tutuyordu; çoğu Hollandalı 100.000 kadar Avrupalı sivil kısa sürede kamplara kapatıldı."
            },
            tags: ["pac", "sea"]
          },
          {
            d: "7–8",
            h: { en: "Rangoon falls; the Cripps mission", tr: "Rangun düşüyor; Cripps heyeti" },
            x: {
              en: "The British evacuated Rangoon on 7 March and Japanese troops entered the next day, cutting the Burma Road at its source. British, Indian and Burmese troops, soon joined by Chinese armies under the American general Joseph Stilwell, began a long retreat northward. In India the British cabinet sent Sir Stafford Cripps to offer Indian leaders self-government after the war in return for support during it, and the Congress party rejected the offer in April.",
              tr: "İngilizler 7 Mart’ta Rangun’u boşalttı, Japon birlikleri ertesi gün şehre girdi ve Birmanya Yolu’nu kaynağında kesti. İngiliz, Hint ve Birman birlikleri, kısa süre sonra Amerikalı General Joseph Stilwell komutasındaki Çin ordularının da katılmasıyla kuzeye doğru uzun bir geri çekilmeye başladı. Hindistan’da ise İngiliz kabinesi, savaşta destek karşılığında Hint liderlere savaştan sonra özyönetim teklif etmek üzere Sir Stafford Cripps’i gönderdi; Kongre Partisi teklifi nisanda reddetti."
            },
            tags: ["asia", "dip"]
          },
          {
            d: "11",
            h: { en: "“I shall return”", tr: "“Geri döneceğim”" },
            x: {
              en: "On Roosevelt’s orders General Douglas MacArthur left Corregidor by torpedo boat on the night of 11 March and reached Australia on 17 March, leaving General Jonathan Wainwright in command of the besieged troops on Bataan and Corregidor. On 20 March, at Terowie, a small railway station in South Australia, he told reporters that the President had ordered him to break through the Japanese lines, and added, “I came through and I shall return.” The promise became a rallying cry in the occupied Philippines.",
              tr: "Roosevelt’in emriyle General Douglas MacArthur 11 Mart gecesi bir torpido botuyla Corregidor’dan ayrıldı ve 17 Mart’ta Avustralya’ya ulaştı; Bataan ve Corregidor’daki kuşatılmış birliklerin komutasını General Jonathan Wainwright’a bıraktı. 20 Mart’ta Güney Avustralya’daki küçük Terowie istasyonunda gazetecilere, Başkan’ın kendisine Japon hatlarını yarıp geçmesini emrettiğini anlattı ve “Aşıp geldim ve geri döneceğim.” dedi. Bu söz işgal altındaki Filipinler’de bir direniş parolasına dönüştü."
            },
            tags: ["pac"]
          },
          {
            d: "17",
            h: { en: "Bełżec", tr: "Bełżec" },
            x: {
              en: "At Bełżec, a small railway town in the south-east of the General Government, the SS began gassing Jews in a camp built for nothing but killing and staffed largely by men from the T4 programme. The first victims came from the Lublin ghetto, then from Lviv and dozens of other Galician towns; by the end of the year some 434,000 people had been sent there, and only a handful survived. It was the first camp of Operation Reinhard, the plan to murder the Jews of occupied Poland, later named after Reinhard Heydrich.",
              tr: "Genel Valilik’in güneydoğusundaki küçük bir demiryolu kasabası olan Bełżec’te SS, yalnızca öldürmek için kurulmuş ve personeli büyük ölçüde T4 programından gelen bir kampta Yahudileri gazla öldürmeye başladı. İlk kurbanlar Lublin gettosundan, ardından Lviv’den ve Galiçya’nın onlarca kasabasından geldi; yıl sonuna kadar oraya 434.000 kadar insan gönderildi ve yalnızca bir avuç kişi hayatta kaldı. Bu, işgal altındaki Polonya Yahudilerini öldürme planı olan ve sonradan Reinhard Heydrich’in adı verilen Reinhard Operasyonu’nun ilk kampıydı."
            },
            tags: ["hol"]
          },
          {
            d: "25–27",
            h: { en: "The first transports to Auschwitz", tr: "Auschwitz’e ilk kafileler" },
            x: {
              en: "On 25 March a train left Poprad in Slovakia carrying 999 young Jewish women to Auschwitz, the first mass transport organised by Eichmann’s office; the Slovak government paid Germany 500 Reichsmarks for every Jew deported. On 27 March the first transport of Jews from France left for Auschwitz. In the same weeks a farmhouse in the woods at Birkenau, converted into a gas chamber and known as Bunker 1, was put into use.",
              tr: "25 Mart’ta Slovakya’daki Poprad’dan 999 genç Yahudi kadını taşıyan bir tren Auschwitz’e doğru yola çıktı; bu, Eichmann’ın dairesinin düzenlediği ilk toplu sürgündü ve Slovak hükümeti sürülen her Yahudi için Almanya’ya 500 Reichsmark ödüyordu. 27 Mart’ta Fransa’dan Yahudileri taşıyan ilk kafile Auschwitz’e hareket etti. Aynı haftalarda Birkenau’daki ormanlıkta, Bunker 1 diye bilinen ve gaz odasına dönüştürülmüş bir çiftlik evi kullanılmaya başlandı."
            },
            tags: ["hol"]
          },
          {
            d: "28",
            h: { en: "The raid on Saint-Nazaire", tr: "Saint-Nazaire baskını" },
            x: {
              en: "The old destroyer HMS Campbeltown, packed with explosives and disguised as a German ship, rammed the gates of the Normandie dock at Saint-Nazaire, the only dry dock on the Atlantic coast big enough to take the battleship Tirpitz. Commandos stormed ashore to wreck the dock machinery, and later that morning the Campbeltown blew up, putting the dock out of action for the rest of the war. Of some 600 men who took part, 169 were killed and more than 200 captured; five Victoria Crosses were awarded.",
              tr: "Patlayıcıyla doldurulup bir Alman gemisi kılığına sokulan eski destroyer HMS Campbeltown, Atlantik kıyısında Tirpitz muharebe gemisini alabilecek büyüklükteki tek kuru havuz olan Saint-Nazaire’deki Normandie havuzunun kapılarına bindirdi. Komandolar havuzun makinelerini tahrip etmek için karaya çıktı; aynı sabahın ilerleyen saatlerinde Campbeltown infilak etti ve havuzu savaşın sonuna kadar kullanılmaz hâle getirdi. Harekâta katılan 600 kadar askerden 169’u öldü, 200’den fazlası esir düştü; beş Viktorya Haçı verildi."
            },
            tags: ["west", "sea"]
          },
          {
            d: "28–29",
            h: { en: "Lübeck burns", tr: "Lübeck yanıyor" },
            x: {
              en: "On the night of 28–29 March Bomber Command set fire to the medieval centre of the Hanseatic port of Lübeck, chosen by Air Marshal Arthur Harris because its narrow streets and timber-framed houses would burn. More than 300 people were killed and thousands made homeless, in the first great success of the area-bombing directive issued in February. The town lay beyond the range of the new Gee radio navigation aid, first used over Essen earlier in the month, but on a moonlit night its position near the coast made it easy to find. Hitler ordered revenge raids on historic English towns, which became known as the Baedeker raids.",
              tr: "28’i 29 Mart’a bağlayan gece Bombardıman Komutanlığı, Hansa limanı Lübeck’in ortaçağdan kalma merkezini ateşe verdi; Hava Mareşali Arthur Harris burayı, dar sokakları ve ahşap iskeletli evleri kolayca yanacağı için seçmişti. 300’ü aşkın kişi öldü, binlercesi evsiz kaldı; bu, şubatta çıkarılan alan bombardımanı yönergesinin ilk büyük başarısıydı. Kent, aynı ay Essen üzerinde ilk kez kullanılan Gee radyo seyrüsefer sisteminin menzili dışındaydı, ama ay ışıklı bir gecede kıyıya yakınlığı sayesinde kolayca bulundu. Hitler İngiltere’nin tarihî kentlerine misilleme baskınları emretti; bunlar Baedeker baskınları diye anıldı."
            },
            tags: ["air", "home", "sci"]
          }
        ]
      },
      {
        m: 4,
        title: { en: "Bataan and Doolittle", tr: "Bataan ve Doolittle" },
        intro: {
          en: "On Bataan the largest American-led force ever to surrender laid down its arms, and its prisoners were driven north on a death march. Sixteen American bombers flying from an aircraft carrier struck Tokyo. Malta, among the most heavily bombed places on earth, received the George Cross, and Hitler set out his plan for a summer offensive toward the oil of the Caucasus.",
          tr: "Bataan’da, Amerikan komutası altında teslim olmuş en büyük kuvvet silah bıraktı ve esirleri bir ölüm yürüyüşüyle kuzeye sürüldü. Bir uçak gemisinden kalkan on altı Amerikan bombardıman uçağı Tokyo’yu vurdu. Dünyanın en yoğun bombalanan yerlerinden biri olan Malta’ya George Haçı verildi; Hitler de Kafkasya petrolüne yönelecek bir yaz taarruzunun planını belirledi."
        },
        why: {
          en: "The Doolittle raid did little damage, but it persuaded Japan’s commanders to push their defensive perimeter outward, and so led them to Midway. Bataan and the death march became for Americans a symbol of Japanese brutality toward prisoners, while in China the Japanese took savage revenge on the regions that had sheltered the raiders.",
          tr: "Doolittle baskını pek az hasar verdi; ama Japon komutanları savunma çemberlerini dışarıya doğru genişletmeye ikna etti ve böylece onları Midway’e götürdü. Bataan ve ölüm yürüyüşü Amerikalılar için Japonların esirlere yönelik vahşetinin simgesi oldu; Çin’de ise Japonlar baskıncılara sığınak olan bölgelerden acımasızca öç aldı."
        },
        events: [
          {
            d: "1–30",
            h: { en: "Transit ghettos in the Lublin district", tr: "Lublin bölgesinde geçiş gettoları" },
            x: {
              en: "Through the spring, trains brought tens of thousands of Jews from Germany, Austria, the Protectorate of Bohemia and Moravia and Slovakia to small transit ghettos in the Lublin district, such as Izbica and Piaski, whose own Jewish inhabitants had just been deported to Bełżec to make room. Most of the newcomers were sent on to Bełżec and Sobibór within weeks. Few of them lived to see the end of the year.",
              tr: "İlkbahar boyunca trenler Almanya’dan, Avusturya’dan, Bohemya-Moravya Protektorası’ndan ve Slovakya’dan on binlerce Yahudiyi Lublin bölgesindeki Izbica ve Piaski gibi küçük geçiş gettolarına getirdi; bu gettoların kendi Yahudi sakinleri yer açmak için az önce Bełżec’e sürülmüştü. Yeni gelenlerin çoğu da birkaç hafta içinde Bełżec’e ve Sobibór’a gönderildi. Aralarından pek azı yılın sonunu görebildi."
            },
            tags: ["hol"]
          },
          {
            d: "1–30",
            h: { en: "Germany tightens its belt", tr: "Almanya kemerleri sıkıyor" },
            x: {
              en: "In April the German authorities made the first serious cuts since the start of the war to the rations of bread, meat and fats, and discontent spread among the public. To restore them, Berlin set out to squeeze more food from occupied Poland and Ukraine, a policy that some historians link to the acceleration of the murder of the Jews in the General Government.",
              tr: "Nisanda Alman makamları, savaşın başından beri ilk kez ekmek, et ve yağ tayınlarında ciddi kesintiye gitti ve halk arasında hoşnutsuzluk yayıldı. Tayınları yeniden yükseltmek için Berlin işgal altındaki Polonya’dan ve Ukrayna’dan daha fazla gıda sökmeye girişti; bazı tarihçiler bu politikayı Genel Valilik’teki Yahudi katliamının hızlandırılmasıyla ilişkilendirir."
            },
            tags: ["home"]
          },
          {
            d: "5",
            h: { en: "Directive No. 41", tr: "41 Sayılı Direktif" },
            x: {
              en: "Hitler issued the plan for the summer campaign in the east, later code-named Case Blue. The main effort would be in the south, where German armies were to destroy the Soviet forces west of the Don, reach the Volga at Stalingrad and seize the oilfields of the Caucasus. Germany needed oil to go on fighting, and hoped at the same time to deprive the Soviet Union of it.",
              tr: "Hitler doğudaki yaz seferinin planını yayımladı; bu plana sonradan Mavi Harekâtı (Fall Blau) adı verildi. Ana ağırlık güneyde olacaktı; Alman orduları Don’un batısındaki Sovyet kuvvetlerini yok edecek, Stalingrad’da Volga’ya ulaşacak ve Kafkasya’nın petrol yataklarını ele geçirecekti. Almanya’nın savaşı sürdürmek için petrole ihtiyacı vardı; aynı zamanda Sovyetler Birliği’ni petrolden yoksun bırakmayı umuyordu."
            },
            tags: ["east"]
          },
          {
            d: "5–9",
            h: { en: "Japanese carriers in the Indian Ocean", tr: "Hint Okyanusu’nda Japon uçak gemileri" },
            x: {
              en: "Admiral Nagumo’s carrier force, which had struck Pearl Harbor, raided Ceylon, bombing Colombo on Easter Sunday, 5 April, and Trincomalee on 9 April. Its aircraft sank the heavy cruisers Cornwall and Dorsetshire and the small carrier Hermes, and the British Eastern Fleet withdrew to East Africa. Churchill feared for India’s sea lanes, but the Japanese fleet turned back east.",
              tr: "Pearl Harbor’a saldıran Amiral Nagumo’nun uçak gemisi kuvveti Seylan’a akın etti; 5 Nisan Paskalya Pazarı’nda Kolombo’yu, 9 Nisan’da Trincomalee’yi bombaladı. Uçakları Cornwall ve Dorsetshire ağır kruvazörlerini ve küçük uçak gemisi Hermes’i batırdı; İngiliz Doğu Filosu Doğu Afrika’ya çekildi. Churchill Hindistan’ın deniz yolları için kaygılandı, ama Japon filosu doğuya geri döndü."
            },
            tags: ["sea", "asia"]
          },
          {
            d: "9",
            h: { en: "Bataan and the death march", tr: "Bataan ve ölüm yürüyüşü" },
            x: {
              en: "Starving and ravaged by malaria, some 76,000 American and Filipino troops on the Bataan peninsula surrendered on 9 April, the largest surrender in American military history. Driven north on foot for some 100 km in tropical heat and then crammed into freight cars, prisoners who fell behind were beaten, bayoneted or shot; between 500 and 650 Americans and some 5,000–18,000 Filipinos died on the march. Thousands more died in the following weeks at Camp O’Donnell.",
              tr: "Açlıktan ve sıtmadan kırılan 76.000 kadar Amerikan ve Filipinli asker 9 Nisan’da Bataan Yarımadası’nda teslim oldu; bu, Amerikan askerî tarihinin en büyük teslimiyetiydi. Tropik sıcakta 100 kilometre kadar yaya olarak kuzeye sürülen, ardından yük vagonlarına tıkılan esirlerden geride kalanlar dövüldü, süngülendi ya da vuruldu; yürüyüşte 500–650 Amerikalı ile 5.000–18.000 kadar Filipinli öldü. Sonraki haftalarda Camp O’Donnell kampında binlercesi daha öldü."
            },
            tags: ["pac"]
          },
          {
            d: "15",
            h: { en: "The George Cross for Malta", tr: "Malta’ya George Haçı" },
            x: {
              en: "King George VI awarded the George Cross to the island of Malta, in the spring of 1942 one of the most heavily bombed places on earth, as German and Italian aircraft tried to knock out the base that preyed on Rommel’s supply lines. Food, fuel and ammunition ran desperately short, and convoys were cut to pieces on the way. The award, the highest civilian decoration for gallantry, honoured the whole population.",
              tr: "Kral VI. George, 1942 ilkbaharında dünyanın en yoğun bombalanan yerlerinden biri olan Malta adasına George Haçı’nı verdi; Alman ve İtalyan uçakları, Rommel’in ikmal hatlarını vuran bu üssü etkisiz hâle getirmeye çalışıyordu. Yiyecek, yakıt ve cephane korkunç ölçüde azalmıştı; konvoylar yolda paramparça ediliyordu. Sivillere verilen en yüksek cesaret nişanı olan bu madalya bütün ada halkını onurlandırıyordu."
            },
            tags: ["med", "air", "home"]
          },
          {
            d: "18",
            h: { en: "The Doolittle raid", tr: "Doolittle baskını" },
            x: {
              en: "Sixteen B-25 bombers under Lieutenant-Colonel James Doolittle took off from the carrier USS Hornet more than 1,000 km from Japan and bombed Tokyo, Yokohama, Nagoya and other cities, killing about 50 people. None of the planes could land back on the carrier. Fifteen came down in China as their crews bailed out or crash-landed, and one landed near Vladivostok, where the Soviets interned its crew; most of the airmen survived with the help of Chinese civilians. In revenge, Japanese forces launched a campaign in Zhejiang and Jiangxi provinces in which an estimated 250,000 Chinese civilians were killed.",
              tr: "Yarbay James Doolittle komutasındaki on altı B-25 bombardıman uçağı, Japonya’ya 1.000 kilometreden fazla uzaklıktaki USS Hornet uçak gemisinden havalanıp Tokyo’yu, Yokohama’yı, Nagoya’yı ve başka şehirleri bombaladı; yaklaşık 50 kişi öldü. Uçakların hiçbiri uçak gemisine geri inemezdi. On beşi, mürettebatları paraşütle atlayınca ya da zorunlu iniş yapınca Çin’de düştü, biri de Vladivostok yakınlarına indi ve Sovyetler mürettebatını enterne etti; havacıların çoğu Çinli sivillerin yardımıyla kurtuldu. Japon kuvvetleri öç almak için Zhejiang ve Jiangxi eyaletlerinde bir sefer başlattı; bu seferde 250.000 kadar Çinli sivilin öldürüldüğü tahmin ediliyor."
            },
            tags: ["pac", "air", "asia"]
          },
          {
            d: "29",
            h: { en: "The Burma Road cut; over the Hump", tr: "Birmanya Yolu kesiliyor; Tümsek’in üzerinden" },
            x: {
              en: "Japanese troops took Lashio on 29 April, cutting the Burma Road, while the British and Chinese forces in Burma fell back toward India and China. From now on China could be supplied only by air, from Assam in India to Kunming over the eastern ranges of the Himalayas, a dangerous route the pilots called the Hump. The airlift, begun that month, would carry hundreds of thousands of tons of supplies by the end of the war, at the cost of hundreds of aircraft and their crews.",
              tr: "Japon birlikleri 29 Nisan’da Lashio’yu alarak Birmanya Yolu’nu kesti; Birmanya’daki İngiliz ve Çin kuvvetleri Hindistan’a ve Çin’e doğru çekiliyordu. Çin’e artık yalnızca havadan, Hindistan’daki Assam’dan Himalayaların doğu sıradağları üzerinden Kunming’e uzanan ve pilotların Tümsek (Hump) dediği tehlikeli bir hatla malzeme ulaştırılabiliyordu. O ay başlayan hava köprüsü savaşın sonuna kadar yüz binlerce ton malzeme taşıyacak, bunun bedelini de yüzlerce uçak ve mürettebatla ödeyecekti."
            },
            tags: ["asia", "air"]
          }
        ]
      },
      {
        m: 5,
        title: { en: "Coral Sea, Kerch and Cologne", tr: "Mercan Denizi, Kerç ve Köln" },
        intro: {
          en: "In the Coral Sea the first battle between aircraft carriers turned back a Japanese invasion force bound for Port Moresby, while Corregidor surrendered. In the east the Red Army suffered two disasters, on the Kerch peninsula and south of Kharkiv. Britain sent a thousand bombers against Cologne in a single night, and in Prague Czech parachutists fatally wounded Reinhard Heydrich.",
          tr: "Mercan Denizi’nde uçak gemileri arasındaki ilk muharebe, Port Moresby’ye giden bir Japon çıkarma kuvvetini geri çevirdi; Corregidor ise teslim oldu. Doğuda Kızıl Ordu, Kerç Yarımadası’nda ve Harkov’un güneyinde iki felaket yaşadı. İngiltere tek bir gecede bin bombardıman uçağını Köln’e gönderdi; Prag’da Çek paraşütçüler Reinhard Heydrich’i ölümcül biçimde yaraladı."
        },
        why: {
          en: "The Coral Sea checked Japan’s southward advance for the first time and kept two of its large carriers out of the battle of Midway a month later. The Soviet defeats at Kerch and Kharkiv, by contrast, opened the way for Germany’s summer offensive toward Stalingrad and the Caucasus.",
          tr: "Mercan Denizi, Japonya’nın güneye ilerleyişini ilk kez durdurdu ve büyük uçak gemilerinden ikisini bir ay sonraki Midway Muharebesi’nin dışında bıraktı. Kerç ve Harkov’daki Sovyet yenilgileri ise Almanya’nın Stalingrad’a ve Kafkasya’ya yönelen yaz taarruzunun yolunu açtı."
        },
        events: [
          {
            d: "1–31",
            h: { en: "Sobibór", tr: "Sobibór" },
            x: {
              en: "In the forests near the Bug river the SS opened a second Operation Reinhard camp at Sobibór, staffed, like Bełżec, by veterans of the T4 programme and by auxiliary guards recruited from Soviet prisoners of war and trained at Trawniki. From early May trains brought Jews from the Lublin district and soon from Germany, Austria, Slovakia and the Protectorate; by the end of the year some 100,000 people had been murdered there. In the occupied Netherlands, meanwhile, Jews were ordered to wear the yellow star from 3 May.",
              tr: "Bug Irmağı yakınlarındaki ormanlarda SS, Reinhard Operasyonu’nun ikinci kampını Sobibór’da açtı; Bełżec’te olduğu gibi personel, T4 programının deneyimli adamlarından ve Sovyet savaş esirlerinden devşirilip Trawniki’de eğitilmiş yardımcı muhafızlardan oluşuyordu. Mayıs başından itibaren trenler Lublin bölgesinden, çok geçmeden Almanya’dan, Avusturya’dan, Slovakya’dan ve Protektora’dan Yahudileri getirdi; yıl sonuna kadar orada 100.000 kadar insan öldürüldü. Bu arada işgal altındaki Hollanda’da Yahudilere 3 Mayıs’tan itibaren sarı yıldız takma zorunluluğu getirildi."
            },
            tags: ["hol"]
          },
          {
            d: "4–8",
            h: { en: "The Battle of the Coral Sea", tr: "Mercan Denizi Muharebesi" },
            x: {
              en: "Warned by codebreakers, two American carrier groups met a Japanese force covering an invasion convoy bound for Port Moresby in New Guinea. In the first naval battle in which the opposing ships never sighted each other, aircraft sank the light carrier Shōhō and damaged Shōkaku, while the Americans lost the carrier Lexington. Tactically it was close to a draw, but the invasion convoy turned back and Port Moresby was saved.",
              tr: "Şifre çözücülerin uyarısıyla iki Amerikan uçak gemisi grubu, Yeni Gine’deki Port Moresby’ye giden bir çıkarma konvoyunu koruyan Japon kuvvetiyle karşılaştı. Karşılıklı gemilerin birbirini hiç görmediği ilk deniz muharebesinde uçaklar hafif uçak gemisi Shōhō’yu batırdı ve Shōkaku’yu hasara uğrattı; Amerikalılar ise Lexington uçak gemisini kaybetti. Taktik açıdan sonuç beraberliğe yakındı, ama çıkarma konvoyu geri döndü ve Port Moresby kurtuldu."
            },
            tags: ["pac", "sea"]
          },
          {
            d: "6",
            h: { en: "Corregidor surrenders", tr: "Corregidor teslim oluyor" },
            x: {
              en: "After weeks of bombardment and a Japanese landing on the night of 5 May, General Jonathan Wainwright surrendered the fortress island of Corregidor in Manila Bay and, under Japanese pressure, all American forces in the Philippines. Some 11,000 men went into captivity. Many Filipinos and Americans escaped to the hills and fought on as guerrillas.",
              tr: "Haftalarca süren bombardımanın ve 5 Mayıs gecesi yapılan bir Japon çıkarmasının ardından General Jonathan Wainwright, Manila Körfezi’ndeki Corregidor ada kalesini ve Japon baskısıyla Filipinler’deki bütün Amerikan kuvvetlerini teslim etti. 11.000 kadar asker esir düştü. Pek çok Filipinli ve Amerikalı dağlara kaçarak gerilla olarak savaşmayı sürdürdü."
            },
            tags: ["pac"]
          },
          {
            d: "8–19",
            h: { en: "Disaster at Kerch", tr: "Kerç felaketi" },
            x: {
              en: "In Operation Bustard Hunt, Erich von Manstein’s Eleventh Army, with massive air support, broke through the Soviet Crimean Front on the narrow Kerch peninsula on 8 May. Within eleven days three Soviet armies were destroyed; the Germans claimed some 170,000 prisoners, and only part of the Soviet force escaped across the strait to the Taman peninsula. With Kerch lost, the besieged fortress of Sevastopol stood alone.",
              tr: "Toy Kuşu Avı (Trappenjagd) Harekâtı’nda Erich von Manstein’ın güçlü hava desteğine sahip 11. Ordusu, 8 Mayıs’ta dar Kerç Yarımadası’nda Sovyet Kırım Cephesi’ni yardı. On bir gün içinde üç Sovyet ordusu yok edildi; Almanlar 170.000 kadar esir aldıklarını açıkladı ve Sovyet kuvvetlerinin ancak bir bölümü boğazı geçip Taman Yarımadası’na kaçabildi. Kerç kaybedilince kuşatma altındaki Sivastopol kalesi yapayalnız kaldı."
            },
            tags: ["east"]
          },
          {
            d: "12–28",
            h: { en: "The Kharkiv trap", tr: "Harkov tuzağı" },
            x: {
              en: "On 12 May Marshal Semyon Timoshenko launched an offensive from the Izium salient to retake Kharkiv. The Germans, who had been preparing their own attack in the same area, struck the southern flank of the salient on 17 May, and by 23 May three Soviet armies were encircled. By the end of the month the Red Army had lost some 270,000 men killed, wounded or captured, and the road to the Don lay open.",
              tr: "12 Mayıs’ta Mareşal Semyon Timoşenko Harkov’u geri almak için İzyum çıkıntısından bir taarruz başlattı. Aynı bölgede kendi saldırılarını hazırlayan Almanlar 17 Mayıs’ta çıkıntının güney kanadına yüklendi ve 23 Mayıs’a gelindiğinde üç Sovyet ordusu kuşatılmıştı. Ay sonunda Kızıl Ordu ölü, yaralı ve esir olarak 270.000 kadar asker kaybetmişti; Don’a giden yol açılmıştı."
            },
            tags: ["east"]
          },
          {
            d: "26",
            h: { en: "Gazala and Bir Hakeim", tr: "Gazala ve Bir Hakeim" },
            x: {
              en: "Rommel attacked the Gazala line, swinging his armour round its southern end. At Bir Hakeim, the southern anchor of the line, some 3,700 Free French troops under General Marie-Pierre Koenig held out for two weeks against repeated attacks before breaking out on the night of 10–11 June. Their stand became a symbol of the rebirth of French arms, and the time it bought helped the Eighth Army regroup.",
              tr: "Rommel, zırhlı birliklerini güney ucundan dolandırarak Gazala hattına saldırdı. Hattın güney dayanağı Bir Hakeim’de General Marie-Pierre Koenig komutasındaki 3.700 kadar Özgür Fransız askeri tekrar tekrar gelen saldırılara iki hafta direndi ve 10’u 11 Haziran’a bağlayan gece çemberi yararak çıktı. Direnişleri Fransız ordusunun yeniden doğuşunun simgesi oldu ve kazandırdığı zaman 8. Ordu’nun toparlanmasına yardım etti."
            },
            tags: ["med"]
          },
          {
            d: "27",
            h: { en: "Heydrich attacked in Prague", tr: "Prag’da Heydrich’e suikast" },
            x: {
              en: "Jozef Gabčík and Jan Kubiš, Czechoslovak soldiers parachuted in from Britain, ambushed Reinhard Heydrich’s open car at a bend in a Prague street. Gabčík’s gun jammed, but a grenade thrown by Kubiš wounded Heydrich, who died on 4 June. The Nazi terror that followed cost well over a thousand Czech lives.",
              tr: "İngiltere’den paraşütle indirilmiş Çekoslovak askerleri Jozef Gabčík ve Jan Kubiš, Prag’da bir sokak dönemecinde Reinhard Heydrich’in üstü açık otomobilini pusuya düşürdü. Gabčík’in silahı tutukluk yaptı, ama Kubiš’in attığı bir el bombası Heydrich’i yaraladı; Heydrich 4 Haziran’da öldü. Ardından gelen Nazi terörü binden fazla Çek’in canına mal oldu."
            },
            tags: ["home", "hol"]
          },
          {
            d: "30–31",
            h: { en: "A thousand bombers over Cologne", tr: "Köln üzerinde bin bombardıman uçağı" },
            x: {
              en: "Air Marshal Harris sent 1,047 bombers against Cologne, scraping together aircraft from training units to reach the magic number. Concentrated in a single stream, they passed over the city in about 90 minutes; some 470 people were killed and about 45,000 bombed out, while 41 aircraft were lost. The raid was above all a demonstration, meant to win resources for Bomber Command and to show the Soviets and the Americans that Britain was striking at Germany.",
              tr: "Hava Mareşali Harris, sihirli sayıya ulaşmak için eğitim birliklerinden bile uçak toplayarak 1.047 bombardıman uçağını Köln’e gönderdi. Tek bir akın hâlinde toplanan uçaklar şehrin üzerinden yaklaşık 90 dakikada geçti; 470 kadar kişi öldü, 45.000 kadar kişi evsiz kaldı, 41 uçak kaybedildi. Baskın her şeyden önce bir gövde gösterisiydi; Bombardıman Komutanlığı’na kaynak kazandırmayı, Sovyetlere ve Amerikalılara da İngiltere’nin Almanya’yı vurduğunu göstermeyi amaçlıyordu."
            },
            tags: ["air", "home"]
          }
        ]
      },
      {
        m: 6,
        title: { en: "Midway", tr: "Midway" },
        intro: {
          en: "Within minutes on the morning of 4 June, American dive-bombers off Midway atoll wrecked three Japanese carriers, and a fourth that afternoon, turning the Pacific war. In the desert Rommel took Tobruk and drove into Egypt, and in the east Germany opened its summer offensive. In Czechoslovakia the village of Lidice was wiped out, and in Amsterdam a thirteen-year-old girl began a diary.",
          tr: "4 Haziran sabahı Midway mercan adası açıklarında Amerikan pike bombardıman uçakları birkaç dakika içinde üç Japon uçak gemisini, öğleden sonra da dördüncüsünü vurarak Pasifik savaşının seyrini değiştirdi. Çölde Rommel Tobruk’u aldı ve Mısır’a girdi; doğuda Almanya yaz taarruzunu başlattı. Çekoslovakya’da Lidice köyü yeryüzünden silindi, Amsterdam’da ise on üç yaşında bir kız günlük tutmaya başladı."
        },
        why: {
          en: "Midway destroyed the core of Japan’s carrier force and ended its ability to take the offensive at will in the Pacific. Tobruk’s fall, which Churchill learned of in the White House, brought Rommel within reach of Alexandria and the Suez Canal, while Case Blue set the German armies on the road to Stalingrad.",
          tr: "Midway, Japonya’nın uçak gemisi kuvvetinin çekirdeğini yok etti ve Pasifik’te istediği zaman taarruza geçme gücüne son verdi. Churchill’in haberini Beyaz Saray’da aldığı Tobruk’un düşüşü Rommel’i İskenderiye’ye ve Süveyş Kanalı’na yaklaştırdı; Mavi Harekâtı ise Alman ordularını Stalingrad yoluna soktu."
        },
        events: [
          {
            d: "4–7",
            h: { en: "The Battle of Midway", tr: "Midway Muharebesi" },
            x: {
              en: "Forewarned by codebreakers who had worked out that the Japanese target was Midway, Admiral Chester Nimitz placed three carriers north-east of the atoll. On 4 June, after waves of American torpedo planes had been shot down, dive-bombers from Enterprise and Yorktown struck the carriers Akagi, Kaga and Sōryū within minutes of each other shortly after 10.20 a.m., leaving them ablaze; Hiryū, whose aircraft crippled Yorktown, was hit that afternoon. Japan lost four fleet carriers and some 3,000 men, the United States the Yorktown and about 300 men, and Admiral Yamamoto called off the operation.",
              tr: "Japonların hedefinin Midway olduğunu saptayan şifre çözücülerin uyarısıyla Amiral Chester Nimitz, üç uçak gemisini mercan adasının kuzeydoğusunda konuşlandırdı. 4 Haziran’da Amerikan torpido uçakları dalga dalga düşürüldükten sonra, saat 10.20’yi biraz geçe Enterprise ve Yorktown’dan kalkan pike bombardıman uçakları birkaç dakika arayla Akagi, Kaga ve Sōryū uçak gemilerini vurup alevler içinde bıraktı; uçakları Yorktown’u saf dışı bırakan Hiryū da öğleden sonra vuruldu. Japonya dört büyük uçak gemisini ve 3.000 kadar askerini, ABD ise Yorktown’u ve 300 kadar askerini kaybetti; Amiral Yamamoto harekâtı iptal etti."
            },
            tags: ["pac", "sea", "air"]
          },
          {
            d: "7",
            h: { en: "Sevastopol and Case Blue", tr: "Sivastopol ve Mavi Harekâtı" },
            x: {
              en: "On 7 June Manstein’s Eleventh Army, backed by the heaviest artillery Germany possessed, began its final assault on Sevastopol; after four weeks of fighting the last defenders were overwhelmed in early July, and some 90,000 were taken prisoner. On 28 June Army Group South opened the main summer offensive, Case Blue, striking east from the Kursk area toward Voronezh, with further blows to the south within days. This time the Soviet command let its armies fall back across the open steppe rather than be encircled, and German panzers raced toward the Don.",
              tr: "7 Haziran’da Manstein’ın 11. Ordusu, Almanya’nın sahip olduğu en ağır topçunun desteğiyle Sivastopol’e son saldırısını başlattı; dört haftalık çarpışmanın ardından son savunucular temmuz başında ezildi ve 90.000 kadarı esir alındı. 28 Haziran’da Güney Ordular Grubu asıl yaz taarruzu olan Mavi Harekâtı’nı başlattı; Kursk bölgesinden doğuya, Voronej’e yüklendi, birkaç gün içinde daha güneyde yeni darbeler indirdi. Bu kez Sovyet komutanlığı, ordularının kuşatılmasını beklemek yerine açık bozkırda geri çekilmelerine izin verdi; Alman panzerleri Don’a doğru hızla ilerledi."
            },
            tags: ["east"]
          },
          {
            d: "10",
            h: { en: "Lidice", tr: "Lidice" },
            x: {
              en: "In reprisal for Heydrich’s assassination, German police surrounded the mining village of Lidice near Kladno on the night of 9–10 June, on the false claim that it had sheltered the parachutists. All 173 men found there were shot, the women were sent to Ravensbrück concentration camp and most of the children were murdered in the gas vans at Chełmno; the village was burned and levelled. On 24 June the hamlet of Ležáky suffered the same fate, and Lidice’s name was given to places around the world in its memory.",
              tr: "Heydrich suikastına misilleme olarak Alman polisi, paraşütçüleri sakladığı yalanına dayanarak 9’u 10 Haziran’a bağlayan gece Kladno yakınlarındaki madenci köyü Lidice’yi kuşattı. Orada bulunan 173 erkeğin hepsi kurşuna dizildi, kadınlar Ravensbrück toplama kampına gönderildi, çocukların çoğu Chełmno’daki gaz kamyonlarında öldürüldü; köy yakılıp yerle bir edildi. 24 Haziran’da Ležáky mezrası da aynı akıbete uğradı; Köyün anısına dünyanın dört bir yanında pek çok yere Lidice adı verildi."
            },
            tags: ["home", "hol"]
          },
          {
            d: "12",
            h: { en: "Anne Frank’s diary", tr: "Anne Frank’ın günlüğü" },
            x: {
              en: "In Amsterdam Anne Frank was given a red-and-white checked diary for her thirteenth birthday and that same day wrote in it, as if to a friend, “I hope I will be able to confide everything to you, as I have never been able to confide in anyone…” Three weeks later, when her sister Margot was summoned to a labour camp, the family went into hiding in a secret annexe behind her father’s office. The diary she kept there until August 1944 became one of the most widely read books of the century.",
              tr: "Amsterdam’da Anne Frank’e on üçüncü doğum gününde kırmızı-beyaz kareli bir günlük hediye edildi; aynı gün ona bir arkadaşa seslenir gibi “Umarım her şeyi sana açabileceğim; çünkü şimdiye dek hiç kimseye açılamadım…” diye yazdı. Üç hafta sonra ablası Margot’ya bir çalışma kampı için çağrı kâğıdı gelince aile, babasının bürosunun arkasındaki gizli bir ek binada saklanmaya başladı. Ağustos 1944’e kadar orada tuttuğu günlük, yüzyılın en çok okunan kitaplarından biri oldu."
            },
            tags: ["hol", "home"]
          },
          {
            d: "12–16",
            h: { en: "Convoys to Malta", tr: "Malta’ya konvoylar" },
            x: {
              en: "Two convoys tried to fight their way through to starving Malta at the same time, one from Gibraltar and one from Alexandria. Harried by aircraft, submarines and torpedo boats and threatened by the Italian battle fleet, the eastern convoy turned back, and only two of the six merchant ships from the west reached the island. Malta’s stocks of food and fuel sank toward the point of surrender, setting the stage for the great convoy of August.",
              tr: "Aynı anda biri Cebelitarık’tan, öteki İskenderiye’den iki konvoy, açlık çeken Malta’ya ulaşmak için çarpışarak yol almaya çalıştı. Uçakların, denizaltıların ve torpido botlarının saldırıları ve İtalyan savaş filosunun tehdidi altında doğudaki konvoy geri döndü; batıdan gelen altı ticaret gemisinden yalnızca ikisi adaya ulaşabildi. Malta’nın yiyecek ve yakıt stokları teslimiyet sınırına doğru eridi ve bu durum ağustostaki büyük konvoyun zeminini hazırladı."
            },
            tags: ["sea", "med"]
          },
          {
            d: "17",
            h: { en: "Verdict in Ankara", tr: "Ankara’da karar" },
            x: {
              en: "An Ankara court convicted the four men accused over the February bomb attack on von Papen; the two Soviet officials, Georgy Pavlov and Leonid Kornilov, were sentenced to 20 years in prison and their two Turkish accomplices to 10 years each. The American ambassador privately doubted the evidence against the Soviets, but the verdict showed that Ankara would not let the belligerents wage their secret war on its streets unpunished.",
              tr: "Ankara’daki mahkeme, şubattaki von Papen’e bombalı saldırıyla suçlanan dört sanığı mahkûm etti; iki Sovyet görevlisi Georgi Pavlov ile Leonid Kornilov 20’şer yıl, iki Türk suç ortağı ise 10’ar yıl hapis cezası aldı. Amerikan büyükelçisi Sovyetler aleyhindeki delillerden özel olarak kuşku duydu; ama karar, Ankara’nın savaşan tarafların gizli savaşlarını kendi sokaklarında cezasız yürütmelerine izin vermeyeceğini gösterdi."
            },
            tags: ["tr", "dip"]
          },
          {
            d: "21",
            h: { en: "Tobruk falls", tr: "Tobruk düşüyor" },
            x: {
              en: "After breaking the Gazala line, Rommel turned on Tobruk and took it in a single day’s assault; on 21 June the South African commander surrendered with some 33,000 men and great stocks of fuel and supplies. Churchill heard the news from Roosevelt in the White House and later called it one of the heaviest blows of the war; Roosevelt at once offered help, which became 300 new Sherman tanks shipped to Egypt. Promoted to field marshal, Rommel pursued the Eighth Army into Egypt and took Mersa Matruh at the end of the month.",
              tr: "Gazala hattını yaran Rommel Tobruk’a yöneldi ve kaleyi tek günlük bir saldırıyla aldı; 21 Haziran’da Güney Afrikalı komutan 33.000 kadar askerle ve büyük yakıt ve malzeme stoklarıyla teslim oldu. Churchill haberi Beyaz Saray’da Roosevelt’ten aldı ve daha sonra bunu savaşın en ağır darbelerinden biri diye andı; Roosevelt hemen yardım teklif etti ve bu yardım Mısır’a gönderilen 300 yeni Sherman tankına dönüştü. Mareşalliğe yükseltilen Rommel 8. Ordu’yu Mısır içlerine kadar kovaladı ve ay sonunda Mersa Matruh’u aldı."
            },
            tags: ["med", "dip"]
          },
          {
            d: "25",
            h: { en: "The news reaches London", tr: "Haber Londra’ya ulaşıyor" },
            x: {
              en: "A report smuggled out of Poland by the Jewish socialist Bund had reached London in May; it described the gas vans at Chełmno and mass shootings across the country and estimated that 700,000 Polish Jews had already been murdered. The BBC broadcast its findings, and on 25 June the Daily Telegraph published them under the headline “Germans murder 700,000 Jews in Poland”. Szmul Zygielbojm, the Bund’s representative on the Polish National Council in London, pleaded with the Allies to act.",
              tr: "Yahudi sosyalist partisi Bund’un Polonya’dan gizlice çıkardığı bir rapor mayısta Londra’ya ulaşmıştı; Chełmno’daki gaz kamyonlarını ve ülkenin dört bir yanındaki toplu kurşuna dizmeleri anlatıyor, Polonya Yahudilerinden 700.000’inin şimdiden öldürüldüğünü tahmin ediyordu. BBC raporun bulgularını yayımladı; 25 Haziran’da Daily Telegraph bunları “Almanlar Polonya’da 700.000 Yahudiyi katletti” başlığıyla verdi. Bund’un Londra’daki Polonya Ulusal Konseyi temsilcisi Szmul Zygielbojm, Müttefiklere harekete geçmeleri için yalvardı."
            },
            tags: ["hol", "dip"]
          }
        ]
      },
      {
        m: 7,
        title: { en: "Not a Step Back", tr: "Bir Adım Bile Geri Yok" },
        intro: {
          en: "Convoy PQ 17 was ordered to scatter and was destroyed in the Arctic, while in Egypt the Eighth Army at last stopped Rommel at El Alamein. As German armies swept across the steppe toward the Volga and the Caucasus, Stalin ordered his soldiers to take not a step back. In Warsaw the Great Deportation to the new death camp at Treblinka began, in Paris the French police rounded up thousands of Jews, and in Ankara Şükrü Saracoğlu became prime minister.",
          tr: "PQ 17 konvoyuna dağılma emri verildi ve konvoy Kuzey Kutbu’nda yok edildi; Mısır’da ise 8. Ordu sonunda Rommel’i El Alameyn’de durdurdu. Alman orduları bozkırı aşarak Volga’ya ve Kafkasya’ya ilerlerken Stalin askerlerine bir adım bile geri çekilmemelerini emretti. Varşova’dan yeni ölüm kampı Treblinka’ya Büyük Sürgün başladı, Paris’te Fransız polisi binlerce Yahudiyi topladı, Ankara’da da Şükrü Saracoğlu başbakan oldu."
        },
        why: {
          en: "July 1942 was the high tide of the Axis in Russia and Africa, yet at El Alamein the British held, and the scale of the Soviet retreat drove Stalin to ruthless measures to stop it. For the Jews of Poland it was the beginning of the end, as the largest ghetto in Europe was emptied into the gas chambers of Treblinka.",
          tr: "Temmuz 1942, Mihver’in Rusya’da ve Afrika’da ulaştığı doruk noktasıydı; ama İngilizler El Alameyn’de tutundu, Sovyet geri çekilmesinin boyutu da Stalin’i onu durdurmak için acımasız önlemlere itti. Polonya Yahudileri için ise sonun başlangıcıydı; Avrupa’nın en büyük gettosu Treblinka’nın gaz odalarına boşaltılıyordu."
        },
        events: [
          {
            d: "1–27",
            h: { en: "First Alamein", tr: "Birinci El Alameyn" },
            x: {
              en: "Falling back to a short line at El Alamein, only 100 km from Alexandria, between the sea and the impassable Qattara Depression, the Eighth Army under General Claude Auchinleck, who had taken command himself, stopped Rommel’s exhausted and over-stretched army in a month of fighting. In Cairo British officials burned secret papers and the Mediterranean Fleet left Alexandria, but the line held. Neither side could break through, and both dug in for the next round.",
              tr: "İskenderiye’ye yalnızca 100 kilometre uzaklıkta, deniz ile geçit vermez Kattara Çukuru arasındaki kısa El Alameyn hattına çekilen 8. Ordu, komutayı bizzat üstlenen General Claude Auchinleck yönetiminde, bir ay süren çarpışmalarda Rommel’in bitkin ve fazla uzamış ordusunu durdurdu. Kahire’de İngiliz yetkililer gizli belgeleri yaktı, Akdeniz Filosu İskenderiye’yi terk etti; ama hat dayandı. İki taraf da yarma yapamadı ve bir sonraki raunt için siperlere gömüldü."
            },
            tags: ["med"]
          },
          {
            d: "4",
            h: { en: "“Convoy is to scatter”", tr: "“Konvoy dağılsın”" },
            x: {
              en: "Fearing an attack by the battleship Tirpitz, the Admiralty in London ordered convoy PQ 17, bound for Arkhangelsk, to scatter and withdrew its escorting cruisers; the signal read “Convoy is to scatter.” The Tirpitz came out only briefly, but German aircraft and U-boats hunted down the defenceless merchant ships one by one, and 24 of the 35 were sunk, with some 3,300 vehicles, 430 tanks and 210 aircraft. The disaster led to the suspension of the Arctic convoys until September.",
              tr: "Tirpitz muharebe gemisinin saldırısından korkan Londra’daki Amirallik, Arhangelsk’e giden PQ 17 konvoyuna dağılma emri verdi ve refakatteki kruvazörleri geri çekti; mesajda “Konvoy dağılsın.” yazıyordu. Tirpitz ancak kısa bir süre denize açıldı, ama Alman uçakları ve denizaltıları savunmasız ticaret gemilerini tek tek avladı; 35 gemiden 24’ü, 3.300 kadar araç, 430 tank ve 210 uçakla birlikte batırıldı. Felaket, Kuzey Kutbu konvoylarının eylüle kadar durdurulmasına yol açtı."
            },
            tags: ["sea", "east"]
          },
          {
            d: "8–9",
            h: { en: "Saracoğlu becomes prime minister", tr: "Saracoğlu başbakan oluyor" },
            x: {
              en: "Prime Minister Refik Saydam died suddenly in Istanbul on 8 July, and the next day İnönü appointed the foreign minister, Şükrü Saracoğlu, in his place; Numan Menemencioğlu later took over foreign affairs. Saracoğlu inherited soaring prices and black markets, and his government soon relaxed controls, letting farmers sell the rest of their grain freely once the state had taken a fixed share. At the end of July the non-Muslim men of the so-called twenty classes, called up into labour battalions in 1941, were at last sent home.",
              tr: "Başbakan Refik Saydam 8 Temmuz’da İstanbul’da ansızın öldü; ertesi gün İnönü, Dışişleri Bakanı Şükrü Saracoğlu’nu başbakanlığa atadı, Dışişleri Bakanlığı’nı daha sonra Numan Menemencioğlu üstlendi. Saracoğlu fırlayan fiyatları ve karaborsayı devraldı; hükümeti çok geçmeden denetimleri gevşetti, devlet ürünün belirli bir payını aldıktan sonra çiftçilerin tahıllarının geri kalanını serbestçe satmalarına izin verdi. Temmuz sonunda, 1941’de askere alınıp nafıa taburlarında çalıştırılan ve yirmi kur’a ihtiyatlar diye anılan gayrimüslim erkekler de nihayet terhis edildi."
            },
            tags: ["tr", "home"]
          },
          {
            d: "16–17",
            h: { en: "The Vel d’Hiv round-up", tr: "Vel d’Hiv baskını" },
            x: {
              en: "Before dawn on 16 July thousands of French policemen began arresting foreign-born Jews in Paris. In two days they seized 13,152 people, among them 4,115 children; families were held for days in the Vélodrome d’Hiver cycling stadium with almost no food or water, then taken to camps at Drancy, Pithiviers and Beaune-la-Rolande. Nearly all were deported to Auschwitz, the children separated from their parents and sent after them, and very few returned.",
              tr: "16 Temmuz şafağından önce binlerce Fransız polisi Paris’te yabancı doğumlu Yahudileri tutuklamaya başladı. İki günde aralarında 4.115 çocuğun da bulunduğu 13.152 kişiyi yakaladılar; aileler günlerce neredeyse yiyeceksiz ve susuz olarak Vélodrome d’Hiver bisiklet stadında tutuldu, ardından Drancy, Pithiviers ve Beaune-la-Rolande kamplarına götürüldü. Hemen hepsi Auschwitz’e sürüldü; çocuklar ana babalarından ayrılıp onların ardından gönderildi ve pek azı geri döndü."
            },
            tags: ["hol", "west"]
          },
          {
            d: "17–19",
            h: { en: "Himmler sets a deadline", tr: "Himmler bir son tarih koyuyor" },
            x: {
              en: "Visiting Auschwitz on 17–18 July, Himmler watched the gassing of a transport of Jews from the Netherlands and ordered the camp enlarged. On 19 July he ordered that the resettlement, meaning the murder, of the entire Jewish population of the General Government be completed by 31 December 1942, apart from those held in a few labour camps. The first deportation trains from the Netherlands had left the Westerbork camp on 15 July.",
              tr: "17–18 Temmuz’da Auschwitz’i ziyaret eden Himmler, Hollanda’dan gelen bir Yahudi kafilesinin gazla öldürülmesini izledi ve kampın genişletilmesini emretti. 19 Temmuz’da, birkaç çalışma kampında tutulanlar dışında Genel Valilik’teki bütün Yahudi nüfusunun yeniden iskânının, yani öldürülmesinin 31 Aralık 1942’ye kadar tamamlanmasını emretti. Hollanda’dan ilk sürgün trenleri 15 Temmuz’da Westerbork kampından yola çıkmıştı."
            },
            tags: ["hol"]
          },
          {
            d: "21",
            h: { en: "Buna and the Kokoda Track", tr: "Buna ve Kokoda Yolu" },
            x: {
              en: "On 21–22 July Japanese troops landed at Buna and Gona on the north coast of Papua and began to push south toward Port Moresby along the Kokoda Track, a narrow jungle path over the Owen Stanley Range. At first they were opposed only by a few hundred Australian militia and Papuan soldiers, who fell back through rain and mud, fighting for every ridge. The Kokoda campaign would take a place in Australian memory beside Gallipoli.",
              tr: "21–22 Temmuz’da Japon birlikleri Papua’nın kuzey kıyısındaki Buna ve Gona’ya çıktı ve Owen Stanley Dağları’nı aşan dar bir orman patikası olan Kokoda Yolu boyunca Port Moresby’ye doğru güneye ilerlemeye başladı. Karşılarında başlangıçta yalnızca birkaç yüz Avustralyalı milis ve Papualı asker vardı; bunlar yağmur ve çamur içinde her sırt için çarpışarak geri çekildi. Kokoda seferi, Avustralya’nın belleğinde Gelibolu’nun yanında yer alacaktı."
            },
            tags: ["pac"]
          },
          {
            d: "22",
            h: { en: "The Great Deportation from Warsaw", tr: "Varşova’dan Büyük Sürgün" },
            x: {
              en: "The SS ordered the Warsaw Jewish council to deliver thousands of people a day for so-called resettlement in the east; the council’s chairman, Adam Czerniaków, took his own life the next day rather than sign the orders. Trains from the Umschlagplatz, the loading square at the edge of the ghetto, carried the deportees to Treblinka, a new death camp north-east of the city that began operating on 23 July. By 21 September some 265,000 Warsaw Jews had been murdered there, and thousands more had been shot in the ghetto.",
              tr: "SS, Varşova Yahudi Konseyi’nden sözde doğuya iskân için her gün binlerce kişi teslim etmesini istedi; konsey başkanı Adam Czerniaków emirleri imzalamaktansa ertesi gün canına kıydı. Gettonun kenarındaki yükleme meydanı Umschlagplatz’tan kalkan trenler sürülenleri, şehrin kuzeydoğusunda 23 Temmuz’da faaliyete geçen yeni ölüm kampı Treblinka’ya götürdü. 21 Eylül’e kadar orada 265.000 kadar Varşovalı Yahudi öldürüldü, binlercesi de gettoda kurşuna dizildi."
            },
            tags: ["hol"]
          },
          {
            d: "28",
            h: { en: "“Not a step back!”", tr: "“Bir adım bile geri yok!”" },
            x: {
              en: "With Rostov lost on 23 July and German armies streaming toward the Volga and the Caucasus, Stalin issued Order No. 227, which was read out to every unit. It condemned panic and retreat without orders, created penal battalions and companies for officers and men who had failed, and placed blocking detachments behind unreliable units to stop those who fled; its heart was the phrase “Not a step back!” Harsh as it was, the order also admitted openly how much territory and population had been lost.",
              tr: "Rostov’un 23 Temmuz’da kaybedilmesi ve Alman ordularının Volga’ya ve Kafkasya’ya akması üzerine Stalin, bütün birliklere okunan 227 Sayılı Emri yayımladı. Emir paniği ve emirsiz geri çekilmeyi lanetliyor, başarısız bulunan subaylar ve erler için ceza taburları ve bölükleri kuruyor, güvenilmez birliklerin arkasına kaçanları durdurmakla görevli engelleme birlikleri yerleştiriyordu; özü “Bir adım bile geri yok!” sözündeydi. Bütün sertliğine karşın emir, ne kadar toprak ve nüfus kaybedildiğini de açıkça kabul ediyordu."
            },
            tags: ["east"]
          }
        ]
      },
      {
        m: 8,
        title: { en: "Guadalcanal and the Volga", tr: "Guadalcanal ve Volga" },
        intro: {
          en: "American Marines landed on Guadalcanal, beginning six months of battle for the island, and two days later the Allied navies suffered a heavy defeat off Savo Island. German troops reached the Volga north of Stalingrad, and a massive air raid set the city ablaze. Churchill flew to Moscow to tell Stalin there would be no second front that year, a costly raid on Dieppe seemed to prove the point, and in India Gandhi’s call to “Quit India” led to mass arrests.",
          tr: "Amerikan deniz piyadeleri Guadalcanal’a çıktı ve ada için altı ay sürecek muharebeyi başlattı; iki gün sonra Müttefik donanmaları Savo Adası açıklarında ağır bir yenilgiye uğradı. Alman birlikleri Stalingrad’ın kuzeyinde Volga’ya ulaştı ve devasa bir hava saldırısı şehri ateşe verdi. Churchill Moskova’ya uçarak Stalin’e o yıl ikinci cephe açılmayacağını söyledi, Dieppe’e yapılan kanlı baskın da bunu kanıtlar gibiydi; Hindistan’da ise Gandhi’nin “Hindistan’dan Çekilin” çağrısı toplu tutuklamalara yol açtı."
        },
        why: {
          en: "August 1942 opened the two great battles of attrition that would decide the war in the Pacific and in the east, on Guadalcanal and at Stalingrad. At Dieppe the Allies learned at a terrible price how not to attack a defended port, lessons they applied in Normandy two years later.",
          tr: "Ağustos 1942, Pasifik’te ve doğuda savaşın kaderini belirleyecek iki büyük yıpratma muharebesini, Guadalcanal’ı ve Stalingrad’ı başlattı. Dieppe’de Müttefikler savunulan bir limana nasıl saldırılmayacağını korkunç bir bedelle öğrendi ve bu dersleri iki yıl sonra Normandiya’da uyguladı."
        },
        events: [
          {
            d: "7–9",
            h: { en: "Guadalcanal and Savo Island", tr: "Guadalcanal ve Savo Adası" },
            x: {
              en: "The 1st Marine Division landed on Guadalcanal and neighbouring Tulagi in the Solomon Islands, the first American land offensive of the war, and seized an unfinished Japanese airfield, which they completed and named Henderson Field. In the early hours of 9 August a Japanese cruiser force slipped past Allied picket destroyers off Savo Island and in little more than half an hour crippled four heavy cruisers, the Australian Canberra and the American Quincy, Vincennes and Astoria, all of which sank; more than 1,000 Allied sailors were killed in one of the worst defeats in the history of the US Navy. The transports withdrew, leaving the Marines short of supplies, and the struggle for the island would draw in both sides’ fleets and air forces for six months.",
              tr: "1. Deniz Piyade Tümeni Solomon Adaları’ndaki Guadalcanal’a ve komşu Tulagi’ye çıkarak savaşın ilk Amerikan kara taarruzunu başlattı; bitmemiş bir Japon havaalanını ele geçirip tamamladı ve adını Henderson Field koydu. 9 Ağustos’un ilk saatlerinde bir Japon kruvazör kuvveti Savo Adası açıklarında Müttefik gözcü destroyerlerinin yanından sessizce geçti ve yarım saati biraz aşan bir sürede dört ağır kruvazörü, Avustralya’nın Canberra’sını ve Amerikalıların Quincy, Vincennes ve Astoria’sını, hepsi batacak biçimde vurdu; 1.000’i aşkın Müttefik denizcinin öldüğü bu çarpışma, ABD Donanması tarihinin en ağır yenilgilerinden biriydi. Nakliye gemileri çekildi, deniz piyadeleri ikmalden yoksun kaldı; ada için mücadele altı ay boyunca iki tarafın filolarını ve hava kuvvetlerini içine çekecekti."
            },
            tags: ["pac", "sea"]
          },
          {
            d: "8",
            h: { en: "The Riegner telegram", tr: "Riegner telgrafı" },
            x: {
              en: "In Geneva, Gerhart Riegner of the World Jewish Congress, acting on information from a German industrialist, asked the British and American consulates to pass on a warning that Hitler’s headquarters had discussed a plan to exterminate at one blow all the Jews of the German-controlled countries, some three and a half to four million people. The State Department did not deliver it to Rabbi Stephen Wise, the congress’s leader in America, who received it through London only at the end of the month and was asked not to publish it until it had been confirmed. Confirmation came in November.",
              tr: "Cenevre’de Dünya Yahudi Kongresi’nden Gerhart Riegner, bir Alman sanayicinin verdiği bilgilere dayanarak İngiliz ve Amerikan konsolosluklarından bir uyarıyı iletmelerini istedi; uyarıya göre Hitler’in karargâhında, Alman denetimindeki ülkelerin bütün Yahudilerini, üç buçuk ila dört milyon insanı tek darbede yok etme planı görüşülmüştü. ABD Dışişleri Bakanlığı telgrafı Kongre’nin Amerika’daki lideri Haham Stephen Wise’a iletmedi; Wise onu ancak ay sonunda Londra üzerinden aldı ve doğrulanana kadar yayımlamaması istendi. Doğrulama kasımda geldi."
            },
            tags: ["hol", "dip"]
          },
          {
            d: "8–9",
            h: { en: "Quit India", tr: "Hindistan’dan Çekilin" },
            x: {
              en: "On 8 August the Congress party, meeting in Bombay, adopted the Quit India resolution demanding an immediate end to British rule, and Gandhi gave Indians the slogan “Do or die”. The next morning the British arrested Gandhi, Nehru and the whole Congress leadership; riots, strikes and sabotage followed, and by the end of the year tens of thousands had been arrested and, by official count, some 1,000 people killed. The Muslim League stood aside, and India’s contribution to the war went on.",
              tr: "8 Ağustos’ta Bombay’da toplanan Kongre Partisi, İngiliz yönetiminin derhal sona ermesini isteyen “Hindistan’dan Çekilin” kararını kabul etti; Gandhi de Hintlilere “Ya yap ya öl” parolasını verdi. Ertesi sabah İngilizler Gandhi’yi, Nehru’yu ve bütün Kongre yönetimini tutukladı; ayaklanmalar, grevler ve sabotajlar izledi, yıl sonuna kadar on binlerce kişi tutuklandı ve resmî rakamlara göre 1.000 kadar kişi öldürüldü. Müslüman Birliği kenarda durdu ve Hindistan’ın savaşa katkısı sürdü."
            },
            tags: ["asia", "home"]
          },
          {
            d: "9–27",
            h: { en: "The Germans in the Caucasus; Ankara stays neutral", tr: "Almanlar Kafkasya’da; Ankara tarafsız kalıyor" },
            x: {
              en: "German armies driving south from Rostov took the burning oil town of Maikop on 9 August, its wells wrecked by the retreating Soviets, and on 21 August mountain troops raised the German war flag on Mount Elbrus, the highest peak of the Caucasus. In Berlin some hoped the advance would draw Türkiye into the war, and a small but vocal Pan-Turkist circle watched it with excitement. Yet according to a report Papen sent to Berlin on 27 August, Prime Minister Saracoğlu, who expected a Soviet defeat, discussed the future of the Soviet Union’s Turkic peoples while insisting that Türkiye must preserve its absolute neutrality.",
              tr: "Rostov’dan güneye inen Alman orduları 9 Ağustos’ta, kuyuları geri çekilen Sovyetlerce tahrip edilmiş, alevler içindeki petrol kenti Maykop’u aldı; 21 Ağustos’ta dağ birlikleri Kafkasya’nın en yüksek zirvesi Elbruz’a Alman savaş bayrağını dikti. Berlin’de bazıları bu ilerleyişin Türkiye’yi savaşa çekeceğini umuyor, küçük ama sesini yüksek çıkaran bir Turancı çevre de gelişmeleri heyecanla izliyordu. Ama Papen’in 27 Ağustos’ta Berlin’e gönderdiği rapora göre, Sovyetler Birliği’nin yenilgisini yakın gören Başbakan Saracoğlu, Sovyetler Birliği’ndeki Türk halklarının geleceğini konuşmakla birlikte Türkiye’nin mutlak tarafsızlığını korumasının zorunlu olduğunda ısrar etti."
            },
            tags: ["east", "tr", "dip"]
          },
          {
            d: "10–15",
            h: { en: "Operation Pedestal", tr: "Pedestal Harekâtı" },
            x: {
              en: "Fourteen fast merchant ships, escorted by two battleships, three aircraft carriers and dozens of cruisers and destroyers, fought their way from Gibraltar to Malta under relentless attack from aircraft, submarines and torpedo boats. The carrier Eagle, two cruisers and nine merchant ships were sunk, but five reached Grand Harbour, the last of them the crippled American-built tanker Ohio, lashed between two destroyers, on 15 August. The fuel and food they brought saved Malta from surrender.",
              tr: "İki muharebe gemisi, üç uçak gemisi ve onlarca kruvazör ve destroyerin eşlik ettiği on dört hızlı ticaret gemisi, uçakların, denizaltıların ve torpido botlarının amansız saldırıları altında Cebelitarık’tan Malta’ya çarpışarak yol aldı. Eagle uçak gemisi, iki kruvazör ve dokuz ticaret gemisi batırıldı; ama beş gemi Grand Harbour’a ulaştı, sonuncusu 15 Ağustos’ta iki destroyerin arasına bağlanarak getirilen ağır hasarlı, Amerikan yapımı tanker Ohio’ydu. Getirdikleri yakıt ve yiyecek Malta’yı teslim olmaktan kurtardı."
            },
            tags: ["sea", "med"]
          },
          {
            d: "12–19",
            h: { en: "No second front in 1942", tr: "1942’de ikinci cephe yok" },
            x: {
              en: "Churchill flew to Moscow by way of Cairo and Tehran to tell Stalin in person that there would be no Anglo-American landing in France in 1942 and that the Allies would invade French North Africa instead; Stalin accused the British of being afraid to fight, but warmed to the plan, and Churchill later compared his mission to carrying a large lump of ice to the North Pole. On 19 August some 6,000 men, nearly 5,000 of them Canadians, raided the French port of Dieppe; pinned on the beaches by fire from the cliffs, their tanks stuck on the shingle, more than 3,600 were killed, wounded or captured, among them some 900 Canadian dead. The lessons learned, above all that a defended port could not be taken head-on, shaped the planning of D-Day.",
              tr: "Churchill, Kahire ve Tahran üzerinden Moskova’ya uçarak Stalin’e 1942’de Fransa’ya bir İngiliz-Amerikan çıkarması yapılmayacağını, bunun yerine Fransız Kuzey Afrikası’nın istila edileceğini bizzat söyledi; Stalin İngilizleri savaşmaktan korkmakla suçladı ama plana ısındı, Churchill de görevini daha sonra Kuzey Kutbu’na koca bir buz kütlesi taşımaya benzetti. 19 Ağustos’ta yaklaşık 5.000’i Kanadalı olan 6.000 kadar asker Fransız limanı Dieppe’e baskın yaptı; kayalıklardan açılan ateşle kumsallara çakılan, tankları çakıllara saplanan askerlerden 3.600’ü aşkını öldü, yaralandı ya da esir düştü, bunların arasında 900 kadar Kanadalı ölü vardı. Savunulan bir limanın cepheden alınamayacağı başta olmak üzere burada çıkarılan dersler, D-Day’in (D-Günü) planlanmasına yön verdi."
            },
            tags: ["dip", "west", "sea"]
          },
          {
            d: "23",
            h: { en: "Stalingrad burns", tr: "Stalingrad yanıyor" },
            x: {
              en: "German panzers broke through to the Volga just north of Stalingrad, while the Luftwaffe’s Fourth Air Fleet, flying some 1,600 sorties, bombed the city and set its wooden suburbs and oil tanks ablaze. Few civilians had been allowed to leave, and the number killed that day and in the days that followed is unknown; estimates run as high as 40,000. The ruins would soon be the setting for the most savage street fighting of the war.",
              tr: "Alman panzerleri Stalingrad’ın hemen kuzeyinde Volga’ya ulaştı; bu sırada Luftwaffe’nin 4. Hava Filosu 1.600 kadar sorti yaparak şehri bombaladı, ahşap evlerden oluşan kenar mahalleleri ve petrol tanklarını ateşe verdi. Sivillerin pek azının şehirden ayrılmasına izin verilmişti; o gün ve izleyen günlerde ölenlerin sayısı bilinmiyor, tahminler 40.000’e kadar çıkıyor. Harabeler kısa süre sonra savaşın en vahşi sokak çarpışmalarına sahne olacaktı."
            },
            tags: ["east", "air", "home"]
          },
          {
            d: "30",
            h: { en: "Alam Halfa", tr: "Alam Halfa" },
            x: {
              en: "On the night of 30–31 August Rommel, short of fuel, tried to swing round the southern end of the Alamein line. The new Eighth Army commander, General Bernard Montgomery, forewarned by decrypted German signals, had dug in his tanks along the Alam Halfa ridge, and the panzers were stopped by anti-tank guns and relentless bombing. By 5 September Rommel had pulled back, and the initiative in the desert passed to the British for good.",
              tr: "30’u 31 Ağustos’a bağlayan gece yakıtı kıt olan Rommel, El Alameyn hattının güney ucunu dolanmaya çalıştı. Çözülmüş Alman telsiz mesajlarıyla önceden uyarılan 8. Ordu’nun yeni komutanı General Bernard Montgomery, tanklarını Alam Halfa sırtı boyunca mevzilendirmişti; panzerler tanksavar toplarıyla ve aralıksız bombardımanla durduruldu. 5 Eylül’e gelindiğinde Rommel geri çekilmişti ve çöldeki inisiyatif kesin olarak İngilizlere geçti."
            },
            tags: ["med", "air"]
          }
        ]
      },
      {
        m: 9,
        title: { en: "Street by Street", tr: "Sokak Sokak" },
        intro: {
          en: "Inside Stalingrad, Soviet troops fought for every street, factory and ruined house as the Germans pressed them back toward the Volga. On Guadalcanal the Marines held the ridge that guarded their airfield, and in New Guinea the Japanese advance on Port Moresby was halted. In the Łódź ghetto the Germans demanded the children and the elderly, and in Warsaw the Great Deportation ended with most of the ghetto’s people dead.",
          tr: "Stalingrad’ın içinde Sovyet askerleri her sokak, her fabrika ve her yıkık ev için çarpışırken Almanlar onları Volga’ya doğru geriletti. Guadalcanal’da deniz piyadeleri havaalanlarını koruyan sırtı tuttu, Yeni Gine’de ise Japonların Port Moresby’ye ilerleyişi durduruldu. Łódź gettosunda Almanlar çocukları ve yaşlıları istedi; Varşova’da Büyük Sürgün, gettonun halkının çoğunun ölümüyle sona erdi."
        },
        why: {
          en: "In September 1942 Stalingrad became a battle neither dictator could afford to lose, drawing in more and more of Germany’s strength while the Soviet command quietly prepared a counter-stroke. In the Pacific the Japanese tide was checked on land for the first time, on Guadalcanal and in New Guinea.",
          tr: "Eylül 1942’de Stalingrad, iki diktatörün de kaybetmeyi göze alamadığı bir muharebeye dönüştü ve Sovyet komutanlığı sessizce bir karşı darbe hazırlarken Almanya’nın gücünü giderek daha fazla içine çekti. Pasifik’te Japon dalgası ilk kez karada, Guadalcanal’da ve Yeni Gine’de durduruldu."
        },
        events: [
          {
            d: "1–30",
            h: { en: "Forced labour for the Reich", tr: "Reich için zorla çalıştırma" },
            x: {
              en: "Under Fritz Sauckel, appointed in March to mobilise labour, German agencies were rounding up hundreds of thousands of civilians in occupied Ukraine, Poland and Belarus, many of them teenagers, and shipping them to the Reich; these Ostarbeiter, or eastern workers, had to wear a badge marked OST and lived in guarded camps on meagre rations. By the end of 1942 millions of foreign workers and prisoners of war were labouring on German farms and in German factories. Speer’s armaments boom rested heavily on their forced labour.",
              tr: "Mart ayında işgücü seferberliğiyle görevlendirilen Fritz Sauckel’in yönetiminde Alman kurumları, işgal altındaki Ukrayna’da, Polonya’da ve Belarus’ta çoğu gençlerden oluşan yüz binlerce sivili toplayıp Reich’a gönderiyordu; Ostarbeiter denen bu doğulu işçiler üzerinde OST yazan bir işaret taşımak zorundaydı ve kıt tayınlarla, sıkı gözetim altındaki kamplarda yaşıyordu. 1942 sonuna gelindiğinde milyonlarca yabancı işçi ve savaş esiri Alman çiftliklerinde ve fabrikalarında çalıştırılıyordu. Speer’in silahlanma patlaması büyük ölçüde onların zorla çalıştırılmasına dayanıyordu."
            },
            tags: ["home", "sci"]
          },
          {
            d: "4–12",
            h: { en: "The Szpera in Łódź", tr: "Łódź’da Szpera" },
            x: {
              en: "The Germans ordered the Łódź ghetto to hand over its children under ten, its elderly over sixty-five and its sick. On 4 September the ghetto’s Jewish elder, Chaim Rumkowski, begged the crowd to give up their children so that others might live; then a total curfew, the Szpera, was imposed while German police and the ghetto’s own police dragged people from their homes. About 15,000 people were taken to Chełmno and murdered.",
              tr: "Almanlar Łódź gettosundan on yaşından küçük çocuklarını, altmış beş yaşından büyük yaşlılarını ve hastalarını teslim etmesini istedi. 4 Eylül’de gettonun Yahudi yöneticisi Chaim Rumkowski, başkaları yaşayabilsin diye kalabalığa çocuklarını teslim etmeleri için yalvardı; ardından Szpera denen tam bir sokağa çıkma yasağı ilan edildi ve Alman polisiyle gettonun kendi polisi insanları evlerinden sürükleyerek çıkardı. Yaklaşık 15.000 kişi Chełmno’ya götürülüp öldürüldü."
            },
            tags: ["hol"]
          },
          {
            d: "5–26",
            h: { en: "Milne Bay and Ioribaiwa", tr: "Milne Körfezi ve Ioribaiwa" },
            x: {
              en: "At Milne Bay, on the eastern tip of New Guinea, Australian troops defeated a Japanese landing, and on 5 September the Japanese withdrew what was left of their force, in what is often called the first defeat of a Japanese landing force on land. On the Kokoda Track the Japanese got within about 50 km of Port Moresby, to Ioribaiwa ridge, before orders came on 24 September to pull back, as the struggle for Guadalcanal was swallowing their reinforcements. The Australians followed them back over the mountains.",
              tr: "Yeni Gine’nin doğu ucundaki Milne Körfezi’nde Avustralya birlikleri bir Japon çıkarmasını bozguna uğrattı ve Japonlar 5 Eylül’de kuvvetlerinden geriye kalanları çekti; bu olay çoğu zaman bir Japon çıkarma kuvvetinin karada uğradığı ilk yenilgi sayılır. Kokoda Yolu’nda Japonlar Port Moresby’ye 50 kilometre kadar yaklaşıp Ioribaiwa sırtına ulaştı; ama Guadalcanal mücadelesi takviyelerini yuttuğu için 24 Eylül’de geri çekilme emri geldi. Avustralyalılar onları dağların öte yanına kadar izledi."
            },
            tags: ["pac"]
          },
          {
            d: "12",
            h: { en: "The Laconia incident", tr: "Laconia olayı" },
            x: {
              en: "U-156 sank the liner Laconia off West Africa, not knowing that besides British soldiers, civilians and Polish guards she carried some 1,800 Italian prisoners of war. The U-boat commander, Werner Hartenstein, began a rescue, broadcasting an offer of safe passage, towing lifeboats and displaying a Red Cross flag on his deck, but on 16 September an American bomber attacked. Dönitz then forbade U-boats to rescue survivors of the ships they sank, an order later cited against him at Nuremberg.",
              tr: "U-156, Batı Afrika açıklarında, İngiliz askerleri, siviller ve Polonyalı muhafızların yanı sıra 1.800 kadar İtalyan savaş esiri taşıdığını bilmediği Laconia yolcu gemisini batırdı. Denizaltı komutanı Werner Hartenstein bir kurtarma başlattı, güvenli geçiş teklifini telsizle yayınladı, filikaları yedeğe aldı ve güvertesine Kızılhaç bayrağı serdi; ama 16 Eylül’de bir Amerikan bombardıman uçağı saldırdı. Bunun üzerine Dönitz, denizaltıların batırdıkları gemilerin kazazedelerini kurtarmasını yasakladı; bu emir Nürnberg’de ona karşı delil olarak kullanılacaktı."
            },
            tags: ["sea"]
          },
          {
            d: "12–14",
            h: { en: "Bloody Ridge", tr: "Kanlı Sırt" },
            x: {
              en: "On Guadalcanal some 3,000 Japanese troops, landed by the night destroyer runs the Marines called the Tokyo Express, attacked the ridge south of Henderson Field held by Colonel Merritt Edson’s raiders and paratroopers. In two nights of close combat the Marines held, and the Japanese lost more than 800 dead. The airfield, the key to the island, stayed in American hands.",
              tr: "Guadalcanal’da, deniz piyadelerinin Tokyo Ekspresi dediği gece destroyer seferleriyle adaya çıkarılan 3.000 kadar Japon askeri, Henderson Field’ın güneyinde Albay Merritt Edson’ın akıncıları ve paraşütçülerinin tuttuğu sırta saldırdı. İki gece süren göğüs göğüse çarpışmada deniz piyadeleri tutundu, Japonlar 800’ü aşkın ölü verdi. Adanın anahtarı olan havaalanı Amerikalıların elinde kaldı."
            },
            tags: ["pac"]
          },
          {
            d: "13",
            h: { en: "Street by street in Stalingrad", tr: "Stalingrad’da sokak sokak" },
            x: {
              en: "The Germans stormed the centre of Stalingrad. General Vasily Chuikov’s 62nd Army, reinforced by the 13th Guards Division, ferried across the Volga under fire on the night of 14–15 September, fought for the railway station, the grain elevator and the Mamayev Kurgan hill, which changed hands again and again. Chuikov ordered his men to stay so close to the enemy that the Luftwaffe could not bomb them without hitting German troops; the German general Hans Doerr later wrote in his post-war study of the battle that here the kilometre gave way to the metre as the measure of war.",
              tr: "Almanlar Stalingrad’ın merkezine saldırdı. General Vasili Çuykov’un 62. Ordusu, 14’ü 15 Eylül’e bağlayan gece ateş altında Volga’dan geçirilen 13. Muhafız Tümeni ile takviye edilerek demiryolu garı, tahıl silosu ve defalarca el değiştiren Mamayev Tepesi için çarpıştı. Çuykov, Luftwaffe kendi askerlerini vurmadan onları bombalayamasın diye askerlerine düşmana olabildiğince yakın durmalarını emretti; Alman generali Hans Doerr savaş sonrası incelemesinde, burada savaşın ölçüsünün kilometreden metreye indiğini yazacaktı."
            },
            tags: ["east"]
          },
          {
            d: "17",
            h: { en: "General Groves takes charge", tr: "General Groves göreve başlıyor" },
            x: {
              en: "The US Army put Colonel Leslie Groves, who had been overseeing construction of the Pentagon, in charge of the atomic bomb programme, known after its first office as the Manhattan Engineer District. Within days he had secured the highest priority rating and bought land at Oak Ridge in Tennessee for vast production plants, and in the following weeks he chose J. Robert Oppenheimer to lead a new weapons laboratory. The project would eventually employ some 130,000 people.",
              tr: "ABD Ordusu, Pentagon’un inşaatını yöneten Albay Leslie Groves’u, ilk bürosu Manhattan’da bulunduğu için Manhattan Mühendislik Bölgesi diye bilinen atom bombası programının başına getirdi. Groves birkaç gün içinde programa en yüksek öncelik derecesini sağladı ve devasa üretim tesisleri için Tennessee’deki Oak Ridge’de arazi satın aldı; sonraki haftalarda yeni bir silah laboratuvarını yönetmek üzere J. Robert Oppenheimer’ı seçti. Proje zamanla 130.000 kadar kişiyi istihdam edecekti."
            },
            tags: ["sci"]
          },
          {
            d: "21",
            h: { en: "The Warsaw ghetto emptied", tr: "Varşova gettosu boşaltılıyor" },
            x: {
              en: "The Great Deportation ended on Yom Kippur, 21 September. Of some 350,000 Jews in the ghetto in July, about 265,000 had been sent to Treblinka and some 10,000 killed in the ghetto; only about 35,000 remained legally, most of them workers in German workshops, with perhaps 20,000–25,000 more in hiding. In the silence that followed, the young members of the Jewish Combat Organisation (ŻOB), founded in July, began to prepare for resistance.",
              tr: "Büyük Sürgün 21 Eylül’de, Yom Kippur’da sona erdi. Temmuzda gettoda bulunan 350.000 kadar Yahudiden 265.000 kadarı Treblinka’ya gönderilmiş, 10.000 kadarı gettoda öldürülmüştü; gettoda yasal olarak yalnızca 35.000 kadar kişi kalmıştı, bunların çoğu Alman atölyelerinde çalışan işçilerdi; belki 20.000–25.000 kişi de saklanıyordu. Ardından çöken sessizlikte, temmuzda kurulan Yahudi Savaş Örgütü’nün (ŻOB) genç üyeleri direnişe hazırlanmaya başladı."
            },
            tags: ["hol"]
          }
        ]
      },
      {
        m: 10,
        title: { en: "El Alamein", tr: "El Alameyn" },
        intro: {
          en: "Montgomery’s Eighth Army opened the Second Battle of El Alamein with a barrage of nearly 900 guns. In Stalingrad the Germans threw fresh divisions against the factory district and pinned the defenders against the Volga, while on Guadalcanal the Japanese made their greatest effort to retake the airfield. Germany told Türkiye and other neutral states to bring home their Jewish citizens from occupied Europe, or see them share the fate of the rest.",
          tr: "Montgomery’nin 8. Ordusu İkinci El Alameyn Muharebesi’ni 900’e yakın topun yaylım ateşiyle başlattı. Stalingrad’da Almanlar fabrika bölgesine taze tümenler sürdü ve savunucuları Volga’ya dayadı; Guadalcanal’da ise Japonlar havaalanını geri almak için en büyük çabalarını gösterdi. Almanya, Türkiye’ye ve öteki tarafsız devletlere işgal altındaki Avrupa’daki Yahudi vatandaşlarını geri çağırmalarını, yoksa onların da ötekilerin akıbetini paylaşacağını bildirdi."
        },
        why: {
          en: "In October 1942 the Axis was stretched to breaking point on three fronts at once. El Alamein would become the British Empire’s first great land victory over Germany, and at Stalingrad and on Guadalcanal the attackers were bleeding themselves white against defenders who would not give way.",
          tr: "Ekim 1942’de Mihver aynı anda üç cephede kopma noktasına kadar gerildi. El Alameyn, İngiliz İmparatorluğu’nun Almanya’ya karşı kazandığı ilk büyük kara zaferi olacaktı; Stalingrad’da ve Guadalcanal’da ise saldıranlar, geri adım atmayan savunuculara karşı kan kaybediyordu."
        },
        events: [
          {
            d: "1–31",
            h: { en: "Turkish Jews in occupied France", tr: "İşgal altındaki Fransa’da Türk Yahudileri" },
            x: {
              en: "From October Germany told Türkiye and other neutral and allied states to bring home their Jewish citizens from German-occupied Western Europe; those left behind would share the fate of the other Jews. Thousands of Jews of Turkish origin lived in France, but many had lost their citizenship, and Ankara was reluctant to take them back. Research by the historian Corry Guttstadt shows that only a few hundred were brought home while some 2,000 were deported to Auschwitz, although a few Turkish diplomats in France issued papers that saved individual lives.",
              tr: "Ekimden itibaren Almanya, Türkiye’ye ve öteki tarafsız ve müttefik devletlere Alman işgalindeki Batı Avrupa’da yaşayan Yahudi vatandaşlarını geri çağırmalarını, geride kalanların öteki Yahudilerin akıbetini paylaşacağını bildirdi. Fransa’da binlerce Türkiye kökenli Yahudi yaşıyordu; ama birçoğu vatandaşlığını yitirmişti ve Ankara onları geri almaya isteksizdi. Tarihçi Corry Guttstadt’ın araştırmasına göre yalnızca birkaç yüz kişi ülkeye getirilirken 2.000 kadarı Auschwitz’e sürüldü; Fransa’daki bazı Türk diplomatlar ise verdikleri belgelerle tek tek insanların hayatını kurtardı."
            },
            tags: ["tr", "hol", "dip"]
          },
          {
            d: "3",
            h: { en: "A rocket reaches the edge of space", tr: "Bir roket uzayın eşiğinde" },
            x: {
              en: "At Peenemünde on the Baltic coast, Wernher von Braun’s team made the first successful launch of the A4 rocket, later known as the V-2, which climbed to the edge of space. The army saw it as a weapon for striking London; its production, from 1943 in underground tunnels at Mittelbau-Dora, would cost the lives of more concentration camp prisoners than the rocket itself killed in its attacks. After the war the same engineers built the rockets of the space age.",
              tr: "Baltık kıyısındaki Peenemünde’de Wernher von Braun’un ekibi, sonradan V-2 adıyla bilinecek A4 roketinin ilk başarılı atışını yaptı; roket uzayın eşiğine kadar yükseldi. Ordu onu Londra’yı vuracak bir silah olarak görüyordu; 1943’ten itibaren Mittelbau-Dora’nın yeraltı tünellerinde yapılan üretimi, roketin saldırılarda öldürdüğünden daha fazla toplama kampı tutuklusunun canına mal olacaktı. Savaştan sonra aynı mühendisler uzay çağının roketlerini yaptı."
            },
            tags: ["sci"]
          },
          {
            d: "11–26",
            h: { en: "The October battles for Guadalcanal", tr: "Guadalcanal için ekim muharebeleri" },
            x: {
              en: "On the night of 11–12 October an American cruiser force won the night battle of Cape Esperance, but two nights later Japanese battleships shelled Henderson Field for more than an hour and destroyed about half its aircraft. From 23 to 26 October the Japanese army hurled itself at the Marine and army perimeter around the airfield and was thrown back with heavy losses. At sea, in the Battle of the Santa Cruz Islands on 26 October, Japanese carrier aircraft sank the USS Hornet and badly damaged Enterprise, leaving the damaged Enterprise for a time as the only American carrier in the South Pacific, but the Japanese lost so many experienced aircrew that their carriers could not fight again for months.",
              tr: "11’i 12 Ekim’e bağlayan gece bir Amerikan kruvazör kuvveti Cape Esperance gece muharebesini kazandı; ama iki gece sonra Japon muharebe gemileri Henderson Field’ı bir saatten uzun süre topa tutarak uçaklarının yarısı kadarını yok etti. 23–26 Ekim’de Japon ordusu havaalanının çevresindeki deniz piyadesi ve kara ordusu hattına kendini paralarcasına saldırdı ve ağır kayıplarla geri püskürtüldü. Denizde, 26 Ekim’deki Santa Cruz Adaları Muharebesi’nde Japon uçak gemisi uçakları USS Hornet’i batırdı ve Enterprise’ı ağır hasara uğrattı; hasarlı Enterprise bir süre Güney Pasifik’te Amerikalıların elindeki tek uçak gemisi olarak kaldı, ama Japonlar o kadar çok deneyimli pilot kaybetti ki uçak gemileri aylarca yeniden savaşamadı."
            },
            tags: ["pac", "sea", "air"]
          },
          {
            d: "14",
            h: { en: "The factory district", tr: "Fabrika bölgesi" },
            x: {
              en: "The Germans launched their heaviest assault yet on Stalingrad’s northern factory district, the Tractor Factory, the Barricades gun works and the Red October steel plant. With massive air support they took the Tractor Factory and reached the Volga in several places, cutting Chuikov’s army into pockets only a few hundred metres deep. Supplied across the river by night, the defenders held on in the rubble; in the city centre a platoon under Sergeant Yakov Pavlov had held a four-storey apartment block since late September, and it became famous as Pavlov’s House.",
              tr: "Almanlar Stalingrad’ın kuzeyindeki fabrika bölgesine, Traktör Fabrikası’na, Barrikady top fabrikasına ve Kızıl Ekim (Krasny Oktyabr) çelik fabrikasına o güne kadarki en ağır saldırılarını başlattı. Büyük hava desteğiyle Traktör Fabrikası’nı aldılar ve birkaç noktada Volga’ya ulaşarak Çuykov’un ordusunu yalnızca birkaç yüz metre derinliğinde ceplere böldüler. Geceleri ırmağın öte yakasından ikmal edilen savunucular enkazın içinde tutundu; şehir merkezinde Çavuş Yakov Pavlov komutasındaki küçük bir birlik eylül sonundan beri dört katlı bir apartmanı elinde tutuyordu ve bina Pavlov’un Evi adıyla ünlendi."
            },
            tags: ["east"]
          },
          {
            d: "16",
            h: { en: "Cyclone over Bengal", tr: "Bengal’de kasırga" },
            x: {
              en: "A cyclone and storm surge struck the coast of Midnapore in Bengal, killing thousands of people and destroying the rice crop across a wide area. Coming on top of the loss of rice imports from Japanese-occupied Burma, the British removal of boats and stocks from coastal districts for fear of invasion, and wartime inflation, the disaster set the stage for famine. In 1943 the Bengal famine would kill 2–3 million people.",
              tr: "Bir kasırga ve dev dalga Bengal’de Midnapore kıyısını vurdu; binlerce insan öldü ve geniş bir bölgede pirinç hasadı yok oldu. Japon işgalindeki Birmanya’dan pirinç ithalatının kesilmesinin, istila korkusuyla İngilizlerin kıyı bölgelerindeki teknelere ve stoklara el koymasının ve savaş enflasyonunun üstüne gelen bu felaket, kıtlığın zeminini hazırladı. 1943’te Bengal kıtlığı 2–3 milyon insanın ölümüne yol açacaktı."
            },
            tags: ["asia", "home"]
          },
          {
            d: "18",
            h: { en: "The Commando Order", tr: "Komando Emri" },
            x: {
              en: "Hitler secretly ordered that Allied commandos captured in Europe or Africa were to be killed rather than taken prisoner, even if they were in uniform and trying to surrender. The order led to the murder of dozens of British, Norwegian and American soldiers, and after the war it was among the charges brought against senior German officers at Nuremberg.",
              tr: "Hitler gizli bir emirle, Avrupa’da ya da Afrika’da yakalanan Müttefik komandolarının üniformalı olsalar ve teslim olmaya çalışsalar bile esir alınmayıp öldürülmesini emretti. Emir, onlarca İngiliz, Norveçli ve Amerikalı askerin öldürülmesine yol açtı ve savaştan sonra Nürnberg’de üst düzey Alman subaylarına yöneltilen suçlamalar arasında yer aldı."
            },
            tags: ["west", "dip"]
          },
          {
            d: "23",
            h: { en: "The Second Battle of El Alamein", tr: "İkinci El Alameyn Muharebesi" },
            x: {
              en: "At 9.40 p.m. on 23 October nearly 900 guns opened fire along the Alamein line, and the infantry of the Eighth Army began clearing paths through the German and Italian minefields for the tanks. Montgomery had some 195,000 men and more than 1,000 tanks against about 116,000 Germans and Italians with some 550; Rommel, on sick leave in Germany, hurried back on 25 October to find his army short of fuel and ammunition. After twelve days of attrition, which Montgomery called a dogfight, the Axis line was broken.",
              tr: "23 Ekim akşamı saat 21.40’ta El Alameyn hattı boyunca 900’e yakın top ateş açtı ve 8. Ordu’nun piyadesi tanklar için Alman ve İtalyan mayın tarlalarında yol açmaya başladı. Montgomery’nin elinde 195.000 kadar asker ve 1.000’i aşkın tank vardı, karşısında ise 550 kadar tankı olan 116.000 kadar Alman ve İtalyan askeri bulunuyordu; Almanya’da hastalık iznindeki Rommel 25 Ekim’de aceleyle döndü ve ordusunu yakıt ve cephane sıkıntısı içinde buldu. Montgomery’nin it dalaşı dediği on iki günlük bir yıpratma muharebesinden sonra Mihver hattı yarıldı."
            },
            tags: ["med"]
          },
          {
            d: "30",
            h: { en: "Codebooks from U-559", tr: "U-559’dan şifre kitapları" },
            x: {
              en: "Off Port Said in the eastern Mediterranean, destroyers forced U-559 to the surface, and three men from HMS Petard swam to the sinking boat and passed out its codebooks. Two of them, Lieutenant Tony Fasson and Able Seaman Colin Grazier, went down with the submarine; 16-year-old canteen assistant Tommy Brown survived. Rushed to Bletchley Park, the documents helped the codebreakers break back into the U-boats’ four-rotor cipher in December.",
              tr: "Doğu Akdeniz’de Port Said açıklarında destroyerler U-559’u su yüzüne çıkmaya zorladı; HMS Petard’dan üç kişi batmakta olan denizaltıya yüzerek şifre kitaplarını dışarı çıkardı. Bunlardan ikisi, Yüzbaşı Tony Fasson ile denizci Colin Grazier, denizaltıyla birlikte battı; 16 yaşındaki kantin görevlisi Tommy Brown kurtuldu. Apar topar Bletchley Park’a ulaştırılan belgeler, şifre çözücülerin aralıkta denizaltıların dört rotorlu şifresini yeniden kırmasına yardım etti."
            },
            tags: ["sea", "sci"]
          }
        ]
      },
      {
        m: 11,
        title: { en: "The End of the Beginning", tr: "Başlangıcın Sonu" },
        intro: {
          en: "Rommel’s army broke at El Alamein, and days later American and British troops landed in French North Africa; Germany answered by occupying the rest of France, and the French fleet scuttled itself at Toulon. At Stalingrad the Red Army struck the weak flanks of the German Sixth Army and encircled it. In Ankara the Grand National Assembly passed the Capital Tax, which would fall hardest on the country’s non-Muslim citizens.",
          tr: "Rommel’in ordusu El Alameyn’de çöktü; birkaç gün sonra Amerikan ve İngiliz birlikleri Fransız Kuzey Afrikası’na çıktı. Almanya Fransa’nın geri kalanını işgal ederek karşılık verdi, Fransız donanması da Toulon’da kendi gemilerini batırdı. Stalingrad’da Kızıl Ordu Alman 6. Ordusu’nun zayıf kanatlarına yüklenip onu kuşattı. Ankara’da ise Türkiye Büyük Millet Meclisi, en ağır yükü ülkenin gayrimüslim yurttaşlarına bindirecek Varlık Vergisi’ni kabul etti."
        },
        why: {
          en: "November 1942 was the turning point of the war on three continents, as the Axis lost the initiative in North Africa, in Russia and, at Guadalcanal, in the Pacific. In Türkiye the Capital Tax showed how the pressures of war could turn a neutral state against its own minorities.",
          tr: "Kasım 1942, Mihver’in Kuzey Afrika’da, Rusya’da ve Guadalcanal’da, yani Pasifik’te inisiyatifi yitirmesiyle savaşın üç kıtadaki dönüm noktası oldu. Türkiye’de ise Varlık Vergisi, savaşın baskılarının tarafsız bir devleti kendi azınlıklarına karşı nasıl çevirebildiğini gösterdi."
        },
        events: [
          {
            d: "2–4",
            h: { en: "Rommel breaks; “the end of the beginning”", tr: "Rommel çöküyor; “başlangıcın sonu”" },
            x: {
              en: "Operation Supercharge, launched on 2 November, broke the Axis line, and on 4 November Rommel, disregarding Hitler’s order to stand fast, began a retreat that would take his army more than 2,000 km back to Tunisia; some 30,000 Germans and Italians were taken prisoner. On 10 November, at the Mansion House in London, Churchill declared, “Now this is not the end. It is not even the beginning of the end. But it is, perhaps, the end of the beginning.” Church bells, silent since 1940, rang out across Britain on 15 November.",
              tr: "2 Kasım’da başlayan Supercharge Harekâtı Mihver hattını yardı; 4 Kasım’da Rommel, Hitler’in olduğu yerde direnme emrine aldırmadan, ordusunu 2.000 kilometreyi aşan bir yolla Tunus’a kadar götürecek geri çekilmeyi başlattı ve 30.000 kadar Alman ve İtalyan esir düştü. 10 Kasım’da Churchill, Londra’daki Mansion House’ta “Şimdi, bu son değil. Sonun başlangıcı bile değil. Ama belki de başlangıcın sonu.” dedi. 1940’tan beri susan kilise çanları 15 Kasım’da İngiltere’nin dört bir yanında çaldı."
            },
            tags: ["med", "home"]
          },
          {
            d: "8",
            h: { en: "Operation Torch", tr: "Meşale Harekâtı (Torch)" },
            x: {
              en: "Under General Dwight D. Eisenhower, American and British troops landed at Casablanca, Oran and Algiers in French North Africa, the largest amphibious operation yet attempted. Vichy French forces resisted for up to three days, at the cost of well over a thousand French and several hundred Allied lives, until Admiral François Darlan, who happened to be in Algiers, ordered a general ceasefire on 10 November. Germany rushed troops by air into Tunisia, and the race for Tunis began.",
              tr: "General Dwight D. Eisenhower komutasındaki Amerikan ve İngiliz birlikleri, o güne kadar denenmiş en büyük çıkarma harekâtıyla Fransız Kuzey Afrikası’nda Kazablanka’ya, Oran’a ve Cezayir’e çıktı. Vichy Fransız kuvvetleri üç güne kadar direndi; Fransızlar binin çok üzerinde, Müttefikler birkaç yüz ölü verdi. Sonunda tesadüfen Cezayir’de bulunan Amiral François Darlan 10 Kasım’da genel ateşkes emri verdi. Almanya Tunus’a havadan asker yığdı ve Tunus’a ilk kimin varacağı yarışı başladı."
            },
            tags: ["med", "sea", "dip"]
          },
          {
            d: "11",
            h: { en: "The Capital Tax", tr: "Varlık Vergisi" },
            x: {
              en: "Proposed by Saracoğlu’s government as a one-off levy on wealth and war profits to curb inflation and pay for the army, the Capital Tax (Varlık Vergisi) was passed unanimously by the 350 deputies present in the Grand National Assembly. The amounts were set not by any formula but by local commissions, and non-Muslim citizens, Greeks, Armenians and Jews, were typically assessed at several times the rate of Muslims of similar wealth, with foreigners in between. Those who could not pay by the deadline faced the seizure of their property and, from January 1943, forced labour in eastern Anatolia.",
              tr: "Saracoğlu hükümetinin enflasyonu frenlemek ve orduyu finanse etmek için servete ve savaş kazançlarına bir defaya mahsus konacak bir vergi olarak önerdiği Varlık Vergisi, Türkiye Büyük Millet Meclisi’nde hazır bulunan 350 milletvekilinin oybirliğiyle kabul edildi. Vergi miktarlarını bir formül değil yerel komisyonlar belirliyordu; Rum, Ermeni ve Yahudi gayrimüslim yurttaşlara genellikle benzer servetteki Müslümanlardan kat kat yüksek vergi biçildi, yabancılar ise ikisinin arasında kaldı. Süresi içinde ödeyemeyenleri mallarına el konması ve Ocak 1943’ten itibaren Doğu Anadolu’da zorunlu çalışma bekliyordu."
            },
            tags: ["tr", "home"]
          },
          {
            d: "11–27",
            h: { en: "Vichy France occupied; the fleet at Toulon", tr: "Vichy Fransası işgal ediliyor; Toulon’daki filo" },
            x: {
              en: "In response to Torch, German and Italian troops marched into the unoccupied zone of France on 11 November, ending the fiction of Vichy independence. When German forces reached the naval base at Toulon on 27 November to seize the French fleet, the crews scuttled some 77 warships, among them three battleships and seven cruisers, rather than let them fall into German hands. The Jews who had found refuge in the south of France were now within the Germans’ reach, although the Italian zone protected many of them.",
              tr: "Meşale Harekâtı’na karşılık Alman ve İtalyan birlikleri 11 Kasım’da Fransa’nın işgal edilmemiş bölgesine girdi ve Vichy’nin bağımsızlık kurgusuna son verdi. Alman kuvvetleri 27 Kasım’da Fransız filosunu ele geçirmek için Toulon deniz üssüne ulaştığında mürettebatlar, aralarında üç muharebe gemisi ve yedi kruvazörün bulunduğu 77 kadar savaş gemisini Almanların eline geçmesin diye batırdı. Fransa’nın güneyine sığınmış Yahudiler artık Almanların erişimindeydi; ama İtalyan bölgesi birçoğunu korudu."
            },
            tags: ["west", "sea", "hol"]
          },
          {
            d: "12–15",
            h: { en: "The naval battle of Guadalcanal", tr: "Guadalcanal deniz muharebesi" },
            x: {
              en: "In three nights of close-range fighting around Guadalcanal, American cruisers and destroyers and then the battleships Washington and South Dakota turned back Japanese forces trying to bombard Henderson Field and land reinforcements. The Japanese lost the battleships Hiei and Kirishima and most of a transport convoy; the Americans lost two admirals, several destroyers and the cruisers Atlanta and Juneau; the Juneau went down with nearly 700 men, among them the five Sullivan brothers. After this defeat Japan could no longer reinforce the island in strength.",
              tr: "Guadalcanal çevresinde üç gece süren yakın mesafe çarpışmalarında Amerikan kruvazörleri ve destroyerleri, ardından Washington ve South Dakota muharebe gemileri, Henderson Field’ı topa tutmaya ve takviye çıkarmaya çalışan Japon kuvvetlerini geri çevirdi. Japonlar Hiei ve Kirishima muharebe gemilerini ve bir nakliye konvoyunun çoğunu kaybetti; Amerikalılar ise iki amiralini, birkaç destroyerini ve Atlanta ile Juneau kruvazörlerini yitirdi; Juneau, aralarında beş Sullivan kardeşin de bulunduğu 700’e yakın kişiyle birlikte battı. Bu yenilgiden sonra Japonya adaya güçlü takviye gönderemez oldu."
            },
            tags: ["pac", "sea"]
          },
          {
            d: "19",
            h: { en: "Operation Uranus", tr: "Uranüs Harekâtı" },
            x: {
              en: "In fog and snow, Soviet armies north-west of Stalingrad smashed through the Romanian Third Army on the Don, and the next day a second blow fell on the Romanian Fourth Army south of the city. On 23 November the two pincers met at Kalach on the Don, trapping the German Sixth Army and part of the Fourth Panzer Army, some 250,000–300,000 men in all. Göring promised to supply them by air, and Hitler forbade Paulus to break out.",
              tr: "Sis ve kar içinde Stalingrad’ın kuzeybatısındaki Sovyet orduları Don üzerinde Romen 3. Ordusu’nu yardı; ertesi gün ikinci bir darbe şehrin güneyinde Romen 4. Ordusu’na indi. 23 Kasım’da iki kıskaç Don kıyısındaki Kalaç’ta birleşti ve Alman 6. Ordusu ile 4. Panzer Ordusu’nun bir kısmını, toplam 250.000–300.000 askeri kuşatma çemberine aldı. Göring onları havadan ikmal edeceğine söz verdi, Hitler de Paulus’un çemberi yarmasını yasakladı."
            },
            tags: ["east"]
          },
          {
            d: "24",
            h: { en: "Two million dead", tr: "İki milyon ölü" },
            x: {
              en: "Having received confirmation from the State Department, Rabbi Stephen Wise told the press in Washington that the Nazis had already killed some two million Jews in a campaign of extermination. In the same days the Polish courier Jan Karski reached London with eyewitness accounts of the Warsaw ghetto and of the transit camp at Izbica, which he would soon report to Eden and, in 1943, to Roosevelt. Many newspapers still buried the story on their inside pages.",
              tr: "ABD Dışişleri Bakanlığı’ndan doğrulama alan Haham Stephen Wise, Washington’da basına Nazilerin bir imha kampanyasıyla şimdiden iki milyon kadar Yahudiyi öldürdüğünü açıkladı. Aynı günlerde Polonyalı kurye Jan Karski, Varşova gettosuna ve Izbica’daki geçiş kampına ilişkin tanıklıklarıyla Londra’ya ulaştı; bunları kısa süre sonra Eden’e, 1943’te de Roosevelt’e anlatacaktı. Pek çok gazete haberi hâlâ iç sayfalara gömüyordu."
            },
            tags: ["hol", "dip"]
          },
          {
            d: "30",
            h: { en: "Tassafaronga", tr: "Tassafaronga" },
            x: {
              en: "On the night of 30 November eight Japanese destroyers bringing supplies to Guadalcanal were surprised off Tassafaronga by an American cruiser squadron. The Japanese answered with a spread of long-range torpedoes that sank the cruiser Northampton and wrecked three others, at the cost of a single destroyer. Tactically the Americans had lost, but the Japanese still could not keep their troops on the island supplied.",
              tr: "30 Kasım gecesi Guadalcanal’a ikmal getiren sekiz Japon destroyeri, Tassafaronga açıklarında bir Amerikan kruvazör filosunca gafil avlandı. Japonlar uzun menzilli torpidolardan oluşan bir yaylımla karşılık verdi; Northampton kruvazörünü batırdı, üç kruvazörü de ağır hasara uğrattı ve yalnızca bir destroyer kaybetti. Taktik açıdan Amerikalılar yenilmişti, ama Japonlar adadaki birliklerini yine de besleyemiyordu."
            },
            tags: ["pac", "sea"]
          }
        ]
      },
      {
        m: 12,
        title: { en: "Winter Storm", tr: "Kış Fırtınası" },
        intro: {
          en: "Manstein’s attempt to break through to the Sixth Army at Stalingrad stalled some 50 km short of the pocket, as new Soviet blows shattered the Italian army on the middle Don. In Chicago the first nuclear reactor was started up under a football stand, and in London the Beveridge Report promised a welfare state after the war. The Allies declared publicly that Germany was exterminating the Jews of Europe, and in Istanbul the lists of the Capital Tax were posted.",
          tr: "Manstein’ın Stalingrad’daki 6. Ordu’ya ulaşma girişimi çembere 50 kilometre kadar kala tıkandı; yeni Sovyet darbeleri Don’un orta kesimindeki İtalyan ordusunu dağıttı. Chicago’da bir stadın tribünleri altında ilk nükleer reaktör çalıştırıldı, Londra’da Beveridge Raporu savaştan sonra bir refah devleti vaat etti. Müttefikler Almanya’nın Avrupa Yahudilerini yok ettiğini açıkça ilan etti; İstanbul’da ise Varlık Vergisi listeleri asıldı."
        },
        why: {
          en: "By the end of 1942 the Sixth Army was doomed and the Axis was on the defensive everywhere, while American science and industry were only beginning to show their full power. The Allied declaration of 17 December named the Holocaust for what it was, but it brought no rescue, and 1942 remained the deadliest year of the genocide.",
          tr: "1942 sonunda 6. Ordu’nun kaderi mühürlenmişti ve Mihver her yerde savunmadaydı; Amerikan bilimi ve sanayisi ise gücünü göstermeye daha yeni başlıyordu. 17 Aralık bildirisi Holokost’u adıyla andı, ama hiçbir kurtarma getirmedi; 1942 soykırımın en ölümcül yılı olarak kaldı."
        },
        events: [
          {
            d: "1–31",
            h: { en: "Famine gathers in Bengal", tr: "Bengal’de kıtlık yaklaşıyor" },
            x: {
              en: "Through the winter the price of rice in Bengal climbed steeply, driven by the loss of Burmese imports, hoarding, army and industrial buying around Calcutta and wartime inflation, while the provincial and imperial authorities failed to control prices or to declare a famine. By the summer of 1943 the poorest villagers were starving and streaming into Calcutta; the famine would kill 2–3 million people.",
              tr: "Kış boyunca Bengal’de pirinç fiyatı, Birmanya ithalatının kesilmesi, istifçilik, Kalküta çevresinde ordunun ve sanayinin yaptığı alımlar ve savaş enflasyonu yüzünden hızla tırmandı; eyalet ve imparatorluk yönetimleri ise fiyatları denetleyemedi ve kıtlık ilan etmedi. 1943 yazına gelindiğinde en yoksul köylüler açlık çekiyor ve Kalküta’ya akın ediyordu; kıtlık 2–3 milyon insanın ölümüne yol açacaktı."
            },
            tags: ["asia", "home"]
          },
          {
            d: "1",
            h: { en: "The Beveridge Report", tr: "Beveridge Raporu" },
            x: {
              en: "Sir William Beveridge’s report on social insurance proposed a single national scheme to protect every citizen from the cradle to the grave against what he called the five giants of want, disease, ignorance, squalor and idleness. People queued to buy it, and it sold hundreds of thousands of copies. It became the blueprint for Britain’s post-war welfare state and National Health Service.",
              tr: "Sir William Beveridge’in sosyal sigorta raporu, her yurttaşı beşikten mezara kadar, kendi deyişiyle yoksulluk, hastalık, cehalet, sefalet ve işsizlikten oluşan beş devden koruyacak tek bir ulusal sistem önerdi. Raporu almak için kuyruklar oluştu ve yüz binlerce satıldı. Rapor, İngiltere’nin savaş sonrası refah devletinin ve Ulusal Sağlık Hizmeti’nin taslağı oldu."
            },
            tags: ["home"]
          },
          {
            d: "2",
            h: { en: "Chicago Pile-1", tr: "Chicago Pile-1" },
            x: {
              en: "At 3.25 p.m., in a squash court under the stands of a disused football stadium at the University of Chicago, Enrico Fermi’s team achieved the first self-sustaining nuclear chain reaction. Arthur Compton then telephoned James Conant and passed on the news in code, “The Italian navigator has just landed in the new world.” The experiment opened the way to the great production reactors of the Manhattan Project.",
              tr: "Saat 15.25’te, Chicago Üniversitesi’nde kullanılmayan bir Amerikan futbolu stadının tribünleri altındaki bir squash salonunda Enrico Fermi’nin ekibi, kendi kendini sürdüren ilk nükleer zincirleme tepkimeyi gerçekleştirdi. Arthur Compton ardından James Conant’ı telefonla arayıp haberi şifreli bir dille, “İtalyan denizci az önce Yeni Dünya’ya ayak bastı.” diyerek iletti. Deney, Manhattan Projesi’nin büyük üretim reaktörlerinin yolunu açtı."
            },
            tags: ["sci"]
          },
          {
            d: "4–17",
            h: { en: "The Allies name the crime", tr: "Müttefikler suçu adıyla anıyor" },
            x: {
              en: "On 4 December the underground Council for Aid to Jews, Żegota, was founded in occupied Poland, and on 10 December the Polish government-in-exile sent the Allied governments a note documenting the mass murder of Poland’s Jews. On 17 December Britain, the United States, the Soviet Union and eight other Allied governments, together with the French National Committee, declared that the German authorities were carrying out Hitler’s intention to exterminate the Jewish people of Europe and promised that those responsible would not escape retribution; when Anthony Eden read the declaration in the House of Commons, the members rose and stood in silence. An SS telegram of January 1943, intercepted by British codebreakers but not understood at the time, counted 1,274,166 people brought to the four Operation Reinhard camps by the end of 1942.",
              tr: "4 Aralık’ta işgal altındaki Polonya’da yeraltı örgütü Yahudilere Yardım Konseyi Żegota kuruldu; 10 Aralık’ta sürgündeki Polonya hükümeti Müttefik hükümetlere Polonya Yahudilerinin toplu olarak öldürülmesini belgeleyen bir nota gönderdi. 17 Aralık’ta İngiltere, ABD, Sovyetler Birliği ve sekiz Müttefik hükümet daha, Fransız Ulusal Komitesi ile birlikte, Alman makamlarının Hitler’in Avrupa Yahudilerini yok etme niyetini uygulamaya koyduğunu ilan etti ve sorumluların cezasız kalmayacağına söz verdi; Anthony Eden bildiriyi Avam Kamarası’nda okuduğunda milletvekilleri ayağa kalkıp sessizce saygı duruşunda bulundu. İngiliz şifre çözücülerin yakalayıp o sırada anlamlandıramadığı Ocak 1943 tarihli bir SS telgrafı, 1942 sonuna kadar dört Reinhard kampına 1.274.166 kişinin getirildiğini sayıyordu."
            },
            tags: ["hol", "dip"]
          },
          {
            d: "12",
            h: { en: "Operation Winter Storm", tr: "Kış Fırtınası Harekâtı" },
            x: {
              en: "Field Marshal Erich von Manstein launched a relief attack from the south-west toward the Stalingrad pocket, and by 19 December his panzers had fought their way to the Myshkova river, about 50 km from the trapped army. Paulus, forbidden by Hitler to abandon the city and short of fuel, did not break out to meet them. On 16 December the Red Army had opened Operation Little Saturn on the middle Don, shattering the Italian Eighth Army and threatening Manstein’s rear, and by 24 December the relief force was falling back.",
              tr: "Mareşal Erich von Manstein Stalingrad çemberine güneybatıdan bir kurtarma taarruzu başlattı ve 19 Aralık’a gelindiğinde panzerleri, kuşatılmış ordunun 50 kilometre kadar yakınındaki Mışkova Irmağı’na ulaşmıştı. Hitler’in şehri bırakmasını yasakladığı, yakıtı da kıt olan Paulus, onlarla buluşmak için çemberi yarmaya kalkışmadı. 16 Aralık’ta Kızıl Ordu Don’un orta kesiminde Küçük Satürn Harekâtı’nı başlatarak İtalyan 8. Ordusu’nu dağıtmış ve Manstein’ın gerisini tehdit etmişti; 24 Aralık’ta kurtarma kuvveti geri çekiliyordu."
            },
            tags: ["east"]
          },
          {
            d: "13",
            h: { en: "Bletchley reads Shark again", tr: "Bletchley Shark’ı yeniden okuyor" },
            x: {
              en: "Using the codebooks recovered from U-559, the codebreakers at Bletchley Park broke back into the four-rotor U-boat cipher they called Shark after ten months of darkness. Convoys could once again be routed around the wolf packs, and the decrypts helped turn the Battle of the Atlantic in the spring of 1943. Meanwhile a growing fleet of Allied escorts, long-range aircraft and new radar was closing the gaps in which the U-boats hunted.",
              tr: "U-559’dan kurtarılan şifre kitaplarını kullanan Bletchley Park’taki şifre çözücüler, on aylık karanlıktan sonra Shark (Köpekbalığı) adını verdikleri dört rotorlu denizaltı şifresini yeniden kırdı. Konvoylar yeniden kurt sürülerinin çevresinden dolaştırılabildi ve çözülen mesajlar 1943 baharında Atlantik Muharebesi’nin seyrinin değişmesine yardım etti. Bu arada büyüyen Müttefik refakat filosu, uzun menzilli uçaklar ve yeni radarlar da denizaltıların avlandığı boşlukları kapatıyordu."
            },
            tags: ["sci", "sea"]
          },
          {
            d: "17–18",
            h: { en: "The tax lists are posted", tr: "Vergi listeleri asılıyor" },
            x: {
              en: "In mid-December the commissions’ lists were posted in Istanbul, and taxpayers learned how much they owed and that they had 15 to 30 days to pay. Many non-Muslim merchants, shopkeepers and craftsmen faced demands far beyond their means; shops and houses were sold off at a fraction of their value, often to Muslim businessmen. The Istanbul finance director, Faik Ökte, later wrote a searing account of the process, and the first defaulters were sent to the labour camp at Aşkale in January 1943.",
              tr: "Aralık ortasında komisyonların listeleri İstanbul’da asıldı; mükellefler ne kadar borçlu olduklarını ve ödemek için 15 ila 30 günleri bulunduğunu öğrendi. Pek çok gayrimüslim tüccar, esnaf ve zanaatkâr gücünü çok aşan taleplerle karşılaştı; dükkânlar ve evler değerinin çok altında, çoğu zaman Müslüman iş adamlarına satıldı. İstanbul Defterdarı Faik Ökte sürecin acı bir hikâyesini sonradan kaleme aldı; ödeyemeyenlerin ilk kafilesi Ocak 1943’te Aşkale çalışma kampına gönderildi."
            },
            tags: ["tr", "home"]
          },
          {
            d: "24",
            h: { en: "Darlan assassinated", tr: "Darlan’a suikast" },
            x: {
              en: "Admiral Darlan, whom Eisenhower had recognised as head of French North Africa in return for the ceasefire, a deal that caused outrage in Britain and America, was shot dead in Algiers by a young royalist, Fernand Bonnier de La Chapelle, who was executed two days later. His death cleared the way for General Henri Giraud and, in time, for de Gaulle to unite the French fighting on the Allied side.",
              tr: "Ateşkes karşılığında Eisenhower’ın Fransız Kuzey Afrikası’nın başı olarak tanıdığı ve bu anlaşmayla İngiltere’de ve Amerika’da öfke uyandıran Amiral Darlan, Cezayir’de genç bir kralcı olan Fernand Bonnier de La Chapelle tarafından vurularak öldürüldü; katil iki gün sonra idam edildi. Darlan’ın ölümü General Henri Giraud’nun, zamanla da de Gaulle’ün Müttefiklerin yanında savaşan Fransızları birleştirmesinin önünü açtı."
            },
            tags: ["med", "dip"]
          }
        ]
      }
    ]
  });
})();
