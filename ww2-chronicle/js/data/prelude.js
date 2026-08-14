/* The Road to War, 1919–1939 — bilingual (EN/TR) */
window.WW2 = window.WW2 || {};
WW2.years = WW2.years || [];

WW2.prelude = {
  intro: {
    en: "The Second World War did not come from nowhere. It grew out of the unfinished business of the First — a punitive peace, wrecked economies, and movements that promised national rebirth through violence. Within twenty years, the generation that had sworn “never again” watched its children march back to war.",
    tr: "İkinci Dünya Savaşı bir anda ortaya çıkmadı. Birinci Dünya Savaşı'nın yarım kalan hesaplarından doğdu: cezalandırıcı bir barış, çöken ekonomiler ve ulusal dirilişi şiddette arayan hareketler. “Bir daha asla” diye yemin eden kuşak, yirmi yıl içinde çocuklarının yeniden savaşa yürüyüşünü izledi."
  },
  events: [
    { y: { en: "28 June 1919", tr: "28 Haziran 1919" }, tag: "d",
      t: { en: "The Treaty of Versailles", tr: "Versay Antlaşması" },
      x: { en: "The peace treaty ending the First World War strips Germany of territory, limits its army to 100,000 men and imposes reparations. Millions of Germans come to see it as a national humiliation — a grievance every nationalist politician will exploit.",
           tr: "Birinci Dünya Savaşı'nı bitiren barış antlaşması Almanya'nın topraklarını küçültür, ordusunu 100.000 kişiyle sınırlar ve ağır tazminatlar yükler. Milyonlarca Alman bunu ulusal bir aşağılanma olarak görür — her milliyetçi siyasetçinin sömüreceği bir öfke birikir." } },

    { y: { en: "28–30 Oct 1922", tr: "28–30 Ekim 1922" }, tag: "d",
      t: { en: "Mussolini marches on Rome", tr: "Mussolini Roma'ya yürüyor" },
      x: { en: "Benito Mussolini's Fascist blackshirts stage the March on Rome; the king appoints him prime minister. Italy becomes Europe's first fascist state and the model that Adolf Hitler, an obscure agitator in Munich, studies closely.",
           tr: "Benito Mussolini'nin Faşist kara gömleklileri Roma'ya Yürüyüş'ü düzenler; kral onu başbakan atar. İtalya, Avrupa'nın ilk faşist devleti olur — Münih'te henüz adı sanı bilinmeyen bir ajitatör olan Adolf Hitler'in yakından incelediği model budur." } },

    { y: { en: "8–9 Nov 1923", tr: "8–9 Kasım 1923" }, tag: "d",
      t: { en: "Hitler's Beer Hall Putsch fails", tr: "Hitler'in Birahane Darbesi başarısız" },
      x: { en: "Hitler's attempted coup in Munich collapses under police gunfire. In prison he dictates Mein Kampf, setting out his programme openly: destroy Versailles, seize “living space” in the East, and wage racial war against the Jews.",
           tr: "Hitler'in Münih'teki darbe girişimi polis kurşunlarıyla çöker. Hapiste Kavgam'ı yazdırır ve programını açıkça ortaya koyar: Versay'ı yıkmak, Doğu'da “hayat sahası” ele geçirmek ve Yahudilere karşı ırk savaşı yürütmek.",
      } },

    { y: { en: "24 Oct 1929", tr: "24 Ekim 1929" }, tag: "x",
      t: { en: "The Wall Street Crash", tr: "Wall Street Çöküşü" },
      x: { en: "The New York stock market collapses, triggering the Great Depression. World trade shrinks by two-thirds; mass unemployment radicalises voters everywhere. In Germany, the Nazi Party leaps from 12 seats to 107 within a year of the crash.",
           tr: "New York borsası çöker ve Büyük Buhran başlar. Dünya ticareti üçte iki oranında daralır; kitlesel işsizlik her yerde seçmeni radikalleştirir. Almanya'da Nazi Partisi, çöküşten bir yıl sonra 12 sandalyeden 107'ye fırlar." } },

    { y: { en: "18 Sep 1931", tr: "18 Eylül 1931" }, tag: "p",
      t: { en: "Japan seizes Manchuria", tr: "Japonya Mançurya'yı işgal ediyor" },
      x: { en: "Japanese officers stage a bombing on the Mukden railway as a pretext to overrun Manchuria, carving out the puppet state of Manchukuo. The League of Nations protests; Japan simply walks out. Aggression, the world learns, goes unpunished.",
           tr: "Japon subaylar Mukden demiryolunda düzmece bir sabotaj sahneleyerek Mançurya'yı işgal eder ve kukla devlet Mançukuo'yu kurar. Milletler Cemiyeti protesto eder; Japonya ise cemiyetten çekilip gider. Dünya, saldırganlığın cezasız kaldığını görür." } },

    { y: { en: "30 Jan 1933", tr: "30 Ocak 1933" }, tag: "d",
      t: { en: "Hitler becomes Chancellor of Germany", tr: "Hitler Almanya Şansölyesi oluyor" },
      x: { en: "President Hindenburg appoints Hitler chancellor of a coalition government. Within months — using the Reichstag fire as pretext — the Nazis suspend civil liberties, pass the Enabling Act, ban all other parties and open the first concentration camp at Dachau.",
           tr: "Cumhurbaşkanı Hindenburg, Hitler'i koalisyon hükümetinin şansölyesi atar. Naziler birkaç ay içinde — Reichstag yangınını bahane ederek — temel hakları askıya alır, Yetki Yasası'nı geçirir, tüm partileri kapatır ve ilk toplama kampını Dachau'da açar." } },

    { y: { en: "31 May 1933", tr: "31 Mayıs 1933" }, tag: "t",
      t: { en: "Istanbul opens its doors to Hitler's exiles", tr: "İstanbul, Hitler'in sürgünlerine kapılarını açıyor" },
      x: { en: "Weeks after Berlin begins purging “non-Aryan” academics, Türkiye's university reform founds Istanbul University — and invites the persecuted: some 82 German-speaking professors, most of them Jewish, take chairs there, among roughly 550 refugee academics and specialists who reach Türkiye by 1945. Ernst Hirsch helps draft law codes, Fritz Neumark trains a generation of economists, and Erich Auerbach writes his classic Mimesis in Istanbul.",
           tr: "Berlin “Ari olmayan” akademisyenleri tasfiyeye başladıktan haftalar sonra Türkiye'nin üniversite reformu İstanbul Üniversitesi'ni kurar — ve zulme uğrayanları davet eder: çoğu Yahudi yaklaşık 82 Almanca konuşan profesör burada kürsü alır; 1945'e dek Türkiye'ye ulaşan mülteci akademisyen ve uzman sayısı 550'yi bulur. Ernst Hirsch yasa taslaklarına emek verir, Fritz Neumark bir kuşak iktisatçı yetiştirir, Erich Auerbach başyapıtı Mimesis'i İstanbul'da yazar." } },

    { y: { en: "16 Mar 1935", tr: "16 Mart 1935" }, tag: "d",
      t: { en: "Germany rearms openly", tr: "Almanya açıkça silahlanıyor" },
      x: { en: "Hitler announces conscription and a 550,000-man army, and unveils the Luftwaffe — tearing up the military clauses of Versailles. Britain and France protest but do nothing. German factories begin working around the clock for war.",
           tr: "Hitler zorunlu askerliği ve 550.000 kişilik bir orduyu ilan eder, Luftwaffe'yi (hava kuvvetleri) tanıtır — Versay'ın askerî hükümleri yırtılıp atılmıştır. İngiltere ve Fransa protesto eder ama hiçbir şey yapmaz. Alman fabrikaları savaş için gece gündüz çalışmaya başlar." } },

    { y: { en: "15 Sep 1935", tr: "15 Eylül 1935" }, tag: "h",
      t: { en: "The Nuremberg Laws", tr: "Nürnberg Yasaları" },
      x: { en: "Germany strips Jews of citizenship and bans marriage between Jews and “Aryans”. State antisemitism becomes law. Step by step, German Jews are pushed out of professions, schools and public life — the legal scaffolding of what is to come.",
           tr: "Almanya, Yahudileri vatandaşlıktan çıkarır; Yahudiler ile “Ari” sayılanlar arasında evliliği yasaklar. Devlet antisemitizmi yasalaşır. Alman Yahudileri adım adım mesleklerden, okullardan ve kamusal hayattan dışlanır — gelecek felaketin hukuki iskeleti kurulmaktadır." } },

    { y: { en: "3 Oct 1935", tr: "3 Ekim 1935" }, tag: "m",
      t: { en: "Italy invades Ethiopia", tr: "İtalya Etiyopya'yı işgal ediyor" },
      x: { en: "Mussolini invades Ethiopia (Abyssinia), using poison gas against soldiers and civilians. The League of Nations imposes half-hearted sanctions that change nothing. Emperor Haile Selassie warns the League: “It is us today. It will be you tomorrow.”",
           tr: "Mussolini, Etiyopya'yı (Habeşistan) işgal eder; askerlere ve sivillere karşı zehirli gaz kullanır. Milletler Cemiyeti'nin gönülsüz yaptırımları hiçbir şeyi değiştirmez. İmparator Haile Selassie cemiyeti uyarır: “Bugün biziz. Yarın siz olacaksınız.”" } },

    { y: { en: "7 Mar 1936", tr: "7 Mart 1936" }, tag: "w",
      t: { en: "German troops enter the Rhineland", tr: "Alman birlikleri Ren bölgesinde" },
      x: { en: "A token German force remilitarises the Rhineland, breaking Versailles and Locarno. Hitler later admits the 48 hours that followed were the most nerve-racking of his life — had France marched, his weak army must have withdrawn. France did not march.",
           tr: "Küçük bir Alman kuvveti, Versay ve Locarno'yu çiğneyerek Ren bölgesini yeniden askerîleştirir. Hitler sonradan, izleyen 48 saatin hayatının en gergin saatleri olduğunu itiraf edecektir — Fransa yürüseydi zayıf ordusu geri çekilmek zorundaydı. Fransa yürümedi." } },

    { y: { en: "17 Jul 1936", tr: "17 Temmuz 1936" }, tag: "d",
      t: { en: "Civil war tears Spain apart", tr: "İspanya iç savaşa sürükleniyor" },
      x: { en: "Franco's generals rise against the Spanish Republic. Germany and Italy arm the Nationalists — the Luftwaffe's bombing of Guernica in April 1937 previews the air war to come — while the USSR aids the Republic. Europe's ideologies rehearse their war in Spain.",
           tr: "Franco'nun generalleri İspanya Cumhuriyeti'ne karşı ayaklanır. Almanya ve İtalya milliyetçileri silahlandırır — Luftwaffe'nin Nisan 1937'de Guernica'yı bombalaması gelecek hava savaşının provasıdır — SSCB ise cumhuriyetçilere yardım eder. Avrupa'nın ideolojileri savaşlarının provasını İspanya'da yapar." } },

    { y: { en: "20 Jul 1936", tr: "20 Temmuz 1936" }, tag: "t",
      t: { en: "Montreux: Türkiye regains the Straits", tr: "Montrö: Türkiye Boğazlar'ın denetimini geri alıyor" },
      x: { en: "The Montreux Convention restores full Turkish sovereignty over the Bosphorus and Dardanelles, letting Ankara fortify and control the passage between the Black Sea and the Mediterranean. In the coming war, Türkiye's grip on the Straits will matter to every great power.",
           tr: "Montrö Boğazlar Sözleşmesi, İstanbul ve Çanakkale boğazları üzerinde tam Türk egemenliğini iade eder; Ankara artık Karadeniz ile Akdeniz arasındaki geçişi tahkim edip denetleyebilecektir. Yaklaşan savaşta Türkiye'nin Boğazlar'daki hâkimiyeti bütün büyük devletler için önem taşıyacaktır." } },

    { y: { en: "7 Jul 1937", tr: "7 Temmuz 1937" }, tag: "p",
      t: { en: "Japan invades China", tr: "Japonya Çin'i işgal ediyor" },
      x: { en: "A skirmish at the Marco Polo Bridge near Beijing becomes full-scale war. Shanghai falls after brutal fighting; in Nanjing that December, Japanese troops massacre civilians and prisoners — estimates run from tens of thousands to around 300,000 dead. For China, the world war has already begun.",
           tr: "Pekin yakınındaki Marco Polo Köprüsü'nde çıkan çatışma topyekûn savaşa dönüşür. Şanghay kanlı çarpışmalarla düşer; Aralık ayında Nanjing'de Japon askerleri sivilleri ve esirleri katleder — tahminler on binlerden 300.000'e kadar uzanır. Çin için dünya savaşı çoktan başlamıştır." } },

    { y: { en: "12 Mar 1938", tr: "12 Mart 1938" }, tag: "d",
      t: { en: "The Anschluss: Austria annexed", tr: "Anschluss: Avusturya ilhak ediliyor" },
      x: { en: "German troops cross into Austria unopposed; crowds cheer as Hitler proclaims union with the Reich. Vienna's Jews are humiliated in the streets within days. Once again, the Western powers accept the fait accompli.",
           tr: "Alman birlikleri direnişle karşılaşmadan Avusturya'ya girer; Hitler, Reich ile birleşmeyi ilan ederken kalabalıklar sevinç gösterisi yapar. Birkaç gün içinde Viyana Yahudileri sokaklarda aşağılanır. Batılı güçler oldubittiyi bir kez daha kabullenir." } },

    { y: { en: "30 Sep 1938", tr: "30 Eylül 1938" }, tag: "d",
      t: { en: "Munich: “peace for our time”", tr: "Münih: “çağımız için barış”" },
      x: { en: "Britain and France hand Hitler the Sudetenland, Czechoslovakia's fortified border region, without asking the Czechs. Chamberlain returns to cheering crowds proclaiming peace; Churchill dissents: “You were given the choice between war and dishonour. You chose dishonour, and you will have war.”",
           tr: "İngiltere ve Fransa, Çekoslovakya'nın tahkim edilmiş sınır bölgesi Südetler'i, Çeklere sormadan Hitler'e verir. Chamberlain ülkesine “barış” müjdesiyle döner; Churchill karşı çıkar: “Savaş ile onursuzluk arasında seçim yapmanız istendi. Onursuzluğu seçtiniz; savaşı da yaşayacaksınız.”" } },

    { y: { en: "9–10 Nov 1938", tr: "9–10 Kasım 1938" }, tag: "h",
      t: { en: "Kristallnacht pogrom", tr: "Kristal Gece pogromu" },
      x: { en: "Across Germany and Austria, Nazi mobs burn more than a thousand synagogues, wreck Jewish shops and homes, kill at least 91 Jews and drag some 30,000 Jewish men to concentration camps. The persecution has turned openly violent, in front of the whole world.",
           tr: "Almanya ve Avusturya genelinde Nazi güruhları binden fazla sinagogu yakar, Yahudi dükkânlarını ve evlerini yağmalar, en az 91 Yahudi'yi öldürür ve yaklaşık 30.000 Yahudi erkeği toplama kamplarına sürer. Zulüm, bütün dünyanın gözü önünde açık şiddete dönüşmüştür." } },

    { y: { en: "10 Nov 1938", tr: "10 Kasım 1938" }, tag: "t",
      t: { en: "Atatürk dies; İnönü takes the helm", tr: "Atatürk ölüyor; İnönü göreve geliyor" },
      x: { en: "Mustafa Kemal Atatürk, founder of the Turkish Republic, dies in Istanbul at 57. İsmet İnönü, the general-statesman who negotiated Lausanne, becomes president. His cautious, balancing diplomacy will steer Türkiye through the coming storm without being consumed by it.",
           tr: "Türkiye Cumhuriyeti'nin kurucusu Mustafa Kemal Atatürk, 57 yaşında İstanbul'da hayata gözlerini yumar. Lozan'ı müzakere eden asker-devlet adamı İsmet İnönü cumhurbaşkanı olur. Onun temkinli denge diplomasisi, Türkiye'yi yaklaşan fırtınanın içinden yanmadan geçirecektir." } },

    { y: { en: "15 Mar 1939", tr: "15 Mart 1939" }, tag: "d",
      t: { en: "Hitler swallows the rest of Czechoslovakia", tr: "Hitler Çekoslovakya'nın kalanını yutuyor" },
      x: { en: "German troops occupy Prague; Bohemia and Moravia become a “Protectorate”. Munich's promise is exposed as worthless — Hitler has annexed a non-German nation. Britain and France finally draw a line, guaranteeing Poland's independence on 31 March.",
           tr: "Alman birlikleri Prag'ı işgal eder; Bohemya ve Moravya bir “Himaye Bölgesi” yapılır. Münih'in vaadi değersiz çıkmıştır — Hitler bu kez Alman olmayan bir ulusu ilhak etmiştir. İngiltere ve Fransa nihayet çizgiyi çeker: 31 Mart'ta Polonya'nın bağımsızlığına güvence verirler." } },

    { y: { en: "23 Aug 1939", tr: "23 Ağustos 1939" }, tag: "d",
      t: { en: "The Nazi–Soviet Pact stuns the world", tr: "Nazi–Sovyet Paktı dünyayı şaşkına çeviriyor" },
      x: { en: "Sworn enemies Germany and the USSR sign a non-aggression pact in Moscow. A secret protocol divides Eastern Europe into spheres: Poland is to be partitioned, the Baltic states and Bessarabia conceded to Stalin. Hitler's road to war is clear.",
           tr: "Yeminli düşmanlar Almanya ile SSCB, Moskova'da bir saldırmazlık paktı imzalar. Gizli protokol Doğu Avrupa'yı nüfuz alanlarına böler: Polonya paylaşılacak, Baltık ülkeleri ile Besarabya Stalin'e bırakılacaktır. Hitler'in savaş yolu açılmıştır." } },

    { y: { en: "31 Aug 1939", tr: "31 Ağustos 1939" }, tag: "d",
      t: { en: "The Gleiwitz deception", tr: "Gleiwitz tertibi" },
      x: { en: "SS men in Polish uniforms stage a fake attack on a German radio station at Gleiwitz, leaving a murdered prisoner as “evidence”. It is the manufactured pretext Hitler wants. The invasion order is already signed; the guns open fire at dawn.",
           tr: "Polonya üniforması giydirilmiş SS'ler, Gleiwitz'deki Alman radyo istasyonuna sahte bir baskın düzenler; “kanıt” olarak öldürülmüş bir mahkûm bırakılır. Hitler'in istediği uydurma bahane hazırdır. İşgal emri çoktan imzalanmıştır; toplar şafakta ateş açacaktır." } }
  ]
};
