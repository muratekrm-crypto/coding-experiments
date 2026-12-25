/**
 * Every carton and tray of the shop: on the pavement, on the floor, in stacks and racks, in hands; closed and open with
 * what is really in it; and the flat ones under an arm and in the cage.
 */
import { Matrix4, Quaternion, Vector3, type PerspectiveCamera } from 'three';
import { packages, products } from '../../data/index';
import type { PackageSpec } from '../../data/types';
import { headingOfTurn } from '../../shared/heading';
import { insideOf, placeInRack, type Carton } from '../../sim/state/shop';
import type { WorldState } from '../../sim/types';
import type { Feet, Foot } from '../feet';
import type { Furniture } from '../furniture';
import { besideOf } from '../solids/copies';
import type { Solid, Solids } from '../solids/solids';
import type { Bunch, Crowd } from './crowd';
import { createCards, FLAPS_IN_HANDS, FLAPS_OPEN, MODEL } from './cards';
import { arrive, glide, held } from './ease';
import type { Labels } from './labels';
import { FLAP, FLAPS, PUT, STORE } from './pace';
import { copyPose, createPose, mixTurn, overEdges, poseOf, standAt, within, type Place, type Pose } from './pose';
import { NO_BOARD } from './sight';
import { TRAY } from './tray';

/** Between others in a rack there is no room for flaps that stand off. */
const SWING_IN_RACK = 4.05;
/** Seconds in which hands bring the flaps there, and in which they spring back. */
const PRESSES = 0.16;
/** Metres the print of the side in front goes into the board. */
const INTO_BOARD = 0.003;
/** A tray without goods is taken away downwards. */
const LEAVE = 0.18;

export interface Waiting {
  place: number;
  until: number;
}

interface View {
  readonly carton: Carton;
  readonly spec: PackageSpec;
  solid: Solid;
  isTray: boolean;
  /** The shadow of the sun is drawn anew when something moves that throws one, so what moves throws none. */
  hasShadow: boolean;
  foot: Foot | null;
  pose: Pose;
  /** On its way from there since `since`, for `time` seconds. */
  from: Pose;
  since: number;
  time: number;
  /** `at` of the carton when it was last seen: where it goes to. */
  at: Carton['at'];
  hasLanded: boolean;
  /** When it was opened; −1 for long ago. */
  opened: number;
  /** 0 to 1: the player has it in both hands. */
  grasp: number;
  wet: number;
  count: number;
  bunch: Bunch | null;
  /** Places whose units are still on their way here. */
  coming: Waiting[];
  /** Places whose units still lie here, although the state has them on a shelf already. */
  going: Waiting[];
  isStale: boolean;
  isMarked: boolean;
  /** The player has it. */
  isMine: boolean;
}

export interface Cartons {
  follow(state: WorldState, now: number): void;
  reset(): void;
  /** It stands where the state says already, so it needs no way there. */
  landed(carton: number): void;
  opened(carton: number, now: number): void;
  flattened(carton: number, by: number, now: number): void;
  /** Flat ones go from an arm into a cage. */
  tossed(by: number, count: number, cage: number, inside: number, now: number): void;
  /** And from there to the ground. */
  left(by: number, count: number, now: number): void;
  /** Units that are swept into it: their places stay empty until then. */
  expect(carton: number, units: readonly Waiting[]): void;
  /** Units that are poured out of it: they lie in it until it is their turn. */
  keep(carton: number, units: readonly Waiting[]): void;
  /** Where the units lay that have just been taken out of it without saying which. */
  lastPlaces(carton: number, count: number): Pose[];
  /** Everything is where it goes to: time has jumped. */
  settle(): void;
  /** Where the unit at this place of a carton or tray is right now, also for a moment after it is gone. */
  placeOf(carton: number, place: number, target: Pose): boolean;
  /** The same for one that comes or goes: with the height it needs to pass over the edge. */
  outOf(carton: number, place: number, target: Pose): ReturnType<Place>;
  /** Said by whoever moves the hands of the player; null: it waits in front of the camera. */
  hold(place: Matrix4 | null, underArm?: Matrix4 | null | false): void;
  mark(carton: number | null): void;
  isCalm: boolean;
  /** Cartons with goods in them, and the units they stand for. */
  readonly count: { cartons: number; units: number; cards: number };
}

