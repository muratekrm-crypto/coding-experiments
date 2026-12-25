"""The skin of the cat and all that belongs to it: eyes and lids, nose, mouth, tufts of fur that break the outline."""
import numpy as np

import figure
import rigging
import unwrap
from figure import EYE, GLOBE, looking
from joints import INDEX, LARGE, NAMES, REST, TAIL, Pose, on_head
from mesher import skin
from paint import white
from volume import along, gradient, ramp, settle, smin

#: What a surface is made of: material, first ink, second ink. A picture mixes the two, or `edge` does.
DRESS = {
    'fur': ('fur_cat', 'ink', 'milk'),
    'ear': ('fur_cat', 'cocoa', 'blush'),
    'pink': ('fur_cat', 'coral', 'milk'),
    'line': ('cat_line', 'ink', 'ink'),
    'lid': ('cat_line', 'soot', 'ink'),
    'nose': ('cat_nose', 'blush', 'coral'),
    'mouth': ('cat_nose', 'coral', 'plum'),
    'tooth': ('cat_nose', 'milk', 'oat'),
    'iris': ('eye', 'lamp', 'cocoa'),
    'pupil': ('cat_pupil', 'ink', 'ink'),
    'whisker': ('cat_line', 'milk', 'milk'),
    'plain': ('fur_plain', 'ink', 'milk'),
}
KINDS = list(DRESS)


class Part:
    """Points with everything one has to know about them. `uv` is None as long as nobody has laid it flat."""

    def __init__(self, v, n, t, dress, w, uv=None, edge=None, stiff=True):
        self.v, self.n, self.t = np.asarray(v, float), np.asarray(n, float), np.asarray(t, int).reshape(-1, 3)
        self.n = self.n / np.maximum(np.linalg.norm(self.n, axis=1, keepdims=True), 1e-9)
        count = len(self.v)
        self.dress = np.full(count, KINDS.index(dress)) if isinstance(dress, str) else dress
        self.w = w if np.ndim(w) == 2 else only(w, count)
        self.uv = np.zeros((count, 2)) if uv is None else uv
        self.edge = np.zeros(count) if edge is None else edge
        #: goes with its joints and with nothing else
        self.stiff = np.full(count, stiff) if np.ndim(stiff) == 0 else stiff


def only(name, count):
    w = np.zeros((count, len(NAMES)))
    w[:, INDEX[name]] = 1
    return w


def join(parts):
    at, t = 0, []
    for p in parts:
        t.append(p.t + at)
        at += len(p.v)
    cat = lambda key: np.concatenate([getattr(p, key) for p in parts])
    out = Part(cat('v'), cat('n'), np.concatenate(t), cat('dress'), cat('w'), cat('uv'), cat('edge'), cat('stiff'))
    return out


# --- the skin -----------------------------------------------------------------------------------------------------------------

def inside_ear(s, p):
    """Places in the frame of an ear: across, up to the tip, and out of its hollow side."""
    return (p - REST[INDEX[f'ear_{s}']]) @ figure.ear_turn(1 if s == 'l' else -1)


def near_ear(p):
    """1 on the leaf of an ear, 0 on the skull."""
    out = np.zeros(len(p))
    for s in 'lr':
        q = inside_ear(s, p)
        out = np.maximum(out, ramp(q[:, 1], -0.002, 0.010) * (np.abs(q[:, 0]) < 0.045) * (np.abs(q[:, 2]) < 0.030))
    return out


def wish(p, n):
    """Small triangles in the face, larger ones on the back."""
    face = ramp(p @ [0, 0.55, 1.0], 0.270, 0.330)
    front = ramp(p[:, 2], 0.150, 0.215) * face
    paws = 1 - ramp(p[:, 1], 0.03, 0.09)
    # the rim of an ear is seen against the light: it has to be one clean line
    ears = np.max([1 - ramp(np.abs(inside_ear(s, p)[:, 1] / figure.EAR_HIGH - 0.55), 0.42, 0.62) * 1.0 for s in 'lr'], 0) * near_ear(p)
    # so has the opening of an eye
    eyes = np.max([1 - ramp(np.abs(np.linalg.norm(((p - EYE[s]) @ looking(s))[:, :2], axis=1) - 0.0185), 0.003, 0.012) for s in 'lr'], 0) * (p[:, 2] > 0.19)
    return np.minimum.reduce([1.35 - 0.62 * face - 0.12 * front - 0.35 * paws, 1.35 - 0.95 * ears, 1.35 - 1.02 * eyes])


def backwards(v, n, t):
    """Triangles that look the other way than their points."""
    c = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]])
    m = n[t].sum(1)
    return np.sum(c * m, 1) <= 0.05 * np.linalg.norm(c, axis=1) * np.linalg.norm(m, axis=1)


