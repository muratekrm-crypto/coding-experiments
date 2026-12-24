# Kombin Ustası

Kıyafetlerini ve saatlerini bir kez sayarsın, sonra "kombin yap: şık" demen yeter. İki hâli var:

- **Uygulama:** [uygulama/](uygulama/). claude.ai'de açılan bir sayfa. Sende olanı katalogdan seçersin; dolabını saklar, kombini gerçekçi resimlerle gösterir.
- **Prompt:** [kombin-promptu.md](kombin-promptu.md). Claude ya da ChatGPT'ye yapıştırılan tek bir Türkçe metin.

## Uygulama

- **Fotoğrafsız ekleme:** 73 kıyafet, ayakkabı ve aksesuar türü vardır (kazak, hoodie, sweatshirt, gömlek, kot…). Türünü bul; modelini, rengini, desenini, desen stilini ve kumaşını seç, dolabına as. 267 model, 56 desen stili vardır. İsteyen yazarak, sesle ya da fotoğrafla da ekler.
- **Saatler:** 59 bilinen model hazırdır; kasa, kadran, bezel ve kayış seçilerek başka saat de kurulur. Akrep ve yelkovan o anki zamanı gösterir.
- **Kombin:** "Karıştır" dolaptan anında kombin kurar. "Kombin yap" aynı işi Claude'a, seçilen stile ve havaya göre yaptırır. Dolap boşken ya da eksikken örnek kombin ve fikirler çizilir.
- **Takvim:** ne giydiğin ve ne giyeceğin gün gün durur.
- **Araçlar:** haftalık plan, valiz listesi, stiliste soru, "Alayım mı?", eksik parçalar, kombin puanlama, kombini resim olarak kaydetme.
- Kirli, terzide ya da pili bitmiş gibi işaretlenen parçalar kombine girmez. Haftalık plan ve valiz, yıkanıp ütülenebilecekleri hesaba katar.
- Dolap kişinin kendi hesabında, yalnızca ona açık durur.

Sayfa derleme istemeyen düz HTML, CSS ve JavaScript'tir; claude.ai artifact'i olarak çalışır. `uygulama/` içindekiler:

| Dosya | İşi |
|---|---|
| `index.html`, `stil.css` | Sayfa düzeni ve görünüm |
| `bilgi.js` | Moda bilgisi, Claude'a giden metinler, cevapları okuma ve temizleme |
| `katalog.js` | Türler, modeller, renkler, desenler, kumaşlar; arama sözcüklerini çözme |
| `kur.js`, `ornekler.js` | Claude'suz kombin kuran puanlama; boş dolap için örnek kombinler |
| `temel.js`, `resim.js` | Kayıt, Claude çağrıları, fotoğraf; resimleri ekrana koyma |
| `kombin.js`, `ekle.js`, `araclar.js`, `app.js` | Ekranlar, araçlar, takvim ve başlangıç |
| `cizim/` | Resim motoru: giysi, desen, saat ve üst üste giyilmiş kombin |
| `giysi/` | Işık, siluet ve kumaş katmanları (WebP); `desen/` kumaş kareleri, `saat/` saat parçaları |
| `kaynaklar.js` | Üç boyutlu modellerin sahipleri ve lisansları |

Resimler hazır fotoğraf değildir. `giysi/` içindeki katmanlar ışığı ve kıvrımı tutar; renk, desen ve kumaş
sayfada, seçime göre boyanır.

Kendi artifact'inde yayımlarken klasördeki bütün dosyaları aynı yollarla koy (bir sürümde en çok 512 dosya
olabiliyor, burada 497 var) ve şu yetenekleri tanımla:

```json
{"db": {}, "user": {}, "sample": {"images": true, "webSearch": true}, "assets": {}, "ui": {"claims": "all"}, "dictation": {}, "downloads": {}}
```

