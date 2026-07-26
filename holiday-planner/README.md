# 🌊 BlueHorizon — Holiday Planner

A simple web app that designs your entire holiday for you — down to where you eat breakfast, lunch and dinner every single day.

## How it works

The app walks you through a 4-step wizard:

1. **Holiday style** — Summer & Beach, Winter & Snow, City & Culture, or Nature & Adventure
2. **Budget** — your total per-person budget (hotel + meals + activities, flights excluded)
3. **Days** — how many days you have, including arrival and departure
4. **Matches** — country, city and hotel options that fit your budget

Pick a destination and you get a **complete day-by-day itinerary**:

- 🏨 Hotel recommendation (3★ / 4★ / 5★ — the app automatically picks the best class your budget allows, and you can switch anytime)
- 📍 Morning and afternoon activities for every day
- ☕ Breakfast, 🥗 lunch and 🍽 dinner venue for every day, with estimated prices
- 💰 Full cost breakdown (hotel, meals, activities, local transport) checked against your budget
- 🖨 Print / save your plan

## Destinations

12 curated destinations across 4 styles:

| Style | Destinations |
|---|---|
| ☀️ Summer & Beach | Antalya 🇹🇷 · Santorini 🇬🇷 · Bali 🇮🇩 |
| ❄️ Winter & Snow | Bansko 🇧🇬 · Innsbruck 🇦🇹 · Zermatt 🇨🇭 |
| 🏛️ City & Culture | Istanbul 🇹🇷 · Prague 🇨🇿 · Rome 🇮🇹 |
| 🏔️ Nature & Adventure | Cappadocia 🇹🇷 · Interlaken 🇨🇭 · Queenstown 🇳🇿 |

Each destination ships with 3 hotel tiers, 8–10 activities, and a rotating set of breakfast/lunch/dinner venues so consecutive days never repeat.

## Running it

No build step, no dependencies — plain HTML/CSS/JS:

```bash
# just open it
open index.html

# or serve it
python3 -m http.server 8000   # → http://localhost:8000
```

## Structure

```
holiday-planner/
├── index.html        # entry point
├── css/style.css     # simple design, blue tones
└── js/
    ├── data.js       # destination database (hotels, activities, restaurants, prices)
    └── app.js        # wizard flow, budget-fit engine, itinerary generator
```

All prices are per-person estimates in USD, meant for planning — real prices vary by season.
