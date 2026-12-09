// Interface scale. The layout is designed at 1280 x 800 with a 16 px root; it
// grows with the window (never shrinks below the design size's text) and with
// the text-size setting. Everything in the interface is sized in rem.

export function rootFontPx(width: number, height: number, textScale: number): number {
  const fit = Math.max(1, Math.min(width / 1280, height / 800));
  return 16 * fit * (textScale / 100);
}

export function applyScale(textScale: number): void {
  const px = rootFontPx(window.innerWidth, window.innerHeight, textScale);
  document.documentElement.style.fontSize = `${px.toFixed(2)}px`;
}
