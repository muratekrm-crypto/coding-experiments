/** One surface in the picture: a mesh and the plate that covers it. Things and pictures are made of these. */
import { BufferAttribute, BufferGeometry, CustomBlending, DoubleSide, FrontSide, GLSL3, MaxEquation, Mesh, OneFactor, OneMinusSrcAlphaFactor, RawShaderMaterial, Vector2, Vector3, Vector4, type Texture } from 'three';
import type { FaceMesh } from './geo.ts';
import { PRIO, type Inked, type Plate, type Plates } from './plates.ts';
import { cutTable, FRAG, SHADE_FRAG, SHADE_VERT, VERT } from './shader.ts';
import type { Plain } from './types.ts';

/** Values that every face shares: lamp, air, noise, shadow map. */
export class Shared {
  readonly uLamp = { value: new Vector4(1290, 420, 700, 2.2) }; readonly uFill = { value: new Vector4(0, -.3, .95, .22) }; readonly uAir = { value: new Vector4(1.8e-6, .03, 1, 1) };
  readonly uView = { value: new Vector2(1, 1) }; readonly uShade = { value: new Vector4() }; readonly uTint = { value: new Vector3(1, 1, 1) }; readonly uWhose = { value: new Vector2(1, 0) }; readonly uMat = { value: cutTable() };
  readonly tNoise: { value: Texture }; readonly tShade: { value: Texture | null } = { value: null };
  /** Draws everything as seen from the lamp, for the shadows. */
  readonly shade: RawShaderMaterial;
  constructor(readonly plates: Plates) {
    this.tNoise = { value: plates.noise };
    this.shade = new RawShaderMaterial({ glslVersion: GLSL3, vertexShader: 'precision highp float;' + SHADE_VERT, fragmentShader: SHADE_FRAG, side: DoubleSide, depthTest: false, depthWrite: false, blending: CustomBlending, blendEquation: MaxEquation, blendSrc: OneFactor, blendDst: OneFactor, uniforms: { uLamp: this.uLamp, uShade: this.uShade, tInk: { value: null }, tCut: { value: null }, uCut: { value: new Vector3() }, uTop: { value: 0 } } });
  }
}

export function geometry(f: FaceMesh): BufferGeometry {
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(f.pos, 3)); g.setAttribute('uv', new BufferAttribute(f.uv, 2)); g.setAttribute('normal', new BufferAttribute(f.nor, 3)); g.setAttribute('tanu', new BufferAttribute(f.tu, 3)); g.setAttribute('tanv', new BufferAttribute(f.tv, 3)); g.setIndex(new BufferAttribute(f.idx, 1)); g.computeBoundingSphere(); return g;
}

/** Layers of three.js, used as a switch: which faces throw a shadow. */
export const SEEN = 0, CASTS = 1;

/** A claim on a plate: counts as a user of it and hears when it has been drawn. */
interface Claim { plate: Plate; end(): void }

export class FaceObj extends Mesh<BufferGeometry, RawShaderMaterial> {
  /** Called whenever a plate has arrived. */
  onDressed: (() => void) | null = null;
  private worn: Claim | null = null; private next: Claim | null = null; private dressed = false; private wanted = true;
  private readonly size: Vector4; private readonly self: Vector4;
  /** Plate px per px of the face. */
  readonly fit: Vector2; readonly cutOut: boolean;
  /** Nothing but glass: painted last and hides nothing. */
  glass = false; private readonly flat: boolean;

