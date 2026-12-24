/** What scripts hold the running game by. Does nothing on a page that wasn't opened for a test. */
import { forScripts } from '../input/scripted.ts';
import { provide, testing, whenReady } from '../test/api.ts';
import type { Look } from '../test/api.ts';
import { cameraMarks, counters, onScreen } from '../test/three.ts';
import type { QualityName } from '../world/render/quality.ts';
import type { App } from './app.ts';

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
  app.keeps = (one) => {
    draw(true);
    one();
    draw(!app.unseen);
  };
  const picture = () => {
    if (app.picture === null) throw new Error('There is no picture right now');
    return app.picture;
  };
  /** Of the picture there is now: after a lost one there is another. */
  let counted: { stage: unknown; look: () => Look } | null = null;
  const count = (): (() => Look) => {
    const { stage } = picture();
    if (counted?.stage !== stage) counted = { stage, look: counters(stage.renderer, loop) };
    return counted.look;
  };
  provide({
    state: () => {
      const { picture, handle, ui } = app;
      if (picture === null || handle === null) return null;
      const { scene, stage } = picture;
      const { rig } = scene.player;
      return {
        covered: ui.covered, sound: app.sound.state, lock: app.input.lock.state,
        dock: rig.dock?.id ?? null, under: scene.under, nth: scene.nth,
        slips: ui.notices.shown.map(({ text }) => text), at: { ...rig.walker.body }, yaw: rig.look.yaw, pitch: rig.look.pitch,
        programs: stage.renderer.info.programs?.length ?? 0, changing: stage.changing,
        ...handle.state(),
      };
    },
    text: () => (app.picture === null ? 'Nothing to see.' : app.handle!.text()),
    look: () => count()(),
    cam: (where) => {
      const { stage, scene } = picture();
      // From the first picture of a view on, not only after somebody has asked.
      count();
      app.watching = true;
      cameraMarks(stage.camera, app.handle!.views)(where);
      stage.lens.lean = 0;
      scene.view(0, 0);
      stage.blink();
    },
    light: () => {},
    quality: (name) => whenReady(picture().stage.setQuality(name as QualityName), `quality ${name}`),
    hit: (name) => {
      const { stage, scene, canvas } = picture();
      return forScripts(app.input, scene.player.pointer, (wanted) => {
        const point = app.handle!.point(wanted);
        return point === null ? null : onScreen(point, stage.camera, canvas);
      })(name);
    },
    send: (command) => {
      const { free, title } = command as { free?: boolean; title?: boolean };
      if (free === false) app.watching = false;
      // Enter goes to the first line on the shutter if it isn't there already, and Enter chooses it.
      if (title === false && app.ui.covered) {
        for (const type of ['keydown', 'keyup', 'keydown', 'keyup']) window.dispatchEvent(new KeyboardEvent(type, { code: 'Enter', key: 'Enter' }));
      }
      picture();
      app.handle!.send(command as Record<string, unknown>);
      return [];
    },
  });
}
