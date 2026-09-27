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
  proclamation1916: ["Proclamation of the Irish Republic", "İrlanda Cumhuriyeti Bildirisi"],
  officerUk: ["A British officer", "Bir İngiliz subayı"], officerRu: ["A Russian officer", "Bir Rus subayı"],
  officerTr: ["An Ottoman officer", "Bir Osmanlı subayı"], soldierIn: ["An Indian soldier", "Hintli bir asker"],
  soldierRo: ["A Romanian soldier", "Bir Rumen askeri"], soldierNf: ["A Newfoundland soldier", "Newfoundlandlı bir asker"],
  arabFighter: ["A Hejazi fighter", "Hicazlı bir savaşçı"], sailorUk: ["A British sailor", "Bir İngiliz denizci"],
  sailorDe: ["A German sailor", "Bir Alman denizci"], refugee: ["A refugee", "Bir muhacir"],
  /* 1916 */
  nikola: ["King Nikola I of Montenegro", "Karadağ Kralı I. Nikola"], vukotic: ["General Janko Vukotić", "General Janko Vukotiç"],
  aylmer: ["General Fenton Aylmer", "General Fenton Aylmer"], gorringe: ["General George Gorringe", "General George Gorringe"],
  yudenich: ["General Nikolai Yudenich", "General Nikolay Yudeniç"], vehip: ["Vehip Pasha", "Vehip Paşa"],
  kemalPasa: ["Mustafa Kemal Pasha", "Mustafa Kemal Paşa"], crownprince: ["Crown Prince Wilhelm", "Veliaht Prens Wilhelm"],
  kunze: ["Sergeant Felix Kunze", "Çavuş Felix Kunze"], castelnau: ["General Édouard de Castelnau", "General Édouard de Castelnau"],
  driant: ["Lt-Col. Émile Driant", "Yarbay Émile Driant"], raynal: ["Major Sylvain Raynal", "Binbaşı Sylvain Raynal"],
  mangin: ["General Charles Mangin", "General Charles Mangin"], pearse: ["Patrick Pearse", "Patrick Pearse"],
  connolly: ["James Connolly", "James Connolly"], maxwell: ["General Sir John Maxwell", "General Sir John Maxwell"],
  mcmahon: ["Sir Henry McMahon", "Sir Henry McMahon"], storrs: ["Ronald Storrs", "Ronald Storrs"],
  abdullah: ["Emir Abdullah", "Emir Abdullah"], aliEmir: ["Emir Ali", "Emir Ali"],
  kress: ["Colonel Kress von Kressenstein", "Albay Kress von Kressenstein"], sassoon: ["Siegfried Sassoon", "Siegfried Sassoon"],
  ferdinandRo: ["King Ferdinand of Romania", "Romanya Kralı Ferdinand"], bratianu: ["Ion I. C. Brătianu", "Ion I. C. Brătianu"],
  mackensen: ["Field Marshal August von Mackensen", "Mareşal August von Mackensen"], hughes: ["Charles Evans Hughes", "Charles Evans Hughes"],
  rasputin: ["Grigori Rasputin", "Grigori Rasputin"], yusupov: ["Prince Felix Yusupov", "Prens Feliks Yusupov"],
  alexandra: ["Empress Alexandra", "Çariçe Aleksandra"], zita: ["Empress Zita", "İmparatoriçe Zita"]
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
