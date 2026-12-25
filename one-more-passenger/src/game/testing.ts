import { Mesh, type Container } from 'pixi.js';
import { SOUND_IDS } from '../audio/sfx/index.ts';
import { Game, nightSeed, play as playOn, SteadyHand, type Player } from '../core/index.ts';
import type { Dough } from '../core/acts/air.ts';
import { lookAhead, makeReady } from '../core/boarding.ts';
import type { Hook } from '../engine/hook.ts';
import type { OnTheRoad } from './index.ts';
import { Pilot } from './pilot.ts';

/** What tests and tools may see and do. See `src/engine/hook.ts`. */
export function installTests(hook: Hook, play: OnTheRoad): void {
  hook.register('game', () => {
    const { game } = play;
    const { money, best, stats, parts } = game.state;
    // The one under the hand: the same words for the same things on every level. The others are in `below`.
    const { bus } = game;
    const { people, fill, sheet } = game.live();
    return {
      phase: bus.phase, since: bus.since, place: bus.place, people, fill, room: sheet.room, strain: game.strain(), scream: bus.scream, money, best, time: game.state.time, breath: game.breath.phase, period: game.breath.period, act: game.state.act, trips: stats.trips, bursts: stats.bursts,
      perfect: stats.perfect, good: stats.good, dull: stats.dull, streak: bus.trip.streak, shoves: bus.trip.shoves, parts: { ...parts }, next: bus.next, hand: bus.hand ? { held: bus.hand.held, reach: bus.hand.reach, opening: bus.hand.opening } : null, queue: bus.queue.length,
      offers: game.wall.offers.map((o) => ({ id: o.part.id, hook: o.hook, price: o.price, affordable: o.affordable })),
      kinds: [...new Set([...bus.riders, ...bus.queue].map((p) => p.kind))].sort(),
    };
  });
  hook.register('crowd', () => play.crowd.state());
  hook.register('dough', () => play.stage.dough.state());
  hook.register('leap', () => play.leap.state());
  hook.register('crew', () => play.crew.state());
  hook.register('works', () => play.works.state());
  hook.register('knock', () => ({ on: play.finale.knock.on, at: play.finale.knock.at }));
  hook.register('below', () => play.below.state());
  hook.register('dive', () => play.below.dive.state());
  hook.register('plunge', () => play.plunge.state());
  hook.register('city', () => play.city.state());
  hook.register('usher', () => play.usher.state());
  hook.register('air', () => play.air.state());
  hook.register('hand', () => play.hand.state());
  hook.register('sound', () => play.sound.state());
  hook.register('hud', () => play.hud.state());
  hook.register('settings', () => ({ ...play.settings.now, window: play.game.state.options.window }));
  hook.register('cost', () => play.cost.state());
  hook.register('quality', () => play.quality.now);
  hook.register('lessons', () => play.lessons.state());
  hook.register('menu', () => play.pause.state());
  hook.register('album', () => play.stamps.state() && { ...play.stamps.state(), won: { ...play.game.state.album.won } });
  hook.register('night', () => play.night.state());
  hook.register('finale', () => play.finale.state());
  hook.register('gadgets', () => play.gadgets.state());
  hook.register('mood', () => play.moods.state());
  hook.register('ride', () => play.ride.turn);
  hook.register('debut', () => play.debut.state());
  hook.register('scene', () => {
    const { crowd, stage } = play.below.focus ?? play;
    const at = (id: string, out: number): { x: number; y: number } => {
      const o = crowd.opening(id) ?? crowd.opening('door')!;
      const s = stage.seeStreet(o.cx + o.nx * out, o.cy + o.ny * out);
      return { x: Math.round(s.x), y: Math.round(s.y) };
    };
    return {
      door: at('door', 90), openings: Object.fromEntries(play.game.live().openings.map((id) => [id, at(id, 70)])), zoom: stage.zoom, bubbles: play.speech.said, driver: play.speech.words,
      queue: [...crowd.people.values()].filter((p) => p.role === 'queue' && p !== crowd.guest).map((p) => ({ id: p.id, kind: p.kind, x: Math.round(stage.seeStreet(p.bean.x, 0).x), y: Math.round(stage.seeStreet(0, p.bean.y).y) })),
    };
  });
  hook.register('pilot', () => play.pilot && { player: play.pilot.player.name, commands: play.pilot.commands, refused: play.pilot.refused, log: play.pilot.log });

  hook.action('give', (money: number) => play.game.tamper((s) => void (s.money += money)));
  hook.action('part', (id: string, levels = 1) => {
    play.game.tamper((s, w) => {
      s.parts[id] = (s.parts[id] ?? 0) + levels;
      if (!w.book.parts.get(id)!.more) for (let i = 0; i < s.hooks.length; i++) if (s.hooks[i] === id) s.hooks[i] = null;
      w.touch(s.bus);
    });
    play.begin(play.game);
  });
  /** Nobody has ever seen one of this kind: at the next stop they make their entrance. */
  hook.action('forget', (kind: string) => play.game.tamper((s) => {
    s.met = s.met.filter((k) => k !== kind);
    s.news = s.news.filter((n) => !(n.what === 'kind' && n.id === kind));
  }));
  /** Play the rules alone until the most aboard is `best`; then the picture is built from there. */
  hook.action('reach', (best: number, seed = 1) => {
    const game = Game.start(seed);
    const done = playOn(game, new SteadyHand(seed), { until: (g) => g.state.best >= best && g.bus.phase === 'board' && !g.bus.hand, most: 6 * 3600 });
    play.begin(game);
    return done;
  });
  /** The end of the game, from a part of it on. */
  hook.action('ending', (part?: 'empty' | 'walk' | 'queue' | 'over' | 'credits' | 'last', t?: number) => play.city.last.replay(part, t));
  /** This is what goes on at the next stop; or, with `now`, at this one. */
  hook.action('mood', (id: string, now = false) => {
    play.game.tamper((s, w) => {
      s.stats.trips = Math.max(s.stats.trips, 30);
      s.moods.wait = 0;
      s.moods.last = null;
      // The stops inside have a list of their own.
      const deep = s.layers['inside'] as unknown as { turn: { last: string | null; wait: number } } | undefined;
      if (deep) deep.turn = { last: null, wait: 0 };
      for (const m of w.book.moods.keys()) s.moods.seen[m] = 1;
      delete s.moods.seen[id];
      for (const k of w.book.kinds.values()) if (k.weight > 0 && !s.met.includes(k.id) && w.acts.some((a) => a.content.kinds.includes(k))) s.met.push(k.id);
      if (!now) return;
      s.bus.riders = [];
      w.touch();
      lookAhead(w, s.bus, s.bus.place);
      makeReady(w, s.bus, null, s.bus.trip.mood);
      [s.bus.phase, s.bus.since, s.bus.scream] = ['arrive', 0, null];
    });
    if (now) play.begin(play.game);
  });
  /** This one pocket of air is in the belly, and no other: its share of the room, and where. */
  hook.action('pocket', (share: number, x: number, y: number) => play.game.tamper((s, w) => {
    const dough = s.layers['dough'] as unknown as Dough;
    [dough.pockets, dough.leaving, dough.palm] = [[{ id: s.nextId++, x, y, vx: 0, vy: 0, size: share * w.live(s.bus).sheet.room, mine: false, fly: 0 }], [], null];
    w.touch();
  }));
  /** This night, by its name, at once and without the shutter; or the next one, as from the visor. */
  hook.action('night', (name?: string | number) => (name === undefined ? play.night.start() : play.night.now(nightSeed(name))));
  /** So many seconds are left of the night. */
  hook.action('dawn', (left: number) => play.game.tamper((s) => void ((s.layers['city'] as unknown as { night: { left: number } }).night.left = left)));
  /** What is in the drawer, by the names in `KEYS`. */
  hook.action('story', () => play.story.save());
  /** This stamp has just been won. */
  hook.action('stamp', (id: string) => play.game.tamper((s, w) => {
    s.album.won[id] = Math.floor(s.time);
    w.emit({ type: 'stamp', id: id as never });
  }));
  hook.action('save', () => play.game.save());
  hook.action('load', (text: string) => {
    const got = Game.load(text);
    if (got.ok) play.begin(got.game);
    return got.ok ? null : got.why;
  });
  /** A bot plays on, by the handles of the player: the seed of the one from the core, or any other `Player`. No argument: it stops. */
  hook.action('play', (who?: number | Player) => {
    // It may have somebody in the hand as it stops.
    if (who === undefined) play.hand.release();
    play.pilot = who === undefined ? null : new Pilot(play, typeof who === 'number' ? new SteadyHand(who) : who);
  });
  /** Only these are heard from now on: names of sounds, 'music', or 'shots' for all sounds that do not last. */
  hook.action('hear', (keep: string[]) => {
    const { audio, sfx } = play.sound;
    if (!keep.includes('music')) audio.setVolume('music', 0);
    const lasting = ['crowd', 'kettle', 'tremble', 'motor', 'squeeze'];
    for (const name of SOUND_IDS) {
      const heard = keep.includes(name) || (keep.includes('shots') && !lasting.includes(name));
      if (!heard) Object.assign(sfx, { [name]: () => null });
    }
  });
  hook.action('measure', (on: boolean) => play.cost.reset(on));
  /** Everything that could pile up in a long evening. */
  hook.action('census', () => {
    let [things, meshes] = [0, 0];
    const look = (c: Container): void => {
      things++;
      if (c instanceof Mesh) meshes++;
      for (const child of c.children) look(child);
    };
    look(play.stage.app.stage);
    const { texture } = play.stage.app.renderer;
    const { voices, nodes } = play.sound.state();
    return { things, meshes, textures: 'managedTextures' in texture ? texture.managedTextures.length : 0, people: play.crowd.people.size, bodies: play.crowd.world.beans.length, voices, nodes };
  });
}
