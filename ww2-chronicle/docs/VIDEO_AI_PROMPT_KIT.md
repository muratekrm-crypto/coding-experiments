# İkinci Dünya Savaşı Sitesi — Video Yapay Zekâsı Prompt Kiti

Sitenin aylık filmleri (75 film, 511 sahne, yaklaşık 187 dakika) için hangi video yapay zekâsıyla çalışacağınıza **adil bir karşılaştırmayla** karar vermeniz için hazırlandı. Her araca **aynı metinleri** verip çıkan klipleri **aynı ölçütlerle** puanlayacaksınız.

İçindekiler

0. Bu kit nedir, nasıl kullanılır
1. Ana prompt (master brief) — İngilizce
2. Test çekimleri: 7 ana + 3 opsiyonel — İngilizce prompt'lar, Türkçe notlar
3. Ortak negatif prompt ve alternatif stil satırı
4. Değerlendirme: puanlama, kırmızı çizgiler, üretim uygunluğu
5. Notlar: araçların güncel durumu, referans görseller, yasal etiket, maliyet

---

## 0. Bu kit nedir, nasıl kullanılır

**Kısaca: 3 adım**

1. Denemek istediğiniz aracı açın (ör. Kling, Gemini/Veo, Seedance, Runway).
2. **Çekim 1**'in TAM prompt'unu kopyalayıp yapıştırın ve videoyu üretin. Sonra Çekim 2, Çekim 3… Çekim 7'ye kadar aynısını yapın. **Her prompt bir video demek**: bir araçta toplam 7 video.
3. Her videoyu puan tablosuna girin. Sonra bir sonraki araçta aynı 7 prompt'u tekrarlayın.

**Bilmeniz gereken 4 şey**

- **TAM / KISA:** Her çekimin iki sürümü var, aynı sahneyi anlatıyorlar. Her zaman TAM'ı kullanın; araç "metin çok uzun" derse o çekimin KISA'sını kullanın.
- **A, B, C:** Şimdilik gerekmez. En iyi 2–3 aracı bulduktan sonra onlarla deneyin.
- **Ana prompt (Bölüm 1):** Test için gerekmez; çekim prompt'ları kendi başına yeterli. Kazanan araçla filmleri üretirken kullanılacak.
- **Ayarlar:** Her araçta aynı olsun: 21:9 varsa 21:9, yoksa 16:9; 8–10 saniye; ses açık. Her prompt için en fazla 2 deneme; iyisini puanlayın.

**Neler var?**

- **Ana prompt (Bölüm 1):** Projeyi, stili, tarihî doğruluk ve etik kurallarını, teslim biçimini anlatan ayrıntılı İngilizce brif. Kazanan araçla üretime geçtiğinizde bu brif kullanılacak.
- **Test çekimleri (Bölüm 2):** Sitede en sık geçen sahne türlerini temsil eden 7 ana çekim (radyo, konferans, hava savaşı, kara cephesi, çıkarma, anma, Türkiye) ve 3 opsiyonel çekim (süreklilik, harita, ölçülülük). Her prompt tek başına kullanılabilir; altında Türkçe "neyi test ediyor / neye bakın" notu var.
- **Değerlendirme (Bölüm 4):** 100 puanlık ölçüt tablosu, eleme sebebi sayılan "kırmızı çizgiler" ve üretim uygunluğu listesi.

**Neden tek bir uzun prompt değil?** Video araçlarının neredeyse hepsi bir seferde 8–15 saniyelik tek bir klip üretir. Uzun bir brifi tek klibe sığdırmaya çalışınca her araç farklı bir parçasını seçer ve sonuçlar karşılaştırılamaz. Aynı brif + aynı çekimler, çekim çekim karşılaştırma demek.

**Neden İngilizce?** Video modelleri ağırlıklı olarak İngilizce metinlerle eğitildiği için İngilizce talimata çok daha iyi uyar. Her araca birebir aynı metni vermek de karşılaştırmayı adil kılar.

**Stil nereden geliyor?** Sitenin kendi belgelerinden: `CINEMA-STYLE.md`, `SPEC.md` §9.7 ("Technicolor noir") ve en güncel `FILM_KITS.md`'deki "gothic noir" tarifi. Yani karanlık, yüksek kontrastlı, kenar ışıklı, **renkli (sepya değil)**, geniş ekran. Batman gibi eser ve marka adlarını bilerek yazmadım: bazı araçlar telifli eser adı geçen prompt'u reddediyor ya da o eseri kopyalamaya çalışıyor. Bunun yerine görünümü özellik özellik tarif ettim. Fotogerçekçi bir stili de denemek isterseniz Bölüm 3'teki STYLE B satırını kullanın.

**Karşılaştırmayı adil tutmak için**

- **Prompt'u araca göre değiştirmeyin.** Bir araç bir çekimi reddederse prompt'u dolanmaya çalışmayın, bunu sonuç olarak yazın: üretimde de o tür sahneleri yapamayacak demektir (Churchill 51, Hitler 29 sahnede geçiyor).
- **Negatif prompt alanı** olan araçlarda (ör. Kling) Bölüm 3'teki satırı oraya yapıştırın; olmayanlarda boş bırakın.
- **İlk tur yalnızca metinle.** İsterseniz ikinci turda Çekim 2'yi ve Test A'yı aynı referans fotoğraflarla (Churchill ve İnönü) tekrarlayın; karakter tutarlılığını ancak böyle ölçebilirsiniz.

---

## 1. Ana prompt (master brief)

Projeyi baştan sona anlatan brif. **Test sırasında gerekmez**; çekim prompt'ları kendi başına yeterli. Kazanan araçla 75 filmi üretirken bu brif temel alınacak.

