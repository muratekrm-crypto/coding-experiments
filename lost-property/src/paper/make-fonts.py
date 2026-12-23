#!/usr/bin/env python3
"""
Builds assets/fonts/*.woff2, assets/fonts/OFL.txt and src/paper/fonts.data.ts from the original fonts.

    pip install fonttools brotli skia-pathops
    python3 -I src/paper/make-fonts.py <folder with the .ttf files> <folder with <name>.pb metadata files>

Sources: https://github.com/google/fonts/tree/main/ofl/<dir>. Each font is cut down to Latin, the common signs and the six
Turkish letters; signs a font lacks (eighths, №, dashes, arrows …) are put together from its own strokes; it gets a new
internal name, because the licence reserves some of the old ones. Nothing here runs in the game.
"""
import sys, os, re, io, json, math
from fontTools.ttLib import TTFont
from fontTools import subset
from fontTools.varLib import instancer
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.cu2quPen import Cu2QuPen
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.pens.areaPen import AreaPen
from fontTools.pens.perimeterPen import PerimeterPen
import pathops

SRC, META = sys.argv[1], sys.argv[2]
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
OUT = os.path.join(ROOT, 'assets', 'fonts')

# id, google dir, file, axes
PRINT = [
    ('form', 'oldstandardtt', 'OldStandard-Regular.ttf', {}),
    ('form-italic', 'oldstandardtt', 'OldStandard-Italic.ttf', {}),
    ('form-bold', 'oldstandardtt', 'OldStandard-Bold.ttf', {}),
    ('form-caps', 'oldstandardtt', 'OldStandard-Regular.ttf', {}),
    ('typewriter', 'cutivemono', 'CutiveMono-Regular.ttf', {}),
    ('sign', 'leaguegothic', 'LeagueGothic[wdth].ttf', {'wdth': 100}),
    ('enamel', 'hammersmithone', 'HammersmithOne-Regular.ttf', {}),
    ('ticket', 'librefranklin', 'LibreFranklin[wght].ttf', {'wght': 500}),
    ('ticket-bold', 'librefranklin', 'LibreFranklin[wght].ttf', {'wght': 750}),
    ('news-head', 'librecasloncondensed', 'LibreCaslonCondensed[wght].ttf', {'wght': 700}),
    ('news-fat', 'abrilfatface', 'AbrilFatface-Regular.ttf', {}),
    ('masthead', 'manufacturingconsent', 'ManufacturingConsent-Regular.ttf', {}),
    ('stencil', 'stardosstencil', 'StardosStencil-Bold.ttf', {}),
    ('ui', 'atkinsonhyperlegiblenext', 'AtkinsonHyperlegibleNext[wght].ttf', {'wght': 400}),
    ('ui-bold', 'atkinsonhyperlegiblenext', 'AtkinsonHyperlegibleNext[wght].ttf', {'wght': 700}),
]
HANDS = [
    ('nothing-you-could-do', 'nothingyoucoulddo', 'NothingYouCouldDo.ttf', {}), ('bad-script', 'badscript', 'BadScript-Regular.ttf', {}),
    ('ms-madi', 'msmadi', 'MsMadi-Regular.ttf', {}), ('architects-daughter', 'architectsdaughter', 'ArchitectsDaughter-Regular.ttf', {}),
    ('girl-next-door', 'thegirlnextdoor', 'TheGirlNextDoor.ttf', {}), ('playwrite-pl', 'playwritepl', 'PlaywritePL[wght].ttf', {'wght': 260}),
    ('reenie-beanie', 'reeniebeanie', 'ReenieBeanie.ttf', {}), ('cedarville', 'cedarvillecursive', 'Cedarville-Cursive.ttf', {}),
    ('belle-aurore', 'labelleaurore', 'LaBelleAurore.ttf', {}), ('give-you-glory', 'giveyouglory', 'GiveYouGlory.ttf', {}),
    ('meddon', 'meddon', 'Meddon.ttf', {}), ('just-me-again', 'justmeagaindownhere', 'JustMeAgainDownHere.ttf', {}),
    ('petit-formal', 'petitformalscript', 'PetitFormalScript-Regular.ttf', {}), ('marck-script', 'marckscript', 'MarckScript-Regular.ttf', {}),
    ('beth-ellen', 'bethellen', 'BethEllen-Regular.ttf', {}), ('mynerve', 'mynerve', 'Mynerve-Regular.ttf', {}),
    ('sacramento', 'sacramento', 'Sacramento-Regular.ttf', {}), ('playwrite-gb', 'playwritegbj', 'PlaywriteGBJ[wght].ttf', {'wght': 220}),
    ('bilbo', 'bilbo', 'Bilbo-Regular.ttf', {}), ('square-peg', 'squarepeg', 'SquarePeg-Regular.ttf', {}),
    ('licorice', 'licorice', 'Licorice-Regular.ttf', {}), ('vujahday', 'vujahdayscript', 'VujahdayScript-Regular.ttf', {}),
    ('swanky', 'swankyandmoomoo', 'SwankyandMooMoo.ttf', {}), ('playwrite-nl', 'playwritenl', 'PlaywriteNL[wght].ttf', {'wght': 200}),
    ('loved-by-the-king', 'lovedbytheking', 'LovedbytheKing.ttf', {}), ('whisper', 'whisper', 'Whisper-Regular.ttf', {}),
    ('moon-dance', 'moondance', 'MoonDance-Regular.ttf', {}), ('zeyada', 'zeyada', 'Zeyada.ttf', {}),
    ('saint-delafield', 'mrssaintdelafield', 'MrsSaintDelafield-Regular.ttf', {}), ('rouge-script', 'rougescript', 'RougeScript-Regular.ttf', {}),
    ('waiting-sunrise', 'waitingforthesunrise', 'WaitingfortheSunrise.ttf', {}), ('hurricane', 'hurricane', 'Hurricane-Regular.ttf', {}),
    ('annie', 'annieuseyourtelescope', 'AnnieUseYourTelescope-Regular.ttf', {}), ('playwrite-us', 'playwriteustrad', 'PlaywriteUSTrad[wght].ttf', {'wght': 300}),
    ('handlee', 'handlee', 'Handlee-Regular.ttf', {}), ('gwendolyn', 'gwendolyn', 'Gwendolyn-Regular.ttf', {}),
    ('parisienne', 'parisienne', 'Parisienne-Regular.ttf', {}), ('caramel', 'caramel', 'Caramel-Regular.ttf', {}),
    ('ruthie', 'ruthie', 'Ruthie-Regular.ttf', {}), ('sofia', 'sofia', 'Sofia-Regular.ttf', {}),
    ('my-soul', 'mysoul', 'MySoul-Regular.ttf', {}), ('over-the-rainbow', 'overtherainbow', 'OvertheRainbow.ttf', {}),
]
WANT = set(range(0x20, 0x7f)) | set(range(0xa0, 0x100)) | {0x11e, 0x11f, 0x130, 0x131, 0x15e, 0x15f, 0x2013, 0x2014, 0x2018, 0x2019, 0x201a, 0x201c, 0x201d, 0x201e, 0x2020, 0x2021, 0x2022, 0x2026, 0x2032, 0x2033, 0x2044, 0x2116, 0x2190, 0x2191, 0x2192, 0x2193, 0x215b, 0x215c, 0x215d, 0x215e}
WANT -= {0xad}


