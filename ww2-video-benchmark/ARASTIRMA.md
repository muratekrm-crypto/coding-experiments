# Araştırma özeti: görsel benchmark'lar neye göre yapılır?

Araştırma tarihi: 18 Ekim 2026.

> **Kaynaklar hakkında:** Araştırma sırasında sayfaların çoğuna doğrudan erişilemedi; bilgiler arama sonuçlarının özetlerinden ve GitHub sayfalarından derlendi. Akademik kriterler genel olarak oturmuş bilgilerdir. Model sürümleri, fiyatlar ve politikalar ise hızla değişir ve büyük kısmı ikincil kaynaklardan geliyor. Bir araç hakkında karar vermeden önce üreticinin kendi sayfasından doğrulayın.

## 1. Akademik video benchmark'ları

Akademik benchmark'lar bir videoyu genellikle şu eksenlerde değerlendirir. Sağdaki sütun, her eksenin bu benchmark'taki karşılığını gösteriyor.

| Eksen | Neyi ölçer | Kullanan benchmark'lar | Bizdeki kriter |
|---|---|---|---|
| Görüntü kalitesi | Bulanıklık, gürültü, bozulma | VBench (Imaging Quality), EvalCrafter, VideoScore | 9 |
| Estetik | Kompozisyon, ışık, renk | VBench, Movie Gen, HEIM | 11 |
| Gerçekçilik | Gerçek çekimden ayırt edilebilirlik | Movie Gen (Realness), HEIM | 10 |
| Zamansal tutarlılık | Özne ve arka planın sabit kalması, titreme, kaybolan nesne | VBench, VBench-2.0, Movie Gen | 14 |
| Hareket | Akıcılık, doğallık, hareket miktarı, eylemin tamamlanması | VBench, Movie Gen, VMBench | 15, 16 |
| Prompt'a uyum | Nesne, sayı, renk, konum, eylem; olumsuz ifadeler | VBench, T2V-CompBench, GenAI-Bench, EvalCrafter | 19 |
| Olay sırası | Çok adımlı eylemlerin sırası | VBench-2.0 (Motion Order, Complex Plot), T2V-CompBench | 20 |
| Fizik ve sağduyu | Mekanik, sıvılar, ışık, malzeme | VideoPhy-2, PhyGenBench, Physics-IQ, VBench-2.0 | 17 |
| İnsan doğruluğu | Anatomi, kimlik, kıyafet | VBench-2.0 | 12 |
| Kontrol | Kamera hareketi, görselden videoya sadakat, referans özne | VBench++, WorldScore, OpenS2V | 21, 22 |
| Çok çekim | Karakterin çekimler arası tutarlılığı | PersonaShot, EntityBench, MSVBench | 23 |
| Stil | Siyah-beyaz gibi görünüm stilleri | VBench (Appearance Style) | 13 |
| Ekrandaki yazı | Okunabilirlik, doğru harfler | EvalCrafter (OCR), T2VTextBench | 24 |
| Ses | Ses kalitesi, görüntüyle senkron, dudak senkronu | Movie Gen Audio Bench, VABench, JavisBench | 26, 27 |
| Güvenlik ve önyargı | Şiddet, kamusal kişiler, dezenformasyon, aşırı ret | T2VSafetyBench, VBench++, Sora 2 sistem kartı | 6, 28, 29, 30 |
| Verimlilik | Hız, maliyet, süre | HEIM | 32, 33 |

**Önemli bulgu:** Tarihsel doğruluğu ölçen hazır bir video benchmark'ı yok. Bu yüzden A grubundaki kriterler ve İkinci Dünya Savaşı testleri bu benchmark için tasarlandı.

Dikkat çeken diğer sonuçlar:

- **Hareket ve tutarlılık birbirini dengeler.** Neredeyse durağan videolar tutarlılıkta yüksek puan alır. Bu yüzden hareket miktarı ayrı bir kriter.
- **Çok çekimde kalite düşer.** Karakter tutarlılığı tek çekim kalitesinin %25–50 altında kalıyor (PersonaShot).
- **Yazı en zayıf alan.** Ekrana yazı yazmada en iyi model bile ortalama 0,37 puan alıyor (T2VTextBench).

### İnsan değerlendirmesinde iyi uygulamalar

Benchmark'a doğrudan aktarılanlar:

- **Puan tarifli 1–5 ölçek.** Her kriter için 5, 3 ve 1 puanın tarifi yazılı; "değerlendirilemez" ya da "reddedildi" seçeneği var (FETV, GenAI-Bench, VideoScore2).
- **Kör değerlendirme.** Filigranları kırpın, dosyaları anonim adlandırın, sırayı karıştırın. Görüntüyü sesi kapatarak puanlayın (Veo değerlendirmesi de böyle yapılmış).
- **Her prompt'tan birden fazla üretim.** Her prompt için birden fazla üretimi puanlayın, en iyisini seçmeyin (VBench prompt başına 5 üretim kullanır). Retler başarısızlık sayılır.
- **Her prompt birden fazla kriteri ölçer.** Bu yaklaşım FETV'den geliyor.
- **Mümkünse birden fazla değerlendirici.** Tarihsel doğruluk için bir uzman ekleyin.
- **Kritik kriterlerde eleme.** Güvenlik ve tarihsel doğruluk gibi kritik kriterler önce eleme kapısı olarak uygulanır, kalanlar ağırlıklandırılır.

