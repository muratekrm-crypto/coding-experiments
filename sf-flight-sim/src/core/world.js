// Physical world queries shared by physics, cameras, HUD, AI, etc. (ctx.world)
//
// Providers are registered by the rendering systems that own the data:
//   - terrain system sets world.terrain
//   - airport system adds surface providers (runways/taxiways, exactly flat)
//   - city/landmarks/airport add obstacle providers (buildings, bridge towers, ...)

export class World {
  constructor() {
    /**
     * @type {null | {
     *   getHeight(x:number, z:number): number,   // terrain/seabed height in meters (can be < 0 under water)
     *   isWater(x:number, z:number): boolean,     // true if open water at sea level (bay/ocean)
     *   bounds: {minX:number,maxX:number,minZ:number,maxZ:number},
     *   heightTexture?: import('three').Texture,  // optional: R = height (m), covers bounds
     * }}
     */
    this.terrain = null;
    /** @type {{name:string, sample(x:number, z:number): (null | {height:number, type:string, friction?:number})}[]} */
    this.surfaces = [];
    /** @type {{name:string, test(x:number, y:number, z:number, r:number): (null | {name:string})}[]} */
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

  /**
   * Ground under (x, z): the highest of terrain, sea surface (y = 0) and registered surfaces.
   * type: 'water' | 'ground' | 'runway' | 'taxiway' | 'apron' | <provider-defined>
   * Reuses `out` to avoid allocations in the physics hot loop.
   */
  groundAt(x, z, out = { height: 0, type: 'ground', friction: 0.8 }) {
    let h = 0;
    let type = 'water';
    let friction = 0.8;
    const t = this.terrain;
    if (t) {
      const th = t.getHeight(x, z);
      if (t.isWater(x, z)) {
        h = Math.max(th, 0);
        type = th > 0.05 ? 'ground' : 'water';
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

  /** Returns null or the first obstacle hit by a sphere at (x, y, z) radius r. */
  collide(x, y, z, r) {
    for (let i = 0; i < this.obstacles.length; i++) {
      const hit = this.obstacles[i].test(x, y, z, r);
      if (hit) return hit;
    }
    return null;
  }
}
