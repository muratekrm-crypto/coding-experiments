/** How goods stand in the pan of the scale: all of a kind, beside each other as far as there is room, and the rest on top of them. */
import type { Matrix4 } from 'three';

export interface InPan {
  w: number;
  h: number;
  d: number;
  round?: boolean;
}

/** From the middle to its edge, in metres; up to where it is flat, and how steeply it rises from there on. */
const PAN = { edge: 0.128, flat: 0.078, rises: 0.375 };
/** Metres between two of them, and radians that nobody minds. */
const GAP = 0.003;
const ASKEW = 0.22;

interface Layer {
  places: [x: number, z: number][];
  /** From the middle to the outermost corner. */
  reach: number;
}

/** A ring of round things, and from six on one in its middle. */
function ring(count: number, wide: number): Layer {
  const apart = wide + GAP;
  const middle = count === 1 || count > 5 ? 1 : 0;
  const around = count - middle;
  const far = around === 0 ? 0 : Math.max(middle ? apart : 0, apart / 2 / Math.sin(Math.PI / Math.max(2, around)));
  const places = Array.from({ length: around }, (_, i): [number, number] => {
    // Two stand side by side, three with one of them in front.
    const turn = around === 2 ? Math.PI / 2 + i * Math.PI : (i * 2 * Math.PI) / around;
    return [Math.sin(turn) * far, Math.cos(turn) * far];
  });
  return { places: middle ? [[0, 0], ...places] : places, reach: far + wide / 2 };
}

/** Rows of boxes, as close to a square as it goes. */
function rows(count: number, wide: number, deep: number): Layer {
  let best: Layer | null = null;
  for (let columns = 1; columns <= count; columns++) {
    const lines = Math.ceil(count / columns);
    const [w, d] = [wide + GAP, deep + GAP];
    const reach = Math.hypot(columns * w, lines * d) / 2;
    if (best && best.reach <= reach) continue;
    const places = Array.from({ length: count }, (_, i): [number, number] => {
      const line = Math.floor(i / columns);
      const inLine = line === lines - 1 ? count - line * columns : columns;
      return [((i % columns) - (inLine - 1) / 2) * w, ((lines - 1) / 2 - line) * d];
    });
    best = { places, reach };
  }
  return best as Layer;
}

const layerOf = (count: number, { w, d, round = false }: InPan): Layer => (round ? ring(count, w) : rows(count, w, d));

/** Number `place` of so many. The fronts look along +z, the middle of the pan is the origin. */
export function inPan(size: InPan, place: number, count: number, into: Matrix4): Matrix4 {
  let most = 1;
  while (most < Math.min(count, 7) && layerOf(most + 1, size).reach <= PAN.edge) most++;
  const { places, reach } = layerOf(Math.min(count, most), size);
  const level = Math.floor(place / most);
  // On top the middle comes first, so that nothing stands on air.
  const spots = level === 0 ? places : places.toSorted(([ax, az], [bx, bz]) => Math.hypot(ax, az) - Math.hypot(bx, bz));
  const [x, z] = spots[place % most] ?? [0, 0];
  const lifted = Math.max(0, Math.min(PAN.edge, reach) - PAN.flat) * PAN.rises;
  const askew = size.round ? ASKEW : ASKEW / 4;
  return into.makeRotationY(((place * 7) % 5) / 2 * askew - askew).setPosition(x, lifted + level * size.h, z);
}
