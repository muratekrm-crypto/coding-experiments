"""Google Scholar (SerpApi üzerinden) — Türkiye bağlantılı akademisyenler, h-indeks >= min_h.

VERİ KAYNAĞI
    Google Scholar profilleri (https://scholar.google.com/citations). Google Scholar'ın
    resmi bir API'si yoktur ve doğrudan kazıma (scraping) kullanım koşullarına aykırıdır;
    bu modül YALNIZCA SerpApi'yi (https://serpapi.com/search.json) kullanır:
      1) Keşif: engine=google_scholar_profiles, mauthors=<sorgu>, after_author ile sayfalama
         (sayfa başına 10 profil, her sayfa 1 SerpApi kredisi).
      2) Ayrıntı: engine=google_scholar_author, author_id=<id> → cited_by.table içindeki
         h_index.all (güncel, tüm zamanlar h-indeksi), citations.all, i10_index.all ve
         "since_YYYY" sütunu (son 5 yıl; yıl adı her yıl değişir, genel olarak ayrıştırılır).
         Her yazar 1 kredi. Yapılacak yazar çağrısı sayısı çağrılardan ÖNCE loglanır.

"TÜRKİYE BAĞLANTILI" NE DEMEK (filtre kuralı)
    Google Scholar profil araması doğrulanmış e-posta alan adıyla eşleşir; bu yüzden
    varsayılan sorgu listesi ["edu.tr"]dir. Bir profil şu kurallardan BİRİNE uyarsa tutulur:
      a) Doğrulanmış e-posta alan adı ".tr" ile bitiyor (ör. metu.edu.tr, tubitak.gov.tr), ya da
      b) Sorgu bir alan adıysa (ör. SCHOLAR_QUERIES ile verilen "sabanciuniv.edu") ve profilin
         e-posta alan adı bu alan adına eşit ya da onun alt alan adıysa (kullanıcı bu alan
         adını Türk kurumu olarak açıkça belirtmiştir; .tr olmayan alan adları için gerekli), ya da
      c) Kurum (affiliations) metni Turkey/Türkiye/Turkish ya da bir Türk il adı içeriyor
         (Türkçe karakterler katlanarak, kelime sınırıyla; "Van", "Muş" ve "Ağrı" gibi
         İngilizce sözcük/kısaltmalarla çakışan adlar hariç) — e-postası doğrulanmamış ama
         genel sorguda çıkan profiller için.
    Hiçbirine uymayanlar atılır; sayıları (ve DEBUG'da isimleri) loglanır. Her satırdaki
    "turkiye_baglantisi" sütunu hangi kuralın uyduğunu gösterir (denetim için).
    Not: Bu, e-posta alan adına/kurum metnine göre GÜNCEL bağlılık demektir; Türkiye'den
    ayrılmış ama profilini güncellememiş kişiler listede kalabilir.
    Not: Kuzey Kıbrıs (KKTC) üniversiteleri de .edu.tr alan adı kullanır (ör. emu.edu.tr,
    neu.edu.tr, ciu.edu.tr, ncc.metu.edu.tr); kural (a) gereği listeye GİRERLER. Yalnızca
    Türkiye isteniyorsa "eposta_alani" sütunuyla ayıklayın.
    Not: Kural (c)'deki "Turkish" kelimesi yurt dışındaki "Turkish Studies" bölümleriyle
    yanlış pozitif verebilir (kurum_metni satırlarını gözden geçirin).

KİMLİK BİLGİLERİ
    SERPAPI_API_KEY (ZORUNLU): https://serpapi.com/users/sign_up adresinden hesap açıp
        https://serpapi.com/manage-api-key sayfasından alınır. Ücretsiz plan aylık sınırlı
        sayıda arama verir; tüm Türkiye için ücretli plan gerekebilir. Anahtar yalnızca
        ortam değişkeninden okunur, hiçbir zaman loglanmaz (hata mesajlarında maskelenir).
    İsteğe bağlı ortam değişkenleri:
        SCHOLAR_QUERIES         Virgülle ayrılmış EK sorgular (varsayılan listeye eklenir),
                                ör. "metu.edu.tr,itu.edu.tr,sabanciuniv.edu". Tek geniş "edu.tr"
                                sorgusu Google tarafından kesilebileceğinden üniversite bazında
                                sorgular önerilir. Sonuçlar author_id ile tekilleştirilir.
        SERPAPI_MIN_INTERVAL    İstekler arası bekleme (sn). Verilmezse hesap API'sinin
                                bildirdiği saatlik limitten (3600/limit) hesaplanır, o da
                                yoksa DEFAULT_MIN_INTERVAL kullanılır.
        SCHOLAR_MAX_PAGES       Sorgu başına en fazla keşif sayfası (kredi güvenlik sınırı).
        SCHOLAR_NO_EARLY_STOP   "1" ise sıralamaya dayalı erken durdurma kapatılır.
        SCHOLAR_COUNT_ARTICLES  "1" ise 100'den fazla makalesi olan yazarların makaleleri
                                sayfalanarak tam sayılır (yazar başına ek kredi!).
        SCHOLAR_DEBUG           "1" ise Türkiye dışı sayılıp atılan profiller tek tek loglanır.

BUDAMA (kesin, matematiksel)
    h-indeksi h olan birinin en az h^2 atıfı olmalıdır. Profil listesindeki cited_by < min_h^2
    olan profiller için yazar çağrısı yapılmaz (kayıp yok). Ek olarak Google Scholar profil
    araması sonuçları toplam atıfa göre azalan sıralar; bir sayfadaki TÜM profiller eşiğin
    altındaysa ve o ana kadar gözlenen sıralama azalan ise kalan sayfalar istenmez (loglanır).
    Sıralama bozulması gözlenirse o sorgu için erken durdurma otomatik kapatılır (loglanır).
    cited_by alanı olmayan profiller 0 atıflı sayılır (Scholar 0 atıfta "Cited by" göstermez);
    sayıları loglanır. Alan var ama sayı okunamıyorsa profil BUDANMAZ (yazar çağrısı yapılır).

HATA DAVRANIŞI (sessiz boş/eksik liste olmasın diye)
    - Hiçbir sorgu profil döndürmezse (ör. motor kaldırıldı) ya da görülen hiçbir profilde
      atıf alanı yoksa (şema değişti) RuntimeError fırlatılır; boş liste "başarı" sayılmaz.
    - Bir sorgunun ilk sayfası boşsa, ya da 'sonraki' bağlantısından sonra gelen sayfa
      "sonuç yok" dönerse (Google derin sayfayı kesti) UYARI loglanır.
    - Tek bir yazar çağrısı başarısız olursa loglanıp atlanır (sonda kimlikleriyle listelenir);
      art arda MAX_CONSECUTIVE_AUTHOR_ERRORS hata olursa çalışma RuntimeError ile durur.

BİLİNEN KAPSAM SINIRLARI
    - Yalnızca Google Scholar'da HERKESE AÇIK profili olan akademisyenler bulunur.
    - Google profil aramasını derin sayfalarda kesebilir; "edu.tr" tek başına eksik kalabilir.
    - E-postası doğrulanmamış ve kurum metninde Türkiye/il adı geçmeyen profiller kaçar.
    - .tr dışı alan adı kullanan kurumlar (ör. sabanciuniv.edu) yalnızca SCHOLAR_QUERIES ile
      eklenirse ya da kurum metni kural (c)'ye uyarsa yakalanır.
    - Varsayılan "edu.tr" sorgusu üniversite dışı Türk kurumlarını (gov.tr: TÜBİTAK, Sağlık
      Bakanlığı hastaneleri; org.tr; com.tr: ASELSAN vb.) KAPSAMAZ; bunlar için
      SCHOLAR_QUERIES'e ör. "gov.tr,org.tr,com.tr" ya da "tubitak.gov.tr" ekleyin.
    - Aynı kişinin birden çok Scholar profili varsa ikisi de ayrı satır olarak görünebilir.
    - Scholar h-indeksi otomatik eşleştirmeye dayanır; yanlış atanmış yayınlar şişirebilir.
    - yayin: profil sayfasındaki makale sayısıdır; yazar çağrısı num=100 ile yapılır, 100'den
      az makalede sayı kesindir. Daha fazlasında SCHOLAR_COUNT_ARTICLES=1 değilse yayin=0
      ("bilinmiyor") yazılır ve "yayin_en_az" sütununa alınan makale sayısı (alt sınır) konur.

!!! DOĞRULANAMAYAN API AYRINTILARI (ağ erişimi olmadan, belgelere dair bilgiyle yazıldı) !!!
    - SerpApi "google_scholar_profiles" motorunun hâlâ çalıştığı. Google, Scholar profil
      aramasını (view_op=search_authors) oturum açmaya bağlamış/kısıtlamış olabilir; o zaman
      SerpApi ya hata ya da "sonuç yok" döndürür. Her iki durumda da fetch() RuntimeError
      fırlatır (hiç profil görülmezse), sessizce boş liste dönmez.
    - Google'ın geniş sorgularda kaç sayfadan sonra kestiği (kesilme "sonuç yok" olarak
      görünürse UYARI loglanır; başka biçimde görünürse fark edilemez).
    - Profil yanıtı: "profiles" listesi; alanlar author_id, name, affiliations, email
      ("Verified email at ..."), cited_by (int), interests[].title; sayfalama
      "pagination.next_page_token" (yedek: "pagination.next" URL'sindeki after_author).
    - Profil aramasında "edu.tr" sorgusunun tüm *.edu.tr alt alan adlarıyla eşleştiği ve
      sonuçların atıfa göre azalan sıralandığı.
    - Yazar yanıtı: "cited_by.table" tek anahtarlı sözlüklerden oluşan liste
      ([{"citations": {"all":..,"since_2021":..}}, {"h_index": {...}}, {"i10_index": {...}}]);
      "author" (name, affiliations, email, interests), "articles", "serpapi_pagination.next".
    - google_scholar_author için num (en fazla 100) ve start parametreleri.
    - Hesap API'si https://serpapi.com/account.json (kredi harcamaz) ve alan adları
      total_searches_left / plan_searches_left / account_rate_limit_per_hour.
    - Sonuçsuz aramalarda HTTP 200 + {"error": "Google hasn't returned any results ..."}.
    Bu ayrıntıların hepsi aşağıdaki modül sabitlerinde toplanmıştır; yanıtlar savunmacı
    biçimde (alternatif alan adlarıyla) ayrıştırılır.
"""
import os
import re
import unicodedata
import urllib.parse

