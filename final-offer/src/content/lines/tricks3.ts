import type { Lines } from '../types.ts'

/** What the shopkeeper says or does when a trick is played: The Crowd. */
export const lines: Lines = {
  'trick:gather': {
    play: [
      '“Gather round!” Two people and a goose gather round.',
      '“Ladies, gentlemen, and whoever that is!”',
      'You stare at an empty corner. Soon, three people stare with you.',
      '“Gather round! I will explain later!”',
    ],
  },
  'trick:speak': {
    play: [
      '“Louder! The back row would also like to be shocked!”',
      'You climb on a chair, to hear them better.',
      '“How much did you say?” They sneezed. “HOW much?”',
      '“Speak up! There are people here who came on foot!”',
    ],
  },
  'trick:offer': {
    play: [
      '“Somebody offered more!” Somebody looks very frightened.',
      '“The man in the hat offers more!” Four men take off their hats.',
      '“More, from the lady scratching her nose!”',
      '“I have a better offer.” You wave at it. It waves back, confused.',
    ],
  },
  'trick:push': {
    play: [
      '“No pushing!” you call, until somebody thinks of it.',
      '“Please, no pushing. Or only gently. From the left.”',
      '“Form a queue!” It forms behind the customer. It leans.',
    ],
  },
  'trick:sample': {
    play: [
      '“Free,” you whisper. The street was empty. It is not empty now.',
      'You cut a small corner off it. “Try.” They chew, politely.',
      '“One for you. One for your mother. How many mothers?”',
    ],
  },
  'trick:ooh': {
    play: [
      '“Ooooh,” says the crowd. You have not shown them anything yet.',
      'You lift the cloth. “Ooooh!” You lower it. “Aaaah.” You lift it.',
      '“Lovely. Once more, and longer on the O.”',
    ],
  },
  'trick:argue': {
    play: [
      '“He says you are wrong,” you tell both of them.',
      'Two people argue. Two more explain it to them.',
      '“Who is right?” you ask the crowd. Now there are two crowds.',
    ],
  },
  'trick:faint': {
    play: [
      '“It is not the heat,” you tell the others. “It is the price.”',
      'They carry somebody past. “Tell me how it ends,” whispers the stretcher.',
      'Somebody faints. “And I have not even said it yet!”',
    ],
  },
  'trick:auction': {
    play: [
      '“Going once. Going twice. Going very well.”',
      'Somebody waves to a friend. You thank them for their bid.',
      '“Do I hear more?” you ask. “More!” you say, from the other side.',
    ],
  },
}
