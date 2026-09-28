"""AC3D (.ac) reader for FlightGear models (tools/M, reusable).

    from ac3d import load_ac
    ac = load_ac('/path/model.ac')     # ACFile: materials, objects (flat list, parent links)
    for o in ac.objects: o.name, o.verts (N,3 AC-root frame), o.tris (T,3), o.tri_uv (T,3,2) ...

Semantics follow OpenSceneGraph's ac3d plugin as used by FlightGear:
 * object `rot` (row-major 3x3, v' = R v) and `loc` are accumulated down the hierarchy and baked
   into the vertices (vertices end up in the AC file's root frame, Y up).
 * SURF flags: low nibble 0 = polygon, 1 = closed line, 2 = line; 0x10 = smooth shaded; 0x20 = two sided.
 * texrep/texoff: uv' = texoff + texrep * uv.   crease default 61 deg.
 * Polygons are triangulated (fan for convex, ear clipping otherwise).
FlightGear frame: (X aft, Y right, Z up) = (x_ac, -z_ac, y_ac).
"""
import numpy as np

DEFAULT_CREASE = 61.0


class ACMaterial:
    __slots__ = ('name', 'rgb', 'amb', 'emis', 'spec', 'shi', 'trans')

    def __init__(self, name, rgb, amb, emis, spec, shi, trans):
        self.name, self.rgb, self.amb, self.emis, self.spec, self.shi, self.trans = name, rgb, amb, emis, spec, shi, trans

    def to_dict(self):
        return {'name': self.name, 'rgb': list(self.rgb), 'amb': list(self.amb), 'emis': list(self.emis),
                'spec': list(self.spec), 'shi': self.shi, 'trans': self.trans}


class ACObject:
    def __init__(self, typ, parent=None):
        self.type = typ
        self.name = ''
        self.parent = parent
        self.kids = []
        self.data = ''
        self.texture = None
        self.texrep = (1.0, 1.0)
        self.texoff = (0.0, 0.0)
        self.rot = None
        self.loc = None
        self.crease = DEFAULT_CREASE
        self.hidden = False
        self.world = np.eye(4)          # AC-root transform of this object (rot/loc chain)
        self.verts = np.zeros((0, 3))   # baked into AC-root frame
        self.tris = np.zeros((0, 3), np.int32)
        self.tri_uv = np.zeros((0, 3, 2), np.float32)
        self.tri_mat = np.zeros((0,), np.int32)
        self.tri_flags = np.zeros((0,), np.uint8)
        self.tri_poly = np.zeros((0,), np.int32)   # source polygon index (for n-gon flat normals)
        self.poly_normals = np.zeros((0, 3))
        self.lines = []                             # list of vertex-index lists (line surfaces)

    @property
    def ntris(self):
        return len(self.tris)

    def __repr__(self):
        return f'<ACObject {self.type} {self.name!r} v={len(self.verts)} t={len(self.tris)} kids={len(self.kids)}>'


class ACFile:
    def __init__(self, path):
        self.path = path
        self.materials = []
        self.objects = []      # all objects (depth-first order)
        self.root = None

    def by_name(self, name):
        return [o for o in self.objects if o.name == name]


def _unquote(s):
    s = s.strip()
    if len(s) >= 2 and s[0] == '"' and s[-1] == '"':
        return s[1:-1]
    return s