from common import http_get_json, log

SOURCE_NAME = "Google Scholar (SerpApi)"
REQUIRED_ENV = ["SERPAPI_API_KEY"]
OPTIONAL_ENV = ["SCHOLAR_QUERIES", "SERPAPI_MIN_INTERVAL", "SCHOLAR_MAX_PAGES",
                "SCHOLAR_NO_EARLY_STOP", "SCHOLAR_COUNT_ARTICLES", "SCHOLAR_DEBUG"]

# --- API sabitleri (doğrulanamayanlar burada; kolayca değiştirilebilir) -------------------
SERPAPI_URL = "https://serpapi.com/search.json"
SERPAPI_ACCOUNT_URL = "https://serpapi.com/account.json"
ENGINE_PROFILES = "google_scholar_profiles"
ENGINE_AUTHOR = "google_scholar_author"
PARAM_PROFILES_QUERY = "mauthors"
PARAM_PROFILES_AFTER = "after_author"
PARAM_AUTHOR_ID = "author_id"
PARAM_AUTHOR_NUM = "num"
PARAM_AUTHOR_START = "start"
AUTHOR_NUM = 100  # yazar çağrısında makale sayısı (en fazla 100)
MAX_ARTICLE_PAGES = 50  # makale sayımında yazar başına en fazla ek sayfa (kredi güvenliği)
HL = "en"         # "Verified email at ..." metni ve anahtar adları için İngilizce arayüz

