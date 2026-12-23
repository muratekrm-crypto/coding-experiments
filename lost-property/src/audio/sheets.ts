/** The files. Each one holds many sounds; a mark at the beginning tells how much silence this browser's decoder has put in front. */
import { SHEETS, TICK } from './table.ts';

export type Fetch = (file: string) => Promise<ArrayBuffer>;
/** What lies outside the window is dull anyway: half the rate, half the memory. */
const COARSE: Record<string, number> = { room: 24000, rain: 24000, wind: 24000, tram: 24000 };

export interface Sheet { buffer: AudioBuffer; /** s, to be added to every start */ shift: number }

export class Sheets {
  private got = new Map<string, Sheet | null>(); private going = new Map<string, Promise<void>>();
  constructor(private fetch: Fetch, private report: (text: string) => void) {}
  get(name: string): Sheet | null { return this.got.get(name) ?? null; }
  /** Never rejects. A file that is missing or broken stays silent. */
  load(names: string[] = Object.keys(SHEETS)): Promise<void> { return Promise.all(names.map(n => { let p = this.going.get(n); if (!p) this.going.set(n, p = this.one(n)); return p; })).then(() => undefined); }
  private async one(name: string) {
    try {
      const data = await this.fetch(SHEETS[name]!), buffer = await decode(data, COARSE[name] ?? 44100);
      this.got.set(name, { buffer, shift: findMark(buffer) - TICK });
    } catch (e) { this.got.set(name, null); this.report(`no sound from ${SHEETS[name]}: ${e instanceof Error ? e.message : String(e)}`); }
  }
}
/** An offline context may decode before the first click. */
async function decode(data: ArrayBuffer, rate: number): Promise<AudioBuffer> {
  if (typeof OfflineAudioContext === 'undefined') throw new Error('no web audio');
  let c: OfflineAudioContext; try { c = new OfflineAudioContext(1, 1, rate); } catch { c = new OfflineAudioContext(1, 1, 44100); }
  return c.decodeAudioData(data);
}
export function findMark(b: AudioBuffer): number { const x = b.getChannelData(0), n = Math.min(x.length, Math.round(.2 * b.sampleRate)); let at = 0, m = 0; for (let i = 0; i < n; i++) if (x[i]! > m) { m = x[i]!; at = i; } return m > .2 ? at / b.sampleRate : TICK; }
