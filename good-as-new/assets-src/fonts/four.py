"""The figure 4 of the felt pen, drawn anew.

Mansalva's own 4 is shut at the top, and small it reads as a 9. In this game numbers are clues: minutes, degrees,
prices. This one is open, and its bar crosses the stem.

    python -m pip install fonttools brotli      # not in .venv: nothing else needs them
    python assets-src/fonts/four.py             # writes public/assets/fonts/mansalva.woff2 in place

Running it twice draws the same 4 again. The licence (OFL, no reserved name) allows it: docs/credits.md says so.
"""
import math
from pathlib import Path

from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont

FONT = Path(__file__).parents[2] / 'public/assets/fonts/mansalva.woff2'
WIDTH = 84
# In the units of the font, a thousand to the line. The stem begins lower than the first stroke.
DOWN = [(212, 612), (158, 430), (98, 238)]
ACROSS = [(98, 238), (300, 222), (520, 240)]
STEM = [(404, 430), (392, 190), (366, -92)]


def curve(points, steps=14):
    """Through all points, smoothly."""
    p = [points[0], *points, points[-1]]
    out = []
    for a, b, c, d in zip(p, p[1:], p[2:], p[3:]):
        for t in (k / steps for k in range(steps)):
            out.append(tuple(.5 * (2 * b[i] + (c[i] - a[i]) * t + (2 * a[i] - 5 * b[i] + 4 * c[i] - d[i]) * t * t
                                   + (3 * b[i] - a[i] - 3 * c[i] + d[i]) * t ** 3) for i in (0, 1)))
    return [*out, points[-1]]


def ink(pen, path):
    """A line with round ends that is never quite the same width."""
    left, right = [], []
    for i, (x, y) in enumerate(path):
        (ax, ay), (bx, by) = path[max(0, i - 1)], path[min(len(path) - 1, i + 1)]
        long = math.hypot(bx - ax, by - ay)
        half = WIDTH / 2 * (1 + .05 * math.sin(i * .55 + x * .01) + .025 * math.sin(i * 1.3))
        dx, dy = -(by - ay) / long * half, (bx - ax) / long * half
        left.append((x + dx, y + dy))
        right.append((x - dx, y - dy))

    def end(at, start, steps=6):
        angle, r = math.atan2(start[1] - at[1], start[0] - at[0]), math.dist(start, at)
        return [(at[0] + r * math.cos(angle - math.pi * k / steps), at[1] + r * math.sin(angle - math.pi * k / steps)) for k in range(1, steps)]

    outline = [(round(x), round(y)) for x, y in [*left, *end(path[-1], left[-1]), *right[::-1], *end(path[0], right[0])]]
    pen.moveTo(outline[0])
    for point in outline[1:]:
        pen.lineTo(point)
    pen.closePath()


def main():
    font = TTFont(FONT)
    name = font.getBestCmap()[ord('4')]
    pen = TTGlyphPen(None)
    for path in (curve(DOWN) + curve(ACROSS)[1:], curve(STEM)):
        ink(pen, path)
    glyph = font['glyf'][name] = pen.glyph()
    glyph.recalcBounds(font['glyf'])
    font['hmtx'][name] = (font['hmtx'][name][0], glyph.xMin)
    font.flavor = 'woff2'
    font.save(FONT)


if __name__ == '__main__':
    main()