def unfold(piece):
    """Where a line has a corner a triangle may be folded over. Then two of its points become one."""
    for _ in range(40):
        v, n, t, mark = piece.v, piece.n, piece.t, piece.mark
        bad = np.flatnonzero(backwards(v, n, t))
        if not len(bad):
            return piece
        best = None
        for i in bad:
            for k in range(3):
                for a, b in ((t[i, k], t[i, (k + 1) % 3]), (t[i, (k + 1) % 3], t[i, k])):
                    if mark[a] and not (mark[b] & mark[a] == mark[a] and (min(a, b), max(a, b)) in piece.edges):
                        continue
                    ring = lambda x: set(t[(t == x).any(1)].ravel()) - {x}
                    shared = ((t == a).any(1) & (t == b).any(1)).sum()
                    if len(ring(a) & ring(b)) != shared:
                        continue
                    new = np.where(t == a, b, t)
                    new = new[(new[:, 0] != new[:, 1]) & (new[:, 1] != new[:, 2]) & (new[:, 2] != new[:, 0])]
                    cost = (int(backwards(v, n, new).sum()), float(np.linalg.norm(v[a] - v[b])))
                    if best is None or cost < best[0]:
                        best = (cost, a, b, new)
        if best is None or best[0][0] >= len(bad):
            break
        _, a, b, new = best
        used = np.unique(new)
        index = np.full(len(v), -1)
        index[used] = np.arange(len(used))
        edges = {}
        for (x, y), m in piece.edges.items():
            x, y = (b if x == a else x), (b if y == a else y)
            if x != y and index[x] >= 0 and index[y] >= 0:
                x, y = int(index[x]), int(index[y])
                key = (min(x, y), max(x, y))
                edges[key] = edges.get(key, 0) | m
        piece.v, piece.n, piece.mark, piece.t, piece.edges = v[used], n[used], mark[used], index[new], edges
    raise RuntimeError(f'{len(bad)} triangles stay folded over')


def hide(triangles, step=0.0030):
    f = figure.volume(Pose())
    lo, hi = figure.bounds(Pose(), 0.05)
    return unfold(skin(f, lo, hi, step, triangles, cuts=[figure.slit('l'), figure.slit('r')], seams=[figure.jaw, hollow('l'), hollow('r')], half=False,
                       small=0.0034, large=0.050, wish=wish, spread=0.020, rounds=8))


PIECES = ('face', 'muzzle', 'nape', 'throat', 'ear_l', 'ear_r', 'leaf_l', 'leaf_r', 'left', 'right', 'tail_up', 'tail_low',
          *(f'{leg}_{s}_{side}' for leg in ('fore', 'hind') for s in 'lr' for side in ('out', 'in', 'foot')))


def pieces(v, t, w):
    """Which piece of the pattern every triangle belongs to."""
    c = v[t].mean(1)
    nrm = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]])
    share = lambda *names: w[:, [INDEX[n] for n in names]].sum(1)[t].mean(1)
    of = np.where(c[:, 0] > 0, PIECES.index('left'), PIECES.index('right'))
    for s, m in (('l', 1), ('r', -1)):
        for leg, names in (('fore', ('arm', 'fore', 'paw', 'toes')), ('hind', ('thigh', 'shin', 'heel', 'tips'))):
            on = share(*(f'{n}_{s}' for n in names)) > 0.55
            line = np.array([REST[INDEX[f'{n}_{s}']] for n in names] + [REST[INDEX[f'{names[-1]}_{s}']] + [0, 0, 0.03]])
            _, u = along(line, c)
            total = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(line, axis=0), axis=1))])
            mid = np.interp(u * total[-1], total, line[:, 0])
            out = (c[:, 0] - mid) * m + 0.4 * nrm[:, 0] * m / np.maximum(np.linalg.norm(nrm, axis=1), 1e-12) * 0.01 > 0
            of[on & out], of[on & ~out] = PIECES.index(f'{leg}_{s}_out'), PIECES.index(f'{leg}_{s}_in')
        for leg, name in (('fore', 'toes'), ('hind', 'tips')):
            on = np.abs(c - REST[INDEX[f'{name}_{s}']] - [0, 0, 0.004]).max(1) < 0.034
            of[on & (c[:, 1] < 0.030)] = PIECES.index(f'{leg}_{s}_foot')
    on = share(*(f'tail_{i + 1}' for i in range(TAIL))) > 0.5
    of[on] = np.where(nrm[on, 1] > 0, PIECES.index('tail_up'), PIECES.index('tail_low'))
    ears = share('ear_l', 'ear_r')
    head = share('head', 'jaw') + ears > 0.5
    middle = on_head(0, 0, 0.186)[2] - 0.25 * (c[:, 1] - on_head(0, 0.31, 0)[1])
    of[head] = np.where(c[head, 2] > middle[head], PIECES.index('face'), PIECES.index('nape'))
    of[head & (c[:, 2] <= middle) & (c[:, 1] < on_head(0, 0.288, 0)[1])] = PIECES.index('throat')
    pads = np.min([f(c) for f in figure.muzzle(figure.Forms(Pose()))], 0)
    of[head & (pads < 0.0035)] = PIECES.index('muzzle')
    for s, m in (('l', 1), ('r', -1)):
        on = share(f'ear_{s}') > 0.55
        turn = figure.ear_turn(m)
        front = nrm @ turn[:, 2] > 0
        of[on & front], of[on & ~front] = PIECES.index(f'ear_{s}'), PIECES.index(f'leaf_{s}')
        # what is rosy belongs to one piece, down to the root
        of[hollow(s)(c) < 0] = PIECES.index(f'ear_{s}')
    return of


