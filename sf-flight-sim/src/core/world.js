// Physical world queries shared by physics, cameras, HUD and AI traffic (ctx.world).
//
// Providers are registered by the systems that own the data:
//   terrain   -> world.terrain = { getHeight, isWater, getNormal?, bounds, heightTexture? }
//   airports  -> world.addSurface(...)   exactly-flat paved areas (runways, taxiways, aprons)
//   city, landmarks, airports, ambient -> world.addObstacle(...)   solid things you can hit

export class World {
  constructor() {
    /**
     * @type {null | {
     *   getHeight(x:number, z:number): number,  // terrain / seabed height, meters MSL (< 0 under water)
     *   isWater(x:number, z:number): boolean,    // open water at sea level (Bay, Pacific, lakes)
     *   getNormal?(x:number, z:number, out:{x:number,y:number,z:number}): object,
     *   bounds: {minX:number, maxX:number, minZ:number, maxZ:number},
     *   heightTexture?: import('three').Texture, // R = height (m) over `bounds` (for shaders)
     * }}
     */
    this.terrain = null;
    /** @type {{name:string, sample(x:number, z:number): (null | {height:number, type:string, friction?:number})}[]} */
    this.surfaces = [];
    /** @type {{name:string, test(x:number, y:number, z:number, r:number): (null | {name:string, label?:string})}[]} */
    this.obstacles = [];
  }

  addSurface(provider) {
    this.surfaces.push(provider);
    return () => (this.surfaces = this.surfaces.filter((p) => p !== provider));
  }

  addObstacle(provider) {
    this.obstacles.push(provider);
    return () => (this.obstacles = this.obstacles.filter((p) => p !== provider));
  }

  /** Terrain height (no surfaces, no sea clamp). 0 when no terrain is loaded. */
  heightAt(x, z) {
    return this.terrain ? this.terrain.getHeight(x, z) : 0;
  }

  /**
   * Ground under (x, z): the highest of terrain, sea surface (y = 0) and registered surfaces.
   * type: 'water' | 'ground' | 'runway' | 'taxiway' | 'apron' | provider-defined.
   * Reuses `out` (no allocation in the physics hot loop).
   */
  groundAt(x, z, out = { height: 0, type: 'ground', friction: 0.8 }) {
    let h = 0;
    let type = 'water';
    let friction = 0.8;
    const t = this.terrain;
    if (t) {
      const th = t.getHeight(x, z);
      if (t.isWater(x, z) && th < 0.5) {
        h = Math.max(th, 0);
        type = 'water';
      } else {
        h = th;
        type = 'ground';
      }
    }
    for (let i = 0; i < this.surfaces.length; i++) {
      const s = this.surfaces[i].sample(x, z);
      if (s && s.height >= h - 2) {
        h = s.height;
        type = s.type;
        friction = s.friction ?? 0.8;
      }
    }
    out.height = h;
    out.type = type;
    out.friction = friction;
    return out;
  }

  /** First obstacle hit by a sphere at (x, y, z) with radius r, or null. */
  collide(x, y, z, r) {
    for (let i = 0; i < this.obstacles.length; i++) {
      const hit = this.obstacles[i].test(x, y, z, r);
      if (hit) return hit;
    }
    return null;
  }
}