def load_ac(path):
    with open(path, 'rb') as f:
        raw = f.read()
    text = raw.decode('latin-1')
    lines = text.splitlines()
    ac = ACFile(path)
    if not lines or not lines[0].startswith('AC3D'):
        raise ValueError(f'not an AC3D file: {path}')
    i = 1
    n = len(lines)
    # materials
    while i < n and lines[i].startswith('MATERIAL'):
        ac.materials.append(_parse_material(lines[i]))
        i += 1
    stack = []   # (object, kids_remaining)
    root = None
    while i < n:
        line = lines[i].strip()
        i += 1
        if not line:
            continue
        if line.startswith('MATERIAL'):
            ac.materials.append(_parse_material(line))
            continue
        if not line.startswith('OBJECT'):
            continue
        typ = line.split(None, 1)[1].strip() if ' ' in line else 'poly'
        parent = stack[-1][0] if stack else None
        obj = ACObject(typ, parent)
        if parent is not None:
            parent.kids.append(obj)
        else:
            root = obj
        ac.objects.append(obj)
        nkids = 0
        # object body
        while i < n:
            line = lines[i].strip()
            i += 1
            if not line:
                continue
            tok, _, rest = line.partition(' ')
            if tok == 'name':
                obj.name = _unquote(rest)
            elif tok == 'data':
                cnt = int(rest)
                buf = []
                got = 0
                while got < cnt and i < n:
                    buf.append(lines[i])
                    got += len(lines[i]) + 1
                    i += 1
                obj.data = '\n'.join(buf)
            elif tok == 'texture':
                if obj.texture is None:
                    t = rest.strip()
                    if t.startswith('"'):
                        t = t[1:t.index('"', 1)] if '"' in t[1:] else t[1:]
                    else:
                        t = t.split()[0]
                    obj.texture = t
            elif tok == 'texrep':
                v = rest.split()
                obj.texrep = (float(v[0]), float(v[1]))
            elif tok == 'texoff':
                v = rest.split()
                obj.texoff = (float(v[0]), float(v[1]))
            elif tok == 'rot':
                obj.rot = np.array([float(x) for x in rest.split()[:9]]).reshape(3, 3)
            elif tok == 'loc':
                obj.loc = np.array([float(x) for x in rest.split()[:3]])
            elif tok == 'crease':
                obj.crease = float(rest)
            elif tok == 'hidden':
                obj.hidden = True
            elif tok in ('locked', 'folded', 'url', 'subdiv', 'shader'):
                pass
            elif tok == 'numvert':
                cnt = int(rest)
                if cnt:
                    arr = np.array(' '.join(lines[i:i + cnt]).split(), dtype=np.float64)
                    # AC3Dc-style vertex normals (6 numbers per line) are ignored
                    per = len(arr) // cnt if cnt else 3
                    obj.verts = arr.reshape(cnt, per)[:, :3].copy()
                i += cnt
            elif tok == 'numsurf':
                i = _parse_surfaces(obj, lines, i, int(rest))
            elif tok == 'kids':
                nkids = int(rest)
                break
        # finalize transform
        m = np.eye(4)
        if obj.rot is not None:
            m[:3, :3] = obj.rot
        if obj.loc is not None:
            m[:3, 3] = obj.loc
        obj.world = (parent.world @ m) if parent is not None else m
        if len(obj.verts):
            w = obj.world
            obj.verts = obj.verts @ w[:3, :3].T + w[:3, 3]
        if stack:
            stack[-1][1] -= 1
        if nkids > 0:
            stack.append([obj, nkids])
        while stack and stack[-1][1] <= 0:
            stack.pop()
    ac.root = root
    for o in ac.objects:
        _poly_normals(o)
    return ac


def _parse_material(line):
    # MATERIAL "name" rgb r g b  amb r g b  emis r g b  spec r g b  shi n  trans t
    q1 = line.find('"')
    q2 = line.find('"', q1 + 1)
    name = line[q1 + 1:q2] if q1 >= 0 and q2 > q1 else ''
    toks = line[q2 + 1:].split() if q2 > 0 else line.split()[2:]
    d = {}
    k = 0
    while k < len(toks):
        t = toks[k]
        if t in ('rgb', 'amb', 'emis', 'spec'):
            d[t] = tuple(float(x) for x in toks[k + 1:k + 4])
            k += 4
        elif t in ('shi', 'trans'):
            d[t] = float(toks[k + 1])
            k += 2
        else:
            k += 1
    return ACMaterial(name, d.get('rgb', (0.8, 0.8, 0.8)), d.get('amb', (0.2, 0.2, 0.2)), d.get('emis', (0, 0, 0)),
                      d.get('spec', (0, 0, 0)), d.get('shi', 0.0), d.get('trans', 0.0))


def _parse_surfaces(obj, lines, i, nsurf):
    polys, puv, pmat, pflag = [], [], [], []
    lines_out = []
    n = len(lines)
    s = 0
    while s < nsurf and i < n:
        line = lines[i]
        i += 1
        if not line.startswith('SURF'):
            continue
        flags = int(line.split()[1], 0)
        mat = 0
        cnt = 0
        while i < n:
            l2 = lines[i]
            i += 1
            if l2.startswith('mat'):
                mat = int(l2.split()[1])
            elif l2.startswith('refs'):
                cnt = int(l2.split()[1])
                break
        refs = lines[i:i + cnt]
        i += cnt
        s += 1
        if cnt == 0:
            continue
        vals = ' '.join(refs).split()
        kind = flags & 0x0F
        if kind != 0 and kind != 4:
            lines_out.append([int(x) for x in vals[0::3]])
            continue
        if cnt < 3 or len(vals) != cnt * 3:
            continue
        polys.append([int(x) for x in vals[0::3]])
        puv.append([(float(a), float(b)) for a, b in zip(vals[1::3], vals[2::3])])
        pmat.append(mat)
        pflag.append(flags & 0x30)
    obj.lines = lines_out
    _triangulate(obj, polys, puv, pmat, pflag)
    return i


