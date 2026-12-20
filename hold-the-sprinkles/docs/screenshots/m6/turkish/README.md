# M6 Turkish on screen (job M6-12)

Made by `HTS_TURKISH_SHOTS=1 npx playwright test tests/e2e/turkish.spec.ts` (copied from `artifacts/turkish/`) and,
for the ending and the map, `npx playwright test tests/e2e/screens.spec.ts -g "screen: (ending-ticket-tr|ending-receipt-tr|last-call-map-tr) at"`
(copied from `artifacts/screens/`): test build, house donut, `high` preset, 1280 x 800, software rendering. Each
was opened and looked at on 2026-12-20. Every one passed the screens' layout check (nothing runs past its box,
nothing off the screen, no text under 12 px). The catalog, house rules, Lost & Found, commendations, order
tickets and find card pictures are taken by the test that also checks each kind of text there is the size it is
in English (no Turkish string got a smaller font) and that no English string was left on the Turkish screen.

What the job changed, in one line: the Turkish was read through against the English and settled on one register
(polite "siz" to the player, bare stems on buttons and key prompts, impersonal passive in the handbook's rules)
and one word for each thing (sprinkles are "şeker", the Time Clock is the "Kart Saati", a receipt a "makbuz", a
ticket a "fiş", the wheel "Tekerlek"); the jokes were made again in Turkish; text joined from fragments in code
went into single table strings; and lettering in the world (signs, checks, the stamp, the banner) is set at one
size for each place, never shrunk to fit, with the strings shortened where they did not fit.

| File | Moment | Looked for |
| --- | --- | --- |
| `title-1280x800-tr.jpg` | The title, a browser set to Turkish, no shifts yet | SADE OLSUN, "Dev Sipariş", the three buttons and the time cards ("Mesai kartları", "1. Yuva"), the İ of the capitals dotted. The signs behind it (MALZEME, TAKDİRNAMELER) |
| `coldopen-stamp-1280x800-tr.jpg` | A new shift's cold open, 3.4 s in: the stamp has landed | MASA 7 · 1 DONUT · SADE OLSUN, stamped SADE OLMADI (LOC-004), every line whole at the check's one size |
| `catalog-hands-early-1280x800-tr.jpg` | The Supply Locker in the first minutes, its first page (Eller) | Names, one-line descriptions and flavour lines whole; numbers before and after ("5/sn → 5,5/sn", "5 cm → 6,5 cm"); the requirement line; "Art arda almak için basılı tutun"; "Kazanç $22,18" |
| `catalog-carrying-2h-1280x800-tr.jpg` | Two hours in, the Taşıma page | Every item at its last level ("SON SEVİYE"), the pouch and emptying rows whole |
| `catalog-crew-2h-1280x800-tr.jpg` | Two hours in, the Ekip page | The ants' rows, "Üç kuruşa değil, üç kırıntıya çalışırlar.", the two-line description of the ant colony whole |
| `catalog-paperwork-2h-1280x800-tr.jpg` | Two hours in, the Evrak page | The zone certificate and the chip naming the zone it opens (HİNDİSTAN CEVİZİ OVASI AÇILIR), "Kendini yaklaşık … içinde öder" |
| `perks-1280x800-tr.jpg` | Two hours in, the house rules (Mekân Kuralları) | Each card's name, rule with its numbers filled in, flavour line, whole; the stars earned line; the board behind with the rule names chalked at one size |
| `find-card-1280x800-tr.jpg` | A find just picked up | The card: KAYIP EŞYA, "Şans kurabiyesi falı", its quoted line, "Sipariş bahşişleri +%5"; the commendation's brass plate (TAKDİRNAME, KAYIP EŞYA) and the hint "Yaldızlı Uç: sertifika alındı." |
| `lostfound-1280x800-tr.jpg` | Two hours in, the Lost & Found screen | The bonuses in effect, the find tags by zone, each name and line whole |
| `plaques-1280x800-tr.jpg` | Two hours in, the commendations | Plaque names in capitals with dotted İ, their lines and how each is earned, "Mesai 0:01 iken kazanıldı", "Henüz değil" |
| `tickets-1280x800-tr.jpg` | Two hours in, the order tickets (Sipariş Fişleri) | The ticket on the rail (MASA 11, its tip, its ask, its note), the spindle's tickets, "16 / 40 fiş tamam" |
| `handbook-1280x800-tr.jpg` | A new shift, the Personel El Kitabı on its controls page | The mouse buttons and the wheel named through the table (Sol tık, Sağ tık, Tekerlek↓ / Tekerlek↑), the index, the footer legend |
| `settings-options-1280x800-tr.jpg` | Settings from the title, the Seçenekler tab | The language row, the Eller group (Basılı tutma / Aç-kapa), sliders and their values ("%15") |
| `settings-controls-1280x800-tr.jpg` | Settings from the title, the Kontroller tab | Every action's name and its key caps whole (Boşluk, Shift), "Varsayılan", the legend at the foot |
| `timeclock-1280x800-tr.jpg` | Two hours in, the Kart Saati | The crew table (Siz, Karıncalar, Robot komiler, Vakum direkleri), the last five minutes, the efficiency report, the chart's title |
| `map-last-call-1280x800-tr.jpg` | Late in a shift, the map with Last Call's list | Zone names whole in the list ("Nöbet Şekeri Sırtı", no ellipsis), the "Sol tık İşe dön" hint, the footer legend with "Sağ tık" and "Tekerlek" |
| `ending-ticket-1280x800-tr.jpg` | The ending, 9.4 s after the bell: the last ticket on the rail | MASA 7 · "Aslında... şekerli olsun." in italics, wrapped, whole (LOC-004); the mini ticket at the top left |
| `ending-receipt-1280x800-tr.jpg` | The receipt | DEV SİPARİŞ · MAKBUZ, the order again, stamped SADE OLDU, the shift's times and counts |
