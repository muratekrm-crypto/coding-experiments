/*
 * reference.js - Glossary and Who's Who for first-time readers (SPEC 6.5).
 *
 *   W.glossary = [{ k: {en, tr}, x: {en, tr} }]            64 terms
 *   W.people   = [{ n, life, role: {en, tr}, x: {en, tr},
 *                   side: "allied" | "axis" | "neutral" | "tr" }]   54 people
 *
 * The array order is thematic; the page sorts the glossary per language.
 * "side" is the camp of the state a person served or lived under, so the
 * German resisters (Stauffenberg, Scholl) and the Japanese rescuer Sugihara
 * are grouped with the Axis, and their roles say what they actually did.
 */
(function () {
  var W = window.WW2 = window.WW2 || {};

  W.glossary = [
    { k: { en: "Axis", tr: "Mihver" },
      x: { en: "The alliance led by Germany, Italy and Japan. The name comes from Mussolini’s 1936 remark that Rome and Berlin formed an “axis”; the three powers signed the Tripartite Pact in September 1940, and Hungary, Romania, Slovakia, Bulgaria and Croatia later joined them.",
           tr: "Almanya, İtalya ve Japonya’nın başını çektiği ittifak. Adını Mussolini’nin 1936’da Roma ile Berlin’in bir “mihver” (eksen) oluşturduğunu söylemesinden alır; üç devlet Eylül 1940’ta Üçlü Pakt’ı imzaladı, Macaristan, Romanya, Slovakya, Bulgaristan ve Hırvatistan da sonradan onlara katıldı." } },

    { k: { en: "Allies", tr: "Müttefikler" },
      x: { en: "The coalition that fought the Axis. It began in 1939 with Poland, Britain, France and the British Commonwealth; the Soviet Union joined after the German invasion of June 1941 and the United States after Pearl Harbor in December 1941, while China had been fighting Japan since 1937.",
           tr: "Mihver’e karşı savaşan koalisyon. 1939’da Polonya, İngiltere, Fransa ve İngiliz Milletler Topluluğu ülkeleriyle başladı; Sovyetler Birliği Haziran 1941’deki Alman saldırısından, ABD de Aralık 1941’deki Pearl Harbor baskınından sonra katıldı. Çin ise 1937’den beri Japonya’yla savaşıyordu." } },

    { k: { en: "Third Reich", tr: "Üçüncü Reich" },
      x: { en: "The Nazis’ name for Germany under Hitler, 1933–1945, presenting it as the heir of two earlier German empires. From August 1934 Hitler ruled it with unlimited power as *Führer*, meaning “leader”.",
           tr: "Nazilerin Hitler dönemi Almanyası (1933–1945) için kullandığı ad; ülkeyi önceki iki Alman imparatorluğunun mirasçısı olarak sunuyordu. Hitler Ağustos 1934’ten itibaren ülkeyi “önder” anlamına gelen *Führer* unvanıyla, sınırsız yetkiyle yönetti." } },

    { k: { en: "Nazism", tr: "Nazizm" },
      x: { en: "National Socialism, the ideology of Hitler’s party, the NSDAP. It joined extreme nationalism and racism, above all hatred of Jews, to the cult of an all-powerful leader and the goal of conquering “living space” in the East.",
           tr: "Nasyonal Sosyalizm; Hitler’in partisi NSDAP’nin ideolojisi. Aşırı milliyetçiliği ve ırkçılığı, her şeyden önce de Yahudi düşmanlığını, mutlak güce sahip bir önder kültüyle ve Doğu’da “hayat sahası” fethetme hedefiyle birleştirdi." } },

    { k: { en: "Fascism", tr: "Faşizm" },
      x: { en: "The movement Mussolini founded in Italy in 1919, in power from 1922. It glorified the nation, the state and war, crushed opposition and free trade unions, and ruled through a single party and a cult of the leader. The name comes from the *fasces*, the bundle of rods that stood for authority in ancient Rome.",
           tr: "Mussolini’nin 1919’da İtalya’da kurduğu, 1922’de iktidara gelen hareket. Milleti, devleti ve savaşı yüceltti, muhalefeti ve bağımsız sendikaları ezdi, tek parti ve önder kültüyle yönetti. Adını antik Roma’da otoriteyi simgeleyen çubuk demetinden, *fasces*’ten alır." } },

    { k: { en: "Lebensraum", tr: "Lebensraum (hayat sahası)" },
      x: { en: "German for “living space”, the Nazi aim of seizing land in Eastern Europe for German settlers. It meant expelling, starving or killing the people who lived there, and it was a driving motive of the invasion of the Soviet Union in 1941.",
           tr: "Almanca “yaşam alanı” ya da “hayat sahası”; Doğu Avrupa’da Alman yerleşimciler için toprak ele geçirmeyi öngören Nazi hedefi. Bu, oradaki halkları sürmek, aç bırakmak ya da öldürmek anlamına geliyordu ve 1941’de Sovyetler Birliği’nin işgal edilmesinin başlıca güdülerinden biriydi." } },

    { k: { en: "Anschluss", tr: "Anschluss (Avusturya’nın ilhakı)" },
      x: { en: "German for “connection”, the annexation of Austria by Nazi Germany in March 1938. German troops crossed the border on 12 March to cheering crowds, and Austria’s Jews at once faced public humiliation, robbery and violence.",
           tr: "Almanca “bağlanma”; Nazi Almanyası’nın Mart 1938’de Avusturya’yı ilhak etmesi. Alman birlikleri 12 Mart’ta coşkulu kalabalıklar arasında sınırı geçti; Avusturya Yahudileri daha ilk günlerden herkesin gözü önünde aşağılanmaya, soyulmaya ve şiddete maruz kaldı." } },

    { k: { en: "Appeasement", tr: "Yatıştırma politikası" },
      x: { en: "The policy, followed by Britain and France in the 1930s, of giving in to Hitler’s demands in the hope of avoiding another world war. It peaked with the Munich Agreement of 1938 and collapsed when Germany seized Prague in March 1939.",
           tr: "İngiltere ve Fransa’nın 1930’larda, yeni bir dünya savaşından kaçınma umuduyla Hitler’in taleplerine boyun eğme politikası. 1938’deki Münih Antlaşması’yla doruğa ulaştı, Almanya’nın Mart 1939’da Prag’ı ele geçirmesiyle çöktü." } },

    { k: { en: "Munich Agreement", tr: "Münih Antlaşması" },
      x: { en: "The deal signed in Munich on 30 September 1938 by Germany, Britain, France and Italy, forcing Czechoslovakia to give the Sudetenland to Germany. The Czechoslovaks were not even at the table; Chamberlain flew home promising “peace for our time”, but six months later Hitler seized the rest of the Czech lands.",
           tr: "30 Eylül 1938’de Almanya, İngiltere, Fransa ve İtalya’nın Münih’te imzaladığı, Çekoslovakya’yı Südet bölgesini Almanya’ya bırakmaya zorlayan anlaşma. Çekoslovaklar masaya bile çağrılmadı; Chamberlain ülkesine “zamanımız için barış” vaadiyle döndü, ama altı ay sonra Hitler Çek topraklarının geri kalanını da ele geçirdi." } },

    { k: { en: "Kristallnacht", tr: "Kristal Gecesi (Kristallnacht)" },
      x: { en: "The “Night of Broken Glass”, 9–10 November 1938, a pogrom (an organised attack on Jews) staged by the Nazi Party across Germany, Austria and the Sudetenland. Hundreds of synagogues were burned and thousands of Jewish shops wrecked; at least 91 Jews were killed and about 30,000 Jewish men were sent to concentration camps.",
           tr: "“Kırık Camlar Gecesi”; Nazi Partisi’nin 9–10 Kasım 1938’de Almanya, Avusturya ve Südet bölgesinde düzenlediği pogrom, yani Yahudilere yönelik örgütlü saldırı. Yüzlerce sinagog yakıldı, binlerce Yahudi dükkânı talan edildi; en az 91 Yahudi öldürüldü, yaklaşık 30.000 Yahudi erkek toplama kamplarına gönderildi." } },

    { k: { en: "Molotov–Ribbentrop Pact", tr: "Molotov–Ribbentrop Paktı" },
      x: { en: "The non-aggression pact signed by Nazi Germany and the Soviet Union on 23 August 1939. A secret protocol divided Eastern Europe into German and Soviet spheres, and Germany invaded Poland nine days later.",
           tr: "Nazi Almanyası ile Sovyetler Birliği’nin 23 Ağustos 1939’da imzaladığı saldırmazlık paktı. Gizli bir ek protokol Doğu Avrupa’yı Alman ve Sovyet nüfuz alanlarına böldü; Almanya dokuz gün sonra Polonya’yı işgal etti." } },

    { k: { en: "Blitzkrieg", tr: "Yıldırım savaşı (Blitzkrieg)" },
      x: { en: "German for “lightning war”, the name given to Germany’s swift campaigns of 1939–1941, in which tanks, motorised infantry and aircraft broke through enemy lines and encircled whole armies. The word was spread more by journalists and propaganda than by German military doctrine.",
           tr: "Almanca “yıldırım savaşı”; Almanya’nın 1939–1941’deki hızlı seferlerine verilen ad. Bu seferlerde tanklar, motorlu piyade ve uçaklar düşman hatlarını yarıp koca orduları kuşatıyordu; terim Alman askerî doktrininden çok gazeteciler ve propaganda aracılığıyla yayıldı." } },

    { k: { en: "Phoney War", tr: "Garip Savaş" },
      x: { en: "The quiet months in the West between the fall of Poland in 1939 and the German offensives of spring 1940. Britain and France were at war with Germany but fought almost no battles on land; the French called it the *drôle de guerre*, the “strange war”.",
           tr: "Polonya’nın 1939’daki yenilgisiyle Almanya’nın 1940 baharındaki taarruzları arasında Batı’da geçen sessiz aylar. İngiltere ve Fransa Almanya’yla savaş hâlindeydi, ama karada neredeyse hiç çarpışmadılar; Fransızlar buna “tuhaf savaş” anlamında *drôle de guerre* dedi." } },

    { k: { en: "Wehrmacht", tr: "Wehrmacht" },
      x: { en: "The German armed forces of 1935–1945, made up of the army, the navy (Kriegsmarine) and the air force (Luftwaffe). After the war its veterans spread the myth of a “clean” Wehrmacht, but historians have shown that it took part in mass crimes, above all in the East.",
           tr: "Almanya’nın 1935–1945 arasındaki silahlı kuvvetleri; kara ordusu, donanma (Kriegsmarine) ve hava kuvvetlerinden (Luftwaffe) oluşuyordu. Savaştan sonra eski askerleri “temiz” bir Wehrmacht efsanesi yaydı, ancak tarihçiler ordunun özellikle Doğu’da toplu suçlara katıldığını ortaya koydu." } },

    { k: { en: "Luftwaffe", tr: "Luftwaffe" },
      x: { en: "The German air force, openly unveiled in 1935 and commanded by Hermann Göring. It supported the Blitzkrieg and bombed Warsaw, Rotterdam and British cities, but it lost the Battle of Britain in 1940 and was slowly worn down by the Allied air offensive.",
           tr: "Varlığı 1935’te açıkça ilan edilen, Hermann Göring’in komutasındaki Alman hava kuvvetleri. Yıldırım savaşını destekledi, Varşova’yı, Rotterdam’ı ve İngiliz şehirlerini bombaladı; ancak 1940’ta Britanya Muharebesi’ni kaybetti ve Müttefik hava taarruzu karşısında giderek eridi." } },

    { k: { en: "SS", tr: "SS" },
      x: { en: "The *Schutzstaffel*, or “protection squad”, which began as Hitler’s bodyguard and under Heinrich Himmler became a state within the state. It controlled the police, ran the concentration and death camps and the Einsatzgruppen, and fielded its own fighting divisions, the Waffen-SS; at Nuremberg it was declared a criminal organisation.",
           tr: "*Schutzstaffel*, yani “koruma birliği”; Hitler’in koruma ekibi olarak doğdu, Heinrich Himmler’in yönetiminde devlet içinde devlete dönüştü. Polisi denetledi, toplama ve ölüm kamplarıyla Einsatzgruppen’i yönetti, Waffen-SS adıyla kendi muharip tümenlerini kurdu; Nürnberg’de suç örgütü ilan edildi." } },

    { k: { en: "Gestapo", tr: "Gestapo" },
      x: { en: "The *Geheime Staatspolizei*, the secret state police of Nazi Germany. It hunted political opponents, Jews and resisters through arrest without trial and torture, and it relied heavily on denunciations from ordinary citizens.",
           tr: "*Geheime Staatspolizei*; Nazi Almanyası’nın gizli devlet polisi. Siyasi muhalifleri, Yahudileri ve direnişçileri yargısız tutuklamalar ve işkenceyle avladı; bunu yaparken büyük ölçüde sıradan yurttaşların ihbarlarına dayandı." } },

    { k: { en: "Blitz", tr: "Blitz" },
      x: { en: "The German bombing of British cities from September 1940 to May 1941, above all London, which was bombed on 57 consecutive nights. Coventry was devastated in November 1940, more than 40,000 civilians were killed, and many Londoners slept in Underground stations.",
           tr: "Almanya’nın Eylül 1940’tan Mayıs 1941’e kadar başta Londra olmak üzere İngiliz şehirlerine yönelik hava saldırıları; Londra 57 gece aralıksız bombalandı. Coventry Kasım 1940’ta harabeye döndü, 40.000’i aşkın sivil öldü; pek çok Londralı geceleri metro istasyonlarında uyudu." } },

    { k: { en: "Vichy France", tr: "Vichy Fransası" },
      x: { en: "The French State led by Marshal Pétain after the defeat of 1940, named after the spa town where its government sat. It ruled the unoccupied south and the empire, collaborated with Germany, passed anti-Jewish laws and helped deport Jews; the Germans occupied its zone in November 1942.",
           tr: "1940 yenilgisinden sonra Mareşal Pétain’in yönettiği Fransız Devleti; adını hükümetin yerleştiği kaplıca kasabasından alır. İşgal edilmemiş güneyi ve sömürgeleri yönetti, Almanya’yla işbirliği yaptı, Yahudi karşıtı yasalar çıkardı ve Yahudilerin sürgün edilmesine yardım etti; Almanlar Kasım 1942’de onun bölgesini de işgal etti." } },

    { k: { en: "Armistice", tr: "Mütareke" },
      x: { en: "An agreement to stop fighting, usually ahead of a final peace treaty; the Ottoman Empire signed one at Mudros in October 1918. France signed one with Germany at Compiègne on 22 June 1940, in the same railway carriage in which Germany had signed the armistice of 1918; Italy signed one with the Allies in September 1943.",
           tr: "Çatışmayı durduran ve genellikle kesin barış antlaşmasından önce gelen anlaşma; Osmanlı Devleti de Ekim 1918’de Mondros Mütarekesi’ni imzalamıştı. Fransa 22 Haziran 1940’ta Almanya’yla mütarekeyi Compiègne’de, Almanların 1918’de imza attığı aynı vagonda imzaladı; İtalya da Eylül 1943’te Müttefiklerle mütareke yaptı." } },

    { k: { en: "Resistance", tr: "Direniş" },
      x: { en: "Underground movements that fought the occupiers through sabotage, intelligence, secret newspapers, hiding the hunted and, at times, open revolt. Some of the strongest were in Poland, France, Yugoslavia, Greece and the occupied Soviet Union, and the price was often savage reprisals against civilians.",
           tr: "İşgalcilere karşı sabotaj, istihbarat, gizli gazeteler, aranan kişilerin saklanması ve zaman zaman açık isyanla mücadele eden yeraltı hareketleri. En güçlülerinden bazıları Polonya’da, Fransa’da, Yugoslavya’da, Yunanistan’da ve işgal altındaki Sovyet topraklarındaydı; bedeli çoğu zaman sivillere yönelik acımasız misillemelerdi." } },

    { k: { en: "Partisans", tr: "Partizanlar" },
      x: { en: "Irregular fighters who waged guerrilla war behind enemy lines, especially in the occupied Soviet Union, Yugoslavia, Greece and northern Italy. They raided railways and garrisons, and the Germans answered with mass reprisals that wiped out whole villages.",
           tr: "Düşman hatlarının gerisinde gerilla savaşı veren düzensiz savaşçılar; en çok işgal altındaki Sovyet topraklarında, Yugoslavya’da, Yunanistan’da ve kuzey İtalya’da etkiliydiler. Demiryollarına ve garnizonlara baskınlar düzenlediler; Almanlar buna köyleri yerle bir eden toplu misillemelerle karşılık verdi." } },

    { k: { en: "Lend-Lease", tr: "Ödünç Verme ve Kiralama (Lend-Lease)" },
      x: { en: "The American programme, launched by the Lend-Lease Act of 11 March 1941, that supplied Britain, the Soviet Union, China and other Allies with weapons, vehicles, fuel and food, to be paid for or returned after the war. Aid worth about 50 billion dollars flowed until 1945.",
           tr: "11 Mart 1941 tarihli yasayla başlatılan Amerikan programı; İngiltere’ye, Sovyetler Birliği’ne, Çin’e ve öteki Müttefiklere savaştan sonra ödenmek ya da iade edilmek üzere silah, araç, yakıt ve gıda sağladı. 1945’e kadar yaklaşık 50 milyar dolarlık yardım gönderildi." } },

    { k: { en: "Non-belligerent", tr: "Savaş dışı" },
      x: { en: "A state that stays out of the fighting while openly favouring one side, a looser stance than strict neutrality. Türkiye chose it in June 1940, when Italy entered the war, instead of fighting under its 1939 treaty with Britain and France; Spain, and Italy until June 1940, also called themselves non-belligerent.",
           tr: "Çatışmaya katılmayan ama bir tarafı açıkça kollayan devletin durumu; katı tarafsızlıktan daha esnek bir tutum. Türkiye, Haziran 1940’ta İtalya savaşa girince İngiltere ve Fransa’yla yaptığı 1939 antlaşması gereği savaşa katılmak yerine, dönemin deyişiyle “gayrimuharip” kalmayı seçti; İspanya ve Haziran 1940’a kadar İtalya da kendilerini savaş dışı ilan etmişti." } },

    { k: { en: "Enigma and Ultra", tr: "Enigma ve Ultra" },
      x: { en: "Enigma was the cipher machine the German forces used for their radio messages; Ultra was the British code name for the intelligence gained by breaking it at Bletchley Park. The work built on Polish breakthroughs of the 1930s and helped the Allies win the Battle of the Atlantic and prepare D-Day.",
           tr: "Enigma, Alman kuvvetlerinin telsiz mesajlarında kullandığı şifre makinesiydi; Ultra ise Bletchley Park’ta bu şifrelerin kırılmasıyla elde edilen istihbaratın İngiliz kod adıydı. Çalışmalar Polonyalı kriptologların 1930’lardaki atılımları üzerine kuruldu ve Müttefiklerin Atlantik Muharebesi’ni kazanmasına, D-Day’e hazırlanmasına yardım etti." } },

    { k: { en: "Radar", tr: "Radar" },
      x: { en: "A way of detecting aircraft and ships with radio waves, even at night or through cloud. Britain’s chain of coastal radar stations gave early warning of raids in the Battle of Britain, and later sets carried by aircraft and escort ships helped to hunt U-boats.",
           tr: "Uçakları ve gemileri gece ya da bulutların ardında bile radyo dalgalarıyla tespit etme yöntemi. İngiltere’nin kıyı radar istasyonları zinciri Britanya Muharebesi’nde akınları önceden haber verdi; sonraları uçaklara ve refakat gemilerine yerleştirilen radarlar denizaltıların avlanmasına yardım etti." } },

    { k: { en: "U-boat", tr: "U-botu" },
      x: { en: "A German submarine, from *Unterseeboot*, “undersea boat”. U-boats sank thousands of Allied merchant ships, most of them in the Atlantic, but about three-quarters of the men who served in them died.",
           tr: "Alman denizaltısı; adı Almanca *Unterseeboot* (“deniz altı teknesi”) sözcüğünden gelir. U-botları çoğu Atlas Okyanusu’nda olmak üzere binlerce Müttefik ticaret gemisini batırdı, ancak bu denizaltılarda görev yapanların yaklaşık dörtte üçü hayatını kaybetti." } },

    { k: { en: "Convoy", tr: "Konvoy" },
      x: { en: "A group of merchant ships sailing together under the protection of warships and aircraft. Convoys carried food, fuel and weapons across the Atlantic to Britain and through Arctic waters to the Soviet ports of Murmansk and Arkhangelsk.",
           tr: "Savaş gemilerinin ve uçakların koruması altında birlikte seyreden ticaret gemisi kafilesi. Konvoylar Atlas Okyanusu’nu aşarak İngiltere’ye, Kuzey Buz Denizi’nden geçerek de Sovyet limanları Murmansk ve Arhangelsk’e gıda, yakıt ve silah taşıdı." } },

    { k: { en: "Wolf pack", tr: "Kurt sürüsü" },
      x: { en: "The U-boat tactic of gathering several submarines around a convoy and attacking together, often on the surface at night. It was at its deadliest in 1942 and early 1943, until air cover, radar and code-breaking turned the tide in May 1943.",
           tr: "Birkaç denizaltının bir konvoyun çevresinde toplanıp çoğu zaman geceleyin su üstünden birlikte saldırması taktiği. En ölümcül dönemini 1942’de ve 1943’ün başlarında yaşadı; Mayıs 1943’te hava koruması, radar ve şifre çözme dengeyi değiştirdi." } },

    { k: { en: "Eastern Front", tr: "Doğu Cephesi" },
      x: { en: "The war fought by Germany and its allies against the Soviet Union, from 22 June 1941 to May 1945, the largest and deadliest land war in history. Most of Germany’s military losses were suffered there, and the Soviet Union lost 24–27 million people.",
           tr: "Almanya ve müttefikleri ile Sovyetler Birliği arasında 22 Haziran 1941’den Mayıs 1945’e kadar süren, tarihin en büyük ve en kanlı kara savaşı. Almanya’nın askerî kayıplarının büyük kısmı burada verildi; Sovyetler Birliği 24–27 milyon insanını yitirdi." } },

    { k: { en: "Operation Barbarossa", tr: "Barbarossa Harekâtı" },
      x: { en: "The German invasion of the Soviet Union, launched on 22 June 1941 by more than three million German troops together with Romanian, Finnish and other allied forces. Planned as a war of annihilation, it reached the outskirts of Moscow but failed to knock the USSR out of the war.",
           tr: "Almanya’nın 22 Haziran 1941’de üç milyonu aşkın askeriyle, Romen, Fin ve öteki müttefik kuvvetlerle birlikte başlattığı Sovyetler Birliği işgali. Bir imha savaşı olarak tasarlanan harekât Moskova’nın eteklerine dayandı, ama SSCB’yi savaştan çıkaramadı." } },

    { k: { en: "Red Army", tr: "Kızıl Ordu" },
      x: { en: "The army of the Soviet Union, formally the Workers’ and Peasants’ Red Army. Weakened by Stalin’s purges and shattered in 1941, it rebuilt itself, turned the tide at Stalingrad and Kursk and fought its way to Berlin; in 1946 it was renamed the Soviet Army.",
           tr: "Sovyetler Birliği’nin ordusu; resmî adı İşçi ve Köylü Kızıl Ordusu’ydu. Stalin’in tasfiyeleriyle zayıflamış, 1941’de ağır darbeler yemişti; kendini yeniden kurdu, Stalingrad ve Kursk’ta savaşın seyrini değiştirdi ve çarpışa çarpışa Berlin’e ulaştı. 1946’da adı Sovyet Ordusu olarak değiştirildi." } },

    { k: { en: "Rasputitsa", tr: "Rasputitsa (çamur mevsimi)" },
      x: { en: "Russian for the “season of bad roads”, when autumn rains and the spring thaw turn dirt roads into deep mud. In October–November 1941 it slowed the German drive on Moscow, and every year it bogged down the armies of both sides.",
           tr: "Rusça “bozuk yollar mevsimi”; sonbahar yağmurlarının ve ilkbaharda eriyen karların toprak yolları derin bir çamura çevirdiği dönem. Ekim–Kasım 1941’de Almanların Moskova’ya ilerleyişini yavaşlattı; her yıl iki tarafın ordularını da çamura saplıyordu." } },

    { k: { en: "Encirclement (Kessel)", tr: "Kuşatma çemberi (Kessel)" },
      x: { en: "Surrounding an enemy force to cut off its supplies and its escape; the Germans called the trapped pocket a *Kessel*, or “cauldron”. Vast encirclements caught Soviet armies around Kyiv in 1941 and a German army at Stalingrad in 1942–1943.",
           tr: "Bir düşman kuvvetinin çevresini sararak ikmal ve kaçış yollarını kesmek; Almanlar kuşatılan kuvvetin kaldığı cebe “kazan” anlamında *Kessel* derdi. Dev kuşatma çemberleri 1941’de Kiev çevresinde Sovyet ordularını, 1942–1943’te Stalingrad’da bir Alman ordusunu tuzağa düşürdü." } },

    { k: { en: "Scorched earth", tr: "Kavrulmuş toprak taktiği" },
      x: { en: "Destroying anything an advancing enemy could use, from crops and factories to bridges and homes. The Soviets used it in their retreat of 1941, and the retreating Germans left vast areas of the USSR in ruins in 1943–1944.",
           tr: "İlerleyen düşmanın işine yarayabilecek her şeyi, ekinlerden fabrikalara, köprülerden evlere kadar yok etmek. Sovyetler 1941’deki geri çekilişte bu taktiği uyguladı; 1943–1944’te geri çekilen Almanlar da SSCB’nin geniş bölgelerini harabeye çevirdi." } },

    { k: { en: "Order No. 227", tr: "Stalin’in 227 Numaralı Emri" },
      x: { en: "Stalin’s order of 28 July 1942, remembered for its demand “Not a step back!”, was issued as German armies drove towards Stalingrad and the Caucasus. It set up penal units and blocking detachments behind the front, and retreat without orders could be punished by death.",
           tr: "“Bir adım bile geri yok!” talebiyle hafızalara kazınan 28 Temmuz 1942 tarihli emir; Alman orduları Stalingrad’a ve Kafkasya’ya ilerlerken yayımlandı. Ceza birlikleri ve cephe gerisinde engelleme müfrezeleri kurdu; emirsiz geri çekilmenin cezası ölüm olabiliyordu." } },

    { k: { en: "Einsatzgruppen", tr: "Einsatzgruppen (özel görev birlikleri)" },
      x: { en: "Mobile killing units of the SS and police that followed the German army into Poland in 1939 and the Soviet Union in 1941. With police battalions and local collaborators they shot well over a million Jews, as well as Roma and Soviet officials; at Babyn Yar outside Kyiv they murdered 33,771 Jews on 29–30 September 1941.",
           tr: "Alman ordusunun ardından 1939’da Polonya’ya, 1941’de Sovyetler Birliği’ne giren SS ve polis ölüm mangaları. Polis taburları ve yerel işbirlikçilerle birlikte bir milyonu çok aşan Yahudiyi, ayrıca Romanları ve Sovyet görevlilerini kurşuna dizdiler; Kiev yakınlarındaki Babi Yar’da 29–30 Eylül 1941’de 33.771 Yahudiyi katlettiler." } },

    { k: { en: "Ghetto", tr: "Getto" },
      x: { en: "A sealed-off district where the Nazis forced Jews to live, crowded together amid hunger and disease, before deporting them to the death camps. The largest, in Warsaw, held more than 400,000 people behind a wall.",
           tr: "Nazilerin Yahudileri açlık ve salgın içinde, üst üste yaşamaya zorladığı, ardından ölüm kamplarına sürdüğü kapalı mahalle. En büyüğü olan Varşova Gettosu’nda bir duvarın ardına 400.000’i aşkın insan hapsedilmişti." } },

    { k: { en: "Concentration camp", tr: "Toplama kampı" },
      x: { en: "A camp where the Nazi regime imprisoned people without trial, beginning with Dachau in March 1933. Political opponents, Jews, Roma, gay men, Jehovah’s Witnesses and later prisoners from all over occupied Europe were held there for forced labour amid hunger and brutality, and vast numbers died.",
           tr: "Nazi rejiminin insanları yargılamadan hapsettiği kamp; ilki Mart 1933’te açılan Dachau’ydu. Siyasi muhalifler, Yahudiler, Romanlar, eşcinsel erkekler, Yehova Şahitleri ve sonraları işgal altındaki Avrupa’nın dört bir yanından tutsaklar burada açlık ve vahşet içinde zorla çalıştırıldı; sayısız insan hayatını kaybetti." } },

    { k: { en: "Death camp", tr: "Ölüm kampı" },
      x: { en: "A killing centre built to murder people, above all Jews, soon after they arrived, mostly in gas chambers. Chełmno, Bełżec, Sobibór and Treblinka existed only for killing; Auschwitz-Birkenau and Majdanek were both labour and killing camps, and at Auschwitz alone about 1.1 million people were murdered.",
           tr: "İnsanları, en başta da Yahudileri, varışlarından kısa süre sonra, çoğunlukla gaz odalarında öldürmek için kurulan imha merkezi. Chełmno, Bełżec, Sobibór ve Treblinka yalnızca öldürmek için vardı; Auschwitz-Birkenau ve Majdanek hem çalışma hem imha kampıydı ve yalnızca Auschwitz’te yaklaşık 1,1 milyon insan katledildi." } },

    { k: { en: "Holocaust (Shoah)", tr: "Holokost (Şoa)" },
      x: { en: "The systematic, state-organised murder of about six million European Jews by Nazi Germany, its allies and its collaborators. Persecution began in 1933 and systematic mass murder in 1941; the Nazis also murdered Roma, disabled people, Soviet prisoners of war and many others. Shoah is the Hebrew name, meaning “catastrophe”.",
           tr: "Nazi Almanyası, müttefikleri ve işbirlikçilerinin yaklaşık altı milyon Avrupalı Yahudiyi sistemli biçimde ve devlet eliyle katletmesi. Zulüm 1933’te, sistemli toplu katliam 1941’de başladı; Naziler Romanları, engellileri, Sovyet savaş esirlerini ve daha pek çok insanı da katletti. Şoa, İbranicede “felaket” anlamına gelen addır." } },

    { k: { en: "Final Solution", tr: "Nihai Çözüm" },
      x: { en: "The Nazis’ cover name for their plan to murder all the Jews of Europe; in full, the “Final Solution of the Jewish Question”. Senior officials met at the Wannsee Conference in Berlin on 20 January 1942 to coordinate it, by which time mass shootings and the first gassings were already under way.",
           tr: "Nazilerin Avrupa’daki bütün Yahudileri öldürme planı için kullandığı üstü kapalı ad; tam adıyla “Yahudi Sorununun Nihai Çözümü”. Üst düzey yetkililer planı eşgüdüme bağlamak için 20 Ocak 1942’de Berlin’deki Wannsee Konferansı’nda toplandı; o sırada toplu kurşuna dizmeler ve ilk gazla öldürmeler çoktan başlamıştı." } },

    { k: { en: "Righteous Among the Nations", tr: "Uluslar Arasında Dürüst İnsanlar" },
      x: { en: "The title that Yad Vashem, Israel’s Holocaust remembrance centre, gives to non-Jews who risked their lives to save Jews. More than 28,000 people have received it, among them Irena Sendler, Raoul Wallenberg, Chiune Sugihara and Selahattin Ülkümen.",
           tr: "İsrail’in Holokost anma kurumu Yad Vaşem’in, hayatını tehlikeye atarak Yahudileri kurtaran Yahudi olmayan kişilere verdiği unvan. Aralarında Irena Sendler, Raoul Wallenberg, Chiune Sugihara ve Selahattin Ülkümen’in de bulunduğu 28.000’i aşkın kişi bu unvanı aldı." } },

    { k: { en: "Strategic bombing", tr: "Stratejik bombardıman" },
      x: { en: "Bombing an enemy’s cities, factories and transport to wreck its war economy and break civilian morale, rather than to support troops in battle. Britain bombed German cities mainly by night and the United States mainly by day, and in 1945 American raids burned Japan’s cities; both its effectiveness and its morality are still debated.",
           tr: "Muharebedeki birlikleri desteklemek yerine düşmanın şehirlerini, fabrikalarını ve ulaşım ağını vurarak savaş ekonomisini çökertmeyi ve sivillerin moralini kırmayı amaçlayan bombardıman. İngiltere Alman şehirlerini daha çok geceleri, ABD daha çok gündüzleri bombaladı; 1945’te Amerikan akınları Japon şehirlerini yaktı. Hem etkisi hem de ahlak açısından meşruluğu hâlâ tartışılıyor." } },

    { k: { en: "Firestorm", tr: "Yangın fırtınası" },
      x: { en: "A fire so vast that it creates its own hurricane-force winds, sucking in air and making escape almost impossible. Bombing raised firestorms in Hamburg in July 1943 and in Dresden in February 1945, where 22,700–25,000 people died.",
           tr: "Kendi kasırga şiddetindeki rüzgârını yaratacak kadar büyüyen, havayı içine çekip kaçışı neredeyse imkânsız kılan yangın. Bombardımanlar Temmuz 1943’te Hamburg’da ve Şubat 1945’te Dresden’de yangın fırtınalarına yol açtı; Dresden’de 22.700–25.000 kişi öldü." } },

    { k: { en: "V-1 and V-2", tr: "V-1 ve V-2" },
      x: { en: "Germany’s “vengeance weapons” of 1944–1945, the V-1 flying bomb and the V-2 rocket. They killed thousands of people in London, Antwerp and other cities, yet more prisoners died building the V-2 in slave-labour factories than were killed by it.",
           tr: "Almanya’nın 1944–1945’te kullandığı “intikam silahları”, V-1 uçan bombası ve V-2 roketi. Londra’da, Anvers’te ve başka şehirlerde binlerce kişiyi öldürdüler; ancak V-2’yi köle emeğiyle işleyen fabrikalarda üretirken ölen tutsakların sayısı, bu roketin öldürdüğü insanlardan fazlaydı." } },

    { k: { en: "Atlantic Wall", tr: "Atlantik Duvarı" },
      x: { en: "The chain of German coastal defences built from Norway to the Spanish border in 1942–1944, much of it by forced labour. It was strongest around Calais, and the Allies broke through it in Normandy on 6 June 1944.",
           tr: "Almanların 1942–1944’te, büyük ölçüde zorla çalıştırılan işçilere, Norveç’ten İspanya sınırına kadar yaptırdığı kıyı savunma hattı. En güçlü olduğu yer Calais çevresiydi; Müttefikler 6 Haziran 1944’te hattı Normandiya’da yardı." } },

    { k: { en: "D-Day", tr: "D-Day (D-Günü)" },
      x: { en: "Military shorthand for the day an operation begins, now used above all for 6 June 1944, when the Allies landed in Normandy. About 156,000 American, British, Canadian and other troops landed that day by sea and air, the seaborne forces on five beaches code-named Utah, Omaha, Gold, Juno and Sword.",
           tr: "Askerî dilde bir harekâtın başladığı günün kısa adı; bugün en çok, Müttefiklerin Normandiya’ya çıktığı 6 Haziran 1944 için kullanılır. O gün Amerikan, İngiliz, Kanadalı ve öteki birliklerden yaklaşık 156.000 asker denizden ve havadan karaya indi; denizden gelenler Utah, Omaha, Gold, Juno ve Sword kod adlı beş plaja çıktı." } },

    { k: { en: "Mulberry harbour", tr: "Mulberry limanı" },
      x: { en: "One of two prefabricated harbours towed across the Channel in sections after D-Day, so that the Allies could land supplies before they captured a major port. A storm wrecked the American one off Omaha in June 1944; the British one at Arromanches served for months.",
           tr: "Müttefikler büyük bir limanı ele geçirene kadar malzeme indirebilsin diye D-Day’den sonra parçalar hâlinde Manş’ın öbür yakasına çekilen iki hazır limandan biri. Omaha açığındaki Amerikan limanını Haziran 1944’te bir fırtına yıktı; Arromanches’taki İngiliz limanı aylarca kullanıldı." } },

    { k: { en: "Big Three", tr: "Üç Büyükler" },
      x: { en: "Churchill, Roosevelt and Stalin, the leaders of the main Allied powers. The three met at Tehran in 1943 and at Yalta in February 1945; at Potsdam in July 1945 Truman took Roosevelt’s place, and Attlee replaced Churchill partway through the conference.",
           tr: "Başlıca Müttefik devletlerin liderleri Churchill, Roosevelt ve Stalin. Üçü 1943’te Tahran’da ve Şubat 1945’te Yalta’da bir araya geldi; Temmuz 1945’teki Potsdam Konferansı’nda Roosevelt’in yerini Truman aldı, Churchill’in yerine de konferans sürerken Attlee geçti." } },

    { k: { en: "Unconditional surrender", tr: "Kayıtsız şartsız teslim" },
      x: { en: "Surrender without any negotiated terms. Roosevelt announced at Casablanca in January 1943 that the Allies would accept nothing less from Germany, Italy and Japan; Germany surrendered on these terms on 7–8 May 1945 and Japan on 2 September 1945.",
           tr: "Hiçbir pazarlık yapılmadan, koşulsuz teslim olma. Roosevelt Ocak 1943’te Kazablanka’da Müttefiklerin Almanya, İtalya ve Japonya’dan bundan azına razı olmayacağını açıkladı; Almanya 7–8 Mayıs 1945’te, Japonya 2 Eylül 1945’te bu şekilde teslim oldu." } },

    { k: { en: "Kamikaze", tr: "Kamikaze" },
      x: { en: "Japanese for “divine wind”, recalling the typhoons that wrecked Mongol invasion fleets in the thirteenth century. From October 1944 Japan sent pilots to crash their planes deliberately into Allied ships; thousands of young men died this way, most of them off the Philippines and Okinawa.",
           tr: "Japonca “ilahî rüzgâr”; adını 13. yüzyılda Moğol istila filolarını dağıtan tayfunlardan alır. Japonya Ekim 1944’ten itibaren pilotlarını, uçaklarını bile bile Müttefik gemilerine çarptırmaya gönderdi; çoğu Filipinler ve Okinava açıklarında olmak üzere binlerce genç bu şekilde öldü." } },

    { k: { en: "Island hopping", tr: "Adadan adaya sıçrama" },
      x: { en: "The American strategy in the Pacific of capturing selected islands for airfields and bases while bypassing others, leaving their Japanese garrisons stranded. It carried US forces from the Solomons and the Gilberts in 1943 to Iwo Jima and Okinawa in 1945.",
           tr: "ABD’nin Pasifik’te bazı adaları havaalanı ve üs için ele geçirip ötekilerini atlayarak oradaki Japon garnizonlarını kendi hâline bırakma stratejisi. Amerikan kuvvetlerini 1943’te Solomon ve Gilbert adalarından 1945’te Iwo Jima ve Okinava’ya taşıdı." } },

    { k: { en: "Manhattan Project", tr: "Manhattan Projesi" },
      x: { en: "The secret American programme, with British and Canadian participation, that built the first atomic bombs between 1942 and 1945. Led by General Leslie Groves, with J. Robert Oppenheimer as scientific director at Los Alamos, it employed more than 100,000 people, most of whom never knew what they were working on.",
           tr: "İngiltere ve Kanada’nın da katıldığı, ilk atom bombalarını 1942–1945 arasında üreten gizli Amerikan programı. General Leslie Groves’un yönetiminde, Los Alamos’taki laboratuvarın bilimsel direktörü J. Robert Oppenheimer’la yürütülen projede 100.000’i aşkın kişi çalıştı; bunların çoğu ne üzerinde çalıştığını hiç bilmedi." } },

    { k: { en: "Turkish Straits", tr: "Boğazlar" },
      x: { en: "The Bosphorus and the Dardanelles, joined by the Sea of Marmara, the only sea route between the Black Sea and the Mediterranean. Because Türkiye controlled them, Britain, Germany and the Soviet Union all pressed Ankara throughout the war, and in 1945–1946 Stalin demanded bases there and a share in their control.",
           tr: "Marmara Denizi’yle birbirine bağlanan İstanbul ve Çanakkale boğazları; Karadeniz ile Akdeniz arasındaki tek deniz yolu. Boğazlar Türkiye’nin denetiminde olduğu için İngiltere, Almanya ve Sovyetler Birliği savaş boyunca Ankara’ya baskı yaptı; 1945–1946’da Stalin Boğazlar’da üs ve ortak denetim istedi." } },

    { k: { en: "Montreux Convention", tr: "Montrö Boğazlar Sözleşmesi" },
      x: { en: "The treaty signed on 20 July 1936 that restored Türkiye’s full control of the Straits and allowed it to fortify them. While Türkiye stayed out of a war, the warships of the countries at war could not pass, a rule Ankara applied throughout the Second World War, not without disputes; the convention is still in force.",
           tr: "Türkiye’ye Boğazlar üzerinde tam denetimi geri veren ve onları tahkim etme hakkı tanıyan, 20 Temmuz 1936’da imzalanan sözleşme. Türkiye savaşa katılmadığı sürece savaşan devletlerin savaş gemileri Boğazlar’dan geçemiyordu; Ankara bu kuralı İkinci Dünya Savaşı boyunca, zaman zaman tartışmalara yol açsa da uyguladı. Sözleşme bugün de yürürlüktedir." } },

    { k: { en: "National Chief", tr: "Millî Şef" },
      x: { en: "The title given to İsmet İnönü when he succeeded Atatürk as President and party leader at the end of 1938, while Atatürk was remembered as the “Eternal Chief”. It belonged to the one-party rule of the Republican People’s Party and fell out of use as Türkiye moved to multi-party politics after 1945.",
           tr: "İsmet İnönü’ye, 1938 sonunda Atatürk’ün ardından cumhurbaşkanı ve parti genel başkanı olunca verilen unvan; Atatürk ise “Ebedî Şef” olarak anılıyordu. Cumhuriyet Halk Partisi’nin tek parti yönetimine özgüydü ve Türkiye 1945’ten sonra çok partili hayata geçerken kullanımdan düştü." } },

    { k: { en: "Capital Tax", tr: "Varlık Vergisi" },
      x: { en: "A one-off wealth tax passed in November 1942, officially to curb inflation and war profiteering. Local commissions set the sums arbitrarily, and non-Muslim citizens (Greeks, Armenians and Jews) were usually charged several times more than Muslims of similar wealth. More than a thousand people who could not pay were sent to forced labour, most notoriously at Aşkale near Erzurum; the tax was abolished in March 1944.",
           tr: "Resmî gerekçesi enflasyonu ve savaş vurgunculuğunu dizginlemek olan, Kasım 1942’de çıkarılan bir defalık servet vergisi. Miktarları yerel komisyonlar keyfî biçimde belirledi; gayrimüslim yurttaşlara (Rumlar, Ermeniler ve Yahudiler) benzer servetteki Müslümanlardan genellikle kat kat fazla vergi biçildi. Ödeyemeyen binden fazla kişi başta Erzurum yakınlarındaki Aşkale olmak üzere zorunlu çalışmaya gönderildi; vergi Mart 1944’te kaldırıldı." } },

    { k: { en: "Village Institutes", tr: "Köy Enstitüleri" },
      x: { en: "Boarding schools, founded by a law of 17 April 1940, that trained village children as teachers for their own villages and taught them farming, building and crafts alongside their lessons. Led by Education Minister Hasan Âli Yücel and the educator İsmail Hakkı Tonguç, they grew to 21 institutes, but they were reshaped after 1946 and closed in 1954.",
           tr: "Köy çocuklarını kendi köylerine dönüp eğitim verecek öğretmenler olarak yetiştirmek amacıyla 17 Nisan 1940 tarihli yasayla kurulan yatılı okullar; öğrenciler derslerin yanında tarım, yapı işleri ve zanaat da öğrenirdi. Millî Eğitim Bakanı Hasan Âli Yücel ve eğitimci İsmail Hakkı Tonguç’un öncülüğünde sayıları 21’e ulaştı; 1946’dan sonra nitelikleri değiştirildi ve 1954’te kapatıldılar." } },

    { k: { en: "Sürgün", tr: "Sürgün" },
      x: { en: "“Exile”, the Crimean Tatars’ name for Stalin’s deportation of their whole people from Crimea to Central Asia, mainly Uzbekistan, which began on 18 May 1944. About 190,000 people were forced onto freight trains on the false charge of collective treason; tens of thousands died in the first years, and they could not return home until the late 1980s. Chechens, Ingush, Meskhetian Turks and other peoples suffered similar deportations.",
           tr: "Kırım Tatarlarının, Stalin rejiminin 18 Mayıs 1944’te başlattığı ve bütün halkı Kırım’dan Orta Asya’ya, özellikle Özbekistan’a sürdüğü felakete verdiği ad. Toplu ihanet gibi asılsız bir suçlamayla yaklaşık 190.000 kişi yük vagonlarına bindirildi, ilk yıllarda on binlercesi öldü; yurtlarına dönmelerine ancak 1980’lerin sonunda izin verildi. Çeçenler, İnguşlar, Ahıska Türkleri ve başka halklar da benzer sürgünlere uğradı." } },

    { k: { en: "United Nations", tr: "Birleşmiş Milletler" },
      x: { en: "The name the Allies gave themselves in a declaration of 1 January 1942, and then the name of the world organisation set up to keep the peace. Its Charter, signed in San Francisco on 26 June 1945 and in force from 24 October 1945, opens with the resolve “to save succeeding generations from the scourge of war”; Türkiye was a founding member.",
           tr: "Müttefiklerin 1 Ocak 1942 tarihli bildirgede kendilerine verdikleri ad; ardından barışı korumak için kurulan dünya örgütünün adı oldu. 26 Haziran 1945’te San Francisco’da imzalanıp 24 Ekim 1945’te yürürlüğe giren Şart, “gelecek kuşakları savaş belasından korumaya” kararlı olunduğunu belirterek başlar; Türkiye kurucu üyeler arasındadır." } },

    { k: { en: "Nuremberg trials", tr: "Nürnberg Davaları" },
      x: { en: "The trials of leading Nazis before an International Military Tribunal of the four main Allied powers, from November 1945 to October 1946, followed by further trials. Of the 22 defendants in the main trial, 12 were sentenced to death, seven to prison and three were acquitted; the court applied the charges of crimes against peace, war crimes and crimes against humanity.",
           tr: "Önde gelen Nazilerin, dört büyük Müttefik devletin kurduğu Uluslararası Askerî Mahkeme önünde Kasım 1945’ten Ekim 1946’ya kadar yargılandığı davalar; bunları başka davalar izledi. Ana davadaki 22 sanıktan 12’si ölüm, yedisi hapis cezasına çarptırıldı, üçü beraat etti; mahkeme barışa karşı suçlar, savaş suçları ve insanlığa karşı suçlar kavramlarını uyguladı." } },

    { k: { en: "Iron Curtain", tr: "Demir Perde" },
      x: { en: "The phrase Churchill made famous in a speech at Fulton, Missouri, on 5 March 1946, for the line dividing Soviet-controlled Eastern Europe from the West, which he said ran from Stettin on the Baltic to Trieste on the Adriatic. It remained the symbol of Europe’s Cold War division until 1989.",
           tr: "Churchill’in 5 Mart 1946’da ABD’nin Missouri eyaletindeki Fulton’da yaptığı konuşmayla ünlenen deyim; Sovyet denetimindeki Doğu Avrupa’yı Batı’dan ayıran ve onun deyişiyle Baltık’taki Stettin’den Adriyatik’teki Trieste’ye uzanan hattı anlatıyordu. 1989’a kadar Avrupa’nın Soğuk Savaş’taki bölünmüşlüğünün simgesi olarak kaldı." } },

    { k: { en: "Displaced persons", tr: "Yerinden edilmiş kişiler" },
      x: { en: "People uprooted by the war, known as “DPs”, among them former forced labourers, prisoners of war, camp survivors and refugees. The Allies found millions of them in Germany in 1945; most went home, but many, including Jewish survivors and people who feared Soviet rule, spent years in DP camps before they could emigrate.",
           tr: "Savaşın yurtlarından kopardığı insanlar, kısaca DP’ler; aralarında eski zorunlu işçiler, savaş esirleri, kamplardan sağ kurtulanlar ve mülteciler vardı. Müttefikler 1945’te Almanya’da milyonlarcasını buldu; çoğu evine döndü, ama Yahudi hayatta kalanlar ve Sovyet yönetiminden korkanlar gibi pek çoğu göç edebilene kadar yıllarca DP kamplarında yaşadı." } }
  ];

  W.people = [
    /* ---- Allied leaders ---- */
    { n: "Winston Churchill", life: "1874–1965", side: "allied",
      role: { en: "British Prime Minister (1940–1945)", tr: "İngiltere Başbakanı (1940–1945)" },
      x: { en: "He became Prime Minister on 10 May 1940, the day Germany attacked in the West, and refused to seek terms after the fall of France. His speeches and his partnership with Roosevelt and Stalin carried Britain through the war, but voters replaced him with Attlee in July 1945.",
           tr: "Almanya’nın Batı’da saldırıya geçtiği 10 Mayıs 1940’ta başbakan oldu ve Fransa’nın yenilgisinden sonra barış arayışına girmeyi reddetti. Konuşmaları ve Roosevelt ile Stalin’le kurduğu ortaklık İngiltere’yi savaş boyunca ayakta tuttu, ama seçmenler Temmuz 1945’te onun yerine Attlee’yi getirdi." } },

    { n: "Franklin D. Roosevelt", life: "1882–1945", side: "allied",
      role: { en: "President of the United States (1933–1945)", tr: "ABD Başkanı (1933–1945)" },
      x: { en: "He led the United States through the Depression and into the war, first as the “arsenal of democracy” through Lend-Lease and then, after Pearl Harbor, as a full combatant. He shaped the alliance and the plan for the United Nations but died on 12 April 1945, weeks before victory in Europe.",
           tr: "ABD’yi Büyük Buhran yıllarında yönetti ve savaşa taşıdı; ülke önce Ödünç Verme ve Kiralama ile “demokrasinin cephaneliği” oldu, Pearl Harbor’dan sonra da savaşa bütünüyle katıldı. İttifakı ve Birleşmiş Milletler tasarısını biçimlendirdi, ancak Avrupa’daki zaferden birkaç hafta önce, 12 Nisan 1945’te öldü." } },

    { n: "Joseph Stalin", life: "1878–1953", side: "allied",
      role: { en: "Leader and dictator of the Soviet Union", tr: "Sovyetler Birliği’nin lideri ve diktatörü" },
      x: { en: "He ruled the USSR by terror, including purges that gutted the Red Army’s officer corps in 1937–1938, and in 1939 he made a pact with Hitler. After the German invasion of June 1941 he led the Soviet war effort to victory at an immense cost in lives, and he ended the war in control of Eastern Europe.",
           tr: "SSCB’yi terörle yönetti; 1937–1938 tasfiyeleri Kızıl Ordu’nun subay kadrosunu kırıp geçirdi, 1939’da da Hitler’le pakt yaptı. Haziran 1941’deki Alman saldırısından sonra Sovyet savaş çabasını korkunç bir can kaybı pahasına zafere taşıdı ve savaşı Doğu Avrupa’ya hâkim olarak bitirdi." } },

    { n: "Charles de Gaulle", life: "1890–1970", side: "allied",
      role: { en: "Leader of Free France", tr: "Özgür Fransa’nın lideri" },
      x: { en: "A brigadier general who rejected the armistice, he called on the French to fight on in a BBC broadcast from London on 18 June 1940 and built the Free French movement. He entered liberated Paris in August 1944 and headed France’s provisional government.",
           tr: "Mütarekeyi reddeden bir tuğgeneraldi; 18 Haziran 1940’ta Londra’dan BBC’de yaptığı yayında Fransızları savaşı sürdürmeye çağırdı ve Özgür Fransa hareketini kurdu. Ağustos 1944’te kurtarılan Paris’e girdi ve Fransa’nın geçici hükümetine başkanlık etti." } },

    { n: "Chiang Kai-shek", life: "1887–1975", side: "allied",
      role: { en: "Leader of Nationalist China", tr: "Milliyetçi Çin’in lideri" },
      x: { en: "Head of the Nationalist (Kuomintang) government, he led China’s resistance to Japan from 1937, moving his capital far inland to Chongqing. After losing the civil war to Mao’s Communists he withdrew to Taiwan in 1949.",
           tr: "Milliyetçi (Kuomintang) hükümetin başıydı; 1937’den itibaren Çin’in Japonya’ya karşı direnişini yönetti ve başkentini iç bölgelerdeki Chongqing’e taşıdı. İç savaşı Mao’nun komünistlerine kaybedince 1949’da Tayvan’a çekildi." } },

    { n: "Mao Zedong", life: "1893–1976", side: "allied",
      role: { en: "Leader of the Chinese Communists", tr: "Çin komünistlerinin lideri" },
      x: { en: "He led the Chinese Communist Party, which fought Japan mainly through guerrilla warfare from its base in the north-west while building up its own strength. Victorious in the civil war that followed, he proclaimed the People’s Republic of China on 1 October 1949.",
           tr: "Çin Komünist Partisi’nin lideriydi; parti, kuzeybatıdaki üssünden Japonya’ya karşı daha çok gerilla savaşı verirken bir yandan da gücünü büyüttü. Ardından gelen iç savaşı kazanınca 1 Ekim 1949’da Çin Halk Cumhuriyeti’ni ilan etti." } },

    { n: "Harry S. Truman", life: "1884–1972", side: "allied",
      role: { en: "President of the United States (1945–1953)", tr: "ABD Başkanı (1945–1953)" },
      x: { en: "Vice President for less than three months, he became President when Roosevelt died on 12 April 1945. He led the country through the last months of the war, took part in the Potsdam Conference and authorised the atomic bombings of Hiroshima and Nagasaki.",
           tr: "Üç aydan kısa süre başkan yardımcılığı yaptıktan sonra, Roosevelt’in 12 Nisan 1945’te ölümü üzerine başkan oldu. Savaşın son aylarında ülkeyi yönetti, Potsdam Konferansı’na katıldı ve Hiroşima ile Nagazaki’ye atom bombası atılmasını onayladı." } },

    { n: "Clement Attlee", life: "1883–1967", side: "allied",
      role: { en: "British Prime Minister (1945–1951)", tr: "İngiltere Başbakanı (1945–1951)" },
      x: { en: "The Labour leader served in Churchill’s wartime coalition, from 1942 as Deputy Prime Minister. His landslide victory in the July 1945 election made him Prime Minister in the middle of the Potsdam Conference, and his government went on to build Britain’s welfare state.",
           tr: "İşçi Partisi lideri olarak Churchill’in savaş koalisyonunda yer aldı, 1942’den itibaren başbakan yardımcılığı yaptı. Temmuz 1945 seçimlerindeki ezici zaferiyle Potsdam Konferansı sürerken başbakan oldu; hükümeti ardından İngiltere’nin refah devletini kurdu." } },

    { n: "Josip Broz Tito", life: "1892–1980", side: "allied",
      role: { en: "Leader of the Yugoslav Partisans", tr: "Yugoslav partizanlarının lideri" },
      x: { en: "A Communist who led one of the largest resistance armies in occupied Europe, he fought the Germans and Italians and also rival Yugoslav forces. His Partisans freed most of the country in 1944–1945, with Soviet help in the east, and he ruled Yugoslavia until his death in 1980.",
           tr: "İşgal altındaki Avrupa’nın en büyük direniş ordularından birini yöneten bir komünistti; Almanlar ve İtalyanlarla olduğu kadar rakip Yugoslav güçleriyle de savaştı. Partizanları 1944–1945’te, doğuda Sovyet desteğiyle ülkenin büyük bölümünü kurtardı; Tito 1980’deki ölümüne dek Yugoslavya’yı yönetti." } },

    { n: "Neville Chamberlain", life: "1869–1940", side: "allied",
      role: { en: "British Prime Minister (1937–1940)", tr: "İngiltere Başbakanı (1937–1940)" },
      x: { en: "The leading figure of appeasement, he signed the Munich Agreement in September 1938 believing it had saved the peace. After Hitler seized Prague he guaranteed Poland, declared war on 3 September 1939 and resigned on 10 May 1940; he died that November.",
           tr: "Yatıştırma politikasının başlıca temsilcisiydi; Eylül 1938’de barışı kurtardığına inanarak Münih Antlaşması’nı imzaladı. Hitler Prag’ı ele geçirince Polonya’ya güvence verdi, 3 Eylül 1939’da savaş ilan etti ve 10 Mayıs 1940’ta istifa etti; aynı yılın kasım ayında öldü." } },

    { n: "Vyacheslav Molotov", life: "1890–1986", side: "allied",
      role: { en: "Soviet Foreign Minister (1939–1949)", tr: "Sovyet Dışişleri Bakanı (1939–1949)" },
      x: { en: "Stalin’s closest aide, he signed the non-aggression pact with Nazi Germany on 23 August 1939. On 22 June 1941 he announced the German invasion to the Soviet people by radio, ending with the words “Our cause is just. The enemy will be defeated. Victory will be ours.”",
           tr: "Stalin’in en yakın yardımcısıydı; 23 Ağustos 1939’da Nazi Almanyası’yla saldırmazlık paktını imzaladı. 22 Haziran 1941’de Alman saldırısını Sovyet halkına radyodan duyurdu ve konuşmasını “Davamız haklıdır. Düşman yenilecek. Zafer bizim olacak.” sözleriyle bitirdi." } },

    /* ---- Allied commanders ---- */
    { n: "Georgy Zhukov", life: "1896–1974", side: "allied",
      role: { en: "Marshal of the Soviet Union", tr: "Sovyetler Birliği Mareşali" },
      x: { en: "The Red Army’s most famous commander, he beat the Japanese at Khalkhin Gol in 1939, organised the defence of Moscow in 1941 and helped plan the encirclement at Stalingrad. He led the final assault on Berlin and accepted Germany’s surrender there on 8 May 1945.",
           tr: "Kızıl Ordu’nun en ünlü komutanıydı; 1939’da Halhin Gol’de Japonları yendi, 1941’de Moskova savunmasını örgütledi ve Stalingrad’daki kuşatma çemberinin planlanmasına katıldı. Berlin’e yönelik son taarruzu yönetti ve 8 Mayıs 1945’te Almanya’nın teslimini orada kabul etti." } },

    { n: "Konstantin Rokossovsky", life: "1896–1968", side: "allied",
      role: { en: "Marshal of the Soviet Union", tr: "Sovyetler Birliği Mareşali" },
      x: { en: "Arrested and tortured in Stalin’s purges, he was released in 1940 and became one of the ablest Soviet commanders. His Don Front destroyed the German army trapped at Stalingrad, his troops held the northern face of the Kursk salient in 1943, and he played a leading part in the great offensive in Belorussia in the summer of 1944.",
           tr: "Stalin’in tasfiyelerinde tutuklanıp işkence gördü; 1940’ta serbest bırakıldı ve en yetenekli Sovyet komutanlarından biri oldu. Don Cephesi Stalingrad’da çembere alınan Alman ordusunu yok etti, birlikleri 1943’te Kursk çıkıntısının kuzey yüzünü tuttu ve 1944 yazında Beyaz Rusya’daki büyük taarruzda başrol oynadı." } },

    { n: "Vasily Chuikov", life: "1900–1982", side: "allied",
      role: { en: "Soviet general; defender of Stalingrad", tr: "Sovyet generali; Stalingrad’ın savunucusu" },
      x: { en: "Commanding the 62nd Army from September 1942, he held the ruins of Stalingrad by keeping his troops so close to the Germans that their aircraft could not strike without hitting their own men. He later led the 8th Guards Army to Berlin, where the city’s commander surrendered to him on 2 May 1945.",
           tr: "Eylül 1942’den itibaren 62. Ordu’ya komuta etti; birliklerini Almanlara öylesine yakın tuttu ki Alman uçakları kendi askerlerini vurmadan saldıramadı, böylece Stalingrad’ın yıkıntılarında tutunmayı başardı. Daha sonra 8. Muhafız Ordusu’yla Berlin’e ulaştı; şehrin komutanı 2 Mayıs 1945’te ona teslim oldu." } },

    { n: "Bernard Montgomery", life: "1887–1976", side: "allied",
      role: { en: "British field marshal", tr: "İngiliz mareşali" },
      x: { en: "He took over the Eighth Army in August 1942 and defeated Rommel at El Alamein that autumn. He commanded the Allied ground forces in Normandy, planned the failed airborne operation at Arnhem and on 4 May 1945 accepted the surrender of the German forces in north-west Germany, the Netherlands and Denmark.",
           tr: "Ağustos 1942’de 8. Ordu’nun komutasını aldı ve o sonbahar El Alameyn’de Rommel’i yendi. Normandiya’da Müttefik kara kuvvetlerine komuta etti, Arnhem’deki başarısız hava indirme harekâtını planladı ve 4 Mayıs 1945’te kuzeybatı Almanya, Hollanda ve Danimarka’daki Alman kuvvetlerinin teslimini kabul etti." } },

    { n: "Dwight D. Eisenhower", life: "1890–1969", side: "allied",
      role: { en: "Supreme Allied Commander in Western Europe", tr: "Batı Avrupa’da Müttefik Başkomutanı" },
      x: { en: "He commanded the Allied landings in North Africa in 1942 and in Sicily and Italy in 1943, then, as Supreme Commander, the D-Day invasion and the campaign across north-west Europe. Valued above all for holding a quarrelsome coalition together, he later served as US President from 1953 to 1961.",
           tr: "1942’de Kuzey Afrika’ya, 1943’te Sicilya ve İtalya’ya yapılan Müttefik çıkarmalarına, ardından Başkomutan olarak D-Day çıkarmasına ve kuzeybatı Avrupa harekâtına komuta etti. En çok da geçimsiz bir koalisyonu bir arada tutmasıyla değer gördü; 1953–1961 arasında ABD başkanlığı yaptı." } },

    { n: "George S. Patton", life: "1885–1945", side: "allied",
      role: { en: "US general", tr: "ABD generali" },
      x: { en: "A hard-driving tank commander, he fought in North Africa and Sicily, where he was reprimanded for slapping two soldiers suffering from combat stress. In 1944–1945 his Third Army swept across France, relieved besieged Bastogne and drove deep into Germany; he died after a road accident in December 1945.",
           tr: "Birliklerini durmadan ileri süren bir tank komutanıydı; Kuzey Afrika’da ve Sicilya’da savaştı, Sicilya’da savaş travması yaşayan iki askeri tokatladığı için kınandı. 1944–1945’te 3. Ordusu Fransa’yı hızla geçti, kuşatma altındaki Bastogne’u kurtardı ve Almanya’nın içlerine ilerledi; Aralık 1945’te bir trafik kazasının ardından öldü." } },

    { n: "Douglas MacArthur", life: "1880–1964", side: "allied",
      role: { en: "US general; Allied commander in the South-West Pacific", tr: "ABD generali; Güneybatı Pasifik’te Müttefik komutanı" },
      x: { en: "Defeated in the Philippines in 1941–1942, he was ordered out to Australia, where he vowed “I shall return”, and he led the Allied advance through New Guinea back to the Philippines in October 1944. He accepted Japan’s surrender aboard USS *Missouri* on 2 September 1945 and then ran the occupation of Japan.",
           tr: "1941–1942’de Filipinler’de yenildi, Avustralya’ya gitmesi emredilince orada “Geri döneceğim” diye söz verdi ve Müttefik ilerleyişini Yeni Gine üzerinden Ekim 1944’te yeniden Filipinler’e taşıdı. 2 Eylül 1945’te USS *Missouri* zırhlısında Japonya’nın teslimini kabul etti, ardından Japonya’nın işgal yönetimini üstlendi." } },

    { n: "Chester W. Nimitz", life: "1885–1966", side: "allied",
      role: { en: "US admiral; commander of the Pacific Fleet", tr: "ABD amirali; Pasifik Filosu komutanı" },
      x: { en: "He took over the battered Pacific Fleet at the end of December 1941 and, guided by code-breakers, won the decisive carrier battle of Midway in June 1942. He directed the island-hopping drive across the Central Pacific and signed Japan’s surrender for the United States on 2 September 1945.",
           tr: "Aralık 1941 sonunda hırpalanmış Pasifik Filosu’nun komutasını aldı ve şifre çözücülerin yol göstermesiyle Haziran 1942’de uçak gemileri arasındaki belirleyici Midway Muharebesi’ni kazandı. Orta Pasifik’teki adadan adaya sıçrama taarruzunu yönetti ve 2 Eylül 1945’te teslim belgesini ABD adına imzaladı." } },

    { n: "Arthur Harris", life: "1892–1984", side: "allied",
      role: { en: "Head of RAF Bomber Command (1942–1945)", tr: "RAF Bombardıman Komutanlığı’nın başı (1942–1945)" },
      x: { en: "Taking over Bomber Command in February 1942, he pressed the night-time “area bombing” of German cities, including Hamburg in 1943 and Dresden in 1945, in the belief that it could break Germany. Allied bombing killed hundreds of thousands of German civilians, Bomber Command lost more than 55,000 aircrew, and his campaign remains one of the most debated of the war.",
           tr: "Şubat 1942’de Bombardıman Komutanlığı’nın başına geçti ve Almanya’yı çökerteceğine inandığı gece “alan bombardımanı”nı, 1943’te Hamburg’a ve 1945’te Dresden’e yönelik akınlar da dâhil olmak üzere ısrarla sürdürdü. Müttefik bombardımanı yüz binlerce Alman sivilin ölümüne yol açtı, Bombardıman Komutanlığı 55.000’i aşkın uçucu kaybetti; yürüttüğü kampanya savaşın en çok tartışılan konularından biri olmayı sürdürüyor." } },

    /* ---- Allied witnesses and rescuers ---- */
    { n: "Anne Frank", life: "1929–1945", side: "allied",
      role: { en: "Diarist; victim of the Holocaust", tr: "Günlük yazarı; Holokost kurbanı" },
      x: { en: "A German-Jewish girl whose family had fled to Amsterdam, she went into hiding with them in a secret annex in July 1942 and kept a diary there. Arrested on 4 August 1944, she died in Bergen-Belsen in early 1945; her diary, published by her father in 1947, is read around the world.",
           tr: "Ailesi Amsterdam’a sığınmış Alman Yahudisi bir kızdı; Temmuz 1942’de ailesiyle birlikte gizli bir bölmede saklanmaya başladı ve orada günlük tuttu. 4 Ağustos 1944’te yakalandı, 1945’in başlarında Bergen-Belsen’de öldü; babasının 1947’de yayımladığı günlüğü bütün dünyada okunuyor." } },

    { n: "Mordechai Anielewicz", life: "1919–1943", side: "allied",
      role: { en: "Commander of the Warsaw Ghetto Uprising", tr: "Varşova Gettosu Ayaklanması’nın komutanı" },
      x: { en: "A young leader of a Zionist youth movement, he commanded the Jewish Combat Organisation (ŻOB) when the Warsaw Ghetto rose against the Germans on 19 April 1943. He died with his comrades in the command bunker at 18 Miła Street on 8 May 1943.",
           tr: "Siyonist bir gençlik hareketinin önderlerindendi; Varşova Gettosu 19 Nisan 1943’te Almanlara karşı ayaklandığında Yahudi Savaş Örgütü’ne (ŻOB) komuta etti. 8 Mayıs 1943’te Miła Sokağı 18 numaradaki komuta sığınağında yoldaşlarıyla birlikte öldü." } },

    { n: "Irena Sendler", life: "1910–2008", side: "allied",
      role: { en: "Polish social worker; rescuer of Jewish children", tr: "Polonyalı sosyal hizmet görevlisi; Yahudi çocukların kurtarıcısı" },
      x: { en: "Working with Żegota, the underground Council to Aid Jews, she and her network smuggled Jewish children out of the Warsaw Ghetto and hid them with Polish families and in convents, recording their real names so that they could one day recover their identities. Arrested and tortured by the Gestapo in 1943, she escaped execution when Żegota bribed a guard.",
           tr: "Yeraltındaki Yahudilere Yardım Konseyi Żegota ile çalıştı; ekibiyle birlikte Yahudi çocukları Varşova Gettosu’ndan gizlice çıkarıp Polonyalı ailelerin yanında ve manastırlarda sakladı, bir gün gerçek kimliklerine kavuşabilsinler diye adlarını kaydetti. 1943’te Gestapo tarafından tutuklanıp işkence gördü; Żegota bir gardiyana rüşvet verince idamdan kurtuldu." } },

    /* ---- Allied scientists ---- */
    { n: "J. Robert Oppenheimer", life: "1904–1967", side: "allied",
      role: { en: "Physicist; director of the Los Alamos laboratory", tr: "Fizikçi; Los Alamos laboratuvarının direktörü" },
      x: { en: "A theoretical physicist, he directed the Los Alamos laboratory in New Mexico, where the Manhattan Project built the first atomic bombs; the first was tested at Trinity on 16 July 1945. Recalling that morning in 1965, he quoted Hindu scripture, “Now I am become Death, the destroyer of worlds”; he later opposed the hydrogen bomb and lost his security clearance in 1954.",
           tr: "Kuramsal fizikçiydi; Manhattan Projesi’nin ilk atom bombalarını ürettiği New Mexico’daki Los Alamos laboratuvarını yönetti; ilk bomba 16 Temmuz 1945’te Trinity’de denendi. 1965’te o sabahı anarken bir Hindu kutsal metninden “Şimdi ben Ölüm oldum, dünyaların yok edicisi” dizesini aktardı; sonraları hidrojen bombasına karşı çıktı ve 1954’te güvenlik yetkisi elinden alındı." } },

    { n: "Albert Einstein", life: "1879–1955", side: "allied",
      role: { en: "Physicist; signer of the 1939 letter to Roosevelt", tr: "Fizikçi; 1939’da Roosevelt’e yazılan mektubun imzacısı" },
      x: { en: "Already the world’s most famous scientist, he did not return to Germany after the Nazis came to power in 1933 and settled in the United States. In August 1939 he signed a letter, drafted with Leo Szilard, warning Roosevelt that Germany might build an atomic bomb; he took no part in the Manhattan Project and later regretted the letter.",
           tr: "Zaten dünyanın en ünlü bilim insanıydı; Naziler 1933’te iktidara gelince Almanya’ya dönmedi ve ABD’ye yerleşti. Ağustos 1939’da, Leo Szilard’la birlikte kaleme aldıkları ve Almanya’nın atom bombası yapabileceği konusunda Roosevelt’i uyaran mektubu imzaladı; Manhattan Projesi’nde yer almadı ve sonradan bu mektup için pişmanlık duydu." } },

    { n: "Enrico Fermi", life: "1901–1954", side: "allied",
      role: { en: "Physicist; leader of the first nuclear reactor team", tr: "Fizikçi; ilk nükleer reaktörü kuran ekibin başı" },
      x: { en: "An Italian Nobel laureate, he left Italy in December 1938, partly because Mussolini’s new racial laws threatened his Jewish wife, and settled in the United States. In Chicago on 2 December 1942 his team achieved the first controlled nuclear chain reaction, a key step for the Manhattan Project.",
           tr: "Nobel ödüllü İtalyan fizikçiydi; Aralık 1938’de İtalya’dan ayrılıp ABD’ye yerleşti, bunun bir nedeni de Mussolini’nin yeni ırk yasalarının Yahudi eşini tehdit etmesiydi. 2 Aralık 1942’de Chicago’da ekibi ilk denetimli nükleer zincirleme tepkimeyi gerçekleştirdi; bu, Manhattan Projesi için kilit bir adımdı." } },

    { n: "Alan Turing", life: "1912–1954", side: "allied",
      role: { en: "Mathematician; code-breaker at Bletchley Park", tr: "Matematikçi; Bletchley Park’ta şifre çözücü" },
      x: { en: "At Bletchley Park he played a leading part in breaking the German Enigma ciphers, above all those of the U-boat fleet, and helped design the machines that sped up the work. A founder of computer science, he was prosecuted for homosexuality in 1952 and died in 1954; Britain apologised in 2009 and he received a posthumous royal pardon in 2013.",
           tr: "Bletchley Park’ta Alman Enigma şifrelerinin, özellikle de denizaltı filosunun şifrelerinin kırılmasında öncü rol oynadı ve çalışmayı hızlandıran makinelerin tasarımına katkıda bulundu. Bilgisayar biliminin kurucularındandı; 1952’de eşcinselliği nedeniyle yargılandı ve 1954’te öldü; İngiltere 2009’da resmen özür diledi, 2013’te de kendisine ölümünden sonra kraliyet affı verildi." } },

    /* ---- Neutrals ---- */
    { n: "Francisco Franco", life: "1892–1975", side: "neutral",
      role: { en: "Dictator of Spain (1939–1975)", tr: "İspanya diktatörü (1939–1975)" },
      x: { en: "Victor of the Spanish Civil War of 1936–1939 with German and Italian help, he kept Spain out of the war despite meeting Hitler at Hendaye in October 1940. Spain sent the volunteer Blue Division to fight the Soviet Union and sold Germany raw materials, then drifted back to strict neutrality as the Allies began to win.",
           tr: "1936–1939 İspanya İç Savaşı’nı Alman ve İtalyan yardımıyla kazandı; Ekim 1940’ta Hendaye’de Hitler’le görüşmesine rağmen İspanya’yı savaşın dışında tuttu. İspanya, Sovyetler Birliği’ne karşı savaşmak üzere gönüllü Mavi Tümen’i gönderdi ve Almanya’ya hammadde sattı; Müttefikler kazanmaya başlayınca yeniden katı tarafsızlığa döndü." } },

    { n: "Raoul Wallenberg", life: "1912–1947?", side: "neutral",
      role: { en: "Swedish diplomat in Budapest; rescuer", tr: "Budapeşte’de İsveçli diplomat; kurtarıcı" },
      x: { en: "Sent to Budapest in July 1944, he issued Swedish protective passports and sheltered Jews in safe houses, helping to save thousands of lives. Detained by Soviet forces in January 1945, he vanished; Moscow later said he died in its custody in 1947, and his fate has never been fully explained.",
           tr: "Temmuz 1944’te Budapeşte’ye gönderildi; İsveç koruma pasaportları dağıttı ve Yahudileri güvenli evlere yerleştirerek binlerce kişinin hayatını kurtarmaya yardım etti. Ocak 1945’te Sovyet kuvvetlerince gözaltına alındı ve ortadan kayboldu; Moskova daha sonra 1947’de gözaltında öldüğünü açıkladı, ancak akıbeti hiçbir zaman tam olarak aydınlatılamadı." } },

    /* ---- Axis leaders ---- */
    { n: "Adolf Hitler", life: "1889–1945", side: "axis",
      role: { en: "Dictator of Nazi Germany (1933–1945)", tr: "Nazi Almanyası’nın diktatörü (1933–1945)" },
      x: { en: "Leader of the Nazi Party, he was appointed Chancellor on 30 January 1933, turned Germany into a dictatorship, started the war in Europe by invading Poland and drove the genocide of Europe’s Jews. He killed himself in Berlin on 30 April 1945.",
           tr: "Nazi Partisi’nin lideriydi; 30 Ocak 1933’te şansölye oldu, Almanya’yı bir diktatörlüğe dönüştürdü, Polonya’yı işgal ederek Avrupa’da savaşı başlattı ve Avrupa Yahudilerinin soykırımını yönlendirdi. 30 Nisan 1945’te Berlin’de intihar etti." } },

    { n: "Benito Mussolini", life: "1883–1945", side: "axis",
      role: { en: "Fascist dictator of Italy (1922–1943)", tr: "İtalya’nın faşist diktatörü (1922–1943)" },
      x: { en: "The founder of Fascism ruled Italy from 1922, invaded Ethiopia in 1935 and took Italy into the war in June 1940. Deposed in July 1943, he then headed a German-backed puppet state in the north until partisans shot him on 28 April 1945.",
           tr: "Faşizmin kurucusuydu; 1922’den itibaren İtalya’yı yönetti, 1935’te Habeşistan’ı işgal etti ve Haziran 1940’ta İtalya’yı savaşa soktu. Temmuz 1943’te devrildi, ardından kuzeyde Almanya’nın desteklediği kukla bir devletin başına geçti; 28 Nisan 1945’te partizanlarca kurşuna dizildi." } },

    { n: "Hirohito", life: "1901–1989", side: "axis",
      role: { en: "Emperor of Japan (1926–1989)", tr: "Japonya İmparatoru (1926–1989)" },
      x: { en: "Japan’s wars in China and the Pacific were fought in his name, and historians still debate how far he shaped wartime decisions. On 15 August 1945 a recording of his voice announced Japan’s surrender by radio; the Allies kept him on the throne and did not put him on trial.",
           tr: "Japonya’nın Çin’deki ve Pasifik’teki savaşları onun adına yürütüldü; savaş dönemi kararlarındaki payı tarihçiler arasında hâlâ tartışılıyor. 15 Ağustos 1945’te radyoda yayımlanan ses kaydıyla Japonya’nın teslim olduğunu duyurdu; Müttefikler onu tahtta bıraktı ve yargılamadı." } },

    { n: "Hideki Tojo", life: "1884–1948", side: "axis",
      role: { en: "Prime Minister of Japan (1941–1944)", tr: "Japonya Başbakanı (1941–1944)" },
      x: { en: "An army general, he became Prime Minister in October 1941 and led Japan into war with the United States and Britain. Forced out in July 1944 after the fall of Saipan, he was tried by the Tokyo war crimes tribunal and hanged in December 1948.",
           tr: "Ordu generaliydi; Ekim 1941’de başbakan oldu ve Japonya’yı ABD ve İngiltere’yle savaşa soktu. Temmuz 1944’te Saipan’ın düşmesinin ardından görevi bırakmak zorunda kaldı; Tokyo’daki savaş suçları mahkemesinde yargılandı ve Aralık 1948’de idam edildi." } },

    { n: "Philippe Pétain", life: "1856–1951", side: "axis",
      role: { en: "Head of the Vichy French State (1940–1944)", tr: "Vichy Fransız Devleti’nin başı (1940–1944)" },
      x: { en: "A hero of Verdun in the First World War, he sought the armistice with Germany in June 1940 and headed the collaborationist Vichy regime, which passed anti-Jewish laws and helped deport Jews. Sentenced to death in 1945, he had his sentence commuted to life imprisonment and died in 1951.",
           tr: "Birinci Dünya Savaşı’ndaki Verdun Muharebesi’nin kahramanıydı; Haziran 1940’ta Almanya’dan mütareke istedi ve Yahudi karşıtı yasalar çıkarıp Yahudilerin sürgününe yardım eden işbirlikçi Vichy rejiminin başına geçti. 1945’te ölüm cezasına çarptırıldı, cezası ömür boyu hapse çevrildi ve 1951’de öldü." } },

    { n: "Hermann Göring", life: "1893–1946", side: "axis",
      role: { en: "Head of the Luftwaffe; Hitler’s designated successor", tr: "Luftwaffe’nin başı; Hitler’in halefi olarak belirlenen isim" },
      x: { en: "A First World War fighter ace, he set up the Gestapo in Prussia, ran the Four-Year Plan for rearmament and commanded the Luftwaffe, which lost the Battle of Britain; in July 1941 he instructed Heydrich to prepare a “total solution” of the “Jewish question”. Sentenced to death at Nuremberg, he killed himself on the eve of his execution in October 1946.",
           tr: "Birinci Dünya Savaşı’nın as pilotlarındandı; Prusya’da Gestapo’yu kurdu, yeniden silahlanma için Dört Yıllık Plan’ı yönetti ve Britanya Muharebesi’ni kaybeden Luftwaffe’ye komuta etti; Temmuz 1941’de Heydrich’e “Yahudi sorunu”nun “topyekûn çözümü”nü hazırlama talimatı verdi. Nürnberg’de ölüm cezasına çarptırıldı, Ekim 1946’da infazından önceki gece intihar etti." } },

    { n: "Joseph Goebbels", life: "1897–1945", side: "axis",
      role: { en: "Nazi propaganda minister (1933–1945)", tr: "Nazi propaganda bakanı (1933–1945)" },
      x: { en: "Hitler’s propaganda minister from 1933, he controlled the press, radio and cinema and incited the Kristallnacht pogrom of November 1938. In February 1943 he called for “total war”; on 1 May 1945, in Berlin, he and his wife killed their six children and then themselves.",
           tr: "1933’ten itibaren Hitler’in propaganda bakanıydı; basını, radyoyu ve sinemayı denetledi, Kasım 1938’deki Kristal Gecesi pogromunu kışkırttı. Şubat 1943’te “topyekûn savaş” çağrısı yaptı; 1 Mayıs 1945’te Berlin’de eşiyle birlikte altı çocuklarını öldürdükten sonra intihar etti." } },

    { n: "Heinrich Himmler", life: "1900–1945", side: "axis",
      role: { en: "Head of the SS; a chief architect of the Holocaust", tr: "SS’in başı; Holokost’un baş mimarlarından" },
      x: { en: "As head of the SS and of all German police, he built the machinery of terror that ran the concentration camps, the Einsatzgruppen and the death camps, and he was one of the chief organisers of the murder of Europe’s Jews. Captured by British troops in May 1945, he killed himself before he could be tried.",
           tr: "SS’in ve bütün Alman polisinin başı olarak toplama kamplarını, Einsatzgruppen’i ve ölüm kamplarını işleten terör mekanizmasını kurdu; Avrupa Yahudilerinin katledilmesinin baş örgütleyicilerinden biriydi. Mayıs 1945’te İngiliz askerlerince yakalandı ve yargılanamadan intihar etti." } },

    { n: "Reinhard Heydrich", life: "1904–1942", side: "axis",
      role: { en: "Head of the Reich Security Main Office; an architect of the Holocaust", tr: "Reich Ana Güvenlik Dairesi’nin başı; Holokost’un mimarlarından" },
      x: { en: "Himmler’s deputy, he directed the Gestapo, the security police and the Einsatzgruppen, and on 20 January 1942 he chaired the Wannsee Conference that coordinated the “Final Solution”. Czech and Slovak parachutists sent from Britain fatally wounded him in Prague in May 1942; in reprisal the Germans razed the village of Lidice, shot its men and deported its women and children.",
           tr: "Himmler’in yardımcısıydı; Gestapo’yu, güvenlik polisini ve Einsatzgruppen’i yönetti, 20 Ocak 1942’de “Nihai Çözüm”ü eşgüdüme bağlayan Wannsee Konferansı’na başkanlık etti. Mayıs 1942’de İngiltere’den gönderilen Çek ve Slovak paraşütçüler onu Prag’da ölümcül biçimde yaraladı; Almanlar misilleme olarak Lidice köyünü yerle bir etti, erkeklerini kurşuna dizdi, kadınlarını ve çocuklarını sürdü." } },

    { n: "Franz von Papen", life: "1879–1969", side: "axis",
      role: { en: "German ambassador to Türkiye (1939–1944)", tr: "Almanya’nın Ankara büyükelçisi (1939–1944)" },
      x: { en: "A conservative former Chancellor, he helped persuade President Hindenburg to appoint Hitler in January 1933 and served as his Vice-Chancellor. As ambassador in Ankara he worked to keep Türkiye out of the Allied camp and survived a bomb attack in February 1942; acquitted at Nuremberg, he was later sentenced by a German denazification court.",
           tr: "Muhafazakâr bir eski şansölyeydi; Ocak 1933’te Cumhurbaşkanı Hindenburg’u Hitler’i şansölye atamaya ikna edenlerden biri oldu ve onun şansölye yardımcılığını yaptı. Ankara büyükelçisi olarak Türkiye’yi Müttefik cephesinden uzak tutmaya çalıştı ve Şubat 1942’de bir bombalı suikast girişiminden kurtuldu; Nürnberg’de beraat etti, daha sonra Almanya’da bir Nazilerden arındırma (denazifikasyon) mahkemesince mahkûm edildi." } },

    /* ---- Axis commanders ---- */
    { n: "Erwin Rommel", life: "1891–1944", side: "axis",
      role: { en: "German field marshal", tr: "Alman mareşali" },
      x: { en: "He commanded the German and Italian forces in North Africa in 1941–1943, where German and British propaganda alike turned him into a legend, and in 1944 he led the defence of the French coast against invasion. Linked to the July 1944 plot against Hitler, he was forced to take poison on 14 October 1944.",
           tr: "1941–1943’te Kuzey Afrika’daki Alman ve İtalyan kuvvetlerine komuta etti, Alman propagandası da İngiliz propagandası da onu bir efsaneye dönüştürdü; 1944’te Fransa kıyılarının istilaya karşı savunmasını yönetti. Temmuz 1944’teki Hitler’e suikast girişimiyle ilişkilendirilince 14 Ekim 1944’te zehir içmeye zorlandı." } },

    { n: "Erich von Manstein", life: "1887–1973", side: "axis",
      role: { en: "German field marshal", tr: "Alman mareşali" },
      x: { en: "He devised the plan for the 1940 breakthrough in the Ardennes, took Sevastopol in 1942 and failed to break through to the trapped army at Stalingrad that December. His army cooperated with the killing squads in Crimea; convicted of war crimes by a British military court in 1949, he was freed in 1953 and wrote memoirs that fed the myth of a “clean” Wehrmacht.",
           tr: "1940’taki Ardenler atılımının planını hazırladı, 1942’de Sivastopol’u aldı ve aynı yılın aralık ayında Stalingrad’da kuşatılan orduya ulaşmayı başaramadı. Ordusu Kırım’da ölüm mangalarıyla işbirliği yaptı; 1949’da bir İngiliz askerî mahkemesince savaş suçlarından mahkûm edildi, 1953’te serbest bırakıldı ve “temiz” Wehrmacht efsanesini besleyen anılar yazdı." } },

    { n: "Heinz Guderian", life: "1888–1954", side: "axis",
      role: { en: "German general; pioneer of tank warfare", tr: "Alman generali; tank savaşının öncüsü" },
      x: { en: "A leading advocate of massed tank forces, he led the armoured drive through the Ardennes to the Channel in 1940 and a panzer group in the invasion of the Soviet Union. Dismissed after the failure before Moscow in December 1941, he returned as inspector of armoured troops in 1943 and was Army Chief of Staff from July 1944 to March 1945.",
           tr: "Tankların kitle hâlinde kullanılmasının öncü savunucularındandı; 1940’ta Ardenler’den Manş’a uzanan zırhlı atılımı, 1941’de de Sovyetler Birliği’nin işgalinde bir panzer grubunu yönetti. Aralık 1941’de Moskova önündeki başarısızlığın ardından görevden alındı; 1943’te zırhlı birlikler müfettişi olarak geri döndü ve Temmuz 1944’ten Mart 1945’e kadar Kara Kuvvetleri Genelkurmay Başkanlığı yaptı." } },

    { n: "Karl Dönitz", life: "1891–1980", side: "axis",
      role: { en: "German grand admiral; Hitler’s successor", tr: "Alman büyükamirali; Hitler’in halefi" },
      x: { en: "He commanded the U-boat war in the Atlantic and, from January 1943, the whole German navy. Named by Hitler as his successor, he headed the short-lived government that surrendered in May 1945; at Nuremberg he was sentenced to ten years in prison.",
           tr: "Atlas Okyanusu’ndaki denizaltı savaşını, Ocak 1943’ten itibaren de bütün Alman donanmasını yönetti. Hitler onu halefi olarak atadı; Mayıs 1945’te teslim olan kısa ömürlü hükümetin başındaydı ve Nürnberg’de on yıl hapis cezasına çarptırıldı." } },

    { n: "Isoroku Yamamoto", life: "1884–1943", side: "axis",
      role: { en: "Japanese admiral; commander of the Combined Fleet", tr: "Japon amirali; Birleşik Filo komutanı" },
      x: { en: "He had studied in the United States and doubted that Japan could win a long war against it, yet he planned the attack on Pearl Harbor. After the defeat at Midway he was killed on 18 April 1943, when American fighters, alerted by decoded messages, shot down his aircraft over Bougainville.",
           tr: "ABD’de öğrenim görmüştü ve Japonya’nın bu ülkeye karşı uzun bir savaşı kazanabileceğinden kuşkuluydu; yine de Pearl Harbor saldırısını planladı. Midway yenilgisinden sonra, 18 Nisan 1943’te, çözülen şifreli mesajlarla uyarılan Amerikan avcı uçakları Bougainville üzerinde uçağını düşürünce öldü." } },

    /* ---- From Axis states: resisters and a rescuer ---- */
    { n: "Claus von Stauffenberg", life: "1907–1944", side: "axis",
      role: { en: "German officer; leader of the 20 July 1944 plot", tr: "Alman subayı; 20 Temmuz 1944 suikast girişiminin lideri" },
      x: { en: "Badly wounded in North Africa in 1943, the colonel became the driving force of the military conspiracy against Hitler. On 20 July 1944 he planted a bomb at Hitler’s headquarters in East Prussia; Hitler survived, and Stauffenberg was shot in Berlin that night.",
           tr: "1943’te Kuzey Afrika’da ağır yaralanan bu albay, Hitler’e karşı askerî komplonun itici gücü oldu. 20 Temmuz 1944’te Doğu Prusya’daki Hitler karargâhına bir bomba bıraktı; Hitler kurtuldu, Stauffenberg ise o gece Berlin’de kurşuna dizildi." } },

    { n: "Sophie Scholl", life: "1921–1943", side: "axis",
      role: { en: "Student; member of the White Rose resistance group", tr: "Üniversite öğrencisi; Beyaz Gül direniş grubunun üyesi" },
      x: { en: "A student in Munich, she joined her brother Hans in the White Rose group, which spread leaflets condemning the Nazi regime and its crimes, including the murder of Jews. Caught at the university on 18 February 1943, she was sentenced to death by the People’s Court and executed on 22 February 1943, aged 21.",
           tr: "Münih’te üniversite öğrencisiydi; ağabeyi Hans’la birlikte, Nazi rejimini ve Yahudilerin katledilmesi dâhil suçlarını kınayan bildiriler dağıtan Beyaz Gül grubunda yer aldı. 18 Şubat 1943’te üniversitede yakalandı, Halk Mahkemesi’nce ölüm cezasına çarptırıldı ve 22 Şubat 1943’te, 21 yaşında idam edildi." } },

    { n: "Chiune Sugihara", life: "1900–1986", side: "axis",
      role: { en: "Japanese vice-consul in Kaunas; rescuer", tr: "Japonya’nın Kaunas konsolos yardımcısı; kurtarıcı" },
      x: { en: "In the summer of 1940, in Soviet-occupied Lithuania, he issued more than 2,000 transit visas through Japan to refugees, most of them Polish Jews, going beyond what his instructions allowed. Many visas covered whole families and helped several thousand people escape; Yad Vashem recognised him as Righteous Among the Nations in 1984.",
           tr: "1940 yazında Sovyet işgalindeki Litvanya’da, çoğu Polonyalı Yahudi olan mültecilere, aldığı talimatların izin verdiğinin ötesine geçerek Japonya üzerinden 2.000’i aşkın transit vize verdi. Birçoğu bütün bir aileyi kapsayan bu vizeler binlerce kişinin kaçmasını sağladı; Yad Vaşem 1984’te ona “Uluslar Arasında Dürüst İnsan” unvanını verdi." } },

    /* ---- Türkiye ---- */
    { n: "İsmet İnönü", life: "1884–1973", side: "tr",
      role: { en: "President of Türkiye (1938–1950), the “National Chief”", tr: "Türkiye Cumhurbaşkanı (1938–1950), “Millî Şef”" },
      x: { en: "Atatürk’s successor, he kept Türkiye out of the war through years of pressure from both sides, meeting Churchill near Adana in January 1943 and Roosevelt and Churchill in Cairo in December 1943. Türkiye broke off relations with Germany in August 1944 and declared war on Germany and Japan in February 1945, in time to become a founding member of the United Nations.",
           tr: "Atatürk’ün ardılıydı; iki taraftan yıllarca gelen baskılara karşın Türkiye’yi savaşın dışında tuttu, Ocak 1943’te Adana yakınlarında Churchill’le, Aralık 1943’te Kahire’de Roosevelt ve Churchill’le görüştü. Türkiye Ağustos 1944’te Almanya’yla ilişkilerini kesti, Şubat 1945’te Almanya ve Japonya’ya savaş ilan ederek Birleşmiş Milletler’in kurucu üyeleri arasına katıldı." } },

    { n: "Refik Saydam", life: "1881–1942", side: "tr",
      role: { en: "Prime Minister of Türkiye (1939–1942)", tr: "Türkiye Başbakanı (1939–1942)" },
      x: { en: "A doctor who, as long-serving health minister, built up Türkiye’s public health service, he became Prime Minister in January 1939. His government ran a country kept on a war footing, with the National Protection Law of 1940, price controls and bread rationing; he died in office in July 1942.",
           tr: "Uzun yıllar sağlık bakanlığı yaparak Türkiye’nin halk sağlığı örgütünü kuran bir hekimdi; Ocak 1939’da başbakan oldu. Hükümeti, 1940 tarihli Millî Korunma Kanunu, fiyat denetimleri ve ekmek karnesiyle savaşa hazır tutulan bir ülkeyi yönetti; Temmuz 1942’de görevdeyken öldü." } },

    { n: "Şükrü Saracoğlu", life: "1887–1953", side: "tr",
      role: { en: "Foreign Minister (1938–1942) and Prime Minister (1942–1946)", tr: "Dışişleri Bakanı (1938–1942) ve Başbakan (1942–1946)" },
      x: { en: "As Foreign Minister he signed the October 1939 treaty of mutual assistance with Britain and France after fruitless talks in Moscow. As Prime Minister from July 1942 he introduced the Capital Tax, which fell hardest on non-Muslim citizens, and steered Türkiye’s cautious turn towards the Allies.",
           tr: "Dışişleri bakanı olarak Moskova’daki sonuçsuz görüşmelerin ardından Ekim 1939’da İngiltere ve Fransa’yla karşılıklı yardım antlaşmasını imzaladı. Temmuz 1942’den itibaren başbakan olarak en ağır yükü gayrimüslim yurttaşlara bindiren Varlık Vergisi’ni çıkardı ve Türkiye’nin Müttefiklere temkinli yönelişini yönetti." } },

    { n: "Numan Menemencioğlu", life: "1893–1958", side: "tr",
      role: { en: "Foreign Minister of Türkiye (1942–1944)", tr: "Dışişleri Bakanı (1942–1944)" },
      x: { en: "A career diplomat, he was the chief architect of Türkiye’s wartime neutrality, first as secretary-general of the Foreign Ministry and from August 1942 as Foreign Minister. He resigned in June 1944 after Britain protested that German naval vessels disguised as merchant ships had been let through the Straits.",
           tr: "Kariyer diplomatıydı; önce Dışişleri Bakanlığı genel sekreteri, Ağustos 1942’den itibaren de dışişleri bakanı olarak Türkiye’nin savaş dönemi tarafsızlığının baş mimarı oldu. Ticaret gemisi kılığındaki Alman savaş gemilerinin Boğazlar’dan geçirildiği gerekçesiyle İngiltere’nin tepki göstermesi üzerine Haziran 1944’te istifa etti." } },

    { n: "Fevzi Çakmak", life: "1876–1950", side: "tr",
      role: { en: "Marshal; Chief of the General Staff (1921–1944)", tr: "Mareşal; Genelkurmay Başkanı (1921–1944)" },
      x: { en: "A leading commander of the War of Independence, he headed the armed forces for more than two decades and kept a large army mobilised for a war that Türkiye hoped to avoid. He retired in January 1944 and later entered politics in opposition.",
           tr: "Kurtuluş Savaşı’nın önde gelen komutanlarındandı; yirmi yılı aşkın süre silahlı kuvvetlerin başında kaldı ve Türkiye’nin girmemeyi umduğu bir savaş için büyük bir orduyu seferber hâlde tuttu. Ocak 1944’te emekliye ayrıldı, daha sonra muhalefet saflarında siyasete atıldı." } },

    { n: "Selahattin Ülkümen", life: "1914–2003", side: "tr",
      role: { en: "Turkish consul-general on Rhodes; rescuer", tr: "Türkiye’nin Rodos başkonsolosu; kurtarıcı" },
      x: { en: "In late July 1944, as the Germans deported the Jews of Rhodes to Auschwitz, he insisted that Turkish citizens and their spouses and relatives were under Türkiye’s protection, and he saved about 50 people, only 13 of whom actually held Turkish citizenship. Yad Vashem recognised him as Righteous Among the Nations in 1989.",
           tr: "Temmuz 1944’ün sonunda Almanlar Rodos Yahudilerini Auschwitz’e sürerken, Türk vatandaşlarının ve onların eşleriyle yakınlarının Türkiye’nin koruması altında olduğunda ısrar etti; aslında yalnızca 13’ü Türk vatandaşı olan yaklaşık 50 kişiyi kurtardı. Yad Vaşem 1989’da ona “Uluslar Arasında Dürüst İnsan” unvanını verdi." } },

    { n: "Behiç Erkin", life: "1876–1961", side: "tr",
      role: { en: "Turkish ambassador to France (1939–1943)", tr: "Türkiye’nin Fransa büyükelçisi (1939–1943)" },
      x: { en: "Ambassador in Paris and then in Vichy from August 1939 to August 1943, he is credited with helping to shield Jews of Turkish origin from deportation by confirming their Turkish nationality. Historians stress, however, that Ankara restricted such help; only a few hundred Jews were brought back to Türkiye from France, and many others were deported.",
           tr: "Ağustos 1939’dan Ağustos 1943’e kadar önce Paris’te, sonra Vichy’de büyükelçilik yaptı; Türk vatandaşlıklarını belgeleyerek Türkiye kökenli Yahudileri sürgünden korumaya yardım ettiği kabul edilir. Ne var ki tarihçiler Ankara’nın bu yardımı kısıtladığını vurgular; Fransa’dan Türkiye’ye yalnızca birkaç yüz Yahudi getirildi, pek çoğu ise sürgün edildi." } }
  ];
})();
