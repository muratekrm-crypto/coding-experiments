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
    hesap ayarlarından (API bölümü, ör. https://openalex.org/settings/api)
    alınır; ``api_key`` sorgu parametresi olarak gönderilir ve günlük kotayı
    artırır. OpenAlex 2025-2026'da anahtar/kredi tabanlı günlük kotaya geçtiğini
    duyurdu; anahtarsız kota çok düşük olabileceğinden TAM çalıştırma için
    anahtar ÖNERİLİR (tüm liste ~``meta.count``/200 liste isteği tutar). Kota
    biterse HTTP 429 alınır, tekrar denemeler tükenince çalıştırma hata ile
    durur (sessizce eksik liste üretilmez). Anahtar asla loglanmaz (hata
    mesajlarında ham ve URL-kodlanmış hâli maskelenir).
  * OPENALEX_MAILTO  : iletişim e-postası; ``mailto`` parametresiyle "polite
    pool"a (daha kararlı yanıt süreleri) girilir.

Yöntem
------
* h-indeks filtresi sunucuda uygulanır: ``summary_stats.h_index:>{min_h-1}``.
* Cursor sayfalama (``cursor=*``, ``meta.next_cursor``), ``per_page=200``,
  ``select=`` ile yalnızca gereken alanlar.
* Sunucu h-indeks filtresini reddederse (ilk sayfada 429 dışı HTTP 4xx;
  OpenAlex geçersiz parametrelere 400/403 döner) KESİN
  matematiksel budamaya geri dönülür: h >= min_h için en az min_h yayın ve en az
  min_h**2 atıf gerekir, bu yüzden ``works_count:>{min_h-1}`` ve
  ``cited_by_count:>{min_h**2-1}`` ile sorgulanır, h-indeks istemcide süzülür.
  Bu geri dönüş hiçbir gerçek h >= min_h yazarı düşürmez ve loglanır.
* Hız sınırı: OpenAlex belgelerine göre saniyede en fazla ~10 istek; istekler
  arasında ``MIN_INTERVAL`` (0.12 s) beklenir. Hız/kota sınırı (429) h-filtresi
  reddi sayılmaz; doğrudan hata olarak yükseltilir.
* Tamlık denetimleri (hepsi loglanır, "UYARI"): alınan kayıt sayısı ilk
  sayfadaki ``meta.count``'tan azsa (sayfalama erken bittiyse), sunucu aynı
  cursor'ı tekrar döndürürse, h-indeksi yanıtta yoksa (yazar listeye alınamaz)
  veya sunucu filtresine rağmen h < min_h gelirse. ``results`` listesi içermeyen
  yanıtlar sessizce boş liste sayılmaz, RuntimeError fırlatılır.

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
  3. ``api_key`` sorgu parametresinin adı, hız sınırının hâlâ ~10 istek/sn
     olduğu, anahtarsız günlük kotanın tam liste (~birkaç yüz liste isteği) için
     yetip yetmediği ve kota aşımında dönen HTTP kodu (429 varsayıldı; 401/403
     dönerse ilk sayfada bir kez geri dönüş sorgusu denenir, o da başarısız
     olunca hata yükseltilir). ``mailto`` "polite pool"unun anahtar sistemine
     geçişte hâlâ anlamlı olup olmadığı.
  4. ``select`` içinde ``summary_stats``, ``last_known_institutions`` ve
     ``topics`` alanlarının seçilebildiği (``SELECT_FIELDS``).
  5. ``topics`` listesinin yayın sayısına göre azalan sıralı geldiği (kod yine de
     ``count`` varsa ona göre en büyüğünü seçer).
  6. Yanıt biçimi: ``results``, ``meta.count``, ``meta.next_cursor`` (son sayfada
     null) ve ``per_page`` parametresinin (belgelerde ``per-page`` da geçer)
     kabul edildiği; cursor sayfalamada 10.000 kayıt sınırı olmadığı.
"""
import os
import re
import urllib.parse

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


def _str(v):
    """Skaler değeri metne çevirir; None/sözlük/liste için "" döner (çökmez)."""
    if v is None or isinstance(v, (dict, list, tuple, set)):
        return ""
    return v if isinstance(v, str) else str(v)


def _short_id(raw):
    raw = _str(raw).strip()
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
        return _str(obj.get("display_name"))
    return obj if isinstance(obj, str) else ""


def to_row(a):
    """OpenAlex yazar nesnesini ortak satır biçimine çevirir (None alanlara dayanıklı)."""
    stats = _get(a, "summary_stats") or {}
    insts = _institutions(a)
    tr = [i for i in insts if _str(i.get("country_code")).strip().upper() == COUNTRY_CODE]
    names = []
    for i in tr:
        n = _str(i.get("display_name")).strip()
        if n and n not in names:
            names.append(n)
    top = _top_topic(a)
    sid = _short_id(_get(a, "id"))
    return {
        "isim": _str(_get(a, "display_name")),
        "h_indeks": _to_int(_get(stats, "h_index", "h-index")),
        "i10_indeks": _to_int(_get(stats, "i10_index", "i10-index")),
        "atif": _to_int(_get(a, "cited_by_count")),
        "yayin": _to_int(_get(a, "works_count")),
        "kurum": "; ".join(names),
        "alan": _name(top.get("field")),
        "alt_alan": _name(top.get("subfield")),
        "orcid": _str(_get(a, "orcid")),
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
    """Anahtarı hem ham hâliyle hem URL-kodlanmış biçimleriyle (urlencode ``+``,
    ``/``, ``=`` gibi karakterleri ``%2B`` vb. yapar) maskeler."""
    key = os.environ.get("OPENALEX_API_KEY")
    msg = str(msg)
    if key:
        variants = {key, urllib.parse.quote_plus(key), urllib.parse.quote(key, safe=""),
                    urllib.parse.quote(key)}
        for v in sorted(variants, key=len, reverse=True):
            msg = msg.replace(v, "***")
    return msg


# http_get_json 429 dışındaki 4xx'leri "HTTP 4xx <url>" ile başlayan mesajla fırlatır;
# 429/5xx tekrar denemeleri tükenince mesaj "İstek N denemede başarısız" ile başlar.
_CLIENT_ERROR_RE = re.compile(r"HTTP (4\d\d)\b")


def _is_filter_rejection(err):
    """İlk sayfadaki hata h-filtresi reddi olabilir mi? (429 = hız/kota sınırı DEĞİL.)"""
    m = _CLIENT_ERROR_RE.match(str(err))
    return bool(m) and m.group(1) != "429"


def _request(params):
    try:
        return http_get_json(API_URL, params=params, min_interval=MIN_INTERVAL)
    except RuntimeError as e:
        # http_get_json hata mesajına URL'yi (dolayısıyla api_key'i) ekler: maskele.
        raise RuntimeError(_redact(e)) from None


def _iter_pages(min_h, server_h, per_page):
    """(results, meta) çiftleri üretir. Yanıt biçimi beklenmedikse sessizce boş liste
    dönmek yerine RuntimeError fırlatır (aksi hâlde liste fark edilmeden eksik kalırdı)."""
    params = _base_params(min_h, server_h, per_page)
    cursor, page = "*", 0
    while cursor:
        data = _request(dict(params, cursor=cursor))
        ok = isinstance(data, dict) and "results" in data and \
            (data["results"] is None or isinstance(data["results"], list))
        if not ok:
            shape = sorted(map(str, data))[:10] if isinstance(data, dict) else type(data).__name__
            raise RuntimeError(f"[{SOURCE_NAME}] beklenmeyen yanıt biçimi (sayfa {page + 1}, "
                               f"'results' listesi yok): {shape}")
        results = data["results"] or []
        meta = data.get("meta") if isinstance(data.get("meta"), dict) else {}
        if page == 0:
            log(f"[{SOURCE_NAME}] filtre={params['filter']} toplam={meta.get('count')}")
        page += 1
        yield results, meta
        nxt = meta.get("next_cursor")
        if nxt and nxt == cursor:
            log(f"[{SOURCE_NAME}] UYARI: sunucu aynı cursor'ı tekrar döndürdü (sayfa {page}); "
                "sonsuz döngüyü önlemek için durduruldu, liste EKSİK olabilir")
            break
        if not results or not nxt:
            break
        cursor = nxt


def fetch(min_h=10, limit=None):
    """Türkiye'ye bağlı, h-indeksi >= min_h olan OpenAlex yazarlarını döner."""
    per_page = PER_PAGE if not limit else max(1, min(PER_PAGE, limit))
    rows, seen, processed = [], set(), 0
    below = dupes = unknown_h = unknown_dropped = 0
    server_h = True
    pages = _iter_pages(min_h, server_h, per_page)
    page_no = 0
    expected = received = None
    while True:
        try:
            results, meta = next(pages)
        except StopIteration:
            break
        except RuntimeError as e:
            if server_h and page_no == 0 and _is_filter_rejection(e):
                log(f"[{SOURCE_NAME}] sunucu h-indeks filtresini reddetti ({str(e).splitlines()[0]}); "
                    f"kesin budamaya geçiliyor (yayın>={min_h}, atıf>={min_h * min_h}), "
                    "h-indeks istemcide süzülecek")
                server_h = False
                pages = _iter_pages(min_h, server_h, per_page)
                continue
            raise
        if page_no == 0:
            expected = meta.get("count")
            received = 0
        page_no += 1
        received += len(results)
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
            h_missing = _get(_get(a, "summary_stats") or {}, "h_index", "h-index") is None
            unknown_h += h_missing
            if r["h_indeks"] < min_h:
                if h_missing:
                    unknown_dropped += 1
                else:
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
    limited = limit is not None and processed >= limit
    exp = _to_int(expected) if expected is not None else None
    if not limited and exp is not None and received is not None and received < exp:
        log(f"[{SOURCE_NAME}] UYARI: sunucu {exp} kayıt bildirdi ama yalnızca {received} kayıt "
            "alındı; sayfalama erken bitmiş olabilir, liste EKSİK olabilir")
    if unknown_dropped:
        log(f"[{SOURCE_NAME}] UYARI: {unknown_dropped} yazarın h-indeksi yanıtta yok/okunamadı "
            "(summary_stats.h_index); bu yazarlar listeye ALINMADI. Alan adı değişmiş olabilir.")
    if server_h and below:
        log(f"[{SOURCE_NAME}] UYARI: sunucu h>={min_h} filtresine rağmen {below} yazar "
            f"h<{min_h} değeriyle döndü (veri tutarsızlığı); bunlar elendi")
    return rows
