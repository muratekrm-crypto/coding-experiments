"""Web of Science (Clarivate Web of Science Researcher API) — Türkiye bağlantılı
araştırmacılar, güncel h-indeks >= min_h.

!!! EN AZ DOĞRULANMIŞ KAYNAK MODÜLÜ !!!
    Bu modül, API'ye ağ erişimi OLMAYAN bir ortamda, yalnızca belgelere dair bilgiden
    yazıldı. Uç nokta yolları, sorgu sözdizimi ve özellikle yanıt alan adları canlı API'de
    hiç denenmedi. Tam çalıştırmadan ÖNCE gerçek bir anahtarla mutlaka duman testi yapın:

        CLARIVATE_API_KEY=... python3 -c "from sources import wos; \\
            import json; print(json.dumps(wos.fetch(limit=5), ensure_ascii=False, indent=1))"
    ya da:  python3 run_all.py --sources wos --limit 5

    Duman testinde h_indeks/atif/yayin sütunlarının dolu geldiğini ve kişilerin gerçekten
    Türkiye'den olduğunu (tr_kurum sütunu) kontrol edin. Boş geliyorsa log'daki "h-indeks
    bulunamadı ... anahtarlar=[...]" satırına bakıp modül başındaki *_KEYS sabitlerini düzeltin.
    Ardından budamasız (WOS_NO_PRUNE=1) bir deneme ile sonuçları karşılaştırın.

VERİ KAYNAĞI
    Clarivate Web of Science Researcher API (https://developer.clarivate.com/apis/wos-researcher)
    Taban adres: https://api.clarivate.com/apis/wos-researcher
      1) Keşif:   GET /researchers?q=<sorgu>&page=<n>&limit=<sayfa boyu>
                  → araştırmacı profilleri (ResearcherID / "rid") listesi.
      2) Ayrıntı: GET /researchers/<rid>
                  → profil ayrıntısı; h-indeks, toplam atıf (times cited), doküman sayısı.
    Metrikler Web of Science'ın kendi (tercihen Core Collection, tüm zamanlar) metrikleridir.

"TÜRKİYE BAĞLANTILI" NE DEMEK
    Araştırmacı profil aramasında ülke/bölge alanı Türkiye olan profiller: varsayılan
    sorgular DEFAULT_QUERIES içindedir (CountryRegion~Turkiye ve CountryRegion~Turkey;
    WoS 2022'den beri ülke adını "Turkiye" olarak yazıyor, eski kayıtlar "Turkey"). Her sorgu
    ayrı çalıştırılır, sonuçlar rid ile tekilleştirilir. Bu, Clarivate'in profilde gösterdiği
    (genellikle son yayınlardan türetilen / kullanıcının beyan ettiği) güncel kurum ülkesidir.
    ``kurum`` sütunu, ülkesi Türkiye olarak işaretli kurumları; ülke bilgisi yoksa profildeki
    ilk birkaç kurumu içerir. Ek ``tr_kurum`` sütunu profildeki kurum/ülke bilgisinin bunu
    doğrulayıp doğrulamadığını gösterir: "evet" (Türkiye'de bir kurum var), "hayır" (tüm
    kurumların ülkesi açıkça Türkiye dışı — sorgu eşleşmesi eski bir adresten olabilir; satır
    atılmaz, sayısı loglanır) ya da "bilinmiyor". Sorgu WOS_QUERY ortam değişkeniyle tamamen
    değiştirilebilir (birden çok sorgu ";;" ile ayrılır), ör.:
        WOS_QUERY='CountryRegion~"Turkiye";;Organization~"Hacettepe"'

KİMLİK BİLGİLERİ
    CLARIVATE_API_KEY (ZORUNLU): Clarivate Developer Portal'dan
        (https://developer.clarivate.com) hesap açıp "Web of Science Researcher API"
        ürününe abone olarak (uygulama oluşturup) alınır. Kurumunuzun Web of Science
        aboneliği / Clarivate ile sözleşmesi gerekir; deneme (trial) planı sınırlı kota
        verir. Anahtar yalnızca ortam değişkeninden okunur, "X-ApiKey" başlığıyla gönderilir,
        URL'ye konmaz ve hiçbir zaman loglanmaz (hata mesajlarında da maskelenir).
    İsteğe bağlı ortam değişkenleri (OPTIONAL_ENV):
        WOS_QUERY          Varsayılan sorgu(lar)ın yerine geçer (";;" ile birden çok sorgu).
        WOS_MIN_INTERVAL   İstekler arası bekleme (sn). Varsayılan DEFAULT_MIN_INTERVAL=1.0
                           (planınızın izin verdiği hıza göre düşürülebilir).
        WOS_NO_PRUNE       "1"/"true"/"yes" ise arama sonuçlarındaki sayılarla budama kapatılır.

YÖNTEM VE BUDAMA (kesin, matematiksel — ve denetlenen)
    API'nin h-indekse göre sunucu tarafı filtre desteklediği bilinmiyor; bu yüzden filtre
    istemcide uygulanır. Arama sonucundaki bir profilde doküman sayısı ve/veya toplam atıf
    varsa: doküman < min_h veya atıf < min_h**2 olanlar için ayrıntı isteği YAPILMAZ (h-indeksi
    h olan birinin en az h yayını ve en az h^2 atıfı vardır). Arama sonucunda h-indeks açıkça
    varsa ve < min_h ise de atlanır. Budama yalnızca arama sonucunun ÜST DÜZEY alanlarına ve
    metrik kapsayıcılarına (METRICS_CONTAINER_KEYS) bakar; iç içe yayın nesnelerindeki
    (ör. "topPaper": {"timesCited": 5}) sayılar budamada asla kullanılmaz.
    Budama ancak arama sonucundaki sayılar ayrıntıdaki metriklerle aynı veri kümesinden ve
    güncelse kesindir. Bu varsayım her çalıştırmada otomatik denetlenir:
      * Denetim örneği: budananlardan en fazla PRUNE_AUDIT_SAMPLE tanesinin (eşiğe en yakın
        olandan en uzağa yayılmış) ayrıntısı yine de çekilir. Bunlardan birinin ayrıntıdaki
        h-indeksi >= min_h çıkarsa budama GÜVENİLMEZ sayılır ve budanan TÜM profiller
        yeniden denetlenir (ayrıntıları çekilir).
      * Sapma oranı: ayrıntısı çekilen her profilde arama sonucu sayısı ile ayrıntıdaki
        değer karşılaştırılır; ayrıntıdaki değer daha büyükse en büyük oran (arama değeri 0
        iken ayrıntı > 0 ise sonsuz) tutulur. Budanan bir profil, bu oranla düzeltilmiş
        değerleri eşiğe ulaşabiliyorsa yeniden denetlenir.
    Bu sayede arama dizini gecikmeli/farklı tanımlı olsa bile h >= min_h olan biri sessizce
    kaybolmaz; yeniden denetim sayıları loglanır. ``limit`` verildiğinde (deneme çalıştırması)
    denetim ve yeniden denetim yapılmaz, bu loglanır.
    ``limit`` verilirse en fazla o kadar aday (ayrıntı isteği) işlenir ve sayfalama durur.

SAYFALAMA VE HATA POLİTİKASI
    - Toplam (metadata.total vb.) biliniyorsa, alınan sayı toplama ulaşana ya da boş sayfa
      gelene kadar devam edilir; kısa bir sayfa tek başına durdurmaz. İlk sayfa istenen
      boyuttan kısa ama toplam daha büyükse sunucunun sayfa boyunu kırptığı varsayılır ve
      sonraki sayfalar o boyutla istenir. Toplam ilk sayfanın uzunluğuna eşitse (sayfa
      sayacı olabilir) güvenilmez sayılır. Toplam bilinmiyorsa kısa sayfada durulur; ancak
      ilk sayfa kısaysa (kırpma olasılığı) bir sonraki sayfa o boyutla bir kez denenir.
    - Aynı sayfa tekrar gelirse ('page' parametresi yok sayılıyorsa) sorgu durdurulur.
    - 401/403: hemen hata. İlk sayfada 400/404/422...: sorgu reddedildi, loglanıp atlanır
      (hepsi reddedilirse hata). Sonraki sayfada 400/404/416/422...: muhtemel derin sayfalama
      sınırı, kalan sonuçlar ALINAMADI diye loglanır ve özetle birlikte "EKSİK" uyarısı
      verilir. 429 (tekrar denemeler tükendiyse = kota), 5xx ve ağ hataları: arama
      aşamasında hemen hata (eksik listeyi tam gibi döndürmemek için).
    - Ayrıntı isteği başarısızsa (404, bozuk JSON vb.) loglanır ve arama sonucundaki
      verilerle denenir; 429 kota hatasında ya da art arda MAX_CONSECUTIVE_FAILURES hata
      olursa (ör. yanlış uç nokta) çalıştırma hata ile durur.
    - İlk arama isteği 404 dönerse BASE_URL_FALLBACKS (".../v1") denenir; çalışan adres
      oturumun geri kalanında kullanılır.

BİLİNEN KAPSAM SINIRLARI
    - Yalnızca Web of Science'ta araştırmacı profili (ResearcherID / Publons kökenli veya
      Clarivate'in otomatik oluşturduğu yazar kaydı) olan ve bu API'nin döndürdüğü kişiler
      bulunur. Profil talep etmemiş araştırmacılar için otomatik kayıtlar bölünmüş ya da
      birleşmiş olabilir (author disambiguation hataları).
    - WoS metrikleri yalnızca WoS'ta indekslenen yayınlara dayanır; Google Scholar'dan
      belirgin biçimde, Scopus'tan da genellikle düşüktür. Kaynaklar arası karşılaştırma
      yapılmamalıdır. Ayrıntıda hem "tüm zamanlar" hem "son N yıl" metrikleri varsa tüm
      zamanlar alınır (PERIOD_KEY_PATTERN ile eşleşen dönem nesneleri atlanır).
    - API'nin sayfalamada üst sınırı (ör. en fazla N. sayfa) olabilir; o zaman o sorgunun
      kalan sonuçları alınamaz ve bu "EKSİK" olarak loglanır. Gerekirse WOS_QUERY ile sorgu
      parçalara bölünmelidir (ör. kurum bazında).
    - Ülke alanı profil sahibinin beyanı/son yayınlarına bağlıdır; Türkiye'den ayrılmış ama
      profili güncellenmemiş kişiler listede kalabilir, profili yabancı kurumla görünen Türk
      kurumu çalışanları kaçabilir.
    - Kota: Clarivate planları günlük/aylık istek kotası uygular; tüm Türkiye için (on
      binlerce profil) ayrıntı isteği gerekebilir. Planınızın kotasını önceden kontrol edin.

DOĞRULANAMAYAN API AYRINTILARI (hepsi modül başındaki sabitlerden değiştirilebilir)
    1. Taban adres ve yollar: BASE_URL (yedek: BASE_URL_FALLBACKS, ".../v1"),
       SEARCH_PATH="/researchers", DETAIL_PATH_TEMPLATE="/researchers/{rid}". Metrikler ayrı
       bir uç noktadaysa METRICS_PATH_TEMPLATE (varsayılan None) ayarlanabilir; ayrıntıda
       h-indeks bulunamazsa bu uç nokta da çağrılıp birleştirilir.
    2. Kimlik doğrulama başlığının adı: API_KEY_HEADER="X-ApiKey".
    3. Sorgu parametre adları: QUERY_PARAM="q", PAGE_PARAM="page", LIMIT_PARAM="limit";
       sayfa numarasının 1'den başladığı (FIRST_PAGE) ve en büyük sayfa boyunun 50 olduğu
       (PAGE_SIZE; sunucu kırparsa otomatik uyum sağlanır).
    4. Ülke sorgu sözdizimi: "CountryRegion~<ülke>" alan etiketi ve operatörü
       (DEFAULT_QUERIES); "Turkiye" mi "Turkey" mi kullanıldığı (ikisi de sorgulanır).
    5. Arama yanıtı yapısı: sonuç listesinin anahtarı (HITS_KEYS: hits/data/researchers/...;
       bulunamazsa üst düzeyde rid içeren kayıt listesi aranır ve uyarı verilir), toplam
       sayının anahtarı (TOTAL_KEYS, ör. metadata.total), profil kimliği anahtarı
       (RID_KEYS: rid/researcherId/...). Liste değerli rid'lerde ilk eleman birincil kimlik,
       diğerleri tekilleştirme için takma addır.
    6. Arama sonuçlarında doküman/atıf/h-indeks sayılarının olup olmadığı ve ayrıntıdakiyle
       aynı veri kümesine dayanıp dayanmadığı (budama denetimi bunu çalışma anında sınar).
    7. Ayrıntı yanıtındaki metrik alan adları: H_INDEX_KEYS (hIndex/h_index/...),
       TIMES_CITED_KEYS (timesCited/sumOfTimesCited/...), DOCS_KEYS (documentsCount/...),
       metrik kapsayıcıları METRICS_CONTAINER_KEYS (metricsAllTime/metrics/...). Anahtarlar
       büyük/küçük harf ve "_"/"-" farkı gözetmeden eşleştirilir; iç içe yapılarda aranır.
    8. İsim, kurum, ülke, konu alanı, ORCID ve profil bağlantısı alan adları (NAME_KEYS,
       ORG_KEYS, ORG_NAME_KEYS, ORG_COUNTRY_KEYS, SUBJECT_KEYS, ORCID_KEYS, PROFILE_URL_KEYS).
    9. Profil URL'si: yanıtta webofscience.com bağlantısı varsa o; yoksa
       PROFILE_URL_TEMPLATE=https://www.webofscience.com/wos/author/record/<rid>
       (WoS arayüzü sayısal kayıt kimliği bekliyorsa .../wos/author/rid/<rid> denenebilir).
   10. Hız sınırı ve kota aşımında dönen kod (429 varsayıldı): varsayılan 1 istek/sn.
"""
import http.client
import math
import os
import re
import unicodedata
import urllib.parse
from collections import deque

