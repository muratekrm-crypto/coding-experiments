"""Every letter of Tabela, drawn from brush marks.

One set of drawings serves both cuts. p(display, text) picks the number for the cut being drawn; most other numbers
follow from the stem width V, bar width H, cap height C and small-letter height X.

The idea: letters are packed like the bus. They sit low, with the weight in the lower right; level strokes climb a little
to the right; ends are cut by a flat brush.
"""
import math
from shapely.geometry import box, Polygon
from brush import N, Brush, U, blob, egg, poly, shift, scale, rot, bbox

GLYPHS = {}


def g(*names):
    def deco(f):
        for n in names:
            GLYPHS[n] = f
        return f
    return deco


class Style:
    def __init__(s, display):
        s.display = display
        p = s.p
        s.C, s.X = 750, p(562, 562)
        s.ASC, s.DESC = p(790, 780), p(-205, -205)
        s.V, s.H = p(204, 136), p(140, 108)
        s.v, s.hh = p(184, 131), p(122, 101)
        s.O = p(12, 11)
        s.rise = p(3.2, 0)               # degrees that level strokes climb
        s.tc, s.bc = p(6, 3), p(1.5, 0)  # cut of stem tops and feet
        s.B = Brush(s.V, s.H, p(12, 6))
        s.b = Brush(s.v, s.hh, p(12, 6))
        s.f = p(.055, .02)               # flare of straight strokes
        s.bulge = p(.02, .0)
        s.fx = s.V * s.f / 2             # how far a flared end stands out
        s.cache = {}

    def p(s, d, t):
        return d if s.display else t

    def draw(s, name):
        if name not in s.cache:
            s.cache[name] = GLYPHS[name](s)
        return s.cache[name]

    # marks ------------------------------------------------------------------
    def stem(s, x, y0, y1, w=None, lean=0, tc=None, bc=None, f=None):
        """Upright with left edge x, pressed a little harder at both ends."""
        w = w or s.V
        f = s.f if f is None else f
        tc = s.tc if tc is None else tc
        bc = s.bc if bc is None else bc
        cx = x + w / 2
        m = y0 + (y1 - y0) * .46
        return s.B.stroke([N(cx, y0, 90), N(cx + lean * .46, m), N(cx + lean, y1)], fixed=[w * (1 + f), w * (1 - f), w * (1 + f)],
                          cut=(bc, tc), bulge=s.bulge)

    def bar(s, x0, x1, y, h=None, rise=None, c0=None, c1=None, f0=0, f1=None):
        """Level stroke centred on y half-way along."""
        h = h or s.H
        rise = s.rise if rise is None else rise
        f1 = s.p(.09, .02) if f1 is None else f1
        dy = math.tan(math.radians(rise)) * (x1 - x0) / 2
        xm = x0 + (x1 - x0) * .4
        return s.B.stroke([N(x0, y - dy, rise), N(xm, y - dy * .2, rise), N(x1, y + dy, rise)],
                          fixed=[h * (1 + f0), h * (1 - s.f * .6), h * (1 + f1)],
                          cut=(c0 if c0 is not None else 90, c1 if c1 is not None else s.p(80, 86)), bulge=s.bulge)

    def leg(s, a, b, w, cut=(None, None), f=None, bend=0):
        """Slanting stroke, bend pushes its middle sideways."""
        f = s.f if f is None else f
        ax, ay = a
        bx, by = b
        L = math.hypot(bx - ax, by - ay)
        nx, ny = -(by - ay) / L, (bx - ax) / L
        mx, my = (ax + bx) / 2 + nx * bend, (ay + by) / 2 + ny * bend
        return s.B.stroke([N(ax, ay), N(mx, my), N(bx, by)], fixed=[w * (1 + f), w * (1 - f), w * (1 + f)], cut=cut, bulge=s.bulge)

    def ring(s, L, B, R, T, vl=None, vr=None, hb=None, ht=None, belly=1, ko=.585, ki=.6):
        """Bowl: an oval whose weight sits in the lower right."""
        vl = vl or s.V
        vr = vr or s.V
        hb = hb or s.H
        ht = ht or s.H
        t = s.p(.035, .015) * belly
        o = egg(L, B, R, T, top=.5 - t * .5, right=.5 - t, bot=.5 + t * .6, left=.5 + t * .4,
                ktl=ko - t * .6, kbr=ko + t * 1.1, ktr=ko, kbl=ko)
        i = egg(L + vl, B + hb, R - vr, T - ht, top=.5 + t * .4, right=.5 - t * .3, bot=.5 - t * .4, left=.5 + t * .3,
                ktl=ki, kbr=ki - t * .3, ktr=ki, kbl=ki)
        return o, i

    def post(s, x, lo=None, hi=None, w=None, y0=0, y1=None):
        """Upright drawn at full height, then shortened so that its end hides inside another mark."""
        g_ = s.stem(x, y0, s.C if y1 is None else y1, w)
        return g_.intersection(box(-999, -999 if lo is None else lo, 2999, 2999 if hi is None else hi))

    def flush(s, mark, post, left=True):
        """Trim a mark so that it does not stick out past the side of a post."""
        b_ = bbox(post)
        pts = []
        y = b_[1] + 36
        while y < b_[3] - 36:
            c = post.intersection(box(-3000, y - .5, 3000, y + .5)).bounds
            pts.append((c[0] if left else c[2], y))
            y += 6
        far = -3000 if left else 3000
        (xa, ya), (xb, yb) = pts[0], pts[5]
        (xc, yc), (xd, yd) = pts[-1], pts[-6]
        pts = [(xa + (xa - xb) / (ya - yb) * -160, ya - 160)] + pts + [(xc + (xc - xd) / (yc - yd) * 160, yc + 160)]
        return mark.difference(Polygon([(far, pts[0][1])] + pts + [(far, pts[-1][1])]).buffer(0))

    def under(s, mark, x, y, a):
        """Keep what lies under the line through (x, y) at angle a."""
        d = math.tan(math.radians(a))
        return mark.intersection(Polygon([(-999, y + (-999 - x) * d), (2999, y + (2999 - x) * d), (2999, -999), (-999, -999)]))

    def arm(s, x0, x1, y0, y1, h0, h1=None, c1=None, c0=90, hm=None, sag=0):
        """Level stroke from centre height y0 to y1, pressed harder where it ends."""
        h1 = h1 or h0
        a = math.degrees(math.atan2(y1 - y0, x1 - x0))
        xm = x0 + (x1 - x0) * .45
        return s.B.stroke([N(x0, y0, a - sag), N(xm, y0 + (y1 - y0) * .45 - sag * 1.2, a), N(x1, y1, a + sag)],
                          fixed=[h0, hm or (h0 * .7 + min(h0, h1) * .3) * s.p(.97, 1), h1], cut=(c0, c1 or s.p(77, 86)), bulge=s.bulge)

    def lobe(s, y0, y1, R, v, ht, hb, xc=None, xi=None, mid=.5, k=.57, ki=None, x=None, dip=None):
        """Half bowl against a stem. Its left end is the stem's left edge. Returns outer and counter."""
        x = -40 if x is None else x
        w = R - x
        dip = s.p(12, 0) if dip is None else dip
        ym = y0 + (y1 - y0) * mid
        xc = x + w * (xc or .5)
        o = blob(N(x, y1 - dip * 1.2, s.p(184, 180), 270, line=True), N(x, y0, 270, s.p(1, 0), k=.5), N(xc + s.p(14, 0), y0, 0, k=k + s.p(.03, 0)),
                 N(R, ym, 90, k=k), N(xc, y1, s.p(181, 180), k=.5))
        iy0, iy1, iR, ix = y0 + hb, y1 - ht, R - v, s.V - s.fx - 6
        xi = ix + (iR - ix) * (xi or s.p(.3, .42))
        ki = ki or k
        i = blob(N(ix, iy1 - dip * .7, s.p(184, 180), 270, line=True), N(ix, iy0 + dip * .1, 270, s.p(1, 0), k=.5), N(xi, iy0, 0, k=ki),
                 N(iR, iy0 + (iy1 - iy0) * (mid + .01), 90, k=ki), N(xi, iy1, 180, k=.5))
        return o, i

    def dab(s, cx, cy, d, a=-14):
        """The painter's dot: one press of the brush."""
        q = s.p(.64, .62)
        e = egg(cx - d * .52, cy - d * .47, cx + d * .52, cy + d * .47, k=q)
        return rot(e, s.p(a, 0), origin=(cx, cy))

    def comma(s, cx, cy, d):
        q = lambda x, y, *a, **kw: N(cx + x * d, cy + y * d, *a, **kw)
        return blob(q(.0, .48, 180, k=.62), q(-.52, .02, 270, k=.6), q(-.10, -.42, 352, 285, k=.55), q(-.38, -.93, 222, 322, line=True),
                    q(-.27, -1.07, 322, 22, k=.6), q(.54, -.04, 92, k=.6))


