import type { Lines } from '../types.ts'

/** Friday. `docs/writing.md` says which lists are said in order and which are drawn from. */
export const lines: Lines = {
  'cust:buyer': {
    enter: [
      '“Good morning. May I come in?”',
      '“Good morning. I will not take long.”',
      'They wait until you look up.',
    ],
    'act.1': [
      '“How much for everything on the shelves?”',
      '“The first price will do.”',
    ],
    'act.2': [
      '“Do they always sit here?”',
      '“And for them?”',
    ],
    'act.3': [
      '“And the shop?”',
      '“You would not have to stay.”',
    ],
    buys: [
      '“I will take that one. Thank you.”',
      '“I had not heard that one. How much?”',
      '“You need not say it again.”',
      '“Is that what you say to everyone?”',
      'They pay for it, and write it down.',
      '“May I keep that?”',
    ],
    chair: [
      '“There is a better chair. Please.”',
      '“You would have a room to yourself.”',
      '“I have many chairs. All of them free.”',
      '“The chair is yours. I rarely sit.”',
    ],
    stays: [
      '“No, no. Please stay sitting.”',
      '“It can wait. You are talking.”',
      'They count the stools, and say nothing.',
    ],
    final: [
      '“Twice that. Final offer.”',
      '“Final offer.” They hold out a hand.',
      '“Is that not enough? Final offer.”',
      '“Final offer. I can wait.”',
      '“I am not good at this. Final offer.”',
      '“Twice. Please. Final offer.”',
    ],
    back: [
      '“Of course. I am in your way.”',
      '“I will stand over here.”',
      '“No, do not get up.”',
      'They step back, and look at you.',
      'They step back.',
    ],
    home: [
      '“Is there something else?”',
      '“Thank you. It is warm here.”',
      '“I had nearly gone.”',
      'They lay one hand on the counter.',
      'They come back.',
    ],
    door: [
      '“Thank you for your time.”',
      '“I will see myself out.”',
      'They wait a little at the door.',
    ],
    shake: [
      '“Is this how it is done?”',
      '“You have warm hands.”',
      '“You have not let go.”',
      'They hold on.',
    ],
    high: [
      '“That is fine. It always is.”',
      '“Is that still the first price?”',
      '“Yes. Go on.”',
    ],
    absurd: [
      '“You go to a lot of trouble.”',
      '“I have never been asked for so much.”',
      'They count. It takes a while.',
    ],
    purse: [
      'They look inside, and close it. “Thank you.”',
      '“That is more than I have. Thank you.”',
      '“It is not enough. Thank you.”',
    ],
    walk: [
      'They button their coat to the top.',
      'They walk round the stools.',
      'They do not look at the shelves.',
      'They put out a hand for the door.',
    ],
    called: [
      'They stop.',
      'They do not turn round yet.',
      '“Me?”',
    ],
    stay: [
      '“Is this one free?”',
      'They hold the glass in both hands.',
      '“With sugar, please.”',
    ],
  },
  landlord: {
    biscuit: [
      '“Sit. Have a biscuit.”',
      '“I was not hungry.”',
      '“That one is yours. I counted.”',
      '“Mm. Take it. Quickly.”',
      '“You cannot leave with a biscuit in your hand.”',
      '“Do not thank me. Sit.”',
    ],
    'biscuit.half': [
      '“Half. The other half was me.”',
      '“It is half a biscuit. It is still a biscuit.”',
    ],
  },
  street: {
    empty: [
      'Four shutters are down.',
      'There is post under Sabri’s door.',
      'A pigeon walks down the middle of the street.',
      'Only your window is lit.',
      'Somewhere, Hikmet is tapping on his tray.',
    ],
    quiet: [
      'Across the street, the shutters stay down.',
      'You sweep as far as Leyla’s door.',
      'On Monday, the doorbell is very loud.',
      'Hikmet brings one glass of tea.',
    ],
    sold: [
      'On Monday, you stand outside your own window.',
      'The stools are gone.',
      'There is a lamp in the window.',
      'You ask what the lamp costs.',
      'You pay the first price they say.',
    ],
    open: [
      'Sabri’s shutter goes up. It sticks, as always.',
      'Leyla carries a box of books outside.',
      'The street smells of sugar. Bedri is back.',
      'Perihan’s clocks strike nine, one after the other.',
      'Somebody is haggling already.',
      'Hikmet has to fetch the big tray.',
    ],
  },
}
