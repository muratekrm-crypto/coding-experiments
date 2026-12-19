/* ============================================================
   BlueHorizon Holiday Planner — curated destination database
   All prices are estimates in USD, per person.
   Hotel prices are the per-person share of a double room per night.

   FIELD REFERENCE (every destination has exactly these keys)
   ------------------------------------------------------------
   Destination
     id              string   unique slug
     type            string   "summer" | "winter" | "city" | "nature"
     city, country   string
     emoji           string
     tagline         string   one-line pitch
     bestTime        string   best months to go
     transportPerDay number   local transport per person per day (buses,
                              trams, taxis, ferries). Transport already
                              priced into an activity is not counted here.
     rental          number   ski/board hire per day; added once on any day
                              that has a `ski: true` activity. 0 = no skiing.
     tips            string[] 2–3 practical tips for the destination
     hotels          Hotel[]  exactly one per tier: budget, comfort, luxury
     activities      Activity[]
     freeTime        FreeTime[] fillers once the activity pool is used up
     meals           { breakfast: Meal[], lunch: Meal[], dinner: Meal[] }
                     Each list has at least 7 venues without `near`, so a
                     7-day trip never repeats a venue.

   Hotel
     tier              "budget" | "comfort" | "luxury"
     name              real hotel name, or a plain description when generic
     kind              "hostel – private double" | "guesthouse" | "pension"
                       | "hotel" | "resort"
     stars             number   comparable class (hostels are 2)
     area              string
     perNight          number   per-person share of a double room
     perks             string[]
     breakfastIncluded boolean  true = breakfast is in the room rate
     breakfastDesc     string | null  what the hotel breakfast is
                       (null when breakfastIncluded is false)
     boardOption       string | null  optional paid board upgrade (half
                       board / all-inclusive) to mention in the picker;
                       never priced into the plan

   Activity
     id          string   unique within the destination (used by Meal.near)
     t           string   title
     d           string   description
     cost        number   per person; for ski days this is the lift pass
                          only — add dest.rental for ski/board hire
     when        "sunrise" | "morning" | "afternoon" | "evening" | "fullday"
                 sunrise  = starts before breakfast, done by mid-morning
                 fullday  = fills both the morning and afternoon slots
     includes    ("breakfast" | "lunch" | "dinner")[]  meals the activity
                 already covers; that meal slot becomes "Included" at $0
     repeatable  boolean  may be scheduled on more than one day
                          (ski days, beach days)
     ski         boolean  skiing/boarding: add dest.rental that day.
                          ski && when === "fullday" is a full ski day.

   FreeTime
     t, d, cost  as Activity
     when        "morning" | "afternoon" | "evening" | "any"

   Meal
     name   string   real venue, or a plain description when generic
     dish   string   what to order
     price  number   per person
     near   string[] OPTIONAL. Activity ids this venue belongs to (on-piste
                     huts, summit restaurants, a café next to a site). Use it
                     only on a day that has one of those activities, and
                     leave it out of the normal daily rotation.
   ============================================================ */

const HOLIDAY_TYPES = [
  { id: "summer", emoji: "☀️", title: "Summer & Beach", desc: "Sun, sea, sand and warm evenings." },
  { id: "winter", emoji: "❄️", title: "Winter & Snow", desc: "Ski slopes, alpine villages and fireplaces." },
  { id: "city",   emoji: "🏛️", title: "City & Culture", desc: "Museums, old towns, food and nightlife." },
  { id: "nature", emoji: "🏔️", title: "Nature & Adventure", desc: "Landscapes, hikes and outdoor thrills." },
];