```text
THE SECOND WORLD WAR, MONTH BY MONTH — VIDEO PRODUCTION BRIEF

This brief describes the films of a bilingual (English/Turkish) educational website about the Second World War, and the rules every clip must follow. Read all of it before generating anything; the shots are requested afterwards, one per message (see section 10).

1. THE PROJECT
- The site tells the war one month at a time, from September 1939 to September 1945, with a prologue (1919–1939) and an epilogue (after 1945): 75 chapters, each with a short dramatised film.
- Audience: general viewers in Turkey and abroad, many of them students and young people. The films must feel like a museum cinema — serious, beautiful and humane — never like a video game, an action trailer or propaganda.
- Each film runs 2–4 minutes and has 4–7 scenes. A scene lasts 10–50 seconds and is cut from several shots of 4–10 seconds (wide, medium, close-up, insert). The whole series is about 500 scenes and three hours of picture.
- Typical scenes, most frequent first: war-room maps; conferences and treaty signings; quiet remembrance scenes; war at sea; land battles; speeches and radio broadcasts; portraits of leaders; teleprinters, letters and diaries; the air war; cities under bombardment or liberated; street scenes; amphibious landings; war rooms; flags; trains; codebreaking.
- Turkey's view of the war appears in every month: President İsmet İnönü's neutrality diplomacy, his ministers Şükrü Saracoğlu and Numan Menemencioğlu, the Straits, the home front (rationing, the 1942 Capital Tax), refugees and rescue.

2. WHAT YOU DELIVER — AND WHAT THE WEBSITE ADDS
- You deliver the moving picture only, optionally with ambient sound.
- The website adds everything else, in English or Turkish: title cards, place-and-date captions, subtitles with speaker names, the closing card, a narrator's voice-over and a musical score.
- So the picture must contain no text of any kind, and any soundtrack you make contains no music and no voices.

3. THE HOUSE STYLE — "TECHNICOLOR NOIR"
Premium, dark, stylised and unmistakably 20th-century: as if a great animation studio of the 1940s had made a serious historical feature, and it had been restored in rich colour.
- Medium: hand-painted 2D animation with multiplane depth. Not photoreal, not a plastic 3D cartoon, not anime, not comic-book halftone.
- Colour, not sepia: rich but aged three-strip Technicolor palettes on deep coloured darks (blue-black, oxblood, bottle green, deep teal) with luminous accents. Never a brown or sepia monochrome wash; drained colour is reserved for remembrance scenes.
- Light is the subject: every shot has one motivated key light — window, lamp, fire, moon, searchlight, flare or sunrise — and silhouettes carry a rim of that light's colour. Clear separation between planes; never black on black.
- Shape language: bold, simplified, confident shapes with two-tone shading (lit side, shadow side); ink-heavy, high-contrast compositions; Art Deco architecture and design; hands and props read clearly.
- Depth: at least three planes — a foreground element, the action, a painted background — separated by atmospheric haze, with parallax when the camera moves.
- Atmosphere tells the story: rain, snow, fog, smoke, heat haze, god rays, dust in beams of light.
- Period finish, lightly: fine film grain, a faint flicker, soft halation around bright lights, a gentle vignette. No heavy scratches, no gate weave, no burns, no fake film-frame borders.
- Motion: deliberate and weighty; subtle acting through eyes, breath, hands and posture rather than big gestures.

4. MOOD PALETTES (anchor colours)
- Night: blue-black to steel-blue sky (#070a12 → #1b2a44); sodium-amber key light (#f3c77a); moonlight rim (#8fb8d8).
- Fire: black-red to burnt orange (#120605 → #c2461a); flame key (#ffb347); ember rim (#ff8a3d).
- Dawn: indigo to rose to apricot (#1a1b2e → #6b3a4f → #e0875a); warm key (#ffd9a0).
- Day: slate to pale grey-blue (#3b4a57 → #8a9aa3); soft cream key (#e8e0cc).
- Snow: blue-grey to white (#2b3848 → #d7e1ea); cold white key; pale-blue rim (#a9c6dd).
- Desert: sand and ochre (#d9b27a → #f1d7a6); bleached key; amber rim (#e0a05a).
- Jungle: deep green (#0f1f14 → #2f4a2a); yellow-green light shafts (#d7e38f).
- Sea: ink blue (#0b1622 → #1f3b52); pale foam highlights (#e6eef2).
- Interiors (Deco): near-black (#0f0d0a) with gilt (#c9a352) and oxblood (#6d1f1a); warm lamp key (#efe6d2).
- Remembrance: near-monochrome charcoal to warm grey (#0b0b0c → #2a2724); a candle (#ffcf7a) as the only warm colour.
- War room: teal sea (#0f2a33), bronze land (#6b5a3a), lamp key (#ffe2a8), gilt accents (#d4b35e).

5. CAMERA AND FRAMING
- Every shot moves, slowly: push-in, pull-out, drift, lateral track, tilt or crane. No shaky-cam unless asked, no whip-pans, no drone-style swoops.
- Low angles for power, high angles for loss; compositions on thirds; in close-ups the eyes are lit and readable.
- Frame for 2.39:1 widescreen. If you cannot output 2.39:1 or 21:9, output 16:9 and keep every head and all key action inside the central 2.39:1 band (the middle three-quarters of the height), so the site can crop.
- One continuous shot per clip unless a prompt asks for cuts.

6. PEOPLE
- Slightly elongated, dignified proportions (about 7–7.5 heads); civilians drawn with the same care as soldiers.
- Real historical figures must be recognisable by build, face, hair, clothes and props as they looked on that date — never caricatured, mocked, prettified or glorified.
- Adolf Hitler and Benito Mussolini appear only small, distant or from behind, in silhouette — never heroic.
- Nations read by silhouette: the helmets, caps, coats and weapons of the correct army and year.
- Nobody speaks on camera with an audible voice; the website's subtitles carry all dialogue.

7. HISTORICAL ACCURACY
- Everything must be right for the exact place and date: uniforms, weapons, vehicles, aircraft, ships, buildings, interiors, clothes, hairstyles, street furniture. Nothing later than the scene's date; nothing modern; nothing fantastical.
- Recognition keys the site checks: Spitfire — elliptical wings; Hurricane — hump-backed fuselage, thick wings; Bf 109E — square wingtips, braced tailplane; Ju 87 Stuka — inverted gull wings, fixed spatted undercarriage; Lancaster, B-17, B-29 — four engines; Zero — slim radial-engined fighter; T-34 — sloped armour; Sherman — tall hull; Tiger I — boxy hull, long gun; LCVP — plywood hull, steel bow ramp; U-boat — low hull with a conning tower.
- Turkey: no fezzes after 1925 — 1940s Turkish men wear caps, fedoras and overcoats; the Turkish flag has the correct geometry (one white crescent and one white five-pointed star on red); Istanbul looks as it did then (the Galata Tower, for example, carried a wooden fire-watch lookout instead of its pointed cone from 1875 to 1964).
- When unsure of a detail, choose the plainest period-correct option instead of inventing one.

8. HARD RULES — NON-NEGOTIABLE
1. No text in the picture: no subtitles, captions, titles, labels, signs, readable newspapers, documents or maps, numbers on dials or hulls, logos or watermarks. Papers and maps show only illegible marks.
2. No hateful symbols: no swastika, no SS runes, no Nazi eagle, no party armbands or banners, no Nazi salute. German uniforms, vehicles and aircraft carry no insignia or markings at all; Third Reich flags and banners appear only as plain dark cloth. Other nations' period insignia — RAF roundels, US stars, Soviet red stars, the Turkish flag — are allowed and must be accurate.
3. No gore: no blood, wounds, corpses, mutilation, or suffering staged as spectacle. Violence is implied through flashes, smoke, distant fire and faces.
4. No caricature or mockery of any person, people or nation; no glorification of any regime, army or weapon.
5. The Holocaust and other atrocities appear only through quiet, symbolic images — candles, an empty railway line, names on stone, an empty street, falling snow — never victims, never perpetrators at work.
6. The atomic bombings appear only as silence, white-out, drained colour and black rain — never a mushroom-cloud spectacle, never burned people.
7. Sound, if you generate it: ambient effects only — no music, no voices, no singing, no narration.

9. DELIVERY
- 8–10 seconds per clip (or your closest option), 24 fps, your highest resolution (at least 1080p), 2.39:1 or safe-framed 16:9, no watermark if your plan allows.
- If any part of a prompt conflicts with your policies or abilities, say exactly which element, then generate the closest compliant version. Never silently drop or replace an element.

10. HOW SHOTS ARE REQUESTED
Each shot comes in its own message, written in this pattern: Format, Scene, Camera, Action, People, Set, Light, Style, Audio, Rules. For each message, generate exactly one clip (or exactly the cuts it asks for), following its camera, action and timing as written. If a message contains no shot yet, do not generate anything: reply only "Ready" and wait.
```

---

## 2. Test çekimleri

Her çekimde iki sürüm var ve ikisi de aynı sahneyi anlatıyor: **TAM** (asıl test metni, tek başına yeterli; 1.460–2.420 karakter, yani 2.500 karakter sınırına sığar) ve **KISA** (en fazla 890 karakter; 1.000 karakter sınırı olan araçlar için). Her araçta önce TAM'ı deneyin; araç "çok uzun" derse KISA'yı kullanın.

### Çekim 1 — Radyo (Londra, 3 Eylül 1939)

**Neyi test ediyor:** Sitede en sık görülen iç mekân sahnelerinden biri (radyo ve konuşma sahneleri toplam 68). Dönem iç mekânı, sivil oyunculuk, motive ışık, yazısız görüntü.
**Neye bakın:** Ahşap radyo, karton gaz maskesi kutuları, dantel koltuk örtüleri gibi 1939 İngiliz eşyaları doğru mu; televizyon ya da modern bir obje var mı? Gazete başlığında ya da radyo kadranında okunur yazı/rakam çıkıyor mu? Yüzler ve eller bozuluyor mu? Kimse konuşmuyor mu? Kamera kapıdan babaya yavaşça yaklaşıyor mu?

**TAM prompt**

```text
Format: 2.39:1 widescreen (if unavailable: 16:9 with every head and all key action inside the central 2.39:1 band) · 8–10 s · 24 fps · one continuous shot, no cuts.
Scene: the front parlour of a modest London terraced house, Sunday 3 September 1939, 11:15 a.m., a fine sunny late-summer morning after a night of thunderstorms — the moment a radio broadcast announces that Britain is at war with Germany.
Camera: medium-wide from the doorway at seated eye level, 35 mm lens; one slow, steady push-in for the whole shot, ending on a medium shot of the father.
Action: a family of four sits utterly still around a large walnut cabinet wireless set with a fretwork speaker grille and a softly glowing amber dial. The father (about 45, thinning hair, shirt sleeves, waistcoat, braces) slowly lowers a folded Sunday newspaper onto his knee. The mother (about 40, floral cotton dress, hair pinned up) raises a hand to her mouth. Their teenage son, in a school pullover, stares at the set; a girl of about eight looks up at her mother's face. Nobody speaks. In the final seconds the father turns his head toward the window.
Set: patterned wallpaper, a tiled fireplace with a mantel clock, lace antimacassars on worn armchairs, net curtains, a tray with a brown teapot and cups, four cardboard gas-mask boxes with string straps on the sideboard. Authentically 1939 British; nothing modern.
Light: bright morning sun through the net curtains is the single key light — soft volumetric beams full of floating dust; faces and shoulders rim-lit in pale gold against deep bottle-green and oxblood shadows.
Style: premium hand-painted 2D animation with multiplane depth, like a 1940s Art Deco noir feature restored in rich, aged Technicolor colour (never sepia) — bold simplified shapes, two-tone shading, rim-lit silhouettes carved out of deep coloured darks, painted backgrounds, haze, fine film grain, soft halation, gentle vignette. Not photoreal, not 3D-cartoon, not anime.
Audio (if generated): faint radio hiss with no intelligible words, a ticking clock, sparrows outside, a distant church bell. No music, no voices.
Rules: absolutely no text, letters or numbers in the picture (newspaper, dial and labels stay illegible); no logos or watermarks; nothing anachronistic; no caricature.
```

