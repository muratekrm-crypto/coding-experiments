// The photographs the menus show: taken from the game's own models behind the title (render/photos.ts), kept here as
// ordinary images by the id of what they show. Until a picture is there a menu shows the drawn icon it has, or a blank.

/** Each picture, loaded and kept: a copy of it shows at once wherever it is put. */
const kept = new Map<string, HTMLImageElement>();
/** Where a picture that has not been taken yet will go. */
const waiting = new Map<string, Set<HTMLElement>>();
/** Pictures taken that the browser is still making an image of. */
let making = 0;

export function photosMaking(): number {
  return making;
}

/** Every picture there is: id and address. */
export function allTaken(): [string, string][] {
  return [...kept].map(([id, img]) => [id, img.src]);
}

/** Whether this picture is missing on a menu that is up, where the player can see it. */
export function photoWanted(id: string): boolean {
  const places = waiting.get(id);
  if (!places) return false;
  for (const e of places) if (inView(e)) return true;
  return false;
}

/** On a menu that is up, and not scrolled out of the window. */
function inView(e: HTMLElement): boolean {
  const r = e.getBoundingClientRect();
  return r.height > 0 && r.bottom > 0 && r.top < window.innerHeight;
}

/** Show the picture of `id` in `at` in place of what is there: at once, or as soon as it has been taken. */
export function showPhoto(at: HTMLElement, id: string): void {
  const img = kept.get(id);
  if (!img) {
    let set = waiting.get(id);
    if (!set) waiting.set(id, (set = new Set()));
    // (a menu that has been laid out anew has left its old places behind)
    for (const e of set) if (!e.isConnected) set.delete(e);
    set.add(at);
    return;
  }
  at.replaceChildren(img.cloneNode());
}

function picture(url: string): HTMLImageElement {
  const img = document.createElement('img');
  img.className = 'photo';
  img.alt = '';
  img.draggable = false;
  // (drawn with the page it is on, not a moment after it)
  img.decoding = 'sync';
  img.src = url;
  return img;
}

/** A picture has been taken: pixels of straight colour, `side` x `side`. */
export function keepPhoto(id: string, side: number, rgba: Uint8ClampedArray<ArrayBuffer>): void {
  const canvas = document.createElement('canvas');
  canvas.width = side;
  canvas.height = side;
  const at = canvas.getContext('2d');
  if (!at) return;
  at.putImageData(new ImageData(rgba, side, side), 0, 0);
  making++;
  canvas.toBlob((blob) => {
    if (!blob) {
      making--;
      return;
    }
    const img = picture(URL.createObjectURL(blob));
    const there = (): void => {
      making--;
      const old = kept.get(id);
      if (old) {
        // (taken again, as another plate is on screen: wherever the old one hangs)
        for (const e of document.querySelectorAll<HTMLImageElement>('img.photo')) if (e.src === old.src) e.src = img.src;
        URL.revokeObjectURL(old.src);
      }
      kept.set(id, img);
      const places = waiting.get(id);
      waiting.delete(id);
      for (const e of places ?? []) {
        if (!e.isConnected) continue;
        const copy = img.cloneNode() as HTMLImageElement;
        // (on a menu that is up it comes in softly where the drawn icon was)
        if (inView(e)) copy.classList.add('comes');
        e.replaceChildren(copy);
      }
    };
    img.decode().then(there, there);
  });
}
