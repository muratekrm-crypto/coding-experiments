/**
 * One line of what somebody typed, made plain and then eaten up bit by bit: a verb, a part, a number.
 * Whatever is left at the end is something the shop hasn't understood, and it says so instead of
 * doing half of what was meant.
 */

const TENS: Record<string, number> = { twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
const UNITS: Record<string, number> = {
  two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12,
  thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19,
};
const NTH: Record<string, number> = { first: 1, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6, seventh: 7, eighth: 8 };
const NUMBERED = 'spark plug|plug lead|plug|lead|tappet|valve|cylinder|nut|bolt|screw|stud|clip|hanger|wire|cable|rocker|gap';

/** "a hundred and twenty" is 120, "the second plug" is plug 2. "The new one" stays what it is. */
function digits(text: string): string {
  const small = [...Object.keys(TENS), ...Object.keys(UNITS)].join('|');
  return text
    .replace(new RegExp(`\\b(${Object.keys(TENS).join('|')})[ -](one|${Object.keys(UNITS).join('|')})\\b`, 'g'), (_, ten: string, unit: string) => String(TENS[ten]! + (UNITS[unit] ?? 1)))
    .replace(new RegExp(`\\b(${small})\\b`, 'g'), (word) => String(TENS[word] ?? UNITS[word]))
    .replace(/\b(a|one|\d) hundred(?: and)?(?: (\d+))?\b/g, (_, many: string, more?: string) => String((Number(many) || 1) * 100 + Number(more ?? 0)))
    .replace(new RegExp(`\\b(${Object.keys(NTH).join('|')}) (${NUMBERED})\\b`, 'g'), (_, nth: string, what: string) => `${what} ${NTH[nth]}`)
    .replace(new RegExp(`\\b(${NUMBERED}) (?:number |no |nr |# ?)?(one|\\d+)\\b`, 'g'), (_, what: string, n: string) => `${what} ${n === 'one' ? 1 : n}`)
    .replace(new RegExp(`\\b(\\d)(?:st|nd|rd|th) (${NUMBERED})\\b`, 'g'), '$2 $1')
    .replace(new RegExp(`\\b(?:number|no|nr) (one|\\d) (${NUMBERED})\\b`, 'g'), (_, n: string, what: string) => `${what} ${n === 'one' ? 1 : n}`);
}

/** Small letters, no accents, no commas, and none of the words people put round everything. */
export function plain(text: string): string {
  const bare = text.toLowerCase().replaceAll('ı', 'i').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[’'`]/g, '').replace(/[“”"!?,:()[\]*_]/g, ' ').replace(/\.(?!\d)/g, ' ').replace(/(\d),(\d)/g, '$1.$2').replace(/ - | – /g, ' ');
  return digits(` ${bare} `.replace(/\s+/g, ' '))
    // "Leads 3 and 4" are lead 3 and lead 4.
    .replace(/\b(spark plug|plug lead|plug|lead|tappet|cylinder)s (\d(?:(?: and| &)? \d)+)\b/g, (_, what: string, all: string) => (all.match(/\d/g) ?? []).map((n) => `${what} ${n}`).join(' and '))
    .replace(/\b(the|a|an|my|your|his|her|their|this|that|these|those|some) (?=\S)/g, '').replace(/ (the|a|an|my|your|his|their) *$/, '')
    .replace(/\s+/g, ' ').trim();
}

const POLITE = /^(please|ok|okay|now|well|ah|oh|right|yes|damn|alright|hm+|so|let me|lets|let us|i|you|we|id|ill|im|want to|wanna|would|like to|try to|try and|attempt to|can|could|may|go and|going to|gonna|will|just|and|then|also|have to|need to|should|must|do|carefully|quickly|gently|slowly|again|proceed to|start to|begin to|get up and)(?= \S)/;

/** Without the "could I please just" in front of it. */
export function begin(text: string): string {
  let bare = text;
  // "Try the nuts" and "do it up" are verbs of their own.
  while (POLITE.test(bare) && !/^do (it|them|up|nothing)\b/.test(bare)) bare = bare.replace(POLITE, '').trim();
  return bare;
}

/** Why one looks and what for doesn't change what one does. */
const PURPOSE = / (to see|to check|to find out|to hear|to feel|to make sure|to know|and see|and check|and feel|and look|and listen to what|looking for|look for|listening for|searching for|for signs|for (?:any |more )?(?:cracks?|leaks?|play|wear|damage|water|oil|soot|rust|noises?|sounds?|anything|trouble|clues|wetness|drips|dirt|wobble|looseness|heat|sparks?)|if|whether|because|since it|so that|in case|how it|how they|what it|what they|what happens)\b.*$/;

const FILLER = new Set(('it them they thing part car keklik engine s there here again once more very quite really well then now too also just please '
  + 'carefully closely closer slowly gently quickly properly firmly briefly hard bit little of on in at to from with by for off up down out over into onto upon back and or '
  + 'around round near next beside behind under underneath inside above through against along all every each both one ones new old side end top '
  + 'own bare hand hands finger fingers thumb palm ear ears eyes eye nose myself me us him her while still yet so as is are be right left front rear '
  + 'first second time moment minute minutes whole entire same other another any thoroughly good proper usual some more less half way first-hand cold warm hot '
  + 'running engines cars lamp torch light flashlight spanner wrench screwdriver tool tools rag cloth rod stick scribbler needle position place where was were before').split(' '));

/** "Plug 1" is no amount. */
const AMOUNT = new RegExp(`(?<![\\w.])(?<!\\b(?:${NUMBERED}) )(\\d+(?:\\.\\d+)?) ?(liras?|tl|lire|mm|millimet(?:er|re)s?|litres?|liters?|l|bar|minutes?|mins?|days?|nights?|cm)?(?![\\w])`);

export class Line {
  private left: string;
  readonly text: string;

  constructor(text: string) {
    this.text = text;
    this.left = ` ${text} `;
  }

  /** What hasn't been understood so far. */
  get rest(): string { return this.left.replaceAll('·', ' ').replace(/\s+/g, ' ').trim(); }

  /** Where it stands, or -1. */
  at(what: RegExp): number { return this.left.search(what); }
  has(what: RegExp): boolean { return what.test(this.left); }

  /** Eats what fits, and hands it over. */
  take(what: RegExp): RegExpMatchArray | null {
    const found = this.left.match(what);
    if (found !== null) this.left = `${this.left.slice(0, found.index)} · ${this.left.slice(found.index! + found[0].length)}`.replace(/\s+/g, ' ');
    return found;
  }

  /** The reason somebody gives for doing it. */
  purpose(): void { this.left = this.left.replace(PURPOSE, ' '); }

  /** A number with whatever unit stands behind it. */
  number(): number | null {
    const found = this.take(AMOUNT);
    if (found === null) return null;
    return Number(found[1]) * (found[2] === 'cm' ? 10 : 1);
  }

  /** Words nobody has found a meaning for. */
  strange(): string[] {
    return this.rest.split(' ').filter((word) => word !== '' && !FILLER.has(word));
  }
}

/** How many letters have to change. */
export function distance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) {
      next.push(Math.min(row[j]! + 1, next[j - 1]! + 1, row[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1)));
    }
    row = next;
  }
  return row[b.length]!;
}

