"""Tüm kaynak çekicilerinin paylaştığı yardımcılar: HTTP, filtreleme, sıralama, CSV."""
import csv
import json
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

MIN_H_DEFAULT = 10

# Her kaynağın satırında bulunması gereken ortak sütunlar (sırayla).
# Kaynaklar ek sütunlar (ör. i10_indeks) ekleyebilir; bunlar sona yazılır.
BASE_COLUMNS = ["sira", "isim", "h_indeks", "atif", "yayin", "kurum", "alan",
                "kaynak_id", "profil_url"]


def log(msg):
    print(msg, file=sys.stderr, flush=True)


def http_get_json(url, params=None, headers=None, retries=6, timeout=60, min_interval=0.0):
    """GET isteği atar, JSON döner. 429/5xx/ağ hatalarında üstel geri çekilmeyle tekrar dener.
    4xx (429 hariç) hatalarında yanıt gövdesiyle birlikte RuntimeError fırlatır."""
    if params:
        url = url + ("&" if "?" in url else "?") + urllib.parse.urlencode(params)
    req = urllib.request.Request(url, headers={"Accept": "application/json", **(headers or {})})
    last = None
    for attempt in range(retries):
        try:
            with urllib.request.urlopen(req, timeout=timeout) as r:
                data = json.load(r)
            if min_interval:
                time.sleep(min_interval)
            return data
        except urllib.error.HTTPError as e:
            body = e.read().decode("utf-8", "replace")[:500]
            if e.code != 429 and e.code < 500:
                raise RuntimeError(f"HTTP {e.code} {url}\n{body}") from e
            last = f"HTTP {e.code}: {body}"
            retry_after = e.headers.get("Retry-After") if e.headers else None
            wait = float(retry_after) if retry_after and retry_after.isdigit() else 2 ** attempt
        except (urllib.error.URLError, TimeoutError, ConnectionError) as e:
            last, wait = str(e), 2 ** attempt
        log(f"  hata ({last}); {wait:.0f}s sonra tekrar ({attempt + 1}/{retries})")
        time.sleep(wait)
    raise RuntimeError(f"İstek {retries} denemede başarısız: {url}\n{last}")


def filter_and_rank(rows, min_h=MIN_H_DEFAULT):
    """h_indeks >= min_h olanları tutar, aynı kaynak_id'leri tekilleştirir,
    h-indeks (azalan), sonra atıf (azalan), sonra isme göre sıralar ve 'sira' ekler."""
    seen, kept = set(), []
    for r in rows:
        h = r.get("h_indeks")
        if h is None or h < min_h:
            continue
        key = r.get("kaynak_id") or (r.get("isim"), r.get("kurum"))
        if key in seen:
            continue
        seen.add(key)
        kept.append(r)
    kept.sort(key=lambda r: (-(r.get("h_indeks") or 0), -(r.get("atif") or 0), r.get("isim") or ""))
    for i, r in enumerate(kept, 1):
        r["sira"] = i
    return kept


def write_csv(rows, path):
    extra = []
    for r in rows:
        for k in r:
            if k not in BASE_COLUMNS and k not in extra:
                extra.append(k)
    cols = BASE_COLUMNS + extra
    with open(path, "w", newline="", encoding="utf-8-sig") as f:  # BOM: Excel Türkçe karakterleri doğru açar
        w = csv.DictWriter(f, fieldnames=cols, extrasaction="ignore")
        w.writeheader()
        for r in rows:
            w.writerow({c: r.get(c, "") for c in cols})
    log(f"{len(rows)} kayıt -> {path}")
