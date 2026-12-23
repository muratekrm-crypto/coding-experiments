/**
 * The soft dark where fingers lie on a carton. The volume of light knows nothing as small as a finger; without this the
 * hands float before the card. Thin sheets lie on the sides that hands touch and take light away close to the bones: one
 * draw call, and only while a carton is held.
 */
import {
  BufferAttribute, BufferGeometry, CustomBlending, DoubleSide, DynamicDrawUsage, GLSL3, Matrix4, Mesh, OneFactor, RawShaderMaterial, SrcColorFactor,
  Vector3, ZeroFactor, type PerspectiveCamera, type Scene,
} from 'three';
import { facesOf, type Size } from './hold';
import { FINGERS, SIDES, type Side } from './pack';
import type { Rig } from './rig';

export interface Shade {
  /** The carton in both hands, or null. */
  on(carton: { place: Matrix4; size: Size; isOpen: boolean; isTray: boolean } | null): void;
  /** Where the bones of this hand are in the picture; the rig still has the pose. `share`: how much of it lies on the carton. */
  touch(side: Side, eye: PerspectiveCamera, wrist: Vector3, share: number): void;
  dispose(): void;
}

/** Three bones for each finger, and one from the wrist to the root of every finger but the thumb. */
const BONES = 19;
/** Metres from the middle of a bone to the skin. */
const THICK = { finger: 0.0075, thumb: 0.0095, palm: 0.0125 };
/** Metres from the skin after which nothing is seen of it, and how dark it is right at the skin. */
const REACH = 0.032;
const DARK = 0.6;
/** Card is never quite flat. So the sheets are drawn nearer to the eye by so many metres, which looks the same, and before the hands. */
const NEARER = 0.035;
/** Hands are the last of the solid things, right after their shade. */
const UNDER_HANDS = 40;
export const HANDS = 41;
/** Sheets on each side of a carton. */
const SHEETS = 2;

const vertexShader = /* glsl */ `
precision highp float;
uniform mat4 projectionMatrix;
uniform mat4 viewMatrix;
uniform mat4 uCarton;
in vec3 position;
in float side;
out vec3 vAt;
flat out int vSide;
void main() {
  // The left side of a carton is the right one in a mirror.
  vAt = position;
  vSide = int(side);
  vec3 seen = (viewMatrix * (uCarton * vec4(side > 0.5 ? -position.x : position.x, position.yz, 1.0))).xyz;
  gl_Position = projectionMatrix * vec4(seen * (1.0 - ${NEARER.toFixed(3)} / length(seen)), 1.0);
}
`;

const fragmentShader = /* glsl */ `
precision highp float;
uniform vec4 uBones[${BONES * 2 * SIDES.length}];
uniform vec2 uShare;
in vec3 vAt;
flat in int vSide;
layout(location = 0) out vec4 oLight;
layout(location = 1) out vec4 oShape;
void main() {
  float near = 0.0;
  for (int i = 0; i < ${BONES}; i++) {
    vec4 from = uBones[(vSide * ${BONES} + i) * 2];
    vec3 way = uBones[(vSide * ${BONES} + i) * 2 + 1].xyz;
    vec3 beside = vAt - from.xyz;
    float away = length(beside - way * clamp(dot(beside, way) / dot(way, way), 0.0, 1.0)) - from.w;
    near = max(near, 1.0 - max(away, 0.0) / ${REACH.toFixed(3)});
  }
  float dark = ${DARK.toFixed(2)} * near * near * (vSide == 0 ? uShare.x : uShare.y);
  oLight = vec4(1.0 - dark * vec3(0.86, 1.0, 1.0), 1.0);
  oShape = vec4(1.0);
}
`;