DENSE = {'face': 1.5, 'muzzle': 1.7, 'ear_l': 1.3, 'ear_r': 1.3, 'fore_l_in': 0.75, 'fore_r_in': 0.75, 'hind_l_in': 0.75, 'hind_r_in': 0.75}


class Coat:
    """The skin after cutting, with the line of the mouth open."""

    def __init__(self, piece):
        self.piece = piece
        v, t = piece.v, piece.t
        f = figure.volume(Pose())
        e = np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]])
        both = {(int(a), int(b)) for a, b in e}
        border = np.array(sorted({a for a, b in both if (b, a) not in both}))
        for s in 'lr':
            own = border[v[border, 0] * EYE[s][0] > 0]
            v[own] = settle(f, v[own], (figure.slit(s),), 8, 0.004)
        w = rigging.field(v)
        stay = (piece.mark & 7 > 0) | (figure.jaw(v) < 0.004)
        w = rigging.even(w, t, 3, 0.5, keep=stay)
        label = unwrap.tidy(pieces(v, t, w), t)
        dense = {i: DENSE.get(name, 1.0) for i, name in enumerate(PIECES)}
        source, tri, uv, self.scale = unwrap.unwrap(v, t, label, dense)
        self.label = label
        # the lower lip gets points of its own along the mouth
        line = self.mouth_line()
        low = figure.jaw(v[t].mean(1)) < 0
        inner = set(line[1:-1])
        new = {}
        source, uv = list(source), list(uv)
        for i in np.flatnonzero(low):
            for c in range(3):
                j = tri[i, c]
                if source[j] in inner:
                    if j not in new:
                        new[j] = len(source)
                        source.append(source[j])
                        uv.append(uv[j])
                    tri[i, c] = new[j]
        self.lip = line
        self.source = np.array(source)
        w = w[self.source]
        lower = np.array(sorted(new.values()), int)
        jaw, head = INDEX['jaw'], INDEX['head']
        w[lower] = 0
        w[lower, jaw] = 1
        upper = np.setdiff1d(np.flatnonzero(np.isin(self.source, line[1:-1])), lower)
        w[upper] = 0
        w[upper, head] = 1
        ends = np.isin(self.source, line[[0, -1]])
        w[ends] = 0
        w[ends, jaw], w[ends, head] = 0.35, 0.65
        self.v, self.n, self.t, self.uv, self.w = v[self.source], piece.n[self.source], tri, np.array(uv), w

    def mouth_line(self):
        """The points along the mouth, from its corner on the right to that on the left."""
        v = self.piece.v
        near = {}
        for (a, b), m in self.piece.edges.items():
            mid = (v[a] + v[b]) / 2
            if m & 4 and abs(figure.jaw_side(mid[None])[0]) < 0.0012 and figure.jaw_zone(mid[None])[0] < -0.0006:
                near.setdefault(a, []).append(b)
                near.setdefault(b, []).append(a)
        ends = [a for a, x in near.items() if len(x) == 1]
        ends.sort(key=lambda i: v[i, 0])
        line, before = [ends[0]], None
        while True:
            nxt = [x for x in near[line[-1]] if x != before]
            if not nxt:
                break
            before = line[-1]
            line.append(nxt[0])
        assert line[-1] == ends[-1], 'the mouth is not one line'
        return np.array(line)

    def soles_and_ears(self):
        """Which points wear something else than fur: the pads below the feet, and the inside of the ears."""
        c, nrm = self.v[self.t].mean(1), np.cross(self.v[self.t[:, 1]] - self.v[self.t[:, 0]], self.v[self.t[:, 2]] - self.v[self.t[:, 0]])
        nrm /= np.maximum(np.linalg.norm(nrm, axis=1, keepdims=True), 1e-12)
        dress = np.zeros(len(self.t), int)
        feet = np.isin(self.label, [i for i, name in enumerate(PIECES) if name.endswith('foot')])
        dress[feet & (nrm[:, 1] < -0.55)] = KINDS.index('pink')
        for s in 'lr':
            dress[(self.label == PIECES.index(f'ear_{s}')) & (hollow(s)(c) < 0)] = KINDS.index('ear')
        return dress

    def part(self):
        """As a part, with points on the borders between two dresses doubled."""
        dress = self.soles_and_ears()
        key, src, own, t = {}, [], [], np.empty_like(self.t)
        for i, tri in enumerate(self.t):
            for c, j in enumerate(tri):
                k = (j, dress[i])
                if k not in key:
                    key[k] = len(src)
                    src.append(j)
                    own.append(dress[i])
                t[i, c] = key[k]
        self.of = np.array(src)                     # from the points of the part to those of the coat
        return Part(self.v[src], self.n[src], t, np.array(own), self.w[src], self.uv[src], stiff=False)