export interface CartonOptions {
  /** With prints on them. */
  prints: Solids;
  crowd: Crowd;
  labels: Labels;
  feet: Feet;
  furniture: Furniture;
  eye: PerspectiveCamera;
}

export function createCartons({ prints, crowd, labels, feet, furniture, eye }: CartonOptions): Cartons {
  const views = new Map<number, View>();
  /** Trays that are gone from the state while their goods are still in the air. */
  const leaving = new Map<number, { view: View; since: number }>();
  const early = new Map<number, Waiting[]>();
  const cards = createCards({ prints, labels, furniture, eye });
  const matrix = new Matrix4();
  const [target, unit, spot] = [createPose(), createPose(), createPose()];
  const [at, turn, size] = [new Vector3(), new Quaternion(), new Vector3()];
  let holding: Pose | null = null;
  let cardsAt: Pose | null | false = null;
  let marked: number | null = null;
  let isNew = true;
  let isJump = false;
  let version = -1;
  let last = 0;

  /* ---------------------------------------------------------------- where they are */

  /** In front of the player, low enough to look over it, and turned so that one reads what is on it. */
  function inFront({ d, h }: { d: number; h: number }, pose: Pose): Pose {
    at.setFromMatrixPosition(eye.matrixWorld);
    const m = eye.matrixWorld.elements;
    const [fx, fy, fz] = [-(m[8] as number), -(m[9] as number), -(m[10] as number)];
    const heading = Math.atan2(fx, fz);
    // It follows a glance down only a little, so that one can look into it.
    const reach = 0.3 + d / 2 + 0.06 * Math.min(0, fy);
    const y = at.y - 0.33 - h * 0.72 + 0.16 * Math.max(-0.4, Math.min(0.5, fy));
    return standAt(pose, at.x + Math.sin(heading) * reach, y, at.z + Math.cos(heading) * reach, heading + Math.PI, 0);
  }

  function goalOf({ shop, bodies }: WorldState, carton: Carton, pose: Pose): boolean {
    const { at: where } = carton;
    if (where.where === 'floor' || where.where === 'pavement') {
      standAt(pose, where.x, where.y, where.z, where.heading);
      return true;
    }
    if (where.where === 'rack') {
      const piece = shop.furniture[where.piece];
      if (!piece) return false;
      const { x, y, z, rot } = placeInRack(piece, where.level, where.index);
      const lift = furniture.get(where.piece)?.matrix.elements[13] ?? 0;
      standAt(pose, x, y + lift, z, headingOfTurn(rot));
      return true;
    }
    if (where.where !== 'hands') return false;
    if (where.by === 0) {
      if (holding) copyPose(holding, pose);
      else inFront(insideOf(carton), pose);
      return true;
    }
    const body = bodies[where.by];
    if (!body) return false;
    const reach = 0.2 + insideOf(carton).d / 2;
    standAt(pose, body.x + Math.sin(body.heading) * reach, body.height * 0.52, body.z + Math.cos(body.heading) * reach, body.heading + Math.PI);
    return true;
  }

  const isResting = ({ carton }: View) => carton.at.where === 'floor' || carton.at.where === 'pavement' || carton.at.where === 'rack';

  /* ---------------------------------------------------------------- what they look like */

  function createSolidOf({ kind }: Carton, shadow: boolean): Solid {
    matrix.identity();
    return prints.add(kind === 'tray' ? TRAY : 'carton', matrix, { shadow });
  }

  function add(carton: Carton): View {
    const spec = packages.get(products.get(carton.product).package);
    const view: View = {
      carton, spec, isTray: carton.kind === 'tray', solid: createSolidOf(carton, false), hasShadow: false, foot: null, pose: createPose(), from: createPose(), since: 0, time: 0,
      at: carton.at, hasLanded: false, opened: -1, grasp: carton.at.where === 'hands' && carton.at.by === 0 ? 1 : 0, wet: -1, count: -1, bunch: null, coming: [], going: [], isStale: true, isMarked: false, isMine: false,
    };
    views.set(carton.id, view);
    // Goods for a tray that has come into being with them.
    view.coming.push(...(early.get(carton.id) ?? []));
    early.delete(carton.id);
    return view;
  }

  function swing(view: View, now: number): boolean {
    const { carton, solid, isTray, opened } = view;
    if (isTray) return false;
    const inRack = carton.at.where === 'rack';
    for (const [flap, most, pair] of FLAPS_OPEN) {
      const free = inRack ? SWING_IN_RACK : most;
      const rest = free + ((FLAPS_IN_HANDS[flap] as number) - free) * glide(view.grasp);
      const t = opened < 0 ? 1 : (now - opened - FLAPS[pair]) / FLAP;
      // The upper ones spring up a little as soon as the tape tears. Then they fall open, knock against the side and stay a little off it.
      const way = held(t);
      const torn = pair === 0 && opened >= 0 ? 0.16 * arrive((now - opened) / FLAPS[0]) * (1 - way) : 0;
      const open = rest * (1 - Math.cos(Math.PI * way)) * 0.5 * (1 + 0.05 * Math.sin(Math.PI * way));
      solid.move(flap, carton.open ? torn + open : 0);
    }
    // In the hands the front flap hangs before that side and says it all once more: below it one would read the half of it again.
    solid.move('print_front', carton.open && view.grasp > 0.5 ? INTO_BOARD : 0);
    return carton.open && opened >= 0 && now < opened + FLAPS[1] + FLAP;
  }

  function put(view: View): void {
    const { solid, pose, isTray, carton: { wet } } = view;
    const { w, d, h } = insideOf(view.carton);
    // Soaked card gives way: a little lower, and wider at the foot.
    const soft = 0.05 * wet;
    if (isTray) size.set(1, 1, 1);
    else size.set((w / MODEL.w) * (1 + soft * 0.4), (h / MODEL.h) * (1 - soft), (d / MODEL.d) * (1 + soft * 0.4));
    solid.moveTo(matrix.compose(at.set(pose.x, pose.y, pose.z), turn.set(pose.qx, pose.qy, pose.qz, pose.qw), size));
  }

  /** The units one sees from above, in the light that comes in from there. */
  function fill(view: View, now: number): void {
    const { carton, spec } = view;
    view.coming = view.coming.filter(({ until }) => until > now);
    view.going = view.going.filter(({ until }) => until > now);
    const packing = insideOf(carton);
    const { places, columns, rows, layers } = packing;
    const first = places.length - carton.count;
    const waiting = new Set(view.coming.map((one) => one.place));
    /** A tray counts its places like a shelf, a carton from the upper layer down. */
    const cellOf = (place: number): [column: number, row: number, layer: number] => {
      if (view.isTray) {
        const inRow = place % (columns * layers);
        return [Math.floor(inRow / layers), Math.floor(place / (columns * layers)), layers - 1 - (inRow % layers)];
      }
      const inLayer = place % (columns * rows);
      return [inLayer % columns, Math.floor(inLayer / columns), layers - 1 - Math.floor(place / (columns * rows))];
    };
    const highest = new Int8Array(columns * rows).fill(-1);
    const there: [place: number, column: number, row: number, layer: number][] = [];
    if (carton.open) {
      const lying = new Set(view.going.map((one) => one.place));
      for (let place = 0; place < places.length; place++) {
        if (waiting.has(place) || (place < first && !lying.has(place))) continue;
        const [column, row, layer] = cellOf(place);
        there.push([place, column, row, layer]);
        const i = row * columns + column;
        highest[i] = Math.max(highest[i] as number, layer);
      }
    }
    const heightAt = (column: number, row: number) => (column < 0 || column >= columns || row < 0 || row >= rows ? layers : (highest[row * columns + column] as number));
    const seen = there.filter(([, column, row, layer]) => {
      const beside = Math.min(heightAt(column - 1, row), heightAt(column + 1, row), heightAt(column, row - 1), heightAt(column, row + 1));
      return layer === heightAt(column, row) || layer > beside || view.isTray;
    });
    if (seen.length === 0) {
      if (view.bunch) crowd.remove(view.bunch);
      view.bunch = null;
      return;
    }
    view.bunch ??= crowd.add(carton.product);
    const { bunch } = view;
    bunch.resize(seen.length);
    const rim = view.isTray ? 0.066 : packing.h;
    seen.forEach(([index, column, row, layer], i) => {
      const { x, y, z } = places[index] as { x: number; y: number; z: number };
      standAt(unit, x, y, z, 0, packing.lean);
      within(view.pose, unit, spot);
      bunch.place(i, spot.x, spot.y, spot.z, spot.qx, spot.qy, spot.qz, spot.qw);
      const close = (other: number) => (other >= layer ? 1 : 0);
      // Neighbours on four sides, and card around them: only what is above the rim stands in the light.
      bunch.shelf(i, 0, NO_BOARD, rim - y, besideOf(close(heightAt(column - 1, row)), close(heightAt(column + 1, row))), spec.d);
    });
    if (view.isMine) bunch.hold();
    const { pose } = view;
    bunch.bounds(pose.x, pose.y + packing.h / 2, pose.z, Math.hypot(packing.w, packing.h, packing.d) / 2 + 0.02);
  }

  /** Around the one that somebody points at. In the hands of the player it has none and covers those behind it, as the hands do. */
  function outline({ solid, bunch, isMarked, isMine }: View): void {
    solid.hold(isMine);
    if (isMine) return bunch?.hold();
    solid.highlight(isMarked);
    bunch?.mark(0, 0);
  }

  const hasChanged = ({ coming, going }: View, now: number) => coming.some(({ until }) => until <= now) || going.some(({ until }) => until <= now);

  function stand(view: View, isStill: boolean): void {
    const { carton, pose } = view;
    // Whoever stands still for a while may throw a shadow.
    if (view.hasShadow !== isStill) {
      const before = view.solid;
      view.solid = createSolidOf(carton, isStill);
      before.remove();
      view.hasShadow = isStill;
      view.wet = -1;
      dress(view);
      outline(view);
    }
    put(view);
    swing(view, view.opened < 0 ? 0 : view.opened + 10);
    const lies = isStill && (carton.at.where === 'floor' || carton.at.where === 'pavement');
    if (lies) {
      const { w, d } = insideOf(carton);
      view.foot ??= feet.add();
      view.foot.set(pose.x, pose.z, w, d, 'heading' in carton.at ? carton.at.heading : 0, 0.9, pose.y);
    } else {
      view.foot?.remove();
      view.foot = null;
    }
  }

  function dress(view: View): void {
    const { carton, solid, isTray } = view;
    if (isTray) return;
    solid.label(labels.layerOf('carton', carton.product));
    // The label of what is in it is wanted as soon as somebody cuts the tape: without this the first packages would be bare paper for a moment.
    labels.layerOf('label', carton.product);
    if (view.wet === carton.wet) return;
    view.wet = carton.wet;
    solid.soak(Math.min(1, carton.wet));
  }

  function remove(view: View): void {
    view.solid.remove();
    view.foot?.remove();
    if (view.bunch) crowd.remove(view.bunch);
    view.bunch = null;
  }

  /* ---------------------------------------------------------------- once per picture */

  const isSamePlace = (a: Carton['at'], b: Carton['at']) => a === b || JSON.stringify(a) === JSON.stringify(b);

  function follow(state: WorldState, now: number): void {
    const { shop } = state;
    const isDressed = labels.version === version;
    version = labels.version;
    const press = cartons.isCalm || isJump ? 1 : Math.max(0, now - last) / PRESSES;
    const before = last;
    last = now;
    for (const [id, view] of views) {
      if (shop.cartons[id] === view.carton) continue;
      views.delete(id);
      if (view.isTray && !isNew && !isJump && !cartons.isCalm) leaving.set(id, { view, since: now });
      else remove(view);
    }
    let isCarried = false;
    for (const id in shop.cartons) {
      const carton = shop.cartons[id] as Carton;
      isCarried ||= carton.at.where === 'hands' && carton.at.by === 0;
      let view = views.get(carton.id);
      const isFirst = !view;
      view ??= add(carton);
      if (!goalOf(state, carton, target)) {
        view.solid.show(false);
        if (view.bunch) crowd.remove(view.bunch);
        view.bunch = null;
        view.count = -1;
        continue;
      }
      if (isFirst || !isDressed) dress(view);
      if (carton.at !== view.at && !isSamePlace(carton.at, view.at)) {
        // From where it was seen last to where it is now. Hands that say where they are fetch it themselves.
        copyPose(view.pose, view.from);
        const isFetched = carton.at.where === 'hands' && carton.at.by === 0 && holding !== null;
        view.time = cartons.isCalm || isNew || isJump || isFetched || view.hasLanded ? 0 : carton.at.where === 'rack' ? STORE : PUT;
        // It has set off when the state changed, right after the last picture, as the hands have.
        view.since = before;
        view.isStale = true;
      }
      view.at = carton.at;
      view.hasLanded = false;
      const way = view.time > 0 ? (now - view.since) / view.time : 1;
      const isMoving = way < 1;
      const isHeld = carton.at.where === 'hands';
      if (isMoving) {
        const t = glide(way);
        const { from } = view;
        mixTurn(from, target, t, target);
        target.x = from.x + (target.x - from.x) * t;
        target.y = from.y + (target.y - from.y) * t + 0.05 * Math.sin(Math.PI * t);
        target.z = from.z + (target.z - from.z) * t;
      } else if (view.time > 0) {
        view.time = 0;
        view.isStale = true;
      }
      const lifted = furnitureLift(carton);
      const isAway = view.pose.x !== target.x || view.pose.y !== target.y || view.pose.z !== target.z || view.pose.qw !== target.qw || view.pose.qy !== target.qy;
      copyPose(target, view.pose);
      if (carton.wet !== view.wet) {
        dress(view);
        view.isStale = true;
      }
      if (isAway || view.isStale) {
        view.solid.show(true);
        stand(view, isResting(view) && !isMoving && lifted === 0);
      }
      const grasp = isHeld && holding !== null && view.at.where === 'hands' && view.at.by === 0 ? 1 : 0;
      const isGrasping = view.grasp !== grasp;
      if (isGrasping) view.grasp = grasp > view.grasp ? Math.min(1, view.grasp + press) : Math.max(0, view.grasp - press);
      if ((view.opened >= 0 || isGrasping) && !swing(view, now)) view.opened = -1;
      const isDue = hasChanged(view, now);
      if (carton.count !== view.count || isDue || view.isStale || (isAway && view.bunch) || (isHeld && isAway)) {
        view.count = carton.count;
        fill(view, now);
      }
      view.isStale = false;
      const [isMarked, isMine] = [marked === carton.id, carton.at.where === 'hands' && carton.at.by === 0];
      if (isMarked !== view.isMarked || isMine !== view.isMine) {
        Object.assign(view, { isMarked, isMine });
        outline(view);
      }
    }
    for (const [id, one] of leaving) followLeaving(state, id, one, now);
    cards.follow(state, now, cardsAt ?? (isCarried ? null : holding));
    isNew = false;
    isJump = false;
  }

  /** The last of its goods fly out of it, and then it goes down and out of the picture. */
  function followLeaving(state: WorldState, id: number, one: { view: View; since: number }, now: number): void {
    const { view } = one;
    if (view.going.length > 0) one.since = now;
    const t = (now - one.since) / LEAVE;
    if (t > 1) {
      view.solid.show(false);
      // Its goods may still be asking where they come from.
      if (now - one.since < 1) return;
      remove(view);
      leaving.delete(id);
      return;
    }
    goalOf(state, { ...view.carton, at: { where: 'hands', by: 'by' in view.at ? view.at.by : 0 } }, view.pose);
    fill(view, now);
    copyPose(view.pose, spot);
    view.pose.y -= 0.5 * held(t) * held(t);
    put(view);
    copyPose(spot, view.pose);
  }

  const furnitureLift = ({ at: where }: Carton) => (where.where === 'rack' ? (furniture.get(where.piece)?.matrix.elements[13] ?? 0) : 0);

  /** What is only there as long as it moves. */
  function clearRest(): void {
    for (const { view } of leaving.values()) remove(view);
    leaving.clear();
  }

  const cartons: Cartons = {
    follow,
    isCalm: false,
    settle() {
      isJump = true;
      early.clear();
      for (const view of views.values()) {
        if (view.time === 0 && view.opened < 0 && view.coming.length + view.going.length === 0) continue;
        Object.assign(view, { time: 0, opened: -1, coming: [], going: [], isStale: true });
      }
      clearRest();
      cards.settle();
    },
    reset() {
      for (const view of views.values()) remove(view);
      clearRest();
      cards.reset();
      views.clear();
      early.clear();
      isNew = true;
    },
    landed(id) {
      const view = views.get(id);
      if (view) view.hasLanded = true;
    },
    opened(id, now) {
      const view = views.get(id);
      if (!view || cartons.isCalm) return;
      view.opened = now;
      view.count = -1;
    },
    flattened(id, by, now) {
      const view = views.get(id);
      if (!view || cartons.isCalm) return;
      views.delete(id);
      const { solid, pose, carton } = view;
      const { w, h, d } = insideOf(carton);
      view.foot?.remove();
      if (view.bunch) crowd.remove(view.bunch);
      cards.fold(solid, pose, { w, h, d }, carton.product, by, now);
    },
    tossed(...toss) {
      if (!cartons.isCalm) cards.toss(...toss);
    },
    left(...those) {
      if (!cartons.isCalm) cards.leave(...those);
    },
    expect(id, units) {
      if (cartons.isCalm) return;
      const view = views.get(id);
      if (view) view.coming.push(...units);
      else early.set(id, [...units]);
    },
    keep(id, units) {
      const view = views.get(id);
      if (view && !cartons.isCalm) view.going.push(...units);
    },
    lastPlaces(id, count) {
      const view = views.get(id);
      if (!view) return [];
      const { places } = insideOf(view.carton);
      const first = places.length - view.carton.count - count;
      return Array.from({ length: count }, (_, i) => {
        const pose = createPose();
        cartons.placeOf(id, first + i, pose);
        return pose;
      });
    },
    placeOf(id, index, pose) {
      const view = views.get(id) ?? leaving.get(id)?.view;
      const inside = view && insideOf(view.carton).places[index];
      if (!view || !inside) return false;
      standAt(unit, inside.x, inside.y, inside.z, 0, insideOf(view.carton).lean);
      within(view.pose, unit, pose);
      return true;
    },
    outOf(id, index, pose) {
      const view = views.get(id) ?? leaving.get(id)?.view;
      return cartons.placeOf(id, index, pose) && view ? overEdges(view.pose, insideOf(view.carton)) : undefined;
    },
    hold(matrixOfHands, underArm = null) {
      holding = matrixOfHands ? poseOf(matrixOfHands.elements, holding ?? createPose()) : null;
      cardsAt = underArm && poseOf(underArm.elements, cardsAt || createPose());
    },
    mark(id) {
      marked = id;
    },
    get count() {
      let units = 0;
      for (const { count } of views.values()) units += Math.max(0, count);
      return { cartons: views.size, units, cards: cards.count };
    },
  };
  return cartons;
}
