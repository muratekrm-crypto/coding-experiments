"""FlightGear model XML -> scene graph emulation (tools/M, reusable).

Rebuilds the node graph FlightGear/SimGear creates when it loads a model XML:
  file group [align(<offsets>)] -> AC objects (named groups, geometry baked in the AC root frame,
  converted to the FG frame X aft / Y right / Z up) + <model> submodels (align + name + condition
  switch) ; then every <animation> is *installed* like SGAnimation::installInGroup does: the matched
  children of each parent are moved into one new animation group (named by the animation's <name>,
  so later animations can reference it). Order semantics therefore match FlightGear exactly
  (first animation = outermost transform).

    from fgmodel import ModelLoader
    ml = ModelLoader(paths, static_props={'sim/model/variant': 0}, skip_models=['Pontoon'])
    root = ml.load('/path/Models/c172p.xml')

Property references are resolved to absolute paths (aliases, <params>, <overlay>, property-base).
"""
import os
import re
import numpy as np

from fgxml import load_props, PNode, to_bool
from ac3d import load_ac

# Animation types we translate. Everything else is ignored (listed in the report).
TRANSFORM_TYPES = {'rotate', 'knob', 'translate', 'slider', 'spin', 'scale', 'select', 'range', 'billboard',
                   'flash', 'timed', 'locked-track', 'dist-scale'}
STATE_TYPES = {'material', 'textranslate', 'texrotate', 'texmultiple', 'blend', 'alpha-test'}
IGNORED_TYPES = {'pick', 'noshadow', 'shader', 'light', 'interaction', 'touch', 'enable-hot', 'shadow',
                 'rembrandt', 'tracking', 'trail'}

AC_TO_FG = np.array([[1, 0, 0, 0], [0, 0, -1, 0], [0, 1, 0, 0], [0, 0, 0, 1]], float)  # (x,y,z)_ac -> (x,-z,y)


class FGNode:
    __slots__ = ('kind', 'name', 'children', 'parent', 'mat', 'geom', 'anim', 'cond', 'ctx', 'effect', 'src',
                 'uid')
    _uid = 0

    def __init__(self, kind, name='', parent=None):
        self.kind = kind          # group | geom | align | switch | anim
        self.name = name
        self.children = []
        self.parent = parent
        self.mat = None           # align matrix (FG frame)
        self.geom = None          # (ACFile, ACObject, texture dirs)
        self.anim = None          # animation PNode
        self.cond = None          # condition PNode (switch)
        self.ctx = None           # ModelCtx of the XML that created the node
        self.effect = None        # effect spec (dict) for geometry below
        self.src = ''
        FGNode._uid += 1
        self.uid = FGNode._uid

    def add(self, c):
        c.parent = self
        self.children.append(c)
        return c

    def walk(self):
        yield self
        for c in self.children:
            yield from c.walk()

    def __repr__(self):
        return f'<FGNode {self.kind} {self.name!r} kids={len(self.children)}>'


class ModelCtx:
    """One loaded model XML file (property tree for aliases/params, directories for lookups)."""

    def __init__(self, path, props, parent=None):
        self.path = path
        self.props = props
        self.dir = os.path.dirname(path)
        self.parent = parent
        self.texture_dirs = [self.dir]
        tp = props.get('texture-path') if props is not None else None
        if tp:
            self.texture_dirs.insert(0, os.path.normpath(os.path.join(self.dir, tp.strip())))


def offsets_matrix(off):
    """<offsets> -> 4x4 (FG frame). SimGear: rotate(pitch about Y, roll about X, heading about Z) then translate."""
    if off is None:
        return None
    p = np.radians(off.get('pitch-deg', 0.0, float) or 0.0)
    r = np.radians(off.get('roll-deg', 0.0, float) or 0.0)
    h = np.radians(off.get('heading-deg', 0.0, float) or 0.0)
    x = off.get('x-m', 0.0, float) or 0.0
    y = off.get('y-m', 0.0, float) or 0.0
    z = off.get('z-m', 0.0, float) or 0.0

    def rot(axis, a):
        c, s = np.cos(a), np.sin(a)
        m = np.eye(3)
        if axis == 0:
            m[1, 1], m[1, 2], m[2, 1], m[2, 2] = c, -s, s, c
        elif axis == 1:
            m[0, 0], m[0, 2], m[2, 0], m[2, 2] = c, s, -s, c
        else:
            m[0, 0], m[0, 1], m[1, 0], m[1, 1] = c, -s, s, c
        return m
    # OSG q1*q2*q3 (row vectors) = apply pitch first, then roll, then heading (fixed axes)
    R = rot(2, h) @ rot(0, r) @ rot(1, p)
    M = np.eye(4)
    M[:3, :3] = R
    M[:3, 3] = (x, y, z)
    return M


