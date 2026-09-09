# -*- coding: utf-8 -*-
from methods import METHODS
NM=len(METHODS)
TITLE = "Superbox hizmetlerini kodlama: 4.5G = 1, 5G = 2 (çalışma notları)"

SECTIONS = [
 ("1) Görev", [
   "Sheet1'deki 400 hizmet adının yanına, hizmet 4.5G ise 1, 5G ise 2 yazılması istendi.",
   "Cevap Sheet1 sayfasının B sütununda (tek bir formül, 400 satıra kopyalanmış). Diğer sayfalar aynı işi yapan farklı yolları, yanlış giden yolları ve kontrolleri gösteriyor.",
   ("bullets", [
     "Sheet1: veri + B sütununda kod (asıl teslim).",
     f"Formüller: aynı sonucu üreten {NM} farklı formül yan yana (6 grupta), altta sayım ve \"1. yöntemle aynı mı?\" kontrolü.",
     "Tuzaklar: ilk bakışta doğru görünen ama yanlış sonuç veren 5 formül, farkları kırmızı işaretli.",
     "Tablo: hizmet adı -> kod eşleştirme tablosu, anahtar kelime tablosu ve kodu belirsiz olanların listesi.",
     "Formülsüz Yöntemler: Filtre, Bul ve Değiştir, Power Query, Hızlı Doldurma, sıralama, VBA, Python ile adım adım.",
     "Değerler: formülsüz, sadece değer olarak sonuç.",
   ]),
 ]),
 ("2) Veriye bakarken fark ettiklerim", [
   "400 satır, başlık satırı yok, tek sütun. 23 farklı değer var: 21 hizmet adı, \"N/A\" yazısı ve #YOK hata hücresi (aşağıdaki tabloda hepsi listeli).",
   "Adında \"4.5G\" geçen 103 satır, \"5G\" geçen 158 satır var. Kalan 139 satırda ikisi de geçmiyor.",
   ("bullets", [
     "20 hücrede \"N/A\" yazısı var (metin olarak).",
     "9 hücrede gerçek #YOK hatası var (metin değil, hata değeri). Bunlar formülleri bozabiliyor; aşağıda anlatıyorum.",
     "\"Sbox Çalıştır 5G 2TB LO\" gibi satırlarda hizmet adı \"Superbox\" yerine \"Sbox\" ile başlıyor ve 5G kelimesi farklı bir konumda.",
     "\"Superbox Çalıştır 300 GB LO\" ve \"Superbox Dijitale Özel ...\" adlarında teknoloji (4.5G/5G) bilgisi hiç yok.",
   ]),
 ]),
 ("3) Uyguladığım kural", [
   "Hizmet adında \"4.5G\" geçiyorsa 1; geçmiyor ama \"5G\" geçiyorsa 2; ikisi de geçmiyorsa hücreyi boş bıraktım.",
   ("note", "Boş bırakma kararı benim: görevde \"diğerleri için ne yazılsın\" söylenmedi. 0 veya \"Diğer\" istenirse formüldeki son \"\" yerine 0 ya da \"Diğer\" yazmak yeterli ({#F17}. yöntem zaten 0 yazıyor)."),
 ]),
 ("4) Tuzaklar (Tuzaklar sayfasında satır satır görülebilir)", [
   ("bullets", [
     "\"4.5G\" yazısının içinde \"5G\" de geçer. Önce 5G'ye bakan bir formül bütün 4.5G satırlarını 2 yapar. Çözüm: önce 4.5G'yi kontrol etmek, başında boşluk olan \" 5G\" aramak, 4.5G'yi YERİNEKOY ile silmek ya da \"içerir 5G ve içermez 4.5G\" demek.",
     "Gerçek #YOK hata hücreleri: A1=\"\" ya da UZUNLUK(A1) gibi hücreye doğrudan dokunan ifadeler hatayı formüle taşır. MBUL hata hücresinde hata döndürür ama zaten \"bulunamadı\" için hata bekleyen ESAYIYSA/EHATALIYSA sarmalı bunu YANLIŞ olarak değerlendirir; EĞERSAY ise hata hücresi için 0 döndürür. UZUNLUK gibi çıplak kullanılan fonksiyonlar EĞERHATA ile sarılmalı.",
     "Konuma göre okumak (PARÇAAL ile sabit 10. karakter) çoğu satırda çalışır ama \"Sbox Çalıştır 5G ...\" satırlarını kaçırır. Kelimeyi aramak (MBUL/EĞERSAY) konumdan bağımsızdır.",
     "EHATA (ISERR) ile EHATALIYSA (ISERROR) farklıdır: EHATA #YOK'u hata saymaz, bu yüzden 9 hata hücresine 1 yazdırır.",
   ]),
 ]),
 ("5) Belirsiz kalanlar (ekibe sorulacak)", [
   "Aşağıdaki adlarda 4.5G/5G bilgisi yok, bu yüzden boş kaldılar (toplam 139 satır):",
   ("bullets", [
     "Superbox Çalıştır 300 GB LO (72), Superbox Çalıştır 1 TB LO (19), Superbox Çalıştır 2 TB LO (1)",
     "Superbox Dijitale Özel 300 GB (12), 1 TB (4), 2 TB (1), 100 GB (1)",
     "N/A (20) ve #YOK hata hücreleri (9)",
   ]),
   "Not: \"Superbox Çalıştır 5G Yanında 250 GB LO\" ve \"Sbox Çalıştır 5G ...\" adında 5G geçtiği için 2 aldı.",
   ("note", "Bu hizmetlerin gerçekte 4.5G mi 5G mi olduğunu bilen biri varsa, en kolay yol Tablo sayfasındaki üst tabloya satır eklemek ({#F11}. yöntem) ya da formüldeki anahtar kelimeleri genişletmek."),
 ]),
 ("6) Dosyayı kullanma", [
   ("bullets", [
     "Sheet1 B sütunundaki formülü yeni satırlara uygulamak için B400'ün sağ alt köşesinden aşağı sürüklemek yeterli.",
     "Formüller İngilizce isimlerle kayıtlı; Türkçe Excel açınca otomatik olarak EĞER, MBUL, EĞERSAY... şeklinde görünür. Ayraçlar da (; ve dizi ayracı) Excel diline göre kendiliğinden değişir.",
     "Dosyayı açtıktan sonra bir kez Kaydet (Ctrl+S) yapmak yeterli; Excel bütün formülleri yeniden hesaplayıp kaydeder.",
     "Bütün sütunlar 400 satırda tek tek karşılaştırıldı (Formüller sayfasının altındaki KONTROL satırları ve Tuzaklar sayfasının altındaki sayımlar); sonuçlar ayrıca LibreOffice Calc ile de hesaplanıp aynı çıktı.",
   ]),
 ]),
]

