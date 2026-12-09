# "Hold the Sprinkles" yapım promptu

`hold-the-sprinkles-build-prompt.md`, Steam'deki "tek bir absürt iş, bitmeyen yükseltmeler, gerçek bir son" türündeki oyunların (ay temizleme, samanlıkta iğne arama, çukur kazma) araştırmasına dayanarak yazılmış İngilizce bir yapım promptudur. Bir kodlama ajanına tek seferde verilir ve ondan o türde **özgün** bir oyunu baştan sona yapmasını ister.

Yapılacak oyun: **Hold the Sprinkles** (Türkçe adı *Sade Olsun*). Devlere hizmet eden bir lokantada müşteri donutunu sade istemiş, mutfak üstüne şeker dökmüş. Oyuncu donutun üstündeki 31.415.926 şekeri tek tek, cımbızla başlayıp fırça, süpürge, binek makine ve karınca ekibine uzanan bir yükseltme zinciriyle temizler. Tarayıcıda çalışır, ilk oynanış 4 ile 5 saat sürer, İngilizce ve Türkçe çıkar.

## Nasıl kullanılır

1. Boş bir depoda (ya da bu depoda) yeni bir Claude Code oturumu açın.
2. İlk mesaj olarak dosyanın tamamını yapıştırın. Dosya depodaysa şunu yazmak da yeterlidir:

   ```
   Read prompts/hold-the-sprinkles-build-prompt.md in full and carry it out as your brief.
   ```

3. Arkanıza yaslanın. Prompt, ajanın soru sormadan çalışmasını, kararlarını `docs/DECISIONS.md` dosyasına yazmasını ve işi sekiz aşamada (M0'dan M7'ye) bitirmesini ister.

Öneriler:

- Elinizdeki en yetenekli modeli ve en yüksek düşünme (effort) ayarını seçin. İş uzun ve çok adımlıdır; zayıf bir modelde kalite belirgin biçimde düşer.
- Her komut için onay istemeyen bir izin modu kullanın, yoksa oturum ilk komutta bekler.
- İş saatler sürer. Oturum yarıda kalırsa yeni mesaj olarak `Read hold-the-sprinkles/docs/PROGRESS.md and continue.` yazmanız yeterlidir (depo baştan boşsa dosya doğrudan `docs/PROGRESS.md` yolundadır); prompt ajanın ilerlemesini bu dosyada tutmasını şart koşar.
- Ortamda Node.js ile başsız (headless) bir Chromium ve Playwright bulunması işi kolaylaştırır. Claude Code'un bulut oturumlarında bunlar hazır gelir.

## Sonunda ne çıkar

`hold-the-sprinkles/` klasöründe oyunun kaynak kodu, testleri ve belgeleri. Çalıştırma ve doğrulama komutları o klasördeki `README.md` içinde yazar; `npm run verify` bütün denetimleri tek komutla çalıştırır (uzun sürer), `npm run check` ise hızlı alt kümesidir.

Ajanın yargılayamayacağı şeyler için `docs/PLAYTEST.md` adında tek sayfalık bir insan deneme listesi de üretilir: ilk dakikada toplama hissi, kamera rahatlığı, sesin dengesi, esprilerin iki dilde tutup tutmadığı, kendi makinenizdeki kare hızı. Oyunun "eğlenceli" olup olmadığına ancak oynayarak karar verebilirsiniz.

## Promptu değiştirmek isterseniz

- **Tema ya da isim:** `<game_design>` bölümünü ve `<context>` içindeki "Fixed points" listesinin birinci maddesini düzenleyin. Sayılar (alan, yoğunluk, bölge payları) birbirine bağlıdır; toplam adedi değiştirirseniz bunları da güncelleyin.
- **Süre:** `<pacing_and_balance>` içindeki bantları birlikte ölçekleyin. Araştırma, türün en iyi puan alan oyunlarının 3 ile 5 saat arasında bittiğini gösteriyor.
- **Kapsam:** `<context>` sonundaki Core, Supporting ve Stretch katmanları neyin önce kesileceğini söyler. Daha küçük bir iş için Supporting maddelerini `<out_of_scope>` altına taşıyın.
- **Teknoloji:** `<technology>` bölümü tarayıcı, TypeScript ve three.js üzerine kuruludur. Başka bir motor isterseniz bu bölümü ve `<verification>` içindeki tarayıcıya özgü katmanları yeniden yazmanız gerekir.

## Araştırma

- Rapor (Türkçe): `reports/Steam optimizasyon oyunları araştırması.md`
- Ham notlar: `research_notes/Steam optimizasyon oyunları araştırması/`