from common import http_get_json, log

SOURCE_NAME = "Web of Science (Clarivate Researcher API)"
REQUIRED_ENV = ["CLARIVATE_API_KEY"]
OPTIONAL_ENV = ["WOS_QUERY", "WOS_MIN_INTERVAL", "WOS_NO_PRUNE"]

# --- Değiştirilebilir API ayrıntıları (bkz. "DOĞRULANAMAYAN API AYRINTILARI") ---------
API_KEY_ENV = "CLARIVATE_API_KEY"
BASE_URL = "https://api.clarivate.com/apis/wos-researcher"
# İlk arama isteği 404 dönerse sırayla denenecek diğer taban adresler
BASE_URL_FALLBACKS = ["https://api.clarivate.com/apis/wos-researcher/v1"]
SEARCH_PATH = "/researchers"
DETAIL_PATH_TEMPLATE = "/researchers/{rid}"
METRICS_PATH_TEMPLATE = None          # ör. "/researchers/{rid}/metrics" (gerekirse)
API_KEY_HEADER = "X-ApiKey"
QUERY_PARAM = "q"
PAGE_PARAM = "page"
LIMIT_PARAM = "limit"
FIRST_PAGE = 1
PAGE_SIZE = 50
MAX_PAGES_PER_QUERY = 20000           # güvenlik sınırı (sonsuz döngüye karşı)
DEFAULT_QUERIES = ["CountryRegion~Turkiye", "CountryRegion~Turkey"]
QUERY_SEPARATOR = ";;"
PROFILE_URL_TEMPLATE = "https://www.webofscience.com/wos/author/record/{rid}"
DEFAULT_MIN_INTERVAL = 1.0            # saniye
LOG_EVERY_DETAILS = 50
MAX_SEARCH_DEPTH = 6
# İlk sayfada bu kodlar "sorgu reddedildi", sonraki sayfalarda "sayfalama sınırı" sayılır.
# Diğer hatalar (429 kota, 5xx, ağ) arama aşamasında çalıştırmayı durdurur.
REJECT_STATUSES = (400, 404, 405, 414, 416, 422)
MAX_CONSECUTIVE_FAILURES = 10         # art arda bu kadar ayrıntı hatası -> çalıştırma durur
PRUNE_AUDIT_SAMPLE = 5                # budama varsayımını denetlemek için çekilen örnek

