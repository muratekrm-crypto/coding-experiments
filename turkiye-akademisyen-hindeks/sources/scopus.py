"""Scopus kaynağı (Elsevier API'leri): Türkiye'ye bağlı, güncel h-indeksi >= min_h olan yazarlar.

Veri kaynağı
------------
Elsevier Scopus API'leri (https://dev.elsevier.com), taban adres https://api.elsevier.com:
  1. Affiliation Search  ``/content/search/affiliation``  -> Türkiye'deki Scopus kurum
     kimliklerini (AF-ID) listeler (sorgu: ``AFFIL_QUERY`` = ``AFFIL-COUNTRY(turkey)``).
  2. Author Search       ``/content/search/author``       -> her kurum (grubu) için
     ``AF-ID(...)`` sorgusuyla yazarları listeler.
  3. Author Retrieval    ``/content/author/author_id/<id1,id2,...>`` (``view=METRICS``)
     -> h-indeks, toplam atıf (citation-count) ve yayın sayısı (document-count).
Profil bağlantısı: https://www.scopus.com/authid/detail.uri?authorId=<id>

"Türkiye'ye bağlı" ne demek
---------------------------
Yazar, Scopus'ta ülkesi Türkiye olan bir kurum kimliğiyle (AF-ID) Author Search'te
eşleşiyor VE Scopus profilindeki güncel kurumu (``affiliation-current``) Türkiye'de.
Author Search sonucunda güncel kurumlarının ülkesi bilinen ve hiçbiri Türkiye olmayan
yazarlar (ör. yurt dışına taşınmış) tanım gereği atlanır; sayısı loglanır. Güncel kurum
bilgisi boş/eksik olan yazarlar ELENMEZ (güvenli taraf). ``kurum`` sütunu yazarın
Türkiye'deki güncel kurum adlarını içerir (ülke bilinmiyorsa tüm güncel kurumlar).

Kimlik bilgileri
----------------
Zorunlu:
  * ELSEVIER_API_KEY : https://dev.elsevier.com adresinde Elsevier hesabıyla giriş
    yapıp "I want an API Key" ile oluşturulur. ``X-ELS-APIKey`` başlığıyla gönderilir.
    ÖNEMLİ: Scopus Search/Retrieval API'leri yalnızca Scopus aboneliği olan bir kurumun
    ağından (IP tanıma) ya da kurumsal token ile kullanılabilir; aboneliği olmayan
    istemciler HTTP 401/403 ("not entitled") alır. Bu modül bu durumda açık bir hata
    mesajıyla durur. Anahtar asla loglanmaz (yalnızca başlıkta gönderilir).
İsteğe bağlı:
  * ELSEVIER_INSTTOKEN : Kurum ağı dışından erişim için Elsevier'in kuruma verdiği
    "institutional token"; ``X-ELS-Insttoken`` başlığıyla gönderilir. Kütüphaneniz /
    Elsevier hesap temsilcinizden talep edilir.

Yöntem ve kesin budama
----------------------
* Kurumlar ``start``/``count`` ile sayfalanır (``count`` <= 200). Scopus her aramada en
  fazla 5000 sonuç döndürür (``start + count <= 5000``). Kurum sayısı 5000'i aşarsa sorgu
  81 il adıyla ``AFFIL-CITY(...)`` ile bölünür, ayrıca HİÇBİR ile uymayanlar için bir
  "kalan" sorgusu (``AND NOT (AFFIL-CITY(a) OR ...)``) atılır; böylece bölme kümesinin
  birleşimi orijinal sorguya eşittir. Yine de 5000'i aşan parça olursa YÜKSEK SESLE
  ("!!! KESİLDİ") loglanır. Sıralı istenen kurum sayfalarının sırası da denetlenir;
  tutarsızsa bu uç noktada ``sort`` kapatılır ve sorgu baştan sıralamasız alınır.
* Yazar araması: kurumlar ``AFID_GROUP_SIZE`` (25) kimlikli ``AF-ID(a) OR AF-ID(b) ...``
  gruplarıyla sorgulanır (istek/kota tasarrufu). Sonuçlar ``sort=-document-count`` ile
  yayın sayısına göre azalan sıralı istenir:
    - Sıralı bir sayfanın son yazarının yayın sayısı < min_h ise sonraki sayfalardaki
      herkes de < min_h yayına sahiptir; h >= min_h için en az min_h yayın gerektiğinden
      sayfalama KESİN olarak durdurulur. Sıralamaya yalnızca sayfalar gerçekten azalan
      sıralı gözlenirse (en az ``SORT_EVIDENCE_MIN`` kayıt) güvenilir; sıralama bozuk
      gözlenirse ``sort`` ve erken durdurma tüm çalışma için kapatılır, o sorgu BAŞTAN
      sıralamasız sayfalanır (sıralı ve sıralamasız sayfaları karıştırmak kayıt
      atlatabilir) ve daha önceki erken durdurma sayısı yüksek sesle loglanır. Sunucu
      ``sort`` parametresini reddederse (HTTP 400) sıralamasız devam edilir; bu bir
      sorgunun ortasında olursa o sorgu da baştan sıralamasız alınır.
    - Bir sorgu 5000'i aşarsa önce sıralı listenin 5000. sırasındaki yazara bakılır
      (tek "yoklama" isteği); onun yayın sayısı < min_h ise ilk 5000 yeterlidir.
      Değilse: grup ikiye bölünür (tek kimliğe kadar), tek kimlik hâlâ büyükse
      ``SUBJAREA(<kod>)`` ile 27 Scopus konu alanına + "kalan" sorgusuna, o da büyükse
      ``AUTHLAST(<harf>*)`` ile soyadı baş harfine + "kalan" sorgusuna bölünür. Sonrasında
      hâlâ 5000'i aşan parça olursa ilk 5000 alınır ve "!!! KESİLDİ" loglanır.
* Kesin budama: Author Search'teki ``document-count`` < min_h olan yazarlar için metrik
  isteği atılmaz (h-indeks yayın sayısını aşamaz). Yayın sayısı bilinmeyenler budanmaz.
* Yazar kimlikleri (``dc:identifier`` = ``AUTHOR_ID:...``) tekilleştirilir.
* Metrikler Author Retrieval ile ``RETRIEVAL_BATCH`` (25) virgüllü kimlikle toplu çekilir
  (önce yol biçimi ``/content/author/author_id/a,b,c``). Toplu istek başarısız olursa
  önce diğer belgelenmiş çoklu biçim ``/content/author?author_id=a,b,c`` denenir; o da
  olmazsa grup tek tek alınır. Tek tek moda (kota 25 kat artar) ancak art arda
  ``BATCH_FAILS_BEFORE_SINGLE`` toplu istek başarısız olup tekliler başarılı olursa
  geçilir (tek bir geçici hata yüzünden değil). Toplu yanıtta eksik kalan kimlikler tek
  tek istenir; profil birleştirilmişse yanıt yeni kimlikle gelir ve satır o kimlikle
  (arama bilgisi eski kimlikten alınarak) eklenir. Alınamayanların sayısı loglanır.
  Yalnızca h-indeks >= min_h olanlar döndürülür.
* Hız sınırı: istekler arasında ``MIN_INTERVAL`` (0.5 s, ~2 istek/sn) beklenir; 429/5xx
  ``common.http_get_json`` tarafından üstel geri çekilmeyle tekrar denenir.

Kotalar
-------
Elsevier API anahtarı başına HAFTALIK kotalar uygular (dev.elsevier.com "API Key
Settings"; bilinen değerler yaklaşık: Author Search ~5.000/hafta ve ~2 istek/sn,
Author Retrieval ~5.000/hafta ve ~3 istek/sn, Affiliation Search ~5.000/hafta).
Türkiye'nin tamamı için gereken istek sayısı bu kotalara yaklaşabilir/aşabilir; kota
dolunca API 429 döner ve modül birkaç denemeden sonra hata verir. Gerekirse Elsevier'den
kota artışı istenmelidir. Çalışma sonunda uç nokta başına istek sayıları loglanır.
Deneme için ``limit`` kullanın.

Bilinen kapsam sınırlamaları
----------------------------
* Scopus h-indeksi yalnızca Scopus'ta indekslenen (1970 sonrası atıf verisi olan)
  yayınlardan hesaplanır; Google Scholar'dan genellikle düşük, WoS'tan farklıdır.
* Yazar profilleri Scopus'un otomatik ayrıştırmasıdır: bir kişi birden fazla profile
  bölünebilir (her biri ayrı satır, h düşük görünür) veya profiller birleşebilir.
* "Güncel kurum" yazarın son yayınlarından türetilir; gecikmeli güncellenebilir.
  Akademisyen olmayan (hastane, şirket) yazarlar da listede yer alabilir.
* Kurum araması Türkiye için kurum profili olmayan (ör. yalnızca serbest metin adres)
  yayınları kapsamaz; bu yazarlar AF-ID ile bulunamaz.
* ``alan``: Author Search'teki en sık (``@frequency``) Scopus konu alanı adı.
* 5000 sonuç tavanı nedeniyle olası kesilmeler loglanır ("!!! KESİLDİ").

DOĞRULANAMAYAN API AYRINTILARI (bu ortamda ağ erişimi yoktu)
-------------------------------------------------------------
Aşağıdakiler Elsevier belgelerine/önceki bilgiye dayanır, canlı API'de denenmedi;
gerekirse modül başındaki sabitlerden düzeltilebilir:
  1. Ülke sorgusu ``AFFIL-COUNTRY(turkey)`` (``AFFIL_QUERY``): Scopus ülke adını
     "Turkey" yerine "Türkiye"/"Turkiye" olarak tutuyorsa sorgu değiştirilmeli (ör.
     ``AFFIL-COUNTRY(turkey) OR AFFIL-COUNTRY(turkiye)``).
  2. ``sort=-document-count`` (``SEARCH_SORT``) parametresinin Author/Affiliation
     Search'te kabul edildiği. Reddedilirse (HTTP 400) otomatik sıralamasız moda
     geçilir; sessizce yok sayılırsa sıralama denetimi bunu yakalar.
  3. ``count`` üst sınırının 200, sonuç tavanının 5000 olduğu (``PAGE_SIZE``,
     ``MAX_RESULTS``).
  4. Author Search alan sorgusu adları: ``AF-ID``, ``SUBJAREA``, ``AUTHLAST`` (joker
     ``*`` ile), Affiliation Search'te ``AFFIL-CITY``; ``AND NOT`` işlecinin
     desteklendiği; Türkçe harfli (ç, ö, ş, ü) ``AUTHLAST`` önekleri.
  5. Author Search'te ``AF-ID(...)``'nin yazarın güncel (belki geçmiş de) kurumuyla
     eşleştiği; yanıt alanları ``dc:identifier``, ``preferred-name``
     (``given-name``/``surname``), ``document-count``, ``affiliation-current``
     (``affiliation-id``/``affiliation-name``/``affiliation-country``), ``subject-area``
     (``@abbrev``/``@frequency``/``$``), ``orcid``.
  6. Author Retrieval'ın yolda virgülle ayrılmış en fazla 25 kimliği kabul ettiği
     (``RETRIEVAL_BATCH``) ya da alternatif olarak ``/content/author?author_id=a,b,c``
     (``AUTHOR_RETRIEVAL_MULTI_URL``/``AUTHOR_RETRIEVAL_MULTI_PARAM``) biçimini;
     çoklu yanıtın ``author-retrieval-response-list`` altında,
     tekli yanıtın ``author-retrieval-response`` (liste) olarak geldiği; ``view=METRICS``
     ile ``h-index`` (kökte) ve ``coredata`` içinde ``citation-count``,
     ``cited-by-count``, ``document-count`` döndüğü. ENHANCED görünümün
     ``author-profile`` alanları da yedek olarak okunur.
  7. Haftalık kota ve saniyelik hız sınırı değerleri (yukarıda yaklaşık verildi).
  8. start/count sayfalamasının aynı sorgu için sayfalar arasında TUTARLI sıra verdiği
     (eşit ``document-count``'lu kayıtların sayfa sınırında yer değiştirmediği) ve
     ``document-count`` alanı olmayan bir yazar kaydının sıralamada gerçek yayın sayısına
     göre yer aldığı. Sıra tutarsızlığı çoğu durumda yakalanır (yukarıda), ancak sıralı
     görünen kısa bir son sayfadaki tutarsızlık ilkesel olarak yakalanamaz.
"""
import os

