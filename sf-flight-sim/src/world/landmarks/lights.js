// Light sprites for landmarks: obstruction lights, deck lamps, floodlight sources, beacons.
// All lights of all landmarks live in ONE THREE.Points object (one draw call); it is rebuilt
// when a landmark finishes building (a few thousand points — cheap).

export const LIGHT = {
  STEADY: 0, // night only (street / deck lamps, windows, clock faces)
  BLINK: 1, // red obstruction beacon, flashing (also faintly by day)
  OBSTRUCTION: 2, // steady red obstruction light (day dim, night full)
  STROBE: 3, // short white flash (beacons, lighthouse)
  SHIMMER: 4, // slow travelling shimmer
};

/** Common light colours (linear RGB, already scaled to a pleasant intensity). */
export const LIGHT_COLORS = {
  red: [3.2, 0.12, 0.06],
  sodium: [2.4, 1.25, 0.45],
  warm: [2.2, 1.6, 0.9],
  white: [2.2, 2.3, 2.5],
  cool: [1.6, 1.9, 2.4],
  green: [0.3, 2.4, 0.6],
  amber: [2.6, 1.4, 0.2],
};

export class LightSet {
  constructor() {
    this.pos = [];
    this.col = [];
    this.par = [];
  }

  get count() {
    return this.pos.length / 3;
  }

  /**
   * @param {number} x world x (m)
   * @param {number} y world y (m)
   * @param {number} z world z (m)
   * @param {number[]} color linear rgb (intensity baked in)
   * @param {number} size apparent size in metres (converted to clamped pixels)
   * @param {number} mode LIGHT.*
   * @param {number} period blink period (s)
   * @param {number} phase 0..1
   */
  add(x, y, z, color, size = 1.5, mode = LIGHT.STEADY, period = 2, phase = 0) {
    this.pos.push(x, y, z);
    this.col.push(color[0], color[1], color[2]);
    this.par.push(size, period, phase, mode);
  }

  /** Appends another set. */
  merge(other) {
    if (!other) return;
    for (const v of other.pos) this.pos.push(v);
    for (const v of other.col) this.col.push(v);
    for (const v of other.par) this.par.push(v);
  }

  toGeometry(THREE) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('aLight', new THREE.Float32BufferAttribute(this.par, 4));
    g.computeBoundingSphere();
    return g;
  }
}
