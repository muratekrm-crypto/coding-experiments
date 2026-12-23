import type { Lines } from '../types.ts'

/** The last call: they stand in the door with their back to you, and you shout. */
export const lines: Lines = {
  shout: {
    // Half the price, for certain.
    half: [
      '“HALF PRICE!” you shout, with your hands over the ears of the goods.',
      '“HALF! But turn round slowly, so that it looks difficult!”',
      '“HALF PRICE!” You cry with one eye. The other one does the sums.',
      '“HALF!” You had planned to count to ten. You got to two.',
      '“HALF PRICE! Do not look at me when you turn round!”',
      '“HALF!” Along the street, the other shopkeepers take off their hats.',
      '“HALF PRICE! And we will never speak of this!”',
      '“HALF!” Two shops down, your mother has to sit.',
      '“HALF! Quick, come in, before I hear myself!”',
      '“HALF!” “Half!” says the echo. You tell it that once was enough.',
    ],
    // Everything on one sentence. It hangs in the dark until the trick turns: nine words at most.
    full: [
      '“MY FRIEND! I have already spent it!”',
      '“COME BACK! You were winning!”',
      '“COME BACK! I already miss you saying no!”',
      '“MY FRIEND! It is you! It was always you!”',
      '“MY FRIEND! One of us is making a mistake!”',
      '“MY FRIEND! I cannot haggle alone! I have tried!”',
      '“MY FRIEND! Do not make me say please!”',
      '“MY FRIEND! That door is only for coming in!”',
      '“COME BACK! I can say it more quietly!”',
      '“COME BACK! I am afraid of my own prices!”',
      '“MY FRIEND! You have only heard the bad prices!”',
      '“COME BACK! I was about to say yes!”',
    ],
    // Once more, for a favour.
    again: [
      '“MY FRIEND!” Now the neighbours shout it, too. They owed you one.',
      '“All right! I was winning! Come back!”',
      '“I have turned the shop round! You are walking IN!”',
      '“PLEASE!” Nobody on this street has ever heard you shout that one.',
      '“Come back! I was younger when I said that!”',
      '“I can change! Look at the price! It changes all the time!”',
      '“GOOD MORNING! WELCOME! First time here?” You are starting from the beginning.',
      '“Come back! I will carry you! Both ways!”',
    ],
    // A PRICE trick turned: that is what comes out of your mouth instead.
    price: [
      '“…and that was the FRIENDLY price!”',
      '“…I can go higher!”',
      '“…and you still owe me for the tea!”',
      '“…plus tax!”',
      '“…the price misses you, too! It has grown!”',
      '“…and coming back costs extra!”',
      'You open your heart. There is a price tag in it.',
      '“…it is only money! A lot of it, but only money!”',
    ],
    // A SCHEME trick turned: quite beside the point.
    scheme: [
      '“…and could you close the door behind you?”',
      'You wink. They are facing the other way.',
      '“…goodbye! No! The other word!”',
      '“…do you know anything about roofs?”',
      '“…and that is how my uncle lost his ladder!”',
      '“…has anybody seen my other slipper?”',
      '“…and now I have forgotten why I am shouting!”',
      '“…I know a joke! I know half of a joke!”',
    ],
    // A CHARM trick turned: they have stopped, and turn round in a moment.
    charm: [
      'One foot is still leaving. Nobody has told it.',
      'You can hear them not leaving.',
      'The door changes its mind.',
      'You did not know you had that voice.',
      'They had been walking very slowly anyway.',
      'Their shadow turns round first.',
      'They stop. You stop, too, in case it helps.',
      'Silence. Then a very small sigh, in your direction.',
    ],
  },
}
