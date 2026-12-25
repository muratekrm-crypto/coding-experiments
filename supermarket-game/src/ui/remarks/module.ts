/**
 * What people say, seen and heard: chooses the words for what the rules tell, gives them to the voice, and holds a slip
 * of paper to the shoulder of the speaker for as long as it takes to read it. docs/architecture.md 7.17.
 */
import type { Ctx, Module } from '../../app';
import type { Spot } from '../../audio/space';
import type { RoomId } from '../../data/types';
import { hashText } from '../../shared/hash';
import { createRng, type Rng } from '../../shared/rng';
import type { SoundName } from '../../audio/voice/wordless';
import { feelings, type Feeling, type TextKey } from '../../data/text/remarks';
import type { OnScreen } from '../world/pins';
import { createGreeting, type Greeting } from './greet';
import { createIdle } from './idle';
import { headAt, layOut, type Placed, type Rect, type Wanted } from './layout';
import { occasionsOf, READABLE, type Utterance } from './occasions';
import './remarks.css';
import { createSlip, LEAVES, type Slip } from './slip';
import { createSight, isCovered, type Sight } from './sight';
import { createWords, type Occasion } from './words';

/** So many slips at once. */
const MOST = 3;
/** Seconds: to find the slip, for each letter, and at least. */
const READING = { find: 1.2, letter: 0.055, least: 2.3 };
/** Of the edges of the interface around which slips make way. */
const PLATES = '.prompt > *, .seen > *, .hud-part, .hud-note > *, .hud-carried > *, .till-strip > *, .caption';
const LOOK = 0.15;
/** What is left of a remark without its words. */
const WORDLESS: Readonly<Record<Feeling, SoundName>> = { says: 'hm', asks: 'hm', murmurs: 'hm', glad: 'ooh', cross: 'tut', tired: 'sigh' };
/** Rem around the aim that stay free. */
const AIM = 2.2;
/** Pixels are scaled so that a slip is a little larger near by, but always large enough to read. */
const SIZES = { near: 1.12, far: 0.94 };
/** Slips further from the picture than this are not worth its edge, unless somebody talks to us. */
const BESIDE = 4;
/** Seconds for which somebody may be hidden and keeps the slip. */
const POST = 0.5;
/** Metres up to which a face is large enough to matter. */
const FACES = 5;

declare module '../../test/api' {
  interface TestApi {
    /** Lets somebody say something, as if the rules had told it. Minus the number of a body is the child in its pram. */
    remark(id: number, key: TextKey, about?: Partial<Occasion> & { use?: number }): void;
    /** What is being said now, as it lies in the picture, and what could not be shown. */
    remarks(): { id: number; text: string; use: number; at: (Rect & { off: string | null; side: string }) | null; mouth: { x: number; y: number } | null }[];
  }
}

interface Said {
  id: number;
  text: string;
  use: number;
  /** Seconds since it was said, and how long it stays. */
  age: number;
  stays: number;
  slip: Slip;
  /** Seconds since something came between us. */
  unseen: number;
  last: Placed | null;
  mouth: { x: number; y: number } | null;
}

