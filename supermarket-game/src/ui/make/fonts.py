"""
Makes the typefaces of the interface: cuts the Fontsource files down to the characters we need and adds what
they lack. Above all our own florin sign, drawn once as a skeleton and inked with the weight of each typeface.

    $SC_PYTHON src/ui/make/fonts.py            writes public/fonts/*.woff2

Needs fontTools and brotli (pip install fonttools brotli). The result is committed; building the game does not
need this script. Same packages in, same bytes out.
"""
import math
import shutil
from pathlib import Path

from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.subset import Options, Subsetter
from fontTools.ttLib import TTFont
from fontTools.ttLib.tables.TupleVariation import TupleVariation
from fontTools.varLib.instancer import instantiateVariableFont

ROOT = Path(__file__).resolve().parents[3]
PACKAGES = ROOT / "node_modules"
OUT = ROOT / "public" / "fonts"

FLORIN, MINUS, DOT, PERCENT = 0x192, 0x2212, 0xB7, 0x25
FIGURE_SPACE, THIN_SPACE, NARROW_SPACE = 0x2007, 0x2009, 0x202F

# Latin with western accents, arithmetic, quotation marks. Arrows and signs are icons, not letters.
CHARACTERS = [
    *range(0x20, 0x7F),
    *range(0xA0, 0x100),
    0x152, 0x153,
    0x2013, 0x2014, 0x2018, 0x2019, 0x201A, 0x201C, 0x201D, 0x201E, 0x2022, 0x2026, 0x2039, 0x203A,
    FLORIN, MINUS, FIGURE_SPACE, THIN_SPACE, NARROW_SPACE,
]

# ------------------------------------------------------------------ the florin sign


def curve(points, count):
    """Catmull-Rom through the points, evenly spread: (x, y) pairs."""
    ends = [tuple(2 * a - b for a, b in zip(points[0], points[1])), *points, tuple(2 * a - b for a, b in zip(points[-1], points[-2]))]
    line = []
    for p0, p1, p2, p3 in zip(ends, ends[1:], ends[2:], ends[3:]):
        for step in range(40):
            t = step / 40
            line.append(tuple(
                0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3)
                for a, b, c, d in zip(p0, p1, p2, p3)))
    line.append(points[-1])
    lengths = [0.0]
    for a, b in zip(line, line[1:]):
        lengths.append(lengths[-1] + math.dist(a, b))
    even, at = [], 0
    for i in range(count):
        goal = lengths[-1] * i / (count - 1)
        while at < len(line) - 2 and lengths[at + 1] < goal:
            at += 1
        share = (goal - lengths[at]) / ((lengths[at + 1] - lengths[at]) or 1)
        even.append(tuple(a + (b - a) * share for a, b in zip(line[at], line[at + 1])))
    return even


def ink(pen, line, width, round_ends):
    """Draws a stroke along the line. `width` gives the whole width for 0 (start) to 1 (end)."""
    last = len(line) - 1
    left, right = [], []
    for i, (x, y) in enumerate(line):
        (ax, ay), (bx, by) = line[max(0, i - 1)], line[min(last, i + 1)]
        length = math.hypot(bx - ax, by - ay)
        half = width(i / last) / 2
        nx, ny = -(by - ay) / length * half, (bx - ax) / length * half
        left.append((x + nx, y + ny))
        right.append((x - nx, y - ny))

    def cap(centre, start, around):
        """Points of half a circle from `start` around the end of the stroke."""
        dx, dy = start[0] - centre[0], start[1] - centre[1]
        return [(centre[0] + dx * math.cos(a) - dy * math.sin(a), centre[1] + dx * math.sin(a) + dy * math.cos(a))
                for a in (around * math.pi * k / 6 for k in range(1, 6))]

    pen.moveTo(left[0])
    if round_ends:
        # One smooth closed line: every point is a control point, the pen finds the ones between them.
        pen.qCurveTo(*left[1:], *cap(line[-1], left[-1], -1), *reversed(right), *cap(line[0], right[0], -1), left[0])
    else:
        pen.qCurveTo(*left[1:], left[-1])
        pen.lineTo(right[-1])
        pen.qCurveTo(*reversed(right[:-1]), right[0])
        pen.lineTo(left[0])
    pen.closePath()


# The sign itself, for a figure height of 1: an f that leans, with a hook, one bar and a long tail that curls up.
STEM = [(0.735, 0.865), (0.665, 1.0), (0.545, 1.0), (0.455, 0.83), (0.385, 0.52), (0.315, 0.16), (0.225, -0.15), (0.095, -0.265), (-0.035, -0.225), (-0.075, -0.115)]
BAR = [(0.125, 0.575), (0.405, 0.575), (0.685, 0.575)]


