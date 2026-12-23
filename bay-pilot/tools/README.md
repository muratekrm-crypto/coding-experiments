# Harita verisini yeniden üretme

Oyunu çalıştırmak için bunlara gerek yok; `data/` klasörü hazır gelir. Bu betikler
o klasörü açık veri kaynaklarından baştan üretir.

```bash
pip install -r tools/requirements.txt
```

Hepsi `bay-pilot` klasöründen çalıştırılır. İndirilen ham veri `raw/`, ara çıktılar
`out/` klasörüne yazılır (yaklaşık 6 GB, depoya eklenmez).

```bash
# 1. kaynaklar
for w in building building_part segment water infrastructure land_use; do python tools/get_overture.py $w; done
python tools/get_roads.py && python tools/get_far_water.py && python tools/get_dem.py
python tools/ocean_mask.py

# 2. hava fotoğrafı (sayılar: kaçıncı parça, toplam parça; aynı anda birkaç tane çalıştırılabilir)
python tools/fetch_img.py 0 1
python tools/fetch_half.py 0 1   # alçaktan uçulan yerler, 0,5 m
for z in -24576 8192; do for x in -24576 8192; do python tools/fetch_far.py 16 $x $z; done; done
for z in -131072 0; do for x in -131072 0; do python tools/fetch_far.py 64 $x $z; done; done
python tools/encode_img.py 0 1

# 3. arazi, yollar, binalar, ağaçlar
for g in hi core far; do python tools/build_dem.py $g; done
python tools/pack_roads.py && python tools/pack_airports.py
python tools/build_buildings.py
python tools/build_trees.py 0 1 && python tools/pack_trees.py 0 1

# 4. data/ klasörüne yerleştirme ve harita çizimi
python tools/build_index.py && python tools/make_chart.py
```

| Betik | Kaynak | Çıktı |
| --- | --- | --- |
| `fetch_img`, `fetch_half`, `fetch_far`, `encode_img` | NAIP (Microsoft Planetary Computer) | `data/img` |
| `get_dem`, `build_dem` | USGS 3DEP | `data/dem` |
| `get_overture`, `build_buildings` | Overture Maps | `data/bld` |
| `get_roads`, `pack_roads` | Overture Maps | `data/roads.png`, `data/bridges.json` |
| `pack_airports` | Overture Maps | `data/airports.json` |
| `build_trees`, `pack_trees` | Meta / WRI kanopi yüksekliği | `data/tree` |
| `make_chart` | yukarıdakilerin hepsi | `data/chart.webp` |

`dem`, `bld`, `tree` ve `roads.png` içindeki PNG dosyaları resim değildir; sıkıştırılmış
sayı taşırlar. Çözen kod `js/core/pack.js` ve `js/workers/data.worker.js` içindedir.