PROFILE_LIST_KEYS = ("profiles", "profile_results", "authors")
PROFILE_ID_KEYS = ("author_id", "id", "user_id")
PROFILE_CITED_KEYS = ("cited_by", "cited_by_count", "citations")
PAGINATION_KEYS = ("pagination", "serpapi_pagination")
NEXT_TOKEN_KEYS = ("next_page_token", "after_author", "next_token")
TABLE_KEY_ALIASES = {
    "citations": "citations", "cited_by": "citations", "citation": "citations",
    "h_index": "h_index", "hindex": "h_index", "h-index": "h_index",
    "i10_index": "i10_index", "i10index": "i10_index", "i10-index": "i10_index",
}
NO_RESULTS_MARKERS = ("hasn't returned any results", "has not returned any results",
                      "no results")
ACCOUNT_LEFT_KEYS = ("total_searches_left", "plan_searches_left")
ACCOUNT_RATE_KEY = "account_rate_limit_per_hour"
# cited_by bazen {"value"/"total": n, "link": ...} biçiminde gelebilir (diğer Scholar
# motorlarında olduğu gibi); bu durumda sayı bu anahtarlardan okunur.
CITED_DICT_KEYS = ("value", "total", "all", "count")

DEFAULT_QUERIES = ["edu.tr"]
DEFAULT_MIN_INTERVAL = 0.5
PROFILE_URL_TMPL = "https://scholar.google.com/citations?user={}"
# Art arda bu kadar yazar çağrısı başarısız olursa (kredi bitti, anahtar iptal, SerpApi
# erişilemez) çalışma durdurulur; tekil hatalar loglanıp atlanır.
MAX_CONSECUTIVE_AUTHOR_ERRORS = 5
_NO_RESULTS = "_serpapi_sonuc_yok"  # _Client.get'in "sonuç yok" yanıtına koyduğu işaret

# Kural (c): kurum metninde aranacak ifadeler (Türkçe karakterler katlanmış, küçük harf).
TURKEY_KEYWORDS = ["turkey", "turkiye", "turkish", "republic of turkey", "universitesi",
                   "tubitak", "hacettepe", "bogazici", "bilkent", "odtu", "metu",
                   "middle east technical university", "yuzuncu yil", "ibrahim cecen"]
