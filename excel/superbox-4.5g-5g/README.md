# Superbox 4.5G / 5G kodlama (Excel)

Bir hizmet listesinde (400 satır, tek sütun) hizmet **4.5G ise 1, 5G ise 2** yazdıran çözümler. İki teslim dosyası var:

- `output/Superbox_4.5G_5G_Kodlama.xlsx`: **formüllü** çözüm. Cevap Sheet1 / B sütununda (tek formül); diğer sayfalarda aynı işi
  yapan 30 farklı formül, 5 klasik tuzak, tablolar ve kontroller.
- `output/Superbox_4.5G_5G_Formulsuz.xlsx`: **formülsüz** çözüm. Hiçbir hücrede formül yok; B sütunundaki 1/2 değerleri
  Bul ve Değiştir ve Filtre + Ctrl+Enter yöntemleri gerçekten uygulanarak üretildi (LibreOffice Calc'ın eşdeğer özellikleriyle,
  UNO üzerinden; `scripts/lo_formulsuz.py`). Her adımdan sonraki ara durumlar "Bul-Değiştir Adımları" ve "Filtre Adımları"
  sayfalarında değer olarak kayıtlı; "Nasıl Yaptım" sayfasında Türkçe Excel adımları, "Kodlar" sayfasında Office Script,
  VBA, Power Query M ve Python listeleri var.

## Klasör

| Yol | İçerik |
|---|---|
| `input/4.5g_5g_tg_080726.xlsx` | Gelen veri (değiştirilmedi) |
| `output/Superbox_4.5G_5G_Kodlama.xlsx` | Teslim dosyası: Sheet1, Açıklama, Formüller, Tuzaklar, Tablo, Formülsüz Yöntemler, Değerler |
| `output/layout.json` | Formüller sayfasında hangi yöntemin hangi sütunda olduğu (kontrol betiği kullanır) |
| `scripts/build_workbook.py` | Teslim dosyasını üretir (`methods.py` formüller, `content_tr.py` metinler, `trformula.py` Türkçe çeviri) |
| `scripts/verify_formula.py` | Herhangi bir formülü 400 satırda LibreOffice + HyperFormula ile referans sonuca karşı test eder |
| `scripts/edge_report.py` | 30 yöntemi 12 uç girdide çalıştırır; Açıklama sayfasındaki "sınır durumları" bölümü bundan üretilir |
| `scripts/check_out.py` | Üretilen dosyadaki bütün sütunları ve kontrol satırlarını doğrular ("ALL OK") |
| `scripts/inject_cached.py` | LibreOffice ile hesaplanan değerleri dosyaya önbellek olarak yazar (önizlemede değerler görünsün diye) |
| `scripts/lo_formulsuz.py` | LibreOffice Calc'ı başsız başlatıp (Python-UNO) Bul ve Değiştir ve Otomatik Filtre + görünen hücrelere yazma yöntemlerini formülsüz uygular; her adımı `output/formulsuz_adimlar/snapshots.json` dosyasına kaydeder |
| `scripts/build_formulsuz.py` | Formülsüz teslim dosyasını bu kayıtlardan üretir (`content_formulsuz.py` metinler) ve dosyada hiç formül olmadığını doğrular |

## Kural ve sayılar

Adında `4.5G` geçiyorsa **1** (103 satır), geçmiyor ama `5G` geçiyorsa **2** (158 satır), ikisi de geçmiyorsa **boş** (139 satır:
"Superbox Çalıştır ... LO", "Superbox Dijitale Özel ...", `N/A` yazısı ve 9 gerçek `#YOK` hata hücresi).
Belirsiz kalanlar Açıklama sayfasında ve Tablo sayfasında listeli; ekibe sorulacak.

