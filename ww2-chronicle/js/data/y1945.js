/* WWII Chronicle · data · 1945, months 1–9 (DATA-D)
   Schema: SPEC §6.1. Events in date order; ranges for contested figures (SPEC §2). */
(function () {
  var W = window.WW2 = window.WW2 || {};
  W.years = W.years || [];
  var months = [];

  /* ------------------------------------------------------------ January */
  months.push({
    m: 1,
    title: { en: "The Red Army Reaches the Oder — and Auschwitz", tr: "Kızıl Ordu Oder’e ve Auschwitz’e Ulaşıyor" },
    intro: {
      en: "The year opened with Germany’s last gambles in the west failing, and on 12 January the Red Army launched one of the largest offensives of the war from the Vistula. In three weeks it swept across Poland to the Oder, barely 70 kilometres from Berlin, while millions of Germans fled west through the snow. On 27 January Soviet soldiers entered Auschwitz, only days after the SS had driven most of its prisoners out on death marches.",
      tr: "Yıl, Almanya’nın batıdaki son kumarlarının boşa çıkmasıyla açıldı; 12 Ocak’ta Kızıl Ordu, savaşın en büyük taarruzlarından birini Vistül’den başlattı. Üç haftada Polonya’yı boydan boya geçip Berlin’e ancak 70 kilometre uzaklıktaki Oder’e dayandı; milyonlarca Alman ise karda batıya kaçıyordu. 27 Ocak’ta Sovyet askerleri Auschwitz’e girdi; SS, mahkûmların çoğunu yalnızca birkaç gün önce ölüm yürüyüşlerine sürmüştü."
    },
    why: {
      en: "The Vistula–Oder offensive settled that the Soviet Union, not the Western Allies, would take Berlin and dominate eastern Europe after the war. And the arrival of Soviet troops at Auschwitz began the long process by which the world learned, camp by camp, what the Holocaust had been.",
      tr: "Vistül-Oder Taarruzu, Berlin’i Batılı Müttefiklerin değil Sovyetler Birliği’nin alacağını ve savaştan sonra Doğu Avrupa’ya onun hâkim olacağını belirledi. Sovyet askerlerinin Auschwitz’e ulaşması da dünyanın Holokost’un ne olduğunu kamp kamp öğreneceği uzun sürecin başlangıcı oldu."
    },
    events: [
      {
        d: "1",
        h: { en: "Germany’s last gambles in the west", tr: "Almanya’nın batıdaki son kumarları" },
        x: {
          en: "At dawn on New Year’s Day more than 900 German aircraft struck Allied airfields in Belgium, the Netherlands and France in Operation Bodenplatte, destroying or damaging hundreds of planes on the ground. But the Luftwaffe lost about 300 aircraft and more than 200 irreplaceable pilots, and never again mounted a major attack. On the night of 31 December Operation Nordwind had opened in Alsace and Lorraine; it pushed the Americans back but stalled within weeks, and by the end of January the Ardennes salient was gone.",
          tr: "Yılbaşı sabahı şafakla birlikte 900’ü aşkın Alman uçağı, Bodenplatte Harekâtı’nda Belçika, Hollanda ve Fransa’daki Müttefik hava üslerine saldırdı ve yerdeki yüzlerce uçağı imha etti ya da hasara uğrattı. Ancak Luftwaffe 300 kadar uçağını ve yeri doldurulamayacak 200’ü aşkın pilotunu yitirdi; bir daha büyük bir saldırı düzenleyemedi. 31 Aralık gecesi Alsas ve Loren’de başlayan Nordwind Harekâtı da Amerikalıları geri itti, ama birkaç hafta içinde tıkandı; ay sonunda Ardennes çıkıntısından eser kalmamıştı."
        },
        tags: ["west", "air"]
      },
      {
        d: "6",
        h: { en: "Türkiye breaks with Japan", tr: "Türkiye Japonya ile ilişkilerini kesiyor" },
        x: {
          en: "Five months after cutting its ties with Germany on 2 August 1944, Ankara broke off diplomatic relations with Japan; the decision was taken on 3 January and took effect on the 6th. Distant Japan posed no threat to Türkiye; the step was about the peace to come. The government of President İsmet İnönü, criticised in London and Moscow for staying out of the war, wanted a place among the victors when the postwar order was drawn up, and one more reason for the Allies to count Türkiye as a friend.",
          tr: "Almanya ile bağlarını 2 Ağustos 1944’te koparmasının üzerinden beş ay geçmişken Ankara, Japonya ile de diplomatik ilişkilerini kesti; karar 3 Ocak’ta alındı, 6 Ocak’ta yürürlüğe girdi. Uzaklardaki Japonya Türkiye için bir tehdit değildi; bu adım gelecekteki barışla ilgiliydi. Savaşın dışında kaldığı için Londra’da ve Moskova’da eleştirilen Millî Şef İsmet İnönü’nün hükümeti, savaş sonrası düzen kurulurken galipler arasında yer almak ve Müttefiklere Türkiye’yi dost saymaları için bir gerekçe daha sunmak istiyordu."
        },
        tags: ["tr", "dip"]
      },
      {
        d: "9",
        h: { en: "Return to Luzon", tr: "Luzon’a dönüş" },
        x: {
          en: "American troops of General Walter Krueger’s Sixth Army landed at Lingayen Gulf on Luzon, the main island of the Philippines, where the Japanese themselves had come ashore in December 1941. General Tomoyuki Yamashita chose not to defend the beaches and pulled most of his army back into the mountains, where it fought on until the end of the war. The road to Manila lay open, but the capital would become one of the war’s most terrible urban battlefields.",
          tr: "General Walter Krueger’in 6. Ordusu’na bağlı Amerikan birlikleri, Filipinler’in ana adası Luzon’da, Japonların da Aralık 1941’de karaya çıktığı Lingayen Körfezi’ne çıkarma yaptı. General Tomoyuki Yamashita kumsalları savunmak yerine ordusunun büyük kısmını dağlara çekti ve orada savaşın sonuna dek direndi. Manila yolu açılmıştı; ne var ki başkent, savaşın en korkunç şehir muharebelerinden birine sahne olacaktı."
        },
        tags: ["pac"]
      },
      {
        d: "12",
        h: { en: "The Vistula–Oder offensive", tr: "Vistül-Oder Taarruzu" },
        x: {
          en: "From bridgeheads on the Vistula, Marshal Ivan Konev’s 1st Ukrainian Front attacked on 12 January and Marshal Georgy Zhukov’s 1st Belorussian Front two days later, more than two million men against a badly outnumbered German line. Warsaw, a field of ruins since the uprising of 1944, was taken on 17 January; Kraków fell almost undamaged two days later. By 31 January Soviet troops stood on the Oder near Küstrin, about 70 kilometres from Berlin, after an advance of some 500 kilometres in less than three weeks.",
          tr: "Mareşal İvan Konev’in 1. Ukrayna Cephesi 12 Ocak’ta, Mareşal Georgi Jukov’un 1. Beyaz Rusya Cephesi ise iki gün sonra Vistül üzerindeki köprübaşlarından taarruza geçti; iki milyonu aşkın asker, sayıca kat kat zayıf bir Alman hattına yüklendi. 1944 ayaklanmasından beri bir yıkıntı alanı olan Varşova 17 Ocak’ta alındı; Krakov iki gün sonra neredeyse hasarsız düştü. 31 Ocak’ta Sovyet birlikleri, üç haftadan kısa sürede yaklaşık 500 kilometre ilerleyerek Berlin’e 70 kilometre kadar uzaklıktaki Küstrin yakınlarında Oder kıyısına varmıştı."
        },
        tags: ["east"]
      },
      {
        d: "17–21",
        h: { en: "The death marches", tr: "Ölüm yürüyüşleri" },
        x: {
          en: "As the front approached, the SS emptied the Auschwitz complex and drove nearly 60,000 prisoners west on foot through snow and bitter cold, most of them towards Wodzisław and Gliwice, where they were loaded into open freight cars. Guards shot anyone who fell behind, and possibly as many as 15,000 died on these marches alone. The same was repeated across the collapsing Reich; historians such as Daniel Blatman estimate that about 250,000 camp prisoners perished on death marches and in massacres in the war’s last months.",
          tr: "Cephe yaklaşırken SS, Auschwitz kamp kompleksini boşalttı ve yaklaşık 60.000 mahkûmu karda, dondurucu soğukta yaya olarak batıya sürdü; çoğu Wodzisław’a ve Gliwice’ye yürütüldü, oradan da üstü açık yük vagonlarına dolduruldu. Muhafızlar geride kalan herkesi vurdu; yalnızca bu yürüyüşlerde 15.000’e varan insanın öldüğü tahmin ediliyor. Aynı şey çökmekte olan Reich’ın dört bir yanında tekrarlandı; Daniel Blatman gibi tarihçilere göre savaşın son aylarında yaklaşık 250.000 kamp mahkûmu ölüm yürüyüşlerinde ve katliamlarda hayatını kaybetti."
        },
        tags: ["hol"]
      },
      {
        d: "18",
        h: { en: "Pest is taken; the Budapest ghetto survives", tr: "Peşte düşüyor, Budapeşte gettosu kurtuluyor" },
        x: {
          en: "After weeks of street fighting, Soviet troops captured Pest, the eastern half of Budapest, and freed the city’s central ghetto, where about 70,000 Jews were still alive. Through the winter the Arrow Cross militia had shot thousands of Jews on the banks of the Danube, while diplomats such as Sweden’s Raoul Wallenberg issued protective papers that saved many lives. Wallenberg himself was detained by the Soviets on 17 January and never returned; his fate in the Soviet prison system has never been fully explained.",
          tr: "Haftalar süren sokak çatışmalarının ardından Sovyet birlikleri Budapeşte’nin doğu yakası Peşte’yi aldı ve içinde hâlâ yaklaşık 70.000 Yahudi’nin hayatta olduğu merkez gettoyu kurtardı. Kış boyunca Ok Haçlı milisler binlerce Yahudi’yi Tuna kıyısında kurşuna dizmiş; İsveçli Raoul Wallenberg gibi diplomatların dağıttığı koruma belgeleri ise pek çok hayat kurtarmıştı. Wallenberg 17 Ocak’ta Sovyetlerce gözaltına alındı ve bir daha dönmedi; Sovyet hapishanelerindeki akıbeti hiçbir zaman tam olarak aydınlatılamadı."
        },
        tags: ["east", "hol"]
      },
      {
        d: "27",
        h: { en: "Soviet soldiers reach Auschwitz", tr: "Sovyet askerleri Auschwitz’e ulaşıyor" },
        x: {
          en: "Troops of the Soviet 60th Army entered Auschwitz on the afternoon of 27 January and found about 7,000 prisoners, most of them sick or dying, left behind by the SS. In the storerooms the SS had failed to burn lay hundreds of thousands of men’s suits and women’s coats and some seven tonnes of human hair. At least 1.1 million people had been murdered at Auschwitz, about one million of them Jews; most of the others were non-Jewish Poles, Roma and Sinti, and Soviet prisoners of war. The day is now marked as International Holocaust Remembrance Day.",
          tr: "Sovyet 60. Ordusu’nun birlikleri 27 Ocak öğleden sonra Auschwitz’e girdi ve SS’in geride bıraktığı, çoğu hasta ya da ölmek üzere olan yaklaşık 7.000 mahkûm buldu. SS’in yakmaya fırsat bulamadığı depolarda yüz binlerce erkek takım elbisesi ve kadın paltosuyla yedi ton kadar insan saçı duruyordu. Auschwitz’te en az 1,1 milyon insan öldürülmüştü; bunların bir milyon kadarı Yahudi, geri kalanların çoğu Yahudi olmayan Polonyalılar, Romanlar ve Sintiler ile Sovyet savaş esirleriydi. 27 Ocak bugün Uluslararası Holokost Anma Günü olarak anılıyor."
        },
        tags: ["hol", "east"]
      },
      {
        d: "30",
        h: { en: "The sinking of the Wilhelm Gustloff", tr: "Wilhelm Gustloff’un batışı" },
        x: {
          en: "As the Red Army cut off East Prussia, hundreds of thousands of civilians fled across the frozen lagoons and the Baltic. On the night of 30 January the Soviet submarine S-13 torpedoed the liner Wilhelm Gustloff, packed with refugees, wounded soldiers and naval personnel, off the coast of Pomerania. Estimates of the dead run from about 5,000 to more than 9,000, many of them children — probably the heaviest loss of life ever in the sinking of a single ship.",
          tr: "Kızıl Ordu Doğu Prusya’nın bağlantısını keserken yüz binlerce sivil donmuş lagünlerin üzerinden ve Baltık Denizi yoluyla kaçmaya çalıştı. 30 Ocak gecesi Sovyet denizaltısı S-13, Pomeranya kıyısı açıklarında mültecilerle, yaralı askerlerle ve deniz personeliyle tıka basa dolu Wilhelm Gustloff yolcu gemisini torpilledi. Ölü sayısına ilişkin tahminler 5.000 civarından 9.000’in üzerine kadar uzanıyor ve ölenler arasında çok sayıda çocuk vardı; bu, büyük olasılıkla tek bir geminin batışında yaşanmış en büyük can kaybıdır."
        },
        tags: ["sea", "east"]
      }
    ]
  });

  /* ----------------------------------------------------------- February */
  months.push({
    m: 2,
    title: { en: "Yalta, Dresden and Iwo Jima", tr: "Yalta, Dresden ve Iwo Jima" },
    intro: {
      en: "In the Crimea, Roosevelt, Churchill and Stalin met to shape the peace while their armies closed in on Germany from east and west. Budapest fell after a siege of seven weeks, Allied bombers turned Dresden into a firestorm, and in the Pacific the Americans landed on Iwo Jima and fought through the ruins of Manila. On 23 February, answering the deadline set at Yalta, Türkiye declared war on Germany and Japan.",
      tr: "Kırım’da Roosevelt, Churchill ve Stalin barışı biçimlendirmek için bir araya gelirken orduları Almanya’yı doğudan ve batıdan kıskaca alıyordu. Yedi haftalık kuşatmanın ardından Budapeşte düştü, Müttefik bombardıman uçakları Dresden’i bir ateş fırtınasına çevirdi; Pasifik’te ise Amerikalılar Iwo Jima’ya çıktı ve Manila’nın yıkıntıları arasında savaştı. Yalta’da konan son tarihe uyan Türkiye de 23 Şubat’ta Almanya’ya ve Japonya’ya savaş ilan etti."
    },
    why: {
      en: "Yalta set the frame of postwar Europe — zones in Germany, new borders for Poland and a Soviet promise to fight Japan — and made the United Nations conference a reality. For Türkiye the declaration of war was the ticket to San Francisco and to a seat among the founders of the new world organisation.",
      tr: "Yalta, savaş sonrası Avrupa’nın çerçevesini çizdi — Almanya’da işgal bölgeleri, Polonya için yeni sınırlar ve Sovyetlerin Japonya’ya karşı savaşa gireceği sözü — ve Birleşmiş Milletler konferansını gerçeğe dönüştürdü. Türkiye için savaş ilanı, San Francisco’ya ve yeni dünya örgütünün kurucuları arasında bir sandalyeye açılan kapıydı."
    },
    events: [
      {
        d: "3",
        h: { en: "The battle for Manila", tr: "Manila muharebesi" },
        x: {
          en: "American troops reached the edge of Manila on 3 February and freed thousands of Allied civilians interned at the University of Santo Tomas. Instead of the open city MacArthur had hoped for, they met some 16,000 Japanese sailors and soldiers under Rear Admiral Sanji Iwabuchi, who fought street by street until 3 March. About 100,000 Filipino civilians died, many murdered by Japanese troops and many killed in the crossfire and the American shelling; the old walled city, Intramuros, was reduced to rubble.",
          tr: "Amerikan birlikleri 3 Şubat’ta Manila’nın eteklerine ulaştı ve Santo Tomas Üniversitesi’nde tutulan binlerce Müttefik sivili kurtardı. MacArthur’un umduğu açık şehir yerine karşılarında Tuğamiral Sanji Iwabuchi komutasındaki 16.000 kadar Japon denizci ve asker buldular; bunlar 3 Mart’a dek sokak sokak çarpıştı. Yaklaşık 100.000 Filipinli sivil öldü; birçoğu Japon askerlerince katledildi, pek çoğu da çapraz ateşte ve Amerikan topçusunun bombardımanında can verdi. Surlarla çevrili eski şehir İntramuros moloz yığınına döndü."
        },
        tags: ["pac"]
      },
      {
        d: "4–11",
        h: { en: "The Yalta Conference", tr: "Yalta Konferansı" },
        x: {
          en: "At the Livadia Palace near Yalta, the Big Three agreed to divide defeated Germany into zones, with a French zone carved out of the British and American ones, and to call a conference in San Francisco on 25 April to found the United Nations, open to the Allied nations and to any state that declared war on the common enemy by 1 March. Poland was to cede its eastern lands to the Soviet Union, be compensated in the west and be ruled by a provisional government reorganised on a broader democratic basis, which was to hold free elections — a promise Stalin did not keep. In a secret agreement he pledged to enter the war against Japan two or three months after Germany’s defeat. The conference also agreed that the foreign ministers would consider Soviet proposals to revise the Montreux Convention on the Straits, and that Türkiye would be informed at the appropriate moment.",
          tr: "Yalta yakınlarındaki Livadiya Sarayı’nda Üç Büyükler, yenilen Almanya’yı işgal bölgelerine ayırmayı — İngiliz ve Amerikan bölgelerinden bir de Fransız bölgesi çıkarılacaktı — ve Birleşmiş Milletler’i kurmak üzere 25 Nisan’da San Francisco’da, Müttefik uluslara ve 1 Mart’a kadar ortak düşmana savaş ilan edecek devletlere açık bir konferans toplamayı kararlaştırdı. Polonya doğudaki topraklarını Sovyetler Birliği’ne bırakacak, karşılığını batıda alacak ve daha geniş bir demokratik temelde yeniden düzenlenip serbest seçimler yapacak geçici bir hükümetle yönetilecekti; Stalin bu sözü tutmadı. Gizli bir anlaşmayla da Almanya’nın yenilgisinden iki üç ay sonra Japonya’ya karşı savaşa girmeyi üstlendi. Konferans ayrıca dışişleri bakanlarının Montrö Boğazlar Sözleşmesi’nin değiştirilmesine ilişkin Sovyet önerilerini ele almasını ve Türkiye’ye uygun zamanda bilgi verilmesini kararlaştırdı."
        },
        tags: ["dip", "tr"]
      },
      {
        d: "8",
        h: { en: "Into the Reichswald", tr: "Reichswald’a doğru" },
        x: {
          en: "The First Canadian Army, with British divisions under its command, opened Operation Veritable to clear the Reichswald forest and the land between the Maas and the Rhine. The Germans had flooded the Roer valley, delaying the American attack from the south, Operation Grenade, until 23 February, and the fighting in mud and flooded fields dragged on into March. When it ended, the Allies held the west bank of the Rhine along most of its length.",
          tr: "İngiliz tümenlerini de emrinde bulunduran 1. Kanada Ordusu, Reichswald ormanını ve Maas ile Ren arasındaki toprakları temizlemek için Veritable Harekâtı’nı başlattı. Almanlar Roer vadisini sular altında bırakarak güneyden yapılacak Amerikan saldırısı Grenade Harekâtı’nı 23 Şubat’a kadar geciktirmişti; çamurda ve su basmış tarlalarda süren çarpışmalar marta dek uzadı. Harekât bittiğinde Müttefikler Ren’in batı kıyısının büyük kısmını tutuyordu."
        },
        tags: ["west"]
      },
      {
        d: "13",
        h: { en: "Budapest falls", tr: "Budapeşte düşüyor" },
        x: {
          en: "On the night of 11 February the last German and Hungarian defenders of Buda, the hilly western half of the city, tried to break out; of tens of thousands, only a few hundred reached their own lines. On 13 February the Red Army took the castle district, ending a siege that had lasted since late December. The battle cost the lives of about 38,000 of the city’s civilians and left the Danube bridges and much of Budapest in ruins.",
          tr: "11 Şubat gecesi şehrin tepelik batı yakası Buda’yı savunan son Alman ve Macar birlikleri kuşatmayı yarmayı denedi; on binlerce askerden ancak birkaç yüzü kendi hatlarına ulaşabildi. Kızıl Ordu 13 Şubat’ta kale semtini aldı ve aralık sonundan beri süren kuşatma sona erdi. Muharebe şehrin yaklaşık 38.000 sivilinin hayatına mal oldu; Tuna köprüleri ve Budapeşte’nin büyük bölümü yıkıntıya döndü."
        },
        tags: ["east"]
      },
      {
        d: "13–15",
        h: { en: "The bombing of Dresden", tr: "Dresden’in bombalanması" },
        x: {
          en: "On the night of 13 February two waves of RAF Lancasters struck Dresden, a city crowded with refugees from the east, and American bombers followed on each of the next two days. The raids created a firestorm that destroyed the historic centre. A commission of historians appointed by the city concluded in 2010 that between 22,700 and 25,000 people died — far fewer than the hundreds of thousands claimed by Nazi propaganda and repeated for decades after the war. Whether the raids served a military purpose has been debated ever since.",
          tr: "13 Şubat gecesi RAF’ın Lancaster uçakları iki dalga hâlinde, doğudan kaçan mültecilerle dolu Dresden’e saldırdı; sonraki iki gün de Amerikan bombardıman uçakları geldi. Saldırılar tarihî merkezi yok eden bir ateş fırtınası yarattı. Şehrin görevlendirdiği tarihçiler komisyonu 2010’da 22.700 ile 25.000 arasında insanın öldüğü sonucuna vardı; bu sayı, Nazi propagandasının öne sürdüğü ve savaştan sonra on yıllarca tekrarlanan yüz binlerden çok daha azdı. Saldırıların askerî bir amaca hizmet edip etmediği o günden beri tartışılıyor."
        },
        tags: ["air"]
      },
      {
        d: "19",
        h: { en: "Landing on Iwo Jima", tr: "Iwo Jima’ya çıkarma" },
        x: {
          en: "Two Marine divisions stormed ashore on Iwo Jima, a small volcanic island halfway between the Marianas and Tokyo, wanted as an emergency base for B-29 bombers and a field for their escort fighters. General Tadamichi Kuribayashi had turned the island into a maze of tunnels and bunkers and forbade his men to waste their lives in mass charges. The black volcanic sand bogged down men and vehicles, and some 2,400 Marines were killed or wounded on the first day alone.",
          tr: "İki Deniz Piyadesi tümeni, Mariana Adaları ile Tokyo’nun ortasındaki küçük volkanik ada Iwo Jima’ya hücumla çıktı; ada, B-29 bombardıman uçakları için bir acil iniş üssü, onlara eşlik edecek avcılar için de bir havaalanı olarak isteniyordu. General Tadamichi Kuribayashi adayı tüneller ve sığınaklardan oluşan bir labirente çevirmiş, askerlerinin toplu hücumlarda hayatlarını boşa harcamasını yasaklamıştı. Siyah volkanik kum insanları ve araçları batağa saplıyordu; yalnızca ilk gün 2.400 kadar deniz piyadesi öldü ya da yaralandı."
        },
        tags: ["pac"]
      },
      {
        d: "23",
        h: { en: "The flag on Suribachi", tr: "Suribachi’deki bayrak" },
        x: {
          en: "On the fifth day of the battle Marines reached the summit of Mount Suribachi, the volcanic cone at the island’s southern tip, and raised a small American flag. A few hours later a larger one replaced it, and Associated Press photographer Joe Rosenthal’s picture of that second raising became one of the most famous images of the war. The fighting was far from over — three of the six men in the photograph would die on the island in the weeks that followed.",
          tr: "Muharebenin beşinci gününde deniz piyadeleri adanın güney ucundaki volkan konisi Suribachi Dağı’nın zirvesine ulaşıp küçük bir Amerikan bayrağı dikti. Birkaç saat sonra yerine daha büyüğü konuldu; Associated Press fotoğrafçısı Joe Rosenthal’ın bu ikinci bayrak dikişini gösteren karesi savaşın en ünlü görüntülerinden biri oldu. Çarpışmalar bitmekten çok uzaktı; fotoğraftaki altı askerden üçü sonraki haftalarda adada hayatını kaybedecekti."
        },
        tags: ["pac"]
      },
      {
        d: "23",
        h: { en: "Türkiye declares war", tr: "Türkiye savaş ilan ediyor" },
        x: {
          en: "The Grand National Assembly heard Prime Minister Şükrü Saracoğlu and voted unanimously to declare war on Germany and Japan and to adhere to the Declaration by United Nations. Militarily the decision was a formality — no Turkish soldier would go into battle — but it met the condition set at Yalta, that only states at war with the Axis by 1 March would be invited to the founding conference in San Francisco. Egypt, Syria, Lebanon, Saudi Arabia and several Latin American states took the same step in those weeks.",
          tr: "Türkiye Büyük Millet Meclisi, Başbakan Şükrü Saracoğlu’nu dinledikten sonra Almanya’ya ve Japonya’ya savaş ilan edilmesini ve Birleşmiş Milletler Beyannamesi’ne katılınmasını oybirliğiyle kabul etti. Karar askerî açıdan bir formaliteydi, hiçbir Türk askeri çarpışmaya girmeyecekti; ama San Francisco’daki kuruluş konferansına yalnızca 1 Mart’a kadar Mihver’e savaş ilan etmiş devletlerin çağrılacağı yolundaki Yalta şartını karşılıyordu. Mısır, Suriye, Lübnan, Suudi Arabistan ve birkaç Latin Amerika ülkesi de o haftalarda aynı adımı attı."
        },
        tags: ["tr", "dip"]
      }
    ]
  });

  /* -------------------------------------------------------------- March */
  months.push({
    m: 3,
    title: { en: "Across the Rhine", tr: "Ren’in Ötesine" },
    intro: {
      en: "In the west the Allies seized a bridge at Remagen and then crossed the Rhine in force, while Hitler ordered Germany itself to be destroyed rather than surrendered. Over Tokyo a single night of fire killed tens of thousands, and in Burma the British Fourteenth Army took Mandalay. For Türkiye the month brought a chill from the north, when Moscow announced that it would not renew the 1925 treaty of friendship.",
      tr: "Batıda Müttefikler Remagen’de bir köprüyü ele geçirdi, ardından Ren’i büyük kuvvetlerle geçti; Hitler ise Almanya’nın teslim edilmesindense yok edilmesini emretti. Tokyo’da tek bir gecelik yangın on binlerce insanı öldürdü, Birmanya’da İngiliz 14. Ordusu Mandalay’ı aldı. Türkiye için ay, Moskova’nın 1925 dostluk antlaşmasını yenilemeyeceğini bildirmesiyle kuzeyden esen soğuk bir rüzgâr getirdi."
    },
    why: {
      en: "The Rhine was Germany’s last great natural barrier in the west; once it was crossed, the end came within weeks. The Tokyo raid showed how far the bombing of cities had gone, and the Soviet note to Ankara opened the pressure on Türkiye that would help draw it into the Western alliance after the war.",
      tr: "Ren, Almanya’nın batıdaki son büyük doğal engeliydi; bu engel aşılınca savaşın sonu birkaç hafta içinde geldi. Tokyo baskını şehirlerin bombalanmasının nereye vardığını gösterdi; Moskova’nın Ankara’ya verdiği nota ise savaştan sonra Türkiye’yi Batı ittifakına yaklaştıracak Sovyet baskısının başlangıcı oldu."
    },
    events: [
      {
        d: "7",
        h: { en: "The bridge at Remagen", tr: "Remagen Köprüsü" },
        x: {
          en: "Men of the US 9th Armored Division found the Ludendorff railway bridge at Remagen still standing; the German demolition charges went off but failed to bring it down. Lieutenant Karl Timmermann’s company raced across under fire, and within a day thousands of American troops were over the Rhine. Hitler had several officers shot for the loss; the damaged bridge itself collapsed on 17 March, killing and injuring dozens of the American engineers repairing it, but by then pontoon bridges were carrying the traffic.",
          tr: "ABD 9. Zırhlı Tümeni’nin askerleri Remagen’deki Ludendorff demiryolu köprüsünü hâlâ ayakta buldu; Alman yıkım patlayıcıları infilak etmiş ama köprüyü çökertememişti. Teğmen Karl Timmermann’ın bölüğü ateş altında karşıya koştu ve bir gün içinde binlerce Amerikan askeri Ren’i geçti. Hitler köprünün kaybı yüzünden birkaç subayı kurşuna dizdirdi; hasarlı köprü 17 Mart’ta çöktü ve onu onaran Amerikan istihkâmcılarından onlarcası öldü ya da yaralandı, ama o sırada trafik çoktan duba köprülerden akıyordu."
        },
        tags: ["west"]
      },
      {
        d: "9",
        h: { en: "Japan seizes Indochina", tr: "Japonya Çinhindi’ne el koyuyor" },
        x: {
          en: "Fearing an Allied landing and a French rising, the Japanese overthrew the French colonial administration in Indochina in a single night, interning French troops and officials and killing many who resisted. Days later Emperor Bao Dai declared Vietnam independent under Japanese protection. The coup came on top of a catastrophe already under way — a famine in northern Vietnam, made worse by wartime requisitions, that killed hundreds of thousands and perhaps as many as two million people — and it opened the way for Ho Chi Minh’s Viet Minh.",
          tr: "Bir Müttefik çıkarmasından ve Fransız ayaklanmasından çekinen Japonlar, Çinhindi’ndeki Fransız sömürge yönetimini tek gecede devirdi; Fransız askerlerini ve memurlarını enterne etti, direnenlerin birçoğunu öldürdü. Birkaç gün sonra İmparator Bao Dai, Japon himayesinde Vietnam’ın bağımsızlığını ilan etti. Darbe, zaten sürmekte olan bir felaketin üstüne geldi — savaş dönemi el koymalarıyla ağırlaşan ve Kuzey Vietnam’da yüz binlerce, belki iki milyona varan insanın ölümüne yol açan bir kıtlık — ve Ho Chi Minh’in Viet Minh hareketinin önünü açtı."
        },
        tags: ["asia", "dip"]
      },
      {
        d: "9–10",
        h: { en: "Tokyo in flames", tr: "Alevler içinde Tokyo" },
        x: {
          en: "On the night of 9–10 March some 300 B-29 bombers, sent in low and in darkness on the orders of General Curtis LeMay, dropped incendiary bombs on the crowded wooden districts of eastern Tokyo. Driven by a strong wind, the fires merged into a firestorm that burned out about 41 square kilometres (16 square miles) of the city. At least 80,000 and perhaps more than 100,000 people died, most of them women, children and the elderly, and about a million lost their homes; it is often described as the most destructive single air raid in history.",
          tr: "9–10 Mart gecesi, General Curtis LeMay’in emriyle alçaktan ve karanlıkta gönderilen 300 kadar B-29, doğu Tokyo’nun ahşap evlerle dolu kalabalık mahallelerine yangın bombaları yağdırdı. Sert rüzgârın körüklediği yangınlar birleşerek şehrin yaklaşık 41 kilometrekaresini kül eden bir ateş fırtınasına dönüştü. En az 80.000, belki 100.000’i aşkın insan öldü; ölenlerin çoğu kadın, çocuk ve yaşlıydı, bir milyon kadar insan da evsiz kaldı. Bu baskın çoğu zaman tarihin tek seferde en yıkıcı hava saldırısı olarak anılır."
        },
        tags: ["air", "pac"]
      },
      {
        d: "19",
        h: { en: "Hitler’s Nero Decree", tr: "Hitler’in Nero Kararnamesi" },
        x: {
          en: "Hitler ordered the destruction of everything in Germany that the advancing Allies might use — bridges, railways, factories, power stations, supply depots — a scorched-earth order later known as the Nero Decree. Carried out, it would have left the German people without food, water or work. Albert Speer, the armaments minister, quietly worked with local officials and industrialists to ignore it; after the war he told of Hitler saying that if the war was lost, the nation would be lost too, though only Speer’s own account records the remark.",
          tr: "Hitler, ilerleyen Müttefiklerin işine yarayabilecek her şeyin — köprülerin, demiryollarının, fabrikaların, santrallerin, ikmal depolarının — yok edilmesini emretti; bu yakıp yıkma emri sonradan Nero Kararnamesi diye anıldı. Uygulansaydı Alman halkı yiyeceksiz, susuz ve işsiz kalacaktı. Silahlanma Bakanı Albert Speer, yerel yöneticiler ve sanayicilerle birlikte emrin uygulanmasını sessizce engelledi; savaştan sonra Hitler’in, savaş kaybedilirse milletin de kaybolacağını söylediğini anlattı, ama bu söz yalnızca Speer’in kendi anlatımına dayanıyor."
        },
        tags: ["home", "west"]
      },
      {
        d: "19",
        h: { en: "Moscow denounces the 1925 treaty", tr: "Moskova 1925 antlaşmasını feshediyor" },
        x: {
          en: "Soviet Foreign Minister Vyacheslav Molotov told the Turkish ambassador, Selim Sarper, that the USSR would not renew the Treaty of Friendship and Neutrality signed in Paris in December 1925, which was due to expire later in 1945. The treaty, Moscow said, no longer matched the new situation and needed serious improvement. Coming only weeks after Türkiye had joined the Allies, the note alarmed Ankara; in June it would become clear what Moscow had in mind.",
          tr: "Sovyet Dışişleri Bakanı Vyaçeslav Molotov, Türkiye’nin Moskova Büyükelçisi Selim Sarper’e, Aralık 1925’te Paris’te imzalanan ve süresi 1945 içinde dolacak Dostluk ve Tarafsızlık Antlaşması’nı Sovyetler Birliği’nin yenilemeyeceğini bildirdi. Moskova’ya göre antlaşma yeni duruma artık uymuyor, ciddi biçimde iyileştirilmesi gerekiyordu. Türkiye’nin Müttefiklerin safına katılmasından yalnızca birkaç hafta sonra gelen nota Ankara’yı tedirgin etti; Moskova’nın aklından geçenler haziranda açıkça ortaya çıkacaktı."
        },
        tags: ["tr", "dip"]
      },
      {
        d: "20",
        h: { en: "Mandalay retaken", tr: "Mandalay geri alınıyor" },
        x: {
          en: "After crossing the Irrawaddy, General William Slim’s Fourteenth Army — British, Indian and African troops — seized the key base of Meiktila in early March and then took Mandalay, Burma’s old royal capital, where the Japanese held out in Fort Dufferin until 20 March. Slim’s deception had drawn the Japanese reserves to the wrong place, and the battles broke the Japanese army in Burma. The road south to Rangoon now lay open, with the monsoon only weeks away.",
          tr: "İravadi’yi geçen General William Slim’in İngiliz, Hint ve Afrikalı askerlerden oluşan 14. Ordusu mart başında kilit üs Meiktila’yı ele geçirdi, ardından Birmanya’nın eski kraliyet başkenti Mandalay’ı aldı; Japonlar Dufferin Kalesi’nde 20 Mart’a kadar direndi. Slim’in aldatmacası Japon ihtiyatlarını yanlış yere çekmişti ve bu muharebeler Birmanya’daki Japon ordusunun belini kırdı. Güneyde Rangun’a giden yol artık açıktı; muson yağmurlarına ise yalnızca birkaç hafta vardı."
        },
        tags: ["asia"]
      },
      {
        d: "22–24",
        h: { en: "Crossing the Rhine", tr: "Ren’in geçilmesi" },
        x: {
          en: "On the night of 22 March General George Patton’s troops slipped across the Rhine at Oppenheim almost unopposed. The next night Field Marshal Bernard Montgomery’s army group crossed near Wesel and Rees in Operation Plunder, after a vast artillery bombardment, and on 24 March two airborne divisions dropped beyond the river in Operation Varsity, the largest airborne operation ever carried out on a single day. Within days the Allies were breaking out into the heart of Germany, and the Ruhr, its industrial core, was about to be encircled.",
          tr: "22 Mart gecesi General George Patton’ın birlikleri Oppenheim’da neredeyse hiç direnişle karşılaşmadan Ren’i geçti. Ertesi gece Mareşal Bernard Montgomery’nin ordular grubu, dev bir topçu bombardımanının ardından Plunder Harekâtı’yla Wesel ve Rees yakınlarında nehri aştı; 24 Mart’ta da iki hava indirme tümeni Varsity Harekâtı’nda nehrin ötesine atladı. Bu, tek bir günde gerçekleştirilmiş en büyük hava indirme harekâtıydı. Birkaç gün içinde Müttefikler Almanya’nın içlerine doğru yarma yapıyordu; ülkenin sanayi kalbi Ruhr kuşatılmak üzereydi."
        },
        tags: ["west", "air"]
      },
      {
        d: "26",
        h: { en: "The end on Iwo Jima", tr: "Iwo Jima’da son" },
        x: {
          en: "The last organised Japanese attack on Iwo Jima came before dawn on 26 March, and the island was declared secure the same day. Almost 7,000 Americans had been killed; of some 21,000 Japanese defenders, only 216 were taken prisoner during the battle. In mid-March Admiral Chester Nimitz had paid tribute to the Marines with the words “Among the Americans who served on Iwo Island, uncommon valor was a common virtue.” By the war’s end more than 2,000 damaged or fuel-short B-29s had made emergency landings on the island.",
          tr: "Iwo Jima’daki son örgütlü Japon saldırısı 26 Mart şafağından önce geldi ve ada aynı gün güvenli ilan edildi. Yaklaşık 7.000 Amerikalı ölmüştü; 21.000 kadar Japon savunucudan ise muharebe sırasında yalnızca 216’sı esir alındı. Amiral Chester Nimitz mart ortasında deniz piyadelerini “Iwo Adası’nda görev yapan Amerikalılar arasında olağanüstü yiğitlik olağan bir erdemdi” sözleriyle anmıştı. Savaşın sonuna dek hasar görmüş ya da yakıtı tükenmek üzere olan 2.000’i aşkın B-29 adaya acil iniş yaptı."
        },
        tags: ["pac"]
      }
    ]
  });

  /* -------------------------------------------------------------- April */
  months.push({
    m: 4,
    title: { en: "Camps Opened, Dictators Fallen", tr: "Açılan Kamplar, Düşen Diktatörler" },
    intro: {
      en: "In April the Third Reich collapsed. American and British troops opened the concentration camps and showed the world what they held, the Red Army stormed Berlin, and Soviet and American soldiers met on the Elbe. Roosevelt died in Georgia, Mussolini was shot by partisans and Hitler killed himself in his bunker, while on Okinawa the bloodiest battle of the Pacific war had begun.",
      tr: "Üçüncü Reich nisanda çöktü. Amerikan ve İngiliz askerleri toplama kamplarının kapılarını açıp içlerinde olanları dünyaya gösterdi, Kızıl Ordu Berlin’e yüklendi, Sovyet ve Amerikan askerleri Elbe’de buluştu. Roosevelt Georgia’da öldü, Mussolini partizanlarca kurşuna dizildi, Hitler sığınağında canına kıydı; Okinava’da ise Pasifik savaşının en kanlı muharebesi başlamıştı."
    },
    why: {
      en: "With Hitler dead and the Allies meeting in the middle of Germany, the war in Europe was days from its end. The camps made the moral meaning of the war impossible to deny, and in San Francisco the victors began to build the institution meant to prevent another such war — with Türkiye at the table.",
      tr: "Hitler ölmüş, Müttefikler Almanya’nın ortasında buluşmuştu; Avrupa’daki savaşın bitmesine günler kalmıştı. Kamplar bu savaşın ahlaki anlamını inkâr edilemez kıldı; San Francisco’da ise galipler böyle bir savaşın bir daha yaşanmaması için kurulacak örgütün temellerini atmaya başladı ve masada Türkiye de vardı."
    },
    events: [
      {
        d: "1",
        h: { en: "The landing on Okinawa", tr: "Okinava çıkarması" },
        x: {
          en: "On Easter Sunday, 1 April, more than 60,000 American soldiers and Marines landed on Okinawa, the main island of the Ryukyus, about 550 kilometres from Kyushu, and met almost no resistance on the beaches. General Mitsuru Ushijima had pulled his 32nd Army back into fortified lines in the south, where it would fight for nearly three months. At sea, waves of kamikaze aircraft struck the Allied fleet, and on 7 April American carrier planes sank the giant battleship Yamato, sent on a mission from which it was not expected to return, with most of its crew of more than 3,000.",
          tr: "Paskalya Pazarı’na denk gelen 1 Nisan’da 60.000’i aşkın Amerikan askeri ve deniz piyadesi, Kyushu’ya 550 kilometre kadar uzaklıktaki Ryukyu Adaları’nın ana adası Okinava’ya çıktı ve kumsallarda neredeyse hiç direnişle karşılaşmadı. General Mitsuru Ushijima 32. Ordu’yu adanın güneyindeki tahkimatlı hatlara çekmişti; burada yaklaşık üç ay savaşacaktı. Denizde kamikaze uçakları dalga dalga Müttefik filosuna saldırdı; 7 Nisan’da Amerikan uçak gemilerinden kalkan uçaklar, geri dönmesi beklenmeyen bir göreve gönderilen dev zırhlı Yamato’yu 3.000’i aşkın mürettebatının çoğuyla birlikte batırdı."
        },
        tags: ["pac", "sea"]
      },
      {
        d: "11–15",
        h: { en: "The camps before the world’s eyes", tr: "Dünyanın gözü önünde kamplar" },
        x: {
          en: "On 11 April American troops reached Buchenwald, where some 21,000 prisoners were still alive, and the next day Generals Eisenhower, Bradley and Patton walked through Ohrdruf, a subcamp where prisoners had been murdered only days before. Eisenhower ordered soldiers, journalists and members of Congress to see the camps for themselves, and on 15 April wrote to General George Marshall, “The things I saw beggar description.” That same day British troops entered Bergen-Belsen, where some 60,000 starving, typhus-stricken people lay among thousands of unburied dead; despite every effort, more than 13,000 died after liberation. Anne Frank and her sister Margot had died there of typhus only weeks before.",
          tr: "11 Nisan’da Amerikan birlikleri, 21.000 kadar mahkûmun hâlâ hayatta olduğu Buchenwald’a ulaştı; ertesi gün Generaller Eisenhower, Bradley ve Patton, mahkûmların birkaç gün önce katledildiği yan kamp Ohrdruf’u dolaştı. Eisenhower askerlerin, gazetecilerin ve Kongre üyelerinin kampları kendi gözleriyle görmesini emretti ve 15 Nisan’da General George Marshall’a “Gördüğüm şeyler tarif edilemez” diye yazdı. Aynı gün İngiliz birlikleri, açlıktan ve tifüsten kırılan 60.000 kadar insanın binlerce gömülmemiş cesedin arasında yattığı Bergen-Belsen’e girdi; bütün çabalara karşın kurtuluştan sonra 13.000’i aşkın kişi öldü. Anne Frank ile ablası Margot da yalnızca birkaç hafta önce burada tifüsten ölmüştü."
        },
        tags: ["hol", "west"]
      },
      {
        d: "12",
        h: { en: "Roosevelt dies; Truman takes the oath", tr: "Roosevelt ölüyor, Truman yemin ediyor" },
        x: {
          en: "Franklin D. Roosevelt, president since 1933 and elected four times, died of a cerebral haemorrhage at Warm Springs, Georgia, a few weeks after returning exhausted from Yalta. Vice President Harry S. Truman, who had been told little about foreign policy and nothing about the atomic bomb project, was sworn in that evening. The next day he told reporters, “Boys, if you ever pray, pray for me now.” Millions mourned Roosevelt across the Allied world; in Berlin, Goebbels hailed his death as the turning point that never came.",
          tr: "1933’ten beri başkanlık yapan ve dört kez seçilen Franklin D. Roosevelt, Yalta’dan bitkin dönmesinden birkaç hafta sonra Georgia’daki Warm Springs’te beyin kanamasından öldü. Dış politika hakkında pek az bilgilendirilmiş, atom bombası projesinden ise hiç haberi olmayan Başkan Yardımcısı Harry S. Truman aynı akşam yemin etti. Ertesi gün gazetecilere “Çocuklar, eğer dua ediyorsanız, şimdi benim için dua edin” dedi. Müttefik dünyasında milyonlar Roosevelt’in yasını tuttu; Berlin’de ise Goebbels bu ölümü beklenen dönüm noktası diye selamladı; ama o dönüm noktası hiç gelmedi."
        },
        tags: ["dip", "home"]
      },
      {
        d: "13",
        h: { en: "Vienna falls", tr: "Viyana düşüyor" },
        x: {
          en: "After a week of fighting in its streets, the Soviet 2nd and 3rd Ukrainian Fronts took Vienna. An Austrian resistance group inside the German garrison had tried to hand the city over and been betrayed; three of its officers were hanged in public days before the end. Two weeks later the Soviets installed a provisional Austrian government under the veteran Social Democrat Karl Renner, and Austria, annexed by Hitler in 1938, began its return as a separate state.",
          tr: "Sokaklarında bir hafta süren çarpışmaların ardından Sovyet 2. ve 3. Ukrayna Cepheleri Viyana’yı aldı. Alman garnizonu içindeki bir Avusturya direniş grubu şehri teslim etmeye çalışmış, ama ihbar edilmişti; grubun üç subayı şehrin düşüşünden birkaç gün önce halkın gözü önünde asıldı. İki hafta sonra Sovyetler, deneyimli Sosyal Demokrat Karl Renner başkanlığında geçici bir Avusturya hükümeti kurdu; 1938’de Hitler’in ilhak ettiği Avusturya, ayrı bir devlet olarak yeniden doğma yoluna girdi."
        },
        tags: ["east"]
      },
      {
        d: "16",
        h: { en: "The battle for Berlin begins", tr: "Berlin muharebesi başlıyor" },
        x: {
          en: "Before dawn on 16 April Zhukov’s 1st Belorussian Front opened the Berlin operation with a bombardment from thousands of guns across the Oder, but on the Seelow Heights his armies were held up for three days; to the south, Konev’s 1st Ukrainian Front broke through faster, and Stalin let the two marshals race each other. By 20 April, Hitler’s birthday, Soviet artillery was shelling the capital, and on 25 April the two fronts closed the ring around Berlin. That same day, at Strehla and Torgau on the Elbe, soldiers of the US 69th Infantry Division met men of the Soviet 58th Guards Rifle Division, cutting what was left of the Reich in two.",
          tr: "16 Nisan’da şafaktan önce Jukov’un 1. Beyaz Rusya Cephesi, Oder boyunca binlerce topla açtığı ateşle Berlin harekâtını başlattı, ama orduları Seelow Tepeleri’nde üç gün duraksadı; güneyde Konev’in 1. Ukrayna Cephesi daha hızlı yarma yaptı ve Stalin iki mareşali birbiriyle yarıştırdı. Hitler’in doğum günü olan 20 Nisan’da Sovyet topçusu başkenti dövmeye başlamıştı; 25 Nisan’da iki cephe Berlin’in çevresindeki kuşatma çemberini kapattı. Aynı gün Elbe kıyısında, Strehla ve Torgau’da ABD 69. Piyade Tümeni’nin askerleri Sovyet 58. Muhafız Piyade Tümeni’nin askerleriyle buluştu ve Reich’tan geriye kalan topraklar ikiye bölündü."
        },
        tags: ["east"]
      },
      {
        d: "25",
        h: { en: "The San Francisco Conference opens", tr: "San Francisco Konferansı açılıyor" },
        x: {
          en: "Delegates of the nations at war with the Axis — fifty in the end — gathered in San Francisco’s War Memorial Opera House for the United Nations Conference on International Organization, working from the plan drafted at Dumbarton Oaks in 1944 and amended at Yalta. Türkiye, admitted thanks to its February declaration of war, sent a delegation led by Foreign Minister Hasan Saka. Over two months the smaller states fought hard, and with some success, to limit the powers of the great ones, though the permanent members of the Security Council kept their veto.",
          tr: "Mihver’le savaş hâlindeki ulusların — sonunda sayıları elliyi bulacaktı — temsilcileri, 1944’te Dumbarton Oaks’ta hazırlanıp Yalta’da değiştirilen tasarı üzerinde çalışmak üzere San Francisco’daki Savaş Anıtı Opera Binası’nda toplanan Birleşmiş Milletler Uluslararası Örgüt Konferansı’na katıldı. Türkiye, şubattaki savaş ilanı sayesinde konferansa kabul edilmişti; heyetine Dışişleri Bakanı Hasan Saka başkanlık ediyordu. İki ay boyunca küçük devletler büyüklerin yetkilerini sınırlamak için sıkı ve kısmen başarılı bir mücadele verdi; yine de Güvenlik Konseyi’nin daimî üyeleri veto hakkını korudu."
        },
        tags: ["dip", "tr"]
      },
      {
        d: "28",
        h: { en: "Mussolini’s end", tr: "Mussolini’nin sonu" },
        x: {
          en: "Trying to escape towards Switzerland in a German greatcoat, Benito Mussolini was recognised by Italian partisans near Lake Como and shot the next day, 28 April, at Giulino di Mezzegra, together with his companion Clara Petacci. Their bodies were hung upside down from the roof of a petrol station in Piazzale Loreto in Milan, where Fascists had displayed the bodies of executed partisans the summer before. On 29 April German envoys signed the surrender of all German forces in Italy at Caserta, to take effect on 2 May.",
          tr: "Bir Alman askerî kaputuna bürünüp İsviçre’ye kaçmaya çalışan Benito Mussolini, Como Gölü yakınlarında İtalyan partizanlarca tanındı ve ertesi gün, 28 Nisan’da, sevgilisi Clara Petacci ile birlikte Giulino di Mezzegra’da kurşuna dizildi. Cesetleri, faşistlerin bir önceki yaz kurşuna dizilmiş partizanların cesetlerini teşhir ettiği Milano’daki Piazzale Loreto’da bir benzin istasyonunun çatısına baş aşağı asıldı. 29 Nisan’da Alman temsilciler Caserta’da, İtalya’daki bütün Alman kuvvetlerinin 2 Mayıs’ta yürürlüğe girecek teslim belgesini imzaladı."
        },
        tags: ["med"]
      },
      {
        d: "30",
        h: { en: "Hitler’s suicide", tr: "Hitler’in intiharı" },
        x: {
          en: "With Soviet troops a few hundred metres away, Adolf Hitler shot himself in the bunker beneath the Reich Chancellery on the afternoon of 30 April; Eva Braun, whom he had married the night before, took poison beside him. In his political testament he blamed the Jews for the war to the very end, expelled Göring and Himmler from the party and named Grand Admiral Karl Dönitz as his successor. That evening Soviet soldiers fought their way into the Reichstag, and the next day Joseph and Magda Goebbels killed their six children and then themselves.",
          tr: "Sovyet askerleri birkaç yüz metre ötedeyken Adolf Hitler, 30 Nisan öğleden sonra Reich Başbakanlığı’nın altındaki sığınakta kendini vurdu; bir gece önce evlendiği Eva Braun da yanında zehir içti. Siyasi vasiyetinde savaşın sorumluluğunu son ana dek Yahudilere yükledi, Göring ile Himmler’i partiden attı ve Büyük Amiral Karl Dönitz’i halefi olarak atadı. O akşam Sovyet askerleri çarpışa çarpışa Reichstag’a girdi; ertesi gün de Joseph ve Magda Goebbels altı çocuklarını öldürdükten sonra canlarına kıydı."
        },
        tags: ["east", "dip"]
      }
    ]
  });

  /* ---------------------------------------------------------------- May */
  months.push({
    m: 5,
    title: { en: "Victory in Europe", tr: "Avrupa’da Zafer" },
    intro: {
      en: "In the first week of May the German armies surrendered one after another, and on 7 and 8 May Germany capitulated unconditionally, first at Reims and then in Berlin. Crowds filled the streets of London, Paris, New York and Moscow, but liberation came too late for many in the last camps, and in Algeria the day of victory turned into a massacre. By the end of the month the last Nazi government was under arrest.",
      tr: "Alman orduları mayısın ilk haftasında birbiri ardına teslim oldu; 7 ve 8 Mayıs’ta Almanya önce Reims’te, sonra Berlin’de kayıtsız şartsız teslim oldu. Londra’nın, Paris’in, New York’un ve Moskova’nın sokakları kalabalıklarla doldu; ama kurtuluş son kamplardaki pek çok insan için çok geç geldi ve Cezayir’de zafer günü bir katliama dönüştü. Ay sonunda son Nazi hükümeti de tutuklanmıştı."
    },
    why: {
      en: "V-E Day ended nearly six years of war in Europe and the regime that had started it. Yet the peace began amid millions of refugees and ruined cities, on a continent divided along the lines where the armies had met — and Sétif showed that for many colonised peoples the victory over fascism did not mean freedom.",
      tr: "Avrupa’da Zafer Günü, kıtada neredeyse altı yıl süren savaşa ve onu başlatan rejime son verdi. Ne var ki barış, milyonlarca mültecinin ve yıkık şehirlerin ortasında, orduların buluştuğu hatlar boyunca bölünmüş bir kıtada başladı; Sétif ise pek çok sömürge halkı için faşizme karşı kazanılan zaferin özgürlük anlamına gelmediğini gösterdi."
    },
    events: [
      {
        d: "2",
        h: { en: "Berlin surrenders", tr: "Berlin teslim oluyor" },
        x: {
          en: "General Helmuth Weidling, commander of the Berlin garrison, surrendered the city to General Vasily Chuikov, the defender of Stalingrad, on 2 May. The battle for Berlin had cost the Red Army about 80,000 dead, and tens of thousands of German soldiers and civilians had died in the ruins. In the weeks that followed, Soviet soldiers raped very large numbers of women; estimates drawn from the city’s hospital records run from about 95,000 to 130,000 victims in Berlin alone.",
          tr: "Berlin garnizonunun komutanı General Helmuth Weidling, 2 Mayıs’ta şehri Stalingrad’ın savunucusu General Vasili Çuykov’a teslim etti. Berlin muharebesi Kızıl Ordu’ya yaklaşık 80.000 ölüye mal olmuş, on binlerce Alman askeri ve sivili yıkıntılar arasında can vermişti. Sonraki haftalarda Sovyet askerleri çok sayıda kadına tecavüz etti; şehrin hastane kayıtlarına dayanan tahminler yalnızca Berlin’de 95.000 ile 130.000 arasında kurban olduğunu gösteriyor."
        },
        tags: ["east"]
      },
      {
        d: "3",
        h: { en: "Rangoon retaken", tr: "Rangun geri alınıyor" },
        x: {
          en: "British and Indian troops landing from the sea in Operation Dracula entered Rangoon on 3 May and found that the Japanese had already abandoned it; the Burmese capital, lost in March 1942, was back in British hands just before the monsoon broke. Aung San’s Burma National Army, armed by Japan, had turned against the Japanese in March. The fighting in Burma went on until August as the remnants of the Japanese armies tried to escape east across the Sittang River.",
          tr: "Dracula Harekâtı’nda denizden çıkan İngiliz ve Hint birlikleri 3 Mayıs’ta Rangun’a girdi ve Japonların şehri çoktan terk etmiş olduğunu gördü; Mart 1942’de kaybedilen Birmanya başkenti, muson yağmurları başlamadan hemen önce yeniden İngilizlerin eline geçti. Japonya’nın silahlandırdığı Aung San’ın Birmanya Millî Ordusu martta Japonlara karşı dönmüştü. Japon ordularının kalıntıları Sittang Nehri’ni geçerek doğuya kaçmaya çalışırken Birmanya’daki çarpışmalar ağustosa dek sürdü."
        },
        tags: ["asia"]
      },
      {
        d: "5",
        h: { en: "Mauthausen and Theresienstadt", tr: "Mauthausen ve Theresienstadt" },
        x: {
          en: "A platoon of the US 11th Armored Division reached Mauthausen, the great camp above the Danube near Linz, and its subcamp Gusen on 5 May; of the more than 190,000 people held in the Mauthausen system since 1938, at least 90,000 had been murdered, many of them worked to death in its granite quarry. Theresienstadt, the ghetto the Nazis had shown to Red Cross visitors as a model settlement, was handed to the International Red Cross in early May, and Soviet troops arrived on 8 May. About 33,000 people had died inside its walls, and some 88,000 had been deported from it, most of them to Auschwitz and Treblinka; very few of them survived.",
          tr: "ABD 11. Zırhlı Tümeni’ne bağlı bir takım, 5 Mayıs’ta Linz yakınlarında Tuna’ya bakan büyük Mauthausen kampına ve yan kampı Gusen’e ulaştı; 1938’den beri Mauthausen kamp sisteminde tutulan 190.000’i aşkın kişiden en az 90.000’i öldürülmüş, birçoğu granit ocağında çalıştırılarak can vermişti. Nazilerin Kızılhaç ziyaretçilerine örnek bir yerleşim diye gösterdiği Theresienstadt gettosu mayıs başında Uluslararası Kızılhaç’a devredildi; Sovyet birlikleri 8 Mayıs’ta geldi. Getto duvarları içinde yaklaşık 33.000 kişi ölmüş, 88.000 kadarı da buradan, çoğu Auschwitz’e ve Treblinka’ya sürülmüştü; bunların pek azı hayatta kaldı."
        },
        tags: ["hol"]
      },
      {
        d: "5–9",
        h: { en: "The Prague uprising", tr: "Prag ayaklanması" },
        x: {
          en: "On 5 May the people of Prague rose against the German occupiers, seized the radio station and threw up barricades across the city. For two days they were helped by Russian troops of General Andrei Vlasov’s army, which had fought for Germany and now changed sides, while the Americans, halted by agreement at Plzeň, did not advance. The German forces in the city capitulated on 8 May and the Red Army entered on 9 May; in the aftermath, Czech crowds and militias took violent revenge on German civilians.",
          tr: "5 Mayıs’ta Prag halkı Alman işgalcilere karşı ayaklandı, radyo istasyonunu ele geçirdi ve şehrin dört bir yanına barikatlar kurdu. İki gün boyunca, Almanya saflarında savaşmış olup şimdi taraf değiştiren General Andrey Vlasov’un ordusundan Rus askerleri onlara yardım etti; varılan anlaşma gereği Plzeň’de duran Amerikalılar ise ilerlemedi. Şehirdeki Alman kuvvetleri 8 Mayıs’ta teslim oldu, Kızıl Ordu 9 Mayıs’ta girdi; ardından Çek kalabalıkları ve milisler Alman sivillerden şiddetle öç aldı."
        },
        tags: ["east"]
      },
      {
        d: "7–8",
        h: { en: "Surrender at Reims and Karlshorst", tr: "Reims’te ve Karlshorst’ta teslim" },
        x: {
          en: "After a series of regional surrenders — among them that of the German forces in northwest Germany, the Netherlands and Denmark to Montgomery on Lüneburg Heath on 4 May — General Alfred Jodl signed Germany’s unconditional surrender at Eisenhower’s headquarters in a school in Reims at 2.41 a.m. on 7 May, to take effect at 11.01 p.m. on 8 May. Stalin insisted that the act be repeated in Berlin before the Soviet high command. Late on 8 May, at Karlshorst on the eastern edge of the city, Field Marshal Wilhelm Keitel signed again before Zhukov, with British, American and French representatives present; in Moscow it was already 9 May, which is why Russia marks Victory Day a day later than the West.",
          tr: "Bir dizi bölgesel teslimin — aralarında 4 Mayıs’ta Lüneburg Fundalığı’nda kuzeybatı Almanya, Hollanda ve Danimarka’daki Alman kuvvetlerinin Montgomery’ye teslimi de vardı — ardından General Alfred Jodl, 7 Mayıs’ta saat 02.41’de Reims’te bir okul binasındaki Eisenhower karargâhında Almanya’nın kayıtsız şartsız teslim belgesini imzaladı; teslim 8 Mayıs saat 23.01’de yürürlüğe girecekti. Stalin törenin Berlin’de, Sovyet yüksek komutanlığı önünde tekrarlanmasında ısrar etti. 8 Mayıs gecesi şehrin doğu kenarındaki Karlshorst’ta Mareşal Wilhelm Keitel, İngiliz, Amerikan ve Fransız temsilcilerin de hazır bulunduğu törende Jukov’un önünde belgeyi yeniden imzaladı. Moskova’da saatler çoktan 9 Mayıs’ı gösteriyordu; Rusya’nın Zafer Günü’nü Batı’dan bir gün sonra kutlamasının nedeni de budur."
        },
        tags: ["dip", "west", "east"]
      },
      {
        d: "8",
        h: { en: "V-E Day", tr: "Avrupa’da Zafer Günü" },
        x: {
          en: "Across the Allied world, 8 May was celebrated as Victory in Europe Day. In London, Churchill broadcast to the nation at 3 p.m., and in the evening he spoke from the balcony of the Ministry of Health in Whitehall; “This is your victory,” he told the vast crowd, which roared back, “No — it is yours!” The King and Queen and the two princesses came out again and again onto the balcony of Buckingham Palace, while in Moscow, where the news arrived in the early hours of 9 May, crowds filled Red Square. For families who had lost someone, and for soldiers still facing Japan, the joy was mixed with grief.",
          tr: "Müttefik dünyasının her yerinde 8 Mayıs, Avrupa’da Zafer Günü olarak kutlandı. Londra’da Churchill saat 15.00’te radyoda ulusa seslendi; akşam Whitehall’daki Sağlık Bakanlığı’nın balkonundan dev kalabalığa “Bu sizin zaferiniz” dediğinde kalabalık “Hayır — sizin!” diye haykırdı. Kral ile Kraliçe ve iki prenses Buckingham Sarayı’nın balkonuna defalarca çıktı; haberin 9 Mayıs’ın ilk saatlerinde ulaştığı Moskova’da da Kızıl Meydan insanlarla doldu. Bir yakınını kaybetmiş aileler ve hâlâ Japonya ile savaşmayı bekleyen askerler için sevinç yasla iç içeydi."
        },
        tags: ["home", "dip"]
      },
      {
        d: "8",
        h: { en: "Massacre at Sétif", tr: "Sétif katliamı" },
        x: {
          en: "In Sétif, in French Algeria, a V-E Day march by Algerian nationalists carrying the banned Algerian flag turned violent when police shot the young man holding it; in the rioting that followed, about 100 Europeans were killed in the region. For weeks the French army, air force and navy, together with settler militias, took revenge on the villages around Sétif and Guelma. The French authorities admitted about 1,500 Algerian dead and Algeria later spoke of 45,000, while historians’ estimates range from about 3,000 to 30,000; the massacres shaped the generation of nationalists who would launch the war of independence in 1954.",
          tr: "Fransız Cezayiri’ndeki Sétif’te, Cezayirli milliyetçilerin yasaklı Cezayir bayrağını taşıyarak düzenlediği Zafer Günü yürüyüşü, polis bayrağı taşıyan genci vurunca şiddete dönüştü; ardından çıkan olaylarda bölgede 100 kadar Avrupalı öldürüldü. Fransız ordusu, hava ve deniz kuvvetleri ile yerleşimci milisler haftalarca Sétif ve Guelma çevresindeki köylerden öç aldı. Fransız makamları 1.500 kadar Cezayirlinin öldüğünü kabul etti, Cezayir sonradan 45.000 rakamını dile getirdi; tarihçilerin tahminleri ise 3.000 ile 30.000 arasında değişiyor. Katliamlar, 1954’te bağımsızlık savaşını başlatacak milliyetçi kuşağı biçimlendirdi."
        },
        tags: ["med", "dip"]
      },
      {
        d: "23",
        h: { en: "The last Reich government arrested", tr: "Son Reich hükümeti tutuklanıyor" },
        x: {
          en: "For two weeks after the surrender, Grand Admiral Dönitz’s rump government carried on in Flensburg near the Danish border, as if it still ruled something. On 23 May British troops arrested Dönitz, his ministers and General Jodl; the same day Heinrich Himmler, the architect of the SS state, took poison in British custody at Lüneburg after being identified. Göring had already surrendered to the Americans, and most of the surviving Nazi leaders would face trial at Nuremberg.",
          tr: "Teslimden sonra iki hafta boyunca Büyük Amiral Dönitz’in göstermelik hükümeti, Danimarka sınırı yakınındaki Flensburg’da hâlâ bir yerleri yönetiyormuş gibi çalışmayı sürdürdü. 23 Mayıs’ta İngiliz askerleri Dönitz’i, bakanlarını ve General Jodl’u tutukladı; aynı gün SS devletinin mimarı Heinrich Himmler, kimliği anlaşıldıktan sonra Lüneburg’da İngiliz gözetimi altında zehir içerek öldü. Göring daha önce Amerikalılara teslim olmuştu; hayattaki Nazi liderlerinin çoğu Nürnberg’de yargılanacaktı."
        },
        tags: ["dip"]
      }
    ]
  });

  /* --------------------------------------------------------------- June */
  months.push({
    m: 6,
    title: { en: "The Charter and the Straits", tr: "Şart ve Boğazlar" },
    intro: {
      en: "In Europe the victors took over the government of Germany, and in Moscow the Red Army celebrated its triumph on Red Square. On Okinawa the last Japanese resistance collapsed after a battle that killed a large part of the island’s people, and in San Francisco fifty nations signed the Charter of the United Nations. For Türkiye it was a month of shock — Moscow now demanded territory and bases on the Straits — and the start of political change at home.",
      tr: "Avrupa’da galipler Almanya’nın yönetimini devraldı, Moskova’da Kızıl Ordu zaferini Kızıl Meydan’da kutladı. Okinava’da, ada halkının büyük bir bölümünü yok eden muharebenin ardından son Japon direnişi çöktü; San Francisco’da elli ulus Birleşmiş Milletler Şartı’nı imzaladı. Türkiye için bu ay hem bir şok oldu — Moskova artık toprak ve Boğazlarda üs istiyordu — hem de iç siyasette bir değişimin başlangıcı."
    },
    why: {
      en: "The UN Charter created the framework of international order that still exists, while the Soviet demands on Türkiye were among the first open signs of the Cold War. Together they pushed Ankara towards the Western powers, and the Memorandum of the Four set Turkish politics on the road to a multi-party system.",
      tr: "BM Şartı bugün hâlâ süren uluslararası düzenin çerçevesini kurdu; Sovyetlerin Türkiye’den talepleri ise Soğuk Savaş’ın ilk açık işaretleri arasındaydı. İkisi birlikte Ankara’yı Batılı güçlere doğru itti; Dörtlü Takrir de Türk siyasetini çok partili düzene giden yola soktu."
    },
    events: [
      {
        d: "5",
        h: { en: "Four powers take over Germany", tr: "Dört büyük güç Almanya’yı devralıyor" },
        x: {
          en: "Meeting in Berlin, Eisenhower, Zhukov, Montgomery and de Lattre de Tassigny signed the Berlin Declaration, by which the United States, the Soviet Union, Britain and France assumed supreme authority over Germany. There was no German government left to negotiate with; the country was divided into four occupation zones, and Berlin, deep inside the Soviet zone, into four sectors. An Allied Control Council was to govern Germany as a whole — in theory, for it soon became a stage for quarrels between East and West.",
          tr: "Berlin’de bir araya gelen Eisenhower, Jukov, Montgomery ve de Lattre de Tassigny, ABD’nin, Sovyetler Birliği’nin, İngiltere’nin ve Fransa’nın Almanya üzerinde en yüksek yetkiyi üstlendiğini bildiren Berlin Deklarasyonu’nu imzaladı. Görüşülecek bir Alman hükümeti kalmamıştı; ülke dört işgal bölgesine, Sovyet bölgesinin ortasında kalan Berlin de dört sektöre ayrıldı. Almanya’yı bir bütün olarak Müttefik Kontrol Konseyi yönetecekti; ama bu kâğıt üzerinde kaldı, çünkü konsey kısa sürede Doğu ile Batı arasındaki çekişmelerin sahnesine dönüştü."
        },
        tags: ["dip", "west"]
      },
      {
        d: "7",
        h: { en: "Molotov’s demands", tr: "Molotov’un talepleri" },
        x: {
          en: "When Ambassador Selim Sarper asked what a new treaty would require, Molotov named the price — the return of Kars and Ardahan, the eastern provinces that the treaties of Moscow and Kars had left to Türkiye in 1921; Soviet bases on the Straits; and a revision of the Montreux Convention agreed between Moscow and Ankara alone. Ankara refused outright. In the months that followed, Soviet radio and scholars in Soviet Armenia and Georgia pressed the territorial claims, and Türkiye began to look to Washington and London for support.",
          tr: "Büyükelçi Selim Sarper yeni bir antlaşmanın neyi gerektireceğini sorduğunda Molotov bedeli açıkça söyledi; 1921’deki Moskova ve Kars antlaşmalarıyla Türkiye’ye bırakılmış doğu illeri Kars ile Ardahan geri verilmeli, Boğazlarda Sovyet üsleri kurulmalı ve Montrö Boğazlar Sözleşmesi yalnızca Moskova ile Ankara arasında yeniden düzenlenmeliydi. Ankara bu talepleri kesinlikle reddetti. Sonraki aylarda Sovyet radyosu ile Sovyet Ermenistanı’ndaki ve Gürcistanı’ndaki akademisyenler toprak taleplerini yüksek sesle dile getirdi; Türkiye desteği Washington’da ve Londra’da aramaya başladı."
        },
        tags: ["tr", "dip"]
      },
      {
        d: "7",
        h: { en: "The Memorandum of the Four", tr: "Dörtlü Takrir" },
        x: {
          en: "The same day, four deputies of the ruling Republican People’s Party — Celâl Bayar, Adnan Menderes, Refik Koraltan and Fuad Köprülü — submitted a memorandum to the party’s parliamentary group, asking for the democratic provisions of the constitution to be applied in full, with real freedoms and a parliament that genuinely controlled the government. The trigger was the debate over a land-reform bill, passed on 11 June, that alarmed large landowners. The party rejected the memorandum within days, its authors were expelled or resigned, and in January 1946 they founded the Democrat Party, which would win power in 1950.",
          tr: "Aynı gün iktidardaki Cumhuriyet Halk Partisi’nin dört milletvekili — Celâl Bayar, Adnan Menderes, Refik Koraltan ve Fuad Köprülü — parti meclis grubuna, anayasanın demokratik hükümlerinin gerçek özgürlükler ve hükümeti gerçekten denetleyen bir meclisle eksiksiz uygulanmasını isteyen bir önerge verdi. Tetikleyici, büyük toprak sahiplerini tedirgin eden ve 11 Haziran’da kabul edilen Çiftçiyi Topraklandırma Kanunu üzerine yapılan tartışmaydı. Parti önergeyi birkaç gün içinde reddetti, imzacılar partiden ihraç edildi ya da istifa etti; Ocak 1946’da kurdukları Demokrat Parti 1950’de iktidara gelecekti."
        },
        tags: ["tr", "home"]
      },
      {
        d: "18",
        h: { en: "Truman approves the invasion of Japan", tr: "Truman Japonya’nın istilasını onaylıyor" },
        x: {
          en: "At the White House, Truman and his military chiefs discussed how to end the war with Japan. He approved Operation Olympic, the invasion of Kyushu, for 1 November 1945, to be followed by a landing near Tokyo in 1946. Okinawa weighed heavily on the discussion, for the planners feared casualties far beyond anything the United States had yet suffered, and Japan was known to be massing troops on Kyushu and training civilians to resist.",
          tr: "Beyaz Saray’da Truman ve askerî şefleri Japonya ile savaşın nasıl bitirileceğini görüştü. Truman, 1 Kasım 1945’te Kyushu’ya yapılacak ve 1946’da Tokyo yakınlarındaki bir çıkarmayla sürdürülecek Olympic Harekâtı’nı onayladı. Okinava görüşmelere ağır bir gölge düşürüyordu; planlamacılar ABD’nin o güne dek yaşadığı her şeyi aşacak kayıplardan korkuyordu ve Japonya’nın Kyushu’da asker yığdığı, sivilleri de direnişe hazırladığı biliniyordu."
        },
        tags: ["pac", "dip"]
      },
      {
        d: "22",
        h: { en: "The end on Okinawa", tr: "Okinava’da son" },
        x: {
          en: "After 82 days of battle, organised Japanese resistance on Okinawa ended; around 22 June General Ushijima and his chief of staff took their own lives in a cave near the island’s southern tip. More than 12,000 Americans and perhaps 77,000–110,000 Japanese soldiers had died. The heaviest toll fell on Okinawa’s civilians, caught between the armies, starving in caves and in some places driven by Japanese soldiers into mass suicides — estimates run from about 100,000 to 150,000 dead, a quarter to a third of the prewar population. Among the American dead was the commander, General Simon Bolivar Buckner Jr., killed by Japanese artillery on 18 June.",
          tr: "82 gün süren muharebenin ardından Okinava’daki örgütlü Japon direnişi sona erdi; 22 Haziran sıralarında General Ushijima ile kurmay başkanı adanın güney ucuna yakın bir mağarada canlarına kıydı. 12.000’i aşkın Amerikalı ve 77.000 ile 110.000 arasında Japon askeri ölmüştü. En ağır bedeli ise ordular arasında kalan, mağaralarda aç kalan, kimi yerlerde Japon askerlerince toplu intihara sürüklenen Okinavalı siviller ödedi; tahminler 100.000 ile 150.000 arasında, yani savaş öncesi nüfusun dörtte biri ile üçte biri arasında ölü olduğunu gösteriyor. Ölen Amerikalılar arasında komutan General Simon Bolivar Buckner Jr. da vardı; 18 Haziran’da Japon topçu ateşiyle hayatını kaybetmişti."
        },
        tags: ["pac"]
      },
      {
        d: "24",
        h: { en: "The Victory Parade in Moscow", tr: "Moskova’da Zafer Geçidi" },
        x: {
          en: "In pouring rain, regiments from every Soviet front marched across Red Square before Stalin, who watched from the top of Lenin’s Mausoleum, and Marshal Zhukov took the salute on a white horse. At the climax, soldiers threw some 200 captured German standards and banners onto the cobbles at the foot of the mausoleum. The parade celebrated a victory bought at a price no other country had paid, while returning prisoners of war faced suspicion, screening camps and, for many, the Gulag.",
          tr: "Bardaktan boşanırcasına yağan yağmurun altında, bütün Sovyet cephelerinden gelen alaylar Lenin’in Mozolesi’nin üstünden izleyen Stalin’in önünde Kızıl Meydan’dan geçti; Mareşal Jukov beyaz bir atın üzerinde geçidi selamladı. Doruk anında askerler ele geçirilmiş 200 kadar Alman sancağını ve bayrağını mozolenin önündeki taşlara fırlattı. Geçit, başka hiçbir ülkenin ödemediği bir bedelle kazanılmış zaferi kutluyordu; oysa yurda dönen savaş esirlerini şüphe, filtrasyon kampları ve birçoğu için Gulag bekliyordu."
        },
        tags: ["east", "home"]
      },
      {
        d: "26",
        h: { en: "The United Nations Charter is signed", tr: "Birleşmiş Milletler Şartı imzalanıyor" },
        x: {
          en: "In San Francisco the delegates of 50 nations signed the Charter of the United Nations, whose preamble declares the determination “to save succeeding generations from the scourge of war.” Türkiye, represented by Hasan Saka, signed as one of the founding members; Poland, whose government was still in dispute, signed later, making 51. The Charter set up a General Assembly of all members and a Security Council in which five great powers held permanent seats and a veto, and it came into force on 24 October 1945, now marked as United Nations Day.",
          tr: "San Francisco’da 50 ulusun temsilcileri, başlangıç bölümünde “gelecek kuşakları savaş belasından korumaya” kararlı olduklarını ilan eden Birleşmiş Milletler Şartı’nı imzaladı. Hasan Saka’nın temsil ettiği Türkiye de kurucu üyeler arasında imza attı; hükümeti hâlâ tartışmalı olan Polonya daha sonra imzalayarak sayıyı 51’e çıkardı. Şart, bütün üyelerden oluşan bir Genel Kurul ile beş büyük gücün daimî sandalyeye ve veto hakkına sahip olduğu bir Güvenlik Konseyi kurdu; 24 Ekim 1945’te yürürlüğe girdi ve bu tarih bugün Birleşmiş Milletler Günü olarak anılıyor."
        },
        tags: ["dip", "tr"]
      }
    ]
  });

  /* --------------------------------------------------------------- July */
  months.push({
    m: 7,
    title: { en: "Potsdam, and a Light in the Desert", tr: "Potsdam ve Çölde Bir Işık" },
    intro: {
      en: "The Big Three met for the last time, at Potsdam outside ruined Berlin, to settle the fate of Germany — but Churchill left halfway through, defeated at the polls by Clement Attlee. The day before the conference opened, the first atomic bomb was tested in the New Mexico desert, and on 26 July the Allies called on Japan to surrender or face “prompt and utter destruction.” Around Japan, the blockade and the fire raids tightened their grip.",
      tr: "Üç Büyükler son kez, yıkık Berlin’in hemen dışındaki Potsdam’da Almanya’nın geleceğini belirlemek için toplandı; ama seçimlerde Clement Attlee’ye yenilen Churchill konferansı yarıda bıraktı. Konferansın açılışından bir gün önce ilk atom bombası New Mexico çölünde denendi; 26 Temmuz’da Müttefikler Japonya’yı teslim olmaya ya da “ani ve mutlak yıkım” ile yüzleşmeye çağırdı. Japonya’nın çevresinde abluka ve yangın bombardımanları çemberi daralttı."
    },
    why: {
      en: "Potsdam fixed the division of Germany, Poland’s new western border on the Oder and the Neisse and the mass removal of Germans from the east, and it reopened the question of the Straits at Türkiye’s expense. Trinity and the Potsdam Declaration set the stage for the decisions of August.",
      tr: "Potsdam, Almanya’nın bölünmesini, Polonya’nın Oder ve Neisse boyunca uzanan yeni batı sınırını ve Almanların doğudan kitlesel olarak çıkarılmasını belirledi; Boğazlar meselesini de Türkiye aleyhine yeniden açtı. Trinity denemesi ve Potsdam Deklarasyonu ise ağustosun kararlarına zemin hazırladı."
    },
    events: [
      {
        d: "1–4",
        h: { en: "The Western Allies enter Berlin", tr: "Batılı Müttefikler Berlin’e giriyor" },
        x: {
          en: "In the first days of July, American and British troops moved into their sectors of Berlin, while the Americans and British in turn withdrew from the parts of Saxony and Thuringia they had taken, which lay in the agreed Soviet zone. On 4 July the Stars and Stripes was raised over the American headquarters in the city. The newcomers found a city of rubble, where women cleared the ruins brick by brick and cigarettes had become the currency of the black market.",
          tr: "Amerikan ve İngiliz birlikleri temmuzun ilk günlerinde Berlin’deki sektörlerine yerleşti; buna karşılık ele geçirdikleri ama kararlaştırılan Sovyet bölgesinde kalan Saksonya ve Thüringen topraklarından çekildiler. 4 Temmuz’da şehirdeki Amerikan karargâhına ABD bayrağı çekildi. Yeni gelenler, kadınların yıkıntıları tuğla tuğla temizlediği, sigaranın karaborsada para yerine geçtiği bir moloz şehriyle karşılaştı."
        },
        tags: ["west", "dip"]
      },
      {
        d: "10",
        h: { en: "Japan under siege", tr: "Kuşatma altındaki Japonya" },
        x: {
          en: "From 10 July the carriers of Admiral William Halsey’s Third Fleet struck targets across the Japanese home islands, and on 14 July American battleships shelled the steel town of Kamaishi — the first time in the war that enemy warships had bombarded the home islands. B-29s were burning out one Japanese city after another, more than sixty by the war’s end, while mines dropped from the air and American submarines had all but cut Japan’s sea lanes. Food was running out, and the government was preparing the population for a final battle on its own shores.",
          tr: "10 Temmuz’dan itibaren Amiral William Halsey’nin 3. Filosu’na bağlı uçak gemileri Japon ana adalarının dört bir yanındaki hedeflere saldırdı; 14 Temmuz’da Amerikan zırhlıları çelik şehri Kamaishi’yi topa tuttu ve ana adalar bu savaşta ilk kez düşman savaş gemilerince bombardıman edildi. B-29’lar Japon şehirlerini birbiri ardına yakıp kül ediyordu; savaşın sonunda bu şehirlerin sayısı altmışı aşacaktı. Havadan atılan mayınlar ve Amerikan denizaltıları Japonya’nın deniz yollarını neredeyse tümüyle kesmişti. Yiyecek tükeniyordu; hükümet halkı kendi kıyılarında verilecek son bir muharebeye hazırlıyordu."
        },
        tags: ["air", "sea", "pac"]
      },
      {
        d: "16",
        h: { en: "Trinity", tr: "Trinity" },
        x: {
          en: "At 5.29 a.m. on 16 July, in the desert of New Mexico, scientists of the Manhattan Project tested the first atomic bomb. Those who watched reacted with relief, awe and foreboding; Robert Oppenheimer, director of the Los Alamos laboratory, recalling the moment in 1965, said that a line from the Hindu scripture the Bhagavad Gita had come to his mind, “Now I am become Death, the destroyer of worlds.” Ranch families living downwind had been told nothing, and radioactive fallout drifted over their land. The test was kept secret; the world learned of the bomb only when it fell on Hiroshima three weeks later.",
          tr: "16 Temmuz sabahı saat 05.29’da, New Mexico çölünde Manhattan Projesi’nin bilim insanları ilk atom bombasını denedi. İzleyenler rahatlama, hayranlık ve derin bir kaygı arasında kaldı; Los Alamos laboratuvarının yöneticisi Robert Oppenheimer 1965’te o anı anlatırken aklına Hindu kutsal metni Bhagavad Gita’dan “Artık ben Ölüm oldum, dünyaların yok edicisi” dizesinin geldiğini söyledi. Rüzgâr yönünde yaşayan çiftlik ailelerine hiçbir şey söylenmemişti ve radyoaktif serpinti topraklarının üzerine yayıldı. Deneme gizli tutuldu; dünya bombanın varlığını ancak üç hafta sonra, Hiroşima’ya atıldığında öğrendi."
        },
        tags: ["sci"]
      },
      {
        d: "17",
        h: { en: "The Potsdam Conference", tr: "Potsdam Konferansı" },
        x: {
          en: "From 17 July to 2 August Truman, Stalin and Churchill — then Attlee — met at the Cecilienhof Palace in Potsdam. They agreed on principles for occupied Germany (disarmament, denazification, democratisation and the breaking up of its industrial cartels), on reparations, on placing the lands east of the Oder and the Neisse under Polish administration, and on the transfer of Germans from Poland, Czechoslovakia and Hungary, to be carried out in an “orderly and humane manner.” On 24 July Truman told Stalin, without details, that the United States had a new weapon of unusual destructive force; Stalin, informed by his spies, showed little surprise. On the Straits, the final protocol stated that the Montreux Convention should be revised and that each of the three powers would take the matter up directly with Türkiye — an opening for Moscow’s pressure that alarmed Ankara.",
          tr: "17 Temmuz’dan 2 Ağustos’a kadar Truman, Stalin ve Churchill — sonra da Attlee — Potsdam’daki Cecilienhof Sarayı’nda bir araya geldi. İşgal altındaki Almanya’nın ilkeleri (silahsızlandırma, Nazilerden arındırma, demokratikleştirme ve sanayi kartellerinin dağıtılması), tazminatlar, Oder ve Neisse’nin doğusundaki toprakların Polonya yönetimine bırakılması ve Almanların Polonya’dan, Çekoslovakya’dan ve Macaristan’dan “düzenli ve insancıl bir şekilde” nakledilmesi üzerinde anlaştılar. 24 Temmuz’da Truman, Stalin’e ayrıntı vermeden ABD’nin olağanüstü yıkıcı güçte yeni bir silahı olduğunu söyledi; casuslarından bilgi alan Stalin pek şaşırmış görünmedi. Boğazlar konusunda ise nihai protokol, Montrö Boğazlar Sözleşmesi’nin değiştirilmesi gerektiğini ve üç büyük gücün her birinin meseleyi doğrudan Türkiye ile görüşeceğini kaydetti; bu, Moskova’nın baskısına kapı aralayan ve Ankara’yı kaygılandıran bir karardı."
        },
        tags: ["dip", "tr"]
      },
      {
        d: "26",
        h: { en: "The Potsdam Declaration", tr: "Potsdam Deklarasyonu" },
        x: {
          en: "The United States, Britain and China called on Japan to proclaim the unconditional surrender of all its armed forces, promising that its people would not be enslaved and that its soldiers could go home, but warning that the alternative was “prompt and utter destruction.” The declaration said nothing about the emperor’s future, and nothing about the atomic bomb. On 28 July Prime Minister Kantaro Suzuki told the press that his government would ignore it, using the word mokusatsu, ‘to kill with silence’, and the Allies took this as a rejection.",
          tr: "ABD, İngiltere ve Çin, Japonya’yı bütün silahlı kuvvetlerinin kayıtsız şartsız teslimini ilan etmeye çağırdı; halkının köleleştirilmeyeceğini ve askerlerinin evlerine dönebileceğini vaat etti, ama öbür seçeneğin “ani ve mutlak yıkım” olacağı uyarısında bulundu. Deklarasyon imparatorun geleceğine de atom bombasına da hiç değinmiyordu. 28 Temmuz’da Başbakan Kantaro Suzuki basına, hükümetinin deklarasyonu ‘susarak öldürmek’ anlamına gelen mokusatsu sözcüğüyle görmezden geleceğini söyledi; Müttefikler bunu ret olarak algıladı."
        },
        tags: ["pac", "dip"]
      },
      {
        d: "26",
        h: { en: "Attlee replaces Churchill", tr: "Churchill’in yerine Attlee" },
        x: {
          en: "Britain had voted on 5 July, but the count waited three weeks for the ballots of servicemen overseas. When the result was announced on 26 July, Clement Attlee’s Labour Party had won a landslide, with a majority of 146 seats, and Churchill, the war leader, was out of office. Voters wanted homes, jobs and the welfare state promised in wartime plans such as the Beveridge Report; Attlee returned to Potsdam as prime minister on 28 July.",
          tr: "İngiltere 5 Temmuz’da sandık başına gitmişti, ama denizaşırı cephelerdeki askerlerin oyları beklendiği için sayım üç hafta gecikti. Sonuç 26 Temmuz’da açıklandığında Clement Attlee’nin İşçi Partisi 146 sandalyelik bir çoğunlukla ezici bir zafer kazanmıştı; savaş lideri Churchill görevden düşüyordu. Seçmenler konut, iş ve Beveridge Raporu gibi savaş dönemi planlarında vaat edilen refah devletini istiyordu; Attlee 28 Temmuz’da başbakan olarak Potsdam’a döndü."
        },
        tags: ["home", "dip"]
      },
      {
        d: "30",
        h: { en: "The loss of the Indianapolis", tr: "Indianapolis’in kaybı" },
        x: {
          en: "Four days after delivering components of the atomic bomb to the island of Tinian, the heavy cruiser USS Indianapolis was sunk by the Japanese submarine I-58 in the first minutes of 30 July. About 300 of the 1,195 men aboard went down with the ship; the rest spent nearly four days in the open sea, suffering from exposure, thirst and shark attacks, because no one noticed that the ship was missing. A patrol plane spotted them by chance on 2 August, and in the end only 316 men survived — the heaviest loss of life at sea from a single ship in the history of the US Navy.",
          tr: "Atom bombasının parçalarını Tinian Adası’na teslim etmesinden dört gün sonra ağır kruvazör USS Indianapolis, 30 Temmuz’un ilk dakikalarında Japon denizaltısı I-58 tarafından batırıldı. Gemideki 1.195 kişiden 300 kadarı gemiyle birlikte battı; geri kalanlar, geminin kaybolduğunu kimse fark etmediği için dört güne yakın bir süre açık denizde güneşe, susuzluğa ve köpekbalığı saldırılarına maruz kaldı. Bir devriye uçağı onları 2 Ağustos’ta tesadüfen gördü, ama sonunda yalnızca 316 kişi kurtulabildi; bu, ABD Donanması tarihinde tek bir gemide denizde verilen en büyük can kaybıdır."
        },
        tags: ["sea", "pac"]
      }
    ]
  });

  /* ------------------------------------------------------------- August */
  months.push({
    m: 8,
    title: { en: "Hiroshima, Nagasaki, Surrender", tr: "Hiroşima, Nagazaki, Teslim" },
    intro: {
      en: "On 6 and 9 August American aircraft dropped atomic bombs on Hiroshima and Nagasaki, killing tens of thousands of people in an instant and many more in the weeks and months that followed. Between the two, the Soviet Union declared war and its armies poured into Manchuria. On 15 August the Japanese people heard their emperor’s voice for the first time, announcing that Japan would accept the Allied terms.",
      tr: "6 ve 9 Ağustos’ta Amerikan uçakları Hiroşima’ya ve Nagazaki’ye atom bombası attı; on binlerce insan bir anda, daha pek çoğu da sonraki haftalarda ve aylarda öldü. İki bomba arasında Sovyetler Birliği savaş ilan etti ve orduları Mançurya’ya akın etti. 15 Ağustos’ta Japon halkı imparatorunun sesini ilk kez duydu; Japonya’nın Müttefik şartlarını kabul edeceğini bildiriyordu."
    },
    why: {
      en: "The atomic bombings opened the nuclear age and remain among the most debated acts of the war, while the Soviet entry shattered Japan’s last hope of a negotiated peace. Together they brought a surrender that spared Japan an invasion — and left the survivors, the hibakusha, to carry the consequences for the rest of their lives.",
      tr: "Atom bombaları nükleer çağı açtı ve savaşın en çok tartışılan eylemleri arasında yer almayı sürdürüyor; Sovyetlerin savaşa girmesi ise Japonya’nın pazarlıkla barış umudunu yıktı. İkisi birlikte Japonya’yı bir istiladan kurtaran teslimi getirdi; hayatta kalanlar, yani hibakuşalar ise sonuçlarını ömürleri boyunca taşıdı."
    },
    events: [
      {
        d: "6",
        h: { en: "Hiroshima", tr: "Hiroşima" },
        x: {
          en: "At 8.15 a.m. on 6 August the B-29 Enola Gay dropped an atomic bomb on Hiroshima, a city of some 350,000 people that was also an army headquarters and a port. Most of the city within two kilometres of the centre was destroyed in an instant and then consumed by fire; even people far from the centre were terribly burned, and black, radioactive rain fell on the ruins. Most of the city’s doctors and nurses were killed or injured, leaving the survivors almost without help, and in the weeks that followed many who had seemed unhurt fell ill and died of radiation sickness. By the end of 1945 about 90,000–166,000 people had died, among them thousands of Koreans, many of whom had been brought to Japan as forced labourers.",
          tr: "6 Ağustos sabahı saat 08.15’te Enola Gay adlı B-29, hem ordu karargâhı hem de liman olan, 350.000 kadar nüfuslu Hiroşima’ya atom bombası attı. Şehrin, merkezin iki kilometre çevresinde kalan kısmı büyük ölçüde bir anda yıkıldı, ardından yangınlarla kül oldu; merkezden uzaktaki insanlar bile korkunç yanıklar aldı, yıkıntıların üzerine kara, radyoaktif bir yağmur yağdı. Şehrin doktorlarının ve hemşirelerinin çoğu ölmüş ya da yaralanmıştı, hayatta kalanlar neredeyse yardımsız kaldı; sonraki haftalarda yara almamış görünen pek çok kişi radyasyon hastalığına yakalanıp öldü. 1945 sonuna kadar 90.000 ile 166.000 arasında insan hayatını kaybetti; aralarında çoğu zorla çalıştırılmak üzere Japonya’ya getirilmiş binlerce Koreli de vardı."
        },
        tags: ["air", "pac"]
      },
      {
        d: "8–9",
        h: { en: "The Soviet Union attacks Japan", tr: "Sovyetler Birliği Japonya’ya saldırıyor" },
        x: {
          en: "Keeping the promise made at Yalta exactly three months after Germany’s surrender, the Soviet Union declared war on Japan on 8 August, and minutes after midnight more than 1.5 million Soviet troops invaded Manchuria from three directions. The Kwantung Army, stripped of its best units, collapsed within days, and Soviet forces also entered northern Korea, southern Sakhalin and the Kuril Islands. Hundreds of thousands of Japanese soldiers were taken to labour camps in Siberia, many never to return, and tens of thousands of Japanese settlers in Manchuria died in the flight and the hungry winter that followed.",
          tr: "Yalta’da verilen sözü Almanya’nın tesliminden tam üç ay sonra yerine getiren Sovyetler Birliği 8 Ağustos’ta Japonya’ya savaş ilan etti; gece yarısını birkaç dakika geçe 1,5 milyonu aşkın Sovyet askeri üç yönden Mançurya’ya girdi. En iyi birliklerinden yoksun bırakılmış Kwantung Ordusu birkaç gün içinde çöktü; Sovyet kuvvetleri Kore’nin kuzeyine, Güney Sahalin’e ve Kuril Adaları’na da girdi. Yüz binlerce Japon askeri Sibirya’daki çalışma kamplarına götürüldü, birçoğu hiç dönmedi; Mançurya’daki on binlerce Japon yerleşimci de kaçış sırasında ve ardından gelen aç kışta öldü."
        },
        tags: ["asia", "dip"]
      },
      {
        d: "9",
        h: { en: "Nagasaki", tr: "Nagazaki" },
        x: {
          en: "Three days after Hiroshima a second atomic bomb was dropped, at 11.02 a.m. on 9 August. The intended target, Kokura, lay under haze and smoke, so the B-29 Bockscar turned to Nagasaki, where the bomb exploded over the Urakami valley, home to Japan’s largest Catholic community, and destroyed its cathedral. The surrounding hills shielded part of the city, yet by the end of 1945 about 60,000–80,000 people had died. Among them were Catholic families, schoolchildren mobilised for factory work, Korean labourers and a number of Allied prisoners of war.",
          tr: "Hiroşima’dan üç gün sonra, 9 Ağustos’ta saat 11.02’de ikinci atom bombası atıldı. Asıl hedef Kokura pus ve duman altında kaldığı için Bockscar adlı B-29 Nagazaki’ye yöneldi; bomba, Japonya’nın en büyük Katolik topluluğunun yurdu olan Urakami vadisinin üzerinde patladı ve katedrali yıktı. Çevredeki tepeler şehrin bir bölümünü korudu, ama 1945 sonuna kadar 60.000 ile 80.000 arasında insan öldü. Ölenler arasında Katolik aileler, fabrikalarda çalıştırılmak üzere seferber edilmiş okul çocukları, Koreli işçiler ve birkaç Müttefik savaş esiri vardı."
        },
        tags: ["air", "pac"]
      },
      {
        d: "10",
        h: { en: "Japan offers to surrender", tr: "Japonya teslim olmayı öneriyor" },
        x: {
          en: "At an imperial conference held in an air-raid shelter beneath the palace in the night of 9–10 August, the cabinet and the military chiefs were deadlocked, and Prime Minister Suzuki asked Emperor Hirohito to decide. The emperor chose to accept the Potsdam terms, and on 10 August Tokyo offered to surrender on the understanding that the emperor’s prerogatives as sovereign would be preserved. The American reply of 11 August, drafted by Secretary of State James Byrnes, answered that the emperor’s authority would be subject to the Supreme Commander of the Allied Powers and that Japan’s form of government would be decided by the freely expressed will of its people.",
          tr: "9’u 10 Ağustos’a bağlayan gece sarayın altındaki bir sığınakta toplanan imparatorluk konferansında kabine ve askerî şefler ikiye bölündü; Başbakan Suzuki kararı İmparator Hirohito’ya bıraktı. İmparator Potsdam şartlarını kabul etmeyi seçti ve 10 Ağustos’ta Tokyo, imparatorun hükümdarlık yetkilerinin korunması kaydıyla teslim olmayı önerdi. Dışişleri Bakanı James Byrnes’ın kaleme aldığı 11 Ağustos tarihli Amerikan yanıtı, imparatorun yetkisinin Müttefik Kuvvetler Başkomutanı’na tabi olacağını ve Japonya’nın yönetim biçimine halkının özgürce ifade edilen iradesinin karar vereceğini bildirdi."
        },
        tags: ["dip", "pac"]
      },
      {
        d: "14–15",
        h: { en: "The emperor’s voice", tr: "İmparatorun sesi" },
        x: {
          en: "On 14 August, after a second intervention by the emperor, the government accepted the Allied terms, and that night Hirohito recorded an imperial rescript. Army officers determined to fight on seized parts of the palace grounds and searched for the recording, but their coup collapsed by morning. At noon on 15 August the broadcast was heard across Japan and the empire; in formal court language that never used the word ‘surrender’, the emperor told his subjects that the way to peace lay “by enduring the unendurable and suffering what is insufferable.” Many listeners wept, and some officers took their own lives.",
          tr: "14 Ağustos’ta imparatorun ikinci kez araya girmesinin ardından hükümet Müttefik şartlarını kabul etti; o gece Hirohito bir imparatorluk fermanını kayda aldı. Savaşı sürdürmeye kararlı subaylar saray arazisinin bir bölümünü ele geçirip kaydı aradı, ama giriştikleri darbe sabaha karşı çöktü. 15 Ağustos’ta öğlen yapılan yayın Japonya’da ve imparatorluğun dört bir yanında dinlendi; ‘teslim’ sözcüğünü hiç kullanmayan ağır saray dilindeki konuşmasında imparator, tebaasına barışın yolunun “katlanılmaza katlanarak ve dayanılmaza dayanarak” açılacağını söyledi. Dinleyenlerin çoğu ağladı, bazı subaylar da canına kıydı."
        },
        tags: ["pac", "home"]
      },
      {
        d: "15",
        h: { en: "Korea freed — and divided", tr: "Kore kurtuluyor ve bölünüyor" },
        x: {
          en: "For Koreans, under Japanese rule since 1910, 15 August became the day of liberation, celebrated ever since in both Koreas — in the South as Gwangbokjeol, ‘the restoration of light’. But the peninsula was already being divided — on the night of 10–11 August two American officers, working from a National Geographic map, had proposed the 38th parallel as the line between Soviet and American zones of occupation, and Moscow accepted it. Soviet troops were already in the north, the Americans would land at Incheon only on 8 September, and the temporary line hardened into a border that still divides Korea.",
          tr: "1910’dan beri Japon yönetimi altında yaşayan Koreliler için 15 Ağustos kurtuluş günü oldu ve o zamandan beri iki Kore’de de kutlanıyor; Güney’de bu günün adı ‘ışığın geri dönüşü’ anlamına gelen Gwangbokjeol’dür. Ne var ki yarımada çoktan bölünüyordu; 10’u 11 Ağustos’a bağlayan gece iki Amerikalı subay, bir National Geographic haritası üzerinde çalışarak Sovyet ve Amerikan işgal bölgeleri arasındaki sınır olarak 38. paraleli önermiş, Moskova da kabul etmişti. Sovyet askerleri kuzeye çoktan girmişti, Amerikalılar ise İnçon’a ancak 8 Eylül’de çıkacaktı; geçici diye çizilen bu hat bugün hâlâ Kore’yi bölen bir sınıra dönüştü."
        },
        tags: ["asia", "dip"]
      },
      {
        d: "17",
        h: { en: "Indonesia declares independence", tr: "Endonezya bağımsızlığını ilan ediyor" },
        x: {
          en: "Two days after Japan’s surrender, the nationalist leaders Sukarno and Mohammad Hatta proclaimed the independence of Indonesia in Jakarta, in a short text read outside Sukarno’s house. The Netherlands, which had ruled the islands for generations and had itself only just been freed from German occupation, refused to recognise the new republic. More than four years of war and diplomacy followed before the Dutch transferred sovereignty in December 1949.",
          tr: "Japonya’nın tesliminden iki gün sonra milliyetçi liderler Sukarno ve Muhammed Hatta, Cakarta’da Sukarno’nun evinin önünde okunan kısa bir metinle Endonezya’nın bağımsızlığını ilan etti. Adaları kuşaklar boyu yönetmiş, kendisi de Alman işgalinden daha yeni kurtulmuş olan Hollanda yeni cumhuriyeti tanımadı. Hollandalıların Aralık 1949’da egemenliği devretmesine kadar dört yılı aşkın bir savaş ve diplomasi dönemi yaşandı."
        },
        tags: ["dip", "pac"]
      },
      {
        d: "28–30",
        h: { en: "The occupation of Japan begins", tr: "Japonya’nın işgali başlıyor" },
        x: {
          en: "On 28 August an American advance party landed at Atsugi airfield near Tokyo, and on 30 August General Douglas MacArthur, appointed Supreme Commander for the Allied Powers, stepped down from his aircraft there with his corncob pipe, his party unarmed on his orders. Allied fleets gathered in Tokyo Bay, and the camps of emaciated Allied prisoners across Asia were reached and relieved. For the first time in its history, Japan was occupied by a foreign power.",
          tr: "28 Ağustos’ta bir Amerikan öncü birliği Tokyo yakınlarındaki Atsugi havaalanına indi; 30 Ağustos’ta Müttefik Kuvvetler Başkomutanlığı’na atanan General Douglas MacArthur, mısır koçanından piposuyla ve kendi emriyle silahsız gelen maiyetiyle orada uçağından indi. Müttefik filoları Tokyo Körfezi’nde toplandı; Asya’nın dört bir yanında bir deri bir kemik kalmış Müttefik savaş esirlerinin tutulduğu kamplara ulaşılıp yardım götürüldü. Japonya tarihinde ilk kez yabancı bir güç tarafından işgal ediliyordu."
        },
        tags: ["pac", "dip"]
      }
    ]
  });

  /* ---------------------------------------------------------- September */
  months.push({
    m: 9,
    title: { en: "The Surrender and the Reckoning", tr: "Teslim ve Hesaplaşma" },
    intro: {
      en: "On 2 September, aboard the battleship Missouri in Tokyo Bay, Japan signed its surrender, and the Second World War ended six years and a day after Germany invaded Poland. Across Asia, Japanese armies laid down their arms at Nanjing, Singapore and elsewhere, while in Hanoi Ho Chi Minh declared Vietnam independent. In Europe, at Lüneburg, a British military court opened one of the first trials of camp staff.",
      tr: "2 Eylül’de Tokyo Körfezi’ndeki Missouri zırhlısında Japonya teslim belgesini imzaladı; İkinci Dünya Savaşı, Almanya’nın Polonya’yı işgalinden altı yıl bir gün sonra sona erdi. Asya’nın dört bir yanında Japon orduları Nankin’de, Singapur’da ve başka yerlerde silah bıraktı; Hanoi’de ise Ho Chi Minh Vietnam’ın bağımsızlığını ilan etti. Avrupa’da, Lüneburg’da bir İngiliz askerî mahkemesi kamp görevlilerinin ilk davalarından birini açtı."
    },
    why: {
      en: "The war was over, but its consequences had only begun — a toll of the dead that would be counted at 70–85 million, tens of millions uprooted, a divided Europe and a divided Korea, and colonial empires that could not be restored as before. The first trials announced a new principle, that those who wage aggressive war and organise mass murder can be called to account in court.",
      tr: "Savaş bitmişti, ama sonuçları daha yeni başlıyordu; 70–85 milyon olarak hesaplanacak ölü sayısı, yurdundan kopmuş on milyonlarca insan, bölünmüş bir Avrupa ve bölünmüş bir Kore, eskisi gibi ayakta tutulamayacak sömürge imparatorlukları. İlk davalar yeni bir ilkenin habercisiydi; saldırı savaşı açanlar ve toplu katliam örgütleyenler mahkeme önünde hesap verebilirdi."
    },
    events: [
      {
        d: "2",
        h: { en: "Surrender on the Missouri", tr: "Missouri’de teslim" },
        x: {
          en: "Just after 9 a.m., Foreign Minister Mamoru Shigemitsu and General Yoshijiro Umezu signed the Instrument of Surrender on the deck of USS Missouri. MacArthur signed for the Allied Powers, with the gaunt Generals Jonathan Wainwright and Arthur Percival, just freed from captivity, standing behind him, followed by representatives of the United States, China, Britain, the Soviet Union, Australia, Canada, France, the Netherlands and New Zealand. MacArthur voiced the hope that “a better world shall emerge out of the blood and carnage of the past,” and after about twenty minutes declared, “These proceedings are closed.” As the ceremony ended, several hundred aircraft flew over the fleet.",
          tr: "Saat 09.00’u biraz geçe Dışişleri Bakanı Mamoru Shigemitsu ile General Yoshijiro Umezu, USS Missouri’nin güvertesinde teslim belgesini imzaladı. Müttefik Devletler adına, arkasında esaretten daha yeni kurtulmuş, bir deri bir kemik kalmış Generaller Jonathan Wainwright ve Arthur Percival dururken MacArthur imzaladı; onu ABD, Çin, İngiltere, Sovyetler Birliği, Avustralya, Kanada, Fransa, Hollanda ve Yeni Zelanda temsilcileri izledi. MacArthur “geçmişin kanından ve kıyımından daha iyi bir dünya doğacak” diyerek umudunu dile getirdi ve yirmi dakika kadar sonra “Bu tören sona ermiştir” dedi. Tören biterken birkaç yüz uçak filonun üzerinden geçti."
        },
        tags: ["pac", "dip"]
      },
      {
        d: "2",
        h: { en: "Vietnam declares independence", tr: "Vietnam bağımsızlığını ilan ediyor" },
        x: {
          en: "The same day, before a vast crowd in Ba Dinh Square in Hanoi, Ho Chi Minh proclaimed the Democratic Republic of Vietnam, opening his declaration with words from the American Declaration of Independence and the French Declaration of the Rights of Man. The Viet Minh had taken power in the August Revolution, and Emperor Bao Dai had abdicated. But British troops sent to Saigon to disarm the Japanese soon helped the French return, and on 23 September French forces seized control of the city — the first shots of a struggle for Indochina that would last, in one form or another, for thirty years.",
          tr: "Aynı gün Hanoi’deki Ba Dinh Meydanı’nda toplanan büyük bir kalabalığın önünde Ho Chi Minh, Vietnam Demokratik Cumhuriyeti’ni ilan etti; bildirgesine Amerikan Bağımsızlık Bildirgesi’nden ve Fransız İnsan ve Yurttaş Hakları Bildirisi’nden sözlerle başladı. Viet Minh Ağustos Devrimi’yle iktidarı almış, İmparator Bao Dai tahttan çekilmişti. Ne var ki Japonları silahsızlandırmak için Saygon’a gönderilen İngiliz birlikleri kısa süre sonra Fransızların dönüşüne yardım etti; 23 Eylül’de Fransız kuvvetleri şehrin denetimini ele geçirdi ve şu ya da bu biçimde otuz yıl sürecek Çinhindi mücadelesinin ilk kurşunları atıldı."
        },
        tags: ["asia", "dip"]
      },
      {
        d: "9",
        h: { en: "Surrender in China", tr: "Çin’de teslim" },
        x: {
          en: "In the auditorium of the Central Military Academy in Nanjing — the city where Japanese troops had carried out a massacre in 1937 — General Yasuji Okamura surrendered more than a million Japanese soldiers in China to General He Yingqin of the Nationalist government. China’s war with Japan, fought since 1937, had cost it 15–20 million lives and uprooted tens of millions. Mao Zedong was in Chongqing for talks with Chiang Kai-shek, but the truce between Nationalists and Communists would not last, and civil war resumed within a year.",
          tr: "Japon askerlerinin 1937’de bir katliam gerçekleştirdiği Nankin’deki Merkez Askerî Akademi’nin salonunda General Yasuji Okamura, Çin’deki bir milyonu aşkın Japon askerinin teslimini Milliyetçi hükümetin generali He Yingqin’e sundu. 1937’den beri süren Japonya ile savaş Çin’e 15–20 milyon insanın hayatına mal olmuş, on milyonlarca insanı yurdundan etmişti. Mao Zedong, Çan Kay-şek ile görüşmek üzere Çongçing’deydi; ama Milliyetçilerle Komünistler arasındaki ateşkes uzun sürmeyecek, iç savaş bir yıl içinde yeniden alevlenecekti."
        },
        tags: ["asia"]
      },
      {
        d: "11",
        h: { en: "The victors fall out in London", tr: "Galipler Londra’da ayrışıyor" },
        x: {
          en: "The first meeting of the Council of Foreign Ministers, set up at Potsdam to draft the peace treaties, opened in London on 11 September. For three weeks James Byrnes, Ernest Bevin and Molotov quarrelled over the Soviet-backed governments in Romania and Bulgaria, over control of occupied Japan and over procedure, and on 2 October the conference broke up without agreement. It was one of the first clear signs that the wartime alliance would not survive the peace.",
          tr: "Barış antlaşmalarını hazırlamak üzere Potsdam’da kurulan Dışişleri Bakanları Konseyi ilk toplantısına 11 Eylül’de Londra’da başladı. James Byrnes, Ernest Bevin ve Molotov üç hafta boyunca Romanya ile Bulgaristan’daki Sovyet destekli hükümetler, işgal altındaki Japonya’nın denetimi ve usul meseleleri üzerinde çekişti; konferans 2 Ekim’de hiçbir anlaşmaya varılamadan dağıldı. Bu, savaş dönemi ittifakının barışı atlatamayacağının ilk açık işaretlerinden biriydi."
        },
        tags: ["dip"]
      },
      {
        d: "12",
        h: { en: "Surrender at Singapore", tr: "Singapur’da teslim" },
        x: {
          en: "In Singapore’s Municipal Building, General Seishiro Itagaki surrendered the Japanese forces in Southeast Asia to Admiral Lord Louis Mountbatten, three and a half years after the British surrender there in February 1942. Across the region the liberators found tens of thousands of starving Allied prisoners and civilian internees. On the Burma–Thailand ‘Death Railway’ alone, about 12,000 Allied prisoners and tens of thousands of Asian labourers, perhaps as many as 90,000, had died building a line for the Japanese army.",
          tr: "Singapur Belediye Binası’nda General Seishiro Itagaki, Güneydoğu Asya’daki Japon kuvvetlerinin teslimini Amiral Lord Louis Mountbatten’e sundu; İngilizlerin burada Şubat 1942’de teslim olmasının üzerinden üç buçuk yıl geçmişti. Bölgenin dört bir yanında kurtarıcılar, açlıktan kırılmış on binlerce Müttefik savaş esiri ve sivil tutukluyla karşılaştı. Yalnızca ‘Ölüm Demiryolu’ diye anılan Birmanya-Tayland hattında, Japon ordusu için bu yolu inşa ederken 12.000 kadar Müttefik savaş esiri ve belki 90.000’e varan on binlerce Asyalı işçi hayatını kaybetmişti."
        },
        tags: ["asia", "pac"]
      },
      {
        d: "17",
        h: { en: "The reckoning begins", tr: "Hesaplaşma başlıyor" },
        x: {
          en: "At Lüneburg a British military court opened the trial of Josef Kramer, the last commandant of Bergen-Belsen, and 44 other members of the camp staff, several of whom had also served at Auschwitz; in November eleven were sentenced to death. It was one of the first trials of those who had run the camps, and the survivors who testified gave the world its first courtroom account of Auschwitz. Under the London Charter of 8 August, the four powers were preparing a greater tribunal at Nuremberg for the leaders of the Reich. The reckoning had begun — for a war that had killed some 70–85 million people, most of them civilians, among them about six million Jews murdered in the Holocaust.",
          tr: "Lüneburg’da bir İngiliz askerî mahkemesi, Bergen-Belsen’in son komutanı Josef Kramer ile bir kısmı Auschwitz’te de görev yapmış 44 kamp görevlisini yargılamaya başladı; kasımda on bir sanık idama mahkûm edildi. Bu, kampları yönetenlerin ilk davalarından biriydi ve tanıklık eden hayatta kalanlar Auschwitz’i dünyaya ilk kez bir mahkeme salonunda anlattı. 8 Ağustos’ta imzalanan Londra Şartı uyarınca dört büyük güç, Reich’ın liderleri için Nürnberg’de çok daha büyük bir mahkeme hazırlıyordu. Hesaplaşma başlamıştı; çoğu sivil 70–85 milyon insanın hayatına mal olan, Holokost’ta katledilen yaklaşık altı milyon Yahudi’yi de kapsayan bir savaşın hesaplaşması."
        },
        tags: ["hol", "dip"]
      },
      {
        d: "27",
        h: { en: "The general and the emperor", tr: "General ve imparator" },
        x: {
          en: "Emperor Hirohito called on General MacArthur at the American embassy in Tokyo, and a photograph of the two men — the tall general in open-necked khaki, hands on his hips, beside the small emperor in formal morning dress — was published across Japan. The Japanese government tried to ban it, but the occupation authorities insisted, and for many Japanese the picture showed more clearly than any decree where power now lay. MacArthur chose to keep the emperor on the throne and out of the war-crimes trials, a decision that shaped Japan’s postwar democracy and its long, unfinished debate about responsibility for the war.",
          tr: "İmparator Hirohito, Tokyo’daki Amerikan büyükelçiliğinde General MacArthur’u ziyaret etti; iki adamın — yakası açık haki gömlekli, ellerini beline koymuş uzun boylu generalle resmî sabah kıyafeti içindeki ufak tefek imparatorun — fotoğrafı bütün Japonya’da yayımlandı. Japon hükümeti fotoğrafı yasaklamaya çalıştı, ama işgal makamları ısrar etti; birçok Japon için bu kare, gücün artık kimde olduğunu hiçbir fermandan daha açık gösteriyordu. MacArthur imparatoru tahtta ve savaş suçları davalarının dışında tutmaya karar verdi; bu karar Japonya’nın savaş sonrası demokrasisini ve savaşın sorumluluğu üzerine hâlâ süren uzun tartışmayı biçimlendirdi."
        },
        tags: ["pac", "dip"]
      }
    ]
  });

  /* ------------------------------------------------------------ the year */
  W.years.push({
    y: 1945,
    title: { en: "Victory and Ashes", tr: "Zafer ve Kül" },
    intro: {
      en: "In its last months the war killed at a terrible pace. In Europe the Red Army and the Western Allies crushed Germany from east and west, and the opening of the camps laid bare the full horror of the Holocaust. In Asia and the Pacific, Japan fought on through Iwo Jima, Okinawa and the fire raids until the atomic bombings and the Soviet invasion of Manchuria forced its surrender. When the war ended in September some 70–85 million people had died, and the survivors began to build a new world order on the ruins — with Türkiye, which had entered the war in its final months, among the founders of the United Nations.",
      tr: "Savaş son aylarında korkunç bir hızla can almayı sürdürdü. Avrupa’da Kızıl Ordu ile Batılı Müttefikler Almanya’yı doğudan ve batıdan ezerken kampların açılması Holokost’un bütün dehşetini gözler önüne serdi. Asya ve Pasifik’te Japonya, atom bombaları ve Sovyetlerin Mançurya’yı işgali onu teslime zorlayana dek Iwo Jima’da, Okinava’da ve yangın bombardımanları altında direndi. Savaş eylülde sona erdiğinde 70–85 milyon insan ölmüştü; hayatta kalanlar yıkıntıların üzerinde yeni bir dünya düzeni kurmaya girişti ve savaşa son aylarında katılan Türkiye de Birleşmiş Milletler’in kurucuları arasında yer aldı."
    },
    months: months
  });
})();
