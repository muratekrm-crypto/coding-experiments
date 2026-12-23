/** Joins pictures into one sheet with a label under each, to judge movement or to compare versions. */

const WIDEST_SHEET = 2000;

/** `pictures` are { image: PNG buffer, label }, all of the same size; `context` is the browser context to draw in. */
export async function joinPictures(context, pictures, { width, height }) {
  const columns = Math.min(pictures.length, Math.max(1, Math.round(Math.sqrt((pictures.length * 1.6 * height) / width))));
  const shown = Math.min(width, Math.floor(WIDEST_SHEET / columns));
  const figures = pictures.map(
    ({ image, label }) => `<figure><img src="data:image/png;base64,${image.toString('base64')}"><figcaption>${label}</figcaption></figure>`,
  );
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
