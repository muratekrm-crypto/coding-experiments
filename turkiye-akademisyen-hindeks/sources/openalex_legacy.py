#!/usr/bin/env python3
"""Türkiye'deki kurumlara bağlı tüm akademisyenleri OpenAlex'ten çeker ve
güncel h-indekse göre büyükten küçüğe sıralar.

Kaynak: OpenAlex (https://openalex.org) — açık, ücretsiz bibliyometrik veritabanı.
Filtre: last_known_institutions.country_code:TR (yazarın bilinen en son kurumu Türkiye'de).

Kullanım:
    python3 fetch_tr_academics.py                    # tüm yazarlar
    python3 fetch_tr_academics.py --min-works 5      # en az 5 yayını olanlar
    python3 fetch_tr_academics.py --out sonuc.csv

İsteğe bağlı ortam değişkenleri:
    OPENALEX_API_KEY  OpenAlex API anahtarı (varsa)
    OPENALEX_MAILTO   "polite pool" için iletişim e-postası
"""
import argparse
import csv
import json
import os
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

API = "https://api.openalex.org/authors"
FIELDS = ",".join([
    "id", "orcid", "display_name", "works_count", "cited_by_count",
    "summary_stats", "last_known_institutions", "topics",
])


def build_url(cursor, min_works):
    flt = "last_known_institutions.country_code:TR"
    if min_works > 1:
        flt += f",works_count:>{min_works - 1}"
    params = {"filter": flt, "per_page": 200, "cursor": cursor, "select": FIELDS}
    if os.environ.get("OPENALEX_API_KEY"):
        params["api_key"] = os.environ["OPENALEX_API_KEY"]
    if os.environ.get("OPENALEX_MAILTO"):
        params["mailto"] = os.environ["OPENALEX_MAILTO"]
    return API + "?" + urllib.parse.urlencode(params)


def get_json(url, retries=6):
    for attempt in range(retries):
        try:
            with urllib.request.urlopen(url, timeout=60) as r:
                return json.load(r)
        except (urllib.error.URLError, TimeoutError) as e:
            code = getattr(e, "code", None)
            if code and code < 500 and code != 429:
                raise
            wait = 2 ** attempt
            print(f"  hata ({e}); {wait}s sonra tekrar...", file=sys.stderr)
            time.sleep(wait)
    raise RuntimeError(f"İstek başarısız: {url}")


def to_row(a):
    stats = a.get("summary_stats") or {}
    insts = a.get("last_known_institutions") or []
    tr_insts = [i for i in insts if i.get("country_code") == "TR"] or insts
    topics = a.get("topics") or []
    top = topics[0] if topics else {}
    return {
        "isim": a.get("display_name") or "",
        "h_indeks": stats.get("h_index") or 0,
        "i10_indeks": stats.get("i10_index") or 0,
        "atif": a.get("cited_by_count") or 0,
        "yayin": a.get("works_count") or 0,
        "kurum": "; ".join(i.get("display_name") or "" for i in tr_insts),
        "alan": (top.get("field") or {}).get("display_name", ""),
        "alt_alan": (top.get("subfield") or {}).get("display_name", ""),
        "orcid": a.get("orcid") or "",
        "openalex_id": a.get("id") or "",
    }


def fetch_all(min_works):
    cursor, rows, page = "*", [], 0
    while cursor:
        data = get_json(build_url(cursor, min_works))
        if page == 0:
            print(f"Toplam kayıt: {data['meta']['count']}", file=sys.stderr)
        rows.extend(to_row(a) for a in data.get("results", []))
        cursor = data["meta"].get("next_cursor")
        page += 1
        if page % 25 == 0:
            print(f"  {len(rows)} yazar çekildi...", file=sys.stderr)
        time.sleep(0.12)  # ~8 istek/sn, OpenAlex limiti 10/sn
    return rows


def rank(rows):
    rows.sort(key=lambda r: (-r["h_indeks"], -r["atif"], r["isim"]))
    for i, r in enumerate(rows, 1):
        r["sira"] = i
    return rows


def write_csv(rows, path):
    cols = ["sira", "isim", "h_indeks", "i10_indeks", "atif", "yayin",
            "kurum", "alan", "alt_alan", "orcid", "openalex_id"]
    with open(path, "w", newline="", encoding="utf-8-sig") as f:
        w = csv.DictWriter(f, fieldnames=cols)
        w.writeheader()
        w.writerows(rows)


def main():
    p = argparse.ArgumentParser(description=__doc__,
                                formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--min-works", type=int, default=1,
                   help="En az bu kadar yayını olan yazarlar (varsayılan 1)")
    p.add_argument("--out", default="tr_akademisyenler_hindeks.csv")
    a = p.parse_args()
    rows = rank(fetch_all(a.min_works))
    write_csv(rows, a.out)
    print(f"{len(rows)} akademisyen h-indekse göre sıralanıp {a.out} dosyasına yazıldı.",
          file=sys.stderr)


if __name__ == "__main__":
    main()
