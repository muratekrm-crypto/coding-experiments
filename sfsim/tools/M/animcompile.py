"""Compile FlightGear animation/condition/expression XML into compact JSON (tools/M, reusable).

Expression JSON (evaluated by src/aircraft/models/anim.js):
  number | ["p", path] | ["s", string] | [op, args...]  with op in
  + - * / neg abs min max clip sin cos tan asin acos atan atan2 pow sqrt sqr floor ceil round mod d2r r2d
  exp ln log10 table(["table", x, [[ind,dep],...]]) step(["step", x, step, scroll]) cond(["?", C, a, b])
Condition JSON: true | false | ["and", ...] | ["or", ...] | ["not", C] | ["p", path] |
  ["==", a, b, precision?] | ["!=", a, b] | ["<", a, b] | ["<=", a, b] | [">", a, b] | [">=", a, b]
Static properties (known at build time) are folded into constants.
"""
import math
import re

from fgmodel import prop_path


def _num(s, default=None):
    try:
        return float(str(s).strip())
    except (TypeError, ValueError):
        return default


def norm_path(p):
    if p is None:
        return None
    p = p.strip().lstrip('/')
    p = re.sub(r'\[0\]', '', p)
    return p


class Compiler:
    def __init__(self, static_props=None, dynamic=None, prop_map=None):
        # prop_map: FG path -> replacement path (str) or expression JSON (list) evaluated instead
        self.prop_map = {norm_path(k): v for k, v in (prop_map or {}).items()}
        self.static = {norm_path(k): v for k, v in (static_props or {}).items()}
        # properties matching `dynamic` (regex list) stay live; everything else folds to its
        # default (0 / false / '') unless listed in static_props. None = everything live.
        self.dynamic = [re.compile(p) for p in dynamic] if dynamic is not None else None
        self.props_used = {}      # path -> count
        self.props_folded = {}
        self.unknown_ops = {}

    # -- properties ------------------------------------------------------------------------
    def _p(self, path):
        path = norm_path(path)
        if not path:
            return 0.0
        if path in self.prop_map:
            m = self.prop_map[path]
            if isinstance(m, list):
                return self.fold(self._mapexpr(m))
            path = norm_path(m)
            self.props_used[path] = self.props_used.get(path, 0) + 1
            return ['p', path]
        if path in self.static:
            v = self.static[path]
            if isinstance(v, bool):
                return 1.0 if v else 0.0
            if isinstance(v, (int, float)):
                return float(v)
            return ['s', str(v)]
        if self.dynamic is not None and not any(r.match(path) for r in self.dynamic):
            self.props_folded[path] = self.props_folded.get(path, 0) + 1
            return 0.0
        self.props_used[path] = self.props_used.get(path, 0) + 1
        return ['p', path]

    def _mapexpr(self, e):
        if isinstance(e, list) and e and e[0] == 'p':
            p = norm_path(e[1])
            self.props_used[p] = self.props_used.get(p, 0) + 1
            return ['p', p]
        if isinstance(e, list):
            return [e[0]] + [self._mapexpr(x) for x in e[1:]]
        return e

    def prop_ref(self, node, base=None):
        """<property> element (alias aware) -> expression."""
        p = prop_path(node)
        if p is None:
            return 0.0
        if base:
            p = base.rstrip('/') + '/' + p
        return self._p(p)

    # -- expressions -------------------------------------------------------------------------
    OPS = {'sum': '+', 'difference': '-', 'dif': '-', 'product': '*', 'prod': '*', 'div': '/', 'abs': 'abs',
           'fabs': 'abs', 'min': 'min', 'max': 'max', 'sin': 'sin', 'cos': 'cos', 'tan': 'tan', 'asin': 'asin',
           'acos': 'acos', 'atan': 'atan', 'atan2': 'atan2', 'pow': 'pow', 'sqrt': 'sqrt', 'sqr': 'sqr',
           'floor': 'floor', 'ceil': 'ceil', 'mod': 'mod', 'deg2rad': 'd2r', 'rad2deg': 'r2d', 'exp': 'exp',
           'ln': 'ln', 'log10': 'log10', 'neg': 'neg', 'round': 'round'}

    def expr(self, node, base=None):
        if node is None:
            return 0.0
        tag = node.name
        if tag == 'property':
            return self.prop_ref(node, base)
        if tag == 'value':
            v = _num(node.text())
            return v if v is not None else ['s', node.text()]
        if tag in ('clip', 'clipped'):
            kids = [c for c in node.children if c.name not in ('clipMin', 'clipMax')]
            lo = _num(node.get('clipMin'), -1e30)
            hi = _num(node.get('clipMax'), 1e30)
            return self.fold(['clip', self.expr(kids[0], base) if kids else 0.0, lo, hi])
        if tag == 'table':
            kids = [c for c in node.children if c.name != 'entry']
            entries = [[_num(e.get('ind'), 0), _num(e.get('dep'), 0)] for e in node.kids('entry')]
            return self.fold(['table', self.expr(kids[0], base) if kids else 0.0, entries])
        if tag in ('expression',):
            return self.expr(node.children[0], base) if node.children else 0.0
        if tag == 'cond':
            c = node.child('condition')
            ks = [k for k in node.children if k.name != 'condition']
            return self.fold(['?', self.cond(c, base), self.expr(ks[0], base) if ks else 0.0,
                              self.expr(ks[1], base) if len(ks) > 1 else 0.0])
        op = self.OPS.get(tag)
        if op is None:
            self.unknown_ops[tag] = self.unknown_ops.get(tag, 0) + 1
            return 0.0
        args = [self.expr(c, base) for c in node.children]
        return self.fold([op] + args)

    def fold(self, e):
        if not isinstance(e, list) or not e:
            return e
        op = e[0]
        if op in ('p', 's'):
            return e
        args = e[1:]
        if op == 'table':
            x = args[0]
            if isinstance(x, (int, float)):
                return interp(args[1], x)
            return e
        if op == '*':
            consts = [a for a in args if isinstance(a, (int, float))]
            rest = [a for a in args if not isinstance(a, (int, float))]
            k = 1.0
            for c in consts:
                k *= c
            if not rest:
                return k
            if k == 0:
                return 0.0
            if k != 1.0:
                rest.append(k)
            return rest[0] if len(rest) == 1 else ['*'] + rest
        if op == '+':
            consts = [a for a in args if isinstance(a, (int, float))]
            rest = [a for a in args if not isinstance(a, (int, float))]
            k = sum(consts)
            if not rest:
                return k
            if k != 0:
                rest.append(k)
            return rest[0] if len(rest) == 1 else ['+'] + rest
        if all(isinstance(a, (int, float)) for a in args if not isinstance(a, list) or a[0] != 'table'):
            if all(isinstance(a, (int, float)) for a in args):
                try:
                    return float(evaluate(e, {}))
                except Exception:  # noqa: BLE001
                    return e
        return e

    # -- conditions --------------------------------------------------------------------------
    CMP = {'equals': '==', 'not-equals': '!=', 'less-than': '<', 'less-than-equals': '<=',
           'greater-than': '>', 'greater-than-equals': '>='}

    def cond(self, node, base=None):
        """<condition> (implicit AND of children) -> condition JSON (folded)."""
        if node is None:
            return True
        return self.fold_cond(['and'] + [self._cond(c, base) for c in node.children])

    def _cond(self, n, base):
        t = n.name
        if t == 'and':
            return self.fold_cond(['and'] + [self._cond(c, base) for c in n.children])
        if t == 'or':
            return self.fold_cond(['or'] + [self._cond(c, base) for c in n.children])
        if t == 'not':
            return self.fold_cond(['not', self.fold_cond(['and'] + [self._cond(c, base) for c in n.children])])
        if t == 'property':
            e = self.prop_ref(n, base)
            if isinstance(e, (int, float)):
                return e != 0
            if isinstance(e, list) and e[0] == 's':
                return e[1].strip().lower() not in ('', '0', 'false')
            return e
        if t in self.CMP:
            ops = []
            for c in n.children:
                if c.name in ('property', 'value', 'expression'):
                    ops.append(self.expr(c, base))
            if len(ops) < 2:
                ops += [0.0] * (2 - len(ops))
            res = [self.CMP[t], ops[0], ops[1]]
            if t == 'equals' and n.child('precision') is not None:
                res.append(_num(n.get('precision'), 0.0))
            return self.fold_cond(res)
        if t == 'value':
            return bool(_num(n.text(), 0))
        if t == 'expression':
            e = self.expr(n.children[0], base) if n.children else 0.0
            return e if not isinstance(e, (int, float)) else e != 0
        return True   # unknown condition element: be permissive

    def fold_cond(self, c):
        if isinstance(c, bool) or not isinstance(c, list):
            return c
        op = c[0]
        if op == 'and':
            args = [a for a in c[1:] if a is not True]
            if any(a is False for a in args):
                return False
            if not args:
                return True
            return args[0] if len(args) == 1 else ['and'] + args
        if op == 'or':
            args = [a for a in c[1:] if a is not False]
            if any(a is True for a in args):
                return True
            if not args:
                return False
            return args[0] if len(args) == 1 else ['or'] + args
        if op == 'not':
            a = c[1]
            if isinstance(a, bool):
                return not a
            return c
        if op in ('==', '!=', '<', '<=', '>', '>='):
            a, b = c[1], c[2]
            const = lambda x: isinstance(x, (int, float)) or (isinstance(x, list) and x[0] == 's')  # noqa: E731
            if const(a) and const(b):
                return bool(evaluate_cond(c, {}))
        return c


