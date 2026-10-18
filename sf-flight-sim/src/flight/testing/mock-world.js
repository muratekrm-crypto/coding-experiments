// Mock world for flight-model unit tests and the flight sandbox: flat grass at the airfield
// elevation, a 3500 × 60 m runway (4 m MSL, heading `runwayHeading`) with taxiway/apron beside it,
// the "Bay" (water, sea level) beyond
// x > 6000 and the "Pacific" for x < -20000, and one solid tower obstacle with a human label.
// `bayBefore` (m) makes it SFO 28R-like: the Bay also begins that far before the runway start,
// with an approach-light pier (deck + light stands, 5.2 m MSL) along the extended centreline.
// Same interface as src/core/world.js (groundAt / collide / surfaces / obstacles).

const DEG = Math.PI / 180;

/**
 * @param {{runwayHeading?:number, runwayLength?:number, runwayWidth?:number, elevation?:number,
 *          tower?: {x:number, z:number, r:number, h:number, label?:string}|null,
 *          bayBefore?:number|null}} [opts]
 */
export function createMockWorld({
  runwayHeading = 284,
  runwayLength = 3500,
  runwayWidth = 60,
  elevation = 4,
  tower = { x: 0, z: -9000, r: 30, h: 300, label: 'Test Tower' },
  bayBefore = null,
} = {}) {
  const h = runwayHeading * DEG;
  const dx = Math.sin(h);
  const dz = -Math.cos(h);
  // runway starts at the origin and runs along the heading
  const runway = {
    name: 'TEST pavement',
    start: { x: 0, z: 0 },
    dir: { x: dx, z: dz },
    heading: runwayHeading,
    length: runwayLength,
    width: runwayWidth,
    elevation,
    sample(x, z) {
      const a = x * dx + z * dz;
      const c = x * -dz + z * dx; // + = right of the centreline
      if (a > -100 && a < runwayLength + 100 && c > -runwayWidth / 2 && c < runwayWidth / 2) {
        out.height = elevation;
        out.type = 'runway';
        out.friction = 0.8;
        return out;
      }
      if (a > -300 && a < runwayLength + 300 && c > -400 && c < 400 && Math.abs(c) < 150) {
        out.height = elevation;
        out.type = c > 0 ? 'taxiway' : 'apron';
        out.friction = 0.75;
        return out;
      }
      return null;
    },
  };
  const out = { height: 0, type: 'runway', friction: 0.8 };
  const obstacle = {
    name: 'test-obstacles',
    test(x, y, z, r) {
      if (!tower) return null;
      const ddx = x - tower.x;
      const ddz = z - tower.z;
      const rr = tower.r + r;
      if (ddx * ddx + ddz * ddz < rr * rr && y - r < tower.h) return hit;
      return null;
    },
  };
  const hit = { name: 'tower', label: tower?.label };
  // approach-light pier over the Bay (bayBefore): from the shore to 900 m before the runway start,
  // 1.5 m wide each side of the centreline, deck + light stands up to 5.2 m MSL (SFO 28R's ALS piers)
  const pierHit = { name: 'als-pier', label: 'Approach light pier' };
  const pier = {
    name: 'test-als-pier',
    test(x, y, z, r) {
      const a = x * dx + z * dz;
      const c = x * -dz + z * dx;
      if (a > -bayBefore + r || a < -900 - r || c > 1.5 + r || c < -1.5 - r || y - r > 5.2) return null;
      return pierHit;
    },
  };
  const obstacles = [];
  if (tower) obstacles.push(obstacle);
  if (bayBefore != null) obstacles.push(pier);
  const runwayEnd = { airport: 'TEST', id: String(Math.round(runwayHeading / 10) % 36 || 36), headingTrue: runwayHeading, threshold: { x: 0, z: 0 }, dir: { x: dx, z: dz }, lengthM: runwayLength, widthM: runwayWidth, elevation };
  const world = {
    terrain: null,
    /** like the airports module's RUNWAYS (the flare law's approach band) */
    runways: [runwayEnd],
    /** like the airports module's runwayAt(): runway end under (x, z) aligned with the heading */
    runwayAt(x, z, heading) {
      const a = x * dx + z * dz;
      const c = x * -dz + z * dx;
      if (a < 0 || a > runwayLength || Math.abs(c) > runwayWidth / 2) return null;
      const diff = Math.abs((((heading ?? runwayHeading) - runwayHeading + 540) % 360) - 180);
      return diff < 90 ? runwayEnd : null;
    },
    surfaces: [runway],
    obstacles,
    runway,
    heightAt(x, z) {
      return world.isWater(x, z) ? -10 : elevation;
    },
    isWater(x, z = 0) {
      return x > 6000 || x < -20000 || (bayBefore != null && x * dx + z * dz < -bayBefore);
    },
    groundAt(x, z, o = { height: 0, type: 'ground', friction: 0.8 }) {
      if (world.isWater(x, z)) {
        o.height = 0;
        o.type = 'water';
        o.friction = 0.8;
      } else {
        o.height = elevation;
        o.type = 'ground';
        o.friction = 0.6;
      }
      for (let i = 0; i < world.surfaces.length; i++) {
        const s = world.surfaces[i].sample(x, z);
        if (s && s.height >= o.height - 2) {
          o.height = s.height;
          o.type = s.type;
          o.friction = s.friction ?? 0.8;
        }
      }
      return o;
    },
    collide(x, y, z, r) {
      for (let i = 0; i < world.obstacles.length; i++) {
        const hh = world.obstacles[i].test(x, y, z, r);
        if (hh) return hh;
      }
      return null;
    },
  };
  return world;
}

/** Minimal event bus that records every event (tests). */
export function createRecordingBus() {
  const events = [];
  const handlers = new Map();
  return {
    events,
    on(type, fn) {
      if (!handlers.has(type)) handlers.set(type, new Set());
      handlers.get(type).add(fn);
      return () => handlers.get(type).delete(fn);
    },
    emit(type, payload) {
      events.push({ type, payload });
      for (const fn of handlers.get(type) ?? []) fn(payload);
    },
  };
}
