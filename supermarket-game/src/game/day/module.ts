/**
 * The frame around a day: the title at dusk, waking up, the evening with its sheet of paper, and the night. It gives the
 * simulation only the commands a player could give, and shows what lies between them.
 */
import { signal } from '@preact/signals';
import { Matrix4, Vector3 } from 'three';
import type { Ctx, Module } from '../../app';
import { furniture as specs } from '../../data/index';
import { startWords } from '../../data/text/start';
import { DEFAULT_SETTINGS } from '../../settings';
import type { LineId } from '../../data/types';
import { HOUR } from '../../shared/calendar';
import { toWorld } from '../../shared/grid';
import type { GoodsTarget } from '../../render/goods/types';
import { secondsTo } from '../../render/hands/timing';
import type { Solid } from '../../render/solids/solids';
import { slotId } from '../../sim/state/shop';
import { operatedBy } from '../../sim/state/tills';
import { areHandsFree, carriedBy } from '../../sim/systems/cartons';
import type { Piece } from '../../sim/state/shop';
import { Lids } from '../../ui/screens/bed';
import { DaySheet } from '../../ui/screens/daysheet';
import { sheetOf } from '../../ui/screens/daysheet.lines';
import { OrderClipboard } from '../../ui/screens/order';
import { Menu, Start } from '../../ui/screens/start';
import type { settingsScreen } from '../../ui/screens/settings';
import type { Part } from '../../ui/screens/settings.parts';
import type { Screen } from '../../ui/screens/stack';
import { KNOWN } from '../glasses/glasses';
import type { Verb } from '../interact/verbs';
import { partly } from '../player';
import type { Target } from '../interact/things';
import { STAIRS } from '../things/house';
import { isGlowing, whatIsNext, wordsOf, type Next, type Seen } from './guide';
import { duskAt, lateAt, morningAt, nightAt, NIGHT, QUIET } from './hours';
import { createLids } from './lids';
import { FIRST_MORNING, MORNING, nightView, titleView } from './places';
import { goRound, prepareTitle, TITLE, titleGame } from './title';
import { mail, pickUp } from '../verbs/post';
import { createPost, type Post } from './post';
import { createRibbon, type Ribbon } from './ribbon';

export interface Day {
  /** Puts the title over the picture. From there the player opens a shop. */
  title(): Promise<void>;
  /** Where the evening is: nothing yet, the last quiet, the sheet hangs in the till, it was torn off. */
  readonly sheet: Seen['sheet'];
  /** What the first days show the way to. */
  readonly next: Next;
  /** The hour one sees, if it is not that of the clock. */
  readonly hour: number | null;
}

declare module '../../app' {
  interface Ctx {
    day: Day;
  }
}

declare module '../../test/api' {
  interface TestApi {
    /** The same as `ctx.day`. */
    day: Day;
  }
}

/** Metres from the till at which the sheet comes into the hand by itself. */
const AT_THE_TILL = 3.2;
/** Seconds from line to line while nobody stands there, and how many there are. */
const PRINTS = 0.16;
const LINES = 26;
/** A press during the night. */
const HURRY = 6;

/** Seconds from one lamp to the next on the way to bed, for all of them together at most, and for the key before them. */
const LAMP = { each: 0.34, all: 1.7, key: 0.6 };

/**
 * The door to the stairs: where the hand finds its latch, in metres of the door itself; how far it gives way then, and how far
 * it is open when the eyes close, in radians; and how soon it is there, per second.
 */
const LATCH = { x: -0.38, y: 1.16, z: -0.045 };
const LEAF = { ajar: 0.1, open: 0.7, rate: 9 };

/** Per second: how fast the picture of the title follows the field of view. */
const WIDENS = 14;

/** Seconds for which Dot says what one has just seen through her glasses. */
const TELLS = 9;

/** Under this name the settings know that somebody has opened the clipboard with its key. */
const CLIPBOARD = 'clipboard';
/** Seconds after which one has read of it, and hears of something else for the rest of the day. */
const TOLD = 20;

