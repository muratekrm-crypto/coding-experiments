/** Human-readable byte size ("512 B", "1.4 KB", "25 MB"), locale-aware number formatting. */
export function formatBytes(bytes: number, locale = 'en'): string {
  const units = ['B', 'KB', 'MB', 'GB'];
  let value = Math.max(0, bytes);
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  const digits = unit === 0 || value >= 10 ? 0 : 1;
  return `${new Intl.NumberFormat(locale, { maximumFractionDigits: digits }).format(value)} ${units[unit]}`;
}

export type FileKind =
  'image' | 'video' | 'pdf' | 'archive' | 'spreadsheet' | 'document' | 'text' | 'file';

export function fileKind(contentType: string, filename = ''): FileKind {
  const ext = filename.split('.').pop()?.toLowerCase() ?? '';
  if (contentType.startsWith('image/')) return 'image';
  if (contentType.startsWith('video/')) return 'video';
  if (contentType === 'application/pdf') return 'pdf';
  if (contentType === 'application/zip' || ext === 'zip') return 'archive';
  if (
    contentType.includes('spreadsheet') ||
    contentType === 'text/csv' ||
    ext === 'xlsx' ||
    ext === 'csv'
  )
    return 'spreadsheet';
  if (contentType.includes('wordprocessing') || contentType.includes('presentation'))
    return 'document';
  if (contentType.startsWith('text/') || contentType === 'application/json') return 'text';
  return 'file';
}