# Arama yanıtı
HITS_KEYS = ["hits", "data", "researchers", "records", "results", "items", "content"]
TOTAL_KEYS = ["total", "totalRecords", "totalResults", "totalCount", "recordsFound",
              "totalElements", "count", "numFound"]
TOTAL_CONTAINER_KEYS = ["metadata", "meta", "pagination", "page", "QueryResult", "data"]
RID_KEYS = ["rid", "researcherId", "ResearcherID", "rId", "profileId", "id"]
# Ayrıntı yanıtları arasında "aynı kişi" kararı yalnızca bu güçlü kimliklerle verilir
STRONG_RID_KEYS = ["rid", "researcherId"]

# Metrikler (eşleştirme büyük/küçük harf ve '_'/'-' duyarsızdır)
H_INDEX_KEYS = ["hIndex", "h_index", "hIndexWos", "wosHIndex", "hIndexAllTime"]
TIMES_CITED_KEYS = ["timesCited", "sumOfTimesCited", "totalTimesCited", "timesCitedAll",
                    "sumTimesCited", "totalCitations", "citationCount", "citationsCount",
                    "citations", "citedByCount"]
DOCS_KEYS = ["documentsCount", "documentCount", "numberOfDocuments", "totalDocuments",
             "wosDocuments", "publicationsCount", "publicationCount", "numberOfPublications",
             "totalPublications", "documents", "publications", "docCount", "recordsCount"]
METRICS_CONTAINER_KEYS = ["metricsAllTime", "allTimeMetrics", "wosMetrics", "wosCoreMetrics",
                          "metrics", "citationMetrics", "statistics", "stats"]
# Bir metrik nesnesi {"value": 12} gibi sarılıysa denenecek iç anahtarlar
SCALAR_WRAPPER_KEYS = ["value", "allTime", "all", "total", "count", "wos", "wosCC"]
# Bu anahtarların altına inilmez (yayın listesi vb.; içlerindeki timesCited yanıltır)
SKIP_DESCEND_KEYS = ["publications", "documents", "records", "hits", "coAuthors",
                     "collaborators", "peerReviews", "reviews", "editorialBoards", "grants",
                     "awards", "items", "citingArticles", "topPapers", "highlyCitedPapers",
                     "organizations", "affiliations"]
# Dönemsel (son N yıl vb.) metrik nesneleri: tüm zamanlar istendiği için atlanır
PERIOD_KEY_PATTERN = re.compile(r"(last|since|recent|past|\d+\s*y(ea)?rs?|period)", re.I)

# Profil alanları
WRAPPER_KEYS = ["data", "researcher", "profile", "record", "result"]
NAME_KEYS = ["name", "displayName", "fullName", "preferredName", "researcherName",
             "publishingName"]
FIRST_NAME_KEYS = ["firstName", "givenName", "first", "given"]
LAST_NAME_KEYS = ["lastName", "familyName", "surname", "last", "family"]
ORG_KEYS = ["organizations", "affiliations", "primaryAffiliation", "primaryOrganization",
            "organization", "affiliation", "institutions", "institution", "orgs"]
ORG_NAME_KEYS = ["name", "organizationName", "organization", "displayName", "orgName",
                 "institution", "institutionName", "fullName", "value"]
ORG_COUNTRY_KEYS = ["country", "countryRegion", "countryName", "countryCode", "country_code"]
SUBJECT_KEYS = ["subjectCategories", "researchAreas", "subjects", "categories",
                "researchFields", "fields", "topics", "keywords"]
SUBJECT_NAME_KEYS = ["name", "value", "subject", "category", "displayName", "label"]
ORCID_KEYS = ["orcid", "orcidId", "orcidID"]
PROFILE_URL_KEYS = ["profileUrl", "recordUrl", "webUrl", "url", "link", "uri"]

TR_COUNTRY_TOKENS = ("TURKEY", "TURKIYE", "TURKIYE CUMHURIYETI")
TR_COUNTRY_CODES = ("TR", "TUR")
MAX_ORGS_WITHOUT_COUNTRY = 3
MAX_SUBJECTS = 3


# --- Yardımcılar -------------------------------------------------------------
def _norm_key(k):
    return re.sub(r"[^a-z0-9]", "", str(k).lower())


def _norm_index(d):
    """{normalize_anahtar: değer}; aynı normalize anahtarda ilk gelen kazanır."""
    idx = {}
    for k, v in d.items():
        idx.setdefault(_norm_key(k), v)
    return idx


def _to_int_or_none(v):
    """Negatif olmayan sonlu sayıyı int'e çevirir; aksi halde None (NaN/Infinity/negatif
    değerler "bilinmiyor" sayılır — sayımlar negatif olamaz)."""
    if isinstance(v, bool):
        return None
    if isinstance(v, int):
        return v if v >= 0 else None
    if isinstance(v, float):
        return int(v) if math.isfinite(v) and v >= 0 else None
    if isinstance(v, str):
        s = v.strip().replace(",", "").replace(" ", "").replace(" ", "")
        if not s:
            return None
        try:
            n = int(s)
        except ValueError:
            try:
                f = float(s)
            except ValueError:
                return None
            if not math.isfinite(f):
                return None
            n = int(f)
        return n if n >= 0 else None
    return None


def _numeric(v):
    """Değer sayıysa (ya da {"value": 12} gibi sarılmış sayıysa) int döner, değilse None."""
    n = _to_int_or_none(v)
    if n is not None:
        return n
    if isinstance(v, dict):
        idx = _norm_index(v)
        for w in SCALAR_WRAPPER_KEYS:
            n = _to_int_or_none(idx.get(_norm_key(w)))
            if n is not None:
                return n
    return None