# 81 il. Yanlış pozitif riski nedeniyle hariç: "van", "mus" ve "agri" (katlanınca Ağrı ->
# "agri"; İngilizcede "Agri-Food Canada", "Dept. of Agri. Economics" ile eşleşiyordu).
# Van Yüzüncü Yıl ve Ağrı İbrahim Çeçen üniversiteleri anahtar kelimelerle yakalanır.
TURKISH_PROVINCES = [
    "adana", "adiyaman", "afyon", "afyonkarahisar", "aksaray", "amasya", "ankara",
    "antalya", "ardahan", "artvin", "aydin", "balikesir", "bartin", "batman", "bayburt",
    "bilecik", "bingol", "bitlis", "bolu", "burdur", "bursa", "canakkale", "cankiri",
    "corum", "denizli", "diyarbakir", "duzce", "edirne", "elazig", "erzincan", "erzurum",
    "eskisehir", "gaziantep", "giresun", "gumushane", "hakkari", "hatay", "igdir",
    "isparta", "istanbul", "izmir", "kahramanmaras", "karabuk", "karaman", "kars",
    "kastamonu", "kayseri", "kilis", "kirikkale", "kirklareli", "kirsehir", "kocaeli",
    "konya", "kutahya", "malatya", "manisa", "mardin", "mersin", "mugla", "nevsehir",
    "nigde", "ordu", "osmaniye", "rize", "sakarya", "samsun", "sanliurfa", "siirt",
    "sinop", "sirnak", "sivas", "tekirdag", "tokat", "trabzon", "tunceli", "usak",
    "yalova", "yozgat", "zonguldak",
]
_TR_MAP = str.maketrans({"ı": "i", "İ": "i", "ş": "s", "Ş": "s", "ğ": "g", "Ğ": "g",
                         "ü": "u", "Ü": "u", "ö": "o", "Ö": "o", "ç": "c", "Ç": "c"})
_TR_RE = re.compile(r"\b(" + "|".join(re.escape(w) for w in
                                       sorted(TURKEY_KEYWORDS + TURKISH_PROVINCES,
                                              key=len, reverse=True)) + r")\b")
_SINCE_RE = re.compile(r"^since[_\s-]*(\d{4})$", re.I)
_DOMAIN_RE = re.compile(r"([A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+)\s*\.?\s*$")


# --- yardımcılar ---------------------------------------------------------------------------
def _s(v):
    """Metin alanını güvenle str'ye çevirir (None -> "", liste -> virgülle birleşik)."""
    if v is None:
        return ""
    if isinstance(v, str):
        return v.strip()
    if isinstance(v, (list, tuple)):
        return ", ".join(x for x in (_s(i) for i in v) if x)
    if isinstance(v, dict):
        return _s(v.get("name") or v.get("title") or v.get("text"))
    return str(v).strip()


def _fold(text):
    s = _s(text).translate(_TR_MAP).lower()
    s = unicodedata.normalize("NFKD", s)
    return "".join(c for c in s if not unicodedata.combining(c))


def _to_int(v):
    """int, float, "1,234", "Cited by 1.234" gibi değerleri int'e çevirir; olmazsa None.
    Sözlük/liste için None döner (içindeki bağlantı rakamlarını birleştirmemek için)."""
    if v is None or isinstance(v, bool):
        return None
    if isinstance(v, (int, float)):
        return int(v)
    if isinstance(v, (dict, list, tuple)):
        return None
    digits = re.sub(r"[^\d]", "", str(v))
    return int(digits) if digits else None


def _cited_value(raw):
    """Profil listesindeki cited_by -> (sayı, durum). durum: 'ok', 'yok' (alan yok ->
    Scholar 0 atıfta 'Cited by' göstermez, 0 sayılır) ya da 'okunamadi' (alan var ama
    sayı çıkarılamadı -> bilinmiyor; budanmaz, yazar çağrısıyla kontrol edilir)."""
    if raw is None:
        return 0, "yok"
    if isinstance(raw, dict):
        v = _to_int(_first(raw, CITED_DICT_KEYS))
    else:
        v = _to_int(raw)
    return (v, "ok") if v is not None else (None, "okunamadi")


def _first(d, keys, default=None):
    if not isinstance(d, dict):
        return default
    for k in keys:
        if d.get(k) is not None:
            return d[k]
    return default


def _env_flag(name):
    return (os.environ.get(name) or "").strip().lower() in ("1", "true", "yes", "evet")


def _env_int(name):
    try:
        v = int((os.environ.get(name) or "").strip())
        return v if v > 0 else None
    except ValueError:
        return None


def _queries():
    extra = [q.strip() for q in (os.environ.get("SCHOLAR_QUERIES") or "").split(",")]
    out = []
    for q in DEFAULT_QUERIES + extra:
        if q and q.lower() not in [o.lower() for o in out]:
            out.append(q)
    return out


def _is_domain_query(q):
    return bool(re.fullmatch(r"[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+", q or ""))


def email_domain(email):
    """'Verified email at cs.metu.edu.tr - Homepage' -> 'cs.metu.edu.tr'."""
    s = _s(email).split(" - ")[0].strip()
    if not s:
        return ""
    if "@" in s:
        s = s.rsplit("@", 1)[1]
    m = _DOMAIN_RE.search(s)
    return m.group(1).lower() if m else ""


def turkey_reason(profile_email, affiliations, query):
    """Profilin Türkiye bağlantısını açıklayan kısa etiket döner; bağlantı yoksa None."""
    dom = email_domain(profile_email)
    if dom.endswith(".tr"):
        return "eposta_tr"
    q = (query or "").lower().strip()
    if dom and _is_domain_query(q) and (dom == q or dom.endswith("." + q)):
        return "eposta_sorgu"
    if _TR_RE.search(_fold(affiliations)):
        return "kurum_metni"
    return None


def _interests(obj):
    out = []
    for it in (obj or []) if isinstance(obj, list) else []:
        t = _s(it.get("title") if isinstance(it, dict) else it)
        if t:
            out.append(t)
    return ", ".join(out)


