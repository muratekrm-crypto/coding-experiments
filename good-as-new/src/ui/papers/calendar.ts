/**
 * The wall calendar every shop got from the tyre dealer round the corner: a picture that has seen
 * better ink, and a block of leaves with one day each. Yesterday is torn off, never folded over.
 */
import { h, Paper } from '../desk.ts';
import type { Desk } from '../desk.ts';
import { LEAVES } from '../../content/leaves.ts';
import { CALENDAR, MONTHS, WEEKDAYS } from '../../content/ui.ts';
import { clear, hex, stock } from '../look/colours.ts';
import { dice } from '../look/dice.ts';
import { printLine } from '../look/sheet.ts';
import type { Pen, SheetSpec } from '../look/sheet.ts';
import { leaves } from '../motion.ts';
import { choosable } from './marks.ts';

export interface Leaf {
  /** Nights from the first day, which is 1: every leaf has its own saying at the foot. */
  day: number;
  /** 0 is Monday. */
  weekday: number;
  date: number;
  /** 0 is January. */
  month: number;
}

/** A spinning top with a tyre round it, on a road, in two colours that don't quite meet. */
function picture(pen: Pen, width: number, height: number, unit: number): void {
  const top = height * 0.045;
  const tall = 172 * unit;
  pen.save();
  pen.beginPath();
  pen.rect(12 * unit, top, width - 24 * unit, tall);
  pen.clip();
  pen.fillStyle = hex('mustard');
  pen.fillRect(0, 0, width, height);
  // Rays, as on every second poster of those years.
  pen.fillStyle = clear(hex('cream'), 0.5);
  const [cx, cy] = [width / 2, top + 92 * unit];
  for (let i = 0; i < 18; i += 1) {
    pen.beginPath();
    pen.moveTo(cx, cy);
    pen.arc(cx, cy, 300 * unit, (i / 18) * Math.PI * 2, ((i + 0.5) / 18) * Math.PI * 2);
    pen.fill();
  }
  const plate = (colour: string, dx: number, dy: number, draw: () => void) => {
    pen.save();
    pen.translate(cx + dx * unit, cy + dy * unit);
    pen.rotate(-0.16);
    pen.scale(unit, unit);
    pen.fillStyle = pen.strokeStyle = colour;
    draw();
    pen.restore();
  };
  plate(hex('sanayi_blue'), 2.2, 1.6, () => {
    pen.beginPath();
    pen.moveTo(-46, -14);
    pen.bezierCurveTo(-40, 34, -10, 40, 0, 70);
    pen.bezierCurveTo(10, 40, 40, 34, 46, -14);
    pen.closePath();
    pen.fill();
    pen.fillRect(-5, -64, 10, 36);
  });
  plate(hex('ink'), 0, 0, () => {
    pen.lineWidth = 19;
    pen.beginPath();
    pen.ellipse(0, -14, 66, 21, 0, 0, Math.PI * 2);
    pen.stroke();
    pen.lineWidth = 3;
    // The tread.
    for (let a = 0; a < Math.PI * 2; a += 0.17) {
      pen.beginPath();
      pen.moveTo(Math.cos(a) * 73, -14 + Math.sin(a) * 28);
      pen.lineTo(Math.cos(a + 0.05) * 79, -14 + Math.sin(a + 0.05) * 33);
      pen.stroke();
    }
    pen.lineWidth = 2.4;
    pen.beginPath();
    pen.moveTo(-5, -64);
    pen.quadraticCurveTo(0, -70, 5, -64);
    pen.stroke();
  });
  plate(hex('cream'), 0, 0, () => {
    pen.lineWidth = 2.4;
    pen.beginPath();
    pen.ellipse(0, -14, 66, 21, 0, 0.3, 2.6);
    pen.stroke();
  });
  // It has been spinning for a while.
  plate(hex('red'), 0, 0, () => {
    pen.lineWidth = 3.4;
    for (const [r, from, to] of [[98, -0.5, 0.35], [112, -0.35, 0.1], [98, 2.7, 3.5], [112, 2.95, 3.35]] as const) {
      pen.beginPath();
      pen.ellipse(0, -10, r, r * 0.42, 0, from, to);
      pen.stroke();
    }
  });
  pen.restore();
}

export class WallCalendar {
  readonly #desk: Desk;
  #back: Paper | null = null;
  #leaf: Paper | null = null;
  #today: Leaf | null = null;

  constructor(desk: Desk) {
    this.#desk = desk;
  }

