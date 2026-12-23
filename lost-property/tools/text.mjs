/**
 * Plays the logic of the game in a terminal, without pictures.
 *   node tools/text.mjs [--book game|sample] [--day d03 | --case c08] [--how right|weak|wrong] [--do FILE] [--save FILE] [--tidy]
 * --day, --case  start there; everything before it is played by the tidy player, with the outcome of --how
 * --do FILE      takes the actions from a file, one in a line; # begins a comment. Afterwards the keyboard goes on, if there is one.
 * --save FILE    goes on from this save, and keeps it there after every action
 * --tidy         the tidy player plays to the end, and one can read along
 * People, things, spots and lines have numbers that give nothing away: P1, T2, T2.3, L14, N5, S1. People may be called by name, too. Type help.
 */
import fs from 'node:fs';
import readline from 'node:readline';
import { pathToFileURL } from 'node:url';
import { FIELDS } from '../src/story/book.ts';
import { Story } from '../src/story/engine.ts';
import { around, spotsOf, triedText } from '../src/story/look.ts';
import { readSave } from '../src/story/save.ts';
import { jump, playTidy } from '../src/story/tidy.ts';

const HELP = `look            who and what is here       look T1 · look P2 · look room     from near
lamp low|up     how the light falls        open T1 pocket · shut T1 pocket
ask when        at the hatch: name, article, where, when, marks. Others: ask P2 when
note T1.2       what you point at; also a line: note L12      word N3 crumb     your own word under it
show N3 [P2]    to the one at the hatch, or to P2             try T1 [P2]       a thing on a person
                wherever a note is asked for, T1.2 will do: it is noted first
call P2         to the hatch               give T5 P1         from the ninety-day shelf
slip S1         read a slip                frame S1 N3 L12    two grounds; frame S1 1 N3 · empty S1 1
release S1      refuse S1                  drawer S1 T        file a refused slip under T
hand T1 P2      hand over                  back T1            take it back
register T4     what the book asks about it, and what can be written there
register T4 owner P1 N3 N4                 the answer, and two grounds
form9 P2 T1 N3  surrender it, because …    ring 214 [2]       telephone; hint number: matter 2
next            go on, next please         next leave         even if a slip has no stamp
off             lamp off, end of the day   book               slips, register, notes, what was said
save FILE       quit                       {"do":"next"}      any action as data`;

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
/** Why nothing has happened. The game shows it by what moves; here it needs words. */
const WHY = {
  away: 'they are not here', busy: 'somebody still waits for an answer', empty: 'there is nothing in it', field: 'the book does not ask that', filed: 'that is filed', frames: 'it needs two different grounds: notes or lines',
  grounds: 'the matter is closed', letter: 'not under that letter', note: 'there is no such note', number: 'nobody has that number', part: 'it does not open there', same: 'it is so already', slip: 'there is no such slip',
  spot: 'one cannot point at that', thing: 'that is not here', topic: 'there is no such matter', waiting: 'somebody is still waiting: next', waits: 'they do not take it yet',
};

/** The words of a player, and the answers of the game. */
export class TextPlayer {
  constructor(story, print = console.log) {
    this.story = story; this.print = print; this.low = false; this.topics = [];
  }
  get s() { return this.story.save; }
  text(key) { return this.story.ix.strings.get(key) ?? `[${key}]`; }