def hollow(s):
    """Below 0 in the hollow of an ear: a smaller leaf inside of the leaf, as wide a hem all around it, and only on its front."""
    def f(p):
        q = inside_ear(s, p)
        up = np.clip(q[:, 1] / figure.EAR_HIGH, 0, 1)
        d = -smin(figure.leaf(q) - HEM - np.abs(q[:, 0]), q[:, 1] - 0.0105, 0.024)
        d = np.maximum(d, q[:, 1] - figure.EAR_HIGH + 0.0085)
        if s == 'r':
            d = -smin(-d, figure.bite(q) - HEM * 0.8, 0.004)
        z = q[:, 2] - 14.0 * np.minimum(np.abs(q[:, 0]), 0.03) ** 2 * (1 - 0.4 * up) + 0.006 * (1 - up)
        return np.maximum(d, -z)
    return f


#: Metres of dark fur between the rim of an ear and its hollow.
HEM = 0.0062


# --- eyes ---------------------------------------------------------------------------------------------------------------------

LID = GLOBE + 0.0022
MEET = -8.0                     # degrees below the middle: there the lids meet


def globe(s, r, lon, el):
    """A place on a ball around the eye. Degrees: to its left side, and up."""
    a, b = np.radians(lon), np.radians(el)
    q = np.stack([np.sin(a), np.cos(a) * np.sin(b), np.cos(a) * np.cos(b)], -1)
    way = q @ looking(s).T
    return EYE[s] + r * way, way


def sheet_of(rows, cols, turned=False):
    """Triangles of a net of points."""
    t = []
    for i in range(rows - 1):
        for j in range(cols - 1):
            a, b, c, d = i * cols + j, i * cols + j + 1, (i + 1) * cols + j, (i + 1) * cols + j + 1
            t += [[a, b, d], [a, d, c]]
    t = np.array(t)
    return t[:, ::-1] if turned else t


def iris(s, rings=(0, 14, 30, 46, 64), around=14):
    p, e = [globe(s, GLOBE, np.zeros(1), np.zeros(1))[0]], [0.0]
    shade = {0: 0.0, 14: 0.0, 30: 0.10, 46: 0.42, 64: 1.0}
    turn = looking(s)
    for a in rings[1:]:
        f = np.arange(around) / around * 2 * np.pi
        q = np.stack([np.sin(np.radians(a)) * np.cos(f), np.sin(np.radians(a)) * np.sin(f), np.full(around, np.cos(np.radians(a)))], -1)
        p.append(EYE[s] + GLOBE * q @ turn.T)
        # light comes from above and leaves below: the lower half of the iris is brighter
        e += list(np.clip(shade[a] + 0.16 * np.sin(f) * np.sin(np.radians(a)) / 0.7, 0, 1))
    p = np.concatenate(p)
    t = [[0, 1 + k, 1 + (k + 1) % around] for k in range(around)]
    for r in range(len(rings) - 2):
        for k in range(around):
            a, b = 1 + r * around + k, 1 + r * around + (k + 1) % around
            t += [[a, a + around, b + around], [a, b + around, b]]
    return Part(p, p - EYE[s], t, 'iris', f'eye_{s}', edge=np.array(e))


PUPIL = 20                      # points around a pupil
PROUD = 0.0011                  # metres it stands out, or the flat faces of the eye would cut it


def pupil(s, wide, high):
    """A lens on the eye. The game makes it narrow or round anew, so this only says where it begins: a point in the middle, and
    PUPIL around it."""
    f = np.arange(PUPIL) / PUPIL * 2 * np.pi
    q = np.concatenate([[[0, 0]], np.stack([wide * np.sign(np.cos(f)) * np.abs(np.cos(f)) ** 1.15, high * np.sin(f)], -1)])
    r = GLOBE + PROUD
    q = np.concatenate([q, np.sqrt(r * r - np.sum(q * q, 1, keepdims=True))], 1)
    p = EYE[s] + q @ looking(s).T
    return Part(p, p - EYE[s], [[0, 1 + k, 1 + (k + 1) % PUPIL] for k in range(PUPIL)], 'pupil', f'eye_{s}')