const DESTINATIONS = [

  /* ---------------- SUMMER & BEACH ---------------- */
  {
    id: "antalya", type: "summer", city: "Antalya", country: "Turkey", emoji: "🏖️",
    tagline: "Turquoise-coast beaches, Roman ruins and legendary Turkish breakfasts.",
    bestTime: "May – October",
    transportPerDay: 8,
    rental: 0,
    tips: [
      "Buy an AntalyaKart for the tram and city buses; a single ride costs well under a dollar.",
      "Perge and Aspendos have little shade: go at opening time and bring water and a hat.",
      "July and August pass 35 °C, so plan sightseeing for mornings and beach time for afternoons.",
    ],
    hotels: [
      { tier: "budget",  name: "White Garden Pansiyon",          kind: "pension", stars: 2, area: "Kaleiçi Old Town", perNight: 40,  perks: ["Quiet garden courtyard", "Walk to the old harbour", "Breakfast included"], breakfastIncluded: true,  breakfastDesc: "Turkish breakfast in the garden courtyard", boardOption: null },
      { tier: "comfort", name: "Konyaaltı seafront hotel",       kind: "hotel",   stars: 4, area: "Konyaaltı Beach",  perNight: 85,  perks: ["Sea-view rooms", "Outdoor pool", "Across the road from the beach"], breakfastIncluded: false, breakfastDesc: null, boardOption: null },
      { tier: "luxury",  name: "Lara Beach resort & spa",        kind: "resort",  stars: 5, area: "Lara Beach",       perNight: 190, perks: ["Private beach", "Full spa & hammam", "Breakfast included"], breakfastIncluded: true,  breakfastDesc: "Open buffet on the sea-view terrace", boardOption: "All-inclusive upgrade: every meal and drink at the resort" },
    ],
    activities: [
      { id: "kaleici",     t: "Stroll Kaleiçi Old Town & Hadrian's Gate", d: "Ottoman houses, boutique bazaars and the picture-perfect old harbour.", cost: 0, when: "morning", includes: [], repeatable: false, ski: false },
      { id: "konyaalti",   t: "Beach day at Konyaaltı", d: "Pebble beach with a mountain backdrop; sunbeds and beach cafés.", cost: 6, when: "afternoon", includes: [], repeatable: true, ski: false },
      { id: "duden",       t: "Düden Waterfalls", d: "See the river plunge straight off a cliff into the Mediterranean.", cost: 5, when: "morning", includes: [], repeatable: false, ski: false },
      { id: "boat",        t: "Boat trip along the cliffs", d: "Half-day cruise from the old harbour with swimming stops in hidden coves.", cost: 25, when: "morning", includes: [], repeatable: false, ski: false },
      { id: "perge",       t: "Ancient city of Perge", d: "Wander a remarkably preserved Greco-Roman city with a colonnaded street.", cost: 14, when: "morning", includes: [], repeatable: false, ski: false },
      { id: "aspendos",    t: "Aspendos Roman Theatre", d: "One of the best-preserved ancient theatres in the world.", cost: 14, when: "afternoon", includes: [], repeatable: false, ski: false },
      { id: "tunektepe",   t: "Tünektepe cable car at sunset", d: "Panoramic ride above the bay of Antalya as the sun goes down.", cost: 10, when: "evening", includes: [], repeatable: false, ski: false },
      { id: "rafting",     t: "Rafting in Köprülü Canyon", d: "Full-day white-water trip through a national park; transfer and riverside lunch included.", cost: 35, when: "fullday", includes: ["lunch"], repeatable: false, ski: false },
      { id: "museum",      t: "Antalya Museum", d: "World-class archaeology collection from the Turquoise Coast.", cost: 10, when: "afternoon", includes: [], repeatable: false, ski: false },
      { id: "karaalioglu", t: "Sunset at Karaalioğlu Park", d: "Cliff-top park with famous Mediterranean views.", cost: 0, when: "evening", includes: [], repeatable: false, ski: false },
    ],
    freeTime: [
      { t: "Lazy pool or beach afternoon", d: "Nothing planned: swim, read, nap under an umbrella.", cost: 0, when: "afternoon" },
      { t: "Hammam & massage", d: "A traditional scrub at a neighbourhood hammam in Kaleiçi.", cost: 25, when: "any" },
      { t: "Café-hopping in Kaleiçi", d: "Turkish coffee, lokum and people-watching in the old lanes.", cost: 8, when: "any" },
    ],
    meals: {
      breakfast: [
        { name: "Breakfast garden in Çakırlar village", dish: "Serpme breakfast spread with village bread and gözleme", price: 9 },
        { name: "Simit cart & tea garden by the old harbour", dish: "Fresh simit, white cheese and Turkish tea", price: 6 },
        { name: "Courtyard café in Kaleiçi", dish: "Menemen with olives and honey with clotted cream", price: 8 },
        { name: "Neighbourhood börek shop", dish: "Su böreği straight from the tray with çay", price: 5 },
        { name: "Konyaaltı seafront café", dish: "Eggs with sucuk and a fresh orange juice", price: 9 },
        { name: "Café terrace above Mermerli Beach", dish: "Breakfast plate with a view over the harbour", price: 10 },
        { name: "Neighbourhood pastane", dish: "Poğaça, açma and Turkish tea", price: 4 },
      ],
      lunch: [
        { name: "Fish-sandwich boat at the old harbour", dish: "Grilled fish sandwich by the water", price: 8 },
        { name: "Dönerciler Çarşısı", dish: "Classic Antalya döner with ayran in the döner bazaar", price: 7 },
        { name: "Konyaaltı beach café", dish: "Gözleme and fresh orange juice", price: 9 },
        { name: "Şişçi Ramazan", dish: "Şiş köfte with Antalya's tahini piyaz", price: 9 },
        { name: "Tea garden at Düden Park", dish: "Gözleme and ayran in the shade", price: 6 },
        { name: "Pide salonu in Kaleiçi", dish: "Lahmacun and kıymalı pide from the wood oven", price: 6 },
        { name: "Lara Beach kiosk", dish: "Cheese tost, salad and fresh juice", price: 7 },
        { name: "Village lokanta on the Perge–Aspendos road", dish: "Home-style Turkish stews and pilaf", price: 10, near: ["perge", "aspendos"] },
      ],
      dinner: [
        { name: "7 Mehmet", dish: "Antalya's most famous meze and grill house", price: 28 },
        { name: "Meyhane in Kaleiçi", dish: "Meze table with grilled sea bass", price: 24 },
        { name: "Kebab garden in Lara", dish: "Adana kebab feast under the palms", price: 18 },
        { name: "Cliff-top seafood terrace above the harbour", dish: "Catch of the day with a Mediterranean sunset", price: 30 },
        { name: "Seraser Fine Dining", dish: "Modern Mediterranean menu in a restored Kaleiçi mansion", price: 45 },
        { name: "Ocakbaşı grill house", dish: "Charcoal-grilled meats and smoky salads at the counter", price: 15 },
        { name: "Konyaaltı seafront fish restaurant", dish: "Grilled calamari and levrek with rocket salad", price: 22 },
      ],
    },
  },
  {
    id: "santorini", type: "summer", city: "Santorini", country: "Greece", emoji: "🌅",
    tagline: "White-washed villages, caldera sunsets and Aegean island life.",
    bestTime: "May – September",
    transportPerDay: 12,
    rental: 0,
    tips: [
      "KTEL buses from Fira reach every village for a few euros; taxis are few and expensive.",
      "Oia is packed at sunset: watch it from Imerovigli or Firostefani instead, or arrive two hours early.",
      "Cruise ships crowd Fira from late morning, so explore it early or after 6 pm.",
    ],
    hotels: [
      { tier: "budget",  name: "Family-run studios in Perissa", kind: "guesthouse", stars: 2, area: "Perissa, black-sand beach", perNight: 70,  perks: ["2 min to the beach", "Pool", "Kitchenette"], breakfastIncluded: false, breakfastDesc: null, boardOption: null },
      { tier: "comfort", name: "Caldera-view suites in Fira",    kind: "hotel",      stars: 4, area: "Fira town",                 perNight: 150, perks: ["Caldera-view terrace", "Central location", "Breakfast included"], breakfastIncluded: true, breakfastDesc: "Breakfast tray served on your caldera terrace", boardOption: null },
      { tier: "luxury",  name: "Canaves Oia Suites",             kind: "hotel",      stars: 5, area: "Oia",                       perNight: 450, perks: ["Private plunge pool", "Iconic sunset view", "Breakfast included"], breakfastIncluded: true, breakfastDesc: "À-la-carte breakfast overlooking the caldera", boardOption: null },
    ],
    activities: [
      { id: "oia",        t: "Explore Oia village at sunset", d: "Blue domes and marble lanes, then the world's most famous sunset from the castle ruins.", cost: 0, when: "evening", includes: [], repeatable: false, ski: false },
      { id: "catamaran",  t: "Caldera catamaran cruise", d: "Day sail past volcanic cliffs with swim stops and a BBQ lunch on board (sunset sailings about $160).", cost: 140, when: "fullday", includes: ["lunch"], repeatable: false, ski: false },
      { id: "perissa",    t: "Black-sand beach day at Perissa", d: "Sunbeds, beach bars and warm Aegean water.", cost: 10, when: "afternoon", includes: [], repeatable: true, ski: false },
      { id: "akrotiri",   t: "Akrotiri archaeological site & Red Beach", d: "A Bronze-Age city preserved in volcanic ash, then the short walk to the red cliffs.", cost: 22, when: "morning", includes: [], repeatable: false, ski: false },
      { id: "caldera-hike", t: "Fira to Oia caldera hike", d: "The classic 10 km cliff-top walk; start early and bus back from Oia.", cost: 0, when: "fullday", includes: [], repeatable: false, ski: false },
      { id: "santo",      t: "Santo Wines tasting", d: "Volcanic-soil Assyrtiko wines on a caldera-edge terrace at sunset.", cost: 40, when: "evening", includes: [], repeatable: false, ski: false },
      { id: "thera",      t: "Ancient Thera & Kamari beach", d: "A mountaintop ancient city above the sea, then a swim at Kamari.", cost: 12, when: "morning", includes: [], repeatable: false, ski: false },
      { id: "amoudi",     t: "Amoudi Bay swim", d: "Climb down 300 steps from Oia for crystal water and rock swimming.", cost: 0, when: "afternoon", includes: [], repeatable: false, ski: false },
      { id: "pyrgos",     t: "Pyrgos village & Profitis Ilias views", d: "A quiet hilltop village of lanes and chapels with views across the island.", cost: 0, when: "morning", includes: [], repeatable: false, ski: false },
    ],
    freeTime: [
      { t: "Pool or beach afternoon", d: "Unplanned hours at the pool or the nearest beach.", cost: 0, when: "afternoon" },
      { t: "Café time in Firostefani", d: "Freddo espresso on a caldera terrace away from the crowds.", cost: 6, when: "any" },
      { t: "Scooter loop of the south", d: "Rent a scooter for a few hours and stop at Megalochori and Emporio.", cost: 20, when: "any" },
    ],
    meals: {
      breakfast: [
        { name: "Bakery in Fira", dish: "Spanakopita and Greek coffee", price: 7 },
        { name: "Caldera-edge café in Firostefani", dish: "Greek yogurt with thyme honey and figs", price: 11 },
        { name: "Lotza, Oia", dish: "Greek breakfast with a caldera view", price: 14 },
        { name: "Mama's House, Fira", dish: "Big cooked breakfast, the island classic since the 1980s", price: 12 },
        { name: "Perissa beachfront café", dish: "Freddo espresso and a feta omelette", price: 9 },
        { name: "Kafeneio on Pyrgos square", dish: "Greek coffee and koulouri", price: 6 },
        { name: "Bakery in Kamari", dish: "Bougatsa custard pie and fresh juice", price: 7 },
      ],
      lunch: [
        { name: "Lucky's Souvlakis, Fira", dish: "Gyros pita, the island's favourite cheap eat", price: 8 },
        { name: "Pitogyros, Oia", dish: "Pork gyros plate with tzatziki", price: 9 },
        { name: "Beach taverna in Perissa", dish: "Greek salad and grilled calamari", price: 16 },
        { name: "Village taverna in Pyrgos", dish: "Fava, tomatokeftedes and white aubergine", price: 15 },
        { name: "Kamari seafront taverna", dish: "Grilled sardines and horiatiki", price: 14 },
        { name: "Deli picnic from Fira", dish: "Sandwich, cherry tomatoes and fruit for the road", price: 10 },
        { name: "Taverna on Megalochori square", dish: "Souvlaki plate under the bell tower", price: 15 },
        { name: "Fish taverna at Amoudi Bay", dish: "Fried anchovies and octopus by the water", price: 22, near: ["amoudi"] },
        { name: "Seaside taverna near Akrotiri", dish: "Fava and fried tomato fritters by the sea", price: 15, near: ["akrotiri"] },
      ],
      dinner: [
        { name: "Metaxi Mas", dish: "Legendary Cretan-Santorinian taverna feast", price: 38 },
        { name: "Taverna on the rocks at Amoudi Bay", dish: "Grilled octopus as the sun drops", price: 35 },
        { name: "Rooftop grill in Fira", dish: "Lamb chops with caldera night views", price: 28 },
        { name: "Hilltop taverna in Pyrgos", dish: "Slow-cooked moussaka in a hilltop village", price: 24 },
        { name: "To Psaraki, Vlychada", dish: "Fresh fish and sea-urchin pasta above the marina", price: 35 },
        { name: "Aktaion, Firostefani", dish: "Old-school taverna classics since 1922", price: 28 },
        { name: "Ouzeri in Kamari", dish: "Small plates and ouzo by the beach", price: 20 },
      ],
    },
  },
  {
    id: "bali", type: "summer", city: "Bali", country: "Indonesia", emoji: "🌴",
    tagline: "Jungle temples, rice terraces, surf beaches and warm island culture.",
    bestTime: "April – October",
    transportPerDay: 12,
    rental: 0,
    tips: [
      "Use Grab or Gojek, or hire a driver for the day (about $40–50 per car), instead of street taxis.",
      "Temples require covered knees and a sarong; most lend one at the gate.",
      "Ubud to Uluwatu or Seminyak can take 1.5–2 hours in traffic, so group sights by area.",
    ],
    hotels: [
      { tier: "budget",  name: "Family homestay in Ubud",         kind: "guesthouse", stars: 3, area: "Ubud",     perNight: 30,  perks: ["Rice-field views", "Pool in the garden", "Breakfast included"], breakfastIncluded: true, breakfastDesc: "Banana pancake, fruit plate and Bali coffee on your veranda", boardOption: null },
      { tier: "comfort", name: "Boutique villa hotel in Seminyak", kind: "hotel",      stars: 4, area: "Seminyak", perNight: 80,  perks: ["Walk to the beach", "Two pools", "Daily yoga"], breakfastIncluded: false, breakfastDesc: null, boardOption: null },
      { tier: "luxury",  name: "Jungle pool-villa resort in Ubud", kind: "resort",     stars: 5, area: "Ubud",     perNight: 220, perks: ["Private pool villa", "Jungle-edge spa", "Floating breakfast included"], breakfastIncluded: true, breakfastDesc: "Floating breakfast in your private pool", boardOption: null },
    ],
    activities: [
      { id: "tegalalang", t: "Tegalalang Rice Terraces", d: "Iconic emerald terraces just north of Ubud; go before 9 am.", cost: 3, when: "morning", includes: [], repeatable: false, ski: false },
      { id: "uluwatu",    t: "Uluwatu Temple & Kecak dance", d: "Cliff-top temple with a fire-dance at sunset.", cost: 12, when: "evening", includes: [], repeatable: false, ski: false },
      { id: "surf",       t: "Surf lesson at Kuta Beach", d: "Gentle waves, perfect for first-timers.", cost: 25, when: "morning", includes: [], repeatable: false, ski: false },
      { id: "monkey",     t: "Sacred Monkey Forest", d: "Temple forest sanctuary in the heart of Ubud.", cost: 8, when: "afternoon", includes: [], repeatable: false, ski: false },
      { id: "batur",      t: "Mount Batur sunrise trek", d: "Pre-dawn volcano hike with breakfast at the summit; back by late morning.", cost: 40, when: "sunrise", includes: ["breakfast"], repeatable: false, ski: false },
      { id: "tirta",      t: "Tirta Empul water temple", d: "Join locals at the holy spring purification pools.", cost: 5, when: "morning", includes: [], repeatable: false, ski: false },
      { id: "beachclub",  t: "Beach club afternoon in Seminyak", d: "Daybeds, infinity pool and DJ sunsets (minimum spend).", cost: 20, when: "afternoon", includes: [], repeatable: true, ski: false },
      { id: "cooking",    t: "Balinese cooking class", d: "Morning market tour, then cook and eat a traditional feast.", cost: 30, when: "morning", includes: ["lunch"], repeatable: false, ski: false },
      { id: "penida",     t: "Nusa Penida day trip", d: "Kelingking cliff, Angel's Billabong and snorkelling; boat and lunch included.", cost: 55, when: "fullday", includes: ["lunch"], repeatable: false, ski: false },
      { id: "campuhan",   t: "Campuhan Ridge walk", d: "Easy, beautiful ridge stroll above Ubud.", cost: 0, when: "afternoon", includes: [], repeatable: false, ski: false },
    ],
    freeTime: [
      { t: "Pool afternoon", d: "Unplanned hours by the pool with a fresh coconut.", cost: 0, when: "afternoon" },
      { t: "Balinese massage", d: "One-hour traditional massage at a local spa.", cost: 12, when: "any" },
      { t: "Ubud art market browse", d: "Sarongs, carvings and a lot of friendly bargaining.", cost: 0, when: "any" },
    ],
    meals: {
      breakfast: [
        { name: "Local warung", dish: "Banana pancakes and Bali coffee", price: 4 },
        { name: "Smoothie-bowl café in Ubud", dish: "Dragon-fruit smoothie bowl", price: 6 },
        { name: "Beachfront café in Seminyak", dish: "Avocado toast and fresh coconut", price: 7 },
        { name: "Sisterfields, Seminyak", dish: "Eggs benedict and a flat white", price: 10 },
        { name: "Revolver Espresso, Seminyak", dish: "Coffee and banana bread in a hidden laneway", price: 8 },
        { name: "Seniman Coffee Studio, Ubud", dish: "Single-origin Bali coffee and a breakfast bowl", price: 7 },
        { name: "Morning market stall", dish: "Bubur ayam (chicken rice porridge)", price: 2 },
      ],
      lunch: [
        { name: "Warung Babi Guling Pak Malen", dish: "Crackling suckling-pig rice plate", price: 4 },
        { name: "Warung Babi Guling Ibu Oka, Ubud", dish: "Famous babi guling (or nasi campur)", price: 5 },
        { name: "Nasi Ayam Kedewatan Ibu Mangku", dish: "Shredded spiced chicken rice", price: 4 },
        { name: "Organic café in Ubud", dish: "Gado-gado with peanut sauce", price: 7 },
        { name: "Beach warung in Kuta", dish: "Mie goreng and iced tea", price: 5 },
        { name: "Health café in Seminyak", dish: "Tempeh poke bowl and fresh juice", price: 10 },
        { name: "Padang-style warung", dish: "Nasi campur from the window counter", price: 4 },
        { name: "Rice-terrace warung, Tegalalang", dish: "Mie goreng overlooking the terraces", price: 5, near: ["tegalalang"] },
      ],
      dinner: [
        { name: "Seafood grills on Jimbaran Bay", dish: "BBQ seafood with your feet in the sand", price: 18 },
        { name: "Gianyar Night Market", dish: "Satay, babi guling and martabak", price: 5 },
        { name: "Merah Putih, Seminyak", dish: "Modern Indonesian plates in a cathedral-like hall", price: 28 },
        { name: "Bebek Bengil, Ubud", dish: "The original crispy duck in the rice fields", price: 15 },
        { name: "Naughty Nuri's, Ubud", dish: "Sticky pork ribs and a martini", price: 14 },
        { name: "Hujan Locale, Ubud", dish: "Modern Indonesian sharing plates", price: 22 },
        { name: "Warung Biah Biah, Ubud", dish: "Balinese tapas, a few dollars a plate", price: 8 },
      ],
    },
  },

  /* ---------------- WINTER & SNOW ---------------- */
  {
    id: "bansko", type: "winter", city: "Bansko", country: "Bulgaria", emoji: "⛷️",
    tagline: "Europe's best-value ski town — long runs, cobbled streets, roaring taverns.",
    bestTime: "December – March",
    transportPerDay: 5,
    rental: 28,
    tips: [
      "Gondola queues are long from 8:30 to 10 am: be there at opening or buy a pass that includes the ski-bus.",
      "Rent ski or board gear in town the evening before, not at the top station.",
      "Taverns (mehanas) add a cover charge for live music; ask before you sit down.",
    ],
    hotels: [
      { tier: "budget",  name: "Family-run guesthouse in the old town", kind: "guesthouse", stars: 3, area: "Bansko Old Town", perNight: 35,  perks: ["Ski storage", "5 min to the gondola shuttle", "Breakfast included"], breakfastIncluded: true, breakfastDesc: "Banitsa, eggs and coffee before the lifts open", boardOption: null },
      { tier: "comfort", name: "Spa hotel near the gondola",            kind: "hotel",      stars: 4, area: "Gondola station", perNight: 65,  perks: ["Ski-in access", "Indoor pool & sauna", "Breakfast included"], breakfastIncluded: true, breakfastDesc: "Hot buffet before the lifts open", boardOption: "Half-board upgrade: buffet dinner at the hotel" },
      { tier: "luxury",  name: "Kempinski Hotel Grand Arena",           kind: "hotel",      stars: 5, area: "Opposite the gondola", perNight: 120, perks: ["Full spa centre", "Mountain-view suites", "Breakfast included"], breakfastIncluded: true, breakfastDesc: "Alpine buffet with a live cooking station", boardOption: null },
    ],
    activities: [
      { id: "ski-todorka", t: "Ski day on Todorka & Shiligarnika", d: "75 km of pistes under Pirin's peaks; price is the day lift pass.", cost: 45, when: "fullday", includes: [], repeatable: true, ski: true },
      { id: "ski-hut",     t: "Full ski day + mountain hut lunch", d: "Top-to-bottom laps with a hut lunch at 2,000 m; price is the lift pass plus lunch.", cost: 55, when: "fullday", includes: ["lunch"], repeatable: true, ski: true },
      { id: "lesson",      t: "Ski or snowboard lesson", d: "Two-hour group lesson with an English-speaking instructor.", cost: 30, when: "morning", includes: [], repeatable: false, ski: true },
      { id: "snowshoe",    t: "Snowshoe walk in Pirin National Park", d: "Guided silence through UNESCO-listed forest.", cost: 25, when: "morning", includes: [], repeatable: false, ski: false },
      { id: "oldtown",     t: "Old Town evening stroll", d: "Stone houses, wool stalls and rakia tastings.", cost: 0, when: "evening", includes: [], repeatable: false, ski: false },
      { id: "banya",       t: "Thermal pools at Banya village", d: "Outdoor hot mineral pools 5 km away, ideal on a rest day.", cost: 15, when: "afternoon", includes: [], repeatable: false, ski: false },
      { id: "sledding",    t: "Night sledding & mulled wine", d: "Floodlit sled run followed by greyano vino.", cost: 12, when: "evening", includes: [], repeatable: false, ski: false },
      { id: "dobarsko",    t: "Dobarsko frescoes day trip", d: "Tiny village church with famous 17th-century frescoes and Rila mountain views.", cost: 10, when: "fullday", includes: [], repeatable: false, ski: false },
      { id: "velyanova",   t: "Velyanova House & Holy Trinity Church", d: "Painted 18th-century merchant house and the town's great church.", cost: 5, when: "morning", includes: [], repeatable: false, ski: false },
    ],
    freeTime: [
      { t: "Spa & sauna afternoon", d: "Rest the legs in the hotel or a day-spa sauna.", cost: 15, when: "afternoon" },
      { t: "Coffee and people-watching on the main square", d: "Hot chocolate by Nikola Vaptsarov Square.", cost: 5, when: "any" },
      { t: "Après at the gondola base bars", d: "Live music and cheap mulled wine as the lifts close.", cost: 8, when: "evening" },
    ],
    meals: {
      breakfast: [
        { name: "Old-town banitsa bakery", dish: "Banitsa with ayran", price: 4 },
        { name: "Bakery by the gondola", dish: "Warm mekitsi with jam and coffee", price: 5 },
        { name: "Old-town coffee house", dish: "Omelette and mountain herb tea", price: 6 },
        { name: "Pancake house on Pirin Street", dish: "Palachinki with honey and walnuts", price: 5 },
        { name: "Café on Nikola Vaptsarov Square", dish: "Eggs Panagyurishte-style with yogurt", price: 6 },
        { name: "Mlechen bar (dairy café)", dish: "Thick Bulgarian yogurt with honey and walnuts", price: 4 },
        { name: "Ski-school café at the gondola base", dish: "Toasted sandwich and cappuccino", price: 6 },
      ],
      lunch: [
        { name: "Old-town mehana", dish: "Kavarma clay-pot stew", price: 8 },
        { name: "Grill at the gondola base", dish: "Shopska salad and pork skewers", price: 10 },
        { name: "Après terrace in town", dish: "Flatbread with white cheese and mulled wine", price: 9 },
        { name: "Döner shop in the centre", dish: "Chicken döner and ayran", price: 5 },
        { name: "Family tavern near the church", dish: "Bob chorba (bean soup) and fresh bread", price: 6 },
        { name: "Pizza place on Pirin Street", dish: "Wood-oven pizza by the slice", price: 7 },
        { name: "Bistro on the main square", dish: "Grilled trout with potatoes", price: 11 },
        { name: "Slope-side huts at Shiligarnika", dish: "Bean soup and grilled kebapche on the terrace", price: 10, near: ["ski-todorka", "lesson"] },
        { name: "Restaurants at Bunderishka Polyana", dish: "Mish-mash and kebapche at the mid-station", price: 10, near: ["ski-todorka"] },
        { name: "Hut bar at Chalin Valog", dish: "Sausage, chips and hot tea at the run-out", price: 9, near: ["ski-todorka"] },
        { name: "Village tavern in Dobarsko", dish: "Home-cooked kachamak and sheep's cheese", price: 8, near: ["dobarsko"] },
        { name: "Café at the Banya pools", dish: "Grilled kebapche and salad between dips", price: 7, near: ["banya"] },
      ],
      dinner: [
        { name: "Mehana Dedo Pene", dish: "Traditional tavern night with live folk music", price: 16 },
        { name: "Chevermeto", dish: "Spit-roasted lamb, the local speciality", price: 18 },
        { name: "Grill house on Pirin Street", dish: "Mixed grill with Bulgarian red wine", price: 16 },
        { name: "Stone-walled mehana", dish: "Sach hotplate shared feast", price: 14 },
        { name: "Baryakova Mehana", dish: "Bansko kapama stew in a 19th-century house", price: 15 },
        { name: "Modern bistro in the centre", dish: "Pizza or pasta with Melnik wine", price: 12 },
        { name: "Family mehana with a fireplace", dish: "Banski starets sausage and potatoes", price: 13 },
      ],
    },
  },
  {
    id: "innsbruck", type: "winter", city: "Innsbruck", country: "Austria", emoji: "🎿",
    tagline: "Imperial old town ringed by ski resorts — city lights and alpine white.",
    bestTime: "December – March",
    transportPerDay: 9,
    rental: 42,
    tips: [
      "The SKI plus CITY pass covers 13 ski areas, the free ski buses and city sights; it pays off from 3 ski days.",
      "Ski buses to Axamer Lizum and Stubai leave from the city centre and are free with a valid ski pass.",
      "Most shops close early on Saturday and all day Sunday, so buy picnic supplies on Friday.",
    ],
    hotels: [
      { tier: "budget",  name: "Family guesthouse in Wilten", kind: "guesthouse", stars: 3, area: "Wilten district",     perNight: 65,  perks: ["Tram to the old town", "Ski-bus stop outside", "Hearty breakfast included"], breakfastIncluded: true, breakfastDesc: "Hearty Tyrolean breakfast with speck, eggs and rye bread", boardOption: null },
      { tier: "comfort", name: "Hotel Goldener Adler",        kind: "hotel",      stars: 4, area: "Altstadt (Old Town)", perNight: 120, perks: ["Historic inn since 1390", "Steps from the Golden Roof", "Breakfast included"], breakfastIncluded: true, breakfastDesc: "Breakfast buffet in a vaulted old-town dining room", boardOption: null },
      { tier: "luxury",  name: "Alpine spa hotel in Igls",    kind: "hotel",      stars: 5, area: "Igls, above the city", perNight: 260, perks: ["Alpine spa", "Ski shuttle service", "Breakfast included"], breakfastIncluded: true, breakfastDesc: "Gourmet breakfast buffet with mountain views", boardOption: "Half-board upgrade: five-course dinner" },
    ],
    activities: [
      { id: "nordkette",   t: "Nordkette cable car", d: "From the old town to 2,300 m in 20 minutes; vast winter views.", cost: 45, when: "morning", includes: [], repeatable: false, ski: false },
      { id: "ski-axams",   t: "Ski day at Axamer Lizum", d: "Olympic slopes 30 minutes from the city; price is the day lift pass.", cost: 60, when: "fullday", includes: [], repeatable: true, ski: true },
      { id: "ski-stubai",  t: "Stubai Glacier ski day", d: "Snow-sure glacier skiing up to 3,200 m; lift pass, ski bus included.", cost: 75, when: "fullday", includes: [], repeatable: true, ski: true },
      { id: "ski-patscher", t: "Ski day on Patscherkofel", d: "Innsbruck's home mountain above Igls, with long cruisy runs.", cost: 52, when: "fullday", includes: [], repeatable: true, ski: true },
      { id: "goldenroof",  t: "Golden Roof & Old Town walk", d: "Habsburg landmarks and pastel medieval lanes.", cost: 0, when: "morning", includes: [], repeatable: false, ski: false },
      { id: "bergisel",    t: "Bergisel Ski Jump tower", d: "Stand atop the Olympic jump with a coffee at the summit café.", cost: 12, when: "afternoon", includes: [], repeatable: false, ski: false },
      { id: "swarovski",   t: "Swarovski Crystal Worlds", d: "Surreal art-and-crystal wonderland in Wattens.", cost: 22, when: "afternoon", includes: [], repeatable: false, ski: false },
      { id: "ambras",      t: "Winter walk to Ambras Castle", d: "Renaissance castle and armoury above the snowy city.", cost: 12, when: "afternoon", includes: [], repeatable: false, ski: false },
      { id: "sledding",    t: "Sledding evening at Muttereralm", d: "Floodlit natural toboggan run with a hut stop.", cost: 20, when: "evening", includes: [], repeatable: false, ski: false },
      { id: "hofburg",     t: "Imperial Palace & Court Church", d: "Empress Maria Theresa's alpine residence.", cost: 15, when: "morning", includes: [], repeatable: false, ski: false },
    ],
    freeTime: [
      { t: "Sauna & spa afternoon", d: "Rest the legs at the hotel spa or a city day spa.", cost: 20, when: "afternoon" },
      { t: "Café Konditorei stop", d: "Sachertorte and a melange somewhere warm.", cost: 9, when: "any" },
      { t: "Stroll along the Inn river", d: "Colourful Mariahilf houses and Nordkette views.", cost: 0, when: "any" },
    ],
    meals: {
      breakfast: [
        { name: "Café Central", dish: "Viennese breakfast with soft-boiled egg", price: 12 },
        { name: "Markthalle stalls", dish: "Fresh pretzel, alpine cheese and coffee", price: 8 },
        { name: "Munding", dish: "Pastries and coffee at Tyrol's oldest café-confectioner", price: 10 },
        { name: "Strudel-Café Kröll", dish: "Apfelstrudel and a melange", price: 9 },
        { name: "Bakery counter", dish: "Buttered semmel, ham and coffee", price: 6 },
        { name: "Café Sacher Innsbruck", dish: "Breakfast in the Hofburg's red-velvet café", price: 16 },
        { name: "Brunch café on Maria-Theresien-Strasse", dish: "Eggs benedict and fresh juice", price: 14 },
      ],
      lunch: [
        { name: "Tyrolean inn in the Altstadt", dish: "Tiroler Gröstl pan-fry", price: 13 },
        { name: "Student-quarter bistro", dish: "Schnitzel roll and radler", price: 11 },
        { name: "Bosna stand in the old town", dish: "Bosna: spicy sausage sandwich, the local favourite", price: 5 },
        { name: "Café on the Inn river", dish: "Kaiserschmarrn with plum compote", price: 12 },
        { name: "Markthalle food court", dish: "Soup of the day and a fresh roll", price: 10 },
        { name: "Gasthaus lunch menu", dish: "Knödel soup and roast pork set lunch", price: 12 },
        { name: "Pizzeria near the university", dish: "Wood-oven pizza and salad", price: 11 },
        { name: "Hoadl-Haus, Axamer Lizum", dish: "Goulash soup on the summit terrace", price: 18, near: ["ski-axams"] },
        { name: "Restaurant Eisgrat, Stubai Glacier", dish: "Kaiserschmarrn at 2,900 m", price: 20, near: ["ski-stubai"] },
        { name: "Mountain hut on Patscherkofel", dish: "Speckknödel and a radler", price: 16, near: ["ski-patscher"] },
        { name: "Seegrube restaurant, Nordkette", dish: "Sausage plate with the city at your feet", price: 18, near: ["nordkette"] },
        { name: "Café at Swarovski Kristallwelten", dish: "Light lunch between the chambers", price: 15, near: ["swarovski"] },
      ],
      dinner: [
        { name: "Stiftskeller", dish: "Wiener schnitzel under vaulted ceilings", price: 24 },
        { name: "Ottoburg", dish: "Tyrolean classics in a 15th-century tower house", price: 28 },
        { name: "Die Wilderin", dish: "Seasonal, nose-to-tail alpine cooking", price: 30 },
        { name: "Tiroler Stube", dish: "Cheese spätzle and speck platter", price: 20 },
        { name: "Fondue restaurant", dish: "Cheese fondue for sharing", price: 26 },
        { name: "Gasthof by the Inn river", dish: "Roast pork with a view of the Inn", price: 22 },
        { name: "Wirtshaus in Wilten", dish: "Tafelspitz and a Zipfer beer", price: 22 },
      ],
    },
  },
  {
    id: "zermatt", type: "winter", city: "Zermatt", country: "Switzerland", emoji: "🏔️",
    tagline: "Car-free village at the foot of the Matterhorn — skiing at its most iconic.",
    bestTime: "December – April",
    transportPerDay: 8,
    rental: 70,
    tips: [
      "Zermatt is car-free: park or take the train at Täsch; e-buses in the village are free with a ski pass.",
      "Book Chez Vrony and Zum See lunches a few days ahead in peak weeks.",
      "A Swiss Half Fare Card halves the Gornergrat and Glacier Paradise fares if you are not skiing.",
    ],
    hotels: [
      { tier: "budget",  name: "Matterhorn Hostel",             kind: "hostel – private double", stars: 2, area: "Village edge",   perNight: 110, perks: ["Matterhorn-view terrace", "Ski storage", "Communal fireplace"], breakfastIncluded: false, breakfastDesc: null, boardOption: null },
      { tier: "comfort", name: "Family-run chalet hotel",       kind: "hotel", stars: 4, area: "Village centre",  perNight: 210, perks: ["Balcony rooms", "Spa & steam bath", "Breakfast included"], breakfastIncluded: true, breakfastDesc: "Swiss buffet with mountain cheese and Bircher müesli", boardOption: null },
      { tier: "luxury",  name: "Grand Hotel Zermatterhof",      kind: "hotel", stars: 5, area: "Bahnhofstrasse",  perNight: 450, perks: ["Historic grand hotel", "Spa & indoor pool", "Breakfast included"], breakfastIncluded: true, breakfastDesc: "Grand breakfast buffet with Matterhorn views", boardOption: null },
    ],
    activities: [
      { id: "gornergrat",  t: "Gornergrat railway", d: "Cog train to 3,089 m facing the Matterhorn head-on (full fare).", cost: 120, when: "morning", includes: [], repeatable: false, ski: false },
      { id: "ski-paradise", t: "Ski day in Matterhorn ski paradise", d: "Europe's highest ski area, 360 km of runs; price is the day lift pass.", cost: 95, when: "fullday", includes: [], repeatable: true, ski: true },
      { id: "ski-cervinia", t: "Ski day over the border to Cervinia", d: "Ski into Italy and back on the international pass.", cost: 110, when: "fullday", includes: [], repeatable: true, ski: true },
      { id: "glacier",     t: "Matterhorn Glacier Paradise cable car", d: "The highest cable-car station in Europe (3,883 m) and its ice palace.", cost: 125, when: "morning", includes: [], repeatable: false, ski: false },
      { id: "village",     t: "Zermatt village & old quarter walk", d: "Sun-blackened wooden barns and boutique streets.", cost: 0, when: "afternoon", includes: [], repeatable: false, ski: false },
      { id: "sunnegga",    t: "Sunnegga–Leisee winter walk & Rothorn panorama", d: "Underground funicular, a winter path to the frozen lake, and the Rothorn view.", cost: 95, when: "morning", includes: [], repeatable: false, ski: false },
      { id: "sledding",    t: "Sledding from Rotenboden to Riffelberg", d: "Classic toboggan descent with Matterhorn views; train ticket and sled hire.", cost: 75, when: "afternoon", includes: [], repeatable: false, ski: false },
      { id: "museum",      t: "Matterhorn Museum", d: "The dramatic story of the first ascent, underground.", cost: 12, when: "afternoon", includes: [], repeatable: false, ski: false },
      { id: "hennu",       t: "Après-ski at Hennu Stall", d: "Legendary slope-side bar above Furi; dance in ski boots, then the last run down at dusk.", cost: 15, when: "evening", includes: [], repeatable: false, ski: false },
    ],
    freeTime: [
      { t: "Spa & sauna afternoon", d: "Thermal pools and steam at the hotel or a village day spa.", cost: 30, when: "afternoon" },
      { t: "Hot chocolate with a Matterhorn view", d: "Find a sunny terrace on Bahnhofstrasse and watch the peak.", cost: 8, when: "any" },
      { t: "Evening walk along the Vispa", d: "Lantern-lit lanes and the Matterhorn glowing at dusk.", cost: 0, when: "evening" },
    ],
    meals: {
      breakfast: [
        { name: "Bäckerei Fuchs", dish: "Gipfeli (croissant) and hot chocolate", price: 10 },
        { name: "Bäckerei Biner", dish: "Fresh bread, alpine butter and jam with coffee", price: 11 },
        { name: "Coop bakery counter", dish: "Croissant, yogurt and takeaway coffee", price: 7 },
        { name: "Specialty coffee bar on Bahnhofstrasse", dish: "Bircher müesli and a flat white", price: 14 },
        { name: "Village tea room", dish: "Rösti with fried egg", price: 16 },
        { name: "Konditorei in the village", dish: "Nusstorte slice and hot chocolate", price: 12 },
        { name: "Café terrace with a Matterhorn view", dish: "Swiss breakfast plate", price: 18 },
      ],
      lunch: [
        { name: "Bratwurst stand in the village", dish: "Bratwurst and bürli roll", price: 12 },
        { name: "Coop deli picnic", dish: "Sandwich, fruit and a Rivella", price: 10 },
        { name: "Grampi's Pizzeria", dish: "Wood-oven pizza", price: 25 },
        { name: "Kebab shop on Bahnhofstrasse", dish: "Döner and fries", price: 14 },
        { name: "Village café", dish: "Barley soup and a sandwich", price: 18 },
        { name: "Village stübli", dish: "Rösti with ham and cheese", price: 28 },
        { name: "Bakery-café lunch", dish: "Quiche and salad", price: 15 },
        { name: "Chez Vrony (on-piste)", dish: "Famous alpine lunch on the Findeln terrace", price: 55, near: ["ski-paradise"] },
        { name: "Restaurant Zum See (on-piste)", dish: "Hearty Valais dishes in a hamlet chalet", price: 50, near: ["ski-paradise", "ski-cervinia"] },
        { name: "Findlerhof (on-piste)", dish: "Homemade pasta at 2,051 m", price: 45, near: ["ski-paradise"] },
        { name: "Kulmhotel Gornergrat restaurant", dish: "Soup and sandwich at 3,089 m", price: 30, near: ["gornergrat"] },
        { name: "Restaurant at Trockener Steg", dish: "Self-service pasta below the glacier", price: 28, near: ["glacier"] },
        { name: "Restaurant at Sunnegga", dish: "Valais plate on the sun terrace", price: 30, near: ["sunnegga"] },
      ],
      dinner: [
        { name: "Whymper-Stube", dish: "The classic cheese fondue in town", price: 50 },
        { name: "Schäferstube", dish: "Lamb from the hotel's own flock, grilled at the table", price: 60 },
        { name: "Snowboat", dish: "Burgers and cocktails by the river", price: 35 },
        { name: "Grill Room Stockhorn", dish: "Raclette and alpine grill", price: 50 },
        { name: "Raclette cellar", dish: "All-you-can-eat raclette evening", price: 40 },
        { name: "Valais stübli", dish: "Dried meat platter and pinot noir", price: 45 },
        { name: "Brown Cow Pub", dish: "Pub burger and a beer", price: 28 },
      ],
    },
  },

  /* ---------------- CITY & CULTURE ---------------- */
  {
    id: "istanbul", type: "city", city: "Istanbul", country: "Turkey", emoji: "🕌",
    tagline: "Two continents, 2,500 years of empire, and the world's best street food.",
    bestTime: "April – June & September – November",
    transportPerDay: 6,
    rental: 0,
    tips: [
      "Buy an Istanbulkart: it works on trams, metro, buses and ferries, and one card can pay for two people.",
      "Mosques close to visitors during the five daily prayers, longest at Friday noon.",
      "The Museum Pass Istanbul (5 days) covers Topkapı, Galata Tower and more, and skips ticket lines.",
    ],
    hotels: [
      { tier: "budget",  name: "Family-run hotel in Sultanahmet", kind: "hotel", stars: 3, area: "Sultanahmet",         perNight: 45,  perks: ["Blue Mosque views", "Walk to everything", "Rooftop breakfast included"], breakfastIncluded: true, breakfastDesc: "Turkish breakfast spread on the rooftop facing the Blue Mosque", boardOption: null },
      { tier: "comfort", name: "Boutique hotel in Galata",        kind: "hotel", stars: 4, area: "Galata / Karaköy",    perNight: 95,  perks: ["Historic building", "Bosphorus glimpses", "Great café street"], breakfastIncluded: false, breakfastDesc: null, boardOption: null },
      { tier: "luxury",  name: "Çırağan Palace Kempinski",        kind: "hotel", stars: 5, area: "Beşiktaş waterfront", perNight: 300, perks: ["Ottoman palace on the Bosphorus", "Infinity pool on the water", "Hammam & spa"], breakfastIncluded: false, breakfastDesc: null, boardOption: null },
    ],
    activities: [
      { id: "hagia",      t: "Hagia Sophia & Blue Mosque", d: "The two icons of the old city, face to face.", cost: 28, when: "morning", includes: [], repeatable: false, ski: false },
      { id: "topkapi",    t: "Topkapı Palace & Harem", d: "Home of the Ottoman sultans for 400 years.", cost: 40, when: "morning", includes: [], repeatable: false, ski: false },
      { id: "bazaars",    t: "Grand Bazaar & Spice Bazaar", d: "4,000 shops, tea sellers and haggling practice.", cost: 0, when: "afternoon", includes: [], repeatable: false, ski: false },
      { id: "ferry",      t: "Bosphorus ferry cruise", d: "Cross between Europe and Asia past palaces and fortresses.", cost: 5, when: "afternoon", includes: [], repeatable: false, ski: false },
      { id: "cistern",    t: "Basilica Cistern", d: "Underground column forest lit in amber.", cost: 25, when: "afternoon", includes: [], repeatable: false, ski: false },
      { id: "galata",     t: "Galata Tower & Istiklal Street", d: "Panoramic tower and the city's liveliest avenue.", cost: 32, when: "afternoon", includes: [], repeatable: false, ski: false },
      { id: "kadikoy",    t: "Kadıköy food walk (Asian side)", d: "Markets, meyhanes and the best fish sandwiches.", cost: 0, when: "morning", includes: [], repeatable: false, ski: false },
      { id: "hammam",     t: "Historic hammam experience", d: "A proper scrub in a Sinan-built bathhouse such as Kılıç Ali Paşa or Çemberlitaş.", cost: 100, when: "afternoon", includes: [], repeatable: false, ski: false },
      { id: "suleymaniye", t: "Süleymaniye Mosque & Golden Horn viewpoint", d: "Sinan's masterpiece above the water.", cost: 0, when: "morning", includes: [], repeatable: false, ski: false },
      { id: "dervish",    t: "Whirling dervish ceremony", d: "An evening of Sufi music and the sema at Hodjapasha.", cost: 30, when: "evening", includes: [], repeatable: false, ski: false },
    ],
    freeTime: [
      { t: "Tea garden break", d: "Çay and backgammon at a çay bahçesi overlooking the water.", cost: 3, when: "any" },
      { t: "Wander Balat & Fener", d: "Colourful houses, antique shops and old churches on the Golden Horn.", cost: 0, when: "any" },
      { t: "Sunset at Ortaköy", d: "The mosque and bridge lit up, with a kumpir in hand.", cost: 0, when: "evening" },
    ],
    meals: {
      breakfast: [
        { name: "Van Kahvaltı Evi", dish: "Full-spread Van-style breakfast", price: 10 },
        { name: "Simit cart on the Karaköy quay", dish: "Simit, kaymak and honey with çay", price: 5 },
        { name: "Rooftop café in Sultanahmet", dish: "Menemen overlooking the Blue Mosque", price: 8 },
        { name: "Hafız Mustafa 1864", dish: "Su böreği, tea and a piece of baklava", price: 7 },
        { name: "Namlı Gurme, Karaköy", dish: "Pick-your-own deli breakfast plate", price: 12 },
        { name: "Beşiktaş breakfast street", dish: "Serpme kahvaltı on Kahvaltıcılar Sokağı", price: 10 },
        { name: "Seaside café in Moda", dish: "Eggs with pastırma by the water", price: 9 },
      ],
      lunch: [
        { name: "Eminönü balık ekmek boats", dish: "The famous grilled-fish sandwich", price: 5 },
        { name: "Havuzlu Restaurant, Grand Bazaar", dish: "Tray-service Ottoman home cooking", price: 12 },
        { name: "Karaköy Güllüoğlu", dish: "Su böreği followed by pistachio baklava", price: 9 },
        { name: "Çiya Sofrası, Kadıköy", dish: "Anatolian regional dishes, ever-changing", price: 12 },
        { name: "Dürümzade", dish: "Adana dürüm off the charcoal", price: 6 },
        { name: "Pandeli", dish: "Ottoman classics in tiled rooms above the Spice Bazaar", price: 25 },
        { name: "Kanaat Lokantası, Üsküdar", dish: "Classic lokanta trays since 1933", price: 10 },
      ],
      dinner: [
        { name: "Meyhane night in Nevizade", dish: "Meze, rakı and grilled fish among the crowds", price: 25 },
        { name: "Tarihi Sultanahmet Köftecisi", dish: "The legendary grilled meatballs since 1920", price: 10 },
        { name: "Bosphorus-view terrace", dish: "Ottoman lamb tandır at sunset", price: 30 },
        { name: "Karaköy Lokantası", dish: "Meze and home-style mains under turquoise tiles", price: 22 },
        { name: "Hamdi Restaurant, Eminönü", dish: "Pistachio kebab with Golden Horn views", price: 22 },
        { name: "Kumpir stalls in Ortaköy", dish: "Loaded baked potato by the Bosphorus Bridge", price: 8 },
        { name: "Meyhane at Kadıköy fish market", dish: "Fresh fish and meze on the Asian side", price: 20 },
      ],
    },
  },
  {
    id: "prague", type: "city", city: "Prague", country: "Czechia", emoji: "🏰",
    tagline: "A fairy-tale skyline of spires, bridges and the world's best beer halls.",
    bestTime: "April – June & September – October",
    transportPerDay: 5,
    rental: 0,
    tips: [
      "A 24-hour or 72-hour PID ticket covers trams, metro and the Petřín funicular; validate it once.",
      "Avoid exchange booths on the main squares; pay by card or use a bank ATM.",
      "Book Prague Castle and the Jewish Museum online to skip the summer queues.",
    ],
    hotels: [
      { tier: "budget",  name: "Attic guesthouse in Staré Město",  kind: "guesthouse", stars: 3, area: "Staré Město",        perNight: 50,  perks: ["3 min to Old Town Square", "Historic attic charm", "Breakfast included"], breakfastIncluded: true, breakfastDesc: "Continental breakfast with rye bread, ham and cheese", boardOption: null },
      { tier: "comfort", name: "Boutique hotel in Malá Strana",    kind: "hotel",      stars: 4, area: "Malá Strana",        perNight: 105, perks: ["Riverside location", "Castle views", "Cellar wine bar"], breakfastIncluded: false, breakfastDesc: null, boardOption: null },
      { tier: "luxury",  name: "The Augustine",                    kind: "hotel",      stars: 5, area: "Malá Strana, below the castle", perNight: 230, perks: ["13th-century monastery", "Full spa", "Monastery-brewed beer bar"], breakfastIncluded: false, breakfastDesc: null, boardOption: null },
    ],
    activities: [
      { id: "oldtown",    t: "Old Town Square & Astronomical Clock", d: "Watch the 600-year-old clock strike the hour.", cost: 0, when: "morning", includes: [], repeatable: false, ski: false },
      { id: "castle",     t: "Prague Castle complex", d: "The world's largest castle: cathedral, palace, Golden Lane.", cost: 18, when: "morning", includes: [], repeatable: false, ski: false },
      { id: "bridge",     t: "Charles Bridge at dawn", d: "Beat the crowds for a misty, statue-lined crossing.", cost: 0, when: "sunrise", includes: [], repeatable: false, ski: false },
      { id: "cruise",     t: "Vltava river cruise", d: "One hour on the water with castle panoramas.", cost: 18, when: "afternoon", includes: [], repeatable: false, ski: false },
      { id: "josefov",    t: "Jewish Quarter (Josefov)", d: "Synagogues and the haunting Old Jewish Cemetery.", cost: 22, when: "morning", includes: [], repeatable: false, ski: false },
      { id: "petrin",     t: "Petřín Hill & lookout tower", d: "Funicular up, mini-Eiffel views over the city.", cost: 10, when: "afternoon", includes: [], repeatable: false, ski: false },
      { id: "beerhall",   t: "Czech beer hall evening", d: "Tankové pilsner in a classic wood-panelled pub.", cost: 12, when: "evening", includes: [], repeatable: false, ski: false },
      { id: "vysehrad",   t: "Vyšehrad fortress walk", d: "Quiet ramparts, city views, and Dvořák's grave.", cost: 0, when: "afternoon", includes: [], repeatable: false, ski: false },
      { id: "letna",      t: "Letná Park sunset beer garden", d: "The locals' favourite view of the bridges.", cost: 6, when: "evening", includes: [], repeatable: false, ski: false },
      { id: "strahov",    t: "Strahov Monastery Library", d: "Baroque library halls with painted ceilings and globes.", cost: 8, when: "afternoon", includes: [], repeatable: false, ski: false },
    ],
    freeTime: [
      { t: "Café-hopping in Vinohrady", d: "Leafy streets, third-wave coffee and cake.", cost: 8, when: "any" },
      { t: "Kampa Island & the Lennon Wall", d: "A quiet riverside park and the graffiti wall.", cost: 0, when: "any" },
      { t: "Riverside evening on Náplavka", d: "Boats, food stalls and beer along the embankment.", cost: 6, when: "evening" },
    ],
    meals: {
      breakfast: [
        { name: "Café Savoy", dish: "Grand-café breakfast under a painted ceiling", price: 14 },
        { name: "Café Louvre", dish: "Breakfast in the café Kafka and Einstein knew", price: 11 },
        { name: "Bakery in Staré Město", dish: "Koláče pastries and cappuccino", price: 6 },
        { name: "Coffee house in Malá Strana", dish: "Ham and eggs with fresh rye bread", price: 9 },
        { name: "Eska, Karlín", dish: "Bakery breakfast with fermented-potato bread", price: 13 },
        { name: "Café Imperial", dish: "Breakfast in a hall of art-nouveau tiles", price: 15 },
        { name: "Sisters Bistro", dish: "Chlebíčky open sandwiches and coffee", price: 6 },
      ],
      lunch: [
        { name: "Lokál", dish: "Svíčková with dumplings and perfect pilsner", price: 12 },
        { name: "Havelská Market stalls", dish: "Prague ham and trdelník", price: 8 },
        { name: "Naše maso", dish: "Butcher-counter burger or meatloaf", price: 10 },
        { name: "Kantýna", dish: "Steak or schnitzel from the butcher canteen", price: 14 },
        { name: "Riverside bistro", dish: "Goulash with bread dumplings", price: 10 },
        { name: "Manifesto Market", dish: "Street-food stalls in shipping containers", price: 11 },
        { name: "Jídelna (canteen)", dish: "Daily soup and main from the lunch menu", price: 7 },
        { name: "Tavern on Castle Hill", dish: "Roast duck with red cabbage", price: 14, near: ["castle", "strahov"] },
      ],
      dinner: [
        { name: "U Fleků Brewery", dish: "Dark lager and roast pork knee since 1499", price: 18 },
        { name: "Mlýnec", dish: "Modern Czech tasting menu with bridge views", price: 35 },
        { name: "Wine bistro in Vinohrady", dish: "Moravian wines and duck confit", price: 22 },
        { name: "Candle-lit cellar restaurant", dish: "Beef goulash feast in a Gothic cellar", price: 16 },
        { name: "U Medvídků", dish: "House-brewed beer and Czech pub classics", price: 14 },
        { name: "Kuchyň", dish: "Czech home cooking at the castle gates", price: 25 },
        { name: "Pho in Holešovice", dish: "Beef pho at the Vietnamese market", price: 9 },
      ],
    },
  },
  {
    id: "rome", type: "city", city: "Rome", country: "Italy", emoji: "🏟️",
    tagline: "The Eternal City — ancient ruins, Renaissance art and pasta perfection.",
    bestTime: "April – June & September – October",
    transportPerDay: 8,
    rental: 0,
    tips: [
      "Book the Colosseum, Vatican Museums and Borghese Gallery online; Borghese entry is timed and sells out.",
      "Coffee at the bar is cheaper than at a table; pay at the till first, then order.",
      "Fill your bottle at the free 'nasoni' street fountains; the water is clean and cold.",
    ],
    hotels: [
      { tier: "budget",  name: "Guesthouse in Trastevere",        kind: "guesthouse", stars: 3, area: "Trastevere",     perNight: 75,  perks: ["Best food district", "Cobbled-lane charm", "Rooftop terrace"], breakfastIncluded: false, breakfastDesc: null, boardOption: null },
      { tier: "comfort", name: "Boutique hotel by the Pantheon",  kind: "hotel",      stars: 4, area: "Centro Storico", perNight: 150, perks: ["2 min to the Pantheon", "Elegant rooms", "Breakfast included"], breakfastIncluded: true, breakfastDesc: "Italian breakfast with fresh cornetti and cappuccino", boardOption: null },
      { tier: "luxury",  name: "Hotel Hassler Roma",              kind: "hotel",      stars: 5, area: "Top of the Spanish Steps", perNight: 450, perks: ["Rooftop restaurant", "Spa", "Concierge service"], breakfastIncluded: false, breakfastDesc: null, boardOption: null },
    ],
    activities: [
      { id: "colosseum", t: "Colosseum & Roman Forum", d: "Walk the arena floor and the heart of ancient Rome.", cost: 25, when: "morning", includes: [], repeatable: false, ski: false },
      { id: "vatican",   t: "Vatican Museums & Sistine Chapel", d: "Michelangelo's ceiling and 7 km of galleries.", cost: 30, when: "morning", includes: [], repeatable: false, ski: false },
      { id: "pantheon",  t: "Pantheon & Piazza Navona stroll", d: "The world's best-preserved Roman building, then espresso.", cost: 5, when: "afternoon", includes: [], repeatable: false, ski: false },
      { id: "trevi",     t: "Trevi Fountain & Spanish Steps", d: "Toss a coin, climb the steps, people-watch.", cost: 0, when: "afternoon", includes: [], repeatable: false, ski: false },
      { id: "trastevere", t: "Trastevere evening wander", d: "Ivy-covered lanes, aperitivo and street musicians.", cost: 0, when: "evening", includes: [], repeatable: false, ski: false },
      { id: "borghese",  t: "Borghese Gallery & Gardens", d: "Bernini sculptures in a villa of wonders (timed entry).", cost: 22, when: "morning", includes: [], repeatable: false, ski: false },
      { id: "testaccio", t: "Food tour in Testaccio", d: "Rome's original foodie quarter, market to trattoria; a full lunch's worth of tastings.", cost: 45, when: "morning", includes: ["lunch"], repeatable: false, ski: false },
      { id: "appia",     t: "Appian Way by bike", d: "Cycle the ancient road past catacombs and aqueducts.", cost: 20, when: "morning", includes: [], repeatable: false, ski: false },
      { id: "stpeters",  t: "St. Peter's Basilica & dome climb", d: "The greatest view in Rome from the cupola.", cost: 10, when: "afternoon", includes: [], repeatable: false, ski: false },
      { id: "gianicolo", t: "Sunset from the Gianicolo terrace", d: "The whole city of domes turning gold at dusk.", cost: 0, when: "evening", includes: [], repeatable: false, ski: false },
    ],
    freeTime: [
      { t: "Gelato and piazza time", d: "A cone from a proper gelateria and a bench in a quiet piazza.", cost: 5, when: "any" },
      { t: "Villa Borghese park stroll", d: "Shady lanes, the Pincio terrace and a rowing lake.", cost: 0, when: "afternoon" },
      { t: "Aperitivo hour", d: "Spritz and snacks in Monti or Campo de' Fiori.", cost: 12, when: "evening" },
    ],
    meals: {
      breakfast: [
        { name: "Sant'Eustachio Il Caffè", dish: "Gran caffè and cornetto standing at the bar", price: 5 },
        { name: "Roscioli Caffè", dish: "Maritozzo and cappuccino", price: 7 },
        { name: "Pasticceria Regoli", dish: "Maritozzo with whipped cream, the Roman classic", price: 6 },
        { name: "Bar on Campo de' Fiori", dish: "Cappuccino and cornetto at the market", price: 5 },
        { name: "Tazza d'Oro", dish: "Granita di caffè con panna by the Pantheon", price: 5 },
        { name: "Sciascia Caffè 1919, Prati", dish: "Chocolate-lined espresso and a cornetto", price: 6 },
        { name: "Pasticceria Valzani, Trastevere", dish: "Pastries from a 1925 pastry shop", price: 6 },
      ],
      lunch: [
        { name: "Pizzarium (Bonci)", dish: "Rome's famous pizza al taglio", price: 9 },
        { name: "Trapizzino", dish: "Pizza pocket with pollo alla cacciatora", price: 8 },
        { name: "Supplizio", dish: "Gourmet supplì (fried rice balls)", price: 7 },
        { name: "Forno Campo de' Fiori", dish: "Pizza bianca and pizza rossa by weight", price: 6 },
        { name: "Trattoria in the Jewish Ghetto", dish: "Carciofi alla giudia and cacio e pepe", price: 16 },
        { name: "Mercato Centrale Roma", dish: "Fresh pasta counter by Termini", price: 12 },
        { name: "Mercato di Testaccio stalls", dish: "Panino with slow-cooked beef", price: 10 },
      ],
      dinner: [
        { name: "Tonnarello, Trastevere", dish: "Carbonara and house wine on the terrace", price: 20 },
        { name: "Armando al Pantheon", dish: "Roman classics steps from the Pantheon", price: 40 },
        { name: "Da Enzo al 29", dish: "Cacio e pepe and amatriciana in a tiny Trastevere trattoria", price: 30 },
        { name: "Flavio al Velavevodetto", dish: "Testaccio trattoria built into an ancient pottery hill", price: 32 },
        { name: "Pizzeria Da Remo", dish: "Thin, crisp Roman pizza in Testaccio", price: 15 },
        { name: "Wine bar in Monti", dish: "Small plates and Lazio wines", price: 24 },
        { name: "Trattoria in Testaccio", dish: "Amatriciana and saltimbocca", price: 22 },
      ],
    },
  },

  /* ---------------- NATURE & ADVENTURE ---------------- */
  {
    id: "cappadocia", type: "nature", city: "Cappadocia", country: "Turkey", emoji: "🎈",
    tagline: "Fairy chimneys, cave hotels and a hundred balloons at sunrise.",
    bestTime: "April – June & September – November",
    transportPerDay: 8,
    rental: 0,
    tips: [
      "Book the balloon for your first full morning: wind cancels flights, and you will still have days left to rebook.",
      "Valley trails are poorly signposted; download an offline map before you set out.",
      "Days are warm but nights are cold, even in summer; bring a jacket for sunrise.",
    ],
    hotels: [
      { tier: "budget",  name: "Family-run cave pension in Göreme", kind: "pension", stars: 3, area: "Göreme",  perNight: 40,  perks: ["Real cave rooms", "Sunrise terrace", "Breakfast included"], breakfastIncluded: true, breakfastDesc: "Village breakfast on the terrace as the balloons rise", boardOption: null },
      { tier: "comfort", name: "Boutique cave hotel in Göreme",     kind: "hotel",   stars: 4, area: "Göreme",  perNight: 90,  perks: ["Balloon-view terrace", "Boutique cave suites", "Turkish breakfast included"], breakfastIncluded: true, breakfastDesc: "Full Turkish breakfast spread on the balloon-view terrace", boardOption: null },
      { tier: "luxury",  name: "Argos in Cappadocia",               kind: "hotel",   stars: 5, area: "Uçhisar", perNight: 250, perks: ["Restored cave mansions", "Cave spa", "Breakfast included"], breakfastIncluded: true, breakfastDesc: "Breakfast with Pigeon Valley views", boardOption: null },
    ],
    activities: [
      { id: "balloon",   t: "Hot-air balloon flight at sunrise", d: "The bucket-list classic above the fairy chimneys (standard basket, hotel pickup).", cost: 230, when: "sunrise", includes: [], repeatable: false, ski: false },
      { id: "goreme",    t: "Göreme Open-Air Museum", d: "Byzantine cave churches with thousand-year frescoes.", cost: 22, when: "morning", includes: [], repeatable: false, ski: false },
      { id: "rosered",   t: "Rose & Red Valley hike", d: "Pink cliffs, hidden churches, apricot orchards; finish at golden hour.", cost: 0, when: "afternoon", includes: [], repeatable: false, ski: false },
      { id: "derinkuyu", t: "Derinkuyu underground city", d: "Descend eight storeys into a vast rock-cut refuge.", cost: 12, when: "morning", includes: [], repeatable: false, ski: false },
      { id: "uchisar",   t: "Sunset at Uçhisar Castle", d: "The highest point in Cappadocia, glowing at dusk.", cost: 5, when: "evening", includes: [], repeatable: false, ski: false },
      { id: "atv",       t: "ATV valley safari", d: "Ride through Love Valley and Sword Valley at golden hour.", cost: 35, when: "afternoon", includes: [], repeatable: false, ski: false },
      { id: "pottery",   t: "Pottery workshop in Avanos", d: "Throw a pot in the red-clay town on the river.", cost: 20, when: "afternoon", includes: [], repeatable: false, ski: false },
      { id: "pigeon",    t: "Pigeon Valley walk", d: "Easy stroll between Göreme and Uçhisar past dovecotes.", cost: 0, when: "morning", includes: [], repeatable: false, ski: false },
      { id: "turkishnight", t: "Turkish night in a cave restaurant", d: "Folk dance, sema and an Anatolian dinner show.", cost: 40, when: "evening", includes: ["dinner"], repeatable: false, ski: false },
      { id: "ihlara",    t: "Ihlara Valley & Selime Monastery tour", d: "Canyon walk by the river and a cathedral carved into the rock; lunch included.", cost: 50, when: "fullday", includes: ["lunch"], repeatable: false, ski: false },
    ],
    freeTime: [
      { t: "Terrace afternoon with Turkish coffee", d: "Watch the valleys change colour from your hotel terrace.", cost: 0, when: "afternoon" },
      { t: "Hammam in Göreme", d: "Scrub and foam massage after the valley walks.", cost: 30, when: "any" },
      { t: "Wander Ortahisar village", d: "The quieter castle village with old stone mansions.", cost: 0, when: "any" },
    ],
    meals: {
      breakfast: [
        { name: "Organic café in Göreme", dish: "Gözleme and pekmez with clotted cream", price: 7 },
        { name: "Riverside café in Avanos", dish: "Menemen and fresh village bread", price: 7 },
        { name: "Village breakfast in Mustafapaşa", dish: "Breakfast spread in an old Greek house courtyard", price: 9 },
        { name: "Rooftop café in Göreme", dish: "Breakfast plate as the last balloons land", price: 10 },
        { name: "Bus-station tea house, Göreme", dish: "Simit and çay with the locals", price: 3 },
        { name: "Café on Ortahisar castle square", dish: "Sucuklu yumurta and tea", price: 8 },
        { name: "Bakery in Ürgüp", dish: "Warm poğaça and ayran", price: 4 },
      ],
      lunch: [
        { name: "Fırın Express, Göreme", dish: "Wood-oven pide straight from the fırın", price: 8 },
        { name: "Cave kitchen in Göreme", dish: "Home-cooked mantı dumplings", price: 10 },
        { name: "Old Greek House, Mustafapaşa", dish: "Historic mansion set lunch", price: 14 },
        { name: "Panorama café in Uçhisar", dish: "Köfte plate above Pigeon Valley", price: 11 },
        { name: "Döner stand in Göreme", dish: "Chicken dürüm and ayran", price: 5 },
        { name: "Lokanta in Ürgüp", dish: "Kuru fasulye and pilav", price: 9 },
        { name: "Gözleme stall at Paşabağ (Monks Valley)", dish: "Potato-and-cheese gözleme", price: 5 },
        { name: "Trailhead café in Çavuşin", dish: "Gözleme and fresh pomegranate juice", price: 7, near: ["rosered"] },
        { name: "Riverside lokanta in Avanos", dish: "Grilled trout from the Kızılırmak", price: 10, near: ["pottery"] },
        { name: "Lokanta in Derinkuyu", dish: "Lentil soup and etli ekmek", price: 8, near: ["derinkuyu"] },
      ],
      dinner: [
        { name: "Testi kebab restaurant", dish: "Pottery kebab cracked open at your table", price: 16 },
        { name: "Seten Anatolian Cuisine", dish: "Refined Cappadocian classics", price: 24 },
        { name: "Dibek", dish: "Slow-cooked tandır in a 475-year-old house", price: 15 },
        { name: "Cave wine restaurant", dish: "Local Kalecik Karası and meze", price: 20 },
        { name: "Pumpkin Göreme", dish: "Set menu served in a hollowed pumpkin bowl", price: 20 },
        { name: "Top Deck Cave Restaurant", dish: "Family-run cave dining, home-style mezes", price: 18 },
        { name: "Ziggy Cafe, Ürgüp", dish: "Meze tasting on a terrace above the town", price: 25 },
      ],
    },
  },
  {
    id: "interlaken", type: "nature", city: "Interlaken", country: "Switzerland", emoji: "🚠",
    tagline: "Between two lakes under the Eiger — the adventure capital of the Alps.",
    bestTime: "June – September",
    transportPerDay: 20,
    rental: 0,
    tips: [
      "Your hotel's Interlaken Guest Card gives free local buses and discounts on boats and lifts.",
      "A Swiss Half Fare Card halves mountain-rail fares; it pays off if you do Jungfraujoch plus one more summit.",
      "Check the Jungfraujoch webcam before you go: on a cloudy day you will see only white.",
    ],
    hotels: [
      { tier: "budget",  name: "Backpackers Villa Sonnenhof",       kind: "hostel – private double", stars: 2, area: "Town centre", perNight: 80,  perks: ["Jungfrau-view garden", "Free kitchen", "Great social vibe"], breakfastIncluded: false, breakfastDesc: null, boardOption: null },
      { tier: "comfort", name: "Hotel Interlaken",                  kind: "hotel", stars: 4, area: "Höheweg", perNight: 160, perks: ["Historic hotel since the 14th century", "Mountain-view rooms", "Breakfast included"], breakfastIncluded: true, breakfastDesc: "Swiss buffet with Emmental, zopf and müesli", boardOption: null },
      { tier: "luxury",  name: "Victoria-Jungfrau Grand Hotel & Spa", kind: "hotel", stars: 5, area: "Höheweg", perNight: 380, perks: ["Belle Époque grandeur", "Full spa", "Breakfast included"], breakfastIncluded: true, breakfastDesc: "Grand breakfast buffet facing the Jungfrau", boardOption: null },
    ],
    activities: [
      { id: "jungfraujoch", t: "Jungfraujoch — Top of Europe", d: "Rail to 3,454 m: glaciers, ice palace, snow all year. Full fare; about half price with a Swiss Half Fare Card.", cost: 250, when: "fullday", includes: [], repeatable: false, ski: false },
      { id: "paragliding", t: "Paragliding over Interlaken", d: "Tandem flight from Beatenberg over both lakes.", cost: 180, when: "morning", includes: [], repeatable: false, ski: false },
      { id: "brienz",      t: "Lake Brienz cruise", d: "Turquoise water, Giessbach Falls and alpine villages.", cost: 45, when: "afternoon", includes: [], repeatable: false, ski: false },
      { id: "lauterbrunnen", t: "Lauterbrunnen valley of 72 waterfalls", d: "Staubbach Falls and the valley that inspired Rivendell.", cost: 12, when: "morning", includes: [], repeatable: false, ski: false },
      { id: "harder",      t: "Harder Kulm funicular at sunset", d: "Interlaken's own summit viewpoint over both lakes.", cost: 42, when: "evening", includes: [], repeatable: false, ski: false },
      { id: "canyoning",   t: "Canyoning in the Saxeten gorge", d: "Jump, slide and abseil through alpine water.", cost: 150, when: "morning", includes: [], repeatable: false, ski: false },
      { id: "first",       t: "Grindelwald First cliff walk", d: "Gondola up, suspended cliff walk and a hike to Bachalpsee; zip line and mountain karts cost extra.", cost: 130, when: "morning", includes: [], repeatable: false, ski: false },
      { id: "thun",        t: "Swim at the Lake Thun lido", d: "Alpine swimming with castle views.", cost: 8, when: "afternoon", includes: [], repeatable: true, ski: false },
      { id: "beatus",      t: "St. Beatus caves", d: "Waterfall caves in the cliffs above Lake Thun.", cost: 20, when: "afternoon", includes: [], repeatable: false, ski: false },
    ],
    freeTime: [
      { t: "Höhematte picnic", d: "Lie on the big meadow and watch the paragliders land.", cost: 0, when: "afternoon" },
      { t: "Walk along the Aare to Unterseen", d: "Turquoise river and a pretty old town.", cost: 0, when: "any" },
      { t: "Lakeside café afternoon", d: "Coffee and cake by Lake Thun or Lake Brienz.", cost: 12, when: "afternoon" },
    ],
    meals: {
      breakfast: [
        { name: "Café on Höheweg", dish: "Butter gipfeli and milchkaffee", price: 10 },
        { name: "Bakery by the Marktplatz", dish: "Fresh zopf bread with alpine butter and jam", price: 9 },
        { name: "Lakeside kiosk", dish: "Coffee and nussgipfel by the water", price: 8 },
        { name: "Coop bakery counter", dish: "Croissant, yogurt and takeaway coffee", price: 7 },
        { name: "Station café at Interlaken Ost", dish: "Birchermüesli and coffee before the train", price: 9 },
        { name: "Tea room facing the Höhematte", dish: "Swiss breakfast plate", price: 14 },
        { name: "Bakery-café in Lauterbrunnen", dish: "Cheese croissant and hot chocolate", price: 10 },
      ],
      lunch: [
        { name: "Mountain restaurant on the trail", dish: "Älplermagronen (alpine mac & cheese)", price: 18 },
        { name: "Picnic from a Lauterbrunnen shop", dish: "Sandwich, apple and Rivella", price: 12 },
        { name: "Bratwurst grill in town", dish: "Bratwurst with bürli", price: 11 },
        { name: "Coop picnic by the lake", dish: "Salad box, bread and cheese", price: 10 },
        { name: "Döner & falafel takeaway", dish: "Falafel wrap and fries", price: 13 },
        { name: "Hüsi Bierhaus", dish: "Burger and a local craft beer", price: 25 },
        { name: "Lakeside restaurant in Iseltwald", dish: "Lake perch fillets with fries", price: 30 },
        { name: "Berggasthaus First", dish: "Rösti on the terrace facing the Eiger", price: 30, near: ["first"] },
        { name: "Self-service restaurant at Jungfraujoch", dish: "Soup, sausage or pasta at 3,454 m", price: 30, near: ["jungfraujoch"] },
      ],
      dinner: [
        { name: "Laterne", dish: "Cheese fondue in a cosy local restaurant", price: 35 },
        { name: "Grill restaurant on Höheweg", dish: "Swiss beef and lake fish", price: 40 },
        { name: "Italian garden terrace", dish: "Pizza and pasta under the Jungfrau", price: 24 },
        { name: "Lakeside restaurant in Bönigen", dish: "Whole lake trout at sunset", price: 30 },
        { name: "Swiss stübli in Unterseen", dish: "Rösti with sausage and onion sauce", price: 32 },
        { name: "Thai kitchen in town", dish: "Green curry and jasmine rice", price: 26 },
        { name: "Coop ready-meal picnic by the Aare", dish: "Hot meal from the deli counter at sunset", price: 12 },
        { name: "Harder Kulm Panorama Restaurant", dish: "Swiss dinner above both lakes", price: 45, near: ["harder"] },
      ],
    },
  },
  {
    id: "queenstown", type: "nature", city: "Queenstown", country: "New Zealand", emoji: "⛰️",
    tagline: "Lake, peaks and pure adrenaline — the world's adventure playground.",
    bestTime: "December – March (summer) & June – September (ski)",
    transportPerDay: 12,
    rental: 0,
    tips: [
      "Orbus with a Bee Card costs NZ$2 a ride and reaches Arrowtown, Frankton and the airport.",
      "Milford Sound is 4 hours each way by road: take the coach, or fly in and cruise if the budget allows.",
      "NZ sun is strong even on cool days; wear sunscreen on the lake and the peaks.",
    ],
    hotels: [
      { tier: "budget",  name: "Lakefront backpacker lodge",  kind: "hostel – private double", stars: 2, area: "Town centre", perNight: 55,  perks: ["Lake views from the deck", "Free hot tubs", "Social kitchen"], breakfastIncluded: false, breakfastDesc: null, boardOption: null },
      { tier: "comfort", name: "Hillside hotel in Fernhill",  kind: "hotel", stars: 4, area: "Fernhill",      perNight: 130, perks: ["Panorama rooms", "Free shuttle to town", "Breakfast included"], breakfastIncluded: true, breakfastDesc: "Cooked breakfast with lake and Remarkables views", boardOption: null },
      { tier: "luxury",  name: "Eichardt's Private Hotel",    kind: "hotel", stars: 5, area: "Marine Parade",  perNight: 450, perks: ["Absolute lakefront", "Fireside lounge bar", "Breakfast included"], breakfastIncluded: true, breakfastDesc: "À-la-carte breakfast by the lake", boardOption: null },
    ],
    activities: [
      { id: "skyline",   t: "Skyline Gondola & Luge", d: "Ride above town, then race the downhill luge track.", cost: 55, when: "afternoon", includes: [], repeatable: false, ski: false },
      { id: "bungy",     t: "Kawarau Bridge bungy", d: "The world's first commercial bungy jump: 43 m.", cost: 170, when: "morning", includes: [], repeatable: false, ski: false },
      { id: "milford",   t: "Milford Sound day trip", d: "Coach through Fiordland and a cruise beneath 1,000 m waterfalls.", cost: 150, when: "fullday", includes: [], repeatable: false, ski: false },
      { id: "shotover",  t: "Shotover Jet boat", d: "360° spins through a narrow river canyon.", cost: 110, when: "afternoon", includes: [], repeatable: false, ski: false },
      { id: "shoreline", t: "Lake Wakatipu shoreline walk", d: "Easy lakeside trail with Remarkables views.", cost: 0, when: "morning", includes: [], repeatable: false, ski: false },
      { id: "glenorchy", t: "Glenorchy & Paradise drive", d: "The road at the end of the world, through LOTR country.", cost: 25, when: "morning", includes: [], repeatable: false, ski: false },
      { id: "gibbston",  t: "Wine tasting in Gibbston Valley", d: "Central Otago pinot noir in a cave cellar.", cost: 45, when: "afternoon", includes: [], repeatable: false, ski: false },
      { id: "benlomond", t: "Ben Lomond saddle hike", d: "Half-day climb via the Tiki Trail for a full alpine panorama.", cost: 0, when: "morning", includes: [], repeatable: false, ski: false },
      { id: "onsen",     t: "Onsen hot pools", d: "Private cliff-top tubs overlooking the Shotover river.", cost: 60, when: "evening", includes: [], repeatable: false, ski: false },
      { id: "arrowtown", t: "Arrowtown gold-rush village", d: "Miners' cottages, autumn trees and a riverside walk.", cost: 0, when: "afternoon", includes: [], repeatable: false, ski: false },
    ],
    freeTime: [
      { t: "Lakefront afternoon", d: "Sit on the beach at the town bay and watch the TSS Earnslaw steam past.", cost: 0, when: "afternoon" },
      { t: "Queenstown Gardens frisbee golf", d: "Free disc-golf course on the peninsula.", cost: 0, when: "any" },
      { t: "Café crawl in town", d: "Flat whites and a pastry in the lanes off the Mall.", cost: 10, when: "any" },
    ],
    meals: {
      breakfast: [
        { name: "Bespoke Kitchen", dish: "Salmon eggs bene and flat white", price: 15 },
        { name: "Fergbaker", dish: "Famous pies and pastries, open early", price: 8 },
        { name: "Vudu Café", dish: "Big breakfast with lake views", price: 16 },
        { name: "Lakefront coffee cart", dish: "Long black and banana bread", price: 7 },
        { name: "Joe's Garage", dish: "Smashed avocado and a flat white", price: 16 },
        { name: "The Boatshed, Frankton", dish: "Brunch on the water's edge", price: 18 },
        { name: "Patagonia Chocolates", dish: "Hot chocolate and a croissant by the lake", price: 9 },
      ],
      lunch: [
        { name: "Fergburger", dish: "The world-famous Big Al burger", price: 13 },
        { name: "Taco Medic", dish: "Street tacos near the waterfront", price: 12 },
        { name: "Devil Burger", dish: "Gourmet burger or wrap", price: 14 },
        { name: "Erik's Fish & Chips", dish: "Blue cod and chips from the food truck", price: 14 },
        { name: "Sushi takeaway in town", dish: "Salmon sushi box for the lakefront", price: 12 },
        { name: "Supermarket picnic", dish: "Sandwich, fruit and a lemon & paeroa", price: 10 },
        { name: "Lakeside pub", dish: "Fish burger and a pint", price: 20 },
        { name: "Gibbston Valley Winery restaurant", dish: "Vineyard platter for sharing", price: 25, near: ["gibbston"] },
        { name: "Milford Sound cruise buffet", dish: "Buffet lunch on the fiord cruise", price: 25, near: ["milford"] },
        { name: "Arrowtown Bakery", dish: "Award-winning pies", price: 10, near: ["arrowtown"] },
      ],
      dinner: [
        { name: "Rata", dish: "Fine New Zealand lamb and local produce", price: 60 },
        { name: "Flame Bar & Grill", dish: "Famous ribs over the lake", price: 32 },
        { name: "Botswana Butchery", dish: "Prime steak by the fireplace", price: 65 },
        { name: "Fishbone", dish: "Fresh NZ seafood, the town's fish specialist", price: 40 },
        { name: "Blue Kanu", dish: "Pacific-Asian sharing plates", price: 45 },
        { name: "Fish & chips on the lakefront", dish: "Takeaway fish & chips on the pier at sunset", price: 18 },
        { name: "Noodle bar in town", dish: "Ramen or pho for a cheap night", price: 16 },
      ],
    },
  },
];
