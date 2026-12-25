/** Where the cat is: on our board it says that nobody else will come today, and nobody sees it come out of nothing. */
import { PerspectiveCamera } from 'three';
import { describe, expect, it } from 'vitest';
import { town } from '../../src/data/index';
import { BAYS, BOARD, createCatPlace, limitsAtBoard, limitsOn, type Coming, type Spot } from '../../src/render/street/cat';

type Point = readonly [x: number, z: number];
const COUNTER: Point = [6.2, -4.9];
const WINDOW: Point = [3, 0];

/** The street without a picture, seen by somebody who stands there and looks there. */
function street({ isCalm = false } = {}) {
  const place = createCatPlace();
  let taken: number[] = [];
  return {
    place,
    stand: (xs: number[]) => void (taken = xs),
    pass(seconds: number, isQuiet: boolean, [x, z]: Point, [toX, toZ]: Point, { hour = 15, isBusy = false } = {}): Coming | null {
      const eye = new PerspectiveCamera();
      eye.position.set(x, 1.6, z);
      eye.lookAt(toX, 1.2, toZ);
      eye.updateMatrixWorld();
      return place.follow({ hour, eye, isQuiet, isBusy, isCalm, dt: seconds, isTaken: (at) => taken.includes(at) });
    },
  };
}
const isOnBoard = ({ on, y }: Readonly<Spot>) => on === 'board' && y === BOARD.top;

describe('the cat and its board', () => {
  it('jumps up from the pavement when nobody else will come, before the eyes of whoever stands at the counter', () => {
    const { place, pass } = street();
    pass(1, false, COUNTER, WINDOW);
    expect(isOnBoard(place.spot)).toBe(false);
    expect(pass(0.02, true, COUNTER, WINDOW)).toEqual({ how: 'up' });
    expect(isOnBoard(place.spot)).toBe(true);
    expect(pass(1, true, COUNTER, WINDOW)).toBeNull();
  });

  it('stays for a moment when somebody comes after all, and then jumps down', () => {
    const { place, pass } = street();
    pass(1, true, COUNTER, WINDOW);
    expect(pass(1, false, COUNTER, WINDOW)).toBeNull();
    expect(pass(1, true, COUNTER, WINDOW)).toBeNull();
    expect(pass(4.9, false, COUNTER, WINDOW)).toBeNull();
    expect(pass(0.2, false, COUNTER, WINDOW)).toEqual({ how: 'down' });
    // On its way nobody asks it for anything.
    expect(pass(9, false, COUNTER, WINDOW, { isBusy: true })).toBeNull();
    place.land({ x: 2.4, y: 0, z: 0.9, heading: 0 });
    expect(place.spot.on).toBe('street');
  });

  it('is gone when nobody has looked', () => {
    const { place, pass } = street();
    pass(1, true, COUNTER, WINDOW);
    pass(1, false, COUNTER, [6, -9]);
    expect(isOnBoard(place.spot)).toBe(false);
  });

  it('does not appear while one looks at the sill from the pavement, and is there when one has looked away', () => {
    const { place, pass } = street();
    pass(1, false, [3, 3], [3, 0]);
    expect(pass(1, true, [3, 3], [3, 0])).toBeNull();
    expect(isOnBoard(place.spot)).toBe(false);
    expect(pass(1, true, [3, 3], [30, 3])).toEqual({ how: 'there', pose: 'sit' });
    expect(isOnBoard(place.spot)).toBe(true);
  });

  it('neither jumps up nor down for whoever wants less motion', () => {
    const { place, pass } = street({ isCalm: true });
    pass(1, false, COUNTER, WINDOW);
    expect(pass(1, true, COUNTER, WINDOW)).toBeNull();
    pass(1, true, COUNTER, [6, -9]);
    expect(isOnBoard(place.spot)).toBe(true);
    expect(pass(30, false, COUNTER, WINDOW)).toBeNull();
    expect(isOnBoard(place.spot)).toBe(true);
  });

  it('has its board where nothing stands under the window, and changes that behind our back', () => {
    const { place, pass, stand } = street();
    pass(1, true, COUNTER, WINDOW);
    stand([BAYS[0]]);
    pass(1, true, COUNTER, WINDOW);
    expect(place.board).toBe(BAYS[0]);
    pass(1, true, COUNTER, [6, -9]);
    expect(place.board).toBe(BAYS[1]);
    pass(1, true, COUNTER, [6, -9]);
    expect(place.spot).toMatchObject({ on: 'board', x: BAYS[1] });
    stand([...BAYS]);
    pass(1, true, COUNTER, [6, -9]);
    expect(place.board).toBeNull();
    pass(1, true, COUNTER, [6, -9]);
    expect(isOnBoard(place.spot)).toBe(false);
  });
});

describe('the cat in the street', () => {
  it('goes through its day, and never while somebody sees the old place or the new one', () => {
    const { place, pass } = street();
    for (const seat of town.cat) {
      const hour = seat.from + 0.1;
      const before = { ...place.spot };
      if (before.y > -5) {
        // From the street, for from the shop our wall hides most of it.
        expect(pass(1, false, [before.x + 2, before.z + 2], [before.x, before.z], { hour })).toBeNull();
        expect(pass(1, false, [seat.x - 3, seat.z + 2], [seat.x, seat.z], { hour })).toBeNull();
        expect(place.spot).toEqual(before);
      }
      expect(pass(1, false, [20, -9], [20, -20], { hour })?.how).toBe('there');
      expect(place.spot).toMatchObject({ x: seat.x, z: seat.z, on: 'street' });
    }
  });

  it('sits where somebody has asked it to, until nobody wants it there any more', () => {
    const { place, pass } = street();
    const away: Point = [6, -9];
    pass(1, true, COUNTER, WINDOW);
    place.invite({ x: 4.5, y: 0.9, z: -0.8, heading: 0, isWide: false, pose: 'curl' });
    expect(pass(1, true, COUNTER, WINDOW)).toBeNull();
    expect(pass(1, true, COUNTER, away)).toEqual({ how: 'there', pose: 'curl' });
    expect(place.spot).toMatchObject({ x: 4.5, on: 'guest', isWide: false });
    expect(pass(60, true, COUNTER, away)).toBeNull();
    place.invite(null);
    pass(1, true, COUNTER, away);
    expect(place.spot.on).toBe('street');
  });
});

describe('what is solid', () => {
  const kept = (limits: (points: Float32Array, i: number) => void, point: [number, number, number]) => {
    const list = Float32Array.from(point);
    limits(list, 0);
    return [...list].map((value) => Math.round(value * 1000) / 1000);
  };

  it('keeps fur on the board, out of the frame and out of the glass', () => {
    const limits = limitsAtBoard(3.1);
    expect(kept(limits, [3.1, 0.51, 0.55])).toEqual([3.1, 0.521, 0.55]);
    expect(kept(limits, [3.1, 0.55, 0.36])).toEqual([3.1, 0.55, 0.384]);
    expect(kept(limits, [3.1, 0.7, 0.3])).toEqual([3.1, 0.7, 0.349]);
    // Beside the board and above it, it is free.
    expect(kept(limits, [2.7, 0.3, 0.6])).toEqual([2.7, 0.3, 0.6]);
    expect(kept(limits, [3.1, 0.7, 0.5])).toEqual([3.1, 0.7, 0.5]);
  });

  it('keeps fur above any other place it sits on', () => {
    expect(kept(limitsOn(0.69), [4, 0.6, 12])).toEqual([4, 0.691, 12]);
  });
});