from common import http_get_json, log

SOURCE_NAME = "Scopus"
REQUIRED_ENV = ["ELSEVIER_API_KEY"]
OPTIONAL_ENV = ["ELSEVIER_INSTTOKEN"]

# --- Değiştirilebilir API ayrıntıları -------------------------------------
API_BASE = "https://api.elsevier.com"
AFFIL_SEARCH_URL = API_BASE + "/content/search/affiliation"
AUTHOR_SEARCH_URL = API_BASE + "/content/search/author"
AUTHOR_RETRIEVAL_URL = API_BASE + "/content/author/author_id/{ids}"
# Alternatif çoklu Author Retrieval biçimi (yol biçimi toplu istekte başarısız olursa)
AUTHOR_RETRIEVAL_MULTI_URL = API_BASE + "/content/author"
AUTHOR_RETRIEVAL_MULTI_PARAM = "author_id"
PROFILE_URL = "https://www.scopus.com/authid/detail.uri?authorId={id}"

APIKEY_ENV = "ELSEVIER_API_KEY"
INSTTOKEN_ENV = "ELSEVIER_INSTTOKEN"
APIKEY_HEADER = "X-ELS-APIKey"
INSTTOKEN_HEADER = "X-ELS-Insttoken"

AFFIL_QUERY = "AFFIL-COUNTRY(turkey)"
AFID_CLAUSE = "AF-ID({id})"
SUBJAREA_CLAUSE = "SUBJAREA({code})"
AUTHLAST_CLAUSE = "AUTHLAST({prefix}*)"
CITY_CLAUSE = "AFFIL-CITY({city})"

