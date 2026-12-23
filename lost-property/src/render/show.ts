/** __huc.catalogue() and __huc.show(): one plate, thing or person alone on a plain ground. For contact sheets and for whoever draws. */
import { clock } from '../core/clock.ts';
import { hooks } from '../core/hooks.ts';
import { listed, personDef, plateDef, sidesOf, thingDef, definePlates } from './registry.ts';
import type { Rect, Stage } from './stage.ts';
import { makeThing } from './things.ts';

export interface ShowOptions { side?: string; lamp?: 'high' | 'low'; mood?: string; flags?: Record<string, boolean | number | string>; /** Movements that are open. */ open?: string[] }
const GROUND = 'show.ground', MIDDLE = [960, 540] as const, SIZE = [1100, 960] as const;

/** Call once, after the content has been registered. */
export function installShow(stage: Stage): void {
  let clear = () => {};
  const catalogue = () => { const l = listed(); return { plates: l.plates.filter(p => p !== GROUND), things: l.things.map(id => ({ id, sides: [...sidesOf(thingDef(id)).map(s => s.id), 'tilt'] })), people: l.people.map(([id, p]) => ({ id, moods: p.moods })) }; };
  const show = async (kind: 'plates' | 'things' | 'people', id: string, o: ShowOptions = {}): Promise<Rect> => {
    clear(); const { layers, lamp, plates } = stage, was = Object.values(layers).map(l => [l, l.root.visible, l.dim] as const), old = { ...lamp }, [cx, cy] = MIDDLE, low = o.lamp === 'low'; for (const [l] of was) l.root.visible = false;
    if (!plateDef(GROUND)) definePlates({ [GROUND]: { w: 8, h: 8, draw: k => { k.form('M0 0H8V8H0Z', { ink: '#3b4144', cut: 'paper', top: 0, bevel: 0 }); } } });
    // The ground lies in the layer of the interface, which has a light of its own, and is drawn first of all.
    const { hall, held } = layers, flat = [hall.lamp, hall.fill, hall.flat, hall.dim]; Object.assign(hall, { lamp: 0, fill: 0, flat: 1.2, dim: 1 }); hall.root.visible = held.root.visible = true; const others = [...hall.items, ...held.items].map(i => [i.node, i.node.visible] as const); for (const [n] of others) n.visible = false;
    const ground = stage.picture('hall', GROUND, { x: cx, y: cy, scale: 400, order: 1e6 }), put = low ? { x: cx - 400, y: cy - 260, z: 140 + 78, reach: 620, power: 1.9 } : { x: cx - 330, y: cy - 300, z: 140 + 640, reach: 1100, power: 2.1 }; Object.assign(lamp, put, { x: put.x + stage.view.x }); let gone = () => {}, box = (): Rect => [0, 0, 0, 0];
    if (kind === 'things') {
      const t = makeThing(stage, id, o.flags), s = t.sides.find(q => q.id === o.side); for (const m of o.open ?? []) await t.work(m, 1, true); const [a, b] = t.extent(), k = Math.min(1.25, SIZE[0] / (b[0] - a[0]), SIZE[1] / (b[1] - a[1]));
      // Tilted, the front turns towards the lamp: top bright, front in the middle, side dark. That shows a form best.
      Object.assign(t.pose, { x: cx, y: cy, z: 140, scale: k, yaw: s?.yaw ?? (o.side === 'left' ? 90 : o.side === 'right' ? -90 : o.side === 'back' ? 180 : o.side === 'tilt' ? -34 : 0), pitch: s?.pitch ?? (o.side === 'tilt' ? 26 : 0), cx: (a[0] + b[0]) / 2, cy: (a[1] + b[1]) / 2, cz: (a[2] + b[2]) / 2 }); t.dress(k, 0); stage.put(t, 'held', 0); gone = () => t.drop(); box = () => t.box();
    } else {
      const p = kind === 'people' ? personDef(id) : null, plate = p?.plate ?? id, d = plateDef(plate); if (!d) throw new Error(`no ${kind} ${id}`); const k = Math.min(1, 1840 / d.w, 1000 / d.h), pic = stage.picture('held', { plate, v: { ...o.flags, ...(o.mood ? { mood: o.mood } : {}) } }, { x: cx, y: cy, z: 100, scale: k, order: 1 }); gone = () => pic.drop(); box = () => [cx - d.w * k / 2, cy - d.h * k / 2, d.w * k, d.h * k];
    }
    clear = () => { gone(); ground.drop(); Object.assign(lamp, old); [hall.lamp, hall.fill, hall.flat, hall.dim] = flat as [number, number, number, number]; for (const [n, v] of others) n.visible = v; for (const [l, v, d] of was) { l.root.visible = v; l.dim = d; } stage.invalidate(); clear = () => {}; };
    await plates.ready(); stage.invalidate(); clock.touch(); return box().map(v => Math.round(v)) as Rect;
  };
  hooks.add({ catalogue, show, unshow: () => clear() });
}
