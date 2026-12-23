import type { Command, Player } from '../core/index.ts';
import type { OnTheRoad } from './index.ts';

/** A bot at the player's own handles: it shoves with the hand, pulls the cord and buys at the wall, and sees what they allow. */
export class Pilot {
  commands = 0;
  refused = 0;
  /** The last few that were refused, for looking closely. */
  readonly log: string[] = [];

  constructor(private readonly play: OnTheRoad, readonly player: Player) {}

  step(): void {
    const c = this.player.think(this.play.game);
    if (!c) return;
    this.commands++;
    const before = this.play.given;
    const why = this.move(c);
    if (why === null && this.play.given > before) return;
    this.refused++;
    this.log.push(`${this.play.game.state.time.toFixed(2)} ${c.type} ${why ?? 'not heard'}`);
    if (this.log.length > 12) this.log.shift();
    if (why) this.player.refused?.(c, why);
  }

  private move(c: Command): ReturnType<OnTheRoad['give']> {
    const { hand, hud, game } = this.play;
    // A burst has emptied the hand while the button was down: it comes up before the next press.
    if (c.type === 'beginShove' && hand.held && !game.bus.hand) hand.release();
    this.play.refusal = null;
    if (c.type === 'beginShove') hand.begin(c.person, c.opening, true);
    else if (c.type === 'endShove') hand.release();
    else if (c.type === 'pullAway') hud.key('Enter');
    else if (c.type === 'buy') hud.key(`Digit${1 + (game.wall.offers.find((o) => o.part.id === c.part)?.hook ?? 9)}`);
    else this.play.give(c);
    return this.play.refusal;
  }
}
