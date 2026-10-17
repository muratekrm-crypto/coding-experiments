// Interface strings, month names, front labels and date/number formatting (English / Turkish).

export const MONTHS = {
  en: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
  tr: ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"],
};
export const MONTHS_SHORT = {
  en: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
  tr: ["Oca", "Şub", "Mar", "Nis", "May", "Haz", "Tem", "Ağu", "Eyl", "Eki", "Kas", "Ara"],
};
const WEEKDAYS = {
  en: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
  tr: ["Pazar", "Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi"],
};

export const FRONTS = {
  western: ["Western Front", "Batı Cephesi"],
  eastern: ["Eastern Front", "Doğu Cephesi"],
  balkan: ["Balkans", "Balkan Cephesi"],
  italian: ["Italian Front", "İtalya Cephesi"],
  caucasus: ["Caucasus", "Kafkas Cephesi"],
  gallipoli: ["Gallipoli", "Çanakkale Cephesi"],
  mesopotamia: ["Mesopotamia", "Irak Cephesi"],
  palestine: ["Sinai and Palestine", "Sina-Filistin Cephesi"],
  arabia: ["Arabia", "Hicaz ve Yemen"],
  persia: ["Persia", "İran Cephesi"],
  africa: ["Africa", "Afrika"],
  "asia-pacific": ["Asia and the Pacific", "Asya ve Pasifik"],
  naval: ["War at sea", "Deniz savaşı"],
  air: ["War in the air", "Hava savaşı"],
  diplomacy: ["Diplomacy", "Diplomasi"],
  politics: ["Politics", "Siyaset"],
  "home-front": ["Home front", "İç cephe"],
  revolution: ["Revolution", "Devrim"],
  economy: ["Economy", "Ekonomi"],
  "science-tech": ["Science and technology", "Bilim ve teknoloji"],
  humanitarian: ["Civilians and relief", "Siviller ve yardım"],
};

export const RELIABILITY = {
  documented: ["Documented", "Belgeli", "Contemporary written record; the text survives.", "Döneminden kalma yazılı kayıt; metin günümüze ulaşmıştır."],
  memoir: ["Memoir", "Hatırat", "The speaker's own later recollection.", "Konuşanın sonradan yazdığı kendi hatırası."],
  reported: ["Reported", "Aktarılan", "Recorded by a witness or another person.", "Bir tanık ya da başka biri tarafından kaydedilmiştir."],
  traditional: ["Traditional", "Rivayet", "Widely repeated but weakly sourced.", "Çok tekrarlanır ama kaynağı zayıftır."],
};
export const VERDICTS = {
  true: ["True", "Doğru"],
  false: ["False", "Yanlış"],
  misleading: ["Misleading", "Yanıltıcı"],
  disputed: ["Disputed", "Tartışmalı"],
};

