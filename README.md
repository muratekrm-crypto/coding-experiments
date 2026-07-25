# coding-experiments

## CarMatch — `car-finder/`

A simple web app for people who don't know much about cars but want to buy one.

**How it works:** the app asks 14 quick, plain-language questions — budget, where
you drive, how many people you carry, comfort vs. sportiness, acceleration, cabin
quietness, fuel costs, hybrid/electric openness, parking, trunk space, seating
height, tech, safety, and reliability. It then scores a built-in guide of 35
well-known cars against your answers and shows a shortlist: your best match plus
five more good fits, each with a match percentage and plain-language reasons why
it suits you.

**Run it:** open `car-finder/index.html` in any browser. No install, no build
step, no internet needed — everything (styles, data, matching logic) lives in
that one file.

**Design:** classic black / grey / white, one question per screen, big tappable
answer cards. Works on phones and desktops, in light and dark mode.

**Tweak it:** the car guide and the questions are plain JavaScript arrays
(`CARS` and `QUESTIONS`) at the top of the script in `index.html` — edit prices,
add cars, or reword questions there.