def _triangulate(obj, polys, puv, pmat, pflag):
    obj._polys = polys
    if not polys:
        return
    verts = obj.verts
    nv = len(verts)
    tv, tuv, tm, tf, tp = [], [], [], [], []
    sizes = np.array([len(p) for p in polys])
    pm = np.array(pmat, np.int32)
    pf = np.array(pflag, np.uint8)
    # triangles
    t3 = np.nonzero(sizes == 3)[0]
    if len(t3):
        tv.append(np.array([polys[k] for k in t3], np.int64))
        tuv.append(np.array([puv[k] for k in t3], np.float32))
        tm.append(pm[t3]); tf.append(pf[t3]); tp.append(t3)
    # quads: pick the diagonal keeping both halves facing the same way
    q4 = np.nonzero(sizes == 4)[0]
    if len(q4):
        qi = np.array([polys[k] for k in q4], np.int64)
        qu = np.array([puv[k] for k in q4], np.float32)
        qi_c = np.clip(qi, 0, max(nv - 1, 0))
        p = verts[qi_c] if nv else np.zeros(qi.shape + (3,))
        n1 = np.cross(p[:, 1] - p[:, 0], p[:, 2] - p[:, 0])
        n2 = np.cross(p[:, 2] - p[:, 0], p[:, 3] - p[:, 0])
        alt = np.einsum('ij,ij->i', n1, n2) < 0
        a = np.where(alt[:, None], np.array([0, 1, 3]), np.array([0, 1, 2]))
        b = np.where(alt[:, None], np.array([1, 2, 3]), np.array([0, 2, 3]))
        r = np.arange(len(q4))[:, None]
        tv.append(np.concatenate([qi[r, a], qi[r, b]]))
        tuv.append(np.concatenate([qu[r, a], qu[r, b]]))
        tm.append(np.concatenate([pm[q4], pm[q4]])); tf.append(np.concatenate([pf[q4], pf[q4]]))
        tp.append(np.concatenate([q4, q4]))
    # n-gons
    ng = np.nonzero(sizes > 4)[0]
    if len(ng):
        gv, guv, gm, gf, gp = [], [], [], [], []
        for k in ng:
            idx = polys[k]
            for (a, b, c) in _earclip(verts, idx):
                gv.append((idx[a], idx[b], idx[c]))
                guv.append((puv[k][a], puv[k][b], puv[k][c]))
                gm.append(pmat[k]); gf.append(pflag[k]); gp.append(k)
        if gv:
            tv.append(np.array(gv, np.int64)); tuv.append(np.array(guv, np.float32))
            tm.append(np.array(gm, np.int32)); tf.append(np.array(gf, np.uint8)); tp.append(np.array(gp))
    tris = np.concatenate(tv).astype(np.int32)
    ok = np.all((tris >= 0) & (tris < nv), axis=1)
    uvs = np.concatenate(tuv)
    if obj.texrep != (1.0, 1.0) or obj.texoff != (0.0, 0.0):
        uvs[..., 0] = obj.texoff[0] + obj.texrep[0] * uvs[..., 0]
        uvs[..., 1] = obj.texoff[1] + obj.texrep[1] * uvs[..., 1]
    obj.tris = tris[ok]
    obj.tri_uv = uvs[ok]
    obj.tri_mat = np.concatenate(tm).astype(np.int32)[ok]
    obj.tri_flags = np.concatenate(tf).astype(np.uint8)[ok]
    obj.tri_poly = np.concatenate(tp).astype(np.int32)[ok]


def _quad(verts, idx):
    try:
        p = verts[idx]
    except IndexError:
        return [(0, 1, 2), (0, 2, 3)]
    # choose the diagonal that keeps both triangles facing the same way (handles concave quads)
    n1 = np.cross(p[1] - p[0], p[2] - p[0])
    n2 = np.cross(p[2] - p[0], p[3] - p[0])
    if np.dot(n1, n2) >= 0:
        return [(0, 1, 2), (0, 2, 3)]
    return [(0, 1, 3), (1, 2, 3)]


def _earclip(verts, idx):
    n = len(idx)
    try:
        p = verts[idx]
    except IndexError:
        return [(0, k, k + 1) for k in range(1, n - 1)]
    # Newell normal
    nrm = np.zeros(3)
    for k in range(n):
        a, b = p[k], p[(k + 1) % n]
        nrm += np.array([(a[1] - b[1]) * (a[2] + b[2]), (a[2] - b[2]) * (a[0] + b[0]), (a[0] - b[0]) * (a[1] + b[1])])
    ln = np.linalg.norm(nrm)
    if ln < 1e-12:
        return [(0, k, k + 1) for k in range(1, n - 1)]
    nrm /= ln
    ax = int(np.argmax(np.abs(nrm)))
    u, v = [(1, 2), (2, 0), (0, 1)][ax]
    pts = p[:, [u, v]]
    if nrm[ax] < 0:
        pts = pts[:, ::-1].copy()
    rem = list(range(n))
    out = []

    def cross(o, a, b):
        return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])

    guard = 0
    while len(rem) > 3 and guard < n * n:
        guard += 1
        m = len(rem)
        clipped = False
        for k in range(m):
            i0, i1, i2 = rem[(k - 1) % m], rem[k], rem[(k + 1) % m]
            a, b, c = pts[i0], pts[i1], pts[i2]
            if cross(a, b, c) <= 1e-14:
                continue
            ok = True
            for j in rem:
                if j in (i0, i1, i2):
                    continue
                q = pts[j]
                if cross(a, b, q) >= 0 and cross(b, c, q) >= 0 and cross(c, a, q) >= 0:
                    ok = False
                    break
            if ok:
                out.append((i0, i1, i2))
                rem.pop(k)
                clipped = True
                break
        if not clipped:
            break
    if len(rem) >= 3:
        for k in range(1, len(rem) - 1):
            out.append((rem[0], rem[k], rem[k + 1]))
    return out