def find_key(obj, candidates, accept=_numeric, skip_keys=SKIP_DESCEND_KEYS,
             skip_pattern=PERIOD_KEY_PATTERN, max_depth=MAX_SEARCH_DEPTH):
    """İç içe dict/list yapısında, ``candidates`` listesindeki anahtarlardan birinin ilk
    kabul edilebilir değerini döner (bulunamazsa None).

    * Genişlik öncelikli arar: sığ seviyedeki eşleşme derindekinden önce gelir.
    * Aynı nesnede birden çok aday varsa ``candidates`` sırası önceliklidir.
    * Anahtarlar büyük/küçük harf ve '_'/'-' farkı gözetmeden eşleştirilir.
    * ``accept(value)`` None dönerse o eşleşme yok sayılır (ör. sayı beklenirken liste).
    * ``skip_keys`` ve ``skip_pattern`` ile eşleşen anahtarların altına inilmez (yine de bu
      anahtarların kendisi skaler aday olarak eşleşebilir).
    * ``max_depth=0`` yalnızca en üst nesneye bakar.
    """
    cands = []
    for c in candidates:
        n = _norm_key(c)
        if n not in cands:
            cands.append(n)
    skip = {_norm_key(k) for k in (skip_keys or ())}
    queue = deque([(obj, 0)])
    while queue:
        node, depth = queue.popleft()
        if isinstance(node, list):
            if depth < max_depth:
                queue.extend((x, depth + 1) for x in node if isinstance(x, (dict, list)))
            continue
        if not isinstance(node, dict):
            continue
        idx = _norm_index(node)
        for c in cands:
            if c in idx and idx[c] is not None:
                val = accept(idx[c])
                if val is not None:
                    return val
        if depth >= max_depth:
            continue
        for k, v in node.items():
            if not isinstance(v, (dict, list)):
                continue
            nk = _norm_key(k)
            if nk in skip or (skip_pattern is not None and skip_pattern.search(str(k))):
                continue
            queue.append((v, depth + 1))
    return None


def _container(v):
    return v if isinstance(v, (dict, list)) and v else None


def _text(v):
    if isinstance(v, str):
        return v.strip() or None
    return None


def _first_shallow(roots, keys, accept=_text):
    """Yalnızca verilen kök nesnelerin doğrudan anahtarlarına bakar (derine inmez)."""
    for root in roots:
        if not isinstance(root, dict):
            continue
        idx = _norm_index(root)
        for k in keys:
            v = idx.get(_norm_key(k))
            if v is not None:
                out = accept(v)
                if out is not None:
                    return out
    return None


def _roots(doc):
    """Profil nesnesi ve olası sarmalayıcıları (data/researcher/...) — sığ aramalar için."""
    if not isinstance(doc, dict):
        return []
    roots = [doc]
    idx = _norm_index(doc)
    for w in WRAPPER_KEYS:
        v = idx.get(_norm_key(w))
        if isinstance(v, dict):
            roots.append(v)
        elif isinstance(v, list) and len(v) == 1 and isinstance(v[0], dict):
            roots.append(v[0])
    return roots


def _rid_value(v):
    if isinstance(v, list):
        for x in v:
            r = _rid_value(x)
            if r:
                return r
        return None
    if isinstance(v, dict):
        return _first_shallow([v], ["value", "id", "rid"], _rid_value)
    if isinstance(v, (str, int)) and not isinstance(v, bool):
        s = str(v).strip()
        return s or None
    return None


def rid_aliases(doc, keys=RID_KEYS):
    """Profilin kimlik(ler)i: ilk eleman birincil rid, diğerleri (liste değerli rid'de)
    takma adlar. Yalnızca ilk eşleşen anahtarın değerleri alınır."""
    for root in _roots(doc):
        idx = _norm_index(root)
        for k in keys:
            v = idx.get(_norm_key(k))
            if v is None:
                continue
            out = []
            for x in (v if isinstance(v, list) else [v]):
                r = _rid_value(x)
                if r and r not in out:
                    out.append(r)
            if out:
                return out
    return []


def extract_rid(doc):
    a = rid_aliases(doc)
    return a[0] if a else None


def _metric(docs, keys):
    """Önce metrik kapsayıcılarında, sonra tüm belgede (derin) arar; ilk bulunanı döner."""
    for doc in docs:
        if not isinstance(doc, (dict, list)):
            continue
        for ck in METRICS_CONTAINER_KEYS:
            cont = find_key(doc, [ck], accept=_container)
            if cont is not None:
                v = find_key(cont, keys)
                if v is not None:
                    return v
        v = find_key(doc, keys)
        if v is not None:
            return v
    return None


def extract_metrics(*docs):
    """(h_indeks, atif, yayin) — ayrıntı yanıtları için derin arama; bulunamayan None."""
    return (_metric(docs, H_INDEX_KEYS), _metric(docs, TIMES_CITED_KEYS),
            _metric(docs, DOCS_KEYS))


def _shallow_metric(doc, keys):
    """Yalnızca üst düzey alanlar ve üst düzey metrik kapsayıcıları (+1 seviye, ör. allTime).
    Budamada kullanılır: iç içe yayın/dergi nesnelerindeki sayılar ASLA alınmaz."""
    for root in _roots(doc):
        idx = _norm_index(root)
        for ck in METRICS_CONTAINER_KEYS:
            cont = idx.get(_norm_key(ck))
            if isinstance(cont, (dict, list)) and cont:
                v = find_key(cont, keys, max_depth=1)
                if v is not None:
                    return v
        v = find_key(root, keys, max_depth=0)
        if v is not None:
            return v
    return None


def hit_metrics(hit):
    """Arama sonucundaki (h_indeks, atif, yayin) — yalnızca sığ alanlardan."""
    if not isinstance(hit, dict):
        return (None, None, None)
    return (_shallow_metric(hit, H_INDEX_KEYS), _shallow_metric(hit, TIMES_CITED_KEYS),
            _shallow_metric(hit, DOCS_KEYS))


def _name_value(v):
    if isinstance(v, str):
        return v.strip() or None
    if isinstance(v, dict):
        full = _first_shallow([v], ["full", "fullName", "displayName", "value", "name"])
        if full:
            return full
        first = _first_shallow([v], FIRST_NAME_KEYS)
        last = _first_shallow([v], LAST_NAME_KEYS)
        return " ".join(x for x in (first, last) if x) or None
    if isinstance(v, list):
        for x in v:
            out = _name_value(x)
            if out:
                return out
    return None


def extract_name(*docs):
    roots = [r for d in docs for r in _roots(d)]
    name = _first_shallow(roots, NAME_KEYS, _name_value)
    if name:
        return name
    for r in roots:
        first = _first_shallow([r], FIRST_NAME_KEYS)
        last = _first_shallow([r], LAST_NAME_KEYS)
        if first or last:
            return " ".join(x for x in (first, last) if x)
    return ""


def _fold(s):
    s = unicodedata.normalize("NFKD", str(s).replace("ı", "i").replace("İ", "I"))
    return "".join(ch for ch in s if not unicodedata.combining(ch)).upper().strip()


def is_tr_country(v):
    """True/False; değer yok ya da anlaşılamıyorsa None. Liste: herhangi biri TR ise True."""
    if v is None:
        return None
    if isinstance(v, list):
        flags = [is_tr_country(x) for x in v]
        if any(f is True for f in flags):
            return True
        if flags and all(f is False for f in flags):
            return False
        return None
    if isinstance(v, dict):
        v = _first_shallow([v], ["code", "name", "value", "displayName"]) or ""
    f = _fold(v)
    if not f:
        return None
    return f in TR_COUNTRY_CODES or any(t in f for t in TR_COUNTRY_TOKENS)


def _org_entries(v):
    """Kurum alanını [(isim, ülke_tr_mi)] listesine çevirir."""
    out = []
    if v is None:
        return out
    if isinstance(v, str):
        if v.strip():
            out.append((v.strip(), None))
        return out
    if isinstance(v, list):
        for x in v:
            out.extend(_org_entries(x))
        return out
    if isinstance(v, dict):
        name = _first_shallow([v], ORG_NAME_KEYS, _name_value)
        country = _first_shallow([v], ORG_COUNTRY_KEYS, lambda x: x)
        if name:
            out.append((name, is_tr_country(country)))
    return out


