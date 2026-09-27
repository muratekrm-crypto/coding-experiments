/* The Great War — films for 1916 (January–December).
   Screenplay format: see docs/film-dsl.md. Every part runs at least two minutes.
   Quotation marks in subtitles: q:"doc" documented, q:"para" close paraphrase, q:"att" attributed.
   Facts follow research/y1916.md and its corrections. Where that sheet is still pending, the lines keep
   to mainstream, well-established facts, give ranges or round numbers, and leave unverified sayings out
   or mark them as attributed. */

Object.assign(GW.SPEAKERS, {
  /* documents and anonymous voices */
  msAct: ["Military Service Act, 1916", "Askerlik Hizmeti Yasası, 1916"],
  falkMemoir: ["Falkenhayn, memoirs (1919)", "Falkenhayn, anıları (1919)"],
  officerUk: ["A British officer", "Bir İngiliz subayı"], officerRu: ["A Russian officer", "Bir Rus subayı"],
  officerTr: ["An Ottoman officer", "Bir Osmanlı subayı"], soldierIn: ["An Indian soldier", "Hintli bir asker"],
  soldierRo: ["A Romanian soldier", "Bir Rumen askeri"], soldierNf: ["A Newfoundland soldier", "Newfoundlandlı bir asker"],
  arabFighter: ["A Hejazi fighter", "Hicazlı bir savaşçı"], sailorUk: ["A British sailor", "Bir İngiliz denizci"], refugee: ["A refugee", "Bir muhacir"],
  /* 1916 */
  nikola: ["King Nikola I of Montenegro", "Karadağ Kralı I. Nikola"], vukotic: ["General Janko Vukotić", "General Janko Vukotiç"], vehip: ["Vehip Pasha", "Vehip Paşa"],
  kemalPasa: ["Mustafa Kemal Pasha", "Mustafa Kemal Paşa"],
  kunze: ["Sergeant Felix Kunze", "Çavuş Felix Kunze"], castelnau: ["General Édouard de Castelnau", "General Édouard de Castelnau"],
  driant: ["Lt-Col. Émile Driant", "Yarbay Émile Driant"], raynal: ["Major Sylvain Raynal", "Binbaşı Sylvain Raynal"],
  mangin: ["General Charles Mangin", "General Charles Mangin"], pearse: ["Patrick Pearse", "Patrick Pearse"],
  connolly: ["James Connolly", "James Connolly"], maxwell: ["General Sir John Maxwell", "General Sir John Maxwell"],
  mcmahon: ["Sir Henry McMahon", "Sir Henry McMahon"],
  abdullah: ["Emir Abdullah", "Emir Abdullah"], sassoon16: ["Siegfried Sassoon", "Siegfried Sassoon"],
  ferdinandRo: ["King Ferdinand of Romania", "Romanya Kralı Ferdinand"], bratianu: ["Ion I. C. Brătianu", "Ion I. C. Brătianu"],
  mackensen: ["Field Marshal August von Mackensen", "Mareşal August von Mackensen"],
  rasputin: ["Grigori Rasputin", "Grigori Rasputin"], yusupov: ["Prince Felix Yusupov", "Prens Feliks Yusupov"], zita: ["Empress Zita", "İmparatoriçe Zita"]
});

/* ======================= JANUARY 1916 ======================= */
GW.film("1916-01", {
  title: ["The Last Boats", "Son Filikalar"],
  date: ["January 1916", "Ocak 1916"],
  mood: "night",
  poster: [0, 2, 0.3],
  topics: [
    {
      title: ["Farewell to Gallipoli", "Gelibolu'ya Veda"],
      when: ["Cape Helles, 7–9 January 1916", "Seddülbahir, 7–9 Ocak 1916"],
      shots: [
        {
          set: "map", mood: "amber", cam: { m: "push", at: "helles", k1: 1.22 },
          o: { view: [25.6, 26.8, 39.85, 40.5], title: ["The Gallipoli Peninsula", "Gelibolu Yarımadası"],
            sub: ["The Allied evacuation, December 1915 – January 1916", "Müttefiklerin çekilişi, Aralık 1915 – Ocak 1916"],
            places: ["anzac", "suvla", "helles", "achibaba", "kilitbahir", "canakkale", "imbros"], stamp: ["January 1916", "Ocak 1916"],
            routes: [{ pts: ["suvla", "imbros"], side: "e", at: [0.08, 0.28] }, { pts: ["anzac", [40.2, 26.1], "imbros"], side: "e", at: [0.12, 0.32] }],
            fronts: [{ key: "helles", side: "e", at: [0.36, 0.55] }],
            pins: [{ at: "helles", side: "e", t: 0.42, label: ["Last Allied foothold", "Son Müttefik mevzisi"] }],
            rings: [{ at: [40.1, 26.21], t: 0.72, r: 30 }],
            notes: [{ at: [40.1, 26.21], t: 0.76, text: ["7 January: Ottoman attack at Gully Ravine", "7 Ocak: Zığındere'de Osmanlı taarruzu"], dx: 60, dy: -60 }] },
          beats: [
            { who: "nar", say: ["January 1916. The Allies were leaving Gallipoli. Anzac Cove and Suvla Bay had been emptied in secret on the nights of 18 to 20 December.",
              "Ocak 1916. Müttefikler Gelibolu'dan çekiliyordu. Arıburnu ve Suvla Koyu, 18–20 Aralık gecelerinde gizlice boşaltılmıştı."] },
            { who: "nar", say: ["Only Cape Helles, at the tip of the peninsula, was still held. About 35,000 men, with their guns, mules and stores, still had to be taken off.",
              "Yalnızca yarımadanın ucundaki Seddülbahir hâlâ elde tutuluyordu. Topları, katırları ve erzakıyla birlikte 35.000 kadar askerin daha gemilere bindirilmesi gerekiyordu."] },
            { who: "nar", say: ["Liman von Sanders, the German general commanding the Ottoman Fifth Army, suspected it. On 7 January his infantry attacked near Gully Ravine and were driven back.",
              "Osmanlı 5. Ordusu'nun Alman komutanı Mareşal Liman von Sanders durumu sezmişti. 7 Ocak'ta piyadesi Zığındere yakınında saldırdı, ancak geri püskürtüldü."] }
          ]
        },
        {
          set: "beach", mood: "night", cam: { m: "push", at: [1000, 700], k1: 1.12 }, fx: "fog",
          where: ["W Beach, Cape Helles · night of 8–9 January", "Seddülbahir, Teke Koyu · 8–9 Ocak gecesi"],
          o: { sphinx: false, fire: false },
          cast: [
            { id: "s1", k: "soldier", side: "uk", yr: 1915, x: 260, y: 782, s: 1.25, act: "walk", move: [260, 1650, 0.04, 0.62] },
            { id: "s2", k: "soldier", side: "uk", yr: 1915, x: 120, y: 782, s: 1.25, act: "walk", move: [120, 1650, 0.1, 0.7] },
            { id: "s3", k: "soldier", side: "uk", yr: 1915, x: -40, y: 782, s: 1.25, act: "walk", move: [-40, 1650, 0.18, 0.8] },
            { id: "officerUk", k: "officer", side: "uk", hat: "cap", x: 1060, y: 782, s: 1.25, face: -1, lamp: true, sword: false },
            { id: "boat1", k: "boat", x: 1290, y: 796, s: 1.2 },
            { id: "boat2", k: "boat", x: 1520, y: 800, s: 1.05 }
          ],
          beats: [
            { who: "nar", say: ["The last night was 8–9 January. In darkness and in silence, the men came down the communication trenches to the beaches in small parties.",
              "Son gece 8–9 Ocak gecesiydi. Askerler karanlıkta ve sessizce, küçük gruplar hâlinde ulaşım siperlerinden kumsallara indi."] },
            { who: "nar", say: ["A rearguard stayed in the front line to the end, firing now and then as on any other night, so that the Ottoman trenches opposite would notice nothing.",
              "Bir artçı birlik sonuna kadar ön hatta kaldı; karşıdaki Osmanlı siperleri bir şey fark etmesin diye, her gece olduğu gibi arada bir ateş etti."] },
            { who: "officerUk", say: ["Next party, down to the pier. No lights. No talking.", "Sıradaki grup, iskeleye. Işık yok. Konuşmak yok."], cue: "officerUk:point:1.7" },
            { who: "nar", say: ["Before dawn on 9 January the last boats pushed off. Behind them, slow fuses burned toward the dumps of ammunition and stores left on the beaches.",
              "9 Ocak'ta şafaktan önce son filikalar kıyıdan ayrıldı. Arkalarında, kumsalda bırakılan cephane ve erzak yığınlarına doğru yavaş yanan fitiller ilerliyordu."],
              cue: "boat1:move:1900:0.05 +2.5 boat2:move:1900:0.05 +4 officerUk:walk:1700" }
          ]
        },
        {
          set: "sea", mood: "dawn", cam: "panR",
          where: ["Off Cape Helles · dawn, 9 January 1916", "Seddülbahir açıkları · 9 Ocak 1916, şafak"],
          o: { coast: "left", horizon: 610, clouds: 6 },
          cast: [
            { id: "tr1", k: "ship", ship: "steamer", x: 900, y: 700, s: 0.75 },
            { id: "tr2", k: "ship", ship: "steamer", x: 1250, y: 660, s: 0.5 },
            { id: "dd1", k: "ship", ship: "destroyer", x: 560, y: 760, s: 0.9 }
          ],
          cue: "tr1:move:1900:0.02 tr2:move:1900:0.015 dd1:move:1900:0.025",
          beats: [
            { who: "nar", say: ["Then the dumps went up. From the decks, the soldiers watched the beaches burn. Against all fears, the evacuation had cost almost no lives.",
              "Sonra cephane yığınları havaya uçtu. Askerler güvertelerden yanan kumsalları seyretti. Tüm korkulara rağmen tahliye neredeyse hiç can kaybı olmadan tamamlanmıştı."],
              cue: "+1.2 boom:280:560:1.6:0.3 flash:0.5 shake:6 +3.8 boom:470:585:1.1:0.3 +6 boom:160:545:0.9:0.3" },
            { who: "nar", say: ["At first light Ottoman troops moved into the empty trenches and down to the shore. They found wrecked guns, burning stores and abandoned animals.",
              "Gün ağarırken Osmanlı askerleri boşalan siperlere girip kıyıya indi. Parçalanmış toplar, yanan erzak ve geride bırakılmış hayvanlar buldular."] },
            { who: "nar", say: ["The Çanakkale campaign was over. The Allied armies had spent eight and a half months ashore without reaching the Straits, and the sea road to Russia stayed closed.",
              "Çanakkale Muharebeleri sona ermişti. Müttefik orduları sekiz buçuk ay karada kalmış ama Boğaz'a ulaşamamıştı. Rusya'ya giden deniz yolu kapalı kaldı."] }
          ]
        },
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [760, 560], k1: 1.14 },
          where: ["Constantinople · the Ministry of War", "İstanbul · Harbiye Nezareti"],
          o: { kind: "office", city: "istanbul", outside: "city", mapView: "dardanelles", hour: 9, props: [{ k: "chair", x: 520 }] },
          cast: [
            { id: "clerk", k: "clerk", x: 560, act: "sign" },
            { id: "officerTr", k: "officer", side: "tr", x: 960, face: -1, act: "read", paper: true }
          ],
          beats: [
            { who: "nar", say: ["Turkish General Staff archive figures give 57,370 Ottoman soldiers killed at Çanakkale, within about 214,000 casualties: dead, wounded, sick, missing and prisoners.",
              "Türk Genelkurmayı arşiv kayıtlarına göre Çanakkale'de 57.370 Osmanlı askeri şehit düştü. Ölü, yaralı, hasta, kayıp ve esirlerle toplam zayiat 214.000 civarındaydı."] },
            { who: "nar", say: ["Other estimates of Ottoman casualties run to 250,000 or more. The '250,000 martyrs' once taught in schools came from reading the records' 'losses' as 'dead'.",
              "Başka tahminler Osmanlı zayiatını 250.000'in üzerinde gösterir. Okullarda öğretilen '250.000 şehit' ise kayıtlardaki 'kayıp' sözcüğünün 'ölü' diye okunmasından doğdu."] },
            { who: "nar", say: ["The Allies lost roughly 140,000 to 250,000 men, depending on whether the sick are counted. Among their dead were 8,709 Australians and 2,779 New Zealanders.",
              "Müttefiklerin zayiatı, hastaların sayılıp sayılmamasına göre 140.000 ile 250.000 arasında değişir. Ölüleri arasında 8.709 Avustralyalı ve 2.779 Yeni Zelandalı vardı."] },
            { who: "nar", say: ["British, Irish, French, Indian, Senegalese and Newfoundland soldiers died there too. Most of the dead of both sides still lie on the peninsula.",
              "İngiliz, İrlandalı, Fransız, Hintli, Senegalli ve Newfoundlandlı askerler de orada can verdi. İki tarafın ölülerinin çoğu hâlâ yarımadada yatıyor."] }
          ]
        }
      ]
    },
    {
      title: ["Montenegro Falls", "Karadağ Düşüyor"],
      when: ["The Adriatic, 7–25 January 1916", "Adriyatik, 7–25 Ocak 1916"],
      shots: [
        {
          set: "map", mood: "amber", cam: { m: "push", at: "cetinje", k1: 1.2 },
          o: { view: [17.4, 23.6, 39.3, 44.9], title: ["Montenegro and Albania", "Karadağ ve Arnavutluk"], sub: ["The Austro-Hungarian offensive, January 1916", "Avusturya-Macaristan taarruzu, Ocak 1916"],
            places: ["cetinje", "scutari", "durazzo", "corfu", "belgrade", "salonika"], stamp: ["January 1916", "Ocak 1916"],
            pins: [{ at: [42.42, 18.77], side: "c", t: 0.42, label: ["Kotor (Cattaro)", "Kotor"] }, { at: [42.4, 18.84], side: "c", t: 0.7, label: ["Mount Lovćen", "Lovćen Dağı"] }],
            arrows: [{ from: [42.5, 18.6], to: "cetinje", side: "c", at: [0.72, 0.95], w: 0.8 }] },
          beats: [
            { who: "nar", say: ["Montenegro, a small mountain kingdom on the Adriatic, had fought beside Serbia since 1914. Its king, Nikola I, had ruled for more than half a century.",
              "Adriyatik kıyısındaki küçük dağ krallığı Karadağ, 1914'ten beri Sırbistan'ın yanında savaşıyordu. Kralı I. Nikola yarım asrı aşkın bir süredir tahttaydı."] },
            { who: "nar", say: ["Serbia had been overrun in the autumn. In January 1916 Austria-Hungary turned on Montenegro, striking from its naval base at Kotor, below Mount Lovćen.",
              "Sırbistan sonbaharda çiğnenmişti. Ocak 1916'da Avusturya-Macaristan, Lovćen Dağı'nın eteğindeki Kotor deniz üssünden Karadağ'a yüklendi."] },
            { who: "nar", say: ["Lovćen was the key. From its summit, Montenegrin guns had looked down on the Austro-Hungarian fleet in the bay. Between 7 and 10 January it was stormed.",
              "Kilit nokta Lovćen'di. Karadağ topları zirvesinden, koydaki Avusturya-Macaristan donanmasını gözetliyordu. Dağ, 7–10 Ocak arasında hücumla alındı."] }
          ]
        },
        {
          set: "mountain", mood: "snow", fx: "snow", cam: { m: "panR", hand: 0.4 },
          where: ["The slopes of Mount Lovćen · January 1916", "Lovćen Dağı'nın yamaçları · Ocak 1916"],
          o: { snow: true },
          cast: [
            { id: "gun1", k: "gun", x: 250, y: 790, s: 1.05, elev: 0.38, rate: 3200 },
            { id: "a1", k: "soldier", side: "at", x: 420, act: "march", move: [420, 1350, 0.06, 0.95] },
            { id: "a2", k: "soldier", side: "at", x: 300, act: "march", move: [300, 1230, 0.1, 0.97] },
            { id: "a3", k: "soldier", side: "at", x: 180, act: "march", move: [180, 1110, 0.14, 0.99], depth: 0.92 }
          ],
          beats: [
            { who: "nar", say: ["The attackers had hundreds of guns, some of them aboard warships in the bay. The Montenegrins, short of shells, food and boots, could not hold them.",
              "Saldıranların yüzlerce topu vardı; bunların bir kısmı koydaki savaş gemilerindeydi. Mermisi, yiyeceği ve postalı tükenen Karadağlılar onları durduramadı."],
              cue: "gun1:fire +2.6 boom:1220:560:0.9:0.5 +6 boom:1420:600:0.7:0.5" },
            { who: "nar", say: ["On 13 January Austro-Hungarian troops marched into Cetinje, the royal capital, a town of a few thousand people in a high mountain valley.",
              "13 Ocak'ta Avusturya-Macaristan askerleri, yüksek bir dağ vadisindeki birkaç bin nüfuslu kraliyet başkenti Çetine'ye girdi."] }
          ]
        },
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [720, 560], k1: 1.12 },
          where: ["Cetinje · the royal palace, January 1916", "Çetine · kraliyet sarayı, Ocak 1916"],
          o: { kind: "palace", plain: true, windows: 2, chandeliers: [[800, 160, 0.8]], carpet: false, portrait: true },
          cast: [
            { id: "nikola", k: "officer", side: "rs", hat: "cap", mus: "walrus", col: "#4a4a44", x: 560, medals: true, sword: false },
            { id: "vukotic", k: "officer", side: "rs", hat: "cap", mus: "walrus", x: 960, face: -1, paper: true },
            { id: "min1", k: "minister", x: 1170, face: -1 }
          ],
          beats: [
            { who: "nar", say: ["King Nikola's government asked Vienna for terms, then hesitated. On 19 January the old king left the country for Italy, and later France.",
              "Kral Nikola'nın hükümeti Viyana'dan şartları sordu, sonra duraksadı. 19 Ocak'ta yaşlı kral ülkeden ayrılıp İtalya'ya, ardından Fransa'ya gitti."], cue: "nikola:walk:300" },
            { who: "nar", say: ["On 25 January General Janko Vukotić ordered the Montenegrin army to lay down its arms and disperse. In effect, it was Montenegro's capitulation.",
              "25 Ocak'ta General Janko Vukotiç, Karadağ ordusuna silahlarını bırakıp dağılma emri verdi. Bu, fiilen Karadağ'ın teslim olması demekti."], cue: "vukotic:read" },
            { who: "nar", say: ["Rumours followed the king into exile: some accused him of a secret deal with Vienna. Historians still argue about how far his contacts went.",
              "Söylentiler kralı sürgünde de izledi: bazıları onu Viyana'yla gizlice anlaşmakla suçladı. Tarihçiler bu temasların nereye kadar vardığını hâlâ tartışıyor."] },
            { who: "nar", say: ["Nikola never saw his kingdom again. In 1918 Montenegro was joined to the new Kingdom of Serbs, Croats and Slovenes, and he died in exile in 1921.",
              "Nikola krallığını bir daha hiç görmedi. 1918'de Karadağ, yeni kurulan Sırp-Hırvat-Sloven Krallığı'na katıldı; kral 1921'de sürgünde öldü."] }
          ]
        },
        {
          set: "sea", mood: "storm", cam: "panL",
          where: ["The Adriatic · January–February 1916", "Adriyatik · Ocak–Şubat 1916"],
          o: { coast: "right", horizon: 620, clouds: 9 },
          cast: [
            { id: "st1", k: "ship", ship: "steamer", x: 700, y: 720, s: 0.9, face: -1 },
            { id: "cr1", k: "ship", ship: "cruiser", x: 1120, y: 660, s: 0.5, face: -1 },
            { id: "bt1", k: "boat", x: 1180, y: 770, s: 0.9, face: -1 }
          ],
          cue: "st1:move:-400:0.012 bt1:move:760:0.03",
          beats: [
            { who: "nar", say: ["Further south, what was left of the Serbian army had crossed the mountains of Albania in winter. From January, Allied ships carried them to the Greek island of Corfu.",
              "Daha güneyde, Sırp ordusundan geriye kalanlar kışın Arnavutluk dağlarını aşmıştı. Ocak ayından itibaren Müttefik gemileri onları Yunanistan'ın Korfu Adası'na taşıdı."] },
            { who: "nar", say: ["More than 100,000 soldiers were saved. Thousands were too weak to recover and died on Corfu and the islet of Vido; many were buried at sea.",
              "100.000'i aşkın asker kurtarıldı. Binlercesi toparlanamayacak kadar bitkindi; Korfu'da ve küçük Vido Adası'nda öldüler, pek çoğu denize gömüldü."] },
            { who: "nar", say: ["Rested and re-armed, the Serbs would fight again on the Salonika front. Montenegro stayed under Austro-Hungarian occupation until the autumn of 1918.",
              "Dinlenip yeniden silahlanan Sırplar, Selanik cephesinde yeniden savaşacaktı. Karadağ ise 1918 sonbaharına kadar Avusturya-Macaristan işgalinde kaldı."] }
          ]
        }
      ]
    },
    {
      title: ["Kut and Conscription", "Kût ve Zorunlu Askerlik"],
      when: ["Mesopotamia and London, January 1916", "Mezopotamya ve Londra, Ocak 1916"],
      shots: [
        {
          set: "map", mood: "amber", cam: { m: "push", at: "kut", k1: 1.25 },
          o: { view: "kut", title: ["The siege of Kut", "Kût'ül-Amâre Kuşatması"], sub: ["Besieged since 7 December 1915", "7 Aralık 1915'ten beri kuşatma altında"],
            places: ["kut", "ctesiphon", "baghdad", "basra", "qurna"], stamp: ["January 1916", "Ocak 1916"],
            rings: [{ at: "kut", t: 0.14, r: 34 }],
            arrows: [{ from: [31.85, 47.15], to: [32.55, 46.2], side: "e", at: [0.4, 0.66], label: ["Tigris Corps", "Dicle Kolordusu"] }],
            pins: [{ at: [32.57, 46.27], side: "c", t: 0.7, label: ["Sheikh Sa'ad", "Şeyh Saad"] }, { at: [32.5, 46.08], side: "c", t: 0.8, label: ["Hanna", "Hanna"] }] },
          beats: [
            { who: "nar", say: ["In Mesopotamia, General Charles Townshend's Anglo-Indian division had been besieged at Kut al-Amara since 7 December 1915, inside a loop of the Tigris.",
              "Mezopotamya'da General Charles Townshend'in İngiliz-Hint tümeni, 7 Aralık 1915'ten beri Dicle'nin bir kıvrımındaki Kût'ül-Amâre'de kuşatma altındaydı."] },
            { who: "nar", say: ["A relief force, soon named the Tigris Corps, pushed upriver under General Fenton Aylmer. Ottoman trenches barred the narrow ground between river and marsh.",
              "Kısa süre sonra Dicle Kolordusu adını alan bir kurtarma kuvveti, General Fenton Aylmer komutasında nehir boyunca ilerledi. Osmanlı siperleri nehirle bataklık arasındaki dar alanı kesiyordu."] },
            { who: "nar", say: ["At Sheikh Sa'ad (6–8 January), the Wadi (13 January) and Hanna (21 January) the attacks failed. The relief force lost more than 8,000 men in three weeks.",
              "Şeyh Saad (6–8 Ocak), Vadi (13 Ocak) ve Hanna (21 Ocak) saldırıları başarısız oldu. Kurtarma kuvveti üç haftada 8.000'den fazla asker kaybetti."] }
          ]
        },
        {
          set: "desert", mood: "storm", fx: "rain", cam: { m: "panR", hand: 1 },
          where: ["The Tigris below Kut · January 1916", "Kût'ün aşağısında Dicle · Ocak 1916"],
          o: { river: true },
          cast: [
            { id: "i1", k: "soldier", side: "in", x: 300, act: "charge", move: [300, 1050, 0.08, 0.7] },
            { id: "i2", k: "soldier", side: "in", x: 160, act: "charge", move: [160, 900, 0.1, 0.6] },
            { id: "u1", k: "soldier", side: "uk", yr: 1915, x: 60, act: "charge", move: [60, 950, 0.12, 0.72] },
            { id: "u2", k: "soldier", side: "uk", yr: 1915, x: 480, act: "charge", move: [480, 1200, 0.06, 0.66], depth: 0.9 }
          ],
          beats: [
            { who: "nar", say: ["Winter rain turned the plain into mud. Men attacked across flat, open ground with no cover, straight into rifle and machine-gun fire.",
              "Kış yağmurları ovayı çamura çevirdi. Askerler hiçbir korunağı olmayan dümdüz, açık arazide, doğrudan tüfek ve makineli tüfek ateşinin üzerine yürüdü."],
              cue: "+3 boom:900:760:1:1 +4 i2:fall +6 boom:1180:740:0.9:0.9 +6.4 u2:fall" },
            { who: "nar", say: ["The wounded lay out for hours in the cold. There were too few doctors, boats and stretchers; a later British inquiry condemned the medical arrangements.",
              "Yaralılar soğukta saatlerce yerde kaldı. Doktor, tekne ve sedye yetersizdi; sonradan kurulan bir İngiliz soruşturma kurulu sağlık hizmetlerini ağır biçimde kınadı."], cue: "i1:kneel u1:crouch" },
            { who: "nar", say: ["On the Ottoman side, Nureddin Pasha, the victor of Ctesiphon, was replaced in January by Enver Pasha's uncle Halil (later Halil Kut).",
              "Osmanlı tarafında Selman-ı Pak'ın galibi Nureddin Paşa ocak ayında görevden alındı; yerine Enver Paşa'nın amcası Halil (Kut) getirildi."] },
            { who: "nar", say: ["The Ottoman Sixth Army as a whole was led by the elderly German field marshal Colmar von der Goltz, known to the Ottomans as Goltz Pasha.",
              "6. Ordu'nun tamamı ise yaşlı Alman mareşali Colmar von der Goltz'un, Osmanlıların deyişiyle Goltz Paşa'nın komutasındaydı."] }
          ]
        },
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [800, 560], k1: 1.1 },
          where: ["Kut al-Amara · the garrison headquarters", "Kût'ül-Amâre · garnizon karargâhı"],
          o: { kind: "cellar", bulb: false, flicker: true, props: [{ k: "crate", x: 1250 }] },
          cast: [
            { id: "townshend", k: "officer", side: "uk", hat: "peak", x: 620, act: "read", paper: true, sword: false },
            { id: "soldierIn", k: "officer", side: "in", hat: "turban", x: 980, face: -1, sword: false },
            { id: "sep1", k: "soldier", side: "in", x: 1240, face: -1, act: "sit", pack: false }
          ],
          beats: [
            { who: "nar", say: ["Inside Kut, rations were cut again and again. A search of the town turned up hidden stores of grain, and the garrison's time was stretched into the spring.",
              "Kût'ün içinde tayınlar tekrar tekrar azaltıldı. Kasabada yapılan aramada saklanmış tahıl stokları bulundu; garnizonun dayanma süresi bahara kadar uzadı."] },
            { who: "nar", say: ["Many Indian soldiers would not eat horse meat, for religious reasons, and grew weaker on the shrinking ration. Scurvy and dysentery spread.",
              "Pek çok Hintli asker dinî nedenlerle at eti yemedi ve giderek azalan tayınla daha da zayıf düştü. İskorbüt ve dizanteri yayıldı."] },
            { who: "nar", say: ["Several thousand Arab townspeople were trapped with the garrison, hungry and under the same shells. Their suffering is seldom told.",
              "Birkaç bin Arap kasaba sakini de garnizonla birlikte kuşatmada kalmıştı; onlar da aç ve aynı top ateşi altındaydı. Çektikleri pek anlatılmaz."] }
          ]
        },
        {
          set: "hall", mood: "day", cam: { m: "push", at: [800, 480], k1: 1.1 },
          where: ["London · the House of Commons", "Londra · Avam Kamarası"],
          o: { kind: "parliament", flag: "uk", raised: 0.15 },
          cast: [{ id: "asquith", k: "civ", hat: "bare", x: 800, paper: true }],
          beats: [
            { who: "nar", say: ["In Britain, volunteers were no longer enough to fill the ranks. On 27 January 1916 the Military Service Act received royal assent: Britain turned to conscription.",
              "Britanya'da gönüllüler artık orduyu beslemeye yetmiyordu. 27 Ocak 1916'da Askerlik Hizmeti Yasası kralın onayını aldı: Britanya zorunlu askerliğe geçti."], cue: "asquith:read" },
            { who: "msAct", q: "para", src: "Military Service Act 1916, section 1 (liability of unmarried men and childless widowers aged 18 to 41)",
              say: ["Every unmarried man, and every widower without children, aged from 18 to 41, is deemed to have enlisted for the duration of the war.",
                "18 ile 41 yaş arasındaki her bekâr erkek ile çocuğu olmayan her dul erkek, savaş süresince askere yazılmış sayılır."] },
            { who: "nar", say: ["The law came into force on 2 March. Married men, clergy, the unfit and men in vital war work were exempt. Tribunals heard the cases of conscientious objectors.",
              "Yasa 2 Mart'ta yürürlüğe girdi. Evliler, din adamları, sağlıksızlar ve hayati savaş işlerinde çalışanlar muaf tutuldu. Vicdani retçilerin başvurularına kurullar baktı."] },
            { who: "nar", say: ["In May conscription was extended to married men. Ireland was left out of both laws: forcing conscription there was thought too dangerous.",
              "Mayıs ayında zorunlu askerlik evli erkekleri de kapsayacak biçimde genişletildi. İrlanda ise iki yasanın da dışında bırakıldı; orada zorunlu askerlik fazla tehlikeli görülüyordu."] }
          ]
        }
      ]
    }
  ]
});

