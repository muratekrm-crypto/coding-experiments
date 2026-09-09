# Superbox 4.5G / 5G kodlama (Excel)

Bir hizmet listesinde (400 satır, tek sütun) hizmet **4.5G ise 1, 5G ise 2** yazdıran çözümler.
Asıl cevap `output/Superbox_4.5G_5G_Kodlama.xlsx` dosyasının **Sheet1 / B sütununda** (tek formül).
Diğer sayfalar aynı işi yapan 30 farklı formülü, 8 formülsüz yolu, 5 klasik tuzağı ve kontrolleri gösteriyor.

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
```
`recalc.py` bu ortamdaki xlsx yardımcı betiğidir (LibreOffice'i başsız çalıştırıp dosyayı yeniden hesaplar);
`verify_formula.py` için `RECALC_PY` ve HyperFormula klasörü için `HF_DIR` ortam değişkenleri kullanılır.
