import { hash, Rng } from '../../engine/rng.ts';
import { clamp, lerp } from '../sfx/dsp.ts';
import { cents, EIGHTHS, LONG, type Line, type Mode, type Note } from './score.ts';
import { CITY_CHAIRS, levelOf, type Chair, type Colour, type Leader, type Scene, type SceneRule, type Section, type Song } from './song.ts';

// The arranger: from a page of the score and the mood in the bus to who plays what. Pure, and the same question always gets the same answer.

/** A bus in a bus, as its own small band feels it (Act III). */
export interface Inner {
  fill: number;
  strain: number;
  scream?: boolean;
}

export interface Mood {
  scene: Scene;
  /** 0 = empty bus, 1 = no room left */
  fill: number;
  /** 0..1, as the bus feels it */
  strain: number;
  /** Perfect shoves in a row */
  streak: number;
  /** The last chance */
  scream: boolean;
  /** Act III: the bus in the belly and the one in that. Without the first there is no toy band, except where nobody is under way. */
  inside?: readonly Inner[];
  /** Act IV: id of the district, `city.district`; null between two of them. */
  district?: string | null;
  /** Act IV: the share of the city that is aboard, 0..1: `1 - city.outside / 950_000`. The band is made of the same people. */
  gone?: number;
}

/** One sound or one held note. Times in eighths from the start of the bar. */
export interface Play {
  chair: Chair;
  at: number;
  len: number;
  /** Seconds: nobody is a machine. */
  late: number;
  /** 0..1 */
  vel: number;
  /** Cents above the tonic; several for a strum or a chord. */
  pitch: readonly number[];
  /** Drums, jingles, hands, voices, the sea, a tuba that belches: which. */
  what?: string;
  /** Cents of the upper neighbour, for `trill` and `mordent`. */
  upper?: number;
  slide?: boolean;
  fall?: boolean;
  trill?: boolean;
  mordent?: boolean;
  short?: boolean;
  /** Reed: joined to the note before. */
  tied?: boolean;
  /** Strum: from the high string down. */
  up?: boolean;
}

/** Where in the piece a bar is. */
export interface Place {
  section: Section;
  /** Bar of the section */
  bar: number;
  /** How often the form has gone round. */
  pass: number;
  /** Bar of the whole evening, for the dice. */
  count: number;
  /** Everybody plays what is written, however empty the bus. */
  all?: boolean;
  /** On the way into a new song; nothing but a burst breaks it off. */
  intro?: boolean;
}

/** Once in, a player stays until it is this much emptier. */
const STAY = 0.07;
const SWING = 0.045;
/** Seconds an eighth lasts when it gets too short for the smallest notes, and when it gets so long that it needs filling. */
const QUICK = 0.2, SLOW = 0.36;
/** Strokes of the mandolin in a second. */
const TREMBLE = 11.5;

export const ruleOf = (song: Song, scene: Scene): SceneRule => song.text.scenes[scene];

/** Who plays now. `now` is who played before. */
export function seats(song: Song, m: Mood, now: ReadonlySet<Chair>): Set<Chair> {
  const out = new Set<Chair>();
  for (const [who, from] of Object.entries(ruleOf(song, m.scene).joins) as [Chair, number][]) {
    if (fillOf(m, levelOf(who)) >= from - (now.has(who) ? STAY : 0)) out.add(who);
  }
  if (m.scene === 'board' && m.streak >= 2) out.add('hands');
  // One after the other gets in. Who has the tune of the district stays until it is nearly over.
  const { leaves } = song.text, { gone = 0 } = m;
  if (leaves && gone > 0) {
    const own = colourOf(song, m)?.lead;
    for (const who of out) if (gone >= (who === own ? Math.max(0.95, leaves[who] ?? 2) : leaves[who] ?? 2)) out.delete(who);
  }
  return out;
}

const colourOf = (song: Song, m: Mood, page?: Section): Colour | null => song.text.colours?.[page?.colour ?? m.district ?? ''] ?? null;

/** How full the bus is in which somebody sits; less than nothing if there is no such bus. In the menu and on the road the music box is always wound up. */
const fillOf = (m: Mood, level: number): number => (level === 0 ? m.fill : m.inside?.[level - 1]?.fill ?? (level === 1 && m.scene !== 'board' ? 0 : -1));