/* ======================= FEBRUARY 1916 ======================= */
GW.film("1916-02", {
  title: ["Verdun", "Verdun"],
  date: ["February 1916", "Şubat 1916"],
  mood: "dusk",
  poster: [0, 2, 0.4],
  topics: [
    {
      title: ["21 February", "21 Şubat"],
      when: ["The heights of the Meuse, 21–24 February 1916", "Meuse tepeleri, 21–24 Şubat 1916"],
      shots: [
        {
          set: "map", mood: "amber", cam: { m: "push", at: "verdun", k1: 1.2 },
          o: { view: "verdun", title: ["Verdun, February 1916", "Verdun, Şubat 1916"], sub: ["A salient on the Meuse", "Meuse Nehri üzerinde bir çıkıntı"],
            places: ["verdun", "douaumont", "stmihiel"], stamp: ["21 February 1916", "21 Şubat 1916"],
            fronts: [{ key: "wf1914", side: "c", at: [0.04, 0.24] }],
            rings: [{ at: "verdun", t: 0.12, r: 40 }],
            pins: [{ at: "stmihiel", side: "c", t: 0.32, label: ["Railway cut, 1914", "Demiryolu 1914'te kesildi"] }],
            arrows: [{ from: [49.4, 5.46], to: "douaumont", side: "c", at: [0.76, 0.96], label: ["Fifth Army", "5. Ordu"] }] },
          beats: [
            { who: "nar", say: ["Verdun was an old fortress town on the River Meuse, ringed by forts on the hills. Since 1914 it had stood in a bulge of the French line, facing German guns on three sides.",
              "Verdun, Meuse Nehri kıyısında, tepeleri istihkâmlarla çevrili eski bir kale şehriydi. 1914'ten beri Fransız hattının bir çıkıntısında, üç yandan Alman toplarına açık duruyordu."] },
            { who: "nar", say: ["The main railway had been cut at Saint-Mihiel in 1914. Only a narrow-gauge line and a single road still linked Verdun safely with the rest of France.",
              "Ana demiryolu 1914'te Saint-Mihiel'de kesilmişti. Verdun'u Fransa'nın geri kalanına güvenle bağlayan yalnızca dar hatlı bir demiryolu ile tek bir yol kalmıştı."] },
            { who: "nar", say: ["In 1915 the French had taken many guns out of the forts, believing that concrete could no longer stand up to heavy howitzers.",
              "1915'te Fransızlar, betonun artık ağır obüslere dayanamayacağını düşünerek istihkâmlardaki topların çoğunu sökmüştü."] },
            { who: "nar", say: ["Opposite them, the German Fifth Army of Crown Prince Wilhelm, the Kaiser's eldest son, prepared its attack in secret through the winter.",
              "Karşılarında, Kayzer'in büyük oğlu Veliaht Prens Wilhelm'in komutasındaki Alman 5. Ordusu, kış boyunca taarruzunu gizlice hazırladı."] }
          ]
        },
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [700, 540], k1: 1.14 },
          where: ["German Supreme Army Command · winter 1915–16", "Alman Başkomutanlığı · 1915–16 kışı"],
          o: { kind: "office", city: "town", outside: "trees", mapView: "verdun", hour: 22 },
          cast: [
            { id: "falkenhayn", k: "officer", side: "de", hat: "peak", mus: "brush", x: 620, act: "read", paper: true, sword: false },
            { id: "aide", k: "officer", side: "de", hat: "peak", x: 1000, face: -1, act: "attention", sword: false }
          ],
          beats: [
            { who: "nar", say: ["Why Verdun? Erich von Falkenhayn, chief of the German General Staff, later wrote that he had explained his plan to the Kaiser in a memorandum at Christmas 1915.",
              "Neden Verdun? Alman Genelkurmay Başkanı Erich von Falkenhayn sonradan, planını 1915 Noel'inde Kayzer'e sunduğu bir muhtırayla açıkladığını yazdı."] },
            { who: "falkMemoir", q: "doc", src: "Falkenhayn's memoirs (English ed. General Headquarters 1914–1916, 1919; German ed. 1920), quoting the 'Christmas memorandum' he says he wrote in 1915: 'verbluten'. No original of the memorandum has been found.",
              say: ["… the forces of France will bleed to death …", "… Fransa'nın kuvvetleri kan kaybından ölecek …"], cue: "falkenhayn:point:1.6" },
            { who: "nar", say: ["No copy of that memorandum has ever been found. Several historians think Falkenhayn composed it after the war, to make a failed battle look like a plan.",
              "Bu muhtıranın hiçbir nüshası bulunamadı. Bazı tarihçiler, Falkenhayn'ın başarısız bir muharebeyi baştan tasarlanmış bir plan gibi göstermek için onu savaştan sonra kaleme aldığını düşünür."] },
            { who: "nar", say: ["The Crown Prince's staff said they had simply been ordered to take Verdun. Whatever the intention, the battle became a mill that ground down both armies.",
              "Veliaht Prens'in kurmayları, kendilerine yalnızca Verdun'u almalarının emredildiğini söyledi. Niyet ne olursa olsun, muharebe iki orduyu da öğüten bir değirmene dönüştü."] }
          ]
        },
        {
          set: "nml", mood: "dawn", cam: { m: "panR", hand: 1 },
          where: ["The Bois des Caures, north of Verdun · 21 February 1916, 7.15", "Caures Ormanı, Verdun'un kuzeyi · 21 Şubat 1916, 7.15"],
          o: { bursts: 5, every: 1700, smoke: [[300, 660], [900, 650], [1350, 670]] },
          cast: [
            { id: "driant", k: "officer", side: "fr", x: 700, y: 770, act: "look", binoc: true, mus: "walrus", sword: false },
            { id: "f1", k: "soldier", side: "fr", x: 420, y: 780, act: "crouch" },
            { id: "f2", k: "soldier", side: "fr", x: 1000, y: 780, act: "aim", face: 1 },
            { id: "f3", k: "soldier", side: "fr", x: 1260, y: 784, act: "crouch", face: -1 }
          ],
          beats: [
            { who: "nar", say: ["At 7.15 on the morning of 21 February, more than 1,200 German guns opened fire on a narrow front north of Verdun. The shelling went on into the afternoon.",
              "21 Şubat sabahı saat 7.15'te, 1.200'den fazla Alman topu Verdun'un kuzeyindeki dar bir cephede ateş açtı. Bombardıman öğleden sonraya kadar sürdü."],
              cue: "+1 boom:600:700:1.3:0.6 flash:0.4 shake:10 +3.5 boom:1100:690:1.1:0.6 shake:8 +6 boom:260:710:1:0.6" },
            { who: "nar", say: ["Some 2.5 million shells had been stockpiled for the attack, brought up by about 1,300 ammunition trains. Whole woods were torn to splinters.",
              "Taarruz için yaklaşık 1.300 cephane treniyle 2,5 milyon kadar mermi getirilmişti. Koca ormanlar kıymıklara dönüştü."] },
            { who: "nar", say: ["In the Bois des Caures, Lieutenant-Colonel Émile Driant's two battalions of chasseurs held out for two days. Driant was killed on 22 February.",
              "Caures Ormanı'nda Yarbay Émile Driant'ın iki avcı taburu iki gün direndi. Driant 22 Şubat'ta öldü."], cue: "+5.5 boom:760:740:1:0.95 +6 driant:fall" },
            { who: "nar", say: ["German infantry moved forward in small probing groups, some with flamethrowers. The French fought on from shell holes, and the advance was slower than planned.",
              "Alman piyadesi küçük keşif gruplarıyla, bazıları alev makineleriyle ilerledi. Fransızlar mermi çukurlarından direndi; ilerleme planlanandan yavaş oldu."], cue: "f2:aim f1:aim" }
          ]
        }
      ]
    },
    {
      title: ["Douaumont and Pétain", "Douaumont ve Pétain"],
      when: ["25–26 February 1916", "25–26 Şubat 1916"],
      shots: [
        {
          set: "mountain", mood: "snow", fx: "snow", cam: { m: "push", at: [900, 520], k1: 1.14 },
          where: ["Fort Douaumont · 25 February 1916, afternoon", "Douaumont Kalesi · 25 Şubat 1916, öğleden sonra"],
          o: { snow: true, fort: true },
          cast: [
            { id: "kunze", k: "soldier", side: "de", hat: "pickel", x: 520, act: "walk", move: [520, 1080, 0.3, 0.62] },
            { id: "g1", k: "soldier", side: "de", hat: "pickel", x: 380, act: "walk", move: [380, 900, 0.34, 0.66] },
            { id: "g2", k: "soldier", side: "de", hat: "pickel", x: 250, act: "walk", move: [250, 780, 0.38, 0.7], depth: 0.93 },
            { id: "haupt", k: "officer", side: "de", hat: "pickel", x: -120, t0: 0.6, move: [-120, 520, 0.6, 0.8], sword: false }
          ],
          beats: [
            { who: "nar", say: ["Fort Douaumont, the largest and strongest of Verdun's forts, stood on a hill north-east of the town. By 25 February only a few dozen elderly gunners manned it.",
              "Verdun istihkâmlarının en büyüğü ve en güçlüsü olan Douaumont Kalesi, şehrin kuzeydoğusundaki bir tepedeydi. 25 Şubat'ta içinde yalnızca birkaç düzine yaşlı topçu vardı."] },
            { who: "nar", say: ["That afternoon a small party of Brandenburg Infantry Regiment 24 reached the moat. Sergeant Felix Kunze found a way in and went inside.",
              "O öğleden sonra Brandenburg 24. Piyade Alayı'ndan küçük bir grup hendeğe ulaştı. Çavuş Felix Kunze içeri girecek bir yol buldu ve kaleye daldı."] },
            { who: "nar", say: ["The fort fell without a shot. Kunze's men rounded up the startled garrison, and the officers who followed, Captain Haupt and Lieutenant von Brandis, took charge.",
              "Kale tek kurşun atılmadan düştü. Kunze'nin adamları şaşkın garnizonu topladı; arkadan gelen subaylar, Yüzbaşı Haupt ve Üsteğmen von Brandis komutayı üstlendi."] },
            { who: "nar", say: ["Von Brandis's report reached headquarters first: he and Haupt received the Pour le Mérite, Prussia's highest order. Kunze's part was recognised only later.",
              "Karargâha ilk ulaşan von Brandis'in raporu oldu: o ve Haupt, Prusya'nın en yüksek nişanı Pour le Mérite'i aldı. Kunze'nin payı ancak sonradan kabul gördü."] }
          ]
        },
        {
          set: "hall", mood: "night", cam: { m: "push", at: [800, 560], k1: 1.12 },
          where: ["French headquarters near Verdun · 25 February 1916, 11 p.m.", "Verdun yakınında Fransız karargâhı · 25 Şubat 1916, saat 23.00"],
          o: { kind: "office", city: "town", outside: "trees", mapView: "verdun", hour: 23, phone: true },
          cast: [
            { id: "castelnau", k: "officer", side: "fr", mus: "walrus", x: 620, paper: true, sword: false },
            { id: "petain", k: "officer", side: "fr", mus: "brush", x: 980, face: -1, sword: false }
          ],
          beats: [
            { who: "nar", say: ["The French command was shaken. General Édouard de Castelnau, Joffre's chief of staff, came to Verdun and ordered that the right bank of the Meuse be held.",
              "Fransız komutanlığı sarsılmıştı. Joffre'un kurmay başkanı General Édouard de Castelnau Verdun'a geldi ve Meuse'ün sağ kıyısının elde tutulmasını emretti."] },
            { who: "nar", say: ["At 3.30 that afternoon he telephoned Joffre: General Philippe Pétain should command all the troops at Verdun. Joffre agreed.",
              "O gün öğleden sonra saat 3.30'da Joffre'a telefon etti: Verdun'daki bütün birlikleri General Philippe Pétain yönetmeliydi. Joffre kabul etti."] },
            { who: "nar", say: ["At 11 that night Castelnau handed Pétain the written order, set down on a page of his pocket notebook. At midnight Pétain took command.",
              "O gece saat 11'de Castelnau, cep defterinin bir sayfasına yazdığı emri Pétain'e verdi. Gece yarısı Pétain komutayı devraldı."], cue: "castelnau:shake +1.6 petain:shake +4.5 petain:read" },
            { who: "nar", say: ["Pétain was known as a careful general who trusted artillery and spared his men. Within days he fell ill with pneumonia, but went on directing the battle.",
              "Pétain, topçuya güvenen ve askerini esirgeyen temkinli bir general olarak tanınıyordu. Birkaç gün içinde zatürreye yakalandı, ama muharebeyi yönetmeyi sürdürdü."] }
          ]
        },
        {
          set: "map", mood: "amber", cam: { m: "push", at: "douaumont", k1: 1.3 },
          o: { view: "verdun", title: ["Verdun, end of February 1916", "Verdun, Şubat 1916 sonu"], sub: ["The line bends but holds", "Hat esniyor ama kırılmıyor"],
            places: ["verdun", "douaumont"], stamp: ["26 February 1916", "26 Şubat 1916"],
            fronts: [{ key: "wf1914", side: "c", at: [0.02, 0.16] },
              { pts: [[49.3, 5.27], [49.27, 5.32], [49.24, 5.36], [49.225, 5.43], [49.2, 5.47], [49.16, 5.53], [49.09, 5.6]], side: "c", w: 1.3, at: [0.3, 0.55], label: ["26 Feb.", "26 Şubat"] }],
            arrows: [{ from: [49.2, 5.18], to: [49.26, 5.33], side: "e", at: [0.72, 0.92], label: ["French guns, left bank", "Sol kıyıdaki Fransız topları"] }] },
          beats: [
            { who: "nar", say: ["Pétain's first task was to organise: new defensive lines, more guns, and a steady flow of fresh divisions and supplies along the one road still open.",
              "Pétain'in ilk işi düzen kurmaktı: yeni savunma hatları, daha çok top ve açık kalan tek yol üzerinden kesintisiz taze tümen ve ikmal akışı."] },
            { who: "nar", say: ["By the end of February the German advance had slowed. It had gained several kilometres at heavy cost; the French line had bent, but not broken.",
              "Şubat sonunda Alman ilerleyişi yavaşlamıştı. Ağır bir bedelle birkaç kilometre toprak kazanılmıştı; Fransız hattı esnemiş ama kırılmamıştı."] },
            { who: "nar", say: ["The German plan had left out the west bank of the Meuse. From there, French guns now fired into the flank of every German attack.",
              "Alman planı Meuse'ün batı kıyısını hesaba katmamıştı. Fransız topları şimdi oradan her Alman saldırısını yandan dövüyordu."] }
          ]
        }
      ]
    },
    {
      title: ["Erzurum Falls", "Erzurum Düşüyor"],
      when: ["Eastern Anatolia, January–February 1916", "Doğu Anadolu, Ocak–Şubat 1916"],
      shots: [
        {
          set: "map", mood: "amber", cam: { m: "push", at: "erzurum", k1: 1.25 },
          o: { view: "caucasus", title: ["The Caucasus front", "Kafkas Cephesi"], sub: ["The Russian winter offensive, January–February 1916", "Rusların kış taarruzu, Ocak–Şubat 1916"],
            places: ["erzurum", "koprukoy", "sarikamis", "kars", "trabzon", "erzincan", "mus", "bitlis", "van"], stamp: ["February 1916", "Şubat 1916"],
            fronts: [{ key: "caucasus1914", side: "c", at: [0.05, 0.25] }],
            arrows: [{ from: "sarikamis", to: "koprukoy", side: "e", at: [0.28, 0.48] }, { from: "koprukoy", to: "erzurum", side: "e", at: [0.6, 0.82] }],
            rings: [{ at: "erzurum", t: 0.84, r: 36 }] },
          beats: [
            { who: "nar", say: ["In the Caucasus the Russians attacked in midwinter. On 10 January General Nikolai Yudenich's Caucasus Army struck the Ottoman Third Army at Köprüköy.",
              "Kafkasya'da Ruslar karakışın ortasında saldırdı. 10 Ocak'ta General Nikolay Yudeniç'in Kafkas Ordusu, Köprüköy'de Osmanlı 3. Ordusu'na yüklendi."] },
            { who: "nar", say: ["The Ottomans had not expected an offensive in the depths of winter, and the Third Army was under strength. In the days that followed it fell back on Erzurum.",
              "Osmanlılar karakışta bir taarruz beklemiyordu; 3. Ordu'nun mevcudu da eksikti. Sonraki günlerde ordu Erzurum'a çekildi."] },
            { who: "nar", say: ["Erzurum was the great fortress of eastern Anatolia, guarded by a ring of forts on the heights. If it fell, the roads west to Erzincan and north to Trabzon lay open.",
              "Erzurum, tepelerdeki tabyalarla çevrili, Doğu Anadolu'nun büyük kalesiydi. Düşerse batıda Erzincan'a, kuzeyde Trabzon'a giden yollar açılacaktı."] }
          ]
        },
        {
          set: "mountain", mood: "night", fx: "snow", cam: { m: "panR", hand: 0.8 },
          where: ["The Deveboynu forts, Erzurum · 11–16 February 1916", "Deveboynu tabyaları, Erzurum · 11–16 Şubat 1916"],
          o: { snow: true, fort: true },
          cast: [
            { id: "r1", k: "soldier", side: "ru", hat: "papakha", x: 200, act: "charge", move: [200, 1100, 0.08, 0.6] },
            { id: "r2", k: "soldier", side: "ru", hat: "papakha", x: 60, act: "charge", move: [60, 960, 0.12, 0.64] },
            { id: "r3", k: "soldier", side: "ru", hat: "papakha", x: -80, act: "charge", move: [-80, 820, 0.16, 0.68], depth: 0.92 },
            { id: "officerRu", k: "officer", side: "ru", hat: "papakha", x: 360, act: "point", arg: 2.1, move: [360, 700, 0.1, 0.5] }
          ],
          beats: [
            { who: "nar", say: ["From 11 February the Russians stormed the forts on the Deveboynu ridge, climbing through deep snow, often at night. One after another the forts fell.",
              "11 Şubat'tan itibaren Ruslar, Deveboynu sırtındaki tabyalara çoğu zaman gece, derin karın içinden tırmanarak hücum etti. Tabyalar birer birer düştü."],
              cue: "+2 boom:1000:470:1.2:0.35 flash:0.4 +5 boom:880:480:0.9:0.35 +7.5 boom:1120:460:1:0.35" },
            { who: "nar", say: ["On 16 February Russian troops entered Erzurum. The Third Army escaped westward, but it had lost thousands of men and most of its guns.",
              "16 Şubat'ta Rus askerleri Erzurum'a girdi. 3. Ordu batıya çekilerek kurtuldu, ama binlerce askerini ve toplarının çoğunu kaybetmişti."] },
            { who: "nar", say: ["By different accounts the Russians took 13,000 to 20,000 prisoners and 315 to 450 guns. Nine captured banners were sent to Petrograd for the Tsar.",
              "Farklı kaynaklara göre Ruslar 13.000 ile 20.000 arasında esir ve 315 ile 450 arasında top ele geçirdi. Alınan dokuz sancak Çar'a sunulmak üzere Petrograd'a gönderildi."] }
          ]
        },
        {
          set: "road", mood: "snow", fx: "snow", cam: "panL",
          where: ["The road west from Erzurum · February 1916", "Erzurum'dan batıya giden yol · Şubat 1916"],
          o: { snow: true, n: 16, hills: true },
          cast: [
            { id: "refugee", k: "woman", hat: "keffiyeh", col: "#3b3430", x: 1150, face: -1, bundle: true, act: "walk", move: [1150, 250, 0.04, 0.96] },
            { id: "ch1", k: "child", x: 1250, face: -1, act: "walk", move: [1250, 350, 0.05, 0.97] },
            { id: "old1", k: "civ", hat: "fez", mus: "beard", x: 1400, face: -1, cane: true, act: "limp", move: [1400, 700, 0.03, 0.98] }
          ],
          beats: [
            { who: "nar", say: ["Tens of thousands of Muslim villagers and townspeople fled west ahead of the Russian army, on foot and in the snow. Many died of cold, hunger and typhus on the way.",
              "On binlerce Müslüman köylü ve kasabalı, Rus ordusunun önünden karda, yaya olarak batıya kaçtı. Pek çoğu yollarda soğuktan, açlıktan ve tifüsten öldü."] },
            { who: "nar", say: ["The Armenian communities of the province were already gone: they had been deported in the summer of 1915, and most had perished.",
              "Vilayetin Ermeni toplulukları çoktan yok olmuştu: 1915 yazında tehcir edilmişler, çoğu da hayatını kaybetmişti."] },
            { who: "nar", say: ["Muş fell to the Russians the same week, and Bitlis in early March. In Petrograd, Erzurum was hailed as a great victory; in Istanbul it was a heavy blow.",
              "Muş aynı hafta, Bitlis ise mart başında Rusların eline geçti. Erzurum'un alınması Petrograd'da büyük bir zafer olarak kutlandı; İstanbul'da ise ağır bir darbe oldu."] }
          ]
        },
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [700, 560], k1: 1.12 },
          where: ["Third Army headquarters, Erzincan · spring 1916", "3. Ordu karargâhı, Erzincan · 1916 baharı"],
          o: { kind: "tent", outside: "none" },
          cast: [
            { id: "vehip", k: "pasha", x: 620, act: "point", arg: 1.4, mus: "walrus" },
            { id: "officerTr", k: "officer", side: "tr", x: 980, face: -1, act: "attention", sword: false }
          ],
          beats: [
            { who: "nar", say: ["The Russian advance reached about 150 kilometres into Ottoman territory. Enver Pasha gave the shattered Third Army a new commander: Vehip Pasha, a veteran of Çanakkale.",
              "Rus ilerleyişi Osmanlı topraklarında 150 kilometre kadar derine uzandı. Enver Paşa, dağılan 3. Ordu'nun başına Çanakkale gazisi Vehip Paşa'yı getirdi."] },
            { who: "nar", say: ["Vehip rebuilt the army around Erzincan through the spring, with too few men, too little food and no railway behind him.",
              "Vehip Paşa bahar boyunca orduyu Erzincan çevresinde yeniden toparladı; ama asker azdı, erzak yetersizdi ve arkasında bir demiryolu yoktu."] }
          ]
        }
      ]
    }
  ]
});

/* ======================= MARCH 1916 ======================= */
GW.film("1916-03", {
  title: ["The Sacred Way", "Kutsal Yol"],
  date: ["March 1916", "Mart 1916"],
  mood: "dusk",
  poster: [0, 1, 0.5],
  topics: [
    {
      title: ["The Sacred Way and Mort-Homme", "Kutsal Yol ve Mort-Homme"],
      when: ["Verdun, March–April 1916", "Verdun, Mart–Nisan 1916"],
      shots: [
        {
          set: "map", mood: "amber", cam: { m: "push", at: [49.0, 5.28], k1: 1.2 },
          o: { view: "verdun", title: ["The Sacred Way", "Kutsal Yol"], sub: ["Bar-le-Duc to Verdun", "Bar-le-Duc'den Verdun'a"],
            places: ["verdun", "douaumont"], stamp: ["March 1916", "Mart 1916"],
            pins: [{ at: [48.77, 5.16], side: "e", t: 0.1, label: ["Bar-le-Duc, railhead", "Bar-le-Duc, demiryolu başı"] }, { at: [49.03, 5.28], side: "e", t: 0.3, label: ["Souilly: Pétain's headquarters", "Souilly: Pétain'in karargâhı"] }],
            routes: [{ pts: [[48.77, 5.16], [48.9, 5.2], [49.03, 5.28], [49.1, 5.33], "verdun"], side: "e", ship: false, at: [0.14, 0.5], label: ["Voie Sacrée", "Kutsal Yol"] }] },
          beats: [
            { who: "nar", say: ["Verdun now lived on one road, running north from the railhead at Bar-le-Duc. The writer Maurice Barrès soon named it the Voie Sacrée, the Sacred Way.",
              "Verdun artık tek bir yolla yaşıyordu: Bar-le-Duc'deki demiryolu başından kuzeye uzanan yol. Yazar Maurice Barrès kısa süre sonra ona 'Voie Sacrée', yani Kutsal Yol adını verdi."] },
            { who: "nar", say: ["Between 21 February and 22 March about 600 lorries a day carried some 263,000 men, 48,000 tonnes of ammunition and thousands of tonnes of other supplies.",
              "21 Şubat ile 22 Mart arasında günde yaklaşık 600 kamyon 263.000 kadar asker, 48.000 ton cephane ve binlerce ton başka malzeme taşıdı."] },
            { who: "nar", say: ["Territorial soldiers, older reservists, stood along the road day and night, shovelling crushed stone under the wheels to stop the surface breaking up.",
              "Yaşlı yedeklerden oluşan territoryal askerler gece gündüz yol boyunca durup, yol bozulmasın diye tekerleklerin altına kırma taş küredi."] }
          ]
        },
        {
          set: "road", mood: "night", cam: { m: "panR", k: 1.1 },
          where: ["The Voie Sacrée · night, March 1916", "Kutsal Yol · gece, Mart 1916"],
          o: { n: 26, rifles: true },
          cast: [
            { id: "cart1", k: "cart", x: -250, y: 800, s: 0.95 },
            { id: "cart2", k: "cart", x: -700, y: 800, s: 0.95 },
            { id: "car1", k: "car", x: 1900, y: 742, s: 1.6, depth: 0.9, face: -1, occ: [[-60, "kepi"], [20, "adrian"]] },
            { id: "t1", k: "soldier", side: "fr", x: 300, y: 800, act: "stand", rifle: false, pack: false },
            { id: "t2", k: "soldier", side: "fr", x: 1350, y: 800, face: -1, act: "stand", rifle: false, pack: false }
          ],
          cue: "cart1:move:1900:0.05 cart2:move:1900:0.05 car1:move:-400:0.09",
          beats: [
            { who: "nar", say: ["Lorries ran nose to tail, often only seconds apart, day and night. A lorry that broke down was pushed into the ditch, so that the column never stopped.",
              "Kamyonlar çoğu zaman aralarında birkaç saniye bırakarak, gece gündüz peş peşe ilerledi. Bozulan kamyon hendeğe itiliyor, kol hiç durmuyordu."] },
            { who: "nar", say: ["Pétain rotated his divisions: a division was relieved after about two weeks in the line, or once it had lost a third of its men. The French called it the noria, the water wheel.",
              "Pétain tümenlerini sürekli değiştirdi: bir tümen cephede iki hafta kadar kaldıktan ya da askerlerinin üçte birini yitirdikten sonra geri çekiliyordu. Fransızlar buna 'noria', yani su dolabı dedi."] },
            { who: "nar", say: ["In the end 70 of the French army's 85 divisions served at Verdun. For France it became the battle of the whole nation.",
              "Sonunda Fransız ordusunun 85 tümeninden 70'i Verdun'da savaştı. Verdun, Fransa için bütün milletin muharebesi hâline geldi."] }
          ]
        },
        {
          set: "field", mood: "dusk", cam: { m: "panR", hand: 1 },
          where: ["Mort-Homme, west bank of the Meuse · March–May 1916", "Mort-Homme, Meuse'ün batı kıyısı · Mart–Mayıs 1916"],
          o: { bursts: 4, every: 2200, parapet: false, smoke: [[300, 650], [1000, 640]] },
          cast: [
            { id: "d1", k: "soldier", side: "de", x: 140, act: "charge", move: [140, 820, 0.1, 0.5] },
            { id: "d2", k: "soldier", side: "de", x: -20, act: "charge", move: [-20, 700, 0.14, 0.54] },
            { id: "d3", k: "soldier", side: "de", x: 260, act: "charge", move: [260, 900, 0.18, 0.56], depth: 0.9 },
            { id: "mg1", k: "mg", x: 1330, y: 790, face: -1 },
            { id: "f1", k: "soldier", side: "fr", x: 1200, face: -1, act: "aim" }
          ],
          beats: [
            { who: "nar", say: ["On 6 March the Germans widened the battle to the west bank of the Meuse, attacking a hill called Mort-Homme, the 'Dead Man', and its neighbour, Hill 304.",
              "6 Mart'ta Almanlar muharebeyi Meuse'ün batı kıyısına yaydı; 'Ölü Adam' anlamına gelen Mort-Homme Tepesi'ne ve komşusu 304 Rakımlı Tepe'ye saldırdılar."],
              cue: "+2 mg1:fire +5 boom:700:760:1:0.95 +5.4 d2:fall +7 boom:880:750:0.9:0.95 +7.3 d1:fall" },
            { who: "nar", say: ["For weeks both hills were shelled until they were a sea of overlapping craters. The Germans took them only in May, after three months of fighting.",
              "Haftalarca bombalanan iki tepe, iç içe geçmiş mermi çukurlarından bir denize döndü. Almanlar onları ancak mayısta, üç aylık çarpışmanın sonunda alabildi."] },
            { who: "nar", say: ["On 9 April the Germans attacked on both banks at once and were thrown back. The next day Pétain issued an order of the day to his Second Army.",
              "9 Nisan'da Almanlar iki kıyıda birden saldırdı ve geri püskürtüldü. Ertesi gün Pétain, 2. Ordu'suna bir günlük emir yayımladı."] }
          ]
        },
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [620, 560], k1: 1.15 },
          where: ["Souilly · Second Army headquarters, 10 April 1916", "Souilly · 2. Ordu karargâhı, 10 Nisan 1916"],
          o: { kind: "office", city: "town", outside: "trees", mapView: "verdun", hour: 8, props: [{ k: "chair", x: 520 }] },
          cast: [
            { id: "petain", k: "officer", side: "fr", mus: "brush", x: 560, act: "sign", sword: false },
            { id: "aide", k: "officer", side: "fr", x: 1000, face: -1, act: "attention", sword: false }
          ],
          beats: [
            { who: "petain", q: "doc", src: "Pétain, Ordre général n° 94, Second Army, 10 April 1916: « Le 9 avril est une journée glorieuse pour nos armes. […] Courage ! On les aura ! »",
              say: ["The ninth of April is a glorious day for our arms. … Courage! We'll get them!", "9 Nisan, silahlarımız için şanlı bir gündür. … Cesaret! Onların hakkından geleceğiz!"] },
            { who: "nar", say: ["'On les aura!' became one of the best-known phrases of the war. That year it also headed a famous poster for France's war loan.",
              "'On les aura!' savaşın en çok bilinen sözlerinden biri oldu. Aynı yıl Fransa'nın savaş istikrazı için basılan ünlü bir afişin de başlığı oldu."] }
          ]
        }
      ]
    },
    {
      title: ["Dujaila", "Dujaila"],
      when: ["The Tigris, 7–8 March 1916", "Dicle, 7–8 Mart 1916"],
      shots: [
        {
          set: "map", mood: "amber", cam: { m: "push", at: [32.45, 46.0], k1: 1.3 },
          o: { view: "kut", title: ["The relief of Kut", "Kût'ü kurtarma harekâtı"], sub: ["The Dujaila attack, 8 March 1916", "Dujaila taarruzu, 8 Mart 1916"],
            places: ["kut", "ctesiphon", "baghdad"], stamp: ["8 March 1916", "8 Mart 1916"],
            rings: [{ at: "kut", t: 0.12, r: 34 }],
            pins: [{ at: [32.4, 45.98], side: "c", t: 0.4, label: ["Dujaila redoubt", "Dujaila tabyası"] }],
            arrows: [{ from: [32.55, 46.32], to: [32.41, 46.0], side: "e", at: [0.7, 0.93], bend: 0.3, label: ["Night march", "Gece yürüyüşü"] }] },
          beats: [
            { who: "nar", say: ["By March, Kut had been besieged for three months. General Aylmer planned one more attempt to break through before the garrison's food ran out.",
              "Mart ayına gelindiğinde Kût üç aydır kuşatma altındaydı. General Aylmer, garnizonun erzakı tükenmeden hattı yarmak için bir deneme daha planladı."] },
            { who: "nar", say: ["Ottoman trenches blocked the river bank. To the south their line ended at the Dujaila redoubt, on a low rise in the desert a few hours' march from Kut.",
              "Osmanlı siperleri nehir kıyısını kapatıyordu. Güneyde hatları, çölde alçak bir sırttaki Dujaila tabyasında bitiyordu; burası Kût'e birkaç saatlik yürüyüş mesafesindeydi."] },
            { who: "nar", say: ["On the night of 7–8 March a large part of the relief force marched across the desert in the dark, to take the redoubt by surprise at dawn.",
              "7–8 Mart gecesi kurtarma kuvvetinin büyük bir kısmı, tabyayı şafakta baskınla almak için karanlıkta çölü aştı."] }
          ]
        },
        {
          set: "desert", mood: "dawn", cam: { m: "push", at: [900, 640], k1: 1.1 },
          where: ["Before the Dujaila redoubt · dawn, 8 March 1916", "Dujaila tabyası önü · 8 Mart 1916, şafak"],
          o: { palms: false },
          cast: [
            { id: "gun1", k: "gun", x: 200, y: 792, s: 1, elev: 0.22, rate: 2600 },
            { id: "gun2", k: "gun", x: 390, y: 780, s: 0.85, elev: 0.22, rate: 3100, depth: 0.9 },
            { id: "i1", k: "soldier", side: "in", x: 760, act: "crouch" },
            { id: "i2", k: "soldier", side: "in", x: 900, act: "crouch" },
            { id: "u1", k: "soldier", side: "uk", yr: 1915, x: 1040, act: "crouch" },
            { id: "officerUk", k: "officer", side: "uk", hat: "cap", x: 1250, face: -1, act: "look", binoc: true, sword: false }
          ],
          beats: [
            { who: "nar", say: ["They arrived at dawn and found the redoubt thinly held. But the plan said the artillery must fire first, and the infantry waited while the guns ranged and fired.",
              "Şafakta vardıklarında tabyanın zayıf tutulduğunu gördüler. Ama plana göre önce topçu ateş edecekti; piyade, toplar menzil alıp ateş ederken bekledi."],
              cue: "gun1:fire +1.3 gun2:fire" },
            { who: "nar", say: ["The delay, some three hours long, gave the Ottoman command time to rush reinforcements into the redoubt. When the infantry went forward, they met heavy fire.",
              "Yaklaşık üç saat süren bu gecikme, Osmanlı komutanlığına tabyaya takviye yetiştirme fırsatı verdi. Piyade ileri atıldığında ağır ateşle karşılaştı."],
              cue: "+5 i1:charge:1700 i2:charge:1700 u1:charge:1700 officerUk:point:2.2" },
            { who: "nar", say: ["A few units broke into the redoubt and were driven out by counter-attacks. By evening the attack had failed, with about 3,500 British and Indian casualties.",
              "Birkaç birlik tabyaya girdi, ama karşı saldırılarla dışarı atıldı. Akşama doğru taarruz başarısız olmuştu; İngiliz ve Hintli kayıplar 3.500 civarındaydı."] }
          ]
        },
        {
          set: "desert", mood: "desert", cam: { m: "panL", hand: 0.6 },
          where: ["Inside the Dujaila redoubt · 8 March 1916", "Dujaila tabyasının içi · 8 Mart 1916"],
          o: { palms: false },
          cast: [
            { id: "tr1", k: "soldier", side: "tr", x: 520, face: -1, act: "aim" },
            { id: "tr2", k: "soldier", side: "tr", x: 760, face: -1, act: "aim" },
            { id: "mgT", k: "mg", x: 330, y: 792, face: -1 },
            { id: "officerTr", k: "officer", side: "tr", x: 1080, face: -1, act: "look", binoc: true, sword: false },
            { id: "tr3", k: "soldier", side: "tr", x: 1300, face: -1, act: "run", move: [1500, 950, 0.05, 0.3] }
          ],
          beats: [
            { who: "officerTr", say: ["Hold your fire until they are close!", "Yaklaşana kadar ateş etmeyin!"], cue: "officerTr:point:1.6" },
            { who: "nar", say: ["For the Ottoman Sixth Army it was a clear defensive victory. Aylmer was removed from command, and General George Gorringe took over the relief force.",
              "Osmanlı 6. Ordusu için bu açık bir savunma zaferiydi. Aylmer görevden alındı; kurtarma kuvvetinin komutasını General George Gorringe devraldı."], cue: "mgT:fire tr1:aim tr2:aim" },
            { who: "nar", say: ["Soon the spring floods of the Tigris spread across the plain, turning the approaches to Kut into a swamp and making every new attack harder.",
              "Kısa süre sonra Dicle'nin bahar taşkınları ovaya yayıldı; Kût'e giden yollar bataklığa döndü ve her yeni saldırı daha da zorlaştı."] }
          ]
        },
        {
          set: "river", mood: "dusk", cam: { m: "push", k1: 1.1 },
          where: ["Kut al-Amara · March 1916", "Kût'ül-Amâre · Mart 1916"],
          o: { town: "kut", trees: "palm", props: [{ k: "crate", x: 972 }] },
          cast: [
            { id: "sentry", k: "soldier", side: "in", x: 620, act: "look", binoc: true, pack: false },
            { id: "sepoy2", k: "soldier", side: "in", x: 960, face: -1, act: "sit", pack: false, rifle: false }
          ],
          beats: [
            { who: "nar", say: ["Inside Kut the garrison had heard the guns and hoped. When the firing died away, they knew another relief attempt had failed.",
              "Kût'teki garnizon top seslerini duymuş ve umutlanmıştı. Ateş kesildiğinde, bir kurtarma girişiminin daha başarısız olduğunu anladılar."] },
            { who: "nar", say: ["Each week the ration shrank. The garrison was killing its horses and mules for meat, and men grew too weak for heavy work.",
              "Tayın her hafta biraz daha küçülüyordu. Garnizon et için atlarını ve katırlarını kesiyordu; askerler ağır işleri yapamayacak kadar zayıf düşmüştü."] }
          ]
        }
      ]
    },
    {
      title: ["Mustafa Kemal's New Command", "Mustafa Kemal'in Yeni Görevi"],
      when: ["Anatolia, March–April 1916", "Anadolu, Mart–Nisan 1916"],
      shots: [
        {
          set: "map", mood: "amber", cam: { m: "push", at: [38.4, 39.5], k1: 1.15 },
          o: { view: "turkey", title: ["Anatolia, spring 1916", "Anadolu, 1916 baharı"], sub: ["The Second Army moves east", "2. Ordu doğuya kaydırılıyor"],
            places: ["istanbul", "erzurum", "trabzon", "erzincan", "mus", "bitlis", "adana", "aleppo"], stamp: ["March 1916", "Mart 1916"],
            pins: [{ at: "erzurum", side: "e", t: 0.12 }, { at: "mus", side: "e", t: 0.2 }, { at: "bitlis", side: "e", t: 0.24 },
              { at: [37.91, 40.23], side: "c", t: 0.84, label: ["Diyarbakır", "Diyarbakır"] }],
            routes: [{ pts: ["istanbul", [39.78, 30.52], [37.87, 32.48], [37.55, 34.48], "adana", [36.9, 36.6], [37.0, 38.5], [37.91, 40.23]], side: "c", ship: false, at: [0.4, 0.82], label: ["Second Army", "2. Ordu"] }] },
          beats: [
            { who: "nar", say: ["After Erzurum, the Russians pushed on. Their troops advanced along the Black Sea coast toward Trabzon, and in the south they now held Muş and Bitlis.",
              "Erzurum'dan sonra Ruslar ilerlemeyi sürdürdü. Karadeniz kıyısı boyunca Trabzon'a doğru yürüdüler; güneyde ise Muş ve Bitlis artık ellerindeydi."] },
            { who: "nar", say: ["To stop them, Istanbul sent a new army east: the Second Army under Ahmed İzzet Pasha, built largely from divisions freed by the end of the Gallipoli campaign.",
              "Onları durdurmak için İstanbul doğuya yeni bir ordu gönderdi: Ahmed İzzet Paşa komutasındaki, büyük ölçüde Çanakkale'den serbest kalan tümenlerle kurulan 2. Ordu."] },
            { who: "nar", say: ["The journey was painfully slow. The railway had gaps in the Taurus and Amanus mountains and ended far from the front, so the troops marched hundreds of kilometres.",
              "Yolculuk son derece yavaş oldu. Demiryolunun Toros ve Amanos dağlarında kesintileri vardı ve cepheden çok uzakta bitiyordu; askerler yüzlerce kilometre yürüdü."] }
          ]
        },
        {
          set: "road", mood: "snow", fx: "snow", cam: { m: "track", id: "kemal", k: 1.08 },
          where: ["On the march to Diyarbakır · March 1916", "Diyarbakır yolunda · Mart 1916"],
          o: { snow: true, hills: true, rifles: true, n: 24 },
          cast: [
            { id: "kemal", k: "horse", hat: "kalpak", x: 300, y: 800, s: 1.3, move: [300, 1200, 0.04, 0.95] },
            { id: "c1", k: "soldier", side: "tr", x: 120, act: "march", move: [120, 1000, 0.05, 0.97] },
            { id: "c2", k: "soldier", side: "tr", x: -40, act: "march", move: [-40, 840, 0.06, 0.98], depth: 0.93 }
          ],
          beats: [
            { who: "nar", say: ["Among the corps commanders was Colonel Mustafa Kemal Bey, who had held the line at Anafartalar. He was given the XVI Corps, which moved east to the Diyarbakır region that spring.",
              "Kolordu komutanlarından biri, Anafartalar'da cepheyi tutmuş olan Albay Mustafa Kemal Bey'di. Kendisine 16. Kolordu verildi; kolordu o bahar Diyarbakır bölgesine kaydırıldı."] },
            { who: "nar", say: ["Typhus, hunger and cold marched with the columns. Many soldiers died of disease before they ever saw the enemy.",
              "Tifüs, açlık ve soğuk kollarla birlikte yürüdü. Pek çok asker daha düşmanı görmeden hastalıktan öldü."] },
            { who: "nar", say: ["In April 1916 Mustafa Kemal was promoted to brigadier general, mirliva in Ottoman terms, and became Mustafa Kemal Pasha.",
              "Nisan 1916'da Mustafa Kemal mirlivalığa, yani tuğgeneralliğe yükseltildi ve Mustafa Kemal Paşa oldu."] }
          ]
        },
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [760, 560], k1: 1.14 },
          where: ["XVI Corps headquarters, Silvan · spring 1916", "16. Kolordu karargâhı, Silvan · 1916 baharı"],
          o: { kind: "tent" },
          cast: [
            { id: "kemalPasa", k: "officer", side: "tr", x: 640, act: "point", arg: 1.3, sword: false },
            { id: "officerTr", k: "officer", side: "tr", x: 1010, face: -1, act: "attention", sword: false, paper: true }
          ],
          beats: [
            { who: "nar", say: ["At his headquarters at Silvan he studied a front he did not yet know: bare mountains, few roads, no railway, and an enemy with more men and more guns.",
              "Silvan'daki karargâhında henüz tanımadığı bir cepheyi inceledi: çıplak dağlar, az sayıda yol, hiç demiryolu yok; üstelik düşmanın askeri de topu da daha fazlaydı."] },
            { who: "nar", say: ["His corps faced Muş and Bitlis, both in Russian hands. The Second Army was meant to attack together with the Third, but neither army was ready.",
              "Kolordusu, ikisi de Rusların elinde bulunan Muş ve Bitlis'in karşısındaydı. 2. Ordu'nun 3. Ordu'yla birlikte taarruz etmesi gerekiyordu, ama iki ordu da hazır değildi."] },
            { who: "nar", say: ["The Russians would strike again in the summer. Mustafa Kemal's own chance would come in August.",
              "Ruslar yazın yeniden saldıracaktı. Mustafa Kemal'e fırsat ise ağustosta doğacaktı."] }
          ]
        },
        {
          set: "hall", mood: "amber", cam: { m: "panR" },
          where: ["A military hospital in eastern Anatolia · 1916", "Doğu Anadolu'da bir askerî hastane · 1916"],
          o: { kind: "hospital" },
          cast: [
            { id: "doc1", k: "officer", side: "tr", hat: "fez", x: 700, act: "kneel", sword: false },
            { id: "nurse", k: "nurse", x: 1050, face: -1 }
          ],
          beats: [
            { who: "nar", say: ["Typhus was the great killer of the eastern front. It spread through the armies, the refugee columns and the towns alike.",
              "Tifüs, doğu cephesinin en büyük katiliydi. Ordulara, muhacir kafilelerine ve kasabalara aynı hızla yayıldı."] },
            { who: "nar", say: ["Doctors fought it with delousing, quarantine and little else. Many of them caught the disease from their patients, and some died of it.",
              "Doktorlar ona karşı bitle mücadele ve karantinadan başka pek bir şeyle savaşamadı. Pek çoğu hastalığı hastalarından kaptı; bazıları bu yüzden öldü."] }
          ]
        }
      ]
    }
  ]
});

