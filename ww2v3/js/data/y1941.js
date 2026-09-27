/* The Second World War, month by month — 1941 (DATA-B). ES5, IIFE, loads in any order. */
(function () {
  var W = window.WW2 = window.WW2 || {};
  W.years = W.years || [];
  W.years.push({
    y: 1941,
    title: { en: "The War Becomes a World War", tr: "Savaş Dünya Savaşına Dönüşüyor" },
    intro: {
      en: "In 1941 the war burst out of Europe. Britain, alone at the start of the year, gained two giant partners when Hitler invaded the Soviet Union in June and Japan attacked the United States in December. Behind the German lines in the east, the murder of Europe’s Jews became systematic, first with bullets and then with gas. Türkiye, squeezed between the warring blocs, signed treaties with both sides and stayed out of the fighting.",
      tr: "1941’de savaş Avrupa’nın sınırlarını aştı. Yılın başında yalnız kalan İngiltere, haziranda Hitler’in Sovyetler Birliği’ne, aralıkta da Japonya’nın Amerika Birleşik Devletleri’ne saldırmasıyla iki dev ortak kazandı. Doğuda Alman cephesinin gerisinde Avrupa Yahudilerinin katli önce kurşunla, sonra gazla sistemli bir hâl aldı. Savaşan iki blok arasında sıkışan Türkiye her iki tarafla da anlaşmalar imzaladı ve savaşın dışında kalmayı başardı."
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
              tr: "Roosevelt, daha önce hiç gemi yapmamış işçilerin bile birleştirebileceği kadar basit 200 standart yük gemisinin inşası için acil bir program açıkladı. Başta çirkin ördek yavrusu diye küçümsenen Liberty gemileri binlercesi birden üretildi, 1945’e kadar 2.710 tane, ve Müttefiklerin savaşının büyük bölümünü okyanusların öte yakasına taşıdı."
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
              tr: "Anhui’nin güneyinde Milliyetçi birlikler, Çan Kay-şek’in emriyle kuzeye çekilen Komünist Yeni Dördüncü Ordu’nun yaklaşık 9.000 kişilik karargâh kolunu kuşattı. Bir haftalık çarpışmada bunların çoğu öldürüldü, dağıtıldı ya da esir alındı; komutan Ye Ting tutsak düştü ve Çan 17 Ocak’ta ordunun lağvedildiğini ilan etti. Olay, Japonya’ya karşı Milliyetçilerle Komünistler arasındaki gerçek işbirliğini sona erdirdi; yine de açık iç savaş Japonya’nın yenilgisinin sonrasına ertelendi."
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
            h: { en: "Battleships loose in the Atlantic", tr: "Muharebe gemileri Atlas Okyanusu’nda" },
            x: {
              en: "The battleships Scharnhorst and Gneisenau slipped through the gap between Iceland and the Faroes into the open Atlantic. In eight weeks of raiding, Operation Berlin, they sank or captured 22 merchant ships before reaching Brest on 22 March. Together with the U-boats and long-range Focke-Wulf Condor bombers, they made early 1941 one of the most dangerous periods of the Battle of the Atlantic.",
              tr: "Scharnhorst ve Gneisenau muharebe gemileri İzlanda ile Faroe Adaları arasındaki geçitten açık Atlas Okyanusu’na sızdı. Berlin Harekâtı adı verilen sekiz haftalık akınlarında 22 ticaret gemisini batırdılar ya da ele geçirdiler ve 22 Mart’ta Brest’e ulaştılar. Denizaltılar (U-botları) ve uzun menzilli Focke-Wulf Condor uçaklarıyla birlikte 1941’in ilk aylarını Atlantik Muharebesi’nin en tehlikeli dönemlerinden biri hâline getirdiler."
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
              tr: "8 Şubat’ta Temsilciler Meclisi, Ödünç Verme ve Kiralama yasa tasarısını 165’e karşı 260 oyla kabul etti. Ertesi akşam Churchill, Atlantik’in iki yakasında dinlenen bir radyo konuşmasında Amerikalılara İngiltere’nin onların ordularına değil silahlarına ihtiyaç duyduğunu söyledi, “Bize aletleri verin, işi biz bitiririz.” Senato’daki tartışma bir ay daha sürdü."
            },
            tags: ["dip", "home"]
          },
          {
            d: "12",
            h: { en: "Rommel lands at Tripoli", tr: "Rommel Trablusgarp’a çıkıyor" },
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
          tr: "Roosevelt’in Lend-Lease yasasını imzalamasıyla Amerika, demokrasilerin cephaneliği olduğunu yalnız sözle değil yasayla da ilan etti. Balkanlarda düğüm sıkılaştı; Bulgaristan Mihver’e katıldı, Hitler İnönü’ye mektup yazdı, Yugoslavya ise Hitler’le anlaşma imzaladıktan iki gün sonra kendi hükümetini devirdi. Denizde Kraliyet Donanması Matapan’da kazandı, denizaltılar da en ünlü komutanlarını yitirdi."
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
              tr: "Heinrich Himmler, Auschwitz’e yaptığı ilk ziyarette kampın 30.000 tutukluyu alacak biçimde genişletilmesini, yakındaki Birkenau’da 100.000 savaş esiri için ikinci bir kamp kurulmasını ve kimya devi IG Farben’in yeni sentetik kauçuk ve yakıt fabrikasına tutuklulardan işgücü sağlanmasını emretti. O güne dek ağırlıkla Polonyalıların tutulduğu acımasız bir toplama kampı olan Auschwitz, devasa bir komplekse dönüştürülüyordu. Birkenau, Holokost’un en büyük öldürme merkezi olacaktı."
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
              tr: "On gün içinde denizaltı filosu en ünlü üç komutanını yitirdi. Scapa Flow’da Royal Oak’u batıran Günther Prien, 7 Mart sıralarında U-47’yle birlikte kayboldu; 17 Mart’ta İzlanda’nın güneyindeki bir konvoy muharebesinde bir destroyer U-100’e bindirdi ve Joachim Schepke öldü, savaşın en çok gemi batıran denizaltı komutanı Otto Kretschmer ise U-99’un mürettebatının çoğuyla birlikte esir düştü. Daha iyi taktiklerle ve ilk gemi radarlarıyla donanan İngiliz refakat gemileri karşılık vermeyi öğreniyordu."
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
              tr: "Mehtaplı iki gece boyunca Alman bombardıman uçakları Glasgow yakınlarındaki gemi yapım kasabası Clydebank’ı vurdu. En az 528 kişi öldü, 35.000 kadar kişi evsiz kaldı; yaklaşık 12.000 evden yalnızca yedisi hasarsız kurtuldu. Blitz, Plymouth’tan Belfast’a kadar İngiltere’nin dört bir yanında, Luftwaffe mayısta doğuya kaymaya başlayana dek sürdü."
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
              tr: "İngiliz şifre çözücülerinin uyarısıyla Amiral Andrew Cunningham’ın Akdeniz Filosu, İtalyan donanmasını Yunanistan’ın güneyinde yakaladı. Torpido uçakları ağır kruvazör Pola’yı hareketsiz bıraktıktan sonra Cunningham’ın muharebe gemileri karanlıkta onu ve kardeş gemileri Zara ile Fiume’yi buldu ve iki destroyerle birlikte yakın mesafeden yok etti. 2.300 kadar İtalyan denizci öldü; İtalyan filosu bir daha Doğu Akdeniz’de Kraliyet Donanması’na ciddi biçimde meydan okuyamadı."
            },
            tags: ["sea", "med"]
          },
          {
            d: "30",
            h: { en: "Hitler briefs his generals", tr: "Hitler generallerine talimat veriyor" },
            x: {
              en: "In the Reich Chancellery Hitler told some 200–250 senior officers that the coming war against the Soviet Union would be a clash of two world-views, a war of annihilation in which the usual laws of war would not apply, and that Communist commissars were to be killed rather than taken prisoner. Few of the generals objected. In the same weeks the army agreed that SS task forces, the Einsatzgruppen, would operate freely behind the front, and the words soon became written orders.",
              tr: "Hitler, Başbakanlık binasında 200–250 kadar üst düzey subaya Sovyetler Birliği’ne karşı açılacak savaşın iki dünya görüşünün çatışması, olağan savaş hukukunun geçerli olmayacağı bir imha savaşı olacağını, Komünist komiserlerin esir alınmayıp öldürüleceğini söyledi. Generallerin pek azı itiraz etti. Aynı haftalarda ordu, Einsatzgruppen adlı SS görev birliklerinin cephe gerisinde serbestçe çalışmasını kabul etti ve bu sözler kısa sürede yazılı emirlere dönüştü."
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
              en: "With Salonika taken and the Aegean islands of Lemnos, Lesbos and Chios soon occupied, German troops stood on Türkiye’s Thracian border along the Meriç (Evros) and within sight of its Aegean coast. Fearing an attack, Ankara reinforced Thrace and called up reservists. Non-Muslim men of twenty age classes, Armenians, Greeks and Jews among them, were drafted into unarmed labour battalions and sent to build roads in Anatolia, a discriminatory measure that lasted until July 1942.",
              tr: "Selanik’in düşmesi ve kısa süre sonra Limni, Midilli ve Sakız adalarının işgaliyle Alman birlikleri Meriç boyunca Türkiye’nin Trakya sınırına ve Ege kıyılarının karşısına dayandı. Bir saldırıdan çekinen Ankara Trakya’yı takviye etti ve yedekleri silah altına aldı. Aralarında Rum, Ermeni ve Yahudilerin bulunduğu yirmi yaş sınıfından gayrimüslim erkekler, yirmi kur’a ihtiyatlar adıyla silahsız işçi taburlarına alınıp Anadolu’da yol yapımına gönderildi; Temmuz 1942’ye kadar süren ayrımcı bir uygulamaydı bu."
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
              en: "German armour broke through the Metaxas Line and took Salonika on 9 April, cutting off the Greek forces in Thrace. The Greek army in Epirus, which had held the Italians all winter, surrendered on 20 April, and between 24 and 30 April the Royal Navy evacuated some 50,000 British, Australian and New Zealand troops from beaches and small ports under air attack. On 27 April German troops entered Athens and raised their flag over the Acropolis.",
              tr: "Alman zırhlı birlikleri Metaksas Hattı’nı yardı ve 9 Nisan’da Selanik’i alarak Trakya’daki Yunan kuvvetlerini kuşattı. Bütün kış İtalyanlara geçit vermeyen Epir’deki Yunan ordusu 20 Nisan’da teslim oldu; 24–30 Nisan arasında Kraliyet Donanması, hava saldırıları altında plajlardan ve küçük limanlardan 50.000 kadar İngiliz, Avustralyalı ve Yeni Zelandalı askeri tahliye etti. 27 Nisan’da Alman birlikleri Atina’ya girdi ve bayraklarını Akropolis’e çekti."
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
          tr: "Mayıs 1941’de Luftwaffe doğuya yönelirken Blitz sona erdi; deniz gücünün en modern muharebe gemisini bile dize getirebildiği görüldü. Girit, İngiltere’ye Akdeniz filosunun önemli bir kısmına mal oldu; ama paraşütçülerin kayıpları Almanya’nın büyük hava indirme harekâtlarına son verdi. Irak ayaklanmasının çökmesi de Orta Doğu’yu ve petrolünü İngilizlerin elinde tuttu."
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
              tr: "30 Nisan’da Irak birlikleri ve topları, Bağdat’ın batısındaki Habbaniye RAF eğitim üssüne tepeden bakan platoyu tutmuştu. 2 Mayıs’ta üs ilk darbeyi vurdu; eski eğitim uçaklarıyla uçan eğitmenler ve öğrenciler Irak mevzilerini günlerce bombaladı ve 6 Mayıs’a gelindiğinde kuşatanlar çekilmişti. Vişi yönetimindeki Suriye üzerinden gönderilen Alman uçakları çok geç ve çok az geldi; Filistin’den yola çıkan bir kurtarma kolu ay sonunda Bağdat önlerine ulaştı, 31 Mayıs’ta mütareke imzalandı ve Reşid Ali kaçtı."
            },
            tags: ["med", "air"]
          },
          {
            d: "5",
            h: { en: "The Emperor returns", tr: "İmparator dönüyor" },
            x: {
              en: "Exactly five years after Italian troops had entered his capital, Emperor Haile Selassie rode back into Addis Ababa. British, Commonwealth, Ethiopian, Belgian and Free French forces had broken Italy’s East African empire in a few months, and in mid-May the Duke of Aosta surrendered at Amba Alagi. Ethiopia became the first country occupied by the Axis to be freed.",
              tr: "İtalyan birliklerinin başkentine girmesinden tam beş yıl sonra İmparator Haile Selasiye Addis Ababa’ya geri döndü. İngiliz, Commonwealth, Etiyopyalı, Belçikalı ve Hür Fransız kuvvetleri İtalya’nın Doğu Afrika imparatorluğunu birkaç ayda dağıtmıştı; mayıs ortasında Aosta Dükü Amba Alagi’de teslim oldu. Etiyopya, Mihver işgalinden kurtulan ilk ülke oldu."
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
              tr: "20 Mayıs’ta binlerce Alman paraşütçü, tarihin ilk büyük hava indirme istilasıyla Girit’e atladı. Korkunç kayıplar verdiler, ama nakliye uçaklarının dağ birlikleri indirdiği Maleme havaalanını ele geçirdiler; silahlanmış Giritli sivillerin de katıldığı İngiliz, Avustralyalı, Yeni Zelandalı ve Yunan savunucular geri atıldı ve 28 Mayıs–1 Haziran arasında Kraliyet Donanması 16.000–18.000 kadar askeri tahliye etti. 12.000 kadar Commonwealth askeri esir düştü, donanma hava saldırılarında üç kruvazör ile altı destroyer kaybetti ve 4.000 kadar Alman öldü; anlatıldığına göre Hitler bunun üzerine paraşütçülerin devrinin kapandığı sonucuna vardı."
            },
            tags: ["med", "air", "sea"]
          },
          {
            d: "24–27",
            h: { en: "The Hood and the Bismarck", tr: "Hood ve Bismarck" },
            x: {
              en: "In the Denmark Strait the new battleship Bismarck and the heavy cruiser Prinz Eugen met the battlecruiser HMS Hood and the battleship Prince of Wales. Within minutes a shell from Bismarck set off Hood’s magazines, and she sank with 1,415 men; only three survived. The whole Home Fleet then hunted Bismarck, and on 26 May a torpedo from a Swordfish biplane jammed her rudder; on the morning of 27 May British battleships battered her into a wreck, and she sank with about 2,100 men, of whom 114 survived.",
              tr: "Danimarka Boğazı’nda yeni muharebe gemisi Bismarck ile ağır kruvazör Prinz Eugen, muharebe kruvazörü HMS Hood ve muharebe gemisi Prince of Wales ile karşılaştı. Birkaç dakika içinde Bismarck’tan gelen bir mermi Hood’un cephaneliğini infilak ettirdi; gemi 1.415 kişiyle battı, yalnızca üç kişi kurtuldu. Bunun üzerine bütün Ana Filo Bismarck’ın peşine düştü ve 26 Mayıs’ta bir Swordfish çift kanatlısının torpidosu dümenini kilitledi; 27 Mayıs sabahı İngiliz muharebe gemileri onu bir enkaza çevirdi ve Bismarck yaklaşık 2.100 kişiyle battı, yalnızca 114 kişi kurtuldu."
            },
            tags: ["sea"]
          }
        ]
      },
