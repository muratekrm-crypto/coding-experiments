/*
 * reference.js — Glossary and Who's Who (EN/TR)
 * Schema (SPEC §6.5):
 *   W.glossary = [{ k: {en,tr}, x: {en,tr} }, …]            plain 1–3 sentence definitions
 *   W.people   = [{ n, life, role: {en,tr}, x: {en,tr},
 *                   side: "allied"|"axis"|"neutral"|"tr" }, …]  1–2 sentences each
 * Glossary is ordered alphabetically by the English headword; the Who's Who is
 * ordered by group (leaders, commanders, Türkiye, witnesses and rescuers, scientists).
 * "side" follows the camp of the state a person served or lived in.
 * ES5, no dependencies; safe to load in any order.
 */
(function (root) {
  "use strict";
  var W = root.WW2 = root.WW2 || {};

  W.glossary = [
    {
      k: { en: "Allies", tr: "Müttefikler" },
      x: {
        en: "The coalition that fought the Axis. It began in 1939 with Poland, Britain and France; after France fell, its core became Britain and its empire, the Soviet Union (from June 1941), the United States (from December 1941) and China, at war with Japan since 1937.",
        tr: "Mihver’e karşı savaşan koalisyon. 1939’da Polonya, İngiltere ve Fransa’yla başladı; Fransa’nın yenilgisinden sonra çekirdeğini İngiltere ve imparatorluğu, Haziran 1941’den itibaren Sovyetler Birliği, Aralık 1941’den itibaren ABD ve 1937’den beri Japonya’yla savaşan Çin oluşturdu."
      }
    },
    {
      k: { en: "Anschluss", tr: "Anschluss (Avusturya’nın ilhakı)" },
      x: {
        en: "From the German word for joining: Nazi Germany’s annexation of Austria. German troops marched in on 12 March 1938 and Austria became part of the Reich; the persecution of Austria’s Jews began at once.",
        tr: "Almancada katılma, bağlanma demektir: Nazi Almanyası’nın Avusturya’yı ilhakı. Alman birlikleri 12 Mart 1938’de ülkeye girdi ve Avusturya Reich’ın bir parçası oldu; Avusturya Yahudilerine yönelik zulüm hemen başladı."
      }
    },
    {
      k: { en: "Appeasement", tr: "Yatıştırma politikası" },
      x: {
        en: "The British and French policy of the 1930s of trying to avoid war by granting some of Hitler’s demands, in the hope that he would then be satisfied. It peaked at Munich in September 1938 and collapsed when German troops occupied Prague in March 1939.",
        tr: "İngiltere ve Fransa’nın 1930’larda, Hitler’in bazı taleplerini kabul ederek onu yatıştırmayı ve böylece savaştan kaçınmayı amaçlayan politikası. Doruğuna Eylül 1938’de Münih’te ulaştı; Alman birlikleri Mart 1939’da Prag’a girince çöktü."
      }
    },
    {
      k: { en: "Armistice", tr: "Mütareke" },
      x: {
        en: "An agreement to stop fighting that leaves the final peace terms for later. France signed one with Germany on 22 June 1940; Italy signed one with the Allies on 3 September 1943, announced on 8 September.",
        tr: "Kesin barış koşullarını sonraya bırakarak çatışmayı durduran anlaşma. Fransa 22 Haziran 1940’ta Almanya ile, İtalya ise 3 Eylül 1943’te Müttefiklerle mütareke imzaladı; İtalya’nınki 8 Eylül’de ilan edildi."
      }
    },
    {
      k: { en: "Atlantic Wall", tr: "Atlantik Duvarı" },
      x: {
        en: "The chain of German coastal defences—bunkers, gun batteries, minefields and beach obstacles—built from 1942 along the coast from Norway to the Spanish border. Rommel strengthened it in 1944, but it could not stop the Allied landings in Normandy on 6 June 1944.",
        tr: "Almanların 1942’den itibaren Norveç’ten İspanya sınırına kadar kıyı boyunca kurduğu, sığınaklar, top bataryaları, mayın tarlaları ve kumsal engellerinden oluşan savunma hattı. Rommel 1944’te hattı güçlendirdi, ama bu hat 6 Haziran 1944’teki Müttefik Normandiya çıkarmasını durduramadı."
      }
    },
    {
      k: { en: "Axis", tr: "Mihver" },
      x: {
        en: "Germany, Italy and Japan, and the smaller states that joined them, such as Hungary, Romania and Bulgaria. Mussolini coined the name in 1936, speaking of a Rome–Berlin axis around which other European states could gather; the three powers sealed their alliance in the Tripartite Pact of 27 September 1940.",
        tr: "Almanya, İtalya ve Japonya ile onların safına katılan Macaristan, Romanya ve Bulgaristan gibi küçük devletler. Adı, 1936’da diğer Avrupa devletlerinin etrafında toplanabileceği bir Roma–Berlin mihverinden söz eden Mussolini’den gelir; üç büyük devlet ittifaklarını 27 Eylül 1940’taki Üçlü Pakt’la resmîleştirdi."
      }
    },
    {
      k: { en: "Big Three", tr: "Üç Büyükler" },
      x: {
        en: "Churchill, Roosevelt and Stalin, the leaders of Britain, the United States and the Soviet Union. The three met together only twice, at Tehran (November–December 1943) and Yalta (February 1945); at Potsdam in July 1945 Truman spoke for the United States and Churchill, then Attlee, for Britain.",
        tr: "İngiltere, ABD ve Sovyetler Birliği’nin liderleri Churchill, Roosevelt ve Stalin. Üçü yalnızca iki kez bir araya geldi: Tahran’da (Kasım–Aralık 1943) ve Yalta’da (Şubat 1945). Temmuz 1945’teki Potsdam Konferansı’nda ABD’yi Truman, İngiltere’yi ise önce Churchill, sonra Attlee temsil etti."
      }
    },
    {
      k: { en: "Blitz", tr: "Blitz (İngiliz şehirlerinin bombalanması)" },
      x: {
        en: "The German night-bombing campaign against British cities from September 1940 to May 1941; the name comes from Blitzkrieg. At the start London was bombed on 57 nights in a row; Coventry, Liverpool and many other cities were also hit, and more than 40,000 civilians were killed.",
        tr: "Almanya’nın Eylül 1940’tan Mayıs 1941’e kadar İngiliz şehirlerine yönelik gece bombardımanları; adı Blitzkrieg kelimesinden gelir. Başlangıçta Londra art arda 57 gece bombalandı; Coventry, Liverpool ve daha pek çok şehir de vuruldu ve 40.000’den fazla sivil hayatını kaybetti."
      }
    },
    {
      k: { en: "Blitzkrieg", tr: "Blitzkrieg (yıldırım savaşı)" },
      x: {
        en: "German for lightning war: fast attacks in which tanks, motorised infantry and dive-bombers broke through an enemy front and drove deep behind it before the defender could recover. The term was used more by journalists than by German generals, but it describes Germany’s swift victories over Poland in 1939 and France in 1940.",
        tr: "Almancada yıldırım savaşı demektir: tankların, motorlu piyadenin ve pike bombardıman uçaklarının düşman cephesini yarıp, savunan taraf toparlanamadan derinlere ilerlediği hızlı saldırılar. Terimi Alman generallerinden çok gazeteciler kullandı; yine de Almanya’nın 1939’da Polonya’ya, 1940’ta Fransa’ya karşı kazandığı hızlı zaferleri iyi anlatır."
      }
    },
    {
      k: { en: "Capital Tax (Varlık Vergisi)", tr: "Varlık Vergisi" },
      x: {
        en: "A one-off wealth tax imposed by Türkiye on 11 November 1942 to meet wartime costs and curb profiteering. Local commissions assessed non-Muslim citizens—Greeks, Armenians and Jews—at many times the rate for Muslims; those who could not pay lost their property, and more than a thousand non-Muslim men were sent to forced labour at Aşkale in eastern Anatolia. The law was repealed on 15 March 1944.",
        tr: "Türkiye’nin savaş giderlerini karşılamak ve vurgunculuğu frenlemek amacıyla 11 Kasım 1942’de çıkardığı bir defaya mahsus servet vergisi. Takdir komisyonları gayrimüslim vatandaşlara (Rumlara, Ermenilere ve Yahudilere) Müslümanlardan kat kat yüksek vergi biçti; ödeyemeyenlerin mallarına el konuldu, binden fazla gayrimüslim erkek Doğu Anadolu’daki Aşkale’de zorunlu çalışmaya gönderildi. Kanun 15 Mart 1944’te yürürlükten kaldırıldı."
      }
    },
    {
      k: { en: "Concentration camps and death camps", tr: "Toplama kampları ve ölüm kampları" },
      x: {
        en: "Concentration camps, such as Dachau (opened in 1933), held political opponents, Jews and others the regime persecuted in brutal conditions; many died of hunger, disease, overwork and abuse. Death camps—Chełmno, Bełżec, Sobibór, Treblinka and the killing centres at Auschwitz-Birkenau and Majdanek—were built in occupied Poland chiefly to murder Jews, most of them on arrival, in gas chambers.",
        tr: "Dachau (1933’te açıldı) gibi toplama kamplarında siyasi muhalifler, Yahudiler ve rejimin zulmettiği diğer insanlar acımasız koşullarda tutuldu; pek çoğu açlık, hastalık, ağır çalışma ve şiddet yüzünden öldü. Ölüm kampları (Chełmno, Bełżec, Sobibór, Treblinka ile Auschwitz-Birkenau ve Majdanek’teki imha tesisleri) ise işgal altındaki Polonya’da esas olarak Yahudileri öldürmek için kuruldu; kurbanların çoğu varır varmaz gaz odalarında katledildi."
      }
    },
    {
      k: { en: "Convoy", tr: "Konvoy" },
      x: {
        en: "A group of merchant ships sailing together under the protection of warships and, later, aircraft. Convoys were the Allies’ main defence against the U-boats, both across the Atlantic and on the Arctic route that carried supplies to the Soviet Union.",
        tr: "Savaş gemilerinin, daha sonra da uçakların koruması altında birlikte seyreden ticaret gemileri kafilesi. Konvoylar, hem Atlas Okyanusu’nda hem de Sovyetler Birliği’ne malzeme taşıyan Arktik rotada, Müttefiklerin denizaltılara karşı başlıca savunmasıydı."
      }
    },
    {
      k: { en: "D-Day", tr: "D-Day (D-Günü)" },
      x: {
        en: "The military term for the day an operation begins, and above all 6 June 1944, when the Allies landed on five beaches in Normandy. About 156,000 troops landed in France by sea and air that day, opening the long-awaited second front in the West.",
        tr: "Askerî dilde bir harekâtın başladığı gün; her şeyden önce de Müttefiklerin Normandiya’da beş kumsala çıktığı 6 Haziran 1944. O gün denizden ve havadan yaklaşık 156.000 asker Fransa topraklarına ayak bastı ve Batı’da uzun zamandır beklenen ikinci cephe açıldı."
      }
    },
    {
      k: { en: "Displaced persons", tr: "Yerinden edilmiş kişiler" },
      x: {
        en: "The millions of people, known as DPs, whom the war left far from home: former forced labourers, prisoners of war, camp survivors and refugees. Most were sent home in 1945, but about a million who could not or would not return, among them many Jewish survivors, lived for years in DP camps in Germany, Austria and Italy.",
        tr: "Savaşın yurtlarından koparıp uzaklara savurduğu milyonlarca insan (İngilizce kısaltmasıyla DP): zorla çalıştırılmış işçiler, savaş esirleri, kamplardan kurtulanlar ve mülteciler. Çoğu 1945’te ülkesine döndü; dönemeyen ya da dönmek istemeyen yaklaşık bir milyon kişi ise, aralarında pek çok Yahudi kurtulan olmak üzere, yıllarca Almanya, Avusturya ve İtalya’daki DP kamplarında yaşadı."
      }
    },
    {
      k: { en: "Eastern Front", tr: "Doğu Cephesi" },
      x: {
        en: "The war between Germany and its allies and the Soviet Union from June 1941 to May 1945, fought at times along a line from the Arctic to the Black Sea. It was the largest and deadliest theatre of the war: most German military losses were suffered there, and the Soviet Union lost 24–27 million people.",
        tr: "Almanya ve müttefikleri ile Sovyetler Birliği arasında Haziran 1941’den Mayıs 1945’e kadar, zaman zaman Kuzey Buz Denizi’nden Karadeniz’e uzanan bir hat boyunca süren savaş. Savaşın en büyük ve en kanlı cephesiydi: Alman askerî kayıplarının çoğu burada verildi, Sovyetler Birliği ise 24–27 milyon insanını yitirdi."
      }
    },
    {
      k: { en: "Einsatzgruppen", tr: "Einsatzgruppen (seyyar ölüm mangaları)" },
      x: {
        en: "Mobile SS and police units that followed the German army into Poland in 1939 and into the Soviet Union in 1941. With police battalions, army units and local auxiliaries, they shot well over a million Jews, as well as Roma, Soviet officials and others, in mass executions such as Babi Yar near Kyiv in September 1941.",
        tr: "Alman ordusunu 1939’da Polonya’ya, 1941’de Sovyetler Birliği’ne kadar izleyen seyyar SS ve polis birlikleri. Polis taburları, ordu birlikleri ve yerel yardımcılarla birlikte, Eylül 1941’de Kiev yakınlarındaki Babi Yar’da olduğu gibi toplu katliamlarda bir milyonu çok aşkın Yahudiyi, ayrıca Romanları, Sovyet yetkililerini ve başkalarını kurşuna dizdiler."
      }
    },
    {
      k: { en: "Encirclement (Kessel)", tr: "Kuşatma çemberi (Kessel)" },
      x: {
        en: "Surrounding an enemy force so that it is cut off from supplies and escape; the Germans called such a pocket a Kessel, a cauldron. The great encirclements of 1941 around Kyiv and Vyazma trapped hundreds of thousands of Soviet soldiers, and the Soviet encirclement of the German Sixth Army at Stalingrad in November 1942 was a turning point of the war.",
        tr: "Bir düşman kuvvetini ikmal ve kaçış yollarından koparacak biçimde çevirmek; Almanlar böyle bir cebe Kessel (kazan) derdi. 1941’de Kiev ve Vyazma çevresindeki büyük kuşatma çemberlerinde yüz binlerce Sovyet askeri kapana kısıldı; Kasım 1942’de Kızıl Ordu’nun Stalingrad’da Alman 6. Ordusu’nu çembere alması ise savaşın dönüm noktalarından biri oldu."
      }
    },
    {
      k: { en: "Enigma and Ultra", tr: "Enigma ve Ultra" },
      x: {
        en: "Enigma was the cipher machine the German forces used for secret radio messages. Polish mathematicians first broke it in the 1930s and shared their work with Britain and France in July 1939; the British codebreakers at Bletchley Park went on to read vast numbers of German messages, and the intelligence they produced was code-named Ultra.",
        tr: "Enigma, Alman silahlı kuvvetlerinin gizli telsiz mesajları için kullandığı şifre makinesiydi. Onu ilk kez 1930’larda Polonyalı matematikçiler çözdü ve Temmuz 1939’da çalışmalarını İngiltere ve Fransa ile paylaştı; Bletchley Park’taki İngiliz şifre çözücüler daha sonra çok sayıda Alman mesajını okudu, elde edilen istihbarata da Ultra kod adı verildi."
      }
    },
    {
      k: { en: "Fascism", tr: "Faşizm" },
      x: {
        en: "A nationalist, anti-democratic movement founded by Mussolini in Italy in 1919 that glorified the state, the leader, violence and war. It ruled Italy from 1922 to 1943, and the word is also used for similar regimes, among them Nazi Germany.",
        tr: "Mussolini’nin 1919’da İtalya’da kurduğu; devleti, lideri, şiddeti ve savaşı yücelten milliyetçi ve demokrasi karşıtı hareket. İtalya’yı 1922’den 1943’e kadar yönetti; kelime, Nazi Almanyası dâhil benzer rejimleri anlatmak için de kullanılır."
      }
    },
    {
      k: { en: "Final Solution", tr: "Nihai Çözüm" },
      x: {
        en: "Short for the Nazi phrase “final solution of the Jewish question”: the plan to murder all the Jews of Europe. Mass killing began in 1941, and on 20 January 1942 senior officials met at Wannsee, in Berlin, to coordinate the plan across ministries and occupied countries.",
        tr: "Nazilerin kullandığı “Yahudi sorununun nihai çözümü” ifadesinin kısaltması: Avrupa’daki bütün Yahudileri öldürme planı. Toplu katliamlar 1941’de başladı; 20 Ocak 1942’de üst düzey yöneticiler Berlin’deki Wannsee’de toplanarak planı bakanlıklar ve işgal altındaki ülkeler arasında koordine etti."
      }
    },
    {
      k: { en: "Firestorm", tr: "Ateş fırtınası" },
      x: {
        en: "A fire so large that it creates its own storm-force winds, sucking in air and burning everything in its path. Allied bombing raids caused firestorms in Hamburg in July 1943 and in Dresden in February 1945; each killed tens of thousands of civilians.",
        tr: "Kendi fırtınasını yaratacak kadar büyüyen, havayı içine çekip önüne çıkan her şeyi yakan yangın. Müttefik hava saldırıları Temmuz 1943’te Hamburg’da, Şubat 1945’te de Dresden’de ateş fırtınalarına yol açtı; her birinde on binlerce sivil öldü."
      }
    },
    {
      k: { en: "Gestapo", tr: "Gestapo" },
      x: {
        en: "Short for Geheime Staatspolizei, the Secret State Police of Nazi Germany. It hunted political opponents, Jews and resisters through informers, torture and imprisonment without trial, and it helped organise the deportation of Jews to the death camps.",
        tr: "Nazi Almanyası’nın Gizli Devlet Polisi Geheime Staatspolizei’nin kısaltması. Muhbirler, işkence ve yargısız tutuklamalarla siyasi muhalifleri, Yahudileri ve direnişçileri avladı; Yahudilerin ölüm kamplarına gönderilmesinin örgütlenmesinde de rol oynadı."
      }
    },
    {
      k: { en: "Ghetto", tr: "Getto" },
      x: {
        en: "A closed-off district where the Nazis forced Jews to live, crowded together and cut off from the rest of the city, above all in occupied Poland and the Soviet Union. Hunger and disease killed many, and from 1942 most ghetto inhabitants were deported to death camps or shot; the largest, in Warsaw, held more than 400,000 people.",
        tr: "Nazilerin Yahudileri, şehrin geri kalanından yalıtılmış biçimde ve üst üste yaşamaya zorladığı kapalı mahalle; gettolar en çok işgal altındaki Polonya ve Sovyet topraklarında kuruldu. Açlık ve salgınlar pek çok insanı öldürdü; 1942’den itibaren getto sakinlerinin çoğu ölüm kamplarına gönderildi ya da kurşuna dizildi. En büyüğü olan Varşova gettosunda 400.000’den fazla insan yaşıyordu."
      }
    },
    {
      k: { en: "Holocaust (Shoah)", tr: "Holokost (Şoa)" },
      x: {
        en: "The systematic, state-organised murder of about six million European Jews by Nazi Germany and its collaborators, above all between 1941 and 1945, after years of persecution that began in 1933. Shoah is the Hebrew name for it, meaning catastrophe. The Nazis also murdered Roma, disabled people and millions of others they classed as enemies or as inferior.",
        tr: "Nazi Almanyası ve işbirlikçilerinin, 1933’ten beri süren zulmün ardından, özellikle 1941–1945 arasında yaklaşık altı milyon Avrupalı Yahudiyi sistemli ve devlet eliyle örgütlenmiş biçimde öldürmesi. İbranice adı Şoa’dır ve felaket anlamına gelir. Naziler ayrıca Romanları, engellileri ve düşman ya da aşağı ırktan saydıkları milyonlarca başka insanı da katletti."
      }
    },
    {
      k: { en: "Iron Curtain", tr: "Demir Perde" },
      x: {
        en: "Churchill’s image, in a speech at Fulton, Missouri, on 5 March 1946, for the line from the Baltic to the Adriatic that divided Soviet-controlled Eastern Europe from the West. It became the symbol of the Cold War division of Europe, which lasted until 1989.",
        tr: "Churchill’in 5 Mart 1946’da ABD’nin Missouri eyaletindeki Fulton’da yaptığı konuşmada, Baltık’tan Adriyatik’e uzanan ve Sovyet denetimindeki Doğu Avrupa’yı Batı’dan ayıran hat için kullandığı benzetme. Avrupa’nın 1989’a kadar süren Soğuk Savaş bölünmüşlüğünün simgesi oldu."
      }
    },
    {
      k: { en: "Island hopping", tr: "Adadan adaya atlama" },
      x: {
        en: "The American strategy in the Pacific of seizing selected islands as air and naval bases while bypassing strongly held ones, such as Rabaul and Truk, and leaving their garrisons cut off. It carried US forces from the Solomons and the Gilberts in 1942–1943 to Iwo Jima and Okinawa in 1945.",
        tr: "ABD’nin Pasifik’te, belirli adaları hava ve deniz üssü olarak kullanmak üzere ele geçirirken Rabaul ve Truk gibi güçlü savunulan adaları atlayıp garnizonlarını kendi hâline bırakma stratejisi. Bu strateji ABD kuvvetlerini 1942–1943’te Solomon ve Gilbert adalarından 1945’te Iwo Jima’ya ve Okinava’ya taşıdı."
      }
    },
    {
      k: { en: "Kamikaze", tr: "Kamikaze" },
      x: {
        en: "Japanese for divine wind, after the typhoons said to have wrecked Mongol invasion fleets in the 13th century. From October 1944 Japan sent young airmen on suicide missions to crash their planes into Allied ships; thousands died, above all off the Philippines and Okinawa.",
        tr: "Japoncada ilahi rüzgâr demektir; adını, 13. yüzyılda Moğol istila filolarını dağıttığına inanılan tayfunlardan alır. Ekim 1944’ten itibaren Japonya genç pilotlarını, uçaklarını Müttefik gemilerine çarptırmaları için intihar görevlerine gönderdi; başta Filipinler ve Okinava açıklarında olmak üzere binlercesi öldü."
      }
    },
    {
      k: { en: "Kristallnacht", tr: "Kristal Gece (Kristallnacht)" },
      x: {
        en: "The pogrom of 9–10 November 1938, when Nazis across Germany and Austria burned hundreds of synagogues, wrecked Jewish shops and homes and killed at least 91 Jews; some 30,000 Jewish men were sent to concentration camps. The name, Night of Broken Glass, plays down the violence, so many historians prefer November Pogrom.",
        tr: "9–10 Kasım 1938’de Almanya ve Avusturya’nın dört bir yanında Nazilerin yüzlerce sinagogu yaktığı, Yahudilere ait dükkânları ve evleri tahrip ettiği ve en az 91 Yahudiyi öldürdüğü pogrom; yaklaşık 30.000 Yahudi erkek toplama kamplarına gönderildi. Kırık Camlar Gecesi anlamına gelen bu ad yaşanan şiddeti hafife aldığı için, pek çok tarihçi Kasım Pogromu terimini tercih eder."
      }
    },
    {
      k: { en: "Lebensraum", tr: "Lebensraum (yaşam alanı)" },
      x: {
        en: "German for living space: the Nazi idea that Germany had to conquer land in Eastern Europe for German settlers. It meant uprooting, starving or killing the Slavic and Jewish peoples who lived there, and it was a central aim of the war against the Soviet Union.",
        tr: "Almancada yaşam alanı demektir: Almanya’nın Alman yerleşimciler için Doğu Avrupa’da toprak fethetmesi gerektiği yolundaki Nazi düşüncesi. Bu, orada yaşayan Slav ve Yahudi halkların yerinden edilmesi, aç bırakılması ya da öldürülmesi anlamına geliyordu ve Sovyetler Birliği’ne karşı savaşın temel amaçlarından biriydi."
      }
    },
    {
      k: { en: "Lend-Lease", tr: "Ödünç Verme ve Kiralama (Lend-Lease)" },
      x: {
        en: "The American programme, law from 11 March 1941, that supplied weapons, vehicles, food and raw materials to Britain, the Soviet Union, China and other Allies, with payment left to be settled after the war. Aid worth about $50 billion was sent; Türkiye, too, became eligible in December 1941.",
        tr: "ABD’nin 11 Mart 1941’de yasalaşan ve İngiltere’ye, Sovyetler Birliği’ne, Çin’e ve diğer Müttefiklere silah, araç, yiyecek ve hammadde sağlayan programı; ödeme meselesi savaş sonrasına bırakılmıştı. Toplam yaklaşık 50 milyar dolarlık yardım gönderildi; Aralık 1941’de Türkiye de bu yardımdan yararlanabilecek ülkeler arasına alındı."
      }
    },
    {
      k: { en: "Luftwaffe", tr: "Luftwaffe" },
      x: {
        en: "The German air force, led by Hermann Göring. It was vital to the swift victories of 1939–1940 but lost the Battle of Britain, and by 1944 it could no longer defend Germany’s skies against Allied bombers.",
        tr: "Hermann Göring komutasındaki Alman hava kuvvetleri. 1939–1940’taki hızlı zaferlerde kilit rol oynadı, ama Britanya Muharebesi’ni kaybetti; 1944’e gelindiğinde Almanya’nın semalarını Müttefik bombardıman uçaklarına karşı artık savunamıyordu."
      }
    },
    {
      k: { en: "Manhattan Project", tr: "Manhattan Projesi" },
      x: {
        en: "The secret American programme, with British and Canadian participation, that built the first atomic bombs between 1942 and 1945. More than 100,000 people worked for it at sites such as Los Alamos, Oak Ridge and Hanford; its bombs destroyed Hiroshima and Nagasaki in August 1945.",
        tr: "İngiltere ve Kanada’nın da katıldığı, 1942–1945 arasında ilk atom bombalarını geliştiren gizli Amerikan programı. Los Alamos, Oak Ridge ve Hanford gibi tesislerde 100.000’den fazla kişi çalıştı; ürettiği bombalar Ağustos 1945’te Hiroşima ve Nagazaki’yi yerle bir etti."
      }
    },
    {
      k: { en: "Molotov–Ribbentrop Pact", tr: "Molotov–Ribbentrop Paktı" },
      x: {
        en: "The non-aggression treaty between Nazi Germany and the Soviet Union, signed in Moscow on 23 August 1939 by their foreign ministers. A secret protocol divided Eastern Europe into German and Soviet spheres, clearing the way for the invasion of Poland a week later.",
        tr: "Nazi Almanyası ile Sovyetler Birliği arasında 23 Ağustos 1939’da Moskova’da iki ülkenin dışişleri bakanlarınca imzalanan saldırmazlık antlaşması. Gizli bir ek protokol Doğu Avrupa’yı Alman ve Sovyet nüfuz alanlarına ayırdı ve bir hafta sonraki Polonya işgalinin önünü açtı."
      }
    },
    {
      k: { en: "Mulberry harbour", tr: "Mulberry limanı (yapay liman)" },
      x: {
        en: "One of two artificial harbours that the Allies towed across the Channel in sections and assembled off the Normandy beaches after D-Day, so that supplies could be landed before a real port was captured. The American one was wrecked by a storm on 19–22 June 1944; the British one at Arromanches stayed in use for months.",
        tr: "Müttefiklerin parçalar hâlinde yedekte çekerek Manş Denizi’nden geçirdiği ve D-Day’den sonra Normandiya kumsallarının açığında kurduğu iki yapay limandan her biri; amaç, gerçek bir liman ele geçirilene kadar ikmal malzemesini karaya çıkarabilmekti. Amerikan limanı 19–22 Haziran 1944’teki fırtınada parçalandı; Arromanches’taki İngiliz limanı ise aylarca kullanıldı."
      }
    },
    {
      k: { en: "Munich Agreement", tr: "Münih Anlaşması" },
      x: {
        en: "The deal of 29–30 September 1938 between Germany, Britain, France and Italy that forced Czechoslovakia to hand its German-speaking border region, the Sudetenland, to Hitler. Czechoslovakia was not even invited; Chamberlain claimed it had secured peace, but in March 1939 Germany occupied Prague.",
        tr: "Almanya, İngiltere, Fransa ve İtalya arasında 29–30 Eylül 1938’de yapılan ve Çekoslovakya’yı, Almanca konuşulan sınır bölgesi olan Südet bölgesini Hitler’e bırakmaya zorlayan anlaşma. Çekoslovakya görüşmelere çağrılmadı bile; Chamberlain barışı kurtardığını ileri sürdü, ama Almanya Mart 1939’da Prag’ı işgal etti."
      }
    },
    {
      k: { en: "National Chief (Millî Şef)", tr: "Millî Şef" },
      x: {
        en: "The title given to İsmet İnönü as President of Türkiye and leader of the single ruling party, the Republican People’s Party (CHP), after Atatürk’s death in 1938. It reflected the authoritarian style of the war years and fell out of use after the move to multi-party politics in 1946.",
        tr: "Atatürk’ün 1938’deki ölümünün ardından cumhurbaşkanı ve tek iktidar partisi Cumhuriyet Halk Partisi’nin (CHP) genel başkanı olan İsmet İnönü’ye verilen unvan. Savaş yıllarının otoriter yönetim tarzını yansıtıyordu; 1946’da çok partili hayata geçilmesinin ardından kullanımdan düştü."
      }
    },
    {
      k: { en: "Nazi (National Socialism)", tr: "Nazi (Nasyonal Sosyalizm)" },
      x: {
        en: "Short for National Socialist: a member or supporter of Hitler’s National Socialist German Workers’ Party, which ruled Germany as a dictatorship from 1933 to 1945. Its ideology combined extreme nationalism, racism—above all antisemitism—and the belief that Germany must win new land by war.",
        tr: "Nasyonal Sosyalist kelimesinin kısaltması: Almanya’yı 1933–1945 arasında diktatörlükle yöneten, Hitler’in Nasyonal Sosyalist Alman İşçi Partisi’nin üyesi ya da taraftarı. İdeolojisi aşırı milliyetçiliği, ırkçılığı (her şeyden önce antisemitizmi) ve Almanya’nın savaşla yeni topraklar kazanması gerektiği inancını birleştiriyordu."
      }
    },
    {
      k: { en: "Non-belligerent", tr: "Savaş dışı" },
      x: {
        en: "A state that stays out of the fighting while openly favouring one side, unlike a strictly neutral state. Italy called itself non-belligerent from September 1939 to June 1940, and Spain from 1940 to 1943. Türkiye, bound to Britain and France by a treaty of mutual assistance signed in October 1939, kept out of the war in the same way until it declared war on Germany and Japan on 23 February 1945.",
        tr: "Katı biçimde tarafsız bir devletten farklı olarak, çatışmaya katılmadan bir tarafı açıkça destekleyen devletin durumu. İtalya Eylül 1939’dan Haziran 1940’a, İspanya da 1940’tan 1943’e kadar kendini savaş dışı ilan etti. Ekim 1939’da imzalanan karşılıklı yardım antlaşmasıyla İngiltere ve Fransa’ya bağlı olan Türkiye de aynı yolla savaşın dışında kaldı ve 23 Şubat 1945’te Almanya ile Japonya’ya savaş ilan etti."
      }
    },
    {
      k: { en: "Nuremberg trials", tr: "Nürnberg davaları" },
      x: {
        en: "Trials of Nazi leaders held in Nuremberg after the war. In the main trial, before an International Military Tribunal set up by the four Allied powers (November 1945 – October 1946), 12 of the 22 defendants were sentenced to death, 7 to prison and 3 were acquitted. It established that leaders can be punished for aggressive war, war crimes and crimes against humanity; twelve further trials followed, of doctors, lawyers, industrialists, generals and SS officers.",
        tr: "Savaştan sonra Nürnberg’de Nazi liderlerine karşı açılan davalar. Dört Müttefik devletin kurduğu Uluslararası Askerî Mahkeme’deki ana davada (Kasım 1945 – Ekim 1946) 22 sanıktan 12’si ölüm, 7’si hapis cezasına çarptırıldı, 3’ü beraat etti. Dava, liderlerin saldırı savaşı, savaş suçları ve insanlığa karşı suçlar nedeniyle cezalandırılabileceğini ortaya koydu; ardından doktorların, hukukçuların, sanayicilerin, generallerin ve SS subaylarının yargılandığı on iki dava daha görüldü."
      }
    },
    {
      k: { en: "Operation Barbarossa", tr: "Barbarossa Harekâtı" },
      x: {
        en: "The code name, taken from a medieval German emperor, for Germany’s invasion of the Soviet Union, launched on 22 June 1941 with more than three million German troops alongside Romanian, Finnish and other allied forces. It aimed to destroy the Red Army within months, but it was halted before Moscow in December 1941, and the war in the East went on for almost four more years.",
        tr: "Almanya’nın Sovyetler Birliği’ni işgalinin, adını bir Orta Çağ Alman imparatorundan alan kod adı. 22 Haziran 1941’de, Romen, Fin ve diğer müttefik kuvvetlerin yanı sıra üç milyonu aşkın Alman askeriyle başladı; Kızıl Ordu’yu birkaç ay içinde yok etmeyi amaçlıyordu, ama Aralık 1941’de Moskova önlerinde durduruldu ve Doğu’daki savaş neredeyse dört yıl daha sürdü."
      }
    },
    {
      k: { en: "Order No. 227", tr: "227 Sayılı Emir" },
      x: {
        en: "Stalin’s order of 28 July 1942, issued as the Germans drove towards Stalingrad and the Caucasus, remembered by its slogan “Not a step back!” It banned retreat without orders and set up penal units and, behind the front line, blocking detachments with orders to shoot soldiers who fled.",
        tr: "Almanların Stalingrad’a ve Kafkasya’ya doğru ilerlediği günlerde Stalin’in 28 Temmuz 1942’de yayımladığı, “Bir adım bile geri yok!” sloganıyla hatırlanan emir. Emir almadan geri çekilmeyi yasakladı; ceza birlikleri ve cephe hattının gerisinde, kaçan askerlere ateş etme emri verilmiş engelleme müfrezeleri kurdu."
      }
    },
    {
      k: { en: "Partisans", tr: "Partizanlar" },
      x: {
        en: "Irregular fighters who waged guerrilla war behind enemy lines—blowing up railways, ambushing troops and gathering intelligence. The largest movements were in the occupied Soviet Union and in Yugoslavia, where Tito’s Partisans grew into a full army; the Germans answered with savage reprisals against civilians.",
        tr: "Düşman hatlarının gerisinde gerilla savaşı yürüten, demiryollarını havaya uçuran, birliklere pusu kuran ve istihbarat toplayan düzensiz savaşçılar. En büyük partizan hareketleri işgal altındaki Sovyet topraklarında ve Yugoslavya’daydı; Yugoslavya’da Tito’nun partizanları gerçek bir orduya dönüştü. Almanlar ise sivillere yönelik acımasız misillemelerle karşılık verdi."
      }
    },
    {
      k: { en: "Phoney War", tr: "Garip Savaş (Phoney War)" },
      x: {
        en: "The quiet months from September 1939 to April 1940, when Britain and France were at war with Germany but there was almost no fighting on land in the West. The French called it the drôle de guerre, the strange war; it ended with the German invasions of Denmark and Norway in April 1940 and of France and the Low Countries in May.",
        tr: "Eylül 1939’dan Nisan 1940’a kadar süren sakin aylar: İngiltere ve Fransa Almanya ile savaş hâlindeydi, ama Batı’da karada neredeyse hiç çatışma yaşanmadı. Fransızlar buna drôle de guerre (garip savaş) dedi; dönem, Almanya’nın Nisan 1940’ta Danimarka’yı ve Norveç’i, mayısta da Fransa’yı, Hollanda’yı, Belçika’yı ve Lüksemburg’u işgaliyle sona erdi."
      }
    },
    {
      k: { en: "Radar", tr: "Radar" },
      x: {
        en: "A way of detecting aircraft and ships at a distance with radio waves reflected from them. Britain’s chain of coastal radar stations gave early warning of German raids in the Battle of Britain, and radar later helped Allied ships and aircraft hunt U-boats.",
        tr: "Uçakları ve gemileri, onlardan yansıyan radyo dalgalarıyla uzaktan tespit etme yöntemi. İngiltere’nin kıyı boyunca kurduğu radar istasyonları zinciri Britanya Muharebesi’nde Alman saldırılarını önceden haber verdi; radar daha sonra Müttefik gemi ve uçaklarının denizaltıları avlamasına da yardım etti."
      }
    },
    {
      k: { en: "Rasputitsa", tr: "Rasputitsa (çamur mevsimi)" },
      x: {
        en: "The Russian name for the season of impassable roads, when the spring thaw and autumn rains turn unpaved roads into deep mud. In October–November 1941 it slowed the German advance on Moscow, and every spring and autumn it bogged down both armies.",
        tr: "Rusçada yolların geçilmez hâle geldiği mevsimin adı: ilkbaharda kar erimesi, sonbaharda da yağmurlarla toprak yollar derin bir çamura dönüşür. Ekim–Kasım 1941’de Almanların Moskova’ya ilerleyişini yavaşlattı; her ilkbahar ve sonbaharda iki orduyu da çamura saplıyordu."
      }
    },
    {
      k: { en: "Red Army", tr: "Kızıl Ordu" },
      x: {
        en: "The army of the Soviet Union, officially the Workers’ and Peasants’ Red Army. Weakened by Stalin’s purges of its officers in 1937–1938 and shattered in 1941, it rebuilt itself and drove the Germans back from Stalingrad to Berlin.",
        tr: "Sovyetler Birliği’nin ordusu; resmî adı İşçi ve Köylü Kızıl Ordusu’ydu. Stalin’in 1937–1938’de subaylarını hedef alan tasfiyeleriyle zayıflamış, 1941’de ağır darbeler almıştı; ama kendini yeniden kurdu ve Almanları Stalingrad’dan Berlin’e kadar geri sürdü."
      }
    },
    {
      k: { en: "Resistance", tr: "Direniş" },
      x: {
        en: "The underground movements that opposed the occupiers in almost every country Germany and Japan conquered. Their members hid Jews and Allied airmen, printed secret newspapers, spied, sabotaged railways and factories and, in some places, fought open battles; many paid with their lives.",
        tr: "Almanya’nın ve Japonya’nın işgal ettiği hemen her ülkede işgalcilere karşı çıkan yeraltı hareketleri. Üyeleri Yahudileri ve Müttefik havacıları sakladı, gizli gazeteler bastı, casusluk yaptı, demiryollarını ve fabrikaları sabote etti, bazı yerlerde de açık çatışmaya girdi; pek çoğu bunu canıyla ödedi."
      }
    },
    {
      k: { en: "Scorched earth", tr: "Yakılmış toprak politikası" },
      x: {
        en: "Destroying everything an advancing enemy could use—crops, factories, bridges, railways, whole villages—before retreating. The Soviets did it in 1941, and the retreating Germans did it on a far greater scale in 1943–1944, with terrible consequences for civilians.",
        tr: "Geri çekilmeden önce ilerleyen düşmanın işine yarayabilecek her şeyi (ekinleri, fabrikaları, köprüleri, demiryollarını, hatta bütün köyleri) yok etmek. Sovyetler bunu 1941’de yaptı; 1943–1944’te geri çekilen Almanlar ise çok daha büyük ölçekte uyguladı ve bunun bedelini en ağır biçimde siviller ödedi."
      }
    },
    {
      k: { en: "SS", tr: "SS" },
      x: {
        en: "Short for Schutzstaffel, protection squad: the Nazi Party’s elite force under Heinrich Himmler. It grew from Hitler’s bodyguard into a vast organisation that controlled the police, ran the concentration and death camps and the Einsatzgruppen, and fielded its own combat troops, the Waffen-SS; the Nuremberg tribunal declared it a criminal organisation.",
        tr: "Schutzstaffel (koruma birliği) kelimesinin kısaltması: Heinrich Himmler komutasındaki Nazi Partisi’nin seçkin gücü. Hitler’in koruma birliği olarak doğdu; zamanla polisi denetleyen, toplama ve ölüm kamplarını ve Einsatzgruppen’i yöneten, Waffen-SS adıyla kendi muharip birliklerini de kuran dev bir örgüte dönüştü. Nürnberg’deki mahkeme bu örgütü suç örgütü ilan etti."
      }
    },
    {
      k: { en: "Straits and the Montreux Convention", tr: "Boğazlar ve Montrö Boğazlar Sözleşmesi" },
      x: {
        en: "The Straits—the Bosphorus, the Sea of Marmara and the Dardanelles—are the only sea route between the Black Sea and the Mediterranean. The Montreux Convention, signed on 20 July 1936, gave Türkiye back full control of them, with the right to fortify them. While Türkiye stayed out of the war, the convention closed them to the warships of the countries at war, so the Straits were a constant object of pressure from both sides.",
        tr: "Boğazlar (İstanbul Boğazı, Marmara Denizi ve Çanakkale Boğazı) Karadeniz ile Akdeniz arasındaki tek deniz yoludur. 20 Temmuz 1936’da imzalanan Montrö Boğazlar Sözleşmesi, Boğazlar üzerindeki tam denetimi ve onları tahkim etme hakkını Türkiye’ye geri verdi. Türkiye savaşa girmediği sürece Boğazlar savaşan devletlerin savaş gemilerine kapalıydı; bu yüzden savaş boyunca iki tarafın da sürekli baskısına konu oldu."
      }
    },
    {
      k: { en: "Strategic bombing", tr: "Stratejik bombardıman" },
      x: {
        en: "Bombing aimed not at armies but at an enemy’s industry, transport and cities, to cripple its war effort and break civilian morale. Germany bombed Warsaw, Rotterdam and British cities; Britain and the United States bombed Germany and Japan on a far greater scale, killing hundreds of thousands of civilians—the fire raid on Tokyo of 9–10 March 1945 alone killed some 80,000–100,000 people.",
        tr: "Orduları değil, düşmanın sanayisini, ulaşımını ve şehirlerini hedef alan; savaş gücünü felce uğratmayı ve halkın moralini kırmayı amaçlayan bombardıman. Almanya Varşova’yı, Rotterdam’ı ve İngiliz şehirlerini bombaladı; İngiltere ve ABD ise Almanya ile Japonya’yı çok daha büyük ölçekte bombalayarak yüz binlerce sivili öldürdü. Yalnızca 9–10 Mart 1945’teki Tokyo yangın baskını 80.000–100.000 civarında insanın ölümüne yol açtı."
      }
    },
    {
      k: { en: "Sürgün (the Crimean Tatar deportation)", tr: "Sürgün (Kırım Tatarlarının sürgünü)" },
      x: {
        en: "Crimean Tatar for exile: the Soviet deportation of the whole Crimean Tatar people, about 190,000 people, which began on 18 May 1944 on Stalin’s orders, on the false charge that they had collaborated with the Germans as a nation. They were crammed into freight trains and sent mainly to Uzbekistan; tens of thousands died on the way and in the harsh first years of exile, and most could return to Crimea only from 1989. Chechens, Ingush, Kalmyks, the Meskhetian (Ahıska) Turks and other peoples were deported in the same way in 1943–1944.",
        tr: "Kırım Tatarlarının kendi trajedilerine verdiği ad: halkın tamamının, Almanlarla topluca işbirliği yaptığı yolundaki asılsız suçlamayla, Stalin’in emriyle 18 Mayıs 1944’te başlayan sürgünü; yaklaşık 190.000 kişi yurdundan koparıldı. Yük vagonlarına doldurularak başta Özbekistan olmak üzere uzak bölgelere gönderildiler; on binlercesi yolda ve sürgünün ağır ilk yıllarında öldü, çoğu ancak 1989’dan sonra Kırım’a dönebildi. Çeçenler, İnguşlar, Kalmuklar, Ahıska Türkleri ve başka halklar da 1943–1944’te aynı biçimde sürüldü."
      }
    },
    {
      k: { en: "U-boat", tr: "Denizaltı (U-botu)" },
      x: {
        en: "A German submarine, from Unterseeboot, undersea boat. U-boats sank thousands of Allied merchant ships in the Battle of the Atlantic, but about three-quarters of the men who served in them died.",
        tr: "Almanca Unterseeboot (deniz altı teknesi) kelimesinden gelen, Alman denizaltılarına verilen ad. U-botları Atlantik Muharebesi’nde binlerce Müttefik ticaret gemisini batırdı; ama bu denizaltılarda görev yapanların yaklaşık dörtte üçü hayatını kaybetti."
      }
    },
    {
      k: { en: "Unconditional surrender", tr: "Kayıtsız şartsız teslim" },
      x: {
        en: "Surrender without any negotiated terms. Roosevelt announced at the Casablanca Conference in January 1943 that the Allies would accept nothing less from Germany, Italy and Japan, so that no enemy government could bargain its way out of defeat.",
        tr: "Pazarlıkla belirlenmiş hiçbir koşula bağlı olmayan teslimiyet. Roosevelt, Ocak 1943’teki Kazablanka Konferansı’nda Müttefiklerin Almanya’dan, İtalya’dan ve Japonya’dan bundan azını kabul etmeyeceğini açıkladı; amaç, hiçbir düşman hükûmetinin yenilgiden pazarlıkla sıyrılamamasıydı."
      }
    },
    {
      k: { en: "United Nations", tr: "Birleşmiş Milletler" },
      x: {
        en: "First the name of the wartime alliance, from the Declaration by United Nations of 1 January 1942; then the international organisation founded to keep the peace. Its Charter was signed in San Francisco on 26 June 1945 and came into force on 24 October 1945; Türkiye was one of its founding members.",
        tr: "Önce savaş ittifakının adıydı (1 Ocak 1942 tarihli Birleşmiş Milletler Beyannamesi); ardından barışı korumak için kurulan uluslararası örgütün adı oldu. Örgütün Şartı 26 Haziran 1945’te San Francisco’da imzalandı ve 24 Ekim 1945’te yürürlüğe girdi; Türkiye kurucu üyeler arasındaydı."
      }
    },
    {
      k: { en: "V-1 and V-2", tr: "V-1 ve V-2" },
      x: {
        en: "German long-range weapons fired at London, Antwerp and other targets: the V-1 flying bomb from June 1944 and the V-2 rocket from September 1944. The V stood for Vergeltung, revenge; they killed thousands of civilians, yet more prisoners died building the V-2 as slave labourers, above all at the Mittelbau-Dora camp, than were killed by it.",
        tr: "Almanya’nın Londra’ya, Anvers’e ve başka hedeflere fırlattığı uzun menzilli silahlar: Haziran 1944’ten itibaren V-1 uçan bombası, Eylül 1944’ten itibaren V-2 roketi. V harfi, Almancada intikam anlamına gelen Vergeltung kelimesinden gelir; binlerce sivil öldürdüler, ama V-2’yi, başta Mittelbau-Dora kampında olmak üzere köle işçi olarak üretmeye zorlanan tutsaklardan ölenlerin sayısı, bu roketin öldürdüğü insanlardan fazladır."
      }
    },
    {
      k: { en: "Vichy France", tr: "Vichy Fransası" },
      x: {
        en: "The French regime led by Marshal Pétain from July 1940 to August 1944, named after the spa town that was its seat. It governed the unoccupied south until the Germans occupied that too in November 1942, collaborated with Germany and helped the Germans deport about 76,000 Jews from France, most of whom were murdered.",
        tr: "Mareşal Pétain’in Temmuz 1940’tan Ağustos 1944’e kadar yönettiği, adını hükûmet merkezi olan kaplıca kasabasından alan Fransız rejimi. Almanlar Kasım 1942’de orayı da işgal edene kadar ülkenin işgal edilmemiş güneyini yönetti; Almanya ile işbirliği yaptı ve Almanların Fransa’dan yaklaşık 76.000 Yahudiyi sürgün etmesine yardım etti; bunların çoğu öldürüldü."
      }
    },
    {
      k: { en: "Village Institutes (Köy Enstitüleri)", tr: "Köy Enstitüleri" },
      x: {
        en: "Boarding schools set up in Türkiye by a law of 17 April 1940 to train gifted village children as teachers, who went back to the countryside to teach reading and writing, farming and crafts. Under Education Minister Hasan Âli Yücel and the educator İsmail Hakkı Tonguç, 21 institutes were opened; after 1946 they came under political attack, and in 1954 they were turned into ordinary teacher-training schools.",
        tr: "Yetenekli köy çocuklarını öğretmen olarak yetiştirip köylerine geri göndermek amacıyla 17 Nisan 1940 tarihli kanunla kurulan yatılı okullar; mezunları köylerde okuma yazmanın yanı sıra tarım ve zanaat da öğretti. Millî Eğitim Bakanı Hasan Âli Yücel ile eğitimci İsmail Hakkı Tonguç’un öncülüğünde 21 enstitü açıldı; 1946’dan sonra siyasi saldırıların hedefi olan enstitüler 1954’te sıradan öğretmen okullarına dönüştürüldü."
      }
    },
    {
      k: { en: "Wehrmacht", tr: "Wehrmacht" },
      x: {
        en: "The armed forces of Nazi Germany from 1935 to 1945: the army (Heer), the navy (Kriegsmarine) and the air force (Luftwaffe). The postwar image of a clean Wehrmacht untouched by Nazi crimes is a myth: its units took part in the murder of Jews, prisoners of war and civilians, above all in the East.",
        tr: "Nazi Almanyası’nın 1935–1945 arasındaki silahlı kuvvetleri: kara kuvvetleri (Heer), deniz kuvvetleri (Kriegsmarine) ve hava kuvvetleri (Luftwaffe). Savaştan sonra yayılan, Nazi suçlarına bulaşmamış temiz bir Wehrmacht imajı efsaneden ibarettir: birlikleri, özellikle Doğu’da, Yahudilerin, savaş esirlerinin ve sivillerin öldürülmesine katıldı."
      }
    },
    {
      k: { en: "Wolf pack", tr: "Kurt sürüsü" },
      x: {
        en: "The U-boat tactic of massing several submarines to attack a convoy together. Wolf packs did great damage from 1940 to early 1943, until more escorts, long-range aircraft, radar and codebreaking turned the Battle of the Atlantic in the Allies’ favour in May 1943.",
        tr: "Birden fazla denizaltının bir konvoya birlikte saldırmak üzere toplanması taktiği. Kurt sürüleri 1940’tan 1943 başına kadar ağır kayıplar verdirdi; ancak daha fazla refakat gemisi, uzun menzilli uçaklar, radar ve şifre çözme sayesinde Atlantik Muharebesi Mayıs 1943’te Müttefiklerin lehine döndü."
      }
    }
  ];

  W.people = [
    /* ---- Leaders: the Allies ---- */
    {
      n: "Winston Churchill", life: "1874–1965", side: "allied",
      role: { en: "Prime Minister of Britain, 1940–1945", tr: "İngiltere Başbakanı (1940–1945)" },
      x: {
        en: "Became Prime Minister on 10 May 1940, the day Germany attacked in the West, and refused to seek terms with Hitler after France fell. His speeches held Britain together through 1940, and he built the wartime alliance with Roosevelt and, from 1941, with Stalin.",
        tr: "Almanya’nın Batı’da saldırıya geçtiği 10 Mayıs 1940’ta başbakan oldu ve Fransa düştükten sonra Hitler’le barış arama fikrini reddetti. Konuşmalarıyla 1940’ın en zor günlerinde İngiltere’yi ayakta tuttu; Roosevelt’le ve 1941’den itibaren Stalin’le savaş ittifakını kurdu."
      }
    },
    {
      n: "Franklin D. Roosevelt", life: "1882–1945", side: "allied",
      role: { en: "President of the United States, 1933–1945", tr: "ABD Başkanı (1933–1945)" },
      x: {
        en: "Elected four times, he backed Britain with Lend-Lease before the United States entered the war and led the country after Pearl Harbor. He shaped the alliance with Churchill and Stalin and the plans for the United Nations, but died on 12 April 1945, weeks before Germany surrendered.",
        tr: "Dört kez başkan seçildi; ABD savaşa girmeden önce Ödünç Verme ve Kiralama (Lend-Lease) yasasıyla İngiltere’yi destekledi, Pearl Harbor baskınından sonra da ülkesini savaşta yönetti. Churchill ve Stalin’le kurulan ittifakı ve Birleşmiş Milletler planlarını biçimlendirdi, ama Almanya’nın teslim olmasından birkaç hafta önce, 12 Nisan 1945’te öldü."
      }
    },
    {
      n: "Joseph Stalin", life: "1878–1953", side: "allied",
      role: { en: "Dictator of the Soviet Union", tr: "Sovyetler Birliği’nin diktatörü" },
      x: {
        en: "Ruled the Soviet Union from the late 1920s as a dictator whose forced collectivisation, purges and labour camps cost millions of lives. He made a pact with Hitler in 1939, was caught unprepared by the German invasion of 1941, and then led the Soviet war effort to victory at an immense cost.",
        tr: "1920’lerin sonundan itibaren Sovyetler Birliği’ni, zorla kolektifleştirme, tasfiyeler ve çalışma kamplarıyla milyonlarca insanın ölümüne yol açan bir diktatör olarak yönetti. 1939’da Hitler’le pakt yaptı, 1941’deki Alman saldırısına hazırlıksız yakalandı; ardından Sovyet savaş çabasını korkunç bir bedelle zafere taşıdı."
      }
    },
    {
      n: "Neville Chamberlain", life: "1869–1940", side: "allied",
      role: { en: "Prime Minister of Britain, 1937–1940", tr: "İngiltere Başbakanı (1937–1940)" },
      x: {
        en: "He tried to keep the peace by meeting Hitler’s demands, above all at Munich in September 1938, and abandoned that policy only when German troops entered Prague in March 1939. He declared war on Germany on 3 September 1939, resigned in May 1940 and died that November.",
        tr: "Barışı korumak için, başta Eylül 1938’deki Münih Anlaşması olmak üzere, Hitler’in taleplerini karşılama yolunu seçti; bu politikadan ancak Alman birlikleri Mart 1939’da Prag’a girince vazgeçti. 3 Eylül 1939’da Almanya’ya savaş ilan etti, Mayıs 1940’ta istifa etti ve aynı yılın kasım ayında öldü."
      }
    },
    {
      n: "Vyacheslav Molotov", life: "1890–1986", side: "allied",
      role: { en: "Soviet Foreign Minister, 1939–1949", tr: "Sovyet Dışişleri Bakanı (1939–1949)" },
      x: {
        en: "Stalin’s Foreign Minister from May 1939, he signed the pact with Nazi Germany on 23 August 1939 and announced the German invasion to the Soviet people by radio on 22 June 1941. In June 1945 he told Türkiye’s ambassador that a new treaty would require Soviet bases on the Straits and the cession of Kars and Ardahan, pressure that pushed Türkiye towards the West.",
        tr: "Mayıs 1939’dan itibaren Stalin’in dışişleri bakanıydı; 23 Ağustos 1939’da Nazi Almanyası ile paktı imzaladı ve 22 Haziran 1941’de Alman saldırısını radyodan Sovyet halkına duyurdu. Haziran 1945’te Türkiye’nin Moskova büyükelçisine, yeni bir antlaşma için Boğazlar’da Sovyet üsleri kurulması ve Kars ile Ardahan’ın bırakılması gerektiğini söyledi; bu baskı Türkiye’yi Batı’ya yöneltti."
      }
    },
    {
      n: "Charles de Gaulle", life: "1890–1970", side: "allied",
      role: { en: "Leader of the Free French", tr: "Özgür Fransızların lideri" },
      x: {
        en: "A newly promoted general and junior war minister who refused to accept France’s defeat, he called on the French to fight on in a BBC broadcast from London on 18 June 1940. He built up the Free French forces and in August 1944 returned to liberated Paris at the head of a provisional government.",
        tr: "Fransa’nın yenilgisini kabul etmeyen, yeni terfi etmiş bir general ve Savaş Bakanlığı müsteşarıydı; 18 Haziran 1940’ta Londra’dan BBC’de yaptığı yayında Fransızları savaşı sürdürmeye çağırdı. Özgür Fransız kuvvetlerini kurdu ve Ağustos 1944’te geçici hükûmetin başında kurtarılmış Paris’e döndü."
      }
    },
    {
      n: "Chiang Kai-shek", life: "1887–1975", side: "allied",
      role: { en: "Leader of Nationalist China", tr: "Milliyetçi Çin’in lideri" },
      x: {
        en: "As head of the Nationalist (Guomindang) government he led China’s resistance to the Japanese invasion from 1937, moving his capital far inland to Chongqing. After losing the civil war to Mao’s Communists, he withdrew to Taiwan in 1949.",
        tr: "Milliyetçi (Guomindang) hükûmetin başı olarak 1937’den itibaren Çin’in Japon işgaline karşı direnişini yönetti ve başkenti iç bölgelerdeki Chongqing’e taşıdı. İç savaşı Mao’nun komünistlerine kaybedince 1949’da Tayvan’a çekildi."
      }
    },
    {
      n: "Mao Zedong", life: "1893–1976", side: "allied",
      role: { en: "Leader of the Chinese Communists", tr: "Çin komünistlerinin lideri" },
      x: {
        en: "From his base at Yan’an he directed the Communists’ guerrilla war against Japan while building up their strength for the coming struggle with Chiang’s Nationalists. He won the civil war and proclaimed the People’s Republic of China on 1 October 1949; his later policies caused a famine that killed tens of millions.",
        tr: "Yenan’daki üssünden komünistlerin Japonya’ya karşı gerilla savaşını yönetirken, Çan Kay-şek’in milliyetçileriyle yaklaşan mücadele için de güç topladı. İç savaşı kazanarak 1 Ekim 1949’da Çin Halk Cumhuriyeti’ni ilan etti; sonraki politikaları on milyonlarca insanın öldüğü bir kıtlığa yol açtı."
      }
    },
    {
      n: "Josip Broz Tito", life: "1892–1980", side: "allied",
      role: { en: "Leader of the Yugoslav Partisans", tr: "Yugoslav partizanlarının lideri" },
      x: {
        en: "Led the Communist Partisans against the Germans, the Italians and their local allies, building one of the largest resistance armies in occupied Europe. He then ruled Yugoslavia until his death in 1980, breaking with Stalin in 1948.",
        tr: "Komünist partizanları Almanlara, İtalyanlara ve onların yerli müttefiklerine karşı yönetti ve işgal altındaki Avrupa’nın en büyük direniş ordularından birini kurdu. Savaştan sonra 1980’deki ölümüne kadar Yugoslavya’yı yönetti; 1948’de Stalin’le yollarını ayırdı."
      }
    },
    {
      n: "Harry S. Truman", life: "1884–1972", side: "allied",
      role: { en: "President of the United States, 1945–1953", tr: "ABD Başkanı (1945–1953)" },
      x: {
        en: "Vice-president for less than three months, he became President when Roosevelt died on 12 April 1945. He saw the war in Europe end, attended the Potsdam Conference and approved the atomic bombings of Hiroshima and Nagasaki; his Truman Doctrine of 1947 brought American aid to Greece and Türkiye.",
        tr: "Üç aydan kısa süren başkan yardımcılığının ardından, Roosevelt’in 12 Nisan 1945’te ölmesi üzerine başkan oldu. Avrupa’daki savaşın sona erişini gördü, Potsdam Konferansı’na katıldı ve Hiroşima ile Nagazaki’ye atom bombası atılmasını onayladı; 1947’de ilan ettiği Truman Doktrini Yunanistan’a ve Türkiye’ye Amerikan yardımı getirdi."
      }
    },
    {
      n: "Clement Attlee", life: "1883–1967", side: "allied",
      role: { en: "Labour leader; Prime Minister of Britain, 1945–1951", tr: "İşçi Partisi lideri; İngiltere Başbakanı (1945–1951)" },
      x: {
        en: "Leader of the Labour Party, he joined Churchill’s War Cabinet in May 1940 and became Deputy Prime Minister in 1942. After Labour’s landslide victory in the general election of July 1945 he replaced Churchill as Prime Minister in the middle of the Potsdam Conference.",
        tr: "İşçi Partisi’nin lideri olarak Mayıs 1940’ta Churchill’in Savaş Kabinesi’ne girdi, 1942’de başbakan yardımcısı oldu. Temmuz 1945 genel seçimlerinde partisinin ezici zaferinin ardından, Potsdam Konferansı sürerken Churchill’in yerine başbakan oldu."
      }
    },

    /* ---- Leaders: the Axis, collaboration, neutrality ---- */
    {
      n: "Adolf Hitler", life: "1889–1945", side: "axis",
      role: { en: "Nazi dictator of Germany, 1933–1945", tr: "Nazi Almanyası’nın diktatörü (1933–1945)" },
      x: {
        en: "Leader of the Nazi Party, he came to power in January 1933 and turned Germany into a dictatorship bent on conquest and racial persecution. He started the war by invading Poland, bears the chief responsibility for the Holocaust and killed himself in Berlin on 30 April 1945.",
        tr: "Nazi Partisi’nin lideri olarak Ocak 1933’te iktidara geldi ve Almanya’yı fetih ve ırkçı zulüm peşindeki bir diktatörlüğe dönüştürdü. Polonya’yı işgal ederek savaşı başlattı; Holokost’un baş sorumlusudur ve 30 Nisan 1945’te Berlin’de intihar etti."
      }
    },
    {
      n: "Heinrich Himmler", life: "1900–1945", side: "axis",
      role: { en: "Head of the SS and police; an architect of the Holocaust", tr: "SS örgütünün ve polisin başı; Holokost’un mimarlarından" },
      x: {
        en: "As head of the SS and of all German police, he was one of the chief organisers of the Holocaust: his apparatus ran the concentration and death camps and the killing squads in the East. Captured by British troops in May 1945, he killed himself with poison before he could be tried.",
        tr: "SS örgütünün ve bütün Alman polisinin başı olarak Holokost’un baş örgütleyicilerinden biriydi: toplama ve ölüm kampları ile Doğu’daki ölüm mangaları onun emrindeki aygıt tarafından yönetiliyordu. Mayıs 1945’te İngiliz askerlerince yakalandı ve yargılanamadan zehir içerek intihar etti."
      }
    },
    {
      n: "Reinhard Heydrich", life: "1904–1942", side: "axis",
      role: { en: "Head of the Reich Security Main Office; an architect of the Holocaust", tr: "Reich Güvenlik Ana Dairesi’nin başı; Holokost’un mimarlarından" },
      x: {
        en: "Himmler’s deputy and head of the Reich Security Main Office, he organised the Einsatzgruppen and chaired the Wannsee Conference of 20 January 1942, which coordinated the murder of Europe’s Jews. Czech and Slovak parachutists sent from Britain fatally wounded him in Prague in May 1942; in revenge the Nazis destroyed the village of Lidice.",
        tr: "Himmler’in yardımcısı ve Reich Güvenlik Ana Dairesi’nin başı olarak Einsatzgruppen’i örgütledi ve Avrupa Yahudilerinin katledilmesinin koordine edildiği 20 Ocak 1942 tarihli Wannsee Konferansı’na başkanlık etti. İngiltere’den gönderilen Çek ve Slovak paraşütçüler onu Mayıs 1942’de Prag’da ölümcül biçimde yaraladı; Naziler intikam için Lidice köyünü yerle bir etti."
      }
    },
    {
      n: "Benito Mussolini", life: "1883–1945", side: "axis",
      role: { en: "Fascist dictator of Italy, 1922–1943", tr: "İtalya’nın faşist diktatörü (1922–1943)" },
      x: {
        en: "The founder of Fascism ruled Italy from 1922, conquered Ethiopia in 1935–1936 and took Italy into the war beside Hitler in June 1940. Overthrown in July 1943, he led a German-backed puppet state in the north until Italian partisans caught and shot him in April 1945.",
        tr: "Faşizmin kurucusu, 1922’den itibaren İtalya’yı yönetti, 1935–1936’da Etiyopya’yı işgal etti ve Haziran 1940’ta İtalya’yı Hitler’in yanında savaşa soktu. Temmuz 1943’te devrildikten sonra kuzeyde Almanların desteklediği bir kukla devletin başında kaldı; Nisan 1945’te İtalyan partizanlarca yakalanıp kurşuna dizildi."
      }
    },
    {
      n: "Hirohito", life: "1901–1989", side: "axis",
      role: { en: "Emperor of Japan, 1926–1989", tr: "Japonya İmparatoru (1926–1989)" },
      x: {
        en: "Japan’s wars in China and the Pacific were fought in his name, and historians still debate how far he shaped the decisions. On 15 August 1945 his recorded voice announced the surrender on the radio; the American occupation kept him on the throne.",
        tr: "Japonya’nın Çin’deki ve Pasifik’teki savaşları onun adına yürütüldü; kararlarda ne ölçüde belirleyici olduğu tarihçiler arasında hâlâ tartışılıyor. 15 Ağustos 1945’te radyoda yayınlanan kayıtlı sesiyle teslimiyeti duyurdu; Amerikan işgal yönetimi onu tahtta bıraktı."
      }
    },
    {
      n: "Hideki Tojo", life: "1884–1948", side: "axis",
      role: { en: "Japanese general; Prime Minister, 1941–1944", tr: "Japon general; Başbakan (1941–1944)" },
      x: {
        en: "An army general, he became Prime Minister in October 1941 and led Japan into war with the United States and Britain that December. He resigned after the loss of Saipan in July 1944; convicted of war crimes by the Tokyo tribunal, he was hanged in 1948.",
        tr: "Ekim 1941’de başbakan olan bu ordu generali, aynı yılın aralık ayında Japonya’yı ABD ve İngiltere’ye karşı savaşa soktu. Temmuz 1944’te Saipan’ın kaybedilmesinin ardından istifa etti; Tokyo’daki uluslararası mahkemede savaş suçlarından mahkûm edildi ve 1948’de idam edildi."
      }
    },
    {
      n: "Philippe Pétain", life: "1856–1951", side: "axis",
      role: { en: "Head of the Vichy regime, 1940–1944", tr: "Vichy rejiminin başı (1940–1944)" },
      x: {
        en: "Revered as the hero of Verdun in the First World War, he sought an armistice with Germany in June 1940 and then led the collaborationist Vichy regime. His government passed anti-Jewish laws and helped deport Jews; sentenced to death in 1945, he had the sentence commuted to life imprisonment.",
        tr: "Birinci Dünya Savaşı’nda Verdun kahramanı olarak ün kazanmıştı; Haziran 1940’ta Almanya’dan mütareke istedi, ardından işbirlikçi Vichy rejiminin başına geçti. Hükûmeti Yahudi karşıtı yasalar çıkardı ve Yahudilerin sürgün edilmesine yardım etti; 1945’te ölüm cezasına çarptırıldı, cezası ömür boyu hapse çevrildi."
      }
    },
    {
      n: "Francisco Franco", life: "1892–1975", side: "neutral",
      role: { en: "Dictator of Spain, 1939–1975", tr: "İspanya diktatörü (1939–1975)" },
      x: {
        en: "Won the Spanish Civil War of 1936–1939 with help from Hitler and Mussolini. He met Hitler at Hendaye in October 1940 but kept Spain out of the war, while sending the volunteer Blue Division to fight against the Soviet Union.",
        tr: "1936–1939 İspanya İç Savaşı’nı Hitler’in ve Mussolini’nin yardımıyla kazandı. Ekim 1940’ta Hendaye’de Hitler’le görüştü ama İspanya’yı savaşın dışında tuttu; öte yandan Sovyetler Birliği’ne karşı savaşmak üzere gönüllülerden oluşan Mavi Tümen’i gönderdi."
      }
    },

    /* ---- Commanders: the Allies ---- */
    {
      n: "Georgy Zhukov", life: "1896–1974", side: "allied",
      role: { en: "Marshal of the Soviet Union", tr: "Sovyetler Birliği Mareşali" },
      x: {
        en: "The Red Army’s best-known commander: he defeated the Japanese at Khalkhin Gol in 1939, organised the defence of Moscow in 1941 and helped plan the encirclement at Stalingrad. He led the final assault on Berlin and received Germany’s surrender there on the night of 8–9 May 1945.",
        tr: "Kızıl Ordu’nun en tanınmış komutanı: 1939’da Halhin Gol’de Japonları yendi, 1941’de Moskova savunmasını örgütledi ve Stalingrad’daki kuşatma çemberinin planlanmasında rol aldı. Berlin’e yönelik son taarruzu yönetti ve 8–9 Mayıs 1945 gecesi Almanya’nın teslimiyetini orada kabul etti."
      }
    },
    {
      n: "Konstantin Rokossovsky", life: "1896–1968", side: "allied",
      role: { en: "Soviet marshal", tr: "Sovyet mareşali" },
      x: {
        en: "Arrested in Stalin’s purge of the army in 1937 and held until 1940, he rose to command the Don Front, which destroyed the encircled German Sixth Army at Stalingrad. He went on to play a leading part at Kursk and in Operation Bagration, the great Soviet offensive of summer 1944.",
        tr: "Stalin’in 1937’de orduda başlattığı tasfiyede tutuklandı ve 1940’a kadar hapiste kaldı; sonra Stalingrad’da kuşatılan Alman 6. Ordusu’nu yok eden Don Cephesi’nin komutanlığına yükseldi. Kursk’ta ve 1944 yazının büyük Sovyet taarruzu Bagration Harekâtı’nda da başrol oynadı."
      }
    },
    {
      n: "Vasily Chuikov", life: "1900–1982", side: "allied",
      role: { en: "Soviet general; defender of Stalingrad", tr: "Sovyet generali; Stalingrad’ın savunucusu" },
      x: {
        en: "Commanded the 62nd Army, which clung to the ruins of Stalingrad from September 1942, fighting so close to the Germans that their aircraft could not strike without hitting their own men. His army later fought its way to Berlin, where the city’s garrison surrendered at his headquarters on 2 May 1945.",
        tr: "Eylül 1942’den itibaren Stalingrad’ın yıkıntılarına tutunan 62. Ordu’nun komutanıydı; birlikleri Almanlara öyle yakın savaşıyordu ki Alman uçakları kendi askerlerini vurmadan saldıramıyordu. Ordusu daha sonra Berlin’e kadar savaşarak ilerledi; şehrin garnizonu 2 Mayıs 1945’te onun karargâhında teslim oldu."
      }
    },
    {
      n: "Dwight D. Eisenhower", life: "1890–1969", side: "allied",
      role: { en: "US general; Supreme Allied Commander in Europe", tr: "ABD generali; Avrupa’daki Müttefik Başkomutanı" },
      x: {
        en: "Commanded the Allied landings in North Africa in November 1942 and then, as Supreme Commander, the invasion of Normandy and the campaign that ended with Germany’s surrender. He later served two terms as President of the United States (1953–1961).",
        tr: "Kasım 1942’de Kuzey Afrika’ya yapılan Müttefik çıkarmasına, ardından Başkomutan olarak Normandiya çıkarmasına ve Almanya’nın teslimiyetiyle sonuçlanan harekâta komuta etti. Daha sonra iki dönem ABD Başkanı olarak görev yaptı (1953–1961)."
      }
    },
    {
      n: "Bernard Montgomery", life: "1887–1976", side: "allied",
      role: { en: "British field marshal", tr: "İngiliz mareşal" },
      x: {
        en: "Took over the British Eighth Army in August 1942 and defeated Rommel at El Alamein that autumn. He commanded the Allied ground forces in the Normandy landings and on 4 May 1945, on Lüneburg Heath, accepted the surrender of the German forces in north-west Germany, the Netherlands and Denmark.",
        tr: "Ağustos 1942’de İngiliz 8. Ordusu’nun komutasını aldı ve o sonbahar El Alameyn’de Rommel’i yendi. Normandiya çıkarmasında Müttefik kara kuvvetlerine komuta etti; 4 Mayıs 1945’te Lüneburg Fundalığı’nda kuzeybatı Almanya, Hollanda ve Danimarka’daki Alman kuvvetlerinin teslimiyetini kabul etti."
      }
    },
    {
      n: "George S. Patton", life: "1885–1945", side: "allied",
      role: { en: "US general", tr: "ABD generali" },
      x: {
        en: "A hard-driving tank commander, he led the US Seventh Army in Sicily in 1943 and, from August 1944, the Third Army’s rapid advance across France. In December 1944 he swung his army north to relieve the surrounded town of Bastogne; he died after a road accident in Germany in December 1945.",
        tr: "Atak bir tank komutanıydı; 1943’te Sicilya’da ABD 7. Ordusu’nu, Ağustos 1944’ten itibaren de Fransa’yı hızla geçen 3. Ordu’yu yönetti. Aralık 1944’te ordusunu kuzeye çevirerek kuşatılmış Bastogne kasabasını kurtardı; Aralık 1945’te Almanya’da geçirdiği bir trafik kazasının ardından öldü."
      }
    },
    {
      n: "Douglas MacArthur", life: "1880–1964", side: "allied",
      role: { en: "US general; commander in the South-West Pacific", tr: "ABD generali; Güneybatı Pasifik komutanı" },
      x: {
        en: "Commanded the American and Filipino forces when Japan invaded the Philippines, left for Australia in March 1942 on Roosevelt’s orders and returned with the landing on Leyte in October 1944. He accepted Japan’s surrender aboard USS Missouri on 2 September 1945 and then ran the occupation of Japan.",
        tr: "Japonya Filipinler’i işgal ettiğinde Amerikan ve Filipinli kuvvetlerin komutanıydı; Mart 1942’de Roosevelt’in emriyle Avustralya’ya geçti ve Ekim 1944’te Leyte çıkarmasıyla geri döndü. 2 Eylül 1945’te USS Missouri zırhlısında Japonya’nın teslimiyetini kabul etti, ardından Japonya’daki işgal yönetiminin başına geçti."
      }
    },
    {
      n: "Chester W. Nimitz", life: "1885–1966", side: "allied",
      role: { en: "US admiral; commander of the Pacific Fleet", tr: "ABD amirali; Pasifik Filosu komutanı" },
      x: {
        en: "Took command of the US Pacific Fleet just after Pearl Harbor and directed the decisive victory at Midway in June 1942. His forces then advanced across the central Pacific island by island; he signed Japan’s surrender document for the United States on 2 September 1945.",
        tr: "Pearl Harbor baskınının hemen ardından ABD Pasifik Filosu’nun komutasını aldı ve Haziran 1942’de Midway’deki belirleyici zaferi yönetti. Kuvvetleri ardından orta Pasifik’te adadan adaya ilerledi; 2 Eylül 1945’te Japonya’nın teslim belgesini ABD adına imzaladı."
      }
    },
    {
      n: "Arthur Harris", life: "1892–1984", side: "allied",
      role: { en: "Head of RAF Bomber Command, 1942–1945", tr: "RAF Bombardıman Komutanlığı’nın başı (1942–1945)" },
      x: {
        en: "Led RAF Bomber Command from February 1942 and pressed the area bombing of German cities, from Hamburg to Dresden. Whether that campaign was necessary and justified remains one of the most debated questions of the war.",
        tr: "Şubat 1942’den itibaren RAF Bombardıman Komutanlığı’nı yönetti ve Hamburg’dan Dresden’e Alman şehirlerinin alan bombardımanında ısrar etti. Bu kampanyanın gerekli ve haklı olup olmadığı, savaşın en çok tartışılan sorularından biri olmaya devam ediyor."
      }
    },

    /* ---- Commanders: the Axis ---- */
    {
      n: "Erwin Rommel", life: "1891–1944", side: "axis",
      role: { en: "German field marshal", tr: "Alman mareşal" },
      x: {
        en: "Led the Axis armies in the North African desert from 1941 to March 1943, suffering his decisive defeat at El Alamein in late 1942, and in 1944 commanded the defence of the French coast against the Allied invasion. Suspected of links to the plot of 20 July 1944 against Hitler, he was forced to take poison in October 1944.",
        tr: "1941’den Mart 1943’e kadar Kuzey Afrika çölünde Mihver ordularına komuta etti ve asıl yenilgisini 1942 sonunda El Alameyn’de yaşadı; 1944’te Fransa kıyılarının Müttefik çıkarmasına karşı savunmasını yönetti. Hitler’e karşı 20 Temmuz 1944 suikast girişimiyle bağlantılı olduğundan şüphelenilince Ekim 1944’te zehir içmeye zorlandı."
      }
    },
    {
      n: "Erich von Manstein", life: "1887–1973", side: "axis",
      role: { en: "German field marshal", tr: "Alman mareşal" },
      x: {
        en: "Devised the 1940 plan for the attack through the Ardennes, later conquered the Crimea and failed to relieve the Sixth Army at Stalingrad. His army cooperated with the SS killing squads in the Crimea; a British military court convicted him of war crimes in 1949, and he was released in 1953.",
        tr: "1940’taki Ardenler üzerinden saldırı planını hazırladı, daha sonra Kırım’ı ele geçirdi, ama Stalingrad’daki 6. Ordu’yu kurtarmayı başaramadı. Ordusu Kırım’da SS ölüm mangalarıyla işbirliği yaptı; bir İngiliz askerî mahkemesi onu 1949’da savaş suçlarından mahkûm etti, 1953’te serbest bırakıldı."
      }
    },
    {
      n: "Heinz Guderian", life: "1888–1954", side: "axis",
      role: { en: "German tank general", tr: "Alman tank generali" },
      x: {
        en: "A leading champion of massed tank forces, he led the panzer corps that broke through at Sedan and raced to the Channel in May 1940. Dismissed after the failure before Moscow in December 1941, he returned as chief of the army general staff from July 1944 to March 1945.",
        tr: "Kitlesel tank kuvvetlerinin önde gelen savunucusuydu; Mayıs 1940’ta Sedan’da cepheyi yarıp Manş kıyılarına koşan panzer kolordusuna komuta etti. Aralık 1941’de Moskova önlerindeki başarısızlıktan sonra görevden alındı; Temmuz 1944’ten Mart 1945’e kadar Kara Kuvvetleri Genelkurmay Başkanı olarak geri döndü."
      }
    },
    {
      n: "Karl Dönitz", life: "1891–1980", side: "axis",
      role: { en: "German admiral; Hitler’s successor", tr: "Alman amiral; Hitler’in halefi" },
      x: {
        en: "Directed the U-boat war against Allied shipping and became head of the navy in January 1943. Named by Hitler as his successor, he led the short-lived regime that surrendered in May 1945; the Nuremberg tribunal sentenced him to ten years in prison.",
        tr: "Müttefik deniz ulaşımına karşı denizaltı savaşını yönetti ve Ocak 1943’te donanmanın başına geçti. Hitler’in halefi olarak atandı ve Mayıs 1945’te teslim olan kısa ömürlü yönetimin başında bulundu; Nürnberg’deki mahkeme onu on yıl hapse mahkûm etti."
      }
    },
    {
      n: "Isoroku Yamamoto", life: "1884–1943", side: "axis",
      role: { en: "Commander of Japan’s Combined Fleet", tr: "Japon Birleşik Filosu’nun komutanı" },
      x: {
        en: "He had warned against war with the United States, yet planned the attack on Pearl Harbor. After the defeat at Midway, he was killed on 18 April 1943, when American fighters, guided by decoded Japanese messages, shot down his plane over Bougainville.",
        tr: "ABD ile savaşa girilmemesi için uyarılarda bulunmuştu, yine de Pearl Harbor baskınını planladı. Midway yenilgisinden sonra, 18 Nisan 1943’te, çözülen Japon mesajları sayesinde yolu kesilen uçağı Bougainville üzerinde Amerikan avcı uçaklarınca düşürülünce hayatını kaybetti."
      }
    },

    /* ---- Türkiye ---- */
    {
      n: "İsmet İnönü", life: "1884–1973", side: "tr",
      role: { en: "President of Türkiye, 1938–1950; the National Chief", tr: "Cumhurbaşkanı (1938–1950); Millî Şef" },
      x: {
        en: "One of Atatürk’s closest comrades—victor at İnönü in 1921 and chief negotiator at Lausanne—he became President on Atatürk’s death in November 1938. He kept Türkiye out of the war despite heavy pressure from both sides and, after 1945, opened the way to multi-party politics.",
        tr: "Atatürk’ün en yakın silah arkadaşlarından biri, 1921’deki İnönü muharebelerinin komutanı ve Lozan’daki baş müzakereciydi; Kasım 1938’de Atatürk’ün ölümü üzerine cumhurbaşkanı oldu. Her iki taraftan gelen ağır baskılara rağmen Türkiye’yi savaşın dışında tuttu ve 1945’ten sonra çok partili hayata geçişin yolunu açtı."
      }
    },
    {
      n: "Refik Saydam", life: "1881–1942", side: "tr",
      role: { en: "Prime Minister of Türkiye, 1939–1942", tr: "Başbakan (1939–1942)" },
      x: {
        en: "A physician who built the Republic’s public health service as Minister of Health in the 1920s and 1930s, he became Prime Minister in January 1939. His government met wartime shortages with the sweeping National Protection Law of 1940, price controls and rationing; he died in office in July 1942.",
        tr: "1920’ler ve 1930’larda Sağlık Bakanı olarak Cumhuriyet’in halk sağlığı teşkilatını kuran bir hekimdi; Ocak 1939’da başbakan oldu. Hükûmeti savaşın yol açtığı kıtlıklara 1940 tarihli geniş yetkili Millî Korunma Kanunu, narh ve karne uygulamalarıyla karşılık verdi; Temmuz 1942’de görevdeyken öldü."
      }
    },
    {
      n: "Şükrü Saracoğlu", life: "1887–1953", side: "tr",
      role: { en: "Foreign Minister, 1938–1942; Prime Minister, 1942–1946", tr: "Dışişleri Bakanı (1938–1942); Başbakan (1942–1946)" },
      x: {
        en: "As Foreign Minister he signed the treaty of mutual assistance with Britain and France in October 1939 and the friendship treaty with Germany in June 1941. Prime Minister from July 1942, his government imposed the discriminatory Capital Tax and in February 1945 took Türkiye into the war against Germany and Japan.",
        tr: "Dışişleri Bakanı olarak Ekim 1939’da İngiltere ve Fransa ile karşılıklı yardım antlaşmasını, Haziran 1941’de de Almanya ile dostluk antlaşmasını imzaladı. Temmuz 1942’de başbakan oldu; hükûmeti ayrımcı Varlık Vergisi’ni uyguladı ve Şubat 1945’te Türkiye’nin Almanya ile Japonya’ya savaş ilan etmesini sağladı."
      }
    },
    {
      n: "Numan Menemencioğlu", life: "1893–1958", side: "tr",
      role: { en: "Foreign Minister of Türkiye, 1942–1944", tr: "Dışişleri Bakanı (1942–1944)" },
      x: {
        en: "A career diplomat, he shaped Turkish foreign policy as secretary-general of the Foreign Ministry from 1929 and as Foreign Minister from 1942, determined to keep Türkiye neutral. The Allies saw him as too accommodating to Germany, and he resigned in June 1944 amid British protests over German vessels passing through the Straits.",
        tr: "Kariyer diplomatıydı; 1929’dan itibaren Dışişleri Bakanlığı genel sekreteri, 1942’den itibaren de bakan olarak Türkiye’yi tarafsız tutmaya kararlı dış politikayı biçimlendirdi. Müttefikler onu Almanya’ya fazla yumuşak davranmakla eleştiriyordu; Alman gemilerinin Boğazlar’dan geçişine İngiltere’nin itiraz ettiği günlerde, Haziran 1944’te istifa etti."
      }
    },
    {
      n: "Fevzi Çakmak", life: "1876–1950", side: "tr",
      role: { en: "Marshal; Chief of the General Staff, 1921–1944", tr: "Mareşal; Genelkurmay Başkanı (1921–1944)" },
      x: {
        en: "A marshal and hero of the War of Independence, he headed the Turkish army for more than two decades and prepared it for a war that Türkiye in the end avoided. Retired in January 1944, he later entered politics in opposition to the single-party regime.",
        tr: "Kurtuluş Savaşı’nın mareşali, yirmi yılı aşkın bir süre Türk ordusunun başında kaldı ve orduyu, Türkiye’nin sonunda uzak durmayı başardığı bir savaşa hazırladı. Ocak 1944’te emekliye ayrıldı; daha sonra tek parti yönetimine karşı muhalefet saflarında siyasete atıldı."
      }
    },
    {
      n: "Behiç Erkin", life: "1876–1961", side: "tr",
      role: { en: "Turkish ambassador in France, 1939–1943", tr: "Türkiye’nin Fransa Büyükelçisi (1939–1943)" },
      x: {
        en: "An officer who organised the railways for the nationalist forces in the War of Independence, he was ambassador in Paris and, after France’s defeat, at Vichy from August 1939 to August 1943. His embassy and consulates issued papers that shielded Jews of Turkish origin from deportation and, from March 1943, sent groups of them home by train; claims that he saved tens of thousands are unproven, and historians debate how far Ankara backed these efforts.",
        tr: "Kurtuluş Savaşı’nda millî kuvvetler için demiryolu ulaşımını örgütleyen bir subaydı; Ağustos 1939’dan Ağustos 1943’e kadar önce Paris’te, Fransa’nın yenilgisinden sonra da Vichy’de büyükelçilik yaptı. Büyükelçilik ve konsolosluklar Türk kökenli Yahudileri sürgünden koruyan belgeler düzenledi ve Mart 1943’ten itibaren bunların bir kısmını gruplar hâlinde trenle Türkiye’ye gönderdi; on binlerce kişiyi kurtardığı iddiaları kanıtlanmamıştır ve Ankara’nın bu çabaları ne ölçüde desteklediği tarihçiler arasında tartışmalıdır."
      }
    },
    {
      n: "Selahattin Ülkümen", life: "1914–2003", side: "tr",
      role: { en: "Turkish consul-general on Rhodes; rescuer of Jews", tr: "Rodos Başkonsolosu; Yahudileri kurtaran diplomat" },
      x: {
        en: "When the Germans rounded up the roughly 1,700 Jews of Rhodes for deportation to Auschwitz in July 1944, he demanded the release of Turkish citizens and their families, insisting that Turkish law made spouses citizens too—a law that did not exist. About fifty people were saved, and in 1989 Yad Vashem made him the first Turk to be recognised as Righteous Among the Nations.",
        tr: "Temmuz 1944’te Almanlar Rodos’taki yaklaşık 1.700 Yahudiyi Auschwitz’e göndermek üzere topladığında, Türk vatandaşlarıyla ailelerinin serbest bırakılmasını istedi ve aslında böyle bir hüküm olmadığı hâlde, Türk kanunlarına göre eşlerin de Türk vatandaşı sayıldığında ısrar etti. Yaklaşık elli kişi kurtuldu; Yad Vashem 1989’da onu Uluslar Arasında Adil unvanı verilen ilk Türk olarak onurlandırdı."
      }
    },
    {
      n: "Franz von Papen", life: "1879–1969", side: "axis",
      role: { en: "German ambassador in Ankara, 1939–1944", tr: "Almanya’nın Ankara Büyükelçisi (1939–1944)" },
      x: {
        en: "A conservative former Chancellor, he helped bring Hitler to power in January 1933 and served as his Vice-Chancellor. As ambassador in Ankara until Türkiye broke off relations with Germany in August 1944, he worked to keep Türkiye out of the Allied camp; he survived a bomb attack there in February 1942 and was acquitted at Nuremberg.",
        tr: "Muhafazakâr bir eski şansölyeydi; Ocak 1933’te Hitler’in iktidara gelmesine yardım etti ve onun şansölye yardımcısı oldu. Türkiye’nin Almanya ile ilişkilerini kestiği Ağustos 1944’e kadar Ankara’da büyükelçilik yaparak Türkiye’yi Müttefik cephesinin dışında tutmaya çalıştı; Şubat 1942’de Ankara’da bir bombalı suikast girişiminden kurtuldu ve Nürnberg’de beraat etti."
      }
    },

    /* ---- Witnesses and rescuers ---- */
    {
      n: "Anne Frank", life: "1929–1945", side: "allied",
      role: { en: "Diarist; victim of the Holocaust", tr: "Günlük yazarı; Holokost kurbanı" },
      x: {
        en: "A German-Jewish girl whose family had fled to Amsterdam, she hid with seven others in a secret annex from July 1942 until they were discovered and arrested on 4 August 1944. She died in Bergen-Belsen in early 1945; her diary, published by her father in 1947, became one of the most widely read books in the world.",
        tr: "Ailesi Amsterdam’a sığınmış Alman-Yahudi bir kızdı; Temmuz 1942’den itibaren yedi kişiyle birlikte gizli bir bölmede saklandı, 4 Ağustos 1944’te sığınakları basılınca tutuklandılar. 1945’in başlarında Bergen-Belsen’de öldü; babasının 1947’de yayımladığı günlüğü dünyanın en çok okunan kitaplarından biri oldu."
      }
    },
    {
      n: "Mordechai Anielewicz", life: "1919–1943", side: "allied",
      role: { en: "Commander of the Warsaw ghetto uprising", tr: "Varşova gettosu ayaklanmasının komutanı" },
      x: {
        en: "In his early twenties he commanded the Jewish Combat Organisation, which rose against the Germans on 19 April 1943, when they came to deport the ghetto’s last inhabitants. He died with his comrades in the command bunker at 18 Miła Street on 8 May 1943.",
        tr: "Henüz yirmili yaşlarının başında, Varşova gettosundaki Yahudi Savaş Örgütü’nün komutanıydı; Almanlar 19 Nisan 1943’te gettonun son sakinlerini de götürmek için geldiğinde örgüt ayaklandı. 8 Mayıs 1943’te Miła Sokağı 18 numaradaki komuta sığınağında silah arkadaşlarıyla birlikte öldü."
      }
    },
    {
      n: "Irena Sendler", life: "1910–2008", side: "allied",
      role: { en: "Polish social worker; rescuer of Jewish children", tr: "Polonyalı sosyal hizmet görevlisi; Yahudi çocukların kurtarıcısı" },
      x: {
        en: "Working with the underground Council for Aid to Jews (Żegota), she and her network smuggled Jewish children out of the Warsaw ghetto and hid them with families and in convents under false names. Arrested and tortured by the Gestapo in October 1943, she survived; her network is credited with saving hundreds of children, by some estimates about 2,500.",
        tr: "Yeraltındaki Yahudilere Yardım Konseyi (Żegota) ile birlikte çalışarak, kurduğu ağ sayesinde Yahudi çocukları Varşova gettosundan gizlice çıkardı ve sahte isimlerle ailelerin yanına ve manastırlara yerleştirdi. Ekim 1943’te Gestapo tarafından tutuklanıp işkence gördü ama hayatta kaldı; ağının yüzlerce, bazı tahminlere göre 2.500 kadar çocuğu kurtardığı kabul edilir."
      }
    },
    {
      n: "Raoul Wallenberg", life: "1912–1947?", side: "neutral",
      role: { en: "Swedish diplomat in Budapest; rescuer of Jews", tr: "Budapeşte’de görevli İsveçli diplomat; Yahudilerin kurtarıcısı" },
      x: {
        en: "Sent to Budapest in July 1944 with American backing, he issued Swedish protective passports and ran safe houses that sheltered thousands of Hungarian Jews. Detained by the Red Army in January 1945, he vanished into Soviet custody; Moscow later claimed he had died in prison in 1947, but his fate has never been established.",
        tr: "Temmuz 1944’te Amerikan desteğiyle Budapeşte’ye gönderildi; İsveç koruma pasaportları dağıttı ve binlerce Macar Yahudisini barındıran güvenli evler işletti. Ocak 1945’te Kızıl Ordu tarafından gözaltına alındı ve Sovyet hapishanelerinde kayboldu; Moskova daha sonra 1947’de cezaevinde öldüğünü açıkladı, ama akıbeti hiçbir zaman kesin olarak aydınlatılamadı."
      }
    },
    {
      n: "Chiune Sugihara", life: "1900–1986", side: "axis",
      role: { en: "Japanese diplomat; rescuer of Jews", tr: "Japon diplomat; Yahudilerin kurtarıcısı" },
      x: {
        en: "As Japan’s vice-consul in Kaunas, Lithuania, in the summer of 1940 he issued more than 2,000 transit visas to Jewish refugees, ignoring instructions from Tokyo. Many visas covered whole families, allowing thousands to escape across the Soviet Union to Japan; Yad Vashem later honoured him as Righteous Among the Nations.",
        tr: "Japonya’nın Kaunas (Litvanya) konsolos yardımcısı olarak 1940 yazında, Tokyo’nun talimatlarını hiçe sayarak Yahudi mültecilere 2.000’i aşkın transit vize verdi. Vizelerin çoğu bütün bir aileyi kapsadığından binlerce kişi Sovyetler Birliği üzerinden Japonya’ya kaçabildi; Yad Vashem onu daha sonra Uluslar Arasında Adil unvanıyla onurlandırdı."
      }
    },

    /* ---- Scientists ---- */
    {
      n: "Albert Einstein", life: "1879–1955", side: "allied",
      role: { en: "Physicist; refugee from Nazi Germany", tr: "Fizikçi; Nazi Almanyası’ndan kaçan bilim insanı" },
      x: {
        en: "The world’s most famous scientist, he never returned to Germany after the Nazis took power in 1933 and settled in the United States. In August 1939 he signed a letter to Roosevelt, drafted with Leo Szilard, warning that Germany might build an atomic bomb; he took no part in the Manhattan Project and later said he regretted the letter.",
        tr: "Dünyanın en ünlü bilim insanı, Naziler 1933’te iktidara geldikten sonra Almanya’ya bir daha dönmedi ve ABD’ye yerleşti. Ağustos 1939’da Leo Szilard’la birlikte kaleme alınan ve Almanya’nın atom bombası yapabileceği uyarısını içeren mektubu imzalayıp Roosevelt’e gönderdi; Manhattan Projesi’nde yer almadı ve sonradan bu mektuptan pişmanlık duyduğunu söyledi."
      }
    },
    {
      n: "Enrico Fermi", life: "1901–1954", side: "allied",
      role: { en: "Physicist; builder of the first nuclear reactor", tr: "Fizikçi; ilk nükleer reaktörü kuran bilim insanı" },
      x: {
        en: "An Italian Nobel laureate, he left for the United States at the end of 1938, partly because Mussolini’s new racial laws threatened his Jewish wife. On 2 December 1942 his team in Chicago achieved the first controlled nuclear chain reaction; Arthur Compton passed on the news by telephone in code: “The Italian navigator has just landed in the new world.”",
        tr: "Nobel ödüllü İtalyan fizikçi, kısmen de Mussolini’nin yeni ırk yasaları Yahudi eşini tehdit ettiği için 1938 sonunda ABD’ye gitti. Ekibi 2 Aralık 1942’de Chicago’da ilk denetimli nükleer zincirleme tepkimeyi gerçekleştirdi; Arthur Compton haberi telefonda şu şifreli cümleyle iletti: “İtalyan denizci az önce Yeni Dünya’ya ayak bastı.”"
      }
    },
    {
      n: "J. Robert Oppenheimer", life: "1904–1967", side: "allied",
      role: { en: "Physicist; director of the Los Alamos laboratory", tr: "Fizikçi; Los Alamos laboratuvarının yöneticisi" },
      x: {
        en: "A theoretical physicist, he directed the Los Alamos laboratory of the Manhattan Project, where the first atomic bombs were built. After the war he urged international control of atomic energy, and in 1954, amid anti-communist suspicion, he was stripped of his security clearance.",
        tr: "Teorik fizikçiydi; ilk atom bombalarının geliştirildiği Manhattan Projesi’nin Los Alamos laboratuvarını yönetti. Savaştan sonra atom enerjisinin uluslararası denetim altına alınmasını savundu; 1954’te, komünizm şüphelerinin gölgesinde, gizli bilgilere erişim yetkisi elinden alındı."
      }
    },
    {
      n: "Alan Turing", life: "1912–1954", side: "allied",
      role: { en: "Mathematician and codebreaker", tr: "Matematikçi ve şifre çözücü" },
      x: {
        en: "A Cambridge mathematician, he played a leading part at Bletchley Park in breaking the German Enigma cipher, above all the navy’s, which helped the Allies win the Battle of the Atlantic. Prosecuted in 1952 for his homosexuality, he died in 1954; the British government apologised in 2009, and he received a royal pardon in 2013.",
        tr: "Cambridge’li bir matematikçiydi; Bletchley Park’ta Alman Enigma şifresinin, özellikle de deniz kuvvetlerinin kullandığı şifrenin çözülmesinde öncü rol oynadı ve Müttefiklerin Atlantik Muharebesi’ni kazanmasına katkıda bulundu. 1952’de eşcinselliği nedeniyle yargılandı ve 1954’te öldü; İngiliz hükûmeti 2009’da özür diledi, 2013’te de kendisine ölümünden sonra kraliyet affı verildi."
      }
    }
  ];
})(typeof window !== "undefined" ? window : this);