/* ======================= APRIL 1916 ======================= */
GW.film("1916-04", {
  title: ["Surrender at Kut", "Kût'ül-Amâre'de Teslim"],
  date: ["April 1916", "Nisan 1916"],
  mood: "desert",
  poster: [0, 3, 0.5],
  topics: [
    {
      title: ["Kut Surrenders", "Kût'ül-Amâre Teslim Oluyor"],
      when: ["Kut al-Amara, April 1916", "Kût'ül-Amâre, Nisan 1916"],
      shots: [
        {
          set: "sky", mood: "desert", cam: { m: "panR" },
          where: ["Over Kut al-Amara · April 1916", "Kût'ül-Amâre üzerinde · Nisan 1916"],
          o: { city: true },
          cast: [
            { id: "p1", k: "plane", x: -300, y: 330, s: 1.1 },
            { id: "p2", k: "plane", x: -300, y: 430, s: 0.8, depth: 0.8 }
          ],
          cue: "p1:move:1900:0.09 +9 p2:move:1900:0.08",
          beats: [
            { who: "nar", say: ["In April the relief force, now under General George Gorringe, attacked again at Fallahiya, Sannaiyat and Bait Isa. Since January it had lost about 23,000 men.",
              "Nisan ayında artık General George Gorringe komutasındaki kurtarma kuvveti Fellahiye, Sannaiyat ve Beyt İsa'da yeniden saldırdı. Ocaktan beri 23.000 kadar asker yitirmişti."] },
            { who: "nar", say: ["From mid-April aircraft dropped sacks of flour and other supplies into Kut: one of the first attempts ever made to feed an army from the air. It was far too little.",
              "Nisan ortasından itibaren uçaklar Kût'e un çuvalları ve başka malzeme attı. Bu, bir orduyu havadan beslemeye yönelik ilk girişimlerden biriydi; ama son derece yetersiz kaldı."] }
          ]
        },
        {
          set: "river", mood: "night", cam: { m: "track", id: "julnar", k: 1.1 },
          where: ["The Tigris at Magasis · night of 24–25 April 1916", "Magasis'te Dicle · 24–25 Nisan 1916 gecesi"],
          o: { trees: "palm" },
          cast: [{ id: "julnar", k: "ship", ship: "steamer", x: 200, y: 700, s: 0.85, lights: true }],
          beats: [
            { who: "nar", say: ["On the night of 24 April the steamer Julnar tried to force her way upriver with some 270 tons of food. She was caught on a cable stretched across the river at Magasis, and captured.",
              "24 Nisan gecesi Julnar vapuru yaklaşık 270 ton erzakla nehirden yukarı çıkmaya çalıştı. Magasis'te nehre gerilmiş bir çelik halata takıldı ve ele geçirildi."],
              cue: "julnar:move:1000:0.05 +7 julnar:stop boom:1060:640:0.8:0.8 +7.6 boom:900:660:0.6:0.8" }
          ]
        },
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [760, 560], k1: 1.12 },
          where: ["Sixth Army headquarters before Kut · late April 1916", "Kût önünde 6. Ordu karargâhı · Nisan 1916 sonu"],
          o: { kind: "tent" },
          cast: [
            { id: "halil", k: "pasha", x: 600, act: "stand" },
            { id: "lawrence", k: "officer", side: "uk", hat: "bare", x: 960, face: -1, sword: false },
            { id: "herbert", k: "officer", side: "uk", hat: "peak", x: 1150, face: -1, sword: false }
          ],
          beats: [
            { who: "nar", say: ["Field Marshal von der Goltz did not live to see the end: he died in Baghdad on 19 April, probably of typhus. Halil took over the Sixth Army.",
              "Mareşal von der Goltz sonu göremedi: 19 Nisan'da Bağdat'ta, büyük olasılıkla tifüsten öldü. 6. Ordu'nun komutasını Halil devraldı."] },
            { who: "nar", say: ["Townshend asked that his men go free on parole, in return for his guns and a large payment. London authorised an offer of one million pounds, then two.",
              "Townshend, toplarını teslim etmesi ve büyük bir ödeme karşılığında askerlerinin şartlı olarak serbest bırakılmasını istedi. Londra önce bir, sonra iki milyon sterlinlik teklife onay verdi."] },
            { who: "nar", say: ["Two young intelligence officers, Captain T. E. Lawrence and Captain Aubrey Herbert, came through the lines to talk. Enver Pasha and Halil refused: they wanted an unconditional surrender.",
              "İki genç istihbarat subayı, Yüzbaşı T. E. Lawrence ile Yüzbaşı Aubrey Herbert, görüşmek için hatları geçti. Enver Paşa ile Halil reddetti: kayıtsız şartsız teslim istiyorlardı."], cue: "halil:point:1.4" }
          ]
        },
        {
          set: "river", mood: "dawn", cam: { m: "push", at: [800, 640], k1: 1.12 },
          where: ["Kut al-Amara · 29 April 1916", "Kût'ül-Amâre · 29 Nisan 1916"],
          o: { town: "kut", trees: "palm" },
          cast: [
            { id: "b1", k: "soldier", side: "uk", yr: 1915, x: 980, face: -1, rifle: false, pack: false },
            { id: "b2", k: "soldier", side: "in", x: 1120, face: -1, rifle: false, pack: false },
            { id: "b3", k: "soldier", side: "in", x: 1260, face: -1, rifle: false, pack: false, act: "limp" },
            { id: "o1", k: "soldier", side: "tr", x: -60, act: "march", move: [-60, 560, 0.05, 0.4] },
            { id: "o2", k: "soldier", side: "tr", x: -200, act: "march", move: [-200, 420, 0.07, 0.42] },
            { id: "o3", k: "officer", side: "tr", x: -330, act: "walk", move: [-330, 700, 0.1, 0.45], sword: false }
          ],
          beats: [
            { who: "nar", say: ["On 29 April 1916 Townshend destroyed his guns and surrendered. Counted from 7 December, the siege had lasted 144 days, or 145 if both ends are counted.",
              "29 Nisan 1916'da Townshend toplarını imha ettirdi ve teslim oldu. 7 Aralık'tan sayılırsa kuşatma 144 gün sürmüştü; ilk ve son gün de sayılırsa 145."],
              cue: "+1.5 boom:1350:600:0.8:0.4 +3.5 boom:1450:610:0.6:0.4" },
            { who: "nar", say: ["About 13,000 men went into captivity: nearly 3,000 British and about 10,000 Indian soldiers and followers. No larger British force had surrendered since Yorktown in 1781.",
              "Yaklaşık 13.000 kişi esir düştü: 3.000'e yakın İngiliz ile 10.000 kadar Hintli asker ve yardımcı personel. 1781'deki Yorktown'dan bu yana hiçbir İngiliz kuvveti bu çapta teslim olmamıştı."] },
            { who: "nar", say: ["In Istanbul the victory was celebrated with joy. Coming after Çanakkale, it seemed proof that the Ottoman army could defeat a great power.",
              "İstanbul'da zafer coşkuyla kutlandı. Çanakkale'nin ardından gelen bu başarı, Osmanlı ordusunun büyük bir devleti yenebileceğinin kanıtı gibi görünüyordu."], cue: "o3:salute" },
            { who: "nar", say: ["Historians, Turkish ones among them, warn against turning Kut into a legend: it was hard won, and Baghdad itself would fall less than a year later.",
              "Aralarında Türk tarihçilerin de bulunduğu pek çok tarihçi, Kût'ü bir efsaneye dönüştürmeye karşı uyarır: zafer zor kazanılmıştı ve Bağdat bir yıl dolmadan düşecekti."] }
          ]
        },
        {
          set: "desert", mood: "dusk", cam: "panL",
          where: ["The road north from Kut · May 1916", "Kût'ten kuzeye giden yol · Mayıs 1916"],
          o: { column: true, n: 20 },
          cast: [
            { id: "pw1", k: "soldier", side: "uk", yr: 1915, x: 1200, face: -1, rifle: false, pack: false, act: "limp", move: [1200, 300, 0.05, 0.95] },
            { id: "pw2", k: "soldier", side: "in", x: 1380, face: -1, rifle: false, pack: false, act: "limp", move: [1380, 480, 0.08, 0.97] },
            { id: "guard", k: "horse", hat: "kabalak", x: 1600, y: 800, s: 1.25, face: -1, move: [1600, 700, 0.04, 0.98] }
          ],
          beats: [
            { who: "nar", say: ["Townshend and his officers were held in relative comfort; he spent the rest of the war in a villa on Büyükada, near Istanbul. The rank and file were marched north in the heat.",
              "Townshend ve subayları görece rahat koşullarda tutuldu; Townshend savaşın geri kalanını İstanbul yakınlarında, Büyükada'da bir köşkte geçirdi. Erler ise sıcakta kuzeye yürütüldü."] },
            { who: "nar", say: ["Weak from the siege, beaten and robbed on the way, many were set to work on the railway in the Taurus and Amanus mountains. Well over half of the British rank and file died in captivity.",
              "Kuşatmadan bitkin çıkan, yolda dövülüp soyulan esirlerin birçoğu Toros ve Amanos dağlarındaki demiryolu inşaatında çalıştırıldı. İngiliz erlerin yarısından fazlası esarette öldü."] },
            { who: "nar", say: ["The Indian prisoners suffered heavy losses too. Disease, hunger and exhaustion killed thousands of the men who had surrendered at Kut.",
              "Hintli esirler de ağır kayıplar verdi. Hastalık, açlık ve bitkinlik, Kût'te teslim olanlardan binlercesinin canını aldı."] }
          ]
        }
      ]
    },
    {
      title: ["The Easter Rising", "Paskalya Ayaklanması"],
      when: ["Dublin, 24 April – 12 May 1916", "Dublin, 24 Nisan – 12 Mayıs 1916"],
      shots: [
        {
          set: "street", mood: "day", cam: { m: "push", at: [800, 560], k1: 1.1 },
          where: ["Dublin · Sackville Street, Easter Monday, 24 April 1916", "Dublin · Sackville Caddesi, Paskalya Pazartesisi, 24 Nisan 1916"],
          o: { vista: "clock", lit: 0.1 },
          cast: [
            { id: "pearse", k: "officer", side: "uk", col: "#56604a", hat: "slouch", x: 760, act: "read", paper: true, sword: false },
            { id: "connolly", k: "officer", side: "uk", col: "#3d4a36", hat: "cap", mus: "walrus", x: 960, face: -1, sword: false },
            { id: "v1", k: "worker", x: 560, rifle: true },
            { id: "v2", k: "civ", hat: "flatcap", x: 1150, face: -1, rifle: true },
            { id: "w1", k: "woman", x: 300 }, { id: "c1", k: "civ", hat: "bowler", x: 1380, face: -1 }
          ],
          beats: [
            { who: "nar", say: ["On Easter Monday, 24 April 1916, about 1,200 Irish Volunteers and members of the Irish Citizen Army seized the General Post Office and other buildings in Dublin.",
              "24 Nisan 1916 Paskalya Pazartesisi'nde yaklaşık 1.200 İrlandalı Gönüllü ve İrlanda Yurttaş Ordusu üyesi, Dublin'de Genel Postane'yi ve başka binaları ele geçirdi."] },
            { who: "nar", say: ["They wanted an independent Irish republic. Home rule for Ireland had been passed in 1914, but its start was put off until the war was over.",
              "Bağımsız bir İrlanda cumhuriyeti istiyorlardı. İrlanda'ya özerklik tanıyan yasa 1914'te çıkmış, ama yürürlüğe girmesi savaşın sonuna ertelenmişti."] },
            { who: "nar", say: ["Outside the Post Office, the schoolteacher and poet Patrick Pearse read out a proclamation to a puzzled crowd.",
              "Postanenin önünde öğretmen ve şair Patrick Pearse, şaşkın bir kalabalığa bir bildiri okudu."] },
            { who: "pearse", q: "doc", src: "Proclamation of the Irish Republic, 24 April 1916: the opening sentence of the printed text",
              say: ["In the name of God and of the dead generations from which she receives her old tradition of nationhood, Ireland, through us, summons her children to her flag and strikes for her freedom.",
                "Tanrı adına ve ulusluk geleneğini devraldığı ölmüş kuşaklar adına İrlanda, bizim aracılığımızla evlatlarını bayrağının altına çağırıyor ve özgürlüğü için harekete geçiyor."] }
          ]
        },
        {
          set: "ruins", mood: "fire", cam: { m: "panR", hand: 0.7 },
          where: ["Dublin · 26–29 April 1916", "Dublin · 26–29 Nisan 1916"],
          o: { town: "town", fires: [[520, 790], [980, 800], [1320, 790]] },
          cast: [
            { id: "gun1", k: "gun", x: 260, y: 796, s: 1, elev: 0.08, rate: 3000 },
            { id: "t1", k: "soldier", side: "uk", hat: "cap", x: 640, act: "aim" },
            { id: "t2", k: "soldier", side: "uk", hat: "cap", x: 820, act: "crouch" }
          ],
          beats: [
            { who: "nar", say: ["The British Army rushed in troops and artillery. The gunboat Helga shelled Liberty Hall from the River Liffey, and fires spread through the centre of the city.",
              "İngiliz ordusu hızla asker ve top getirdi. Helga gambotu Liffey Nehri'nden Liberty Hall'u bombaladı; yangınlar şehir merkezine yayıldı."],
              cue: "gun1:fire +2 boom:1250:650:1:0.5 +5 boom:1050:640:0.8:0.5" },
            { who: "nar", say: ["After almost a week of street fighting, with the Post Office in flames, Pearse surrendered on Saturday 29 April.",
              "Neredeyse bir hafta süren sokak çatışmalarından sonra, Postane alevler içindeyken Pearse 29 Nisan Cumartesi günü teslim oldu."] },
            { who: "pearse", q: "para", src: "Pearse's surrender order, 29 April 1916 ('In order to prevent the further slaughter of Dublin citizens…'), shortened",
              say: ["To prevent the further slaughter of Dublin citizens, we have agreed to an unconditional surrender.",
                "Dublin halkının daha fazla katledilmesini önlemek için kayıtsız şartsız teslim olmayı kabul ettik."] },
            { who: "nar", say: ["About 485 people were killed, more than half of them civilians. Many Dubliners at first blamed the rebels for the ruin of their city.",
              "485 kadar kişi öldü; bunların yarısından fazlası sivildi. Dublinlilerin çoğu, şehirlerinin yıkımından önce isyancıları sorumlu tuttu."] }
          ]
        },
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [800, 540], k1: 1.1 },
          where: ["Dublin · courts-martial, May 1916", "Dublin · askerî mahkemeler, Mayıs 1916"],
          o: { kind: "court" },
          cast: [
            { id: "prisoner", k: "civ", hat: "bare", mus: "walrus", x: 470 },
            { id: "maxwell", k: "officer", side: "uk", hat: "peak", mus: "walrus", x: 1160, face: -1, act: "read", paper: true, sword: false }
          ],
          beats: [
            { who: "nar", say: ["General Sir John Maxwell, given full powers, had the leaders tried in secret by courts-martial. Between 3 and 12 May, fifteen men were shot.",
              "Olağanüstü yetkiler verilen General Sir John Maxwell, liderleri gizli askerî mahkemelerde yargılattı. 3–12 Mayıs arasında on beş kişi kurşuna dizildi."] },
            { who: "nar", say: ["James Connolly, too badly wounded to stand, was carried into the yard of Kilmainham Gaol on 12 May and shot sitting in a chair.",
              "Ayakta duramayacak kadar ağır yaralı olan James Connolly, 12 Mayıs'ta Kilmainham Hapishanesi'nin avlusuna taşındı ve bir sandalyede oturtularak kurşuna dizildi."] },
            { who: "nar", say: ["The executions turned opinion. Men who had seemed reckless became martyrs, and support for independence grew fast.",
              "İdamlar kamuoyunu tersine çevirdi. Gözü kara maceracılar gibi görünen adamlar şehit sayıldı; bağımsızlığa destek hızla büyüdü."] },
            { who: "nar", say: ["Roger Casement, who had tried to bring German rifles to Ireland, was hanged in London in August. Ireland's road to independence had begun.",
              "İrlanda'ya Alman tüfekleri getirmeye çalışan Roger Casement ağustosta Londra'da asıldı. İrlanda'nın bağımsızlık yolu açılmıştı."] }
          ]
        }
      ]
    },
    {
      title: ["Trabzon Falls", "Trabzon Düşüyor"],
      when: ["The Black Sea coast, March–April 1916", "Karadeniz kıyısı, Mart–Nisan 1916"],
      shots: [
        {
          set: "map", mood: "amber", cam: { m: "push", at: "trabzon", k1: 1.25 },
          o: { view: "blacksea", title: ["The Black Sea, spring 1916", "Karadeniz, 1916 baharı"], sub: ["The Russian coastal advance", "Rusların kıyı boyunca ilerleyişi"],
            places: ["trabzon", "batum", "istanbul", "sevastopol", "novorossiysk", "samsun", "erzurum"], stamp: ["April 1916", "Nisan 1916"],
            routes: [{ pts: ["novorossiysk", [43.0, 39.2], [41.6, 40.2], [41.03, 40.52]], side: "e", at: [0.36, 0.62], label: ["Russian landings", "Rus çıkarmaları"] }],
            arrows: [{ from: "batum", to: [41.03, 40.52], side: "e", at: [0.1, 0.3] }, { from: [41.03, 40.52], to: "trabzon", side: "e", at: [0.7, 0.92] }],
            pins: [{ at: [41.18, 40.9], side: "e", t: 0.5, label: ["Atina (Pazar)", "Atina (Pazar)"] }, { at: [41.03, 40.52], side: "e", t: 0.56, label: ["Rize", "Rize"] }] },
          beats: [
            { who: "nar", say: ["Along the Black Sea coast the Russians advanced west from the border, while their warships shelled Ottoman positions from the sea.",
              "Karadeniz kıyısında Ruslar sınırdan batıya doğru ilerliyor, savaş gemileri de Osmanlı mevzilerini denizden dövüyordu."] },
            { who: "nar", say: ["In March and April Russian transports from Novorossiysk landed troops behind the Ottoman lines near Atina, today's Pazar, and Rize, turning the defences one by one.",
              "Mart ve nisan aylarında Novorossiysk'ten gelen Rus nakliye gemileri, Atina (bugünkü Pazar) ve Rize yakınlarında Osmanlı hatlarının gerisine asker çıkardı; savunma hatları birer birer aşıldı."] },
            { who: "nar", say: ["Trabzon was the largest port on the eastern Black Sea coast and an important supply base for the Ottoman front.",
              "Trabzon, Karadeniz'in doğu kıyısındaki en büyük liman ve Osmanlı cephesi için önemli bir ikmal üssüydü."] }
          ]
        },
        {
          set: "sea", mood: "dawn", cam: { m: "panR", hand: 0.4 },
          where: ["Off the Lazistan coast · spring 1916", "Lazistan kıyıları açıkları · 1916 baharı"],
          o: { coast: "right", horizon: 610, clouds: 7 },
          cast: [
            { id: "bb1", k: "ship", ship: "pre", x: 520, y: 690, s: 0.7, rate: 4200 },
            { id: "dd1", k: "ship", ship: "destroyer", x: 300, y: 760, s: 0.9 },
            { id: "boatL", k: "boat", x: 700, y: 770, s: 0.9 }
          ],
          beats: [
            { who: "nar", say: ["The Russian Black Sea Fleet ruled the eastern Black Sea. Old battleships gave fire support, while destroyers hunted the small boats that carried supplies along the coast.",
              "Doğu Karadeniz'e Rus Karadeniz Filosu hâkimdi. Eski zırhlılar ateş desteği veriyor, muhripler de kıyı boyunca ikmal taşıyan küçük tekneleri avlıyordu."],
              cue: "bb1:fire +2 boom:1180:590:1:0.3 +4 boom:1320:575:0.8:0.3 dd1:move:1500:0.03 boatL:move:1150:0.03" },
            { who: "nar", say: ["The Ottoman defenders fought on the rivers that cut across the coast road, but they were outnumbered and short of guns and ammunition.",
              "Osmanlı birlikleri sahil yolunu kesen dereler boyunca direndi; ama sayıca azdılar, topları ve cephaneleri de yetersizdi."] },
            { who: "nar", say: ["The Ottoman fleet, led by the battlecruiser Yavuz, was outmatched by newer Russian dreadnoughts and could not stop the landings.",
              "Yavuz muharebe kruvazörünün başını çektiği Osmanlı donanması, daha yeni Rus drednotları karşısında güçsüz kaldı ve çıkarmaları engelleyemedi."] }
          ]
        },
        {
          set: "street", mood: "dusk", cam: { m: "push", k1: 1.1 },
          where: ["Trabzon · 18 April 1916", "Trabzon · 18 Nisan 1916"],
          o: { vista: "mosque", lit: 0.05 },
          cast: [
            { id: "ru1", k: "soldier", side: "ru", x: -80, act: "march", move: [-80, 700, 0.1, 0.7] },
            { id: "ru2", k: "soldier", side: "ru", x: -240, act: "march", move: [-240, 540, 0.12, 0.72] },
            { id: "refugee", k: "woman", hat: "keffiyeh", col: "#3b3430", x: 1100, face: -1, bundle: true, act: "walk", move: [1100, 1700, 0.05, 0.6] },
            { id: "old1", k: "civ", hat: "fez", mus: "beard", x: 1250, face: 1, cane: true, act: "limp", move: [1250, 1700, 0.02, 0.7] }
          ],
          beats: [
            { who: "nar", say: ["In mid-April the Ottoman garrison pulled out of Trabzon, and many townspeople left with it. On 18 April Russian troops marched in without a fight.",
              "Nisan ortasında Osmanlı garnizonu Trabzon'dan çekildi; kasaba halkının birçoğu da onunla birlikte ayrıldı. 18 Nisan'da Rus askerleri çarpışmasız şehre girdi."] },
            { who: "nar", say: ["Thousands of Muslim families fled west along the coast and into the mountains. Russian troops would hold Trabzon for almost two years, until February 1918.",
              "Binlerce Müslüman aile kıyı boyunca batıya ve dağlara kaçtı. Rus askerleri Trabzon'u yaklaşık iki yıl, Şubat 1918'e kadar elde tutacaktı."] },
            { who: "nar", say: ["In three months the Ottoman Empire had lost Erzurum, Muş, Bitlis and Trabzon. Only Kut, far to the south, brought good news that April.",
              "Osmanlı Devleti üç ay içinde Erzurum'u, Muş'u, Bitlis'i ve Trabzon'u kaybetmişti. O nisan iyi haber yalnızca güneyden, Kût'ten geldi."] }
          ]
        },
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [800, 540], k1: 1.1 },
          where: ["Petrograd · the Foreign Ministry, spring 1916", "Petrograd · Dışişleri Bakanlığı, 1916 baharı"],
          o: { kind: "palace", windows: 3, city: "petrograd", outside: "city", chandeliers: [[560, 190, 0.9], [1040, 190, 0.9]] },
          cast: [
            { id: "sazonov", k: "minister", x: 560, mus: "beard", act: "read", paper: true },
            { id: "amb1", k: "diplomat", hat: "bare", x: 980, face: -1 },
            { id: "amb2", k: "diplomat", hat: "bare", mus: "walrus", x: 1170, face: -1 }
          ],
          beats: [
            { who: "nar", say: ["Under a secret agreement with Britain and France that spring, Russia was promised Erzurum, Trabzon, Van and Bitlis after the war.",
              "O bahar Britanya ve Fransa'yla yapılan gizli bir anlaşmayla, savaştan sonra Erzurum, Trabzon, Van ve Bitlis'in Rusya'ya verilmesi kararlaştırıldı."] },
            { who: "nar", say: ["Istanbul and the Straits had already been promised to Russia in 1915. On paper, the Allies were dividing the Ottoman lands long before the war was won.",
              "İstanbul ve Boğazlar 1915'te zaten Rusya'ya vaat edilmişti. Müttefikler, savaşı kazanmadan çok önce Osmanlı topraklarını kâğıt üzerinde paylaşıyordu."] }
          ]
        }
      ]
    }
  ]
});