SEARCH_SORT = "-document-count"  # yayın sayısına göre azalan
PAGE_SIZE = 200                  # Scopus search 'count' üst sınırı
MAX_RESULTS = 5000               # start + count <= 5000
AFID_GROUP_SIZE = 25             # bir Author Search sorgusunda OR'lanan AF-ID sayısı
RETRIEVAL_BATCH = 25             # Author Retrieval'da virgüllü kimlik sayısı
RETRIEVAL_VIEW = "METRICS"
# Toplu istek art arda bu kadar kez başarısız olup tekliler başarılı olursa tek tek moda geçilir
BATCH_FAILS_BEFORE_SINGLE = 2
ALT_FORM_TRIES = 2               # alternatif çoklu biçim en fazla bu kadar kez (başarısız) denenir
MIN_INTERVAL = 0.5               # saniye; ~2 istek/sn
LOG_EVERY_GROUPS = 10
# Erken durdurma için en az bu kadar kaydın azalan sıralı olduğu gözlenmiş olmalı
# (sunucu 'sort'u sessizce yok sayarsa kısa bir sayfanın tesadüfen sıralı görünmesine karşı).
SORT_EVIDENCE_MIN = 20

# Scopus konu alanı kısaltmaları (27 alan; MULT = multidisipliner)
SUBJECT_AREA_CODES = [
    "AGRI", "ARTS", "BIOC", "BUSI", "CENG", "CHEM", "COMP", "DECI", "DENT", "EART",
    "ECON", "ENER", "ENGI", "ENVI", "HEAL", "IMMU", "MATE", "MATH", "MEDI", "NEUR",
    "NURS", "PHAR", "PHYS", "PSYC", "SOCI", "VETE", "MULT",
]
# Soyadı baş harfleri (Türkçe harfler dahil; "kalan" sorgusu geri kalanı yakalar)
AUTHLAST_PREFIXES = list("abcdefghijklmnopqrstuvwxyz") + ["ç", "ö", "ş", "ü"]
# 81 il (ASCII); eşleşmeyen şehir yazımları "kalan" sorgusuyla yakalanır
TR_CITIES = [
    "adana", "adiyaman", "afyonkarahisar", "agri", "aksaray", "amasya", "ankara",
    "antalya", "ardahan", "artvin", "aydin", "balikesir", "bartin", "batman", "bayburt",
    "bilecik", "bingol", "bitlis", "bolu", "burdur", "bursa", "canakkale", "cankiri",
    "corum", "denizli", "diyarbakir", "duzce", "edirne", "elazig", "erzincan", "erzurum",
    "eskisehir", "gaziantep", "giresun", "gumushane", "hakkari", "hatay", "igdir",
    "isparta", "istanbul", "izmir", "kahramanmaras", "karabuk", "karaman", "kars",
    "kastamonu", "kayseri", "kilis", "kirikkale", "kirklareli", "kirsehir", "kocaeli",
    "konya", "kutahya", "malatya", "manisa", "mardin", "mersin", "mugla", "mus",
    "nevsehir", "nigde", "ordu", "osmaniye", "rize", "sakarya", "samsun", "sanliurfa",
    "siirt", "sinop", "sirnak", "sivas", "tekirdag", "tokat", "trabzon", "tunceli",
    "usak", "van", "yalova", "yozgat", "zonguldak",
]
TR_COUNTRY_NAMES = {"turkey", "turkiye", "republic of turkey", "turkiye cumhuriyeti", "tr", "tur"}