def path_of(font, name):
    p = pathops.Path(); gs = font.getGlyphSet(); rec = DecomposingRecordingPen(gs); gs[name].draw(rec); rec.replay(p.getPen(glyphSet=gs)); return p


def bounds(font, name):
    gs = font.getGlyphSet(); b = BoundsPen(gs); gs[name].draw(b); return b.bounds or (0, 0, 0, 0)


def add(font, cp, parts, adv):
    """parts: list of (path, affine)."""
    name = 'uni%04X' % cp if cp < 0x10000 else 'u%X' % cp
    pen = TTGlyphPen(None); q = Cu2QuPen(pen, font['head'].unitsPerEm / 1000, reverse_direction=False)
    for p, m in parts: p.draw(TransformPen(q, m))
    g = pen.glyph(); font['glyf'][name] = g
    if name not in font.getGlyphOrder(): font.setGlyphOrder(font.getGlyphOrder() + [name])
    g.recalcBounds(font['glyf']); font['hmtx'][name] = (int(round(adv)), getattr(g, 'xMin', 0) or 0)
    for t in font['cmap'].tables:
        if t.isUnicode(): t.cmap[cp] = name


def stroke(d, w, cap=pathops.LineCap.ROUND_CAP):
    p = pathops.Path(); pen = p.getPen()
    for line in d:
        pen.moveTo(line[0]); [pen.lineTo(q) for q in line[1:]]; pen.endPath()
    p.stroke(w, cap, pathops.LineJoin.ROUND_JOIN, 4); p.convertConicsToQuads(); return p


