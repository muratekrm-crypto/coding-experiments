/** Lends the eyes of the player to the camera, the ears to the sound, and tells the interface where things are in the picture. */
import { Vector3 } from 'three';
import type { Ctx } from '../../app';
import type { Mouse } from '../input/listen';
import type { View } from '../input/look';
import type { Spot3 } from '../interact/things';
import { partly } from '../player';

const point = new Vector3();

/** After every change of the world. `eye` and `view` are read anew for each picture. */
export function lendEyes(ctx: Ctx, eye: Readonly<Spot3>, view: Readonly<View>, mouse: Mouse): void {
  const { view: picture, audio, ui } = partly(ctx);
  picture?.camera.use((camera) => {
    camera.position.set(eye.x, eye.y, eye.z);
    // The camera of three.js looks along −z.
    camera.rotation.set(view.pitch, view.heading + Math.PI, 0, 'YXZ');
    camera.fov = ctx.settings.get('fieldOfView');
  });
  const ear = { x: 0, y: 0, z: 0, heading: 0 };
  audio?.listenFrom(() => {
    // In a scene one hears what one sees.
    if (!picture?.camera.scene) return Object.assign(ear, eye, { heading: view.heading });
    const { position, rotation } = picture.eye;
    return Object.assign(ear, { x: position.x, y: position.y, z: position.z, heading: rotation.y - Math.PI });
  });
  if (!ui || !picture) return;
  const { eye: camera } = picture;
  ui.pins.project = (place, out) => {
    point.set(place.x, place.y, place.z).applyMatrix4(camera.matrixWorldInverse);
    out.depth = -point.z;
    point.applyMatrix4(camera.projectionMatrix);
    out.x = (point.x * 0.5 + 0.5) * mouse.width;
    out.y = (0.5 - point.y * 0.5) * mouse.height;
  };
}