const pick = (list: readonly (readonly [number, string])[], x: number): string | null => list.reduce<string | null>((a, [from, name]) => (x >= from ? name : a), null);
const swing = (song: Song) => (at: number): number => at + (song.text.swing ?? SWING) * Math.sin(Math.PI * (at - Math.floor(at)));

/** All that is played in one half of a bar: 0 = they breathe in, 1 = they breathe out. `eighth` is how long one lasts, in seconds. */
export function arrange(song: Song, p: Place, half: 0 | 1, m: Mood, band: ReadonlySet<Chair>, eighth: number): Play[] {
  const out: Play[] = [];
  const s = p.section, from = half === 0 ? 0 : LONG, to = half === 0 ? LONG : EIGHTHS;
  const dice = (who: string): Rng => new Rng(hash(`${song.id} ${p.count} ${half} ${who}`));
  const inside = (at: number): boolean => at >= from - 1e-6 && at < to - 1e-6;
  const here = (who: Chair): boolean => (!s.only || s.only.has(who)) && ((p.all === true && !CITY_CHAIRS.has(who)) || band.has(who));
  const strain = m.scene === 'board' && !p.all ? m.strain : 0;
  const nervous = strain >= (song.text.strain.grooves[0]?.[0] ?? 2);
  const swung = swing(song), first = song.text.first ?? 'lute';

  if (m.scream) {
    // One string trembles, and somebody taps on wood. The rest holds its breath.
    const c = cents(s.mode, song.scream), step = clamp(Math.round(0.075 / eighth * 12) / 12, 1 / 6, 0.5), r = dice('scream');
    for (let at = from; at < to - 1e-6; at += step) {
      out.push({ chair: song.text.trembles ?? 'lute', at, len: step, late: r.normal(0, 0.003), vel: 0.42 + r.range(0, 0.12), pitch: [c] });
      out.push({ chair: 'drum', at, len: step, late: r.normal(0, 0.003), vel: 0.16 + 0.05 * r.next(), pitch: [], what: 'K' });
    }
    return song.text.toys ? [...out, ...toys(song, p, half, m, band, eighth)] : out;
  }

  /** Louder towards the long beat, loudest on it, then letting go. */
  const call = song.text.call;
  const wave = (at: number): number => (at < 1e-6 && call !== undefined ? call : at < LONG ? lerp(0.6, 0.76, at / LONG) : at < LONG + 0.01 ? 1 : 0.62);
  const tight = (at: number): boolean => Math.abs(at - LONG) < 1e-6;
  /** Where nobody may be a little late: on the long beat, and on the first, if that is a signal too. */
  const exact = (at: number): boolean => tight(at) || (call !== undefined && at < 1e-6);

  // Melody

  const reedIn = here('reed');
  const frantic = reedIn && strain >= song.text.strain.from;
  // The second time round the two of them change places.
  const swap = reedIn && s.swap && p.pass % 2 === 1;
  // Whoever should lead and is not aboard is stood in for.
  const colour = colourOf(song, m, s), taken = colour !== null && s.lead === 'box' && colour.lead !== 'box' && !p.all && !frantic && here(colour.lead) ? colour.lead : null;
  const lead: Leader | null = taken ? null : here(s.lead) ? s.lead : first;
  const lineOf = (who: Leader): Line => (taken ? (who === s.lead && p.bar < s.bars / 2 && s.name !== song.text.scenes.board.form.at(-1) ? NOBODY : s[who]) : who === first && lead !== s.lead ? s[s.lead] : s[who]);
  const melody = (n: Note, chair: Chair, vel: number): Play => sound(s.mode, n, chair, vel, swung);
  /** Act IV: the tune of the page as they play it in this district. */
  const tune = (who: Colour['lead'], c: Colour, notes: readonly Note[]): Play[] => {
    const r = dice('tune'), list: Play[] = [];
    let end = -1;
    for (const n of notes) {
      if (inside(n.at)) {
        const one = { ...melody(n, who, wave(n.at) * 0.95), late: exact(n.at) ? (who === 'reed' ? 0.002 : 0) : r.normal(0.001, 0.004) }, up = 1200 * (c.oct ?? 0), plain = n.len >= 1 && !n.short && !tight(n.at) && n.at > 0;
        one.pitch = one.pitch.map((x) => x + up);
        one.upper! += up;
        if (c.manner === 'short' && !tight(n.at)) one.short = true;
        if (c.manner === 'slide' && (plain || tight(n.at))) one.slide = true;
        if ((c.manner === 'turn' && plain) || (plain && r.chance(0.2))) one.mordent = true;
        if (who === 'reed') one.tied = Math.abs(end - n.at) < 1e-6 && !n.short && !tight(n.at) && (n.at % 2 > 1e-6 || n.slide);
        // What is plucked is kept alive by plucking it again.
        const again = who === 'kanun' || who === 'mandolin' ? TREMBLE : who === 'lute' ? 1 / Math.max(eighth, 0.12) : 0, strokes = one.short || n.len < 1.5 || !again ? 1 : Math.max(2, Math.round(n.len * eighth * again));
        for (let i = 0; i < strokes; i++) {
          const u = i / strokes;
          list.push(i === 0 ? { ...one, len: one.len / strokes } : { ...one, at: one.at + one.len * u, len: one.len / strokes, vel: one.vel * (0.42 + 0.3 * Math.sin(Math.PI * Math.min(1, u * 1.15))) * (i % 2 ? 0.86 : 1), late: r.normal(0, 0.003), slide: false, mordent: false });
        }
        if (who === 'lute' && tight(n.at)) list.push({ chair: 'lute', at: n.at, len: 2, late: 0, vel: 0.5, pitch: s.open[p.bar]!.out });
      }
      end = n.at + n.len;
    }
    return list;
  };

  if (taken) out.push(...tune(taken, colour!, s[s.lead][p.bar]!));

  if (here('lute') && taken !== 'lute') {
    const r = dice('lute'), solo = !swap && lead === 'lute';
    const strum = (at: number, len: number, strong: boolean, vel: number, up = false): void => {
      out.push({ chair: 'lute', at: swung(at), len, late: exact(at) ? 0 : r.normal(0, 0.004), vel, pitch: s.open[p.bar]![at < LONG - 0.01 ? 'in' : 'out'].slice(0, strong ? 3 : 2), up });
    };
    // Changed places: it answers where the reed would have, and keeps time where the reed would rest.
    const answer = swap ? s.reed[p.bar]!.filter((n) => inside(n.at)) : [];
    const notes = !swap ? lineOf('lute')[p.bar]! : answer.length === 0 ? COMP : half === 1 && !tight(answer[0]!.at) ? [COMP.find((n) => tight(n.at))!, ...answer] : answer;
    for (const n of notes) {
      if (!inside(n.at)) continue;
      const vel = wave(n.at) * (solo ? 0.92 : 0.7);
      if (n.strum) {
        strum(n.at, n.len, n.strum === 2, n.strum === 2 ? 0.8 : 0.36 + 0.1 * r.next(), n.at % 1 > 0.2 || n.at === 5);
        continue;
      }
      // The whole hand on the long beat: the open strings say where home is.
      if (tight(n.at)) strum(n.at, Math.max(n.len, 2), true, solo ? 0.62 : 0.5);
      const one = { ...melody(n, 'lute', vel), late: exact(n.at) ? 0 : r.normal(0, 0.004) };
      // On a repeat, a turn here and there that was not written.
      if (n.len >= 1 && !n.short && !tight(n.at) && r.chance(p.pass > 0 ? 0.3 : 0.12)) one.mordent = true;
      if (nervous && half === 0 && n.len >= 1) {
        const times = eighth > 0.3 ? 3 : 2, k = Math.round(n.len * times);
        for (let i = 0; i < k; i++) out.push({ ...one, at: one.at + i / times, len: 1 / times, vel: vel * (i === 0 ? 1 : 0.72), mordent: false, late: r.normal(0, 0.004) * (call !== undefined && one.at + i < 1e-6 ? 0 : 1) });
        continue;
      }
      out.push(one);
      // At a walking pace a string dies before the note is over: keep it alive with the pick.
      if (eighth > SLOW && n.len >= 2) for (let i = 1; i < n.len; i++) out.push({ ...one, at: n.at + i, len: 1, vel: vel * 0.42, slide: false, mordent: false, late: r.normal(0, 0.006) });
    }
    // Nervous, and nothing written: it scratches at the open string.
    if (nervous && half === 0 && !notes.some((n) => inside(n.at) && !n.strum)) for (let at = 0; at < LONG; at += 0.5) strum(at, 0.5, false, 0.3 + 0.03 * at, at % 1 > 0.2);
  }

  if (reedIn && taken !== 'reed') {
    const r = dice('reed'), nerve = song.nerve;
    const line = frantic ? nerve[p.count % nerve.length]! : swap ? s.lute[p.bar]! : s.reed[p.bar]!;
    const leads = frantic || swap || s.lead === 'reed';
    let end = -1;
    for (const n of line) {
      if (inside(n.at)) {
        const v = { ...melody(n, 'reed', wave(n.at) * (leads ? 0.95 : 0.78)), late: exact(n.at) ? 0.002 : 0.004 + r.normal(0, 0.003) };
        // Tongued on the beats, slurred in between.
        v.tied = Math.abs(end - n.at) < 1e-6 && !n.short && !tight(n.at) && (n.at % 2 > 1e-6 || n.slide);
        if (swap && n.len >= 1 && !n.short && r.chance(0.35)) v[n.len >= 2 ? 'slide' : 'mordent'] = true;
        out.push(v);
      }
      end = n.at + n.len;
    }
  }

  if (here('box')) {
    const r = dice('box'), leads = lead === 'box', under = taken ? 0.62 : 1;
    for (const n of lineOf('box')[p.bar]!) {
      if (!inside(n.at)) continue;
      const one = { ...melody(n, 'box', wave(n.at) * (leads ? 0.95 : 0.66) * under), late: exact(n.at) ? 0 : r.normal(0.002, 0.004) };
      // With a full bus to be heard over, the other register: every key an octave lower as well.
      if (leads && m.fill > 0.75) one.pitch = [one.pitch[0]!, one.pitch[0]! - 1200];
      if (n.len >= 1 && !n.short && !tight(n.at) && n.at > 0 && r.chance(p.pass > 0 ? 0.3 : 0.12)) one.mordent = true;
      out.push(one);
    }
  }

  if (here('mandolin') && taken !== 'mandolin') {
    const r = dice('mandolin'), leads = lead === 'mandolin';
    for (const n of lineOf('mandolin')[p.bar]!) {
      if (!inside(n.at)) continue;
      const one = { ...melody(n, 'mandolin', wave(n.at) * (leads ? 0.95 : 0.62)), late: exact(n.at) ? 0 : r.normal(0, 0.004) };
      const strokes = n.short || n.len < 1.5 ? 1 : Math.max(2, Math.round(n.len * eighth * TREMBLE));
      // Leans on the first stroke, gives way, and swells: a held note that is made of very many small ones.
      for (let i = 0; i < strokes; i++) {
        const u = i / strokes;
        out.push(i === 0 ? { ...one, len: one.len / strokes } : { ...one, at: one.at + one.len * u, len: one.len / strokes, vel: one.vel * (0.42 + 0.3 * Math.sin(Math.PI * Math.min(1, u * 1.15))) * (i % 2 ? 0.86 : 1), late: r.normal(0, 0.003), slide: false });
      }
    }
  }

  // Bottom

  if (here('tuba') && taken !== 'tuba') {
    const r = dice('tuba');
    for (const n of lineOf('tuba')[p.bar]!) {
      if (!inside(n.at)) continue;
      const one = { ...melody(n, 'tuba', tight(n.at) ? 1 : n.at === 0 ? 0.74 : 0.62), late: exact(n.at) ? 0 : r.normal(0.003, 0.004) };
      out.push(n.fall ? { ...one, what: 'belch' } : one);
    }
  }

  if (here('bass')) {
    const r = dice('bass');
    for (const n of s.bass[p.bar]!) {
      if (!inside(n.at)) continue;
      const v = { ...melody(n, 'bass', tight(n.at) ? 1 : n.at < LONG ? 0.68 : 0.55), late: exact(n.at) ? 0 : r.normal(0.002, 0.003) };
      if (nervous && half === 0) {
        for (let i = 0; i < 2 && n.at + i < LONG; i++) out.push({ ...v, at: v.at + i, len: 0.8, vel: v.vel * (i ? 0.8 : 1) });
      } else out.push({ ...v, len: n.len + (tight(n.at) ? 0 : 0.35) });
    }
  }

  // Air

  if (here('pad') && s.pad[p.bar] !== '0' && (!p.all || p.intro)) {
    const v = s.voicing[p.bar]!;
    // Bellows: open while they breathe in, and turn on the long beat.
    if (half === 0 && !nervous) out.push({ chair: 'pad', at: 0, len: LONG, late: 0, vel: 0.5, pitch: v.in });
    if (half === 1) out.push({ chair: 'pad', at: LONG, len: 2.7, late: 0, vel: 1, pitch: v.out });
  }
  // Act IV
  if (here('kanun') && taken !== 'kanun' && s.lead === 'mandolin' && !p.all) for (const n of s.mandolin[p.bar]!) {
    // Hand in hand with the mandolin, but it only says everything once.
    if (inside(n.at)) out.push({ ...melody(n, 'kanun', wave(n.at) * 0.6), late: exact(n.at) ? 0 : dice(`kanun ${n.at}`).normal(0.002, 0.004) });
  }
  if (here('brass') && s.pad[p.bar] !== '0' && !p.all) {
    // On the long beat the municipal brass gets up; when it is full they knock before that.
    const v = s.voicing[p.bar]!;
    if (half === 1) out.push({ chair: 'brass', at: LONG, len: p.bar % 4 === 3 ? 2.6 : 1.4, late: 0, vel: 1, pitch: v.out });
    else if (m.fill > 0.75 && !nervous) for (const at of p.bar % 2 ? [4, 5] : [2]) out.push({ chair: 'brass', at: swung(at), len: 0.45, late: 0, vel: 0.5, pitch: v.in, short: true });
  }
  if (colour && !nervous) neighbours(colour);
  if (here('voices') && half === 1 && (p.bar % 4 === 3 || (p.bar % 2 === 1 && (m.fill > 0.9 || nervous)))) {
    // They only know one note, so they wait for a chord that has it.
    if (s.voicing[p.bar]!.out.some((c) => Math.abs(c % 1200) < 1)) out.push({ chair: 'voices', at: LONG, len: 3, late: 0, vel: nervous ? 0.9 : 0.75, pitch: [], what: 'haa' });
  }

  const over = s.sea[p.bar];
  // Once is a surprise, every time is a tune: on most rounds only some of them come.
  if (half === 1 && over && over !== '.' && here('sea') && (p.intro || dice('sea').chance(p.pass > 0 ? 0.55 : 0.85))) {
    out.push({ chair: 'sea', at: over === 'h' ? LONG : LONG + 1, len: 3, late: 0, vel: 1, pitch: [], what: over === 'h' ? 'ferry' : 'gull' });
  }

  function neighbours(c: Colour): void {
    if (here('extra')) {
      const g = song.grooves[c.layer]!.drum, r = dice('extra');
      for (const h of g[p.bar % g.length]!) {
        const take = c.kit[h.what], fine = Math.abs((h.at * 2) % 1) > 1e-6;
        if (!take || !inside(h.at) || (h.soft && (fine || h.at < LONG) && eighth < QUICK)) continue;
        // They live here and need not shout; and between the call and the answer nobody should.
        out.push({ chair: 'extra', at: swung(h.at), len: 0.5, late: exact(h.at) ? 0 : r.normal(0, 0.0035), vel: clamp((tight(h.at) && !h.soft ? 1 : (h.soft ? 0.5 : 0.8) * (h.at < LONG ? 0.78 : 1)) + r.range(-0.05, 0.05), 0.1, 1), pitch: [], what: take });
      }
    }
    if (!here('bell') || !c.bell) return;
    const { take, figure } = c.bell, r = dice('bell');
    if (figure === 'tune') {
      for (const n of s[s.lead][p.bar]!) if (inside(n.at) && !n.strum) out.push({ ...melody(n, 'bell', wave(n.at) * 0.8), what: take, late: exact(n.at) ? 0 : r.normal(0, 0.003) });
      return;
    }
    for (const [at, k] of figure) {
      if (!inside(at)) continue;
      const all = s.voicing[p.bar]![at < LONG ? 'in' : 'out'].map((x) => ((x % 1200) + 1200) % 1200).sort((a, b) => a - b), i = k + (p.bar % 2);
      out.push({ chair: 'bell', at: swung(at), len: 1, late: exact(at) ? 0 : r.normal(0, 0.003), vel: tight(at) ? 0.9 : 0.6, pitch: [all[i % all.length]! + 1200 * Math.floor(i / all.length)], what: take });
    }
  }

  // Skins

  const rule = ruleOf(song, m.scene);
  const calm = s.groove && (p.all || m.fill >= 0.5) ? s.groove : (pick(rule.grooves, m.fill) ?? rule.grooves[0]![1]);
  const g = song.grooves[(m.scene === 'board' && !p.all && pick(song.text.strain.grooves, strain)) || calm]!;
  for (const [chair, bars] of [['drum', g.drum], ['jingle', g.jingle], ['hands', g.hands]] as const) {
    if (!here(chair) || (chair === 'hands' && p.all)) continue;
    const r = dice(chair), i = (nervous ? p.count : p.bar) % bars.length;
    const hits = chair === 'hands' && m.streak >= 2 ? (m.streak >= 4 ? ALL_CLAP : SOME_CLAP) : bars[i]!;
    for (const h of hits) {
      if (!inside(h.at)) continue;
      const f = h.at - Math.floor(h.at), fine = Math.abs(f) > 1e-6 && Math.abs(f - 0.5) > 1e-6;
      if (h.soft && fine && eighth < QUICK) continue;
      const big = tight(h.at);
      const vel = (h.soft ? (fine ? 0.3 : 0.38) : 0.72) * lerp(0.92, 1.12, h.at / EIGHTHS) + r.range(-0.05, 0.05);
      out.push({
        chair, at: swung(h.at), len: 0.5, late: exact(h.at) ? 0 : r.normal(0, chair === 'hands' ? 0.006 : 0.0035),
        vel: big && !h.soft ? 1 : clamp(vel, 0.1, 0.8), pitch: [], what: h.what,
      });
      // Flat hand on top, when there is much to be heard over.
      if (big && h.what === 'D' && (m.fill > 0.5 || nervous)) out.push({ chair: 'drum', at: LONG, len: 0.5, late: 0.001, vel: 0.6, pitch: [], what: 'P' });
    }
  }
  if (colour?.hush) for (const x of out) if (x.chair !== taken && x.chair !== 'extra' && x.chair !== 'bell' && !tight(x.at)) x.vel *= colour.hush;
  return song.text.toys ? [...out, ...toys(song, p, half, m, band, eighth)] : out;
}