const S = {
  siteName: ["The Great War", "Büyük Savaş"],
  siteSub: ["Month by month · 1914–1918", "Ay ay · 1914–1918"],
  docTitle: ["The Great War", "Büyük Savaş"],
  navChapters: ["Chapters", "Bölümler"],
  navFilms: ["Films", "Filmler"],
  navSources: ["Sources", "Kaynaklar"],
  navMethod: ["Method", "Yöntem"],
  navScholars: ["Ortaylı & Şengör", "Ortaylı ve Şengör"],
  menu: ["Menu", "Menü"],
  langLabel: ["Language", "Dil"],
  skip: ["Skip to content", "İçeriğe geç"],
  loading: ["Loading…", "Yükleniyor…"],
  loadError: ["This page could not load its data. Check your connection and reload the page.", "Sayfa verilerini yükleyemedi. Bağlantınızı kontrol edip sayfayı yenileyin."],

  heroEyebrow: ["28 June 1914 – 11 November 1918", "28 Haziran 1914 – 11 Kasım 1918"],
  heroTitle: ["The Great War, <em>month by month</em>", "Büyük Savaş, <em>ay ay</em>"],
  heroLede: [
    "From Sarajevo to the Armistice in fifty-four months, told one month at a time: what happened on each front, who decided what, and why it mattered. Every month has a short animated film with subtitles drawn from documents, diaries and memoirs.",
    "Saraybosna'dan Ateşkes'e elli dört ay, her seferinde bir ay: hangi cephede ne oldu, kim neye karar verdi ve bunun önemi neydi. Her ayın, altyazıları belgelerden, günlüklerden ve hatıratlardan alınmış kısa bir animasyon filmi var.",
  ],
  heroStart: ["Start with the road to war", "Savaşa giden yolla başla"],
  heroPlay: ["Watch the first film", "İlk filmi izle"],
  statChapters: ["chapters", "bölüm"],
  statEvents: ["dated events", "tarihli olay"],
  statSources: ["sources", "kaynak"],
  statBib: ["works in the bibliography", "eserlik kaynakça"],
  statFilms: ["films", "film"],

  calTitle: ["The calendar", "Takvim"],
  calNote: ["A red top edge marks the war's turning points.", "Üst kenarı kırmızı olan aylar savaşın dönüm noktalarıdır."],
  before: ["Before the war", "Savaştan önce"],
  after: ["After the war", "Savaştan sonra"],
  film: ["Film", "Film"],
  play: ["Play", "Oynat"],
  events: ["events", "olay"],

  aboutTitle: ["How to read this site", "Bu site nasıl okunur"],
  about1: [
    "Each chapter opens with its film, then tells the month in order: a short overview, where things stood when it began, and a dated chronicle of its main events. After that come the state of every front at the month's end, a section on the Ottoman Empire, how historians interpret the month, key numbers, quotations with their sources, and a fact check of common myths.",
    "Her bölüm filmiyle açılır, ardından ayı sırasıyla anlatır: kısa bir özet, ay başladığında durumun ne olduğu ve ana olayların tarihli kronolojisi. Sonra ay sonunda her cephenin durumu, Osmanlı Devleti bölümü, tarihçilerin o ayı nasıl yorumladığı, önemli sayılar, kaynaklarıyla alıntılar ve yaygın efsanelerin doğruluk kontrolü gelir.",
  ],
  about2: [
    "Dates are given in the modern (Gregorian) calendar. Where the Russian or Ottoman calendar matters, the text says so.",
    "Tarihler günümüz (Miladi/Gregoryen) takvimine göre verilmiştir. Rus ya da Osmanlı (Rumi) takviminin önem taşıdığı yerlerde metinde belirtilir.",
  ],
  aboutNote: [
    "No line of dialogue in the films is invented. Characters speak only words that were written down at the time or recalled by witnesses; everything else is narration or on-screen documents.",
    "Filmlerde hiçbir replik uydurulmamıştır. Karakterler yalnızca o dönemde yazıya geçirilmiş ya da tanıkların aktardığı sözleri söyler; geri kalan her şey anlatım ya da ekrandaki belgelerdir.",
  ],

  chapter: ["Chapter", "Bölüm"],
  of: ["of", "/"],
  watch: ["Watch the film", "Filmi izle"],
  filmPending: ["Film in production", "Film hazırlanıyor"],
  filmNote: ["Animated reconstruction. Subtitles in English and Turkish; no sound.", "Animasyon canlandırma. İngilizce ve Türkçe altyazılı; sessiz."],
  context: ["Where things stood", "Ay başında durum"],
  chronicle: ["Chronicle", "Kronoloji"],
  fronts: ["The fronts at the end of the month", "Ay sonunda cepheler"],
  ottoman: ["The Ottoman Empire this month", "Bu ay Osmanlı Devleti"],
  voices: ["Turkish historians", "Türk tarihçiler"],
  historians: ["How historians see it", "Tarihçiler nasıl yorumluyor"],
  numbers: ["In numbers", "Sayılarla"],
  quotes: ["In their own words", "Kendi sözleriyle"],
  factcheck: ["Fact check", "Doğruluk kontrolü"],
  people: ["People", "Kişiler"],
  glossary: ["Glossary", "Sözlük"],
  sources: ["Sources for this chapter", "Bu bölümün kaynakları"],
  sourceCount: ["sources", "kaynak"],
  prev: ["Previous", "Önceki"],
  next: ["Next", "Sonraki"],
  original: ["Original", "Aslı"],
  claim: ["Claim", "İddia"],
  turning: ["Turning point", "Dönüm noktası"],
  allChapters: ["All chapters", "Tüm bölümler"],
  notFound: ["That page does not exist.", "Böyle bir sayfa yok."],
  backHome: ["Back to the calendar", "Takvime dön"],

  filmsTitle: ["The films", "Filmler"],
  figuresJump: ["Who appears in the films ↓", "Filmlerde kimler var ↓"],
  figuresTitle: ["Who appears in the films", "Filmlerde kimler var"],
  figuresLede: [
    "The leading figures of the war, in the films of the months they shaped. Each button opens the film where the figure first appears; their office or rank at the time is on the card.",
    "Savaşın önde gelen isimleri, rol oynadıkları ayların filmlerinde. Her düğme filmi o kişinin ilk göründüğü anda açar; o tarihteki görevi ya da rütbesi kartında yazar.",
  ],
  figuresAlso: ["Also in the films", "Filmlerde ayrıca"],
  filmsLede: [
    "One short film for every chapter. They are drawn in a dark, inked comic-book style and rendered live in your browser. The subtitles switch with the site language.",
    "Her bölüm için kısa bir film. Karanlık, mürekkepli bir çizgi roman üslubuyla çizilir ve tarayıcınızda canlı olarak oluşturulur. Altyazılar sitenin diliyle birlikte değişir.",
  ],

  sourcesTitle: ["Sources", "Kaynaklar"],
  sourcesLede: [
    "Every book, article, document and web page cited in the chapters, followed by a general bibliography of the war.",
    "Bölümlerde gösterilen bütün kitaplar, makaleler, belgeler ve web sayfaları; ardından savaşın genel kaynakçası.",
  ],
  cited: ["Cited in the chapters", "Bölümlerde gösterilenler"],
  bibliography: ["Bibliography", "Kaynakça"],
  filterPh: ["Filter by author, title or year", "Yazar, başlık ya da yıla göre süz"],
  shown: ["shown", "gösteriliyor"],
  citedIn: ["Cited in", "Geçtiği bölümler"],

  methodTitle: ["How this site was made", "Bu site nasıl hazırlandı"],
  scholarsTitle: ["İlber Ortaylı and Celâl Şengör", "İlber Ortaylı ve Celâl Şengör"],
  works: ["Works", "Eserleri"],
  themes: ["Arguments relevant to this period", "Bu dönemle ilgili görüşleri"],
  quotedIn: ["Quoted in", "Alıntılandığı bölümler"],
  confidence: ["confidence", "güven"],
  where: ["Where", "Kaynak"],

  footer1: ["The Great War, Month by Month. Text in English and Turkish.", "Büyük Savaş, Ay Ay. İngilizce ve Türkçe metin."],
  footer2: ["Films rendered in real time with WebGL.", "Filmler WebGL ile gerçek zamanlı oluşturulur."],

  // player
  pClose: ["Close film", "Filmi kapat"],
  pPlay: ["Play", "Oynat"],
  pPause: ["Pause", "Duraklat"],
  pRestart: ["Restart", "Baştan"],
  pFull: ["Full screen", "Tam ekran"],
  pSubs: ["Subtitles", "Altyazı"],
  pLoading: ["Preparing the film", "Film hazırlanıyor"],
  pEnd: ["End of film", "Filmin sonu"],
  pReplay: ["Watch again", "Yeniden izle"],
  pRead: ["Read the chapter", "Bölümü oku"],
  pNext: ["Next film", "Sonraki film"],
  pCredits: ["Sources of the quoted words", "Alıntılanan sözlerin kaynakları"],
  pNoQuotes: ["This film uses narration and documents only; no spoken lines are quoted.", "Bu filmde yalnızca anlatım ve belgeler kullanılmıştır; konuşma alıntısı yoktur."],
  pHonest: [
    "Spoken lines are quoted or shortened from the sources below. Narration follows the chapter's sources. Name cards give each figure's office or rank at the time. Faces are artistic reconstructions.",
    "Konuşmalar aşağıdaki kaynaklardan alıntılanmış ya da kısaltılmıştır. Anlatım, bölümün kaynaklarına dayanır. İsim kartları kişilerin o tarihteki görevini ya da rütbesini verir. Yüzler sanatsal canlandırmadır.",
  ],
  pNoGL: [
    "This browser could not start WebGL, which the films need. Try a recent version of Chrome, Edge, Firefox or Safari with hardware acceleration turned on.",
    "Bu tarayıcı filmlerin ihtiyaç duyduğu WebGL'i başlatamadı. Donanım hızlandırması açık, güncel bir Chrome, Edge, Firefox ya da Safari deneyin.",
  ],
  pFail: ["The film could not be loaded. Close it and try again.", "Film yüklenemedi. Kapatıp yeniden deneyin."],
  pKeys: ["Space: play or pause · ←/→: 5 seconds · F: full screen · Esc: close", "Boşluk: oynat/duraklat · ←/→: 5 saniye · F: tam ekran · Esc: kapat"],
};

