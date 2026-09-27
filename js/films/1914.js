/* The Great War — films for 1914 (June–December).
   Screenplay format: see docs/film-dsl.md. Every part runs at least two minutes.
   Quotation marks in subtitles: q:"doc" documented, q:"para" close paraphrase, q:"att" attributed. */

/* ======================= JUNE 1914 ======================= */
GW.film("1914-06", {
  title: ["The Shots at Sarajevo", "Saraybosna'daki Kurşunlar"],
  date: ["June 1914", "Haziran 1914"],
  mood: "day",
  poster: [1, 1, 0.62],
  topics: [
    {
      title: ["Vidovdan in Sarajevo", "Saraybosna'da Vidovdan"],
      when: ["Sunday 28 June 1914, morning", "28 Haziran 1914 Pazar, sabah"],
      shots: [
        {
          set: "map", mood: "amber", cam: { m: "push", at: "sarajevo", k1: 1.22 },
          o: { view: [13.5, 26, 41.2, 47.2], title: ["Bosnia-Herzegovina", "Bosna-Hersek"], sub: ["Annexed by Austria-Hungary, 1908", "1908'de Avusturya-Macaristan'a katıldı"],
            places: ["sarajevo", "belgrade", "vienna", "budapest"], rings: [{ at: "sarajevo", t: 0.55, r: 38 }], stamp: ["June 1914", "Haziran 1914"] },
          beats: [
            { who: "nar", say: ["Summer 1914. Bosnia-Herzegovina had been run from Vienna since 1878, and in 1908 Austria-Hungary annexed it outright.",
              "1914 yazı. Bosna-Hersek 1878'den beri Viyana'dan yönetiliyordu; 1908'de Avusturya-Macaristan onu doğrudan ilhak etti."] },
            { who: "nar", say: ["Many young Bosnian Serbs dreamed of union with neighbouring Serbia. A few of them were ready to kill for it.",
              "Pek çok genç Bosnalı Sırp, komşu Sırbistan'la birleşmenin hayalini kuruyordu. İçlerinden birkaçı bunun için öldürmeye hazırdı."] },
            { who: "nar", say: ["The heir to the throne, Archduke Franz Ferdinand, came to watch army manoeuvres. His visit to the capital, Sarajevo, was fixed for Sunday, 28 June.",
              "Tahtın varisi Arşidük Franz Ferdinand, ordu manevralarını izlemeye gelmişti. Başkent Saraybosna ziyareti 28 Haziran Pazar gününe konmuştu."] },
            { who: "nar", say: ["It was Vidovdan, St Vitus's Day, when Serbs remember the battle of Kosovo, fought against the Ottomans in 1389.",
              "O gün Vidovdan'dı, yani Aziz Vitus Günü: Sırpların, 1389'da Osmanlılara karşı yapılan Kosova Savaşı'nı andığı gün."] }
          ]
        },
        {
          set: "quay", mood: "day", cam: "still",
          where: ["Sarajevo · the Appel Quay · about 10.10", "Saraybosna · Appel Rıhtımı · saat 10.10 sularında"],
          cast: [
            { id: "car1", k: "car", x: -260, y: 742, s: 1.7, depth: 0.9, occ: [[-62, "peak"], [8, "kepi", true], [46, "womanhat"]] },
            { id: "car2", k: "car", x: -250, y: 742, s: 1.65, depth: 0.9, occ: [[-62, "peak"], [10, "kepi"], [48, "kepi"]] },
            { id: "cab", k: "civ", hat: "bare", x: 1000, face: -1 },
            { id: "w1", k: "woman", x: 1250, face: -1 }, { id: "c1", k: "civ", hat: "boater", x: 1390, face: -1 }
          ],
          beats: [
            { who: "nar", say: ["Along the Appel Quay, the riverside road the motorcade would take, six young conspirators waited among the crowds. Their organiser, Danilo Ilić, made seven.",
              "Arabaların geçeceği nehir kıyısındaki Appel Rıhtımı boyunca, kalabalığın arasında altı genç komplocu bekliyordu. Örgütleyicileri Danilo İliç'le yedi kişiydiler."] },
            { who: "nar", say: ["Their bombs and pistols had come from Belgrade, through officers of a secret society, the Black Hand, led by Colonel Dragutin Dimitrijević, known as 'Apis'.",
              "Bombaları ve tabancaları Belgrad'dan gelmişti; bunları, 'Apis' diye bilinen Albay Dragutin Dimitriyeviç'in başındaki gizli örgüt Kara El'in subayları sağlamıştı."] },
            { who: "nar", say: ["At about ten past ten the cars came along the quay. Nedeljko Čabrinović, a printer's apprentice, knocked the cap off his bomb against a lamppost and threw it.",
              "Saat onu on geçe sularında arabalar rıhtımdan geldi. Matbaa çırağı Nedeljko Çabrinoviç, bombasının kapsülünü bir sokak lambasına vurup kırdı ve fırlattı."],
              cue: "car1:move:1900:0.1 +2 car2:move:1900:0.1 +7.4 cab:point:2.5 +8.5 boom:830:745:1.2:0.95 shake:12 car2:stop +8.8 w1:turn c1:turn", hold: 1200 },
            { who: "nar", say: ["The bomb bounced off the Archduke's car and burst beneath the car behind. Officers and onlookers, around twenty people in all, were wounded.",
              "Bomba Arşidük'ün arabasından sekip arkadaki arabanın altında patladı. Subaylar ve seyirciler, toplam yirmi kadar kişi yaralandı."] },
            { who: "nar", say: ["Čabrinović swallowed poison and leapt into the Miljacka. The poison only made him sick, and the river was a few inches deep. He was dragged out and arrested.",
              "Çabrinoviç zehir yuttu ve Miljacka'ya atladı. Zehir yalnızca midesini bulandırdı; nehir de birkaç parmak derinliğindeydi. Sudan çıkarılıp tutuklandı."],
              cue: "cab:run:-300" }
          ]
        },
        {
          set: "square", mood: "day", cam: { m: "push", k1: 1.12 },
          where: ["Sarajevo · the Town Hall · 10.20", "Saraybosna · Belediye Binası · 10.20"],
          o: { building: "moorish", steps: true, crowd: { hats: ["fez", "boater", "womanhat", "bowler", "bare"] }, banners: ["at", "at"] },
          cast: [
            { id: "mayor", k: "civ", hat: "fez", x: 690, y: 624, s: 0.62, depth: 0.46, act: "read", paper: true },
            { id: "ff", k: "officer", side: "at", hat: "kepi", col: "#71849b", x: 860, y: 624, s: 0.62, depth: 0.46, face: -1 },
            { id: "sophie", k: "woman", col: "#d3cbbb", x: 930, y: 624, s: 0.6, depth: 0.46, face: -1 }
          ],
          beats: [
            { who: "nar", say: ["At the Town Hall the mayor, Fehim Čurčić, began his speech of welcome as if nothing had happened.",
              "Belediye Binası'nda Belediye Başkanı Fehim Çurçiç, hiçbir şey olmamış gibi hoş geldiniz konuşmasına başladı."] },
            { who: "nar", say: ["Witnesses remembered the Archduke cutting him short: he had come as a guest, he said, and he had been greeted with bombs.",
              "Tanıklara göre Arşidük onun sözünü kesti: buraya misafir olarak geldiğini, ama bombalarla karşılandığını söyledi."], cue: "ff:point:1.4" },
            { who: "nar", say: ["Then he calmed himself and read his own reply. The programme, it was decided, would go on.",
              "Sonra kendini toparlayıp kendi cevabını okudu. Programa devam edilmesine karar verildi."], cue: "ff:read" }
          ]
        }
      ]
    },
    {
      title: ["The Wrong Turn", "Yanlış Dönüş"],
      when: ["28 June 1914, 10.45 to 11.30", "28 Haziran 1914, 10.45 ile 11.30 arası"],
      shots: [
        {
          set: "hall", mood: "amber", cam: "still",
          where: ["Inside the Town Hall", "Belediye Binası'nın içi"],
          o: { kind: "palace", plain: true, carpet: false, portrait: "kaiser", windows: 2, chandeliers: [[800, 150, 0.8]] },
          cast: [
            { id: "ff", k: "officer", side: "at", hat: "kepi", col: "#71849b", x: 600 },
            { id: "potiorek", k: "officer", side: "at", hat: "kepi", x: 930, face: -1 },
            { id: "harrach", k: "officer", side: "at", hat: "peak", x: 1130, face: -1 }
          ],
          beats: [
            { who: "nar", say: ["Franz Ferdinand asked to visit the wounded officers in the garrison hospital. The route was changed: straight along the quay, away from the narrow streets.",
              "Franz Ferdinand, garnizon hastanesindeki yaralı subayları ziyaret etmek istedi. Güzergâh değişti: dar sokaklardan uzak durulacak, doğrudan rıhtım boyunca gidilecekti."], cue: "ff:point:1.5" },
            { who: "nar", say: ["The change never reached the drivers of the leading cars. Most historians lay the blame on the governor, General Oskar Potiorek, and his staff.",
              "Bu değişiklik öndeki arabaların şoförlerine hiç ulaşmadı. Tarihçilerin çoğu bunun sorumluluğunu Vali General Oskar Potiorek'e ve kurmaylarına yükler."] },
            { who: "nar", say: ["Count Franz von Harrach, whose car it was, stood on its left running board to shield the Archduke with his own body.",
              "Arabanın sahibi Kont Franz von Harrach, Arşidük'ü kendi bedeniyle korumak için arabanın sol basamağına çıktı."], cue: "harrach:salute" }
          ]
        },
        {
          set: "quay", mood: "day", cam: { m: "push", at: [900, 640], k1: 1.2 },
          where: ["The corner of Franz Joseph Street · 10.50", "Franz Joseph Caddesi köşesi · 10.50"],
          cast: [
            { id: "car", k: "car", x: -300, y: 745, s: 1.75, depth: 0.9, occ: [[-62, "peak"], [8, "kepi", true], [46, "womanhat"], [-20, "kepi"]] },
            { id: "princip", k: "civ", hat: "bare", x: 1180, face: -1 },
            { id: "c1", k: "civ", hat: "boater", x: 1330, face: -1 }, { id: "w1", k: "woman", x: 1440, face: -1 }
          ],
          beats: [
            { who: "nar", say: ["At the Latin Bridge the leading cars turned right into Franz Joseph Street, as the old plan said. Leopold Lojka, driving the Archduke, followed them.",
              "Latin Köprüsü'nde öndeki arabalar, eski plana uyarak sağa, Franz Joseph Caddesi'ne döndü. Arşidük'ün şoförü Leopold Lojka da onları izledi."],
              cue: "car:move:850:0.13" },
            { who: "potiorek", q: "para", src: "Potiorek's correction as reported in Harrach's account; Dedijer 1966; Clark 2012",
              say: ["Wrong way! We are to go along the Appel Quay!", "Yanlış yol! Appel Rıhtımı'ndan gidecektik!"], cue: "car:stop" },
            { who: "nar", say: ["Lojka braked to put the car into reverse. For a few seconds the open car stood still, a few feet from the pavement.",
              "Lojka geri vitese takmak için fren yaptı. Üstü açık araba birkaç saniye, kaldırımın birkaç adım ötesinde kıpırtısız durdu."] },
            { who: "nar", say: ["On that pavement, close to Moritz Schiller's delicatessen, stood Gavrilo Princip, nineteen years old. He stepped forward and fired twice.",
              "O kaldırımda, Moritz Schiller'in şarküteri dükkânının yakınında, on dokuz yaşındaki Gavrilo Princip duruyordu. Öne çıktı ve iki el ateş etti."],
              cue: "+2.4 princip:walk:1090:0.07 +5.6 princip:shoot +6 flash:0.45 muzzle:1004:604 +6.7 muzzle:1004:604 +7.4 c1:run:1600 w1:turn", hold: 1800 },
            { who: "harrach", q: "att", src: "Count Harrach's own account: 'Leiden Eure Kaiserliche Hoheit sehr?'",
              say: ["Is Your Imperial Highness suffering very badly?", "İmparatorluk Hazretleri çok acı çekiyor mu?"] },
            { who: "ff", q: "att", src: "Harrach's account: 'Sopherl! Sopherl! Sterbe nicht! Bleibe am Leben für unsere Kinder!'",
              say: ["Sophie! Sophie! Don't die! Stay alive for our children!", "Sophie! Sophie! Ölme! Çocuklarımız için yaşa!"] },
            { who: "ff", q: "att", src: "Harrach's account: 'Es ist nichts', repeated as he lost consciousness",
              say: ["It is nothing… it is nothing.", "Bir şey yok… bir şey yok."] }
          ]
        },
        {
          set: "street", mood: "day", cam: { m: "panR", hand: 0.6 },
          where: ["Sarajevo · moments later", "Saraybosna · birkaç dakika sonra"],
          o: { vista: "minaret", lit: 0.1 },
          cast: [
            { id: "princip", k: "civ", hat: "bare", x: 760, act: "kneel" },
            { id: "p1", k: "officer", side: "at", hat: "kepi", x: 420, move: [300, 640, 0.02, 0.2] },
            { id: "p2", k: "civ", hat: "bowler", x: 1180, face: -1, act: "point", arg: 1.3 },
            { id: "p3", k: "civ", hat: "flatcap", x: 1000, face: -1, act: "raise" }
          ],
          beats: [
            { who: "nar", say: ["Princip turned the pistol on himself and swallowed poison. Both failed. The crowd seized him before the police could drag him away.",
              "Princip tabancayı kendine çevirdi ve zehir yuttu; ikisi de işe yaramadı. Polis onu götürene kadar kalabalık üzerine çullandı."] },
            { who: "nar", say: ["He was a Bosnian Serb, a subject of Austria-Hungary rather than of Serbia. Because he was under twenty, the law did not allow him to be hanged.",
              "Princip, Sırbistan'ın değil Avusturya-Macaristan'ın uyruğu olan bir Bosnalı Sırp'tı. Yirmi yaşından küçük olduğu için yasalar onun asılmasına izin vermiyordu."] },
            { who: "nar", say: ["The car raced to the governor's residence, the Konak. Sophie was dead or dying when they arrived. Franz Ferdinand died about a quarter of an hour later.",
              "Araba hızla valinin konutu Konak'a gitti. Vardıklarında Sophie ya ölmüştü ya da ölmek üzereydi. Franz Ferdinand yaklaşık çeyrek saat sonra öldü."] }
          ]
        }
      ]
    },
    {
      title: ["The News Travels", "Haber Yayılıyor"],
      when: ["28 June to early July 1914", "28 Haziran – Temmuz başı 1914"],
      shots: [
        {
          set: "sea", mood: "day", cam: "panR",
          where: ["Kiel · the regatta of Kiel Week", "Kiel · Kiel Haftası yat yarışları"],
          o: { coast: "left", horizon: 600, clouds: 5 },
          cast: [
            { id: "meteor", k: "ship", ship: "dhow", x: 1050, y: 700, s: 1.2 },
            { id: "y2", k: "ship", ship: "dhow", x: 460, y: 640, s: 0.5 },
            { id: "launch", k: "boat", x: -200, y: 740, s: 1 }
          ],
          beats: [
            { who: "nar", say: ["In northern Germany, Kaiser Wilhelm II was racing his yacht Meteor at the Kiel regatta. A launch came out to him with a telegram.",
              "Kuzey Almanya'da Kayzer II. Wilhelm, Kiel yat yarışlarında Meteor adlı yatıyla yarışıyordu. Bir motor ona bir telgraf getirdi."], cue: "launch:move:840:0.09" },
            { who: "nar", say: ["The Kaiser broke off Kiel Week and hurried back to Berlin. Only a fortnight earlier he had been Franz Ferdinand's guest at Konopiště.",
              "Kayzer, Kiel Haftası'nı yarıda bırakıp hemen Berlin'e döndü. Daha iki hafta önce Konopiště'de Franz Ferdinand'ın konuğu olmuştu."] }
          ]
        },
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [700, 560] },
          where: ["Bad Ischl · the Emperor's summer villa", "Bad Ischl · İmparator'un yazlık köşkü"],
          o: { kind: "office", city: "town", outside: "trees", mapView: [8, 28, 42, 52] },
          cast: [
            { id: "fj", k: "emperor", x: 640, act: "read", paper: true },
            { id: "paar", k: "officer", side: "at", hat: "bare", x: 980, face: -1, act: "attention" }
          ],
          beats: [
            { who: "nar", say: ["At his summer villa in Bad Ischl, Emperor Franz Joseph, eighty-three years old, read the news. He had never been close to his nephew.",
              "Bad Ischl'deki yazlık köşkünde seksen üç yaşındaki İmparator Franz Joseph haberi okudu. Yeğeniyle hiçbir zaman yakın olmamıştı."] },
            { who: "fj", q: "att", src: "Attributed via his adjutant-general Count Paar (A. von Margutti, Vom alten Kaiser, 1921); wording not verified",
              say: ["A higher power has restored the order which I, unfortunately, was unable to maintain.", "Yüce bir güç, benim ne yazık ki koruyamadığım düzeni yeniden kurdu."] },
            { who: "nar", say: ["He meant the marriage: Sophie had been only a countess, and court rules had kept her in her husband's shadow. They followed her even in death.",
              "Kastettiği evlilikti: Sophie yalnızca bir kontesti ve saray kuralları onu kocasının gölgesinde tutmuştu. Bu kurallar ölümünde bile peşini bırakmadı."] },
            { who: "nar", say: ["The funeral in Vienna on 3 July was brief. The couple were laid to rest at Artstetten castle, because Sophie could not lie in the Habsburg crypt.",
              "3 Temmuz'da Viyana'daki cenaze töreni kısa tutuldu. Sophie Habsburg mahzenine konamayacağı için çift, Artstetten Şatosu'nda toprağa verildi."] }
          ]
        },
        {
          set: "street", mood: "fire", cam: { m: "push", hand: 0.5 },
          where: ["Sarajevo · the night of 28 June", "Saraybosna · 28 Haziran gecesi"],
          o: { vista: "minaret", lit: 0.05 },
          cast: [
            { id: "r1", k: "worker", x: 600, act: "raise" }, { id: "r2", k: "civ", hat: "fez", x: 820, act: "cheer" },
            { id: "r3", k: "worker", x: 1060, face: -1, act: "raise" }
          ],
          beats: [
            { who: "nar", say: ["For two days anti-Serb riots swept through Sarajevo. Serb-owned shops, schools and homes were smashed and looted.",
              "İki gün boyunca Saraybosna'yı Sırp karşıtı ayaklanmalar kasıp kavurdu. Sırplara ait dükkânlar, okullar ve evler yakılıp yağmalandı."], cue: "boom:1200:700:0.5:0.6" },
            { who: "nar", say: ["In Vienna, the men who had long wanted a war with Serbia, above all the chief of the general staff, Conrad von Hötzendorf, saw their chance.",
              "Viyana'da uzun zamandır Sırbistan'la savaş isteyenler, özellikle de Genelkurmay Başkanı Conrad von Hötzendorf, fırsatın geldiğini düşündü."] },
            { who: "nar", say: ["Serbia's government had not ordered the killing, although it had heard warnings of a plot. Vienna would not wait to find out.",
              "Sırp hükümeti suikast emrini vermemişti; ancak bir komplo olduğuna dair uyarılar almıştı. Viyana bunun aslını öğrenmeyi beklemeyecekti."] }
          ]
        },
        {
          set: "map", mood: "amber", cam: { m: "pull", k0: 1.12 },
          o: { view: "europe", title: ["Europe, summer 1914", "Avrupa, 1914 yazı"], sub: ["Two armed blocs", "Silahlı iki blok"],
            places: ["sarajevo", "istanbul"], rings: [{ at: "sarajevo", t: 0.05, r: 30 }],
            pins: [{ at: "berlin", side: "c", t: 0.12, label: ["Germany", "Almanya"] }, { at: "vienna", side: "c", t: 0.18 },
              { at: "paris", side: "e", t: 0.3, label: ["France", "Fransa"] }, { at: "petrograd", side: "e", t: 0.36, label: ["Russia", "Rusya"] },
              { at: "london", side: "e", t: 0.44, label: ["Britain", "Britanya"] }, { at: "istanbul", side: "n", t: 0.62, label: ["Neutral", "Tarafsız"] }] },
          beats: [
            { who: "nar", say: ["Europe was split into two armed camps: Germany and Austria-Hungary on one side, France and Russia on the other. Britain was tied to them more loosely.",
              "Avrupa iki silahlı kampa bölünmüştü: bir yanda Almanya ve Avusturya-Macaristan, öbür yanda Fransa ve Rusya. Britanya onlara daha gevşek bağlarla bağlıydı."] },
            { who: "nar", say: ["Italy was Germany's ally on paper. When the crisis came, it would stay out.",
              "İtalya kâğıt üzerinde Almanya'nın müttefikiydi. Kriz geldiğinde savaşın dışında kalacaktı."] },
            { who: "nar", say: ["The Ottoman Empire, worn down by the Balkan Wars, belonged to neither camp. It was waiting for two dreadnoughts from British yards, paid for in part by public donations.",
              "Balkan Savaşları'yla yıpranan Osmanlı Devleti hiçbir kampta değildi. İngiliz tersanelerinden, bedeli kısmen halkın bağışlarıyla ödenen iki drednot bekliyordu."] },
            { who: "nar", say: ["Most of Europe went on holiday. Few imagined that two pistol shots in a Balkan town would set the continent alight within weeks.",
              "Avrupa'nın çoğu tatile çıktı. Bir Balkan kasabasında atılan iki kurşunun, birkaç hafta içinde bütün kıtayı ateşe vereceğini pek az kişi düşünüyordu."] }
          ]
        }
      ]
    }
  ]
});
