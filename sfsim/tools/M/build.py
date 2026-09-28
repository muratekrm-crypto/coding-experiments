"""FG scene graph -> runtime assets (tools/M, reusable).

Builder(cfg, paths).run() walks the graph produced by fgmodel.ModelLoader and writes
  <out>/model.glb    exterior (+ pilot figures, extras.part='pilot')
  <out>/cockpit.glb  interior (objects/submodels listed in cfg['cockpit'])
  <out>/anim.json    bones (one per animation group, pivots baked, body frame) + texture/material states
  <out>/meta.json    offsets, eye point, lights, liveries, stats, credits

Geometry is in the aircraft BODY frame (+X right, +Y up, -Z forward; origin = FG model origin = JSBSim
VRP): (x,y,z)_body = (y_fg, z_fg, x_fg). Static geometry is merged by material; animated geometry
stays in the same merged meshes and carries a per-vertex bone index (`_BONE` attribute) so the runtime
can skin everything with one draw call per material.
"""
import json
import math
import os
import re
import time

import numpy as np

from ac3d import corner_normals
from animcompile import Compiler, anim_value, tex_value, _num, norm_path
from effects import resolve_effect
from fgmodel import AC_TO_FG, FGNode
from gltf import GLB, ARRAY_BUFFER, ELEMENT_ARRAY_BUFFER
from textures import find_texture, load_image, encode

FG2BODY = np.array([[0, 1, 0], [0, 0, 1], [1, 0, 0]], float)   # body = P @ fg


def srgb_to_linear(c):
    c = np.clip(np.asarray(c, float), 0, 1)
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def body_pt(M, p):
    v = M[:3, :3] @ np.asarray(p, float) + M[:3, 3]
    return FG2BODY @ v


def body_dir(M, d):
    v = FG2BODY @ (M[:3, :3] @ np.asarray(d, float))
    n = np.linalg.norm(v)
    return v / n if n > 1e-12 else v


def r6(v):
    return [round(float(x), 6) for x in v]


ROUGH_BUCKETS = (0.12, 0.3, 0.5, 0.7, 0.9)


def is_static(spec):
    def dyn(x):
        if isinstance(x, list):
            return (len(x) > 0 and x[0] == 'p') or any(dyn(y) for y in x)
        if isinstance(x, dict):
            return any(dyn(v) for v in x.values())
        return False
    return not dyn(spec)


def static_material(spec):
    """Constant material animation -> static overrides {'em','df','al','tex'} (FG colour semantics)."""
    out = {}
    for k in ('em', 'df'):
        c = spec.get(k)
        if c:
            f, o = c.get('f', 1.0), c.get('o', 0.0)
            rgb = [(-1.0 if (not isinstance(v, (int, float)) or v < 0) else max(0.0, min(1.0, v * f + o)))
                   for v in c['rgb']]
            if any(v >= 0 for v in rgb):
                out[k] = rgb
    al = spec.get('al')
    if al and isinstance(al.get('v'), (int, float)):
        out['al'] = max(al.get('min', 0.0), min(al.get('max', 1.0), al['v'] * al.get('f', 1.0) + al.get('o', 0.0)))
    if spec.get('tex'):
        out['tex'] = spec['tex']
    return out


class Batch:
    __slots__ = ('pos', 'nrm', 'uv', 'bone', 'col', 'rough', 'ntri', 'objects')

    def __init__(self):
        self.pos, self.nrm, self.uv, self.bone, self.col, self.rough = [], [], [], [], [], []
        self.ntri = 0
        self.objects = set()


