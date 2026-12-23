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
      '“That is the price for friends. Would you like the other one?”',
      'You take a price out of the drawer and blow on it.',
      '“Only until sunset,” you say, and draw the curtain a little.',
      '“Special price.” You look over your shoulder. Then you look over theirs.',
      '“The first customer gets a special price.” You have had nine of them today.',
      'You name the price and wait for the applause.',
      '“For this price I should not even be awake.”',
      '“It sounds better the second time.” You say it a second time.',
      'You draw a flower next to the price. The flower is free.',
      'You whisper the price to the goods first. They approve.',
      '“This price has never been outside before.”',
      'You look at the ceiling for a price. One comes.',
      '“I should not do this.” You do this all day.',
      '“Do not write it down. It is shy.”',
      '“It is a homemade price.”',
      '“My father asked this price. His father got no answer, either.”',
      '“It is a small price. It will be no trouble.”',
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
      'You say a number. The echo refuses.',
      '“Breathe in,” you say, and tell them. “Now out.”',
      'You need both arms to show how much.',
      '“I said it wrong. It is more.”',
      '“Who said that?” you ask. It was you.',
      'You turn the price tag round. The back is worse.',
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
      '“One glass, and you may go. It is a deep glass.”',
      '“Sugar? One, two, or stay for dinner?”',
      'You hold out a glass and step back. They follow the glass.',
      '“We have had tea together. That makes us old friends.”',
      'You pour slowly. You have poured whole afternoons this way.',
      'You refill the glass. It was full.',
      '“Drink slowly. I have a lot to say.”',
      'You put down a glass. Now there is a guest.',
      '“The tea chose you.”',
      '“First tea. Then tea. Then we will see.”',
      'They look at the door. You put a glass in between.',
      '“Nobody can be angry with a glass in their hand.” You have checked.',
      '“The tea is still thinking. Give it a minute.”',
    ],
  },
  'trick:sit': {
    play: [
      '“Sit! This stool has waited for you since morning.”',
      'You push a stool behind their knees. Physics does the rest.',
      'They say they prefer to stand. “Then prefer it sitting.”',
      'You dust the stool, then them, then them onto the stool.',
      '“One minute,” you say, and take the clock off the wall.',
      '“Sit, sit!” You say it until there is a sitting person.',
      '“You are standing as if you were leaving.” You fix that.',
      'You bring the soft stool. It does not let go quickly.',
      'You sit down first. It would be rude to leave you there.',
      '“Rest your feet. They have been listening to me, too.”',
      'You pat the stool. You pat it until it is embarrassing.',
      '“Sitting is free.” You say nothing about getting up.',
    ],
  },
  'trick:loss': {
    play: [
      '“Take it. Ruin me. I had nothing planned today.”',
      '“I lose on every sale. Luckily, business is bad.”',
      'You take out a handkerchief. It was ironed for this.',
      '“My accountant will cry.” You have no accountant. You cry.',
      'You ask for one last moment alone with it.',
      '“Another sale like this, and I own nothing but money.”',
      '“I am not crying. This is how I count.”',
      'You kiss it goodbye. You kiss the price, too.',
      'You lean on the wall. The wall has seen this before.',
      '“The man who taught me this has just felt a pain.”',
      '“I will eat the loss. With a little salt.”',
      '“Ruin suits me. Everybody says so.”',
    ],
  },
  'trick:stitch': {
    play: [
      '“Look at the stitching. No, not there. Not there either.”',
      '“Turn it over. No, the other over.”',
      '“See that? You cannot. That is how good it is.”',
      '“All made by hand.” You show them the hand.',
      '“There is one mistake in it. Find it.” You put the kettle on.',
      '“Closer. Closer. Now you are too close.”',
      '“This corner took a whole winter. It was a short corner.”',
      '“Feel that.” They feel it. “Now you have felt it.”',
      '“No machine could do this. A machine would have stopped.”',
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
      '“You are like family. The part I speak to.”',
      'You show them a picture of you two. It is still wet.',
      '“My friend! You have not changed!” They came in a minute ago.',
      '“I tell everybody: you are my only friend.”',
      'You hug them for so long that it becomes a contract.',
      '“Friends do not talk about money. I will write it down.”',
    ],
  },
  'trick:closing': {
    play: [
      'You start folding things. Not your things.',
      '“We are closing.” You opened twenty minutes ago.',
      'You blow out a lamp, solemnly. Ninety to go.',
      '“We are closing.” You turn the sign. Both sides say OPEN.',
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
      '“Have you noticed that nobody whistles any more?”',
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
      '“I repeat myself only once.” You have said that before.',
      '“Where were we? Ah. Exactly there.”',
      '“I will not say it again,” you say again.',
      '“You liked that one? There is more of that one.”',
      '“Let me put it differently.” You put it exactly the same.',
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
      '“Before you go.” They were not going. “Good. Before you stay, then.”',
      '“And another thing.” You look for the other thing.',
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
      '“Go! There are others!” You both look round for the others.',
      '“Go. I am not even looking.” You are looking through your fingers.',
      '“Go. I was happy before you.” You try to remember when.',
      '“Go, go. Do not worry about me. Worry a little.”',
      '“Go. The street is full of worse shops.”',
    ],
  },
  'trick:holding': {
    play: [
      'You hold the door. You also, by accident, hold their sleeve.',
      '“A draught like this costs extra.”',
      '“Go or stay. The door and I are getting tired.”',
      '“In or out?” You lean a little towards in.',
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
      'You slam the counter. A drawer full of final prices opens.',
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
      '“No long goodbyes.” You get out a chair for it.',
    ],
  },
  'trick:remember': {
    play: [
      '“I will remember you.” You ask how it is spelled.',
      '“I will name a lamp after you. A small one.”',
      'You look at them the way one looks at an old photograph.',
      '“I never forget a face,” you tell the coat stand.',
      '“I will remember you.” You tie a knot in their handkerchief.',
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
      'You run so fast that you overtake them. “MY FRIEND!”',
      '“MY FRIEND!” You do not know the name. It has never mattered.',
      '“Come back! You have not seen the other side of it!”',
      '“Come back! The tea is asking for you!”',
      'You call so loudly that the one from yesterday comes back, too.',
      '“Come back! I have kept your place in the queue!” There is no queue.',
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