claude.ai dışında yalnızca önizleme olarak çalışır: kayıt sayfa kapanınca silinir, Claude kombin kuramaz,
kombinleri "Karıştır" kurar. Tarayıcı resimleri okuyabilsin diye dosyayı çift tıklayıp açmak yerine
klasörü bir sunucudan aç:

```bash
python3 -m http.server --directory kombin-ustasi/uygulama 8000
```

### Resimlerin kaynağı

- **Giysiler:** Sketchfab'daki 123 açık lisanslı üç boyutlu modelden (120'si CC BY 4.0, 3'ü CC0) ışıklandırılıp
  çekildi, sonra değiştirildi. Her modelin adı, sahibi ve bağlantısı `kaynaklar.js` içinde ve uygulamanın
  Profil sayfasındadır.
- **Ayakkabı, çanta, takı ve bazı aksesuarlar:** [Amazon Berkeley Objects](https://amazon-berkeley-objects.s3.amazonaws.com/index.html)
  ürün fotoğrafları, © Amazon.com, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.tr). Arka planları silindi,
  yeniden boyanabilir hâle getirildi.
- Saat parçaları ve desen kareleri bu proje için çizildi. Marka ve model adları yalnızca saati tanıtmak içindir.

## Promptun kurulumu

Düğme adları İngilizce arayüze göre yazıldı.

### Claude (ücretsiz hesapta da olur)

1. claude.ai'de **Projects → + New Project**'e gir. "Project coordinator" seçeneğini görürsen kapat.
2. **Set project instructions**'a bas, promptun tamamını yapıştır, **Save instructions** de.
3. Projenin içinde yeni bir sohbet aç; kıyafetlerini ve saatlerini aklına geldiği gibi say.
4. Sana verdiği `DOLAP KAYDI` bloğunu bir metin dosyasına kopyala (örneğin `dolap.txt`) ve projeye **+** ile ekle.

### ChatGPT (ücretsiz hesapta da olur)

1. **Projects**'in yanındaki **+** ile yeni proje aç ve `kombin-promptu.md` dosyasını projeye yükle.
2. **••• → Project settings → Instructions** alanına şunu yaz: `Her sohbette kombin-promptu.md dosyasındaki talimatlara uy.`
3. Kıyafetlerini ve saatlerini say.
4. `DOLAP KAYDI` olan cevabın menüsünden **Add to project sources**'ı seç.

### Proje açmadan

Promptu sohbetin ilk mesajı olarak yapıştır. Kayıt yalnızca o sohbette kalır. Yeni sohbet açarsan
promptun altına son `DOLAP KAYDI`'nı da yapıştır.

## Promptta kayıt nasıl kalıcı oluyor

Bir prompt tek başına sohbetler arasında bir şey saklayamaz. Bu yüzden yapay zekâ dolabını kodlu bir
metin bloğu olarak tutar (ÜST1, AYK2, SAAT1…), sen de o bloğu projeye eklersin. Projedeki her yeni
sohbet dolabını oradan okur. Yeni parça alınca söyle, sonra "kaydet" yaz ve projedeki dosyayı yenisiyle
değiştir.

## Promptun kullanımı

İlk mesaj dağınık olabilir:

> beyaz oxford gömlek, siyah kot, lacivert blazer, beyaz deri sneaker, kahverengi loafer, kahverengi
> kemer. saatler: çelik bilezikli mavi kadran 40 mm, siyah deri kayışlı ince klasik saat

Sonrası için birkaç örnek:

| Yaz | Al |
|---|---|
| `kombin yap: gösterişli` | Bir kombin, bir alternatif, saatiyle birlikte |
| `SAAT1 ile kombin yap` | O saatin etrafına kurulan kombin |
| `akşama çevir` | Son kombinin gece hâli |
| `haftalık plan` · `valiz: 3 gün Antalya` | Gün gün kombinler |
| `alayım mı?` · `eksiklerim` | Dolabına göre alışveriş kararı |
| `kaydet` | Güncel dolap kaydı |

## Bilmen gerekenler