def fillet(gm, r):
    """Fill inner corners the way wet paint does."""
    return gm.buffer(r, quad_segs=24).buffer(-r, quad_segs=24)


# ================================================================ capitals

@g('A')
def A(s):
    p, C = s.p, s.C
    w0, w1 = p(142, 108), p(206, 124)
    W = p(742, 690)
    ax = W * .5
    R = s.leg((W - w1 * .56, 0), (ax + p(14, 34), C), w1, (s.bc, s.tc), bend=p(9, 0))
    L = s.leg((w0 * .56, 0), (ax - p(4, 34), C + p(50, 0)), w0, (s.bc, s.tc), bend=p(-7, 0))
    L = s.under(L, ax + p(14, 34), C + p(3, 0), s.tc)
    y = p(172, 208)
    return U(L, R, s.arm(W * .2, W * .78, y - p(8, 0), y + p(10, 0), p(102, 88), c0=90, c1=90))


@g('B')
def B(s):
    p, C = s.p, s.C
    h = p(122, 95)
    m = p(408, 400)
    st = s.stem(0, 0, C)
    o1, i1 = s.lobe(m - h * .5, C, p(530, 512), p(186, 122), h, h * .9, xc=.52, mid=.52, ki=.6)
    o2, i2 = s.lobe(0, m + h * .5, p(592, 560), p(206, 128), h * .9, h * 1.04, xc=.5, mid=.47, ki=.6, dip=0)
    o = s.flush(U(o1, o2), st)
    return U(o.difference(U(i1, i2)), s.post(0, 40, C - 60))


@g('C')
def C_(s, W=None):
    p, C, O = s.p, s.C, s.O
    h, v = s.H, s.V
    W = W or p(604, 622)
    return s.B.stroke([N(W - p(82, 58), p(556, 588), p(110, 122)), N(W * .54, C + O - h / 2, 180, k=.57), N(v / 2, C * .5, 270, k=.6),
                       N(W * .55, -O + h * .53, 0, k=.56), N(W - p(52, 38), p(188, 150), p(56, 50))],
                      w=[p(.98, .98), 1, 1.02, p(1.06, 1), p(.88, .98)], cut=(p(22, 32), p(-36, -40)), bulge=s.bulge)


@g('D')
def D_(s):
    p, C = s.p, s.C
    o, i = s.lobe(0, C, p(656, 644), p(210, 128), p(130, 100), p(142, 100), xc=p(.42, .42), mid=p(.47, .5), k=.6)
    return U(s.flush(o, s.stem(0, 0, C)).difference(i), s.post(0, 40, C - 60))


@g('E')
def E(s):
    p, C = s.p, s.C
    W = p(512, 496)
    h = p(134, 100)
    st = s.stem(0, 0, C)
    arms = U(s.arm(-40, W - p(6, 14), C - h / 2 - p(12, 0), C - h / 2 + p(6, 0), h, p(158, 102)), s.arm(-40, W, h / 2 - p(4, 0), h / 2 + p(14, 0), h, p(166, 102)))
    return U(s.post(0, 50, C - 50), s.flush(arms, st), s.arm(60, W - p(66, 52), p(386, 392), p(400, 392), p(116, 94), p(134, 96)))


@g('F')
def F(s):
    p, C = s.p, s.C
    W = p(506, 482)
    h = p(136, 100)
    top = s.arm(-40, W, C - h / 2 - p(12, 0), C - h / 2 + p(8, 0), h, p(164, 102))
    return U(s.post(0, None, C - 50), s.flush(top, s.stem(0, 0, C)), s.arm(60, W - p(56, 46), p(352, 368), p(370, 368), p(122, 94), p(142, 96)))


@g('G')
def G(s):
    p, C, O = s.p, s.C, s.O
    W = p(668, 676)
    v, h = s.V, s.H
    v1 = p(190, 122)
    t = p(372, 376)
    c = s.B.stroke([N(W - p(108, 80), p(576, 602), p(116, 126)), N(W * .52, C + O - h / 2, 180, k=.57), N(v / 2, C * .5, 270, k=.6),
                    N(W * p(.5, .51), -O + h * .52, 0, k=.6), N(W - v1 / 2, p(214, 230), 90), N(W - v1 / 2, t - 50, 90)],
                   fixed=[p(176, 114), h, v * 1.02, h * 1.04, v1, v1], cut=(p(22, 32), 0), bulge=s.bulge)
    b = s.arm(W * p(.52, .54), W + p(38, 0), t - p(62, 47), t - p(46, 47), p(108, 94), p(124, 94), c0=p(80, 90), c1=p(80, 90))
    return U(c, b)


@g('H')
def H(s):
    p, C = s.p, s.C
    W = p(666, 642)
    return U(s.stem(0, 0, C), s.stem(W - s.V, 0, C), s.arm(60, W - 60, p(372, 388), p(392, 388), p(126, 96), c1=90))


@g('I')
def I(s):
    return s.stem(0, 0, s.C, s.V * 1.02)


@g('J')
def J(s):
    p, C, O = s.p, s.C, s.O
    W = p(492, 468)
    x = W - s.V / 2
    return s.B.stroke([N(x, C, 270), N(x, p(270, 260), 270, k=.6), N(W * p(.45, .44), -O + s.H * .53, 180, k=.56), N(p(52, 44), p(178, 160), p(122, 128))],
                      w=[1.05, .97, 1.04, .9], cut=(s.tc, p(20, 34)), bulge=s.bulge)


@g('K')
def K(s):
    p, C = s.p, s.C
    W = p(686, 632)
    arm = s.leg((s.V * .7, p(262, 276)), (W - p(140, 92), C), p(158, 114), (None, p(4, 0)), bend=p(-10, 0))
    lg = s.B.stroke([N(p(300, 236), p(440, 430), p(-62, -52)), N(W - p(94, 64), 0, p(-50, -53))],
                    fixed=[p(170, 116), p(214, 126)], cut=(None, p(2, 0)), bulge=s.bulge)
    return U(s.stem(0, 0, C), arm, lg)


@g('L')
def L(s):
    p = s.p
    W = p(486, 470)
    h = p(138, 100)
    return U(s.post(0, 50), s.flush(s.arm(-40, W, h / 2 - p(4, 0), h / 2 + p(18, 0), h, p(178, 104)), s.stem(0, 0, s.C)))


@g('M')
def M(s):
    p, C = s.p, s.C
    W = p(858, 792)
    v0, v1 = p(146, 112), p(202, 122)
    sp = p(30, 14)
    m = p(100, 150)
    cx = W / 2 - p(22, 0)
    Lf = s.leg((v0 * .52, 0), (v0 * .52 + sp, C - p(3, 0)), v0, (s.bc, s.tc))
    Rf = s.leg((W - v1 * .53, 0), (W - v1 * .53 - sp, C), v1, (s.bc, s.tc))
    d1 = s.leg((p(116, 80), C + p(2, 0)), (cx + p(2, 0), m), p(196, 120), (s.tc, 0))
    d2 = s.leg((W - v1 * .62 - sp, C + 40), (cx + p(43, 6), m + 4), p(134, 108), (s.tc, 0))
    d2 = s.under(d2, W - v1 * .53 - sp, C + p(2, 0), s.tc)
    return U(Lf, Rf, s.flush(d1, Lf), s.flush(d2, Rf, False))