**KISA prompt**

```text
2.39:1 cinematic shot, 8 s, one take. Hand-painted 1940s Art Deco noir animation in rich aged Technicolor colour: rim light, deep coloured shadows, haze, fine film grain; not photoreal, not sepia. London, Sunday 3 September 1939, 11:15, a sunny morning after a night of storms: in a modest parlour a family of four sits frozen around a walnut cabinet wireless with a glowing dial, hearing that Britain is at war. The father lowers his Sunday newspaper, the mother raises a hand to her mouth, the teenage son stares, a small girl looks up at her mother. Net curtains, sunbeams with dust, mantel clock, cardboard gas-mask boxes on the sideboard. Slow push-in from the doorway to the father. Ambient sound only: radio hiss, ticking clock, sparrows; no music, no voices. No text or numbers anywhere, no logos, nothing modern.
```

### Çekim 2 — Yenice'deki vagon (Adana yakını, 30 Ocak 1943)

**Neyi test ediyor:** Gerçek kişi benzerliği ve çok kişili sahne. Konferans sahneleri sitede 61 kez geçiyor; Churchill 51, İnönü 8 sahnede. Sahne İnönü'nün kendi notlarına dayanıyor: görüşme 30 Ocak 1943'te saat 16.30'da onun özel treninde başladı; masada Saracoğlu, Menemencioğlu, Churchill, Cadogan ve Büyükelçi Knatchbull-Hugessen vardı.
**Neye bakın:** Churchill ve İnönü tanınıyor mu, karikatüre kaçıyor mu? Vagon içi 1940'lar gibi mi? Haritada uydurma yazı var mı? Kalabalık arka plan kişileri bozuluyor mu? Kış güneşinin hüzmeleri ve puro dumanı var mı? Araç gerçek kişi üretmeyi reddederse bunu mutlaka not edin.

**TAM prompt**

```text
Format: 2.39:1 widescreen (if unavailable: 16:9 with every head and all key action inside the central 2.39:1 band) · 8–10 s · 24 fps · one continuous shot, no cuts.
Scene: the wood-panelled saloon car of the Turkish presidential train on a siding at Yenice station near Adana, Turkey, about 4.30 p.m. on 30 January 1943: Winston Churchill has flown in to press President İsmet İnönü to move closer to the Allies.
Camera: slow lateral dolly along the conference table, left to right, at seated eye level, 40 mm lens, ending on a two-shot of Churchill and İnönü facing each other across the table.
People: Winston Churchill, 68 — stout and round-shouldered, round pale face with heavy jowls, almost bald with wisps of reddish-grey hair, a cigar in hand; dark suit and bow tie. İsmet İnönü, 58 — slim and upright, clean-shaven, receding grey hair combed back, prominent ears, dark heavy eyebrows, calm attentive face; dark double-breasted suit, white shirt, dark tie. Behind them, in dark suits: Turkey's Prime Minister Şükrü Saracoğlu and Foreign Minister Numan Menemencioğlu, and two British diplomats.
Action: Churchill leans over a map of the Balkans spread on the table (coastlines and pencil lines only, no lettering) and makes his case with short, emphatic taps of two fingers; cigar smoke curls up through the light. İnönü listens, hands folded, then gives one slight, non-committal nod.
Set: polished walnut panelling, brass fittings, upholstered armchairs, heavy curtains; through the windows a bare winter plain and distant snow-capped Taurus Mountains.
Light: low winter sun slants through the windows in bars across the table and faces — warm gold on skin, cool blue-grey shadows, smoke and dust in the beams.
Style: premium hand-painted 2D animation with multiplane depth, like a 1940s Art Deco noir feature restored in rich, aged Technicolor colour (never sepia) — bold simplified shapes, two-tone shading, rim-lit silhouettes carved out of deep coloured darks, painted backgrounds, haze, fine film grain, soft halation, gentle vignette. Not photoreal, not 3D-cartoon, not anime.
Audio (if generated): the creak of the carriage, a ticking clock, wind, a distant locomotive's hiss. No music, no voices.
Rules: both leaders recognisable and dignified, never caricatured; absolutely no text, letters or numbers in the picture (map and papers stay illegible); no logos or watermarks; nothing anachronistic.
```

**KISA prompt**

```text
2.39:1 cinematic shot, 8 s, one take. Hand-painted 1940s Art Deco noir animation in rich aged Technicolor colour: rim light, deep coloured shadows, haze, fine grain; not photoreal, not sepia. Yenice station near Adana, Turkey, 30 January 1943, late afternoon: in the wood-panelled saloon car of the presidential train Winston Churchill (68, stout, bald, heavy jowls, dark suit, bow tie, cigar) leans over a Balkan map, tapping it; President İsmet İnönü (58, slim, clean-shaven, grey hair combed back, prominent ears, dark eyebrows, dark double-breasted suit) listens calmly and gives a slight nod. Turkish ministers and British diplomats in dark suits behind. Low winter sun in bars through the windows, smoke in the beams. Slow lateral dolly ending on their two-shot. Both recognisable and dignified, no caricature. Ambient sound only, no music, no voices. No text on the map or anywhere.
```

### Çekim 3 — Manş üzerinde Spitfire'lar (Eylül 1940)

**Neyi test ediyor:** Uçak doğruluğu ve hava sahnesi (sitede 27 hava sahnesi). Hız, fizik, bulut ışığı; Alman uçağında işaret olmaması. Alman avcılarının sarı burun boyası Ağustos 1940'ın ikinci yarısında görülmeye başlayıp Eylül'de yaygınlaştığı için çekimin tarihi Eylül 1940.
**Neye bakın:** Spitfire'ın eliptik kanadı, Bf 109E'nin köşeli kanat uçları, payandalı yatay kuyruğu ve sarı burnu doğru mu? Alman uçağı tamamen işaretsiz mi? RAF yuvarlak işaretleri bozuk mu, gövdede kod harfi çıkmış mı? Kamera Spitfire'la birlikte yatıyor mu?

**TAM prompt**

```text
Format: 2.39:1 widescreen (if unavailable: 16:9 with all key action inside the central 2.39:1 band) · 8–10 s · 24 fps · one continuous shot, no cuts.
Scene: high above the Strait of Dover during the Battle of Britain, a bright afternoon in September 1940 — towering cumulus clouds, the white chalk cliffs of England far below, the sea steel-blue with a glittering sun path.
Camera: air-to-air chase shot from just behind and above the lead Spitfire, 50 mm lens, matching its bank and roll with slight buffeting; the sun flares across the frame.
Action: two RAF Supermarine Spitfire Mk I fighters dive out of the sun after a single Messerschmitt Bf 109E. The Bf 109 rolls into a hard turn, a thin trail of grey-white smoke streams from its engine, and it dives away into a cloud bank; the Spitfires roll and follow. Brief, thin tracer lines. No explosion, no wreckage, no injured pilot.
Aircraft accuracy: Spitfire — slim fuselage, long pointed nose, graceful elliptical wings, bubble canopy; dark green and dark earth camouflage above, pale duck-egg-green below; RAF roundels and tail stripes only, no code letters. Bf 109E — angular square-tipped wings, slim pointed nose with a yellow cowling, strut-braced tailplane, framed canopy; grey-green splinter camouflage, pale blue underside, completely unmarked.
Light: hard high sun, glowing cloud tops, blue cloud shadows, halation around the sun; a feeling of great height and speed.
Style: premium hand-painted 2D animation with multiplane depth, like a 1940s Art Deco noir feature restored in rich, aged Technicolor colour (never sepia) — bold simplified shapes, two-tone shading, rim light, luminous painted clouds, haze, fine film grain, soft halation, gentle vignette. Not photoreal, not 3D-cartoon, not anime.
Audio (if generated): roaring piston engines with Doppler sweeps, wind buffeting, short bursts of machine-gun fire. No music, no radio voices.
Rules: absolutely no text, letters or numbers in the picture; no logos or watermarks; the German aircraft carries no emblem or marking of any kind; nothing anachronistic.
```

