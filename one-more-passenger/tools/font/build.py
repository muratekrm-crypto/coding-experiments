#!/usr/bin/env python3
"""Builds Tabela Display and Tabela Text. Usage: .venv/bin/python build.py [--only A,B] """
import math
import os
import sys
import time
from multiprocessing import Pool
import numpy as np
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.t2CharStringPen import T2CharStringPen
from fontTools.pens.boundsPen import ControlBoundsPen
from shapely.geometry import box
from brush import outline, bbox
import letters

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.normpath(os.path.join(HERE, '../../assets/font'))
UPM, ASCENT, DESCENT = 1000, 970, -240

UNI = {'period': '.', 'comma': ',', 'semicolon': ';', 'colon': ':', 'exclam': '!', 'question': '?', 'quotesingle': "'", 'quotedbl': '"',
       'quoteleft': '‘', 'quoteright': '’', 'quotedblleft': '“', 'quotedblright': '”', 'parenleft': '(', 'parenright': ')', 'slash': '/',
       'backslash': '\\', 'plus': '+', 'minus': '−', 'hyphen': '-', 'endash': '–', 'emdash': '—', 'multiply': '×', 'divide': '÷', 'percent': '%',
       'ampersand': '&', 'numbersign': '#', 'at': '@', 'asterisk': '*', 'equal': '=', 'less': '<', 'greater': '>', 'ellipsis': '…',
       'periodcentered': '·', 'bullet': '•', 'degree': '°', 'arrowright': '→', 'arrowleft': '←', 'coin': '\u20af',
       'Ccedilla': 'Ç', 'ccedilla': 'ç', 'Gbreve': 'Ğ', 'gbreve': 'ğ', 'Idotaccent': 'İ', 'dotlessi': 'ı', 'Odieresis': 'Ö', 'odieresis': 'ö',
       'Scedilla': 'Ş', 'scedilla': 'ş', 'Udieresis': 'Ü', 'udieresis': 'ü'}
DIG = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine']
for i_, n_ in enumerate(DIG):
    UNI[n_] = str(i_)
for ch in 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz':
    UNI[ch] = ch