@g('N')
def N_(s):
    p, C = s.p, s.C
    W = p(690, 660)
    v = p(150, 116)
    a_ = s.stem(0, 0, C - (p(104, 66) - v / 2) * math.tan(math.radians(s.tc)) - p(1, 0), v)
    b_ = s.stem(W - v, 0, C, v)
    dg = s.leg((p(104, 66), C), (W - p(92, 66), 0), p(206, 130), (s.tc, s.bc))
    return U(a_, b_, s.flush(s.flush(dg, a_), b_, False))


@g('O')
def O_(s):
    p, C, O = s.p, s.C, s.O
    o, i = s.ring(0, -O, p(698, 716), C + O, ko=.59, ki=.6)
    return o.difference(i)


@g('P')
def P(s):
    p, C = s.p, s.C
    h = p(126, 97)
    o, i = s.lobe(p(238, 262), C, p(586, 560), p(204, 126), h, h, xc=.5, mid=p(.48, .5), k=.58)
    return U(s.flush(o, s.stem(0, 0, C)).difference(i), s.post(0, None, C - 60))


@g('Q')
def Q(s):
    p = s.p
    t = s.B.stroke([N(p(398, 392), p(178, 176), p(-36, -46)), N(p(520, 534), p(70, 54), p(-42, -44)), N(p(742, 712), p(-66, -72), p(-22, -38))],
                   fixed=[p(116, 96), p(150, 110), p(136, 102)], cut=(None, p(66, 56)), bulge=s.bulge)
    return U(O_(s), t)


@g('R')
def R(s):
    p, C = s.p, s.C
    h = p(124, 97)
    o, i = s.lobe(p(282, 294), C, p(582, 558), p(200, 124), h, h * .95, xc=.5, mid=p(.48, .5), k=.58)
    lg = s.B.stroke([N(p(326, 306), p(372, 370), p(-66, -58)), N(p(572, 532), 0, p(-50, -58))],
                    fixed=[p(178, 118), p(214, 126)], cut=(None, p(2, 0)), bulge=s.bulge)
    return U(s.flush(o, s.stem(0, 0, C)).difference(i), s.post(0, None, C - 60), lg)


@g('S')
def S(s):
    p, C, O = s.p, s.C, s.O
    W = p(588, 578)
    h, v = s.H, s.V
    a_ = v * p(.5, .52)
    return s.B.stroke([N(W - p(84, 68), p(580, 608), p(122, 130)), N(W * p(.53, .52), C + O - h / 2, 180, k=.57), N(a_, p(550, 553), 270, h=p(170, 180)),
                       N(W - a_, p(212, 208), 270, k=.59), N(W * p(.47, .48), -O + h * .52, 180, k=.57), N(p(56, 44), p(166, 146), p(126, 132))],
                      w=[p(.9, .96), p(.96, 1), p(.88, .98), p(.93, 1), 1.02, p(.92, .96)],
                      cut=(p(18, 38), p(12, 34)), bulge=s.bulge, inner=p(56, 34))


@g('T')
def T(s):
    p, C = s.p, s.C
    W = p(632, 602)
    h = p(134, 100)
    b = s.B.stroke([N(0, C - h / 2 - p(14, 0), p(1, 0)), N(W * .5, C - h / 2 - p(6, 0), p(1, 0)), N(W, C - h / 2 + p(10, 0), p(4, 0))], fixed=[h * p(1.2, 1.02), h, h * p(1.2, 1.02)],
                   cut=(p(78, 90), p(76, 90)), bulge=s.bulge)
    return U(s.stem(W / 2 - s.V / 2, 0, C - 50), b)


@g('U')
def U_(s):
    p, C, O = s.p, s.C, s.O
    W = p(660, 640)
    v, v1 = s.V, p(168, 118)
    return s.B.stroke([N(v / 2, C, 270), N(v / 2, p(285, 280), 270, k=.6), N(W * p(.5, .5), -O + s.H * .53, 0, k=.6), N(W - v1 / 2, p(285, 280), 90), N(W - v1 / 2, C, 90)],
                      fixed=[v * 1.05, v * .98, s.H * 1.06, v1 * .97, v1 * 1.06], cut=(s.tc, s.tc), bulge=s.bulge)


@g('V')
def V(s):
    p, C = s.p, s.C
    W = p(716, 668)
    w0, w1 = p(208, 124), p(140, 108)
    ax = W * .5
    return U(s.leg((w0 * .56, C), (ax - p(10, 34), 0), w0, (s.tc, s.bc), bend=p(-8, 0)), s.leg((W - w1 * .57, C), (ax + p(40, 32), 0), w1, (s.tc, s.bc), bend=p(6, 0)))


@g('W')
def W_(s):
    p, C = s.p, s.C
    W = p(1010, 968)
    w0, w1 = p(196, 118), p(132, 104)
    a, b = W * .285, W * .7
    m = W * .5
    t = p(640, 750)
    return U(s.leg((w0 * .56, C), (a - p(2, 26), 0), w0, (s.tc, s.bc), bend=p(-6, 0)), s.under(s.leg((m - p(26, 10), t + p(20, 20)), (a + p(46, 28), 0), w1, (s.tc, s.bc)), m + p(2, -6), t + p(3, 0), s.tc),
             s.leg((m + p(2, -6), t), (b - p(6, 26), 0), w0, (s.tc, s.bc)), s.leg((W - w1 * .57, C), (b + p(42, 28), 0), w1, (s.tc, s.bc), bend=p(6, 0)))


@g('X')
def X_(s):
    p, C = s.p, s.C
    W = p(714, 660)
    return U(s.leg((p(130, 80), C), (W - p(118, 74), 0), p(210, 126), (s.tc, s.bc)), s.leg((W - p(108, 90), C), (p(92, 72), 0), p(146, 112), (s.tc, s.bc)))


@g('Y')
def Y(s):
    p, C = s.p, s.C
    W = p(696, 640)
    m = W * p(.5, .5)
    y = p(330, 330)
    return U(s.stem(m - s.V / 2, 0, y), s.leg((p(116, 72), C), (m - p(4, 4), y - 40), p(202, 124), (s.tc, None), bend=p(-6, 0)),
             s.leg((W - p(82, 66), C), (m + p(30, 8), y - 30), p(142, 112), (s.tc, None), bend=p(6, 0)))


@g('Z')
def Z(s):
    p, C = s.p, s.C
    W = p(608, 588)
    h = p(136, 100)
    x1, y1, x0, y0 = W - p(16, 6), C - h, p(4, 0), h
    d, e_ = p(236, 156), p(4, 0)
    top = s.arm(p(16, 14), W - p(12, 6), C - h / 2 - p(14, 0), C - h / 2 + p(4, 0), h * p(1.14, 1), h, c0=p(78, 90), c1=90)
    bot = s.arm(p(2, 0), W, h / 2 - p(2, 0), h / 2 + p(16, 0), h, p(172, 102), c0=90)
    return U(top, bot, poly((x1 + e_, y1 + 30), (x1 + e_, y1 + p(6, 0)), (x0 + d, y0 - 10), (x0 + d, y0 - 30), (x0 - e_ / 2, y0 - 30), (x0 - e_ / 2, y0 - e_ / 2), (x1 - d, y1 + 10), (x1 - d, y1 + 40)))


# ================================================================ small letters

def bowl(s, W, near, y0=None, y1=None, hb=None, ht=None):
    """Round of b d p q g: it leaves the stem thin and swells away from it."""
    p = s.p
    y0 = -s.O if y0 is None else y0
    y1 = s.X + s.O if y1 is None else y1
    hb, ht = hb or s.hh * 1.03, ht or s.hh
    n = p(66, 34)
    q = p(.6, .57)
    kn = p(.54, .54)
    kf = .6
    if near == 'l':
        o = egg(n, y0, W, y1, top=q, bot=q + .01, left=.5, right=.48, ktl=kn, kbl=kn, ktr=kf, kbr=kf + p(.02, 0))
        i = egg(s.v - p(8, 6), y0 + hb, W - s.v, y1 - ht, top=p(.56, .54), bot=p(.56, .54), left=.5, right=.49, k=.6)
    else:
        o = egg(0, y0, W - n, y1, top=1 - q, bot=1 - q + .02, left=.5, right=.5, ktr=kn, kbr=kn, ktl=kf, kbl=kf)
        i = egg(s.v, y0 + hb, W - s.v + p(8, 6), y1 - ht, top=p(.44, .46), bot=p(.46, .46), left=.51, right=.5, k=.6)
    return o.difference(i)