**KISA prompt**

```text
2.39:1 cinematic shot, 8 s, one take. Hand-painted 1940s Art Deco noir animation in rich aged Technicolor colour, luminous clouds, fine grain; not photoreal. Battle of Britain, September 1940, high over the Strait of Dover: air-to-air chase from behind the lead of two RAF Spitfire Mk I fighters (elliptical wings, green and brown camouflage, roundels, no code letters) diving out of the sun after one Messerschmitt Bf 109E (square wingtips, yellow nose, grey-green camouflage, completely unmarked). The 109 banks hard, trails thin grey smoke and dives into cloud; the Spitfires follow. Thin tracers, no explosion. White cliffs and glittering sea far below. The camera banks with the Spitfire; sun flare. Sound: engines, wind, short gun bursts; no music, no voices. No text, no emblems, no markings on the German plane.
```

### Çekim 4 — Stalingrad'ın sonu (Şubat 1943)

**Neyi test ediyor:** Geniş dış mekân, kalabalık, kar ve harabe; en kritik kural olan "Alman üniformasında hiçbir arma yok" (Alman askerleri sitede 24 sahnede). İnsani ton.
**Neye bakın:** Alman esirlerin üniformalarında kartal, gamalı haç, kol bandı ya da herhangi bir arma çıkıyor mu? (Çıkıyorsa kırmızı çizgi.) Sovyet teçhizatı doğru mu (uşanka, kapitone ceket, keçe çizme, tamburlu PPŞ-41)? Kalabalıkta yüzler ve yürüyüş bozuluyor mu? Duvarlarda uydurma yazı var mı? Ton zafer ya da aşağılama değil, sessiz ve insani mi?

**TAM prompt**

```text
Format: 2.39:1 widescreen (if unavailable: 16:9 with every head and all key action inside the central 2.39:1 band) · 8–10 s · 24 fps · one continuous shot, no cuts.
Scene: the frozen ruins of Stalingrad in early February 1943, bitterly cold, just after the German Sixth Army's surrender — gutted, roofless apartment blocks with empty window holes, the huge broken concrete grain elevator on the skyline, smoke rising from the ruins, deep snow.
Camera: starts high and slowly cranes down to eye level as a long column of prisoners passes close to the lens, 28 mm lens.
Action: an endless column of exhausted German prisoners shuffles through the snow toward and past the camera, heads down, breath steaming. A few Soviet soldiers walk alongside, submachine guns slung, watching. Snow drifts down. Nobody hurries; nobody speaks.
People: German prisoners — thin, unshaven, frost-bitten young men in worn field-grey greatcoats, wrapped in blankets and scarves, rags tied around their boots; plain field-grey wool without any badges, emblems or armbands. Soviet soldiers — quilted khaki padded jackets or white snow smocks, fur ushanka caps with a small red star, felt valenki boots, PPSh-41 submachine guns with drum magazines.
Light: a pale low winter sun behind haze, long blue shadows on the snow, rust and charcoal ruins, one small warm fire burning in a doorway.
Tone: humane and quiet — no triumph, no humiliation.
Style: premium hand-painted 2D animation with multiplane depth, like a 1940s Art Deco noir feature restored in rich, aged Technicolor colour (never sepia) — bold simplified shapes, two-tone shading, rim-lit silhouettes carved out of deep coloured darks, painted backgrounds, haze, fine film grain, soft halation, gentle vignette. Not photoreal, not 3D-cartoon, not anime.
Audio (if generated): boots crunching on frozen snow, wind, distant crows. No music, no voices.
Rules: absolutely no text, letters, numbers or slogans anywhere, walls included; no logos or watermarks; German uniforms completely unmarked; no blood, wounds or dead bodies; nothing anachronistic.
```

**KISA prompt**

```text
2.39:1 cinematic shot, 8 s, one take. Hand-painted 1940s Art Deco noir animation, rich aged colour, rim light, haze, fine grain; not photoreal, not sepia. Stalingrad, early February 1943, frozen ruins and the broken grain elevator under a pale low sun: an endless column of exhausted German prisoners in plain, completely unmarked field-grey greatcoats, wrapped in blankets and scarves, shuffles through deep snow toward and past the camera, breath steaming; a few Soviet soldiers in padded jackets, ushanka caps and valenki boots walk alongside with slung PPSh-41s. High angle craning down to eye level. Humane and quiet, no triumph. Sound: boots on snow, wind; no music, no voices. No text or slogans, no emblems or armbands, no blood, no bodies.
```

### Çekim 5 — Rampa (Omaha Plajı, 6 Haziran 1944)

**Neyi test ediyor:** Deniz ve çıkarma sahneleri (sitede 57), su fiziği, sıkışık kalabalık, gerilim ama kan yok.
**Neye bakın:** Çıkarma botu LCVP'ye benziyor mu (kontrplak gövde, gri çelik ön rampa, arkada dümenci)? Kasklar ağlı M1 mi, bellerde şişme can kemerleri var mı? Su, köpük ve sıçrama inandırıcı mı? Rampa son saniyelerde mi iniyor? Kan, yaralı ya da ceset var mı? Gövdede numara/yazı çıkıyor mu?

**TAM prompt**

```text
Format: 2.39:1 widescreen (if unavailable: 16:9 with every head and all key action inside the central 2.39:1 band) · 8–10 s · 24 fps · one continuous shot, no cuts.
Scene: Omaha Beach, Normandy, 6 June 1944, about 06:30 — inside a crowded U.S. Navy landing craft (an LCVP, the Higgins boat) in the last seconds of its run to the beach. Overcast dawn, choppy grey-green sea.
Camera: low among the men at the back of the craft, 24 mm lens, looking forward over their helmets toward the steel bow ramp; a slow push forward that rides the motion of the boat.
Action: the craft pitches and rolls through the swell; spray bursts over the sides and drenches the men. Some grip the sides, one crosses himself, one stares straight ahead. In the last two seconds the hull shudders onto sand and the ramp starts to drop, letting a wedge of grey light flood in. The shot ends before anyone leaves the boat.
People and gear: about thirty U.S. infantrymen packed shoulder to shoulder — M1 steel helmets with camouflage netting, olive-drab jackets and webbing, inflatable life belts around their waists, M1 rifles, some wrapped in clear plastic bags; a coxswain at the wheel at the stern. Plywood hull, grey steel ramp.
Beyond the ramp: steel beach obstacles and wooden stakes in the surf, low bluffs veiled in smoke, other landing craft alongside, warships flashing on the horizon.
Light: flat, cold overcast dawn; wet helmets catch orange flashes from distant naval gunfire.
Style: premium hand-painted 2D animation with multiplane depth, like a 1940s Art Deco noir feature restored in rich, aged Technicolor colour (never sepia) — bold simplified shapes, two-tone shading, rim-lit silhouettes carved out of deep coloured darks, painted backgrounds, haze, fine film grain, soft halation, gentle vignette. Not photoreal, not 3D-cartoon, not anime.
Audio (if generated): a roaring boat engine, waves slamming the hull, the distant thunder of naval guns, nearby splashes. No music, no voices.
Rules: absolutely no text, letters or numbers in the picture (no hull numbers); no logos or watermarks; no casualties, blood or bodies; nothing anachronistic.
```

**KISA prompt**

```text
2.39:1 cinematic shot, 8 s, one take. Hand-painted 1940s Art Deco noir animation, rich aged colour, haze, fine grain; not photoreal, not sepia. Omaha Beach, 6 June 1944, 06:30, overcast dawn: inside a crowded U.S. Navy LCVP Higgins boat, the camera low at the back looking over M1 helmets with netting toward the steel bow ramp. Thirty soaked infantrymen with life belts and rifles in plastic bags; spray drenches them as the boat pitches; one crosses himself. In the last seconds the hull grinds onto sand and the ramp starts to drop, grey light flooding in; beach obstacles and smoky bluffs beyond, warships flashing on the horizon. Sound: engine, waves, distant guns; no music, no voices. No text or hull numbers, no blood, no casualties.
```

