/* WW2 Chronicle — data volume 1941 (months 1–12).
   Figures follow the standard scholarly literature; contested numbers are
   given as ranges. Quotations are limited to documented wording. */
(function () {
  "use strict";
  var W = window.WW2 = window.WW2 || {};
  W.years = W.years || [];

  W.years.push({
    y: 1941,
    title: { en: "The War Becomes a World War", tr: "Savaş Dünya Savaşına Dönüşüyor" },
    intro: {
      en: "In 1941 a European war became a global one. Hitler turned east against the Soviet Union in the largest invasion in history, and behind his armies began the systematic mass murder of Europe’s Jews. In December Japan struck the United States, Britain and the Netherlands across the Pacific, and by the end of the year the Axis faced the combined power of the British Empire, the Soviet Union and the United States.",
      tr: "1941’de bir Avrupa savaşı küresel bir savaşa dönüştü. Hitler, tarihin en büyük istilasıyla doğuya, Sovyetler Birliği’ne yöneldi; ordularının hemen ardından Avrupa Yahudilerinin sistemli biçimde toplu katli başladı. Aralık’ta Japonya Pasifik’in dört bir yanında ABD’ye, Britanya’ya ve Hollanda’ya saldırdı; yıl biterken Mihver, Britanya İmparatorluğu, Sovyetler Birliği ve ABD’nin birleşik gücüyle karşı karşıyaydı."
    },
    months: [

      /* ───────────────────────── JANUARY 1941 ───────────────────────── */
      {
        m: 1,
        title: { en: "Victory in the Desert", tr: "Çölde Zafer" },
        intro: {
          en: "While Britain’s desert army overran Italian Libya, Roosevelt set out the moral case for arming the democracies — and Germany moved south to rescue its faltering ally.",
          tr: "Britanya’nın çöl ordusu İtalyan Libyası’nı silip süpürürken Roosevelt demokrasileri silahlandırmanın ahlaki gerekçesini ortaya koydu; Almanya ise bocalayan müttefikini kurtarmak için güneye yöneldi."
        },
        events: [
          {
            d: "3–5",
            h: { en: "Bardia falls to the Australians", tr: "Bardiya Avustralyalıların eline geçiyor" },
            x: {
              en: "In its first battle, the 6th Australian Division broke into the fortified perimeter of Bardia at dawn on 3 January behind heavy Matilda tanks; by the morning of 5 January the garrison had surrendered. Some 36,000–40,000 Italian soldiers went into captivity, at a cost of 130 Australian dead. Newsreels of endless columns of prisoners made Operation Compass the first undisputed British land victory of the war.",
              tr: "İlk muharebesine giren 6. Avustralya Tümeni, 3 Ocak şafağında ağır Matilda tanklarının ardından Bardiya’nın tahkimatlı hattını yardı; 5 Ocak sabahı garnizon teslim olmuştu. 36.000–40.000 kadar İtalyan askeri esir düştü; Avustralyalıların kaybı 130 ölüydü. Bitmek bilmeyen esir kafileleri gösteren haber filmleri, Pusula Harekâtı’nı savaşın tartışmasız ilk İngiliz kara zaferi hâline getirdi."
            },
            tags: ["med"]
          },
          {
            d: "6",
            h: { en: "Roosevelt’s “Four Freedoms”", tr: "Roosevelt’in “Dört Özgürlük”ü" },
            x: {
              en: "In his State of the Union address Roosevelt asked Congress for massive aid to the nations fighting the Axis and named four freedoms to be secured “everywhere in the world”: freedom of speech and expression, freedom of worship, freedom from want and freedom from fear. On 10 January the Lend-Lease bill was introduced as H.R. 1776 — a number chosen with intent. An arms policy had become a statement of war aims, eleven months before the United States itself was at war.",
              tr: "Roosevelt, Kongre’ye yaptığı yıllık konuşmada Mihver’e karşı savaşan ülkelere büyük çaplı yardım istedi ve “dünyanın her yerinde” güvence altına alınması gereken dört özgürlüğü saydı: ifade özgürlüğü, inanç özgürlüğü, yoksulluktan kurtuluş ve korkudan kurtuluş. 10 Ocak’ta Ödünç Verme ve Kiralama (Lend-Lease) yasa tasarısı, bilinçli olarak seçilmiş H.R. 1776 numarasıyla Meclis’e sunuldu. ABD savaşa girmeden on bir ay önce, bir silah politikası savaş amaçlarının ilanına dönüşmüştü."
            },
            tags: ["dip", "home"]
          },
          {
            d: "10",
            h: { en: "Stukas over Malta: the Illustrious blitz", tr: "Malta semalarında Stukalar: Illustrious’a saldırı" },
            x: {
              en: "Dive-bombers of the German X Fliegerkorps, newly transferred to Sicily, caught the carrier HMS Illustrious escorting the Operation Excess convoys west of Malta and struck her with six heavy bombs, killing some 126 of her crew. She limped into Valletta’s Grand Harbour, where the Luftwaffe hunted her for two weeks before she slipped away to Alexandria and eventually to repairs in the United States. German air power had arrived in the Mediterranean — the first sign that Berlin would take over Italy’s war.",
              tr: "Sicilya’ya yeni kaydırılan Alman X. Hava Kolordusu’nun pike bombardıman uçakları, Excess Harekâtı konvoylarına eşlik eden HMS Illustrious uçak gemisini Malta’nın batısında yakaladı; altı ağır bomba isabet etti ve mürettebattan 126 kadar kişi öldü. Gemi güçlükle Valletta’daki Büyük Liman’a sığındı; Luftwaffe iki hafta boyunca peşini bırakmadı, ama Illustrious sonunda İskenderiye’ye, oradan da onarım için ABD’ye kaçmayı başardı. Alman hava gücü Akdeniz’e gelmişti: Berlin’in İtalya’nın savaşını devralacağının ilk işaretiydi bu."
            },
            tags: ["sea", "air", "med"]
          },
          {
            d: "19–20",
            h: { en: "Mussolini at the Berghof: Axis frictions", tr: "Mussolini Berghof’ta: Mihver’de sürtüşmeler" },
            x: {
              en: "Mussolini came to Hitler’s mountain retreat humbled, his armies thrown back in Albania and routed in Libya. Hitler, who had already ordered German help in Directive No. 22 of 11 January, promised an armoured blocking force for Tripolitania and troops for the Balkans — ending Italy’s dream of a ‘parallel war’ of its own. Ten days earlier Berlin and Moscow had signed new frontier and trade agreements, yet beneath the surface the Axis and the Soviet Union were already competing for Bulgaria and the Straits.",
              tr: "Mussolini, ordularının Arnavutluk’ta geri püskürtülmesi ve Libya’da bozguna uğramasının ardından Hitler’in dağ evine boynu bükük geldi. 11 Ocak tarihli 22 No’lu Direktif’le Alman yardımını zaten emretmiş olan Hitler, Trablusgarp için zırhlı bir önleme kuvveti ve Balkanlar için asker sözü verdi; İtalya’nın kendine ait bir “paralel savaş” hayali böylece sona erdi. On gün önce Berlin ile Moskova yeni sınır ve ticaret anlaşmaları imzalamıştı; ama perde arkasında Mihver ile Sovyetler Birliği, Bulgaristan ve Boğazlar üzerinde çoktan rekabete girmişti."
            },
            tags: ["dip"]
          },
          {
            d: "19–20",
            h: { en: "The Emperor returns to Ethiopia", tr: "İmparator Etiyopya’ya dönüyor" },
            x: {
              en: "British and Indian troops advancing from the Sudan retook Kassala on 19 January and pushed into Eritrea towards the mountain fortress of Keren. The next day Emperor Haile Selassie crossed the frontier into Ethiopia with Gideon Force, a guerrilla column led by Major Orde Wingate, five years after Mussolini’s invasion had driven him into exile. Cut off from Italy since June 1940, Mussolini’s East African empire was now attacked from three sides.",
              tr: "Sudan’dan ilerleyen İngiliz ve Hint birlikleri 19 Ocak’ta Kassala’yı geri aldı ve Keren’in dağ kalesine doğru Eritre’ye girdi. Ertesi gün İmparator Hayle Selasiye, Binbaşı Orde Wingate’in yönettiği Gideon Kuvveti adlı gerilla koluyla sınırı geçip Etiyopya’ya girdi; Mussolini’nin istilası onu sürgüne göndereli beş yıl olmuştu. Haziran 1940’tan beri anavatandan kopuk olan İtalyan Doğu Afrikası artık üç yönden saldırı altındaydı."
            },
            tags: ["med", "dip"]
          },
          {
            d: "21–23",
            h: { en: "Rebellion and pogrom in Bucharest", tr: "Bükreş’te isyan ve pogrom" },
            x: {
              en: "When General Ion Antonescu moved to curb his partners in power, the fascist Iron Guard — the ‘Legionnaires’ — rose in revolt in Bucharest. For three days Legionnaire squads rampaged through the Jewish districts, burning synagogues and shops and murdering some 125 Jews, several of them at the city abattoir. Antonescu crushed the rising with the army, with Hitler’s approval — Berlin wanted order in its oil supplier more than ideological kinship — and about 9,000 Legionnaires were imprisoned.",
              tr: "General Ion Antonescu iktidar ortaklarının gücünü kırmaya kalkışınca faşist Demir Muhafızlar, yani “Lejyonerler”, Bükreş’te ayaklandı. Üç gün boyunca Lejyoner çeteleri Yahudi mahallelerinde terör estirdi; sinagogları ve dükkânları yaktı, bir kısmı şehir mezbahasında olmak üzere 125 kadar Yahudiyi katletti. Antonescu isyanı orduyla ve Hitler’in onayıyla bastırdı; Berlin, petrol tedarikçisinde ideolojik yakınlıktan çok düzen istiyordu. Yaklaşık 9.000 Lejyoner hapse atıldı."
            },
            tags: ["hol", "dip"]
          },
          {
            d: "22",
            h: { en: "Tobruk taken", tr: "Tobruk alınıyor" },
            x: {
              en: "Australian and British troops stormed Tobruk’s 50-kilometre perimeter on 21 January and took the port the next day, with some 25,000 prisoners. Its harbour, soon to be the most fought-over anchorage in North Africa, gave the Western Desert Force a supply base well inside Libya. Derna fell on 30 January as the remnants of the Italian 10th Army fell back through the green hills of the Jebel Akhdar.",
              tr: "Avustralyalı ve İngiliz birlikleri 21 Ocak’ta Tobruk’un 50 kilometrelik savunma hattına saldırdı ve ertesi gün limanı, 25.000 kadar esirle birlikte ele geçirdi. Kısa süre sonra Kuzey Afrika’nın en çok çekişilen demir yeri olacak bu liman, Batı Çölü Kuvveti’ne Libya’nın içlerinde bir ikmal üssü kazandırdı. İtalyan 10. Ordusu’nun artıkları Cebel-i Ahdar’ın yeşil tepeleri arasından çekilirken Derne de 30 Ocak’ta düştü."
            },
            tags: ["med"]
          }
        ]
      },

      /* ───────────────────────── FEBRUARY 1941 ───────────────────────── */
      {
        m: 2,
        title: { en: "Enter Rommel", tr: "Sahneye Rommel Çıkıyor" },
        intro: {
          en: "Italy’s army in Libya was annihilated at Beda Fomm — but Britain turned towards Greece just as the first German troops and their commander landed in Tripoli.",
          tr: "Libya’daki İtalyan ordusu Beda Fomm’da yok edildi; ama tam da ilk Alman birlikleri ve komutanları Trablus’a ayak basarken Britanya yüzünü Yunanistan’a çevirdi."
        },
        events: [
          {
            d: "5–7",
            h: { en: "Beda Fomm: the Italian 10th Army destroyed", tr: "Beda Fomm: İtalyan 10. Ordusu yok ediliyor" },
            x: {
              en: "Racing across the open desert south of the Jebel Akhdar, a small British force cut the coast road at Beda Fomm on 5 February, just ahead of the retreating Italian 10th Army. For two days Italian columns battered at the roadblock while Australian troops entered Benghazi on 6 February; on 7 February the 10th Army surrendered, and General O’Connor signalled Wavell: “Fox killed in the open.” In two months Operation Compass had taken some 130,000 prisoners, 420 tanks and 845 guns, for fewer than 2,000 British and Commonwealth casualties.",
              tr: "Cebel-i Ahdar’ın güneyindeki açık çölü baştan başa geçen küçük bir İngiliz kuvveti, 5 Şubat’ta geri çekilen İtalyan 10. Ordusu’nun hemen önünde, Beda Fomm’da sahil yolunu kesti. İtalyan kolları iki gün boyunca bu barikata yüklenirken Avustralyalılar 6 Şubat’ta Bingazi’ye girdi; 7 Şubat’ta 10. Ordu teslim oldu ve General O’Connor, Wavell’e “Tilki açık arazide vuruldu” diye telsiz çekti. Pusula Harekâtı iki ayda 2.000’den az kayıpla 130.000 kadar esir, 420 tank ve 845 top ele geçirmişti."
            },
            tags: ["med"]
          },
          {
            d: "8–9",
            h: { en: "Halt at El Agheila: Greece comes first", tr: "El Agheila’da duruş: öncelik Yunanistan’ın" },
            x: {
              en: "British armoured cars reached El Agheila on the Gulf of Sirte, the gateway to Tripolitania — and there the advance stopped. Fearing a German move into the Balkans, London ordered Wavell to strip Cyrenaica of his best units and prepare an expeditionary force for Greece, which Britain had guaranteed in 1939. Historians still debate the choice: Tripoli might have fallen within weeks, yet within weeks Rommel was there instead.",
              tr: "İngiliz zırhlı otomobilleri Sirte Körfezi’nde, Trablusgarp’ın kapısı sayılan El Agheila’ya ulaştı ve ilerleyiş orada durdu. Almanların Balkanlara yöneleceğinden korkan Londra, Wavell’e Sirenayka’daki en iyi birliklerini çekmesini ve 1939’da güvence verdiği Yunanistan için bir sefer kuvveti hazırlamasını emretti. Tarihçiler bu tercihi hâlâ tartışıyor: Trablus birkaç hafta içinde düşebilirdi; oysa birkaç hafta sonra oraya gelen Rommel oldu."
            },
            tags: ["med", "dip"]
          },
          {
            d: "9",
            h: { en: "“Give us the tools”", tr: "“Bize araçları verin”" },
            x: {
              en: "As Congress debated Lend-Lease, Churchill used a world broadcast to speak over the heads of the isolationists to Roosevelt and the American public: “Give us the tools, and we will finish the job.” The same morning, Force H steamed into the Gulf of Genoa and shelled the port and its shipyards, a gesture meant to show Italians that their coast was not safe. The line was rhetoric — Britain alone could not win — but it made aid, not American soldiers, the question of the hour.",
              tr: "Kongre Lend-Lease’i tartışırken Churchill bir dünya yayınında yalnızcılara aldırmadan doğrudan Roosevelt’e ve Amerikan kamuoyuna seslendi: “Bize araçları verin, işi biz bitiririz.” Aynı sabah H Kuvveti Cenova Körfezi’ne girip limanı ve tersaneleri topa tuttu; amaç İtalyanlara kıyılarının güvende olmadığını göstermekti. Söz bir retorikti —Britanya tek başına kazanamazdı— ama günün sorusunu Amerikan askerleri değil, Amerikan yardımı hâline getirdi."
            },
            tags: ["dip", "sea"]
          },
          {
            d: "12",
            h: { en: "Rommel lands in Tripoli", tr: "Rommel Trablus’ta" },
            x: {
              en: "Lieutenant-General Erwin Rommel, the panzer commander of the 1940 French campaign, flew into Tripoli on 12 February with orders to hold Tripolitania; the first units of the 5th Light Division followed on 14 February and were rushed to the front east of Sirte. His command, soon named the Deutsches Afrikakorps, was intended as a mere blocking force. Rommel read his orders as licence to attack, and within six weeks he did.",
              tr: "1940 Fransa seferinin panzer komutanı Korgeneral Erwin Rommel, Trablusgarp’ı tutma emriyle 12 Şubat’ta Trablus’a indi; 5. Hafif Tümen’in ilk birlikleri 14 Şubat’ta geldi ve hemen Sirte’nin doğusundaki cepheye sevk edildi. Kısa süre sonra Alman Afrika Kolordusu adını alacak bu kuvvet yalnızca bir önleme gücü olarak düşünülmüştü. Rommel ise emirlerini saldırı izni olarak okudu ve altı hafta içinde saldırdı."
            },
            tags: ["med"]
          },
          {
            d: "12",
            h: { en: "Penicillin’s first patient", tr: "Penisilinin ilk hastası" },
            x: {
              en: "In Oxford, Howard Florey’s team gave the first injection of purified penicillin to a patient: Albert Alexander, a 43-year-old policeman dying of a spreading infection. He rallied within days, but the tiny supply ran out — the team even recovered the drug from his urine — and he died in March. The failure proved the drug worked; the problem was production, and that summer Florey and Norman Heatley flew to the United States to find it.",
              tr: "Oxford’da Howard Florey’nin ekibi saflaştırılmış penisilini ilk kez bir hastaya enjekte etti: yayılan bir enfeksiyon yüzünden ölmek üzere olan 43 yaşındaki polis memuru Albert Alexander’a. Hasta birkaç günde toparlandı, ama avuç içi kadar stok tükendi —ekip ilacı hastanın idrarından bile geri kazanmaya çalıştı— ve Alexander Mart’ta öldü. Başarısızlık ilacın işe yaradığını kanıtlamıştı; mesele üretimdi. O yaz Florey ile Norman Heatley çözümü bulmak için ABD’ye uçtu."
            },
            tags: ["sci"]
          },
          {
            d: "17",
            h: { en: "Türkiye and Bulgaria sign a non-aggression declaration", tr: "Türkiye ile Bulgaristan saldırmazlık beyannamesi imzalıyor" },
            x: {
              en: "In Ankara, Türkiye and Bulgaria signed a declaration reaffirming non-aggression between them. For Sofia, already negotiating its entry into the Axis, it removed the danger of Turkish intervention; for Ankara, determined not to be dragged into a Balkan war it could not win, it bought time. London, which had hoped Türkiye would help deter a German advance, was dismayed — German troops crossed the Danube into Bulgaria less than two weeks later.",
              tr: "Ankara’da Türkiye ile Bulgaristan aralarındaki saldırmazlığı teyit eden bir beyanname imzaladı. Mihver’e katılmak için çoktan pazarlığa girişmiş olan Sofya için bu, Türk müdahalesi tehlikesini ortadan kaldırıyordu; kazanamayacağı bir Balkan savaşına sürüklenmemeye kararlı Ankara içinse zaman kazandırıyordu. Türkiye’nin bir Alman ilerleyişini caydırmaya yardım edeceğini uman Londra hayal kırıklığına uğradı: iki hafta geçmeden Alman birlikleri Tuna’yı aşıp Bulgaristan’a girdi."
            },
            tags: ["tr", "dip"]
          },
          {
            d: "25–26",
            h: { en: "The February Strike in Amsterdam", tr: "Amsterdam’da Şubat Grevi" },
            x: {
              en: "After German police seized 425 young Jewish men in Amsterdam’s Jewish quarter on 22–23 February, the outlawed Communist Party called a general strike. On 25 February the trams stopped, shipyards and offices emptied, and the stoppage spread to neighbouring towns — the only mass protest by non-Jews against the persecution of the Jews in occupied Europe. It was crushed within days; the hostages were sent to Buchenwald and Mauthausen, where almost all were dead within a year.",
              tr: "Alman polisi 22–23 Şubat’ta Amsterdam’ın Yahudi mahallesinde 425 genç Yahudi erkeği yakalayınca yasadışı Komünist Parti genel grev çağrısı yaptı. 25 Şubat’ta tramvaylar durdu, tersaneler ve bürolar boşaldı, grev çevre kentlere yayıldı: işgal altındaki Avrupa’da Yahudilere yönelik zulme karşı Yahudi olmayanların yaptığı tek kitlesel protestoydu bu. Grev birkaç gün içinde ezildi; rehineler Buchenwald ve Mauthausen’e gönderildi, neredeyse hiçbiri bir yıl sonrasını göremedi."
            },
            tags: ["hol", "west"]
          }
        ]
      },

      /* ───────────────────────── MARCH 1941 ───────────────────────── */
      {
        m: 3,
        title: { en: "The Balkan Gamble", tr: "Balkan Kumarı" },
        intro: {
          en: "The United States became the arsenal of the democracies in law, Bulgaria and Yugoslavia were drawn into the Axis — and in Belgrade a coup undid it all in a single night.",
          tr: "ABD yasal olarak demokrasilerin cephaneliği oldu, Bulgaristan ve Yugoslavya Mihver’e çekildi; Belgrad’da ise bir darbe hepsini tek gecede altüst etti."
        },
        events: [
          {
            d: "1–2",
            h: { en: "Bulgaria joins the Axis", tr: "Bulgaristan Mihver’e katılıyor" },
            x: {
              en: "In Vienna’s Belvedere Palace — where the Second Vienna Award had carved up Transylvania the previous August — Bulgarian prime minister Bogdan Filov signed the Tripartite Pact on 1 March. That night German engineers bridged the Danube, and the 12th Army moved into Bulgaria to stand on the frontiers of Greece and Türkiye. Moscow protested and Britain broke off relations, but Sofia had chosen: German protection in exchange for the promise of Macedonia and Thrace.",
              tr: "Viyana’daki Belvedere Sarayı’nda —bir önceki Ağustos’ta İkinci Viyana Hakemliği’nin Transilvanya’yı bölüştürdüğü yerde— Bulgaristan Başbakanı Bogdan Filov 1 Mart’ta Üçlü Pakt’ı imzaladı. O gece Alman istihkâmcılar Tuna üzerine köprü kurdu ve 12. Ordu, Yunanistan ve Türkiye sınırlarına dayanmak üzere Bulgaristan’a girdi. Moskova protesto etti, Britanya ilişkilerini kesti; ama Sofya seçimini yapmıştı: Makedonya ve Trakya vaadi karşılığında Alman himayesi."
            },
            tags: ["dip"]
          },
          {
            d: "1",
            h: { en: "Himmler orders Auschwitz enlarged", tr: "Himmler Auschwitz’in genişletilmesini emrediyor" },
            x: {
              en: "On his first visit to Auschwitz, Heinrich Himmler ordered the camp enlarged to hold 30,000 prisoners and a second camp built at nearby Brzezinka — Birkenau — for 100,000 prisoners of war. He also promised prisoner labour to the chemical giant IG Farben, which was planning a synthetic rubber and fuel plant at Monowitz. Still chiefly a concentration camp for Polish political prisoners, Auschwitz was becoming a vast complex whose purpose would soon change.",
              tr: "Heinrich Himmler, Auschwitz’e yaptığı ilk ziyarette kampın 30.000 mahkûm alacak şekilde büyütülmesini ve yakındaki Brzezinka’da —Birkenau’da— 100.000 savaş esiri için ikinci bir kamp kurulmasını emretti. Monowitz’de sentetik kauçuk ve yakıt tesisi planlayan kimya devi IG Farben’e de mahkûm emeği sözü verdi. O sırada hâlâ esas olarak Polonyalı siyasi tutuklular için bir toplama kampı olan Auschwitz, amacı yakında değişecek devasa bir komplekse dönüşüyordu."
            },
            tags: ["hol"]
          },
          {
            d: "4",
            h: { en: "The Lofoten raid and the Enigma rotors", tr: "Lofoten baskını ve Enigma rotorları" },
            x: {
              en: "British commandos and Norwegian troops raided the Lofoten Islands, destroying fish-oil factories, sinking shipping and bringing home some 300 volunteers for the Free Norwegian forces. Aboard the German armed trawler Krebs a boarding party found spare rotor wheels for the naval Enigma machine and key documents. The haul helped Bletchley Park read German naval signals for weeks at a time — an early victory in the hidden war of intelligence.",
              tr: "İngiliz komandolar ve Norveçli askerler Lofoten Adaları’na baskın düzenleyerek balık yağı fabrikalarını tahrip etti, gemileri batırdı ve Hür Norveç kuvvetlerine katılmak isteyen 300 kadar gönüllüyü yanlarında getirdi. Alman silahlı balıkçı gemisi Krebs’e çıkan bir müfreze, deniz Enigma makinesinin yedek rotorlarını ve şifre belgelerini ele geçirdi. Bu ganimet, Bletchley Park’ın Alman deniz telsiz trafiğini haftalarca okumasını sağladı: istihbaratın görünmeyen savaşında erken bir zaferdi."
            },
            tags: ["sea", "sci"]
          },
          {
            d: "4–24",
            h: { en: "Hitler writes to İnönü; Moscow pledges neutrality", tr: "Hitler İnönü’ye yazıyor; Moskova tarafsızlık taahhüt ediyor" },
            x: {
              en: "On 4 March Ambassador Franz von Papen handed President İsmet İnönü a personal letter from Hitler: German troops in Bulgaria, it said, were not aimed at Türkiye and would stay well back from its frontier, and it hinted at a pact of friendship. İnönü replied on 12 March with courteous assurances and no commitments. On 24 March Moscow and Ankara published a joint declaration that if either were attacked the other would remain neutral — a Soviet promise not to exploit a German–Turkish war, which strengthened Ankara’s hand in the balancing act İnönü would pursue for the rest of the war.",
              tr: "Büyükelçi Franz von Papen 4 Mart’ta Cumhurbaşkanı İsmet İnönü’ye Hitler’in kişisel bir mektubunu verdi: Bulgaristan’daki Alman birliklerinin Türkiye’yi hedef almadığı, sınırdan epey uzakta tutulacağı yazıyor, bir dostluk paktına da ima ediliyordu. İnönü 12 Mart’ta nazik güvencelerle ama hiçbir taahhütte bulunmadan yanıt verdi. 24 Mart’ta Moskova ile Ankara, taraflardan birine saldırılırsa ötekinin tarafsız kalacağını bildiren ortak bir deklarasyon yayımladı. Sovyetlerin olası bir Alman–Türk savaşından yararlanmayacağı anlamına gelen bu söz, İnönü’nün savaş boyunca sürdüreceği denge siyasetinde Ankara’nın elini güçlendirdi."
            },
            tags: ["tr", "dip"]
          },
          {
            d: "7–17",
            h: { en: "The U-boat aces fall", tr: "Denizaltı asları düşüyor" },
            x: {
              en: "Within ten days the U-boat arm lost its three most celebrated commanders. Günther Prien’s U-47, which had sunk the battleship Royal Oak inside Scapa Flow in 1939, vanished with all hands around 7 March; on 17 March the escorts of convoy HX 112 destroyed U-100, killing Joachim Schepke, and forced Otto Kretschmer’s U-99 to the surface, taking him prisoner. Better-trained escort groups and the first ship-borne radar sets were starting to tell, though the Battle of the Atlantic was far from won.",
              tr: "Denizaltı filosu on gün içinde en ünlü üç komutanını kaybetti. 1939’da Scapa Flow’un içinde Royal Oak zırhlısını batıran Günther Prien’in U-47’si 7 Mart dolaylarında bütün mürettebatıyla birlikte kayboldu; 17 Mart’ta HX 112 konvoyunun refakat gemileri U-100’ü batırarak Joachim Schepke’yi öldürdü, Otto Kretschmer’in U-99’unu da su yüzüne çıkmaya zorlayıp komutanını esir aldı. Daha iyi eğitilmiş refakat grupları ve gemilere takılan ilk radarlar etkisini göstermeye başlamıştı; yine de Atlantik Muharebesi kazanılmaktan çok uzaktı."
            },
            tags: ["sea"]
          },
          {
            d: "11",
            h: { en: "Lend-Lease becomes law", tr: "Lend-Lease yasalaşıyor" },
            x: {
              en: "Roosevelt signed the Lend-Lease Act, empowering him to sell, lend or lease war material to any country whose defence he deemed vital to that of the United States; Congress voted a first $7 billion before the month was out. Britain, whose dollar reserves were nearly exhausted, could now keep buying without paying. By 1945 Lend-Lease aid totalled some $50 billion, most of it to the British Commonwealth and the Soviet Union.",
              tr: "Roosevelt, savunmasını ABD’nin savunması için hayati saydığı her ülkeye savaş malzemesi satma, ödünç verme ya da kiralama yetkisi tanıyan Lend-Lease Yasası’nı imzaladı; Kongre ay bitmeden ilk 7 milyar doları onayladı. Dolar rezervleri tükenmek üzere olan Britanya artık ödeme yapmadan alım sürdürebilecekti. 1945’e kadar Lend-Lease yardımı, büyük kısmı Britanya Milletler Topluluğu’na ve Sovyetler Birliği’ne olmak üzere 50 milyar dolar civarına ulaştı."
            },
            tags: ["dip", "home"]
          },
          {
            d: "25–27",
            h: { en: "Yugoslavia signs — and a coup in Belgrade", tr: "Yugoslavya imzalıyor, Belgrad’da darbe" },
            x: {
              en: "Under heavy pressure, the Yugoslav government signed the Tripartite Pact in Vienna on 25 March. Two days later air force officers led by General Dušan Simović overthrew the regency of Prince Paul and declared the 17-year-old Peter II of age, while crowds in Belgrade chanted “Better war than the pact!” Hitler took the coup as a personal affront and issued Directive No. 25 the same day: Yugoslavia, whatever assurances its new rulers gave, was to be crushed militarily and as a state, and Belgrade bombed.",
              tr: "Yoğun baskı altındaki Yugoslav hükümeti 25 Mart’ta Viyana’da Üçlü Pakt’ı imzaladı. İki gün sonra General Dušan Simović önderliğindeki hava kuvvetleri subayları Prens Paul’ün naipliğini devirip 17 yaşındaki II. Petar’ı reşit ilan etti; Belgrad’da kalabalıklar “Pakt yerine savaş!” diye haykırıyordu. Darbeyi kişisel bir hakaret sayan Hitler aynı gün 25 No’lu Direktif’i yayımladı: Yeni yönetim ne güvence verirse versin Yugoslavya askerî açıdan ve bir devlet olarak ezilecek, Belgrad bombalanacaktı."
            },
            tags: ["dip"]
          },
          {
            d: "28–29",
            h: { en: "Night action off Cape Matapan", tr: "Matapan Burnu açıklarında gece muharebesi" },
            x: {
              en: "Forewarned by British decrypts of Italian signals, Admiral Cunningham’s Mediterranean Fleet intercepted an Italian force south of Greece. Torpedo aircraft from HMS Formidable damaged the battleship Vittorio Veneto and crippled the heavy cruiser Pola; when her sister ships Zara and Fiume turned back after dark to help her, three British battleships, guided by radar, destroyed them at point-blank range together with two destroyers. Some 2,300 Italian sailors died, and the Regia Marina never again sought a fleet action in the eastern Mediterranean.",
              tr: "İtalyan telsiz trafiğinin İngilizlerce çözülmesiyle önceden uyarılan Amiral Cunningham’ın Akdeniz Filosu, Yunanistan’ın güneyinde bir İtalyan kuvvetinin yolunu kesti. HMS Formidable’dan kalkan torpido uçakları Vittorio Veneto zırhlısını hasara uğrattı, ağır kruvazör Pola’yı da hareketsiz bıraktı; karanlık çöktükten sonra kardeş gemileri Zara ve Fiume ona yardım için geri dönünce, radarla yönlendirilen üç İngiliz zırhlısı onları iki muhriple birlikte adeta namlu dibinden ateşle yok etti. 2.300 kadar İtalyan denizci öldü; Regia Marina bir daha doğu Akdeniz’de filo muharebesi aramadı."
            },
            tags: ["sea", "med"]
          }
        ]
      },

      /* ───────────────────────── APRIL 1941 ───────────────────────── */
      {
        m: 4,
        title: { en: "Blitzkrieg in the Balkans", tr: "Balkanlarda Yıldırım Savaşı" },
        intro: {
          en: "In three weeks Germany overran Yugoslavia and Greece, Rommel drove the British back to the Egyptian frontier, and in Baghdad and Zagreb new regimes opened the door to war and terror.",
          tr: "Almanya üç haftada Yugoslavya’yı ve Yunanistan’ı çiğnedi, Rommel İngilizleri Mısır sınırına kadar geri sürdü; Bağdat’ta ve Zagreb’de kurulan yeni rejimler ise savaşa ve teröre kapı araladı."
        },
        events: [
          {
            d: "1–3",
            h: { en: "The Golden Square seizes Baghdad", tr: "Altın Kare Bağdat’ı ele geçiriyor" },
            x: {
              en: "On 1 April a group of pan-Arab nationalist officers, the ‘Golden Square’, took power in Baghdad; the pro-British regent Abd al-Ilah fled, and on 3 April Rashid Ali al-Gaylani became head of a ‘National Defence’ government. The new regime looked to Berlin and Rome for arms, threatening the Kirkuk oilfields, the pipeline to Haifa and Britain’s air route to India. London began landing Indian troops at Basra on 18 April, and a clash became inevitable.",
              tr: "1 Nisan’da “Altın Kare” diye bilinen Arap milliyetçisi subaylar Bağdat’ta yönetimi ele geçirdi; İngiliz yanlısı naip Abdülilah kaçtı ve 3 Nisan’da Reşit Ali el-Geylani bir “Milli Savunma” hükümetinin başına geçti. Silah için Berlin’e ve Roma’ya bakan yeni rejim Kerkük petrollerini, Hayfa’ya uzanan boru hattını ve Britanya’nın Hindistan hava yolunu tehdit ediyordu. Londra 18 Nisan’dan itibaren Basra’ya Hint birlikleri çıkarmaya başladı; çatışma kaçınılmaz hâle gelmişti."
            },
            tags: ["med", "dip"]
          },
          {
            d: "6",
            h: { en: "Germany invades Yugoslavia and Greece", tr: "Almanya Yugoslavya’yı ve Yunanistan’ı istila ediyor" },
            x: {
              en: "At dawn German armies struck Yugoslavia from Austria, Romania and Bulgaria, and Greece from Bulgarian soil; Italian troops joined in, and Hungarian forces followed on 11 April. Hungary’s prime minister Pál Teleki, who had signed a treaty of ‘eternal friendship’ with Yugoslavia in December, had shot himself on 3 April rather than share in the betrayal. The Yugoslav army, strung out along its long frontiers and divided by national tensions, disintegrated within days; the Greeks on the Metaxas Line fought hard, but Thessaloniki fell on 9 April.",
              tr: "Alman orduları şafakla birlikte Avusturya, Romanya ve Bulgaristan’dan Yugoslavya’ya, Bulgar topraklarından da Yunanistan’a saldırdı; İtalyan birlikleri de harekâta katıldı, Macar kuvvetleri 11 Nisan’da onları izledi. Aralık’ta Yugoslavya ile “ebedî dostluk” antlaşması imzalamış olan Macaristan Başbakanı Pál Teleki, bu ihanete ortak olmaktansa 3 Nisan’da kendini vurmuştu. Uzun sınırları boyunca dağınık duran ve milliyet gerginlikleriyle bölünmüş Yugoslav ordusu birkaç günde dağıldı; Metaksas Hattı’ndaki Yunanlar sıkı direndi ama Selanik 9 Nisan’da düştü."
            },
            tags: ["med"]
          },
          {
            d: "6",
            h: { en: "Operation Punishment: Belgrade bombed", tr: "Ceza Harekâtı: Belgrad bombalanıyor" },
            x: {
              en: "Without a declaration of war, the Luftwaffe bombed Belgrade in waves from dawn on Sunday 6 April, returning the next day. The National Library of Serbia burned with its irreplaceable medieval manuscripts, and thousands of civilians died: the official count was 2,274, other estimates put the toll near 4,000, and some older accounts claimed up to 17,000. Hitler had ordered the city punished for the coup — a capital destroyed as an act of revenge.",
              tr: "Luftwaffe savaş ilan etmeksizin 6 Nisan Pazar günü şafaktan itibaren Belgrad’ı dalga dalga bombaladı, ertesi gün yine geldi. Sırbistan Millî Kütüphanesi paha biçilmez Orta Çağ el yazmalarıyla birlikte yandı; binlerce sivil öldü: resmî sayım 2.274’tü, başka tahminler kaybı 4.000’e yakın gösteriyor, bazı eski anlatımlar 17.000’e kadar çıkıyordu. Hitler şehrin darbe yüzünden cezalandırılmasını emretmişti: bir başkent, intikam için yerle bir ediliyordu."
            },
            tags: ["air", "med"]
          },
          {
            d: "10",
            h: { en: "The Ustaša state and the beginning of terror", tr: "Ustaşa devleti ve terörün başlangıcı" },
            x: {
              en: "As German troops entered Zagreb on 10 April, Slavko Kvaternik proclaimed the ‘Independent State of Croatia’ under the Ustaša leader Ante Pavelić, a client state that also absorbed Bosnia and Herzegovina. Terror followed at once: on 28 April Ustaša militiamen shot some 190 Serb civilians at Gudovac, and on 30 April racial decrees on the Nuremberg model stripped Jews and Roma of citizenship. It was the start of a campaign of mass murder against Serbs, Jews and Roma that from August 1941 centred on the Jasenovac camp complex, where an estimated 77,000–99,000 people were killed.",
              tr: "Alman birlikleri 10 Nisan’da Zagreb’e girerken Slavko Kvaternik, Ustaşa lideri Ante Pavelić’in yönetiminde “Bağımsız Hırvatistan Devleti”ni ilan etti; Bosna-Hersek’i de yutan bir kukla devletti bu. Terör hemen başladı: 28 Nisan’da Ustaşa milisleri Gudovac’ta 190 kadar Sırp sivili kurşuna dizdi, 30 Nisan’da Nürnberg modelindeki ırk kararnameleri Yahudileri ve Romanları vatandaşlıktan çıkardı. Bu, Sırplara, Yahudilere ve Romanlara yönelik bir toplu katliam kampanyasının başlangıcıydı; Ağustos 1941’den itibaren merkezinde, tahminen 77.000–99.000 kişinin öldürüldüğü Jasenovac kamp kompleksi vardı."
            },
            tags: ["hol", "dip"]
          },
          {
            d: "10–14",
            h: { en: "Rommel strikes; Tobruk besieged", tr: "Rommel saldırıyor; Tobruk kuşatılıyor" },
            x: {
              en: "Rommel had attacked at Mersa Brega on 31 March against orders to wait; his columns took Benghazi on 3–4 April and, on the night of 6–7 April, captured General O’Connor himself. By 10–11 April Tobruk was cut off, but its garrison — chiefly the 9th Australian Division under General Leslie Morshead — threw back the first German assaults on 13–14 April and again at the end of the month. The siege would last until late November; German propaganda mocked the defenders as ‘rats’, and they took up the name with pride.",
              tr: "Rommel, beklemesini söyleyen emirlere rağmen 31 Mart’ta Mersa Brega’da taarruza geçmişti; kolları 3–4 Nisan’da Bingazi’yi aldı, 6–7 Nisan gecesi General O’Connor’ı bizzat esir etti. 10–11 Nisan’a gelindiğinde Tobruk’un bağlantısı kesilmişti; ama başlıca General Leslie Morshead komutasındaki 9. Avustralya Tümeni’nden oluşan garnizon, ilk Alman saldırılarını 13–14 Nisan’da ve ay sonunda yeniden püskürttü. Kuşatma Kasım sonuna dek sürecekti; Alman propagandası savunanlarla “sıçanlar” diye alay etti, onlar da bu adı gururla benimsedi."
            },
            tags: ["med"]
          },
          {
            d: "13",
            h: { en: "The Soviet–Japanese Neutrality Pact", tr: "Sovyet–Japon Tarafsızlık Paktı" },
            x: {
              en: "In Moscow, Foreign Minister Yōsuke Matsuoka and Molotov signed a five-year neutrality pact; Stalin, in a rare gesture, came to the railway station himself to see the Japanese delegation off. For Tokyo it secured the northern flank for a drive into Southeast Asia; for Moscow it reduced the danger of a war on two fronts. Both sides kept it until August 1945 — and it left Japan free to turn south within months.",
              tr: "Moskova’da Dışişleri Bakanı Yōsuke Matsuoka ile Molotov beş yıllık bir tarafsızlık paktı imzaladı; Stalin ender görülen bir jestle Japon heyetini uğurlamak için bizzat gara geldi. Pakt, Tokyo için Güneydoğu Asya’ya yönelik bir atılımda kuzey kanadını güvenceye alıyordu; Moskova içinse iki cepheli bir savaş tehlikesini azaltıyordu. Taraflar ona Ağustos 1945’e kadar uydu; pakt Japonya’nın birkaç ay içinde güneye yönelmesinin de önünü açtı."
            },
            tags: ["dip", "asia"]
          },
          {
            d: "22",
            h: { en: "Türkiye’s ‘Twenty Classes’ call-up", tr: "Türkiye’de “Yirmi Kura” askerliği" },
            x: {
              en: "With German armies driving towards the Aegean, the Turkish parliament approved on 22 April a call-up of non-Muslim male citizens — Greeks, Armenians and Jews — from twenty age classes, including many men who had already served. From early May some 12,000 of them were formed into unarmed labour battalions and sent to build roads, tunnels and parks across Anatolia. Officially a precaution against a possible fifth column, the ‘Twenty Classes’ are remembered in the minority communities as a discriminatory ordeal; the men were released only in July 1942.",
              tr: "Alman orduları Ege’ye doğru ilerlerken TBMM 22 Nisan’da, aralarında askerliğini çoktan yapmış pek çok kişinin de bulunduğu yirmi yaş sınıfından gayrimüslim erkek vatandaşların —Rumların, Ermenilerin ve Yahudilerin— silah altına alınmasını onayladı. Mayıs başından itibaren bunların 12.000 kadarı silahsız amele taburlarına ayrıldı ve Anadolu’nun dört bir yanında yol, tünel ve park yapımına gönderildi. Resmî gerekçesi olası bir “beşinci kol”a karşı önlem olan “Yirmi Kura”, azınlık toplulukların hafızasında ayrımcı bir çile olarak yer etti; askerler ancak Temmuz 1942’de terhis edildi."
            },
            tags: ["tr", "home"]
          },
          {
            d: "27",
            h: { en: "Athens falls", tr: "Atina düşüyor" },
            x: {
              en: "The Yugoslav high command capitulated on 17 April; on 20 April General Tsolakoglou surrendered the Greek Army of Epirus, and the British, Australian and New Zealand expeditionary force fell back to the southern beaches. Between 24 and 30 April the Royal Navy evacuated some 50,000 men to Crete and Egypt, leaving its heavy equipment and thousands of prisoners behind. On 27 April German troops entered Athens and hoisted the Reich war flag over the Acropolis; Greece passed under a triple German, Italian and Bulgarian occupation that would bring famine to Athens within months.",
              tr: "Yugoslav başkomutanlığı 17 Nisan’da teslim oldu; 20 Nisan’da General Tsolakoglu Epir Ordusu’nu teslim etti, İngiliz, Avustralyalı ve Yeni Zelandalı sefer kuvveti de güney sahillerine çekildi. Kraliyet Donanması 24–30 Nisan arasında 50.000 kadar askeri Girit’e ve Mısır’a tahliye etti; ağır teçhizat ve binlerce esir geride kaldı. 27 Nisan’da Alman birlikleri Atina’ya girdi ve Akropolis’e Reich savaş bayrağını çekti; Yunanistan, birkaç ay içinde Atina’ya kıtlık getirecek Alman, İtalyan ve Bulgar üçlü işgaline girdi."
            },
            tags: ["med"]
          }
        ]
      }
      /*@@MONTHS@@*/
    ]
  });
})();