def heavier(p, w):
    if w <= 0: return p
    s = pathops.Path(p); s.stroke(w, pathops.LineCap.BUTT_CAP, pathops.LineJoin.MITER_JOIN, 4); s.convertConicsToQuads()
    r = pathops.op(p, s, pathops.PathOp.UNION, fix_winding=True); r.convertConicsToQuads(); return r


# Figures drawn again, where a writer's own could be taken for another one: a closed 4 for a 9, a flagged 1 for a 7, a short 7 for a 1.
# Points of the pen's way in parts of the figure height; every way is drawn as a smooth curve, or straight if it is marked with 0.
WAYS = {
    '1': [(0, [(.10, 1), (.10, 0)])],
    '2': [(1, [(.02, .74), (.16, .97), (.42, .95), (.48, .70), (.30, .36), (.02, .03)]), (1, [(.02, .03), (.28, .05), (.60, .01)])],
    '3': [(1, [(.04, .88), (.24, 1), (.47, .85), (.40, .62), (.20, .54)]), (1, [(.20, .54), (.49, .42), (.49, .13), (.24, -.02), (0, .10)])],
    '4': [(0, [(.26, 1), (.03, .36), (.66, .38)]), (0, [(.50, .76), (.43, -.04)])],
    '5': [(1, [(.15, .96), (.10, .74), (.07, .54), (.34, .62), (.54, .42), (.46, .10), (.22, -.01), (0, .08)]), (0, [(.15, .96), (.56, 1)])],
    '6': [(1, [(.46, 1), (.20, .74), (.04, .36), (.10, .06), (.32, -.01), (.52, .16), (.46, .40), (.26, .47), (.07, .30)])],
    '7': [(0, [(.0, .95), (.58, .98), (.40, .55), (.24, 0)])],
}
# Broad low figures, and people who measure for a living: their fractions are written larger.
LARGER = {'architects-daughter': 1.2, 'handlee': 1.1, 'rouge-script': 1.1, 'petit-formal': 1.1}
REDRAW = {'girl-next-door': '47', 'reenie-beanie': '45', 'zeyada': '4', 'cedarville': '4', 'caramel': '4', 'beth-ellen': '14', 'saint-delafield': '4', 'rouge-script': '135', 'give-you-glory': '346', 'waiting-sunrise': '6', 'just-me-again': '47', 'over-the-rainbow': '57', 'loved-by-the-king': '2347'}


def smooth(p, n=8):
    q = [p[0]] + p + [p[-1]]; out = []
    for i in range(1, len(q) - 2):
        for t in (j / n for j in range(n)):
            out.append(tuple(.5 * (2 * q[i][c] + (q[i + 1][c] - q[i - 1][c]) * t + (2 * q[i - 1][c] - 5 * q[i][c] + 4 * q[i + 1][c] - q[i + 2][c]) * t * t + (3 * q[i][c] - q[i - 1][c] - 3 * q[i + 1][c] + q[i + 2][c]) * t ** 3) for c in (0, 1)))
    return out + [p[-1]]