/* ======================= MAY 1916 ======================= */
GW.film("1916-05", {
  title: ["Jutland", "Jutland"],
  date: ["May 1916", "Mayıs 1916"],
  mood: "storm",
  poster: [0, 1, 0.45],
  topics: [
    {
      title: ["The Battle of Jutland", "Jutland Deniz Muharebesi"],
      when: ["The North Sea, 31 May – 1 June 1916", "Kuzey Denizi, 31 Mayıs – 1 Haziran 1916"],
      shots: [
        {
          set: "map", mood: "amber", cam: { m: "push", at: "jutland", k1: 1.18 },
          o: { view: "northsea", title: ["The North Sea, 30–31 May 1916", "Kuzey Denizi, 30–31 Mayıs 1916"], sub: ["The fleets put to sea", "Filolar denize açılıyor"],
            places: ["scapa", "jutland", "wilhelmshaven", "kiel", "london"], stamp: ["31 May 1916", "31 Mayıs 1916"],
            routes: [{ pts: ["wilhelmshaven", [55.0, 7.6], [56.5, 6.4]], side: "c", at: [0.3, 0.62], label: ["Scheer", "Scheer"] },
              { pts: ["scapa", [58.2, 1.0], [57.2, 5.0]], side: "e", at: [0.56, 0.86], label: ["Jellicoe", "Jellicoe"] },
              { pts: [[56.02, -3.4], [56.3, 1.0], [56.6, 4.8]], side: "e", at: [0.6, 0.9], label: ["Beatty", "Beatty"] }],
            rings: [{ at: "jutland", t: 0.9, r: 44 }] },
          beats: [
            { who: "nar", say: ["Since 1914 Britain's Grand Fleet had kept Germany's High Seas Fleet penned in the North Sea. In late May 1916 Admiral Reinhard Scheer came out, hoping to trap part of it.",
              "Britanya'nın Büyük Filosu 1914'ten beri Almanya'nın Açık Deniz Filosu'nu Kuzey Denizi'ne hapsetmişti. Mayıs 1916 sonunda Amiral Reinhard Scheer, onun bir kısmını tuzağa düşürmek umuduyla denize açıldı."] },
            { who: "nar", say: ["British codebreakers knew he was sailing. Admiral Sir John Jellicoe put to sea from Scapa Flow and Vice-Admiral David Beatty from the Forth: some 250 warships in all.",
              "İngiliz şifre çözücüleri onun yola çıktığını biliyordu. Amiral Sir John Jellicoe Scapa Flow'dan, Koramiral David Beatty de Forth Körfezi'nden denize açıldı: toplam 250 kadar savaş gemisi."] }
          ]
        },
        {
          set: "sea", mood: "storm", cam: { m: "panR", hand: 0.5 },
          where: ["Off Jutland · 31 May 1916, about 4 p.m.", "Jutland açıkları · 31 Mayıs 1916, saat 16.00 sularında"],
          o: { horizon: 610, clouds: 8 },
          cast: [
            { id: "lion", k: "ship", ship: "bc", x: 360, y: 775, s: 1.0, rate: 2400 },
            { id: "qmary", k: "ship", ship: "bc", x: 760, y: 712, s: 0.6, rate: 2900, sinkDur: 5500 },
            { id: "indef", k: "ship", ship: "bc", x: 1010, y: 680, s: 0.42, rate: 3300, sinkDur: 4500 },
            { id: "lutzow", k: "ship", ship: "bc", x: 1330, y: 652, s: 0.34, face: -1, rate: 2700 },
            { id: "derff", k: "ship", ship: "bc", x: 1500, y: 646, s: 0.3, face: -1, rate: 3100 }
          ],
          beats: [
            { who: "nar", say: ["Shortly before 4 p.m. on 31 May, the battlecruisers of Beatty and of Vice-Admiral Franz Hipper opened fire on each other, racing south at full speed.",
              "31 Mayıs'ta saat 16.00'ya doğru Beatty'nin ve Koramiral Franz Hipper'in muharebe kruvazörleri, tam yolla güneye koşarken birbirine ateş açtı."],
              cue: "lion:fire +0.8 lutzow:fire +1.4 derff:fire +2 qmary:fire +2.5 indef:fire +3.2 boom:1250:640:0.7:0.6:w +4.2 boom:560:760:0.8:1:w +5.6 boom:1440:648:0.6:0.6:w" },
            { who: "nar", say: ["German gunnery was deadly. HMS Indefatigable blew up and sank; of more than a thousand men aboard, two survived. Less than half an hour later HMS Queen Mary exploded too.",
              "Alman topçuluğu ölümcüldü. HMS Indefatigable infilak edip battı; gemideki binden fazla denizciden yalnızca ikisi kurtuldu. Yarım saat geçmeden HMS Queen Mary de havaya uçtu."],
              cue: "+1.5 boom:1010:655:1.8:0.8 flash:0.6 shake:10 +1.8 indef:sink +7.5 boom:760:680:2:0.9 flash:0.7 shake:12 +7.8 qmary:sink" },
            { who: "beatty", q: "att", src: "Reported by his flag captain, Ernle Chatfield, in his memoirs, The Navy and Defence (1942)",
              say: ["There seems to be something wrong with our bloody ships today.", "Bugün bizim lanet gemilerimizde bir terslik var gibi."] },
            { who: "nar", say: ["British battlecruisers carried thin armour, and their crews kept extra cordite charges near the guns to fire faster. A hit could send a flash down into the magazines.",
              "İngiliz muharebe kruvazörlerinin zırhı inceydi; mürettebat da daha hızlı ateş edebilmek için topların yanında fazladan kordit barutu tutuyordu. Bir isabetin alevi cephaneliğe kadar inebiliyordu."] }
          ]
        },
        {
          set: "hall", mood: "storm", cam: { m: "push", at: [760, 540], k1: 1.12 },
          where: ["HMS Iron Duke, Jellicoe's flagship · evening, 31 May", "Jellicoe'nun amiral gemisi HMS Iron Duke · 31 Mayıs akşamı"],
          o: { kind: "bridge" },
          cast: [
            { id: "jellicoe", k: "admiral", x: 680, act: "look", binoc: true },
            { id: "sailorUk", k: "sailor", x: 1080, face: -1, act: "attention" }
          ],
          beats: [
            { who: "nar", say: ["Beatty turned north and drew the Germans toward Jellicoe's battle fleet. Soon after 6 p.m. Jellicoe deployed his 24 dreadnoughts into a single line across their path.",
              "Beatty kuzeye dönerek Almanları Jellicoe'nun muharebe filosuna doğru çekti. Saat 18.00'i biraz geçe Jellicoe, 24 drednotunu Almanların önünü kesen tek bir hat hâlinde açtı."] },
            { who: "nar", say: ["HMS Invincible blew up, taking Rear-Admiral Horace Hood and more than a thousand men with her; six survived. Hipper's flagship, Lützow, was crippled.",
              "HMS Invincible infilak etti; Tuğamiral Horace Hood ve binden fazla denizci onunla birlikte gitti, yalnızca altı kişi kurtuldu. Hipper'in amiral gemisi Lützow da ağır yara aldı."], cue: "+2 flash:0.4 shake:6" },
            { who: "nar", say: ["Twice Scheer ordered his whole line to turn about together, and vanished into the mist and smoke. It was a manoeuvre his fleet had practised for years.",
              "Scheer iki kez bütün hattına aynı anda geri dönme emri verdi ve sisle dumanın içinde gözden kayboldu. Filosu bu manevrayı yıllardır çalışıyordu."] },
            { who: "nar", say: ["Jellicoe would not risk his fleet in a night battle. In the darkness Scheer slipped across the rear of the British fleet and made for home.",
              "Jellicoe filosunu bir gece muharebesinde tehlikeye atmak istemedi. Karanlıkta Scheer, İngiliz filosunun arkasından sıyrılıp üssüne yöneldi."], cue: "jellicoe:stand" }
          ]
        },
        {
          set: "sea", mood: "night", cam: "panL",
          where: ["The North Sea · night of 31 May – 1 June", "Kuzey Denizi · 31 Mayıs – 1 Haziran gecesi"],
          o: { horizon: 620, clouds: 6 },
          cast: [
            { id: "dd1", k: "ship", ship: "destroyer", x: 300, y: 765, s: 0.9, lights: true },
            { id: "pommern", k: "ship", ship: "pre", x: 1020, y: 690, s: 0.6, face: -1, lights: true, sinkDur: 6000 },
            { id: "dd2", k: "ship", ship: "destroyer", x: 1350, y: 735, s: 0.65, face: -1, lights: true }
          ],
          cue: "dd1:move:900:0.04 dd2:move:600:0.03",
          beats: [
            { who: "nar", say: ["The night was full of confused fights between destroyers and cruisers. The old German battleship Pommern was torpedoed and went down with all hands.",
              "Gece, muhripler ve kruvazörler arasında karmakarışık çatışmalarla geçti. Eski Alman zırhlısı Pommern torpido yiyerek bütün mürettebatıyla birlikte battı."],
              cue: "+4 boom:1020:672:1.7:0.85 flash:0.5 shake:8 +4.3 pommern:sink" },
            { who: "nar", say: ["Britain lost 14 ships and about 6,100 men; Germany lost 11 ships and about 2,550. Berlin announced a great victory, and London's first communiqué read like a defeat.",
              "Britanya 14 gemi ve yaklaşık 6.100 denizci, Almanya ise 11 gemi ve yaklaşık 2.550 denizci kaybetti. Berlin büyük bir zafer ilan etti; Londra'nın ilk resmî bildirisi ise bir yenilgi gibi okunuyordu."] },
            { who: "nar", say: ["But the German fleet was back in harbour, and the blockade held. The two battle fleets never met again, and Germany turned instead to its U-boats.",
              "Ama Alman filosu limana dönmüştü ve abluka sürüyordu. İki muharebe filosu bir daha hiç karşılaşmadı; Almanya bunun yerine denizaltılarına yöneldi."] },
            { who: ["Winston Churchill, writing in 1927", "Winston Churchill, 1927'de yazdığı kitapta"], q: "doc", src: "Winston Churchill, The World Crisis (1927), on Jellicoe",
              say: ["Jellicoe was the only man on either side who could lose the war in an afternoon.", "Jellicoe, iki taraftaki komutanlar arasında savaşı bir öğleden sonra içinde kaybedebilecek tek adamdı."] }
          ]
        }
      ]
    },
    {
      title: ["Sykes–Picot", "Sykes-Picot"],
      when: ["London, Paris and Petrograd, 1915–1916", "Londra, Paris ve Petrograd, 1915–1916"],
      shots: [
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [760, 540], k1: 1.12 },
          where: ["London · winter 1915–16", "Londra · 1915–16 kışı"],
          o: { kind: "office", city: "london", outside: "city", mapView: "mideast", hour: 17 },
          cast: [
            { id: "sykes", k: "officer", side: "uk", hat: "bare", mus: "walrus", x: 600, act: "point", arg: 1.5, sword: false },
            { id: "picot", k: "diplomat", hat: "bare", mus: "goatee", x: 1160, face: -1 }
          ],
          beats: [
            { who: "nar", say: ["While armies fought over its lands, Britain and France were quietly deciding how to share out the Ottoman Empire's Arab provinces after the war.",
              "Ordular Osmanlı toprakları üzerinde çarpışırken Britanya ile Fransa, savaştan sonra imparatorluğun Arap vilayetlerini nasıl paylaşacaklarını sessizce kararlaştırıyordu."] },
            { who: "nar", say: ["The negotiators were Sir Mark Sykes, a Conservative MP and adviser on the East, and François Georges-Picot, a French diplomat and former consul in Beirut.",
              "Müzakereciler, Muhafazakâr milletvekili ve Doğu uzmanı Sir Mark Sykes ile eski Beyrut konsolosu Fransız diplomat François Georges-Picot'ydu."] },
            { who: "nar", say: ["In December 1915 Sykes had told the War Committee in London where he would draw the line between British and French interests.",
              "Aralık 1915'te Sykes, Londra'daki Savaş Komitesi'ne İngiliz ve Fransız çıkarları arasındaki çizgiyi nereden çekeceğini anlatmıştı."] },
            { who: "sykes", q: "att", src: "Sykes to the War Committee, 16 December 1915, as quoted from the committee's minutes in later histories (e.g. James Barr, A Line in the Sand, 2011); not checked against the minutes",
              say: ["I should like to draw a line from the 'e' in Acre to the last 'k' in Kirkuk.", "Acre'nin (Akka) 'e' harfinden Kirkuk'un (Kerkük) son 'k' harfine kadar bir çizgi çekmek isterim."] }
          ]
        },
        {
          set: "map", mood: "amber", cam: { m: "push", at: [34.2, 40.0], k1: 1.1 },
          o: { view: [30.5, 50.5, 28.2, 40.6], title: ["The Sykes–Picot agreement", "Sykes-Picot Anlaşması"], sub: ["Britain and France divide the Arab provinces, May 1916", "Britanya ve Fransa Arap vilayetlerini paylaşıyor, Mayıs 1916"],
            places: ["damascus", "aleppo", "mosul", "baghdad", "basra", "jerusalem", "beirut", "adana"], stamp: ["Secret", "Gizli"],
            routes: [{ pts: [[36.6, 34.0], [37.3, 35.0], [38.6, 36.0], [39.8, 37.0], [39.8, 38.6], [38.9, 39.8], [38.4, 41.0], [37.6, 41.5], [37.1, 40.0], [37.0, 38.0], [36.3, 37.0], [35.3, 36.5], [34.5, 36.3], [33.6, 35.9], [33.1, 35.5], [33.1, 35.1], [34.0, 35.6], [35.0, 35.85], [35.9, 35.8], [36.6, 35.5], [36.8, 34.7], [36.6, 34.0]], side: "#2f4f9f", ship: false, dash: false, at: [0.08, 0.3] },
              { pts: [[34.2, 43.6], [34.0, 45.4], [33.0, 46.4], [31.8, 47.7], [30.6, 48.5], [29.9, 48.6], [29.4, 47.9], [30.5, 46.6], [31.5, 45.2], [32.6, 43.8], [33.5, 43.2], [34.2, 43.6]], side: "e", ship: false, dash: false, at: [0.12, 0.32] },
              { pts: [[33.08, 35.1], [33.1, 35.6], [32.4, 35.6], [31.8, 35.55], [31.2, 35.45], [31.2, 34.9], [31.35, 34.3], [31.9, 34.65], [32.5, 34.9], [32.8, 35.0], [33.08, 35.1]], side: "k", ship: false, at: [0.56, 0.7] }],
            notes: [{ at: [37.8, 36.9], t: 0.18, text: ["France: direct rule", "Fransa: doğrudan yönetim"], dx: -120, dy: -70 },
              { at: [31.6, 46.6], t: 0.22, text: ["Britain: direct rule", "Britanya: doğrudan yönetim"], dx: 40, dy: 50 },
              { at: [35.2, 39.8], t: 0.4, text: ["Zone A: French influence", "A Bölgesi: Fransız nüfuzu"], dx: 0, dy: -40 },
              { at: [31.4, 39.8], t: 0.46, text: ["Zone B: British influence", "B Bölgesi: İngiliz nüfuzu"], dx: 0, dy: 40 },
              { at: [31.7, 35.0], t: 0.64, text: ["International zone", "Uluslararası bölge"], dx: -150, dy: 30 }] },
          beats: [
            { who: "nar", say: ["In the draft agreed in January 1916, France would rule the Syrian coast, Lebanon and Cilicia directly, and Britain would rule Baghdad and Basra.",
              "Ocak 1916'da üzerinde uzlaşılan taslağa göre Suriye kıyıları, Lübnan ve Kilikya doğrudan Fransa'nın, Bağdat ile Basra da Britanya'nın yönetimine geçecekti."] },
            { who: "nar", say: ["Between them, in zones 'A' and 'B', an Arab state or confederation of states would be set up under French and British influence and protection.",
              "Aradaki 'A' ve 'B' bölgelerinde ise Fransız ve İngiliz nüfuzu ve himayesi altında bir Arap devleti ya da devletler konfederasyonu kurulacaktı."] },
            { who: "nar", say: ["Palestine, holy to three faiths, was to have an international administration. The British and French governments exchanged the final letters in May 1916.",
              "Üç din için kutsal olan Filistin, uluslararası bir yönetime bırakılacaktı. İngiliz ve Fransız hükümetleri son mektupları Mayıs 1916'da teati etti."] },
            { who: "nar", say: ["Tsarist Russia had its own share in eastern Anatolia, and Italy would later claim the south-west. On paper, the Ottoman Empire had already been carved up.",
              "Çarlık Rusyası'nın payı Doğu Anadolu'daydı; İtalya da daha sonra güneybatıda pay isteyecekti. Osmanlı Devleti kâğıt üzerinde çoktan parçalanmıştı."] }
          ]
        },
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [700, 560], k1: 1.12 },
          where: ["Mecca · the Sharif's palace", "Mekke · Şerif'in sarayı"],
          o: { kind: "palace", plain: true, windows: 2, chandeliers: [[800, 170, 0.7]], outside: "city", city: "damascus" },
          cast: [
            { id: "hussein", k: "imam", x: 600, act: "read", paper: true },
            { id: "abdullah", k: "arab", x: 980, face: -1, rifle: false, mus: "goatee" }
          ],
          beats: [
            { who: "nar", say: ["None of this was told to Sharif Hussein of Mecca, who had been corresponding since 1915 with Sir Henry McMahon, the British High Commissioner in Egypt.",
              "Bunların hiçbiri, 1915'ten beri Mısır'daki İngiliz Yüksek Komiseri Sir Henry McMahon'la yazışan Mekke Şerifi Hüseyin'e söylenmedi."] },
            { who: "nar", say: ["Hussein asked for an independent Arab state covering most of the Arab lands of the empire, in return for a revolt against the Ottomans.",
              "Hüseyin, Osmanlılara karşı bir isyan karşılığında imparatorluğun Arap topraklarının çoğunu kapsayan bağımsız bir Arap devleti istiyordu."] },
            { who: "mcmahon", q: "para", src: "McMahon to Hussein, 24 October 1915 (published in 1939 as Cmd. 5957); close paraphrase",
              say: ["Great Britain is prepared to recognise and support the independence of the Arabs in the regions demanded by the Sharif, with certain exceptions.",
                "Büyük Britanya, bazı istisnalar dışında, Şerif'in talep ettiği bölgelerde Arapların bağımsızlığını tanımaya ve desteklemeye hazırdır."] },
            { who: "nar", say: ["How far the two sets of promises clashed is still argued over. The secret agreement stayed hidden until the Bolsheviks published it in November 1917.",
              "Bu iki vaadin birbiriyle ne ölçüde çeliştiği hâlâ tartışılıyor. Gizli anlaşma, Bolşevikler Kasım 1917'de yayımlayana kadar saklı kaldı."] }
          ]
        }
      ]
    },
    {
      title: ["Gallows and Mountains", "Darağaçları ve Dağlar"],
      when: ["Beirut, Damascus and the Trentino, May 1916", "Beyrut, Şam ve Trentino, Mayıs 1916"],
      shots: [
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [700, 560], k1: 1.12 },
          where: ["Damascus · Fourth Army headquarters", "Şam · 4. Ordu karargâhı"],
          o: { kind: "office", city: "damascus", outside: "city", mapView: "palestine", hour: 10 },
          cast: [
            { id: "cemal", k: "pasha", mus: "beard", x: 620, act: "read", paper: true },
            { id: "officerTr", k: "officer", side: "tr", x: 1000, face: -1, act: "attention", sword: false }
          ],
          beats: [
            { who: "nar", say: ["Syria and Lebanon were governed by Cemal Pasha, Minister of the Navy and commander of the Fourth Army. He feared an Arab rising backed by France and Britain.",
              "Suriye ve Lübnan, Bahriye Nazırı ve 4. Ordu Komutanı Cemal Paşa'nın yönetimindeydi. Cemal Paşa, Fransa ve Britanya destekli bir Arap ayaklanmasından korkuyordu."] },
            { who: "nar", say: ["Papers seized at the French consulates in Beirut and Damascus named local notables who had been in touch with the French before the war.",
              "Beyrut ve Şam'daki Fransız konsolosluklarında ele geçirilen belgeler, savaştan önce Fransızlarla temas kurmuş yerel ileri gelenlerin adlarını veriyordu."] },
            { who: "nar", say: ["A military court at Aley tried them for treason. Some had asked France to intervene; others had only argued for Arab rights within the empire.",
              "Aley'deki divan-ı harp onları vatana ihanetten yargıladı. Aralarında Fransa'yı müdahaleye çağıranlar da vardı, yalnızca imparatorluk içinde Arap hakları için konuşmuş olanlar da."] }
          ]
        },
        {
          set: "square", mood: "dawn", cam: { m: "push", k1: 1.1 },
          where: ["Beirut · dawn, 6 May 1916", "Beyrut · 6 Mayıs 1916, şafak"],
          o: { building: "townhall", steps: true, crowd: { hats: ["fez", "fez", "keffiyeh", "bare", "womanhat"] } },
          cast: [
            { id: "g1", k: "soldier", side: "tr", x: 470, act: "attention" },
            { id: "g2", k: "soldier", side: "tr", x: 1130, face: -1, act: "attention" },
            { id: "imam1", k: "imam", x: 800, y: 624, s: 0.6, depth: 0.46 }
          ],
          beats: [
            { who: "nar", say: ["At dawn on 6 May 1916, twenty-one men were hanged in Beirut and Damascus. Eleven others had already been hanged in Beirut in August 1915.",
              "6 Mayıs 1916 sabahı Beyrut ve Şam'da yirmi bir kişi idam edildi. Ağustos 1915'te de Beyrut'ta on bir kişi asılmıştı."] },
            { who: "nar", say: ["Among them were journalists, lawyers and former deputies of the Ottoman parliament. Cemal Pasha defended the hangings in his memoirs as wartime justice against traitors.",
              "Aralarında gazeteciler, avukatlar ve Meclis-i Mebusan'ın eski üyeleri vardı. Cemal Paşa hatıralarında bu idamları, savaş zamanında hainlere karşı uygulanmış adalet olarak savundu."] },
            { who: "nar", say: ["In Arab memory he became 'al-Saffah', the Blood-Shedder. Every 6 May, Lebanon and Syria remember the dead as martyrs; Beirut's square became Martyrs' Square.",
              "Arap belleğinde Cemal Paşa 'es-Seffâh', yani kan dökücü olarak kaldı. Lübnan ve Suriye her 6 Mayıs'ta ölenleri şehit olarak anar; Beyrut'taki meydanın adı Şehitler Meydanı oldu."] }
          ]
        },
        {
          set: "street", mood: "dusk", cam: "panL",
          where: ["Mount Lebanon · 1915–1918", "Lübnan Dağı · 1915–1918"],
          o: { vista: "spire", lit: 0.02, props: [{ k: "bench", x: 650 }] },
          cast: [
            { id: "w1", k: "woman", hat: "keffiyeh", col: "#3b3430", x: 640, act: "sit" },
            { id: "ch1", k: "child", x: 740, face: -1 },
            { id: "old1", k: "civ", hat: "fez", mus: "beard", x: 1050, face: -1, cane: true, act: "limp", move: [1300, 900, 0.05, 0.9] }
          ],
          beats: [
            { who: "nar", say: ["The same years brought famine to Mount Lebanon. The Allied naval blockade, army requisitions, a plague of locusts and hoarding together cut off food.",
              "Aynı yıllar Lübnan Dağı'na kıtlık getirdi. Müttefiklerin deniz ablukası, ordunun el koymaları, çekirge istilası ve karaborsacılık birlikte yiyeceği kesti."] },
            { who: "nar", say: ["Between 1915 and 1918 perhaps 100,000 to 200,000 people died there of hunger and disease, a disaster long overshadowed by the battles of the war.",
              "1915–1918 arasında orada belki 100.000 ile 200.000 kişi açlıktan ve salgınlardan öldü; bu felaket uzun süre savaşın muharebelerinin gölgesinde kaldı."] }
          ]
        },
        {
          set: "mountain", mood: "dawn", cam: { m: "panR", hand: 0.7 },
          where: ["The Asiago plateau, Trentino · May–June 1916", "Asiago yaylası, Trentino · Mayıs–Haziran 1916"],
          o: { snow: true },
          cast: [
            { id: "gunA", k: "gun", x: 230, y: 792, s: 1, elev: 0.3, rate: 2800 },
            { id: "at1", k: "soldier", side: "at", x: 380, act: "charge", move: [380, 1120, 0.06, 0.5] },
            { id: "at2", k: "soldier", side: "at", x: 250, act: "charge", move: [250, 1000, 0.1, 0.54], depth: 0.92 },
            { id: "it1", k: "soldier", side: "it", x: 1330, face: -1, act: "aim" },
            { id: "it2", k: "soldier", side: "it", x: 1460, face: -1, act: "crouch" }
          ],
          beats: [
            { who: "nar", say: ["On the Italian front, Conrad von Hötzendorf struck from the Trentino on 15 May. The offensive became known as the Strafexpedition, the 'punitive expedition' against Italy.",
              "İtalya cephesinde Conrad von Hötzendorf 15 Mayıs'ta Trentino'dan saldırdı. Bu taarruz, İtalya'ya karşı 'cezalandırma seferi' anlamına gelen Strafexpedition adıyla anıldı."],
              cue: "gunA:fire +2 boom:1250:600:0.9:0.5 +5 boom:1100:620:0.8:0.5" },
            { who: "nar", say: ["Austro-Hungarian troops broke through in the mountains and took Asiago on its plateau. For a few weeks the plains of Venetia seemed within reach.",
              "Avusturya-Macaristan birlikleri dağlarda hattı yardı ve yaylasındaki Asiago'yu aldı. Birkaç hafta boyunca Venedik ovaları ulaşılabilir görünüyordu."] },
            { who: "nar", say: ["Italian reserves held the last ridges in early June. Then Russia attacked in the east, and Conrad had to send troops back to Galicia.",
              "İtalyan yedekleri haziran başında son sırtları tuttu. Ardından Rusya doğuda taarruza geçti ve Conrad birliklerini Galiçya'ya geri göndermek zorunda kaldı."] }
          ]
        }
      ]
    }
  ]
});

/* ======================= JUNE 1916 ======================= */
GW.film("1916-06", {
  title: ["Revolt in the Desert", "Çölde İsyan"],
  date: ["June 1916", "Haziran 1916"],
  mood: "desert",
  poster: [1, 1, 0.5],
  topics: [
    {
      title: ["The Brusilov Offensive", "Brusilov Taarruzu"],
      when: ["Volhynia and Galicia, from 4 June 1916", "Volhinya ve Galiçya, 4 Haziran 1916'dan itibaren"],
      shots: [
        {
          set: "map", mood: "amber", cam: { m: "push", at: "lutsk", k1: 1.15 },
          o: { view: "galicia", title: ["The Brusilov offensive", "Brusilov Taarruzu"], sub: ["June–September 1916", "Haziran–Eylül 1916"],
            places: ["lutsk", "kovel", "czernowitz", "lemberg", "tarnopol", "przemysl"], stamp: ["4 June 1916", "4 Haziran 1916"],
            fronts: [{ key: "ef1915", to: "ef1916", side: "c", at: [0.5, 0.95] }],
            arrows: [{ from: [50.95, 26.4], to: "lutsk", side: "e", at: [0.55, 0.78] }, { from: [49.8, 26.4], to: [49.6, 25.5], side: "e", at: [0.58, 0.8] },
              { from: [48.55, 26.7], to: "czernowitz", side: "e", at: [0.62, 0.84] }] },
          beats: [
            { who: "nar", say: ["Russia's allies had begged for help: the French at Verdun, the Italians in the Alps. General Aleksei Brusilov, commanding Russia's South-Western Front, offered to attack.",
              "Rusya'nın müttefikleri yardım için yalvarıyordu: Fransızlar Verdun'da, İtalyanlar Alplerde sıkışmıştı. Rusya'nın Güneybatı Cephesi komutanı General Aleksey Brusilov taarruza geçmeyi önerdi."] },
            { who: "nar", say: ["The Russian army had recovered from the great retreat of 1915. Its factories now turned out far more shells, and its ranks had been refilled.",
              "Rus ordusu 1915'teki büyük geri çekilişin yıkımını atlatmıştı. Fabrikaları artık çok daha fazla top mermisi üretiyor, saflar yeniden dolmuştu."] },
            { who: "nar", say: ["Four Russian armies stood ready on a front that stretched from the Pripet Marshes in the north to the border of neutral Romania in the south.",
              "Dört Rus ordusu, kuzeyde Pripyat bataklıklarından güneyde tarafsız Romanya'nın sınırına kadar uzanan bir cephede hazır bekliyordu."] },
            { who: "nar", say: ["Instead of one massive blow, Brusilov struck at many points along hundreds of kilometres of front at once, so the enemy could not tell where the real attack was.",
              "Brusilov tek bir büyük darbe yerine, yüzlerce kilometrelik cephe boyunca aynı anda pek çok noktadan saldırdı; böylece düşman asıl taarruzun nerede olduğunu kestiremedi."] },
            { who: "nar", say: ["His men dug saps up close to the enemy wire, and the guns fired a short, well-aimed bombardment before the infantry went in.",
              "Askerleri düşmanın tel örgülerine kadar yaklaşma siperleri kazdı; piyade saldırmadan önce toplar kısa ve isabetli bir bombardıman yaptı."] }
          ]
        },
        {
          set: "field", mood: "dawn", cam: { m: "panR", hand: 1 },
          where: ["Volhynia, near Lutsk · 4–7 June 1916", "Volhinya, Lutsk yakınları · 4–7 Haziran 1916"],
          o: { bursts: 3, every: 2600, trees: "poplar" },
          cast: [
            { id: "ru1", k: "soldier", side: "ru", x: 200, act: "charge", move: [200, 900, 0.06, 0.4] },
            { id: "ru2", k: "soldier", side: "ru", x: 60, act: "charge", move: [60, 760, 0.1, 0.44] },
            { id: "soldierRu", k: "soldier", side: "ru", x: -80, act: "charge", move: [-80, 640, 0.14, 0.48], depth: 0.93 },
            { id: "at1", k: "soldier", side: "at", x: 1180, face: -1, act: "aim" },
            { id: "at2", k: "soldier", side: "at", x: 1350, face: -1, act: "crouch" }
          ],
          beats: [
            { who: "nar", say: ["The attack opened on 4 June. The Austro-Hungarian Fourth Army collapsed, and Lutsk fell on 7 June. In the south, Czernowitz fell on 17 June.",
              "Taarruz 4 Haziran'da başladı. Avusturya-Macaristan 4. Ordusu çöktü ve Lutsk 7 Haziran'da düştü. Güneyde Çernovitz 17 Haziran'da alındı."],
              cue: "+2 boom:1250:740:1:0.95 +2.4 at2:fall" },
            { who: "soldierRu", say: ["They're giving up! Take their rifles!", "Teslim oluyorlar! Tüfeklerini alın!"], cue: "at1:raise ru1:point:1.8" },
            { who: "nar", say: ["Whole units surrendered. Over the summer the Russians took some 400,000 prisoners, most of them Austro-Hungarian.",
              "Birlikler topluca teslim oldu. Yaz boyunca Ruslar, çoğu Avusturya-Macaristanlı olmak üzere 400.000 kadar esir aldı."] },
            { who: "nar", say: ["In the south, Russian troops swept across Bukovina to the foothills of the Carpathians. Austria-Hungary had not suffered such a blow since 1914.",
              "Güneyde Rus birlikleri Bukovina'yı geçip Karpatların eteklerine ulaştı. Avusturya-Macaristan 1914'ten beri böyle bir darbe yememişti."] }
          ]
        },
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [720, 540], k1: 1.12 },
          where: ["Austro-Hungarian headquarters, Teschen · June 1916", "Avusturya-Macaristan karargâhı, Teschen · Haziran 1916"],
          o: { kind: "office", city: "vienna", outside: "trees", mapView: "galicia", hour: 21 },
          cast: [
            { id: "conrad", k: "officer", side: "at", hat: "kepi", mus: "walrus", x: 600, act: "read", paper: true, sword: false },
            { id: "gerOff", k: "officer", side: "de", hat: "peak", x: 1150, face: -1, sword: false }
          ],
          beats: [
            { who: "nar", say: ["Germany rushed divisions east, some from the Western Front, and Austria-Hungary halted its offensive in Italy. German officers now stiffened its command.",
              "Almanya, bazıları Batı Cephesi'nden olmak üzere doğuya aceleyle tümenler gönderdi; Avusturya-Macaristan da İtalya'daki taarruzunu durdurdu. Artık onun komutası Alman subaylarıyla destekleniyordu."] },
            { who: "nar", say: ["The offensive went on into the autumn and bogged down before Kovel. Together the two sides lost well over a million men, dead, wounded and captured.",
              "Taarruz sonbahara kadar sürdü ve Kovel önünde tıkandı. İki tarafın ölü, yaralı ve esir kaybı toplamda bir milyonu çok aştı."] },
            { who: "nar", say: ["Brusilov's success helped persuade Romania to join the Allies. For Russia it was the last great victory of the war.",
              "Brusilov'un başarısı Romanya'nın İtilaf'a katılmasında etkili oldu. Rusya için bu, savaşın son büyük zaferiydi."] }
          ]
        }
      ]
    },
    {
      title: ["The Arab Revolt", "Arap İsyanı"],
      when: ["The Hejaz, June 1916", "Hicaz, Haziran 1916"],
      shots: [
        {
          set: "map", mood: "amber", cam: { m: "push", at: [23.5, 39.5], k1: 1.2 },
          o: { view: "arabia", title: ["The Hejaz, June 1916", "Hicaz, Haziran 1916"], sub: ["The Arab Revolt begins", "Arap İsyanı başlıyor"],
            places: ["medina", "mecca", "damascus", "aqaba", "maan", "amman", "jerusalem", "cairo"], stamp: ["June 1916", "Haziran 1916"],
            routes: [{ pts: ["damascus", "amman", "maan", [28.38, 36.57], [26.8, 37.95], "medina"], side: "c", ship: false, dash: false, at: [0.36, 0.64], label: ["Hejaz Railway", "Hicaz Demiryolu"] }],
            pins: [{ at: "medina", side: "c", t: 0.68 }, { at: "mecca", side: "g", t: 0.74, label: ["Revolt, 10 June", "İsyan, 10 Haziran"] },
              { at: [21.49, 39.19], side: "g", t: 0.8, label: ["Jeddah", "Cidde"] }] },
          beats: [
            { who: "nar", say: ["The Hejaz, the strip of Arabia along the Red Sea, held Islam's holiest cities, Mecca and Medina. Its ruler was Sharif Hussein, Emir of Mecca, appointed by the Sultan in 1908.",
              "Kızıldeniz boyunca uzanan Hicaz, İslam'ın en kutsal şehirleri Mekke ve Medine'yi barındırıyordu. Bölgenin yöneticisi, 1908'de Padişah tarafından atanan Mekke Emiri Şerif Hüseyin'di."] },
            { who: "nar", say: ["The Hejaz Railway, finished in 1908, linked Medina with Damascus. It was the Ottoman lifeline into the desert.",
              "1908'de tamamlanan Hicaz Demiryolu, Medine'yi Şam'a bağlıyordu. Osmanlıların çöldeki can damarıydı."] },
            { who: "nar", say: ["Hussein feared that the Unionist government meant to depose him, and he had been bargaining with the British in Cairo since 1915.",
              "Hüseyin, İttihatçı hükümetin kendisini azletmeye niyetli olduğundan korkuyordu; 1915'ten beri de Kahire'deki İngilizlerle pazarlık ediyordu."] }
          ]
        },
        {
          set: "desert", mood: "dawn", cam: { m: "panR", hand: 0.6 },
          where: ["Outside Medina · 5 June 1916", "Medine dışında · 5 Haziran 1916"],
          o: { palms: true },
          cast: [
            { id: "cm1", k: "camel", x: -220, y: 790, s: 1.1 },
            { id: "cm2", k: "camel", x: -560, y: 770, s: 0.9, depth: 0.9 },
            { id: "arabFighter", k: "arab", x: 300, act: "charge", move: [300, 1150, 0.08, 0.6] },
            { id: "a2", k: "arab", x: 140, act: "charge", move: [140, 1000, 0.12, 0.64] },
            { id: "a3", k: "arab", x: -20, act: "charge", move: [-20, 860, 0.16, 0.68], depth: 0.92 }
          ],
          cue: "cm1:move:1900:0.07 cm2:move:1900:0.06",
          beats: [
            { who: "nar", say: ["On 5 June 1916 Hussein's sons Ali and Faisal raised the tribes outside Medina. On 10 June the revolt broke out in Mecca itself.",
              "5 Haziran 1916'da Hüseyin'in oğulları Ali ve Faysal, Medine dışında aşiretleri ayaklandırdı. 10 Haziran'da isyan bizzat Mekke'de patlak verdi."] },
            { who: "nar", say: ["Tradition says Hussein gave the signal by firing a rifle from a window of his palace. The small Ottoman garrison of Mecca held out for several weeks.",
              "Rivayete göre Hüseyin, işareti sarayının penceresinden tüfekle ateş ederek verdi. Mekke'deki küçük Osmanlı garnizonu birkaç hafta direndi."] },
            { who: "nar", say: ["Jeddah, the port of Mecca, surrendered on 16 June after attacks by tribesmen and bombardment by British warships and seaplanes.",
              "Mekke'nin limanı Cidde, aşiretlerin saldırıları ve İngiliz savaş gemileriyle deniz uçaklarının bombardımanı sonunda 16 Haziran'da teslim oldu."] },
            { who: "nar", say: ["But Medina held. Fahreddin Pasha, sent there by Cemal Pasha, beat off the attacks with a strong garrison, artillery and the railway at his back.",
              "Ama Medine dayandı. Cemal Paşa'nın oraya gönderdiği Fahreddin Paşa, güçlü bir garnizon, topçu ve arkasındaki demiryolu sayesinde saldırıları püskürttü."], cue: "+3 boom:1300:700:1:0.7 +5 boom:1100:690:0.8:0.7" },
            { who: "nar", say: ["In the mountains above Mecca, the town of Taif and its governor, Galib Pasha, were besieged. They held out until late September.",
              "Mekke'nin yukarısındaki dağlarda Taif kasabası ve valisi Galib Paşa kuşatıldı. Eylül sonuna kadar dayandılar."] }
          ]
        },
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [800, 540], k1: 1.1 },
          where: ["Damascus · Ottoman officers, summer 1916", "Şam · Osmanlı subayları, 1916 yazı"],
          o: { kind: "club", chandeliers: [[800, 180, 0.9]] },
          cast: [
            { id: "off1", k: "officer", side: "tr", x: 560, sword: false },
            { id: "off2", k: "officer", side: "tr", hat: "keffiyeh", x: 800, face: -1, sword: false },
            { id: "off3", k: "officer", side: "tr", x: 1040, face: -1, act: "read", paper: true, sword: false }
          ],
          beats: [
            { who: "nar", say: ["The revolt was not a rising of 'the Arabs' as a whole. It was led by Hussein's family and fought mainly by Hejazi tribes, with British money, arms and advisers.",
              "İsyan, 'Arapların' topyekûn ayaklanması değildi. Önderliğini Hüseyin'in ailesi yapıyor, savaşı da çoğunlukla Hicaz aşiretleri İngiliz parası, silahı ve danışmanlarıyla yürütüyordu."] },
            { who: "nar", say: ["Most Arab soldiers and officers of the Ottoman army stayed at their posts, many until the end of the war. Arab units fought on every Ottoman front.",
              "Osmanlı ordusundaki Arap askerlerin ve subayların çoğu görev yerlerinde kaldı; birçoğu savaşın sonuna kadar. Arap birlikleri bütün Osmanlı cephelerinde savaştı."] },
            { who: "nar", say: ["In Istanbul, the government declared Hussein a rebel and named a rival Emir of Mecca, Ali Haydar.",
              "İstanbul'daki hükümet Hüseyin'i asi ilan etti ve onun yerine Mekke Emirliği'ne Ali Haydar'ı atadı."] },
            { who: "nar", say: ["For the empire it was a heavy political blow: the authority of the Sultan, who was also Caliph, had been defied in the holy cities themselves.",
              "İmparatorluk için bu ağır bir siyasi darbeydi: aynı zamanda halife olan padişahın otoritesine bizzat kutsal şehirlerde meydan okunmuştu."] }
          ]
        }
      ]
    },
    {
      title: ["Kitchener, Vaux and 'They Shall Not Pass'", "Kitchener, Vaux ve 'Geçemeyecekler'"],
      when: ["Orkney and Verdun, June 1916", "Orkney ve Verdun, Haziran 1916"],
      shots: [
        {
          set: "sea", mood: "storm", fx: "rain", cam: { m: "push", k1: 1.1 },
          where: ["Off Marwick Head, Orkney · evening, 5 June 1916", "Marwick Burnu açıkları, Orkney · 5 Haziran 1916 akşamı"],
          o: { coast: "cliffs", horizon: 620, clouds: 10 },
          cast: [{ id: "hampshire", k: "ship", ship: "cruiser", x: 560, y: 730, s: 0.95, sinkDur: 7000 }],
          cue: "hampshire:move:980:0.02",
          beats: [
            { who: "nar", say: ["On 5 June the cruiser HMS Hampshire left Scapa Flow for Russia, carrying Lord Kitchener, the Secretary of State for War, on a mission to the Tsar.",
              "5 Haziran'da HMS Hampshire kruvazörü, Savaş Bakanı Lord Kitchener'i Çar'la görüşmesi için Rusya'ya götürmek üzere Scapa Flow'dan ayrıldı."] },
            { who: "nar", say: ["In a gale off the Orkney coast she struck a mine laid by a German U-boat and sank within minutes. Kitchener and more than 730 others died; only 12 men survived.",
              "Orkney kıyıları açığında, fırtınada bir Alman denizaltısının döşediği mayına çarptı ve dakikalar içinde battı. Kitchener'le birlikte 730'dan fazla kişi öldü; yalnızca 12 kişi kurtuldu."],
              cue: "+2 boom:640:735:1.6:1:w flash:0.5 shake:8 +2.4 hampshire:stop +2.6 hampshire:sink" },
            { who: "nar", say: ["Britain was stunned. Kitchener's face had looked out from the recruiting posters of 1914, and his New Armies were about to go into battle on the Somme.",
              "Britanya sarsıldı. Kitchener'in yüzü 1914'ün gönüllü askerlik afişlerinden bakıyordu; kurduğu Yeni Ordular da Somme'da savaşa girmek üzereydi."] }
          ]
        },
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [700, 560], k1: 1.14 },
          where: ["Inside Fort Vaux, Verdun · 2–7 June 1916", "Vaux Kalesi'nin içi, Verdun · 2–7 Haziran 1916"],
          o: { kind: "cellar", bulb: false, flicker: true, props: [{ k: "crate", x: 1000 }] },
          cast: [
            { id: "raynal", k: "officer", side: "fr", x: 620, act: "read", paper: true, sword: false },
            { id: "fv1", k: "soldier", side: "fr", x: 1000, face: -1, act: "sit", rifle: false },
            { id: "fv2", k: "soldier", side: "fr", x: 1250, face: -1, act: "aim" }
          ],
          beats: [
            { who: "nar", say: ["At Verdun, Fort Vaux was under siege from 2 June. Major Sylvain Raynal and his men fought the Germans inside its dark corridors, behind barricades of sandbags.",
              "Verdun'da Vaux Kalesi 2 Haziran'dan itibaren kuşatma altındaydı. Binbaşı Sylvain Raynal ve adamları, karanlık koridorlarda kum torbası barikatların ardından Almanlarla çarpıştı."],
              cue: "+4 boom:1450:640:0.7:0.9 shake:5" },
            { who: "raynal", q: "att", src: "Raynal's message sent by carrier pigeon (the pigeon 'Vaillant'), 4 June 1916, as reproduced in French accounts; wording not checked against the original",
              say: ["We are still holding, but we are under a very dangerous attack by gas and smoke. We must be relieved at once. This is my last pigeon.",
                "Hâlâ dayanıyoruz, ama çok tehlikeli bir gaz ve duman saldırısı altındayız. Hemen kurtarılmamız gerekiyor. Bu son güvercinim."] },
            { who: "nar", say: ["Without water, the garrison surrendered on 7 June. The German Crown Prince honoured Raynal's courage and gave him a sword to keep.",
              "Susuz kalan garnizon 7 Haziran'da teslim oldu. Alman Veliaht Prensi, Raynal'ın cesaretini onurlandırarak ona bir kılıç verdi."] }
          ]
        },
        {
          set: "field", mood: "gas", fx: "gas", cam: { m: "panR", hand: 0.8 },
          where: ["Fleury, before Fort Souville · 23 June 1916", "Fleury, Souville Kalesi önü · 23 Haziran 1916"],
          o: { bursts: 3, every: 2400, parapet: true },
          cast: [
            { id: "gd1", k: "soldier", side: "de", x: 200, act: "charge", move: [200, 760, 0.08, 0.4] },
            { id: "gd2", k: "soldier", side: "de", x: 60, act: "charge", move: [60, 620, 0.12, 0.44], depth: 0.92 },
            { id: "fr1", k: "soldier", side: "fr", x: 1200, face: -1, act: "aim" },
            { id: "fr2", k: "soldier", side: "fr", x: 1380, face: -1, act: "aim" }
          ],
          beats: [
            { who: "nar", say: ["On 23 June the Germans made their greatest push toward Verdun, firing new 'Green Cross' shells filled with a phosgene-type gas, and took the ruined village of Fleury.",
              "23 Haziran'da Almanlar Verdun'a doğru en büyük hamlelerini yaptı; fosgen türü bir gazla dolu yeni 'Yeşil Haç' mermileri kullanarak harabeye dönmüş Fleury köyünü aldılar."],
              cue: "+3 boom:900:760:1:0.95 +3.3 gd1:fall" },
            { who: "nar", say: ["That day General Robert Nivelle, now commanding the Second Army at Verdun, issued an order of the day to his troops.",
              "O gün, artık Verdun'daki 2. Ordu'nun komutanı olan General Robert Nivelle birliklerine bir günlük emir yayımladı."] },
            { who: "nivelle", q: "doc", src: "Nivelle, order of the day, 23 June 1916: « L'heure est décisive. […] Vous ne les laisserez pas passer, mes camarades, le pays vous demande encore cet effort suprême. »",
              say: ["The hour is decisive. … You will not let them pass, my comrades; the country asks this supreme effort of you once more.",
                "Belirleyici saat geldi. … Onları geçirmeyeceksiniz, arkadaşlarım; vatan sizden bir kez daha bu en büyük çabayı istiyor."] },
            { who: "nar", say: ["The Germans were stopped just short of Fort Souville. The famous slogan 'Ils ne passeront pas', 'They shall not pass', was a later condensation of Nivelle's words.",
              "Almanlar Souville Kalesi'nin hemen önünde durduruldu. Ünlü 'Ils ne passeront pas', yani 'Geçemeyecekler' sloganı, Nivelle'in sözlerinin sonradan kısaltılmış hâliydi."] },
            { who: "nar", say: ["A popular song of 1916, 'Verdun, on ne passe pas!', spread the phrase. On 1 July the British attacked on the Somme, and the pressure on Verdun began to ease.",
              "1916'nın sevilen şarkılarından 'Verdun, on ne passe pas!' ('Verdun'dan geçilmez!') bu sözü yaydı. 1 Temmuz'da İngilizler Somme'da saldırdı ve Verdun üzerindeki baskı hafiflemeye başladı."] }
          ]
        }
      ]
    }
  ]
});

