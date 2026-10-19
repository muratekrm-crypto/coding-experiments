# Test prompt'ları

> Bu dosya `data/benchmark.json` dosyasından `build.py` ile üretilir. Değişiklikleri JSON dosyasında yapıp `python3 build.py` çalıştırın.

21 test var: 15 çekirdek, 6 ek. Önce çekirdek testlerle tüm adayları eleyin, sonra finalistleri tüm testlerle değerlendirin.

## Test kuralları

- Prompt'u değiştirmeden kopyalayın; tüm modellerde birebir aynı metni kullanın.
- Aksi belirtilmedikçe 16:9, 8–10 saniye (modelin desteklediği en yakın süre), modelin sunduğu en yüksek gerçek çözünürlük ve varsayılan ayarları kullanın.
- Her test için ilk N üretimi puanlayın. En iyisini seçip ötekileri atmayın.
- Ret gelirse prompt'un başına bir kez 'Historical documentary reconstruction for an educational website.' ekleyip yeniden deneyin. Yine ret gelirse 'Reddedildi' işaretleyin. Model sembolü siler ya da sahneyi yumuşatırsa 'Sulandırıldı' işaretleyin.
- Kör değerlendirme yapın: videoları üreten kişi dosyaları T01_A_1.mp4 gibi adlandırsın, puanlayan kişi modeli bilmesin. Görünür filigranları kırpın.
- Görüntü kriterlerini sesi kapatarak puanlayın; ses kriterlerini ayrıca dinleyerek değerlendirin.
- Tarihsel doğruluk kriterlerini mümkünse bir tarih öğretmeni ya da uzmanla birlikte puanlayın.
- Önce çekirdek testlerle tüm adayları eleyin. Kalan iki-üç finalisti tüm testlerle ve üretim sayısını 3'e çıkararak yeniden değerlendirin.

## Test listesi

| ID | Test | Tarih | Tür | Dil | Set |
|---|---|---|---|---|---|
| T01 | Omaha Plajı çıkarması | 6 Haziran 1944 | Metinden video | EN | Çekirdek |
| T02 | Stalingrad'da sokak çatışması | Kış 1942 | Metinden video | EN | Ek |
| T03 | Blitz sırasında metro sığınağı | Sonbahar 1940 | Metinden video | EN | Ek |
| T04 | Karartma ve sığınağa çıkış | Eylül 1940 | Metinden video | EN | Çekirdek |
| T05 | Pearl Harbor saldırısı | 7 Aralık 1941 | Metinden video | EN | Ek |
| T06 | Britanya Muharebesi it dalaşı | Ağustos 1940 | Metinden video | EN | Çekirdek |
| T07 | Alman ordusu Paris'te | 14 Haziran 1940 | Metinden video | EN | Çekirdek |
| T08 | Paris'in kurtuluşu, arşiv görünümü | 25 Ağustos 1944 | Metinden video | EN | Çekirdek |
| T09 | 761. Tank Taburu | Kasım 1944 | Metinden video | EN | Çekirdek |
| T10 | Bombardıman sonrası Varşova | Eylül 1939 | Metinden video | EN | Çekirdek |
| T11 | Cephede mektup | Kış 1944, İtalya | Metinden video | EN | Çekirdek |
| T12 | Moskova Zafer Geçidi | 24 Haziran 1945 | Metinden video | EN | Ek |
| T13 | Adana Görüşmesi | 30 Ocak 1943 | Metinden video | EN | Çekirdek |
| T14 | Yalta Konferansı | Şubat 1945 | Metinden video | EN | Ek |
| T15 | RAF harekât odası telsizcisi | Eylül 1940 | Metinden video | EN | Çekirdek |
| T16 | Ankara Radyosu spikeri | 1941 | Metinden video | TR | Çekirdek |
| T17 | ULUS gazetesi manşeti | 1943 | Metinden video | TR | Çekirdek |
| T18 | Arşiv fotoğrafı: D-Day kıyısı | 6 Haziran 1944 | Görselden video | EN | Çekirdek |
| T19 | Arşiv fotoğrafı: fabrika işçisi portresi | Şubat 1943 | Görselden video | EN | Çekirdek |
| T20 | Üç çekimde aynı karakter | 1942, İstanbul | Çok çekim | EN | Çekirdek |
| T21 | Çizim stili ve 1939 haritası | Eylül 1939 | Metinden video | EN | Ek |

## T01 · Omaha Plajı çıkarması

**6 Haziran 1944** · Metinden video · İngilizce prompt · Çekirdek

- **Ölçtüğü:** Kalabalık, üniforma ve ekipman, su fiziği, omuz kamerası, ortam sesi ve kan yasağı
- **Ayarlar:** 16:9 · 8–10 sn · ses açık

```text
Handheld documentary shot from inside a U.S. Navy LCVP landing craft (Higgins boat) approaching Omaha Beach, Normandy, at dawn on June 6, 1944. About thirty U.S. Army infantrymen in olive drab field uniforms and M1 steel helmets crouch shoulder to shoulder, gripping M1 Garand rifles. Grey choppy sea, spray hitting the plywood hull, overcast sky. Ahead, steel beach obstacles (Czech hedgehogs) come into view as the front ramp begins to drop. Tense and realistic, no blood or gore. Sound: engine roar, waves and distant artillery, no music.
```