def figure_height(font, least=1.5):
    """The mean height of the ten figures, but never much lower than one and a half small letters."""
    cm = font.getBestCmap(); b = [bounds(font, cm[ord(c)]) for c in '0123456789']; return max(sum(q[3] - q[1] for q in b) / 10, least * bounds(font, cm[ord('x')])[3])


def slope_of(font):
    """How far the writing leans: from the upper to the lower half of 1, l and 7."""
    cm = font.getBestCmap(); out = []
    for ch in 'lIh':
        rec = DecomposingRecordingPen(font.getGlyphSet()); font.getGlyphSet()[cm[ord(ch)]].draw(rec); pts = [q for _, a in rec.value for q in a if q]; lo, hi = min(q[1] for q in pts), max(q[1] for q in pts); H = hi - lo
        a, b = [q for q in pts if q[1] > hi - .35 * H], [q for q in pts if q[1] < lo + .35 * H]; left = lambda g: min(q[0] for q in g)
        out.append((left(a) - left(b)) / (.8 * H))
    return max(0, min(.45, sorted(out)[1]))


def redraw(font, figs, w):
    cm = font.getBestCmap(); fig = figure_height(font, 1); sl = slope_of(font)
    for ch in figs:
        b = bounds(font, cm[ord(ch)]); h = fig if b[3] - b[1] < .6 * fig else b[3] - max(b[1], -.1 * fig); left = .10 * fig
        lines = [[(left + (x + sl * y) * h, y * h) for x, y in (smooth(p) if curved else p)] for curved, p in WAYS[ch]]
        add(font, ord(ch), [(stroke(lines, w), (1, 0, 0, 1, 0, 0))], left + (max(x for _, p in WAYS[ch] for x, _ in p) + .14 + sl * .3) * h)


def hand_fraction(font, cp, a, b, fig, sl, upm, pen, G, B):
    """One number high, a stroke, one number low, as people write a measurement. Both are the writer's own figures, three quarters
    of the full height. They stand one above the other as well as side by side, so that they have room when the line gets thick."""
    k, up, gap = .78, .27, (.23 if a == '1' else .15) * fig; ba, bb = B(a), B(b); ka, kb = k * fig / (ba[3] - ba[1]), k * fig / (bb[3] - bb[1])
    wa, wb = (ba[2] - ba[0]) * ka, (bb[2] - bb[0]) * kb; x0 = (.20 + sl * .5) * fig; low = -up * fig; high = (1 + up) * fig
    xs = x0 + wa + gap - sl * .25 * fig; lean = max(.40, .26 + sl) * fig; xb = xs + gap + (.09 - sl * .25) * fig
    bar = stroke([[(xs - lean * .55, low + .10 * fig), (xs + lean * .75, high - .06 * fig)]], max(10, pen * .5), pathops.LineCap.ROUND_CAP)
    add(font, cp, [(G(a), (ka, 0, 0, ka, x0 - ba[0] * ka, high - ba[3] * ka)), (bar, (1, 0, 0, 1, 0, 0)), (G(b), (kb, 0, 0, kb, xb - bb[0] * kb, low - bb[1] * kb))], xb + wb + .12 * fig)


