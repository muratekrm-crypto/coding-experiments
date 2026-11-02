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
    Türkiye'den olduğunu kontrol edin. Boş geliyorsa log'daki "metrik bulunamadı ...
    anahtarlar=[...]" satırına bakıp modül başındaki *_KEYS sabitlerini düzeltin.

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
    ilk birkaç kurumu içerir. Sorgu WOS_QUERY ortam değişkeniyle tamamen değiştirilebilir
    (birden çok sorgu ";;" ile ayrılır), ör.:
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
        WOS_NO_PRUNE       "1" ise arama sonuçlarındaki sayılarla budama kapatılır.

YÖNTEM VE BUDAMA (kesin, matematiksel)
    API'nin h-indekse göre sunucu tarafı filtre desteklediği bilinmiyor; bu yüzden filtre
    istemcide uygulanır. Arama sonucundaki bir profilde doküman sayısı ve/veya toplam atıf
    varsa: doküman < min_h veya atıf < min_h**2 olanlar için ayrıntı isteği YAPILMAZ (h-indeksi
    h olan birinin en az h yayını ve en az h^2 atıfı vardır; kayıp olmaz). Arama sonucunda
    h-indeks açıkça varsa ve < min_h ise de atlanır. Budanan sayılar gerekçeleriyle loglanır.
    Bu sayıların hiçbiri arama sonucunda yoksa her aday için ayrıntı isteği yapılır.
    ``limit`` verilirse en fazla o kadar aday (ayrıntı isteği) işlenir ve sayfalama durur.

BİLİNEN KAPSAM SINIRLARI
    - Yalnızca Web of Science'ta araştırmacı profili (ResearcherID / Publons kökenli veya
      Clarivate'in otomatik oluşturduğu yazar kaydı) olan ve bu API'nin döndürdüğü kişiler
      bulunur. Profil talep etmemiş araştırmacılar için otomatik kayıtlar bölünmüş ya da
      birleşmiş olabilir (author disambiguation hataları).
    - WoS metrikleri yalnızca WoS'ta indekslenen yayınlara dayanır; Google Scholar'dan
      belirgin biçimde, Scopus'tan da genellikle düşüktür. Kaynaklar arası karşılaştırma
      yapılmamalıdır. Ayrıntıda hem "tüm zamanlar" hem "son N yıl" metrikleri varsa tüm
      zamanlar alınır (PERIOD_KEY_PATTERN ile eşleşen dönem nesneleri atlanır).
    - Arama sonucundaki doküman/atıf sayısı ile ayrıntıdaki h-indeks farklı veri kümelerine
      (ör. tüm WoS vs. Core Collection) dayanıyorsa budama teorik olarak kişi kaçırabilir;
      duman testinde şüphe varsa WOS_NO_PRUNE=1 ile karşılaştırın.
    - API'nin sayfalamada üst sınırı (ör. en fazla N. sayfa) olabilir; sonraki bir sayfada
      4xx alınırsa o sorgu için kalan sonuçlar alınamaz ve bu açıkça loglanır.
    - Ülke alanı profil sahibinin beyanı/son yayınlarına bağlıdır; Türkiye'den ayrılmış ama
      profili güncellenmemiş kişiler listede kalabilir, profili yabancı kurumla görünen Türk
      kurumu çalışanları kaçabilir.
    - Kota: Clarivate planları günlük/aylık istek kotası uygular; tüm Türkiye için (on
      binlerce profil) ayrıntı isteği gerekebilir. Planınızın kotasını önceden kontrol edin.

