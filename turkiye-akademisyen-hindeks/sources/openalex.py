"""OpenAlex kaynağı: Türkiye'ye bağlı, güncel h-indeksi >= min_h olan yazarlar.

Veri kaynağı
------------
OpenAlex (https://openalex.org), açık ve ücretsiz bibliyometrik veritabanı.
Uç nokta: https://api.openalex.org/authors

"Türkiye'ye bağlı" ne demek
---------------------------
Yazarın OpenAlex'teki ``last_known_institutions`` (bilinen en son kurumları)
listesinde ülke kodu ``TR`` olan en az bir kurum bulunması. Filtre:
``last_known_institutions.country_code:TR``. Yurt dışına taşınmış ama eski
yayınlarında Türk kurumu geçen yazarlar dahil EDİLMEZ; son yayınlarında hem
Türk hem yabancı kurum geçen yazarlar dahil EDİLİR. ``kurum`` sütunu yalnızca
son bilinen kurumlar içindeki TR kurumlarını içerir.

Kimlik bilgileri
----------------
Zorunlu: yok (OpenAlex anahtarsız kullanılabilir).
İsteğe bağlı:
  * OPENALEX_API_KEY : https://openalex.org adresinde ücretsiz hesap açıp
    hesap ayarlarından alınır; ``api_key`` sorgu parametresi olarak gönderilir
    ve günlük kotayı artırır. Anahtar asla loglanmaz (hata mesajlarında
    maskelenir).
  * OPENALEX_MAILTO  : iletişim e-postası; ``mailto`` parametresiyle "polite
    pool"a (daha kararlı yanıt süreleri) girilir.

Yöntem
------
* h-indeks filtresi sunucuda uygulanır: ``summary_stats.h_index:>{min_h-1}``.
* Cursor sayfalama (``cursor=*``, ``meta.next_cursor``), ``per_page=200``,
  ``select=`` ile yalnızca gereken alanlar.
* Sunucu h-indeks filtresini reddederse (HTTP 4xx, ilk sayfada) KESİN
  matematiksel budamaya geri dönülür: h >= min_h için en az min_h yayın ve en az
  min_h**2 atıf gerekir, bu yüzden ``works_count:>{min_h-1}`` ve
  ``cited_by_count:>{min_h**2-1}`` ile sorgulanır, h-indeks istemcide süzülür.
  Bu geri dönüş hiçbir gerçek h >= min_h yazarı düşürmez ve loglanır.
* Hız sınırı: OpenAlex belgelerine göre saniyede en fazla ~10 istek; istekler
  arasında ``MIN_INTERVAL`` (0.12 s) beklenir.

Bilinen kapsam sınırlamaları
----------------------------
* OpenAlex h-indeksi (``summary_stats.h_index``) OpenAlex'in kendi yayın ve atıf
  grafiğinden hesaplanır; Google Scholar, Scopus veya Web of Science
  değerlerinden genellikle farklıdır (çoğu zaman Scholar'dan düşük, bazen
  Scopus/WoS'tan yüksek). Değerler kaynaklar arasında karşılaştırılmamalıdır.
* Yazar ayrıştırma (author disambiguation) kusurludur: aynı kişi birden fazla
  OpenAlex yazar kaydına bölünebilir (her biri ayrı satır olur ve h-indeksi
  düşük görünür) veya farklı kişiler tek kayıtta birleşebilir (h-indeksi şişer).
  Türkçe karakterli/yaygın isimlerde bu daha sık görülür.
* "Son bilinen kurum" son yayınlardan türetilir; uzun süredir yayın yapmayan
  veya kurum bilgisi eksik yayınları olan yazarlar kaçabilir ya da yanlış
  kurumla görünebilir. Akademisyen olmayan (ör. hastane, şirket çalışanı)
  yazarlar da listede yer alabilir.
* ``alan``: yazarın en çok yayın yaptığı OpenAlex topic'inin ``field`` adıdır
  (topic'ler OpenAlex tarafından otomatik sınıflandırılır).

DOĞRULANAMAYAN API AYRINTILARI (bu ortamda ağ erişimi yoktu)
-------------------------------------------------------------
Aşağıdakiler belgelere/önceki bilgiye dayanır, canlı API'de denenmedi; değişirse
modül başındaki sabitlerden düzeltilebilir:
  1. ``summary_stats.h_index`` filtresinin ``>`` operatörüyle yazarlar uç
     noktasında çalıştığı (``H_FILTER_TEMPLATE``). Çalışmazsa kod otomatik olarak
     works_count/cited_by_count budamasına geçer.
  2. ``last_known_institutions.country_code`` filtre adı (eski şemada tekil
     ``last_known_institution.country_code`` idi; ``COUNTRY_FILTER``).
  3. ``api_key`` sorgu parametresinin adı ve hız sınırının hâlâ ~10 istek/sn
     olduğu.
  4. ``select`` içinde ``summary_stats``, ``last_known_institutions`` ve
     ``topics`` alanlarının seçilebildiği (``SELECT_FIELDS``).
  5. ``topics`` listesinin yayın sayısına göre azalan sıralı geldiği (kod yine de
     ``count`` varsa ona göre en büyüğünü seçer).
"""
import os

