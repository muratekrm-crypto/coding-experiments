/**
 * The first person: what the player sees, where they walk, what they point at and what their hands do. It comes first in
 * every picture, so that camera, outline, prompt and sound of a press belong to the same one. The parts are plain files
 * beside this one; here they are only put in their order.
 */
import type { Ctx, Module } from '../app';
import { TICK } from '../app';
import { footfall } from '../audio/map/walking';
import { PUT, STORE } from '../render/goods/pace';
import { fieldIn } from '../shared/field';
import { headingOfTurn, turnBetween } from '../shared/heading';
import { insideOf, placeInRack, type Carton } from '../sim/state/shop';
import { carriedBy, middleOf } from '../sim/systems/cartons';
import type { SimEvent } from '../sim/types';
import type { Prompt } from '../ui/ui';
import { createBody } from './camera/body';
import { lendEyes } from './camera/lend';
import { createCarry, type CarryParts, type Held } from './carry/carry';
import { createGhost, type Ghost } from './carry/ghost';
import { findSpot, neat, weightOf, type Spot } from './carry/spot';
import './cursor.css';
import { devicesOfPage, noDevices, type Devices, type MakeDevices } from './devices';
import { createShopDoor } from './door';
import { pointThrough } from './glasses/aim';
import { fieldThrough } from './glasses/glasses';
import { showHands } from './hud';
import type { ActionId } from './input/actions';
import { createDrag } from './input/drag';
import { createLesson, type Lesson } from './input/lesson';
import type { Change } from './input/input';
import { createLatch } from './input/latch';
import { turnByMouse, type Taste } from './input/look';
import type { PointerMode } from './input/pointer';
import { createActs, type Acts } from './interact/acts';
import { createAim, type Aimed, type Use } from './interact/aim';
import { rayThrough, type Ray } from './interact/ray';
import { outlineOf } from './interact/outline';
import { createThings, isSame, type AimBox, type Target, type TargetKind } from './interact/things';
import { createVerbs, type By } from './interact/verbs';
import { wordsFor } from './interact/words';
import { peopleNear, remember, type Crowd } from './move/crowd';
import { rest, step, createSteps } from './move/steps';
import { createWalker, SPEED, walk, type Someone } from './move/walk';
import { partly, type Player, type Pose } from './player';
import { BUTTONS, promptFor, type Said } from './prompt';
import { addStandard } from './standard';
import { createSign } from './things/sign';

declare module '../test/api' {
  interface PlayerTestApi {
    /** What the player points at and what the prompt says; null for nothing. */
    aim(): { target: Target; far: number; title?: string; offers: { key: string; verb: string; unless?: string | null }[] } | null;
    /** All things of a kind that could be pointed at from here, and their middles. */
    things(kind: TargetKind): { target: Target; x: number; y: number; z: number }[];
    /** Where the player is in this picture, between two ticks, how fast, and how much nearer everything looks. */
    now(): Pose & { eye: { x: number; y: number; z: number }; speed: number; mode: PointerMode; zoom: number; field: number };
  }
}

/** A cursor on a trackpad misses by more than the middle of the picture does. */
const FREE_MARGIN = 1.5;
/** Seconds for which the prompt repeats why a press was refused, for which it does so wherever one looks by then, and between two sounds for the same reason. */
const SAYS = 1.6;
const STAYS = 1;
const AGAIN = 0.45;
/** Seconds after a press for which the hands count as being at work: whoever pours one by one need not read it all after each. */
const AT_WORK = 0.7;
/** Metres before the feet for what is put down without looking anywhere. */
const BEFORE = 0.78;
/** Slower than this one stands. */
const STANDS = 0.05;
/** With something before the eyes one walks as if on tiptoe. */
const TIPTOE = 0.55;
/** Pixels of the mouse that end a turn of the head which began by itself. */
const TWITCH = 30;
const soft = (part: number) => part * part * (3 - 2 * part);

