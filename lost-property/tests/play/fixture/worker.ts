/** Stand-in for the worker that draws plates: paints a card with lines of light and dark. */
self.onmessage = (e: MessageEvent<{ id: string; w: number; h: number }>) => {
  const { id, w, h } = e.data, c = new OffscreenCanvas(w, h), g = c.getContext('2d')!;
  g.fillStyle = id.endsWith('back') ? '#8a7a55' : '#c9b98d'; g.fillRect(0, 0, w, h); g.strokeStyle = '#33474a'; g.lineWidth = 2;
  for (let y = 10; y < h; y += 9) { g.beginPath(); g.moveTo(10, y); g.lineTo(w - 10, y + Math.sin(y) * 2); g.stroke(); }
  const b = c.transferToImageBitmap(); (self as unknown as Worker).postMessage({ id, b }, [b]);
};
