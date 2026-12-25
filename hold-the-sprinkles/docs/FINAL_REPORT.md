# Final report

The message that went out at the end of the work, on 2026-12-25, for a reader who has seen none of it. It
was sent in Turkish, the language of the last messages it answers; the Turkish text is at the end, and says
the same in fewer words.

## What exists

**Hold the Sprinkles is built and can be played from the first pluck to the ending, and the whole
verification passes in a fresh copy of the repository, 14 steps of 14.**

It is a first-person 3D incremental game for the desktop browser, built to the brief in `docs/SPEC.md`. At a
diner for giants, Table 7 ordered a donut and said "hold the sprinkles". It came with 31,415,926 of them,
and you are the newest hire who takes off every one: with tweezers at first, then with five more tools, a
ride-on machine among them, and with the help of ants, busbots, suction posts, trained flies and tubes
through the donut. The counter only goes down. The last sprinkle comes off by hand, the plate is taken away,
and a Second Helping is offered. It is in English and in Turkish (*Sade Olsun*). Every picture and every
sound is made by the game's own code, and it sends nothing anywhere.

## How to play it

```bash
cd hold-the-sprinkles
npm ci
npm run dev
```

Then open http://127.0.0.1:5173/. `npm run build` makes the release: static files in `dist/`, for any web
host. A preview of the same game is at https://claude.ai/artifact/1cRzTjTuysYJKdS8wo6pJH, which only its
owner can open.

## How to verify it

```bash
npm run check
```

```bash
npm run verify
```

`check` is the quick gate (about 12 minutes here), `verify` every layer (2 h 30 min here, on four cores with
next to nothing beside it). The last `verify` ran on 2026-12-25 in a fresh clone of commit d123aa30, after
`npm ci`. Only documents and pictures were committed after it when this report went out (003b4df7); what has
come since is in `docs/PROGRESS.md`.

```
verify: PASS  (14/14 steps, 8986 s)
  ok  1 static       typecheck                                                                    2.3 s
  ok  1 static       lint                                                                         0.3 s
  ok  1 static       build (production)                                                           0.9 s
  ok  1 static       build (test)                                                                 1.2 s
  ok  2 rules        rule tests (1000 find seeds)                                               381.4 s
  ok  3 content      content tests                                                               74.4 s
  ok  4 balance      model players, policies and band limits match the brief                    161.0 s
  ok  4 balance      policy matrix, draws 0, 1 and 2 of every player that flips a coin, ...     819.0 s
  ok  10 sound       sound bank renders offline (not silent, no clipping, no offset)             76.9 s
  ok  6 whole game   random actions: three shifts played to the bell, never stuck               103.4 s
  ok  8 budgets      budgets measured in Node (the tick, thirty minutes away, saves, ...         94.4 s
  ok  5-11 browser   all browser tests but the timed ones                                      6352.0 s
  ok  8 budgets      budgets measured in the browser (script time, counts, memory, ...          918.3 s
  ok  8 budgets      every budget in the brief's table, as measured above                         0.7 s
```

`docs/VERIFY_REPORT.txt` holds the whole report.

## The balance against the brief's bands

Model players play the real rules from the first pluck to the bell, on five donuts. All gated bands are met
on all five (`docs/BALANCE.md`):

| | The brief | Measured |
|---|---|---|
| The bell, steady player | 4:15 to 5:00 | 4:18:55 to 4:24:50 |
| The bell, fast expert / casual player | from 3:15 / to 6:30 | 3:20 to 3:30 / 6:11 to 6:17 |
| Share removed at 1, 2, 3 and 4 hours, steady player | 0.6 to 1.6%, 4 to 10%, 18 to 34%, 55 to 80% | 0.84 to 0.99%, 7.1 to 8.7%, 26 to 30%, 71 to 79% |
| The steady player's own share of the work, any half hour | at least 40% | at least 55.4% |
| Longest wait for a purchase, for a player who buys the best on offer | 4:00 | 3:57 |
| Something new | at least every 15 minutes | every 4 to 5½ minutes as a rule; the longest wait 12:11 to 15:55, over 15 in three of the fifteen runs |

Each donut is played three times, and a band counts as met when two of the three runs meet it; the two bands
on rising curves (how fast sprinkles come off, and how long a purchase takes to pay for itself) are judged
on the five donuts together. Both were your answers. Read one run at a time, two of the fifteen meet every
band, and most of the others miss one of those two curves. On twenty other donuts, which no price was fitted
to, the steady player meets every band on 17.