CAPS = [c for c in 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'] + ['Ccedilla', 'Gbreve', 'Idotaccent', 'Odieresis', 'Scedilla', 'Udieresis']
LOW = [c for c in 'abcdefghijklmnopqrstuvwxyz'] + ['ccedilla', 'gbreve', 'dotlessi', 'odieresis', 'scedilla', 'udieresis']


# ---------------------------------------------------------------- spacing: equal white on both sides, seen from the gap
STEP = 10


def profile(gm, y0, y1):
    """Left and right edge of the shape on level lines; nan where there is no ink."""
    ys = np.arange(y0 + STEP / 2, y1, STEP)
    b = bbox(gm)
    l, r = np.full(len(ys), np.nan), np.full(len(ys), np.nan)
    for i, y in enumerate(ys):
        c = gm.intersection(box(b[0] - 5, y - 1, b[2] + 5, y + 1))
        if not c.is_empty:
            q = c.bounds
            l[i], r[i] = q[0], q[2]
    return l, r


def zone(name, s):
    if name in LOW or name in ('comma', 'period', 'ellipsis', 'semicolon', 'colon'):
        return 0, s.X
    return 0, s.C


def side(gm, y0, y1, depth):
    """Mean white behind the outermost point on each side, up to `depth`."""
    l, r = profile(gm, y0, y1)
    b0, b1 = np.nanmin(l), np.nanmax(r)
    lw = np.where(np.isnan(l), depth, np.minimum(l - b0, depth)).mean()
    rw = np.where(np.isnan(r), depth, np.minimum(b1 - r, depth)).mean()
    return b0, b1, lw, rw


def drawn(args):
    display, name, alt = args
    s = letters.Style(display)
    gm = s.draw(name)
    warp = None
    if display:
        rng = np.random.default_rng(sum(ord(c) * 31 ** i for i, c in enumerate(name)) % 99991 + alt * 7919)
        warp = make_warp(rng, bbox(gm), alt)
    r = (17, 8) if display else (9, 5)
    if name == 'coin':
        r = (10, 6)
    try:
        c = outline(gm, r[0], r[1], .75 if display else .6, warp)
    except Exception as ex:
        print('!!', name, ex)
        raise
    return (display, name, alt), gm, c


def make_warp(rng, b, alt):
    """The hand: a trace of bend, a trace of lean (never backwards). Repeats get a different hand."""
    cx = (b[0] + b[2]) / 2
    ph = rng.uniform(0, 2 * math.pi, 4)
    amp = 2.0
    lean = [rng.uniform(.0, .9), 2.6, -.9][alt]
    sx = [1, .985, 1.01][alt]
    up = [0, 7, -5][alt]
    t = math.tan(math.radians(lean))
    ys = np.linspace(0, 750, 40)
    slope = np.polyfit(ys, amp * np.sin(ys / 190 + ph[0]), 1)[0]

    def f(p):
        x, y = p[:, 0], p[:, 1]
        u = x + amp * np.sin(y / 190 + ph[0]) - slope * (y - 375) + amp * .5 * np.sin(x / 170 + ph[1])
        v = y + amp * .8 * np.sin(x / 180 + ph[2]) + (x - cx) * [0, .02, -.018][alt]
        return np.stack([cx + (u - cx) * sx + (v - 375) * t, v + up], 1)
    return f


def build(display, res, only=None):
    s = letters.Style(display)
    names = [n for (d, n, a) in res if d == display and a == 0]
    alts = [(n, a) for (d, n, a) in res if d == display and a > 0]
    order = ['.notdef'] + ['space'] + [n for n in names if n != '.notdef'] + [f'{n}.a{a}' for n, a in alts]
    geo = {n: res[(display, n, 0)][0] for n in names}
    depth = 95 if display else 100
    target = s.p(40, 66)
    minsb = s.p(15, 20)
    maxsb = s.p(46, 88)
    TN = s.p(618, 650)
    met = {}
    for n in names:
        if n == '.notdef':
            met[n] = (60, 540)
            continue
        y0, y1 = zone(n, s)
        if n in ('quotesingle', 'quotedbl', 'quoteleft', 'quoteright', 'quotedblleft', 'quotedblright', 'asterisk', 'degree'):
            b = bbox(geo[n]); y0, y1 = b[1], b[3]
            t0 = target * .8
        elif n in ('hyphen', 'endash', 'emdash', 'minus', 'periodcentered', 'bullet', 'plus', 'equal', 'multiply', 'divide', 'less', 'greater', 'arrowleft', 'arrowright'):
            b = bbox(geo[n]); y0, y1 = b[1], b[3]
            t0 = target * 1.05
        elif n in ('period', 'comma', 'ellipsis', 'colon', 'semicolon', 'exclam'):
            b = bbox(geo[n]); y0, y1 = b[1], b[3]
            t0 = target * .95
        else:
            t0 = target
        b0, b1, lw, rw = side(geo[n], y0, y1, depth)
        lsb = min(maxsb, max(minsb, t0 - lw * .62 + 18))
        rsb = min(maxsb, max(minsb, t0 - rw * .62 + 18))
        if n in letters_override(s):
            dl, dr = letters_override(s)[n]
            lsb += dl
            rsb += dr
        if n in DIG:
            w = b1 - b0
            tot = TN - w
            k = (lsb - rsb) / 2
            lsb = tot / 2 + max(-tot / 2 + 6, min(tot / 2 - 6, k * .6))
            met[n] = (lsb - b0, TN)
        else:
            met[n] = (lsb - b0, round(lsb + (b1 - b0) + rsb))
    # accented letters are spaced like their base
    base = {'Ccedilla': 'C', 'ccedilla': 'c', 'Gbreve': 'G', 'gbreve': 'g', 'Idotaccent': 'I', 'dotlessi': 'dotlessi', 'i': 'dotlessi', 'j': 'dotlessj',
            'Odieresis': 'O', 'odieresis': 'o', 'Scedilla': 'S', 'scedilla': 's', 'Udieresis': 'U', 'udieresis': 'u'}
    for a, b in base.items():
        if a in met and b in met:
            met[a] = met[b]
    glyphs, metrics = {}, {}
    for (d, n, a), (gm, cont) in res.items():
        if d != display:
            continue
        nm = n if a == 0 else f'{n}.a{a}'
        dx, adv = met[n]
        pen = T2CharStringPen(adv, None)
        for c in cont:
            q = [[(p[0] + dx, p[1]) for p in seg] for seg in c]
            q = [[(round(x), round(y)) for x, y in seg] for seg in q]
            pen.moveTo(q[0][0])
            for seg in q:
                v = np.array(seg)
                ch = v[3] - v[0]
                L = np.hypot(*ch)
                if L < .5:
                    continue
                dev = max(abs(ch[0] * (v[k][1] - v[0][1]) - ch[1] * (v[k][0] - v[0][0])) / L for k in (1, 2))
                if dev < .75:
                    pen.lineTo(tuple(seg[3]))
                else:
                    pen.curveTo(*[tuple(x) for x in seg[1:]])
            pen.closePath()
        glyphs[nm] = pen.getCharString()
        metrics[nm] = adv
    metrics['space'] = s.p(230, 262)
    glyphs['space'] = T2CharStringPen(metrics['space'], None).getCharString()
    cmap = {ord(UNI[n]): n for n in names if n in UNI}
    cmap[32] = cmap[0xA0] = 'space'
    fam = 'Tabela Display' if display else 'Tabela Text'
    order = [n for n in order if n in glyphs]
    fb = FontBuilder(UPM, isTTF=False)
    fb.setupGlyphOrder(order)
    fb.setupCharacterMap(cmap)
    ps = fam.replace(' ', '')
    # CFF outlines without hints: no system tries to "improve" them, and curves keep few points
    fb.setupCFF(ps, {'FullName': fam, 'FamilyName': fam, 'Weight': 'Regular', 'version': '1.0'}, glyphs, {})
    bounds = {}
    npt = 0
    for n in order:
        bp = ControlBoundsPen(None)
        glyphs[n].draw(bp)
        bounds[n] = bp.bounds or (0, 0, 0, 0)
    hm = {n: (metrics[n], int(bounds[n][0])) for n in order}
    fb.setupHorizontalMetrics(hm)
    fb.setupHorizontalHeader(ascent=ASCENT, descent=DESCENT, lineGap=0)
    fb.setupNameTable(dict(familyName=fam, styleName='Regular', uniqueFontIdentifier=f'{fam} 1.0', fullName=fam, psName=fam.replace(' ', ''),
                           version='Version 1.000', copyright='Made for One More Passenger. CC0 1.0, public domain.',
                           licenseDescription='CC0 1.0 Universal', licenseInfoURL='https://creativecommons.org/publicdomain/zero/1.0/'))
    fb.setupOS2(sTypoAscender=ASCENT, sTypoDescender=DESCENT, sTypoLineGap=0, usWinAscent=ASCENT + 20, usWinDescent=-DESCENT + 10, sxHeight=s.X, sCapHeight=s.C,
                version=4, fsSelection=0x40 | 0x80, usWeightClass=400, fsType=0)
    fb.setupPost(underlinePosition=-110, underlineThickness=80)
    fb.font['head'].fontRevision = 1.0
    fb.font['head'].created = fb.font['head'].modified = 3849000000   # same input, same file
    fb.font.recalcTimestamp = False
    fea = features(s, display, geo, met, alts)
    if fea:
        fb.addOpenTypeFeatures(fea)
    os.makedirs(os.path.join(HERE, 'work'), exist_ok=True)
    nm = fam.replace(' ', '')
    fb.font.save(os.path.join(HERE, 'work', nm + '.otf'))
    fb.font.flavor = 'woff2'
    path = os.path.join(OUT if not only else os.path.join(HERE, 'work'), nm + '.woff2')
    fb.font.save(path)
    from fontTools.pens.recordingPen import RecordingPen
    for n in order:
        rp = RecordingPen()
        glyphs[n].draw(rp)
        npt += sum(1 for op, a in rp.value if op != 'closePath')
    print(f'{fam}: {len(order)} glyphs, {npt} nodes, {os.path.getsize(path) / 1024:.1f} KB')


def letters_override(s):
    return getattr(letters, 'SPACING_DISPLAY' if s.display else 'SPACING_TEXT', {})


def features(s, display, geo, met, alts):
    """Kerning measured from the drawings, plus (Display) other drawings for letters that repeat."""
    skip = set(['.notdef', 'coin', 'numbersign', 'at', 'arrowleft', 'arrowright', 'plus', 'equal', 'minus', 'less', 'greater', 'multiply', 'divide', 'percent',
                'bullet', 'periodcentered', 'degree', 'asterisk', 'backslash'])
    same = {'Ccedilla': 'C', 'Gbreve': 'G', 'Idotaccent': 'I', 'Odieresis': 'O', 'Scedilla': 'S', 'Udieresis': 'U', 'ccedilla': 'c', 'gbreve': 'g',
            'odieresis': 'o', 'scedilla': 's', 'udieresis': 'u', 'i': 'dotlessi', 'j': 'dotlessj', 'quotedbl': 'quotesingle'}
    use = [n for n in geo if n not in skip and n not in same]
    Y0, Y1 = -200, 800
    prof = {}
    for n in use:
        dx, adv = met[n]
        l, r = profile(geo[n], Y0, Y1)
        prof[n] = (l + dx, adv - (r + dx))
    ys = np.arange(Y0 + STEP / 2, Y1, STEP)

    def smear(a):
        """A stroke also keeps its distance from what is just above and below it."""
        a = np.where(np.isnan(a), 400, a)
        out = a.copy()
        for k in range(1, 7):
            out[k:] = np.minimum(out[k:], a[:-k] + k * STEP * .9)
            out[:-k] = np.minimum(out[:-k], a[k:] + k * STEP * .9)
        return out
    sm = {n: (smear(l), smear(r)) for n, (l, r) in prof.items()}
    deep = s.p(150, 165)

    def white(a, b):
        gap = sm[a][1] + sm[b][0]
        z = (ys > 0) & (ys < (s.X if (a in LOW or b in LOW) else s.C))
        return gap, z
    lower = lambda n: n in LOW or n == 'dotlessj'
    # what a good pair looks like: straight next to straight
    def score(a, b, k=0):
        gap, z = white(a, b)
        return np.minimum(np.maximum(gap[z] + k, 0), deep).mean(), (gap + k).min()
    goodU = score('H', 'O')[0] if 'H' in geo and 'O' in geo else None
    goodL = score('n', 'o')[0] if 'n' in geo and 'o' in geo else None
    if goodU is None or goodL is None:
        return ''
    minU = s.p(36, 46)
    pairs = []
    manual = getattr(letters, 'KERN_DISPLAY' if display else 'KERN_TEXT', {})
    punct = {'period', 'comma', 'ellipsis', 'colon', 'semicolon', 'quotesingle', 'quoteleft', 'quoteright', 'quotedblleft', 'quotedblright', 'hyphen', 'endash', 'emdash',
             'slash', 'parenleft', 'parenright', 'exclam', 'question', 'ampersand'}
    for a in use:
        for b in use:
            if a in DIG and (b in DIG or b in ('comma', 'period', 'colon')) or b in DIG and a in ('comma', 'period', 'colon'):
                continue
            if a in punct and b in punct:
                continue
            if (a, b) in manual:
                k = manual[(a, b)]
            else:
                good = goodL if (lower(a) or lower(b)) else goodU
                sc, mn = score(a, b)
                if sc > good:
                    k = 0
                    for t in range(0, -s.p(120, 110) - 1, -2):
                        sc, mn = score(a, b, t)
                        if sc <= good or mn <= minU:
                            break
                        k = t
                    k *= 1 if (a in punct or b in punct) else .8
                else:
                    k = 0
                    for t in range(0, 36, 2):
                        sc, mn = score(a, b, t)
                        k = t
                        if sc >= good * .94 and mn >= minU:
                            break
                    k *= .7
                if a in punct or b in punct:
                    k = k if k < 0 else min(k, 10)
                    if 'quote' in a + b:
                        k = max(k * .5, -s.p(60, 56))
            k = int(round(k))
            if abs(k) >= 9:
                pairs.append((a, b, k))
    members = {}
    for n, b in same.items():
        if n in geo and b in geo:
            members.setdefault(b, [b]).append(n)
    for n, a in alts:
        if n in same:
            continue
        members.setdefault(n, [n]).append(f'{n}.a{a}')
    for n, a in alts:
        if n in same:
            members[same[n]].append(f'{n}.a{a}')
    fea = ['languagesystem DFLT dflt;', 'languagesystem latn dflt;', 'languagesystem latn TRK;']
    # group letters whose rows (or columns) of kerning are nearly the same
    table = {(a, b): k for a, b, k in pairs}

    def group(keys, vec):
        gs = []
        for n in keys:
            v = vec(n)
            for g_ in gs:
                if np.abs(g_[1] - v).max() <= 7:
                    g_[0].append(n)
                    break
            else:
                gs.append(([n], v))
        return [g_[0] for g_ in gs]
    A = [a for a in use if any((a, b) in table for b in use)]
    B = [b for b in use if any((a, b) in table for a in use)]
    ga = group(A, lambda n: np.array([table.get((n, b), 0) for b in use]))
    gb = group(B, lambda n: np.array([table.get((a, n), 0) for a in use]))
    if pairs:
        fea.append('feature kern {\n lookup K {')
        ex = lambda g_: ' '.join(x for n in g_ for x in members.get(n, [n]))
        for i, g_ in enumerate(ga):
            fea.append(f'  @L{i} = [{ex(g_)}];')
        for i, g_ in enumerate(gb):
            fea.append(f'  @R{i} = [{ex(g_)}];')
        cnt = 0
        for i, x in enumerate(ga):
            for j, y in enumerate(gb):
                v = np.mean([table.get((a, b), 0) for a in x for b in y])
                if abs(v) >= 6:
                    fea.append(f'  pos @L{i} @R{j} {int(round(v))};')
                    cnt += 1
        fea.append(' } K;\n} kern;')
        print(f'  kerning: {len(pairs)} pairs, {len(ga)}x{len(gb)} classes, {cnt} values')
    if display and alts:
        two = sorted({n for n, a in alts if a == 2})
        one = sorted({n for n, a in alts if a == 1})
        for a in (1, 2):
            fea.append(f'lookup A{a} {{')
            for n in (one if a == 1 else two):
                fea.append(f'  sub {n} by {n}.a{a};')
            fea.append(f'}} A{a};')
        # the same figure again, also across a comma: plain, first, second, plain ...
        fea.append('feature calt {')
        for n in two:
            fea.append(f' lookup R{n} {{')
            for sep in ('', ' comma', ' period'):
                fea.append(f"  sub {n}{sep} {n}' lookup A1;")
                fea.append(f"  sub {n}.a1{sep} {n}' lookup A2;")
            fea.append(f' }} R{n};')
        rest = [n for n in one if n not in two]
        if rest:
            fea.append(' lookup RL {')
            for n in rest:
                fea.append(f"  sub {n} {n}' lookup A1;")
            fea.append(' } RL;')
        fea.append('} calt;')
    return '\n'.join(fea)


def main():
    only = None
    if '--only' in sys.argv:
        only = sys.argv[sys.argv.index('--only') + 1].split(',')
    t = time.time()
    jobs = []
    for d in (True, False):
        for n in letters.GLYPHS:
            if only and n not in only:
                continue
            jobs.append((d, n, 0))
            if d and n in DIG:
                jobs += [(d, n, 1), (d, n, 2)]
            elif d and (n in CAPS or n in LOW) and n not in ('dotlessi',):
                jobs.append((d, n, 1))
    with Pool(4) as pool:
        res = {k: (gm, c) for k, gm, c in pool.imap(drawn, jobs, chunksize=4)}
    for d in (True, False):
        build(d, res, only)
    print(f'{time.time() - t:.1f} s')


if __name__ == '__main__':
    main()
