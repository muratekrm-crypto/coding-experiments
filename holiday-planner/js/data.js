/* ============================================================
   BlueHorizon Holiday Planner — curated destination database
   All prices are estimates in USD, per person.
   Hotel prices are per-person share of a double room per night.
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
    hotels: [
      { tier: "budget",  name: "Kaleiçi Marina Pension",     stars: 3, area: "Kaleiçi Old Town", perNight: 40,  perks: ["Rooftop terrace", "5 min to old harbour", "Breakfast included"] },
      { tier: "comfort", name: "Konyaaltı Blue Hotel",       stars: 4, area: "Konyaaltı Beach",  perNight: 85,  perks: ["Sea-view rooms", "Outdoor pool", "Beachfront location"] },
      { tier: "luxury",  name: "Lara Palm Resort & Spa",     stars: 5, area: "Lara Beach",       perNight: 190, perks: ["Private beach", "Full spa & hammam", "All-inclusive option"] },
    ],
    activities: [
      { t: "Stroll Kaleiçi Old Town & Hadrian's Gate", d: "Ottoman houses, boutique bazaars and the picture-perfect old harbour.", cost: 0 },
      { t: "Beach day at Konyaaltı", d: "Pebble beach with mountain backdrop; sunbeds and beach cafés.", cost: 6 },
      { t: "Düden Waterfalls", d: "See the river plunge straight off a cliff into the Mediterranean.", cost: 5 },
      { t: "Boat trip along the cliffs", d: "Half-day cruise with swimming stops in hidden coves.", cost: 25 },
      { t: "Ancient city of Perge", d: "Wander a remarkably preserved Greco-Roman city.", cost: 14 },
      { t: "Aspendos Roman Theatre", d: "One of the best-preserved ancient theatres in the world.", cost: 14 },
      { t: "Tünektepe cable car at sunset", d: "Panoramic ride above the bay of Antalya.", cost: 10 },
      { t: "Rafting in Köprülü Canyon", d: "Full-day white-water fun through a national park.", cost: 35 },
      { t: "Antalya Museum", d: "World-class archaeology collection from the Turquoise Coast.", cost: 10 },
      { t: "Sunset at Karaalioğlu Park", d: "Cliff-top park with famous Mediterranean views.", cost: 0 },
    ],
    meals: {
      breakfast: [
        { name: "Çakırlar Village Breakfast Garden", dish: "Traditional serpme breakfast with village bread", price: 9 },
        { name: "Marina Simit & Tea House", dish: "Fresh simit, white cheese and Turkish tea", price: 6 },
        { name: "Kaleiçi Courtyard Café", dish: "Menemen with olives and honey-clotted cream", price: 8 },
        { name: "Hotel breakfast terrace", dish: "Open-buffet breakfast with sea view", price: 0 },
      ],
      lunch: [
        { name: "Old Harbour Fish Stand", dish: "Grilled fish sandwich by the water", price: 8 },
        { name: "Dönerciler Bazaar", dish: "Classic Antalya döner with ayran", price: 7 },
        { name: "Konyaaltı Beach Café", dish: "Gözleme and fresh orange juice", price: 9 },
        { name: "Perge Roadside Lokanta", dish: "Home-style Turkish stews and pilaf", price: 10 },
      ],
      dinner: [
        { name: "7 Mehmet", dish: "Antalya's most famous meze and grill house", price: 28 },
        { name: "Kaleiçi Meyhane", dish: "Meze table with grilled sea bass", price: 24 },
        { name: "Lara Kebap Garden", dish: "Adana kebab feast under the palms", price: 18 },
        { name: "Cliffside Seafood Terrace", dish: "Catch of the day with Mediterranean sunset", price: 30 },
      ],
    },
  },
  {
    id: "santorini", type: "summer", city: "Santorini", country: "Greece", emoji: "🌅",
    tagline: "White-washed villages, caldera sunsets and Aegean island life.",
    bestTime: "May – September",
    hotels: [
      { tier: "budget",  name: "Perissa Beach Rooms",        stars: 3, area: "Perissa, black-sand beach", perNight: 70,  perks: ["2 min to the beach", "Pool & bar", "Great value"] },
      { tier: "comfort", name: "Fira Caldera View Suites",   stars: 4, area: "Fira town",                 perNight: 150, perks: ["Caldera-view terrace", "Central location", "Breakfast included"] },
      { tier: "luxury",  name: "Oia Cave Villas",            stars: 5, area: "Oia",                       perNight: 380, perks: ["Private plunge pool", "Iconic sunset view", "Concierge service"] },
    ],
    activities: [
      { t: "Explore Oia village", d: "Blue domes, marble lanes and the world's most famous sunset spot.", cost: 0 },
      { t: "Caldera catamaran cruise", d: "Sail past volcanic cliffs with swim stops and BBQ on board.", cost: 90 },
      { t: "Black-sand beach day at Perissa", d: "Sunbeds, beach bars and warm Aegean water.", cost: 10 },
      { t: "Akrotiri archaeological site", d: "A Bronze-Age city preserved in volcanic ash — the 'Greek Pompeii'.", cost: 15 },
      { t: "Fira to Oia caldera hike", d: "The classic 10 km cliff-top walk with endless views.", cost: 0 },
      { t: "Santo Wines tasting", d: "Volcanic-soil Assyrtiko wines on a caldera-edge terrace.", cost: 25 },
      { t: "Red Beach & Ancient Thera", d: "Dramatic red cliffs and a mountaintop ancient city.", cost: 8 },
      { t: "Amoudi Bay swim", d: "Cliff-jumping and crystal water below Oia.", cost: 0 },
    ],
    meals: {
      breakfast: [
        { name: "Fira Bakery", dish: "Spanakopita and Greek coffee", price: 7 },
        { name: "Caldera Terrace Café", dish: "Greek yogurt with thyme honey and figs", price: 11 },
        { name: "Oia Morning Spot", dish: "Omelette with local tomatoes and feta", price: 12 },
        { name: "Hotel breakfast", dish: "Continental breakfast with a view", price: 0 },
      ],
      lunch: [
        { name: "Lucky's Souvlaki", dish: "Gyros pita — the island's favourite cheap eat", price: 8 },
        { name: "Perissa Beach Taverna", dish: "Greek salad and grilled calamari", price: 16 },
        { name: "Oia Gyro Corner", dish: "Chicken souvlaki plate", price: 12 },
        { name: "Fish Taverna at Amoudi Bay", dish: "Fried anchovies by the water", price: 18 },
      ],
      dinner: [
        { name: "Metaxi Mas", d: "", dish: "Legendary Cretan-Santorinian taverna feast", price: 30 },
        { name: "Sunset Taverna, Amoudi Bay", dish: "Grilled octopus as the sun drops", price: 35 },
        { name: "Fira Rooftop Grill", dish: "Lamb chops with caldera night views", price: 28 },
        { name: "Pyrgos Village Restaurant", dish: "Slow-cooked moussaka in a hilltop village", price: 24 },
      ],
    },
  },
  {
    id: "bali", type: "summer", city: "Bali", country: "Indonesia", emoji: "🌴",
    tagline: "Jungle temples, rice terraces, surf beaches and warm island culture.",
    bestTime: "April – October",
    hotels: [
      { tier: "budget",  name: "Ubud Garden Guesthouse",     stars: 3, area: "Ubud",     perNight: 30,  perks: ["Rice-field views", "Pool in the garden", "Breakfast included"] },
      { tier: "comfort", name: "Seminyak Boutique Resort",   stars: 4, area: "Seminyak", perNight: 80,  perks: ["Walk to the beach", "Two pools", "Daily yoga"] },
      { tier: "luxury",  name: "Ubud Jungle Pool Villas",    stars: 5, area: "Ubud",     perNight: 220, perks: ["Private pool villa", "Jungle-edge spa", "Floating breakfast"] },
    ],
    activities: [
      { t: "Tegalalang Rice Terraces", d: "Iconic emerald terraces just north of Ubud.", cost: 3 },
      { t: "Uluwatu Temple & Kecak dance", d: "Cliff-top temple with a fire-dance at sunset.", cost: 12 },
      { t: "Surf lesson at Kuta Beach", d: "Gentle waves, perfect for first-timers.", cost: 25 },
      { t: "Sacred Monkey Forest", d: "Temple forest sanctuary in the heart of Ubud.", cost: 8 },
      { t: "Mount Batur sunrise trek", d: "Pre-dawn volcano hike with breakfast at the summit.", cost: 40 },
      { t: "Tirta Empul water temple", d: "Join locals at the holy spring purification pools.", cost: 5 },
      { t: "Beach club afternoon in Seminyak", d: "Daybeds, infinity pool and DJ sunsets.", cost: 20 },
      { t: "Balinese cooking class", d: "Market tour and traditional feast you cook yourself.", cost: 30 },
      { t: "Nusa Penida day trip", d: "Kelingking cliff, Angel's Billabong and snorkelling.", cost: 55 },
      { t: "Campuhan Ridge walk", d: "Easy, beautiful ridge stroll above Ubud.", cost: 0 },
    ],
    meals: {
      breakfast: [
        { name: "Warung Sunrise", dish: "Banana pancakes and Bali coffee", price: 4 },
        { name: "Ubud Smoothie Garden", dish: "Dragon-fruit smoothie bowl", price: 6 },
        { name: "Seminyak Beach Café", dish: "Avocado toast and fresh coconut", price: 7 },
        { name: "Hotel breakfast", dish: "Nasi goreng or continental, your choice", price: 0 },
      ],
      lunch: [
        { name: "Warung Ibu Oka", dish: "Famous babi guling (or nasi campur)", price: 5 },
        { name: "Rice-field Warung", dish: "Mie goreng overlooking the terraces", price: 5 },
        { name: "Beachfront Grill, Jimbaran", dish: "Grilled corn and satay sticks", price: 8 },
        { name: "Ubud Organic Café", dish: "Gado-gado with peanut sauce", price: 7 },
      ],
      dinner: [
        { name: "Jimbaran Bay Seafood", dish: "BBQ seafood with your feet in the sand", price: 18 },
        { name: "Ubud Night Market", dish: "Satay, bakso soup and martabak", price: 6 },
        { name: "Seminyak Rooftop", dish: "Modern Indonesian tasting plates", price: 22 },
        { name: "Bebek Bengil", dish: "The original crispy duck in the rice fields", price: 15 },
      ],
    },
  },

  /* ---------------- WINTER & SNOW ---------------- */
  {
    id: "bansko", type: "winter", city: "Bansko", country: "Bulgaria", emoji: "⛷️",
    tagline: "Europe's best-value ski town — long runs, cobbled streets, roaring taverns.",
    bestTime: "December – March",
    hotels: [
      { tier: "budget",  name: "Old Town Ski Lodge",        stars: 3, area: "Bansko Old Town",   perNight: 35,  perks: ["Ski storage", "5 min to gondola shuttle", "Breakfast included"] },
      { tier: "comfort", name: "Gondola View Hotel & Spa",  stars: 4, area: "Gondola station",   perNight: 65,  perks: ["Ski-in access", "Indoor pool & sauna", "Half-board option"] },
      { tier: "luxury",  name: "Pirin Grand Residence",     stars: 5, area: "Pirin foothills",   perNight: 120, perks: ["Full spa centre", "Mountain-view suites", "Ski valet"] },
    ],
    activities: [
      { t: "Ski day on Todorka runs", d: "75 km of pistes under Pirin's peaks (lift pass included).", cost: 45 },
      { t: "Ski or snowboard lesson", d: "Two-hour group lesson with an English-speaking instructor.", cost: 30 },
      { t: "Snowshoe walk in Pirin National Park", d: "Guided silence through UNESCO-listed forest.", cost: 25 },
      { t: "Old Town evening stroll", d: "Stone houses, wool stalls and rakia tastings.", cost: 0 },
      { t: "Full ski day + mountain lunch hut", d: "Top-to-bottom laps and a hut stop at 2,000 m.", cost: 55 },
      { t: "Thermal pools at Banya village", d: "Outdoor hot mineral pools 5 km away.", cost: 15 },
      { t: "Night sledding & mulled wine", d: "Floodlit sled run followed by greyano vino.", cost: 12 },
      { t: "Dobarsko frescoes day trip", d: "Tiny village church with famous 17th-century frescoes.", cost: 10 },
    ],
    meals: {
      breakfast: [
        { name: "Mehana Morning Room", dish: "Banitsa with yogurt drink (ayran)", price: 4 },
        { name: "Gondola Bakery", dish: "Warm mekitsi with jam and coffee", price: 5 },
        { name: "Hotel breakfast", dish: "Hot buffet before the lifts open", price: 0 },
        { name: "Old Town Coffee House", dish: "Omelette and mountain herb tea", price: 6 },
      ],
      lunch: [
        { name: "Mountain Hut 2000", dish: "Bean soup and grilled kebapche on the piste", price: 9 },
        { name: "Ski Base Grill", dish: "Shopska salad and pork skewers", price: 10 },
        { name: "Old Town Lokanta", dish: "Kavarma clay-pot stew", price: 8 },
        { name: "Après Terrace", dish: "Flatbread with white cheese, mulled wine", price: 9 },
      ],
      dinner: [
        { name: "Mehana Bansko", dish: "Traditional tavern night with live folk music", price: 15 },
        { name: "Chevermeto House", dish: "Slow-roasted lamb, the local speciality", price: 18 },
        { name: "Pirin Grill Room", dish: "Mixed grill with Bulgarian red wine", price: 16 },
        { name: "Old Stone Tavern", dish: "Sach hotplate for two, shared feast", price: 14 },
      ],
    },
  },
  {
    id: "innsbruck", type: "winter", city: "Innsbruck", country: "Austria", emoji: "🎿",
    tagline: "Imperial old town ringed by ski resorts — city lights and alpine white.",
    bestTime: "December – March",
    hotels: [
      { tier: "budget",  name: "Alpenrose Guesthouse",      stars: 3, area: "Wilten district",  perNight: 65,  perks: ["Tram to old town", "Ski-bus stop outside", "Hearty breakfast"] },
      { tier: "comfort", name: "Goldenes Dach Hotel",       stars: 4, area: "Altstadt (Old Town)", perNight: 120, perks: ["Historic building", "Rooftop sauna", "Nordkette views"] },
      { tier: "luxury",  name: "Bergisel Panorama Resort",  stars: 5, area: "Bergisel hillside", perNight: 260, perks: ["Alpine spa", "Michelin-starred dining", "Ski shuttle service"] },
    ],
    activities: [
      { t: "Nordkette cable car", d: "From the old town to 2,300 m in 20 minutes — vast winter views.", cost: 45 },
      { t: "Ski day at Axamer Lizum", d: "Olympic slopes 30 minutes from the city (day pass).", cost: 60 },
      { t: "Golden Roof & Old Town walk", d: "Habsburg landmarks and pastel medieval lanes.", cost: 0 },
      { t: "Bergisel Ski Jump tower", d: "Stand atop the Olympic jump with a coffee at the summit café.", cost: 12 },
      { t: "Swarovski Crystal Worlds", d: "Surreal art-and-crystal wonderland in Wattens.", cost: 22 },
      { t: "Winter walk to Ambras Castle", d: "Renaissance castle above the snowy city.", cost: 12 },
      { t: "Sledding evening at Muttereralm", d: "Floodlit natural toboggan run with hut stop.", cost: 20 },
      { t: "Imperial Palace & Court Church", d: "Empress Maria Theresa's alpine residence.", cost: 15 },
    ],
    meals: {
      breakfast: [
        { name: "Café Central Innsbruck", dish: "Viennese breakfast with soft-boiled egg", price: 12 },
        { name: "Markthalle stalls", dish: "Fresh pretzel, alpine cheese and coffee", price: 8 },
        { name: "Hotel breakfast", dish: "Alpine buffet with mountain views", price: 0 },
        { name: "Altstadt Bakery", dish: "Apfelstrudel and melange", price: 9 },
      ],
      lunch: [
        { name: "Mountain hut on the piste", dish: "Kaiserschmarrn or goulash soup", price: 14 },
        { name: "Old Town Wirtshaus", dish: "Tiroler Gröstl pan-fry", price: 13 },
        { name: "Nordkette Summit Café", dish: "Sausage plate at 2,300 m", price: 15 },
        { name: "Student Quarter Bistro", dish: "Schnitzel roll and radler", price: 11 },
      ],
      dinner: [
        { name: "Stiftskeller", dish: "Wiener schnitzel under vaulted ceilings", price: 24 },
        { name: "Tyrolean Stube", dish: "Cheese spätzle and speck platter", price: 20 },
        { name: "Alpine Fondue House", dish: "Fondue evening for sharing", price: 26 },
        { name: "Riverside Gasthof", dish: "Roast pork with a view of the Inn river", price: 22 },
      ],
    },
  },
  {
    id: "zermatt", type: "winter", city: "Zermatt", country: "Switzerland", emoji: "🏔️",
    tagline: "Car-free village at the foot of the Matterhorn — skiing at its most iconic.",
    bestTime: "December – April",
    hotels: [
      { tier: "budget",  name: "Matterhorn Hostel Lodge",   stars: 3, area: "Village edge",     perNight: 110, perks: ["Matterhorn view terrace", "Ski storage", "Communal fireplace"] },
      { tier: "comfort", name: "Chalet Alpenblick",         stars: 4, area: "Village centre",   perNight: 210, perks: ["Balcony rooms", "Spa & steam bath", "5 min to lifts"] },
      { tier: "luxury",  name: "Grand Cervin Palace",       stars: 5, area: "Bahnhofstrasse",   perNight: 450, perks: ["Legendary alpine palace", "Michelin dining", "Ski butler"] },
    ],
    activities: [
      { t: "Gornergrat railway", d: "Cog train to 3,089 m facing the Matterhorn head-on.", cost: 65 },
      { t: "Ski day on the Matterhorn paradise", d: "Europe's highest ski area, 360 km of runs (day pass).", cost: 90 },
      { t: "Matterhorn Glacier Paradise cable car", d: "The highest cable car station in Europe (3,883 m).", cost: 80 },
      { t: "Zermatt village & old quarter walk", d: "Sun-blackened wooden barns and boutique streets.", cost: 0 },
      { t: "Gorner Gorge ice walk", d: "Frozen turquoise gorge on wooden walkways.", cost: 10 },
      { t: "Sledding at Rotenboden", d: "Classic toboggan descent with Matterhorn views.", cost: 25 },
      { t: "Matterhorn Museum", d: "The dramatic story of the first ascent, underground.", cost: 12 },
      { t: "Après-ski at Hennu Stall", d: "The legendary slope-side party bar.", cost: 15 },
    ],
    meals: {
      breakfast: [
        { name: "Bahnhofstrasse Bakery", dish: "Gipfeli (croissant) and hot chocolate", price: 10 },
        { name: "Alpine Coffee Roasters", dish: "Birchermüesli and flat white", price: 14 },
        { name: "Hotel breakfast", dish: "Swiss buffet with mountain cheese", price: 0 },
        { name: "Village Tea Room", dish: "Rösti with fried egg", price: 16 },
      ],
      lunch: [
        { name: "Chez Vrony (on-piste)", dish: "Famous alpine lunch with Matterhorn terrace", price: 38 },
        { name: "Mountain hut Findlerhof", dish: "Homemade pasta at 2,100 m", price: 30 },
        { name: "Village Bratwurst Stand", dish: "Bratwurst and bürli roll", price: 12 },
        { name: "Gornergrat Summit Restaurant", dish: "Soup and sandwich at 3,089 m", price: 22 },
      ],
      dinner: [
        { name: "Whymper-Stube", dish: "The classic cheese fondue in town", price: 38 },
        { name: "Grill Room Cervin", dish: "Alpine beef and gratin", price: 55 },
        { name: "Raclette Cellar", dish: "All-you-can-eat raclette evening", price: 40 },
        { name: "Old Zermatt Stübli", dish: "Dried meat platter and pinot noir", price: 45 },
      ],
    },
  },

  /* ---------------- CITY & CULTURE ---------------- */
  {
    id: "istanbul", type: "city", city: "Istanbul", country: "Turkey", emoji: "🕌",
    tagline: "Two continents, 2,500 years of empire, and the world's best street food.",
    bestTime: "April – June & September – November",
    hotels: [
      { tier: "budget",  name: "Sultanahmet Terrace Hotel", stars: 3, area: "Sultanahmet",  perNight: 45,  perks: ["Blue Mosque views", "Walk to everything", "Rooftop breakfast"] },
      { tier: "comfort", name: "Galata Stone House",        stars: 4, area: "Galata / Karaköy", perNight: 95,  perks: ["Historic building", "Bosphorus glimpses", "Great café street"] },
      { tier: "luxury",  name: "Bosphorus Palace Hotel",    stars: 5, area: "Beşiktaş waterfront", perNight: 240, perks: ["Waterfront terrace", "Hammam & spa", "Ottoman mansion wing"] },
    ],
    activities: [
      { t: "Hagia Sophia & Blue Mosque", d: "The two icons of the old city, face to face.", cost: 28 },
      { t: "Topkapı Palace & Harem", d: "Home of the Ottoman sultans for 400 years.", cost: 40 },
      { t: "Grand Bazaar & Spice Bazaar", d: "4,000 shops, tea sellers and haggling practice.", cost: 0 },
      { t: "Bosphorus ferry cruise", d: "Cross between Europe and Asia past palaces and fortresses.", cost: 5 },
      { t: "Basilica Cistern", d: "Underground column forest lit in amber.", cost: 25 },
      { t: "Galata Tower & Istiklal Street", d: "Panoramic tower and the city's liveliest avenue.", cost: 25 },
      { t: "Kadıköy food walk (Asian side)", d: "Markets, meyhanes and the best fish sandwiches.", cost: 0 },
      { t: "Traditional hammam experience", d: "A proper scrub in a 16th-century bathhouse.", cost: 50 },
      { t: "Süleymaniye Mosque & Golden Horn viewpoint", d: "Sinan's masterpiece above the water.", cost: 0 },
      { t: "Whirling dervish ceremony", d: "An evening of Sufi music and meditation.", cost: 20 },
    ],
    meals: {
      breakfast: [
        { name: "Van Kahvaltı Evi", dish: "Full spread Van-style breakfast", price: 10 },
        { name: "Karaköy Simitçi", dish: "Simit, kaymak and honey with çay", price: 5 },
        { name: "Sultanahmet Rooftop", dish: "Menemen overlooking the Blue Mosque", price: 8 },
        { name: "Hotel breakfast", dish: "Turkish open buffet", price: 0 },
      ],
      lunch: [
        { name: "Eminönü Balık Ekmek Boats", dish: "The famous grilled-fish sandwich", price: 5 },
        { name: "Grand Bazaar Lokanta", dish: "Tray-service Ottoman home cooking", price: 8 },
        { name: "Karaköy Güllüoğlu", dish: "Su böreği followed by pistachio baklava", price: 9 },
        { name: "Kadıköy Çiya Sofrası", dish: "Anatolian regional dishes, ever-changing", price: 12 },
      ],
      dinner: [
        { name: "Meyhane Night in Nevizade", dish: "Meze, raki and grilled fish among the crowds", price: 25 },
        { name: "Sultanahmet Köftecisi", dish: "The legendary grilled meatballs since 1920", price: 10 },
        { name: "Bosphorus-view Terrace", dish: "Ottoman lamb tandır at sunset", price: 30 },
        { name: "Asmalımescit Bistro", dish: "Modern Istanbul cuisine in the old tavern quarter", price: 22 },
      ],
    },
  },
  {
    id: "prague", type: "city", city: "Prague", country: "Czechia", emoji: "🏰",
    tagline: "A fairy-tale skyline of spires, bridges and the world's best beer halls.",
    bestTime: "April – June & September – October",
    hotels: [
      { tier: "budget",  name: "Old Town Attic Rooms",     stars: 3, area: "Staré Město",   perNight: 50,  perks: ["3 min to Old Town Square", "Historic attic charm", "Breakfast included"] },
      { tier: "comfort", name: "Charles Bridge Boutique",  stars: 4, area: "Malá Strana",   perNight: 105, perks: ["Riverside location", "Castle views", "Cellar wine bar"] },
      { tier: "luxury",  name: "Golden Lane Grand",        stars: 5, area: "Near Prague Castle", perNight: 230, perks: ["Palace building", "Full spa", "Michelin-recommended restaurant"] },
    ],
    activities: [
      { t: "Old Town Square & Astronomical Clock", d: "Watch the 600-year-old clock strike the hour.", cost: 0 },
      { t: "Prague Castle complex", d: "The world's largest castle: cathedral, palace, Golden Lane.", cost: 18 },
      { t: "Charles Bridge at dawn", d: "Beat the crowds for a misty, statue-lined crossing.", cost: 0 },
      { t: "Vltava river cruise", d: "One hour on the water with castle panoramas.", cost: 18 },
      { t: "Jewish Quarter (Josefov)", d: "Synagogues and the haunting Old Jewish Cemetery.", cost: 22 },
      { t: "Petřín Hill & lookout tower", d: "Funicular up, mini-Eiffel views over the city.", cost: 10 },
      { t: "Czech beer hall evening", d: "Tankové pilsner in a classic wood-panelled pub.", cost: 12 },
      { t: "Vyšehrad fortress walk", d: "Quiet ramparts, city views, and Dvořák's grave.", cost: 0 },
      { t: "Letná Park sunset beer garden", d: "The locals' favourite view of the bridges.", cost: 6 },
    ],
    meals: {
      breakfast: [
        { name: "Café Savoy", dish: "Grand-café breakfast under a painted ceiling", price: 14 },
        { name: "Old Town Bakery", dish: "Koláče pastries and cappuccino", price: 6 },
        { name: "Hotel breakfast", dish: "Continental buffet", price: 0 },
        { name: "Malá Strana Coffee House", dish: "Ham & eggs, fresh rye bread", price: 9 },
      ],
      lunch: [
        { name: "Lokál", dish: "Svíčková with dumplings and perfect pilsner", price: 12 },
        { name: "Havelská Market Stalls", dish: "Prague ham and trdelník", price: 8 },
        { name: "Riverside Bistro", dish: "Goulash in a bread bowl", price: 10 },
        { name: "Castle Hill Tavern", dish: "Roast duck with red cabbage", price: 14 },
      ],
      dinner: [
        { name: "U Fleků Brewery", dish: "Dark lager and roast pork knee since 1499", price: 18 },
        { name: "Mlýnec by the Bridge", dish: "Modern Czech tasting menu with bridge views", price: 35 },
        { name: "Vinohrady Wine Bistro", dish: "Moravian wines and duck confit", price: 22 },
        { name: "Old Armoury Restaurant", dish: "Beef goulash feast by candlelight", price: 16 },
      ],
    },
  },
  {
    id: "rome", type: "city", city: "Rome", country: "Italy", emoji: "🏟️",
    tagline: "The Eternal City — ancient ruins, Renaissance art and pasta perfection.",
    bestTime: "April – June & September – October",
    hotels: [
      { tier: "budget",  name: "Trastevere Rooms",         stars: 3, area: "Trastevere",     perNight: 75,  perks: ["Best food district", "Cobbled-lane charm", "Rooftop terrace"] },
      { tier: "comfort", name: "Pantheon Suites",          stars: 4, area: "Centro Storico", perNight: 150, perks: ["2 min to the Pantheon", "Elegant rooms", "Breakfast included"] },
      { tier: "luxury",  name: "Palazzo Spagna Grand",     stars: 5, area: "Spanish Steps",  perNight: 340, perks: ["Rooftop bar", "Marble spa", "Butler service"] },
    ],
    activities: [
      { t: "Colosseum & Roman Forum", d: "Walk the arena floor and the heart of ancient Rome.", cost: 25 },
      { t: "Vatican Museums & Sistine Chapel", d: "Michelangelo's ceiling and 9 km of art.", cost: 30 },
      { t: "Pantheon & Piazza Navona stroll", d: "The world's best-preserved Roman building, then espresso.", cost: 5 },
      { t: "Trevi Fountain & Spanish Steps", d: "Toss a coin, climb the steps, people-watch.", cost: 0 },
      { t: "Trastevere evening wander", d: "Ivy-covered lanes, aperitivo and street musicians.", cost: 0 },
      { t: "Borghese Gallery & Gardens", d: "Bernini sculptures in a villa of wonders.", cost: 22 },
      { t: "Food tour in Testaccio", d: "Rome's original foodie quarter, market to trattoria.", cost: 45 },
      { t: "Appian Way by bike", d: "Cycle the ancient road past catacombs and aqueducts.", cost: 20 },
      { t: "St. Peter's Basilica & dome climb", d: "The greatest view in Rome from the cupola.", cost: 10 },
    ],
    meals: {
      breakfast: [
        { name: "Sant'Eustachio Il Caffè", dish: "Gran caffè and cornetto standing at the bar", price: 5 },
        { name: "Trastevere Pasticceria", dish: "Maritozzo with whipped cream", price: 6 },
        { name: "Hotel breakfast", dish: "Italian buffet with fresh pastries", price: 0 },
        { name: "Campo de' Fiori Bar", dish: "Cappuccino and cornetto at the market", price: 5 },
      ],
      lunch: [
        { name: "Pizzarium (Bonci)", dish: "Rome's famous pizza al taglio", price: 9 },
        { name: "Trapizzino Testaccio", dish: "Pizza-pocket with pollo alla cacciatora", price: 8 },
        { name: "Jewish Ghetto Trattoria", dish: "Carciofi alla giudia and cacio e pepe", price: 16 },
        { name: "Mercato Centrale", dish: "Fresh pasta counter by Termini", price: 12 },
      ],
      dinner: [
        { name: "Tonnarello, Trastevere", dish: "Carbonara and house wine on the terrace", price: 20 },
        { name: "Armando al Pantheon", dish: "Roman classics steps from the Pantheon", price: 30 },
        { name: "Testaccio Trattoria", dish: "Amatriciana and saltimbocca", price: 22 },
        { name: "Monti Wine Bar", dish: "Small plates and Lazio wines", price: 24 },
      ],
    },
  },

  /* ---------------- NATURE & ADVENTURE ---------------- */
  {
    id: "cappadocia", type: "nature", city: "Cappadocia", country: "Turkey", emoji: "🎈",
    tagline: "Fairy chimneys, cave hotels and a hundred balloons at sunrise.",
    bestTime: "April – June & September – November",
    hotels: [
      { tier: "budget",  name: "Göreme Cave Pension",      stars: 3, area: "Göreme",  perNight: 40,  perks: ["Real cave rooms", "Sunrise terrace", "Breakfast included"] },
      { tier: "comfort", name: "Stone House Cave Hotel",   stars: 4, area: "Göreme",  perNight: 90,  perks: ["Balloon-view terrace", "Boutique cave suites", "Turkish breakfast"] },
      { tier: "luxury",  name: "Uçhisar Cliff Palace",     stars: 5, area: "Uçhisar", perNight: 250, perks: ["Infinity terrace", "Cave spa", "Valley-view suites"] },
    ],
    activities: [
      { t: "Hot-air balloon flight at sunrise", d: "The bucket-list classic above the fairy chimneys.", cost: 180 },
      { t: "Göreme Open-Air Museum", d: "Byzantine cave churches with thousand-year frescoes.", cost: 15 },
      { t: "Rose & Red Valley hike", d: "Pink cliffs, hidden churches, apricot orchards.", cost: 0 },
      { t: "Derinkuyu underground city", d: "Descend eight storeys into a 4,000-year-old refuge.", cost: 12 },
      { t: "Sunset at Uçhisar Castle", d: "The highest point in Cappadocia, glowing at dusk.", cost: 5 },
      { t: "ATV valley safari", d: "Ride through Love Valley and Sword Valley at golden hour.", cost: 35 },
      { t: "Pottery workshop in Avanos", d: "Throw a pot in the red-clay town on the river.", cost: 20 },
      { t: "Pigeon Valley walk", d: "Easy stroll between Göreme and Uçhisar past dovecotes.", cost: 0 },
      { t: "Turkish night in a cave restaurant", d: "Folk dance, sema and Anatolian dinner show.", cost: 40 },
    ],
    meals: {
      breakfast: [
        { name: "Cave Terrace Breakfast", dish: "Village breakfast while balloons drift past", price: 8 },
        { name: "Göreme Organic Café", dish: "Gözleme and pekmez with clotted cream", price: 7 },
        { name: "Hotel breakfast", dish: "Turkish spread on the terrace", price: 0 },
        { name: "Avanos Riverside Café", dish: "Menemen and fresh village bread", price: 7 },
      ],
      lunch: [
        { name: "Topdeck Cave Kitchen", dish: "Home-cooked mantı dumplings", price: 10 },
        { name: "Valley Trailhead Café", dish: "Gözleme and fresh pomegranate juice", price: 7 },
        { name: "Old Greek House, Mustafapaşa", dish: "Historic mansion set lunch", price: 14 },
        { name: "Uçhisar Panorama Café", dish: "Köfte plate above Pigeon Valley", price: 11 },
      ],
      dinner: [
        { name: "Testi Kebab House", dish: "Pottery kebab cracked open at your table", price: 16 },
        { name: "Seten Anatolian Cuisine", dish: "Refined Cappadocian classics", price: 24 },
        { name: "Dibek Traditional Cook", dish: "Slow-cooked tandır in a 475-year-old house", price: 15 },
        { name: "Cave Wine Restaurant", dish: "Local Kalecik Karası and meze", price: 20 },
      ],
    },
  },
  {
    id: "interlaken", type: "nature", city: "Interlaken", country: "Switzerland", emoji: "🚠",
    tagline: "Between two lakes under the Eiger — the adventure capital of the Alps.",
    bestTime: "June – September",
    hotels: [
      { tier: "budget",  name: "Backpackers Villa Sonnenhof", stars: 3, area: "Town centre",  perNight: 80,  perks: ["Jungfrau-view garden", "Free kitchen", "Great social vibe"] },
      { tier: "comfort", name: "Hotel Interlaken Garden",     stars: 4, area: "Höheweg",      perNight: 160, perks: ["Historic hotel", "Mountain-view rooms", "Spa corner"] },
      { tier: "luxury",  name: "Grand Victoria Panorama",     stars: 5, area: "Höheweg",      perNight: 380, perks: ["Belle Époque grandeur", "Full spa", "Jungfrau-view suites"] },
    ],
    activities: [
      { t: "Jungfraujoch — Top of Europe", d: "Rail to 3,454 m: glaciers, ice palace, snow all year.", cost: 110 },
      { t: "Paragliding over Interlaken", d: "Tandem flight from Beatenberg over both lakes.", cost: 180 },
      { t: "Lake Brienz cruise", d: "Turquoise water, waterfall stops, alpine villages.", cost: 30 },
      { t: "Lauterbrunnen valley of 72 waterfalls", d: "The valley that inspired Rivendell.", cost: 12 },
      { t: "Harder Kulm funicular", d: "Interlaken's own summit viewpoint at sunset.", cost: 20 },
      { t: "Canyoning in the Saxeten gorge", d: "Jump, slide and abseil through alpine water.", cost: 120 },
      { t: "Grindelwald First cliff walk", d: "Suspended walkway, zip line and mountain karts.", cost: 70 },
      { t: "Swim at Lake Thun lido", d: "Alpine swimming with castle views.", cost: 8 },
      { t: "St. Beatus caves", d: "Waterfall caves in the cliffs above Lake Thun.", cost: 20 },
    ],
    meals: {
      breakfast: [
        { name: "Höheweg Café", dish: "Butter gipfeli and milchkaffee", price: 10 },
        { name: "Bäckerei am Marktplatz", dish: "Fresh zopf bread with alpine butter and jam", price: 9 },
        { name: "Hotel breakfast", dish: "Swiss buffet with Emmental and müesli", price: 0 },
        { name: "Lakeside Morning Kiosk", dish: "Coffee and nussgipfel by the water", price: 8 },
      ],
      lunch: [
        { name: "Bergrestaurant on the trail", dish: "Älplermagronen (alpine mac & cheese)", price: 18 },
        { name: "Lauterbrunnen Picnic Shop", dish: "Sandwich, apple and Rivella for the valley", price: 12 },
        { name: "Harder Kulm Panorama Restaurant", dish: "Rösti at the viewpoint", price: 22 },
        { name: "Town Bratwurst Grill", dish: "Bratwurst with bürli", price: 11 },
      ],
      dinner: [
        { name: "Chalet Fondue Hut", dish: "Cheese fondue in a wooden chalet", price: 32 },
        { name: "Ox Steakhouse Interlaken", dish: "Swiss beef and lake fish", price: 38 },
        { name: "Italian Garden Terrace", dish: "Pizza and pasta under the Jungfrau", price: 24 },
        { name: "Lakeside Grill, Bönigen", dish: "Whole lake trout at sunset", price: 30 },
      ],
    },
  },
  {
    id: "queenstown", type: "nature", city: "Queenstown", country: "New Zealand", emoji: "⛰️",
    tagline: "Lake, peaks and pure adrenaline — the world's adventure playground.",
    bestTime: "December – March (summer) & June – September (ski)",
    hotels: [
      { tier: "budget",  name: "Lakefront Lodge Backpackers", stars: 3, area: "Town centre",    perNight: 55,  perks: ["Lake views from the deck", "Free hot tubs", "Social kitchen"] },
      { tier: "comfort", name: "Remarkables View Hotel",      stars: 4, area: "Fernhill",       perNight: 130, perks: ["Panorama rooms", "Free shuttle to town", "Breakfast included"] },
      { tier: "luxury",  name: "Lakeside Grand Queenstown",   stars: 5, area: "Marine Parade",  perNight: 320, perks: ["Absolute lakefront", "Fine dining", "Spa & infinity pool"] },
    ],
    activities: [
      { t: "Skyline Gondola & Luge", d: "Ride above town, then race the downhill luge track.", cost: 55 },
      { t: "Kawarau Bridge bungy", d: "The world's first commercial bungy jump — 43 m.", cost: 170 },
      { t: "Milford Sound day trip", d: "Fiordland cruise beneath 1,000 m waterfalls.", cost: 150 },
      { t: "Shotover Jet boat", d: "360° spins through a narrow river canyon.", cost: 110 },
      { t: "Lake Wakatipu shoreline walk", d: "Easy lakeside trail with Remarkables views.", cost: 0 },
      { t: "Glenorchy & Paradise drive", d: "The road at the end of the world (LOTR country).", cost: 25 },
      { t: "Wine tasting in Gibbston Valley", d: "Central Otago pinot noir in a cave cellar.", cost: 45 },
      { t: "Ben Lomond saddle hike", d: "Half-day climb for a full alpine panorama.", cost: 0 },
      { t: "Onsen hot pools", d: "Private cliff-top tubs overlooking the Shotover river.", cost: 60 },
    ],
    meals: {
      breakfast: [
        { name: "Bespoke Kitchen", dish: "Salmon eggs bene and flat white", price: 15 },
        { name: "Fergbaker", dish: "Famous pies and pastries, early doors", price: 8 },
        { name: "Hotel breakfast", dish: "Cooked buffet with lake views", price: 0 },
        { name: "Lakefront Coffee Cart", dish: "Long black and banana bread", price: 7 },
      ],
      lunch: [
        { name: "Fergburger", dish: "The world-famous Big Al burger", price: 13 },
        { name: "Taco Medic", dish: "Street tacos near the waterfront", price: 12 },
        { name: "Gibbston Winery Bistro", dish: "Vineyard platter for sharing", price: 20 },
        { name: "Milford Cruise Lunch Box", dish: "Picnic lunch on the fiord", price: 15 },
      ],
      dinner: [
        { name: "Rata by Josh Emett", dish: "Fine New Zealand lamb and local produce", price: 45 },
        { name: "Flame Bar & Grill", dish: "Famous ribs over the lake", price: 32 },
        { name: "Botswana Butchery", dish: "Prime steak by the fireplace", price: 48 },
        { name: "Waterfront Fish Co.", dish: "Fish & chips on the pier at sunset", price: 18 },
      ],
    },
  },
];