export function createFirstPerson(make: MakeDevices = typeof window === 'undefined' ? noDevices : devicesOfPage): Module {
  const me = createWalker();
  const view = { heading: 0, pitch: 0 };
  const steps = createSteps();
  const body = createBody();
  const crowd: Crowd = new Map();
  const near: Someone[] = [];
  const things = createThings();
  const verbs = createVerbs((target) => things.of(target.kind)?.behind?.(target as never) ?? null);
  const aim = createAim();
  /** What one points at with the glasses at the eyes, where the hands do not reach. */
  let far: Aimed | null = null;
  const drag = createDrag();
  let lesson: Lesson;
  const door = createShopDoor();
  const eye = { x: 0, y: 0, z: 0 };
  /** What the simulation believes. If it says something else, somebody has put the player there: a load, a test, a scene. */
  let told: Pose = { x: 0, z: 0, heading: 0, pitch: 0, crouched: false };
  let isTold = false;
  let speed = 0;
  let glide: { x: number; z: number; left: number } | null = null;
  /** A turn of the head that somebody asked for: how much of it, and how far it is. */
  let turning: { heading: number; pitch: number; seconds: number; passed: number; moved: number } | null = null;
  let stillFor = 0;
  let mouseStillFor = 0;
  /** Where the work lies that one sits at. */
  let workFront: number | null = null;
  const lean = { x: 0, y: 0, z: 0 };
  let devices: Devices = noDevices({} as Ctx, () => undefined, () => undefined);
  let acts: Acts;
  let carry: CarryParts;
  let ghost: Ghost | null = null;
  let ctx: Ctx;
  let marked: Target | null = null;
  let said: (Said & { left: number; at: Target | null; card: Prompt | null }) | null = null;
  let refusals = 0;
  let atWork = 0;
  /** The button whose press is answered at this moment. */
  let answering: By | null = null;
  let hasChanged = false;
  /** The knees give way when it lands. */
  let dip: { weight: number; left: number } | null = null;
  let isEndingLock = false;

  const crouch = createLatch(() => true, () => ctx.settings.get('toggleHolds'));
  const hurry = createLatch(() => false, () => ctx.settings.get('toggleHolds'));

  const pose: Pose = {
    get x() { return me.x; },
    get z() { return me.z; },
    get heading() { return view.heading; },
    get pitch() { return view.pitch; },
    get crouched() { return crouch.isOn; },
  } as Pose;

  /* ---------------------------------------------------------------- with the simulation */

  function tell(): void {
    isTold = true;
    const { x, z, heading, pitch, crouched } = pose;
    if (x === told.x && z === told.z && heading === told.heading && pitch === told.pitch && crouched === told.crouched) return;
    told = { x, z, heading, pitch, crouched };
    ctx.do({ type: 'player.pose', ...told });
  }

  function adopt(): void {
    const { x, z, heading, pitch, crouched } = ctx.sim.state.player;
    if (x === told.x && z === told.z && heading === told.heading && pitch === told.pitch && crouched === told.crouched) return;
    const isElsewhere = Math.hypot(x - me.x, z - me.z) > 1e-6 || crouched !== crouch.isOn;
    told = { x, z, heading, pitch, crouched };
    [view.heading, view.pitch] = [heading, pitch];
    if (!isElsewhere) return;
    Object.assign(me, createWalker(x, z));
    if (crouched !== crouch.isOn) {
      crouch.clear();
      if (crouched) crouch.press();
    }
    glide = null;
    body.jump(me, crouched);
    rest(steps);
  }

  /* ---------------------------------------------------------------- one picture, part by part */

  function takeInput(dt: number): { changes: readonly Change[]; steps: number } {
    const { input, look: free, mouse, pointer, wheel } = devices;
    const { mode } = pointer;
    const isFree = mode === 'free';
    const moved = mouse.take();
    const changes = drag.sift(input.take(), moved, dt, isFree);
    const forHands: Change[] = [];
    /** For those who have no wheel. */
    let notches = 0;
    for (const change of changes) {
      const { action, isDown, isLost } = change;
      if (action === 'crouch' || action === 'hurry') {
        const latch = action === 'crouch' ? crouch : hurry;
        if (isDown) latch.press();
        else latch.release(isLost);
      } else if (action === 'cursor') {
        if (isDown) toggle();
      } else if (action === 'more' || action === 'less') {
        if (isDown) notches += action === 'more' ? 1 : -1;
      } else forHands.push(change);
    }
    crouch.frame(dt);
    hurry.frame(dt);

    const { lens } = player;
    const taste: Taste = { speed: (lens?.isAway ? 0 : ctx.settings.get('mouseSpeed')) / (lens?.zoom ?? 1), isInverted: ctx.settings.get('invertLook') };
    if (mode === 'locked') turnByMouse(view, moved.right, moved.down, taste);
    if (drag.isDragging) {
      free.drag(moved.right, moved.down);
      lesson.drags(Math.hypot(moved.right, moved.down));
    }
    const isLooking = (mode === 'locked' || drag.isDragging) && (moved.right !== 0 || moved.down !== 0);
    if (wheel.isNew) {
      const target = aim.now?.target;
      const turnsThing = !isFree || lens?.isUp || (target !== undefined && verbs.choose(ctx, target, 'wheel')?.why === null);
      wheel.belongsTo = turnsThing ? 'thing' : 'view';
    }
    const rolled = wheel.take();
    free.roll(rolled.right, rolled.down);
    if (isFree) lesson.drags(Math.hypot(rolled.right, rolled.down));
    const keys = (input.isDown('turn_right') ? 1 : 0) - (input.isDown('turn_left') ? 1 : 0);
    stillFor = isLooking || keys !== 0 ? 0 : stillFor + dt;
    mouseStillFor = moved.right !== 0 || moved.down !== 0 ? 0 : mouseStillFor + dt;
    turnHead(dt, isLooking ? Math.abs(moved.right) + Math.abs(moved.down) : keys === 0 ? 0 : Infinity);
    // Nothing slides away from under a hand that is at work near the edge, or about to be.
    const workAt = lens?.isUp ? null : workFront;
    free.frame(view, dt, taste, keys, drag.isDragging || acts.isBusy('take') || acts.isBusy('take_back') || (workAt !== null && waitsForClick()), workAt);
    const flip = ctx.settings.get('invertWheel') ? -1 : 1;
    return { changes: forHands, steps: rolled.steps * flip + notches };
  }

  function waitsForClick(): boolean {
    const target = aim.now?.target;
    return target !== undefined && verbs.chooseFor(ctx, target, 'take')?.why === null;
  }

  function turnHead(dt: number, moved: number): void {
    if (!turning) return;
    turning.moved += moved;
    if (turning.moved > TWITCH) {
      turning = null;
      return;
    }
    const { heading, pitch, seconds, passed } = turning;
    const next = Math.min(seconds, passed + dt);
    const share = soft(next / seconds) - soft(passed / seconds);
    view.heading += heading * share;
    view.pitch += pitch * share;
    turning.passed = next;
    if (next >= seconds) turning = null;
  }

  function toggle(): void {
    const { pointer } = devices;
    if (pointer.mode === 'away') return;
    // Asked before: the browser gives the lock up only a moment later.
    const isFree = pointer.mode !== 'free';
    pointer.toggle();
    ctx.settings.set('freeCursor', isFree);
  }

  function goOn(dt: number, alpha: number, isStopped: boolean): void {
    const { input } = devices;
    const down = (action: ActionId) => (input.isDown(action) ? 1 : 0);
    let ahead = isStopped ? 0 : down('walk_ahead') - down('walk_back');
    let right = isStopped ? 0 : down('walk_right') - down('walk_left');
    const wish = { x: 0, z: 0 };
    if (ahead !== 0 || right !== 0) {
      glide = null;
      const length = Math.hypot(ahead, right);
      const fast = crouch.isOn ? SPEED.crouch : hurry.isOn ? SPEED.hurry : SPEED.walk;
      const pace = (fast / length) * (player.lens?.isUp ? TIPTOE : 1);
      ahead *= pace;
      right *= pace;
      const [sin, cos] = [Math.sin(view.heading), Math.cos(view.heading)];
      // To the right of somebody who looks along +z lies −x.
      wish.x = sin * ahead - cos * right;
      wish.z = cos * ahead + sin * right;
    } else if (glide && dt > 0) {
      const time = Math.max(glide.left, 0.08);
      const [dx, dz] = [glide.x - me.x, glide.z - me.z];
      [wish.x, wish.z] = [(dx / time) * 1.3, (dz / time) * 1.3];
      glide.left -= dt;
      // Whoever comes fast is there only once they stand.
      if (glide.left < -0.4 || (Math.hypot(dx, dz) < 0.02 && Math.hypot(me.vx, me.vz) < 0.2)) glide = null;
    }
    const { state, derived } = ctx.sim;
    const others = [...peopleNear(crowd, state.bodies, me, alpha, near, partly(ctx).view?.people)];
    // Nobody walks through a cat that sits on the pavement.
    const cat = partly(ctx).view?.cat?.now;
    if (cat && cat.y >= 0 && cat.y < 0.3) others.push({ x: cat.x, z: cat.z, radius: 0.13 });
    walk(me, wish, dt, derived.walkFloor, others, carry.load);
    if (dt > 0) speed = me.moved / dt;

    const feet = step(steps, me.moved, speed);
    if (feet > 0 && speed > 0.3) {
      for (const { sound, ...options } of footfall(state, me.x, me.z, steps.count, crouch.isOn)) partly(ctx).audio?.play(sound, options, 'a step of the player');
    }
    if (speed < STANDS && body.isStill) rest(steps);
    if (dip && (dip.left -= dt) <= 0) {
      body.dip(dip.weight);
      dip = null;
    }
    body.frame(dt, me, speed, steps, crouch.isOn, ctx.settings.get('headMovement') && !ctx.settings.get('lessMotion'));

    const { offset, height } = body;
    eye.x = me.x - Math.cos(view.heading) * offset.right + lean.x;
    eye.z = me.z + Math.sin(view.heading) * offset.right + lean.z;
    eye.y = height + offset.up + lean.y;
    door.frame(ctx, dt, alpha, me, { x: me.vx, z: me.vz });
  }

  /** How the window shows the shop: the same for the camera, src/game/camera/lend.ts. */
  const pane = {
    get aspect() { return Math.max(1, devices.mouse.width) / Math.max(1, devices.mouse.height); },
    get field() { return fieldIn(ctx.settings.get('fieldOfView'), pane.aspect); },
  };
  const fieldNow = () => fieldThrough(pane.field, player.lens?.zoom ?? 1);

  function rayNow(): Ray {
    const { mouse, pointer } = devices;
    const [width, height] = [Math.max(1, mouse.width), Math.max(1, mouse.height)];
    const isFree = pointer.mode === 'free';
    const [across, up] = isFree ? [(mouse.x / width) * 2 - 1, 1 - (mouse.y / height) * 2] : [0, 0];
    return rayThrough(eye, view.heading, view.pitch, across, up, fieldNow(), pane.aspect);
  }

  /** While something is held, only what goes on with it counts: from slot to slot, never to the price tags between them. */
  function useOf(target: Target): Use {
    const { chain } = acts;
    if (chain) {
      const next = verbs.chooseFor(ctx, target, chain.by);
      if (next?.verb.chain === chain.name) return next.why === null ? 2 : 1;
      // When there is nothing left to go on with, one still looks at the same kind of thing.
      return target.kind === chain.kind ? 1 : 0;
    }
    // Its verbs ask for the place that is only looked for once the floor is what one points at.
    if (target.kind === 'floor' && carriedBy(ctx.sim.state, 0)) return 2;
    let best: Use = 0;
    for (const by of BUTTONS) {
      const choice = verbs.chooseFor(ctx, target, by);
      if (choice?.why === null) return 2;
      if (choice) best = 1;
    }
    return best;
  }

  /** A press at something one could use if one stood nearer is answered, too. */
  function tellTooFar(by: 'take' | 'use', alpha: number): void {
    if (player.lens?.isUp || devices.pointer.mode === 'waiting') return;
    const target = aim.beyond(ctx, rayNow(), alpha, things, (each) => (verbs.chooseFor(ctx, each, by)?.why === null ? 2 : 0));
    if (target) refuse('out_of_reach');
  }

  function look(dt: number, alpha: number): Aimed | null {
    hasChanged = false;
    const { lens } = player;
    if (lens?.isUp) {
      far = lens.isAway ? null : pointThrough(ctx, rayNow(), alpha, far?.target ?? null);
      return far;
    }
    far = null;
    const now = aim.frame(ctx, rayNow(), dt, alpha, things, useOf, devices.pointer.mode === 'free' ? FREE_MARGIN : 1);
    carry.aimAt(spotFor(now));
    return now;
  }

  let spotKey = '';
  let spot: Spot | string | null = null;
  /** Where the carton in the hands would go now. */
  function spotFor(now: Aimed | null): Spot | ReturnType<typeof findSpot> | null {
    const { state } = ctx.sim;
    const carton = carriedBy(state, 0);
    if (!carton || carry.isBusy) {
      spotKey = '';
      return null;
    }
    if (carry.wound !== null) return carry.tossTo(carry.wound);
    const heading = neat(view.heading + Math.PI);
    let wish = { x: me.x + Math.sin(view.heading) * BEFORE, z: me.z + Math.cos(view.heading) * BEFORE, heading };
    if (now?.target.kind === 'floor') wish = { x: now.at.x, z: now.at.z, heading };
    else if (now?.target.kind === 'carton') {
      const below = state.shop.cartons[now.target.carton];
      const middle = below && middleOf(state.shop, below);
      if (middle && below && 'heading' in below.at) wish = { x: middle.x, z: middle.z, heading: below.at.heading };
    }
    // The search costs something, and the hand is often still.
    const key = `${wish.x.toFixed(3)} ${wish.z.toFixed(3)} ${wish.heading.toFixed(3)} ${state.tick} ${things.version}`;
    if (key !== spotKey) [spotKey, spot] = [key, findSpot(state, carton, wish, eye)];
    return spot as ReturnType<typeof findSpot>;
  }

  /** The preview is shown where one looks at the floor or a stack, and while one winds up for a throw. */
  function showSpot(now: Aimed | null): void {
    const { view: picture } = partly(ctx);
    if (!picture) return;
    ghost ??= createGhost(picture);
    const carton = carriedBy(ctx.sim.state, 0);
    // Not before it has arrived in the hands: until then one is still looking at where it came from.
    const isWanted = carry.wound !== null || (carry.moving <= 0 && (now?.target.kind === 'floor' || now?.target.kind === 'carton'));
    const at = isWanted && typeof carry.spot === 'object' ? carry.spot : null;
    ghost.show(carton ? at : null, carton && insideOf(carton));
  }

  /** Where the carton in the hands would stand. */
  function spotBox(): AimBox | null {
    const carton = carriedBy(ctx.sim.state, 0);
    if (!carton || typeof carry.spot !== 'object' || carry.spot === null) return null;
    const { w, h, d } = insideOf(carton);
    const { x, y, z, heading } = carry.spot;
    return { target: null, x, y: y + h / 2, z, heading, halfW: w / 2, halfH: h / 2, halfD: d / 2 };
  }

  function tellInterface(now: Aimed | null, dt: number): void {
    const { ui, view: picture } = partly(ctx);
    const { mouse, pointer, input } = devices;
    const { mode } = pointer;
    if (said && (said.left -= dt) <= 0) said = null;

    const target = mode === 'locked' || mode === 'free' ? (now?.target ?? null) : null;
    if (said && said.left < SAYS - STAYS && !isSame(said.at, target)) said = null;
    atWork = acts.chain ? AT_WORK : atWork - dt;
    const isUseful = target !== null && useOf(target) > 0;
    if (marked && (!isUseful || marked.kind !== target.kind)) things.of(marked.kind)?.mark?.(ctx, null);
    marked = isUseful ? target : null;
    if (marked) things.of(marked.kind)?.mark?.(ctx, marked as never);

    if (!ui) return;
    const prompt = said?.card && said.left > SAYS - STAYS ? said.card : promptFor(ctx, target, { things, verbs, bindings: input.bindings, mode, said, isAtWork: atWork > 0, isLearning: lesson.isNeeded && workFront === null });
    if (said) said.card ??= prompt;
    if (mode === 'free' && prompt && !target && !said) lesson.shows(dt);
    ui.prompt(prompt, prompt && target && now ? outlineOf(ctx, things, now, target.kind === 'floor' ? spotBox() : null) : null);
    ui.held(acts.share);
    if (mode === 'free') ui.pointer.aim('free', mouse.x, mouse.y);
    else ui.pointer.aim(mode === 'away' ? 'none' : 'locked');
    const { dataset } = ctx.root;
    if (picture && dataset) {
      setFlag(dataset, 'aim', mode);
      setFlag(dataset, 'can', (target || mode === 'waiting') && prompt?.offers.some(({ unless }) => !unless) ? '1' : null);
      setFlag(dataset, 'turning', drag.isDragging ? '1' : null);
    }

    showHands(ui, ctx.sim.state);
  }

  /* ---------------------------------------------------------------- what the others get */

  function refuse(why: string): void {
    const at = player.aim?.target ?? null;
    const words = wordsFor(ctx, why, at);
    if (said && said.words === words && said.left >= SAYS - AGAIN) {
      said.left = SAYS;
      return;
    }
    const { ui, view: picture } = partly(ctx);
    ui?.cue('refuse');
    carry.nod();
    picture?.hands?.nod();
    // Of nothing in particular it is said for a moment only.
    said = { by: answering, words, left: at ? SAYS : STAYS, times: ++refusals, at, card: null };
  }

  let pressed: readonly ActionId[] = [];

  const player: Player = {
    pose, eye, things, verbs, refuse,
    pane,
    lens: null,
    get aim() { return player.lens?.isUp ? far : aim.now; },
    get mode() { return devices.pointer.mode; },
    catchMouse: () => devices.pointer.askAhead(),
    get carry() { return carry; },
    codeOf: (action) => devices.input.bindings.codeOf(action),
    isDown: (action) => (action === 'hurry' ? hurry.isOn : action === 'crouch' ? crouch.isOn : devices.input.isDown(action)),
    isPressed: (action) => pressed.includes(action),
    act(command) {
      tell();
      const result = ctx.do(command);
      if (result.ok) said = null;
      else refuse(result.reason);
      return result;
    },
    dip: (weight) => body.dip(weight),
    glideTo({ x, z }, seconds) {
      glide = { x, z, left: seconds };
    },
    lookTo(heading, pitch, seconds) {
      turning = { heading: turnBetween(view.heading, heading), pitch: pitch - view.pitch, seconds: Math.max(1e-3, seconds), passed: 0, moved: 0 };
    },
    shutDoorFor: (then) => door.shutFor(ctx, then),
    get isAtSign() { return door.isTurning; },
    get stillFor() { return stillFor; },
    get mouseStillFor() { return mouseStillFor; },
    get ray() { return rayNow(); },
    lean: ({ x, y, z }) => void Object.assign(lean, { x, y, z }),
    seat: (front) => void (workFront = front),
  };

  /** Where a carton stands. null: it does not. */
  function standsAt(at: Carton['at']): Held | null {
    const rack = at.where === 'rack' ? ctx.sim.state.shop.furniture[at.piece] : undefined;
    if (rack && at.where === 'rack') {
      const { rot, ...place } = placeInRack(rack, at.level, at.index);
      return { ...place, heading: headingOfTurn(rot), pitch: 0, roll: 0 };
    }
    return 'x' in at ? { x: at.x, y: at.y, z: at.z, heading: at.heading, pitch: 0, roll: 0 } : null;
  }

  /** What was in the hands or came into them, for the movement between there and here. */
  function handle(event: SimEvent): void {
    const { shop } = ctx.sim.state;
    if (event.type === 'carton.taken' && event.by === 0) {
      const from = standsAt(event.from);
      if (from) carry.receive(from, event.carton);
    } else if (event.type === 'slot.swept' && event.isNew && event.by === 0) {
      const front = ctx.sim.derived.slots.get(event.slot)?.front;
      if (front) carry.receive({ x: front.x, y: front.y - 0.1, z: front.z, heading: headingOfTurn(front.rot), pitch: 0, roll: 0 });
    } else if ((event.type === 'carton.put' || event.type === 'carton.stored') && event.by === 0) {
      const carton = shop.cartons[event.carton];
      // The goods show how it gets there, and it is heard when it stands. A throw is there already.
      const left = event.type === 'carton.stored' ? STORE : carry.isLanding ? 0 : PUT;
      const to = carton && standsAt(carton.at);
      if (to && left > 0) carry.leave(carton.id, to, left);
      if (carton) dip = { weight: weightOf(carton), left };
    }
  }

  return {
    id: 'first_person',

    init(given) {
      ctx = given;
      ctx.player = player;
      carry = createCarry(ctx);
      lesson = createLesson(ctx.settings);
      acts = createActs(verbs, (_, why) => refuse(why));
      addStandard(things, verbs, crowd);
      things.add(createSign(() => door.angle));
      devices = make(ctx, (mode) => {
        // From here on the aim is somewhere else, and nothing the hand did before counts for it.
        devices.look.settle();
        devices.mouse.take();
        drag.end();
        if (mode === 'away') acts.drop(ctx);
      }, () => {
        isEndingLock = true;
        devices.input.letGo();
      });
      ctx.settings.watch('keys', (keys) => devices.input.bind(keys));
      ctx.settings.watch('freeCursor', (free) => devices.pointer.prefer(free));
      if (!ctx.test) return;
      ctx.test.player.aim = () => {
        const now = player.aim;
        if (!now) return null;
        const prompt = promptFor(ctx, now.target, { things, verbs, bindings: devices.input.bindings, mode: devices.pointer.mode === 'free' ? 'free' : 'locked', said });
        return { target: now.target, far: now.far, ...(prompt?.title !== undefined && { title: prompt.title }), offers: (prompt?.offers ?? []).map(({ key, verb, unless }) => ({ key, verb, ...(unless ? { unless } : {}) })) };
      };
      ctx.test.player.things = (kind) => [...(things.of(kind)?.boxes(ctx, 1) ?? [])].flatMap(({ target, x, y, z }) => (target ? [{ target, x, y, z }] : []));
      ctx.test.player.now = () => ({ x: me.x, z: me.z, heading: view.heading, pitch: view.pitch, crouched: crouch.isOn, eye: { ...eye }, speed, mode: devices.pointer.mode, zoom: player.lens?.zoom ?? 1, field: fieldNow() });
    },

    reset() {
      acts.drop(ctx);
      things.forget();
      aim.forget();
      carry.reset();
      crowd.clear();
      remember(crowd, ctx.sim.state.bodies);
      door.reset();
      drag.end();
      [said, glide, turning, dip, spotKey, atWork] = [null, null, null, null, '', 0];
      player.lean({ x: 0, y: 0, z: 0 });
      told = { ...told, x: Number.NaN };
      adopt();
      body.jump(me, crouch.isOn);
      Object.assign(eye, { x: me.x, y: body.height, z: me.z });
      lendEyes(ctx, eye, view, devices.mouse);
    },

    event(_, event) {
      things.changed();
      hasChanged = true;
      handle(event);
    },

    tick() {
      if (!isTold) tell();
      isTold = false;
      remember(crowd, ctx.sim.state.bodies);
      things.changed();
      door.tick(ctx);
    },

    frame(_, dt, alpha) {
      const { ui, view: picture } = partly(ctx);
      const isPage = ui?.pointer.taken.peek() ?? false;
      devices.pointer.give(isPage);
      if (isPage) devices.input.letGo();
      if (isEndingLock) {
        isEndingLock = false;
        // Escape has ended the lock before the page could hear it; one press, one menu.
        if (!isPage) ui?.pointer.escape();
      }
      adopt();
      const { changes, steps: turned } = takeInput(dt);
      pressed = isPage || ctx.paused ? [] : changes.flatMap(({ action, isDown }) => (isDown ? [action] : []));
      goOn(dt, alpha, isPage || ctx.paused || (player.lens?.isAway ?? false));
      let now = look(dt, alpha);
      if (!isPage && !ctx.paused) {
        const presses = changes.filter(({ isDown }) => isDown);
        answering = presses.length === 1 ? (presses[0]?.action ?? null) : turned !== 0 ? 'wheel' : (acts.chain?.by ?? null);
        const unused = acts.frame(ctx, now?.target ?? null, changes, turned, dt, tell);
        const isFree = devices.pointer.mode === 'free';
        for (const action of unused) {
          if (isFree && (action === 'take' || action === 'take_back')) drag.begin(action);
          else if (now === null && (action === 'take' || action === 'use')) tellTooFar(action, alpha);
        }
      } else acts.drop(ctx);
      const held = carry.frame(ctx, dt, { eye, heading: view.heading, pitch: view.pitch, bob: body.offset.up, speed });
      answering = null;
      if (hasChanged) now = look(0, alpha);
      picture?.goods?.hold(held, carry.underArm);
      showSpot(now);
      tellInterface(now, dt);
      // Once per tick, as late as possible: what the simulation knows of the player is never older than one picture.
      if (alpha + dt / TICK >= 1 - 1e-6) tell();
    },
  };
}

function setFlag(dataset: DOMStringMap, name: string, value: string | null): void {
  if (value === null) {
    if (name in dataset) delete dataset[name];
  } else if (dataset[name] !== value) dataset[name] = value;
}