def _author_id(p):
    aid = _first(p, PROFILE_ID_KEYS)
    if aid:
        return str(aid)
    link = _s((p or {}).get("link"))
    vals = urllib.parse.parse_qs(urllib.parse.urlparse(link).query).get("user")
    return vals[0] if vals else None


def _next_token(data):
    for pk in PAGINATION_KEYS:
        pag = data.get(pk)
        if not isinstance(pag, dict):
            continue
        tok = _first(pag, NEXT_TOKEN_KEYS)
        if tok:
            return str(tok)
        nxt = pag.get("next")
        if nxt:
            vals = urllib.parse.parse_qs(urllib.parse.urlparse(str(nxt)).query)
            if vals.get(PARAM_PROFILES_AFTER):
                return vals[PARAM_PROFILES_AFTER][0]
    return None


def _has_next(data):
    for pk in PAGINATION_KEYS:
        pag = data.get(pk)
        if isinstance(pag, dict) and (pag.get("next") or pag.get("next_link")):
            return True
    return False


def parse_cited_table(cited_by):
    """cited_by.table -> {'citations': {...}, 'h_index': {...}, 'i10_index': {...}}.
    Hem tek anahtarlı sözlük listesi hem düz sözlük biçimini kabul eder."""
    table = cited_by.get("table") if isinstance(cited_by, dict) else None
    if table is None and isinstance(cited_by, dict):
        table = {k: v for k, v in cited_by.items() if k != "graph"}
    entries = table if isinstance(table, list) else [table] if isinstance(table, dict) else []
    out = {}
    for e in entries:
        if not isinstance(e, dict):
            continue
        for k, v in e.items():
            name = TABLE_KEY_ALIASES.get(str(k).strip().lower().replace(" ", "_"))
            if not name:
                continue
            if isinstance(v, dict):
                out[name] = v
            elif _to_int(v) is not None:  # {"h_index": 31} gibi tek değer -> tüm zamanlar
                out[name] = {"all": v}
    return out


def split_all_since(metric):
    """{'all': 10, 'since_2021': 7} -> (10, 7, 2021). Eksikse None."""
    if not isinstance(metric, dict):
        return None, None, None
    all_v, since_v, year = None, None, None
    for k, v in metric.items():
        key = str(k).strip().lower()
        if key in ("all", "total", "all_time"):
            all_v = _to_int(v)
        else:
            m = _SINCE_RE.match(key)
            if m and (year is None or int(m.group(1)) > year):
                year, since_v = int(m.group(1)), _to_int(v)
    return all_v, since_v, year


class _Client:
    def __init__(self, api_key, min_interval):
        self.api_key = api_key
        self.min_interval = min_interval
        self.calls = 0

    def _redact(self, text):
        s = str(text)
        if self.api_key:
            s = s.replace(self.api_key, "***")
            s = s.replace(urllib.parse.quote_plus(self.api_key), "***")
        return s

    def get(self, url, params):
        p = dict(params)
        p["api_key"] = self.api_key
        self.calls += 1
        try:
            data = http_get_json(url, params=p, min_interval=self.min_interval)
        except RuntimeError as e:
            raise RuntimeError(self._redact(e)) from None
        if not isinstance(data, dict):
            return {}
        err = data.get("error")
        if err:
            if any(m in str(err).lower() for m in NO_RESULTS_MARKERS):
                # Boş sayfa olarak döner ama işaretlenir: çağıran, bunun beklenmedik
                # olduğu yerlerde (ilk sayfa, 'sonraki' bağlantısından sonra) uyarır.
                return {_NO_RESULTS: self._redact(err)}
            raise RuntimeError("SerpApi hatası: " + self._redact(err))
        return data


def _account_info(api_key):
    """Kalan kredi ve saatlik limit (kredi harcamaz). Hata olursa (None, None)."""
    try:
        data = http_get_json(SERPAPI_ACCOUNT_URL, params={"api_key": api_key}, retries=2)
    except Exception as e:  # noqa: BLE001 - bilgilendirme amaçlı, akışı bozmasın
        log(f"[scholar] hesap bilgisi alınamadı: {str(e).replace(api_key, '***')[:200]}")
        return None, None
    if not isinstance(data, dict):
        return None, None
    return _to_int(_first(data, ACCOUNT_LEFT_KEYS)), _to_int(data.get(ACCOUNT_RATE_KEY))


def _min_interval(rate_per_hour):
    env = os.environ.get("SERPAPI_MIN_INTERVAL")
    if env:
        try:
            return max(0.0, float(env))
        except ValueError:
            log(f"[scholar] SERPAPI_MIN_INTERVAL geçersiz ({env!r}), yok sayıldı")
    if rate_per_hour:
        return 3600.0 / rate_per_hour
    return DEFAULT_MIN_INTERVAL