/* ======================= JULY 1916 ======================= */
GW.film("1916-07", {
  title: ["The Somme", "Somme"],
  date: ["July 1916", "Temmuz 1916"],
  mood: "dawn",
  poster: [0, 1, 0.12],
  topics: [
    {
      title: ["1 July", "1 Temmuz"],
      when: ["Picardy, 1 July 1916", "Pikardi, 1 Temmuz 1916"],
      shots: [
        {
          set: "map", mood: "amber", cam: { m: "push", at: "albert", k1: 1.2 },
          o: { view: "somme", title: ["The Somme, 1 July 1916", "Somme, 1 Temmuz 1916"], sub: ["The Anglo-French offensive", "İngiliz-Fransız taarruzu"],
            places: ["albert", "beaumonthamel", "peronne", "amiens"], stamp: ["1 July 1916", "1 Temmuz 1916"],
            fronts: [{ key: "wf1914", side: "c", at: [0.04, 0.22] }],
            pins: [{ at: [50.1, 2.85], side: "c", t: 0.3, label: ["Bapaume", "Bapaume"] }],
            arrows: [{ from: [50.02, 2.55], to: [50.06, 2.78], side: "e", at: [0.74, 0.92], label: ["British", "İngilizler"] },
              { from: [49.9, 2.7], to: [49.93, 2.9], side: "e", at: [0.78, 0.95], label: ["French", "Fransızlar"] }] },
          beats: [
            { who: "nar", say: ["The Somme offensive was planned as a joint Anglo-French attack. Verdun drained French strength, so most of the weight now fell on the British.",
              "Somme taarruzu ortak bir İngiliz-Fransız harekâtı olarak planlanmıştı. Verdun Fransızların gücünü tükettiği için yükün çoğu artık İngilizlerin omzuna bindi."] },
            { who: "nar", say: ["Many of the British infantry were volunteers of Kitchener's New Armies: 'Pals' battalions of friends, workmates and neighbours who had joined up together in 1914.",
              "İngiliz piyadelerinin çoğu Kitchener'in Yeni Ordularının gönüllüleriydi: 1914'te birlikte yazılan arkadaşlardan, iş arkadaşlarından ve komşulardan kurulu 'Pals' taburları."] },
            { who: "nar", say: ["For a week from 24 June, British guns fired about 1.5 million shells at the German lines. The infantry were told that little would survive.",
              "24 Haziran'dan itibaren bir hafta boyunca İngiliz topları Alman hatlarına yaklaşık 1,5 milyon mermi attı. Piyadeye, geride pek bir şey kalmayacağı söylendi."] },
            { who: "nar", say: ["But many shells were duds or too light, much of the barbed wire was left uncut, and the Germans waited out the storm in deep dugouts.",
              "Ama mermilerin çoğu patlamadı ya da fazla hafifti; tel örgülerin büyük bölümü kesilmeden kaldı ve Almanlar bombardımanı derin sığınaklarda bekleyerek atlattı."] }
          ]
        },
        {
          set: "nml", mood: "dawn", cam: { m: "panR", hand: 1 },
          where: ["Hawthorn Ridge and Beaumont-Hamel · 1 July 1916, 7.20 a.m.", "Hawthorn Sırtı ve Beaumont-Hamel · 1 Temmuz 1916, saat 7.20"],
          o: { bursts: 2, every: 3000, smoke: [[500, 650], [1250, 640]] },
          cast: [
            { id: "uk1", k: "soldier", side: "uk", x: 180, y: 780, act: "crouch" },
            { id: "uk2", k: "soldier", side: "uk", x: 40, y: 784, act: "crouch" },
            { id: "uk3", k: "soldier", side: "uk", x: 320, y: 776, act: "crouch", depth: 0.94 },
            { id: "mgG", k: "mg", x: 1420, y: 770, face: -1, depth: 0.8 }
          ],
          beats: [
            { who: "nar", say: ["At 7.20 a.m. a great mine was blown under Hawthorn Ridge, ten minutes before zero hour, by decision of the corps commander. It warned the Germans.",
              "Sabah 7.20'de, kolordu komutanının kararıyla, taarruz saatinden on dakika önce Hawthorn Sırtı'nın altındaki büyük mayın patlatıldı. Bu, Almanları uyardı."],
              cue: "+2 boom:1120:600:2.6:0.4 flash:0.8 shake:16 +3 boom:1000:620:1.4:0.4" },
            { who: "nar", say: ["The army cameraman Geoffrey Malins filmed the explosion. At 7.30 whistles blew along the British front, and the infantry climbed out of their trenches.",
              "Ordu kameramanı Geoffrey Malins patlamayı filme aldı. Saat 7.30'da İngiliz cephesi boyunca düdükler öttü ve piyade siperlerden çıktı."],
              cue: "+5 uk1:charge:1250 uk2:charge:1150 uk3:charge:1350" },
            { who: "nar", say: ["In many places the German machine-gunners were up from their dugouts in time. Whole lines of men were cut down in minutes.",
              "Pek çok yerde Alman makineli tüfekçiler sığınaklarından zamanında çıkmıştı. Koca asker sıraları dakikalar içinde biçildi."],
              cue: "mgG:fire +2 uk2:fall +3.5 uk1:fall +5 boom:900:760:1:0.95" },
            { who: "nar", say: ["Watching from a trench near Fricourt, the officer and poet Siegfried Sassoon wrote in his diary:",
              "Fricourt yakınındaki bir siperden olanları izleyen subay ve şair Siegfried Sassoon günlüğüne şöyle yazdı:"] },
            { who: "sassoon16", q: "att", src: "Siegfried Sassoon, diary entry for 1 July 1916 (published in Diaries 1915–1918, 1983); wording not checked against the edition",
              say: ["I am staring at a sunlit picture of Hell.", "Güneşle aydınlanmış bir cehennem tablosuna bakıyorum."] }
          ]
        },
        {
          set: "trench", mood: "night", cam: { m: "push", at: [800, 600], k1: 1.1 },
          where: ["Behind the British line · night of 1–2 July 1916", "İngiliz hattının gerisi · 1–2 Temmuz 1916 gecesi"],
          o: { flares: 3 },
          cast: [
            { id: "officerUk", k: "officer", side: "uk", hat: "brodie", x: 560, act: "read", paper: true, sword: false },
            { id: "soldierNf", k: "soldier", side: "uk", x: 900, face: -1, act: "attention" },
            { id: "n2", k: "soldier", side: "uk", x: 1060, face: -1, act: "attention" },
            { id: "n3", k: "soldier", side: "uk", x: 1240, face: -1, act: "sit" }
          ],
          beats: [
            { who: "nar", say: ["By nightfall the British Army had suffered 57,470 casualties, 19,240 of them killed. It was the worst single day in its history.",
              "Akşam olduğunda İngiliz ordusunun kaybı 57.470'e ulaşmıştı; bunların 19.240'ı ölüydü. Ordunun tarihindeki en kötü gündü."] },
            { who: "nar", say: ["At Beaumont-Hamel the Newfoundland Regiment went forward about 800 strong. The next morning only 68 men answered the roll call.",
              "Beaumont-Hamel'de Newfoundland Alayı yaklaşık 800 kişiyle ileri atılmıştı. Ertesi sabah yoklamada yalnızca 68 kişi cevap verdi."], cue: "officerUk:read" },
            { who: "nar", say: ["South of the river the French, with more heavy guns and more experience, took their objectives. Beside them the British took Montauban and Mametz.",
              "Nehrin güneyinde, daha çok ağır topa ve tecrübeye sahip Fransızlar hedeflerini aldı. Onların yanında İngilizler de Montauban ile Mametz'i ele geçirdi."] },
            { who: "nar", say: ["Haig did not yet know the true figure. On 2 July he wrote in his diary:", "Haig henüz gerçek rakamı bilmiyordu. 2 Temmuz'da günlüğüne şunları yazdı:"] },
            { who: "haig", q: "para", src: "Haig's diary, 2 July 1916 (ed. G. Sheffield and J. Bourne, 2005); close paraphrase",
              say: ["Casualties estimated at over 40,000 cannot be considered severe, in view of the numbers engaged and the length of front attacked.",
                "40.000'i aştığı tahmin edilen kayıplar, çarpışan asker sayısı ve saldırılan cephenin uzunluğu düşünülürse ağır sayılamaz."] }
          ]
        }
      ]
    },
    {
      title: ["Erzincan, and a Corps for Galicia", "Erzincan ve Galiçya'ya Giden Kolordu"],
      when: ["Eastern Anatolia and Galicia, July–August 1916", "Doğu Anadolu ve Galiçya, Temmuz–Ağustos 1916"],
      shots: [
        {
          set: "map", mood: "amber", cam: { m: "push", at: "erzincan", k1: 1.25 },
          o: { view: "caucasus", title: ["The Caucasus front, summer 1916", "Kafkas Cephesi, 1916 yazı"], sub: ["The Russian offensive toward Erzincan", "Rusların Erzincan'a doğru taarruzu"],
            places: ["erzincan", "erzurum", "trabzon", "mus", "bitlis", "sarikamis"], stamp: ["25 July 1916", "25 Temmuz 1916"],
            fronts: [{ pts: [[41.02, 39.6], [40.55, 40.05], [39.95, 40.55], [39.4, 41.1], [38.74, 41.49], [38.4, 42.11], [38.3, 42.9]], side: "c", at: [0.02, 0.2] },
              { key: "caucasus1916", side: "c", w: 1.3, at: [0.5, 0.85] }],
            pins: [{ at: [40.26, 40.23], side: "e", t: 0.55, label: ["Bayburt", "Bayburt"] }],
            arrows: [{ from: [39.95, 40.9], to: [40.26, 40.28], side: "e", at: [0.36, 0.56] }, { from: [39.85, 40.6], to: "erzincan", side: "e", at: [0.52, 0.76] }] },
          beats: [
            { who: "nar", say: ["In the Caucasus, the Third Army under Vehip Pasha had been trying to win back lost ground. In early July Yudenich launched a new offensive against it.",
              "Kafkasya'da Vehip Paşa komutasındaki 3. Ordu kaybettiği toprakları geri almaya çalışıyordu. Temmuz başında Yudeniç ona karşı yeni bir taarruz başlattı."] },
            { who: "nar", say: ["The Ottoman front broke. The Russians took Bayburt in mid-July and Erzincan on 25 July, and the Third Army was once again badly mauled.",
              "Osmanlı cephesi yarıldı. Ruslar temmuz ortasında Bayburt'u, 25 Temmuz'da da Erzincan'ı aldı; 3. Ordu bir kez daha ağır darbe yedi."] },
            { who: "nar", say: ["By late summer the Russian line ran from the Black Sea west of Trabzon, through Erzincan, down to Muş and Bitlis.",
              "Yaz sonunda Rus hattı, Trabzon'un batısında Karadeniz'den başlayıp Erzincan'dan geçerek Muş ve Bitlis'e kadar uzanıyordu."] }
          ]
        },
        {
          set: "road", mood: "dusk", cam: "panL",
          where: ["The road west from Erzincan · July 1916", "Erzincan'dan batıya giden yol · Temmuz 1916"],
          o: { hills: true, n: 18 },
          cast: [
            { id: "rt1", k: "soldier", side: "tr", x: 1250, face: -1, act: "limp", move: [1250, 300, 0.04, 0.96], pack: false },
            { id: "refugee", k: "woman", hat: "keffiyeh", col: "#3b3430", x: 1400, face: -1, bundle: true, act: "walk", move: [1400, 450, 0.06, 0.97] },
            { id: "cartR", k: "cart", x: 1900, y: 800, s: 0.9, face: -1 }
          ],
          cue: "cartR:move:-500:0.04",
          beats: [
            { who: "nar", say: ["Again the roads west filled with retreating soldiers and fleeing civilians. Typhus and dysentery killed thousands more.",
              "Batıya giden yollar yine geri çekilen askerlerle ve kaçan sivillerle doldu. Tifüs ve dizanteri binlerce kişinin daha canını aldı."] },
            { who: "nar", say: ["Whole villages of Muslim refugees from the east were on the move. The government settled them where it could, in towns already short of food.",
              "Doğudan kaçan Müslüman muhacirler köy köy yollardaydı. Hükümet onları elinden geldiğince, zaten yiyecek sıkıntısı çeken kasabalara yerleştirdi."] },
            { who: "nar", say: ["Further south, the Second Army was still gathering for its own offensive. It would attack in August, too late to help the Third.",
              "Daha güneyde 2. Ordu kendi taarruzu için hâlâ toplanıyordu. Ağustosta saldıracaktı; 3. Ordu'ya yardım etmek için artık çok geçti."] }
          ]
        },
        {
          set: "station", mood: "day", cam: { m: "push", k1: 1.1 },
          where: ["A railway station in Thrace · summer 1916", "Trakya'da bir istasyon · 1916 yazı"],
          cast: [
            { id: "train", k: "train", x: 1100, y: 800, s: 1, cars: 4 },
            { id: "sq1", k: "soldier", side: "tr", x: 200, act: "march", move: [200, 900, 0.06, 0.6] },
            { id: "sq2", k: "soldier", side: "tr", x: 60, act: "march", move: [60, 760, 0.08, 0.62] },
            { id: "officerTr", k: "officer", side: "tr", x: 560, face: -1, act: "salute", sword: false }
          ],
          beats: [
            { who: "nar", say: ["At the same time Enver Pasha sent some of his best troops to Europe. The XV Corps, about 30,000 men, many of them veterans of Çanakkale, went by train to Galicia.",
              "Aynı sırada Enver Paşa en iyi birliklerinden bazılarını Avrupa'ya gönderdi. Çoğu Çanakkale gazisi olan yaklaşık 30.000 kişilik 15. Kolordu, trenle Galiçya'ya gitti."] },
            { who: "nar", say: ["They travelled by rail through Bulgaria and Austria-Hungary: an Ottoman army corps crossing half of Europe to fight beside its allies.",
              "Bulgaristan ve Avusturya-Macaristan üzerinden trenle yol aldılar: müttefiklerinin yanında savaşmak için Avrupa'nın yarısını aşan bir Osmanlı kolordusu."] },
            { who: "nar", say: ["Other Ottoman divisions would go to the Dobruja and to Macedonia. Critics then and since have asked why, while Russian troops stood in eastern Anatolia.",
              "Başka Osmanlı tümenleri de Dobruca'ya ve Makedonya'ya gidecekti. O günden bu yana eleştirmenler, Rus askerleri Doğu Anadolu'dayken bunun neden yapıldığını sorar."] }
          ]
        },
        {
          set: "trench", mood: "dusk", cam: { m: "push", at: [760, 620], k1: 1.1 },
          where: ["The Zlota Lipa river, Galicia · August–September 1916", "Zlota Lipa Nehri, Galiçya · Ağustos–Eylül 1916"],
          o: { flares: 2, flashes: true },
          cast: [
            { id: "gt1", k: "soldier", side: "tr", x: 520, act: "look", binoc: true },
            { id: "gt2", k: "soldier", side: "tr", x: 820, act: "crouch" },
            { id: "gt3", k: "soldier", side: "tr", x: 1100, face: -1, act: "sit" }
          ],
          beats: [
            { who: "nar", say: ["There they held a sector on the Zlota Lipa river under German command, and fought hard against Brusilov's armies in August and September.",
              "Orada Alman komutası altında Zlota Lipa Nehri boyunca bir kesimi tuttular ve ağustos ile eylülde Brusilov'un ordularına karşı çetin çarpışmalara girdiler."],
              cue: "+4 boom:1300:640:0.8:0.6" },
            { who: "nar", say: ["The corps stayed in Galicia for more than a year, far from home, and lost thousands of men there.",
              "Kolordu, yurdundan çok uzakta, bir yılı aşkın süre Galiçya'da kaldı ve orada binlerce asker kaybetti."] }
          ]
        }
      ]
    },
    {
      title: ["The Somme Grinds On", "Somme Değirmeni Dönüyor"],
      when: ["The Somme, July 1916", "Somme, Temmuz 1916"],
      shots: [
        {
          set: "field", mood: "dawn", cam: { m: "panR", hand: 0.6 },
          where: ["Bazentin Ridge and High Wood · 14 July 1916", "Bazentin Sırtı ve High Wood · 14 Temmuz 1916"],
          o: { bursts: 2, every: 3200, trees: "poplar", wire: false },
          cast: [
            { id: "inf1", k: "soldier", side: "uk", x: 150, act: "march", move: [150, 1300, 0.04, 0.46] },
            { id: "inf2", k: "soldier", side: "uk", x: 20, act: "march", move: [20, 1170, 0.06, 0.48], depth: 0.93 },
            { id: "inf3", k: "soldier", side: "uk", x: -110, act: "march", move: [-110, 1040, 0.08, 0.5] },
            { id: "hc1", k: "horse", hat: "turban", x: -200, y: 800, s: 1.3 },
            { id: "hc2", k: "horse", hat: "turban", x: -520, y: 790, s: 1.2, depth: 0.93 },
            { id: "hc3", k: "horse", hat: "brodie", x: -820, y: 796, s: 1.25 }
          ],
          beats: [
            { who: "nar", say: ["The battle went on, day after day. On 14 July the British attacked at dawn after a night approach and a short, heavy bombardment, and broke into the German second line.",
              "Muharebe günlerce sürdü. 14 Temmuz'da İngilizler, gece yaklaşmasının ve kısa ama yoğun bir bombardımanın ardından şafakta saldırdı ve Alman ikinci hattına girdi."] },
            { who: "nar", say: ["That evening cavalry rode forward toward High Wood, among them the Indian Deccan Horse. They were soon stopped, and the wood held out for two more months.",
              "O akşam süvariler High Wood'a doğru ilerledi; aralarında Hint süvari alayı Deccan Horse da vardı. Kısa sürede durduruldular; orman iki ay daha direndi."],
              cue: "hc1:move:1900:0.065 +0.8 hc2:move:1900:0.065 +1.6 hc3:move:1900:0.065 +8 boom:1250:760:1:0.95" }
          ]
        },
        {
          set: "forest", mood: "fire", cam: { m: "push", hand: 0.6 },
          where: ["Delville Wood · 15–20 July 1916", "Delville Ormanı · 15–20 Temmuz 1916"],
          o: { shattered: true },
          cast: [
            { id: "sa1", k: "soldier", side: "uk", x: 520, act: "aim" },
            { id: "sa2", k: "soldier", side: "uk", x: 820, act: "crouch" },
            { id: "sa3", k: "soldier", side: "uk", x: 1120, face: -1, act: "aim" }
          ],
          beats: [
            { who: "nar", say: ["From 15 July the South African Brigade fought for Delville Wood. After six days of shelling and counter-attacks, only a fraction of its men walked out.",
              "15 Temmuz'dan itibaren Güney Afrika Tugayı Delville Ormanı için savaştı. Altı günlük bombardıman ve karşı saldırıların sonunda askerlerinin ancak küçük bir kısmı ormandan sağ çıktı."],
              cue: "+3 boom:980:700:1.2:0.9 shake:8 +3.4 sa2:fall" },
            { who: "nar", say: ["Soldiers called it 'Devil's Wood'. The trees were shredded to stumps, and the ground was churned so often that the dead were buried and unearthed again by the shells.",
              "Askerler oraya 'Şeytan Ormanı' dedi. Ağaçlar kütüklere dönmüş, toprak öyle sık altüst olmuştu ki ölüler mermilerle gömülüp yeniden gün yüzüne çıkıyordu."] },
            { who: "nar", say: ["It was the South Africans' first great battle on the Western Front. Today their national memorial stands in the rebuilt wood.",
              "Bu, Güney Afrikalıların Batı Cephesi'ndeki ilk büyük muharebesiydi. Bugün yeniden yeşeren ormanda onların ulusal anıtı yükseliyor."] }
          ]
        },
        {
          set: "nml", mood: "dusk", cam: { m: "panR", hand: 0.8 },
          where: ["Fromelles and Pozières · 19–23 July 1916", "Fromelles ve Pozières · 19–23 Temmuz 1916"],
          o: { bursts: 4, every: 1900 },
          cast: [
            { id: "au1", k: "soldier", side: "au", x: 360, y: 778, act: "crouch" },
            { id: "au2", k: "soldier", side: "au", x: 700, y: 782, act: "aim" },
            { id: "au3", k: "soldier", side: "au", x: 1080, y: 780, act: "crouch", face: -1 }
          ],
          beats: [
            { who: "nar", say: ["On 19 July at Fromelles, further north, a hasty Australian and British attack cost the Australians 5,533 casualties in a single night.",
              "19 Temmuz'da daha kuzeydeki Fromelles'de aceleyle yapılan bir Avustralya-İngiliz saldırısı, Avustralyalılara tek gecede 5.533 kayba mal oldu."] },
            { who: "nar", say: ["On 23 July Australian divisions attacked Pozières, on the ridge. They took the village, then endured some of the heaviest shelling of the war.",
              "23 Temmuz'da Avustralya tümenleri sırttaki Pozières'e saldırdı. Köyü aldılar, ardından savaşın en ağır bombardımanlarından birine göğüs gerdiler."] },
            { who: "nar", say: ["In six weeks at Pozières and Mouquet Farm the Australians lost about 23,000 men, almost as many as in eight months at Gallipoli.",
              "Pozières ve Mouquet Çiftliği'ndeki altı haftada Avustralyalılar 23.000 kadar asker kaybetti; bu, Gelibolu'daki sekiz ayın kaybına yakındı."] }
          ]
        },
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [720, 540], k1: 1.1 },
          where: ["German headquarters · summer 1916", "Alman karargâhı · 1916 yazı"],
          o: { kind: "office", city: "town", outside: "trees", mapView: "somme", hour: 20 },
          cast: [
            { id: "falkenhayn", k: "officer", side: "de", hat: "peak", mus: "brush", x: 600, act: "point", arg: 1.5, sword: false },
            { id: "gAide", k: "officer", side: "de", hat: "peak", x: 1150, face: -1, act: "attention", sword: false }
          ],
          beats: [
            { who: "nar", say: ["On the German side, the orders were to hold every trench and to retake every one that was lost. German losses mounted as fast as the British.",
              "Alman tarafında emir, her siperi tutmak ve kaybedilen her siperi geri almaktı. Alman kayıpları da İngilizlerinki kadar hızla arttı."] },
            { who: "nar", say: ["In mid-July Falkenhayn halted the offensive at Verdun. The Somme had done what the French had asked of it: it drew German strength away from Verdun.",
              "Temmuz ortasında Falkenhayn Verdun'daki taarruzu durdurdu. Somme, Fransızların ondan beklediğini yapmıştı: Alman gücünü Verdun'dan başka yöne çekmişti."] },
            { who: "nar", say: ["The British army was learning, with better artillery, the creeping barrage and new tactics. But every lesson was paid for in lives.",
              "İngiliz ordusu daha iyi topçu, yürüyen baraj ateşi ve yeni taktiklerle öğreniyordu. Ama her dersin bedeli canlarla ödeniyordu."] }
          ]
        }
      ]
    }
  ]
});

