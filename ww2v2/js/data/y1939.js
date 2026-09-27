/* WW2 Chronicle — 1939 (September–December).
   Owner: AGENT-DATA-A. Schema: SPEC.md › Years & months. ES5, IIFE, no dependencies.
   Contested figures are given as scholarly ranges; quotations are attested wording only. */
(function () {
  var W = window.WW2 = window.WW2 || {};
  W.years = W.years || [];

  W.years.push({
    y: 1939,
    title: { en: "The Storm Breaks", tr: "Fırtına Kopuyor" },
    intro: {
      en: "In barely five weeks Poland was crushed between Germany and the Soviet Union, and behind the lines the occupiers launched a campaign of terror against Poles and Jews. Britain and France declared war but did almost nothing on land; the real fighting of the autumn was at sea, and in the snows of Finland, where a small nation humiliated the Red Army. Türkiye, bound to the Western Allies by treaty but determined not to be dragged into war with the Soviet Union, began the long balancing act that would keep it out of the conflict.",
      tr: "Polonya topu topu beş haftada Almanya ile Sovyetler Birliği arasında ezildi; cephe gerisinde işgalciler Polonyalılara ve Yahudilere karşı bir terör seferberliği başlattı. İngiltere ve Fransa savaş ilan etti ama karada neredeyse hiçbir şey yapmadı; sonbaharın gerçek çatışmaları denizlerde ve küçük bir ulusun Kızıl Ordu’yu rezil ettiği Finlandiya karlarında yaşandı. Batılı Müttefiklere antlaşmayla bağlanan ama Sovyetler Birliği ile savaşa sürüklenmemeye kararlı olan Türkiye ise onu savaşın dışında tutacak uzun denge siyasetine başladı."
    },
    months: [
      {
        m: 9,
        title: { en: "Poland Stands Alone", tr: "Yapayalnız Polonya" },
        intro: {
          en: "Attacked from the west on the 1st and from the east on the 17th, Poland fought on for five weeks while its allies looked on. From the very first morning, the German invasion was also a war against civilians.",
          tr: "Ayın 1’inde batıdan, 17’sinde doğudan saldırıya uğrayan Polonya, müttefikleri seyirci kalırken beş hafta direndi. Alman işgali daha ilk sabahtan sivillere karşı da açılmış bir savaştı."
        },
        events: [
          {
            d: "1",
            tags: ["east", "air"],
            h: { en: "Germany invades Poland", tr: "Almanya Polonya’yı işgal ediyor" },
            x: {
              en: "At dawn, without a declaration of war, about 1.5 million German troops with roughly 2,500 tanks, most of them light, and some 2,000 aircraft poured into Poland from the Reich, East Prussia and Slovakia. The pretext was the staged “Polish” raid on the Gleiwitz radio station the night before; in the Reichstag Hitler claimed that since 5.45 a.m. Germany had been “returning fire”. Among the first targets was Wieluń, a small town of no military importance: at about 4.40 a.m. dive bombers wrecked its hospital and much of its centre, killing hundreds of civilians — Polish estimates run as high as 1,200. Poland’s mobilisation, delayed at the urging of Britain and France, was still incomplete; it could field about a million men and some 400 combat aircraft, many of them obsolete.",
              tr: "Şafak vakti, savaş ilan edilmeden, 1,5 milyon kadar Alman askeri, çoğu hafif olmak üzere 2.500 dolayında tank ve 2.000 kadar uçakla Reich’tan, Doğu Prusya’dan ve Slovakya’dan Polonya’ya akın etti. Bahane, önceki gece Gleiwitz radyo istasyonuna düzenlenen sahte “Polonya baskını”ydı; Hitler Reichstag’da Almanya’nın sabah 5.45’ten beri “karşılık verdiğini” ileri sürdü. İlk hedeflerden biri, askerî hiçbir önemi olmayan küçük Wieluń kasabasıydı: sabah 4.40 sularında pike bombardıman uçakları hastanesini ve merkezinin büyük bölümünü yerle bir etti, yüzlerce sivil öldü (Polonya tahminleri 1.200’e kadar çıkıyor). İngiltere ve Fransa’nın telkiniyle geciktirilen Polonya seferberliği henüz tamamlanmamıştı; ülke ancak bir milyon kadar asker ve çoğu eskimiş 400 dolayında savaş uçağıyla karşılık verebildi."
            }
          },
          {
            d: "1–7",
            tags: ["east", "sea"],
            h: { en: "Westerplatte and the Polish Post Office in Danzig", tr: "Westerplatte ve Danzig’deki Polonya Postanesi" },
            x: {
              en: "At about 4.45 a.m. the old German battleship Schleswig-Holstein, in Danzig on a “courtesy visit”, opened fire at point-blank range on Westerplatte, a Polish military depot on a spit of land at the harbour mouth. Some 180–210 defenders under Major Henryk Sucharski, expected to hold out for twelve hours, beat off assault after assault, dive-bomber raids and shelling for seven days before surrendering on 7 September; about 15 of them had been killed. In the city itself, Polish postal workers defended their post office for some fifteen hours; most of the survivors were condemned by a German court martial and shot in October.",
              tr: "Sabah 4.45 sularında, Danzig’e “nezaket ziyareti” için gelmiş eski Alman zırhlısı Schleswig-Holstein, liman ağzındaki bir kara dilinde yer alan Polonya askerî deposu Westerplatte’yi çok yakın mesafeden ateşe tuttu. Yalnızca on iki saat dayanması beklenen, Binbaşı Henryk Sucharski komutasındaki 180–210 kadar savunucu, ardı ardına gelen hücumları, pike bombardımanlarını ve top ateşini yedi gün boyunca püskürttükten sonra 7 Eylül’de teslim oldu; aralarından 15 kadarı hayatını kaybetmişti. Şehrin içinde ise Polonyalı posta memurları postanelerini on beş saat kadar savundu; sağ kalanların çoğu bir Alman askerî mahkemesince ölüme mahkûm edildi ve Ekim’de kurşuna dizildi."
            }
          },
          {
            d: "3",
            tags: ["dip", "home"],
            h: { en: "Britain and France declare war", tr: "İngiltere ve Fransa savaş ilan ediyor" },
            x: {
              en: "Britain’s ultimatum expired at 11 a.m., and at 11.15 Neville Chamberlain told the nation by radio that “this country is at war with Germany”; France followed at 5 p.m., Australia and New Zealand the same day, and South Africa and Canada within a week. Churchill returned to the Admiralty, and minutes after the broadcast air-raid sirens wailed over London — a false alarm. Since 1 September some 1.5 million people, most of them schoolchildren, had been evacuated from British cities, and a total blackout was in force. Yet apart from a cautious French advance a few kilometres into the Saarland (7–16 September), no help reached Poland.",
              tr: "İngiltere’nin ültimatomu saat 11.00’de doldu; 11.15’te Neville Chamberlain radyodan ulusa “bu ülkenin Almanya ile savaş hâlinde” olduğunu bildirdi. Fransa saat 17.00’de, Avustralya ve Yeni Zelanda aynı gün savaşa girdi; Güney Afrika ile Kanada da bir hafta içinde onları izledi. Churchill Deniz Bakanlığı’na geri döndü; yayından birkaç dakika sonra Londra’da hava saldırısı sirenleri öttü, ama alarm yanlıştı. 1 Eylül’den beri çoğu okul çocuğu olmak üzere 1,5 milyon kadar insan İngiliz şehirlerinden tahliye edilmiş, tam karartma uygulanmaya başlanmıştı. Ne var ki Fransızların Saar bölgesinde birkaç kilometre ilerleyen çekingen harekâtı (7–16 Eylül) dışında Polonya’ya hiçbir yardım ulaşmadı."
            }
          },
          {
            d: "3–17",
            tags: ["sea"],
            h: { en: "The war at sea begins: Athenia and Courageous", tr: "Denizde savaş başlıyor: Athenia ve Courageous" },
            x: {
              en: "Within hours of Britain’s declaration, U-30 torpedoed the liner Athenia north-west of Ireland, mistaking her for an armed merchant cruiser; 117 of the 1,400 or so people aboard died, among them 28 Americans. Berlin, anxious about opinion in the United States, denied responsibility and even claimed that Churchill had had the ship sunk. Britain introduced convoys at once, and on 17 September U-29 sank the aircraft carrier Courageous off Ireland with the loss of 519 men — a painful lesson in the danger of sending carriers to hunt submarines.",
              tr: "İngiltere’nin savaş ilanından birkaç saat sonra U-30 denizaltısı, silahlı bir yardımcı kruvazör sandığı Athenia yolcu gemisini İrlanda’nın kuzeybatısında torpilledi; gemideki 1.400 kadar kişiden 117’si, aralarında 28 Amerikalı, hayatını kaybetti. Amerikan kamuoyunun tepkisinden çekinen Berlin sorumluluğu reddetti, hatta gemiyi Churchill’in batırttığını ileri sürdü. İngiltere hemen konvoy sistemine geçti; 17 Eylül’de U-29, İrlanda açıklarında uçak gemisi Courageous’u batırdı ve 519 denizci öldü: uçak gemilerini denizaltı avına göndermenin ne kadar tehlikeli olduğunu gösteren acı bir dersti bu."
            }
          },
          {
            d: "3–21",
            tags: ["hol", "east"],
            h: { en: "War on civilians: the first mass killings of Poles and Jews", tr: "Sivillere karşı savaş: Polonyalıların ve Yahudilerin ilk toplu katli" },
            x: {
              en: "Behind the advancing army came the Einsatzgruppen of the SS security police, carrying lists of some 61,000 Poles — teachers, priests, officials, community leaders — marked for arrest or death, while Wehrmacht units also shot hostages and burned villages. After ethnic German civilians were killed in Bydgoszcz (Bromberg) on 3 September — a toll Nazi propaganda inflated many times over — hundreds of Poles were executed in reprisal; in Przemyśl more than 500 Jews were shot between 16 and 19 September, and synagogues were set on fire in town after town. On 21 September Reinhard Heydrich ordered that Jews be concentrated in towns along railway lines and ruled through “Jewish councils” — the first step towards the ghettos. By the end of the year tens of thousands of Polish civilians, several thousand of them Jews, had been murdered.",
              tr: "İlerleyen ordunun ardından SS güvenlik polisinin Einsatzgruppen (özel görev birlikleri) geliyordu; ellerinde tutuklanacak ya da öldürülecek öğretmen, rahip, memur ve toplum önderlerinden oluşan 61.000 kadar Polonyalının listesi vardı. Wehrmacht birlikleri de rehineleri kurşuna diziyor, köyleri yakıyordu. 3 Eylül’de Bydgoszcz’da (Bromberg) Alman asıllı sivillerin öldürülmesinin ardından —Nazi propagandası bu sayıyı kat kat şişirdi— misilleme olarak yüzlerce Polonyalı infaz edildi; Przemyśl’de 16–19 Eylül arasında 500’ü aşkın Yahudi kurşuna dizildi, kasabadan kasabaya sinagoglar ateşe verildi. 21 Eylül’de Reinhard Heydrich, Yahudilerin demiryolu hatları üzerindeki şehirlerde toplanmasını ve “Yahudi konseyleri” aracılığıyla yönetilmesini emretti: gettolara giden yolun ilk adımıydı bu. Yıl sonuna kadar, aralarında birkaç bin Yahudinin de bulunduğu on binlerce Polonyalı sivil öldürülmüştü."
            }
          },
          {
            d: "9–22",
            tags: ["east"],
            h: { en: "The Battle of the Bzura: Poland strikes back", tr: "Bzura Muharebesi: Polonya’nın karşı darbesi" },
            x: {
              en: "As German spearheads raced towards Warsaw, the Poznań and Pomorze armies, bypassed in the west, turned under General Tadeusz Kutrzeba and struck the exposed flank of the German 8th Army along the Bzura river west of the capital — the largest battle of the campaign. The attack took the Germans by surprise and forced them to divert whole corps and much of the Luftwaffe; for several days the outcome hung in the balance. Pounded from the air and encircled, the Polish armies broke up by 22 September and well over 100,000 men were taken prisoner, but several thousand fought their way into Warsaw and Modlin and prolonged the defence of the capital.",
              tr: "Alman öncü kolları Varşova’ya doğru hızla ilerlerken batıda geride bırakılan Poznań ve Pomorze orduları, General Tadeusz Kutrzeba’nın önderliğinde geri dönüp başkentin batısında, Bzura ırmağı boyunca Alman 8. Ordusu’nun açıkta kalan kanadına yüklendi: seferin en büyük muharebesiydi bu. Saldırı Almanları gafil avladı; bütün kolorduları ve Luftwaffe’nin büyük bölümünü bu yöne çevirmek zorunda kaldılar ve birkaç gün boyunca sonuç belirsiz kaldı. Havadan dövülen ve kuşatılan Polonya orduları 22 Eylül’e kadar dağıldı, 100.000’i epey aşkın asker esir düştü; ama birkaç bin kişi yarıp Varşova ve Modlin’e ulaşarak başkentin savunmasını uzattı."
            }
          },
          {
            d: "17",
            tags: ["east", "dip"],
            h: { en: "The Soviet Union invades from the east", tr: "Sovyetler Birliği doğudan saldırıyor" },
            x: {
              en: "Declaring that the Polish state had “ceased to exist”, the Red Army crossed Poland’s thinly held eastern border before dawn with about half a million men, claiming to protect Ukrainians and Belarusians. Ordered not to fight the Soviets except in self-defence, most Polish units fell back towards Romania and Hungary, though Grodno and other places resisted; some 230,000–250,000 Polish soldiers ended up in Soviet captivity. That night the Polish president, government and high command crossed into Romania, where they were interned, and on 22 September German and Soviet officers held a joint ceremony in Brest-Litovsk as the town was handed over to the Red Army.",
              tr: "Polonya devletinin “fiilen ortadan kalktığını” ilan eden Kızıl Ordu, Ukraynalıları ve Belarusları koruma bahanesiyle, şafaktan önce yarım milyon kadar askerle Polonya’nın zayıf tutulan doğu sınırını geçti. Kendilerini savunmak dışında Sovyetlerle çatışmama emri alan Polonya birliklerinin çoğu Romanya ve Macaristan’a doğru çekildi, ama Grodno gibi yerler direndi; 230.000–250.000 kadar Polonyalı asker Sovyet esaretine düştü. Aynı gece Polonya Cumhurbaşkanı, hükümeti ve başkomutanlığı Romanya’ya geçti ve orada enterne edildi; 22 Eylül’de Brest-Litovsk Kızıl Ordu’ya devredilirken Alman ve Sovyet subayları şehirde ortak bir tören düzenledi."
            }
          },
          {
            d: "27–28",
            tags: ["east", "dip"],
            h: { en: "Warsaw capitulates; Poland is partitioned", tr: "Varşova teslim oluyor, Polonya paylaşılıyor" },
            x: {
              en: "After nearly three weeks of siege, with the water supply cut, food running out and whole districts burning under artillery and air bombardment, Warsaw asked for a ceasefire on 27 September and signed its capitulation the next day; some 6,000 soldiers and an estimated 20,000–25,000 civilians had died in the city. On 28 September Ribbentrop and Molotov signed the German–Soviet Boundary and Friendship Treaty: secret protocols moved Lithuania into the Soviet sphere in exchange for more of central Poland, and bound both powers to suppress any “Polish agitation”. The last organised Polish forces fought on into early October; the campaign had cost Poland some 66,000–70,000 soldiers killed, and Germany about 16,000.",
              tr: "Su şebekesi kesilen, yiyeceği tükenen, topçu ve hava bombardımanıyla bütün mahalleleri alevler içinde kalan Varşova, üç haftaya yakın süren kuşatmanın ardından 27 Eylül’de ateşkes istedi ve ertesi gün teslim belgesini imzaladı; şehirde 6.000 kadar asker ve tahminen 20.000–25.000 sivil hayatını kaybetmişti. 28 Eylül’de Ribbentrop ile Molotov Alman-Sovyet Sınır ve Dostluk Antlaşması’nı imzaladı: gizli protokoller, orta Polonya’dan daha büyük bir pay karşılığında Litvanya’yı Sovyet nüfuz alanına bırakıyor, iki devleti her türlü “Polonya kışkırtmasını” bastırmakla yükümlü kılıyordu. Son düzenli Polonya birlikleri Ekim başına kadar savaştı; sefer Polonya’ya 66.000–70.000, Almanya’ya ise 16.000 kadar askerin canına mal olmuştu."
            }
          }
        ]
      },
      {
        m: 10,
        title: { en: "Poland Erased, the West Waits", tr: "Polonya Siliniyor, Batı Bekliyor" },
        intro: {
          en: "With Poland divided, Hitler offered peace on his own terms while secretly ordering an attack in the West. In the conquered lands deportation and murder became policy — and Türkiye signed an alliance with Britain and France that contained a careful escape clause.",
          tr: "Polonya paylaşıldıktan sonra Hitler bir yandan kendi şartlarıyla barış önerirken öte yandan gizlice Batı’ya saldırı emri verdi. Fethedilen topraklarda sürgün ve katliam devlet politikasına dönüştü; Türkiye ise İngiltere ve Fransa ile özenle hazırlanmış bir kaçış maddesi içeren bir ittifak imzaladı."
        },
        events: [
          {
            d: "5–12",
            tags: ["east", "dip"],
            h: { en: "Stalin’s bases in the Baltic; Finland is summoned to Moscow", tr: "Stalin’in Baltık üsleri; Finlandiya Moskova’ya çağrılıyor" },
            x: {
              en: "Using the free hand the secret protocol had given him, Stalin forced “mutual assistance” pacts on Estonia (28 September), Latvia (5 October) and Lithuania (10 October), stationing Red Army garrisons on their soil; Lithuania was sweetened with the return of Vilnius. On 12 October a Finnish delegation led by Juho Kusti Paasikivi began talks in Moscow. Stalin demanded that the border on the Karelian Isthmus, only some 30 km from Leningrad, be pushed back, that Finland lease the Hanko peninsula as a naval base and cede islands in the Gulf of Finland, offering a larger but remote stretch of Soviet Karelia in exchange; the Finns, unwilling to give up their defensive line on the Isthmus, offered only minor concessions.",
              tr: "Gizli protokolün kendisine tanıdığı serbestliği kullanan Stalin, Estonya (28 Eylül), Letonya (5 Ekim) ve Litvanya’ya (10 Ekim) “karşılıklı yardım” paktları dayatarak topraklarına Kızıl Ordu garnizonları yerleştirdi; Litvanya’nın gönlü Vilnius’un iadesiyle alındı. 12 Ekim’de Juho Kusti Paasikivi başkanlığındaki bir Fin heyeti Moskova’da görüşmelere başladı. Stalin, Leningrad’a yalnızca 30 km kadar uzaklıktaki Karelya Kıstağı sınırının geri çekilmesini, Hanko yarımadasının deniz üssü olarak kiralanmasını ve Finlandiya Körfezi’ndeki adaların verilmesini istiyor, karşılığında Sovyet Karelyası’ndan daha büyük ama ücra bir toprak parçası öneriyordu; Kıstaktaki savunma hattından vazgeçmek istemeyen Finler yalnızca küçük tavizler önerdi."
            }
          },
          {
            d: "6–12",
            tags: ["dip", "west"],
            h: { en: "Hitler’s “peace offer” — and his secret order to attack", tr: "Hitler’in “barış önerisi” ve gizli saldırı emri" },
            x: {
              en: "On 6 October, the day the last Polish field force surrendered at Kock, Hitler told the Reichstag that he had no quarrel with Britain and France and proposed a conference to settle Europe’s future — on the basis of his conquests. Daladier rejected the offer on 10 October and Chamberlain on the 12th, both demanding deeds rather than words. Hitler had not waited for their answer: his Directive No. 6 of 9 October ordered an offensive through Luxembourg, Belgium and the Netherlands at the earliest possible date, to the dismay of generals who believed the army was not ready.",
              tr: "6 Ekim’de, son Polonya sahra birliğinin Kock’ta teslim olduğu gün, Hitler Reichstag’da İngiltere ve Fransa ile bir anlaşmazlığı olmadığını söyledi ve Avrupa’nın geleceğini —fetihlerini esas alarak— belirleyecek bir konferans önerdi. Daladier öneriyi 10 Ekim’de, Chamberlain 12 Ekim’de reddetti; ikisi de söz değil icraat istedi. Hitler zaten yanıtlarını beklememişti: 9 Ekim tarihli 6 numaralı direktifi, Lüksemburg, Belçika ve Hollanda üzerinden mümkün olan en kısa sürede bir taarruz yapılmasını emrediyordu; ordunun hazır olmadığını düşünen generaller dehşete düşmüştü."
            }
          },
          {
            d: "7–26",
            tags: ["hol", "east"],
            h: { en: "The first deportations: Nisko and the expulsion of Poles", tr: "İlk sürgünler: Nisko ve Polonyalıların kovulması" },
            x: {
              en: "On 7 October Hitler appointed Heinrich Himmler “Reich Commissioner for the Strengthening of German Nationhood”, charged with emptying the annexed lands of Poles and Jews to make room for ethnic German settlers. From 18 October Adolf Eichmann organised trains carrying some 4,000–5,000 Jewish men from Vienna, Moravská Ostrava and Katowice to Nisko on the San, where most were driven across the new border into Soviet territory before the scheme stalled. In Gdynia and other towns of the annexed zone, Poles were given minutes to leave their homes — the start of expulsions that would uproot hundreds of thousands of people.",
              tr: "7 Ekim’de Hitler, Heinrich Himmler’i “Alman Ulusunun Güçlendirilmesi Reich Komiseri” olarak atadı; görevi ilhak edilen toprakları Polonyalılardan ve Yahudilerden arındırıp Alman soylu yerleşimcilere yer açmaktı. 18 Ekim’den itibaren Adolf Eichmann, Viyana, Moravská Ostrava ve Katowice’den 4.000–5.000 kadar Yahudi erkeği San ırmağı kıyısındaki Nisko’ya taşıyan trenler düzenledi; bunların çoğu, plan tıkanmadan önce yeni sınırdan Sovyet topraklarına sürüldü. Gdynia’da ve ilhak edilen bölgenin başka şehirlerinde Polonyalılara evlerini boşaltmaları için birkaç dakika veriliyordu: yüz binlerce insanı yerinden yurdundan edecek sürgünlerin başlangıcıydı bu."
            }
          },
          {
            d: "8–26",
            tags: ["east", "dip"],
            h: { en: "Poland wiped off the map", tr: "Polonya haritadan siliniyor" },
            x: {
              en: "By a decree of 8 October Hitler annexed western Poland directly to the Reich — the new provinces of Danzig-West Prussia and Posen (later Wartheland), plus districts added to East Prussia and Silesia — and on the 12th he turned the rest of the German zone into the “General Government” under the Nazi lawyer Hans Frank, with its seat in Kraków; both took effect on 26 October. In the Soviet zone, rigged elections on 22 October produced assemblies that begged to join the USSR, which annexed the region at the beginning of November, while Vilnius was handed to Lithuania. A Polish government-in-exile under General Władysław Sikorski formed in France and began rebuilding an army of tens of thousands, and at home an underground resistance was already taking shape.",
              tr: "8 Ekim tarihli bir kararnameyle Hitler batı Polonya’yı doğrudan Reich’a kattı (yeni Danzig-Batı Prusya ve Posen —sonradan Wartheland— eyaletleri ile Doğu Prusya ve Silezya’ya eklenen bölgeler); 12 Ekim’de de Alman bölgesinin geri kalanını, Nazi hukukçu Hans Frank’ın yönetiminde ve merkezi Krakov olan “Genel Valilik”e dönüştürdü. Her iki düzenleme 26 Ekim’de yürürlüğe girdi. Sovyet bölgesinde 22 Ekim’de yapılan hileli seçimler SSCB’ye katılmak için yalvaran meclisler çıkardı; bölge Kasım başında ilhak edildi, Vilnius ise Litvanya’ya verildi. General Władysław Sikorski başkanlığında Fransa’da kurulan Polonya sürgün hükümeti on binlerce kişilik yeni bir ordu toplamaya koyuldu; ülke içinde ise yeraltı direnişi şimdiden filizleniyordu."
            }
          },
          {
            d: "11–21",
            tags: ["sci", "dip"],
            h: { en: "Einstein’s letter reaches Roosevelt", tr: "Einstein’ın mektubu Roosevelt’e ulaşıyor" },
            x: {
              en: "On 11 October the economist Alexander Sachs finally delivered to President Roosevelt a letter drafted by the Hungarian émigré physicist Leó Szilárd and signed by Albert Einstein on 2 August. It warned that a nuclear chain reaction in uranium might make possible “extremely powerful bombs of a new type”, and hinted that Germany was already interested in uranium. Roosevelt set up an Advisory Committee on Uranium, which first met on 21 October and soon recommended a grant of just $6,000 — a tiny beginning of the effort that would become the Manhattan Project in 1942.",
              tr: "11 Ekim’de ekonomist Alexander Sachs, Macar göçmeni fizikçi Leó Szilárd’ın kaleme aldığı ve Albert Einstein’ın 2 Ağustos’ta imzaladığı mektubu nihayet Başkan Roosevelt’e ulaştırdı. Mektup, uranyumda bir nükleer zincirleme tepkimenin “yeni türden, son derece güçlü bombaların” yapımını mümkün kılabileceği uyarısını taşıyor ve Almanya’nın uranyumla şimdiden ilgilendiğini ima ediyordu. Roosevelt bir Uranyum Danışma Komitesi kurdu; 21 Ekim’de ilk kez toplanan komite kısa süre sonra yalnızca 6.000 dolarlık bir ödenek önerdi. 1942’de Manhattan Projesi’ne dönüşecek çabanın küçücük bir başlangıcıydı bu."
            }
          },
          {
            d: "14",
            tags: ["sea"],
            h: { en: "U-47 in Scapa Flow: the Royal Oak is sunk", tr: "U-47 Scapa Flow’da: Royal Oak batırılıyor" },
            x: {
              en: "In the early hours of 14 October Günther Prien took U-47 through a narrow gap between the blockships guarding Scapa Flow, the Home Fleet’s anchorage in Orkney, and torpedoed the battleship Royal Oak; she capsized within about a quarter of an hour and 835 of her crew died, more than 100 of them boy seamen still in their teens. Prien returned to a hero’s welcome in Berlin. Within days the German naval command authorised U-boats to attack enemy merchant ships without warning; the restraints of the first weeks were falling away one by one, and the Battle of the Atlantic had begun in earnest.",
              tr: "14 Ekim’in ilk saatlerinde Günther Prien, U-47’yi Orkney Adaları’ndaki Ana Filo demirleme yeri Scapa Flow’u koruyan batık engel gemilerinin arasındaki dar bir aralıktan içeri soktu ve zırhlı Royal Oak’ı torpilledi; gemi on beş dakika kadar içinde alabora oldu, mürettebatından 835 kişi öldü, bunların 100’ü aşkını henüz yetişkinliğe adım atmamış genç çırak denizcilerdi. Prien Berlin’de kahraman gibi karşılandı. Birkaç gün içinde Alman deniz komutanlığı denizaltıların düşman ticaret gemilerine uyarısız saldırmasına izin verdi; ilk haftaların kısıtlamaları birer birer kalkıyordu ve Atlantik Muharebesi artık gerçekten başlamıştı."
            }
          },
          {
            d: "19",
            tags: ["tr", "dip"],
            h: { en: "The Ankara Treaty: Türkiye allies with Britain and France — with an escape clause", tr: "Ankara Antlaşması: Türkiye İngiltere ve Fransa ile ittifak kuruyor — bir kaçış maddesiyle" },
            x: {
              en: "Foreign Minister Şükrü Saracoğlu, back from three frustrating weeks in Moscow where Stalin and Molotov had pressed for a say over the Straits, signed a fifteen-year Treaty of Mutual Assistance in Ankara with the British and French ambassadors. Britain and France pledged to aid Türkiye if it were attacked by a European power; Türkiye promised help if aggression by a European power led to war in the Mediterranean area, or if the Allies went to war to honour their guarantees to Greece and Romania. But Protocol No. 2 stated that none of Türkiye’s obligations could compel it to take action leading to armed conflict with the Soviet Union — the clause that gave President İsmet İnönü room to keep his country out of the war. Accompanying agreements promised British and French credits for arms and a loan in gold.",
              tr: "Stalin ve Molotov’un Boğazlar üzerinde söz hakkı talep ettiği Moskova’daki üç haftalık sonuçsuz görüşmelerden dönen Dışişleri Bakanı Şükrü Saracoğlu, Ankara’da İngiliz ve Fransız büyükelçileriyle on beş yıl süreli bir Karşılıklı Yardım Antlaşması imzaladı. İngiltere ve Fransa, Türkiye bir Avrupa devletinin saldırısına uğrarsa ona yardım edeceklerini taahhüt etti; Türkiye de bir Avrupa devletinin saldırganlığı Akdeniz bölgesinde bir savaşa yol açarsa ya da Müttefikler Yunanistan ve Romanya’ya verdikleri güvenceler gereği savaşa girerse yardım sözü verdi. Ama 2 numaralı protokol, Türkiye’nin hiçbir yükümlülüğünün onu Sovyetler Birliği ile silahlı çatışmaya sürükleyecek bir eyleme zorlayamayacağını hükme bağlıyordu: Cumhurbaşkanı İsmet İnönü’ye ülkesini savaşın dışında tutma imkânı veren madde buydu. Antlaşmaya eşlik eden anlaşmalarla İngiltere ve Fransa, silah alımı için kredi ve altın olarak borç vermeyi de üstlendi."
            }
          },
          {
            d: "1–31",
            tags: ["hol", "home"],
            h: { en: "The “euthanasia” order: the murder of the disabled begins", tr: "“Ötanazi” emri: Engellilerin katli başlıyor" },
            x: {
              en: "Sometime in October — the exact day is not known — Hitler signed a short note on his private letterhead, backdated to 1 September, authorising his escort physician Karl Brandt and Philipp Bouhler of his Chancellery to grant a “mercy death” to patients judged incurable. It was never a law, yet it launched a secret programme, later called T4 after its Berlin address at Tiergartenstraße 4, that gassed some 70,000 psychiatric patients and disabled people in six killing centres by August 1941. In occupied Poland the killing had already begun: SS units were shooting the patients of psychiatric hospitals in Pomerania, and in Fort VII in Poznań patients were murdered with bottled carbon monoxide — among the first gassings of the Nazi era. The staff, methods and gas chambers of this programme would later be carried over to the death camps.",
              tr: "Ekim ayında —kesin günü bilinmiyor— Hitler, özel antetli kâğıdına yazılmış ve tarihi 1 Eylül’e çekilmiş kısa bir notla refakatçi hekimi Karl Brandt’ı ve Führer Kançılaryası’ndan Philipp Bouhler’i, tedavisi imkânsız görülen hastalara “merhamet ölümü” tanımakla yetkilendirdi. Bu hiçbir zaman bir yasa olmadı; ama Berlin’deki adresi Tiergartenstraße 4’ten ötürü sonradan T4 diye anılacak gizli bir programı başlattı ve bu program Ağustos 1941’e kadar altı öldürme merkezinde 70.000 kadar psikiyatri hastası ve engelliyi gazla öldürdü. İşgal altındaki Polonya’da katliam çoktan başlamıştı: SS birlikleri Pomeranya’daki akıl hastanelerinin hastalarını kurşuna diziyor, Poznań’daki VII. Kale’de hastalar tüplerden verilen karbonmonoksitle öldürülüyordu; Nazi döneminin ilk gazla öldürmeleri arasındaydı bu. Programın kadroları, yöntemleri ve gaz odaları daha sonra ölüm kamplarına taşınacaktı."
            }
          }
        ]
      },
      {
        m: 11,
        title: { en: "The Winter War Begins", tr: "Kış Savaşı Başlıyor" },
        intro: {
          en: "In the West the armies waited through a cold, wet autumn; in Munich a lone carpenter came within minutes of killing Hitler; and at the end of the month the Soviet Union attacked Finland.",
          tr: "Batı’da ordular soğuk ve yağışlı bir sonbaharı bekleyerek geçirdi; Münih’te yalnız bir marangoz Hitler’i öldürmeye birkaç dakika kala ıskaladı; ay sonunda da Sovyetler Birliği Finlandiya’ya saldırdı."
        },
        events: [
          {
            d: "3–4",
            tags: ["sea", "dip"],
            h: { en: "The City of Flint affair and America’s “cash and carry”", tr: "City of Flint olayı ve Amerika’nın “parayı öde, malı götür” yasası" },
            x: {
              en: "The American freighter City of Flint, seized in the Atlantic on 9 October by the pocket battleship Deutschland and sailed by a German prize crew to Murmansk and then down the Norwegian coast, was freed on 3 November when Norway interned the Germans at Haugesund and returned the ship to her American crew. The affair stoked anger in the United States just as Congress passed the Neutrality Act of 1939, signed by Roosevelt on 4 November: the arms embargo was lifted, and belligerents could buy weapons provided they paid cash and carried them away in their own ships — which, given British sea power, meant in practice Britain and France. In return, American ships were barred from the war zones.",
              tr: "Cep zırhlısı Deutschland’ın 9 Ekim’de Atlantik’te el koyduğu ve bir Alman ganimet mürettebatının önce Murmansk’a, sonra Norveç kıyıları boyunca güneye götürdüğü Amerikan yük gemisi City of Flint, 3 Kasım’da Norveç’in Haugesund’da Almanları gözaltına alıp gemiyi Amerikalı mürettebatına iade etmesiyle kurtuldu. Olay ABD’deki öfkeyi körükledi; tam o sırada Kongre 1939 Tarafsızlık Yasası’nı kabul etti ve Roosevelt yasayı 4 Kasım’da imzaladı: silah ambargosu kalktı, savaşan devletler bedelini peşin ödeyip kendi gemileriyle taşımak şartıyla silah alabilecekti. İngiliz deniz gücü düşünüldüğünde bu, fiilen İngiltere ve Fransa demekti; buna karşılık Amerikan gemilerinin savaş bölgelerine girmesi yasaklandı."
            }
          },
          {
            d: "6–17",
            tags: ["home", "east"],
            h: { en: "War on the mind: the professors of Kraków and the students of Prague", tr: "Akla karşı savaş: Krakovlu profesörler ve Praglı öğrenciler" },
            x: {
              en: "On 6 November the Gestapo summoned the staff of Kraków’s Jagiellonian University to a “lecture” on German policy and arrested some 180 professors and lecturers, who were shipped to Sachsenhausen concentration camp; more than a dozen died before international protests won the release of most of them. In the Protectorate, after demonstrations on 28 October and the death of the wounded medical student Jan Opletal, the SS stormed student hostels on 17 November: nine student leaders were shot without trial, some 1,200 students were sent to Sachsenhausen, and all Czech universities were closed for the rest of the war. In both countries the occupiers’ aim was the same — to behead the nation by destroying its educated class.",
              tr: "6 Kasım’da Gestapo, Krakov’daki Jagiellonian Üniversitesi’nin öğretim kadrosunu Alman politikası üzerine bir “konferansa” çağırdı ve 180 kadar profesör ve öğretim üyesini tutuklayarak Sachsenhausen toplama kampına gönderdi; uluslararası protestolar çoğunun serbest bırakılmasını sağlayana kadar içlerinden bir düzineyi aşkın kişi öldü. Himaye bölgesinde ise 28 Ekim’deki gösterilerin ve yaralanan tıp öğrencisi Jan Opletal’ın ölümünün ardından SS 17 Kasım’da öğrenci yurtlarını bastı: dokuz öğrenci önderi yargılanmadan kurşuna dizildi, 1.200 kadar öğrenci Sachsenhausen’e yollandı ve bütün Çek üniversiteleri savaş boyunca kapatıldı. İşgalcilerin iki ülkedeki amacı aynıydı: aydın sınıfını yok ederek ulusu başsız bırakmak."
            }
          },
          {
            d: "8–9",
            tags: ["dip", "home"],
            h: { en: "Georg Elser’s bomb misses Hitler by thirteen minutes", tr: "Georg Elser’in bombası Hitler’i on üç dakikayla ıskalıyor" },
            x: {
              en: "Working entirely alone, the Swabian carpenter Georg Elser had spent some 30 nights secretly hollowing out a pillar behind the rostrum in Munich’s Bürgerbräukeller, where Hitler spoke every year on the anniversary of the 1923 putsch. On 8 November the bomb went off at 9.20 p.m. exactly as timed — but Hitler, who wanted to return to Berlin by train because fog threatened flying, had cut his speech short and left thirteen minutes earlier; eight people were killed and dozens injured. Elser was caught that evening at the Swiss border and held as a “special prisoner” until he was murdered in Dachau in April 1945. The next day SD agents kidnapped two British intelligence officers at Venlo on the Dutch border, and Nazi propaganda falsely blamed the British secret service for the attack.",
              tr: "Svabyalı marangoz Georg Elser, tamamen tek başına çalışarak 30 kadar gece boyunca Münih’teki Bürgerbräukeller’de, Hitler’in her yıl 1923 darbesinin yıldönümünde konuştuğu kürsünün arkasındaki sütunu gizlice oymuştu. 8 Kasım’da bomba tam ayarlandığı gibi saat 21.20’de patladı; ama sis yüzünden uçak yerine trenle Berlin’e dönmek isteyen Hitler konuşmasını kısa kesmiş ve on üç dakika önce salondan ayrılmıştı. Patlamada sekiz kişi öldü, onlarca kişi yaralandı. Elser aynı akşam İsviçre sınırında yakalandı ve Nisan 1945’te Dachau’da öldürülene kadar “özel tutuklu” olarak tutuldu. Ertesi gün SD ajanları Hollanda sınırındaki Venlo’da iki İngiliz istihbarat subayını kaçırdı; Nazi propagandası da suikastı yalan yere İngiliz gizli servisine yükledi."
            }
          },
          {
            d: "18–23",
            tags: ["sea", "sci"],
            h: { en: "The magnetic mine — and how Britain disarmed it", tr: "Manyetik mayın ve İngilizlerin onu etkisiz kılışı" },
            x: {
              en: "German aircraft and destroyers were sowing a new weapon in British coastal waters: a mine lying on the seabed that was set off by the magnetic field of a steel hull passing overhead. Losses mounted — the Dutch liner Simon Bolivar went down off Harwich on 18 November with more than 80 dead, and the new cruiser Belfast was crippled in the Firth of Forth on the 21st. On the night of 22–23 November a mine dropped by parachute landed on the mudflats at Shoeburyness, where Lieutenant-Commander John Ouvry and a colleague dismantled it by hand. Within weeks British scientists had devised “degaussing”: electric cables wound round ships’ hulls to cancel out their magnetism.",
              tr: "Alman uçakları ve muhripleri İngiliz kıyı sularına yeni bir silah döşüyordu: deniz dibinde yatan ve üzerinden geçen çelik bir teknenin manyetik alanıyla patlayan bir mayın. Kayıplar hızla arttı: Hollanda yolcu gemisi Simon Bolivar 18 Kasım’da Harwich açıklarında batarak 80’i aşkın kişiye mezar oldu, yeni kruvazör Belfast da 21 Kasım’da Firth of Forth’ta ağır hasar gördü. 22’yi 23 Kasım’a bağlayan gece paraşütle atılan bir mayın Shoeburyness’teki çamurlu kıyıya düştü; Binbaşı John Ouvry ve bir arkadaşı onu elleriyle söktü. Birkaç hafta içinde İngiliz bilim insanları “degaussing” (manyetiksizleştirme) yöntemini geliştirdi: gemilerin gövdesine sarılan elektrik kablolarıyla teknenin manyetizmasını nötrlemek."
            }
          },
          {
            d: "23",
            tags: ["sea"],
            h: { en: "The last fight of the Rawalpindi", tr: "Rawalpindi’nin son savaşı" },
            x: {
              en: "Patrolling between Iceland and the Faroes, the armed merchant cruiser Rawalpindi — a converted P&O liner carrying a handful of old 6-inch guns — ran into the German battleships Scharnhorst and Gneisenau. Captain Edward Kennedy refused to surrender and fought until his ship was a blazing wreck; 238 men died, and only a few dozen survivors were picked up by the two sides. The German ships slipped back home, but in Britain the Rawalpindi became a byword for courage against hopeless odds.",
              tr: "İzlanda ile Faroe Adaları arasında devriye gezen silahlı yardımcı kruvazör Rawalpindi —birkaç eski 6 pusluk topla donatılmış bir P&O yolcu gemisi— Alman zırhlıları Scharnhorst ve Gneisenau ile karşılaştı. Kaptan Edward Kennedy teslim olmayı reddetti ve gemisi alevler içinde bir enkaza dönene kadar savaştı; 238 kişi öldü, sağ kalan birkaç düzine denizciyi iki taraf sudan topladı. Alman gemileri sessizce yurda döndü; ama Rawalpindi İngiltere’de umutsuz koşullarda gösterilen cesaretin simgesi oldu."
            }
          },
          {
            d: "23",
            tags: ["hol"],
            h: { en: "The armband decree: Jews marked in the General Government", tr: "Kolluk kararnamesi: Genel Valilik’te Yahudiler damgalanıyor" },
            x: {
              en: "Hans Frank decreed that from 1 December every Jew over the age of ten in the General Government must wear a white armband bearing a blue Star of David; in parts of the annexed Warthegau, local officials were already forcing Jews to wear yellow badges. Jews were conscripted for forced labour, their businesses were seized, their bank accounts blocked and their movements restricted, and on 28 November Frank ordered a Jewish council (Judenrat) to be set up in every community to carry out German orders. In the first weeks of occupation, violence against Jews — beatings, the public cutting of religious men’s beards, the burning of synagogues — had become part of daily life.",
              tr: "Hans Frank, 1 Aralık’tan itibaren Genel Valilik’teki on yaşından büyük her Yahudinin üzerinde mavi Davut yıldızı bulunan beyaz bir kolluk takmasını emretti; ilhak edilen Warthegau’nun bazı yerlerinde yerel yöneticiler Yahudileri şimdiden sarı işaretler taşımaya zorluyordu. Yahudiler zorla çalıştırılıyor, işyerlerine el konuluyor, banka hesapları bloke ediliyor ve hareketleri kısıtlanıyordu; 28 Kasım’da Frank, Alman emirlerini uygulamak üzere her toplulukta bir Yahudi konseyi (Judenrat) kurulmasını emretti. İşgalin ilk haftalarında Yahudilere yönelik şiddet —dayak, dindar erkeklerin sakallarının herkesin önünde kesilmesi, sinagogların yakılması— gündelik hayatın parçası olmuştu."
            }
          },
          {
            d: "26",
            tags: ["east", "dip"],
            h: { en: "The shots at Mainila", tr: "Mainila’daki atışlar" },
            x: {
              en: "Moscow announced that Finnish artillery had shelled the Soviet border village of Mainila on the Karelian Isthmus, killing four Red Army soldiers and wounding nine. Finnish border guards had in fact seen and heard the shells land on the Soviet side of the line, and Finland — whose own guns had been pulled back out of range — proposed a joint investigation; historians today agree that the incident was staged by the Soviet side. Moscow renounced its 1932 non-aggression treaty with Finland on 28 November and broke off diplomatic relations the following day.",
              tr: "Moskova, Fin topçusunun Karelya Kıstağı’ndaki Sovyet sınır köyü Mainila’yı bombaladığını, dört Kızıl Ordu askerinin öldüğünü, dokuzunun yaralandığını duyurdu. Oysa Fin sınır muhafızları mermilerin sınırın Sovyet tarafına düştüğünü görmüş ve duymuştu; kendi toplarını menzil dışına çekmiş olan Finlandiya ortak bir soruşturma önerdi. Bugün tarihçiler olayın bizzat Sovyet tarafınca tezgâhlandığında birleşiyor. Moskova 28 Kasım’da Finlandiya ile 1932’de imzaladığı saldırmazlık paktını feshetti, ertesi gün de diplomatik ilişkileri kesti."
            }
          },
          {
            d: "30",
            tags: ["east", "air"],
            h: { en: "The Winter War begins", tr: "Kış Savaşı başlıyor" },
            x: {
              en: "Without a declaration of war, the Red Army attacked all along the Finnish border with some 450,000 men and more than 2,000 tanks, while Soviet bombers struck Helsinki and killed about 90 civilians. Finland, a nation of 3.7 million, mobilised about 300,000 men but had only a few dozen obsolete tanks and around 100 combat aircraft; its hopes rested on the fortified “Mannerheim Line” across the Karelian Isthmus and on soldiers at home in forest and snow. On 1 December Moscow installed a puppet “Finnish Democratic Republic” under the Comintern veteran Otto Kuusinen at Terijoki, the first town it had taken — which only united the Finns behind their own government. When Molotov claimed that Soviet aircraft were dropping bread, the Finns named the cluster bombs “Molotov’s bread baskets” and the petrol bombs they hurled at tanks “Molotov cocktails”.",
              tr: "Savaş ilan etmeden, Kızıl Ordu 450.000 kadar asker ve 2.000’i aşkın tankla Fin sınırının tamamı boyunca saldırıya geçti; Sovyet bombardıman uçakları da Helsinki’yi vurarak 90 kadar sivili öldürdü. 3,7 milyon nüfuslu Finlandiya 300.000 kadar asker seferber etti, ama elinde yalnızca birkaç düzine eski tank ve 100 dolayında savaş uçağı vardı; umudu, Karelya Kıstağı’nı boydan boya kesen tahkimatlı “Mannerheim Hattı”na ve ormanı, karı evi bilen askerlerine bağlıydı. 1 Aralık’ta Moskova, ilk ele geçirdiği kasaba olan Terijoki’de Komintern’in kıdemli isimlerinden Otto Kuusinen başkanlığında kukla bir “Finlandiya Demokratik Cumhuriyeti” kurdu; bu adım Finleri kendi hükümetlerinin arkasında daha da kenetledi. Molotov Sovyet uçaklarının ekmek attığını ileri sürünce Finler misket bombalarına “Molotov’un ekmek sepetleri”, tanklara fırlattıkları benzin şişelerine de “Molotof kokteyli” adını taktı."
            }
          }
        ]
      },
      {
        m: 12,
        title: { en: "Fire and Ice", tr: "Ateş ve Buz" },
        intro: {
          en: "In Finland’s forests the invaders were cut to pieces, and off the River Plate the Royal Navy cornered a German raider. The year ended with Poland under a double occupation — and with a catastrophe in eastern Anatolia.",
          tr: "Finlandiya ormanlarında işgalciler lime lime edildi, La Plata açıklarında da Kraliyet Donanması bir Alman korsan gemisini köşeye sıkıştırdı. Yıl kapanırken Polonya çifte işgal altında inliyor, Doğu Anadolu ise büyük bir felaketle sarsılıyordu."
        },
        events: [
          {
            d: "1–17",
            tags: ["hol", "east"],
            h: { en: "Mass deportations from the Warthegau", tr: "Warthegau’dan toplu sürgünler" },
            x: {
              en: "In the first organised mass deportation from the annexed territories, between 1 and 17 December the SS forced some 88,000 Poles and Jews from the Warthegau into unheated freight trains and dumped them in the General Government, often in bitter cold and with only what they could carry. Their homes, farms and businesses were handed to ethnic German settlers brought in from the Baltic states and from Soviet-occupied eastern Poland under Hitler’s agreements with Stalin. Hans Frank’s administration, unprepared and unwilling, protested at the flood of destitute people — but more transports followed through the winter.",
              tr: "İlhak edilen topraklardan yapılan ilk örgütlü toplu sürgünde, 1–17 Aralık arasında SS, Warthegau’daki 88.000 kadar Polonyalı ve Yahudiyi ısıtılmayan yük vagonlarına doldurup Genel Valilik’e boşalttı; insanlar çoğu zaman dondurucu soğukta ve yalnızca taşıyabildikleriyle yola çıkarılıyordu. Evleri, çiftlikleri ve işyerleri, Hitler’in Stalin’le yaptığı anlaşmalar uyarınca Baltık ülkelerinden ve Sovyet işgalindeki doğu Polonya’dan getirilen Alman soylu yerleşimcilere verildi. Hazırlıksız ve isteksiz Hans Frank yönetimi bu yoksul insan seline itiraz etti; ama kış boyunca yeni trenler gelmeye devam etti."
            }
          },
          {
            d: "7–31",
            tags: ["east"],
            h: { en: "Suomussalmi: an army lost in the snow", tr: "Suomussalmi: Karda kaybolan bir ordu" },
            x: {
              en: "The Soviet 163rd Division pushed into Finland’s narrow “waist” from the east, aiming for Oulu on the Gulf of Bothnia to cut the country in two, and took the village of Suomussalmi on 7 December. Finnish ski troops under Colonel Hjalmar Siilasvuo, at first heavily outnumbered, burned the village, cut the roads behind the invaders and harassed them day and night as temperatures fell below −30 °C. At the end of December the Finns attacked and the 163rd Division broke; its survivors fled across the frozen lakes, leaving behind thousands of dead, their guns and their vehicles. A second Soviet division, the 44th, was already stuck on the Raate road to the east — it would be next.",
              tr: "Sovyet 163. Tümeni, Finlandiya’yı ikiye bölmek için ülkenin dar “bel” kısmına doğudan girerek Botni Körfezi’ndeki Oulu’ya yöneldi ve 7 Aralık’ta Suomussalmi köyünü aldı. Albay Hjalmar Siilasvuo komutasındaki, başlangıçta sayıca çok geride olan Fin kayaklı birlikleri köyü yakıp işgalcilerin arkasındaki yolları kesti ve sıcaklık −30 °C’nin altına düşerken onları gece gündüz hırpaladı. Aralık sonunda Finler saldırıya geçti ve 163. Tümen dağıldı; sağ kalanlar donmuş göllerin üzerinden kaçarken arkalarında binlerce ölü, top ve araç bıraktı. İkinci bir Sovyet tümeni, 44. Tümen, doğudaki Raate yolunda saplanıp kalmıştı: sıra ona gelecekti."
            }
          },
          {
            d: "9",
            tags: ["west"],
            h: { en: "The BEF in the line — and its first soldier killed", tr: "İngiliz Seferi Kuvveti cephede: İlk kayıp" },
            x: {
              en: "Since September the British Expeditionary Force had been crossing to France — some 158,000 men by mid-October — and it now held a sector of the Franco-Belgian border, where it spent a freezing winter digging anti-tank ditches and pillboxes. To give the troops a taste of action, British brigades took turns in the “Saar Force” in front of the Maginot Line, and there on 9 December Corporal Thomas Priday of the King’s Shropshire Light Infantry was killed on patrol — the first British soldier to die in action in the war. The quiet of this “Phoney War”, which the French called the drôle de guerre and the Germans the Sitzkrieg, lulled many into thinking that the real fighting might never come.",
              tr: "Eylül’den beri Fransa’ya geçmekte olan İngiliz Seferi Kuvveti (BEF) Ekim ortasında 158.000 kişiye ulaşmıştı; artık Fransa-Belçika sınırında bir kesimi tutuyor, dondurucu kışı tanksavar hendekleri ve beton sığınaklar kazarak geçiriyordu. Askerler savaşın tadını alsın diye İngiliz tugayları sırayla Maginot Hattı’nın önündeki “Saar Kuvveti”nde görev yaptı; 9 Aralık’ta orada, King’s Shropshire Hafif Piyade Alayı’ndan Onbaşı Thomas Priday devriyede öldürüldü: savaşta çatışmada ölen ilk İngiliz askeriydi. Fransızların drôle de guerre (garip savaş), Almanların Sitzkrieg (oturan savaş) dediği bu “Sahte Savaş”ın sessizliği pek çok kişiye gerçek çatışmanın hiç gelmeyebileceğini düşündürdü."
            }
          },
          {
            d: "12–23",
            tags: ["east"],
            h: { en: "Motti: how the Finns fought", tr: "Motti: Finlerin savaş yöntemi" },
            x: {
              en: "Road-bound Soviet columns, stretched for kilometres along forest tracks, were cut into isolated pockets by Finnish ski patrols; the Finns called each pocket a motti — the word for a stack of cut firewood left to be dealt with later — and then froze, starved and destroyed them one by one. At Tolvajärvi on 12 December, a counter-attack led by Colonel Paavo Talvela and Lieutenant-Colonel Aaro Pajari routed a Soviet division: the first major Finnish victory. On the Karelian Isthmus, Soviet frontal assaults on the Mannerheim Line near Summa broke down with heavy losses in tanks and men, and a Finnish counter-offensive on 23 December failed in turn; the front froze into a deadly stalemate.",
              tr: "Orman yolları boyunca kilometrelerce uzanan ve yoldan çıkamayan Sovyet kolları, Fin kayak devriyeleri tarafından birbirinden kopuk ceplere bölündü; Finler her cebe motti dediler (sonradan kesilmek üzere istiflenen odun yığınının adı) ve bu cepleri birer birer dondurup aç bırakarak yok ettiler. 12 Aralık’ta Tolvajärvi’de Albay Paavo Talvela ile Yarbay Aaro Pajari’nin yönettiği karşı taarruz bir Sovyet tümenini bozguna uğrattı: ilk büyük Fin zaferiydi bu. Karelya Kıstağı’nda ise Sovyetlerin Summa yakınlarında Mannerheim Hattı’na yaptığı cephe saldırıları tank ve insan bakımından ağır kayıplarla çöktü; 23 Aralık’taki Fin karşı taarruzu da sonuçsuz kaldı ve cephe ölümcül bir kilitlenmeye dondu."
            }
          },
          {
            d: "13–17",
            tags: ["sea"],
            h: { en: "The Battle of the River Plate and the end of the Graf Spee", tr: "La Plata Muharebesi ve Graf Spee’nin sonu" },
            x: {
              en: "For three months the pocket battleship Admiral Graf Spee had roamed the South Atlantic and the Indian Ocean, sinking nine merchant ships without killing a single crewman. On 13 December Commodore Henry Harwood’s three cruisers — the heavy Exeter and the light Ajax and Achilles — caught her off the River Plate; the Exeter was battered out of the fight, but the Graf Spee, hit some 20 times, took refuge in neutral Montevideo, and the battle cost 72 British and 36 German lives. Tricked into believing that a far stronger British force was waiting outside, Captain Hans Langsdorff scuttled his ship in the estuary on 17 December before crowds lining the shore, and three days later shot himself in Buenos Aires.",
              tr: "Cep zırhlısı Admiral Graf Spee üç aydır Güney Atlantik’te ve Hint Okyanusu’nda dolaşıyor, tek bir denizcinin bile ölmediği baskınlarla dokuz ticaret gemisi batırmıştı. 13 Aralık’ta Komodor Henry Harwood’un üç kruvazörü —ağır kruvazör Exeter ile hafif kruvazörler Ajax ve Achilles— onu La Plata ağzı açıklarında yakaladı; Exeter ağır yara alıp muharebe dışı kaldı, ama 20 kadar isabet alan Graf Spee de tarafsız Montevideo limanına sığındı. Çatışma 72 İngiliz ve 36 Alman denizcinin canına mal oldu. Dışarıda çok daha güçlü bir İngiliz filosunun beklediğine inandırılan Kaptan Hans Langsdorff, 17 Aralık’ta kıyıya dizilen kalabalıkların gözü önünde gemisini halicin ortasında batırdı ve üç gün sonra Buenos Aires’te kendini vurdu."
            }
          },
          {
            d: "14",
            tags: ["dip"],
            h: { en: "The League of Nations expels the Soviet Union", tr: "Milletler Cemiyeti Sovyetler Birliği’ni ihraç ediyor" },
            x: {
              en: "Finland appealed to the League of Nations, and on 14 December the Assembly condemned the Soviet attack while the Council voted to expel the USSR — the only member ever expelled, and the League’s last significant act. Moscow shrugged it off, insisting that it was not at war with Finland at all but was helping the “Finnish Democratic Republic”. In Britain and France, where sympathy for “brave little Finland” ran high, plans to send help began to take shape — with one eye on the Swedish iron ore that fed German industry.",
              tr: "Finlandiya Milletler Cemiyeti’ne başvurdu; 14 Aralık’ta Genel Kurul Sovyet saldırısını kınarken Konsey de SSCB’nin ihracına karar verdi. Sovyetler Birliği Cemiyet’ten ihraç edilen tek üye oldu; bu karar Cemiyet’in kayda değer son icraatıydı. Moskova kararı umursamadı; Finlandiya ile savaşmadığını, yalnızca “Finlandiya Demokratik Cumhuriyeti”ne yardım ettiğini iddia ediyordu. “Cesur küçük Finlandiya”ya sempatinin çok yüksek olduğu İngiltere ve Fransa’da ise yardım gönderme planları şekillenmeye başladı; bir gözleri de Alman sanayisini besleyen İsveç demir cevherindeydi."
            }
          },
          {
            d: "18",
            tags: ["air", "sci"],
            h: { en: "The Battle of the Heligoland Bight: daylight bombing fails", tr: "Helgoland Körfezi Hava Muharebesi: Gündüz bombardımanı iflas ediyor" },
            x: {
              en: "Twenty-four Wellington bombers set out in clear winter weather to attack German warships near Wilhelmshaven, trusting that tight formations and gun turrets would protect them without a fighter escort. Detected by an experimental German Freya radar, they were intercepted by Messerschmitt fighters; of the 22 that reached the target area, 12 were shot down and several more crashed or were written off on their return. Bomber Command drew a fateful conclusion: its bombers would henceforth fly mainly by night — which, with the navigation aids of the day, made it almost impossible to hit specific targets.",
              tr: "Yirmi dört Wellington bombardıman uçağı, sıkı düzenin ve taret silahlarının onları avcı refakati olmadan da koruyacağına güvenerek, açık bir kış gününde Wilhelmshaven yakınlarındaki Alman savaş gemilerine saldırmak üzere havalandı. Deneme aşamasındaki bir Alman Freya radarının tespit ettiği uçaklar Messerschmitt avcılarının saldırısına uğradı; hedef bölgesine ulaşan 22 uçaktan 12’si düşürüldü, birkaçı da dönüşte düştü ya da hurdaya çıktı. Bombardıman Komutanlığı kaderini belirleyecek bir sonuç çıkardı: uçakları bundan sonra ağırlıkla geceleri uçacaktı; bu da dönemin seyir araçlarıyla belirli hedefleri vurmayı neredeyse imkânsız kılıyordu."
            }
          },
          {
            d: "27",
            tags: ["tr", "home"],
            h: { en: "The Erzincan earthquake", tr: "Erzincan depremi" },
            x: {
              en: "Shortly before 2 a.m. on a freezing winter night, an earthquake of magnitude 7.8 struck eastern Anatolia, levelling the city of Erzincan and hundreds of villages along the North Anatolian Fault. Nearly 33,000 people died — one of the deadliest earthquakes in the history of the Republic — and tens of thousands were left homeless in temperatures far below zero, with snow blocking roads and railways. President İsmet İnönü travelled to the stricken region, and aid arrived from across the country and from abroad; for a Türkiye already straining to arm itself, the disaster was a heavy additional burden.",
              tr: "Dondurucu bir kış gecesinde, saat 2’ye doğru, 7,8 büyüklüğündeki bir deprem Doğu Anadolu’yu sarstı; Kuzey Anadolu Fayı boyunca Erzincan şehrini ve yüzlerce köyü yerle bir etti. 33.000’e yakın insan öldü; Cumhuriyet tarihinin en ölümcül depremlerinden biriydi bu. On binlerce kişi, yolları ve demiryollarını kapatan karın ortasında, sıfırın çok altındaki soğukta evsiz kaldı. Cumhurbaşkanı İsmet İnönü felaket bölgesine gitti; yardımlar yurdun dört bir yanından ve yurt dışından geldi. Silahlanmak için zaten zorlanan Türkiye için felaket ağır bir ek yük oldu."
            }
          }
        ]
      }
    ]
  });
})();
