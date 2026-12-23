# Harita verisini yeniden üretme

Oyunu çalıştırmak için bunlara gerek yok; `data/` klasörü hazır gelir. Bu betikler
o klasörü açık veri kaynaklarından baştan üretir.

```bash
pip install -r tools/requirements.txt
```

Hepsi `bay-pilot` klasöründen çalıştırılır; birkaçı Node.js de ister. İndirilen ham veri `raw/`, ara
çıktılar `out/` ve `bake/`, hazır doku ve modeller `assets/` klasöründedir (hepsi birlikte 20 GB'ı
geçebilir, depoya eklenmez). Sonunda iki sayı alan betikler parça parça çalışır: `0 4` dört parçanın
birincisidir, dördü aynı anda çalıştırılabilir. Aşağıda kısalık için hep `0 1` yazıyor.

## Sıra

```bash
# 1. kaynaklar
for w in building building_part segment water infrastructure land_use; do python tools/get_overture.py $w; done
python tools/get_land.py && python tools/get_roads.py && python tools/get_far_water.py && python tools/get_dem.py
python tools/ocean_mask.py

# 2. hava fotoğrafı
python tools/fetch_img.py 0 1
python tools/fetch_half.py 0 1     # alçaktan uçulan yerler, 0,5 m
python tools/fetch_more.py 0 1     # tepeler 1 m, şehrin güneyi 0,5 m
python tools/fetch_fields.py 0 1   # havaalanları
python tools/fetch_port.py 0 1     # Oakland limanı
for z in -24576 8192; do for x in -24576 8192; do python tools/fetch_far.py 16 $x $z; done; done
for z in -131072 0; do for x in -131072 0; do python tools/fetch_far.py 64 $x $z; done; done
python tools/encode_img.py 0 1 && python tools/enc_more.py 0 1

# 3. arazi: ana ızgaralar, sonra lazer ölçümünden ince kabartma
for g in hi core far; do python tools/build_dem.py $g; done
for g in hi core; do python tools/fetch_relief.py $g 0 1; done
python tools/build_relief.py prep && for g in hi core; do python tools/build_relief.py $g 0 1; done

# 4. yollar, havaalanları, binalar, ağaçlar
python tools/pack_roads.py && python tools/pack_airports.py
python tools/build_buildings.py
python tools/pack_streets.py gap 0 1 && python tools/pack_streets.py pack
python tools/build_trees.py 0 1 && python tools/pack_trees.py 0 1

# 5. data/ klasörüne yerleştirme, harita çizimi, kapılardaki körükler
#    (cepheler ve ağaç resimleri de burada pakete girer; önce aşağıdaki bölüm)
python tools/build_index.py && python tools/make_chart.py
node tools/gate_walls.mjs .

# 6. zeminin türü (asfalt, çim, kum, yabani)
mkdir -p out/land && python tools/build_land.py out/land/land.png
cp out/land/land.webp out/land/land_s.webp data/gnd/

# 7. liman, rıhtım, direk, tekne ve yükseltilmiş yollar (yukarıdakiler yerinde olmalı)
node tools/dump_seg.mjs . raw/seg.f32
python tools/find_containers.py find 0 1 && python tools/find_containers.py stack
python tools/find_boats.py 0 1
python tools/build_site.py out/site.png . && cp out/site.png data/site.png
python tools/build_decks.py . out/decks.png && cp out/decks.png data/raised.png
node tools/sitetest.mjs data/site.png && node tools/raisedtest.mjs data/raised.png
```

## Cepheler, ağaçlar, zemin dokuları

Ev cepheleri, ağaçlar, çalılar ve kayalar Blender'ın Python paketiyle (`pip install bpy`, ayrı bir
ortamda) modellenip fotoğrafı çekilir; sonra tek resimde toplanır. Gereken hazır parçalar CC0'dır:
Poly Haven'dan gelenler `assets/ph/<ad>/`, ambientCG'den gelenler `assets/acg/<ad>/` klasörüne konur.
Adları betiklerin içindedir.

```bash
python tools/bake/scrub.py bake/scrub 512 14 10 3
python tools/bake/facade.py bake/fac 512 28 2 siding stucco shingle boards plaster victorian edwardian \
  marina midcent ground aptbay aptbrick aptmodern shops office school metal docks windows doors
for k in broad fir cypress euca street oak palm pine; do python tools/bake/trees.py $k 256 32 2 bake/tree; done
for c in 0 1 2 3 4 5 6 7; do python tools/bake/bush.py $c 256 24 2 bake/bush256; done

python tools/build_ground.py assets bake/scrub out/ground.webp && cp out/ground.webp data/gnd/
python tools/build_facades.py assets bake/fac out/fac
python tools/build_trees_atlas.py bake/tree out/tree
python tools/build_bush_atlas.py bake/bush256 out/bush
```

## Ne nereden gelir

| Betik | Kaynak | Çıktı |
| --- | --- | --- |
| `fetch_img`, `fetch_half`, `fetch_more`, `fetch_fields`, `fetch_far`, `encode_img`, `enc_more` | NAIP (Microsoft Planetary Computer) | `data/img` |
| `get_dem`, `build_dem` | USGS 3DEP | `data/dem` |
| `fetch_relief`, `build_relief` | USGS 3DEP, 1 m lazer taraması | `data/near` |
| `get_overture`, `build_buildings` | Overture Maps | `data/bld` |
| `get_roads`, `pack_roads` | Overture Maps | `data/roads.png`, `data/bridges.json` |
| `pack_streets` | Overture Maps; genişlikler evlerin arasına sığdırılır | `data/near` |
| `dump_seg`, `heights`, `build_decks` | sokak haritası ve arazi | `data/raised.png` |
| `pack_airports`, `gate_walls` | Overture Maps | `data/airports.json` |
| `get_land`, `build_land` | Overture Maps ve hava fotoğrafı | `data/gnd/land*.webp` |
| `fetch_port`, `find_containers`, `find_boats`, `build_site` | hava fotoğrafı ve Overture Maps | `data/site.png` |
| `build_trees`, `pack_trees` | Meta / WRI kanopi yüksekliği | `data/near` |
| `bake/*`, `build_facades`, `build_ground`, `build_trees_atlas`, `build_bush_atlas` | Poly Haven, ambientCG (CC0) ve bu betiklerde kurulan modeller | `data/art`, `data/gnd/ground.webp` |
| `make_chart` | yukarıdakilerin hepsi | `data/chart.webp` |

## Dosyaların biçimi

PNG dosyaları resim değildir; sıkıştırılmış sayı taşırlar. Açan kod `js/core/pack.js`, çözen kod
`js/workers/jobs.js` ve oradan çağrılan `*data.js` dosyalarıdır.

Yayınlanan sayfa en çok 512 dosya taşıyabildiği için `build_index.py` birlikte gereken küçük dosyaları
tek dosyada toplar: 0,5 m'lik fotoğraflar dörder, 1 m'likler ikişer; ince kabartma, sokaklar ve ağaçlar
8192 m'lik kare başına bir dosya (`data/near`); cepheler ve bitki resimleri `data/art`. Paketler geçerli
WebP resimleridir: açınca içindekilerin küçük bir görünümü çıkar, asıl dosyalar arkadaki ek bölümlerdedir.
Neyin hangi dosyanın kaçıncı baytında olduğu `data/index.json` içinde yazar; okuyan kod `js/core/net.js`
içindeki `Files` sınıfıdır.
