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