def interp(table, x):
    if not table:
        return 0.0
    if x <= table[0][0]:
        return table[0][1]
    for k in range(1, len(table)):
        if x <= table[k][0]:
            x0, y0 = table[k - 1]
            x1, y1 = table[k]
            return y0 if x1 == x0 else y0 + (y1 - y0) * (x - x0) / (x1 - x0)
    return table[-1][1]


def _cmpval(v):
    if isinstance(v, list) and v and v[0] == 's':
        s = v[1]
        f = _num(s)
        return f if f is not None else s
    return v


def evaluate(e, props):
    """Reference evaluator (used for folding and tests; the runtime has its own compiled version)."""
    if isinstance(e, (int, float)):
        return e
    if isinstance(e, bool):
        return 1.0 if e else 0.0
    op = e[0]
    if op == 'p':
        v = props.get(e[1], 0.0)
        return v if isinstance(v, (int, float)) else (_num(v, 0.0))
    if op == 's':
        return _num(e[1], 0.0)
    a = [evaluate(x, props) if not (op == 'table' and i == 1) and not (op == '?' and i == 0) else x
         for i, x in enumerate(e[1:])]
    if op == '+':
        return sum(a)
    if op == '-':
        return a[0] - sum(a[1:]) if len(a) > 1 else -a[0]
    if op == '*':
        r = 1.0
        for x in a:
            r *= x
        return r
    if op == '/':
        return a[0] / a[1] if a[1] else 0.0
    f = {'abs': abs, 'sin': math.sin, 'cos': math.cos, 'tan': math.tan, 'sqrt': lambda x: math.sqrt(max(0, x)),
         'sqr': lambda x: x * x, 'floor': math.floor, 'ceil': math.ceil, 'round': round,
         'd2r': math.radians, 'r2d': math.degrees, 'exp': math.exp, 'neg': lambda x: -x,
         'asin': lambda x: math.asin(max(-1, min(1, x))), 'acos': lambda x: math.acos(max(-1, min(1, x))),
         'atan': math.atan, 'ln': lambda x: math.log(x) if x > 0 else 0.0,
         'log10': lambda x: math.log10(x) if x > 0 else 0.0}.get(op)
    if f:
        return f(a[0])
    if op == 'min':
        return min(a)
    if op == 'max':
        return max(a)
    if op == 'clip':
        return max(a[1], min(a[2], a[0]))
    if op == 'pow':
        return a[0] ** a[1]
    if op == 'atan2':
        return math.atan2(a[0], a[1])
    if op == 'mod':
        return math.fmod(a[0], a[1]) if a[1] else 0.0
    if op == 'table':
        return interp(a[1], a[0])
    if op == '?':
        return a[1] if evaluate_cond(e[1], props) else a[2]
    if op == 'step':
        return step_mod(a[0], a[1], a[2])
    raise ValueError(op)


