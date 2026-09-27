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
      en: "In 1941 a European war became a global one. Hitler turned east against the Soviet Union in the largest invasion in history, and behind his armies began the systematic mass murder of Europe’s Jews. In December Japan struck the United States and the British Empire across the Pacific, and by the end of the year the Axis faced the combined power of the British Empire, the Soviet Union and the United States.",
      tr: "1941’de bir Avrupa savaşı küresel bir savaşa dönüştü. Hitler, tarihin en büyük istilasıyla doğuya, Sovyetler Birliği’ne yöneldi; ordularının hemen ardından Avrupa Yahudilerinin sistemli biçimde toplu katli başladı. Aralık’ta Japonya Pasifik’in dört bir yanında ABD’ye ve Britanya İmparatorluğu’na saldırdı; yıl biterken Mihver, Britanya İmparatorluğu, Sovyetler Birliği ve ABD’nin birleşik gücüyle karşı karşıyaydı."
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
              tr: "Roosevelt, Kongre’ye yaptığı yıllık konuşmada Mihver’e karşı savaşan ülkelere büyük çaplı yardım istedi ve “dünyanın her yerinde” güvence altına alınması gereken dört özgürlüğü saydı: ifade özgürlüğü, inanç özgürlüğü, yoksulluktan kurtuluş ve korkudan kurtuluş. 10 Ocak’ta Ödünç Verme ve Kiralama (Lend-Lease) yasa tasarısı, bilinçli olarak seçilmiş H.R. 1776 numarasıyla Temsilciler Meclisi’ne sunuldu. ABD savaşa girmeden on bir ay önce, bir silah politikası savaş amaçlarının ilanına dönüşmüştü."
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
              en: "Mussolini came to Hitler’s mountain retreat humbled, his armies thrown back in Albania and routed in Libya. Hitler, who had already ordered German help in Directive No. 22 of 11 January, promised an armoured blocking force for Tripolitania and troops for the Balkans — ending Italy’s dream of a “parallel war” of its own. Ten days earlier Berlin and Moscow had signed new frontier and trade agreements, yet beneath the surface the Axis and the Soviet Union were already competing for Bulgaria and the Straits.",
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
              en: "When General Ion Antonescu moved to curb his partners in power, the fascist Iron Guard — the “Legionnaires” — rose in revolt in Bucharest. For three days Legionnaire squads rampaged through the Jewish districts, burning synagogues and shops and murdering some 125 Jews, several of them at the city abattoir. Antonescu crushed the rising with the army, with Hitler’s approval — Berlin wanted order in its oil supplier more than ideological kinship — and about 9,000 Legionnaires were imprisoned.",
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
              en: "General Erwin Rommel, the panzer commander of the 1940 French campaign, flew into Tripoli on 12 February with orders to hold Tripolitania; the first units of the 5th Light Division followed on 14 February and were rushed to the front east of Sirte. His command, soon named the Deutsches Afrikakorps, was intended as a mere blocking force. Rommel read his orders as licence to attack, and within six weeks he did.",
              tr: "1940 Fransa seferinin panzer komutanı General Erwin Rommel, Trablusgarp’ı tutma emriyle 12 Şubat’ta Trablus’a indi; 5. Hafif Tümen’in ilk birlikleri 14 Şubat’ta geldi ve hemen Sirte’nin doğusundaki cepheye sevk edildi. Kısa süre sonra Alman Afrika Kolordusu adını alacak bu kuvvet yalnızca bir önleme gücü olarak düşünülmüştü. Rommel ise emirlerini saldırı izni olarak okudu ve altı hafta içinde saldırdı."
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
              tr: "Büyükelçi Franz von Papen 4 Mart’ta Cumhurbaşkanı İsmet İnönü’ye Hitler’in kişisel bir mektubunu verdi: Mektup, Bulgaristan’daki Alman birliklerinin Türkiye’yi hedef almadığını ve sınırdan epey uzakta tutulacağını söylüyor, bir dostluk paktını da ima ediyordu. İnönü 12 Mart’ta nazik güvencelerle ama hiçbir taahhütte bulunmadan yanıt verdi. 24 Mart’ta Moskova ile Ankara, taraflardan birine saldırılırsa ötekinin tarafsız kalacağını bildiren ortak bir deklarasyon yayımladı. Sovyetlerin olası bir Alman–Türk savaşından yararlanmayacağı anlamına gelen bu söz, İnönü’nün savaş boyunca sürdüreceği denge siyasetinde Ankara’nın elini güçlendirdi."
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
              tr: "Yoğun baskı altındaki Yugoslav hükümeti 25 Mart’ta Viyana’da Üçlü Pakt’ı imzaladı. İki gün sonra General Dušan Simović önderliğindeki hava kuvvetleri subayları Prens Paul’ün naipliğini devirip 17 yaşındaki II. Petar’ı reşit ilan etti; Belgrad’da kalabalıklar “Pakttansa savaş!” diye haykırıyordu. Darbeyi kişisel bir hakaret sayan Hitler aynı gün 25 No’lu Direktif’i yayımladı: Yeni yönetim ne güvence verirse versin Yugoslavya askerî açıdan ve bir devlet olarak ezilecek, Belgrad bombalanacaktı."
            },
            tags: ["dip"]
          },
          {
            d: "28–29",
            h: { en: "Night action off Cape Matapan", tr: "Matapan Burnu açıklarında gece muharebesi" },
            x: {
              en: "Forewarned by British decrypts of Italian signals, Admiral Cunningham’s Mediterranean Fleet intercepted an Italian force south of Greece. Torpedo aircraft from HMS Formidable damaged the battleship Vittorio Veneto and crippled the heavy cruiser Pola; when her sister ships Zara and Fiume turned back after dark to help her, three British battleships, guided by radar, destroyed them at point-blank range together with two destroyers. Some 2,300 Italian sailors died, and the Regia Marina never again sought a fleet action in the eastern Mediterranean.",
              tr: "İtalyan telsiz trafiğinin İngilizlerce çözülmesiyle önceden uyarılan Amiral Cunningham’ın Akdeniz Filosu, Yunanistan’ın güneyinde bir İtalyan kuvvetinin yolunu kesti. HMS Formidable’dan kalkan torpido uçakları Vittorio Veneto zırhlısını hasara uğrattı, ağır kruvazör Pola’yı da hareketsiz bıraktı; karanlık çöktükten sonra kardeş gemileri Zara ve Fiume ona yardım için geri dönünce, radarla yönlendirilen üç İngiliz zırhlısı onları iki muhriple birlikte çok yakın mesafeden açtıkları ateşle yok etti. 2.300 kadar İtalyan denizci öldü; Regia Marina bir daha doğu Akdeniz’de filo muharebesi aramadı."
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
              en: "On 1 April a group of pan-Arab nationalist officers, the “Golden Square”, took power in Baghdad; the pro-British regent Abd al-Ilah fled, and on 3 April Rashid Ali al-Gaylani became head of a “National Defence” government. The new regime looked to Berlin and Rome for arms, threatening the Kirkuk oilfields, the pipeline to Haifa and Britain’s air route to India. London began landing Indian troops at Basra on 18 April, and a clash became inevitable.",
              tr: "1 Nisan’da “Altın Kare” diye bilinen Arap milliyetçisi subaylar Bağdat’ta yönetimi ele geçirdi; İngiliz yanlısı naip Abdülilah kaçtı ve 3 Nisan’da Reşit Ali el-Geylani bir “Milli Savunma” hükümetinin başına geçti. Silah için Berlin’e ve Roma’ya bakan yeni rejim Kerkük petrollerini, Hayfa’ya uzanan boru hattını ve Britanya’nın Hindistan hava yolunu tehdit ediyordu. Londra 18 Nisan’dan itibaren Basra’ya Hint birlikleri çıkarmaya başladı; çatışma kaçınılmaz hâle gelmişti."
            },
            tags: ["med", "dip"]
          },
          {
            d: "6",
            h: { en: "Germany invades Yugoslavia and Greece", tr: "Almanya Yugoslavya’yı ve Yunanistan’ı istila ediyor" },
            x: {
              en: "At dawn German armies struck Yugoslavia from Austria, Romania and Bulgaria, and Greece from Bulgarian soil; Italian troops joined in, and Hungarian forces followed on 11 April. Hungary’s prime minister Pál Teleki, who had signed a treaty of “eternal friendship” with Yugoslavia in December, had shot himself on 3 April rather than share in the betrayal. The Yugoslav army, strung out along its long frontiers and divided by national tensions, disintegrated within days; the Greeks on the Metaxas Line fought hard, but Thessaloniki fell on 9 April.",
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
              en: "As German troops entered Zagreb on 10 April, Slavko Kvaternik proclaimed the “Independent State of Croatia” under the Ustaša leader Ante Pavelić, a client state that also absorbed Bosnia and Herzegovina. Terror followed at once: on 28 April Ustaša militiamen shot some 190 Serb civilians at Gudovac, and on 30 April racial decrees on the Nuremberg model stripped Jews and Roma of citizenship. It was the start of a campaign of mass murder against Serbs, Jews and Roma that from August 1941 centred on the Jasenovac camp complex, where an estimated 77,000–99,000 people were killed.",
              tr: "Alman birlikleri 10 Nisan’da Zagreb’e girerken Slavko Kvaternik, Ustaşa lideri Ante Pavelić’in yönetiminde “Bağımsız Hırvatistan Devleti”ni ilan etti; Bosna-Hersek’i de yutan bir kukla devletti bu. Terör hemen başladı: 28 Nisan’da Ustaşa milisleri Gudovac’ta 190 kadar Sırp sivili kurşuna dizdi, 30 Nisan’da Nürnberg modelindeki ırk kararnameleri Yahudileri ve Romanları vatandaşlıktan çıkardı. Bu, Sırplara, Yahudilere ve Romanlara yönelik bir toplu katliam kampanyasının başlangıcıydı; Ağustos 1941’den itibaren merkezinde, tahminen 77.000–99.000 kişinin öldürüldüğü Jasenovac kamp kompleksi vardı."
            },
            tags: ["hol", "dip"]
          },
          {
            d: "10–14",
            h: { en: "Rommel strikes; Tobruk besieged", tr: "Rommel saldırıyor; Tobruk kuşatılıyor" },
            x: {
              en: "Rommel had attacked at Mersa Brega on 31 March against orders to wait; his columns took Benghazi on 3–4 April and, on the night of 6–7 April, captured General O’Connor himself. By 10–11 April Tobruk was cut off, but its garrison — chiefly the 9th Australian Division under General Leslie Morshead — threw back the first German assaults on 13–14 April and again at the end of the month. The siege would last until late November; German propaganda mocked the defenders as “rats”, and they took up the name with pride.",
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
            h: { en: "Türkiye’s “Twenty Classes” call-up", tr: "Türkiye’de “Yirmi Kura” askerliği" },
            x: {
              en: "With German armies driving towards the Aegean, Ankara decided on 22 April to call up non-Muslim male citizens — Greeks, Armenians and Jews — from twenty age classes, including many men who had already served. From early May some 12,000 of them were formed into unarmed labour battalions and sent to build roads, tunnels and parks across Anatolia. Officially a precaution against a possible fifth column, the “Twenty Classes” are remembered in the minority communities as a discriminatory ordeal; the men were released only in July 1942.",
              tr: "Alman orduları Ege’ye doğru ilerlerken Ankara 22 Nisan’da, aralarında askerliğini çoktan yapmış pek çok kişinin de bulunduğu yirmi yaş sınıfından gayrimüslim erkek vatandaşların —Rumların, Ermenilerin ve Yahudilerin— silah altına alınmasına karar verdi. Mayıs başından itibaren bunların 12.000 kadarı silahsız amele taburlarına ayrıldı ve Anadolu’nun dört bir yanında yol, tünel ve park yapımına gönderildi. Resmî gerekçesi olası bir “beşinci kol”a karşı önlem olan “Yirmi Kura”, azınlık toplulukların hafızasında ayrımcı bir çile olarak yer etti; askerler ancak Temmuz 1942’de terhis edildi."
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
      },

      /* ───────────────────────── MAY 1941 ───────────────────────── */
      {
        m: 5,
        title: { en: "Storms at Sea and from the Sky", tr: "Denizde ve Gökte Fırtına" },
        intro: {
          en: "Britain lost Crete to the first great airborne invasion and saw HMS Hood blown apart — but it sank the Bismarck, crushed the revolt in Iraq and seized an Enigma machine intact.",
          tr: "Britanya, tarihin ilk büyük hava indirme istilasıyla Girit’i yitirdi ve HMS Hood’un havaya uçtuğunu gördü; ama Bismarck’ı batırdı, Irak’taki isyanı bastırdı ve bir Enigma makinesini sağlam ele geçirdi."
        },
        events: [
          {
            d: "2–31",
            h: { en: "War in Iraq — and Türkiye’s tightrope", tr: "Irak’ta savaş ve Türkiye’nin ip cambazlığı" },
            x: {
              en: "On 2 May the RAF training base at Habbaniya, surrounded since 30 April by Iraqi troops on the plateau above, struck first with a scratch force of trainers and obsolete bombers; within days the besiegers pulled back. German aircraft staged through Vichy Syria arrived too late to matter; a relief column from Palestine reached Habbaniya, Fallujah was taken on 19 May, Rashid Ali fled on 29–30 May, and an armistice followed on 31 May. Bound to Britain by the 1939 alliance yet facing German armies on the Bulgarian and Greek frontiers, Ankara offered to mediate between London and Baghdad while Papen pressed for a German–Turkish treaty — İnönü’s balancing act in miniature.",
              tr: "30 Nisan’dan beri yukarıdaki platoya yerleşmiş Irak birliklerinin kuşatmasındaki Habbaniye RAF eğitim üssü, 2 Mayıs’ta eğitim uçakları ve eskimiş bombardıman uçaklarından derme çatma bir kuvvetle ilk darbeyi vurdu; birkaç gün içinde kuşatanlar geri çekildi. Vichy Suriyesi üzerinden gelen Alman uçakları sonucu değiştiremeyecek kadar geç kaldı; Filistin’den gelen bir yardım kolu Habbaniye’ye ulaştı, Felluce 19 Mayıs’ta alındı, Reşit Ali 29–30 Mayıs’ta kaçtı ve 31 Mayıs’ta ateşkes imzalandı. 1939 ittifakıyla Britanya’ya bağlı ama Bulgaristan ve Yunanistan sınırlarında Alman ordularıyla yüz yüze olan Ankara, Londra ile Bağdat arasında arabuluculuk önerirken Papen bir Alman–Türk antlaşması için bastırıyordu: İnönü’nün denge siyasetinin küçük bir provası."
            },
            tags: ["med", "dip", "tr"]
          },
          {
            d: "5",
            h: { en: "Haile Selassie back in Addis Ababa", tr: "Hayle Selasiye Addis Ababa’da" },
            x: {
              en: "Five years to the day after Italian troops had entered his capital, Emperor Haile Selassie returned to Addis Ababa, which Commonwealth forces had taken in April. On 19 May the Duke of Aosta, Italy’s viceroy, surrendered with the last major garrison at Amba Alagi, although scattered Italian forces held out around Gondar until November. Ethiopia became the first country conquered by the Axis powers to be liberated.",
              tr: "İtalyan birliklerinin başkentine girişinden tam beş yıl sonra İmparator Hayle Selasiye, Milletler Topluluğu kuvvetlerinin Nisan’da aldığı Addis Ababa’ya döndü. 19 Mayıs’ta İtalya’nın genel valisi Aosta Dükü son büyük garnizonla birlikte Amba Alagi’de teslim oldu; dağınık İtalyan birlikleri ise Gondar çevresinde Kasım’a kadar direndi. Etiyopya, Mihver devletlerinin fethettiği ülkeler arasında kurtarılan ilk ülke oldu."
            },
            tags: ["med"]
          },
          {
            d: "9",
            h: { en: "U-110 and a captured Enigma", tr: "U-110 ve ele geçirilen Enigma" },
            x: {
              en: "South of Iceland, depth charges from the escorts of convoy OB 318 forced U-110 to the surface. Her commander, Fritz-Julius Lemp — who had sunk the liner Athenia on the first day of the war — was lost, and a boarding party from HMS Bulldog carried off an intact Enigma machine and current code books before the U-boat sank under tow. Kept secret for decades as “Operation Primrose”, the capture, together with other seizures that spring, helped Bletchley Park read U-boat signals through much of the rest of 1941.",
              tr: "İzlanda’nın güneyinde OB 318 konvoyunun refakat gemilerinden atılan su bombaları U-110’u su yüzüne çıkmaya zorladı. Savaşın ilk günü Athenia yolcu gemisini batırmış olan komutanı Fritz-Julius Lemp hayatını kaybetti; HMS Bulldog’dan çıkan bir müfreze, denizaltı yedekte batmadan önce sağlam bir Enigma makinesini ve yürürlükteki şifre kitaplarını alıp götürdü. Onlarca yıl “Çuha Çiçeği Harekâtı” adıyla sır olarak saklanan bu ele geçirme, o bahar yapılan başka baskınlarla birlikte Bletchley Park’ın 1941’in büyük bölümünde denizaltı telsiz trafiğini okumasını sağladı."
            },
            tags: ["sea", "sci"]
          },
          {
            d: "10",
            h: { en: "Rudolf Hess flies to Scotland", tr: "Rudolf Hess İskoçya’ya uçuyor" },
            x: {
              en: "On the evening of 10 May Rudolf Hess, Hitler’s deputy in the Nazi Party, flew a Messerschmitt Bf 110 alone from Augsburg to Scotland and parachuted near Eaglesham, hoping to reach the Duke of Hamilton and broker peace with Britain. He was detained by a ploughman and the local Home Guard, and Berlin announced that he was mentally disturbed; he would spend the rest of his life in captivity, dying in Spandau prison in 1987. That same night the last great raid of the Blitz killed 1,436 Londoners and gutted the chamber of the House of Commons.",
              tr: "10 Mayıs akşamı Nazi Partisi’nde Hitler’in yardımcısı olan Rudolf Hess bir Messerschmitt Bf 110 ile Augsburg’dan tek başına İskoçya’ya uçtu ve Hamilton Dükü’ne ulaşıp Britanya ile barışa aracılık etmek umuduyla Eaglesham yakınlarında paraşütle atladı. Bir çiftçi ve yerel Ev Muhafızları tarafından yakalandı; Berlin onun akli dengesinin bozuk olduğunu duyurdu. Hess ömrünün geri kalanını tutsak geçirdi ve 1987’de Spandau Hapishanesi’nde öldü. Aynı gece Blitz’in son büyük saldırısı 1.436 Londralıyı öldürdü ve Avam Kamarası’nın salonunu kül etti."
            },
            tags: ["dip", "air"]
          },
          {
            d: "12–15",
            h: { en: "The first computer and a British jet", tr: "İlk bilgisayar ve bir İngiliz jeti" },
            x: {
              en: "In a Berlin workshop the engineer Konrad Zuse demonstrated the Z3 on 12 May — the world’s first working programmable, fully automatic digital computer, built from some 2,600 telephone relays. Three days later, at RAF Cranwell, test pilot Gerry Sayer took off in the Gloster E.28/39, powered by Frank Whittle’s jet engine: Britain’s first jet flight. Neither machine changed the course of the war, but both announced technologies that would define the world after it.",
              tr: "Mühendis Konrad Zuse 12 Mayıs’ta Berlin’deki atölyesinde Z3’ü tanıttı: 2.600 kadar telefon rölesinden yapılmış, dünyanın çalışan ilk programlanabilir, tam otomatik dijital bilgisayarıydı bu. Üç gün sonra RAF Cranwell’de test pilotu Gerry Sayer, Frank Whittle’ın jet motoruyla çalışan Gloster E.28/39 ile havalandı: Britanya’nın ilk jet uçuşuydu. İki makine de savaşın gidişatını değiştirmedi; ama ikisi de savaştan sonraki dünyayı biçimlendirecek teknolojilerin habercisiydi."
            },
            tags: ["sci", "air"]
          },
          {
            d: "20",
            h: { en: "Operation Merkur: the battle for Crete", tr: "Merkür Harekâtı: Girit muharebesi" },
            x: {
              en: "At dawn German paratroopers and glider troops descended on Maleme, Rethymno and Heraklion in the first great airborne invasion in history; many were shot in the air or cut down by Commonwealth soldiers and by Cretan villagers armed with whatever they had. Once Maleme airfield fell, mountain troops were flown in, and by 1 June the island was lost: some 17,000 British, Commonwealth and Greek soldiers were captured, and the Royal Navy, pounded by the Luftwaffe during the evacuation, lost three cruisers and six destroyers with some 2,000 sailors. German casualties of more than 6,000, over half of them dead or missing, so shocked Hitler that he never again ordered a large-scale airborne operation.",
              tr: "Şafak vakti Alman paraşütçüler ve planörle taşınan birlikler Maleme’ye, Resmo’ya ve Kandiye’ye indi: tarihin ilk büyük hava indirme istilasıydı bu. Pek çoğu daha havadayken vuruldu ya da Milletler Topluluğu askerleri ve ellerine ne geçtiyse onunla silahlanan Giritli köylüler tarafından öldürüldü. Maleme havaalanı düşünce uçaklarla dağ birlikleri getirildi ve 1 Haziran’a gelindiğinde ada kaybedilmişti: 17.000 kadar İngiliz, Milletler Topluluğu ve Yunan askeri esir düştü; tahliye sırasında Luftwaffe’nin darbelerine maruz kalan Kraliyet Donanması üç kruvazör, altı muhrip ve 2.000 kadar denizci kaybetti. Yarıdan fazlası ölü ya da kayıp olan 6.000’i aşkın Alman zayiatı Hitler’i öyle sarstı ki bir daha büyük çaplı hava indirme harekâtı emretmedi."
            },
            tags: ["med", "air"]
          },
          {
            d: "24–27",
            h: { en: "Hood sunk — Bismarck hunted down", tr: "Hood batıyor, Bismarck avlanıyor" },
            x: {
              en: "On 24 May, in the Denmark Strait, the new battleship Bismarck and the cruiser Prinz Eugen met HMS Hood and the Prince of Wales; a shell from Bismarck detonated Hood’s magazines, and the pride of the Royal Navy blew apart and sank within minutes — only 3 of her 1,418 men survived. Damaged and trailing oil, Bismarck turned for France, until on the evening of 26 May a Swordfish torpedo from Ark Royal jammed her rudders. The next morning the battleships King George V and Rodney battered her into a wreck; she sank with some 2,100 men, and only 114 survived.",
              tr: "24 Mayıs’ta Danimarka Boğazı’nda yeni zırhlı Bismarck ile kruvazör Prinz Eugen, HMS Hood ve Prince of Wales ile karşılaştı; Bismarck’tan atılan bir mermi Hood’un cephaneliklerini ateşledi ve Kraliyet Donanması’nın gururu birkaç dakikada parçalanıp battı: 1.418 kişilik mürettebatından yalnızca 3’ü kurtuldu. Hasar görmüş ve arkasında petrol izi bırakan Bismarck Fransa’ya yöneldi; ta ki 26 Mayıs akşamı Ark Royal’den kalkan bir Swordfish’in torpidosu dümenlerini kilitleyene dek. Ertesi sabah King George V ve Rodney zırhlıları onu bir enkaza çevirdi; Bismarck 2.100 kadar denizciyle battı, yalnızca 114 kişi kurtuldu."
            },
            tags: ["sea"]
          },
          {
            d: "27–28",
            h: { en: "The Paris Protocols", tr: "Paris Protokolleri" },
            x: {
              en: "In Paris, Admiral Darlan, Vichy’s deputy premier, agreed with the German ambassador Otto Abetz to let Germany use airfields in Syria, the Tunisian port of Bizerte and eventually Dakar, in return for modest concessions on prisoners of war and occupation costs. German aircraft had already staged through Syria on their way to Iraq. General Weygand and others blocked most of the clauses, but the damage was done: London resolved to invade Syria and Lebanon.",
              tr: "Paris’te Vichy’nin başbakan yardımcısı Amiral Darlan, Alman büyükelçisi Otto Abetz ile anlaşarak savaş esirleri ve işgal giderleri konusundaki küçük tavizler karşılığında Almanya’ya Suriye’deki havaalanlarını, Tunus’taki Bizerte limanını ve ileride Dakar’ı kullanma izni verdi. Alman uçakları Irak yolunda zaten Suriye’den geçmişti. General Weygand ve başkaları maddelerin çoğunun uygulanmasını engelledi, ama olan olmuştu: Londra Suriye’ye ve Lübnan’a girmeye karar verdi."
            },
            tags: ["dip", "med"]
          }
        ]
      },

      /* ───────────────────────── JUNE 1941 ───────────────────────── */
      {
        m: 6,
        title: { en: "Barbarossa", tr: "Barbarossa" },
        intro: {
          en: "Four days after signing a friendship treaty with Türkiye, Germany hurled three million men against the Soviet Union — and in their wake the mass murder of the Jews of Eastern Europe began.",
          tr: "Türkiye ile dostluk antlaşması imzalamasının üzerinden dört gün geçmeden Almanya üç milyon askerini Sovyetler Birliği’nin üzerine saldı; bu orduların ardından Doğu Avrupa Yahudilerinin toplu katli başladı."
        },
        events: [
          {
            d: "1–2",
            h: { en: "The Farhud in Baghdad", tr: "Bağdat’ta Farhud" },
            x: {
              en: "In the vacuum left by Rashid Ali’s flight, with British forces still outside the city, soldiers, police, paramilitary youth and mobs attacked Baghdad’s ancient Jewish community during the Shavuot holiday. Official figures put the dead at about 180 Jews, other estimates considerably higher, and hundreds of homes and shops were plundered. The Farhud — “violent dispossession” — shattered some 2,500 years of Jewish life in Mesopotamia; within a decade almost the entire community had left Iraq.",
              tr: "Reşit Ali’nin kaçışının bıraktığı boşlukta, İngiliz kuvvetleri henüz şehrin dışındayken askerler, polisler, paramiliter gençlik grupları ve kalabalıklar Şavuot bayramı sırasında Bağdat’ın kadim Yahudi topluluğuna saldırdı. Resmî rakamlar ölü sayısını 180 kadar Yahudi olarak veriyor, başka tahminler çok daha yüksek; yüzlerce ev ve dükkân yağmalandı. “Şiddetle mülksüzleştirme” anlamına gelen Farhud, Mezopotamya’daki yaklaşık 2.500 yıllık Yahudi hayatını paramparça etti; on yıl içinde topluluğun neredeyse tamamı Irak’ı terk etmişti."
            },
            tags: ["hol", "med"]
          },
          {
            d: "8",
            h: { en: "The invasion of Vichy Syria and Lebanon", tr: "Vichy Suriyesi ve Lübnan’ın işgali" },
            x: {
              en: "British, Australian, Indian and Free French forces crossed into Vichy-ruled Syria and Lebanon to deny Germany the airfields it had already used to reach Iraq; on the first day General Catroux proclaimed that both countries would become independent, and a young Jewish scout, Moshe Dayan, lost his eye near the Litani. The Vichy French fought hard — Frenchmen against Frenchmen — and Damascus fell only on 21 June. An armistice was signed at Acre on 14 July, and most Vichy soldiers chose repatriation to France rather than join de Gaulle.",
              tr: "İngiliz, Avustralyalı, Hintli ve Hür Fransız kuvvetleri, Almanya’nın Irak’a ulaşmak için zaten kullandığı havaalanlarını ondan esirgemek üzere Vichy yönetimindeki Suriye’ye ve Lübnan’a girdi; ilk gün General Catroux iki ülkenin de bağımsız olacağını ilan etti, genç bir Yahudi izci olan Moşe Dayan ise Litani yakınlarında gözünü kaybetti. Vichy Fransızları sıkı direndi —Fransız Fransız’a karşı savaşıyordu— ve Şam ancak 21 Haziran’da düştü. 14 Temmuz’da Akka’da ateşkes imzalandı; Vichy askerlerinin çoğu de Gaulle’e katılmak yerine Fransa’ya dönmeyi seçti."
            },
            tags: ["med", "dip"]
          },
          {
            d: "18",
            h: { en: "The German–Turkish Treaty of Friendship", tr: "Alman–Türk Dostluk Antlaşması" },
            x: {
              en: "Four days before Barbarossa, Foreign Minister Şükrü Saracoğlu and Ambassador Franz von Papen signed a ten-year German–Turkish Treaty of Friendship in Ankara. The two states pledged to respect each other’s territorial integrity and to take no measure aimed directly or indirectly against the other — subject, as the text stated, to their existing obligations, which for Türkiye meant above all the 1939 alliance with Britain and France. For Hitler it secured the southern flank of the coming invasion; for İnönü it kept German armies out of Thrace without abandoning Britain.",
              tr: "Barbarossa’dan dört gün önce Dışişleri Bakanı Şükrü Saracoğlu ile Büyükelçi Franz von Papen Ankara’da on yıl süreli Alman–Türk Dostluk Antlaşması’nı imzaladı. İki devlet birbirinin toprak bütünlüğüne saygı göstermeyi ve birbirine karşı doğrudan ya da dolaylı hiçbir tedbire başvurmamayı taahhüt etti; ama metnin ifadesiyle mevcut taahhütleri saklı kalmak kaydıyla. Türkiye için bu, her şeyden önce Britanya ve Fransa ile 1939’da kurulan ittifak demekti. Antlaşma Hitler’e yaklaşan istilanın güney kanadını güvenceye alıyordu; İnönü’ye ise Britanya’yı yüzüstü bırakmadan Alman ordularını Trakya’nın dışında tutma imkânı veriyordu."
            },
            tags: ["tr", "dip"]
          },
          {
            d: "22",
            h: { en: "Operation Barbarossa", tr: "Barbarossa Harekâtı" },
            x: {
              en: "At 03:15 some three million German soldiers, with Romanian troops at their side and Finnish, Hungarian, Slovak and Italian forces soon joining, attacked the Soviet Union on a front from the Baltic to the Black Sea, with more than 3,000 tanks and some 2,500 aircraft. The Luftwaffe destroyed around 1,200 Soviet aircraft on the first day, most on the ground; Stalin had dismissed every warning as provocation. At noon it was Molotov, not Stalin, who spoke to the nation by radio: “Our cause is just. The enemy will be defeated. Victory will be ours.” That evening Churchill promised British aid to Russia and to any man or state that fought on against Nazism.",
              tr: "Saat 03.15’te üç milyon kadar Alman askeri, yanlarında Romen birlikleri ve kısa süre sonra katılacak Fin, Macar, Slovak ve İtalyan kuvvetleriyle, 3.000’i aşkın tank ve 2.500 kadar uçakla Baltık’tan Karadeniz’e uzanan bir cephede Sovyetler Birliği’ne saldırdı. Luftwaffe ilk gün çoğu yerde olmak üzere 1.200 kadar Sovyet uçağını imha etti; Stalin bütün uyarıları provokasyon diye geçiştirmişti. Öğle vakti millete radyodan seslenen Stalin değil Molotov’du: “Davamız haklıdır. Düşman yenilecek. Zafer bizim olacak.” O akşam Churchill, Rusya’ya ve Nazizme karşı savaşan her insana, her devlete İngiliz yardımı sözü verdi."
            },
            tags: ["east"]
          },
          {
            d: "22",
            h: { en: "The defence of Brest Fortress", tr: "Brest Kalesi’nin savunması" },
            x: {
              en: "The frontier fortress of Brest, garrisoned by some 7,000–9,000 Soviet soldiers and their families, was surrounded in the first hours of the invasion. Organised resistance lasted about a week and cost the attacking German 45th Infantry Division more than 400 dead; isolated groups fought on in the casemates into July. One defender scratched on a wall: “I am dying, but I do not surrender. Farewell, Motherland. 20.VII.41.”",
              tr: "7.000–9.000 kadar Sovyet askeri ve aileleriyle dolu Brest sınır kalesi istilanın ilk saatlerinde kuşatıldı. Örgütlü direniş bir hafta kadar sürdü ve saldıran Alman 45. Piyade Tümeni’ne 400’ü aşkın ölüye mal oldu; dağınık gruplar kazamatlarda Temmuz’a kadar çarpışmayı sürdürdü. Savunuculardan biri bir duvara şunu kazıdı: “Ölüyorum ama teslim olmuyorum. Elveda, Vatan. 20.VII.41.”"
            },
            tags: ["east"]
          },
          {
            d: "23–27",
            h: { en: "The Einsatzgruppen begin the shootings", tr: "Einsatzgruppen kurşuna dizmelere başlıyor" },
            x: {
              en: "Behind the armies came four Einsatzgruppen of the SS and police — some 3,000 men — ordered to kill Communist functionaries and “Jews in party and state positions”; within weeks the killing widened to all Jewish men, and by late summer to women and children. Order Police battalions, Waffen-SS brigades, Wehrmacht units and local auxiliaries took part: at Białystok on 27 June Police Battalion 309 murdered some 2,000 Jews, hundreds of them burned alive in the Great Synagogue. Under the “Commissar Order”, the army itself was to shoot captured Red Army political officers out of hand.",
              tr: "Orduların arkasından SS’in ve polisin dört Einsatzgruppe’si —3.000 kadar adam— geliyordu; komünist görevlileri ve “parti ve devlet kadrolarındaki Yahudileri” öldürme emri almışlardı. Birkaç hafta içinde katliam bütün Yahudi erkekleri, yaz sonunda da kadınları ve çocukları kapsayacak şekilde genişledi. Düzen Polisi taburları, Waffen-SS tugayları, Wehrmacht birlikleri ve yerel yardımcılar da katıldı: 27 Haziran’da Białystok’ta 309. Polis Taburu 2.000 kadar Yahudiyi katletti; yüzlercesi Büyük Sinagog’da diri diri yakıldı. “Komiser Emri” uyarınca ordu da esir düşen Kızıl Ordu siyasi subaylarını derhâl kurşuna dizecekti."
            },
            tags: ["hol", "east"]
          },
          {
            d: "25–30",
            h: { en: "Pogroms in Kaunas and Lviv", tr: "Kaunas’ta ve Lviv’de pogromlar" },
            x: {
              en: "In Kaunas, as the Soviets fled and Lithuanian insurgents rose, armed partisans murdered Jews in the streets from 25 June; at the Lietūkis garage on 27 June dozens of Jewish men were beaten to death before a watching crowd. In Lviv, after the discovery of thousands of prisoners murdered by the retreating NKVD, Ukrainian nationalist militia and mobs, encouraged by the Germans, turned on the city’s Jews from 30 June; some 4,000 were killed in the pogrom and the executions that followed in July. German security police filmed and fostered these “self-cleansing” actions, as Heydrich called them, to mask the regime’s own hand.",
              tr: "Kaunas’ta Sovyetler kaçıp Litvanyalı isyancılar ayaklanırken silahlı partizanlar 25 Haziran’dan itibaren sokaklarda Yahudileri öldürdü; 27 Haziran’da Lietūkis garajında onlarca Yahudi erkek seyreden bir kalabalığın önünde dövülerek öldürüldü. Lviv’de geri çekilen NKVD’nin katlettiği binlerce mahkûmun cesetleri bulunduktan sonra Ukraynalı milliyetçi milisler ve kalabalıklar, Almanların kışkırtmasıyla 30 Haziran’dan itibaren şehrin Yahudilerine saldırdı; pogromda ve Temmuz’daki infazlarda 4.000 kadar kişi öldürüldü. Alman güvenlik polisi, Heydrich’in “kendi kendini temizleme” dediği bu eylemleri rejimin kendi parmağını gizlemek için filme aldı ve körükledi."
            },
            tags: ["hol", "east"]
          },
          {
            d: "28",
            h: { en: "Minsk falls: the first great encirclement", tr: "Minsk düşüyor: ilk büyük kuşatma" },
            x: {
              en: "The panzer groups of Hoth and Guderian met east of Minsk on the day the Belorussian capital fell, trapping most of the Soviet Western Front in the Białystok and Minsk pockets. By 9 July the Germans counted some 320,000 prisoners and thousands of destroyed tanks. Stalin had the front commander, General Dmitry Pavlov, and his senior officers arrested; they were tried and shot in July.",
              tr: "Hoth ve Guderian’ın panzer grupları, Beyaz Rusya’nın başkentinin düştüğü gün Minsk’in doğusunda birleşerek Sovyet Batı Cephesi’nin büyük kısmını Białystok ve Minsk ceplerine hapsetti. 9 Temmuz’a gelindiğinde Almanlar 320.000 kadar esir ve binlerce imha edilmiş tank saymıştı. Stalin cephe komutanı General Dmitriy Pavlov’u ve üst düzey subaylarını tutuklattı; hepsi Temmuz’da yargılanıp kurşuna dizildi."
            },
            tags: ["east"]
          }
        ]
      },

      /* ───────────────────────── JULY 1941 ───────────────────────── */
      {
        m: 7,
        title: { en: "Scorched Earth", tr: "Yakılmış Toprak" },
        intro: {
          en: "The Red Army reeled back towards Smolensk while Stalin summoned the whole nation to war; Japan moved south and was cut off from American oil — and in the East the killing of Jews widened week by week.",
          tr: "Kızıl Ordu Smolensk’e doğru sendeleyerek çekilirken Stalin bütün ülkeyi savaşa çağırdı; Japonya güneye yöneldi ve Amerikan petrolünden kesildi. Doğuda ise Yahudilerin katli her hafta biraz daha genişledi."
        },
        events: [
          {
            d: "3",
            h: { en: "Stalin speaks: “Brothers and sisters!”", tr: "Stalin konuşuyor: “Kardeşlerim!”" },
            x: {
              en: "Eleven days into the invasion, Stalin at last addressed the Soviet people by radio, opening with words no one had heard from him before: “Comrades! Citizens! Brothers and sisters!” He admitted that the enemy had seized Lithuania, much of Latvia and large parts of Belorussia and western Ukraine, and called for scorched earth, partisan war behind the German lines and a patriotic war of the whole people. Listeners remembered his hesitant voice — and the clink of a glass as he paused to drink water.",
              tr: "İstilanın on birinci gününde Stalin nihayet radyodan Sovyet halkına seslendi ve konuşmasına ondan daha önce kimsenin duymadığı sözlerle başladı: “Yoldaşlar! Yurttaşlar! Kardeşlerim!” Düşmanın Litvanya’yı, Letonya’nın çoğunu, Beyaz Rusya’nın ve Batı Ukrayna’nın büyük bölümlerini ele geçirdiğini kabul etti; yakılmış toprak taktiği, Alman hatlarının gerisinde partizan savaşı ve bütün halkın katılacağı bir vatan savaşı çağrısı yaptı. Dinleyenler onun tereddütlü sesini ve su içmek için duraklarken çınlayan bardağı hiç unutmadı."
            },
            tags: ["east", "home"]
          },
          {
            d: "10",
            h: { en: "Massacre at Jedwabne", tr: "Jedwabne katliamı" },
            x: {
              en: "In the small town of Jedwabne in north-eastern Poland, newly occupied by the Germans, local Poles rounded up their Jewish neighbours, beat and humiliated them, then drove hundreds into a barn and set it on fire. A Polish state investigation (2000–2002) established at least 340 victims and found that the crime was carried out by townspeople, with German encouragement; it was one of a series of such pogroms in the region that summer. Its exposure by the historian Jan T. Gross in 2000 forced a painful national reckoning in Poland.",
              tr: "Kuzeydoğu Polonya’da, Almanların yeni işgal ettiği küçük Jedwabne kasabasında yerli Polonyalılar Yahudi komşularını topladı, dövdü, aşağıladı; sonra yüzlercesini bir ahıra doldurup ateşe verdi. 2000–2002 yıllarında yapılan resmî Polonya soruşturması en az 340 kurbanı tespit etti ve suçun Almanların teşvikiyle kasaba halkı tarafından işlendiğini ortaya koydu; bu, o yaz bölgede yaşanan bir dizi pogromdan biriydi. Olayın 2000’de tarihçi Jan T. Gross tarafından gün ışığına çıkarılması Polonya’da acı bir ulusal hesaplaşmayı başlattı."
            },
            tags: ["hol", "east"]
          },
          {
            d: "10–16",
            h: { en: "Smolensk — and the first Katyusha salvo", tr: "Smolensk ve ilk Katyuşa yaylımı" },
            x: {
              en: "Army Group Centre crossed the Dnieper and on 16 July entered Smolensk, the historic gateway to Moscow, trapping three Soviet armies in a pocket to the west. On 14 July, at the Orsha railway junction, Captain Ivan Flerov’s battery fired the first salvo of BM-13 rocket launchers — the “Katyusha”, which German soldiers would learn to dread as the “Stalin organ”. Weeks of savage Soviet counter-attacks around Smolensk and Yelnya cost the Red Army hundreds of thousands of men but, for the first time, knocked the German timetable off schedule.",
              tr: "Merkez Ordular Grubu Dinyeper’i geçti ve 16 Temmuz’da Moskova’nın tarihî kapısı Smolensk’e girerek batıdaki bir cepte üç Sovyet ordusunu kuşattı. 14 Temmuz’da Orşa demiryolu kavşağında Yüzbaşı İvan Flerov’un bataryası BM-13 roketatarlarının ilk yaylımını ateşledi: Alman askerlerinin “Stalin orgu” adıyla korkmayı öğreneceği “Katyuşa”ydı bu. Smolensk ve Yelnya çevresinde haftalarca süren amansız Sovyet karşı saldırıları Kızıl Ordu’ya yüz binlerce askere mal oldu; ama Alman takvimini ilk kez sekteye uğrattı."
            },
            tags: ["east", "sci"]
          },
          {
            d: "11",
            h: { en: "The killing pits of Ponary", tr: "Ponary’nin ölüm çukurları" },
            x: {
              en: "In the Ponary (Paneriai) forest outside Vilnius, German Einsatzkommando men and a Lithuanian “special squad” began shooting Jews into pits the Soviets had dug for fuel tanks. Victims were brought in batches, made to undress and shot at the pit’s edge; by the end of 1941 tens of thousands of Vilna’s Jews had been murdered there. By 1944 Ponary held some 100,000 dead — about 70,000 Jews, with thousands of Poles and Soviet prisoners of war.",
              tr: "Vilnius’un dışındaki Ponary (Paneriai) ormanında Alman Einsatzkommando üyeleri ve Litvanyalı bir “özel müfreze”, Yahudileri Sovyetlerin yakıt tankları için kazdığı çukurlara kurşuna dizmeye başladı. Kurbanlar gruplar hâlinde getiriliyor, soyunmaya zorlanıyor ve çukurun kenarında vuruluyordu; 1941 sonuna gelindiğinde Vilna Yahudilerinden on binlercesi burada katledilmişti. 1944’e kadar Ponary’de 100.000 kadar kişi öldürüldü: yaklaşık 70.000 Yahudi, binlerce Polonyalı ve Sovyet savaş esiri."
            },
            tags: ["hol", "east"]
          },
          {
            d: "12–31",
            h: { en: "Stalin finds allies", tr: "Stalin müttefik buluyor" },
            x: {
              en: "On 12 July Britain and the Soviet Union signed an agreement in Moscow pledging mutual assistance and no separate peace. On 30 July the Polish government-in-exile under General Sikorski restored relations with Moscow, which promised an “amnesty” for the hundreds of thousands of Poles deported to the Soviet interior since 1939 and allowed a Polish army to form there under General Anders. That same day Roosevelt’s envoy Harry Hopkins met Stalin in the Kremlin and came away convinced that Russia would hold — a verdict he carried straight to Churchill before the leaders met at sea.",
              tr: "12 Temmuz’da Britanya ile Sovyetler Birliği Moskova’da karşılıklı yardımı ve ayrı barış yapmamayı öngören bir anlaşma imzaladı. 30 Temmuz’da General Sikorski’nin başındaki sürgündeki Polonya hükümeti Moskova ile ilişkilerini yeniden kurdu; Moskova 1939’dan beri Sovyet içlerine sürülen yüz binlerce Polonyalı için bir “af” vaat etti ve orada General Anders komutasında bir Polonya ordusu kurulmasına izin verdi. Aynı gün Roosevelt’in özel temsilcisi Harry Hopkins Kremlin’de Stalin’le görüştü ve Rusya’nın dayanacağına ikna olarak ayrıldı; bu kanaatini, iki lider denizde buluşmadan önce doğruca Churchill’e taşıdı."
            },
            tags: ["dip"]
          },
          {
            d: "15",
            h: { en: "The MAUD Report: the bomb is feasible", tr: "MAUD Raporu: bomba yapılabilir" },
            x: {
              en: "The British MAUD Committee, set up to judge whether an atomic bomb was possible, approved its final report: a weapon using about ten kilograms of uranium-235 was feasible and might be ready within about two years. Carried across the Atlantic that summer, its conclusions jolted a hesitant American programme into urgency. It was the first official finding anywhere that the atomic bomb was a matter not of theory but of engineering.",
              tr: "Atom bombasının mümkün olup olmadığını değerlendirmek üzere kurulan İngiliz MAUD Komitesi nihai raporunu onayladı: yaklaşık on kilogram uranyum-235 kullanan bir silah yapılabilirdi ve iki yıl kadar içinde hazır olabilirdi. O yaz Atlantik’in öbür yakasına taşınan sonuçlar, ağırdan alan Amerikan programını harekete geçirdi. Bu, atom bombasının artık bir kuram değil bir mühendislik meselesi olduğunu söyleyen dünyadaki ilk resmî tespitti."
            },
            tags: ["sci"]
          },
          {
            d: "23–28",
            h: { en: "Japan moves south; America freezes its assets", tr: "Japonya güneye iniyor; ABD varlıklarını donduruyor" },
            x: {
              en: "Under Japanese pressure, Vichy agreed on 23 July to a “joint defence” of French Indochina, and from 28 July Japanese troops landed at Saigon and Cam Ranh Bay — within bomber range of Malaya, the Philippines and the oil of the Dutch East Indies. Washington, which was reading Japan’s diplomatic cipher, had seen it coming: on 26 July Roosevelt froze all Japanese assets in the United States, and Britain and the Netherlands followed. By early August American oil exports to Japan had in effect stopped, leaving Tokyo, with less than two years of reserves, to choose between retreat and war.",
              tr: "Japon baskısı altındaki Vichy 23 Temmuz’da Fransız Çinhindi’nin “ortak savunması”nı kabul etti ve 28 Temmuz’dan itibaren Japon birlikleri Saygon’a ve Cam Ranh Körfezi’ne çıktı: Malaya, Filipinler ve Hollanda Doğu Hint Adaları’nın petrolü artık Japon bombardıman uçaklarının menzilindeydi. Japon diplomatik şifresini okuyan Washington bunu önceden görmüştü: 26 Temmuz’da Roosevelt ABD’deki bütün Japon varlıklarını dondurdu, Britanya ve Hollanda da ardından geldi. Ağustos başına gelindiğinde Japonya’ya Amerikan petrol ihracatı fiilen durmuştu; iki yıldan az rezervi kalan Tokyo, geri çekilmekle savaş arasında bir seçim yapmak zorundaydı."
            },
            tags: ["pac", "dip"]
          },
          {
            d: "31",
            h: { en: "Göring’s commission to Heydrich", tr: "Göring’den Heydrich’e yetki" },
            x: {
              en: "Hermann Göring signed a brief authorisation, drafted in Heydrich’s own office, charging him with preparing a “total solution of the Jewish question” throughout the German sphere of influence in Europe and with submitting a plan for the “final solution”. Historians still debate whether it records a decision for genocide or a mandate to plan mass deportations. What is certain is that in these same weeks Himmler toured the occupied East, reinforced the killing units with SS brigades and police battalions, and the shootings grew to engulf entire Jewish communities.",
              tr: "Hermann Göring, Heydrich’in kendi dairesinde kaleme alınmış kısa bir yetki belgesini imzaladı: Heydrich, Avrupa’daki bütün Alman nüfuz alanında “Yahudi sorununun topyekûn çözümü”nü hazırlamak ve “nihai çözüm” için bir plan sunmakla görevlendiriliyordu. Tarihçiler belgenin bir soykırım kararını mı yoksa toplu sürgünler planlamak için bir yetkiyi mi kaydettiğini hâlâ tartışıyor. Kesin olan şu ki aynı haftalarda Himmler işgal altındaki Doğu’yu dolaşıp katliam birliklerini SS tugayları ve polis taburlarıyla takviye etti ve kurşuna dizmeler bütün Yahudi topluluklarını yutacak boyuta ulaştı."
            },
            tags: ["hol", "dip"]
          }
        ]
      },

      /* ───────────────────────── AUGUST 1941 ───────────────────────── */
      {
        m: 8,
        title: { en: "The Atlantic Charter", tr: "Atlantik Bildirgesi" },
        intro: {
          en: "Roosevelt and Churchill defined the peace they wanted, while Hitler turned south towards Kiev, Leningrad was all but cut off, Allied armies seized Iran — and in Ukraine the massacres reached a new scale.",
          tr: "Roosevelt ile Churchill istedikleri barışı tanımlarken Hitler güneye, Kiev’e yöneldi, Leningrad’ın bağlantısı neredeyse kesildi, Müttefik orduları İran’a girdi; Ukrayna’da ise katliamlar yeni bir boyuta ulaştı."
        },
        events: [
          {
            d: "2–8",
            h: { en: "The Uman pocket and the fate of Soviet prisoners", tr: "Uman cebi ve Sovyet esirlerinin akıbeti" },
            x: {
              en: "Between 2 and 8 August Kleist’s panzers and the 17th Army closed a pocket around Uman in central Ukraine, capturing some 100,000 men and two army commanders, Generals Ponedelin and Muzychenko. On 16 August Stalin’s Order No. 270 branded commanders who surrendered as deserters and traitors and made their families liable to arrest. Few of the captives would survive: of some 3.3 million Soviet soldiers captured in 1941, about two million were dead by the spring of 1942, starved and frozen in open-air enclosures, while political officers were shot on capture under the “Commissar Order”.",
              tr: "2–8 Ağustos arasında Kleist’in panzerleri ve 17. Ordu, orta Ukrayna’da Uman çevresinde bir cep kapatarak 100.000 kadar askeri ve iki ordu komutanını, Generaller Ponedelin ile Muzıçenko’yu esir aldı. 16 Ağustos’ta Stalin’in 270 No’lu Emri teslim olan komutanları asker kaçağı ve hain ilan etti, ailelerini de tutuklanabilir kıldı. Esirlerin çok azı hayatta kalacaktı: 1941’de esir düşen 3,3 milyon kadar Sovyet askerinden yaklaşık iki milyonu 1942 baharına gelmeden açık hava ağıllarında açlıktan ve soğuktan ölmüştü; siyasi subaylar ise “Komiser Emri” gereğince yakalandıkları anda kurşuna diziliyordu."
            },
            tags: ["east"]
          },
          {
            d: "3–24",
            h: { en: "A bishop’s protest and the “T4” killings", tr: "Bir piskoposun itirazı ve “T4” cinayetleri" },
            x: {
              en: "On 3 August Clemens August von Galen, the Catholic bishop of Münster, denounced from the pulpit the secret killing of psychiatric patients as plain murder. By then the “T4” programme had gassed some 70,000 disabled people in six killing centres, and on 24 August Hitler ordered it halted. The murders went on in decentralised form, by starvation and lethal injection, and T4’s staff and gassing expertise were soon transferred to the death camps of occupied Poland.",
              tr: "3 Ağustos’ta Münster’in Katolik piskoposu Clemens August von Galen, kürsüden akıl hastalarının gizlice öldürülmesini düpedüz cinayet diye kınadı. O tarihe kadar “T4” programı altı öldürme merkezinde 70.000 kadar engelliyi gazla öldürmüştü; 24 Ağustos’ta Hitler programın durdurulmasını emretti. Cinayetler açlık ve öldürücü iğnelerle, merkezsiz biçimde sürdü; T4’ün personeli ve gazla öldürme deneyimi kısa süre sonra işgal altındaki Polonya’daki ölüm kamplarına aktarıldı."
            },
            tags: ["hol", "home"]
          },
          {
            d: "9–14",
            h: { en: "The Atlantic Charter", tr: "Atlantik Bildirgesi" },
            x: {
              en: "Roosevelt and Churchill met for the first time as war leaders aboard warships in Placentia Bay, Newfoundland, from 9 to 12 August; on the Sunday they sang “Onward, Christian Soldiers” together at a service on the quarterdeck of HMS Prince of Wales. Their joint declaration, released on 14 August as the Atlantic Charter, renounced territorial gains, affirmed the right of peoples to choose their own government and promised a peace in which all could live in freedom from fear and want. The United States was not yet at war, yet it had signed a statement of war aims with a belligerent.",
              tr: "Roosevelt ile Churchill, 9–12 Ağustos’ta Newfoundland’deki Placentia Körfezi’nde savaş gemilerinde ilk kez savaş liderleri olarak bir araya geldi; Pazar günü HMS Prince of Wales’in kıç güvertesindeki ayinde “Onward, Christian Soldiers” ilahisini birlikte söylediler. 14 Ağustos’ta Atlantik Bildirgesi adıyla yayımlanan ortak deklarasyon toprak kazanımından vazgeçiyor, halkların kendi hükümetlerini seçme hakkını teyit ediyor ve herkesin korkudan ve yoksulluktan kurtulmuş olarak yaşayacağı bir barış vaat ediyordu. ABD henüz savaşta değildi; ama savaşan bir devletle birlikte bir savaş amaçları bildirisine imza atmıştı."
            },
            tags: ["dip"]
          },
          {
            d: "10",
            h: { en: "London and Moscow reassure Ankara", tr: "Londra ve Moskova Ankara’ya güvence veriyor" },
            x: {
              en: "With German armies deep in Ukraine and Axis propaganda warning Ankara of Soviet designs on the Straits, the British and Soviet ambassadors handed Foreign Minister Saracoğlu parallel notes. Both governments reaffirmed their fidelity to the Montreux Convention, disclaimed any aggressive intentions or claims regarding the Straits, promised scrupulously to respect Türkiye’s territorial integrity, and offered every help should Türkiye be attacked by a European power. The pledge was welcome — though memories of Soviet demands over the Straits in 1939–40 kept Ankara’s suspicion of Moscow alive.",
              tr: "Alman orduları Ukrayna’nın içlerindeyken ve Mihver propagandası Ankara’yı Sovyetlerin Boğazlar üzerindeki emellerine karşı uyarırken İngiliz ve Sovyet büyükelçileri Dışişleri Bakanı Saracoğlu’na birbirine paralel notalar verdi. İki hükümet de Montrö Sözleşmesi’ne bağlılıklarını yineledi, Boğazlar konusunda hiçbir saldırgan niyetleri ya da talepleri olmadığını bildirdi, Türkiye’nin toprak bütünlüğüne titizlikle saygı göstereceklerini taahhüt etti ve Türkiye bir Avrupa devletinin saldırısına uğrarsa her türlü yardımı önerdi. Güvence Ankara’da memnuniyetle karşılandı; ama Sovyetlerin 1939–40’taki Boğazlar talepleri hafızalardaydı ve Moskova’ya duyulan kuşku sürdü."
            },
            tags: ["tr", "dip"]
          },
          {
            d: "19–30",
            h: { en: "The noose tightens around Leningrad", tr: "Leningrad’ın etrafında ilmek daralıyor" },
            x: {
              en: "Army Group North took Novgorod on 19 August while the Finns pressed down the Karelian Isthmus towards the old frontier. On 28 August the Soviet Baltic Fleet abandoned Tallinn, running a gauntlet of mines and bombers that sank dozens of ships and cost thousands of lives. On 30 August the Germans reached Mga and cut the last railway line into Leningrad; more than 2.5 million people were about to be sealed inside the city.",
              tr: "Kuzey Ordular Grubu 19 Ağustos’ta Novgorod’u aldı; Finler de Karelya Kıstağı’ndan eski sınıra doğru bastırıyordu. 28 Ağustos’ta Sovyet Baltık Filosu Tallinn’i terk ederken mayınlarla ve bombardıman uçaklarıyla dolu bir koridordan geçmek zorunda kaldı; onlarca gemi battı, binlerce kişi öldü. 30 Ağustos’ta Almanlar Mga’ya ulaşıp Leningrad’a giden son demiryolunu kesti; 2,5 milyonu aşkın insan şehrin içine kapanmak üzereydi."
            },
            tags: ["east", "sea"]
          },
          {
            d: "21–25",
            h: { en: "Hitler turns south towards Kiev", tr: "Hitler güneye, Kiev’e dönüyor" },
            x: {
              en: "Overruling generals who wanted to drive straight on Moscow, Hitler ordered on 21 August that the Crimea, the industrial Donets Basin and the Soviet armies around Kiev must be taken first. On 25 August Guderian’s panzer group swung south from the Moscow axis, while Army Group South forced the Dnieper and entered Dnepropetrovsk. Stalin, refusing to let the Southwestern Front abandon Kiev, was walking into the largest encirclement in military history.",
              tr: "Doğrudan Moskova üzerine yürümek isteyen generallerini geri çeviren Hitler 21 Ağustos’ta önce Kırım’ın, sanayi bölgesi Donets Havzası’nın ve Kiev çevresindeki Sovyet ordularının ele geçirilmesini emretti. 25 Ağustos’ta Guderian’ın panzer grubu Moskova ekseninden güneye döndü; Güney Ordular Grubu da Dinyeper’i zorlayarak Dnepropetrovsk’a girdi. Güneybatı Cephesi’nin Kiev’i terk etmesine izin vermeyen Stalin, askerlik tarihinin en büyük kuşatmasına doğru yürüyordu."
            },
            tags: ["east"]
          },
          {
            d: "25",
            h: { en: "Britain and the USSR invade Iran", tr: "Britanya ve SSCB İran’a giriyor" },
            x: {
              en: "At dawn British and Indian troops from Iraq and the Persian Gulf and Soviet armies from the Caucasus and Central Asia invaded neutral Iran, whose ruler Reza Shah had refused to expel German advisers and technicians. Iranian resistance collapsed within days and the small navy was sunk at its moorings; on 16 September Reza Shah abdicated in favour of his son, Mohammad Reza. The real prize was the Trans-Iranian Railway: the “Persian Corridor” would carry roughly a quarter of all Western aid to the Soviet Union.",
              tr: "Şafak vakti Irak’tan ve Basra Körfezi’nden gelen İngiliz ve Hint birlikleriyle Kafkasya’dan ve Orta Asya’dan gelen Sovyet orduları, hükümdarı Rıza Şah’ın Alman danışmanları ve teknisyenleri sınır dışı etmeyi reddettiği tarafsız İran’a girdi. İran’ın direnişi birkaç günde çöktü, küçük donanması demirli olduğu yerde batırıldı; 16 Eylül’de Rıza Şah oğlu Muhammed Rıza lehine tahttan çekildi. Asıl ödül Trans-İran Demiryolu’ydu: “İran Koridoru”, Batı’nın Sovyetler Birliği’ne gönderdiği bütün yardımın yaklaşık dörtte birini taşıyacaktı."
            },
            tags: ["dip", "med"]
          },
          {
            d: "26–28",
            h: { en: "The massacre at Kamianets-Podilskyi", tr: "Kamyanets-Podilskiy katliamı" },
            x: {
              en: "At Kamianets-Podilskyi in western Ukraine, SS and police units under Friedrich Jeckeln shot 23,600 Jewish men, women and children in three days. More than half of them were Jews expelled from Hungary — many of them refugees or people declared stateless — and dumped across the border into German-held territory. It was the largest massacre of Jews committed until then, the moment at which the shootings in the East grew into the annihilation of whole communities.",
              tr: "Batı Ukrayna’daki Kamyanets-Podilskiy’de Friedrich Jeckeln komutasındaki SS ve polis birlikleri üç günde 23.600 Yahudi erkeği, kadını ve çocuğu kurşuna dizdi. Kurbanların yarıdan fazlası Macaristan’dan kovulmuş —çoğu mülteci ya da vatansız ilan edilmiş— ve sınırın öte yakasına, Alman denetimindeki topraklara bırakılmış Yahudilerdi. O güne kadarki en büyük Yahudi katliamıydı bu: Doğudaki kurşuna dizmelerin bütün toplulukların yok edilmesine dönüştüğü andı."
            },
            tags: ["hol", "east"]
          }
        ]
      },

      /* ───────────────────────── SEPTEMBER 1941 ───────────────────────── */
      {
        m: 9,
        title: { en: "Siege and Massacre", tr: "Kuşatma ve Katliam" },
        intro: {
          en: "Leningrad was sealed off and Kiev fell in the largest encirclement in history, while at Auschwitz and at Babi Yar the Nazi regime crossed new thresholds of murder.",
          tr: "Leningrad çembere alındı, Kiev tarihin en büyük kuşatmasıyla düştü; Auschwitz’te ve Babi Yar’da ise Nazi rejimi cinayette yeni eşikleri aştı."
        },
        events: [
          {
            d: "1–19",
            h: { en: "The yellow star in the Reich", tr: "Reich’ta sarı yıldız" },
            x: {
              en: "A police decree of 1 September required every Jew in the German Reich over the age of six to wear, from 19 September, a yellow six-pointed star inscribed “Jude” on the left breast. The badge, already imposed in occupied Poland, now marked Jews in the streets of Berlin, Vienna and Prague for humiliation — and made them easy to identify for the deportations that began a month later. Some Germans looked away in embarrassment; very few protested.",
              tr: "1 Eylül tarihli bir polis kararnamesi, Alman Reich’ındaki altı yaşından büyük her Yahudinin 19 Eylül’den itibaren göğsünün sol tarafında üzerinde “Jude” yazan altı köşeli sarı bir yıldız taşımasını zorunlu kıldı. İşgal altındaki Polonya’da zaten dayatılan bu işaret artık Berlin’in, Viyana’nın ve Prag’ın sokaklarında Yahudileri aşağılanmaya açık hâle getiriyor, bir ay sonra başlayacak sürgünler için kolayca tanınmalarını sağlıyordu. Bazı Almanlar utanarak başını çevirdi; itiraz eden çok az kişi oldu."
            },
            tags: ["hol", "home"]
          },
          {
            d: "3",
            h: { en: "The first Zyklon B gassing at Auschwitz", tr: "Auschwitz’te ilk Zyklon B ile öldürme" },
            x: {
              en: "In the basement cells of Block 11 at Auschwitz, the SS used the pesticide Zyklon B on human beings for the first time, killing some 600 Soviet prisoners of war and about 250 sick prisoners from the camp hospital. Some were still alive the next morning, and more gas was added; by the night of 4–5 September all were dead. The deputy commandant, Karl Fritzsch, is credited with the idea; judged a “success”, the method would be used on an industrial scale at Birkenau from 1942.",
              tr: "Auschwitz’teki 11. Blok’un bodrum hücrelerinde SS, haşere ilacı Zyklon B’yi ilk kez insanlar üzerinde kullanarak 600 kadar Sovyet savaş esirini ve kamp revirindeki 250 kadar hasta mahkûmu öldürdü. Ertesi sabah bazıları hâlâ yaşıyordu, gaz eklendi; 4–5 Eylül gecesine gelindiğinde hepsi ölmüştü. Fikrin sahibi olarak kamp komutan yardımcısı Karl Fritzsch gösterilir; “başarılı” bulunan yöntem 1942’den itibaren Birkenau’da endüstriyel ölçekte kullanılacaktı."
            },
            tags: ["hol"]
          },
          {
            d: "6–18",
            h: { en: "Yelnya and the first Guards divisions", tr: "Yelnya ve ilk Muhafız tümenleri" },
            x: {
              en: "On 6 September Zhukov’s Reserve Front retook the town of Yelnya, east of Smolensk, after a month of costly attacks — the first time the Red Army had forced the Germans to give up ground they had won. On 18 September four of the rifle divisions that had fought there were renamed “Guards” divisions, reviving a title of the old imperial army. It was a small victory bought at a terrible price, but it showed that the Wehrmacht could be pushed back.",
              tr: "6 Eylül’de Jukov’un Yedek Cephesi, bir ay süren kanlı saldırıların ardından Smolensk’in doğusundaki Yelnya kasabasını geri aldı: Kızıl Ordu ilk kez Almanları kazandıkları bir toprağı bırakmaya zorlamıştı. 18 Eylül’de orada savaşan piyade tümenlerinden dördüne, eski imparatorluk ordusundan kalma bir unvan canlandırılarak “Muhafız” tümeni adı verildi. Korkunç bir bedelle kazanılmış küçük bir zaferdi bu; ama Wehrmacht’ın geri itilebileceğini gösterdi."
            },
            tags: ["east"]
          },
          {
            d: "8",
            h: { en: "Leningrad is cut off: the 872-day siege begins", tr: "Leningrad kuşatılıyor: 872 günlük abluka başlıyor" },
            x: {
              en: "German troops took Shlisselburg on Lake Ladoga, severing Leningrad’s last land link with the rest of the country; the same day incendiary bombs set the Badayev food warehouses ablaze. Zhukov, sent by Stalin, held the southern approaches, and Hitler chose not to storm the city but to starve it out of existence. The siege would last 872 days, until January 1944; some 0.8–1.1 million civilians died, most of them of hunger in the first winter.",
              tr: "Alman birlikleri Ladoga Gölü kıyısındaki Şlisselburg’u alarak Leningrad’ın ülkenin geri kalanıyla son kara bağlantısını kesti; aynı gün yangın bombaları Badayev gıda depolarını tutuşturdu. Stalin’in gönderdiği Jukov güney yaklaşımlarını tuttu; Hitler ise şehre saldırmak yerine onu açlıkla yeryüzünden silmeyi seçti. Abluka Ocak 1944’e kadar, 872 gün sürecekti; çoğu ilk kışta açlıktan olmak üzere 0,8–1,1 milyon sivil öldü."
            },
            tags: ["east", "home"]
          },
          {
            d: "11",
            h: { en: "“Shoot on sight”", tr: "“Görüldüğü yerde ateş”" },
            x: {
              en: "After the destroyer USS Greer exchanged fire with a U-boat off Iceland on 4 September — while tracking it for a British aircraft, a detail Roosevelt left out — the President told the nation in a fireside chat that American warships would attack Axis submarines on sight in waters vital to American defence: “when you see a rattlesnake poised to strike, you do not wait until he has struck before you crush him.” The US Navy was already escorting convoys as far as Iceland. From now on the United States was fighting an undeclared naval war in the Atlantic.",
              tr: "4 Eylül’de USS Greer muhribi İzlanda açıklarında bir denizaltıyla ateş teatisinde bulunduktan sonra —Roosevelt’in anlatmadığı ayrıntıya göre muhrip denizaltıyı bir İngiliz uçağı için izliyordu— Başkan radyodaki “ocak başı sohbetleri”nden birinde, Amerikan savaş gemilerinin ABD’nin savunması için hayati sulardaki Mihver denizaltılarına görüldükleri yerde saldıracağını açıkladı: “Sokmaya hazırlanan bir çıngıraklı yılan gördüğünüzde, onu ezmek için sokmasını beklemezsiniz.” ABD Donanması zaten İzlanda’ya kadar konvoylara refakat ediyordu. Artık Atlantik’te ilan edilmemiş bir deniz savaşı veriyordu."
            },
            tags: ["sea", "dip"]
          },
          {
            d: "14–19",
            h: { en: "The Kiev encirclement", tr: "Kiev kuşatması" },
            x: {
              en: "On 14–16 September the pincers of Guderian’s and Kleist’s panzer groups met at Lokhvytsia, some 200 kilometres east of Kiev, enclosing the bulk of the Soviet Southwestern Front. Kiev fell on 19 September; the front commander, General Kirponos, was killed trying to break out, and the Germans claimed some 665,000 prisoners — Soviet archives record over 600,000 irrecoverable losses for the whole Kiev operation. It was the largest encirclement in military history, yet it cost Army Group Centre a month on the road to Moscow.",
              tr: "14–16 Eylül’de Guderian ve Kleist’in panzer gruplarının kıskaçları Kiev’in 200 kilometre kadar doğusundaki Lohvitsa’da birleşerek Sovyet Güneybatı Cephesi’nin ana gövdesini kuşattı. Kiev 19 Eylül’de düştü; cephe komutanı General Kirponos çemberi yarmaya çalışırken öldü. Almanlar 665.000 kadar esir aldıklarını açıkladı; Sovyet arşivleri ise Kiev harekâtının tamamı için 600.000’i aşkın geri dönüşsüz kayıp kaydediyor. Askerlik tarihinin en büyük kuşatmasıydı; ama Merkez Ordular Grubu’na Moskova yolunda bir aya mal oldu."
            },
            tags: ["east"]
          },
          {
            d: "29–30",
            h: { en: "The Moscow Conference and aid for Russia", tr: "Moskova Konferansı ve Rusya’ya yardım" },
            x: {
              en: "Lord Beaverbrook and Averell Harriman flew to Moscow as the battle for the capital approached and negotiated with Stalin the first protocol of Western aid, signed on 1 October: 400 aircraft and 500 tanks a month, with aluminium, trucks and raw materials. Supplies would travel by the perilous Arctic convoys to Murmansk and Archangel, and later through Iran and across the Pacific to Vladivostok. On 7 November Roosevelt declared the defence of the Soviet Union vital to the United States, opening Lend-Lease to Moscow.",
              tr: "Başkent için verilecek muharebe yaklaşırken Moskova’ya uçan Lord Beaverbrook ile Averell Harriman, Stalin’le Batı yardımının 1 Ekim’de imzalanan ilk protokolünü müzakere etti: ayda 400 uçak ve 500 tank, bunlara ek olarak alüminyum, kamyon ve hammadde. Malzemeler tehlikeli Kuzey Kutbu konvoylarıyla Murmansk’a ve Arhangelsk’e, sonra da İran üzerinden ve Pasifik’i aşarak Vladivostok’a gidecekti. 7 Kasım’da Roosevelt Sovyetler Birliği’nin savunmasını ABD için hayati ilan ederek Lend-Lease’in kapısını Moskova’ya açtı."
            },
            tags: ["dip"]
          },
          {
            d: "29–30",
            h: { en: "Babi Yar", tr: "Babi Yar" },
            x: {
              en: "After Kiev fell, delayed-action explosives left by the retreating NKVD wrecked much of the city centre, and the Germans blamed the Jews. On 29–30 September Sonderkommando 4a under Paul Blobel, with police battalions and Ukrainian auxiliary police, shot 33,771 Jews — the figure recorded in their own report — in the ravine of Babi Yar on the city’s edge. Summoned with documents and warm clothing for “resettlement”, the victims were led to the ravine, made to undress and shot in layers. In the months that followed tens of thousands more were murdered there: Roma, psychiatric patients, Soviet prisoners of war and others.",
              tr: "Kiev düştükten sonra geri çekilen NKVD’nin bıraktığı gecikmeli patlayıcılar şehir merkezinin büyük kısmını yıktı; Almanlar suçu Yahudilere yükledi. 29–30 Eylül’de Paul Blobel komutasındaki Sonderkommando 4a, polis taburları ve Ukraynalı yardımcı polislerle birlikte şehrin kenarındaki Babi Yar yarında 33.771 Yahudiyi —kendi raporlarındaki rakamla— kurşuna dizdi. “İskân” için belgeleri ve kalın giysileriyle toplanmaları istenen kurbanlar yarın kenarına götürüldü, soyunmaya zorlandı ve kat kat vuruldu. Sonraki aylarda orada on binlerce kişi daha katledildi: Romanlar, akıl hastaları, Sovyet savaş esirleri ve diğerleri."
            },
            tags: ["hol", "east"]
          }
        ]
      },

      /* ───────────────────────── OCTOBER 1941 ───────────────────────── */
      {
        m: 10,
        title: { en: "Typhoon", tr: "Tayfun" },
        intro: {
          en: "Germany launched its drive on Moscow and shattered the armies before the capital; Moscow panicked, the deportation of German Jews began, and in Tokyo the militarists took the premiership.",
          tr: "Almanya Moskova taarruzunu başlattı ve başkentin önündeki orduları paramparça etti; Moskova’da panik çıktı, Alman Yahudilerinin sürgünü başladı, Tokyo’da ise başbakanlık militaristlerin eline geçti."
        },
        events: [
          {
            d: "2–7",
            h: { en: "Operation Typhoon: Vyazma and Bryansk", tr: "Tayfun Harekâtı: Vyazma ve Bryansk" },
            x: {
              en: "On 2 October Army Group Centre, with nearly two million men and well over a thousand tanks, launched Operation Typhoon against Moscow. Within a week panzer pincers had closed two huge pockets at Vyazma and Bryansk; the Germans claimed some 670,000 prisoners, and total Soviet losses in October approached a million men. Hitler told a Berlin audience on 3 October that the enemy in the East was already broken, and on 9 October his press chief announced that the campaign in the East had been decided.",
              tr: "2 Ekim’de Merkez Ordular Grubu, iki milyona yakın asker ve binin epey üzerinde tankla Moskova’ya karşı Tayfun Harekâtı’nı başlattı. Bir hafta içinde panzer kıskaçları Vyazma ve Bryansk’ta iki dev cep kapattı; Almanlar 670.000 kadar esir aldıklarını açıkladı, Sovyetlerin Ekim’deki toplam kaybı bir milyona yaklaştı. Hitler 3 Ekim’de Berlin’de bir kalabalığa Doğudaki düşmanın artık kırıldığını söyledi; 9 Ekim’de de basın şefi Doğu seferinin sonuçlandığını ilan etti."
            },
            tags: ["east"]
          },
          {
            d: "9",
            h: { en: "The Clodius Agreement: Turkish chrome", tr: "Clodius Anlaşması: Türk kromu" },
            x: {
              en: "Germany and Türkiye signed a trade agreement negotiated by the German economic envoy Karl Clodius: Turkish chromite — an ore vital for hardening the steel of armour and guns — was to go to Germany, up to 45,000 tons a year in 1941–42 and 90,000 tons a year in 1943–44, in exchange for German weapons, locomotives and manufactured goods. Deliveries could not begin until January 1943, when Türkiye’s contract to sell its chrome to Britain expired. Chrome became a lever in Ankara’s diplomacy — and the target of Allied “preclusive buying” meant to keep it from the Reich.",
              tr: "Almanya ile Türkiye, Alman ekonomi temsilcisi Karl Clodius’un müzakere ettiği bir ticaret anlaşması imzaladı: Zırh ve top çeliğini sertleştirmek için hayati olan Türk krom cevheri, Alman silahları, lokomotifleri ve mamul malları karşılığında Almanya’ya gidecekti; 1941–42’de yılda 45.000 tona, 1943–44’te yılda 90.000 tona kadar. Sevkiyat, Türkiye’nin kromunu Britanya’ya satma sözleşmesinin sona erdiği Ocak 1943’ten önce başlayamazdı. Krom, Ankara diplomasisinin bir kaldıracı ve onu Reich’tan uzak tutmak için Müttefiklerin yürüttüğü “önleyici satın alma”nın hedefi oldu."
            },
            tags: ["tr", "dip"]
          },
          {
            d: "9",
            h: { en: "Roosevelt backs the atomic effort", tr: "Roosevelt atom çalışmalarını destekliyor" },
            x: {
              en: "Briefed by Vannevar Bush on the British MAUD findings, Roosevelt approved an expanded effort to determine whether an atomic bomb could be built, and agreed that policy would be set by a small, top-secret group. On 6 December — the eve of Pearl Harbor — Bush’s organisation committed itself to an all-out programme. The road led to the Manhattan Project.",
              tr: "Vannevar Bush’tan İngiliz MAUD bulgularını dinleyen Roosevelt, atom bombasının yapılıp yapılamayacağını belirlemek için çalışmaların genişletilmesini onayladı ve politikanın küçük, çok gizli bir grup tarafından belirlenmesini kabul etti. 6 Aralık’ta —Pearl Harbor’ın arifesinde— Bush’un kurumu topyekûn bir programa girişti. Bu yol Manhattan Projesi’ne çıkacaktı."
            },
            tags: ["sci"]
          },
          {
            d: "10–20",
            h: { en: "Zhukov takes command; panic in Moscow", tr: "Jukov komutayı alıyor; Moskova’da panik" },
            x: {
              en: "On 10 October Stalin gave Zhukov command of the shattered Western Front, with orders to build a new line at Mozhaisk from whatever units could be found. On 15 October the State Defence Committee ordered the government, embassies and key ministries evacuated to Kuibyshev on the Volga; the next day Moscow panicked — offices burned their files, the metro stood still for the only time in the war, shops were looted and officials fled east by car. Stalin stayed; on 19 October a state of siege was proclaimed, looters and “panic-mongers” were shot, and order returned.",
              tr: "10 Ekim’de Stalin darmadağın olmuş Batı Cephesi’nin komutasını, bulunabilen her birlikle Mojaysk’ta yeni bir hat kurma emriyle Jukov’a verdi. 15 Ekim’de Devlet Savunma Komitesi hükümetin, büyükelçiliklerin ve kilit bakanlıkların Volga kıyısındaki Kuybişev’e taşınmasını emretti; ertesi gün Moskova paniğe kapıldı: daireler dosyalarını yaktı, metro savaş boyunca ilk ve tek kez durdu, dükkânlar yağmalandı, yetkililer otomobillerle doğuya kaçtı. Stalin kaldı; 19 Ekim’de sıkıyönetim ilan edildi, yağmacılar ve “panik yayanlar” kurşuna dizildi, düzen geri geldi."
            },
            tags: ["east", "home"]
          },
          {
            d: "15–23",
            h: { en: "Deportations from the Reich begin", tr: "Reich’tan sürgünler başlıyor" },
            x: {
              en: "On 15 October the first of a series of trains left Vienna for the Łódź ghetto; Prague, Berlin, Frankfurt, Cologne and other cities followed, some 20,000 people by early November. On 23 October Himmler forbade all further Jewish emigration from German-controlled territory — the doors of escape were shut at the very moment the deportations began. Transports later that autumn went to Kaunas, Minsk and Riga, where thousands of the deportees were shot on arrival.",
              tr: "15 Ekim’de bir dizi trenin ilki Viyana’dan Łódź gettosuna doğru yola çıktı; Prag, Berlin, Frankfurt, Köln ve başka şehirler onu izledi, Kasım başına kadar 20.000 kadar kişi sürüldü. 23 Ekim’de Himmler, Alman denetimindeki topraklardan Yahudi göçünü tamamen yasakladı: kaçış kapıları tam da sürgünlerin başladığı anda kapanmıştı. O sonbaharın ilerleyen haftalarında trenler Kaunas’a, Minsk’e ve Riga’ya gitti; sürgün edilenlerin binlercesi varır varmaz kurşuna dizildi."
            },
            tags: ["hol"]
          },
          {
            d: "16–24",
            h: { en: "Odessa falls — and the massacre that followed", tr: "Odessa düşüyor ve ardından gelen katliam" },
            x: {
              en: "After a 73-day siege that cost the Romanian army more than 90,000 casualties, Odessa fell on 16 October; its Soviet garrison had already been evacuated by sea to the Crimea. On 22 October a delayed-action mine destroyed the Romanian headquarters, killing more than 60 people including the city’s commander. Antonescu ordered savage reprisals: between 22 and 24 October Romanian troops, with German help, murdered some 25,000–30,000 Jews — hanged in the streets, shot, or burned alive in warehouses at Dalnik — and drove the survivors towards the ghettos and camps of Transnistria.",
              tr: "Romen ordusuna 90.000’i aşkın kayba mal olan 73 günlük kuşatmanın ardından Odessa 16 Ekim’de düştü; Sovyet garnizonu çoktan deniz yoluyla Kırım’a tahliye edilmişti. 22 Ekim’de gecikmeli bir mayın Romen karargâhını havaya uçurdu ve aralarında şehir komutanının da bulunduğu 60’ı aşkın kişiyi öldürdü. Antonescu vahşi misillemeler emretti: 22–24 Ekim arasında Romen birlikleri Alman yardımıyla 25.000–30.000 kadar Yahudiyi katletti —sokaklarda astı, kurşuna dizdi ya da Dalnik’teki depolarda diri diri yaktı— ve sağ kalanları Transnistriya’nın gettolarına ve kamplarına sürdü."
            },
            tags: ["hol", "east"]
          },
          {
            d: "17–31",
            h: { en: "Kearny and Reuben James: undeclared war", tr: "Kearny ve Reuben James: ilan edilmemiş savaş" },
            x: {
              en: "On 17 October the destroyer USS Kearny was torpedoed while defending a convoy south of Iceland, and 11 of her crew were killed — the first American servicemen to die at German hands. On 31 October U-552 sank the destroyer Reuben James, killing about 100 men, the first US warship lost to enemy action in the war. Congress responded in November by amending the Neutrality Acts to let merchant ships be armed and sail into war zones; the United States was at war at sea in all but name.",
              tr: "17 Ekim’de İzlanda’nın güneyinde bir konvoyu savunan USS Kearny muhribi torpillendi ve mürettebatından 11 kişi öldü: Alman eliyle ölen ilk Amerikan askerleriydi bunlar. 31 Ekim’de U-552, Reuben James muhribini batırdı ve 100 kadar denizciyi öldürdü; savaşta düşman eylemiyle kaybedilen ilk ABD savaş gemisiydi. Kongre Kasım’da Tarafsızlık Yasalarını değiştirerek ticaret gemilerinin silahlandırılmasına ve savaş bölgelerine girmesine izin verdi; ABD adı konmasa da denizde savaştaydı."
            },
            tags: ["sea", "dip"]
          },
          {
            d: "18",
            h: { en: "Sorge arrested; Tōjō becomes prime minister", tr: "Sorge tutuklanıyor; Tōjō başbakan oluyor" },
            x: {
              en: "In Tokyo the police arrested Richard Sorge, a German journalist trusted by the German embassy, who had spied for Soviet military intelligence for eight years; in September he had reported that Japan would not attack the Soviet Union in 1941. His reports were one of several sources that helped Moscow risk moving divisions from the Far East to the defence of the capital. The same day General Hideki Tōjō, the army’s leading hawk, became prime minister of Japan.",
              tr: "Tokyo’da polis, Alman büyükelçiliğinin güvendiği ve sekiz yıldır Sovyet askerî istihbaratı için casusluk yapan Alman gazeteci Richard Sorge’yi tutukladı; Sorge Eylül’de Japonya’nın 1941’de Sovyetler Birliği’ne saldırmayacağını bildirmişti. Raporları, Moskova’nın Uzak Doğu’dan tümenleri başkentin savunmasına kaydırma riskini göze almasını sağlayan birkaç kaynaktan biriydi. Aynı gün ordunun en şahin generali Hideki Tōjō Japonya başbakanı oldu."
            },
            tags: ["pac", "dip"]
          }
        ]
      },

      /* ───────────────────────── NOVEMBER 1941 ───────────────────────── */
      {
        m: 11,
        title: { en: "At the Gates of Moscow", tr: "Moskova’nın Kapılarında" },
        intro: {
          en: "German spearheads came within 30 kilometres of the Kremlin before freezing to a halt, Rostov was lost again, the British relieved Tobruk — and a Japanese carrier fleet sailed east in radio silence.",
          tr: "Alman öncü birlikleri donarak durmadan önce Kremlin’e 30 kilometre kadar yaklaştı, Rostov yeniden kaybedildi, İngilizler Tobruk’u kurtardı; bir Japon uçak gemisi filosu ise telsiz sessizliği içinde doğuya doğru yola çıktı."
        },
        events: [
          {
            d: "7",
            h: { en: "The parade on Red Square", tr: "Kızıl Meydan’da geçit töreni" },
            x: {
              en: "With German armies less than 100 kilometres away, Stalin ordered the anniversary parade of the Revolution held on Red Square as usual. Under falling snow, troops, tanks and cadets marched past the Lenin Mausoleum and on to the front, while Stalin — who had spoken the evening before in the Mayakovskaya metro station — invoked the heroes of Russian history, from Alexander Nevsky and Dmitry Donskoy to Suvorov and Kutuzov. Filmed and broadcast across the country, the parade became one of the great symbolic acts of the war.",
              tr: "Alman orduları 100 kilometreden daha yakındayken Stalin, Devrim’in yıldönümü geçit töreninin Kızıl Meydan’da her zamanki gibi yapılmasını emretti. Yağan karın altında askerler, tanklar ve harbiyeliler Lenin Anıt Mezarı’nın önünden geçip doğruca cepheye yürüdü; bir önceki akşam Mayakovskaya metro istasyonunda konuşmuş olan Stalin, Aleksandr Nevski ve Dmitriy Donskoy’dan Suvorov ve Kutuzov’a Rus tarihinin kahramanlarını andı. Filme alınıp ülkenin dört bir yanında gösterilen tören, savaşın en büyük sembolik anlarından biri oldu."
            },
            tags: ["east", "home"]
          },
          {
            d: "13–25",
            h: { en: "A black month at sea: Ark Royal, Sydney, Barham", tr: "Denizde kara bir ay: Ark Royal, Sydney, Barham" },
            x: {
              en: "On 13 November U-81 torpedoed the carrier Ark Royal near Gibraltar; she sank the next day with the loss of only one man. On 19 November the Australian cruiser Sydney and the German raider Kormoran, disguised as a Dutch merchantman, destroyed each other off Western Australia — Sydney vanished with all 645 of her crew, while most of the raider’s men survived. On 25 November U-331 struck the battleship Barham off the Egyptian coast; she rolled over and exploded, killing more than 800 men, a loss the Admiralty kept secret until January.",
              tr: "13 Kasım’da U-81 Cebelitarık yakınlarında Ark Royal uçak gemisini torpilledi; gemi ertesi gün yalnızca bir kişiyi kaybederek battı. 19 Kasım’da Avustralya kruvazörü Sydney ile Hollanda ticaret gemisi kılığına girmiş Alman yardımcı kruvazörü Kormoran Batı Avustralya açıklarında birbirini yok etti: Sydney 645 kişilik mürettebatının tamamıyla birlikte kayboldu, Kormoran’ın denizcilerinin çoğu ise kurtuldu. 25 Kasım’da U-331 Mısır kıyısı açıklarında Barham zırhlısını vurdu; alabora olup infilak eden gemide 800’ü aşkın kişi öldü, Amirallik bu kaybı Ocak’a kadar gizli tuttu."
            },
            tags: ["sea", "med"]
          },
          {
            d: "15–30",
            h: { en: "Typhoon’s last lunge", tr: "Tayfun’un son hamlesi" },
            x: {
              en: "When the autumn mud froze in mid-November, the German drive on Moscow resumed. In the north, anchored on Kalinin, taken in October, Panzer Group 3 took Klin on 23–24 November and reached the Moscow–Volga Canal at Yakhroma; forward units came within about 30 kilometres of the Kremlin. In the south Guderian’s panzers failed to take Tula. Exhausted, short of fuel and ammunition, without winter clothing and with temperatures falling towards −30 °C, the German spearheads had reached the end of their strength.",
              tr: "Kasım ortasında sonbahar çamuru donunca Moskova üzerine Alman taarruzu yeniden başladı. Kuzeyde, Ekim’de alınan Kalinin’e yaslanan 3. Panzer Grubu 23–24 Kasım’da Klin’i aldı ve Yahroma’da Moskova–Volga Kanalı’na ulaştı; ileri birlikler Kremlin’e 30 kilometre kadar yaklaştı. Güneyde Guderian’ın panzerleri Tula’yı alamadı. Bitkin düşmüş, yakıtı ve cephanesi azalmış, kışlık giysisi olmayan Alman öncü birlikleri, sıcaklık −30 °C’ye doğru düşerken güçlerinin sonuna gelmişti."
            },
            tags: ["east"]
          },
          {
            d: "18–27",
            h: { en: "Operation Crusader: Tobruk relieved", tr: "Haçlı Harekâtı: Tobruk kurtarılıyor" },
            x: {
              en: "On 18 November the British Eighth Army, more than 100,000 strong with some 700 tanks, launched Operation Crusader to relieve Tobruk. In chaotic tank battles around the airfield of Sidi Rezegh — on 23 November, the German “Sunday of the Dead” — both sides lost heavily, and Rommel’s dash towards the Egyptian frontier on 24 November nearly panicked the British command. Auchinleck replaced the army commander and held on; on 26–27 November New Zealand troops linked up with the Tobruk garrison at Ed Duda, and in early December Rommel began to retreat.",
              tr: "18 Kasım’da 100.000’i aşkın asker ve 700 kadar tankıyla İngiliz 8. Ordusu, Tobruk’u kurtarmak için Haçlı Harekâtı’nı başlattı. Sidi Rezeğ havaalanı çevresindeki karmakarışık tank muharebelerinde —23 Kasım’da, Almanların “Ölüler Pazarı” gününde— iki taraf da ağır kayıp verdi; Rommel’in 24 Kasım’da Mısır sınırına doğru yaptığı atılım İngiliz komutasını neredeyse paniğe sürükledi. Auchinleck ordu komutanını değiştirip direndi; 26–27 Kasım’da Yeni Zelandalı birlikler Ed Duda’da Tobruk garnizonuyla birleşti ve Aralık başında Rommel geri çekilmeye başladı."
            },
            tags: ["med"]
          },
          {
            d: "20–22",
            h: { en: "Leningrad: 125 grams and the Road of Life", tr: "Leningrad: 125 gram ve Hayat Yolu" },
            x: {
              en: "On 20 November Leningrad’s bread ration fell to its lowest point: 250 grams a day for manual workers and 125 grams for office workers, dependants and children, the bread itself bulked out with cellulose and other fillers. As Lake Ladoga froze, the first horse-drawn sledges crossed on 20 November and the first lorries on 22 November — the “Road of Life” over the ice, the besieged city’s only link with the rest of the country. In December alone some 50,000 Leningraders died, and the worst was still to come.",
              tr: "20 Kasım’da Leningrad’da ekmek tayını en düşük düzeyine indi: bedenen çalışan işçilere günde 250 gram, memurlara, bakmakla yükümlü olunanlara ve çocuklara 125 gram; ekmeğin kendisi de selüloz ve başka dolgu maddeleriyle hacimlendiriliyordu. Ladoga Gölü donarken ilk at kızakları 20 Kasım’da, ilk kamyonlar 22 Kasım’da buzun üzerinden geçti: kuşatılmış şehrin ülkenin geri kalanıyla tek bağlantısı olan buz üstündeki “Hayat Yolu” açılmıştı. Yalnızca Aralık’ta 50.000 kadar Leningradlı öldü; en kötüsü henüz gelmemişti."
            },
            tags: ["east", "home"]
          },
          {
            d: "20–29",
            h: { en: "Rostov taken and lost: the first German retreat", tr: "Rostov alınıyor ve kaybediliyor: ilk Alman geri çekilmesi" },
            x: {
              en: "On 20–21 November the 1st Panzer Army took Rostov-on-Don, the gateway to the Caucasus, but its overextended flank was at once struck by the Soviet Southern Front. On 28 November the Germans began to pull out, and on 29 November the Red Army re-entered the city — the first major German retreat of the war. When Hitler forbade further withdrawal, Field Marshal von Rundstedt asked to be relieved, and on 1 December he was dismissed.",
              tr: "20–21 Kasım’da 1. Panzer Ordusu Kafkasya’nın kapısı Don üzerindeki Rostov’u aldı; ama aşırı uzamış kanadı hemen Sovyet Güney Cephesi’nin darbesini yedi. 28 Kasım’da Almanlar çekilmeye başladı, 29 Kasım’da Kızıl Ordu şehre yeniden girdi: savaşın ilk büyük Alman geri çekilmesiydi bu. Hitler daha fazla çekilmeyi yasaklayınca Mareşal von Rundstedt görevden alınmasını istedi ve 1 Aralık’ta azledildi."
            },
            tags: ["east"]
          },
          {
            d: "26",
            h: { en: "The Hull note — and the fleet sails", tr: "Hull notası ve filo yola çıkıyor" },
            x: {
              en: "With negotiations deadlocked, Secretary of State Cordell Hull handed Japan’s envoys a ten-point note demanding, among other things, the withdrawal of Japanese forces from China and Indochina. That same day — already under orders — Admiral Nagumo’s striking force of six aircraft carriers sailed from Hitokappu Bay in the Kuril Islands, keeping strict radio silence across the stormy North Pacific. On 1 December an Imperial Conference in Tokyo sanctioned war against the United States, Britain and the Netherlands.",
              tr: "Müzakereler çıkmaza girince Dışişleri Bakanı Cordell Hull, Japon temsilcilerine başka şeylerin yanı sıra Japon kuvvetlerinin Çin’den ve Çinhindi’nden çekilmesini isteyen on maddelik bir nota verdi. Aynı gün, emirleri çoktan almış olan Amiral Nagumo’nun altı uçak gemisinden oluşan vurucu kuvveti Kuril Adaları’ndaki Hitokappu Körfezi’nden yola çıktı ve fırtınalı Kuzey Pasifik boyunca sıkı bir telsiz sessizliği korudu. 1 Aralık’ta Tokyo’daki İmparatorluk Konferansı ABD’ye, Britanya’ya ve Hollanda’ya karşı savaşa onay verdi."
            },
            tags: ["pac", "dip"]
          },
          {
            d: "30",
            h: { en: "The Rumbula massacre", tr: "Rumbula katliamı" },
            x: {
              en: "In the Rumbula forest outside Riga, SS and police under Friedrich Jeckeln, with the Latvian Arājs Kommando, shot some 25,000 Jews on 30 November and 8 December — most of them inhabitants of the Riga ghetto, together with about 1,000 Jews just deported from Berlin. The ghetto had been emptied to make room for Jews from the Reich. Among those murdered in the ghetto on 8 December was the 81-year-old historian of the Jewish people, Simon Dubnow.",
              tr: "Riga’nın dışındaki Rumbula ormanında Friedrich Jeckeln komutasındaki SS ve polis birlikleri, Letonyalı Arājs Kommando ile birlikte 30 Kasım ve 8 Aralık’ta 25.000 kadar Yahudiyi kurşuna dizdi; çoğu Riga gettosunun sakinleriydi, aralarında Berlin’den yeni sürülmüş 1.000 kadar Yahudi de vardı. Getto, Reich’tan gelecek Yahudilere yer açmak için boşaltılmıştı. 8 Aralık’ta gettoda öldürülenler arasında Yahudi halkının 81 yaşındaki tarihçisi Simon Dubnow da vardı."
            },
            tags: ["hol", "east"]
          }
        ]
      },

      /* ───────────────────────── DECEMBER 1941 ───────────────────────── */
      {
        m: 12,
        title: { en: "The World at War", tr: "Dünya Savaşta" },
        intro: {
          en: "In a single week the Red Army struck back before Moscow, Japan attacked across the Pacific and Hitler declared war on the United States; the war had become truly global — and at Chełmno the gassing of Jews began.",
          tr: "Tek bir hafta içinde Kızıl Ordu Moskova önünde karşı saldırıya geçti, Japonya Pasifik’in dört bir yanında saldırdı ve Hitler ABD’ye savaş ilan etti; savaş gerçek anlamda küreselleşmişti. Chełmno’da ise Yahudilerin gazla öldürülmesi başladı."
        },
        events: [
          {
            d: "3",
            h: { en: "Lend-Lease for Türkiye", tr: "Türkiye’ye Lend-Lease" },
            x: {
              en: "Washington announced that Roosevelt had found the defence of Türkiye vital to the defence of the United States, making the neutral republic eligible for Lend-Lease aid; the formal finding had been signed on 7 November. Backed by London, the decision was meant to stiffen Turkish resistance to German pressure and to keep Ankara leaning towards the Allies. Four days later the United States itself was at war.",
              tr: "Washington, Roosevelt’in Türkiye’nin savunmasını ABD’nin savunması için hayati bulduğunu açıkladı; böylece tarafsız cumhuriyet Lend-Lease yardımından yararlanabilir hâle geldi. Resmî karar 7 Kasım’da imzalanmıştı. Londra’nın da desteklediği adım, Türkiye’nin Alman baskısına direncini güçlendirmeyi ve Ankara’yı Müttefiklere yakın tutmayı amaçlıyordu. Dört gün sonra ABD’nin kendisi de savaştaydı."
            },
            tags: ["tr", "dip"]
          },
          {
            d: "5–6",
            h: { en: "The Soviet counter-offensive before Moscow", tr: "Moskova önünde Sovyet karşı taarruzu" },
            x: {
              en: "On 5 December, in temperatures below −30 °C, the Kalinin Front attacked north of Moscow, and on 6 December the Western Front and the right wing of the Southwestern Front followed, strengthened by newly raised reserve armies and divisions transferred from the Far East. Klin was retaken on 15 December and Kalinin on 16 December; within weeks the Germans had been thrown back 100–250 kilometres from the capital. Hitler forbade retreat with his “halt order” of 16 December, dismissed Field Marshal von Brauchitsch on 19 December and took personal command of the army; Guderian and other generals soon followed Brauchitsch into disgrace.",
              tr: "5 Aralık’ta −30 °C’nin altındaki soğukta Kalinin Cephesi Moskova’nın kuzeyinde saldırıya geçti; 6 Aralık’ta yeni kurulmuş yedek ordular ve Uzak Doğu’dan getirilen tümenlerle güçlendirilmiş Batı Cephesi ile Güneybatı Cephesi’nin sağ kanadı onu izledi. Klin 15 Aralık’ta, Kalinin 16 Aralık’ta geri alındı; birkaç hafta içinde Almanlar başkentten 100–250 kilometre geri atılmıştı. Hitler 16 Aralık tarihli “durma emri”yle geri çekilmeyi yasakladı, 19 Aralık’ta Mareşal von Brauchitsch’i görevden alıp ordunun komutasını bizzat üstlendi; Guderian ve başka generaller de çok geçmeden Brauchitsch’in akıbetine uğradı."
            },
            tags: ["east"]
          },
          {
            d: "7",
            h: { en: "Pearl Harbor", tr: "Pearl Harbor" },
            x: {
              en: "At 07:48 on Sunday 7 December the first of two waves — 353 aircraft in all from six Japanese carriers — struck the US Pacific Fleet at Pearl Harbor, Hawaii. In less than two hours eight battleships were sunk or damaged, 188 aircraft destroyed and 2,403 Americans killed, 1,177 of them aboard USS Arizona when her forward magazine exploded; Japan lost 29 aircraft and five midget submarines. But the fleet’s carriers were at sea and the oil tanks and repair yards were left intact: a tactical triumph and a strategic blunder that united the American people for war.",
              tr: "7 Aralık Pazar sabahı saat 07.48’de altı Japon uçak gemisinden kalkan toplam 353 uçaklık iki dalganın ilki, Hawaii’deki Pearl Harbor’da ABD Pasifik Filosu’na saldırdı. İki saatten kısa sürede sekiz zırhlı batırıldı ya da hasar gördü, 188 uçak yok edildi ve 2.403 Amerikalı öldü; bunların 1.177’si ön cephaneliği infilak eden USS Arizona’daydı. Japonya 29 uçak ve beş cep denizaltısı kaybetti. Ama filonun uçak gemileri denizdeydi, akaryakıt tankları ve onarım tesisleri de sağlam kalmıştı: taktik bir zafer, ama Amerikan halkını savaş için birleştiren stratejik bir hataydı."
            },
            tags: ["pac", "air"]
          },
          {
            d: "8",
            h: { en: "“A date which will live in infamy”", tr: "“Utançla anılacak bir tarih”" },
            x: {
              en: "Addressing Congress, Roosevelt called 7 December “a date which will live in infamy”; within the hour the Senate voted for war 82–0 and the House 388–1. Japan’s offensive had in fact opened with landings at Kota Bharu in northern Malaya about an hour before Pearl Harbor, followed within hours by landings in Thailand and attacks on Hong Kong, Guam, Wake and the Philippines, where American aircraft were caught on the ground at Clark Field. Britain and the Netherlands declared war on Japan, and China — at war with Japan since 1937 — formally declared war on Japan, Germany and Italy.",
              tr: "Kongre’ye hitap eden Roosevelt 7 Aralık’ı “utançla anılacak bir tarih” diye niteledi; bir saat içinde Senato 82’ye 0, Temsilciler Meclisi 388’e 1 oyla savaş kararı aldı. Japon taarruzu aslında Pearl Harbor’dan yaklaşık bir saat önce Malaya’nın kuzeyinde Kota Bharu’ya yapılan çıkarmayla başlamıştı; birkaç saat içinde Tayland’a çıkarmalar ve Hong Kong’a, Guam’a, Wake’e ve Amerikan uçaklarının Clark Field’da yerde yakalandığı Filipinler’e saldırılar geldi. Britanya ve Hollanda Japonya’ya savaş ilan etti; 1937’den beri Japonya ile savaşan Çin de Japonya’ya, Almanya’ya ve İtalya’ya resmen savaş ilan etti."
            },
            tags: ["pac", "dip"]
          },
          {
            d: "8",
            h: { en: "Chełmno: the gassing of Jews begins", tr: "Chełmno: Yahudilerin gazla öldürülmesi başlıyor" },
            x: {
              en: "At Chełmno (Kulmhof), a village north-west of Łódź in the annexed Warthegau, the SS began murdering Jews in gas vans: victims from nearby towns, and later from the Łódź ghetto, were locked into sealed lorries and killed with exhaust gas on the way to mass graves in the forest. It was the first stationary killing centre of the “Final Solution”. At least 152,000 Jews, as well as Roma and Poles, were murdered there by 1945.",
              tr: "İlhak edilmiş Warthegau’da, Łódź’un kuzeybatısındaki Chełmno (Kulmhof) köyünde SS, Yahudileri gaz kamyonlarında öldürmeye başladı: yakın kasabalardan, sonra da Łódź gettosundan getirilen kurbanlar hava geçirmez kamyonlara kilitleniyor ve ormandaki toplu mezarlara giderken egzoz gazıyla öldürülüyordu. “Nihai Çözüm”ün ilk sabit öldürme merkeziydi bu. 1945’e kadar burada en az 152.000 Yahudi, ayrıca Romanlar ve Polonyalılar katledildi."
            },
            tags: ["hol"]
          },
          {
            d: "10–19",
            h: { en: "Britain’s darkest fortnight at sea", tr: "Britanya’nın denizdeki en karanlık iki haftası" },
            x: {
              en: "On 10 December Japanese naval bombers from Indochina found the battleship Prince of Wales and the battlecruiser Repulse off Kuantan, Malaya, without air cover, and sank both within two hours; some 840 men died, among them Admiral Sir Tom Phillips. It was the first time capital ships under way at sea had been sunk by aircraft alone, and Churchill later wrote that in all the war he received no more direct shock. On 19 December Italian frogmen riding “human torpedoes” crippled the battleships Queen Elizabeth and Valiant inside Alexandria harbour, and that same night Force K ran into a minefield off Tripoli, where the cruiser Neptune went down with all but one of her crew.",
              tr: "10 Aralık’ta Çinhindi’nden kalkan Japon deniz bombardıman uçakları, hava koruması olmayan Prince of Wales zırhlısını ve Repulse muharebe kruvazörünü Malaya’daki Kuantan açıklarında yakalayıp iki saat içinde ikisini de batırdı; aralarında Amiral Sir Tom Phillips’in de bulunduğu 840 kadar kişi öldü. Seyir hâlindeki ana muharebe gemileri ilk kez yalnızca uçaklar tarafından batırılmıştı; Churchill daha sonra bütün savaş boyunca bundan daha sarsıcı bir haber almadığını yazacaktı. 19 Aralık’ta “insanlı torpidolar” süren İtalyan kurbağa adamlar İskenderiye limanının içinde Queen Elizabeth ve Valiant zırhlılarını devre dışı bıraktı; aynı gece K Kuvveti Trablus açıklarında bir mayın tarlasına daldı ve Neptune kruvazörü bir kişi dışında bütün mürettebatıyla battı."
            },
            tags: ["sea", "pac", "med"]
          },
          {
            d: "11–12",
            h: { en: "Hitler declares war on the United States", tr: "Hitler ABD’ye savaş ilan ediyor" },
            x: {
              en: "On 11 December Hitler told the Reichstag that Germany was at war with the United States — a step no treaty obliged him to take — and Italy followed the same day. On 12 December, addressing Nazi Party leaders in the Reich Chancellery, he returned to his “prophecy” of January 1939; according to Goebbels’s diary, he declared that the world war had come and that the annihilation of the Jews must be its necessary consequence. On 22 December Churchill arrived in Washington for the Arcadia Conference, which confirmed the strategy of defeating Germany first.",
              tr: "11 Aralık’ta Hitler Reichstag’da Almanya’nın ABD ile savaşta olduğunu açıkladı —hiçbir antlaşmanın onu zorunlu kılmadığı bir adımdı bu— ve İtalya da aynı gün onu izledi. 12 Aralık’ta Reich Başbakanlığı’nda Nazi Partisi yöneticilerine hitap ederken Ocak 1939’daki “kehaneti”ne döndü; Goebbels’in günlüğüne göre dünya savaşının geldiğini ve Yahudilerin yok edilmesinin bunun zorunlu sonucu olması gerektiğini söyledi. 22 Aralık’ta Churchill, önce Almanya’yı yenme stratejisini teyit edecek Arcadia Konferansı için Washington’a geldi."
            },
            tags: ["dip", "hol"]
          },
          {
            d: "23–25",
            h: { en: "Wake falls; Hong Kong’s Black Christmas", tr: "Wake düşüyor; Hong Kong’un Kara Noeli" },
            x: {
              en: "On Wake Island, US Marines had thrown back a first Japanese landing on 11 December and sunk two destroyers, but a second assault overwhelmed the atoll on 23 December. In Hong Kong, British, Canadian, Indian and local volunteer troops held out for a week after the Japanese landed on the island on 18 December; on the afternoon of 25 December — “Black Christmas” — Governor Sir Mark Young surrendered. That morning Japanese soldiers had massacred wounded men and nurses at the St Stephen’s College hospital, and some 10,000 defenders went into years of hunger and forced labour as prisoners.",
              tr: "Wake Adası’nda ABD deniz piyadeleri 11 Aralık’ta ilk Japon çıkarmasını püskürtmüş ve iki muhrip batırmıştı; ama 23 Aralık’taki ikinci saldırı mercan adasını ele geçirdi. Hong Kong’da İngiliz, Kanadalı, Hintli ve yerel gönüllü birlikler Japonların 18 Aralık’ta adaya çıkmasından sonra bir hafta daha direndi; 25 Aralık öğleden sonra —“Kara Noel”de— Vali Sir Mark Young teslim oldu. O sabah Japon askerleri St Stephen’s College hastanesinde yaralıları ve hemşireleri katletmişti; 10.000 kadar savunucu yıllar sürecek bir açlık ve zorla çalıştırma esaretine girdi."
            },
            tags: ["pac", "asia"]
          }
        ]
      }
    ]
  });
})();