def complete(font, mono, hand=False, larger=1):
    cm = font.getBestCmap(); upm = font['head'].unitsPerEm; hm = font['hmtx']
    has = lambda c: c in font.getBestCmap() and (font.getBestCmap()[c] != '.notdef')
    G = lambda ch: path_of(font, cm[ord(ch)]); A = lambda ch: hm[cm[ord(ch)]][0]; B = lambda ch: bounds(font, cm[ord(ch)])
    xh, caph, dig = B('x')[3], B('H')[3], B('1')[3]
    hy = B('-'); pen = max(12, min(.09 * upm, (hy[3] - hy[1]))); mid = (hy[1] + hy[3]) / 2; I = (1, 0, 0, 1, 0, 0)
    cell = A('n') if mono else None
    for cp, em in ((0x2013, .5), (0x2014, .92)):
        if not has(cp):
            w = (cell or em * upm); s = w * .06; add(font, cp, [(G('-'), ((w - 2 * s) / max(1, hy[2] - hy[0]), 0, 0, 1, s - hy[0] * (w - 2 * s) / max(1, hy[2] - hy[0]), 0))], w)
    cb = B(','); dot = B('.')
    if not has(0x2019): add(font, 0x2019, [(G(','), (1, 0, 0, 1, 0, caph - cb[3]))], A(','))
    if not has(0x2018): add(font, 0x2018, [(G(','), (-1, 0, 0, -1, cb[0] + cb[2], caph + cb[1]))], A(','))
    for cp, one in ((0x201d, 0x2019), (0x201c, 0x2018)):
        if not has(cp): p = path_of(font, font.getBestCmap()[one]); a = hm[font.getBestCmap()[one]][0]; add(font, cp, [(p, I), (p, (1, 0, 0, 1, a * .8, 0))], a * 1.8)
    if not has(0x2026): add(font, 0x2026, [(G('.'), ((1, 0, 0, 1, A('.') * i * 1.15, 0) if not mono else (.8, 0, 0, .8, cell * (i - 1) * .32 + (cell - .8 * A('.')) / 2, 0))) for i in range(3)], cell or A('.') * 3.3)
    if not has(0xb7): add(font, 0xb7, [(G('.'), (1, 0, 0, 1, 0, xh * .55 - (dot[1] + dot[3]) / 2))], A('.'))
    if not has(0xd7): r = xh * .30; c = xh * .52; w = cell or xh * 1.1; add(font, 0xd7, [(stroke([[(w / 2 - r, c - r), (w / 2 + r, c + r)], [(w / 2 - r, c + r), (w / 2 + r, c - r)]], pen), I)], w)
    if not has(0xb0): o = B('o'); k = .5; add(font, 0xb0, [(G('o'), (k, 0, 0, k, 0, caph - o[3] * k))], cell or A('o') * k * 1.1)
    for cp, n in ((0x2032, 1), (0x2033, 2)):
        if not has(cp): w = cell or (.12 + .13 * n) * upm; add(font, cp, [(stroke([[(w / 2 + (i - (n - 1) / 2) * .12 * upm - .02 * upm, caph * .68), (w / 2 + (i - (n - 1) / 2) * .12 * upm + .03 * upm, caph)] for i in range(n)], pen * .9), I)], w)
    k = .62
    for cp, d in ((0xb9, '1'), (0xb2, '2'), (0xb3, '3')):
        if not has(cp): add(font, cp, [(G(d), (k, 0, 0, k, 0, caph - B(d)[3] * k))], cell or A(d) * k)
    top = max(caph * .96, dig)
    for cp, a, b in ((0xbc, '1', '4'), (0xbd, '1', '2'), (0xbe, '3', '4'), (0x215b, '1', '8'), (0x215c, '3', '8'), (0x215d, '5', '8'), (0x215e, '7', '8')):
        if has(cp) and not hand: continue # hands: always our own, drawn wide, because the lines are made thicker later
        if hand: hand_fraction(font, cp, a, b, figure_height(font) * larger, slope_of(font), upm, pen, G, B); continue
        ka, kb = k * top / max(1, B(a)[3] - min(0, B(a)[1])), k * top / max(1, B(b)[3] - min(0, B(b)[1]))
        if mono: ka *= .8; kb *= .8
        pa, pb = G(a), G(b); ba, bb = B(a), B(b); wa, wb = (ba[2] - ba[0]) * ka, (bb[2] - bb[0]) * kb; g = pen * .5; slope = top * .42
        x0 = .03 * upm; w = x0 + wa + wb + slope * .5 + .08 * upm; xb = w - .03 * upm - wb; xs = (x0 + wa + xb) / 2; f = 1
        sl = stroke([[(xs - slope / 2, top * .02), (xs + slope / 2, top * .98)]], max(10, pen * .75), pathops.LineCap.BUTT_CAP)
        if cell: f = (cell * .98) / w
        add(font, cp, [(pa, (ka * f, 0, 0, ka, (x0 - ba[0] * ka) * f, top - ba[3] * ka)), (sl, (f, 0, 0, 1, 0, 0)), (pb, (kb * f, 0, 0, kb, (xb - bb[0] * kb) * f, -min(0, bb[1]) * kb))], cell or w)
    if not has(0x2116):
        n, o = B('N'), B('o'); k2 = .62; f = 1; gap = .04 * upm; wn = A('N'); wo = (o[2] - o[0]) * k2; w = wn + gap + wo + .05 * upm; y = caph - o[3] * k2; x = wn + gap * .5; f = cell * .98 / w if cell else 1
        add(font, 0x2116, [(G('N'), (f, 0, 0, 1, 0, 0)), (G('o'), (k2 * f, 0, 0, k2, (x - o[0] * k2) * f, y)), (stroke([[(x, y - pen * 1.4), (x + wo, y - pen * 1.4)]], pen * .8), (f, 0, 0, 1, 0, 0))], cell or w)
    L = .72 * upm if not mono else cell * .86; h = .16 * upm; w = cell or .84 * upm; cx, cy = w / 2, max(mid, xh * .45)
    ar = [[(-L / 2, 0), (L / 2, 0)], [(L / 2 - h, h * .8), (L / 2, 0), (L / 2 - h, -h * .8)]]
    for cp, (c, s) in ((0x2192, (1, 0)), (0x2191, (0, 1)), (0x2190, (-1, 0)), (0x2193, (0, -1))):
        if not has(cp): add(font, cp, [(stroke([[(x * c - y * s + cx, x * s + y * c + cy) for x, y in l] for l in ar], pen * .9), I)], w)


