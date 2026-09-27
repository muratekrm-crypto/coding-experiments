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
      tr: "1945’te savaş bütün cephelerde sona erdi ve bedelinin gerçek boyutu gün yüzüne çıktı. Kızıl Ordu ile Batılı Müttefikler Almanya’yı doğudan ve batıdan ezdi, kampların açılması Holokost’u dünyanın gözleri önüne serdi ve Reich mayısta teslim oldu. Büyük Okyanus’ta Iwo Jima ve Okinava, Japon şehirlerinin yakılması, Hiroşima ile Nagazaki’ye atılan atom bombaları ve Sovyetlerin Mançurya’ya saldırısı Japonya’yı ağustos ve eylülde teslim olmaya zorladı. Galipler yıkıntıların arasından Birleşmiş Milletler’i kurdu — ve Polonya’dan Türk Boğazları’na kadar barışın paylaşımı üzerine çekişmeye başladı."
    },
    months: [
      {
        m: 1,
        title: { en: "From the Vistula to the Oder", tr: "Vistül’den Oder’e" },
        intro: {
          en: "The Red Army’s winter offensive tore through the German front in Poland and carried Soviet troops to the Oder, about 70 kilometres from Berlin. As the SS drove camp prisoners west on death marches, Soviet soldiers reached Auschwitz on 27 January. In the west the last German offensive burned out, and in the Philippines American troops landed on Luzon.",
          tr: "Kızıl Ordu’nun kış taarruzu Polonya’daki Alman cephesini yarıp geçti ve Sovyet birliklerini Berlin’e 70 kilometre kadar uzaklıktaki Oder’e taşıdı. SS kamp tutsaklarını ölüm yürüyüşleriyle batıya sürerken Sovyet askerleri 27 Ocak’ta Auschwitz’e ulaştı. Batıda son Alman taarruzu sönüp gitti; Filipinler’de ise Amerikan birlikleri Luzon’a çıktı."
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
              tr: "Yılbaşı sabahı şafakla birlikte bine yakın Alman uçağı, Bodenplatte Harekâtı’nda Belçika, Hollanda ve Fransa’daki Müttefik hava alanlarına saldırdı. Yerdeki yüzlerce Müttefik uçağını imha ettiler ya da hasara uğrattılar; ama Almanya’nın yerini dolduramayacağı 300 kadar uçak ve 200’ü aşkın pilot kaybettiler — bunların pek çoğunu, harekâttan haberdar edilmemiş kendi uçaksavar topçuları düşürdü. Ocak sonunda Ardenler’deki çıkıntı taarruzun başladığı hatta kadar geri itilmişti; Batı’daki Alman ordusu son yedeklerini de tüketmişti."
            },
            tags: ["air", "west"]
          },
          {
            d: "6",
            h: { en: "Ankara breaks with Tokyo", tr: "Ankara Tokyo ile bağlarını koparıyor" },
            x: {
              en: "On 6 January Türkiye broke off diplomatic and economic relations with Japan, a step the Grand National Assembly approved unanimously. Under strong British and American pressure, Ankara had stopped its chrome exports to the Reich in April 1944 and broken off relations with Germany that August. It was one more cautious step away from the non-belligerence İnönü had kept since 1939, and it prepared the ground for the declaration of war that came in February.",
              tr: "Türkiye 6 Ocak’ta Japonya ile siyasi ve iktisadi ilişkilerini kesti; bu adım Türkiye Büyük Millet Meclisi’nde oybirliğiyle onaylandı. Ankara, İngiliz ve Amerikan baskısı altında Nisan 1944’te Reich’a krom satışını durdurmuş, aynı yılın ağustosunda da Almanya ile ilişkilerini kesmişti. Bu, İnönü’nün 1939’dan beri koruduğu savaş dışı konumdan temkinli bir uzaklaşmaydı ve şubatta gelecek savaş ilanının zeminini hazırladı."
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
              tr: "3. Beyaz Rusya Cephesi 13 Ocak’ta Doğu Prusya’ya saldırdı; Rokossovski’nin tankları 26 Ocak’ta Elbing yakınında Baltık kıyısına ulaşınca eyaletin bağlantısı kesildi. Almanya’nın doğu eyaletlerinde milyonlarca sivil karakışın ortasında batıya kaçtı — yaya olarak, donmuş Vistül Lagünü’nün üzerinden at arabalarıyla ya da denizden — ve pek çoğu Sovyet askerlerinin elinde cinayete, tecavüze ve yağmaya uğradı. 30 Ocak gecesi Sovyet denizaltısı S-13, mültecilerle, yaralı askerlerle ve donanma personeliyle dolu Wilhelm Gustloff yolcu gemisini batırdı; ölü sayısına ilişkin tahminler 5.000 kadar ile 9.000’i aşkın arasında değişiyor ve bu, muhtemelen tek bir gemi batışında yaşanan en büyük can kaybı."
            },
            tags: ["east", "sea"]
          },
          {
            d: "17–18",
            h: { en: "Pest falls; the ghetto survives", tr: "Peşte düşüyor, getto ayakta kalıyor" },
            x: {
              en: "After weeks of street fighting the Red Army completed the capture of Pest, the eastern half of Budapest, on 18 January, while German and Hungarian troops blew up the Danube bridges and held on in Buda. Soviet soldiers reached the central ghetto, where some 70,000 Jews had survived hunger, cold and the killing squads of the Arrow Cross, who had shot thousands of Jews on the banks of the Danube and thrown them into the river. The Swedish diplomat Raoul Wallenberg, who had helped to shield tens of thousands with protective papers, was detained by Soviet forces on 17 January and never returned.",
              tr: "Haftalar süren sokak çatışmalarından sonra Kızıl Ordu 18 Ocak’ta Budapeşte’nin doğu yarısı Peşte’nin ele geçirilmesini tamamladı; Alman ve Macar birlikleri ise Tuna köprülerini havaya uçurup Buda’da direnmeyi sürdürdü. Sovyet askerleri, 70.000 kadar Yahudinin açlığa, soğuğa ve binlerce Yahudiyi Tuna kıyısında kurşuna dizip nehre atan Ok Haçlıların ölüm mangalarına rağmen hayatta kalabildiği merkezî gettoya ulaştı. Koruyucu belgelerle on binlerce kişinin kurtulmasına yardım eden İsveçli diplomat Raoul Wallenberg, 17 Ocak’ta Sovyet kuvvetlerince gözaltına alındı ve bir daha geri dönmedi."
            },
            tags: ["east", "hol"]
          },
          {
            d: "17–21",
            h: { en: "The death marches", tr: "Ölüm yürüyüşleri" },
            x: {
              en: "From 17 January the SS drove about 56,000 prisoners out of Auschwitz and its subcamps, marching them west through the snow towards Gleiwitz and Loslau and then packing them into open freight wagons bound for camps inside Germany; those who fell behind were shot. Between 9,000 and 15,000 of them died. It was the start of a pattern that lasted to the end of the war. Of some 714,000 prisoners in the camp system in January 1945, about 250,000 died on such marches and in massacres along the way — as at Palmnicken on the Baltic coast, where on the night of 31 January SS men shot some 3,000 Jewish prisoners, most of them women.",
              tr: "SS, 17 Ocak’tan itibaren yaklaşık 56.000 tutsağı Auschwitz’ten ve yan kamplarından çıkardı; onları karda Gleiwitz ve Loslau’ya doğru batıya yürüttü, ardından Almanya içlerindeki kamplara giden üstü açık yük vagonlarına tıktı; geride kalanlar kurşunlandı. Bunlardan 9.000 ila 15.000’i hayatını kaybetti. Bu, savaşın sonuna kadar sürecek bir düzenin başlangıcıydı. Ocak 1945’te kamp sistemindeki yaklaşık 714.000 tutsaktan 250.000 kadarı bu yürüyüşlerde ve yol boyunca yapılan katliamlarda öldü — Baltık kıyısındaki Palmnicken’de SS’lerin 31 Ocak gecesi çoğu kadın 3.000 kadar Yahudi tutsağı kurşuna dizmesi gibi."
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
              tr: "13–14 Şubat gecesi iki dalga hâlinde gelen RAF bombardıman uçakları, doğudan kaçan mültecilerle dolup taşan Dresden’i vurdu; 14 ve 15 Şubat’ta Amerikan bombardıman uçakları da onları izledi. Yangınlar birleşip eski şehri içten içe yakıp kül eden bir ateş fırtınasına dönüştü. Bir tarihçiler komisyonu 2010’da 22.700–25.000 kişinin öldüğü sonucuna vardı — Nazi propagandası 200.000 ve daha fazlasını iddia etmişti ve bu sahte rakamlar hâlâ dolaşıyor — ve Dresden, alan bombardımanı tartışmasının kalıcı simgesi oldu. Tam o gün şehrin son Yahudilerine sürgün emirlerini dağıtmak zorunda kalan günlük yazarı Victor Klemperer, kargaşada sarı yıldızını söküp karısıyla birlikte kaçtı."
            },
            tags: ["air"]
          },
          {
            d: "19",
            h: { en: "Iwo Jima", tr: "Iwo Jima" },
            x: {
              en: "On 19 February two US Marine divisions, soon joined by a third, landed on Iwo Jima, a small volcanic island halfway between the Marianas and Tokyo that the Americans wanted as an airfield for their B-29 bombers. General Kuribayashi’s 21,000 defenders had dug themselves into a maze of tunnels and bunkers and held their fire until the beaches were packed. In five weeks of fighting almost the whole Japanese garrison was killed and nearly 7,000 Americans died — the only major battle of the Pacific war in which American casualties exceeded Japanese.",
              tr: "19 Şubat’ta iki ABD deniz piyade tümeni — kısa süre sonra bir üçüncüsü de katıldı — Mariana Adaları ile Tokyo arasında yolun yarısındaki küçük volkanik ada Iwo Jima’ya çıktı; Amerikalılar adayı B-29 bombardıman uçakları için bir hava üssü olarak istiyordu. General Kuribayashi’nin 21.000 askeri tünel ve sığınaklardan oluşan bir labirente gömülmüş, kumsallar dolana kadar ateş açmamıştı. Beş hafta süren çarpışmalarda Japon garnizonunun neredeyse tamamı öldü, 7.000’e yakın Amerikalı hayatını kaybetti — Büyük Okyanus savaşında Amerikan kayıplarının Japon kayıplarını aştığı tek büyük muharebe buydu."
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
      }
    ]
  });
})();