DOĞRULANAMAYAN API AYRINTILARI (hepsi modül başındaki sabitlerden değiştirilebilir)
    1. Taban adres ve yollar: BASE_URL, SEARCH_PATH="/researchers",
       DETAIL_PATH_TEMPLATE="/researchers/{rid}". Metrikler ayrı bir uç noktadaysa
       METRICS_PATH_TEMPLATE (varsayılan None) ayarlanabilir; ayrıntıda h-indeks
       bulunamazsa bu uç nokta da çağrılıp birleştirilir.
    2. Kimlik doğrulama başlığının adı: API_KEY_HEADER="X-ApiKey".
    3. Sorgu parametre adları: QUERY_PARAM="q", PAGE_PARAM="page", LIMIT_PARAM="limit";
       sayfa numarasının 1'den başladığı (FIRST_PAGE) ve en büyük sayfa boyunun 50 olduğu
       (PAGE_SIZE).
    4. Ülke sorgu sözdizimi: "CountryRegion~<ülke>" alan etiketi ve operatörü
       (DEFAULT_QUERIES); "Turkiye" mi "Turkey" mi kullanıldığı (ikisi de sorgulanır). Bir
       sorgu ilk sayfada 4xx ile reddedilirse loglanıp atlanır; hepsi reddedilirse hata.
    5. Arama yanıtı yapısı: sonuç listesinin anahtarı (HITS_KEYS: hits/data/researchers/...),
       toplam sayının anahtarı (TOTAL_KEYS, ör. metadata.total), profil kimliği anahtarı
       (RID_KEYS: rid/researcherId/...). Liste değerli rid'lerde ilk eleman alınır.
    6. Ayrıntı yanıtındaki metrik alan adları: H_INDEX_KEYS (hIndex/h_index/...),
       TIMES_CITED_KEYS (timesCited/sumOfTimesCited/...), DOCS_KEYS (documentsCount/...),
       metrik kapsayıcıları METRICS_CONTAINER_KEYS (metricsAllTime/metrics/...). Anahtarlar
       büyük/küçük harf ve "_"/"-" farkı gözetmeden eşleştirilir; iç içe yapılarda aranır.
    7. İsim, kurum, ülke, konu alanı ve ORCID alan adları (NAME_KEYS, ORG_KEYS,
       ORG_NAME_KEYS, ORG_COUNTRY_KEYS, SUBJECT_KEYS, ORCID_KEYS).
    8. Profil URL'si: PROFILE_URL_TEMPLATE=https://www.webofscience.com/wos/author/record/<rid>
       (WoS arayüzü sayısal kayıt kimliği bekliyorsa .../wos/author/rid/<rid> denenebilir).
    9. Hız sınırı: belgelenmiş kesin değer doğrulanamadı; varsayılan 1 istek/sn.
