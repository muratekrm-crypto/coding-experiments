/** The words of the rules, for the slip of paper beside a trick, a habit or a gift. */

export interface Word {
  id: string
  /** A cut sign. The first word in the list that has a sign is what the sign alone means. */
  sign: string
  title: string
  /** One or two plain sentences, at most 18 words together. */
  text: string
  /** How a rule text says it. */
  said: RegExp
  /** A text that says this already explains the word. */
  explained?: RegExp
}

export const glossary: readonly Word[] = [
  // ---- the carpet
  { id: 'back', sign: 'back', title: 'Back', text: 'Steps toward the door, one tile each. A step past the doorstep takes them out.', said: /(?<=[\d}] |\bsteps? )back\b/, explained: /toward the door/ },
  { id: 'closer', sign: 'closer', title: 'Closer', text: 'Steps toward your counter, one tile each.', said: /\bcloser\b(?! to\b)/, explained: /toward you/ },
  { id: 'home', sign: 'home', title: 'Home', text: 'Back at your counter: the price is multiplied by the number they carry, which is then gone.', said: /\bhome\b|\bhomecomings?\b/i },
  { id: 'counter', sign: 'home', title: 'The counter', text: 'Tile 0, where you stand. Walking up to it is a homecoming; standing there is not.', said: /\bcounter\b/ },
  { id: 'tile', sign: 'tile', title: 'Tile', text: 'One place on the carpet. Tile 0 is your counter, the last one is the doorstep.', said: /\btiles?\b/ },
  { id: 'number', sign: 'number', title: 'Number', text: 'It lies on a tile. They pick up the best one they pass and bring it home.', said: /\b(?:a|the|best|last|every|their) numbers?\b(?! on (?:it|the trick)\b)/ },
  { id: 'carries', sign: 'number', title: 'Carries', text: 'The best number they have passed since they left the counter, and would bring home now.', said: /\bcarr(?:y|ies)\b/ },
  { id: 'farther', sign: 'number', title: 'One tile farther', text: 'The homecoming pays the number one tile beyond theirs, gone or not. Past the doorstep: ×3 or more.', said: /(?<!\breach (?:\S+ )?)\btiles? farther\b/, explained: /[Pp]ast the doorstep/ },
  { id: 'carpet', sign: 'tile', title: 'Carpet', text: 'It runs from your counter to the door. Every number on it can be brought home once.', said: /\bcarpet\b/ },
  { id: 'good-carpet', sign: 'number', title: 'The good carpet', text: 'When every number has been brought home, they all come back, each 1 higher.', said: /\bgood carpets?\b/ },
  { id: 'doorstep', sign: 'door', title: 'Doorstep', text: 'The last tile. If your next trick takes a bead and they still stand there, they leave.', said: /\bdoorstep\b/ },
  { id: 'leave', sign: 'door', title: 'Out the door', text: 'The customer leaves, and the last call begins.', said: /\bwalks? out\b|\bout (?:of )?the door\b|\bthrough the door\b/ },
  { id: 'stay', sign: 'stay', title: 'Cannot leave', text: 'Steps and beads that would send them out leave them standing on the doorstep instead.', said: /\b(?:cannot|nobody can) leave\b/ },

  // ---- beads and moves
  { id: 'bead', sign: 'bead', title: 'Bead', text: 'A trick takes one unless it says otherwise. After the last bead of a string, the customer moves.', said: /\b[Bb]eads?\b/ },
  { id: 'string', sign: 'bead', title: 'String', text: 'A row of beads, usually three. When it is over, the customer makes the announced move.', said: /\bstrings?\b/ },
  { id: 'silent-bead', sign: 'silent', title: 'Silent bead', text: 'A bead that passes while you say nothing: every swallow after the first on a string.', said: /\bsilent beads?\b|\b(?:in|passes?) silence\b/ },
  { id: 'quick', sign: 'quick', title: 'Quick', text: 'Takes no bead, so it brings no move nearer and sends nobody off the doorstep.', said: /\bQuick\b/, explained: /takes? no bead/i },
  { id: 'once', sign: 'once', title: 'Once', text: 'Gone after one use. It is back for the next customer.', said: /\bOnce(?=\.)/, explained: /gone until the next customer/ },
  { id: 'skip', sign: 'skip', title: 'Skips a move', text: 'The string ends, but the customer does nothing.', said: /\bskips?\b/ },
  { id: 'move', sign: 'skip', title: 'Move', text: 'What the customer does at the end of a string. Their bubble shows it in advance.', said: /\b(?:every|next|first|last|third|two|after a|their) moves?\b/i },
  { id: 'again', sign: 'again', title: 'One more time', text: 'The trick does everything it says once more. Several of these add up.', said: /\bmore times?\b|\bhappens again\b/ },
  { id: 'swallow', sign: 'swallow', title: 'Swallow', text: 'Throw a trick away unplayed and draw another. The first on every string takes no bead.', said: /\bswallow(?:s|ed|ing)?\b/ },

  // ---- the end of a haggle
  { id: 'shake', sign: 'shake', title: 'Shake', text: 'They pull 1 back, then your top trick is flipped. If the grip holds, you gain coins.', said: /\b[Ss]hakes?\b|\bhandshakes?\b/ },
  { id: 'risky', sign: 'break', title: 'Risky shake', text: 'A shake that at least one trick in your pile would break. The riskier, the more it pays.', said: /\brisky shakes?\b/i },
  { id: 'grip', sign: 'break', title: 'Grip', text: 'It breaks when a shake takes them out of reach. Then they walk away: last call.', said: /\bgrip\b|\b(?:first|a) break\b/ },
  { id: 'reach', sign: 'shake', title: 'Reach', text: 'How near they must stand for a handshake: usually on tile 2 or closer.', said: /\b(?:within|your|out of|in) reach\b|\b[Yy]ou can reach\b/ },
  { id: 'take-hand', sign: 'shake', title: 'Take their hand', text: 'The talking is over and the shakes begin. They must be within reach.', said: /\btakes? (?:their|his|her) hand\b/ },
  { id: 'flipped', sign: 'flipped', title: 'Flipped', text: 'Turned over in a handshake. A trick then only moves their feet, unless it says otherwise.', said: /\bFlipped\b|\bflipped\b/ },
  { id: 'last-call', sign: 'door', title: 'Last call', text: 'They are walking away. Shout half price, which is certain, or gamble for the full price.', said: /\b[Ll]ast call\b|\bshouts?\b/ },
  { id: 'full-price', sign: 'coin', title: 'Full price', text: 'The next trick must be CHARM. Then they pay ×3 through the door, ×1 after a broken grip.', said: /\bfull[ -]price\b/ },
  { id: 'half-price', sign: 'falls', title: 'Half price', text: 'Shouted before anything else, it always works. They come back and pay half.', said: /\bhalf price\b/i },
  { id: 'dizzy', sign: 'again', title: 'Dizzy', text: 'After 99 tricks in one go they sit down and buy at once.', said: /\bdizzy\b/ },

  // ---- the price
  { id: 'worth', sign: 'coin', title: 'Worth', text: 'The price a haggle starts at. It goes up every morning.', said: /(?<=\bgoods\b.*)\bworth\b/ },
  { id: 'falls', sign: 'falls', title: 'The price falls', text: 'Every effect that lowers the price counts once. In a handshake, no trick lowers it.', said: /\bprice (?:has )?(?:falls|fallen|fell)\b/ },
  { id: 'rent', sign: 'rent', title: 'Rent', text: 'What the landlord wants from this customer. If you are short, he eats a biscuit, or half.', said: /\brents?\b/ },
  { id: 'biscuit', sign: 'biscuit', title: 'Biscuit', text: 'The landlord eats them when the rent is short. When none is left, you lose the shop.', said: /\bbiscuits?\b/ },
  { id: 'favour', sign: 'favour', title: 'Favour', text: 'Buys things at the night market, or has something dealt to you again.', said: /\bfavours?\b/ },

  // ---- people
  { id: 'regular', sign: 'stool', title: 'Regular', text: 'A customer you have won over. They sit on a stool, and their gift works for you.', said: /\bregulars?\b|\bstools?\b/ },
  { id: 'gift', sign: 'stool', title: 'Gift', text: 'What a regular does for you from the stool.', said: /\bgifts?\b/ },
  { id: 'soft-spot', sign: 'heart', title: 'Soft spot', text: 'Do what it says and still make the sale, and they stay as a regular.', said: /\bsoft spots?\b/ },

  // ---- what piles up
  { id: 'glass', sign: 'glass', title: 'Glass', text: 'A full one holds one step back, then it is empty. Empty ones stay on the counter.', said: /\bglass(?:es)?\b/, explained: /holds? one step/ },
  { id: 'onlooker', sign: 'onlooker', title: 'Onlooker', text: 'Each adds to every PRICE trick: 5 coins on a Monday, more as your words grow.', said: /\bonlookers?\b/, explained: /[Ee]very onlooker adds/ },
  { id: 'doubt', sign: 'doubt', title: 'Doubt', text: 'Junk that says “Really?” Playing it takes a bead. Flipped in a handshake: 2 back.', said: /\bDoubts?\b/ },
  { id: 'extra', sign: 'extra', title: 'Extra', text: 'Each adds to every homecoming: 15 coins on a Monday, more as your words grow.', said: /\bextras?\b/, explained: /[Ee]very extra adds/ },
  { id: 'copy', sign: 'copy', title: 'Copy', text: 'The same trick once more. It lasts until the customer is gone.', said: /\bcop(?:y|ies)\b/, explained: /until the customer is gone/ },
  { id: 'grows', sign: 'grows', title: 'Grows', text: 'Stronger at the end of every string you hold it. Once played, it starts again.', said: /\b[Gg]rows?\b/ },
  { id: 'junk', sign: 'cross', title: 'Junk', text: 'A trick nobody wants. Play it, and it is gone for good.', said: /\b[Jj]unk\b|\bGone after\b/ },

  // ---- tricks
  { id: 'price', sign: 'price', title: 'PRICE', text: 'A trick that raises the price and often drives them back. Its card has a toothed edge.', said: /\bPRICE\b/ },
  { id: 'charm', sign: 'charm', title: 'CHARM', text: 'A trick that mostly brings them closer. Only CHARM wins the full price in a last call.', said: /\bCHARM\b/ },
  { id: 'scheme', sign: 'scheme', title: 'SCHEME', text: 'A trick that does something odd. Its card has a zigzag edge.', said: /\bSCHEME\b/ },
  { id: 'pile', sign: 'pile', title: 'Pile', text: 'The tricks you draw from. When it is empty, the discard is shuffled into a new one.', said: /\bpile\b/ },
  { id: 'discard', sign: 'pile', title: 'Discard', text: 'Where tricks wait after you have played or swallowed them, until the pile is empty.', said: /\bdiscard\b/ },
  { id: 'ribbon', sign: 'ribbon', title: 'Ribbon', text: 'Tied to one trick for the whole run. It changes what that trick does.', said: /\bribbons?\b/ },
]

interface Found { word: Word; from: number; to: number }

/**
 * The words a rule text uses, in order, each once. Signs such as `[back]` count as words.
 * A word inside a longer one is left out ("silent bead" is not a bead), and so is a word that the text itself explains.
 */
export function wordsIn(text: string): Word[] {
  const found = glossary.filter((word) => word.text !== text && !word.explained?.test(text)).flatMap((word) => places(word, text))
  const own = found.filter((a) => !found.some((b) => b !== a && b.from <= a.from && b.to >= a.to && b.to - b.from > a.to - a.from))
  return [...new Set(own.toSorted((a, b) => a.from - b.from).map(({ word }) => word))]
}

const ownSign = new Map(glossary.toReversed().map((word) => [word.sign, word]))

function places(word: Word, text: string): Found[] {
  const said = [...text.matchAll(new RegExp(word.said, `${word.said.flags}g`))]
  const signs = ownSign.get(word.sign) === word ? [...text.matchAll(new RegExp(`\\[${word.sign}\\]`, 'g'))] : []
  return [...said, ...signs].map(({ 0: match, index }) => ({ word, from: index, to: index + match.length }))
}
