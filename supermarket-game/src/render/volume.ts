/** What others may ask about the light in the rooms. It is worked out in light/, and every pixel of the world is lit with it. */

export interface VolumeSocket {
  /** What a white surface sends back at this place, averaged over all directions: red, green, blue. */
  brightnessAt(x: number, y: number, z: number): [number, number, number];
}
