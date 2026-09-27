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
              tr: "Graf Spee’nin esir aldığı 299 İngiliz ticaret gemisi denizcisini taşıyan Alman ikmal gemisi Altmark, Norveç’in tarafsız sularından yurda dönerken İngiliz muhripleri tarafından Jøssingfjord’da sıkıştırıldı; Norveçli refakat gemileri onu yalnızca üstünkörü aramış ve hiçbir şey bulamamıştı. Churchill’in emriyle Kaptan Philip Vian o gece HMS Cossack’ı Altmark’ın bordasına yanaştırdı ve bir çıkarma timi, anlatılanlara göre “Donanma burada!” diye bağırarak esirleri kurtardı; çatışmada birkaç Alman denizci öldü. Norveç tarafsızlığının çiğnenmesini protesto etti; Hitler ise kendi sonucunu çıkardı: İngiltere’nin de Norveç’in tarafsızlığına saygı göstermeyeceğine inanarak Norveç’in işgal planlarının hızlandırılmasını emretti."
            }
          },
          {
            d: "17–24",
            tags: ["west"],
            h: { en: "Hitler adopts the Manstein plan", tr: "Hitler Manstein planını benimsiyor" },
            x: {
              en: "General Erich von Manstein had argued for months that the original plan — a frontal push through central Belgium — would simply run head-on into the Allies. At a meeting with newly appointed corps commanders on 17 February he outlined his alternative to Hitler in person: send the mass of the panzers through the wooded Ardennes, cross the Meuse at Sedan and drive to the Channel, trapping the Allied armies that would advance into Belgium. Hitler, who had been thinking along similar lines, embraced the idea, and a new deployment directive of 24 February shifted the main effort south — the “sickle cut” that would decide the campaign of 1940.",
              tr: "General Erich von Manstein aylardır, Belçika’nın ortasından cepheden ilerlemeyi öngören ilk planın Müttefiklerle kafa kafaya çarpışmaktan öteye gitmeyeceğini savunuyordu. 17 Şubat’ta yeni atanan kolordu komutanlarının Hitler’le buluştuğu bir toplantıda alternatifini ona bizzat anlattı: panzerlerin büyük kısmı ormanlık Ardenler’den geçecek, Sedan’da Meuse (Maas) ırmağını aşacak ve Manş Denizi’ne dayanarak Belçika’ya ilerleyecek Müttefik ordularını kapana kıstıracaktı. Benzer şeyler düşünmekte olan Hitler fikri benimsedi; 24 Şubat tarihli yeni yığınak direktifi ağırlık merkezini güneye kaydırdı: 1940 seferini belirleyecek “orak darbesi” doğmuştu."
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
      },
      {
        m: 5,
        title: { en: "Blitzkrieg in the West", tr: "Batı’da Yıldırım Savaşı" },
        intro: {
          en: "On 10 May Germany attacked the Netherlands, Belgium, Luxembourg and France, and the same day Churchill became Prime Minister. Within two weeks the panzers had broken through at Sedan and reached the Channel, trapping the Allied armies in Flanders.",
          tr: "10 Mayıs’ta Almanya Hollanda, Belçika, Lüksemburg ve Fransa’ya saldırdı; aynı gün Churchill başbakan oldu. İki hafta içinde panzerler Sedan’da cepheyi yarıp Manş kıyısına ulaştı ve Müttefik ordularını Flandre’da kapana kıstırdı."
        },
        events: [
          {
            d: "10–11",
            tags: ["west", "sci"],
            h: { en: "Case Yellow: the attack in the West — and Eben-Emael", tr: "Sarı Plan: Batı’da taarruz ve Eben-Emael" },
            x: {
              en: "Before dawn on 10 May German forces invaded the Netherlands, Belgium and Luxembourg. On paper the two sides were evenly matched — some 135 German divisions faced around 150 French, British, Belgian and Dutch ones, and the French had more tanks than the Germans, many of them better armoured — but the Germans concentrated their armour and air power, and their plan was a trap: as the best French and British armies swung north-east into Belgium to meet what they took to be the main blow, seven panzer divisions crept through the wooded hills of the Ardennes towards the Meuse. Belgium’s key fortress, Eben-Emael, fell to some 80 airborne engineers who landed by glider on its roof and knocked out its gun turrets with hollow charges, a new weapon that punched through steel and concrete; its far larger garrison surrendered at midday on the 11th. In the Netherlands, paratroopers seized the bridges at Moerdijk, Dordrecht and Rotterdam to open the road into “Fortress Holland” — the first time airborne forces had been used on such a scale.",
              tr: "10 Mayıs şafağından önce Alman kuvvetleri Hollanda, Belçika ve Lüksemburg’u işgale başladı. Kâğıt üzerinde güçler dengeydi: 135 kadar Alman tümeni, Fransız, İngiliz, Belçika ve Hollanda birliklerinden oluşan 150 dolayında tümenle karşı karşıyaydı ve Fransızların, çoğu daha kalın zırhlı, Almanlardan daha fazla tankı vardı. Ama Almanlar zırhlı birliklerini ve hava gücünü belirli noktalarda yoğunlaştırmıştı ve planları bir tuzaktı: en iyi Fransız ve İngiliz orduları ana darbe sandıkları saldırıyı karşılamak için kuzeydoğuya, Belçika içlerine ilerlerken yedi panzer tümeni Ardenler’in ormanlık tepelerinden sessizce Meuse ırmağına doğru süzülüyordu. Belçika’nın kilit kalesi Eben-Emael, planörlerle çatısına inen ve çeliği, betonu delen yeni bir silahla, oyuk imlalı patlayıcılarla top kulelerini susturan 80 kadar Alman hava indirme istihkâmcısının eline geçti; kendilerinden çok daha kalabalık garnizon 11 Mayıs öğle saatlerinde teslim oldu. Hollanda’da ise paraşütçüler “Hollanda Kalesi”nin yolunu açmak için Moerdijk, Dordrecht ve Rotterdam köprülerini ele geçirdi: hava indirme kuvvetleri ilk kez bu ölçekte kullanılıyordu."
            }
          },
          {
            d: "10–20",
            tags: ["hol", "west"],
            h: { en: "The Jews of Western Europe fall within Hitler’s reach", tr: "Batı Avrupa Yahudileri Hitler’in eline düşüyor" },
            x: {
              en: "The conquest of the Low Countries and France placed hundreds of thousands more Jews within Hitler’s reach — some 140,000 in the Netherlands, 65,000–70,000 in Belgium and about 330,000 in France, many of them refugees who had already fled Germany and Austria once. In the days after the Dutch surrender, scores of Jews in Amsterdam who saw no way out took their own lives, while thousands of others joined the desperate crowds on the roads south and in the Channel ports, hoping for a ship to Britain. Far to the east, the SS was fitting out its new camp at Auschwitz, where Rudolf Höss took command in May.",
              tr: "Aşağı Ülkeler’in ve Fransa’nın fethi yüz binlerce Yahudiyi daha Hitler’in eline düşürdü: Hollanda’da 140.000 kadar, Belçika’da 65.000–70.000, Fransa’da ise 330.000 dolayında Yahudi yaşıyordu ve bunların pek çoğu Almanya’dan ve Avusturya’dan bir kez kaçmış mültecilerdi. Hollanda’nın teslim olmasını izleyen günlerde Amsterdam’da hiçbir çıkış yolu göremeyen onlarca Yahudi canına kıydı; binlercesi de güneye uzanan yollardaki ve Manş limanlarındaki çaresiz kalabalıklara karışarak İngiltere’ye gidecek bir gemi aradı. Çok uzaklarda, doğuda ise SS Auschwitz’teki yeni kampını hazırlıyordu; kampın komutanlığını Mayıs’ta Rudolf Höss devraldı."
            }
          },
          {
            d: "10–13",
            tags: ["dip", "home"],
            h: { en: "Churchill becomes Prime Minister: “blood, toil, tears and sweat”", tr: "Churchill başbakan: “Kan, emek, gözyaşı ve ter”" },
            x: {
              en: "In the Norway debate of 7–8 May, Leo Amery turned Cromwell’s words on Chamberlain — “In the name of God, go.” — and the government’s majority collapsed from over 200 to 81; Labour refused to serve under Chamberlain. On 10 May, as the German offensive began, King George VI asked Winston Churchill to form a coalition government, with Labour’s Clement Attlee in the War Cabinet. Three days later Churchill told the Commons: “I have nothing to offer but blood, toil, tears and sweat,” and declared the aim to be “victory at all costs”. Many in his own party still distrusted him, but the country, and soon the world, heard in his words a refusal to give in.",
              tr: "7–8 Mayıs’taki Norveç tartışmasında Leo Amery, Cromwell’in sözlerini Chamberlain’e yöneltti: “Tanrı aşkına, gidin.” Hükümetin çoğunluğu 200’ün üzerinden 81’e düştü, İşçi Partisi de Chamberlain’in altında görev almayı reddetti. 10 Mayıs’ta, Alman taarruzu başlarken Kral VI. George, İşçi Partili Clement Attlee’nin de Savaş Kabinesi’nde yer alacağı bir koalisyon hükümeti kurma görevini Winston Churchill’e verdi. Üç gün sonra Churchill Avam Kamarası’na “Size kan, emek, gözyaşı ve terden başka sunacak bir şeyim yok” dedi ve hedefin “ne pahasına olursa olsun zafer” olduğunu ilan etti. Kendi partisinde bile ona güvenmeyen çoktu; ama ülke, kısa süre sonra da bütün dünya, bu sözlerde teslim olmayı reddeden bir iradeyi duydu."
            }
          },
          {
            d: "13–15",
            tags: ["west", "air"],
            h: { en: "Breakthrough at Sedan", tr: "Sedan’da yarma" },
            x: {
              en: "On 13 May, after hours of relentless dive-bombing that broke the nerve of the French reservists holding the river line, General Heinz Guderian’s infantry crossed the Meuse at Sedan in rubber boats, while further north Erwin Rommel’s 7th Panzer Division forced a crossing near Dinant. The next day Allied bombers attacked the German pontoon bridges in desperation; the RAF’s Battle and Blenheim squadrons lost 40 of the 71 aircraft they sent. By the 15th the panzers were breaking out into open country, and early that morning Paul Reynaud telephoned Churchill in London: “We are beaten; we have lost the battle.”",
              tr: "13 Mayıs’ta, ırmak hattını tutan Fransız yedek askerlerinin sinirlerini bozan saatler süren aralıksız pike bombardımanlarının ardından General Heinz Guderian’ın piyadeleri lastik botlarla Sedan’da Meuse’ü geçti; daha kuzeyde Erwin Rommel’in 7. Panzer Tümeni de Dinant yakınlarında karşı kıyıya tutundu. Ertesi gün Müttefik bombardıman uçakları çaresizlik içinde Alman duba köprülerine saldırdı; RAF’ın Battle ve Blenheim filoları gönderdikleri 71 uçaktan 40’ını yitirdi. 15 Mayıs’a gelindiğinde panzerler açık araziye çıkıyordu; o sabah erkenden Paul Reynaud Londra’daki Churchill’e telefon etti: “Yenildik; muharebeyi kaybettik.”"
            }
          },
          {
            d: "14–15",
            tags: ["air", "west"],
            h: { en: "Rotterdam bombed; the Netherlands capitulate", tr: "Rotterdam bombalanıyor, Hollanda teslim oluyor" },
            x: {
              en: "Held up at the Maas bridges in Rotterdam, the Germans demanded the city’s surrender under threat of destruction. While negotiations were still under way on the afternoon of 14 May, 57 He 111 bombers — the recall signal had reached only part of the force — dropped nearly 100 tons of bombs on the old city centre; the fires that followed destroyed some 25,000 homes, killed about 800–900 people and left around 80,000 homeless, though Allied propaganda at the time spoke of 30,000 dead. Threatened with the same fate for Utrecht, General Henri Winkelman capitulated that evening and signed the surrender the next day; Queen Wilhelmina and her government had already left for London to carry on the fight.",
              tr: "Rotterdam’daki Maas köprülerinde takılıp kalan Almanlar, şehri yıkmakla tehdit ederek teslim olmasını istedi. 14 Mayıs öğleden sonra görüşmeler sürerken 57 He 111 bombardıman uçağı —geri çağırma işareti kuvvetin ancak bir bölümüne ulaşmıştı— eski şehir merkezine 100 tona yakın bomba bıraktı; ardından çıkan yangınlar 25.000 kadar konutu yok etti, 800–900 kadar kişiyi öldürdü ve 80.000 dolayında insanı evsiz bıraktı (o günlerde Müttefik propagandası 30.000 ölüden söz ediyordu). Utrecht’in de aynı akıbete uğratılmasıyla tehdit edilen General Henri Winkelman o akşam teslim oldu ve teslim belgesini ertesi gün imzaladı; Kraliçe Wilhelmina ve hükümeti mücadeleyi sürdürmek üzere çoktan Londra’ya geçmişti."
            }
          },
          {
            d: "20–21",
            tags: ["west"],
            h: { en: "To the sea — and the counter-attack at Arras", tr: "Denize doğru ve Arras karşı taarruzu" },
            x: {
              en: "Racing west through a France paralysed by panic, on roads choked with refugees, the panzers covered the distance from the Meuse to the sea in a week: on the evening of 20 May a battalion of the 2nd Panzer Division reached the Channel coast beyond Abbeville, cutting the Allied armies in two, with the BEF, the Belgian army and the best French formations trapped in the north. On 21 May two British tank battalions with 74 Matilda tanks struck south of Arras into the flank of Rommel’s 7th Panzer Division and the SS Totenkopf Division, causing near-panic until Rommel stopped them with a hastily assembled gun line that included 88 mm anti-aircraft guns. The attack failed, but it unsettled the German high command and helped bring about the halt order of 24 May, which held the panzers back from Dunkirk for more than two crucial days.",
              tr: "Paniğin felç ettiği, yolları mülteci akınıyla tıkanmış Fransa’da batıya doğru hızla ilerleyen panzerler, Meuse’den denize kadarki mesafeyi bir haftada aştı: 20 Mayıs akşamı 2. Panzer Tümeni’ne bağlı bir tabur Abbeville’in ötesinde Manş kıyısına ulaşarak Müttefik ordularını ikiye böldü; İngiliz Seferi Kuvveti, Belçika ordusu ve en iyi Fransız birlikleri kuzeyde kapana kısılmıştı. 21 Mayıs’ta 74 Matilda tankıyla donatılmış iki İngiliz tank taburu Arras’ın güneyinde Rommel’in 7. Panzer Tümeni’nin ve SS Totenkopf Tümeni’nin kanadına yüklendi ve paniğe yakın bir kargaşa yarattı; Rommel onları ancak 88 milimetrelik uçaksavar toplarının da bulunduğu aceleyle kurulmuş bir top hattıyla durdurabildi. Saldırı başarısız oldu ama Alman yüksek komutanlığını tedirgin etti ve panzerleri Dunkirk önünde iki günü aşkın hayati bir süre durduran 24 Mayıs tarihli “dur” emrinin çıkmasında rol oynadı."
            }
          },
          {
            d: "26–28",
            tags: ["west", "sea"],
            h: { en: "Operation Dynamo begins at Dunkirk", tr: "Dinamo Harekâtı: Dunkirk tahliyesi başlıyor" },
            x: {
              en: "At 6.57 p.m. on 26 May the Admiralty ordered Operation Dynamo: the evacuation of the BEF through Dunkirk, the last port still in Allied hands. Planners hoped to save perhaps 45,000 men in two days; on the first full day, 27 May, only about 7,700 got away, as troops waited on the beaches and the harbour’s long East Mole under constant air attack. Behind them British and French rearguards held a shrinking perimeter, and the war’s brutality showed itself again: at Le Paradis on 27 May men of the SS Totenkopf Division machine-gunned 97 captured soldiers of the Royal Norfolk Regiment, and at Wormhoudt the next day SS troops murdered some 80 prisoners, most of them British.",
              tr: "26 Mayıs akşamı saat 18.57’de Deniz Bakanlığı Dinamo Harekâtı’nı başlattı: İngiliz Seferi Kuvveti, Müttefiklerin elindeki son liman olan Dunkirk’ten tahliye edilecekti. Planlamacılar iki günde belki 45.000 kişiyi kurtarabileceklerini umuyordu; ilk tam gün olan 27 Mayıs’ta, askerler sahillerde ve limanın uzun Doğu Mendireği’nde aralıksız hava saldırıları altında beklerken ancak 7.700 kadarı kurtarılabildi. Arkalarında İngiliz ve Fransız artçıları giderek daralan bir çevreyi savunuyordu; savaşın vahşeti de bir kez daha kendini gösterdi: 27 Mayıs’ta Le Paradis’de SS Totenkopf Tümeni’nin askerleri esir alınan 97 Royal Norfolk Alayı askerini makineli tüfekle taradı, ertesi gün de Wormhoudt’ta SS birlikleri çoğu İngiliz 80 kadar esiri katletti."
            }
          },
          {
            d: "28",
            tags: ["west", "dip"],
            h: { en: "Belgium capitulates; London chooses to fight on", tr: "Belçika teslim oluyor, Londra savaşmayı seçiyor" },
            x: {
              en: "After eighteen days of fighting, with his army pinned against the sea along the Lys, King Leopold III surrendered the Belgian army unconditionally in the early hours of 28 May, opening a gap on the BEF’s flank. Against the advice of his ministers, who left to continue the war in exile, he chose to stay with his people as a prisoner; Reynaud denounced him on the radio, and the “royal question” would divide Belgium for years after the war. In London the War Cabinet had spent three days (26–28 May) debating whether to sound out peace terms through Mussolini, as Lord Halifax urged; Churchill rallied his ministers against it, and Britain chose to fight on.",
              tr: "On sekiz günlük çarpışmanın ardından, ordusu Lys ırmağı boyunca denize doğru sıkışan Kral III. Léopold, 28 Mayıs’ın ilk saatlerinde Belçika ordusunu kayıtsız şartsız teslim etti ve İngiliz Seferi Kuvveti’nin kanadında bir gedik açıldı. Savaşı sürgünden sürdürmek üzere ülkeden ayrılan bakanlarının tavsiyesine karşın halkıyla birlikte esir olarak kalmayı seçti; Reynaud radyoda onu kıyasıya eleştirdi ve “kraliyet sorunu” savaştan sonra da yıllarca Belçika’yı böldü. Londra’da ise Savaş Kabinesi üç gün boyunca (26–28 Mayıs), Lord Halifax’ın önerdiği gibi Mussolini aracılığıyla barış şartlarının yoklanıp yoklanmayacağını tartışmıştı; Churchill bakanlarını buna karşı birleştirdi ve İngiltere savaşmayı sürdürmeyi seçti."
            }
          }
        ]
      },
      {
        m: 6,
        title: { en: "The Fall of France", tr: "Fransa’nın Çöküşü" },
        intro: {
          en: "The deliverance at Dunkirk was followed by the collapse of France: Italy declared war, Paris fell, and on 22 June France signed an armistice in the very railway carriage in which Germany had accepted defeat in 1918. Britain and its Empire now stood alone.",
          tr: "Dunkirk’teki kurtuluşu Fransa’nın çöküşü izledi: İtalya savaş ilan etti, Paris düştü ve 22 Haziran’da Fransa, Almanya’nın 1918’de yenilgiyi kabul ettiği vagonun ta kendisinde mütareke imzaladı. İngiltere ve imparatorluğu artık yapayalnızdı."
        },
        events: [
          {
            d: "4",
            tags: ["west", "sea"],
            h: { en: "Dunkirk: the deliverance — “we shall fight on the beaches”", tr: "Dunkirk kurtuluşu: “Sahillerde savaşacağız”" },
            x: {
              en: "By the time Operation Dynamo ended on the morning of 4 June, destroyers, ferries, minesweepers and hundreds of “little ships”, many crewed by civilian volunteers, had carried 338,226 men to England — some 198,000 British and 140,000 French and other Allied troops. The cost was heavy: six British and three French destroyers sunk, more than 200 vessels of all sizes lost, nearly all the BEF’s tanks, guns and vehicles abandoned, and some 40,000 French soldiers of the rearguard taken prisoner. That afternoon Churchill warned the Commons that “wars are not won by evacuations”, but vowed: “we shall fight on the beaches, we shall fight on the landing grounds, we shall fight in the fields and in the streets, we shall fight in the hills; we shall never surrender.”",
              tr: "Dinamo Harekâtı 4 Haziran sabahı sona erdiğinde muhripler, feribotlar, mayın tarama gemileri ve çoğunun mürettebatı sivil gönüllülerden oluşan yüzlerce “küçük gemi” 338.226 askeri —198.000 kadar İngiliz ile 140.000 kadar Fransız ve öteki Müttefik askerini— İngiltere’ye taşımıştı. Bedeli ağırdı: altı İngiliz ve üç Fransız muhribi batırılmış, her boyda 200’ü aşkın tekne kaybedilmiş, İngiliz Seferi Kuvveti’nin neredeyse bütün tankları, topları ve araçları geride bırakılmış, artçıdaki 40.000 kadar Fransız askeri esir düşmüştü. O öğleden sonra Churchill Avam Kamarası’nı “savaşların tahliyelerle kazanılmadığı” konusunda uyardı ama şu sözü verdi: “Sahillerde savaşacağız, iniş alanlarında savaşacağız, tarlalarda ve sokaklarda savaşacağız, tepelerde savaşacağız; asla teslim olmayacağız.”"
            }
          },
          {
            d: "10",
            tags: ["med", "dip", "tr"],
            h: { en: "Italy declares war — and Türkiye stays out", tr: "İtalya savaş ilan ediyor, Türkiye dışarıda kalıyor" },
            x: {
              en: "From the balcony of the Palazzo Venezia, Mussolini announced that Italy would be at war with Britain and France from the next day, convinced that the fighting was nearly over; in Charlottesville, Roosevelt declared that “the hand that held the dagger has struck it into the back of its neighbor.” Italy’s offensive in the Alps (21–24 June) gained almost nothing at the cost of hundreds of dead and thousands of frostbite cases, but the war now spread to the Mediterranean and Africa, and Italian aircraft began bombing Malta on 11 June. Under the Ankara treaty a war in the Mediterranean should have brought Türkiye in; instead, pointing to Protocol No. 2, the danger of a clash with the Soviet Union and the collapse of France, the İnönü government kept the country out and declared itself “non-belligerent”.",
              tr: "Mussolini Palazzo Venezia’nın balkonundan, İtalya’nın ertesi günden itibaren İngiltere ve Fransa ile savaş hâlinde olacağını ilan etti; çatışmaların neredeyse bittiğine inanıyordu. ABD’de ise Roosevelt Charlottesville’de “hançeri tutan elin onu komşusunun sırtına sapladığını” söyledi. İtalya’nın Alpler’deki taarruzu (21–24 Haziran) yüzlerce ölü ve binlerce donma vakası pahasına neredeyse hiçbir kazanç sağlamadı; ama savaş artık Akdeniz’e ve Afrika’ya yayılmıştı, İtalyan uçakları da 11 Haziran’da Malta’yı bombalamaya başladı. Ankara Antlaşması’na göre Akdeniz’de çıkan bir savaş Türkiye’yi de savaşa sokmalıydı; ama İnönü hükümeti 2 numaralı protokole, Sovyetler Birliği ile çatışma tehlikesine ve Fransa’nın çöküşüne dayanarak ülkeyi savaşın dışında tuttu ve “gayrimuharip” (savaş dışı) kalacağını ilan etti."
            }
          },
          {
            d: "14",
            tags: ["west"],
            h: { en: "Paris falls", tr: "Paris düşüyor" },
            x: {
              en: "After breaking the French line on the Somme and the Aisne in the second phase of the campaign, which opened on 5 June, German troops entered Paris unopposed on the morning of 14 June and paraded down the Champs-Élysées; the government had left on the 10th, first for Tours and then for Bordeaux, and the capital had been declared an open city. Some two million Parisians had fled south, part of an exodus of an estimated 6–8 million people who clogged the roads of France under German air attack. On 16 June Reynaud resigned, and his successor, the 84-year-old Marshal Philippe Pétain, the hero of Verdun, asked Germany for terms; broadcasting on the 17th, he told the French with a heavy heart that the fighting must stop.",
              tr: "5 Haziran’da başlayan harekâtın ikinci evresinde Somme ve Aisne boyunca Fransız hattını yaran Alman birlikleri, 14 Haziran sabahı hiçbir direnişle karşılaşmadan Paris’e girdi ve Champs-Élysées’de geçit töreni yaptı; hükümet 10 Haziran’da önce Tours’a, ardından Bordeaux’ya çekilmiş, başkent “açık şehir” ilan edilmişti. İki milyon kadar Parisli güneye kaçmıştı; bu, Alman hava saldırıları altında Fransa’nın yollarını tıkayan ve 6–8 milyon kişiyi kapsadığı tahmin edilen büyük göçün bir parçasıydı. 16 Haziran’da Reynaud istifa etti; yerine geçen 84 yaşındaki Verdun kahramanı Mareşal Philippe Pétain Almanya’dan ateşkes şartlarını istedi ve 17 Haziran’daki radyo konuşmasında Fransızlara, yüreği burkularak, çarpışmanın durması gerektiğini söyledi."
            }
          },
          {
            d: "14",
            tags: ["hol"],
            h: { en: "The first transport to Auschwitz", tr: "Auschwitz’e ilk sevkiyat" },
            x: {
              en: "On 14 June a train from the prison in Tarnów brought 728 Polish political prisoners — young men accused of trying to reach the Polish army in France, resistance members, students and priests, with a number of Jews among them — to the new camp at Auschwitz, where they were given the numbers 31 to 758. Numbers 1 to 30 had gone to German criminal prisoners brought from Sachsenhausen on 20 May to serve as kapos, the prisoner-overseers who ran the blocks with clubs and fists. For the rest of 1940 Auschwitz was a concentration camp for Poles, notorious for starvation, beatings and executions; its transformation into the largest killing centre of the Holocaust still lay ahead. Poland marks 14 June as its national day of remembrance for the victims of the German Nazi concentration and extermination camps.",
              tr: "14 Haziran’da Tarnów cezaevinden gelen bir tren, 728 Polonyalı siyasi tutsağı —Fransa’daki Polonya ordusuna katılmaya çalışmakla suçlanan gençleri, direniş üyelerini, öğrencileri ve rahipleri; aralarında bir grup Yahudi de vardı— Auschwitz’teki yeni kampa getirdi; kendilerine 31’den 758’e kadar numaralar verildi. 1’den 30’a kadarki numaralar, 20 Mayıs’ta Sachsenhausen’den getirilip kapo —barakaları sopa ve yumrukla yöneten tutsak gözetmenler— olarak görevlendirilen Alman adli suçlulara verilmişti. 1940’ın geri kalanında Auschwitz, açlık, dayak ve infazlarla nam salmış, Polonyalılar için bir toplama kampıydı; Holokost’un en büyük öldürme merkezine dönüşmesi daha ilerideydi. Polonya bugün 14 Haziran’ı Alman Nazi toplama ve imha kamplarının kurbanlarını ulusal anma günü olarak anıyor."
            }
          },
          {
            d: "14–17",
            tags: ["east", "dip"],
            h: { en: "Soviet ultimatums to the Baltic states", tr: "Baltık devletlerine Sovyet ültimatomları" },
            x: {
              en: "While the world watched Paris, Molotov handed Lithuania an ultimatum shortly before midnight on 14 June, accusing it of plotting against the Soviet garrisons and demanding a new government and free entry for unlimited Red Army forces; Latvia and Estonia received similar demands on the 16th. With no hope of outside help, all three gave way, and between 15 and 17 June large Soviet forces poured in. Moscow’s envoys — Dekanozov in Kaunas, Vyshinsky in Riga and Zhdanov in Tallinn — installed obedient “people’s governments”, and arrests of politicians, officers and “anti-Soviet elements” began at once.",
              tr: "Dünyanın gözü Paris’teyken Molotov, 14 Haziran gece yarısına doğru Litvanya’ya bir ültimatom verdi: ülkeyi Sovyet garnizonlarına karşı komplo kurmakla suçluyor, yeni bir hükümet kurulmasını ve sınırsız sayıda Kızıl Ordu birliğinin ülkeye serbestçe girmesini istiyordu. Letonya ve Estonya da benzer talepleri 16 Haziran’da aldı. Dışarıdan yardım umudu olmayan üç ülke de boyun eğdi ve 15–17 Haziran arasında büyük Sovyet kuvvetleri içeri aktı. Moskova’nın elçileri —Kaunas’ta Dekanozov, Riga’da Vışinski, Tallinn’de Jdanov— söz dinleyen “halk hükümetleri” kurdu; siyasetçilerin, subayların ve “Sovyet karşıtı unsurların” tutuklanmasına hemen başlandı."
            }
          },
          {
            d: "17",
            tags: ["sea", "west"],
            h: { en: "The Lancastria and the last evacuations from France", tr: "Lancastria faciası ve Fransa’dan son tahliyeler" },
            x: {
              en: "Between 15 and 25 June some 190,000 more Allied soldiers — British, French, Polish and Czech — were evacuated from the ports of western France. Off Saint-Nazaire on 17 June German bombers hit the liner Lancastria, crammed with soldiers, RAF ground crews and civilians; she capsized in about twenty minutes, and estimates of the dead range from about 3,000 to more than 5,000 — the greatest loss of life on any single British ship. Churchill forbade publication of the news, remarking that the newspapers had had enough disaster for one day; the story broke only weeks later.",
              tr: "15–25 Haziran arasında İngiliz, Fransız, Polonyalı ve Çek 190.000 kadar Müttefik askeri daha batı Fransa limanlarından tahliye edildi. 17 Haziran’da Saint-Nazaire açıklarında Alman bombardıman uçakları askerler, RAF yer personeli ve sivillerle tıka basa dolu Lancastria yolcu gemisini vurdu; gemi yirmi dakika kadar içinde alabora oldu. Ölü sayısına ilişkin tahminler 3.000 dolayından 5.000’in üzerine kadar uzanıyor: tek bir İngiliz gemisinde yaşanmış en büyük can kaybıdır bu. Churchill, gazetelerin bir gün için yeterince felaket haberi aldığını söyleyerek haberin yayımlanmasını yasakladı; olay ancak haftalar sonra duyuldu."
            }
          },
          {
            d: "18",
            tags: ["dip", "west"],
            h: { en: "Two voices from London: de Gaulle’s appeal and Churchill’s “finest hour”", tr: "Londra’dan iki ses: De Gaulle’ün çağrısı ve Churchill’in “en şerefli saati”" },
            x: {
              en: "On 18 June a little-known brigadier-general, Charles de Gaulle, who had flown to London the day before, spoke on the BBC: the war, he said, had not been decided by the Battle of France — it was a world war — and he called on French soldiers, engineers and workers in Britain to join him, declaring that “the flame of French resistance must not be extinguished and will not be extinguished.” Few heard the broadcast at the time, and a French military court would later sentence him to death in absentia, but it became the founding act of Free France. The same day Churchill told the Commons that the Battle of France was over and the Battle of Britain about to begin, and urged the nation so to bear itself that, if the Empire lasted a thousand years, men would still say: “This was their finest hour.”",
              tr: "18 Haziran’da, bir gün önce Londra’ya uçmuş olan pek tanınmayan bir tuğgeneral, Charles de Gaulle, BBC’den seslendi: savaşın Fransa Muharebesi’yle belirlenmediğini, bunun bir dünya savaşı olduğunu söyledi ve İngiltere’deki Fransız askerlerini, mühendislerini ve işçilerini yanına çağırarak “Fransız direnişinin alevi sönmemeli ve sönmeyecek” dedi. O gün yayını pek az kişi duydu, bir Fransız askerî mahkemesi de onu daha sonra gıyabında ölüme mahkûm etti; ama bu konuşma Özgür Fransa’nın kuruluş belgesi oldu. Aynı gün Churchill Avam Kamarası’na Fransa Muharebesi’nin bittiğini, İngiltere Muharebesi’nin başlamak üzere olduğunu söyledi ve ulusu öyle davranmaya çağırdı ki, İmparatorluk bin yıl yaşasa bile insanlar hâlâ “Bu onların en şerefli saatiydi” desin."
            }
          },
          {
            d: "22",
            tags: ["west", "dip"],
            h: { en: "Armistice at Compiègne", tr: "Compiègne’de mütareke" },
            x: {
              en: "Hitler had the railway carriage in which Germany had signed the armistice of 11 November 1918 brought out of its museum and placed on the same spot in the forest of Compiègne; there, on 22 June, General Charles Huntziger signed France’s armistice, which came into force on the 25th after a separate armistice with Italy. Germany occupied the north and the whole Atlantic coast — some three-fifths of the country — while a rump state, soon governed from the spa town of Vichy, kept the south, the empire and the fleet; France had to pay the costs of the occupation, and some 1.8 million French prisoners of war remained in German camps. With France out of the war, Britain and its Empire and Commonwealth stood alone against Germany and Italy.",
              tr: "Hitler, Almanya’nın 11 Kasım 1918 mütarekesini imzaladığı vagonu müzeden çıkartıp Compiègne ormanında aynı noktaya yerleştirtti; 22 Haziran’da General Charles Huntziger Fransa’nın mütarekesini orada imzaladı ve mütareke, İtalya ile ayrıca imzalanan ateşkesin ardından 25 Haziran’da yürürlüğe girdi. Almanya kuzeyi ve bütün Atlantik kıyısını —ülkenin beşte üçü kadarını— işgal etti; kısa süre sonra kaplıca kasabası Vichy’den yönetilecek güdük bir devlet ise güneyi, sömürgeleri ve donanmayı elinde tuttu. Fransa işgalin masraflarını ödemek zorundaydı ve 1,8 milyon kadar Fransız savaş esiri Alman kamplarında kaldı. Fransa savaş dışı kalınca İngiltere, imparatorluğu ve Commonwealth ülkeleriyle birlikte Almanya ve İtalya karşısında yapayalnız kaldı."
            }
          }
        ]
      },
      {
        m: 7,
        title: { en: "Britain Alone", tr: "Yapayalnız İngiltere" },
        intro: {
          en: "Britain braced for invasion: signposts came down, church bells fell silent and well over a million men joined the Local Defence Volunteers. Over the Channel the Luftwaffe opened its assault, while Hitler, having offered peace, quietly began to plan an attack on the Soviet Union.",
          tr: "İngiltere işgale hazırlanıyordu: yol levhaları söküldü, kilise çanları sustu ve bir milyonu epey aşkın erkek Yerel Savunma Gönüllüleri’ne katıldı. Manş üzerinde Luftwaffe saldırıya başlarken barış öneren Hitler sessizce Sovyetler Birliği’ne saldırıyı planlamaya koyuldu."
        },
        events: [
          {
            d: "3",
            tags: ["sea", "med"],
            h: { en: "Mers-el-Kébir: Britain fires on its former ally", tr: "Mersel Kebir: İngiltere eski müttefikine ateş açıyor" },
            x: {
              en: "Fearing that the powerful French fleet would fall into German hands despite the armistice’s promises, Churchill ordered Operation Catapult. At Mers-el-Kébir near Oran, Admiral Somerville’s Force H gave the French commander an ultimatum — join the British, sail to a British or distant port, or scuttle his ships — and when it expired opened fire: the battleship Bretagne blew up and capsized, two more capital ships were disabled and 1,297 French sailors were killed, though the battlecruiser Strasbourg escaped to Toulon. French warships in British ports were seized the same day, while at Alexandria a peaceful agreement immobilised the French squadron. The attack left lasting bitterness in France, but it showed the world — and Washington above all — that Britain meant to fight on.",
              tr: "Mütarekenin güvencelerine rağmen güçlü Fransız donanmasının Almanların eline geçmesinden korkan Churchill, Katapult Harekâtı’nı emretti. Oran yakınlarındaki Mersel Kebir’de Amiral Somerville’in H Kuvveti Fransız komutana bir ültimatom verdi: ya İngilizlere katılacak, ya bir İngiliz limanına ya da uzak bir limana gidecek, ya da gemilerini batıracaktı. Süre dolunca İngilizler ateş açtı: zırhlı Bretagne infilak edip alabora oldu, iki büyük savaş gemisi daha saf dışı kaldı ve 1.297 Fransız denizci öldü; muharebe kruvazörü Strasbourg ise Toulon’a kaçmayı başardı. Aynı gün İngiliz limanlarındaki Fransız savaş gemilerine el konuldu, İskenderiye’de ise barışçı bir anlaşmayla Fransız filosu hareketsiz bırakıldı. Saldırı Fransa’da derin ve kalıcı bir kırgınlık yarattı; ama dünyaya, özellikle de Washington’a, İngiltere’nin savaşmayı sürdürmeye kararlı olduğunu gösterdi."
            }
          },
          {
            d: "3",
            tags: ["hol"],
            h: { en: "The Madagascar Plan", tr: "Madagaskar Planı" },
            x: {
              en: "With France defeated, officials of the German Foreign Office and the SS revived an old antisemitic fantasy. On 3 July Franz Rademacher, head of the Foreign Office’s “Jewish desk”, proposed that the Jews of Europe be shipped to the French island colony of Madagascar under SS police rule, and in August Eichmann’s office drew up a detailed plan for some four million people; Hitler had already raised the idea with Mussolini in June. Presented as “emigration”, it was a scheme for mass death by other means — the island could never have sustained them — and it depended on the defeat of the Royal Navy. When Britain could not be beaten, the plan was quietly shelved.",
              tr: "Fransa yenilince Alman Dışişleri Bakanlığı’ndaki ve SS’teki yetkililer eski bir antisemitik fanteziyi yeniden canlandırdı. 3 Temmuz’da Dışişleri’nin “Yahudi masası” şefi Franz Rademacher, Avrupa Yahudilerinin SS polis yönetimi altında Fransa’nın ada sömürgesi Madagaskar’a gönderilmesini önerdi; Ağustos’ta Eichmann’ın bürosu dört milyon kadar insan için ayrıntılı bir plan hazırladı. Hitler fikri Haziran’da Mussolini’ye de açmıştı. “Göç” diye sunulan bu plan aslında başka yollarla toplu ölüm demekti —ada bu kadar insanı asla besleyemezdi— ve Kraliyet Donanması’nın yenilmesine bağlıydı. İngiltere yenilemeyince plan sessizce rafa kaldırıldı."
            }
          },
          {
            d: "10",
            tags: ["air", "home"],
            h: { en: "The Battle of Britain begins", tr: "İngiltere Muharebesi başlıyor" },
            x: {
              en: "On 10 July — the date the RAF later took as the start of the battle — the Luftwaffe stepped up its attacks on Channel convoys and ports, aiming to draw Fighter Command into combat and wear it down before an invasion. Germany had about 2,500 serviceable bombers and fighters in France, Belgium and Norway; Air Chief Marshal Sir Hugh Dowding had some 600–700 serviceable Hurricanes and Spitfires. His advantage was a system: a chain of radar stations along the coast, thousands of Observer Corps volunteers, and operations rooms that turned their reports into orders for the squadrons within minutes. Behind the coast, well over a million men had joined the Local Defence Volunteers — renamed the Home Guard that month — and church bells had fallen silent, to be rung only to warn of invasion.",
              tr: "10 Temmuz’da —RAF’ın sonradan muharebenin başlangıcı saydığı gün— Luftwaffe, bir işgalden önce Avcı Komutanlığı’nı çatışmaya çekip yıpratmak amacıyla Manş’taki konvoylara ve limanlara saldırılarını yoğunlaştırdı. Almanya’nın Fransa, Belçika ve Norveç’te uçuşa hazır 2.500 kadar bombardıman ve avcı uçağı vardı; Hava Orgenerali Sir Hugh Dowding’in elinde ise 600–700 kadar uçuşa hazır Hurricane ve Spitfire bulunuyordu. Dowding’in üstünlüğü bir sistemdi: kıyı boyunca uzanan bir radar istasyonları zinciri, binlerce Gözlemci Birliği gönüllüsü ve bu raporları dakikalar içinde filolara emir olarak ileten harekât odaları. Kıyının gerisinde bir milyonu epey aşkın erkek, o ay İç Muhafız (Home Guard) adını alacak olan Yerel Savunma Gönüllüleri’ne katılmış, kilise çanları susturulmuştu: artık yalnızca işgal haberini vermek için çalacaklardı."
            }
          },
          {
            d: "10",
            tags: ["west", "dip"],
            h: { en: "Vichy: the Third Republic votes itself out of existence", tr: "Vichy: Üçüncü Cumhuriyet kendi sonunu oyluyor" },
            x: {
              en: "Meeting in the casino of the spa town of Vichy, the National Assembly voted by 569 to 80 to give Marshal Pétain full powers to draw up a new constitution; the next day he named himself “Head of the French State”. The Third Republic, born in defeat in 1870, died in defeat in 1940. Under the slogan “Work, Family, Fatherland”, the new regime launched a “National Revolution” against the parliamentary republic, Freemasons, communists and Jews, while Pierre Laval, its most powerful minister, sought an accommodation with Germany.",
              tr: "Kaplıca kasabası Vichy’nin kumarhanesinde toplanan Ulusal Meclis, 80’e karşı 569 oyla Mareşal Pétain’e yeni bir anayasa hazırlamak üzere tam yetki verdi; ertesi gün Pétain kendini “Fransız Devleti’nin Başkanı” ilan etti. 1870’te bir yenilginin içinden doğan Üçüncü Cumhuriyet, 1940’ta bir başka yenilgiyle can verdi. “Çalışma, Aile, Vatan” sloganı altında yeni rejim parlamenter cumhuriyete, masonlara, komünistlere ve Yahudilere karşı bir “Ulusal Devrim” başlattı; rejimin en güçlü bakanı Pierre Laval ise Almanya ile uzlaşmanın yollarını arıyordu."
            }
          },
          {
            d: "14–21",
            tags: ["east", "dip"],
            h: { en: "The Soviet Union annexes the Baltic states and Bessarabia", tr: "Sovyetler Birliği Baltık devletlerini ve Besarabya’yı ilhak ediyor" },
            x: {
              en: "After a Soviet ultimatum of 26 June, Romania had been forced to give up Bessarabia and Northern Bukovina, which the Red Army occupied from 28 June. In the Baltic states, “elections” held on 14–15 July with a single approved list produced official results of over 90 percent, and on 21 July the new “people’s assemblies” proclaimed Soviet republics and asked to join the USSR; Moscow formally admitted Lithuania, Latvia and Estonia in early August. Arrests and deportations of officials, officers, clergy and the well-to-do followed, and the three states would not regain their independence until 1991.",
              tr: "26 Haziran’daki Sovyet ültimatomunun ardından Romanya, Kızıl Ordu’nun 28 Haziran’dan itibaren işgal ettiği Besarabya’yı ve Kuzey Bukovina’yı bırakmak zorunda kalmıştı. Baltık devletlerinde 14–15 Temmuz’da tek bir onaylı listeyle yapılan “seçimler”den resmî olarak yüzde 90’ın üzerinde sonuçlar çıktı; 21 Temmuz’da yeni “halk meclisleri” Sovyet cumhuriyetleri ilan edip SSCB’ye katılmak için başvurdu. Moskova Litvanya, Letonya ve Estonya’yı Ağustos başında resmen birliğe kabul etti. Ardından devlet memurlarının, subayların, din adamlarının ve varlıklı kesimlerin tutuklanıp sürülmesi başladı; üç devlet bağımsızlıklarına ancak 1991’de yeniden kavuşabilecekti."
            }
          },
          {
            d: "16–31",
            tags: ["dip", "east"],
            h: { en: "Sea Lion ordered — while Hitler’s eyes turn east", tr: "Deniz Aslanı emri — Hitler’in gözü doğuda" },
            x: {
              en: "On 16 July Hitler issued Directive No. 16: since Britain, despite its hopeless military position, showed no sign of coming to terms, he had decided to prepare, and if necessary carry out, a landing in England — Operation Sea Lion. On the 19th he made a last “appeal to reason” in the Reichstag, which Lord Halifax rejected three days later. Yet on 31 July, at the Berghof, Hitler told his generals that Britain’s last hope was Russia, and that Russia must therefore be destroyed — in the spring of 1941, in a campaign of five months. Planning for the attack on the Soviet Union had begun.",
              tr: "16 Temmuz’da Hitler 16 numaralı direktifi yayımladı: askerî durumu umutsuz olmasına karşın İngiltere uzlaşmaya hiçbir yanaşma belirtisi göstermediği için İngiltere’ye bir çıkarma harekâtı hazırlamaya ve gerekirse uygulamaya karar vermişti: Deniz Aslanı Harekâtı. 19 Temmuz’da Reichstag’da son bir “akla çağrı” yaptı; Lord Halifax üç gün sonra bunu reddetti. Oysa 31 Temmuz’da Berghof’ta Hitler generallerine İngiltere’nin son umudunun Rusya olduğunu, bu yüzden Rusya’nın yok edilmesi gerektiğini söyledi: 1941 ilkbaharında, beş aylık bir seferle. Sovyetler Birliği’ne saldırının planlanması başlamıştı."
            }
          },
          {
            d: "18–27",
            tags: ["asia", "dip"],
            h: { en: "Japan closes in: the Burma Road and the “New Order”", tr: "Japonya kuşatıyor: Burma Yolu ve “Yeni Düzen”" },
            x: {
              en: "Under Japanese pressure, and unable to risk a war in Asia while it faced invasion at home, Britain agreed on 18 July to close the Burma Road — China’s last major overland supply route — for three months. On 22 July Prince Fumimaro Konoe formed a new cabinet with the hawkish Yōsuke Matsuoka as foreign minister and General Hideki Tōjō as war minister, and on the 27th Japan’s leaders resolved to exploit Europe’s defeats by building a Japanese-led order in East Asia — soon proclaimed as the “Greater East Asia Co-Prosperity Sphere” — and by moving south towards the resources of French Indochina and the Dutch East Indies. Washington responded by placing exports of aviation fuel and high-grade scrap metal under licence, the first step towards an embargo.",
              tr: "Japon baskısı karşısında, kendi topraklarında işgal tehdidiyle yüz yüzeyken Asya’da bir savaşı göze alamayan İngiltere, 18 Temmuz’da Çin’in son büyük kara ikmal yolu olan Burma Yolu’nu üç aylığına kapatmayı kabul etti. 22 Temmuz’da Prens Fumimaro Konoe, şahin Yōsuke Matsuoka’nın dışişleri, General Hideki Tōjō’nun savaş bakanı olduğu yeni bir kabine kurdu; 27 Temmuz’da Japon liderler Avrupa’daki yenilgilerden yararlanarak Doğu Asya’da Japon önderliğinde bir düzen —kısa süre sonra “Büyük Doğu Asya Ortak Refah Alanı” adıyla ilan edilecekti— kurmaya ve Fransız Çinhindi ile Hollanda Doğu Hint Adaları’nın kaynaklarına doğru güneye yönelmeye karar verdi. Washington, havacılık yakıtı ve yüksek kaliteli hurda metal ihracatını izne bağlayarak karşılık verdi: ambargoya doğru ilk adımdı bu."
            }
          },
          {
            d: "31",
            tags: ["dip", "sea"],
            h: { en: "Churchill asks Roosevelt for destroyers", tr: "Churchill Roosevelt’ten muhrip istiyor" },
            x: {
              en: "The Royal Navy had lost or seen damaged dozens of destroyers off Norway and Dunkirk just when it needed them most — against U-boats now operating from the French Atlantic coast, and against invasion. On 31 July Churchill renewed his plea to Roosevelt for 50 or 60 of the old American destroyers left over from the First World War: “Mr. President, with great respect I must tell you that in the long history of the world this is a thing to do now.” Roosevelt was sympathetic but faced a presidential election, an isolationist lobby in Congress and laws restricting the transfer of warships; his advisers began looking for a way round them — a trade for British bases.",
              tr: "Kraliyet Donanması, tam da en çok ihtiyaç duyduğu anda —artık Fransa’nın Atlantik kıyısından çıkan denizaltılara ve olası bir işgale karşı— Norveç ve Dunkirk açıklarında onlarca muhribini ya kaybetmiş ya da hasarlı olarak tersaneye çekmek zorunda kalmıştı. 31 Temmuz’da Churchill, Birinci Dünya Savaşı’ndan kalma 50–60 eski Amerikan muhribi için Roosevelt’e ricasını yineledi: “Sayın Başkan, büyük bir saygıyla söylemeliyim ki dünyanın uzun tarihinde bu, tam şimdi yapılması gereken bir iştir.” Roosevelt olumlu bakıyordu; ama önünde bir başkanlık seçimi, Kongre’de güçlü bir yalnızcılık lobisi ve savaş gemisi devrini kısıtlayan yasalar vardı. Danışmanları bu engelleri aşmanın bir yolunu aramaya başladı: İngiliz üsleri karşılığında bir takas."
            }
          }
        ]
      },
      {
        m: 8,
        title: { en: "The Few", tr: "Bir Avuç Pilot" },
        intro: {
          en: "The Luftwaffe threw its full weight against the RAF’s airfields and radar stations. The pilots of Fighter Command — Britons, Poles, Czechs, New Zealanders, Canadians and many others — held on, and bombs fell on London and Berlin for the first time.",
          tr: "Luftwaffe bütün ağırlığıyla RAF’ın havaalanlarına ve radar istasyonlarına yüklendi. Avcı Komutanlığı’nın pilotları —İngilizler, Polonyalılar, Çekler, Yeni Zelandalılar, Kanadalılar ve daha niceleri— dayandı; Londra ile Berlin’e ilk kez bomba düştü."
        },
        events: [
          {
            d: "3–19",
            tags: ["med"],
            h: { en: "Italy conquers British Somaliland", tr: "İtalya İngiliz Somalisi’ni ele geçiriyor" },
            x: {
              en: "Striking from Ethiopia with a large superiority in numbers, Italian forces invaded British Somaliland on 3 August. A small garrison of British, Indian, African and Rhodesian troops held the Tug Argan pass for several days (11–15 August) before falling back on the port of Berbera, from which some 7,000 soldiers and civilians were evacuated by sea by 19 August. It was the only British colony that Italy conquered during the war, and a propaganda triumph for Mussolini.",
              tr: "Etiyopya’dan harekete geçen ve sayıca büyük üstünlüğe sahip İtalyan kuvvetleri 3 Ağustos’ta İngiliz Somalisi’ne girdi. İngiliz, Hint, Afrikalı ve Rodezyalı askerlerden oluşan küçük bir garnizon Tug Argan geçidini birkaç gün (11–15 Ağustos) tuttuktan sonra Berbera limanına çekildi; 19 Ağustos’a kadar 7.000 kadar asker ve sivil denizden tahliye edildi. Bu, İtalya’nın savaş boyunca ele geçirdiği tek İngiliz sömürgesiydi ve Mussolini için bir propaganda zaferi oldu."
            }
          },
          {
            d: "8",
            tags: ["hol"],
            h: { en: "Romania’s anti-Jewish laws", tr: "Romanya’nın Yahudi karşıtı yasaları" },
            x: {
              en: "Shaken by the loss of Bessarabia and Northern Bukovina and eager for favour in Berlin, the government of King Carol II issued on 8 August a decree-law on the legal status of Jews, modelled on the Nuremberg Laws, together with a ban on marriages between Jews and ethnic Romanians. Jews were pushed out of public office, the army, many professions and rural landownership. During the retreat from Bessarabia at the turn of June and July, Romanian soldiers had already murdered Jews at Galați and Dorohoi, blaming them for the humiliation; far worse would follow under the dictatorship of Ion Antonescu.",
              tr: "Besarabya ile Kuzey Bukovina’nın kaybıyla sarsılan ve Berlin’in gözüne girmeye çalışan Kral II. Carol hükümeti, 8 Ağustos’ta Nürnberg Yasaları örnek alınarak hazırlanmış, Yahudilerin hukuki statüsünü düzenleyen bir kanun hükmünde kararname çıkardı ve Yahudilerle etnik Romenler arasındaki evlilikleri yasakladı. Yahudiler kamu görevlerinden, ordudan, pek çok meslekten ve kırsal toprak mülkiyetinden dışlandı. Haziran sonu ile Temmuz başında Besarabya’dan geri çekilirken Romen askerleri, yaşadıkları aşağılanmanın faturasını onlara keserek Galați ve Dorohoi’de Yahudileri katletmişti; Ion Antonescu diktatörlüğü altında çok daha kötüsü gelecekti."
            }
          },
          {
            d: "13–15",
            tags: ["air"],
            h: { en: "Eagle Day", tr: "Kartal Günü" },
            x: {
              en: "Göring’s great offensive to destroy Fighter Command opened on 13 August — “Eagle Day” — with attacks on airfields and radar stations, though bad weather and confused orders blunted the first blows. On 15 August the Luftwaffe made its largest effort of the entire battle, including raids on north-east England by bombers from Norway that expected to find the region undefended; they were mauled, and that day the Germans lost some 75 aircraft against the RAF’s 30-odd — the Luftwaffe’s crews remembered it as “Black Thursday”. German intelligence consistently overestimated RAF losses and underrated the radar chain, which it soon stopped attacking.",
              tr: "Göring’in Avcı Komutanlığı’nı yok etmeye yönelik büyük taarruzu 13 Ağustos’ta —“Kartal Günü”— havaalanlarına ve radar istasyonlarına saldırılarla başladı; ama kötü hava ve karışık emirler ilk darbelerin etkisini azalttı. 15 Ağustos’ta Luftwaffe bütün muharebenin en büyük hamlesini yaptı; kuzeydoğu İngiltere’nin savunmasız olduğunu sanan Norveç kaynaklı bombardıman uçakları da bu saldırıya katıldı, ama ağır kayıplar verdi. O gün Almanlar 75 kadar uçak yitirirken RAF’ın kaybı otuzu biraz geçti; Luftwaffe mürettebatı bu günü “Kara Perşembe” olarak hatırladı. Alman istihbaratı RAF kayıplarını sürekli abartıyor, radar zincirini ise küçümsüyordu; kısa süre sonra radar istasyonlarına saldırmaktan vazgeçildi."
            }
          },
          {
            d: "17",
            tags: ["sea"],
            h: { en: "Total blockade: the U-boats’ “happy time”", tr: "Topyekûn abluka: Denizaltıların “mutlu dönemi”" },
            x: {
              en: "On 17 August Germany declared a total blockade of the British Isles: any ship in the surrounding waters, neutral or not, could be sunk without warning. Operating from newly captured bases on the French Atlantic coast such as Lorient, which cut hundreds of miles off their voyages, U-boat commanders like Otto Kretschmer, Günther Prien and Joachim Schepke attacked thinly escorted convoys on the surface at night, where British asdic (sonar) could not detect them. German crews called the months from the summer of 1940 to the spring of 1941 the “happy time”; Allied and neutral shipping losses ran at hundreds of thousands of tons a month.",
              tr: "17 Ağustos’ta Almanya Britanya Adaları’na topyekûn abluka ilan etti: çevre sulardaki her gemi, tarafsız olsun olmasın, uyarısız batırılabilecekti. Seferlerini yüzlerce mil kısaltan Lorient gibi Fransa’nın Atlantik kıyısındaki yeni ele geçirilmiş üslerden çıkan Otto Kretschmer, Günther Prien ve Joachim Schepke gibi denizaltı komutanları, zayıf korunan konvoylara geceleri, İngiliz sonarının (asdic) onları saptayamadığı su üstünden saldırıyordu. Alman denizciler 1940 yazından 1941 ilkbaharına uzanan bu aylara “mutlu dönem” adını verdi; Müttefik ve tarafsız ticaret gemilerinin kayıpları ayda yüz binlerce tona ulaşıyordu."
            }
          },
          {
            d: "18–20",
            tags: ["air"],
            h: { en: "The Hardest Day and “the Few”", tr: "En Zor Gün ve “bir avuç insan”" },
            x: {
              en: "On 18 August the Luftwaffe struck hard at the fighter airfields of Kenley and Biggin Hill, including a daring low-level raid; both sides lost more aircraft than on almost any other day of the battle — about 70 German machines against some 30 RAF fighters in the air, with more destroyed on the ground — and it went into history as “the Hardest Day”. Two days later, as the struggle over the airfields raged on, Churchill told the Commons: “Never in the field of human conflict was so much owed by so many to so few.” The Few — some 3,000 aircrew who flew with Fighter Command during the battle — included men from Poland, Czechoslovakia, New Zealand, Canada, Australia, South Africa, Ireland, Belgium, France and the United States, and the Polish 303 Squadron would claim more victories than any other squadron in the battle.",
              tr: "18 Ağustos’ta Luftwaffe, cüretkâr bir alçak irtifa baskını da dahil olmak üzere Kenley ve Biggin Hill avcı havaalanlarını ağır biçimde vurdu; iki taraf da muharebenin neredeyse bütün öteki günlerinden fazla uçak kaybetti —havada 30 kadar RAF avcısına karşılık 70 kadar Alman uçağı düştü, yerde de başka uçaklar imha edildi— ve bu gün tarihe “En Zor Gün” olarak geçti. İki gün sonra, havaalanları üzerindeki mücadele bütün şiddetiyle sürerken Churchill Avam Kamarası’nda şöyle dedi: “İnsanlık tarihinin hiçbir çatışmasında bu kadar çok insan, bu kadar az kişiye bu kadar çok şey borçlu olmamıştı.” Muharebe boyunca Avcı Komutanlığı’nda uçan 3.000 kadar hava personelinden oluşan bu “bir avuç insan” arasında Polonya, Çekoslovakya, Yeni Zelanda, Kanada, Avustralya, Güney Afrika, İrlanda, Belçika, Fransa ve ABD’den gelenler de vardı; Polonyalı 303. Filo muharebede öteki bütün filolardan fazla düşman uçağı düşürdüğünü bildirecekti."
            }
          },
          {
            d: "20–21",
            tags: ["dip"],
            h: { en: "Trotsky murdered in Mexico", tr: "Troçki Meksika’da öldürülüyor" },
            x: {
              en: "In his fortified house in Coyoacán, on the edge of Mexico City, Leon Trotsky — co-leader of the 1917 revolution, founder of the Red Army and Stalin’s most famous opponent, who had spent four years of his exile on Büyükada (Prinkipo) off Istanbul — was struck on the head with an ice axe on 20 August by Ramón Mercader, a Spanish communist and NKVD agent who had won the household’s trust under a false identity. Trotsky died the next day. His murder crowned a long campaign of Stalinist terror against real and imagined enemies abroad; Mercader served twenty years in a Mexican prison and was afterwards made a Hero of the Soviet Union.",
              tr: "Mexico City’nin kenarındaki Coyoacán’da, tahkim edilmiş evinde, 1917 devriminin önderlerinden, Kızıl Ordu’nun kurucusu ve Stalin’in en ünlü muhalifi Lev Troçki —sürgününün dört yılını İstanbul açıklarındaki Büyükada’da geçirmişti— 20 Ağustos’ta, sahte bir kimlikle ev halkının güvenini kazanmış İspanyol komünist ve NKVD ajanı Ramón Mercader tarafından kafasına buz baltasıyla vuruldu. Troçki ertesi gün öldü. Bu cinayet, Stalin’in yurt dışındaki gerçek ya da hayali düşmanlarına karşı yürüttüğü uzun terör seferberliğinin doruk noktasıydı; Mercader Meksika’da yirmi yıl hapis yattı ve sonradan Sovyetler Birliği Kahramanı unvanıyla ödüllendirildi."
            }
          },
          {
            d: "24–25",
            tags: ["air", "home"],
            h: { en: "Bombs on London — and on Berlin", tr: "Londra’ya ve Berlin’e bombalar" },
            x: {
              en: "On the night of 24–25 August German bombers aiming at oil depots and aircraft factories along the Thames strayed over central London and hit the City and several other districts — the first bombs on the capital since 1918, dropped against Hitler’s standing orders. Churchill ordered an immediate reprisal, and the next night RAF bombers set out for Berlin; cloud scattered their bombs and the damage was slight, but further raids followed, puncturing the regime’s promise that the capital was safe. On 4 September Hitler told a cheering audience that he would “erase” Britain’s cities — and the Luftwaffe prepared to switch its main effort to London.",
              tr: "24’ü 25 Ağustos’a bağlayan gece Thames kıyısındaki petrol depolarını ve uçak fabrikalarını hedefleyen Alman bombardıman uçakları yolunu şaşırarak Londra’nın merkezine, City’ye ve başka semtlere bomba attı: 1918’den beri başkente düşen ilk bombalardı ve Hitler’in yürürlükteki emirlerine aykırıydı. Churchill derhal misilleme emri verdi ve ertesi gece RAF bombardıman uçakları Berlin’e doğru yola çıktı; bulutlar bombaları dağıttı ve hasar önemsiz kaldı, ama ardından başka baskınlar geldi ve rejimin başkentin güvende olduğu vaadi boşa çıktı. 4 Eylül’de Hitler coşkulu bir kalabalığa İngiliz şehirlerini “sileceğini” söyledi; Luftwaffe de ana saldırı gücünü Londra’ya kaydırmaya hazırlandı."
            }
          },
          {
            d: "30",
            tags: ["dip"],
            h: { en: "The Second Vienna Award: Romania dismembered", tr: "İkinci Viyana Hakemliği: Romanya parçalanıyor" },
            x: {
              en: "To head off a war between Hungary and Romania that might endanger the Romanian oilfields, Ribbentrop and Ciano imposed an “award” in Vienna’s Belvedere Palace on 30 August: Hungary received Northern Transylvania — about 43,000 square kilometres with some 2.5 million inhabitants, more than a million of them Romanians. A week later, by the Treaty of Craiova, Bulgaria regained Southern Dobruja. Having lost about a third of its territory in a single summer, Romania saw King Carol II abdicate on 6 September; General Ion Antonescu took power in alliance with the fascist Iron Guard and turned to Germany for protection — German troops would soon follow.",
              tr: "Romanya petrol bölgelerini tehlikeye atabilecek bir Macar-Romen savaşını önlemek isteyen Ribbentrop ve Ciano, 30 Ağustos’ta Viyana’daki Belvedere Sarayı’nda bir “hakem kararı” dayattı: Macaristan, aralarında bir milyonu aşkın Romen de bulunan 2,5 milyon kadar nüfusuyla yaklaşık 43.000 kilometrekarelik Kuzey Transilvanya’yı aldı. Bir hafta sonra Krayova Antlaşması’yla Bulgaristan da Güney Dobruca’yı geri aldı. Tek bir yazda topraklarının üçte birini yitiren Romanya’da Kral II. Carol 6 Eylül’de tahttan çekildi; faşist Demir Muhafızlar’la ittifak kuran General Ion Antonescu iktidara geldi ve Almanya’nın himayesine sığındı. Alman birlikleri çok geçmeden ülkeye gelecekti."
            }
          }
        ]
      },
      {
        m: 9,
        title: { en: "London Can Take It", tr: "Londra Dayanıyor" },
        intro: {
          en: "The Luftwaffe turned on London, and the Blitz began. On 15 September the RAF won the decisive day of the Battle of Britain; two days later Hitler postponed the invasion, and at the end of the month Germany, Italy and Japan bound themselves together in the Tripartite Pact.",
          tr: "Luftwaffe hedefini Londra’ya çevirdi ve Blitz başladı. 15 Eylül’de RAF İngiltere Muharebesi’nin belirleyici gününü kazandı; iki gün sonra Hitler işgali erteledi, ay sonunda da Almanya, İtalya ve Japonya Üçlü Pakt’la birbirine bağlandı."
        },
        events: [
          {
            d: "2–16",
            tags: ["dip", "sea"],
            h: { en: "America edges closer: destroyers for bases, and the draft", tr: "Amerika yaklaşıyor: Üslere karşılık muhripler ve zorunlu askerlik" },
            x: {
              en: "On 2 September Britain and the United States exchanged notes on a deal announced the next day: fifty old American destroyers went to the Royal Navy in return for 99-year leases on base sites in the Bahamas, Jamaica, St Lucia, Trinidad, Antigua and British Guiana, with sites in Newfoundland and Bermuda granted as a gift. The ships were worn out and many needed long refits before they could escort a convoy, but the political meaning was enormous: the neutral United States had openly taken Britain’s side. On 16 September Roosevelt signed the first peacetime draft in American history; on registration day a month later more than 16 million men aged 21 to 35 signed up, and an army of fewer than 200,000 regulars in 1939 began to grow into a mass force.",
              tr: "2 Eylül’de İngiltere ile ABD, ertesi gün duyurulacak bir anlaşma için nota teati etti: elli eski Amerikan muhribi, Bahamalar, Jamaika, St. Lucia, Trinidad, Antigua ve İngiliz Guyanası’ndaki üs alanlarının 99 yıllığına kiralanması karşılığında Kraliyet Donanması’na verildi; Newfoundland ve Bermuda’daki üs alanları ise hediye edildi. Gemiler yıpranmıştı ve çoğu bir konvoya refakat edebilmek için uzun bakımlardan geçmek zorundaydı; ama siyasal anlamı muazzamdı: tarafsız ABD açıkça İngiltere’nin yanında yer almıştı. 16 Eylül’de Roosevelt Amerikan tarihinin barış zamanındaki ilk zorunlu askerlik yasasını imzaladı; bir ay sonraki kayıt gününde 21–35 yaş arasındaki 16 milyonu aşkın erkek kaydoldu ve 1939’da 200.000’den az muvazzaf askeri olan ordu kitlesel bir güce dönüşmeye başladı."
            }
          },
          {
            d: "7",
            tags: ["air", "home"],
            h: { en: "“Black Saturday”: the Blitz begins", tr: "“Kara Cumartesi”: Blitz başlıyor" },
            x: {
              en: "Late on the afternoon of 7 September some 350 bombers, escorted by more than 600 fighters, flew up the Thames and set the docks and the crowded East End ablaze; guided by the fires, more bombers returned throughout the night, killing about 430 Londoners and badly injuring some 1,600. It was the beginning of the Blitz: London was bombed on 57 consecutive nights, and by May 1941 raids on London and other cities would kill more than 40,000 British civilians. When the authorities hesitated to open the Underground as shelters, Londoners simply bought platform tickets and went down; at the peak some 177,000 people slept on the platforms and in the tunnels, though most sheltered at home, in cellars or in garden Anderson shelters.",
              tr: "7 Eylül öğleden sonra geç saatlerde, 600’ü aşkın avcı uçağının eşlik ettiği 350 kadar bombardıman uçağı Thames boyunca ilerleyip limanları ve kalabalık Doğu Yakası’nı (East End) ateşe verdi; yangınların ışığıyla yolunu bulan başka bombardıman uçakları bütün gece geri döndü, 430 kadar Londralıyı öldürüp 1.600 kadarını ağır yaraladı. Blitz başlamıştı: Londra art arda 57 gece bombalandı ve Mayıs 1941’e kadar Londra’ya ve öteki şehirlere yapılan baskınlarda 40.000’i aşkın İngiliz sivil hayatını kaybedecekti. Yetkililer metro istasyonlarını sığınak olarak açmakta tereddüt edince Londralılar peron bileti alıp aşağı indiler; en yoğun dönemde 177.000 kadar kişi peronlarda ve tünellerde uyudu, ama çoğunluk evinde, bodrumlarda ya da bahçelerindeki Anderson sığınaklarında korunuyordu."
            }
          },
          {
            d: "13–16",
            tags: ["med"],
            h: { en: "Italy invades Egypt", tr: "İtalya Mısır’ı işgal ediyor" },
            x: {
              en: "Under pressure from Mussolini, Marshal Rodolfo Graziani’s Tenth Army crossed from Libya into Egypt on 13 September with forces far larger than the British Western Desert Force facing it. After advancing about 100 kilometres in four days to Sidi Barrani, the Italians halted, built a chain of fortified camps and waited for water pipelines, roads and supplies. The pause gave General Archibald Wavell time to prepare a counter-blow — and even at the height of the invasion scare at home, Churchill had sent some 150 tanks round the Cape to reinforce him.",
              tr: "Mussolini’nin baskısıyla Mareşal Rodolfo Graziani’nin 10. Ordusu 13 Eylül’de, karşısındaki İngiliz Batı Çölü Kuvveti’nden çok daha büyük kuvvetlerle Libya’dan Mısır’a geçti. Dört günde 100 kilometre kadar ilerleyip Sidi Barrani’ye varan İtalyanlar orada durdu, bir dizi tahkimatlı kamp kurdu ve su boru hatlarını, yolları ve ikmali beklemeye koyuldu. Bu duraklama General Archibald Wavell’e bir karşı darbe hazırlama fırsatı verdi; üstelik Churchill, yurtta işgal korkusunun doruğa çıktığı günlerde bile onu desteklemek için Ümit Burnu’nu dolaştırarak 150 kadar tank göndermişti."
            }
          },
          {
            d: "15–17",
            tags: ["air", "west"],
            h: { en: "Battle of Britain Day — and Sea Lion postponed", tr: "İngiltere Muharebesi Günü ve Deniz Aslanı’nın ertelenmesi" },
            x: {
              en: "On Sunday 15 September the Luftwaffe sent two massive daylight raids against London, expecting to meet the last exhausted remnants of Fighter Command; instead the bombers were attacked by squadron after squadron, including the five-squadron “Big Wing” from Duxford. Churchill, visiting No. 11 Group’s operations room at Uxbridge that day, watched as every squadron was committed and no reserves remained. The RAF claimed 185 kills; the true German loss was around 60 aircraft against fewer than 30 British fighters, but the blow to the Luftwaffe’s confidence was decisive, and on 17 September Hitler postponed Operation Sea Lion until further notice.",
              tr: "15 Eylül Pazar günü Luftwaffe, Avcı Komutanlığı’nın son bitkin kalıntılarıyla karşılaşacağını umarak Londra’ya iki büyük gündüz baskını düzenledi; oysa bombardıman uçakları, Duxford’dan kalkan beş filoluk “Büyük Kanat” da dahil olmak üzere filo filo saldırıya uğradı. O gün 11. Grup’un Uxbridge’deki harekât odasını ziyaret eden Churchill, bütün filoların havaya kaldırıldığına ve hiçbir yedeğin kalmadığına tanık oldu. RAF 185 düşman uçağı düşürdüğünü ileri sürdü; gerçek Alman kaybı 60 kadar uçak, İngiliz kaybı ise 30’dan az avcıydı. Ama Luftwaffe’nin özgüvenine indirilen darbe belirleyici oldu ve 17 Eylül’de Hitler Deniz Aslanı Harekâtı’nı ikinci bir emre kadar erteledi."
            }
          },
          {
            d: "17",
            tags: ["sea", "home"],
            h: { en: "The sinking of the City of Benares", tr: "City of Benares’in batışı" },
            x: {
              en: "On the night of 17 September, in a gale far out in the Atlantic, U-48 torpedoed the liner City of Benares, which was carrying 90 children to Canada under the government’s overseas evacuation scheme. About 260 of the 400 or so people aboard died, among them 77 of those children; one lifeboat carrying six of the boys was found only after eight days adrift. The disaster ended the official overseas evacuation programme, which had already sent some 2,600 children to Canada, Australia, New Zealand and South Africa.",
              tr: "17 Eylül gecesi, Atlantik’in açıklarında bir fırtınanın ortasında U-48 denizaltısı, hükümetin yurt dışına çocuk tahliye programı kapsamında Kanada’ya 90 çocuk taşıyan City of Benares yolcu gemisini torpilledi. Gemideki 400 kadar kişiden 260 dolayında insan, aralarında bu çocuklardan 77’si, hayatını kaybetti; çocuklardan altısının bulunduğu bir filika ancak sekiz gün sonra bulunabildi. Felaket, o zamana kadar Kanada’ya, Avustralya’ya, Yeni Zelanda’ya ve Güney Afrika’ya 2.600 kadar çocuk göndermiş olan resmî tahliye programına son verdi."
            }
          },
          {
            d: "23–25",
            tags: ["med", "sea"],
            h: { en: "Dakar: de Gaulle’s setback", tr: "Dakar: De Gaulle’ün başarısızlığı" },
            x: {
              en: "A British fleet carrying de Gaulle and a small Free French force appeared off Dakar in French West Africa, hoping that the Vichy colony would rally to him without a fight. Instead the governor refused, shore batteries and the unfinished battleship Richelieu opened fire, and in three days of exchanges the British battleship Resolution was torpedoed by a Vichy submarine and a landing attempt failed; the operation was called off on 25 September. The fiasco damaged de Gaulle’s standing in London and Washington — although Chad, Cameroon and the French Congo had already rallied to Free France at the end of August.",
              tr: "De Gaulle’ü ve küçük bir Özgür Fransız kuvvetini taşıyan bir İngiliz filosu, Vichy’ye bağlı sömürgenin çatışmasız saf değiştireceği umuduyla Fransız Batı Afrikası’ndaki Dakar önlerinde belirdi. Oysa vali teklifi reddetti, kıyı bataryaları ve henüz tamamlanmamış zırhlı Richelieu ateş açtı; üç gün süren karşılıklı atışlarda İngiliz zırhlısı Resolution bir Vichy denizaltısınca torpillendi ve bir çıkarma girişimi başarısız oldu. Harekât 25 Eylül’de iptal edildi. Fiyasko De Gaulle’ün Londra ve Washington’daki itibarını zedeledi; oysa Çad, Kamerun ve Fransız Kongosu Ağustos sonunda Özgür Fransa’nın safına geçmişti."
            }
          },
          {
            d: "24",
            tags: ["hol", "home"],
            h: { en: "Jud Süß: hatred on the screen", tr: "Jud Süß: Beyaz perdede nefret" },
            x: {
              en: "On 24 September the film Jud Süß opened in Berlin after its premiere at the Venice Film Festival. Made under Goebbels’s close supervision by the director Veit Harlan, it twisted the story of Joseph Süß Oppenheimer, an 18th-century Jewish financier executed in Württemberg, into a tale in which a scheming Jew rapes a German woman and is hanged to the crowd’s approval — antisemitic hatred dressed up as costume drama. Some 20 million people saw it, and Himmler ordered the whole SS and police to watch it; together with the pseudo-documentary The Eternal Jew, released in November, it helped prepare the German public to accept the persecution — and later the murder — of Europe’s Jews.",
              tr: "24 Eylül’de Jud Süß (Yahudi Süss) filmi, Venedik Film Festivali’ndeki galasının ardından Berlin’de gösterime girdi. Goebbels’in yakın denetiminde yönetmen Veit Harlan’ın çektiği film, 18. yüzyılda Württemberg’de idam edilen Yahudi maliyeci Joseph Süß Oppenheimer’ın öyküsünü çarpıtarak entrikacı bir Yahudinin bir Alman kadına tecavüz ettiği ve kalabalığın onayı eşliğinde asıldığı bir anlatıya dönüştürüyordu: kostümlü dram kılığına sokulmuş antisemitik bir nefret propagandasıydı bu. Filmi 20 milyon kadar kişi izledi, Himmler de bütün SS ve polis mensuplarının filmi izlemesini emretti. Kasım’da gösterime giren sahte belgesel Ebedî Yahudi (Der ewige Jude) ile birlikte, Alman kamuoyunu Avrupa Yahudilerine yönelik zulmü —ve ardından gelecek katliamı— kabullenmeye hazırladı."
            }
          },
          {
            d: "27",
            tags: ["dip", "pac"],
            h: { en: "The Tripartite Pact", tr: "Üçlü Pakt" },
            x: {
              en: "Five days after Japanese troops, with Vichy’s forced consent, entered northern French Indochina, and a day after Roosevelt announced an embargo on exports of scrap iron and steel to Japan, Germany, Italy and Japan signed the Tripartite Pact in Berlin. The three powers recognised one another’s leadership in building a “new order” in Europe and in “Greater East Asia”, and pledged to assist each other if attacked by a power not yet involved in the European war or the war in China — a warning aimed squarely at the United States; a separate article stated that the pact did not affect their relations with the Soviet Union. Instead of deterring Washington, the pact hardened American opinion against Japan.",
              tr: "Japon birlikleri Vichy’nin zorla alınmış onayıyla kuzey Fransız Çinhindi’ne girdikten beş gün, Roosevelt de Japonya’ya hurda demir ve çelik ihracatına ambargo koyduğunu açıkladıktan bir gün sonra Almanya, İtalya ve Japonya Berlin’de Üçlü Pakt’ı imzaladı. Üç devlet, Avrupa’da ve “Büyük Doğu Asya”da bir “yeni düzen” kurulmasında birbirlerinin önderliğini tanıyor, henüz Avrupa savaşına ya da Çin’deki savaşa katılmamış bir devletin saldırısına uğrarlarsa birbirlerine yardım etmeyi taahhüt ediyordu: bu açıkça ABD’ye yönelik bir uyarıydı. Ayrı bir madde de paktın Sovyetler Birliği ile ilişkilerini etkilemediğini belirtiyordu. Pakt Washington’u caydırmak yerine Amerikan kamuoyunu Japonya’ya karşı daha da sertleştirdi."
            }
          }
        ]
      },
      {
        m: 10,
        title: { en: "“Ohi!” — Greece Says No", tr: "“Ohi!” — Yunanistan “Hayır” Diyor" },
        intro: {
          en: "Hitler toured the south of France in his train, courting Franco and Pétain without winning either over. In Warsaw the Jews were ordered into a ghetto, and on the 28th Mussolini, jealous of German success, invaded Greece — and met a flat refusal.",
          tr: "Hitler özel treniyle güney Fransa’yı dolaşarak Franco’yu ve Pétain’i kazanmaya çalıştı ama ikisini de ikna edemedi. Varşova’da Yahudilere gettoya taşınma emri verildi; ayın 28’inde de Alman başarılarını kıskanan Mussolini Yunanistan’a saldırdı ve kesin bir retle karşılaştı."
        },
        events: [
          {
            d: "2–12",
            tags: ["hol"],
            h: { en: "Warsaw’s Jews ordered into a ghetto", tr: "Varşova Yahudilerine getto emri" },
            x: {
              en: "On 2 October the German governor of the Warsaw district, Ludwig Fischer, ordered the creation of a “Jewish residential district”, and on 12 October — Yom Kippur, the holiest day of the Jewish year — the order was announced by loudspeaker. Within six weeks about 113,000 Poles had to leave the area and some 138,000 Jews had to move in, carrying what they could on handcarts, while the Jewish council was made to pay for the walls. The ghetto would confine some 400,000 people — about 30 percent of the city’s population — in about 2.4 percent of its area.",
              tr: "2 Ekim’de Varşova bölgesinin Alman valisi Ludwig Fischer bir “Yahudi yerleşim bölgesi” kurulmasını emretti; 12 Ekim’de —Yahudi takviminin en kutsal günü Yom Kippur’da— emir hoparlörlerle duyuruldu. Altı hafta içinde yaklaşık 113.000 Polonyalı bölgeyi terk etmek, 138.000 kadar Yahudi ise el arabalarına yükleyebildikleriyle buraya taşınmak zorunda kaldı; duvarların parası da Yahudi konseyine ödetildi. Getto, şehir nüfusunun yüzde 30’u kadarını oluşturan 400.000 dolayında insanı, şehir alanının yalnızca yüzde 2,4’ü kadar bir bölgeye hapsedecekti."
            }
          },
          {
            d: "3–23",
            tags: ["hol", "west"],
            h: { en: "Vichy’s Statute on the Jews; deportations to Gurs", tr: "Vichy’nin Yahudi Statüsü ve Gurs’e sürgün" },
            x: {
              en: "Without any German demand, the Vichy government adopted on 3 October a “Statute on the Jews” that defined Jews by race and barred them from the civil service, the officer corps, teaching, the press, radio and cinema; a law of 4 October allowed prefects to intern foreign Jews in special camps. In Germany, the Nazi governors of Baden and the Saar-Palatinate had some 6,500 Jews — the old, the sick and small children among them — rounded up on 22–23 October and sent across the demarcation line to the camp at Gurs in the Pyrenees, without even consulting Vichy. Hundreds died there that winter of hunger, cold and disease, and most of the survivors were later deported to Auschwitz.",
              tr: "Hiçbir Alman talebi olmadan Vichy hükümeti 3 Ekim’de, Yahudileri ırka göre tanımlayan ve onları devlet memurluğundan, subay kadrosundan, öğretmenlikten, basından, radyodan ve sinemadan men eden bir “Yahudi Statüsü” kabul etti; 4 Ekim tarihli bir yasa da valilere yabancı uyruklu Yahudileri özel kamplarda gözaltına alma yetkisi verdi. Almanya’da ise Baden ile Saar-Pfalz’ın Nazi valileri, aralarında yaşlıların, hastaların ve küçük çocukların da bulunduğu 6.500 kadar Yahudiyi 22–23 Ekim’de toplatıp Vichy’ye danışmadan bile sınır hattının ötesine, Pireneler’deki Gurs kampına gönderdi. O kış yüzlercesi orada açlıktan, soğuktan ve hastalıktan öldü; sağ kalanların çoğu daha sonra Auschwitz’e sürülecekti."
            }
          },
          {
            d: "7–12",
            tags: ["dip", "east"],
            h: { en: "German troops enter Romania", tr: "Alman birlikleri Romanya’ya giriyor" },
            x: {
              en: "At General Antonescu’s request, a German “military mission” — in reality the vanguard of a much larger force — began arriving in Romania in the first half of October, to train the Romanian army and above all to guard the Ploiești oilfields, Germany’s most important source of crude oil. Mussolini learned of it from the newspapers and was furious: on 12 October he told his son-in-law and foreign minister, Count Ciano, that Hitler always confronted him with a fait accompli and that this time he would pay him back in his own coin — Hitler would find out from the papers that Italy had occupied Greece.",
              tr: "General Antonescu’nun isteği üzerine, Ekim’in ilk yarısında Romanya’ya bir Alman “askerî heyeti” gelmeye başladı; aslında çok daha büyük bir kuvvetin öncüsüydü ve görevi Romen ordusunu eğitmek, her şeyden önce de Almanya’nın en önemli ham petrol kaynağı olan Ploieşti petrol bölgesini korumaktı. Gelişmeyi gazetelerden öğrenen Mussolini öfkeden kudurdu: 12 Ekim’de damadı ve dışişleri bakanı Kont Ciano’ya, Hitler’in kendisini hep oldubittiyle karşı karşıya bıraktığını ve bu kez ona aynı şekilde karşılık vereceğini söyledi: Hitler, İtalya’nın Yunanistan’ı işgal ettiğini gazetelerden öğrenecekti."
            }
          },
          {
            d: "18",
            tags: ["asia"],
            h: { en: "The Burma Road reopens", tr: "Burma Yolu yeniden açılıyor" },
            x: {
              en: "Emboldened by the Battle of Britain and by America’s harder line after the Tripartite Pact, Britain refused to extend the three-month closure and reopened the Burma Road on 18 October. Along this mountain road of some 1,100 kilometres from Lashio in Burma to Kunming, trucks once again carried arms and fuel to Chiang Kai-shek’s armies; Japanese aircraft bombed its bridges repeatedly but could not close it. China had been fighting Japan on its own for more than three years, and its cities, above all the wartime capital Chongqing, were being bombed without mercy.",
              tr: "İngiltere Muharebesi’nden cesaret alan ve Üçlü Pakt’tan sonra ABD’nin tutumunun sertleşmesine güvenen İngiltere, üç aylık kapanma süresini uzatmayı reddetti ve 18 Ekim’de Burma Yolu’nu yeniden açtı. Burma’daki Lashio’dan Kunming’e uzanan 1.100 kilometre kadar uzunluktaki bu dağ yolunda kamyonlar yeniden Çan Kay-şek’in ordularına silah ve yakıt taşımaya başladı; Japon uçakları köprülerini defalarca bombaladı ama yolu kapatamadı. Çin üç yılı aşkın bir süredir Japonya’ya karşı tek başına savaşıyordu ve şehirleri, başta savaş dönemi başkenti Chongqing olmak üzere, acımasızca bombalanıyordu."
            }
          },
          {
            d: "22–24",
            tags: ["dip", "west"],
            h: { en: "Hendaye and Montoire: Hitler courts Franco and Pétain", tr: "Hendaye ve Montoire: Hitler, Franco’ya ve Pétain’e kur yapıyor" },
            x: {
              en: "Travelling in his special train, Hitler met Franco at the border station of Hendaye on 23 October, hoping to bring Spain into the war and seize Gibraltar. Franco demanded French Morocco, part of Algeria and massive deliveries of grain, fuel and arms while committing himself to nothing, and Hitler later told Mussolini he would rather have three or four teeth pulled than go through such a meeting again. The next day at Montoire — where he had received Pierre Laval on the 22nd — he shook hands with Marshal Pétain, who accepted the principle of “collaboration”, a word he used himself in a broadcast on 30 October; yet the meeting produced no concrete agreement.",
              tr: "Özel treniyle yolculuk eden Hitler, İspanya’yı savaşa sokup Cebelitarık’ı ele geçirmeyi umarak 23 Ekim’de Hendaye sınır istasyonunda Franco ile görüştü. Franco hiçbir taahhütte bulunmadan Fransız Fas’ını, Cezayir’in bir bölümünü ve büyük miktarda tahıl, yakıt ve silah istedi; Hitler sonradan Mussolini’ye böyle bir görüşmeyi yeniden yaşamaktansa üç dört dişini çektirmeyi yeğleyeceğini söyleyecekti. Ertesi gün Montoire’da —Pierre Laval’i orada 22 Ekim’de kabul etmişti— Mareşal Pétain’in elini sıktı; Pétain “işbirliği” ilkesini kabul etti ve bu sözcüğü 30 Ekim’deki radyo konuşmasında bizzat kullandı. Yine de görüşmeden somut bir anlaşma çıkmadı."
            }
          },
          {
            d: "28",
            tags: ["med"],
            h: { en: "“Ohi!”: Italy invades Greece", tr: "“Ohi!”: İtalya Yunanistan’a saldırıyor" },
            x: {
              en: "At 3 a.m. on 28 October the Italian minister in Athens, Emanuele Grazzi, handed the Greek leader Ioannis Metaxas an ultimatum demanding the right to occupy unspecified “strategic points” in Greece. Metaxas answered in French, “Alors, c’est la guerre” — “Then it is war” — a reply Greeks remember simply as “Ohi!” (“No!”), and 28 October is still a national holiday. Italian troops attacked from Albania at 5.30 a.m., with too few men, at the onset of the autumn rains and in rugged mountains; within two weeks the Greek army, fighting with fierce determination, had stopped them in the Pindus range and along the Kalamas river. Hitler, meeting Mussolini in Florence that very morning, was dismayed by an adventure that threatened to bring British air power into the Balkans, within reach of the Romanian oilfields.",
              tr: "28 Ekim sabahı saat 3’te İtalya’nın Atina elçisi Emanuele Grazzi, Yunanistan’ın lideri İoannis Metaksas’a, İtalya’ya Yunanistan’daki belirsiz “stratejik noktaları” işgal etme hakkı tanınmasını isteyen bir ültimatom verdi. Metaksas Fransızca “Alors, c’est la guerre” —“O hâlde savaş”— diye yanıt verdi; Yunanlılar bu yanıtı kısaca “Ohi!” (“Hayır!”) diye hatırlar ve 28 Ekim bugün de ulusal bayramdır. İtalyan birlikleri saat 5.30’da Arnavutluk’tan saldırıya geçti; ama asker sayısı yetersizdi, sonbahar yağmurları başlamıştı ve arazi sarp dağlardı. İki hafta içinde büyük bir kararlılıkla savaşan Yunan ordusu onları Pindus dağlarında ve Kalamas ırmağı boyunca durdurdu. Tam o sabah Floransa’da Mussolini ile buluşan Hitler, İngiliz hava gücünü Balkanlar’a, Romanya petrol bölgelerinin menziline getirme tehlikesi taşıyan bu maceradan hiç hoşnut değildi."
            }
          },
          {
            d: "31",
            tags: ["air", "home"],
            h: { en: "The Battle of Britain ends; the night Blitz goes on", tr: "İngiltere Muharebesi bitiyor, gece Blitz’i sürüyor" },
            x: {
              en: "By 31 October — the date the British later fixed as the end of the battle — daylight raids had dwindled to fighter-bomber sweeps, and the Luftwaffe had switched to bombing by night, when the RAF’s few night fighters could rarely find their targets. Between 10 July and 31 October Fighter Command lost more than 1,000 aircraft and some 540 aircrew killed; the Luftwaffe lost around 1,900 aircraft and some 2,500 aircrew killed or missing. Hitler had suffered his first defeat — but the Blitz went on, and on 14 October a bomb that burst through into Balham Underground station killed more than 60 people sheltering there.",
              tr: "31 Ekim’e —İngilizlerin sonradan muharebenin bitiş tarihi olarak belirlediği güne— gelindiğinde gündüz baskınları avcı-bombardıman uçaklarının akınlarına inmiş, Luftwaffe de RAF’ın sayıca az gece avcılarının hedef bulmakta zorlandığı gece bombardımanlarına geçmişti. 10 Temmuz–31 Ekim arasında Avcı Komutanlığı 1.000’i aşkın uçak ve 540 kadar ölü hava personeli kaybetti; Luftwaffe’nin kaybı ise 1.900 dolayında uçak ve 2.500 kadar ölü ya da kayıp hava personeliydi. Hitler ilk yenilgisini almıştı; ama Blitz sürüyordu. 14 Ekim’de Balham metro istasyonuna isabet eden bir bomba orada sığınan 60’ı aşkın kişiyi öldürdü."
            }
          }
        ]
      },
      {
        m: 11,
        title: { en: "Taranto and Coventry", tr: "Taranto ve Coventry" },
        intro: {
          en: "Carrier aircraft crippled the Italian fleet in its own harbour, the Greeks drove the invaders back into Albania, and Molotov came to Berlin to divide the world — while German bombers destroyed the heart of Coventry and the Warsaw ghetto was sealed.",
          tr: "Uçak gemisinden kalkan uçaklar İtalyan donanmasını kendi limanında felç etti, Yunanlılar işgalcileri Arnavutluk’a geri sürdü ve Molotov dünyayı paylaşmak için Berlin’e geldi; bu sırada Alman bombardıman uçakları Coventry’nin kalbini yok etti, Varşova gettosu da dış dünyaya kapatıldı."
        },
        events: [
          {
            d: "5",
            tags: ["dip", "home"],
            h: { en: "Roosevelt wins a third term", tr: "Roosevelt üçüncü kez seçiliyor" },
            x: {
              en: "Breaking the tradition, dating back to George Washington, that no president served more than two terms, Franklin D. Roosevelt defeated the Republican Wendell Willkie on 5 November, carrying 38 of the 48 states and winning 449 electoral votes to 82. Both candidates had promised to keep America out of the war — Roosevelt had told a Boston audience that “your boys are not going to be sent into any foreign wars” — but Willkie, too, supported aid to Britain. Freed from electoral constraints, Roosevelt could now move towards far bolder help.",
              tr: "George Washington’dan beri hiçbir başkanın iki dönemden fazla görev yapmaması geleneğini yıkan Franklin D. Roosevelt, 5 Kasım’da Cumhuriyetçi aday Wendell Willkie’yi yendi: 48 eyaletin 38’ini ve 82’ye karşı 449 seçici oyunu kazandı. İki aday da Amerika’yı savaşın dışında tutma sözü vermişti (Roosevelt Boston’da “oğullarınız hiçbir yabancı savaşa gönderilmeyecek” demişti), ama Willkie de İngiltere’ye yardımı destekliyordu. Seçim kaygısından kurtulan Roosevelt artık çok daha cesur bir yardıma yönelebilirdi."
            }
          },
          {
            d: "11–12",
            tags: ["sea", "med"],
            h: { en: "Taranto: the carrier strikes", tr: "Taranto: Uçak gemisinin darbesi" },
            x: {
              en: "On the night of 11–12 November, 21 obsolete Swordfish biplanes from the carrier Illustrious attacked the Italian battle fleet at anchor in Taranto in two waves, dropping torpedoes adapted to run in the harbour’s shallow water. Three battleships were hit: the Littorio and the Caio Duilio were out of action for months, and the Conte di Cavour never sailed again — all for the loss of two aircraft. In a single night half of Italy’s battleship strength had been disabled and the balance of naval power in the Mediterranean had shifted; Japanese naval officers studied the raid closely.",
              tr: "11’i 12 Kasım’a bağlayan gece, uçak gemisi Illustrious’tan kalkan 21 eski Swordfish çift kanatlı uçağı, Taranto limanında demirli İtalyan muharebe filosuna iki dalga hâlinde saldırdı ve limanın sığ sularında çalışacak biçimde uyarlanmış torpiller attı. Üç zırhlı vuruldu: Littorio ile Caio Duilio aylarca hizmet dışı kaldı, Conte di Cavour ise bir daha hiç denize açılamadı; İngilizlerin kaybı yalnızca iki uçaktı. Tek bir gecede İtalya’nın zırhlı gücünün yarısı saf dışı kalmış, Akdeniz’deki deniz dengesi değişmişti; Japon deniz subayları baskını dikkatle inceledi."
            }
          },
          {
            d: "12–13",
            tags: ["dip", "east", "tr"],
            h: { en: "Molotov in Berlin — and the question of the Straits", tr: "Molotov Berlin’de ve Boğazlar meselesi" },
            x: {
              en: "In two days of talks, Hitler and Ribbentrop invited Molotov to join the Tripartite Pact and to share out the British Empire, which Hitler described as a bankrupt estate, pointing the Soviet Union south towards the Persian Gulf and India. Molotov instead pressed for answers about Finland, Romania, Bulgaria and the Turkish Straits, where Moscow wanted bases and a revision of the Montreux regime. On 25 November the Soviet government set out its price for joining the pact — German troops out of Finland, Bulgaria in the Soviet sphere, and bases on the Bosphorus and the Dardanelles — and Hitler never replied: he had already concluded that war with the Soviet Union was inevitable. The Soviet claim on the Straits was exactly what Ankara had feared since Saracoğlu’s visit to Moscow in 1939.",
              tr: "İki gün süren görüşmelerde Hitler ve Ribbentrop, Molotov’u Üçlü Pakt’a katılmaya ve Hitler’in iflas etmiş bir tereke olarak nitelediği Britanya İmparatorluğu’nu paylaşmaya davet ederek Sovyetler Birliği’ni güneye, Basra Körfezi’ne ve Hindistan’a yönlendirmeye çalıştı. Molotov ise ısrarla Finlandiya, Romanya, Bulgaristan ve Moskova’nın üs istediği, Montrö rejiminin değiştirilmesini talep ettiği Türk Boğazları hakkında yanıt istedi. 25 Kasım’da Sovyet hükümeti pakta katılmanın bedelini açıkladı: Alman birlikleri Finlandiya’dan çekilecek, Bulgaristan Sovyet nüfuz alanına girecek, İstanbul ve Çanakkale boğazlarında Sovyet üsleri kurulacaktı. Hitler hiç yanıt vermedi; Sovyetler Birliği ile savaşın kaçınılmaz olduğuna çoktan karar vermişti. Sovyetlerin Boğazlar üzerindeki talebi, Ankara’nın 1939’daki Saracoğlu ziyaretinden beri tam da korktuğu şeydi."
            }
          },
          {
            d: "14–15",
            tags: ["air", "home"],
            h: { en: "Coventry", tr: "Coventry" },
            x: {
              en: "On the moonlit night of 14–15 November some 500 German bombers, guided by radio beams, attacked the Midlands city of Coventry for more than ten hours; they aimed at its aircraft-engine and machine-tool factories but devastated the medieval city centre. About 570 people were killed and more than 800 seriously injured, thousands of homes were destroyed, and St Michael’s Cathedral was reduced to a burnt-out shell. German propaganda coined a new verb, coventrieren — to “coventrate”, to wipe out a city — while the cathedral’s ruins became a symbol of endurance and, after the war, of reconciliation.",
              tr: "14’ü 15 Kasım’a bağlayan mehtaplı gecede, radyo ışınlarıyla yönlendirilen 500 kadar Alman bombardıman uçağı Midlands’ın sanayi şehri Coventry’ye on saati aşkın bir süre saldırdı; hedef uçak motoru ve tezgâh fabrikalarıydı, ama ortaçağdan kalma şehir merkezi yerle bir oldu. 570 kadar kişi öldü, 800’ü aşkın kişi ağır yaralandı, binlerce ev yıkıldı ve St. Michael Katedrali’nden geriye yanmış duvarlarından başka bir şey kalmadı. Alman propagandası yeni bir fiil türetti: coventrieren, yani bir şehri “Coventry’ye çevirmek”, haritadan silmek. Katedralin yıkıntıları ise dayanıklılığın, savaştan sonra da uzlaşmanın simgesi oldu."
            }
          },
          {
            d: "14–22",
            tags: ["med"],
            h: { en: "The Greeks throw the Italians back into Albania", tr: "Yunanlılar İtalyanları Arnavutluk’a geri atıyor" },
            x: {
              en: "Having halted the Italian offensive, General Alexandros Papagos launched a counter-offensive on 14 November. Fighting in freezing mountains, with mules for transport, Greek troops drove the Italians back across the border and on 22 November took Korçë (Koritsa), the main Italian base in south-eastern Albania — a victory celebrated across the Allied world. Mussolini’s humiliation was complete: an army that had expected to reach Athens in a few weeks was now struggling to hold its ground in Albania, and in early December the chief of the general staff, Marshal Badoglio, would resign.",
              tr: "İtalyan taarruzunu durduran General Aleksandros Papagos 14 Kasım’da karşı taarruza geçti. Dondurucu dağlarda, ikmali katırlarla yaparak savaşan Yunan askerleri İtalyanları sınırın öte yanına sürdü ve 22 Kasım’da güneydoğu Arnavutluk’taki başlıca İtalyan üssü Görice’yi (Korçë) aldı: bu zafer bütün Müttefik dünyasında kutlandı. Mussolini’nin aşağılanması tamamlanmıştı: Atina’ya birkaç haftada ulaşmayı bekleyen bir ordu şimdi Arnavutluk’ta tutunabilmek için savaşıyordu; Genelkurmay Başkanı Mareşal Badoglio da Aralık başında istifa edecekti."
            }
          },
          {
            d: "15–16",
            tags: ["hol"],
            h: { en: "The Warsaw ghetto is sealed", tr: "Varşova gettosu kapatılıyor" },
            x: {
              en: "On 15–16 November the Warsaw ghetto was closed: a wall some three metres high, topped with barbed wire and broken glass, cut off around 400,000 Jews — nearly a third of the city’s population — in about 2.4 percent of its area, with an average of more than seven people to a room. Official food rations for Jews were a small fraction of those for Germans or Poles, and smuggling — much of it by children slipping through gaps in the wall — became a matter of survival. In the months that followed, hunger and typhus would kill tens of thousands; the historian Emanuel Ringelblum began secretly collecting the documents of ghetto life that became the Oneg Shabbat archive.",
              tr: "15–16 Kasım’da Varşova gettosu dış dünyaya kapatıldı: tepesi dikenli tel ve kırık camla kaplı, üç metre kadar yüksekliğindeki bir duvar, şehir nüfusunun neredeyse üçte biri olan 400.000 kadar Yahudiyi şehir alanının yüzde 2,4’ü kadar bir bölgeye hapsetti; bir odaya ortalama yedi kişiden fazla düşüyordu. Yahudilere verilen resmî gıda tayını, Almanlarınkinin ve Polonyalılarınkinin küçük bir kesri kadardı; çoğunu duvardaki deliklerden sıyrılıp geçen çocukların yaptığı kaçakçılık bir hayatta kalma meselesine dönüştü. İzleyen aylarda açlık ve tifüs on binlerce can alacaktı; tarihçi Emanuel Ringelblum da getto hayatının belgelerini gizlice toplamaya başladı: bunlar Oneg Şabat arşivi olarak günümüze ulaşacaktı."
            }
          },
          {
            d: "20–24",
            tags: ["dip"],
            h: { en: "Hungary, Romania and Slovakia join the Tripartite Pact", tr: "Macaristan, Romanya ve Slovakya Üçlü Pakt’a katılıyor" },
            x: {
              en: "Hungary signed the Tripartite Pact in Vienna on 20 November, Romania in Berlin on the 23rd and Slovakia on the 24th, binding the Danube basin to the Axis. For Hitler, whose planners were already at work on an attack on the Soviet Union, the new partners meant oil, grain, transit routes and — before long — troops. Bulgaria, courted by both Berlin and Moscow and watched warily by Türkiye, hesitated; Yugoslavia would be pressed next.",
              tr: "Macaristan 20 Kasım’da Viyana’da, Romanya 23 Kasım’da Berlin’de, Slovakya da 24 Kasım’da Üçlü Pakt’ı imzalayarak Tuna havzasını Mihver’e bağladı. Planlamacıları Sovyetler Birliği’ne saldırı üzerinde çalışmaya çoktan başlamış olan Hitler için yeni ortaklar petrol, tahıl, geçiş yolları ve çok geçmeden asker demekti. Hem Berlin’in hem Moskova’nın kur yaptığı, Türkiye’nin de kaygıyla izlediği Bulgaristan tereddüt ediyordu; sırada Yugoslavya vardı."
            }
          },
          {
            d: "20–30",
            tags: ["tr", "home"],
            h: { en: "Türkiye declares martial law in Istanbul, Thrace and the Straits", tr: "İstanbul’da, Trakya’da ve Boğazlar’da sıkıyönetim" },
            x: {
              en: "With Italy at war with Greece, German forces massing in Romania and Berlin courting Bulgaria, the Turkish government declared martial law in late November in Istanbul and the neighbouring provinces of Thrace and the Straits — the regions most exposed to an attack through the Balkans. Military authorities took sweeping powers over the press, public meetings and suspected spies, and the army — large, but short of modern weapons, aircraft and tanks — prepared its defensive lines in Thrace. Martial law would remain in force in Istanbul for years, long after the immediate danger had passed.",
              tr: "İtalya Yunanistan’la savaşırken, Romanya’da Alman kuvvetleri yığılırken ve Berlin Bulgaristan’a kur yaparken Türk hükümeti Kasım sonunda İstanbul’da ve Balkanlar üzerinden gelebilecek bir saldırıya en açık bölgeler olan Trakya ile Boğazlar illerinde sıkıyönetim ilan etti. Askerî makamlar basın, toplantılar ve casusluk şüphelileri üzerinde geniş yetkiler aldı; kalabalık ama modern silah, uçak ve tank bakımından yetersiz olan ordu Trakya’daki savunma hatlarını hazırladı. Sıkıyönetim, ilk tehlike geçtikten çok sonra bile yıllarca İstanbul’da yürürlükte kalacaktı."
            }
          }
        ]
      },
      {
        m: 12,
        title: { en: "The Arsenal of Democracy", tr: "Demokrasinin Cephaneliği" },
        intro: {
          en: "In the Western Desert a small British force routed an Italian army many times its size, while in Berlin Hitler signed the directive for the invasion of the Soviet Union. The year ended with the City of London in flames — and with Roosevelt’s promise that America would be the arsenal of democracy.",
          tr: "Batı Çölü’nde küçük bir İngiliz kuvveti kendisinden kat kat büyük bir İtalyan ordusunu bozguna uğratırken Berlin’de Hitler Sovyetler Birliği’nin işgal direktifini imzaladı. Yıl, alevler içindeki Londra City’si ve Roosevelt’in Amerika’nın demokrasinin cephaneliği olacağı vaadiyle kapandı."
        },
        events: [
          {
            d: "4–8",
            tags: ["med"],
            h: { en: "Greek advance, Italian crisis", tr: "Yunan ilerleyişi, İtalyan krizi" },
            x: {
              en: "The Greek counter-offensive rolled on into southern Albania: Sarandë, which the Italians had renamed Porto Edda in honour of Mussolini’s daughter, fell on 6 December, and Gjirokastër on the 8th. In Rome Marshal Pietro Badoglio resigned as chief of the general staff, blamed by Mussolini for a disaster he had warned against, and General Ugo Cavallero took his place. The winter war in the Albanian mountains, where frostbite killed or maimed thousands on both sides, pinned down much of Italy’s army and forced Hitler to plan a German intervention in the Balkans.",
              tr: "Yunan karşı taarruzu güney Arnavutluk içlerine doğru ilerledi: İtalyanların Mussolini’nin kızının onuruna Porto Edda adını verdiği Sarandë 6 Aralık’ta, Ergiri (Gjirokastër) 8 Aralık’ta düştü. Roma’da Mareşal Pietro Badoglio, Mussolini’nin kendisini bizzat uyarmış olduğu bir felaketten sorumlu tutması üzerine Genelkurmay Başkanlığı’ndan istifa etti; yerine General Ugo Cavallero geçti. Donmanın iki taraftan binlerce askeri öldürdüğü ya da sakat bıraktığı Arnavutluk dağlarındaki kış savaşı, İtalyan ordusunun büyük bölümünü bağladı ve Hitler’i Balkanlar’a bir Alman müdahalesi planlamaya mecbur etti."
            }
          },
          {
            d: "9–11",
            tags: ["med"],
            h: { en: "Operation Compass: an Italian army routed at Sidi Barrani", tr: "Pusula Harekâtı: Sidi Barrani’de bir İtalyan ordusu bozguna uğruyor" },
            x: {
              en: "Planned as a five-day raid, Operation Compass opened at dawn on 9 December, when General Richard O’Connor’s Western Desert Force — some 31,000 men with about 275 tanks — slipped through a gap between the Italian fortified camps south of Sidi Barrani and attacked them from behind. The heavy Matilda tanks, almost impervious to Italian guns, overran the camps one after another, and Sidi Barrani fell on 10 December. By the 11th some 38,000 Italian and Libyan soldiers had been taken prisoner at a cost of fewer than 650 British and Indian casualties, and O’Connor pressed on westwards into Libya.",
              tr: "Beş günlük bir baskın olarak planlanan Pusula Harekâtı 9 Aralık şafağında başladı: General Richard O’Connor’un 31.000 kadar asker ve 275 dolayında tanktan oluşan Batı Çölü Kuvveti, Sidi Barrani’nin güneyindeki tahkimatlı İtalyan kampları arasındaki bir boşluktan sızarak kampları arkadan vurdu. İtalyan toplarının neredeyse hiç işlemediği ağır Matilda tankları kampları birbiri ardına düşürdü ve Sidi Barrani 10 Aralık’ta düştü. 11 Aralık’a kadar 38.000 kadar İtalyan ve Libyalı asker esir alınmıştı; İngiliz ve Hint birliklerinin kaybı ise 650’yi bulmuyordu. O’Connor batıya, Libya içlerine doğru ilerlemeyi sürdürdü."
            }
          },
          {
            d: "12",
            tags: ["tr", "hol"],
            h: { en: "The Salvador disaster in the Sea of Marmara", tr: "Marmara’da Salvador faciası" },
            x: {
              en: "On 12 December the Salvador, a small, overcrowded and barely seaworthy boat that had sailed from Bulgaria with some 300–350 Jewish refugees hoping to reach Palestine, was wrecked in a storm off Silivri in the Sea of Marmara. More than 200 people drowned, many of them children, and Turkish rescuers and villagers pulled survivors from the water. The disaster laid bare the plight of refugees with nowhere to go: British immigration quotas kept the gates of Palestine almost shut, and transit countries, Türkiye among them, admitted only those with onward visas. It was a grim forerunner of the loss of the Struma in the Black Sea in 1942.",
              tr: "12 Aralık’ta, Filistin’e ulaşmayı umut eden 300–350 kadar Yahudi mülteciyle Bulgaristan’dan yola çıkmış, küçük, aşırı yüklü ve denize pek elverişsiz Salvador teknesi Marmara Denizi’nde, Silivri açıklarında bir fırtınada parçalandı. Aralarında çok sayıda çocuğun da bulunduğu 200’ü aşkın insan boğuldu; Türk kurtarıcılar ve köylüler hayatta kalanları sudan çıkardı. Felaket, gidecek yeri olmayan mültecilerin çaresizliğini gözler önüne serdi: İngiliz göç kotaları Filistin’in kapılarını neredeyse kapatmıştı, Türkiye de dahil olmak üzere transit ülkeler yalnızca varış yeri vizesi olanları kabul ediyordu. Bu trajedi, 1942’de Karadeniz’de yaşanacak Struma faciasının acı bir habercisiydi."
            }
          },
          {
            d: "13",
            tags: ["dip", "west"],
            h: { en: "Pétain dismisses Laval", tr: "Pétain, Laval’i görevden alıyor" },
            x: {
              en: "On 13 December Marshal Pétain abruptly dismissed Pierre Laval, the architect of the Montoire meeting, whose eagerness to bargain directly with Berlin alarmed even Vichy’s conservatives, and had him briefly detained. The German ambassador, Otto Abetz, hurried from Paris to secure his release and protested furiously; relations between Vichy and Berlin cooled, and Admiral François Darlan soon emerged as Pétain’s designated heir. Laval would return to power under German pressure in April 1942.",
              tr: "13 Aralık’ta Mareşal Pétain, Montoire görüşmesinin mimarı Pierre Laval’i ansızın görevden aldı ve kısa bir süre gözaltında tutturdu; Laval’in Berlin’le doğrudan pazarlığa girişme hevesi Vichy’nin muhafazakârlarını bile kaygılandırıyordu. Alman büyükelçisi Otto Abetz serbest bırakılmasını sağlamak için Paris’ten apar topar geldi ve sert bir dille protesto etti; Vichy ile Berlin arasındaki ilişkiler soğudu ve Amiral François Darlan kısa sürede Pétain’in veliahdı olarak öne çıktı. Laval, Nisan 1942’de Alman baskısıyla iktidara dönecekti."
            }
          },
          {
            d: "16–17",
            tags: ["air"],
            h: { en: "Mannheim: the RAF’s first area raid", tr: "Mannheim: RAF’ın ilk alan bombardımanı" },
            x: {
              en: "In retaliation for Coventry, and with the War Cabinet’s approval, Bomber Command sent some 130 aircraft against Mannheim on the night of 16–17 December with orders to set the city centre on fire rather than to hit a particular factory — the RAF’s first deliberate “area” attack on a German city. Most of the bombs fell wide and a few dozen people were killed. Reconnaissance photographs soon revealed how inaccurate night bombing was, but the principle that the homes and morale of German industrial workers were a legitimate target had been established, with consequences that would grow terribly over the following years.",
              tr: "Coventry’ye misilleme olarak ve Savaş Kabinesi’nin onayıyla Bombardıman Komutanlığı, 16’yı 17 Aralık’a bağlayan gece 130 kadar uçağı, belirli bir fabrikayı değil şehir merkezini ateşe verme emriyle Mannheim’a gönderdi: RAF’ın bir Alman şehrine yönelik ilk kasıtlı “alan” saldırısıydı bu. Bombaların çoğu hedefin dışına düştü ve birkaç düzine kişi öldü. Keşif fotoğrafları kısa süre sonra gece bombardımanının ne kadar isabetsiz olduğunu ortaya koydu; ama Alman sanayi işçilerinin evlerinin ve moralinin meşru hedef olduğu ilkesi yerleşmişti ve bunun sonuçları izleyen yıllarda korkunç boyutlara ulaşacaktı."
            }
          },
          {
            d: "17–29",
            tags: ["dip", "sci"],
            h: { en: "Lend-Lease is proposed: “the arsenal of democracy”", tr: "Ödünç Verme ve Kiralama önerisi: “Demokrasinin cephaneliği”" },
            x: {
              en: "Churchill had written to Roosevelt that Britain was running out of dollars to pay for American arms. At a press conference on 17 December the President explained his answer with a homely comparison: if your neighbour’s house was on fire, you would lend him your garden hose without haggling over its price, and simply ask for it back once the fire was out. In a fireside chat on 29 December he told Americans that their country “must be the great arsenal of democracy”; the Lend-Lease bill that followed in the new year would let the United States supply Britain, and later the Soviet Union, China and others, with weapons, food and raw materials worth tens of billions of dollars.",
              tr: "Churchill, Roosevelt’e İngiltere’nin Amerikan silahlarını ödeyecek dolarlarının tükenmek üzere olduğunu yazmıştı. Başkan 17 Aralık’taki basın toplantısında yanıtını gündelik bir benzetmeyle anlattı: komşunuzun evi yanarken bahçe hortumunuzu fiyatı üzerine pazarlık etmeden ona ödünç verir, yangın sönünce geri istersiniz. 29 Aralık’taki “ocak başı sohbeti” radyo konuşmasında Amerikalılara ülkelerinin “demokrasinin büyük cephaneliği olması gerektiğini” söyledi; yeni yılda gelecek Ödünç Verme ve Kiralama (Lend-Lease) yasası, ABD’nin İngiltere’ye, daha sonra da Sovyetler Birliği’ne, Çin’e ve başkalarına on milyarlarca dolar değerinde silah, gıda ve hammadde sağlamasının yolunu açacaktı."
            }
          },
          {
            d: "18",
            tags: ["east", "dip"],
            h: { en: "Directive No. 21: Operation Barbarossa", tr: "21 numaralı direktif: Barbarossa Harekâtı" },
            x: {
              en: "On 18 December Hitler signed Directive No. 21, ordering the Wehrmacht to be ready to crush Soviet Russia in a rapid campaign even before the war against Britain was over; preparations were to be complete by 15 May 1941. Armoured spearheads were to destroy the Red Army in western Russia and advance to a line running from the Volga to Arkhangelsk. Five days earlier, Directive No. 20 had ordered Operation Marita, an attack on Greece through Bulgaria to rescue Mussolini and secure the southern flank. The war that would decide the fate of Europe had been set in motion.",
              tr: "18 Aralık’ta Hitler, Wehrmacht’a daha İngiltere ile savaş bitmeden Sovyet Rusya’yı hızlı bir seferle ezmeye hazır olmasını emreden 21 numaralı direktifi imzaladı; hazırlıklar 15 Mayıs 1941’e kadar tamamlanacaktı. Zırhlı öncü kollar Kızıl Ordu’yu batı Rusya’da yok edecek ve Volga’dan Arhangelsk’e uzanan bir hatta ilerleyecekti. Beş gün önce yayımlanan 20 numaralı direktif de Mussolini’yi kurtarmak ve güney kanadını güvenceye almak için Bulgaristan üzerinden Yunanistan’a saldırıyı, Marita Harekâtı’nı emretmişti. Avrupa’nın kaderini belirleyecek savaş harekete geçirilmişti."
            }
          },
          {
            d: "29–30",
            tags: ["air", "home"],
            h: { en: "The Second Great Fire of London", tr: "Londra’nın İkinci Büyük Yangını" },
            x: {
              en: "On the night of Sunday 29 December, German bombers showered the City of London — its offices empty and locked for the holiday weekend — with thousands of incendiary bombs, starting some 1,500 fires; the Thames was at an unusually low tide, and firemen’s hoses ran dry as water mains were hit. Churches that Christopher Wren had built after the Great Fire of 1666 were gutted, the medieval Guildhall was badly damaged, and about 160 people were killed, firemen among them. St Paul’s Cathedral, ringed by flames, survived, saved by its volunteer fire-watchers, and a photograph of its dome rising above the smoke became one of the defining images of the war.",
              tr: "29 Aralık Pazar gecesi Alman bombardıman uçakları, tatil nedeniyle bürolarının boş ve kilitli olduğu Londra City’sine binlerce yangın bombası yağdırdı ve 1.500 kadar yangın çıkardı; Thames alışılmadık ölçüde çekilmişti, su şebekesi de vurulunca itfaiyecilerin hortumları kurudu. Christopher Wren’in 1666 Büyük Yangını’ndan sonra inşa ettiği kiliseler içten yandı, ortaçağdan kalma Guildhall ağır hasar gördü ve aralarında itfaiyecilerin de bulunduğu 160 kadar kişi öldü. Alevlerle çevrili St. Paul Katedrali ise gönüllü yangın gözcülerinin çabasıyla ayakta kaldı; kubbesinin dumanların arasından yükseldiği fotoğraf savaşın simge görüntülerinden biri oldu."
            }
          }
        ]
      }
    ]
  });
})();