type Scene = 'none' | 'title' | 'night';

export function createDay(): Module {
  let ctx: Ctx;
  const lids = createLids();
  const shut = signal(0);
  /** Which shops there are to go on with. */
  const isKnown = signal(false);
  let scene: Scene = 'none';
  /** Of the title: as much wider or narrower as the player has it, while they choose that. */
  let wide = 1;
  /** Seconds in this scene, and how fast they go. */
  let time = 0;
  let speed = 1;
  /** Seconds since the last customer left, since one woke up, and since the sign was turned; null: that is not now. */
  /** Radians the door to the stairs stands open, and will. */
  const leaf = { at: 0, goal: 0, after: 0 };
  let dusk: { closed: number; seconds: number } | null = null;
  let dawn: { seconds: number; opened: number | null } | null = null;
  let isLate = false;
  let seen: Seen = { hasEmptied: false, hasServed: false, sheet: 'none', till: null, knowsGlasses: false, hasJustLooked: false, knowsClipboard: false, hasPost: false };
  /** Lines that were printed while nobody stood there. */
  let printed = 0;
  let glow: { next: Next; seconds: number; key: string } = { next: { thing: null, note: null }, seconds: 0, key: '' };
  let glowing: Solid | 'goods' | null = null;
  let ribbon: Ribbon | null = null;
  let post: Post;
  /** On the way to bed: lamps that still burn, the farthest first. */
  let round: { lamps: Piece[]; each: number; since: number } | null = null;
  let noted: string | null = null;
  /** Seconds for which what one has just seen for the first time is still told; null: one has not looked yet. */
  let tells: number | null = null;
  const mouth = new Matrix4();

  const isCalm = () => ctx.settings.get('lessMotion');
  /** Shops of tests and pictures are nobody's first, and belong to nobody. */
  const isSaved = () => typeof ctx.save?.current.peek() === 'string';
  const isLit = () => partly(ctx).view?.isLit ?? true;

  /* ---------------------------------------------------------------- scenes */

  /** Takes mouse and keyboard away until the eyes are open again. */
  function showLids(): void {
    ctx.ui.show({ id: 'lids', title: 'Night', kind: 'hand', walks: false, pauses: false, isQuiet: true, onEscape: () => true, view: () => Lids({ shut, onPress: () => void (speed = HURRY) }) });
  }

  function enter(next: Scene): void {
    scene = next;
    time = 0;
    speed = 1;
    const { view, ui } = partly(ctx);
    if (ui) ui.hud.shown.value = next === 'none';
    if (!view) return;
    view.camera.scene = next === 'title' ? (eye) => titleView(eye, time, isCalm(), wide) : next === 'night' ? (eye) => nightView(eye, time, isCalm()) : null;
    view.moment.lamps = 1;
  }

  /** What one sees when nothing special is going on. */
  function forget(): void {
    [dusk, dawn, isLate, printed, noted, tells] = [null, null, false, 0, null, null];
    seen = { hasEmptied: false, hasServed: false, sheet: 'none', till: tillOf(), knowsGlasses: knowsGlasses(), hasJustLooked: false, knowsClipboard: isKnownKey(), hasPost: false };
    unglow();
    shutStairs();
    ribbon?.show(null, 0);
    const { view, ui } = partly(ctx);
    if (ui?.hud.note) ui.hud.note.value = null;
    round = null;
    if (ui?.hud.counted) ui.hud.counted.value = null;
    if (view) [view.moment.hour, view.moment.out] = [null, new Set()];
  }

  /** A new build has replaced the page: then one is back where one stood, without a title. */
  async function title(): Promise<void> {
    if (await ctx.save.comeBack()) return;
    goOutside();
    showStart();
  }

  /** On the other side of the street, in the evening. */
  function goOutside(): void {
    enter('title');
    ctx.music?.page('title');
  }

  function showStart(): void {
    void ctx.save.ready.then(() => (isKnown.value = true));
    ctx.ui.show({
      id: 'start', title: startWords.title, kind: 'hand', walks: false, pauses: false, isQuiet: true, onEscape: () => true,
      view: () => Start({ shops: ctx.save.shops, isKnown, onNew: () => void begin(), onGoOn: (shop) => leaveTitle(() => ctx.save.load(shop)), onSettings: () => void showSettings() }),
    });
  }

  function leaveTitle(open: () => Promise<{ ok: boolean }>): void {
    if (lids.isMoving) return;
    ctx.player.catchMouse();
    ctx.ui.close('start');
    showLids();
    lids.blink(async () => {
      const { ok } = await open();
      if (!ok) await ctx.save.goOn();
      enter('none');
      ctx.music?.page(null);
      if (ctx.sim.state.clock.phase === 'morning') dawn = { seconds: 0, opened: null };
    });
  }

  /**
   * Out of the shop and back to the title, on the same page: one that loads itself again stays dark in the frame of some
   * apps, and takes its time everywhere. A shop that could not be written down stays open, or the day would be lost.
   */
  function backToTitle(): void {
    if (scene !== 'none' || lids.isClosing || round) return;
    ctx.ui.closeAll();
    showLids();
    lids.blink(async () => {
      // Nothing more happens in the shop while it is written down.
      ctx.pause('leaving');
      const isOpen = ctx.save.current.peek() !== null;
      const [isSafe] = await Promise.all([ctx.save.now(), ctx.settings.kept()]);
      ctx.resume('leaving');
      if (isOpen && !isSafe) return ctx.ui.slip({ text: startWords.notKept, seconds: 9 });
      ctx.newGame(titleGame, prepareTitle);
      // Another world closes every page. The mouse has nothing to do in the street, though.
      showLids();
      goOutside();
      // It took longer than anybody keeps their eyes shut.
      if (!lids.isMoving) seeAgain();
    });
  }

  /** The eyes are open. First the street, then the words. */
  function seeAgain(): void {
    partly(ctx).ui?.close?.('lids');
    if (scene === 'title') showStart();
  }

  async function begin(): Promise<void> {
    const kept = ctx.save.shops.peek();
    if (kept.length >= 5) {
      const oldest = kept.toSorted((a, b) => a.newest.at - b.newest.at)[0];
      const { full } = startWords;
      if (!oldest || !(await ctx.ui.ask({ title: full.title, text: full.text(oldest.newest.day), yes: full.yes, no: full.no }))) return;
      await ctx.save.remove(oldest.id);
    }
    const seed = ctx.test ? Number(new URLSearchParams(location.search).get('seed') ?? 1) : Math.floor(Math.random() * 1e9);
    leaveTitle(() => ctx.save.begin({ game: { seed }, prepare: (sim) => void sim.do({ type: 'player.pose', ...FIRST_MORNING }) }));
  }

  /** Fetched when the first picture is there, so that it is at hand when somebody wants it. */
  let settingsPage: Promise<(...how: Parameters<typeof settingsScreen>) => Screen> | null = null;
  const fetchSettings = () => (settingsPage ??= import('../../ui/screens/settings').then((page) => page.settingsScreen));

  async function showSettings(part?: Part): Promise<void> {
    const screen = await fetchSettings();
    ctx.ui.show(screen(ctx, { part, goesOn: scene === 'title' }));
  }

  /** Why the opera glasses stay down, in words. */
  function glassesWait(): string | null {
    const { state } = ctx.sim;
    if (!areHandsFree(state.player.hands)) return startWords.busy.hands;
    return operatedBy(state, 0)?.visits.length ? startWords.busy.till : null;
  }

  function showMenu(): void {
    ctx.ui.show({
      id: 'menu', title: startWords.menu, kind: 'slip',
      view: ({ close }) => Menu({
        close, codeOf: ctx.player.codeOf, busy: glassesWait(),
        onSettings: () => void showSettings(),
        onKeys: () => void showSettings('keys'),
        onLeave: backToTitle,
        onGlasses: () => (close(), partly(ctx).glasses?.raise()),
      }),
    });
  }

  function goToBed(): void {
    if (scene !== 'none' || lids.isMoving || round) return;
    ctx.ui.closeAll();
    showLids();
    speed = 1;
    const { x, z } = ctx.player.pose;
    const far = (piece: Piece) => Math.hypot(piece.x - x, piece.z - z);
    const lamps = Object.values(ctx.sim.state.shop.furniture).filter(({ kind, on }) => on && specs.get(kind).lamp).toSorted((a, b) => far(b) - far(a));
    openStairs();
    // Once round the shop, as every evening: the door first.
    partly(ctx).audio?.play('key_turn', { at: { x: 6.5, y: 1.4, z: 0 }, caption: 'The key, twice round' }, 'the round before bed');
    round = { lamps, each: Math.min(LAMP.each, LAMP.all / Math.max(1, lamps.length)), since: -LAMP.key };
  }

  /** The hand is at the latch, and the door gives way: so much is seen of a press that begins the night. */
  function openStairs(): void {
    const { view, audio } = partly(ctx);
    const { matrix } = view?.doors.get(STAIRS) ?? {};
    const [x, y, z] = matrix ? new Vector3(LATCH.x, LATCH.y, LATCH.z).applyMatrix4(matrix).toArray() : [0, LATCH.y, -8];
    view?.hands?.play('tap', { target: { x, y, z } });
    audio?.play('door_open', { at: { x, y, z }, db: -9, delay: secondsTo('tap', 'hits') }, 'the door to the stairs');
    Object.assign(leaf, { goal: LEAF.ajar, after: secondsTo('tap', 'hits') });
  }

  function moveLeaf(dt: number): void {
    leaf.after -= dt;
    if (leaf.at === leaf.goal || leaf.after > 0) return;
    leaf.at = Math.abs(leaf.goal - leaf.at) < 0.001 ? leaf.goal : leaf.at + (leaf.goal - leaf.at) * (1 - Math.exp(-LEAF.rate * dt));
    partly(ctx).view?.doors.get(STAIRS)?.move('door', leaf.at);
  }

  function shutStairs(): void {
    Object.assign(leaf, { at: 0, goal: 0, after: 0 });
    partly(ctx).view?.doors.get(STAIRS)?.move('door', 0);
  }

  /** One lamp after the other. They only look dark: nobody's switches are touched, and in the morning they burn as before. */
  function putOut(dt: number): void {
    if (!round) return;
    round.since += dt * speed;
    while (round.since >= round.each) {
      round.since -= round.each;
      const lamp = round.lamps.shift();
      if (!lamp) return goUp();
      const { view, audio } = partly(ctx);
      if (view) view.moment.out = new Set([...view.moment.out, lamp.id]);
      audio?.play('switch_off', { at: { x: lamp.x, y: 1.2, z: lamp.z } }, 'the lamps before bed');
    }
  }

  function goUp(): void {
    round = null;
    leaf.goal = LEAF.open;
    partly(ctx).audio?.play('upstairs', { delay: 0.1 }, 'the player goes up');
    lids.blink(() => {
      shutStairs();
      enter('night');
      ctx.music?.page('night');
    });
  }

  function wake(): void {
    lids.blink(async () => {
      ctx.do({ type: 'day.end' });
      ctx.do({ type: 'player.pose', ...MORNING });
      dawn = { seconds: 0, opened: null };
      enter('none');
      ctx.music?.page(null);
      post.arrive();
      await ctx.save?.now();
    });
  }

  /* ---------------------------------------------------------------- the sheet */

  function tillOf(): number | null {
    return Object.values(ctx.sim.state.shop.furniture).find(({ kind }) => specs.get(kind).till)?.id ?? null;
  }

  function spotOfTill(): { x: number; y: number; z: number } | null {
    const piece = seen.till === null ? undefined : ctx.sim.state.shop.furniture[seen.till];
    return piece ? { ...toWorld({ x: 0.96, z: 0.18 }, piece), y: 1.3 } : null;
  }

  const isReading = () => partly(ctx).ui?.screens?.peek().some(({ id }) => id === 'day_sheet') ?? false;

  /** Where the paper comes out. */
  function mouthOfTill(): Matrix4 | null {
    const solid = seen.till === null ? null : partly(ctx).view?.furniture.get(seen.till);
    return solid?.socket('receipt', mouth) ? mouth : null;
  }

  function readSheet(): void {
    const { state } = ctx.sim;
    const sheet = sheetOf(ctx.sim, state.clock.day);
    if (!sheet || !partly(ctx).ui?.show) return;
    const isTorn = seen.sheet === 'torn';
    ctx.ui.show({
      id: 'day_sheet', title: 'Day sheet', kind: 'hand', section: 'money', walks: false, pauses: false, isQuiet: !isTorn,
      // Put away without tearing it off is as good.
      onClose: () => void (seen.sheet = 'torn'),
      view: ({ close }) => DaySheet({
        sheet, isTorn, close,
        onTear: () => void (seen.sheet = 'torn'),
        onCount: (cents) => void (ctx.ui.hud.counted.value = cents),
        onOrder: state.orders.underway.length === 0 ? () => (close(), showOrder()) : undefined,
      }),
    });
  }

  /** `first`: the coupon one has in the hand lies in front. */
  function showOrder(first?: LineId): void {
    if (!partly(ctx).ui?.show) return;
    ctx.ui.hud.wake();
    ctx.ui.show({ id: 'order', title: 'Order', kind: 'hand', section: 'orders', walks: false, pauses: true, view: ({ close }) => OrderClipboard({ ctx, close, first }) });
  }

  function printAlone(dt: number): void {
    const spot = spotOfTill();
    if (!spot || !dusk || dusk.seconds < QUIET) return;
    if (seen.sheet === 'none') {
      const { x, z } = ctx.player.pose;
      seen.sheet = 'ready';
      if (Math.hypot(x - spot.x, z - spot.z) < AT_THE_TILL && !carriedBy(ctx.sim.state, 0) && ctx.ui.screens?.peek().length === 0) return readSheet();
    }
    if (seen.sheet !== 'ready' || printed >= LINES || isReading()) return;
    const before = Math.floor(printed);
    printed = Math.min(LINES, printed + dt / PRINTS);
    if (Math.floor(printed) > before) partly(ctx).audio?.play('ui_print', { at: spot, caption: 'The till is printing' }, 'the day sheet');
  }

  /* ---------------------------------------------------------------- what is next */

  const knowsGlasses = () => (ctx.settings.get('known')[KNOWN] ?? 0) > 0;

  const isKnownKey = () => (ctx.settings.get('known')[CLIPBOARD] ?? 0) > 0;

  function openClipboard(): void {
    if (!isKnownKey()) ctx.settings.set('known', { ...ctx.settings.get('known'), [CLIPBOARD]: 1 });
    seen.knowsClipboard = true;
    showOrder();
  }

  /** The first look through the glasses, and what may be said about it when they are down again. */
  function followGlasses(dt: number): void {
    const { glasses } = partly(ctx);
    const knows = knowsGlasses();
    if (knows && !seen.knowsGlasses) tells = TELLS;
    seen.knowsGlasses = knows;
    if (tells !== null && glasses?.raised === 0) tells -= dt;
    if (tells !== null && tells <= 0) tells = null;
    seen.hasJustLooked = tells !== null && glasses?.raised === 0;
  }

  function solidOf({ thing }: Next): Solid | 'goods' | null {
    const { view } = partly(ctx);
    if (!view || !thing) return null;
    if ('glasses' in thing) return partly(ctx).glasses?.lying ?? null;
    if ('door' in thing) return view.doors.get(thing.door);
    if ('post' in thing) return post.solid;
    return 'piece' in thing ? view.furniture.get(thing.piece) : 'goods';
  }

  function unglow(): void {
    if (glowing === 'goods') partly(ctx).view?.goods?.mark(null);
    else glowing?.highlight(false);
    glowing = null;
  }

  function showNext(dt: number): void {
    const { clock } = ctx.sim.state;
    const next = isSaved() && scene === 'none' && !lids.isMoving ? whatIsNext(ctx.sim.state, seen, emptySlot) : { thing: null, note: null };
    const key = JSON.stringify([next, clock.phase]);
    glow = key === glow.key ? { ...glow, seconds: glow.seconds + dt } : { next, seconds: 0, key };
    if (next.note === 'gone' && glow.seconds > TOLD) seen.knowsClipboard = true;
    const { ui } = partly(ctx);
    const words = wordsOf(next);
    if (words !== noted && ui) {
      noted = words;
      ui.hud.note.value = words === null ? null : { by: 'dot', text: words, ...(next.key && { key: ctx.player.codeOf(next.key) }) };
    }
    // What one points at has its outline already, and keeps it.
    const target = ctx.player.aim?.target;
    const isAimed = ['carton', 'slot', 'tag'].includes(target?.kind ?? '');
    if (target && next.thing && isSolid(target, next.thing)) {
      if (glowing !== solidOf(next)) unglow();
      glowing = null;
      return;
    }
    const isPage = ui?.pointer.taken.peek() ?? false;
    const found = isGlowing(glow.seconds) && !isPage ? solidOf(next) : null;
    const wanted = found === 'goods' && isAimed ? null : found;
    if (wanted === glowing && wanted !== 'goods') return;
    if (wanted !== glowing) unglow();
    glowing = wanted;
    if (wanted === 'goods') partly(ctx).view?.goods?.mark(targetOf(next));
    else wanted?.highlight(true);
  }

  const isSolid = (target: Target, thing: NonNullable<Next['thing']>): boolean =>
    ('glasses' in thing && target.kind === 'glasses') || ('post' in thing && target.kind === 'post') || ('piece' in thing && 'piece' in target && target.piece === thing.piece) || ('door' in thing && (target.kind === 'sign' ? thing.door === 'shop_door' : target.kind === 'door' && target.door === thing.door));

  const targetOf = ({ thing }: Next): GoodsTarget | null =>
    thing && 'carton' in thing ? thing : thing && 'slot' in thing ? { slot: thing.slot, part: 'all' } : null;

  /** One at the height of the hands, if there is one. */
  function emptySlot(): string | null {
    const { shop } = ctx.sim.state;
    for (const level of [2, 1, 3, 0]) {
      for (const piece of Object.values(shop.furniture)) {
        const column = piece.slots[level]?.findIndex(({ count, product }) => count === 0 && product === null) ?? -1;
        if (column >= 0) return slotId(piece.id, level, column);
      }
    }
    return null;
  }

  /* ---------------------------------------------------------------- verbs */

  const bed: Verb<'door'> = {
    id: 'door.bed', on: 'door', by: 'use', says: 'Go up to bed',
    when: (_, { door }) => door === STAIRS && (ctx.sim.state.clock.phase === 'evening' || 'Not before the evening'),
    press: goToBed,
  };
  const sheet: Verb<'furniture'> = {
    id: 'day.sheet', on: 'furniture', by: 'use', says: () => (seen.sheet === 'ready' ? 'Take the day sheet' : 'Read the day sheet'),
    when: (_, { piece }) => piece === seen.till && ctx.sim.state.clock.phase === 'evening' && seen.sheet !== 'none',
    press: readSheet,
  };

  const day: Day = {
    title,
    get next() {
      return glow.next;
    },
    get sheet() {
      return seen.sheet;
    },
    get hour() {
      return partly(ctx).view?.moment.hour ?? hourNow();
    },
  };

  function hourNow(): number | null {
    const { clock } = ctx.sim.state;
    if (scene === 'title') return TITLE.hour;
    if (scene === 'night') return nightAt(time).hour;
    if (dusk) return duskAt(dusk.closed, dusk.seconds);
    if (dawn) return morningAt(dawn.seconds, clock.time / HOUR, dawn.opened);
    return isLate ? lateAt(clock.time / HOUR) : null;
  }

  return {
    id: 'day',

    init(given) {
      ctx = given;
      ctx.day = day;
      if (ctx.test) ctx.test.day = day;
      ctx.player.verbs.add(bed);
      ctx.player.verbs.add(sheet, true);
      post = createPost(ctx, showOrder);
      ctx.player.things.add(mail(post));
      for (const verb of pickUp(post)) ctx.player.verbs.add(verb);
      const { ui } = partly(ctx);
      if (ui?.pointer) ui.pointer.menu ??= showMenu;
    },

    reset() {
      forget();
      post.reset();
      const { clock } = ctx.sim.state;
      // Somebody comes back in the evening: the light is gone, and the sheet hangs in the till.
      if (clock.phase === 'evening' && isSaved()) {
        isLate = true;
        seen.sheet = 'ready';
        printed = LINES;
      }
    },

    event(_, event) {
      if (event.type === 'slot.poured' && event.by === 0 && carriedBy(ctx.sim.state, 0)?.count === 0) seen.hasEmptied = true;
      if (event.type === 'till.paid') seen.hasServed = true;
      if (event.type === 'day.closed') {
        dawn = null;
        dusk = { closed: ctx.sim.state.clock.time / HOUR, seconds: 0 };
        [seen.sheet, seen.till, printed] = ['none', tillOf(), 0];
      }
      if (event.type === 'day.began') forget();
      if (event.type === 'phase.changed' && event.to === 'open' && dawn) dawn.opened = 0;
    },

    frame(_, dt) {
      if (scene === 'title') {
        time += dt;
        const isChoosing = partly(ctx).ui?.screens?.peek().some(({ id }) => id === 'settings');
        wide += ((isChoosing ? ctx.settings.get('fieldOfView') / DEFAULT_SETTINGS.fieldOfView : 1) - wide) * (1 - Math.exp(-WIDENS * dt));
        goRound(ctx.sim);
      }
      putOut(dt);
      moveLeaf(dt);
      const { view, ui } = partly(ctx);
      if (scene === 'night' && !lids.isMoving) {
        const before = time;
        time += dt * speed;
        if (before < NIGHT.dark && time >= NIGHT.dark) partly(ctx).audio?.play('switch_off', {}, 'the lamp upstairs');
        if (before < NIGHT.lit && time >= NIGHT.lit && view && view.moment.out.size > 0) {
          view.moment.out = new Set();
          partly(ctx).audio?.play('lights_on', {}, 'the lamps in the morning');
        }
        if (time >= NIGHT.ends) wake();
      }
      if (dusk) dusk.seconds += dt;
      if (dawn) {
        dawn.seconds += dt;
        if (dawn.opened !== null && (dawn.opened += dt) > 4) dawn = null;
      }

      // There is light: this picture is the first that shows the shop itself.
      if (partly(ctx).view?.isLit) ctx.root.classList.remove('starts');
      if (isLit() && partly(ctx).ui?.show) fetchSettings().catch(() => (settingsPage = null));

      const wasMoving = lids.isMoving;
      lids.frame(dt, isLit());
      shut.value = lids.shut;
      if (wasMoving && !lids.isMoving && scene !== 'night') seeAgain();

      if (view) {
        view.moment.hour = hourNow();
        view.moment.lamps = scene === 'night' ? nightAt(time).lamps : 1;
        view.moment.sign = scene === 'night' ? 0 : 1;
      }
      if (scene !== 'none') return;
      post.frame(dt);
      seen.hasPost = post.lying.length > 0;
      if (dusk) printAlone(dt);
      followGlasses(dt);
      showNext(dt);
      if (view) {
        ribbon ??= createRibbon(view);
        ribbon.show(seen.sheet === 'ready' && !isReading() ? mouthOfTill() : null, Math.floor(printed) / LINES);
      }
      if (ctx.player.isPressed('clipboard') && ui?.show && !ui.pointer.taken.peek()) openClipboard();
    },
  };
}