def _poly_normals(o):
    polys = getattr(o, '_polys', None)
    if hasattr(o, '_polys'):
        del o._polys
    if not polys or not len(o.verts):
        o.poly_normals = np.zeros((0, 3))
        return
    v = o.verts
    nv = len(v)
    out = np.zeros((len(polys), 3))
    sizes = np.array([len(p) for p in polys])
    for k in np.unique(sizes):
        sel = np.nonzero(sizes == k)[0]
        idx = np.clip(np.array([polys[j] for j in sel], np.int64), 0, nv - 1)
        p = v[idx]                       # (S,k,3)
        q = np.roll(p, -1, axis=1)
        out[sel, 0] = np.sum((p[..., 1] - q[..., 1]) * (p[..., 2] + q[..., 2]), axis=1)
        out[sel, 1] = np.sum((p[..., 2] - q[..., 2]) * (p[..., 0] + q[..., 0]), axis=1)
        out[sel, 2] = np.sum((p[..., 0] - q[..., 0]) * (p[..., 1] + q[..., 1]), axis=1)
    ln = np.linalg.norm(out, axis=1)
    ok = ln > 1e-20
    out[ok] /= ln[ok, None]
    o.poly_normals = out


def corner_normals(o, crease_deg=None):
    """Per-corner normals (T,3,3) in the AC-root frame following AC3D smoothing rules."""
    T = len(o.tris)
    if T == 0:
        return np.zeros((0, 3, 3), np.float32)
    v = o.verts
    tri = o.tris
    p0, p1, p2 = v[tri[:, 0]], v[tri[:, 1]], v[tri[:, 2]]
    fn_raw = np.cross(p1 - p0, p2 - p0)
    area = np.linalg.norm(fn_raw, axis=1) * 0.5
    # face normal = polygon normal (consistent for n-gons); fall back to triangle normal
    fn = o.poly_normals[o.tri_poly] if len(o.poly_normals) else np.zeros((T, 3))
    bad = np.linalg.norm(fn, axis=1) < 0.5
    if bad.any():
        tn = fn_raw[bad] / np.maximum(np.linalg.norm(fn_raw[bad], axis=1, keepdims=True), 1e-30)
        fn[bad] = tn
    out = np.repeat(fn[:, None, :], 3, axis=1).astype(np.float64)
    smooth = (o.tri_flags & 0x10) != 0
    if not smooth.any():
        return out.astype(np.float32)
    cosc = np.cos(np.radians(o.crease if crease_deg is None else crease_deg))
    w = np.maximum(area, 1e-12)
    # corners of smooth faces grouped by vertex index
    st = np.nonzero(smooth)[0]
    cv = tri[st].reshape(-1)                  # vertex of each corner
    cf = np.repeat(st, 3)                     # face of each corner
    cc = np.tile(np.arange(3), len(st))       # corner slot
    order = np.argsort(cv, kind='stable')
    cv, cf, cc = cv[order], cf[order], cc[order]
    uniq, start, counts = np.unique(cv, return_index=True, return_counts=True)
    for k in np.unique(counts):
        grp = np.nonzero(counts == k)[0]
        idx = start[grp][:, None] + np.arange(k)[None, :]      # (G,k) corner positions
        faces = cf[idx]                                          # (G,k)
        nr = fn[faces]                                           # (G,k,3)
        wn = nr * w[faces][..., None]
        if k == 1:
            res = nr
        else:
            dots = np.einsum('gid,gjd->gij', nr, nr)             # (G,k,k)
            mask = (dots >= cosc - 1e-6).astype(np.float64)
            res = np.einsum('gij,gjd->gid', mask, wn)
        ln = np.linalg.norm(res, axis=2, keepdims=True)
        res = np.where(ln > 1e-20, res / np.maximum(ln, 1e-30), nr)
        out[cf[idx].reshape(-1), cc[idx].reshape(-1)] = res.reshape(-1, 3)
    return out.astype(np.float32)