def _org_entries_from(docs):
    """İlk dolu kaynaktaki (ayrıntı, sonra arama sonucu) kurum girdileri."""
    for d in docs:
        entries = []
        for r in _roots(d):
            idx = _norm_index(r)
            for k in ORG_KEYS:
                entries.extend(_org_entries(idx.get(_norm_key(k))))
        if entries:
            return entries
    return []


def extract_orgs(*docs):
    entries = _org_entries_from(docs)
    tr = [n for n, c in entries if c]
    if tr:
        pool = tr
    else:
        pool = [n for n, c in entries if c is None][:MAX_ORGS_WITHOUT_COUNTRY]
        if not pool:
            pool = [n for n, _ in entries][:MAX_ORGS_WITHOUT_COUNTRY]
    names = []
    for n in pool:
        if n not in names:
            names.append(n)
    return "; ".join(names)


def tr_affiliation(*docs):
    """"evet" | "hayır" | "bilinmiyor": profildeki kurum/ülke bilgisi Türkiye'yi doğruluyor mu."""
    flags = [c for _, c in _org_entries_from(docs)]
    for d in docs:
        c = _first_shallow(_roots(d), ORG_COUNTRY_KEYS + ["countries"], lambda x: x)
        if c is not None:
            flags.append(is_tr_country(c))
            break
    if any(f is True for f in flags):
        return "evet"
    if flags and all(f is False for f in flags):
        return "hayır"
    return "bilinmiyor"


def _subject_value(v):
    items = v if isinstance(v, list) else [v]
    names = []
    for x in items:
        n = None
        if isinstance(x, str):
            n = x.strip()
        elif isinstance(x, dict):
            n = _first_shallow([x], SUBJECT_NAME_KEYS, _name_value)
        if n and n not in names:
            names.append(n)
        if len(names) >= MAX_SUBJECTS:
            break
    return "; ".join(names) or None


def extract_subjects(*docs):
    roots = [r for d in docs for r in _roots(d)]
    return _first_shallow(roots, SUBJECT_KEYS, _subject_value) or ""


def _orcid_value(v):
    s = _text(v) if not isinstance(v, list) else next((_text(x) for x in v if _text(x)), None)
    return s


def _wos_url(v):
    s = _text(v)
    if s and s.lower().startswith("http") and "webofscience.com" in s.lower():
        return s
    return None


def profile_url(rid):
    return PROFILE_URL_TEMPLATE.format(rid=urllib.parse.quote(str(rid), safe="-_.~"))


def api_profile_url(*docs):
    """Yanıtta webofscience.com profil bağlantısı varsa onu döner (yoksa None)."""
    return _first_shallow([r for d in docs for r in _roots(d)], PROFILE_URL_KEYS, _wos_url)


def _unwrap_detail(detail, rid=None):
    """Ayrıntı yanıtı liste ise (ör. [{...}]) rid'i eşleşen ya da ilk nesneyi döner."""
    if isinstance(detail, dict):
        return detail
    if isinstance(detail, list):
        dicts = [d for d in detail if isinstance(d, dict)]
        for d in dicts:
            if rid is not None and rid in rid_aliases(d):
                return d
        return dicts[0] if dicts else {}
    return {}


def to_row(detail, hit=None, extra=None):
    """Ayrıntı (önce), ek metrik yanıtı ve arama sonucu (yedek, yalnızca sığ alanlar)
    nesnelerinden ortak satırı üretir. h-indeks hiçbirinde bulunamazsa ``h_indeks`` None
    olur (çağıran loglar)."""
    hit = hit if isinstance(hit, dict) else {}
    detail = _unwrap_detail(detail)
    extra = extra if isinstance(extra, (dict, list)) else {}
    dh, dc, dd = extract_metrics(detail, extra)
    hh, hc, hd = hit_metrics(hit)
    h = dh if dh is not None else hh
    cites = dc if dc is not None else hc
    docs = dd if dd is not None else hd
    rid = extract_rid(detail) or extract_rid(hit) or ""
    url = api_profile_url(detail, hit)
    return {
        "isim": extract_name(detail, hit),
        "h_indeks": h,
        "atif": cites if cites is not None else 0,
        "yayin": docs if docs is not None else 0,
        "kurum": extract_orgs(detail, hit),
        "alan": extract_subjects(detail, hit),
        "kaynak_id": rid,
        "profil_url": url or (profile_url(rid) if rid else ""),
        "orcid": _first_shallow(_roots(detail) + _roots(hit), ORCID_KEYS, _orcid_value) or "",
        "tr_kurum": tr_affiliation(detail, hit),
    }


# --- HTTP --------------------------------------------------------------------
def _api_key():
    key = (os.environ.get(API_KEY_ENV) or "").strip()
    if not key:
        raise RuntimeError(f"{API_KEY_ENV} ortam değişkeni tanımlı değil "
                           "(Clarivate Developer Portal'dan Web of Science Researcher API anahtarı gerekli)")
    return key


def _min_interval():
    raw = os.environ.get("WOS_MIN_INTERVAL")
    if raw:
        try:
            v = float(raw)
            if math.isfinite(v):
                return max(0.0, v)
        except ValueError:
            pass
        log(f"[{SOURCE_NAME}] WOS_MIN_INTERVAL geçersiz ({raw!r}); {DEFAULT_MIN_INTERVAL}s kullanılıyor")
    return DEFAULT_MIN_INTERVAL


def _redact(msg, key):
    msg = str(msg)
    return msg.replace(key, "***") if key else msg


def _http_status(err):
    m = re.search(r"HTTP (\d{3})", str(err))
    return int(m.group(1)) if m else None


def _first_line(err):
    s = str(err)
    return s.splitlines()[0] if s else type(err).__name__


class _QueryRejected(RuntimeError):
    """Sorgu ilk sayfada 4xx ile reddedildi (sözdizimi vb.); sorgu atlanır."""


class _Client:
    def __init__(self):
        self.key = _api_key()
        self.interval = _min_interval()
        self.requests = 0
        self.bases = [BASE_URL] + [b for b in BASE_URL_FALLBACKS if b and b != BASE_URL]
        self.base = self.bases[0]
        self.base_confirmed = False

    def get(self, path, params=None):
        self.requests += 1
        url = self.base + path
        try:
            return http_get_json(url, params=params, headers={API_KEY_HEADER: self.key},
                                 min_interval=self.interval)
        except RuntimeError as e:
            raise RuntimeError(_redact(e, self.key)) from None
        except (ValueError, OSError, http.client.HTTPException) as e:
            # Bozuk/HTML gövde (JSONDecodeError), yarım okuma vb. — tek bir yanıt tüm
            # çalıştırmayı çökertmesin; çağıran bunu başarısız istek olarak ele alır.
            raise RuntimeError(_redact(f"geçersiz/okunamayan yanıt ({type(e).__name__}: {e}) "
                                       f"{url}", self.key)) from None


def _auth_error(status, e, where):
    return RuntimeError(f"[{SOURCE_NAME}] yetkilendirme hatası (HTTP {status}) {where}: "
                        f"{API_KEY_ENV} geçersiz ya da bu API'ye abonelik yok.\n{e}")


def _queries():
    raw = os.environ.get("WOS_QUERY")
    if raw and raw.strip():
        qs = [q.strip() for q in raw.split(QUERY_SEPARATOR) if q.strip()]
        if qs:
            return qs
    return list(DEFAULT_QUERIES)