  // ── numbers that give nothing away
  id(kind, name) { const i = this.list(kind).indexOf(name); return i < 0 ? name : `${kind}${i + 1}`; }
  list(kind) { return Object.keys(kind === 'P' ? this.s.people : kind === 'T' ? this.s.things : this.s.slips); }
  named(kind, word) {
    const m = new RegExp(`^${kind}(\\d+)$`, 'i').exec(word ?? '');
    if (m) return this.list(kind)[m[1] - 1] ?? word;
    const w = String(word ?? '').toLowerCase();
    return this.list(kind).find(id => id === w || (kind === 'P' && this.text(`people.${id}.name`).toLowerCase().split(/\W+/).includes(w))) ?? word;
  }
  person(word) { return word === undefined ? around(this.story).hatch ?? '' : this.named('P', word); }
  /** N3 → 3, L12 → its address; T1.2 is noted first */
  ref(word) {
    if (/^(room|[RTPS]\d*)\.\d+$|^tried$/i.test(word ?? '')) return this.note(word) ?? word;
    const m = /^([NL])(\d+)$/i.exec(word ?? ''), said = m && this.s.said.find(x => x.id === +m[2]);
    return !m ? word : m[1].toUpperCase() === 'N' ? +m[2] : said ? `line:${said.key}` : word;
  }
  showRef(ref) {
    if (ref === null) return '(empty)';
    if (typeof ref === 'number') { const n = this.s.notes.find(x => x.id === ref); return n ? `N${ref} ${this.spot(n.src, n.low)}${n.word ? ` “${n.word}”` : ''}` : `N${ref}`; }
    const said = this.s.said.find(x => `line:${x.key}` === ref);
    return said ? `L${said.id} “${this.text(said.key)}”` : ref;
  }
  root(word) { return /^room$|^R$/i.test(word) ? 'room' : /^S\d+$/i.test(word) ? `slip:${this.named('S', word)}` : this.named('P', this.named('T', word)); }
  rootId(root) { return root === 'room' ? 'room' : root.startsWith('slip:') ? this.id('S', root.slice(5)) : root in this.s.things ? this.id('T', root) : this.id('P', root); }
  /** T1.2 → its address */
  src(word) {
    const m = /^(room|[RTPS]\d*)\.(\d+)$/i.exec(word ?? '');
    if (/^L\d+$/i.test(word ?? '')) return this.ref(word);
    if (/^tried$/i.test(word ?? '')) return this.s.tried.at(-1) ?? word;
    return m ? spotsOf(this.story, this.root(m[1]))[m[2] - 1]?.src ?? word : word;
  }
  /** An address in words. */
  spot(src, low) {
    if (src.startsWith('line:')) return this.showRef(src);
    if (src.startsWith('try:')) return `${this.id('T', src.slice(4).split('@')[0])} on ${this.id('P', src.split('@')[1].split('+')[0])}: ${triedText(this.story, src) ?? 'nothing to speak of.'}`;
    const root = src.slice(0, src.indexOf('#')), spots = spotsOf(this.story, root), i = spots.findIndex(x => x.src === src);
    return `${this.rootId(root)}${i < 0 ? '' : `.${i + 1}`}${low ? ' in low light' : ''}: ${i < 0 ? '' : this.seen(spots[i], low)}`;
  }
  seen(spot, low) { return (low ? [spot.text, spot.low] : [spot.text]).filter(Boolean).join(' '); }
  name(who) { return who === 'registry' ? 'THE REGISTRY' : who === 'paper' ? 'THE PAPER' : `${who in this.s.people ? `${this.id('P', who)} ` : ''}${this.text(`people.${who}.name`)}`; }

  // ── what there is
  around() {
    const { story, s, print } = this, a = around(story), day = story.ix.days.find(d => d.n === s.day);
    print(`— day ${s.day} (${day?.date ?? ''}), ${s.clock}${s.now ? '' : story.nextItem() ? '. Somebody is waiting: next' : '. Nobody is waiting: off'} —`);
    if (a.hatch) print(`At the hatch: ${this.name(a.hatch)}`);
    if (a.others.length) print(`Also here: ${a.others.map(p => `${this.name(p)} (${story.q.here(p)})`).join(', ')}`);
    const things = (label, list) => { if (list.length) print(`${label}: ${list.map(t => this.thing(t)).join(' · ')}`); };
    things('On the desk', a.desk); things('On the shelves', a.shelf); things('Ninety-day shelf', a.gifts);
    if (a.slips.length) print(`Slips to stamp: ${a.slips.map(id => `${this.id('S', id)} (${this.text(`${id}.slip.name`)})`).join(', ')}`);
  }
  thing(t) {
    const parts = Object.keys(this.story.ix.things.get(t)?.parts ?? {}), open = this.s.things[t].open, first = spotsOf(this.story, t)[0]?.text ?? '';
    return `${this.id('T', t)}${first ? ` “${first.length > 44 ? first.slice(0, 43) + '…' : first}”` : ''}${parts.length ? ` [${parts.map(p => `${p}: ${open.includes(p) ? 'open' : 'shut'}`).join(', ')}]` : ''}`;
  }
  look(word) {
    if (!word) return this.around();
    const root = this.root(word), spots = spotsOf(this.story, root), here = root === 'room' || root.startsWith('slip:') || root in this.s.things || this.story.q.here(root) !== 'away';
    if (!here || !spots.length) return this.print('There is nothing to see there.');
    if (root in this.s.things) this.print(this.thing(root));
    spots.forEach((x, i) => this.print(`  ${this.rootId(root)}.${i + 1}  ${this.seen(x, this.low)}`));
    if (this.low) this.print('  (The lamp is low.)');
  }
  slip(id) {
    const s = this.s.slips[id];
    if (!s) return this.print('No such slip.');
    this.print(`${this.id('S', id)}  ${s.state === 'open' ? 'not stamped' : `${s.verdict ?? 'settled'} (${s.state})`}`);
    this.look(this.id('S', id));
    s.frames.forEach((f, i) => this.print(`  ground ${i + 1}: ${this.showRef(f)}`));
  }
  book() {
    const { s, print } = this;
    for (const [id, x] of Object.entries(s.slips)) print(`${this.id('S', id)} ${this.text(`${id}.slip.name`)}: ${x.state} ${x.verdict ?? ''}`);
    for (const [id, e] of Object.entries(s.register)) { const cut = id.lastIndexOf('.'); print(`${this.id('T', id.slice(0, cut))} ${id.slice(cut + 1)}: ${this.id('P', e.value)} (${e.state})`); }
    for (const n of s.notes) print(this.showRef(n.id));
    for (const l of s.said) print(`L${l.id} ${this.name(l.who)}${l.spoiled ? ' (you had shown them)' : ''}: ${this.text(l.key)}`);
  }

