// Minimal FlightGear PropertyList reader: flattens an XML property file into { '/abs/path[i]': value }.
// Handles nested nodes, `n="i"` indices, repeated siblings (implicit indices), type="bool|int|double|string", includes ignored.
export function flattenPropertyList(xml, root = '') {
  const s = xml.replace(/<!--[\s\S]*?-->/g, '').replace(/<\?[\s\S]*?\?>/g, '');
  const out = {};
  const re = /<(\/?)([A-Za-z_][\w.-]*)([^>]*?)(\/?)>|([^<]+)/g;
  const stack = [{ path: root, counts: new Map(), text: '', hasChild: false }];
  let m;
  while ((m = re.exec(s))) {
    if (m[5] !== undefined) { stack[stack.length - 1].text += m[5]; continue; }
    const [, close, name, attrs, selfClose] = m;
    if (close) {
      const node = stack.pop();
      const parent = stack[stack.length - 1];
      if (!node || !parent) break;
      if (!node.hasChild && node.path !== '/PropertyList') {
        const t = node.text.trim();
        let v = t;
        const type = node.type;
        if (type === 'bool') v = t === 'true' || t === '1' ? 1 : 0;
        else if (type === 'int' || type === 'double' || type === 'float' || type === 'long') v = Number(t);
        else if (t !== '' && !Number.isNaN(Number(t))) v = Number(t);
        else if (t === 'true') v = 1; else if (t === 'false') v = 0;
        out[node.path] = v;
      }
      continue;
    }
    const parent = stack[stack.length - 1];
    parent.hasChild = true;
    if (name === 'PropertyList' && stack.length === 1) { stack.push({ path: '/PropertyList', counts: new Map(), text: '', hasChild: false, isRoot: true }); continue; }
    const nAttr = /\bn="(\d+)"/.exec(attrs);
    const typeAttr = /\btype="(\w+)"/.exec(attrs);
    let idx;
    if (nAttr) idx = Number(nAttr[1]);
    else { idx = parent.counts.get(name) || 0; }
    parent.counts.set(name, Math.max(parent.counts.get(name) || 0, idx + 1));
    const base = parent.isRoot ? root : parent.path;
    const path = `${base}/${name}${idx ? `[${idx}]` : ''}`;
    const node = { path, counts: new Map(), text: '', hasChild: false, type: typeAttr ? typeAttr[1] : null };
    if (selfClose) { out[path] = ''; continue; }
    stack.push(node);
  }
  return out;
}