TAIL_SECTIONS = [
 ("Kontrol", [
   f"Formüller sayfasının en altında her sütun için 1 sayısı, 2 sayısı ve boş sayısı hesaplanıyor: 103 / 158 / 139. Bir de her sütunun 1. yöntemle birebir aynı olup olmadığı kontrol ediliyor ({{#F17}}. yöntem hariç hepsi EVET).",
   "Tuzaklar sayfasının altında yanlış formüllerin kaç satırda doğru sütundan saptığı hesaplanıyor: 103, 18, 9, 9, 9.",
 ]),
 ("Excel 365 ile denenebilecek ama burada test edilemeyen fikirler", [
   "Aşağıdaki formüller yalnızca Excel 365'te çalışır; bu dosyada 400 satırda doğrulamadım, mantıkları yukarıdaki eski-fonksiyon karşılıklarıyla aynıdır. Sunmadan önce mutlaka kendi Excel'inde dene.",
   ("bullets", [
     "Tek formülle bütün sütun (dökülen dizi): =MAP(A1:A400;LAMBDA(x;EĞER(ESAYIYSA(MBUL(\"4.5G\";x));1;EĞER(ESAYIYSA(MBUL(\"5G\";x));2;\"\")))) - B1'e yazılır, kendisi 400 satıra dökülür.",
     "Düzenli ifade (2024 sonrası Excel 365, İngilizce adı REGEXTEST; Türkçe adı için Formüller > İşlev Ekle penceresine bak): =EĞER(REGEXTEST(A1;\"4\\.5G\");1;EĞER(REGEXTEST(A1;\"\\b5G\");2;\"\")) - \\b kelime sınırı sayesinde \"25GB\" gibi metinler 5G sayılmaz.",
     "LET ile okunaklı yazım: =LET(m;A1;EĞER(ESAYIYSA(MBUL(\"4.5G\";m));1;EĞER(ESAYIYSA(MBUL(\"5G\";m));2;\"\"))) - aynı mantık, hücre adı bir kez tanımlanır.",
     "ÖNCEKİMETİN/SONRAKİMETİN (TEXTBEFORE/TEXTAFTER) ve METİNBÖL (TEXTSPLIT) ile kelimeyi ayırıp tam kelime eşleştirme; ÇAPRAZARA (XLOOKUP) ile joker eşleştirme modu (eşleştirme_modu 2).",
   ]),
 ]),
 ("Küçük dersler", [
   ("bullets", [
     "MBUL harfe duyarsız, BUL harfe duyarlı. YERİNEKOY, ÖZDEŞ ve Power Query'deki Text.Contains de harfe duyarlı.",
     "Joker karakter (*, ?) EĞERSAY, ÇOKEĞERSAY, KAÇINCI, DÜŞEYARA, MBUL ve Bul/Değiştir'de çalışır; BUL'da çalışmaz (orada * normal karakterdir).",
     "EĞERSAY hata hücresi için 0 döndürür; MBUL hata döndürür ama ESAYIYSA/EHATALIYSA bunu YANLIŞ sayar. Hücreye çıplak dokunan ifadeler (UZUNLUK, =\"\" karşılaştırması) EĞERHATA ister.",
     "ÇOKEĞER, İLKEŞLEŞEN ve TOPLAMA gibi yeni fonksiyonlar dosyanın içinde _xlfn. ön ekiyle saklanır; Excel'de yazarken bu ön ek yazılmaz.",
     "Dizi sabitinin ({...}) içindeki ayraçlar Excel'in diline ve bölge ayarına bağlıdır; Türkçe için kaynaklar \\ ve ; karakterlerinin hangisinin sütun, hangisinin satır ayracı olduğu konusunda farklı şeyler söylüyor. En güvenlisi dosyadaki hücreye tıklayıp Excel'in gösterdiği yazımı kullanmak.",
     "Türkçe Excel'de ondalık ayracı virgül olduğu için \"4.5\" metnini sayıya çevirmeye çalışmak (SAYIYAÇEVİR) beklenen 4,5 sayısını vermez (hata ya da tarih olarak yorumlanabilir); bu yüzden hep metin olarak karşılaştırdım.",
   ]),
 ]),
 ("Hangi yöntemi sunmalıyım?", [
   ("bullets", [
     "Ana çözüm: {#F01}. yöntem (EĞER + ESAYIYSA + MBUL). Herkesin bildiği fonksiyonlar, kolay anlatılır.",
     "En kısa: {#F03}. yöntem (EĞERSAY ile joker) veya {#N05}. yöntem (5G kapısı, 4.5G çıkarması).",
     "Tuzağı en açık gösteren: {#N01}. yöntem (4.5G'yi silip bakmak) ve {#C06}. yöntem (içerir 5G, içermez 4.5G).",
     "İş yerinde sürdürülebilir: {#F11}. yöntem (DÜŞEYARA + tablo). Yeni hizmet gelince formül değil tablo güncellenir.",
     "Kontrol edilebilir ara sonuç: {#C07}. yöntem (yardımcı sütun).",
     "Yeni Excel varsa: {#F05}. yöntem (ÇOKEĞER), iç içe EĞER'den daha okunaklı.",
     "Formülsüz: Filtre + Ctrl+Enter (hızlı, tek seferlik) veya Power Query (tekrarlanan işler için).",
   ]),
 ]),
]

