/* WW2 Chronicle — 1940 (January–December).
   Owner: AGENT-DATA-A. Schema: SPEC.md › Years & months. ES5, IIFE, no dependencies.
   Contested figures are given as scholarly ranges; quotations are attested wording only. */
(function () {
  var W = window.WW2 = window.WW2 || {};
  W.years = W.years || [];

  W.years.push({
    y: 1940,
    title: { en: "The West Falls, Britain Stands", tr: "Batı Düşüyor, İngiltere Direniyor" },
    intro: {
      en: "In the spring Germany overran Denmark, Norway, the Low Countries and France in a matter of weeks, and Italy joined the war to share the spoils. Britain, led by Churchill, refused to make peace, won the air battle over its own skies and endured the Blitz, while Stalin swallowed the Baltic states and Hitler secretly turned his eyes east. In occupied Poland the ghettos were sealed, and Auschwitz received its first prisoners.",
      tr: "İlkbaharda Almanya birkaç hafta içinde Danimarka’yı, Norveç’i, Aşağı Ülkeler’i ve Fransa’yı çiğnedi; İtalya da ganimetten pay almak için savaşa katıldı. Churchill önderliğindeki İngiltere barışa yanaşmadı, kendi göklerindeki hava savaşını kazandı ve Blitz’e göğüs gerdi; bu arada Stalin Baltık devletlerini yuttu, Hitler ise gizlice gözünü doğuya dikti. İşgal altındaki Polonya’da gettolar dış dünyaya kapatıldı, Auschwitz ilk tutsaklarını aldı."
    },
    months: [
      {
        m: 1,
        title: { en: "The Coldest Winter", tr: "En Soğuk Kış" },
        intro: {
          en: "Europe shivered through one of the harshest winters in living memory. In Finland the Red Army suffered its worst humiliation, while in Belgium a stray aircraft nearly gave away Hitler’s plans for the West.",
          tr: "Avrupa, hafızalardaki en sert kışlardan birinde titriyordu. Finlandiya’da Kızıl Ordu en ağır aşağılanmasını yaşarken Belçika’ya zorunlu iniş yapan bir uçak Hitler’in Batı planlarını neredeyse ele veriyordu."
        },
        events: [
          {
            d: "1–8",
            tags: ["east"],
            h: { en: "The Raate road: a Soviet division destroyed", tr: "Raate yolu: Bir Sovyet tümeninin sonu" },
            x: {
              en: "The Soviet 44th Division, a Ukrainian formation trained for the open steppe rather than the forest, had advanced along the narrow Raate road towards Suomussalmi, only to be halted, sliced into mottis and frozen in place. In the first week of January Colonel Siilasvuo’s men destroyed it piece by piece, capturing dozens of tanks and guns, hundreds of vehicles and more than a thousand horses; for kilometres the road was lined with frozen bodies. Estimates of Soviet dead in the Suomussalmi–Raate battles range from about 13,000 to more than 20,000, against fewer than 1,000 Finns, and the 44th’s commander, Alexei Vinogradov, who had escaped the trap, was court-martialled and shot in front of his men.",
              tr: "Ormana değil açık bozkıra göre eğitilmiş bir Ukrayna birliği olan Sovyet 44. Tümeni, dar Raate yolu boyunca Suomussalmi’ye doğru ilerlemiş, ama durdurulup mottilere bölünmüş ve olduğu yerde donup kalmıştı. Ocak’ın ilk haftasında Albay Siilasvuo’nun askerleri tümeni parça parça yok ederek düzinelerce tank ve top, yüzlerce araç ve binden fazla at ele geçirdi; yol kilometrelerce donmuş cesetlerle doluydu. Suomussalmi–Raate muharebelerindeki Sovyet ölülerine ilişkin tahminler 13.000 dolayından 20.000’in üzerine kadar uzanırken Finlerin kaybı 1.000’i bulmadı. Kapandan kaçmayı başaran 44. Tümen komutanı Aleksey Vinogradov ise askerî mahkemede yargılanıp askerlerinin önünde kurşuna dizildi."
            }
          },
          {
            d: "8",
            tags: ["home"],
            h: { en: "Rationing begins in Britain", tr: "İngiltere’de karne dönemi başlıyor" },
            x: {
              en: "Every man, woman and child had been issued a ration book, and from 8 January bacon, ham, butter and sugar were rationed — at first 4 ounces of bacon or ham, 4 ounces of butter and 12 ounces of sugar per person a week. Meat followed in March, rationed by price rather than weight, and tea, margarine and cooking fat in July. Designed to share scarce imported food fairly while U-boats attacked the shipping lanes, rationing became the defining experience of the British home front — and by the end of the war many of the poorest families were eating better than before it.",
              tr: "Kadın, erkek, çocuk herkese bir karne defteri verilmişti; 8 Ocak’tan itibaren domuz pastırması, jambon, tereyağı ve şeker karneye bağlandı: başlangıçta kişi başına haftada 4 ons (113 gram kadar) pastırma ya da jambon, 4 ons tereyağı ve 12 ons (340 gram kadar) şeker. Et Mart’ta, ağırlığa göre değil fiyata göre karneye girdi; çay, margarin ve yemeklik yağ da Temmuz’da onu izledi. Denizaltılar deniz yollarına saldırırken kıt ithal gıdaları adil biçimde paylaştırmak için tasarlanan karne sistemi, İngiliz cephe gerisinin en belirleyici deneyimi oldu; savaşın sonunda en yoksul ailelerin pek çoğu savaştan öncekinden daha iyi besleniyordu."
            }
          },
          {
            d: "10",
            tags: ["west", "dip"],
            h: { en: "The Mechelen incident: Hitler’s plans fall into Belgian hands", tr: "Mechelen olayı: Hitler’in planları Belçikalıların eline geçiyor" },
            x: {
              en: "A German liaison aircraft that had lost its way in fog made a forced landing near Mechelen-aan-de-Maas in neutral Belgium. Its passenger, Major Hellmuth Reinberger, a paratroop staff officer, was carrying parts of the operational plan for the invasion of the Low Countries, and his attempts to burn them were foiled by Belgian soldiers. Brussels and Paris were alarmed, Belgian and Dutch forces went on alert, and Hitler — whose offensive had already been postponed many times — now put it off until the spring. The affair strengthened the case for a bolder alternative urged by General Erich von Manstein: a main thrust through the Ardennes.",
              tr: "Siste yolunu kaybeden bir Alman irtibat uçağı tarafsız Belçika’da, Mechelen-aan-de-Maas yakınlarında zorunlu iniş yaptı. Uçaktaki yolcu, paraşüt birliklerinden kurmay subay Binbaşı Hellmuth Reinberger, Aşağı Ülkeler’in işgaline ilişkin harekât planının bazı bölümlerini taşıyordu; belgeleri yakma girişimleri Belçikalı askerlerce engellendi. Brüksel ve Paris’te alarm zilleri çaldı, Belçika ve Hollanda birlikleri teyakkuza geçti; defalarca ertelenmiş olan taarruzu Hitler bu kez ilkbahara bıraktı. Olay, General Erich von Manstein’ın savunduğu daha cüretkâr bir alternatifin, yani ana darbenin Ardenler’den indirilmesi fikrinin elini güçlendirdi."
            }
          },
          {
            d: "18",
            tags: ["tr", "home"],
            h: { en: "Türkiye’s National Protection Law", tr: "Millî Korunma Kanunu kabul ediliyor" },
            x: {
              en: "Though not at war, Türkiye had put a large army under arms and was feeling the strain as imports dried up and prices climbed. On 18 January the Grand National Assembly passed the National Protection Law (Millî Korunma Kanunu), giving the government sweeping emergency powers: it could fix prices, requisition goods and factories, direct production, ration essentials and oblige citizens to work. Applied heavily throughout the war and long after it, the law made the state master of the economy — and it became bound up in popular memory with the black markets, queues and shortages of the years that followed.",
              tr: "Savaşta olmasa da büyük bir orduyu silah altında tutan Türkiye, ithalat kesilip fiyatlar tırmandıkça bunun yükünü hissediyordu. 18 Ocak’ta Türkiye Büyük Millet Meclisi hükümete olağanüstü geniş yetkiler tanıyan Millî Korunma Kanunu’nu kabul etti: hükümet artık fiyatları belirleyebilecek, mallara ve fabrikalara el koyabilecek, üretimi yönlendirebilecek, temel ihtiyaç maddelerini karneye bağlayabilecek ve vatandaşlara çalışma yükümlülüğü getirebilecekti. Savaş boyunca ve sonrasında uzun süre yoğun biçimde uygulanan kanun devleti ekonominin tek hâkimi yaptı; halkın hafızasında da izleyen yılların karaborsası, kuyrukları ve kıtlığıyla özdeşleşti."
            }
          },
          {
            d: "20",
            tags: ["dip"],
            h: { en: "Churchill’s warning to the neutrals", tr: "Churchill’den tarafsızlara uyarı" },
            x: {
              en: "In a broadcast on 20 January the First Lord of the Admiralty mocked the neutral states that hoped to stay out of the war by keeping on good terms with Germany: “Each one hopes that if he feeds the crocodile enough, the crocodile will eat him last.” Belgium, the Netherlands and the Scandinavian countries were indignant at being lectured, yet within months most of them would indeed be devoured. The speech also reflected Churchill’s growing interest in Norway, whose coastal waters carried Swedish iron ore to Germany.",
              tr: "Deniz Bakanı Churchill 20 Ocak’taki radyo konuşmasında, Almanya ile arayı iyi tutarak savaşın dışında kalmayı umut eden tarafsız devletlerle alay etti: “Her biri, timsahı yeterince beslerse timsahın kendisini en son yiyeceğini umuyor.” Belçika, Hollanda ve İskandinav ülkeleri kendilerine ders verilmesine içerledi; ama birkaç ay içinde çoğu gerçekten yutulacaktı. Konuşma, Churchill’in, kıyı suları İsveç demir cevherini Almanya’ya taşıyan Norveç’e giderek artan ilgisini de yansıtıyordu."
            }
          },
          {
            d: "26",
            tags: ["pac", "dip"],
            h: { en: "America’s trade treaty with Japan expires", tr: "ABD’nin Japonya ile ticaret antlaşması sona eriyor" },
            x: {
              en: "The 1911 US–Japanese Treaty of Commerce and Navigation, which Washington had denounced six months earlier in protest at Japan’s war in China, expired on 26 January. American firms could still sell oil, scrap iron and machine tools to Japan for the time being, but the legal barrier to an embargo was gone, and Tokyo — which bought most of its oil from the United States — knew that its lifeline could be cut at any moment. The search for secure supplies of oil and raw materials would increasingly drive Japanese strategy southwards, towards the colonies of the European powers.",
              tr: "Washington’un altı ay önce Japonya’nın Çin’deki savaşını protesto etmek için feshini bildirdiği 1911 tarihli ABD-Japonya Ticaret ve Seyrüsefer Antlaşması 26 Ocak’ta sona erdi. Amerikan şirketleri Japonya’ya petrol, hurda demir ve tezgâh satmayı şimdilik sürdürebiliyordu; ama ambargonun önündeki hukuki engel kalkmıştı ve petrolünün büyük bölümünü ABD’den alan Tokyo can damarının her an kesilebileceğini biliyordu. Petrol ve hammaddeyi güvenceye alma arayışı, Japon stratejisini giderek güneye, Avrupalı devletlerin sömürgelerine doğru itecekti."
            }
          },
          {
            d: "1–31",
            tags: ["hol"],
            h: { en: "The machinery of murder takes shape: Brandenburg and Oświęcim", tr: "Ölüm makinesi şekilleniyor: Brandenburg ve Oświęcim" },
            x: {
              en: "Early in January, in a former prison in Brandenburg an der Havel, officials of the “euthanasia” programme watched a trial gassing: some 18–20 disabled men were shut in a room disguised as a shower and killed with carbon monoxide from steel cylinders, and the method was adopted for the programme’s killing centres. The fake showers, the burning of bodies and the lying letters of condolence sent to families were all first tried here — and several of the men involved would later run the death camps of Bełżec, Sobibór and Treblinka. That same winter, SS officials in Breslau, looking for somewhere to hold the Polish prisoners overflowing Upper Silesia’s jails, sent a commission to inspect a set of former Polish army barracks near a railway junction at Oświęcim — a town the Germans called Auschwitz.",
              tr: "Ocak başında, Brandenburg an der Havel’deki eski bir cezaevinde “ötanazi” programının yöneticileri bir deneme gazlamasını izledi: 18–20 kadar engelli erkek duş odası gibi gösterilen bir odaya kapatıldı ve çelik tüplerden verilen karbonmonoksitle öldürüldü; yöntem programın öldürme merkezlerinde benimsendi. Sahte duşlar, cesetlerin yakılması ve ailelere gönderilen yalan dolu başsağlığı mektupları ilk kez burada denendi; olaya karışanların birkaçı daha sonra Bełżec, Sobibór ve Treblinka ölüm kamplarını yönetecekti. Aynı kış, Yukarı Silezya’nın taşan cezaevlerindeki Polonyalı tutsakları barındıracak bir yer arayan Breslau’daki SS yetkilileri, Almanların Auschwitz dediği Oświęcim kasabasında, bir demiryolu kavşağının yakınındaki eski Polonya ordusu kışlalarını incelemek üzere bir heyet gönderdi."
            }
          }
        ]
      },
      {
        m: 2,
        title: { en: "The Mannerheim Line Breaks", tr: "Mannerheim Hattı Yarılıyor" },
        intro: {
          en: "Reorganised and reinforced, the Red Army smashed through the Finnish defences, and a British destroyer boarded a German ship in Norwegian waters. In the occupied East, both dictatorships began deporting whole communities.",
          tr: "Yeniden düzenlenip takviye edilen Kızıl Ordu Fin savunmasını yardı, bir İngiliz muhribi de Norveç sularında bir Alman gemisine çıkarma yaptı. İşgal altındaki Doğu’da iki diktatörlük de bütün toplulukları sürmeye başladı."
        },
        events: [
          {
            d: "1–15",
            tags: ["east"],
            h: { en: "The Red Army breaks the Mannerheim Line", tr: "Kızıl Ordu Mannerheim Hattı’nı yarıyor" },
            x: {
              en: "Under its new commander, Semyon Timoshenko, the Soviet Northwestern Front had spent January retraining for assaults on fortifications and massing guns, tanks and fresh divisions. On 1 February it opened a general offensive on the Karelian Isthmus, pounding the Finnish bunkers with hundreds of thousands of shells in heavy, methodical bombardments. On 11 February tanks, infantry and sappers broke through at Lähde near Summa, and on the 15th Mannerheim ordered a retreat to the intermediate line; the exhausted Finnish army, short of shells and without reserves, was beginning to crack.",
              tr: "Yeni komutanı Semyon Timoşenko’nun yönetimindeki Sovyet Kuzeybatı Cephesi, Ocak ayını tahkimatlara saldırı eğitimi yaparak ve top, tank ve taze tümen yığarak geçirmişti. 1 Şubat’ta Karelya Kıstağı’nda genel taarruza geçti ve Fin sığınaklarını ağır, yöntemli bombardımanlarla yüz binlerce mermi yağdırarak dövdü. 11 Şubat’ta tanklar, piyade ve istihkâmcılar Summa yakınlarındaki Lähde’de hattı yardı; 15 Şubat’ta Mannerheim ara hatta çekilme emri verdi. Mermisi azalmış, yedeği kalmamış bitkin Fin ordusu çatırdamaya başlamıştı."
            }
          },
          {
            d: "5",
            tags: ["dip", "west"],
            h: { en: "The Allies plan an expedition to Scandinavia", tr: "Müttefikler İskandinavya’ya sefer planlıyor" },
            x: {
              en: "Meeting in Paris on 5 February, the Anglo-French Supreme War Council agreed to send an expeditionary force to Finland’s aid by way of the Norwegian port of Narvik and the railway across northern Sweden. The real prize was the iron-ore field at Gällivare and Kiruna, which supplied a large share of Germany’s ore: helping Finland was also a way of seizing it. Norway and Sweden, desperate to preserve their neutrality, refused transit, and the plan was still being argued over when Finland made peace.",
              tr: "5 Şubat’ta Paris’te toplanan İngiliz-Fransız Yüksek Savaş Konseyi, Finlandiya’ya yardım için Norveç’in Narvik limanı ve kuzey İsveç’i boydan boya geçen demiryolu üzerinden bir sefer kuvveti göndermeyi kararlaştırdı. Asıl ödül, Almanya’nın demir cevherinin büyük bir bölümünü karşılayan Gällivare ve Kiruna madenleriydi: Finlandiya’ya yardım aynı zamanda bu madenleri ele geçirmenin bir yoluydu. Tarafsızlıklarını korumak için çırpınan Norveç ve İsveç geçiş iznini reddetti; Finlandiya barış imzaladığında plan hâlâ tartışılıyordu."
            }
          },
          {
            d: "8–13",
            tags: ["hol"],
            h: { en: "Łódź: a ghetto is ordered; Jews deported from Stettin", tr: "Łódź’da getto emri; Stettin’den Yahudi sürgünü" },
            x: {
              en: "On 8 February the German police president of Łódź — renamed Litzmannstadt and annexed to the Reich — ordered the city’s Jews into a run-down quarter in the north around the Bałuty district; over the following weeks they were driven in by force, and on 30 April the ghetto would be sealed with some 160,000 people inside. In the night of 12–13 February about 1,000 Jews from Stettin in Pomerania were rounded up and deported to the Lublin district; made to march through deep snow in bitter frost, some died on the way and many more in the months that followed. It was the first deportation of Jews from pre-war Germany into occupied Poland; it drew attention abroad, and in March Göring ordered such uncoordinated transports stopped.",
              tr: "8 Şubat’ta, Litzmannstadt adı verilerek Reich’a katılan Łódź’un Alman emniyet müdürü, şehrin Yahudilerinin kuzeydeki yoksul Bałuty semti çevresine taşınmasını emretti; izleyen haftalarda Yahudiler zor kullanılarak buraya sürüldü ve getto 30 Nisan’da, içinde 160.000 kadar insanla birlikte dış dünyaya kapatılacaktı. 12’yi 13 Şubat’a bağlayan gece Pomeranya’daki Stettin’de yaklaşık 1.000 Yahudi toplanıp Lublin bölgesine sürüldü; dondurucu ayazda derin karda yürütülenlerin bir kısmı yolda, çok daha fazlası izleyen aylarda öldü. Savaş öncesi Almanya’dan işgal altındaki Polonya’ya yapılan ilk Yahudi sürgünüydü bu; yurt dışında dikkat çekti ve Mart’ta Göring bu tür plansız sevkiyatların durdurulmasını emretti."
            }
          },
          {
            d: "10",
            tags: ["east", "home"],
            h: { en: "Soviet mass deportations from eastern Poland", tr: "Doğu Polonya’dan Sovyet toplu sürgünü" },
            x: {
              en: "Before dawn on 10 February, in bitter frost, NKVD squads surrounded villages and towns across Soviet-occupied eastern Poland and gave families an hour or two to pack. Some 140,000 people — mainly the families of military settlers (osadnicy), foresters and local officials, Poles above all but also Ukrainians and Belarusians — were loaded into freight wagons and sent to labour settlements in northern Russia and Siberia; many children and old people died on the journey or in the first winter. It was the first of four great deportations from the region in 1940–1941, which together uprooted several hundred thousand people.",
              tr: "10 Şubat şafağından önce, dondurucu ayazda, NKVD ekipleri Sovyet işgalindeki doğu Polonya’nın dört bir yanında köyleri ve kasabaları kuşattı ve ailelere eşyalarını toplamaları için bir iki saat verdi. Çoğu askerî yerleşimcilerin (osadnicy), ormancıların ve yerel memurların aileleri olan yaklaşık 140.000 kişi —başta Polonyalılar olmak üzere Ukraynalılar ve Belaruslar da— yük vagonlarına doldurularak kuzey Rusya’daki ve Sibirya’daki çalışma yerleşimlerine gönderildi; pek çok çocuk ve yaşlı yolda ya da ilk kışta öldü. Bu, bölgeden 1940–1941’de gerçekleştirilen dört büyük sürgünün ilkiydi; toplamda birkaç yüz bin insan yerinden yurdundan edildi."
            }
          },
          {
            d: "16",
            tags: ["sea", "dip"],
            h: { en: "The Altmark incident", tr: "Altmark olayı" },
            x: {
              en: "The German supply ship Altmark, carrying 299 British merchant seamen captured by the Graf Spee, was heading home through Norway’s neutral waters when British destroyers cornered her in Jøssingfjord; Norwegian escorts had searched her only superficially and found nothing. On Churchill’s orders, Captain Philip Vian laid HMS Cossack alongside that night, and a boarding party freed the prisoners — reportedly with the shout “The Navy’s here!” — killing several German sailors. Norway protested at the breach of its neutrality, but Hitler drew his own conclusion: convinced that Britain would not respect it either, he ordered the invasion plans for Norway to be speeded up.",
              tr: "Graf Spee’nin esir aldığı 299 İngiliz ticaret gemisi denizcisini taşıyan Alman ikmal gemisi Altmark, Norveç’in tarafsız sularından yurda dönerken İngiliz muhripleri tarafından Jøssingfjord’da sıkıştırıldı; Norveçli refakat gemileri onu yalnızca üstünkörü aramış ve hiçbir şey bulamamıştı. Churchill’in emriyle Kaptan Philip Vian o gece HMS Cossack’ı Altmark’ın bordasına yanaştırdı ve bir çıkarma timi esirleri kurtardı —anlatılanlara göre “Donanma burada!” diye bağırarak—; çatışmada birkaç Alman denizci öldü. Norveç tarafsızlığının çiğnenmesini protesto etti; Hitler ise kendi sonucunu çıkardı: İngiltere’nin de Norveç’in tarafsızlığına saygı göstermeyeceğine inanarak Norveç’in işgal planlarının hızlandırılmasını emretti."
            }
          },
          {
            d: "17–24",
            tags: ["west"],
            h: { en: "Hitler adopts the Manstein plan", tr: "Hitler Manstein planını benimsiyor" },
            x: {
              en: "General Erich von Manstein had argued for months that the original plan — a frontal push through central Belgium — would simply run head-on into the Allies. At a lunch for newly promoted corps commanders on 17 February he outlined his alternative to Hitler: send the mass of the panzers through the wooded Ardennes, cross the Meuse at Sedan and drive to the Channel, trapping the Allied armies that would advance into Belgium. Hitler, who had been thinking along similar lines, embraced the idea, and a new deployment directive of 24 February shifted the main effort south — the “sickle cut” that would decide the campaign of 1940.",
              tr: "General Erich von Manstein aylardır, Belçika’nın ortasından cepheden ilerlemeyi öngören ilk planın Müttefiklerle kafa kafaya çarpışmaktan öteye gitmeyeceğini savunuyordu. 17 Şubat’ta yeni terfi eden kolordu komutanları onuruna verilen bir öğle yemeğinde alternatifini Hitler’e anlattı: panzerlerin büyük kısmı ormanlık Ardenler’den geçecek, Sedan’da Meuse (Maas) ırmağını aşacak ve Manş Denizi’ne dayanarak Belçika’ya ilerleyecek Müttefik ordularını kapana kıstıracaktı. Benzer şeyler düşünmekte olan Hitler fikri benimsedi; 24 Şubat tarihli yeni yığınak direktifi ağırlık merkezini güneye kaydırdı: 1940 seferini belirleyecek “orak darbesi” doğmuştu."
            }
          },
          {
            d: "21",
            tags: ["sci"],
            h: { en: "The cavity magnetron: radar’s secret weapon", tr: "Boşluklu magnetron: Radarın gizli silahı" },
            x: {
              en: "At the University of Birmingham, the physicists John Randall and Harry Boot switched on a device of their own design, the cavity magnetron, and found that it produced powerful pulses of microwaves at a wavelength of about 10 centimetres — far more power than any earlier source at such short wavelengths. It made possible compact, precise radar sets that could be fitted into night fighters, escort ships and aircraft hunting U-boats. Later that year Britain would carry a magnetron across the Atlantic to share with the United States, where an official historian later called it the most valuable cargo ever brought to American shores.",
              tr: "Birmingham Üniversitesi’nde fizikçiler John Randall ile Harry Boot kendi tasarladıkları boşluklu magnetronu çalıştırdı ve cihazın 10 santimetre dolayındaki dalga boyunda güçlü mikrodalga darbeleri ürettiğini gördü: bu kadar kısa dalga boylarında önceki bütün kaynaklardan çok daha güçlüydü. Magnetron, gece avcı uçaklarına, refakat gemilerine ve denizaltı avlayan uçaklara takılabilecek küçük ve hassas radarları mümkün kıldı. O yılın ilerleyen aylarında İngiltere bir magnetronu ABD ile paylaşmak üzere Atlantik’in öte yakasına taşıyacaktı; bir Amerikalı resmî tarihçi onu sonradan ülkesinin kıyılarına getirilmiş en değerli yük diye nitelendirdi."
            }
          }
        ]
      },
      {
        m: 3,
        title: { en: "A Hard Peace", tr: "Ağır Bir Barış" },
        intro: {
          en: "Finland bought its survival with a tenth of its land, while in Moscow Stalin approved the murder of Poland’s captive officers. Mussolini promised Hitler that Italy would enter the war, and in France a new prime minister vowed to fight harder.",
          tr: "Finlandiya varlığını topraklarının onda birini vererek satın aldı; Moskova’da ise Stalin esir Polonyalı subayların katledilmesini onayladı. Mussolini Hitler’e İtalya’nın savaşa gireceği sözünü verdi, Fransa’da da yeni bir başbakan savaşı daha sıkı yürütmeye ant içti."
        },
        events: [
          {
            d: "2–16",
            tags: ["dip"],
            h: { en: "Sumner Welles’s peace mission", tr: "Sumner Welles’in barış yoklaması" },
            x: {
              en: "Roosevelt’s Under Secretary of State, Sumner Welles, toured Rome, Berlin, Paris and London to find out whether any basis for a negotiated peace existed. Hitler received him on 2 March but offered nothing the Allies could accept, and in London and Paris Welles found governments determined not to agree to another Munich. He went home convinced that no settlement was possible and that a great German offensive was coming; only Mussolini, whom he saw twice, still seemed hesitant about joining it.",
              tr: "Roosevelt’in Dışişleri Müsteşarı Sumner Welles, müzakereyle bir barışa zemin olup olmadığını anlamak için Roma, Berlin, Paris ve Londra’yı dolaştı. Hitler onu 2 Mart’ta kabul etti ama Müttefiklerin kabul edebileceği hiçbir şey önermedi; Londra ve Paris’te ise Welles yeni bir Münih’e razı olmamaya kararlı hükümetlerle karşılaştı. Hiçbir uzlaşmanın mümkün olmadığına ve büyük bir Alman taarruzunun kapıda olduğuna ikna olarak yurduna döndü; iki kez görüştüğü Mussolini ise bu taarruza katılma konusunda hâlâ tereddütlü görünüyordu."
            }
          },
          {
            d: "5",
            tags: ["east", "dip"],
            h: { en: "Stalin signs the Katyn order", tr: "Stalin Katyn emrini imzalıyor" },
            x: {
              en: "On 5 March the Soviet Politburo approved a proposal from the NKVD chief, Lavrentiy Beria, to shoot Polish prisoners whom he described as hardened, irreconcilable enemies of Soviet power: some 14,700 officers, policemen, border guards and officials held in three special camps at Kozelsk, Starobelsk and Ostashkov, and 11,000 more prisoners in the jails of western Ukraine and Belarus. The document bears the signatures of Stalin, Voroshilov, Molotov and Mikoyan, with Kalinin and Kaganovich recorded as voting in favour. Among the condemned were reserve officers called up in 1939 — doctors, lawyers, teachers and engineers — the backbone of Poland’s educated class.",
              tr: "5 Mart’ta Sovyet Politbürosu, NKVD şefi Lavrenti Beriya’nın Sovyet iktidarının azılı ve uzlaşmaz düşmanları olarak nitelediği Polonyalı tutsakların kurşuna dizilmesine ilişkin önerisini onayladı: Kozelsk, Starobelsk ve Ostaşkov’daki üç özel kampta tutulan 14.700 kadar subay, polis, sınır muhafızı ve memur ile batı Ukrayna ve Belarus cezaevlerindeki 11.000 tutsak daha. Belgede Stalin, Voroşilov, Molotov ve Mikoyan’ın imzaları bulunuyor; Kalinin ile Kaganoviç’in de lehte oy verdiği not edilmiş. Ölüme mahkûm edilenler arasında 1939’da silah altına alınmış yedek subaylar —doktorlar, avukatlar, öğretmenler ve mühendisler—, yani Polonya aydın sınıfının bel kemiği vardı."
            }
          },
          {
            d: "12–13",
            tags: ["east", "dip"],
            h: { en: "The Moscow Peace ends the Winter War", tr: "Moskova Barışı Kış Savaşı’nı bitiriyor" },
            x: {
              en: "With its army close to breaking and Allied help uncertain, Finland signed a peace treaty in Moscow on the night of 12 March, and the guns fell silent at 11 a.m. the next day. Finland ceded about a tenth of its territory, including the Karelian Isthmus with the city of Viipuri, and leased the Hanko peninsula to the USSR for 30 years; some 420,000 Karelians — about 12 percent of the population — left their homes rather than live under Soviet rule. About 25,000–26,000 Finns had died, while Soviet dead are estimated at 127,000–168,000. Finland had kept its independence, but the Red Army’s poor performance convinced Hitler — wrongly, as it turned out — that the Soviet Union would collapse quickly if attacked.",
              tr: "Ordusu çökmenin eşiğine gelen ve Müttefik yardımından emin olamayan Finlandiya, 12 Mart gecesi Moskova’da bir barış antlaşması imzaladı; ertesi gün saat 11.00’de silahlar sustu. Finlandiya, Viipuri şehriyle birlikte Karelya Kıstağı da dahil olmak üzere topraklarının yaklaşık onda birini bıraktı ve Hanko yarımadasını 30 yıllığına SSCB’ye kiraladı; nüfusun yüzde 12’si kadar, 420.000 dolayında Karelyalı Sovyet yönetiminde yaşamaktansa evini yurdunu terk etti. Savaşta 25.000–26.000 kadar Fin hayatını kaybetmişti; Sovyet ölülerinin 127.000 ile 168.000 arasında olduğu tahmin ediliyor. Finlandiya bağımsızlığını korudu; ama Kızıl Ordu’nun zayıf performansı Hitler’i, saldırıya uğrarsa Sovyetler Birliği’nin hızla çökeceğine inandırdı — sonradan yanıldığı anlaşılacaktı."
            }
          },
          {
            d: "16–20",
            tags: ["air", "home"],
            h: { en: "The first British civilian killed by German bombs", tr: "Alman bombalarıyla ölen ilk İngiliz sivil" },
            x: {
              en: "On the evening of 16 March German bombers attacking the fleet anchorage at Scapa Flow also hit the Orkney village of Bridge of Waithe, killing 27-year-old James Isbister in his doorway — the first British civilian killed by German bombing in the war. In reprisal the RAF raided the seaplane base at Hörnum on the island of Sylt on the night of 19–20 March, its first deliberate attack on a target on German soil; the damage proved slight. Both sides were still reluctant to bomb cities — but the restraint would not last.",
              tr: "16 Mart akşamı Scapa Flow’daki donanma demirleme yerine saldıran Alman bombardıman uçakları Orkney’deki Bridge of Waithe köyünü de vurdu; kapısının önünde duran 27 yaşındaki James Isbister öldü: savaşta Alman bombardımanında hayatını kaybeden ilk İngiliz siviliydi bu. Misilleme olarak RAF, 19’u 20 Mart’a bağlayan gece Sylt adasındaki Hörnum deniz uçağı üssüne saldırdı: Alman topraklarındaki bir hedefe ilk kasıtlı saldırısıydı, ama verilen hasar önemsiz kaldı. İki taraf da şehirleri bombalamaktan hâlâ çekiniyordu; ne var ki bu çekingenlik uzun sürmeyecekti."
            }
          },
          {
            d: "18",
            tags: ["dip", "med"],
            h: { en: "Hitler and Mussolini meet at the Brenner Pass", tr: "Hitler ile Mussolini Brenner Geçidi’nde buluşuyor" },
            x: {
              en: "In Hitler’s train at the Brenner Pass on the Austro-Italian border, the two dictators met for the first time since the war began. Hitler did most of the talking; Mussolini, torn between fear of missing his share of a German victory and awareness of Italy’s unpreparedness, promised that Italy would enter the war — but at a moment of his own choosing. Britain’s blockade had just stopped German coal from reaching Italy by sea, and Germany’s promise to send it by rail instead bound Rome still more tightly to Berlin.",
              tr: "Avusturya-İtalya sınırındaki Brenner Geçidi’nde, Hitler’in özel treninde iki diktatör savaş başladığından beri ilk kez bir araya geldi. Konuşmanın çoğunu Hitler yaptı; bir yanda Alman zaferinden payını alamamaktan korkan, öte yanda İtalya’nın hazırlıksızlığını bilen Mussolini, İtalya’nın savaşa gireceğine söz verdi — ama zamanını kendisi seçecekti. İngiliz ablukası Alman kömürünün İtalya’ya deniz yoluyla ulaşmasını kısa süre önce kesmişti; Almanya’nın kömürü demiryoluyla gönderme vaadi Roma’yı Berlin’e daha da sıkı bağladı."
            }
          },
          {
            d: "20–28",
            tags: ["dip", "west"],
            h: { en: "Reynaud replaces Daladier; the Allies vow no separate peace", tr: "Reynaud, Daladier’nin yerini alıyor; Müttefikler ayrı barış yapmama sözü veriyor" },
            x: {
              en: "Blamed for doing nothing to save Finland, Édouard Daladier resigned on 20 March, and the energetic Paul Reynaud formed a government pledged to wage the war more vigorously, scraping through his first vote of confidence by the narrowest of margins. On 28 March, at the Supreme War Council in London, Britain and France agreed that neither would make a separate peace. They also approved a plan to mine Norwegian coastal waters to stop the iron-ore traffic, with troops standing by to land if Germany reacted.",
              tr: "Finlandiya’yı kurtarmak için hiçbir şey yapmamakla suçlanan Édouard Daladier 20 Mart’ta istifa etti; yerine savaşı daha kararlı yürütme sözü veren enerjik Paul Reynaud geçti ve ilk güven oylamasını kıl payı atlattı. 28 Mart’ta Londra’daki Yüksek Savaş Konseyi’nde İngiltere ve Fransa, hiçbirinin ayrı barış yapmayacağını kararlaştırdı. Demir cevheri trafiğini kesmek için Norveç kıyı sularına mayın döşenmesini ve Almanya karşılık verirse karaya çıkmak üzere birliklerin hazır bekletilmesini de onayladılar."
            }
          },
          {
            d: "30",
            tags: ["asia", "dip"],
            h: { en: "Wang Jingwei’s puppet government in Nanjing", tr: "Nankin’de Wang Jingwei’nin kukla hükümeti" },
            x: {
              en: "Wang Jingwei, once Chiang Kai-shek’s rival for the leadership of the Nationalist Party, had gone over to the Japanese at the end of 1938, convinced that China could not win. On 30 March 1940 he was installed at the head of a “Reorganised National Government” in Nanjing — the very city where Japanese troops had carried out their massacre two years before. Japan hoped the regime would draw support away from Chiang’s government in Chongqing, but it never won real legitimacy, and the Chinese came to call Wang a hanjian: a traitor to his people.",
              tr: "Bir zamanlar Milliyetçi Parti’nin liderliği için Çan Kay-şek’in rakibi olan Wang Jingwei, Çin’in savaşı kazanamayacağına inanarak 1938’in sonunda Japonların safına geçmişti. 30 Mart 1940’ta Nankin’de —Japon askerlerinin iki yıl önce katliam yaptığı şehirde— kurulan “Yeniden Düzenlenmiş Ulusal Hükümet”in başına getirildi. Japonya bu rejimin Çan’ın Chongqing’deki hükümetinden destek koparacağını umuyordu; ama rejim hiçbir zaman gerçek bir meşruiyet kazanamadı ve Çinliler Wang’ı hanjian, yani halkına ihanet eden hain diye anmaya başladı."
            }
          }
        ]
      },
      {
        m: 4,
        title: { en: "The Invasion of the North", tr: "Kuzeyin İşgali" },
        intro: {
          en: "Germany struck first in Scandinavia, seizing Denmark in a morning and Norway’s ports in a single night of daring and deception. In the forests near Smolensk and the cellars of Kalinin and Kharkiv, the NKVD began shooting Poland’s captured officers.",
          tr: "Almanya İskandinavya’da ilk darbeyi vurdu: Danimarka’yı bir sabahta, Norveç limanlarını ise cüret ve hileyle geçen tek bir gecede ele geçirdi. Smolensk yakınlarındaki ormanlarda, Kalinin ve Harkov’un bodrumlarında NKVD esir Polonyalı subayları kurşuna dizmeye başladı."
        },
        events: [
          {
            d: "3–30",
            tags: ["east"],
            h: { en: "The Katyn massacre", tr: "Katyn katliamı" },
            x: {
              en: "From 3 April the NKVD began emptying the three special camps. Prisoners from Kozelsk were taken to the Katyn forest near Smolensk and shot in the back of the head beside pits dug in advance; those from Ostashkov were killed in the cellar of the NKVD building in Kalinin (Tver) and buried at Mednoye, and those from Starobelsk were shot in Kharkiv. By the time the killings ended in May, some 22,000 Polish officers, policemen, officials and members of the intelligentsia had been murdered, and on 13 April about 60,000 of their relatives were deported to Kazakhstan. For half a century Moscow blamed the Germans; it admitted the truth only in 1990.",
              tr: "3 Nisan’dan itibaren NKVD üç özel kampı boşaltmaya başladı. Kozelsk’teki tutsaklar Smolensk yakınlarındaki Katyn ormanına götürülüp önceden kazılmış çukurların başında enselerinden vuruldu; Ostaşkov’dakiler Kalinin’deki (Tver) NKVD binasının bodrumunda öldürülüp Mednoye’ye gömüldü, Starobelsk’tekiler ise Harkov’da kurşuna dizildi. Katliamlar Mayıs’ta sona erdiğinde 22.000 kadar Polonyalı subay, polis, memur ve aydın öldürülmüştü; 13 Nisan’da yakınlarından 60.000 kadarı Kazakistan’a sürüldü. Moskova yarım yüzyıl boyunca suçu Almanlara yükledi ve gerçeği ancak 1990’da kabul etti."
            }
          },
          {
            d: "8–9",
            tags: ["west", "sea"],
            h: { en: "Operation Weserübung: Denmark and Norway invaded", tr: "Weserübung Harekâtı: Danimarka ve Norveç işgal ediliyor" },
            x: {
              en: "On 8 April British destroyers began mining Norwegian waters — and found German warships already at sea; the destroyer Glowworm, crippled by the heavy cruiser Admiral Hipper, turned and rammed her before sinking, an act that later earned her captain a posthumous Victoria Cross. At dawn on 9 April German forces struck both countries at once. Denmark was overrun within hours and capitulated after losing 16 soldiers, while in Norway troops hidden aboard warships and merchant ships, and paratroopers in one of the first airborne operations in history, seized the ports and airfields from Oslo to Narvik. The Allies, who had planned landings of their own, had been forestalled by a matter of hours.",
              tr: "8 Nisan’da İngiliz muhripleri Norveç sularına mayın döşemeye başladı ve denizde zaten yol alan Alman savaş gemileriyle karşılaştı; ağır kruvazör Admiral Hipper’ın ağır hasar verdiği muhrip Glowworm, batmadan önce dönüp ona bindirdi. Bu hareket kaptanına ölümünden sonra Victoria Haçı kazandıracaktı. 9 Nisan şafağında Alman kuvvetleri iki ülkeye birden saldırdı. Danimarka birkaç saat içinde çiğnendi ve 16 asker kaybettikten sonra teslim oldu; Norveç’te ise savaş gemilerinde ve ticaret gemilerinde saklanan askerler ile tarihin ilk hava indirme harekâtlarından birinde kullanılan paraşütçüler, Oslo’dan Narvik’e kadar limanları ve havaalanlarını ele geçirdi. Kendi çıkarmalarını planlayan Müttefikler saatlerle geride kalmıştı."
            }
          },
          {
            d: "9–10",
            tags: ["west", "sea"],
            h: { en: "The Blücher sinks — and the King says no", tr: "Blücher batıyor, Kral “hayır” diyor" },
            x: {
              en: "The new heavy cruiser Blücher, leading the force sent to seize Oslo, was stopped in the narrows of the Oslofjord by the old Oscarsborg fortress, whose commander, Colonel Birger Eriksen, opened fire on his own initiative with guns dating from the 1890s; shore-launched torpedoes finished her off, and she sank with the loss of several hundred men. The delay allowed King Haakon VII, the government, parliament and the Bank of Norway’s gold to escape northwards. That evening the Norwegian fascist Vidkun Quisling proclaimed himself prime minister over the radio — his name would become a byword for “traitor” in many languages. On 10 April the King refused the German envoy’s demand to appoint him, telling his ministers he would rather abdicate, and Norway fought on.",
              tr: "Oslo’yu ele geçirmek üzere gönderilen kuvvetin başındaki yeni ağır kruvazör Blücher, Oslofjord’un dar boğazında eski Oscarsborg kalesi tarafından durduruldu: kale komutanı Albay Birger Eriksen kendi inisiyatifiyle 1890’lardan kalma toplarla ateş açtı, kıyıdan atılan torpiller de işi bitirdi ve gemi birkaç yüz denizciyle birlikte battı. Bu gecikme sayesinde Kral VII. Haakon, hükümet, parlamento ve Norveç Merkez Bankası’nın altınları kuzeye kaçırılabildi. O akşam Norveçli faşist Vidkun Quisling radyodan kendini başbakan ilan etti; adı pek çok dilde “hain” sözcüğünün eşanlamlısı olacaktı. 10 Nisan’da Kral, Alman elçisinin Quisling’i atama talebini reddetti ve bakanlarına bunu yapmaktansa tahttan çekilmeyi yeğleyeceğini söyledi; Norveç savaşmayı sürdürdü."
            }
          },
          {
            d: "10–13",
            tags: ["sea"],
            h: { en: "The naval battles of Narvik", tr: "Narvik deniz muharebeleri" },
            x: {
              en: "Ten German destroyers had landed mountain troops at Narvik, the ice-free port of the Swedish ore trade. At dawn on 10 April, in a snowstorm, Captain Bernard Warburton-Lee led five British destroyers into the fjord and sank two German destroyers and several merchant ships; two of his own ships were lost, and he was mortally wounded and awarded a posthumous Victoria Cross. On 13 April the battleship Warspite and nine destroyers returned and destroyed the eight remaining German destroyers, while Warspite’s spotter plane sank a U-boat. The German navy had lost half of its destroyer force at Narvik.",
              tr: "On Alman muhribi, İsveç demir cevheri ticaretinin buz tutmayan limanı Narvik’e dağ birlikleri çıkarmıştı. 10 Nisan şafağında, kar fırtınası altında Kaptan Bernard Warburton-Lee beş İngiliz muhribiyle fiyorda girdi, iki Alman muhribini ve birkaç ticaret gemisini batırdı; kendi gemilerinden ikisi kaybedildi, kendisi de ölümcül biçimde yaralandı ve ölümünden sonra Victoria Haçı’yla ödüllendirildi. 13 Nisan’da zırhlı Warspite ve dokuz muhrip geri döndü ve kalan sekiz Alman muhribini yok etti; Warspite’ın keşif uçağı da bir denizaltı batırdı. Alman donanması muhrip gücünün yarısını Narvik’te yitirmişti."
            }
          },
          {
            d: "10",
            tags: ["sci"],
            h: { en: "The Frisch–Peierls memorandum and the MAUD Committee", tr: "Frisch–Peierls muhtırası ve MAUD Komitesi" },
            x: {
              en: "In March two refugee physicists in Birmingham, Otto Frisch and Rudolf Peierls — barred as “enemy aliens” from the secret radar work around them — calculated that a bomb containing about 5 kilograms of the rare isotope uranium-235 would release energy equal to several thousand tons of dynamite, and warned that Germany might build one. Their short memorandum, the first to show that an atomic bomb was practical, reached the government’s scientific advisers, and on 10 April a committee, soon known as the MAUD Committee, held its first meeting to examine it. Its report of July 1941 would help convince both the British and the American governments to build the bomb.",
              tr: "Mart ayında Birmingham’daki iki mülteci fizikçi, Otto Frisch ile Rudolf Peierls —“düşman yabancı” sayıldıkları için çevrelerindeki gizli radar çalışmalarının dışında tutuluyorlardı—, nadir izotop uranyum-235’ten 5 kilogram kadar içeren bir bombanın birkaç bin ton dinamite eşdeğer enerji açığa çıkaracağını hesapladı ve Almanya’nın böyle bir silah yapabileceği uyarısında bulundu. Atom bombasının uygulanabilir olduğunu gösteren ilk belge olan bu kısa muhtıra hükümetin bilim danışmanlarına ulaştı; 10 Nisan’da, kısa süre sonra MAUD Komitesi adını alacak bir kurul konuyu incelemek üzere ilk toplantısını yaptı. Komitenin Temmuz 1941 tarihli raporu hem İngiliz hem Amerikan hükümetlerini bombayı yapmaya ikna etmekte önemli rol oynayacaktı."
            }
          },
          {
            d: "14–30",
            tags: ["west"],
            h: { en: "The Allied landings in Norway fail", tr: "Müttefiklerin Norveç çıkarmaları başarısızlığa uğruyor" },
            x: {
              en: "British and French troops landed at Harstad near Narvik from 14 April, and at Namsos and Åndalsnes in central Norway between 14 and 18 April, to retake Trondheim in a pincer movement. Hastily assembled, short of artillery, anti-aircraft guns, skis and maps — some units had been embarked without their equipment — and bombed day and night by a Luftwaffe that held the Norwegian airfields, the forces in central Norway were routed. Between 30 April and 3 May they were evacuated from Åndalsnes and Namsos, leaving the Norwegians in the south to fight on alone; only around Narvik did the Allied campaign continue. The fiasco, in which Churchill had played a leading part, would nonetheless bring down Chamberlain.",
              tr: "İngiliz ve Fransız birlikleri 14 Nisan’dan itibaren Narvik yakınlarındaki Harstad’a, 14–18 Nisan arasında da orta Norveç’teki Namsos ve Åndalsnes’e çıkarak Trondheim’ı iki koldan kıskaca alıp geri almaya çalıştı. Aceleyle toplanmış, topçudan, uçaksavardan, kayaktan ve haritadan yoksun —bazı birlikler teçhizatları olmadan gemiye bindirilmişti— ve Norveç havaalanlarını elinde tutan Luftwaffe tarafından gece gündüz bombalanan orta Norveç’teki kuvvetler bozguna uğradı. 30 Nisan–3 Mayıs arasında Åndalsnes ve Namsos’tan tahliye edildiler; güneydeki Norveçliler yalnız kaldı, Müttefik harekâtı yalnızca Narvik çevresinde sürdü. Churchill’in de başlıca mimarları arasında olduğu bu fiyasko, yine de Chamberlain’i iktidardan edecekti."
            }
          },
          {
            d: "17",
            tags: ["tr", "home"],
            h: { en: "Türkiye founds the Village Institutes", tr: "Köy Enstitüleri kuruluyor" },
            x: {
              en: "On 17 April the Grand National Assembly passed the law establishing the Village Institutes (Köy Enstitüleri), the brainchild of Education Minister Hasan Âli Yücel and the educator İsmail Hakkı Tonguç. In a country where most people lived in villages and only a minority could read, gifted village children were trained as teachers, builders, farmers and health workers in boarding schools they largely built with their own hands, then sent back to transform their villages. Twenty-one institutes were eventually opened, and their graduates — among them the writers Fakir Baykurt and Mahmut Makal — left a deep mark on Turkish culture; accused of spreading leftist ideas, the institutes were gradually dismantled after 1946 and closed in 1954.",
              tr: "17 Nisan’da Türkiye Büyük Millet Meclisi, Millî Eğitim Bakanı Hasan Âli Yücel ile eğitimci İsmail Hakkı Tonguç’un eseri olan Köy Enstitüleri Kanunu’nu kabul etti. Halkın büyük çoğunluğunun köylerde yaşadığı ve ancak küçük bir kısmının okuma yazma bildiği ülkede, yetenekli köy çocukları büyük ölçüde kendi elleriyle inşa ettikleri yatılı okullarda öğretmen, usta, çiftçi ve sağlık görevlisi olarak yetiştirilip köylerini dönüştürmek üzere geri gönderildi. Zamanla yirmi bir enstitü açıldı; Fakir Baykurt ve Mahmut Makal gibi yazarların da aralarında bulunduğu mezunlar Türk kültüründe derin iz bıraktı. Sol düşünceleri yaymakla suçlanan enstitüler 1946’dan sonra adım adım dağıtıldı ve 1954’te kapatıldı."
            }
          },
          {
            d: "27–30",
            tags: ["hol"],
            h: { en: "Auschwitz is ordered; the Łódź ghetto is sealed", tr: "Auschwitz emri veriliyor, Łódź gettosu kapatılıyor" },
            x: {
              en: "On 27 April Heinrich Himmler ordered a new concentration camp to be set up in the former Polish army barracks at Oświęcim — Auschwitz — in annexed Upper Silesia; at first it was intended for Polish political prisoners, and the SS officer Rudolf Höss was chosen as its commandant. Three days later, on 30 April, the Łódź ghetto was closed off with barbed wire and wooden fences: some 160,000 Jews were crammed into about 4 square kilometres of the city’s poorest quarter, most of its houses without running water or sewers, and anyone who approached the fence could be shot without warning. Mordechai Chaim Rumkowski, chairman of the Jewish council, hoped that making the ghetto indispensable through work would save its people.",
              tr: "27 Nisan’da Heinrich Himmler, ilhak edilen Yukarı Silezya’da, Oświęcim’deki —Almanca adıyla Auschwitz’teki— eski Polonya ordusu kışlalarında yeni bir toplama kampı kurulmasını emretti; kamp başlangıçta Polonyalı siyasi tutsaklar için tasarlanmıştı, komutanlığına da SS subayı Rudolf Höss getirildi. Üç gün sonra, 30 Nisan’da, Łódź gettosu dikenli tellerle ve tahta çitlerle dış dünyadan kapatıldı: 160.000 kadar Yahudi, şehrin en yoksul semtinde, evlerinin çoğunda ne akarsu ne kanalizasyon bulunan 4 kilometrekare kadar bir alana tıkıldı; çite yaklaşan herkes uyarısız vurulabiliyordu. Yahudi konseyi başkanı Mordechai Chaim Rumkowski, gettoyu çalışarak vazgeçilmez kılmanın halkını kurtaracağını umuyordu."
            }
          }
        ]
      }
    ]
  });
})();
