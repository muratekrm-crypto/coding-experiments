# 🌊 BlueHorizon — Holiday Planner

A simple web app that designs your entire holiday for you — down to where you eat breakfast, lunch and dinner every single day.

## How it works

The app walks you through a 4-step wizard:

1. **Holiday style** — Summer & Beach, Winter & Snow, City & Culture, or Nature & Adventure
2. **Budget** — your total per-person budget (hotel + meals + activities + local transport, flights excluded)
3. **Days** — how many days you have, including arrival and departure
4. **Matches** — country, city and hotel options that fit your budget

Pick a destination and you get a **complete day-by-day itinerary**:

- 🏨 Hotel recommendation in three tiers (budget, comfort, luxury). Each hotel shows its type (hostel, guesthouse, pension, hotel or resort). The app picks the best tier your budget allows, and you can switch at any time.
- ☕ Breakfast at your hotel when the room rate includes it, with a café treat every few days. Hotels without breakfast send you to a different local café each morning.
- 📍 Activities scheduled by time of day: sunrise trips before breakfast, full-day trips across morning and afternoon, sunsets and shows in the evening.
- 🍽 Lunch and dinner venues for every day. A venue does not repeat within a 7-day trip, and lunch is near the day's activity where that matters (on-piste huts, summit restaurants). When an activity already includes a meal, such as a cooking class or a dinner show, that slot is marked as included instead of booking a second restaurant.
- ⛷ Winter trips are real ski holidays: most middle days are full ski days with lift pass and ski/board hire priced in, plus rest days for spas and culture.
- 💰 Full cost breakdown (hotel, meals, activities, local transport) checked against your budget
- 💡 2–3 practical tips per destination
- 🖨 Print / save your plan

## Destinations

12 curated destinations across 4 styles:

| Style | Destinations |
|---|---|
| ☀️ Summer & Beach | Antalya 🇹🇷 · Santorini 🇬🇷 · Bali 🇮🇩 |
| ❄️ Winter & Snow | Bansko 🇧🇬 · Innsbruck 🇦🇹 · Zermatt 🇨🇭 |
| 🏛️ City & Culture | Istanbul 🇹🇷 · Prague 🇨🇿 · Rome 🇮🇹 |
| 🏔️ Nature & Adventure | Cappadocia 🇹🇷 · Interlaken 🇨🇭 · Queenstown 🇳🇿 |

Each destination ships with 3 hotel tiers, 9–10 activities, free-time fillers for long trips, and at least 7 breakfast, 7 lunch and 7 dinner venues. Venues are real, well-known places where possible. Generic slots are described plainly (for example "Bakery in Fira") rather than given invented names.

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

The full field reference for the database is in the comment at the top of `js/data.js`. In short:

- **Destination**: `transportPerDay` (local transport per person per day), `rental` (ski/board hire per ski day, 0 where there is no skiing), `tips`, `hotels`, `activities`, `freeTime`, `meals`.
- **Hotel**: `kind`, `stars`, `perNight`, `breakfastIncluded` + `breakfastDesc`, and `boardOption` (an optional half-board or all-inclusive upgrade, shown but not priced).
- **Activity**: `id`, `when` (`sunrise` | `morning` | `afternoon` | `evening` | `fullday`), `includes` (meals the activity already covers), `repeatable` (ski and beach days), `ski` (adds `rental` that day).
- **Meal**: `name`, `dish`, `price`, and an optional `near` list of activity ids for venues that belong to a specific activity.

All prices are per-person estimates in USD at full fare (no rail passes or discount cards), meant for planning. Real prices vary by season.