  /** What the book of the finds asks about a thing, and what may stand there. */
  fields(thing) {
    const { story, s, print } = this, find = story.ix.finds.get(thing);
    if (!find) return print('That is not in the book of the finds.');
    print(`${this.thing(thing)}`);
    const people = Object.keys(s.people).filter(p => s.people[p] && this.text(`people.${p}.name`)).map(p => this.name(p)).join(', ');
    const can = {
      owner: `whose it is: a person (${people})`, lostby: 'who lost it: a person, an office, or ditto',
      loston: 'the day it was lost: 12 Nov, 1 Nov …', lostat: 'where it was lost', damagedby: `the damage done since: one of its spots (${this.id('T', thing)}.1 …)`,
    };
    for (const field of FIELDS) { const e = s.register[`${thing}.${field}`]; print(`  ${field.padEnd(10)} ${can[field]}${e ? `   — written: ${this.value(field, e.value)} (${e.state})` : ''}`); }
  }
  value(field, value) { return field === 'loston' || value === 'ditto' || value === 'office' ? value : field === 'damagedby' ? value : this.id('P', value); }
  /** 12 Nov, 12 November, Nov 12, 12.11., 11-12 → 11-12 */
  static date(words) {
    const all = words.join(' ').toLowerCase(), month = MONTHS.findIndex(m => all.includes(m)) + 1, n = (all.match(/\d+/g) ?? []).map(Number), two = x => String(x).padStart(2, '0');
    if (month && n.length) return `${two(month)}-${two(n[0])}`;
    if (n.length < 2) return words.join(' ');
    return /^\d+-\d+$/.test(all) ? `${two(n[0])}-${two(n[1])}` : `${two(n[1])}-${two(n[0])}`;
  }
  /** register T4 owner Tripp N3 T2.1 · register T4 loston 12 Nov N3 L4 */
  register(w) {
    const thing = this.named('T', w[0]), field = FIELDS.find(f => f === (w[1] ?? '').toLowerCase().replace(/[^a-z]/g, ''));
    if (!field) return this.fields(thing);
    const rest = w.slice(2), isRef = x => /^([NL]\d+|(room|[RTPS]\d*)\.\d+|tried)$/i.test(x), at = field === 'damagedby' ? 1 : Math.max(rest.findIndex(isRef), 0) || rest.length;
    const words = rest.slice(0, at), grounds = rest.slice(at).filter(isRef);
    if (!words.length) return this.fields(thing);
    const value = field === 'loston' ? TextPlayer.date(words) : field === 'damagedby' ? this.src(words[0]).split('#').at(-1) : words.map(x => this.named('P', x)).find(x => x in this.s.people) ?? words[0].toLowerCase();
    this.act({ do: 'register', thing, field, value, pair: grounds.length === 2 ? grounds.map(x => this.ref(x)) : null });
  }