def _hits(data, _depth=0):
    """Arama yanıtındaki sonuç listesi. Bilinen anahtarlar yoksa üst düzeyde rid içeren
    kayıt listesi aranır (uyarıyla)."""
    if isinstance(data, list):
        return [h for h in data if isinstance(h, dict)]
    if not isinstance(data, dict):
        return []
    idx = _norm_index(data)
    for k in HITS_KEYS:
        v = idx.get(_norm_key(k))
        if isinstance(v, list):
            return [h for h in v if isinstance(h, dict)]
        if isinstance(v, dict) and _depth < 2:  # ör. {"data": {"hits": [...]}}
            inner = _hits(v, _depth + 1)
            if inner:
                return inner
    if _depth <= 1:  # üst düzey ya da bir sarmalayıcının (ör. "data") içi
        skip = {_norm_key(k) for k in SKIP_DESCEND_KEYS}
        for k, v in data.items():
            if _norm_key(k) in skip or not isinstance(v, list) or not v:
                continue
            dicts = [x for x in v if isinstance(x, dict)]
            if dicts and len(dicts) == len(v) and any(extract_rid(x) for x in dicts):
                log(f"[{SOURCE_NAME}] UYARI: sonuç listesi bilinmeyen {k!r} anahtarında bulundu; "
                    "HITS_KEYS sabitine ekleyin")
                return dicts
    return []


def _total(data):
    if not isinstance(data, dict):
        return None
    idx = _norm_index(data)
    for k in TOTAL_CONTAINER_KEYS:
        v = idx.get(_norm_key(k))
        if isinstance(v, dict):
            t = _first_shallow([v], TOTAL_KEYS, _to_int_or_none)
            if t is not None:
                return t
    return _first_shallow([data], TOTAL_KEYS, _to_int_or_none)


def _top_keys(doc):
    if isinstance(doc, dict):
        return sorted(str(k) for k in doc.keys())[:40]
    return type(doc).__name__


def _search_page(client, params, first):
    """Arama sayfası. Taban adres henüz doğrulanmadıysa ilk sayfada 404 alınınca
    BASE_URL_FALLBACKS sırayla denenir; hiçbiri olmazsa ana adrese dönülür."""
    if client.base_confirmed or not first:
        return client.get(SEARCH_PATH, params)
    for i, base in enumerate(client.bases):
        client.base = base
        try:
            data = client.get(SEARCH_PATH, params)
        except RuntimeError as e:
            if _http_status(e) == 404 and i + 1 < len(client.bases):
                log(f"[{SOURCE_NAME}] {base}{SEARCH_PATH} 404 döndü; "
                    f"{client.bases[i + 1]} deneniyor")
                continue
            client.base = client.bases[0]
            raise
        client.base_confirmed = True
        if i:
            log(f"[{SOURCE_NAME}] taban adres olarak {base} kullanılıyor")
        return data
    return None  # erişilemez


def _iter_search(client, query, notes):
    """Bir sorgunun arama sonuçlarını sayfa sayfa üretir (liste[dict]). Eksik kalan
    sonuçlar ``notes`` listesine eklenir."""
    page = FIRST_PAGE
    size = PAGE_SIZE
    fetched = 0
    total = None
    seen = set()
    pages = 0
    probe_page = None   # kısa ilk sayfa + bilinmeyen toplam: kırpma mı, son sayfa mı?
    while True:
        params = {QUERY_PARAM: query, PAGE_PARAM: page, LIMIT_PARAM: size}
        first = page == FIRST_PAGE
        try:
            data = _search_page(client, params, first)
        except RuntimeError as e:
            status = _http_status(e)
            if status in (401, 403):
                raise _auth_error(status, e, "arama isteğinde") from None
            if first and status in REJECT_STATUSES:
                raise _QueryRejected(_first_line(e)) from None
            if page == probe_page and status in REJECT_STATUSES:
                log(f"[{SOURCE_NAME}] sorgu {query!r}: deneme sayfası {page} reddedildi "
                    f"({_first_line(e)}); sonuçlar ilk sayfada bitmiş sayılıyor")
                return
            if not first and status in REJECT_STATUSES:
                msg = (f"sorgu {query!r} sayfa {page} alınamadı ({_first_line(e)}); bu sorgunun "
                       f"kalan sonuçları ALINAMADI (alınan {fetched}/"
                       f"{total if total is not None else '?'})")
                log(f"[{SOURCE_NAME}] UYARI: {msg}")
                notes.append(msg)
                return
            # 429 (kota), 5xx, ağ hatası, bozuk yanıt: eksik listeyi tam gibi döndürme
            raise RuntimeError(f"[{SOURCE_NAME}] sorgu {query!r} sayfa {page} alınamadı "
                               f"(alınan {fetched}/{total if total is not None else '?'}): "
                               f"{e}") from None
        pages += 1
        hits = _hits(data)
        if first:
            total = _total(data)
            if total is not None and hits and (total < len(hits) or total == len(hits) == size):
                # Toplam, sayfadaki kayıt sayısı olabilir (ör. "count"); ona güvenilmez.
                log(f"[{SOURCE_NAME}] UYARI: sorgu {query!r}: toplam={total} ilk sayfa uzunluğuyla "
                    "tutarsız/eşit; toplam yok sayılıp boş sayfaya kadar sayfalanacak")
                total = None
            log(f"[{SOURCE_NAME}] sorgu {query!r}: toplam {total if total is not None else '?'} profil")
            if not hits and isinstance(data, dict) and data:
                log(f"[{SOURCE_NAME}] sorgu {query!r}: ilk sayfada sonuç ayrıştırılmadı "
                    f"(yanıt anahtarları={_top_keys(data)})")
            if not hits and total:
                raise RuntimeError(
                    f"[{SOURCE_NAME}] sorgu {query!r}: toplam {total} bildirildi ama sonuç listesi "
                    f"ayrıştırılamadı (yanıt anahtarları={_top_keys(data)}); HITS_KEYS sabitini düzeltin")
            if hits and len(hits) < size and total is not None and total > len(hits):
                log(f"[{SOURCE_NAME}] UYARI: sunucu sayfa boyunu {size} yerine {len(hits)} ile "
                    "sınırlıyor; sonraki sayfalar bu boyutla istenecek")
                size = len(hits)
            elif hits and len(hits) < size and total is None:
                # Toplam yok: kısa ilk sayfa son sayfa da olabilir, kırpılmış sayfa da.
                # Bir sonraki sayfa bu boyutla denenir (boş gelirse durulur).
                log(f"[{SOURCE_NAME}] sorgu {query!r}: ilk sayfa kısa ({len(hits)}<{size}) ve toplam "
                    "bilinmiyor; sunucu kırpıyor olabilir, sonraki sayfa da denenecek")
                size = len(hits)
                probe_page = page + 1
        page_ids = [a[0] for a in (rid_aliases(h) for h in hits) if a]
        new_ids = [r for r in page_ids if r not in seen]
        if page_ids and not new_ids and page == probe_page:
            log(f"[{SOURCE_NAME}] sorgu {query!r}: deneme sayfası {page} ilk sayfayı tekrarladı; "
                "sonuçlar ilk sayfada bitmiş sayılıyor")
            return
        if page_ids and not new_ids:
            msg = (f"sorgu {query!r} sayfa {page} öncekilerle aynı kayıtları döndürdü "
                   f"('{PAGE_PARAM}' parametresi yok sayılıyor olabilir); sorgu durduruldu "
                   f"(alınan {fetched}/{total if total is not None else '?'})")
            log(f"[{SOURCE_NAME}] UYARI: {msg}")
            if total is None or fetched < total:
                notes.append(msg)
            return
        seen.update(new_ids)
        fetched += len(hits)
        yield hits
        if not hits:
            if total is not None and fetched < total:
                msg = f"sorgu {query!r}: boş sayfa geldi, alınan {fetched}/{total}"
                log(f"[{SOURCE_NAME}] UYARI: {msg}")
                notes.append(msg)
            return
        if total is not None:
            if fetched >= total:
                return
        elif len(hits) < size:
            return
        if pages >= MAX_PAGES_PER_QUERY:
            msg = f"sorgu {query!r}: MAX_PAGES_PER_QUERY={MAX_PAGES_PER_QUERY} sınırına ulaşıldı"
            log(f"[{SOURCE_NAME}] UYARI: {msg}")
            notes.append(msg)
            return
        page += 1


