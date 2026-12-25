/** What was promised new is brought in its box, lies there, and is paid for when it goes in. */
import type { Grade, SlotId, Visit } from '../../../../sim/index.ts';
import type { Shop } from '../../shop.ts';
import { costOf } from './papers.ts';
import type { Talk } from './talk.ts';

/** One that is in no car yet. */
export interface Boxed {
  readonly job: number;
  readonly slot: SlotId;
  readonly grade: Grade;
}

export class Boxes {
  all: readonly Boxed[] = [];
  readonly #shop: Shop;
  readonly #talk: Talk;
  readonly #brings: (slot: SlotId, grade: Grade) => void;

  constructor(shop: Shop, talk: Talk, brings: (slot: SlotId, grade: Grade) => void) {
    [this.#shop, this.#talk, this.#brings] = [shop, talk, brings];
  }

  /** If there isn't enough in the tin for it, whoever wants it pays first. */
  agreed(visit: Visit): void {
    const { game } = this.#shop;
    for (const { action, slot, grade } of [visit.claim!, ...(visit.also ?? [])]) {
      if (action !== 'replace' || slot === null || this.all.some((box) => box.job === visit.id && box.slot === slot)) continue;
      if (game.state.money < costOf(game, visit, slot)[grade] && visit.price! > 0 && visit.ahead === undefined) game.dispatch({ type: 'job.ahead', job: visit.id });
      this.all = [...this.all, { job: visit.id, slot, grade }];
      this.#brings(slot, grade);
    }
  }

  /** It is opened. */
  fitted(car: string, slot: SlotId): void {
    const box = this.all.find((one) => one.slot === slot && this.#talk.visit(one.job)?.car === car);
    if (box === undefined) return;
    const { game } = this.#shop;
    this.all = this.all.filter((one) => one !== box);
    game.dispatch({ type: 'money.move', amount: -costOf(game, this.#talk.visit(box.job)!, slot)[box.grade], what: 'part' });
  }

  /** One that has stayed shut goes back to the dealer. */
  gone(job: number): void {
    this.all = this.all.filter((box) => box.job !== job);
  }

  /** A save doesn't know what lies in a box, only that somebody has brought one. */
  stand(all: readonly Boxed[]): void {
    this.all = all;
    const { cars, hands } = this.#shop;
    for (const { slot, grade, job } of all) if (cars.bay !== null && this.#talk.visit(job)?.car === hands.on?.id) this.#brings(slot, grade);
  }
}