# --- Küçük yardımcılar --------------------------------------------------------
def _to_int(v, default=0):
    if v is None:
        return default
    if isinstance(v, dict):
        v = v.get("$")
    try:
        return int(v)
    except (TypeError, ValueError):
        try:
            return int(float(v))
        except (TypeError, ValueError):
            return default


def _to_int_or_none(v):
    return _to_int(v, default=None)


def _get(d, *keys):
    """Sözlükte ilk dolu anahtarın değerini döner (alternatif alan adları için)."""
    if not isinstance(d, dict):
        return None
    for k in keys:
        v = d.get(k)
        if v is not None:
            return v
    return None


def _as_list(v):
    if v is None:
        return []
    if isinstance(v, list):
        return [x for x in v if isinstance(x, dict)]
    return [v] if isinstance(v, dict) else []


def _text(v):
    if isinstance(v, dict):
        v = v.get("$")
    if v is None:
        return ""
    return str(v).strip()


def _strip_prefix_id(raw):
    """'AUTHOR_ID:123' / 'AFFILIATION_ID:60' / '9-s2.0-123' -> '123'."""
    s = _text(raw)
    if not s:
        return ""
    if ":" in s:
        s = s.rsplit(":", 1)[-1]
    elif s.startswith(("9-s2.0-", "10-s2.0-")):
        s = s.rsplit("-", 1)[-1]
    return s.strip()


def _norm_country(s):
    s = _text(s).casefold()
    for a, b in (("ü", "u"), ("ı", "i"), ("i̇", "i"), ("ç", "c"), ("ş", "s"), ("ö", "o"), ("ğ", "g")):
        s = s.replace(a, b)
    return s.strip()


def _is_tr_country(s):
    # Yazım varyantları ("Republic of Türkiye", "Turkey (Türkiye)") yurt dışı sayılmasın.
    n = _norm_country(s)
    return n in TR_COUNTRY_NAMES or "turkey" in n or "turkiye" in n


def _or_join(clauses):
    return " OR ".join(clauses)


def _is_auth_error(exc):
    msg = str(exc)
    return msg.startswith("HTTP 401") or msg.startswith("HTTP 403")


def _headers():
    key = os.environ.get(APIKEY_ENV)
    if not key:
        raise RuntimeError(f"{APIKEY_ENV} ortam değişkeni tanımlı değil (Scopus için zorunlu).")
    h = {APIKEY_HEADER: key, "Accept": "application/json"}
    tok = os.environ.get(INSTTOKEN_ENV)
    if tok:
        h[INSTTOKEN_HEADER] = tok
    return h


class _Run:
    """Tek bir fetch() çalışmasının durumu."""

    def __init__(self, headers, min_h, limit):
        self.headers = headers
        self.min_h = min_h
        self.limit = limit
        self.requests = {}
        self.sort_ok = {}             # url -> sort parametresi kabul ediliyor mu
        self.sort_trusted = True      # sıralı sayfalar gerçekten sıralı gözlendi mi
        self.truncated = []           # (sorgu, toplam, alınan)
        self.tr_aff_ids = set()
        self.affiliations = {}        # id -> {name, docs, country}
        self.authors = {}             # id -> arama bilgisi
        self.low_docs = set()
        self.foreign = set()
        self.early_stops = 0
        self.early_stops_before_distrust = 0
        self.warned_total = False
        self.aliases = {}             # Retrieval'ın döndürdüğü yeni kimlik -> istenen kimlik

    def get(self, url, params=None):
        key = url.split("?")[0]
        if "/content/author/author_id/" in key:
            key = AUTHOR_RETRIEVAL_URL.split("{")[0]
        self.requests[key] = self.requests.get(key, 0) + 1
        return http_get_json(url, params=params, headers=self.headers, min_interval=MIN_INTERVAL)

    def limit_reached(self):
        return self.limit is not None and len(self.authors) >= self.limit


# --- Arama (sayfalama, 5000 tavanı, bölme) ------------------------------------
def _parse_search(data):
    """Döner: (toplam ya da yanıtta yoksa None, kayıtlar)."""
    sr = _get(data, "search-results") or {}
    total = _to_int_or_none(_get(sr, "opensearch:totalResults", "totalResults"))
    entries = [e for e in _as_list(sr.get("entry") if isinstance(sr, dict) else None)
               if "error" not in e]
    return total, entries


def _search_page(run, url, query, start, count):
    """Bir arama sayfası çeker. Döner: (toplam, kayıtlar, sıralı_istendi_mi).
    Sıralamaya artık güvenilmiyorsa 'sort' hiç gönderilmez (sayfalar karışmasın)."""
    params = {"query": query, "start": start, "count": count}
    use_sort = run.sort_trusted and run.sort_ok.get(url, True)
    if use_sort:
        params["sort"] = SEARCH_SORT
    try:
        data = run.get(url, params)
    except RuntimeError as e:
        if use_sort and str(e).startswith("HTTP 400"):
            log(f"  Scopus 'sort={SEARCH_SORT}' parametresini reddetti ({url}); sıralamasız "
                "devam ediliyor (erken durdurma kapalı).")
            run.sort_ok[url] = False
            params.pop("sort", None)
            data = run.get(url, params)
            use_sort = False
        else:
            raise
    total, entries = _parse_search(data)
    return total, entries, use_sort


def _doc_count(e):
    return _to_int_or_none(_get(e, "document-count", "documentCount"))


def _sorted_page_docs(docs, prev_last):
    """Sayfa azalan sıralı mı? Belirsizse None, bozuksa False, sıralıysa True."""
    if not docs or any(d is None for d in docs):
        return None
    if prev_last is not None and docs[0] > prev_last:
        return False
    return all(docs[i] >= docs[i + 1] for i in range(len(docs) - 1))


