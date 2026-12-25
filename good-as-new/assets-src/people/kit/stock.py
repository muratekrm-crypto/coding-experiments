"""Parts that are already made. A face takes a minute to model, a collar a second: with the variable
`PUPPET_STOCK` set to a folder, whatever was made once from the same numbers and by the same lines of
code comes from there. Without it everything is made anew, as `npm run assets` does.
"""
import dataclasses
import functools
import hashlib
import inspect
import os
import pickle
from pathlib import Path

import numpy as np

from lib import style

HERE = Path(__file__).parent


# Whose lines make a part, beside those of its own module. A head knows nothing of the body below it.
BESIDES = {'head.py': ('clay.py',), 'hair.py': ('clay.py', 'head.py'), 'hats.py': ('clay.py', 'head.py')}


def kept(make):
    """Of a function that makes a shape: looks into the stock first."""
    source = Path(inspect.getfile(make))
    # Read now, not when a part is made: the file may be edited while a long run still works with the old lines.
    lines = b''.join(file.read_bytes() for file in (source, *(HERE / beside for beside in BESIDES.get(source.name, ('frame.py', 'clay.py')))))

    @functools.wraps(make)
    def again(*args, **how):
        folder = os.environ.get('PUPPET_STOCK')
        if not folder:
            return make(*args, **how)
        chances = [a for a in (*args, *how.values()) if isinstance(a, np.random.Generator)]
        key = hashlib.sha1(lines)
        key.update(f'{make.__qualname__}{_told(args)}{_told(how)}'.encode())
        path = Path(folder) / f'{make.__name__}-{key.hexdigest()}'
        if path.exists():
            made, states, surfaces = pickle.loads(path.read_bytes())
            # Materials are numbered in the order in which a run comes across them.
            now = np.array([style.surface(*one) for one in surfaces] + [-1])
            for shape in made if isinstance(made, tuple) else (made,):
                shape.surface = now[shape.surface].astype(np.int32)
            for chance, state in zip(chances, states):
                chance.bit_generator.state = state
            return made
        made = make(*args, **how)
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(pickle.dumps((made, [c.bit_generator.state for c in chances], list(style.surfaces))))
        return made
    return again


def _told(x) -> str:
    """The numbers something was made from."""
    if hasattr(x, 'numbers'):
        return _told(x.numbers)
    if isinstance(x, np.random.Generator):
        return str(x.bit_generator.state)
    if isinstance(x, np.ndarray):
        return hashlib.sha1(np.round(x, 7).tobytes()).hexdigest()
    if dataclasses.is_dataclass(x):
        return f'{type(x).__name__}{_told([getattr(x, f.name) for f in dataclasses.fields(x)])}'
    if isinstance(x, dict):
        return _told(sorted((str(k), _told(v)) for k, v in x.items()))
    if isinstance(x, (list, tuple)):
        return f"[{','.join(_told(one) for one in x)}]"
    if isinstance(x, (str, int, float, bool, type(None), np.generic)):
        return repr(x)
    if hasattr(x, 'v') and hasattr(x, 'corners'):                      # a finished shape
        return _told([x.v, x.corners])
    raise TypeError(f'the stock cannot tell one {type(x).__name__} from another: give it `numbers`')
