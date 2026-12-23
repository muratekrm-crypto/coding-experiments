/** A small photograph of what is on the screen, for the list of saved shops. */

const [WIDE, HIGH] = [320, 180];
const QUALITY = 0.75;

/**
 * `data:image/jpeg;base64,…`, or null if the browser gives none. Call it right after a picture was drawn: later the canvas
 * is empty. Only a small copy is read back from the graphics card, and nobody waits for it.
 */
export async function takeSnapshot(canvas: HTMLCanvasElement): Promise<string | null> {
  const paper = Object.assign(document.createElement('canvas'), { width: WIDE, height: HIGH });
  const pen = paper.getContext('2d');
  if (!pen) return null;
  // The middle of the picture, whatever shape the window has.
  const wide = Math.min(canvas.width, (canvas.height * WIDE) / HIGH);
  const high = (wide * HIGH) / WIDE;
  pen.imageSmoothingQuality = 'high';
  pen.drawImage(canvas, (canvas.width - wide) / 2, (canvas.height - high) / 2, wide, high, 0, 0, WIDE, HIGH);
  const file = await new Promise<Blob | null>((resolve) => paper.toBlob(resolve, 'image/jpeg', QUALITY));
  if (!file) return null;
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.addEventListener('loadend', () => resolve(typeof reader.result === 'string' ? reader.result : null));
    reader.readAsDataURL(file);
  });
}
