# WWII eğitim sitesi için açık kaynak İngilizce seslendirme (TTS) testi

İkinci Dünya Savaşı eğitim sitesinin İngilizce anlatımı için GitHub'dan indirilebilen
açık kaynak metinden sese (TTS) modellerini aynı metinlerle seslendirip ölçtüm.
Bu klasör test kodunu, test metinlerini, ham sonuçları ve ses örneklerini içerir.

## Sonuç

**Önerilen: [Kokoro-82M](https://github.com/hexgrad/kokoro) v1.0, ses `af_heart` (Amerikan aksanlı kadın), resmi misaki G2P ile.**
Bu klasördeki `narrate.py` varsayılan olarak bu kurulumu kullanır.

- **Doğallık:** yedi metnin ortalaması 4,47 UTMOS, en zayıf metinde bile 4,46. Yalnızca Supertonic 3'ün kadın sesleri aynı düzeyde.
- **Doğruluk:** kelime hata oranı %0,8. 38 özel ismin 36'sını doğru okudu; kaçırdığı El Alamein ve Sobibor'u hakem model neredeyse hiçbir seste tanımadı.
- **Ham metin:** "6 June 1944", "156,000", "U.S. 82nd and 101st", "V-E Day" gibi ifadeleri normalleştirme olmadan da doğru okudu (14/14). Diğer modellerde bu oran %79–93.
- **Lisans:** Apache-2.0, ticari kullanım dahil serbest. 28 İngilizce ses (Amerikan ve İngiliz aksanı).
- **Hız:** 4 çekirdekli CPU'da gerçek zamandan 3,8 kat hızlı (RTF 0,26). 1 saatlik anlatım yaklaşık 16 dakikada çıkar; GPU gerekmez.

**Erkek anlatıcı tercih ederseniz: [Supertonic 3](https://github.com/supertone-inc/supertonic), ses `M1`, hız 1,15**
(`narrate.py --voice supertonic3:M1 --speed 1.15`). Test edilen erkek sesler içinde en doğalı
(4,43; Kokoro'nun en iyi erkek sesi am_fenrir 4,34). Varsayılan hızda yavaş konuşuyor (131 kelime/dk);
1,15 hızında 151 kelime/dk'ya çıkıyor ve doğallığı korunuyor (4,42). Rakam ve sıra sayılarını kendisi
iyi okuyamadığı için metni mutlaka `normalize.py`'den geçirin; "Guadalcanal" gibi bazı isimleri de
bozabiliyor. Model lisansı OpenRAIL-M: ticari kullanıma izin verir ama kullanım kısıtları içerir.
Türkçe dahil 31 dili destekliyor, sitenin Türkçe sürümü için de denenebilir.

Dinleme örnekleri `samples/` klasöründe: her finalistin metin 1'i, `kokoro-misaki__af_heart__*.mp3`
olarak önerilen sesin yedi metni ve `samples/supertonic-speed-1.15/` altında Supertonic M1'in yedi metni.

### Final turu: 7 metin, normalleştirilmiş metin

| # | Model | Ses | UTMOS ↑ | WER ↓ | İsimler | Ham sayılar | RTF ↓ | Kelime/dk | Lisans |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Kokoro-82M (sherpa-onnx) | af_heart (K) | 4,49 | %0,5 | %92 | %100 | 0,30 | 163 | Apache-2.0 |
| 2 | Supertonic 3 | F1 (K) | 4,49 | %1,9 | %90 | %79 | 0,19 | 131 | OpenRAIL-M |
| 3 | Kokoro-82M (misaki) | af_heart (K) | 4,47 | %0,8 | %95 | %100 | 0,26 | 151 | Apache-2.0 |
| 4 | Supertonic 3 ×1,15 | F1 (K) | 4,46 | %1,2 | %92 | – | 0,20 | 151 | OpenRAIL-M |
| 5 | Supertonic 3 | F3 (K) | 4,45 | %1,1 | %90 | %86 | 0,18 | 127 | OpenRAIL-M |
| 6 | Supertonic 3 | M1 (E) | 4,43 | %1,2 | %90 | %93 | 0,18 | 131 | OpenRAIL-M |
| 7 | Supertonic 3 ×1,15 | M1 (E) | 4,42 | %1,4 | %90 | – | 0,21 | 151 | OpenRAIL-M |
| 8 | Kokoro-82M (misaki) | af_sarah (K) | 4,39 | %0,5 | %95 | %100 | 0,26 | 155 | Apache-2.0 |
| 9 | Supertonic 3 | M3 (E) | 4,39 | %1,7 | %90 | %79 | 0,19 | 158 | OpenRAIL-M |
| 10 | Piper | en_US-ryan-high (E) | 4,35 | %1,6 | %84 | %93 | 0,19 | 164 | NC |
| 11 | Kokoro-82M (sherpa-onnx) | am_fenrir (E) | 4,34 | %1,1 | %92 | %100 | 0,27 | 152 | Apache-2.0 |
| 12 | Kokoro-82M (misaki) | af_kore (K) | 4,33 | %0,6 | %95 | %100 | 0,26 | 177 | Apache-2.0 |
| 13 | KittenTTS mini | expr-voice-2-m (E) | 4,32 | %1,2 | %90 | %86 | 0,52 | 156 | Apache-2.0 |
| 14 | KittenTTS mini | expr-voice-3-f (K) | 4,28 | %2,2 | %87 | %93 | 0,54 | 145 | Apache-2.0 |
| 15 | Kokoro-82M (misaki) | am_fenrir (E) | 4,21 | %0,6 | %95 | %100 | 0,24 | 176 | Apache-2.0 |
| 16 | Kokoro-82M (misaki) | am_puck (E) | 4,11 | %0,6 | %95 | %100 | 0,26 | 184 | Apache-2.0 |
| 17 | Piper | en_GB-cori-high (K) | 4,08 | %2,9 | %79 | %93 | 0,21 | 166 | kamu malı |
| 18 | Kokoro-82M (misaki) | bm_george (E) | 3,99 | %1,4 | %95 | %100 | 0,25 | 148 | Apache-2.0 |
| 19 | Pocket TTS | bria (K) | 3,85 | %2,8 | %92 | %79 | 1,09 | 150 | belirsiz |
| 20 | Matcha-TTS | ljspeech (K) | 3,66 | %1,7 | %84 | %93 | 0,04 | 129 | MIT / kamu malı |
| 21 | ZipVoice | bria (K) | 3,38 | %1,2 | %90 | %79 | 0,41 | 163 | belirsiz |

K/E: kadın/erkek. **UTMOS:** tahmini doğallık (1–5). **WER:** kelime hata oranı. **İsimler:** 38 özel
adın isabeti. **Ham sayılar:** metin 4 normalleştirilmeden okutulduğunda 14 sayı/kısaltma teriminin
isabeti. **RTF:** 1 saniye ses için gereken saniye (4 çekirdek CPU). 0,1'den küçük UTMOS ve %1'den küçük
WER farkları anlamlı değildir. Ham veriler: `results/final.csv`, `results/final_raw.csv`,
`results/speed115.csv`.

### Eleme turu: metin 1, 84 ses

| Model | Elemedeki ses sayısı | En iyi ses | UTMOS (metin 1) |
|---|---|---|---|
| Kokoro-82M (sherpa-onnx) | 28 | af_heart | 4,50 |
| Kokoro-82M (misaki) | 28 | af_heart | 4,48 |
| Supertonic 3 | 10 | F3 | 4,48 |
| Pocket TTS | 1 | bria | 4,43 |
| KittenTTS mini | 8 | expr-voice-2-m | 4,40 |
| Piper | 4 | en_US-ryan-high | 4,36 |
| Pocket TTS int8 | 1 | bria | 4,11 |
| Kokoro-82M int8 | 2 | af_heart | 3,77 |
| Matcha-TTS | 1 | ljspeech | 3,70 |
| ZipVoice | 1 | bria | 3,42 |

Tüm sesler: `results/screen.csv`.

### Önemli bulgular

1. **Metni normalleştirin.** espeak-ng ile çalışan motorlar (Piper, Matcha ve sherpa-onnx üzerinden
   Kokoro) "1939"u "nineteen hundred thirty-nine", "Gen."i "Jen" ya da "Jeff" diye okuyor. Supertonic,
   Pocket TTS, KittenTTS ve ZipVoice "82nd", "101st" ve "11,590" gibi ifadelerde takılıyor.
   `normalize.py` bunları kelimeye çeviriyor; normalleştirilmiş metinde bütün modellerde sayı
   isabeti %93–100.
2. **Kokoro'yu resmi G2P ile kullanın.** sherpa-onnx 1.13.8, Kokoro v1.0'da İngilizce metni yalnızca
   espeak-ng ile fonemliyor (paketteki sözlük devreye girmiyor) ve cümle aralarındaki duraklamaları
   kısaltıyor (en uzun duraklama 0,16 sn, 163 kelime/dk). Aynı ses misaki ile daha rahat bir anlatım
   temposunda konuşuyor (151 kelime/dk, cümle arası ~0,7 sn) ve "Blitzkrieg" gibi isimleri daha doğru okuyor.
3. **Kokoro int8 sürümünü kullanmayın.** Bu CPU'da hem daha yavaş (RTF ~1,0) hem belirgin şekilde
   daha kötü (af_heart 3,77; bm_george 2,76).
4. **Kokoro'nun erkek sesleri kadın seslerinin gerisinde** (en iyisi 4,34). Erkek anlatıcı için
   Supertonic 3 M1 daha iyi sonuç verdi.
5. **Pocket TTS** kısa metinde iyi (4,43) ama uzun metinlerde kararsız: Churchill alıntısındaki bir
   cümleyi iki kez okudu (o metinde 2,62), sayıları karıştırdı ve en yavaş model oldu (RTF 1,09).
   Kendi sesinizi klonlamak isterseniz aday, ama önce lisans notunu doğrulayın.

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

- **Eleme turu:** her motorun her İngilizce sesi metin 1'i okudu (84 ses). Her motordan en iyi
  sesler finale kaldı (19 ses); Supertonic'in iki sesi ayrıca 1,15 hızında da okutuldu.
- **Final turu:** finalistler yedi metnin hepsini okudu. Metinler önce `normalize.py` ile
  normalleştirildi (tarih, sayı ve kısaltmalar kelimeye çevrildi); ayrıca metin 4 ham hâliyle
  de okutuldu ("ham sayılar" testi).
- **Anlaşılırlık:** her kayıt NVIDIA Parakeet TDT 0.6B v2 ile yazıya döküldü; Whisper metin
  normalleştiricisiyle kelime hata oranı (WER) ve 72 anahtar terimin (isimler, sayılar) isabeti hesaplandı.
  Konuşma tanımanın yazım tercihleri ("Wehrmacht's"/"Wehrmachts", "7th"/"7", "the sixth of June"/"6 June")
  hata sayılmadı (`bench.py rescore`).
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
TTS_MODELS=$PWD/models ./fetch_models.sh supertonic  # erkek ses alternatifi için, ~140 MB
TTS_MODELS=$PWD/models python -I narrate.py sayfa.md -o sayfa.mp3
TTS_MODELS=$PWD/models python -I narrate.py icerik/ -o ses/          # klasördeki tüm .md/.txt
```

`narrate.py` Markdown'ı temizler, tarih ve sayıları kelimeye çevirir, paragrafları ayrı
seslendirip aralarına kısa duraklama koyar ve web için −16 LUFS MP3 yazar. Varsayılan ses
`kokoro-misaki:af_heart`; erkek anlatıcı için `--voice supertonic3:M1 --speed 1.15` kullanın.
Kokoro'nun diğer sesleri de seçilebilir (ör. `kokoro-misaki:bf_emma`). `ffmpeg` gerekir.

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