def lids(coat, s):
    """Two shells that turn about the line through the corners of the eye. At rest they are shut: then one sees a dark line that
    smiles, and fur above it."""
    lon = np.linspace(-80, 80, 9)
    turn = looking(s)
    own = np.unique(coat.t[coat.label == PIECES.index('face')])
    out = []
    for name, arc, way in (('lid', (0, 9, 26, 50, 78), 1), ('under', (0, 6, 26, 52), -1)):
        p, n = [], []
        for a in arc:
            q, w = globe(s, LID + (0.0003 if name == 'lid' else 0), lon, MEET + way * a - 5.0 * np.cos(np.radians(lon)) * (1 - a / arc[-1]))
            p.append(q)
            n.append(w + turn[:, 2] * 1.1)
        q, w = globe(s, GLOBE + 0.0012, lon, MEET - 5.0 * np.cos(np.radians(lon)) + way * 1.0)
        cols = len(lon)
        out.append(Part(np.concatenate([q, p[0], p[1]]), np.concatenate([n[0] - turn[:, 1] * 0.6 * way, n[0], n[1]]), sheet_of(3, cols, way < 0), 'line', f'{name}_{s}'))
        # painted like the brow above it
        place = np.concatenate(p[1:]) + turn[:, 1] * 0.013 * way + turn[:, 2] * 0.006
        uv = np.array([coat.uv[own[np.argmin(np.linalg.norm(coat.v[own] - x, axis=1))]] for x in place[[0, cols - 1, -cols, -1]]])
        rows = len(arc) - 1
        a, b = np.meshgrid(np.linspace(0, 1, cols), np.linspace(0, 1, rows))
        a, b = a.ravel()[:, None], b.ravel()[:, None]
        uv = (uv[0] * (1 - a) + uv[1] * a) * (1 - b) + (uv[2] * (1 - a) + uv[3] * a) * b
        out.append(Part(np.concatenate(p[1:]), np.concatenate(n[1:]), sheet_of(rows, cols, way < 0), 'fur', f'{name}_{s}', uv))
    return out


def rim(coat, s):
    """The thickness of the skin around the eye."""
    t = coat.piece.t
    e = np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]])
    pairs = {(int(a), int(b)) for a, b in e}
    # a border has a triangle on one side only
    after = {b: a for a, b in pairs if (b, a) not in pairs and coat.piece.v[a, 0] * EYE[s][0] > 0}
    loop = [min(after)]
    while after[loop[-1]] != loop[0]:
        loop.append(after[loop[-1]])
    p = coat.piece.v[loop]
    turn = looking(s)
    q = (p - EYE[s]) @ turn
    if np.sum(q[:, 0] * np.roll(q[:, 1], -1) - q[:, 1] * np.roll(q[:, 0], -1)) < 0:
        p, q = p[::-1], q[::-1]
    away = (p - EYE[s]) / np.linalg.norm(p - EYE[s], axis=1, keepdims=True)
    inner = EYE[s] + away * (GLOBE + 0.0010)
    n = turn[:, 2] * 1.0 - (np.concatenate([q[:, :2], np.zeros((len(q), 1))], 1) / 0.02) @ turn.T * 0.7
    k = len(p)
    t = []
    for i in range(k):
        j = (i + 1) % k
        t += [[i, j, k + j], [i, k + j, k + i]]
    return Part(np.concatenate([p, inner]), np.concatenate([n, n]), t, 'lid', 'head')


# --- nose and mouth -----------------------------------------------------------------------------------------------------------

def nose():
    H = lambda *a: np.array(on_head(*a))
    o = figure.Forms(Pose())
    f = figure.melt(0.0045, *(o.ball('head', H(0.0050 * m, 0.3018, 0.2490), np.array((0.0052, 0.0042, 0.0046)) * LARGE) for m in (1, -1)),
                    o.ball('head', H(0, 0.2970, 0.2508), np.array((0.0036, 0.0044, 0.0036)) * LARGE))
    piece = skin(f, H(-0.013, 0.288, 0.240), H(0.013, 0.310, 0.260), 0.0009, 110, half=False, small=0.0022, large=0.008, spread=0.006, rounds=7)
    q = (piece.v - H(0, 0.3000, 0.2500)) / LARGE
    # darker below, in the nostrils
    hole = np.exp(-((np.abs(q[:, 0]) - 0.0062) / 0.0022) ** 2 - ((q[:, 1] + 0.0022) / 0.0020) ** 2)
    return Part(piece.v, piece.n, piece.t, 'nose', 'head', edge=np.clip(0.35 + hole - q[:, 1] * 40, 0, 1))


def mouth(coat):
    """A bag behind the lips. Shut, its roof lies on its floor."""
    line = coat.piece.v[coat.lip]
    back = np.array(on_head(-0.0005, 0.2790, 0.2060))
    cols = len(line)
    parts = []
    for name, way in (('head', 1), ('jaw', -1)):
        p = []
        for t, high in ((0, 0), (0.10, 0.0012), (0.40, 0.0055), (0.72, 0.0050), (1.0, 0.0)):
            width = 1 - 0.55 * t
            q = line * [width, 1, 1] + (back - line) * [0, t, t]
            rise = high * (1 - np.linspace(-1, 1, cols) ** 4)
            p.append(q + np.outer(rise, [0, way, 0]))
        p = np.concatenate(p)
        n = np.tile([0, -way * 0.8, 0.6], (len(p), 1))
        w = only(name, len(p))
        for i in (0, cols - 1):
            for r in range(5):
                w[r * cols + i] = 0
                w[r * cols + i, INDEX['jaw']], w[r * cols + i, INDEX['head']] = 0.35, 0.65
        w[4 * cols:] = 0
        w[4 * cols:, INDEX['jaw']], w[4 * cols:, INDEX['head']] = 0.35, 0.65
        edge = np.repeat([0.15, 0.25, 0.6, 1.0, 1.0], cols)
        parts.append(Part(p, n, sheet_of(5, cols, way < 0), 'mouth', w, edge=edge))
    return parts