def _thresholds(min_h):
    return {"h": min_h, "yayin": min_h, "atif": min_h * min_h}


def _failing_fields(vals, min_h):
    """Arama sonucu değerlerinden (h, atif, yayin) eşiği KESİN olarak karşılamayan alanlar."""
    h, cites, docs = vals
    thr = _thresholds(min_h)
    out = []
    if h is not None and h < thr["h"]:
        out.append("h")
    if docs is not None and docs < thr["yayin"]:
        out.append("yayin")
    if cites is not None and cites < thr["atif"]:
        out.append("atif")
    return out


def _field_values(vals):
    h, cites, docs = vals
    return {"h": h, "yayin": docs, "atif": cites}


def _collect_candidates(client, min_h, limit, prune):
    """Tüm sorgulardan tekil adayları toplar.
    Döner: (adaylar [(rid, hit)], budananlar [(rid, hit, vals, alanlar)], eksik notları)."""
    queries = _queries()
    cands, pruned, notes = [], [], []
    seen = set()
    counts = {"h": 0, "yayin": 0, "atif": 0}
    dupes = no_rid = 0
    failed = []
    for q in queries:
        try:
            for hits in _iter_search(client, q, notes):
                for hit in hits:
                    aliases = rid_aliases(hit)
                    if not aliases:
                        no_rid += 1
                        continue
                    if any(a in seen for a in aliases):
                        dupes += 1
                        seen.update(aliases)
                        continue
                    seen.update(aliases)
                    rid = aliases[0]
                    if prune:
                        vals = hit_metrics(hit)
                        fails = _failing_fields(vals, min_h)
                        if fails:
                            counts[fails[0]] += 1
                            pruned.append((rid, hit, vals, fails))
                            continue
                    cands.append((rid, hit))
                    if limit is not None and len(cands) >= limit:
                        break
                if limit is not None and len(cands) >= limit:
                    break
        except _QueryRejected as e:
            failed.append((q, str(e)))
            log(f"[{SOURCE_NAME}] UYARI: sorgu {q!r} reddedildi ({e}); atlanıyor")
            continue
        if limit is not None and len(cands) >= limit:
            log(f"[{SOURCE_NAME}] limit={limit} adaya ulaşıldı; sayfalama durduruldu")
            break
    if failed and len(failed) == len(queries):
        raise RuntimeError(f"[{SOURCE_NAME}] tüm sorgular başarısız: "
                           + "; ".join(f"{q!r}: {m}" for q, m in failed))
    for q, m in failed:
        notes.append(f"sorgu {q!r} reddedildi: {m}")
    log(f"[{SOURCE_NAME}] {len(cands) + len(pruned)} tekil profil işlendi; {len(cands)} aday ayrıntı "
        f"için seçildi (kesin budama: h<{min_h} {counts['h']}, yayın<{min_h} {counts['yayin']}, "
        f"atıf<{min_h * min_h} {counts['atif']}; yinelenen {dupes}; kimliksiz {no_rid})")
    return cands, pruned, notes


def _fetch_detail(client, rid):
    path = DETAIL_PATH_TEMPLATE.format(rid=urllib.parse.quote(str(rid), safe="-_.~"))
    return client.get(path)


def _fetch_metrics_extra(client, rid):
    if not METRICS_PATH_TEMPLATE:
        return None
    path = METRICS_PATH_TEMPLATE.format(rid=urllib.parse.quote(str(rid), safe="-_.~"))
    try:
        return client.get(path)
    except RuntimeError as e:
        status = _http_status(e)
        if status in (401, 403):
            raise _auth_error(status, e, "metrik isteğinde") from None
        if status == 429:
            raise
        log(f"[{SOURCE_NAME}] {rid}: metrik uç noktası başarısız ({_first_line(e)})")
        return None


def _audit_sample(pruned, min_h, k):
    """Budananlardan, eşiğe en yakın olandan en uzağa eşit aralıklı en fazla k örnek."""
    if k <= 0 or not pruned:
        return []
    thr = _thresholds(min_h)

    def closeness(p):
        vals = _field_values(p[2])
        return min(vals[f] / thr[f] for f in p[3])

    ordered = sorted(pruned, key=closeness, reverse=True)
    n = len(ordered)
    if n <= k:
        return ordered
    if k == 1:
        return ordered[:1]
    idxs = sorted({round(i * (n - 1) / (k - 1)) for i in range(k)})
    return [ordered[i] for i in idxs]


