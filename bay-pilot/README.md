# Körfez Pilotu

San Francisco Körfezi üzerinde geçen, tarayıcıda çalışan gerçekçi bir uçuş oyunu.
Arazi, hava fotoğrafı, binalar, sokaklar, ağaçlar, liman ve havaalanları gerçek veriden
gelir; uçağın davranışı Cessna 172S el kitabındaki değerlerle karşılaştırılarak ayarlanmıştır.

## Çalıştırma

Derleme adımı yok. Klasörü herhangi bir basit web sunucusuyla açmak yeterli:

```bash
cd bay-pilot && python3 -m http.server 8000
```

Sonra tarayıcıda `http://localhost:8000` adresini aç. `index.html` dosyasına çift
tıklamak çalışmaz, çünkü tarayıcılar modülleri ve verileri diskten okutmaz.
WebGL 2 destekleyen güncel bir tarayıcı gerekir (Chrome, Edge, Firefox, Safari).

## Oyunda neler var

**Serbest uçuş.** Dokuz başlangıç noktası (SFO, Oakland, Half Moon Bay ve San Carlos
pistleri; havada Golden Gate, şehir merkezi, Alcatraz ve Tamalpais), günün her saati
ve altı hava: açık, bulutlu, sis, yağmur, kuvvetli rüzgâr, alçak bulut.

**Görevler**

| Görev | Ne yapılır |
| --- | --- |
| İlk uçuş | Kalkışı, dönüşü ve düz uçuşu adım adım anlatır |
| Şehir turu | Dokuz ünlü yer, kısa hikâyeleriyle |
| Körfez hava yarışı | İki köprünün altından geçen 13 kapı, süreye karşı |
| SFO'ya iniş | Sakin havada 28R pistine son yaklaşma |
| Okyanustan yan rüzgâr | Half Moon Bay'e 14 knot yan rüzgârla iniş |
| Gece inişi | Oakland 30 pistine, ışıkları izleyerek |
| Bulutun içinden | 400 ft tabanlı bulutta aletle yaklaşma |
| Motor sustu | 3.000 ft'te duran motorla Oakland'a süzülme |

**Kolay** ayarda uçak dengesini kendi korur: levye bırakılınca yolunu tutar, yavaşlayınca
burnunu indirir, pist üstünde burnunu hafifçe kaldırıp inişi yumuşatır. **Gerçekçi** ayarda
stall, yan rüzgâr, dümen ve hız tamamen oyuncuya kalır.

## Kumandalar

| | Klavye | Oyun kolu |
| --- | --- | --- |
| Burnu indir / kaldır | W / S ya da ↑ / ↓ | Sol çubuk |
| Sola / sağa yat | A / D ya da ← / → | Sol çubuk |
| Dümen | Q / E | LB / RB |
| Gaz aç / kıs | R / F | RT / LT |
| Flap indir / kaldır | X / Z | B / X |
| Fren | Boşluk | A |
| Görünüm | C, 1–4 | Y |
| Harita, göstergeler, etiketler | M, H, T | |
| Işık, otopilot | L, O | |
| Yeniden başla, duraklat | N, P ya da Esc | Start |

Telefonda ve tablette ekrandaki çubuk, gaz kolu ve fren kullanılır. Etrafa bakmak
için boş bir yere basıp sürükle.

## Klasörler

```
index.html, css/     sayfa ve arayüz
js/engine.js         görüntü motorunun ana döngüsü
js/render/           atmosfer, bulut, gölge, köşe gölgesi, ışık ve renk işleme
js/world/            dünya: arazi, deniz ve üstünde duran her şey (aşağıda)
js/aircraft/         uçağın modeli, kokpit ve göstergeler
js/sim/flight.js     uçuş fiziği
js/game/             menü, görevler, ekran göstergeleri, kumanda, ses, kamera
data/                hazır harita verisi (213 MB, uçarken yalnız gereken parçalar yüklenir)
tools/               bu veriyi kaynaklardan yeniden üreten betikler
tests/               uçuş fiziği ve görüntü kalitesi ayarı testleri
dev.html             motoru menüsüz açan deneme sayfası (?x=&y=&z=&yaw=&hour=)
```

`js/world/` içinde:

| Dosyalar | Ne yapar |
| --- | --- |
| `clipmap`, `terrain`, `ground`, `land` | Arazi, hava fotoğrafı, yakından zemin dokuları, zeminin türü |
| `city`, `citydata`, `facades`, `plan` | Uzaktaki binalar, cepheler, hangi binanın nasıl göründüğü |
| `houses`, `housework`, `blocks` | Yakındaki evler: çatı, saçak, cumba, kapı, pencere, merdiven |
| `streets`, `streetdata`, `parked`, `traffic`, `carmodel` | Sokaklar, kaldırım, çizgiler, duran ve giden arabalar |
| `raised`, `raiseddata`, `bridges` | Yükseltilmiş otoyollar, kavşaklar, büyük köprüler |
| `trees`, `treeatlas`, `treedata`, `scrub` | Ağaçlar, çalılar, kayalar |
| `site`, `sitedata`, `sitemodels` | Liman, gemiler, rıhtımlar, marinalar, direkler, teller, tanklar |
| `airport`, `runway`, `airside` | Pistler, taksi yolları, tabelalar, ışıklar, körükler, park etmiş uçaklar |
| `landmarks` | Elle modellenen ünlü yapılar |