def cone(a, b, r, dress, joint, sides=5, edge=0.0):
    a, b = np.array(a, float), np.array(b, float)
    z = (b - a) / np.linalg.norm(b - a)
    x = np.cross(z, [0, 0, 1.0])
    x /= np.linalg.norm(x)
    y = np.cross(z, x)
    f = np.arange(sides) / sides * 2 * np.pi
    ring = np.outer(np.cos(f), x) + np.outer(np.sin(f), y)
    p = np.concatenate([a + ring * r, (a * 0.45 + b * 0.55) + ring * r * 0.62, [b]])
    n = np.concatenate([ring, ring + z * 0.3, [z]])
    t = []
    for k in range(sides):
        j = (k + 1) % sides
        t += [[k, j, sides + j], [k, sides + j, sides + k], [sides + k, sides + j, 2 * sides]]
    return Part(p, n, t, dress, joint, edge=np.full(len(p), edge))


def teeth():
    H = lambda *a: np.array(on_head(*a))
    return [
        # this one looks out, since the chin does not meet the lip any more
        cone(H(-0.0098, 0.2822, 0.2468), H(-0.0102, 0.2712, 0.2486), 0.0021, 'tooth', 'head', 6),
        cone(H(0.0098, 0.2822, 0.2420), H(0.0098, 0.2700, 0.2412), 0.0021, 'tooth', 'head'),
        cone(H(-0.0080, 0.2735, 0.2380), H(-0.0080, 0.2825, 0.2395), 0.0017, 'tooth', 'jaw'),
        cone(H(0.0070, 0.2735, 0.2380), H(0.0070, 0.2825, 0.2395), 0.0017, 'tooth', 'jaw'),
    ]


def tongue():
    H = lambda *a: np.array(on_head(*a))
    rows = ((0.200, 0.0060, 0), (0.212, 0.0078, 0.0004), (0.224, 0.0076, 0.0006), (0.234, 0.0062, 0.0004), (0.2395, 0.0030, -0.0004))
    p, n = [], []
    for z, half, high in rows:
        for x, up in ((-1, 0), (-0.5, 1), (0, 0.55), (0.5, 1), (1, 0)):
            p.append(H(half * x, 0.2752 + high + 0.0016 * up, z))
            n.append([x * 0.7, 1, 0.15])
    top = sheet_of(len(rows), 5, True)
    p = np.array(p)
    q = p.copy()
    q[:, 1] -= 0.0022
    count = len(p)
    return [Part(np.concatenate([p, q]), np.concatenate([n, np.array(n) * [1, -1, 1]]), np.concatenate([top, top[:, ::-1] + count]), 'mouth', 'tongue', edge=np.full(2 * count, 0.0))]


def scar(coat):
    """Hair does not grow back everywhere."""
    H = lambda *a: np.array(on_head(*a))
    f = figure.volume(Pose())
    pts = np.array([H(-0.0125, 0.2715, 0.2405), H(-0.0105, 0.2685, 0.2425), H(-0.0072, 0.2660, 0.2430), H(-0.0050, 0.2632, 0.2420)])
    wide = np.array([0.0002, 0.0011, 0.0012, 0.0003])
    p, n = [], []
    for q, w in zip(pts, wide):
        for k in (-1, 0, 1):
            a = np.array([q + np.array([0.75, 0.6, 0]) * k * w])
            for _ in range(8):
                g, m = gradient(f, a)
                a -= g * f(a)[:, None]
            p.append(a[0] + g[0] * (0.0007 if k == 0 else 0.0003))
            n.append(g[0])
    return Part(p, n, sheet_of(4, 3, False), 'nose', 'jaw', edge=np.full(12, 0.25))


# --- tufts --------------------------------------------------------------------------------------------------------------------

