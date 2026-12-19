# ENSEMBLE · mall stylist

A premium, zero-build web app that completes your outfit **from the mall you're standing in**.

You upload a photo of the piece you just bought, Ensemble reads its colour straight from the
photo, you tell it which mall you're at — and it recommends matching pieces using real stylist
pairing rules, **showing only items that are in stock at stores inside that mall**, with sizes,
quantities, store name and floor.

## Run it

No build step, no dependencies. Either:

```bash
# open directly
open index.html          # macOS
xdg-open index.html      # Linux

# or serve it
python3 -m http.server 8000   # → http://localhost:8000
```

## How it works

| Module | Responsibility |
|---|---|
| `js/color.js` | Hex/HSL maths, photo palette extraction (centre-weighted, background-rejecting), and the colour-harmony rules (neutral anchor, tonal, analogous, complementary, triadic). |
| `js/matcher.js` | The stylist brain. Score = 45% category pairing (what completes what) + 45% colour harmony + 10% occasion fit. Items not in the selected mall's inventory are never considered. |
| `js/stock.js` | Simulated live inventory service. Per-mall stock is generated from a deterministic hash, so every mall genuinely differs and some pieces are sold out where you are. Async with per-store progress, as a real integration would be. |
| `js/data.js` | 56 İstanbul malls (European + Asian side), eight fictional boutiques, ~40-piece catalogue. Each mall gets a deterministic boutique lineup and floor plan of its own. |
| `js/icons.js` | Garment glyphs and colour-tinted "fabric tile" visuals. |
| `js/app.js` | Three-step flow, theming, upload/drag-drop, rendering. |

## The flow (3 taps)

1. **Your piece** — drop a photo (or tap a sample). The dominant colour is detected;
   confirm the garment type and, optionally, the occasion.
2. **Your mall** — pick where you are from all 56 major İstanbul malls, Zorlu Center to
   Via Port Marina. Search by name or district, or filter by European / Asian side.
3. **The look** — Ensemble checks each store's stock in that mall, then shows ranked matches:
   match %, why it works, price, sizes in stock, quantity, store and floor. Low stock is flagged.

## Design

Bone ground / warm ink / oxblood accent; high-contrast serif display type over a quiet
grotesque; light **and** dark themes (auto + manual toggle); reduced-motion respected.

## Honest limits

Store inventory is **simulated demo data** — brands and stock are fictional. In production,
`js/stock.js` is the seam where real retailer inventory APIs (or a mall's unified stock feed)
would plug in; nothing else needs to change.