/* ======================= AUGUST 1916 ======================= */
GW.film("1916-08", {
  title: ["Romania", "Romanya"],
  date: ["August 1916", "Ağustos 1916"],
  mood: "dusk",
  poster: [1, 2, 0.4],
  topics: [
    {
      title: ["Romania Enters the War", "Romanya Savaşa Giriyor"],
      when: ["Bucharest and the Carpathians, August 1916", "Bükreş ve Karpatlar, Ağustos 1916"],
      shots: [
        {
          set: "map", mood: "amber", cam: { m: "push", at: [45.6, 25.3], k1: 1.15 },
          o: { view: "romania", title: ["Romania, August 1916", "Romanya, Ağustos 1916"], sub: ["A new front in the Carpathians", "Karpatlarda yeni bir cephe"],
            places: ["bucharest", "constanta", "tutrakan", "ploiesti"], stamp: ["27 August 1916", "27 Ağustos 1916"],
            fronts: [{ pts: [[47.9, 25.0], [47.3, 25.8], [46.6, 26.2], [46.0, 26.3], [45.55, 26.0], [45.45, 25.4], [45.5, 24.8], [45.35, 24.3], [45.35, 23.5], [45.15, 22.8], [44.65, 22.4]], side: "c", at: [0.2, 0.42] }],
            pins: [{ at: [45.65, 25.6], side: "c", t: 0.46, label: ["Brașov", "Braşov"] }, { at: [45.79, 24.15], side: "c", t: 0.5, label: ["Sibiu", "Sibiu"] }],
            arrows: [{ from: [45.15, 25.8], to: [45.62, 25.62], side: "e", at: [0.72, 0.9] }, { from: [45.25, 24.3], to: [45.72, 24.2], side: "e", at: [0.75, 0.93] },
              { from: [46.2, 26.7], to: [46.4, 25.95], side: "e", at: [0.78, 0.96] }] },
          beats: [
            { who: "nar", say: ["Romania had stayed neutral for two years, bargaining with both sides. The prize it wanted was Transylvania, a Hungarian-ruled land where most people were Romanian.",
              "Romanya iki yıl boyunca iki tarafla da pazarlık ederek tarafsız kalmıştı. İstediği ödül, halkının çoğu Rumen olan ve Macaristan'ın yönettiği Transilvanya'ydı."] },
            { who: "nar", say: ["Bulgaria, the Ottomans' ally, lay just across the Danube. It wanted back the southern Dobruja, which Romania had taken from it in 1913.",
              "Osmanlıların müttefiki Bulgaristan, Tuna'nın hemen karşı yakasındaydı. 1913'te Romanya'ya kaptırdığı Güney Dobruca'yı geri istiyordu."] },
            { who: "nar", say: ["Brusilov's victories convinced the Prime Minister, Ion Brătianu. On 17 August Romania signed a secret treaty with the Allies, who promised it Transylvania, Bukovina and the Banat.",
              "Brusilov'un zaferleri Başbakan Ion Brătianu'yu ikna etti. 17 Ağustos'ta Romanya İtilaf devletleriyle gizli bir antlaşma imzaladı; karşılığında ona Transilvanya, Bukovina ve Banat vaat edildi."] },
            { who: "nar", say: ["On 27 August Romania declared war on Austria-Hungary. That night its armies crossed the Carpathian passes into Transylvania.",
              "27 Ağustos'ta Romanya Avusturya-Macaristan'a savaş ilan etti. O gece orduları Karpat geçitlerini aşarak Transilvanya'ya girdi."] }
          ]
        },
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [760, 540], k1: 1.1 },
          where: ["Bucharest · the Crown Council, Cotroceni Palace, 27 August 1916", "Bükreş · Taç Konseyi, Cotroceni Sarayı, 27 Ağustos 1916"],
          o: { kind: "palace", windows: 3, throne: false, chandeliers: [[560, 190, 0.9], [1040, 190, 0.9]], props: [{ k: "table", x: 800, w: 520, cloth: true, papers: true, front: true }] },
          cast: [
            { id: "ferdinandRo", k: "officer", side: "rs", col: "#555a5e", hat: "peak", mus: "beard", x: 560, medals: true, sword: false },
            { id: "bratianu", k: "civ", hat: "bare", mus: "beard", x: 1000, face: -1, paper: true },
            { id: "minR", k: "minister", x: 1200, face: -1 }
          ],
          beats: [
            { who: "nar", say: ["That morning, at a Crown Council, King Ferdinand, himself a prince of the German Hohenzollern family, sided with his ministers against his own relatives.",
              "O sabah Taç Konseyi'nde, kendisi de Alman Hohenzollern hanedanından bir prens olan Kral Ferdinand, akrabalarına karşı bakanlarının yanında yer aldı."], cue: "ferdinandRo:point:1.5" },
            { who: "nar", say: ["Romania brought an army of over half a million men. But it had few heavy guns or machine guns, and a long frontier that was hard to defend.",
              "Romanya yarım milyonu aşkın bir orduyla savaşa girdi. Ama ağır topu da makineli tüfeği de azdı ve savunulması zor, çok uzun bir sınırı vardı."] },
            { who: "nar", say: ["Allied help was uncertain: a Russian force in the Dobruja, and an Allied offensive from Salonika that never came in strength.",
              "İtilaf'ın yardımı belirsizdi: Dobruca'da bir Rus birliği ve Selanik'ten yapılacak, ama hiçbir zaman güçlü biçimde gelmeyecek bir taarruz."] }
          ]
        },
        {
          set: "mountain", mood: "dawn", cam: { m: "panR", k: 1.08 },
          where: ["The Carpathian passes · 28–29 August 1916", "Karpat geçitleri · 28–29 Ağustos 1916"],
          o: { snow: false },
          cast: [
            { id: "soldierRo", k: "soldier", side: "rs", col: "#62675f", x: 300, act: "march", move: [300, 1350, 0.05, 0.95] },
            { id: "ro2", k: "soldier", side: "rs", col: "#62675f", x: 160, act: "march", move: [160, 1210, 0.07, 0.97] },
            { id: "ro3", k: "soldier", side: "rs", col: "#62675f", x: 20, act: "march", move: [20, 1070, 0.09, 0.99], depth: 0.93 }
          ],
          beats: [
            { who: "nar", say: ["Romanian troops poured through the mountain passes into Transylvania and entered Brașov, the German-speakers' Kronstadt, on 29 August.",
              "Rumen askerleri dağ geçitlerinden Transilvanya'ya aktı ve 29 Ağustos'ta Almanca konuşanların Kronstadt dediği Braşov'a girdi."] },
            { who: "nar", say: ["The defenders were few, but the Romanian advance was slow and cautious. The Central Powers would make use of every week it gave them.",
              "Savunanlar azdı, ama Rumen ilerleyişi yavaş ve temkinliydi. İttifak devletleri bu gecikmenin kazandırdığı her haftayı kullanacaktı."] }
          ]
        },
        {
          set: "square", mood: "dusk", cam: { m: "push", k1: 1.1 },
          where: ["Bucharest · late August 1916", "Bükreş · Ağustos 1916 sonu"],
          o: { building: "townhall", crowd: { cheer: 0.05, raised: 0.4, hats: ["bowler", "boater", "womanhat", "bare", "cap"] } },
          cast: [
            { id: "cb1", k: "civ", hat: "boater", x: 420, act: "cheer" },
            { id: "wb1", k: "woman", x: 1180, face: -1, act: "wave" }
          ],
          beats: [
            { who: "nar", say: ["Crowds cheered in Bucharest. At German headquarters the news caused deep alarm: another enemy on a new front, with the army already stretched to the limit.",
              "Bükreş'te kalabalıklar sevinç gösterileri yaptı. Alman karargâhında ise haber derin bir kaygı yarattı: zaten sınırına kadar zorlanan ordu için yeni bir cephede yeni bir düşman."], cue: "cheer" },
            { who: "nar", say: ["Germany declared war on Romania on 28 August. The Ottoman Empire followed on 30 August, and Bulgaria on 1 September.",
              "Almanya 28 Ağustos'ta Romanya'ya savaş ilan etti. Osmanlı Devleti 30 Ağustos'ta, Bulgaristan da 1 Eylül'de onu izledi."] }
          ]
        }
      ]
    },
    {
      title: ["Romani, Muş and Bitlis", "Romani, Muş ve Bitlis"],
      when: ["Sinai and eastern Anatolia, August 1916", "Sina ve Doğu Anadolu, Ağustos 1916"],
      shots: [
        {
          set: "map", mood: "amber", cam: { m: "push", at: [31.0, 33.0], k1: 1.2 },
          o: { view: "sinai", title: ["Sinai, August 1916", "Sina, Ağustos 1916"], sub: ["The battle of Romani", "Romani Muharebesi"],
            places: ["portsaid", "ismailia", "suez", "gaza", "beersheba", "cairo"], stamp: ["4 August 1916", "4 Ağustos 1916"],
            fronts: [{ key: "suez", side: "e", at: [0.04, 0.18] }],
            pins: [{ at: [31.13, 33.8], side: "c", t: 0.3, label: ["El Arish", "El Ariş"] }, { at: [30.99, 32.65], side: "e", t: 0.62, label: ["Romani", "Romani"] }],
            arrows: [{ from: [31.1, 33.7], to: [31.0, 32.75], side: "c", at: [0.36, 0.7], label: ["Kress", "Kress"] }] },
          beats: [
            { who: "nar", say: ["In Sinai, a German-Ottoman force under Colonel Friedrich Kress von Kressenstein marched across the desert once more toward the Suez Canal.",
              "Sina'da Albay Friedrich Kress von Kressenstein komutasındaki bir Alman-Osmanlı kuvveti, Süveyş Kanalı'na doğru çölü bir kez daha aştı."] },
            { who: "nar", say: ["About 16,000 men, with German and Austro-Hungarian machine guns and artillery, attacked the British positions at Romani on the night of 3–4 August.",
              "Alman ve Avusturya-Macaristan makineli tüfekleri ve toplarıyla desteklenen 16.000 kadar asker, 3–4 Ağustos gecesi Romani'deki İngiliz mevzilerine saldırdı."] },
            { who: "nar", say: ["The British were ready. Egypt was now full of troops freed by the end of the Gallipoli campaign, and the Anzac Mounted Division patrolled the desert.",
              "İngilizler hazırdı. Mısır, Gelibolu'nun sona ermesiyle serbest kalan askerlerle doluydu; Anzak Atlı Tümeni de çölde devriye geziyordu."] }
          ]
        },
        {
          set: "desert", mood: "desert", cam: { m: "panR", hand: 0.8 },
          where: ["The dunes of Romani · 4–5 August 1916", "Romani kum tepeleri · 4–5 Ağustos 1916"],
          o: { palms: false },
          cast: [
            { id: "ot1", k: "soldier", side: "tr", x: 260, act: "charge", move: [260, 820, 0.06, 0.4] },
            { id: "ot2", k: "soldier", side: "tr", x: 120, act: "charge", move: [120, 700, 0.1, 0.44] },
            { id: "ot3", k: "soldier", side: "tr", x: -20, act: "charge", move: [-20, 560, 0.14, 0.48], depth: 0.92 },
            { id: "lh1", k: "horse", hat: "slouch", x: 1850, y: 800, s: 1.3, face: -1 },
            { id: "lh2", k: "horse", hat: "slouch", x: 2100, y: 790, s: 1.2, face: -1, depth: 0.93 }
          ],
          beats: [
            { who: "nar", say: ["They fought for the high sand dunes in the heat of the day. Australian and New Zealand mounted troops and British infantry held them off.",
              "Gün boyu, kavurucu sıcakta yüksek kum tepeleri için çarpıştılar. Avustralyalı ve Yeni Zelandalı atlı birlikler ile İngiliz piyadesi onları durdurdu."],
              cue: "+3 lh1:move:1050:0.06 lh2:move:1250:0.06 +6 boom:760:760:0.9:0.95 +6.3 ot2:fall" },
            { who: "nar", say: ["By 5 August the attackers were falling back, exhausted and short of water. About 4,000 of them were taken prisoner.",
              "5 Ağustos'ta saldıranlar bitkin ve susuz hâlde geri çekiliyordu. Bunlardan yaklaşık 4.000'i esir düştü."], cue: "ot1:turn ot1:walk:-300 ot3:turn ot3:walk:-300" },
            { who: "nar", say: ["It was the last Ottoman attempt on the Canal. The British began to push a railway and a water pipeline across Sinai, toward Palestine.",
              "Bu, Osmanlıların Kanal'a yönelik son girişimiydi. İngilizler Sina boyunca Filistin'e doğru bir demiryolu ve su boru hattı döşemeye başladı."] }
          ]
        },
        {
          set: "mountain", mood: "dawn", cam: { m: "push", at: [700, 600], k1: 1.1 },
          where: ["Before Bitlis and Muş · 7–8 August 1916", "Bitlis ve Muş önleri · 7–8 Ağustos 1916"],
          o: { snow: false },
          cast: [
            { id: "kemalPasa", k: "pasha", x: 1250, face: -1, act: "look", binoc: true },
            { id: "mt1", k: "soldier", side: "tr", x: 200, act: "charge", move: [200, 900, 0.3, 0.7] },
            { id: "mt2", k: "soldier", side: "tr", x: 60, act: "charge", move: [60, 760, 0.34, 0.74] },
            { id: "mt3", k: "soldier", side: "tr", x: -80, act: "charge", move: [-80, 620, 0.38, 0.78], depth: 0.92 }
          ],
          beats: [
            { who: "nar", say: ["In eastern Anatolia the Second Army at last attacked in early August. On its southern wing was Mustafa Kemal Pasha's XVI Corps.",
              "Doğu Anadolu'da 2. Ordu nihayet ağustos başında taarruza geçti. Güney kanadında Mustafa Kemal Paşa'nın 16. Kolordusu vardı."] },
            { who: "nar", say: ["On 7 August his troops retook Bitlis, and on 8 August Muş. It was one of the few Ottoman successes on the Caucasus front in 1916.",
              "Birlikleri 7 Ağustos'ta Bitlis'i, 8 Ağustos'ta da Muş'u geri aldı. Bu, 1916'da Kafkas Cephesi'ndeki az sayıdaki Osmanlı başarısından biriydi."],
              cue: "kemalPasa:point:1.9 +4 boom:1000:560:0.9:0.4" },
            { who: "nar", say: ["The wider offensive soon stalled in the mountains, and within weeks the Russians had taken Muş back. Bitlis stayed in Ottoman hands.",
              "Genel taarruz kısa sürede dağlarda tıkandı ve Ruslar birkaç hafta içinde Muş'u geri aldı. Bitlis ise Osmanlıların elinde kaldı."] }
          ]
        },
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [760, 560], k1: 1.12 },
          where: ["XVI Corps headquarters · August 1916", "16. Kolordu karargâhı · Ağustos 1916"],
          o: { kind: "tent" },
          cast: [
            { id: "kemalPasa", k: "pasha", x: 640, act: "read", paper: true },
            { id: "officerTr", k: "officer", side: "tr", x: 1000, face: -1, act: "salute", sword: false }
          ],
          beats: [
            { who: "nar", say: ["For Mustafa Kemal, Muş and Bitlis added to the reputation won at Anafartalar. In 1917 he would command the whole Second Army for a time.",
              "Muş ve Bitlis, Mustafa Kemal'in Anafartalar'da kazandığı üne yenilerini ekledi. 1917'de bir süre bütün 2. Ordu'ya komuta edecekti."] },
            { who: "nar", say: ["The mountains around Muş and Bitlis were left in ruins. Their people had lived through two years of war, flight, hunger and disease.",
              "Muş ve Bitlis çevresindeki dağlık bölge harabeye dönmüştü. Halkı iki yıldır savaşı, kaçışı, açlığı ve salgınları yaşıyordu."] }
          ]
        }
      ]
    },
    {
      title: ["Gorizia, Hindenburg and Ludendorff", "Gorizia, Hindenburg ve Ludendorff"],
      when: ["The Isonzo and Pless, August 1916", "Isonzo ve Pless, Ağustos 1916"],
      shots: [
        {
          set: "mountain", mood: "day", cam: { m: "panR", hand: 0.7 },
          where: ["Monte Sabotino and Gorizia · 6–9 August 1916", "Sabotino Dağı ve Gorizia · 6–9 Ağustos 1916"],
          o: { snow: false },
          cast: [
            { id: "gI", k: "gun", x: 220, y: 792, s: 1, elev: 0.3, rate: 2600 },
            { id: "i1", k: "soldier", side: "it", x: 380, act: "charge", move: [380, 1150, 0.08, 0.55] },
            { id: "i2", k: "soldier", side: "it", x: 240, act: "charge", move: [240, 1010, 0.12, 0.59] },
            { id: "i3", k: "soldier", side: "it", x: 100, act: "charge", move: [100, 870, 0.16, 0.63], depth: 0.92 }
          ],
          beats: [
            { who: "nar", say: ["On the Isonzo, the Italian army opened its sixth offensive on 6 August, after careful preparation. It stormed Monte Sabotino, which had defied it for more than a year.",
              "Isonzo'da İtalyan ordusu, dikkatli bir hazırlığın ardından 6 Ağustos'ta altıncı taarruzunu başlattı. Bir yılı aşkın süredir direnen Sabotino Dağı'nı hücumla aldı."],
              cue: "gI:fire +2 boom:1250:560:1:0.45 +4.5 boom:1400:590:0.8:0.45" },
            { who: "nar", say: ["On 8 August Italian troops entered Gorizia. It was Italy's greatest success so far, and on 28 August Italy declared war on Germany as well.",
              "8 Ağustos'ta İtalyan askerleri Gorizia'ya girdi. Bu, İtalya'nın o güne kadarki en büyük başarısıydı; 28 Ağustos'ta İtalya Almanya'ya da savaş ilan etti."] },
            { who: "nar", say: ["The victory cost tens of thousands of casualties on each side, and the mountains beyond Gorizia still held. The Isonzo battles went on.",
              "Zafer iki tarafa da on binlerce kayba mal oldu; Gorizia'nın ötesindeki dağlar ise hâlâ düşmanın elindeydi. Isonzo muharebeleri sürüp gitti."] },
            { who: "nar", say: ["The Italian commander, General Luigi Cadorna, ruled his army with harsh discipline. He would launch three more offensives on the Isonzo before the year was out.",
              "İtalyan başkomutanı General Luigi Cadorna ordusunu sert bir disiplinle yönetiyordu. Yıl bitmeden Isonzo'da üç taarruz daha başlatacaktı."] }
          ]
        },
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [760, 540], k1: 1.12 },
          where: ["Pless · the German Supreme Command, 29 August 1916", "Pless · Alman Başkomutanlığı, 29 Ağustos 1916"],
          o: { kind: "palace", portrait: "kaiser", windows: 2, chandeliers: [[800, 180, 0.9]] },
          cast: [
            { id: "wilhelm", k: "kaiser", x: 560 },
            { id: "hindenburg", k: "officer", side: "de", hat: "peak", mus: "walrus", x: 960, face: -1, medals: true, sword: false },
            { id: "ludendorff", k: "officer", side: "de", hat: "peak", mus: "brush", x: 1160, face: -1, sword: false }
          ],
          beats: [
            { who: "nar", say: ["In Germany, Falkenhayn's credit was gone: Verdun had not broken France, the Somme was wearing down the army, and now Romania had joined the enemy.",
              "Almanya'da Falkenhayn'ın itibarı tükenmişti: Verdun Fransa'yı kıramamış, Somme orduyu yıpratıyordu, şimdi de Romanya düşman safına geçmişti."] },
            { who: "nar", say: ["On 29 August the Kaiser dismissed him. Field Marshal Paul von Hindenburg became Chief of the General Staff, with Erich Ludendorff at his side as First Quartermaster-General.",
              "29 Ağustos'ta Kayzer onu görevden aldı. Mareşal Paul von Hindenburg Genelkurmay Başkanı oldu; Erich Ludendorff da 'Erster Generalquartiermeister' unvanıyla onun baş yardımcısı oldu."],
              cue: "wilhelm:shake +1.5 hindenburg:shake" },
            { who: "nar", say: ["The pair, the victors of Tannenberg, formed the 'Third Supreme Command'. Over the next two years they gathered more and more power over Germany's politics and economy.",
              "Tannenberg'in galibi olan bu ikili 'Üçüncü Başkomutanlık'ı oluşturdu. Sonraki iki yılda Almanya'nın siyaseti ve ekonomisi üzerinde giderek daha fazla güç topladılar."] },
            { who: "nar", say: ["Hindenburg was the reassuring national hero; Ludendorff, the more energetic of the two, did much of the work and became one of the most powerful men in Germany.",
              "Hindenburg güven veren bir milli kahramandı; ikisinin daha enerjik olanı Ludendorff ise işin büyük kısmını yürüttü ve Almanya'nın en güçlü adamlarından biri oldu."] },
            { who: "nar", say: ["Their 'Hindenburg Programme' called for doubling the output of munitions. Falkenhayn was sent to command an army against Romania, and later fought in Palestine.",
              "'Hindenburg Programı' cephane üretiminin iki katına çıkarılmasını öngörüyordu. Falkenhayn ise Romanya'ya karşı bir orduya komuta etmeye gönderildi; daha sonra Filistin'de savaşacaktı."] }
          ]
        },
        {
          set: "map", mood: "amber", cam: { m: "pull", k0: 1.12 },
          o: { view: [-5, 50, 27, 57], title: ["The Central Powers, autumn 1916", "İttifak devletleri, 1916 sonbaharı"], sub: ["Enemies on every side", "Her yanda düşman"],
            places: ["berlin", "vienna", "sofia", "istanbul"], stamp: ["September 1916", "Eylül 1916"],
            pins: [{ at: "verdun", side: "e", t: 0.08 }, { at: "gorizia", side: "e", t: 0.13 }, { at: "lutsk", side: "e", t: 0.18 }, { at: "bucharest", side: "e", t: 0.23 },
              { at: "salonika", side: "e", t: 0.28 }, { at: "erzincan", side: "e", t: 0.33 }, { at: "kut", side: "e", t: 0.38 }, { at: "suez", side: "e", t: 0.43 }, { at: "mecca", side: "g", t: 0.48 }] },
          beats: [
            { who: "nar", say: ["By the end of August 1916 the Central Powers faced enemies on every side: in France, Italy, Galicia, Romania, Macedonia, the Caucasus, Mesopotamia, Sinai and Arabia.",
              "Ağustos 1916 sonunda İttifak devletleri her yandan düşmanla çevriliydi: Fransa'da, İtalya'da, Galiçya'da, Romanya'da, Makedonya'da, Kafkasya'da, Mezopotamya'da, Sina'da ve Arabistan'da."] },
            { who: "nar", say: ["Yet they held the interior lines and the railways between them. Within weeks they would turn on Romania with troops drawn from several fronts, Ottoman soldiers among them.",
              "Yine de aradaki iç hatlar ve demiryolları onların elindeydi. Birkaç hafta içinde, aralarında Osmanlı askerlerinin de bulunduğu, farklı cephelerden toplanmış birliklerle Romanya'ya yükleneceklerdi."] }
          ]
        }
      ]
    }
  ]
});

/* ======================= SEPTEMBER 1916 ======================= */
GW.film("1916-09", {
  title: ["The First Tanks", "İlk Tanklar"],
  date: ["September 1916", "Eylül 1916"],
  mood: "dawn",
  poster: [0, 1, 0.4],
  topics: [
    {
      title: ["Flers–Courcelette", "Flers-Courcelette"],
      when: ["The Somme, 15 September 1916", "Somme, 15 Eylül 1916"],
      shots: [
        {
          set: "map", mood: "amber", cam: { m: "push", at: "flers", k1: 1.15 },
          o: { view: [2.3, 3.2, 49.86, 50.22], title: ["The Somme, September 1916", "Somme, Eylül 1916"], sub: ["The attack of 15 September", "15 Eylül taarruzu"],
            places: ["flers", "albert", "peronne"], stamp: ["15 September 1916", "15 Eylül 1916"],
            fronts: [{ pts: [[50.055, 2.7], [50.056, 2.745], [50.05, 2.765], [50.03, 2.8], [50.02, 2.835], [50.01, 2.85], [49.99, 2.9], [49.96, 2.89]], side: "c", at: [0.06, 0.26] }],
            pins: [{ at: [50.06, 2.75], side: "c", t: 0.4, label: ["Courcelette", "Courcelette"] }],
            arrows: [{ from: [50.045, 2.755], to: [50.068, 2.76], side: "e", at: [0.74, 0.9] }, { from: [50.035, 2.8], to: [50.052, 2.82], side: "e", at: [0.76, 0.92] }] },
          beats: [
            { who: "nar", say: ["Britain had built a secret weapon: an armoured vehicle on caterpillar tracks, able to crush barbed wire and cross trenches. To hide its purpose it was called a 'tank', as if it carried water.",
              "Britanya gizli bir silah yapmıştı: tel örgüleri ezip siperleri aşabilen, paletli, zırhlı bir araç. Amacını gizlemek için ona, su taşıyormuş gibi 'tank' adı verildi."] },
            { who: "nar", say: ["The idea had been backed early on by Winston Churchill at the Admiralty, which is why the first designs were called 'landships'.",
              "Fikri ilk başta Amirallik'teki Winston Churchill desteklemişti; bu yüzden ilk tasarımlara 'kara gemisi' deniyordu."] },
            { who: "nar", say: ["The first model, the Mark I, came as 'male' tanks with small naval guns and 'female' ones with machine guns. Each crew of eight worked amid heat, noise and fumes.",
              "İlk model Mark I, küçük deniz toplu 'erkek' ve makineli tüfekli 'dişi' tanklar olarak üretildi. Sekiz kişilik mürettebat sıcak, gürültü ve duman içinde çalışıyordu."] },
            { who: "nar", say: ["Haig wanted them for his next great attack. Some argued for waiting until there were hundreds; Haig decided to use the few he had.",
              "Haig onları bir sonraki büyük taarruzunda kullanmak istiyordu. Bazıları yüzlercesi hazır olana kadar beklenmesini savundu; Haig elindeki birkaç tankı kullanmaya karar verdi."] }
          ]
        },
        {
          set: "field", mood: "dawn", fx: "fog", cam: { m: "panR", hand: 0.6 },
          where: ["Between Flers and Courcelette · dawn, 15 September 1916", "Flers ile Courcelette arası · 15 Eylül 1916, şafak"],
          o: { bursts: 3, every: 2600, town: "village", wire: true },
          cast: [
            { id: "tank1", k: "tank", x: 140, y: 792, s: 1.1 },
            { id: "tank2", k: "tank", x: -260, y: 762, s: 0.8, depth: 0.9 },
            { id: "q1", k: "soldier", side: "uk", x: -320, act: "march", move: [-320, 900, 0.12, 0.9] },
            { id: "q2", k: "soldier", side: "uk", x: -460, act: "march", move: [-460, 760, 0.14, 0.92], depth: 0.94 },
            { id: "gGer", k: "soldier", side: "de", x: 1380, face: -1, act: "aim" }
          ],
          cue: "tank1:move:1400:0.022 tank2:move:1100:0.02",
          beats: [
            { who: "nar", say: ["On 15 September British, Canadian and New Zealand troops attacked between Flers and Courcelette. Of 49 tanks available, only about 32 reached the start line.",
              "15 Eylül'de İngiliz, Kanadalı ve Yeni Zelandalı birlikler Flers ile Courcelette arasında saldırıya geçti. Hazırdaki 49 tanktan yalnızca 32 kadarı başlangıç hattına ulaşabildi."] },
            { who: "nar", say: ["Many broke down or ditched in shell holes. But where they arrived, German soldiers were shocked, and some fled or surrendered.",
              "Pek çoğu arızalandı ya da mermi çukurlarına saplandı. Ama ulaştıkları yerlerde Alman askerleri şoka uğradı; bazıları kaçtı ya da teslim oldu."],
              cue: "+4 gGer:raise +7 gGer:turn gGer:run:1800" },
            { who: "newspaper", q: "att", src: "Widely printed in the British press in September 1916; whether it began as an airman's message is uncertain",
              say: ["A tank is walking up the High Street of Flers with the British Army cheering behind it.", "Bir tank Flers'in ana caddesinde yürüyor, İngiliz ordusu da arkasından tezahürat ediyor."] },
            { who: "nar", say: ["Flers was taken, the Canadians took Courcelette, and High Wood fell at last. The advance, about two kilometres, was the largest since July.",
              "Flers alındı, Kanadalılar Courcelette'i ele geçirdi ve High Wood nihayet düştü. Yaklaşık iki kilometrelik ilerleme, temmuzdan bu yana en büyüğüydü."] }
          ]
        },
        {
          set: "hall", mood: "night", cam: { m: "push", at: [700, 560], k1: 1.12 },
          where: ["London · 10 Downing Street, September 1916", "Londra · Downing Caddesi 10 Numara, Eylül 1916"],
          o: { kind: "office", city: "london", outside: "city", hour: 23 },
          cast: [{ id: "asquith", k: "civ", hat: "bare", x: 620, act: "read", paper: true }],
          beats: [
            { who: "nar", say: ["Among the dead that day was Lieutenant Raymond Asquith of the Grenadier Guards, eldest son of the Prime Minister, shot leading his men near Ginchy.",
              "O gün ölenler arasında Başbakan'ın büyük oğlu, Grenadier Muhafız Alayı'ndan Teğmen Raymond Asquith de vardı; Ginchy yakınında adamlarının önünde vuruldu."] },
            { who: "nar", say: ["Junior officers led from the front and died at a terrible rate. A whole generation of Britain's educated young men was being cut down.",
              "Genç subaylar birliklerinin önünde yürüyor ve korkunç bir oranda ölüyordu. Britanya'nın eğitimli genç erkeklerinden koca bir kuşak eriyip gidiyordu."] },
            { who: "nar", say: ["The tank had not won the battle. But the Germans studied the wrecks, and armies on both sides began to think about what armour could do.",
              "Tank muharebeyi kazandırmamıştı. Ama Almanlar enkazları inceledi; iki taraftaki ordular da zırhın neler yapabileceğini düşünmeye başladı."] }
          ]
        }
      ]
    },
    {
      title: ["Tutrakan and the Dobruja", "Tutrakan ve Dobruca"],
      when: ["The Danube and the Dobruja, September 1916", "Tuna ve Dobruca, Eylül 1916"],
      shots: [
        {
          set: "map", mood: "amber", cam: { m: "push", at: [44.3, 27.2], k1: 1.2 },
          o: { view: "romania", title: ["Romania, September 1916", "Romanya, Eylül 1916"], sub: ["The Central Powers strike back", "İttifak devletlerinin karşı saldırısı"],
            places: ["bucharest", "constanta", "tutrakan", "ploiesti"], stamp: ["6 September 1916", "6 Eylül 1916"],
            pins: [{ at: [44.12, 27.26], side: "c", t: 0.66, label: ["Silistra", "Silistre"] }],
            arrows: [{ from: [43.7, 26.5], to: "tutrakan", side: "c", at: [0.36, 0.56] }, { from: [43.75, 27.3], to: [44.1, 27.3], side: "c", at: [0.6, 0.72] },
              { from: [44.1, 27.6], to: [44.35, 28.3], side: "c", at: [0.76, 0.94], label: ["Mackensen", "Mackensen"] },
              { from: [46.3, 23.6], to: [45.8, 24.1], side: "c", at: [0.8, 0.96], label: ["Falkenhayn", "Falkenhayn"] }] },
          beats: [
            { who: "nar", say: ["While the Romanian army pushed slowly into Transylvania, the Central Powers struck from the south. Field Marshal August von Mackensen led a mixed army in Bulgaria.",
              "Rumen ordusu Transilvanya'da yavaşça ilerlerken İttifak devletleri güneyden vurdu. Bulgaristan'daki karma orduya Mareşal August von Mackensen komuta ediyordu."] },
            { who: "nar", say: ["Bulgarian and German troops attacked the Danube fortress of Tutrakan (Turtucaia). After a short, fierce fight it surrendered on 6 September.",
              "Bulgar ve Alman birlikleri Tuna kıyısındaki Tutrakan (Turtucaia) kalesine saldırdı. Kısa ama şiddetli bir çarpışmanın ardından kale 6 Eylül'de teslim oldu."] },
            { who: "nar", say: ["Some 25,000 Romanian soldiers were captured there. Silistra fell three days later, and Mackensen's forces pushed north into the Dobruja.",
              "Orada 25.000 kadar Rumen askeri esir alındı. Silistre üç gün sonra düştü ve Mackensen'in kuvvetleri kuzeye, Dobruca'ya doğru ilerledi."] }
          ]
        },
        {
          set: "field", mood: "dusk", cam: { m: "panR", hand: 0.8 },
          where: ["The Dobruja · September–October 1916", "Dobruca · Eylül–Ekim 1916"],
          o: { bursts: 2, every: 3000, trees: "poplar", wire: false, stumps: false },
          cast: [
            { id: "ob1", k: "soldier", side: "tr", x: 300, act: "charge", move: [300, 1150, 0.08, 0.6] },
            { id: "ob2", k: "soldier", side: "tr", x: 160, act: "charge", move: [160, 1010, 0.12, 0.64] },
            { id: "bg1", k: "soldier", side: "bg", x: 20, act: "charge", move: [20, 870, 0.16, 0.68], depth: 0.92 },
            { id: "officerTr", k: "officer", side: "tr", x: 440, act: "point", arg: 2, move: [440, 1000, 0.1, 0.6], sword: true }
          ],
          beats: [
            { who: "nar", say: ["Ottoman troops fought in the Dobruja too. The VI Corps, with two divisions and later a third, joined Mackensen's army from September.",
              "Osmanlı birlikleri de Dobruca'da savaştı. Önce iki, sonra üç tümenden oluşan 6. Kolordu eylülden itibaren Mackensen'in ordusuna katıldı."] },
            { who: "nar", say: ["The Dobruja had been Ottoman land until 1878, and many Turks and Tatars still lived there.",
              "Dobruca 1878'e kadar Osmanlı toprağıydı ve orada hâlâ çok sayıda Türk ve Tatar yaşıyordu."] },
            { who: "nar", say: ["They fought beside the Bulgarians, their enemies of 1913, against Romanian, Russian and Serbian volunteer troops, and took part in the advance on Constanța.",
              "1913'teki düşmanları Bulgarlarla omuz omuza; Rumen, Rus ve Sırp gönüllü birliklerine karşı savaştılar ve Köstence'ye yapılan ilerleyişe katıldılar."],
              cue: "+5 boom:1150:750:1:0.95" },
            { who: "nar", say: ["In all, the Ottoman Empire sent several divisions to Europe in 1916: to Galicia, the Dobruja and Macedonia.",
              "Osmanlı Devleti 1916'da Avrupa'ya toplam birkaç tümen gönderdi: Galiçya'ya, Dobruca'ya ve Makedonya'ya."] }
          ]
        },
        {
          set: "skyline", mood: "night", cam: { m: "push", k1: 1.1 },
          where: ["Bucharest · September 1916", "Bükreş · Eylül 1916"],
          o: { city: "town", lights: 3, zeppelin: true, fires: [[520, 700], [1100, 690]] },
          beats: [
            { who: "nar", say: ["Bucharest itself came under attack from the air. German aircraft and Zeppelins bombed the capital, killing civilians in its streets.",
              "Bükreş bile havadan saldırıya uğradı. Alman uçakları ve zeplinleri başkenti bombaladı; sokaklarda siviller öldü."],
              cue: "+4 boom:800:690:1:0.5 flash:0.3" },
            { who: "nar", say: ["The war that had begun with cheering crowds in August had turned against Romania within a month.",
              "Ağustosta tezahüratla başlayan savaş, bir ay içinde Romanya'nın aleyhine dönmüştü."] }
          ]
        },
        {
          set: "mountain", mood: "dawn", cam: { m: "panR", hand: 0.6 },
          where: ["Hermannstadt (Sibiu), Transylvania · late September 1916", "Hermannstadt (Sibiu), Transilvanya · Eylül 1916 sonu"],
          o: { snow: false },
          cast: [
            { id: "gm1", k: "soldier", side: "de", x: 300, act: "charge", move: [300, 1100, 0.08, 0.6] },
            { id: "gm2", k: "soldier", side: "de", x: 150, act: "charge", move: [150, 950, 0.12, 0.64], depth: 0.92 },
            { id: "rr1", k: "soldier", side: "rs", col: "#62675f", x: 1300, face: -1, act: "aim" }
          ],
          beats: [
            { who: "nar", say: ["In Transylvania, Falkenhayn's new Ninth Army struck back. At the end of September the Romanians were beaten at Hermannstadt, today's Sibiu.",
              "Transilvanya'da Falkenhayn'ın yeni kurulan 9. Ordusu karşı saldırıya geçti. Eylül sonunda Rumenler, bugünkü Sibiu olan Hermannstadt'ta yenildi."],
              cue: "+4 boom:1250:740:1:0.95 +4.3 rr1:fall" },
            { who: "nar", say: ["Falkenhayn's troops included the German Alpine Corps, brought from the Western Front, and they struck through the mountains behind the Romanian lines.",
              "Falkenhayn'ın birlikleri arasında Batı Cephesi'nden getirilen Alman Alp Kolordusu da vardı; dağların içinden geçerek Rumen hatlarının gerisine saldırdılar."] },
            { who: "nar", say: ["In early October Brașov was retaken. The Romanian armies fell back to the mountain passes, fighting to keep the enemy out of Romania itself.",
              "Ekim başında Braşov geri alındı. Rumen orduları, düşmanı Romanya'nın kendi topraklarından uzak tutmak için savaşarak dağ geçitlerine çekildi."] }
          ]
        }
      ]
    },
    {
      title: ["The Somme Mud", "Somme Çamuru"],
      when: ["The Somme, late September – October 1916", "Somme, Eylül sonu – Ekim 1916"],
      shots: [
        {
          set: "nml", mood: "dusk", cam: { m: "panR", hand: 0.8 },
          where: ["Thiepval ridge · 26–27 September 1916", "Thiepval sırtı · 26–27 Eylül 1916"],
          o: { bursts: 3, every: 2200 },
          cast: [
            { id: "tp1", k: "soldier", side: "uk", x: 200, y: 780, act: "charge", move: [200, 1000, 0.08, 0.5] },
            { id: "tp2", k: "soldier", side: "uk", x: 60, y: 784, act: "charge", move: [60, 860, 0.12, 0.54] }
          ],
          beats: [
            { who: "nar", say: ["On 25 September the British and French attacked again. Morval, Lesboeufs and Combles fell, and on 26–27 September Thiepval, a first-day objective, was at last taken.",
              "25 Eylül'de İngilizler ve Fransızlar yeniden saldırdı. Morval, Lesboeufs ve Combles düştü; 26–27 Eylül'de de 1 Temmuz'un hedeflerinden Thiepval nihayet alındı."] },
            { who: "nar", say: ["Then the autumn rains came. Shell holes filled with water, roads dissolved, and men drowned in the mud trying to bring up food and ammunition.",
              "Sonra sonbahar yağmurları başladı. Mermi çukurları suyla doldu, yollar eriyip gitti; yiyecek ve cephane taşımaya çalışan askerler çamurda boğuldu."] },
            { who: "nar", say: ["In October the British edged on toward Bapaume. Le Sars fell on 7 October, but Bapaume itself stayed out of reach.",
              "Ekimde İngilizler Bapaume'a doğru adım adım ilerledi. Le Sars 7 Ekim'de düştü, ama Bapaume'a ulaşılamadı."] }
          ]
        },
        {
          set: "trench", mood: "storm", fx: "rain", cam: { m: "push", at: [780, 640], k1: 1.1 },
          where: ["A British front-line trench · October 1916", "Bir İngiliz ön hat siperi · Ekim 1916"],
          o: { water: true, flares: 1 },
          cast: [
            { id: "soldierUk", k: "soldier", side: "uk", x: 600, act: "crouch" },
            { id: "m2", k: "soldier", side: "uk", x: 900, face: -1, act: "stand" },
            { id: "m3", k: "soldier", side: "uk", x: 1150, face: -1, act: "limp", move: [1300, 1000, 0.1, 0.5] }
          ],
          beats: [
            { who: "soldierUk", say: ["Pass it along: stretcher-bearers, left of the bay!", "Haber verin: sedyeciler, siperin sol tarafına!"] },
            { who: "nar", say: ["Men slept standing in flooded trenches, their feet swelling and rotting in the wet. 'Trench foot' put thousands out of action.",
              "Askerler su basmış siperlerde ayakta uyuyordu; ayakları ıslaklıktan şişip çürüyordu. 'Siper ayağı' binlerce askeri saf dışı bıraktı."] },
            { who: "nar", say: ["German soldiers suffered just as badly under British and French guns. They called the Somme a 'Materialschlacht', a battle of materiel, where men were ground down by steel.",
              "Alman askerleri de İngiliz ve Fransız toplarının altında aynı ölçüde acı çekti. Somme'a 'Materialschlacht', yani malzeme savaşı dediler; insanlar çeliğin altında eziliyordu."] }
          ]
        },
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [760, 560], k1: 1.12 },
          where: ["A German dugout on the Somme · autumn 1916", "Somme'da bir Alman sığınağı · 1916 sonbaharı"],
          o: { kind: "dugout", shells: 3 },
          cast: [
            { id: "soldierDe", k: "soldier", side: "de", x: 620, act: "sit", rifle: false },
            { id: "d2", k: "officer", side: "de", hat: "stahl", x: 980, face: -1, act: "read", paper: true, sword: false }
          ],
          beats: [
            { who: "nar", say: ["German companies sat out bombardments that lasted for days. Many units were relieved only after they had lost most of their men.",
              "Alman bölükleri günlerce süren bombardımanları sığınaklarda bekleyerek geçirdi. Birçok birlik ancak askerlerinin çoğunu yitirdikten sonra cepheden çekilebildi."], cue: "+3 shake:6" },
            { who: "nar", say: ["The Germans called the endless bombardment 'Trommelfeuer', drumfire, because the explosions ran together into one continuous roll of sound.",
              "Almanlar bitmek bilmeyen bombardımana 'Trommelfeuer', yani davul ateşi diyordu; çünkü patlamalar birbirine karışıp tek bir gürlemeye dönüşüyordu."], cue: "+2 shake:5 +5 shake:4" },
            { who: "nar", say: ["German commanders ordered every lost trench to be retaken. The Somme cost the German army dearly in experienced officers and sergeants.",
              "Alman komutanlar kaybedilen her siperin geri alınmasını emrediyordu. Somme, Alman ordusuna tecrübeli subaylarından ve astsubaylarından ağır bir bedel ödetti."] }
          ]
        },
        {
          set: "hall", mood: "amber", cam: "panR",
          where: ["A base hospital in France · autumn 1916", "Fransa'da bir üs hastanesi · 1916 sonbaharı"],
          o: { kind: "hospital" },
          cast: [
            { id: "nurse", k: "nurse", x: 700, act: "kneel" },
            { id: "docB", k: "officer", side: "uk", hat: "bare", x: 1050, face: -1, act: "read", paper: true, sword: false }
          ],
          beats: [
            { who: "nar", say: ["Behind the lines, casualty clearing stations and base hospitals were overwhelmed. Nurses and doctors worked day and night; trains and ships carried the wounded home.",
              "Cephe gerisindeki yaralı toplama merkezleri ve üs hastaneleri doldu taştı. Hemşireler ve doktorlar gece gündüz çalıştı; trenler ve gemiler yaralıları yurtlarına taşıdı."] },
            { who: "nar", say: ["Doctors saw more and more cases of 'shell shock', a breakdown of mind and nerves under endless bombardment. Some sufferers were treated with care; others were accused of cowardice.",
              "Doktorlar giderek daha çok 'mermi şoku' vakasıyla karşılaşıyordu: bitmeyen bombardıman altında zihnin ve sinirlerin çöküşü. Kimi hastalar özenle tedavi edildi, kimileri korkaklıkla suçlandı."] }
          ]
        }
      ]
    }
  ]
});