def tufts():
    """Where hair stands off a little, many and small, so that the outline is soft there: (place near the skin, which way it points, length, width)"""
    rng = np.random.default_rng(4)
    H = lambda *a: np.array(on_head(*a))
    out = []
    # the ends of the jowls, in two rows from below the ear to the jaw
    for m in (1, -1):
        for row, (z, count) in enumerate(((0.170, 6), (0.182, 5))):
            for k in range(count):
                t = (k + 0.5 * row) / (count - 0.5)
                at = H((0.070 - 0.022 * t ** 1.6 - 0.004 * row) * m, 0.300 - 0.046 * t, z + 0.006 * t)
                out.append((at, ((0.55 - 0.45 * t) * m, -0.35 - 0.55 * t, -0.75 + 0.30 * t), rng.uniform(0.010, 0.015), rng.uniform(0.0032, 0.0042)))
    # the bib, below the throat
    for row, (y, z, count) in enumerate(((0.226, 0.148, 3), (0.208, 0.146, 4), (0.190, 0.142, 3))):
        for k in range(count):
            x = (k - (count - 1) / 2) * 0.0125 + 0.004
            out.append((np.array([x, y, z]), (0.9 * (x - 0.004) / 0.03, -1.0, 0.10), rng.uniform(0.014, 0.020), rng.uniform(0.0038, 0.0050)))
    # the end of the tail
    end = REST[INDEX[f'tail_{TAIL}']]
    for k in range(9):
        f = 2 * np.pi * (k + 0.3 * (k % 2)) / 9
        side = np.array([np.cos(f), np.sin(f), 0])
        out.append((end + side * 0.012 + [0, 0, -0.012 - 0.007 * (k % 3)], side * 0.10 + np.array([0, 0, -1.0]), rng.uniform(0.013, 0.018), rng.uniform(0.0036, 0.0046)))
    return out


def tuft(coat, f, at, way, long, wide):
    """A blade that lies on the skin and lifts its point off it by a hair. Painted like the fur it grows from, and it takes light as the skin
    below it does, so one sees it only where it stands before something else."""
    p = np.array([at], float)
    for _ in range(12):
        g, m = gradient(f, p)
        p -= g * np.clip(f(p), -0.01, 0.01)[:, None]
    n = g[0]
    way = np.array(way, float)
    way = way - n * (way @ n) * 0.92
    way = way / np.linalg.norm(way)
    side = np.cross(n, way)
    side /= np.linalg.norm(side)
    root = p[0] - n * 0.0014 - way * wide * 0.6
    pts = np.array([root + side * wide, root + n * wide * 0.55, root - side * wide, root + way * long + n * (0.0014 + 0.06 * long)])
    t = np.array([[0, 3, 1], [1, 3, 2], [0, 2, 3]])
    nn = [n + side * 0.25, n, n - side * 0.25, n + way * 0.2]
    if np.dot(np.cross(pts[3] - pts[0], pts[1] - pts[0]), n) < 0:
        t = t[:, ::-1]
    from scipy.spatial import cKDTree
    fur = np.flatnonzero(coat.n @ n > 0.2)
    tree = cKDTree(coat.v[fur])
    k = fur[tree.query(p[0])[1]]
    piece = coat.label[np.flatnonzero((coat.t == k).any(1))[0]]
    own = np.unique(coat.t[coat.label == piece])
    # the hair of a tuft is that of the skin below it: the sheet is laid on as it lies there
    corner = own[np.argsort(np.linalg.norm(coat.v[own] - p[0], axis=1))[:8]]
    flat = np.stack([(coat.v[corner] - p[0]) @ side, (coat.v[corner] - p[0]) @ way], 1)
    lie, *_ = np.linalg.lstsq(np.column_stack([flat, np.ones(len(flat))]), coat.uv[corner], rcond=None)
    away = pts - p[0]
    uv = np.column_stack([away @ side, away @ way * 0.35, np.ones(len(pts))]) @ lie
    part = Part(pts, nn, t, 'fur', np.repeat(coat.w[k:k + 1], len(pts), 0), uv)
    part.root = k
    return part


#: Where the whiskers of its left side begin and end, from the highest to the lowest. On the other side the lowest one is missing.
WHISKERS = [((0.0195, 0.2905, 0.2460), (0.0800, 0.3130, 0.1960)), ((0.0222, 0.2880, 0.2440), (0.0920, 0.2960, 0.1840)), ((0.0218, 0.2845, 0.2438), (0.0900, 0.2760, 0.1850)), ((0.0190, 0.2812, 0.2445), (0.0740, 0.2570, 0.1960))]
#: Points of each: three rings of three, and the end.
WHISKER = 10