  /** w and h: size of the face in its own px. The plate is stretched over it. */
  constructor(readonly shared: Shared, geo: BufferGeometry, private w: number, private h: number, o: { /** Cut out along the silhouette of the plate. */ cutOut?: boolean; /** Lies flat among pictures: painted over what is below. */ flat?: boolean } = {}) {
    const s = shared, size = new Vector4(1, 1, 1, 1), self = new Vector4(o.cutOut ? 1 : 0, 1, 0, 0), fit = new Vector2(1, 1);
    super(geo, new RawShaderMaterial({
      glslVersion: GLSL3, vertexShader: 'precision highp float;' + VERT, fragmentShader: FRAG, side: FrontSide, transparent: true, depthTest: !o.flat, depthWrite: !o.flat, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
      uniforms: { tInk: { value: null }, tKey: { value: null }, tCut: { value: null }, uSize: { value: size }, uSelf: { value: self }, uFit: { value: fit }, uLamp: s.uLamp, uFill: s.uFill, uAir: s.uAir, uView: s.uView, uShade: s.uShade, uTint: s.uTint, uWhose: s.uWhose, uMat: s.uMat, tNoise: s.tNoise, tShade: s.tShade },
    }));
    this.size = size; this.self = self; this.fit = fit; this.cutOut = !!o.cutOut; this.flat = !!o.flat; this.visible = false; this.frustumCulled = false;
    this.onBeforeRender = (_r, _s, _c, _g, m) => { if (m !== s.shade) return; const u = s.shade.uniforms; (u.uCut!.value as Vector3).set(fit.x / size.x, fit.y / size.y, self.x); u.tInk!.value = this.material.uniforms.tInk!.value; u.tCut!.value = this.material.uniforms.tCut!.value; s.shade.uniformsNeedUpdate = true; };
  }
  /** The plate it shows now; null for a plain ink. */
  get plate(): Plate | null { return this.worn?.plate ?? null; }
  /** Light on this face alone (1 = as it is), and how far it has faded away (0 = not at all). */
  light(k: number, gone = 0) { this.self.y = k; this.self.z = gone; }
  /** Size of the face when it is only known with its plate. */
  natural(w: number, h: number) { this.w = w; this.h = h; this.fit.set(this.size.x / w, this.size.y / h); }
  /** Higher lies on top. */
  order(n: number) { this.renderOrder = n + (this.glass ? .5 : 0); }
  casts(on: boolean) { if (on) this.layers.enable(CASTS); else this.layers.disable(CASTS); }
  /** No shadow falls on it. */
  bright(on: boolean) { this.self.w = on ? 1 : 0; }

  /** Cover it. The old plate stays until the new one is drawn, so nothing blinks. */
  wear(skin: Plate | Plain, scale: number, prio = PRIO.seen, mesh = false) {
    if (!('id' in skin)) { this.leave(); this.show(this.shared.plates.plain(skin), false); return; }
    if (this.next?.plate !== skin) {
      const seen = () => { if (skin.tex) { if (this.worn !== claim) { this.worn?.end(); this.worn = claim; } this.show(skin.tex, true); } }, claim: Claim = { plate: skin, end: () => { skin.users--; skin.onReady.delete(seen); } };
      if (this.next !== this.worn) this.next?.end(); this.next = claim; skin.users++; skin.onReady.add(seen); if (skin.tex && (skin.mesh || !mesh)) seen();
    }
    this.shared.plates.want(skin, scale, prio, mesh);
  }
  private show(t: Inked, plate: boolean) {
    const u = this.material.uniforms; u.tInk!.value = t.ink; u.tKey!.value = t.key; u.tCut!.value = t.cut; this.size.set(t.w, t.h, t.tw, t.th); this.fit.set(plate ? t.w / this.w : 1, plate ? t.h / this.h : 1);
    if (t.clear !== this.glass) { this.glass = t.clear; this.renderOrder += t.clear ? .5 : -.5; this.material.depthWrite = !this.flat && !t.clear; }
    this.dressed = true; this.visible = this.wanted; this.onDressed?.();
  }
  /** Cover it with a finished picture: a clipping. */
  print(t: Inked) { this.leave(); this.show(t, true); }
  private leave() { if (this.next !== this.worn) this.next?.end(); this.worn?.end(); this.worn = this.next = null; }
  /** Shown as soon as it has something to show. */
  want(on: boolean) { this.wanted = on; this.visible = on && this.dressed; }
  drop() { this.leave(); this.material.dispose(); this.removeFromParent(); }
}