NO_FORMULA_INTRO = "Adımlar Türkçe Excel (Microsoft 365) menü adlarıyla yazıldı; her yöntemin karar mantığı 400 satırda kontrol edildi (103 / 158 / 139). Sonuçlar formül değil değer olur: veri değişirse adımlar tekrarlanır (Power Query hariç: orada Yenile yeter)."

# (heading, steps, caveat, code)
NO_FORMULA = [
 ("A) Filtre + Ctrl+Enter (en hızlı elle yöntem)", [
   "1. Filtre bir başlık satırı ister; dosyada başlık yok. 1. satır numarasına sağ tıkla > Ekle. Yeni A1'e \"Hizmet\", B1'e \"Kod\" yaz. Veri artık A2:A401'de.",
   "2. A1'e tıkla, Veri > Filtre (Ctrl+Shift+L). A1'de filtre oku çıkar.",
   "3. A1'deki oka tıkla > Metin Filtreleri > İçerir... > kutuya 4.5G yaz > Tamam. Durum çubuğunda \"400 kayıttan 103 tanesi bulundu\" görünmeli.",
   "4. Ad Kutusuna (formül çubuğunun solundaki kutu) B2:B401 yazıp Enter'a bas; Alt+; ile seçimi yalnızca görünen hücrelere daralt, 1 yaz ve Enter yerine Ctrl+Enter'a bas. 1 sadece görünen (filtrelenmiş) hücrelere yazılır. (B sütunu boş olduğu için Ctrl+Shift+Aşağı ok sayfanın en altına kadar seçer; onu kullanma.)",
   "5. A1'deki ok > Metin Filtreleri > İçerir... > üst satıra 5G, ortadaki \"Ve\" seçili, alt satırda \"içermez\" seçip 4.5G > Tamam. 158 satır görünmeli.",
   "6. Ad Kutusuna yine B2:B401 yaz, Alt+; ile görünenlere daralt, 2 yaz, Ctrl+Enter.",
   "7. Veri > Temizle ile filtreyi kaldır. Kontrol için boş bir hücreye =EĞERSAY(B:B;1) -> 103 ve =EĞERSAY(B:B;2) -> 158 yaz. Eklediğin başlık satırını istemiyorsan sil.",
 ], "\"İçerir 5G\" filtresi TEK BAŞINA 4.5G satırlarını da getirir (\"4.5G\" içinde \"5G\" geçer); ya önce 4.5G'yi doldur ya da 5G adımına \"içermez 4.5G\" koşulunu ekle. N/A yazıları ve #YOK hatalı satırlar hiçbir filtreye uymadığı için kendiliğinden boş kalır. Sonuç statiktir: A değişirse B kendini güncellemez. Bu adımlar {#C06}. yöntemin (ÇOKEĞERSAY) elle yapılmış halidir.", ""),
 ("B) Bul ve Değiştir (Ctrl+H) ile joker karakter", [
   "1. A sütununu B'ye kopyala (A sütun harfine tıkla, Ctrl+C, B sütun harfine tıkla, Ctrl+V). Orijinal metin A'da kalsın.",
   "2. B sütunu seçili kalsın: seçim varken \"Tümünü Değiştir\" sadece seçimde çalışır; seçimi kaldırırsan A sütunu da değişir.",
   "3. Ctrl+H > Seçenekler >> > \"Tüm hücre içeriğini eşleştir\" kutusunu işaretle. Aranan: *4.5G*  Yeni değer: 1 > Tümünü Değiştir. \"103 değiştirme yapıldı\" mesajı gelmeli. (* jokeri \"herhangi bir şey\" demektir; *4.5G* hücrenin tamamına uyduğu için hücrenin tamamı 1 olur.)",
   "4. Aranan: *5G*  Yeni değer: 2 > Tümünü Değiştir. 158 değiştirme. 4.5G satırları artık \"1\" olduğu için bu adımda etkilenmez.",
   "5. Önce 1 ve 2'lerin hücrede sağa yaslı (sayı) olduğuna bak; sola yaslıysa (metin) B sütununu seçip Veri > Metni Sütunlara Dönüştür > Son ile sayıya çevir.",
   "6. Kalan metinleri temizle: B seçiliyken F5 > Özel... > Sabitler > altındaki kutulardan sadece \"Metin\" işaretli kalsın > Tamam > Delete. (130 metin hücresi: Çalıştır/Dijitale Özel satırları ve N/A yazıları.)",
   "7. 9 gerçek #YOK hata hücresi Bul/Değiştir ile değişmez: yine F5 > Özel... > Sabitler > sadece \"Hatalar\" > Tamam > Delete.",
   "8. Kontrol: =EĞERSAY(B:B;1) -> 103, =EĞERSAY(B:B;2) -> 158, =BAĞ_DEĞ_SAY(B:B) -> 261.",
 ], "Sıra zorunlu: önce *4.5G*, sonra *5G*. Ters yapılırsa 103 tane 4.5G satırı 2 olur. Bu yöntem orijinal metni bozar (geri alınamaz), bu yüzden mutlaka kopya sütunda çalış.", ""),
 ("C) Power Query (Veri > Veri Al ve Dönüştür) ile Koşullu Sütun", [
   "1. A1'e tıkla. Veri > Veri Al ve Dönüştür > Tablodan/Aralıktan (eski sürümlerde grup adı \"Al ve Dönüştür\", komut \"Tablodan\").",
   "2. \"Tablo Oluştur\" penceresinde aralık $A$1:$A$400 olmalı. \"Tablom üst bilgi satırı içeriyor\" kutusunun İŞARETİNİ KALDIR; yoksa A1'deki \"Superbox 4.5G 300 GB\" başlık olur ve 399 satır kalır. Tamam. Power Query Düzenleyicisi açılır; sütunun adı Sütun1 olur.",
   "3. 9 gerçek #YOK hücresi Power Query'ye \"Error\" olarak gelir. Sütun1 başlığına sağ tıkla > Hataları Değiştir... > Değer: null > Tamam. (Yapmazsan koşullu sütun o 9 satırda hata verir.)",
   "4. Sütun Ekle > Koşullu Sütun. Yeni sütun adı: Kod. 1. satır: Sütun1 - içerir - 4.5G - Çıktı 1. \"Yan tümce ekle\": Sütun1 - içerir - 5G - Çıktı 2. \"Aksi halde\" boş kalsın (null). Tamam. Sıra: 4.5G üstte.",
   "5. Kod sütunu başlığındaki \"ABC 123\" simgesine tıkla > Tam Sayı.",
   "6. Giriş > Kapat ve Yükle > Kapat ve Şuraya Yükle... > Tablo > Varolan çalışma sayfası, =$C$1 (veya yeni sayfa) > Yükle. Sütun1 + Kod olarak iki sütunlu tablo gelir.",
   "7. A sütunu değişirse Veri > Tümünü Yenile ile sonuç kendini günceller.",
   "Gelişmiş Düzenleyici'de 3-5. adımların M kodu karşılığı:",
 ], "Text.Contains büyük/küçük harfe DUYARLIDIR (\"4.5g\" yakalanmaz); gerekiyorsa Text.Contains([Sütun1]; \"4.5G\"; Comparer.OrdinalIgnoreCase). Sonuç doğrudan B sütununa değil, ayrı bir sorgu tablosuna gelir. Excel 2010/2013'te Power Query ayrı eklentidir, 2016 ve sonrasında yerleşiktir.",
 """let
    Kaynak = Excel.CurrentWorkbook(){[Name="Tablo1"]}[Content],
    // 9 gerçek #YOK hücresi Power Query'ye Error olarak gelir; önce null yap
    HataYok = Table.ReplaceErrorValues(Kaynak, {{"Sütun1", null}}),
    Metin = Table.TransformColumnTypes(HataYok, {{"Sütun1", type text}}),
    Kodlu = Table.AddColumn(Metin, "Kod", each
        if [Sütun1] = null then null
        else if Text.Contains([Sütun1], "4.5G") then 1   // ÖNCE 4.5G ("4.5G" içinde "5G" geçer)
        else if Text.Contains([Sütun1], "5G") then 2
        else null,
        Int64.Type)
in
    Kodlu"""),
 ("D) Hızlı Doldurma (Ctrl+E) - neden bu iş için güvenilmez", [
   "1. B1'e (A1 4.5G olduğu için) 1, B2'ye (5G) 2 yazıp B3'te Ctrl+E'ye basmak akla gelebilir.",
   "2. Ya \"desen bulamadık\" uyarısı gelir ya da Excel konuma dayalı bir şey uydurur: örneğin \"Superbox \" sonrasındaki karakteri çeker (4 / 5), \"Sbox Çalıştır 5G\" satırlarında ise \"Ç\" gibi anlamsız sonuçlar verir. Boş kalması gereken satırlar için örnek de verilemez.",
   "3. İşe yarayan kullanım: B1'e 4.5G, B2'ye 5G yazıp Ctrl+E ile her satırdan teknoloji kelimesini çıkarmak, sonra Bul ve Değiştir ile 4.5G -> 1, 5G -> 2 yapmak. Yine de \"Sbox\" ve boş kalması gereken satırlar mutlaka kontrol edilmeli.",
 ], "Hızlı Doldurma metinden parça çıkarma/birleştirme (ad-soyad ayırma gibi) içindir; \"içeriyorsa 1, başka şey içeriyorsa 2, yoksa boş\" gibi kategori eşlemesi için tasarlanmamıştır. Sonucu her zaman filtreyle kontrol et.", ""),
 ("E) Sıralayıp elle blok doldurma - neden riskli", [
   "1. Orijinal sırayı geri alabilmek için B1'e 1, B2'ye 2 yaz; B1:B2'yi seç, doldurma tutamacına çift tıkla -> 1..400 sıra numarası.",
   "2. A1:B400'ü seç, Veri > Sırala. \"Verilerimde üst bilgi var\" işaretini KALDIR. Sütun A, A'dan Z'ye > Tamam.",
   "3. Sıralı listede bloklar: N/A (20, boş) | Sbox Çalıştır 5G ... (7 -> 2) | Superbox 4.5G ... (103 -> 1) | Superbox 5G Evinde/Yanında ... (149 -> 2) | Superbox Çalıştır ... (94: içinde \"Çalıştır 5G Yanında\" 2 satır -> 2, diğerleri boş) | Superbox Dijitale Özel ... (18, boş) | #YOK en altta (9, boş).",
   "4. C sütununda her bloğun ilk hücresine 1 veya 2 yaz, blok sonuna kadar doldur: doldurma tutamacını Ctrl'siz sürükle (Ctrl basılıyken sürüklersen 1, 2, 3 ... diye artar) ya da bloğu seçip Ctrl+D. Boş bloklara dokunma.",
   "5. A1:C400'ü seç, Veri > Sırala > Sütun B, Küçükten Büyüğe. Orijinal sıra geri gelir; B'yi sil, C kodun olur. Kontrol: EĞERSAY ile 103 / 158.",
 ], "5G satırları alfabetik sırada TEK BLOK DEĞİL, üç ayrı adadır (Sbox ... en üstte, Superbox 5G ... ortada, Superbox Çalıştır 5G Yanında ... Çalıştır bloğunun içinde). \"4.5G'ler bir blok, 5G'ler bir blok\" diye iki sürükleme yaparsan 9 satır yanlış kalır. 400 satır için Filtre yöntemi (A) çok daha güvenli.", ""),
 ("F) VBA makrosu (Alt+F11 > Ekle > Modül, sonra F5)", [
   "1. Alt+F11 ile Visual Basic düzenleyicisini aç (Geliştirici sekmesi yoksa: Dosya > Seçenekler > Şeridi Özelleştir > Geliştirici).",
   "2. Soldaki proje ağacında dosyana sağ tıkla > Ekle > Modül; aşağıdaki kodu yapıştır. Sayfa adı Sheet1 değilse Worksheets(\"Sheet1\") kısmını düzelt.",
   "3. İmleç kodun içindeyken F5 (veya Excel'e dön, Alt+F8 > Superbox_Kod_Yaz > Çalıştır). Mesaj kutusunda \"103 adet 1, 158 adet 2\" görünmeli; B sütununa değerler (formül değil) yazılır.",
   "4. Kaydederken Dosya > Farklı Kaydet > \"Excel Makro İçerebilen Çalışma Kitabı (*.xlsm)\"; .xlsx olarak kaydedersen makro silinir (değerler kalır).",
 ], "If sırası önemli: önce 4.5G. IsError kontrolü şart: 9 gerçek #YOK hücresinde CStr(v) \"Tür uyuşmazlığı\" hatası verir ve makro 87. satırda durur. vbTextCompare büyük/küçük harfi eşitler. İş yerinde makro politikası olabilir.",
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
End Sub"""),
 ("G) Python (pandas) ile", [
   "1. Python 3 kurulu olsun: pip install pandas openpyxl numpy",
   "2. Aşağıdaki kodu superbox_kod.py olarak kaydet, dosya yolunu düzelt, komut satırında python superbox_kod.py çalıştır. Ekranda 1: 103 / 2: 158 / boş: 139 görünür ve sonuc_pandas.xlsx oluşur (A: metin, B: kod). Orijinal dosyaya dokunulmaz.",
   "3. Sonucu formülsüz istiyorsan bu dosyadaki B sütununu kopyalayıp asıl dosyaya yapıştır.",
 ], "header=None şart, yoksa A1 başlık sayılır ve 399 satır kalır. keep_default_na=False koy: pandas \"N/A\" YAZISINI kendiliğinden boş (NaN) yapar; sonuç yine boş olur ama sayımlar şaşar. Gerçek #YOK hata hücreleri pandas'a hata yazısı (metin) olarak gelir ve kod almaz. Bu kod gerçek dosya üzerinde çalıştırıldı: 103 / 158 / 139.",
 """import pandas as pd
import numpy as np

dosya = "4.5g_5g_tg_080726.xlsx"   # kendi dosya yolunu yaz
df = pd.read_excel(dosya, sheet_name="Sheet1", header=None, names=["Hizmet"], keep_default_na=False)
metin = df["Hizmet"].astype(str)

kosullar = [
    metin.str.contains("4.5G", regex=False),   # 1. ÖNCE 4.5G (çünkü "4.5G" içinde "5G" geçer)
    metin.str.contains("5G",   regex=False),   # 2. sonra 5G
]
df["Kod"] = np.select(kosullar, [1, 2], default=None)   # ikisi de değilse boş

print("1 :", (df["Kod"] == 1).sum())
print("2 :", (df["Kod"] == 2).sum())
print("boş:", df["Kod"].isna().sum())
df.to_excel("sonuc_pandas.xlsx", index=False)"""),
 ("H) Kendi başına çalışmayanlar: PivotTable, Koşullu Biçimlendirme, Metni Sütunlara Dönüştür", [
   "1. PivotTable (Ekle > PivotTable, Satırlar: Hizmet, Değerler: Sayı) 23 farklı adı ve adetlerini özetler; satır başına 1/2 üretmez. Ama hangi adların var olduğunu görmek için iyi bir ilk adımdır.",
   "2. Koşullu Biçimlendirme (Giriş > Koşullu Biçimlendirme > Hücre Kurallarını Vurgula > İçeren Metin: 4.5G kırmızı, 5G yeşil) sadece boyar. \"İçeren Metin 5G\" kuralı 4.5G hücrelerini de boyar; kural sırası ve \"Doğruysa Durdur\" gerekir.",
   "3. Melez yol: renkler doğruysa Filtre > Renge Göre Filtrele ile kırmızıları gösterip B'ye 1, yeşilleri gösterip 2 yazmak (Ctrl+Enter) işe yarar; sonuç yine statiktir.",
   "4. Metni Sütunlara Dönüştür (ayırıcı boşluk) 4.5G/5G parçasını Superbox satırlarında 2., \"Sbox Çalıştır 5G\" satırlarında 3. sütuna düşürür; tek sütunda toplanmaz, sonradan yine eşleme gerekir.",
 ], "", ""),
]