def florin(glyph_set, *, height, width, stem, thin, ends, bar, round_ends, squeeze=1.0, wobble=0.0):
    """
    `height` of the figures and `width` of the whole sign, `stem` where the stroke is fattest, `thin` in the curves,
    `ends` at both tips, `bar` its thickness: all in units of the font.
    """

    def place(points):
        return [(x * squeeze * height, y * height) for x, y in points]

    def weight(t):
        middle = math.exp(-(((t - 0.47) / 0.2) ** 2))
        tip = math.exp(-((min(t, 1 - t) / 0.075) ** 2))
        shake = 1 + wobble * math.sin(17 * t + 1)
        return (thin + (stem - thin) * middle + (ends - thin) * tip) * shake

    pen = TTGlyphPen(glyph_set)
    stroke = curve(place(STEM), 34)
    across = curve(place([(x, y + wobble * 0.35 * (x - 0.4)) for x, y in BAR]), 5)
    # Set the sign into the middle of its width.
    lowest = min(x for x, _ in stroke) - ends / 2
    highest = max(max(x for x, _ in stroke) + ends / 2, across[-1][0])
    shift = (width - (highest - lowest)) / 2 - lowest
    ink(pen, [(x + shift, y) for x, y in stroke], weight, round_ends)
    ink(pen, [(x + shift, y) for x, y in across], lambda t: bar, round_ends)
    return pen.glyph()


# ------------------------------------------------------------------ working on a font


def add_glyph(font, code, name, glyph, width):
    glyph.recalcBounds(font["glyf"])
    if name not in font.getGlyphOrder():
        font.setGlyphOrder([*font.getGlyphOrder(), name])
    font["glyf"][name] = glyph
    font["hmtx"][name] = (round(width), getattr(glyph, "xMin", 0))
    for table in font["cmap"].tables:
        if table.isUnicode():
            table.cmap[code] = name


def bounds_of(font, char):
    glyphs = font.getGlyphSet()
    pen = BoundsPen(glyphs)
    glyphs[font.getBestCmap()[ord(char)]].draw(pen)
    return pen.bounds


def redrawn(font, parts):
    """A new glyph from old ones: (character, scale x, scale y, move x, move y) each."""
    glyphs = font.getGlyphSet()
    pen = TTGlyphPen(glyphs)
    for char, sx, sy, dx, dy in parts:
        glyphs[font.getBestCmap()[ord(char)]].draw(TransformPen(pen, (sx, 0, 0, sy, dx, dy)))
    return pen.glyph()


def add_missing(font, figure_width):
    """What the typefaces lack. Spaces too: figures must stand below each other."""
    known = font.getBestCmap()
    unit = font["head"].unitsPerEm
    spaces = {FIGURE_SPACE: figure_width, THIN_SPACE: unit * 0.16, NARROW_SPACE: unit * 0.16}
    for code, width in spaces.items():
        if code not in known:
            add_glyph(font, code, f"uni{code:04X}", TTGlyphPen(None).glyph(), width)
    height = bounds_of(font, "0")[3]
    if MINUS not in known:
        # Level, although the hyphen of the only typeface without one is not.
        pen = TTGlyphPen(None)
        line = [(figure_width * x, height * 0.45) for x in (0.18, 0.34, 0.5, 0.66, 0.82)]
        ink(pen, line, lambda t: height * 0.155, True)
        add_glyph(font, MINUS, "minus", pen.glyph(), figure_width)
    if DOT not in known:
        x0, y0, x1, y1 = bounds_of(font, ".")
        width = font["hmtx"][known[ord(".")]][0]
        add_glyph(font, DOT, "periodcentered", redrawn(font, [(".", 0.8, 0.8, width * 0.1, height * 0.42 - (y0 + y1) / 2 * 0.8)]), width)
    if PERCENT not in known:
        small = 0.56
        wide = font["hmtx"][known[ord("0")]][0] * small
        slash = bounds_of(font, "/")
        lean = height / (slash[3] - slash[1])
        across = (slash[2] - slash[0]) * lean * 0.8
        parts = [
            ("0", small, small, 0, height * (1 - small)),
            ("/", lean * 0.8, lean, wide * 0.75 - slash[0] * lean * 0.8, -slash[1] * lean),
            ("0", small, small, wide * 0.55 + across, 0),
        ]
        add_glyph(font, PERCENT, "percent", redrawn(font, parts), wide * 1.6 + across)