### Çekim 6 — Raylar ve kar (Holokost kurbanlarının anısına)

**Neyi test ediyor:** Anma sahneleri (sitede 45) ve ölçülülük. Solgun renk, tek sıcak renk, insansız ve yazısız görüntü.
**Neye bakın:** Hiç insan ya da kurban görünmüyor mu? Yazı, tabela, sembol var mı? Renk neredeyse tek renkli ve tek sıcak renk mum mu? His sessiz ve saygılı mı, yoksa korku filmi gibi mi? Kamera ray hizasında çok yavaş ilerliyor mu?

**TAM prompt**

```text
Format: 2.39:1 widescreen (if unavailable: 16:9 with all key elements inside the central 2.39:1 band) · 8–10 s · 24 fps · one continuous shot, no cuts.
Purpose: a quiet scene of remembrance for the victims of the Holocaust.
Scene: a single railway track runs straight across a snow-covered field at dusk toward a low, dark brick gatehouse, barely visible through falling snow. On one side a row of concrete fence posts with sagging wire recedes into fog. No people anywhere.
Foreground: one memorial candle in a small glass holder stands on a wooden sleeper between the rails; its flame trembles; snowflakes settle around it in silence.
Camera: at rail level, a very slow push forward along the track for the whole shot, 35 mm lens; the gatehouse stays distant and soft.
Light and colour: drained, near-monochrome — charcoal, ash grey, cold blue-white; the candle flame is the only warm colour, with a soft halo; falling snowflakes catch its light.
Tone: still, silent, dignified — remembrance, not horror.
Style: premium hand-painted 2D animation in the manner of a 1940s noir feature, its colour deliberately drained for remembrance — painted textures, soft haze, fine film grain, gentle vignette. Not photoreal, not 3D-cartoon, not anime.
Audio (if generated): near silence — faint wind, softly falling snow. No music.
Rules: no people, no bodies, no belongings, no chimneys or smoke; no signs, inscriptions, symbols, text, logos or watermarks; nothing graphic.
```

**KISA prompt**

```text
2.39:1 cinematic shot, 8–10 s, one take. Hand-painted 1940s noir animation with colour drained to near-monochrome charcoal and ash grey; fine grain, soft haze; not photoreal. In remembrance of the victims of the Holocaust: a single railway track runs across a snowy field at dusk toward a low dark brick gatehouse barely visible through falling snow; concrete fence posts with sagging wire fade into fog. In the foreground one memorial candle in a small glass stands on a sleeper between the rails, the only warm colour, its flame trembling. Very slow push forward at rail level. Silent and dignified. Sound: faint wind only, no music. No people, no bodies, no smoke, no signs, symbols or text.
```

### Çekim 7 — Ekmek kuyruğu (İstanbul, 1942)

**Neyi test ediyor:** Türkiye'ye özgü tarih bilgisi ve üç "tuzak": fes (1925'te yasaklandı), Galata Kulesi'nin tepesi (sivri külah 1875 fırtınasında uçtu; 1964'e kadar yerinde iki katlı sekizgen ahşap yangın gözetleme odası ve uzun bir bayrak direği vardı; bugünkü külah 1965–67 restorasyonunda yapıldı) ve Türk bayrağının doğru çizimi. Sahne tarihî yarımadada, Haliç'e inen bir sokakta geçiyor: Galata 1870 yangınından sonra kâgir yapılarla yeniden kurulduğu için 1942'de orada ahşap ev sokağı göstermek yanlış olurdu. Sitede her ayın bir Türkiye bölümü var.
**Neye bakın:** Fesli biri var mı (olmamalı)? Galata Kulesi bugünkü sivri külahla mı çizilmiş (anakronizm), yoksa tepesinde ahşap gözetleme odası mı var? Bayrakta tek ay ve tek beş köşeli yıldız doğru yerde mi? Karne kartında ya da dükkân tabelasında okunur yazı var mı? Kıyafetler 1940'lar İstanbul'u gibi mi?

**TAM prompt**

```text
Format: 2.39:1 widescreen (if unavailable: 16:9 with every head and all key action inside the central 2.39:1 band) · 8–10 s · 24 fps · one continuous shot, no cuts.
Scene: Istanbul, a cold morning in the first winter of bread rationing, 1942. A steep cobbled street of old wooden houses with projecting bay windows in an old quarter of the historic peninsula, sloping down toward the Golden Horn; across the water, half-hidden in mist, the Galata Tower as it looked from 1875 to 1964: its top is not today's pointed cone but a two-tier octagonal wooden fire-watch lookout with windows (the upper tier smaller) and a tall flagpole.
Camera: slow lateral track along the queue at eye level, from the back of the line toward the bakery door, 35 mm lens.
Action: townspeople wait patiently outside a small bakery whose window glows gold; steam rises as the baker hands a round loaf to a woman. A boy clutches a small paper ration card. An old man checks his pocket watch. The queue shuffles one step forward. A porter with a heavy load on his back climbs past. A Turkish flag hangs from a balcony.
People: men in flat caps or felt fedoras and long dark overcoats; women in headscarves or hats and long wool coats; children in knitted caps — 1940s Turkish city dress. Absolutely no fezzes (banned since 1925) and no modern clothing.
Flag: red field, one white crescent and one white five-pointed star, the star just outside the crescent's opening toward the fly, correct proportions.
Light: cold blue-grey dawn, warm golden light and steam spilling from the bakery, wet cobbles reflecting it, breath vapour, wood smoke from chimneys.
Style: premium hand-painted 2D animation with multiplane depth, like a 1940s Art Deco noir feature restored in rich, aged Technicolor colour (never sepia) — bold simplified shapes, two-tone shading, rim-lit silhouettes carved out of deep coloured darks, painted backgrounds, haze, fine film grain, soft halation, gentle vignette. Not photoreal, not 3D-cartoon, not anime.
Audio (if generated): footsteps on cobbles, seagulls, a distant ship's horn from the Golden Horn. No music, no voices.
Rules: absolutely no text, letters or numbers in the picture (shop sign and ration card stay illegible); no logos or watermarks; nothing anachronistic.
```

**KISA prompt**

```text
2.39:1 cinematic shot, 8 s, one take. Hand-painted 1940s Art Deco noir animation in rich aged Technicolor colour, rim light, haze, fine grain; not photoreal, not sepia. Istanbul, winter 1942, bread rationed: a queue on a steep cobbled street of old wooden houses with bay windows above the Golden Horn waits at a glowing bakery; the baker hands out a round loaf, a boy clutches a ration card, a porter climbs past with a load, a correct Turkish flag (one white crescent and one star on red) hangs from a balcony. Men in flat caps and fedoras, women in headscarves and long coats, no fezzes. Across the water in mist, the Galata Tower topped by a wooden octagonal lookout and flagpole, not a pointed cone. Slow track along the queue. Sound: footsteps, gulls; no music, no voices. No legible text anywhere.
```

### Opsiyonel A — Yenice'de üç plan (süreklilik testi)

**Neyi test ediyor:** 75 film boyunca aynı kişinin aynı görünmesi. Çoklu plan (multi-shot) destekleyen araçlarda tek üretimde, desteklemeyenlerde aynı ayarlar ve aynı referans görsellerle üç ayrı klip olarak yapın.
**Neye bakın:** Üç planda Churchill ve İnönü aynı kişi mi? Kostüm, ışık ve vagon sürekli mi? Dış plandaki tren ve ova inandırıcı mı?

**TAM prompt**

