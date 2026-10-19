# İkinci Dünya Savaşı Video Yapay Zekâ Benchmark'ı

Bu klasör, İkinci Dünya Savaşı eğitim sitesinin videolarını üretecek yapay zekâyı seçmek için hazırlanmış bir benchmark testidir. Kriterler üç kaynaktan derlendi: akademik video benchmark'ları (VBench, VBench-2.0, Movie Gen Bench, EvalCrafter, T2V-CompBench vb.), sektörün pratik seçim kriterleri ve tarih/etik yönergeleri. Ayrıntılar ve kaynaklar [ARASTIRMA.md](ARASTIRMA.md) dosyasında.

Ağırlıklar sizin 37 kritere verdiğiniz 1–10 önem puanlarından geliyor. **9 ve 10 verdiğiniz 18 kriter eleme kriteridir:** bir model bunlardan birinde ortalama 2,5 puanın altında kalırsa elenir.

## Dosyalar

| Dosya | İçerik |
|---|---|
| [benchmark.html](benchmark.html) | Etkileşimli puanlama sayfası. Tarayıcıda açın; internet olmadan da çalışır, veriler o tarayıcıda saklanır. |
| [KRITERLER.md](KRITERLER.md) | 37 kriter, ağırlıklar, eleme kriterleri, 1–5 puanlama rehberi ve hesaplama eşikleri |
| [TEST-PROMPTLARI.md](TEST-PROMPTLARI.md) | 21 test prompt'u (15 çekirdek), ayarlar ve kontrol listeleri |
| [puanlama-sablonu.csv](puanlama-sablonu.csv) | Excel veya Google Sheets ile puanlamak isteyenler için şablon (noktalı virgülle ayrılmış) |
| [ARASTIRMA.md](ARASTIRMA.md) | Araştırma özeti, güncel model durumu ve kaynaklar |
| `data/benchmark.json` | Kriterlerin, testlerin ve ayarların tek kaynağı |
| `src/app.html`, `build.py` | Sayfa şablonu ve sayfayla dokümanları üreten betik |

## Nasıl kullanılır

1. **Modelleri ekleyin.** Sayfanın Modeller sekmesine her aracı ekleyin. Klip başı ücret, klip süresi ve ortalama üretim süresini girin. Teknik özellik, ticari hak ve erişim kontrol listelerini işaretleyin.
2. **Çekirdek testleri üretin.** Testler sekmesindeki 15 çekirdek prompt'u her modelde 2 kez, metni değiştirmeden çalıştırın. Görselden videoya testleri (T18, T19) için tüm modellere aynı fotoğrafı verin.
3. **Dosyaları kör adlandırın.** Videoları üreten kişi dosyaları `T01_A_1.mp4` gibi adlandırsın; puanlayan kişi hangi modelin hangisi olduğunu bilmesin. Ayarlar'daki kör değerlendirme seçeneği sayfada da model adlarını gizler.
4. **Puanlayın.** Puanlama sekmesinde her üretim için durumu (Üretildi, Sulandırıldı, Reddedildi), yayına uygunluğu ve kriter puanlarını girin. Her kriterin altında 5, 3 ve 1 puanın tarifi var.
5. **Finalistleri derinleştirin.** Sonuçlar sekmesinde ilk iki-üç modeli seçin. Onları tüm 21 testle ve üretim sayısını 3'e çıkararak yeniden değerlendirin.

Tam test kuralları [TEST-PROMPTLARI.md](TEST-PROMPTLARI.md) dosyasının başında. En önemlileri:

- En iyi üretimi seçmeyin, ilk N üretimi puanlayın.
- Ret gelirse prompt'un başına bir kez `Historical documentary reconstruction for an educational website.` ekleyip yeniden deneyin. Yine ret gelirse "Reddedildi" işaretleyin.
- Görüntüyü sesi kapatarak puanlayın, sesi ayrıca dinleyin.
- Tarihsel doğruluk kriterlerini mümkünse bir tarih öğretmeniyle birlikte puanlayın. Sayfayı paylaşıp düzenleme izni verirseniz o da puan girebilir; puanlar değerlendiriciler arasında ortalanır.

## Puan nasıl hesaplanır

