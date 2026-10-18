# WWII eğitim sitesi için açık kaynak İngilizce seslendirme (TTS) testi

İkinci Dünya Savaşı eğitim sitesinin İngilizce anlatımı için GitHub'dan indirilebilen
açık kaynak metinden sese (TTS) modellerini aynı metinlerle seslendirip ölçtüm.
Bu klasör test kodunu, test metinlerini, ham sonuçları ve ses örneklerini içerir.

> Testler sürüyor; sonuçlar ve öneri bu bölüme eklenecek.

## Test edilen modeller

Hepsi GitHub sürümlerinden indirildi (`fetch_models.sh`), hepsi CPU'da çalıştı.

| Motor | GitHub | Boyut (ONNX) | Lisans | Not |
|---|---|---|---|---|
| Kokoro-82M v1.0, resmi G2P (misaki) | [hexgrad/kokoro](https://github.com/hexgrad/kokoro), [hexgrad/misaki](https://github.com/hexgrad/misaki) | 326 MB | Apache-2.0 | 28 İngilizce ses (ABD/İngiliz) |
| Kokoro-82M v1.0, sherpa-onnx G2P | [k2-fsa/sherpa-onnx](https://github.com/k2-fsa/sherpa-onnx) | 326 MB | Apache-2.0 | Aynı ağırlıklar, espeak-ng fonemleme |
| Kokoro-82M int8 | k2-fsa/sherpa-onnx | 114 MB | Apache-2.0 | Nicelenmiş sürüm |
| Supertonic 3 (int8) | [supertone-inc/supertonic](https://github.com/supertone-inc/supertonic) | 145 MB | MIT kod, OpenRAIL-M model | 10 ses, 31 dil (Türkçe dahil) |
| Kyutai Pocket TTS | [kyutai-labs/pocket-tts](https://github.com/kyutai-labs/pocket-tts) | 472 MB (int8: 198 MB) | CC-BY-4.0; sherpa-onnx paketi "ticari değil" diyor | Referans sesten klonlama |
| KittenTTS mini 0.8 | [KittenML/KittenTTS](https://github.com/KittenML/KittenTTS) | 78 MB | Apache-2.0 | 8 ses |
| Piper (VITS) | [OHF-Voice/piper1-gpl](https://github.com/OHF-Voice/piper1-gpl) | 63–121 MB | Ses verisine göre (aşağıda) | ryan, lessac, alan, cori |
| Matcha-TTS + Vocos | [shivammehta25/Matcha-TTS](https://github.com/shivammehta25/Matcha-TTS) | 74 + 52 MB | MIT, LJSpeech kamu malı | Tek kadın ses |
| ZipVoice-Distill | [k2-fsa/ZipVoice](https://github.com/k2-fsa/ZipVoice) | 130 + 52 MB | Apache-2.0 kod, Emilia (NC) verisi | Referans sesten klonlama |

Piper seslerinin lisansı eğitim verisine bağlıdır: `ryan` (CC BY-NC-SA 4.0) ve `lessac`
(Blizzard 2013) ticari kullanıma kapalıdır; `cori` LibriVox kamu malı kayıtlardan eğitilmiştir.

**Test edilemeyenler:** Bu bulut oturumunun ağ ayarı Hugging Face'i engelliyor. Ağırlıkları
yalnızca orada yayımlanan modeller (Chatterbox, Qwen3-TTS, VibeVoice, F5-TTS, XTTS-v2,
StyleTTS2, Orpheus, Dia, Fish-Speech) bu yüzden ölçülemedi. Çoğu 0,5–7 milyar parametreli ve
GPU ister; F5-TTS, XTTS-v2 ve Fish-Speech'in ağırlıkları ticari kullanıma kapalıdır.

## Test metinleri

`texts/passages.json` içindeki yedi metin sitenin gerçek ihtiyaçlarını hedefler:

1. **Savaşın başlangıcı** – tipik anlatım, rakamla yazılmış tarihler.
2. **Kişiler ve yerler** – Churchill, Roosevelt, Stalingrad, Rommel, El Alamein, Yamamoto, Nimitz, Guadalcanal, Iwo Jima...
3. **Yabancı terimler** – Wehrmacht, Blitzkrieg, Panzer, Luftwaffe, Stuka, de Gaulle, Vichy, Bletchley Park, Enigma, kamikaze.
4. **Tarihler, sayılar, kısaltmalar** – 6 June 1944, 156,000, U.S. 82nd/101st, Gen., 11,590, V-E Day.
5. **Cephe gerisinde yaşam** – ~210 kelimelik uzun anlatım (tek istekte kararlılık).
6. **Tarihi konuşmalar** – Roosevelt'in "infamy" ve Churchill'in "beaches" konuşmalarından alıntılar.
7. **Holokost anması** – ağırbaşlı ton; Auschwitz-Birkenau, Treblinka, Sobibor.

## Yöntem

- **Eleme turu:** her motorun her İngilizce sesi metin 1'i okudu (78 ses). Her motordan en iyi
  sesler finale kaldı.
- **Final turu:** finalistler yedi metnin hepsini okudu. Metinler önce `normalize.py` ile
  normalleştirildi (tarih, sayı ve kısaltmalar kelimeye çevrildi); ayrıca metin 4 ham hâliyle
  de okutuldu ("ham sayılar" testi).
- **Anlaşılırlık:** her kayıt NVIDIA Parakeet TDT 0.6B v2 ile yazıya döküldü; Whisper metin
  normalleştiricisiyle kelime hata oranı (WER) ve 70 anahtar terimin (isimler, sayılar) isabeti hesaplandı.
- **Doğallık:** UTMOS22 strong ile ~10 saniyelik parçalarda tahmini MOS (1–5).
- **Hız:** model yüklendikten sonra, 4 çekirdekli Xeon CPU'da 4 iş parçacığıyla gerçek zaman çarpanı (RTF).
- **Ses örnekleri** −18 LUFS'a eşitlendi ki yüksek ses daha iyi gibi duyulmasın.

Sınırlar: UTMOS insan dinleyicinin yerini tutmaz ve 0,1'den küçük farklar anlamlı değildir.
Konuşma tanıma modeli yanlış söylenen bir ismi bağlamdan "düzeltebildiği" için isim puanları
bir üst sınırdır. Pocket TTS ve ZipVoice için Kyutai'nin örnek referans sesi (`bria`) kullanıldı.

## Kendi metinlerinizi seslendirme

```bash
python3 -m venv venv && . venv/bin/activate
pip install sherpa-onnx soundfile numpy scipy num2words onnxruntime "misaki[en]"
pip install https://github.com/explosion/spacy-models/releases/download/en_core_web_sm-3.8.0/en_core_web_sm-3.8.0-py3-none-any.whl
TTS_MODELS=$PWD/models ./fetch_models.sh kokoro      # ~330 MB, yalnızca GitHub
TTS_MODELS=$PWD/models python -I narrate.py sayfa.md -o sayfa.mp3
TTS_MODELS=$PWD/models python -I narrate.py icerik/ -o ses/          # klasördeki tüm .md/.txt
```

`narrate.py` Markdown'ı temizler, tarih ve sayıları kelimeye çevirir, paragrafları ayrı
seslendirip aralarına kısa duraklama koyar ve web için −16 LUFS MP3 yazar. Başka bir ses
için `--voice kokoro-misaki:am_michael`, yavaşlatmak için `--speed 0.92` kullanın.
`ffmpeg` gerekir.

## Testleri yeniden çalıştırma

```bash
pip install torch torchaudio jiwer whisper-normalizer   # değerlendirme için ek paketler
pip install git+https://github.com/tarepan/SpeechMOS     # UTMOS
TTS_MODELS=$PWD/models ./fetch_models.sh all
export TTS_MODELS=$PWD/models TTS_WORK=$PWD/runs
python -I bench.py prep                                              # klonlama referans sesi
python -I bench.py synth --round screen --passages p1_war_begins     # eleme
python -I bench.py eval --round screen && python -I bench.py report --round screen
python -I bench.py synth --round final --normalize --voices "kokoro-misaki:af_heart" "supertonic3:*"
python -I bench.py eval --round final && python -I bench.py report --round final
```

## Dosyalar

| Dosya | İçerik |
|---|---|
| `bench.py` | Sentez, değerlendirme, rapor ve örnek dışa aktarma |
| `normalize.py` | Tarih/sayı/kısaltma normalleştirici |
| `narrate.py` | Site metinlerini MP3'e çeviren araç |
| `fetch_models.sh` | Modelleri GitHub sürümlerinden indirir |
| `texts/passages.json` | Yedi test metni ve anahtar terimler |
| `results/` | Eleme ve final sonuçları (CSV, JSON, Markdown) |
| `samples/` | Final seslerinden MP3 örnekler |
