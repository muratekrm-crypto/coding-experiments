import type { CityGlance, Place } from '../core/index.ts';
import { DISTRICTS } from '../core/data/act4.ts';

/** A city by hand, with the order of the real one: enough for the map and the skyline. */
export class PaperCity {
  readonly done: string[] = [];
  at: string | null = 'pier';
  next: string | null = null;
  choosing: number | null = null;
  /** Share of the place where the bus is that is aboard. */
  share = 0;
  readonly said: string[] = [];

  private get map(): Place[] {
    return DISTRICTS.map((d) => {
      const people = d.giants.reduce((n, g) => n + g.people, 0);
      const state = this.done.includes(d.id) ? 'empty' : this.at === d.id ? 'here' : d.after <= this.done.length ? 'open' : 'locked';
      return { id: d.id, name: d.name, kind: d.kind, people, aboard: state === 'empty' ? people : state === 'here' ? Math.round(people * this.share) : 0, state, after: d.after, part: null };
    });
  }
  get glance(): CityGlance {
    const map = this.map;
    return { stage: 'work', district: this.at, next: this.next, choosing: this.choosing, map, outside: 1 + map.reduce((n, p) => n + p.people - p.aboard, 0) } as unknown as CityGlance;
  }
  empty(): string | null {
    const { at } = this;
    if (!at) return null;
    this.done.push(at);
    this.at = null;
    this.share = 0;
    const open = this.map.filter((p) => p.state === 'open');
    if (!this.next && open.length > 1) this.choosing = 11;
    else this.arrive(this.next ?? open[0]?.id ?? null);
    return at;
  }
  private arrive(id: string | null): void {
    [this.at, this.next, this.choosing] = [id, null, null];
  }
  go(id: string): void {
    this.said.push(`go ${id}`);
    if (this.choosing !== null) this.arrive(id);
    else this.next = id;
  }
  rush(): void {
    this.said.push('rush');
    if (this.choosing !== null) this.arrive(this.map.find((p) => p.state === 'open')!.id);
  }
  update(dt: number): void {
    if (this.choosing === null) return;
    this.choosing -= dt;
    if (this.choosing <= 0) this.rush();
  }
}
