// Terrain / obstacle look-ahead for the GPWS ("terrain", "pull up"): projects the current
// velocity vector forward and reports the first time it meets the ground (terrain, sea surface
// or paved surface) or a registered obstacle. Cheap: ≤ ~30 world queries, run a few times per
// second. Pure except for the world interface (ctx.world: groundAt, collide).

const scratch = { height: 0, type: 'ground', friction: 0.8 };
// In landing configuration, meeting a runway (or the Bay, which every SFO final crosses at a few
// hundred feet) is the plan, not a hazard; neither is flat ground on short final. Only rising
// terrain (a hill ahead, ≥ RISE m above the ground below us now) or an obstacle is.
const LANDING_OK = new Set(['runway', 'taxiway', 'apron', 'water']);
const RISE = 30;

/**
 * @param {{groundAt?:Function, heightAt?:Function, collide?:Function}|null} world
 * @param {{position:{x,y,z}, velocity:{x,y,z}}} st flight state (CG position)
 * @param {{horizon?:number, step?:number, clearance?:number, obstacleHorizon?:number,
 *          obstacleRadius?:number, landing?:boolean}} [opts]
 *   clearance: metres between the CG and the ground that count as impact (≈ gear height + margin)
 *   landing: landing configuration — runway / water / flat-ground hits are ignored (normal
 *            approach path); rising terrain and obstacles still warn
 * @returns {{tti:number, kind:null|'terrain'|'obstacle', type:string|null}}
 */
export function probeTerrain(world, st, opts = {}, out = { tti: Infinity, kind: null, type: null }) {
  out.tti = Infinity;
  out.kind = null;
  out.type = null;
  const p = st?.position;
  const v = st?.velocity;
  if (!world || !p || !v) return out;
  const speed = Math.hypot(v.x, v.y, v.z);
  if (!(speed > 15)) return out;
  const { horizon = 14, step = 0.5, clearance = 5, obstacleHorizon = 8, obstacleRadius = 12, landing = false } = opts;
  const canGround = typeof world.groundAt === 'function';
  const canHeight = typeof world.heightAt === 'function';
  const canCollide = typeof world.collide === 'function';
  let baseline = 0;
  if (landing) {
    if (canGround) baseline = world.groundAt(p.x, p.z, scratch).height;
    else if (canHeight) baseline = Math.max(0, world.heightAt(p.x, p.z));
  }
  for (let t = step; t <= horizon + 1e-9; t += step) {
    const x = p.x + v.x * t;
    const y = p.y + v.y * t;
    const z = p.z + v.z * t;
    let h = 0;
    let type = 'ground';
    if (canGround) {
      world.groundAt(x, z, scratch);
      h = scratch.height;
      type = scratch.type;
    } else if (canHeight) {
      h = Math.max(0, world.heightAt(x, z));
    }
    if (y - clearance < h) {
      if (landing && (LANDING_OK.has(type) || h - baseline < RISE)) return out;
      out.tti = t;
      out.kind = 'terrain';
      out.type = type;
      return out;
    }
    if (canCollide && t <= obstacleHorizon) {
      const hit = world.collide(x, y, z, obstacleRadius);
      if (hit) {
        out.tti = t;
        out.kind = 'obstacle';
        out.type = hit.name ?? 'obstacle';
        return out;
      }
    }
  }
  return out;
}
