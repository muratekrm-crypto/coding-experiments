/* ==========================================================================
   WW2 CHRONICLE — js/data/y1945.js                         (AGENT-DATA-D)
   1945, January–September: the last nine months of the war.
   Contested figures are given as scholarly ranges, never false precision.
   Quotations are limited to documented, attested wording.
   ========================================================================== */
(function () {
  "use strict";
  var WW2 = window.WW2 = window.WW2 || {};
  WW2.years = WW2.years || [];

  var Y = {
    y: 1945,
    title: { en: "Victory and Ashes", tr: "Zafer ve Kül" },
    intro: {
      en: "In its final nine months the war lost none of its ferocity. Germany fought on until Berlin lay in ruins, and Japan held out through the fire raids, Iwo Jima and Okinawa until two atomic bombs and the Soviet entry into the war forced its surrender. As the camps were opened the world saw the full measure of the Holocaust, and between Yalta and San Francisco the victors tried to build a lasting peace even as their alliance began to come apart.",
      tr: "Savaş, son dokuz ayında da vahşetinden hiçbir şey kaybetmedi. Almanya Berlin harabeye dönene dek savaştı; Japonya ise yangın bombardımanlarına, Iwo Jima’ya ve Okinawa’ya rağmen direndi ve ancak iki atom bombası ile Sovyetlerin savaşa girmesi karşısında teslim oldu. Kampların kapıları açıldıkça dünya Holokost’un gerçek boyutunu gördü; Yalta’dan San Francisco’ya uzanan yolda galipler kalıcı bir barış kurmaya çalışırken ittifakları da çözülmeye başladı."
    },
    months: []
  };
  var M = Y.months;

  /* ------------------------------------------------------------- JANUARY */
  M.push({
    m: 1,
    title: { en: "From the Vistula to the Oder", tr: "Vistül’den Oder’e" },
    intro: {
      en: "The Red Army’s winter offensive swept across Poland to within 70 kilometres of Berlin, while in the Ardennes the last German gamble in the west collapsed. Ahead of the Soviet advance the SS emptied the camps, and on 27 January Auschwitz was liberated.",
      tr: "Kızıl Ordu’nun kış taarruzu Polonya’yı boydan boya geçerek Berlin’e 70 kilometre yaklaştı; Ardenler’de ise Almanların batıdaki son kumarı çöktü. Sovyet ilerleyişinin önünde SS kampları boşalttı ve 27 Ocak’ta Auschwitz kurtarıldı."
    },
    events: [
      {
        d: "9",
        h: { en: "Americans land at Lingayen Gulf", tr: "Amerikalılar Lingayen Körfezi’ne çıkıyor" },
        x: {
          en: "Three years after the Japanese had come ashore on the same beaches, Walter Krueger’s Sixth Army landed at Lingayen Gulf on Luzon: some 68,000 men on the first day and more than 200,000 within days. The landing met almost no resistance, but for days kamikaze pilots had been diving on the approaching fleet. General Yamashita pulled his quarter of a million troops back into the mountains, and the struggle for Luzon would last until the end of the war.",
          tr: "Japonların aynı kumsallara çıkmasından üç yıl sonra, Walter Krueger’in 6. Ordusu Luzon’daki Lingayen Körfezi’ne çıkarma yaptı: ilk gün yaklaşık 68.000, birkaç gün içinde 200.000’i aşkın asker karaya ayak bastı. Çıkarma neredeyse hiç direnişle karşılaşmadı; ama yaklaşan filo günlerdir kamikaze pilotlarının saldırısı altındaydı. General Yamaşita çeyrek milyonluk ordusunu dağlara çekti; Luzon’daki mücadele savaşın sonuna dek sürecekti."
        },
        tags: ["pac"]
      },
      {
        d: "12–17",
        h: { en: "The Vistula–Oder offensive; Warsaw’s ruins taken", tr: "Vistül-Oder taarruzu; Varşova’nın harabeleri alınıyor" },
        x: {
          en: "On 12 January Konev’s 1st Ukrainian Front burst out of its bridgehead at Sandomierz on the Vistula, and two days later Zhukov’s 1st Belorussian Front joined the attack — some 2.2 million men against a German line thinned to feed the Ardennes and Hungary. On 17 January Soviet and Polish troops entered Warsaw, a city the Germans had systematically demolished after the uprising of 1944. By 31 January Soviet tanks stood on the Oder near Küstrin, less than 70 kilometres from Berlin — an advance of some 480 kilometres in under three weeks.",
          tr: "12 Ocak’ta Konev’in 1. Ukrayna Cephesi Vistül üzerindeki Sandomierz köprübaşından taarruza geçti; iki gün sonra Jukov’un 1. Beyaz Rusya Cephesi de saldırıya katıldı — Ardenler ve Macaristan için zayıflatılmış bir Alman hattına karşı yaklaşık 2,2 milyon asker. 17 Ocak’ta Sovyet ve Polonya birlikleri, Almanların 1944 ayaklanmasından sonra sistemli biçimde yerle bir ettiği Varşova’ya girdi. 31 Ocak’ta Sovyet tankları Berlin’e 70 kilometreden az uzaklıkta, Küstrin yakınlarında Oder kıyısındaydı: üç haftadan kısa sürede yaklaşık 480 kilometrelik bir ilerleyiş."
        },
        tags: ["east"]
      },
      {
        d: "16–25",
        h: { en: "The Bulge is erased", tr: "Ardenler çıkıntısı siliniyor" },
        x: {
          en: "On 16 January the US First and Third Armies met at Houffalize, pinching off the salient that Hitler’s December offensive had driven into the Ardennes, and by 25 January the front was back where it had started. The battle had cost the Americans about 19,000 dead among some 80,000 casualties — their bloodiest battle of the war — and the Germans a comparable number of men, along with hundreds of tanks and aircraft, that they could no longer replace. In Alsace, Nordwind, the last German offensive in the west, petered out the same week.",
          tr: "16 Ocak’ta ABD 1. ve 3. orduları Houffalize’de birleşerek Hitler’in aralık taarruzunun Ardenler’de açtığı çıkıntıyı kıskaca aldı; 25 Ocak’a gelindiğinde cephe başladığı yere dönmüştü. Muharebe Amerikalılara yaklaşık 80.000 kayıp içinde 19.000 civarında ölüye mal olmuştu — savaştaki en kanlı muharebeleriydi bu; Almanlar da benzer sayıda askerini, yüzlerce tankını ve uçağını yitirmişti ve bunları artık yerine koyamıyordu. Alsas’ta Almanların batıdaki son taarruzu Nordwind de aynı hafta sönüp gitti."
        },
        tags: ["west"]
      },
      {
        d: "17–21",
        h: { en: "The death marches", tr: "Ölüm yürüyüşleri" },
        x: {
          en: "As the Red Army approached, the SS drove some 56,000 prisoners out of Auschwitz and its subcamps on foot through deep snow toward Wodzisław and Gliwice, where many were loaded into open freight wagons bound for camps inside the Reich. Those who could not keep up were shot; as many as 15,000 are thought to have died in this evacuation alone. The same happened across the collapsing camp system: of some 714,000 prisoners registered in January 1945, around 250,000 died on such marches and in last-minute massacres before May.",
          tr: "Kızıl Ordu yaklaşırken SS, yaklaşık 56.000 mahkûmu Auschwitz’ten ve yan kamplarından çıkararak derin karda yürüyerek Wodzisław ve Gliwice’ye sürdü; buradan pek çoğu Reich içlerindeki kamplara giden açık yük vagonlarına bindirildi. Yürüyüşe ayak uyduramayanlar kurşuna dizildi; yalnızca bu tahliyede 15.000 kadar kişinin öldüğü tahmin ediliyor. Aynı şey çöken kamp sisteminin her yerinde yaşandı: Ocak 1945’te kayıtlı yaklaşık 714.000 mahkûmdan 250.000 kadarı, mayısa varmadan bu yürüyüşlerde ve son dakika katliamlarında hayatını kaybetti."
        },
        tags: ["hol"]
      },
      {
        d: "18",
        h: { en: "Pest falls; the Budapest ghetto survives", tr: "Peşte düşüyor; Budapeşte gettosu kurtuluyor" },
        x: {
          en: "After three weeks of street fighting the Red Army cleared Pest, the eastern half of Budapest, on 18 January, freeing tens of thousands of Jews still alive in the city’s ghetto. In the preceding weeks Arrow Cross militiamen had murdered thousands of Budapest’s Jews on the banks of the Danube. Across the river the German and Hungarian garrison held on in Buda, and the siege ground on into February.",
          tr: "Üç haftalık sokak çatışmalarının ardından Kızıl Ordu 18 Ocak’ta Budapeşte’nin doğu yakası Peşte’yi temizledi ve şehrin gettosunda hâlâ hayatta olan on binlerce Yahudiyi kurtardı. Önceki haftalarda Ok-Haç milisleri Budapeşte Yahudilerinden binlercesini Tuna kıyısında katletmişti. Nehrin karşısında ise Alman-Macar garnizonu Buda’da direnmeyi sürdürdü; kuşatma şubata dek uzadı."
        },
        tags: ["east", "hol"]
      },
      {
        d: "27",
        h: { en: "Auschwitz liberated", tr: "Auschwitz kurtarılıyor" },
        x: {
          en: "On the afternoon of 27 January soldiers of the Red Army’s 60th Army reached Auschwitz and found about 7,000 prisoners, the sick and dying whom the SS had left behind. At least 1.1 million people had been murdered there — about one million of them Jews, along with Poles, Roma, Soviet prisoners of war and others — making it the largest killing site of the Holocaust. The SS had blown up the gas chambers and burned records to hide the crime, but the warehouses still held hundreds of thousands of garments taken from the victims. In 2005 the United Nations made 27 January International Holocaust Remembrance Day.",
          tr: "27 Ocak öğleden sonra Kızıl Ordu’nun 60. Ordusu’na bağlı askerler Auschwitz’e ulaştı ve SS’in geride bıraktığı, hasta ve ölmek üzere olan yaklaşık 7.000 mahkûm buldu. Burada en az 1,1 milyon insan öldürülmüştü — bunların yaklaşık bir milyonu Yahudiydi; ötekiler Polonyalılar, Romanlar, Sovyet savaş esirleri ve başkalarıydı — ve Auschwitz böylece Holokost’un en büyük katliam mahalli olmuştu. SS suçu gizlemek için gaz odalarını havaya uçurmuş, kayıtları yakmıştı; ama depolar kurbanlardan alınmış yüz binlerce giysiyle hâlâ doluydu. Birleşmiş Milletler 2005’te 27 Ocak’ı Uluslararası Holokost Anma Günü ilan etti."
        },
        tags: ["hol"]
      },
      {
        d: "28",
        h: { en: "The road to China reopens", tr: "Çin’e giden yol yeniden açılıyor" },
        x: {
          en: "On 28 January the first convoy on the new Ledo Road crossed from Burma into China, reopening the land route to Chiang Kai-shek’s armies that Japan had cut in 1942; led by General Lewis Pick, its 113 vehicles reached Kunming on 4 February after a journey of some 1,700 kilometres. The road had been carved through jungle and mountains by American engineers — many of them African American soldiers — and tens of thousands of local labourers. Chiang named it the Stilwell Road, after the American general who had fought for it and whose recall he had demanded only months before.",
          tr: "28 Ocak’ta yeni Ledo Yolu’ndaki ilk konvoy Burma’dan Çin’e geçerek Japonya’nın 1942’de kestiği, Çan Kay-şek’in ordularına uzanan kara yolunu yeniden açtı; General Lewis Pick’in önderliğindeki 113 araç, yaklaşık 1.700 kilometrelik bir yolculuğun ardından 4 Şubat’ta Kunming’e vardı. Yol, çoğu Afrikalı Amerikalı askerlerden oluşan ABD istihkâm birlikleri ve on binlerce yerel işçi tarafından ormanların ve dağların arasından açılmıştı. Çan, yola onun için mücadele eden ve yalnızca birkaç ay önce geri çağrılmasını bizzat istediği Amerikalı generalin adını verdi: Stilwell Yolu."
        },
        tags: ["asia"]
      },
      {
        d: "30",
        h: { en: "The Wilhelm Gustloff goes down", tr: "Wilhelm Gustloff batıyor" },
        x: {
          en: "As the Red Army cut off East Prussia, the German navy began evacuating soldiers and hundreds of thousands of civilians across the Baltic. On the night of 30 January the Soviet submarine S-13 torpedoed the former cruise liner Wilhelm Gustloff off the Pomeranian coast; she was carrying perhaps 10,000 people, most of them refugees and many of them children. Estimates of the dead range from about 5,300 to more than 9,000 — the greatest loss of life in the sinking of a single ship.",
          tr: "Kızıl Ordu Doğu Prusya’nın bağlantısını kesince Alman donanması askerleri ve yüz binlerce sivili Baltık üzerinden tahliye etmeye başladı. 30 Ocak gecesi Sovyet denizaltısı S-13, Pomeranya kıyıları açığında eski yolcu gemisi Wilhelm Gustloff’u torpiledi; gemide belki 10.000 kişi vardı, çoğu mülteciydi, pek çoğu da çocuktu. Ölü sayısına ilişkin tahminler 5.300 civarından 9.000’in üzerine kadar uzanıyor — tek bir geminin batışında yaşanmış en büyük can kaybı."
        },
        tags: ["sea", "east"]
      }
    ]
  });

  /* ------------------------------------------------------------ FEBRUARY */
  M.push({
    m: 2,
    title: { en: "The Big Three at Yalta", tr: "Yalta’da Üç Büyükler" },
    intro: {
      en: "Roosevelt, Churchill and Stalin met in the Crimea to shape the post-war world, while Manila and Budapest were fought over street by street and Dresden burned. In Ankara the Grand National Assembly voted to enter the war, securing Türkiye’s seat at the founding of the United Nations.",
      tr: "Roosevelt, Churchill ve Stalin savaş sonrası dünyayı biçimlendirmek için Kırım’da buluşurken Manila ile Budapeşte’de sokak sokak çarpışıldı, Dresden alevler içinde kaldı. Ankara’da Büyük Millet Meclisi savaşa girme kararı alarak Türkiye’nin Birleşmiş Milletler’in kuruluşundaki yerini güvenceye aldı."
    },
    events: [
      {
        d: "3",
        h: { en: "The battle for Manila", tr: "Manila muharebesi" },
        x: {
          en: "On 3 February American troops broke into Manila expecting a swift liberation; instead some 17,000 Japanese sailors and soldiers under Rear Admiral Iwabuchi fought to the death for a month. About 100,000 Filipino men, women and children died — most in deliberate massacres by Japanese troops, others in the crossfire and under American artillery. When the city was secured on 3 March its old walled heart, Intramuros, was rubble, and Manila ranked with Warsaw among the most devastated Allied capitals of the war.",
          tr: "3 Şubat’ta Amerikan birlikleri hızlı bir kurtuluş beklentisiyle Manila’ya girdi; oysa Tuğamiral Ivabuçi komutasındaki yaklaşık 17.000 Japon denizci ve asker bir ay boyunca ölümüne direndi. Yaklaşık 100.000 Filipinli kadın, erkek ve çocuk hayatını kaybetti — çoğu Japon askerlerinin kasıtlı katliamlarında, ötekiler çapraz ateşte ve Amerikan topçusunun mermileri altında. Şehir 3 Mart’ta tamamen ele geçirildiğinde tarihî surlu merkezi Intramuros bir moloz yığınıydı; Manila, savaşın en çok yıkılan Müttefik başkentleri arasında Varşova’nın yanında yer almıştı."
        },
        tags: ["pac"]
      },
      {
        d: "4–11",
        h: { en: "The Yalta Conference", tr: "Yalta Konferansı" },
        x: {
          en: "In the Livadia Palace above Yalta, Roosevelt, Churchill and Stalin agreed to divide defeated Germany into four occupation zones, one of them French, and to convene the founding conference of the United Nations in San Francisco on 25 April. In a secret protocol Stalin promised to enter the war against Japan two or three months after Germany’s surrender, in return for southern Sakhalin, the Kuril Islands and rights in Manchuria. Poland was to cede its eastern lands to the Soviet Union and be compensated in the west, and its new government was pledged to hold “free and unfettered elections” — a promise never kept.",
          tr: "Yalta’nın yukarısındaki Livadya Sarayı’nda Roosevelt, Churchill ve Stalin, yenilen Almanya’yı biri Fransa’ya ait olmak üzere dört işgal bölgesine ayırmayı ve Birleşmiş Milletler’in kuruluş konferansını 25 Nisan’da San Francisco’da toplamayı kararlaştırdı. Gizli bir protokolle Stalin, Güney Sahalin, Kuril Adaları ve Mançurya’daki haklar karşılığında Almanya’nın teslim olmasından iki üç ay sonra Japonya’ya savaş açmayı üstlendi. Polonya doğudaki topraklarını Sovyetler Birliği’ne bırakıp batıda telafi edilecek, yeni hükümeti de “özgür ve engelsiz seçimler” yapacaktı — bu söz hiçbir zaman tutulmadı."
        },
        tags: ["dip"]
      },
      {
        d: "13",
        h: { en: "Budapest falls", tr: "Budapeşte düşüyor" },
        x: {
          en: "After a failed breakout on the night of 11 February, in which most of the garrison was killed or captured, the last defenders of Buda surrendered on 13 February, ending a siege of seven weeks. Budapest lay in ruins, its Danube bridges blown, and an estimated 38,000 of its civilians were dead. The siege had held down Soviet armies that might otherwise have joined the drive on Berlin.",
          tr: "11 Şubat gecesi garnizonun büyük bölümünün öldüğü ya da esir düştüğü başarısız bir yarma girişiminin ardından Buda’nın son savunucuları 13 Şubat’ta teslim oldu ve yedi hafta süren kuşatma sona erdi. Budapeşte harabeye dönmüş, Tuna üzerindeki köprüleri havaya uçurulmuştu; sivillerinden tahminen 38.000’i hayatını kaybetmişti. Kuşatma, aksi hâlde Berlin’e yönelik taarruza katılabilecek Sovyet ordularını haftalarca oyalamıştı."
        },
        tags: ["east"]
      },
      {
        d: "13–15",
        h: { en: "The bombing of Dresden", tr: "Dresden’in bombalanması" },
        x: {
          en: "In two RAF night attacks on 13–14 February and American daylight raids on 14 and 15 February, some 1,300 heavy bombers dropped about 3,900 tonnes of bombs on Dresden, a city crowded with refugees from the east, and a firestorm destroyed its historic centre. After six years of research, an independent commission of historians concluded in 2010 that between 22,700 and 25,000 people had died — far fewer than the figure of 200,000 spread by Nazi propaganda and repeated by the far right ever since. Dresden became a lasting focus of the debate over the morality of area bombing.",
          tr: "13–14 Şubat gecesi iki dalga hâlinde gelen RAF saldırıları ile 14 ve 15 Şubat’taki Amerikan gündüz akınlarında yaklaşık 1.300 ağır bombardıman uçağı, doğudan kaçan mültecilerle dolup taşan Dresden’e yaklaşık 3.900 ton bomba attı; çıkan yangın fırtınası tarihî merkezi yok etti. Altı yıllık bir araştırmanın ardından bağımsız bir tarihçiler komisyonu 2010’da ölü sayısının 22.700 ile 25.000 arasında olduğu sonucuna vardı — Nazi propagandasının yaydığı ve aşırı sağın o günden beri tekrarladığı 200.000 rakamının çok altında. Dresden, alan bombardımanının ahlakına dair tartışmanın kalıcı odağı oldu."
        },
        tags: ["air"]
      },
      {
        d: "19",
        h: { en: "Landing on Iwo Jima", tr: "Iwo Jima’ya çıkarma" },
        x: {
          en: "On 19 February the 4th and 5th Marine Divisions landed on Iwo Jima, a volcanic island of some 21 square kilometres halfway between the Marianas and Tokyo, wanted as a base for fighter escorts and a refuge for damaged B-29s. General Kuribayashi’s 21,000 defenders had dug about 18 kilometres of tunnels and held their fire until the marines were crowded onto the black volcanic sand. It became the only major Pacific battle in which American casualties exceeded Japanese ones, though almost the entire garrison fought to the death.",
          tr: "19 Şubat’ta 4. ve 5. Deniz Piyade tümenleri, Marianalar ile Tokyo’nun ortasında yer alan 21 kilometrekarelik volkanik ada Iwo Jima’ya çıktı; ada, eskort avcılarına üs ve hasarlı B-29’lara sığınak olarak isteniyordu. General Kuribayaşi’nin 21.000 kişilik savunma kuvveti yaklaşık 18 kilometre tünel kazmış ve ateş açmak için deniz piyadelerinin kara volkanik kumda yığılmasını beklemişti. Bu, Pasifik’te Amerikan kayıplarının Japon kayıplarını aştığı tek büyük muharebe oldu; buna karşın garnizonun neredeyse tamamı ölümüne savaştı."
        },
        tags: ["pac"]
      },
      {
        d: "23",
        h: { en: "A flag on Suribachi", tr: "Suribachi’de bir bayrak" },
        x: {
          en: "On the fifth day marines of the 28th Regiment reached the summit of Mount Suribachi and raised a small flag; a few hours later a larger one replaced it, and Associated Press photographer Joe Rosenthal caught six men hoisting it. His picture became perhaps the most reproduced photograph of the war and won the Pulitzer Prize. Three of the six were killed in the weeks of fighting that still lay ahead.",
          tr: "Beşinci gün 28. Alay’ın deniz piyadeleri Suribachi Dağı’nın zirvesine ulaşıp küçük bir bayrak dikti; birkaç saat sonra yerine daha büyüğü göndere çekilirken Associated Press fotoğrafçısı Joe Rosenthal bayrağı kaldıran altı adamı görüntüledi. Bu kare savaşın belki de en çok çoğaltılan fotoğrafı oldu ve Pulitzer Ödülü kazandı. Altı adamdan üçü, önlerindeki haftalar süren çarpışmalarda hayatını kaybetti."
        },
        tags: ["pac"]
      },
      {
        d: "23",
        h: { en: "Türkiye declares war on Germany and Japan", tr: "Türkiye Almanya ve Japonya’ya savaş ilan ediyor" },
        x: {
          en: "At Yalta the Allies had decided that only states at war with the Axis by 1 March would be invited to San Francisco. On 23 February, in an extraordinary session, the Grand National Assembly unanimously approved the proposal of Prime Minister Şükrü Saracoğlu’s government to declare war on Germany and Japan; Egypt, Syria, Lebanon and Saudi Arabia took the same step within days. No Turkish soldier went into battle, but the decision secured Türkiye’s place among the founding members of the United Nations — and, after six years of watchful neutrality, anchored Ankara on the victors’ side just as Moscow was about to turn on it.",
          tr: "Yalta’da Müttefikler, San Francisco’ya yalnızca 1 Mart’a kadar Mihver’e savaş ilan etmiş devletlerin çağrılacağına karar vermişti. 23 Şubat’ta olağanüstü toplanan Büyük Millet Meclisi, Başbakan Şükrü Saracoğlu hükümetinin Almanya ve Japonya’ya savaş ilanı önerisini oybirliğiyle kabul etti; Mısır, Suriye, Lübnan ve Suudi Arabistan da birkaç gün içinde aynı adımı attı. Tek bir Türk askeri çarpışmaya girmedi; ama bu karar Türkiye’nin Birleşmiş Milletler’in kurucu üyeleri arasında yer almasını güvenceye aldı ve altı yıllık tetikte bir tarafsızlığın ardından Ankara’yı, Moskova tam ona yüklenmek üzereyken, galiplerin safına demirledi."
        },
        tags: ["tr", "dip"]
      }
    ]
  });

  /* --------------------------------------------------------------- MARCH */
  M.push({
    m: 3,
    title: { en: "Across the Rhine", tr: "Ren’in Ötesine" },
    intro: {
      en: "The Western Allies seized a bridge at Remagen and then crossed the Rhine in force, while Hitler ordered Germany’s own infrastructure destroyed. Over Tokyo a single night of fire killed as many as 100,000 people, and in Moscow the Soviet Union served notice on its treaty with Türkiye.",
      tr: "Batılı Müttefikler Remagen’de bir köprüyü ele geçirdikten sonra Ren’i büyük kuvvetlerle aştı; Hitler ise Almanya’nın kendi altyapısının yok edilmesini emretti. Tokyo’da tek bir yangın gecesi 100.000 kadar insanın canını aldı; Moskova’da ise Sovyetler Birliği Türkiye ile antlaşmasını yenilemeyeceğini bildirdi."
    },
    events: [
      {
        d: "6–16",
        h: { en: "Spring Awakening: the last German offensive", tr: "Bahar Uyanışı: son Alman taarruzu" },
        x: {
          en: "On 6 March the Sixth SS Panzer Army, brought from the Ardennes, attacked near Lake Balaton in Hungary to protect the last oilfields left to the Reich. Floundering through mud and thawing snow, it ran into deep Soviet anti-tank defences and stalled within ten days. On 16 March the Red Army counter-attacked and drove on toward Vienna; it had been the last major German offensive of the war.",
          tr: "6 Mart’ta Ardenler’den getirilen 6. SS Panzer Ordusu, Reich’ın elinde kalan son petrol sahalarını korumak için Macaristan’da Balaton Gölü yakınlarında taarruza geçti. Çamur ve eriyen kar içinde bocalayan birlikler derin Sovyet tanksavar savunmalarına çarptı ve on gün içinde tıkandı. 16 Mart’ta Kızıl Ordu karşı taarruza geçerek Viyana’ya yöneldi; bu, Almanların savaştaki son büyük taarruzu olmuştu."
        },
        tags: ["east"]
      },
      {
        d: "7",
        h: { en: "The bridge at Remagen", tr: "Remagen köprüsü" },
        x: {
          en: "On 7 March an armoured infantry company of the US 9th Armored Division under Lieutenant Karl Timmermann found the Ludendorff railway bridge at Remagen still standing and rushed across as German demolition charges failed to bring it down. Within a week several American divisions were across the Rhine, the great river barrier on which Hitler had counted. The damaged bridge collapsed on 17 March, killing some thirty US Army engineers working on it; Hitler had four German officers shot for its loss.",
          tr: "7 Mart’ta ABD 9. Zırhlı Tümeni’nden Teğmen Karl Timmermann komutasındaki bir zırhlı piyade bölüğü, Remagen’deki Ludendorff demiryolu köprüsünü hâlâ ayakta buldu ve Alman yıkım patlayıcıları köprüyü çökertemeyince hücumla karşıya geçti. Bir hafta içinde birkaç Amerikan tümeni, Hitler’in bel bağladığı büyük doğal engel Ren’in doğusuna yerleşmişti. Hasarlı köprü 17 Mart’ta çöktü ve üzerinde çalışan otuz kadar Amerikan istihkâm askeri hayatını kaybetti; Hitler köprünün kaybı yüzünden dört Alman subayını kurşuna dizdirdi."
        },
        tags: ["west"]
      },
      {
        d: "9–10",
        h: { en: "Tokyo firebombed", tr: "Tokyo yangın bombalarıyla vuruluyor" },
        x: {
          en: "On the night of 9–10 March some 300 B-29s flying low over Tokyo scattered about 1,600 tonnes of incendiaries on the crowded wooden districts along the Sumida river. Driven by a strong wind, the fires merged into a firestorm that burned out about 41 square kilometres of the city. Between 80,000 and 100,000 or more people died in a single night and a million were left homeless — widely regarded as the deadliest air raid in history. Within ten days Nagoya, Osaka and Kobe had been attacked in the same way.",
          tr: "9–10 Mart gecesi alçaktan uçan 300 kadar B-29, Tokyo’nun Sumida Nehri boyunca uzanan, ahşap evlerle sıkışık mahallelerine yaklaşık 1.600 ton yangın bombası saçtı. Kuvvetli rüzgârla birleşen yangınlar bir yangın fırtınasına dönüştü ve şehrin yaklaşık 41 kilometrekaresini kül etti. Tek bir gecede 80.000 ile 100.000’i aşkın insan öldü, bir milyon kişi evsiz kaldı — bu, genel kabule göre tarihin en ölümcül hava saldırısıdır. On gün içinde Nagoya, Osaka ve Kobe de aynı yöntemle bombalandı."
        },
        tags: ["air", "pac"]
      },
      {
        d: "19",
        h: { en: "The Nero Decree", tr: "Nero Emri" },
        x: {
          en: "On 19 March Hitler ordered the destruction of everything in the path of the Allied advance that the enemy might use — factories, bridges, railways, power and water supplies — whatever it would mean for the German people. Albert Speer, his armaments minister, quietly worked with generals, Gauleiters and industrialists to evade and blunt the order. Historians regard Speer’s later portrait of himself as the man who saved Germany’s future as self-serving, but much of the country’s infrastructure did survive.",
          tr: "19 Mart’ta Hitler, Müttefik ilerleyişinin önünde düşmanın işine yarayabilecek her şeyin — fabrikaların, köprülerin, demiryollarının, elektrik ve su tesislerinin — Alman halkına neye mal olacağına bakılmaksızın yok edilmesini emretti. Silahlanma Bakanı Albert Speer generaller, gauleiter’lar ve sanayicilerle birlikte emri sessizce savsaklayıp etkisizleştirmeye çalıştı. Tarihçiler Speer’in sonradan kendini Almanya’nın geleceğini kurtaran adam olarak sunmasını bir aklanma çabası sayar; yine de ülkenin altyapısının büyük bölümü ayakta kaldı."
        },
        tags: ["home", "dip"]
      },
      {
        d: "19",
        h: { en: "Moscow turns on Ankara", tr: "Moskova Ankara’ya yükleniyor" },
        x: {
          en: "On 19 March Molotov informed the Turkish ambassador, Selim Sarper, that the Soviet Union would not renew the 1925 Treaty of Friendship and Neutrality when it expired in November, arguing that the profound changes brought by the war required a new basis. The note opened the first great crisis of the post-war era for Türkiye. Within weeks Moscow would make plain that the price of a new treaty was territory in the east and a share in the control of the Straits.",
          tr: "19 Mart’ta Molotov, Türkiye’nin Moskova Büyükelçisi Selim Sarper’e, Sovyetler Birliği’nin 1925 tarihli Dostluk ve Tarafsızlık Antlaşması’nı kasımda süresi dolduğunda yenilemeyeceğini bildirdi; gerekçe, savaşın yol açtığı köklü değişikliklerin yeni bir temel gerektirmesiydi. Bu nota, Türkiye için savaş sonrası dönemin ilk büyük bunalımını başlattı. Birkaç hafta içinde Moskova, yeni bir antlaşmanın bedelinin doğuda toprak ve Boğazların denetiminde pay olduğunu açıkça ortaya koyacaktı."
        },
        tags: ["tr", "dip"]
      },
      {
        d: "20",
        h: { en: "Mandalay retaken", tr: "Mandalay geri alınıyor" },
        x: {
          en: "In Burma, William Slim’s Fourteenth Army had crossed the Irrawaddy and, in a daring armoured thrust, seized the Japanese supply hub of Meiktila in early March. On 20 March the 19th Indian Division took Fort Dufferin, the old royal citadel of Mandalay, after its last defenders slipped away by night. Japan’s armies in Burma were broken, and Slim’s mostly Indian and African troops began a race south to reach Rangoon before the monsoon.",
          tr: "Burma’da William Slim’in 14. Ordusu İravadi Nehri’ni geçmiş ve cüretkâr bir zırhlı saldırıyla Japonların ikmal merkezi Meiktila’yı mart başında ele geçirmişti. 20 Mart’ta 19. Hint Tümeni, son savunucuların gece sessizce çekilmesinin ardından Mandalay’ın eski kraliyet kalesi Fort Dufferin’i aldı. Japonların Burma’daki orduları çözülmüştü; Slim’in çoğu Hintli ve Afrikalı askerlerden oluşan birlikleri muson yağmurları başlamadan Rangun’a ulaşmak için güneye doğru yarışa koyuldu."
        },
        tags: ["asia"]
      },
      {
        d: "22–24",
        h: { en: "The Rhine crossed in force", tr: "Ren büyük kuvvetlerle aşılıyor" },
        x: {
          en: "On the night of 22 March Patton’s Third Army slipped across the Rhine at Oppenheim almost without loss. The next night Montgomery’s 21st Army Group launched its long-prepared assault near Wesel and Rees, and on 24 March two airborne divisions dropped beyond the river in Operation Varsity, the largest airborne operation ever mounted in a single day. Within days the Ruhr, Germany’s industrial heart, was being encircled.",
          tr: "22 Mart gecesi Patton’ın 3. Ordusu Oppenheim’da neredeyse hiç kayıp vermeden Ren’in karşı yakasına geçti. Ertesi gece Montgomery’nin 21. Ordu Grubu, Wesel ve Rees yakınlarında uzun süredir hazırlanan saldırısını başlattı; 24 Mart’ta Varsity Harekâtı’nda iki hava indirme tümeni nehrin ötesine atıldı — tek günde yapılmış en büyük hava indirme harekâtı. Birkaç gün içinde Almanya’nın sanayi kalbi Ruhr kuşatılmaya başlanmıştı."
        },
        tags: ["west", "air"]
      },
      {
        d: "26",
        h: { en: "Iwo Jima secured", tr: "Iwo Jima ele geçiriliyor" },
        x: {
          en: "Admiral Nimitz had declared organised resistance at an end on 16 March, saying of the Americans who fought there that “uncommon valor was a common virtue”; a last Japanese night attack on 26 March closed the battle. Nearly 7,000 Americans had been killed and some 19,000 wounded; of about 21,000 Japanese defenders, only a few hundred were taken alive. Before the war ended, more than 2,000 damaged or fuel-starved B-29s would make emergency landings on the island.",
          tr: "Amiral Nimitz 16 Mart’ta örgütlü direnişin sona erdiğini açıklamış ve orada savaşan Amerikalılar için “olağanüstü cesaret, sıradan bir erdemdi” demişti; 26 Mart’taki son Japon gece saldırısıyla muharebe kapandı. Yaklaşık 7.000 Amerikalı ölmüş, 19.000 kadarı yaralanmıştı; 21.000 civarındaki Japon savunucudan ise ancak birkaç yüzü sağ ele geçirilebildi. Savaş bitene dek 2.000’den fazla hasarlı ya da yakıtı tükenmiş B-29 adaya acil iniş yapacaktı."
        },
        tags: ["pac"]
      }
    ]
  });

  /* --------------------------------------------------------------- APRIL */
  M.push({
    m: 4,
    title: { en: "The Twilight of the Reich", tr: "Reich’ın Alacakaranlığı" },
    intro: {
      en: "American, British and Soviet armies closed on the heart of Germany, and as they reached the camps the full horror of Nazi rule lay open to the world. Roosevelt did not live to see victory; within three weeks of his death Mussolini and Hitler were dead as well.",
      tr: "Amerikan, İngiliz ve Sovyet orduları Almanya’nın kalbine yaklaşırken ulaştıkları kamplar Nazi yönetiminin bütün dehşetini dünyanın gözleri önüne serdi. Roosevelt zaferi göremedi; ölümünün üzerinden üç hafta geçmeden Mussolini ve Hitler de ölmüştü."
    },
    events: [
      {
        d: "1",
        h: { en: "Landing on Okinawa", tr: "Okinawa’ya çıkarma" },
        x: {
          en: "On Easter Sunday, 1 April, the US Tenth Army landed on Okinawa’s western beaches, some 60,000 soldiers and marines coming ashore almost unopposed on the first day. General Ushijima had pulled his 32nd Army back to the fortified Shuri line in the south, and the battle became a slow war of attrition on land and an ordeal at sea as waves of kamikaze aircraft fell on the fleet. On 7 April the battleship Yamato, sent out on what was meant to be a suicide sortie, was sunk by carrier aircraft; some 3,000 of her crew died.",
          tr: "1 Nisan Paskalya Pazarı’nda ABD 10. Ordusu Okinawa’nın batı kumsallarına çıktı; ilk gün yaklaşık 60.000 asker ve deniz piyadesi neredeyse hiç direnişle karşılaşmadan karaya ayak bastı. General Uşicima 32. Ordusu’nu güneydeki tahkimli Şuri hattına çekmişti; muharebe karada ağır ilerleyen bir yıpratma savaşına, denizde ise dalga dalga gelen kamikaze uçaklarıyla bir çileye dönüştü. 7 Nisan’da bir intihar seferine gönderilen Yamato zırhlısı uçak gemisi uçaklarınca batırıldı; mürettebatından 3.000 kadarı hayatını kaybetti."
        },
        tags: ["pac", "sea"]
      },
      {
        d: "11–15",
        h: { en: "The camps revealed: Buchenwald and Bergen-Belsen", tr: "Kamplar gün yüzüne çıkıyor: Buchenwald ve Bergen-Belsen" },
        x: {
          en: "On 11 April the US 6th Armored Division reached Buchenwald, where the prisoners’ underground had taken over as the SS fled; some 21,000 people were still alive, among them about 900 children. On 15 April British troops entered Bergen-Belsen and found some 60,000 starving, typhus-stricken prisoners; despite the efforts of British medical teams, more than 13,000 of them died in the weeks after liberation. Anne Frank and her sister Margot had died there only weeks before. Having seen the Ohrdruf camp on 12 April, Eisenhower wrote to Marshall that he had gone there deliberately, so as “to give first-hand evidence of these things” should anyone ever dismiss them as propaganda.",
          tr: "11 Nisan’da ABD 6. Zırhlı Tümeni, SS kaçarken mahkûmların yeraltı örgütünün yönetimi ele geçirdiği Buchenwald’a ulaştı; orada, aralarında 900 kadar çocuğun da bulunduğu yaklaşık 21.000 kişi hâlâ hayattaydı. 15 Nisan’da Bergen-Belsen’e giren İngiliz askerleri açlık ve tifüsle kırılan yaklaşık 60.000 mahkûm buldu; İngiliz sağlık ekiplerinin bütün çabasına rağmen bunlardan 13.000’den fazlası kurtuluştan sonraki haftalarda öldü. Anne Frank ile ablası Margot da yalnızca birkaç hafta önce orada ölmüştü. 12 Nisan’da Ohrdruf kampını gören Eisenhower, Marshall’a yazdığı mektupta oraya bilerek gittiğini, bir gün birileri bunları propaganda diye geçiştirmeye kalkarsa “bu olaylara ilk elden tanıklık edebilmek” istediğini anlattı."
        },
        tags: ["hol"]
      },
      {
        d: "12",
        h: { en: "Roosevelt dies; Truman takes the oath", tr: "Roosevelt ölüyor; Truman yemin ediyor" },
        x: {
          en: "Franklin D. Roosevelt died of a cerebral haemorrhage at Warm Springs, Georgia, on the afternoon of 12 April, less than three months into his fourth term, and that evening Harry S. Truman was sworn in at the White House. The new president had been kept in the dark about most of the great decisions, including the atomic bomb. The next day he told reporters that when he heard the news, “I felt like the moon, the stars, and all the planets had fallen on me.”",
          tr: "Franklin D. Roosevelt, dördüncü döneminin üçüncü ayını doldurmadan, 12 Nisan öğleden sonra Georgia’daki Warm Springs’te beyin kanamasından öldü; aynı akşam Harry S. Truman Beyaz Saray’da yemin etti. Yeni başkan, atom bombası dahil büyük kararların çoğundan habersiz tutulmuştu. Ertesi gün gazetecilere, haberi aldığında “ay, yıldızlar ve bütün gezegenler üzerime yıkılmış gibi” hissettiğini söyledi."
        },
        tags: ["dip", "home"]
      },
      {
        d: "13",
        h: { en: "Vienna falls", tr: "Viyana düşüyor" },
        x: {
          en: "After a week of street fighting, troops of Tolbukhin’s 3rd Ukrainian Front took Vienna on 13 April; the roof of St Stephen’s Cathedral had burned in the last days of the battle. On 27 April Austrian politicians led by the veteran Social Democrat Karl Renner formed a provisional government and declared Austria’s separation from Germany. Like Germany, the country and its capital would be divided into four occupation zones — until 1955.",
          tr: "Bir haftalık sokak çatışmalarının ardından Tolbuhin’in 3. Ukrayna Cephesi birlikleri 13 Nisan’da Viyana’yı aldı; Aziz Stephan Katedrali’nin çatısı muharebenin son günlerinde yanmıştı. 27 Nisan’da kıdemli Sosyal Demokrat Karl Renner’in önderliğindeki Avusturyalı siyasetçiler geçici bir hükümet kurarak Avusturya’nın Almanya’dan ayrıldığını ilan etti. Ülke ve başkenti, tıpkı Almanya gibi, dört işgal bölgesine ayrılacaktı — 1955’e kadar."
        },
        tags: ["east"]
      },
      {
        d: "16–25",
        h: { en: "Seelow Heights, Berlin encircled, East meets West", tr: "Seelow Tepeleri, Berlin kuşatılıyor, Doğu ile Batı buluşuyor" },
        x: {
          en: "On 16 April Zhukov opened the assault on Berlin with a massive barrage against the Seelow Heights, which the Germans held for three days at heavy cost to the attackers, while Konev’s armies broke through further south. On 25 April the two fronts met west of the capital and closed the ring around it. The same day a patrol of the US 69th Infantry Division met Soviet troops on the Elbe near Strehla and Torgau, cutting what was left of the Reich in two. More than two million Soviet soldiers took part in the Berlin operation; some 80,000 of them were killed.",
          tr: "16 Nisan’da Jukov, Berlin taarruzunu Seelow Tepeleri’ne yönelik devasa bir topçu ateşiyle başlattı; Almanlar tepeleri saldıranlara ağır kayıplar verdirerek üç gün tuttu, Konev’in orduları ise daha güneyden yarma yaptı. 25 Nisan’da iki cephe başkentin batısında birleşerek çemberi kapattı. Aynı gün ABD 69. Piyade Tümeni’nden bir devriye, Strehla ve Torgau yakınlarında Elbe kıyısında Sovyet askerleriyle karşılaştı; Reich’tan geriye kalanlar ikiye bölünmüştü. Berlin harekâtına iki milyonu aşkın Sovyet askeri katıldı; bunların yaklaşık 80.000’i hayatını kaybetti."
        },
        tags: ["east", "west"]
      },
      {
        d: "25",
        h: { en: "The San Francisco Conference opens", tr: "San Francisco Konferansı açılıyor" },
        x: {
          en: "On 25 April the United Nations Conference on International Organization opened in the San Francisco Opera House; over the next two months the delegates of fifty nations would write the charter of a new world body. Türkiye, admitted by virtue of its February declaration of war, sent a delegation led by Foreign Minister Hasan Saka. Great powers and smaller states argued over the veto, trusteeship and regional pacts, while the war in Europe entered its final days.",
          tr: "25 Nisan’da Birleşmiş Milletler Uluslararası Örgüt Konferansı San Francisco Opera Binası’nda açıldı; elli ulusun delegeleri sonraki iki ay boyunca yeni bir dünya örgütünün kurucu belgesini yazacaktı. Şubattaki savaş ilanıyla konferansa katılma hakkı kazanan Türkiye’nin heyetine Dışişleri Bakanı Hasan Saka başkanlık ediyordu. Büyük güçler ile küçük devletler veto hakkı, vesayet yönetimi ve bölgesel paktlar üzerinde tartışırken Avrupa’daki savaş son günlerini yaşıyordu."
        },
        tags: ["tr", "dip"]
      },
      {
        d: "28",
        h: { en: "Mussolini shot by partisans", tr: "Mussolini partizanlarca kurşuna diziliyor" },
        x: {
          en: "Trying to escape toward Switzerland in a German column, disguised in a German greatcoat, Mussolini was recognised by Italian partisans at Dongo on Lake Como. On 28 April he and his companion Clara Petacci were shot at Giulino di Mezzegra, and the next day their bodies were displayed in Milan’s Piazzale Loreto, where fifteen partisans had been executed the previous August. On 29 April German envoys signed the surrender of all Axis forces in Italy at Caserta, to take effect on 2 May.",
          tr: "Bir Alman kolu içinde, Alman kaputuyla kılık değiştirerek İsviçre’ye kaçmaya çalışan Mussolini, Como Gölü kıyısındaki Dongo’da İtalyan partizanlarınca tanındı. 28 Nisan’da o ve sevgilisi Clara Petacci Giulino di Mezzegra’da kurşuna dizildi; ertesi gün cesetleri, bir önceki ağustosta on beş partizanın idam edildiği Milano’daki Piazzale Loreto’da teşhir edildi. 29 Nisan’da Alman temsilciler Caserta’da İtalya’daki bütün Mihver kuvvetlerinin 2 Mayıs’ta yürürlüğe girecek teslim belgesini imzaladı."
        },
        tags: ["med"]
      },
      {
        d: "30",
        h: { en: "Hitler’s suicide", tr: "Hitler’in intiharı" },
        x: {
          en: "With Soviet troops a few hundred metres from the Reich Chancellery, Hitler killed himself in his bunker on the afternoon of 30 April, a day and a half after marrying Eva Braun, who died with him. In his political testament he blamed the Jews for the war to the very last and named Grand Admiral Karl Dönitz as his successor. That night Soviet soldiers raised a red banner over the Reichstag; the battle for Berlin had two more days to run.",
          tr: "Sovyet askerleri Reich Başbakanlığı’na birkaç yüz metre mesafedeyken Hitler, 30 Nisan öğleden sonra sığınağında intihar etti; onunla birlikte ölen Eva Braun’la evleneli bir buçuk gün olmuştu. Siyasi vasiyetinde savaşın sorumluluğunu son ana dek Yahudilere yükledi ve halefi olarak Büyükamiral Karl Dönitz’i atadı. O gece Sovyet askerleri Reichstag’ın üzerine kızıl bir sancak dikti; Berlin muharebesi iki gün daha sürecekti."
        },
        tags: ["dip", "east"]
      }
    ]
  });

  /* ----------------------------------------------------------------- MAY */
  M.push({
    m: 5,
    title: { en: "Victory in Europe", tr: "Avrupa’da Zafer" },
    intro: {
      en: "Berlin surrendered on 2 May, and within a week Germany’s armed forces had capitulated unconditionally, twice over. Europe celebrated — but in Sétif, on Okinawa and among the ruins, the killing did not stop on victory day.",
      tr: "Berlin 2 Mayıs’ta teslim oldu; bir hafta içinde Alman silahlı kuvvetleri üst üste iki kez kayıtsız şartsız teslim olmuştu. Avrupa zaferi kutladı; ama Setif’te, Okinawa’da ve harabelerin arasında ölümler zafer günüyle sona ermedi."
    },
    events: [
      {
        d: "2",
        h: { en: "Berlin surrenders", tr: "Berlin teslim oluyor" },
        x: {
          en: "In the early hours of 2 May General Helmuth Weidling, commander of the Berlin garrison, surrendered the city to the Red Army and ordered his men to stop fighting. The capital lay in ruins, its people sheltering in cellars without water or power; tens of thousands of civilians had died in the battle, and in the weeks that followed many women were subjected to sexual violence by occupying soldiers. That day the photographer Yevgeny Khaldei re-staged the raising of a Soviet flag over the Reichstag, creating one of the defining images of the war.",
          tr: "2 Mayıs sabahının erken saatlerinde Berlin garnizonu komutanı General Helmuth Weidling şehri Kızıl Ordu’ya teslim etti ve askerlerine çatışmayı kesmelerini emretti. Başkent harabeye dönmüş, halkı susuz ve elektriksiz bodrumlara sığınmıştı; muharebede on binlerce sivil ölmüştü ve izleyen haftalarda pek çok kadın işgalci askerlerin cinsel şiddetine maruz kaldı. O gün fotoğrafçı Yevgeni Haldey, bir Sovyet bayrağının Reichstag’a dikilişini yeniden sahneleyerek savaşın simge fotoğraflarından birini çekti."
        },
        tags: ["east"]
      },
      {
        d: "3",
        h: { en: "Rangoon retaken", tr: "Rangun geri alınıyor" },
        x: {
          en: "In Operation Dracula, British and Indian troops came ashore south of Rangoon on 2 May as the monsoon broke — only to find that the Japanese had already abandoned the city, as Allied prisoners in Rangoon jail had announced to passing pilots by painting messages on its roof. On 3 May the 26th Indian Division entered Burma’s capital, lost in March 1942. Japanese remnants trapped west of the Sittang would try to break out eastwards in July.",
          tr: "Drakula Harekâtı’nda İngiliz ve Hint birlikleri, muson yağmurlarının başladığı 2 Mayıs’ta Rangun’un güneyinde karaya çıktı — ve Japonların şehri çoktan terk ettiğini gördü; Rangun hapishanesindeki Müttefik esirler bunu, çatıya boyadıkları yazılarla üzerlerinden geçen pilotlara zaten duyurmuştu. 3 Mayıs’ta 26. Hint Tümeni, Mart 1942’de kaybedilen Burma başkentine girdi. Sittang Nehri’nin batısında sıkışıp kalan Japon birlikleri temmuzda doğuya doğru yarma girişiminde bulunacaktı."
        },
        tags: ["asia"]
      },
      {
        d: "5–8",
        h: { en: "The last camps: Mauthausen and Theresienstadt", tr: "Son kamplar: Mauthausen ve Theresienstadt" },
        x: {
          en: "On 5 May the US 11th Armored Division reached Mauthausen and its subcamp Gusen in Austria, where some 40,000 prisoners were still alive; of the roughly 190,000 people held in the Mauthausen camps since 1938, at least 90,000 had died. On 8 May Soviet troops reached Theresienstadt, where typhus was raging among the survivors of the ghetto and thousands of prisoners brought in by the death marches. For many survivors liberation was only the start of a long struggle to recover their health, find their families and learn who was still alive.",
          tr: "5 Mayıs’ta ABD 11. Zırhlı Tümeni, Avusturya’daki Mauthausen’e ve yan kampı Gusen’e ulaştı; burada 40.000 kadar mahkûm hâlâ hayattaydı. 1938’den bu yana Mauthausen kamplarına kapatılan yaklaşık 190.000 kişiden en az 90.000’i hayatını kaybetmişti. 8 Mayıs’ta Sovyet birlikleri, getto hayatta kalanları ile ölüm yürüyüşleriyle getirilen binlerce mahkûm arasında tifüs salgınının kol gezdiği Theresienstadt’a ulaştı. Hayatta kalanların çoğu için kurtuluş, sağlığına kavuşmak, ailesini bulmak ve kimlerin hâlâ yaşadığını öğrenmek için verilecek uzun bir mücadelenin yalnızca başlangıcıydı."
        },
        tags: ["hol"]
      },
      {
        d: "5–9",
        h: { en: "Prague rises", tr: "Prag ayaklanıyor" },
        x: {
          en: "On 5 May the people of Prague rose against the German occupiers, seized the radio building and threw up some 1,600 barricades; for two days they were helped, unexpectedly, by a division of Vlasov’s Russian Liberation Army that had turned against the Germans. With American troops halted at Pilsen by agreement with the Soviets, the insurgents held out until the Germans negotiated their withdrawal on 8 May. On 9 May the Red Army entered Prague, the last European capital to be liberated.",
          tr: "5 Mayıs’ta Prag halkı Alman işgalcilere karşı ayaklandı, radyo binasını ele geçirdi ve 1.600 kadar barikat kurdu; iki gün boyunca, Almanlara karşı saf değiştiren Vlasov’un Rus Kurtuluş Ordusu’na bağlı bir tümen de beklenmedik biçimde ayaklanmacılara yardım etti. Amerikan birlikleri Sovyetlerle yapılan anlaşma gereği Pilsen’de durduğundan, direnişçiler Almanların 8 Mayıs’ta pazarlıkla çekilmesine kadar dayandı. 9 Mayıs’ta Kızıl Ordu Prag’a girdi; Prag, kurtarılan son Avrupa başkenti oldu."
        },
        tags: ["east"]
      },
      {
        d: "7–9",
        h: { en: "Germany surrenders: Reims, Karlshorst and V-E Day", tr: "Almanya teslim oluyor: Reims, Karlshorst ve Zafer Günü" },
        x: {
          en: "Three days after the German forces in the north-west had surrendered to Montgomery on Lüneburg Heath, General Alfred Jodl signed the unconditional surrender of all German forces at 02:41 on 7 May, in a schoolhouse at Reims that served as Eisenhower’s headquarters. Stalin insisted on a second ceremony before Soviet commanders, and late on 8 May Field Marshal Keitel signed again at Karlshorst in Berlin before Marshal Zhukov and Air Chief Marshal Tedder — already 9 May in Moscow, which is why Russia marks Victory Day a day after the West. In a packed Whitehall, Churchill told the crowds from the balcony of the Ministry of Health, “This is your victory.” After more than five and a half years the war in Europe was over; the war against Japan went on.",
          tr: "Kuzeybatıdaki Alman kuvvetlerinin Lüneburg Fundalığı’nda Montgomery’ye teslim olmasından üç gün sonra, 7 Mayıs’ta saat 02.41’de, Eisenhower’ın karargâhı olarak kullanılan Reims’teki bir okul binasında General Alfred Jodl bütün Alman kuvvetlerinin kayıtsız şartsız teslim belgesini imzaladı. Stalin, Sovyet komutanların önünde ikinci bir tören yapılmasında ısrar etti; 8 Mayıs gecesi geç saatte Mareşal Keitel, Berlin-Karlshorst’ta Mareşal Jukov ile Hava Mareşali Tedder’in huzurunda belgeyi yeniden imzaladı — Moskova’da tarih çoktan 9 Mayıs’a dönmüştü; Rusya’nın Zafer Günü’nü Batı’dan bir gün sonra kutlamasının nedeni budur. Londra’da Whitehall’u hıncahınç dolduran kalabalığa Sağlık Bakanlığı’nın balkonundan seslenen Churchill, “Bu sizin zaferiniz” dedi. Beş buçuk yılı aşkın bir sürenin ardından Avrupa’daki savaş bitmişti; Japonya’ya karşı savaş ise sürüyordu."
        },
        tags: ["dip", "west", "home"]
      },
      {
        d: "8",
        h: { en: "Sétif: the other side of victory day", tr: "Setif: Zafer Günü’nün öteki yüzü" },
        x: {
          en: "In Sétif, in French Algeria, a victory parade on 8 May turned into a nationalist demonstration; when police tried to seize an Algerian flag and a young marcher was shot dead, rioting broke out and 102 Europeans were killed in the town and the surrounding countryside. For weeks the French army, air force and navy, together with settler militias, took reprisals around Sétif, Guelma and Kherrata. The number of Algerian dead is disputed — from the French authorities’ figure of about 1,000 to Algeria’s official 45,000, with most historians’ estimates ranging from several thousand to about 20,000 — and for many Algerians the massacres set the road to the war of independence that began in 1954.",
          tr: "Fransız Cezayiri’ndeki Setif’te 8 Mayıs’taki zafer yürüyüşü milliyetçi bir gösteriye dönüştü; polis bir Cezayir bayrağını ele geçirmeye çalışıp genç bir göstericiyi vurarak öldürünce olaylar patlak verdi ve kasabada ve çevre köylerde 102 Avrupalı öldürüldü. Haftalar boyunca Fransız ordusu, hava ve deniz kuvvetleri ile yerleşimci milisler Setif, Guelma ve Kherrata çevresinde misillemelere girişti. Cezayirli ölülerin sayısı tartışmalıdır — Fransız makamlarının verdiği 1.000 civarındaki rakamdan Cezayir’in resmî 45.000’ine uzanır; tarihçilerin tahminlerinin çoğu birkaç bin ile 20.000 arasındadır — ve pek çok Cezayirli için bu katliamlar 1954’te başlayacak bağımsızlık savaşının yolunu açtı."
        },
        tags: ["med"]
      },
      {
        d: "11–31",
        h: { en: "Okinawa: the Shuri line", tr: "Okinawa: Şuri hattı" },
        x: {
          en: "Through May the Americans ground forward against the Shuri line in torrential rain and mud; Sugar Loaf Hill alone changed hands again and again in a week of fighting. Offshore, kamikaze attacks sank or damaged dozens of ships and killed thousands of sailors. At the end of the month the Japanese abandoned Shuri Castle and withdrew south, and tens of thousands of Okinawan civilians, caught between the armies, retreated with them into the caves of the island’s southern tip.",
          tr: "Mayıs boyunca Amerikalılar sağanak yağmur ve çamur içinde Şuri hattına karşı adım adım ilerledi; yalnızca Sugar Loaf Tepesi bir haftalık çarpışmalarda defalarca el değiştirdi. Açık denizde kamikaze saldırıları onlarca gemiyi batırdı ya da hasara uğrattı, binlerce denizciyi öldürdü. Ay sonunda Japonlar Şuri Kalesi’ni bırakıp güneye çekildi; iki ordunun arasında kalan on binlerce Okinawalı sivil de onlarla birlikte adanın güney ucundaki mağaralara sığındı."
        },
        tags: ["pac"]
      },
      {
        d: "23",
        h: { en: "The Flensburg government arrested", tr: "Flensburg hükümeti tutuklanıyor" },
        x: {
          en: "For two weeks after the surrender, Dönitz’s rump government went on meeting at Flensburg-Mürwik near the Danish border as if it still governed Germany. On 23 May British troops arrested Dönitz, Jodl, Speer and the rest, and Admiral von Friedeburg took his own life. The same day Heinrich Himmler, captured in disguise, poisoned himself in British custody at Lüneburg. Germany now had no government of its own; supreme power was about to pass formally to the four occupying powers.",
          tr: "Teslimden sonraki iki hafta boyunca Dönitz’in artık bir gölgeden ibaret olan hükümeti, Danimarka sınırı yakınlarındaki Flensburg-Mürwik’te Almanya’yı hâlâ yönetiyormuş gibi toplanmayı sürdürdü. 23 Mayıs’ta İngiliz askerleri Dönitz’i, Jodl’u, Speer’i ve ötekileri tutukladı; Amiral von Friedeburg canına kıydı. Aynı gün kılık değiştirmişken yakalanan Heinrich Himmler, Lüneburg’da İngilizlerin gözetimindeyken zehir içerek intihar etti. Almanya’nın artık kendi hükümeti yoktu; en yüksek otorite kısa süre sonra resmen dört işgalci güce geçecekti."
        },
        tags: ["dip"]
      }
    ]
  });

  /* ---------------------------------------------------------------- JUNE */
  M.push({
    m: 6,
    title: { en: "Okinawa and the Charter", tr: "Okinawa ve BM Antlaşması" },
    intro: {
      en: "The victors took formal power over Germany and signed the Charter of the United Nations, while the agony of Okinawa ended at last. For Türkiye the peace began with a threat, as Moscow named territory and bases as the price of friendship.",
      tr: "Galipler Almanya üzerindeki egemenliği resmen devraldı ve Birleşmiş Milletler Antlaşması’nı imzaladı; Okinawa’nın çilesi de nihayet sona erdi. Türkiye için barış bir tehditle başladı: Moskova dostluğun bedeli olarak toprak ve üs istiyordu."
    },
    events: [
      {
        d: "1",
        h: { en: "Crisis in the Levant", tr: "Levant bunalımı" },
        x: {
          en: "Determined to keep a privileged position in Syria and Lebanon, France had landed fresh troops, and on 29 May its forces shelled Damascus and stormed the Syrian parliament, killing hundreds of Syrians. On 31 May Churchill demanded a ceasefire, and on 1 June British troops under General Paget moved in and confined the French to their barracks. De Gaulle never forgave the humiliation; the crisis hastened the end of French rule, and the last French troops left Syria and Lebanon in 1946.",
          tr: "Suriye ve Lübnan’daki ayrıcalıklı konumunu korumakta kararlı olan Fransa bölgeye yeni birlikler çıkarmıştı; 29 Mayıs’ta Fransız kuvvetleri Şam’ı topa tuttu ve Suriye parlamentosunu bastı, yüzlerce Suriyeli hayatını kaybetti. 31 Mayıs’ta Churchill ateşkes istedi; 1 Haziran’da General Paget komutasındaki İngiliz birlikleri harekete geçerek Fransızları kışlalarına kapattı. De Gaulle bu aşağılanmayı hiç unutmadı; bunalım Fransız yönetiminin sonunu hızlandırdı ve son Fransız askerleri 1946’da Suriye ve Lübnan’dan ayrıldı."
        },
        tags: ["med", "dip"]
      },
      {
        d: "5",
        h: { en: "The Allies take supreme authority in Germany", tr: "Müttefikler Almanya’da en yüksek otoriteyi üstleniyor" },
        x: {
          en: "Meeting in Berlin on 5 June, Eisenhower, Zhukov, Montgomery and de Lattre de Tassigny signed the Berlin Declaration, by which the four powers assumed supreme authority over Germany in the absence of any German government. Germany and Berlin were each divided into four zones, to be run jointly through an Allied Control Council. In early July American and British troops withdrew from the parts of Saxony and Thuringia they had conquered, and the Western Allies moved into their sectors of Berlin.",
          tr: "5 Haziran’da Berlin’de bir araya gelen Eisenhower, Jukov, Montgomery ve de Lattre de Tassigny Berlin Deklarasyonu’nu imzaladı; buna göre dört büyük güç, ortada hiçbir Alman hükümeti kalmadığından Almanya üzerindeki en yüksek otoriteyi üstlendi. Almanya da Berlin de dörder bölgeye ayrıldı; bunlar bir Müttefik Kontrol Konseyi aracılığıyla ortaklaşa yönetilecekti. Temmuz başında Amerikan ve İngiliz birlikleri fethettikleri Saksonya ve Türingiya topraklarından çekildi, Batılı Müttefikler de Berlin’deki kendi sektörlerine girdi."
        },
        tags: ["dip"]
      },
      {
        d: "7",
        h: { en: "Molotov’s demands on Türkiye", tr: "Molotov’un Türkiye’den talepleri" },
        x: {
          en: "On 7 June, and again on 18 June, Molotov told Ambassador Selim Sarper that a new Soviet–Turkish treaty would require a revision of the eastern frontier fixed in 1921 — meaning the return of Kars and Ardahan — together with Soviet bases on the Straits and a new Straits regime agreed between Moscow and Ankara alone. The Turkish government refused outright. Pressed again at Potsdam and in Soviet notes of 1946, the demands drove Ankara decisively toward the United States and, in time, into NATO.",
          tr: "7 Haziran’da ve 18 Haziran’da yeniden Molotov, Büyükelçi Selim Sarper’e yeni bir Sovyet-Türk antlaşmasının ancak 1921’de çizilen doğu sınırının gözden geçirilmesi — yani Kars ve Ardahan’ın geri verilmesi — ile Boğazlarda Sovyet üsleri ve yalnızca Moskova ile Ankara arasında kararlaştırılacak yeni bir Boğazlar rejimi karşılığında mümkün olacağını söyledi. Türk hükümeti bu talepleri kesinlikle reddetti. Potsdam’da ve 1946’daki Sovyet notalarında yeniden gündeme getirilen talepler Ankara’yı kesin biçimde ABD’ye, zamanla da NATO’ya yöneltti."
        },
        tags: ["tr", "dip"]
      },
      {
        d: "7",
        h: { en: "The Memorandum of the Four", tr: "Dörtlü Takrir" },
        x: {
          en: "On the same day four deputies of the ruling Republican People’s Party — Celâl Bayar, Adnan Menderes, Fuat Köprülü and Refik Koraltan — submitted a motion calling for the constitution’s democratic principles, civil liberties and parliamentary control of government to be put fully into practice. Born amid a bitter debate over the land-reform bill, and in a world where the democracies had just won, it was rejected by the party group on 12 June; three of the signatories were later expelled and Bayar resigned. On 7 January 1946 the four founded the Democrat Party, opening the way to multi-party politics in Türkiye.",
          tr: "Aynı gün iktidardaki Cumhuriyet Halk Partisi’nin dört milletvekili — Celâl Bayar, Adnan Menderes, Fuat Köprülü ve Refik Koraltan — Anayasa’nın demokratik ilkelerinin, kişi hak ve özgürlüklerinin ve hükümet üzerindeki meclis denetiminin eksiksiz uygulanmasını isteyen bir önerge verdi. Çiftçiyi Topraklandırma Kanunu üzerine kopan sert tartışmaların ortasında ve demokrasilerin savaşı yeni kazandığı bir dünyada doğan önerge, 12 Haziran’da parti grubunca reddedildi; imzacılardan üçü daha sonra partiden ihraç edildi, Bayar da istifa etti. Dördü, 7 Ocak 1946’da Demokrat Parti’yi kurarak Türkiye’de çok partili hayatın yolunu açtı."
        },
        tags: ["tr", "home"]
      },
      {
        d: "18",
        h: { en: "Demobilisation begins", tr: "Terhis başlıyor" },
        x: {
          en: "On 18 June Britain began releasing servicemen and women under a scheme based on age and length of service, with priority for workers needed for reconstruction; the United States had already announced a points system that credited months of service, overseas duty, decorations and children, with 85 points needed for discharge. Millions still waited to come home, and impatience with slow demobilisation would become a political force on both sides of the Atlantic.",
          tr: "18 Haziran’da İngiltere, yaşa ve hizmet süresine dayanan, yeniden inşa için gerekli işçilere öncelik tanıyan bir planla askerlerini terhis etmeye başladı; ABD ise hizmet ayları, denizaşırı görev, madalyalar ve çocuk sayısına göre puan veren bir sistem ilan etmişti — terhis için 85 puan gerekiyordu. Milyonlarca asker hâlâ eve dönmeyi bekliyordu; terhisin yavaşlığına duyulan sabırsızlık Atlantik’in iki yakasında da siyasi bir güce dönüşecekti."
        },
        tags: ["home"]
      },
      {
        d: "22",
        h: { en: "Okinawa falls", tr: "Okinawa düşüyor" },
        x: {
          en: "The battle ended on 22 June, four days after the American commander, General Buckner, was killed by artillery fire and on the morning General Ushijima took his own life. About 110,000 Japanese soldiers — many of them Okinawan conscripts — and some 12,500 Americans had died. Okinawa’s civilians paid most heavily: between 100,000 and 150,000 died, perhaps a quarter of the island’s people, in the crossfire, of hunger and disease, or driven by Japanese troops and propaganda to take their own lives. The cost of Okinawa weighed heavily on American planning for an invasion of Japan itself.",
          tr: "Muharebe, Amerikan komutanı General Buckner’in topçu ateşiyle ölmesinden dört gün sonra, General Uşicima’nın intihar ettiği 22 Haziran sabahı sona erdi. Aralarında Okinawalı pek çok zorunlu askerin de bulunduğu yaklaşık 110.000 Japon askeri ve 12.500 kadar Amerikalı ölmüştü. En ağır bedeli ise Okinawa’nın sivil halkı ödedi: adanın nüfusunun belki dörtte biri, yani 100.000 ile 150.000 arasında sivil, çapraz ateşte, açlık ve salgınlarla ya da Japon askerlerinin ve propagandanın zorlamasıyla kendi canlarına kıyarak öldü. Okinawa’nın bilançosu, Amerikalıların Japonya’nın kendisini işgal planlarının üzerine ağır bir gölge düşürdü."
        },
        tags: ["pac"]
      },
      {
        d: "24",
        h: { en: "Victory Parade on Red Square", tr: "Kızıl Meydan’da Zafer Geçidi" },
        x: {
          en: "In pouring rain on 24 June, Marshal Zhukov, riding a white horse, took the salute on Red Square as composite regiments from every Soviet front marched past Lenin’s mausoleum, where Stalin stood. At the climax, soldiers threw some two hundred captured German standards at the foot of the mausoleum. The parade celebrated a victory bought with the lives of some 24 to 27 million Soviet citizens.",
          tr: "24 Haziran’da bardaktan boşanırcasına yağan yağmurun altında, beyaz bir ata binmiş Mareşal Jukov, bütün Sovyet cephelerinden oluşturulmuş alayların Stalin’in durduğu Lenin Anıt Mezarı’nın önünden geçişini Kızıl Meydan’da selamladı. Törenin doruk anında askerler, ele geçirilmiş iki yüz kadar Alman sancağını anıt mezarın dibine fırlattı. Geçit töreni, 24 ila 27 milyon Sovyet vatandaşının hayatına mal olmuş bir zaferi kutluyordu."
        },
        tags: ["east", "home"]
      },
      {
        d: "26",
        h: { en: "The UN Charter is signed", tr: "BM Antlaşması imzalanıyor" },
        x: {
          en: "On 26 June, in San Francisco’s Veterans War Memorial Building, the delegates of fifty nations signed the Charter of the United Nations, whose peoples declared themselves determined “to save succeeding generations from the scourge of war”; Poland signed later as the fifty-first founding member. Foreign Minister Hasan Saka signed for Türkiye, which thus became one of the organisation’s original members. The Charter came into force on 24 October 1945, the date now marked as United Nations Day.",
          tr: "26 Haziran’da San Francisco’daki Gaziler Anıt Binası’nda elli ulusun delegeleri, halklarının “gelecek kuşakları savaş belasından korumaya” kararlı olduğunu ilan eden Birleşmiş Milletler Antlaşması’nı imzaladı; Polonya daha sonra imzalayarak elli birinci kurucu üye oldu. Türkiye adına imzayı Dışişleri Bakanı Hasan Saka attı ve Türkiye böylece örgütün kurucu üyelerinden biri oldu. Antlaşma, bugün Birleşmiş Milletler Günü olarak anılan 24 Ekim 1945’te yürürlüğe girdi."
        },
        tags: ["tr", "dip"]
      }
    ]
  });

  /* ---------------------------------------------------------------- JULY */
  M.push({
    m: 7,
    title: { en: "The Last Ultimatum", tr: "Son Ültimatom" },
    intro: {
      en: "In the New Mexico desert the first atomic device was tested in secret, and at Potsdam the victors argued over Europe’s future and warned Japan to surrender or face destruction. Meanwhile British voters sent Churchill into opposition.",
      tr: "New Mexico çölünde ilk atom bombası gizlice denendi; Potsdam’da galipler Avrupa’nın geleceği üzerine çekişirken Japonya’yı teslim olmazsa yıkımla karşılaşacağı konusunda uyardı. Bu arada İngiliz seçmenler Churchill’i muhalefete gönderdi."
    },
    events: [
      {
        d: "1",
        h: { en: "Balikpapan: the last great landing", tr: "Balikpapan: son büyük çıkarma" },
        x: {
          en: "On 1 July the Australian 7th Division landed at Balikpapan on the east coast of Borneo to seize its oilfields and refineries — the last large Allied amphibious landing of the war. The Borneo operations, begun at Tarakan in May, cost hundreds of Australian lives, and historians have long debated whether they served any real strategic purpose so late in the war.",
          tr: "1 Temmuz’da Avustralya 7. Tümeni, Borneo’nun doğu kıyısındaki Balikpapan’a petrol sahalarını ve rafinerilerini ele geçirmek için çıkarma yaptı — bu, Müttefiklerin savaştaki son büyük amfibi çıkarmasıydı. Mayısta Tarakan’da başlayan Borneo harekâtları yüzlerce Avustralyalının hayatına mal oldu; tarihçiler, savaşın bu kadar son aşamasında gerçek bir stratejik amaca hizmet edip etmediklerini uzun süredir tartışıyor."
        },
        tags: ["pac"]
      },
      {
        d: "5",
        h: { en: "MacArthur declares the Philippines liberated", tr: "MacArthur Filipinler’in kurtarıldığını ilan ediyor" },
        x: {
          en: "On 5 July MacArthur announced that the Philippines campaign was virtually over and the islands liberated. In fact General Yamashita still held out in the mountains of northern Luzon with tens of thousands of men, and would surrender only in September. The campaign had cost some 14,000 American and several hundred thousand Japanese lives, and between half a million and a million Filipinos died in the war as a whole.",
          tr: "5 Temmuz’da MacArthur, Filipinler harekâtının fiilen sona erdiğini ve adaların kurtarıldığını açıkladı. Oysa General Yamaşita on binlerce askeriyle Kuzey Luzon’un dağlarında hâlâ direniyordu ve ancak eylülde teslim olacaktı. Harekât yaklaşık 14.000 Amerikalının ve yüz binlerce Japon’un hayatına mal olmuştu; savaşın tamamında ölen Filipinlilerin sayısı yarım milyon ile bir milyon arasındaydı."
        },
        tags: ["pac"]
      },
      {
        d: "16",
        h: { en: "Trinity: the first atomic test", tr: "Trinity: ilk atom denemesi" },
        x: {
          en: "At 5:29 on the morning of 16 July, on a bombing range in the New Mexico desert called the Jornada del Muerto, scientists of the Manhattan Project detonated the first nuclear device, a plutonium implosion bomb, with a force estimated at 21,000 to 25,000 tonnes of TNT. Most of the watching scientists fell silent; the ranchers and villagers of the surrounding Tularosa Basin, who had not been warned, became the first people exposed to nuclear fallout. Twenty years later J. Robert Oppenheimer recalled, in a television documentary, the line from the Bhagavad Gita that he said had come to his mind: “Now I am become Death, the destroyer of worlds.”",
          tr: "16 Temmuz sabahı saat 05.29’da, New Mexico çölünde Jornada del Muerto (Ölü Adamın Yolu) denen bir atış alanında Manhattan Projesi’nin bilim insanları ilk nükleer düzeneği, bir plütonyum implozyon bombasını patlattı; gücünün 21.000 ila 25.000 ton TNT’ye eşit olduğu tahmin ediliyor. İzleyen bilim insanlarının çoğu sessizliğe gömüldü; önceden hiçbir uyarı yapılmamış olan çevredeki Tularosa Havzası’nın çiftçileri ve köylüleri, nükleer serpintiye maruz kalan ilk insanlar oldu. Yirmi yıl sonra J. Robert Oppenheimer, bir televizyon belgeselinde o an aklına geldiğini söylediği Bhagavad Gita dizesini hatırladı: “Şimdi ben Ölüm oldum, dünyaların yok edicisi.”"
        },
        tags: ["sci"]
      },
      {
        d: "17",
        h: { en: "The Potsdam Conference", tr: "Potsdam Konferansı" },
        x: {
          en: "From 17 July to 2 August Truman, Stalin and Churchill — replaced midway by Clement Attlee — met at the Cecilienhof palace in Potsdam. They agreed that Germany would be disarmed, denazified and treated as a single economic unit, with reparations taken mainly from each power’s own zone; that the German populations of Poland, Czechoslovakia and Hungary would be transferred west; and that Poland would administer the German lands up to the Oder and western Neisse pending a peace treaty. Stalin also pressed his claims on the Turkish Straits; the three agreed only that the Montreux Convention needed revision and left the matter to direct talks between each of them and Ankara. On 24 July Truman mentioned to Stalin a new weapon of unusual destructive force; Stalin, well informed by his spies, showed little surprise.",
          tr: "17 Temmuz–2 Ağustos arasında Truman, Stalin ve Churchill — konferansın ortasında yerini Clement Attlee’ye bıraktı — Potsdam’daki Cecilienhof Sarayı’nda toplandı. Almanya’nın silahsızlandırılması, Nazizmden arındırılması ve tek bir ekonomik bütün olarak ele alınması, tazminatların ağırlıkla her gücün kendi bölgesinden alınması, Polonya, Çekoslovakya ve Macaristan’daki Alman nüfusunun batıya nakledilmesi ve Oder ile Batı Neisse’ye kadar uzanan Alman topraklarının barış antlaşmasına dek Polonya yönetimine bırakılması kararlaştırıldı. Stalin Türk Boğazları üzerindeki taleplerini de gündeme getirdi; üç lider yalnızca Montrö Sözleşmesi’nin gözden geçirilmesi gerektiğinde uzlaşıp meseleyi her birinin Ankara ile yapacağı doğrudan görüşmelere bıraktı. 24 Temmuz’da Truman, Stalin’e olağanüstü yıkım gücüne sahip yeni bir silahtan söz etti; casusları sayesinde her şeyden haberdar olan Stalin pek şaşırmış görünmedi."
        },
        tags: ["dip", "tr"]
      },
      {
        d: "26",
        h: { en: "The Potsdam Declaration", tr: "Potsdam Bildirisi" },
        x: {
          en: "On 26 July the United States, Britain and China called on Japan to surrender unconditionally, promising that the Japanese would not be enslaved as a race or destroyed as a nation, but warning that “the alternative for Japan is prompt and utter destruction.” The declaration said nothing about the atomic bomb or about the future of the emperor. On 28 July Prime Minister Suzuki told the press that his government would mokusatsu the ultimatum — ignore it, or treat it with silent contempt — and the Allies took this as a rejection.",
          tr: "26 Temmuz’da ABD, İngiltere ve Çin Japonya’yı kayıtsız şartsız teslim olmaya çağırdı; Japonların bir ırk olarak köleleştirilmeyeceğini ya da bir ulus olarak yok edilmeyeceğini vaat eden bildiri, “Japonya için alternatif, derhal ve topyekûn yıkımdır” uyarısını da içeriyordu. Bildiri ne atom bombasından ne de imparatorun geleceğinden söz ediyordu. 28 Temmuz’da Başbakan Suzuki basına hükümetinin ültimatomu mokusatsu edeceğini — yani görmezden geleceğini ya da sessiz bir küçümsemeyle karşılayacağını — söyledi; Müttefikler bunu ret olarak algıladı."
        },
        tags: ["dip", "pac"]
      },
      {
        d: "26",
        h: { en: "Attlee replaces Churchill", tr: "Churchill’in yerine Attlee" },
        x: {
          en: "Britain had voted on 5 July, but the count was delayed three weeks so that the ballots of servicemen overseas could be gathered. When the results came in on 26 July, Labour had won a landslide of 393 seats on a promise of full employment, a national health service and social security. Churchill, the architect of victory, resigned that evening, and Clement Attlee returned to Potsdam as prime minister.",
          tr: "İngiltere 5 Temmuz’da sandık başına gitmişti; ama yurt dışındaki askerlerin oyları toplanabilsin diye sayım üç hafta ertelendi. Sonuçlar 26 Temmuz’da açıklandığında tam istihdam, ulusal sağlık hizmeti ve sosyal güvenlik vaat eden İşçi Partisi 393 sandalyeyle ezici bir zafer kazanmıştı. Zaferin mimarı Churchill o akşam istifa etti; Clement Attlee Potsdam’a başbakan olarak döndü."
        },
        tags: ["home", "dip"]
      },
      {
        d: "30",
        h: { en: "The sinking of the Indianapolis", tr: "Indianapolis’in batışı" },
        x: {
          en: "Having delivered components of the uranium bomb to Tinian on 26 July, the cruiser USS Indianapolis was torpedoed by the Japanese submarine I-58 just after midnight on 30 July and sank in about twelve minutes. Of nearly 1,200 men aboard, some 300 went down with the ship; the rest drifted for four days in the open sea, through exposure, thirst and shark attacks, before they were spotted by chance from the air. Only 316 survived — the greatest loss of life at sea in the history of the US Navy.",
          tr: "Uranyum bombasının parçalarını 26 Temmuz’da Tinian’a teslim eden USS Indianapolis kruvazörü, 30 Temmuz’da gece yarısından hemen sonra Japon denizaltısı I-58’in torpillerine hedef oldu ve on iki dakika içinde battı. Gemideki 1.200’e yakın kişiden 300 kadarı gemiyle birlikte battı; geri kalanlar güneşin, susuzluğun ve köpekbalıklarının insafına kalarak açık denizde dört gün sürüklendi, ta ki bir uçak onları tesadüfen fark edene dek. Yalnızca 316 kişi kurtuldu — ABD Donanması tarihinin denizdeki en ağır can kaybı."
        },
        tags: ["sea", "pac"]
      }
    ]
  });

  /* -------------------------------------------------------------- AUGUST */
  M.push({
    m: 8,
    title: { en: "Enduring the Unendurable", tr: "Dayanılmaza Dayanmak" },
    intro: {
      en: "Within three days two atomic bombs destroyed Hiroshima and Nagasaki, and the Soviet Union overran Manchuria. On 15 August the Japanese people heard their emperor’s voice for the first time, telling them that the war was over.",
      tr: "Üç gün içinde iki atom bombası Hiroşima’yı ve Nagazaki’yi yok etti, Sovyetler Birliği de Mançurya’yı silip süpürdü. 15 Ağustos’ta Japon halkı imparatorunun sesini ilk kez duydu: savaş bitmişti."
    },
    events: [
      {
        d: "6",
        h: { en: "Hiroshima", tr: "Hiroşima" },
        x: {
          en: "At 8:15 on the morning of 6 August a single uranium bomb, dropped from the B-29 Enola Gay, exploded above the centre of Hiroshima, a city of some 350,000 people. Most of the city was destroyed in an instant; among the dead were about 7,200 secondary-school pupils who had been mobilised to clear firebreaks and work in factories, and thousands of Korean labourers, many of them conscripted. By the end of 1945 between 90,000 and 166,000 people had died, many of them in the following weeks from their injuries and from radiation sickness. Keiji Nakazawa, then six years old, lost his father, his sister and his brother; he later told the story in the manga Barefoot Gen.",
          tr: "6 Ağustos sabahı saat 08.15’te Enola Gay adlı B-29’dan atılan tek bir uranyum bombası, yaklaşık 350.000 kişinin yaşadığı Hiroşima’nın merkezinin üzerinde patladı. Şehrin büyük bölümü bir anda yok oldu; ölenler arasında yangın şeritleri açmak ve fabrikalarda çalışmak üzere seferber edilmiş 7.200 kadar ortaokul ve lise öğrencisi ile çoğu zorla getirilmiş binlerce Koreli işçi de vardı. 1945 sonuna kadar 90.000 ile 166.000 arasında insan hayatını kaybetti; pek çoğu izleyen haftalarda yaralarından ve radyasyon hastalığından öldü. O sırada altı yaşında olan Keiji Nakazawa babasını, ablasını ve küçük kardeşini yitirdi; yıllar sonra yaşadıklarını Yalınayak Gen (Hadaşi no Gen) adlı mangasında anlattı."
        },
        tags: ["pac", "air", "sci"]
      },
      {
        d: "8–9",
        h: { en: "The Soviet Union enters the war; Manchuria invaded", tr: "Sovyetler savaşa giriyor; Mançurya işgal ediliyor" },
        x: {
          en: "At 5 p.m. Moscow time on 8 August Molotov handed the Japanese ambassador, who had been hoping for Soviet mediation, a declaration of war; one minute after midnight, local time, some 1.5 million Soviet troops attacked Manchuria from three directions. Exactly three months after Germany’s surrender, Stalin had kept the promise he made at Yalta. The Kwantung Army, stripped of its best units, collapsed within days, Tokyo’s last hope of a peace brokered by Moscow was gone, and Soviet forces went on to occupy northern Korea, southern Sakhalin and the Kuril Islands.",
          tr: "8 Ağustos’ta Moskova saatiyle 17.00’de Molotov, Sovyet arabuluculuğu umuduyla bekleyen Japon büyükelçisine savaş ilanını tebliğ etti; yerel saatle gece yarısından bir dakika sonra yaklaşık 1,5 milyon Sovyet askeri Mançurya’ya üç yönden saldırdı. Almanya’nın teslim oluşundan tam üç ay sonra Stalin, Yalta’da verdiği sözü tutmuştu. En iyi birliklerinden yoksun kalmış Kwantung Ordusu birkaç gün içinde çöktü, Tokyo’nun Moskova aracılığıyla bir barış umudu da tükendi; Sovyet kuvvetleri ardından Kuzey Kore’yi, Güney Sahalin’i ve Kuril Adaları’nı işgal etti."
        },
        tags: ["asia", "dip"]
      },
      {
        d: "9",
        h: { en: "Nagasaki", tr: "Nagazaki" },
        x: {
          en: "On 9 August clouds and smoke hid the primary target, Kokura, and the B-29 Bockscar flew on to Nagasaki, where at 11:02 a plutonium bomb exploded over the Urakami valley. The surrounding hills shielded parts of the city, but the Urakami district — the heart of Japanese Catholicism, whose cathedral was destroyed — was devastated; some 8,500 of its 12,000 Catholics died. By the end of the year between 60,000 and 80,000 people had died as a result of the bombing. That night, in the imperial air-raid shelter in Tokyo, a divided government left the decision to the emperor.",
          tr: "9 Ağustos’ta asıl hedef Kokura’yı bulutlar ve duman örtünce B-29 Bockscar Nagazaki’ye yöneldi; saat 11.02’de bir plütonyum bombası Urakami vadisinin üzerinde patladı. Çevredeki tepeler şehrin bazı kesimlerini korudu; ama Japon Katolikliğinin kalbi sayılan, katedrali yerle bir olan Urakami semti harabeye döndü — buradaki 12.000 Katolikten yaklaşık 8.500’ü hayatını kaybetti. Yıl sonuna kadar bombanın yol açtığı ölümlerin sayısı 60.000 ile 80.000 arasındaydı. O gece Tokyo’daki imparatorluk sığınağında bölünmüş hükümet, kararı imparatora bıraktı."
        },
        tags: ["pac", "air", "sci"]
      },
      {
        d: "10–14",
        h: { en: "The emperor’s decision", tr: "İmparatorun kararı" },
        x: {
          en: "With the Supreme War Council deadlocked, Emperor Hirohito told his ministers in the early hours of 10 August that Japan must accept the Potsdam terms, provided the imperial institution was preserved. The Allied reply of 12 August left Japan’s ultimate form of government to the freely expressed will of the Japanese people, and on 14 August the emperor confirmed his decision a second time. That night a group of army officers tried to seize the palace and the recording of his broadcast; the coup failed.",
          tr: "Yüksek Savaş Konseyi’nin kilitlendiği 10 Ağustos sabahının erken saatlerinde İmparator Hirohito, imparatorluk kurumunun korunması şartıyla Japonya’nın Potsdam koşullarını kabul etmesi gerektiğini bakanlarına bildirdi. Müttefiklerin 12 Ağustos tarihli yanıtı Japonya’nın nihai yönetim biçimini Japon halkının özgürce ifade edeceği iradeye bırakıyordu; 14 Ağustos’ta imparator kararını ikinci kez teyit etti. O gece bir grup ordu subayı sarayı ve imparatorun konuşmasının kaydını ele geçirmeye çalıştı; darbe girişimi başarısız oldu."
        },
        tags: ["dip", "pac"]
      },
      {
        d: "15",
        h: { en: "The Jewel Voice broadcast", tr: "Mücevher Ses yayını: imparator konuşuyor" },
        x: {
          en: "At noon on 15 August the Japanese heard their emperor’s voice for the first time, in a recorded rescript whose formal court language many could barely follow. Without ever using the word “surrender”, he said that the war situation had “developed not necessarily to Japan’s advantage”, that the enemy had begun to employ “a new and most cruel bomb”, and that Japan must pave the way for peace by “enduring the unendurable and suffering what is insufferable.” Across the empire people wept and some officers took their own lives; in Korea, crowds celebrated liberation after thirty-five years of Japanese rule.",
          tr: "15 Ağustos öğlen Japonlar imparatorlarının sesini ilk kez, pek çoğunun güçlükle anlayabildiği ağdalı bir saray diliyle okunmuş kayıtlı bir fermandan duydu. İmparator “teslimiyet” sözcüğünü hiç kullanmadan savaş durumunun “pek de Japonya’nın lehine gelişmediğini”, düşmanın “yeni ve son derece acımasız bir bomba” kullanmaya başladığını ve Japonya’nın “dayanılmaza dayanarak, katlanılmaza katlanarak” barışın yolunu açması gerektiğini söyledi. İmparatorluğun dört bir yanında insanlar ağladı, bazı subaylar canına kıydı; Kore’de ise kalabalıklar otuz beş yıllık Japon yönetiminden kurtuluşu kutladı."
        },
        tags: ["pac", "home", "dip"]
      },
      {
        d: "15",
        h: { en: "Pétain sentenced to death", tr: "Pétain’e idam cezası" },
        x: {
          en: "In the early hours of 15 August, after a three-week trial in Paris, the High Court of Justice found Marshal Philippe Pétain, the 89-year-old former head of the Vichy regime, guilty of treason and collaboration with the enemy and sentenced him to death. Citing his age and his service at Verdun in 1916, de Gaulle commuted the sentence to life imprisonment. Pétain died in custody on the Île d’Yeu in 1951; his prime minister Pierre Laval was executed in October 1945.",
          tr: "Paris’te üç hafta süren bir davanın ardından Yüksek Adalet Divanı 15 Ağustos sabahının erken saatlerinde, Vichy rejiminin 89 yaşındaki eski lideri Mareşal Philippe Pétain’i vatana ihanet ve düşmanla işbirliğinden suçlu bularak ölüme mahkûm etti. De Gaulle, yaşını ve 1916’da Verdun’daki hizmetini gerekçe göstererek cezayı ömür boyu hapse çevirdi. Pétain 1951’de Yeu Adası’nda tutukluyken öldü; başbakanı Pierre Laval ise Ekim 1945’te idam edildi."
        },
        tags: ["dip", "west"]
      },
      {
        d: "17",
        h: { en: "Indonesia declares independence", tr: "Endonezya bağımsızlığını ilan ediyor" },
        x: {
          en: "Two days after Japan’s surrender, before Allied troops could arrive, the nationalist leaders Sukarno and Mohammad Hatta proclaimed the independence of Indonesia on the morning of 17 August at Sukarno’s house in Jakarta. The Netherlands refused to recognise the new republic, and four years of war and negotiation followed before the Dutch transferred sovereignty in December 1949. Across South-East Asia, Japan’s defeat left a vacuum that the returning colonial powers could no longer simply refill.",
          tr: "Japonya’nın teslim oluşundan iki gün sonra, Müttefik birlikleri henüz gelmeden, milliyetçi önderler Sukarno ve Muhammed Hatta 17 Ağustos sabahı Cakarta’daki Sukarno’nun evinde Endonezya’nın bağımsızlığını ilan etti. Hollanda yeni cumhuriyeti tanımayı reddetti; Hollandalıların egemenliği Aralık 1949’da devretmesinden önce dört yıl süren savaş ve müzakereler yaşandı. Japonya’nın yenilgisi Güneydoğu Asya’nın tamamında, geri dönen sömürgeci güçlerin artık kolayca dolduramayacağı bir boşluk bıraktı."
        },
        tags: ["asia", "dip"]
      }
    ]
  });

  /* ----------------------------------------------------------- SEPTEMBER */
  M.push({
    m: 9,
    title: { en: "Six Years and One Day", tr: "Altı Yıl Bir Gün" },
    intro: {
      en: "On 2 September, six years and a day after German troops crossed into Poland, Japan signed its surrender in Tokyo Bay. From Singapore to Nanjing the Japanese armies laid down their arms, the occupation of Japan began, and the world started to count the cost.",
      tr: "Alman birliklerinin Polonya sınırını geçmesinden altı yıl bir gün sonra, 2 Eylül’de Japonya Tokyo Körfezi’nde teslim belgesini imzaladı. Singapur’dan Nankin’e Japon orduları silah bıraktı, Japonya’nın işgali başladı ve dünya savaşın bedelini saymaya koyuldu."
    },
    events: [
      {
        d: "2",
        h: { en: "Surrender aboard the Missouri", tr: "Missouri güvertesinde teslim" },
        x: {
          en: "On the morning of 2 September, on the deck of the battleship USS Missouri in Tokyo Bay, Foreign Minister Mamoru Shigemitsu and General Yoshijirō Umezu signed the instrument of surrender, followed by MacArthur for the Allied Powers and by representatives of nine Allied nations. In his opening words MacArthur expressed the hope that out of the bloodshed of the past a better world would emerge, one dedicated to freedom, tolerance and justice. The ceremony lasted barely twenty-three minutes; then he said simply, “These proceedings are closed.”",
          tr: "2 Eylül sabahı Tokyo Körfezi’ndeki USS Missouri zırhlısının güvertesinde Dışişleri Bakanı Mamoru Şigemitsu ile General Yoşijiro Umezu teslim belgesini imzaladı; ardından Müttefik Devletler adına MacArthur ve dokuz Müttefik ulusun temsilcileri imza attı. MacArthur açılış konuşmasında, geçmişin kanlı yıkımından özgürlüğe, hoşgörüye ve adalete adanmış daha iyi bir dünyanın doğmasını umduğunu söyledi. Tören ancak yirmi üç dakika sürdü; sonunda MacArthur yalnızca şunu söyledi: “Bu tören sona ermiştir.”"
        },
        tags: ["pac", "dip"]
      },
      {
        d: "2",
        h: { en: "Six years and one day: counting the cost", tr: "Altı yıl bir gün: bedelin hesabı" },
        x: {
          en: "The war that began on 1 September 1939 ended on 2 September 1945, six years and one day later. By the estimates of historians it had killed between 70 and 85 million people — some 3 per cent of the world’s population — and most of the dead were civilians: victims of genocide, massacre, bombing, famine and disease. Tens of millions more had been uprooted, cities from Warsaw to Manila lay in ruins, and nuclear weapons had been used against people for the first time. In the Charter signed at San Francisco, the victors had pledged to spare the generations to come such a scourge.",
          tr: "1 Eylül 1939’da başlayan savaş, altı yıl bir gün sonra, 2 Eylül 1945’te sona erdi. Tarihçilerin tahminlerine göre 70 ila 85 milyon insanın — dünya nüfusunun yaklaşık yüzde üçünün — ölümüne yol açmıştı ve ölenlerin çoğu sivildi: soykırımın, katliamların, bombardımanların, kıtlığın ve salgınların kurbanları. On milyonlarca insan yurdundan koparılmış, Varşova’dan Manila’ya şehirler harabeye dönmüş, nükleer silahlar ilk kez insanlara karşı kullanılmıştı. Galipler San Francisco’da imzaladıkları antlaşmada gelecek kuşakları böyle bir beladan koruma sözü vermişlerdi."
        },
        tags: ["home", "dip"]
      },
      {
        d: "2",
        h: { en: "Ho Chi Minh proclaims Vietnam’s independence", tr: "Ho Şi Min Vietnam’ın bağımsızlığını ilan ediyor" },
        x: {
          en: "On the same day, before a vast crowd in Hanoi’s Ba Đình Square, Ho Chi Minh proclaimed the Democratic Republic of Vietnam, opening his declaration with words from the American Declaration of Independence — “All men are created equal” — and from the French Declaration of the Rights of Man. The Viet Minh had taken power in the August Revolution after Japan’s surrender, in a country where famine under Japanese occupation and French administration had killed between 400,000 and two million people. France was determined to return, and the independence proclaimed that day would be fought over for thirty years.",
          tr: "Aynı gün Hanoi’deki Ba Đình Meydanı’nı dolduran büyük bir kalabalığın önünde Ho Şi Min, Vietnam Demokratik Cumhuriyeti’ni ilan etti; bildirgesini Amerikan Bağımsızlık Bildirgesi’nden — “Bütün insanlar eşit yaratılmıştır” — ve Fransız İnsan ve Yurttaş Hakları Bildirgesi’nden sözlerle açtı. Viet Minh, Japonya’nın teslim olmasının ardından Ağustos Devrimi’yle iktidarı ele geçirmişti; ülkede Japon işgali ve Fransız yönetimi altında yaşanan kıtlık 400.000 ile iki milyon arasında insanın ölümüne yol açmıştı. Fransa geri dönmekte kararlıydı; o gün ilan edilen bağımsızlık uğruna otuz yıl savaşılacaktı."
        },
        tags: ["asia", "dip"]
      },
      {
        d: "8–27",
        h: { en: "The occupation of Japan begins", tr: "Japonya’nın işgali başlıyor" },
        x: {
          en: "American troops had landed at Atsugi at the end of August, and on 8 September MacArthur entered Tokyo, where the US flag was raised over the embassy. The occupation that followed disarmed Japan and in time brought a new democratic constitution, land reform and votes for women. On 11 September former prime minister Tōjō was arrested after a failed suicide attempt, and on 27 September the emperor called on MacArthur: the photograph of the tall general in open-necked khaki beside the small emperor in morning dress, which MacArthur ordered the Japanese press to print, told readers that the old order was over.",
          tr: "Amerikan birlikleri ağustos sonunda Atsugi’ye inmişti; 8 Eylül’de MacArthur Tokyo’ya girdi ve büyükelçiliğe ABD bayrağı çekildi. Ardından gelen işgal Japonya’yı silahsızlandırdı, zamanla ülkeye yeni bir demokratik anayasa, toprak reformu ve kadınlara oy hakkı getirdi. 11 Eylül’de eski başbakan Tojo başarısız bir intihar girişiminin ardından tutuklandı; 27 Eylül’de ise imparator MacArthur’u ziyaret etti: MacArthur’un Japon basınına yayımlatmakta ısrar ettiği, yakası açık haki üniformasıyla uzun boylu generalin redingotlu ufak tefek imparatorun yanında durduğu fotoğraf, okurlara eski düzenin sona erdiğini anlatıyordu."
        },
        tags: ["pac", "dip"]
      },
      {
        d: "9–16",
        h: { en: "Japan’s armies surrender across Asia", tr: "Japon orduları Asya’nın dört bir yanında teslim oluyor" },
        x: {
          en: "Across the former empire Japanese commanders now laid down their arms: on 9 September General Okamura surrendered more than a million troops in China to General He Yingqin at Nanjing, and in Seoul Japanese forces south of the 38th parallel surrendered to the Americans. On 12 September Mountbatten received the surrender of Japanese forces in South-East Asia at Singapore’s Municipal Building, and on 16 September Hong Kong was formally handed back to Britain. Some 6.5 million Japanese soldiers and civilians now waited to be brought home — while for more than half a million of them, Soviet captivity lay ahead.",
          tr: "Eski imparatorluğun her yanında Japon komutanlar artık silah bırakıyordu: 9 Eylül’de General Okamura, Çin’deki bir milyonu aşkın askerini Nankin’de General He Yingqin’e teslim etti; Seul’de ise 38. enlemin güneyindeki Japon kuvvetleri Amerikalılara teslim oldu. 12 Eylül’de Mountbatten Güneydoğu Asya’daki Japon kuvvetlerinin teslimini Singapur Belediye Binası’nda kabul etti; 16 Eylül’de Hong Kong resmen İngiltere’ye iade edildi. Toplam 6,5 milyon kadar Japon asker ve sivil yurda dönmeyi bekliyordu; bunlardan yarım milyonu aşkın kişiyi ise Sovyet esaret kampları bekliyordu."
        },
        tags: ["asia", "pac"]
      },
      {
        d: "11",
        h: { en: "The victors fall out in London", tr: "Galipler Londra’da ters düşüyor" },
        x: {
          en: "On 11 September the foreign ministers of the United States, Britain, the Soviet Union, France and China met in London to begin drafting peace treaties with Italy and Germany’s former allies. Byrnes and Bevin refused to negotiate with the Soviet-backed governments of Romania and Bulgaria until they were broadened, Molotov demanded that France and China be shut out of the talks, and on 2 October the conference broke up without agreement. It was the first open rift among the wartime allies: the Cold War was taking shape even as the soldiers came home.",
          tr: "11 Eylül’de ABD, İngiltere, Sovyetler Birliği, Fransa ve Çin’in dışişleri bakanları, İtalya ve Almanya’nın eski müttefikleriyle yapılacak barış antlaşmalarını hazırlamaya başlamak üzere Londra’da toplandı. Byrnes ve Bevin, Romanya ve Bulgaristan’daki Sovyet destekli hükümetler genişletilmedikçe onlarla antlaşma müzakere etmeyi reddetti; Molotov ise Fransa ile Çin’in görüşmelerden dışlanmasını istedi ve konferans 2 Ekim’de hiçbir uzlaşmaya varılamadan dağıldı. Bu, savaş müttefikleri arasındaki ilk açık kopuştu: askerler evlerine dönerken Soğuk Savaş şekillenmeye başlamıştı."
        },
        tags: ["dip"]
      }
    ]
  });

  WW2.years.push(Y);
})();