Dünya düz bir metre ızgarasıdır: x doğu, y yukarı, z güney. Başlangıç noktası
37,78 K, 122,42 B.

## Uçuş testi

```bash
node tests/flight.test.mjs
```

| | Oyunda | El kitabında |
| --- | --- | --- |
| Stall hızı, flap kapalı | 46 knot | 48 knot |
| Stall hızı, flap 30° | 39 knot | 40 knot |
| Tırmanma, deniz seviyesi | 724 ft/dk | 730 ft/dk |
| En yüksek düz uçuş hızı | 128 knot | 126 knot |
| Motorsuz süzülme | 9,0 : 1 | yaklaşık 9 : 1 |
| Kalkış koşusu | 844 ft | 960 ft |

## Görüntü kalitesi

Yer gerçek hava fotoğrafıdır: San Francisco, Golden Gate çevresi, adalar ve havaalanları 0,5 m,
çevredeki tepeler ve kıyı şehirleri 1 m, gerisi 2–4 m ayrıntıyla. Yaklaştıkça bunun üstüne asfalt,
beton, ot, toprak, kum, kaya ve çalı dokuları biner. Tepelerin biçimi lazer ölçümünden gelir: 8–16 m'lik
ana ızgaranın üstünde, sırtları ve yarıkları taşıyan 2–4 m'lik ikinci bir katman vardır.

**Otomatik** ayar iki şeyi birlikte yönetir: ekranın kaç noktasının çizileceğini ve dünyada ne kadar
ayrıntı olacağını (düşük, orta, yüksek, çok yüksek). Cihaza göre temkinli bir yerden başlar, kareler
yetiştikçe birkaç saniyede bir yükseltir, yetişmezse geri iner ve bulduğu yeri bir sonraki uçuş için
hatırlar. O an ne çizildiği Ayarlar sayfasında yazar. Tarayıcı bellek yetmediği için kapanırsa oyun üç
gün daha hafif başlar.

```bash
node tests/quality.test.mjs
```

Otomatik ayarı 30 hayali makinede dener: hızlı ve yavaş ekran kartları, 30–120 Hz ekranlar, pil
tasarrufu, ısınan telefon, ara sıra takılmalar. Gücü yeten makine tam keskinliğe çıkmalı, yetmeyen
akıcı kalmalı ve gereksiz yere bulanıklaşmamalı.

## Bilinen sınırlar

- Ayrıntılı bölge San Francisco merkezli yaklaşık 57 × 57 km'dir. Ufka kadar arazi
  görünür ama uzaktaki yerlerde bina ve ağaç yoktur.
- Hava fotoğrafları 2022 ve 2024'ten. O günkü gölgeler ve park etmiş araçlar yer
  dokusunda görülebilir.
- Binaların yeri, biçimi ve yüksekliği gerçektir ama cepheleri değildir: ev, sıra ev, apartman,
  dükkân, depo ya da kule olduğuna göre seçilen hazır yüzlerdir. Yalnız ünlü yapılar elle modellenmiştir.
- Duran ve giden arabalar, kapılardaki uçaklar ve limandaki gemiler o günkü gerçek yerlerinde
  değildir; sokağın, kapının ya da rıhtımın olduğu yere konmuştur.
- Trafik kulesi, telsiz ve gerçek zamanlı hava yoktur.
- Gerçek seyrüsefer için kullanılmaz.

## Kaynaklar ve lisanslar

- Hava görüntüsü: USDA NAIP, 2022 ve 2024 (kamu malı)
- Yükseklik: USGS 3DEP, 1 m lazer taramaları dahil (kamu malı)
- Binalar, yollar, kıyılar, pistler, direkler, rıhtımlar: Overture Maps Foundation, 2026-11-18.0 sürümü,
  © OpenStreetMap katkıcıları ([ODbL](https://opendatacommons.org/licenses/odbl/))
- Ağaç yükseklikleri: Meta ve World Resources Institute, 1 m kanopi yüksekliği
  ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/))
- Asfalt, beton, kaya, ot, çatı ve duvar dokuları, ağaç ve çalı modelleri:
  [Poly Haven](https://polyhaven.com) ve [ambientCG](https://ambientcg.com) (CC0)
- [three.js](https://github.com/mrdoob/three.js) 0.187.0 (MIT) ve
  [earcut](https://github.com/mapbox/earcut) 3.0.2 (ISC); metinleri
  `vendor/LICENSES.txt` içinde
