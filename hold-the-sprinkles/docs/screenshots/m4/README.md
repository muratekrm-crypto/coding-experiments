# M4 screenshots

Made by `npx playwright test tests/e2e/screens.spec.ts` (test build, house donut, `high` preset,
1280 x 800, software rendering), copied from `artifacts/screens/`. Each one was opened and looked at on
2026-12-10; what was checked is noted. Every one of them also passed the layout check (no text clipped,
overlapping or off-screen; D61). The two-hour moments start from the reference player's game at 2:00,
played on until the next order ticket prints (`__hts.fixture('2h', undefined, { ticket: true })`, D138).

| File | Moment | Looked for |
| --- | --- | --- |
| `rail-1280x800.jpg` | The first seconds of a shift | The tutorial's first ticket at the top left under its chrome bar: a pale green check with a double red rule, typewritten, "MGMT.", a star and "no tip", "Pluck 10 sprinkles", an empty bar and "0 / 10", the torn edge; the prompt "Aim at the sprinkles and hold LMB to pluck" (ahead of the locker's reminder, D138); at the Pass, the same ticket hangs on the rail beside TABLE 7's order, its torn teeth showing the wall behind |
| `tickets-1280x800.jpg` | The tickets screen two hours in | ORDER TICKETS, "22 of 40 filled", the line that says tickets are optional and never expire; the one ticket on the rail as a card (TABLE 6, a star, "$115K tip", "Set off a candy chain of 60", its note, "Longest yet: 0 of 60") whose swap button reads "Nothing else to deal yet" (the deck has nothing ready); the swap rule; the spindle, newest first, each row with its table, its order and a star; the keys in the footer |
| `tickets-tr-1280x800-tr.jpg` | The same in Turkish | SİPARİŞ FİŞLERİ, "40 fişten 22 tamam", MASA 6, "$115K bahşiş", "60 parçalık bir şeker zinciri patlat", "Şimdilik başka fiş yok", ŞİŞTEKİ FİŞLER, the footer in Turkish |
| `pass-rail-1280x800.jpg` | Standing at the rail at the Pass two hours in | On the rail: TABLE 7's order stamped SPRINKLES NOT HELD, then TABLE 6's live check ("Set off a candy chain of 60", a drawn star, "$115K tip") with its torn edge; three empty clips; the same ticket on the HUD rail; the prompt "E Order tickets" (the nearest prop, not the locker beside it, D138) |