# --- keşif ---------------------------------------------------------------------------------
def _discover(client, query, threshold, candidates, stats, limit, max_pages, early_stop):
    """Bir sorgunun profil sayfalarını gezer; eşik üstü + Türkiye bağlantılı yeni profilleri
    candidates'e ekler. limit dolarsa False döner (keşfi durdur)."""
    token, seen_tokens, page = None, set(), 0
    prev_cited, sorted_ok = None, True
    while True:
        params = {"engine": ENGINE_PROFILES, PARAM_PROFILES_QUERY: query, "hl": HL}
        if token:
            params[PARAM_PROFILES_AFTER] = token
        data = client.get(SERPAPI_URL, params)
        page += 1
        if data.get(_NO_RESULTS):
            if page == 1:
                log(f"[scholar] UYARI '{query}': sorgu hiç sonuç döndürmedi "
                    f"({str(data[_NO_RESULTS])[:150]})")
            else:
                # Önceki sayfa 'sonraki' bağlantısı verdiği halde bu sayfa boş: Google derin
                # sayfaları kesmiş/engellemiş olabilir. Sessizce bitirmek yazar kaçırabilir.
                stats["kesilen_sorgu"] += 1
                log(f"[scholar] UYARI '{query}': sayfa {page} 'sonuç yok' döndü (önceki "
                    f"sayfada 'sonraki' bağlantısı vardı); sorgu burada KESİLDİ. Son görülen "
                    f"atıf {prev_cited}; bu değer eşik ({threshold}) ve üstündeyse eşik üstü "
                    f"profiller kaçırılmış olabilir (üniversite bazlı SCHOLAR_QUERIES ekleyin)")
            break
        profiles = _first(data, PROFILE_LIST_KEYS, []) or []
        if not isinstance(profiles, list):
            profiles = []
        page_above, page_known = 0, 0
        for p in profiles:
            if not isinstance(p, dict):
                continue
            stats["gorulen"] += 1
            cited, status = _cited_value(_first(p, PROFILE_CITED_KEYS))
            if status == "okunamadi":
                # Alan var ama sayı okunamadı: bilinmiyor -> budama yok (yazar çağrısıyla
                # kontrol edilir), sıralama denetimine katılmaz, erken durdurmayı engeller.
                stats["atif_okunamadi"] += 1
            else:
                if status == "yok":
                    stats["atif_yok"] += 1
                else:
                    page_known += 1
                if prev_cited is not None and cited > prev_cited and sorted_ok:
                    sorted_ok = False
                    log(f"[scholar] '{query}': sonuçlar atıfa göre azalan sıralı DEĞİL "
                        f"({prev_cited} -> {cited}); bu sorguda erken durdurma kapatıldı")
                prev_cited = cited
                if cited < threshold:
                    stats["budanan_atif"] += 1
                    continue
            page_above += 1
            aid = _author_id(p)
            if not aid:
                stats["id_yok"] += 1
                log(f"[scholar] UYARI: author_id'siz eşik üstü profil atlandı: "
                    f"{_s(p.get('name'))} | {_s(p.get('affiliations'))}")
                continue
            if aid in candidates:
                stats["tekrar"] += 1
                continue
            reason = turkey_reason(p.get("email"), p.get("affiliations"), query)
            if not reason:
                stats["turkiye_disi"] += 1
                if _env_flag("SCHOLAR_DEBUG"):
                    log(f"[scholar]   Türkiye dışı sayıldı: {p.get('name')} | "
                        f"{p.get('affiliations')} | {p.get('email')}")
                continue
            candidates[aid] = {"profile": p, "query": query, "baglanti": reason}
            if limit is not None and len(candidates) >= limit:
                log(f"[scholar] limit={limit} aday doldu, keşif durduruldu")
                return False
        log(f"[scholar] '{query}' sayfa {page}: {len(profiles)} profil, "
            f"{page_above} eşik üstü, toplam aday {len(candidates)}")
        if page == 1 and profiles and not page_known:
            log(f"[scholar] UYARI '{query}': ilk sayfadaki hiçbir profilde sayısal cited_by "
                f"yok; yanıt şeması değişmiş olabilir (PROFILE_CITED_KEYS)")
        token_next = _next_token(data)
        if not token_next:
            break
        if token_next in seen_tokens:
            log(f"[scholar] UYARI '{query}': aynı sayfa belirteci tekrarlandı, döngü kesildi "
                f"(son görülen atıf {prev_cited}; eşik üstüyse profiller kaçırılmış olabilir)")
            break
        if early_stop and sorted_ok and profiles and page_above == 0:
            log(f"[scholar] '{query}': sayfa {page} tamamen eşik ({threshold} atıf) altında; "
                f"sonuçlar azalan sıralı olduğundan kalan sayfalar atlandı (erken durdurma; "
                f"Scholar'ın atıfa göre sıralamasına dayanır, kapatmak için "
                f"SCHOLAR_NO_EARLY_STOP=1)")
            stats["erken_durdurma"] += 1
            break
        if max_pages and page >= max_pages:
            log(f"[scholar] UYARI '{query}': SCHOLAR_MAX_PAGES={max_pages} sınırına ulaşıldı; "
                f"eşik üstü profiller KAÇIRILMIŞ olabilir")
            break
        seen_tokens.add(token_next)
        token = token_next
    return True