class _Run:
    """Ayrıntı aşamasının durumu: satırlar, sayaçlar, budama denetimi."""

    def __init__(self, client, min_h):
        self.client = client
        self.min_h = min_h
        self.rows = []
        self.processed_ids = set()
        self.below = self.no_metric = self.dupes = 0
        self.failed_ids, self.no_metric_ids = [], []
        self.consecutive_failures = 0
        self.done = 0
        self.drift = {"h": 1.0, "yayin": 1.0, "atif": 1.0}
        self.unreliable = False
        self.pruned_qualified = 0

    def _detail(self, rid):
        try:
            detail = _fetch_detail(self.client, rid)
        except RuntimeError as e:
            status = _http_status(e)
            if status in (401, 403):
                raise _auth_error(status, e, "ayrıntı isteğinde") from None
            if status == 429:
                raise RuntimeError(
                    f"[{SOURCE_NAME}] hız sınırı/kota aşıldı (HTTP 429, tekrar denemeler tükendi) "
                    f"{self.done} profil işlendikten sonra; liste EKSİK olacağı için durduruldu. "
                    f"Kotanın yenilenmesini bekleyin ya da WOS_MIN_INTERVAL'ı artırın.\n{e}") from None
            self.consecutive_failures += 1
            self.failed_ids.append(rid)
            log(f"[{SOURCE_NAME}] UYARI: {rid} ayrıntısı alınamadı ({_first_line(e)}); "
                "arama sonucundaki verilerle denenecek")
            if self.consecutive_failures >= MAX_CONSECUTIVE_FAILURES:
                raise RuntimeError(
                    f"[{SOURCE_NAME}] art arda {self.consecutive_failures} ayrıntı isteği başarısız "
                    f"(son: {_first_line(e)}); DETAIL_PATH_TEMPLATE/BASE_URL yanlış olabilir ya da "
                    "servis erişilemez. Çalıştırma durduruldu.") from None
            return None
        self.consecutive_failures = 0
        return _unwrap_detail(detail, rid)

    def _observe(self, hit_vals, detail_vals):
        hv, dv = _field_values(hit_vals), _field_values(detail_vals)
        for f in self.drift:
            a, b = hv[f], dv[f]
            if a is None or b is None or b <= a:
                continue
            self.drift[f] = math.inf if a == 0 else max(self.drift[f], b / a)

    def could_qualify(self, pruned_entry):
        """Gözlenen sapma ile düzeltildiğinde budanan profilin tüm başarısız alanları
        eşiğe ulaşabiliyor mu? (Ulaşamıyorsa budama hâlâ kesindir.)"""
        if self.unreliable:
            return True
        _, _, vals, fails = pruned_entry
        v, thr = _field_values(vals), _thresholds(self.min_h)
        for f in fails:
            d = self.drift[f]
            if not (d == math.inf or v[f] * d >= thr[f]):
                return False
        return True

    def process(self, rid, hit, pruned=False, audit=False):
        """pruned: budanmış bir profil (denetim/yeniden denetim). audit: sapmadan bağımsız
        seçilmiş denetim örneği — eşiği geçerse budama tümüyle güvenilmez sayılır. Sapma
        nedeniyle yeniden denetlenen biri eşiği geçerse yalnızca sapma oranları güncellenir."""
        self.done += 1
        detail = self._detail(rid)
        ok = detail is not None
        detail = detail or {}
        extra = None
        if ok and METRICS_PATH_TEMPLATE and extract_metrics(detail)[0] is None:
            extra = _fetch_metrics_extra(self.client, rid)
        if ok:
            dvals = extract_metrics(detail, extra if extra is not None else {})
            self._observe(hit_metrics(hit), dvals)
            if pruned and dvals[0] is not None and dvals[0] >= self.min_h:
                self.pruned_qualified += 1
                if audit and not self.unreliable:
                    self.unreliable = True
                    log(f"[{SOURCE_NAME}] UYARI: budanan {rid} profilinin ayrıntıdaki h-indeksi "
                        f"{dvals[0]} >= {self.min_h}: arama sonucu sayıları budama için GÜVENİLMEZ; "
                        "budanan tüm profiller yeniden denetlenecek")
        row = to_row(detail, hit, extra)
        row["kaynak_id"] = rid
        row["profil_url"] = api_profile_url(detail, hit) or profile_url(rid)
        ids = {rid} | set(rid_aliases(hit)) | set(rid_aliases(detail, STRONG_RID_KEYS))
        if ids & self.processed_ids:
            self.dupes += 1
            if self.dupes <= 5:
                log(f"[{SOURCE_NAME}] {rid}: daha önce işlenen bir profille aynı kimliği taşıyor "
                    f"({sorted(ids & self.processed_ids)}); yinelenen satır atlandı")
            return
        self.processed_ids |= ids
        if row["h_indeks"] is None:
            if not ok:
                return  # ayrıntı alınamadı; failed_ids içinde raporlanır
            self.no_metric += 1
            self.no_metric_ids.append(rid)
            if self.no_metric <= 3:
                log(f"[{SOURCE_NAME}] UYARI: {rid} için h-indeks bulunamadı; satır atlandı "
                    f"(ayrıntı anahtarları={_top_keys(detail)}). H_INDEX_KEYS / "
                    "METRICS_CONTAINER_KEYS sabitlerini kontrol edin.")
            return
        if row["h_indeks"] < self.min_h:
            self.below += 1
            return
        self.rows.append(row)


def fetch(min_h=10, limit=None):
    """Türkiye'ye bağlı, WoS h-indeksi >= min_h olan araştırmacı profillerini döner."""
    client = _Client()
    prune = os.environ.get("WOS_NO_PRUNE", "").strip().lower() not in ("1", "true", "yes")
    if not prune:
        log(f"[{SOURCE_NAME}] WOS_NO_PRUNE: arama sonucu sayılarıyla budama kapalı")
    cands, pruned, notes = _collect_candidates(client, min_h, limit, prune)
    run = _Run(client, min_h)

    # 1) Budama denetimi (deneme çalıştırmasında yapılmaz)
    audit = []
    if pruned and limit is None:
        audit = _audit_sample(pruned, min_h, PRUNE_AUDIT_SAMPLE)
        if audit:
            log(f"[{SOURCE_NAME}] budama denetimi: budanan {len(pruned)} profilden {len(audit)} "
                "örneğin ayrıntısı çekiliyor")
        for rid, hit, _, _ in audit:
            run.process(rid, hit, pruned=True, audit=True)
    elif pruned:
        log(f"[{SOURCE_NAME}] limit={limit}: budama denetimi yapılmadı ({len(pruned)} budanan profil)")

    # 2) Adaylar
    log(f"[{SOURCE_NAME}] {len(cands)} profil için ayrıntı istenecek "
        f"(~{len(cands) * client.interval / 60:.1f} dk, istek arası {client.interval}s)")
    for i, (rid, hit) in enumerate(cands, 1):
        if i > 1 and (i - 1) % LOG_EVERY_DETAILS == 0:
            log(f"[{SOURCE_NAME}] {i - 1}/{len(cands)} ayrıntı işlendi, {len(run.rows)} uygun")
        run.process(rid, hit)

    # 3) Budama varsayımı bozulduysa / sapma görüldüyse yeniden denetim
    audited = {id(p) for p in audit}
    pending = [p for p in pruned if id(p) not in audited]
    rechecked = 0
    while pending:
        batch = [p for p in pending if run.could_qualify(p)]
        if not batch:
            break
        if limit is not None:
            log(f"[{SOURCE_NAME}] UYARI: limit={limit}: {len(batch)} budanan profil yeniden "
                "denetlenmeli ama deneme çalıştırmasında atlandı")
            break
        drift = {f: ("sonsuz" if d == math.inf else f"{d:.2f}") for f, d in run.drift.items()}
        log(f"[{SOURCE_NAME}] UYARI: budanan {len(batch)} profil yeniden denetleniyor "
            f"(güvenilmez={run.unreliable}, arama→ayrıntı sapma oranları={drift})")
        ids = {id(p) for p in batch}
        pending = [p for p in pending if id(p) not in ids]
        for rid, hit, _, _ in batch:
            rechecked += 1
            run.process(rid, hit, pruned=True)

    # Özet
    if run.no_metric:
        log(f"[{SOURCE_NAME}] UYARI: toplam {run.no_metric} profilde h-indeks bulunamadı ve atlandı: "
            + ", ".join(run.no_metric_ids[:20]) + (" ..." if run.no_metric > 20 else ""))
    if run.failed_ids:
        log(f"[{SOURCE_NAME}] UYARI: {len(run.failed_ids)} profilin ayrıntısı alınamadı "
            "(arama sonucunda h-indeks yoksa atlandı): "
            + ", ".join(run.failed_ids[:20]) + (" ..." if len(run.failed_ids) > 20 else ""))
    not_tr = sum(1 for r in run.rows if r.get("tr_kurum") == "hayır")
    if not_tr:
        log(f"[{SOURCE_NAME}] UYARI: {not_tr} satırda profildeki kurumların hiçbiri Türkiye'de "
            "görünmüyor (tr_kurum=hayır); kontrol edin")
    if pruned:
        log(f"[{SOURCE_NAME}] budama: {len(pruned)} profil budandı, {len(audit)} denetlendi, "
            f"{rechecked} yeniden denetlendi; budanıp eşiği geçen {run.pruned_qualified}")
    for n in notes:
        log(f"[{SOURCE_NAME}] EKSİK: {n}")
    log(f"[{SOURCE_NAME}] bitti: {len(cands)} aday, {len(run.rows)} profil h>={min_h} "
        f"(eşik altı {run.below}, ayrıntısı alınamayan {len(run.failed_ids)}, metriksiz "
        f"{run.no_metric}, yinelenen {run.dupes}; toplam {client.requests} istek)")
    return run.rows
