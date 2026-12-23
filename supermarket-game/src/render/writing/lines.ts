/** Lines that change while the game runs, letter by letter among the solids: words on signs and boards. No draw call of their own. */
import { Matrix4, Vector3 } from 'three';
import type { Ink } from '../../data/types';
import type { Carried, Solid, Solids } from '../solids/solids';
import type { Alphabet, Line } from './alphabet';

export interface Written extends Carried {
  paint(ink: Ink): void;
  readonly width: number;
}

export interface Lines {
  /** A line on its own. `place`: its x is the way one reads, y is up, z looks at the reader. */
  write(line: Line, ink: Ink, place: Matrix4): Written;
  /** A line on a solid, which takes it along and away. `at` is its place there. */
  writeOn(solid: Solid, line: Line, ink: Ink, at: Matrix4): Written;
}

export function createLines(solids: Solids, alphabet: Alphabet): Lines {
  const scale = new Vector3();
  const whole = new Matrix4();

  function write(line: Line, ink: Ink, start: Matrix4, onto = new Matrix4()): Written {
    const { letters, width } = alphabet.set(line);
    const shown = letters.flatMap(({ char, x, y, turn, size }): { letter: Solid; at: Matrix4 }[] => {
      const shape = alphabet.shapeOf(line.face, char);
      if (!solids.has(shape)) return [];
      const at = new Matrix4().makeRotationZ(turn).scale(scale.setScalar(size)).setPosition(x, y, 0).premultiply(onto);
      return [{ letter: solids.add(shape, whole.multiplyMatrices(start, at), { inks: [ink], shadow: false }), at }];
    });
    const all = (what: (letter: Solid) => void) => {
      for (const { letter } of shown) what(letter);
    };
    return {
      width,
      moveTo(place) {
        for (const { letter, at } of shown) letter.moveTo(whole.multiplyMatrices(place, at));
      },
      paint: (next) => all((letter) => letter.paint([next])),
      highlight: (isOn) => all((letter) => letter.highlight(isOn)),
      show: (isShown) => all((letter) => letter.show(isShown)),
      remove: () => all((letter) => letter.remove()),
    };
  }

  return {
    write,
    writeOn(solid, line, ink, at) {
      const written = write(line, ink, solid.matrix, at);
      const takeOff = solid.carry(written);
      return {
        ...written,
        remove() {
          takeOff();
          written.remove();
        },
      };
    },
  };
}
