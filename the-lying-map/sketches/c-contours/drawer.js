// Points that did not get a sheet of their own, each on the smallest map that shows it. check.js proves them; index.html#drawer plays them.
(function () {
  'use strict';
  const drawer = [
    { title: 'Between Equals', width: 6, pen: 0, solution: ['v2,0', 'h3,1', [4, 0]], tempting: '',
      point: 'The line between two rooms of the same height holds nothing up. It is free ink.',
      map: ['+   +---+---+---+---+   +', '    | @ !   |   | X |    ', '+   +---+   +   +---+   +', '        |   |            ', '+   +   +~~~+   +   +   +', '  S                      ', '+   +   +   +   +   +   +', '                         ', '+   +   +   +   +   +   +'] },
    { title: 'Raise the Letterbox', width: 5, pen: 1, solution: ['h2,3', [2, 2]], tempting: '',
      point: 'I need not go to the letterbox: lift the letterbox out of the water to me.',
      map: ['+   +   +   +   +   +', '                  S  ', '+   +---+---+---+   +', '    | @ |   |        ', '+   +---+   +   +   +', '        | X |        ', '+   +---+   +---+   +', '    |           |    ', '+   +---+   +---+   +'] },
    { title: 'Lower the Summit', width: 5, pen: 0, solution: ['v4,0', [2, 1]], tempting: '',
      point: 'The summit comes down to me when the ground round it goes, though nothing on the summit was touched.',
      map: ['+   +---+---+---+   +', '    |           !    ', '+   +   +---+   +   +', '    |   | X |   |    ', '+   +---+---+---+   +', '        | @ |        ', '+   +   +---+   +   +', '                     ', '+   +   +   +   +   +'] },
    { title: 'Sink the Spring', width: 6, pen: 0, solution: ['v1,1', [3, 1]], tempting: '',
      point: 'I cannot keep the water out, but I can lower the ground it comes from.',
      map: ['+   +   +   +   +   +   +', '                         ', '+   +---+---+---+---+---+', '    ! S     | X   @ |    ', '+   +---+   +---+---+   +', '        |   |            ', '+   +   +---+   +   +   +'] },
    { title: 'The Same Fence', width: 6, pen: 0, solution: ['v2,1', 'v5,1', [4, 1]], tempting: '',
      point: 'Between two shores one line closes a long hill as cheaply as a short one: let go, float, close it further out.',
      map: ['+   +   +   +   +   +   +', '  S                      ', '+   +---+---+---+---+   +', '    | @ !         X      ', '+   +---+---+---+---+   +', '                         ', '+   +   +   +   +   +   +'] },
    { title: 'Not Together', width: 5, pen: 1, solution: ['v1,1', [3, 1]], tempting: '',
      point: 'If the letterbox rises with me it is as far away as before: the line must lift only one of us.',
      map: ['+---+---+---+---+---+', '|                   |', '+   +---+---+---+   +', '|     @     | X |   |', '+   +---+---+---+   +', '|                    ', '+---+---+---+---+---+'] },
    { title: 'Give It Back', width: 6, pen: 0, solution: ['v5,2', 'h3,2', [2, 1], 'v1,1', 'v5,2', [4, 1]], tempting: '',
      point: 'Once I stand on the bridge, the hill I came from is only ink: what I took from the letterbox I can give back.',
      map: ['+---+---+---+---+---+---+', '|                 S     |', '+   +---+---+---+---+   +', '|   ! @ |       | X |   |', '+   +   +---+   +   +   +', '|   |   |       |   !   |', '+   +---+       +---+   +', '|                       |', '+---+---+---+---+---+---+', '                         ', '+   +   +   +   +   +   +'] },
    { title: 'Leaving the Dam', width: 6, pen: 0, solution: [[4, 1], 'v5,1', 'v4,1', [5, 4]], tempting: '',
      point: 'The dam does not need the piece I am standing on.',
      map: ['+   +   +   +---+   +   +', '            |   |        ', '+   +   +   +   +---+   +', '  S         | @     !    ', '+   +   +   +   +---+   +', '            |   |        ', '+   +   +   +   +   +   +', '            |   |        ', '+   +   +   +   +   +   +', '            |   |     X  ', '+   +   +   +---+   +   +'] }
  ];
  if (typeof module !== 'undefined') module.exports = drawer; else window.Drawer = drawer;
})();
