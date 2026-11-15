# Aşama 0 — Fizibilite ve ölçüm

## 1. Araç durumu (2026-11-15, bulut oturumu)

| Araç | Durum | Not |
|---|---|---|
| Bilgisayar kontrolü (computer use) | **YOK** | Araç listesinde ne `mcp__computer-use__*` ne `mcp__remote-devices__computer_*` ne de açma aracı var. Mac'e bağlı klasör de yok. |
| Mac'te dosya okuma/yazma | **YOK** | Oturum bulut konteynerinde (Linux). EU4 kurulum dosyaları okunamıyor. |
| Dosya okuma/yazma (konteyner) | Var | Depo: `eu4-mac/`; kalıcılık için commit + push şart. |
| Web araması | Kısıtlı | WebSearch çalışıyor ama yalnızca özet veriyor. eu4.paradoxwikis.com, forum.paradoxplaza.com, reddit, steamcommunity engelli (proxy 403). Yalnızca GitHub ve paket kayıtları açık. |
| Alt ajanlar | Var | Araştırmada kullanılabilir; oyunu aynı anda tek ajan kontrol eder. |

**Sonuç:** Bu oturumdan oyunu oynamak ya da ölçmek mümkün değil. Bunun sebebi yavaşlık değil,
bağlantının olmaması.

## 2. Önerilen kurulum: Mac'te yerel oturum

Tek hamlede üç engeli de kaldırır: ekran kontrolü, oyun dosyaları, internet (Mac'in kendi ağı).
Ekran kontrolü bulut→Mac yerine doğrudan Mac'te çalışacağından her eylem döngüsü de daha kısa olur.
Hız bu maçın asıl sorunu olduğu için bu fark önemli.

1. Claude masaüstü uygulaması → Settings → This computer → **Computer use: açık**.
   macOS izin isterse Claude'a **Ekran Kaydı** ve **Erişilebilirlik** izni ver.
2. Dosyaları Mac'e indir (Terminal gerekmez): tarayıcıda
   https://github.com/muratekrm-crypto/coding-experiments/tree/claude/cool-davinci-q9fzwl →
   yeşil **Code** → **Download ZIP** → ZIP'i aç → çıkan klasörü Belgeler'e taşı.
3. Claude uygulamasında o klasörde **yerel** (Local) bir Claude Code oturumu başlat ve şunu yaz:
   "eu4-mac/DURUM.md'yi oku ve kaldığın yerden devam et."
4. Ben EU4 ve onu başlatan uygulama (Steam ve/veya Paradox Launcher) için erişim isteyeceğim; onayla.

Alternatif (daha yavaş): bu bulut oturumunu Mac'e bağlamak (Computer use açıkken uygulamanın
+ menüsündeki Devices). Her eylem bulut↔Mac arasında gidip geleceği için önermiyorum.

## 3. Mac sistem ayarları (maç ve provalar için)

- Güç: adaptör takılı. System Settings → Lock Screen / Displays / Energy: ekran kapanmasın,
  otomatik uyku olmasın (oyun oturumu süresince).
- Odak modu: **Do Not Disturb** açık. Bildirim balonları ekran görüntüsünü ve tıklamayı bozar.
- Ekran koruyucu kapalı; tek monitör (ya da EU4'ün hangi monitörde olduğunu bana söyle).
- Maç sırasında fareye ve klavyeye dokunmamak (zaten planlandı).

## 4. Ölçüm protokolü (Mac bağlanınca ilk iş)

Her ölçümde gerçek zaman `date +%s` (Bash) ile, oyun zamanı ekrandaki tarihle alınır.

1. **Sürüm**: ana menü ve kurulum klasöründeki `launcher-settings.json` (`rawVersion`).
2. **Okunabilirlik**: tek kişilik oyun aç. Üst çubuk (tarih, altın, manpower), ledger tablosu,
   tooltip metni okunuyor mu? Okunmuyorsa sırasıyla şunları dene: daha düşük oyun çözünürlüğü,
   pencere/borderless modu, (varsa) UI ölçeği. Hedef: ekran görüntüsünde 1. seferde hatasız okuma.
3. **Girdi testleri**: sol tık (eyalet seçimi), sağ tık (ordu hareketi), sürükleme (kutu seçimi),
   kısayollar (Space, F-tuşları, harf kısayolları). Klavye düzeni Türkçe olabilir; her kısayolu
   tek tek doğrula.
4. **Hız 4 süresi**: T0'da tarihi oku, 120 sn sonra tekrar oku → gün/sn. 1444'te ve ileri bir
   kayıtta (ör. 1600+) tekrarla (oyun ilerledikçe yavaşlar).
5. **Eylem döngüsü**: (a) yalnız ekran görüntüsü, (b) ekran görüntüsü + tek tık, (c) karar verme
   dahil tam döngü. Her biri 10 tekrar. Sonucu oyun günü olarak yaz.
6. **Toplu eylem**: Space → 5 tık → Space dizisini tek toplu çağrıda gönder; `duraklatma.sh basla`
   ve `bitir` ile süreyi ölç. 15 sn ve 60 sn pencerelere kaç eylem sığıyor, bul.
7. **Çalışma biçimi karşılaştırması**: ekran görüntüsü-tık döngüsü / önceden hesaplanmış
   koordinatlarla toplu eylem / kısayol ağırlıklı. En hızlı ve güvenilir olanı seç.
8. **Model ayarı**: aynı döngüyü farklı düşünme seviyeleri ve hızlı mod ile ölç; isabet kaybını not et.

Sonuçlar → DURUM.md "Ölçümler" bölümüne.

## 5. Ön değerlendirme (ölçülmedi, tahmin)

- Kullanıcının verdiği değer: hız 4'te ≈ 1 oyun yılı/dk, yani ≈ 0,16 sn/gün ve ≈ 5 sn/ay.
- Ekran görüntüsü + karar + tık döngüsü tipik olarak 5–15 sn sürer, yani her döngü ≈ 1–3 oyun ayı.
  Muharebe mikro yönetimi imkânsız; makro oyun (bina, diplomasi, ordu hedefi, kuşatma) mümkün.
- Duraklatma payı (bütçelerle): 5 dakikada ≈ 5 mini (≈ 35 sn) + 2,5 kısa (≈ 27 sn) + 1 uzun (≈ 50 sn)
  ≈ 110 sn kullanılabilir; yani her 5 dakikalık akışa ≈ 1,8 dakikalık durgun çalışma süresi.
  Bu sürenin işe yaraması için listenin oyun akarken önceden hazırlanmış olması gerekir.
- Kesin sayılar ölçümden sonra.