@g('a')
def a(s):
    p, X, O = s.p, s.X, s.O
    W = p(530, 502)
    v, h = s.v, s.hh
    arch = s.b.stroke([N(p(78, 60), p(430, 438), p(58, 56)), N(W * .47, X + O - h / 2, 0, k=.57), N(W - v / 2, p(330, 340), 270, k=.6), N(W - v / 2, 0, 270)],
                      w=[p(.94, .98), 1, 1, p(1.05, 1.02)], cut=(p(-26, -30), s.bc), bulge=s.bulge)
    y1 = p(344, 340)
    o = egg(0, -O, p(W * .84, W * .88), y1, top=.62, left=.48, bot=.4, right=.45, k=.59, kbr=.5)
    i = egg(v * p(.94, 1), p(100, 82), W - v + p(20, 20), y1 - p(92, 80), top=.66, bot=.42, left=.5, right=.5, k=.58)
    return U(arch, o.difference(i))


@g('b')
def b(s):
    p = s.p
    foot = poly((s.v * .5, p(-2, 0)), (p(372, 330), -s.O), (p(372, 330), 90), (s.v * .5, 90))
    return U(s.stem(0, 0, s.ASC, s.v), bowl(s, p(566, 552), 'l'), foot)


@g('c')
def c(s):
    p, X, O = s.p, s.X, s.O
    W = p(480, 484)
    v, h = s.v, s.hh
    return s.b.stroke([N(W - p(76, 50), p(396, 430), p(112, 126)), N(W * .54, X + O - h / 2, 180, k=.57), N(v / 2, X * .5, 270, k=.6),
                       N(W * .55, -O + h * .53, 0, k=.56), N(W - p(46, 34), p(148, 122), p(56, 50))],
                      w=[p(.96, .98), 1, 1.0, p(1.05, 1), p(.88, .98)], cut=(p(18, 30), p(-36, -40)), bulge=s.bulge)


@g('d')
def d(s):
    W = s.p(566, 552)
    return U(s.stem(W - s.v, 0, s.ASC, s.v), bowl(s, W, 'r'))


@g('e')
def e(s):
    p, X, O = s.p, s.X, s.O
    W = p(546, 536)
    v, h = s.v, p(114, 92)
    ym = p(262, 274)
    hb = p(88, 80)
    r_ = p(6, 0)
    lo, hi = ym - hb / 2, ym + hb / 2
    st = s.b.stroke([N(W - v * .48, lo + 14, p(88, 90)), N(W * .5, X + O - h / 2, 180, k=.58), N(v / 2, X * .5, 270, k=.6),
                     N(W * .54, -O + h * .54, 0, k=.56), N(W - p(50, 44), p(124, 118), p(46, 46))],
                    fixed=[p(170, 116), h * p(1.05, 1.02), v, p(130, 94), p(140, 104)], cut=(0, p(-42, -42)), bulge=0, inner=p(12, 20))
    xr = bbox(st.intersection(box(W * .7, lo + 14, W + 50, lo + 22)))[2]
    return U(st, poly((v * .5, lo - r_), (xr - .5, lo + r_), (xr - .5, lo + 20), (W - v * .5, hi + r_), (v * .5, hi - r_)))


@g('f')
def f(s):
    p = s.p
    A = s.ASC
    v, h = s.v, s.hh
    x = p(66, 60)
    W = p(398, 364)
    st = s.b.stroke([N(x + v / 2, 0, 90), N(x + v / 2, A * .68, 90, k=.6), N(W - p(66, 60), A - h / 2 + p(2, 4), p(2, 0))], w=[1.05, .97, p(1.14, 1)],
                    cut=(s.bc, p(76, 82)), bulge=s.bulge)
    return U(st, s.arm(0, W - p(16, 8), s.X - h * .5 - p(6, 0), s.X - h * .5 + p(6, 0), h * .96, h * p(1.08, 1), c0=p(80, 90)))


@g('g')
def g_(s):
    p, X = s.p, s.X
    W = p(566, 548)
    v, h = s.v, s.hh
    bw = bowl(s, W, 'r', y0=p(34, 0), hb=p(112, 94))
    tail = s.b.stroke([N(W - v / 2, X, 270), N(W - v / 2, p(40, 0), 270, k=.6), N(W * .46, s.DESC + h / 2, 180, k=.57), N(p(66, 64), p(-122, -116), p(152, 146))],
                      w=[1.04, .98, 1.02, p(.94, .98)], cut=(s.tc, p(64, 64)), bulge=s.bulge)
    return U(bw, tail)


def arch(s, x0, x1, y0=0, v=None):
    """The arch of n h m: leaves the stem thin, swells over the shoulder."""
    p, X, O = s.p, s.X, s.O
    v = v or s.v
    h = s.hh
    xs = x0 + v * p(.7, .66)
    xt = (x0 + x1) / 2 + v * p(.26, .22)
    return s.b.stroke([N(xs, X * p(.56, .6), 72), N(xt, X + O - h * .53, 0, k=.58), N(x1 - v / 2, X * p(.58, .6), 270, k=.62), N(x1 - v / 2, y0, 270)],
                      fixed=[v * p(.5, .58), h * p(1.06, 1.03), v * .98, v * p(1.05, 1.02)], cut=(None, s.bc), bulge=s.bulge)


@g('h')
def h(s):
    return U(s.stem(0, 0, s.ASC, s.v), arch(s, 0, s.p(552, 528)))


@g('dotlessi')
def dotlessi(s):
    return s.stem(0, 0, s.X, s.v)


def idot(s, x, d=None):
    p = s.p
    d = d or p(204, 142)
    return s.dab(x, s.X + p(44, 66) + d * .47, d)


@g('i')
def i(s):
    return U(dotlessi(s), idot(s, s.v / 2 + s.p(4, 0)))


@g('dotlessj')
def dotlessj(s):
    p = s.p
    v, h = s.v, s.hh
    x = p(136, 128) + v / 2
    return s.b.stroke([N(x, s.X, 270), N(x, p(30, 0), 270, k=.6), N(p(24, 22), s.DESC + h / 2 + 2, p(184, 180))], w=[1.04, .97, p(1.1, 1)], cut=(s.tc, p(76, 82)), bulge=s.bulge)


@g('j')
def j(s):
    return U(dotlessj(s), idot(s, s.p(136, 128) + s.v / 2 + s.p(4, 0)))


@g('k')
def k(s):
    p, X = s.p, s.X
    W = p(584, 526)
    arm = s.leg((s.v * .7, p(176, 196)), (W - p(128, 86), X), p(144, 106), (None, p(4, 0)), bend=p(-6, 0))
    lg = s.B.stroke([N(p(262, 208), p(322, 310), p(-60, -52)), N(W - p(88, 64), 0, p(-49, -53))],
                    fixed=[p(150, 108), p(192, 118)], cut=(None, p(2, 0)), bulge=s.bulge)
    return U(s.stem(0, 0, s.ASC, s.v), arm, lg)


@g('l')
def l(s):
    p = s.p
    v, h = s.v, s.hh
    return s.b.stroke([N(v / 2, s.ASC, 270), N(v / 2, p(210, 170), 270, k=.6), N(p(262, 214), h / 2 + p(2, -2), p(8, 0))], w=[1.05, .97, p(1.12, 1)], cut=(s.tc, p(74, 82)), bulge=s.bulge)


@g('m')
def m(s):
    p = s.p
    v = p(172, 113)
    W1 = p(492, 468)
    W2 = p(812, 824)
    return U(s.stem(0, 0, s.X, v), arch(s, 0, W1, v=v), arch(s, W1 - v, W2, v=v))


@g('n')
def n(s):
    return U(s.stem(0, 0, s.X, s.v), arch(s, 0, s.p(552, 528)))


@g('o')
def o(s):
    a, b = s.ring(0, -s.O, s.p(556, 562), s.X + s.O, s.v, s.v, s.hh, s.hh, ko=.585, ki=.6)
    return a.difference(b)