class Builder:
    def __init__(self, cfg, paths, loader, log=print):
        self.cfg = cfg
        self.paths = paths
        self.loader = loader
        self.log = log
        self.C = Compiler(cfg.get('static_props', {}), cfg.get('dynamic'), cfg.get('prop_map'))
        self.bones = [{'n': 'root', 'p': -1, 'pv': [0.0, 0.0, 0.0]}]
        self.states = []
        self.state_keys = {}
        self.batches = {}          # key -> Batch
        self.matdesc = {}          # key -> material descriptor
        self.hidden_axis = set()   # id(ACObject) used as axis definitions
        self.cockpit = set(cfg.get('cockpit', []))
        self.cockpit_rx = [re.compile(p) for p in cfg.get('cockpit_objects', [])]
        self.cockpit_tex = [re.compile(p) for p in cfg.get('cockpit_textures', [])]
        self._pending_sov = None
        self._pending_uv = None
        self.pilot = set(cfg.get('pilot', []))
        self.exterior_force = set(cfg.get('exterior', []))
        self.rules = [(re.compile(r['match']), r) for r in cfg.get('material_rules', [])]
        self.tex_over = cfg.get('texture_overrides', {})     # texture basename -> path
        self.obj_tex_over = cfg.get('object_textures', {})   # object name -> texture path
        self.drop_objects = [re.compile(p) for p in cfg.get('drop_objects', [])]
        self.lod = cfg.get('lod_defaults', {})
        self.stats = {'folded_select_false': 0, 'folded_const': 0, 'anim_bones': 0, 'states': 0}
        self.effect_cache = {}
        self.names = {}

    # ---------------------------------------------------------------------------------------
    def new_bone(self, parent, pivot, name, spec, part=None):
        self.bones.append({'n': name, 'p': parent, 'pv': r6(pivot), 'a': spec})
        self.stats['anim_bones'] += 1
        return len(self.bones) - 1

    def new_state(self, parent_state, name, spec):
        chain = (list(self.states[parent_state]['a']) if parent_state is not None else []) + [spec]
        key = json.dumps(chain, sort_keys=True)
        if key in self.state_keys:
            return self.state_keys[key]
        self.states.append({'n': name, 'a': chain})
        self.stats['states'] += 1
        self.state_keys[key] = len(self.states) - 1
        return len(self.states) - 1

    # ---------------------------------------------------------------------------------------
    def find_named(self, root, name):
        for n in root.walk():
            if n.name == name and n.kind in ('group', 'geom'):
                yield n

    def axis_from_object(self, node, name):
        """SimGear setCenterAndAxisFromObject: first line segment of the named object (file-local FG frame)."""
        root = node
        while root.parent is not None and not (root.ctx is not None and root.kind in ('group', 'align') and
                                               root.src.endswith('.xml') and root is not node):
            root = root.parent
        # search the model file group that contains this animation, then everything
        top = node
        while top.parent is not None:
            top = top.parent
        for scope in (root, top):
            for n in self.find_named(scope, name):
                for g in n.walk():
                    if g.kind != 'geom':
                        continue
                    ac, obj, _ = g.geom
                    pts = None
                    if obj.lines:
                        ln = obj.lines[0]
                        if len(ln) >= 2:
                            pts = obj.verts[[ln[0], ln[1]]]
                    elif len(obj.verts) >= 2:
                        pts = obj.verts[:2]
                    if pts is not None:
                        self.hidden_axis.add(id(obj))
                        p = (AC_TO_FG[:3, :3] @ pts.T).T
                        return 0.5 * (p[0] + p[1]), p[1] - p[0]
        return None

    def center_axis(self, node, a, allow_obj_fallback=True):
        center = np.zeros(3)
        axis = np.zeros(3)
        ax = a.child('axis')
        got = False
        on = None
        if ax is not None and ax.child('object-name') is not None:
            on = ax.get('object-name')
        elif ax is None and allow_obj_fallback and a.child('object-name') is not None:
            on = (a.get('object-name') or '') + '-axis'
        if on:
            r = self.axis_from_object(node, on)
            if r is not None:
                center, axis = r
                got = True
        if not got and ax is not None:
            if ax.child('x1-m') is not None:
                v1 = np.array([_num(ax.get(k), 0.0) for k in ('x1-m', 'y1-m', 'z1-m')])
                v2 = np.array([_num(ax.get(k), 0.0) for k in ('x2-m', 'y2-m', 'z2-m')])
                center = 0.5 * (v1 + v2)
                axis = v2 - v1
            else:
                axis = np.array([_num(ax.get(k), 0.0) for k in ('x', 'y', 'z')])
        c = a.child('center')
        if c is not None:
            center = np.array([_num(c.get(k), center[i]) for i, k in enumerate(('x-m', 'y-m', 'z-m'))])
        n = np.linalg.norm(axis)
        if n > 1e-12:
            axis = axis / n
        return center, axis

    # ---------------------------------------------------------------------------------------
    def anim(self, node, M, bone, state):
        """Returns (M, bone, state) for the subtree or None to drop it."""
        a = node.anim
        C = self.C
        typ = (a.get('type', '') or '').strip()
        name = node.name or (a.get('object-name') or typ)
        cn = a.child('condition')
        cond = C.cond(cn) if cn is not None else True
        pv_parent = self.bones[bone]['pv']

        def with_cond(spec):
            if cond is not True and cond is not False:
                spec['c'] = cond
            return spec

        if typ == 'select':
            if cond is False:
                self.stats['folded_select_false'] += 1
                return None
            if cond is True:
                return M, bone, state
            return M, self.new_bone(bone, pv_parent, name, {'t': 'sel', 'c': cond}), state
        if cond is False and typ in ('rotate', 'knob', 'translate', 'slider', 'scale', 'spin'):
            # never applied: transform stays at its initial value (identity for our purposes)
            return M, bone, state
        if typ in ('rotate', 'knob', 'spin'):
            center, axis = self.center_axis(node, a)
            if np.linalg.norm(axis) < 1e-9:
                return M, bone, state
            if typ == 'spin':
                v = anim_value(C, a, '-rpm')
            else:
                v = anim_value(C, a, '-deg')
            if typ != 'spin' and isinstance(v, (int, float)) and cond is True:
                if abs(v) > 1e-9:
                    M = M @ rot_about(center, axis, math.radians(v))
                self.stats['folded_const'] += 1
                return M, bone, state
            spec = {'t': 'spin' if typ == 'spin' else 'rot', 'v': v, 'ax': r6(body_dir(M, axis))}
            return M, self.new_bone(bone, body_pt(M, center), name, with_cond(spec)), state
        if typ in ('translate', 'slider'):
            center, axis = self.center_axis(node, a)
            if np.linalg.norm(axis) < 1e-9:
                return M, bone, state
            v = anim_value(C, a, '-m')
            if isinstance(v, (int, float)) and cond is True:
                if abs(v) > 1e-9:
                    T = np.eye(4)
                    T[:3, 3] = axis * v
                    M = M @ T
                self.stats['folded_const'] += 1
                return M, bone, state
            spec = {'t': 'tr', 'v': v, 'ax': r6(body_dir(M, axis))}
            return M, self.new_bone(bone, pv_parent, name, with_cond(spec)), state
        if typ == 'scale':
            c = a.child('center')
            center = np.array([_num(c.get(k), 0.0) for k in ('x-m', 'y-m', 'z-m')]) if c is not None else np.zeros(3)
            vals = []
            base_f = _num(a.get('factor'), 1.0)
            base_o = _num(a.get('offset'), 0.0)
            pn = a.child('property')
            src = C.prop_ref(pn) if pn is not None else 0.0
            tab = None
            it = a.child('interpolation')
            if it is not None:
                tab = [[_num(e.get('ind'), 0), _num(e.get('dep'), 0)] for e in it.kids('entry')]
            for ax_ in 'xyz':
                if tab:
                    vals.append(C.fold(['table', src, tab]))
                else:
                    f = _num(a.get(f'{ax_}-factor'), base_f)
                    o = _num(a.get(f'{ax_}-offset'), base_o)
                    lo = _num(a.get(f'{ax_}-min'), 0.0)
                    hi = _num(a.get(f'{ax_}-max'), 1e30)
                    vals.append(C.fold(['clip', C.fold(['+', C.fold(['*', src, f]), o]), lo, hi]))
            # FG x,y,z -> body axes (static rotation assumed axis aligned)
            R = FG2BODY @ M[:3, :3]
            perm = [int(np.argmax(np.abs(R[:, k]))) for k in range(3)]   # fg axis k -> body axis perm[k]
            bv = [1.0, 1.0, 1.0]
            for k in range(3):
                bv[perm[k]] = vals[k]
            if all(isinstance(x, (int, float)) for x in bv) and cond is True:
                if any(abs(x - 1) > 1e-9 for x in bv):
                    S = np.eye(4)
                    for k in range(3):
                        S[k, k] = vals[k]
                    T1 = np.eye(4); T1[:3, 3] = center
                    T2 = np.eye(4); T2[:3, 3] = -center
                    M = M @ T1 @ S @ T2
                return M, bone, state
            spec = {'t': 'sc', 'v': bv}
            return M, self.new_bone(bone, body_pt(M, center), name, with_cond(spec)), state
        if typ == 'range':
            def rv(which):
                p = a.child(f'{which}-property')
                if p is not None:
                    path = norm_path(p.text())
                    base = float(self.lod.get(path, self.lod.get('*', 1500.0 if which == 'max' else 0.0)))
                    return base * _num(a.get(f'{which}-factor'), 1.0)
                return _num(a.get(f'{which}-m'), 0.0 if which == 'min' else 1e9)
            lo, hi = rv('min'), rv('max')
            if lo <= 0 and hi >= 5000:
                return M, bone, state
            return M, self.new_bone(bone, pv_parent, name, {'t': 'rng', 'min': lo, 'max': hi}), state
        if typ == 'billboard':
            sph = str(a.get('spherical', 'true')).strip().lower() not in ('false', '0')
            return M, self.new_bone(bone, body_pt(M, np.zeros(3)), name, {'t': 'bb', 'sph': sph}), state
        if typ == 'flash':
            center, axis = self.center_axis(node, a, False)
            spec = {'t': 'flash', 'ax': r6(body_dir(M, axis if np.linalg.norm(axis) > 0 else [-1, 0, 0])),
                    'pow': _num(a.get('power'), 1.0), 'f': _num(a.get('factor'), 1.0),
                    'o': _num(a.get('offset'), 0.0), 'two': str(a.get('two-sides', 'false')).lower() == 'true',
                    'min': _num(a.get('min'), 0.0), 'max': _num(a.get('max'), 1.0)}
            return M, self.new_bone(bone, body_pt(M, center), name, spec), state
        if typ == 'dist-scale':
            c = a.child('center')
            center = np.array([_num(c.get(k), 0.0) for k in ('x-m', 'y-m', 'z-m')]) if c is not None else np.zeros(3)
            it = a.child('interpolation')
            tab = [[_num(e.get('ind'), 0), _num(e.get('dep'), 0)] for e in it.kids('entry')] if it is not None else None
            spec = {'t': 'dsc', 'tab': tab, 'f': _num(a.get('factor'), 1.0), 'o': _num(a.get('offset'), 0.0),
                    'min': _num(a.get('min'), 0.0), 'max': _num(a.get('max'), 1e9)}
            return M, self.new_bone(bone, body_pt(M, center), name, spec), state
        if typ == 'timed':
            durs = []
            for bd in a.kids('branch-duration-sec'):
                durs.append(_num(bd.text(), 1.0))
            d0 = _num(a.get('duration-sec'), 1.0)
            spec = {'t': 'timed', 'd': durs, 'd0': d0}
            return M, self.new_bone(bone, pv_parent, name, spec), state   # children handled in walk
        if typ == 'locked-track':
            return M, bone, state
        # ---- state animations -------------------------------------------------------------
        if typ == 'material':
            spec = self.material_anim(a)
            if spec is None or cond is False:
                return M, bone, state
            if cond is True and is_static(spec):
                self._pending_sov = static_material(spec)
                return M, bone, state
            if cond is not True:
                spec['c'] = cond
            return M, bone, self.new_state(state, name, spec)
        if typ == 'textranslate':
            v = tex_value(C, a)
            ax = a.child('axis')
            axv = [_num(ax.get('x'), 0.0), -_num(ax.get('y'), 0.0)] if ax is not None else [0.0, 0.0]
            if cond is False:
                return M, bone, state
            if isinstance(v, (int, float)) and cond is True:
                if abs(v) > 1e-12:
                    self._pending_uv = (axv[0] * v, axv[1] * v)
                return M, bone, state
            spec = {'t': 'tt', 'v': v, 'ax': axv}
            return M, bone, self.new_state(state, name, with_cond(spec))
        if typ == 'texrotate':
            v = anim_value(C, a, '-deg')
            c = a.child('center')
            ctr = [_num(c.get('x'), 0.5), 1.0 - _num(c.get('y'), 0.5)] if c is not None else [0.5, 0.5]
            if isinstance(v, (int, float)) and abs(v) < 1e-9:
                return M, bone, state
            spec = {'t': 'trot', 'v': -v if isinstance(v, (int, float)) else ['neg', v], 'ctr': ctr}
            return M, bone, self.new_state(state, name, with_cond(spec))
        if typ == 'blend':
            v = anim_value(C, a, '')
            if isinstance(v, (int, float)):
                self._pending_sov = {'al': max(0.0, min(1.0, 1.0 - v))}
                return M, bone, state
            return M, bone, self.new_state(state, name, with_cond({'t': 'blend', 'v': v}))
        if typ == 'alpha-test':
            self._pending_sov = {'atest': _num(a.get('alpha-factor'), 0.01)}
            return M, bone, state
        return M, bone, state

    def material_anim(self, a):
        C = self.C
        base = (a.get('property-base', '') or '').strip().strip('/')

        def pref(n):
            if n is None:
                return None
            from fgmodel import prop_path
            p = prop_path(n)
            if p is None:
                return None
            full = (base + '/' + p) if base else p
            return C._p(full)

        def color(tag):
            c = a.child(tag)
            if c is None:
                return None
            out = {}
            rgb = []
            for ch in ('red', 'green', 'blue'):
                pv = pref(c.child(ch + '-prop'))
                if pv is not None:
                    rgb.append(pv)
                else:
                    rgb.append(_num(c.get(ch), -1.0))
            out['rgb'] = rgb
            f = pref(c.child('factor-prop'))
            out['f'] = f if f is not None else _num(c.get('factor'), 1.0)
            o = pref(c.child('offset-prop'))
            out['o'] = o if o is not None else _num(c.get('offset'), 0.0)
            return out
        spec = {'t': 'mat'}
        for tag, key in (('diffuse', 'df'), ('ambient', 'amb'), ('emission', 'em'), ('specular', 'sp')):
            c = color(tag)
            if c is not None:
                spec[key] = c
        tr = a.child('transparency')
        if tr is not None:
            av = pref(tr.child('alpha-prop'))
            spec['al'] = {'v': av if av is not None else _num(tr.get('alpha'), 1.0),
                          'f': pref(tr.child('factor-prop')) or _num(tr.get('factor'), 1.0),
                          'o': pref(tr.child('offset-prop')) or _num(tr.get('offset'), 0.0),
                          'min': _num(tr.get('min'), 0.0), 'max': _num(tr.get('max'), 1.0)}
        tex = None
        tp = a.child('texture-prop')
        if tp is not None:
            v = pref(tp)
            if isinstance(v, list) and v[0] == 's':
                tex = v[1]
        elif a.child('texture') is not None:
            tex = a.get('texture').strip()
        if tex:
            spec['tex'] = tex
        if len(spec) == 1:
            return None
        return spec

    # ---------------------------------------------------------------------------------------
    def walk(self, node, M, bone, state, effect, part, sov=None, uvoff=(0.0, 0.0), depth=0):
        if node.kind == 'align' and node.mat is not None:
            M = M @ node.mat
        nm = node.name or ''
        if part == 'exterior' and (nm in self.cockpit or any(r.search(nm) for r in self.cockpit_rx)):
            part = 'cockpit'
        if nm in self.pilot:
            part = 'pilot'
        if nm in self.exterior_force:
            part = 'exterior'
        if any(r.search(nm) for r in self.drop_objects):
            return
        if node.effect is not None:
            effect = node.effect
        if node.kind == 'switch':
            c = self.C.cond(node.cond)
            if c is False:
                return
            if c is not True:
                bone = self.new_bone(bone, self.bones[bone]['pv'], 'switch', {'t': 'sel', 'c': c})
        elif node.kind == 'anim':
            self._pending_sov = None
            self._pending_uv = None
            r = self.anim(node, M, bone, state)
            if r is None:
                return
            M, nb, state = r
            if self._pending_sov:
                sov = dict(sov or {})
                sov.update(self._pending_sov)
            if self._pending_uv:
                uvoff = (uvoff[0] + self._pending_uv[0], uvoff[1] + self._pending_uv[1])
            spec = self.bones[nb].get('a') if nb != bone else None
            bone = nb
            if spec is not None and spec.get('t') == 'timed':
                kids = []
                for k, c in enumerate(node.children):
                    b = self.new_bone(bone, self.bones[bone]['pv'], c.name, {'t': 'tk', 'i': k})
                    kids.append(b)
                    self.walk(c, M, b, state, effect, part, sov, uvoff, depth + 1)
                spec['n'] = len(kids)
                return
        elif node.kind == 'geom':
            self.emit(node, M, bone, state, effect, part, sov, uvoff)
            return
        for c in node.children:
            self.walk(c, M, bone, state, effect, part, sov, uvoff, depth + 1)

    # ---------------------------------------------------------------------------------------
    def effect_spec(self, effect):
        if effect is None:
            return None
        key = (effect['inherits'], effect['ctx'].dir)
        if key not in self.effect_cache:
            e = resolve_effect(effect['inherits'], self.paths, effect['ctx'].dir, effect['node'])
            self.effect_cache[key] = e
        return self.effect_cache[key]

    def emit(self, node, M, bone, state, effect, part, sov=None, uvoff=(0.0, 0.0)):
        ac, obj, tdirs = node.geom
        if obj.ntris == 0 or id(obj) in self.hidden_axis:
            return
        if any(r.search(obj.name or '') for r in self.drop_objects):
            return
        nrm = corner_normals(obj)                          # (T,3,3) AC frame
        tri = obj.tris
        pos = obj.verts[tri]                               # (T,3,3)
        R = FG2BODY @ M[:3, :3] @ AC_TO_FG[:3, :3]
        t = FG2BODY @ M[:3, 3]
        pos = pos @ R.T + t
        nrm = nrm @ R.T
        tri_flip = np.linalg.det(R) < 0
        uv = obj.tri_uv.copy()
        uv[..., 1] = 1.0 - uv[..., 1]
        if uvoff[0] or uvoff[1]:
            uv[..., 0] += uvoff[0]
            uv[..., 1] += uvoff[1]
        sov = sov or {}
        disp = None
        for pat, did in self.cfg.get('displays', {}).items():
            if re.search(pat, obj.name or ''):
                disp = did
        if disp:
            state = None
            u0, u1 = uv[..., 0].min(), uv[..., 0].max()
            v0, v1 = uv[..., 1].min(), uv[..., 1].max()
            uv[..., 0] = (uv[..., 0] - u0) / max(u1 - u0, 1e-9)
            uv[..., 1] = (uv[..., 1] - v0) / max(v1 - v0, 1e-9)
        tex = None
        if obj.name in self.obj_tex_over:
            tex = self.obj_tex_over[obj.name]
        elif obj.texture:
            tb = os.path.basename(obj.texture)
            if tb in self.tex_over:
                tex = self.tex_over[tb]
            else:
                tex = find_texture(obj.texture, tdirs)
                if tex is None:
                    self.log(f'[build] texture not found: {obj.texture} ({obj.name})')
        if sov.get('tex'):
            t2 = find_texture(sov['tex'], tdirs + ([os.path.dirname(tex)] if tex else []))
            if t2:
                tex = t2
        if tex and os.path.basename(tex) in self.tex_over:
            tex = self.tex_over[os.path.basename(tex)]
        eff = self.effect_spec(effect)
        if part == 'exterior' and tex and any(r.search(os.path.basename(tex)) for r in self.cockpit_tex):
            part = 'cockpit'
        if part == 'exterior' and any(r.search(obj.name or '') for r in self.cockpit_rx):
            part = 'cockpit'
        rule = None
        for rx, r in self.rules:
            if rx.search(obj.name or '') or (tex and rx.search(os.path.basename(tex))) or \
                    (r.get('match_material') and any(rx.search(ac.materials[m].name) for m in set(obj.tri_mat.tolist())
                                                      if m < len(ac.materials))):
                rule = r
                break
        dyn_alpha = state is not None and any(('al' in x) or x.get('t') == 'blend' for x in self.states[state]['a'])
        for m in np.unique(obj.tri_mat):
            acm = ac.materials[m] if m < len(ac.materials) else None
            props = self.ac_props(acm, tex, eff, sov, rule)
            if props['alpha'] < 0.01 and not dyn_alpha:
                continue      # invisible (pick hotspots etc.)
            sel = obj.tri_mat == m
            for two in (0, 1):
                s2 = sel & (((obj.tri_flags & 0x20) != 0) == bool(two))
                if not s2.any():
                    continue
                mkey = self.material_key(props, tex, eff, state, bool(two), rule if not disp else {'match': 'display:' + disp, 'display': disp}, part)
                b = self.batches.get(mkey)
                if b is None:
                    b = self.batches[mkey] = Batch()
                p = pos[s2]
                n = nrm[s2]
                u = uv[s2]
                if tri_flip:
                    p = p[:, ::-1]
                    n = n[:, ::-1]
                    u = u[:, ::-1]
                k = len(p) * 3
                b.pos.append(p.reshape(-1, 3).astype(np.float32))
                b.nrm.append(n.reshape(-1, 3).astype(np.float32))
                b.uv.append(u.reshape(-1, 2).astype(np.float32))
                b.bone.append(np.full(k, bone, np.uint16))
                b.col.append(np.tile(np.array(props['color'] + [props['alpha']], np.float32), (k, 1)))
                b.rough.append((props['rough'], len(p)))
                b.ntri += len(p)
                b.objects.add(obj.name)

    def ac_props(self, acm, tex, eff, sov, rule):
        """AC material (+ static overrides) -> PBR-ish values (linear colour, alpha, roughness, emissive)."""
        rule = rule or {}
        rgb = np.array(acm.rgb if acm else (0.8, 0.8, 0.8), float)
        spec = np.array(acm.spec if acm else (0, 0, 0), float)
        shi = acm.shi if acm else 0.0
        trans = acm.trans if acm else 0.0
        emis = np.array(acm.emis if acm else (0, 0, 0), float)
        if 'df' in sov:
            rgb = np.array([sov['df'][i] if sov['df'][i] >= 0 else rgb[i] for i in range(3)])
        if 'em' in sov:
            emis = np.array([sov['em'][i] if sov['em'][i] >= 0 else emis[i] for i in range(3)])
        alpha = 1.0 - trans
        if 'al' in sov:
            alpha = sov['al']
        if tex:
            mx = float(rgb.max())
            col = (rgb / mx) * max(0.85, min(1.0, mx + 0.3)) if mx > 0.05 else np.full(3, 0.9)
        else:
            col = rgb
        if 'color' in rule:
            col = np.array(rule['color'], float)
        s = float(spec.mean())
        rough = math.sqrt(2.0 / (shi + 2.0)) if shi > 0 else 0.9
        rough = rough + (1 - rough) * max(0.0, 0.6 - s * 1.5)
        if eff and eff.get('reflection'):
            rough = min(rough, 0.55 - 0.35 * eff['reflection'])
        if 'roughness' in rule:
            rough = rule['roughness']
        rough = float(np.clip(rough, 0.04, 1.0))
        rough_q = min(ROUGH_BUCKETS, key=lambda x: abs(x - rough))
        em = tuple(round(float(x), 2) for x in srgb_to_linear(emis)) if emis.max() > 0.01 else None
        return {'color': [float(x) for x in srgb_to_linear(col)], 'alpha': float(alpha), 'rough': rough,
                'rough_q': rough_q, 'emis': em, 'atest': sov.get('atest')}

    def material_key(self, props, tex, eff, state, two, rule, part):
        ek = json.dumps(eff, sort_keys=True, default=str) if eff else ''
        amode = 'B' if props['alpha'] < 0.995 else 'O'
        key = (part, tex or '', ek, state, two, rule['match'] if rule else '', props['rough_q'], props['emis'],
               amode, props['atest'])
        if key not in self.matdesc:
            self.matdesc[key] = {'tex': tex, 'eff': eff, 'state': state, 'two': two, 'rule': rule, 'part': part,
                                 'emis': props['emis'], 'amode': amode, 'atest': props['atest']}
        return key

    # ---------------------------------------------------------------------------------------
    def atlas(self, out_dir):
        """Pack small, non-tiling cockpit textures into 2048^2 atlases and merge their batches (fewer draw calls)."""
        from PIL import Image
        from textures import load_image
        A = int(self.cfg.get('atlas_size', 2048))
        cell_max = int(self.cfg.get('atlas_cell', 512))
        cands = {}
        for key, b in self.batches.items():
            d = self.matdesc[key]
            eff = d['eff'] or {}
            if d['part'] != 'cockpit' or not d['tex'] or d['state'] is not None or d['emis'] or d.get('atest') \
                    or (d['rule'] or {}).get('display') or eff.get('normalmap') or eff.get('lightmap') or eff.get('glass'):
                continue
            U = np.concatenate(b.uv)
            if U.min() < -0.003 or U.max() > 1.003:
                continue
            cands.setdefault((d['amode'],), []).append(key)
        made = 0
        for (amode,), keys in cands.items():
            texs = sorted(set(self.matdesc[k]['tex'] for k in keys))
            if len(texs) < 3:
                continue
            imgs = {}
            for t in texs:
                try:
                    im = load_image(t)
                except Exception:  # noqa: BLE001
                    continue
                w, h = im.size
                sc = min(1.0, cell_max / max(w, h))
                imgs[t] = im.resize((max(8, int(w * sc)), max(8, int(h * sc))), Image.LANCZOS) if sc < 1 else im
            # shelf packing (tallest first); may spill into several atlases
            order = sorted(imgs, key=lambda t: -imgs[t].size[1])
            atlases, cur, place = [], None, {}
            pad = 4
            for t in order:
                w, h = imgs[t].size
                if cur is None or (cur['x'] + w + pad > A and cur['y'] + cur['row'] + h + 2 * pad > A):
                    cur = {'img': Image.new('RGBA', (A, A), (0, 0, 0, 0)), 'x': pad, 'y': pad, 'row': 0, 'n': len(atlases)}
                    atlases.append(cur)
                if cur['x'] + w + pad > A:
                    cur['x'] = pad; cur['y'] += cur['row'] + pad; cur['row'] = 0
                if cur['y'] + h + pad > A:
                    cur = {'img': Image.new('RGBA', (A, A), (0, 0, 0, 0)), 'x': pad, 'y': pad, 'row': 0, 'n': len(atlases)}
                    atlases.append(cur)
                im = imgs[t].convert('RGBA')
                x, y = cur['x'], cur['y']
                # edge extrusion against mip bleeding
                ext = im.resize((w + 2 * pad, h + 2 * pad), Image.NEAREST)
                cur['img'].paste(ext, (x - pad, y - pad))
                cur['img'].paste(im, (x, y))
                place[t] = (cur['n'], x, y, w, h)
                cur['x'] += w + 2 * pad
                cur['row'] = max(cur['row'], h + pad)
            paths = []
            for at in atlases:
                pth = os.path.join(self.cfg.get('cache_dir', '/home/user/work/M/cache'), f'{self.cfg.get("id", "m")}_atlas_{amode}_{at["n"]}.png')
                os.makedirs(os.path.dirname(pth), exist_ok=True)
                at['img'].save(pth)
                paths.append(pth)
            merged = {}
            for k in keys:
                d = self.matdesc[k]
                if d['tex'] not in place:
                    continue
                n, x, y, w, h = place[d['tex']]
                b = self.batches.pop(k)
                for u in b.uv:
                    np.clip(u, 0.0, 1.0, out=u)
                    u[:, 0] = (x + u[:, 0] * w) / A
                    u[:, 1] = (y + u[:, 1] * h) / A
                nk = ('cockpit', paths[n], '', None, True, 'atlas', 0.6, None, amode, None)
                if nk not in self.batches:
                    self.batches[nk] = Batch()
                    self.matdesc[nk] = {'tex': paths[n], 'eff': None, 'state': None, 'two': True, 'rule': {'match': 'atlas'},
                                        'part': 'cockpit', 'emis': None, 'amode': amode, 'atest': None}
                nb = self.batches[nk]
                for f in ('pos', 'nrm', 'uv', 'bone', 'col', 'rough'):
                    getattr(nb, f).extend(getattr(b, f))
                nb.ntri += b.ntri
                nb.objects |= b.objects
                merged[n] = merged.get(n, 0) + 1
            made += len(paths)
            self.log(f'[build] atlas {amode}: {len(place)} textures -> {len(paths)} atlas(es), merged {sum(merged.values())} batches')
        return made

    def run(self, root, out_dir):
        t0 = time.time()
        self.walk(root, np.eye(4), 0, None, None, 'exterior')
        if self.cfg.get('atlas', True):
            self.atlas(out_dir)
        self.log(f'[build] walk: {len(self.batches)} batches, {len(self.bones)} bones, {len(self.states)} states '
                 f'({time.time() - t0:.1f}s)')
        os.makedirs(out_dir, exist_ok=True)
        texcache = {}
        parts = {}
        for key, b in self.batches.items():
            parts.setdefault(self.matdesc[key]['part'], []).append(key)
        files = {}
        tri_stats = {}
        for part_name, fname in (('exterior', 'model.glb'), ('cockpit', 'cockpit.glb')):
            keys = parts.get(part_name, []) + (parts.get('pilot', []) if part_name == 'exterior' else [])
            if not keys:
                continue
            glb = GLB()
            root_children = []
            ntri = 0
            for key in sorted(keys, key=lambda k: -self.batches[k].ntri):
                b = self.batches[key]
                d = self.matdesc[key]
                prim, info = self.write_geometry(glb, b, None, d)
                prim['material'] = self.write_material(glb, d, texcache, b, info)
                ntri += info['tris']
                ex = {'part': d['part'], 'bones': info['bones'], 'tris': info['tris'],
                      'objects': sorted(b.objects)[:40]}
                for pat, ratio in self.cfg.get('simplify', {}).items():
                    if d['part'] != 'cockpit' and not self.cfg.get('simplify_exterior'):
                        break
                    if any(re.search(pat, o or '') for o in b.objects):
                        ex['simplify'] = ratio
                        break
                if d['state'] is not None:
                    ex['state'] = d['state']
                mesh = glb.mesh(f'{d["part"]}:{len(root_children)}', [prim], ex)
                root_children.append(glb.node({'name': f'm{len(root_children)}', 'mesh': mesh}, root=False))
            glb.node({'name': f'{part_name}', 'children': root_children})
            size = glb.write(os.path.join(out_dir, fname))
            files[fname] = size
            tri_stats[part_name] = ntri
            self.log(f'[build] {fname}: {len(root_children)} meshes, {ntri} tris, {size / 1e6:.2f} MB')
        return files, tri_stats

    # ---------------------------------------------------------------------------------------
    def write_geometry(self, glb, b, mi, d):
        P = np.concatenate(b.pos)
        N = np.concatenate(b.nrm)
        U = np.concatenate(b.uv)
        B = np.concatenate(b.bone)
        Cc = np.concatenate(b.col)
        uniform = bool(np.all(np.abs(Cc - Cc[0]).max(axis=0) < 1.0 / 255))
        # weld identical corners
        cols = [np.round(P / 2e-5), np.round(N * 1000), np.round(U / 2e-5), B[:, None].astype(np.float64)]
        if not uniform:
            cols.append(np.round(Cc * 255))
        q = np.concatenate(cols, axis=1).astype(np.int64)
        qv = np.ascontiguousarray(q).view(np.dtype((np.void, q.dtype.itemsize * q.shape[1]))).ravel()
        _, first, inv = np.unique(qv, return_index=True, return_inverse=True)
        order = np.argsort(first)
        remap = np.empty_like(order)
        remap[order] = np.arange(len(order))
        idx = remap[inv.ravel()]
        src = first[order]
        P, N, U, B, Cc = P[src], N[src], U[src], B[src], Cc[src]
        ln = np.linalg.norm(N, axis=1, keepdims=True)
        N = (N / np.maximum(ln, 1e-12)).astype(np.float32)
        nv = len(P)
        it = np.uint16 if nv < 65536 else np.uint32
        attrs = {'POSITION': glb.accessor(P.astype(np.float32), minmax=True),
                 'NORMAL': glb.accessor(N),
                 'TEXCOORD_0': glb.accessor(U.astype(np.float32))}
        if not uniform:
            # linear RGBA as normalized bytes (sRGB-encoded would band less, but glTF COLOR_0 is linear)
            attrs['COLOR_0'] = glb.accessor(np.clip(np.round(Cc * 255), 0, 255).astype(np.uint8), normalized=True)
        bones = sorted(set(B.tolist()))
        if len(bones) > 1 or bones[0] != 0:
            attrs['_BONE'] = glb.accessor(B.astype(np.uint16))
        prim = {'attributes': attrs, 'indices': glb.accessor(idx.astype(it), ELEMENT_ARRAY_BUFFER), 'mode': 4,
                'material': mi}
        return prim, {'tris': len(idx) // 3, 'verts': nv, 'bones': len(bones), 'uniform': uniform,
                      'color': [float(x) for x in Cc[0]]}

    def tex_index(self, glb, path, kind, texcache, max_size=None):
        if not path or path.startswith('?'):
            return None, None
        key = (path, kind)
        if key not in texcache:
            try:
                img = load_image(path)
            except Exception as e:  # noqa: BLE001
                self.log(f'[build] texture load failed {path}: {e}')
                texcache[key] = (None, None)
                return texcache[key]
            ms = max_size or self.tex_max(path)
            data, mime, info = encode(img, ms, kind)
            ti = glb.texture(key, data, mime, os.path.basename(path))
            texcache[key] = ([ti, info, len(data)], glb)
        entry, g = texcache[key]
        if entry is None:
            return None, None
        if g is not glb:
            # texture written into another GLB: re-add the same bytes
            path_, kind_ = key
            img = load_image(path_)
            data, mime, info = encode(img, max_size or self.tex_max(path_), kind_)
            ti = glb.texture(key, data, mime, os.path.basename(path_))
            texcache[key] = ([ti, info, len(data)], glb)
            entry = texcache[key][0]
        return entry[0], entry[1]

    def tex_max(self, path):
        for pat, s in self.cfg.get('texture_sizes', {}).items():
            if re.search(pat, path):
                return int(s)
        return int(self.cfg.get('texture_max', 1024))

    def write_material(self, glb, d, texcache, b=None, ginfo=None):
        eff = d['eff'] or {}
        rule = d['rule'] or {}
        m = {'name': (os.path.splitext(os.path.basename(d['tex']))[0] if d['tex'] else 'color') +
             (f'#{d["state"]}' if d['state'] is not None else ''), 'pbrMetallicRoughness': {}}
        ex = {'part': d['part']}
        ti, info = self.tex_index(glb, d['tex'], 'color', texcache)
        if ti is not None:
            m['pbrMetallicRoughness']['baseColorTexture'] = {'index': ti}
            ex['tex'] = os.path.basename(d['tex'])
        else:
            info = {'alpha': 'opaque'}
        if ginfo and ginfo['uniform']:
            m['pbrMetallicRoughness']['baseColorFactor'] = [round(x, 4) for x in ginfo['color']]
        else:
            ex['vertexColors'] = True
        # roughness: triangle-weighted mean of the members
        tot = sum(n for _, n in b.rough) if b is not None else 0
        rough = sum(r * n for r, n in b.rough) / tot if tot else 0.6
        metal = float(rule.get('metalness', 0.0))
        m['pbrMetallicRoughness']['roughnessFactor'] = round(float(rule.get('roughness', rough)), 3)
        m['pbrMetallicRoughness']['metallicFactor'] = round(metal, 3)
        if d['emis']:
            m['emissiveFactor'] = list(d['emis'])
            ex['emissiveFromAC'] = True
            if ti is not None:
                m['emissiveTexture'] = {'index': ti}
        nm = eff.get('normalmap')
        if nm and not nm.startswith('?'):
            ni, _ = self.tex_index(glb, nm, 'normal', texcache)
            if ni is not None:
                m['normalTexture'] = {'index': ni, 'scale': 1.0}
        lm = eff.get('lightmap')
        if lm and not lm.startswith('?'):
            li, _ = self.tex_index(glb, lm, 'color', texcache)
            if li is not None:
                m['emissiveTexture'] = {'index': li}
                m['emissiveFactor'] = [1.0, 1.0, 1.0]
                ex['lightmap'] = {'factor': eff.get('lightmap_factor'), 'color': eff.get('lightmap_color'),
                                  'multi': eff.get('lightmap_multi')}
        blend = d['amode'] == 'B' or bool(eff.get('transparent')) or bool(rule.get('transparent'))
        if info and info.get('alpha') == 'blend':
            blend = True
        if blend:
            m['alphaMode'] = 'BLEND'
        elif (info and info.get('alpha') == 'mask') or d.get('atest'):
            m['alphaMode'] = 'MASK'
            m['alphaCutoff'] = 0.5 if not d.get('atest') else max(0.01, min(0.9, d['atest']))
        if d['two']:
            m['doubleSided'] = True
        if eff:
            ex['effect'] = eff.get('chain', [''])[0].split('/')[-1]
            if eff.get('glass'):
                ex['glass'] = True
            if eff.get('reflection'):
                ex['reflection'] = eff['reflection']
        for k in ('clearcoat', 'clearcoatRoughness', 'envMapIntensity', 'glass', 'sheen', 'emissiveScale',
                  'transparent', 'opacity', 'kind', 'polygonOffset', 'noShadow', 'color', 'display'):
            if k in rule:
                ex[k] = rule[k]
        if d['state'] is not None:
            ex['state'] = d['state']
        m['extras'] = ex
        return glb.material(m)


def rot_about(center, axis, ang):
    c, s = math.cos(ang), math.sin(ang)
    x, y, z = axis
    t = 1 - c
    R = np.array([[t * x * x + c, t * x * y - s * z, t * x * z + s * y],
                  [t * x * y + s * z, t * y * y + c, t * y * z - s * x],
                  [t * x * z - s * y, t * y * z + s * x, t * z * z + c]])
    M = np.eye(4)
    M[:3, :3] = R
    M[:3, 3] = center - R @ center
    return M
