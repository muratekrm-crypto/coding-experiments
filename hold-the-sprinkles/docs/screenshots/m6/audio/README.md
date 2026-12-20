# M6 the audio mix (job M6-10)

Made by `npx playwright test tests/e2e/audio.spec.ts -g "sound section"` (test build, a new shift on the house
donut, `test` preset, 1280 x 800, software rendering), copied from the test's output folder. Each was opened and
looked at on 2026-12-20. The test checks first that every row of the section is labelled in the language, sits
inside the settings and is not cut short.

What the job changed in this section: five volume sliders where there were two (the master, now called "Master
volume", and the effects), each moving its own bus only; the podcast preset as a switch; the music's choice under
them, which shows Off while the preset is on.

| File | Moment | Looked for |
| --- | --- | --- |
| `settings-sound-en-1280x800.png` | The settings opened at work, scrolled to Sound | Master volume, Music volume, Sound effects, Ambience, Interface sounds at 80, 60, 80, 60 and 70%; "Podcast mode: no music, only the cues that matter" Off on one line; the four music choices on one line, Morning Shift chosen; Graphics below, nothing overlapping |
| `settings-sound-tr-1280x800.png` | The same in Turkish | Genel ses düzeyi, Müzik sesi, Ses efektleri, Ortam sesleri, Arayüz sesleri at %80, %60, %80, %60, %70; "Podcast modu: müzik yok, yalnızca gereken sesler" Kapalı on one line; Kapalı, Sabah Vardiyası, Öğle Telaşı, Kapanış Saati on one line |