  // ── what happens
  /** Notes what somebody points at; the number of the note, or nothing. */
  note(word) {
    const src = this.src(word) ?? '';
    if (!/[#:]/.test(src)) return void this.print('Point at something: note T1.2');
    return this.act({ do: 'note', src, low: this.low && src.includes('#'), view: null }).find(e => e.ev === 'noted')?.note;
  }
  tell(events) {
    const { print } = this, PLACE = { hatch: 'comes to the hatch', bench: 'sits down on the bench', door: 'stands by the door', window: 'stands by the window' };
    for (const e of events) switch (e.ev) {
      case 'line': print(`L${e.id} ${this.name(e.who)}${e.by ? ` (${e.by})` : ''}: ${this.text(e.key)}`); break;
      case 'slip': print(`${this.id('S', e.slip)} A slip: ${['name', 'article', 'where', 'when', 'marks'].map(h => this.text(`${e.slip}.slip.${h}`)).join(' | ')}`); break;
      case 'answer': print(`    THE REGISTRY: ${this.text(e.say)}`); break;
      case 'noted': print(`Noted: ${this.showRef(e.note)}`); break;
      case 'framed': print(`${this.id('S', e.slip)} ground ${e.slot + 1}: ${this.showRef(e.note)}`); break;
      case 'opened': print(`${this.id('T', e.thing)} ${e.part}: ${e.to ? 'open' : 'shut'}`); break;
      case 'tried': print(`${this.spot(e.src)}   (to note it: note tried)`); break;
      case 'drawer': print(`${this.id('S', e.slip)} lies under ${e.letter}.`); break;
      case 'signed': print(`${this.name(e.who)} signs Form 9 for ${this.id('T', e.thing)}.`); break;
      case 'topics':
        this.topics = e.topics;
        if (!e.topics.length) print('  Nothing is open.');
        e.topics.forEach((t, i) => print(`  ${i + 1}  ${this.text(t.key)} (${t.steps} of 3 told)`));
        break;
      case 'day': print(`\n═══ day ${this.story.ix.days.find(d => d.id === e.day)?.n} ═══`); break;
      case 'end': print('\n═══ the end ═══'); break;
      case 'nothing': print(e.say ? `    ${this.text(e.say)}` : `(nothing: ${WHY[e.why] ?? e.why})`); break;
      case 'beat': {
        const b = e.beat;
        if ('arrive' in b) print(`* ${this.name(b.arrive)} ${PLACE[b.at ?? 'hatch']}.`);
        else if ('call' in b) print(`* ${this.name(b.call)} comes to the hatch.`);
        else if ('leave' in b) print(`* ${this.name(b.leave)} leaves.`);
        else if ('put' in b) print(`* There is ${this.thing(b.put)}`);
        else if ('take' in b) print(`* ${this.id('T', b.take)} leaves the office${b.by ? ` with ${this.name(b.by)}` : ''}.`);
        break;
      }
      default:
    }
  }
  act(a) {
    const events = this.story.do(a);
    this.tell(events);
    this.clicked();
    return events;
  }
  /** Whoever reads goes on at their own speed; no line has to be clicked away. */
  clicked() { while (this.s.unplayed.length) this.story.do({ do: 'next' }); }

  /** One line of input. False if the player wants to go. */
  line(input) {
    const line = input.replace(/(^|\s)#\s.*$|^#.*$/, '').trim(), [verb = '', ...w] = line.split(/\s+/), slot = w[1] === '1' || w[1] === '2' ? w[1] - 1 : undefined;
    if (!line) return true;
    if (line.startsWith('{')) { this.act(JSON.parse(line)); return true; }
    const S = () => this.named('S', w[0]), T = i => this.named('T', w[i]);
    switch (verb.toLowerCase()) {
      case 'help': case '?': this.print(HELP); break;
      case 'look': case 'l': this.look(w[0]); break;
      case 'lamp': this.low = w[0] === 'low'; this.print(this.low ? 'The lamp is low.' : 'The lamp is up.'); break;
      case 'open': case 'shut': this.act({ do: 'open', thing: T(0), part: w[1] ?? '', to: verb === 'open' }); break;
      case 'note': this.note(w[0]); break;
      case 'word': this.act({ do: 'word', note: this.ref(w[0]), text: w.slice(1).join(' ') }); break;
      case 'ask': this.act({ do: 'ask', who: this.person(w[1] ? w[0] : undefined), heading: w[1] ?? w[0] }); break;
      case 'show': this.act({ do: 'show', note: this.ref(w[0]) ?? '', who: this.person(w[1]) }); break;
      case 'try': this.act({ do: 'try', thing: T(0), who: this.person(w[1]) }); break;
      case 'call': this.act({ do: 'call', who: this.person(w[0]) }); break;
      case 'give': this.act({ do: 'give', thing: T(0), who: this.person(w[1]) }); break;
      case 'slip': this.slip(S()); break;
      case 'frame':
        if (slot === undefined) w.slice(1, 3).forEach((x, i) => this.act({ do: 'frame', slip: S(), slot: i, note: this.ref(x) }));
        else this.act({ do: 'frame', slip: S(), slot, note: this.ref(w[2]) ?? '' });
        break;
      case 'empty': this.act({ do: 'frame', slip: S(), slot: slot ?? 0, note: null }); break;
      case 'release': case 'refuse': this.act({ do: 'stamp', slip: S(), verdict: verb === 'release' ? 'released' : 'refused' }); break;
      case 'drawer': this.act({ do: 'drawer', slip: S(), letter: w[1] ?? '' }); break;
      case 'hand': this.act({ do: 'handover', thing: T(0), who: this.person(w[1]) }); break;
      case 'back': this.act({ do: 'handover', thing: T(0), who: null }); break;
      case 'register': this.register(w); break;
      case 'form9': this.act({ do: 'form9', who: this.person(w[0]), thing: T(1), because: this.ref(w[2]) ?? null }); break;
      case 'ring': this.act({ do: 'ring', number: w[0] ?? '', ...(w[1] ? { topic: this.topics[w[1] - 1]?.id ?? w[1] } : {}) }); break;
      case 'next': case 'n': this.act({ do: 'next', ...(w[0] === 'leave' ? { leave: true } : {}) }); break;
      case 'off': this.act({ do: 'lampoff' }); break;
      case 'book': this.book(); break;
      case 'save': fs.writeFileSync(w[0] ?? 'save.json', JSON.stringify(this.s)); this.print('Saved.'); break;
      case 'quit': case 'q': return false;
      default: this.print(`“${verb}”? Type help.`);
    }
    return true;
  }
}

async function main(argv) {
  const opt = name => { const i = argv.indexOf(`--${name}`), v = argv[i + 1]; return i < 0 ? undefined : !v || v.startsWith('--') ? '' : v; };
  const { game } = await import('../src/story/content.ts'), { sample } = await import('../src/story/sample/index.ts');
  const book = opt('book') === 'sample' || (opt('book') !== 'game' && !game.days.length) ? sample : game, how = () => opt('how') || 'right', file = opt('save');
  let story;
  if (file && fs.existsSync(file)) {
    const fresh = new Story(book), kept = readSave(fresh.ix, fs.readFileSync(file, 'utf8'));
    if (!kept) { console.error(`${file} is no save of this book.`); process.exitCode = 1; return; }
    story = new Story(fresh.ix, kept);
  } else story = opt('case') || opt('day') ? jump(book, opt('case') || opt('day'), how) : new Story(book);
  const player = new TextPlayer(story), keep = () => { if (file) fs.writeFileSync(file, JSON.stringify(story.save)); };
  player.tell(story.save.unplayed);
  player.clicked();
  if (argv.includes('--tidy')) return playTidy(story, { how, log: (a, e) => { if (a.do !== 'next' || e.length) { console.log(`> ${JSON.stringify(a)}`); player.tell(e); } } });
  if (opt('do')) {
    for (const line of fs.readFileSync(opt('do'), 'utf8').split('\n')) {
      if (line.trim()) console.log(`> ${line}`);
      if (!player.line(line)) return;
      keep();
    }
    if (!process.stdin.isTTY) return;
  }
  player.around();
  const input = readline.createInterface({ input: process.stdin, output: process.stdout, prompt: '> ' });
  input.prompt();
  for await (const line of input) {
    let on = true;
    try { on = player.line(line); } catch (e) { console.log(`(${e.message})`); }
    if (!on) break;
    keep(); input.prompt();
  }
  input.close();
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main(process.argv.slice(2));