@g('p')
def p_(s):
    return U(s.stem(0, s.DESC, s.X, s.v), bowl(s, s.p(566, 552), 'l'))


@g('q')
def q(s):
    W = s.p(566, 552)
    return U(s.stem(W - s.v, s.DESC, s.X, s.v), bowl(s, W, 'r'))


@g('r')
def r(s):
    p, X, O = s.p, s.X, s.O
    W = p(420, 364)
    h, v = s.hh, s.v
    arm = s.b.stroke([N(v * p(.7, .66), X * .5, 76), N(p(290, 240), X + O - h * .56, p(2, 0), k=.58), N(W - p(30, 22), X - p(70, 48), p(-28, -16))], fixed=[v * .5, h * 1.04, h * p(1.22, 1.04)],
                     cut=(None, p(64, 74)), bulge=s.bulge)
    return U(s.stem(0, 0, X, v), arm)


@g('s')
def s_(s):
    p, X, O = s.p, s.X, s.O
    W = p(478, 460)
    h, v = s.hh, s.v
    a_ = v * p(.46, .5)
    return s.b.stroke([N(W - p(72, 54), p(432, 446), p(126, 136)), N(W * p(.52, .52), X + O - h / 2, 180, k=.57), N(a_, p(414, 417), 270, h=p(128, 134)),
                       N(W - a_, p(156, 154), 270, k=.58), N(W * p(.47, .48), -O + h * .52, 180, k=.57), N(p(46, 38), p(126, 112), p(134, 140))],
                      w=[p(.9, .96), p(.94, .98), p(.8, .95), p(.86, .97), .98, p(.92, .96)],
                      cut=(p(24, 42), p(18, 40)), bulge=s.bulge, inner=p(34, 30))


@g('t')
def t(s):
    p = s.p
    v, h = s.v, s.hh
    x = p(72, 66)
    W = p(406, 366)
    st = s.b.stroke([N(x + v / 2, p(712, 716), 270), N(x + v / 2, p(210, 178), 270, k=.6), N(W - p(36, 26), h / 2 - p(4, 4), p(10, 4))], w=[1.04, .97, p(1.12, 1)], cut=(p(16, 14), p(72, 80)), bulge=s.bulge)
    return U(st, s.arm(0, W - p(8, 4), s.X - h * .5 - p(6, 0), s.X - h * .5 + p(6, 0), h * .96, h * p(1.08, 1), c0=p(80, 90)))


@g('u')
def u(s):
    p, O = s.p, s.O
    W = p(552, 528)
    v, h = s.v, s.hh
    a = s.b.stroke([N(v / 2, s.X, 270), N(v / 2, p(226, 224), 270, k=.62), N(W / 2 - v * p(.26, .22), -O + h * .53, 0, k=.58), N(W - v * p(.7, .66), s.X * p(.44, .4), 72)],
                   fixed=[v * 1.05, v * .98, h * p(1.06, 1.03), v * p(.5, .58)], cut=(s.tc, None), bulge=s.bulge)
    return U(a, s.stem(W - v, 0, s.X, v))


@g('v')
def v(s):
    p, X = s.p, s.X
    W = p(576, 536)
    w0, w1 = p(186, 118), p(134, 104)
    m = W / 2
    return U(s.leg((w0 * .58, X), (m - p(8, 28), 0), w0, (s.tc, s.bc), bend=p(-5, 0)), s.leg((W - w1 * .6, X), (m + p(36, 28), 0), w1, (s.tc, s.bc), bend=p(4, 0)))


@g('w')
def w(s):
    p, X = s.p, s.X
    W = p(846, 796)
    w0, w1 = p(176, 111), p(124, 100)
    a, b, m = W * .285, W * .7, W * .5
    tt = p(490, 562)
    return U(s.leg((w0 * .58, X), (a - p(2, 22), 0), w0, (s.tc, s.bc), bend=p(-4, 0)), s.under(s.leg((m - p(22, 8), tt + p(20, 20)), (a + p(38, 24), 0), w1, (s.tc, s.bc)), m + p(2, -4), tt + p(3, 0), s.tc),
             s.leg((m + p(2, -4), tt), (b - p(4, 22), 0), w0, (s.tc, s.bc)), s.leg((W - w1 * .6, X), (b + p(36, 24), 0), w1, (s.tc, s.bc), bend=p(4, 0)))


@g('x')
def x(s):
    p, X = s.p, s.X
    W = p(586, 526)
    return U(s.leg((p(118, 76), X), (W - p(108, 72), 0), p(188, 119), (s.tc, s.bc)), s.leg((W - p(98, 80), X), (p(84, 68), 0), p(136, 106), (s.tc, s.bc)))


@g('y')
def y(s):
    p, X = s.p, s.X
    W = p(580, 536)
    w0, w1 = p(186, 118), p(136, 106)
    m = W / 2
    tail = s.B.stroke([N(W - w1 * .58, X, 249), N(m + p(34, 14), p(40, 40), p(247, 247)), N(p(84, 76), s.DESC + p(62, 52), p(188, 188))],
                      fixed=[w1 * 1.05, w1 * p(1.04, 1), p(142, 98)], cut=(s.tc, p(72, 76)), bulge=s.bulge)
    return U(s.leg((w0 * .58, X), (m + p(24, 8), p(20, 24)), w0, (s.tc, None), bend=p(-4, 0)), tail)


@g('z')
def z(s):
    p, X = s.p, s.X
    W = p(494, 470)
    h = p(120, 94)
    x1, y1, x0, y0 = W - p(14, 4), X - h, p(4, 0), h
    d, e_ = p(206, 142), p(4, 0)
    top = s.arm(p(14, 12), W - p(10, 4), X - h / 2 - p(10, 0), X - h / 2 + p(4, 0), h * p(1.12, 1), h, c0=p(78, 90), c1=90)
    bot = s.arm(p(2, 0), W, h / 2 - p(2, 0), h / 2 + p(12, 0), h, p(146, 96), c0=90)
    return U(top, bot, poly((x1 + e_, y1 + 30), (x1 + e_, y1 + p(4, 0)), (x0 + d, y0 - 10), (x0 + d, y0 - 30), (x0 - e_ / 2, y0 - 30), (x0 - e_ / 2, y0 - e_ / 2), (x1 - d, y1 + 10), (x1 - d, y1 + 40)))


# ================================================================ figures

@g('zero')
def zero(s):
    p, C, O = s.p, s.C, s.O
    o, i = s.ring(0, -O, p(576, 552), C + O, vl=p(192, 122), vr=p(200, 126), hb=p(132, 100), ht=p(126, 100), ko=p(.62, .6), ki=p(.62, .62))
    return o.difference(i)


@g('one')
def one(s):
    p, C = s.p, s.C
    x0, x1 = p(180, 160), p(392, 284)
    f_ = p(7, 1)
    bd = blob(N(x1, C + p(12, 0), 184, 186, k=.5), N(x1 - p(136, 74), C - p(6, 0), p(190, 180), p(222, 222), k=.55), N(p(14, 36), p(600, 612), p(202, 206), p(285, 290), line=True),
              N(p(52, 76), p(458, 510), p(285, 290), p(18, 24), k=.5), N(x0, p(520, 566), p(34, 34), 270, line=True), N(x0 - f_, 40, 270, 0, line=True), N(x1 + f_, 40, 0, 90, line=True))
    ft = s.B.stroke([N(p(16, 28), p(64, 50), p(3, 0)), N(p(276, 230), p(62, 50), 0), N(p(544, 446), p(80, 50), p(5, 0))], fixed=[p(146, 100), p(122, 98), p(160, 101)], cut=(p(78, 90), p(76, 88)), bulge=s.bulge)
    return U(bd, ft)


