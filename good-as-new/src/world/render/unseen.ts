/**
 * Whether the next frame is one nobody looks at. A script steps through minutes of game for a handful
 * of pictures, and shadows, reflections and the lens cost as much in the frames between them.
 * Only `draw` of the test handle (`src/test/api.ts`) changes it.
 */
export const unseen = { on: false };
