/**
 * Where the sun reaches. Some pictures, drawn again only when the sun or something in its way has moved:
 *
 * - The way in: how much light passes each point of the front of the house, just behind the windows. Whoever stands in
 *   the room asks it once, and the further away they are, the more blurred. So the edges of a patch of sun are sharp
 *   at the window and soft at the back of the shop, without noise and without many samples.
 * - Maps on one texture, each a grid in which one finds the ray of light that a point lies on, with the height of the
 *   first thing on that ray: one of the street, and three of the rooms, for the light that comes through the front of the
 *   house, through roofs of glass, and through windows at the side.
 * - One more of the fronts across the street. The sun stands behind them from morning to evening and would never touch what one
 *   sees through the window all day. So for them alone it stands on our side of the street, at the same height and as far to the
 *   right or left. Only their own mesh knows about it (Variant.across); what stands on the ground has the true sun.
 *
 * Shops are built of upright edges and of edges that run along the street. In all these maps an upright line is a column
 * and a line along the street is a row, wherever the sun stands, so their shadows have straight edges, not combs.
 */
import {
  Camera, Color, DepthTexture, LessEqualCompare, LinearFilter, LinearMipmapLinearFilter, Matrix4, RedFormat, UnsignedShortType, Vector3,
  WebGLRenderTarget, type Scene, type Vector4, type WebGLRenderer,
} from 'three';
import type { Rect, Span } from '../shared/grid';
import type { WorldUniforms } from './material/materials';
import { SPLIT } from './material/split';
import type { Pass } from './passes';

/** A way for the sun into the house: a flat box that fills a window, a door or a roof of glass. */
export interface WayIn extends Rect {
  y: Span;
}

/** All of them: through the front of the house, through roofs of glass, and from the side street. */
export type WaysIn = Record<'front' | 'above' | 'beside', readonly WayIn[]>;

export interface Sun {
  /** Where it stands now. Its pictures are drawn again as soon as shadows have moved by a visible bit. */
  aim(sunward: Vector3): void;
  /** The ways into our rooms. */
  cover(ways: WaysIn): void;
  /** Something that stops the sun has moved. With its place along z and its radius only the side it is on is drawn again; without them all of it, with the houses across the street. */
  touch(z?: number, radius?: number): void;
  /** Half as many texels as the maps have columns. */
  setSize(size: number): void;
  /** Draws what is out of date. `begin` is told before every pass which one it is. */
  draw(renderer: WebGLRenderer, casters: Scene, begin: (pass: Pass) => void): void;
  /** What it held is gone: after a lost context. */
  forget(): void;
  dispose(): void;
}

/** Nothing nearer than this throws a shadow on the fronts across the street. */
const ACROSS_FROM = 9.5;
/** Heights between which depth is measured. Whatever is higher is pressed flat onto the top. */
const TOP = 7;
const BOTTOM = -0.5;
/** On the map of the street a lower sun stands this high. */
const LOWEST = Math.sin((6 * Math.PI) / 180);
/** The least the sun comes from the front, as a share. The shader knows the same number. */
const FRONTAL = 0.08;
/** The front of the house with all its windows. */
const FRONT = { x: -0.5, y: 0, width: 22, height: 3.4, texelsPerMetre: 96 };
/** Metres of street its map covers, and how far it reaches up the fronts, measured on the floor behind them. */
const STREET: Rect = { x: [-14, 28], z: [-4.5, 12] };
/** The fronts across the street: their plane, their extent along x and up to where they reach. */
const ACROSS = { z: 12, x: -17, width: 56, y: -0.4, height: 11.6, top: 13 };
/** Its columns lean at most so many metres per metre, and it covers its whole width this far in front of the house. */
const LEAN = 2.6;
const PAVEMENT = 3;
/** Radius of the soft edge per metre of way. The real sun has half of that; this one has a little haze. */
const SPREAD = 0.0115;
/** A wall keeps so many texels away from its own shadow, but never more than so many metres. */
const KEEP = 3;
const FURTHEST = 0.03;
/** The fronts across the street lie flat on their map: nearer than this they are full of fine lines. Nobody comes close enough to see the gap. */
const KEEP_ACROSS = 6;
/** Metres a shadow three metres long may be behind the sun. */
const BEHIND = 0.003;

