import { describe, expect, it } from 'vitest';
import { DARK_TEXT, LIGHT_TEXT, contrastRatio, readableTextColor } from '@/lib/utils/color';

describe('contrast helpers', () => {
  it('computes WCAG contrast ratios', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 5);
    expect(contrastRatio('#fff', '#ffffff')).toBeCloseTo(1, 5);
    expect(contrastRatio('red', '#fff')).toBeNull();
  });

  it('picks dark text on light colors and white on dark colors', () => {
    expect(readableTextColor('#fde047')).toBe(DARK_TEXT); // yellow
    expect(readableTextColor('#f2777b')).toBe(DARK_TEXT); // light red
    expect(readableTextColor('#1d4ed8')).toBe(LIGHT_TEXT); // blue
    expect(readableTextColor(null)).toBe(LIGHT_TEXT);
    expect(readableTextColor('var(--accent)')).toBe(LIGHT_TEXT);
  });

  it('the chosen text color always reaches at least 4.5:1 for any hex background', () => {
    for (let i = 0; i < 4096; i++) {
      const hex = `#${i.toString(16).padStart(3, '0')}`;
      const ratio = contrastRatio(hex, readableTextColor(hex))!;
      expect(ratio, hex).toBeGreaterThanOrEqual(4.5);
    }
  });
});
