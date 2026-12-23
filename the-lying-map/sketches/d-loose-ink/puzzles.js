/* Loose ink: the sheets.
 * print is laid down in order, later over earlier: {stone: n} a printed plate n high, {bare} paper that takes paint, {earth: n} a patch n high.
 * EDGE is no stone at all but the end of the paper. water: the pool that holds this point stands at this level.
 * solution and wrong are lists of {stroke: [x,y,x,y,...]} and {walk: [x,y]}. A stroke that starts on earth spreads it, any other stroke wipes.
 * used(trace, R): did this way of solving the sheet go through its point? (for check.js; trace is the list of states)
 */
(function (root) {
  'use strict';
  var EDGE = { stone: 99 };
  function me(S, R) { return R.at(S, S.x * S.P.scale, S.y * S.P.scale); }

  function carried(S, R, h) { var m = me(S, R); return (m.k === 1 || m.depth > 0.05) && m.top >= h; }
  function liftedThenLowered(t, R) { var up = false; return t.some(function (S) { if (carried(S, R, 1.99)) up = true; return up && me(S, R).top <= 1.01; }); }

  var sheets = [
    { id: 'toy', title: 'Practice Sheet',
      print: [EDGE, { bare: 1, rect: [16, 20, 288, 200] }, { stone: 3, rect: [16, 20, 40, 60] }, { stone: 2, rect: [56, 20, 22, 46] }, { stone: 1, rect: [78, 20, 20, 34] },
        { earth: 4, line: [196, 20, 186, 70, 206, 124, 304, 132], width: 18 }, { earth: 5, oval: [110, 140, 24, 20] }, { earth: 2, oval: [220, 188, 30, 16] }],
      water: [{ at: [260, 60], level: 3 }], start: [60, 120],
      point: 'No goal.', solution: [], tempting: '', wrong: [] },

    { id: 'ledge', title: 'The Ledge',
      print: [EDGE, { bare: 1, rect: [40, 50, 160, 140] }, { stone: 3, rect: [200, 80, 80, 80] }, { earth: 2.5, oval: [100, 90, 18, 18] }],
      start: [150, 150], box: [250, 120],
      point: 'What you rub away at the far end of a hill comes up under your feet at this end.',
      solution: [{ stroke: [100, 90, 150, 150, 192, 130] }, { walk: [192, 130] }, { stroke: [100, 66, 100, 110, 90, 90, 112, 92, 130, 120, 140, 146] }, { walk: [244, 120] }],
      tempting: 'Drag the hill to the ledge as a ramp. It arrives, but so thin that it is no step at all.',
      wrong: [{ stroke: [100, 90, 150, 150, 192, 130] }, { walk: [192, 130] }],
      used: function (t, R) { return t.some(function (S) { var m = me(S, R); return m.k === 1 && m.top >= 1.99; }); } },

    { id: 'flood', title: 'Dry Yard',
      print: [EDGE, { bare: 1, rect: [16, 40, 120, 160] }, { bare: 1, rect: [136, 100, 24, 40] }, { stone: 0, rect: [160, 60, 70, 120] }, { stone: 3, rect: [230, 90, 70, 60] }, { earth: 4.4, rect: [138, 100, 20, 40] }],
      water: [{ at: [60, 100], level: 3.6 }], start: [195, 150], box: [270, 120],
      point: 'The flood you were careful not to let in is the lift.',
      solution: [{ stroke: [124, 120, 158, 120] }, { walk: [264, 120] }],
      tempting: 'Bring the earth of the bank over to stand on. Paint does not take on printed stone.',
      wrong: [{ stroke: [150, 106, 215, 106] }],
      used: function (t, R) { return t.some(function (S) { return carried(S, R, 1.99); }); } },

    { id: 'brim', title: 'Brim Full',
      print: [EDGE, { bare: 1, rect: [16, 74, 90, 92] }, { bare: 1, rect: [106, 100, 40, 40] }, { stone: 0, rect: [146, 60, 100, 120] }, { stone: 5, rect: [246, 90, 56, 60] }, { earth: 4.05, rect: [112, 100, 34, 40] }],
      water: [{ at: [200, 100], level: 4.02 }], start: [60, 120], box: [276, 120],
      point: 'A bank has to be high, not thick: its own back is all the earth you need.',
      solution: [{ stroke: [100, 98, 119, 100, 119, 140] }, { walk: [108, 120] }, { stroke: [138, 120, 108, 120] }, { walk: [270, 120] }],
      tempting: 'Drag the bank under your feet at once. It lifts you, but it sinks below the lake, and the lake runs out from under the ledge.',
      wrong: [{ stroke: [130, 120, 60, 120] }],
      used: function (t, R) { return t.some(function (S) { var b = 0; for (var x = 114; x < 146; x += 4) for (var y = 102; y < 140; y += 4) if (R.at(S, x, y).k !== 1) b++; return b >= 4; }); } },

    { id: 'shaft', title: 'Deep Shaft',
      print: [EDGE, { stone: 0, rect: [20, 60, 66, 90] }, { bare: 1, rect: [86, 90, 26, 30] }, { stone: 0, rect: [112, 80, 40, 50] }, { stone: 3, rect: [112, 40, 40, 40] }, { bare: 1, rect: [152, 90, 26, 30] }, { stone: 0, rect: [178, 30, 122, 170] },
        { earth: 4.4, rect: [90, 90, 18, 30] }, { earth: 4.4, rect: [156, 90, 18, 30] }],
      water: [{ at: [50, 100], level: 3.8 }], start: [132, 56], box: [132, 118],
      point: 'To get down, first bring the bottom up: fill the shaft, get in, pull the plug.',
      solution: [{ stroke: [82, 105, 116, 105] }, { walk: [132, 96] }, { stroke: [148, 105, 182, 105] }, { walk: [132, 112] }],
      tempting: 'Open both banks. The water runs straight through to the big yard and you are still up on the ledge.',
      wrong: [{ stroke: [148, 105, 182, 105] }, { stroke: [82, 105, 116, 105] }],
      used: function (t, R) { return liftedThenLowered(t, R); } },

    { id: 'yard', title: 'Wide Yard',
      print: [EDGE, { stone: 0, rect: [16, 60, 74, 130] }, { bare: 1, rect: [90, 70, 100, 40] }, { stone: 0, rect: [190, 70, 40, 40] }, { stone: 3, rect: [230, 60, 60, 60] },
        { bare: 1, rect: [130, 110, 40, 26] }, { stone: 0, rect: [106, 136, 190, 84] }, { earth: 4.4, rect: [92, 70, 18, 40] }, { earth: 7, oval: [150, 87, 14, 14] }],
      water: [{ at: [40, 100], level: 3.8 }], start: [210, 96], box: [266, 90],
      point: 'The same water stands higher in less room: wall off the big yard before you let it in.',
      solution: [{ stroke: [150, 90, 150, 122, 134, 122, 166, 122] }, { stroke: [84, 90, 112, 90] }, { walk: [260, 90] }],
      tempting: 'Open the bank as before. The flood spreads over the big yard and stands knee-deep.',
      wrong: [{ stroke: [84, 90, 112, 90] }],
      used: function (t, R) { var S = t[t.length - 1]; return R.at(S, 280, 200).top < me(S, R).top - 0.4 || t.some(function (Q) { return me(Q, R).depth > R.at(Q, 280, 200).depth + 0.4; }); } },

    { id: 'pool', title: 'Island Pool',
      print: [EDGE, { bare: 1, rect: [70, 80, 112, 70] }, { stone: 0, rect: [182, 80, 30, 34] }, { stone: 3, rect: [212, 80, 50, 34] }, { earth: 8, oval: [106, 114, 23, 23] }],
      water: [{ at: [190, 90], level: 0.85 }], start: [238, 96], box: [198, 100],
      point: 'Sink the island and the water comes up to you; then put the map back as it was, and you are not where you were.',
      solution: [{ stroke: [106, 114, 80, 90, 80, 140, 172, 140, 172, 92, 94, 92, 94, 126, 160, 126, 160, 106, 110, 106] }, { walk: [196, 98] },
        { stroke: [178, 74, 178, 146, 166, 146, 166, 84, 154, 84, 154, 146, 142, 146, 142, 84] }, { stroke: [64, 86, 140, 86, 140, 98, 64, 98] }, { stroke: [64, 144, 140, 144, 140, 132, 64, 132] }],
      tempting: 'Swim in over the sunken island, then undo. The water goes down, and you are back on the ledge.',
      wrong: [{ stroke: [106, 114, 80, 90, 80, 140, 172, 140, 172, 92, 94, 92, 94, 126, 160, 126, 160, 106, 110, 106] }, { walk: [196, 98] }],
      used: function (t, R) { return liftedThenLowered(t, R); } },

    { id: 'puddle', title: 'Thin Water',
      print: [EDGE, { bare: 1, rect: [40, 60, 200, 130] }, { stone: 0, rect: [212, 60, 28, 28] }, { stone: 3, rect: [240, 60, 50, 28] }, { earth: 9, oval: [112, 124, 25, 25] }],
      water: [{ at: [220, 70], level: 0.9 }], start: [226, 74], box: [268, 74],
      point: 'Water can be fenced in and squeezed: draw a wall round your own bit of the puddle, then push the wall in until it lifts you.',
      solution: [{ stroke: [112, 124, 146, 110, 152, 54, 152, 104, 172, 124, 248, 124] }, { stroke: [156, 100, 166, 64, 176, 64, 176, 116, 236, 116, 236, 104, 190, 104, 190, 64, 198, 64, 198, 98, 236, 98] }, { walk: [262, 74] }],
      tempting: 'Sink the island, as in the pool. This puddle is so wide that the water hardly stirs.',
      wrong: [{ stroke: [112, 124, 60, 80, 60, 170, 80, 170, 80, 80, 140, 80, 140, 170, 160, 170, 160, 80, 120, 80, 120, 170, 200, 170, 200, 120, 100, 120] }],
      used: function (t, R) { var S = t[t.length - 1]; return t.some(function (Q) { return carried(Q, R, 1.99); }) && R.at(S, 236, 186).top < 1.7; } },

    { id: 'lake', title: 'Lake Post',
      print: [EDGE, { bare: 1, rect: [30, 40, 260, 160] }, { stone: 3, rect: [30, 40, 40, 40] }, { earth: 9, oval: [104, 152, 24, 24] }, { stone: 0, oval: [180, 110, 7, 7] }],
      water: [{ at: [250, 60], level: 2.2 }], start: [50, 60], box: [180, 110],
      point: 'Wall in a little of the lake with yourself inside, then push the wall outwards: your own small lake goes shallow and sets you down on the bottom.',
      solution: [{ walk: [180, 117] },
        { stroke: [112, 144, 150, 126, 164, 120, 161, 111, 163, 102, 169, 95, 177, 91, 186, 92, 194, 97, 198, 105, 199, 114, 194, 122, 187, 128, 178, 129, 169, 126, 163, 119, 161, 110, 154, 110,
          156, 99, 163, 90, 172, 85, 183, 84, 194, 88, 202, 96, 206, 106, 205, 117, 200, 126, 191, 133, 181, 136, 170, 134, 161, 128, 155, 118, 154, 107, 157, 97] },
        { stroke: [180, 110, 189, 110, 186, 117, 179, 119, 173, 115, 171, 108, 176, 102, 183, 102, 189, 107, 188, 115, 194, 110, 192, 118, 186, 123, 178, 124, 171, 121, 167, 114, 166, 106, 171, 100, 178, 96, 185, 97, 191, 102, 194, 109, 192, 117] }],
      tempting: 'Paint the lake floor up under the letterbox. It stands on printed stone. Then a ring around it: the water inside stays just as deep.',
      wrong: [{ walk: [180, 117] }, { stroke: [112, 144, 150, 126, 164, 120, 161, 111, 163, 102, 169, 95, 177, 91, 186, 92, 194, 97, 198, 105, 199, 114, 194, 122, 187, 128, 178, 129, 169, 126, 163, 119, 161, 110] }],
      used: function (t, R) { var S = t[t.length - 1]; return me(S, R).top <= 1.01 && R.at(S, 280, 50).depth >= 1.9; } }
  ];

  var api = { sheets: sheets };
  if (typeof module !== 'undefined') module.exports = api;
  root.Puzzles = api;
})(typeof window !== 'undefined' ? window : globalThis);