/** The bar of the smallest band, 2 + 2 + 2 + 3, a third as long: it fits into the long beat of the big one, and its own long beat is the last of that. */
const TINY = [0, 2 / 3, 4 / 3, 2] as const;

/**
 * Act III: the band in the belly, and the one in the belly of that. They play the same page at the same time, but how full and how frightened they
 * are is their own affair. Whatever the buses do, all of them breathe out together.
 */
export function toys(song: Song, p: Place, half: 0 | 1, m: Mood, band: ReadonlySet<Chair>, eighth: number): Play[] {
  const out: Play[] = [], text = song.text.toys!, s = p.section, from = half === 0 ? 0 : LONG, to = half === 0 ? LONG : EIGHTHS;
  const dice = (who: string): Rng => new Rng(hash(`${song.id} ${p.count} ${half} ${who}`));
  const inside = (at: number): boolean => at >= from - 1e-6 && at < to - 1e-6;
  // On the way in there is only the music box; after a burst there is not even that.
  const here = (who: Chair): boolean => (p.all ? p.intro === true && who === 'comb' : band.has(who));
  const swung = swing(song), in1 = m.inside?.[0], in2 = m.inside?.[1];
  const fill = in1?.fill ?? 0, strain = m.scene === 'board' ? in1?.strain ?? 0 : 0, v = s.voicing[p.bar]!;
  const near = half === 0 ? v.in : v.out, tight = (at: number): boolean => Math.abs(at - LONG) < 1e-6;

  if (here('comb')) {
    const r = dice('comb');
    if (m.scream || in1?.scream) {
      // The pin is caught on one tooth, and the spring still pushes.
      const step = clamp(Math.round((0.1 / eighth) * 6) / 6, 1 / 3, 0.5), c = cents(s.mode, song.scream) - 1200;
      for (let at = from, k = 0; at < to - 1e-6; at += step, k++) out.push({ chair: 'comb', at, len: step, late: r.normal(0, 0.003), vel: (in1?.scream ? 0.62 : 0.4) * (k % 2 ? 0.8 : 1), pitch: [c] });
    } else for (const n of s.comb[p.bar]!) {
      if (!inside(n.at)) continue;
      const c = n.cents ?? cents(s.mode, n.step, n.acc), exact = tight(n.at) || n.at < 1e-6;
      const one: Play = { chair: 'comb', at: swung(n.at), len: n.len, late: exact ? 0 : r.normal(0, 0.003), vel: tight(n.at) ? 1 : n.at < 1e-6 ? 0.76 : n.cents === undefined ? 0.6 : 0.42, pitch: [c] };
      if (n.mordent && n.at > 0 && !tight(n.at)) out.push({ ...one, at: one.at - 0.17, vel: one.vel * 0.55, pitch: [above(s.mode, n.step)] });
      out.push(one);
      // A full bus: a second tooth on the long beat. A frightened one: every pin comes twice.
      if (tight(n.at) && fill > 0.5) out.push({ ...one, vel: 0.62, pitch: [below(near, c)] });
      if (half === 0 && strain >= text.from && n.len >= 1) out.push({ ...one, at: n.at + 0.5, late: r.normal(0, 0.003), vel: one.vel * 0.62 });
    }
  }
  if (m.scream || in1?.scream) return out;

  if (here('uke')) {
    // Off the beat, like somebody who bounces on a seat; on the long beat with the whole hand.
    const r = dice('uke'), hand = near.map((c) => (c < -100 ? c + 1200 : c)).sort((a, b) => a - b), quick = strain >= text.from;
    for (const at of half === 0 ? (quick ? [0.5, 1, 1.5, 2.5, 3, 3.5, 4.5, 5, 5.5] : fill > 0.65 ? [1, 2.5, 3, 5, 5.5] : [1, 3, 5]) : [LONG, ...(fill > 0.65 || quick ? [8] : [])]) {
      const up = at % 1 > 0.1;
      out.push({ chair: 'uke', at: swung(at), len: tight(at) ? 2 : 0.6, late: tight(at) ? 0 : r.normal(0, 0.004), vel: tight(at) ? 0.9 : up ? 0.42 : 0.6, pitch: tight(at) ? hand : hand.slice(up ? 1 : 0), up });
    }
  }

  if (here('felt')) {
    const name = (m.scene === 'board' && pick(text.strain, strain)) || pick(text.grooves, fill) || text.grooves[0]![1], g = song.grooves[name]!, r = dice('felt');
    for (const hits of [g.drum, g.jingle]) for (const h of hits[p.bar % hits.length]!) {
      if (!inside(h.at)) continue;
      const fine = Math.abs((h.at * 2) % 1) > 1e-6;
      if (h.soft && fine && eighth < QUICK) continue;
      out.push({ chair: 'felt', at: swung(h.at), len: 0.5, late: tight(h.at) || h.at < 1e-6 ? 0 : r.normal(0, 0.003), vel: tight(h.at) && !h.soft ? 1 : clamp((h.soft ? 0.4 : 0.7) + r.range(-0.05, 0.05), 0.1, 0.8), pitch: [], what: h.what });
    }
  }

  if (here('speck')) {
    const r = dice('speck'), all = v.out.map((c) => ((c % 1200) + 1200) % 1200).sort((a, b) => a - b), tense = (m.scene === 'board' ? in2?.strain ?? 0 : 0) >= text.from;
    if (half === 0) {
      out.push({ chair: 'speck', at: 0, len: 0.6, late: 0, vel: 0.5, pitch: [v.in.map((c) => ((c % 1200) + 1200) % 1200).sort((a, b) => a - b)[2]!] });
      out.push({ chair: 'speck', at: 0, len: 0.3, late: 0, vel: 0.8, pitch: [], what: 'K' });
      if (tense) for (const at of [1.5, 3.5, 5.5]) out.push({ chair: 'speck', at, len: 0.3, late: r.normal(0, 0.003), vel: 0.4, pitch: [], what: 'K' });
    } else for (const [k, off] of TINY.entries()) {
      const last = k === 3, c = all[(p.bar + k) % all.length]!, at = LONG + off, late = k ? r.normal(0, 0.002) : 0;
      out.push({ chair: 'speck', at, len: 0.6, late, vel: k === 0 ? 1 : last ? 0.8 : 0.5, pitch: [last ? all[0]! : c] });
      out.push({ chair: 'speck', at, len: 0.3, late, vel: k === 0 ? 1 : last ? 0.7 : 0.4, pitch: [], what: last || k === 0 ? 'D' : 'K' });
      if (!last && ((in2?.fill ?? 0) > 0.5 || tense)) out.push({ chair: 'speck', at: at + 1 / 3, len: 0.3, late: r.normal(0, 0.002), vel: 0.42, pitch: [all[(p.bar + k + 1) % all.length]!] });
    }
  }
  return out;
}

