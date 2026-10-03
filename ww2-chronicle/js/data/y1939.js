/* The Second World War, Month by Month — data file.
 * Volume 1939 (W.years). Each month: title, intro, why, 7–8 events in date order.
 */
(function () {
  var W = window.WW2 = window.WW2 || {};
  W.years = W.years || [];
  W.years.push({
    y: 1939,
    title: { en: "The War Begins", tr: "Savaş Başlıyor" },
    intro: {
      en: "In the last four months of 1939 Poland was crushed between Germany and the Soviet Union, while Britain and France declared war but barely fought on land. At sea the war was real from its very first evening, and in the far north the Soviet attack on Finland opened a bitter winter campaign. Behind the lines the Nazi regime began its war on civilians — the murder of Poland’s elites, the marking and plundering of Polish Jews, and the secret killing of disabled people inside Germany itself. Türkiye signed an alliance with Britain and France, yet took great care never to be drawn into a war with the Soviet Union.",
      tr: "1939’un son dört ayında Polonya, Almanya ile Sovyetler Birliği arasında ezildi; İngiltere ve Fransa savaş ilan etti ama karada neredeyse hiç savaşmadı. Denizlerde savaş daha ilk akşamdan gerçekti; kuzeyde ise Sovyetlerin Finlandiya’ya saldırısı çetin bir kış seferini başlattı. Cephe gerisinde Nazi rejimi sivillere karşı savaşını açtı; Polonya’nın seçkinleri katledildi, Polonya Yahudileri damgalanıp mallarından edildi, Almanya’nın içinde de engelli insanlar gizlice öldürülmeye başlandı. Türkiye, İngiltere ve Fransa ile ittifak imzaladı, ama Sovyetler Birliği’yle bir savaşa sürüklenmemek için büyük özen gösterdi."
    },
    months: [
      {
        m: 9,
        title: { en: "Poland Stands Alone", tr: "Polonya Yalnız Kalıyor" },
        intro: {
          en: "Germany invaded Poland on 1 September, and two days later Britain and France declared war. The Polish army fought hard but was hopelessly outmatched; on 17 September the Soviet Union struck from the east, and Warsaw surrendered on 28 September. Behind the German lines, SS and police squads began the systematic murder of Polish civilians.",
          tr: "Almanya 1 Eylül’de Polonya’yı işgal etti, iki gün sonra da İngiltere ile Fransa savaş ilan etti. Polonya ordusu çetin bir direniş gösterdi ama güçler son derece dengesizdi; 17 Eylül’de Sovyetler Birliği doğudan saldırdı ve Varşova 28 Eylül’de teslim oldu. Alman hatlarının gerisinde SS ve polis birlikleri Polonyalı sivilleri sistemli biçimde öldürmeye başladı."
        },
        why: {
          en: "This was the start of the war in Europe — and of a new kind of war, waged against civilians as much as against armies. Poland’s allies did almost nothing in the west to help it, a lesson noted by both Hitler and Stalin. The division of Poland under the Nazi–Soviet pact created the occupation regimes under which millions would die.",
          tr: "Avrupa’daki savaş işte böyle başladı; ordular kadar sivillere karşı da yürütülen yeni türden bir savaştı bu. Polonya’nın müttefikleri batıda ona yardım etmek için neredeyse hiçbir şey yapmadı ve bu ders ne Hitler’in ne de Stalin’in gözünden kaçtı. Polonya’nın Nazi-Sovyet paktı uyarınca paylaşılması, milyonlarca insanın ölümüne sahne olacak işgal rejimlerini doğurdu."
        },
        events: [
          {
            d: "1",
            h: { en: "Wieluń and Westerplatte — the first blows", tr: "Wieluń ve Westerplatte’de ilk darbeler" },
            x: {
              en: "At about 4.40 a.m. German dive-bombers struck the small Polish town of Wieluń, which held no military targets; the hospital was among the first buildings hit, and estimates of the dead range from 127 documented victims to about 1,200. Minutes later, at 4.45 a.m., the old German battleship Schleswig-Holstein, in Danzig on a “courtesy visit”, opened fire on the Polish military depot at Westerplatte. Its garrison of about 200 men under Major Henryk Sucharski had been expected to hold out for 12 hours; it held out for seven days. Some 1.5 million German troops crossed the border from the west, north and south, after an SS unit had staged a fake “Polish” attack on the radio station at Gleiwitz the night before to give Hitler his pretext.",
              tr: "Saat 04.40 sularında Alman pike bombardıman uçakları, hiçbir askerî hedef barındırmayan küçük Polonya kasabası Wieluń’u vurdu; ilk isabet alan binalardan biri hastaneydi ve ölü sayısına ilişkin tahminler belgelenmiş 127 kurbandan 1.200 dolayına kadar uzanıyor. Birkaç dakika sonra, saat 04.45’te, Danzig’e “nezaket ziyareti” için gelmiş eski Alman zırhlısı Schleswig-Holstein, Westerplatte’deki Polonya askerî deposunu topa tuttu. Binbaşı Henryk Sucharski komutasındaki yaklaşık 200 kişilik garnizondan 12 saat dayanması bekleniyordu; yedi gün dayandı. Bir gece önce bir SS birliğinin Gleiwitz radyo istasyonuna sahnelediği sahte “Polonya” baskınını bahane eden Hitler’in yaklaşık 1,5 milyon askeri batıdan, kuzeyden ve güneyden sınırı geçti."
            },
            tags: ["east", "air"]
          },
          {
            d: "3",
            h: { en: "Britain and France declare war", tr: "İngiltere ve Fransa savaş ilan ediyor" },
            x: {
              en: "The British ultimatum demanding a German withdrawal from Poland expired at 11 a.m., and at 11.15 a.m. Neville Chamberlain spoke to the nation by radio from the Cabinet Room — “…I have to tell you now that no such undertaking has been received, and that consequently this country is at war with Germany.” France followed at 5 p.m., Australia and New Zealand the same day, and South Africa and Canada within a week. Britain had begun evacuating children, mothers and the vulnerable from its cities on 1 September — about 1.5 million people in the first few days — and the whole country was blacked out at night. Winston Churchill, for years the loudest critic of appeasement, returned to the government as First Lord of the Admiralty.",
              tr: "Almanya’nın Polonya’dan çekilmesini isteyen İngiliz ültimatomunun süresi saat 11.00’de doldu; 11.15’te Neville Chamberlain Kabine Odası’ndan radyoyla ulusa seslendi — “…Şimdi size söylemek zorundayım ki böyle bir taahhüt alınmamıştır ve dolayısıyla bu ülke Almanya ile savaş hâlindedir.” Fransa saat 17.00’de, Avustralya ile Yeni Zelanda aynı gün, Güney Afrika ve Kanada da bir hafta içinde savaşa girdi. İngiltere 1 Eylül’de çocukları, anneleri ve korunmaya muhtaç olanları şehirlerden tahliye etmeye başlamıştı — ilk birkaç günde yaklaşık 1,5 milyon kişi — ve bütün ülke geceleri karartmaya gömülmüştü. Yıllardır yatıştırma politikasının en yüksek sesli eleştirmeni olan Winston Churchill de Deniz Kuvvetleri Bakanı (First Lord of the Admiralty) olarak hükûmete döndü."
            },
            tags: ["dip", "home"]
          },
          {
            d: "3",
            h: { en: "The liner Athenia is torpedoed", tr: "Yolcu gemisi Athenia torpilleniyor" },
            x: {
              en: "That same evening, in the Atlantic north-west of Ireland, the submarine U-30 torpedoed the British liner Athenia, bound for Montreal with more than 1,100 passengers, many of them refugees and Americans; 117 people died. The U-boat’s commander, Fritz-Julius Lemp, had taken the liner for an armed merchant cruiser, and Berlin denied everything — Goebbels’s propaganda even claimed that Churchill had had a bomb planted on board to drag the United States into the war. Britain concluded that unrestricted submarine warfare had begun and started sailing merchant ships in escorted convoys. On 17 September U-29 sank the aircraft carrier Courageous off Ireland with the loss of 519 men, the first major British warship lost in the war.",
              tr: "Aynı akşam, Atlas Okyanusu’nda İrlanda’nın kuzeybatısında, U-30 denizaltısı aralarında çok sayıda mülteci ve Amerikalının da bulunduğu 1.100’ü aşkın yolcuyla Montreal’e giden İngiliz yolcu gemisi Athenia’yı torpilledi; 117 kişi hayatını kaybetti. Denizaltı komutanı Fritz-Julius Lemp gemiyi silahlı bir yardımcı kruvazör sanmıştı; Berlin her şeyi inkâr etti, Goebbels’in propagandası, ABD’yi savaşa sürüklemek için gemiye Churchill’in emriyle bomba konduğunu bile ileri sürdü. İngiltere sınırsız denizaltı savaşının başladığı sonucuna vardı ve ticaret gemilerini refakatli konvoylar hâlinde yola çıkarmaya başladı. 17 Eylül’de U-29, İrlanda açıklarında uçak gemisi Courageous’u batırdı; 519 denizcinin can verdiği bu kayıp, savaşta yitirilen ilk büyük İngiliz savaş gemisi oldu."
            },
            tags: ["sea"]
          },
          {
            d: "7",
            h: { en: "The Saar offensive — France’s token attack", tr: "Saar taarruzu, Fransa’nın göstermelik hücumu" },
            x: {
              en: "To honour its promise to Poland, the French army edged forward on a narrow front into the German Saarland, occupied about 20 abandoned villages and advanced at most 8 kilometres. The Germans had left only weak forces in the west, yet the French commander-in-chief, General Maurice Gamelin, halted on 12 September, and by mid-October his troops were back behind the Maginot Line. The British Expeditionary Force had begun crossing to France in the first days of September — more than 150,000 men by October — but it too dug in to wait. For Poland, promised a major offensive in the west within about two weeks of mobilisation, the silence on the Rhine was a death sentence.",
              tr: "Polonya’ya verdiği sözü yerine getirmek için Fransız ordusu dar bir cephede Almanya’nın Saar bölgesine girdi, boşaltılmış 20 kadar köyü işgal etti ve en fazla 8 kilometre ilerledi. Almanlar batıda yalnızca zayıf kuvvetler bırakmıştı; buna rağmen Fransız başkomutanı General Maurice Gamelin 12 Eylül’de ilerlemeyi durdurdu ve askerleri ekim ortasında Maginot Hattı’nın gerisine döndü. İngiliz Seferî Kuvveti eylülün ilk günlerinde Fransa’ya geçmeye başlamıştı — ekime kadar 150.000’i aşkın asker — ama o da mevzilere yerleşip beklemeye koyuldu. Seferberlikten sonraki iki hafta içinde batıda büyük bir taarruz vaadi almış olan Polonya için Ren kıyısındaki bu sessizlik bir ölüm fermanıydı."
            },
            tags: ["west"]
          },
          {
            d: "17",
            h: { en: "The Red Army invades from the east", tr: "Kızıl Ordu doğudan saldırıyor" },
            x: {
              en: "With the Polish army still fighting the Germans around Warsaw and on the Bzura river, the Soviet Union invaded eastern Poland, claiming that the Polish state had ceased to exist and that it had to protect Ukrainians and Belarusians. The ceasefire with Japan at Khalkhin Gol, in force since the day before, left Stalin free to act. Marshal Edward Rydz-Śmigły ordered his troops not to fight the Soviets except in self-defence; in the night of 17–18 September the Polish president and government crossed into Romania, where they were interned, and on 22 September German and Soviet officers held a joint parade in Brest-Litovsk. Some 230,000–250,000 Polish soldiers fell into Soviet captivity.",
              tr: "Polonya ordusu Varşova çevresinde ve Bzura Nehri boyunca Almanlarla hâlâ çarpışırken Sovyetler Birliği, Polonya devletinin artık var olmadığını ve Ukraynalılarla Beyaz Rusları korumak zorunda olduğunu ileri sürerek Polonya’nın doğusunu işgal etti. Bir gün önce Halhin Gol’de Japonya ile yürürlüğe giren ateşkes Stalin’in elini serbest bırakmıştı. Mareşal Edward Rydz-Śmigły birliklerine kendilerini savunmak dışında Sovyetlerle çatışmamalarını emretti; 17’yi 18 Eylül’e bağlayan gece Polonya cumhurbaşkanı ve hükûmeti Romanya’ya geçip orada gözaltına alındı, 22 Eylül’de de Alman ve Sovyet subayları Brest-Litovsk’ta ortak bir geçit töreni düzenledi. 230.000–250.000 kadar Polonyalı asker Sovyetlere esir düştü."
            },
            tags: ["east", "dip"]
          },
          {
            d: "17",
            h: { en: "China holds Changsha", tr: "Çin Changsha’yı elde tutuyor" },
            x: {
              en: "In central China the Japanese 11th Army under General Yasuji Okamura — about 120,000 men backed by river craft and aircraft — drove south towards Changsha, capital of Hunan province and the centre of a vital rice-growing region. General Xue Yue, commanding some 240,000 Chinese troops, gave ground, cut the attackers’ supply lines and struck at their flanks; on 29 September the Japanese reached the outskirts of the city but could go no further. On 6 October they fell back to the north. Both sides claimed success, but the city had held — in Asia, as in Europe, the war was settling into a long test of endurance.",
              tr: "Orta Çin’de General Yasuji Okamura komutasındaki Japon 11. Ordusu, nehir araçları ve uçaklarla desteklenen yaklaşık 120.000 askerle, Hunan eyaletinin başkenti ve hayati bir pirinç bölgesinin merkezi olan Changsha’ya doğru güneye yüklendi. Yaklaşık 240.000 Çin askerine komuta eden General Xue Yue toprak vererek geri çekildi, saldırganların ikmal hatlarını kesti ve kanatlarına saldırdı; Japonlar 29 Eylül’de şehrin eteklerine ulaştı ama daha ileri gidemedi. 6 Ekim’de kuzeye çekildiler. İki taraf da başarı iddia etti, ama şehir düşmemişti; Asya’da da tıpkı Avrupa’daki gibi savaş uzun bir dayanıklılık sınavına dönüşüyordu."
            },
            tags: ["asia"]
          },
          {
            d: "21",
            h: { en: "Terror behind the lines — Heydrich’s orders for Poland’s Jews", tr: "Cephe gerisinde terör ve Heydrich’in Polonya Yahudileri için emirleri" },
            x: {
              en: "Behind the army came SS and police task forces, the Einsatzgruppen, whose job was to break Polish resistance by murdering the country’s leading people — officials, priests, teachers, landowners — and to terrorise its 3.3 million Jews; synagogues were set on fire, as in Będzin on 8 September, and in mid-September hundreds of Jews were shot in Przemyśl. On 21 September Reinhard Heydrich, head of the Security Police, ordered that Jews in the German-occupied areas be concentrated in larger towns near railway lines and that every community be run by a Jewish council (Judenrat) held responsible for carrying out German orders. By the end of the year German forces had killed tens of thousands of Polish civilians, several thousand of them Jews. It was the first phase of the policies that would end in genocide.",
              tr: "Ordunun ardından SS ve polisten oluşan özel görev birlikleri, Einsatzgruppen geliyordu; görevleri ülkenin önde gelenlerini — memurları, rahipleri, öğretmenleri, toprak sahiplerini — öldürerek Polonya direnişini kırmak ve ülkenin 3,3 milyon Yahudisine korku salmaktı. 8 Eylül’de Będzin’de olduğu gibi sinagoglar ateşe verildi, eylül ortasında Przemyśl’de yüzlerce Yahudi kurşuna dizildi. 21 Eylül’de Güvenlik Polisi şefi Reinhard Heydrich, Alman işgalindeki bölgelerde Yahudilerin demiryolu hatlarına yakın büyük kasabalarda toplanmasını ve her cemaatin, Alman emirlerini uygulamakla sorumlu tutulacak bir Yahudi konseyi (Judenrat) tarafından yönetilmesini emretti. Yıl sonuna kadar Alman kuvvetleri on binlerce Polonyalı sivili, aralarında birkaç bin Yahudiyi öldürmüştü; soykırımla sonuçlanacak politikaların ilk evresiydi bu."
            },
            tags: ["hol", "east"]
          },
          {
            d: "27",
            h: { en: "Warsaw surrenders; Germany and the USSR fix the new border", tr: "Varşova teslim oluyor, Almanya ile SSCB yeni sınırı çiziyor" },
            x: {
              en: "After the last great Polish counter-attack, on the Bzura river (9–22 September), had been crushed, Warsaw was pounded from the air and by artillery; on 25 September alone hundreds of aircraft bombed the city, and with water, food and ammunition running out it capitulated on 27–28 September, having lost between about 10,000 and 25,000 civilians. On 28 September Ribbentrop was back in Moscow to sign the German–Soviet Boundary and Friendship Treaty, which traded Lithuania into the Soviet sphere in exchange for more of central Poland; the last Polish units fought on until 6 October. The campaign cost Poland some 66,000–70,000 soldiers killed, against about 16,000 German dead. Yet it did not end Poland’s war — tens of thousands of Polish soldiers and airmen escaped through Romania and Hungary to fight on from France.",
              tr: "Bzura Nehri’ndeki son büyük Polonya karşı taarruzu (9–22 Eylül) ezildikten sonra Varşova havadan ve topçuyla dövüldü; yalnızca 25 Eylül’de yüzlerce uçak şehri bombaladı, suyu, yiyeceği ve cephanesi tükenen başkent de 10.000 ile 25.000 arasında sivilini yitirdikten sonra 27–28 Eylül’de teslim oldu. 28 Eylül’de yeniden Moskova’ya giden Ribbentrop, Litvanya’yı Sovyet nüfuz alanına bırakıp karşılığında Orta Polonya’dan daha büyük bir pay alan Alman-Sovyet Sınır ve Dostluk Antlaşması’nı imzaladı; son Polonya birlikleri 6 Ekim’e kadar çarpıştı. Sefer Polonya’ya 66.000–70.000 asker kaybına mal oldu, Almanlar ise 16.000 kadar ölü verdi. Yine de Polonya’nın savaşı bitmemişti; on binlerce Polonyalı asker ve pilot Romanya ve Macaristan üzerinden kaçıp savaşı Fransa’dan sürdürecekti."
            },
            tags: ["east", "dip"]
          }
        ]
      },
      {
        m: 10,
        title: { en: "Partition and Pacts", tr: "Paylaşım ve Paktlar" },
        intro: {
          en: "With Poland conquered, Germany and the Soviet Union divided it and began to remake its lands by force. Hitler offered peace on his own terms, was rebuffed, and ordered an offensive in the west, while Stalin pressed the Baltic states and Finland for bases. In Ankara, Türkiye signed its alliance with Britain and France after weeks of fruitless talks in Moscow.",
          tr: "Polonya’yı fetheden Almanya ile Sovyetler Birliği ülkeyi paylaştı ve topraklarını zorla yeniden biçimlendirmeye girişti. Hitler kendi şartlarıyla barış önerdi, geri çevrilince batıda taarruz emri verdi; Stalin ise Baltık devletlerinden ve Finlandiya’dan üs istedi. Ankara’da Türkiye, Moskova’da haftalarca süren sonuçsuz görüşmelerin ardından İngiltere ve Fransa ile ittifakını imzaladı."
        },
        why: {
          en: "The occupation of Poland showed what Nazi rule would mean — annexation, expulsion, forced labour and murder, with Jews singled out from the start. Hitler’s secret order to kill disabled people opened a path, in staff and in methods, that led to the death camps. And the Ankara treaty, carefully written to avoid any clash with Moscow, set the terms of Türkiye’s wartime balancing act.",
          tr: "Polonya’nın işgali Nazi yönetiminin ne anlama geleceğini gösterdi; ilhak, sürgün, zorla çalıştırma ve cinayet demekti bu, Yahudiler ise en başından hedefteydi. Hitler’in engellilerin öldürülmesine ilişkin gizli emri, kadroları ve yöntemleriyle ölüm kamplarına uzanan bir yol açtı. Moskova ile her türlü çatışmayı önleyecek biçimde özenle kaleme alınan Ankara antlaşması ise Türkiye’nin savaş yıllarındaki denge politikasının çerçevesini çizdi."
        },
        events: [
          {
            d: "1–31",
            h: { en: "Hitler authorises the murder of disabled people", tr: "Hitler engellilerin öldürülmesine yetki veriyor" },
            x: {
              en: "In October Hitler signed a short note on his private letterhead, backdated to 1 September, empowering his chancellery chief Philipp Bouhler and his physician Karl Brandt to grant a so-called “mercy death” to patients judged incurable. It was never made law, and the programme was run in secret from an office at Tiergartenstraße 4 in Berlin — hence its postwar name, Aktion T4. By August 1941 some 70,000 psychiatric patients and disabled people had been murdered in six killing centres in Germany and Austria, and over the whole war, counting the killings that continued outside T4, perhaps 200,000–300,000 people died. Many of the staff who learned their work in these institutions went on to run the death camps in occupied Poland.",
              tr: "Hitler ekimde, kendi özel antetli kâğıdına yazılmış ve tarihi geriye, 1 Eylül’e atılmış kısa bir notu imzaladı; not, kançılarya şefi Philipp Bouhler ile özel hekimi Karl Brandt’a tedavi edilemez sayılan hastalara sözde “merhamet ölümü” verme yetkisi tanıyordu. Bu hiçbir zaman yasaya dönüşmedi; program Berlin’de Tiergartenstraße 4 numaradaki bir bürodan gizlice yönetildi ve savaştan sonra bu adres yüzünden Aktion T4 diye anıldı. Ağustos 1941’e kadar Almanya ve Avusturya’daki altı öldürme merkezinde 70.000 kadar psikiyatri hastası ve engelli insan katledildi; T4 dışında süren öldürmeler de hesaba katıldığında savaş boyunca belki 200.000–300.000 kişi hayatını kaybetti. Bu kurumlarda işini öğrenen personelin önemli bir kısmı sonradan işgal altındaki Polonya’da ölüm kamplarını yönetecekti."
            },
            tags: ["hol", "home"]
          },
          {
            d: "6",
            h: { en: "The last Polish army surrenders; Hitler offers “peace”", tr: "Son Polonya ordusu teslim oluyor, Hitler “barış” öneriyor" },
            x: {
              en: "At Kock, south-east of Warsaw, General Franciszek Kleeberg’s improvised force surrendered after a four-day battle — the last Polish field army to lay down its arms. The same day Hitler told the Reichstag that Germany had no further aims in the west and proposed a peace conference, on the understanding that the conquest of Poland was final. Daladier rejected the offer on 10 October and Chamberlain on 12 October, saying that Germany would now have to prove its good faith by deeds and real guarantees, not words. The war would go on.",
              tr: "Varşova’nın güneydoğusundaki Kock’ta General Franciszek Kleeberg’in derme çatma kuvveti dört gün süren bir muharebenin ardından teslim oldu; silah bırakan son Polonya sahra ordusu buydu. Aynı gün Hitler Reichstag’da Almanya’nın batıda başka bir hedefi olmadığını söyledi ve Polonya’nın fethini kesinleşmiş sayan bir barış konferansı önerdi. Daladier 10 Ekim’de, Chamberlain 12 Ekim’de öneriyi reddetti; Chamberlain, Almanya’nın iyi niyetini artık sözlerle değil, somut eylemler ve gerçek güvencelerle kanıtlaması gerektiğini söyledi. Savaş sürecekti."
            },
            tags: ["east", "dip"]
          },
          {
            d: "8",
            h: { en: "Poland partitioned — annexation and the General Government", tr: "Polonya paylaşılıyor, ilhak ve Genel Valilik" },
            x: {
              en: "By a decree of 8 October Hitler annexed western Poland to the Reich as new provinces around Danzig and Poznań; the rest of the German zone became, from 26 October, the “General Government” under Hans Frank, who made Kraków’s royal castle his seat. Himmler, now Reich Commissioner for the Strengthening of Germandom, began planning to expel Poles and Jews from the annexed lands to make room for ethnic Germans, and in Piotrków Trybunalski the first ghetto in occupied Poland was ordered. In the Soviet zone, staged elections on 22 October produced assemblies that asked to join the Soviet Ukrainian and Belarusian republics, while the NKVD began arresting “class enemies”. In both halves of Poland, occupation meant terror from the first day.",
              tr: "Hitler 8 Ekim tarihli bir kararnameyle Batı Polonya’yı Danzig ve Poznań çevresinde yeni eyaletler olarak Reich’a kattı; Alman bölgesinin geri kalanı 26 Ekim’den itibaren Hans Frank yönetiminde “Genel Valilik” oldu ve Frank, Krakov’daki kraliyet şatosunu kendine makam edindi. Almanlığın Güçlendirilmesi için Reich Komiseri olarak atanan Himmler, soydaş Almanlara yer açmak üzere ilhak edilen topraklardan Polonyalıları ve Yahudileri sürmeyi planlamaya başladı; Piotrków Trybunalski’de de işgal altındaki Polonya’nın ilk gettosunun kurulması emredildi. Sovyet bölgesinde 22 Ekim’de düzenlenen sahte seçimlerle oluşturulan meclisler Sovyet Ukrayna ve Beyaz Rusya cumhuriyetlerine katılma talebinde bulundu, NKVD de “sınıf düşmanlarını” tutuklamaya başladı. Polonya’nın iki yarısında da işgal, ilk günden itibaren terör demekti."
            },
            tags: ["dip", "hol"]
          },
          {
            d: "9",
            h: { en: "Hitler orders an offensive in the west", tr: "Hitler batıda taarruz emri veriyor" },
            x: {
              en: "In Directive No. 6 Hitler ordered an attack through Luxembourg, Belgium and the Netherlands, to be launched as soon and as strongly as possible, to defeat the French army and win bases on the Channel coast for the air and sea war against Britain. His generals were appalled — the army was short of ammunition after Poland, the autumn weather favoured the defender, and some senior officers even toyed with the idea of removing Hitler. The attack was set for November and then postponed again and again because of the weather and the generals’ doubts. The long delay, and a stroke of luck in January, would change the whole shape of the campaign when it finally came in May 1940.",
              tr: "Hitler 6 Numaralı Direktif’le, Fransız ordusunu yenmek ve İngiltere’ye karşı hava ve deniz savaşı için Manş kıyısında üsler kazanmak amacıyla Lüksemburg, Belçika ve Hollanda üzerinden, mümkün olan en kısa sürede ve en güçlü biçimde bir taarruz yapılmasını emretti. Generalleri dehşete kapıldı; ordunun Polonya’dan sonra cephanesi azalmıştı, sonbahar havası savunana yarıyordu ve bazı üst düzey subaylar Hitler’i devirme fikriyle bile oynamaya başladı. Saldırı önce kasım ayına kondu, sonra hava koşulları ve generallerin kuşkuları yüzünden defalarca ertelendi. Bu uzun gecikme ve ocakta yaşanacak bir rastlantı, Mayıs 1940’ta nihayet gelen seferin bütün biçimini değiştirecekti."
            },
            tags: ["west", "dip"]
          },
          {
            d: "10",
            h: { en: "Stalin demands bases from the Baltic states and Finland", tr: "Stalin Baltık devletlerinden ve Finlandiya’dan üs istiyor" },
            x: {
              en: "Relying on the secret protocol, Moscow forced “mutual assistance” pacts on Estonia (28 September), Latvia (5 October) and Lithuania (10 October), under which tens of thousands of Red Army troops were stationed on their soil; Lithuania was sweetened with Vilnius, taken from Poland. At the same time Hitler called the Baltic Germans “home to the Reich”, ending some seven centuries of German settlement on the eastern Baltic. Finland was next. From 12 October its envoy Juho Kusti Paasikivi was in Moscow, where Stalin demanded that the border on the Karelian Isthmus be pushed back from Leningrad and that the port of Hanko be leased as a naval base; the Finns offered some concessions but refused the base, and the talks broke down in November.",
              tr: "Gizli protokole dayanan Moskova, Estonya’ya (28 Eylül), Letonya’ya (5 Ekim) ve Litvanya’ya (10 Ekim), topraklarında on binlerce Kızıl Ordu askerinin konuşlanmasını öngören “karşılıklı yardım” paktları dayattı; Litvanya’nın gönlü, Polonya’dan alınan Vilnius’un ona verilmesiyle alındı. Aynı günlerde Hitler Baltık Almanlarını “Reich’a, yurda” çağırdı ve Baltık’ın doğu kıyısında yaklaşık yedi yüzyıllık Alman yerleşimi sona erdi. Sıra Finlandiya’ya gelmişti. Stalin, 12 Ekim’den itibaren Moskova’da bulunan Finlandiya temsilcisi Juho Kusti Paasikivi’den Karelya Kıstağı’ndaki sınırın Leningrad’dan uzaklaştırılmasını ve Hanko limanının deniz üssü olarak kiralanmasını istedi; Finler bazı tavizlere razı oldu ama üssü reddetti ve görüşmeler kasımda çöktü."
            },
            tags: ["dip", "east"]
          },
          {
            d: "11",
            h: { en: "Einstein’s letter reaches Roosevelt", tr: "Einstein’ın mektubu Roosevelt’e ulaşıyor" },
            x: {
              en: "The economist Alexander Sachs, a friend of the President, at last delivered to Franklin D. Roosevelt a letter dated 2 August 1939, drafted by the Hungarian refugee physicist Leo Szilard and signed by Albert Einstein. It warned that recent discoveries in nuclear physics might make possible “extremely powerful bombs of a new type”, noted that Germany had stopped the sale of uranium from the Czechoslovak mines it had seized, and urged the United States to support research and secure its own supplies. Roosevelt set up an Advisory Committee on Uranium, which first met on 21 October with a tiny budget. It was a hesitant beginning; the vast Manhattan Project came only in 1942.",
              tr: "Başkanın dostu iktisatçı Alexander Sachs, Macar asıllı mülteci fizikçi Leo Szilard’ın kaleme aldığı ve Albert Einstein’ın imzaladığı 2 Ağustos 1939 tarihli mektubu nihayet Franklin D. Roosevelt’e ulaştırdı. Mektup, nükleer fizikteki son buluşların “yeni tipte son derece güçlü bombaları” mümkün kılabileceği uyarısında bulunuyor, Almanya’nın el koyduğu Çekoslovak madenlerinden uranyum satışını durdurduğuna dikkat çekiyor ve ABD’yi araştırmaları desteklemeye, kendi uranyum kaynaklarını güvenceye almaya çağırıyordu. Roosevelt bir Uranyum Danışma Komitesi kurdu; komite 21 Ekim’de çok küçük bir bütçeyle ilk kez toplandı. Tereddütlü bir başlangıçtı bu; devasa Manhattan Projesi ancak 1942’de doğacaktı."
            },
            tags: ["sci", "dip"]
          },
          {
            d: "14",
            h: { en: "The Royal Oak is sunk inside Scapa Flow", tr: "Royal Oak, Scapa Flow’un içinde batırılıyor" },
            x: {
              en: "In the early hours Günther Prien took U-47 through a narrow gap between the blockships guarding Kirk Sound and into Scapa Flow in Orkney, the Home Fleet’s main anchorage. His torpedoes struck the old battleship Royal Oak, which capsized and sank within minutes; 835 of the 1,234 men and boys aboard were killed, more than 100 of them boy sailors under 18. Prien slipped out the way he had come and was fêted in Berlin. The shock in Britain was enormous — the fleet was dispersed to other anchorages until the defences were rebuilt, and the “Churchill Barriers” were later built to seal the eastern channels for good.",
              tr: "Günther Prien gece yarısından sonra U-47 denizaltısını, Kirk Boğazı’nı kapatan batık gemilerin arasındaki dar bir aralıktan geçirerek İngiliz Ana Filosu’nun Orkney Adaları’ndaki ana demir yeri Scapa Flow’a soktu. Attığı torpiller eski zırhlı Royal Oak’u vurdu; alabora olan gemi birkaç dakika içinde battı, gemideki 1.234 erkek ve çocuktan 835’i öldü, bunların yüzü aşkını 18 yaşından küçük çocuk denizcilerdi. Prien geldiği yoldan sıvıştı ve Berlin’de kahraman gibi karşılandı. İngiltere’de şok büyüktü; savunma yeniden kurulana kadar filo başka demir yerlerine dağıtıldı, doğudaki geçitleri kalıcı olarak kapatmak için de sonradan “Churchill Bentleri” inşa edildi."
            },
            tags: ["sea"]
          },
          {
            d: "19",
            h: { en: "The Ankara Tripartite Treaty", tr: "Ankara’da Üçlü İttifak Antlaşması" },
            x: {
              en: "Foreign Minister Şükrü Saracoğlu had spent more than three weeks in Moscow (25 September–17 October) hoping for a Turkish–Soviet pact, but Molotov and Stalin demanded a say over the Straits and a reservation that would have kept Türkiye out of any war against Germany, and he came home empty-handed. Two days later Türkiye, Britain and France signed in Ankara a 15-year treaty of mutual assistance against aggression by a European power leading to war in the Mediterranean area. Protocol No. 2 stated plainly that nothing in the treaty could oblige Türkiye to act in a way that would bring it into armed conflict with the Soviet Union. A special agreement gave Türkiye a £25 million credit for arms, a £15 million gold loan and £3.5 million to clear trade debts — but the weapons were slow to arrive, and Ankara would lean on that protocol, and on its army’s lack of modern arms, to stay out of the war.",
              tr: "Dışişleri Bakanı Şükrü Saracoğlu bir Türk-Sovyet paktı umuduyla üç haftayı aşkın bir süre (25 Eylül–17 Ekim) Moskova’da kalmıştı; ama Molotov ile Stalin Boğazlar üzerinde söz hakkı ve Türkiye’yi Almanya’ya karşı her türlü savaşın dışında tutacak bir çekince isteyince eli boş döndü. İki gün sonra Türkiye, İngiltere ve Fransa Ankara’da, bir Avrupa devletinin Akdeniz bölgesinde savaşa yol açacak saldırısına karşı karşılıklı yardımı öngören 15 yıllık bir antlaşma imzaladı. 2 Numaralı Protokol, antlaşmanın hiçbir hükmünün Türkiye’yi Sovyetler Birliği ile silahlı bir çatışmaya sürükleyecek bir davranışa zorlayamayacağını açıkça belirtiyordu. Eşzamanlı bir özel anlaşmayla Türkiye’ye silah alımı için 25 milyon sterlinlik kredi açıldı, 15 milyon sterlin altın olarak ödünç verildi ve ticari borçların tasfiyesi için 3,5 milyon sterlin sağlandı; ama silahlar çok yavaş geldi ve Ankara savaşın dışında kalmak için hem bu protokole hem de ordusunun modern silah yoksunluğuna dayanacaktı."
            },
            tags: ["tr", "dip"]
          }
        ]
      },
      {
        m: 11,
        title: { en: "Bombs, Armbands and a Winter War", tr: "Bombalar, Kol Bantları ve Bir Kış Savaşı" },
        intro: {
          en: "In the west the “Phoney War”, the long lull on land, dragged on, but the war at sea grew fiercer, and a lone carpenter came within minutes of killing Hitler in Munich. In occupied Poland and Bohemia the Nazis struck at the universities and branded Jews with armbands. On the last day of the month the Soviet Union attacked Finland.",
          tr: "Batıda karadaki uzun durgunluk, “Garip Savaş” sürüp gidiyordu; ama denizlerdeki savaş kızıştı ve yalnız bir marangoz Münih’te Hitler’i öldürmeyi birkaç dakikayla kaçırdı. İşgal altındaki Polonya’da ve Bohemya’da Naziler üniversitelere saldırdı, Yahudileri kol bantlarıyla damgaladı. Ayın son günü Sovyetler Birliği Finlandiya’ya saldırdı."
        },
        why: {
          en: "The attacks on the universities of Kraków and Prague showed that Nazi occupation aimed not merely to rule nations but to destroy them as cultures. America’s new “cash and carry” law tilted its neutrality towards Britain and France. And the Soviet invasion of Finland, planned as a walkover, turned into a humiliation that persuaded Hitler the Red Army was weak.",
          tr: "Krakov ve Prag üniversitelerine yönelik saldırılar, Nazi işgalinin milletlere yalnızca hükmetmeyi değil, onları birer kültür olarak yok etmeyi amaçladığını gösterdi. ABD’nin yeni “nakit öde, kendin taşı” yasası, Amerikan tarafsızlığını İngiltere ve Fransa lehine eğdi. Kolay bir zafer olarak tasarlanan Finlandiya işgali ise bir rezalete dönüştü ve Hitler’i Kızıl Ordu’nun zayıf olduğuna inandırdı."
        },
        events: [
          {
            d: "4",
            h: { en: "America adopts “cash and carry”", tr: "ABD “nakit öde, kendin taşı” ilkesine geçiyor" },
            x: {
              en: "After weeks of fierce debate Roosevelt signed the Neutrality Act of 1939, which lifted the ban on selling arms to nations at war. Belligerents could now buy American weapons, provided they paid in cash and carried them away in their own ships — terms that, with the Royal Navy ruling the Atlantic, only Britain and France could meet. American ships were still barred from the war zones, and isolationist feeling remained strong. But the United States had taken its first step away from strict neutrality towards becoming the Allies’ arsenal.",
              tr: "Haftalarca süren çetin tartışmaların ardından Roosevelt, savaş hâlindeki ülkelere silah satışı yasağını kaldıran 1939 Tarafsızlık Yasası’nı imzaladı. Savaşan devletler artık bedelini peşin ödemek ve kendi gemileriyle taşımak şartıyla Amerikan silahı alabilecekti; Atlas Okyanusu’na Kraliyet Donanması hâkim olduğu için bu şartları yalnızca İngiltere ve Fransa yerine getirebilirdi. Amerikan gemilerinin savaş bölgelerine girmesi hâlâ yasaktı ve yalnızcılık akımı güçlüydü. Ama ABD katı tarafsızlıktan Müttefiklerin cephaneliği olmaya doğru ilk adımını atmıştı."
            },
            tags: ["dip"]
          },
          {
            d: "6",
            h: { en: "The Nazis strike at the universities of Kraków and Prague", tr: "Naziler Krakov ve Prag üniversitelerine saldırıyor" },
            x: {
              en: "Professors of Kraków’s ancient Jagiellonian University were summoned to a lecture by an SS officer and then arrested — more than 180 academics in all — and sent to the Sachsenhausen concentration camp, where several of the older scholars died before international protests won the release of many. In Prague, after demonstrations on 28 October and the funeral of Jan Opletal, a student shot during them, the Germans stormed the student hostels on 17 November, executed nine student leaders without trial and sent some 1,200 students to Sachsenhausen. Every Czech university was closed for the rest of the war. The aim was plain — to behead Polish and Czech society by destroying its educated class.",
              tr: "Krakov’un köklü Jagiellon Üniversitesi’nin profesörleri bir SS subayının konferansına çağrıldı, ardından tutuklanarak — toplam 180’i aşkın akademisyen — Sachsenhausen toplama kampına gönderildi; yaşlı bilim insanlarından birkaçı, uluslararası protestolar pek çoğunun serbest bırakılmasını sağlamadan önce kampta öldü. Prag’da 28 Ekim gösterilerinin ve o gösterilerde vurulan öğrenci Jan Opletal’ın cenazesinin ardından Almanlar 17 Kasım’da öğrenci yurtlarını bastı, dokuz öğrenci liderini yargısız infaz etti ve 1.200 kadar öğrenciyi Sachsenhausen’e gönderdi. Bütün Çek üniversiteleri savaşın sonuna kadar kapatıldı. Amaç açıktı; eğitimli sınıfı yok ederek Polonya ve Çek toplumlarını başsız bırakmak."
            },
            tags: ["hol", "home"]
          },
          {
            d: "8",
            h: { en: "Georg Elser’s bomb misses Hitler by 13 minutes", tr: "Georg Elser’in bombası Hitler’i 13 dakikayla ıskalıyor" },
            x: {
              en: "Working alone for months, the Swabian carpenter Georg Elser had hollowed out a pillar in Munich’s Bürgerbräukeller, where Hitler spoke every year on the anniversary of the 1923 putsch, and hidden a time bomb inside it. That evening Hitler cut his speech short to catch a train back to Berlin and left at 9.07 p.m.; the bomb went off at 9.20 p.m., bringing down the ceiling, killing eight people and injuring dozens. Elser was arrested the same night trying to cross into Switzerland, and was murdered in Dachau in April 1945. The regime blamed British intelligence, and the next day SD agents kidnapped two British officers at Venlo on the Dutch border — an incident later used to accuse the Netherlands of breaching its neutrality.",
              tr: "Aylarca tek başına çalışan Svabyalı marangoz Georg Elser, Hitler’in her yıl 1923 darbesinin yıl dönümünde konuşma yaptığı Münih’teki Bürgerbräukeller birahanesinde bir sütunu oyarak içine saatli bir bomba yerleştirmişti. O akşam Hitler Berlin’e dönecek treni yakalamak için konuşmasını kısa kesti ve saat 21.07’de salondan ayrıldı; bomba 21.20’de patladı, tavanı çökerterek sekiz kişiyi öldürdü, onlarca kişiyi yaraladı. Elser aynı gece İsviçre’ye geçmeye çalışırken yakalandı ve Nisan 1945’te Dachau’da öldürüldü. Rejim suçu İngiliz istihbaratına yükledi; ertesi gün SD ajanları Hollanda sınırındaki Venlo’da iki İngiliz subayını kaçırdı ve olay sonradan Hollanda’yı tarafsızlığını çiğnemekle suçlamak için kullanıldı."
            },
            tags: ["dip", "home"]
          },
          {
            d: "15",
            h: { en: "Japan lands in southern China and takes Nanning", tr: "Japonya Güney Çin’e çıkarma yapıp Nanning’i alıyor" },
            x: {
              en: "To cut one of the last supply routes into Free China — the road from French Indochina through Guangxi — Japanese troops landed on the coast of Guangxi province on 15 November and pushed inland. Nanning, the provincial capital, fell on 24 November. The Chinese had few troops in the region and could not stop the advance. With this route cut, the railway from Hanoi to Kunming and the long road from Burma became ever more vital to Chiang Kai-shek’s war effort.",
              tr: "“Hür Çin”e giden son ikmal yollarından birini, Fransız Çinhindi’nden Guangxi üzerinden gelen karayolunu kesmek isteyen Japon birlikleri 15 Kasım’da Guangxi eyaletinin kıyısına çıkarma yaparak içerilere ilerledi. Eyalet başkenti Nanning 24 Kasım’da düştü. Bölgede az sayıda askeri bulunan Çinliler bu ilerleyişi durduramadı. Bu yol kesilince Hanoi’den Kunming’e uzanan demiryolu ve Birmanya’dan gelen uzun yol, Çan Kay-şek’in savaşı sürdürebilmesi için her zamankinden hayati hâle geldi."
            },
            tags: ["asia"]
          },
          {
            d: "22–23",
            h: { en: "A German magnetic mine is captured intact", tr: "Bir Alman manyetik mayını sağlam ele geçiriliyor" },
            x: {
              en: "German aircraft and ships had been laying a new kind of magnetic mine, which ordinary minesweeping could not clear, in the shallow approaches to British ports; dozens of ships had been lost, among them the Dutch liner Simon Bolivar, sunk on 18 November with more than 80 dead. On the night of 22–23 November a German aircraft dropped one of these mines on the mudflats at Shoeburyness in the Thames estuary, and the next day Lieutenant-Commander John Ouvry of the Royal Navy took it apart by hand. Studying it, British scientists developed a protective treatment for ships called “degaussing”, soon fitted to thousands of vessels, and by the spring the threat was largely contained. It was an early victory in the scientists’ war.",
              tr: "Alman uçakları ve gemileri İngiliz limanlarının sığ giriş yollarına, olağan mayın taramasıyla temizlenemeyen yeni tip manyetik mayınlar döşüyordu; aralarında 18 Kasım’da batarak seksenden fazla kişiye mezar olan Hollanda yolcu gemisi Simon Bolivar’ın da bulunduğu onlarca gemi yitirilmişti. 22’yi 23 Kasım’a bağlayan gece bir Alman uçağı bu mayınlardan birini Thames Halici’ndeki Shoeburyness’in çamur düzlüklerine düşürdü; ertesi gün Kraliyet Donanması’ndan Binbaşı John Ouvry mayını elleriyle söktü. Onu inceleyen İngiliz bilim insanları “degaussing” (manyetik arındırma) adı verilen ve kısa sürede binlerce gemiye uygulanan bir koruma yöntemi geliştirdi; ilkbahara gelindiğinde tehdit büyük ölçüde kontrol altına alınmıştı. Bu, bilim insanlarının savaşının ilk zaferlerinden biriydi."
            },
            tags: ["sea", "sci"]
          },
          {
            d: "23",
            h: { en: "Jews in the General Government are forced to wear armbands", tr: "Genel Valilik’te Yahudilere kol bandı zorunluluğu" },
            x: {
              en: "Hans Frank decreed that from 1 December every Jew in the General Government over the age of ten must wear on the right arm a white armband bearing a blue Star of David; in parts of the annexed lands local officials had already imposed yellow badges. Marking was one of a rapid series of measures — forced labour for all Jewish men from late October, the freezing of Jewish bank accounts, the seizure of businesses, bans on travel. Jews were beaten, robbed and humiliated in the streets by attackers who knew they would never be punished. Visibly singled out, they were now easier to rob, to confine and, later, to deport.",
              tr: "Hans Frank, 1 Aralık’tan itibaren Genel Valilik’te on yaşından büyük her Yahudinin sağ koluna mavi Davut yıldızlı beyaz bir bant takmasını buyuran bir kararname çıkardı; ilhak edilen toprakların bazı yerlerinde yerel yöneticiler sarı rozet zorunluluğunu çoktan getirmişti. Damgalama, art arda alınan önlemlerden yalnızca biriydi; ekim sonunda bütün Yahudi erkeklere zorla çalışma yükümlülüğü getirilmiş, bunu Yahudi banka hesaplarının dondurulması, işyerlerine el konulması ve seyahat yasakları izlemişti. Yahudiler sokaklarda asla cezalandırılmayacaklarını bilen saldırganlarca dövülüyor, soyuluyor, aşağılanıyordu. Gözle görülür biçimde ayrılan Yahudileri soymak, kapatmak ve ileride sürmek artık daha kolaydı."
            },
            tags: ["hol"]
          },
          {
            d: "23",
            h: { en: "The Rawalpindi fights to the end", tr: "Rawalpindi sonuna kadar savaşıyor" },
            x: {
              en: "Between Iceland and the Faroes the German battleships Scharnhorst and Gneisenau, on a sortie into the North Atlantic, came upon the Rawalpindi, a converted P&O liner serving as an armed merchant cruiser on the Northern Patrol. Her captain, Edward Kennedy, refused to surrender and fought his old guns against the two warships until she was ablaze and sinking; 238 of her crew died. The German ships picked up some of the survivors and turned for home before the Home Fleet could catch them. The raid showed how thinly the Royal Navy was stretched in guarding the routes into the Atlantic.",
              tr: "İzlanda ile Faroe Adaları arasında Kuzey Atlas Okyanusu’na akın için çıkan Alman zırhlıları Scharnhorst ve Gneisenau, Kuzey Devriyesi’nde silahlı yardımcı kruvazör olarak görev yapan, eskiden P&O şirketinin yolcu gemisi olan Rawalpindi ile karşılaştı. Kaptanı Edward Kennedy teslim olmayı reddetti ve gemi alevler içinde batana dek eski toplarıyla iki savaş gemisine karşı çarpıştı; mürettebatından 238 kişi öldü. Alman gemileri kazazedelerin bir kısmını gemiye aldı ve Ana Filo yetişemeden üslerine döndü. Baskın, Atlas Okyanusu’na açılan yolları korumaya çalışan Kraliyet Donanması’nın ne kadar ince yayıldığını gösterdi."
            },
            tags: ["sea"]
          },
          {
            d: "30",
            h: { en: "The Soviet Union invades Finland", tr: "Sovyetler Birliği Finlandiya’yı işgal ediyor" },
            x: {
              en: "Four days after staging the shelling of its own border post at Mainila as a pretext, the Soviet Union attacked Finland without a declaration of war, sending some 450,000 troops across the frontier from the Gulf of Finland to the Arctic and bombing Helsinki. The next day it set up a puppet “Finnish Democratic Republic” under the exiled communist Otto Kuusinen in the border village of Terijoki. Stalin expected victory within about two weeks, but the Finns, led by Marshal Carl Gustaf Mannerheim, held the fortified Mannerheim Line on the Karelian Isthmus and fought in the forests on skis. When Molotov claimed that Soviet aircraft were dropping bread for the hungry, the Finns called the bombs “Molotov’s bread baskets” and their home-made petrol bombs “Molotov cocktails”.",
              tr: "Mainila’daki kendi sınır karakolunun topa tutulmasını bahane olarak sahneleyen Sovyetler Birliği, dört gün sonra savaş ilan etmeden Finlandiya’ya saldırdı; Fin Körfezi’nden Kuzey Buz Denizi’ne kadar uzanan sınırdan yaklaşık 450.000 asker sürdü ve Helsinki’yi bombaladı. Ertesi gün sınır köyü Terijoki’de, sürgündeki komünist Otto Kuusinen başkanlığında kukla bir “Finlandiya Demokratik Cumhuriyeti” kurdu. Stalin iki hafta içinde zafer bekliyordu; ama Mareşal Carl Gustaf Mannerheim önderliğindeki Finler, Karelya Kıstağı’ndaki tahkimatlı Mannerheim Hattı’nı tuttu ve ormanlarda kayaklarla savaştı. Molotov, Sovyet uçaklarının açlara ekmek attığını ileri sürünce Finler bombalara “Molotov’un ekmek sepetleri”, kendi yaptıkları benzin şişelerine de “Molotof kokteyli” adını taktı."
            },
            tags: ["east", "air"]
          }
        ]
      },
      {
        m: 12,
        title: { en: "Ice, Fire and Earthquake", tr: "Buz, Ateş ve Deprem" },
        intro: {
          en: "In the Finnish forests the Red Army suffered stunning defeats, and the League of Nations expelled the Soviet Union in its last significant act. Off the River Plate three British cruisers cornered the German raider Admiral Graf Spee. In the last days of the year a great earthquake destroyed Erzincan in eastern Türkiye.",
          tr: "Fin ormanlarında Kızıl Ordu şaşırtıcı yenilgiler aldı; Milletler Cemiyeti de son önemli kararıyla Sovyetler Birliği’ni üyelikten çıkardı. La Plata Nehri’nin ağzında üç İngiliz kruvazörü Alman akıncı gemisi Admiral Graf Spee’yi köşeye sıkıştırdı. Yılın son günlerinde ise büyük bir deprem Doğu Anadolu’da Erzincan’ı yerle bir etti."
        },
        why: {
          en: "Finland’s resistance won the world’s sympathy and exposed how badly Stalin’s purges had crippled the Red Army — a lesson that both Hitler and the Soviet leadership took to heart. The end of the Graf Spee was Britain’s first real victory, a boost to morale in a winter of waiting. In Poland, the first mass deportations showed that Nazi plans to “Germanise” the conquered lands were being carried out with brutal speed.",
          tr: "Finlandiya’nın direnişi dünyanın sempatisini kazandı ve Stalin’in tasfiyelerinin Kızıl Ordu’yu ne denli sakatladığını gözler önüne serdi; hem Hitler hem de Sovyet yönetimi bundan kendi dersini çıkardı. Graf Spee’nin sonu İngiltere’nin ilk gerçek zaferiydi ve bekleyişle geçen bir kışta moralleri yükseltti. Polonya’da ise ilk toplu sürgünler, fethedilen toprakları “Almanlaştırma” planlarının acımasız bir hızla uygulandığını gösterdi."
        },
        events: [
          {
            d: "1",
            h: { en: "The first mass deportations from annexed western Poland", tr: "İlhak edilen Batı Polonya’dan ilk toplu sürgünler" },
            x: {
              en: "Under Himmler’s first “short-range plan”, between 1 and 17 December the SS and police drove about 88,000 Poles and Jews from their homes in the annexed province around Poznań, packed them into unheated freight and cattle wagons and dumped them in the General Government. People were given minutes to pack and had to leave almost everything behind; their farms, flats and shops were handed to ethnic Germans brought in from the Baltic states and eastern Poland. Many deportees, above all the old and the very young, died of cold on the way. It was the start of a campaign that would uproot hundreds of thousands of people from the annexed lands.",
              tr: "Himmler’in ilk “kısa vadeli planı” uyarınca SS ve polis, 1–17 Aralık arasında Poznań çevresindeki ilhak edilmiş eyaletten yaklaşık 88.000 Polonyalıyı ve Yahudiyi evlerinden çıkardı, ısıtılmayan yük ve hayvan vagonlarına tıkıp Genel Valilik’e boşalttı. İnsanlara eşya toplamak için birkaç dakika veriliyor, neredeyse her şeylerini geride bırakmak zorunda kalıyorlardı; çiftlikleri, daireleri ve dükkânları Baltık devletlerinden ve Doğu Polonya’dan getirilen soydaş Almanlara dağıtıldı. Sürgünlerin pek çoğu, özellikle yaşlılar ve küçük çocuklar, yolda soğuktan öldü. Bu, ilhak edilen topraklardan yüz binlerce insanı yerinden edecek bir kampanyanın başlangıcıydı."
            },
            tags: ["hol", "east"]
          },
          {
            d: "7",
            h: { en: "Suomussalmi — a Soviet division destroyed in the snow", tr: "Suomussalmi’de bir Sovyet tümeni karda yok ediliyor" },
            x: {
              en: "At Finland’s narrow “waist”, where the Red Army hoped to cut the country in two by driving to Oulu on the Gulf of Bothnia, the Soviet 163rd Division took the village of Suomussalmi on 7 December and then found itself stranded on forest roads in temperatures that fell below −30 °C. Colonel Hjalmar Siilasvuo’s outnumbered Finnish troops, moving fast on skis, cut the roads behind it and chopped the long columns into isolated pockets — the Finns called them motti, after the word for a measured stack of firewood. By the end of December the division had been shattered, and its survivors fled across the frozen lakes, abandoning guns, lorries and horses. It was the first of a series of Finnish victories that astonished the world.",
              tr: "Kızıl Ordu’nun Botni Körfezi kıyısındaki Oulu’ya uzanarak ülkeyi ikiye bölmeyi umduğu Finlandiya’nın dar “bel” kısmında, Sovyet 163. Tümeni 7 Aralık’ta Suomussalmi köyünü aldı, ama sonra sıcaklığın −30 °C’nin altına düştüğü orman yollarında mahsur kaldı. Albay Hjalmar Siilasvuo’nun sayıca az ama kayaklarla hızla hareket eden Fin birlikleri tümenin gerisindeki yolları kesti ve uzun kolları birbirinden kopuk ceplere böldü; Finler bu ceplere, belli bir ölçüde istiflenmiş odun yığınının adı olan “motti” diyordu. Tümen aralık sonunda darmadağın olmuştu, sağ kalanlar da topları, kamyonları ve atları geride bırakıp donmuş göllerin üzerinden kaçtı. Bu, dünyayı hayrete düşüren bir dizi Fin zaferinin ilkiydi."
            },
            tags: ["east"]
          },
          {
            d: "13",
            h: { en: "The Battle of the River Plate", tr: "La Plata Muharebesi" },
            x: {
              en: "For ten weeks the “pocket battleship” Admiral Graf Spee had raided shipping in the South Atlantic and the Indian Ocean, sinking nine merchant ships without killing a single crewman. At dawn off the estuary of the River Plate she was found by Commodore Henry Harwood’s three cruisers, Exeter, Ajax and the New Zealand-manned Achilles. In a running fight Exeter was battered out of action and the two light cruisers damaged, but the Graf Spee was hit too, and her captain, Hans Langsdorff, took her into neutral Montevideo for repairs. The British lost 72 men and the Germans 36.",
              tr: "“Cep zırhlısı” Admiral Graf Spee on hafta boyunca Güney Atlas Okyanusu’nda ve Hint Okyanusu’nda ticaret gemilerine saldırmış, tek bir denizcinin ölümüne yol açmadan dokuz ticaret gemisi batırmıştı. Şafak vakti La Plata Nehri’nin ağzı açıklarında Komodor Henry Harwood’un üç kruvazörü, Exeter, Ajax ve mürettebatı Yeni Zelandalı Achilles onu buldu. Kovalamacaya dönüşen çatışmada Exeter ağır hasar görerek muharebe dışı kaldı, iki hafif kruvazör de yara aldı; ama Graf Spee de isabet almıştı ve kaptanı Hans Langsdorff onarım için gemiyi tarafsız Uruguay’ın Montevideo limanına soktu. İngilizler 72, Almanlar 36 ölü verdi."
            },
            tags: ["sea"]
          },
          {
            d: "14",
            h: { en: "The League of Nations expels the Soviet Union", tr: "Milletler Cemiyeti Sovyetler Birliği’ni üyelikten çıkarıyor" },
            x: {
              en: "Finland appealed to Geneva, and the League of Nations condemned the Soviet attack and expelled the USSR — the only member it ever expelled, and its last significant act before it faded away in the war. Moscow brushed the vote aside, insisting that it was not at war with Finland at all but at peace with Kuusinen’s puppet “government”. Volunteers and arms began to flow to Finland from Sweden and elsewhere, and in Britain and France plans took shape for an expedition that would also cut Germany off from Swedish iron ore. Sympathy for “little Finland” ran high across the world.",
              tr: "Finlandiya’nın Cenevre’ye başvurması üzerine Milletler Cemiyeti Sovyet saldırısını kınadı ve SSCB’yi üyelikten çıkardı; Cemiyet tarihinde üyelikten çıkarılan tek devlet buydu ve bu karar, Cemiyet’in savaş içinde sessizce silinip gitmeden önceki son önemli işi oldu. Moskova oylamayı umursamadı; Finlandiya ile savaşta olmadığını, tersine Kuusinen’in kukla “hükûmetiyle” barış içinde olduğunu ileri sürdü. İsveç’ten ve başka ülkelerden Finlandiya’ya gönüllüler ve silahlar akmaya başladı; İngiltere’de ve Fransa’da ise Almanya’nın İsveç demir cevheriyle bağlantısını da kesecek bir seferî kuvvet planı olgunlaşıyordu. Dünyanın dört bir yanında “küçük Finlandiya”ya duyulan sempati doruktaydı."
            },
            tags: ["dip"]
          },
          {
            d: "17",
            h: { en: "The Graf Spee is scuttled", tr: "Graf Spee kendi mürettebatınca batırılıyor" },
            x: {
              en: "Citing international law, Uruguay gave the Graf Spee only 72 hours in Montevideo, while British diplomats and agents spread rumours that the carrier Ark Royal and the battlecruiser Renown were waiting offshore — in fact both were still far away. Believing he faced overwhelming odds, and unwilling to sacrifice his crew, Langsdorff took the ship out into the estuary on the evening of 17 December and scuttled her before huge crowds on the shore. Three days later, in Buenos Aires, he shot himself. Britain, in a winter with little good news, celebrated its first real victory of the war.",
              tr: "Uluslararası hukuku gerekçe gösteren Uruguay, Graf Spee’ye Montevideo’da yalnızca 72 saat süre tanıdı; bu arada İngiliz diplomatlar ve ajanlar, uçak gemisi Ark Royal ile muharebe kruvazörü Renown’un açıkta beklediği söylentisini yaydı, oysa iki gemi de henüz çok uzaktaydı. Ezici bir güçle karşı karşıya olduğuna inanan ve mürettebatını feda etmek istemeyen Langsdorff, 17 Aralık akşamı gemiyi nehir ağzına çıkardı ve kıyıdaki kalabalıkların gözü önünde batırttı. Üç gün sonra Buenos Aires’te kendini vurdu. İyi haberin kıt olduğu bir kışta İngiltere savaşın ilk gerçek zaferini kutladı."
            },
            tags: ["sea", "dip"]
          },
          {
            d: "18",
            h: { en: "The Battle of the Heligoland Bight — a lesson for the bombers", tr: "Helgoland Körfezi Muharebesi, bombardıman uçakları için bir ders" },
            x: {
              en: "Twenty-four RAF Wellington bombers flew in daylight to attack German warships near Wilhelmshaven. Picked up by an experimental German radar station and attacked by fighters, they lost at least 12 aircraft — half the force — and more were wrecked on the way home. The RAF had believed that bombers flying in tight formation could defend themselves without a fighter escort; the disaster over the Heligoland Bight destroyed that belief. From now on Bomber Command would fly mainly at night, a choice that shaped the whole bombing war and, in time, the fate of Germany’s cities.",
              tr: "Yirmi dört İngiliz Wellington bombardıman uçağı, Wilhelmshaven yakınlarındaki Alman savaş gemilerine saldırmak için gündüz uçtu. Deneme aşamasındaki bir Alman radar istasyonunca saptanan ve av uçaklarının saldırısına uğrayan filo en az 12 uçağını, yani yarısını yitirdi; dönüş yolunda başka uçaklar da düştü ya da hurdaya çıktı. RAF, sıkı düzende uçan bombardıman uçaklarının refakatsiz de kendilerini savunabileceğine inanıyordu; Helgoland Körfezi üzerindeki felaket bu inancı yıktı. Bombardıman Komutanlığı bundan sonra ağırlıkla geceleri uçacaktı; bütün hava savaşının ve zamanla Alman şehirlerinin kaderinin biçimini belirleyen bir tercihti bu."
            },
            tags: ["air"]
          },
          {
            d: "18",
            h: { en: "China’s winter offensive and the battle for the Kunlun Pass", tr: "Çin’in kış taarruzu ve Kunlun Geçidi muharebesi" },
            x: {
              en: "Chiang Kai-shek launched the largest Chinese offensive of the war so far, a winter campaign on many fronts from the Yangtze to the north, meant to show that China could still strike back after two and a half years of defeats. In Guangxi the mechanised 5th Army under Du Yuming, one of the few Chinese formations with tanks, attacked the Kunlun Pass north of Nanning from 18 December and took it after bitter hand-to-hand fighting; a Japanese major general was among the dead. Elsewhere the offensive gained little ground at heavy cost, and a Japanese counter-attack early in 1940 won back much of what had been lost. Still, the Nationalist army, badly bled in 1937–1938, had shown that it remained a fighting force.",
              tr: "Çan Kay-şek, iki buçuk yıllık yenilgilerin ardından Çin’in hâlâ karşılık verebileceğini göstermek amacıyla Yangzi’den kuzeye kadar pek çok cephede, savaşın o güne dek en büyük Çin taarruzu olan kış harekâtını başlattı. Guangxi’de, tankı bulunan az sayıdaki Çin birliğinden biri olan Du Yuming komutasındaki mekanize 5. Ordu, 18 Aralık’tan itibaren Nanning’in kuzeyindeki Kunlun Geçidi’ne yüklendi ve göğüs göğüse çarpışmaların ardından geçidi ele geçirdi; ölenler arasında bir Japon tümgenerali de vardı. Başka cephelerde taarruz ağır kayıplar pahasına pek az toprak kazandırdı ve 1940’ın başındaki bir Japon karşı saldırısı kaybedilenlerin çoğunu geri aldı. Yine de 1937–1938’de ağır kan kaybeden Milliyetçi ordu, hâlâ savaşabilen bir güç olduğunu göstermişti."
            },
            tags: ["asia"]
          },
          {
            d: "27",
            h: { en: "The Erzincan earthquake", tr: "Erzincan depremi" },
            x: {
              en: "At 1.57 a.m., in the depth of winter, an earthquake of magnitude 7.8 struck eastern Anatolia, and a rupture some 360 kilometres long flattened the city of Erzincan and hundreds of villages. Around 33,000 people died — the deadliest earthquake in the Republic’s history until February 2023 — and the survivors struggled through blizzards and temperatures that fell to −30 °C, with roads and railways blocked by snow. President İnönü hurried to the region, and aid came from every corner of the country and from abroad. The quake was the first in a sequence of great ruptures that marched westward along the North Anatolian Fault over the following decades, a fault that Turkish geologists led by İhsan Ketin would map and explain in the years after the war.",
              tr: "Kışın en sert günlerinde, saat 01.57’de, 7,8 büyüklüğünde bir deprem Doğu Anadolu’yu sarstı; yaklaşık 360 kilometre boyunca yırtılan fay Erzincan şehrini ve yüzlerce köyü yerle bir etti. Yaklaşık 33.000 kişi hayatını kaybetti — Şubat 2023 depremlerine kadar Cumhuriyet tarihinin en ölümcül depremi buydu — ve sağ kalanlar kardan kapanan yollar ve demiryolları arasında, tipide ve −30 °C’ye inen soğukta hayatta kalmaya çalıştı. Cumhurbaşkanı İnönü bölgeye koştu; yardımlar yurdun dört bir yanından ve yurt dışından geldi. Deprem, sonraki on yıllarda Kuzey Anadolu Fayı boyunca batıya doğru ilerleyen büyük kırılmalar dizisinin ilkiydi; bu fayı savaştan sonraki yıllarda İhsan Ketin’in öncülüğündeki Türk jeologlar haritalayıp açıklayacaktı."
            },
            tags: ["tr", "home", "sci"]
          }
        ]
      }
    ]
  });
})();