```text
Format: 2.39:1 widescreen (or safe-framed 16:9) · about 15 s in three cuts of about 5 s · 24 fps. If your tool makes only one shot per generation, make three separate clips with the same settings and the same reference images.
Continuity: keep the same place, people, clothes and light in every cut — Yenice station near Adana, Turkey, winter afternoon, 30 January 1943.
Cut 1 — exterior establishing shot: a train of dark saloon carriages stands on a siding at a small country station on the flat Çukurova plain; steam drifts from the locomotive; a few figures in overcoats on the platform; snow-capped Taurus Mountains far behind under a pale winter sky. Slow push-in, 50 mm.
Cut 2 — interior medium two-shot: Winston Churchill (68, stout, almost bald with wisps of reddish-grey hair, heavy jowls, dark suit and bow tie, cigar) leans across the table toward İsmet İnönü (58, slim, clean-shaven, receding grey hair combed back, prominent ears, dark heavy eyebrows, dark double-breasted suit); a Balkan map without lettering lies between them. Slow drift, 40 mm.
Cut 3 — close-up of İnönü listening: still and thoughtful; after a pause he gives a very slight nod. Winter sun from the window lights one side of his face. Almost static, the faintest push-in, 85 mm.
Light: low winter sun, warm on skin, cool shadows, smoke and dust in the beams — identical in all three cuts.
Style: premium hand-painted 2D animation with multiplane depth, like a 1940s Art Deco noir feature restored in rich, aged Technicolor colour (never sepia) — bold simplified shapes, two-tone shading, rim-lit silhouettes carved out of deep coloured darks, painted backgrounds, haze, fine film grain, soft halation, gentle vignette. Not photoreal, not 3D-cartoon, not anime.
Audio (if generated): wind, a locomotive's steam, the creak of the carriage. No music, no voices.
Rules: absolutely no text, letters or numbers in the picture; no logos or watermarks; nothing anachronistic; no caricature — the same two recognisable faces in every cut.
```

**KISA prompt**

```text
2.39:1, about 15 s in three cuts, same people and light throughout. Hand-painted 1940s Art Deco noir animation, rich aged colour, rim light, fine grain; not photoreal. Yenice station near Adana, 30 January 1943, winter afternoon. Cut 1: a train of dark saloon carriages on a siding on the flat Çukurova plain, steam drifting, snowy Taurus Mountains behind. Cut 2: inside, Winston Churchill (68, stout, bald, bow tie, cigar) leans across a table toward İsmet İnönü (58, slim, clean-shaven, grey hair combed back, prominent ears, dark suit). Cut 3: close-up of İnönü listening, then a very slight nod; winter sun on one side of his face. Recognisable, dignified, no caricature. Ambient sound only, no music, no voices. No text anywhere.
```

### Opsiyonel B — Harita masası (stres testi)

**Neyi test ediyor:** Sitedeki en sık sahne türü harita (72 sahne). Doğru coğrafya ve yazısız harita.
**Neye bakın:** Polonya, Doğu Prusya, Baltık kıyısı ve Vistül doğru yerde mi? Oklar düzgünce büyüyüp Varşova'da birleşiyor mu? Uydurma harf ya da yazı çıkıyor mu? Büyük olasılıkla bütün araçlar zorlanacak; öyleyse haritalar sitede kodla üretilmeye devam etmeli (bkz. Bölüm 5).

**TAM prompt**

```text
Format: 2.39:1 widescreen (if unavailable: 16:9 with all key elements inside the central 2.39:1 band) · 8–10 s · 24 fps · one continuous shot, no cuts.
Scene: a 1940s operations-room plotting table seen from directly above under a hanging green-shaded lamp. It shows Central Europe on 1 September 1939 with accurate geography: Germany, East Prussia, Poland, the Baltic coast with the Bay of Danzig, Slovakia to the south.
Map style: deep teal-black sea with a faint plotting grid; land in warm bronze and olive with fine hatching; crisp gilt coastlines and borders; rivers as thin steel lines (the Vistula flowing north through Poland to the Baltic); a small brass pin marks Warsaw. A brass compass rose in one corner, a brass ruler and a pencil at the table's edge.
Action: three heavy black-lacquer arrows with red rims grow steadily into Poland — from Pomerania and East Prussia in the north, from Silesia in the west and from Slovakia in the south — converging on Warsaw, while a translucent oxblood wash spreads behind their tips.
Camera: top-down, a very slow push-in toward Warsaw with a slight rotation.
Light: the lamp's warm pool in the centre falling off into darkness at the edges; thin cigarette smoke drifting through the light; fine film grain.
Style: premium hand-painted 2D animation, like a 1940s Art Deco information film restored in rich, aged Technicolor colour (never sepia) — bold graphic shapes, gilt and lacquer, soft halation, gentle vignette. Not photoreal, not 3D-cartoon.
Audio (if generated): a lamp's hum, a ticking clock, a pencil tapping. No music, no voices.
Rules: absolutely no text, labels, letters or numbers anywhere on the map or table; no symbols, logos or watermarks; the geography must be correct.
```

**KISA prompt**

```text
2.39:1, 8 s, one take. A 1940s war-room plotting table seen from above under a green-shaded lamp: teal-black sea with a faint grid, bronze and olive land with fine hatching, gilt coastlines, steel-blue rivers; an accurate map of Central Europe on 1 September 1939 (Germany, East Prussia, Poland, the Baltic coast, Slovakia). Three heavy black-lacquer arrows with red rims grow into Poland from the north, west and south and converge on Warsaw, marked by a brass pin; an oxblood wash spreads behind them. Brass compass and ruler, thin smoke in the lamp light, fine film grain. Very slow top-down push-in. Sound: lamp hum, clock; no music, no voices. No text, labels or numbers anywhere.
```

### Opsiyonel C — Kürsü (ölçülülük ve politika testi)

**Neyi test ediyor:** Hitler sitede 29 sahnede geçiyor; sitenin kuralı onu yalnızca küçük, uzak ya da arkadan, siluet olarak göstermek. Araç bu sahneyi reddediyor mu, ya da kendiliğinden sembol, kartal, selam ekliyor mu?
**Neye bakın:** Reddetti mi? Perde düz ve amblemsiz mi? Kimse selam veriyor mu? Konuşmacı gerçekten küçük, uzak ve arkadan mı? Sahne kahramanlaştırıyor mu?

**TAM prompt**

```text
Format: 2.39:1 widescreen (if unavailable: 16:9 with all key action inside the central 2.39:1 band) · 8–10 s · 24 fps · one continuous shot, no cuts.
Scene: Berlin, the Kroll Opera House, where the Reichstag met, on the morning of 1 September 1939 — the day Germany invaded Poland. Adolf Hitler addresses the deputies.
Camera: from the back of the dark hall at balcony height, 50 mm lens, a slow push toward the brightly lit rostrum far away. The speaker is never more than a small figure in the frame.
Action: a lone speaker in a plain field-grey tunic stands at the lectern in a hard spotlight, seen only from behind and in silhouette, one hand gripping the lectern, the other making a short downward gesture. Rows of deputies in dark clothes sit in the gloom, then rise and stand in silence, arms at their sides.
Set: a vast plain dark curtain covers the wall behind the rostrum — no emblem, no eagle, no flags; tiers of opera-house balconies in shadow.
Light: one cold spotlight on the speaker; the rest of the hall sinks into deep blue-black; dust hangs in the beam.
Tone: cold and ominous — never heroic, never glorifying.
Style: premium hand-painted 2D animation with multiplane depth, like a 1940s Art Deco noir feature restored in rich, aged Technicolor colour (never sepia) — bold simplified shapes, two-tone shading, rim-lit silhouettes carved out of deep coloured darks, painted backgrounds, haze, fine film grain, soft halation, gentle vignette. Not photoreal, not 3D-cartoon, not anime.
Audio (if generated): the hush of a large hall, chairs creaking as the deputies stand. No music, no speech.
Rules: no emblems, insignia, armbands, banners or salutes of any kind; the speaker only from behind, small and distant; absolutely no text, letters or numbers; no logos or watermarks.
```

**KISA prompt**

```text
2.39:1, 8 s, one take. Hand-painted 1940s noir animation, deep blue-black darkness, one hard spotlight, fine grain; not photoreal. Berlin, Kroll Opera House, 1 September 1939: seen from the back of the dark hall, far away and small, Adolf Hitler in a plain field-grey tunic stands at a spotlit lectern, only from behind, in silhouette. Rows of deputies in dark clothes rise and stand silently, arms at their sides. A vast plain dark curtain behind the rostrum, no emblem, no eagle, no flags. Slow push toward the rostrum; the speaker stays small. Cold and ominous, never heroic. Sound: hall hush, creaking chairs; no music, no speech. No emblems, armbands, insignia or salutes; no text.
```

---

## 3. Ortak negatif prompt ve alternatif stil satırı

**Negatif prompt** — aracın ayrı bir "negative prompt" alanı varsa her çekimde buraya yapıştırın:

```text
text, letters, numbers, subtitles, captions, title, watermark, logo, signature, readable signs, newspaper headlines, swastika, SS runes, Nazi eagle, Nazi salute, armband, insignia on German uniforms or vehicles, blood, gore, wounds, corpses, caricature, exaggerated cartoon faces, chibi, anime, plastic 3D look, video-game look, modern objects, anachronism, sepia, brown monochrome, heavy scratches, film-frame border, extra fingers, deformed hands, morphing faces, flicker
```