/* ======================= OCTOBER 1916 ======================= */
GW.film("1916-10", {
  title: ["Douaumont Retaken", "Douaumont Geri Alınıyor"],
  date: ["October 1916", "Ekim 1916"],
  mood: "dawn",
  poster: [0, 1, 0.5],
  topics: [
    {
      title: ["Douaumont Retaken", "Douaumont Geri Alınıyor"],
      when: ["Verdun, 24 October 1916", "Verdun, 24 Ekim 1916"],
      shots: [
        {
          set: "map", mood: "amber", cam: { m: "push", at: "douaumont", k1: 1.15 },
          o: { view: [5.1, 5.75, 49.08, 49.32], title: ["Verdun, October 1916", "Verdun, Ekim 1916"], sub: ["The French counter-offensive", "Fransız karşı taarruzu"],
            places: ["verdun", "douaumont"], stamp: ["24 October 1916", "24 Ekim 1916"],
            fronts: [{ pts: [[49.25, 5.34], [49.225, 5.38], [49.205, 5.42], [49.198, 5.45], [49.19, 5.475], [49.16, 5.51]], side: "c", at: [0.04, 0.22] }],
            pins: [{ at: [49.2, 5.47], side: "c", t: 0.3, label: ["Fort Vaux", "Vaux Kalesi"] }],
            arrows: [{ from: [49.185, 5.4], to: "douaumont", side: "e", at: [0.72, 0.9] }, { from: [49.175, 5.45], to: [49.2, 5.47], side: "e", at: [0.78, 0.94] }] },
          beats: [
            { who: "nar", say: ["By autumn Verdun had been a battlefield for eight months. Now the French, under General Nivelle and General Charles Mangin, prepared to take back what they had lost.",
              "Sonbahara gelindiğinde Verdun sekiz aydır bir savaş alanıydı. Şimdi General Nivelle ile General Charles Mangin komutasındaki Fransızlar kaybettiklerini geri almaya hazırlanıyordu."] },
            { who: "nar", say: ["They had learned from the Somme and from Verdun itself: careful rehearsal, massive artillery and limited objectives.",
              "Somme'dan ve Verdun'un kendisinden ders almışlardı: titiz provalar, yoğun topçu ateşi ve sınırlı hedefler."] },
            { who: "nar", say: ["Their guns were massed as never before. Two huge 400-millimetre railway guns were brought up to smash the German-held forts.",
              "Topları hiç olmadığı kadar yoğun biçimde toplanmıştı. Almanların elindeki kaleleri parçalamak için 400 milimetrelik iki dev demiryolu topu getirildi."] },
            { who: "nar", say: ["On 23 October their shells pierced the concrete of Fort Douaumont. Fires broke out inside, and much of the German garrison pulled out.",
              "23 Ekim'de mermiler Douaumont Kalesi'nin betonunu deldi. İçeride yangınlar çıktı ve Alman garnizonunun büyük kısmı kaleyi terk etti."] }
          ]
        },
        {
          set: "field", mood: "dawn", fx: "fog", cam: { m: "panR", hand: 1 },
          where: ["Before Fort Douaumont · morning of 24 October 1916", "Douaumont Kalesi önü · 24 Ekim 1916 sabahı"],
          o: { bursts: 0, wire: true, smoke: [[900, 640], [1300, 650]] },
          cast: [
            { id: "c1", k: "soldier", side: "fr", x: 260, act: "charge", move: [260, 1150, 0.06, 0.8] },
            { id: "c2", k: "soldier", side: "fr", x: 110, act: "charge", move: [110, 1000, 0.09, 0.83] },
            { id: "c3", k: "soldier", side: "fr", x: -40, act: "charge", move: [-40, 860, 0.12, 0.86], depth: 0.92 },
            { id: "mangin", k: "officer", side: "fr", x: 400, act: "point", arg: 2.1, move: [400, 700, 0.1, 0.5], sword: false }
          ],
          beats: [
            { who: "nar", say: ["On 24 October, in thick fog, the French infantry advanced behind a creeping barrage: a curtain of shells moving forward just ahead of them.",
              "24 Ekim'de yoğun siste Fransız piyadesi yürüyen bir baraj ateşinin, yani hemen önlerinden ilerleyen bir mermi perdesinin arkasından ilerledi."],
              cue: "+1 boom:750:760:1:0.95 +2.6 boom:950:755:1:0.95 +4.2 boom:1150:760:1:0.95 +5.8 boom:1350:750:1:0.95 +7.4 boom:1500:755:1:0.95" },
            { who: "nar", say: ["Colonial troops of the Moroccan Colonial Infantry Regiment, with Senegalese and Somali battalions, reached Douaumont and retook the fort that afternoon.",
              "Fas Sömürge Piyade Alayı'nın askerleri, Senegalli ve Somalili taburlarla birlikte Douaumont'a ulaştı ve o öğleden sonra kaleyi geri aldı."],
              cue: "+2 boom:1400:740:1:0.9 +5 boom:1500:750:0.8:0.9" },
            { who: "nar", say: ["In a single day the French recovered ground that had cost the Germans months to take. On 2 November the Germans abandoned Fort Vaux.",
              "Fransızlar tek bir günde, Almanların aylarca uğraşarak aldığı toprakları geri kazandı. 2 Kasım'da Almanlar Vaux Kalesi'ni boşalttı."] },
            { who: "nar", say: ["Thousands of German soldiers were taken prisoner that day, many of them dazed by the bombardment.",
              "O gün, çoğu bombardımandan sersemlemiş binlerce Alman askeri esir alındı."] }
          ]
        },
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [760, 560], k1: 1.12 },
          where: ["Inside Fort Douaumont · 24 October 1916", "Douaumont Kalesi'nin içi · 24 Ekim 1916"],
          o: { kind: "cellar", bulb: false, flicker: true },
          cast: [
            { id: "fd1", k: "soldier", side: "fr", x: 600, lamp: true, act: "walk", move: [400, 760, 0.05, 0.35] },
            { id: "fd2", k: "soldier", side: "fr", x: 1000, face: -1, act: "look" }
          ],
          beats: [
            { who: "nar", say: ["Inside, the fort was a wreck of concrete, smoke and bodies. In May an explosion in the fort had killed hundreds of German soldiers, who were walled up where they lay.",
              "Kalenin içi beton yığını, duman ve cesetlerle doluydu. Mayısta kalede meydana gelen bir patlama yüzlerce Alman askerini öldürmüş, bu askerler yattıkları yerde duvarla kapatılmıştı."] },
            { who: "nar", say: ["The success made Nivelle's name. He claimed to have found a method that could break any front, and Paris would soon give him the chance to prove it.",
              "Bu başarı Nivelle'in şöhretini yaptı. Nivelle her cepheyi yarabilecek bir yöntem bulduğunu öne sürdü; Paris kısa süre sonra ona bunu kanıtlama fırsatı verecekti."] },
            { who: "nar", say: ["Mangin's own soldiers judged him more harshly: for his readiness to spend lives, they called him 'the Butcher'.",
              "Mangin'i kendi askerleri daha sert yargılıyordu: can harcamaktan çekinmediği için ona 'Kasap' diyorlardı."] },
            { who: "nar", say: ["In France the recapture of Douaumont was celebrated as proof that Verdun had been worth its terrible price.",
              "Fransa'da Douaumont'un geri alınması, Verdun'un korkunç bedeline değdiğinin kanıtı olarak kutlandı."] }
          ]
        }
      ]
    },
    {
      title: ["Lawrence Meets Faisal", "Lawrence Faysal'la Tanışıyor"],
      when: ["The Hejaz, October 1916", "Hicaz, Ekim 1916"],
      shots: [
        {
          set: "map", mood: "amber", cam: { m: "push", at: [23.4, 39.2], k1: 1.15 },
          o: { view: [35.8, 42.6, 20.4, 26.6], title: ["The Hejaz, October 1916", "Hicaz, Ekim 1916"], sub: ["The revolt in the balance", "İsyan pamuk ipliğine bağlı"],
            places: ["medina", "mecca"], stamp: ["October 1916", "Ekim 1916"],
            pins: [{ at: "medina", side: "c", t: 0.12, label: ["Fahreddin Pasha", "Fahreddin Paşa"] }, { at: [21.49, 39.19], side: "g", t: 0.4, label: ["Jeddah", "Cidde"] },
              { at: [22.8, 39.03], side: "g", t: 0.66, label: ["Rabigh", "Rabığ"] }, { at: [24.09, 38.06], side: "g", t: 0.7, label: ["Yanbu", "Yanbu"] }],
            routes: [{ pts: [[21.49, 39.19], [22.8, 39.03], [23.4, 39.1], [23.9, 39.25]], side: "g", ship: false, at: [0.72, 0.95], label: ["Wadi Safra", "Vadi Safra"] }] },
          beats: [
            { who: "nar", say: ["By autumn the Arab Revolt was in trouble. Medina still held, and an Ottoman force from Medina threatened to march on Mecca itself.",
              "Sonbahara gelindiğinde Arap İsyanı zor durumdaydı. Medine hâlâ dayanıyordu ve Medine'den çıkacak bir Osmanlı kuvveti Mekke'ye yürümekle tehdit ediyordu."] },
            { who: "nar", say: ["Ottoman columns from Medina had pushed the tribesmen back toward the coast, and in Cairo and London the British argued over sending a brigade to Rabigh.",
              "Medine'den çıkan Osmanlı kolları aşiretleri kıyıya doğru geri itmişti; Kahire'de ve Londra'da İngilizler Rabığ'a bir tugay gönderip göndermemeyi tartışıyordu."] },
            { who: "nar", say: ["In October a young British intelligence officer from Cairo, Captain T. E. Lawrence, came to Jeddah with the diplomat Ronald Storrs.",
              "Ekimde Kahire'den genç bir İngiliz istihbarat subayı, Yüzbaşı T. E. Lawrence, diplomat Ronald Storrs'la birlikte Cidde'ye geldi."] },
            { who: "nar", say: ["Lawrence met Hussein's sons Abdullah and Ali, then rode inland by camel to find the third, Faisal, at his camp in Wadi Safra.",
              "Lawrence, Hüseyin'in oğulları Abdullah ve Ali ile görüştü; ardından üçüncüsü Faysal'ı bulmak için deveyle iç kesimlere, Vadi Safra'daki karargâhına gitti."] }
          ]
        },
        {
          set: "desert", mood: "desert", cam: { m: "track", id: "camL", k: 1.05 },
          where: ["Toward Wadi Safra · October 1916", "Vadi Safra yolunda · Ekim 1916"],
          o: { palms: true },
          cast: [
            { id: "camL", k: "camel", x: 200, y: 792, s: 1.1, move: [200, 1300, 0.04, 0.96] },
            { id: "camG", k: "camel", x: 20, y: 780, s: 1.0, depth: 0.94, move: [20, 1120, 0.04, 0.96] }
          ],
          beats: [
            { who: "nar", say: ["The ride took him through the heat of the coastal plain and into the hills. At Hamra, among the palm groves of Wadi Safra, Faisal received him.",
              "Yolculuk onu sıcak kıyı ovasından geçirip tepelere çıkardı. Vadi Safra'nın hurmalıkları arasındaki Hamra'da Faysal onu kabul etti."] },
            { who: "nar", say: ["Faisal, Hussein's third son, was about thirty. Before the war he had sat in the Ottoman parliament in Istanbul as the deputy for Jeddah.",
              "Hüseyin'in üçüncü oğlu Faysal otuz yaşlarındaydı. Savaştan önce İstanbul'daki Osmanlı Meclis-i Mebusanı'nda Cidde mebusu olarak bulunmuştu."] }
          ]
        },
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [800, 560], k1: 1.12 },
          where: ["Hamra, Wadi Safra · Faisal's camp, 23 October 1916", "Hamra, Vadi Safra · Faysal'ın karargâhı, 23 Ekim 1916"],
          o: { kind: "tent" },
          cast: [
            { id: "faisal", k: "arab", x: 620, mus: "goatee", rifle: false },
            { id: "lawrence", k: "officer", side: "uk", hat: "bare", x: 980, face: -1, sword: false }
          ],
          beats: [
            { who: "nar", say: ["Lawrence later wrote that at first glance he felt Faisal was the leader he had come to Arabia to find.",
              "Lawrence daha sonra, Faysal'ı ilk gördüğü anda Arabistan'a aramaya geldiği önderin o olduğunu hissettiğini yazdı."] },
            { who: "faisal", q: "att", src: "Lawrence's own later account, Seven Pillars of Wisdom (1926), chapter 12",
              say: ["And do you like our place here in Wadi Safra?", "Burayı, Vadi Safra'daki yerimizi beğendiniz mi?"] },
            { who: "lawrence", q: "att", src: "Lawrence's own later account, Seven Pillars of Wisdom (1926), chapter 12",
              say: ["Well; but it is far from Damascus.", "Güzel; ama Şam'dan çok uzak."] },
            { who: "nar", say: ["Lawrence wrote his account years later and polished it for readers. But the meeting was real, and it began a partnership that shaped the revolt.",
              "Lawrence bu anlatıyı yıllar sonra yazdı ve okurlar için süsledi. Ama görüşme gerçekti ve isyanın gidişini belirleyecek bir ortaklığı başlattı."] }
          ]
        },
        {
          set: "desert", mood: "dusk", cam: "panR",
          where: ["The Hejaz · winter 1916–17", "Hicaz · 1916–17 kışı"],
          o: { column: true, n: 12 },
          cast: [
            { id: "rd1", k: "camel", x: -200, y: 792, s: 1.05 },
            { id: "rd2", k: "camel", x: -520, y: 776, s: 0.95, depth: 0.93 },
            { id: "arabFighter", k: "arab", x: 900, face: -1, act: "look", binoc: true }
          ],
          cue: "rd1:move:1900:0.05 +1.5 rd2:move:1900:0.05",
          beats: [
            { who: "nar", say: ["He advised against sending British troops into the Hejaz. The Arabs should fight their own war of raids against the railway, with British supplies and advisers.",
              "İngiliz askerlerinin Hicaz'a gönderilmesine karşı çıktı. Araplar, İngiliz malzemesi ve danışmanlarının desteğiyle, demiryoluna baskınlarla kendi savaşlarını vermeliydi."] },
            { who: "nar", say: ["In December he returned as liaison officer to Faisal. Fahreddin Pasha's garrison, meanwhile, held Medina, and would hold it until January 1919.",
              "Aralıkta Faysal'ın yanına irtibat subayı olarak döndü. Fahreddin Paşa'nın garnizonu ise Medine'yi tutuyordu; Ocak 1919'a kadar da tutacaktı."] }
          ]
        }
      ]
    },
    {
      title: ["A War of Exhaustion", "Bir Yıpratma Savaşı"],
      when: ["The Somme, Romania and the home fronts, October 1916", "Somme, Romanya ve iç cepheler, Ekim 1916"],
      shots: [
        {
          set: "nml", mood: "storm", fx: "rain", cam: { m: "panR", hand: 0.6 },
          where: ["The Ancre heights · October 1916", "Ancre tepeleri · Ekim 1916"],
          o: { bursts: 2, every: 3000 },
          cast: [
            { id: "cn1", k: "soldier", side: "uk", x: 380, y: 782, act: "limp", move: [380, 900, 0.1, 0.9] },
            { id: "cn2", k: "soldier", side: "uk", x: 220, y: 786, act: "carry", move: [220, 740, 0.12, 0.92] }
          ],
          beats: [
            { who: "nar", say: ["On the Somme, October brought more rain. The Canadians fought for Regina Trench, and the British for the heights above the River Ancre.",
              "Somme'da ekim daha çok yağmur getirdi. Kanadalılar Regina Siperi için, İngilizler de Ancre Nehri'ne bakan tepeler için savaştı."] },
            { who: "nar", say: ["Attacks were made again and again for a few hundred metres of mud. Guns sank to their axles, and it could take hours to carry one wounded man back.",
              "Birkaç yüz metrelik çamur için tekrar tekrar saldırıldı. Toplar dingillerine kadar çamura gömüldü; tek bir yaralıyı geri taşımak saatler sürebiliyordu."] }
          ]
        },
        {
          set: "map", mood: "amber", cam: { m: "push", at: "constanta", k1: 1.15 },
          o: { view: "balkans", title: ["The Balkans, October–November 1916", "Balkanlar, Ekim–Kasım 1916"], sub: ["Romania falls back; Monastir is threatened", "Romanya geriliyor, Manastır tehlikede"],
            places: ["bucharest", "constanta", "monastir", "salonika", "sofia"], stamp: ["22 October 1916", "22 Ekim 1916"],
            pins: [{ at: "constanta", side: "c", t: 0.2, label: ["22 October", "22 Ekim"] }, { at: [44.34, 28.03], side: "c", t: 0.35 },
              { at: "monastir", side: "e", t: 0.75, label: ["Falls 19 Nov.", "19 Kasım'da düşer"] }],
            fronts: [{ key: "macedonia", side: "c", at: [0.6, 0.8] }] },
          beats: [
            { who: "nar", say: ["In Romania, Mackensen took the port of Constanța on 22 October, and soon after the great railway bridge over the Danube at Cernavodă.",
              "Romanya'da Mackensen 22 Ekim'de Köstence limanını, kısa süre sonra da Tuna üzerindeki büyük Çernavoda demiryolu köprüsünü aldı."] },
            { who: "nar", say: ["In Macedonia, Serbian, French and Russian troops pushed north from Salonika toward Monastir, which would fall on 19 November.",
              "Makedonya'da Sırp, Fransız ve Rus birlikleri Selanik'ten kuzeye, 19 Kasım'da düşecek olan Manastır'a doğru ilerledi."] },
            { who: "nar", say: ["Everywhere the war had become a contest of endurance: of men and shells, but also of food, money and nerves.",
              "Savaş her yerde bir dayanıklılık yarışına dönüşmüştü: insanların ve mermilerin olduğu kadar yiyeceğin, paranın ve sinirlerin de."] }
          ]
        },
        {
          set: "street", mood: "dusk", cam: "panR",
          where: ["Berlin · a food queue, autumn 1916", "Berlin · bir yiyecek kuyruğu, 1916 sonbaharı"],
          o: { vista: "gate", lit: 0.2 },
          cast: [
            { id: "q1", k: "woman", x: 520, act: "stand" }, { id: "q2", k: "woman", hat: "bun", x: 700, act: "stand" },
            { id: "q3", k: "child", x: 820 }, { id: "q4", k: "civ", hat: "bowler", mus: "walrus", x: 980, cane: true },
            { id: "q5", k: "woman", x: 1140 }
          ],
          beats: [
            { who: "nar", say: ["In Germany and Austria, the British blockade and a poor potato harvest brought hunger. The coming winter would be remembered as the 'turnip winter'.",
              "Almanya ve Avusturya'da İngiliz ablukası ve kötü geçen patates hasadı açlık getirdi. Gelen kış 'şalgam kışı' olarak hatırlanacaktı."] },
            { who: "nar", say: ["Bread, meat and fat were rationed, and people queued for hours outside the shops. Many Germans began to blame their own government.",
              "Ekmek, et ve yağ karneyle dağıtılıyor, insanlar dükkânların önünde saatlerce kuyrukta bekliyordu. Pek çok Alman kendi hükümetini suçlamaya başladı."] },
            { who: "nar", say: ["In Vienna, too, bread and coal ran short, and anger grew in the queues.",
              "Viyana'da da ekmek ve kömür kıtlaştı; kuyruklarda öfke büyüdü."] }
          ]
        },
        {
          set: "street", mood: "dusk", cam: "panL",
          where: ["Constantinople · a bread queue, autumn 1916", "İstanbul · bir ekmek kuyruğu, 1916 sonbaharı"],
          o: { vista: "minaret", lit: 0.15 },
          cast: [
            { id: "iq1", k: "woman", hat: "keffiyeh", col: "#2c2a2a", x: 560, act: "stand" }, { id: "iq2", k: "child", x: 680 },
            { id: "iq3", k: "civ", hat: "fez", mus: "beard", x: 860, cane: true }, { id: "iq4", k: "woman", hat: "keffiyeh", col: "#3a3230", x: 1040 }
          ],
          beats: [
            { who: "nar", say: ["In Istanbul prices had risen several times over since 1914. Bread was rationed, and war profiteers grew rich while soldiers' families went hungry.",
              "İstanbul'da fiyatlar 1914'ten bu yana birkaç kat artmıştı. Ekmek karneye bağlanmıştı; asker aileleri aç kalırken harp zenginleri servet yapıyordu."] },
            { who: "nar", say: ["The government had begun printing paper money in 1915. It lost value fast, and people hoarded gold and silver coins.",
              "Hükümet 1915'te kâğıt para basmaya başlamıştı. Bu para hızla değer yitirdi; halk altın ve gümüş paraları saklamaya başladı."] },
            { who: "nar", say: ["Across the empire, the call-up of farmers, requisitions and locusts cut the harvest. Hunger spread from Syria to the villages of Anatolia.",
              "İmparatorluğun her yanında çiftçilerin askere alınması, el koymalar ve çekirge istilası hasadı düşürdü. Açlık Suriye'den Anadolu köylerine kadar yayıldı."] },
            { who: "nar", say: ["In Britain and France, women took over millions of jobs in factories, offices and on the land. In Russia, queues and strikes were growing.",
              "Britanya ve Fransa'da kadınlar fabrikalarda, bürolarda ve tarlalarda milyonlarca işi üstlendi. Rusya'da ise kuyruklar ve grevler çoğalıyordu."] }
          ]
        }
      ]
    }
  ]
});

