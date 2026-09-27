# San Francisco Flight ✈

Tarayıcıda çalışan, **San Francisco** üzerinde serbest uçuş yapabileceğiniz, **SFO**'dan kalkan
bir uçuş simülatörü. Hedef: WebGL2 ile ulaşılabilecek en *Microsoft Flight Simulator* benzeri
görüntü ve his.

> A browser flight simulator of San Francisco departing SFO — real terrain and bathymetry, real
> satellite imagery, all 458k real building footprints with real heights, hero landmarks,
> a physically based sky, volumetric clouds (incl. "Karl the Fog"), water with waves and
> reflections, night lighting, living traffic and a 6-DOF flight model. Three.js / WebGL2.

![Downtown](docs/screenshots/downtown.jpg)

| | |
|---|---|
| ![Golden Gate gün batımı](docs/screenshots/golden-gate-sunset.jpg) | ![Alcatraz](docs/screenshots/alcatraz.jpg) |
| ![SFO 28R, A320neo](docs/screenshots/sfo-a320.jpg) | ![Gece San Francisco](docs/screenshots/night-downtown.jpg) |
| ![Bulut gölgeleri](docs/screenshots/overview-cloud-shadows.jpg) | ![Karl the Fog](docs/screenshots/karl-the-fog.jpg) |
| ![C172 kokpit](docs/screenshots/cockpit-c172.jpg) | ![Ana menü](docs/screenshots/menu.jpg) |

## Öne çıkanlar

- **Gerçek dünya verisi** (hepsi önceden işlenmiş, çalışma anında internet gerekmez):
  - 36×36 km yüksek çözünürlüklü arazi (8,8 m) + 128 km ufuk bölgesi, körfez batimetrisi
  - Sentinel-2 uydu görüntüsü (bulutsuz/sissiz Eylül sahnelerinden renk düzeltilmiş mozaik)
  - Overture Maps (OpenStreetMap) verisinden **458.375 bina** (SF binalarının çoğu LiDAR yüksekliğiyle),
    129 bin yol parçası, 250 bin ağaç, iskeleler, mahalle adları
  - SFO'nun 4 pisti, taksi yolları ve apronları gerçek konum ve yönleriyle