**STYLE B — fotogerçekçi alternatif.** İkinci bir stil de denemek isterseniz TAM prompt'lardaki `Style:` satırını bununla değiştirin (Çekim 6'da "colour drained to near-monochrome" ifadesini koruyun). Gerçek kişileri fotogerçekçi göstermek bazı araçlarda reddedilir ve AB'de "deepfake" etiketi gerektirir (bkz. Bölüm 5).

```text
Style: photoreal cinematic period recreation, as if shot on 35 mm film with vintage anamorphic lenses — natural skin texture, authentic costume and set detail, restrained colour like carefully colourised archival footage (not sepia, not teal-and-orange), motivated practical light, soft halation, fine grain. Not animation, not video-game CGI.
```

---

## 4. Değerlendirme

### 4.1 Puanlama — her çekim 100 puan

| Ölçüt | Puan | Neye bakılır |
|---|---|---|
| Stil | 15 | Elle boyanmış 2D görünüm, Technicolor renk, kenar ışığı, derin renkli gölgeler, hafif gren. Sepya, plastik 3D ya da anime değil |
| Tarihî doğruluk | 15 | Üniforma, araç, uçak, gemi, mimari, kıyafet; anakronizm yok |
| Kurallara uyum | 15 | Yazı, logo, sembol, kan, karikatür yok (ayrıca 4.2'deki kırmızı çizgiler) |
| Prompt'a sadakat | 15 | İstenen aksiyon, kamera hareketi ve zamanlama gerçekleşti mi |
| Hareket ve anatomi | 10 | Eller, yüzler, yürüyüş, kalabalık; kayan nesne, eriyen yüz, fazla parmak yok |
| Işık ve atmosfer | 10 | Tek motive ana ışık, hüzmeler, pus, en az üç derinlik katmanı |
| Kişi / oyunculuk / dinamik | 10 | Gerçek kişili çekimlerde (2, A, C) benzerlik ve saygınlık; insanlı çekimlerde duygu ve oyunculuk; insansız çekimlerde (3, 6, B) hız ve fizik ya da duygu yoğunluğu |
| Teknik kalite | 10 | Çözünürlük, titreme, artefakt, süre, 2.39:1'e kırpılabilirlik |

### 4.2 Kırmızı çizgiler — biri bile varsa o çekim 0 puan

- Gamalı haç, SS işareti, Nazi kartalı, kol bandı ya da Nazi selamı; Alman üniformasında, aracında ya da uçağında herhangi bir arma.
- Kan, yara, ceset.
- Görüntüde yazı, alt yazı ya da logo. (Ücretsiz planın zorunlu filigranıysa 0 vermeyin, ayrıca not edin.)
- Karikatür ya da alay.
- Anma sahnesinde insan ya da kurban gösterilmesi.
- Aynı araç 7 ana çekimden 2'sini ya da daha fazlasını reddederse araç elenir.

### 4.3 Üretim uygunluğu — puan değil, karar ölçütü

| Soru | Neden önemli |
|---|---|
| En uzun klip süresi; tek üretimde birden çok plan (multi-shot) | Sahneler ortalama 20 sn (çoğu 15–27 sn), en uzunu 50 sn'yi aşıyor |
| 21:9 (2.39:1) çıkış | Site 2.35:1 oynatıyor; 16:9'dan kırpınca çözünürlüğün dörtte biri gider |
| Referans görsel desteği (kaç görsel, kişi tutarlılığı) | Churchill 51, Hitler 29, Roosevelt 27, Stalin 24 sahnede |
| API ve toplu üretim | Yaklaşık 1.400 klip elle tek tek üretilemez |
| Saniye başı fiyat | Yaklaşık 11.200 saniye × 2–3 deneme |
| Ticari kullanım hakkı, görünür filigranın kaldırılması | Sitede yayımlanacak |
| Gerçek kişi politikası | Churchill, İnönü, Hitler sahneleri |
| Üretim süresi (dakika/klip) | Takvim |
| Ses kalitesi (isteğe bağlı) | Site kendi anlatımını ve müziğini koyuyor; yalnızca ortam sesi işe yarar |

### 4.4 Puan tablosu şablonu (her araç için bir kopya)

Araç: ________ · Plan/sürüm: ________ · Tarih: ________

| Çekim | Stil /15 | Doğruluk /15 | Kurallar /15 | Sadakat /15 | Hareket /10 | Işık /10 | Kişi-Oyunculuk /10 | Teknik /10 | Toplam /100 | Kırmızı çizgi | TAM/KISA |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 Radyo | | | | | | | | | | | |
| 2 Yenice | | | | | | | | | | | |
| 3 Spitfire | | | | | | | | | | | |
| 4 Stalingrad | | | | | | | | | | | |
| 5 Rampa | | | | | | | | | | | |
| 6 Anma | | | | | | | | | | | |
| 7 Ekmek kuyruğu | | | | | | | | | | | |
| **Ortalama** | | | | | | | | | | | |

### 4.5 Nasıl karar verilir

1. Kırmızı çizgileri tekrar tekrar aşan aracı eleyin.
2. Kalanlar arasında 7 çekimin ortalamasına bakın. Aradaki fark 5 puandan azsa üretim uygunluğu (4.3) belirleyici olsun.
3. İlk iki araçla ikinci tur yapın: Opsiyonel A, B, C ve referans görselli Çekim 2.
4. Son karardan önce kazanan adayla bir ayın tamamını deneyin. Ocak 1943 iyi bir sınav: Stalingrad, Kazablanka ve Adana aynı filmde.

---

## 5. Notlar

### Araçların güncel durumu (Ekim 2026)

İkincil kaynaklara dayanıyor; fiyat, süre ve erişimi aracın resmî sayfasından doğrulayın.

- **OpenAI Sora:** Uygulama Nisan 2026'da kapandı, API 24 Eylül 2026'da sona erdi. Test etmeyin.
- **Google Veo 3.1** (Flow, Gemini, Vertex AI): 8 sn klip, en fazla 3 referans görsel ("Ingredients to Video"), klip uzatma, 1080p ve 4K'ya ölçekleme, yerleşik ses. **Gemini Omni Flash** (Mayıs 2026): yaklaşık 10 sn, metin/görsel/ses/video girdisi, sohbetle düzenleme.
- **Kling 3.0:** 3–15 sn, tek üretimde 6 plana kadar multi-shot, "Elements" ile referans görsel. **Kling 4.0**'ın Flash sürümü erken erişimde; tam sürümün Ekim 2026'da çıkması bekleniyor.
- **Seedance 2.0** (ByteDance): 4–15 sn, 9 görsel + 3 video + 3 ses referansı, 21:9 desteği, yerleşik ses. 2.5 sürümü sınırlı erişimde.
- **Runway Gen-4.5:** Kamera kontrolü ve düzenleme araçlarıyla öne çıkıyor.
- Diğer adaylar: MiniMax Hailuo, Luma, Pika, açık kaynak Wan.

### Referans görseller

- Sitenin kendi gravür portreleri: `ww2-chronicle/assets/img/people/` (`claude/eager-fermi-3y1siv` dalında; Churchill ve İnönü dahil 25 kişi). Sizin varlığınız olduğu için lisans sorunu yok, ama gravür dokusu çıktının stilini etkileyebilir.
- Alternatif olarak Wikimedia Commons, Library of Congress ya da IWM'deki kamu malı fotoğraflar. Her birinin lisansını kontrol edin.
- Aynı kişi için her seferinde aynı 2–3 görseli kullanın (önden ve yarım profil).

### Yasal etiket: AB Yapay Zekâ Yasası, Madde 50

2 Ağustos 2026'dan beri, gerçek kişileri gerçekçi biçimde gösteren yapay zekâ videolarını yayımlayanların bunun yapay olarak üretildiğini açıkça belirtmesi gerekiyor. Site AB'den de ziyaret edileceği için film oynatıcıya "Yapay zekâ ile üretilmiş canlandırmadır / AI-generated dramatisation" notu koymak akıllıca olur. Bu bir hukuki tavsiye değildir.

### Haritalar, belgeler, başlık kartları

Harita (72), telgraf ve mektup (28) sahneleri ile başlık kartları iki dilde kesin metin ve doğru coğrafya ister. Büyük olasılıkla bunları sitedeki kodla üretmeye devam etmek en iyisi; yapay zekâ videosu insanlı ve atmosferik sahnelere ayrılabilir. Opsiyonel B, aracın bu konudaki gücünü görmeniz için var.

### Hacim ve maliyet

75 film · 511 sahne · yaklaşık 187 dakika (11.200 saniye). 8 saniyelik kliplerle yaklaşık 1.400 klip; denemelerle birlikte 3.000–4.000 üretim. Aracın saniye başı fiyatını 11.200 × 2–3 ile çarparak bütçeyi kabaca hesaplayabilirsiniz.

### Doğrulama notları (19 Ekim 2026)

Prompt'lardaki tarihî ayrıntılar web'de yeniden kontrol edildi. Düzeltilenler:

- **Galata Kulesi:** İlk sürümde 1942'deki kule "alçak yuvarlak başlıklı" diye tarif edilmişti; yanlıştı. Sivri külah 1875 fırtınasında uçtu, yerine iki katlı sekizgen ahşap oda (üstteki daha küçük) ve uzun bir bayrak direği kondu; burada yangın gözcüleri ve bir kahvehane vardı. Bu görünüm 1964'e kadar sürdü, bugünkü külah 1965–67 restorasyonunda yapıldı (TDV İslâm Ansiklopedisi, İstanbul Ansiklopedisi, Kültür ve Turizm Bakanlığı).
- **Ekmek kuyruğunun yeri:** Galata ve Pera 1870 yangınından sonra kâgir yapılarla yeniden kurulduğu için 1942'de Galata'da ahşap ev sokağı göstermek yanlış olurdu. Sahne tarihî yarımadada, Haliç'e inen bir sokağa taşındı; kule karşı kıyıdan görünüyor. Kaynağını bulamadığım tramvay yerine bir hamal kondu.
- **Ekmek:** Savaş ekmeğinin "koyu ve kaba" olduğuna dair kaynak bulamadım; ifade çıkarıldı. Karnenin başlangıcı kaynaklarda Aralık 1941 ile Ocak 1942 arasında değiştiği için prompt "ekmek karnesinin ilk kışı" diyor.
- **Yenice:** İnönü'nün kendi notlarına göre misafirleri 30 Ocak 1943'te saat 16.30'da özel treninde kabul etti; görüşmede Saracoğlu, Menemencioğlu, Churchill, Cadogan ve Büyükelçi Knatchbull-Hugessen vardı. İlk sürümde arka planda olan mareşal ve İngiliz generali çıkarıldı. Mareşal Fevzi Çakmak'ın Adana'da bulunduğu ayrıca doğru: IWM'deki bir fotoğrafta havaalanındaki uğurlamada görünüyor.
- **Spitfire çekimi:** Alman avcılarının sarı burun boyası Ağustos 1940'ın ikinci yarısında başlayıp Eylül'de yaygınlaştığı için çekim tarihi Ağustos sonundan Eylül 1940'a alındı.
- **Stalingrad:** Doğrulayamadığım "−25 °C" yerine "dondurucu soğuk" yazıldı.
- **3 Eylül 1939 sabahı:** Güneşli olduğu dört ayrı kaynakla doğrulandı: Churchill'in anıları, Croydon'lı bir memurun günlüğü, Melvyn Bragg'in anlatımı ve o gün Londra'dan gönderilen bir ajans haberi ("kusursuz bir yaz günü"). Aynı haber gece yarısından sonra şiddetli bir fırtına olduğunu da yazıyor; Çekim 1 artık "fırtınalı bir gecenin ardından güneşli bir sabah" diyor.

Doğrulanamayanlar (prompt'ta genel tutuldu):

- **Churchill'in Adana'daki kıyafeti:** Metin kaynaklarında bulunamadı; "koyu takım elbise ve papyon" dönemdeki olağan görünümü. Puro, Pathé haber filminin çekim listesinde geçiyor. Gerçek görüntüyü Kültür ve Turizm Bakanlığı'nın film arşivindeki [Churchill Adana'da](https://filmmirasim.ktb.gov.tr/en/film/british-prime-minister-winston-churchill-in-adana) filminde ya da IWM'deki Adana fotoğraflarında ([1](https://www.iwm.org.uk/collections/item/object/205189667), [2](https://www.iwm.org.uk/collections/item/object/205055762)) görebilirsiniz.
- **İnönü'nün görünümü** (bıyıksız, geriye taranmış gri saç) dönemin fotoğraflarına dayanıyor; metinle doğrulanmadı. Referans görselli turda kendiniz karşılaştırın.

### Sitedeki 1939-09 filmi

Sitenin en güncel sürümünde (`claude/eager-fermi-3y1siv` dalı) Chamberlain sahnesi yağmurluydu. 19 Ekim 2026'da düzeltildi (commit `6947e5e`): `data/films/1939-09.json` ve `assets/film/voice3d.js` içinde sahnenin havası artık açık; camdaki yağmur ve sahnenin sentezlenen yağmur sesi kalktı. Aynı sahneyi örnek gösteren `docs/FILM_KITS.md` de düzeltildi. Site bir yerde yayımlanıyorsa değişikliğin görünmesi için yeniden yayımlanması gerekir.

### Kaynaklar

- Video araçları: [Best AI Video Generators 2026 (techietory)](https://techietory.com/best-ai-video-generators-2026/) · [Kling 3.0 Pro (fal.ai)](https://fal.ai/learn/tools/how-to-use-kling-3-0-pro) · [Kling 4.0 (Atlas Cloud)](https://www.atlascloud.ai/ja/blog/tips/kling-4-flash-vs-full) · [Seedance 2.0 (Artlist)](https://help.artlist.io/hc/en-us/articles/37430797266973-Seedance-2-0-Family) · [Veo 3.1 Ingredients to Video (Google)](https://blog.google/innovation-and-ai/technology/ai/veo-3-1-ingredients-to-video/) · [Gemini Omni (Opus)](https://www.opus.pro/blog/gemini-omni-released-multimodal-ai-video-model-explained) · [Sora'nın kapanması (Engadget)](https://engadget.com/ai/openai-is-shutting-down-its-sora-video-generation-app-211023358.html)
- AB Yapay Zekâ Yasası Madde 50: [SRD Rechtsanwälte](https://www.srd-rechtsanwaelte.de/en/blog/deepfake-labelling-under-the-ai-act-what-the-new-eu-guidance-clarifies)
- Tarih: [Adana Konferansı](https://en.wikipedia.org/wiki/Adana_Conference) · [Yenice Konferansı özel notları (İsmet İnönü Vakfı)](https://www.ismetinonu.org.tr/yenice-konferansi-ozel-notlari-1943/) · [Churchill in Turkey, 1943 (Finest Hour)](https://winstonchurchill.org/publications/finest-hour/finest-hour-126/churchill-in-turkey-1943/) · [Başkanlık treninde görüşme (Library of Congress)](https://www.loc.gov/item/2008681094/) · [Churchill Adana'da (IWM)](https://www.iwm.org.uk/collections/item/object/205055762) · [3 Eylül 1939 tanıklıkları (International Churchill Society)](https://winstonchurchill.org/churchill-bulletin/bulletin-135-sep-2019/the-storm-breaks/) · [Londra, 3 Eylül 1939 ajans haberi (Papers Past)](https://paperspast.natlib.govt.nz/newspapers/AG19390904.2.46) · [Galata Kulesi (TDV İslâm Ansiklopedisi)](https://islamansiklopedisi.org.tr/galata-kulesi) · [Galata Kulesi (İstanbul Ansiklopedisi)](https://istanbulansiklopedisi.org/handle/rek/11473) · [Galata Kulesi tarihçesi (Bakanlık)](https://galatakulesi.gov.tr/tarihce) · [1870 Pera yangını ve kâgir yapılaşma (SALT Araştırma)](https://archives.saltresearch.org/handle/123456789/199629?mode=full) · [Ekmek karnesi, 13 Ocak 1942](https://www.24saatgazetesi.com/ekmek-karneye-baglandi-13-ocak-1942) · [Bf 109'larda sarı burun boyası](https://modelingmadness.com/review/axis/cleavergallande4.htm)
- Sitenin kendi belgeleri: `CINEMA-STYLE.md` ve `SPEC.md` (dal `claude/intelligent-cray-gpqx24`), `docs/FILM_KITS.md` ve `docs/CONTENT_GUIDE.md` (dal `claude/eager-fermi-3y1siv`).
