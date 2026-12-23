/* Sheets in playing order. Two pictures of the same size:
 * ground  . meadow   ~ water   : sand
 * marks   H loose hill   h printed hill   S loose spring   s printed spring   X letterbox   @ you
 * Actions: ['walk', x, y] and ['move', fromX, fromY, toX, toY]. Column and row start at 0, top left. */
(function (root) {
  'use strict';
  const Puzzles = [
    {
      title: 'A Fine Day',
      point: 'A toy: hills reach for hills and springs for springs, and whatever is put between them parts them.',
      tempting: '',
      solution: [],
      ground: ['........', '.~~~~...', '.~~~~...', '....::::', '...:::::', '..::::::'],
      marks:  ['H.....H.', '........', '.......S', '..H..@..', 'S......S', 'H.......'],
    },
    {
      title: 'Good Fences',
      point: 'A wall hangs between two hills: take one end away and all of it goes.',
      tempting: 'None: the first thing anyone does to the hill opens the way. That is the job of the sheet.',
      solution: [['move', 5, 2, 0, 0], ['walk', 3, 0]],
      ground: ['......', '~....~', '~.....', '~....~', '......'],
      marks:  ['...X..', '......', 'h....H', '......', '..@...'],
    },
    {
      title: 'Small Island',
      point: 'The same wall, seen from its end, is a road. The rock holds you while the hill you came from overtakes you.',
      tempting: 'Put the hill on the far shore, in line with the rock: the ridge is there, and starts where you are not.',
      solution: [['move', 6, 3, 1, 2], ['walk', 4, 2], ['move', 1, 2, 6, 2], ['walk', 6, 1]],
      ground: ['~~~~~~~', '~~~~~~.', '~.~~~~.', '~~~~~~.', '~~~~~~~'],
      marks:  ['.......', '......X', '.@..h..', '......H', '.......'],
    },
    {
      title: 'Two Shores',
      point: 'The way up a ridge, and the way down again, is one more hill inside it.',
      tempting: 'Put the hill against the ridge like a ladder. You stand on it, next to the road, and cannot step across: the side is a cliff all the way along.',
      solution: [['move', 2, 3, 1, 2], ['walk', 4, 2], ['move', 1, 2, 5, 2], ['walk', 4, 0]],
      ground: ['~~~~..~', '~~~~..~', '~.~~~.~', '~..~~~~', '~..~~~~'],
      marks:  ['....X..', '.......', 'h.....h', '..H....', '.@.....'],
    },
    {
      title: 'Four Fields',
      point: 'Stand where the next ridge will rise, and it takes you off this one.',
      tempting: "Put the hill on the goal's own shore first. That is the right last ridge, but nothing leads to it. Then: walk down to the lower rock and find it is the end of the road.",
      solution: [['move', 0, 2, 2, 0], ['walk', 2, 2], ['move', 2, 0, 0, 2], ['walk', 4, 2], ['move', 0, 2, 6, 2], ['walk', 6, 3]],
      ground: ['~~.~~~~', '~~~~~~~', '.~~~~~.', '~~~~~~.', '~~~~~~~'],
      marks:  ['..@....', '.......', 'H...h..', '..h...X', '.......'],
    },
    {
      title: 'Long Water',
      point: 'A spring between two hills switches their ridge off and on, and you can be standing on the spot when it does.',
      tempting: 'Put the spring in the near gap. The ridge falls, and the spring now sits on the only spot from which it could have lifted you.',
      solution: [['move', 5, 3, 5, 2], ['walk', 2, 2], ['move', 5, 2, 5, 3], ['walk', 4, 2], ['move', 5, 3, 5, 2], ['walk', 4, 1]],
      ground: ['~~~~~~~', '~~~~.~~', '~~.~~.~', '~~.~~.~', '~~~~~~~'],
      marks:  ['.......', '....X..', 'h.....h', '..@..S.', '.......'],
    },
    {
      title: 'Lower Lake',
      point: 'There are three places in the world to put anything, and the useless spring is sitting in one of them.',
      tempting: 'Clear the spring out of the way first. The only free place in the world is under your own feet, and that is the one the hill needs.',
      solution: [['move', 2, 5, 1, 0], ['move', 3, 5, 2, 5], ['walk', 2, 0], ['move', 1, 0, 3, 5], ['walk', 3, 4], ['move', 3, 5, 1, 0], ['walk', 4, 4]],
      ground: ['~.~~~~', '~~~~~~', '~~~~~~', '~~~~~~', '~~~~.~', '~~..~~'],
      marks:  ['.@.h..', '......', '......', '......', '....X.', '..HS..'],
    },
    {
      title: 'Far Bank',
      point: 'The river that shuts you out is also the only thing that keeps the grass alive: stop it, stand in its bed, and let it come back.',
      tempting: 'Set the hill in the river from home: the bank withers before you can walk it. Walk out first and then set it: you can cross, but the far bank is dead too.',
      solution: [['walk', 3, 0], ['move', 1, 0, 3, 1], ['walk', 3, 1], ['move', 3, 1, 1, 0], ['walk', 5, 3]],
      ground: ['..:::::', ':::::::', ':::::::', ':::::.:', ':::::::'],
      marks:  ['@H.....', 's.....s', '.......', '.....X.', '.......'],
    },
    {
      title: 'Dry Country',
      point: 'One river cannot be in two places, so use it in turns: here to plant the hill, there to walk on, and here again to arrive.',
      tempting: 'Swing the river to your feet at once. The hill is standing in its bed and nothing runs; and once the hill is out of the way, the only bank it was wanted on has gone.',
      solution: [['move', 1, 5, 1, 3], ['move', 0, 0, 6, 5], ['walk', 4, 4], ['move', 6, 5, 0, 0], ['walk', 2, 1]],
      ground: ['.::::::', '::.::::', ':::::::', ':::::::', ':::::::', '::::::.'],
      marks:  ['S......', '..X....', '.......', '....h..', '.s.....', 'sH....@'],
    },
  ];
  if (typeof module !== 'undefined') module.exports = Puzzles;
  root.Puzzles = Puzzles;
})(typeof globalThis !== 'undefined' ? globalThis : this);