- **Grafik motoru**: Hillaire 2020 fiziksel atmosfer (doğru gün doğumu/batımı, gerçek güneş ve
  ay konumu, yıldızlar), kaskad gölgeler, HDR + bloom + ACES, hacimsel bulutlar ve yere düşen
  bulut gölgeleri, Karl the Fog (Golden Gate'ten içeri akan sis), dalgalı ve yansımalı okyanus,
  CDLOD arazi, uyarlanabilir çözünürlük.
- **Simge yapılar**: Golden Gate (gerçek kule kesitleri, kablolar, askılar, Fort Point kemeri),
  Bay Bridge + *The Bay Lights*, Transamerica, Salesforce Tower, Coit, Sutro Tower, Alcatraz,
  Ferry Building, City Hall, Palace of Fine Arts, Oracle Park, Oakland vinçleri.
- **Havalimanı**: FAA ölçülerinde pist işaretleri, ALSF-2 yaklaşma ışıkları ("tavşan"),
  doğru açıda yanan PAPI, taksi ışıkları, kule, park etmiş uçaklar.
- **Yaşayan dünya**: yollarda ve köprülerde araç trafiği (geceleri far/stop ışıkları),
  feribotlar, yelkenliler, konteyner gemisi, SFO'ya inen/kalkan uçaklar.
- **Uçuş dinamiği**: 6 serbestlik dereceli fizik; gerçek performans değerlerine göre ayarlı
  üç uçak, fly-by-wire (A320/F-18), otopilot, klavye yardımcıları (oto-trim, yatış tutma).

## Uçaklar

| Uçak | Not |
|---|---|
| **Cessna 172S Skyhawk** | Şehir turu için ideal; canlı "six-pack" göstergeli kokpit |
| **Airbus A320neo** ("Golden Gate Air") | PFD/ND ekranlı kokpit, hareketli slat/flap/spoiler |
| **F/A-18E Super Hornet — Blue Angels** | Afterburner, HUD, 200°/s yatış |

## Çalıştırma

```bash
cd sf-flight-sim
npm install
npm run dev          # http://localhost:5173  (geliştirme; modüller doğrudan)
npm run build        # dist/ — tek paket (app.js) + data/
npm run preview      # dist/ klasörünü sunar
```

Güncel Chrome, Edge, Safari 17+ veya Firefox. En iyi deneyim için Apple Silicon (M1+) ya da
harici ekran kartı. Menüden grafik kalitesi (Düşük / Orta / Yüksek / Ultra) seçilir; kare hızı
düşerse çözünürlük otomatik ayarlanır. Veri ~36 MB, ilk yükleme bağlantıya göre birkaç saniye sürer.

## Kontroller

| Tuş | İşlev |
|---|---|
| ↑ / ↓ | Burun aşağı / yukarı |
| ← / → | Sola / sağa yatış |
| A / D | İstikamet dümeni (yerde burun tekerleği) |
| W / S | Gaz artır / azalt (Shift ile tam / rölanti) |
| F / V | Flap indir / topla |
| G | İniş takımı |
| Boşluk | Fren (basılı tut) · Shift+Boşluk: park freni |
| T / Y | Trim burun aşağı / yukarı |
| B | Hava freni / spoiler |
| Z | Otopilot (irtifa + istikamet tutma) |
| L / Shift+L | İniş farları / seyir ışıkları |
| Shift+E | Motor çalıştır / durdur |
| C, 1–5 | Kamera: kokpit, takip, yörünge, geçiş, serbest |
| Fare sürükle / tekerlek | Etrafa bakma / yakınlaştırma (çift tık: ortala) |
| O / Shift+O | Günün saati ±30 dk |
| M · H · U · Esc/P | Harita · yardım · HUD · duraklat |
| Shift+R | Uçuşu yeniden başlat |

**Kalkış (C172):** Shift+W (tam gaz) → ~55 kt'da ↓ tuşunu basılı tut → 10–15 m'de bırak.
Gamepad (Xbox/PlayStation) ve dokunmatik ekran (sanal çubuk + gaz kolu) desteklenir.

## Başlangıç noktaları

SFO Pist 01R · SFO Pist 28R · SFO 28L son yaklaşma (6 NM) · Golden Gate Köprüsü · Downtown · Alcatraz

## Mimari

Modüler ES modülleri (Three.js 0.186, WebGL2, logaritmik derinlik tamponu). Modüller arası
sözleşme: [`ARCHITECTURE.md`](ARCHITECTURE.md); her modülün notları `docs/agents/*.md`.

```
src/core       motor, döngü (120 Hz fizik), dünya sorguları, giriş, ayarlar
src/data       önceden işlenmiş veri yükleyicileri        tools/data   Python veri hattı
src/render     atmosfer/ışık/gölge, post-process, bulutlar
src/world      arazi, su, şehir, simge yapılar, SFO, trafik
src/aircraft   uçuş dinamiği, kontroller, sistemler, 3B modeller ve kokpitler
src/ui, src/camera, src/audio   menüler/HUD/harita, kameralar, sentezlenmiş ses
```

Veriyi yeniden üretmek için: `python3 tools/data/build.py --all` (AWS S3 erişimi gerekir).

## Veri kaynakları ve atıflar

- Arazi ve batimetri: AWS Terrain Tiles (USGS 3DEP/NED, NOAA kıyı DEM'leri, GMRT/ETOPO)
- Uydu görüntüsü: *Contains modified Copernicus Sentinel data* 2019, 2022 (ESA, Sentinel-2 L2A)
- Binalar, yollar, su, arazi kullanımı, havalimanı: **Overture Maps Foundation** (release
  2026-09-23.1) — © OpenStreetMap katkıcıları (ODbL) ve diğer Overture kaynakları
- Tüm 3B modeller, dokular ve sesler kodla (prosedürel olarak) üretilmiştir.