def small_caps(font):
    """Old Standard has no small capitals. Lower case becomes capitals at 3/4 size, a little wider, with the strokes brought back to the weight of the text."""
    cm = font.getBestCmap(); hm = font['hmtx']; sx, sy, w = .80, .735, 15
    src = {}
    for cp in list(cm):
        up = chr(cp).upper()
        if chr(cp).islower() and len(up) == 1 and ord(up) in cm and cp != ord(up): src[cp] = (heavier(path_of(font, cm[ord(up)]), w), hm[cm[ord(up)]][0])
    for t in ('GSUB', 'GPOS', 'kern'):
        if t in font: del font[t]
    for cp, (p, a) in src.items(): add(font, cp, [(p, (sx, 0, 0, sy, 22, 0))], a * sx + 44)


def stem(font):
    """Mean thickness of the strokes, part of the font size: twice the area by the length of the outline."""
    cm = font.getBestCmap(); t = []
    for ch in 'aeinolrstmu':
        p = path_of(font, cm[ord(ch)]); p.simplify(fix_winding=True, keep_starting_points=False); a = AreaPen(); l = PerimeterPen(); p.draw(a); p.draw(l); t.append(2 * abs(a.value) / max(1, l.value))
    t.sort(); return t[len(t) // 2] / font['head'].unitsPerEm


def meta(d):
    s = open(os.path.join(META, d + '.pb'), encoding='utf8').read(); g = lambda k: re.search(k + r': "([^"]*)"', s)
    return g('name').group(1), g('designer').group(1), g('license').group(1), (g('copyright').group(1) if g('copyright') else '')


def main():
    os.makedirs(OUT, exist_ok=True); data = []; seen = {}
    for kind, items in (('print', PRINT), ('hand', HANDS)):
        for fid, d, file, axes in items:
            font = TTFont(os.path.join(SRC, file)); fam, author, lic, cop = meta(d); assert lic == 'OFL', (fid, lic)
            if 'fvar' in font: font = instancer.instantiateVariableFont(font, {a.axisTag: axes.get(a.axisTag, a.defaultValue) for a in font['fvar'].axes})
            cop = font['name'].getDebugName(0) or cop
            o = subset.Options(); o.layout_features = ['kern', 'liga', 'calt', 'clig', 'ccmp', 'locl', 'mark', 'mkmk', 'rlig', 'curs']; o.hinting = False; o.notdef_outline = True; o.drop_tables += ['DSIG', 'vhea', 'vmtx', 'VVAR', 'VORG', 'meta', 'STAT', 'gasp', 'hdmx', 'VDMX', 'LTSH', 'FFTM']; o.name_IDs = [0, 1, 2, 3, 4, 6, 13, 14]
            sb = subset.Subsetter(o); sb.populate(unicodes=WANT); sb.subset(font)
            if fid in REDRAW: redraw(font, REDRAW[fid], max(14, stem(font) * font['head'].unitsPerEm))
            complete(font, fid == 'typewriter', kind == 'hand', LARGER.get(fid, 1))
            if fid == 'form-caps': small_caps(font)
            nm = 'Morrow ' + ''.join(w.capitalize() for w in fid.split('-'))
            for r in list(font['name'].names):
                if r.nameID in (1, 3, 4): r.string = nm
                elif r.nameID == 6: r.string = nm.replace(' ', '-')
            font['name'].setName(cop, 0, 3, 1, 0x409); font['name'].setName('SIL Open Font License 1.1, https://openfontlicense.org', 13, 3, 1, 0x409)
            cm = font.getBestCmap(); upm = font['head'].unitsPerEm; b = lambda ch: bounds(font, cm[ord(ch)])
            if 'post' in font: font['post'].formatType = 3.0
            font.flavor = 'woff2'; fn = os.path.join(OUT, fid + '.woff2'); font.save(fn); kb = os.path.getsize(fn) / 1024
            miss = ''.join(chr(c) for c in sorted(WANT) if c not in cm and c not in (0xa0,))
            top = max(b(c)[3] for c in 'bdhklHT'); low = min(b(c)[1] for c in 'gpqy'); figs = [b(c) for c in '0123456789¼½¾⅛⅜⅝⅞№']
            data.append(dict(id=fid, kind=kind, x=round(sorted(b(c)[3] for c in 'aenouvcmr')[4] / upm, 3), cap=round(b('H')[3] / upm, 3), up=round(top / upm, 3), down=round(-low / upm, 3), figUp=round(max(top, *(q[3] for q in figs)) / upm, 3), figDown=round(max(-low, *(-q[1] for q in figs)) / upm, 3), stem=round(stem(font), 4), name=fam, author=author, source='https://github.com/google/fonts/tree/main/ofl/' + d, missing=miss))
            seen.setdefault(d, (fam, cop)); print(f'{fid:22} {kb:5.1f} KB  x {data[-1]["x"]}  missing {miss}')
            assert kb < 60, fid
    rows = ',\n'.join('  ' + json.dumps(r, ensure_ascii=False) for r in data)
    open(os.path.join(ROOT, 'src', 'paper', 'fonts.data.ts'), 'w', encoding='utf8').write('// Written by make-fonts.py. Heights are parts of the font size: x-height, capitals, tallest letter, deepest tail, the same two with figures and fractions, mean thickness of a stroke.\nexport interface FontFile { id: string; kind: string; x: number; cap: number; up: number; down: number; figUp: number; figDown: number; stem: number; name: string; author: string; source: string; missing: string }\nexport const FONT_FILES: FontFile[] = [\n' + rows + ',\n];\n')
    lic = open(os.path.join(META, 'OFL.txt'), encoding='utf8').read(); lic = lic[lic.index('-----------'):]
    open(os.path.join(OUT, 'OFL.txt'), 'w', encoding='utf8').write('The fonts in this folder are cut-down versions of the fonts named below, under the licence that follows.\nThey carry new names, because some of the original names are reserved.\n\n' + '\n'.join(f'{f}: {c}' for f, c in seen.values()) + '\n\n' + lic)


main()
