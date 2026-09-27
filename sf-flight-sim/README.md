# San Francisco Flight ✈

Tarayıcıda çalışan, **San Francisco** üzerinde serbest uçuş yapabileceğiniz, **SFO**'dan kalkan
bir uçuş simülatörü. Hedef: WebGL2 ile ulaşılabilecek en *Microsoft Flight Simulator* benzeri
görüntü ve his — gerçek arazi, gerçek uydu görüntüsü, gerçek bina yükseklikleri, fiziksel
gökyüzü, hacimsel bulutlar ve gerçekçi uçuş dinamiği.

> A browser flight simulator of San Francisco departing SFO — real terrain, real imagery, every
> real building footprint with real heights, physically based sky, volumetric clouds (incl. the
> famous "Karl the Fog"), water, night lighting and a 6-DOF flight model. Three.js / WebGL2.

## Çalıştırma

```bash
cd sf-flight-sim
npm install
npm run dev          # http://localhost:5173  (geliştirme, modüller doğrudan)
npm run build        # dist/ klasörüne tek paket (app.js + data/)
npm run preview      # dist/ klasörünü sunar
```

Chrome, Edge, Safari 17+ veya Firefox'un güncel sürümleri. En iyi deneyim için harici ekran kartı
ya da Apple Silicon (M1 ve üstü) önerilir. Grafik kalitesi menüden (Düşük / Orta / Yüksek / Ultra)
seçilir; kare hızı düşerse çözünürlük otomatik olarak ayarlanır.

## Kontroller

| Tuş | İşlev |
|---|---|
| ↑ / ↓ | Burun aşağı / yukarı (irtifa dümeni) |
| ← / → | Sola / sağa yatış (kanatçıklar) |
| A / D | İstikamet dümeni (yerde burun tekerleği) |
| W / S | Gaz artır / azalt (Shift ile tam / rölanti) |
| F / V | Flap indir / topla |
| G | İniş takımı |
| Boşluk | Tekerlek freni (basılı tut) · Shift+Boşluk: park freni |
| T / Y | Trim burun aşağı / yukarı |
| B | Hava freni / spoiler |
| Z | Otopilot (irtifa + istikamet tutma) |
| L / Shift+L | İniş farları / seyir ışıkları |
| C, 1–5 | Kamera: kokpit, takip, yörünge, geçiş, serbest |
| Fare sürükle / tekerlek | Etrafa bakma / yakınlaştırma |
| O / Shift+O | Günün saatini ±30 dk |
| M · H · U · Esc/P | Harita · yardım · HUD · duraklat |
| Shift+R | Uçuşu yeniden başlat |

Gamepad (Xbox/PlayStation) ve dokunmatik ekran (sanal çubuk + gaz kolu) desteklenir.

## Uçaklar

* **Cessna 172S Skyhawk** — şehir turu için ideal, yavaş ve sakin.
* **Airbus A320neo** — SFO'nun klasik yolcu uçağı.
* **F/A-18E Super Hornet (Blue Angels)** — Fleet Week ruhu: hızlı ve çevik.

## Başlangıç noktaları

SFO Pist 01R · SFO Pist 28R · SFO 28L son yaklaşma · Golden Gate Köprüsü · Downtown · Alcatraz

## Veri kaynakları ve atıflar

* Arazi yüksekliği ve körfez batimetrisi: AWS Terrain Tiles (Mapzen; USGS 3DEP, NOAA vb.)
* Uydu görüntüsü: *Contains modified Copernicus Sentinel data* (Sentinel-2, ESA)
* Binalar, yollar, su, arazi kullanımı, havalimanı: **Overture Maps Foundation** —
  © OpenStreetMap katkıcıları (ODbL) ve diğer Overture kaynakları
* Tüm 3B modeller, dokular ve sesler kodla (prosedürel olarak) üretilmiştir; çalışma anında
  internetten hiçbir şey indirilmez.

Veri hattı `tools/data/` altındadır; mimari ve modüller arası sözleşme için
[`ARCHITECTURE.md`](ARCHITECTURE.md) dosyasına bakın.