const VERBS = 'rod|scribbler|look|examine|inspect|check|listen|put|hold|take|remove|undo|unscrew|loosen|slacken|tighten|start|stop|rev|press|push|pull|swap|wipe|clean|spray|splash|pour|fill|ask|tell|say|give|send|offer|wait|warm|smell|sniff|feel|touch|rock|shake|spin|squeeze|twist|turn|switch|walk|go|sit|get|fit|replace|install|refit|set|adjust|lever|wrap|tape|tie|stuff|show|clap|let|point|sleep|leave|fetch|draw|read|help|crank|run|mend|patch|screw|bolt|shut|kill|charge|jump|test|lie|stand|top|scrape|seat|connect|disconnect|reconnect|drain|mist|measure|wiggle|wobble|grab|brush|scrape|unplug|unbolt|slide|swing|pry|peel|reattach|accelerate|crawl|climb|hit';

/** What takes a whole sentence to say. */
const WHOLE = /^\s*(point|tell|say|i ?(dont|don't|do not) know|not sure|start (it|the engine) together)\b|\b(wipe|dry|clean)\b.*\b(everything|all|engine|down|dry|off)\b.*\b(run|watch|wait|see|warm|hot|look)\b|\bbelt (off )?and (run|start|listen)\b|\bbelt off,? (and )?(run|start|listen)\b|\blights?\b.*\b(spray|mist|splash|sprinkle)\b|\bhandbrake\b.*\bclutch\b/i;

/** Several things in one line, one after the other. "And" only splits before another verb. */
export function split(line: string): string[] {
  const all = line.split(/;|\n|[.?!]\s+(?=\S)|\bthen\b/i)
    .flatMap((one) => WHOLE.test(one) ? [one] : one.split(new RegExp(`(?:,| and| &)(?: and)?(?: also| now| again)? (?=(?:(?:${VERBS})\\b(?!s| test\\b))|from the |[a-z ]+ (?:back on|back in|off|on)(?:$|,| and))`, 'i')))
    .map((one) => one.replace(/^[\s,]*(?:and\s)?|[\s,.]*$/gi, '')).filter((one) => one !== '');
  // "Listen in front, then from the left" is listening twice, and "take the belt off, then the fan" is taking off two things.
  let [verb, tail] = ['', ''];
  return all.map((one) => {
    if (/^(from|at|in|on|under|behind|inside) /i.test(one) && /^(listen|look|rod|scribbler|feel|smell)$/i.test(verb)) return `${verb} ${one}`;
    if (/^(the|both|all|plug|lead) /i.test(one) && verb !== '') return `${verb} ${one}${/ (off|out|back|on|up|again)$/i.test(one) ? '' : tail}`;
    const said = one.match(/^([a-z]+)\b.*?((?: (?:off|out|back|on|up|again))*)$/i);
    [verb, tail] = [said?.[1] ?? '', said?.[2] ?? ''];
    return one;
  });
}