export function createRemarks(): Module {
  const words = createWords();
  const idle = createIdle();
  let greeting: Greeting | null = null;
  let layer: HTMLElement | null = null;
  let sight: Sight | null = null;
  let owned = '';
  let rng: Rng = createRng(1, 'remarks');
  let [count, looked, type] = [0, 0, 0];
  let plates: Rect[] = [];
  let waiting: { left: number; utterance: Utterance }[] = [];
  let all: Said[] = [];
  const out: OnScreen = { x: 0, y: 0, depth: 0 };
  const above: OnScreen = { x: 0, y: 0, depth: 0 };
  const cursor = { x: 0, y: 0 };

  const speakerOf = ({ id, isChild }: Pick<Utterance, 'id' | 'isChild'>) => (isChild ? -id : id);

  function hear(ctx: Ctx, utterance: Utterance): void {
    const { id, after = 0, say } = utterance;
    // Whoever says something else now has forgotten what they were about to say.
    if (say) waiting = waiting.filter((each) => each.utterance.id !== id);
    if (after > 0) waiting.push({ left: after, utterance });
    else speak(ctx, utterance);
  }

  function speak(ctx: Ctx, utterance: Utterance): void {
    const { say, sound, use } = utterance;
    const speaker = speakerOf(utterance);
    // Nobody hums into their own words.
    if (sound && ctx.voices.isSpeaking(speaker)) return;
    if (sound) ctx.voices.let(speaker, sound, 'hears');
    if (!say) return;
    const { clock, tick, seed } = ctx.sim.state;
    const said = words.choose(say, clock.day, hashText(`${seed} ${tick} ${speaker} ${say.key} ${count++}`)[0]);
    // Everything has been said today. One still hears what they think.
    if (!said) return void ctx.voices.let(speaker, WORDLESS[feelings[say.key]], say.key);
    const seconds = ctx.voices.say(speaker, said.text, said.feeling, say.key);
    if (!layer || seconds === 0) return;
    for (const each of all) if (each.id === speaker) drop(each);
    const slip = createSlip(layer, said.text, ((hashText(said.text)[0] % 100) / 100 - 0.5) * 2.4);
    slip.place(null);
    all.push({ id: speaker, text: said.text, use, age: 0, stays: Math.max(READING.least, READING.find + READING.letter * said.text.length, seconds + 0.5), slip, unseen: 0, last: null, mouth: null });
  }

  function drop(said: Said): void {
    said.stays = Math.min(said.stays, said.age);
    said.slip.leave();
  }

  /** Nobody reads through a wall, or through somebody else. A door post that passes by takes nothing away. */
  function isHidden(ctx: Ctx, said: Said, mouth: Spot, dt: number): boolean {
    const { bodies, shop, walking } = ctx.sim.state;
    const mine = Object.keys(shop.rooms).join();
    if (!sight || mine !== owned) sight = createSight((room: RoomId) => shop.rooms[room] !== undefined);
    owned = mine;
    const { eye } = ctx.player;
    const sees = sight.sees(eye, mouth, (door) => (walking.doors[door]?.open ?? 0) > 0.3);
    // Who talks to us is read in any case.
    const isLost = !sees || (said.use < 3 && Object.values(bodies).some((body) => body.id !== Math.abs(said.id) && isCovered(eye, mouth, body)));
    said.unseen = isLost ? said.unseen + dt : 0;
    return said.unseen > 0 && (said.last === null || said.unseen > POST);
  }

  /** What this slip wants, or null if it cannot be seen from here. */
  function look(ctx: Ctx, said: Said, width: number, height: number, dt: number): Wanted | null {
    const mouth = ctx.voices.mouthOf(said.id);
    const { project } = ctx.ui.pins;
    // Behind the title and at night the picture is not what the player sees: nothing hangs in it.
    if (!mouth || !project || ctx.view?.camera.scene) return null;
    const { eye, pose } = ctx.player;
    const [dx, dz] = [mouth.x - eye.x, mouth.z - eye.z];
    const far = Math.hypot(dx, dz);
    if (far > READABLE + 0.5 || isHidden(ctx, said, mouth, dt)) return null;
    project(mouth, out);
    project({ ...mouth, y: mouth.y + 0.5 }, above);
    const isIn = out.depth > 0.25 && out.x > 0 && out.x < width && out.y > -height * 0.3 && out.y < height * 1.3;
    const right = dz * Math.sin(pose.heading) - dx * Math.cos(pose.heading);
    if (!isIn && far > BESIDE && said.use < 3) return null;
    const off = isIn ? null : right > 0 ? 'right' : 'left';
    said.mouth = isIn ? { x: out.x, y: out.y } : null;
    const scale = SIZES.near + (SIZES.far - SIZES.near) * Math.max(0, Math.min(1, (far - 1.2) / (READABLE - 1.2)));
    return {
      id: said.id, ...said.slip.size, scale, off, last: said.last,
      x: isIn ? out.x : right > 0 ? width : 0, y: isIn ? out.y : height * 0.42, metre: isIn ? Math.hypot(out.x - above.x, out.y - above.y) * 2 : 0,
    };
  }

  /** What lies in the way. Asking the page for places costs time, so not in every picture. */
  function measure(width: number, height: number, rem: number, aim: { x: number; y: number }): Rect[] {
    const box = layer?.getBoundingClientRect();
    if (looked <= 0 && box) {
      looked = LOOK;
      plates = [...document.querySelectorAll(PLATES)].map((element) => {
        const { x, y, width: w, height: h } = element.getBoundingClientRect();
        return { x: x - box.x, y: y - box.y, w, h };
      }).filter(({ w, h }) => w > 0 && h > 0);
    }
    return [{ x: aim.x - AIM * rem, y: aim.y - AIM * rem, w: 2 * AIM * rem, h: 2 * AIM * rem }, ...plates];
  }

  /** The heads near by, so that nobody has another one's words in their face. */
  function facesIn(ctx: Ctx, width: number, height: number): Rect[] {
    const { project } = ctx.ui.pins;
    const { eye } = ctx.player;
    if (!project) return [];
    return Object.values(ctx.sim.state.bodies).flatMap(({ id, x, z }) => {
      const mouth = Math.hypot(x - eye.x, z - eye.z) < FACES ? ctx.voices.mouthOf(id) : null;
      if (!mouth) return [];
      project(mouth, out);
      project({ ...mouth, y: mouth.y + 0.5 }, above);
      const isIn = out.depth > 0.25 && out.x > 0 && out.x < width && out.y > 0 && out.y < height;
      return isIn ? [headAt(out.x, out.y, Math.hypot(out.x - above.x, out.y - above.y) * 2)] : [];
    });
  }

  function hang(ctx: Ctx, dt: number): void {
    if (!layer || all.length === 0) return;
    looked -= dt;
    const [width, height] = [layer.clientWidth, layer.clientHeight];
    const rem = Number.parseFloat(getComputedStyle(document.documentElement).fontSize);
    if (type !== rem) for (const { slip } of all) if (type !== 0) slip.measure();
    type = rem;
    const now = all.filter((said) => said.age < said.stays).flatMap((said) => {
      const wanted = look(ctx, said, width, height, dt);
      if (!wanted) return [];
      const { x, z } = ctx.voices.mouthOf(said.id) ?? ctx.player.eye;
      const far = Math.hypot(x - ctx.player.eye.x, z - ctx.player.eye.z);
      // What is being read already stays, unless something much more useful comes.
      return [{ said, wanted, rank: said.use * 3 - far * 0.8 + (said.last ? 2.5 : 0) - (wanted.off ? 2 : 0) }];
    });
    now.sort((a, b) => b.rank - a.rank);
    const { mode } = ctx.player;
    const places = layOut(now.slice(0, MOST).map(({ wanted }) => wanted), measure(width, height, rem, mode === 'free' ? cursor : { x: width / 2, y: height / 2 }), { width, height, rem, dt, faces: facesIn(ctx, width, height) });
    for (const said of all) {
      if (said.age >= said.stays) continue;
      said.last = places.find(({ id }) => id === said.id) ?? null;
      said.slip.place(said.last);
    }
  }

  return {
    id: 'remarks',

    init(ctx) {
      greeting = createGreeting(ctx, (id, after) => {
        const body = ctx.sim.state.bodies[id];
        if (!body) return;
        const kind = ctx.sim.state.shoppers[id]?.kind ?? body.look.split('-')[0] ?? null;
        hear(ctx, { id, after, use: 3, say: { key: 'greets', person: body.person, kind, hour: ctx.sim.state.clock.time / 3600 } });
      });
      if (!ctx.test) return;
      ctx.test.remark = (id, key, { use = 2, ...about } = {}) => {
        const body = ctx.sim.state.bodies[Math.abs(id)];
        const kind = body?.look.split('-')[0] ?? null;
        hear(ctx, { id: Math.abs(id), ...(id < 0 && { isChild: true }), use, say: { key, person: body?.person ?? null, kind, hour: ctx.sim.state.clock.time / 3600, at: 'inside', ...about } });
      };
      ctx.test.remarks = () => all.filter(({ age, stays }) => age < stays).map(({ id, text, use, last, mouth }) => ({ id, text, use, mouth, at: last && { x: last.x, y: last.y, w: last.w, h: last.h, off: last.off, side: last.side } }));
    },

    reset(ctx) {
      for (const { slip } of all) slip.remove();
      [all, waiting, count] = [[], [], 0];
      rng = createRng(ctx.sim.state.seed, 'remarks');
      words.clear();
      idle.reset();
      greeting?.reset(ctx);
    },

    event(ctx, event) {
      for (const utterance of occasionsOf(event, ctx.sim.state, rng)) {
        // Small things give way to those who are speaking already.
        if (utterance.use < 1 && ctx.voices.isSpeaking(speakerOf(utterance))) continue;
        hear(ctx, utterance);
      }
    },

    frame(ctx, dt) {
      if (!layer && ctx.ui) {
        layer = document.createElement('div');
        layer.className = 'layer layer-said';
        ctx.root.querySelector('.ui')?.prepend(layer);
        ctx.root.addEventListener('pointermove', ({ clientX, clientY }) => {
          const box = ctx.root.getBoundingClientRect();
          [cursor.x, cursor.y] = [clientX - box.x, clientY - box.y];
        }, { passive: true });
      }
      greeting?.frame(ctx, dt);
      const due = waiting.filter((each) => (each.left -= dt) <= 0);
      waiting = waiting.filter(({ left }) => left > 0);
      for (const { utterance } of due) speak(ctx, utterance);
      if (dt > 0) {
        const hummed = idle.frame(dt, rng, Object.values(ctx.sim.state.bodies), ctx.player.eye, ctx.audio.song.now !== null);
        if (hummed && !ctx.voices.isSpeaking(hummed.id)) ctx.voices.let(hummed.id, hummed.sound, 'now and then');
      }
      for (const said of all) {
        const before = said.age;
        said.age += dt;
        if (before < said.stays && said.age >= said.stays) {
          said.slip.leave();
          ctx.voices.rest(said.id);
        }
        if (said.age > said.stays + LEAVES) said.slip.remove();
      }
      all = all.filter(({ age, stays }) => age <= stays + LEAVES);
      hang(ctx, dt);
    },
  };
}
