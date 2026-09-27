/* The Second World War, month by month — 1941 (DATA-B). ES5, IIFE, loads in any order. */
(function () {
  var W = window.WW2 = window.WW2 || {};
  W.years = W.years || [];
  W.years.push({
    y: 1941,
    title: { en: "The War Becomes a World War", tr: "Savaş Dünya Savaşına Dönüşüyor" },
    intro: {
      en: "In 1941 the war burst out of Europe. Britain, alone at the start of the year, gained two giant partners when Hitler invaded the Soviet Union in June and Japan attacked the United States in December. Behind the German lines in the east, the murder of Europe’s Jews became systematic, first with bullets and then with gas. Türkiye, squeezed between the warring blocs, kept its alliance with Britain, signed a treaty of friendship with Germany and stayed out of the fighting.",
      tr: "1941’de savaş Avrupa’nın sınırlarını aştı. Yılın başında yalnız kalan İngiltere, haziranda Hitler’in Sovyetler Birliği’ne, aralıkta da Japonya’nın Amerika Birleşik Devletleri’ne saldırmasıyla iki dev ortak kazandı. Doğuda Alman cephesinin gerisinde Avrupa Yahudilerinin katli önce kurşunla, sonra gazla sistemli bir hâl aldı. Savaşan iki blok arasında sıkışan Türkiye, İngiltere ile ittifakını korurken Almanya ile bir dostluk antlaşması imzaladı ve savaşın dışında kalmayı başardı."
    },
    months: [
      {
        m: 1,
        title: { en: "Desert Victories, Four Freedoms", tr: "Çölde Zaferler, Dört Özgürlük" },
        intro: {
          en: "The year opened with British and Australian troops shattering Italy’s army in Libya, while in Washington Roosevelt set out the ideals he believed the democracies were defending. In the Mediterranean the Luftwaffe arrived to rescue its failing ally. In Romania, Germany’s new partner, a failed uprising turned into a pogrom.",
          tr: "Yıl, İngiliz ve Avustralyalı birliklerin Libya’da İtalyan ordusunu dağıtmasıyla açıldı; Washington’da ise Roosevelt demokrasilerin hangi idealleri savunduğunu ilan etti. Akdeniz’de Luftwaffe, bocalayan müttefikini kurtarmak için sahneye çıktı. Almanya’nın yeni ortağı Romanya’da başarısız bir ayaklanma bir Yahudi katliamına dönüştü."
        },
        why: {
          en: "January 1941 showed both the weakness of Mussolini’s war and the reach of Hitler’s, because every Italian collapse drew German forces further south. The Four Freedoms speech and the Lend-Lease bill bound the United States ever more tightly to Britain’s survival, nearly a year before America entered the war.",
          tr: "Ocak 1941, hem Mussolini’nin savaşının zayıflığını hem de Hitler’in erişimini gösterdi; çünkü her İtalyan çöküşü Alman kuvvetlerini daha güneye çekiyordu. Dört Özgürlük konuşması ve Ödünç Verme ve Kiralama (Lend-Lease) yasa tasarısı, Amerika savaşa girmeden neredeyse bir yıl önce ABD’yi İngiltere’nin ayakta kalmasına giderek daha sıkı bağladı."
        },
        events: [
          {
            d: "1–31",
            h: { en: "Türkiye on a war footing", tr: "Savaş düzeninde bir Türkiye" },
            x: {
              en: "Though at peace, Türkiye lived as if at war. A large army stood mobilised, and the National Protection Law of January 1940 let the government fix prices, requisition goods and impose compulsory labour, most harshly in the Zonguldak coal mines. As German divisions gathered in Romania, the government of the National Chief, İsmet İnönü, strengthened the defences of Thrace and Istanbul and made it plain that Türkiye would fight only if attacked.",
              tr: "Barış içinde olsa da Türkiye savaştaymış gibi yaşıyordu. Büyük bir ordu silah altındaydı; Ocak 1940’ta çıkarılan Millî Korunma Kanunu hükümete fiyatları belirleme, mallara el koyma ve zorunlu çalışma getirme yetkisi veriyordu ve bunun en ağır yüzü Zonguldak kömür ocaklarında görülüyordu. Romanya’da Alman tümenleri toplanırken Millî Şef İsmet İnönü’nün hükümeti Trakya ile İstanbul’un savunmasını güçlendirdi ve Türkiye’nin ancak saldırıya uğrarsa savaşacağını açıkça belli etti."
            },
            tags: ["tr", "home"]
          },
          {
            d: "3",
            h: { en: "America orders the Liberty ships", tr: "Amerika Liberty gemilerini sipariş ediyor" },
            x: {
              en: "Roosevelt announced an emergency programme to build 200 standard cargo ships, simple enough to be assembled by workers who had never built a ship before. Dismissed at first as ugly ducklings, the Liberty ships were turned out in their thousands, 2,710 of them by 1945, and carried much of the Allied war across the oceans.",
              tr: "Roosevelt, daha önce hiç gemi yapmamış işçilerin bile birleştirebileceği kadar basit 200 standart yük gemisinin inşası için acil bir program açıkladı. Başta çirkin ördek yavrusu diye küçümsenen Liberty gemilerinden 1945’e kadar 2.710 tane üretildi; bu gemiler Müttefiklerin savaşının büyük bölümünü okyanusların öte yakasına taşıdı."
            },
            tags: ["sci", "sea"]
          },
          {
            d: "3–22",
            h: { en: "Bardia and Tobruk fall", tr: "Bardia ve Tobruk düşüyor" },
            x: {
              en: "On 3 January the 6th Australian Division, in its first battle of the war, stormed the Italian fortress of Bardia with British tanks in support, and within three days some 36,000–40,000 Italians had surrendered. On 22 January the Australians took the port of Tobruk and about 25,000 more prisoners. Operation Compass, launched in December with only some 36,000 men, had now captured more than 100,000 Italian soldiers.",
              tr: "3 Ocak’ta savaştaki ilk muharebesine giren 6. Avustralya Tümeni, İngiliz tanklarının desteğiyle İtalyanların Bardia kalesine saldırdı; üç gün içinde 36.000–40.000 kadar İtalyan askeri teslim oldu. 22 Ocak’ta Avustralyalılar Tobruk limanını aldı ve yaklaşık 25.000 esir daha yakaladı. Aralıkta yalnızca 36.000 kadar askerle başlatılan Compass Harekâtı, o güne dek 100.000’i aşkın İtalyan askerini esir almıştı."
            },
            tags: ["med"]
          },
          {
            d: "6",
            h: { en: "Roosevelt’s Four Freedoms", tr: "Roosevelt’in Dört Özgürlüğü" },
            x: {
              en: "In his annual message to Congress, President Franklin D. Roosevelt described a future world founded upon four essential human freedoms, “freedom of speech and expression… freedom of every person to worship God in his own way… freedom from want… freedom from fear”. Four days later the Lend-Lease bill went to Congress, proposing that America lend or lease war material to Britain instead of demanding cash. The speech turned aid to Britain from a matter of self-interest into one of principle.",
              tr: "Başkan Franklin D. Roosevelt, Kongre’ye sunduğu yıllık mesajında dört temel insan özgürlüğüne dayanan bir gelecek tasavvur etti, yani “konuşma ve ifade özgürlüğü… herkesin Tanrı’ya kendi yolunca ibadet etme özgürlüğü… yoksunluktan kurtulma özgürlüğü… korkudan kurtulma özgürlüğü”. Dört gün sonra Ödünç Verme ve Kiralama (Lend-Lease) yasa tasarısı Kongre’ye geldi; Amerika savaş malzemesini İngiltere’ye peşin para istemeden ödünç verecek ya da kiralayacaktı. Konuşma, İngiltere’ye yardımı bir çıkar hesabından çıkarıp bir ilke meselesine dönüştürdü."
            },
            tags: ["dip", "home"]
          },
          {
            d: "6–14",
            h: { en: "Chinese against Chinese in Anhui", tr: "Anhui’de Çinliler Çinlilere karşı" },
            x: {
              en: "In southern Anhui, Nationalist troops surrounded the headquarters column of the Communist New Fourth Army, some 9,000 people, as it moved north on Chiang Kai-shek’s orders. After a week of fighting most were killed, scattered or captured, the commander Ye Ting was taken prisoner, and on 17 January Chiang declared the army dissolved. The incident ended real cooperation between Nationalists and Communists against Japan, although open civil war was put off until after Japan’s defeat.",
              tr: "Anhui’nin güneyinde Milliyetçi birlikler, Çan Kay-şek’in emriyle kuzeye çekilen Komünist Yeni Dördüncü Ordu’nun yaklaşık 9.000 kişilik karargâh kolunu kuşattı. Bir haftalık çarpışmada bunların çoğu öldürüldü, dağıtıldı ya da esir alındı; komutan Ye Ting tutsak düştü ve Çan 17 Ocak’ta ordunun lağvedildiğini ilan etti. Olay, Japonya’ya karşı Milliyetçilerle Komünistler arasındaki gerçek iş birliğini sona erdirdi; yine de açık iç savaş Japonya’nın yenilgisinin sonrasına ertelendi."
            },
            tags: ["asia"]
          },
          {
            d: "10",
            h: { en: "Stukas strike the Illustrious", tr: "Stuka’lar Illustrious’u vuruyor" },
            x: {
              en: "Escorting convoys bound for Malta and Greece, the aircraft carrier HMS Illustrious was hit by six heavy bombs from German dive-bombers of Fliegerkorps X, newly arrived in Sicily. She stayed afloat and limped into Malta, where the bombers hunted her for days; 126 of her crew were killed. The attack announced that the Luftwaffe had come south to save Italy’s war in the Mediterranean.",
              tr: "Malta ve Yunanistan’a giden konvoylara eşlik eden HMS Illustrious uçak gemisi, Sicilya’ya yeni gelen X. Hava Kolordusu’nun (Fliegerkorps X) Alman pike bombardıman uçaklarınca altı ağır bombayla vuruldu. Gemi batmadı, güçlükle Malta’ya sığındı; bombardıman uçakları günlerce peşini bırakmadı ve mürettebattan 126 kişi öldü. Saldırı, Luftwaffe’nin İtalya’nın Akdeniz’deki savaşını kurtarmak için güneye indiğini ilan ediyordu."
            },
            tags: ["sea", "med", "air"]
          },
          {
            d: "16–17",
            h: { en: "Bose slips out of Calcutta", tr: "Bose Kalküta’dan kaçıyor" },
            x: {
              en: "Under house arrest in Calcutta, the Indian nationalist leader Subhas Chandra Bose escaped in disguise on the night of 16–17 January. Travelling through Afghanistan and the Soviet Union, he reached Berlin in April, hoping to win German help in freeing India from British rule. Hitler gave him little, but Bose would later lead the Japanese-backed Indian National Army.",
              tr: "Kalküta’da ev hapsinde tutulan Hint milliyetçi lider Subhas Chandra Bose, 16’yı 17 Ocak’a bağlayan gece kılık değiştirerek kaçtı. Afganistan ve Sovyetler Birliği üzerinden yol alarak nisanda Berlin’e ulaştı; Hindistan’ı İngiliz yönetiminden kurtarmak için Alman desteği umuyordu. Hitler ona pek az şey verdi, ama Bose ileride Japon destekli Hindistan Millî Ordusu’nun başına geçecekti."
            },
            tags: ["asia", "dip"]
          },
          {
            d: "21–23",
            h: { en: "Pogrom in Bucharest", tr: "Bükreş’te pogrom" },
            x: {
              en: "When the fascist Iron Guard rose against General Ion Antonescu, its partner in government, its legionnaire gangs turned on the Jews of Bucharest. About 125 Jews were murdered, some of them in the city’s slaughterhouse, and synagogues, shops and homes were looted and set on fire. Antonescu crushed the revolt with Hitler’s approval and went on to rule Romania as a military dictator allied to Germany.",
              tr: "Faşist Demir Muhafız örgütü hükümetteki ortağı General Ion Antonescu’ya karşı ayaklandığında, lejyoner çeteleri Bükreş Yahudilerine saldırdı. Yaklaşık 125 Yahudi öldürüldü, bazıları şehrin mezbahasında; sinagoglar, dükkânlar ve evler yağmalanıp ateşe verildi. Antonescu, Hitler’in onayıyla ayaklanmayı bastırdı ve Romanya’yı Almanya’nın müttefiki bir askerî diktatör olarak yönetmeyi sürdürdü."
            },
            tags: ["hol"]
          }
        ]
      },
      {
        m: 2,
        title: { en: "Beda Fomm and a New Enemy", tr: "Beda Fomm ve Yeni Bir Düşman" },
        intro: {
          en: "Italy’s Tenth Army was destroyed at Beda Fomm, and for a moment the whole of Libya seemed open to the British. Then Hitler sent Erwin Rommel and the first German troops to Tripoli. In the Balkans, Türkiye and Bulgaria signed a pledge of non-aggression that cleared the way for German troops to enter Bulgaria.",
          tr: "İtalyan 10. Ordusu Beda Fomm’da yok edildi ve bir an için bütün Libya İngilizlere açık gibi göründü. Ardından Hitler, Erwin Rommel’i ve ilk Alman birliklerini Trablusgarp’a gönderdi. Balkanlarda Türkiye ile Bulgaristan’ın imzaladığı saldırmazlık bildirisi, Alman birliklerinin Bulgaristan’a girmesinin önünü açtı."
        },
        why: {
          en: "February 1941 was the high point of Britain’s lonely desert war, and the moment it began to slip away, as troops were drawn off for Greece and Rommel arrived. The Turkish–Bulgarian declaration showed how hard Ankara worked to keep the war away from its borders, even at the price of disappointing Britain.",
          tr: "Şubat 1941, İngiltere’nin çöldeki yalnız savaşının doruğuydu; ama birlikler Yunanistan’a kaydırılıp Rommel geldiğinde bu üstünlüğün elden kaymaya başladığı an da oldu. Türk-Bulgar bildirisi, Ankara’nın savaşı sınırlarından uzak tutmak için ne kadar uğraştığını, bunun için İngiltere’yi hayal kırıklığına uğratmayı bile göze aldığını gösterdi."
        },
        events: [
          {
            d: "3–4",
            h: { en: "Battleships loose in the Atlantic", tr: "Zırhlılar Atlas Okyanusu’na açılıyor" },
            x: {
              en: "The battleships Scharnhorst and Gneisenau slipped through the Denmark Strait, between Iceland and Greenland, into the open Atlantic. In eight weeks of raiding, Operation Berlin, they sank or captured 22 merchant ships before reaching Brest on 22 March. Together with the U-boats and long-range Focke-Wulf Condor bombers, they made early 1941 one of the most dangerous periods of the Battle of the Atlantic.",
              tr: "Scharnhorst ve Gneisenau zırhlıları, İzlanda ile Grönland arasındaki Danimarka Boğazı’ndan açık Atlas Okyanusu’na sızdı. Berlin Harekâtı adı verilen sekiz haftalık akınlarında 22 ticaret gemisini batırdılar ya da ele geçirdiler ve 22 Mart’ta Brest’e ulaştılar. Denizaltılar (U-botları) ve uzun menzilli Focke-Wulf Condor uçaklarıyla birlikte 1941’in ilk aylarını Atlantik Muharebesi’nin en tehlikeli dönemlerinden biri hâline getirdiler."
            },
            tags: ["sea"]
          },
          {
            d: "5–7",
            h: { en: "Beda Fomm", tr: "Beda Fomm" },
            x: {
              en: "Racing across the desert south of the Jebel Akhdar hills, a small British force cut off the retreating Italian Tenth Army at Beda Fomm, south of Benghazi. After two days of desperate attempts to break through, the Italians surrendered on 7 February. In two months Operation Compass had advanced about 800 km and taken some 130,000 prisoners and hundreds of tanks and guns, at a cost of fewer than 2,000 British and Commonwealth casualties.",
              tr: "Cebel-i Ahdar tepelerinin güneyinden çölü kat eden küçük bir İngiliz kuvveti, geri çekilen İtalyan 10. Ordusu’nun yolunu Bingazi’nin güneyindeki Beda Fomm’da kesti. İki gün süren umutsuz yarma denemelerinin ardından İtalyanlar 7 Şubat’ta teslim oldu. Compass Harekâtı iki ayda yaklaşık 800 kilometre ilerlemiş, 130.000 kadar esirle birlikte yüzlerce tank ve top ele geçirmişti; İngiliz ve Commonwealth kayıpları ise 2.000’in altında kalmıştı."
            },
            tags: ["med"]
          },
          {
            d: "8–9",
            h: { en: "“Give us the tools”", tr: "“Bize aletleri verin”" },
            x: {
              en: "On 8 February the House of Representatives passed the Lend-Lease bill by 260 votes to 165. The next evening Churchill, in a broadcast heard on both sides of the Atlantic, told Americans that Britain did not need their armies but their weapons, “Give us the tools, and we will finish the job.” The Senate went on debating for another month.",
              tr: "8 Şubat’ta Temsilciler Meclisi, Ödünç Verme ve Kiralama yasa tasarısını 165’e karşı 260 oyla kabul etti. Ertesi akşam Churchill, Atlantik’in iki yakasında dinlenen bir radyo konuşmasında Amerikalılara İngiltere’nin onların ordularına değil silahlarına ihtiyaç duyduğunu söyledi ve “Bize aletleri verin, işi biz bitiririz” diye seslendi. Senato’daki tartışma bir ay daha sürdü."
            },
            tags: ["dip", "home"]
          },
          {
            d: "12",
            h: { en: "Rommel lands at Tripoli", tr: "Rommel Trablusgarp’a geliyor" },
            x: {
              en: "Lieutenant-General Erwin Rommel landed at Tripoli, and two days later the first units of the German 5th Light Division followed him ashore. His orders were to block any further British advance, but he soon resolved to attack instead. Churchill, meanwhile, had halted the British at El Agheila and was preparing to send troops to Greece, leaving the desert front dangerously thin.",
              tr: "Korgeneral Erwin Rommel Trablusgarp’a indi; iki gün sonra Alman 5. Hafif Tümeni’nin ilk birlikleri onu izleyerek karaya çıktı. Aldığı emir İngilizlerin daha fazla ilerlemesini önlemekti, ama çok geçmeden saldırmaya karar verdi. Bu arada Churchill İngiliz ilerleyişini El Agheila’da durdurmuş, Yunanistan’a asker göndermeye hazırlanıyordu; çöl cephesi tehlikeli biçimde incelmişti."
            },
            tags: ["med"]
          },
          {
            d: "17",
            h: { en: "Türkiye and Bulgaria pledge non-aggression", tr: "Türkiye ile Bulgaristan saldırmazlık sözü veriyor" },
            x: {
              en: "In Ankara, Türkiye and Bulgaria signed a declaration that they would not attack each other. For Sofia it removed the danger of a Turkish response when German troops crossed the Danube; for Ankara it promised to keep the war away from Thrace. Britain, which had hoped Türkiye would stand beside Greece, saw it as a blow, and within two weeks Bulgaria had joined the Axis.",
              tr: "Ankara’da Türkiye ile Bulgaristan birbirlerine saldırmayacaklarını bildiren bir deklarasyon imzaladı. Sofya açısından bu, Alman birlikleri Tuna’yı geçtiğinde Türkiye’nin karşılık vermesi tehlikesini ortadan kaldırıyordu; Ankara açısından ise savaşı Trakya’dan uzak tutma umudu demekti. Türkiye’nin Yunanistan’ın yanında durmasını uman İngiltere bunu bir darbe saydı; iki hafta geçmeden Bulgaristan Mihver’e katıldı."
            },
            tags: ["tr", "dip"]
          },
          {
            d: "22–25",
            h: { en: "The February Strike in Amsterdam", tr: "Amsterdam’da Şubat Grevi" },
            x: {
              en: "After street clashes in Amsterdam’s old Jewish quarter, German police seized 425 Jewish men in raids on 22–23 February and deported them, first to Buchenwald and then to Mauthausen, where almost all of them died. On 25 February tens of thousands of Amsterdam workers, called out by the underground Communist party, stopped the trams, shipyards and offices in protest. The strike was crushed within two days, but it remains the only mass strike against the persecution of the Jews anywhere in occupied Europe.",
              tr: "Amsterdam’ın eski Yahudi mahallesindeki sokak çatışmalarının ardından Alman polisi 22–23 Şubat baskınlarında 425 Yahudi erkeği yakaladı ve önce Buchenwald’a, sonra Mauthausen’e sürdü; bunların neredeyse tamamı orada öldü. 25 Şubat’ta yeraltındaki Komünist Parti’nin çağrısıyla on binlerce Amsterdamlı işçi tramvayları, tersaneleri ve büroları durdurarak protesto etti. Grev iki gün içinde ezildi; ama işgal altındaki Avrupa’da Yahudilere yönelik zulme karşı yapılmış tek kitlesel grev olarak tarihe geçti."
            },
            tags: ["hol", "west"]
          },
          {
            d: "23",
            h: { en: "A new element at Berkeley", tr: "Berkeley’de yeni bir element" },
            x: {
              en: "At the University of California, Berkeley, the chemist Glenn Seaborg and his colleagues identified a new, man-made element, number 94, soon named plutonium. The discovery was kept secret. Within two years it would stand at the heart of the American atomic bomb project.",
              tr: "Kaliforniya Üniversitesi’nde (Berkeley) kimyager Glenn Seaborg ve çalışma arkadaşları insan eliyle üretilmiş yeni bir element saptadı; 94 numaralı bu elemente kısa süre sonra plütonyum adı verildi. Buluş gizli tutuldu. İki yıl içinde Amerikan atom bombası projesinin merkezinde yer alacaktı."
            },
            tags: ["sci"]
          },
          {
            d: "26–28",
            h: { en: "Eden and Dill in Ankara", tr: "Eden ve Dill Ankara’da" },
            x: {
              en: "Foreign Secretary Anthony Eden and General Sir John Dill, Chief of the Imperial General Staff, came to Ankara to draw Türkiye into a Balkan front with Britain and Greece. The Turks replied that their army lacked modern aircraft, tanks and anti-tank guns, and that Türkiye would fight only if it were attacked itself. Eden left without a commitment, and Britain went ahead with its promise of an expeditionary force for Greece.",
              tr: "Dışişleri Bakanı Anthony Eden ile İmparatorluk Genelkurmay Başkanı General Sir John Dill, Türkiye’yi İngiltere ve Yunanistan’la birlikte bir Balkan cephesine çekmek için Ankara’ya geldi. Türk tarafı, ordunun modern uçaktan, tanktan ve tanksavar topundan yoksun olduğunu ve Türkiye’nin ancak kendisi saldırıya uğrarsa savaşacağını söyledi. Eden bir taahhüt alamadan ayrıldı; İngiltere ise Yunanistan’a sefer kuvveti gönderme sözünü yerine getirmeye koyuldu."
            },
            tags: ["tr", "dip"]
          }
        ]
      },
      {
        m: 3,
        title: { en: "Lend-Lease and the Balkan Knot", tr: "Lend-Lease ve Balkan Düğümü" },
        intro: {
          en: "America became the arsenal of the democracies in law as well as in words when Roosevelt signed Lend-Lease. In the Balkans the knot tightened, as Bulgaria joined the Axis, Hitler wrote to İnönü, and Yugoslavia signed with Hitler only to overthrow its own government two days later. At sea the Royal Navy won at Matapan and the U-boats lost their most famous captains.",
          tr: "Roosevelt’in Ödünç Verme ve Kiralama (Lend-Lease) Yasası’nı imzalamasıyla Amerika, demokrasilerin cephaneliği olduğunu yalnız sözle değil yasayla da ilan etti. Balkanlarda düğüm sıkılaştı; Bulgaristan Mihver’e katıldı, Hitler İnönü’ye mektup yazdı, Yugoslavya ise Hitler’le anlaşma imzaladıktan iki gün sonra kendi hükümetini devirdi. Denizde Kraliyet Donanması Matapan’da kazandı, denizaltılar da en ünlü komutanlarını yitirdi."
        },
        why: {
          en: "Lend-Lease ended America’s pretence of even-handedness and would pour about 50 billion dollars of supplies into the Allied war. The Belgrade coup provoked Hitler into a Balkan campaign that brought German armies to the Turkish border; it was long blamed for delaying the invasion of the Soviet Union, though most historians now doubt that it mattered much.",
          tr: "Lend-Lease, Amerika’nın tarafsızlık görüntüsüne son verdi ve Müttefiklerin savaşına yaklaşık 50 milyar dolarlık malzeme akıttı. Belgrad darbesi, Hitler’i Alman ordularını Türkiye sınırına getirecek bir Balkan seferine kışkırttı; bu seferin Sovyetler Birliği’nin işgalini geciktirdiği uzun süre ileri sürüldü, ama bugün çoğu tarihçi bunun pek önemli olmadığını düşünüyor."
        },
        events: [
          {
            d: "1",
            h: { en: "Himmler orders Auschwitz enlarged", tr: "Himmler Auschwitz’in büyütülmesini emrediyor" },
            x: {
              en: "On his first visit to Auschwitz, Heinrich Himmler ordered the camp expanded to hold 30,000 prisoners, a second camp for 100,000 prisoners of war to be built at nearby Birkenau, and prisoners to be supplied as labour for a new synthetic rubber and fuel plant of the chemical giant IG Farben. What was still a brutal concentration camp, mainly for Poles, was being turned into a vast complex. Birkenau would become the largest killing centre of the Holocaust.",
              tr: "Heinrich Himmler, Auschwitz’e yaptığı ilk ziyarette kampın 30.000 tutukluyu alacak biçimde genişletilmesini, yakındaki Birkenau’da 100.000 savaş esiri için ikinci bir kamp kurulmasını ve kimya devi IG Farben’in yeni sentetik kauçuk ve yakıt fabrikasına tutuklulardan iş gücü sağlanmasını emretti. O güne dek ağırlıkla Polonyalıların tutulduğu acımasız bir toplama kampı olan Auschwitz, devasa bir komplekse dönüştürülüyordu. Birkenau, Holokost’un en büyük öldürme merkezi olacaktı."
            },
            tags: ["hol", "sci"]
          },
          {
            d: "1–12",
            h: { en: "Bulgaria joins the Axis; Hitler writes to İnönü", tr: "Bulgaristan Mihver’de; Hitler İnönü’ye yazıyor" },
            x: {
              en: "On 1 March Bulgaria signed the Tripartite Pact, and the next day German troops crossed the Danube from Romania, bringing the Wehrmacht to the edge of Turkish Thrace. In the first days of March Ambassador Franz von Papen handed İnönü a personal letter from Hitler, dated 28 February, promising that German troops would keep away from the Turkish frontier as long as Ankara did nothing against Germany. İnönü replied on 12 March with a matching assurance, while making it clear that Türkiye would defend itself against any attack.",
              tr: "1 Mart’ta Bulgaristan Üçlü Pakt’ı imzaladı; ertesi gün Alman birlikleri Romanya’dan Tuna’yı geçti ve Wehrmacht Türk Trakyası’nın eşiğine dayandı. Mart’ın ilk günlerinde Büyükelçi Franz von Papen, İnönü’ye Hitler’in 28 Şubat tarihli özel bir mektubunu verdi; Hitler, Ankara Almanya’ya karşı bir adım atmadıkça Alman birliklerinin Türk sınırından uzak duracağına söz veriyordu. İnönü 12 Mart’ta benzer bir güvenceyle karşılık verdi, ama Türkiye’nin her saldırıya karşı kendini savunacağını da açıkça belirtti."
            },
            tags: ["tr", "dip"]
          },
          {
            d: "7–17",
            h: { en: "The U-boat aces fall", tr: "Denizaltı asları düşüyor" },
            x: {
              en: "In ten days the U-boat arm lost its three most famous commanders. Günther Prien, who had sunk the Royal Oak at Scapa Flow, vanished with U-47 around 7 March; on 17 March, in a convoy battle south of Iceland, Joachim Schepke was killed when a destroyer rammed U-100, and Otto Kretschmer, the highest-scoring U-boat captain of the war, was captured with most of the crew of U-99. British escorts, with better tactics and the first ship-borne radar, were learning to strike back.",
              tr: "On gün içinde denizaltı filosu en ünlü üç komutanını yitirdi. Scapa Flow’da Royal Oak’u batıran Günther Prien, 7 Mart sıralarında U-47’yle birlikte kayboldu; 17 Mart’ta İzlanda’nın güneyindeki bir konvoy muharebesinde bir muhrip U-100’e bindirdi ve Joachim Schepke öldü, savaşın en çok gemi batıran denizaltı komutanı Otto Kretschmer ise U-99’un mürettebatının çoğuyla birlikte esir düştü. Daha iyi taktiklerle ve ilk gemi radarlarıyla donanan İngiliz refakat gemileri karşılık vermeyi öğreniyordu."
            },
            tags: ["sea"]
          },
          {
            d: "11",
            h: { en: "Lend-Lease becomes law", tr: "Lend-Lease yasalaşıyor" },
            x: {
              en: "Roosevelt signed the Lend-Lease Act, which allowed him to sell, transfer, lend or lease war material to any country whose defence he judged vital to the United States. Britain, whose dollar reserves were almost exhausted, no longer had to pay cash. By 1945 about 50 billion dollars of aircraft, tanks, trucks, food and fuel would flow to the Allies, some three-fifths of it to the British Empire and more than a fifth to the Soviet Union.",
              tr: "Roosevelt, savunmasını ABD için hayati saydığı her ülkeye savaş malzemesi satma, devretme, ödünç verme ya da kiralama yetkisi veren Ödünç Verme ve Kiralama (Lend-Lease) Yasası’nı imzaladı. Dolar rezervleri neredeyse tükenmiş olan İngiltere artık peşin ödemek zorunda değildi. 1945’e kadar Müttefiklere yaklaşık 50 milyar dolarlık uçak, tank, kamyon, gıda ve yakıt akacak; bunun beşte üçü kadarı İngiliz İmparatorluğu’na, beşte birinden fazlası Sovyetler Birliği’ne gidecekti."
            },
            tags: ["dip", "sci"]
          },
          {
            d: "13–14",
            h: { en: "The Clydebank Blitz", tr: "Clydebank bombardımanı" },
            x: {
              en: "On two moonlit nights German bombers struck the shipbuilding town of Clydebank, near Glasgow. At least 528 people were killed, some 35,000 were made homeless, and of about 12,000 houses only seven were left undamaged. The Blitz went on across Britain, from Plymouth to Belfast, until the Luftwaffe began moving east in May.",
              tr: "Mehtaplı iki gece boyunca Alman bombardıman uçakları Glasgow yakınlarındaki gemi yapım kasabası Clydebank’i vurdu. En az 528 kişi öldü, 35.000 kadar kişi evsiz kaldı; yaklaşık 12.000 evden yalnızca yedisi hasarsız kurtuldu. Blitz, Plymouth’tan Belfast’a kadar İngiltere’nin dört bir yanında, Luftwaffe mayısta doğuya kaymaya başlayana dek sürdü."
            },
            tags: ["home", "air"]
          },
          {
            d: "25–27",
            h: { en: "Yugoslavia says yes, then no", tr: "Yugoslavya önce evet, sonra hayır diyor" },
            x: {
              en: "On 25 March Prince Paul’s government signed the Tripartite Pact in Vienna. Two days later officers led by General Dušan Simović overthrew the regency and put the 17-year-old King Peter II on the throne, while crowds in Belgrade chanted “Better war than the pact” and cheered Britain. Hitler, enraged, ordered that same day that Yugoslavia be destroyed as a state.",
              tr: "25 Mart’ta Prens Pavle’nin hükümeti Viyana’da Üçlü Pakt’ı imzaladı. İki gün sonra General Dušan Simović’in önderliğindeki subaylar naipliği devirip 17 yaşındaki Kral II. Petar’ı tahta çıkardı; Belgrad’da kalabalıklar “Pakttansa savaş daha iyi” diye haykırıyor, İngiltere’yi alkışlıyordu. Öfkeden deliye dönen Hitler, aynı gün Yugoslavya’nın bir devlet olarak ortadan kaldırılmasını emretti."
            },
            tags: ["dip"]
          },
          {
            d: "28",
            h: { en: "Night battle off Cape Matapan", tr: "Matapan Burnu açıklarında gece muharebesi" },
            x: {
              en: "Alerted by British codebreakers, Admiral Andrew Cunningham’s Mediterranean Fleet caught the Italian navy south of Greece. After torpedo aircraft crippled the heavy cruiser Pola, Cunningham’s battleships found her and her sister ships Zara and Fiume in the dark and destroyed them at close range, together with two destroyers. Some 2,300 Italian sailors died, and the Italian fleet never again seriously challenged the Royal Navy in the eastern Mediterranean.",
              tr: "İngiliz şifre çözücülerinin uyarısıyla Amiral Andrew Cunningham’ın Akdeniz Filosu, İtalyan donanmasını Yunanistan’ın güneyinde yakaladı. Torpil uçakları ağır kruvazör Pola’yı hareketsiz bıraktıktan sonra Cunningham’ın zırhlıları karanlıkta onu ve kardeş gemileri Zara ile Fiume’yi buldu ve iki muhriple birlikte yakın mesafeden yok etti. 2.300 kadar İtalyan denizci öldü; İtalyan filosu bir daha Doğu Akdeniz’de Kraliyet Donanması’na ciddi biçimde meydan okuyamadı."
            },
            tags: ["sea", "med"]
          },
          {
            d: "30",
            h: { en: "Hitler briefs his generals", tr: "Hitler generallerine talimat veriyor" },
            x: {
              en: "In the Reich Chancellery Hitler told some 200–250 senior officers that the coming war against the Soviet Union would be a clash of two world-views, a war of annihilation in which the usual laws of war would not apply, and that Communist commissars were to be killed rather than taken prisoner. Few of the generals objected. In the same weeks the army agreed that SS task forces, the Einsatzgruppen, would operate freely behind the front, and the words soon became written orders.",
              tr: "Hitler, Reich Şansölyeliği’nde 200–250 kadar üst düzey subaya Sovyetler Birliği’ne karşı açılacak savaşın iki dünya görüşünün çatışması, olağan savaş hukukunun geçerli olmayacağı bir imha savaşı olacağını, Komünist komiserlerin esir alınmayıp öldürüleceğini söyledi. Generallerin pek azı itiraz etti. Aynı haftalarda ordu, Einsatzgruppen adlı SS görev birliklerinin cephe gerisinde serbestçe çalışmasını kabul etti ve bu sözler kısa sürede yazılı emirlere dönüştü."
            },
            tags: ["east", "hol"]
          }
        ]
      },
      {
        m: 4,
        title: { en: "The Balkans Overrun", tr: "Balkanlar Çiğneniyor" },
        intro: {
          en: "Germany struck Yugoslavia and Greece on the same morning and conquered both in three weeks, while Rommel swept the British out of Cyrenaica and laid siege to Tobruk. In Baghdad a pro-Axis coup threatened Britain’s oil and air routes. Japan and the Soviet Union, meanwhile, signed a pact that let each of them look elsewhere.",
          tr: "Almanya aynı sabah Yugoslavya’ya ve Yunanistan’a saldırdı ve üç haftada ikisini de ele geçirdi; Rommel ise İngilizleri Sirenayka’dan süpürüp Tobruk’u kuşattı. Bağdat’ta Mihver yanlısı bir darbe İngiltere’nin petrolünü ve hava yollarını tehdit etti. Bu arada Japonya ile Sovyetler Birliği, her birinin gözünü başka yöne çevirmesine imkân veren bir pakt imzaladı."
        },
        why: {
          en: "April 1941 brought German power to the Aegean and to Türkiye’s doorstep, and broke Yugoslavia into pieces, unleashing a savage civil and ethnic war there. The siege of Tobruk and the Soviet–Japanese pact shaped the rest of the year, the one in the desert and the other in the Pacific.",
          tr: "Nisan 1941, Alman gücünü Ege’ye ve Türkiye’nin kapısına getirdi; Yugoslavya’yı parçalara ayırarak orada vahşi bir iç ve etnik savaşın fitilini ateşledi. Tobruk kuşatması ile Sovyet-Japon paktı, biri çölde öteki Pasifik’te, yılın geri kalanını biçimlendirdi."
        },
        events: [
          {
            d: "1–30",
            h: { en: "Germans on the Turkish border; the twenty classes", tr: "Almanlar Türk sınırında; yirmi kur’a ihtiyatlar" },
            x: {
              en: "With Salonika taken and the Aegean islands of Lemnos, Lesbos and Chios soon occupied, German troops stood on Türkiye’s Thracian border along the Meriç (Evros) and within sight of its Aegean coast. Fearing an attack, Ankara reinforced Thrace and called up reservists. In April and May non-Muslim men of twenty age classes, Armenians, Greeks and Jews among them, were drafted into unarmed labour battalions and sent to build roads in Anatolia, a discriminatory measure that lasted until July 1942.",
              tr: "Selanik’in düşmesi ve kısa süre sonra Limni, Midilli ve Sakız adalarının işgaliyle Alman birlikleri Meriç boyunca Türkiye’nin Trakya sınırına ve Ege kıyılarının karşısına dayandı. Bir saldırıdan çekinen Ankara Trakya’yı takviye etti ve yedekleri silah altına aldı. Nisan ve mayıs aylarında, aralarında Rum, Ermeni ve Yahudilerin bulunduğu yirmi yaş sınıfından gayrimüslim erkekler “yirmi kur’a ihtiyatlar” adıyla silahsız işçi taburlarına alınıp Anadolu’da yol yapımına gönderildi; bu ayrımcı uygulama Temmuz 1942’ye kadar sürdü."
            },
            tags: ["tr", "home"]
          },
          {
            d: "1",
            h: { en: "Coup in Baghdad", tr: "Bağdat’ta darbe" },
            x: {
              en: "Four army colonels known as the Golden Square put the nationalist politician Rashid Ali al-Gaylani in power in Baghdad, and the pro-British regent fled. The new government looked to Germany and Italy for help against Britain, whose air bases at Habbaniya and Basra and whose oil pipeline to Haifa were vital to the whole Middle East. Churchill ordered troops from India to land at Basra.",
              tr: "Altın Kare diye anılan dört albay, milliyetçi politikacı Reşid Ali el-Geylani’yi Bağdat’ta iktidara getirdi; İngiliz yanlısı naip kaçtı. Yeni hükümet İngiltere’ye karşı Almanya ve İtalya’dan yardım umuyordu; oysa İngiltere’nin Habbaniye ve Basra’daki hava üsleri ile Hayfa’ya uzanan petrol boru hattı bütün Orta Doğu için hayati önemdeydi. Churchill, Hindistan’dan gelen birliklerin Basra’ya çıkarılmasını emretti."
            },
            tags: ["med", "dip"]
          },
          {
            d: "3–11",
            h: { en: "Rommel strikes; Tobruk besieged", tr: "Rommel saldırıyor; Tobruk kuşatılıyor" },
            x: {
              en: "Attacking without waiting for orders, Rommel drove the thin British forces out of Cyrenaica in less than two weeks; Benghazi was abandoned on 3 April, and Generals Richard O’Connor and Philip Neame were captured in the confusion. The 9th Australian Division and other troops fell back into the port of Tobruk, which was surrounded from 11 April. Supplied by sea and defended by men who proudly adopted the German taunt of “rats”, Tobruk held out for eight months.",
              tr: "Emir beklemeden saldıran Rommel, zayıf İngiliz kuvvetlerini iki haftadan kısa sürede Sirenayka’dan çıkardı; Bingazi 3 Nisan’da terk edildi, generaller Richard O’Connor ile Philip Neame kargaşada esir düştü. 9. Avustralya Tümeni ve öteki birlikler Tobruk limanına çekildi; şehir 11 Nisan’dan itibaren kuşatıldı. Denizden ikmal edilen ve Almanların alaycı “fareler” lakabını gururla benimseyen askerlerce savunulan Tobruk sekiz ay dayandı."
            },
            tags: ["med"]
          },
          {
            d: "6",
            h: { en: "Yugoslavia crushed", tr: "Yugoslavya eziliyor" },
            x: {
              en: "At dawn Germany invaded Yugoslavia and Greece, and the Luftwaffe bombed Belgrade, which had been declared an open city, killing thousands of civilians. Attacked from several sides at once, and soon by Italian and Hungarian forces as well, the Yugoslav army fell apart and capitulated on 17 April. The country was carved up among Germany, Italy, Hungary and Bulgaria.",
              tr: "Şafak vakti Almanya Yugoslavya’yı ve Yunanistan’ı işgale başladı; Luftwaffe açık şehir ilan edilmiş Belgrad’ı bombalayarak binlerce sivili öldürdü. Aynı anda birçok yönden, kısa süre sonra İtalyan ve Macar kuvvetlerinin de saldırısına uğrayan Yugoslav ordusu dağıldı ve 17 Nisan’da teslim oldu. Ülke Almanya, İtalya, Macaristan ve Bulgaristan arasında paylaşıldı."
            },
            tags: ["med", "air"]
          },
          {
            d: "6–27",
            h: { en: "Greece falls", tr: "Yunanistan düşüyor" },
            x: {
              en: "German armour outflanked the Metaxas Line by way of Yugoslavia and took Salonika on 9 April, cutting off the Greek forces in Thrace. The Greek army in Epirus, which had held the Italians all winter, surrendered on 20 April, and between 24 and 30 April the Royal Navy evacuated some 50,000 British, Australian and New Zealand troops from beaches and small ports under air attack. On 27 April German troops entered Athens and raised their flag over the Acropolis.",
              tr: "Alman zırhlı birlikleri Metaksas Hattı’nı Yugoslavya üzerinden dolandı ve 9 Nisan’da Selanik’i alarak Trakya’daki Yunan kuvvetlerinin arkasını kesti. Bütün kış İtalyanlara geçit vermeyen Epir’deki Yunan ordusu 20 Nisan’da teslim oldu; 24–30 Nisan arasında Kraliyet Donanması, hava saldırıları altında plajlardan ve küçük limanlardan 50.000 kadar İngiliz, Avustralyalı ve Yeni Zelandalı askeri tahliye etti. 27 Nisan’da Alman birlikleri Atina’ya girdi ve bayraklarını Akropolis’e çekti."
            },
            tags: ["med", "sea"]
          },
          {
            d: "10",
            h: { en: "The Ustaša state", tr: "Ustaşa devleti" },
            x: {
              en: "In Zagreb the fascist Ustaša movement proclaimed an Independent State of Croatia under Ante Pavelić, which also swallowed Bosnia and Herzegovina. Within weeks it issued race laws against Jews and Roma and began a campaign of mass murder against Serbs, Jews and Roma. In the Jasenovac camp complex, opened in August, some 80,000–100,000 people would be killed.",
              tr: "Zagreb’de faşist Ustaşa hareketi, Ante Pavelić yönetiminde, Bosna-Hersek’i de yutan Bağımsız Hırvatistan Devleti’ni ilan etti. Birkaç hafta içinde Yahudilere ve Romanlara karşı ırk yasaları çıkardı ve Sırplara, Yahudilere ve Romanlara yönelik bir toplu katliam kampanyası başlattı. Ağustosta açılan Jasenovac kamp kompleksinde 80.000–100.000 kadar insan öldürülecekti."
            },
            tags: ["hol", "med"]
          },
          {
            d: "13",
            h: { en: "Moscow and Tokyo shake hands", tr: "Moskova ile Tokyo el sıkışıyor" },
            x: {
              en: "On his way home from Berlin and Rome, Japan’s foreign minister Yōsuke Matsuoka signed a five-year neutrality pact with the Soviet Union in Moscow, and Stalin came to the railway station in person to see him off. The pact freed Japan to look south, toward the oil and rubber of Southeast Asia. Later in the year it would allow Stalin to move divisions from Siberia to the west.",
              tr: "Berlin ve Roma dönüşü Moskova’ya uğrayan Japonya Dışişleri Bakanı Yōsuke Matsuoka, Sovyetler Birliği ile beş yıllık bir tarafsızlık paktı imzaladı; Stalin onu uğurlamak için bizzat tren istasyonuna geldi. Pakt, Japonya’nın gözünü güneye, Güneydoğu Asya’nın petrolüne ve kauçuğuna çevirmesini kolaylaştırdı. Yılın ilerleyen aylarında da Stalin’in Sibirya’daki tümenleri batıya kaydırmasına imkân verecekti."
            },
            tags: ["dip", "pac"]
          },
          {
            d: "15",
            h: { en: "Volunteers for China", tr: "Çin için gönüllüler" },
            x: {
              en: "Roosevelt quietly allowed American military pilots and ground crew to resign and sign on with a private company to fight for China. Under Claire Chennault, a retired US Army airman advising Chiang Kai-shek, the American Volunteer Group, later famous as the Flying Tigers, trained in Burma that summer. It first went into action in December, after Pearl Harbor, defending Kunming and Rangoon.",
              tr: "Roosevelt, Amerikan askerî pilotlarının ve yer personelinin istifa edip Çin için savaşmak üzere özel bir şirkete yazılmasına sessizce izin verdi. Çan Kay-şek’in danışmanı olan emekli ABD Ordusu havacısı Claire Chennault’nun komutasındaki Amerikan Gönüllü Grubu, sonradan Uçan Kaplanlar adıyla ünlenecek birlik, o yaz Birmanya’da eğitim gördü. İlk kez aralıkta, Pearl Harbor’dan sonra Kunming’i ve Rangun’u savunurken çarpışmaya girdi."
            },
            tags: ["asia", "air"]
          }
        ]
      },
      {
        m: 5,
        title: { en: "Crete, Hood and Bismarck", tr: "Girit, Hood ve Bismarck" },
        intro: {
          en: "Hitler’s deputy flew to Scotland on a mission of his own, on the night London suffered the worst raid of the Blitz. In Iraq a besieged RAF base fought back, and in the Atlantic the Bismarck sank the Hood before being hunted down herself. On Crete, German paratroopers won a costly victory that Hitler never tried to repeat.",
          tr: "Hitler’in yardımcısı, Londra’nın Blitz’in en ağır saldırısını yaşadığı gece, kendi başına bir görevle İskoçya’ya uçtu. Irak’ta kuşatılmış bir RAF üssü karşı koydu; Atlas Okyanusu’nda Bismarck, Hood’u batırdıktan sonra kendisi de avlandı. Girit’te Alman paraşütçüler, Hitler’in bir daha denemeye yanaşmadığı pahalı bir zafer kazandı."
        },
        why: {
          en: "May 1941 ended the Blitz as the Luftwaffe turned east, and showed that sea power could still humble the most modern battleship. Crete cost Britain a large part of its Mediterranean fleet, but the paratroopers’ losses ended Germany’s great airborne operations, and the collapse of the Iraqi revolt kept the Middle East and its oil in British hands.",
          tr: "Mayıs 1941’de Luftwaffe doğuya yönelirken Blitz sona erdi; deniz gücünün en modern zırhlıyı bile dize getirebildiği görüldü. Girit, İngiltere’ye Akdeniz filosunun önemli bir kısmına mal oldu; ama paraşütçülerin kayıpları Almanya’nın büyük hava indirme harekâtlarına son verdi. Irak ayaklanmasının çökmesi de Orta Doğu’yu ve petrolünü İngilizlerin elinde tuttu."
        },
        events: [
          {
            d: "1–31",
            h: { en: "Ankara between London and Berlin", tr: "Londra ile Berlin arasında Ankara" },
            x: {
              en: "As Britain and Iraq went to war, Ankara offered its good offices as a mediator and turned down German requests to send weapons for Rashid Ali across Turkish territory. At the same time, with the Wehrmacht on its borders and on the Aegean islands, it opened talks with Ambassador von Papen on a treaty of friendship, taking care that nothing in it would cancel its alliance with Britain.",
              tr: "İngiltere ile Irak savaşa tutuşunca Ankara arabuluculuk teklif etti ve Reşid Ali için gönderilecek Alman silahlarının Türk topraklarından geçirilmesi isteklerini geri çevirdi. Öte yandan Wehrmacht sınırlarına ve Ege adalarına dayanmışken Büyükelçi von Papen’le bir dostluk antlaşması için görüşmelere başladı ve bu antlaşmanın İngiltere ile ittifakını geçersiz kılmamasına özen gösterdi."
            },
            tags: ["tr", "dip"]
          },
          {
            d: "2–6",
            h: { en: "The siege of Habbaniya", tr: "Habbaniye kuşatması" },
            x: {
              en: "On 30 April Iraqi troops and guns had occupied the plateau overlooking the RAF training base at Habbaniya, west of Baghdad. On 2 May the base struck first, as instructors and pupils flying old training aircraft bombed the Iraqi positions day after day, and by 6 May the besiegers had withdrawn. German aircraft sent through Vichy-held Syria came too late and too few; a relief column from Palestine reached the outskirts of Baghdad at the end of the month, an armistice was signed on 31 May, and Rashid Ali fled.",
              tr: "30 Nisan’da Irak birlikleri ve topları, Bağdat’ın batısındaki Habbaniye RAF eğitim üssüne tepeden bakan platoyu tutmuştu. 2 Mayıs’ta üs ilk darbeyi vurdu; eski eğitim uçaklarıyla uçan eğitmenler ve öğrenciler Irak mevzilerini günlerce bombaladı ve 6 Mayıs’a gelindiğinde kuşatanlar çekilmişti. Vichy yönetimindeki Suriye üzerinden gönderilen Alman uçakları çok geç ve çok az geldi; Filistin’den yola çıkan bir kurtarma kolu ay sonunda Bağdat önlerine ulaştı, 31 Mayıs’ta mütareke imzalandı ve Reşid Ali kaçtı."
            },
            tags: ["med", "air"]
          },
          {
            d: "5",
            h: { en: "The Emperor returns", tr: "İmparator dönüyor" },
            x: {
              en: "Exactly five years after Italian troops had entered his capital, Emperor Haile Selassie rode back into Addis Ababa. British, Commonwealth, Ethiopian, Belgian and Free French forces had broken Italy’s East African empire in a few months, and in mid-May the Duke of Aosta surrendered at Amba Alagi. Ethiopia became the first country occupied by the Axis to be freed.",
              tr: "İtalyan birliklerinin başkentine girmesinden tam beş yıl sonra İmparator Haile Selasiye Addis Ababa’ya geri döndü. İngiliz, Commonwealth, Etiyopyalı, Belçikalı ve Özgür Fransız kuvvetleri İtalya’nın Doğu Afrika imparatorluğunu birkaç ayda dağıtmıştı; mayıs ortasında Aosta Dükü Amba Alagi’de teslim oldu. Etiyopya, Mihver işgalinden kurtulan ilk ülke oldu."
            },
            tags: ["med"]
          },
          {
            d: "9–15",
            h: { en: "Codes, computers and jets", tr: "Şifreler, bilgisayarlar ve jetler" },
            x: {
              en: "On 9 May a boarding party from HMS Bulldog seized the Enigma cipher machine and codebooks of the stricken U-110 south of Iceland; with other captures, this helped Bletchley Park read U-boat signals from June, so that convoys could be steered around the waiting wolf packs. On 12 May, in Berlin, the engineer Konrad Zuse demonstrated the Z3, often called the world’s first working programmable computer. On 15 May the Gloster E.28/39, powered by Frank Whittle’s engine, made Britain’s first jet flight.",
              tr: "9 Mayıs’ta İzlanda’nın güneyinde HMS Bulldog’dan çıkan bir ekip, can çekişen U-110’un Enigma şifre makinesini ve şifre kitaplarını ele geçirdi; öteki ganimetlerle birlikte bu, Bletchley Park’ın hazirandan itibaren denizaltı telsiz trafiğini okumasına ve konvoyların pusudaki kurt sürülerinin çevresinden dolaştırılmasına yardım etti. 12 Mayıs’ta Berlin’de mühendis Konrad Zuse, çoğu zaman dünyanın ilk çalışan programlanabilir bilgisayarı sayılan Z3’ü tanıttı. 15 Mayıs’ta da Frank Whittle’ın motoruyla donatılan Gloster E.28/39, İngiltere’nin ilk jet uçuşunu gerçekleştirdi."
            },
            tags: ["sci", "sea"]
          },
          {
            d: "10–11",
            h: { en: "Hess flies; London burns", tr: "Hess uçuyor; Londra yanıyor" },
            x: {
              en: "On the night of 10–11 May, while some 500 German bombers made the heaviest raid of the Blitz on London, killing about 1,400 people and wrecking the chamber of the House of Commons, Rudolf Hess, Hitler’s deputy, flew alone to Scotland and parachuted near Glasgow, hoping to arrange peace through the Duke of Hamilton. The British held him prisoner for the rest of the war, and in Berlin he was declared insane. By then the Blitz had killed some 43,000 British civilians; it ended as the Luftwaffe moved east.",
              tr: "10’u 11 Mayıs’a bağlayan gece, 500 kadar Alman bombardıman uçağı Londra’ya Blitz’in en ağır saldırısını düzenleyip 1.400 kadar kişiyi öldürür ve Avam Kamarası’nın salonunu yıkarken, Hitler’in yardımcısı Rudolf Hess tek başına İskoçya’ya uçtu ve Hamilton Dükü aracılığıyla barış sağlamayı umarak Glasgow yakınlarına paraşütle atladı. İngilizler onu savaşın sonuna kadar tutsak etti; Berlin’de ise deli ilan edildi. O güne dek Blitz 43.000 kadar İngiliz sivilin canına mal olmuştu ve Luftwaffe doğuya kayarken sona erdi."
            },
            tags: ["home", "air", "dip"]
          },
          {
            d: "14",
            h: { en: "The green-card round-up in Paris", tr: "Paris’te yeşil kart baskını" },
            x: {
              en: "Summoned by green cards to police stations for a so-called check of their status, about 3,700 foreign-born Jewish men, most of them from Poland, were arrested in Paris by the French police. They were taken to camps at Pithiviers and Beaune-la-Rolande, south of the capital. It was the first mass arrest of Jews in France, and in 1942 most of these men would be deported to Auschwitz.",
              tr: "Sözde bir durum incelemesi için yeşil kartlarla karakollara çağrılan, çoğu Polonya doğumlu yaklaşık 3.700 yabancı Yahudi erkek, Paris’te Fransız polisince tutuklandı. Başkentin güneyindeki Pithiviers ve Beaune-la-Rolande kamplarına götürüldüler. Bu, Fransa’da Yahudilerin ilk toplu tutuklanmasıydı; bu adamların çoğu 1942’de Auschwitz’e sürülecekti."
            },
            tags: ["hol", "west"]
          },
          {
            d: "20",
            h: { en: "Crete", tr: "Girit" },
            x: {
              en: "On 20 May thousands of German paratroopers dropped on Crete in the first great airborne invasion in history. They suffered terrible losses but seized Maleme airfield, where transport planes landed mountain troops, and the British, Australian, New Zealand and Greek defenders, joined by armed Cretan civilians, were driven back; between 28 May and 1 June the Royal Navy evacuated some 16,000–18,000 men. About 12,000 Commonwealth soldiers were captured, the navy lost three cruisers and six destroyers to air attack, and some 4,000 Germans were killed, after which Hitler reportedly concluded that the day of the paratrooper was over.",
              tr: "20 Mayıs’ta binlerce Alman paraşütçü, tarihin ilk büyük hava indirme istilasıyla Girit’e atladı. Korkunç kayıplar verdiler, ama nakliye uçaklarının dağ birlikleri indirdiği Maleme havaalanını ele geçirdiler; silahlanmış Giritli sivillerin de katıldığı İngiliz, Avustralyalı, Yeni Zelandalı ve Yunan savunucular geri atıldı ve 28 Mayıs–1 Haziran arasında Kraliyet Donanması 16.000–18.000 kadar askeri tahliye etti. 12.000 kadar Commonwealth askeri esir düştü, donanma hava saldırılarında üç kruvazör ile altı muhrip kaybetti ve 4.000 kadar Alman öldü; anlatıldığına göre Hitler bunun üzerine paraşütçülerin devrinin kapandığı sonucuna vardı."
            },
            tags: ["med", "air", "sea"]
          },
          {
            d: "24–27",
            h: { en: "The Hood and the Bismarck", tr: "Hood ve Bismarck" },
            x: {
              en: "In the Denmark Strait the new battleship Bismarck and the heavy cruiser Prinz Eugen met the battlecruiser HMS Hood and the battleship Prince of Wales. Within minutes a shell from Bismarck set off Hood’s magazines, and she sank with 1,415 men; only three survived. The whole Home Fleet then hunted Bismarck, and on 26 May a torpedo from a Swordfish biplane jammed her rudder; on the morning of 27 May British battleships battered her into a wreck, and she sank; of the 2,200 or so men aboard, only 114 survived.",
              tr: "Danimarka Boğazı’nda yeni zırhlı Bismarck ile ağır kruvazör Prinz Eugen, muharebe kruvazörü HMS Hood ve zırhlı Prince of Wales ile karşılaştı. Birkaç dakika içinde Bismarck’tan gelen bir mermi Hood’un cephaneliğini infilak ettirdi; gemi 1.415 kişiyle battı, yalnızca üç kişi kurtuldu. Bunun üzerine bütün Ana Filo Bismarck’ın peşine düştü ve 26 Mayıs’ta bir Swordfish çift kanatlısının torpili dümenini kilitledi; 27 Mayıs sabahı İngiliz zırhlıları onu bir enkaza çevirdi ve Bismarck battı; gemideki 2.200 kadar kişiden yalnızca 114’ü kurtuldu."
            },
            tags: ["sea"]
          }
        ]
      },
      {
        m: 6,
        title: { en: "Barbarossa", tr: "Barbarossa" },
        intro: {
          en: "On 22 June more than three million German soldiers, with Romanian and soon Finnish, Hungarian, Italian and Slovak allies, invaded the Soviet Union. Four days earlier Türkiye had signed a treaty of friendship with Germany. Behind the advancing armies, SS killing squads and local mobs began murdering Jews, while in Baghdad a pogrom followed the collapse of the pro-Axis regime.",
          tr: "22 Haziran’da üç milyonu aşkın Alman askeri, Romen ve kısa süre sonra Fin, Macar, İtalyan ve Slovak müttefikleriyle birlikte Sovyetler Birliği’ni işgale başladı. Dört gün önce Türkiye Almanya ile bir dostluk antlaşması imzalamıştı. İlerleyen orduların ardından SS ölüm mangaları ve yerel kalabalıklar Yahudileri öldürmeye başladı; Bağdat’ta ise Mihver yanlısı rejimin çöküşünü bir pogrom izledi."
        },
        why: {
          en: "Barbarossa turned the war into a struggle for survival between two totalitarian empires, and the Eastern Front became by far its largest and deadliest theatre. It was also the moment the Nazi regime moved from persecution and ghettos to the mass murder of Jews, beginning with the shooting of men and soon of whole communities.",
          tr: "Barbarossa savaşı iki totaliter imparatorluk arasında bir ölüm kalım mücadelesine çevirdi ve Doğu Cephesi açık ara savaşın en büyük ve en kanlı cephesi oldu. Aynı zamanda Nazi rejiminin zulüm ve gettolardan Yahudilerin toplu katline geçtiği andı; önce erkekler, çok geçmeden bütün topluluklar kurşuna dizildi."
        },
        events: [
          {
            d: "1–2",
            h: { en: "The Farhud in Baghdad", tr: "Bağdat’ta Farhud" },
            x: {
              en: "In the power vacuum after Rashid Ali’s flight, on the Jewish festival of Shavuot, soldiers, police and mobs attacked the Jews of Baghdad. In two days about 180 Jews were killed by most counts, hundreds were injured, and hundreds of homes and shops were plundered. The Farhud, as it is remembered, shattered a community that had lived in Baghdad for some 2,500 years; within a decade almost all of Iraq’s Jews had left.",
              tr: "Reşid Ali’nin kaçışının yarattığı iktidar boşluğunda, Yahudilerin Şavuot bayramında, askerler, polisler ve kalabalıklar Bağdat Yahudilerine saldırdı. İki günde, çoğu hesaba göre 180 kadar Yahudi öldürüldü, yüzlercesi yaralandı, yüzlerce ev ve dükkân yağmalandı. Farhud adıyla hatırlanan bu olay, 2.500 yıla yakın süredir Bağdat’ta yaşayan bir topluluğu derinden sarstı; on yıl içinde Irak Yahudilerinin neredeyse tamamı ülkeyi terk etmişti."
            },
            tags: ["hol", "med"]
          },
          {
            d: "5",
            h: { en: "Disaster in a Chongqing shelter", tr: "Chongqing’de sığınak faciası" },
            x: {
              en: "During a night raid on China’s wartime capital, thousands of people crowded into a large public air-raid tunnel; as the raid dragged on for hours, the air ran out and panic broke out at the exits. Estimates of the dead range from about 1,000 to several thousand. Japanese bombers had been striking Chongqing since 1938, trying to break Chinese resistance from the air.",
              tr: "Çin’in savaş dönemi başkentine yapılan bir gece baskınında binlerce kişi büyük bir halka açık sığınak tüneline doluştu; saldırı saatlerce sürünce hava tükendi ve çıkışlarda panik başladı. Ölü sayısına ilişkin tahminler 1.000 civarından birkaç bine kadar uzanıyor. Japon bombardıman uçakları, Çin direnişini havadan kırmak için 1938’den beri Chongqing’i vuruyordu."
            },
            tags: ["asia", "air", "home"]
          },
          {
            d: "8",
            h: { en: "Into Syria and Lebanon", tr: "Suriye ve Lübnan’a giriş" },
            x: {
              en: "British, Australian, Indian and Free French troops invaded Vichy-held Syria and Lebanon, which had let German aircraft stop over on their way to Iraq. In five weeks of bitter fighting Frenchmen fought Frenchmen, until the Vichy commander signed an armistice at Acre on 14 July. The campaign, fought along Türkiye’s southern border, secured Britain’s flank in the Middle East.",
              tr: "İngiliz, Avustralyalı, Hintli ve Özgür Fransız birlikleri, Alman uçaklarının Irak yolunda konaklamasına izin vermiş olan Vichy yönetimindeki Suriye ve Lübnan’a girdi. Beş hafta süren çetin çarpışmalarda Fransızlar Fransızlarla savaştı; sonunda Vichy komutanı 14 Temmuz’da Akka’da mütareke imzaladı. Türkiye’nin güney sınırı boyunca yürütülen harekât, İngiltere’nin Orta Doğu’daki kanadını güvenceye aldı."
            },
            tags: ["med", "dip"]
          },
          {
            d: "18",
            h: { en: "A treaty of friendship with Germany", tr: "Almanya ile dostluk antlaşması" },
            x: {
              en: "In Ankara, Foreign Minister Şükrü Saracoğlu and Ambassador Franz von Papen signed a German–Turkish Treaty of Friendship and Non-Aggression, to last ten years. Each side promised to respect the other’s territory and to take no action aimed against it, but the treaty expressly left existing commitments intact, which meant Türkiye’s alliance with Britain. Four days later Germany invaded the Soviet Union, and Ankara declared its neutrality.",
              tr: "Ankara’da Dışişleri Bakanı Şükrü Saracoğlu ile Büyükelçi Franz von Papen, on yıl geçerli olacak Türk-Alman Dostluk ve Saldırmazlık Antlaşması’nı imzaladı. Taraflar birbirlerinin topraklarına saygı göstereceklerini ve birbirlerine yönelik hiçbir harekete girişmeyeceklerini taahhüt ediyordu; ama antlaşma mevcut yükümlülükleri, yani Türkiye’nin İngiltere ile ittifakını açıkça saklı tutuyordu. Dört gün sonra Almanya Sovyetler Birliği’ne saldırdı; Ankara da tarafsızlığını ilan etti."
            },
            tags: ["tr", "dip"]
          },
          {
            d: "22",
            h: { en: "Operation Barbarossa", tr: "Barbarossa Harekâtı" },
            x: {
              en: "Shortly after 3 a.m. German guns opened fire from the Baltic to the Carpathians, and more than three million German soldiers with some 3,300–3,600 tanks poured into the Soviet Union, joined by Romanian and, within days, Finnish and Hungarian forces. The Luftwaffe destroyed some 1,200 Soviet aircraft on the first day, most of them on the ground. Stalin, who had ignored dozens of warnings, left it to Vyacheslav Molotov to speak to the nation by radio at noon; Molotov ended with the words “Our cause is just. The enemy will be defeated. Victory will be ours.”",
              tr: "Saat 03.00’ü biraz geçe Alman topları Baltık’tan Karpatlar’a kadar ateş açtı ve 3.300–3.600 tankla üç milyonu aşkın Alman askeri Sovyetler Birliği’ne akın etti; Romen ve birkaç gün içinde Fin ve Macar kuvvetleri de onlara katıldı. Luftwaffe ilk gün, çoğu yerde olmak üzere 1.200 kadar Sovyet uçağını yok etti. Onlarca uyarıyı görmezden gelmiş olan Stalin, öğle vakti ulusa radyodan seslenmeyi Vyaçeslav Molotov’a bıraktı; Molotov sözlerini “Davamız haklıdır. Düşman yenilecek. Zafer bizim olacak” diye bitirdi."
            },
            tags: ["east"]
          },
          {
            d: "22–30",
            h: { en: "The killing squads and the pogroms", tr: "Ölüm mangaları ve pogromlar" },
            x: {
              en: "Behind the front came four Einsatzgruppen, SS and police task forces totalling about 3,000 men, soon reinforced by police battalions, Waffen-SS brigades and local auxiliaries; at first they shot mainly Jewish men and Communist officials. In newly occupied towns pogroms broke out, encouraged and sometimes organised by the Germans; in Kaunas, from 25 June, Lithuanian nationalists murdered some 3,800 Jews, and in Białystok on 27 June a German police battalion burned hundreds of Jews alive in the Great Synagogue. In Lviv, from 30 June, the discovery of prisoners murdered by the retreating NKVD was used to incite a pogrom in which thousands of Jews were beaten and killed.",
              tr: "Cephenin ardından toplam 3.000 kadar kişiden oluşan dört Einsatzgruppen, yani SS ve polis görev birlikleri geliyordu; kısa sürede polis taburları, Waffen-SS tugayları ve yerel yardımcılar onlara katıldı ve başlangıçta çoğunlukla Yahudi erkekleri ve Komünist yöneticileri kurşuna dizdiler. Yeni işgal edilen kasabalarda Almanların kışkırttığı, bazen de örgütlediği pogromlar patlak verdi; Kaunas’ta 25 Haziran’dan itibaren Litvanyalı milliyetçiler 3.800 kadar Yahudiyi öldürdü, Białystok’ta 27 Haziran’da bir Alman polis taburu yüzlerce Yahudiyi Büyük Sinagog’da diri diri yaktı. Lviv’de 30 Haziran’dan itibaren, geri çekilen NKVD’nin öldürdüğü mahkûmların cesetlerinin bulunması bir pogromu kışkırtmak için kullanıldı; binlerce Yahudi dövüldü ve öldürüldü."
            },
            tags: ["hol", "east"]
          },
          {
            d: "24",
            h: { en: "The factories go east", tr: "Fabrikalar doğuya taşınıyor" },
            x: {
              en: "Two days after the invasion Moscow set up an Evacuation Council to move industry out of the enemy’s path. Over the following months some 1,500 large factories were dismantled and shipped by rail to the Urals, the Volga, Siberia and Central Asia, together with millions of workers and their families, and many were producing again within weeks in unheated sheds. It was one of the great organisational feats of the war, achieved at an enormous human cost.",
              tr: "İşgalden iki gün sonra Moskova, sanayiyi düşmanın yolundan çekmek için bir Tahliye Konseyi kurdu. Sonraki aylarda 1.500 kadar büyük fabrika sökülüp milyonlarca işçi ve aileleriyle birlikte demiryoluyla Urallar’a, Volga boyuna, Sibirya’ya ve Orta Asya’ya taşındı; birçoğu ısıtılmayan barakalarda birkaç hafta içinde yeniden üretime başladı. Bu, savaşın en büyük örgütlenme başarılarından biriydi ve korkunç bir insan bedeliyle gerçekleştirildi."
            },
            tags: ["sci", "east", "home"]
          },
          {
            d: "29",
            h: { en: "The Iași pogrom", tr: "Yaş pogromu" },
            x: {
              en: "In the Romanian city of Iași, close to the new front, Romanian soldiers and police, joined by German troops and local mobs, turned on the Jewish population. Thousands were shot in the streets and in the courtyard of the police headquarters, and thousands more were crammed into sealed freight trains that wandered for days in the summer heat. At least 8,000, and by some counts more than 13,000, Jews died.",
              tr: "Yeni cepheye yakın Romanya şehri Yaş’ta Romen askerleri ve polisleri, Alman askerleri ve yerel kalabalıklarla birlikte Yahudi halka saldırdı. Binlerce kişi sokaklarda ve emniyet binasının avlusunda kurşuna dizildi; binlercesi de yaz sıcağında günlerce oradan oraya giden mühürlü yük vagonlarına tıkıldı. En az 8.000, bazı hesaplara göre 13.000’i aşkın Yahudi öldü."
            },
            tags: ["hol"]
          }
        ]
      },
      {
        m: 7,
        title: { en: "The War of Annihilation", tr: "İmha Savaşı" },
        intro: {
          en: "German armour closed huge pockets around Minsk and Smolensk, and Stalin, after days of silence, called his people to a patriotic war. Britain and the Soviet Union became allies. Behind the front the killing of Jews widened, and in Asia Japan’s move into southern Indochina brought an American freeze on its assets.",
          tr: "Alman zırhlı birlikleri Minsk ve Smolensk çevresinde dev kuşatma çemberleri kapattı; günlerce susan Stalin ise halkını bir vatan savaşına çağırdı. İngiltere ile Sovyetler Birliği müttefik oldu. Cephe gerisinde Yahudilerin katli genişledi; Asya’da ise Japonya’nın Güney Çinhindi’ne girmesi, Amerika’nın Japon varlıklarını dondurmasına yol açtı."
        },
        why: {
          en: "July 1941 seemed to confirm Hitler’s belief that the Soviet Union would collapse within weeks, yet the fighting around Smolensk cost the Germans time they would sorely miss. In the Pacific, the American freeze on Japanese assets, followed by an oil embargo, set Japan and the United States on the road to war.",
          tr: "Temmuz 1941, Hitler’in Sovyetler Birliği’nin birkaç hafta içinde çökeceği inancını doğrular gibiydi; ama Smolensk çevresindeki çarpışmalar Almanlara, sonra çok arayacakları zamanı kaybettirdi. Pasifik’te Amerika’nın Japon varlıklarını dondurması ve ardından gelen petrol ambargosu, Japonya ile ABD’yi savaş yoluna soktu."
        },
        events: [
          {
            d: "1–31",
            h: { en: "The Straits stay shut", tr: "Boğazlar kapalı kalıyor" },
            x: {
              en: "With Germany and the Soviet Union at war, Türkiye applied the Montreux Convention strictly; as a neutral it closed the Bosporus and the Dardanelles to the warships of all belligerents. The Soviet Black Sea Fleet stayed inside, and the Axis could send no warships into the Black Sea past Istanbul, so that Germany later had to carry small submarines and motor torpedo boats overland and down the Danube.",
              tr: "Almanya ile Sovyetler Birliği savaşa tutuşunca Türkiye Montrö Boğazlar Sözleşmesi’ni titizlikle uyguladı; tarafsız bir devlet olarak İstanbul ve Çanakkale boğazlarını bütün savaşan devletlerin savaş gemilerine kapattı. Sovyet Karadeniz Filosu içeride kaldı, Mihver de İstanbul önünden Karadeniz’e savaş gemisi geçiremedi; bu yüzden Almanya ileride küçük denizaltılarını ve hücumbotlarını karayoluyla ve Tuna üzerinden taşımak zorunda kalacaktı."
            },
            tags: ["tr", "sea"]
          },
          {
            d: "3",
            h: { en: "“Brothers and sisters!”", tr: "“Kardeşlerim!”" },
            x: {
              en: "Eleven days after the invasion Stalin finally spoke to the nation by radio, beginning “Comrades! Citizens! Brothers and sisters! Men of our army and navy!” He admitted that the enemy had seized wide territories, called for a patriotic war in which nothing of value would be left to the invader, and summoned partisans to fight behind the German lines. The unusually warm greeting showed that the regime would now appeal to patriotism, not only to Communism.",
              tr: "İşgalden on bir gün sonra Stalin nihayet radyodan ulusa seslendi ve konuşmasına “Yoldaşlar! Yurttaşlar! Kardeşlerim! Ordumuzun ve donanmamızın askerleri!” diye başladı. Düşmanın geniş toprakları ele geçirdiğini kabul etti, işgalciye değerli hiçbir şeyin bırakılmayacağı bir vatan savaşı çağrısında bulundu ve Alman hatlarının gerisinde savaşacak partizanları göreve çağırdı. Alışılmadık ölçüde sıcak bu hitap, rejimin artık yalnız komünizme değil vatanseverliğe de başvuracağını gösteriyordu."
            },
            tags: ["east", "home"]
          },
          {
            d: "10",
            h: { en: "The battle of Smolensk", tr: "Smolensk Muharebesi" },
            x: {
              en: "German panzer groups crossed the Dnieper and drove on Smolensk, the historic gateway to Moscow; they had already taken some 300,000 prisoners in the Białystok–Minsk pocket. Smolensk fell on 16 July, but Soviet counter-attacks around the city went on for two months and cost the Germans men, tanks and, above all, time. At the end of the month Hitler ordered a pause on the road to Moscow and began to turn his armour south toward Kyiv and north toward Leningrad.",
              tr: "Alman panzer grupları Dinyeper’i geçerek Moskova’nın tarihî kapısı Smolensk’e yöneldi; Białystok-Minsk kuşatma çemberinde şimdiden 300.000 kadar esir almışlardı. Smolensk 16 Temmuz’da düştü, ama şehrin çevresindeki Sovyet karşı taarruzları iki ay sürdü ve Almanlara asker, tank ve her şeyden önce zaman kaybettirdi. Ay sonunda Hitler, Moskova yolunda bir duraklama emretti ve zırhlı birliklerini güneyde Kiev’e, kuzeyde Leningrad’a çevirmeye başladı."
            },
            tags: ["east"]
          },
          {
            d: "10",
            h: { en: "Jedwabne", tr: "Jedwabne" },
            x: {
              en: "In the small Polish town of Jedwabne, Polish neighbours, encouraged by German police, beat their Jewish fellow townspeople and herded most of those still alive into a barn, which they set on fire. At least 340 people were murdered, according to a Polish state investigation, and other estimates are much higher. Similar massacres took place that summer in other towns of the region, such as Radziłów.",
              tr: "Polonya’nın küçük kasabası Jedwabne’de Polonyalı komşular, Alman polisinin teşvikiyle Yahudi hemşerilerini dövdü ve hayatta kalanların çoğunu bir samanlığa doldurup ateşe verdi. Polonya devletinin soruşturmasına göre en az 340 kişi öldürüldü; başka tahminler çok daha yüksektir. O yaz bölgedeki başka kasabalarda da, örneğin Radziłów’da, benzer katliamlar yaşandı."
            },
            tags: ["hol"]
          },
          {
            d: "12",
            h: { en: "Britain and the Soviet Union become allies", tr: "İngiltere ile Sovyetler Birliği müttefik oluyor" },
            x: {
              en: "In Moscow, Britain and the Soviet Union signed an agreement for joint action, promising each other help of every kind and pledging not to make a separate peace with Germany. Churchill, a lifelong enemy of Communism, had declared on the evening of 22 June that any man or state fighting Nazism would have British aid. The first British supplies were soon on their way to Arkhangelsk.",
              tr: "Moskova’da İngiltere ile Sovyetler Birliği bir ortak eylem anlaşması imzaladı; birbirlerine her türlü yardımı yapmayı ve Almanya ile ayrı barış imzalamamayı taahhüt ettiler. Ömrü boyunca komünizmin düşmanı olan Churchill, daha 22 Haziran akşamı Nazizme karşı savaşan her insanın ve her devletin İngiliz yardımı göreceğini ilan etmişti. İlk İngiliz malzemeleri kısa süre sonra Arhangelsk’e doğru yola çıktı."
            },
            tags: ["dip", "east"]
          },
          {
            d: "20",
            h: { en: "The Brest Fortress", tr: "Brest Kalesi" },
            x: {
              en: "Cut off since the first morning of the war, soldiers in the Brest Fortress on the Bug river fought on for weeks after the front had moved hundreds of kilometres east. An inscription scratched on a barracks wall, dated 20 July 1941, reads “I am dying, but I do not surrender. Farewell, Motherland.” Isolated defenders held out until late July.",
              tr: "Savaşın ilk sabahından beri kuşatılmış olan, Bug kıyısındaki Brest Kalesi’nin askerleri, cephe yüzlerce kilometre doğuya kaydıktan sonra da haftalarca direndi. Kışlanın bir duvarına kazınmış, 20 Temmuz 1941 tarihli bir yazıda “Ölüyorum ama teslim olmuyorum. Elveda, Vatan” sözleri okunuyor. Tek tük savunucular temmuzun sonlarına dek dayandı."
            },
            tags: ["east"]
          },
          {
            d: "24–29",
            h: { en: "Japan moves south; America freezes its assets", tr: "Japonya güneye iniyor; Amerika varlıklarını donduruyor" },
            x: {
              en: "Japan pressed Vichy France into letting Japanese forces occupy southern Indochina, bringing Japanese bombers within range of Malaya, Singapore and the Philippines. On 26 July Roosevelt froze Japanese assets in the United States, and Britain and the Netherlands followed; within days Japan found it could no longer buy the American oil that met most of its needs. Its leaders, who at an imperial conference on 2 July had chosen to go south while massing some 700,000 troops in Manchuria in case the Soviet Union collapsed, now faced a choice between retreat and seizing the oil of the Dutch East Indies by force.",
              tr: "Japonya, Vichy Fransası’nı Güney Çinhindi’nin Japon kuvvetlerince işgaline razı etti; böylece Japon bombardıman uçakları Malaya’yı, Singapur’u ve Filipinler’i menzile aldı. 26 Temmuz’da Roosevelt ABD’deki Japon varlıklarını dondurdu, İngiltere ve Hollanda da aynı yolu izledi; birkaç gün içinde Japonya, ihtiyacının büyük kısmını karşılayan Amerikan petrolünü artık alamayacağını anladı. 2 Temmuz’daki imparatorluk konferansında güneye yönelmeyi seçen, ama Sovyetler Birliği çökerse diye Mançurya’da 700.000 kadar asker toplayan Japon yöneticiler, artık geri adım atmak ile Hollanda Doğu Hint Adaları’nın petrolünü zorla ele geçirmek arasında bir seçimle karşı karşıyaydı."
            },
            tags: ["pac", "dip", "asia"]
          },
          {
            d: "31",
            h: { en: "Heydrich’s commission", tr: "Heydrich’e verilen görev" },
            x: {
              en: "Hermann Göring signed a letter charging Reinhard Heydrich, head of the SS security apparatus, with preparing an overall solution of the so-called Jewish question in the German sphere of influence in Europe. Historians debate exactly what was intended at this point, but the killing in the east was already widening. In Vilnius the shootings at Ponary had begun, and from late July some SS and police units began to murder women and children as well as men.",
              tr: "Hermann Göring, SS güvenlik aygıtının başındaki Reinhard Heydrich’i Avrupa’daki Alman nüfuz alanında sözde Yahudi meselesinin topyekûn bir çözümünü hazırlamakla görevlendiren bir yazı imzaladı. Bu aşamada tam olarak neyin kastedildiği tarihçiler arasında tartışmalıdır; ama doğudaki katliam zaten genişliyordu. Vilnius’ta Ponary’deki kurşuna dizmeler başlamıştı ve temmuz sonundan itibaren bazı SS ve polis birlikleri erkeklerin yanı sıra kadınları ve çocukları da öldürmeye başladı."
            },
            tags: ["hol", "east"]
          }
        ]
      },
      {
        m: 8,
        title: { en: "The Atlantic Charter", tr: "Atlantik Bildirisi" },
        intro: {
          en: "Churchill and Roosevelt met at sea off Newfoundland and set out common war aims, although America was not at war. Britain and the Soviet Union occupied Iran to secure its oil and a supply route to Russia. In Ukraine the massacres of Jews grew to five figures, while in Germany a bishop’s sermon pushed Hitler to halt the gassing of disabled people.",
          tr: "Churchill ile Roosevelt Newfoundland açıklarında denizde buluştu ve Amerika savaşta olmadığı hâlde ortak savaş hedefleri açıkladı. İngiltere ile Sovyetler Birliği, petrolünü ve Rusya’ya giden bir ikmal yolunu güvenceye almak için İran’ı işgal etti. Ukrayna’da Yahudi katliamları beş haneli rakamlara ulaşırken Almanya’da bir piskoposun vaazı Hitler’i engellilerin gazla öldürülmesine ara vermeye itti."
        },
        why: {
          en: "The Atlantic Charter became a founding text of the United Nations, and a promise that colonised peoples would later hold against its authors. The occupation of Iran opened the Persian Corridor, through which a large share of Western aid would reach the Soviet Union, and Kamianets-Podilskyi showed that the killing units now meant to destroy entire Jewish communities.",
          tr: "Atlantik Bildirisi, Birleşmiş Milletler’in kurucu metinlerinden biri ve sömürge halklarının ileride yazarlarına hatırlatacağı bir söz oldu. İran’ın işgali, Batı yardımının büyük bir kısmının Sovyetler Birliği’ne ulaşacağı İran Koridoru’nu açtı; Kamenets-Podolski ise ölüm mangalarının artık bütün Yahudi topluluklarını yok etmeyi amaçladığını gösterdi."
        },
        events: [
          {
            d: "3",
            h: { en: "A bishop speaks out", tr: "Bir piskopos sesini yükseltiyor" },
            x: {
              en: "In St Lambert’s Church in Münster, Bishop Clemens August von Galen condemned the secret killing of mentally ill and disabled patients as murder, and copies of his sermon passed from hand to hand across Germany. On 24 August Hitler ordered the centralised gassing programme known as T4 to stop; by then it had killed some 70,000 people in six gassing centres. The murder of the disabled went on by starvation and lethal injection, and T4’s staff and methods were soon transferred to the death camps in occupied Poland.",
              tr: "Münster’deki St. Lambert Kilisesi’nde Piskopos Clemens August von Galen, akıl hastalarının ve engellilerin gizlice öldürülmesini cinayet diye kınadı; vaazı elden ele kopyalanarak bütün Almanya’ya yayıldı. 24 Ağustos’ta Hitler, T4 adıyla bilinen merkezî gazla öldürme programının durdurulmasını emretti; program o güne kadar altı gaz merkezinde 70.000 kadar insanı öldürmüştü. Engellilerin katli açlık ve öldürücü iğnelerle sürdü; T4’ün personeli ve yöntemleri de kısa süre sonra işgal altındaki Polonya’daki ölüm kamplarına aktarıldı."
            },
            tags: ["home", "hol"]
          },
          {
            d: "9–14",
            h: { en: "The Atlantic Charter", tr: "Atlantik Bildirisi" },
            x: {
              en: "Aboard warships in Placentia Bay, Newfoundland, Churchill and Roosevelt met for the first time as national leaders. The joint declaration they published on 14 August renounced territorial gains, affirmed the right of all peoples to choose their own form of government and looked forward to a world free from fear and want. Churchill later insisted that its promise of self-government did not apply to the British Empire, but in India and Africa many read it differently.",
              tr: "Newfoundland’daki Placentia Körfezi’nde savaş gemileri üzerinde buluşan Churchill ile Roosevelt, ilk kez devlet önderi sıfatıyla yüz yüze geldi. 14 Ağustos’ta yayımladıkları ortak bildiri toprak kazanımlarını reddediyor, bütün halkların kendi yönetim biçimlerini seçme hakkını onaylıyor ve korkudan ve yoksulluktan kurtulmuş bir dünya umuyordu. Churchill daha sonra kendi kendini yönetme vaadinin İngiliz İmparatorluğu için geçerli olmadığını söyledi; ama Hindistan’da ve Afrika’da pek çok kişi metni başka türlü okudu."
            },
            tags: ["dip", "sea", "asia"]
          },
          {
            d: "10",
            h: { en: "Assurances for Ankara", tr: "Ankara’ya güvenceler" },
            x: {
              en: "In a joint note, Britain and the Soviet Union assured Türkiye that they would respect the Montreux Convention and Turkish territory, and would come to its aid if it were attacked by a European power. The note was meant to calm Ankara’s long-standing fear of Soviet designs on the Straits. Turkish leaders, however, could not stop wondering what would happen if either Germany or the Soviet Union emerged from the war too strong.",
              tr: "İngiltere ile Sovyetler Birliği ortak bir notayla Türkiye’ye Montrö Boğazlar Sözleşmesi’ne ve Türk topraklarına saygı göstereceklerini, Türkiye bir Avrupa devletinin saldırısına uğrarsa yardımına koşacaklarını bildirdi. Nota, Ankara’nın Sovyetlerin Boğazlar üzerindeki emellerine dair köklü kaygısını yatıştırmayı amaçlıyordu. Türk yöneticiler ise Almanya ya da Sovyetler Birliği savaştan fazlasıyla güçlü çıkarsa ne olacağını düşünmeden edemiyordu."
            },
            tags: ["tr", "dip"]
          },
          {
            d: "12",
            h: { en: "One vote keeps the army", tr: "Orduyu tek bir oy kurtarıyor" },
            x: {
              en: "The US House of Representatives voted by 203 to 202 to extend the service of the young men drafted in 1940. Had the vote gone the other way, the army would have begun to disband some of its new divisions only four months before Pearl Harbor. The result showed how divided America still was about the war.",
              tr: "ABD Temsilciler Meclisi, 1940’ta askere alınan gençlerin hizmet süresinin uzatılmasını 202’ye karşı 203 oyla kabul etti. Oylama tersine sonuçlansaydı ordu, Pearl Harbor’dan yalnızca dört ay önce yeni tümenlerinin bir kısmını dağıtmaya başlayacaktı. Sonuç, Amerika’nın savaş konusunda hâlâ ne kadar bölünmüş olduğunu gösteriyordu."
            },
            tags: ["home", "dip"]
          },
          {
            d: "18",
            h: { en: "The Butt Report", tr: "Butt Raporu" },
            x: {
              en: "A study of photographs taken by bombers’ own cameras, made for the War Cabinet by the civil servant David Butt, found that of the aircraft claiming to have attacked their targets only one in three had come within 8 km of them, and over the Ruhr only one in ten. The report shattered the RAF’s faith in precise night bombing. It led to new navigation aids and, in 1942, to the deliberate bombing of whole German cities.",
              tr: "Devlet memuru David Butt’ın Savaş Kabinesi için bombardıman uçaklarının kendi kameralarıyla çekilmiş fotoğrafları inceleyerek hazırladığı rapor, hedefine saldırdığını bildiren uçakların yalnızca üçte birinin hedefe 8 kilometre kadar yaklaşabildiğini, Ruhr üzerinde ise bu oranın onda bire düştüğünü ortaya koydu. Rapor, RAF’ın isabetli gece bombardımanına duyduğu inancı yıktı. Yeni seyrüsefer araçlarının geliştirilmesine ve 1942’de Alman şehirlerinin bütünüyle, bilerek bombalanmasına giden yolu açtı."
            },
            tags: ["air", "sci"]
          },
          {
            d: "21",
            h: { en: "The first Arctic convoy", tr: "İlk Kuzey Kutbu konvoyu" },
            x: {
              en: "A handful of merchant ships sailed from Iceland in a convoy code-named Dervish and reached Arkhangelsk without loss on 31 August, carrying rubber, wool, tin and crated Hurricane fighters. It opened the most dangerous supply route of the war, round the North Cape through ice, darkness and attacks by German aircraft and U-boats. Over the next four years some 1,400 merchant ships would sail in the Arctic convoys.",
              tr: "Dervish kod adlı konvoydaki bir avuç ticaret gemisi İzlanda’dan yola çıktı ve 31 Ağustos’ta kayıpsız olarak Arhangelsk’e ulaştı; kauçuk, yün, kalay ve sandıklanmış Hurricane avcı uçakları taşıyordu. Bu konvoy, buz ve karanlık içinde, Alman uçaklarının ve denizaltılarının saldırıları arasında Nordkapp’ı dolaşan, savaşın en tehlikeli ikmal yolunu açtı. Sonraki dört yılda Kuzey Kutbu konvoylarında 1.400 kadar ticaret gemisi sefer yapacaktı."
            },
            tags: ["sea", "east"]
          },
          {
            d: "25",
            h: { en: "Iran occupied", tr: "İran işgal ediliyor" },
            x: {
              en: "British and Indian troops from Iraq and Soviet forces from the Caucasus invaded Iran, whose ruler Reza Shah had refused to expel German advisers and technicians. Iranian resistance collapsed within days, and on 16 September Reza Shah abdicated in favour of his son, Mohammad Reza. The occupation secured the oil of Abadan and opened a rail and road route from the Persian Gulf to the Caspian, along which Western aid would flow to the Soviet Union.",
              tr: "Irak’tan gelen İngiliz ve Hint birlikleri ile Kafkasya’dan gelen Sovyet kuvvetleri, hükümdarı Rıza Şah’ın Alman danışmanları ve teknisyenleri sınır dışı etmeyi reddettiği İran’ı işgal etti. İran direnişi birkaç günde çöktü; Rıza Şah 16 Eylül’de oğlu Muhammed Rıza lehine tahttan çekildi. İşgal Abadan petrolünü güvenceye aldı ve Basra Körfezi’nden Hazar Denizi’ne uzanan, Batı yardımının Sovyetler Birliği’ne akacağı bir demiryolu ve karayolu hattı açtı."
            },
            tags: ["dip", "east"]
          },
          {
            d: "26–28",
            h: { en: "Kamianets-Podilskyi", tr: "Kamenets-Podolski" },
            x: {
              en: "Near the town of Kamianets-Podilskyi in western Ukraine, SS and police units under Friedrich Jeckeln shot some 23,600 Jews in three days. Many of the victims had been expelled from Hungary, which had pushed Jews it considered foreign across its border into German-held territory. It was the first massacre of the Holocaust to reach five figures, and a sign that whole communities were now to be destroyed.",
              tr: "Batı Ukrayna’daki Kamenets-Podolski (Kamaniçe) kasabası yakınlarında Friedrich Jeckeln komutasındaki SS ve polis birlikleri üç günde 23.600 kadar Yahudiyi kurşuna dizdi. Kurbanların çoğu, yabancı saydığı Yahudileri sınırın öte yanına, Alman denetimindeki topraklara süren Macaristan’dan kovulmuş insanlardı. Bu, Holokost’un beş haneli rakamlara ulaşan ilk katliamıydı ve artık bütün toplulukların yok edileceğinin işaretiydi."
            },
            tags: ["hol", "east"]
          }
        ]
      },
      {
        m: 9,
        title: { en: "Leningrad, Kyiv, Babi Yar", tr: "Leningrad, Kiev, Babi Yar" },
        intro: {
          en: "Leningrad was cut off from the rest of the country, beginning a siege of almost 900 days. Around Kyiv the Germans won the largest encirclement battle in history, and days after taking the city they murdered its Jews at Babi Yar. At Auschwitz the SS used poison gas on human beings for the first time.",
          tr: "Leningrad’ın ülkenin geri kalanıyla bağlantısı kesildi ve yaklaşık 900 gün sürecek bir kuşatma başladı. Kiev çevresinde Almanlar tarihin en büyük kuşatma muharebesini kazandı; şehri aldıktan günler sonra da Yahudilerini Babi Yar’da katletti. Auschwitz’de SS zehirli gazı ilk kez insanlar üzerinde kullandı."
        },
        why: {
          en: "September 1941 brought the Wehrmacht its greatest victories and turned two great Soviet cities into places of mass death, by hunger in Leningrad and by shooting at Babi Yar. The first gassings at Auschwitz marked the search for a way of killing that would be faster and less burdensome for the killers than shooting.",
          tr: "Eylül 1941, Wehrmacht’a en büyük zaferlerini getirdi ve iki büyük Sovyet şehrini toplu ölüm yerlerine çevirdi; Leningrad’da açlıkla, Babi Yar’da kurşunla. Auschwitz’deki ilk gazla öldürmeler, katiller için kurşuna dizmekten daha hızlı ve daha az yıpratıcı bir öldürme yöntemi arayışına işaret ediyordu."
        },
        events: [
          {
            d: "1",
            h: { en: "The yellow star in Germany", tr: "Almanya’da sarı yıldız" },
            x: {
              en: "A police decree ordered every Jew in the German Reich over the age of six to wear a yellow star marked “Jude” on the left breast from 19 September. Jews who had lived as neighbours were now marked out for everyone to see in the street, on trams and in shops. Within weeks the first deportations from German cities to the ghettos in the east began.",
              tr: "Bir polis kararnamesi, Alman Reich’ında altı yaşından büyük her Yahudinin 19 Eylül’den itibaren göğsünün sol yanında üzerinde “Jude” yazan sarı bir yıldız taşımasını emretti. Yıllarca komşu olarak yaşamış Yahudiler artık sokakta, tramvayda ve dükkânlarda herkesin gözü önünde damgalanmıştı. Birkaç hafta içinde Alman şehirlerinden doğudaki gettolara ilk sürgünler başladı."
            },
            tags: ["hol", "home"]
          },
          {
            d: "3",
            h: { en: "Gas at Auschwitz", tr: "Auschwitz’de gaz" },
            x: {
              en: "In the cellars of Block 11 at Auschwitz, the SS killed some 600 Soviet prisoners of war and about 250 sick prisoners with Zyklon B, a pesticide used in the camp against lice. It was the first time poison gas was used to kill people at Auschwitz. In the following months the gassings moved to a room in the camp’s crematorium, and then to converted farmhouses at Birkenau.",
              tr: "Auschwitz’deki 11 numaralı blokun bodrumlarında SS, 600 kadar Sovyet savaş esirini ve 250 kadar hasta tutukluyu, kampta bitlere karşı kullanılan bir haşere ilacı olan Zyklon B ile öldürdü. Auschwitz’de insanları öldürmek için ilk kez zehirli gaz kullanılıyordu. Sonraki aylarda gazla öldürmeler kampın krematoryumundaki bir odaya, ardından Birkenau’da dönüştürülmüş çiftlik evlerine taşındı."
            },
            tags: ["hol"]
          },
          {
            d: "6",
            h: { en: "Changsha holds", tr: "Changsha direniyor" },
            x: {
              en: "Japanese forces opened a major offensive toward Changsha, capital of Hunan province and a key to China’s rice-growing heartland. Japanese troops briefly broke into the city at the end of September but, short of supplies and harried by Chinese counter-attacks, pulled back in early October. Chinese Nationalist armies would defend Changsha successfully again that winter.",
              tr: "Japon kuvvetleri, Hunan eyaletinin başkenti ve Çin’in pirinç ambarının kilidi sayılan Changsha’ya büyük bir taarruz başlattı. Japon birlikleri eylül sonunda kısa bir süre için şehre girdi, ama ikmali tükenen ve Çin karşı taarruzlarıyla hırpalanan kuvvetler ekim başında geri çekildi. Çin Milliyetçi orduları Changsha’yı o kış bir kez daha başarıyla savunacaktı."
            },
            tags: ["asia"]
          },
          {
            d: "8",
            h: { en: "Leningrad cut off", tr: "Leningrad’ın bağlantısı kesiliyor" },
            x: {
              en: "German troops took Shlisselburg on the southern shore of Lake Ladoga, severing Leningrad’s last land link with the rest of the country, while Finnish forces held the north. The same day bombs set fire to the Badayev warehouses and their food stocks. Hitler chose not to storm the city but to starve it, and the siege that followed would kill some 0.8–1.1 million civilians, most of them from hunger.",
              tr: "Alman birlikleri Ladoga Gölü’nün güney kıyısındaki Şlisselburg’u alarak Leningrad’ın ülkenin geri kalanıyla son kara bağlantısını kesti; kuzeyi ise Fin kuvvetleri tutuyordu. Aynı gün bombalar Badayev depolarını ve içindeki gıda stoklarını ateşe verdi. Hitler şehri saldırıyla almak yerine açlıkla teslim almayı seçti; ardından gelen kuşatma, çoğu açlıktan olmak üzere 0,8–1,1 milyon kadar sivilin ölümüne yol açacaktı."
            },
            tags: ["east", "home"]
          },
          {
            d: "11",
            h: { en: "Roosevelt tells the navy to strike first", tr: "Roosevelt donanmaya önce ateş etmesini emrediyor" },
            x: {
              en: "After a German submarine fired torpedoes at the US destroyer Greer off Iceland on 4 September, Roosevelt told Americans in a radio talk that Axis warships entering waters vital to American defence would do so at their own peril, and compared the U-boats to rattlesnakes. The US Navy was now escorting convoys across much of the Atlantic and was in effect fighting an undeclared naval war with Germany. Roosevelt did not mention that the Greer had been tracking the submarine for hours and reporting its position to a British aircraft.",
              tr: "4 Eylül’de İzlanda açıklarında bir Alman denizaltısı ABD muhribi Greer’e torpil atınca Roosevelt bir radyo konuşmasında, Amerikan savunması için hayati sulara giren Mihver savaş gemilerinin bunun bedelini göze alması gerektiğini söyledi ve denizaltıları çıngıraklı yılanlara benzetti. ABD Donanması artık Atlas Okyanusu’nun büyük bölümünde konvoylara eşlik ediyor ve fiilen Almanya ile ilan edilmemiş bir deniz savaşı yürütüyordu. Roosevelt, Greer’in denizaltıyı saatlerdir izlediğini ve yerini bir İngiliz uçağına bildirdiğini ise söylemedi."
            },
            tags: ["sea", "dip"]
          },
          {
            d: "15",
            h: { en: "The Kyiv encirclement", tr: "Kiev kuşatma çemberi" },
            x: {
              en: "Guderian’s panzers, driving south, met Kleist’s, coming north, some 200 km east of Kyiv, trapping four Soviet armies that Stalin had forbidden to withdraw. Kyiv fell on 19 September, and by 26 September the Germans claimed some 665,000 prisoners, probably the largest haul of the war; the front commander, General Mikhail Kirponos, was killed trying to break out. From 24 September explosions set by the retreating Soviets destroyed much of Kyiv’s main street, the Khreshchatyk, and the Germans used the fires as a pretext for what followed.",
              tr: "Güneye inen Guderian’ın panzerleri, kuzeye çıkan Kleist’inkilerle Kiev’in 200 kilometre kadar doğusunda birleşti ve Stalin’in geri çekilmesini yasakladığı dört Sovyet ordusunu kapana kıstırdı. Kiev 19 Eylül’de düştü; 26 Eylül’e gelindiğinde Almanlar 665.000 kadar esir aldıklarını açıkladı, bu muhtemelen savaşın en büyük esir sayısıydı; cephe komutanı General Mihail Kirponos çemberi yarmaya çalışırken öldü. 24 Eylül’den itibaren geri çekilen Sovyetlerin yerleştirdiği patlayıcılar Kiev’in ana caddesi Kreşçatik’in büyük kısmını yıktı; Almanlar bu yangınları ardından gelecek olanlar için bahane olarak kullandı."
            },
            tags: ["east"]
          },
          {
            d: "27",
            h: { en: "Liberty Fleet Day", tr: "Liberty Filosu Günü" },
            x: {
              en: "Fourteen new cargo ships slid down the ways in American yards on a single day, led by the first Liberty ship, the SS Patrick Henry, launched at Baltimore. Built from standard parts, largely welded instead of riveted, by a workforce that would soon include many women, the ships at first took months to complete and by the end of 1942 only weeks. America’s yards would soon launch ships faster than the U-boats could sink them.",
              tr: "Amerikan tersanelerinde tek bir günde on dört yeni yük gemisi kızaktan indi; başı, Baltimore’da denize indirilen ilk Liberty gemisi SS Patrick Henry çekiyordu. Standart parçalarla, perçin yerine büyük ölçüde kaynakla ve kısa sürede pek çok kadının da katılacağı bir iş gücüyle inşa edilen bu gemilerin yapımı başta aylar sürüyordu, 1942 sonunda ise birkaç haftaya indi. Amerikan tersaneleri çok geçmeden denizaltıların batırabildiğinden daha hızlı gemi yapacaktı."
            },
            tags: ["sci", "sea", "home"]
          },
          {
            d: "29–30",
            h: { en: "Babi Yar", tr: "Babi Yar" },
            x: {
              en: "Posters had ordered the Jews of Kyiv to assemble on 29 September with documents, money and warm clothing, as if for resettlement. They were marched to the Babi Yar ravine on the edge of the city, made to undress and shot in groups by Sonderkommando 4a of Einsatzgruppe C, aided by German police battalions and Ukrainian auxiliary police. In two days the killers reported 33,771 victims, one of the largest single massacres of the Holocaust; over the next two years tens of thousands more, Jews, Roma, Soviet prisoners and others, were murdered at the same place.",
              tr: "Afişler Kiev Yahudilerine 29 Eylül’de belgeleri, paraları ve kalın giysileriyle, sanki başka bir yere yerleştirileceklermiş gibi toplanmalarını emretmişti. Şehrin kenarındaki Babi Yar vadisine yürütüldüler, soyunmaya zorlandılar ve Einsatzgruppe C’ye bağlı Sonderkommando 4a tarafından, Alman polis taburları ve Ukraynalı yardımcı polislerin desteğiyle gruplar hâlinde kurşuna dizildiler. Katiller iki günde 33.771 kurban bildirdi; bu, Holokost’un tek seferde gerçekleştirilen en büyük katliamlarından biriydi ve sonraki iki yılda aynı yerde on binlerce Yahudi, Roman, Sovyet esiri ve başka insan daha öldürüldü."
            },
            tags: ["hol", "east"]
          }
        ]
      },
      {
        m: 10,
        title: { en: "Typhoon", tr: "Tayfun" },
        intro: {
          en: "Germany launched Operation Typhoon against Moscow and destroyed huge Soviet forces in two pockets at Vyazma and Bryansk, and for a few days in mid-October the Soviet capital panicked. Romania took Odesa and massacred its Jews. Türkiye signed a trade agreement with Germany that promised chrome, while a Turkish ship carried food to starving Greece.",
          tr: "Almanya Moskova’ya karşı Tayfun Harekâtı’nı başlattı ve Vyazma ile Bryansk’taki iki kuşatma çemberinde büyük Sovyet kuvvetlerini yok etti; ekim ortasında birkaç gün boyunca Sovyet başkenti paniğe kapıldı. Romanya Odessa’yı aldı ve Yahudilerini katletti. Türkiye Almanya ile krom vaat eden bir ticaret anlaşması imzalarken bir Türk gemisi açlık çeken Yunanistan’a yiyecek taşıdı."
        },
        why: {
          en: "In October 1941 Germany came closer than ever to taking Moscow, and Hitler’s press chief announced that the war in the east was decided. Yet autumn rain and mud, stubborn resistance and fresh reserves slowed the advance. In the same weeks the deportation of German Jews to the east began, and the regime banned Jewish emigration from its territory.",
          tr: "Ekim 1941’de Almanya Moskova’yı almaya hiç olmadığı kadar yaklaştı; Hitler’in basın şefi doğudaki savaşın kazanıldığını ilan etti. Oysa sonbahar yağmurları ve çamur, inatçı direniş ve taze yedekler ilerleyişi yavaşlattı. Aynı haftalarda Alman Yahudilerinin doğuya sürülmesi başladı ve rejim kendi topraklarından Yahudi göçünü yasakladı."
        },
        events: [
          {
            d: "2",
            h: { en: "Operation Typhoon", tr: "Tayfun Harekâtı" },
            x: {
              en: "Army Group Centre, built up to almost 2 million men, attacked toward Moscow, while further south Guderian had struck already on 30 September. Within a week German pincers closed around Vyazma and Bryansk, trapping seven Soviet armies, and the Germans claimed more than 600,000 prisoners. For a moment the road to Moscow lay almost open.",
              tr: "Neredeyse 2 milyon askere çıkarılan Merkez Ordular Grubu Moskova’ya taarruz etti; daha güneyde Guderian 30 Eylül’de saldırıya geçmişti bile. Bir hafta içinde Alman kıskaçları Vyazma ve Bryansk çevresinde kapanarak yedi Sovyet ordusunu kuşattı; Almanlar 600.000’i aşkın esir aldıklarını açıkladı. Bir an için Moskova yolu neredeyse açık kaldı."
            },
            tags: ["east"]
          },
          {
            d: "9",
            h: { en: "The Clodius chrome agreement", tr: "Clodius krom anlaşması" },
            x: {
              en: "In Ankara, Türkiye signed a trade agreement with a German delegation led by the trade negotiator Karl Clodius. Once its contract to sell all its chrome to Britain expired in January 1943, Türkiye would sell Germany up to 90,000 tons of chrome ore a year in 1943 and 1944, a raw material vital to the German arms industry, in exchange for German weapons and industrial goods. In the same weeks two Turkish generals, Hüseyin Hüsnü Emir Erkilet and Ali Fuat Erden, toured occupied Ukraine and the Crimea as guests of the Wehrmacht and were received by Hitler, a visit that fed Allied suspicions.",
              tr: "Ankara’da Türkiye, Alman ticaret müzakerecisi Karl Clodius başkanlığındaki bir heyetle bir ticaret anlaşması imzaladı. Bütün kromunu İngiltere’ye satmayı öngören sözleşmesi Ocak 1943’te sona erdikten sonra Türkiye, Alman silah sanayii için hayati bir hammadde olan krom cevherinden 1943 ve 1944’te Almanya’ya yılda 90.000 tona kadar satacak, karşılığında Alman silahları ve sanayi malları alacaktı. Aynı haftalarda iki Türk generali, Hüseyin Hüsnü Emir Erkilet ile Ali Fuat Erden, Wehrmacht’ın konuğu olarak işgal altındaki Ukrayna’yı ve Kırım’ı gezdi ve Hitler tarafından kabul edildi; bu ziyaret Müttefiklerin kuşkularını besledi."
            },
            tags: ["tr", "sci", "dip"]
          },
          {
            d: "13",
            h: { en: "The Kurtuluş reaches Piraeus", tr: "Kurtuluş vapuru Pire’de" },
            x: {
              en: "The Turkish steamer Kurtuluş, which had sailed from Istanbul on 6 October with food aid organised by the Turkish Red Crescent, unloaded its first cargo for occupied Greece at Piraeus. Axis requisitioning and the British blockade had brought famine to Greece, and Britain, which blockaded occupied Europe, made an exception for these Turkish ships. That winter tens of thousands of people died of hunger in Athens and Piraeus alone.",
              tr: "Kızılay’ın düzenlediği yiyecek yardımıyla 6 Ekim’de İstanbul’dan yola çıkan Türk vapuru Kurtuluş, işgal altındaki Yunanistan için taşıdığı ilk yükü Pire’de boşalttı. Mihver’in gıdalara el koyması ve İngiliz ablukası Yunanistan’da kıtlığa yol açmıştı; işgal altındaki Avrupa’yı abluka altında tutan İngiltere, bu Türk gemileri için bir istisna tanıdı. O kış yalnız Atina ve Pire’de on binlerce kişi açlıktan öldü."
            },
            tags: ["tr", "home"]
          },
          {
            d: "15",
            h: { en: "Deportations from the Reich", tr: "Reich’tan sürgünler" },
            x: {
              en: "The first train left Vienna for the Łódź ghetto, followed by trains from Prague, Berlin, Cologne, Frankfurt, Hamburg and Luxembourg; within three weeks some 20,000 Jews, and about 5,000 Roma from Austria, had been deported there. On 23 October Himmler banned all Jewish emigration from German-controlled territory. The deportees arrived in an overcrowded, starving ghetto, and many of them were murdered at Chełmno in 1942.",
              tr: "İlk tren Viyana’dan Łódź gettosuna hareket etti; onu Prag’dan, Berlin’den, Köln’den, Frankfurt’tan, Hamburg’dan ve Lüksemburg’dan kalkan trenler izledi ve üç hafta içinde oraya 20.000 kadar Yahudi ile Avusturya’dan 5.000 kadar Roman sürüldü. 23 Ekim’de Himmler, Alman denetimindeki topraklardan her türlü Yahudi göçünü yasakladı. Sürgünler aşırı kalabalık ve açlık çeken bir gettoya vardı; birçoğu 1942’de Chełmno’da öldürüldü."
            },
            tags: ["hol", "home"]
          },
          {
            d: "15–16",
            h: { en: "Panic in Moscow", tr: "Moskova’da panik" },
            x: {
              en: "On 15 October the State Defence Committee ordered the government and foreign embassies to leave for Kuibyshev on the Volga. The next day rumours that Stalin had fled set off panic; officials burned files, factories closed, shops were looted and crowds jammed the roads and stations leading east. Stalin stayed in the Kremlin, a state of siege was declared on 19 October, and order was restored by the NKVD and by the sight of fresh troops, among them divisions brought from the Far East.",
              tr: "15 Ekim’de Devlet Savunma Komitesi hükümetin ve yabancı büyükelçiliklerin Volga kıyısındaki Kuybişev’e taşınmasını emretti. Ertesi gün Stalin’in kaçtığı söylentisi paniğe yol açtı; memurlar evrak yaktı, fabrikalar kapandı, dükkânlar yağmalandı, doğuya giden yollar ve istasyonlar insanla doldu. Stalin Kremlin’de kaldı, 19 Ekim’de kuşatma hâli ilan edildi; düzeni NKVD ile aralarında Uzak Doğu’dan getirilen tümenlerin de bulunduğu taze birliklerin görüntüsü yeniden sağladı."
            },
            tags: ["east", "home"]
          },
          {
            d: "16",
            h: { en: "Odesa", tr: "Odessa" },
            x: {
              en: "After a 73-day siege, Soviet forces evacuated Odesa by sea, and Romanian troops entered the city on 16 October. When a delayed-action bomb destroyed the Romanian headquarters on 22 October, killing dozens of officers, Antonescu ordered savage reprisals; over the following days Romanian troops, with German help, shot, hanged or burned alive between 25,000 and 34,000 Jews, many of them locked in warehouses at Dalnik that were set on fire. Most of the city’s surviving Jews were later deported to camps in Transnistria, where tens of thousands more died.",
              tr: "73 günlük bir kuşatmanın ardından Sovyet kuvvetleri Odessa’yı deniz yoluyla tahliye etti ve Romen birlikleri 16 Ekim’de şehre girdi. 22 Ekim’de gecikmeli bir bomba Romen karargâhını havaya uçurup onlarca subayı öldürünce Antonescu vahşi misillemeler emretti; sonraki günlerde Romen birlikleri Alman yardımıyla 25.000 ile 34.000 arasında Yahudiyi kurşuna dizdi, astı ya da diri diri yaktı, birçoğu Dalnik’te ateşe verilen depolara kilitlenmişti. Şehirde hayatta kalan Yahudilerin çoğu daha sonra Transnistria’daki kamplara sürüldü ve orada on binlercesi daha öldü."
            },
            tags: ["hol", "east"]
          },
          {
            d: "18",
            h: { en: "Tōjō takes power in Tokyo", tr: "Tokyo’da Tōjō iktidarda" },
            x: {
              en: "After Prince Konoe failed to reach a settlement with Washington, General Hideki Tōjō, the army minister who opposed any withdrawal from China, became prime minister of Japan. The same day Tokyo police arrested Richard Sorge, a German journalist who had spied for the Soviet Union for eight years; his reports that Japan would strike south rather than attack Siberia had reached Moscow in the preceding weeks. Stalin was already moving divisions from the Far East to defend Moscow.",
              tr: "Prens Konoe Washington’la bir uzlaşmaya varamayınca, Çin’den her türlü çekilmeye karşı çıkan Ordu Bakanı General Hideki Tōjō Japonya başbakanı oldu. Aynı gün Tokyo polisi, sekiz yıldır Sovyetler Birliği için casusluk yapan Alman gazeteci Richard Sorge’yi tutukladı; Japonya’nın Sibirya’ya saldırmak yerine güneye yöneleceğini bildiren raporları önceki haftalarda Moskova’ya ulaşmıştı. Stalin, Moskova’yı savunmak için Uzak Doğu’dan tümenler getirmeye zaten başlamıştı."
            },
            tags: ["pac", "dip", "asia"]
          },
          {
            d: "31",
            h: { en: "The Reuben James", tr: "Reuben James" },
            x: {
              en: "On 17 October a U-boat had torpedoed the US destroyer Kearny while she was escorting a convoy south of Iceland, killing 11 sailors. On 31 October U-552 sank the destroyer Reuben James west of Iceland, the first American warship lost in the war, and 100 of her crew died. The United States was still officially at peace.",
              tr: "17 Ekim’de bir denizaltı, İzlanda’nın güneyinde bir konvoya eşlik eden ABD muhribi Kearny’yi torpillemiş ve 11 denizci ölmüştü. 31 Ekim’de U-552, İzlanda’nın batısında Reuben James muhribini batırdı; savaşta kaybedilen ilk Amerikan savaş gemisiydi bu ve mürettebattan 100 kişi öldü. Birleşik Devletler resmen hâlâ barış içindeydi."
            },
            tags: ["sea", "dip"]
          }
        ]
      },
      {
        m: 11,
        title: { en: "At the Gates of Moscow", tr: "Moskova Kapılarında" },
        intro: {
          en: "Stalin reviewed a parade in Red Square with German armies less than 100 km away, and the troops marched straight to the front. The frost came, the German advance crept to within some 30 km of the Kremlin, and in the south the Red Army took back Rostov. In the desert Britain launched Crusader to relieve Tobruk, and the United States extended Lend-Lease to the Soviet Union.",
          tr: "Alman orduları 100 kilometreden daha yakındayken Stalin Kızıl Meydan’da bir geçit törenini selamladı ve birlikler meydandan doğrudan cepheye yürüdü. Kış bastırdı, Alman ilerleyişi sürüne sürüne Kremlin’in 30 kilometre kadar yakınına ulaştı; güneyde Kızıl Ordu Rostov’u geri aldı. Çölde İngiltere Tobruk’u kurtarmak için Crusader Harekâtı’nı başlattı, ABD de Ödünç Verme ve Kiralama kapsamını Sovyetler Birliği’ne genişletti."
        },
        why: {
          en: "November 1941 was the month the German offensive ran out of strength; frost, exhaustion and failing supplies left Army Group Centre stranded at Moscow’s edge, and at Rostov the Wehrmacht made its first significant retreat. In Berlin the armaments minister warned Hitler that the war could no longer be won militarily, while in the east the shooting of German Jews deported to the Baltic began.",
          tr: "Kasım 1941, Alman taarruzunun gücünün tükendiği aydı; don, bitkinlik ve aksayan ikmal Merkez Ordular Grubu’nu Moskova’nın eşiğinde çaresiz bıraktı ve Rostov’da Wehrmacht ilk ciddi geri çekilmesini yaşadı. Berlin’de Silahlanma Bakanı Hitler’i savaşın artık askerî yollarla kazanılamayacağı konusunda uyarırken doğuda Baltık’a sürülen Alman Yahudilerinin kurşuna dizilmesi başladı."
        },
        events: [
          {
            d: "6–7",
            h: { en: "The parade in Red Square", tr: "Kızıl Meydan’da geçit töreni" },
            x: {
              en: "On the eve of the anniversary of the revolution, Stalin spoke to party leaders in the Mayakovskaya metro station, deep underground. The next morning, in falling snow, he reviewed a parade in Red Square and urged the troops to take heart from the great commanders of Russia’s past, from Alexander Nevsky to Kutuzov; many units marched straight on to the front. Filmed and shown across the country, the parade told Soviet citizens and the world that Moscow would be defended.",
              tr: "Devrimin yıl dönümü arifesinde Stalin, yerin derinliklerindeki Mayakovskaya metro istasyonunda parti yöneticilerine seslendi. Ertesi sabah yağan kar altında Kızıl Meydan’da bir geçit törenini selamladı ve askerlere Aleksandr Nevski’den Kutuzov’a Rusya’nın geçmişteki büyük komutanlarından güç almaları çağrısında bulundu; birliklerin çoğu meydandan doğrudan cepheye yürüdü. Filme alınıp bütün ülkede gösterilen tören, Sovyet yurttaşlarına ve dünyaya Moskova’nın savunulacağını söylüyordu."
            },
            tags: ["east", "home"]
          },
          {
            d: "7",
            h: { en: "Lend-Lease for the Soviet Union", tr: "Sovyetler Birliği’ne Lend-Lease" },
            x: {
              en: "Roosevelt declared the defence of the Soviet Union vital to the defence of the United States, making it eligible for Lend-Lease; an interest-free credit of one billion dollars had already been offered. The aid followed the protocol signed in Moscow on 1 October by Lord Beaverbrook and Averell Harriman, which promised the Soviets some 400 aircraft and 500 tanks a month. On 10 November, speaking in London, Churchill called Lend-Lease “the most unsordid act in the whole of recorded history”.",
              tr: "Roosevelt, Sovyetler Birliği’nin savunmasını ABD’nin savunması için hayati ilan ederek onu Ödünç Verme ve Kiralama (Lend-Lease) kapsamına aldı; bir milyar dolarlık faizsiz bir kredi zaten teklif edilmişti. Yardım, 1 Ekim’de Lord Beaverbrook ile Averell Harriman’ın Moskova’da imzaladığı ve Sovyetlere ayda 400 kadar uçak ile 500 tank vaat eden protokolün ardından geliyordu. 10 Kasım’da Londra’da konuşan Churchill, Lend-Lease’i “kayda geçmiş bütün tarihin en çıkar gözetmeyen eylemi” diye niteledi."
            },
            tags: ["dip", "sci", "east"]
          },
          {
            d: "13",
            h: { en: "Three blows at sea", tr: "Denizde üç darbe" },
            x: {
              en: "The carrier Ark Royal, torpedoed by U-81 near Gibraltar, sank on 14 November with the loss of one man. Off Western Australia on 19 November the cruiser HMAS Sydney and the disguised German raider Kormoran sank each other; all 645 men aboard Sydney were lost, while most of Kormoran’s crew survived. On 25 November U-331 torpedoed the battleship Barham off Egypt, and she capsized and blew up, killing 862 men.",
              tr: "Cebelitarık yakınlarında U-81’in torpillediği Ark Royal uçak gemisi 14 Kasım’da battı; yalnızca bir kişi öldü. 19 Kasım’da Batı Avustralya açıklarında HMAS Sydney kruvazörü ile kılık değiştirmiş Alman akıncı gemisi Kormoran birbirini batırdı; Sydney’deki 645 kişinin tamamı kaybolurken Kormoran mürettebatının çoğu kurtuldu. 25 Kasım’da U-331 Mısır açıklarında Barham zırhlısını torpilledi; gemi alabora olup infilak etti ve 862 kişi öldü."
            },
            tags: ["sea", "med"]
          },
          {
            d: "15",
            h: { en: "The offensive runs out of strength; Rostov lost", tr: "Taarruzun gücü tükeniyor; Rostov elden çıkıyor" },
            x: {
              en: "When the ground froze, Army Group Centre resumed its advance on Moscow, and by the end of the month panzer spearheads north-west of the city were within about 30 km of the Kremlin, though in the south Guderian failed to take Tula. Further south Kleist’s panzers captured Rostov-on-Don on 21 November, only to be driven out by a Soviet counter-attack across the frozen Don on 29 November; it was the first time the Wehrmacht had given up a major city, and Field Marshal Gerd von Rundstedt, who ordered the retreat against Hitler’s wishes, was dismissed. German soldiers still lacked winter clothing, and on 29 November the armaments minister Fritz Todt told Hitler that the war could no longer be won by military means.",
              tr: "Toprak donunca Merkez Ordular Grubu Moskova’ya ilerleyişini yeniden başlattı ve ay sonunda şehrin kuzeybatısındaki panzer öncüleri Kremlin’e 30 kilometre kadar yaklaştı; ama güneyde Guderian Tula’yı alamadı. Daha güneyde Kleist’in panzerleri 21 Kasım’da Rostov’u ele geçirdi, fakat 29 Kasım’da donmuş Don’u aşan bir Sovyet karşı taarruzuyla şehirden atıldı; Wehrmacht ilk kez büyük bir şehri bırakıyordu ve geri çekilmeyi Hitler’in isteğine rağmen emreden Mareşal Gerd von Rundstedt görevden alındı. Alman askerlerinin hâlâ kışlık giysileri yoktu; 29 Kasım’da Silahlanma Bakanı Fritz Todt Hitler’e savaşın artık askerî yollarla kazanılamayacağını söyledi."
            },
            tags: ["east", "sci"]
          },
          {
            d: "18",
            h: { en: "Operation Crusader", tr: "Crusader Harekâtı" },
            x: {
              en: "The new British Eighth Army attacked in Libya to relieve Tobruk. Weeks of confused and costly tank battles followed around Sidi Rezegh, and Rommel’s raid toward the Egyptian frontier briefly threw the British command into turmoil. The Tobruk garrison linked up with New Zealand troops on 27 November, and in early December Rommel, short of tanks and fuel, fell back westward and the siege was lifted.",
              tr: "Yeni kurulan İngiliz 8. Ordusu Tobruk’u kurtarmak için Libya’da taarruza geçti. Sidi Rezegh çevresinde haftalarca karmakarışık ve kanlı tank muharebeleri yaşandı; Rommel’in Mısır sınırına doğru yaptığı akın İngiliz komutanlığını bir süre kargaşaya sürükledi. Tobruk garnizonu 27 Kasım’da Yeni Zelandalı birliklerle birleşti; aralık başında tankı ve yakıtı azalan Rommel batıya çekildi ve kuşatma kalktı."
            },
            tags: ["med"]
          },
          {
            d: "20",
            h: { en: "125 grams of bread", tr: "125 gram ekmek" },
            x: {
              en: "In besieged Leningrad the bread ration fell to 250 grams a day for workers and 125 grams for everyone else, and the bread itself was bulked out with cellulose and other fillers. On 22 November the first lorries crossed the newly frozen Lake Ladoga on the ice road that people called the Road of Life. In December some 50,000 people died in the city, most of them from hunger.",
              tr: "Kuşatma altındaki Leningrad’da ekmek tayını işçiler için günde 250 grama, geri kalan herkes için 125 grama düştü; ekmeğin kendisi de selüloz ve başka katkılarla hacimlendiriliyordu. 22 Kasım’da ilk kamyonlar, yeni donmuş Ladoga Gölü üzerinde halkın Hayat Yolu adını verdiği buz yolundan geçti. Aralıkta şehirde, çoğu açlıktan olmak üzere 50.000 kadar insan öldü."
            },
            tags: ["east", "home"]
          },
          {
            d: "24–30",
            h: { en: "Theresienstadt, Kaunas, Rumbula", tr: "Theresienstadt, Kaunas, Rumbula" },
            x: {
              en: "On 24 November the first transport of Czech Jews reached Theresienstadt, a garrison town north of Prague that the SS would present to the world as a model ghetto for the elderly and privileged. The next day, and again on 29 November, nearly 5,000 Jews deported from Berlin, Munich, Frankfurt, Vienna and Breslau were shot on arrival at the Ninth Fort in Kaunas. On 30 November and 8 December SS and police units under Friedrich Jeckeln, with Latvian auxiliaries, marched some 25,000 Jews from the Riga ghetto to the Rumbula forest and shot them, together with about 1,000 Jews who had just arrived from Berlin.",
              tr: "24 Kasım’da Çek Yahudilerinin ilk kafilesi, Prag’ın kuzeyinde, SS’in dünyaya yaşlılar ve ayrıcalıklılar için örnek bir getto diye tanıtacağı Theresienstadt garnizon kasabasına vardı. Ertesi gün ve 29 Kasım’da Berlin’den, Münih’ten, Frankfurt’tan, Viyana’dan ve Breslau’dan sürülen 5.000’e yakın Yahudi, Kaunas’taki Dokuzuncu Kale’de varır varmaz kurşuna dizildi. 30 Kasım’da ve 8 Aralık’ta Friedrich Jeckeln komutasındaki SS ve polis birlikleri, Letonyalı yardımcılarla birlikte Riga gettosundan 25.000 kadar Yahudiyi Rumbula ormanına yürütüp kurşuna dizdi; aralarında Berlin’den yeni gelmiş 1.000 kadar Yahudi de vardı."
            },
            tags: ["hol", "east"]
          },
          {
            d: "26",
            h: { en: "The Hull note; the carriers sail", tr: "Hull notası; uçak gemileri yola çıkıyor" },
            x: {
              en: "Secretary of State Cordell Hull handed Japan’s envoys a note setting out American terms for a settlement, including the withdrawal of all Japanese forces from China and Indochina. Tokyo treated it as an ultimatum. The same day six Japanese aircraft carriers sailed in secret from Hitokappu Bay in the Kuril Islands toward Hawaii, under orders that could still be recalled if the talks succeeded, and on 1 December an imperial conference confirmed the decision for war.",
              tr: "Dışişleri Bakanı Cordell Hull, Japon elçilerine bir uzlaşma için Amerikan koşullarını, bu arada bütün Japon kuvvetlerinin Çin’den ve Çinhindi’nden çekilmesini öngören bir nota verdi. Tokyo bunu bir ültimatom olarak gördü. Aynı gün altı Japon uçak gemisi, görüşmeler başarılı olursa geri çağrılabilecekleri bir emirle Kuril Adaları’ndaki Hitokappu Körfezi’nden gizlice Havai’ye doğru yola çıktı; 1 Aralık’ta bir imparatorluk konferansı savaş kararını onayladı."
            },
            tags: ["pac", "dip", "asia"]
          }
        ]
      },
      {
        m: 12,
        title: { en: "The World at War", tr: "Dünya Savaşta" },
        intro: {
          en: "In the first week of December the Red Army struck back before Moscow, and Japan attacked the United States and the British Empire across the Pacific in a single day. Hitler declared war on the United States. In occupied Poland the first death camp began killing with gas at Chełmno.",
          tr: "Aralığın ilk haftasında Kızıl Ordu Moskova önünde karşı taarruza geçti, Japonya da tek bir günde Pasifik’in dört bir yanında ABD’ye ve İngiliz İmparatorluğu’na saldırdı. Hitler ABD’ye savaş ilan etti. İşgal altındaki Polonya’da ilk ölüm kampı Chełmno’da gazla öldürmeye başladı."
        },
        why: {
          en: "December 1941 turned a European war into a truly global one and brought together the American industry, Soviet manpower and British determination that would eventually defeat the Axis. For Europe’s Jews it was a turning point too; the start of gassing at Chełmno and Hitler’s words to his party leaders days after Pearl Harbor mark, for many historians, the decision to murder them all.",
          tr: "Aralık 1941, bir Avrupa savaşını gerçekten küresel bir savaşa dönüştürdü ve eninde sonunda Mihver’i yenecek olan Amerikan sanayisini, Sovyet insan gücünü ve İngiliz kararlılığını bir araya getirdi. Avrupa Yahudileri için de bir dönüm noktasıydı; Chełmno’da gazla öldürmenin başlaması ve Hitler’in Pearl Harbor’dan birkaç gün sonra parti yöneticilerine söyledikleri, birçok tarihçiye göre hepsini öldürme kararına işaret eder."
        },
        events: [
          {
            d: "3",
            h: { en: "Lend-Lease for Türkiye", tr: "Türkiye’ye Lend-Lease" },
            x: {
              en: "Roosevelt declared the defence of Türkiye vital to the defence of the United States, making it directly eligible for Lend-Lease aid. For Ankara, American weapons offered a way to modernise its army without entering the war. Four days later the United States itself was at war.",
              tr: "Roosevelt, Türkiye’nin savunmasını ABD’nin savunması için hayati ilan ederek onu Ödünç Verme ve Kiralama yardımından doğrudan yararlanabilir hâle getirdi. Ankara için Amerikan silahları, savaşa girmeden ordusunu modernleştirmenin bir yoluydu. Dört gün sonra ABD’nin kendisi savaştaydı."
            },
            tags: ["tr", "dip"]
          },
          {
            d: "5–6",
            h: { en: "The counter-offensive before Moscow", tr: "Moskova önünde karşı taarruz" },
            x: {
              en: "In temperatures that fell below −30 °C, Soviet forces under Georgy Zhukov attacked both flanks of the German salient around Moscow with fresh divisions, some of them brought from Siberia and Central Asia. Over the following weeks the exhausted Germans were thrown back by 100–250 km in places; Kalinin was retaken on 16 December and Kaluga on 30 December. On 19 December Hitler dismissed the army’s commander-in-chief, Walther von Brauchitsch, took command of the army himself and forbade further retreats.",
              tr: "Sıcaklığın −30 °C’nin altına düştüğü günlerde Georgi Jukov komutasındaki Sovyet kuvvetleri, bir kısmı Sibirya’dan ve Orta Asya’dan getirilmiş taze tümenlerle Moskova çevresindeki Alman çıkıntısının iki kanadına saldırdı. Bitkin Almanlar sonraki haftalarda yer yer 100–250 kilometre geri atıldı; Kalinin 16 Aralık’ta, Kaluga 30 Aralık’ta geri alındı. 19 Aralık’ta Hitler, Kara Kuvvetleri Başkomutanı Walther von Brauchitsch’i görevden aldı, ordunun komutasını bizzat üstlendi ve yeni geri çekilmeleri yasakladı."
            },
            tags: ["east"]
          },
          {
            d: "7",
            h: { en: "Pearl Harbor", tr: "Pearl Harbor" },
            x: {
              en: "Shortly before 8 a.m. on Sunday, local time, some 350 aircraft from six Japanese carriers attacked the US Pacific Fleet at Pearl Harbor in two waves. They sank or disabled eight battleships, among them the Arizona, which blew up with 1,177 of her crew, destroyed some 188 aircraft and killed 2,403 Americans. But the fleet’s aircraft carriers were at sea, and the oil tanks and repair yards were left largely intact. The next day Roosevelt began his address to Congress with the words “Yesterday, December 7th, 1941—a date which will live in infamy—the United States of America was suddenly and deliberately attacked…”",
              tr: "Pazar sabahı yerel saatle 08.00’den kısa süre önce, altı Japon uçak gemisinden kalkan 350 kadar uçak iki dalga hâlinde Pearl Harbor’daki ABD Pasifik Filosu’na saldırdı. Sekiz zırhlıyı batırdılar ya da saf dışı bıraktılar, bunlardan Arizona mürettebatından 1.177 kişiyle birlikte infilak etti; 188 kadar uçak yok edildi ve 2.403 Amerikalı öldü. Ama filonun uçak gemileri denizdeydi, akaryakıt tankları ve tersaneler de büyük ölçüde sağlam kaldı. Ertesi gün Roosevelt Kongre’deki konuşmasına “Dün, 7 Aralık 1941 —utançla anılacak bir tarih— Amerika Birleşik Devletleri ani ve kasıtlı bir saldırıya uğradı…” sözleriyle başladı."
            },
            tags: ["pac", "sea", "air"]
          },
          {
            d: "8",
            h: { en: "Japan strikes across Asia", tr: "Japonya Asya’nın dört bir yanında saldırıyor" },
            x: {
              en: "About an hour before the first bombs fell on Pearl Harbor, Japanese troops began landing at Kota Bharu in northern Malaya, and soon afterwards in southern Thailand; on the same day, across the date line, Japanese aircraft bombed Hong Kong, Singapore, Guam, Wake and the Philippines, where they destroyed much of the American air force on the ground at Clark Field. Hong Kong surrendered on Christmas Day after a fierce defence by British, Canadian, Indian and local troops, and atrocities against the wounded and nurses followed. Wake fell on 23 December, and in the Philippines Japanese armies landed at Lingayen Gulf on 22 December, forcing MacArthur to pull back into the Bataan peninsula.",
              tr: "Pearl Harbor’a ilk bombalar düşmeden yaklaşık bir saat önce Japon birlikleri Malaya’nın kuzeyindeki Kota Bharu’ya, kısa süre sonra da Tayland’ın güneyine çıkarma yapmaya başladı; tarih değiştirme çizgisinin öte yanında aynı gün Japon uçakları Hong Kong’u, Singapur’u, Guam’ı, Wake’i ve Filipinler’i bombaladı, Clark Field’da Amerikan hava gücünün büyük kısmını yerde yok etti. İngiliz, Kanadalı, Hintli ve yerel birliklerin çetin savunmasının ardından Hong Kong Noel günü teslim oldu; bunu yaralılara ve hemşirelere karşı işlenen vahşet izledi. Wake 23 Aralık’ta düştü; Filipinler’de ise Japon orduları 22 Aralık’ta Lingayen Körfezi’ne çıktı ve MacArthur’u Bataan Yarımadası’na çekilmeye zorladı."
            },
            tags: ["pac", "asia"]
          },
          {
            d: "8",
            h: { en: "Chełmno", tr: "Chełmno" },
            x: {
              en: "At Chełmno, a village north-west of Łódź, an SS unit began murdering Jews brought from the surrounding towns in specially built gas vans. It was the first fixed site in occupied Poland set up for killing with gas. In January the victims would include Roma from the Łódź ghetto and then the ghetto’s Jews; by 1945 at least 150,000 people had been murdered there.",
              tr: "Łódź’un kuzeybatısındaki Chełmno köyünde bir SS birliği, çevre kasabalardan getirilen Yahudileri özel olarak yapılmış gaz kamyonlarında öldürmeye başladı. Burası, işgal altındaki Polonya’da gazla öldürmek için kurulan ilk sabit tesisti. Ocakta kurbanlar arasına Łódź gettosundaki Romanlar, ardından gettonun Yahudileri katılacaktı; 1945’e kadar burada en az 150.000 kişi öldürüldü."
            },
            tags: ["hol"]
          },
          {
            d: "10",
            h: { en: "Prince of Wales and Repulse sunk", tr: "Prince of Wales ve Repulse batırılıyor" },
            x: {
              en: "Off the east coast of Malaya, Japanese naval bombers and torpedo planes flying from Indochina sank the battleship Prince of Wales and the battlecruiser Repulse, which had sailed without air cover to attack the invasion convoys; 840 men died. It was the first time capital ships at sea had been sunk by air attack alone. Churchill later wrote that in all the war he never received a more direct shock.",
              tr: "Malaya’nın doğu kıyısı açıklarında, Çinhindi’nden kalkan Japon deniz bombardıman ve torpil uçakları, çıkarma konvoylarına saldırmak üzere hava koruması olmadan yola çıkmış olan Prince of Wales zırhlısını ve Repulse muharebe kruvazörünü batırdı; 840 kişi öldü. Denizdeki büyük savaş gemileri ilk kez yalnızca hava saldırısıyla batırılıyordu. Churchill daha sonra bütün savaş boyunca bundan daha doğrudan bir sarsıntı yaşamadığını yazacaktı."
            },
            tags: ["sea", "pac", "air"]
          },
          {
            d: "11",
            h: { en: "Hitler declares war on America", tr: "Hitler Amerika’ya savaş ilan ediyor" },
            x: {
              en: "In a speech to the Reichstag, Hitler declared war on the United States, and Mussolini followed the same day. The Tripartite Pact did not oblige him to do so, since Japan had attacked rather than been attacked, and the decision spared Roosevelt the task of persuading Americans to fight Germany as well as Japan. The next day, according to Goebbels’s diary, Hitler told the party’s regional leaders that, since the world war had come, the destruction of the Jews must be its necessary consequence.",
              tr: "Hitler Reichstag’da yaptığı konuşmada ABD’ye savaş ilan etti; Mussolini de aynı gün onu izledi. Japonya saldırıya uğramamış, bizzat saldırmış olduğu için Üçlü Pakt Hitler’i buna zorlamıyordu; karar, Roosevelt’i Amerikalıları Japonya’nın yanı sıra Almanya ile de savaşmaya ikna etme zahmetinden kurtardı. Goebbels’in günlüğüne göre Hitler ertesi gün parti bölge liderlerine, dünya savaşı geldiğine göre Yahudilerin yok edilmesinin bunun zorunlu sonucu olması gerektiğini söyledi."
            },
            tags: ["dip", "hol"]
          },
          {
            d: "18–20",
            h: { en: "Home fronts in winter", tr: "Kışın cephe gerisi" },
            x: {
              en: "On 18 December Britain’s parliament passed a law making unmarried women aged 20 to 30 liable to be called up for the auxiliary services, civil defence or war industry, a step no other Western democracy took during the war. In Germany, on 20 December, Goebbels appealed for fur and woollen clothing for soldiers freezing on the Eastern Front, an admission that the army had not been equipped for winter. In Leningrad, in the Warsaw ghetto and in occupied Greece, meanwhile, people were dying of hunger.",
              tr: "18 Aralık’ta İngiliz parlamentosu, 20–30 yaş arasındaki bekâr kadınları yardımcı askerî hizmetlere, sivil savunmaya ya da savaş sanayisine çağrılabilir kılan bir yasa çıkardı; savaş boyunca başka hiçbir Batılı demokrasi bu adımı atmadı. Almanya’da ise 20 Aralık’ta Goebbels, Doğu Cephesi’nde donan askerler için kürk ve yün giysi bağışı çağrısında bulundu; bu, ordunun kışa hazırlıksız yakalandığının itirafıydı. Bu sırada Leningrad’da, Varşova gettosunda ve işgal altındaki Yunanistan’da insanlar açlıktan ölüyordu."
            },
            tags: ["home"]
          }
        ]
      }
    ]
  });
})();