Tuzaklar: `4.5G` içinde `5G` de geçer (önce 4.5G'ye bakılmalı, `" 5G"` aranmalı ya da 4.5G silinmeli); gerçek `#YOK`
hücreleri `A1=""` / `UZUNLUK(A1)` gibi ifadeleri bozar; sabit konumdan `PARÇAAL` "Sbox Çalıştır 5G ..." satırlarını
kaçırır; `EHATA` (ISERR) `#YOK`'u hata saymaz.

## Doğrulama

- 30 formülün her biri LibreOffice Calc ile hesaplandı ve 400 satırda referansla karşılaştırıldı: 0 fark.
  Formüller sayfasının altındaki KONTROL satırları aynı şeyi dosyanın içinde yapar (103 / 158 / 139 ve "1. yöntemle aynı mı?").
- 5 tuzak formülün sapmaları: 103, 18, 9, 9, 9 satır (Tuzaklar sayfası, altta).
- 12 uç girdi (küçük harf, "25GB", "5G" ile başlayan hücre, "4,5G", bitişik "Superbox5G", hem 4.5G hem 5G, boşluklar, #YOK, boş)
  ile yöntemlerin farklı davrandığı yerler Açıklama sayfasında.
- Excel 365'e özel fikirler (MAP/LAMBDA, REGEXTEST, LET, ÖNCEKİMETİN, ÇAPRAZARA) bu ortamda doğrulanamadı; dosyada
  yalnızca not olarak var.
- Formülsüz yöntemlerin tıklama adımları Excel'de değil, karar mantıkları Python simülasyonuyla kontrol edildi;
  Python/pandas sürümü gerçek dosya üzerinde çalıştırıldı (103 / 158 / 139).
- Türkçe fonksiyon adları çok kaynaklı fonksiyon-adı tablolarıyla teyit edildi. Dizi sabitlerindeki (`{...}`) sütun/satır
  ayracının Türkçe Excel'de `\` mi `;` mi olduğu kaynaklarda çelişkili; dosyadaki hücreler formülü Excel'in kendi diliyle
  doğru gösterir, metinlerde bu not var.

## Formülsüz sürüm nasıl doğrulandı

- Bul ve Değiştir: `*4.5G*` → 1 (103 değişiklik), `*5G*` → 2 (158 değişiklik), metin artıkları ve 9 hata hücresi silindi; değiştirilen hücreler sayı olarak kaldı.
- Filtre: "içerir 4.5G" ile 103 satır görünür kaldı ve yalnızca onlara 1 yazıldı; "içerir 5G ve içermez 4.5G" ile 158 satıra 2 yazıldı.
- İki yöntemin sonucu 400/400 hücrede aynı ve formüllü çözümle birebir eşleşiyor; dosyada formül hücresi sayısı 0.
- Kodlar sayfasındaki Python listesi gerçek dosya üzerinde çalıştırıldı (103 / 158 / 139). Office Script, resmî ExcelScript tip tanımlarına karşı `tsc --strict` ile derlendi ve taklit bir ExcelScript ortamında gerçek 400 hücreyle çalıştırıldı (103 / 158 / 139, hata satırları boş). M kodu Microsoft'un `@microsoft/powerquery-parser` paketiyle ayrıştırıldı. VBA burada çalıştırılamadı (yalnızca blok yapısı kontrol edildi).
- Excel'in kendisi bu ortamda yok: tıklama adımları Excel'de tıklanarak denenmedi; adımların dayandığı davranışlar (joker eşleşme, Tüm hücre içeriğini eşleştir, Özel Git > Sabitler, filtrede başlık satırı, Koşullu Sütun, Hataları Değiştir, Office Scripts gereksinimleri) kaynaklardan teyit edildi; iki nokta (Değiştir sonucunun sayı olması, filtreli aralıkta Ctrl+Enter) kaynakla kesinleştirilemedi ve metinde ihtiyatlı yazıldı.

## Yeniden üretme

```bash
pip install openpyxl pandas
sudo apt-get install -y libreoffice-calc            # doğrulama için
cd scripts
python3 edge_report.py                              # RECALC_PY=<xlsx skill>/recalc.py ile
python3 build_workbook.py ../output/Superbox_4.5G_5G_Kodlama.xlsx
cp ../output/Superbox_4.5G_5G_Kodlama.xlsx /tmp/recalc.xlsx
python3 <xlsx-skill>/recalc.py /tmp/recalc.xlsx 300  # LibreOffice ile hesapla
python3 check_out.py /tmp/recalc.xlsx                 # "ALL OK" beklenir
python3 inject_cached.py ../output/Superbox_4.5G_5G_Kodlama.xlsx /tmp/recalc.xlsx ../output/Superbox_4.5G_5G_Kodlama.xlsx

# formülsüz sürüm (python3-uno gerekir; libreoffice-calc ile birlikte gelir)
python3 lo_formulsuz.py                             # yöntemleri uygular, snapshots.json yazar
python3 build_formulsuz.py                          # output/Superbox_4.5G_5G_Formulsuz.xlsx
```
`recalc.py` bu ortamdaki xlsx yardımcı betiğidir (LibreOffice'i başsız çalıştırıp dosyayı yeniden hesaplar);
`verify_formula.py` için `RECALC_PY` ve HyperFormula klasörü için `HF_DIR` ortam değişkenleri kullanılır.