def _distrust_sort(run, reason):
    """Sıralamaya güveni kaldırır: bundan sonra 'sort' gönderilmez, erken durdurma yapılmaz."""
    if not run.sort_trusted:
        return
    run.sort_trusted = False
    run.early_stops_before_distrust = run.early_stops
    log(f"  !!! UYARI: {reason}; sonuçlar yayın sayısına göre sıralı değil. 'sort' ve erken "
        "durdurma bu çalışma için kapatıldı (tam sayfalama, kota tüketimi artar).")
    if run.early_stops:
        log(f"  !!! Bundan önce sıralamaya dayanarak {run.early_stops} sorgu erken durdurulmuştu; "
            "sıralama o sorgularda da bozuksa bazı yazarlar EKSİK olabilir.")


def _paginate(run, url, query, total, entries, sorted_query, stop_below, consume):
    """İlk sayfası alınmış sorguyu sayfalar. Döner: 'done', 'early' (kesin erken durdurma)
    ya da 'order_lost' (önceki sayfaların dayandığı sıralama artık geçerli değil; sıralı ve
    sıralamasız sayfaları karıştırmak kayıt atlatabileceğinden sorgu baştan alınmalı)."""
    end = min(total, MAX_RESULTS)
    start, prev_last, evidence = 0, None, 0
    while True:
        consume(entries)
        if sorted_query and (stop_below is None or run.sort_trusted):
            docs = [_doc_count(e) for e in entries]
            ok = _sorted_page_docs(docs, prev_last)
            if ok is False:
                if stop_below is not None:
                    _distrust_sort(run, "'sort' istenmesine rağmen sayfa sırası bozuk geldi")
                else:  # erken durdurmasız sıralı sorgu (kurum araması): yalnızca bu uç nokta
                    run.sort_ok[url] = False
                    log(f"  !!! UYARI: 'sort' istenmesine rağmen sayfa sırası bozuk ({url}); "
                        "bu uç noktada sıralama kapatıldı")
                return "order_lost"
            if stop_below is None:
                prev_last = docs[-1] if ok else None
            elif ok:
                prev_last = docs[-1]
                evidence += len(docs)
                if (docs[-1] < stop_below and evidence >= SORT_EVIDENCE_MIN
                        and start + len(entries) < end):
                    run.early_stops += 1
                    return "early"
            else:
                prev_last, evidence = None, 0
        start += len(entries)
        if not entries or start >= end or run.limit_reached():
            return "done"
        _, entries, used_sort = _search_page(run, url, query, start, min(PAGE_SIZE, end - start))
        if sorted_query and not used_sort:
            return "order_lost"


def _probe_fits(run, url, query, first, stop_below):
    """Sıralı sorguda 5000. sıradaki yazarın yayın sayısı < stop_below mı? (Öyleyse
    yayın sayısı >= stop_below olan herkes ilk 5000 içindedir.)"""
    pstart = max(0, MAX_RESULTS - PAGE_SIZE)
    _, probe, used_sort = _search_page(run, url, query, pstart, MAX_RESULTS - pstart)
    if not used_sort or not probe:
        return False
    docs = [_doc_count(e) for e in probe]
    first_docs = [_doc_count(e) for e in first]
    p_ok, f_ok = _sorted_page_docs(docs, None), _sorted_page_docs(first_docs, None)
    if p_ok is False or f_ok is False or (p_ok and f_ok and first_docs[-1] < docs[0]):
        _distrust_sort(run, "5000 tavanı yoklamasında sıra bozuk geldi")
        return False
    return (p_ok is True and f_ok is True and docs[-1] < stop_below
            and len(first) + len(probe) >= SORT_EVIDENCE_MIN)


def _try_fetch(run, url, query, stop_below, consume, allow_truncate):
    """Sorguyu çeker. 'too_big' (bölünmeli), 'ok' veya 'truncated' döner."""
    count = min(PAGE_SIZE, MAX_RESULTS)
    total, first, sorted_used = _search_page(run, url, query, 0, count)
    if not first:
        return "ok"
    if total is None:
        if not run.warned_total:
            run.warned_total = True
            log("  !!! UYARI: arama yanıtında 'opensearch:totalResults' yok; toplam bilinmiyor, "
                f"boş sayfaya kadar sayfalanıyor ({MAX_RESULTS} tavanı denetlenemez).")
        total = MAX_RESULTS
    total = max(total, len(first))
    early = stop_below is not None and sorted_used and run.sort_trusted
    truncated = False
    if total > MAX_RESULTS:
        fits = early and _probe_fits(run, url, query, first, stop_below)
        early = early and run.sort_trusted and run.sort_ok.get(url, True)
        if not fits:
            if not allow_truncate:
                return "too_big"
            truncated = True
    status = _paginate(run, url, query, total, first, sorted_used,
                       stop_below if early else None, consume)
    if status == "order_lost":
        # Bir sonraki deneme kesin sıralamasızdır (sort_trusted ya da sort_ok kapandı);
        # 5000'i aşan sorgu böylece prob'a güvenmeden bölünür ya da KESİLDİ loglanır.
        run.sort_ok[url] = False
        log(f"  sorgu baştan sıralamasız sayfalanıyor: {query[:120]}")
        return _try_fetch(run, url, query, stop_below, consume, allow_truncate)
    if truncated:
        log(f"  !!! KESİLDİ: sorgu {total} sonuç döndürüyor, Scopus tavanı {MAX_RESULTS}; "
            f"yalnızca ilk {MAX_RESULTS} alınabildi, {total - MAX_RESULTS} sonuç EKSİK "
            f"olabilir. Sorgu: {query}")
        run.truncated.append((query, total, MAX_RESULTS))
        return "truncated"
    return "ok"


