/**
 * What there is to see, minute by minute: for each of three people with human hands. New is what
 * nobody has seen yet in this game, and a sentence counts as well. A gap is what somebody goes through
 * who does nothing wrong and still has nothing to look at.
 */
import { ACTS } from '../../src/content/story/index.ts';
import type { SceneId } from '../../src/content/words/index.ts';
import { SCENES } from '../../src/content/words/index.ts';
import type { Beat } from '../../src/story/index.ts';
import { plays, TEMPERS } from './players.ts';
import type { Logged } from './stage.ts';

/** Seconds in which nobody says anything, on purpose. */
const HURTS = 4;

export interface Curve {
  minutes: number;
  ended: boolean;
  /** Per minute: things to see for the first time, things to laugh about, and the longest silence somebody meant. */
  rows: { fresh: number; funny: number; hush: number; what: string }[];
  /** Seconds between two new things, and between two funny ones, at the worst. */
  worst: { fresh: number; funny: number };
}

const keyOf = (beat: Beat): string => (beat.type === 'act' ? beat.does : beat.type === 'line' ? `${beat.id} ${beat.bubbles[0] ?? beat.seen ?? ''}` : beat.text);
const jokes = (id: string): boolean => id in SCENES && SCENES[id as SceneId].tags.includes('joke');
const funny = (beat: Beat): boolean => (beat.type === 'act' ? ACTS[beat.does].funny === true : beat.type === 'line' && jokes(beat.id));
/** Nothing anybody would mention, and nothing that was said. */
const plain = (beat: Beat): boolean => (beat.type === 'act' && ACTS[beat.does].pose === true) || (beat.type === 'line' && beat.bubbles.length === 0 && beat.seen === undefined);

/** `quiet`: seconds of silence that a scene has asked for, with the moment each of them began. */
export function curveOf(log: readonly Logged[], quiet: readonly { at: number; lasts: number }[], seconds: number, ended: boolean): Curve {
  const rows: Curve['rows'] = Array.from({ length: Math.ceil(seconds / 60) }, () => ({ fresh: 0, funny: 0, hush: 0, what: '' }));
  const known = new Set<string>();
  const worst = { fresh: 0, funny: 0 };
  const last = { fresh: 0, funny: 0 };
  for (const { at, beat } of log) {
    const key = keyOf(beat);
    if (known.has(key) || plain(beat)) continue;
    known.add(key);
    const row = rows[Math.min(rows.length - 1, Math.floor(at / 60))]!;
    row.fresh += 1;
    worst.fresh = Math.max(worst.fresh, at - last.fresh);
    last.fresh = at;
    if (row.what === '' || funny(beat)) row.what = key;
    if (!funny(beat)) continue;
    row.funny += 1;
    worst.funny = Math.max(worst.funny, at - last.funny);
    last.funny = at;
  }
  for (const { at, lasts } of quiet) {
    const row = rows[Math.min(rows.length - 1, Math.floor(at / 60))]!;
    row.hush = Math.max(row.hush, lasts);
  }
  return { minutes: seconds / 60, ended, rows, worst };
}

/** Whatever was to be seen or said most often on one day, worst first. Nobody wants to find anything in here that they remember. */
export function oftenOf(log: readonly Logged[], most = 6): string[] {
  const days = new Map<string, number>();
  for (const { day, beat } of log) {
    if (plain(beat) || beat.type === 'notice') continue;
    const key = `day ${day}, ${keyOf(beat)}`;
    days.set(key, (days.get(key) ?? 0) + 1);
  }
  return [...days].filter(([, times]) => times > 1).sort(([, a], [, b]) => b - a).slice(0, most).map(([key, times]) => `${times} × ${key}`);
}

export function curve(seed: number): string {
  return Object.entries(TEMPERS).map(([name, temper]) => {
    const { stage, ended } = plays(temper, seed);
    const { rows, worst, minutes } = curveOf(stage.log, stage.hushes, stage.director.story.now, ended);
    const lines = rows.map(({ fresh, funny: laughs, hush, what }, i) => `${String(i).padStart(3)}  ${'·'.repeat(Math.min(24, fresh)).padEnd(24)} ${'*'.repeat(laughs).padEnd(5)} ${hush >= HURTS ? `${hush.toFixed(0)} s` : '   '}  ${what}`);
    return `${name}, ${minutes.toFixed(0)} minutes${ended ? '' : ', and it never ended'}. Longest without anything new ${worst.fresh.toFixed(0)} s, without anything funny ${worst.funny.toFixed(0)} s.\nMost often on one day: ${oftenOf(stage.log).join(' · ') || 'nothing twice'}\nmin  new                      funny quiet\n${lines.join('\n')}`;
  }).join('\n\n');
}