def whisker(m, a, b):
    """A thin horn that bows: first out of the lip, then back, and its end hangs a little. The game lets it shrink into the lip while
    nobody is near enough to see it well."""
    a, b = (np.array(on_head(x * m, y, z)) for x, y, z in (a, b))
    over = a + (b - a) * 0.5 + [0.014 * m, 0.0075, 0.013]
    on = lambda t: a * (1 - t) ** 2 + over * 2 * t * (1 - t) + b * t * t
    points, normals = [], []
    for t, wide in ((0, 0.00060), (0.36, 0.00050), (0.70, 0.00034)):
        way = on(t + 0.02) - on(t)
        way = way / np.linalg.norm(way)
        x = np.cross(way, [0, 1.0, 0])
        x /= np.linalg.norm(x)
        ring = [x * np.cos(f) + np.cross(way, x) * np.sin(f) for f in np.arange(3) / 3 * 2 * np.pi]
        points += [on(t) + q * wide for q in ring]
        normals += ring
    t = []
    for k in range(3):
        j = (k + 1) % 3
        for r in (0, 3):
            t += [[r + k, r + j, r + 3 + j], [r + k, r + 3 + j, r + 3 + k]]
        t += [[6 + k, 6 + j, 9]]
    t = np.array(t)
    p = np.array([*points, b])
    if np.dot(np.cross(p[t[0][1]] - p[t[0][0]], p[t[0][2]] - p[t[0][0]]), normals[0]) < 0:
        t = t[:, ::-1]
    return Part(p, [*normals, b - a], t, 'whisker', 'head')


# --- all of it ----------------------------------------------------------------------------------------------------------------

def dressed(coat):
    """Everything near one sees, as one part. `follow` says for each point which point of the coat it goes along with when a
    pose puts the skin in its place, or -1."""
    f = figure.volume(Pose())
    skin_ = coat.part()
    parts, follow = [skin_], [coat.of]
    more = [scar(coat), nose(), *mouth(coat), *teeth(), *tongue()]
    for s in 'lr':
        more += [rim(coat, s), iris(s), *lids(coat, s)]
    parts += more
    follow += [np.full(len(p.v), -1) for p in more]
    for one in tufts():
        part = tuft(coat, f, *one)
        parts.append(part)
        follow.append(np.full(len(part.v), part.root))
    hairs = [whisker(m, *one) for m in (1, -1) for k, one in enumerate(WHISKERS) if m == 1 or k < 3]
    parts += hairs
    follow += [np.full(len(p.v), -1) for p in hairs]
    eyes = [pupil(s, 0.0028, 0.0125) for s in 'lr']
    parts += eyes
    follow += [np.full(len(p.v), -1) for p in eyes]
    whole = join(parts)
    whole.follow = np.concatenate(follow)
    whole.whiskers = [len(whole.v) - 2 * (PUPIL + 1) - WHISKER * len(hairs), len(hairs)]
    whole.pupils = [len(whole.v) - 2 * (PUPIL + 1), len(whole.v) - (PUPIL + 1)]
    return whole


# --- from afar ----------------------------------------------------------------------------------------------------------------

def outline(triangles):
    """The cat as one sees it from the other side of the street: a skin without a picture, white or black, and two eyes.
    An eye is a disc of ten points right behind those of the skin, first the left one. The game makes it flat when the cat shuts it."""
    f = figure.volume(Pose())
    lo, hi = figure.bounds(Pose(), 0.05)
    piece = skin(f, lo, hi, 0.0038, triangles, seams=[lambda p: np.clip(-white(p) * 0.02, -0.02, 0.02)], half=False, small=0.011, large=0.085,
                 wish=lambda p, n: 1.3 - 0.45 * ramp(p @ [0, 0.55, 1.0], 0.270, 0.330), spread=0.040, rounds=9)
    v, t = piece.v, piece.t
    is_white = white(v[t].mean(1)) > 0
    key, src, edge, corners = {}, [], [], np.empty_like(t)
    for i, tri in enumerate(t):
        for c, j in enumerate(tri):
            k = (j, bool(is_white[i]))
            if k not in key:
                key[k] = len(src)
                src.append(j)
                edge.append(1.0 if is_white[i] else 0.0)
            corners[i, c] = key[k]
    w = rigging.even(rigging.field(v), t, 1, 0.5)
    fur = Part(v[src], piece.n[src], corners, 'plain', w[src], edge=np.array(edge), stiff=False)
    parts, follow = [fur], [np.array(src)]
    for s in 'lr':
        turn = looking(s)
        for dress, wide, high, out, count in (('iris', 0.0185, 0.0150, 0.0035, 6), ('pupil', 0.0045, 0.0125, 0.0050, 4)):
            a = np.arange(count) / count * 2 * np.pi
            p = EYE[s] + (np.stack([wide * np.cos(a), high * np.sin(a), np.full(count, GLOBE + out)], 1)) @ turn.T
            parts.append(Part(p, np.tile(turn[:, 2], (count, 1)), [[0, k, k + 1] for k in range(1, count - 1)], dress, f'eye_{s}', edge=np.full(count, 0.1)))
            follow.append(np.full(count, -1))
    nose = np.array([[0.008, 0.303, 0.2535], [-0.008, 0.303, 0.2535], [0, 0.293, 0.2545]])
    parts.append(Part([on_head(*q) for q in nose], np.tile([0, 0.2, 1.0], (3, 1)), [[0, 1, 2]], 'nose', 'head', edge=np.full(3, 0.4)))
    follow.append(np.full(3, -1))
    whole = join(parts)
    whole.follow = np.concatenate(follow)
    whole.coat = Part(v, piece.n, t, 'plain', w)
    return whole