/** Left, lower, right and upper edge of each map on the texture, in parts of `size`. The shader knows them by their place in this list. */
const TILES = { street: [0, 0, 2, 1], front: [0, 1.5, 2, 2], above: [0, 2, 1, 2.5], beside: [1, 2, 2, 2.5], across: [0, 1, 2, 1.5] } as const;
type MapName = keyof typeof TILES;
const NAMES = Object.keys(TILES) as MapName[];

export function createSun(uniforms: WorldUniforms, startSize: number): Sun {
  const { uSunMap, uSunMaps, uSunTiles, uSunKeep, uSunTexel, uSunFront, uSunFrontAt, uSun, uSunSide } = uniforms;
  const camera = new Camera();
  camera.matrixWorldAutoUpdate = false;
  /** From the unit cube of a map to that of the screen. */
  const toScreen = new Matrix4().set(2, 0, 0, -1, 0, 2, 0, -1, 0, 0, 2, -1, 0, 0, 0, 1);
  const toTile = new Matrix4();
  const maps: Record<MapName, Matrix4> = { street: new Matrix4(), front: new Matrix4(), above: new Matrix4(), beside: new Matrix4(), across: new Matrix4() };
  const throughFront = new Matrix4();
  const [white, before] = [new Color(1, 1, 1), new Color()];
  const drawn = new Vector3();
  const now = new Vector3(0, 1, 0);
  let ways: WaysIn = { front: [], above: [], beside: [] };
  let size = startSize;
  let moved = true;
  const old = { inside: true, outside: true, across: true };
  const hasMap = (name: MapName) => name === 'street' || name === 'across' || ways[name].length > 0;
  /** Parts of `size` the texture is high. Most of the time nothing needs its upper rows. */
  const height = () => Math.max(...NAMES.filter(hasMap).map((name) => TILES[name][3]));
  /** Nothing was ever drawn on the map: it does not even exist on the graphics card. */
  let isBlank = true;
  let target = createMap();

  const way = new WebGLRenderTarget(Math.round(FRONT.width * FRONT.texelsPerMetre), Math.round(FRONT.height * FRONT.texelsPerMetre), {
    format: RedFormat, minFilter: LinearMipmapLinearFilter, generateMipmaps: true, samples: 4, depthBuffer: false,
  });
  way.texture.name = 'sun through the front';
  uSunFront.value = way.texture;
  uSunFrontAt.value.set(FRONT.x, 1 / FRONT.width, 1 / FRONT.height, SPREAD * FRONT.texelsPerMetre);

  function createMap(): WebGLRenderTarget {
    isBlank = true;
    const [columns, rows] = [2 * size, height() * size];
    const depth = new DepthTexture(columns, rows, UnsignedShortType);
    depth.name = 'sun';
    depth.compareFunction = LessEqualCompare;
    depth.minFilter = LinearFilter;
    depth.magFilter = LinearFilter;
    uSunMap.value = depth;
    // WebGL wants a colour too. One small channel is the least it takes.
    return new WebGLRenderTarget(columns, rows, { depthTexture: depth, format: RedFormat });
  }

  function renew(): void {
    target.depthTexture?.dispose();
    target.dispose();
    target = createMap();
    moved = true;
  }

  /** What the shader needs to know about a map. `texel` is its coarser side, in metres. */
  function setTile(name: MapName, texel: number): void {
    const i = NAMES.indexOf(name);
    const [left, lower, right, upper] = TILES[name];
    const tile = (uSunTiles.value[i] as Vector4).set(left / 2, lower / height(), right / 2, upper / height());
    toTile.makeScale(tile.z - tile.x, tile.w - tile.y, 1).setPosition(tile.x, tile.y, 0);
    (uSunMaps.value[i] as Matrix4).multiplyMatrices(toTile, maps[name]);
    uSunKeep.value[i] = name === 'across' ? KEEP_ACROSS * texel : Math.min(FURTHEST, KEEP * texel);
  }

  /**
   * A map as seen on the plane z = SPLIT: every point is moved along its ray to there, which leads so many metres aside
   * and up per metre. From x and y on it covers width and height; `isFlat` leaves the depth out.
   */
  function setFrontal(matrix: Matrix4, [x, width]: Span, [y, high]: Span, aside: number, up: number, isFlat = false): void {
    matrix.set(
      1 / width, 0, -aside / width, (SPLIT * aside - x) / width,
      0, 1 / high, -up / high, (SPLIT * up - y) / high,
      0, isFlat ? 0 : -1 / (TOP - BOTTOM), 0, isFlat ? 0.5 : TOP / (TOP - BOTTOM),
      0, 0, 0, 1,
    );
  }

  /** The street as seen on its ground: points are moved along the light down to it, and the columns follow the light. */
  function setStreet(): void {
    const steep = Math.max(now.y, LOWEST);
    // How far a point one metre above the ground is moved.
    const [byX, byZ] = [now.x / steep, now.z / steep];
    const lean = Math.min(LEAN, Math.max(-LEAN, now.x / Math.max(now.z, 1e-3)));
    const [width, depth] = [STREET.x[1] - STREET.x[0], STREET.z[1] - STREET.z[0]];
    const column = width / (2 * size);
    const x = Math.floor((STREET.x[0] - lean * PAVEMENT) / column) * column;
    maps.street.set(
      1 / width, (lean * byZ - byX) / width, -lean / width, (lean * SPLIT - x) / width,
      0, -byZ / depth, 1 / depth, -STREET.z[0] / depth,
      0, -1 / (TOP - BOTTOM), 0, TOP / (TOP - BOTTOM),
      0, 0, 0, 1,
    );
    setTile('street', Math.max(column, depth / size));
  }

  /** The fronts across the street, seen on their own plane by a sun that stands on our side. */
  function setAcross(aside: number, up: number): void {
    const { z, x, width, y, height: high, top } = ACROSS;
    maps.across.set(
      1 / width, 0, aside / width, (-z * aside - x) / width,
      0, 1 / high, up / high, (-z * up - y) / high,
      0, -1 / (top - BOTTOM), 0, top / (top - BOTTOM),
      0, 0, 0, 1,
    );
    setTile('across', Math.max(width / (2 * size), high / (0.5 * size)));
  }

  /** Lays a map of the rooms around all rays that find their way in. */
  function setRooms(name: keyof WaysIn, aside: number, up: number): void {
    if (!hasMap(name)) {
      uSunTiles.value[NAMES.indexOf(name)]?.set(0, 0, 0, 0);
      return;
    }
    const x = reach(ways[name].map((box) => box.x), ways[name].map((box) => box.z), aside);
    const y = reach(ways[name].map((box) => box.y), ways[name].map((box) => box.z), up);
    // In whole metres and whole texels, so that they stay where they are while the sun moves on.
    const width = 2 * Math.ceil((x[1] - x[0] + 0.2) / 2);
    const high = Math.ceil(y[1] - y[0] + 0.1);
    const [left, lower, right, upper] = TILES[name];
    const [column, row] = [width / ((right - left) * size), high / ((upper - lower) * size)];
    const from = (span: Span, long: number, texel: number) => Math.floor(((span[0] + span[1] - long) / 2) / texel) * texel;
    setFrontal(maps[name], [from(x, width, column), width], [from(y, high, row), high], aside, up);
    setTile(name, Math.max(column, row / Math.max(up, 0.2)));
  }

  /** All pictures and what the shaders need to read them, for the sun as it stands now. */
  function setMatrices(): void {
    const ahead = Math.max(now.z, FRONTAL);
    const [aside, up] = [now.x / ahead, now.y / ahead];
    setFrontal(throughFront, [FRONT.x, FRONT.width], [FRONT.y, FRONT.height], aside, up, true);
    setStreet();
    setAcross(aside, up);
    for (const name of ['front', 'above', 'beside'] as const) setRooms(name, aside, up);
    uSunTexel.value.set(1 / (2 * size), 1 / (height() * size));
    uSun.value.copy(now);
  }

  function drawFrom(matrix: Matrix4, from: number, to: number): void {
    camera.projectionMatrix.multiplyMatrices(toScreen, matrix);
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    uSunSide.value.set(from, to);
  }

  return {
    aim(sunward) {
      now.copy(sunward);
      const [a, b] = [Math.max(now.y, LOWEST), Math.max(drawn.y, LOWEST)];
      const late = 3 * Math.hypot(now.x / a - drawn.x / b, now.z / a - drawn.z / b);
      moved ||= late > BEHIND * (2048 / size) || now.y > 0 !== drawn.y > 0;
    },
    cover(next) {
      const was = height();
      ways = next;
      moved = true;
      if (height() !== was) renew();
    },
    touch(z = SPLIT, radius = Infinity) {
      if (z - radius < SPLIT) old.inside = true;
      if (z + radius > SPLIT) old.outside = true;
      if (radius === Infinity) old.across = true;
    },
    setSize(edge) {
      if (edge === size) return;
      size = edge;
      renew();
    },
    draw(renderer, casters, begin) {
      if (moved) {
        moved = false;
        old.inside = true;
        old.outside = true;
        old.across = true;
        drawn.copy(now);
        setMatrices();
      }
      if (now.y <= 0 && isBlank) {
        // The shader asks the map at night, too.
        renderer.setRenderTarget(target);
        renderer.clear();
        isBlank = false;
      }
      if (now.y <= 0 || (!old.inside && !old.outside && !old.across)) return;
      isBlank = false;

      renderer.getClearColor(before);
      const alpha = renderer.getClearAlpha();
      renderer.setClearColor(white, 1);
      if (old.outside) {
        renderer.setRenderTarget(way);
        renderer.clear();
        drawFrom(throughFront, SPLIT, 1e3);
        begin('front');
        renderer.render(casters, camera);
      }
      target.scissorTest = true;
      for (const name of NAMES) {
        const side = name === 'street' ? 'outside' : name === 'across' ? 'across' : 'inside';
        if (!old[side] || !hasMap(name)) continue;
        const [left, lower, right, upper] = TILES[name];
        target.viewport.set(left * size, lower * size, (right - left) * size, (upper - lower) * size);
        target.scissor.copy(target.viewport);
        renderer.setRenderTarget(target);
        renderer.clear();
        // Only what lies on this side of the windows; a door that stands open is on both.
        if (side === 'inside') drawFrom(maps[name], -1e3, SPLIT);
        else drawFrom(maps[name], side === 'across' ? ACROSS_FROM : SPLIT, 1e3);
        begin(side);
        renderer.render(casters, camera);
      }
      old.inside = false;
      old.outside = false;
      old.across = false;
      renderer.setClearColor(before, alpha);
    },
    forget() {
      moved = true;
      isBlank = true;
    },
    dispose() {
      target.depthTexture?.dispose();
      target.dispose();
      way.dispose();
    },
  };
}

/** From where to where rays through these boxes meet the plane z = SPLIT, if they are moved so far per metre. */
function reach(spans: readonly Span[], depths: readonly Span[], perMetre: number): Span {
  const ends = spans.flatMap((span, i) => (depths[i] as Span).flatMap((z) => span.map((at) => at + (SPLIT - z) * perMetre)));
  return [Math.min(...ends), Math.max(...ends)];
}
