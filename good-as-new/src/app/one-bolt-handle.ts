/** What scripts hold the first build by. */
import type { OneBolt } from '../world/scenes/onebolt.ts';
import type { Answer } from '../world/scenes/onebolt/sabri.ts';
import type { App } from './app.ts';
import type { Handle } from './scene.ts';
import { told } from './told.ts';
import type { Noise } from './told.ts';

/** The views the budget is measured in, and what one wants to see from outside. */
const views: Handle['views'] = {
  wide: { p: [-0.95, 1.61, -4.35], t: [0.42, 0.98, 0.2], fov: 54 },
  bay: { p: [0, 1.34, -2.08], t: [-0.1, 0.68, -1.6], fov: 46 },
  window: { p: [-1.04, 1.21, 0.13], t: [-0.48, 0.835, -0.34], fov: 40 },
  man: { p: [1.12, 1.42, -0.72], t: [1.93, 1.0, 0.62], fov: 44 },
};

export function handle(app: App): Handle {
  const { loop } = app;
  const scene = (): OneBolt => app.picture!.scene as OneBolt;
  /** How much of what the hands were heard doing somebody has already been told, and until when of what they felt. */
  let asked = 0;
  let felt = 0;
  /** What the front of the engine sounded like when somebody last asked, and the loudest since. */
  const noises: Partial<Record<string, { before: number; most: number }>> = {};
  loop.on('sim', () => {
    for (const { kind, at, loud } of (app.picture?.scene as OneBolt | undefined)?.signals.noises ?? []) {
      if (at !== 'belt') continue;
      const one = noises[kind] ??= { before: 0, most: 0 };
      one.most = Math.max(one.most, loud);
    }
  });
  return {
    views,
    state: () => {
      const one = scene();
      const { hands, machine, signals, ear, sabri, player } = one;
      const { live } = one.game.state.cars['keklik']!;
      return {
        way: player.rig.way,
        bolts: Object.fromEntries(hands.work.bolts.map((bolt) => [bolt.spot.id, { where: bolt.where, turn: bolt.thread.turn, rules: machine.bolt(bolt.spot.id).turn }])),
        give: machine.give(), tension: signals.belt.tension, alternator: machine.part('alternator').adjust,
        rpm: signals.rpm, key: live.controls.key, lights: live.controls.lights, running: live.running,
        noises: signals.noises.filter(({ at }) => at === 'belt').map(({ kind, loud }) => ({ kind, loud })),
        verdict: ear.verdict, mood: sabri.mood, sounds: sabri.sounds, busy: hands.work.busy, task: hands.work.task, notes: hands.work.notes,
        wet: one.game.state.cars['keklik']!.grime['belt']?.wet ?? 0,
        bonnet: one.lid.sheet, shut: one.shut, plate: one.caller.plate, minute: one.hour.minute, parting: one.parting,
        waits: one.waits, radio: one.radio.onAir,
      };
    },
    text: () => {
      const { signals, sabri, machine, radio: { onAir }, hands: { work } } = scene();
      const heard = app.heard.slice(asked).map(({ event }) => event);
      const did = (what: string, on?: string) => work.notes.some((note) => note.t > felt && note.what === what && (on === undefined || note.on === on));
      const [thumb, refused, empty, shied] = [did('touch', 'belt') ? machine.give() : null, did('refused', 'alternator'), did('empty'), did('shied')];
      asked = app.heard.length;
      felt = work.time;
      const said = told(signals, sabri.mood, {
        heard, thumb, refused, empty, shied, noises: noises as Partial<Record<string, Noise>>, radio: onAir === null ? null : onAir.plays ? 'plays' : 'hisses',
      });
      for (const [kind, one] of Object.entries(noises)) {
        one!.before = signals.noises.find((now) => now.kind === kind && now.at === 'belt')?.loud ?? 0;
        one!.most = 0;
      }
      return said;
    },
    send: (command) => {
      const one = scene();
      const { use, tension, car, minute, bonnet, sabri, radio } = command as {
        use?: 'key' | 'lights'; tension?: number;
        /** Another one, by its number, and at which minute of the day it comes in. */
        car?: number;
        minute?: number;
        bonnet?: 'up' | 'down';
        /** What somebody who asks him with a finger gets to see. */
        sabri?: Answer | null;
        /** The number of a station, or anything else for silence. */
        radio?: number | null;
      };
      if (use !== undefined) one.use(use);
      if (car !== undefined) {
        one.begin(car);
        if (minute !== undefined) one.game.dispatch({ type: 'clock.wait', minutes: minute - one.hour.minute });
        one.stand(undefined);
      }
      if (bonnet !== undefined) one.swing(bonnet === 'down');
      if (sabri !== undefined) one.sabri.asked(sabri);
      if (radio !== undefined) one.radio.tune(radio);
      if (tension !== undefined) {
        const { alternator, belt } = one.game.state.cars['keklik']!.parts;
        alternator!.adjust = tension + 1.5 * belt!.wear;
        one.hands.recall();
      }
    },
    point: (name) => scene().point(name),
  };
}
