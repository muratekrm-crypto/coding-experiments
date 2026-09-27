/* WW2 CHRONICLE — month films, 1943 (AGENT-FILMS-B)
   Format per SPEC: a title card + 3–5 shots per month, 35–60 s in all.
   sub = [fractionOfShot, {en,tr}], computed by A(): after a short lead-in,
   each line is held on screen in proportion to its length (the longer of
   EN/TR), so every shot reads at a steady pace.
   Speech and quoted documents carry an ALL-CAPS speaker head followed by
   ": " — plain narration never contains ": " and so can never be split.
   Holocaust scenes use only the grim train or the candle-lit memorial;
   the Warsaw ghetto fighters alone are shown at their barricade.
   `flags` is given as a list of country codes ("us", "uk", "su", "tr" …):
   still truthy for the SPEC contract, and it lets the engine draw the
   nations actually present instead of generic flags. */
window.WW2FILMS = window.WW2FILMS || {};
(function (F) {
  "use strict";

  function T(en, tr) { return { en: en, tr: tr }; }
  function L(x, y, en, tr) { return { x: x, y: y, t: T(en, tr) }; }

  /* lines = [[en, tr], …] → [[fraction, {en,tr}], …] (ascending, < 1) */
  function A(lines) {
    var lead = 0.04, w = [], sum = 0, i, f = lead, out = [];
    for (i = 0; i < lines.length; i++) {
      w.push(Math.max(lines[i][0].length, lines[i][1].length) + 12);
      sum += w[i];
    }
    for (i = 0; i < lines.length; i++) {
      out.push([Math.round(f * 1000) / 1000, T(lines[i][0], lines[i][1])]);
      f += (1 - lead) * w[i] / sum;
    }
    return out;
  }
  function shot(s, d, p, lines) { return { s: s, d: d, p: p, sub: A(lines) }; }
  function title(en, tr, subEn, subTr) {
    return { s: "title", d: 3.4, p: { t: T(en, tr), subT: T(subEn, subTr) } };
  }

  /* ───────────────────────── JANUARY 1943 ───────────────────────── */
  F["1943-01"] = { shots: [
    title("JANUARY 1943", "OCAK 1943", "Unconditional", "Kayıtsız Şartsız"),
    shot("conf", 11, { n: 4, flags: ["us", "uk"], mood: "formal" }, [
      ["14–24 January, Casablanca. Roosevelt and Churchill plan the next stage of the war.",
       "14–24 Ocak, Kazablanka. Roosevelt ve Churchill savaşın bir sonraki aşamasını planlıyor."],
      ["ROOSEVELT, to the press: “…the unconditional surrender by Germany, Italy, and Japan.”",
       "ROOSEVELT, basına: “…Almanya'nın, İtalya'nın ve Japonya'nın kayıtsız şartsız teslimi.”"]
    ]),
    shot("winter", 12, { fires: 1, n: 6, rifles: 1 }, [
      ["18 January. Operation Iskra — Soviet fronts meet south of Lake Ladoga and break the land blockade of Leningrad.",
       "18 Ocak. Kıvılcım Harekâtı — Sovyet cepheleri Ladoga Gölü'nün güneyinde birleşip Leningrad'ın kara ablukasını kırıyor."],
      ["Through a corridor barely 10 km wide, a railway is laid in under three weeks.",
       "Genişliği 10 km'yi zor bulan bir koridordan, üç haftadan kısa sürede demiryolu döşeniyor."]
    ]),
    shot("train", 12, { dir: 1 }, [
      ["30–31 January, Adana. Churchill flies in to meet President İnönü aboard the Turkish presidential train.",
       "30–31 Ocak, Adana. Churchill uçakla gelip Cumhurbaşkanı İnönü ile Yenice'de, cumhurbaşkanlığı treninde görüşüyor."],
      ["Churchill wants Türkiye in the war. İnönü asks for arms — and keeps his balance.",
       "Churchill, Türkiye'yi savaşa sokmak istiyor. İnönü silah istiyor — ve dengesini koruyor."]
    ]),
    shot("noir", 12, { figure: 1, lamp: 1, desk: 1 }, [
      ["Stalingrad. On 30 January Hitler makes Paulus a field marshal — no German field marshal has ever surrendered.",
       "Stalingrad. 30 Ocak'ta Hitler, Paulus'u mareşalliğe yükseltiyor — hiçbir Alman mareşali teslim olmamıştır."],
      ["Next morning, in the basement of a ruined department store, Paulus surrenders.",
       "Ertesi sabah, yıkık bir mağazanın bodrumunda Paulus teslim oluyor."]
    ])
  ] };

  /* ───────────────────────── FEBRUARY 1943 ───────────────────────── */
  F["1943-02"] = { shots: [
    title("FEBRUARY 1943", "ŞUBAT 1943", "Long Live Freedom", "Yaşasın Özgürlük"),
    shot("march", 12, { n: 9, mood: "grim", snow: 1, dir: -1 }, [
      ["2 February. The last German troops in Stalingrad surrender. Some 91,000 prisoners march east into captivity.",
       "2 Şubat. Stalingrad'daki son Alman birlikleri teslim oluyor. 91.000 kadar esir doğuya, esarete yürüyor."],
      ["Only about 5,000–6,000 of them will ever see home again.",
       "İçlerinden yalnızca 5.000–6.000 kadarı yurduna dönebilecek."],
      ["Soviet losses alone — killed, wounded and missing — exceed 1.1 million.",
       "Yalnızca Sovyet kayıpları — ölü, yaralı ve kayıp — 1,1 milyonu aşıyor."]
    ]),
    shot("radio", 11, { mic: 1 }, [
      ["18 February, Berlin Sportpalast. Goebbels speaks to a hand-picked audience of party loyalists.",
       "18 Şubat, Berlin Sportpalast. Goebbels özenle seçilmiş sadık parti üyelerine konuşuyor."],
      ["GOEBBELS: “Do you want total war?”",
       "GOEBBELS: “Topyekûn savaş istiyor musunuz?”"],
      ["The hall roars back its answer. The speech is broadcast across the Reich.",
       "Salon gürleyerek karşılık veriyor. Konuşma bütün Reich'a yayımlanıyor."]
    ]),
    shot("noir", 12, { figure: 1, lamp: 1, papers: 1 }, [
      ["18 February, Munich. Students Hans and Sophie Scholl scatter the White Rose's sixth leaflet in the university atrium.",
       "18 Şubat, Münih. Öğrenci Hans ve Sophie Scholl, Beyaz Gül'ün altıncı bildirisini üniversitenin iç avlusuna saçıyor."],
      ["A university caretaker seizes them. On the 22nd they are tried and executed the same day, with Christoph Probst.",
       "Bir üniversite hademesi onları yakalıyor. 22'sinde Christoph Probst'la birlikte yargılanıp aynı gün idam ediliyorlar."]
    ]),
    shot("memorial", 12, { candles: 3 }, [
      ["SOPHIE SCHOLL, as her cellmate recalled: “Such a fine, sunny day, and I have to go. But what does my death matter, if through us thousands of people are awakened and stirred to action?”",
       "SOPHIE SCHOLL, hücre arkadaşına göre: “Böylesine güzel, güneşli bir gün ve ben gitmek zorundayım. Ama bizim sayemizde binlerce insan uyanıp harekete geçecekse, benim ölümümün ne önemi var?”"],
      ["HANS SCHOLL, at his execution: “Long live freedom!”",
       "HANS SCHOLL, idam edilirken: “Yaşasın özgürlük!”"]
    ]),
    shot("naval", 9, { ships: 3, types: ["warship", "warship", "warship"], skyMode: "night", moon: 1 }, [
      ["1–7 February, Guadalcanal. In three night runs, Japanese destroyers quietly evacuate more than 10,000 men.",
       "1–7 Şubat, Guadalcanal. Japon muhripleri üç gece seferinde 10.000'i aşkın askeri sessizce tahliye ediyor."],
      ["Two turning points in one week — at Stalingrad and on Guadalcanal.",
       "Bir haftada iki dönüm noktası — Stalingrad'da ve Guadalcanal'da."]
    ])
  ] };

  /* ───────────────────────── MARCH 1943 ───────────────────────── */
  F["1943-03"] = { shots: [
    title("MARCH 1943", "MART 1943", "The Narrowest Margin", "Kıl Payı"),
    shot("tanks", 11, { n: 4, snow: 1, dir: 1 }, [
      ["Manstein's counterstroke retakes Kharkov in mid-March and Belgorod on the 18th.",
       "Manstein'ın karşı taarruzu mart ortasında Harkov'u, 18'inde de Belgorod'u geri alıyor."],
      ["The spring mud halts the fighting, leaving a great bulge around Kursk.",
       "İlkbahar çamuru çarpışmaları durduruyor; geriye Kursk çevresinde büyük bir çıkıntı kalıyor."]
    ]),
    shot("naval", 12, { ships: 5, types: ["liner", "liner", "uboat", "liner", "warship"], skyMode: "night", convoy: 1, ice: 1, sink: 1, sinkIdx: 0 }, [
      ["16–20 March, mid-Atlantic. Some forty U-boats fall on convoys HX 229 and SC 122 and sink 22 ships.",
       "16–20 Mart, Atlantik'in ortası. Kırk kadar denizaltı HX 229 ve SC 122 konvoylarına saldırıp 22 gemi batırıyor."],
      ["The Admiralty would later judge that the Germans never came so near to cutting the link between the Old World and the New.",
       "Amirallik sonradan, Almanların Eski Dünya ile Yeni Dünya arasındaki bağı koparmaya hiç bu kadar yaklaşmadığına hükmedecek."]
    ]),
    shot("train", 11, { grim: 1 }, [
      ["15 March. The first train leaves Salonika for Auschwitz.",
       "15 Mart. İlk tren Selanik'ten Auschwitz'e hareket ediyor."],
      ["By August more than 45,000 Jews of Salonika, a community rooted there for over four centuries, have been deported.",
       "Ağustosa dek Selanik'in dört yüzyılı aşkın köklü topluluğundan 45.000'i aşkın Yahudi sürülüyor."]
    ]),
    shot("noir", 12, { desk: 1, papers: 1, lamp: 1 }, [
      ["Bengal. After a cyclone, the loss of Burma's rice and wartime hoarding, food prices soar out of reach.",
       "Bengal. Kasırga, Burma pirincinin yitirilmesi ve savaş vurgunculuğu yüzünden gıda fiyatları el yakıyor."],
      ["Officials refuse to declare a famine. It will kill between two and three million people.",
       "Yetkililer kıtlık ilan etmeyi reddediyor. Kıtlık iki ila üç milyon insanın canını alacak."]
    ])
  ] };

  /* ───────────────────────── APRIL 1943 ───────────────────────── */
  F["1943-04"] = { shots: [
    title("APRIL 1943", "NİSAN 1943", "The Dream of My Life", "Hayatımın Rüyası"),
    shot("noir", 12, { desk: 1, papers: 1, lamp: 1, blinds: 1 }, [
      ["13 April. Germany announces mass graves of Polish officers in the Katyn forest.",
       "13 Nisan. Almanya, Katyn ormanında Polonyalı subayların toplu mezarlarını duyuruyor."],
      ["The Soviet NKVD shot some 22,000 Polish prisoners in spring 1940. Moscow will deny it until 1990.",
       "Sovyet NKVD'si 1940 baharında 22.000 kadar Polonyalı tutsağı kurşuna dizmişti. Moskova bunu 1990'a dek inkâr edecek."]
    ]),
    shot("air", 12, { skyMode: "day", fighters: 4, kind: "fighter" }, [
      ["18 April. US codebreakers have read Admiral Yamamoto's itinerary.",
       "18 Nisan. ABD'li şifre çözücüler Amiral Yamamoto'nun uçuş programını okumuş."],
      ["P-38 fighters from Guadalcanal shoot down his plane over Bougainville. The architect of Pearl Harbor is dead.",
       "Guadalcanal'dan kalkan P-38 avcıları uçağını Bougainville üzerinde düşürüyor. Pearl Harbor'ın mimarı ölüyor."]
    ]),
    shot("barricade", 12, { fires: 1, n: 5, flags: ["pl"], ruins: 1 }, [
      ["19 April, the eve of Passover. When the SS enter the Warsaw ghetto to deport its last Jews, they are met with gunfire.",
       "19 Nisan, Hamursuz Bayramı arifesi. Son Yahudileri sürmek için Varşova gettosuna giren SS kurşunla karşılanıyor."],
      ["Several hundred young fighters led by Mordechai Anielewicz, with pistols and home-made bombs, hold out for almost four weeks.",
       "Mordechai Anielewicz'in önderliğinde, tabanca ve el yapımı bombalarla donanmış birkaç yüz genç savaşçı dört haftaya yakın direniyor."]
    ]),
    shot("memorial", 11, { candles: 7, names: 1 }, [
      ["MORDECHAI ANIELEWICZ, 23 April: “The dream of my life has risen to become fact.”",
       "MORDECHAI ANIELEWICZ, 23 Nisan: “Hayatımın rüyası gerçek oldu.”"],
      ["The Germans answer by burning the ghetto, street by street.",
       "Almanlar gettoyu sokak sokak yakarak karşılık veriyor."]
    ])
  ] };

  /* ───────────────────────── MAY 1943 ───────────────────────── */
  F["1943-05"] = { shots: [
    title("MAY 1943", "MAYIS 1943", "Black May", "Kara Mayıs"),
    shot("march", 11, { n: 10, mood: "grim" }, [
      ["13 May, Tunisia. The last Axis forces in Africa surrender — some 230,000–250,000 men go into captivity.",
       "13 Mayıs, Tunus. Afrika'daki son Mihver kuvvetleri teslim oluyor — 230.000–250.000 kadar asker esir düşüyor."],
      ["ALEXANDER, to Churchill: “We are masters of the North African shores.”",
       "ALEXANDER, Churchill'e: “Kuzey Afrika kıyılarının efendisi artık biziz.”"]
    ]),
    shot("naval", 12, { ships: 5, types: ["liner", "liner", "warship", "liner", "uboat"], skyMode: "day", convoy: 1, planes: 3, sink: 1, sinkIdx: 4 }, [
      ["Black May. Escort carriers, long-range aircraft, radar and broken codes turn the Atlantic against the U-boats.",
       "Kara Mayıs. Refakat uçak gemileri, uzun menzilli uçaklar, radar ve çözülen şifreler Atlantik'i denizaltılara dar ediyor."],
      ["41 U-boats are lost in a single month. On the 24th Dönitz withdraws them from the North Atlantic.",
       "Tek ayda 41 denizaltı kaybediliyor. 24'ünde Dönitz onları Kuzey Atlantik'ten çekiyor."]
    ]),
    shot("air", 12, { skyMode: "night", bombers: 3, kind: "bomber", flak: 1 }, [
      ["16–17 May. Nineteen Lancasters of 617 Squadron attack the Ruhr dams with Barnes Wallis's bouncing bombs.",
       "16–17 Mayıs. 617. Filo'nun 19 Lancaster'ı, Barnes Wallis'in sekerek giden bombalarıyla Ruhr barajlarını vuruyor."],
      ["The Möhne and Eder dams burst; some 1,300–1,600 people drown, many of them forced labourers.",
       "Möhne ve Eder barajları yıkılıyor; aralarında çok sayıda zorunlu işçinin de bulunduğu 1.300–1.600 kişi boğuluyor."]
    ]),
    shot("memorial", 12, { candles: 7, names: 1 }, [
      ["8 May. Mordechai Anielewicz and his comrades die in the bunker at Miła 18.",
       "8 Mayıs. Mordechai Anielewicz ve silah arkadaşları Miła 18'deki sığınakta ölüyor."],
      ["16 May. The Germans blow up the Great Synagogue. The ghetto's survivors are deported to Treblinka, Majdanek and labour camps.",
       "16 Mayıs. Almanlar Büyük Sinagog'u havaya uçuruyor. Gettodan sağ kalanlar Treblinka'ya, Majdanek'e ve çalışma kamplarına sürülüyor."]
    ])
  ] };

  /* ───────────────────────── JUNE 1943 ───────────────────────── */
  F["1943-06"] = { shots: [
    title("JUNE 1943", "HAZİRAN 1943", "The Waiting Steppe", "Bekleyen Bozkır"),
    shot("conf", 9, { n: 3, flags: ["fr", "fr"], mood: "formal" }, [
      ["3 June, Algiers. De Gaulle and Giraud form the French Committee of National Liberation.",
       "3 Haziran, Cezayir. De Gaulle ve Giraud, Fransız Ulusal Kurtuluş Komitesi'ni kuruyor."],
      ["Within months de Gaulle will edge Giraud aside.",
       "Birkaç ay içinde de Gaulle, Giraud'yu kenara itecek."]
    ]),
    shot("air", 12, { skyMode: "day", bombers: 6, contrails: 1, kind: "bomber", flak: 1 }, [
      ["10 June. The Pointblank directive orders British and American bombers to destroy the Luftwaffe and its factories first.",
       "10 Haziran. Pointblank direktifi, İngiliz ve Amerikan bombardıman uçaklarına önce Luftwaffe'yi ve fabrikalarını yok etmeyi emrediyor."],
      ["The RAF by night, the Americans by day — a round-the-clock offensive.",
       "Geceleri İngilizler, gündüzleri Amerikalılar — gece gündüz süren bir hava taarruzu."]
    ]),
    shot("map", 11, {
        labels: [L(.42, .46, "KURSK", "KURSK"), L(.4, .14, "OREL", "OREL"), L(.44, .8, "BELGOROD", "BELGOROD")],
        front: [[.58, .06], [.46, .22], [.28, .3], [.22, .46], [.28, .62], [.46, .7], [.58, .88]],
        arrows: [[.42, .08, .42, .36], [.46, .92, .44, .58]], compass: 1 }, [
      ["The Kursk bulge. Warned of the German plan, the Red Army turns the steppe into a fortress.",
       "Kursk çıkıntısı. Alman planından haberdar olan Kızıl Ordu bozkırı bir kaleye çeviriyor."],
      ["Soldiers and civilians dig belt after belt of trenches, anti-tank ditches and minefields.",
       "Askerler ve siviller kat kat siper, tank hendeği ve mayın tarlası kazıyor."]
    ]),
    shot("tanks", 10, { n: 4, dir: 1 }, [
      ["Hitler postpones his offensive again and again, waiting for the new Panther and Tiger tanks.",
       "Hitler, yeni Panther ve Tiger tanklarını beklerken taarruzu tekrar tekrar erteliyor."],
      ["Millions of men and thousands of tanks gather around the bulge.",
       "Çıkıntının çevresinde milyonlarca asker ve binlerce tank toplanıyor."]
    ])
  ] };

  /* ───────────────────────── JULY 1943 ───────────────────────── */
  F["1943-07"] = { shots: [
    title("JULY 1943", "TEMMUZ 1943", "Steel and Fire", "Çelik ve Ateş"),
    shot("tanks", 11, { n: 5, wrecks: 1, dir: 1 }, [
      ["5 July. Operation Citadel — the Germans attack the Kursk bulge from north and south.",
       "5 Temmuz. Kale Harekâtı — Almanlar Kursk çıkıntısına kuzeyden ve güneyden saldırıyor."],
      ["12 July, Prokhorovka. Legend spoke of 1,500 tanks; historians now count fewer than 1,000.",
       "12 Temmuz, Prohorovka. Efsane 1.500 tanktan söz ediyordu; tarihçiler bugün 1.000'den az tank sayıyor."]
    ]),
    shot("air", 11, { skyMode: "day", kind: "stuka", bombers: 3, fighters: 2 }, [
      ["The Soviets lose some 300–400 tanks destroyed or damaged; German total losses are a handful.",
       "Sovyetler 300–400 kadar tankı imha ya da hasar sonucu yitiriyor; Almanların kesin kaybı birkaç tank."],
      ["Yet on the 13th Hitler calls off Citadel. In the East the initiative passes for good to the Red Army.",
       "Yine de 13'ünde Hitler Kale Harekâtı'nı iptal ediyor. Doğu'da inisiyatif kalıcı olarak Kızıl Ordu'ya geçiyor."]
    ]),
    shot("landing", 10, { craft: 5, smoke: 1 }, [
      ["10 July. Operation Husky — American, British and Canadian troops land in Sicily, the largest seaborne assault yet.",
       "10 Temmuz. Husky Harekâtı — Amerikan, İngiliz ve Kanadalı birlikler Sicilya'ya çıkıyor; şimdiye dek en büyük deniz çıkarması."],
      ["Hitler must now shift forces to defend Italy.",
       "Hitler artık İtalya'yı savunmak için kuvvet kaydırmak zorunda."]
    ]),
    shot("noir", 11, { figure: 1, lamp: 1, blinds: 1 }, [
      ["24–25 July, Rome. In an all-night session, the Fascist Grand Council votes against Mussolini.",
       "24–25 Temmuz, Roma. Faşist Büyük Konsey, sabaha kadar süren bir oturumda Mussolini'nin aleyhine oy veriyor."],
      ["That afternoon the King dismisses him and has him arrested. Crowds tear down the symbols of Fascism.",
       "O öğleden sonra Kral onu görevden alıp tutuklatıyor. Kalabalıklar faşizmin simgelerini söküp atıyor."]
    ]),
    shot("city", 12, { skyMode: "red", burn: 1, planes: 2 }, [
      ["24 July–3 August, Operation Gomorrah. On the night of 27–28 July the bombing of Hamburg raises a firestorm.",
       "24 Temmuz–3 Ağustos, Gomora Harekâtı. 27–28 Temmuz gecesi Hamburg'un bombalanması bir ateş fırtınası yaratıyor."],
      ["Hurricane-force winds feed the fire; many die in their cellars. An estimated 34,000–43,000 people are killed.",
       "Kasırga gücündeki rüzgârlar yangını besliyor; pek çok kişi sığınaklarda can veriyor. Tahminen 34.000–43.000 kişi ölüyor."]
    ])
  ] };

  /* ───────────────────────── AUGUST 1943 ───────────────────────── */
  F["1943-08"] = { shots: [
    title("AUGUST 1943", "AĞUSTOS 1943", "The First Salute", "İlk Top Selamı"),
    shot("memorial", 12, { candles: 6, fence: 1 }, [
      ["2 August, Treblinka. Prisoners seize weapons from the camp armoury, set the camp on fire and break out.",
       "2 Ağustos, Treblinka. Tutsaklar kampın cephaneliğinden silah alıyor, kampı ateşe verip kaçıyor."],
      ["Most are hunted down; about seventy survive the war. Some 870,000–925,000 people were murdered at Treblinka.",
       "Çoğu yakalanıyor; yetmiş kadarı savaştan sağ çıkıyor. Treblinka'da 870.000–925.000 kişi öldürülmüştü."]
    ]),
    shot("tanks", 9, { n: 5, dir: 1 }, [
      ["On 5 August Orel and Belgorod are freed, and Moscow fires its first victory salute of the war.",
       "5 Ağustos'ta Orel ve Belgorod kurtarılıyor; Moskova savaşın ilk zafer top atışlarını yapıyor."],
      ["On the 23rd Kharkov is liberated for good.",
       "23'ünde Harkov kesin olarak kurtarılıyor."]
    ]),
    shot("march", 11, { n: 8, mood: "victory", flags: ["us"] }, [
      ["17 August. Patton's troops enter Messina; Sicily has fallen in 38 days.",
       "17 Ağustos. Patton'ın birlikleri Messina'ya giriyor; Sicilya 38 günde düştü."],
      ["But more than 100,000 German and Italian troops have slipped across the strait to the mainland.",
       "Ama 100.000'i aşkın Alman ve İtalyan askeri boğazı geçip anakaraya kaçmayı başardı."]
    ]),
    shot("air", 12, { skyMode: "night", bombers: 5, kind: "bomber", flak: 1 }, [
      ["17–18 August. Nearly 600 RAF bombers strike Peenemünde, where Germany is building its rockets.",
       "17–18 Ağustos. 600'e yakın İngiliz bombardıman uçağı, Alman roketlerinin geliştirildiği Peenemünde'yi vuruyor."],
      ["The V-2 programme is delayed by weeks. Among the dead are hundreds of forced labourers.",
       "V-2 programı haftalarca gecikiyor. Ölenler arasında yüzlerce zorla çalıştırılan işçi de var."]
    ]),
    shot("conf", 10, { n: 3, flags: ["us", "uk"], mood: "formal" }, [
      ["17–24 August, Quebec. Roosevelt and Churchill fix the invasion of France for May 1944.",
       "17–24 Ağustos, Quebec. Roosevelt ve Churchill Fransa çıkarmasını Mayıs 1944'e bağlıyor."],
      ["They also agree to pool their work on the atomic bomb.",
       "Atom bombası çalışmalarını birleştirmeyi de kararlaştırıyorlar."]
    ])
  ] };

  /* ───────────────────────── SEPTEMBER 1943 ───────────────────────── */
  F["1943-09"] = { shots: [
    title("SEPTEMBER 1943", "EYLÜL 1943", "Italy Changes Sides", "İtalya Saf Değiştiriyor"),
    shot("radio", 11, { mic: 1, family: 1 }, [
      ["8 September. The Italian armistice, secretly signed five days earlier, is announced by radio.",
       "8 Eylül. Beş gün önce gizlice imzalanan İtalyan ateşkesi radyodan duyuruluyor."],
      ["EISENHOWER, on the air: “The Italian Government has surrendered its armed forces unconditionally.”",
       "EISENHOWER, radyoda: “İtalyan hükümeti silahlı kuvvetlerini kayıtsız şartsız teslim etmiştir.”"]
    ]),
    shot("landing", 12, { craft: 5, smoke: 1, tracers: 1 }, [
      ["9 September. Allied troops land at Salerno. German counterattacks almost drive them back into the sea.",
       "9 Eylül. Müttefik birlikleri Salerno'ya çıkıyor. Alman karşı saldırıları onları neredeyse denize döküyor."],
      ["Germany disarms the Italian army; hundreds of thousands of Italian soldiers are sent to camps in the Reich.",
       "Almanya İtalyan ordusunu silahsızlandırıyor; yüz binlerce İtalyan askeri Reich'taki kamplara gönderiliyor."]
    ]),
    shot("naval", 12, { ships: 4, types: ["warship", "warship", "warship", "warship"], skyMode: "day", convoy: 1, sink: 1, sinkIdx: 0 }, [
      ["The Italian fleet sails to surrender at Malta. German bombers sink the battleship Roma with a guided bomb; 1,393 men die.",
       "İtalyan filosu teslim olmak üzere Malta'ya gidiyor. Alman uçakları güdümlü bir bombayla Roma zırhlısını batırıyor; 1.393 kişi ölüyor."],
      ["CUNNINGHAM, 11 September: “…the Italian battle fleet now lies at anchor under the guns of the fortress of Malta.”",
       "CUNNINGHAM, 11 Eylül: “…İtalyan savaş filosu şu anda Malta kalesinin toplarının altında demirli yatıyor.”"]
    ]),
    shot("noir", 8, { figure: 1, lamp: 1 }, [
      ["12 September. German glider troops snatch Mussolini from a mountain hotel on the Gran Sasso. Hitler sets him up as a puppet in northern Italy.",
       "12 Eylül. Alman planörcüler Mussolini'yi Gran Sasso'daki bir dağ otelinden kaçırıyor. Hitler onu kuzey İtalya'da kukla bir yönetimin başına getiriyor."]
    ]),
    shot("map", 12, {
        labels: [L(.6, .26, "DNIEPER", "DİNYEPER"), L(.52, .16, "KIEV", "KİEV"), L(.46, .86, "KOS", "İSTANKÖY"),
                 L(.4, .76, "LEROS", "LEROS"), L(.7, .8, "TÜRKİYE", "TÜRKİYE")],
        arrows: [[.9, .3, .66, .26], [.88, .46, .64, .38]], dots: [[.46, .82], [.42, .72]],
        front: [[.62, .06], [.6, .2], [.64, .34], [.66, .5]], compass: 1 }, [
      ["In the East the Red Army races for the Dnieper, reaching it in late September and seizing bridgeheads.",
       "Doğu'da Kızıl Ordu Dinyeper'e koşuyor; eylül sonunda nehre varıp köprübaşları kuruyor."],
      ["In the Aegean, British troops occupy Kos and Leros off the Turkish coast — a gamble that will fail by November.",
       "Ege'de İngilizler, Türkiye kıyısının hemen açığındaki İstanköy'ü ve Leros'u tutuyor — kasımda çökecek bir kumar."]
    ])
  ] };

  /* ───────────────────────── OCTOBER 1943 ───────────────────────── */
  F["1943-10"] = { shots: [
    title("OCTOBER 1943", "EKİM 1943", "Crossings", "Geçişler"),
    shot("city", 9, { skyMode: "day", crowd: 1, flags: ["it"] }, [
      ["27–30 September, Naples. In four days of street fighting the people of Naples rise against the Germans.",
       "27–30 Eylül, Napoli. Napoli halkı dört gün süren sokak çatışmalarıyla Almanlara karşı ayaklanıyor."],
      ["On 1 October Allied troops enter the city.",
       "1 Ekim'de Müttefik birlikleri şehre giriyor."]
    ]),
    shot("naval", 12, { ships: 4, types: ["small", "small", "small", "small"], skyMode: "night", moon: 1, little: 1 }, [
      ["Early October, Denmark. Warned of a round-up, Danes hide their Jewish neighbours and ferry them to Sweden by fishing boat.",
       "Ekim başı, Danimarka. Baskından haberdar olan Danimarkalılar Yahudi komşularını saklayıp balıkçı tekneleriyle İsveç'e geçiriyor."],
      ["Some 7,200 Jews reach safety. Of the roughly 470 caught, most survive Theresienstadt.",
       "7.200 kadar Yahudi güvenli kıyıya ulaşıyor. Yakalanan 470 kadar kişinin çoğu Theresienstadt'tan sağ çıkıyor."]
    ]),
    shot("memorial", 12, { candles: 6, fence: 1 }, [
      ["14 October, Sobibor. Led by Alexander Pechersky and Leon Feldhendler, prisoners kill eleven SS men and break out.",
       "14 Ekim, Sobibor. Aleksandr Peçerski ve Leon Feldhendler önderliğindeki tutsaklar on bir SS'liyi öldürüp kaçıyor."],
      ["Some 300 escape; about fifty live to see liberation. The camp, where 170,000–250,000 people were murdered, is razed.",
       "300 kadarı kaçıyor; elli kadarı kurtuluşu görecek. 170.000–250.000 kişinin öldürüldüğü kamp yerle bir ediliyor."]
    ]),
    shot("air", 10, { skyMode: "day", bombers: 6, fighters: 3, flak: 1, contrails: 1, kind: "bomber" }, [
      ["14 October, Black Thursday. 291 American B-17s raid the ball-bearing plants of Schweinfurt.",
       "14 Ekim, Kara Perşembe. 291 Amerikan B-17'si Schweinfurt'taki bilyalı yatak fabrikalarını vuruyor."],
      ["Sixty are shot down. Unescorted daylight raids deep into Germany are halted.",
       "Altmışı düşürülüyor. Almanya'nın içlerine refakatsiz gündüz akınları durduruluyor."]
    ]),
    shot("noir", 12, { blinds: 1, papers: 1, lamp: 1, figure: 1 }, [
      ["Ankara. Elyesa Bazna, valet to the British ambassador, photographs secret papers from the embassy safe.",
       "Ankara. İngiliz büyükelçisinin uşağı Elyesa Bazna, elçilik kasasındaki gizli belgelerin fotoğrafını çekiyor."],
      ["He sells them to the Germans as “Cicero”. Berlin distrusts them — and pays him mostly in forged pounds.",
       "Belgeleri “Çiçero” adıyla Almanlara satıyor. Berlin kuşkulu — ve ödemeyi çoğunlukla sahte sterlinle yapıyor."]
    ])
  ] };

  /* ───────────────────────── NOVEMBER 1943 ───────────────────────── */
  F["1943-11"] = { shots: [
    title("NOVEMBER 1943", "KASIM 1943", "Three at One Table", "Bir Masada Üç Lider"),
    shot("memorial", 10, { candles: 6, fence: 1 }, [
      ["3–4 November. In “Operation Harvest Festival” the SS shoot some 42,000 Jews at Majdanek, Trawniki and Poniatowa.",
       "3–4 Kasım. “Hasat Bayramı Harekâtı”nda SS, Majdanek, Trawniki ve Poniatowa'da 42.000 kadar Yahudiyi kurşuna diziyor."],
      ["It is among the largest massacres of the Holocaust.",
       "Holokost'un en büyük katliamlarından biri."]
    ]),
    shot("city", 9, { skyMode: "dawn", flags: ["su"] }, [
      ["6 November. The Red Army liberates Kiev, the capital of Soviet Ukraine.",
       "6 Kasım. Kızıl Ordu, Sovyet Ukraynası'nın başkenti Kiev'i kurtarıyor."],
      ["Behind the retreating Germans lies scorched earth — and the ravine of Babi Yar.",
       "Geri çekilen Almanların ardında yakılmış topraklar kalıyor — ve Babi Yar vadisi."]
    ]),
    shot("city", 12, { skyMode: "night", searchlights: 3, burn: 1, bombs: 1, planes: 4, landmark: "brandenburg" }, [
      ["18 November. Bomber Command opens the Battle of Berlin.",
       "18 Kasım. Bombardıman Komutanlığı Berlin Muharebesi'ni başlatıyor."],
      ["HARRIS, to Churchill, 3 November: “We can wreck Berlin from end to end if the USAAF will come in on it… It will cost Germany the war.”",
       "HARRIS, Churchill'e, 3 Kasım: “ABD Hava Kuvvetleri de katılırsa Berlin'i baştan başa yerle bir edebiliriz… Bu, Almanya'ya savaşı kaybettirir.”"]
    ]),
    shot("landing", 12, { craft: 5, tracers: 1, smoke: 1 }, [
      ["20–23 November, Tarawa. At low tide, landing craft ground on the reef; Marines wade hundreds of metres under fire.",
       "20–23 Kasım, Tarawa. Alçak gelgitte çıkarma gemileri resife oturuyor; deniz piyadeleri yüzlerce metre ateş altında suda yürüyor."],
      ["In 76 hours some 1,000 Americans die. Of about 4,700 defenders, fewer than 150 survive.",
       "76 saatte 1.000 kadar Amerikalı ölüyor. 4.700 kadar savunmacıdan 150'den azı sağ kalıyor."]
    ]),
    shot("conf", 12, { n: 3, flags: ["su", "us", "uk"], mood: "formal" }, [
      ["28 November, Tehran. The Big Three meet for the first time.",
       "28 Kasım, Tahran. Üç Büyükler ilk kez bir arada."],
      ["They fix the invasion of France for May 1944.",
       "Fransa çıkarmasını Mayıs 1944'e bağlıyorlar."],
      ["THE TEHRAN DECLARATION: “We came here with hope and determination. We leave here, friends in fact, in spirit and in purpose.”",
       "TAHRAN BİLDİRİSİ: “Buraya umut ve kararlılıkla geldik. Buradan fiilen, ruhen ve amaçta dost olarak ayrılıyoruz.”"]
    ])
  ] };

  /* ───────────────────────── DECEMBER 1943 ───────────────────────── */
  F["1943-12"] = { shots: [
    title("DECEMBER 1943", "ARALIK 1943", "The Long Polar Night", "Uzun Kutup Gecesi"),
    shot("conf", 12, { n: 3, flags: ["us", "tr", "uk"], mood: "formal" }, [
      ["4–6 December, Cairo. İnönü meets Roosevelt and Churchill.",
       "4–6 Aralık, Kahire. İnönü, Roosevelt ve Churchill'le görüşüyor."],
      ["They urge Türkiye into the war; İnönü asks for arms first and stays out.",
       "Türkiye'yi savaşa çağırıyorlar; İnönü önce silah istiyor ve savaş dışı kalıyor."],
      ["The photograph of İnönü seated between Roosevelt and Churchill becomes an emblem of Türkiye's balancing act.",
       "Roosevelt ile Churchill'in arasında oturan İnönü'nün fotoğrafı, Türkiye'nin denge siyasetinin simgesi oluyor."]
    ]),
    shot("naval", 12, { ships: 4, types: ["liner", "liner", "warship", "liner"], skyMode: "night", burnIdx: 1, flash: 1 }, [
      ["2 December, Bari. A German air raid sinks more than a dozen ships in the crowded harbour.",
       "2 Aralık, Bari. Bir Alman hava saldırısı kalabalık limanda ondan fazla gemiyi batırıyor."],
      ["One, the John Harvey, secretly carries mustard gas bombs. Sailors and townspeople are poisoned without knowing why.",
       "Bunlardan John Harvey gizlice hardal gazı bombası taşıyor. Denizciler ve kent halkı neden olduğunu bilmeden zehirleniyor."]
    ]),
    shot("noir", 9, { papers: 1, lamp: 1, figure: 1 }, [
      ["7 December, Tunis. Roosevelt tells Eisenhower who will lead the invasion of France.",
       "7 Aralık, Tunus. Roosevelt, Fransa çıkarmasını kimin yöneteceğini Eisenhower'a söylüyor."],
      ["ROOSEVELT: “Well, Ike, you are going to command Overlord.”",
       "ROOSEVELT: “Pekâlâ Ike, Overlord'a sen komuta edeceksin.”"]
    ]),
    shot("naval", 12, { ships: 3, types: ["warship", "warship", "warship"], skyMode: "night", ice: 1, flash: 1, sink: 1, sinkIdx: 0 }, [
      ["26 December, North Cape. In the polar night, the Scharnhorst sails to strike an Arctic convoy.",
       "26 Aralık, Kuzey Burnu. Kutup gecesinde Scharnhorst bir Arktik konvoyuna saldırmaya çıkıyor."],
      ["Tracked by radar, she is crippled by the Duke of York's guns and finished with torpedoes. Of nearly 2,000 men, 36 survive.",
       "Radarla izlenen gemi, Duke of York'un toplarıyla felç edilip torpidolarla batırılıyor. 2.000'e yakın mürettebattan 36'sı kurtuluyor."]
    ]),
    shot("deck", 10, { guns: 1, crowd: 1 }, [
      ["That night aboard the Duke of York, Admiral Fraser honours the beaten enemy.",
       "O gece Duke of York'ta Amiral Fraser, yenilen düşmanı onurlandırıyor."],
      ["FRASER, to his officers: “…command your ship as gallantly as Scharnhorst was commanded today.”",
       "FRASER, subaylarına: “…geminizi Scharnhorst'un bugün yönetildiği kadar yiğitçe yönetin.”"]
    ])
  ] };
})(window.WW2FILMS);