def step_mod(v, step, scroll):
    if step <= 0:
        return v
    mod = math.floor(v / step) * step
    rem = v - mod
    if scroll > 0 and rem > step - scroll:
        mod += (rem - (step - scroll)) * step / scroll
    return mod


def evaluate_cond(c, props):
    if isinstance(c, bool):
        return c
    op = c[0]
    if op == 'and':
        return all(evaluate_cond(x, props) for x in c[1:])
    if op == 'or':
        return any(evaluate_cond(x, props) for x in c[1:])
    if op == 'not':
        return not evaluate_cond(c[1], props)
    if op == 'p':
        return bool(props.get(c[1], 0))
    a, b = c[1], c[2]
    sa = isinstance(a, list) and a[0] == 's'
    sb = isinstance(b, list) and b[0] == 's'
    if sa or sb:
        va = _cmpval(a) if sa else evaluate(a, props)
        vb = _cmpval(b) if sb else evaluate(b, props)
        if isinstance(va, str) or isinstance(vb, str):
            va, vb = str(va), str(vb)
    else:
        va, vb = evaluate(a, props), evaluate(b, props)
    if op == '==':
        if len(c) > 3 and not isinstance(va, str):
            return abs(va - vb) <= c[3]
        return va == vb
    if op == '!=':
        return va != vb
    if op == '<':
        return va < vb
    if op == '<=':
        return va <= vb
    if op == '>':
        return va > vb
    if op == '>=':
        return va >= vb
    return True