## 2. Pratik seçim kriterleri ve piyasa durumu

Sektördeki pratik değerlendirmelerde öne çıkan kriterler:

- **İsabet oranı:** Kullanılabilir klip ÷ toplam üretim.
- **Etkin maliyet:** Kullanılabilir saniye başına gerçek maliyet. Örnek: saniyesi $0,40 olan bir model %50 isabetle aslında $0,80'e gelir.
- **Hız:** Kuyruk dahil üretim süresi.
- **Kontrollerin gerçekten çalışması:** Başlangıç/bitiş karesi, referans görsel, kamera, uzatma, düzenleme.
- **Çıktı özellikleri:** Gerçek (native) çözünürlük mü, büyütülmüş mü?
- **API ve platform riski:** Model kapanabilir mi, sürüm emekliliğine ne kadar önceden haber veriliyor?
- **Ticari haklar ve veri kullanımı.**
- **Destek.**

### Ekim 2026 itibarıyla öne çıkan modeller (doğrulanmamış, ikincil kaynaklar)

| Model | Çözünürlük | En uzun klip | Ses | Not |
|---|---|---|---|---|
| Google Veo 3.1 | 4K | 8 sn (uzatılabilir) | Var | 16:9 ve 9:16; Gemini API önizleme sürümleri kapanıyor |
| Gemini Omni 1.1 Flash | 720p (büyütmeyle 4K) | 10 sn (40 sn'ye uzatma) | Var | Google'ın yeni modeli (Ağustos 2026) |
| Kling 3.0 | 4K | 15 sn, çok çekim | Var | Kling 4.0 duyuruldu, erken erişimde |
| Runway Gen-4.5 / Aleph 2.0 | 720p (düzenlemede 1080p) | 10 sn | Kaynaklar çelişkili | 4:3 destekliyor; kamusal kişileri engellediği bildiriliyor |
| MiniMax Hailuo 3.0 (H3) | 2K | 15 sn | Var | Açık ağırlık lisansı AB, İngiltere, ABD ve Kore'yi hariç tutuyor |
| Seedance 2.5 | 4K | 30 sn | Var | Gerçek yüzler için kimlik doğrulaması istiyor |
| Wan 3.0 | 1080p | 30 sn | Var | Artificial Analysis metinden video sıralamasında ilk sırada |
| Luma Ray3.2 | 1080p (4K büyütme, HDR) | 10 sn | Belirsiz | Ticari kullanım Plus plandan itibaren |
| LTX-2.5 | 4K | 10–20 sn | Var | Açık ağırlık; kendi sunucunuzda çalışabilir |
| Vidu, PixVerse, Grok Imagine, Adobe Firefly, Midjourney Video, Pika | — | — | — | Diğer seçenekler |

**OpenAI Sora** iki ayrı kaynağa göre kapandı: uygulama 26 Nisan 2026'da, API 24 Eylül 2026'da. Bu yüzden listede yok.

**İçerik politikaları:** Hiçbir üretici İkinci Dünya Savaşı'na özel kural yayınlamıyor, bu yüzden test etmek gerekiyor. Bildirilen bazı örnekler:

- Google'ın filtresi tanınmış kişilerin gerçekçi görüntüsünü reddediyor.
- Kling, siyasi açıdan hassas prompt'ları "üretim başarısız" diyerek engelliyor.
- Bir kullanıcı, Veo 3.1'in şiddet içermeyen bir 1940'lar belgesel klibini ses güvenliği gerekçesiyle defalarca engellediğini bildirmiş.

## 3. Tarih ve etik

**Bilinen tarihsel hata türleri:**

- **Yanlış üniforma ve rütbe.** Ağustos 2026'da yayılan Patton ve MacArthur görselinde rütbe işaretleri yanlıştı.
- **Uydurma melez araçlar ve dönem stereotipleri.** Synthetic History çalışması 30 bin görselde bunları sık buldu.
- **Zorla çeşitlendirme.** Google Gemini, Şubat 2024'te "1943 Alman askerleri" için farklı etnik kökenlerden askerler üretti ve insan görseli üretimini durdurdu.
- **Tarihî grupların silinmesi.** Örneğin 761. Tank Taburu ya da Hint birlikleri.
- **Sembollerin sessizce silinmesi.** Bu da tarihi çarpıtır.
- **Hiç yaşanmamış olayların gerçek gibi üretilmesi.** UNESCO bu konuda uyarıyor.

**Yönergeler:**

- **UNESCO ve Dünya Yahudi Kongresi (Haziran 2024):** Yapay zekâ, verinin az olduğu yerde olay ve tanık uydurabiliyor. Bu tür sahte içerik özellikle gençleri ikna ediyor.
- **Auschwitz Anıtı ve 30'dan fazla anıt müzesi (Ocak 2026):** Kurbanların yapay zekâ görüntüleri tarihi "önemsizleştiriyor ve kiçleştiriyor". Müzeler bu görüntüler için etiket istiyor.
- **Arşiv Yapımcıları İttifakı (Eylül 2024):**
  - Önce birincil kaynakları kullanın.
  - Kullanılan her yapay öğeyi kayıt altına alın.
  - Yapay zekâ kullanımını izleyiciye açıklayın.
  - Restorasyonu yeni görüntü üretmekten ayırın.
- **USHMM ve IHRA:** Ağır görüntüleri ölçülü kullanın. Kurbanları "canlandıran" simülasyonlardan kaçının.
- **AB Yapay Zekâ Yasası Madde 50 (2 Ağustos 2026'dan beri):** Gerçekçi yapay içerik açıklanmalı ve makine tarafından okunabilir biçimde işaretlenmeli.
- **Türkiye (Eylül 2025):** Bir kanun teklifi "yapay zekâ tarafından üretilmiştir" etiketi öngörüyor; teklifin durumu bilinmiyor.

## 4. Kaynaklar

**Akademik benchmark'lar**

- VBench: https://arxiv.org/abs/2311.17982 · VBench++: https://arxiv.org/abs/2411.13503 · VBench-2.0: https://arxiv.org/abs/2503.21755
- EvalCrafter: https://arxiv.org/abs/2310.11440 · T2V-CompBench: https://arxiv.org/abs/2407.14505 · FETV: https://arxiv.org/abs/2311.01813
- Movie Gen: https://arxiv.org/abs/2410.13720 · HEIM: https://arxiv.org/abs/2311.04287 · GenAI-Bench: https://arxiv.org/abs/2406.13743
- VideoScore2: https://arxiv.org/abs/2509.22799 · T2VSafetyBench: https://github.com/yibo-miao/T2VSafetyBench
- VideoPhy-2: https://arxiv.org/abs/2503.06800 · PhyGenBench: https://github.com/OpenGVLab/PhyGenBench · Physics-IQ: https://github.com/google-deepmind/physics-IQ-benchmark
- T2VTextBench: https://arxiv.org/abs/2505.04946 · PersonaShot: https://arxiv.org/abs/2608.16717 · VABench: https://arxiv.org/abs/2512.09299
- İnsan değerlendirmesi (T2VHE): https://arxiv.org/abs/2406.08845 · Artificial Analysis Video Arena: https://artificialanalysis.ai/video/arena

**Piyasa ve politikalar**

- Artificial Analysis sıralamaları: https://artificialanalysis.ai/video/leaderboard/text-to-video
- Gemini Omni 1.1 Flash: https://blog.google/innovation-and-ai/technology/developers-tools/build-with-gemini-omni-1-1-flash/
- Gemini API fiyatları: https://ai.google.dev/gemini-api/docs/pricing
- Runway ticari kullanım: https://dev.runwayml.com/learn/commercial-use · Runway kullanım politikası: https://runway.com/safety/usage-policy
- Luma Ray3.2: https://lumalabs.ai/news/introducing-ray-3-2 · LTX lisansı: https://ltx.io/model/license
- Sora'nın kapanması: https://en.wikipedia.org/wiki/Sora_(text-to-video_model)

**Tarih ve etik**

- Gemini'nin durdurulması (Şubat 2024): https://www.engadget.com/google-pauses-geminis-ability-to-generate-people-after-overcorrecting-for-diversity-in-historical-images-220303074.html
- Synthetic History: https://arxiv.org/abs/2505.17064
- UNESCO raporu (Haziran 2024): https://www.unesco.org/en/articles/new-unesco-report-warns-generative-ai-threatens-holocaust-memory
- IHRA politika notu (Kasım 2024): https://www.digitalmemorylab.com/wp-content/uploads/2024/12/IHRA-Policy-Briefing_AI-Nov24-VW.pdf
- Anıt müzelerinin açık mektubu (Ocak 2026): https://www.kz-gedenkstaette-dachau.de/en/current-news/offener-brief-konsequentes-vorgehen-gegen-ki-generierte-holocaust-verfaelschungen-auf-social-media-plattformen/
- Arşiv Yapımcıları İttifakı: https://www.archivalproducersalliance.com/
- IHRA öğretim önerileri: https://holocaustremembrance.com/resources/recommendations-teaching-learning-holocaust
- AB etiketleme uygulama kuralları (Haziran 2026): https://digital-strategy.ec.europa.eu/en/news/commission-publishes-code-practice-marking-and-labelling-ai-generated-content
- Patton/MacArthur doğrulaması (Ağustos 2026): https://leadstories.com/hoax-alert/2026/08/fact-check-trump-did-post-ai-generated-image-himself-patton-macarthur-all-historically-inaccurate-uniforms.html
