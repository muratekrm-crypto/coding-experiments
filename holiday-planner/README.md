# 🌊 BlueHorizon — Holiday Planner

A simple web app that designs your entire holiday for you — down to where you eat breakfast, lunch and dinner every single day.

## How it works

The app walks you through 5 labelled steps:

1. **Style** — Summer & Beach, Winter & Snow, City & Culture, or Nature & Adventure
2. **Budget** — your total per-person budget (hotel + meals + activities + local transport, flights excluded), from $100 to $1,000,000. Press Enter or Continue; an out-of-range value shows a message instead of being replaced.
3. **Days** — 2 to 21 days, including arrival and departure
4. **Matches** — country, city and hotel options that fit your budget, best hotel class first
5. **Your plan** — the full day-by-day itinerary

Pick a destination and you get a **complete day-by-day itinerary**:

- 🏨 Hotel recommendation in three tiers (budget, comfort, luxury). Each hotel shows its type (hostel, guesthouse, pension, hotel or resort). The app picks the best tier your budget allows, and you can switch at any time.
- ☕ Breakfast at your hotel when the room rate includes it, with a café treat every few days. Hotels without breakfast send you to a different local café each morning.
- 📍 Activities scheduled by time of day: sunrise trips before breakfast, full-day trips across morning and afternoon, sunsets and shows in the evening.
- 🍽 Breakfast, lunch and dinner on every day, arrival and departure days included. Restaurants follow your hotel class (cheaper places on budget trips, dearer ones on luxury trips). A venue does not repeat within a 7-day trip, and lunch is near the day's activity where that matters (on-piste huts, summit restaurants). When an activity already includes a meal, such as a cooking class or a dinner show, that slot is marked as included instead of booking a second restaurant.
- ⛷ Winter trips are real ski holidays: about 60% of the middle days are full ski days (rotating ski areas, on-piste hut lunch, après in the evening) with lift pass and ski/board hire priced in, alternating with rest days for spas and culture.
- 🐢 No activity is booked twice unless it is meant to repeat (ski and beach days). Trips of 6+ days get a slow day every fourth day, and once the activity list is used up the remaining days become free days filled with low-cost local ideas.
- 💰 Full cost breakdown (hotel, meals, activities, ski/board hire, local transport at a per-day rate for the destination) checked against your budget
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