"""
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
SEARCH_PATH = "/researchers"
DETAIL_PATH_TEMPLATE = "/researchers/{rid}"
METRICS_PATH_TEMPLATE = None          # ör. "/researchers/{rid}/metrics" (gerekirse)
API_KEY_HEADER = "X-ApiKey"
QUERY_PARAM = "q"
PAGE_PARAM = "page"
LIMIT_PARAM = "limit"
FIRST_PAGE = 1
PAGE_SIZE = 50
DEFAULT_QUERIES = ["CountryRegion~Turkiye", "CountryRegion~Turkey"]
QUERY_SEPARATOR = ";;"
PROFILE_URL_TEMPLATE = "https://www.webofscience.com/wos/author/record/{rid}"
DEFAULT_MIN_INTERVAL = 1.0            # saniye
LOG_EVERY_DETAILS = 50
MAX_SEARCH_DEPTH = 6

# Arama yanıtı
HITS_KEYS = ["hits", "data", "researchers", "records", "results", "items", "content"]
TOTAL_KEYS = ["total", "totalRecords", "totalResults", "totalCount", "recordsFound",
              "totalElements", "count", "numFound"]
RID_KEYS = ["rid", "researcherId", "ResearcherID", "rId", "profileId", "id"]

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

TR_COUNTRY_TOKENS = ("TURKEY", "TURKIYE", "TURKIYE CUMHURIYETI")
TR_COUNTRY_CODES = ("TR", "TUR")
MAX_ORGS_WITHOUT_COUNTRY = 3
MAX_SUBJECTS = 3


# --- Yardımcılar -------------------------------------------------------------
def _norm_key(k):
    return re.sub(r"[^a-z0-9]", "", str(k).lower())


def _to_int_or_none(v):
    if isinstance(v, bool):
        return None
    if isinstance(v, int):
        return v
    if isinstance(v, float):
        return int(v)
    if isinstance(v, str):
        s = v.strip().replace(",", "").replace(" ", "").replace(" ", "")
        if not s:
            return None
        try:
            return int(s)
        except ValueError:
            try:
                return int(float(s))
            except ValueError:
                return None
    return None


def _numeric(v):
    """Değer sayıysa (ya da {"value": 12} gibi sarılmış sayıysa) int döner, değilse None."""
    n = _to_int_or_none(v)
    if n is not None:
        return n
    if isinstance(v, dict):
        idx = {_norm_key(k): val for k, val in v.items()}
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
        idx = {}
        for k, v in node.items():
            idx.setdefault(_norm_key(k), v)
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
        idx = {}
        for k, v in root.items():
            idx.setdefault(_norm_key(k), v)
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
    for w in WRAPPER_KEYS:
        v = doc.get(w)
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


def extract_rid(doc):
    return _first_shallow(_roots(doc), RID_KEYS, _rid_value)


def _metric(docs, keys):
    """Önce metrik kapsayıcılarında, sonra tüm belgede arar; ilk bulunan değeri döner."""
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
    """(h_indeks, atif, yayin) — bulunamayan değer None."""
    return (_metric(docs, H_INDEX_KEYS), _metric(docs, TIMES_CITED_KEYS),
            _metric(docs, DOCS_KEYS))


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
    if v is None:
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


def extract_orgs(*docs):
    for d in docs:  # ilk dolu kaynak (ayrıntı, sonra arama sonucu)
        entries = []
        for r in _roots(d):
            idx = {_norm_key(k): v for k, v in r.items()}
            for k in ORG_KEYS:
                entries.extend(_org_entries(idx.get(_norm_key(k))))
        names = []
        tr = [n for n, c in entries if c]
        if tr:
            pool = tr
        else:
            pool = [n for n, c in entries if c is None][:MAX_ORGS_WITHOUT_COUNTRY]
            if not pool:
                pool = [n for n, _ in entries][:MAX_ORGS_WITHOUT_COUNTRY]
        for n in pool:
            if n not in names:
                names.append(n)
        if names:
            return "; ".join(names)
    return ""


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


def profile_url(rid):
    return PROFILE_URL_TEMPLATE.format(rid=urllib.parse.quote(str(rid), safe="-_.~"))


def to_row(detail, hit=None, extra=None):
    """Ayrıntı (önce), ek metrik yanıtı ve arama sonucu (yedek) nesnelerinden ortak satırı
    üretir. h-indeks hiçbirinde bulunamazsa ``h_indeks`` None olur (çağıran loglar)."""
    hit = hit if isinstance(hit, dict) else {}
    detail = detail if isinstance(detail, dict) else {}
    extra = extra if isinstance(extra, (dict, list)) else {}
    h, cites, docs = extract_metrics(detail, extra, hit)
    rid = extract_rid(detail) or extract_rid(hit) or ""
    return {
        "isim": extract_name(detail, hit),
        "h_indeks": h,
        "atif": cites if cites is not None else 0,
        "yayin": docs if docs is not None else 0,
        "kurum": extract_orgs(detail, hit),
        "alan": extract_subjects(detail, hit),
        "kaynak_id": rid,
        "profil_url": profile_url(rid) if rid else "",
        "orcid": _first_shallow(_roots(detail) + _roots(hit), ORCID_KEYS, _orcid_value) or "",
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
            return max(0.0, float(raw))
        except ValueError:
            log(f"[{SOURCE_NAME}] WOS_MIN_INTERVAL geçersiz ({raw!r}); {DEFAULT_MIN_INTERVAL}s kullanılıyor")
    return DEFAULT_MIN_INTERVAL


def _redact(msg, key):
    msg = str(msg)
    return msg.replace(key, "***") if key else msg


def _http_status(err):
    m = re.search(r"HTTP (\d{3})", str(err))
    return int(m.group(1)) if m else None


class _Client:
    def __init__(self):
        self.key = _api_key()
        self.interval = _min_interval()
        self.requests = 0

    def get(self, path, params=None):
        self.requests += 1
        try:
            return http_get_json(BASE_URL + path, params=params,
                                 headers={API_KEY_HEADER: self.key},
                                 min_interval=self.interval)
        except RuntimeError as e:
            raise RuntimeError(_redact(e, self.key)) from None


def _queries():
    raw = os.environ.get("WOS_QUERY")
    if raw and raw.strip():
        qs = [q.strip() for q in raw.split(QUERY_SEPARATOR) if q.strip()]
        if qs:
            return qs
    return list(DEFAULT_QUERIES)


def _hits(data):
    if isinstance(data, list):
        return [h for h in data if isinstance(h, dict)]
    if not isinstance(data, dict):
        return []
    for k in HITS_KEYS:
        v = data.get(k)
        if isinstance(v, list):
            return [h for h in v if isinstance(h, dict)]
        if isinstance(v, dict):  # ör. {"data": {"hits": [...]}}
            inner = _hits(v)
            if inner:
                return inner
    return []


def _total(data):
    if not isinstance(data, dict):
        return None
    for k in ("metadata", "meta", "pagination", "page", "QueryResult", "queryResult"):
        v = data.get(k)
        if isinstance(v, dict):
            t = _first_shallow([v], TOTAL_KEYS, _to_int_or_none)
            if t is not None:
                return t
    return _first_shallow([data], TOTAL_KEYS, _to_int_or_none)


def _iter_search(client, query):
    """Bir sorgunun arama sonuçlarını sayfa sayfa üretir (liste[dict])."""
    page = FIRST_PAGE
    fetched = 0
    total = None
    while True:
        params = {QUERY_PARAM: query, PAGE_PARAM: page, LIMIT_PARAM: PAGE_SIZE}
        try:
            data = client.get(SEARCH_PATH, params)
        except RuntimeError as e:
            status = _http_status(e)
            if status in (401, 403):
                raise RuntimeError(f"[{SOURCE_NAME}] yetkilendirme hatası (HTTP {status}): "
                                   f"{API_KEY_ENV} geçersiz ya da bu API'ye abonelik yok.\n{e}") from None
            if page == FIRST_PAGE:
                raise
            log(f"[{SOURCE_NAME}] UYARI: sorgu {query!r} sayfa {page} alınamadı "
                f"({str(e).splitlines()[0]}); bu sorgunun kalan sonuçları ALINAMADI "
                f"(alınan {fetched}/{total if total is not None else '?'})")
            return
        if page == FIRST_PAGE:
            total = _total(data)
            log(f"[{SOURCE_NAME}] sorgu {query!r}: toplam {total if total is not None else '?'} profil")
        hits = _hits(data)
        fetched += len(hits)
        yield hits
        if not hits or len(hits) < PAGE_SIZE:
            break
        if total is not None and fetched >= total:
            break
        page += 1


def _prune_reason(hit, min_h):
    """Arama sonucundaki sayılarla KESİN budama gerekçesi (yoksa None)."""
    h, cites, docs = extract_metrics(hit)
    if h is not None and h < min_h:
        return "h"
    if docs is not None and docs < min_h:
        return "yayin"
    if cites is not None and cites < min_h * min_h:
        return "atif"
    return None


def _collect_candidates(client, min_h, limit, prune):
    """Tüm sorgulardan tekil adayları [(rid, hit)] olarak toplar."""
    queries = _queries()
    cands, seen = [], set()
    pruned = {"h": 0, "yayin": 0, "atif": 0}
    dupes = no_rid = 0
    failed = []
    for q in queries:
        try:
            for hits in _iter_search(client, q):
                for hit in hits:
                    rid = extract_rid(hit)
                    if not rid:
                        no_rid += 1
                        continue
                    if rid in seen:
                        dupes += 1
                        continue
                    seen.add(rid)
                    reason = _prune_reason(hit, min_h) if prune else None
                    if reason:
                        pruned[reason] += 1
                        continue
                    cands.append((rid, hit))
                    if limit is not None and len(cands) >= limit:
                        break
                if limit is not None and len(cands) >= limit:
                    break
        except RuntimeError as e:
            if _http_status(e) in (401, 403) or "yetkilendirme" in str(e):
                raise
            failed.append((q, str(e).splitlines()[0]))
            log(f"[{SOURCE_NAME}] UYARI: sorgu {q!r} reddedildi ({str(e).splitlines()[0]}); atlanıyor")
            continue
        if limit is not None and len(cands) >= limit:
            log(f"[{SOURCE_NAME}] limit={limit} adaya ulaşıldı; sayfalama durduruldu")
            break
    if failed and len(failed) == len(queries):
        raise RuntimeError(f"[{SOURCE_NAME}] tüm sorgular başarısız: "
                           + "; ".join(f"{q!r}: {m}" for q, m in failed))
    log(f"[{SOURCE_NAME}] {len(seen)} tekil profil bulundu; {len(cands)} aday ayrıntı için seçildi "
        f"(kesin budama: h<{min_h} {pruned['h']}, yayın<{min_h} {pruned['yayin']}, "
        f"atıf<{min_h * min_h} {pruned['atif']}; yinelenen {dupes}; kimliksiz {no_rid})")
    return cands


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
        if _http_status(e) in (401, 403):
            raise
        log(f"[{SOURCE_NAME}] {rid}: metrik uç noktası başarısız ({str(e).splitlines()[0]})")
        return None


def _top_keys(doc):
    if isinstance(doc, dict):
        return sorted(str(k) for k in doc.keys())[:40]
    return type(doc).__name__


def fetch(min_h=10, limit=None):
    """Türkiye'ye bağlı, WoS h-indeksi >= min_h olan araştırmacı profillerini döner."""
    client = _Client()
    prune = os.environ.get("WOS_NO_PRUNE", "").strip() not in ("1", "true", "yes")
    if not prune:
        log(f"[{SOURCE_NAME}] WOS_NO_PRUNE: arama sonucu sayılarıyla budama kapalı")
    cands = _collect_candidates(client, min_h, limit, prune)
    log(f"[{SOURCE_NAME}] {len(cands)} profil için ayrıntı istenecek "
        f"(~{len(cands) * client.interval / 60:.1f} dk, istek arası {client.interval}s)")

    rows = []
    below = failed = no_metric = 0
    no_metric_ids = []
    for i, (rid, hit) in enumerate(cands, 1):
        if i > 1 and (i - 1) % LOG_EVERY_DETAILS == 0:
            log(f"[{SOURCE_NAME}] {i - 1}/{len(cands)} ayrıntı işlendi, {len(rows)} uygun")
        try:
            detail = _fetch_detail(client, rid)
        except RuntimeError as e:
            status = _http_status(e)
            if status in (401, 403):
                raise RuntimeError(f"[{SOURCE_NAME}] yetkilendirme hatası (HTTP {status}) "
                                   f"ayrıntı isteğinde.\n{e}") from None
            failed += 1
            log(f"[{SOURCE_NAME}] UYARI: {rid} ayrıntısı alınamadı ({str(e).splitlines()[0]}); "
                "arama sonucundaki verilerle denenecek")
            detail = {}
        extra = None
        if METRICS_PATH_TEMPLATE and extract_metrics(detail)[0] is None:
            extra = _fetch_metrics_extra(client, rid)
        row = to_row(detail, hit, extra)
        row["kaynak_id"] = rid
        row["profil_url"] = profile_url(rid)
        if row["h_indeks"] is None:
            no_metric += 1
            no_metric_ids.append(rid)
            if no_metric <= 3:
                log(f"[{SOURCE_NAME}] UYARI: {rid} için h-indeks bulunamadı; satır atlandı "
                    f"(ayrıntı anahtarları={_top_keys(detail)}). H_INDEX_KEYS / "
                    "METRICS_CONTAINER_KEYS sabitlerini kontrol edin.")
            continue
        if row["h_indeks"] < min_h:
            below += 1
            continue
        rows.append(row)
    if no_metric:
        log(f"[{SOURCE_NAME}] UYARI: toplam {no_metric} profilde h-indeks bulunamadı ve atlandı: "
            + ", ".join(no_metric_ids[:20]) + (" ..." if no_metric > 20 else ""))
    log(f"[{SOURCE_NAME}] bitti: {len(cands)} aday, {len(rows)} profil h>={min_h} "
        f"(eşik altı {below}, ayrıntısı alınamayan {failed}, metriksiz {no_metric}; "
        f"toplam {client.requests} istek)")
    return rows
