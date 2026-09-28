"""FlightGear .eff effect resolution (tools/M, reusable).

resolve_effect(name, paths, base_dir) walks the <inherits-from> chain (aircraft effects first, then
fgdata via `git show` when the Effects/ folder is not checked out) and merges <parameters>
(child overrides parent). Returns a dict with the parameters we translate to PBR:
  normalmap (path), lightmap (path), lightmap_factor (float or property path), lightmap_color,
  lightmap_multi (per-channel colours/factors), reflection (0..1), transparent (bool), name chain.
"""
import os
import subprocess

from fgxml import load_props, _parse_bytes, PNode, _fill

_cache = {}
_git_cache = {}


def _git_show(fg_root, rel):
    if not fg_root:
        return None
    key = (fg_root, rel)
    if key in _git_cache:
        return _git_cache[key]
    data = None
    try:
        r = subprocess.run(['git', '-C', fg_root, 'show', f'HEAD:{rel}'], capture_output=True, timeout=60)
        if r.returncode == 0:
            data = r.stdout
    except Exception:  # noqa: BLE001
        data = None
    _git_cache[key] = data
    return data


def _load_eff(name, paths, base_dir):
    nm = name.strip()
    rel = nm if nm.endswith('.eff') else nm + '.eff'
    p = paths.resolve(rel, base_dir, quiet=True)
    if p:
        return load_props(p, lambda q, b: paths.resolve(q, b)), p
    data = _git_show(paths.fg_root, rel)
    if data:
        try:
            el = _parse_bytes(data, rel)
            root = PNode('', file=rel)
            _fill(root, el, os.path.join(paths.fg_root or '', rel), None, 0)
            return root, rel
        except Exception:  # noqa: BLE001
            return None, None
    return None, None


def _merge_params(dst, src):
    """dst/src: PNode parameter trees; returns dict path->PNode (child wins)."""
    for c in src.children:
        key = f'{c.name}[{c.index}]'
        if key not in dst:
            dst[key] = c


def resolve_effect(name, paths, base_dir=None, inline=None):
    """name: 'Aircraft/c172p/Models/Effects/exterior/dirt-wing' ; inline: <effect> PNode (may carry <parameters>)."""
    key = (name, base_dir, id(inline) if inline is not None and inline.child('parameters') is not None else None)
    if key in _cache:
        return _cache[key]
    params = {}
    chain = []
    if inline is not None and inline.child('parameters') is not None:
        _merge_params(params, inline.child('parameters'))
    cur = name
    seen = set()
    while cur and cur not in seen and len(chain) < 16:
        seen.add(cur)
        props, p = _load_eff(cur, paths, base_dir)
        if props is None:
            chain.append(cur + '?')
            break
        chain.append(cur)
        pr = props.child('parameters')
        if pr is not None:
            _merge_params(params, pr)
        cur = (props.get('inherits-from', '') or '').strip()
        if p and os.path.isabs(p):
            base_dir = os.path.dirname(p)
    out = _translate(params, paths, base_dir, chain)
    _cache[key] = out
    return out


def _val(node):
    """float value or {'use': property} for <use> children."""
    if node is None:
        return None
    u = node.child('use')
    if u is not None:
        return {'use': u.text().lstrip('/')}
    try:
        return float(node.text().split()[0])
    except (ValueError, IndexError, AttributeError):
        return node.text()


def _vec(node):
    if node is None:
        return None
    u = node.child('use')
    if u is not None:
        return {'use': u.text().lstrip('/')}
    try:
        return [float(x) for x in node.text().split()]
    except ValueError:
        return None


def _tex(params, n, paths, base_dir):
    t = params.get(f'texture[{n}]')
    if t is None:
        return None
    img = t.get('image')
    if not img:
        return None
    return paths.resolve(img.strip(), base_dir, quiet=True) or ('?' + img.strip())


def _translate(params, paths, base_dir, chain):
    g = lambda k, i=0: params.get(f'{k}[{i}]')  # noqa: E731
    out = {'chain': chain}
    lower = ' '.join(chain).lower()
    out['transparent'] = 'transparent' in lower or 'glass' in lower
    out['glass'] = 'glass' in lower
    ne = _val(g('normalmap-enabled'))
    if ne and not isinstance(ne, dict) and ne > 0:
        nm = _tex(params, 2, paths, base_dir)
        if nm:
            out['normalmap'] = nm
            out['normalmap_dds'] = bool(_val(g('normalmap-dds')) or 0)
            out['normalmap_tiling'] = _val(g('normalmap-tiling')) or 1.0
    le = _val(g('lightmap-enabled'))
    if le and (isinstance(le, dict) or le > 0):
        lm = _tex(params, 3, paths, base_dir)
        if lm:
            out['lightmap'] = lm
            out['lightmap_factor'] = _val(g('lightmap-factor'))
            out['lightmap_color'] = _vec(g('lightmap-color'))
            multi = _val(g('lightmap-multi'))
            if multi and not isinstance(multi, dict) and multi > 0:
                out['lightmap_multi'] = [
                    {'color': _vec(g('lightmap-color', i)), 'factor': _val(g('lightmap-factor', i))} for i in range(4)]
    re_ = _val(g('reflection-enabled'))
    if re_ and not isinstance(re_, dict) and re_ > 0:
        corr = _val(g('reflection-correction'))
        corr = corr if isinstance(corr, float) else 0.0
        out['reflection'] = max(0.05, min(1.0, 0.5 + 0.5 * corr))
        rm = _val(g('reflect-map-enabled'))
        if rm and not isinstance(rm, dict) and rm > 0:
            t = _tex(params, 4, paths, base_dir)
            if t:
                out['reflect_map'] = t
    de = _val(g('dirt-enabled'))
    if de and not isinstance(de, dict) and de > 0:
        out['dirt'] = True
    gt = _tex(params, 7, paths, base_dir)
    if gt and _val(g('grain-texture-enabled')):
        out['grain'] = gt
    return out