@g('two')
def two(s):
    p, C, O = s.p, s.C, s.O
    W = p(560, 518)
    h = p(140, 102)
    top = s.B.stroke([N(p(84, 56), p(516, 556), p(70, 66)), N(W * .47, C + O - h / 2, 0, k=.57), N(W - p(120, 72), p(530, 544), 270, k=.6),
                      N(p(286, 266), p(244, 250), p(224, 224)), N(p(120, 74), p(70, 60), p(226, 222))],
                     w=[p(.92, .98), p(.97, 1), p(.98, 1), p(.9, .98), p(.8, .94)], cut=(p(-24, -26), 0), bulge=s.bulge)
    base = s.B.stroke([N(p(10, 6), p(66, 50), p(16, 0)), N(W * p(.42, .5), p(74, 50), p(-4, 0)), N(W, p(94, 50), p(16, 0))], fixed=[h * p(.96, .98), h * p(.98, .98), h * p(1.24, 1.0)], cut=(90, p(74, 88)), bulge=s.bulge)
    return U(top.intersection(box(p(4, 7), 0, 900, 900)), base)


@g('three')
def three(s):
    p, C, O = s.p, s.C, s.O
    W = p(558, 526)
    h = p(130, 100)
    m = p(408, 400)
    a = s.B.stroke([N(p(66, 50), p(594, 612), p(56, 48)), N(W * .46, C + O - h / 2, 0, k=.57), N(W - p(136, 90), p(572, 566), 270, k=.6), N(p(210, 216), m, 180, k=.54)],
                   w=[p(.88, .96), 1, p(.88, .97), p(.84, .92)], cut=(p(-24, -34), 84), bulge=s.bulge)
    b_ = s.B.stroke([N(p(210, 216), m, 0), N(W - p(100, 62), p(214, 212), 270, k=.6), N(W * .46, -O + h * .53, 180, k=.58), N(p(52, 40), p(166, 146), p(128, 132))],
                    w=[p(.84, .92), .98, 1.04, p(.9, .96)], cut=(84, p(12, 34)), bulge=s.bulge)
    return U(a, b_)


@g('four')
def four(s):
    p, C = s.p, s.C
    W = p(600, 566)
    w = p(188, 122)
    x = p(318, 334)
    y = p(200, 208)
    h = p(120, 98)
    xs = p(-2, 0)
    dg = blob(N(x + w * .7, C + p(20, 0), 186, 186, line=True), N(x - p(22, 22), C + p(10, 0), p(186, 183), p(243, 238.3), k=.5), N(xs, y + p(64, 49), p(231, 238.3), 270, line=True),
              N(xs, y, 270, 0, line=True), N(xs + p(166, 130), y, 0, p(58, 59.9), k=.5), N(x + p(30, 6), p(576, 570), p(69, 59.9), 30, line=True))
    dg = s.under(dg, x + w / 2, C + p(1, 0), s.tc)
    st = s.stem(x, 0, C, w)
    br = s.arm(xs, W, y - p(8, 0), y + p(10, 0), h, p(142, 98), c1=p(78, 88))
    return U(dg, st, br)


@g('five')
def five(s):
    p, C, O = s.p, s.C, s.O
    W = p(570, 534)
    h = p(136, 100)
    fl = s.arm(p(80, 78), W - p(24, 36), C - h / 2 - p(12, 0), C - h / 2 + p(8, 0), h, p(168, 102), c0=p(88, 90))
    st = blob(N(p(80, 78), C - 40, 268, 268, line=True), N(p(56, 62), p(330, 348), 268, p(5, 0), line=True), N(p(206, 170), p(343, 348), p(5, 0), 88, line=True), N(p(222, 184), C - 40, 88, 180, line=True))
    bw = blob(N(p(120, 100), p(420, 400), 270, 10, line=True), N(p(196, 160), p(342, 348), p(-40, 30), p(36, 30), k=.55), N(p(282, 272), p(384, 390), 0, k=.56), N(W - p(198, 124), p(226, 224), 270, k=.6), N(W * p(.47, .46), -O + h * p(1.06, 1), 180, k=.56),
              N(p(148, 98), p(188, 180), p(146, 142), p(192, 214), line=True), N(p(4, 6), p(140, 100), p(192, 214), p(-48, -44), k=.5), N(W * p(.48, .47), -O, 0, k=.6), N(W, p(226, 226), 90, k=.6), N(p(330, 296), p(512, 488), 180, k=.54), N(p(160, 140), p(470, 452), p(200, 206), 180, line=True), N(p(120, 100), p(470, 452), 180, 270, line=True))
    return U(fl, st, bw)


def six_shape(s, lean):
    """lean: 1 puts the weight lower right (6), -1 upper left so that it lands lower right when turned into a 9."""
    p, C, O = s.p, s.C, s.O
    W = p(576, 552)
    vl, vr = (p(194, 122), p(200, 126)) if lean > 0 else (p(202, 126), p(190, 122))
    T = p(488, 482)
    h = p(124, 98)
    q = p(.03, .01) * lean
    o = blob(N(p(478, 462), C + p(8, 2), p(190, 188), p(192, 190), k=p(.62, .62)), N(0, p(262, 262), 270, k=.6), N(W * (.5 + q * .5), -O, 0, k=.6 + q), N(W, p(236, 238), 90, k=.59),
             N(W * p(.6, .57), T, 180, k=.52), N(p(218, 172), T - p(56, 66), p(212, 218), p(62, 62), k=.5), N(p(448, 440), p(596, 646), p(14, 10), p(76, 78), line=True))
    i = egg(vl, -O + h * 1.04, W - vr, T - h, top=.52, bot=.5, left=.52, right=.48, k=.6)
    return o.difference(i)


@g('six')
def six(s):
    return six_shape(s, 1)


@g('seven')
def seven(s):
    p, C = s.p, s.C
    W = p(558, 514)
    h = p(138, 102)
    top = s.B.stroke([N(0, C - h * .5 - p(20, 0), p(6, 0)), N(W * .45, C - h * .5 - p(6, 0), p(-3, 0)), N(W, C - h / 2 + p(4, 0), p(6, 0))], fixed=[h * p(1.3, 1.02), h * .97, h * 1.02], cut=(p(78, 88), 90), bulge=s.bulge)
    lg = blob(N(W, C - h * .6, 270, 270, line=True), N(W, C - h - p(2, 4), 270, p(238, 236), k=.6), N(p(332, 258), 0, p(262, 262), p(180, 180), line=True), N(p(112, 136), 0, 180, p(84, 82), k=.6),
              N(W - p(222, 142), C - h * p(1.0, .98), p(52, 54), 90, line=True), N(W - p(222, 142), C - h * .6, 90, 0, line=True))
    return U(top, lg)


@g('eight')
def eight(s):
    p, C, O = s.p, s.C, s.O
    W = p(588, 552)
    m = p(408, 400)
    h = p(120, 96)
    hm = p(112, 92)
    a, b_ = p(36, 26), p(42, 30)      # how far the top lobe steps in
    n_ = p(92, 66)                    # the waist
    o = blob(N(W * .49, C + O, 180, k=.59), N(a, p(578, 580), 270, k=.58), N(n_, m + 6, p(306, 300), p(222, 226), k=.56), N(0, p(208, 208), 270, k=.6), N(W * .51, -O, 0, k=.62), N(W, p(210, 208), 90, k=.57),
             N(W - n_, m + 8, p(134, 132), p(50, 56), k=.56), N(W - b_, p(584, 580), 90, k=.59))
    i1 = egg(p(206, 142), m + hm * .5, W - p(216, 148), C + O - h, k=.6)
    i2 = egg(p(188, 122), -O + h * 1.06, W - p(200, 126), m - hm * .5, k=.6)
    return o.difference(U(i1, i2))


@g('nine')
def nine(s):
    q_ = six_shape(s, -1)
    b = bbox(q_)
    return rot(q_, 180, origin=((b[0] + b[2]) / 2, s.C / 2))


# ================================================================ marks over and under letters

@g('Idotaccent')
def Idot(s):
    p = s.p
    d = p(194, 134)
    return U(I(s), s.dab(s.V * .51 + p(6, 0), s.C + p(30, 48) + d * .47, d))


def dots(s, cx, y, lower):
    p = s.p
    d = p(150, 118) if lower else p(158, 122)
    gap = p(198, 186)
    return U(s.dab(cx - gap / 2, y + d * .47, d), s.dab(cx + gap / 2, y + d * .47 + p(8, 0), d))