/** The nearest note of the chord that lies well below. */
function below(chord: readonly number[], c: number): number {
  const all = chord.flatMap((x) => [-2400, -1200, 0, 1200].map((o) => x + o)).filter((x) => x < c - 250);
  return Math.max(...all, c - 1200);
}

/** A written note, as something to play. */
const sound = (mode: Mode, n: Note, chair: Chair, vel: number, swung: (at: number) => number): Play => ({
  chair, at: swung(n.at), len: swung(n.at + n.len) - swung(n.at), late: 0, vel: clamp(vel * (n.accent ? 1.12 : 1), 0, 1), pitch: [cents(mode, n.step, n.acc)], upper: above(mode, n.step),
  slide: n.slide, fall: n.fall, trill: n.trill, mordent: n.mordent, short: n.short,
});

/** The quick ending, counted from the eighth it starts on, for those who are playing; lute, bass, drum and tambourine always are. */
export function cadence(song: Song, mode: Mode, band: ReadonlySet<Chair>): Play[] {
  const c = song.cadence, swung = swing(song), out: Play[] = [], end = c.lute[0]!.reduce((e, n) => Math.max(e, n.at), 0);
  const loud = (at: number): number => (at < end - 1e-6 ? 0.72 : 1);
  for (const [chair, l] of [['lute', c.lute], ['reed', c.reed], ['bass', c.bass]] as [Chair, Line][]) {
    if (chair === 'reed' && !band.has('reed')) continue;
    for (const n of l[0]!) out.push(sound(mode, n, chair, loud(n.at), swung));
  }
  for (const [chair, l] of [['box', c.box], ['mandolin', c.mandolin], ['tuba', c.tuba]] as [Chair, Line][]) {
    if (band.has(chair)) for (const n of l[0]!) out.push({ ...sound(mode, n, chair, loud(n.at), swung), ...(chair === 'tuba' && n.fall && { what: 'belch' }) });
  }
  const chord = Object.entries(song.text.modes).find(([, m]) => m === mode)?.[0];
  if (chord) {
    const notes = song.close[chord]!.out;
    out.push({ chair: 'lute', at: end, len: 3, late: 0, vel: 0.85, pitch: notes.map((x) => x - (x > 0 ? 1200 : 0)).sort((a, b) => a - b) });
    if (band.has('pad')) out.push({ chair: 'pad', at: end, len: 2.6, late: 0, vel: 1, pitch: notes });
  }
  for (const [chair, hits] of [['drum', c.drum], ['jingle', c.jingle], ['felt', c.felt]] as const) {
    if (chair !== 'felt' || band.has('felt')) for (const h of hits) out.push({ chair, at: swung(h.at), len: 0.5, late: 0, vel: loud(h.at), pitch: [], what: h.what });
  }
  if (band.has('comb')) for (const n of c.comb[0]!) out.push({ ...sound(mode, n, 'comb', loud(n.at), swung), mordent: false });
  return out;
}

const NOBODY: Line = Array.from({ length: 16 }, () => []);
const hit = (at: number, soft: boolean): { at: number; what: string; soft: boolean } => ({ at, what: 'C', soft });
const SOME_CLAP = [hit(2, true), hit(4, true), hit(LONG, false)];
const ALL_CLAP = [hit(0, false), hit(2, false), hit(4, false), hit(LONG, false), hit(8, true)];

const strumAt = (at: number, len: number, strum: 1 | 2): Note =>
  ({ at, len, strum, step: 0, acc: 0, slide: false, fall: false, trill: false, mordent: false, accent: false, short: false });
/** What the lute does when it has nothing else to say. */
const COMP: readonly Note[] = [strumAt(0, 1, 1), strumAt(2, 1, 1), strumAt(3, 1, 1), strumAt(5, 1, 1), strumAt(LONG, 2, 2), strumAt(8, 1, 1)];

/** The upper neighbour, for trills: flat, if the mode has a flat one. */
function above(mode: Mode, step: number): number {
  const next = ((((step + 1) % 7) + 7) % 7) + 1;
  return cents(mode, step + 1, mode.flat?.[next] === undefined ? 0 : -1);
}