def tabular_lookups(font):
    gsub = font["GSUB"].table
    numbers = {i for record in gsub.FeatureList.FeatureRecord if record.FeatureTag == "tnum" for i in record.Feature.LookupListIndex}
    return [gsub.LookupList.Lookup[i] for i in sorted(numbers)]


def finish(font, name, features=()):
    options = Options()
    options.layout_features = ["kern", "mark", "mkmk", "ccmp", "locl", *features]
    options.name_IDs = [0, 1, 2, 13, 14]
    options.notdef_outline = True
    options.hinting = False
    options.recalc_timestamp = False
    subsetter = Subsetter(options)
    subsetter.populate(unicodes=CHARACTERS)
    subsetter.subset(font)
    missing = [f"U+{code:04X}" for code in CHARACTERS if code not in font.getBestCmap() and code != 0xAD]
    if missing:
        raise SystemExit(f"{name} lacks {' '.join(missing)}")
    font.recalcTimestamp = False
    font.flavor = "woff2"
    file = OUT / f"{name}.woff2"
    font.save(file)
    print(f"{file.relative_to(ROOT)}  {file.stat().st_size / 1024:.1f} KB  {len(font.getBestCmap())} characters")


def source(package, file):
    return TTFont(PACKAGES / package / "files" / f"{file}.woff2")


# ------------------------------------------------------------------ the four typefaces


def caprasimo():
    font = source("@fontsource/caprasimo", "caprasimo-latin-400-normal")
    add_missing(font, 1229)
    glyph = florin(font.getGlyphSet(), height=1330, width=1190, stem=370, thin=172, ends=290, bar=168, round_ends=True, squeeze=0.98)
    add_glyph(font, FLORIN, "florin", glyph, 1190)
    finish(font, "caprasimo")


def schibsted():
    font = source("@fontsource-variable/schibsted-grotesk", "schibsted-grotesk-latin-wght-normal")
    font = instantiateVariableFont(font, {"wght": (400, 400, 800)})
    add_missing(font, 1252)
    for lookup in tabular_lookups(font):
        for table in lookup.SubTable:
            # Figures of one width, but points and commas as close as in a sentence.
            table.mapping = {old: new for old, new in table.mapping.items() if not old.startswith(("period", "comma", "colon", "semicolon", "space"))}

    def at(share):
        """`share` 0 is the lightest weight, 1 the heaviest."""
        mix = lambda light, heavy: light + (heavy - light) * share
        return florin(font.getGlyphSet(), height=1440, width=1200, stem=mix(172, 330), thin=mix(150, 262), ends=mix(150, 262),
                      bar=mix(144, 246), round_ends=False, squeeze=0.93)

    light, heavy = at(0), at(1)
    add_glyph(font, FLORIN, "florin", light, 1200)
    moves = [(bx - ax, by - ay) for (ax, ay), (bx, by) in zip(light.coordinates, heavy.coordinates, strict=True)]
    font["gvar"].variations["florin"] = [TupleVariation({"wght": (0.0, 1.0, 1.0)}, [*moves, (0, 0), (0, 0), (0, 0), (0, 0)])]
    for name in font.getGlyphOrder():
        if name not in font["gvar"].variations:
            font["gvar"].variations[name] = []
    if "HVAR" in font:
        del font["HVAR"]  # The widths follow from gvar as well, and the new letters are not in this table.
    finish(font, "schibsted-grotesk", ["tnum", "lnum"])


def courier(weight, stem):
    font = source("@fontsource/courier-prime", f"courier-prime-latin-{weight}-normal")
    add_missing(font, 1228)
    glyph = florin(font.getGlyphSet(), height=1212, width=1228, stem=stem, thin=stem * 0.94, ends=stem * 1.2, bar=stem * 0.96, round_ends=True)
    add_glyph(font, FLORIN, "florin", glyph, 1228)
    finish(font, f"courier-prime-{weight}")


def grace():
    font = source("@fontsource/covered-by-your-grace", "covered-by-your-grace-latin-400-normal")
    add_missing(font, 400)
    glyph = florin(font.getGlyphSet(), height=610, width=430, stem=88, thin=66, ends=60, bar=62, round_ends=True, squeeze=0.8, wobble=0.12)
    add_glyph(font, FLORIN, "florin", glyph, 430)
    finish(font, "covered-by-your-grace")


OUT.mkdir(parents=True, exist_ok=True)
caprasimo()
schibsted()
courier(400, 128)
courier(700, 212)
grace()
for licence in ("caprasimo", "courier-prime", "covered-by-your-grace", "schibsted-grotesk"):
    shutil.copyfile(ROOT / "art" / "kit" / "fonts" / f"{licence}-OFL.txt", OUT / f"{licence}-OFL.txt")
