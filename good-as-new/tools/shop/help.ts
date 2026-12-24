/**
 * What one can do, the way the game would teach it: what hangs on the wall and what hands are for.
 * Never what to suspect.
 */

export const CARD = [
  'The card on the wall, brown at the corners, in the hand of Sabri Usta:',
  '  Keklik 1300. Cylinder 1 is at the belt. Tappets are counted from the belt as well, 1 to 8.',
  '  Plugs 0.7. Points 0.4. Tappets 0.3, on all eight.',
  '  The belt gives a finger\'s breadth under the thumb. To move the alternator, slacken the nut on its arm and the pivot bolt.',
  '  Lock what you have loosened. Count your nuts.',
].join('\n');

const MAIN = [
  'You are a mechanic. Somebody brings a car, does the noise, and waits. Find out what it is, say what it costs, shake on it, do it, and say what you have done.',
  'Write what you do in plain words. Several things at once go with a semicolon between them.',
  '',
  'PEOPLE. You have three questions: when it does that, since when, who looked at it before, any smell, or whether they did anything to it. You can give tea, send them for a walk, or say you don\'t know yet and keep the car. "Notes" tells you again what was said.',
  'EARS. The engine has to run (start the engine). Listen at the front, left, right, inside, under the car or at the back. Or set the rod on a piece of metal and put your ear to it: rod on the starter motor.',
  'EYES, NOSE, HANDS. Look at one side of the car, or at one part with the lamp. Smell. Feel a part for heat, for shaking, for wet. Rock it. Squeeze a hose, press the belt.',
  'ON THE WALL. The rod. The Scribbler, which draws the noise on paper, with one dot for every turn of the engine. Spanners and screwdrivers. Feeler gauges. A jump lead. A rag. A water bottle, for a splash or a mist. A glass of tea, to drink or to stand on the engine. A card with the numbers of this car.',
  'TIME. Warm it up, wait 10 minutes, let it cool down, leave it overnight if they let you.',
  'THINGS TO TRY. Rev it. Load it on the clutch. Lights on. Pull a plug lead while it runs, swap two plugs or two leads, run it without the belt, spin something by hand, wipe everything dry and see what gets wet first.',
  'WORK. Take off, put back, undo, slacken, tighten, clean, set, fit new or used, pour. What is in the way says so. "Help work" and "help patch" say more.',
  'DEAL. Point at a part and say what you will do and for how much. "Help deal" says more.',
].join('\n');

const MORE: Record<string, string> = {
  work: [
    'Take the horn off. Put the horn back on, and tighten it: what has bolts is not done up by itself. Undo the horn bolt, or slacken it a bit; put the spanner on it to feel whether it is tight. Fit a new horn, a cheap one or a used one.',
    'Clean a part (some have to lie on the cloth for it). Wipe a place dry. Set a gap: set the points to 0.4. Lever the alternator out a bit, or let it back; the bolts have to be slack for that. Fill up with water or oil. Swap plugs 2 and 3.',
  ].join('\n'),
  patch: 'On the shelf: insulating tape, inner tube, wire, cable ties, tights, rope, soap, chewing gum, a tin can and clips, cardboard, kitchen foil, eggs, two-part putty, Engine Molasses. Say what goes where, and how carefully: wrap tape round the washer bottle, carefully. Stuff cardboard in the gap. Wrap inner tube round it, tied with wire. An egg or the Molasses can also go into the water or the oil. "Take the tape off" takes it off.',
  deal: 'Tell them the horn needs a new one, 65. Or that it needs cleaning, or setting right, or that you will mend it for now. Or: nothing wrong with it. Then they have your hand. Every shake you do one thing: hold, give a step, show something (the old part, the strip, the rag, the rod), clap on your number or on theirs, or let go. Watch the hand, the eyebrows, the shoulders and the feet. After the work: start it together and say good as new · it will hold, not forever · something else is coming, and what · no charge. Then "days 3" lets time pass, or "next" calls the next one in. Whoever has a reason comes back. If somebody thanks you, you can nod, or say that was me.',
  look: 'Look at the front, the left, the right, inside, under the car, the back: that tells you what there is. Look at a part by its name: that is the lamp on it. What is hidden says what hides it.',
  listen: 'Start the engine, then listen from any side, rod on any piece of metal, Scribbler on any piece of metal. Rev it, warm it up, and listen again: what changes is half of it.',
};

export function helpOn(what: string, hint: string): string {
  const topic = /\b(patch|tape|material|shelf|bodge)/.test(what) ? 'patch' : /\b(work|bolt|spanner|repair|fit|tool)/.test(what) ? 'work'
    : /\b(deal|price|haggl|pay|money|shake|hand|sell|people|talk)/.test(what) ? 'deal' : /\blook/.test(what) ? 'look' : /\b(listen|hear|rod|scribbl)/.test(what) ? 'listen' : null;
  return `${topic === null ? MAIN : MORE[topic]!}\n\nNow: ${hint}`;
}