def _search_all(run, url, query, stop_below, consume, split_levels):
    """Sorguyu çeker; 5000'i aşarsa split_levels'teki ilk düzeyle (artı 'kalan'
    sorgusuyla) bölüp özyinelemeli devam eder."""
    if run.limit_reached():
        return
    status = _try_fetch(run, url, query, stop_below, consume, allow_truncate=not split_levels)
    if status != "too_big":
        return
    clauses = split_levels[0]
    log(f"  sorgu 5000'i aşıyor, {len(clauses)} parçaya + kalan sorgusuna bölünüyor: {query[:120]}")
    for c in clauses:
        if run.limit_reached():
            return
        _search_all(run, url, f"({query}) AND {c}", stop_below, consume, split_levels[1:])
    _search_all(run, url, f"({query}) AND NOT ({_or_join(clauses)})", stop_below, consume,
                split_levels[1:])


# --- 1) Kurumlar -------------------------------------------------------------
def _consume_affiliations(run, foreign_counter):
    def consume(entries):
        for e in entries:
            aid = _strip_prefix_id(_get(e, "dc:identifier", "affiliation-id", "eid"))
            if not aid:
                continue
            country = _get(e, "country", "affiliation-country")
            if country is not None and _text(country) and not _is_tr_country(country):
                foreign_counter.add(aid)
                continue
            if aid not in run.affiliations:
                run.affiliations[aid] = {
                    "name": _text(_get(e, "affiliation-name", "affilname", "name")),
                    "docs": _doc_count(e),
                }
    return consume


def _fetch_affiliations(run):
    log(f"Scopus: Türkiye kurumları aranıyor ({AFFIL_QUERY}) ...")
    foreign = set()
    city_level = [CITY_CLAUSE.format(city=c) for c in TR_CITIES]
    _search_all(run, AFFIL_SEARCH_URL, AFFIL_QUERY, None,
                _consume_affiliations(run, foreign), [city_level])
    if foreign:
        log(f"  ülkesi Türkiye görünmeyen {len(foreign)} kurum atlandı")
    run.tr_aff_ids = set(run.affiliations)
    log(f"  {len(run.affiliations)} Türkiye kurumu bulundu")


# --- 2) Yazarlar ---------------------------------------------------------------
def _person_name(pn):
    pn = (_as_list(pn) or [{}])[0]
    given = _text(_get(pn, "given-name", "ce:given-name", "given_name"))
    surname = _text(_get(pn, "surname", "ce:surname"))
    if given or surname:
        return " ".join(p for p in (given, surname) if p)
    initials = _text(_get(pn, "initials", "ce:initials"))
    if initials or surname:
        return " ".join(p for p in (initials, surname) if p)
    return _text(_get(pn, "indexed-name", "ce:indexed-name"))


def _entry_affiliations(e):
    out = []
    for a in _as_list(_get(e, "affiliation-current", "affiliation")):
        out.append({
            "id": _strip_prefix_id(_get(a, "affiliation-id", "@id", "id")),
            "name": _text(_get(a, "affiliation-name", "affilname", "name")),
            "country": _get(a, "affiliation-country", "country"),
        })
    return out


def _tr_status(affs, tr_ids):
    """True: güncel kurumlardan biri Türkiye'de; False: hepsinin ülkesi bilinir ve
    hiçbiri Türkiye değil; None: belirlenemiyor."""
    if not affs:
        return None
    all_known = True
    for a in affs:
        if a["id"] and a["id"] in tr_ids:
            return True
        if a["country"] is None or not _text(a["country"]):
            all_known = False
        elif _is_tr_country(a["country"]):
            return True
    return False if all_known else None


def _top_subject(areas):
    areas = _as_list(areas)
    if not areas:
        return ""
    if any(_get(a, "@frequency", "frequency") is not None for a in areas):
        best = max(areas, key=lambda a: _to_int(_get(a, "@frequency", "frequency")))
    else:
        best = areas[0]
    return _text(_get(best, "$", "name")) or _text(_get(best, "@abbrev", "abbrev"))


def _kurum(affs, tr_ids, status):
    names = []
    for a in affs:
        tr = (a["id"] in tr_ids) or (a["country"] is not None and _is_tr_country(a["country"]))
        if status is True and not tr:
            continue
        n = a["name"]
        if n and n not in names:
            names.append(n)
    return "; ".join(names)


def _consume_authors(run):
    def consume(entries):
        for e in entries:
            aid = _strip_prefix_id(_get(e, "dc:identifier", "eid"))
            if not aid or aid in run.authors:
                continue
            docs = _doc_count(e)
            if docs is not None and docs < run.min_h:
                run.low_docs.add(aid)
                continue
            affs = _entry_affiliations(e)
            status = _tr_status(affs, run.tr_aff_ids)
            if status is False:
                run.foreign.add(aid)
                continue
            if run.limit_reached():
                return
            run.authors[aid] = {
                "isim": _person_name(_get(e, "preferred-name")) or
                        _person_name(_get(e, "name-variant")),
                "yayin": docs,
                "kurum": _kurum(affs, run.tr_aff_ids, status),
                "kurum_id": "; ".join(a["id"] for a in affs if a["id"]),
                "alan": _top_subject(_get(e, "subject-area")),
                "orcid": _text(_get(e, "orcid")),
            }
    return consume


def _afid_query(ids):
    return _or_join(AFID_CLAUSE.format(id=i) for i in ids)


def _harvest_group(run, ids, consume):
    if run.limit_reached() or not ids:
        return
    query = _afid_query(ids)
    if len(ids) > 1:
        status = _try_fetch(run, AUTHOR_SEARCH_URL, query, run.min_h, consume,
                            allow_truncate=False)
        if status == "too_big":
            mid = len(ids) // 2
            log(f"  {len(ids)} kurumluk grup 5000'i aşıyor; ikiye bölünüyor")
            _harvest_group(run, ids[:mid], consume)
            _harvest_group(run, ids[mid:], consume)
        return
    levels = [[SUBJAREA_CLAUSE.format(code=c) for c in SUBJECT_AREA_CODES],
              [AUTHLAST_CLAUSE.format(prefix=p) for p in AUTHLAST_PREFIXES]]
    _search_all(run, AUTHOR_SEARCH_URL, query, run.min_h, consume, levels)


