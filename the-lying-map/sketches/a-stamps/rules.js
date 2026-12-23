/* Sketch A, "Stamps": the rules, with no screen in them.
 *
 * The map holds marks, one to a cell. Where a mark is, that thing stands in the land.
 * Two marks of a kind that face each other along a row or a column, with nothing between them, are joined:
 *   hill + hill      a ridge. You get up at its hills, or by being on the spot when it rises. Nobody climbs its side.
 *   spring + spring  a river. It stops you. A ridge stops it. Beside it, sand turns to grass.
 * A state is { pos: [cell of every mark], you: cell }. Nothing here changes a state in place.
 */
(function (root) {
  'use strict';

  const HILL = 1, SPRING = 2, BOX = 4, RIDGE_H = 8, RIDGE_V = 16, RIVER_H = 32, RIVER_V = 64, RUNNING = 128, GREEN = 256;
  const RIDGE = RIDGE_H | RIDGE_V, RIVER = RIVER_H | RIVER_V, MARK = HILL | SPRING | BOX;

  /** A sheet is two pictures of the same size: `ground` ('.' meadow, '~' water, ':' sand) and
   *  `marks` ('H' loose hill, 'h' printed hill, 'S' loose spring, 's' printed spring, 'X' letterbox, '@' you). */
  function parse(sheet) {
    const H = sheet.ground.length, W = sheet.ground[0].length, N = W * H;
    const ground = sheet.ground.join('').split('');
    const marks = [], pos = [];
    let box = -1, you = -1;
    sheet.marks.join('').split('').forEach((ch, c) => {
      if (ch === 'X') box = c;
      else if (ch === '@') you = c;
      else if ('HhSs'.includes(ch)) {
        marks.push({ kind: ch.toLowerCase() === 'h' ? HILL : SPRING, loose: ch === 'H' || ch === 'S' });
        pos.push(c);
      }
    });
    if (box >= 0 && ground[box] !== '.') throw new Error('the letterbox must stand on meadow: ' + sheet.title);
    if (ground.length !== N || sheet.marks.join('').length !== N) throw new Error('bad sheet: ' + sheet.title);
    const near = [];
    for (let c = 0; c < N; c++) {
      const x = c % W, y = (c / W) | 0, list = [];
      if (x > 0) list.push(c - 1);
      if (x < W - 1) list.push(c + 1);
      if (y > 0) list.push(c - W);
      if (y < H - 1) list.push(c + W);
      near.push(list);
    }
    return { W, H, N, ground, marks, box, near, start: { pos, you } };
  }

  /** Everything the marks make of the land: one number of flags per cell. Hills first, because rock stops water.
   *  A mark whose cell is -1 is in your hand: the land has forgotten it. */
  function land(lv, pos) {
    const { W, H, N, marks } = lv, f = new Uint16Array(N);
    if (lv.box >= 0) f[lv.box] = BOX;
    for (let i = 0; i < pos.length; i++) if (pos[i] >= 0) f[pos[i]] |= marks[i].kind;
    join(f, HILL, 0, RIDGE_H, RIDGE_V);
    join(f, SPRING, RIDGE, RIVER_H, RIVER_V);
    for (let c = 0; c < N; c++) {
      if (!(f[c] & (RIVER | RUNNING))) continue;
      for (const n of lv.near[c]) f[n] |= GREEN;
    }
    return f;

    function join(f, kind, stop, alongRow, alongCol) {
      const found = [];
      for (let y = 0; y < H; y++) scan(y * W, 1, W, alongRow);
      for (let x = 0; x < W; x++) scan(x, W, H, alongCol);
      for (const [a, b, step, flag] of found) {
        for (let c = a + step; c !== b; c += step) f[c] |= flag;
        if (kind === SPRING) { f[a] |= RUNNING; f[b] |= RUNNING; }
      }
      function scan(from, step, count, flag) {
        let last = -1;
        for (let k = 0, c = from; k < count; k++, c += step) {
          if (f[c] & kind) { if (last >= 0) found.push([last, c, step, flag]); last = c; }
          else if (f[c] & (MARK | stop)) last = -1;
        }
      }
    }
  }

  /** The joined lines as a list, for drawing. */
  function lines(lv, pos) {
    const f = land(lv, pos), { W, H } = lv, out = [];
    const go = (from, step, count, flag, kind, other) => {
      let last = -1;
      for (let k = 0, c = from; k < count; k++, c += step) {
        if (f[c] & kind) {
          if (last >= 0 && (c === last + step ? true : f[last + step] & flag)) out.push({ kind, a: last, b: c, step });
          last = c;
        } else if (!(f[c] & flag)) last = -1;
      }
    };
    for (let y = 0; y < H; y++) { go(y * W, 1, W, RIDGE_H, HILL); go(y * W, 1, W, RIVER_H, SPRING); }
    for (let x = 0; x < W; x++) { go(x, W, H, RIDGE_V, HILL); go(x, W, H, RIVER_V, SPRING); }
    return out;
  }

  /** May you step from a to its neighbour b? */
  function canStep(lv, f, a, b) {
    const along = (a - b === 1 || b - a === 1) ? RIDGE_H : RIDGE_V;
    if (f[b] & SPRING) return false;
    if (f[b] & RIDGE) return !!(f[b] & along);
    if (f[a] & RIDGE) return !!(f[a] & along);
    return stands(lv, f, b);
  }

  /** Would this cell hold you up if you came to it from level ground? */
  function stands(lv, f, c) {
    if (f[c] & (HILL | RIDGE)) return true;
    if (f[c] & (SPRING | RIVER)) return false;
    const g = lv.ground[c];
    return g === '.' || (g === ':' && !!(f[c] & GREEN));
  }

  /** Every cell you can walk to, as a map from cell to the cell before it. */
  function reach(lv, f, from) {
    const prev = new Int16Array(lv.N).fill(-1), queue = [from];
    prev[from] = from;
    for (let q = 0; q < queue.length; q++) {
      const a = queue[q];
      if (a === lv.box) continue;
      for (const b of lv.near[a]) if (prev[b] < 0 && canStep(lv, f, a, b)) { prev[b] = a; queue.push(b); }
    }
    return { prev, cells: queue };
  }

  function path(lv, state, to) {
    const { prev } = reach(lv, land(lv, state.pos), state.you);
    if (prev[to] < 0) return null;
    const out = [to];
    while (out[0] !== state.you) out.unshift(prev[out[0]]);
    return out;
  }

  /** Grass is meadow, and sand a river runs through or beside. Marks can be set down only on grass. */
  function grass(lv, f, c) { return lv.ground[c] === '.' || (lv.ground[c] === ':' && !!(f[c] & (GREEN | RIVER))); }

  /** The marks with one of them in the hand. */
  function lift(pos, i) { const out = pos.slice(); out[i] = -1; return out; }

  /** Any loose mark may be lifted, even the one you stand on, and set on any grass that is there while it is in your hand. */
  function canLift(lv, state, i) { return !!lv.marks[i] && lv.marks[i].loose; }
  function canSet(lv, state, i, c) {
    return canLift(lv, state, i) && c >= 0 && c < lv.N && c !== lv.box && !state.pos.includes(c) && grass(lv, land(lv, lift(state.pos, i)), c);
  }
  function move(lv, state, i, c) {
    if (!canSet(lv, state, i, c)) return null;
    const pos = state.pos.slice();
    pos[i] = c;
    return { pos, you: state.you };
  }
  function walk(lv, state, to) { return path(lv, state, to) ? { pos: state.pos, you: to } : null; }
  function markAt(state, c) { return state.pos.indexOf(c); }

  /** Actions, as stored in puzzles.js: ['walk', x, y] and ['move', x, y, x2, y2]. */
  function act(lv, state, a) {
    const at = (x, y) => y * lv.W + x;
    if (a[0] === 'walk') return walk(lv, state, at(a[1], a[2]));
    const i = markAt(state, at(a[1], a[2]));
    return i < 0 ? null : move(lv, state, i, at(a[3], a[4]));
  }
  function solved(lv, state) { return state.you === lv.box; }

  const api = {
    HILL, SPRING, BOX, RIDGE_H, RIDGE_V, RIDGE, RIVER_H, RIVER_V, RIVER, RUNNING, GREEN, MARK,
    parse, land, lines, canStep, stands, grass, reach, path, lift, canLift, canSet, move, walk, markAt, act, solved,
  };
  if (typeof module !== 'undefined') module.exports = api;
  root.Rules = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
