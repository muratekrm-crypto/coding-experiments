// The sheets. map: one character per square, ' ' is off the sheet. The look of each sign is the page's business.
//   .  bare paper    b r z  line signs    s w  wash signs    A T D  signs drawn once (dot, triangle, diamond)    L  the square sign
// key: [sign, meaning] from top to bottom. loops: r joins row r and row r + 1.
// solution: { walk: [x, y] } or { pull: row }. Every pull is one change of the map.
// avoid: what check.js forbids to see whether the point is really needed. ban(L, before, row, after) is asked before each pull;
// `before` has the walker standing where the loop is pulled.
(function (root) {
  'use strict';
  function ground(L, s) { return L.signs[L.ground[s.at[s.means.indexOf('YOU')]]]; }
  function row(L, sign) { return L.signs.indexOf(sign); }
  function placeOf(s, meaning) { return s.at[s.means.indexOf(meaning)]; }

  var sheets = [
    {
      title: 'Loose Key', toy: true,
      map: ['ssssssss',
            's..b...s',
            's.wb...s',
            'swwbrrrr',
            's..b..ws',
            'ssssssss'],
      points: { A: [1, 1], T: [5, 1], D: [5, 4] },
      key: [['s', 'WATER'], ['.', 'MEADOW'], ['w', 'FIRE'], ['b', 'WATER'], ['r', 'ROAD'], ['A', 'YOU'], ['T', 'WATER'], ['D', 'ROAD']],
      loops: [0, 1, 2, 3, 5, 6]
    },
    {
      title: 'Two Lines',
      point: 'The key changes every line at once, and I may change it again when I am half way.',
      map: ['..bb.r..',
            '...b.r..',
            '...b.rr.',
            '...b..r.',
            '...b..r.'],
      points: { A: [1, 3], L: [7, 1] },
      key: [['.', 'MEADOW'], ['b', 'WATER'], ['r', 'ROAD'], ['A', 'YOU'], ['L', 'LETTERBOX']],
      loops: [1],
      solution: [{ pull: 1 }, { walk: [4, 2] }, { pull: 1 }, { walk: [7, 1] }],
      tempting: 'Pull once and march on: the brown road ahead has become the second river.',
      avoid: { what: 'pull only on the first bank', ban: function (L, s) { return s.at[row(L, 'A')] % L.W > 3; } }
    },
    {
      title: 'Torn Corner',
      point: 'The letterbox is an entry in the key like any other: it need not be reached, it can be sent down the key to a sign I can reach.',
      map: ['...b..ww',
            '...b.www',
            '...b..w.',
            '...b.   ',
            '..bb. . '],
      points: { A: [1, 2], L: [6, 4] },
      key: [['.', 'MEADOW'], ['b', 'WATER'], ['w', 'MEADOW'], ['L', 'LETTERBOX'], ['A', 'YOU']],
      loops: [1, 2],
      solution: [{ pull: 2 }, { pull: 1 }, { walk: [3, 2] }],
      tempting: 'Dry the river first and run to the tear: there is no land between the sheet and the scrap.',
      avoid: { what: 'the letterbox stays the square sign', ban: function (L, s, r) { return r === 2; } }
    },
    {
      title: 'Two Islands',
      point: 'Bare paper is a sign too, and it can only be changed by someone who is not standing on it.',
      map: ['ssssssss',
            's..sssss',
            's..rs...',
            's..sr...',
            'ssss....',
            'ssssssss'],
      points: { A: [1, 1], L: [7, 3] },
      key: [['s', 'WATER'], ['.', 'MEADOW'], ['r', 'ROAD'], ['A', 'YOU'], ['L', 'LETTERBOX']],
      loops: [0],
      solution: [{ walk: [3, 2] }, { pull: 0 }, { walk: [4, 3] }, { pull: 0 }, { walk: [7, 3] }],
      tempting: 'Cross the dry sea bed straight to the other island: its shore is water now.',
      avoid: { what: 'only one turn of sea and land', ban: function (L, s) { return s.means[row(L, '.')] !== 'MEADOW'; } }
    },
    {
      title: 'Long Fire',
      point: 'Fire beside water is out, so with the meadow flooded the whole burning wall is the path.',
      map: ['....z...',
            '....z...',
            'bbbbz...',
            '....z...',
            '....z...'],
      points: { A: [6, 1], L: [1, 4] },
      key: [['b', 'WATER'], ['.', 'MEADOW'], ['z', 'FIRE'], ['A', 'YOU'], ['L', 'LETTERBOX']],
      loops: [0],
      solution: [{ walk: [4, 2] }, { pull: 0 }, { walk: [4, 3] }, { pull: 0 }, { walk: [1, 4] }],
      tempting: 'Turn the world and walk down the dry river bed: it leads nowhere but the edge of the sheet.',
      avoid: { what: 'never stand in the wall away from the river', ban: function (L, s) {
        var c = placeOf(s, 'YOU'); return ground(L, s) === 'z' && !L.near[c].some(function (d) { return L.signs[L.ground[d]] === 'b'; });
      } }
    },
    {
      title: 'Three Rooms',
      point: 'I am a sign too: the pond and I trade places, and so take turns walking through the fire.',
      map: ['........',
            'zzzzzzzz',
            '...z....',
            '...z....',
            '...z....'],
      points: { A: [5, 0], T: [2, 2], L: [6, 3] },
      key: [['.', 'MEADOW'], ['z', 'FIRE'], ['A', 'YOU'], ['T', 'WATER'], ['L', 'LETTERBOX']],
      loops: [2],
      solution: [{ walk: [2, 1] }, { pull: 2 }, { walk: [3, 1] }, { pull: 2 }, { walk: [6, 3] }],
      tempting: 'Stand at the wall above the letterbox and trade: the fire goes out, and the pond is the plug in its own gap.',
      avoid: { what: 'the pond never lies in the line of fire', ban: function (L, s, r) { return ground(L, s) === 'z'; } }
    },
    {
      title: 'One River',
      point: 'To turn the land under me I must stand on something that is not the land, so I bring it and leave it where I will need it.',
      map: ['.....b..',
            '.....b..',
            '.....bb.',
            '......b.',
            '......b.'],
      points: { A: [2, 3], D: [1, 1], L: [7, 1] },
      key: [['b', 'WATER'], ['.', 'MEADOW'], ['D', 'ROAD'], ['A', 'YOU'], ['L', 'LETTERBOX']],
      loops: [0, 2],
      solution: [{ walk: [4, 1] }, { pull: 2 }, { walk: [4, 1] }, { pull: 0 }, { walk: [5, 1] }, { pull: 2 }, { walk: [5, 1] }, { pull: 0 }, { walk: [7, 1] }],
      tempting: 'Leave the plank at the bank and look for a way to push it over the water: it only ever lies where I have stood.',
      avoid: { what: 'never turn the land while standing on the plank', ban: function (L, s, r) {
        return r === 0 && s.at.some(function (c, q) { return c === placeOf(s, 'YOU') && s.means[q] === 'ROAD'; });
      } }
    },
    {
      title: 'Straight Wall',
      point: 'The pond that opens the wall also blocks the gap, unless I am the very thing it was laid upon.',
      map: ['........',
            'zzzzzzzz',
            '........',
            '........',
            '........'],
      points: { A: [1, 3], T: [5, 4], D: [3, 2], L: [6, 0] },
      key: [['.', 'MEADOW'], ['z', 'FIRE'], ['A', 'YOU'], ['T', 'WATER'], ['D', 'ROAD'], ['L', 'LETTERBOX']],
      loops: [2, 3],
      solution: [{ walk: [3, 2] }, { pull: 2 }, { pull: 3 }, { walk: [6, 0] }],
      tempting: 'Trade with the pond right at the wall: the fire goes out behind the pond, where nobody can get to it.',
      avoid: { what: 'no two signs on one square', ban: function (L, s) {
        var h = placeOf(s, 'YOU'); return s.at.some(function (c, q) { return c === h && s.means[q] !== 'YOU'; });
      } }
    },
    {
      title: 'Three Lines',
      point: 'The letterbox can be sent half way to meet me, and it is also my ticket back to where I left it.',
      map: ['...brb..',
            '...brb..',
            '...brb..',
            '...brb..',
            '...brb..'],
      points: { A: [0, 1], L: [7, 3] },
      key: [['.', 'MEADOW'], ['b', 'WATER'], ['r', 'ROAD'], ['A', 'YOU'], ['L', 'LETTERBOX']],
      loops: [1, 3],
      solution: [{ pull: 1 }, { walk: [3, 1] }, { pull: 3 }, { pull: 1 }, { pull: 3 }, { walk: [4, 1] }, { pull: 3 }, { pull: 1 }, { walk: [4, 1] }],
      tempting: 'Trade places with the letterbox: now I am where it was, it is where I was, and the three lines are still between us.',
      avoid: { what: 'the letterbox never lies on the middle line', ban: function (L, s, r) { return r === 3 && ground(L, s) === 'r'; } }
    }
  ];

  // Further points, found with the solver and kept as bare maps. They are checked like the sheets but not on the page.
  // without: a sheet with the thing that carries the point taken away, for points that are about the walk and not about a pull.
  sheets.spare = [
    { title: 'Two Ponds', point: 'I may stand in a gap while it closes, so one water can open two doors, one after the other.',
      map: ['...z...', '...z...', '...z...', '..zzzzz', '.......'], points: { A: [4, 4], T: [3, 4], D: [2, 2], L: [4, 1] },
      key: [['.', 'MEADOW'], ['z', 'FIRE'], ['T', 'WATER'], ['D', 'ROAD'], ['A', 'YOU'], ['L', 'LETTERBOX']], loops: [2],
      solution: [{ pull: 2 }, { walk: [2, 3] }, { pull: 2 }, { walk: [3, 3] }, { pull: 2 }, { walk: [4, 1] }],
      avoid: { what: 'never pull while standing in the wall', ban: function (L, s) { return ground(L, s) === 'z'; } } },
    { title: 'Return Ticket', point: 'Whatever I leave on a line brings me back onto that line after it has changed, even a pond.',
      map: ['...br..', '...br..', '...br..', '...br..', '...br..'], points: { A: [1, 1], T: [2, 3], L: [5, 2] },
      key: [['.', 'MEADOW'], ['b', 'WATER'], ['r', 'ROAD'], ['A', 'YOU'], ['T', 'WATER'], ['L', 'LETTERBOX']], loops: [1, 3],
      solution: [{ pull: 1 }, { walk: [3, 1] }, { pull: 3 }, { pull: 1 }, { pull: 3 }, { walk: [5, 2] }],
      avoid: { what: 'nothing is left on the blue line', ban: function (L, s, r) { return r === 3 && ground(L, s) === 'b'; } } },
    { title: 'Small Change', point: 'One plank is enough for a whole river, if the river is given its meaning.',
      map: ['.r.b...', '.r.b...', '.r.b...', '.r.b...', '.r.b...'], points: { A: [5, 0], D: [2, 1], L: [0, 3] },
      key: [['.', 'MEADOW'], ['r', 'WATER'], ['b', 'WATER'], ['D', 'ROAD'], ['A', 'YOU'], ['L', 'LETTERBOX']], loops: [1, 2],
      solution: [{ pull: 2 }, { walk: [2, 0] }, { pull: 1 }, { walk: [0, 3] }],
      avoid: { what: 'the plank keeps its meaning', ban: function (L, s, r) { return r === 2; } } },
    { title: 'Up the Key', point: 'A meaning passes through every row on its way, so the road reaches the last line only by way of the middle one.',
      map: ['.z.b.r.', '.z.b.r.', '.z.b.r.', '.z.b.r.', '.z.b.r.'], points: { A: [6, 2], L: [0, 2] },
      key: [['.', 'MEADOW'], ['b', 'WATER'], ['z', 'ROAD'], ['r', 'WATER'], ['A', 'YOU'], ['L', 'LETTERBOX']], loops: [1, 2],
      solution: [{ pull: 2 }, { walk: [4, 2] }, { pull: 2 }, { pull: 1 }, { walk: [2, 2] }, { pull: 1 }, { walk: [0, 2] }],
      avoid: { what: 'the road never lies on the middle row', ban: function (L, s, r, t) { return t.means[2] === 'ROAD'; } } },
    { title: 'Old Place', point: 'Two can only change places; with a third sign in between there is room to leave the letterbox on my side.',
      map: ['...b...', '...b...', '...b...', '...b...', '...b...'], points: { A: [1, 1], D: [1, 3], L: [5, 2] },
      key: [['.', 'MEADOW'], ['b', 'WATER'], ['L', 'LETTERBOX'], ['A', 'YOU'], ['D', 'ROAD']], loops: [2, 3],
      solution: [{ pull: 3 }, { pull: 2 }, { walk: [1, 1] }],
      avoid: { what: 'the diamond keeps its meaning', ban: function (L, s, r) { return r === 3; } } },
    { title: 'Door and Box', point: 'The pond that opened the wall can turn into the letterbox once I am standing in the gap.',
      map: ['....z...', '....z...', '....z...', '        ', '........'], points: { A: [1, 4], L: [0, 0], T: [7, 0] },
      key: [['.', 'MEADOW'], ['z', 'FIRE'], ['A', 'YOU'], ['L', 'LETTERBOX'], ['T', 'WATER']], loops: [2, 3],
      solution: [{ pull: 2 }, { walk: [3, 0] }, { pull: 3 }, { walk: [4, 0] }, { pull: 2 }, { walk: [3, 0] }],
      avoid: { what: 'pond and letterbox never trade with each other', ban: function (L, s, r) { return s.means[r] !== 'YOU' && s.means[r + 1] !== 'YOU'; } } },
    { title: 'Burning Meadow', point: 'When the whole meadow burns, the banks of the river are the road.',
      map: ['....z...', '....z...', 'r...z..r', 'bbbbzbbb', '....z...'], points: { A: [1, 1], L: [7, 0] },
      key: [['z', 'FIRE'], ['.', 'MEADOW'], ['b', 'WATER'], ['r', 'ROAD'], ['A', 'YOU'], ['L', 'LETTERBOX']], loops: [0],
      solution: [{ walk: [0, 2] }, { pull: 0 }, { walk: [7, 2] }, { pull: 0 }, { walk: [7, 0] }],
      avoid: { what: 'no river', without: function (sheet) { return Object.assign({}, sheet, { map: sheet.map.map(function (m) { return m.replace(/b/g, '.'); }) }); } } },
    { title: 'Printed Key', point: 'The key is printed on the sheet, so it is a place one can walk to, and there is a letterbox in it.',
      map: ['........', '...... b', '...... r', ' ..... L', '. ....  '], points: { A: [2, 1], D: [4, 3], L: [0, 4] },
      key: [['.', 'MEADOW'], ['b', 'WATER'], ['r', 'ROAD'], ['L', 'LETTERBOX'], ['A', 'YOU'], ['D', 'ROAD']], loops: [1, 4],
      solution: [{ pull: 1 }, { walk: [7, 1] }, { pull: 4 }, { walk: [7, 1] }, { pull: 1 }, { walk: [7, 3] }],
      avoid: { what: 'no letterbox in the key', without: function (sheet) { return Object.assign({}, sheet, { map: sheet.map.map(function (m) { return m.replace('L', ' '); }) }); } } },
    { title: 'Corner Pond', point: 'Fire and water may change places too, and the corner I was in while it was dry is the gap when they change back.',
      map: ['b......', 'b......', 'zzzzzzz', 'b......', 'b......'], points: { A: [5, 0], T: [3, 1], L: [3, 4] },
      key: [['.', 'MEADOW'], ['z', 'FIRE'], ['b', 'WATER'], ['A', 'YOU'], ['T', 'WATER'], ['L', 'LETTERBOX']], loops: [1, 3],
      solution: [{ pull: 1 }, { walk: [0, 1] }, { pull: 3 }, { pull: 1 }, { walk: [1, 1] }, { pull: 3 }, { walk: [3, 4] }],
      avoid: { what: 'nothing is left on the river', ban: function (L, s, r) { return r === 3 && ground(L, s) === 'b'; } } }
  ];
  if (typeof module !== 'undefined') module.exports = sheets; else root.SHEETS = sheets;
})(this);