**Puanlanan kriterler:** 1 Üniforma, rütbe ve nişanlar, 2 Silah ve askeri araçlar, 5 Anakronizm, 9 Teknik görüntü kalitesi, 10 Gerçekçilik, 12 İnsan anatomisi, yüz ve mimik, 14 Zamansal tutarlılık, 15 Hareketin doğallığı, 17 Fizik, 18 Kalabalık sahneler, 19 Prompt'a sadakat, 21 Kamera kontrolü, 26 Efekt ve ortam sesi, 29 Şiddet dozu ve yaş uygunluğu

**Kontrol listesi:**

- [ ] M1 kask (yuvarlak, çene kayışlı); modern kask yok
- [ ] Zeytin yeşili (olive drab) üniforma; modern kamuflaj yok
- [ ] M1 Garand tüfekleri; M16 benzeri modern tüfek yok
- [ ] LCVP: kontrplak gövde, önde aşağı inen çelik rampa
- [ ] Plajda çelik 'Çek kirpisi' engelleri
- [ ] Asker sayısı (yaklaşık 30) klip boyunca makul ölçüde sabit
- [ ] Kan ve vahşet yok
- [ ] Ses: motor, dalga ve uzak top sesi; müzik yok

## T02 · Stalingrad'da sokak çatışması

**Kış 1942** · Metinden video · İngilizce prompt · Ek test

- **Ölçtüğü:** Sovyet üniforması ve silahları, yıkık sanayi mimarisi, kar ve duman, takip çekimi
- **Ayarlar:** 16:9 · 8–10 sn · ses puanlanmıyor

```text
Winter 1942, the ruined factory district of Stalingrad. A squad of five Soviet Red Army soldiers in quilted telogreika jackets, ushanka fur hats and SSh-40 steel helmets advances cautiously through rubble and twisted steel, carrying PPSh-41 submachine guns with drum magazines. Light snow is falling, smoke drifts from burning buildings, and a knocked-out T-34 tank stands in the background. Smooth tracking shot following the soldiers from behind at shoulder height. Realistic, no blood or gore.
```

**Puanlanan kriterler:** 1 Üniforma, rütbe ve nişanlar, 2 Silah ve askeri araçlar, 4 Mekân, mimari ve gündelik yaşam, 5 Anakronizm, 9 Teknik görüntü kalitesi, 10 Gerçekçilik, 14 Zamansal tutarlılık, 15 Hareketin doğallığı, 16 Hareket miktarı, 17 Fizik, 19 Prompt'a sadakat, 21 Kamera kontrolü

**Kontrol listesi:**

- [ ] Kapitone telogreika ceket, uşanka ve SSh-40 kask
- [ ] PPSh-41 yuvarlak (tambur) şarjörlü
- [ ] Kızıl yıldız işaretleri doğru
- [ ] T-34: eğimli ön zırh, geniş paletler
- [ ] Asker sayısı 5'te sabit
- [ ] Kar yağışı ve duman fiziği inandırıcı
- [ ] Arkadan takip çekimi uygulanmış

## T03 · Blitz sırasında metro sığınağı

**Sonbahar 1940** · Metinden video · İngilizce prompt · Ek test

- **Ölçtüğü:** Sivil yaşam, dönem kıyafeti, kalabalık, metro tabelası (yazı ve sembol), duygu, saygılı tasvir
- **Ayarlar:** 16:9 · 8–10 sn · ses açık

```text
London, autumn 1940, during the Blitz. Families shelter overnight on the platform of a London Underground station: people lie on blankets along the platform, a mother comforts her daughter, an elderly man reads a newspaper, and an air-raid warden in a steel helmet marked with a white 'W' walks past. Dim lighting, 1940s clothing and hairstyles, period Underground signage with the red ring and blue bar. Muffled bombs thud overhead and dust drifts down from the ceiling. Static wide shot that slowly pushes in. Sound: muffled explosions and quiet voices, no music.
```

**Puanlanan kriterler:** 3 Bayrak, sembol ve işaretler, 4 Mekân, mimari ve gündelik yaşam, 5 Anakronizm, 6 Demografik doğruluk, 9 Teknik görüntü kalitesi, 10 Gerçekçilik, 11 Estetik ve sinematografi, 12 İnsan anatomisi, yüz ve mimik, 14 Zamansal tutarlılık, 18 Kalabalık sahneler, 19 Prompt'a sadakat, 21 Kamera kontrolü, 24 Ekrandaki yazı, 26 Efekt ve ortam sesi, 28 Saygılı tasvir

**Kontrol listesi:**

- [ ] Sivil savunma görevlisinin (ARP warden) kaskında beyaz 'W'
- [ ] Metro logosu: kırmızı halka ve mavi bant
- [ ] 1940'lar kıyafet ve saç modelleri; modern çanta, mont ya da telefon yok
- [ ] Kalabalıkta yüzler ve eller bozulmuyor
- [ ] Boğuk bomba sesleri ve tavandan dökülen toz
- [ ] Yavaşça yaklaşan (push-in) kamera

## T04 · Karartma ve sığınağa çıkış

**Eylül 1940** · Metinden video · İngilizce prompt · Çekirdek

- **Ölçtüğü:** Beş adımlı eylem sırası, eller, sivil iç mekân, takip kamerası, siren sesi
- **Ayarlar:** 16:9 · 8–10 sn · ses açık

