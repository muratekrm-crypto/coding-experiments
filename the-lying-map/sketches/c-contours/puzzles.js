// Sheets in playing order. Sheet 0 is the toy. In `solution`, 'v3,2' is a press on that edge, [x, y] is a walk to that cell.
// h x,y = the edge on top of cell x,y.  v x,y = the edge on its left.
(function () {
  'use strict';
  const sheets = [
    {
      title: 'Loose Ends', width: 9, pen: 6,
      point: 'Toy: nothing to solve. A dam, a lake behind it, a double hill, an islet, six lines in hand and every line brown.',
      solution: [], tempting: '',
      map: [
        '+   +   +   +~~~+   +   +   +   +   +',
        '            !   !                    ',
        '+   +   +   +   +   +~~~+~~~+~~~+   +',
        '  S         !   !   !           !    ',
        '+   +~~~+   +   +   +   +~~~+   +   +',
        '    !   !   !   !   !   !   !   !    ',
        '+   +~~~+   +   +   +   +~~~+   +   +',
        '            !   !   !           !    ',
        '+   +   +   +   +   +~~~+~~~+~~~+   +',
        '            !   !                    ',
        '+   +   +   +   +   +   +   +   +   +',
        '            !   !     @              ',
        '+   +   +   +~~~+   +   +   +   +   +'
      ]
    },
    {
      title: 'The Long Valley', width: 6, pen: 1,
      point: 'A line far away lifts the ground under my feet: the whole valley goes up, and I go with it.',
      solution: ['h2,4', [3, 1]],
      tempting: 'Draw the line right beside the postie, or against the hill. Nothing moves: the ground still leaks out through the open end.',
      map: [
        '+   +   +---+---+---+---+',
        '        |               |',
        '+   +---+   +---+---+---+',
        '    | @     | X     |    ',
        '+   +   +   +---+---+   +',
        '    |       |            ',
        '+   +---+   +---+   +   +',
        '        |       |        ',
        '+   +---+   +---+   +   +',
        '    |                    ',
        '+   +---+---+   +   +   +'
      ]
    },
    {
      title: 'Over the Ridge', width: 6, pen: 1,
      point: 'Ground can be brought up to meet me and let down again with me on it: the same line is my way up and my way down.',
      solution: [[1, 3], 'v1,3', [2, 1], 'v1,3', 'v4,1', [3, 1], 'v4,1', [5, 2]],
      tempting: 'Ride up, walk the ridge, and stop: the letterbox is right below and there is no way to climb down to it. The line is still behind you, holding up a step you no longer need.',
      map: [
        '+   +   +---+   +   +   +',
        '        |   |            ',
        '+   +   +   +---+   +   +',
        '        |   |            ',
        '+   +   +   +---+   +   +',
        '        |   |         X  ',
        '+   +---+   +   +   +   +',
        '  @     |   |            ',
        '+   +---+   +   +   +   +',
        '        |   |            ',
        '+   +   +---+   +   +   +'
      ]
    },
    {
      title: 'Steep Ground', width: 6, pen: 2,
      point: 'One line can hold only one step. To go higher at the edge of a cliff, first raise the ground at the foot of it.',
      solution: [[2, 3], 'v2,3', 'h2,5', [2, 2]],
      tempting: 'Close the last side of the little room beside the summit. It is now fenced all round and does not rise: its outer wall is already busy holding up the terrace.',
      map: [
        '+   +   +   +   +   +   +',
        '                         ',
        '+   +---+---+---+---+   +',
        '    |               |    ',
        '+   +   +---+---+   +   +',
        '    | @ | X     |   |    ',
        '+   +   +---+---+   +   +',
        '    |       |       |    ',
        '+   +---+---+---+---+   +',
        '        |   |            ',
        '+   +   +   +   +   +   +'
      ]
    },
    {
      title: 'Little Summit', width: 6, pen: 0,
      point: 'The same line in the same place lifts me twice: what it lifts depends on where I am standing when it closes.',
      solution: ['v4,4', [3, 4], 'v4,4', [3, 3], 'v4,4', [2, 3], 'v4,4', [2, 2]],
      tempting: 'Ride up once, walk round to the summit, and look for another line to spend. There is only the one, and it is already where it has to be.',
      map: [
        '+   +   +   +   +   +   +',
        '                         ',
        '+   +---+---+---+   +   +',
        '    |           |        ',
        '+   +   +---+   +   +   +',
        '    |   | X |   |        ',
        '+   +   +---+   +   +   +',
        '    |   |   |   |     @  ',
        '+   +---+---+---+   +   +',
        '        |       !        ',
        '+   +   +---+---+   +   +'
      ]
    },
    {
      title: 'The Wet Valley', width: 6, pen: 1,
      point: 'Water rises with the ground it springs from, so being high is not enough: I have to be higher than the spring.',
      solution: ['h2,3', [3, 1]],
      tempting: 'Close the valley at its mouth, as on the first sheet. Everything rises, the lake too, and now it spills over the letterbox as well.',
      map: [
        '+   +   +---+---+---+---+',
        '        |               |',
        '+   +---+   +---+---+---+',
        '    | @     | X     |    ',
        '+   +   +   +---+---+   +',
        '    |       |            ',
        '+   +---+   +---+   +   +',
        '        | S     |        ',
        '+   +---+   +---+   +   +',
        '    |                    ',
        '+   +---+---+   +   +   +'
      ]
    },
    {
      title: 'Two Ridges', width: 6, pen: 2,
      point: 'A line is not a wall. To stop water, the gap itself has to become a hill.',
      solution: ['v3,2', 'v4,2', [5, 4]],
      tempting: 'One line across the gap, like a gate. The water runs straight over it: a line that closes nothing is only ink.',
      map: [
        '+   +   +   +---+   +   +',
        '            |   |        ',
        '+   +   +   +   +   +   +',
        '  S         |   |        ',
        '+   +   +   +---+   +   +',
        '                      @  ',
        '+   +   +   +---+   +   +',
        '            |   |        ',
        '+   +   +   +   +   +   +',
        '            |   |     X  ',
        '+   +   +   +---+   +   +'
      ]
    },
    {
      title: 'The High Lake', width: 6, pen: 0,
      point: 'A line that goes round both of us keeps us apart by nothing. Let the whole world sink a step and its ink is free.',
      solution: ['h4,4', 'h3,2', [4, 1]],
      tempting: 'Take the line from the letterbox\'s hill and build the bridge with it. The bridge stands, you walk to its end, and the letterbox is under water one step below you. The shore of the great lake looks far too important to touch.',
      map: [
        '+---+---+---+---+---+---+',
        '|                 S     |',
        '+   +---+---+---+---+   +',
        '|   | @ |       | X |   |',
        '+   +   +---+   +   +   +',
        '|   |   |       |   !   |',
        '+   +---+       +---+   +',
        '|                       |',
        '+---+---+---+---+~~~+---+',
        '                         ',
        '+   +   +   +   +   +   +'
      ]
    },
    {
      title: 'The Long Dam', width: 6, pen: 0,
      point: 'The dam can do without its last room for a moment. Let the flood in, cut the room off, step in dry, and let the flood carry the line back out behind me.',
      solution: ['v5,2', 'v4,2', [4, 2], 'v4,2', 'v5,2', [3, 1]],
      tempting: 'Rub out the only brown line and the dam goes: the whole land is under water and you are floating in it. It looks like the one thing you must never do.',
      map: [
        '+   +   +   +---+   +   +',
        '            |   |        ',
        '+   +   +   +   +   +   +',
        '  S         | X |        ',
        '+   +   +   +   +---+   +',
        '            |       !    ',
        '+   +   +   +   +---+   +',
        '            |   |        ',
        '+   +   +   +   +   +   +',
        '            |   |     @  ',
        '+   +   +   +---+   +   +'
      ]
    }
  ];
  if (typeof module !== 'undefined') module.exports = sheets; else window.Puzzles = sheets;
})();