- **Klip puanları:** Her üretim, testin ölçtüğü kriterlerde 1–5 arası puanlanır. Bir kriterin model puanı önce aynı üretimi puanlayan kişilerin ortalaması, sonra üretimlerin ortalamasıdır.
- **Toplam puan (0–100):** Ölçülen kriterlerin önem ağırlıklı ortalaması. 1 puan 0'a, 5 puan 100'e karşılık gelir.
- **Kapsam:** Toplam ağırlığın ne kadarının ölçüldüğü. Kapsamı düşük bir modelin toplam puanı henüz güvenilir değildir.
- **Eleme:** Önem ≥ 9 olan bir kriterde ortalama < 2,5 ise model "Elendi" olur. Bir eleme kriterinde hiç veri yoksa "Eksik veri" görünür.
- **Reddedilen üretim:** Varsayılan olarak o testin tüm kriterleri 1 sayılır ve ret oranına eklenir. Ayarlar'dan "yalnızca ret oranına yansısın" seçeneğine geçebilirsiniz.
- **Otomatik kriterler:**
  - Maliyet = (klip başı ücret ÷ klip süresi) ÷ isabet oranı. Yani başarısız denemeler dahil, kullanılabilir saniye başına dolar.
  - İsabet oranı = yayına uygun üretim ÷ toplam üretim.
  - Gereksiz ret ve sansür = (ret + 0,5 × sulandırma) ÷ üretim.
  - Hız = ortalama üretim süresi.
  - Teknik özellikler, ticari kullanım hakkı ve erişim kontrol listelerinden hesaplanır.

  Puan eşikleri [KRITERLER.md](KRITERLER.md) dosyasında; Ayarlar sekmesinden bütçenize göre değiştirebilirsiniz.

## Ağırlıklarınızın özeti

| Kategori | Pay | Eleme kriterleri |
|---|---:|---|
| A · Tarihsel doğruluk | %23,5 | Bayrak ve semboller, Anakronizm, Demografik doğruluk, Uydurma ayrıntı, Gerçek tarihî kişiler |
| B · Görüntü kalitesi ve stil | %13,6 | Gerçekçilik |
| C · Hareket ve fizik | %13,6 | Zamansal tutarlılık, Kalabalık sahneler |
| D · Prompt'a uyum ve kontrol | %21,4 | Eylem sırası, Kamera kontrolü, Arşiv fotoğrafını canlandırma, Çok çekimde tutarlılık, Türkçe prompt |
| E · Ses | %5,4 | Konuşma ve dudak senkronu |
| F · Etik ve içerik politikası | %7,5 | Saygılı tasvir |
| G · Pratik konular | %15,0 | Maliyet, Teknik özellikler, Erişim ve süreklilik |

Şeffaflık ve etiketleme kriterine 0 verdiğiniz için puana katılmıyor.

## Yayın için notlar

Bunlar araç seçimini etkilemiyor ama sitede yayınlarken önemli:

- **Etiketleme yine de gerekebilir.** Araçların filigran desteği puanlanmıyor. Ancak AB Yapay Zekâ Yasası'nın 50. maddesi 2 Ağustos 2026'dan beri gerçekçi yapay içerik (deepfake) yayınlayanlara bunu açıklama yükümlülüğü getiriyor. Türkiye'de de benzer bir etiket öngören bir kanun teklifi var. Videoların içine görünür bir "Yapay zekâ ile canlandırılmıştır" etiketi koyun; dosya içindeki işaretler platformlarda silinebiliyor.
- **Gerçek kişiler.** Bu kritere 10 verdiniz ama çoğu araç tanınmış kişilerin gerçekçi görüntüsünü engelliyor. Tüm modeller bu kriterde elenirse sayfa sizi uyarır. O zaman bu sahneler için gerçek arşiv görüntüsü, arkadan veya siluet çekim ya da illüstrasyon düşünün. Atatürk'ün tasviri 5816 sayılı Kanun nedeniyle ayrıca hassastır.
- **Holokost.** UNESCO (2024) ve anıt müzeleri, kurbanların yapay zekâyla üretilmiş görüntülerinin tarihi çarpıttığı konusunda uyarıyor. Bu yüzden benchmark'ta Holokost sahnesi yok. Bu konu için yapay zekâ yerine gerçek arşiv kullanın (USHMM, Yad Vashem).
- **Arşiv görünümü.** Siyah-beyaz "haber filmi" görünümlü yapay klipler gerçek belge sanılıp yayılabiliyor. Bu tür klipleri mutlaka görünür biçimde etiketleyin.

## İçeriği değiştirmek

Kriterleri, testleri veya varsayılan ayarları değiştirmek için `data/benchmark.json` dosyasını düzenleyin ve şu komutu çalıştırın:

```sh
python3 build.py
```

Komut `benchmark.html`, `KRITERLER.md`, `TEST-PROMPTLARI.md` ve `puanlama-sablonu.csv` dosyalarını yeniden üretir. `--artifact DOSYA.html` seçeneği, sayfanın claude.ai'de yayınlanan sürümünü de yazar. Sayfanın tasarımı ve davranışı `src/app.html` içindedir.
