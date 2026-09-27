/* The Great War — text for the home, perspectives, films and sources pages. Every field is [English, Turkish]. */
module.exports = {
  site: {
    name: ["The Great War", "Büyük Savaş"],
    tagline: ["1914–1918 · a chronicle in film and record", "1914–1918 · film ve belgelerle bir kronik"],
    nav: { years: ["Years", "Yıllar"], persp: ["Perspectives", "Bakış Açıları"], films: ["The Films", "Filmler"], sources: ["Sources", "Kaynaklar"], home: ["Home", "Ana Sayfa"] },
    footer: [
      "An educational site. Every month is told twice, in a detailed chronicle and in a silent animated film, and every fact was checked against the research ledgers listed on the Sources page. The films are drawn live in your browser; nothing is streamed.",
      "Eğitim amaçlı bir sitedir. Her ay iki kez anlatılır: ayrıntılı bir kronikte ve sessiz bir animasyon filminde. Her bilgi, Kaynaklar sayfasında listelenen araştırma kayıtlarıyla karşılaştırılmıştır. Filmler tarayıcınızda canlı olarak çizilir; hiçbir şey internetten akıtılmaz."
    ],
    playFilm: ["Play the film", "Filmi oynat"],
    filmKick: ["The month in film", "Ayın filmi"],
    parts: ["parts", "bölüm"],
    subsNote: ["Silent film with subtitles in English and Turkish. Every line names its speaker; ⁘ marks words quoted from documents.", "İngilizce ve Türkçe altyazılı sessiz film. Her satırda konuşanın adı yazar; ⁘ işareti belgelerden alıntılanan sözleri gösterir."],
    filmSoon: ["This month's film is being prepared.", "Bu ayın filmi hazırlanıyor."],
    keyFigures: ["Key figures", "Önemli rakamlar"],
    diaryTitle: ["War Diary", "Harp Ceridesi"],
    diaryForm: ["Army Form C. 2118 · War Diary or Intelligence Summary", "Ordu Formu C. 2118 · Harp Ceridesi veya İstihbarat Özeti"],
    diaryCols: [["Place", "Date", "Hour", "Summary of events and information", "Remarks"], ["Yer", "Tarih", "Saat", "Olayların ve bilgilerin özeti", "Açıklamalar"]],
    ottoman: ["The Ottoman front", "Osmanlı cephesi"],
    voices: ["What historians say", "Tarihçiler ne diyor"],
    myth: ["Myth", "Efsane"], record: ["The record", "Kayıt"],
    verdicts: { false: ["False", "Yanlış"], legend: ["Legend", "Efsane"], disputed: ["Disputed", "Tartışmalı"], partly: ["Partly true", "Kısmen doğru"], true: ["True", "Doğru"], misleading: ["Misleading", "Yanıltıcı"], exaggerated: ["Exaggerated", "Abartılı"] },
    sources: ["Sources for this month", "Bu ayın kaynakları"],
    folio: ["Folio", "Varak"], of: ["of", "/"],
    monthsLabel: ["Months", "Aylar"],
    prevYear: ["Previous year", "Önceki yıl"], nextYear: ["Next year", "Sonraki yıl"],
    quote: ["Quotation", "Alıntı"], para: ["Paraphrase", "Özet"],
    rel: { primary: ["own text", "kendi metni"], reported: ["reported", "aktarılan"], weak: ["unverified", "doğrulanmamış"], unreviewed: ["not reviewed", "incelenmedi"] }
  },

  home: {
    title: ["The Great War", "Büyük Savaş"],
    kicker: ["1914–1918 · month by month", "1914–1918 · ay ay"],
    lede: ["Fifty-four months, from the shots at Sarajevo to the eleventh hour of the eleventh month. Every month is told in detail, and every month has its own animated film.",
      "Saraybosna'daki kurşunlardan on birinci ayın on birinci saatine elli dört ay. Her ay ayrıntılarıyla anlatılıyor ve her ayın kendi animasyon filmi var."],
    ctaStart: ["Begin in June 1914", "Haziran 1914'ten başla"],
    ctaFilms: ["How the films were made", "Filmler nasıl yapıldı"],
    howTitle: ["How to read this site", "Bu site nasıl okunur"],
    how: [
      [["Choose a year", "Five year pages hold every month from June 1914 to November 1918, and an epilogue on the peace treaties."],
        ["Bir yıl seçin", "Beş yıl sayfası, Haziran 1914'ten Kasım 1918'e kadar her ayı ve barış antlaşmalarını anlatan bir sonsözü içerir."]],
      [["Press play", "Each month opens with a silent animated film in two or three parts, each at least two minutes long. The subtitles name every speaker; words taken from documents are marked ⁘."],
        ["Oynat'a basın", "Her ay, her biri en az iki dakikalık iki ya da üç bölümden oluşan sessiz bir animasyon filmiyle açılır. Altyazılar her konuşanın adını verir; belgelerden alınan sözler ⁘ ile işaretlidir."]],
      [["Read the record", "Below the film: the month's full story, a War Diary of dated events, the Ottoman front, what historians say, and myths set against the record."],
        ["Kaydı okuyun", "Filmin altında: ayın bütün hikâyesi, tarihli olaylardan oluşan bir Harp Ceridesi, Osmanlı cephesi, tarihçilerin görüşleri ve kayıtla karşılaştırılan efsaneler."]],
      [["Switch language", "EN / TR in the top bar changes the whole site, the films included, at any moment."],
        ["Dili değiştirin", "Üst çubuktaki EN / TR düğmesi filmler dahil bütün siteyi istediğiniz an değiştirir."]]
    ],
    yearsTitle: ["The five years", "Beş yıl"],
    causesTitle: ["Why did it happen?", "Neden oldu?"],
    causesLede: ["No single cause explains the war. Historians weigh long-term pressures against the choices of a few dozen people in July 1914.",
      "Savaşı tek bir neden açıklamaz. Tarihçiler uzun vadeli baskıları, Temmuz 1914'te birkaç düzine insanın verdiği kararlarla birlikte tartar."],
    causes: [
      [["Two armed blocs", "The Triple Alliance of Germany, Austria-Hungary and Italy (1882) faced the Franco-Russian alliance (1894), which Britain joined in looser 'ententes' in 1904 and 1907. The alliances did not make war automatic, as Italy's neutrality in 1914 showed, but they turned a local quarrel into a continental one."],
        ["İki silahlı blok", "Almanya, Avusturya-Macaristan ve İtalya'nın Üçlü İttifakı (1882), Britanya'nın 1904 ve 1907'de daha gevşek 'anlaşmalarla' katıldığı Fransız-Rus ittifakının (1894) karşısında duruyordu. İttifaklar savaşı otomatik hâle getirmedi (İtalya'nın 1914'teki tarafsızlığı bunu gösterir) ama yerel bir kavgayı kıta çapında bir çatışmaya dönüştürdü."]],
      [["Arms and timetables", "A naval race between Britain and Germany and ever-larger conscript armies bred fear. War plans such as Germany's, which required marching through Belgium to beat France before Russia was ready, left diplomats very little time once mobilisation began."],
        ["Silahlar ve çizelgeler", "Britanya ile Almanya arasındaki deniz silahlanma yarışı ve giderek büyüyen zorunlu askerlik orduları korkuyu besledi. Almanya'nınki gibi savaş planları, Rusya hazır olmadan Fransa'yı yenmek için Belçika'dan geçmeyi gerektiriyordu; seferberlik başlayınca diplomatlara çok az zaman kaldı."]],
      [["Empires and rivalries", "Colonial crises over Morocco (1905, 1911) and competition in Africa and Asia hardened suspicion between the powers, above all between Germany on one side and Britain and France on the other."],
        ["İmparatorluklar ve rekabet", "Fas üzerindeki sömürge krizleri (1905, 1911) ve Afrika ile Asya'daki rekabet, güçler arasındaki, özellikle bir yanda Almanya ile öbür yanda Britanya ve Fransa arasındaki güvensizliği derinleştirdi."]],
      [["Nationalism", "Nationalist movements shook the multinational empires. South Slav nationalism, inspired by an enlarged Serbia, threatened Austria-Hungary; in Vienna many came to see war with Serbia as the only cure."],
        ["Milliyetçilik", "Milliyetçi hareketler çok uluslu imparatorlukları sarstı. Büyüyen Sırbistan'dan ilham alan Güney Slav milliyetçiliği Avusturya-Macaristan'ı tehdit ediyordu; Viyana'da birçok kişi tek çarenin Sırbistan'la savaş olduğunu düşünmeye başladı."]],
      [["The Eastern Question", "The Ottoman Empire's retreat from the Balkans, completed in the wars of 1912–13, left a vacuum the powers fought over. Russia coveted the Straits; Austria-Hungary feared Serbia; the Ottomans feared partition and looked for a protector."],
        ["Şark Meselesi", "Osmanlı Devleti'nin 1912–13 savaşlarıyla tamamlanan Balkanlardan çekilişi, büyük güçlerin üzerinde çekiştiği bir boşluk bıraktı. Rusya Boğazlar'da gözünü dikmişti; Avusturya-Macaristan Sırbistan'dan korkuyordu; Osmanlılar ise paylaşılmaktan korkup bir hami arıyordu."]],
      [["Thirty-seven days of decisions", "Between the assassination on 28 June and Britain's entry on 4 August, leaders in Vienna, Berlin, St Petersburg, Paris and London made choices that could have gone differently. Most historians now stress shared, if unequal, responsibility."],
        ["Otuz yedi günlük kararlar", "28 Haziran'daki suikast ile Britanya'nın 4 Ağustos'ta savaşa girişi arasında Viyana, Berlin, Petersburg, Paris ve Londra'daki liderler başka türlü de olabilecek kararlar verdi. Bugün tarihçilerin çoğu, eşit olmasa da ortak bir sorumluluğun altını çizer."]]
    ],
    sidesTitle: ["Who fought whom", "Kim kimle savaştı"],
    sides: [
      [["The Central Powers", "Germany · Austria-Hungary · the Ottoman Empire (from October 1914) · Bulgaria (from October 1915)"],
        ["İttifak Devletleri", "Almanya · Avusturya-Macaristan · Osmanlı Devleti (Ekim 1914'ten itibaren) · Bulgaristan (Ekim 1915'ten itibaren)"]],
      [["The Allies (Entente)", "France · Russia (until 1917–18) · Britain and its empire · Serbia · Belgium · Montenegro · Japan (1914) · Italy (1915) · Portugal and Romania (1916) · the United States as an 'associated power', and Greece (1917) · and others"],
        ["İtilaf Devletleri", "Fransa · Rusya (1917–18'e kadar) · Britanya ve imparatorluğu · Sırbistan · Belçika · Karadağ · Japonya (1914) · İtalya (1915) · Portekiz ve Romanya (1916) · 'ortak devlet' olarak ABD ve Yunanistan (1917) · ve diğerleri"]]
    ],
    numbersTitle: ["The war in numbers", "Rakamlarla savaş"],
    numbersNote: ["Figures are rounded ranges from the standard literature; counts differ between sources and methods.", "Rakamlar standart literatürden alınmış yuvarlak aralıklardır; sayılar kaynağa ve yönteme göre değişir."],
    numbers: [
      { v: "≈65–70 m", l: ["men mobilised by all the belligerents", "tüm savaşan devletlerin seferber ettiği asker"] },
      { v: "≈9–11 m", l: ["soldiers killed or dead of wounds and disease", "ölen ya da yaralanma ve hastalıktan hayatını kaybeden asker"] },
      { v: "≈6–10 m", l: ["civilians dead from violence, famine and disease (estimates vary widely)", "şiddet, kıtlık ve hastalıktan ölen sivil (tahminler çok değişir)"] },
      { v: "≈770,000", l: ["Ottoman soldiers dead, most of them from disease (Erickson)", "çoğu hastalıktan ölen Osmanlı askeri (Erickson)"] },
      { v: "1,567", l: ["days from Austria-Hungary's declaration of war (28 July 1914) to the Armistice (11 November 1918)", "Avusturya-Macaristan'ın savaş ilanından (28 Temmuz 1914) Mütareke'ye (11 Kasım 1918) kadar geçen gün"] },
      { v: "4", l: ["empires that did not survive: German, Austro-Hungarian, Russian and Ottoman", "yıkılan imparatorluk: Alman, Avusturya-Macaristan, Rus ve Osmanlı"] }
    ],
    verifyTitle: ["How this site was checked", "Bu site nasıl doğrulandı"],
    verify: [
      ["Before a line was written, eight research sheets were compiled, one for each year plus myths, the Turkish perspectives and the film style. Every claim carries a status: checked against a named source, not yet checked, or corrected. Quotations are graded as documented (the text survives), attributed (a witness or memoir reports it) or legend.",
        "The research ledgers list LEDGER_ROWS source records, LEDGER_UNIQUE of them distinct web addresses, from 1914-1918-online, national archives and libraries, museum collections, academic journals and newspapers of 1918–19. They are complemented by the standard histories named on each page. The ledgers are published in full on the Sources page.",
        "We are open about the limits. A cap on web searches and a network filter meant that much of the checking relied on search-result extracts rather than full pages, and some items could not be confirmed. Such items are worded cautiously, marked as disputed, or left out; nothing unverified is presented as fact."],
      ["Tek satır yazılmadan önce sekiz araştırma dosyası hazırlandı: her yıl için birer dosya ile efsaneler, Türk bakış açıları ve film üslubu. Her bilginin bir durumu var: adı verilen bir kaynakla doğrulandı, henüz doğrulanmadı ya da düzeltildi. Alıntılar derecelendirildi: belgelenmiş (metin günümüze ulaşmış), atfedilen (bir tanık ya da anı aktarıyor) veya efsane.",
        "Araştırma kayıtları LEDGER_ROWS kaynak kaydı içeriyor; bunların LEDGER_UNIQUE tanesi birbirinden farklı web adresleri: 1914-1918-online, ulusal arşivler ve kütüphaneler, müze koleksiyonları, akademik dergiler ve 1918–19 gazeteleri. Bunlar, her sayfada adı verilen standart tarih kitaplarıyla tamamlanıyor. Kayıtların tamamı Kaynaklar sayfasında yayımlanıyor.",
        "Sınırları da açıkça belirtiyoruz. Web aramalarındaki bir üst sınır ve bir ağ filtresi yüzünden doğrulamanın büyük bölümü tam sayfalar yerine arama sonucu alıntılarına dayandı; bazı bilgiler teyit edilemedi. Bu tür bilgiler temkinli bir dille yazıldı, tartışmalı olarak işaretlendi ya da çıkarıldı; doğrulanmamış hiçbir şey kesin bilgi gibi sunulmadı."]
    ],
    perspTitle: ["Two Turkish voices", "İki Türk sesi"],
    perspText: ["What did İlber Ortaylı say about Enver, Sarıkamış, Çanakkale, Kut and Mudros? And why can we not yet quote Celâl Şengör on the war? The Perspectives page sets out every statement we found, graded by how reliable its source is.",
      "İlber Ortaylı Enver, Sarıkamış, Çanakkale, Kût ve Mondros hakkında ne dedi? Celâl Şengör'ün savaş hakkındaki sözlerini neden henüz aktaramıyoruz? Bakış Açıları sayfası bulduğumuz her ifadeyi, kaynağının güvenilirliğine göre derecelendirerek sunuyor."],
    perspCta: ["Read the perspectives", "Bakış açılarını okuyun"]
  },

  persp: {
    title: ["Perspectives", "Bakış Açıları"],
    lede: ["How Turkish scholars and the world's historians read the war, with every statement graded by how firmly we could source it.",
      "Türk bilim insanları ve dünya tarihçileri savaşı nasıl okuyor: her ifade, kaynağının ne kadar sağlam olduğuna göre derecelendirildi."],
    gradeTitle: ["How to read the grades", "Dereceler nasıl okunur"],
    grades: [
      [["Own text", "A column, article or book by the scholar. Quoted words were returned verbatim for that page."], ["Kendi metni", "Bilim insanının kendi köşe yazısı, makalesi ya da kitabı. Alıntılanan sözler o sayfa için birebir döndü."]],
      [["Reported", "A reputable outlet quoting the scholar, often in a headline. Headlines may condense the words."], ["Aktarılan", "Saygın bir yayın organının, çoğu zaman başlıkta, bilim insanından aktarması. Başlıklar sözleri kısaltmış olabilir."]],
      [["Unverified", "Circulating quotations, fan accounts or summaries only. Shown so that readers know they are not confirmed."], ["Doğrulanmamış", "Dolaşımdaki alıntılar, hayran hesapları ya da yalnızca özetler. Okur teyit edilmediklerini bilsin diye gösterilir."]]
    ],
    ortaylıTitle: ["Prof. İlber Ortaylı", "Prof. Dr. İlber Ortaylı"],
    ortaylıIntro: ["İlber Ortaylı (b. 1947) is one of Turkey's best-known historians of the late Ottoman Empire, a former director of the Topkapı Palace Museum and a prolific columnist. We traced 25 of his statements on the war years; the most relevant are below.",
      "İlber Ortaylı (d. 1947), Türkiye'nin geç dönem Osmanlı tarihi üzerine en tanınmış tarihçilerinden biri, Topkapı Sarayı Müzesi'nin eski müdürü ve üretken bir köşe yazarıdır. Savaş yıllarına dair 25 ifadesinin izini sürdük; en ilgili olanlar aşağıda."],
    ortaylı: [
      { topic: ["Enver Pasha", "Enver Paşa"], rel: "primary", kind: "quote", date: "5 Aug 2018", venue: "Hürriyet, “Doğrusuyla yanlışıyla Enver Paşa”", url: "https://www.hurriyet.com.tr/yazarlar/ilber-ortayli/dogrusuyla-yanlisiyla-enver-pasa-40918443",
        tr: "Hayatındaki hata, üstün görünenin içindeki zaafı görüp tenkitçi gözle arayıp bulamamasıdır.",
        en: "“The mistake of his life was that he could not see the weakness inside what looked superior, nor look for it with a critical eye and find it.”" },
      { topic: ["Entering the war", "Savaşa giriş"], rel: "primary", kind: "title", date: "c. 2020–21", venue: "Hürriyet column", url: "https://www.hurriyet.com.tr/yazarlar/ilber-ortayli/birinci-dunya-savasina-girisimizden-evvelki-ak-l-ses-ismet-pasa-41710568",
        tr: "Birinci Dünya Savaşı'na girişimizden evvelki akîl ses: İsmet Paşa",
        en: "Column title: “The wise voice before our entry into the First World War: İsmet Pasha.” In summary, the column says İsmet argued against the German alliance and against entering the war, doubting German military power after the Marne." },
      { topic: ["Sarıkamış", "Sarıkamış"], rel: "primary", kind: "summary", date: "c. 2022", venue: "Hürriyet, “Rumeli'den Asya'ya Enver Paşa”", url: "https://www.hurriyet.com.tr/yazarlar/ilber-ortayli/rumeliden-asyaya-enver-pasa-42114004",
        tr: "Özet: Sarıkamış harekâtı bir felakete dönüştü; bölgenin 'Kış Generali' Osmanlı askerine Rus generallerinden çok daha fazla zarar verdi; askerler savaşmadan donmadı; Çanakkale'de işleyen ikmal sistemi Sarıkamış'ta hiç yoktu.",
        en: "Summary: the Sarıkamış operation turned into a disaster; the region's “General Winter” harmed Ottoman soldiers far more than the Russian generals did; the men did not simply freeze without fighting; the supply system that worked at Çanakkale was wholly missing at Sarıkamış." },
      { topic: ["Sarıkamış and Çanakkale", "Sarıkamış ve Çanakkale"], rel: "weak", kind: "quote", date: "2013", venue: "X, fan account @ilberortayligsu", url: "https://x.com/ilberortayligsu/status/370565697543213056",
        tr: "Sarıkamış stratejik bir hatadır. Öbür yandan Çanakkale de başarılı bir savunmadır. Unutmayalım; ikisinde de Enver Paşa komutan.",
        en: "“Sarıkamış is a strategic error. Çanakkale, on the other hand, is a successful defence. Let us not forget: Enver Pasha was the commander in both.” Circulated by a fan account; no primary source found. Enver held supreme command; the field commander at Gallipoli was Liman von Sanders." },
      { topic: ["Çanakkale", "Çanakkale"], rel: "reported", kind: "title", date: "", venue: "Sözcü; Hürriyet news", url: "https://www.sozcu.com.tr/ilber-ortayli-canakkale-savasi-cok-kanli-ve-fedakar-bir-savastir-wp7020591",
        tr: "Çanakkale Savaşı, çok kanlı ve fedakâr bir savaştır.",
        en: "Headline quoting him: “The Battle of Çanakkale is a very bloody war of great self-sacrifice.”" },
      { topic: ["Çanakkale", "Çanakkale"], rel: "reported", kind: "title", date: "", venue: "Diken", url: "https://www.diken.com.tr/ilber-ortayli-canakkale-sadece-turkiyenin-degil-butun-eski-dunyanin-savas-alanidir/",
        tr: "Çanakkale sadece Türkiye'nin değil bütün eski dünyanın savaş alanıdır.",
        en: "Headline quoting him: “Çanakkale is the battlefield not only of Turkey but of the whole Old World.”" },
      { topic: ["Kut al-Amara", "Kût'ül-Amâre"], rel: "primary", kind: "title", date: "April 2016", venue: "Hürriyet, “Kûtu'l Amâre Zaferi”; T24", url: "https://www.hurriyet.com.tr/yazarlar/ilber-ortayli/k-tul-amare-zaferi-40093645",
        tr: "Muhafazakârlık, tarihi verileri yorumlarken maskaralık yapmak değil.",
        en: "Headline quoting him: “Being conservative does not mean clowning around when interpreting historical data.” In summary, he calls Kut a victory of young Ottoman commanders, credits the operational plan to Colonel Nureddin rather than to Halil, and warns against mythologising it." },
      { topic: ["Mudros", "Mondros"], rel: "primary", kind: "title", date: "2023", venue: "Hürriyet column", url: "https://www.hurriyet.com.tr/yazarlar/ilber-ortayli/tarihimizin-en-kara-mutarekesi-mondros-42338660",
        tr: "Tarihimizin en kara mütarekesi: Mondros",
        en: "Column title: “The blackest armistice in our history: Mudros.” In summary, the armistice drove the empire out of Europe, handed the Straits to Allied control and reduced it to a limited territory in Asia Minor." },
      { topic: ["From Mudros to Lausanne", "Mondros'tan Lozan'a"], rel: "primary", kind: "title", date: "c. 2019", venue: "Hürriyet column", url: "https://www.hurriyet.com.tr/yazarlar/ilber-ortayli/ben-buraya-mudanyadan-geldim-41286444",
        tr: "Ben buraya Mudanya'dan geldim",
        en: "Column title quoting İsmet Pasha's reply at Lausanne when Lord Curzon invoked the terms of Mudros: “I came here from Mudanya.” The Mudanya armistice of 1922 had superseded Mudros." }
    ],
    contestedTitle: ["1915: where his view is contested", "1915: görüşünün tartışıldığı yer"],
    contested: [
      ["Ortaylı rejects the term “genocide” for the fate of the Ottoman Armenians in 1915–16, a position that matches that of the Turkish state. Reacting in 2016 to the German Bundestag's resolution, he wrote that “no one in Turkish history deserves this accusation” (own text, Hürriyet), and in 2021 he said that “genocide is a grave crime, and the word is not so easily uttered” (reported by NTV, Hürriyet and T24).",
        "Most historians of the period and scholars of genocide, including Turkish-born historians such as Taner Akçam, use the term, as do many parliaments and governments. Ortaylı's reading is therefore one side of a contested question, not settled fact. The month pages of 1915–16 set out the documented events: the arrests of 24 April 1915, the deportation law of 27 May, the death marches and massacres, and the scale estimated by historians."],
      ["Ortaylı, 1915–16'da Osmanlı Ermenilerinin yaşadıkları için “soykırım” terimini reddeder; bu tutum Türk devletinin tutumuyla örtüşür. 2016'da Alman Federal Meclisi'nin kararına tepki olarak “Türkiye tarihinde hiç kimse bu suçlamayı hak etmiyor” diye yazmış (kendi metni, Hürriyet), 2021'de de “soykırım ağır bir suçtur ve telaffuz edilmesi de öyle kolay değildir” demiştir (NTV, Hürriyet ve T24'ün aktarımı).",
        "Dönemin tarihçilerinin ve soykırım araştırmacılarının çoğu, aralarında Taner Akçam gibi Türkiye doğumlu tarihçiler de olmak üzere, bu terimi kullanır; pek çok parlamento ve hükümet de öyle. Dolayısıyla Ortaylı'nın yorumu kesinleşmiş bir gerçek değil, tartışmalı bir sorunun bir tarafıdır. 1915–16 ay sayfaları belgelenmiş olayları ortaya koyar: 24 Nisan 1915 tutuklamaları, 27 Mayıs tehcir kanunu, ölüm yürüyüşleri ve katliamlar ve tarihçilerin tahmin ettiği boyut."]
    ],
    overallTitle: ["His overall reading", "Genel yorumu"],
    overall: [
      "On the evidence gathered, Ortaylı treats the war as the terminal crisis of the empire, led by a young and over-confident Unionist command. He judges Enver “with his rights and wrongs”, presents İsmet's early doubts about Germany as the wise voice, calls Sarıkamış a disaster made worse by winter and the absence of supply, honours Çanakkale and Kut as the achievements of self-sacrificing soldiers and young commanders while warning against mythologising them, and calls Mudros the blackest armistice in Turkish history, from which the resistance in Ankara and the Republic grew. This summary is ours, drawn only from the items above.",
      "Toplanan kanıtlara göre Ortaylı savaşı, genç ve kendine aşırı güvenen İttihatçı kadronun yönettiği imparatorluğun son krizi olarak görür. Enver'i “doğrusuyla yanlışıyla” değerlendirir, İsmet'in Almanya'ya dair erken kuşkularını akıllı ses olarak sunar, Sarıkamış'ı kışın ve ikmal eksikliğinin büyüttüğü bir felaket olarak tanımlar, Çanakkale ve Kût'u fedakâr askerlerin ve genç komutanların başarısı olarak yüceltirken onları efsaneleştirmeye karşı uyarır ve Mondros'u Türk tarihinin en kara mütarekesi, Ankara'daki direnişin ve Cumhuriyet'in doğduğu dönüm noktası olarak görür. Bu özet bize aittir ve yalnızca yukarıdaki maddelere dayanır."
    ],
    sengorTitle: ["Prof. A. M. Celâl Şengör", "Prof. Dr. A. M. Celâl Şengör"],
    sengor: [
      ["Celâl Şengör (b. 1955) is a geologist at Istanbul Technical University and one of Turkey's best-known public intellectuals; his lectures and interviews range from earth science to history and Atatürk.",
        "This page was meant to present his talks and writings on the First World War. We found no text of his devoted to the war whose wording we could check against a transcript or the original, so none of the items below is a verified quotation. Each is graded by how we know it."],
      ["Celâl Şengör (d. 1955), İstanbul Teknik Üniversitesi'nde jeoloji profesörü ve Türkiye'nin en tanınmış kamusal aydınlarından biridir; konferans ve söyleşileri yer biliminden tarihe ve Atatürk'e uzanır.",
        "Bu sayfada onun Birinci Dünya Savaşı üzerine konuşma ve yazılarına yer verilmesi amaçlanmıştı. Savaşa ayrılmış ve sözlerini bir dökümle ya da aslıyla karşılaştırabildiğimiz bir metnini bulamadık; bu yüzden aşağıdaki maddelerin hiçbiri doğrulanmış bir alıntı değildir. Her biri, onu nereden bildiğimize göre derecelendirilmiştir."]
    ],
    sengorItems: [
      { kind: ["Talk", "Konuşma"], date: "18 Mar 2024", rel: "reported", t: ["Gallipoli, 1915, and the book that answered defeat", "Çanakkale 1915 ve yenilgiye cevap veren kitap"],
        p: ["At TED Çanakkale Koleji, on the 109th anniversary of the naval victory of 18 March 1915, he spoke to students on “Çanakkale 1915, Atatürk and the Republic”. According to the local press, he explained the “spirit of Çanakkale” through Mustafa Kemal's short book Zabit ve Kumandan ile Hasbihal, written in 1914 and published in 1918: after the Balkan defeat his friend Nuri (later Conker) had written that the army was finished, and Mustafa Kemal answered, in effect, “No, it is not so.” Known from press summaries; the recording was not checked.",
          "18 Mart 1915 deniz zaferinin 109. yıl dönümünde TED Çanakkale Koleji'nde öğrencilere “Çanakkale 1915, Atatürk ve Cumhuriyet” başlıklı bir konuşma yaptı. Yerel basına göre “Çanakkale ruhunu”, Mustafa Kemal'in 1914'te yazdığı ve 1918'de yayımlanan Zabit ve Kumandan ile Hasbihal adlı küçük kitabı üzerinden anlattı: Balkan yenilgisinden sonra arkadaşı Nuri (Conker) ordunun bittiğini yazmış, Mustafa Kemal ise özetle “Hayır, öyle değil” diye karşılık vermişti. Basın özetlerinden biliniyor; kayıt kontrol edilmedi."],
        venue: "Çanakkale Boğaz Gazetesi · ÇanakkaleTV", url: "https://www.canakkaletv.com.tr/ted-canakkale-koleji-nde-canakkale-ruhu/34016/" },
      { kind: ["Book", "Kitap"], date: "2014", rel: "primary", t: ["Dahi Diktatör", "Dahi Diktatör"],
        p: ["An essay on Mustafa Kemal as a reformer and on the place of reason in government. Descriptions of the book say it also treats him as the commander at Anafartalar in 1915. It is his own text but not a history of the war, and we have not checked the passages ourselves.",
          "Mustafa Kemal'i bir reformcu olarak ve aklın yönetimdeki yerini ele alan bir deneme. Kitabın tanıtımlarına göre 1915'te Anafartalar'daki komutan Mustafa Kemal'e de yer veriyor. Kendi metnidir ama bir savaş tarihi değildir; ilgili bölümleri kendimiz kontrol etmedik."],
        venue: "1000Kitap", url: "https://1000kitap.com/kitap/dahi-diktator--23453" },
      { kind: ["Background", "Arka plan"], date: "Dec 2019", rel: "reported", t: ["“The lowest point of Turkish history”", "“Türk tarihinin en alt noktası”"],
        p: ["In a filmed conversation with students in Azerbaijan, published by T24, he said that in his opinion the Ottoman state was the lowest point of Turkish history, arguing that the Ottomans had neglected education. The remark was widely reported and strongly criticised. We include it because it shows how he reads the empire's end, not as a judgement on the war itself.",
          "T24'ün yayımladığı, Azerbaycan'da öğrencilerle yapılmış bir söyleşide, kendi kanaatince Osmanlı Devleti'nin Türk tarihinin en alt noktası olduğunu söyledi ve Osmanlıların eğitime önem vermediğini savundu. Söz geniş yankı uyandırdı ve sert eleştirildi. Savaş hakkında bir yargı olarak değil, imparatorluğun sonunu nasıl okuduğunu gösterdiği için aktarıyoruz."],
        venue: "T24 (video)", url: "https://t24.com.tr/video/prof-dr-celal-sengor-en-cahil-turkler-musluman-turklerdir-osmanli-devleti-turk-tarihinin-en-alt-noktasidir,24918" },
      { kind: ["Programme", "Program"], date: "May 2023", rel: "unreviewed", t: ["“What if the Ottoman Empire had not collapsed?”", "“Osmanlı İmparatorluğu Yıkılmasaydı?”"],
        p: ["An episode of his KAFA TV series Olmasaydı Ne Olurdu?, on the collapse of the empire. Found, but not yet reviewed, so nothing from it is used on this site.",
          "KAFA TV'deki Olmasaydı Ne Olurdu? dizisinin imparatorluğun çöküşünü ele alan bölümü. Bulundu ama henüz incelenmedi; bu yüzden sitede ondan hiçbir şey kullanılmıyor."],
        venue: "KAFA TV (YouTube)", url: "https://www.youtube.com/watch?v=V8ry57t88Xs" }
    ],
    sengorNotUsed: ["Not used: video clips and social-media posts circulating under his name whose date and context we could not establish.",
      "Kullanılmadı: tarihi ve bağlamı belirlenemeyen, onun adıyla dolaşan video kesitleri ve sosyal medya paylaşımları."],
    debateTitle: ["The historians' debate", "Tarihçilerin tartışması"],
    debate: [
      { who: "Fritz Fischer", work: "Griff nach der Weltmacht (1961)", t: ["Germany's bid for power", "Almanya'nın güç arayışı"], p: ["Fischer argued that Germany's leaders sought European hegemony and bore the main responsibility for the war. His book set off the long 'Fischer controversy' in German history.", "Fischer, Alman liderlerinin Avrupa'da hegemonya peşinde olduğunu ve savaşın başlıca sorumluluğunu taşıdığını savundu. Kitabı, Alman tarih yazımında uzun sürecek 'Fischer tartışmasını' başlattı."] },
      { who: "Christopher Clark", work: "The Sleepwalkers (2012)", t: ["Shared responsibility", "Ortak sorumluluk"], p: ["Clark describes a crisis in which every capital made fateful choices, with Serbia, Russia and France also carrying responsibility: the outbreak was 'a tragedy, not a crime'.", "Clark, her başkentin kader belirleyici kararlar verdiği, Sırbistan, Rusya ve Fransa'nın da sorumluluk taşıdığı bir kriz anlatır: savaşın patlaması 'bir suç değil, bir trajediydi'."] },
      { who: "Margaret MacMillan", work: "The War That Ended Peace (2013)", t: ["Choices, not destiny", "Kader değil, seçimler"], p: ["MacMillan traces how Europe's long peace wore away, but insists that war in 1914 was never inevitable: there are always choices.", "MacMillan Avrupa'nın uzun barışının nasıl aşındığını izler, ancak 1914'te savaşın hiçbir zaman kaçınılmaz olmadığında ısrar eder: her zaman seçenekler vardır."] },
      { who: "Hew Strachan", work: "The First World War: To Arms (2001)", t: ["A truly global war", "Gerçekten küresel bir savaş"], p: ["Strachan shows the war as global from the start, fought for ideas as well as interests, with the Ottoman, African and naval fronts integral to it.", "Strachan savaşı en başından küresel, çıkarlar kadar fikirler için de yapılan bir savaş olarak gösterir; Osmanlı, Afrika ve deniz cepheleri onun ayrılmaz parçalarıdır."] },
      { who: "Sean McMeekin", work: "The Russian Origins of the First World War (2011)", t: ["Russia and the Straits", "Rusya ve Boğazlar"], p: ["McMeekin stresses Russia's early mobilisation and its designs on Constantinople and the Straits as drivers of the crisis.", "McMeekin, krizi yönlendiren etkenler olarak Rusya'nın erken seferberliğini ve İstanbul ile Boğazlar üzerindeki emellerini vurgular."] },
      { who: "Mustafa Aksakal", work: "The Ottoman Road to War in 1914 (2008)", t: ["Why the Ottomans joined", "Osmanlılar neden katıldı"], p: ["Aksakal shows Ottoman leaders seeking any great-power ally to escape isolation and partition after the Balkan Wars; the German alliance was a gamble for survival, not merely Enver's adventure.", "Aksakal, Osmanlı yöneticilerinin Balkan Savaşları'ndan sonra yalnızlıktan ve paylaşılmaktan kurtulmak için herhangi bir büyük güç müttefiki aradığını gösterir; Alman ittifakı yalnızca Enver'in macerası değil, bir hayatta kalma kumarıydı."] },
      { who: "Eugene Rogan", work: "The Fall of the Ottomans (2015)", t: ["The Middle East at war", "Savaştaki Orta Doğu"], p: ["Rogan puts the Ottoman fronts at the centre of the war's story, from Gallipoli and Kut to the Arab Revolt, and describes the Armenian genocide as part of it.", "Rogan, Çanakkale ve Kût'tan Arap İsyanı'na kadar Osmanlı cephelerini savaşın hikâyesinin merkezine koyar ve Ermeni soykırımını bu hikâyenin bir parçası olarak anlatır."] },
      { who: "Edward J. Erickson", work: "Ordered to Die (2001)", t: ["The Ottoman army re-assessed", "Osmanlı ordusu yeniden değerlendiriliyor"], p: ["Using Turkish archives, Erickson argues that the Ottoman army fought far better than its reputation, and counts about 770,000 dead, most of them from disease.", "Türk arşivlerini kullanan Erickson, Osmanlı ordusunun ününden çok daha iyi savaştığını savunur ve çoğu hastalıktan olmak üzere yaklaşık 770.000 ölü sayar."] },
      { who: "The 1915 debate", work: "Akçam, Suny, Kévorkian · Lewy, McCarthy", t: ["Naming 1915", "1915'i adlandırmak"], p: ["Most historians of the Ottoman Armenians (among them Taner Akçam, Ronald Suny and Raymond Kévorkian) conclude that the deportations and massacres constituted genocide. A minority, including Guenter Lewy and Justin McCarthy, and the Turkish state reject the term, stressing wartime relocation, rebellion and mutual violence.", "Osmanlı Ermenileri üzerine çalışan tarihçilerin çoğu (aralarında Taner Akçam, Ronald Suny ve Raymond Kévorkian) tehcir ve katliamların soykırım teşkil ettiği sonucuna varır. Guenter Lewy ve Justin McCarthy gibi bir azınlık ile Türk devleti ise savaş zamanı yer değiştirmeyi, isyanı ve karşılıklı şiddeti vurgulayarak bu terimi reddeder."] }
    ]
  },

  films: {
    title: ["The Films", "Filmler"],
    lede: ["Fifty-five silent films, one for every month and one for the peace, drawn live in your browser in the dark, rim-lit manner of 1990s 'dark deco' animation and finished like tinted film of 1918.",
      "Her ay için bir tane ve barış için bir tane olmak üzere elli beş sessiz film; 1990'ların 'dark deco' animasyonunun karanlık, kenar ışıklı üslubunda tarayıcınızda canlı olarak çiziliyor ve 1918'in renklendirilmiş filmleri gibi tamamlanıyor."],
    howTitle: ["How they are made", "Nasıl yapılıyor"],
    how: [
      ["There is no video file. Each film is a screenplay, a script of shots, actors, actions and subtitles, that a small animation engine written for this site paints frame by frame on a canvas.",
        "Scenes are built as painted layers (sky, far city, middle ground, the actors' plane, a blurred foreground) that move at different speeds as the camera pushes, pans or rises, like the multiplane cameras of classic animation. Figures are silhouettes lit from behind by a rim of light, animated on 'twos' at twelve drawings a second, the cadence of hand-drawn animation.",
        "The finish imitates film stock of the period: colour tinting by mood (blue night, amber lamplight, red fire, sepia day, green gas), grain, dust, scratches, flicker, a slight weave of the frame, vignetting, iris transitions and ornamented title cards.",
        "Each film has two or three parts, and every part runs for at least two minutes. The subtitles always give the speaker's name. Words taken from documents are marked ⁘, close paraphrases ≈ and attributed or disputed sayings ⁘?; everything else is narration written from the sources."],
      ["Ortada bir video dosyası yok. Her film bir senaryodur, yani sahnelerden, oyunculardan, hareketlerden ve altyazılardan oluşan bir metin; bu site için yazılmış küçük bir animasyon motoru onu bir tuval üzerine kare kare boyar.",
        "Sahneler boyanmış katmanlardan kurulur (gökyüzü, uzaktaki şehir, orta plan, oyuncuların düzlemi, bulanık bir ön plan); kamera yaklaştıkça, kaydıkça ya da yükseldikçe bu katmanlar klasik animasyonun çok düzlemli kameralarındaki gibi farklı hızlarda hareket eder. Figürler arkadan bir ışık çizgisiyle aydınlatılmış siluetlerdir; el çizimi animasyonun ritmiyle saniyede on iki çizim hızında canlandırılır.",
        "Son dokunuş dönemin film şeridini taklit eder: ruh hâline göre renk tonu (mavi gece, kehribar lamba ışığı, kızıl ateş, sepya gündüz, yeşil gaz), gren, toz, çizikler, titreşim, karenin hafifçe kayması, köşe kararması, iris geçişleri ve süslü ara yazılar.",
        "Her filmin iki ya da üç bölümü var ve her bölüm en az iki dakika sürüyor. Altyazılar her zaman konuşanın adını verir. Belgelerden alınan sözler ⁘, yakın aktarımlar ≈, atfedilen ya da tartışmalı sözler ⁘? ile işaretlidir; geri kalanı kaynaklara dayanarak yazılmış anlatımdır."]
    ],
    legend: [
      { m: "⁘", t: ["Documented", "Belgelenmiş"], d: ["Words that survive in a document: a telegram, speech, order, diary or trial record.", "Bir belgede günümüze ulaşan sözler: telgraf, konuşma, emir, günlük ya da mahkeme tutanağı."] },
      { m: "≈", t: ["Close paraphrase", "Yakın aktarım"], d: ["The substance of a documented statement, lightly shortened or reworded.", "Belgelenmiş bir ifadenin özü, hafifçe kısaltılmış ya da yeniden ifade edilmiş."] },
      { m: "⁘?", t: ["Attributed", "Atfedilen"], d: ["Reported by a witness or a later memoir, or disputed; the source is named in the notes.", "Bir tanık ya da sonraki bir anı tarafından aktarılan veya tartışmalı söz; kaynağı notlarda belirtilir."] }
    ],
    styleTitle: ["The look: twenty works studied", "Üslup: incelenen yirmi eser"],
    styleLede: ["We studied twenty films and games about the war, plus Batman: The Animated Series for its 'dark deco' manner, and borrowed techniques, never characters or designs. Eight were checked against sources during research; the others are listed as further references.",
      "Savaşı anlatan yirmi film ve oyunu, 'dark deco' üslubu için de Batman: The Animated Series'i inceledik. Tekniklerini ödünç aldık, karakterlerini ya da tasarımlarını asla. Sekizi araştırma sırasında kaynaklarla doğrulandı; diğerleri ek referanslar olarak listeleniyor."],
    works: [
      { n: "The Sinking of the Lusitania", y: "1918", by: "Winsor McCay", v: true, took: ["Darkness drawn line by line; the drama of a ship sinking at sea.", "Çizgi çizgi oluşturulan karanlık; denizde batan bir geminin dramı."] },
      { n: "Valiant Hearts: The Great War", y: "2014", by: "Ubisoft Montpellier", v: true, took: ["Figures read as clear silhouettes; letters and diaries anchor the story.", "Figürlerin net siluetler olarak okunması; hikâyeyi mektupların ve günlüklerin taşıması."] },
      { n: "11-11: Memories Retold", y: "2018", by: "DigixArt · Aardman", v: true, took: ["Painterly depth: broad strokes far away, crisp shapes near.", "Resimsel derinlik: uzakta geniş fırça darbeleri, yakında keskin biçimler."] },
      { n: "Battlefield 1", y: "2016", by: "EA DICE", v: true, took: ["Backlit smoke, dust and fog as the set dressing of battle.", "Arkadan aydınlatılmış duman, toz ve sisin savaşın dekoru olması."] },
      { n: "They Shall Not Grow Old", y: "2018", by: "Peter Jackson", v: true, took: ["Respect for period cadence; testimony as narration.", "Dönemin ritmine saygı; tanıklığın anlatıma dönüşmesi."] },
      { n: "Flight of the Stories", y: "2014", by: "Aardman for Imperial War Museums", v: true, took: ["Real testimony carrying a short animated film.", "Kısa bir animasyon filmini gerçek tanıklıkların taşıması."] },
      { n: "25 April", y: "2015", by: "Leanne Pooley", v: true, took: ["Graphic-novel lighting for Gallipoli; hard shadows, few tones.", "Gelibolu için çizgi roman ışığı; sert gölgeler, az ton."] },
      { n: "Adama", y: "2015", by: "Simon Rouby", v: true, took: ["Verdun seen through one outsider's eyes; sculpted light.", "Verdun'u bir yabancının gözünden görmek; yontulmuş ışık."] },
      { n: "Porco Rosso", y: "1992", by: "Hayao Miyazaki", v: false, took: ["Memory of the air war rendered through sky and light.", "Hava savaşının anısının gökyüzü ve ışıkla anlatılması."] },
      { n: "It's the Great Pumpkin, Charlie Brown", y: "1966", by: "Bill Melendez", v: false, took: ["Painted dusk landscapes of a ruined France.", "Harap olmuş Fransa'nın boyanmış alacakaranlık manzaraları."] },
      { n: "War Game", y: "2001", by: "Dave Unwin", v: false, took: ["The Christmas truce told simply for a young audience.", "Noel ateşkesinin genç izleyiciler için sade anlatımı."] },
      { n: "Aurora's Sunrise", y: "2022", by: "Inna Sahakyan", v: false, took: ["Painted animation mixed with the look of silent film.", "Boyanmış animasyonun sessiz film görünümüyle harmanlanması."] },
      { n: "Sgt. Stubby: An American Hero", y: "2018", by: "Richard Lanni", v: false, took: ["A counter-example: a bright tone we chose not to follow.", "Karşıt bir örnek: izlememeyi seçtiğimiz parlak bir ton."] },
      { n: "The Good Soldier Švejk", y: "1954–55", by: "Jiří Trnka", v: false, took: ["Stylised period costume and theatrical lighting.", "Stilize dönem kostümü ve tiyatral ışık."] },
      { n: "Bosko the Doughboy", y: "1931", by: "Hugh Harman · Rudolf Ising", v: false, took: ["How early cartoons abstracted the trenches.", "İlk çizgi filmlerin siperleri nasıl soyutladığı."] },
      { n: "Lancelot Speed's war cartoons", y: "1914–15", by: "Lancelot Speed", v: false, took: ["British wartime cartoon idiom and text-heavy cards.", "Savaş dönemi İngiliz çizgi dili ve yazı ağırlıklı kartlar."] },
      { n: "Cartoons of the Moment", y: "1915", by: "Harry Julius", v: false, took: ["The Australian wartime cartoon film.", "Savaş dönemi Avustralya çizgi filmi."] },
      { n: "Valiant Hearts: Coming Home", y: "2023", by: "Old Skull Games · Ubisoft", v: false, took: ["How the comic idiom evolved.", "Çizgi roman dilinin nasıl evrildiği."] },
      { n: "1917", y: "2019", by: "Sam Mendes · Roger Deakins", v: false, took: ["A moving key light: flares over a burning town.", "Hareket eden bir ana ışık: yanan bir kasabanın üzerinde işaret fişekleri."] },
      { n: "All Quiet on the Western Front", y: "2022", by: "Edward Berger · James Friend", v: false, took: ["A cold, desaturated grade of mud and fog.", "Çamur ve sisin soğuk, renksizleştirilmiş tonu."] }
    ],
    btasTitle: ["Why 'Batman: The Animated Series'?", "Neden 'Batman: The Animated Series'?"],
    btas: [
      ["You asked for the texture of the classic Batman series of 1992. Its designers painted backgrounds on black paper and added light, rather than drawing darkness onto white: an idea we adopted for every scene. Its 'dark deco' mixed 1930s Art Deco with film noir, used red skies, airships and ornate title cards, and let silhouettes carry the drawing.",
        "We translated that manner to 1914–18. Zeppelins, observation balloons, searchlights and flares replace the series' blimps; Art Deco appears only in our title cards, while the scenes themselves follow the architecture and uniforms of the period. We borrowed techniques only, never characters, designs or trade marks."],
      ["1992 tarihli klasik Batman dizisinin dokusunu istediniz. Tasarımcıları arka planları beyaza karanlık çizmek yerine siyah kâğıda boyayıp ışık ekliyordu; biz de bu fikri her sahnede benimsedik. Dizinin 'dark deco' üslubu 1930'ların Art Deco'sunu kara filmle harmanlıyor, kızıl gökyüzleri, zeplinler ve süslü başlık kartları kullanıyor, çizimi siluetlere taşıtıyordu.",
        "Bu üslubu 1914–18'e uyarladık. Dizideki hava gemilerinin yerini zeplinler, gözetleme balonları, projektörler ve işaret fişekleri alıyor; Art Deco yalnızca başlık kartlarımızda görünüyor, sahneler ise dönemin mimarisini ve üniformalarını izliyor. Yalnızca teknikleri ödünç aldık; karakterleri, tasarımları ya da ticari markaları asla."]
    ],
    indexTitle: ["All the films", "Bütün filmler"],
    indexCols: [["Month", "Film", "Parts", "Length"], ["Ay", "Film", "Bölüm", "Süre"]]
  },

  sources: {
    title: ["Sources", "Kaynaklar"],
    lede: ["The books behind every page, the fact-check of popular claims, and the full research ledgers.", "Her sayfanın arkasındaki kitaplar, yaygın iddiaların doğrulanması ve araştırma kayıtlarının tamamı."],
    bibTitle: ["Bibliography", "Kaynakça"],
    bibLede: ["Standard works by historians on which the month pages draw. Individual month pages list their own sources.", "Ay sayfalarının dayandığı, tarihçilerin yazdığı temel eserler. Her ay sayfası kendi kaynaklarını ayrıca listeler."],
    bib: [
      ["General", "Genel", [
        "Hew Strachan, The First World War, vol. 1: To Arms (Oxford, 2001)", "Hew Strachan, The First World War: A New History (2003)", "John Keegan, The First World War (1998)",
        "David Stevenson, 1914–1918: The History of the First World War (2004)", "Margaret MacMillan, The War That Ended Peace (2013)", "Christopher Clark, The Sleepwalkers (2012)",
        "Fritz Fischer, Griff nach der Weltmacht (1961)", "Sean McMeekin, The Russian Origins of the First World War (2011)", "Max Hastings, Catastrophe 1914 (2013)",
        "Jay Winter (ed.), The Cambridge History of the First World War, 3 vols (2014)", "1914-1918-online. International Encyclopedia of the First World War (Freie Universität Berlin)"]],
      ["Western and Eastern Fronts", "Batı ve Doğu cepheleri", [
        "Gary Sheffield, Forgotten Victory (2001)", "William Philpott, Bloody Victory: The Sacrifice on the Somme (2009)", "Alistair Horne, The Price of Glory: Verdun 1916 (1962)",
        "Robin Prior & Trevor Wilson, The Somme (2005) and Passchendaele (1996)", "Holger Herwig, The Marne, 1914 (2009)", "Dennis Showalter, Tannenberg (1991)",
        "Prit Buttar, Collision of Empires (2014)", "John Horne & Alan Kramer, German Atrocities, 1914 (2001)", "Alexander Watson, Ring of Steel (2014)"]],
      ["The Ottoman fronts", "Osmanlı cepheleri", [
        "Mustafa Aksakal, The Ottoman Road to War in 1914 (2008)", "Eugene Rogan, The Fall of the Ottomans (2015)", "Edward J. Erickson, Ordered to Die (2001)",
        "Edward J. Erickson, Gallipoli: The Ottoman Campaign (2010)", "Mesut Uyar & Edward J. Erickson, A Military History of the Ottomans (2009)", "Peter Hart, Gallipoli (2011)",
        "Robin Prior, Gallipoli: The End of the Myth (2009)", "Michael A. Reynolds, Shattering Empires (2011)", "Kristian Coates Ulrichsen, The First World War in the Middle East (2014)",
        "Charles Townshend, When God Made Hell: The British Invasion of Mesopotamia (2010)", "Yiğit Akın, When the War Came Home (2018)", "Kâzım Karabekir, Birinci Cihan Harbine Nasıl Girdik? (memoir)",
        "Fahri Belen, Birinci Cihan Harbinde Türk Harbi (Genelkurmay, 1964–67)", "Mustafa Kemal, Arıburnu Muharebeleri Raporu (ed. Uluğ İğdemir, TTK 1968)", "İlber Ortaylı, columns in Hürriyet (see Perspectives)"]],
      ["1915 and the Armenians", "1915 ve Ermeniler", [
        "Taner Akçam, The Young Turks' Crime against Humanity (2012)", "Ronald Grigor Suny, 'They Can Live in the Desert but Nowhere Else' (2015)", "Raymond Kévorkian, The Armenian Genocide: A Complete History (2011)",
        "Guenter Lewy, The Armenian Massacres in Ottoman Turkey: A Disputed Genocide (2005)", "Donald Bloxham, The Great Game of Genocide (2005)"]],
      ["The sea, the air and the end", "Deniz, hava ve son", [
        "Andrew Gordon, The Rules of the Game: Jutland and British Naval Command (1996)", "Jonathan Conlin, 'Debt, Diplomacy and Dreadnoughts', International History Review (2022)",
        "Margaret MacMillan, Peacemakers: The Paris Conference of 1919 (2001)", "Robert Gerwarth, The Vanquished (2016)", "Adam Tooze, The Deluge (2014)", "David Fromkin, A Peace to End All Peace (1989)"]]
    ],
    factTitle: ["True or false? Popular claims checked", "Doğru mu yanlış mı? Yaygın iddialar"],
    factLede: ["Claims 1–9 were checked against named sources during research. Claims 10–34 follow the standard histories and were not re-checked online in this pass; they are marked accordingly.",
      "1–9 numaralı iddialar araştırma sırasında adı verilen kaynaklarla doğrulandı. 10–34 numaralı iddialar standart tarih kitaplarını izliyor ve bu turda internette yeniden doğrulanmadı; buna göre işaretlendi."],
    ledgerTitle: ["The research ledgers", "Araştırma kayıtları"],
    ledgerLede: ["Every web source met during research, as recorded in the eight ledgers. “Used” marks sources cited as directly supporting a statement; the others were consulted or screened. Search by title or address.",
      "Araştırma sırasında karşılaşılan bütün web kaynakları, sekiz kayıtta tutulduğu şekliyle. “Kullanıldı”, bir ifadeyi doğrudan destekleyen kaynakları gösterir; diğerlerine başvuruldu ya da elendi. Başlık ya da adrese göre arayın."],
    ledgerNames: { "y1914": ["1914", "1914"], "y1915": ["1915", "1915"], "y1916": ["1916", "1916"], "y1917": ["1917", "1917"], "y1918": ["1918 & aftermath", "1918 ve sonrası"], "myths": ["Myths", "Efsaneler"], "perspectives": ["Perspectives", "Bakış açıları"], "style": ["Film style", "Film üslubu"] },
    ledgerCols: [["Sheet", "Source", "Used"], ["Dosya", "Kaynak", "Kullanıldı"]],
    search: ["Search the ledgers", "Kayıtlarda ara"], all: ["All sheets", "Bütün dosyalar"], shown: ["shown", "gösteriliyor"]
  }
};
