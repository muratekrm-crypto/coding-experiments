import type { GameEvent } from '../core/index.ts';
import type { WayNews } from '../render/dive.ts';
import type { Below } from './below.ts';
import type { House } from './floor.ts';

/**
 * What the buses do to each other, for the eye: a parcel makes room outside and the belly sighs; a small bus bursts, and the window hiccups;
 * the big one shakes, and whoever is inside feels it in the rubber round their neck.
 */
export class DiveNews {
  constructor(private readonly below: Below, private readonly house: House) {
    house.home.dough.onTear = ({ x, y }) => {
      const { fx } = house.home;
      for (const a of [-2.4, -1.6, -0.8]) fx.pop(x, y, 'dull', { angle: a, size: 0.8 });
    };
  }

  /** The camera tells: glass slides, rubber grips, and lets go. */
  heard(news: readonly WayNews[]): void {
    const { shake } = this.house.home;
    for (const { what, way } of news) if (what === 'pop') shake.add(way === 'in' ? 0.22 : 0.14);
  }

  note(e: GameEvent): void {
    const { below } = this;
    switch (e.type) {
      case 'folded':
        this.sigh(e.level - 1, e.room);
        this.house.hud.above.jolt(e.level - 1, Math.min(1, 0.4 + 2.5 * e.room));
        break;
      case 'shaken':
        this.hiccup(e.level + 1, Math.min(1, 0.45 + 2.2 * e.shock));
        this.shock(e.level, Math.min(1, 0.35 + 2 * e.shock));
        this.house.hud.above.jolt(e.level, -1);
        break;
      case 'burst':
        if (e.level > 0) below.floor(e.level + 1)?.stage.street.shock(1);
        else this.shock(0, 1);
        break;
      case 'shoved':
        // From further in every armful that somebody shoves in out there is a thud in the walls.
        if (e.level < below.depth) this.shock(e.level, 0.12 + 0.3 * (1 - e.shove.quality));
        break;
      default:
    }
  }

  /** Whoever stands in this bus is shaken, and the rubber round their neck with them. */
  private shock(level: number, k: number): void {
    const { below } = this;
    below.dive.shock(level, k);
    for (const f of below.floors) if (f && f.level === level + 1) f.stage.street.shock(k);
  }

  /** The bus behind the window to `level` has burst. */
  private hiccup(level: number, k: number): void {
    const { below, house: { home } } = this;
    below.dive.hiccup(level, k);
    if (level !== 1 || !home.dough.on) return;
    home.dough.jolt(0.43, 0.56, k);
    home.rig.sag.kick(-240 * k);
  }

  /** There is room again in the bus of this level: it lets go of its breath, and sinks. */
  private sigh(level: number, room: number): void {
    const { below, house: { home } } = this;
    const k = Math.min(1, 0.3 + room * 3);
    if (level === 0) {
      home.dough.sigh(k);
      home.rig.sag.kick(300 * k);
    } else {
      const f = below.floor(level);
      f?.stage.rig.sag.kick(260 * k);
    }
    below.floor(level + 1)?.stage.street.sigh();
  }
}
