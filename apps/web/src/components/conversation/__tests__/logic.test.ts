import { describe, expect, it } from 'vitest';
import {
  ATTACHMENT_MAX_BYTES,
  downloadUrl,
  fileExtension,
  isPreviewableImage,
  precheckFile,
  uploadErrorCode,
} from '@/lib/api/attachments';
import { displayEmoji, EMOJIS, findEmoji } from '../emoji-data';
import { pushRecent, RECENT_EMOJI_MAX, searchEmojis } from '../emoji-search';
import { fileKind, formatBytes } from '../format';
import { gridMove } from '../grid-nav';

describe('emoji search', () => {
  it('finds by exact name, name words, keywords and prefixes, best matches first', () => {
    expect(searchEmojis('thumbsup')[0]!.emoji).toBe('👍');
    expect(searchEmojis('+1')[0]!.emoji).toBe('👍');
    expect(searchEmojis('tada')[0]!.emoji).toBe('🎉');
    expect(searchEmojis('party').map((e) => e.emoji)).toEqual(expect.arrayContaining(['🎉', '🥳']));
    expect(searchEmojis('hear')[0]!.name).toMatch(/heart/);
    expect(searchEmojis(':fire:')[0]!.emoji).toBe('🔥');
  });

  it('requires every word to match and returns nothing for gibberish', () => {
    expect(searchEmojis('red circle').map((e) => e.emoji)).toEqual(['🔴']);
    expect(searchEmojis('zzqqxx')).toEqual([]);
  });

  it('returns the full curated set for an empty query', () => {
    expect(searchEmojis('  ')).toHaveLength(EMOJIS.length);
  });

  it('has unique emoji characters and names', () => {
    expect(new Set(EMOJIS.map((e) => e.emoji)).size).toBe(EMOJIS.length);
    expect(new Set(EMOJIS.map((e) => e.name)).size).toBe(EMOJIS.length);
  });

  it('keeps a bounded most-recent-first list without duplicates', () => {
    let list: string[] = [];
    for (const e of ['a', 'b', 'a', 'c']) list = pushRecent(list, e);
    expect(list).toEqual(['c', 'a', 'b']);
    for (let i = 0; i < 40; i++) list = pushRecent(list, `e${i}`);
    expect(list).toHaveLength(RECENT_EMOJI_MAX);
    expect(list[0]).toBe('e39');
  });

  it('maps shortcodes stored by the server to characters', () => {
    expect(displayEmoji('+1')).toBe('👍');
    expect(displayEmoji('tada')).toBe('🎉');
    expect(displayEmoji('🦄')).toBe('🦄');
    expect(displayEmoji('unknown_code')).toBe('unknown_code');
    expect(findEmoji(':heart:')?.emoji).toBe('❤️');
  });
});

describe('gridMove (sectioned emoji grid)', () => {
  // Two sections: 10 items (rows of 4: 4,4,2) then 5 items (4,1).
  const sizes = [10, 5];
  it('moves horizontally by one and clamps at the ends', () => {
    expect(gridMove(sizes, 4, 0, 'ArrowLeft')).toBe(0);
    expect(gridMove(sizes, 4, 0, 'ArrowRight')).toBe(1);
    expect(gridMove(sizes, 4, 14, 'ArrowRight')).toBe(14);
    expect(gridMove(sizes, 4, 9, 'ArrowRight')).toBe(10);
  });

  it('moves vertically to the same column, clamping to shorter rows and crossing sections', () => {
    expect(gridMove(sizes, 4, 1, 'ArrowDown')).toBe(5);
    expect(gridMove(sizes, 4, 7, 'ArrowDown')).toBe(9); // row "8,9" is shorter → last item
    expect(gridMove(sizes, 4, 9, 'ArrowDown')).toBe(11); // into section 2, same column
    expect(gridMove(sizes, 4, 13, 'ArrowDown')).toBe(14);
    expect(gridMove(sizes, 4, 14, 'ArrowDown')).toBe(14);
    expect(gridMove(sizes, 4, 10, 'ArrowUp')).toBe(8);
    expect(gridMove(sizes, 4, 2, 'ArrowUp')).toBe(2);
  });

  it('jumps with Home/End and handles empty grids', () => {
    expect(gridMove(sizes, 4, 7, 'Home')).toBe(0);
    expect(gridMove(sizes, 4, 7, 'End')).toBe(14);
    expect(gridMove([], 4, 0, 'ArrowDown')).toBe(-1);
  });

  it('never leaves the grid (property)', () => {
    const keys = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'] as const;
    for (const s of [[1], [3, 0, 7], [8, 8, 1], [13]]) {
      const total = s.reduce((a, b) => a + b, 0);
      for (let i = 0; i < total; i++)
        for (const k of keys) {
          const next = gridMove(s, 4, i, k);
          expect(next).toBeGreaterThanOrEqual(0);
          expect(next).toBeLessThan(total);
        }
    }
  });
});

describe('attachment prechecks (mirror the server limits)', () => {
  it('rejects empty, oversized and non allow-listed files', () => {
    expect(precheckFile({ name: 'a.png', size: 0 })).toBe('empty');
    expect(precheckFile({ name: 'a.png', size: ATTACHMENT_MAX_BYTES + 1 })).toBe('too_large');
    expect(precheckFile({ name: 'a.png', size: ATTACHMENT_MAX_BYTES })).toBeNull();
    expect(precheckFile({ name: 'evil.svg', size: 10 })).toBe('unsupported_type');
    expect(precheckFile({ name: 'page.html', size: 10 })).toBe('unsupported_type');
    expect(precheckFile({ name: 'noext', size: 10 })).toBe('unsupported_type');
    expect(precheckFile({ name: 'Report.PDF', size: 10 })).toBeNull();
  });

  it('maps 413/415 responses to readable codes', () => {
    expect(uploadErrorCode(413)).toBe('too_large');
    expect(uploadErrorCode(415)).toBe('unsupported_type');
    expect(uploadErrorCode(0)).toBe('network');
    expect(uploadErrorCode(500)).toBe('server');
  });

  it('previews only raster images and builds download URLs', () => {
    expect(isPreviewableImage('image/png')).toBe(true);
    expect(isPreviewableImage('image/svg+xml')).toBe(false);
    expect(isPreviewableImage('text/html')).toBe(false);
    expect(isPreviewableImage('application/pdf')).toBe(false);
    expect(downloadUrl('o', 'a', true)).toBe(
      '/api/v1/orgs/o/attachments/a/download?disposition=inline',
    );
    expect(fileExtension('archive.tar.gz')).toBe('gz');
    expect(fileExtension('.env')).toBe('');
  });

  it('formats sizes and classifies files', () => {
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(1536)).toBe('1.5 KB');
    expect(formatBytes(25 * 1024 * 1024)).toBe('25 MB');
    expect(fileKind('application/zip', 'x.zip')).toBe('archive');
    expect(fileKind('text/csv', 'x.csv')).toBe('spreadsheet');
    expect(fileKind('video/mp4')).toBe('video');
  });
});
