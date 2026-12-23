/**
 * A porter who stands in for people whose portrait is not finished yet, so that a day can be played while others draw.
 * Must be gone before the game is: when the last portrait is there, this file is deleted.
 */
import type { Kit } from '../render/kit.ts';
import { Draw, collar, crown, ear, eye, front, half, handPlates, moustache, nose, on, patch, peak, skull, sleeve, socket, type Look, type PersonDef, type PersonPlate, type Place, type Pt } from './kit.ts';

const SKIN = '#d9a77c', CAP = '#39465a', SHIRT = '#e4dbc4';

/** What changes with the mood. The clay may depend on this, and never on `lids` or `say`. */
const FACES: Record<string, { look: [number, number]; turn?: number; nod?: number; brow: number }> = {
  rest: { look: [.2, 0], brow: 0 }, speak: { look: [0, 0], turn: -4, nod: -3, brow: 4 },
};
function head(k: Kit, v: Look) {
  const d = new Draw(k, 640), f = FACES[v.mood ?? 'rest']!, { face, edge } = skull('loaf', 330, 390, 190, 214);
  face[8] = [524, 402]; // pull at the outline until it is somebody: a cheek that sticks out
  d.pose({ x: 330, y: 390, rx: 190, ry: 214, ...f }, () => {
    // 1 the clay: mass, edge towards the ear, brows, sockets, cheeks, nose
    const c = d.clay().mass(face, 100, .46, 12).break(edge, 1, .05, 26);
    c.ridge([[260, 318, 0], [340, 290, 14], [410, 304, 0]], 34, 20).ridge([[430, 300, 0], [466, 286, 12], [496, 300, 0]], 28, 16);
    socket(c, 344, 336, 28); socket(c, 462, 332, 21, 13, 10); c.ball(310, 440, 100, 80, 14);
    const black = nose(d, c, { ridge: [[424, 306, 12], [446, 354, 40], [474, 412, 60]], wing: [412, 436, 22], side: 46, ball: 34, base: [466, 456] });
    // 2 the skin over it, then what lies on the skin
    d.form(face, { ink: SKIN, cut: 'skin', ang: 130, bevel: 24, clay: c }).region('face', face); ear(d, { x: 156, y: 376, w: 32, h: 66, ink: SKIN }); black();
    d.region('nose', [[424, 300], [500, 380], [500, 450], [390, 460], [400, 380]]);
    // 3 eyes, brows, mouth
    const open = v.lids ?? 1; eye(d, { x: 344, y: 336, w: 28, up: 12, dn: 7, look: f.look, open, bag: 2 }); eye(d, { x: 462, y: 332, w: 20, up: 11, dn: 6, look: f.look, open, r: 9 }); d.region('eyes', [[304, 316], [484, 312], [484, 350], [304, 356]]);
    d.line([274, 306 - f.brow, 2], [330, 282 - f.brow, 15], [396, 300 - f.brow, 5]).line([432, 296 - f.brow, 5], [470, 280 - f.brow, 12], [502, 300 - f.brow, 2]).region('brow', [[264, 310 - f.brow], [330, 268 - f.brow], [506, 268 - f.brow], [506, 304 - f.brow]]);
    if (v.say != null) d.black([[380, 520, 1], [430, 512], [480, 518, 1], [464, 520 + 24 * v.say], [400, 522 + 24 * v.say]]); else d.line([372, 524, 1], [420, 530, 6], [486, 520, 2]);
    moustache(d, { x: 434, y: 488, w: 92, h: 40, ink: '#8d8778', brush: true }).region('mouth', [[340, 466], [526, 466], [510, 560], [380, 566]]);
  });
}
function cap(k: Kit) {
  const d = new Draw(k, 640); crown(d, [[128, 190], [106, 84, 1], [230, 44], [410, 42], [534, 92, 1], [508, 194]], { ink: CAP, h: 100, band: [[122, 146], [320, 164], [518, 144], [508, 202], [320, 216], [130, 200]], bandInk: '#23242f' });
  peak(d, [[250, 196], [370, 206], [520, 190], [566, 226], [470, 256], [330, 250]], '#24242c');
}
const body = (COAT: string) => (k: Kit) => {
  const d = new Draw(k, 1120, { move: [42, 20] }), shirt: Pt[] = [[380, 60], [380, 400], [660, 400], [650, 60]]; d.form(shirt, { ink: SHIRT, cut: 'cloth', base: 20, top: 40, bevel: 60, ang: 100 }).region('shirt', shirt);
  collar(d, [[372, 110], [392, 60], [440, 130], [510, 176], [486, 226, 1], [400, 190]], [[530, 176], [620, 120], [650, 62], [664, 118], [640, 190], [556, 226, 1]], SHIRT); // it cuts the region `collar` itself
  for (const s of [-1, 1] as const) { // -1 first: this coat closes left over right
    const m = half(s), o = m([[388, 80], [250, 112], [120, 150], [50, 260], [26, 420], [60, 580], [s > 0 ? 560 : 500, 580], [s > 0 ? 556 : 510, 420], [420, 240]]), c = d.clay().mass(o, 78, .44, 24), side = s > 0 ? -1 : 1;
    c.fold(m([[210, 360, 24], [150, 344, 20], [80, 360, 0]]), 26, side).fold(m([[230, 250, 18], [180, 220, 14], [130, 226, 0]]), 24, side); // folds begin where the cloth is held
    d.form(o, { ink: COAT, cut: 'cloth', bevel: 18, ang: s > 0 ? 128 : 52, clay: c, halo: 3 }).region('coat', o);
    const arm = m([[160, 250, 150], [96, 430, 146], [272, 508, 114]]) as [Pt, Pt, Pt]; sleeve(d, { pts: arm, ink: COAT, h: 74, only: 'fore' }); d.region('coat', d.limb(arm.slice(1)));
  }
};

