# coding-experiments

## CarMatch — `car-finder/`

A simple web app for people who don't know much about cars but want to buy one,
built around the Turkish car market with prices in Turkish lira.

**How it works:** the app asks 15 quick, plain-language questions — budget (in TL,
13 bands from under 1.5 million to over 15 million), where you drive, how many
people you carry, comfort vs. sportiness, acceleration, cabin quietness, fuel
costs, hybrid/electric openness, automatic vs. manual gearbox, parking, trunk
space, seating height, tech, safety, and reliability. It then scores a built-in
guide of 56 cars on sale in Turkey (from the Fiat Egea, Dacia Sandero, Renault
Clio, Dacia Duster and Togg T10X/T10F through Toyota hybrids, BYD and Chery, up to
Mercedes, BMW, Volvo, Range Rover and Porsche models above 15 million TL, with
seven-seaters at every level) against your answers and
shows a shortlist: your best match plus up to five more good fits, each with a match
percentage, plain-language reasons why it suits you, and anything to keep in
mind (for example "Starts slightly above your budget"). Prices are approximate
list ranges and shift with taxes and exchange rates — treat them as a guide.

**Run it:** open `car-finder/index.html` in any browser. No install, no build
step, no internet needed — everything (styles, data, matching logic) lives in
that one file.

**Design:** classic black / grey / white, one question per screen, big tappable
answer cards. Works on phones and desktops, in light and dark mode.

**Tweak it:** the car guide and the questions are plain JavaScript arrays
(`CARS` and `QUESTIONS`) at the top of the script in `index.html` — edit prices,
add cars, or reword questions there.
