/* Further points that already have a sheet. Not in the page; check.js proves each of them the same way.
 * Same format as puzzles.js, without titles for the player. */
'use strict';
const R = require('./rules.js');
const { HILL, RIVER } = R;
const any = (f, flag) => f.some(v => v & flag);
/** Does the hill that was just set down hold a ridge along its row and another along its column? */
function corner({ lv, g, i, to }) {
  if (lv.marks[i].kind !== HILL) return false;
  const { W, N } = lv, x = to % W, has = (c, ok, flag) => ok && !!(g[c] & (flag | HILL));
  return (has(to - 1, x > 0, R.RIDGE_H) || has(to + 1, x < W - 1, R.RIDGE_H)) && (has(to - W, to >= W, R.RIDGE_V) || has(to + W, to + W < N, R.RIDGE_V));
}
module.exports = [
  { title: 'spare: bank', point: 'Grass that a river made, far out in the sand, is somewhere to set a hill.',
    ground: ['.::::::', ':::::::', ':::::::', ':::::::', '.:::::.', ':::::::'],
    marks:  ['@....h.', '.......', '.......', '.......', 'H.....X', 's.....s'],
    without: ['setting marks on grass a river made', t => t.lv.ground[t.to] === ':'] },
  { title: 'spare: bloom', point: 'The ridge that carries you dries the river you were going to: stop above its bed and let the ridge go.',
    ground: ['::::::::', '::::::::', '::::::::', '::::::::', '.:::::::', '::::::::', '::::::..'],
    marks:  ['......h.', '........', '........', 's......s', 'X.......', '........', '......@H'],
    without: ['the river starting to run again', t => !any(t.f, RIVER) && any(t.g, RIVER)] },
  { title: 'spare: river end', point: 'Shorten the river, step round its end, and let it grow past you.',
    ground: [':::::::', ':::::..', ':::::::', ':::::..', ':::::::', ':::::..'],
    marks:  ['.......', '......X', '.......', 's.....S', '.......', '......@'],
    without: ['moving the spring while you stand on its grass', t => t.lv.ground[t.w] === ':'] },
  { title: 'spare: hand over', point: 'Half a desert at a time: let the river swing across to the other side while you stand where both rivers would pass.',
    ground: [':::::::', ':::::::', ':::::::', ':::::::', ':::::::', '.::::..'],
    marks:  ['...S...', '.......', '.......', '.......', '.......', '@..s..X'],
    without: ['moving the spring while you are out on the sand', t => t.lv.ground[t.w] === ':'] },
  { title: 'spare: corner', point: 'One hill can hold up two ridges, if you find the place that looks both ways.',
    ground: ['~.~~~~~', '~~~~~~.', '~~~~~~~', '~.~~~~~', '~~~~~~~', '~~~~~.~', '~~~~~~~'],
    marks:  ['.@.....', '.h.....', '.......', '.H.....', '.......', '.....X.', '......h'],
    without: ['a hill at the corner of two ridges', corner] },
  { title: 'spare: two hills', point: 'Two hills of your own need nothing printed: stand on one and send the other ahead.',
    ground: ['.~~~~.', '~~~~~~', '~~~~~~', '~~~~~~', '~~..~.'],
    marks:  ['@....H', '......', '......', '......', '..XH..'],
    without: ['moving the hill that starts on the far shore', t => t.i === 0] },
];