# --- yazar ayrıntısı -----------------------------------------------------------------------
def _article_key(arts):
    a = arts[0] if arts and isinstance(arts[0], dict) else {}
    return (_s(a.get("citation_id")), _s(a.get("title")), _s(a.get("year")))


def _count_articles(client, author_id, first_arts):
    """Makaleleri start ile sayfalayarak sayar (sayfa başına 1 kredi).
    (toplam, kesin_mi) döner; kesin değilse toplam bir alt sınırdır."""
    total = len(first_arts)
    prev_key = _article_key(first_arts)
    for _ in range(MAX_ARTICLE_PAGES):
        data = client.get(SERPAPI_URL, {"engine": ENGINE_AUTHOR, PARAM_AUTHOR_ID: author_id,
                                        "hl": HL, PARAM_AUTHOR_NUM: AUTHOR_NUM,
                                        PARAM_AUTHOR_START: total})
        arts = data.get("articles")
        if not isinstance(arts, list) or not arts:
            return total, True
        key = _article_key(arts)
        if key == prev_key and any(key):
            log(f"[scholar]   UYARI {author_id}: makale sayfası tekrarlandı (start yok "
                f"sayılmış olabilir); sayım {total} ile kesildi")
            return total, False
        prev_key = key
        total += len(arts)
        if len(arts) < AUTHOR_NUM:
            return total, True
        if any(k in data for k in PAGINATION_KEYS) and not _has_next(data):
            return total, True
    log(f"[scholar]   UYARI {author_id}: MAX_ARTICLE_PAGES={MAX_ARTICLE_PAGES} sınırı; "
        f"makale sayısı en az {total}")
    return total, False


def _author_row(client, author_id, cand, count_articles):
    prof = cand["profile"]
    data = client.get(SERPAPI_URL, {"engine": ENGINE_AUTHOR, PARAM_AUTHOR_ID: author_id,
                                    "hl": HL, PARAM_AUTHOR_NUM: AUTHOR_NUM})
    author = data.get("author") if isinstance(data.get("author"), dict) else {}
    table = parse_cited_table(data.get("cited_by"))
    h_all, h_since, year = split_all_since(table.get("h_index"))
    c_all, c_since, _ = split_all_since(table.get("citations"))
    i10_all, _, _ = split_all_since(table.get("i10_index"))
    if h_all is None:
        return None
    if c_all is None:
        c_all = _to_int(_first(prof, PROFILE_CITED_KEYS)) or 0

    arts = data.get("articles")
    arts = arts if isinstance(arts, list) else []
    n_arts = len(arts)
    truncated = _has_next(data) or (
        n_arts >= AUTHOR_NUM and not any(k in data for k in PAGINATION_KEYS))
    yayin_en_az = n_arts
    if not truncated:
        yayin = n_arts
    elif count_articles:
        try:
            total, exact = _count_articles(client, author_id, arts)
        except Exception as e:  # noqa: BLE001 - sayım hatası h-indeks satırını kaybettirmesin
            log(f"[scholar]   UYARI {author_id}: makale sayımı başarısız "
                f"({client._redact(e)[:200]}); yayin bilinmiyor")
            total, exact = n_arts, False
        yayin_en_az = total
        yayin = total if exact else 0
    else:
        yayin = 0  # bilinmiyor (>= yayin_en_az)

    row = {
        "isim": _s(author.get("name")) or _s(prof.get("name")),
        "h_indeks": h_all,
        "atif": c_all,
        "yayin": yayin,
        "kurum": _s(author.get("affiliations")) or _s(prof.get("affiliations")),
        "alan": _interests(author.get("interests")) or _interests(prof.get("interests")),
        "kaynak_id": author_id,
        "profil_url": PROFILE_URL_TMPL.format(urllib.parse.quote(author_id)),
        "i10_indeks": i10_all if i10_all is not None else "",
        "h_indeks_son5yil": h_since if h_since is not None else "",
        "atif_son5yil": c_since if c_since is not None else "",
        "son5yil_baslangic": year or "",
        "yayin_en_az": yayin_en_az,
        "eposta_alani": email_domain(author.get("email") or prof.get("email")),
        "turkiye_baglantisi": cand["baglanti"],
        "sorgu": cand["query"],
    }
    return row