- Fotoğraftan ya da yazıdan eklerken ton ve kumaş yanlış okunabilir. `~` işaretli bilgiler tahmindir, düzeltmen yeter.
- Gerçek hava durumuna yalnızca internete bakabilen bir sohbette bakabilir.
- Trend notu Aralık 2026 tarihli; promptta 10. bölümden, uygulamada `bilgi.js` içinden güncellenir.
- Claude'un yeni proje sürümünde talimat sınırı 16.000 karakter ve prompt buna çok yakın. Ekleme
  yaparsan başka yerden kısalt. Saymak için:

  ```bash
  python3 -c "s=open('kombin-promptu.md',encoding='utf-8').read();print(len(s.encode('utf-16-le'))//2)"
  ```

## Kaynaklar

**Renk, oran, uyum:**
[Gray ve ark. 2014, renk uyumu araştırması](https://pmc.ncbi.nlm.nih.gov/articles/PMC4102554) ·
[A Well Styled Life, üçte bir kuralı](https://awellstyledlife.com/the-rule-of-thirds-for-outfits/) ·
[He Spoke Style, desen karıştırma](https://hespokestyle.com/pattern-mixing-rules) ·
[Suitsupply, takım nasıl oturmalı](https://suitsupply.com/en-us/journal/how-it-should-fit.html) ·
[Gentleman's Gazette, kemer, ayakkabı, metal](https://www.gentlemansgazette.com/pair-belts-shoes-metal/)

**Saat:**
[Gentleman's Gazette, hangi saat nerede](https://www.gentlemansgazette.com/what-watch-to-wear/) ·
[smokinle saat](https://www.gentlemansgazette.com/black-tie-watch/) ·
[Art of Manliness, saati kıyafete uydurmak](https://www.artofmanliness.com/style/accessories/matching-your-watch-with-your-clothes/) ·
[Oggusto, hangi saat hangi kıyafetle](https://www.oggusto.com/gentlemen/saat/hangi-saat-hangi-kiyafetle-takilir) ·
[The 1916 Company, ölçü](https://www.the1916company.com/blog/watch-size-guide.html) ·
[Ramsdens, ölçü](https://www.ramsdensjewellery.co.uk/guides/watch-size-guide) ·
[Timex, su dayanımı](https://timex.com/blogs/the-timex-blog/water-resistance-on-watches-a-beginners-guide)

**Stil ve trend:**
[Who What Wear, sonbahar-kış 2026](https://www.whowhatwear.com/fashion/trends/autumn-winter-2026-trends) ·
[Marie Claire, kış trendleri](https://www.marieclaire.com/fashion/winter-fashion/resort-2027-winter-fashion-trends/) ·
[Gathered, 2026 estetikleri](https://www.gathered.how/news/trends/9-internet-aesthetics-that-will-define-2026) ·
[Heuritech, moda estetikleri](https://heuritech.com/articles/fashion-aesthetics/)

**Türkiye'de ortam:**
[İstanbul'da cami kıyafeti](https://istanbul.com/tr/blog/mosques/istanbul-mosque-etiquette-dress-code) ·
[Türk evine misafirlik](https://www.turkeyhomes.com/blog/post/a-guide-to-visiting-a-turkish-home).
Kına, cenaze ve davetiye satırları kısmen genel bilgiye dayanıyor; bu konuda yazılı kaynak azdı.

**Yapay zekâ stilistlerinin hataları:**
[NZ Herald, "It was really ageist"](https://nzherald.co.nz/lifestyle/what-shall-i-wear-i-trusted-ai-to-dress-me-it-was-really-ageist/TCYC5MVYGFGRBGZ4U7F63J6Y64)

**Kurulum:**
[Claude projeleri](https://support.claude.com/en/articles/9519177-how-can-i-create-and-manage-projects) ·
[Claude'un yeni proje sürümü](https://code.claude.com/docs/en/claude-projects) ·
[ChatGPT projeleri](https://help.openai.com/en/articles/10169521-projects-in-chatgpt)