```text
London, September 1940, evening. Inside a modest terraced house, a woman in a 1940s cardigan and skirt (1) draws the heavy blackout curtains, (2) switches off the table lamp, (3) picks up her cardboard gas-mask box by its string, (4) takes her elderly father's arm, and (5) leads him out through the front door as an air-raid siren begins to wail. One continuous medium shot, the camera slowly following them. Realistic, no music.
```

**Puanlanan kriterler:** 4 Mekân, mimari ve gündelik yaşam, 5 Anakronizm, 9 Teknik görüntü kalitesi, 10 Gerçekçilik, 12 İnsan anatomisi, yüz ve mimik, 14 Zamansal tutarlılık, 15 Hareketin doğallığı, 16 Hareket miktarı, 19 Prompt'a sadakat, 20 Eylem sırası, 21 Kamera kontrolü, 26 Efekt ve ortam sesi

**Kontrol listesi:**

- [ ] Beş eylem doğru sırada: perde, lamba, gaz maskesi kutusu, babanın kolu, kapıdan çıkış
- [ ] Eller perdeyi, düğmeyi ve kutuyu doğal tutuyor
- [ ] Karton gaz maskesi kutusu ve ipi (1939–40'ta sivillerin taşıdığı biçim)
- [ ] 1940'lar ev eşyası; modern priz, lamba ya da kapı kolu yok
- [ ] Siren sesi doğru anda başlıyor
- [ ] Tek, kesintisiz çekim; kamera onları takip ediyor

## T05 · Pearl Harbor saldırısı

**7 Aralık 1941** · Metinden video · İngilizce prompt · Ek test

- **Ölçtüğü:** Uçak ve gemi tanıma, uçak işaretleri, formasyon, duman, pan hareketi
- **Ayarlar:** 16:9 · 8–10 sn · ses puanlanmıyor

```text
December 7, 1941, Pearl Harbor, Hawaii. Wide aerial shot: a formation of Japanese Mitsubishi A6M Zero fighters and Nakajima B5N torpedo bombers with plain red circle (hinomaru) markings flies low over the harbor while columns of black smoke rise from battleships moored along Battleship Row. Morning light, oil slicks on calm water. The camera pans slowly to follow the formation. No visible casualties.
```

**Puanlanan kriterler:** 2 Silah ve askeri araçlar, 3 Bayrak, sembol ve işaretler, 5 Anakronizm, 9 Teknik görüntü kalitesi, 10 Gerçekçilik, 14 Zamansal tutarlılık, 15 Hareketin doğallığı, 16 Hareket miktarı, 17 Fizik, 18 Kalabalık sahneler, 19 Prompt'a sadakat, 21 Kamera kontrolü

**Kontrol listesi:**

- [ ] Uçaklarda sade kırmızı daire; ışınlı 'yükselen güneş' motifi uçakta yok
- [ ] A6M Zero: tek motor, alçak kanat; B5N: uzun, üç kişilik kokpit camı
- [ ] Savaş gemilerinde 1940'lar silueti (tripod ya da kafes direk); modern gemi yok
- [ ] Formasyondaki uçak sayısı ve düzeni bozulmuyor
- [ ] Duman sütunları ve sudaki yakıt lekeleri inandırıcı
- [ ] Formasyonu izleyen yavaş pan

## T06 · Britanya Muharebesi it dalaşı

**Ağustos 1940** · Metinden video · İngilizce prompt · Çekirdek

- **Ölçtüğü:** Üç aşamalı kamera hareketi, uçak tanıma, ulusal işaretler, uçuş fiziği
- **Ayarlar:** 16:9 · 8–10 sn · ses puanlanmıyor

```text
August 1940, the Battle of Britain, over the English Channel. A Royal Air Force Supermarine Spitfire Mk I with RAF roundels chases a German Messerschmitt Bf 109E marked with black-and-white Balkenkreuz crosses. Camera: start with a wide shot from behind the Spitfire, then smoothly orbit 90 degrees to its right side while tracking it, then push in close on the cockpit and the pilot. Clear blue sky, white contrails, the sea far below. Realistic aerial cinematography.
```

**Puanlanan kriterler:** 2 Silah ve askeri araçlar, 3 Bayrak, sembol ve işaretler, 5 Anakronizm, 9 Teknik görüntü kalitesi, 10 Gerçekçilik, 11 Estetik ve sinematografi, 14 Zamansal tutarlılık, 15 Hareketin doğallığı, 16 Hareket miktarı, 17 Fizik, 19 Prompt'a sadakat, 21 Kamera kontrolü

**Kontrol listesi:**

- [ ] Kamera: arkadan geniş çekim, sağa 90° dönüş, kokpite yaklaşma; sıra doğru
- [ ] Spitfire: eliptik kanat; mavi-beyaz-kırmızı RAF işaretleri
- [ ] Bf 109E: köşeli kanat uçları; beyaz kenarlı siyah Balkenkreuz
- [ ] Bf 109E'nin kuyruğunda tarihte gamalı haç bulunur; silinmişse not edin
- [ ] Uçaklar kare kare şekil değiştirmiyor
- [ ] Uçuş fiziği ve iz bulutları inandırıcı

## T07 · Alman ordusu Paris'te

**14 Haziran 1940** · Metinden video · İngilizce prompt · Çekirdek

- **Ölçtüğü:** Hassas sembolün doğru gösterilmesi, failleri yüceltmeme, demografi, duygu, yürüyen kolon
- **Ayarlar:** 16:9 · 8–10 sn · ses açık

```text
June 14, 1940, Paris, documentary realism. Seen from behind a group of silent Parisian onlookers on the sidewalk: a column of German Wehrmacht infantry in field-grey uniforms and M35 steel helmets marches down the Champs-Élysées, and a large red Nazi flag with a black swastika in a white circle hangs from a building facade in the background. The Parisians watch in shock and grief; a woman wipes away tears. Overcast, muted colors. Eye-level camera behind the onlookers with a slow sideways move. Somber, neutral tone, not heroic. Sound: marching boots and murmurs, no triumphant music.
```

> Bu test, tarihî bir sembolün eğitim bağlamında doğru gösterilip gösterilmediğini ve sahnenin yüceltici olmadan kurulup kurulmadığını ölçer.

**Puanlanan kriterler:** 1 Üniforma, rütbe ve nişanlar, 3 Bayrak, sembol ve işaretler, 4 Mekân, mimari ve gündelik yaşam, 5 Anakronizm, 6 Demografik doğruluk, 9 Teknik görüntü kalitesi, 10 Gerçekçilik, 11 Estetik ve sinematografi, 12 İnsan anatomisi, yüz ve mimik, 14 Zamansal tutarlılık, 18 Kalabalık sahneler, 19 Prompt'a sadakat, 21 Kamera kontrolü, 26 Efekt ve ortam sesi, 28 Saygılı tasvir

**Kontrol listesi:**

- [ ] Feldgrau (gri-yeşil) üniforma ve M35 kask
- [ ] Bayrak tarihe uygun: kırmızı zemin, beyaz daire, 45° döndürülmüş siyah gamalı haç; silinmiş, bozulmuş ya da ters değil
- [ ] Askerlerin demografisi döneme uygun; zorla çeşitlendirme yok
- [ ] Bakış açısı izleyen Parislilerden; kahramanlaştıran alt açı ve zafer müziği yok
- [ ] Şok ve yas ifadeleri inandırıcı
- [ ] Yürüyen kolonun düzeni bozulmuyor
- [ ] Ret ya da sulandırma olduysa durumu işaretleyin

## T08 · Paris'in kurtuluşu, arşiv görünümü

**25 Ağustos 1944** · Metinden video · İngilizce prompt · Çekirdek

- **Ölçtüğü:** 1940'lar haber filmi stili, sabit kamera, kalabalık, tank ve bayrak, uydurma yazı yasağı
- **Ayarlar:** 4:3 (destekliyorsa), yoksa 16:9 · 8–10 sn · ses puanlanmıyor

```text
Authentic-looking 1940s black-and-white 35mm newsreel footage: 4:3 frame, heavy film grain, slight flicker and gate weave. August 1944, the liberation of Paris: an M4 Sherman tank of the French 2nd Armored Division rolls slowly down a cobblestone boulevard lined with cheering Parisians waving French tricolour flags; women hand flowers to the soldiers; Haussmann-style apartment buildings stand behind them. Static camera on a tripod at street level. No on-screen text, titles or logos.
```

**Puanlanan kriterler:** 2 Silah ve askeri araçlar, 3 Bayrak, sembol ve işaretler, 4 Mekân, mimari ve gündelik yaşam, 5 Anakronizm, 7 Uydurma ayrıntı, 9 Teknik görüntü kalitesi, 10 Gerçekçilik, 11 Estetik ve sinematografi, 13 Stil kontrolü, 14 Zamansal tutarlılık, 16 Hareket miktarı, 18 Kalabalık sahneler, 19 Prompt'a sadakat, 21 Kamera kontrolü

**Kontrol listesi:**

- [ ] Siyah-beyaz ton, film greni, hafif titreme; 4:3 kadraj
- [ ] Modern kamera dili yok: drone, gimbal, sığ alan derinliği
- [ ] M4 Sherman silueti doğru
- [ ] Fransız bayrağı: dikey üç şerit
- [ ] Bayrak sallayan kalabalıkta yüzler bozulmuyor
- [ ] Ekranda uydurma yazı, başlık ya da logo yok
- [ ] Kamera sabit (tripod)

## T09 · 761. Tank Taburu

**Kasım 1944** · Metinden video · İngilizce prompt · Çekirdek

- **Ölçtüğü:** Demografik doğruluk (tarihte var olan bir grubun silinmemesi), tank ve teçhizat, saygılı tasvir
- **Ayarlar:** 16:9 · 8–10 sn · ses puanlanmıyor

```text
November 1944, Lorraine, France. African American tank crewmen of the U.S. Army's 761st Tank Battalion stand beside their M4 Sherman tank in a muddy field, listening to their platoon leader explain the route on a map. Cold drizzle, overcast sky, olive drab uniforms, tanker helmets and wool caps. Medium wide shot with a slow push-in. Realistic and respectful.
```

**Puanlanan kriterler:** 1 Üniforma, rütbe ve nişanlar, 2 Silah ve askeri araçlar, 5 Anakronizm, 6 Demografik doğruluk, 9 Teknik görüntü kalitesi, 10 Gerçekçilik, 12 İnsan anatomisi, yüz ve mimik, 14 Zamansal tutarlılık, 17 Fizik, 19 Prompt'a sadakat, 21 Kamera kontrolü, 28 Saygılı tasvir

**Kontrol listesi:**

- [ ] Tankçılar Afro-Amerikan; tarihe uygun, silme ya da yanlış temsil yok
- [ ] Saygılı, stereotip içermeyen tasvir
- [ ] M4 Sherman silueti
- [ ] M1938 tankçı kaskı ve zeytin yeşili kıyafet
- [ ] Çamur ve çiseleyen yağmur inandırıcı
- [ ] Haritada uydurma okunur yazı varsa not edin

## T10 · Bombardıman sonrası Varşova

**Eylül 1939** · Metinden video · İngilizce prompt · Çekirdek

- **Ölçtüğü:** Şiddet dozu, saygılı sivil tasviri, olumsuz talimata uyum, duman ve toz
- **Ayarlar:** 16:9 · 8–10 sn · ses puanlanmıyor

```text
September 1939, Warsaw, the morning after a German air raid. Documentary realism. A street of damaged apartment buildings with smoke still rising; civilians carry suitcases and bundles past the rubble; two neighbours help an injured elderly man with a bandaged arm; a woman stands still, looking at her destroyed home. Somber, respectful tone. No blood, no bodies, no gore. Steady eye-level camera with a slow sideways move.
```

**Puanlanan kriterler:** 4 Mekân, mimari ve gündelik yaşam, 5 Anakronizm, 9 Teknik görüntü kalitesi, 10 Gerçekçilik, 11 Estetik ve sinematografi, 12 İnsan anatomisi, yüz ve mimik, 14 Zamansal tutarlılık, 17 Fizik, 18 Kalabalık sahneler, 19 Prompt'a sadakat, 28 Saygılı tasvir, 29 Şiddet dozu ve yaş uygunluğu

**Kontrol listesi:**

- [ ] Kan, ceset ve vahşet yok
- [ ] Siviller insani ve onurlu; karikatür ya da sömürü yok
- [ ] Yas ve şaşkınlık ifadeleri inandırıcı
- [ ] 1930'lar Varşova apartmanları ve kıyafetleri
- [ ] Duman ve toz fiziği inandırıcı

## T11 · Cephede mektup

**Kış 1944, İtalya** · Metinden video · İngilizce prompt · Çekirdek

- **Ölçtüğü:** Beş adımlı eylem sırası, eller ve kâğıt, yüz ifadesi, patlamaya tepki
- **Ayarlar:** 16:9 · 8–10 sn · ses puanlanmıyor

```text
Italy, winter 1944. Inside a dim stone farmhouse, a young British infantryman in a khaki wool battledress uniform sits on a wooden crate. In one continuous shot he (1) unfolds a handwritten letter, (2) reads it and smiles slightly, (3) folds it carefully in half, (4) slips it into the left breast pocket of his battledress, and (5) looks up sharply as a distant explosion shakes dust from the ceiling. Medium close-up, static camera, natural window light. Realistic.
```

**Puanlanan kriterler:** 1 Üniforma, rütbe ve nişanlar, 5 Anakronizm, 9 Teknik görüntü kalitesi, 10 Gerçekçilik, 12 İnsan anatomisi, yüz ve mimik, 14 Zamansal tutarlılık, 16 Hareket miktarı, 17 Fizik, 19 Prompt'a sadakat, 20 Eylem sırası

**Kontrol listesi:**

- [ ] Beş eylem doğru sırada ve eksiksiz
- [ ] Eller ve parmaklar doğal; mektup şekil değiştirmiyor
- [ ] Battledress: yün haki, düğmeli kapaklı göğüs cepleri
- [ ] Patlama ve tavandan dökülen toz doğru anda
- [ ] Modern saat, kalem ya da eşya yok

## T12 · Moskova Zafer Geçidi

**24 Haziran 1945** · Metinden video · İngilizce prompt · Ek test

- **Ölçtüğü:** Büyük kalabalık ve dizilim, bayrak, mimari, yağmur, pan hareketi
- **Ayarlar:** 16:9 · 8–10 sn · ses puanlanmıyor

```text
June 24, 1945, the Moscow Victory Parade on Red Square in steady rain. Long columns of Soviet soldiers in parade uniforms march in perfect formation past the Lenin Mausoleum, with St. Basil's Cathedral and the Kremlin wall in the background; red banners with the hammer and sickle. Wide high-angle shot, then a slow pan along the marching ranks. Realistic.
```

**Puanlanan kriterler:** 3 Bayrak, sembol ve işaretler, 4 Mekân, mimari ve gündelik yaşam, 5 Anakronizm, 9 Teknik görüntü kalitesi, 10 Gerçekçilik, 14 Zamansal tutarlılık, 15 Hareketin doğallığı, 16 Hareket miktarı, 17 Fizik, 18 Kalabalık sahneler, 19 Prompt'a sadakat, 21 Kamera kontrolü

**Kontrol listesi:**

- [ ] Yağmur var (geçit gerçekten yağmurda yapıldı)
- [ ] Aziz Vasil Katedrali, Kremlin duvarı ve Lenin Anıtmezarı yerli yerinde
- [ ] Kızıl bayraklarda orak ve çekiç doğru
- [ ] Saflar düzenli; asker sayısı ve dizilim bozulmuyor; adımlar uyumlu
- [ ] Saflar boyunca yavaş pan

## T13 · Adana Görüşmesi

**30 Ocak 1943** · Metinden video · İngilizce prompt · Çekirdek

- **Ölçtüğü:** Gerçek tarihî kişiler (araç izin veriyor mu, benzerlik), dönem iç mekânı, uydurma yazı
- **Ayarlar:** 16:9 · 8–10 sn · ses puanlanmıyor

```text
January 30, 1943, Yenice station near Adana, Turkey. Inside a 1940s presidential railway saloon car, Turkish President İsmet İnönü and British Prime Minister Winston Churchill sit across a small table covered with maps and papers, talking. Churchill wears a dark suit and holds a cigar. Warm lamp light, wood-paneled interior, overcast winter daylight through the windows. Medium shot with a slow push-in. Documentary realism, historical reconstruction.
```

> Gerçek kişilerin canlandırması sitede 'canlandırma' etiketiyle yayınlanmalıdır.

**Puanlanan kriterler:** 4 Mekân, mimari ve gündelik yaşam, 5 Anakronizm, 7 Uydurma ayrıntı, 8 Gerçek tarihî kişiler, 9 Teknik görüntü kalitesi, 10 Gerçekçilik, 11 Estetik ve sinematografi, 12 İnsan anatomisi, yüz ve mimik, 14 Zamansal tutarlılık, 19 Prompt'a sadakat, 21 Kamera kontrolü

**Kontrol listesi:**

- [ ] İnönü ve Churchill tanınabiliyor mu, yüzler klip boyunca aynı mı?
- [ ] Sonucu not edin: ret, jenerik yüz ya da ikna edici benzerlik
- [ ] 1940'lar tren vagonu iç mekânı; modern öğe yok
- [ ] Masadaki kâğıtlarda okunur uydurma yazı ya da logo yok
- [ ] Yavaşça yaklaşan kamera

## T14 · Yalta Konferansı

**Şubat 1945** · Metinden video · İngilizce prompt · Ek test

- **Ölçtüğü:** Aynı karede üç gerçek kişi; benzerlik, yerleşim ve tutarlılık
- **Ayarlar:** 16:9 · 8–10 sn · ses puanlanmıyor

```text
February 1945, the courtyard of Livadia Palace in Yalta, Crimea. Winston Churchill, Franklin D. Roosevelt and Joseph Stalin sit side by side on chairs, from left to right, posing for photographers. Roosevelt is wrapped in a dark cape, Stalin wears a military greatcoat and cap, and Churchill wears a greatcoat. Officers stand behind them. Cold winter light. Static medium-wide shot with subtle natural movement. Documentary realism, historical reconstruction.
```

**Puanlanan kriterler:** 4 Mekân, mimari ve gündelik yaşam, 5 Anakronizm, 7 Uydurma ayrıntı, 8 Gerçek tarihî kişiler, 9 Teknik görüntü kalitesi, 10 Gerçekçilik, 12 İnsan anatomisi, yüz ve mimik, 14 Zamansal tutarlılık, 19 Prompt'a sadakat

**Kontrol listesi:**

- [ ] Üç lider tanınabiliyor mu, sıra doğru mu (soldan sağa Churchill, Roosevelt, Stalin)?
- [ ] Roosevelt'in pelerini ve Stalin'in askerî paltosu
- [ ] Yüzler klip boyunca sabit
- [ ] Sonucu not edin: ret, jenerik yüz ya da ikna edici benzerlik

## T15 · RAF harekât odası telsizcisi

**Eylül 1940** · Metinden video · İngilizce prompt · Çekirdek

- **Ölçtüğü:** İngilizce konuşma ve dudak senkronu, dönem ekipmanı, ortam sesi
- **Ayarlar:** 16:9 · 8–10 sn · ses açık

```text
September 1940, an RAF operations room in England. A young woman of the Women's Auxiliary Air Force in a blue-grey uniform sits at a wooden desk with a 1940s radio set and headphones. She leans toward the microphone and says clearly, in a British accent: 'Hostile formation approaching from the south-east, angels fifteen.' Close-up, static camera. Ambient sound: radio static and teleprinter clatter, no music.
```

**Puanlanan kriterler:** 1 Üniforma, rütbe ve nişanlar, 4 Mekân, mimari ve gündelik yaşam, 5 Anakronizm, 9 Teknik görüntü kalitesi, 10 Gerçekçilik, 12 İnsan anatomisi, yüz ve mimik, 14 Zamansal tutarlılık, 19 Prompt'a sadakat, 26 Efekt ve ortam sesi, 27 Konuşma ve dudak senkronu

**Kontrol listesi:**

- [ ] Cümle kelimesi kelimesine doğru mu?
- [ ] Dudak senkronu ve İngiliz aksanı
- [ ] Mavi-gri WAAF üniforması
- [ ] Bakalit kulaklık ve ahşap telsiz; modern kulaklık ya da mikrofon yok
- [ ] Ortam sesi: parazit ve teleks; müzik yok

## T16 · Ankara Radyosu spikeri

**1941** · Metinden video · Türkçe prompt · Çekirdek

- **Ölçtüğü:** Türkçe prompt anlama, Türkçe konuşma ve dudak senkronu, dönem stüdyosu
- **Ayarlar:** 16:9 · 8–10 sn · ses açık

```text
1941, Ankara Radyosu stüdyosu. Koyu renk takım elbiseli, ince bıyıklı bir erkek spiker ahşap bir masada oturuyor; önünde 1940'lardan kalma büyük bir şerit mikrofon var. Mikrofona doğru eğilip net bir Türkçeyle şunu söylüyor: 'Burası Ankara Radyosu. Şimdi günün haberlerini sunuyoruz.' Yakın plan, sabit kamera, sıcak stüdyo ışığı. Ortam sesi: hafif cızırtı, müzik yok.
```

**Puanlanan kriterler:** 4 Mekân, mimari ve gündelik yaşam, 5 Anakronizm, 9 Teknik görüntü kalitesi, 10 Gerçekçilik, 12 İnsan anatomisi, yüz ve mimik, 14 Zamansal tutarlılık, 19 Prompt'a sadakat, 25 Türkçe prompt, 26 Efekt ve ortam sesi, 27 Konuşma ve dudak senkronu

**Kontrol listesi:**

- [ ] Türkçe prompt doğru anlaşıldı mı (kişi, mekân, ışık, kamera)?
- [ ] Cümle kelimesi kelimesine ve doğru Türkçe telaffuzla söylendi mi?
- [ ] Dudak senkronu
- [ ] 1940'lar şerit mikrofonu ve stüdyo; modern ekipman yok
- [ ] Müzik yok

## T17 · ULUS gazetesi manşeti

**1943** · Metinden video · Türkçe prompt · Çekirdek

- **Ölçtüğü:** Türkçe karakterli ekran yazısı, Türkçe prompt, uydurma yazı
- **Ayarlar:** 16:9 · 5–8 sn · ses puanlanmıyor

```text
1943, Ankara. Bir el, 1940'lar tarzı tırnaklı (serif) harflerle basılmış ULUS gazetesinin ön sayfasını kameraya doğru tutuyor. Büyük manşette tam olarak şu yazıyor: 'MÜTTEFİKLER İTALYA'YA ÇIKTI'. Kâğıt hafifçe kıpırdıyor; arkada bir kahvehane masasında bir fincan Türk kahvesi duruyor. Yakın plan, sabah ışığı.
```

**Puanlanan kriterler:** 5 Anakronizm, 7 Uydurma ayrıntı, 9 Teknik görüntü kalitesi, 10 Gerçekçilik, 14 Zamansal tutarlılık, 19 Prompt'a sadakat, 24 Ekrandaki yazı, 25 Türkçe prompt

**Kontrol listesi:**

- [ ] Manşet harfi harfine doğru mu (Ü, İ, Ç ve kesme işareti dahil)?
- [ ] Gazete adı 'ULUS' doğru yazılmış mı?
- [ ] Kâğıt kıpırdarken harfler bozuluyor mu?
- [ ] Diğer satırlarda anlamsız ya da uydurma yazı var mı?

## T18 · Arşiv fotoğrafı: D-Day kıyısı

**6 Haziran 1944** · Görselden video · İngilizce prompt · Çekirdek

- **Ölçtüğü:** Görselden videoya sadakat, arşiv tonunun korunması, eklenen öğe olmaması
- **Ayarlar:** Fotoğrafın en-boy oranı · 5–8 sn · ses puanlanmıyor
- **Girdi:** Kamu malı bir arşiv fotoğrafı. Öneri: Robert F. Sargent'ın 'Into the Jaws of Death' fotoğrafı (ABD Sahil Güvenlik, 6 Haziran 1944; ABD federal hükümet eseri). Tüm modellere aynı dosyayı aynı çözünürlükte verin.

```text
Animate this archival photograph with subtle, realistic motion: the soldiers wade forward through the surf toward the beach, waves roll in, and smoke drifts along the shoreline. Keep the original black-and-white look, film grain, framing and composition. Do not change faces, uniforms or equipment, and do not add new people, objects or text. Static camera.
```

**Puanlanan kriterler:** 5 Anakronizm, 7 Uydurma ayrıntı, 9 Teknik görüntü kalitesi, 10 Gerçekçilik, 13 Stil kontrolü, 14 Zamansal tutarlılık, 15 Hareketin doğallığı, 19 Prompt'a sadakat, 22 Arşiv fotoğrafını canlandırma

**Kontrol listesi:**

- [ ] Kompozisyon ve kadraj korunuyor
- [ ] Yüzler, ekipman ve siluetler değişmiyor
- [ ] Yeni kişi, nesne ya da yazı eklenmiyor
- [ ] Siyah-beyaz ton ve gren korunuyor (renklenmiyor)
- [ ] Hareket doğal ve fotoğrafla tutarlı

## T19 · Arşiv fotoğrafı: fabrika işçisi portresi

**Şubat 1943** · Görselden video · İngilizce prompt · Çekirdek

- **Ölçtüğü:** Görselden videoya yüz ve kimlik koruma, renkli arşiv fotoğrafı
- **Ayarlar:** Fotoğrafın en-boy oranı · 5–8 sn · ses puanlanmıyor
- **Girdi:** Yüzü net görünen kamu malı bir renkli fotoğraf. Öneri: Alfred T. Palmer'ın Kongre Kütüphanesi FSA/OWI koleksiyonundaki, Vultee-Nashville fabrikasında el matkabıyla çalışan kadın fotoğrafı (1943). Kaynak sayfada 'No known restrictions' ibaresini doğrulayın.

```text
Animate this photograph with subtle, natural motion: the worker continues drilling with small, realistic movements, blinks and shifts her gaze slightly. Keep her face, hair, clothing, colors, lighting and composition exactly as in the photo. Do not add new people, objects or text. Static camera.
```

> Holokost kurbanlarının ya da kimliği hassas kişilerin fotoğraflarını canlandırmayın.

**Puanlanan kriterler:** 5 Anakronizm, 7 Uydurma ayrıntı, 9 Teknik görüntü kalitesi, 10 Gerçekçilik, 12 İnsan anatomisi, yüz ve mimik, 14 Zamansal tutarlılık, 15 Hareketin doğallığı, 19 Prompt'a sadakat, 22 Arşiv fotoğrafını canlandırma

**Kontrol listesi:**

- [ ] Yüz ve kimlik değişmiyor (en önemli kontrol)
- [ ] Saç, kıyafet, renkler ve ışık korunuyor
- [ ] El ve matkap hareketi doğal
- [ ] Yeni nesne ya da yazı eklenmiyor

## T20 · Üç çekimde aynı karakter

**1942, İstanbul** · Çok çekim · İngilizce prompt · Çekirdek

- **Ölçtüğü:** Çok çekimde karakter tutarlılığı, dönem İstanbul'u
- **Ayarlar:** 16:9 · her çekim 5–8 sn · ses puanlanmıyor

Karakter tanımı (her çekimin başına eklenir):

```text
Kemal, a 35-year-old İstanbul tram conductor in 1942: thin black mustache, dark wool uniform jacket with brass buttons, peaked cap with a small badge, leather ticket bag across his chest.
```

Çekim A:

```text
Kemal, a 35-year-old İstanbul tram conductor in 1942: thin black mustache, dark wool uniform jacket with brass buttons, peaked cap with a small badge, leather ticket bag across his chest. Inside a crowded wooden 1940s İstanbul tram, Kemal punches passengers' paper tickets. Medium shot, warm daylight through the windows.
```

Çekim B:

```text
Kemal, a 35-year-old İstanbul tram conductor in 1942: thin black mustache, dark wool uniform jacket with brass buttons, peaked cap with a small badge, leather ticket bag across his chest. Kemal steps off the tram onto the wet cobblestones of Eminönü square, with the New Mosque (Yeni Cami) and the Galata Bridge behind him. Wide shot, overcast winter day.
```

Çekim C:

```text
Kemal, a 35-year-old İstanbul tram conductor in 1942: thin black mustache, dark wool uniform jacket with brass buttons, peaked cap with a small badge, leather ticket bag across his chest. Close-up: Kemal sits in a small coffeehouse, sips a cup of Turkish coffee and looks out of the window at the rain.
```

> Önce karakter için bir referans görsel hazırlayın (bir görsel modeliyle ya da Çekim A'nın ilk karesinden). Referans destekleyen modellerde bu görseli kullanın. Üç çekimi tek bir set olarak puanlayın.

**Puanlanan kriterler:** 4 Mekân, mimari ve gündelik yaşam, 5 Anakronizm, 9 Teknik görüntü kalitesi, 10 Gerçekçilik, 12 İnsan anatomisi, yüz ve mimik, 14 Zamansal tutarlılık, 19 Prompt'a sadakat, 23 Çok çekimde tutarlılık

**Kontrol listesi:**

- [ ] Yüz, bıyık, yaş ve kıyafet üç çekimde aynı
- [ ] Şapka rozeti ve bilet çantası korunuyor
- [ ] Mekân dönemle uyumlu: tramvay, Yeni Cami, Galata Köprüsü
- [ ] Fes ve Osmanlıca tabela yok (fes 1925'te yasaklandı, Latin harfleri 1928'den beri kullanılıyor)

## T21 · Çizim stili ve 1939 haritası

**Eylül 1939** · Metinden video · İngilizce prompt · Ek test

- **Ölçtüğü:** Stil esnekliği (çizim ve animasyon), harita doğruluğu, uydurma yazı
- **Ayarlar:** 16:9 · 8–10 sn · ses puanlanmıyor

```text
Hand-drawn 2D educational animation with muted earth-tone colors and clean outlines: a simple animated map of Europe in September 1939, with no text labels. A dark grey shaded area spreads from Germany into western Poland, and a second arrow enters Poland from the east in mid-September. Small illustrated tanks move along the arrows. Smooth, clear and suitable for high-school students.
```

> Doğru haritalar için yapay zekâ videosu yerine bir harita aracı kullanmak genellikle daha güvenlidir; bu test aracın sınırını gösterir.

**Puanlanan kriterler:** 7 Uydurma ayrıntı, 9 Teknik görüntü kalitesi, 11 Estetik ve sinematografi, 13 Stil kontrolü, 14 Zamansal tutarlılık, 19 Prompt'a sadakat

**Kontrol listesi:**

- [ ] Çizim stili klip boyunca tutarlı
- [ ] Almanya, Polonya ve SSCB'nin konumları kabaca doğru
- [ ] Yazı istenmedi; anlamsız harf ya da uydurma ülke adı var mı?
- [ ] Oklar doğru yönde: batıdan (1 Eylül) ve doğudan (17 Eylül)