# --- giriş noktası -------------------------------------------------------------------------
def fetch(min_h=10, limit=None):
    api_key = (os.environ.get("SERPAPI_API_KEY") or "").strip()
    if not api_key:
        raise RuntimeError("SERPAPI_API_KEY ortam değişkeni gerekli "
                           "(https://serpapi.com/manage-api-key)")
    if limit is not None and limit <= 0:
        log(f"[scholar] limit={limit}: hiçbir aday işlenmeyecek")
        return []
    threshold = max(0, min_h) ** 2
    queries = _queries()
    early_stop = not _env_flag("SCHOLAR_NO_EARLY_STOP")
    max_pages = _env_int("SCHOLAR_MAX_PAGES")
    count_articles = _env_flag("SCHOLAR_COUNT_ARTICLES")

    left, rate = _account_info(api_key)
    interval = _min_interval(rate)
    log(f"[scholar] sorgular: {queries}; atıf eşiği (min_h^2) = {threshold}; "
        f"kalan kredi: {left if left is not None else '?'}; istek aralığı {interval:.2f}s")
    client = _Client(api_key, interval)

    candidates = {}
    stats = {k: 0 for k in ("gorulen", "atif_yok", "atif_okunamadi", "budanan_atif",
                            "id_yok", "tekrar", "turkiye_disi", "erken_durdurma",
                            "kesilen_sorgu")}
    for q in queries:
        if not _discover(client, q, threshold, candidates, stats, limit, max_pages,
                         early_stop):
            break
    log(f"[scholar] keşif bitti ({client.calls} kredi): {stats['gorulen']} profil görüldü, "
        f"{stats['budanan_atif']} atıf < {threshold} nedeniyle budandı "
        f"({stats['atif_yok']} profilde cited_by yoktu, 0 sayıldı; "
        f"{stats['atif_okunamadi']} profilde okunamadı, budanmadı), "
        f"{stats['turkiye_disi']} Türkiye dışı, {stats['tekrar']} tekrar, "
        f"{stats['id_yok']} author_id'siz atıldı")
    # Boş liste "başarı" gibi görünmesin: profil araması hiç sonuç vermediyse (motor kaldırıldı,
    # Google profil aramasını kısıtladı vb.) ya da hiçbir profilde atıf alanı yoksa (şema
    # değişti -> herkes 0 sayılıp budanırdı) çalışma hata ile durur.
    if stats["gorulen"] == 0:
        raise RuntimeError(
            f"Google Scholar profil araması hiç profil döndürmedi (sorgular: {queries}). "
            f"'{ENGINE_PROFILES}' motoru kullanım dışı kalmış ya da Google profil aramasını "
            f"kısıtlamış olabilir; boş liste yazılmadı.")
    if stats["atif_yok"] == stats["gorulen"]:
        raise RuntimeError(
            f"Görülen {stats['gorulen']} profilin hiçbirinde atıf (cited_by) alanı yok; "
            f"yanıt şeması değişmiş olabilir (PROFILE_CITED_KEYS={PROFILE_CITED_KEYS}). "
            f"Herkes 0 atıflı sayılıp budanacağından çalışma durduruldu.")
    if stats["kesilen_sorgu"]:
        log(f"[scholar] UYARI: {stats['kesilen_sorgu']} sorgu derin sayfada 'sonuç yok' ile "
            f"kesildi; liste EKSİK olabilir (yukarıdaki uyarılara bakın)")

    n = len(candidates)
    log(f"[scholar] {n} yazar çağrısı yapılacak (~{n} SerpApi kredisi"
        f"{', makale sayımı için ek krediler' if count_articles else ''})")
    if left is not None and n > left:
        log(f"[scholar] UYARI: kalan kredi ({left}) yazar çağrısı sayısından ({n}) az; "
            f"kredi bitince istekler hata verecek")

    rows, missing_h, below, failed, consecutive = [], 0, 0, [], 0
    for i, (aid, cand) in enumerate(candidates.items(), 1):
        name = _s(cand["profile"].get("name"))
        try:
            row = _author_row(client, aid, cand, count_articles)
        except Exception as e:  # noqa: BLE001 - tek yazarın hatası tüm çalışmayı bitirmesin
            row, msg = False, client._redact(e)[:300]
            failed.append(aid)
            consecutive += 1
            log(f"[scholar]   UYARI yazar çağrısı başarısız: {aid} ({name}): "
                f"{type(e).__name__}: {msg}")
            if consecutive >= MAX_CONSECUTIVE_AUTHOR_ERRORS:
                raise RuntimeError(
                    f"Art arda {consecutive} yazar çağrısı başarısız (son: {msg[:200]}); "
                    f"kredi bitmiş, anahtar geçersiz ya da SerpApi erişilemiyor olabilir. "
                    f"{i}/{n} aday işlenmişti.") from None
        else:
            consecutive = 0
        if row is None:
            missing_h += 1
            log(f"[scholar]   h-indeks okunamadı: {aid} ({name})")
        elif row is False:
            pass
        elif row["h_indeks"] >= min_h:
            rows.append(row)
        else:
            below += 1
        if i % 50 == 0 or i == n:
            log(f"[scholar]   {i}/{n} yazar işlendi, {len(rows)} tanesi h >= {min_h}")
    truncated = sum(1 for r in rows if r["yayin"] == 0 and r["yayin_en_az"] > 0)
    log(f"[scholar] bitti: {len(rows)} akademisyen h >= {min_h}; {below} eşik altı, "
        f"{missing_h} h-indekssiz; {truncated} kişide yayin bilinmiyor (0); "
        f"toplam {client.calls} SerpApi isteği")
    if failed:
        log(f"[scholar] UYARI: {len(failed)} yazar alınamadı, liste EKSİK olabilir: "
            f"{', '.join(failed[:30])}{' ...' if len(failed) > 30 else ''}")
    return rows