from common import http_get_json, log

SOURCE_NAME = "OpenAlex"
REQUIRED_ENV = []
OPTIONAL_ENV = ["OPENALEX_API_KEY", "OPENALEX_MAILTO"]

# --- Değiştirilebilir API ayrıntıları -------------------------------------
API_URL = "https://api.openalex.org/authors"
PROFILE_BASE = "https://openalex.org/"
COUNTRY_CODE = "TR"
COUNTRY_FILTER = "last_known_institutions.country_code:" + COUNTRY_CODE
H_FILTER_TEMPLATE = "summary_stats.h_index:>{gt}"
# Geri dönüş (kesin budama) filtreleri:
WORKS_FILTER_TEMPLATE = "works_count:>{gt}"
CITED_FILTER_TEMPLATE = "cited_by_count:>{gt}"
SELECT_FIELDS = [
    "id", "orcid", "display_name", "works_count", "cited_by_count",
    "summary_stats", "last_known_institutions", "topics",
]
PER_PAGE = 200
API_KEY_PARAM = "api_key"
MAILTO_PARAM = "mailto"
MIN_INTERVAL = 0.12  # saniye; ~8 istek/sn (belgelenen sınır 10/sn)
LOG_EVERY_PAGES = 10


def _to_int(v):
    try:
        return int(v) if v is not None else 0
    except (TypeError, ValueError):
        try:
            return int(float(v))
        except (TypeError, ValueError):
            return 0


def _get(d, *keys):
    """Sözlükte ilk dolu anahtarın değerini döner (alternatif alan adları için)."""
    if not isinstance(d, dict):
        return None
    for k in keys:
        v = d.get(k)
        if v is not None:
            return v
    return None


def _short_id(raw):
    raw = (raw or "").strip()
    if not raw:
        return ""
    return raw.rstrip("/").rsplit("/", 1)[-1]


def _institutions(a):
    insts = _get(a, "last_known_institutions", "last_known_institution")
    if isinstance(insts, dict):
        insts = [insts]
    return [i for i in (insts or []) if isinstance(i, dict)]


def _top_topic(a):
    topics = [t for t in (_get(a, "topics") or []) if isinstance(t, dict)]
    if not topics:
        return {}
    if any(t.get("count") is not None for t in topics):
        # max() ilk en büyüğü döndürür: eşitlikte API sırası korunur
        return max(topics, key=lambda t: _to_int(t.get("count")))
    return topics[0]


def _name(obj):
    if isinstance(obj, dict):
        return obj.get("display_name") or ""
    return obj if isinstance(obj, str) else ""


def to_row(a):
    """OpenAlex yazar nesnesini ortak satır biçimine çevirir (None alanlara dayanıklı)."""
    stats = _get(a, "summary_stats") or {}
    insts = _institutions(a)
    tr = [i for i in insts if (i.get("country_code") or "").upper() == COUNTRY_CODE]
    names = []
    for i in tr:
        n = i.get("display_name")
        if n and n not in names:
            names.append(n)
    top = _top_topic(a)
    sid = _short_id(_get(a, "id"))
    return {
        "isim": _get(a, "display_name") or "",
        "h_indeks": _to_int(_get(stats, "h_index", "h-index")),
        "i10_indeks": _to_int(_get(stats, "i10_index", "i10-index")),
        "atif": _to_int(_get(a, "cited_by_count")),
        "yayin": _to_int(_get(a, "works_count")),
        "kurum": "; ".join(names),
        "alan": _name(top.get("field")),
        "alt_alan": _name(top.get("subfield")),
        "orcid": _get(a, "orcid") or "",
        "kaynak_id": sid,
        "profil_url": PROFILE_BASE + sid if sid else "",
    }