def cedilla(s, cx):
    p = s.p
    q = p(1, .78)
    P_ = lambda x, y, *a, **kw: N(cx + x * q, y, *a, **kw)
    return blob(P_(44, 24, 270, 278, k=.5), P_(98, p(-88, -86), 270, k=.6), P_(-60, p(-210, -200), p(194, 192), 104, line=True), P_(-78, p(-150, -146), 104, 16, k=.6),
                P_(-22, p(-70, -72), 88, 92, k=.5), P_(-42, 24, 100, 0, line=True))


def breve(s, cx, y, lower):
    p = s.p
    r, t, h = p(152, 134), p(82, 64), p(120, 106)
    e_ = p(8, 0)
    return blob(N(cx - r, y + h, 185, 278, k=.58), N(cx, y, 0, k=.58), N(cx + r, y + h + e_, 82, 185, line=True), N(cx + r - t, y + h + e_, 185, 262, k=.58), N(cx, y + p(76, 66), 180, k=.58),
                N(cx - r + t, y + h, 98, 185, line=True))


def mid(gm):
    b_ = bbox(gm)
    return (b_[0] + b_[2]) / 2


@g('Ccedilla')
def Ccedilla(s):
    c_ = C_(s)
    return U(c_, cedilla(s, mid(c_) + s.p(14, 14)))


@g('ccedilla')
def ccedilla(s):
    c_ = c(s)
    return U(c_, cedilla(s, mid(c_) + s.p(14, 14)))


@g('Scedilla')
def Scedilla(s):
    c_ = S(s)
    return U(c_, cedilla(s, mid(c_)))


@g('scedilla')
def scedilla(s):
    c_ = s_(s)
    return U(c_, cedilla(s, mid(c_)))


@g('Gbreve')
def Gbreve(s):
    c_ = G(s)
    return U(c_, breve(s, mid(c_) + 6, s.C + s.p(40, 44), False))


@g('gbreve')
def gbreve(s):
    return U(g_(s), breve(s, s.p(276, 270), s.X + s.p(48, 56), True))


@g('Odieresis')
def Odieresis(s):
    c_ = O_(s)
    return U(c_, dots(s, mid(c_), s.C + s.p(40, 52), False))


@g('odieresis')
def odieresis(s):
    c_ = o(s)
    return U(c_, dots(s, mid(c_), s.X + s.p(52, 68), True))


@g('Udieresis')
def Udieresis(s):
    c_ = U_(s)
    return U(c_, dots(s, mid(c_), s.C + s.p(40, 52), False))


@g('udieresis')
def udieresis(s):
    c_ = u(s)
    return U(c_, dots(s, mid(c_), s.X + s.p(52, 68), True))


# ================================================================ points and signs

def dot_d(s):
    return s.p(204, 146)


@g('period')
def period(s):
    d = dot_d(s)
    return s.dab(0, d * .47 - 4, d)


@g('comma')
def comma(s):
    d = dot_d(s)
    return s.comma(0, d * .47 - 4, d)


@g('colon')
def colon(s):
    d = dot_d(s) * .96
    return U(s.dab(0, d * .47 - 2, d), s.dab(s.p(4, 0), s.X - d * .5, d))


@g('semicolon')
def semicolon(s):
    d = dot_d(s) * .96
    return U(s.comma(0, d * .47 - 2, d), s.dab(s.p(4, 0), s.X - d * .5, d))


@g('exclam')
def exclam(s):
    p = s.p
    d = dot_d(s)
    st = s.B.stroke([N(p(14, 0), s.C, 267), N(0, p(256, 236), 269)], fixed=[p(232, 146), p(128, 96)], cut=(s.tc, 0), bulge=p(.05, .02))
    return U(st, s.dab(0, d * .47 - 4, d))


@g('question')
def question(s):
    p, C, O = s.p, s.C, s.O
    W = p(528, 488)
    h = s.H * .98
    d = dot_d(s)
    x = p(256, 234)
    st = s.B.stroke([N(p(78, 50), p(540, 582), p(66, 60)), N(W * .47, C + O - h / 2, 0, k=.57), N(W - p(110, 63), p(546, 552), 270, k=.6), N(x, p(262, 232), 262, k=.62)],
                    w=[p(.92, .98), .98, p(.94, .98), p(.68, .9)], cut=(p(-24, -32), 0), bulge=s.bulge)
    return U(st, s.dab(x + 2, d * .47 - 4, d))


@g('quotesingle')
def quotesingle(s):
    p = s.p
    return s.B.stroke([N(p(8, 0), s.C + 10, 268), N(0, p(478, 500), 270)], fixed=[p(178, 122), p(96, 80)], cut=(s.tc, 0), bulge=.04)


@g('quotedbl')
def quotedbl(s):
    a_ = quotesingle(s)
    return U(a_, shift(a_, s.p(226, 186), s.p(6, 0)))


def quote(s):
    d = s.p(180, 132)
    return s.comma(0, s.C - d * .42, d)


@g('quoteright')
def quoteright(s):
    return quote(s)


@g('quoteleft')
def quoteleft(s):
    q_ = quote(s)
    b_ = bbox(q_)
    return rot(q_, 180, origin=((b_[0] + b_[2]) / 2, (b_[1] + b_[3]) / 2))


@g('quotedblright')
def quotedblright(s):
    return U(quoteright(s), shift(quoteright(s), s.p(224, 180), 0))


@g('quotedblleft')
def quotedblleft(s):
    return U(quoteleft(s), shift(quoteleft(s), s.p(224, 180), 0))


@g('parenleft')
def parenleft(s):
    p = s.p
    return s.B.stroke([N(p(262, 236), p(838, 822), p(232, 234)), N(p(72, 50), p(338, 336), 270, k=.6), N(p(262, 236), p(-150, -150), p(308, 306))], fixed=[p(118, 90), p(172, 110), p(118, 90)], cut=(p(8, 0), p(4, 0)), bulge=.02)


@g('parenright')
def parenright(s):
    p = s.p
    return s.B.stroke([N(0, p(838, 822), p(308, 306)), N(p(190, 186), p(338, 336), 270, k=.6), N(0, p(-150, -150), p(232, 234))], fixed=[p(118, 90), p(172, 110), p(118, 90)], cut=(p(8, 0), p(4, 0)), bulge=.02)


@g('slash')
def slash(s):
    p = s.p
    return s.leg((p(60, 46), -70), (p(360, 330), p(810, 800)), p(136, 98), (s.bc, s.tc))


@g('backslash')
def backslash(s):
    p = s.p
    return s.leg((p(60, 46), p(810, 800)), (p(360, 330), -70), p(150, 98), (s.tc, s.bc))


MATH = 372


@g('plus')
def plus(s):
    p = s.p
    W = p(490, 490)
    w_ = p(160, 106)
    return U(s.bar(0, W, MATH, p(142, 102), c0=p(82, 90), f0=p(.05, .01), f1=p(.05, .01)), s.stem(W / 2 - w_ / 2, MATH - W / 2, MATH + W / 2, w_))


@g('minus')
def minus(s):
    p = s.p
    return s.bar(0, p(470, 490), MATH, p(142, 102), c0=p(82, 90), f0=p(.05, .01), f1=p(.05, .01))


@g('hyphen')
def hyphen(s):
    p = s.p
    return s.bar(0, p(290, 286), p(300, 296), p(142, 102), c0=p(82, 90), f0=p(.05, .01), f1=p(.05, .01))


@g('endash')
def endash(s):
    p = s.p
    return s.bar(0, p(480, 490), p(300, 296), p(134, 98), c0=p(82, 90), f0=p(.05, .01), f1=p(.05, .01), rise=p(1.8, 0))


@g('emdash')
def emdash(s):
    p = s.p
    return s.bar(0, p(800, 840), p(300, 296), p(130, 96), c0=p(82, 90), f0=p(.05, .01), f1=p(.05, .01), rise=p(1.2, 0))


@g('multiply')
def multiply(s):
    p = s.p
    r_ = p(170, 162)
    return U(s.leg((-r_, MATH + r_), (r_, MATH - r_), p(162, 106)), s.leg((r_, MATH + r_), (-r_, MATH - r_), p(136, 102)))


