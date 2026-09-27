/* The Second World War, month by month — 1945 (January–September).
   Data only. ES5, loads in any order. */
(function () {
  var W = window.WW2 = window.WW2 || {};
  W.years = W.years || [];
  W.years.push({
    y: 1945,
    title: { en: "Victory and Ashes", tr: "Zafer ve Kül" },
    intro: {
      en: "In 1945 the war came to its end on every front, and the full scale of what it had cost came into view. The Red Army and the Western Allies crushed Germany from east and west, the opening of the camps showed the world the Holocaust, and the Reich surrendered in May. In the Pacific, Iwo Jima and Okinawa, the burning of Japan’s cities, the atomic bombings of Hiroshima and Nagasaki and the Soviet attack on Manchuria forced Japan to surrender in August and September. Out of the ruins the victors founded the United Nations — and began to quarrel over the peace, from Poland to the Turkish Straits.",
      tr: "1945’te savaş bütün cephelerde sona erdi ve bedelinin gerçek boyutu gün yüzüne çıktı. Kızıl Ordu ile Batılı Müttefikler Almanya’yı doğudan ve batıdan ezdi, kampların açılması Holokost’u dünyanın gözleri önüne serdi ve Reich Mayıs’ta teslim oldu. Pasifik’te Iwo Jima ve Okinava, Japon şehirlerinin yakılması, Hiroşima ile Nagazaki’ye atılan atom bombaları ve Sovyetlerin Mançurya’ya saldırısı Japonya’yı Ağustos ve Eylül’de teslim olmaya zorladı. Galipler yıkıntıların arasından Birleşmiş Milletler’i kurdu — ve Polonya’dan Türk Boğazları’na kadar barışın paylaşımı üzerine çekişmeye başladı."
    },
    months: [
      {
        m: 1,
        title: { en: "From the Vistula to the Oder", tr: "Vistül’den Oder’e" },
        intro: {
          en: "The Red Army’s winter offensive tore through the German front in Poland and carried Soviet troops to the Oder, about 70 kilometres from Berlin. As the SS drove camp prisoners west on death marches, Soviet soldiers reached Auschwitz on 27 January. In the west the last German offensive burned out, and in the Philippines American troops landed on Luzon.",
          tr: "Kızıl Ordu’nun kış taarruzu Polonya’daki Alman cephesini yarıp geçti ve Sovyet birliklerini Berlin’e 70 kilometre kadar uzaklıktaki Oder’e taşıdı. SS, kamp tutsaklarını ölüm yürüyüşleriyle batıya sürerken Sovyet askerleri 27 Ocak’ta Auschwitz’e ulaştı. Batıda son Alman taarruzu sönüp gitti; Filipinler’de ise Amerikan birlikleri Luzon’a çıktı."
        },
        why: {
          en: "The Vistula–Oder offensive decided that the Soviet Union, not the Western Allies, would take Berlin and hold Poland at the war’s end. Auschwitz, found with some 7,000 survivors among the traces of mass murder, became the lasting symbol of the Holocaust; 27 January is now International Holocaust Remembrance Day.",
          tr: "Vistül–Oder taarruzu, savaş sona erdiğinde Berlin’i alacak ve Polonya’yı elinde tutacak olanın Batılı Müttefikler değil Sovyetler Birliği olacağını belirledi. Toplu katliamın izleri arasında 7.000 kadar kurtulanla bulunan Auschwitz, Holokost’un kalıcı simgesi oldu; 27 Ocak bugün Uluslararası Holokost Anma Günü’dür."
        },
        events: [
          {
            d: "1",
            h: { en: "The Luftwaffe’s last great blow", tr: "Luftwaffe’nin son büyük darbesi" },
            x: {
              en: "At dawn on New Year’s Day nearly a thousand German aircraft struck Allied airfields in Belgium, the Netherlands and France in Operation Bodenplatte. They destroyed or damaged hundreds of Allied planes on the ground, but lost around 300 aircraft and more than 200 pilots Germany could not replace — many of them shot down by their own anti-aircraft gunners, who had not been warned. By the end of January the Ardennes bulge had been pushed back to where the offensive began, and the German army in the west had spent its last reserves.",
              tr: "Yılbaşı sabahı şafakla birlikte bine yakın Alman uçağı, Bodenplatte Harekâtı’nda Belçika, Hollanda ve Fransa’daki Müttefik havaalanlarına saldırdı. Yerdeki yüzlerce Müttefik uçağını imha ettiler ya da hasara uğrattılar; ama Almanya’nın yerini dolduramayacağı 300 kadar uçak ve 200’ü aşkın pilot kaybettiler — bunların pek çoğunu, harekâttan haberdar edilmemiş kendi uçaksavar topçuları düşürdü. Ocak sonunda Ardenlerdeki çıkıntı taarruzun başladığı hatta kadar geri itilmişti; Batı’daki Alman ordusu son yedeklerini de tüketmişti."
            },
            tags: ["air", "west"]
          },
          {
            d: "3–6",
            h: { en: "Ankara breaks with Tokyo", tr: "Ankara Tokyo ile bağlarını koparıyor" },
            x: {
              en: "On 3 January the Grand National Assembly unanimously approved breaking off diplomatic and economic relations with Japan, and the break took effect on 6 January. Under strong British and American pressure, Ankara had stopped its chrome exports to the Reich in April 1944 and broken off relations with Germany that August. It was one more cautious step away from the non-belligerence İnönü had kept since 1939, and it prepared the ground for the declaration of war that came in February.",
              tr: "Türkiye Büyük Millet Meclisi 3 Ocak’ta Japonya ile siyasi ve iktisadi ilişkilerin kesilmesini oybirliğiyle onayladı; kopuş 6 Ocak’ta gerçekleşti. Ankara, İngiliz ve Amerikan baskısı altında Nisan 1944’te Reich’a krom satışını durdurmuş, aynı yılın Ağustos ayında da Almanya ile ilişkilerini kesmişti. Bu, İnönü’nün 1939’dan beri koruduğu savaş dışı konumdan temkinli bir uzaklaşmaydı ve Şubat’ta gelecek savaş ilanının zeminini hazırladı."
            },
            tags: ["tr", "dip"]
          },
          {
            d: "9",
            h: { en: "Back to Luzon", tr: "Luzon’a dönüş" },
            x: {
              en: "On 9 January the US Sixth Army landed at Lingayen Gulf on Luzon, the main island of the Philippines, after a passage in which kamikaze pilots had struck dozens of ships. General Yamashita pulled most of his troops back into the mountains, and the Americans drove south across the central plain towards Manila. On 30 January US Rangers and Filipino guerrillas freed more than 500 starving prisoners from the camp at Cabanatuan, most of them American soldiers held since the fall of Bataan and Corregidor in 1942.",
              tr: "ABD 6. Ordusu 9 Ocak’ta Filipinler’in ana adası Luzon’da Lingayen Körfezi’ne çıktı; yolda kamikaze pilotları onlarca gemiyi vurmuştu. General Yamashita birliklerinin çoğunu dağlara çekti, Amerikalılar da orta ovadan güneye, Manila’ya doğru ilerledi. 30 Ocak’ta Amerikan Ranger’ları ile Filipinli gerillalar Cabanatuan’daki kamptan açlıktan bitkin düşmüş 500’ü aşkın tutsağı kurtardı; çoğu, 1942’de Bataan ve Corregidor düştüğünden beri esir tutulan Amerikan askerleriydi."
            },
            tags: ["pac"]
          },
          {
            d: "12",
            h: { en: "The Vistula–Oder offensive", tr: "Vistül–Oder taarruzu" },
            x: {
              en: "On 12 January Marshal Konev’s 1st Ukrainian Front burst out of its bridgehead on the Vistula, and two days later Marshal Zhukov’s 1st Belorussian Front followed; together they had more than two million men and crushing superiority in tanks and guns. The German front in Poland collapsed. Soviet and Polish troops entered the ruins of Warsaw on 17 January and Kraków two days later, and by early February Soviet spearheads stood on the Oder at Küstrin, about 70 kilometres from Berlin, after an advance of some 500 kilometres in under three weeks.",
              tr: "12 Ocak’ta Mareşal Konev’in 1. Ukrayna Cephesi Vistül üzerindeki köprübaşından taarruza geçti, iki gün sonra da Mareşal Jukov’un 1. Beyaz Rusya Cephesi onu izledi; iki cephenin iki milyonu aşan askeri ve tankta, topçuda ezici bir üstünlüğü vardı. Polonya’daki Alman cephesi çöktü. Sovyet ve Polonyalı birlikler 17 Ocak’ta Varşova’nın yıkıntılarına, iki gün sonra da Krakov’a girdi; üç haftadan kısa sürede 500 kilometre kadar ilerleyen Sovyet öncü birlikleri şubat başında Berlin’e 70 kilometre kadar uzaklıktaki Küstrin’de Oder kıyısına dayanmıştı."
            },
            tags: ["east"]
          },
          {
            d: "13",
            h: { en: "East Prussia in flight", tr: "Doğu Prusya yollarda" },
            x: {
              en: "On 13 January the 3rd Belorussian Front attacked into East Prussia, and when Rokossovsky’s tanks reached the Baltic near Elbing on 26 January the province was cut off. Across Germany’s eastern provinces millions of civilians fled west in deep winter — on foot, by cart across the frozen Vistula Lagoon, or by sea — and many suffered murder, rape and looting at the hands of Soviet troops. On the night of 30 January the Soviet submarine S-13 sank the liner Wilhelm Gustloff, crowded with refugees, wounded soldiers and naval personnel; estimates of the dead range from about 5,000 to more than 9,000, probably the heaviest loss of life in any single sinking.",
              tr: "3. Beyaz Rusya Cephesi 13 Ocak’ta Doğu Prusya’ya saldırdı; Rokossovski’nin tankları 26 Ocak’ta Elbing yakınında Baltık kıyısına ulaşınca eyaletin bağlantısı kesildi. Almanya’nın doğu eyaletlerinde milyonlarca sivil karakışın ortasında batıya kaçtı — yaya olarak, donmuş Vistül Lagünü’nün üzerinden at arabalarıyla ya da denizden — ve pek çoğu Sovyet askerlerinin elinde cinayete, tecavüze ve yağmaya uğradı. 30 Ocak gecesi Sovyet denizaltısı S-13, mültecilerle, yaralı askerlerle ve donanma personeliyle dolu Wilhelm Gustloff yolcu gemisini batırdı; ölü sayısına ilişkin tahminler 5.000 kadar ile 9.000’i aşkın arasında değişiyor; bu, muhtemelen tek bir gemi batışında yaşanmış en büyük can kaybıdır."
            },
            tags: ["east", "sea"]
          },
          {
            d: "17–18",
            h: { en: "Pest falls; the ghetto survives", tr: "Peşte düşüyor, getto ayakta kalıyor" },
            x: {
              en: "After weeks of street fighting the Red Army completed the capture of Pest, the eastern half of Budapest, on 18 January, while German and Hungarian troops blew up the Danube bridges and held on in Buda. Soviet soldiers reached the central ghetto, where some 70,000 Jews had survived hunger, cold and the killing squads of the Arrow Cross, who had shot thousands of Jews on the banks of the Danube and thrown them into the river. The Swedish diplomat Raoul Wallenberg, who had helped to shield tens of thousands with protective papers, was detained by Soviet forces on 17 January and never returned.",
              tr: "Haftalar süren sokak çatışmalarından sonra Kızıl Ordu 18 Ocak’ta Budapeşte’nin doğu yarısı Peşte’nin ele geçirilmesini tamamladı; Alman ve Macar birlikleri ise Tuna köprülerini havaya uçurup Buda’da direnmeyi sürdürdü. Sovyet askerleri merkezî gettoya ulaştı; orada 70.000 kadar Yahudi açlığa, soğuğa ve binlerce Yahudiyi Tuna kıyısında kurşuna dizip nehre atan Ok Haçlıların ölüm mangalarına rağmen hayatta kalabilmişti. Koruyucu belgelerle on binlerce kişinin kurtulmasına yardım eden İsveçli diplomat Raoul Wallenberg, 17 Ocak’ta Sovyet kuvvetlerince gözaltına alındı ve bir daha geri dönmedi."
            },
            tags: ["east", "hol"]
          },
          {
            d: "17–21",
            h: { en: "The death marches", tr: "Ölüm yürüyüşleri" },
            x: {
              en: "From 17 January the SS drove about 56,000 prisoners out of Auschwitz and its subcamps, marching them west through the snow towards Gleiwitz and Loslau and then packing them into open freight wagons bound for camps inside Germany; those who fell behind were shot. Between 9,000 and 15,000 of them died. It was the start of a pattern that lasted to the end of the war. Of some 714,000 prisoners in the camp system in January 1945, about 250,000 died on such marches and in massacres along the way — as at Palmnicken on the Baltic coast, where on the night of 31 January SS men shot some 3,000 Jewish prisoners, most of them women.",
              tr: "SS, 17 Ocak’tan itibaren yaklaşık 56.000 tutsağı Auschwitz’ten ve yan kamplarından çıkardı; onları karda Gleiwitz ve Loslau’ya doğru batıya yürüttü, ardından Almanya içlerindeki kamplara giden üstü açık yük vagonlarına tıktı; geride kalanlar kurşunlandı. Bunlardan 9.000 ila 15.000’i hayatını kaybetti. Bu, savaşın sonuna kadar sürecek bir düzenin başlangıcıydı. Ocak 1945’te kamp sistemindeki yaklaşık 714.000 tutsaktan 250.000 kadarı bu yürüyüşlerde ve yol boyunca yapılan katliamlarda öldü — Baltık kıyısındaki Palmnicken’de SS mensuplarının 31 Ocak gecesi çoğu kadın 3.000 kadar Yahudi tutsağı kurşuna dizmesi gibi."
            },
            tags: ["hol"]
          },
          {
            d: "27",
            h: { en: "Auschwitz", tr: "Auschwitz" },
            x: {
              en: "On the afternoon of 27 January soldiers of the Soviet 60th Army entered Auschwitz, where they found about 7,000 sick and starving prisoners whom the SS had left behind, among them children. The SS had blown up the gas chambers and crematoria of Birkenau and burned records, but the storerooms still held hundreds of thousands of men’s suits and women’s coats, and tonnes of human hair. Some 1.1 million people had been murdered at Auschwitz, about one million of them Jews, along with Poles, Roma and Sinti, Soviet prisoners of war and others. Primo Levi, left sick in the Monowitz infirmary, later recalled that the first Soviet soldiers he saw, four young horsemen, neither greeted the prisoners nor smiled, as if weighed down by shame at what they found.",
              tr: "27 Ocak öğleden sonra Sovyet 60. Ordusu’nun askerleri Auschwitz’e girdi ve SS’in geride bıraktığı, aralarında çocukların da bulunduğu yaklaşık 7.000 hasta ve açlıktan bitkin tutsakla karşılaştı. SS, Birkenau’daki gaz odalarını ve krematoryumları havaya uçurmuş, kayıtları yakmıştı; ama depolarda hâlâ yüz binlerce erkek takım elbisesi ve kadın paltosu ile tonlarca insan saçı duruyordu. Auschwitz’te 1,1 milyon kadar insan öldürülmüştü; bunların bir milyon kadarı Yahudiydi, geri kalanı Polonyalılar, Romanlar ve Sintiler, Sovyet savaş esirleri ve başkalarıydı. Monowitz revirinde hasta hâlde bırakılan Primo Levi, gördüğü ilk Sovyet askerlerinin, dört genç atlının, ne tutsakları selamladığını ne de gülümsediğini, sanki buldukları karşısında utançla ezilmiş gibi olduklarını sonradan anlatacaktı."
            },
            tags: ["hol", "east"]
          }
        ]
      },
      {
        m: 2,
        title: { en: "The Yalta Winter", tr: "Yalta Kışı" },
        intro: {
          en: "The Big Three met at Yalta to shape the peace, while the war grew more destructive than ever. Budapest’s long siege ended, Dresden burned, Manila was destroyed street by street, and US Marines stormed Iwo Jima. On 23 February Türkiye declared war on Germany and Japan to take its seat among the founders of the United Nations.",
          tr: "Üç Büyükler barışı biçimlendirmek için Yalta’da buluşurken savaş her zamankinden daha yıkıcı bir hâl aldı. Budapeşte’nin uzun kuşatması sona erdi, Dresden yandı, Manila sokak sokak yok edildi ve ABD deniz piyadeleri Iwo Jima’ya saldırdı. 23 Şubat’ta Türkiye, Birleşmiş Milletler’in kurucuları arasında yer alabilmek için Almanya ve Japonya’ya savaş ilan etti."
        },
        why: {
          en: "Yalta set the terms of the postwar order — Germany’s occupation zones, Poland’s new borders, the Soviet entry into the war against Japan and the founding of the United Nations — and its compromises would be argued over throughout the Cold War. For Türkiye, Yalta’s deadline turned years of careful non-belligerence into a formal, if symbolic, place on the winning side.",
          tr: "Yalta, savaş sonrası düzenin şartlarını belirledi — Almanya’nın işgal bölgeleri, Polonya’nın yeni sınırları, Sovyetlerin Japonya’ya karşı savaşa girmesi ve Birleşmiş Milletler’in kuruluşu — ve buradaki uzlaşmalar Soğuk Savaş boyunca tartışılacaktı. Türkiye açısından Yalta’nın koyduğu son tarih, yıllarca özenle korunan savaş dışı konumu, sembolik de olsa galipler safında resmî bir yere dönüştürdü."
        },
        events: [
          {
            d: "3",
            h: { en: "The destruction of Manila", tr: "Manila’nın yıkımı" },
            x: {
              en: "American troops entered Manila on 3 February and freed more than 3,000 civilian internees at Santo Tomas, but the city’s Japanese garrison, most of it naval troops under Rear Admiral Iwabuchi, chose to fight to the death. For a month the battle ground through the city block by block; Japanese troops massacred civilians in their thousands, and American artillery pounded the old walled city. When the fighting ended on 3 March about 100,000 Filipino civilians were dead, and Manila, once called the Pearl of the Orient, lay in ruins.",
              tr: "Amerikan birlikleri 3 Şubat’ta Manila’ya girip Santo Tomas’ta tutulan 3.000’i aşkın sivili kurtardı; ne var ki şehirdeki Japon garnizonu, büyük bölümü Tuğamiral Iwabuchi komutasındaki deniz birlikleri, ölümüne savaşmayı seçti. Bir ay boyunca çarpışmalar şehri blok blok öğüttü; Japon askerleri binlerce sivili katletti, Amerikan topçusu da surlarla çevrili eski şehri dövdü. Çatışmalar 3 Mart’ta sona erdiğinde yaklaşık 100.000 Filipinli sivil ölmüştü ve bir zamanlar Doğu’nun İncisi denen Manila harabeye dönmüştü."
            },
            tags: ["pac"]
          },
          {
            d: "4–11",
            h: { en: "The Yalta Conference", tr: "Yalta Konferansı" },
            x: {
              en: "Roosevelt, Churchill and Stalin met at the Livadia Palace near Yalta, in the Crimea, from 4 to 11 February. They agreed on occupation zones in Germany, with one for France; on moving Poland’s eastern border to the Curzon Line, with compensation in the west, and broadening the Soviet-backed Lublin government; on a Declaration on Liberated Europe that promised free elections; and on a conference in San Francisco on 25 April to found the United Nations. In a secret agreement Stalin undertook to enter the war against Japan two or three months after Germany’s surrender, in return for southern Sakhalin, the Kuril Islands and rights in Manchuria. He also pressed for revision of the Montreux Convention on the Straits, and the foreign ministers were told to take up the question, with Türkiye to be informed at the appropriate moment.",
              tr: "Roosevelt, Churchill ve Stalin 4–11 Şubat tarihleri arasında Kırım’da, Yalta yakınlarındaki Livadiya Sarayı’nda bir araya geldi. Almanya’da biri Fransa’ya ayrılacak işgal bölgelerinde; Polonya’nın doğu sınırının, batıda toprakla telafi edilerek Curzon Hattı’na çekilmesinde ve Sovyet destekli Lublin hükümetinin genişletilmesinde; özgür seçimler vaat eden Kurtarılmış Avrupa Bildirisi’nde ve Birleşmiş Milletler’i kurmak üzere 25 Nisan’da San Francisco’da bir konferans toplanmasında anlaştılar. Gizli bir anlaşmayla Stalin, Güney Sahalin, Kuril Adaları ve Mançurya’daki haklar karşılığında Almanya’nın tesliminden iki üç ay sonra Japonya’ya karşı savaşa girmeyi üstlendi. Stalin ayrıca Montrö Boğazlar Sözleşmesi’nin değiştirilmesi için bastırdı; dışişleri bakanlarından konuyu ele almaları istendi ve Türkiye’nin de uygun bir zamanda bilgilendirilmesi kararlaştırıldı."
            },
            tags: ["dip", "tr"]
          },
          {
            d: "8",
            h: { en: "Through the Reichswald", tr: "Reichswald’ın içinden" },
            x: {
              en: "On 8 February the First Canadian Army, with British divisions under its command, opened Operation Veritable to clear the ground between the Maas and the Rhine. The Germans had flooded the Roer valley to the south, delaying the American thrust of Operation Grenade until 23 February, so the Canadians and British fought for weeks through the Reichswald forest and waterlogged farmland. By 10 March the whole west bank of the lower Rhine was in Allied hands.",
              tr: "8 Şubat’ta emrine İngiliz tümenleri de verilmiş olan 1. Kanada Ordusu, Maas ile Ren arasındaki bölgeyi temizlemek için Veritable Harekâtı’nı başlattı. Almanlar güneydeki Roer vadisini sular altında bırakmış, Amerikalıların Grenade Harekâtı’nı 23 Şubat’a kadar geciktirmişti; bu yüzden Kanadalılar ve İngilizler haftalarca Reichswald ormanında ve bataklığa dönmüş tarlalarda çarpıştı. 10 Mart’a gelindiğinde aşağı Ren’in bütün batı kıyısı Müttefiklerin elindeydi."
            },
            tags: ["west"]
          },
          {
            d: "13",
            h: { en: "Buda falls", tr: "Buda düşüyor" },
            x: {
              en: "On the night of 11 February the trapped German and Hungarian garrison of Buda tried to break out through the Soviet lines; of the tens of thousands who set out, only several hundred reached their own side. Organised resistance ended on 13 February, after a siege of some fifty days. Much of the city lay in ruins and some 25,000–38,000 of its civilians had died; in the weeks that followed Soviet troops committed widespread rape and rounded up thousands of men for forced labour in the Soviet Union.",
              tr: "11 Şubat gecesi Buda’da kıstırılmış Alman ve Macar garnizonu Sovyet hatlarını yararak kaçmayı denedi; yola çıkan on binlerce askerden yalnızca birkaç yüzü kendi hatlarına ulaşabildi. Yaklaşık elli gün süren kuşatmanın ardından örgütlü direniş 13 Şubat’ta sona erdi. Şehrin büyük bölümü yıkılmış, sivil halkından 25.000–38.000 kişi ölmüştü; sonraki haftalarda Sovyet askerleri yaygın tecavüzlere giriştiler ve binlerce erkeği Sovyetler Birliği’nde zorla çalıştırmak üzere topladılar."
            },
            tags: ["east"]
          },
          {
            d: "13–15",
            h: { en: "Dresden", tr: "Dresden" },
            x: {
              en: "On the night of 13–14 February two waves of RAF bombers struck Dresden, a city crowded with refugees from the east, and American bombers followed on 14 and 15 February. The fires merged into a firestorm that gutted the old city. A commission of historians concluded in 2010 that 22,700–25,000 people died — Nazi propaganda had claimed 200,000 and more, and such false figures still circulate — and Dresden became the lasting symbol of the debate over area bombing. In the chaos the diarist Victor Klemperer, who that very day had delivered deportation orders to the city’s last Jews, tore off his yellow star and escaped with his wife.",
              tr: "13–14 Şubat gecesi iki dalga hâlinde gelen RAF bombardıman uçakları, doğudan kaçan mültecilerle dolup taşan Dresden’i vurdu; 14 ve 15 Şubat’ta Amerikan bombardıman uçakları da onları izledi. Yangınlar birleşip eski şehri baştan başa yakıp kül eden bir ateş fırtınasına dönüştü. Bir tarihçiler komisyonu 2010’da 22.700–25.000 kişinin öldüğü sonucuna vardı — Nazi propagandası 200.000 ve daha fazlasını iddia etmişti ve bu sahte rakamlar hâlâ dolaşıyor — ve Dresden, alan bombardımanı tartışmasının kalıcı simgesi oldu. Tam o gün şehrin son Yahudilerine sürgün emirlerini dağıtmak zorunda kalan günlük yazarı Victor Klemperer, kargaşada sarı yıldızını söküp karısıyla birlikte kaçtı."
            },
            tags: ["air"]
          },
          {
            d: "19",
            h: { en: "Iwo Jima", tr: "Iwo Jima" },
            x: {
              en: "On 19 February two US Marine divisions, soon joined by a third, landed on Iwo Jima, a small volcanic island halfway between the Marianas and Tokyo that the Americans wanted as an airfield for their B-29 bombers. General Kuribayashi’s 21,000 defenders had dug themselves into a maze of tunnels and bunkers and held their fire until the beaches were packed. In five weeks of fighting almost the whole Japanese garrison was killed and nearly 7,000 Americans died — the only major battle of the Pacific war in which American casualties exceeded Japanese.",
              tr: "19 Şubat’ta iki ABD deniz piyade tümeni — kısa süre sonra bir üçüncüsü de katıldı — Mariana Adaları ile Tokyo arasında yolun yarısındaki küçük volkanik ada Iwo Jima’ya çıktı; Amerikalılar adayı B-29 bombardıman uçakları için bir hava üssü olarak istiyordu. General Kuribayashi’nin 21.000 askeri tünel ve sığınaklardan oluşan bir labirente gömülmüş, kumsallar dolana kadar ateş açmamıştı. Beş hafta süren çarpışmalarda Japon garnizonunun neredeyse tamamı öldü, 7.000’e yakın Amerikalı hayatını kaybetti — Pasifik Savaşı’nda Amerikan kayıplarının Japon kayıplarını aştığı tek büyük muharebe buydu."
            },
            tags: ["pac"]
          },
          {
            d: "23",
            h: { en: "The flag on Suribachi", tr: "Suribachi’deki bayrak" },
            x: {
              en: "On 23 February a Marine patrol raised a small American flag on the summit of Mount Suribachi; a few hours later a larger flag replaced it, and the Associated Press photographer Joe Rosenthal caught six men raising it. His picture became one of the most reproduced photographs in history and the model for the Marine Corps War Memorial. The battle went on for another month, and three of the six men were killed on the island.",
              tr: "23 Şubat’ta bir deniz piyade devriyesi Suribachi Dağı’nın zirvesine küçük bir Amerikan bayrağı dikti; birkaç saat sonra yerine daha büyük bir bayrak kondu ve Associated Press fotoğrafçısı Joe Rosenthal onu diken altı askeri görüntüledi. Bu kare tarihin en çok çoğaltılan fotoğraflarından biri ve Deniz Piyadeleri Savaş Anıtı’nın modeli oldu. Muharebe bir ay daha sürdü; bayrağı diken altı askerden üçü adada öldü."
            },
            tags: ["pac"]
          },
          {
            d: "23",
            h: { en: "Türkiye declares war on Germany and Japan", tr: "Türkiye Almanya ve Japonya’ya savaş ilan ediyor" },
            x: {
              en: "On 23 February, in a special session, the Grand National Assembly unanimously approved the government’s proposal, presented by Prime Minister Şükrü Saracoğlu and Foreign Minister Hasan Saka, to declare war on Germany and Japan and to adhere to the Declaration by United Nations. The reason was the condition set at Yalta — only states that had declared war on Germany or Japan by 1 March would be invited to the San Francisco conference as founders of the new world organisation. No Turkish soldier went into battle, but the decision secured Türkiye’s place among the founding members of the United Nations, which would soon matter as Soviet pressure on the Straits began.",
              tr: "Türkiye Büyük Millet Meclisi 23 Şubat’taki özel oturumunda, Başbakan Şükrü Saracoğlu ve Dışişleri Bakanı Hasan Saka’nın sunduğu, Almanya ve Japonya’ya savaş ilan edilmesini ve Birleşmiş Milletler Beyannamesi’ne katılınmasını öngören hükümet önerisini oybirliğiyle kabul etti. Gerekçe Yalta’da konan şarttı — San Francisco konferansına yeni dünya örgütünün kurucuları olarak yalnızca 1 Mart’a kadar Almanya’ya ya da Japonya’ya savaş ilan etmiş devletler çağrılacaktı. Hiçbir Türk askeri çarpışmaya girmedi; ama bu karar Türkiye’ye Birleşmiş Milletler’in kurucu üyeleri arasında bir yer kazandırdı ve bu, Sovyetlerin Boğazlar üzerindeki baskısı başladığında büyük önem taşıyacaktı."
            },
            tags: ["tr", "dip"]
          }
        ]
      },
      {
        m: 3,
        title: { en: "Across the Rhine", tr: "Ren’in Ötesine" },
        intro: {
          en: "The Western Allies seized a bridge at Remagen and crossed the Rhine in strength, while Hitler ordered Germany’s own industry and transport destroyed. American bombers burned the heart of Tokyo in a single night, Iwo Jima was taken at a terrible price, and in Burma the British Fourteenth Army took Mandalay. Moscow told Ankara that it would not renew the Soviet–Turkish treaty of 1925.",
          tr: "Batılı Müttefikler Remagen’de bir köprüyü ele geçirip Ren’i güçlü kuvvetlerle geçerken Hitler Almanya’nın kendi sanayisinin ve ulaşım ağının yok edilmesini emretti. Amerikan bombardıman uçakları tek bir gecede Tokyo’nun kalbini yaktı, Iwo Jima korkunç bir bedelle alındı, Birmanya’da ise İngiliz 14. Ordusu Mandalay’ı ele geçirdi. Moskova, 1925 tarihli Sovyet–Türk antlaşmasını yenilemeyeceğini Ankara’ya bildirdi."
        },
        why: {
          en: "Once the Rhine was crossed, nothing stood between the Western armies and the heart of Germany, and the Reich’s collapse became a matter of weeks. The Tokyo raid opened the campaign that burned Japan’s cities one after another, and the Soviet note to Ankara was the first sign that the wartime alliance would give way to open pressure on Türkiye.",
          tr: "Ren geçildikten sonra Batılı orduların önünde Almanya’nın kalbine kadar hiçbir engel kalmadı ve Reich’ın çöküşü birkaç haftalık bir mesele hâline geldi. Tokyo baskını Japon şehirlerini birbiri ardına yakacak seferin başlangıcıydı; Sovyetlerin Ankara’ya verdiği nota ise savaş dönemi ittifakının yerini Türkiye üzerinde açık bir baskıya bırakacağının ilk işaretiydi."
        },
        events: [
          {
            d: "6–15",
            h: { en: "Hitler’s last offensive", tr: "Hitler’in son taarruzu" },
            x: {
              en: "On 6 March, in Operation Spring Awakening, the Sixth SS Panzer Army and other German forces attacked around Lake Balaton in Hungary to protect the last oilfields left to the Reich. Hitler had sent some of his best remaining armour from the Ardennes to Hungary rather than to the Oder, but within ten days the attack had bogged down in mud and against deep Soviet defences. On 16 March the Red Army struck back and drove on towards Vienna.",
              tr: "6 Mart’ta Bahar Uyanışı Harekâtı’nda 6. SS Panzer Ordusu ve öteki Alman kuvvetleri, Reich’ın elinde kalan son petrol sahalarını korumak için Macaristan’da Balaton Gölü çevresinde saldırıya geçti. Hitler elindeki en iyi zırhlı birliklerin bir kısmını Oder yerine Ardenler’den Macaristan’a göndermişti; ama taarruz on gün içinde çamura ve derin Sovyet savunma hatlarına saplanıp kaldı. 16 Mart’ta Kızıl Ordu karşı taarruza geçerek Viyana’ya doğru ilerledi."
            },
            tags: ["east"]
          },
          {
            d: "7",
            h: { en: "The bridge at Remagen", tr: "Remagen köprüsü" },
            x: {
              en: "On 7 March troops of the US 9th Armored Division found the Ludendorff railway bridge at Remagen still standing; the German attempt to blow it up failed to bring it down, and the Americans rushed across under fire. Within a day more than 8,000 men and their vehicles were on the east bank. The damaged bridge collapsed on 17 March, but by then pontoon bridges carried the traffic, and the Rhine barrier had been breached.",
              tr: "7 Mart’ta ABD 9. Zırhlı Tümeni’nin askerleri Remagen’deki Ludendorff demiryolu köprüsünü hâlâ ayakta buldu; Almanların köprüyü havaya uçurma girişimi onu yıkmaya yetmedi ve Amerikalılar ateş altında karşıya koştu. Bir gün içinde 8.000’i aşkın asker araçlarıyla birlikte doğu kıyısına geçmişti. Hasarlı köprü 17 Mart’ta çöktü; ama o zamana dek trafiği duba köprüler taşıyordu ve Ren engeli aşılmıştı."
            },
            tags: ["west"]
          },
          {
            d: "9–10",
            h: { en: "Tokyo burns", tr: "Tokyo yanıyor" },
            x: {
              en: "On the night of 9–10 March some 280 American B-29s, flying low in the dark, dropped incendiary bombs on the crowded wooden districts of eastern Tokyo. A firestorm driven by strong winds burned out about 40 square kilometres; many of those who sought refuge in canals and rivers died there. Between 80,000 and more than 100,000 people were killed and over a million were left homeless, making it one of the deadliest air raids in history. In the months that followed, the same method was turned on Nagoya, Osaka, Kobe and more than sixty other Japanese cities.",
              tr: "9–10 Mart gecesi karanlıkta alçaktan uçan 280 kadar Amerikan B-29’u, doğu Tokyo’nun ahşap evlerle dolu kalabalık mahallelerine yangın bombaları yağdırdı. Şiddetli rüzgârın körüklediği ateş fırtınası 40 kilometrekare kadar bir alanı yakıp yok etti; kanallara ve nehirlere sığınanların pek çoğu orada can verdi. 80.000 ile 100.000’i aşkın arasında insan öldü, bir milyondan fazlası evsiz kaldı; bu, tarihin en ölümcül hava saldırılarından biriydi. Sonraki aylarda aynı yöntem Nagoya, Osaka, Kobe ve altmıştan fazla başka Japon şehrine uygulandı."
            },
            tags: ["air", "pac"]
          },
          {
            d: "19",
            h: { en: "The Nero Decree", tr: "Nero Kararnamesi" },
            x: {
              en: "On 19 March Hitler ordered that everything in Germany the enemy might use — factories, power stations, bridges, railways, supplies — be destroyed before it fell into Allied hands. According to the later account of his armaments minister, Albert Speer, Hitler told him that if the war was lost the German people had proved the weaker and deserved no better. Speer and many local officials quietly obstructed the order, and much of Germany’s infrastructure survived to serve the postwar recovery.",
              tr: "19 Mart’ta Hitler, Almanya’da düşmanın işine yarayabilecek her şeyin — fabrikaların, santrallerin, köprülerin, demiryollarının, stokların — Müttefiklerin eline geçmeden yok edilmesini emretti. Silahlanma Bakanı Albert Speer’in sonradan anlattığına göre Hitler ona, savaş kaybedilirse Alman halkının zayıf olduğunu kanıtlamış olacağını ve daha iyisini hak etmediğini söylemişti. Speer ve pek çok yerel yönetici emri sessizce baltaladı; Almanya’nın altyapısının büyük kısmı ayakta kalarak savaş sonrası toparlanmaya hizmet etti."
            },
            tags: ["home"]
          },
          {
            d: "19",
            h: { en: "Moscow denounces the 1925 treaty with Türkiye", tr: "Moskova 1925 antlaşmasını feshediyor" },
            x: {
              en: "On 19 March Foreign Minister Molotov told the Turkish ambassador, Selim Sarper, that the Soviet Union would not renew the Treaty of Friendship and Neutrality signed with Türkiye in 1925, which was due to expire that November. The treaty, Moscow said, no longer suited the new situation and needed serious improvement. Ankara read the note as the opening of a campaign of pressure — and within three months, with demands on the Straits and on Kars and Ardahan, it had become one.",
              tr: "19 Mart’ta Dışişleri Bakanı Molotov, Türkiye’nin Moskova Büyükelçisi Selim Sarper’e, Sovyetler Birliği’nin 1925’te Türkiye ile imzaladığı ve o yılın Kasım ayında süresi dolacak olan Dostluk ve Tarafsızlık Antlaşması’nı yenilemeyeceğini bildirdi. Moskova’ya göre antlaşma yeni duruma artık uymuyordu ve ciddi biçimde iyileştirilmesi gerekiyordu. Ankara notayı bir baskı kampanyasının başlangıcı olarak okudu — ve Boğazlar ile Kars ve Ardahan üzerindeki taleplerle bu, üç ay içinde gerçekten bir kampanyaya dönüştü."
            },
            tags: ["tr", "dip"]
          },
          {
            d: "20",
            h: { en: "Mandalay and Meiktila", tr: "Mandalay ve Meiktila" },
            x: {
              en: "In Burma, General Slim’s Fourteenth Army outwitted the Japanese with a bold campaign of manoeuvre, seizing the key base of Meiktila in early March and then holding it against furious counter-attacks. On 20 March Indian troops captured Fort Dufferin, the last Japanese stronghold in Mandalay. A week later Aung San’s Burma National Army, raised under Japanese sponsorship, turned against its patrons, and the race to reach Rangoon before the monsoon began.",
              tr: "Birmanya’da General Slim’in 14. Ordusu cüretkâr bir manevra harekâtıyla Japonları şaşırttı; Mart başında kilit üs Meiktila’yı ele geçirdi, ardından şiddetli karşı saldırılara rağmen elinde tuttu. 20 Mart’ta Hint birlikleri Mandalay’daki son Japon kalesi Fort Dufferin’i aldı. Bir hafta sonra Japon himayesinde kurulmuş olan Aung San’ın Birmanya Millî Ordusu hamilerine karşı döndü ve muson yağmurlarından önce Rangun’a ulaşma yarışı başladı."
            },
            tags: ["asia"]
          },
          {
            d: "22–24",
            h: { en: "Crossing the Rhine", tr: "Ren’in geçilişi" },
            x: {
              en: "On the night of 22 March Patton’s Third Army slipped across the Rhine at Oppenheim almost unopposed, and the next night Montgomery’s 21st Army Group launched its carefully prepared assault near Wesel. On 24 March, in Operation Varsity, more than 16,000 British and American paratroopers and glider troops landed beyond the river in the largest airborne operation ever mounted on a single day. By 1 April the Ruhr, Germany’s industrial heart, was encircled; when the pocket surrendered on 18 April, more than 300,000 Germans were taken prisoner.",
              tr: "22 Mart gecesi Patton’un 3. Ordusu Oppenheim’da Ren’i neredeyse hiç direnişle karşılaşmadan geçti; ertesi gece Montgomery’nin 21. Ordu Grubu Wesel yakınlarında özenle hazırlanmış saldırısını başlattı. 24 Mart’ta Varsity Harekâtı’nda 16.000’i aşkın İngiliz ve Amerikan paraşütçüsü ve planör askeri nehrin öte yakasına indi; bu, tek bir günde gerçekleştirilmiş en büyük hava indirme harekâtıydı. 1 Nisan’da Almanya’nın sanayi kalbi Ruhr kuşatma çemberine alınmıştı; cep 18 Nisan’da teslim olduğunda 300.000’den fazla Alman esir düştü."
            },
            tags: ["west", "air"]
          },
          {
            d: "26",
            h: { en: "Iwo Jima taken", tr: "Iwo Jima alınıyor" },
            x: {
              en: "The island was declared secure in mid-March, and the last Japanese attack, a desperate night assault on American camps near the airfields, came on 26 March. Of some 21,000 Japanese defenders only a few hundred were taken prisoner; nearly 7,000 Americans had been killed and some 19,000 wounded. Admiral Nimitz paid tribute to the Marines in words that became famous — “Among the Americans who served on Iwo Island, uncommon valor was a common virtue.” By the end of the war some 2,200 damaged or fuel-short B-29s had made emergency landings on the island.",
              tr: "Ada Mart ortasında güvence altına alınmış ilan edildi; son Japon saldırısı, havaalanlarının yakınındaki Amerikan kamplarına yönelik umutsuz bir gece baskını, 26 Mart’ta geldi. Yaklaşık 21.000 Japon savunucudan yalnızca birkaç yüzü esir alındı; 7.000’e yakın Amerikalı ölmüş, 19.000 kadarı yaralanmıştı. Amiral Nimitz deniz piyadelerini sonradan ünlenecek şu sözlerle andı — “Iwo Adası’nda görev yapan Amerikalılar arasında olağanüstü yiğitlik olağan bir erdemdi.” Savaşın sonuna kadar hasar görmüş ya da yakıtı tükenmek üzere olan 2.200 kadar B-29 adaya acil iniş yaptı."
            },
            tags: ["pac"]
          }
        ]
      },
      {
        m: 4,
        title: { en: "Twilight of the Reich", tr: "Reich’ın Alacakaranlığı" },
        intro: {
          en: "April brought the war in Europe to its last act. As Soviet armies stormed Berlin and American and Soviet soldiers met on the Elbe, the opening of the camps showed the world the depth of Nazi crimes. Roosevelt died on the eve of victory, the United Nations conference opened in San Francisco, Mussolini and Hitler met their ends, and in the Pacific the battle for Okinawa began.",
          tr: "Nisan, Avrupa’daki savaşı son perdesine getirdi. Sovyet orduları Berlin’e saldırıp Amerikan ve Sovyet askerleri Elbe’de buluşurken, kampların açılması Nazi suçlarının derinliğini dünyanın gözleri önüne serdi. Roosevelt zaferin arifesinde öldü, Birleşmiş Milletler konferansı San Francisco’da açıldı, Mussolini ile Hitler’in sonu geldi; Pasifik’te ise Okinava muharebesi başladı."
        },
        why: {
          en: "In a few weeks the Third Reich disintegrated, its leaders dead or in flight and its crimes laid bare in the camps. The deaths of Roosevelt and Hitler and the opening of the San Francisco conference marked the passing of the wartime world and the first outline of the postwar one.",
          tr: "Birkaç hafta içinde Üçüncü Reich dağıldı; liderleri ya öldü ya kaçtı, suçları kamplarda gözler önüne serildi. Roosevelt ile Hitler’in ölümü ve San Francisco konferansının açılışı, savaş yıllarının dünyasının kapandığını ve savaş sonrası dünyanın ilk çizgilerinin belirdiğini gösteriyordu."
        },
        events: [
          {
            d: "1",
            h: { en: "The battle for Okinawa begins", tr: "Okinava muharebesi başlıyor" },
            x: {
              en: "On 1 April, Easter Sunday, American soldiers and Marines landed on Okinawa, only 550 kilometres from Kyushu, and met almost no resistance on the beaches; General Ushijima had pulled his army back into fortified lines in the south. On 7 April American carrier aircraft sank the battleship Yamato, sent towards the island on what was meant to be a one-way mission, with some 3,000 of her crew. For weeks waves of kamikaze aircraft struck the fleet offshore, killing nearly 5,000 American sailors.",
              tr: "1 Nisan’da, Paskalya Pazarı günü, Amerikan askerleri ve deniz piyadeleri Kyushu’ya yalnızca 550 kilometre uzaklıktaki Okinava’ya çıktı ve kumsallarda neredeyse hiç direnişle karşılaşmadı; General Ushijima ordusunu adanın güneyindeki tahkimli hatlara çekmişti. 7 Nisan’da Amerikan uçak gemilerinden kalkan uçaklar, adaya doğru dönüşü düşünülmemiş bir göreve gönderilen Yamato zırhlısını 3.000 kadar mürettebatıyla birlikte batırdı. Haftalarca dalga dalga gelen kamikaze uçakları açıktaki filoyu vurdu ve 5.000’e yakın Amerikan denizcisini öldürdü."
            },
            tags: ["pac", "sea"]
          },
          {
            d: "11–15",
            h: { en: "The camps before the world’s eyes", tr: "Kamplar dünyanın gözleri önünde" },
            x: {
              en: "On 11 April American troops reached Buchenwald, where the prisoners’ underground had taken control as the SS fled; some 21,000 prisoners were still there, among them about 900 children. On 15 April British troops entered Bergen-Belsen and found some 60,000 starving, typhus-stricken prisoners and thousands of unburied dead — Anne Frank and her sister Margot had died there weeks before, and about 13,000 more prisoners died after liberation despite all the doctors could do. Eisenhower, who had seen the camp at Ohrdruf, wrote to General Marshall that day, “The things I saw beggar description,” and called on journalists and legislators to come and see for themselves. At first the BBC held back Richard Dimbleby’s report from Belsen until the newspapers confirmed it.",
              tr: "11 Nisan’da Amerikan birlikleri, SS kaçarken tutsakların gizli örgütünün denetimi ele geçirdiği Buchenwald’a ulaştı; kampta hâlâ, aralarında 900 kadar çocuğun da bulunduğu yaklaşık 21.000 tutsak vardı. 15 Nisan’da Bergen-Belsen’e giren İngiliz askerleri açlıktan ve tifüsten kırılan 60.000 kadar tutsak ile binlerce gömülmemiş ceset buldu — Anne Frank ve ablası Margot birkaç hafta önce burada ölmüştü; doktorların bütün çabasına rağmen kurtuluştan sonra 13.000 kadar tutsak daha öldü. Ohrdruf’taki kampı görmüş olan Eisenhower aynı gün General Marshall’a “Gördüğüm şeyler tarif edilemez” diye yazdı ve gazetecilerle yasa koyucuları gelip kendi gözleriyle görmeye çağırdı. BBC, Richard Dimbleby’nin Belsen’den gönderdiği haberi önce gazeteler doğrulayana kadar yayınlamadı."
            },
            tags: ["hol", "west"]
          },
          {
            d: "12",
            h: { en: "Roosevelt dies; Truman takes over", tr: "Roosevelt ölüyor, Truman görevi devralıyor" },
            x: {
              en: "Franklin D. Roosevelt died of a cerebral haemorrhage at Warm Springs, Georgia, on the afternoon of 12 April, less than three months into his fourth term. Harry S. Truman, vice-president for only 82 days and barely told of the atomic project, was sworn in that evening at the White House. The next day he told reporters, “Boys, if you ever pray, pray for me now.” From Moscow to London Roosevelt was mourned as one of the architects of victory, while in Berlin Goebbels hailed his death as a turning point.",
              tr: "Franklin D. Roosevelt 12 Nisan öğleden sonra, dördüncü döneminin daha üçüncü ayı dolmadan, Georgia’daki Warm Springs’te beyin kanamasından öldü. Yalnızca 82 gündür başkan yardımcısı olan ve atom projesinden neredeyse hiç haberi olmayan Harry S. Truman aynı akşam Beyaz Saray’da yemin etti. Ertesi gün gazetecilere “Çocuklar, hiç dua ediyorsanız, şimdi benim için dua edin” dedi. Moskova’dan Londra’ya Roosevelt zaferin mimarlarından biri olarak anıldı; Berlin’de ise Goebbels onun ölümünü bir dönüm noktası diye selamladı."
            },
            tags: ["dip", "home"]
          },
          {
            d: "13",
            h: { en: "Vienna falls", tr: "Viyana düşüyor" },
            x: {
              en: "After a week of street fighting the 3rd Ukrainian Front completed the capture of Vienna on 13 April. Austrian resisters had tried to hand over the city intact, but their plan was betrayed and three of its leaders were hanged by the Germans. On 27 April a provisional government under the veteran Social Democrat Karl Renner, backed by Moscow, declared Austria independent of Germany, undoing the Anschluss of 1938.",
              tr: "Bir hafta süren sokak çatışmalarının ardından 3. Ukrayna Cephesi 13 Nisan’da Viyana’nın ele geçirilmesini tamamladı. Avusturyalı direnişçiler şehri sağlam teslim etmeye çalışmış, ama planları ihbar edilmiş ve önderlerinden üçü Almanlar tarafından asılmıştı. 27 Nisan’da, Moskova’nın desteklediği, kıdemli Sosyal Demokrat Karl Renner başkanlığındaki geçici hükümet Avusturya’nın Almanya’dan bağımsızlığını ilan ederek 1938’deki Anschluss’u geçersiz kıldı."
            },
            tags: ["east"]
          },
          {
            d: "16–25",
            h: { en: "The battle for Berlin; meeting on the Elbe", tr: "Berlin muharebesi ve Elbe’de buluşma" },
            x: {
              en: "Before dawn on 16 April Zhukov’s 1st Belorussian Front attacked the Seelow Heights east of Berlin while Konev’s 1st Ukrainian Front crossed the Neisse; in all some two and a half million Soviet and Polish soldiers took part. After costly fighting the two fronts closed their ring around the city on 25 April, and old men and boys of the Volkssturm were thrown into the defence of streets full of civilians sheltering in cellars. The same day, at Strehla and Torgau on the Elbe, American and Soviet patrols met for the first time, cutting Germany in two. The Berlin operation cost the lives of some 80,000 Soviet and Polish soldiers.",
              tr: "16 Nisan şafak sökmeden Jukov’un 1. Beyaz Rusya Cephesi Berlin’in doğusundaki Seelow Tepeleri’ne saldırdı, Konev’in 1. Ukrayna Cephesi de Neisse’yi geçti; harekâta toplam iki buçuk milyon kadar Sovyet ve Polonyalı asker katıldı. Ağır kayıplı çarpışmaların ardından iki cephe 25 Nisan’da şehrin çevresindeki kuşatma çemberini kapattı; Volkssturm’un yaşlıları ve çocukları, bodrumlara sığınmış sivillerle dolu sokakların savunmasına sürüldü. Aynı gün Elbe kıyısında, Strehla ve Torgau’da, Amerikan ve Sovyet devriyeleri ilk kez buluştu ve Almanya ikiye bölündü. Berlin harekâtı 80.000 kadar Sovyet ve Polonyalı askerin canına mal oldu."
            },
            tags: ["east", "west"]
          },
          {
            d: "25",
            h: { en: "The San Francisco conference opens", tr: "San Francisco konferansı açılıyor" },
            x: {
              en: "On 25 April delegates of 46 nations — 50 by the end — met in San Francisco for the United Nations Conference on International Organization, to turn the plans drawn up at Dumbarton Oaks and Yalta into a charter. Türkiye, which had declared war in time to qualify, was represented by a delegation led by Foreign Minister Hasan Saka, who addressed the conference in French. For Ankara, a place in the new organisation offered a measure of security at a moment when relations with Moscow were cooling fast.",
              tr: "25 Nisan’da 46 ülkenin — kapanışta bu sayı 50’ye ulaşacaktı — delegeleri, Dumbarton Oaks’ta ve Yalta’da hazırlanan planları bir antlaşmaya dönüştürmek üzere Birleşmiş Milletler Uluslararası Örgüt Konferansı için San Francisco’da toplandı. Katılım şartını zamanında savaş ilan ederek yerine getiren Türkiye’yi, konferansa Fransızca hitap eden Dışişleri Bakanı Hasan Saka başkanlığındaki bir heyet temsil etti. Ankara için yeni örgütte yer almak, Moskova ile ilişkilerin hızla soğuduğu bir dönemde bir ölçüde güvence demekti."
            },
            tags: ["dip", "tr"]
          },
          {
            d: "28",
            h: { en: "The end of Mussolini", tr: "Mussolini’nin sonu" },
            x: {
              en: "As the Italian resistance rose in the northern cities, Mussolini tried to escape towards the Alps with a German column and was recognised and captured by partisans at Dongo on Lake Como on 27 April. The next day he and his companion Claretta Petacci were shot at Giulino di Mezzegra, and on 29 April their bodies were hung upside down at a petrol station on Piazzale Loreto in Milan — where fifteen partisans had been shot and put on display the year before. That same day German envoys signed the surrender of their forces in Italy at Caserta, to take effect on 2 May.",
              tr: "İtalyan direnişi kuzeydeki şehirlerde ayaklanırken Mussolini bir Alman konvoyuyla Alplere doğru kaçmaya çalıştı; 27 Nisan’da Como Gölü kıyısındaki Dongo’da partizanlarca tanınıp yakalandı. Ertesi gün o ve sevgilisi Claretta Petacci Giulino di Mezzegra’da kurşuna dizildi; 29 Nisan’da cesetleri Milano’da Piazzale Loreto’daki bir benzin istasyonuna baş aşağı asıldı — bir yıl önce on beş partizanın kurşuna dizilip teşhir edildiği yere. Aynı gün Alman temsilciler Caserta’da İtalya’daki kuvvetlerinin 2 Mayıs’ta yürürlüğe girecek teslim belgesini imzaladı."
            },
            tags: ["med"]
          },
          {
            d: "30",
            h: { en: "Hitler’s suicide", tr: "Hitler’in intiharı" },
            x: {
              en: "In the bunker beneath the Reich Chancellery, with Soviet troops a few hundred metres away, Hitler married Eva Braun and dictated a political testament that blamed the Jews to the very end and named Admiral Dönitz as his successor. On the afternoon of 30 April the two killed themselves, and their bodies were burned in the Chancellery garden. That night Soviet soldiers raised a red banner on the Reichstag. On 1 May Goebbels and his wife killed their six children and then themselves, and German radio announced that Hitler had fallen fighting at his post — a lie.",
              tr: "Sovyet askerleri birkaç yüz metre ötedeyken Reich Başbakanlığı’nın altındaki sığınakta Hitler, Eva Braun’la evlendi ve sonuna kadar Yahudileri suçlayan, Amiral Dönitz’i halefi olarak atayan siyasi vasiyetini yazdırdı. 30 Nisan öğleden sonra ikisi intihar etti; cesetleri Başbakanlık bahçesinde yakıldı. O gece Sovyet askerleri Reichstag’a kızıl bir sancak dikti. 1 Mayıs’ta Goebbels ve karısı altı çocuklarını, ardından da kendilerini öldürdü; Alman radyosu ise Hitler’in görev başında savaşarak düştüğünü duyurdu — bu bir yalandı."
            },
            tags: ["east", "home"]
          }
        ]
      },
      {
        m: 5,
        title: { en: "Victory in Europe", tr: "Avrupa’da Zafer" },
        intro: {
          en: "Berlin surrendered on 2 May, and within a week Germany’s unconditional surrender was signed twice, at Reims and at Karlshorst. Crowds filled the streets of London, Paris, New York and Moscow, while the last camps were opened and Prague rose against its occupiers. Yet victory did not bring peace everywhere — in Algeria it began with a massacre at Sétif.",
          tr: "Berlin 2 Mayıs’ta teslim oldu; bir hafta içinde Almanya’nın kayıtsız şartsız teslim belgesi Reims’te ve Karlshorst’ta olmak üzere iki kez imzalandı. Londra, Paris, New York ve Moskova’da sokaklar kalabalıklarla doldu; son kamplar açıldı, Prag işgalcilerine karşı ayaklandı. Ne var ki zafer her yere barış getirmedi — Cezayir’de zaferin ilk günü Sétif’te bir katliamla başladı."
        },
        why: {
          en: "The surrender ended almost six years of war in Europe and the Nazi regime with it; Germany ceased to exist as a sovereign state and passed under Allied rule. The celebrations were real, but so were the ruins, the millions of uprooted people and the first signs of new conflicts, from the colonies to the edge of the Soviet sphere.",
          tr: "Teslim, Avrupa’daki neredeyse altı yıllık savaşı ve onunla birlikte Nazi rejimini sona erdirdi; Almanya egemen bir devlet olmaktan çıkıp Müttefik yönetimine geçti. Kutlamalar gerçekti; ama yıkıntılar, yurdundan edilmiş milyonlarca insan ve sömürgelerden Sovyet nüfuz alanının sınırlarına kadar yeni çatışmaların ilk işaretleri de öyleydi."
        },
        events: [
          {
            d: "2",
            h: { en: "Berlin surrenders", tr: "Berlin teslim oluyor" },
            x: {
              en: "On 2 May General Helmuth Weidling, the last commander of Berlin, surrendered the city to the Red Army and ordered his troops to lay down their arms. Most of the centre lay in ruins and many thousands of civilians had died in the battle; in the weeks that followed tens of thousands of women were raped by Soviet soldiers. The photographer Yevgeny Khaldei restaged the raising of the red banner over the Reichstag, creating the Soviet image of victory. The same day the German surrender in Italy took effect.",
              tr: "2 Mayıs’ta Berlin’in son komutanı General Helmuth Weidling şehri Kızıl Ordu’ya teslim etti ve askerlerine silah bırakmalarını emretti. Şehir merkezinin büyük bölümü yıkıntıya dönmüş, muharebede binlerce sivil ölmüştü; sonraki haftalarda on binlerce kadın Sovyet askerlerinin tecavüzüne uğradı. Fotoğrafçı Yevgeni Haldey, Reichstag’a kızıl sancağın dikilişini yeniden sahneleyerek Sovyet zaferinin simge görüntüsünü yarattı. Aynı gün Alman kuvvetlerinin İtalya’daki teslimi yürürlüğe girdi."
            },
            tags: ["east"]
          },
          {
            d: "3",
            h: { en: "Rangoon retaken", tr: "Rangun geri alınıyor" },
            x: {
              en: "On 3 May troops of the 26th Indian Division, landed from the sea in Operation Dracula, entered Rangoon, which the Japanese had already abandoned. The capital of Burma, lost in March 1942, was back in British hands just as the monsoon broke. The Burma campaign had cost the British Empire and its Indian, African and Burmese soldiers dearly, and Japan’s army in Burma had been all but destroyed by battle, hunger and disease.",
              tr: "3 Mayıs’ta Dracula Harekâtı’yla denizden çıkarılan 26. Hint Tümeni’nin askerleri, Japonların çoktan boşalttığı Rangun’a girdi. Mart 1942’de kaybedilen Birmanya başkenti, muson yağmurları bastırırken yeniden İngilizlerin eline geçti. Birmanya seferi Britanya İmparatorluğu’na ve onun Hintli, Afrikalı ve Birmanyalı askerlerine pahalıya mal olmuştu; Japonların Birmanya’daki ordusu ise çarpışmalar, açlık ve hastalık yüzünden neredeyse yok olmuştu."
            },
            tags: ["asia"]
          },
          {
            d: "5–9",
            h: { en: "The last camps — Mauthausen and Theresienstadt", tr: "Son kamplar — Mauthausen ve Theresienstadt" },
            x: {
              en: "On 5 May American troops reached Mauthausen in Austria, where prisoners had been worked to death in the granite quarry and at least 90,000 people had died in the main camp and its subcamps; among those freed was Simon Wiesenthal, who would spend his life tracking down Nazi criminals. Theresienstadt, the ghetto-camp near Prague that the Nazis had once shown to the Red Cross as a model settlement, was handed to the International Committee of the Red Cross in the first days of May, and Soviet troops arrived on 8–9 May. They found some 30,000 prisoners, thousands of them brought in on death transports in the last weeks, and a typhus epidemic. Some 140,000 people had been deported to Theresienstadt; about 33,000 died there, and most of the 88,000 sent on to the killing centres were murdered.",
              tr: "5 Mayıs’ta Amerikan birlikleri, tutsakların granit ocağında ölümüne çalıştırıldığı ve ana kamp ile yan kamplarında en az 90.000 kişinin öldüğü Avusturya’daki Mauthausen’e ulaştı; kurtulanlar arasında ömrünü Nazi suçlularının izini sürmeye adayacak Simon Wiesenthal da vardı. Nazilerin bir zamanlar Kızılhaç’a örnek bir yerleşim diye gösterdiği, Prag yakınlarındaki getto-kamp Theresienstadt Mayıs’ın ilk günlerinde Uluslararası Kızılhaç Komitesi’ne devredildi; Sovyet birlikleri 8–9 Mayıs’ta geldi. Orada, binlercesi son haftalarda ölüm nakilleriyle getirilmiş 30.000 kadar tutsak ve bir tifüs salgını buldular. Theresienstadt’a yaklaşık 140.000 kişi sürülmüştü; bunların 33.000 kadarı orada öldü, öldürme merkezlerine gönderilen 88.000 kişinin büyük çoğunluğu da katledildi."
            },
            tags: ["hol"]
          },
          {
            d: "5–9",
            h: { en: "The Prague uprising", tr: "Prag ayaklanması" },
            x: {
              en: "On 5 May the people of Prague rose against the German occupiers, seized the radio station and threw up barricades across the city. German troops and SS units struck back hard, and for a time the insurgents were helped by the Russian soldiers of General Vlasov’s division, who had fought for the Germans and now turned against them. The German garrison capitulated on 8 May, and on 9 May the Red Army entered the last European capital to be liberated; in the days that followed Czech crowds and militias took a bloody revenge on German civilians.",
              tr: "5 Mayıs’ta Prag halkı Alman işgalcilere karşı ayaklandı, radyo istasyonunu ele geçirdi ve şehrin dört bir yanına barikatlar kurdu. Alman birlikleri ve SS kuvvetleri sert bir karşılık verdi; bir süre için ayaklanmacılara, Almanların safında savaşmış olan ve şimdi onlara karşı dönen General Vlasov’un tümenindeki Rus askerleri de yardım etti. Alman garnizonu 8 Mayıs’ta teslim oldu ve 9 Mayıs’ta Kızıl Ordu kurtarılan son Avrupa başkentine girdi; sonraki günlerde Çek kalabalıkları ve milisler Alman sivillerden kanlı bir intikam aldı."
            },
            tags: ["east"]
          },
          {
            d: "7–8",
            h: { en: "Unconditional surrender — Reims and Karlshorst", tr: "Kayıtsız şartsız teslim — Reims ve Karlshorst" },
            x: {
              en: "At 2.41 a.m. on 7 May, in a schoolhouse in Reims that served as Eisenhower’s headquarters, General Alfred Jodl signed the unconditional surrender of all German forces, to take effect at 11.01 p.m. on 8 May. Stalin insisted that the surrender also be signed in Berlin before the Soviet high command, so late on 8 May, at Karlshorst, Field Marshal Keitel signed again before Marshal Zhukov and Air Chief Marshal Tedder, Eisenhower’s deputy. By then it was already 9 May in Moscow, which is why Russia and many former Soviet states mark Victory Day a day later than the West.",
              tr: "7 Mayıs saat 02.41’de, Eisenhower’ın karargâhı olarak kullanılan Reims’teki bir okul binasında General Alfred Jodl, tüm Alman kuvvetlerinin 8 Mayıs saat 23.01’de yürürlüğe girecek kayıtsız şartsız teslim belgesini imzaladı. Stalin teslimin Berlin’de Sovyet başkomutanlığı önünde de imzalanmasında ısrar etti; böylece 8 Mayıs gecesi Karlshorst’ta Mareşal Keitel, Mareşal Jukov ile Eisenhower’ın yardımcısı Hava Mareşali Tedder’in önünde belgeyi yeniden imzaladı. O saatte Moskova’da tarih çoktan 9 Mayıs’a dönmüştü; Rusya ve eski Sovyet ülkelerinin çoğunun Zafer Günü’nü Batı’dan bir gün sonra kutlamasının nedeni budur."
            },
            tags: ["dip", "west", "east"]
          },
          {
            d: "8",
            h: { en: "V-E Day", tr: "Avrupa’da Zafer Günü" },
            x: {
              en: "On 8 May, Victory in Europe Day, crowds poured into the streets of London, Paris and New York; Churchill announced the end of the war in Europe on the radio at 3 p.m. and later spoke from a balcony in Whitehall. He told the crowd, “This is your victory.” The crowd roared back, “No — it is yours!” In Moscow the celebrations came the next day, and everywhere many mourned as much as they rejoiced — the war against Japan was not over.",
              tr: "8 Mayıs’ta, Avrupa’da Zafer Günü’nde, Londra, Paris ve New York’ta kalabalıklar sokaklara döküldü; Churchill saat 15.00’te radyodan Avrupa’daki savaşın sona erdiğini duyurdu, ardından Whitehall’da bir balkondan halka seslendi. Halka “Bu sizin zaferiniz” dedi; kalabalık da “Hayır — sizin!” diye gürledi. Moskova’da kutlamalar ertesi gün yapıldı; her yerde pek çok insan sevindiği kadar yas da tuttu — Japonya’ya karşı savaş henüz bitmemişti."
            },
            tags: ["home"]
          },
          {
            d: "8",
            h: { en: "Massacre at Sétif", tr: "Sétif katliamı" },
            x: {
              en: "In Sétif, in French Algeria, a victory parade on 8 May turned into a demonstration for Algerian independence; when police shot a young man carrying the Algerian flag, rioting spread through the region and about 100 Europeans were killed. The French army, air force and navy, along with settler militias, answered with weeks of reprisals around Sétif, Guelma and Kherrata. French officials admitted 1,500 Algerian dead and Algeria’s official figure is 45,000; historians’ estimates mostly range from several thousand to 20,000. The massacres convinced a generation of Algerian nationalists that independence would have to be won by force.",
              tr: "Fransız Cezayiri’ndeki Sétif’te 8 Mayıs’taki zafer yürüyüşü Cezayir’in bağımsızlığı için bir gösteriye dönüştü; polis Cezayir bayrağı taşıyan bir genci vurunca isyan bölgeye yayıldı ve 100 kadar Avrupalı öldürüldü. Fransız ordusu, hava ve deniz kuvvetleri ve yerleşimci milisler Sétif, Guelma ve Kherrata çevresinde haftalarca süren misillemelerle karşılık verdi. Fransız yetkililer 1.500 Cezayirlinin öldüğünü kabul etti, Cezayir’in resmî rakamı ise 45.000’dir; tarihçilerin tahminleri çoğunlukla birkaç bin ile 20.000 arasında değişir. Katliamlar bir kuşak Cezayirli milliyetçiyi bağımsızlığın ancak zorla kazanılabileceğine inandırdı."
            },
            tags: ["med"]
          },
          {
            d: "23",
            h: { en: "The Reich’s last government arrested", tr: "Reich’ın son hükümeti tutuklanıyor" },
            x: {
              en: "For two weeks after the surrender Admiral Dönitz’s rump government went on meeting at Flensburg near the Danish border, until British troops arrested its members on 23 May. The same day Heinrich Himmler, the head of the SS, who had been caught in disguise, killed himself in British custody at Lüneburg. The Third Reich had ceased to exist, and Germany no longer had a government of its own.",
              tr: "Teslimden sonra iki hafta boyunca Amiral Dönitz’in göstermelik hükümeti Danimarka sınırı yakınındaki Flensburg’da toplanmayı sürdürdü; ta ki İngiliz askerleri 23 Mayıs’ta üyelerini tutuklayana kadar. Aynı gün, kılık değiştirmiş hâlde yakalanan SS lideri Heinrich Himmler, Lüneburg’da İngilizlerin gözetimi altındayken intihar etti. Üçüncü Reich artık var olmaktan çıkmıştı; Almanya’nın kendine ait bir hükümeti kalmamıştı."
            },
            tags: ["dip", "west"]
          }
        ]
      },
      {
        m: 6,
        title: { en: "The Charter and the Straits", tr: "BM Şartı ve Boğazlar" },
        intro: {
          en: "While the fighting on Okinawa ground to its end, the victors organised the peace — the four powers took over the government of Germany, and fifty nations signed the Charter of the United Nations in San Francisco. For Türkiye, June brought both a founding seat in the new organisation and Molotov’s demands for Kars, Ardahan and bases on the Straits; at home, four deputies of the ruling party called for democracy.",
          tr: "Okinava’daki çarpışmalar sona yaklaşırken galipler barışı örgütledi — dört büyük devlet Almanya’nın yönetimini üstlendi ve elli ülke San Francisco’da Birleşmiş Milletler Şartı’nı imzaladı. Haziran, Türkiye’ye hem yeni örgütte bir kurucu üyelik koltuğu hem de Molotov’un Kars, Ardahan ve Boğazlarda üs taleplerini getirdi; içeride ise iktidar partisinin dört milletvekili demokrasi çağrısında bulundu."
        },
        why: {
          en: "The Charter bound its members to settle their disputes peacefully and to refrain from the threat or use of force, and it gave a Security Council, in which the great powers held a veto, the task of keeping the peace. For Türkiye the Soviet demands and the Memorandum of the Four were two consequences of the war that shaped the country for decades — one pushed it towards the West, the other opened the road to multi-party politics.",
          tr: "Şart, üyelerini anlaşmazlıklarını barışçı yollarla çözmeye ve kuvvet kullanma tehdidinden ya da kuvvet kullanmaktan kaçınmaya bağladı; barışı koruma görevini de büyük güçlerin veto hakkına sahip olduğu bir Güvenlik Konseyi’ne verdi. Türkiye için Sovyet talepleri ve Dörtlü Takrir, ülkeyi onlarca yıl biçimlendirecek iki savaş sonucuydu — biri onu Batı’ya doğru itti, öteki çok partili hayatın yolunu açtı."
        },
        events: [
          {
            d: "5",
            h: { en: "The Allies take over Germany", tr: "Müttefikler Almanya’nın yönetimini üstleniyor" },
            x: {
              en: "On 5 June Eisenhower, Zhukov, Montgomery and de Lattre de Tassigny met in Berlin and signed a declaration by which the four powers assumed supreme authority over Germany. The country was divided into four occupation zones and Berlin into four sectors, to be run jointly through an Allied Control Council. Germany’s borders were taken to be those of 31 December 1937, pending a peace settlement.",
              tr: "5 Haziran’da Eisenhower, Jukov, Montgomery ve de Lattre de Tassigny Berlin’de bir araya gelip dört devletin Almanya üzerinde en üst yetkiyi üstlendiğini ilan eden bir bildiri imzaladı. Ülke dört işgal bölgesine, Berlin de dört sektöre ayrıldı; bunlar bir Müttefik Denetim Konseyi aracılığıyla ortaklaşa yönetilecekti. Almanya’nın sınırları, bir barış antlaşması yapılana dek 31 Aralık 1937’deki sınırlar olarak kabul edildi."
            },
            tags: ["dip"]
          },
          {
            d: "7",
            h: { en: "Molotov’s demands on Türkiye", tr: "Molotov’un Türkiye’den talepleri" },
            x: {
              en: "On 7 June, when Ambassador Selim Sarper proposed a new treaty of friendship, Molotov named Moscow’s price in their conversation — a revision of the 1921 border in the Soviet favour, meaning the return of Kars and Ardahan, Soviet bases and a joint Soviet–Turkish defence of the Straits, and changes to the Montreux Convention. Sarper rejected the demands on the spot, and Ankara stood by his answer. The episode was the seed of the Turkish Straits crisis of 1946 and of Türkiye’s turn to the West.",
              tr: "7 Haziran’da Büyükelçi Selim Sarper yeni bir dostluk antlaşması önerdiğinde Molotov, görüşmede Moskova’nın bedelini açıkça ortaya koydu — 1921 sınırının Sovyetler lehine değiştirilmesi, yani Kars ve Ardahan’ın geri verilmesi, Boğazlarda Sovyet üsleri ve Boğazların Sovyetler ile Türkiye tarafından ortaklaşa savunulması, ayrıca Montrö Boğazlar Sözleşmesi’nde değişiklik. Sarper talepleri oracıkta reddetti; Ankara da bu cevabın arkasında durdu. Olay, 1946 Türk Boğazları krizinin ve Türkiye’nin Batı’ya yönelişinin tohumu oldu."
            },
            tags: ["tr", "dip"]
          },
          {
            d: "7",
            h: { en: "The Memorandum of the Four", tr: "Dörtlü Takrir" },
            x: {
              en: "The same day four deputies of the ruling Republican People’s Party — Celâl Bayar, Adnan Menderes, Refik Koraltan and Fuat Köprülü — submitted a motion to the party’s parliamentary group calling for the democratic principles of the constitution to be applied in full, with real freedom for political parties and the press. It grew out of the bitter debate over a land reform bill and out of the new world taking shape in San Francisco. The group rejected the motion on 12 June; within months Menderes, Köprülü and Koraltan had been expelled and Bayar had resigned, and in January 1946 the four founded the Democrat Party.",
              tr: "Aynı gün iktidardaki Cumhuriyet Halk Partisi’nin dört milletvekili — Celâl Bayar, Adnan Menderes, Refik Koraltan ve Fuat Köprülü — partinin Meclis Grubu’na, Anayasa’nın demokratik ilkelerinin eksiksiz uygulanmasını, siyasi partilere ve basına gerçek bir özgürlük tanınmasını isteyen bir önerge verdi. Takrir, toprak reformu tasarısı üzerine yapılan sert tartışmalardan ve San Francisco’da biçimlenen yeni dünyadan doğmuştu. Grup önergeyi 12 Haziran’da reddetti; birkaç ay içinde Menderes, Köprülü ve Koraltan partiden ihraç edildi, Bayar istifa etti ve Ocak 1946’da dördü Demokrat Parti’yi kurdu."
            },
            tags: ["tr", "home"]
          },
          {
            d: "11",
            h: { en: "Scientists plead for restraint", tr: "Bilim insanlarından itidal çağrısı" },
            x: {
              en: "On 11 June a group of Manhattan Project scientists in Chicago, led by the physicist James Franck, sent the Secretary of War a report urging that the new weapon first be demonstrated before observers from many nations, in a desert or on a barren island, rather than used without warning against Japanese cities. They warned that surprise use would destroy trust and start an arms race with the Soviet Union. A few days later the project’s scientific advisory panel replied that it saw no acceptable alternative to direct military use, and the report was set aside.",
              tr: "11 Haziran’da Manhattan Projesi’nin Chicago’daki bilim insanlarından bir grup, fizikçi James Franck önderliğinde Savaş Bakanı’na bir rapor gönderdi; raporda yeni silahın Japon şehirlerine habersizce kullanılmak yerine önce birçok ülkeden gözlemcilerin önünde, bir çölde ya da ıssız bir adada gösterilmesi isteniyordu. Bilim insanları habersiz bir kullanımın güveni yok edeceği ve Sovyetler Birliği ile bir silahlanma yarışı başlatacağı uyarısında bulundu. Birkaç gün sonra projenin bilimsel danışma kurulu doğrudan askerî kullanıma kabul edilebilir bir seçenek göremediğini bildirdi ve rapor bir kenara bırakıldı."
            },
            tags: ["sci", "dip"]
          },
          {
            d: "18–21",
            h: { en: "Poland’s fate — the Trial of the Sixteen", tr: "Polonya’nın kaderi — On Altılar Davası" },
            x: {
              en: "In Moscow sixteen leaders of the Polish underground, who had been invited to talks with Soviet officers in March and then arrested, were tried from 18 to 21 June for acting against the Red Army; most were sentenced to prison. At the same time Polish politicians met in Moscow to form a Provisional Government of National Unity, dominated by the Soviet-backed communists but joined by Stanisław Mikołajczyk from London. Britain and the United States recognised it on 5 July, abandoning the government-in-exile in London that had fought on their side since 1939.",
              tr: "Moskova’da, Mart’ta Sovyet subaylarıyla görüşmeye çağrılıp ardından tutuklanan on altı Polonya yeraltı lideri, Kızıl Ordu’ya karşı faaliyet suçlamasıyla 18–21 Haziran’da yargılandı; çoğu hapis cezasına çarptırıldı. Aynı günlerde Polonyalı politikacılar Moskova’da toplanarak Sovyet destekli komünistlerin ağırlıkta olduğu, ama Londra’dan Stanisław Mikołajczyk’in de katıldığı Millî Birlik Geçici Hükümeti’ni kurdu. İngiltere ve ABD bu hükümeti 5 Temmuz’da tanıyarak, 1939’dan beri yanlarında savaşan Londra’daki sürgün hükümetini yüzüstü bıraktı."
            },
            tags: ["dip", "east"]
          },
          {
            d: "21–23",
            h: { en: "Okinawa — the end and the cost", tr: "Okinava — son ve bedel" },
            x: {
              en: "American commanders declared Okinawa secure on 21 June; General Ushijima killed himself in the early hours of 22 or 23 June — accounts differ — and Okinawa remembers 23 June as the day organised fighting ended. More than 12,000 Americans and some 77,000–110,000 Japanese soldiers had died. Worst hit were the islanders, caught between the armies, driven from their shelters and in some places pressed by Japanese soldiers into mass suicide; between 40,000 and 150,000 civilians died, perhaps a quarter of the island’s people. The cost weighed heavily on the plans for invading Japan itself, which Truman had approved on 18 June for November.",
              tr: "Amerikan komutanlar 21 Haziran’da Okinava’nın güvence altına alındığını ilan etti; General Ushijima 22 ya da 23 Haziran’ın ilk saatlerinde — anlatımlar farklıdır — intihar etti ve Okinava 23 Haziran’ı örgütlü çarpışmaların sona erdiği gün olarak anar. 12.000’i aşkın Amerikalı ile 77.000–110.000 kadar Japon askeri ölmüştü. En ağır bedeli ordular arasında kalan, sığınaklarından sürülen ve bazı yerlerde Japon askerlerinin baskısıyla toplu intihara zorlanan ada halkı ödedi; 40.000 ile 150.000 arasında sivil, belki de ada nüfusunun dörtte biri hayatını kaybetti. Bu bedel, Truman’ın 18 Haziran’da Kasım ayı için onayladığı Japonya’yı istila planının üzerine ağır bir gölge düşürdü."
            },
            tags: ["pac"]
          },
          {
            d: "24",
            h: { en: "The Victory Parade in Moscow", tr: "Moskova’da Zafer Geçidi" },
            x: {
              en: "On 24 June, in pouring rain, the Red Army held its Victory Parade on Red Square; Marshal Zhukov took the salute on a white horse and Marshal Rokossovsky commanded. At the climax some 200 captured German standards were flung down at the foot of Lenin’s Mausoleum. Behind the triumph lay a country devastated from its western border to the Volga, with tens of millions of people dead, maimed or homeless.",
              tr: "24 Haziran’da bardaktan boşanırcasına yağan yağmur altında Kızıl Ordu, Kızıl Meydan’da Zafer Geçidi’ni düzenledi; Mareşal Jukov beyaz bir atın üstünde geçit resmini kabul etti, geçide Mareşal Rokossovski komuta etti. Törenin doruk noktasında ele geçirilmiş 200 kadar Alman sancağı Lenin’in Anıt Mezarı’nın önüne fırlatıldı. Zaferin ardında, batı sınırından Volga’ya kadar harap olmuş, on milyonlarca insanı ölmüş, sakat ya da evsiz kalmış bir ülke vardı."
            },
            tags: ["east", "home"]
          },
          {
            d: "26",
            h: { en: "The United Nations Charter is signed", tr: "Birleşmiş Milletler Şartı imzalanıyor" },
            x: {
              en: "On 26 June the delegates of fifty nations signed the Charter of the United Nations in San Francisco; Poland, absent because the Allies could not agree on its government, signed later as the fifty-first founding member. The preamble opens with the resolve of the peoples of the United Nations “…to save succeeding generations from the scourge of war…”. Türkiye’s delegation, led by Hasan Saka, signed as one of the founding members, and the Charter came into force on 24 October 1945, now marked as United Nations Day.",
              tr: "26 Haziran’da elli ülkenin delegeleri San Francisco’da Birleşmiş Milletler Şartı’nı imzaladı; hükümeti konusunda Müttefiklerin anlaşamadığı için konferansta bulunamayan Polonya, Şart’ı daha sonra elli birinci kurucu üye olarak imzaladı. Başlangıç bölümü, Birleşmiş Milletler halklarının “…gelecek kuşakları savaş belasından korumaya…” kararlı olduğunu bildirerek açılır. Hasan Saka başkanlığındaki Türk heyeti Şart’ı kurucu üyelerden biri olarak imzaladı; Şart, bugün Birleşmiş Milletler Günü olarak anılan 24 Ekim 1945’te yürürlüğe girdi."
            },
            tags: ["dip", "tr"]
          }
        ]
      },
      {
        m: 7,
        title: { en: "The Last Summit", tr: "Son Zirve" },
        intro: {
          en: "The Big Three met for the last time, at Potsdam outside Berlin, to settle the fate of Germany and to demand Japan’s surrender. On the eve of the conference the first atomic test took place in the New Mexico desert. In the middle of it British voters replaced Churchill with Clement Attlee, and at sea the cruiser Indianapolis was lost with most of her crew.",
          tr: "Üç Büyükler, Almanya’nın geleceğini belirlemek ve Japonya’dan teslim olmasını istemek için son kez Berlin yakınlarındaki Potsdam’da buluştu. Konferansın arifesinde New Mexico çölünde ilk atom denemesi yapıldı. Konferans sürerken İngiliz seçmenler Churchill’in yerine Clement Attlee’yi getirdi; denizde ise Indianapolis kruvazörü mürettebatının çoğuyla birlikte kayboldu."
        },
        why: {
          en: "Potsdam fixed the occupation of Germany and the westward shift of Poland, and it sent Japan an ultimatum that Tokyo chose to ignore. Trinity changed what war could mean, and the Straits question, raised again by Stalin, showed that Türkiye’s security would be one of the first tests of the postwar order.",
          tr: "Potsdam, Almanya’nın işgalini ve Polonya’nın batıya kaydırılmasını karara bağladı ve Japonya’ya, Tokyo’nun görmezden gelmeyi seçtiği bir ültimatom gönderdi. Trinity savaşın ne anlama gelebileceğini değiştirdi; Stalin’in yeniden gündeme getirdiği Boğazlar meselesi ise Türkiye’nin güvenliğinin savaş sonrası düzenin ilk sınavlarından biri olacağını gösterdi."
        },
        events: [
          {
            d: "1",
            h: { en: "Borneo — Balikpapan and Sandakan", tr: "Borneo — Balikpapan ve Sandakan" },
            x: {
              en: "On 1 July the Australian 7th Division landed at Balikpapan on Borneo to seize its oil installations, in the last large amphibious landing of the Western Allies in the war. The Borneo campaign came too late for the prisoners held at Sandakan, in the north of the island. Of some 2,400 Australian and British prisoners of war there, only six — all of them men who escaped — survived the death marches, starvation and killings of 1945.",
              tr: "1 Temmuz’da Avustralya 7. Tümeni, petrol tesislerini ele geçirmek için Borneo’daki Balikpapan’a çıktı; bu, Batılı Müttefiklerin savaştaki son büyük amfibi çıkarmasıydı. Borneo harekâtı, adanın kuzeyindeki Sandakan’da tutulan esirler için çok geç kalmıştı. Oradaki 2.400 kadar Avustralyalı ve İngiliz savaş esirinden yalnızca altısı 1945’in ölüm yürüyüşlerinden, açlığından ve katliamlarından sağ kurtuldu — hepsi de kaçmayı başaranlardı."
            },
            tags: ["pac"]
          },
          {
            d: "1–4",
            h: { en: "Into the zones", tr: "Bölgelere çekiliş" },
            x: {
              en: "In the first days of July American and British troops withdrew from the parts of Saxony, Thuringia and Mecklenburg they had conquered, handing them to the Red Army as the zonal agreements required, while their own garrisons moved into the western sectors of Berlin. For many Germans in those regions the departure of the Americans meant a new occupation, and for some it meant flight to the west. The division of Germany was taking physical form.",
              tr: "Temmuz’un ilk günlerinde Amerikan ve İngiliz birlikleri, bölge anlaşmalarının gerektirdiği gibi ele geçirdikleri Saksonya, Thüringen ve Mecklenburg topraklarından çekilerek buraları Kızıl Ordu’ya bıraktı; kendi garnizonları ise Berlin’in batı sektörlerine yerleşti. Bu bölgelerdeki pek çok Alman için Amerikalıların gidişi yeni bir işgal, kimileri içinse batıya kaçış demekti. Almanya’nın bölünmesi somut bir biçim alıyordu."
            },
            tags: ["dip", "west"]
          },
          {
            d: "16",
            h: { en: "Trinity", tr: "Trinity" },
            x: {
              en: "At 5.29 a.m. on 16 July scientists and soldiers of the Manhattan Project set off the first atomic explosion in the desert of the Jornada del Muerto, near Alamogordo, New Mexico. The watchers stood in silence as the light lit the mountains; ranchers and families living downwind were never warned, and some of them later suffered from the fallout. Recalling the moment in 1965, J. Robert Oppenheimer quoted the Bhagavad Gita — “Now I am become Death, the destroyer of worlds.” At Potsdam, Truman received the news that evening.",
              tr: "16 Temmuz saat 05.29’da Manhattan Projesi’nin bilim insanları ve askerleri, New Mexico’da Alamogordo yakınlarındaki Jornada del Muerto çölünde ilk atom patlamasını gerçekleştirdi. İzleyenler dağları aydınlatan ışık karşısında sessiz kaldı; rüzgâr yönünde yaşayan çiftçiler ve aileler hiç uyarılmadı, bazıları sonradan radyoaktif serpintiden zarar gördü. 1965’te o anı hatırlayan J. Robert Oppenheimer, Bhagavad Gita’dan bir dizeyi aktardı — “Şimdi Ölüm oldum, dünyaların yok edicisi.” Potsdam’daki Truman haberi o akşam aldı."
            },
            tags: ["sci"]
          },
          {
            d: "17",
            h: { en: "The Potsdam Conference", tr: "Potsdam Konferansı" },
            x: {
              en: "From 17 July to 2 August Truman, Stalin and Churchill — and after 28 July Attlee — met at the Cecilienhof Palace in Potsdam. On 24 July Truman casually told Stalin that the United States had a new weapon of unusual destructive force; Stalin, already informed by his spies, merely said he hoped it would be put to good use against Japan. The conference agreed on the principles of the occupation of Germany, reparations and Poland’s new western border, but the quarrels at the table foreshadowed the Cold War.",
              tr: "17 Temmuz–2 Ağustos tarihleri arasında Truman, Stalin ve Churchill — 28 Temmuz’dan sonra da Attlee — Potsdam’daki Cecilienhof Sarayı’nda toplandı. 24 Temmuz’da Truman, Stalin’e ABD’nin olağanüstü yıkım gücüne sahip yeni bir silahı olduğunu söz arasında söyledi; casuslarından zaten haberdar olan Stalin yalnızca bunun Japonya’ya karşı iyi kullanılmasını umduğunu söylemekle yetindi. Konferans Almanya’nın işgali, savaş tazminatları ve Polonya’nın yeni batı sınırı konularında ilkeler üzerinde anlaştı; ama masadaki çekişmeler Soğuk Savaş’ın habercisiydi."
            },
            tags: ["dip"]
          },
          {
            d: "22–23",
            h: { en: "The Straits on the table at Potsdam", tr: "Potsdam masasında Boğazlar" },
            x: {
              en: "On 22 and 23 July the Soviet delegation pressed for a new regime of the Straits to be settled between the Soviet Union and Türkiye, with Soviet bases on their shores, and Stalin complained that a small state backed by Britain held a great power by the throat. Truman proposed instead that the Straits, like the Danube and the Kiel Canal, be guaranteed as free waterways open to all. The final protocol recorded only that the Montreux Convention should be revised and that each of the three governments would take up the matter directly with Türkiye.",
              tr: "22 ve 23 Temmuz’da Sovyet heyeti, Boğazların yeni rejiminin Sovyetler Birliği ile Türkiye arasında belirlenmesi ve kıyılarında Sovyet üsleri kurulması için bastırdı; Stalin de İngiltere’nin arkasında durduğu küçük bir devletin büyük bir devleti gırtlağından yakaladığından yakındı. Truman ise Boğazların da Tuna ve Kiel Kanalı gibi herkese açık, uluslararası güvenceli serbest su yolları olmasını önerdi. Sonuç protokolüne yalnızca Montrö Boğazlar Sözleşmesi’nin gözden geçirilmesi gerektiği ve üç hükümetin her birinin konuyu doğrudan Türkiye ile görüşeceği yazıldı."
            },
            tags: ["tr", "dip"]
          },
          {
            d: "26",
            h: { en: "The Potsdam Declaration", tr: "Potsdam Bildirisi" },
            x: {
              en: "On 26 July the United States, Britain and China called on the Japanese government to proclaim the unconditional surrender of all its armed forces; the declaration promised that the Japanese would not be enslaved as a race or destroyed as a nation, but warned that the alternative was “…prompt and utter destruction.” It said nothing about the emperor and nothing about the atomic bomb. On 28 July Prime Minister Suzuki told the press that his government would take no notice of it — the word he used, mokusatsu, can mean to ignore or to treat with silent contempt — and the Allies took this as a rejection.",
              tr: "26 Temmuz’da ABD, İngiltere ve Çin, Japon hükümetinden tüm silahlı kuvvetlerinin kayıtsız şartsız teslimini ilan etmesini istedi; bildiri Japonların bir ırk olarak köleleştirilmeyeceğini ya da bir millet olarak yok edilmeyeceğini vaat ediyor, ama aksi hâlde “…derhal ve topyekûn yıkım” geleceği uyarısında bulunuyordu. Bildiride ne imparatordan ne de atom bombasından söz ediliyordu. 28 Temmuz’da Başbakan Suzuki basına hükümetinin bildiriyi dikkate almayacağını söyledi — kullandığı mokusatsu sözcüğü görmezden gelmek ya da sessiz bir küçümsemeyle karşılamak anlamına gelebilir — ve Müttefikler bunu ret olarak algıladı."
            },
            tags: ["dip", "pac"]
          },
          {
            d: "26",
            h: { en: "Churchill out, Attlee in", tr: "Churchill gidiyor, Attlee geliyor" },
            x: {
              en: "Britain had voted on 5 July, but the count waited three weeks for the ballots of servicemen overseas. When the results came in on 26 July, Labour had won a landslide of 393 seats on promises of full employment, a national health service and social security, and Churchill, the war leader, resigned that evening. Clement Attlee returned to Potsdam as prime minister on 28 July, with Ernest Bevin as foreign secretary.",
              tr: "İngiltere 5 Temmuz’da sandık başına gitmişti; ama sayım, denizaşırı ülkelerdeki askerlerin oyları için üç hafta bekledi. Sonuçlar 26 Temmuz’da açıklandığında İşçi Partisi tam istihdam, ulusal sağlık hizmeti ve sosyal güvenlik vaatleriyle 393 sandalyelik ezici bir zafer kazanmıştı; savaş lideri Churchill aynı akşam istifa etti. Clement Attlee 28 Temmuz’da, Dışişleri Bakanı Ernest Bevin’le birlikte, başbakan olarak Potsdam’a döndü."
            },
            tags: ["home", "dip"]
          },
          {
            d: "30",
            h: { en: "The loss of the Indianapolis", tr: "Indianapolis’in kaybı" },
            x: {
              en: "Shortly after midnight on 30 July the heavy cruiser USS Indianapolis, which days earlier had delivered parts of the first atomic bomb to the island of Tinian, was torpedoed by the Japanese submarine I-58 in the Philippine Sea and sank in about twelve minutes. Of her 1,195 men some 300 went down with the ship; the rest spent four days in the water, suffering from exposure, thirst and shark attacks, before a patrol plane spotted them by chance. Only 316 survived.",
              tr: "30 Temmuz gece yarısından kısa süre sonra, birkaç gün önce Tinian Adası’na ilk atom bombasının parçalarını teslim etmiş olan ağır kruvazör USS Indianapolis, Filipin Denizi’nde Japon denizaltısı I-58’in torpidolarıyla vuruldu ve on iki dakika kadar içinde battı. 1.195 kişilik mürettebatından 300 kadarı gemiyle birlikte sulara gömüldü; geri kalanlar soğuktan, susuzluktan ve köpek balığı saldırılarından kırılarak dört gün denizde kaldıktan sonra bir devriye uçağınca tesadüfen görüldü. Yalnızca 316 kişi kurtuldu."
            },
            tags: ["sea", "pac"]
          }
        ]
      },
      {
        m: 8,
        title: { en: "Black Rain", tr: "Kara Yağmur" },
        intro: {
          en: "In the first half of August the war in the Pacific came to its end. American B-29s dropped atomic bombs on Hiroshima and Nagasaki, the Soviet Union declared war and overran Manchuria, and on 15 August Emperor Hirohito told his people over the radio that Japan would accept the Allied terms. Across Asia the retreat of Japanese power opened the way to new struggles for independence.",
          tr: "Ağustos’un ilk yarısında Pasifik’teki savaş sona erdi. Amerikan B-29’ları Hiroşima’ya ve Nagazaki’ye atom bombası attı, Sovyetler Birliği savaş ilan edip Mançurya’yı çiğnedi ve 15 Ağustos’ta İmparator Hirohito radyodan halkına Japonya’nın Müttefik şartlarını kabul edeceğini bildirdi. Japon gücünün Asya’dan çekilmesi yeni bağımsızlık mücadelelerinin önünü açtı."
        },
        why: {
          en: "Hiroshima and Nagasaki remain the only cities ever struck by nuclear weapons, and the suffering of their people has shaped every argument about such weapons since. Historians still debate how much the bombs, and how much the Soviet entry into the war, weighed in Japan’s decision to surrender; what is certain is that together they ended a war that had begun in China in 1937.",
          tr: "Hiroşima ve Nagazaki, nükleer silahla vurulmuş dünyadaki tek şehirler olarak kalıyor ve halklarının çektiği acılar o günden beri bu silahlar üzerine yapılan her tartışmayı biçimlendirdi. Japonya’nın teslim kararında bombaların ve Sovyetlerin savaşa girmesinin ne ölçüde etkili olduğunu tarihçiler hâlâ tartışıyor; kesin olan, ikisinin birlikte 1937’de Çin’de başlamış bir savaşı sona erdirdiğidir."
        },
        events: [
          {
            d: "2",
            h: { en: "The Potsdam Agreement", tr: "Potsdam Anlaşması" },
            x: {
              en: "The conference closed on 2 August with agreements that shaped postwar Europe. Germany was to be disarmed, denazified and democratised, and each occupying power would take reparations mainly from its own zone; the German lands east of the Oder and the western Neisse were placed under Polish administration pending a peace treaty, and northern East Prussia with Königsberg went to the Soviet Union. The Allies also accepted the transfer of the German populations of Poland, Czechoslovakia and Hungary, to be carried out in an “orderly and humane” manner — by then millions had already been driven out, often brutally, and millions more would follow.",
              tr: "Konferans 2 Ağustos’ta savaş sonrası Avrupa’yı biçimlendiren anlaşmalarla kapandı. Almanya silahsızlandırılacak, Nazilikten arındırılacak ve demokratikleştirilecekti; her işgal devleti tazminatını esas olarak kendi bölgesinden alacaktı; Oder ve Batı Neisse’nin doğusundaki Alman toprakları bir barış antlaşmasına kadar Polonya yönetimine bırakıldı, Königsberg ile birlikte Doğu Prusya’nın kuzeyi de Sovyetler Birliği’ne geçti. Müttefikler ayrıca Polonya, Çekoslovakya ve Macaristan’daki Alman nüfusunun “düzenli ve insancıl” bir biçimde nakledilmesini kabul etti — oysa o zamana dek milyonlarca insan çoğu kez acımasızca yurdundan sürülmüştü ve milyonlarcası daha sürülecekti."
            },
            tags: ["dip"]
          },
          {
            d: "6",
            h: { en: "Hiroshima", tr: "Hiroşima" },
            x: {
              en: "At 8.15 a.m. on 6 August an American B-29, the Enola Gay, dropped an atomic bomb on Hiroshima, a city of some 350,000 people, among them soldiers, schoolchildren mobilised for war work and thousands of Korean labourers. In a moment most of the city was destroyed; fires consumed what remained, and later that day a black, oily rain fell on the survivors. Between about 90,000 and 166,000 people had died by the end of 1945, many of them in the weeks that followed, of burns and radiation sickness. The survivors, the hibakusha, carried the injuries, the grief and often the stigma for the rest of their lives.",
              tr: "6 Ağustos saat 08.15’te Enola Gay adlı bir Amerikan B-29’u, aralarında askerlerin, savaş işlerine seferber edilmiş okul çocuklarının ve binlerce Koreli işçinin de bulunduğu 350.000 kadar nüfuslu Hiroşima’ya bir atom bombası attı. Bir anda şehrin büyük kısmı yok oldu; geri kalanını yangınlar yuttu ve aynı gün hayatta kalanların üzerine kara, yağlı bir yağmur yağdı. 1945’in sonuna kadar yaklaşık 90.000 ile 166.000 arasında insan öldü; pek çoğu sonraki haftalarda yanıklardan ve radyasyon hastalığından hayatını kaybetti. Hibakuşa denen hayatta kalanlar yaraları, yası ve çoğu zaman damgalanmayı ömürleri boyunca taşıdı."
            },
            tags: ["pac", "air"]
          },
          {
            d: "8–9",
            h: { en: "The Soviet Union attacks Manchuria", tr: "Sovyetler Birliği Mançurya’ya saldırıyor" },
            x: {
              en: "On the evening of 8 August Moscow declared war on Japan — exactly three months after Germany’s surrender, as Stalin had promised at Yalta — and in the first hours of 9 August more than 1.5 million Soviet troops invaded Manchuria from three sides. The Kwantung Army, stripped of its best units, collapsed within days, and Soviet forces went on into northern Korea, southern Sakhalin and the Kuril Islands. For Japanese settlers in Manchuria the flight south became a catastrophe of hunger, violence and suicide, and more than half a million Japanese soldiers were taken to labour camps in the Soviet Union, where tens of thousands died.",
              tr: "8 Ağustos akşamı Moskova Japonya’ya savaş ilan etti — Stalin’in Yalta’da söz verdiği gibi, Almanya’nın tesliminden tam üç ay sonra — ve 9 Ağustos’un ilk saatlerinde 1,5 milyonu aşkın Sovyet askeri Mançurya’ya üç yönden girdi. En iyi birliklerinden yoksun bırakılmış Kwantung Ordusu günler içinde çöktü; Sovyet kuvvetleri Kuzey Kore’ye, Güney Sahalin’e ve Kuril Adaları’na doğru ilerlemeyi sürdürdü. Mançurya’daki Japon yerleşimciler için güneye kaçış açlık, şiddet ve intiharlarla dolu bir felakete dönüştü; yarım milyonu aşkın Japon askeri Sovyetler Birliği’ndeki çalışma kamplarına götürüldü ve on binlercesi orada öldü."
            },
            tags: ["asia", "dip"]
          },
          {
            d: "9",
            h: { en: "Nagasaki", tr: "Nagazaki" },
            x: {
              en: "At 11.02 a.m. on 9 August a second atomic bomb fell on Nagasaki; the B-29 Bockscar had turned there because clouds and smoke hid its first target, Kokura. The bomb exploded over the Urakami valley, the heart of Japan’s Catholic community, and destroyed the Urakami Cathedral; the hills around the harbour shielded part of the city. Between about 60,000 and 80,000 people had died by the end of 1945. Among the survivors were some who had lived through Hiroshima three days before — among them the engineer Tsutomu Yamaguchi, who had been there on business and returned home to Nagasaki; he lived until 2010.",
              tr: "9 Ağustos saat 11.02’de ikinci atom bombası Nagazaki’ye düştü; asıl hedefi Kokura’yı bulutlar ve duman örttüğü için Bockscar adlı B-29 rotasını buraya çevirmişti. Bomba, Japonya’daki Katolik topluluğunun kalbi olan Urakami vadisinin üzerinde patladı ve Urakami Katedrali’ni yıktı; limanı çevreleyen tepeler şehrin bir kısmını korudu. 1945’in sonuna kadar yaklaşık 60.000 ile 80.000 arasında insan öldü. Hayatta kalanlar arasında üç gün önce Hiroşima’dan da sağ çıkmış olanlar vardı — iş için gittiği Hiroşima’dan evine, Nagazaki’ye dönen mühendis Tsutomu Yamaguchi bunlardan biriydi ve 2010’a kadar yaşadı."
            },
            tags: ["pac", "air"]
          },
          {
            d: "10–14",
            h: { en: "The emperor’s decision", tr: "İmparatorun kararı" },
            x: {
              en: "In the night of 9–10 August the Supreme War Council, split three to three, asked Emperor Hirohito to decide, and he chose to accept the Potsdam terms on the single condition that the imperial institution be preserved. The Allied reply of 11 August said only that the emperor’s authority would be subject to the Supreme Commander of the Allied Powers and that Japan’s final form of government would rest on the freely expressed will of its people. On 14 August the emperor ruled again for acceptance and recorded a rescript to be broadcast the next day; that night a group of young army officers seized part of the palace in a failed attempt to stop the surrender.",
              tr: "9–10 Ağustos gecesi üçe üç bölünen Yüksek Savaş Konseyi kararı İmparator Hirohito’ya bıraktı; imparator, imparatorluk kurumunun korunması tek şartıyla Potsdam koşullarını kabul etmeyi seçti. Müttefiklerin 11 Ağustos’taki cevabında yalnızca imparatorun yetkisinin Müttefik Devletler Başkomutanı’na tabi olacağı ve Japonya’nın nihai yönetim biçiminin halkın özgürce ifade edilen iradesine dayanacağı belirtiliyordu. 14 Ağustos’ta imparator yeniden kabul yönünde karar verdi ve ertesi gün yayınlanacak fermanı kaydetti; o gece bir grup genç subay teslimi engellemek için sarayın bir bölümünü ele geçirdi, ama girişimleri başarısız oldu."
            },
            tags: ["pac", "dip"]
          },
          {
            d: "15",
            h: { en: "The emperor’s voice", tr: "İmparatorun sesi" },
            x: {
              en: "At noon on 15 August the Japanese people heard their emperor’s voice for the first time, in a recorded radio address in formal court language that many could barely follow. He never used the word surrender, but told his subjects that Japan would accept the Allied terms and spoke of paving the way for peace “…by enduring the unendurable and suffering what is insufferable.” War Minister Anami had killed himself that morning; in Korea, 15 August became the day of liberation after 35 years of Japanese rule, and in Britain it was celebrated as V-J Day.",
              tr: "15 Ağustos öğle vakti Japon halkı imparatorunun sesini ilk kez duydu; önceden kaydedilmiş bu radyo konuşması, pek çoğunun zor anlayabildiği ağdalı bir saray diliyle yapılmıştı. İmparator teslim sözcüğünü hiç kullanmadı; ama tebaasına Japonya’nın Müttefik şartlarını kabul edeceğini söyledi ve barışın yolunu “…dayanılmaza dayanarak ve çekilmezi çekerek…” açmaktan söz etti. Savaş Bakanı Anami o sabah intihar etmişti; Kore’de 15 Ağustos, 35 yıllık Japon yönetiminin ardından kurtuluş günü oldu, İngiltere’de ise Japonya’ya Karşı Zafer Günü olarak kutlandı."
            },
            tags: ["pac", "home"]
          },
          {
            d: "17",
            h: { en: "Indonesia proclaims independence", tr: "Endonezya bağımsızlığını ilan ediyor" },
            x: {
              en: "Two days after the emperor’s broadcast Sukarno and Mohammad Hatta proclaimed the independence of Indonesia in Jakarta, in the vacuum between the departing Japanese and the returning Dutch. The Japanese occupation had brought forced labour and famine to the islands, but it had also broken the spell of European rule. The Netherlands tried to restore its colony by force, and only after four years of war and negotiation, in December 1949, did it transfer sovereignty.",
              tr: "İmparatorun radyo konuşmasından iki gün sonra Sukarno ve Muhammed Hatta, çekilen Japonlarla geri dönmeye hazırlanan Hollandalılar arasındaki boşlukta, Cakarta’da Endonezya’nın bağımsızlığını ilan etti. Japon işgali adalara zorla çalıştırma ve kıtlık getirmişti, ama Avrupa egemenliğinin büyüsünü de bozmuştu. Hollanda sömürgesini zorla geri almaya çalıştı; ancak dört yıl süren savaş ve müzakerelerden sonra, Aralık 1949’da egemenliği devretti."
            },
            tags: ["pac", "dip"]
          },
          {
            d: "28–30",
            h: { en: "The occupation of Japan begins", tr: "Japonya’nın işgali başlıyor" },
            x: {
              en: "On 28 August an advance party of American troops landed at Atsugi airfield near Tokyo, and on 30 August General MacArthur arrived to take charge as Supreme Commander for the Allied Powers. Across Asia the prison camps were opening — of some 140,000 Western prisoners of war held by Japan, more than a quarter had died, and far more Asian forced labourers had perished on projects such as the Burma–Thailand railway. In China, Mao Zedong flew to Chongqing on 28 August for talks with Chiang Kai-shek, but the two sides were already racing each other to take over from the Japanese.",
              tr: "28 Ağustos’ta Amerikan birliklerinin öncü kolu Tokyo yakınlarındaki Atsugi havaalanına indi; 30 Ağustos’ta General MacArthur, Müttefik Devletler Başkomutanı olarak yönetimi devralmak üzere geldi. Asya’nın dört bir yanında esir kampları açılıyordu — Japonya’nın elindeki 140.000 kadar Batılı savaş esirinin dörtte birinden fazlası ölmüştü; Birmanya–Tayland demiryolu gibi projelerde çalıştırılan Asyalı zorunlu işçilerin kayıpları ise çok daha büyüktü. Çin’de Mao Zedong 28 Ağustos’ta Çan Kay-şek’le görüşmek üzere Chongqing’e uçtu; ama iki taraf şimdiden Japonların yerini almak için yarışıyordu."
            },
            tags: ["pac", "asia", "dip"]
          }
        ]
      },
      {
        m: 9,
        title: { en: "The Guns Fall Silent", tr: "Silahlar Susuyor" },
        intro: {
          en: "On 2 September Japan signed the instrument of surrender aboard the USS Missouri in Tokyo Bay, and the Second World War was over. The same day Ho Chi Minh declared Vietnam’s independence in Hanoi; in the weeks that followed Japanese forces surrendered across Asia while Korea found itself divided. In Europe the first trials of the war’s criminals began.",
          tr: "2 Eylül’de Japonya, Tokyo Körfezi’ndeki USS Missouri zırhlısında teslim belgesini imzaladı ve İkinci Dünya Savaşı sona erdi. Aynı gün Ho Chi Minh Hanoi’de Vietnam’ın bağımsızlığını ilan etti; sonraki haftalarda Asya’nın dört bir yanında Japon kuvvetleri teslim olurken Kore kendini bölünmüş buldu. Avrupa’da savaş suçlularına yönelik ilk davalar başladı."
        },
        why: {
          en: "The war ended six years and a day after Germany invaded Poland, and eight years after Japan’s full-scale war in China began, having killed some 70–85 million people. The peace it left behind was already dividing into East and West, and the end of empire was beginning in Asia — the world of the Cold War and of decolonisation was born in these weeks.",
          tr: "Savaş, Almanya’nın Polonya’yı işgalinden altı yıl ve bir gün, Japonya’nın Çin’deki topyekûn savaşının başlamasından sekiz yıl sonra, 70–85 milyon kadar insanın canına mal olarak sona erdi. Geride bıraktığı barış şimdiden Doğu ve Batı diye bölünüyor, Asya’da ise imparatorlukların sonu başlıyordu — Soğuk Savaş’ın ve sömürgecilikten kurtuluşun dünyası bu haftalarda doğdu."
        },
        events: [
          {
            d: "2",
            h: { en: "Surrender on the Missouri", tr: "Missouri zırhlısında teslim" },
            x: {
              en: "On the morning of 2 September, on the deck of the battleship Missouri in Tokyo Bay, Foreign Minister Shigemitsu Mamoru signed the instrument of surrender for the Japanese government and General Umezu Yoshijirō for the Imperial General Headquarters. General MacArthur signed for the Allied Powers, with Generals Wainwright and Percival, just freed from captivity, standing behind him; representatives of the United States, China, Britain, the Soviet Union, Australia, Canada, France, the Netherlands and New Zealand followed. MacArthur spoke of his hope that “…a better world shall emerge out of the blood and carnage of the past…” and after some twenty minutes declared, “These proceedings are closed.” As the ceremony ended, several hundred carrier aircraft and B-29s flew over the fleet.",
              tr: "2 Eylül sabahı Tokyo Körfezi’ndeki Missouri zırhlısının güvertesinde Dışişleri Bakanı Shigemitsu Mamoru Japon hükümeti adına, General Umezu Yoshijirō da İmparatorluk Genel Karargâhı adına teslim belgesini imzaladı. General MacArthur, arkasında esaretten yeni kurtulmuş Generaller Wainwright ve Percival dururken Müttefik Devletler adına imzaladı; ardından ABD, Çin, İngiltere, Sovyetler Birliği, Avustralya, Kanada, Fransa, Hollanda ve Yeni Zelanda temsilcileri imza attı. MacArthur, “…geçmişin kanından ve kıyımından daha iyi bir dünya doğacak…” umudunu dile getirdi ve yirmi dakika kadar sonra “Bu tören sona ermiştir” dedi. Tören biterken uçak gemilerinden kalkan yüzlerce uçak ve B-29 filonun üzerinden geçti."
            },
            tags: ["pac", "dip"]
          },
          {
            d: "2",
            h: { en: "The reckoning", tr: "Bilanço" },
            x: {
              en: "The war that ended on the Missouri had lasted six years and a day since the German invasion of Poland — and in China, eight years. It had killed an estimated 70–85 million people, most of them civilians, among them some six million Jews murdered in the Holocaust, and it left tens of millions homeless, uprooted or in captivity. Europe and East Asia lay in ruins from Normandy to Stalingrad and from Manila to Tokyo, while the United States and the Soviet Union emerged as the two great powers of a new age.",
              tr: "Missouri’de sona eren savaş, Almanya’nın Polonya’yı işgalinden bu yana altı yıl ve bir gün — Çin’de ise sekiz yıl — sürmüştü. Çoğu sivil olmak üzere tahminen 70–85 milyon insanın, bu arada Holokost’ta katledilen altı milyon kadar Yahudinin ölümüne yol açmış; on milyonlarca insanı evsiz, yurtsuz ya da esir bırakmıştı. Avrupa ve Doğu Asya, Normandiya’dan Stalingrad’a, Manila’dan Tokyo’ya yıkıntılar içindeydi; ABD ve Sovyetler Birliği ise yeni bir çağın iki büyük gücü olarak sivrilmişti."
            },
            tags: ["dip", "home"]
          },
          {
            d: "2",
            h: { en: "Vietnam declares independence", tr: "Vietnam bağımsızlığını ilan ediyor" },
            x: {
              en: "In Ba Đình Square in Hanoi, before a vast crowd, Ho Chi Minh read the declaration of independence of the Democratic Republic of Vietnam, which opened with words borrowed from the American Declaration of Independence — “All men are created equal.” Japan had overthrown the French colonial administration in March, a famine in the north had killed perhaps one to two million people, and in August the Viet Minh had taken power as Emperor Bảo Đại abdicated. Within weeks British troops helped French forces return to Saigon, and the first shots of thirty years of war were fired.",
              tr: "Hanoi’deki Ba Đình Meydanı’nda büyük bir kalabalığın önünde Ho Chi Minh, Vietnam Demokratik Cumhuriyeti’nin bağımsızlık bildirgesini okudu; bildirge Amerikan Bağımsızlık Bildirgesi’nden alınmış sözlerle açılıyordu — “Bütün insanlar eşit yaratılmıştır.” Japonya Mart’ta Fransız sömürge yönetimini devirmiş, kuzeydeki kıtlık belki bir ila iki milyon insanın ölümüne yol açmıştı; Ağustos’ta İmparator Bảo Đại tahttan çekilirken Viet Minh iktidarı almıştı. Birkaç hafta içinde İngiliz birlikleri Fransız kuvvetlerinin Saygon’a dönmesine yardım etti ve otuz yıl sürecek savaşın ilk kurşunları atıldı."
            },
            tags: ["asia", "dip"]
          },
          {
            d: "5",
            h: { en: "A cipher clerk defects in Ottawa", tr: "Ottawa’da bir şifre memuru iltica ediyor" },
            x: {
              en: "On 5 September Igor Gouzenko, a cipher clerk at the Soviet embassy in Ottawa, walked out with more than a hundred secret documents and asked Canada for protection. They exposed Soviet spy networks in Canada, the United States and Britain, including agents who had passed on information about the atomic project. The affair, made public in 1946, is often seen as one of the first sparks of the Cold War.",
              tr: "5 Eylül’de Sovyetlerin Ottawa Büyükelçiliği’nde şifre memuru olan İgor Guzenko yüzü aşkın gizli belgeyle elçilikten çıkıp Kanada’dan koruma istedi. Belgeler Kanada, ABD ve İngiltere’deki Sovyet casus şebekelerini, bu arada atom projesi hakkında bilgi sızdıran ajanları ortaya çıkardı. 1946’da kamuoyuna açıklanan olay, çoğu zaman Soğuk Savaş’ın ilk kıvılcımlarından biri sayılır."
            },
            tags: ["dip"]
          },
          {
            d: "8–9",
            h: { en: "Korea divided", tr: "Kore bölünüyor" },
            x: {
              en: "On 8 September American troops landed at Incheon, and on 9 September the Japanese governor-general in Seoul surrendered southern Korea to them; Soviet forces had already occupied the north down to the 38th parallel, a line American officers had proposed in haste in August. Koreans who had celebrated liberation on 15 August found their country under two foreign occupations, and the American military government at first even kept Japanese officials in their posts. The temporary line hardened into the border between two Korean states in 1948.",
              tr: "8 Eylül’de Amerikan birlikleri İnçon’a çıktı ve 9 Eylül’de Seul’deki Japon genel valisi Kore’nin güneyini onlara teslim etti; Sovyet kuvvetleri ise Amerikalı subayların Ağustos’ta aceleyle önerdiği 38. paralele kadar kuzeyi çoktan işgal etmişti. 15 Ağustos’ta kurtuluşu kutlayan Koreliler ülkelerini iki yabancı işgal altında buldu; Amerikan askerî yönetimi başlangıçta Japon yetkilileri görevlerinde bile tuttu. Geçici hat 1948’de iki Kore devleti arasındaki sınıra dönüştü."
            },
            tags: ["asia", "dip"]
          },
          {
            d: "9",
            h: { en: "Surrender in Nanjing", tr: "Nankin’de teslim" },
            x: {
              en: "On 9 September General Okamura Yasuji signed the surrender of more than a million Japanese troops in China to General He Yingqin in Nanjing, the city where Japanese troops had carried out the massacre of 1937. China had fought Japan longer than any other nation, at a cost of some 15–20 million dead and tens of millions of refugees. Even as the ceremony took place, Nationalist and Communist forces were competing to take over the territory and weapons the Japanese left behind, and the talks in Chongqing could not hide the approach of civil war.",
              tr: "9 Eylül’de General Okamura Yasuji, Japon askerlerinin 1937’de katliam yaptığı Nankin’de, Çin’deki bir milyonu aşkın Japon askerinin teslim belgesini General He Yingqin’e imzaladı. Çin, Japonya’ya karşı her ülkeden daha uzun süre savaşmış, bunun bedelini 15–20 milyon ölü ve on milyonlarca mülteciyle ödemişti. Tören sürerken bile Milliyetçi ve Komünist kuvvetler Japonların geride bıraktığı toprakları ve silahları ele geçirmek için yarışıyordu; Chongqing’deki görüşmeler yaklaşan iç savaşı gizleyemiyordu."
            },
            tags: ["asia"]
          },
          {
            d: "12",
            h: { en: "Surrender in Singapore", tr: "Singapur’da teslim" },
            x: {
              en: "On 12 September Admiral Lord Mountbatten, Supreme Allied Commander South East Asia, accepted the surrender of the Japanese forces in the region at the Municipal Building in Singapore, the city whose fall in February 1942 had shaken the British Empire. Former prisoners watched as the Japanese commanders signed. Britain returned to Malaya and Burma, but the old colonial order could not be restored as before — Burma was independent by 1948 and Malaya by 1957.",
              tr: "12 Eylül’de Güneydoğu Asya Müttefik Başkomutanı Amiral Lord Mountbatten, Şubat 1942’deki düşüşü Britanya İmparatorluğu’nu sarsan Singapur’da, Belediye Binası’nda bölgedeki Japon kuvvetlerinin teslimini kabul etti. Eski savaş esirleri Japon komutanların imza atışını izledi. İngiltere Malaya’ya ve Birmanya’ya geri döndü; ama eski sömürge düzeni artık eskisi gibi kurulamazdı — Birmanya 1948’de, Malaya 1957’de bağımsız oldu."
            },
            tags: ["asia"]
          },
          {
            d: "17",
            h: { en: "The Belsen trial opens", tr: "Belsen davası başlıyor" },
            x: {
              en: "On 17 September a British military court at Lüneburg opened the trial of Josef Kramer, the last commandant of Bergen-Belsen, and 44 other members of the camp staff and prisoner functionaries — the first major war-crimes trial concerning the Nazi camps. Survivors testified to what had been done at Belsen and, before it, at Auschwitz, where several of the accused had served. In November eleven defendants were sentenced to death, and the trials that followed, above all at Nuremberg, set out to bring the crimes of the war before the law.",
              tr: "17 Eylül’de Lüneburg’daki bir İngiliz askerî mahkemesi, Bergen-Belsen’in son komutanı Josef Kramer ile kamp personelinden ve tutsak görevlilerden 44 kişinin daha yargılandığı davayı açtı — bu, Nazi kamplarına ilişkin ilk büyük savaş suçları davasıydı. Hayatta kalanlar Belsen’de ve ondan önce, sanıkların birkaçının görev yaptığı Auschwitz’te yapılanları anlattı. Kasımda sanıklardan on biri ölüm cezasına çarptırıldı; başta Nürnberg olmak üzere ardından gelen davalar, savaşın suçlarını hukukun önüne getirmeyi amaçladı."
            },
            tags: ["hol", "dip"]
          }
        ]
      }
    ]
  });
})();