export function t(key, lang) {
  const v = S[key];
  if (!v) return key;
  return lang === "tr" ? v[1] : v[0];
}

export const pick = (obj, lang) => (obj == null ? "" : typeof obj === "string" ? obj : obj[lang] ?? obj.en ?? "");

export function frontLabel(f, lang) {
  const v = FRONTS[f];
  return v ? v[lang === "tr" ? 1 : 0] : f;
}

export function monthName(m, lang) {
  return MONTHS[lang === "tr" ? "tr" : "en"][m - 1];
}

// "1914-08-03" → {y, m, d}; "1914-08" → {y, m}
function parseDate(s) {
  const [y, m, d] = s.split("-").map(Number);
  return { y, m, d };
}

// Formats a single date, a month, or a range ("A/B") in the chosen language.
export function formatDate(s, lang) {
  if (!s) return "";
  const L = lang === "tr" ? "tr" : "en";
  if (s.includes("/")) {
    const [a, b] = s.split("/").map(parseDate);
    const mn = (x) => MONTHS[L][x.m - 1];
    const dash = L === "tr" ? "-" : "–";
    if (!a.d || !b.d) return `${a.d ? a.d + " " : ""}${mn(a)}${a.y !== b.y ? " " + a.y : ""} ${dash} ${b.d ? b.d + " " : ""}${mn(b)} ${b.y}`;
    if (a.y === b.y && a.m === b.m) return `${a.d}${dash}${b.d} ${mn(b)} ${b.y}`;
    if (a.y === b.y) return `${a.d} ${mn(a)} ${dash} ${b.d} ${mn(b)} ${b.y}`;
    return `${a.d} ${mn(a)} ${a.y} ${dash} ${b.d} ${mn(b)} ${b.y}`;
  }
  const x = parseDate(s);
  if (!x.m) return String(x.y);
  if (!x.d) return `${MONTHS[L][x.m - 1]} ${x.y}`;
  return `${x.d} ${MONTHS[L][x.m - 1]} ${x.y}`;
}

// Weekday for a single full date (the calendar is Gregorian throughout).
export function weekday(s, lang) {
  if (!s || s.includes("/")) return "";
  const x = parseDate(s);
  if (!x.d) return "";
  const wd = new Date(Date.UTC(x.y, x.m - 1, x.d)).getUTCDay();
  return WEEKDAYS[lang === "tr" ? "tr" : "en"][wd];
}

export function formatNumber(n, lang) {
  return new Intl.NumberFormat(lang === "tr" ? "tr-TR" : "en-GB").format(n);
}

export function formatDuration(sec) {
  const s = Math.max(0, Math.round(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
