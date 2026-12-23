// Players fly over whatever connection they have: a dropped or refused request
// gets a few more tries before the file counts as missing.
export async function load(url, tries = 4) {
  for (let k = 1; ; k++) {
    let r = null, why = null;
    try { r = await fetch(url); if (r.ok) return r; why = new Error(`${url}: ${r.status}`); } catch (err) { why = err; }
    if (k >= tries || (r && r.status < 500 && r.status !== 408 && r.status !== 429)) throw why;
    await new Promise(go => setTimeout(go, 350 * 2.2 ** (k - 1)));
  }
}

// The files of the map as they came, up to `limit` bytes of them, so that coming back to a place needs no
// second download. Small files that are needed together travel as one (tools/build_index.py): a place in the
// index is [number of the file, first byte, length], or the number alone for a file of its own.
export class Files {
  constructor(base, names, limit) { this.base = base; this.names = names; this.limit = limit; this.size = 0; this.m = new Map(); }
  whole(i) {
    let e = this.m.get(i); if (e) { this.m.delete(i); this.m.set(i, e); return e.p; }
    e = { n: 0, p: load(this.base + this.names[i], 3).then(r => r.blob()) }; this.m.set(i, e);
    e.p.then(b => { if (this.m.get(i) !== e) return; e.n = b.size; this.size += b.size; for (const [k, v] of this.m) { if (this.size <= this.limit) break; if (v !== e && v.n) this.drop(k); } }, () => { if (this.m.get(i) === e) this.m.delete(i); });
    return e.p;
  }
  part([i, a, n], type) { return this.whole(i).then(b => n ? b.slice(a, a + n, type) : b); }
  drop(i) { const e = this.m.get(i); if (e) { this.size -= e.n; this.m.delete(i); } }
}
