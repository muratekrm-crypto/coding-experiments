/* The Second World War, Month by Month — data file.
 * Volume 1940 (W.years). Each month: title, intro, why, 7–8 events in date order.
 */
(function () {
  var W = window.WW2 = window.WW2 || {};
  W.years = W.years || [];
  W.years.push({
    y: 1940,
    title: { en: "Blitzkrieg and Britain Alone", tr: "Yıldırım Savaşı ve Yalnız Kalan Britanya" },
    intro: {
      en: "Finland held out through the winter until a harsh peace in March; then, between April and June, Germany overran Denmark, Norway, the Low Countries and France in barely ten weeks. Britain under Winston Churchill fought on alone through the Battle of Britain and the Blitz, while Mussolini’s “parallel war” stumbled in Egypt and Greece, and Japan pushed into Indochina and joined the Axis. Behind the victories the Nazi grip on Europe’s Jews tightened — ghettos in Łódź and Warsaw, anti-Jewish laws from Paris to Bucharest — and at Katyn Soviet executioners murdered Poland’s captive officers. Türkiye declared itself non-belligerent, strengthened its army and its home front, and watched with alarm as Berlin and Moscow bargained over the Straits.",
      tr: "Finlandiya kış boyunca direndi ve martta ağır bir barışa razı oldu; ardından Almanya nisan ile haziran arasında, topu topu on haftada Danimarka’yı, Norveç’i, Hollanda’yı, Belçika’yı ve Fransa’yı çiğnedi. Winston Churchill önderliğindeki İngiltere, Britanya Muharebesi ve Blitz boyunca tek başına savaşmayı sürdürdü; Mussolini’nin “paralel savaşı” Mısır’da ve Yunanistan’da tökezlerken Japonya Çinhindi’ne girdi ve Mihver’e katıldı. Zaferlerin gölgesinde Nazilerin Avrupa Yahudileri üzerindeki pençesi sıkılaştı — Łódź’da ve Varşova’da gettolar kuruldu, Paris’ten Bükreş’e Yahudi karşıtı yasalar çıkarıldı — Katyn’de ise Sovyet cellatları esir Polonyalı subayları katletti. Türkiye savaş dışı olduğunu ilan etti, ordusunu ve cephe gerisini güçlendirdi ve Berlin ile Moskova’nın Boğazlar üzerine pazarlık etmesini kaygıyla izledi."
    },
    months: [
      {
        m: 1,
        title: { en: "The Frozen Front", tr: "Donmuş Cephe" },
        intro: {
          en: "Europe shivered through one of the coldest winters in living memory. In Finland the Red Army lost a second division on the Raate road, while in the west a German aircraft that lost its way handed Hitler’s invasion plans to the Belgians. Britain began food rationing, and Türkiye armed its government with sweeping economic powers.",
          tr: "Avrupa, yaşayanların hatırladığı en soğuk kışlardan birini titreyerek geçirdi. Finlandiya’da Kızıl Ordu Raate yolunda ikinci bir tümenini kaybetti; batıda ise yolunu şaşıran bir Alman uçağı Hitler’in işgal planlarını Belçikalıların eline teslim etti. İngiltere gıda karnesine geçti, Türkiye de hükûmetine ekonomide geniş yetkiler tanıyan bir yasa çıkardı."
        },
        why: {
          en: "Finland’s winter victories fed a dangerous illusion in the west that the Red Army was feeble — and pushed Stalin to rebuild it. The Mechelen incident set off the chain of events that produced the German plan that would defeat France, while the first wartime breaks into Enigma began the codebreakers’ war. On the home fronts, from British ration books to Türkiye’s National Protection Law, governments were taking charge of everyday life for a long war.",
          tr: "Finlandiya’nın kış zaferleri Batı’da Kızıl Ordu’nun güçsüz olduğu yolunda tehlikeli bir yanılsamayı besledi ve Stalin’i orduyu yeniden yapılandırmaya itti. Mechelen olayı Fransa’yı yenecek Alman planını doğuran olaylar zincirini başlatırken, Enigma’nın savaş döneminde ilk kez kırılması şifre çözücülerin savaşını başlattı. Cephe gerisinde ise İngiliz karne defterlerinden Türkiye’nin Millî Korunma Kanunu’na kadar hükûmetler, uzun bir savaş için gündelik hayatın denetimini ele alıyordu."
        },
        events: [
          {
            d: "1–7",
            h: { en: "The Raate road — a second Soviet division annihilated", tr: "Raate yolunda ikinci bir Sovyet tümeni yok ediliyor" },
            x: {
              en: "The Soviet 44th Division, sent to rescue the troops trapped at Suomussalmi, was strung out for many kilometres along the narrow forest road from Raate when Siilasvuo’s Finns struck in the first week of January. Attacking from the woods on skis, they cut the column into mottis and destroyed them one by one; the division lost between 4,700 dead (the Soviet figure) and 7,000–9,000 (the Finnish estimate), and about 1,300 were captured, while Finnish losses were some 400 dead and missing. The Finns seized dozens of tanks and guns, hundreds of vehicles and more than a thousand horses. The division’s commander, Alexei Vinogradov, escaped — only to be tried and shot in front of his own men.",
              tr: "Suomussalmi’de sıkışan birlikleri kurtarmaya gönderilen Sovyet 44. Tümeni, ocağın ilk haftasında Siilasvuo’nun Finleri saldırdığında Raate’den gelen dar orman yolu boyunca kilometrelerce uzanmış hâldeydi. Kayaklarla ormandan saldıran Finler kolu “motti”lere bölüp tek tek yok etti; tümen, Sovyet rakamına göre 4.700, Fin tahminine göre 7.000–9.000 ölü verdi, 1.300 kadar asker de esir düştü, Finlerin kaybı ise 400 dolayında ölü ve kayıptı. Finler onlarca tank ve top, yüzlerce taşıt ve binden fazla at ele geçirdi. Tümen komutanı Aleksey Vinogradov kaçıp kurtuldu; ama sonra kendi askerlerinin önünde yargılanıp kurşuna dizildi."
            },
            tags: ["east"]
          },
          {
            d: "8",
            h: { en: "Britain begins food rationing", tr: "İngiltere’de gıda karnesi başlıyor" },
            x: {
              en: "With more than half its food imported and U-boats attacking the sea lanes, Britain began rationing. Each person was allowed 4 ounces (about 113 grams) of bacon or ham, 4 ounces of butter and 12 ounces of sugar a week, bought with coupons from a ration book registered with a particular shop; meat followed in March and tea in July, and by the end of the war most foods were controlled. Many grumbled at first, but rationing came to be seen as fair — rich and poor had the same entitlement — and the plain diet it imposed actually improved the health of the poorest. Under the slogan “Dig for Victory”, lawns, parks and railway embankments were turned into vegetable plots.",
              tr: "Gıdasının yarıdan fazlasını ithal eden ve deniz yolları denizaltı saldırısı altındaki İngiltere karne uygulamasına geçti. Her kişi, belli bir dükkâna kayıtlı karne defterindeki kuponlarla haftada 4 ons (yaklaşık 113 gram) domuz pastırması ya da jambon, 4 ons tereyağı ve 12 ons şeker alabiliyordu; et martta, çay temmuzda karneye bağlandı ve savaşın sonuna gelindiğinde gıdaların çoğu denetim altındaydı. Pek çok kişi başta söylendi, ama karne zamanla adil görüldü — zenginin de yoksulun da hakkı aynıydı — ve dayattığı sade beslenme düzeni en yoksulların sağlığını gerçekten iyileştirdi. “Zafer İçin Kaz” sloganıyla çimenlikler, parklar ve demiryolu şevleri sebze tarlasına dönüştürüldü."
            },
            tags: ["home"]
          },
          {
            d: "10",
            h: { en: "The Mechelen incident — Hitler’s plans fall into Belgian hands", tr: "Mechelen olayı, Hitler’in planları Belçikalıların eline geçiyor" },
            x: {
              en: "A German liaison aircraft lost in fog made a forced landing near Maasmechelen in neutral Belgium. On board, against all regulations, Major Helmuth Reinberger was carrying parts of the operational plan for the attack in the west; he tried to burn the papers, but Belgian soldiers seized them half-charred. The Belgians, and through them the French and British, learned that the main German blow would come through central Belgium, much as in 1914. Hitler postponed the offensive and, in the weeks that followed, turned to a far bolder idea — a thrust through the Ardennes.",
              tr: "Siste yolunu kaybeden bir Alman irtibat uçağı tarafsız Belçika’da, Maasmechelen yakınlarında zorunlu iniş yaptı. Uçaktaki Binbaşı Helmuth Reinberger, bütün kurallara aykırı olarak batıdaki saldırının harekât planının bazı bölümlerini yanında taşıyordu; belgeleri yakmaya çalıştı ama Belçika askerleri kâğıtları yarı yanmış hâlde ele geçirdi. Belçikalılar ve onlar aracılığıyla Fransızlar ile İngilizler, Alman ana darbesinin tıpkı 1914’teki gibi Orta Belçika’dan geleceğini öğrendi. Hitler taarruzu erteledi ve izleyen haftalarda çok daha cüretkâr bir fikre, Ardenler üzerinden bir yarma harekâtına yöneldi."
            },
            tags: ["west"]
          },
          {
            d: "17",
            h: { en: "Codebreakers read wartime Enigma for the first time", tr: "Şifre çözücüler savaş dönemi Enigma mesajlarını ilk kez okuyor" },
            x: {
              en: "At PC Bruno, a secret station near Paris, Polish cryptologists who had escaped from their country — among them Marian Rejewski, Henryk Zygalski and Jerzy Różycki — decrypted a wartime message sent on the German Enigma cipher machine for the first time, using perforated sheets prepared at Bletchley Park. Three days later, on 20 January, the British team at Bletchley under Dilly Knox, with the mathematicians John Jeffreys and Alan Turing, broke a German army administrative key that they called “Green”. Both successes rested on the Poles’ pre-war breakthrough, handed to Britain and France at a secret meeting near Warsaw in July 1939. Out of these beginnings grew the vast intelligence operation later known as Ultra.",
              tr: "Paris yakınlarındaki gizli PC Bruno istasyonunda, aralarında Marian Rejewski, Henryk Zygalski ve Jerzy Różycki’nin de bulunduğu, ülkelerinden kaçmış Polonyalı kriptologlar, Bletchley Park’ta hazırlanan delikli kâğıt levhaları kullanarak Alman Enigma şifre makinesiyle gönderilmiş bir savaş dönemi mesajını ilk kez çözdü. Üç gün sonra, 20 Ocak’ta, Bletchley’de Dilly Knox yönetimindeki İngiliz ekibi, matematikçiler John Jeffreys ve Alan Turing ile birlikte, Alman ordusunun “Yeşil” adını verdikleri idari şifre anahtarını kırdı. Her iki başarı da Polonyalıların savaş öncesindeki buluşuna dayanıyordu; bu buluş Temmuz 1939’da Varşova yakınlarındaki gizli bir toplantıda İngiltere ve Fransa’ya devredilmişti. Sonradan Ultra adıyla anılacak dev istihbarat operasyonu bu başlangıçlardan doğdu."
            },
            tags: ["sci"]
          },
          {
            d: "18",
            h: { en: "Türkiye’s National Protection Law", tr: "Millî Korunma Kanunu kabul ediliyor" },
            x: {
              en: "Although Türkiye was not at war, the Grand National Assembly passed Law No. 3780, the National Protection Law, which gave the government of Prime Minister Refik Saydam sweeping emergency powers over the economy. It could now fix prices, requisition goods and vehicles, control production and trade, and even compel citizens to work — as it soon did in the Zonguldak coalfield. With a large army under arms and imports cut, shortages and profiteering spread, and “karaborsa”, the black market, became one of the best-known words of the war years. The law, in force from 26 January, outlived the war; its application was ended only by a cabinet decree in September 1960.",
              tr: "Türkiye savaşta olmadığı hâlde Büyük Millet Meclisi 3780 sayılı Millî Korunma Kanunu’nu kabul ederek Başbakan Refik Saydam hükûmetine ekonomi üzerinde geniş olağanüstü yetkiler tanıdı. Hükûmet artık fiyatları belirleyebilecek, mallara ve taşıtlara el koyabilecek, üretimi ve ticareti denetleyebilecek, hatta yurttaşları çalışmaya zorlayabilecekti; nitekim kısa süre sonra Zonguldak kömür havzasında zorunlu çalışma uygulandı. Silah altında büyük bir ordu tutulup ithalat kesilince darlık ve vurgunculuk yayıldı, “karaborsa” savaş yıllarının en bilinen sözcüklerinden biri oldu. 26 Ocak’ta yürürlüğe giren kanun savaştan sonra da yürürlükte kaldı; uygulanmasına ancak Eylül 1960’ta bir Bakanlar Kurulu kararıyla son verildi."
            },
            tags: ["tr", "home"]
          },
          {
            d: "18",
            h: { en: "The first “euthanasia” killing centre begins its work at Grafeneck", tr: "İlk “ötanazi” öldürme merkezi Grafeneck’te faaliyete geçiyor" },
            x: {
              en: "At Grafeneck, a castle in Württemberg taken over for the purpose, the T4 organisation began the systematic murder of patients brought in grey buses from psychiatric hospitals and care homes; by December some 10,000 people had been killed there alone. Doctors decided life or death from registration forms, without ever seeing the patient, and families received false death certificates and urns of ashes. Similar centres followed at Brandenburg, at Hartheim near Linz and at Sonnenstein in Pirna, and later at Bernburg and Hadamar. The secret could not be kept for long — rumours spread in the towns nearby, and some relatives, judges and clergymen began to protest.",
              tr: "Bu amaçla el konulan Württemberg’deki Grafeneck şatosunda T4 örgütü, psikiyatri hastanelerinden ve bakımevlerinden gri otobüslerle getirilen hastaları sistemli biçimde öldürmeye başladı; aralık ayına kadar yalnızca burada 10.000 kadar insan katledildi. Hekimler hastayı hiç görmeden, kayıt formları üzerinden ölüm kalım kararı veriyor, ailelere sahte ölüm belgeleri ve kül dolu kaplar gönderiliyordu. Benzer merkezler Brandenburg’da, Linz yakınlarındaki Hartheim’da ve Pirna’daki Sonnenstein’da, daha sonra da Bernburg’da ve Hadamar’da açıldı. Sır uzun süre saklanamadı; yakın kasabalarda söylentiler yayıldı, bazı akrabalar, yargıçlar ve din adamları itiraz etmeye başladı."
            },
            tags: ["hol"]
          },
          {
            d: "20",
            h: { en: "Churchill warns the neutrals", tr: "Churchill tarafsız ülkeleri uyarıyor" },
            x: {
              en: "In a radio broadcast Churchill, still First Lord of the Admiralty, rebuked Europe’s small neutral states for hoping to stay safe by keeping on good terms with Hitler; each of them, he said, was feeding the crocodile in the hope that it would be eaten last. The speech gave deep offence in the neutral capitals, but their dilemma was real — Swedish iron ore reached Germany through the Norwegian port of Narvik, and German ships used Norway’s territorial waters to slip past the Royal Navy. In London and Paris, plans to send an expedition to help Finland were becoming bound up with a scheme to seize the Swedish ore fields on the way. Neutrality, Churchill implied, would protect no one for long.",
              tr: "Hâlâ Deniz Kuvvetleri Bakanı olan Churchill bir radyo konuşmasında, Hitler’le iyi geçinerek güvende kalmayı uman Avrupa’nın küçük tarafsız devletlerini sert bir dille eleştirdi; her birinin, timsah kendisini en son yesin diye onu beslediğini söyledi. Konuşma tarafsız başkentlerde derin bir kırgınlık yarattı; ama bu ülkelerin açmazı gerçekti, çünkü İsveç demir cevheri Norveç’in Narvik limanı üzerinden Almanya’ya ulaşıyor, Alman gemileri de Kraliyet Donanması’ndan kaçmak için Norveç karasularını kullanıyordu. Londra’da ve Paris’te Finlandiya’ya yardım için seferî kuvvet gönderme planları, giderek yol üstündeki İsveç maden yataklarını ele geçirme tasarısıyla iç içe geçiyordu. Churchill’in ima ettiği gibi, tarafsızlık kimseyi uzun süre korumayacaktı."
            },
            tags: ["dip"]
          },
          {
            d: "26",
            h: { en: "America’s trade treaty with Japan expires", tr: "ABD-Japonya ticaret antlaşmasının süresi doluyor" },
            x: {
              en: "Six months after Washington gave notice in July 1939, in protest at Japan’s war in China, the 1911 Treaty of Commerce and Navigation between the United States and Japan lapsed. The United States was now free to restrict or cut off trade at will — a grave threat to Japan, which bought most of its oil, scrap iron and machine tools from America. Roosevelt imposed no embargo yet, but Admiral Mitsumasa Yonai, who had become prime minister on 16 January, knew that his country’s war economy hung on American goodwill. The search for resources that America could not cut off would pull Japan south, towards the oil of the Dutch East Indies.",
              tr: "Washington’un Japonya’nın Çin’deki savaşını protesto etmek için Temmuz 1939’da fesih bildiriminde bulunmasının üzerinden altı ay geçince, ABD ile Japonya arasındaki 1911 tarihli Ticaret ve Seyrüsefer Antlaşması’nın süresi doldu. ABD artık ticareti dilediği gibi kısıtlayabilir ya da kesebilirdi; petrolünün, hurda demirinin ve tezgâhlarının çoğunu Amerika’dan alan Japonya için bu ciddi bir tehditti. Roosevelt henüz ambargo koymadı; ama 16 Ocak’ta başbakan olan Amiral Mitsumasa Yonai, ülkesinin savaş ekonomisinin Amerika’nın iyi niyetine bağlı olduğunu biliyordu. Amerika’nın kesemeyeceği kaynak arayışı, Japonya’yı güneye, Hollanda Doğu Hint Adaları’nın petrolüne doğru çekecekti."
            },
            tags: ["dip", "pac"]
          }
        ]
      },
      {
        m: 2,
        title: { en: "Breaking the Mannerheim Line", tr: "Mannerheim Hattı Yarılıyor" },
        intro: {
          en: "The Red Army, reorganised under Semyon Timoshenko, smashed through the Finnish defences on the Karelian Isthmus. In Norwegian waters a British destroyer raided the German supply ship Altmark, and in occupied Poland the Germans ordered the Jews of Łódź into a ghetto while the Soviets deported whole families to Siberia and Kazakhstan. In Birmingham two physicists built a device that would transform radar.",
          tr: "Semyon Timoşenko yönetiminde yeniden örgütlenen Kızıl Ordu, Karelya Kıstağı’ndaki Fin savunmasını yardı. Norveç karasularında bir İngiliz muhribi Alman ikmal gemisi Altmark’ı bastı; işgal altındaki Polonya’da ise Almanlar Łódź Yahudilerini gettoya kapatma emri verirken Sovyetler bütün aileleri Sibirya’ya ve Kazakistan’a sürdü. Birmingham’da iki fizikçi radarı dönüştürecek bir düzenek geliştirdi."
        },
        why: {
          en: "Once the Soviets brought their full weight to bear, Finland was doomed, and the Allies’ half-formed plans to intervene came too late. The Altmark affair convinced Hitler that Britain would not respect Norway’s neutrality and hastened his own invasion. The ghetto in Łódź and the deportations east of the Bug showed both occupiers tearing Polish society apart.",
          tr: "Sovyetler bütün ağırlıklarını ortaya koyduğunda Finlandiya’nın kaderi belli olmuştu; Müttefiklerin yarım yamalak müdahale planları çok geç kaldı. Altmark olayı Hitler’i İngiltere’nin Norveç’in tarafsızlığına saygı göstermeyeceğine inandırdı ve kendi işgal hazırlığını hızlandırdı. Łódź’daki getto ve Bug Nehri’nin doğusundaki sürgünler, iki işgalcinin de Polonya toplumunu parçaladığını gösterdi."
        },
        events: [
          {
            d: "1",
            h: { en: "The great Soviet assault on the Karelian Isthmus", tr: "Karelya Kıstağı’nda büyük Sovyet taarruzu" },
            x: {
              en: "After the disasters of December, Stalin put Semyon Timoshenko, soon to be made a marshal, in command, and the Red Army spent January bringing up fresh divisions, heavy artillery and tanks and retraining its infantry. On 1 February the new offensive opened with a massive bombardment of the Mannerheim Line, a chain of concrete bunkers, trenches and tank obstacles running across the isthmus between the Gulf of Finland and Lake Ladoga. Wave after wave of infantry followed, supported by tanks, while the exhausted Finnish defenders, short of shells, had no reserves to relieve them. The Finns inflicted terrible losses, but this time the Soviets did not stop.",
              tr: "Aralıktaki felaketlerin ardından Stalin komutayı kısa süre sonra mareşal olacak Semyon Timoşenko’ya verdi; Kızıl Ordu ocak ayını yeni tümenler, ağır topçu ve tanklar getirip piyadesini yeniden eğiterek geçirdi. 1 Şubat’ta yeni taarruz, Fin Körfezi ile Ladoga Gölü arasındaki kıstağı boydan boya kesen beton sığınaklar, siperler ve tank engellerinden oluşan Mannerheim Hattı’na yönelik muazzam bir bombardımanla açıldı. Ardından tankların desteklediği piyade dalga dalga saldırdı; top mermisi sıkıntısı çeken bitkin Fin savunucularının yerine geçecek yedekleri yoktu. Finler korkunç kayıplar verdirdi, ama Sovyetler bu kez durmadı."
            },
            tags: ["east"]
          },
          {
            d: "8",
            h: { en: "The Jews of Łódź are ordered into a ghetto", tr: "Łódź Yahudilerine gettoya taşınma emri" },
            x: {
              en: "Łódź, Poland’s second city, annexed to the Reich and soon to be renamed Litzmannstadt, had some 230,000 Jews before the war — a third of its population. On 8 February the German police president ordered them to move into Bałuty, a run-down district in the north of the city, and the neighbouring Old Town. Over the following weeks tens of thousands were driven there with beatings and shootings, while Poles and ethnic Germans living in the area were moved out. It was the first large ghetto in occupied Poland, and at the end of April it would be closed off from the world.",
              tr: "Reich’a ilhak edilen ve kısa süre sonra adı Litzmannstadt’a çevrilecek olan Polonya’nın ikinci büyük şehri Łódź’da savaştan önce, nüfusun üçte birini oluşturan 230.000 kadar Yahudi yaşıyordu. 8 Şubat’ta Alman polis müdürü onlara şehrin kuzeyindeki yoksul Bałuty semtine ve bitişiğindeki Eski Şehir’e taşınmalarını emretti. Sonraki haftalarda on binlerce kişi dayak ve silah zoruyla oraya sürüldü, bölgede oturan Polonyalılar ve soydaş Almanlar ise çıkarıldı. İşgal altındaki Polonya’nın ilk büyük gettosuydu bu ve nisan sonunda dünyayla bağı tamamen kesilecekti."
            },
            tags: ["hol"]
          },
          {
            d: "10",
            h: { en: "Stalin’s first mass deportation from eastern Poland", tr: "Stalin’in Doğu Polonya’dan ilk toplu sürgünü" },
            x: {
              en: "Before dawn, in bitter frost, NKVD squads knocked on the doors of some 140,000 people in Soviet-occupied eastern Poland — mostly the families of military settlers, foresters and officials, Poles above all — gave them an hour or two to pack and loaded them into cattle wagons bound for northern Russia, Siberia and Kazakhstan. The journeys lasted weeks, and many children and old people died on the way or in the first winter in the remote settlements, where the deportees were set to felling timber. Three more waves followed by June 1941, bringing the total to more than 300,000 by the NKVD’s own records; some older estimates run far higher. Many of the survivors would leave the USSR with General Władysław Anders’s army in 1942.",
              tr: "Dondurucu ayazda, şafak sökmeden NKVD ekipleri Sovyet işgalindeki Doğu Polonya’da 140.000 kadar insanın — çoğu askerî yerleşimcilerin, ormancıların ve memurların aileleri, başta Polonyalılar — kapısını çaldı; onlara eşyalarını toplamak için bir iki saat verip Kuzey Rusya’ya, Sibirya’ya ve Kazakistan’a giden hayvan vagonlarına bindirdi. Yolculuklar haftalar sürdü; pek çok çocuk ve yaşlı yolda ya da sürgünlerin ağaç kesmeye koşulduğu uzak yerleşimlerdeki ilk kışta öldü. Haziran 1941’e kadar üç dalga daha geldi ve sürgünlerin sayısı NKVD’nin kendi kayıtlarına göre 300.000’i aştı; bazı eski tahminler çok daha yüksektir. Sağ kalanların pek çoğu 1942’de General Władysław Anders’in ordusuyla birlikte SSCB’den çıkabilecekti."
            },
            tags: ["east", "home"]
          },
          {
            d: "11",
            h: { en: "Summa falls — the Mannerheim Line is breached", tr: "Summa düşüyor, Mannerheim Hattı yarılıyor" },
            x: {
              en: "On 11 February the Soviets broke into the main Finnish line near Summa, on the road to Viipuri, after ten days of pounding had destroyed the bunkers there one by one. Mannerheim ordered a withdrawal to an intermediate line and then to a rear position in front of Viipuri, Finland’s second city. The Finnish army was not broken, but it was running out of men and ammunition, and the promised Allied expedition had still not come — Sweden and Norway refused to let foreign troops cross their territory. In Helsinki the government began, through Swedish mediation, to explore the terms of peace.",
              tr: "Sovyetler, on gün süren bombardımanın sığınakları tek tek yok etmesinin ardından 11 Şubat’ta Viipuri yolu üzerindeki Summa yakınlarında Fin ana hattına girdi. Mannerheim önce ara bir hatta, ardından Finlandiya’nın ikinci büyük şehri Viipuri’nin önündeki geri mevzilere çekilme emri verdi. Fin ordusu çökmemişti, ama askeri ve cephanesi tükeniyordu; vaat edilen Müttefik seferî kuvveti ise hâlâ gelmemişti, çünkü İsveç ve Norveç yabancı askerlerin topraklarından geçmesine izin vermiyordu. Helsinki’de hükûmet, İsveç’in arabuluculuğuyla barış şartlarını yoklamaya başladı."
            },
            tags: ["east"]
          },
          {
            d: "12–13",
            h: { en: "The Jews of Stettin are deported to the Lublin district", tr: "Stettin Yahudileri Lublin bölgesine sürülüyor" },
            x: {
              en: "In the night of 12–13 February some 1,000 Jews from Stettin and the surrounding part of Pomerania — men, women and children, many of them elderly — were rounded up and deported by train to the Lublin district of occupied Poland. It was the first deportation of German Jews from the “Old Reich”, Germany within its 1937 borders. Left in deep snow to walk to villages around Piaski, Bełżyce and Głusk, the deportees marched for hours, and many died of cold in the first weeks. The news reached the foreign press; in March, after Hans Frank protested that the General Government could absorb no more people, further transports into his territory were halted for the time being.",
              tr: "12’yi 13 Şubat’a bağlayan gece Stettin’den ve çevresindeki Pomeranya topraklarından, aralarında çok sayıda yaşlının da bulunduğu kadın, erkek ve çocuklardan oluşan 1.000 kadar Yahudi toplanarak trenle işgal altındaki Polonya’nın Lublin bölgesine sürüldü. Bu, “Eski Reich”ten, yani 1937 sınırları içindeki Almanya’dan Alman Yahudilerinin ilk sürgünüydü. Derin karın ortasında Piaski, Bełżyce ve Głusk çevresindeki köylere yürümeye bırakılan sürgünler saatlerce yol aldı; pek çoğu ilk haftalarda soğuktan öldü. Haber yabancı basına yansıdı; martta, Genel Valilik’in daha fazla insan alamayacağını söyleyen Hans Frank’ın itirazları üzerine topraklarına yeni sürgün trenleri gönderilmesi şimdilik durduruldu."
            },
            tags: ["hol"]
          },
          {
            d: "16",
            h: { en: "The Altmark incident", tr: "Altmark olayı" },
            x: {
              en: "The German supply ship Altmark, carrying 299 British merchant seamen captured by the Graf Spee, was heading home through Norwegian territorial waters; Norwegian officers had inspected her without finding the prisoners. On Churchill’s orders the destroyer Cossack, under Captain Philip Vian, followed her into Jøssingfjord, put a boarding party aboard and freed the prisoners after a scuffle in which seven German sailors were killed. Norway protested at the violation of its neutrality, and Britain replied that Norway had failed to enforce it. Hitler drew his own conclusion — on 21 February he appointed General Nikolaus von Falkenhorst to plan the occupation of Norway.",
              tr: "Graf Spee’nin esir aldığı 299 İngiliz ticaret gemisi denizcisini taşıyan Alman ikmal gemisi Altmark, Norveç karasularından yurduna dönüyordu; Norveçli subaylar gemiyi denetlemiş ama esirleri bulamamıştı. Churchill’in emriyle Albay Philip Vian komutasındaki muhrip Cossack gemiyi Jøssingfjord’a kadar izledi, güvertesine bir çıkarma ekibi gönderdi ve yedi Alman denizcinin öldüğü bir arbedenin ardından esirleri kurtardı. Norveç tarafsızlığının çiğnenmesini protesto etti, İngiltere ise Norveç’in tarafsızlığını koruyamadığını söyledi. Hitler kendi sonucunu çıkardı; 21 Şubat’ta Norveç’in işgalini planlamakla General Nikolaus von Falkenhorst’u görevlendirdi."
            },
            tags: ["sea", "dip"]
          },
          {
            d: "21",
            h: { en: "The cavity magnetron works for the first time", tr: "Rezonans boşluklu magnetron ilk kez çalışıyor" },
            x: {
              en: "In a laboratory at the University of Birmingham, the physicists John Randall and Harry Boot switched on a new kind of valve, the cavity magnetron, and found that it produced powerful microwaves, far stronger than anything achieved before. It made possible radar sets small enough to fit into aircraft and ships, yet sharp enough to pick out a submarine’s periscope or a night bomber. Britain rushed it into production. In September it would be the most precious item carried to America by the Tizard Mission.",
              tr: "Birmingham Üniversitesindeki bir laboratuvarda fizikçiler John Randall ve Harry Boot, yeni tür bir lamba olan rezonans boşluklu magnetronu çalıştırdı ve onun o güne dek hiçbir düzeneğin ulaşamadığı güçte mikrodalga ürettiğini gördü. Bu buluş, uçaklara ve gemilere sığacak kadar küçük, ama bir denizaltının periskobunu ya da bir gece bombardıman uçağını seçebilecek kadar keskin radarları mümkün kıldı. İngiltere onu hemen üretime soktu. Tizard Heyeti’nin eylülde Amerika’ya götürdüğü en değerli emanet bu olacaktı."
            },
            tags: ["sci"]
          },
          {
            d: "24",
            h: { en: "The Manstein plan is adopted", tr: "Manstein planı kabul ediliyor" },
            x: {
              en: "General Erich von Manstein, chief of staff of Army Group A, had argued for months that the main German blow should come not through central Belgium, where the Allies expected it, but through the wooded hills of the Ardennes, which the French thought unsuitable for tanks — crossing the Meuse at Sedan and driving on to the Channel. His superiors had sidelined him, but on 17 February he was able to put the idea to Hitler in person, and on 24 February a new deployment order made it the basis of the offensive. Expecting a repeat of 1914, the Allies planned to rush their best armies, the British Expeditionary Force among them, into Belgium the moment Germany attacked — straight into the trap — and left the Ardennes to a thin screen of reserve divisions.",
              tr: "A Ordular Grubu’nun kurmay başkanı General Erich von Manstein aylardır Alman ana darbesinin Müttefiklerin beklediği Orta Belçika’dan değil, Fransızların tanklara elverişsiz saydığı Ardenler’in ormanlık tepelerinden gelmesini, Sedan’da Meuse Nehri’nin geçilip Manş kıyısına dayanılmasını savunuyordu. Üstleri onu kenara itmişti; ama Manstein 17 Şubat’ta fikrini Hitler’e bizzat anlatma fırsatı buldu ve 24 Şubat’ta yayımlanan yeni bir yığınak emri onu taarruzun temeli yaptı. 1914’ün tekrarını bekleyen Müttefikler ise Almanya saldırdığı anda aralarında İngiliz Seferî Kuvveti’nin de bulunduğu en iyi ordularını Belçika’ya sürmeye hazırlanıyordu — tam da tuzağın içine — ve Ardenler’i yedek tümenlerden oluşan ince bir perdeye bırakmışlardı."
            },
            tags: ["west"]
          }
        ]
      },
      {
        m: 3,
        title: { en: "A Hard Peace in the North", tr: "Kuzeyde Ağır Bir Barış" },
        intro: {
          en: "Finland made peace on Soviet terms and gave up a tenth of its territory. In Moscow the Politburo secretly approved the shooting of captive Polish officers and officials, some 22,000 of whom would be murdered, while in the west Paul Reynaud replaced Daladier and the Allies resolved to mine Norwegian waters. In Nanjing, Japan installed a collaborationist Chinese government under Wang Jingwei.",
          tr: "Finlandiya Sovyet şartlarıyla barış imzalayarak topraklarının onda birini bıraktı. Moskova’da Politbüro esir Polonyalı subayların ve memurların kurşuna dizilmesini gizlice onayladı, bunların 22.000 kadarı katledilecekti; batıda Daladier’nin yerini Paul Reynaud aldı ve Müttefikler Norveç karasularını mayınlamaya karar verdi. Nankin’de ise Japonya, Wang Jingwei başkanlığında işbirlikçi bir Çin hükûmeti kurdu."
        },
        why: {
          en: "The Winter War ended with Finland independent but embittered — ready, in 1941, to join Germany’s attack on the Soviet Union. The Katyn decision was one of the great crimes of the war, and the Soviet lie about it poisoned Polish–Soviet relations for half a century. A harder mood in London and Paris, and Hitler’s own plans, now set Scandinavia on course for a clash.",
          tr: "Kış Savaşı, Finlandiya’nın bağımsızlığını koruduğu ama kırgın çıktığı bir barışla bitti; 1941’de Almanya’nın Sovyetler Birliği’ne saldırısına katılmaya hazır bir Finlandiya’ydı bu. Katyn kararı savaşın büyük suçlarından biriydi ve Sovyetlerin bu konudaki yalanı Polonya-Sovyet ilişkilerini yarım yüzyıl boyunca zehirledi. Londra’da ve Paris’te sertleşen hava ile Hitler’in kendi planları, İskandinavya’yı bir çatışmaya doğru sürüklüyordu."
        },
        events: [
          {
            d: "1–31",
            h: { en: "The Frisch–Peierls memorandum", tr: "Frisch-Peierls muhtırası" },
            x: {
              en: "In Birmingham two refugee physicists, Otto Frisch from Austria and Rudolf Peierls from Germany — kept out of the university’s secret radar work because they came from enemy countries — wrote a short memorandum for the British government arguing that an atomic bomb was far more practicable than scientists had assumed, and warning that Germany might build one first. They also foresaw the deadly radiation such a weapon would leave behind, and judged that it could probably not be used without killing large numbers of civilians. The paper led in April to a small committee of British scientists, later known as the MAUD Committee, whose report in 1941 would help to push the Americans into action. Historians see it as the moment the atomic bomb turned from speculation into a practical project.",
              tr: "Birmingham’da iki mülteci fizikçi, Avusturyalı Otto Frisch ile Alman Rudolf Peierls — düşman ülkelerden geldikleri için gizli radar çalışmalarının dışında tutulmuşlardı — İngiliz hükûmeti için kısa bir muhtıra kaleme aldı; muhtıra bir atom bombasının bilim insanlarının sandığından çok daha uygulanabilir olduğunu savunuyor ve Almanya’nın böyle bir bombayı önce yapabileceği uyarısında bulunuyordu. İki fizikçi, böyle bir silahın geride bırakacağı ölümcül radyasyonu da öngörmüş ve onun büyük olasılıkla çok sayıda sivili öldürmeden kullanılamayacağı sonucuna varmıştı. Muhtıra nisanda, sonradan MAUD Komitesi adıyla anılacak küçük bir İngiliz bilim insanları komitesinin kurulmasına yol açtı; bu komitenin 1941’deki raporu Amerikalıları harekete geçirmeye yardım edecekti. Tarihçiler bu belgeyi, atom bombasının bir varsayım olmaktan çıkıp uygulanabilir bir tasarıya dönüştüğü an olarak görür."
            },
            tags: ["sci"]
          },
          {
            d: "2",
            h: { en: "Roosevelt’s envoy looks for peace and finds none", tr: "Roosevelt’in elçisi barış arıyor, bulamıyor" },
            x: {
              en: "Under Secretary of State Sumner Welles toured Rome, Berlin, Paris and London on Roosevelt’s behalf to find out whether a negotiated peace was still possible. In Berlin on 1–2 March Ribbentrop and Hitler blamed Britain and France for the war and offered nothing new. In Paris and London Welles was told that there could be no peace while Hitler ruled and his conquests stood. He went home convinced that there was no hope of a settlement, and that the war was about to spread.",
              tr: "Dışişleri Müsteşarı Sumner Welles, pazarlıkla bir barışın hâlâ mümkün olup olmadığını anlamak için Roosevelt adına Roma’yı, Berlin’i, Paris’i ve Londra’yı dolaştı. Berlin’de 1–2 Mart’ta Ribbentrop ve Hitler savaşın sorumluluğunu İngiltere ile Fransa’ya yükledi ve yeni hiçbir şey önermedi. Paris’te ve Londra’da ise Welles’e Hitler iktidardayken ve fetihleri yerinde dururken barış olamayacağı söylendi. Welles, bir uzlaşma umudu kalmadığı ve savaşın yayılmak üzere olduğu kanısıyla yurduna döndü."
            },
            tags: ["dip"]
          },
          {
            d: "5",
            h: { en: "The Katyn decision", tr: "Katyn kararı" },
            x: {
              en: "On a proposal from the NKVD chief Lavrentiy Beria, Stalin and the Politburo approved the shooting of some 25,700 Polish prisoners, about 14,700 of them held in camps at Kozelsk, Starobelsk and Ostashkov and 11,000 in prisons in Soviet-occupied Poland. They were regular and reserve officers, many of them doctors, teachers, lawyers and engineers in civilian life, as well as police officers, officials, landowners and priests. Beria described them as hardened and irreconcilable enemies of Soviet power. The killings were to be carried out in April and May; in the end about 22,000 people were shot. The aim, as with the Nazi murders of the Polish elite, was to destroy the leadership of any future independent Poland.",
              tr: "NKVD şefi Lavrenti Beriya’nın önerisi üzerine Stalin ve Politbüro 25.700 kadar Polonyalı esirin kurşuna dizilmesini onayladı; bunların 14.700 kadarı Kozelsk, Starobelsk ve Ostaşkov kamplarında, 11.000’i de Sovyet işgalindeki Polonya’nın hapishanelerinde tutuluyordu. Bunlar muvazzaf ve yedek subaylar — sivil hayatta pek çoğu hekim, öğretmen, avukat ve mühendisti — ayrıca polisler, memurlar, toprak sahipleri ve rahiplerdi. Beriya onları Sovyet iktidarının iflah olmaz, uzlaşmaz düşmanları olarak tanımlıyordu. Öldürmeler nisan ve mayıs aylarında gerçekleştirilecekti; sonunda 22.000 kadar kişi kurşuna dizildi. Amaç, Nazilerin Polonyalı seçkinlere yönelik cinayetlerinde olduğu gibi, ileride kurulabilecek bağımsız bir Polonya’nın önder kadrosunu yok etmekti."
            },
            tags: ["east"]
          },
          {
            d: "12",
            h: { en: "The Moscow peace ends the Winter War", tr: "Moskova Barışı Kış Savaşı’na son veriyor" },
            x: {
              en: "With the Red Army at the gates of Viipuri and the Allied expedition still only a promise, Finland signed a peace treaty in Moscow late on 12 March; the guns fell silent at 11 a.m. the next day. Finland kept its independence but gave up about 11% of its territory — the Karelian Isthmus with Viipuri, the shores of Lake Ladoga and land in the far north — and leased Hanko to the Soviet Union as a naval base; some 420,000 Karelians, about 12% of the population, chose to leave their homes rather than live under Soviet rule. About 26,000 Finns had been killed, while Soviet dead are put at between 126,000 and nearly 170,000. The Kuusinen “government” was quietly dropped.",
              tr: "Kızıl Ordu Viipuri’nin kapılarına dayanmışken ve Müttefik seferî kuvveti hâlâ bir vaatten ibaretken Finlandiya, 12 Mart gecesi Moskova’da bir barış antlaşması imzaladı; silahlar ertesi gün saat 11.00’de sustu. Finlandiya bağımsızlığını korudu ama topraklarının yaklaşık %11’ini — Viipuri ile birlikte Karelya Kıstağı’nı, Ladoga Gölü kıyılarını ve uzak kuzeyde bazı toprakları — bıraktı ve Hanko’yu deniz üssü olarak Sovyetler Birliği’ne kiraladı; nüfusun yaklaşık %12’sini oluşturan 420.000 kadar Karelyalı, Sovyet yönetiminde yaşamaktansa yurdunu terk etmeyi seçti. Yaklaşık 26.000 Fin hayatını kaybetmişti; Sovyet ölülerinin sayısı ise 126.000 ile 170.000’e yakın bir rakam arasında tahmin ediliyor. Kuusinen “hükûmeti” sessizce bir kenara bırakıldı."
            },
            tags: ["east", "dip"]
          },
          {
            d: "16",
            h: { en: "The first British civilian killed by German bombs", tr: "Alman bombalarıyla ölen ilk İngiliz sivil" },
            x: {
              en: "During a German air raid on the naval anchorage at Scapa Flow, bombs fell on the Orkney hamlet of Bridge of Waith, and James Isbister, a 27-year-old man, was killed at his door — the first British civilian killed by German bombing on British soil in the war. The raid did only slight damage to the fleet. Three nights later the RAF struck back at the seaplane base at Hörnum on the island of Sylt, its first bombing attack on German soil. They were small, lonely events in the long quiet of the “Phoney War”; within six months tens of thousands of British civilians would be living under nightly bombing.",
              tr: "Alman uçaklarının Scapa Flow deniz demir yerine yaptığı bir saldırı sırasında bombalar Orkney’deki Bridge of Waith mezrasına düştü ve 27 yaşındaki James Isbister evinin kapısında öldü; savaşta Britanya topraklarında Alman bombalarıyla hayatını kaybeden ilk İngiliz sivil oydu. Saldırı filoya ancak hafif hasar verdi. Üç gece sonra RAF, Sylt Adası’ndaki Hörnum deniz uçağı üssünü vurarak karşılık verdi; Alman topraklarına yaptığı ilk bombalı saldırıydı bu. “Garip Savaş”ın uzun sessizliği içinde küçük, yalnız olaylardı bunlar; altı ay içinde on binlerce İngiliz sivil her gece bombalar altında yaşıyor olacaktı."
            },
            tags: ["air", "home"]
          },
          {
            d: "18",
            h: { en: "Hitler and Mussolini meet at the Brenner Pass", tr: "Hitler ile Mussolini Brenner Geçidi’nde buluşuyor" },
            x: {
              en: "In a railway carriage at the Brenner Pass on the Austrian–Italian border, Hitler met Mussolini for the first time since the war began. Italy had declared itself “non-belligerent” in September, embarrassed that it was not ready to fight; now Mussolini, afraid of being left out of the spoils, promised to join Germany at the right moment. Hitler did not reveal the date of his attack in the west. Their personal bond — and Mussolini’s dependence on Hitler — would grow with every German victory.",
              tr: "Hitler, Avusturya-İtalya sınırındaki Brenner Geçidi’nde bir tren vagonunda, savaş başladığından beri ilk kez Mussolini ile görüştü. Savaşa hazır olmamanın mahcubiyetiyle İtalya eylülde kendini “savaş dışı” ilan etmişti; şimdi ganimetten pay alamamaktan korkan Mussolini, uygun anda Almanya’nın yanında savaşa gireceğine söz verdi. Hitler batıdaki saldırısının tarihini açıklamadı. İki diktatör arasındaki kişisel bağ — ve Mussolini’nin Hitler’e bağımlılığı — her Alman zaferiyle birlikte büyüyecekti."
            },
            tags: ["dip", "med"]
          },
          {
            d: "20",
            h: { en: "Daladier falls; Paul Reynaud takes over in Paris", tr: "Daladier düşüyor, Paris’te Paul Reynaud iş başında" },
            x: {
              en: "Blamed for failing to save Finland, Édouard Daladier resigned as French prime minister on 20 March; the next day Paul Reynaud, an energetic critic of appeasement, formed a government that survived its first vote of confidence by the narrowest of margins. Reynaud wanted a more active war — in Scandinavia, and even against the Soviet oil fields of the Caucasus that fed Germany — but his cabinet was divided, and Daladier stayed on as defence minister. In Britain, too, Chamberlain’s government faced mounting criticism for its passive conduct of the war. On 28 March the Allied Supreme War Council agreed that neither country would make a separate peace, and decided to mine Norwegian waters in early April.",
              tr: "Finlandiya’yı kurtaramamakla suçlanan Édouard Daladier 20 Mart’ta Fransa başbakanlığından istifa etti; ertesi gün yatıştırma politikasının enerjik eleştirmenlerinden Paul Reynaud’nun kurduğu hükûmet ilk güvenoyunu kıl payı aldı. Reynaud daha etkin bir savaş istiyordu — İskandinavya’da, hatta Almanya’yı besleyen Kafkasya’daki Sovyet petrol yataklarına karşı — ama kabinesi bölünmüştü ve Daladier savunma bakanı olarak hükûmette kaldı. İngiltere’de de Chamberlain hükûmeti savaşı edilgen yürüttüğü için giderek artan eleştirilerle karşılaşıyordu. 28 Mart’ta Müttefik Yüksek Savaş Konseyi iki ülkenin de ayrı barış yapmayacağını kararlaştırdı ve nisan başında Norveç karasularının mayınlanmasına karar verdi."
            },
            tags: ["dip", "west"]
          },
          {
            d: "30",
            h: { en: "Wang Jingwei’s collaborationist government in Nanjing", tr: "Nankin’de Wang Jingwei’nin işbirlikçi hükûmeti" },
            x: {
              en: "Wang Jingwei, once Sun Yat-sen’s closest disciple and Chiang Kai-shek’s great rival within the Nationalist Party, had fled Chongqing at the end of 1938, convinced that China could not win and must make peace with Japan. On 30 March he was installed in Nanjing at the head of a “Reorganised National Government” that flew the Nationalist flag and claimed to be the true government of China. In practice it was tightly controlled by the Japanese army, and Tokyo delayed its formal recognition until November. Most Chinese regarded Wang as a traitor, and his regime never won the popular support the Japanese had hoped for.",
              tr: "Bir zamanlar Sun Yat-sen’in en yakın öğrencisi ve Milliyetçi Parti içinde Çan Kay-şek’in büyük rakibi olan Wang Jingwei, Çin’in kazanamayacağına ve Japonya ile barış yapması gerektiğine inanarak 1938 sonunda Chongqing’den kaçmıştı. 30 Mart’ta Nankin’de, Milliyetçi bayrağı dalgalandıran ve Çin’in gerçek hükûmeti olduğunu ileri süren bir “Yeniden Düzenlenmiş Ulusal Hükûmet”in başına getirildi. Gerçekte bu hükûmet Japon ordusunun sıkı denetimi altındaydı ve Tokyo onu resmen tanımayı kasıma kadar erteledi. Çinlilerin çoğu Wang’ı hain saydı; rejimi Japonların umduğu halk desteğini hiçbir zaman kazanamadı."
            },
            tags: ["asia", "dip"]
          }
        ]
      },
      {
        m: 4,
        title: { en: "Norway Invaded", tr: "Norveç İşgal Ediliyor" },
        intro: {
          en: "On 9 April Germany seized Denmark in a morning and struck at every major port in Norway, beating the British by hours. At Narvik the Royal Navy destroyed ten German destroyers, but the Allied landings in central Norway ended in retreat. In the Soviet Union the murder of the Polish prisoners began, while in Türkiye a new law founded the Village Institutes.",
          tr: "9 Nisan’da Almanya Danimarka’yı bir sabah içinde ele geçirdi ve Norveç’in bütün büyük limanlarına saldırarak İngilizleri birkaç saatle geride bıraktı. Narvik’te Kraliyet Donanması on Alman muhribini yok etti, ama Müttefiklerin Orta Norveç’e çıkarmaları geri çekilmeyle sonuçlandı. Sovyetler Birliği’nde Polonyalı esirlerin katli başladı; Türkiye’de ise yeni bir yasa Köy Enstitülerini kurdu."
        },
        why: {
          en: "The Norwegian campaign secured Germany’s iron-ore route and gave it Atlantic bases for its submarines and aircraft — but it cost the German navy so dearly that it could not later support an invasion of Britain. Its failures brought down Chamberlain’s government in London. The Village Institutes, launched as Türkiye braced for war, were one of the boldest experiments in education of the century.",
          tr: "Norveç seferi Almanya’nın demir cevheri yolunu güvenceye aldı ve ona Atlas Okyanusu’nda denizaltıları ve uçakları için üsler kazandırdı; ama Alman donanmasına öyle pahalıya patladı ki donanma sonradan İngiltere’nin işgalini destekleyemeyecek duruma düştü. Seferdeki başarısızlıklar Londra’da Chamberlain hükûmetini devirdi. Türkiye savaşa hazırlanırken açılan Köy Enstitüleri ise yüzyılın eğitim alanındaki en cüretli deneylerinden biri oldu."
        },
        events: [
          {
            d: "3",
            h: { en: "The Katyn murders begin", tr: "Katyn katliamı başlıyor" },
            x: {
              en: "The first convoys left the camp at Kozelsk for the Katyn forest near Smolensk, where NKVD executioners shot the prisoners one by one and buried them in mass graves; the men from Ostashkov were killed at Kalinin (Tver) and buried at Mednoye, those from Starobelsk at Kharkiv, and thousands more in prisons in Ukraine and Belarus. By late May nearly 22,000 Polish citizens had been murdered, and on 13 April the NKVD deported some 60,000 of their family members to Kazakhstan. When the Germans found the graves at Katyn in 1943, Moscow blamed them. The Soviet Union admitted its guilt only in 1990.",
              tr: "İlk konvoylar Kozelsk kampından Smolensk yakınlarındaki Katyn Ormanı’na doğru yola çıktı; NKVD cellatları esirleri orada tek tek kurşuna dizip toplu mezarlara gömdü. Ostaşkov’dakiler Kalinin’de (Tver) öldürülüp Mednoye’ye gömüldü, Starobelsk’tekiler Harkov’da öldürüldü, Ukrayna ve Beyaz Rusya’daki hapishanelerde de binlercesi katledildi. 22.000’e yakın Polonya vatandaşı mayıs sonuna kadar öldürülmüştü; 13 Nisan’da NKVD kurbanların 60.000 kadar aile üyesini de Kazakistan’a sürdü. Almanlar 1943’te Katyn’deki mezarları bulduğunda Moskova suçu onlara attı; Sovyetler Birliği suçunu ancak 1990’da kabul etti."
            },
            tags: ["east"]
          },
          {
            d: "8",
            h: { en: "The Glowworm rams the Admiral Hipper", tr: "Glowworm, Admiral Hipper’a bindiriyor" },
            x: {
              en: "As British destroyers laid mines off the Norwegian coast that morning, the destroyer Glowworm, separated from her group in a gale, ran into the German heavy cruiser Admiral Hipper, which was escorting troops towards Trondheim. Hopelessly outgunned and on fire, Lieutenant-Commander Gerard Roope turned his ship and rammed the cruiser, tearing a long gash in her side before Glowworm sank; the Germans picked up some of the survivors. Roope, who drowned, was awarded the Victoria Cross after the war, partly on the recommendation of the Hipper’s own captain. The same day the Polish submarine Orzeł sank the German transport Rio de Janeiro off southern Norway with soldiers in uniform aboard — a warning that went largely unheeded in Oslo and in London.",
              tr: "O sabah İngiliz muhripleri Norveç kıyısı açıklarına mayın döşerken, fırtınada grubundan kopan muhrip Glowworm, Trondheim’a asker taşıyan gemilere refakat eden Alman ağır kruvazörü Admiral Hipper ile karşılaştı. Ateş gücü bakımından umutsuzca geride kalan, alevler içindeki geminin komutanı Binbaşı Gerard Roope rotayı kırıp kruvazöre bindirdi ve onun bordasında uzun bir yarık açtı; Glowworm ardından battı, Almanlar hayatta kalanların bir kısmını sudan çıkardı. Boğularak ölen Roope’a savaştan sonra, kısmen Hipper’in kendi kaptanının önerisiyle Victoria Haçı verildi. Aynı gün Polonya denizaltısı Orzeł, Güney Norveç açıklarında üniformalı askerler taşıyan Alman nakliye gemisi Rio de Janeiro’yu batırdı; ne Oslo’da ne de Londra’da bu uyarıya gereken önem verildi."
            },
            tags: ["sea"]
          },
          {
            d: "9",
            h: { en: "Weserübung — Denmark and Norway invaded", tr: "Weserübung Harekâtı, Danimarka ve Norveç işgal ediliyor" },
            x: {
              en: "Before dawn German forces crossed into Denmark, which surrendered within hours to spare its people, and landed at Norway’s main ports from Kristiansand and Bergen to Trondheim and Narvik. In the Oslofjord the old guns and torpedoes of the Oscarsborg fortress sank the heavy cruiser Blücher, which carried the troops meant to seize the capital, and the seaborne force was held up; Oslo fell instead to airborne and air-landed troops flown in to Fornebu airfield. The delay allowed King Haakon VII, the government, the members of parliament and the country’s gold reserves to escape northwards, and the next day the king refused German demands to accept a puppet government. On the evening of the invasion the Norwegian fascist leader Vidkun Quisling had proclaimed himself prime minister on the radio — a coup so despised that his name became a byword for traitor.",
              tr: "Alman kuvvetleri şafaktan önce Danimarka’ya girdi — halkını korumak isteyen Danimarka birkaç saat içinde teslim oldu — ve Kristiansand ile Bergen’den Trondheim’a ve Narvik’e kadar Norveç’in başlıca limanlarına çıkarma yaptı. Oslofjord’da Oscarsborg kalesinin eski topları ve torpilleri, başkenti ele geçirecek askerleri taşıyan ağır kruvazör Blücher’i batırdı ve denizden gelen kuvvet yolda kaldı; Oslo ise Fornebu Havaalanı’na uçaklarla getirilen hava indirme birliklerinin eline düştü. Bu gecikme Kral VII. Haakon’un, hükûmetin, milletvekillerinin ve ülkenin altın rezervinin kuzeye kaçmasına imkân verdi; kral ertesi gün bir kukla hükûmeti tanıması yönündeki Alman taleplerini reddetti. İşgal akşamı Norveçli faşist lider Vidkun Quisling radyoda kendini başbakan ilan etmişti; darbe öylesine nefretle karşılandı ki adı “hain” sözcüğüyle eş anlamlı hâle geldi."
            },
            tags: ["west", "air", "sea"]
          },
          {
            d: "10",
            h: { en: "The first battle of Narvik", tr: "Birinci Narvik Muharebesi" },
            x: {
              en: "At dawn, in a snowstorm, five British destroyers under Captain Bernard Warburton-Lee slipped up the Ofotfjord and surprised the ten German destroyers that had landed troops at Narvik, sinking two of them and a number of supply ships. Two British destroyers were lost on the way out, and Warburton-Lee was mortally wounded; his was the first Victoria Cross of the war. The same day, far to the south, Royal Navy Skua dive-bombers flying from Orkney sank the German cruiser Königsberg in Bergen harbour — the first major warship ever sunk by air attack in war. The German navy was paying dearly for Norway.",
              tr: "Şafak vakti, kar fırtınası içinde, Albay Bernard Warburton-Lee komutasındaki beş İngiliz muhribi Ofotfjord’a sızdı ve Narvik’e asker çıkaran on Alman muhribini gafil avlayarak ikisini ve birkaç ikmal gemisini batırdı. Çıkışta iki İngiliz muhribi yitirildi, Warburton-Lee ölümcül biçimde yaralandı; savaşın ilk Victoria Haçı onun oldu. Aynı gün çok daha güneyde, Orkney’den kalkan Kraliyet Donanması’nın Skua pike bombardıman uçakları Bergen limanında Alman kruvazörü Königsberg’i batırdı; savaş tarihinde hava saldırısıyla batırılan ilk büyük savaş gemisiydi bu. Alman donanması Norveç’in bedelini ağır ödüyordu."
            },
            tags: ["sea"]
          },
          {
            d: "13",
            h: { en: "The second battle of Narvik — the end of ten German destroyers", tr: "İkinci Narvik Muharebesi ve on Alman muhribinin sonu" },
            x: {
              en: "The battleship Warspite and nine destroyers steamed up the Ofotfjord and destroyed the eight remaining German destroyers, trapped at Narvik without fuel; some were sunk by gunfire and torpedoes, others scuttled by their crews, and the Warspite’s own floatplane sank a U-boat. With ten destroyers lost at Narvik in four days, the German navy had lost half its destroyer force. The German sailors joined General Eduard Dietl’s mountain troops ashore, and the struggle for Narvik went on by land. By the summer the German navy had only a handful of warships fit for action — a main reason why an invasion of Britain would later look impossible to its admirals.",
              tr: "Zırhlı Warspite ve dokuz muhrip Ofotfjord’a girerek yakıtsız kalıp Narvik’te sıkışan geri kalan sekiz Alman muhribini yok etti; bazıları top ateşi ve torpillerle batırıldı, bazılarını mürettebatı batırdı, Warspite’ın kendi deniz uçağı da bir denizaltıyı batırdı. Dört gün içinde Narvik’te on muhrip kaybeden Alman donanması, muhrip gücünün yarısını yitirmişti. Alman denizciler karada General Eduard Dietl’in dağ birliklerine katıldı ve Narvik için mücadele karada sürdü. Yaz geldiğinde Alman donanmasının savaşa hazır gemisi bir avuç kalmıştı; amirallerin ileride İngiltere’nin işgalini olanaksız görmesinin başlıca nedenlerinden biri buydu."
            },
            tags: ["sea"]
          },
          {
            d: "14",
            h: { en: "Allied landings in Norway end in retreat", tr: "Müttefiklerin Norveç çıkarmaları geri çekilmeyle bitiyor" },
            x: {
              en: "British and French troops, later joined by Poles, began landing at Harstad near Narvik on 14–15 April, and between 14 and 18 April at Namsos and Åndalsnes, north and south of Trondheim, hoping to retake Norway’s old royal capital. The expedition had been improvised in days — units arrived without artillery, anti-aircraft guns, skis or proper maps, and some of their equipment had been loaded on the wrong ships. German aircraft ruled the skies and bombed the landing ports into ruins, while German columns pushing up the valleys from Oslo defeated the Allied and Norwegian forces. By 3 May central Norway had been evacuated; only the fight for Narvik went on.",
              tr: "İngiliz ve Fransız birlikleri — onlara sonradan Polonyalılar da katılacaktı — 14–15 Nisan’da Narvik yakınlarındaki Harstad’a, 14–18 Nisan arasında da Norveç’in eski kraliyet başkenti Trondheim’ı geri almak umuduyla şehrin kuzeyindeki Namsos’a ve güneyindeki Åndalsnes’e çıkmaya başladı. Seferî kuvvet birkaç günde apar topar hazırlanmıştı; birlikler topçusuz, uçaksavarsız, kayaksız ve düzgün haritalar olmadan geldi, teçhizatın bir kısmı da yanlış gemilere yüklenmişti. Göklere hâkim olan Alman uçakları çıkarma limanlarını bombalayarak harabeye çevirdi, Oslo’dan vadiler boyunca ilerleyen Alman kolları da Müttefik ve Norveç kuvvetlerini yendi. 3 Mayıs’a kadar Orta Norveç boşaltıldı; yalnızca Narvik için mücadele sürüyordu."
            },
            tags: ["west"]
          },
          {
            d: "17",
            h: { en: "Türkiye founds the Village Institutes", tr: "Köy Enstitüleri kuruluyor" },
            x: {
              en: "The Grand National Assembly passed Law No. 3803, founding the Village Institutes — the brainchild of the educator İsmail Hakkı Tonguç, backed by Education Minister Hasan Âli Yücel. Gifted village children, girls as well as boys, were to spend five years at boarding schools in the countryside, learning to teach alongside farming, building, crafts, music and literature, and then return as teachers to villages where most people could not read or write. The students built many of the institutes with their own hands; by the late 1940s there were 21 of them, and they trained some 17,000 village teachers along with health workers and a remarkable generation of writers. In the same year Yücel set up a Translation Bureau to bring the classics of world literature into Turkish.",
              tr: "Büyük Millet Meclisi, eğitimci İsmail Hakkı Tonguç’un eseri olan ve Maarif Vekili Hasan Âli Yücel’in desteklediği Köy Enstitülerini kuran 3803 sayılı kanunu kabul etti. Köylerin yetenekli çocukları, kızlı erkekli, kırsaldaki yatılı okullarda beş yıl boyunca öğretmenliğin yanı sıra tarım, yapı işleri, zanaat, müzik ve edebiyat öğrenecek, sonra halkının çoğunun okuma yazma bilmediği köylere öğretmen olarak dönecekti. Enstitülerin pek çoğunu öğrenciler kendi elleriyle inşa etti; 1940’ların sonunda sayıları 21’i bulmuştu ve 17.000 kadar köy öğretmeninin yanında sağlık memurları ile dikkat çekici bir yazar kuşağı yetiştirdiler. Yücel aynı yıl dünya edebiyatının klasiklerini Türkçeye kazandıracak Tercüme Bürosu’nu da kurdu."
            },
            tags: ["tr", "home"]
          },
          {
            d: "30",
            h: { en: "The Łódź ghetto is sealed", tr: "Łódź gettosu dış dünyaya kapatılıyor" },
            x: {
              en: "The Germans closed the Łódź ghetto with barbed wire and guarded fences, shutting in some 160,000 Jews in about 4 square kilometres of mostly run-down housing, much of it without running water or sewers. Anyone who came near the fence could be shot. The ghetto’s Jewish council, headed by Mordechai Chaim Rumkowski, set out to make it indispensable to the German war economy through forced labour in workshops, believing that work would save lives. But food was deliberately kept below starvation level, and hunger, cold and epidemics soon began to claim thousands of lives.",
              tr: "Almanlar Łódź gettosunu dikenli tel ve nöbetçili çitlerle kapattı; 160.000 kadar Yahudi, çoğu harap ve büyük kısmında akarsu ya da kanalizasyon bulunmayan evlerden oluşan yaklaşık 4 kilometrekarelik bir alana hapsedildi. Çite yaklaşan herkes vurulabiliyordu. Mordechai Chaim Rumkowski başkanlığındaki Yahudi konseyi, çalışmanın hayat kurtaracağına inanarak atölyelerde zorla çalıştırma yoluyla gettoyu Alman savaş ekonomisi için vazgeçilmez kılmaya girişti. Ne var ki yiyecek bilerek açlık sınırının altında tutuluyordu; açlık, soğuk ve salgınlar kısa sürede binlerce insanın canını almaya başladı."
            },
            tags: ["hol"]
          }
        ]
      },
      {
        m: 5,
        title: { en: "The Storm in the West", tr: "Batıda Fırtına" },
        intro: {
          en: "On 10 May Germany attacked the Netherlands, Belgium, Luxembourg and France, and that evening Winston Churchill became Britain’s prime minister. German armour burst through the Ardennes, crossed the Meuse at Sedan and raced to the Channel, trapping the best Allied armies in Belgium. By the end of the month the British were evacuating their army from Dunkirk.",
          tr: "10 Mayıs’ta Almanya Hollanda’ya, Belçika’ya, Lüksemburg’a ve Fransa’ya saldırdı; aynı akşam Winston Churchill İngiltere başbakanı oldu. Alman zırhlı birlikleri Ardenler’i aşıp Sedan’da Meuse Nehri’ni geçti ve Manş kıyısına koşarak Müttefiklerin en iyi ordularını Belçika’da kapana kıstırdı. Ay sonunda İngilizler ordularını Dunkerque’den tahliye ediyordu."
        },
        why: {
          en: "In a few days the balance of power in Europe was overturned. The French army, thought the strongest in the world, was broken not by superior numbers but by speed, surprise and tanks and aircraft massed at a single point. Britain’s choice of Churchill, a leader who would not bargain with Hitler, proved decisive for everything that followed, and the burning of central Rotterdam showed civilians everywhere what the air war could mean.",
          tr: "Birkaç gün içinde Avrupa’daki güç dengesi alt üst oldu. Dünyanın en güçlüsü sayılan Fransız ordusu sayı üstünlüğüyle değil, hızla, baskınla ve tek bir noktada yoğunlaştırılan tanklar ve uçaklarla çökertildi. İngiltere’nin Hitler’le pazarlığa yanaşmayacak bir lider olarak Churchill’i seçmesi ardından gelen her şey için belirleyici oldu; Rotterdam’ın merkezinin yanıp kül olması ise hava savaşının siviller için ne anlama gelebileceğini bütün dünyaya gösterdi."
        },
        events: [
          {
            d: "10",
            h: { en: "Germany attacks in the west", tr: "Almanya batıda saldırıya geçiyor" },
            x: {
              en: "At dawn German forces invaded the Netherlands, Belgium and Luxembourg. Paratroopers and air-landed troops seized bridges and airfields around Rotterdam and The Hague, while some 80 glider-borne engineers landed on the roof of Belgium’s great fortress of Eben-Emael and silenced its guns; the garrison surrendered the next day. As planned, the best French armies and the British Expeditionary Force rushed north into Belgium to meet what they took to be the main blow. Unseen, meanwhile, the bulk of the German armour — more than 1,000 tanks — was threading through the forests of the Ardennes towards the Meuse; the Allies had more tanks overall, some 4,000 against about 2,400, but had spread them along the whole front.",
              tr: "Alman kuvvetleri şafak vakti Hollanda’yı, Belçika’yı ve Lüksemburg’u işgal etti. Paraşütçüler ve uçaklarla indirilen birlikler Rotterdam ve Lahey çevresindeki köprüleri ve havaalanlarını ele geçirdi; planörlerle inen 80 kadar istihkâm eri de Belçika’nın büyük Eben-Emael kalesinin çatısına konup toplarını susturdu, garnizon ertesi gün teslim oldu. Planlandığı gibi en iyi Fransız orduları ve İngiliz Seferî Kuvveti, ana darbe sandıkları saldırıyı karşılamak için kuzeye, Belçika’ya koştu. Bu arada Alman zırhlı gücünün büyük bölümü — binden fazla tank — kimseye görünmeden Ardenler’in ormanlarından Meuse’e doğru ilerliyordu; Müttefiklerin toplamda daha çok tankı vardı, yaklaşık 2.400’e karşı 4.000 kadar, ama bunları bütün cepheye dağıtmışlardı."
            },
            tags: ["west", "air"]
          },
          {
            d: "10",
            h: { en: "Churchill becomes prime minister", tr: "Churchill başbakan oluyor" },
            x: {
              en: "The Norway fiasco had doomed Chamberlain — in the Commons debate of 7–8 May the Conservative Leo Amery, quoting Cromwell, told him “In the name of God, go!”, and the government’s majority fell from over 200 to 81. On the evening of 10 May, with the German attack already under way, King George VI asked Winston Churchill, aged 65, to form a coalition government with Labour and the Liberals. On 13 May Churchill told the House of Commons, “I have nothing to offer but blood, toil, tears and sweat.” Many in his own party distrusted him, but from the first day he made one thing plain — Britain would fight on, whatever the cost.",
              tr: "Norveç fiyaskosu Chamberlain’in sonunu getirmişti; 7–8 Mayıs’taki Avam Kamarası görüşmelerinde Muhafazakâr milletvekili Leo Amery, Cromwell’in sözlerini aktararak ona “Tanrı aşkına, gidin!” diye seslendi ve hükûmetin çoğunluğu 200’ün üzerinden 81’e düştü. 10 Mayıs akşamı, Alman saldırısı çoktan başlamışken Kral VI. George, 65 yaşındaki Winston Churchill’den İşçi Partisi ve Liberallerle bir koalisyon hükûmeti kurmasını istedi. Churchill 13 Mayıs’ta Avam Kamarası’na şöyle seslendi — “Kan, zahmet, gözyaşı ve terden başka sunacak hiçbir şeyim yok.” Kendi partisinde pek çok kişi ona güvenmiyordu, ama ilk günden bir şeyi açıkça ortaya koydu; bedeli ne olursa olsun İngiltere savaşmayı sürdürecekti."
            },
            tags: ["dip", "home"]
          },
          {
            d: "13",
            h: { en: "The breakthrough at Sedan", tr: "Sedan’da yarma" },
            x: {
              en: "After three days threading through the Ardennes, General Heinz Guderian’s panzer corps reached the Meuse at Sedan, where the French had placed second-rate reserve divisions. All afternoon on 13 May waves of Stuka dive-bombers and other aircraft pounded the French positions; the noise and terror broke the defenders’ nerve more than the actual damage did, and German infantry crossed the river in rubber boats. By the next morning bridges were up and tanks were pouring across, while further north Erwin Rommel’s division had also crossed near Dinant. On 14 May British and French bombers attacked the Sedan bridges in desperation and were shot down in droves; the RAF’s light bomber force in France lost some 40 of the 71 aircraft it sent.",
              tr: "Ardenler’den üç günde geçen General Heinz Guderian’ın zırhlı kolordusu, Fransızların ikinci sınıf yedek tümenler yerleştirdiği Sedan’da Meuse Nehri’ne ulaştı. 13 Mayıs öğleden sonra boyunca Stuka pike bombardıman uçakları ve öteki uçaklar dalga dalga Fransız mevzilerini dövdü; savunanların sinirlerini asıl yıkan verilen hasardan çok gürültü ve dehşetti, Alman piyadesi de lastik botlarla nehri geçti. Ertesi sabah köprüler kurulmuş, tanklar karşı yakaya akıyordu; daha kuzeyde Erwin Rommel’in tümeni de Dinant yakınlarında nehri geçmişti. 14 Mayıs’ta İngiliz ve Fransız bombardıman uçakları çaresizlik içinde Sedan köprülerine saldırdı ve sürü hâlinde düşürüldü; RAF’ın Fransa’daki hafif bombardıman gücü gönderdiği 71 uçaktan 40 kadarını yitirdi."
            },
            tags: ["west", "air"]
          },
          {
            d: "14",
            h: { en: "Rotterdam is bombed; the Netherlands surrenders", tr: "Rotterdam bombalanıyor, Hollanda teslim oluyor" },
            x: {
              en: "With Dutch troops still holding the bridges in the heart of Rotterdam, the Germans threatened to destroy the city unless it surrendered. Surrender talks were under way when about 60 German bombers struck in the early afternoon; recall signals reached only part of the force, and the rest set the old city ablaze. Some 800–900 people were killed and about 80,000 left homeless. That evening, with Utrecht threatened with the same fate, the Dutch commander-in-chief, General Henri Winkelman, ordered his army to lay down its arms, and the surrender was signed the next morning; Queen Wilhelmina and her government had already reached London to carry on the war, and some 140,000 Jews in the Netherlands now lived under German rule.",
              tr: "Hollanda birlikleri Rotterdam’ın göbeğindeki köprüleri hâlâ tutarken Almanlar, şehir teslim olmazsa yok edileceği tehdidinde bulundu. Teslim görüşmeleri sürerken öğleden sonranın ilk saatlerinde 60 kadar Alman bombardıman uçağı saldırdı; geri çağırma işaretleri kuvvetin ancak bir kısmına ulaştı, geri kalanı eski şehri alevler içinde bıraktı. 800–900 kadar insan öldü, yaklaşık 80.000 kişi evsiz kaldı. Utrecht’in de aynı akıbetle tehdit edilmesi üzerine Hollanda Başkomutanı General Henri Winkelman aynı akşam ordusuna silah bırakma emri verdi, teslim belgesi de ertesi sabah imzalandı; Kraliçe Wilhelmina ile hükûmeti savaşı sürdürmek için Londra’ya çoktan varmıştı, Hollanda’daki 140.000 kadar Yahudi ise artık Alman yönetimi altında yaşıyordu."
            },
            tags: ["air", "west"]
          },
          {
            d: "14",
            h: { en: "Britain calls for Local Defence Volunteers", tr: "İngiltere Yerel Savunma Gönüllülerini çağırıyor" },
            x: {
              en: "Fearing German parachutists, the War Secretary, Anthony Eden, broadcast an appeal to men aged 17 to 65 who were not in the forces to join a new body, the Local Defence Volunteers. Within 24 hours some 250,000 had put their names down, and by the end of June well over a million — veterans of the last war, farm labourers, clerks and schoolboys, drilling at first with shotguns, pikes and broom handles. In July Churchill renamed them the Home Guard. Their military value was limited, but they freed the regular army for other tasks and embodied a nation’s resolve to resist invasion.",
              tr: "Alman paraşütçülerinden kaygılanan Savaş Bakanı Anthony Eden bir radyo konuşmasıyla, silah altında olmayan 17–65 yaş arası erkekleri yeni kurulan Yerel Savunma Gönüllülerine katılmaya çağırdı. Yirmi dört saat içinde 250.000 kadar kişi adını yazdırdı, haziran sonunda bu sayı bir milyonu çoktan aşmıştı; eski savaşın gazileri, tarım işçileri, kâtipler ve okul çocukları başlangıçta av tüfekleri, mızraklar ve süpürge saplarıyla talim yapıyordu. Churchill temmuzda onlara Ev Muhafızları (Home Guard) adını verdi. Askerî değerleri sınırlıydı; ama düzenli orduyu başka görevler için serbest bıraktılar ve bir milletin işgale direnme kararlılığının simgesi oldular."
            },
            tags: ["home"]
          },
          {
            d: "16",
            h: { en: "China loses a general; Japan’s bombers turn on Chongqing", tr: "Çin bir generalini yitiriyor, Japon uçakları Chongqing’e yöneliyor" },
            x: {
              en: "In Hubei province, where the Japanese had opened an offensive towards Yichang on the Yangtze at the beginning of May, General Zhang Zizhong was killed on 16 May while leading his troops in person — the highest-ranking Chinese officer to die in battle in the whole war. From 18 May Japanese navy and army aircraft began Operation 101, a campaign of repeated raids on Chiang Kai-shek’s wartime capital, Chongqing, that would go on into September. Sheltering in caves and tunnels dug into the city’s rocky hills, its people endured months of bombing, and thousands were killed. Yichang itself fell on 12 June, giving Japanese aircraft a base far closer to Chongqing.",
              tr: "Japonların mayıs başında Yangzi üzerindeki Yichang’a doğru taarruza geçtiği Hubei eyaletinde General Zhang Zizhong, 16 Mayıs’ta birliklerinin başında bizzat çarpışırken öldü; bütün savaş boyunca muharebede can veren en yüksek rütbeli Çinli subay oydu. 18 Mayıs’tan itibaren Japon deniz ve kara uçakları, Çan Kay-şek’in savaş dönemi başkenti Chongqing’e yönelik, eylüle kadar sürecek art arda baskınlardan oluşan 101 Harekâtı’nı başlattı. Şehrin kayalık tepelerine oyulmuş mağaralara ve tünellere sığınan halk aylarca bombalar altında yaşadı, binlerce kişi öldü. Yichang’ın kendisi 12 Haziran’da düştü ve Japon uçaklarına Chongqing’e çok daha yakın bir üs sağladı."
            },
            tags: ["asia", "air"]
          },
          {
            d: "20",
            h: { en: "The panzers reach the Channel", tr: "Alman tankları Manş kıyısına ulaşıyor" },
            x: {
              en: "Racing west along the Somme with hardly a pause, the 2nd Panzer Division reached the Channel coast near Abbeville on the evening of 20 May, just ten days after the offensive began. The Allied armies in Belgium — the BEF, the Belgian army and the best French divisions — were now cut off from the rest of France. Gamelin was replaced by the 73-year-old General Maxime Weygand, and on 21 May a British counter-attack at Arras briefly shook Rommel, but the German corridor held. On 24 May, with his tanks within sight of Dunkirk, Hitler approved a halt order from his army group commander, giving the Allies a precious breathing space.",
              tr: "Somme boyunca neredeyse hiç duraklamadan batıya koşan 2. Zırhlı Tümen, taarruzun başlamasından yalnızca on gün sonra, 20 Mayıs akşamı Abbeville yakınlarında Manş kıyısına ulaştı. Belçika’daki Müttefik orduları — İngiliz Seferî Kuvveti, Belçika ordusu ve en iyi Fransız tümenleri — artık Fransa’nın geri kalanından kopmuştu. Gamelin’in yerine 73 yaşındaki General Maxime Weygand getirildi; 21 Mayıs’ta Arras’taki bir İngiliz karşı saldırısı Rommel’i kısa bir süre sarstı, ama Alman koridoru dayandı. 24 Mayıs’ta, tankları Dunkerque’i görecek kadar yaklaşmışken Hitler ordular grubu komutanının durma emrini onayladı ve Müttefiklere paha biçilmez bir soluklanma fırsatı verdi."
            },
            tags: ["west"]
          },
          {
            d: "26",
            h: { en: "Operation Dynamo begins at Dunkirk", tr: "Dunkerque’de Dinamo Harekâtı başlıyor" },
            x: {
              en: "On the evening of 26 May the Admiralty ordered Operation Dynamo, the evacuation of the British Expeditionary Force from Dunkirk; London hoped to rescue perhaps 45,000 men. As the perimeter shrank, the Belgian army, its back to the sea, capitulated on King Leopold III’s orders on 28 May, while British and French rearguards fought on. Some soldiers who surrendered were murdered by SS troops — about 97 men of the Royal Norfolks at Le Paradis on 27 May, and some 80 British and French prisoners at Wormhoudt the next day. Destroyers, ferries, fishing boats and hundreds of little private craft crossed and recrossed the Channel under air attack, lifting men from the harbour mole and the beaches.",
              tr: "26 Mayıs akşamı Amirallik, İngiliz Seferî Kuvveti’nin Dunkerque’den tahliyesi için Dinamo Harekâtı emrini verdi; Londra belki 45.000 askeri kurtarabilmeyi umuyordu. Çember daralırken sırtı denize dayanan Belçika ordusu Kral III. Leopold’un emriyle 28 Mayıs’ta teslim oldu; İngiliz ve Fransız artçıları ise savaşmayı sürdürdü. Teslim olan askerlerin bir kısmı SS birliklerince katledildi — 27 Mayıs’ta Le Paradis’de Royal Norfolk alayından 97 kadar asker, ertesi gün Wormhoudt’ta 80 kadar İngiliz ve Fransız esir. Muhripler, feribotlar, balıkçı tekneleri ve yüzlerce küçük özel tekne hava saldırıları altında Manş’ı gidip gelerek askerleri liman mendireğinden ve kumsallardan aldı."
            },
            tags: ["west", "sea"]
          }
        ]
      },
      {
        m: 6,
        title: { en: "The Fall of France", tr: "Fransa’nın Çöküşü" },
        intro: {
          en: "The evacuation from Dunkirk saved some 338,000 Allied soldiers, but France itself could not be saved. Italy declared war, the Germans entered Paris on 14 June, and on 22 June France signed an armistice in the same railway carriage in which Germany had given in in 1918. In London de Gaulle called on the French to fight on; in Ankara, Türkiye declared itself non-belligerent.",
          tr: "Dunkerque’den tahliye yaklaşık 338.000 Müttefik askerini kurtardı ama Fransa’nın kendisi kurtarılamadı. İtalya savaş ilan etti, Almanlar 14 Haziran’da Paris’e girdi ve 22 Haziran’da Fransa, Almanya’nın 1918’de pes ettiği aynı vagonda mütareke imzaladı. Londra’da de Gaulle Fransızları savaşı sürdürmeye çağırdı; Ankara’da ise Türkiye savaş dışı olduğunu ilan etti."
        },
        why: {
          en: "The fall of France in six weeks was the greatest shock of the war — it left Britain alone, gave Germany the Atlantic coast and made Italy a belligerent in the Mediterranean. In France it opened the dark years of Vichy and collaboration, and of a resistance that began as a single voice on the radio. For Türkiye, the collapse of its French ally and Italy’s entry into the war changed everything, and Ankara chose caution.",
          tr: "Fransa’nın altı haftada çökmesi savaşın en büyük şokuydu; İngiltere’yi yalnız bıraktı, Almanya’ya Atlas Okyanusu kıyısını kazandırdı ve İtalya’yı Akdeniz’de savaşan bir güce dönüştürdü. Fransa’da Vichy’nin ve işbirliğinin karanlık yıllarını, radyodaki tek bir sesle başlayan bir direnişi başlattı. Türkiye için ise Fransız müttefikinin çöküşü ve İtalya’nın savaşa girmesi her şeyi değiştirdi; Ankara temkini seçti."
        },
        events: [
          {
            d: "4",
            h: { en: "Dunkirk — deliverance, and “we shall fight on the beaches”", tr: "Dunkerque’deki kurtuluş ve “kumsallarda savaşacağız”" },
            x: {
              en: "When the last ships left Dunkirk in the early hours of 4 June, some 338,000 soldiers had been brought to England, about 139,000 of them French; the French rearguards who held the perimeter to the end, some 40,000 men, were taken prisoner. The British army had left behind nearly all its heavy equipment — some 2,500 guns and more than 60,000 vehicles — and the RAF had lost heavily over the beaches. That afternoon Churchill warned the Commons that “wars are not won by evacuations”, but vowed that “…we shall fight on the beaches, we shall fight on the landing grounds, we shall fight in the fields and in the streets, we shall fight in the hills; we shall never surrender…” Britain celebrated a miracle of deliverance; France felt it had been abandoned.",
              tr: "Son gemiler 4 Haziran’ın ilk saatlerinde Dunkerque’den ayrıldığında, 139.000 kadarı Fransız olmak üzere yaklaşık 338.000 asker İngiltere’ye taşınmıştı; çemberi sonuna dek tutan 40.000 kadar Fransız artçısı ise esir düştü. İngiliz ordusu ağır teçhizatının neredeyse tamamını — 2.500 kadar top ve 60.000’i aşkın taşıt — geride bırakmıştı, kumsalların üzerinde RAF da ağır kayıplar vermişti. O öğleden sonra Churchill Avam Kamarası’nda “Savaşlar tahliyelerle kazanılmaz” uyarısını yaptı, ama ardından şu sözü verdi — “…kumsallarda savaşacağız, iniş alanlarında savaşacağız, tarlalarda ve sokaklarda savaşacağız, tepelerde savaşacağız; asla teslim olmayacağız…” İngiltere bir kurtuluş mucizesini kutladı; Fransa ise terk edildiğini hissetti."
            },
            tags: ["west", "sea"]
          },
          {
            d: "8–17",
            h: { en: "Evacuations at a price — the Glorious and the Lancastria", tr: "Pahalıya mal olan tahliyeler, Glorious ve Lancastria" },
            x: {
              en: "With France collapsing, the Allies gave up Narvik, which they had finally taken on 28 May, and pulled their troops out of northern Norway; King Haakon VII sailed for Britain on 7 June, and the Norwegian army laid down its arms on 10 June. On 8 June the German battleships Scharnhorst and Gneisenau caught the aircraft carrier Glorious and her two escorting destroyers, Ardent and Acasta, in the Norwegian Sea and sank all three; more than 1,500 men died, although a torpedo from the Acasta damaged the Scharnhorst. On 17 June, off Saint-Nazaire, German bombers sank the liner Lancastria, crammed with soldiers and civilians escaping from western France; estimates of the dead run from about 3,000 to well over 5,000, the greatest loss of life on a single British ship. The government kept the news from the public for weeks, fearing its effect on morale.",
              tr: "Fransa çökerken Müttefikler, 28 Mayıs’ta nihayet ele geçirdikleri Narvik’ten vazgeçip birliklerini Kuzey Norveç’ten çekti; Kral VII. Haakon 7 Haziran’da İngiltere’ye doğru yola çıktı, Norveç ordusu da 10 Haziran’da silah bıraktı. 8 Haziran’da Alman zırhlıları Scharnhorst ve Gneisenau, Norveç Denizi’nde uçak gemisi Glorious’u ve ona eşlik eden Ardent ile Acasta muhriplerini yakalayıp üçünü de batırdı; 1.500’ü aşkın denizci öldü, ama Acasta’nın attığı bir torpil Scharnhorst’u yaraladı. 17 Haziran’da Saint-Nazaire açıklarında Alman bombardıman uçakları, Batı Fransa’dan kaçan askerler ve sivillerle tıka basa dolu yolcu gemisi Lancastria’yı batırdı; ölü sayısına ilişkin tahminler 3.000 dolayından 5.000’in çok üzerine kadar uzanıyor ve bu, tek bir İngiliz gemisinde yaşanmış en büyük can kaybıdır. Hükûmet, moralleri bozar korkusuyla felaketin haberini haftalarca kamuoyundan sakladı."
            },
            tags: ["sea"]
          },
          {
            d: "10",
            h: { en: "Italy declares war", tr: "İtalya savaş ilan ediyor" },
            x: {
              en: "From the balcony of the Palazzo Venezia in Rome, Mussolini told a crowd that Italy would be at war with Britain and France from the next day; he believed the war was nearly over and, as he reportedly told his chief of staff, that a few thousand Italian dead would buy him a seat at the peace conference. In Charlottesville, Virginia, Roosevelt said that the hand that held the dagger had struck it into the back of its neighbour. Italy’s attack in the Alps began in earnest only on 21 June and made little headway against a much smaller French force. Mussolini’s entry carried the war to the Mediterranean, Egypt and East Africa — and put Türkiye’s treaty obligations to the test.",
              tr: "Roma’daki Venedik Sarayı’nın balkonundan kalabalığa seslenen Mussolini, İtalya’nın ertesi günden itibaren İngiltere ve Fransa ile savaş hâlinde olacağını duyurdu; savaşın neredeyse bittiğine inanıyor, kurmay başkanına söylediği rivayet edildiği gibi, birkaç bin İtalyan ölüsünün kendisine barış masasında bir sandalye kazandıracağını düşünüyordu. Virginia’daki Charlottesville’de Roosevelt, hançeri elinde tutan elin onu komşusunun sırtına sapladığını söyledi. İtalya’nın Alpler’deki saldırısı ancak 21 Haziran’da ciddi biçimde başladı ve çok daha küçük bir Fransız kuvvetine karşı pek ilerleyemedi. Mussolini’nin savaşa girmesi savaşı Akdeniz’e, Mısır’a ve Doğu Afrika’ya taşıdı; Türkiye’nin antlaşma yükümlülükleri de böylece sınava girdi."
            },
            tags: ["med", "dip"]
          },
          {
            d: "14",
            h: { en: "The Germans enter Paris", tr: "Almanlar Paris’e giriyor" },
            x: {
              en: "Declared an open city to spare it from destruction, Paris was entered without a fight on the morning of 14 June by German troops, who hung their flags from the Eiffel Tower and the Arc de Triomphe and paraded down the Champs-Élysées. About two-thirds of its people had fled in the great exodus that put some 6–10 million French and Belgian civilians on the roads of France, where they were strafed from the air and tangled with retreating soldiers. The government had already left for Tours and then Bordeaux. At dawn on 23 June Hitler made a three-hour tour of the empty capital — his only visit to Paris.",
              tr: "Yıkımdan korumak için açık şehir ilan edilen Paris’e 14 Haziran sabahı Alman birlikleri çatışmasız girdi; bayraklarını Eyfel Kulesi’ne ve Zafer Takı’na astılar, Champs-Élysées’de geçit töreni yaptılar. Şehrin halkının aşağı yukarı üçte ikisi, 6–10 milyon Fransız ve Belçikalı sivili Fransa’nın yollarına döken büyük göç dalgasıyla kaçmıştı; yollarda geri çekilen askerlere karışan bu kalabalıklar havadan makineli tüfek ateşine tutuldu. Hükûmet önce Tours’a, sonra Bordeaux’ya taşınmıştı. 23 Haziran şafağında Hitler boşalmış başkentte üç saatlik bir gezi yaptı; Paris’e tek ziyareti buydu."
            },
            tags: ["west"]
          },
          {
            d: "14",
            h: { en: "The first prisoners arrive at Auschwitz", tr: "İlk tutuklular Auschwitz’e ulaşıyor" },
            x: {
              en: "The same day, 728 Polish political prisoners — young men accused of trying to join the Polish army abroad, members of the resistance, students, and a few Jews among them — were brought from the prison at Tarnów to a new concentration camp set up in old army barracks outside the town of Oświęcim, which the Germans called Auschwitz. Himmler had ordered the camp in April to hold and terrorise Poles from Silesia and the General Government, and its first commandant was Rudolf Höss. In its first year and a half thousands of Poles died there of hunger, beatings, disease and executions. From 1942 Auschwitz would become the largest of the Nazi killing sites, where about 1.1 million people were murdered, most of them Jews; in Poland, 14 June is today the national day of remembrance for the victims of the German concentration and death camps.",
              tr: "Aynı gün, Tarnów hapishanesinden getirilen 728 Polonyalı siyasi tutuklu — yurt dışındaki Polonya ordusuna katılmaya çalışmakla suçlanan genç erkekler, direniş üyeleri, öğrenciler ve aralarında birkaç Yahudi — Almanların Auschwitz dediği Oświęcim kasabasının dışında eski kışlalara kurulan yeni bir toplama kampına ulaştı. Kampın kurulmasını, Silezya’dan ve Genel Valilik’ten getirilecek Polonyalıları tutup yıldırmak amacıyla Himmler nisanda emretmişti; ilk komutanı Rudolf Höss’tü. İlk bir buçuk yılında binlerce Polonyalı burada açlıktan, dayaktan, hastalıktan ve infazlarla öldü. 1942’den itibaren Auschwitz, çoğu Yahudi yaklaşık 1,1 milyon insanın öldürüldüğü en büyük Nazi katliam merkezine dönüşecekti; Polonya’da 14 Haziran bugün Alman toplama ve ölüm kamplarının kurbanlarını anma günüdür."
            },
            tags: ["hol"]
          },
          {
            d: "17–18",
            h: { en: "Pétain asks for an armistice; de Gaulle and Churchill answer", tr: "Pétain mütareke istiyor, de Gaulle ve Churchill karşılık veriyor" },
            x: {
              en: "Reynaud resigned on the evening of 16 June, and the next day his successor, the 84-year-old Marshal Philippe Pétain, hero of Verdun, told the French by radio that the fighting must stop and that he had asked the enemy for terms. On 18 June Charles de Gaulle — a little-known brigadier general and, until two days earlier, a junior minister for war, who had flown to London — broadcast on the BBC an appeal that few heard at the time — “Whatever happens, the flame of French resistance must not and shall not die.” The same day Churchill told the Commons that if the British Empire lasted a thousand years, men would still say of these days, “…This was their finest hour.”",
              tr: "Reynaud 16 Haziran akşamı istifa etti; ertesi gün yerine geçen, Verdun kahramanı 84 yaşındaki Mareşal Philippe Pétain radyodan Fransızlara çatışmanın durması gerektiğini ve düşmandan şartlarını sorduğunu bildirdi. 18 Haziran’da, Londra’ya uçmuş olan, pek tanınmayan bir tuğgeneral ve iki gün öncesine dek savunma müsteşarı olan Charles de Gaulle, BBC’den o gün pek az kişinin duyduğu bir çağrı yaptı — “Ne olursa olsun, Fransız direnişinin alevi sönmemelidir ve sönmeyecektir.” Aynı gün Churchill Avam Kamarası’nda, Britanya İmparatorluğu bin yıl yaşasa bile insanların bu günler için şöyle diyeceğini söyledi — “…Bu, onların en şanlı saatiydi.”"
            },
            tags: ["dip", "west"]
          },
          {
            d: "22",
            h: { en: "The armistice in the forest of Compiègne", tr: "Compiègne Ormanı’nda mütareke" },
            x: {
              en: "Hitler chose the place with care — the clearing at Rethondes in the forest of Compiègne, where Germany had signed the armistice of November 1918, and the very same railway carriage, brought out of its museum. The French delegation under General Charles Huntziger signed in the evening. Germany would occupy the north and the whole Atlantic coast, about three-fifths of the country, and France would pay the costs of the occupation, while the roughly 1.8 million French soldiers taken prisoner would stay in captivity, most of them in camps in Germany. The unoccupied south was left to Pétain’s government, soon based in the spa town of Vichy, and after a separate armistice with Italy the guns fell silent at 12.35 a.m. on 25 June.",
              tr: "Hitler yeri özenle seçmişti; Almanya’nın Kasım 1918 mütarekesini imzaladığı Compiègne Ormanı’ndaki Rethondes açıklığı ve müzesinden çıkarılan aynı vagon. General Charles Huntziger başkanlığındaki Fransız heyeti imzayı akşam saatlerinde attı. Almanya ülkenin kuzeyini ve bütün Atlas Okyanusu kıyısını, yani yaklaşık beşte üçünü işgal edecek, Fransa işgal masraflarını ödeyecekti; esir düşen 1,8 milyon kadar Fransız askeri ise tutsak kalacak, çoğu Almanya’daki kamplarda tutulacaktı. İşgal edilmeyen güney, kısa süre sonra kaplıca kasabası Vichy’ye yerleşecek olan Pétain hükûmetine bırakıldı; İtalya ile ayrı bir mütareke imzalandıktan sonra silahlar 25 Haziran’da saat 00.35’te sustu."
            },
            tags: ["west", "dip"]
          },
          {
            d: "26",
            h: { en: "Türkiye declares itself non-belligerent", tr: "Türkiye savaş dışı olduğunu ilan ediyor" },
            x: {
              en: "Italy’s entry into the war had, on paper, triggered Türkiye’s obligation under the 1939 treaty to help Britain and France in the Mediterranean. But with France collapsing, Italian forces in the Dodecanese just off the Anatolian coast and the Soviet Union watching the Straits, Ankara invoked Protocol No. 2 — the risk of conflict with the USSR — and on 26 June Prime Minister Refik Saydam formally announced that Türkiye would remain non-belligerent, an ally in name but not at war. Britain, fighting alone and unable to send arms, did not press the point; a Türkiye that stayed out of the war still stood as a barrier between the Axis and the oil of the Middle East and the Suez Canal. It was the start of what historians call Türkiye’s “active neutrality” — President İnönü kept a large army mobilised at heavy cost to the economy, and offered everyone friendship but no one war.",
              tr: "İtalya’nın savaşa girmesi, kâğıt üzerinde Türkiye’nin 1939 antlaşmasından doğan, İngiltere ve Fransa’ya Akdeniz’de yardım etme yükümlülüğünü işletmişti. Ne var ki Fransa çökerken, Anadolu kıyısının hemen açığındaki Oniki Ada’da İtalyan kuvvetleri bulunurken ve Sovyetler Birliği Boğazları gözlerken Ankara, Sovyetlerle çatışma tehlikesini öngören 2 Numaralı Protokol’e dayandı ve 26 Haziran’da Başbakan Refik Saydam, Türkiye’nin savaş dışı kalacağını resmen açıkladı; Türkiye kâğıt üzerinde müttefikti ama savaşta değildi. Tek başına savaşan ve silah gönderemeyen İngiltere üstelemedi; savaşın dışında kalan bir Türkiye, Mihver ile Orta Doğu petrolü ve Süveyş Kanalı arasında bir set olmayı sürdürüyordu. Tarihçilerin “etkin tarafsızlık” dediği politikanın başlangıcıydı bu; Cumhurbaşkanı İnönü ekonomiye ağır bir yük olmasına rağmen büyük bir orduyu silah altında tuttu, herkese dostluk sundu ama kimseye savaş sözü vermedi."
            },
            tags: ["tr", "dip"]
          }
        ]
      },
      {
        m: 7,
        title: { en: "Britain Alone", tr: "Yapayalnız Britanya" },
        intro: {
          en: "Britain, now alone, opened fire on the French squadron at Mers-el-Kébir rather than risk it falling into German hands, and the Battle of Britain began over the Channel. In Vichy the French parliament handed Pétain full powers, while the Soviet Union swallowed the Baltic states. At the end of the month Hitler told his generals that he would attack the Soviet Union in 1941.",
          tr: "Artık yalnız kalan İngiltere, Alman eline geçme tehlikesini göze almaktansa Mers-el-Kébir’deki Fransız filosuna ateş açtı; Manş üzerinde Britanya Muharebesi başladı. Vichy’de Fransız parlamentosu Pétain’e tam yetki verirken Sovyetler Birliği Baltık devletlerini yuttu. Ay sonunda Hitler generallerine 1941’de Sovyetler Birliği’ne saldıracağını söyledi."
        },
        why: {
          en: "Mers-el-Kébir convinced the world, and above all Roosevelt, that Britain would fight on with utter ruthlessness. With France gone, Germany’s submarines moved to the Atlantic ports and the war at sea entered a far more dangerous phase. And Hitler’s decision of 31 July, to destroy the Soviet Union before Britain was beaten, set the course that would decide the war.",
          tr: "Mers-el-Kébir dünyayı, özellikle de Roosevelt’i, İngiltere’nin savaşı gözünü kırpmadan sürdüreceğine inandırdı. Fransa’nın savaştan çekilmesiyle Alman denizaltıları Atlas Okyanusu limanlarına yerleşti ve deniz savaşı çok daha tehlikeli bir evreye girdi. Hitler’in 31 Temmuz’da aldığı, İngiltere yenilmeden Sovyetler Birliği’ni yok etme kararı ise savaşın sonucunu belirleyecek yolu çizdi."
        },
        events: [
          {
            d: "3",
            h: { en: "Mers-el-Kébir — Britain turns its guns on the French fleet", tr: "Mers-el-Kébir’de İngiltere toplarını Fransız filosuna çeviriyor" },
            x: {
              en: "Fearing that the powerful French fleet might end up in German or Italian hands despite the armistice, Churchill ordered Operation Catapult. At Mers-el-Kébir near Oran, in Algeria, Admiral James Somerville’s Force H offered the French squadron a choice — join the British, sail to a British or distant port, or scuttle — and when the talks failed it opened fire late in the afternoon. The battleship Bretagne blew up and capsized and other ships were badly damaged; 1,297 French sailors were killed, though the battleship Strasbourg escaped to Toulon. French warships in British ports were seized the same day and Vichy broke off relations with London, but the world had seen that Britain meant to fight on, whatever the cost.",
              tr: "Mütarekeye rağmen güçlü Fransız filosunun Alman ya da İtalyan eline geçebileceğinden korkan Churchill, Mancınık Harekâtı’nı emretti. Cezayir’de Oran yakınlarındaki Mers-el-Kébir’de Amiral James Somerville’in H Kuvveti Fransız filosuna bir seçim sundu — İngilizlere katılmak, bir İngiliz limanına ya da uzak bir limana gitmek veya gemilerini batırmak — ve görüşmeler sonuçsuz kalınca akşamüstü ateş açtı. Zırhlı Bretagne infilak edip alabora oldu, başka gemiler de ağır hasar gördü; 1.297 Fransız denizci öldü, ama zırhlı Strasbourg kaçıp Toulon’a ulaştı. Aynı gün İngiliz limanlarındaki Fransız savaş gemilerine el konuldu ve Vichy Londra ile ilişkilerini kesti; ama dünya İngiltere’nin bedeli ne olursa olsun savaşmayı sürdüreceğini görmüştü."
            },
            tags: ["sea", "med"]
          },
          {
            d: "7",
            h: { en: "U-boats move into French Atlantic ports", tr: "Alman denizaltıları Fransa’nın Atlas Okyanusu limanlarına yerleşiyor" },
            x: {
              en: "On 7 July U-30 — the boat that had sunk the Athenia — put into Lorient in Brittany, the first German submarine to use a French base. From Lorient, Brest, Saint-Nazaire, La Rochelle and Bordeaux the U-boats could reach the Atlantic convoy routes without the long and dangerous passage around Scotland, and stay far longer on patrol. With the Royal Navy’s destroyers held back in home waters against invasion and the convoys thinly escorted, their crews began what they called “the happy time”, sinking more than 200,000 tons of Allied shipping in most months of the second half of 1940. Their commander, Karl Dönitz, later moved his headquarters to Kernevel, near Lorient.",
              tr: "7 Temmuz’da Athenia’yı batıran denizaltı U-30, Bretanya’daki Lorient limanına girdi; bir Fransız üssünü kullanan ilk Alman denizaltısıydı bu. Lorient’dan, Brest’ten, Saint-Nazaire’den, La Rochelle’den ve Bordeaux’dan çıkan denizaltılar İskoçya’nın çevresini dolaşan uzun ve tehlikeli yola girmeden Atlas Okyanusu’ndaki konvoy yollarına ulaşabiliyor, devriyede çok daha uzun süre kalabiliyordu. Kraliyet Donanması’nın muhripleri işgale karşı yurt sularında tutulurken ve konvoylara ancak zayıf refakat verilebilirken denizaltı mürettebatları “mutlu zaman” dedikleri döneme girdi; 1940’ın ikinci yarısında çoğu ay 200.000 tonu aşkın Müttefik gemisi batırdılar. Komutanları Karl Dönitz de karargâhını sonradan Lorient yakınlarındaki Kernevel’e taşıdı."
            },
            tags: ["sea"]
          },
          {
            d: "10",
            h: { en: "The Battle of Britain begins", tr: "Britanya Muharebesi başlıyor" },
            x: {
              en: "British historians date the start of the Battle of Britain to 10 July, when the Luftwaffe began heavy attacks on Channel convoys and south-coast ports — the Germans called it the “Kanalkampf” — to draw the RAF’s fighters into battle. Air Chief Marshal Sir Hugh Dowding’s Fighter Command had some 600–700 serviceable Hurricanes and Spitfires, facing German air fleets of more than 2,500 bombers and fighters based in France, Belgium, the Netherlands and Norway. Britain’s great advantage was an integrated defence system — a chain of radar stations along the coast, the Observer Corps, and operations rooms that plotted every raid and guided fighters to meet it. British factories, driven on by Lord Beaverbrook, were building fighters faster than Germany, and in a famous appeal housewives were asked to give up their aluminium pots and pans for Spitfires.",
              tr: "İngiliz tarihçiler Britanya Muharebesi’nin başlangıcını, Luftwaffe’nin RAF’ın av uçaklarını savaşa çekmek için Manş’taki konvoylara ve güney kıyısındaki limanlara ağır saldırılara başladığı 10 Temmuz olarak kabul eder; Almanlar buna “Kanalkampf” (Kanal Savaşı) diyordu. Hava Orgenerali Sir Hugh Dowding’in Av Komutanlığı’nın kullanılabilir 600–700 Hurricane ve Spitfire uçağı vardı; karşısında ise Fransa’da, Belçika’da, Hollanda’da ve Norveç’te konuşlanmış 2.500’ü aşkın bombardıman ve av uçağından oluşan Alman hava filoları duruyordu. İngiltere’nin büyük üstünlüğü bütünleşik bir savunma sistemiydi — kıyı boyunca uzanan bir radar istasyonları zinciri, Gözlemci Kolordusu ve her baskını haritada izleyip av uçaklarını ona yönlendiren harekât odaları. Lord Beaverbrook’un kamçıladığı İngiliz fabrikaları Almanya’dan daha hızlı av uçağı üretiyordu; ünlü bir çağrıyla ev hanımlarından Spitfire’lar için alüminyum tencere ve tavalarını bağışlamaları istendi."
            },
            tags: ["air", "home"]
          },
          {
            d: "10",
            h: { en: "The French Republic votes itself out of existence", tr: "Fransız Cumhuriyeti kendi sonunu oyluyor" },
            x: {
              en: "Meeting in the casino of the spa town of Vichy, the French parliament voted by 569 to 80 to give Marshal Pétain full powers, including the right to draw up a new constitution; the next day he proclaimed himself “Head of the French State”, and the Third Republic, born in 1870, was dead. Pétain promised a “National Revolution” under the motto “Work, Family, Fatherland” in place of “Liberty, Equality, Fraternity”. His deputy, Pierre Laval, pressed for close collaboration with Germany. The 80 deputies and senators who voted no became symbols of honour in a defeated country.",
              tr: "Kaplıca kasabası Vichy’nin gazinosunda toplanan Fransız parlamentosu, Mareşal Pétain’e yeni bir anayasa hazırlama hakkı da dâhil olmak üzere tam yetki verilmesini 80’e karşı 569 oyla kabul etti; ertesi gün Pétain kendini “Fransız Devleti Başkanı” ilan etti ve 1870’te doğan Üçüncü Cumhuriyet can verdi. Pétain, “Özgürlük, Eşitlik, Kardeşlik” yerine “Çalışma, Aile, Vatan” şiarıyla bir “Ulusal Devrim” vaat etti. Yardımcısı Pierre Laval Almanya ile sıkı bir işbirliği için bastırıyordu. Hayır oyu veren 80 milletvekili ve senatör, yenilmiş bir ülkede onurun simgeleri oldu."
            },
            tags: ["dip", "west"]
          },
          {
            d: "16",
            h: { en: "Hitler orders Sea Lion — and appeals to “reason”", tr: "Hitler Deniz Aslanı’nı emrediyor ve “akla” çağrı yapıyor" },
            x: {
              en: "In Directive No. 16 Hitler ordered preparations for Operation Sea Lion, a landing in southern England, on condition that the Luftwaffe first won command of the air; the German navy, crippled off Norway, warned that it could barely protect a crossing. On 19 July, at a triumphal Reichstag session in which he created twelve field marshals, Hitler made what he called a last appeal to reason to Britain. A BBC broadcaster rejected it within the hour, and on 22 July the Foreign Secretary, Lord Halifax, formally turned it down. Hitler had half expected Britain to give in; now he needed another way to end the war in the west.",
              tr: "Hitler 16 Numaralı Direktif’le, Luftwaffe’nin önce hava hâkimiyetini kazanması şartıyla, Güney İngiltere’ye bir çıkarma olan Deniz Aslanı Harekâtı’na hazırlanılmasını emretti; Norveç açıklarında ağır yara alan Alman donanması bir geçişi ancak güçlükle koruyabileceği uyarısında bulundu. 19 Temmuz’da on iki generali mareşalliğe yükselttiği görkemli bir Reichstag oturumunda Hitler, İngiltere’ye “akla son bir çağrı” diye nitelediği bir sesleniş yaptı. Bir BBC sunucusu çağrıyı bir saat içinde reddetti, 22 Temmuz’da da Dışişleri Bakanı Lord Halifax resmen geri çevirdi. İngiltere’nin pes etmesini yarı yarıya bekleyen Hitler’in, batıdaki savaşı bitirmek için artık başka bir yol bulması gerekiyordu."
            },
            tags: ["dip", "west"]
          },
          {
            d: "18",
            h: { en: "Britain closes the Burma Road", tr: "İngiltere Birmanya Yolu’nu kapatıyor" },
            x: {
              en: "Under heavy Japanese pressure, and with no strength to spare in Asia, Britain agreed to close the Burma Road — the mountain highway from Lashio in Burma to Kunming, now China’s main link with the outside world — to war supplies for three months from 18 July; France had already closed the railway from Hanoi in June. On 22 July Prince Fumimaro Konoe formed a new government in Tokyo, with the forceful Yosuke Matsuoka as foreign minister and General Hideki Tojo as war minister. Within days it adopted a policy of seizing the moment to expand into South-East Asia while Europe’s colonial powers were weak. For Chiang Kai-shek, cut off and short of everything, it was one of the darkest moments of the war.",
              tr: "Japonya’nın ağır baskısı altında ve Asya’ya ayıracak gücü kalmamış olan İngiltere, Birmanya’daki Lashio’dan Kunming’e uzanan ve artık Çin’in dış dünyayla başlıca bağlantısı olan dağ yolu Birmanya Yolu’nu 18 Temmuz’dan itibaren üç ay süreyle savaş malzemesine kapatmayı kabul etti; Fransa da Hanoi’den gelen demiryolunu haziranda kapatmıştı. 22 Temmuz’da Prens Fumimaro Konoe Tokyo’da, dışişleri bakanlığına sert mizaçlı Yosuke Matsuoka’yı, savaş bakanlığına General Hideki Tojo’yu getirdiği yeni bir hükûmet kurdu. Birkaç gün içinde bu hükûmet, Avrupa’nın sömürgeci devletleri zayıfken fırsatı değerlendirip Güneydoğu Asya’ya yayılma politikasını benimsedi. Her şeyden yoksun ve dünyadan kopmuş Çan Kay-şek için savaşın en karanlık anlarından biriydi bu."
            },
            tags: ["asia", "dip"]
          },
          {
            d: "21",
            h: { en: "The Baltic states are annexed by the Soviet Union", tr: "Baltık devletleri Sovyetler Birliği’nce ilhak ediliyor" },
            x: {
              en: "In mid-June, as France fell, Stalin had sent ultimatums to Lithuania, Latvia and Estonia and occupied all three; at the end of June he also forced Romania to give up Bessarabia and northern Bukovina. On 14–15 July the Baltic states held rigged elections with single lists of approved candidates, and on 21 July the new assemblies “asked” to join the USSR; they were formally annexed in early August. Arrests of politicians, officers and “class enemies” began at once, and in June 1941 tens of thousands of people were deported to Siberia. Most Western governments never recognised the annexations, and the three states regained their independence only in 1991.",
              tr: "Fransa düşerken, haziran ortasında Stalin Litvanya’ya, Letonya’ya ve Estonya’ya ültimatom verip üçünü de işgal etmişti; haziran sonunda Romanya’yı da Besarabya’yı ve Kuzey Bukovina’yı bırakmaya zorladı. 14–15 Temmuz’da Baltık devletlerinde yalnızca onaylı adayların yer aldığı tek listeli hileli seçimler yapıldı ve 21 Temmuz’da yeni meclisler SSCB’ye katılmayı “talep etti”; üç ülke ağustos başında resmen ilhak edildi. Siyasetçilerin, subayların ve “sınıf düşmanlarının” tutuklanmasına hemen başlandı, Haziran 1941’de de on binlerce kişi Sibirya’ya sürüldü. Batılı hükûmetlerin çoğu ilhakı hiçbir zaman tanımadı; üç devlet bağımsızlıklarına ancak 1991’de yeniden kavuştu."
            },
            tags: ["east", "dip"]
          },
          {
            d: "31",
            h: { en: "Hitler decides to attack the Soviet Union", tr: "Hitler Sovyetler Birliği’ne saldırmaya karar veriyor" },
            x: {
              en: "At a conference at his Berghof retreat in the Bavarian Alps, Hitler told his army leaders that Britain was holding out only because it hoped for help from Russia and America. If Russia were smashed, he argued, Britain’s last hope would vanish, and a Japan strengthened in the Far East would keep the United States busy. The army chief of staff, Franz Halder, recorded the decision in his diary — the attack would come in the spring of 1941 and aim to destroy the Soviet state in a campaign of about five months. Planning began at once, even as the Luftwaffe prepared its main offensive against Britain.",
              tr: "Bavyera Alpleri’ndeki Berghof konutunda yapılan bir toplantıda Hitler ordu komutanlarına, İngiltere’nin ancak Rusya’dan ve Amerika’dan yardım umduğu için direndiğini söyledi. Ona göre Rusya ezilirse İngiltere’nin son umudu da sönecek, Uzak Doğu’da güçlenen Japonya ise ABD’yi meşgul edecekti. Kara Kuvvetleri Kurmay Başkanı Franz Halder kararı günlüğüne kaydetti; saldırı 1941 ilkbaharında gelecek ve Sovyet devletini beş ay kadar sürecek bir seferle yok etmeyi hedefleyecekti. Luftwaffe İngiltere’ye karşı büyük taarruzuna hazırlanırken planlama hemen başladı."
            },
            tags: ["dip", "east"]
          }
        ]
      },
      {
        m: 8,
        title: { en: "The Few", tr: "Bir Avuç Pilot" },
        intro: {
          en: "The Luftwaffe threw its full weight against the RAF’s airfields and radar stations, and for weeks the outcome hung in the balance. Churchill paid tribute to the fighter pilots, “the Few”, and a stray raid on London brought British bombers to Berlin. Far away, Italy conquered British Somaliland, Chinese Communists launched their biggest offensive of the war, and in Kaunas a Japanese consul wrote visas that saved Jewish lives.",
          tr: "Luftwaffe bütün gücüyle RAF’ın havaalanlarına ve radar istasyonlarına yüklendi; sonuç haftalarca pamuk ipliğine bağlı kaldı. Churchill av pilotlarını, o “bir avuç” insanı onurlandırdı; Londra’ya yanlışlıkla atılan bombalar ise İngiliz bombardıman uçaklarını Berlin’e getirdi. Çok uzaklarda İtalya İngiliz Somalisi’ni fethetti, Çinli komünistler savaşın en büyük taarruzunu başlattı, Kaunas’ta ise bir Japon konsolosu Yahudilerin hayatını kurtaran vizeler yazdı."
        },
        why: {
          en: "August was the heart of the Battle of Britain — had Fighter Command been destroyed, an invasion might have followed. The bombing of Berlin enraged Hitler and helped turn the Luftwaffe from the RAF’s airfields to London, a fateful change. The Madagascar Plan showed that the Nazis were already planning to uproot millions of Jews, while acts of courage like Sugihara’s showed what individuals could still do to save lives.",
          tr: "Britanya Muharebesi’nin kalbi bu ayda atıyordu; Av Komutanlığı yok edilseydi ardından bir işgal gelebilirdi. Berlin’in bombalanması Hitler’i öfkelendirdi ve Luftwaffe’nin hedefini RAF havaalanlarından Londra’ya çevirmesine yol açtı; kader belirleyen bir değişiklikti bu. Madagaskar Planı Nazilerin milyonlarca Yahudiyi yerinden sökmeyi çoktan tasarladığını gösterirken Sugihara’nınki gibi cesaret örnekleri, tek tek insanların hayat kurtarmak için hâlâ neler yapabileceğini gösterdi."
        },
        events: [
          {
            d: "1–31",
            h: { en: "Sugihara’s visas", tr: "Sugihara’nın vizeleri" },
            x: {
              en: "In Kaunas, in Soviet-occupied Lithuania, thousands of Jewish refugees from Poland were desperate to escape before the borders closed. The Japanese consul, Chiune Sugihara, together with the Dutch consul Jan Zwartendijk, who issued papers naming the Dutch Caribbean island of Curaçao as a destination, gave them a way out; from late July and all through August Sugihara wrote by hand more than 2,000 transit visas through Japan, often against his government’s instructions, and reportedly went on signing as his train left the city in early September. Because many visas covered whole families, several thousand people were able to cross the Soviet Union on the Trans-Siberian railway to Japan, and many went on to the Americas, Palestine or Shanghai. Yad Vashem later honoured Sugihara as one of the Righteous Among the Nations.",
              tr: "Sovyet işgali altındaki Litvanya’nın Kaunas şehrinde, Polonya’dan kaçmış binlerce Yahudi mülteci sınırlar kapanmadan kurtulabilmek için çırpınıyordu. Japon konsolosu Chiune Sugihara, varış yeri olarak Hollanda’nın Karayipler’deki Curaçao adasını gösteren belgeler düzenleyen Hollanda konsolosu Jan Zwartendijk ile birlikte onlara bir çıkış yolu açtı; Sugihara temmuz sonundan başlayarak ağustos boyunca, çoğu zaman hükûmetinin talimatlarına aykırı olarak, Japonya üzerinden geçiş için elle 2.000’i aşkın vize yazdı ve anlatıldığına göre eylül başında treni şehirden ayrılırken bile imza atmayı sürdürdü. Vizelerin çoğu bütün aileleri kapsadığından birkaç bin kişi Trans-Sibirya demiryoluyla Sovyetler Birliği’ni geçip Japonya’ya ulaşabildi; pek çoğu oradan Amerika kıtasına, Filistin’e ya da Şanghay’a gitti. Yad Vaşem sonradan Sugihara’yı “Uluslar Arasında Dürüst İnsanlar” (Righteous Among the Nations) arasında saydı."
            },
            tags: ["hol", "dip"]
          },
          {
            d: "3",
            h: { en: "Italy conquers British Somaliland", tr: "İtalya İngiliz Somalisi’ni fethediyor" },
            x: {
              en: "From Italian East Africa some 25,000–35,000 Italian and colonial troops invaded the small British colony of Somaliland on the Gulf of Aden, defended by fewer than 5,000 British, Indian, African and Rhodesian soldiers. After a stubborn stand at the Tug Argan gap (11–15 August), the defenders were evacuated by sea from Berbera by 19 August. It was the only British colony the Italians ever conquered, and Mussolini hailed it as proof of his new empire’s power. It would be retaken within seven months.",
              tr: "İtalyan Doğu Afrikası’ndan hareket eden 25.000–35.000 kadar İtalyan ve sömürge askeri, Aden Körfezi kıyısındaki küçük İngiliz Somalisi sömürgesini işgal etti; sömürgeyi 5.000’den az İngiliz, Hintli, Afrikalı ve Rodezyalı asker savunuyordu. Tug Argan geçidindeki inatçı bir direnişin (11–15 Ağustos) ardından savunucular 19 Ağustos’a kadar Berbera’dan denizden tahliye edildi. İtalyanların fethettiği tek İngiliz sömürgesi buydu ve Mussolini onu yeni imparatorluğunun gücünün kanıtı olarak kutladı. Yedi ay içinde geri alınacaktı."
            },
            tags: ["med"]
          },
          {
            d: "13",
            h: { en: "Eagle Day — the Luftwaffe’s all-out assault", tr: "Kartal Günü ve Luftwaffe’nin topyekûn saldırısı" },
            x: {
              en: "Göring launched “Adlertag” (Eagle Day), the main offensive to destroy Fighter Command, with attacks on airfields, aircraft factories and radar stations along the south coast. On 15 August the Luftwaffe flew more sorties than on any other day of the battle and sent bombers from Norway and Denmark against north-east England, expecting its defences to have been stripped bare; they had not, and the Germans lost roughly twice as many aircraft as the RAF. On 18 August, remembered in Britain as “the Hardest Day”, the airfields at Kenley and Biggin Hill were badly hit. Day after day the young pilots of Fighter Command — Britons alongside Poles, Czechs, Canadians, New Zealanders and many others — flew several sorties each.",
              tr: "Göring, Av Komutanlığı’nı yok etmeye yönelik büyük taarruz olan “Adlertag”ı (Kartal Günü) güney kıyısı boyunca havaalanlarına, uçak fabrikalarına ve radar istasyonlarına yönelik saldırılarla başlattı. 15 Ağustos’ta Luftwaffe muharebenin başka hiçbir gününde olmadığı kadar sorti yaptı ve savunmasının boşaltıldığını umduğu Kuzeydoğu İngiltere’ye Norveç’ten ve Danimarka’dan bombardıman uçakları gönderdi; umduğu çıkmadı ve Almanlar RAF’ın kabaca iki katı uçak kaybetti. İngiltere’de “En Zor Gün” diye anılan 18 Ağustos’ta Kenley ve Biggin Hill havaalanları ağır darbe aldı. Av Komutanlığı’nın genç pilotları — İngilizlerle omuz omuza Polonyalılar, Çekler, Kanadalılar, Yeni Zelandalılar ve daha pek çok milletten havacı — gün be gün her biri birkaç sorti uçtu."
            },
            tags: ["air"]
          },
          {
            d: "15",
            h: { en: "The Madagascar Plan", tr: "Madagaskar Planı" },
            x: {
              en: "With France defeated and Britain seemingly about to make peace, officials in the German Foreign Office and in Adolf Eichmann’s section of the Reich Security Main Office drew up plans to deport the Jews of Europe — some four million people — to the French colony of Madagascar off East Africa, where they would be ruled by an SS police governor. The draft dated 15 August foresaw shipping about a million people a year for four years; Hitler and Himmler approved the idea in principle, and in the General Government Hans Frank put the building of ghettos on hold in expectation of it. The plan required control of the sea routes, and so the defeat of Britain, and it faded when the Battle of Britain was not won. Its logic — mass removal to a place where many would die — was a step on the road to genocide.",
              tr: "Fransa yenilmişken ve İngiltere barışa razı olacak gibi görünürken Alman Dışişleri Bakanlığındaki yetkililer ile Reich Güvenlik Ana Dairesi’nde Adolf Eichmann’ın şubesi, Avrupa Yahudilerini — dört milyon kadar insanı — Doğu Afrika açıklarındaki Fransız sömürgesi Madagaskar’a sürüp orada bir SS polis valisinin yönetimine bırakmayı öngören planlar hazırladı. 15 Ağustos tarihli taslak, dört yıl boyunca her yıl yaklaşık bir milyon insanın gemilerle taşınmasını öngörüyordu; Hitler ve Himmler fikri ilke olarak onayladı, Genel Valilik’te Hans Frank da bu beklentiyle getto kurma çalışmalarını askıya aldı. Plan deniz yollarının denetimini, dolayısıyla İngiltere’nin yenilgisini gerektiriyordu ve Britanya Muharebesi kazanılamayınca sönüp gitti. Ardındaki mantık, yani pek çoğunun öleceği bir yere toplu sürgün, soykırıma giden yolda bir basamaktı."
            },
            tags: ["hol"]
          },
          {
            d: "20",
            h: { en: "Churchill salutes “the Few”", tr: "Churchill o “bir avuç” insanı selamlıyor" },
            x: {
              en: "Reviewing the war in the House of Commons, Churchill paid tribute to the airmen of Fighter and Bomber Command in words that gave the battle its lasting image — “Never in the field of human conflict was so much owed by so many to so few.” He also announced that Britain would lease naval and air bases in its western Atlantic colonies to the United States, a first sign of the deal soon to be struck over American destroyers. The speech came at the moment of greatest danger, as German attacks on the fighter airfields were wearing Fighter Command down. The loss of experienced pilots, rather than of aircraft, was becoming the RAF’s gravest problem.",
              tr: "Avam Kamarası’nda savaşın genel bir değerlendirmesini yapan Churchill, Av ve Bombardıman komutanlıklarının havacılarını, muharebenin kalıcı imgesi hâline gelen sözlerle selamladı — “İnsanlığın çatışmalar tarihinde hiçbir zaman bu kadar çok kişi, bu kadar az kişiye bu kadar çok şey borçlu olmamıştı.” İngiltere’nin Atlas Okyanusu’nun batısındaki sömürgelerinde deniz ve hava üslerini ABD’ye kiralayacağını da açıkladı; bu, kısa süre sonra Amerikan muhripleri üzerine yapılacak anlaşmanın ilk işaretiydi. Konuşma, Alman saldırılarının av uçağı havaalanlarını yıprattığı, tehlikenin en büyük olduğu anda geldi. RAF’ın en ağır sorunu artık uçak değil, deneyimli pilot kaybıydı."
            },
            tags: ["air", "dip"]
          },
          {
            d: "20",
            h: { en: "The Hundred Regiments Offensive", tr: "Yüz Alay Taarruzu" },
            x: {
              en: "In north China the Communist Eighth Route Army under Peng Dehuai launched its largest offensive of the war, as more than a hundred regiments struck at the railways, roads, bridges, mines and fortified blockhouses by which the Japanese held the countryside of Shanxi, Hebei and neighbouring provinces. For weeks rail lines were cut, coal mines wrecked and Japanese garrisons overrun, and the offensive went on in several phases until early December. It was the Communists’ largest conventional operation of the entire war, and a propaganda triumph at a moment when China seemed isolated and Chiang’s armies were on the defensive. But it also showed the Japanese how strong the Communist base areas behind their lines had become — and they would take a terrible revenge.",
              tr: "Kuzey Çin’de Peng Dehuai komutasındaki komünist Sekizinci Yol Ordusu savaşın en büyük taarruzunu başlattı; yüzü aşkın alay, Japonların Shanxi, Hebei ve komşu eyaletlerin kırsalını ellerinde tuttukları demiryollarına, karayollarına, köprülere, madenlere ve tahkimatlı kulelere saldırdı. Haftalarca demiryolları kesildi, kömür madenleri tahrip edildi, Japon garnizonları basıldı; taarruz birkaç evre hâlinde aralık başına kadar sürdü. Bu, komünistlerin bütün savaş boyunca giriştikleri en büyük düzenli harekâttı ve Çin’in yalnız kaldığı, Çan’ın ordularının savunmaya çekildiği bir anda büyük bir propaganda zaferiydi. Ama aynı zamanda Japonlara, cephe gerisindeki komünist üs bölgelerinin ne kadar güçlendiğini de göstermişti; Japonların öcü korkunç olacaktı."
            },
            tags: ["asia"]
          },
          {
            d: "24",
            h: { en: "Bombs on London — and on Berlin", tr: "Londra’ya ve Berlin’e bombalar" },
            x: {
              en: "On the night of 24–25 August German bombers, apparently off course while aiming for oil depots and aircraft factories, dropped bombs on central London, against Hitler’s standing orders. Churchill ordered a reprisal, and the next night around 80 RAF bombers flew to Berlin; they did little damage, but the raids went on, and Berliners, whom Göring had assured that no enemy bomber would ever reach the Reich, were shaken. On 4 September Hitler told a cheering audience at the Berlin Sportpalast that Germany would answer by wiping out British cities. The quarrel over a few stray bombs helped turn the Luftwaffe from the RAF’s airfields to London — just when Fighter Command was most stretched.",
              tr: "24’ü 25 Ağustos’a bağlayan gece, petrol depolarını ve uçak fabrikalarını hedeflerken rotalarını şaşırdıkları anlaşılan Alman bombardıman uçakları, Hitler’in yürürlükteki emirlerine aykırı olarak Londra’nın merkezine bomba attı. Churchill misilleme emri verdi ve ertesi gece 80 kadar RAF bombardıman uçağı Berlin’e uçtu; pek hasar vermediler, ama baskınlar sürdü ve Göring’in hiçbir düşman uçağının Reich’a ulaşamayacağı güvencesine inanan Berlinliler sarsıldı. 4 Eylül’de Hitler Berlin Spor Sarayı’nda coşkulu bir kalabalığa Almanya’nın buna İngiliz şehirlerini silip süpürerek karşılık vereceğini söyledi. Birkaç başıboş bomba yüzünden çıkan bu hesaplaşma, Luftwaffe’nin hedefini tam da Av Komutanlığı’nın en zorlandığı anda RAF havaalanlarından Londra’ya çevirmesine yol açtı."
            },
            tags: ["air", "home"]
          },
          {
            d: "30",
            h: { en: "The Second Vienna Award carves up Romania", tr: "İkinci Viyana Hakem Kararı Romanya’yı parçalıyor" },
            x: {
              en: "To keep the peace in the region that supplied their oil, Germany and Italy imposed an arbitration on Romania and Hungary in Vienna, handing northern Transylvania — some 43,000 square kilometres with about 2.5 million people — to Hungary; in September Romania also gave southern Dobruja to Bulgaria. Having already lost Bessarabia to the Soviet Union, King Carol II was forced to abdicate on 6 September in favour of his son Michael, and General Ion Antonescu took power together with the fascist Iron Guard. Germany guaranteed what was left of Romania and soon sent troops to protect the Ploiești oil fields. The Balkans were sliding into the German orbit, to the alarm of Moscow — and of Ankara.",
              tr: "Petrollerini sağlayan bölgede barışı korumak isteyen Almanya ile İtalya, Viyana’da Romanya ve Macaristan’a bir hakem kararı dayatarak Kuzey Transilvanya’yı — yaklaşık 2,5 milyon insanın yaşadığı 43.000 kilometrekare kadar bir alanı — Macaristan’a verdi; Romanya eylülde Güney Dobruca’yı da Bulgaristan’a bıraktı. Besarabya’yı zaten Sovyetler Birliği’ne kaptırmış olan Kral II. Carol 6 Eylül’de oğlu Mihai lehine tahttan çekilmek zorunda kaldı; iktidarı General Ion Antonescu faşist Demir Muhafızlar ile birlikte ele aldı. Almanya Romanya’nın geri kalanını güvence altına aldı ve kısa süre sonra Ploieşti petrol yataklarını korumak için asker gönderdi. Balkanlar Alman yörüngesine kayıyordu; bu durum Moskova’yı — ve Ankara’yı — kaygılandırıyordu."
            },
            tags: ["dip"]
          }
        ]
      },
      {
        m: 9,
        title: { en: "The Blitz Begins", tr: "Blitz Başlıyor" },
        intro: {
          en: "On 7 September the Luftwaffe switched its main effort to London, beginning the Blitz, and on 15 September Fighter Command won the decisive day of the Battle of Britain; two days later Hitler postponed the invasion. The United States traded fifty old destroyers for British bases and introduced its first peacetime draft. In the east, Japan moved into northern Indochina, and on 27 September Germany, Italy and Japan signed the Tripartite Pact.",
          tr: "7 Eylül’de Luftwaffe asıl yükünü Londra’ya çevirerek Blitz’i başlattı; 15 Eylül’de Av Komutanlığı Britanya Muharebesi’nin belirleyici gününü kazandı ve iki gün sonra Hitler işgali erteledi. ABD elli eski muhribi İngiliz üsleriyle takas etti ve barış zamanında ilk kez zorunlu askerlik getirdi. Doğuda Japonya Kuzey Çinhindi’ne girdi; 27 Eylül’de de Almanya, İtalya ve Japonya Üçlü Pakt’ı imzaladı."
        },
        why: {
          en: "The Battle of Britain was Hitler’s first defeat — Britain survived as a base from which the war could one day be carried back to the continent. The bombing of London, instead of breaking morale, stiffened it and won Britain sympathy in America. The Tripartite Pact linked the wars in Europe and Asia and was meant to frighten the United States into staying out; it had the opposite effect.",
          tr: "Britanya Muharebesi Hitler’in ilk yenilgisiydi; İngiltere, savaşın bir gün kıtaya geri taşınabileceği bir üs olarak ayakta kaldı. Londra’nın bombalanması morali kırmak yerine sağlamlaştırdı ve İngiltere’ye Amerika’da sempati kazandırdı. Avrupa’daki ve Asya’daki savaşları birbirine bağlayan Üçlü Pakt, ABD’yi korkutup savaşın dışında tutmayı amaçlıyordu; tam tersi bir etki yarattı."
        },
        events: [
          {
            d: "2",
            h: { en: "Destroyers for bases — and America’s first peacetime draft", tr: "Üslere karşılık muhripler ve Amerika’nın barış zamanındaki ilk zorunlu askerliği" },
            x: {
              en: "By an exchange of notes, the United States gave Britain 50 old destroyers left over from the First World War in return for 99-year leases on air and naval bases in the British Caribbean; bases in Newfoundland and Bermuda were leased on the same terms as a free gift. The ships were elderly and needed refitting, but the Royal Navy, stretched thin by its losses off Norway and Dunkirk, badly needed escorts for its convoys. Roosevelt, facing an election in November, got round Congress by presenting the deal as a gain for American defence. On 16 September he signed the Selective Training and Service Act, the first peacetime draft in American history, and on 16 October more than 16 million men registered.",
              tr: "Nota teatisiyle ABD, İngiliz Karayipleri’ndeki hava ve deniz üslerinin 99 yıllığına kiralanması karşılığında İngiltere’ye Birinci Dünya Savaşı’ndan kalma 50 eski muhrip verdi; Newfoundland’deki ve Bermuda’daki üsler de aynı koşullarla, karşılıksız olarak kiraya verildi. Gemiler yaşlıydı ve bakıma muhtaçtı, ama Norveç ve Dunkerque kayıplarıyla gücü iyice gerilen Kraliyet Donanması’nın konvoyları için refakat gemilerine şiddetle ihtiyacı vardı. Kasımda seçime girecek olan Roosevelt, anlaşmayı Amerika’nın savunması için bir kazanç olarak sunarak Kongre’yi devre dışı bıraktı. 16 Eylül’de de Amerikan tarihinin barış zamanındaki ilk zorunlu askerlik yasasını imzaladı; 16 Ekim’de 16 milyonu aşkın erkek askerlik kaydı yaptırdı."
            },
            tags: ["dip", "sea", "home"]
          },
          {
            d: "7",
            h: { en: "“Black Saturday” — the Blitz begins", tr: "“Kara Cumartesi” ve Blitz’in başlangıcı" },
            x: {
              en: "In the late afternoon some 350 German bombers, escorted by more than 600 fighters, flew up the Thames and set the docks, warehouses and crowded streets of London’s East End ablaze; guided by the fires, more bombers came back through the night. More than 400 Londoners were killed and some 1,600 badly injured. It was the first of 57 consecutive nights of bombing, and by May 1941 the Blitz on London and other British cities would kill some 43,000 civilians. Many Londoners took shelter in Underground stations, at first against official wishes, while firefighters, air-raid wardens, ambulance crews and rescue squads worked through the night.",
              tr: "Öğleden sonranın geç saatlerinde, 600’ü aşkın av uçağının refakatindeki 350 kadar Alman bombardıman uçağı Thames boyunca ilerleyip Londra’nın Doğu Yakası’ndaki rıhtımları, ambarları ve kalabalık sokakları ateşe verdi; yangınların yol gösterdiği yeni dalgalar gece boyunca geldi. 400’ü aşkın Londralı öldü, 1.600 kadar kişi ağır yaralandı. Bu, art arda gelen 57 gecelik bombardımanın ilkiydi; Mayıs 1941’e kadar Londra’ya ve öteki İngiliz şehirlerine yönelik Blitz, 43.000 kadar sivilin ölümüne yol açacaktı. Pek çok Londralı, başlangıçta yetkililerin isteğine aykırı olarak metro istasyonlarına sığındı; itfaiyeciler, hava savunma gönüllüleri, ambulans ekipleri ve kurtarma timleri geceler boyu çalıştı."
            },
            tags: ["air", "home"]
          },
          {
            d: "13",
            h: { en: "Italy invades Egypt", tr: "İtalya Mısır’ı işgal ediyor" },
            x: {
              en: "Under pressure from Mussolini, Marshal Rodolfo Graziani’s Tenth Army crossed from Libya into Egypt with some five divisions, facing a much smaller British force under General Richard O’Connor that fell back slowly before it. After advancing about 100 kilometres, the Italians stopped at Sidi Barrani on 16 September and began building a chain of fortified camps while they waited for water pipes, roads and supplies. Mussolini dreamed of the Suez Canal, but Graziani, short of lorries and wary of the desert, would go no further for three months. Even with invasion feared at home, Churchill had sent tanks round Africa to Egypt, and the British used the pause to prepare a counter-stroke.",
              tr: "Mussolini’nin baskısıyla Mareşal Rodolfo Graziani’nin 10. Ordusu beş kadar tümenle Libya’dan Mısır’a geçti; karşısındaki, General Richard O’Connor komutasındaki çok daha küçük İngiliz kuvveti ağır ağır geri çekildi. Yaklaşık 100 kilometre ilerleyen İtalyanlar 16 Eylül’de Sidi Barrani’de durdu ve su boruları, yollar ve ikmal beklerken bir dizi tahkimatlı kamp kurmaya koyuldu. Mussolini Süveyş Kanalı’nın hayalini kuruyordu, ama kamyonu kıt ve çölden çekinen Graziani üç ay boyunca daha ileri gitmeyecekti. Anavatanda işgal korkusu sürerken bile Churchill Afrika’nın çevresinden dolaştırarak Mısır’a tank göndermişti; İngilizler bu duraklamayı bir karşı darbe hazırlamak için kullandı."
            },
            tags: ["med"]
          },
          {
            d: "15",
            h: { en: "Battle of Britain Day", tr: "Britanya Muharebesi Günü" },
            x: {
              en: "Believing that the RAF was down to its last few fighters, the Luftwaffe launched two massive daylight raids on London. Churchill spent the day in the underground operations room of No. 11 Group at Uxbridge; when every squadron had been committed, he asked Air Vice-Marshal Keith Park, “What other reserves have we?” Park’s answer, as Churchill recalled it in his memoirs, was “There are none.” The German formations were met again and again by British fighters, and some 60 German aircraft were shot down for about 30 British fighters lost; two days later Hitler postponed Operation Sea Lion indefinitely.",
              tr: "RAF’ın son birkaç av uçağına kadar düştüğüne inanan Luftwaffe, Londra’ya gündüz iki dev baskın düzenledi. Churchill günü 11. Grup’un Uxbridge’deki yeraltı harekât odasında geçirdi; bütün filolar havaya kaldırıldığında Hava Tümgenerali Keith Park’a sordu — “Başka ne yedeğimiz var?” Churchill’in anılarında aktardığına göre Park’ın yanıtı şuydu — “Hiç yok.” Alman kolları İngiliz av uçaklarıyla tekrar tekrar karşılaştı; 30 kadar İngiliz av uçağına karşılık 60 kadar Alman uçağı düşürüldü ve iki gün sonra Hitler Deniz Aslanı Harekâtı’nı süresiz olarak erteledi."
            },
            tags: ["air"]
          },
          {
            d: "17",
            h: { en: "The City of Benares is torpedoed", tr: "City of Benares torpilleniyor" },
            x: {
              en: "Far out in the Atlantic, on a stormy night, the submarine U-48 torpedoed the liner City of Benares, sailing from Liverpool to Canada with 90 children evacuated under the government’s Children’s Overseas Reception Board scheme, as well as other passengers and crew. Of the 406 people aboard, some 260 died, among them 77 of the 90 evacuee children; one lifeboat carrying six boys was found only after eight days adrift. The disaster ended the scheme, which had already sent some 2,600 children to Canada, Australia, New Zealand and South Africa. The U-boat commander had not known that children were aboard; the war at sea spared no one.",
              tr: "Atlas Okyanusu’nun açıklarında, fırtınalı bir gecede U-48 denizaltısı, hükûmetin Çocukların Denizaşırı Kabul Kurulu programıyla tahliye edilen 90 çocuğun yanı sıra başka yolcular ve mürettebatla Liverpool’dan Kanada’ya giden City of Benares yolcu gemisini torpilledi. Gemideki 406 kişiden 260 kadarı öldü, aralarında tahliye edilen 90 çocuğun 77’si vardı; altı çocuğun bulunduğu bir filika ancak sekiz gün denizde sürüklendikten sonra bulunabildi. Felaket, o güne kadar Kanada’ya, Avustralya’ya, Yeni Zelanda’ya ve Güney Afrika’ya 2.600 kadar çocuk göndermiş olan programı sona erdirdi. Denizaltı komutanı gemide çocukların bulunduğunu bilmiyordu; denizdeki savaş kimseyi esirgemiyordu."
            },
            tags: ["sea", "home"]
          },
          {
            d: "19",
            h: { en: "The Tizard Mission shares Britain’s secrets", tr: "Tizard Heyeti İngiltere’nin sırlarını paylaşıyor" },
            x: {
              en: "Sent by the British government to trade secrets for American industrial help, a small British team led by the scientist Sir Henry Tizard had brought to Washington a black box of Britain’s most advanced inventions — among them designs for jet engines, radar and anti-submarine equipment, and a working cavity magnetron. After talks with American scientists, on 19 September members of the mission showed the magnetron to Alfred Loomis of the National Defense Research Committee, who saw at once that it was far ahead of anything in the United States. Within weeks a Radiation Laboratory was set up at the Massachusetts Institute of Technology to develop microwave radar, and it grew into one of the great research centres of the war. The American official historian James Phinney Baxter later wrote that the mission had carried “the most valuable cargo ever brought to our shores”.",
              tr: "Sırları Amerikan sanayi desteğiyle takas etmek üzere İngiliz hükûmetince gönderilen, bilim insanı Sir Henry Tizard başkanlığındaki küçük bir İngiliz heyeti Washington’a İngiltere’nin en ileri buluşlarını içeren siyah bir kutu getirmişti; içinde jet motorlarına, radara ve denizaltı savunma donanımına ilişkin tasarımların yanı sıra çalışan bir rezonans boşluklu magnetron da vardı. Amerikalı bilim insanlarıyla yapılan görüşmelerin ardından 19 Eylül’de heyet üyeleri magnetronu, onun ABD’deki her şeyden çok ileride olduğunu hemen gören Ulusal Savunma Araştırma Komitesinden Alfred Loomis’e gösterdi. Birkaç hafta içinde mikrodalga radarı geliştirmek üzere Massachusetts Teknoloji Enstitüsünde (MIT) bir Radyasyon Laboratuvarı kuruldu ve burası savaşın büyük araştırma merkezlerinden birine dönüştü. Amerikan resmî tarihçisi James Phinney Baxter sonradan heyetin “kıyılarımıza getirilmiş en değerli yükü” taşıdığını yazacaktı."
            },
            tags: ["sci", "dip"]
          },
          {
            d: "22",
            h: { en: "Japan moves into northern Indochina", tr: "Japonya Kuzey Çinhindi’ne giriyor" },
            x: {
              en: "Vichy France, too weak to resist, agreed on 22 September to let Japan station troops and use airfields in northern French Indochina, closing the railway from Haiphong to China for good and giving Japan bases closer to southern China. Japanese troops crossed the border near Lạng Sơn the same night and fought the French garrisons for several days before a ceasefire, and on 26 September they landed near Haiphong. The United States answered that day with an embargo on exports of scrap iron and steel to Japan. Each Japanese step south brought another American economic sanction — a spiral that would end at Pearl Harbor.",
              tr: "Direnemeyecek kadar zayıf olan Vichy Fransası, 22 Eylül’de Japonya’nın Kuzey Fransız Çinhindi’ne asker yerleştirmesine ve havaalanlarını kullanmasına razı oldu; böylece Haiphong’dan Çin’e giden demiryolu kesin olarak kapandı ve Japonya Güney Çin’e daha yakın üsler kazandı. Japon birlikleri aynı gece Lạng Sơn yakınlarında sınırı geçip bir ateşkese kadar birkaç gün Fransız garnizonlarıyla çarpıştı; 26 Eylül’de de Haiphong yakınlarına çıkarma yaptı. ABD aynı gün Japonya’ya hurda demir ve çelik ihracatını yasaklayarak karşılık verdi. Japonya’nın güneye attığı her adım yeni bir Amerikan ekonomik yaptırımını getiriyordu; Pearl Harbor’da son bulacak bir sarmaldı bu."
            },
            tags: ["asia", "dip"]
          },
          {
            d: "27",
            h: { en: "The Tripartite Pact", tr: "Üçlü Pakt" },
            x: {
              en: "In Berlin, Ribbentrop, Count Galeazzo Ciano and the Japanese ambassador Saburo Kurusu signed a ten-year alliance in which Germany, Italy and Japan recognised each other’s leadership in building a “new order” in Europe and in “Greater East Asia”, and promised to help one another if attacked by a power not yet involved in the war — meaning the United States. A clause stated that the pact did not affect their relations with the Soviet Union. It was meant to frighten America into staying out, but instead it convinced many Americans that the aggressors in Europe and Asia were one. Hungary, Romania and Slovakia would join in November.",
              tr: "Berlin’de Ribbentrop, Kont Galeazzo Ciano ve Japon büyükelçisi Saburo Kurusu, Almanya, İtalya ve Japonya’nın Avrupa’da ve “Büyük Doğu Asya”da “yeni bir düzen” kurulmasında birbirlerinin önderliğini tanıdıkları ve savaşa henüz girmemiş bir devletin — yani ABD’nin — saldırısına uğrayan tarafa yardım edeceklerine söz verdikleri on yıllık bir ittifak imzaladı. Bir madde, paktın imzacı devletlerin Sovyetler Birliği ile ilişkilerini etkilemediğini belirtiyordu. Pakt Amerika’yı korkutup savaşın dışında tutmak için tasarlanmıştı; ama bunun yerine pek çok Amerikalıyı Avrupa’daki ve Asya’daki saldırganların tek bir cephe olduğuna ikna etti. Macaristan, Romanya ve Slovakya kasımda pakta katılacaktı."
            },
            tags: ["dip", "pac"]
          }
        ]
      },
      {
        m: 10,
        title: { en: "Greece Says No", tr: "Yunanistan “Hayır” Diyor" },
        intro: {
          en: "In Poland the Germans ordered the Jews of Warsaw into a ghetto, and in France the Vichy regime passed its own anti-Jewish law. Hitler travelled to the Spanish border and to Montoire in search of new allies, but Franco would not commit himself. On 28 October Mussolini invaded Greece, and the Greeks, who had answered his ultimatum with a defiant no, fought back.",
          tr: "Polonya’da Almanlar Varşova Yahudilerine gettoya taşınma emri verdi, Fransa’da ise Vichy rejimi kendi Yahudi karşıtı yasasını çıkardı. Hitler yeni müttefikler bulmak için İspanya sınırına ve Montoire’a gitti, ama Franco bağlayıcı bir söz vermedi. 28 Ekim’de Mussolini Yunanistan’a saldırdı; ültimatomuna meydan okurcasına “hayır” diyen Yunanlar direnişe geçti."
        },
        why: {
          en: "The Warsaw ghetto would become the largest in Nazi Europe, a place of mass death from hunger and disease even before the deportations began. Vichy’s Statute on the Jews showed that collaboration went beyond anything the Germans demanded. And Mussolini’s reckless attack on Greece began a chain of events that would pull German armies into the Balkans in the spring of 1941.",
          tr: "Varşova gettosu Nazi Avrupası’nın en büyük gettosu olacak, sürgünler başlamadan önce bile açlık ve hastalıktan toplu ölümlere sahne olacaktı. Vichy’nin Yahudi Statüsü, işbirliğinin Almanların istediği her şeyin de ötesine geçtiğini gösterdi. Mussolini’nin Yunanistan’a pervasız saldırısı ise 1941 ilkbaharında Alman ordularını Balkanlar’a çekecek bir olaylar zincirini başlattı."
        },
        events: [
          {
            d: "2",
            h: { en: "The Warsaw ghetto is decreed", tr: "Varşova gettosu kararı" },
            x: {
              en: "On 2 October the German governor of the Warsaw district, Ludwig Fischer, ordered the creation of a “Jewish residential district” in the north of the city; the order was announced on 12 October, Yom Kippur, the holiest day of the Jewish year. Within six weeks some 113,000 Poles had to leave the area and about 138,000 Jews from other parts of Warsaw had to move in, taking only what they could carry or push on handcarts. Warsaw had the largest Jewish community in Europe — some 350,000 people before the war, almost a third of the city — and refugees and deportees from the surrounding towns swelled it further. Around the district rose a wall built by Jewish forced labour, at the Jewish council’s expense.",
              tr: "2 Ekim’de Varşova bölgesinin Alman valisi Ludwig Fischer, şehrin kuzeyinde bir “Yahudi yerleşim bölgesi” kurulmasını emretti; emir, Yahudi takviminin en kutsal günü Yom Kipur’a denk gelen 12 Ekim’de duyuruldu. Altı hafta içinde 113.000 kadar Polonyalı bölgeyi terk etmek, Varşova’nın başka semtlerinden yaklaşık 138.000 Yahudi de ancak sırtlarında ya da el arabalarında taşıyabildikleriyle oraya taşınmak zorunda kaldı. Varşova, Avrupa’nın en büyük Yahudi topluluğuna ev sahipliği yapıyordu — savaştan önce şehrin neredeyse üçte birini oluşturan 350.000 kadar insan — ve çevre kasabalardan gelen mülteciler ve sürgünler bu sayıyı daha da artırdı. Bölgenin çevresinde, masrafı Yahudi konseyine ödetilen ve Yahudilerin zorla çalıştırılmasıyla örülen bir duvar yükseliyordu."
            },
            tags: ["hol"]
          },
          {
            d: "3",
            h: { en: "Vichy’s Statute on the Jews", tr: "Vichy’nin Yahudi Statüsü" },
            x: {
              en: "Without any German demand, Pétain’s government adopted a “Statute on the Jews” that defined Jews by “race” and barred them from the civil service, the officer corps, teaching, journalism, film and radio, with quotas for the professions soon to follow; it was published on 18 October. The next day another law allowed foreign Jews to be interned in special camps. In the occupied zone the German authorities had already ordered a census of Jews and the marking of Jewish shops. The French state was now an active partner in the persecution of the roughly 330,000 Jews living in France, about half of them foreign-born refugees and immigrants.",
              tr: "Pétain hükûmeti, Almanlardan hiçbir talep gelmeden, Yahudileri “ırk” üzerinden tanımlayan ve onları memuriyetten, subaylıktan, öğretmenlikten, gazetecilikten, sinemadan ve radyodan men eden bir “Yahudi Statüsü” kabul etti; yasa 18 Ekim’de yayımlandı, serbest meslekler için kotalar da kısa süre sonra gelecekti. Ertesi gün çıkarılan başka bir yasa, yabancı Yahudilerin özel kamplara kapatılmasına imkân tanıdı. İşgal bölgesinde Alman makamları Yahudilerin sayımını ve Yahudi dükkânlarının işaretlenmesini zaten emretmişti. Fransız devleti artık, yaklaşık yarısı yurt dışında doğmuş mülteci ve göçmenlerden oluşan, Fransa’da yaşayan 330.000 kadar Yahudiye yönelik zulmün etkin bir ortağıydı."
            },
            tags: ["hol", "west"]
          },
          {
            d: "12",
            h: { en: "German troops in Romania; Sea Lion shelved", tr: "Romanya’da Alman askerleri, Deniz Aslanı rafa kalkıyor" },
            x: {
              en: "At General Antonescu’s request, a German “military mission” — in reality the vanguard of a substantial force — was arriving in Romania to train its army and guard the Ploiești oil fields, Germany’s main source of natural oil. Mussolini learned of it from the newspapers and, as his foreign minister Galeazzo Ciano recorded on 12 October, complained that Hitler always faced him with a fait accompli; this time, he said, Hitler would learn from the papers that Italy had occupied Greece. The German move also alarmed Moscow, which saw German soldiers appear near the mouth of the Danube, and Ankara, which watched the Balkans fill with German troops. The same day Hitler postponed the invasion of Britain until the spring of 1941 — in practice, Sea Lion was dead.",
              tr: "General Antonescu’nun isteği üzerine bir Alman “askerî heyeti” — gerçekte güçlü bir kuvvetin öncüsü — Romanya ordusunu eğitmek ve Almanya’nın başlıca doğal petrol kaynağı olan Ploieşti petrol yataklarını korumak için Romanya’ya geliyordu. Bunu gazetelerden öğrenen Mussolini, Dışişleri Bakanı Galeazzo Ciano’nun 12 Ekim’de günlüğüne kaydettiğine göre, Hitler’in kendisini hep oldubittilerle karşı karşıya bıraktığından yakındı; bu kez de Hitler, İtalya’nın Yunanistan’ı işgal ettiğini gazetelerden öğrenecekti. Alman hamlesi, Tuna’nın ağzı yakınlarında Alman askerlerinin belirdiğini gören Moskova’yı ve Balkanlar’ın Alman askerleriyle dolduğunu izleyen Ankara’yı da kaygılandırdı. Aynı gün Hitler İngiltere’nin işgalini 1941 ilkbaharına erteledi; Deniz Aslanı fiilen ölmüştü."
            },
            tags: ["dip", "med"]
          },
          {
            d: "18",
            h: { en: "Convoy SC 7 — the wolf packs strike", tr: "SC 7 konvoyu ve kurt sürülerinin saldırısı" },
            x: {
              en: "Slow convoy SC 7 — some 35 merchant ships sailing from Sydney, Nova Scotia, to Britain with only a handful of escorts — was found by U-boats west of Scotland. On the nights of 18–19 October a group of submarines, among them boats commanded by the aces Otto Kretschmer and Joachim Schepke, attacked on the surface in the dark, slipping between the escorts, and sank 20 ships. Straight afterwards the same U-boats fell on convoy HX 79 and sank a dozen more. It was the worst convoy disaster of the year and a sign of the “wolf pack” tactics that Dönitz would use until 1943.",
              tr: "Nova Scotia’daki Sydney’den İngiltere’ye giden, ancak birkaç refakat gemisi bulunan 35 kadar ticaret gemisinden oluşan yavaş konvoy SC 7, İskoçya’nın batısında Alman denizaltılarınca bulundu. 18–19 Ekim gecelerinde, aralarında ünlü komutanlar Otto Kretschmer ile Joachim Schepke’nin denizaltılarının da bulunduğu bir grup, karanlıkta su üstünden refakat gemilerinin arasına sızarak saldırdı ve 20 gemiyi batırdı. Hemen ardından aynı denizaltılar HX 79 konvoyuna yüklenip bir düzine gemi daha batırdı. Bu, yılın en ağır konvoy felaketiydi ve Dönitz’in 1943’e kadar kullanacağı “kurt sürüsü” taktiğinin habercisiydi."
            },
            tags: ["sea"]
          },
          {
            d: "18",
            h: { en: "Britain reopens the Burma Road", tr: "İngiltere Birmanya Yolu’nu yeniden açıyor" },
            x: {
              en: "With the Battle of Britain won and Japan now openly allied to Germany, Churchill’s government declined to renew the three-month closure, and the Burma Road reopened on 18 October. Truck convoys resumed the long, winding haul over the mountains from Lashio to Kunming, carrying arms, fuel and supplies to China. Japanese aircraft based in Indochina bombed the road and its bridges over the Mekong and Salween rivers, but Chinese labourers repaired them again and again. For another year and a half the road would be Free China’s lifeline, until the Japanese conquest of Burma cut it in 1942.",
              tr: "Britanya Muharebesi kazanılmış ve Japonya Almanya ile açıkça ittifak kurmuşken Churchill hükûmeti üç aylık kapatmayı uzatmadı ve Birmanya Yolu 18 Ekim’de yeniden açıldı. Kamyon konvoyları Lashio’dan Kunming’e dağları aşan uzun ve dolambaçlı yolculuklarına yeniden başladı, Çin’e silah, yakıt ve malzeme taşıdı. Çinhindi’ndeki üslerden kalkan Japon uçakları yolu ve Mekong ile Salween nehirleri üzerindeki köprülerini bombaladı, ama Çinli işçiler onları tekrar tekrar onardı. Yol, 1942’de Japonların Birmanya’yı ele geçirerek onu kesmesine kadar bir buçuk yıl daha Hür Çin’in can damarı olacaktı."
            },
            tags: ["asia"]
          },
          {
            d: "22",
            h: { en: "The Jews of Baden and the Saar-Palatinate are deported to France", tr: "Baden ve Saar-Pfalz Yahudileri Fransa’ya sürülüyor" },
            x: {
              en: "On 22–23 October the Nazi governors of Baden and the Saar-Palatinate, Robert Wagner and Josef Bürckel, had some 6,500 Jews rounded up, the old and the sick among them, given about two hours to pack and put on trains across the demarcation line into Vichy France, which had not been consulted. The French interned them in the camp of Gurs at the foot of the Pyrenees, where cold, mud, hunger and dysentery killed hundreds in the first winter. In Belgium on 28 October the German military administration issued its first anti-Jewish decrees, and in the Netherlands Jewish civil servants were dismissed in November. In 1942 many of those still held in the camps were handed over to the Germans and murdered at Auschwitz.",
              tr: "22–23 Ekim’de Baden ve Saar-Pfalz’ın Nazi valileri Robert Wagner ile Josef Bürckel, aralarında yaşlıların ve hastaların da bulunduğu 6.500 kadar Yahudiyi toplattı, eşyalarını hazırlamaları için iki saat kadar süre verdikten sonra onları, kendisine danışılmamış olan Vichy Fransası’na, sınır hattının ötesine giden trenlere bindirtti. Fransızlar onları Pireneler’in eteğindeki Gurs kampına kapattı; soğuk, çamur, açlık ve dizanteri ilk kışta yüzlerce insanın canını aldı. Belçika’da 28 Ekim’de Alman askerî yönetimi ilk Yahudi karşıtı kararnamelerini çıkardı, Hollanda’da ise Yahudi memurlar kasımda görevden uzaklaştırıldı. 1942’de, hâlâ kamplarda tutulanların pek çoğu Almanlara teslim edilecek ve Auschwitz’te katledilecekti."
            },
            tags: ["hol", "west"]
          },
          {
            d: "23",
            h: { en: "Hitler meets Franco at Hendaye and Pétain at Montoire", tr: "Hitler Hendaye’da Franco ile, Montoire’da Pétain ile buluşuyor" },
            x: {
              en: "Hoping to build a Mediterranean coalition against Britain, Hitler travelled by special train to the Spanish border. At Hendaye on 23 October Franco offered to enter the war, but only in return for Gibraltar, much of French North Africa and huge deliveries of grain, fuel and arms, which Hitler could not grant without losing Vichy; after hours of talk nothing was signed that bound Spain to a date, and Hitler later said he would rather have three or four teeth pulled than go through such a meeting again. On 24 October at Montoire he shook hands with Pétain, who announced on the radio six days later that France was entering the path of collaboration. Neither meeting gave Hitler what he wanted.",
              tr: "İngiltere’ye karşı bir Akdeniz koalisyonu kurmayı uman Hitler, özel treniyle İspanya sınırına gitti. 23 Ekim’de Hendaye’da Franco savaşa girmeyi önerdi, ama karşılığında Cebelitarık’ı, Fransız Kuzey Afrikası’nın büyük bölümünü ve Hitler’in Vichy’yi kaybetmeden veremeyeceği muazzam miktarda tahıl, yakıt ve silahı istedi; saatler süren görüşmelerden İspanya’yı bir tarihe bağlayan hiçbir belge çıkmadı ve Hitler sonradan böyle bir görüşmeyi yeniden yaşamaktansa üç dört dişini çektirmeyi yeğleyeceğini söyledi. 24 Ekim’de Montoire’da Pétain ile tokalaştı; Pétain altı gün sonra radyoda Fransa’nın işbirliği yoluna girdiğini duyurdu. İki görüşme de Hitler’e istediğini vermedi."
            },
            tags: ["dip", "west"]
          },
          {
            d: "28",
            h: { en: "Italy invades Greece — “Ohi”", tr: "İtalya Yunanistan’a saldırıyor, Yunanlar “Ohi” diyor" },
            x: {
              en: "After months of provocation, including the sinking of the Greek cruiser Elli by an Italian submarine off Tinos in August, the Italian minister in Athens, Emanuele Grazzi, woke the Greek dictator Ioannis Metaxas at 3 a.m. with an ultimatum demanding the right to occupy strategic points in Greece; Metaxas replied, it was reported, “Alors, c’est la guerre.” (“Then it is war.”), and Greeks remember the day as “Ohi” (“No”) Day. At 5.30 a.m., before the ultimatum had even expired, Italian troops crossed from Albania into Epirus. They advanced in heavy autumn rain along mountain roads against fierce resistance, and within days were halted on the Kalamas river and in the Pindus mountains. Britain sent aircraft to Greece and landed troops on Crete, while Hitler, meeting Mussolini in Florence that same morning, was dismayed by his ally’s gamble.",
              tr: "Yunan kruvazörü Elli’nin ağustosta Tinos açıklarında bir İtalyan denizaltısınca batırılması gibi aylarca süren kışkırtmaların ardından, İtalya’nın Atina elçisi Emanuele Grazzi saat 03.00’te Yunan diktatörü İoannis Metaksas’ı uyandırarak İtalya’ya Yunanistan’daki stratejik noktaları işgal etme hakkı tanınmasını isteyen bir ültimatom verdi; aktarıldığına göre Metaksas’ın yanıtı “Alors, c’est la guerre.” (“O hâlde bu savaştır.”) oldu ve Yunanlar bu günü “Ohi” (“Hayır”) Günü olarak anar. Ültimatomun süresi dolmadan, saat 05.30’da İtalyan birlikleri Arnavutluk’tan Epir’e geçti. Şiddetli sonbahar yağmurları altında, dağ yollarında ve çetin bir direnişe karşı ilerlediler; birkaç gün içinde Kalamas Nehri’nde ve Pindus Dağları’nda durduruldular. İngiltere Yunanistan’a uçak gönderdi ve Girit’e asker çıkardı; aynı sabah Floransa’da Mussolini ile buluşan Hitler ise müttefikinin bu kumarından dehşete düştü."
            },
            tags: ["med", "dip"]
          }
        ]
      },
      {
        m: 11,
        title: { en: "Taranto and Coventry", tr: "Taranto ve Coventry" },
        intro: {
          en: "Roosevelt won a third term, and at Taranto British carrier aircraft crippled the Italian battle fleet in a single night. Molotov came to Berlin to bargain over the spoils of Britain’s empire and pressed Soviet claims to the Straits, and the same week German bombers destroyed the centre of Coventry. In Warsaw the ghetto was sealed, and in Türkiye martial law was declared in Istanbul and Thrace.",
          tr: "Roosevelt üçüncü kez başkan seçildi; Taranto’da İngiliz uçak gemisi uçakları İtalyan savaş filosunu tek gecede felç etti. Molotov, İngiliz İmparatorluğu’nun mirasını paylaşmak üzere pazarlık için Berlin’e geldi ve Boğazlar üzerindeki Sovyet taleplerini ortaya koydu; aynı hafta Alman bombardıman uçakları Coventry’nin merkezini yok etti. Varşova’da getto dış dünyaya kapatıldı, Türkiye’de ise İstanbul’da ve Trakya’da sıkıyönetim ilan edildi."
        },
        why: {
          en: "Taranto showed what carrier aircraft could do to a fleet at anchor — a lesson studied closely in Tokyo. Molotov’s visit ended any chance of a lasting Nazi–Soviet partnership, and his demand for bases on the Straits would later become a weapon in German propaganda aimed at Ankara. The sealing of the Warsaw ghetto shut some 400,000 people into a zone of slow starvation.",
          tr: "Taranto, uçak gemisi uçaklarının demirli bir filoya neler yapabileceğini gösterdi; Tokyo bu dersi dikkatle inceledi. Molotov’un ziyareti kalıcı bir Nazi-Sovyet ortaklığı ihtimalini bitirdi; onun Boğazlarda üs talebi ise sonradan Alman propagandasının Ankara’ya yönelttiği bir silaha dönüşecekti. Varşova gettosunun kapatılması 400.000 kadar insanı yavaş bir açlığın hüküm sürdüğü bir bölgeye hapsetti."
        },
        events: [
          {
            d: "5",
            h: { en: "Roosevelt wins a third term", tr: "Roosevelt üçüncü kez seçiliyor" },
            x: {
              en: "Breaking the tradition, set by George Washington, that no president served more than two terms, Franklin D. Roosevelt defeated the Republican Wendell Willkie by 449 electoral votes to 82. Both candidates had promised to keep America out of the war — in Boston a week earlier Roosevelt had assured parents that their sons would not be sent into any foreign wars — but both also backed aid to Britain. Victory freed Roosevelt to go further. Within weeks he and Churchill were working on a way to keep Britain supplied even after it ran out of dollars.",
              tr: "George Washington’ın başlattığı, hiçbir başkanın iki dönemden fazla görev yapmaması geleneğini bozan Franklin D. Roosevelt, Cumhuriyetçi aday Wendell Willkie’yi seçiciler kurulunda 82’ye karşı 449 oyla yendi. İki aday da Amerika’yı savaşın dışında tutacağına söz vermişti — Roosevelt bir hafta önce Boston’da ailelere oğullarının hiçbir yabancı savaşa gönderilmeyeceği güvencesini vermişti — ama ikisi de İngiltere’ye yardımı destekliyordu. Zafer Roosevelt’in elini serbest bıraktı. Birkaç hafta içinde o ve Churchill, doları tükendiğinde bile İngiltere’ye malzeme akışını sürdürmenin bir yolunu arıyordu."
            },
            tags: ["dip", "home"]
          },
          {
            d: "11",
            h: { en: "Taranto — the Italian fleet crippled at anchor", tr: "Taranto’da İtalyan filosu demir yerinde felç ediliyor" },
            x: {
              en: "On the night of 11–12 November, 21 obsolete Swordfish biplanes flew from the carrier Illustrious in two waves and attacked the Italian battle fleet in its main base at Taranto. They put three battleships out of action — the Conte di Cavour never sailed again — for the loss of two aircraft. In one night the balance of naval power in the Mediterranean swung towards Britain, and the Italian fleet withdrew to ports further north. Japanese naval officers studied the raid closely as they planned an attack on another fleet at anchor, at Pearl Harbor.",
              tr: "11’i 12 Kasım’a bağlayan gece, uçak gemisi Illustrious’tan iki dalga hâlinde kalkan 21 eski Swordfish çift kanatlısı, İtalyan savaş filosuna ana üssü Taranto’da saldırdı. İki uçak kaybı karşılığında üç zırhlıyı hizmet dışı bıraktılar — Conte di Cavour bir daha hiç denize açılamadı. Tek gecede Akdeniz’deki deniz gücü dengesi İngiltere lehine döndü ve İtalyan filosu daha kuzeydeki limanlara çekildi. Japon deniz subayları, demirli bir başka filoya, Pearl Harbor’daki filoya bir saldırı planlarken bu baskını dikkatle inceledi."
            },
            tags: ["sea", "med", "air"]
          },
          {
            d: "12",
            h: { en: "Molotov in Berlin — and the question of the Straits", tr: "Molotov Berlin’de ve Boğazlar meselesi" },
            x: {
              en: "From 12 to 14 November Molotov held talks with Hitler and Ribbentrop, who invited the Soviet Union to join the Tripartite Pact and turn south towards the Indian Ocean, sharing out the British Empire like a bankrupt’s estate. Molotov instead pressed awkward questions about German troops in Finland and Romania and asked for Bulgaria and the Straits to be recognised as a Soviet security zone; an RAF raid sent the two foreign ministers down into an air-raid shelter to continue their talk. On 25 November Moscow set out its terms, among them a base for Soviet land and light naval forces “within range of the Bosporus and the Dardanelles” on a long-term lease. Hitler never replied, and Ankara learned of the demand only later, but the episode confirmed Türkiye’s oldest fear — that the great powers would bargain over the Straits behind its back.",
              tr: "12–14 Kasım’da Molotov, Sovyetler Birliği’ni Üçlü Pakt’a katılmaya, Hint Okyanusu’na doğru güneye yönelmeye ve İngiliz İmparatorluğu’nu iflas etmiş bir tüccarın malları gibi paylaşmaya davet eden Hitler ve Ribbentrop ile görüştü. Molotov ise Finlandiya’daki ve Romanya’daki Alman askerleri hakkında can sıkıcı sorular yöneltti ve Bulgaristan ile Boğazların Sovyet güvenlik bölgesi sayılmasını istedi; bir RAF baskını iki dışişleri bakanını konuşmalarını sürdürmek üzere bir sığınağa indirdi. 25 Kasım’da Moskova şartlarını bildirdi; bunların arasında uzun vadeli kira yoluyla “İstanbul ve Çanakkale boğazlarının menzili içinde” Sovyet kara ve hafif deniz kuvvetleri için bir üs de vardı. Hitler hiç yanıt vermedi, Ankara da bu talebi ancak sonradan öğrendi; ama olay Türkiye’nin en eski korkusunu doğruluyordu — büyük güçler Boğazlar üzerine onun arkasından pazarlık ediyordu."
            },
            tags: ["dip", "tr"]
          },
          {
            d: "14",
            h: { en: "Coventry is destroyed", tr: "Coventry yerle bir ediliyor" },
            x: {
              en: "On the moonlit night of 14–15 November some 500 German bombers, guided by radio beams, attacked the Midlands industrial city of Coventry for about eleven hours. The medieval centre and the Cathedral of St Michael were burned out, many aircraft and engine factories were damaged, and 568 people were killed. King George VI walked through the ruins two days later, and in time the cathedral’s provost had the words “Father Forgive” inscribed on the wall of the ruined sanctuary. The Nazi press coined a verb, “coventrieren”, for the destruction of a city — a word that would later be turned back on the cities of Germany.",
              tr: "14’ü 15 Kasım’a bağlayan mehtaplı gecede, radyo işaret demetleriyle yönlendirilen 500 kadar Alman bombardıman uçağı Orta İngiltere’nin sanayi şehri Coventry’ye yaklaşık on bir saat boyunca saldırdı. Ortaçağdan kalma şehir merkezi ve Aziz Mikail Katedrali yanıp kül oldu, pek çok uçak ve motor fabrikası hasar gördü, 568 kişi öldü. Kral VI. George iki gün sonra harabeler arasında yürüdü; katedralin başrahibi de sonradan yıkık mihrabın duvarına “Baba, bağışla” sözlerini yazdırdı. Nazi basını bir şehrin yok edilmesini anlatmak için “coventrieren” (coventrileştirmek) fiilini uydurdu; bu sözcük sonradan Alman şehirlerine geri dönecekti."
            },
            tags: ["air", "home"]
          },
          {
            d: "14",
            h: { en: "The Greeks throw the Italians back into Albania", tr: "Yunanlar İtalyanları Arnavutluk’a geri atıyor" },
            x: {
              en: "Having stopped the invasion, the Greek army under General Alexandros Papagos counter-attacked on 14 November and drove the Italians back across the border; on 22 November Greek troops entered Korçë, the largest town in southern Albania, and by early December they held about a quarter of the country. Mussolini’s humiliation was complete, and in early December his chief of staff, Marshal Pietro Badoglio, resigned. Türkiye, bound to Greece by the Balkan Entente, made it plain that a Bulgarian attack on Greece would bring it into the war, and with Turkish troops watching the Bulgarian frontier Athens could risk moving divisions from Thrace to the Albanian front. One of the first Allied victories on land in Europe was won by a small country that had refused to bow.",
              tr: "İtalyan işgalini durduran General Aleksandros Papagos komutasındaki Yunan ordusu 14 Kasım’da karşı taarruza geçip İtalyanları sınırın ötesine sürdü; 22 Kasım’da Yunan birlikleri Güney Arnavutluk’un en büyük şehri Korça’ya girdi ve aralık başında ülkenin dörtte birine yakınını ellerinde tutuyorlardı. Mussolini’nin küçük düşmesi tamamlanmıştı; Genelkurmay Başkanı Mareşal Pietro Badoglio aralık başında istifa etti. Balkan Antantı ile Yunanistan’a bağlı olan Türkiye, Bulgaristan’ın Yunanistan’a saldırması hâlinde savaşa gireceğini açıkça belli etti; Türk birlikleri Bulgar sınırını gözlerken Atina, tümenlerini Trakya’dan Arnavutluk cephesine kaydırmayı göze alabildi. Avrupa’da karada kazanılan ilk Müttefik zaferlerinden biri, boyun eğmeyi reddeden küçük bir ülkeden geldi."
            },
            tags: ["med", "tr"]
          },
          {
            d: "16",
            h: { en: "The Warsaw ghetto is sealed", tr: "Varşova gettosu dış dünyaya kapatılıyor" },
            x: {
              en: "On 16 November the Germans closed the gates of the Warsaw ghetto, shutting some 400,000 people — about 30% of the city’s population — into about 2.4% of its area, behind walls topped with broken glass and barbed wire. Official food rations for Jews soon fell below 200 calories a day, a small fraction of what a person needs; survival depended on smuggling, often by children slipping through gaps in the wall, and on the ghetto’s soup kitchens and self-help organisations. Typhus, hunger and cold killed more than 80,000 people before the great deportations began in July 1942. The historian Emanuel Ringelblum and his circle began a secret archive, Oneg Shabbat, to record the ghetto’s life and death for posterity.",
              tr: "16 Kasım’da Almanlar Varşova gettosunun kapılarını kapattı; üstü cam kırıkları ve dikenli telle kaplı duvarların ardında 400.000 kadar insan — şehir nüfusunun yaklaşık %30’u — şehir alanının %2,4 kadarına hapsedildi. Yahudilere verilen resmî gıda tayını kısa sürede günde 200 kalorinin altına, bir insanın ihtiyacının küçük bir kesrine düştü; hayatta kalmak çoğu zaman duvardaki deliklerden sızan çocukların yaptığı kaçakçılığa ve gettonun aşevleriyle yardımlaşma örgütlerine bağlıydı. Temmuz 1942’de büyük sürgünler başlayana kadar tifüs, açlık ve soğuk 80.000’i aşkın insanın canını aldı. Tarihçi Emanuel Ringelblum ve çevresi, gettonun yaşamını ve ölümünü gelecek kuşaklar için kayda geçirmek üzere Oneg Şabat adlı gizli bir arşiv oluşturmaya başladı."
            },
            tags: ["hol"]
          },
          {
            d: "20",
            h: { en: "The Axis spreads into the Balkans; martial law in Istanbul and Thrace", tr: "Mihver Balkanlar’a yayılıyor, İstanbul’da ve Trakya’da sıkıyönetim" },
            x: {
              en: "Hungary joined the Tripartite Pact on 20 November, followed by Romania on 23 November and Slovakia on 24 November, and German pressure on Bulgaria mounted. On the same 20 November the Turkish government declared martial law in Istanbul, Edirne, Kırklareli, Tekirdağ, Çanakkale and Kocaeli — the provinces of Thrace and the Straits closest to the Balkan danger — and the next day the gendarmerie commander, General Ali Rıza Artunkal, was put in charge of them. Blackout drills were held in Istanbul, and the army strengthened its defences in Thrace. Martial law in Istanbul would remain in force until 1947.",
              tr: "Macaristan 20 Kasım’da Üçlü Pakt’a katıldı, onu 23 Kasım’da Romanya ve 24 Kasım’da Slovakya izledi; Bulgaristan üzerindeki Alman baskısı da giderek arttı. Aynı gün, 20 Kasım’da Türk hükûmeti, Balkanlar’dan gelen tehlikeye en yakın Trakya ve Boğazlar illeri olan İstanbul, Edirne, Kırklareli, Tekirdağ, Çanakkale ve Kocaeli’de sıkıyönetim ilan etti; ertesi gün bölgenin sıkıyönetim komutanlığına Jandarma Genel Komutanı General Ali Rıza Artunkal getirildi. İstanbul’da karartma tatbikatları yapıldı, ordu da Trakya’daki savunmasını güçlendirdi. İstanbul’daki sıkıyönetim 1947’ye kadar sürecekti."
            },
            tags: ["tr", "dip", "home"]
          },
          {
            d: "30",
            h: { en: "Japan recognises Wang Jingwei’s regime", tr: "Japonya Wang Jingwei rejimini tanıyor" },
            x: {
              en: "After months of hesitation Japan signed a “Basic Treaty” with Wang Jingwei’s government in Nanjing and formally recognised it as the government of China; in return Wang’s regime accepted Japanese troops in north China and Inner Mongolia and economic privileges for Japan. The same day the United States announced a new credit of $100 million for Chiang Kai-shek’s government in Chongqing. Tokyo had given up, for now, on a negotiated peace with Chiang. The war in China, which tied down more than half a million Japanese soldiers, had no end in sight.",
              tr: "Aylarca süren tereddütten sonra Japonya, Nankin’deki Wang Jingwei hükûmetiyle bir “Temel Antlaşma” imzaladı ve onu resmen Çin’in hükûmeti olarak tanıdı; Wang rejimi de karşılığında Kuzey Çin’de ve İç Moğolistan’da Japon askerlerinin bulunmasını ve Japonya’ya ekonomik ayrıcalıklar tanınmasını kabul etti. ABD aynı gün Çan Kay-şek’in Chongqing’deki hükûmetine 100 milyon dolarlık yeni bir kredi açıldığını duyurdu. Tokyo, Çan ile pazarlıkla bir barış yapma umudundan şimdilik vazgeçmişti. Yarım milyonu aşkın Japon askerini bağlayan Çin’deki savaşın ise sonu görünmüyordu."
            },
            tags: ["asia", "dip"]
          }
        ]
      },
      {
        m: 12,
        title: { en: "The Arsenal of Democracy", tr: "Demokrasinin Cephaneliği" },
        intro: {
          en: "In the Western Desert a small British force routed the Italian army in Egypt, while in Berlin Hitler signed the directive for the invasion of the Soviet Union. Off Silivri, a boat crowded with Jewish refugees broke up in a storm. Roosevelt promised that America would become “the great arsenal of democracy”, and the same night German bombers set the City of London ablaze.",
          tr: "Batı Çölü’nde küçük bir İngiliz kuvveti Mısır’daki İtalyan ordusunu bozguna uğratırken Berlin’de Hitler Sovyetler Birliği’nin işgaline ilişkin direktifi imzaladı. Silivri açıklarında Yahudi mültecilerle dolu bir tekne fırtınada parçalandı. Roosevelt Amerika’nın “demokrasinin büyük cephaneliği” olacağını vaat etti; aynı gece Alman bombardıman uçakları Londra’nın City semtini ateşe verdi."
        },
        why: {
          en: "Operation Compass showed that Mussolini’s empire in Africa was hollow, and it would soon draw Germany into the desert war. Directive No. 21 turned Hitler’s plan into orders — from now on the war against the Soviet Union, and the mass murder that would go with it, was being prepared in earnest. Roosevelt’s promise to make America the arsenal of democracy, soon to take shape as Lend-Lease, meant that Britain would not be forced out of the war for lack of money.",
          tr: "Pusula Harekâtı, Mussolini’nin Afrika’daki imparatorluğunun içinin boş olduğunu gösterdi ve kısa süre sonra Almanya’yı çöl savaşına çekecekti. 21 Numaralı Direktif Hitler’in planını emre dönüştürdü; Sovyetler Birliği’ne karşı savaş ve ona eşlik edecek toplu katliamlar artık ciddi biçimde hazırlanıyordu. Roosevelt’in Amerika’yı demokrasinin cephaneliği yapma vaadi, kısa süre sonra Ödünç Verme ve Kiralama (Lend-Lease) olarak şekillenecek ve İngiltere’nin para yokluğundan savaştan çekilmek zorunda kalmayacağı anlamına gelecekti."
        },
        events: [
          {
            d: "5",
            h: { en: "The Hundred Regiments Offensive ends in Japanese reprisals", tr: "Yüz Alay Taarruzu sona eriyor, Japonlar misillemeye girişiyor" },
            x: {
              en: "The last phase of the Communist offensive in north China petered out in early December. Stung by the attacks on its railways and mines, the Japanese North China Area Army had already begun punitive sweeps into the Communist base areas of Shanxi and Hebei, burning villages, seizing grain and killing civilians suspected of helping the guerrillas. Over the next two years, above all after General Yasuji Okamura took command in 1941, these operations grew into what the Chinese called the policy of the “Three Alls” — kill all, burn all, loot all — and the population of the Communist-held areas fell sharply as people fled or died. Mao Zedong, who preferred a cautious guerrilla strategy, later criticised Peng Dehuai for revealing the Communists’ strength too early.",
              tr: "Komünistlerin Kuzey Çin’deki taarruzunun son evresi aralık başında sönümlendi. Demiryollarına ve madenlerine yapılan saldırılarla sarsılan Japon Kuzey Çin Bölge Ordusu, Shanxi ve Hebei’deki komünist üs bölgelerine cezalandırıcı harekâtlara çoktan başlamıştı; köyleri yaktı, tahıla el koydu, gerillalara yardım ettiğinden kuşkulandığı sivilleri öldürdü. Sonraki iki yılda, özellikle General Yasuji Okamura’nın 1941’de komutayı almasından sonra, bu harekâtlar Çinlilerin “Üç Hepsi” politikası dediği şeye dönüştü — hepsini öldür, hepsini yak, hepsini yağmala — ve komünistlerin elindeki bölgelerin nüfusu, insanlar kaçtıkça ya da öldükçe hızla azaldı. Daha temkinli bir gerilla stratejisinden yana olan Mao Zedong, Peng Dehuai’yi sonradan komünistlerin gücünü erken ele vermekle eleştirecekti."
            },
            tags: ["asia"]
          },
          {
            d: "9",
            h: { en: "Operation Compass — the Italian army in Egypt is routed", tr: "Pusula Harekâtı ile Mısır’daki İtalyan ordusu bozguna uğruyor" },
            x: {
              en: "Planned as a five-day raid, the attack by General Richard O’Connor’s Western Desert Force, some 36,000 men, struck the fortified Italian camps around Sidi Barrani from behind, led by heavily armoured Matilda tanks that the Italians could not stop. Sidi Barrani fell on 10–11 December and some 38,000 prisoners were taken in three days, so many that British officers joked about counting them by the acre. O’Connor pressed on into Libya, and by February 1941 his small army would advance some 800 kilometres, destroy the Italian Tenth Army and take about 130,000 prisoners for fewer than 2,000 casualties of its own. The British would soon face a far tougher enemy, as Hitler sent Erwin Rommel and the Afrika Korps to rescue his ally.",
              tr: "Beş günlük bir baskın olarak planlanan harekâtta General Richard O’Connor’ın yaklaşık 36.000 kişilik Batı Çölü Kuvveti, İtalyanların durduramadığı ağır zırhlı Matilda tanklarının önderliğinde Sidi Barrani çevresindeki tahkimatlı İtalyan kamplarına arkadan saldırdı. Sidi Barrani 10–11 Aralık’ta düştü ve üç günde 38.000 kadar esir alındı; öyle çoktular ki İngiliz subaylar onları dönümle saydıklarını söyleyerek şakalaştı. O’Connor Libya’ya doğru ilerlemeyi sürdürdü; küçük ordusu Şubat 1941’e kadar 800 kilometre kadar ilerleyecek, İtalyan 10. Ordusu’nu yok edecek ve 2.000’den az kayıp karşılığında 130.000 kadar esir alacaktı. İngilizler kısa süre sonra çok daha çetin bir düşmanla karşılaşacaktı; Hitler müttefikini kurtarmak için Erwin Rommel’i ve Afrika Kolordusu’nu gönderdi."
            },
            tags: ["med"]
          },
          {
            d: "12",
            h: { en: "The Salvador disaster off Silivri", tr: "Silivri açıklarında Salvador faciası" },
            x: {
              en: "The Salvador, a small, overcrowded and unseaworthy boat, had set out from Bulgaria carrying some 330–350 Jewish refugees — many of them families with children — who hoped to reach Palestine in spite of Britain’s strict limits on Jewish immigration. After passing through the Bosporus she was caught by a violent storm in the Sea of Marmara and broke up near the shore at Silivri on 12 December; at least 204 people drowned, 66 of them children, and some counts put the dead above 220. About half of the survivors were sent back to Bulgaria; the rest waited in Istanbul and reached Palestine in 1941 aboard another refugee ship, the Darien II, only to be interned by the British at Atlit. Türkiye let such ships pass through the Straits but would not let their passengers stay; the victims were later reburied on Mount Herzl in Jerusalem.",
              tr: "Küçük, aşırı kalabalık ve denize elverişsiz bir tekne olan Salvador, İngiltere’nin Yahudi göçüne getirdiği sıkı sınırlara rağmen Filistin’e ulaşmayı uman, aralarında çocuklu pek çok ailenin de bulunduğu 330–350 kadar Yahudi mülteciyle Bulgaristan’dan yola çıkmıştı. İstanbul Boğazı’nı geçtikten sonra Marmara Denizi’nde şiddetli bir fırtınaya yakalandı ve 12 Aralık’ta Silivri kıyısı yakınlarında parçalandı; 66’sı çocuk en az 204 kişi boğuldu, bazı sayımlar ölü sayısını 220’nin üzerinde gösterir. Kurtulanların yarısı kadarı Bulgaristan’a geri gönderildi; geri kalanlar İstanbul’da bekledi ve 1941’de bir başka mülteci gemisi olan Darien II ile Filistin’e ulaştı, ama İngilizler onları Atlit kampına kapattı. Türkiye bu tür gemilerin Boğazlardan geçmesine izin veriyor, ama yolcularının ülkede kalmasına izin vermiyordu; kurbanlar sonradan Kudüs’teki Herzl Dağı’nda yeniden toprağa verildi."
            },
            tags: ["tr", "hol"]
          },
          {
            d: "16",
            h: { en: "The RAF’s first area raid — Mannheim", tr: "RAF’ın ilk bölge bombardımanı, Mannheim" },
            x: {
              en: "In reprisal for Coventry the War Cabinet approved Operation Abigail Rachel, and on the night of 16–17 December some 130 RAF bombers attacked Mannheim with the aim of causing as much destruction as possible in the city centre, rather than hitting a particular military or industrial target. The bombing was badly scattered, and the damage was far less than the crews reported. But the raid marked a turning point in British policy — the first deliberate “area” attack on a German city. Over the following years, as British bombers grew in number and size, the principle would be applied to one German city after another.",
              tr: "Coventry’ye misilleme olarak Savaş Kabinesi “Abigail Rachel” Harekâtı’nı onayladı; 16’yı 17 Aralık’a bağlayan gece 130 kadar RAF bombardıman uçağı, belirli bir askerî ya da sınai hedefi vurmak yerine şehir merkezinde olabildiğince büyük yıkım yaratmak amacıyla Mannheim’a saldırdı. Bombalar geniş bir alana dağıldı ve hasar mürettebatın bildirdiğinden çok daha az oldu. Ama baskın İngiliz politikasında bir dönüm noktasıydı; bir Alman şehrine yönelik ilk kasıtlı “bölge” saldırısıydı bu. Sonraki yıllarda İngiliz bombardıman uçakları sayıca çoğalıp büyüdükçe aynı ilke birbiri ardına Alman şehirlerine uygulanacaktı."
            },
            tags: ["air"]
          },
          {
            d: "17",
            h: { en: "Roosevelt’s garden hose — the idea of Lend-Lease", tr: "Roosevelt’in bahçe hortumu ve Ödünç Verme ve Kiralama fikri" },
            x: {
              en: "Britain was running out of dollars to pay for American arms, and in early December Churchill wrote Roosevelt a long letter setting out Britain’s plight — he later called it one of the most important letters of his life. At a press conference on 17 December Roosevelt explained his answer with a homely image — if a neighbour’s house caught fire, you would lend him your garden hose rather than first ask him to pay for it, and you would simply want it back when the fire was out. America would lend or lease war supplies to Britain, to be returned or repaid in kind after the war, getting rid of what he called “the silly, foolish old dollar sign”. The idea became the Lend-Lease bill, put before Congress in January 1941.",
              tr: "İngiltere’nin Amerikan silahlarını ödeyecek doları tükeniyordu; Churchill aralık başında Roosevelt’e İngiltere’nin içinde bulunduğu zor durumu anlatan uzun bir mektup yazdı ve sonradan bunu hayatının en önemli mektuplarından biri olarak niteledi. Roosevelt 17 Aralık’taki basın toplantısında yanıtını sade bir benzetmeyle açıkladı — komşunuzun evi yanarken ona önce hortumun parasını sormaz, bahçe hortumunuzu ödünç verir, yangın sönünce geri vermesini istersiniz. Amerika savaş malzemesini İngiltere’ye ödünç verecek ya da kiralayacak, bunlar savaştan sonra geri verilecek ya da aynen karşılanacaktı; böylece Roosevelt’in deyişiyle “aptalca, saçma eski dolar işareti” ortadan kalkacaktı. Fikir, Ocak 1941’de Kongre’ye sunulan Ödünç Verme ve Kiralama (Lend-Lease) yasa tasarısına dönüştü."
            },
            tags: ["dip"]
          },
          {
            d: "18",
            h: { en: "Directive No. 21 — Operation Barbarossa", tr: "21 Numaralı Direktif ve Barbarossa Harekâtı" },
            x: {
              en: "Hitler signed Directive No. 21, ordering the armed forces to be ready “to crush Soviet Russia in a rapid campaign” even before the war against Britain was over. Preparations were to be completed by 15 May 1941; the armies would destroy the Red Army in western Russia with deep armoured thrusts and advance to a line running from Arkhangelsk to the Volga. The operation took its name from the medieval emperor Frederick Barbarossa. Only a handful of senior commanders knew the secret, while under the trade agreements Soviet grain, oil and raw materials kept flowing into Germany.",
              tr: "Hitler, silahlı kuvvetlerin İngiltere’ye karşı savaş bitmeden bile “Sovyet Rusya’yı hızlı bir seferle ezmeye” hazır olmasını emreden 21 Numaralı Direktif’i imzaladı. Hazırlıklar 15 Mayıs 1941’e kadar tamamlanacaktı; ordular derin zırhlı yarmalarla Batı Rusya’da Kızıl Ordu’yu yok edecek ve Arhangelsk’ten Volga’ya uzanan bir hatta kadar ilerleyecekti. Harekât adını Ortaçağ imparatoru Friedrich Barbarossa’dan aldı. Sırrı yalnızca bir avuç üst düzey komutan biliyordu; bu arada ticaret anlaşmaları uyarınca Sovyet tahılı, petrolü ve hammaddeleri Almanya’ya akmaya devam ediyordu."
            },
            tags: ["dip", "east"]
          },
          {
            d: "29",
            h: { en: "“The great arsenal of democracy”", tr: "“Demokrasinin büyük cephaneliği”" },
            x: {
              en: "In a fireside chat broadcast to a huge radio audience, Roosevelt told Americans that the Axis powers were bent on world domination and that if Britain went down, the people of the Americas would be living at the point of a gun. There could be no peace with the dictators, he said, and America’s task was to supply those who were fighting them — “We must be the great arsenal of democracy.” American industry was already beginning to turn from cars and refrigerators to aircraft, tanks and ships. It was the clearest sign yet that the United States had taken sides.",
              tr: "Dev bir radyo dinleyici kitlesine seslendiği ocak başı sohbetlerinden birinde Roosevelt Amerikalılara, Mihver devletlerinin dünya egemenliğine göz diktiğini ve İngiltere yıkılırsa Amerika kıtasındaki insanların namlunun ucunda yaşamak zorunda kalacağını söyledi. Diktatörlerle barış olamayacağını, Amerika’nın görevinin onlara karşı savaşanları donatmak olduğunu belirtti — “Demokrasinin büyük cephaneliği olmalıyız.” Amerikan sanayisi otomobilden ve buzdolabından uçağa, tanka ve gemiye yönelmeye başlamıştı bile. ABD’nin taraf seçtiğinin o güne dek en açık işaretiydi bu."
            },
            tags: ["dip", "home"]
          },
          {
            d: "29",
            h: { en: "The fire raid on the City of London", tr: "Londra City’sine yangın baskını" },
            x: {
              en: "The same night German bombers showered incendiaries on the City of London, the old financial heart of the capital; it was a Sunday, offices were locked, and the Thames was at low tide, leaving firemen short of water. Some 1,500 fires raged, destroying several of Christopher Wren’s churches, much of the Guildhall and whole streets of warehouses, and about 160 people were killed, among them 16 firefighters. Churchill ordered that St Paul’s Cathedral be saved at all costs, and volunteers of the St Paul’s Watch fought the fires on its roof; a photograph of the dome rising unharmed above the smoke became an icon of the Blitz. Londoners called it the Second Great Fire of London.",
              tr: "Aynı gece Alman bombardıman uçakları başkentin eski mali kalbi Londra City’sine yangın bombaları yağdırdı; günlerden pazardı, bürolar kilitliydi, Thames de cezir hâlindeydi ve itfaiyecilere su yetmiyordu. 1.500 kadar yangın çıktı; Christopher Wren’in yaptığı kiliselerden birkaçı, Guildhall’un büyük kısmı ve bütün sokaklar dolusu ambar yok oldu, aralarında 16 itfaiyecinin de bulunduğu 160 kadar kişi öldü. Churchill Aziz Paul Katedrali’nin ne pahasına olursa olsun kurtarılmasını emretti ve St Paul’s Gözcüleri adlı gönüllüler çatıdaki yangınlarla boğuştu; kubbenin dumanların üzerinde hasarsız yükseldiği bir fotoğraf Blitz’in simgesi oldu. Londralılar bu geceye İkinci Büyük Londra Yangını adını verdi."
            },
            tags: ["air", "home"]
          }
        ]
      }
    ]
  });
})();