const HEAD: PersonPlate = { w: 320, h: 320, at: [160, 296], draw: head };
/** `extra`: names of moods and regions that the case asks for; all look like `rest` and like the coat. */
export function standIn(id: string, coat: string, extra: { moods?: string[]; regions?: string[] } = {}): PersonDef {
  const n = (p: string) => `${id}.${p}`, BODY: Place = { plate: n('body'), x: 0, y: 0, v: {} };
  const top = (x: number, y: number, rot: number, mood: string) => on({ plate: n('head'), x, y, rot, v: { mood } }, [n('cap'), 0, -190, 0]);
  const rest = [BODY, ...top(0, -184, 0, 'rest'), front(n('fold'), 0, -20)], speak = [BODY, ...top(4, -186, 3, 'speak'), front(n('flat.r'), -118, -30, -8), front(n('flat.l'), 122, -30, 6)];
  return {
    id, looks: 'R', head: n('head'), moods: ['rest', 'speak', ...(extra.moods ?? [])],
    plates: {
      [n('body')]: { w: 560, h: 300, at: [281, 280], draw: body(coat) }, [n('head')]: HEAD, [n('cap')]: { w: 320, h: 140, at: [160, 96], draw: cap },
      [n('eyes')]: patch(HEAD, [120, 120, 260, 190]), [n('mouth')]: patch(HEAD, [150, 216, 280, 300]),
      ...handPlates(id, { ink: SKIN, nail: '#eccaa4', w: 1.1, cuff: SHIRT, sleeve: coat }, { fold: 'fold', 'flat.r': 'flat', 'flat.l': 'flat' }),
    },
    layout: { rest, speak, ...Object.fromEntries((extra.moods ?? []).map(m => [m, rest])) },
    patches: { blink: { plate: n('eyes'), frames: [{ lids: .5 }, { lids: 0 }] }, speech: { plate: n('mouth'), frames: [{ say: .6 }, { say: 1 }] } },
    regions: ['hat', 'band', 'brow', 'eyes', 'nose', 'moustache', 'mouth', 'ears', 'face', 'collar', 'shirt', 'coat', 'right-hand', 'left-hand', ...(extra.regions ?? [])],
  };
}