class ModelLoader:
    def __init__(self, paths, static_props=None, skip_models=(), skip_objects=(), skip_paths=(), log=print,
                 param_overrides=None):
        self.paths = paths
        self.static_props = dict(static_props or {})
        self.skip_models = set(skip_models)       # <model><name> values to drop
        self.skip_objects = set(skip_objects)     # AC object names to drop
        self.skip_paths = [re.compile(p) for p in skip_paths]   # regex on submodel <path>
        self.param_overrides = dict(param_overrides or {})       # 'params/foo/bar' -> property path
        self.log = log
        self.ac_cache = {}
        self.stats = {'animations': {}, 'ignored': {}, 'unmatched': [], 'models': 0, 'ac': 0}
        self.lights = []          # compositor <light> definitions (position etc., FG frame + node)

    # -- files -------------------------------------------------------------------------------
    def _ac(self, path):
        if path not in self.ac_cache:
            self.ac_cache[path] = load_ac(path)
            self.stats['ac'] += 1
        return self.ac_cache[path]

    def load(self, path, overlay=None, parent_ctx=None, depth=0):
        """Load a model (.xml or .ac) -> FGNode group."""
        if depth > 24:
            raise RuntimeError('model include depth exceeded')
        if path.lower().endswith('.ac'):
            return self._load_ac_group(path, None)
        props = load_props(path, lambda p, b: self.paths.resolve(p, b))
        if overlay is not None:
            _apply_overlay(props, overlay)
        for k, v in self.param_overrides.items():
            if ':' in k:
                fn, k = k.split(':', 1)
                if os.path.basename(path) != fn:
                    continue
            n = props.node(k)
            if n is not None:
                n.value = v
                n.attrs.pop('alias', None)
        ctx = ModelCtx(path, props, parent_ctx)
        self.stats['models'] += 1
        off = props.child('offsets')
        group = FGNode('align' if off is not None else 'group', os.path.basename(path))
        group.ctx = ctx
        group.src = path
        if off is not None:
            group.mat = offsets_matrix(off)
        mp = props.get('path')
        if mp:
            rp = self.paths.resolve(mp, ctx.dir)
            if rp is None:
                self.log(f'[fgmodel] missing model path {mp} (from {path})')
            elif rp.lower().endswith('.xml'):
                group.add(self.load(rp, None, ctx, depth + 1))
            else:
                group.add(self._load_ac_group(rp, ctx))
        for m in props.kids('model'):
            name = m.get('name', '') or ''
            sp = m.get('path', '') or ''
            if name in self.skip_models or any(r.search(sp) for r in self.skip_paths):
                continue
            rp = self.paths.resolve(sp, ctx.dir)
            if rp is None:
                self.log(f'[fgmodel] missing submodel {sp} (from {os.path.basename(path)})')
                continue
            try:
                sub = self.load(rp, m.child('overlay'), ctx, depth + 1)
            except Exception as e:  # noqa: BLE001
                self.log(f'[fgmodel] submodel {sp} failed: {e}')
                continue
            node = sub
            off = m.child('offsets')
            if off is not None:
                al = FGNode('align', name)
                al.mat = offsets_matrix(off)
                al.add(sub)
                node = al
            node.name = name
            cond = m.child('condition')
            if cond is not None:
                sw = FGNode('switch', 'submodel condition switch')
                sw.cond = cond
                sw.ctx = ctx
                sw.add(node)
                node = sw
            group.add(node)
        for L in props.kids('light'):
            self.lights.append((L, ctx, group))
        for a in props.kids('animation'):
            self._install(group, a, ctx)
        for e in props.kids('effect'):
            self._apply_effect(group, e, ctx)
        return group

    def _load_ac_group(self, path, ctx):
        ac = self._ac(path)
        g = FGNode('group', os.path.basename(path))
        g.src = path
        tdirs = [os.path.dirname(path)] + (ctx.texture_dirs if ctx else [])

        def mk(obj, parent):
            if obj.name in self.skip_objects:
                return
            n = FGNode('group', obj.name)
            if obj.type == 'world':
                n.name = obj.name or 'world'
            if obj.ntris or obj.lines:
                leaf = FGNode('geom', obj.name)
                leaf.geom = (ac, obj, tdirs)
                n.add(leaf)
            for k in obj.kids:
                mk(k, n)
            parent.add(n)
        mk(ac.root, g)
        return g

    # -- animations --------------------------------------------------------------------------
    def _install(self, group, a, ctx):
        typ = (a.get('type', '') or '').strip()
        st = self.stats
        if typ in IGNORED_TYPES or (typ not in TRANSFORM_TYPES and typ not in STATE_TYPES):
            st['ignored'][typ] = st['ignored'].get(typ, 0) + 1
            return
        st['animations'][typ] = st['animations'].get(typ, 0) + 1
        names = [n.text() for n in a.kids('object-name') if n.text()]
        aname = (a.get('name', '') or '').strip()
        if not names:
            # applies to the whole model group: wrap all current children
            an = FGNode('anim', aname)
            an.anim, an.ctx = a, ctx
            kids = list(group.children)
            group.children = []
            for k in kids:
                an.add(k)
            group.add(an)
            return
        found = [False]
        done = set()

        def visit(node):
            for c in list(node.children):
                if c.kind != 'geom':
                    visit(c)
            anim_group = None
            for nm in names:
                for i in range(len(node.children) - 1, -1, -1):
                    c = node.children[i]
                    if c.uid in done or c.kind == 'geom':
                        continue
                    if c.name == nm:
                        found[0] = True
                        done.add(c.uid)
                        if anim_group is None:
                            anim_group = FGNode('anim', aname)
                            anim_group.anim, anim_group.ctx = a, ctx
                            idx = i
                        node.children.pop(i)
                        if i < idx:
                            idx -= 1
                        anim_group.children.append(c)
                        c.parent = anim_group
            if anim_group is not None:
                # keep object-name order (timed animations rely on it)
                order = {nm: k for k, nm in enumerate(names)}
                anim_group.children.sort(key=lambda c: order.get(c.name, 1 << 30))
                anim_group.parent = node
                node.children.insert(min(idx, len(node.children)), anim_group)
        visit(group)
        if not found[0]:
            st['unmatched'].append((typ, names[:3], os.path.basename(ctx.path)))

    def _apply_effect(self, group, e, ctx):
        names = set(n.text() for n in e.kids('object-name'))
        inh = e.get('inherits-from', '')
        if not inh:
            return
        spec = {'inherits': inh.strip(), 'ctx': ctx, 'node': e}
        for node in group.walk():
            if node.kind != 'geom' and node.name in names:
                if node.effect is None:
                    node.effect = spec


def _apply_overlay(props, overlay):
    """Merge an <overlay> subtree into a loaded props tree (values replace, new nodes appended)."""
    def merge(dst, src):
        for c in src.children:
            d = dst.child(c.name, c.index)
            if d is None:
                d = PNode(c.name, c.index, c.value, dict(c.attrs), dst, c.file)
                dst.children.append(d)
            else:
                if c.text() != '' or not c.children:
                    d.value = c.value
                    d.attrs = dict(c.attrs)
            merge(d, c)
    merge(props, overlay)


# ------------------------------------------------------------------------------------------
# Property path resolution helpers (used by the animation compiler)

def prop_path(node):
    """Absolute property path from a <property> (or similar) element, following aliases/params."""
    if node is None:
        return None
    n = node.resolve_alias() if 'alias' in node.attrs else node
    if n is None:
        return None
    t = n.text()
    if not t:
        return None
    t = t.strip()
    while t.startswith('/'):
        t = t[1:]
    t = re.sub(r'\[0\]', '', t)
    return t