export function createShade(rig: Rig, world: Scene): Shade {
  const geometry = new BufferGeometry();
  const points = new BufferAttribute(new Float32Array(SHEETS * SIDES.length * 4 * 3), 3).setUsage(DynamicDrawUsage);
  geometry.setAttribute('position', points);
  geometry.setAttribute('side', new BufferAttribute(new Float32Array(points.count).map((_, i) => (i < points.count / 2 ? 0 : 1)), 1));
  geometry.setIndex(Array.from({ length: SHEETS * SIDES.length }, (_, i) => [0, 1, 2, 0, 2, 3].map((k) => i * 4 + k)).flat());
  const bones = new Float32Array(BONES * 2 * SIDES.length * 4);
  const share = new Float32Array(2);
  const material = new RawShaderMaterial({
    name: 'shade of the hands', glslVersion: GLSL3, vertexShader, fragmentShader,
    uniforms: { uCarton: { value: new Matrix4() }, uBones: { value: bones }, uShare: { value: share } },
    // Among the solid things, or it would come after the hands.
    transparent: false, depthWrite: false, side: DoubleSide,
    blending: CustomBlending, blendSrc: ZeroFactor, blendDst: SrcColorFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor,
  });
  const mesh = new Mesh(geometry, material);
  mesh.name = 'shade of the hands';
  mesh.frustumCulled = false;
  mesh.matrixAutoUpdate = false;
  mesh.visible = false;
  mesh.renderOrder = UNDER_HANDS;
  world.add(mesh);

  let known = '';
  const toCarton = new Matrix4();
  const [zero, corner, a, b] = [new Vector3(), new Vector3(), new Vector3(), new Vector3()];

  function lay(size: Size, isOpen: boolean): void {
    const key = `${size.w} ${size.h} ${size.d} ${isOpen}`;
    if (key === known) return;
    known = key;
    points.array.fill(0);
    facesOf(size, isOpen).forEach(({ edge, way, long }, sheet) => {
      [[0, -1], [0, 1], [1, 1], [1, -1]].forEach(([down, along], k) => {
        corner.copy(edge).addScaledVector(way, long * (down as number));
        for (let side = 0; side < SIDES.length; side++) points.setXYZ((side * SHEETS + sheet) * 4 + k, corner.x, corner.y, ((along as number) * size.d) / 2);
      });
    });
    points.needsUpdate = true;
  }

  return {
    on(carton) {
      mesh.visible = carton !== null && !carton.isTray;
      if (!carton || !mesh.visible) return;
      lay(carton.size, carton.isOpen);
      (material.uniforms.uCarton as { value: Matrix4 }).value.copy(carton.place);
      toCarton.copy(carton.place).invert();
    },
    touch(side, eye, wrist, much) {
      const [first, out] = side === 'right' ? [0, 1] : [BONES, -1];
      share[side === 'right' ? 0 : 1] = much;
      if (!mesh.visible || much <= 0) return;
      let at = first * 8;
      const place = (point: Vector3) => {
        point.x *= out;
        point.applyMatrix4(eye.matrixWorld).applyMatrix4(toCarton);
        point.x *= out;
        return point;
      };
      const bone = (thick: number) => {
        bones.set([a.x, a.y, a.z, thick, b.x - a.x, b.y - a.y, b.z - a.z, 0], at);
        at += 8;
      };
      for (const finger of FINGERS) {
        const thick = finger === 'thumb' ? THICK.thumb : THICK.finger;
        place(rig.placeOf(finger, 0, zero, b));
        if (finger !== 'thumb') {
          place(a.copy(wrist));
          bone(THICK.palm);
        }
        for (const next of [1, 2, 3] as const) {
          a.copy(b);
          // The tip is as far inside the skin as the joints are.
          if (next < 3) place(rig.placeOf(finger, next as 1 | 2, zero, b));
          else place(rig.placeOf(finger, 2, rig.tips[finger], b));
          bone(thick);
        }
      }
    },
    dispose() {
      world.remove(mesh);
      geometry.dispose();
      material.dispose();
    },
  };
}