# ------------------------------------------------------------------------------------------
# animation values (SimGear read_value semantics)

def read_interp(node):
    it = node.child('interpolation')
    if it is None:
        return None
    return [[_num(e.get('ind'), 0.0), _num(e.get('dep'), 0.0)] for e in it.kids('entry')]


def anim_value(C, a, unit='', default_min=None, default_max=None):
    """SimGear read_value(): expression | table(prop) | clip(prop*factor + offset<unit>, min<unit>, max<unit>)."""
    ex = a.child('expression')
    if ex is not None and ex.children:
        return C.expr(ex.children[0])
    pn = a.child('property')
    if pn is None or not (pn.text() or 'alias' in pn.attrs):
        v = _num(a.get(f'starting-position{unit}'), 0.0)
    else:
        v = C.prop_ref(pn)
    tab = read_interp(a)
    if tab:
        return C.fold(['table', v, tab])
    factor = _num(a.get('factor'), 1.0)
    offset = _num(a.get(f'offset{unit}'), 0.0)
    v = C.fold(['+', C.fold(['*', v, factor]), offset])
    lo = _num(a.get(f'min{unit}'), default_min)
    hi = _num(a.get(f'max{unit}'), default_max)
    if lo is not None or hi is not None:
        v = C.fold(['clip', v, lo if lo is not None else -1e30, hi if hi is not None else 1e30])
    return v


def tex_value(C, a):
    """textranslate/texrotate: table(prop) | clip((step(prop) + offset) * factor)."""
    pn = a.child('property')
    v = C.prop_ref(pn) if pn is not None else 0.0
    tab = read_interp(a)
    if tab:
        return C.fold(['table', v, tab])
    step = _num(a.get('step'), 0.0)
    scroll = _num(a.get('scroll'), 0.0)
    if step:
        v = C.fold(['step', v, step, scroll])
    if a.child('offset') is not None:
        v = C.fold(['+', v, _num(a.get('offset'), 0.0)])
    if a.child('factor') is not None:
        v = C.fold(['*', v, _num(a.get('factor'), 1.0)])
    if a.child('min') is not None or a.child('max') is not None:
        v = C.fold(['clip', v, _num(a.get('min'), -1e30), _num(a.get('max'), 1e30)])
    return v
