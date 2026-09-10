# -*- coding: utf-8 -*-
TITLE = "Superbox hizmetlerini formül kullanmadan kodlama: 4.5G = 1, 5G = 2"

SECTIONS = [
 ("1) Ne yaptım", [
   "Sheet1'deki 400 hizmet adının yanına (B sütunu) hizmet 4.5G ise 1, 5G ise 2 yazdım; hiçbir hücrede formül yok, B sütunundaki 1 ve 2'ler düz sayı.",
   "Bunu iki ayrı yolla yaptım ve ikisi de 400 satırın hepsinde aynı sonucu verdi: (A) Filtre + Ctrl+Enter, (B) Bul ve Değiştir. Her adımdan sonra B sütununun hali \"Filtre Adımları\" ve \"Bul-Değiştir Adımları\" sayfalarına değer olarak kaydedildi; böylece hangi adımın ne yaptığı görülebiliyor.",
   "Üçüncü yol olarak Power Query (Veri > Veri Al ve Dönüştür) adımlarını da yazdım; veri sık değişiyorsa en uygun yol o.",
 ]),
 ("2) Kural", [
   "Hizmet adında \"4.5G\" geçiyorsa 1; geçmiyor ama \"5G\" geçiyorsa 2; ikisi de geçmiyorsa boş.",
   ("bullets", [
     "Adında 4.5G geçen 103 satır → 1. Adında 5G geçen 158 satır → 2 (\"Sbox Çalıştır 5G ...\" ve \"Superbox Çalıştır 5G Yanında ...\" dahil).",
     "Kalan 139 satır boş: \"Superbox Çalıştır 300 GB / 1 TB / 2 TB LO\" (92), \"Superbox Dijitale Özel ...\" (18), \"N/A\" yazısı (20) ve 9 gerçek #YOK hata hücresi. Bunların 4.5G mi 5G mi olduğu adından belli olmuyor; ekibe sorulacak.",
   ]),
   ("note", "Boş bırakma kararı benim; 0 veya \"Diğer\" istenirse her iki yöntemde de son adımda boş kalan hücrelere Ctrl+Enter ile 0 yazmak yeterli."),
 ]),
 ("3) En önemli tuzak: \"4.5G\" yazısının içinde \"5G\" de geçer", [
   "\"İçerir 5G\" diye filtrelersen ya da *5G* diye ararsan 4.5G satırları da gelir. Bu yüzden iki yöntemde de sıra şöyle: ÖNCE 4.5G'ler 1 yapılır, SONRA 5G'ler 2 yapılır. Filtre yönteminde ikinci filtreye ayrıca \"içermez 4.5G\" koşulu eklenir; Bul ve Değiştir'de ise 4.5G'ler artık \"1\" olduğu için *5G* araması onlara dokunmaz.",
 ]),
 ("A) Filtre + Ctrl+Enter (yaptığım ilk yol)", [
   ("steps", [
     "Filtre bir başlık satırı ister, dosyada başlık yok: 1. satır numarasına sağ tıkla > Ekle. Yeni A1'e \"Hizmet\", B1'e \"Kod\" yaz. Veri artık A2:A401'de.",
     "A1'e tıkla > Veri > Filtre (Ctrl+Shift+L). A1 ve B1'de filtre oku çıkar.",
     "A1'deki ok > Metin Filtreleri > İçerir... > kutuya 4.5G > Tamam. Durum çubuğunda \"400 kayıttan 103 tanesi bulundu\" yazmalı.",
     "Ad Kutusuna (formül çubuğunun solundaki kutu) B2:B401 yaz, Enter. Sonra Alt+; ile seçimi yalnızca görünen hücrelere daralt (Türkçe Q klavyede Alt+Shift+, ; çalışmazsa F5 > Özel... > Yalnızca görünür hücreler > Tamam).",
     "1 yaz ve Enter yerine Ctrl+Enter'a bas. 1 yalnızca görünen 103 hücreye yazılır; gizli satırlara yazılmaz.",
     "A1'deki ok > Metin Filtreleri > İçerir... > üst satıra 5G, ortadaki \"Ve\" seçili, alt satırda \"içermez\" seçip 4.5G > Tamam. 158 satır görünmeli.",
     "Yine Ad Kutusuna B2:B401, Alt+;, 2 yaz, Ctrl+Enter.",
     "Veri > Temizle ile filtreyi kaldır, Veri > Filtre ile filtreyi kapat. İstersen eklediğin başlık satırını sil; B'de 1 / 2 / boş kalır.",
   ]),
   ("note", "B sütunu boş olduğu için Ctrl+Shift+Aşağı ok sayfanın en altına kadar seçer; o yüzden aralığı Ad Kutusuna yazdım. \"Filtre Adımları\" sayfasında hangi satırların hangi filtrede görünür kaldığı işaretli."),
 ]),
 ("B) Bul ve Değiştir (yaptığım ikinci yol)", [
   ("steps", [
     "A sütununu B'ye kopyala: A sütun harfine tıkla, Ctrl+C, B sütun harfine tıkla, Ctrl+V. Orijinal metin A'da kalır.",
     "B sütunu seçiliyken Ctrl+H. Seçenekler >> düğmesine bas, \"Tüm hücre içeriğini eşleştir\" kutusunu işaretle. (Seçim varken \"Tümünü Değiştir\" sadece seçimde çalışır.)",
     "Aranan: *4.5G*   Yeni değer: 1   > Tümünü Değiştir. Excel kaç değiştirme yaptığını bir mesajla söyler; sayı 103 olmalı. Yıldız (*) \"herhangi bir şey\" demek; *4.5G* hücrenin tamamına uyduğu için hücrenin tamamı 1 olur.",
     "Aranan: *5G*   Yeni değer: 2   > Tümünü Değiştir. Bu kez 158 değiştirme olmalı. 4.5G'ler artık 1 olduğu için bu adım onlara dokunmaz.",
     "Kalan metinleri sil: B seçiliyken F5 > Özel... > Sabitler > altındaki kutulardan yalnızca \"Metin\" işaretli kalsın > Tamam > Delete. (Çalıştır / Dijitale Özel satırları ve N/A yazıları gider.)",
     "9 gerçek #YOK hata hücresine Bul/Değiştir adımları dokunmaz (içlerinde 4.5G/5G geçmez): yine F5 > Özel... > Sabitler > yalnızca \"Hatalar\" > Tamam > Delete.",
     "1 ve 2'ler hücrede sağa yaslı (sayı) görünmeli; sola yaslıysa (metin) B'yi seçip Veri > Metni Sütunlara Dönüştür > Son.",
   ]),
   ("note", "Sıra zorunlu: önce *4.5G*, sonra *5G*. Bu yöntem kopyadaki metnin üzerine yazar; Ctrl+Z ile geri alınabilir ama dosyayı kaydedip kapattıktan sonra alınamaz, bu yüzden A'nın kopyası üzerinde çalışılır. \"Bul-Değiştir Adımları\" sayfasında her adımdan sonraki hali var."),
   "Aynı pencerenin bir başka kullanımı (kopya gerektirmez): A sütununu seçip Ctrl+F > Aranan: *4.5G* > Tümünü Bul; alttaki sonuç listesine bir kez tıklayıp Ctrl+A ile bulunan bütün hücreleri seç > Kapat; sonra sağ ok tuşuyla seçimi B sütununa kaydırmak mümkün olmadığı için bu yol B'ye değil, seçili A hücrelerine renk vermek ya da B'ye yazmak yerine A'daki kopyada değiştirmek için kullanılır. Kısacası Tümünü Bul + Ctrl+A, \"eşleşen hücreleri tek seferde seçmenin\" yoludur; ben Bul ve Değiştir'i tercih ettim.",
 ]),
 ("C) Power Query (Veri > Veri Al ve Dönüştür) – veri sık değişiyorsa", [
   ("steps", [
     "A1'e tıkla > Veri > Veri Al ve Dönüştür > Tablodan/Aralıktan. \"Tablo Oluştur\" penceresinde \"Tablom üst bilgi satırı içeriyor\" kutusunun işaretini KALDIR (yoksa ilk hizmet başlık olur, 399 satır kalır) > Tamam. Sütunun adı Sütun1 olur. Dikkat: Excel bu durumda verinin üstüne \"Sütun1\" başlık satırı ekler ve veri A2:A401'e kayar; bu yüzden bu yöntemi dosyanın bir kopyasında yapmak iyi olur.",
     "Sütun Ekle > Koşullu Sütun. Yeni sütun adı: Kod. 1. satır: Sütun1 – içerir – 4.5G – Çıkış 1. \"Yan tümce ekle\": Sütun1 – içerir – 5G – Çıkış 2. \"Aksi halde\" boş (null). Tamam. Sıra: 4.5G üstte.",
     "9 gerçek #YOK hücresi Power Query'ye Error olarak gelir ve Kod sütununda da Error görünür: Kod başlığına sağ tıkla > Hataları Değiştir... > Değer: null > Tamam. (Bu adımı Koşullu Sütun'dan ÖNCE Sütun1 üzerinde yaparsan \"içerir\" koşulu null değerde hata verir; o yüzden sonra.)",
     "Kod sütunu başlığındaki \"ABC 123\" simgesi > Tam Sayı.",
     "Giriş > Kapat ve Yükle > Kapat ve Şuraya Yükle... > Tablo > Var olan çalışma sayfası'nda istediğin hücre > Tamam. Sütun1 + Kod olarak iki sütunlu tablo gelir.",
     "A sütunu değişince Veri > Tümünü Yenile yeterli; adımları tekrar yapmak gerekmez.",
     "Verinin yerinden oynamasını istemiyorsan tablo yerine ad tanımla: A1:A400'ü seç, Ad Kutusuna Hizmetler yaz, Enter. Sonra Veri > Veri Al > Diğer Kaynaklardan > Boş Sorgu > Giriş > Gelişmiş Düzenleyici'ye Kodlar sayfasındaki M kodunu yapıştır (Tablo1 yerine Hizmetler yazılı hali orada). Bu yolda A sütunu A1'de kalır.",
   ]),
   ("note", "Power Query'nin \"içerir\" koşulu büyük/küçük harfe duyarlıdır (\"4.5g\" yakalanmaz). M kodu Kodlar sayfasında. Excel 2010/2013'te Power Query ayrı eklentidir, 2016 ve sonrasında yerleşiktir; bazı kalıcı Excel 2016 sürümlerinde Koşullu Sütun komutu bulunmayabilir, o zaman Özel Sütun ile M kodu yazılır."),
 ]),
 ("D) Denediğim ama önermediğim yollar", [
   ("bullets", [
     "Hızlı Doldurma (Ctrl+E): metinden parça çıkarmak için tasarlanmış; \"içeriyorsa 1, başka şey içeriyorsa 2, yoksa boş\" gibi bir sınıflandırmayı öğrenmiyor, ya \"desen bulamadık\" diyor ya da konuma göre yanlış şeyler üretiyor (\"Sbox Çalıştır 5G\" satırlarında özellikle).",
     "Sıralayıp blok blok elle doldurma: 5G satırları alfabetik sırada tek blok değil; üç ayrı ad grubuna dağılıyor (Sbox..., Superbox 5G..., Superbox Çalıştır 5G Yanında...). Gözden kaçırma riski yüksek.",
     "Koşullu Biçimlendirme + Renge Göre Filtrele: çalışır ama filtre yönteminin uzun hali; \"İçeren Metin 5G\" kuralı 4.5G'yi de boyar, kural sırası ve \"Doğruysa Durdur\" gerekir.",
   ]),
 ]),
 ("E) Kod ile (isteğe bağlı, Kodlar sayfasında)", [
   ("bullets", [
     "Office Script (Excel 365, Otomatikleştir sekmesi): birkaç satırlık betik B sütununa değerleri yazar. İş/okul hesabı ve dosyanın OneDrive/SharePoint'te olması gerekir.",
     "VBA makrosu: Alt+F11 (Insert > Module) ile eklenir, .xlsm olarak kaydedilir. İnternetten inen/e-postayla gelen dosyalarda makrolar varsayılan olarak engellenir; kodu kendi dosyana kendin yapıştırırsan sorun olmaz.",
     "Python (pandas): Excel dışında, dosyayı okuyup yanına değerleri yazar.",
   ]),
 ]),
 ("F) Nasıl kontrol ettim", [
   ("bullets", [
     "İki yöntemin sonucu 400 satırın hepsinde birebir aynı çıktı (Kontrol sayfası).",
     "Sayılar: 103 tane 1, 158 tane 2, 139 boş. Hangi hizmet adına ne yazıldığı Kontrol sayfasında listeli.",
     "Sonuç statiktir: A sütunu değişirse B kendini güncellemez; adımları tekrarlamak (ya da Power Query'de Yenile) gerekir.",
   ]),
 ]),
]

