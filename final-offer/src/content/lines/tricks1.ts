import type { Lines } from '../types.ts'

/** What the shopkeeper says or does when a trick is played: base set, Doorstep, signatures, junk. */
export const lines: Lines = {
  // ---- Base set

  'trick:special': {
    play: [
      '“Special price. Today only. Also tomorrow.”',
      '“I give everyone this price. But for you, I mean it.”',
      '“This is my morning price.” (It is four in the afternoon.)',
      '“Yesterday it was cheaper. Yesterday you were not here.”',
      '“Others pay less. That is how special you are.”',
      'You present the price like a newborn.',
      'You cross out the price. The special one is longer.',
      '“For you? Special price.” You say this to the lamps too, for practice.',
    ],
  },
  'trick:silly': {
    play: [
      'You say a number. A pigeon falls off the roof.',
      '“I will say a number. Please sit down first.”',
      'You write it down. You cannot say it with a straight face.',
      'You cough. There was a number in it.',
      '“Do not look at me like that. I also heard it.”',
      '“That is with the discount.”',
      'You say a number. The landlord forgets to chew.',
      '“No mistake. I checked it twice and laughed both times.”',
      'You count it on your fingers. Then on theirs.',
    ],
  },
  'trick:tea': {
    play: [
      '“Tea. No, no, you already said yes.”',
      '“It would be rude to leave a hot glass.”',
      'They say no. You ask how many sugars.',
      'You pour from very high up. Nobody can leave during that.',
      '“Nobody has ever left during tea. It is not known what happens.”',
      '“Careful, it is hot and full. Now you live here.”',
      '“I do not drink alone.” You have never tried.',
      '“This tea means nothing.” You watch them drink every drop of it.',
    ],
  },
  'trick:sit': {
    play: [
      '“Sit! This stool has waited for you since morning.”',
      'You push a stool behind their knees. Physics does the rest.',
      'They say they prefer to stand. “Then prefer it sitting.”',
      'You dust the stool, then them, then them onto the stool.',
      '“One minute,” you say, and take the clock off the wall.',
    ],
  },
  'trick:loss': {
    play: [
      '“Take it. Ruin me. I had nothing planned today.”',
      '“I lose on every sale. Luckily, business is bad.”',
      'You take out a handkerchief. It was ironed for this.',
      '“My accountant will cry.” You have no accountant. You cry.',
      'You ask for one last moment alone with it.',
    ],
  },
  'trick:stitch': {
    play: [
      '“Look at the stitching. No, not there. Not there either.”',
      '“Turn it over. No, the other over.”',
      '“See that? You cannot. That is how good it is.”',
      '“All made by hand.” You show them the hand.',
    ],
  },
  'trick:whisper': {
    play: [
      '“Do not tell the others.” There are no others.',
      'You lower your voice and raise the price.',
      'You whisper it. They have to come closer to be shocked.',
      '“Not so loud.” They had not said anything.',
    ],
  },
  'trick:friend': {
    play: [
      'You embrace them. You have never met.',
      '“For you, my friend, anything. What was your name?”',
      '“We have known each other for minutes. Whole minutes.”',
    ],
  },
  'trick:closing': {
    play: [
      'You start folding things. Not your things.',
      '“We are closing.” You opened twenty minutes ago.',
      'You blow out a lamp, solemnly. Ninety to go.',
    ],
  },
  'trick:cousin': {
    play: [
      '“Go, ask my cousin! He charges double! He is also me!”',
      '“My cousin is the expensive one. I am the handsome one.”',
      '“At my cousin’s it costs double. Nobody has ever found his shop.”',
    ],
  },
  'trick:hold': {
    play: [
      '“Hold this.” They hold it. “See? It already knows you.”',
      '“And this. And this.” They have no hand left for the door.',
      '“Hold this for a second.” You go to lunch.',
    ],
  },
  'trick:subject': {
    play: [
      '“Speaking of prices, how is your knee?”',
      '“Anyway. Do you fish?”',
      '“Lovely weather.” You are both indoors.',
    ],
  },
  'trick:grounds': {
    play: [
      '“I see a journey. A short one. From you to the counter.”',
      '“I see money changing hands.” You turn the cup. “Faster.”',
      'You read their cup. They have not drunk from it yet.',
    ],
  },
  'trick:last': {
    play: [
      '“It is the last one.” (Behind you, forty of them.)',
      '“After this one they stopped making them. Out of respect.”',
      '“There was another one. We do not talk about the other one.”',
    ],
  },
  'trick:again': {
    play: [
      '“Perhaps you did not hear me.” The whole street heard you.',
      'You say it again, with the other hand.',
      '“As I was saying.” (You were.)',
    ],
  },
  'trick:walk': {
    play: [
      'You take their arm and stroll. The shop is four steps long.',
      '“I think better walking.” They think worse walking. That helps too.',
      'You walk. You greet people. You greet the same person twice.',
    ],
  },
  'trick:thing': {
    play: [
      'You raise one finger. Behind it wait the other four.',
      '“And then I will say nothing more.” You breathe in.',
      '“One last thing. The other last things were practice.”',
    ],
  },
  'trick:count': {
    play: [
      '“One. Two. Where was I? One.”',
      'You count aloud. At every ten you look up, moved.',
      'You count so slowly that the tea man comes and goes.',
    ],
  },

  // ---- Doorstep

  'trick:go': {
    play: [
      '“Go. The door is there. It is a very cheap door.”',
      '“Fine. Go. I will remember you as you were.”',
      '“Go, then!” You turn your back. There is a mirror there.',
    ],
  },
  'trick:holding': {
    play: [
      'You hold the door. You also, by accident, hold their sleeve.',
      '“A draught like this costs extra.”',
      '“Go or stay. The door and I are getting tired.”',
    ],
  },
  'trick:halfway': {
    play: [
      'You draw a line. “Only to here.” You move the line.',
      '“You come halfway, I come halfway.” You do not move.',
      '“Not all the way. Only as far as the tea.”',
    ],
  },
  'trick:slam': {
    play: [
      'You slam the counter. “Ow,” you say, in a businesslike way.',
      '“FINAL PRICE!” The counter has heard this before.',
      'You slam the counter. Every lamp in the shop nods.',
    ],
  },
  'trick:run': {
    play: [
      'You run after them. You run past them. You walk back together.',
      '“Oh! You too?” you say, out of breath, at the corner.',
      '“I was going this way anyway.” You turn them around.',
    ],
  },
  'trick:goodbye': {
    play: [
      '“Then this is goodbye.” You hold the goodbye. It goes up in value.',
      'You wave with a handkerchief. From one metre away.',
      '“Write to me.” They live around the corner.',
    ],
  },
  'trick:remember': {
    play: [
      '“I will remember you.” You ask how it is spelled.',
      '“I will name a lamp after you. A small one.”',
      'You look at them the way one looks at an old photograph.',
    ],
  },
  'trick:street': {
    play: [
      '“The whole street heard you!” The whole street says: “Go on.”',
      'Across the street, somebody turns their chair to see better.',
      'You open a window, so that nobody has to guess.',
    ],
  },
  'trick:out': {
    play: [
      '“OUT! And do not come back!” You leave the door open.',
      '“For ever!” you add. You start counting, quietly.',
      '“Out!” You throw a slipper after them. You will need it back.',
    ],
  },

  // ---- Signatures

  'trick:come': {
    play: [
      'You run out in your socks. “MY FRIEND!”',
      '“MY FRIEND! Come back! I was joking! Probably!”',
      '“MY FRIEND!” Four strangers turn around. One of them is yours.',
      '“My friend! You forgot something!” You will think of what.',
      '“Come back! I have already told my mother about you!”',
      'You shout so warmly that a cat comes too.',
    ],
  },
  'trick:onthehouse': {
    play: [
      '“It is on the house. The house insists.” You are the house.',
      'Three glasses, no bill. They look underneath for the bill.',
      '“It is free,” you say, with one hip against the door.',
    ],
  },
  'trick:unroll': {
    play: [
      '“Step back to see it properly. And another step. And another.”',
      '“This one begins with a love story.” It is four metres long.',
      'You unroll another one. Somebody inside it says good morning.',
    ],
  },
  'trick:genuine': {
    play: [
      '“Genuine.” A small piece falls off. “Also genuine.”',
      '“I was there when it was made.” Nobody dares to ask.',
      '“I remember the price back then. It was also too much.”',
    ],
  },
  'trick:intermission': {
    play: [
      'The curtain falls. Behind it, something is moved very loudly.',
      '“You may cough now.” Everybody coughs.',
      '“Page forty,” you whisper. “They come back and sit down.”',
    ],
  },

  // ---- Junk

  'trick:doubt': {
    play: [
      '“Really?” “Which part?”',
      '“Really?” You look at the goods. The goods say nothing, loyally.',
      '“Really?” You answer with a very long yes.',
    ],
    flip: ['In the middle of the handshake, a small voice: “Really?”'],
  },
  'trick:plate': {
    play: [
      '“Eat.” You eat. The whole shop waits.',
      '“You left a bean.” You did leave a bean.',
      'You haggle with your mouth full. They nod, to be safe.',
    ],
    flip: ['You shake with one hand. The other one is holding a plate.'],
  },
  'trick:lostreceipt': {
    play: [
      'You find an old receipt. You owe yourself money.',
      'You find the receipt for this shop. You sit down.',
      'The receipt says: one door, returned. You look at the door.',
    ],
  },
}