## The final review

Two reviewing agents that had not seen how the game was built held it against the brief. They found 19
things, two of them serious: "Save and clock out" left a shift even when saving it had failed, and a row of
the shop could go on naming the wrong upgrade as the one still needed. Seventeen are fixed, each with a
test. Two are recorded with their reason: they are about single runs of the balance test, which your answers
above settle (`docs/reviews/`).

## What is cut or could not be verified, and why

- **Frame rates on a graphics card.** This machine has none. Draw calls, triangles, pieces and the page's
  own work per frame were counted instead, and all are inside the brief's limits. Whether a handheld holds
  30 or 60 frames a second is not known.
- **People.** As far as is known nobody has played a whole shift by hand; no playtest has been sent back,
  and no native speaker has read the Turkish from end to end. `docs/PLAYTEST.md` is the plan for a first
  session.
- **Browsers and devices.** All automatic tests run in Chromium. The finished game was also tried by hand in
  Firefox 162 and in WebKitGTK 2.52, which has Safari's engine: in both it starts, plays, takes sprinkles
  off with real mouse input and goes on after a reload; a whole shift, played back there from its record,
  ended in exactly the same state as when it was recorded; and 36 views looked as they do in Chromium.
  Safari itself and a real gamepad were not tried, and nobody has judged the sound by ear.
- **Cut:** five of the 661 requirements in `docs/requirements.json`; the other 656 are done, each with its
  evidence. One of the five is a rule about when things are built, not what: seven effects were to be there
  from the first milestone and came later (MS-003). They are all in the game now. The other four are the
  brief's extras, which it allows only after everything above is verified, and none is built yet: a demo
  that ends after zone 3, a desktop wrapper, a photo mode, and a second kind of donut.

`docs/KNOWN_ISSUES.md` lists every smaller flaw.

## What comes next

- The four extras, in the brief's order.
- Two things only you can say: whether the preview runs smoothly on your computer, with the graphics setting
  that the line under its title menu names; and the name for the marked place in the credits, "[The maker's
  name goes here]" (the line `credits.maker` in `src/content/strings/en.ts` and `tr.ts`).
- Then what tests cannot do: five people playing a first session, one run on a real handheld, and a native
  speaker reading the Turkish.

## The message as it was sent, in Turkish

**Hold the Sprinkles tamamlandı: ilk şekerden sona kadar oynanıyor ve doğrulamanın 14 adımı da geçti.**

Tarayıcıda oynanan, birinci şahıs bakışlı, 3D bir artımlı oyun. Devlere yemek çıkaran bir lokantada 7
numaralı masa donutunu süssüz istemiş, tabak 31.415.926 şekerle gelmiş. Sen işe yeni girmiş çalışansın ve
hepsini topluyorsun: önce cımbızla, sonra beş başka aletle ve karıncaların, robotların, vakum direklerinin,
sineklerin yardımıyla. Sayaç yalnızca aşağı iner. Son şeker elle alınır, tabak gider, istersen ikinci
porsiyon başlar. Oyun Türkçe ve İngilizce. Bütün görüntü ve sesleri kendi kodu üretiyor, hiçbir yere veri
göndermiyor.

**Oynamak için**

En kolayı demo: https://claude.ai/artifact/1cRzTjTuysYJKdS8wo6pJH (yalnızca sen açabilirsin). Kendi
bilgisayarında, deponun klasöründe sırayla:

```bash
cd hold-the-sprinkles
```

```bash
npm ci
```

```bash
npm run dev
```

Sonra tarayıcıda http://127.0.0.1:5173/ adresini aç.

**Doğrulamak için**

```bash
npm run verify
```

Son doğrulama deponun yepyeni bir kopyasında (commit d123aa30) yapıldı ve 2 saat 30 dakika sürdü. Ondan
sonra yalnızca belgeler ve resimler değişti.

