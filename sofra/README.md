# Sofra · Find your table in İstanbul

A zero-dependency web app for people who don't know where to eat. Sofra interviews
you like a good maître d', reads your answers into a taste profile, then matches you
against a hand-curated database of İstanbul restaurants and explains why each pick fits.

## Run it

No build step, no dependencies:

```bash
# just open it
open index.html

# or serve it
python3 -m http.server 8000   # → http://localhost:8000
```

## How it works

### 1 · The interview (`app.js` → `QUESTIONS`)

Nine questions, one per screen, designed to capture what actually decides a restaurant choice:

| # | Question | Captures |
|---|----------|----------|
| 1 | What brings you out? | Occasion (date, friends, family, business, celebration, solo) |
| 2 | What are you hungry for? | Cuisine cravings (multi-select, or "surprise me") |
| 3 | How deep should the bill go? | Budget, ₺ – ₺₺₺₺ |
| 4 | Which side of the city? | Districts (multi-select, or anywhere) |
| 5 | What should the room feel like? | Vibe (up to two: intimate, lively, authentic, stylish, elegant, casual) |
| 6 | Does the table need a view? | Bosphorus/sea view: essential · bonus · irrelevant |
| 7 | When is this happening? | Meal hour (breakfast, lunch, dinner, late night) |
| 8 | Any non-negotiables? | Dietary needs (vegetarian, vegan, gluten-free) |
| 9 | What's in the glass? | Alcohol: required · either way · prefer none |

### 2 · The matching engine (`app.js` → `runMatch`)

**Hard filters** remove dealbreakers first: meal hour, dietary needs, "alcohol required",
and "view essential". If fewer than 3 restaurants survive, filters are relaxed
progressively (view first, then alcohol) and the user is told so.

**Weighted scoring** ranks the survivors. Weights reflect how much each factor drives
satisfaction; criteria the user skipped ("anywhere", "surprise me") are removed from the
denominator instead of scored, so percentages stay honest:

| Factor | Weight | Notes |
|--------|-------:|-------|
| Cuisine match | 25 | Any overlap with picked cravings |
| District | 17 | Skipped if "anywhere" |
| Budget | 17 | Full at exact, decays with distance |
| Vibe | 15 | Proportional to moods matched |
| Occasion | 10 | Restaurant's known strengths |
| View | 8 | Water > city > none, per user's stance |
| Alcohol-free preference | 8 | Only when the user prefers no alcohol |

Ties break on rating. The top result renders as a featured card with a score ring;
each card lists up to three plain-language reasons ("Why it fits") generated from the
matched factors.

### 3 · The dataset (`data.js`)

58 real, hand-researched İstanbul restaurants across five districts — Old City &
Golden Horn, Beyoğlu & Karaköy, Nişantaşı & Şişli, the Bosphorus villages (both
shores), and Kadıköy/Moda/Üsküdar — from ₺ street food to ₺₺₺₺ two-Michelin-star
tasting menus. Each entry is structured for the engine: cuisines, price tier, vibes,
view, occasions, dietary coverage, alcohol, meal hours, rating, signature dish, blurb.

It's a curated demo dataset, not a live feed — always confirm hours before you go.

## Design

"İznik tiles at dusk" — deep lacivert cobalt, turquoise, İznik coral, saffron and
pomegranate over warm ivory; Bricolage Grotesque display type with Albert Sans body.
Light and dark themes are token-driven (`prefers-color-scheme` plus `data-theme`
overrides). Animations respect `prefers-reduced-motion`.

## Files

```
sofra/
├── index.html   markup & screens
├── styles.css   design tokens, themes, components
├── app.js       questions, matching engine, rendering
└── data.js      curated restaurant database
```