def _harvest_authors(run):
    # Büyük kurumlar önce (limit'li denemelerde anlamlı sonuç; kesilmede de faydalı)
    ids = sorted(run.affiliations, key=lambda i: -(run.affiliations[i]["docs"] or 0))
    groups = [ids[i:i + AFID_GROUP_SIZE] for i in range(0, len(ids), AFID_GROUP_SIZE)]
    consume = _consume_authors(run)
    log(f"Scopus: {len(groups)} kurum grubunda yazar aranıyor ...")
    for n, g in enumerate(groups, 1):
        if run.limit_reached():
            log(f"  limit ({run.limit}) aday yazara ulaşıldı; arama durduruldu")
            break
        _harvest_group(run, g, consume)
        if n % LOG_EVERY_GROUPS == 0 or n == len(groups):
            log(f"  grup {n}/{len(groups)}: {len(run.authors)} aday yazar")
    log(f"  aday yazar: {len(run.authors)}; yayın sayısı < {run.min_h} diye budanan: "
        f"{len(run.low_docs)} (kesin); güncel kurumu yurt dışında diye atlanan: {len(run.foreign)}")


# --- 3) Metrikler ---------------------------------------------------------------
def _retrieval_records(data):
    if isinstance(data, list):
        return _as_list(data)
    lst = _get(data, "author-retrieval-response-list")
    if isinstance(lst, dict):
        return _as_list(_get(lst, "author-retrieval-response"))
    if isinstance(lst, list):
        return _as_list(lst)
    return _as_list(_get(data, "author-retrieval-response"))


def _profile_info(rec):
    """ENHANCED/ yedek alanlar: author-profile içinden isim, kurum, konu alanı."""
    prof = _get(rec, "author-profile") or {}
    affs = []
    cur = _get(prof, "affiliation-current") or {}
    for a in _as_list(_get(cur, "affiliation")) or _as_list(cur if "ip-doc" in cur else None):
        ip = _get(a, "ip-doc") or {}
        addr = _get(ip, "address") or {}
        affs.append({
            "id": _strip_prefix_id(_get(a, "@affiliation-id", "@id", "affiliation-id")
                                   or _get(ip, "@id")),
            "name": _text(_get(ip, "afdispname", "preferred-name", "sort-name")),
            "country": _get(addr, "country", "@country"),
        })
    subj = _get(rec, "subject-areas") or {}
    return {
        "isim": _person_name(_get(prof, "preferred-name")),
        "affs": affs,
        "alan": _top_subject(_get(subj, "subject-area") if isinstance(subj, dict) else subj),
    }


def _parse_record(rec, requested):
    core = _get(rec, "coredata") or {}
    aid = _strip_prefix_id(_get(core, "dc:identifier", "eid"))
    if not aid and len(requested) == 1:
        aid = requested[0]
    status = _text(_get(rec, "@status")).lower()
    if not aid or status in ("not_found", "error"):
        return None
    h = _to_int_or_none(_get(rec, "h-index", "h_index", "hIndex"))
    if h is None:
        h = _to_int_or_none(_get(core, "h-index", "h_index"))
    return {
        "id": aid,
        "h": h,
        "citations": _to_int_or_none(_get(core, "citation-count", "citationCount")),
        "cited_by": _to_int_or_none(_get(core, "cited-by-count", "citedByCount")),
        "docs": _to_int_or_none(_get(core, "document-count", "documentCount")),
        "profile": _profile_info(rec),
    }


def _retrieve(run, ids, form="path"):
    """form='path': /content/author/author_id/a,b,c ; form='query': /content/author?author_id=a,b,c"""
    if form == "query":
        data = run.get(AUTHOR_RETRIEVAL_MULTI_URL,
                       {AUTHOR_RETRIEVAL_MULTI_PARAM: ",".join(ids), "view": RETRIEVAL_VIEW})
    else:
        data = run.get(AUTHOR_RETRIEVAL_URL.format(ids=",".join(ids)), {"view": RETRIEVAL_VIEW})
    out = []
    for rec in _retrieval_records(data):
        p = _parse_record(rec, ids)
        if p:
            out.append(p)
    return out


def _auth_error(e):
    return RuntimeError(
        "Scopus erişimi reddedildi (401/403). API anahtarı geçersiz olabilir ya da "
        "kurumsal Scopus aboneliği/IP tanıma/ELSEVIER_INSTTOKEN gerekiyor.\n"
        + str(e).split("\n", 1)[0])


def _fetch_single(run, one, results):
    """Tek kimlik ister; kayıt döndüyse True. Profil birleştirilmiş/yeniden yönlendirilmişse
    (yanıt başka kimlikle döner) yeni kimlik -> istenen kimlik eşlemesi saklanır."""
    try:
        recs = _retrieve(run, [one], "path")
    except RuntimeError as e:
        if _is_auth_error(e):
            raise _auth_error(e) from e
        log(f"  yazar {one} alınamadı, atlandı: {str(e).splitlines()[0]}")
        return False
    for r in recs:
        results.setdefault(r["id"], r)
        if r["id"] != one:
            run.aliases.setdefault(r["id"], one)
    return bool(recs)


