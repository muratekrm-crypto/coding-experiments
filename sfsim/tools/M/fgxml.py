"""FlightGear PropertyList XML reader + path resolution (tools/M, reusable).

    from fgxml import load_props, FGPaths
    root = load_props('/path/model.xml')          # PNode tree (document order kept)
    root.get('offsets/x-m', 0.0, float)           # typed value lookup
    for anim in root.kids('animation'): ...

Supports `n="k"` indices, `include="file"` attributes (included children first), `alias="path"`
(resolved on demand with PNode.resolve_alias()) and `type` attributes. Values stay strings until read.
"""
import os
import re
import xml.etree.ElementTree as ET


class PNode:
    __slots__ = ('name', 'index', 'value', 'attrs', 'children', 'parent', 'file')

    def __init__(self, name, index=0, value='', attrs=None, parent=None, file=None):
        self.name = name
        self.index = index
        self.value = value
        self.attrs = attrs or {}
        self.children = []
        self.parent = parent
        self.file = file

    # -- navigation --------------------------------------------------------------------------
    def kids(self, name=None):
        return [c for c in self.children if name is None or c.name == name]

    def child(self, name, index=None):
        for c in self.children:
            if c.name == name and (index is None or c.index == index):
                return c
        return None

    def node(self, path):
        """Relative path 'a/b[2]/c', '..' allowed; leading '/' = document root."""
        n = self
        if path.startswith('/'):
            while n.parent is not None:
                n = n.parent
            path = path[1:]
        for part in [p for p in path.split('/') if p and p != '.']:
            if part == '..':
                n = n.parent
                if n is None:
                    return None
                continue
            m = re.match(r'^([^\[]+)(?:\[(\d+)\])?$', part)
            if not m:
                return None
            nm, idx = m.group(1), int(m.group(2)) if m.group(2) else None
            nxt = n.child(nm, idx) if idx is not None else (n.child(nm, 0) or n.child(nm))
            if nxt is None:
                return None
            n = nxt
        return n

    def get(self, path, default=None, typ=None):
        n = self.node(path)
        if n is not None and 'alias' in n.attrs:
            n = n.resolve_alias()
        if n is None:
            return default
        v = n.text()
        if typ is None:
            return v
        try:
            if typ is bool:
                return to_bool(v)
            return typ(v)
        except (TypeError, ValueError):
            return default

    def text(self):
        return self.value.strip() if isinstance(self.value, str) else self.value

    def has(self, name):
        return self.child(name) is not None

    def path(self):
        parts = []
        n = self
        while n.parent is not None:
            parts.append(f'{n.name}[{n.index}]' if n.index else n.name)
            n = n.parent
        return '/' + '/'.join(reversed(parts))

    def resolve_alias(self):
        """Follow alias attributes (FG semantics: path relative to this node)."""
        n, seen = self, 0
        while n is not None and 'alias' in n.attrs and seen < 16:
            n = n.node(n.attrs['alias'])
            seen += 1
        return n

    def __repr__(self):
        return f'<PNode {self.path()} = {self.text()!r} ({len(self.children)} kids)>'


def to_bool(v):
    if isinstance(v, bool):
        return v
    s = str(v).strip().lower()
    if s in ('true', 'yes', 'on'):
        return True
    if s in ('false', 'no', 'off', ''):
        return False
    try:
        return float(s) != 0
    except ValueError:
        return False


def _read_xml_text(path):
    with open(path, 'rb') as f:
        data = f.read()
    if data.startswith(b'\xef\xbb\xbf'):
        data = data[3:]
    return data


def _parse_bytes(data, path):
    try:
        return ET.fromstring(data)
    except ET.ParseError:
        # common FG sloppiness: bare '&', stray text before the prolog
        txt = data.decode('utf-8', 'replace')
        txt = re.sub(r'&(?!(amp|lt|gt|quot|apos|#\d+|#x[0-9a-fA-F]+);)', '&amp;', txt)
        i = txt.find('<')
        txt = txt[i:] if i > 0 else txt
        return ET.fromstring(txt.encode('utf-8'))


def load_props(path, resolver=None, _depth=0):
    """Parse a PropertyList file into a PNode tree. `resolver(path, base_dir)` resolves include paths."""
    el = _parse_bytes(_read_xml_text(path), path)
    root = PNode('', file=path)
    _fill(root, el, path, resolver, _depth)
    return root


def _fill(pn, el, path, resolver, depth):
    base_dir = os.path.dirname(path)
    inc = el.attrib.get('include')
    if inc and depth < 12:
        ipath = resolver(inc, base_dir) if resolver else os.path.join(base_dir, inc)
        if ipath and os.path.exists(ipath):
            try:
                sub = load_props(ipath, resolver, depth + 1)
                for c in sub.children:
                    c.parent = pn
                    pn.children.append(c)
            except Exception as e:  # noqa: BLE001
                print(f'[fgxml] include {inc} failed: {e}')
    counts = {}
    for c in pn.children:
        counts[c.name] = max(counts.get(c.name, 0), c.index + 1)
    for ch in el:
        if not isinstance(ch.tag, str):
            continue  # comments / processing instructions
        name = ch.tag
        if 'n' in ch.attrib:
            try:
                idx = int(ch.attrib['n'])
            except ValueError:
                idx = counts.get(name, 0)
        else:
            idx = counts.get(name, 0)
        counts[name] = max(counts.get(name, 0), idx + 1)
        node = PNode(name, idx, (ch.text or ''), dict(ch.attrib), pn, path)
        # an explicit n= replaces an earlier node with the same name/index (FG override semantics)
        if 'n' in ch.attrib:
            for i, old in enumerate(pn.children):
                if old.name == name and old.index == idx:
                    pn.children.pop(i)
                    break
        pn.children.append(node)
        _fill(node, ch, path, resolver, depth)


class FGPaths:
    """Resolves FlightGear resource paths.

    aircraft: {'c172p': '/home/user/c172p-team/c172p', ...}  ('Aircraft/<name>/...' prefix)
    fg_root:  fgdata checkout (paths like 'Models/...', 'Aircraft/Generic/...').
    """

    def __init__(self, aircraft=None, fg_root=None, extra=None):
        self.aircraft = dict(aircraft or {})
        self.fg_root = fg_root
        self.extra = list(extra or [])
        self.missing = set()

    def resolve(self, p, base_dir=None, quiet=False):
        if not p:
            return None
        p = p.strip().replace('\\', '/')
        cands = []
        if os.path.isabs(p):
            cands.append(p)
        if base_dir:
            cands.append(os.path.join(base_dir, p))
        m = re.match(r'^/?Aircraft/([^/]+)/(.*)$', p)
        if m and m.group(1) in self.aircraft:
            cands.append(os.path.join(self.aircraft[m.group(1)], m.group(2)))
        for root in self.aircraft.values():
            cands.append(os.path.join(root, p))
        if self.fg_root:
            cands.append(os.path.join(self.fg_root, p.lstrip('/')))
        for d in self.extra:
            cands.append(os.path.join(d, p))
        for c in cands:
            if os.path.isfile(c):
                return os.path.normpath(c)
        if not quiet and p not in self.missing:
            self.missing.add(p)
        return None
