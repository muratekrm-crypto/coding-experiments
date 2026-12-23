/**
 * The tidy player: solves any case from its data alone, with the same actions a real player has.
 * It makes the state for a jump to a later day, and it is the lint's proof that a case can be solved.
 */
import { type FactAt, type Index, type Plea, type SlipDef, baseOf, pairOf, sideOf } from './book.ts';
import { Story } from './engine.ts';
import type { Action, Book, Case, CaseId, Event, FactId, Field, Grounds, PersonId, Ref, Save, Scene, Src, Verdict } from './types.ts';

/** right: good grounds · weak: right verdicts, three stamps without grounds · wrong: the wrong one, where there is a wrong one */
export type How = 'right' | 'weak' | 'wrong';
export interface TidyOptions {
  how?: (c: CaseId) => How;
  /** Looked at before every step. */
  stop?: (s: Story) => boolean;
  log?: (a: Action, events: Event[]) => void;
}

export function playTidy(story: Story, o: TidyOptions = {}): void {
  const { ix, q } = story;
  const save = (): Save => story.save;
  const act = (a: Action): Event[] => { const e = story.do(a); o.log?.(a, e); return e; };
  const flush = (): void => { while (save().unplayed.length) act({ do: 'next' }); };
  const stop = (): boolean => save().over || !!o.stop?.(story);
  const fail = (where: string): never => { throw new Error(`The tidy player is stuck: ${where}. Give it a way with 'tidy'.`); };
  let plea: Plea | undefined;
  const proves = (r: Ref, f: FactId): boolean => ix.carried(save(), r, plea).live.includes(f);
  const near = (who: PersonId): boolean => q.here(who) !== 'away';

  // ── finding evidence
  const note = (src: Src, low = false): Ref | undefined => { const e = act({ do: 'note', src, low, view: null }).find(x => x.ev === 'noted'); return e?.note; };
  const gather = (fact: FactId, depth = 0): Ref | undefined => {
    const have = [...save().notes.filter(n => !n.by).map(n => n.id), ...save().said.map(s => `line:${s.key}`)].find(r => proves(r, fact));
    if (have !== undefined || depth > 3) return have;
    const rank = (f: FactAt): number => (f.src.startsWith('line:') ? 2 : f.src.startsWith('try:') ? 1 : 0);
    for (const f of [...(ix.facts.get(fact) ?? [])].sort((a, b) => rank(a) - rank(b))) {
      const r = f.src.startsWith('line:') ? hear(f.src.slice(5), depth) : f.src.startsWith('try:') ? tryOn(f.src) : spot(f.src, !!f.low);
      if (r !== undefined && proves(r, fact)) return r;
    }
    return undefined;
  };
  const spot = (src: Src, low: boolean): Ref | undefined => {
    const root = baseOf(src)!;
    let region = src.slice(root.length + 1);
    if (root.startsWith('slip:')) { if (!save().slips[root.slice(5)]) return undefined; if (region === '*') region = 'name'; }
    else if (ix.people.has(root)) { if (!near(root) || !story.find(root, [`look.${region}`])) return undefined; }
    else if (root !== 'room') {
      const held = ix.heldBy.get(root);
      if (!save().things[root] && held && save().things[held.thing]) act({ do: 'open', thing: held.thing, part: held.part, to: true });
      if (!save().things[root]) return undefined;
      if (region === '*') region = ix.regions.get(root)?.[0] ?? '*';
      for (const [part, p] of Object.entries(ix.things.get(root)?.parts ?? {})) if (p.shows?.includes(region)) act({ do: 'open', thing: root, part, to: true });
    }
    return note(`${root}#${region}`, low);
  };
  const tryOn = (src: Src): Ref | undefined => {
    const [head, ...flags] = src.slice(4).split('+'), [thing, who] = head!.split('@');
    if (!thing || !who || !near(who) || !q.has(thing)) return undefined;
    for (const [part, p] of Object.entries(ix.things.get(thing)?.parts ?? {})) if (p.flag) act({ do: 'open', thing, part, to: p.flag.startsWith('!') ? !flags.includes(p.flag.slice(1)) : flags.includes(p.flag) });
    act({ do: 'try', who, thing });
    return note(src);
  };
  /** Gets somebody to say a line: by asking, or by showing or trying what the line is an answer to. */
  const hear = (key: string, depth: number): Ref | undefined => {
    const m = /^(.*?)\.(ask|show|try)\.(.+?)(?:\.(\d+))?$/.exec(key), who = ix.speaker(key);
    const got = (): Ref | undefined => { const s = save().said.find(x => x.key === key || x.key.startsWith(key + '.')); return s && `line:${s.key}`; };
    if (!m || !who || !near(who)) return got();
    if (m[2] === 'ask') {
      if (q.here(who) !== 'hatch') act({ do: 'call', who });
      for (let i = 0; i <= Number(m[4] ?? 0) && !got(); i++) act({ do: 'ask', who, heading: m[3] as 'name' });
    } else if (m[2] === 'show') {
      const what = m[3]!, r = ix.facts.has(what) ? gather(what, depth + 1) : spot(what.includes('#') ? what : `${what}#*`, false);
      if (r !== undefined) act({ do: 'show', who, note: r });
    } else act({ do: 'try', who, thing: m[3]!.split('+')[0]! });
    return got();
  };
  const evidence = (all: Grounds[], what?: Plea): [Ref, Ref] | undefined => {
    plea = what;
    for (const g of all) for (const a of sideOf(pairOf(g)[0])) for (const b of sideOf(pairOf(g)[1])) {
      const x = gather(a), y = x === undefined ? undefined : gather(b);
      if (x !== undefined && y !== undefined && x !== y) return [x, y];
    }
    return undefined;
  };

  // ── a case
  const frames = (slip: string, pair: [Ref, Ref]): void => pair.forEach((n, i) => act({ do: 'frame', slip, slot: i as 0 | 1, note: n }));
  const wave = (d: SlipDef, verdict: Verdict): void => {
    const junk = ['room#floor', 'room#ceiling'].map(src => note(src)!) as [Ref, Ref];
    for (let i = 0; i < 3 && save().slips[d.id]?.state === 'open'; i++) { frames(d.id, junk); act({ do: 'stamp', slip: d.id, verdict }); }
    if (save().slips[d.id]?.state === 'open') file(d); // this one does not stand without grounds
  };
  const file = (d: SlipDef): void => {
    const verdict = d.claim.released?.length ? 'released' : 'refused', pair = evidence(d[verdict], { slip: d, verdict });
    if (!pair) return fail(`no pair for ${d.id} ${verdict} can be found`);
    if (save().slips[d.id]?.state !== 'open') return; // looking for evidence has changed something
    frames(d.id, pair);
    act({ do: 'stamp', slip: d.id, verdict });
  };
  const playCase = (c: Case): void => {
    const how = o.how?.(c.id) ?? 'right', here = `case:${c.id}`, all = [...ix.slips.values()].filter(d => d.case === c);
    flush(); c.tidy?.forEach(act);
    for (let before = ''; save().now === here && !stop();) {
      flush();
      if (save().now !== here) return;
      const now = JSON.stringify({ ...save(), unplayed: [] });
      if (now === before) fail(`nothing moves in ${c.id}`);
      before = now;
      const slip = (d: SlipDef): Save['slips'][string] | undefined => save().slips[d.id];
      const due = all.find(d => slip(d)?.due), hands = c.hand && save().hands[c.id]?.state === 'open', away = all.find(d => d.claim.letter && slip(d)?.verdict === 'refused' && !slip(d)?.drawer);
      if (due) {
        act({ do: 'handover', thing: due.article!, who: due.claim.who });
        for (const p of story.present()) if (slip(due)?.due && p !== due.claim.who) { act({ do: 'call', who: p }); act({ do: 'handover', thing: due.article!, who: due.claim.who }); } // somebody must not see it
        continue;
      }
      if (away) { act({ do: 'drawer', slip: away.id, letter: away.claim.letter! }); continue; }
      const open = all.filter(d => d.claim.claims !== false && slip(d)?.state === 'open' || (!slip(d) && save().came.includes(d.id) && d.claim.claims !== false)).filter(d => d.claim.old || near(d.claim.who));
      for (const d of open) if (!slip(d)) act({ do: 'call', who: d.claim.who });
      for (const d of open) if (!d.claim.old) for (const heading of ['article', 'where', 'when', 'marks', 'name'] as const) {
        if (q.asked(d.name, heading) || save().asked[`${d.id}.${heading}`] || !near(d.claim.who)) continue;
        if (q.here(d.claim.who) !== 'hatch') act({ do: 'call', who: d.claim.who });
        act({ do: 'ask', who: d.claim.who, heading });
      }
      if (how === 'right') kindness();
      register();
      const left = open.filter(d => slip(d)?.state === 'open'), refuse = left.filter(d => !d.claim.released?.length);
      if (hands) {
        for (const thing of Object.keys(save().hands[c.id]!.at)) if (c.hand![thing] === null) act({ do: 'handover', thing, who: null });
        const plan = Object.entries(c.hand!).filter(([, who]) => who !== null) as [string, PersonId][];
        plan.forEach(([thing, who], i) => act({ do: 'handover', thing, who: how === 'wrong' ? plan[(i + 1) % plan.length]![1] : who }));
        if (how === 'wrong') for (let i = 0; i < 2; i++) { act({ do: 'handover', thing: plan[0]![0], who: null }); act({ do: 'handover', thing: plan[0]![0], who: plan[1 % plan.length]![1] }); }
      } else if (!left.length) act({ do: 'next' });
      else if (how === 'right') file(refuse[0] ?? left[0]!);
      else if (how === 'weak') { const d = refuse[0] ?? left[0]!; wave(d, d.claim.released?.length ? 'released' : 'refused'); }
      else { const d = refuse[0] ?? left[0]!; wave(d, ix.right(d, 'released') ? (ix.right(d, 'refused') ? 'released' : 'refused') : 'released'); }
    }
  };

  // ── everything else
  /** Gives what is needed to whoever needs it, and has Form 9 signed by whoever will. */
  const kindness = (): void => {
    const live = ix.sources.filter(s => (s.case ? save().begun.includes(s.case) : s.day === undefined || s.day === save().day));
    for (const g of live.flatMap(s => s.ex.gifts ?? [])) if (near(g.to) && q.has(g.thing) && (g.when?.(q) ?? true)) act({ do: 'give', who: g.to, thing: g.thing });
    for (const f of live.flatMap(s => s.ex.form9 ?? [])) {
      if (!near(f.who) || q.signed(f.thing) || !(f.when?.(q) ?? true)) continue;
      const because = f.because ? f.because.map(x => gather(x)).find(x => x !== undefined) : null;
      if (because !== undefined) act({ do: 'form9', who: f.who, thing: f.thing, because });
    }
  };
  const register = (): void => {
    for (const [thing, f] of ix.finds) if (save().things[thing]) for (const [field, x] of Object.entries(f.fields)) {
      if (['filed', 'pending'].includes(save().register[`${thing}.${field}`]?.state ?? '')) continue;
      for (const v of x.values) { const pair = evidence(v.pairs); if (pair) { act({ do: 'register', thing, field: field as Field, value: v.value, pair }); break; } }
    }
  };
  const playScene = (s: Scene | undefined, now: string): void => {
    flush(); s?.tidy?.forEach(act); flush();
    if (save().now !== now || stop()) return;
    kindness(); register(); flush();
    if (save().now === now) act({ do: 'next' });
    if (save().now === now && !save().unplayed.length) fail(`${now} does not end`);
  };

  while (!stop()) {
    flush();
    const now = save().now, c = now?.startsWith('case:') ? ix.cases.get(now.slice(5)) : undefined;
    if (c) playCase(c);
    else if (now) playScene(ix.scenes.get(now), now);
    else if (story.nextItem()) act({ do: 'next' });
    else {
      register(); flush();
      if (story.nextItem()) continue; // what was filed has brought somebody
      const no = act({ do: 'lampoff' }).find(e => e.ev === 'nothing');
      if (no) fail(`the lamp cannot go off on day ${save().day} (${no.why})`);
    }
  }
}

/** A game that stands at the beginning of a day ('d03') or a case ('c08'), everything before it played by the tidy player. */
export function jump(book: Book | Index, target: string, how?: (c: CaseId) => How): Story {
  const story = new Story(book), day = story.ix.days.find(d => d.id === target);
  if (!day && !story.ix.cases.has(target)) throw new Error(`No day or case ${target}`);
  playTidy(story, { how, stop: s => (day ? s.save.day >= day.n : s.save.now === `case:${target}`) });
  return story;
}