  /**
   * Hangs it up. With `tomorrow` the leaf can be torn off, and the promise says that it was. Without
   * it, or when somebody turns away, it is only looked at. `tear` does it for whoever doesn't.
   */
  show(today: Leaf, tomorrow: Leaf | null = null): { torn: Promise<boolean>; tear(): void; close(): void } {
    this.#back?.remove();
    this.#today = today;
    const desk = this.#desk;
    const back = new Paper(desk, {
      name: 'calendar', turn: -0.8, sound: 'card.lay', weight: 0.5,
      sheet: {
        colour: stock('till'), seed: 33, body: 'card', holes: [{ x: 150, y: 9, r: 3.6 }],
        print(pen, width, height, unit) {
          picture(pen, width, height, unit);
          pen.fillStyle = hex('red');
          pen.fillRect(0, height - 47 * unit, width, 47 * unit);
        },
      },
    });
    this.#back = back;
    back.text.append(
      h('p.sign.dealer', { lang: 'tr' }, CALENDAR.dealer), h('p.print.motto', null, CALENDAR.motto),
      h('p.print.address', { lang: 'tr' }, CALENDAR.address),
    );
    back.lay('here');
    if (tomorrow !== null) this.#page(tomorrow, false);
    this.#leaf = this.#page(today, true);
    let settle!: (torn: boolean) => void;
    const torn = new Promise<boolean>((resolve) => { settle = resolve; });
    const close = (yes: boolean) => {
      settle(yes);
      if (this.#back === back) this.#back = null;
      back.away('here');
    };
    let tear = (): void => {};
    if (tomorrow !== null) {
      const line = h('p.pencil.pull', null, h('span', null, CALENDAR.tear));
      // On a strip of masking tape that hangs out at the side.
      const strip = new Paper(desk, { name: 'pulls', layer: back.text, turn: -3.2, sheet: { colour: stock('copy'), seed: 81, edges: { left: 'torn', right: 'torn' }, lift: 0.5 } });
      strip.text.append(line);
      strip.set();
      const leaf = this.#leaf;
      let gone = false;
      const pull = () => {
        if (gone || back.gone) return;
        gone = true;
        back.release();
        strip.remove();
        this.#tear(leaf);
        this.#today = tomorrow;
        settle(true);
      };
      tear = pull;
      choosable(desk, line, CALENDAR.tear, pull, { on: line.firstChild as HTMLElement, seed: 12 });
      back.take({ keys: 'list', takesMouse: true, back: () => close(false) });
    } else settle(false);
    return { torn, tear: () => tear(), close: () => close(false) };
  }

  get today(): Leaf | null {
    return this.#today;
  }

  #tear(leaf: Paper): void {
    const desk = this.#desk;
    const u = leaf.unit;
    leaf.sheet = { ...leaf.sheet!, edges: { top: 'torn' } };
    leaf.draw();
    desk.sound('paper.tear', leaf.element, 0.5);
    desk.motion.run(leaf, 'pose', 190, leaves, (t) => {
      leaf.pose(70 * u * t, 210 * u * t, 26 * t);
      leaf.element.style.opacity = String(1 - t ** 4);
    }, () => leaf.remove());
  }

  #page({ day, weekday, date, month }: Leaf, front: boolean): Paper {
    const sunday = weekday === 6;
    const colour = hex(sunday ? 'red' : 'ink');
    const [dish, says] = LEAVES[(day - 1) % LEAVES.length]!;
    const sheet: SheetSpec = {
      colour: stock('form'), seed: 200 + date, lift: front ? 0.5 : 0.2, rule: colour,
      print(pen, width, _height, unit) {
        // The staples that hold the block, and stubs of the days before.
        pen.strokeStyle = hex('iron');
        for (const x of [0.28, 0.72]) printLine(pen, width * x - 7 * unit, 6 * unit, width * x + 7 * unit, 6 * unit, 2 * unit, dice(3));
      },
    };
    const page = new Paper(this.#desk, { name: `leaf${sunday ? ' sunday' : ''}`, layer: this.#back!.text, sheet, sound: 'paper.lay', weight: 0.2 });
    page.text.append(
      h('p.print.month', { rule: 'bottom' }, capitals(MONTHS[month]!)),
      h('p.sign.date', null, String(date)),
      h('p.print.weekday', { rule: 'top bottom' }, capitals(WEEKDAYS[weekday]!)),
      h('p.print.says', null, says),
      h('p.print.dish', { rule: 'top dots' }, h('b', null, `${CALENDAR.dish}: `), dish),
    );
    page.set();
    return page;
  }

  close(): void {
    this.#leaf = null;
    this.#back?.away('here');
    this.#back = null;
  }
}

/** Names of days and months are English words, so they don't get Turkish capitals. */
const capitals = (text: string) => text.toUpperCase();
