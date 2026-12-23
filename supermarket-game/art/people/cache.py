"""Remembers finished pieces. The key is the code a piece is made with (followed from function to function),
its numbers, and nothing else, so a change in one garment rebuilds that garment only."""
import hashlib
import inspect
import os
import pickle
import types

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
FOLDER = os.environ.get('SC_CACHE') or os.path.join(HERE, '..', '.cache', 'people')
_known = {}


def _ours(o):
    try:
        return os.path.dirname(os.path.abspath(inspect.getsourcefile(o) or '')).startswith(HERE)
    except TypeError:
        return False


def _names(code):
    out = set(code.co_names)
    for c in code.co_consts:
        if isinstance(c, types.CodeType):
            out |= _names(c)
    return out


def _digest(o, seen):
    """Text that changes whenever the thing would behave differently."""
    if id(o) in seen:
        return ''
    if isinstance(o, types.FunctionType):
        seen.add(id(o))
        if not _ours(o):
            return o.__qualname__
        text = [inspect.getsource(o)] if o.__closure__ is None else [o.__qualname__]
        for n in sorted(_names(o.__code__)):
            if n in o.__globals__:
                text.append(n + _digest(o.__globals__[n], seen))
        return '\n'.join(text)
    if isinstance(o, type):
        seen.add(id(o))
        if not _ours(o):
            return o.__qualname__
        text = [inspect.getsource(o)]
        g = vars(__import__('sys').modules[o.__module__])
        for m in vars(o).values():
            if isinstance(m, types.FunctionType):
                for n in sorted(_names(m.__code__)):
                    if n in g:
                        text.append(n + _digest(g[n], seen))
        return '\n'.join(text)
    if isinstance(o, types.ModuleType):
        f = getattr(o, '__file__', None)
        if f and os.path.dirname(os.path.abspath(f)) == HERE:
            seen.add(id(o))
            text = [open(f).read()]
            for n, x in sorted(vars(o).items()):        # and everything it brings in
                if isinstance(x, (types.FunctionType, types.ModuleType, type)):
                    text.append(n + _digest(x, seen))
            return '\n'.join(text)
        return ''
    if isinstance(o, np.ndarray):
        return hashlib.sha256(o.tobytes()).hexdigest()
    if isinstance(o, (int, float, str, bool, type(None))):
        return repr(o)
    if isinstance(o, (tuple, list)):
        return '[' + ','.join(_digest(x, seen) for x in o) + ']'
    if isinstance(o, dict):
        return '{' + ','.join(_digest(k, seen) + ':' + _digest(x, seen) for k, x in o.items()) + '}'
    # an object: what it is and what it holds, never its address
    seen.add(id(o))
    held = getattr(o, '__dict__', {})
    return type(o).__qualname__ + _digest(type(o), seen) + '{' + ','.join(str(k) + ':' + _digest(x, seen) for k, x in sorted(held.items(), key=lambda q: str(q[0]))) + '}'


def fingerprint(fn):
    if fn not in _known:
        _known[fn] = hashlib.sha256(_digest(fn, set()).encode()).hexdigest()
    return _known[fn]


def remember(fn, *args, tag='', code=None, **kw):
    """fn(*args, **kw), taken from the drawer when nothing has changed. args must have a stable repr.
    code: the function that does the work, when fn only looks it up by name."""
    key = hashlib.sha256((fingerprint(code or fn) + tag + repr(args) + repr(sorted(kw.items()))).encode()).hexdigest()[:24]
    path = os.path.join(FOLDER, f'{fn.__name__}-{key}.pkl')
    if os.path.exists(path):
        with open(path, 'rb') as f:
            return pickle.load(f)
    out = fn(*args, **kw)
    os.makedirs(FOLDER, exist_ok=True)
    with open(path + '.new', 'wb') as f:
        pickle.dump(out, f)
    os.replace(path + '.new', path)
    return out
