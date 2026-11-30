/**
 * A reduced copy of a photo, small enough to keep with a report in the
 * browser's storage. Returns null when the file cannot be read as an image
 * (the report is then kept without it, and the form says so).
 */
export async function downscalePhoto(file: File, maxSide = 960, quality = 0.7): Promise<string | null> {
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const url = canvas.toDataURL('image/jpeg', quality);
    return url.startsWith('data:image/jpeg') ? url : null;
  } catch {
    return null;
  }
}