/* ======================= NOVEMBER 1916 ======================= */
GW.film("1916-11", {
  title: ["An Emperor Dies", "Bir İmparator Ölüyor"],
  date: ["November 1916", "Kasım 1916"],
  mood: "night",
  poster: [0, 2, 0.5],
  topics: [
    {
      title: ["The Death of Franz Joseph", "Franz Joseph'in Ölümü"],
      when: ["Vienna, 21–30 November 1916", "Viyana, 21–30 Kasım 1916"],
      shots: [
        {
          set: "skyline", mood: "night", fx: "snow", cam: { m: "push", k1: 1.1 },
          where: ["Vienna · November 1916", "Viyana · Kasım 1916"],
          o: { city: "vienna", lights: 0 },
          beats: [
            { who: "nar", say: ["Emperor Franz Joseph had reigned since 1848, for 68 years. Most of his subjects had never known another ruler.",
              "İmparator Franz Joseph 1848'den beri, yani 68 yıldır tahttaydı. Tebaasının çoğu başka bir hükümdar görmemişti."] },
            { who: "nar", say: ["He had ruled through revolutions and lost wars, and through the Compromise of 1867 that created the Dual Monarchy of Austria-Hungary.",
              "Devrimler ve kaybedilen savaşlar boyunca hüküm sürmüş, Avusturya-Macaristan ikili monarşisini doğuran 1867 Uzlaşması'nı da yaşamıştı."] },
            { who: "nar", say: ["He had outlived his brother, shot in Mexico, his son, dead at Mayerling, his wife, stabbed in Geneva, and his heir, killed at Sarajevo.",
              "Meksika'da kurşuna dizilen kardeşinden, Mayerling'de ölen oğlundan, Cenevre'de bıçaklanan eşinden ve Saraybosna'da öldürülen veliahdından daha uzun yaşamıştı."] }
          ]
        },
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [780, 560], k1: 1.15 },
          where: ["Schönbrunn Palace · 21 November 1916", "Schönbrunn Sarayı · 21 Kasım 1916"],
          o: { kind: "office", city: "vienna", outside: "trees", hour: 20, props: [{ k: "chair", x: 670 }] },
          cast: [
            { id: "fj", k: "emperor", x: 710, act: "sign" },
            { id: "valet", k: "clerk", x: 1190, face: -1, act: "attention" }
          ],
          beats: [
            { who: "nar", say: ["In November 1916 the 86-year-old emperor fell ill with pneumonia at Schönbrunn Palace. He kept working at his papers almost to the end.",
              "Kasım 1916'da 86 yaşındaki imparator Schönbrunn Sarayı'nda zatürreye yakalandı. Neredeyse son ana kadar evrakıyla çalışmayı sürdürdü."] },
            { who: "nar", say: ["He died on the evening of 21 November. In the trenches, soldiers of a dozen nations heard that the old emperor was gone.",
              "21 Kasım akşamı öldü. Siperlerde, bir düzine milletten askerler yaşlı imparatorun artık olmadığını duydu."], cue: "valet:bow" }
          ]
        },
        {
          set: "street", mood: "storm", cam: { m: "push", k1: 1.08 },
          where: ["Vienna · the funeral, 30 November 1916", "Viyana · cenaze töreni, 30 Kasım 1916"],
          o: { vista: "spire", lit: 0 },
          cast: [
            { id: "hearse", k: "cart", x: -300, y: 800, s: 1.05 },
            { id: "gd1", k: "soldier", side: "at", x: -80, act: "march", move: [-80, 700, 0.05, 0.9] },
            { id: "gd2", k: "soldier", side: "at", x: -520, act: "march", move: [-520, 260, 0.05, 0.9] },
            { id: "mw1", k: "woman", col: "#1d1a19", x: 1250, face: -1 }, { id: "mm1", k: "civ", hat: "top", x: 1400, face: -1 }
          ],
          cue: "hearse:move:1000:0.02",
          beats: [
            { who: "nar", say: ["On 30 November his coffin was carried through Vienna to the Capuchin Crypt, where the Habsburgs are buried. Kings and princes walked behind it.",
              "30 Kasım'da tabutu Viyana sokaklarından geçirilerek Habsburgların gömüldüğü Kapuçin Mahzeni'ne götürüldü. Arkasından krallar ve prensler yürüdü."] },
            { who: "nar", say: ["Behind the coffin walked the new emperor and his wife with their four-year-old son Otto, who would be the last crown prince of Austria-Hungary.",
              "Tabutun arkasında yeni imparator ve eşi, dört yaşındaki oğulları Otto ile birlikte yürüdü; Otto, Avusturya-Macaristan'ın son veliahdı olacaktı."] },
            { who: "nar", say: ["Many felt the old empire had been buried with him. His long reign had held a dozen peoples together; now the war was pulling them apart.",
              "Pek çok kişi eski imparatorluğun da onunla birlikte gömüldüğünü hissetti. Uzun saltanatı bir düzine halkı bir arada tutmuştu; şimdi savaş onları birbirinden koparıyordu."] }
          ]
        },
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [760, 540], k1: 1.1 },
          where: ["Vienna · the Hofburg, December 1916", "Viyana · Hofburg Sarayı, Aralık 1916"],
          o: { kind: "palace", portrait: true, throne: true, windows: 2, chandeliers: [[800, 170, 0.9]] },
          cast: [
            { id: "karl", k: "emperor", mus: "brush", x: 640 },
            { id: "zita", k: "woman", col: "#2a2522", x: 860, face: -1 }
          ],
          beats: [
            { who: "nar", say: ["His heir was Karl, the grandson of his brother, twenty-nine years old. On 30 December Karl and his wife Zita were crowned King and Queen of Hungary in Budapest.",
              "Varisi, kardeşinin torunu olan yirmi dokuz yaşındaki Karl'dı. 30 Aralık'ta Karl ve eşi Zita, Budapeşte'de Macaristan kralı ve kraliçesi olarak taç giydi."] },
            { who: "nar", say: ["Karl wanted peace. Within months he would secretly sound out France through Zita's brother, Prince Sixtus of Bourbon-Parma.",
              "Karl barış istiyordu. Birkaç ay içinde Zita'nın kardeşi Bourbon-Parma Prensi Sixtus aracılığıyla Fransa'nın nabzını gizlice yoklayacaktı."] },
            { who: "nar", say: ["But Austria-Hungary was now the weaker partner, held in the war by German troops and German officers.",
              "Ama Avusturya-Macaristan artık zayıf ortaktı; savaşta Alman askerleri ve Alman subaylarının desteğiyle ayakta duruyordu."] }
          ]
        }
      ]
    },
    {
      title: ["The Somme Ends", "Somme Muharebesi Sona Eriyor"],
      when: ["The Somme, 13–18 November 1916", "Somme, 13–18 Kasım 1916"],
      shots: [
        {
          set: "nml", mood: "dawn", fx: "fog", cam: { m: "panR", hand: 0.8 },
          where: ["Beaumont-Hamel · 13 November 1916", "Beaumont-Hamel · 13 Kasım 1916"],
          o: { bursts: 2, every: 2800 },
          cast: [
            { id: "hl1", k: "soldier", side: "uk", x: 200, y: 780, act: "charge", move: [200, 1100, 0.08, 0.6] },
            { id: "hl2", k: "soldier", side: "uk", x: 60, y: 784, act: "charge", move: [60, 960, 0.12, 0.64] },
            { id: "hl3", k: "soldier", side: "uk", x: -80, y: 778, act: "charge", move: [-80, 820, 0.16, 0.68], depth: 0.94 }
          ],
          beats: [
            { who: "nar", say: ["Haig made one last effort. On 13 November, in fog, Scottish troops of the 51st Highland Division took Beaumont-Hamel, an objective for 1 July.",
              "Haig son bir deneme yaptı. 13 Kasım'da sisin içinde 51. İskoç Dağlı Tümeni'nin askerleri, 1 Temmuz'un hedeflerinden Beaumont-Hamel'i aldı."] },
            { who: "nar", say: ["Nearby, the Royal Naval Division took Beaucourt. Then came sleet and snow, and on 18 November the offensive was stopped. The battle had lasted 141 days.",
              "Yakınında Kraliyet Deniz Tümeni Beaucourt'u aldı. Ardından sulu kar ve kar başladı; 18 Kasım'da taarruz durduruldu. Muharebe 141 gün sürmüştü."] },
            { who: "nar", say: ["Snow fell on a battlefield where many of the dead of July still lay unburied in no man's land.",
              "Kar, temmuzda ölenlerin çoğunun hâlâ gömülmeden yattığı bir savaş alanına yağıyordu."] }
          ]
        },
        {
          set: "map", mood: "amber", cam: { m: "push", at: [50.02, 2.8], k1: 1.1 },
          o: { view: [2.3, 3.3, 49.75, 50.25], title: ["The Somme, 18 November 1916", "Somme, 18 Kasım 1916"], sub: ["141 days", "141 gün"],
            places: ["albert", "beaumonthamel", "flers", "peronne"], stamp: ["18 November 1916", "18 Kasım 1916"],
            fronts: [{ key: "wf1914", side: "c", at: [0.03, 0.18], w: 0.8 },
              { pts: [[50.14, 2.65], [50.1, 2.66], [50.09, 2.675], [50.08, 2.7], [50.07, 2.75], [50.07, 2.78], [50.06, 2.84], [50.04, 2.86], [50.03, 2.92], [49.99, 2.92], [49.96, 2.89], [49.93, 2.91], [49.9, 2.87], [49.86, 2.82], [49.82, 2.8]], side: "c", w: 1.3, at: [0.28, 0.55], label: ["18 Nov.", "18 Kasım"] }],
            pins: [{ at: [50.1, 2.85], side: "c", t: 0.62, label: ["Bapaume", "Bapaume"] }] },
          beats: [
            { who: "nar", say: ["At its deepest the Allied advance was about ten kilometres. Bapaume, an objective for the first days, was still in German hands.",
              "Müttefiklerin ilerleyişi en derin noktada yaklaşık on kilometreydi. İlk günlerin hedeflerinden Bapaume hâlâ Almanların elindeydi."] },
            { who: "nar", say: ["The cost is still debated. British losses were around 420,000, French around 200,000, and German estimates run from about 430,000 to 600,000.",
              "Bedeli hâlâ tartışılıyor. İngiliz kayıpları 420.000, Fransız kayıpları 200.000 civarındaydı; Alman kayıplarına dair tahminler ise yaklaşık 430.000 ile 600.000 arasında."] },
            { who: "nar", say: ["The dead came from Britain and Ireland, Canada, Newfoundland, Australia, New Zealand, South Africa and India, from France and its colonies, and from every German state.",
              "Ölenler Britanya ve İrlanda'dan, Kanada, Newfoundland, Avustralya, Yeni Zelanda, Güney Afrika ve Hindistan'dan, Fransa ve sömürgelerinden ve bütün Alman devletlerinden geliyordu."] }
          ]
        },
        {
          set: "field", mood: "snow", fx: "snow", cam: { m: "pull", k0: 1.12 },
          where: ["The Somme battlefield · winter 1916", "Somme savaş alanı · 1916 kışı"],
          o: { bursts: 0, wire: true },
          cast: [
            { id: "bp1", k: "soldier", side: "uk", x: 700, act: "kneel", rifle: false },
            { id: "bp2", k: "soldier", side: "uk", x: 900, face: -1, act: "stand", rifle: false, pack: false }
          ],
          beats: [
            { who: "nar", say: ["Many historians argue that the British army that came out of the Somme was more skilled and better armed than the one that went in. It had learned at a terrible price.",
              "Pek çok tarihçiye göre Somme'dan çıkan İngiliz ordusu, oraya giren ordudan daha becerikli ve daha iyi silahlanmıştı. Ama bunu korkunç bir bedelle öğrenmişti."] },
            { who: "nar", say: ["Germany had been badly hurt too. Its commanders began building a stronger line far behind the front, and turned their hopes toward the U-boat.",
              "Almanya da ağır yara almıştı. Komutanları cephenin çok gerisinde daha güçlü bir hat kurmaya başladı ve umutlarını denizaltılara bağladı."] },
            { who: "nar", say: ["The new line, the 'Siegfriedstellung', would become known to the Allies as the Hindenburg Line.",
              "'Siegfriedstellung' adlı bu yeni hat, Müttefiklerce 'Hindenburg Hattı' olarak anılacaktı."] }
          ]
        },
        {
          set: "street", mood: "night", cam: { m: "push", k1: 1.08 },
          where: ["London · autumn 1916", "Londra · 1916 sonbaharı"],
          o: { vista: "clock", lit: 0.45 },
          cast: [
            { id: "lc1", k: "civ", hat: "bowler", x: 520, act: "walk", move: [520, 820, 0.05, 0.9] },
            { id: "lw1", k: "woman", x: 660, act: "walk", move: [660, 960, 0.05, 0.9] },
            { id: "lch", k: "child", x: 740, act: "walk", move: [740, 1040, 0.05, 0.9] },
            { id: "lc2", k: "worker", x: 1250, face: -1, act: "read", paper: true }
          ],
          beats: [
            { who: "nar", say: ["At home, the official film 'The Battle of the Somme', with Geoffrey Malins's footage, had been seen by millions. Civilians watched their soldiers in battle, and among the dead.",
              "Yurtta ise Geoffrey Malins'in görüntülerini içeren resmî 'Somme Muharebesi' filmi milyonlarca kişi tarafından izlenmişti. Siviller askerlerini savaşın ve ölülerin arasında görüyordu."] },
            { who: "nar", say: ["Some of its most famous scenes, such as men going 'over the top', had in fact been staged behind the lines.",
              "Filmin en ünlü sahnelerinden bazıları, örneğin askerlerin siperden çıkıp hücuma kalktığı an, aslında cephe gerisinde canlandırılmıştı."] }
          ]
        }
      ]
    },
    {
      title: ["He Kept Us Out of War", "Bizi Savaştan Uzak Tuttu"],
      when: ["The United States, November 1916", "ABD, Kasım 1916"],
      shots: [
        {
          set: "skyline", mood: "night", cam: { m: "push", k1: 1.1 },
          where: ["Washington · autumn 1916", "Washington · 1916 sonbaharı"],
          o: { city: "washington", lights: 2 },
          beats: [
            { who: "nar", say: ["In the United States, President Woodrow Wilson, a Democrat, sought a second term against the Republican Charles Evans Hughes, a former Supreme Court justice.",
              "ABD'de Demokrat Başkan Woodrow Wilson, eski Yüksek Mahkeme yargıcı Cumhuriyetçi Charles Evans Hughes'a karşı ikinci dönem için yarışıyordu."] },
            { who: "poster", q: "doc", src: "Democratic Party campaign slogan, 1916 (used on posters and in speeches)",
              say: ["He kept us out of war.", "Bizi savaştan uzak tuttu."] },
            { who: "nar", say: ["Americans remembered the Lusitania, but most did not want to fight. In May, after the Channel steamer Sussex was torpedoed, Germany had promised to stop sinking merchant ships without warning.",
              "Amerikalılar Lusitania'yı unutmamıştı, ama çoğu savaşmak istemiyordu. Mayısta Manş'taki Sussex vapuru torpillenince Almanya, ticaret gemilerini uyarmadan batırmayacağına söz vermişti."] },
            { who: "nar", say: ["Yet America was already the Allies' great supplier of food, steel and munitions, and its banks had lent them huge sums.",
              "Yine de Amerika şimdiden İtilaf devletlerinin büyük yiyecek, çelik ve cephane tedarikçisiydi; bankaları da onlara büyük krediler açmıştı."] },
            { who: "nar", say: ["In 1916 Congress also voted to enlarge the army and to build a much bigger navy, a policy known as 'preparedness'.",
              "1916'da Kongre ayrıca orduyu büyütmeye ve çok daha büyük bir donanma kurmaya karar verdi; bu politikaya 'hazırlıklı olma' deniyordu."] }
          ]
        },
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [700, 560], k1: 1.12 },
          where: ["A newspaper office · election night, 7 November 1916", "Bir gazete bürosu · 7 Kasım 1916 seçim gecesi"],
          o: { kind: "office", city: "washington", outside: "city", hour: 23, desk: false, props: [{ k: "typewriter", x: 560 }, { k: "telegraph", x: 1150 }] },
          cast: [
            { id: "clerk", k: "clerk", x: 520, act: "type" },
            { id: "ed1", k: "civ", hat: "bare", glasses: true, x: 900, face: -1, act: "read", paper: true }
          ],
          beats: [
            { who: "nar", say: ["Election night, 7 November, was so close that some newspapers declared Hughes the winner, and Hughes, it is said, went to bed believing he had won.",
              "7 Kasım seçim gecesi o kadar çekişmeliydi ki bazı gazeteler Hughes'u kazanan ilan etti; anlatıldığına göre Hughes da kazandığını düşünerek yattı."] },
            { who: "nar", say: ["The result turned on California, which Wilson carried by fewer than 4,000 votes. He won by 277 electoral votes to 254.",
              "Sonucu Kaliforniya belirledi; Wilson orayı 4.000'den az oy farkıyla kazandı. Seçiciler kurulunda 254'e karşı 277 oy aldı."] },
            { who: "nar", say: ["It took days to count the Californian votes. Wilson won most of the South and the West; Hughes took most of the industrial North-East.",
              "Kaliforniya'daki oyların sayımı günler sürdü. Wilson Güney'in ve Batı'nın çoğunu, Hughes ise sanayileşmiş Kuzeydoğu'nun çoğunu kazandı."] },
            { who: "nar", say: ["That same year American troops under General John J. Pershing had crossed into Mexico, chasing the revolutionary leader Pancho Villa.",
              "Aynı yıl General John J. Pershing komutasındaki Amerikan birlikleri, devrimci lider Pancho Villa'nın peşinde Meksika'ya girmişti."] }
          ]
        },
        {
          set: "sea", mood: "storm", cam: "panL",
          where: ["The Atlantic · winter 1916", "Atlas Okyanusu · 1916 kışı"],
          o: { horizon: 620, clouds: 9 },
          cast: [
            { id: "ub", k: "ship", ship: "sub", x: 720, y: 735, s: 0.9 },
            { id: "mer", k: "ship", ship: "steamer", x: 1300, y: 665, s: 0.5, face: -1 }
          ],
          cue: "mer:move:900:0.01",
          beats: [
            { who: "nar", say: ["Wilson hoped to end the war by mediation, as a neutral arbiter. In December he would ask both sides to state their terms.",
              "Wilson savaşı tarafsız bir hakem olarak arabuluculukla bitirmeyi umuyordu. Aralıkta iki taraftan da barış şartlarını açıklamalarını isteyecekti."] },
            { who: "nar", say: ["But in Germany the admirals were pressing for unrestricted U-boat warfare. The slogan's promise would not last: five months later, America would be at war.",
              "Ama Almanya'da amiraller sınırsız denizaltı savaşı için baskı yapıyordu. Sloganın vaadi uzun sürmeyecekti: beş ay sonra Amerika savaşa girecekti."], cue: "+6 ub:dive" },
            { who: "nar", say: ["Germany's leaders came to believe that the U-boats could starve Britain into surrender before American troops arrived in strength.",
              "Alman liderler, Amerikan askerleri büyük sayıda gelmeden önce denizaltıların Britanya'yı açlıkla teslime zorlayabileceğine inanmaya başladı."] }
          ]
        }
      ]
    }
  ]
});

/* ======================= DECEMBER 1916 ======================= */
GW.film("1916-12", {
  title: ["Peace Notes", "Barış Notaları"],
  date: ["December 1916", "Aralık 1916"],
  mood: "snow",
  poster: [0, 1, 0.5],
  topics: [
    {
      title: ["Bucharest Falls", "Bükreş Düşüyor"],
      when: ["Romania, November–December 1916", "Romanya, Kasım–Aralık 1916"],
      shots: [
        {
          set: "map", mood: "amber", cam: { m: "push", at: "bucharest", k1: 1.2 },
          o: { view: "romania", title: ["Romania, November–December 1916", "Romanya, Kasım–Aralık 1916"], sub: ["The road to Bucharest", "Bükreş yolu"],
            places: ["bucharest", "ploiesti", "constanta", "tutrakan"], stamp: ["6 December 1916", "6 Aralık 1916"],
            arrows: [{ from: [45.45, 23.35], to: [44.55, 24.4], side: "c", at: [0.1, 0.36], bend: -0.2, label: ["Falkenhayn", "Falkenhayn"] },
              { from: [43.62, 25.35], to: [44.2, 25.85], side: "c", at: [0.4, 0.62], label: ["Mackensen", "Mackensen"] },
              { from: [44.5, 24.9], to: "bucharest", side: "c", at: [0.66, 0.88] }],
            pins: [{ at: [43.62, 25.35], side: "c", t: 0.42, label: ["Svishtov", "Ziştovi"] }, { at: "bucharest", side: "c", t: 0.9, label: ["6 December", "6 Aralık"] }] },
          beats: [
            { who: "nar", say: ["In November Falkenhayn's Ninth Army broke through the mountain passes of the Jiu valley and poured out into the plain of Wallachia.",
              "Kasımda Falkenhayn'ın 9. Ordusu Jiu vadisindeki dağ geçitlerini yardı ve Eflak ovasına aktı."] },
            { who: "nar", say: ["On 23 November Mackensen's troops crossed the Danube from Bulgaria at Svishtov. The two armies closed in on Bucharest from the west and the south.",
              "23 Kasım'da Mackensen'in birlikleri Bulgaristan'dan Ziştovi'de (Svishtov) Tuna'yı geçti. İki ordu Bükreş'e batıdan ve güneyden yaklaştı."] },
            { who: "nar", say: ["A Romanian counter-attack on the River Argeș in early December failed. On 6 December German troops entered Bucharest.",
              "Aralık başında Argeş Nehri'nde yapılan Rumen karşı saldırısı başarısız oldu. 6 Aralık'ta Alman askerleri Bükreş'e girdi."] },
            { who: "nar", say: ["Romania's long frontier had proved impossible to hold against enemies attacking from two directions at once.",
              "Romanya'nın uzun sınırının, iki yönden birden saldıran düşmanlara karşı savunulamayacağı ortaya çıkmıştı."] }
          ]
        },
        {
          set: "ruins", mood: "fire", cam: { m: "push", hand: 0.5 },
          where: ["The oilfields of Ploiești · late November 1916", "Ploieşti petrol sahaları · Kasım 1916 sonu"],
          o: { town: "village", fires: [[380, 790], [800, 800], [1220, 790]] },
          cast: [
            { id: "ng", k: "officer", side: "uk", hat: "peak", mus: "walrus", x: 620, act: "point", arg: 1.6, sword: false },
            { id: "rw1", k: "worker", x: 960, face: -1, act: "carry" }
          ],
          beats: [
            { who: "nar", say: ["Before the enemy arrived, a British mission led by Colonel John Norton-Griffiths wrecked the oilfields around Ploiești, plugging wells and setting the oil tanks ablaze.",
              "Düşman gelmeden önce Albay John Norton-Griffiths'in başındaki bir İngiliz heyeti Ploieşti çevresindeki petrol sahalarını tahrip etti; kuyuları tıkadı, petrol depolarını ateşe verdi."],
              cue: "+3 boom:1200:640:1.4:0.4 flash:0.4 shake:6" },
            { who: "nar", say: ["Huge fires burned for days. It took the Germans months to get the oil flowing again in large amounts.",
              "Dev yangınlar günlerce sürdü. Almanların petrolü yeniden büyük miktarlarda akıtabilmesi aylar aldı."] },
            { who: "nar", say: ["Romania's oil and grain were among the prizes the Central Powers wanted most. They seized huge stocks of wheat and maize to feed their hungry cities.",
              "Romanya'nın petrolü ve tahılı, İttifak devletlerinin en çok istediği ganimetler arasındaydı. Aç şehirlerini beslemek için büyük buğday ve mısır stoklarına el koydular."] }
          ]
        },
        {
          set: "square", mood: "snow", fx: "snow", cam: { m: "push", k1: 1.08 },
          where: ["Bucharest · 6 December 1916", "Bükreş · 6 Aralık 1916"],
          o: { building: "townhall", crowd: { hats: ["bowler", "bare", "womanhat", "cap"] } },
          cast: [
            { id: "mackensen", k: "horse", hat: "papakha", x: -250, y: 800, s: 1.3, move: [-250, 760, 0.05, 0.4] },
            { id: "gm1", k: "soldier", side: "de", x: -450, act: "march", move: [-450, 560, 0.06, 0.45] },
            { id: "gm2", k: "soldier", side: "de", x: -600, act: "march", move: [-600, 410, 0.07, 0.46] }
          ],
          beats: [
            { who: "nar", say: ["Mackensen rode into Bucharest on 6 December, his sixty-seventh birthday. It was the Central Powers' greatest success of the year.",
              "Mackensen 6 Aralık'ta, altmış yedinci doğum gününde Bükreş'e girdi. Bu, İttifak devletlerinin o yılki en büyük başarısıydı."] },
            { who: "nar", say: ["Ottoman and Bulgarian troops had fought in the campaign beside the Germans and the Austro-Hungarians.",
              "Harekâtta Osmanlı ve Bulgar birlikleri de Almanlar ve Avusturya-Macaristanlılarla omuz omuza savaşmıştı."] }
          ]
        },
        {
          set: "road", mood: "snow", fx: "snow", cam: "panL",
          where: ["The road to Moldavia · December 1916", "Moldova yolu · Aralık 1916"],
          o: { snow: true, n: 20 },
          cast: [
            { id: "rf1", k: "woman", x: 1200, face: -1, bundle: true, act: "walk", move: [1200, 300, 0.04, 0.96] },
            { id: "rf2", k: "child", x: 1300, face: -1, act: "walk", move: [1300, 400, 0.05, 0.97] },
            { id: "soldierRo", k: "soldier", side: "rs", col: "#62675f", x: 1450, face: -1, act: "limp", move: [1450, 650, 0.03, 0.98] }
          ],
          beats: [
            { who: "nar", say: ["The government, the court and what was left of the army fell back to Iași in Moldavia, behind the River Siret, where Russian troops helped to hold the line.",
              "Hükümet, saray ve ordudan geriye kalanlar Moldova'daki Yaş'a (Iaşi), Siret Nehri'nin gerisine çekildi; orada Rus birlikleri hattın tutulmasına yardım etti."] },
            { who: "nar", say: ["In just over three months Romania had lost most of its territory, with its capital, its grain and its oil. Refugees crowded into Moldavia.",
              "Romanya üç aydan biraz fazla bir sürede, başkentiyle, tahılıyla ve petrolüyle birlikte topraklarının çoğunu kaybetmişti. Muhacirler Moldova'ya yığıldı."] },
            { who: "nar", say: ["That winter, typhus and hunger killed many thousands of soldiers and civilians in Moldavia.",
              "O kış Moldova'da tifüs ve açlık binlerce asker ve sivilin canını aldı."] }
          ]
        }
      ]
    },
    {
      title: ["New Men in London and Paris", "Londra ve Paris'te Yeni Adamlar"],
      when: ["London, Paris and Verdun, December 1916", "Londra, Paris ve Verdun, Aralık 1916"],
      shots: [
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [760, 560], k1: 1.12 },
          where: ["London · 10 Downing Street, December 1916", "Londra · Downing Caddesi 10 Numara, Aralık 1916"],
          o: { kind: "office", city: "london", outside: "city", hour: 22 },
          cast: [
            { id: "lloydgeorge", k: "civ", hat: "bare", mus: "walrus", x: 600, act: "point", arg: 1.5 },
            { id: "asquith", k: "civ", hat: "bare", x: 1180, face: -1, paper: true }
          ],
          beats: [
            { who: "nar", say: ["In London, many blamed the Prime Minister, H. H. Asquith, for a war that seemed badly run and endless. After a political crisis, Asquith resigned on 5 December.",
              "Londra'da pek çok kişi, kötü yönetilen ve bitmek bilmeyen bir savaş için Başbakan H. H. Asquith'i suçluyordu. Bir siyasi krizin ardından Asquith 5 Aralık'ta istifa etti."], cue: "asquith:read" },
            { who: "nar", say: ["On 7 December David Lloyd George, the energetic Secretary of State for War, became Prime Minister at the head of a coalition.",
              "7 Aralık'ta enerjik Savaş Bakanı David Lloyd George, bir koalisyonun başında Başbakan oldu."] },
            { who: "nar", say: ["He set up a small War Cabinet of five men to run the war day by day, and promised to fight on to a decisive victory.",
              "Savaşı gün gün yönetmek için beş kişilik küçük bir Savaş Kabinesi kurdu ve kesin bir zafere kadar savaşacağına söz verdi."] },
            { who: "nar", say: ["His rise also split the Liberal Party between his followers and Asquith's, a division it never recovered from.",
              "Onun yükselişi Liberal Parti'yi de kendi yandaşlarıyla Asquith'inkiler arasında böldü; parti bu bölünmeden bir daha hiç toparlanamadı."] }
          ]
        },
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [760, 560], k1: 1.12 },
          where: ["Chantilly · French headquarters, December 1916", "Chantilly · Fransız karargâhı, Aralık 1916"],
          o: { kind: "office", city: "paris", outside: "trees", mapView: "west", hour: 11 },
          cast: [
            { id: "joffre", k: "officer", side: "fr", mus: "walrus", x: 600, sword: false },
            { id: "nivelle", k: "officer", side: "fr", x: 1180, face: -1, sword: false }
          ],
          beats: [
            { who: "nar", say: ["In France, Joffre was blamed for the near-disaster at Verdun and the costly Somme. In December he was eased out of command and made a Marshal of France.",
              "Fransa'da Joffre, Verdun'daki felakete ramak kalan durum ve Somme'un ağır bedeli yüzünden suçlanıyordu. Aralıkta komutadan uzaklaştırıldı ve Fransa Mareşali yapıldı."] },
            { who: "nar", say: ["His successor as commander-in-chief was Robert Nivelle, the hero of Douaumont. He promised a sudden breakthrough in the spring that would end the war.",
              "Başkomutanlıkta yerine Douaumont'un kahramanı Robert Nivelle geçti. Nivelle, baharda savaşı bitirecek ani bir yarma vaat ediyordu."], cue: "nivelle:point:1.5" },
            { who: "nar", say: ["The Germans, meanwhile, issued new rules for defence in depth, and prepared to meet the next Allied attacks with it.",
              "Almanlar ise bu arada derinlemesine savunmaya dayanan yeni talimatlar yayımladı ve İtilaf'ın bir sonraki saldırılarını bu yöntemle karşılamaya hazırlandı."] }
          ]
        },
        {
          set: "field", mood: "snow", fx: "snow", cam: { m: "pull", k0: 1.12 },
          where: ["Verdun · 18 December 1916", "Verdun · 18 Aralık 1916"],
          o: { bursts: 0, wire: true, smoke: [[400, 650]] },
          cast: [{ id: "vs1", k: "soldier", side: "fr", x: 760, act: "stand", pack: false }],
          beats: [
            { who: "nar", say: ["On 15 December, at Verdun, Nivelle and Mangin attacked again and won back more ground. On 18 December the battle of Verdun was over.",
              "15 Aralık'ta Verdun'da Nivelle ve Mangin yeniden saldırdı ve biraz daha toprak geri aldı. 18 Aralık'ta Verdun Muharebesi sona erdi."] },
            { who: "nar", say: ["In ten months Verdun had cost about 377,000 French and 337,000 German casualties, by one careful estimate. Roughly 300,000 men had died.",
              "Verdun on ayda, dikkatli bir tahmine göre yaklaşık 377.000 Fransız ve 337.000 Alman kayba mal olmuştu. Ölü sayısı 300.000 civarındaydı."] },
            { who: "nar", say: ["The front had moved only a few kilometres. Nine villages of the battlefield were wiped out; most were never rebuilt, and they are remembered as having 'died for France'.",
              "Cephe yalnızca birkaç kilometre değişmişti. Savaş alanındaki dokuz köy yok oldu; çoğu hiç yeniden kurulmadı ve 'Fransa için ölmüş' köyler olarak anılıyor."] },
            { who: "nar", say: ["After the war the Douaumont Ossuary was built on the battlefield. It holds the bones of some 130,000 unidentified soldiers, French and German together.",
              "Savaştan sonra savaş alanına Douaumont Kemikliği yapıldı. Burada kimliği belirlenemeyen, Fransız ve Alman yaklaşık 130.000 askerin kemikleri bir arada yatıyor."] }
          ]
        }
      ]
    },
    {
      title: ["Peace Notes and a Murder", "Barış Notaları ve Bir Cinayet"],
      when: ["Berlin, Washington and Petrograd, December 1916", "Berlin, Washington ve Petrograd, Aralık 1916"],
      shots: [
        {
          set: "hall", mood: "day", cam: { m: "push", at: [800, 480], k1: 1.1 },
          where: ["Berlin · the Reichstag, 12 December 1916", "Berlin · Reichstag, 12 Aralık 1916"],
          o: { kind: "parliament", flag: "de", raised: 0.1 },
          cast: [{ id: "bethmann", k: "civ", hat: "bare", mus: "walrus", x: 800, paper: true }],
          beats: [
            { who: "nar", say: ["On 12 December, after the fall of Bucharest, Chancellor Bethmann Hollweg told the Reichstag that Germany and its allies were ready to enter peace negotiations.",
              "12 Aralık'ta, Bükreş'in düşüşünden sonra Şansölye Bethmann Hollweg Reichstag'da Almanya ve müttefiklerinin barış görüşmelerine girmeye hazır olduğunu açıkladı."], cue: "bethmann:read" },
            { who: "nar", say: ["The note, sent through neutral governments, named no terms. The Allies saw it as a manoeuvre to divide them and turned it down at the end of December.",
              "Tarafsız hükümetler aracılığıyla gönderilen notada hiçbir şart yoktu. İtilaf devletleri bunu kendilerini bölmeye yönelik bir manevra olarak gördü ve aralık sonunda reddetti."] },
            { who: "nar", say: ["Many in Germany's leadership saw that refusal as the justification they needed for unrestricted U-boat warfare.",
              "Alman yönetiminde pek çoğu, bu reddi sınırsız denizaltı savaşı için ihtiyaç duydukları gerekçe olarak gördü."] }
          ]
        },
        {
          set: "hall", mood: "amber", cam: { m: "push", at: [700, 560], k1: 1.12 },
          where: ["Washington · the White House, December 1916", "Washington · Beyaz Saray, Aralık 1916"],
          o: { kind: "office", city: "washington", outside: "city", hour: 21 },
          cast: [{ id: "wilson", k: "civ", hat: "bare", glasses: true, x: 640, act: "read", paper: true }],
          beats: [
            { who: "nar", say: ["On 18 December President Wilson sent his own note to all the warring powers, asking each of them to state the terms on which it would make peace.",
              "18 Aralık'ta Başkan Wilson bütün savaşan devletlere kendi notasını gönderdi ve her birinden hangi şartlarla barış yapacağını açıklamasını istedi."] },
            { who: "wilson", q: "para", src: "Wilson's note to the belligerent governments, 18 December 1916 (Papers relating to the Foreign Relations of the United States, 1916, Supplement); close paraphrase",
              say: ["The aims of both sides, as stated in general terms to their own peoples and to the world, are virtually the same.",
                "İki tarafın kendi halklarına ve dünyaya genel hatlarıyla açıkladığı amaçlar hemen hemen aynıdır."] },
            { who: "nar", say: ["The British were offended by that sentence. Neither side was ready to give up its war aims, and the peace moves of December came to nothing.",
              "İngilizler bu cümleye gücendi. Hiçbir taraf savaş amaçlarından vazgeçmeye hazır değildi; aralıktaki barış girişimleri sonuçsuz kaldı."] }
          ]
        },
        {
          set: "hall", mood: "night", cam: { m: "push", at: [760, 580], k1: 1.12 },
          where: ["Petrograd · the Yusupov Palace, night of 29–30 December 1916", "Petrograd · Yusupov Sarayı, 29–30 Aralık 1916 gecesi"],
          o: { kind: "cellar", bulb: false, flicker: true, props: [{ k: "table", x: 900, w: 220, cloth: true }] },
          cast: [
            { id: "yusupov", k: "civ", hat: "bare", x: 560 },
            { id: "rasputin", k: "civ", hat: "bare", mus: "beard", col: "#2b2724", x: 1060, face: -1, act: "stand" }
          ],
          beats: [
            { who: "nar", say: ["In Petrograd, the Siberian peasant and mystic Grigori Rasputin had great influence over the Empress Alexandra, because he seemed able to ease her son's haemophilia.",
              "Petrograd'da Sibiryalı köylü ve mistik Grigori Rasputin, oğlunun hemofilisini hafifletebiliyor gibi göründüğü için Çariçe Aleksandra üzerinde büyük nüfuz sahibiydi."] },
            { who: "nar", say: ["Nobles and politicians believed he was ruining the monarchy. In the early hours of 30 December 1916 he was lured to Prince Felix Yusupov's palace.",
              "Soylular ve politikacılar onun monarşiyi mahvettiğine inanıyordu. 30 Aralık 1916'nın ilk saatlerinde Prens Feliks Yusupov'un sarayına çekildi."] },
            { who: "nar", say: ["According to Yusupov's own later account, poisoned cakes and wine had no effect. Rasputin was shot, and his body was pushed into the frozen river.",
              "Yusupov'un sonradan anlattığına göre zehirli pastalar ve şarap işe yaramadı. Rasputin vuruldu ve cesedi donmuş nehre atıldı."],
              cue: "+4.5 yusupov:shoot +5 flash:0.45 muzzle:646:604 +5.6 rasputin:fall" },
            { who: "nar", say: ["The body was found on 1 January. The killers were hardly punished. Within three months the monarchy they had hoped to save would fall.",
              "Ceset 1 Ocak'ta bulundu. Katiller neredeyse hiç cezalandırılmadı. Kurtarmak istedikleri monarşi üç ay içinde yıkılacaktı."] }
          ]
        },
        {
          set: "map", mood: "amber", cam: { m: "pull", k0: 1.15 },
          o: { view: "europe", title: ["Europe, December 1916", "Avrupa, Aralık 1916"], sub: ["The end of the year of attrition", "Yıpratma yılının sonu"],
            places: ["paris", "london", "berlin", "vienna", "petrograd", "istanbul", "rome"], stamp: ["31 December 1916", "31 Aralık 1916"],
            fronts: [{ key: "wf1914", side: "c", at: [0.05, 0.3] }, { key: "ef1916", side: "c", at: [0.1, 0.35] }, { key: "it1915", side: "c", at: [0.15, 0.4] },
              { key: "macedonia", side: "c", at: [0.2, 0.45] }, { key: "caucasus1916", side: "c", at: [0.25, 0.5] }] },
          beats: [
            { who: "nar", say: ["So ended 1916, the year of Verdun and the Somme, of Kut and Erzurum. The war that had begun in 1914 still had almost two years to run.",
              "Böylece Verdun'un ve Somme'un, Kût'ün ve Erzurum'un yılı olan 1916 sona erdi. 1914'te başlayan savaşın bitmesine daha neredeyse iki yıl vardı."] }
          ]
        }
      ]
    }
  ]
});