```
verify: PASS  (14/14 steps, 8986 s)
  ok  1 static       typecheck                                                                    2.3 s
  ok  1 static       lint                                                                         0.3 s
  ok  1 static       build (production)                                                           0.9 s
  ok  1 static       build (test)                                                                 1.2 s
  ok  2 rules        rule tests (1000 find seeds)                                               381.4 s
  ok  3 content      content tests                                                               74.4 s
  ok  4 balance      model players, policies and band limits match the brief                    161.0 s
  ok  4 balance      policy matrix, draws 0, 1 and 2 of every player that flips a coin, ...     819.0 s
  ok  10 sound       sound bank renders offline (not silent, no clipping, no offset)             76.9 s
  ok  6 whole game   random actions: three shifts played to the bell, never stuck               103.4 s
  ok  8 budgets      budgets measured in Node (the tick, thirty minutes away, saves, ...         94.4 s
  ok  5-11 browser   all browser tests but the timed ones                                      6352.0 s
  ok  8 budgets      budgets measured in the browser (script time, counts, memory, ...          918.3 s
  ok  8 budgets      every budget in the brief's table, as measured above                         0.7 s
```

**Denge.** Oyunu baştan sona oynayan model oyuncular, beş farklı donutta yapım promptundaki bütün hedefleri
tuttu:

| | Hedef | Ölçülen |
|---|---|---|
| Bitiş, düzenli oyuncu | 4:15 – 5:00 | 4:18:55 – 4:24:50 |
| Bitiş, usta / rahat oyuncu | en az 3:15 / en çok 6:30 | 3:20 – 3:30 / 6:11 – 6:17 |
| 1, 2, 3 ve 4. saatte toplanan pay, düzenli oyuncu | %0,6–1,6 · %4–10 · %18–34 · %55–80 | %0,84–0,99 · %7,1–8,7 · %26–30 · %71–79 |
| Düzenli oyuncunun kendi emeği, her yarım saatte | en az %40 | en az %55,4 |
| En iyisini alan oyuncunun en uzun bekleyişi | en çok 4:00 | 3:57 |

Ölçü senin iki cevabına göre: her donut üç kez oynanıyor, üçte ikisi yetiyor; yükselmesi beklenen iki eğriye
(toplama hızı ve alınanların kendini ödeme süresi) ise beş donutta birlikte bakılıyor. Tek tek bakınca on
beş oyundan yalnız ikisi bütün hedefleri tutuyor, ötekilerin çoğu bu iki eğriden birini kaçırıyor.

**Son inceleme.** Oyunun nasıl yapıldığını görmemiş iki inceleme ajanı 19 sorun buldu, ikisi ciddiydi:
"Kaydet ve çıkış kartı bas" kayıt başarısız olsa da vardiyadan çıkıyordu, dükkândaki bir satır da yanlış
yükseltmeyi eksik gösterebiliyordu. 17'si düzeltildi. Kalan ikisi gerekçesiyle belgelere yazıldı, çünkü
yukarıdaki iki cevabın onları zaten karara bağlıyor.

**Doğrulanamayanlar**
- **Gerçek ekran kartında akıcılık:** bu makinede ekran kartı yok. Yerine çizim yükü sayıldı, hepsi
  sınırların içinde. Bir el konsolunda saniyede kaç kare vereceğini bilmiyorum.
- **İnsan gözü ve eli:** bildiğim kadarıyla kimse bir vardiyayı baştan sona elle oynamadı, Türkçeyi ana dili
  Türkçe olan biri baştan sona okumadı, sesi kimse kulakla ayarlamadı.
- **Safari'nin kendisi ve gerçek bir oyun kolu** denenmedi. Bitmiş oyunu Firefox'ta ve Safari'nin motorunu
  kullanan bir tarayıcıda denedim: ikisinde de açılıyor, fareyle oynanıyor ve kaldığı yerden devam ediyor.

**Kesilen ve yapılmayan.** Prompttan çıkan 661 gereksinimin 656'sı kanıtıyla tamam, beşi kesildi. Biri bir
sıra kuralı: yedi efekt ilk aşamada olmalıydı, sonradan geldi, şimdi hepsi oyunda. Öteki dördü, promptun
ancak bu doğrulamadan sonra izin verdiği ekler ve henüz yoklar. Bilinen küçük kusurların hepsi
`docs/KNOWN_ISSUES.md` dosyasında.

**Sırada**
- Dört eke sırayla başlıyorum: 3. bölgeden sonra biten demo, masaüstü sürümü, fotoğraf modu, ikinci bir
  donut çeşidi.
- Senden iki şey: demo sende akıcı mı ve başlık menüsünün altındaki satır hangi grafik ayarını yazıyor
  (gerçek bir bilgisayardan gelen ilk ölçü bu olur); bir de "Emeği geçenler" sayfasındaki boş yere hangi
  adın yazılacağı.

Demo sende akıcı çalışıyor mu?