def build_filter(min_h, server_h=True):
    parts = [COUNTRY_FILTER]
    if server_h:
        if min_h > 0:
            parts.append(H_FILTER_TEMPLATE.format(gt=min_h - 1))
    else:
        # Kesin budama: h >= min_h  =>  yayın >= min_h ve atıf >= min_h**2
        if min_h > 0:
            parts.append(WORKS_FILTER_TEMPLATE.format(gt=min_h - 1))
            parts.append(CITED_FILTER_TEMPLATE.format(gt=min_h * min_h - 1))
    return ",".join(parts)


def _base_params(min_h, server_h, per_page):
    params = {
        "filter": build_filter(min_h, server_h),
        "per_page": per_page,
        "select": ",".join(SELECT_FIELDS),
    }
    key = os.environ.get("OPENALEX_API_KEY")
    if key:
        params[API_KEY_PARAM] = key
    mailto = os.environ.get("OPENALEX_MAILTO")
    if mailto:
        params[MAILTO_PARAM] = mailto
    return params


def _redact(msg):
    key = os.environ.get("OPENALEX_API_KEY")
    msg = str(msg)
    if key:
        msg = msg.replace(key, "***")
    return msg


def _request(params):
    try:
        return http_get_json(API_URL, params=params, min_interval=MIN_INTERVAL)
    except RuntimeError as e:
        # http_get_json hata mesajına URL'yi (dolayısıyla api_key'i) ekler: maskele.
        raise RuntimeError(_redact(e)) from None


def _iter_pages(min_h, server_h, per_page):
    params = _base_params(min_h, server_h, per_page)
    cursor, page = "*", 0
    while cursor:
        data = _request(dict(params, cursor=cursor)) or {}
        meta = data.get("meta") or {}
        if page == 0:
            log(f"[{SOURCE_NAME}] filtre={params['filter']} toplam={meta.get('count')}")
        results = data.get("results") or []
        page += 1
        yield results
        nxt = meta.get("next_cursor")
        if not results or not nxt or nxt == cursor:
            break
        cursor = nxt


def fetch(min_h=10, limit=None):
    """Türkiye'ye bağlı, h-indeksi >= min_h olan OpenAlex yazarlarını döner."""
    per_page = PER_PAGE if not limit else max(1, min(PER_PAGE, limit))
    rows, seen, processed = [], set(), 0
    below = dupes = unknown_h = 0
    server_h = True
    pages = _iter_pages(min_h, server_h, per_page)
    page_no = 0
    while True:
        try:
            results = next(pages)
        except StopIteration:
            break
        except RuntimeError as e:
            if server_h and page_no == 0 and "HTTP 4" in str(e):
                log(f"[{SOURCE_NAME}] sunucu h-indeks filtresini reddetti ({str(e).splitlines()[0]}); "
                    f"kesin budamaya geçiliyor (yayın>={min_h}, atıf>={min_h * min_h}), "
                    "h-indeks istemcide süzülecek")
                server_h = False
                pages = _iter_pages(min_h, server_h, per_page)
                continue
            raise
        page_no += 1
        stop = False
        for a in results:
            if not isinstance(a, dict):
                continue
            if limit is not None and processed >= limit:
                stop = True
                break
            processed += 1
            r = to_row(a)
            if not r["kaynak_id"]:
                log(f"[{SOURCE_NAME}] kimliksiz kayıt atlandı: {r['isim']!r}")
                continue
            if _get(_get(a, "summary_stats") or {}, "h_index", "h-index") is None:
                unknown_h += 1
            if r["h_indeks"] < min_h:
                below += 1
                continue
            if r["kaynak_id"] in seen:
                dupes += 1
                continue
            seen.add(r["kaynak_id"])
            rows.append(r)
        if page_no % LOG_EVERY_PAGES == 0:
            log(f"[{SOURCE_NAME}] {page_no} sayfa, {processed} yazar işlendi, {len(rows)} uygun")
        if stop or (limit is not None and processed >= limit):
            break
    log(f"[{SOURCE_NAME}] bitti: {processed} yazar işlendi, {len(rows)} yazar h>={min_h} "
        f"(eşik altı {below}, yinelenen {dupes}, h-indeksi boş gelen {unknown_h})")
    return rows
