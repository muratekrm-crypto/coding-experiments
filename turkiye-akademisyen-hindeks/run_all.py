#!/usr/bin/env python3
"""Türkiye'deki h-indeksi >= 10 olan akademisyenleri her veri kaynağından ayrı ayrı çeker
ve her kaynak için h-indekse göre (büyükten küçüğe) sıralı ayrı bir liste üretir.

Çıktılar (varsayılan: ./cikti/):
    openalex.csv, google_scholar.csv, scopus.csv, wos.csv
    tr_akademisyenler_hindeks.xlsx  (openpyxl kuruluysa; her kaynak ayrı sayfa)

Kullanım:
    python3 run_all.py                         # anahtarı tanımlı tüm kaynaklar
    python3 run_all.py --sources openalex      # yalnızca belirli kaynak(lar)
    python3 run_all.py --min-h 10 --limit 20   # deneme çalıştırması (aday sayısını sınırlar)
    python3 run_all.py --list                  # kaynakları ve gereken anahtarları göster

Gerekli ortam değişkenleri kaynak bazındadır (bkz. --list). Anahtarı eksik olan kaynak
atlanır ve bu açıkça raporlanır; diğer kaynaklar çalışmaya devam eder.
"""
import argparse
import importlib
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from common import MIN_H_DEFAULT, filter_and_rank, log, write_csv  # noqa: E402

SOURCES = ["openalex", "google_scholar", "scopus", "wos"]


def load(name):
    """Kaynak modülünü yükler; modül henüz yoksa None döner."""
    try:
        return importlib.import_module(f"sources.{name}")
    except ModuleNotFoundError as e:
        if e.name != f"sources.{name}":
            raise
        return None


def missing_env(mod):
    return [v for v in getattr(mod, "REQUIRED_ENV", []) if not os.environ.get(v)]


def write_xlsx(results, path):
    try:
        from openpyxl import Workbook
    except ImportError:
        log("openpyxl kurulu değil; Excel dosyası atlandı (CSV'ler yazıldı). Kurmak için: pip install openpyxl")
        return
    from common import BASE_COLUMNS
    wb = Workbook()
    wb.remove(wb.active)
    for name, rows in results.items():
        ws = wb.create_sheet(title=name[:31])
        extra = [k for r in rows for k in r if k not in BASE_COLUMNS]
        cols = BASE_COLUMNS + list(dict.fromkeys(extra))
        ws.append(cols)
        for r in rows:
            ws.append([r.get(c, "") for c in cols])
        ws.freeze_panes = "A2"
    wb.save(path)
    log(f"Excel -> {path}")


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--sources", nargs="+", choices=SOURCES, default=SOURCES)
    p.add_argument("--min-h", type=int, default=MIN_H_DEFAULT, help="Minimum h-indeks (varsayılan 10)")
    p.add_argument("--limit", type=int, default=None, help="Kaynak başına işlenecek aday sayısı (deneme için)")
    p.add_argument("--out-dir", default="cikti")
    p.add_argument("--list", action="store_true", help="Kaynakları ve gereken ortam değişkenlerini listele")
    a = p.parse_args()

    if a.list:
        for name in SOURCES:
            mod = load(name)
            if mod is None:
                print(f"{name:15} [henüz uygulanmadı]")
                continue
            req = getattr(mod, "REQUIRED_ENV", [])
            opt = getattr(mod, "OPTIONAL_ENV", [])
            durum = "hazır" if not missing_env(mod) else "eksik: " + ", ".join(missing_env(mod))
            print(f"{name:15} {getattr(mod, 'SOURCE_NAME', name):35} gerekli={req or '-'} "
                  f"isteğe bağlı={opt or '-'}  [{durum}]")
        return 0

    os.makedirs(a.out_dir, exist_ok=True)
    results, summary = {}, []
    for name in a.sources:
        mod = load(name)
        if mod is None:
            summary.append((name, "ATLANDI", "kaynak modülü henüz uygulanmadı"))
            continue
        miss = missing_env(mod)
        if miss:
            summary.append((name, "ATLANDI", f"eksik ortam değişkeni: {', '.join(miss)}"))
            continue
        log(f"=== {getattr(mod, 'SOURCE_NAME', name)} ===")
        try:
            rows = filter_and_rank(mod.fetch(min_h=a.min_h, limit=a.limit), a.min_h)
        except Exception as e:  # bir kaynağın hatası diğerlerini durdurmasın
            summary.append((name, "HATA", str(e).splitlines()[0][:200]))
            log(f"{name} başarısız: {e}")
            continue
        write_csv(rows, os.path.join(a.out_dir, f"{name}.csv"))
        results[name] = rows
        top = f"; 1. {rows[0]['isim']} (h={rows[0]['h_indeks']})" if rows else ""
        summary.append((name, "TAMAM", f"{len(rows)} akademisyen (h>={a.min_h}){top}"))

    if results:
        write_xlsx(results, os.path.join(a.out_dir, "tr_akademisyenler_hindeks.xlsx"))
    print("\nÖzet:")
    for name, st, msg in summary:
        print(f"  {name:15} {st:8} {msg}")
    return 0 if results else 1


if __name__ == "__main__":
    sys.exit(main())
