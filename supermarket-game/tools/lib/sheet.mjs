/** Joins pictures into one sheet with a label under each, to judge movement or to compare versions. */

const WIDEST_SHEET = 2000;

/**
 * `pictures` are { image: PNG buffer, label }, all of the same size, or null for a gap; `context` is the browser context
 * to draw in. `columns`: as many as make a sheet of an ordinary shape, unless given.
 */
export async function joinPictures(context, pictures, { width, height }, { columns = Math.min(pictures.length, Math.max(1, Math.round(Math.sqrt((pictures.length * 1.6 * height) / width)))), widest = WIDEST_SHEET } = {}) {
  const shown = Math.min(width, Math.floor(widest / columns));
  const figures = pictures.map((picture) => (picture ? `<figure><img src="data:image/png;base64,${picture.image.toString('base64')}"><figcaption>${picture.label}</figcaption></figure>` : '<i></i>'));
  const page = await context.newPage();
  try {
    await page.setViewportSize({ width: columns * (shown + 8) + 8, height: 400 });
    await page.setContent(`
      <style>
        body { display: grid; grid-template-columns: repeat(${columns}, ${shown}px); gap: 8px; margin: 8px; background: #25211d }
        figure { margin: 0 }
        img { display: block; width: 100% }
        figcaption { font: 13px/20px Arial, sans-serif; color: #fbf6ea }
      </style>${figures.join('')}`);
    return await page.screenshot({ fullPage: true });
  } finally {
    await page.close();
  }
}