@g('divide')
def divide(s):
    p = s.p
    d = p(150, 118)
    return U(minus(s), s.dab(p(235, 245), MATH + p(180, 170), d), s.dab(p(235, 245), MATH - p(180, 170), d))


@g('percent')
def percent(s):
    p = s.p
    a_, b_ = s.ring(0, p(376, 390), p(330, 330), 762, vl=p(112, 84), vr=p(114, 86), hb=p(84, 72), ht=p(84, 72))
    r1 = a_.difference(b_)
    dx = p(462, 480)
    r2 = shift(r1, dx, p(-388, -401))
    sl = s.leg((p(178, 190), 0), (p(622, 628), 750), p(98, 80), (s.bc, s.tc))
    return U(r1, r2, sl)


@g('ampersand')
def ampersand(s):
    p, C, O = s.p, s.C, s.O
    h = s.H * .94
    st = s.B.stroke([N(p(642, 640), p(-2, 0), p(131, 132)), N(p(300, 290), p(420, 420), p(127, 128)), N(p(200, 172), p(588, 590), 90, k=.58), N(p(318, 304), C + O - h / 2, 0, k=.57), N(p(424, 424), p(590, 592), 270, k=.57),
                     N(p(280, 270), p(396, 394), p(208, 208)), N(p(84, 56), p(196, 200), 270, k=.58), N(p(272, 262), -O + h / 2, 0, k=.57), N(p(560, 560), p(296, 316), p(76, 78))],
                    fixed=[p(176, 114), p(150, 108), p(136, 104), p(112, 86), p(128, 100), p(124, 92), p(162, 112), p(124, 92), p(140, 100)], cut=(0, p(4, 0)), bulge=s.bulge, inner=0)
    return st


@g('numbersign')
def numbersign(s):
    p = s.p
    v_, h_ = p(112, 84), p(100, 78)
    W = p(620, 610)
    return U(s.leg((p(150, 160), 0), (p(222, 232), 750), v_, (s.bc, s.tc)), s.leg((p(376, 366), 0), (p(448, 438), 750), v_, (s.bc, s.tc)),
             s.bar(p(26, 26), W, p(504, 506), h_, c0=p(82, 90), f1=.02), s.bar(0, W - 26, p(246, 244), h_, c0=p(82, 90), f1=.02))


@g('at')
def at(s):
    p = s.p
    a_, b_ = s.ring(p(236, 246), p(154, 162), p(500, 506), p(500, 500), vl=p(100, 80), vr=p(92, 74), hb=p(80, 66), ht=p(80, 66))
    out = s.B.stroke([N(p(520, 530), p(510, 508), 268), N(p(516, 524), p(260, 262), 272), N(p(600, 602), p(180, 186), 10, k=.6), N(p(738, 728), p(380, 380), 90, k=.58), N(p(400, 402), p(706, 706), 180, k=.58),
                      N(p(56, 46), p(320, 320), 270, k=.58), N(p(400, 402), p(-68, -70), 0, k=.58), N(p(610, 610), p(-24, -28), 24)],
                     fixed=[p(100, 78), p(96, 76), p(84, 68), p(108, 84), p(94, 76), p(112, 86), p(94, 76), p(96, 78)], cut=(0, p(100, 100)), bulge=.02, inner=0)
    return U(a_.difference(b_), out)


@g('asterisk')
def asterisk(s):
    p = s.p
    cx, cy, r_ = 0, p(566, 570), p(182, 172)
    out = []
    for a_ in (92, 164, 236, 308, 20):
        q_ = math.radians(a_)
        out.append(s.B.stroke([N(cx, cy), N(cx + math.cos(q_) * r_, cy + math.sin(q_) * r_)], fixed=[p(72, 58), p(112, 82)], bulge=.06))
    return U(*out)


@g('equal')
def equal(s):
    p = s.p
    q_ = p(112, 104)
    b_ = s.bar(0, p(470, 490), MATH, p(124, 94), c0=p(82, 90), f0=p(.05, .01), f1=p(.05, .01))
    return U(shift(b_, 0, q_), shift(b_, 0, -q_))


@g('less')
def less(s):
    p = s.p
    W, a_, h_, t_ = p(440, 446), p(222, 212), p(148, 112), p(44, 34)
    y_ = MATH
    b_ = p(6, 0)
    return blob(N(W, y_ + a_ + h_ / 2 + b_, 208 - b_ / 2, p(206, 205), k=.5), N(0, y_ + t_, p(208, 205), 270, line=True), N(0, y_ - t_, 270, p(332, 335), k=.5), N(W, y_ - a_ - h_ / 2, p(334, 335), 88, line=True),
                N(W + p(4, 0), y_ - a_ + h_ / 2, 88, p(154, 155), k=.5), N(p(168, 124), y_, p(152, 155), p(28, 25), k=.5), N(W + p(4, 0), y_ + a_ - h_ / 2, p(26, 25), 92, line=True))


@g('greater')
def greater(s):
    l_ = less(s)
    b_ = bbox(l_)
    return rot(l_, 180, origin=((b_[0] + b_[2]) / 2, MATH))


@g('ellipsis')
def ellipsis(s):
    d = dot_d(s) * s.p(.94, .94)
    q_ = s.p(246, 220)
    return U(*[s.dab(q_ * k_, d * .47 - 4, d) for k_ in range(3)])


@g('periodcentered')
def periodcentered(s):
    d = dot_d(s) * .96
    return s.dab(0, 340, d)


@g('bullet')
def bullet(s):
    return s.dab(0, 350, s.p(250, 236))


@g('degree')
def degree(s):
    p = s.p
    a_, b_ = s.ring(0, p(458, 474), p(298, 288), 762, vl=p(92, 78), vr=p(94, 80), hb=p(80, 68), ht=p(80, 68))
    return a_.difference(b_)


@g('arrowright')
def arrowright(s):
    p = s.p
    W = p(780, 760)
    y_ = p(346, 356)
    hw = p(262, 212)
    sh = s.B.stroke([N(0, y_ - p(10, 0), p(4, 0)), N(W - 200, y_ + p(4, 0), 0)], fixed=[p(206, 112), p(158, 108)], cut=(p(78, 90), 90), bulge=s.bulge)
    b_ = p(300, 262)
    hd = blob(N(W, y_ + p(8, 0), p(47, 39), p(133, 141), k=.5), N(W - b_, y_ + hw + p(16, 0), p(144, 141), p(262, 270), k=.5), N(W - b_ + p(34, 0), y_, 270, 270, k=.5),
              N(W - b_ - p(6, 0), y_ - hw, p(262, 270), p(36, 39), k=.5))
    return U(sh, hd)


@g('arrowleft')
def arrowleft(s):
    r_ = arrowright(s)
    b_ = bbox(r_)
    return rot(r_, 180, origin=((b_[0] + b_[2]) / 2, s.p(346, 356)))


@g('coin')
def coin(s):
    """Our currency, the fare: a coin seen a little from the side, with an F whose arms climb like the prices."""
    p = s.p
    R_, cy, D_ = p(362, 372), p(390, 375), p(698, 726)
    disc = egg(0, cy - R_, D_, cy + R_, k=.565)
    x0, v_ = p(214, 232), p(138, 108)
    x1 = x0 + p(300, 288)
    y1 = cy + p(196, 200)
    full = s.stem(x0, cy - p(232, 229), y1, v_, f=.05)
    a = full.intersection(box(0, 0, 999, y1 - 50))
    b1 = s.flush(s.arm(x0 - 30, x1, y1 - p(46, 46), y1 - p(20, 22), p(100, 88), p(122, 92), c1=p(77, 86)), full)
    b2 = s.arm(x0 + 20, x1 - p(42, 40), cy - p(20, 3), cy + p(0, 15), p(90, 82), p(106, 86), c1=p(77, 86))
    face = disc.difference(U(a, b1, b2))
    if not s.display:
        return face
    edge = shift(disc, 84, -26).difference(disc.buffer(27, quad_segs=32))
    return U(face, edge.buffer(-7, quad_segs=32).buffer(7, quad_segs=32))


@g('.notdef')
def notdef(s):
    return box(0, 0, 420, 750).difference(box(70, 70, 350, 680))