CODES = [
 ("Office Script (Excel 365 > Otomatikleştir > Yeni Betik, kodu yapıştır > Çalıştır)",
  "Sheet1!A1:A400'ü okur, B1:B400'e 1 / 2 / boş yazar (değer olarak). Büyük/küçük harf farkı yok; önce 4.5G'ye bakar; #YOK hücreleri boş kalır.",
  """function main(workbook: ExcelScript.Workbook) {
  const sheet = workbook.getWorksheet("Sheet1");
  if (!sheet) { console.log("Sheet1 adlı sayfa bulunamadı"); return; }
  const values = sheet.getRange("A1:A400").getValues();
  const out: (number | string)[][] = [];
  let bir = 0, iki = 0;
  for (const row of values) {
    const s = String(row[0]).toUpperCase();
    if (s.includes("4.5G")) { out.push([1]); bir++; }        // ÖNCE 4.5G ("4.5G" içinde "5G" geçer)
    else if (s.includes("5G")) { out.push([2]); iki++; }
    else { out.push([""]); }                                  // #YOK, N/A ve diğerleri boş
  }
  sheet.getRange("B1:B400").setValues(out);
  console.log(`1: ${bir}, 2: ${iki}, boş: ${400 - bir - iki}`);
}""",
  "Office Scripts iş/okul hesabıyla Excel 365'te bulunur (Windows'ta sürüm 2210 ve üzeri, Mac ve web); dosya OneDrive ya da SharePoint'te olmalı. Otomatikleştir sekmesi görünmüyorsa lisans ya da kurumsal ayar kapatmış olabilir. Hata hücreleri betiğe \"#N/A\" metni olarak gelir ve boş kalır."),
 ("VBA makrosu (Alt+F11 > Insert > Module > yapıştır > F5; VBA editörü Türkçe Office'te de İngilizcedir; dosyayı .xlsm olarak kaydet)",
  "Aynı mantık: hata hücresi atlanır (IsError), harfe duyarsız karşılaştırma (vbTextCompare), önce 4.5G.",
  """Sub Superbox_Kod_Yaz()
    Dim ws As Worksheet, r As Long, sonSatir As Long
    Dim v As Variant, s As String
    Set ws = ThisWorkbook.Worksheets("Sheet1")
    sonSatir = ws.Cells(ws.Rows.Count, "A").End(xlUp).Row
    For r = 1 To sonSatir
        v = ws.Cells(r, "A").Value
        If IsError(v) Then                      ' gerçek #YOK hücreleri: boş bırak
            ws.Cells(r, "B").ClearContents
        Else
            s = CStr(v)
            If InStr(1, s, "4.5G", vbTextCompare) > 0 Then      ' ÖNCE 4.5G
                ws.Cells(r, "B").Value = 1
            ElseIf InStr(1, s, "5G", vbTextCompare) > 0 Then    ' sonra 5G
                ws.Cells(r, "B").Value = 2
            Else
                ws.Cells(r, "B").ClearContents
            End If
        End If
    Next r
    MsgBox "Bitti: " & Application.WorksheetFunction.CountIf(ws.Columns("B"), 1) & " adet 1, " & _
           Application.WorksheetFunction.CountIf(ws.Columns("B"), 2) & " adet 2"
End Sub""",
  "İnternetten indirilen dosyalarda makrolar varsayılan olarak engellenir (2022'den beri); kodu kendi dosyana kendin yapıştır. .xlsx olarak kaydedersen makro silinir, değerler kalır."),
 ("Power Query M kodu (Gelişmiş Düzenleyici'ye yapıştır; C yönteminin 2-4. adımlarının karşılığı)",
  "Kaynak olarak Tablo1 adlı tablo (Tablodan/Aralıktan yolu) ya da Hizmetler adlı aralık (Ad Kutusu yolu) kullanılabilir; hangisini yaptıysan ilk satırda o adı bırak. Sütun adı konumdan alınır, Sütun1/Column1 fark etmez. Sıra önemli: önce Kod sütunu eklenir, hata hücreleri en son boşa çevrilir.",
  """let
    Kaynak = Excel.CurrentWorkbook(){[Name="Tablo1"]}[Content],        // Ad Kutusu yolunda: [Name="Hizmetler"]
    Hizmet = Table.RenameColumns(Kaynak, {{Table.ColumnNames(Kaynak){0}, "Hizmet"}}),
    Kodlu = Table.AddColumn(Hizmet, "Kod", each
        if Text.Contains(Text.From([Hizmet]), "4.5G") then 1   // ÖNCE 4.5G ("4.5G" içinde "5G" geçer)
        else if Text.Contains(Text.From([Hizmet]), "5G") then 2
        else null,
        Int64.Type),
    // 9 gerçek #YOK hücresi Kod sütununda Error olur; burada boşa (null) çevrilir
    HataYok = Table.ReplaceErrorValues(Kodlu, {{"Kod", null}})
in
    HataYok""",
  "Text.Contains büyük/küçük harfe duyarlıdır; gerekirse Text.Contains(Text.From([Hizmet]), \"4.5G\", Comparer.OrdinalIgnoreCase). Hata hücrelerini Koşullu Sütun'dan önce null yaparsan Text.Contains(null, ...) null döndürür ve \"if null then\" hata verir; bu yüzden hata temizliği en sonda."),
 ("Python (pandas + openpyxl): dosyayı okur, kopyasına değerleri yazar",
  "Orijinal dosyaya dokunmaz; sonuc_formulsuz.xlsx üretir. Ekranda 1: 103 / 2: 158 / boş: 139 görünür.",
  """import pandas as pd
import numpy as np
import openpyxl, shutil

kaynak = "4.5g_5g_tg_080726.xlsx"          # kendi dosya yolunu yaz
hedef = "sonuc_formulsuz.xlsx"
df = pd.read_excel(kaynak, sheet_name="Sheet1", header=None, names=["Hizmet"], keep_default_na=False)
metin = df["Hizmet"].astype(str).str.upper()
kod = np.select([metin.str.contains("4.5G", regex=False),     # 1. ÖNCE 4.5G
                 metin.str.contains("5G",   regex=False)],    # 2. sonra 5G
                [1, 2], default=0)

shutil.copy(kaynak, hedef)                  # A sütunu olduğu gibi kalsın (hata hücreleri dahil)
wb = openpyxl.load_workbook(hedef); ws = wb["Sheet1"]
for i, k in enumerate(kod, start=1):
    if k: ws.cell(i, 2, int(k))             # değer yazar, formül değil
wb.save(hedef)
print("1:", (kod == 1).sum(), "2:", (kod == 2).sum(), "boş:", (kod == 0).sum())""",
  "keep_default_na=False şart: pandas \"N/A\" yazısını kendiliğinden boş yapar, sayımlar şaşar."),
]