def _fetch_metrics(run, ids):
    results, missing = {}, []
    batch, form = RETRIEVAL_BATCH, "path"
    alt_failures, batch_only_fails = 0, 0
    i, done_batches = 0, 0
    log(f"Scopus: {len(ids)} aday yazarın metrikleri çekiliyor (en fazla {batch}/istek) ...")
    while i < len(ids):
        chunk = ids[i:i + batch]
        i += len(chunk)
        done_batches += 1
        if done_batches % 50 == 0:
            log(f"  metrik: {min(i, len(ids))}/{len(ids)}")
        if len(chunk) == 1:
            if not _fetch_single(run, chunk[0], results):
                missing.append(chunk[0])
            continue
        recs = None
        try:
            recs = _retrieve(run, chunk, form)
            batch_only_fails = 0
        except RuntimeError as e:
            if _is_auth_error(e):
                raise _auth_error(e) from e
            log(f"  {len(chunk)} kimlikli toplu istek başarısız ({str(e).splitlines()[0]})")
            alt = "query" if form == "path" else "path"
            if alt_failures < ALT_FORM_TRIES:
                try:
                    recs = _retrieve(run, chunk, alt) or None  # boş yanıt = işe yaramadı
                except RuntimeError as e2:
                    if _is_auth_error(e2):
                        raise _auth_error(e2) from e2
                    recs = None
                if recs is None:
                    alt_failures += 1
                else:
                    log(f"  toplu Author Retrieval için diğer çoklu biçime ({alt}) geçildi")
                    form, batch_only_fails = alt, 0
        if recs is None:
            log("  tek tek deneniyor")
            ok = [_fetch_single(run, one, results) for one in chunk]
            missing.extend(x for x, good in zip(chunk, ok) if not good)
            if all(ok):
                batch_only_fails += 1
                if batch_only_fails >= BATCH_FAILS_BEFORE_SINGLE and batch > 1:
                    log("  !!! toplu (virgüllü) Author Retrieval desteklenmiyor görünüyor "
                        f"(art arda {batch_only_fails} kez); tek tek moda geçildi "
                        "(kota tüketimi artar)")
                    batch = 1
            continue
        got_ids = set()
        for r in recs:
            results.setdefault(r["id"], r)
            got_ids.add(r["id"])
        # Toplu yanıtta olmayan kimlikler (birleştirilmiş profil, eksik yanıt) tek tek istenir;
        # aksi halde bu yazarlar sessizce kaybolurdu.
        absent = [x for x in chunk if x not in got_ids and x not in results]
        if absent:
            log(f"  toplu yanıtta {len(absent)} kimlik yoktu; tek tek isteniyor")
            missing.extend(x for x in absent if not _fetch_single(run, x, results))
    if missing:
        log(f"  !!! {len(missing)} yazar kimliğinin metrikleri alınamadı (silinmiş profil "
            "olabilir); bunlar listede yok")
    return results


# --- Ana giriş -------------------------------------------------------------------
def _to_row(aid, info, rec, run):
    prof = rec.get("profile") or {}
    kurum = info.get("kurum")
    if not kurum and prof.get("affs"):
        st = _tr_status(prof["affs"], run.tr_aff_ids)
        kurum = _kurum(prof["affs"], run.tr_aff_ids, st)
    citations = rec.get("citations")
    if citations is None:
        citations = rec.get("cited_by")
    docs = rec.get("docs")
    if docs is None:
        docs = info.get("yayin")
    return {
        "isim": info.get("isim") or prof.get("isim") or "",
        "h_indeks": rec["h"],
        "atif": citations or 0,
        "yayin": docs or 0,
        "kurum": kurum or "",
        "alan": info.get("alan") or prof.get("alan") or "",
        "kaynak_id": aid,
        "profil_url": PROFILE_URL.format(id=aid),
        "atif_yapan_yayin": rec.get("cited_by") or 0,
        "orcid": info.get("orcid") or "",
        "scopus_kurum_id": info.get("kurum_id") or "",
    }


def fetch(min_h=10, limit=None):
    run = _Run(_headers(), min_h, limit)
    _fetch_affiliations(run)
    if not run.affiliations:
        log("Scopus: hiç kurum bulunamadı (AFFIL_QUERY doğru mu? Bkz. modül belgesi).")
        return []
    _harvest_authors(run)
    ids = list(run.authors)
    if limit is not None:
        ids = ids[:limit]
    metrics = _fetch_metrics(run, ids) if ids else {}

    rows, no_h, below = [], 0, 0
    for aid, rec in metrics.items():
        if rec["h"] is None:
            no_h += 1
            continue
        if rec["h"] < min_h:
            below += 1
            continue
        info = run.authors.get(aid) or run.authors.get(run.aliases.get(aid, "")) or {}
        rows.append(_to_row(aid, info, rec, run))
    if no_h:
        log(f"  !!! {no_h} yazarın yanıtında h-index yoktu (view={RETRIEVAL_VIEW} yetkisi?); "
            "bunlar listeye alınamadı")
    if metrics and no_h == len(metrics):
        log("  !!! HİÇBİR yanıtta h-index yok: RETRIEVAL_VIEW'i 'ENHANCED' yapmayı deneyin.")
    if run.early_stops_before_distrust:
        log(f"  !!! Sıralama çalışma ortasında bozuk gözlendi; ondan önce {run.early_stops_before_distrust} "
            "sorgu sıralamaya dayanarak erken durdurulmuştu (eksik yazar olabilir).")
    if run.truncated:
        lost = sum(t - got for _, t, got in run.truncated)
        log(f"  !!! {len(run.truncated)} sorgu 5000 tavanında KESİLDİ; en fazla {lost} sonuç "
            "görülemedi (ayrıntılar yukarıda)")
    rows.sort(key=lambda r: (-r["h_indeks"], -r["atif"], r["isim"]))
    req = ", ".join(f"{k.rsplit('/', 2)[-2] + '/' + k.rsplit('/', 2)[-1]}={v}"
                    for k, v in sorted(run.requests.items()))
    log(f"Scopus: h >= {min_h} olan {len(rows)} yazar (eşik altı: {below}; erken durdurma: "
        f"{run.early_stops}). İstek sayıları: {req}")
    return rows
