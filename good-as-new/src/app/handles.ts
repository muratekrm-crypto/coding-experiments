/** What scripts hold the running game by. Does nothing on a page that wasn't opened for a test. */
import { forScripts } from '../input/scripted.ts';
import { provide, testing, whenReady } from '../test/api.ts';
import type { FreeCam, Look } from '../test/api.ts';
import { cameraMarks, counters, onScreen } from '../test/three.ts';
import type { QualityName } from '../world/render/quality.ts';
import type { App } from './app.ts';
import { told } from './told.ts';

/** The views the budget is measured in, and what one wants to see from outside. */
const VIEWS: Readonly<Record<string, FreeCam>> = {
  wide: { p: [-0.95, 1.61, -4.35], t: [0.42, 0.98, 0.2], fov: 54 },
  bay: { p: [0, 1.34, -2.08], t: [-0.1, 0.68, -1.6], fov: 46 },
  window: { p: [-1.04, 1.21, 0.13], t: [-0.48, 0.835, -0.34], fov: 40 },
  man: { p: [1.12, 1.42, -0.72], t: [1.93, 1.0, 0.62], fov: 44 },
};

export function handles(app: App): void {
  if (!testing) return;
  const { loop } = app;
  // Frames nobody looks at don't have to be made ready for drawing either, which is most of their time.
  const api = window.__gan!;
  const { draw } = api;
  api.draw = (on) => {
    app.unseen = !on;
    draw(on);
  };
  const picture = () => {
    if (app.picture === null) throw new Error('There is no picture right now');
    return app.picture;
  };
  /** How much of what the hands were heard doing somebody has already been told, and until when of what they felt. */
  let asked = 0;
  let felt = 0;
  /** Of the picture there is now: after a lost one there is another. */
  let counted: { stage: unknown; look: () => Look } | null = null;
  const count = (): (() => Look) => {
    const { stage } = picture();
    if (counted?.stage !== stage) counted = { stage, look: counters(stage.renderer, loop) };
    return counted.look;
  };
  provide({
    state: () => {
      if (app.picture === null) return null;
      const { scene } = app.picture;
      const { hands, machine, signals, ear, sabri, player } = scene;
      const { live } = scene.game.state.cars['keklik']!;
      return {
        covered: app.ui.covered, sound: app.sound.state, lock: app.input.lock.state,
        dock: player.rig.dock?.id ?? null, way: player.rig.way, under: scene.under, nth: scene.nth,
        bolts: Object.fromEntries(hands.work.bolts.map((bolt) => [bolt.spot.id, { where: bolt.where, turn: bolt.thread.turn, rules: machine.bolt(bolt.spot.id).turn }])),
        give: machine.give(), tension: signals.belt.tension, alternator: machine.part('alternator').adjust,
        rpm: signals.rpm, key: live.controls.key, lights: live.controls.lights, running: live.running,
        noises: signals.noises.filter(({ at }) => at === 'belt').map(({ kind, loud }) => ({ kind, loud })),
        verdict: ear.verdict, mood: sabri.mood, sounds: sabri.sounds, busy: hands.work.busy, task: hands.work.task, notes: hands.work.notes,
        slips: app.ui.notices.shown.map(({ text }) => text), at: { ...player.rig.walker.body }, yaw: player.rig.look.yaw, pitch: player.rig.look.pitch,
        programs: app.picture.stage.renderer.info.programs?.length ?? 0,
        wet: scene.game.state.cars['keklik']!.grime['belt']?.wet ?? 0,
        bonnet: scene.lid.sheet, shut: scene.shut, plate: scene.caller.plate, minute: scene.hour.minute, parting: scene.parting,
      };
    },
    text: () => {
      if (app.picture === null) return 'Nothing to see.';
      const { signals, sabri, machine, hands: { work } } = app.picture.scene;
      const heard = app.heard.slice(asked).map(({ event }) => event);
      const did = (what: string, on?: string) => work.notes.some((note) => note.t > felt && note.what === what && (on === undefined || note.on === on));
      const [thumb, refused, empty] = [did('touch', 'belt') ? machine.give() : null, did('refused', 'alternator'), did('empty')];
      asked = app.heard.length;
      felt = work.time;
      return told(signals, sabri.mood, { heard, thumb, refused, empty });
    },
    look: () => count()(),
    cam: (where) => {
      const { stage, scene } = picture();
      // From the first picture of a view on, not only after somebody has asked.
      count();
      app.watching = true;
      cameraMarks(stage.camera, VIEWS)(where);
      stage.lens.lean = 0;
      scene.view(0);
      stage.blink();
    },
    light: () => {},
    quality: (name) => whenReady(picture().stage.setQuality(name as QualityName), `quality ${name}`),
    hit: (name) => {
      const { stage, scene, canvas } = picture();
      return forScripts(app.input, scene.player.pointer, (wanted) => {
        const point = scene.point(wanted);
        return point === null ? null : onScreen(point, stage.camera, canvas);
      })(name);
    },
    send: (command) => {
      const { free, title, use, tension, car, bonnet, sabri } = command as {
        free?: boolean; title?: boolean; use?: 'key' | 'lights'; tension?: number;
        /** Another one, by its number. */
        car?: number;
        bonnet?: 'up' | 'down';
        /** What somebody who asks him with a finger gets to see. */
        sabri?: 'start' | 'shut' | null;
      };
      if (free === false) app.watching = false;
      // Enter goes to the first line on the shutter if it isn't there already, and Enter chooses it.
      if (title === false && app.ui.covered) {
        for (const type of ['keydown', 'keyup', 'keydown', 'keyup']) window.dispatchEvent(new KeyboardEvent(type, { code: 'Enter', key: 'Enter' }));
      }
      if (use !== undefined) picture().scene.use(use);
      if (car !== undefined) {
        picture().scene.begin(car);
        picture().scene.stand(undefined);
      }
      if (bonnet !== undefined) picture().scene.swing(bonnet === 'down');
      if (sabri !== undefined) picture().scene.sabri.asked(sabri);
      if (tension !== undefined) {
        const { alternator, belt } = picture().scene.game.state.cars['keklik']!.parts;
        alternator!.adjust = tension + 1.5 * belt!.wear;
        picture().scene.hands.recall();
      }
      return [];
    },
  });
}
