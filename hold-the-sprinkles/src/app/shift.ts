// Which shift is open, and everything the title screen asks for: continue,
// start a new shift, open a slot (and what to do when its save is damaged),
// import, export and clear, and a Second Helping after a finished shift. While
// a shift is open it saves it (autosave, after purchases and milestones, when
// the page is hidden) and keeps its run log. Rules are untouched here: a shift
// is a simulation handed to the game.

import { PLATE_BAGEL, PLATE_DONUT } from '../content/plates.ts';
import { MODE_NO_CREW, MODE_SECONDS } from '../sim/modes.ts';
import { SaveError, unreadable } from '../sim/serialize.ts';
import type { GameState, Sim } from '../sim/state.ts';
import type { World } from '../sim/worldgen.ts';
import { fmtPercent, plateNameKey, t, type StrKey } from '../i18n/index.ts';
import { downloadText, pickTextFile, shiftFileName } from '../platform/files.ts';
import { askPersistent } from '../platform/storage.ts';
import type { DialogButton } from '../ui/dialog.ts';
import { shiftTime, type CardAction, type TitleScreen, type TitleState } from '../ui/title.ts';
import { TOTAL_SPRINKLES } from '../sim/geom.ts';
import { RunLog } from './runlog.ts';
import { envelopeOf, fromFile, toFile, type Restored, type SaveExtras, type SaveInput } from './save.ts';
import { MAX_STAMP, SLOTS, orderOf, refusal, type Card, type Slots, type SlotWriter } from './slots.ts';

export interface ShiftParts {
  slots: Slots;
  title: TitleScreen;
  worldFor(seed: number): World;
  /** The seed of a new shift. */
  newSeed(): number;
  /** The seed of a Second Helping: another layout each time. */
  drawSeed(): number;
  newSim(world: World, plate?: number): Sim;
  /** A Second Helping on `world` after the finished shift `prev` (sim/seconds.ts). */
  secondsSim(prev: GameState, world: World, mode: number, plate: number): Sim;
  /** Called synchronously inside the click that starts a shift: take the pointer, start the sound. */
  gesture(): void;
  /** Give the pointer back (a dialog is about to ask something). */
  releasePointer(): void;
  /** A shift begins: hand the simulation to the game and leave the title. */
  /**
   * A shift is on screen. `savedAt` is the wall-clock time of the save it came
   * from, when its time since then counts as time away (a normal load; not a
   * new shift and not a backup). `isNew`: a new shift (a first one or a Second Helping), not one saved.
   */
  began(b: { slot: number; sim: Sim; extras: SaveExtras | null; fromBackup: boolean; savedAt: number | null; isNew: boolean }): void;
  /** The shift is ending: the world stops at once, so the last save holds the last tick. */
  halt(): void;
  /** It is not left after all (leave): the shift goes on, on the break card. */
  stays(): void;
  /** Ask something over the break card; resolves with the id of the button pressed ('cancel' for Escape). */
  ask(lines: readonly string[], buttons: readonly DialogButton[]): Promise<string>;
  /** Back on the title. */
  ended(): void;
  /** The title is up and no shift is open: this is the donut to show behind it (the picture only: nothing of it is played or saved). */
  picture(sim: Sim): void;
  /** What the title says now has been painted. */
  painted(): Promise<void>;
  /** What the save keeps besides the simulation (camera, interface memory). */
  extras(): SaveExtras;
  /** The simulation being played. */
  sim(): Sim;
  /** Saves have begun to fail, still do (said again every ten minutes of the shift), or work again: tell the player. */
  trouble(kind: 'full' | 'failed' | null): void;
}

/** While saves fail the player is told again after this long at work, in ticks. */
const TROUBLE_AGAIN = 10 * 60 * 60;

/**
 * The slot Continue opens: the intact shift saved last, not open in another
 * tab. Saved last means the highest order (slots.ts, SaveOrder), never the
 * newest stamp: a shift played after the clock was set back carries an older
 * stamp than one played before, and is still the one to go back to.
 */
export function continueSlotOf(cards: readonly Card[]): number | null {
  let best: Card | null = null;
  for (const c of cards) {
    if (c.state.t !== 'ok' || c.busy) continue;
    if (!best || (best.state.t === 'ok' && orderOf(c.state.info) > orderOf(best.state.info))) best = c;
  }
  return best ? best.slot : null;
}

/**
 * The stamp a restored shift's time away is measured from, or null for none:
 * a backup gives no credit (D103), and neither does a stamp that is no time
 * (missing, not a number, or past what a date can hold), rather than the cap.
 */
export function awayFrom(savedAt: number, fromBackup: boolean): number | null {
  return !fromBackup && Number.isFinite(savedAt) && savedAt > 0 && savedAt <= MAX_STAMP ? savedAt : null;
}

/** Plain words for why a save could not be used. */
export function plainWhy(why: string): StrKey {
  if (why === 'checksum') return 'why.checksum';
  if (why.startsWith('older ')) return 'why.older';
  if (why === 'index') return 'why.index';
  if (why === 'unread') return 'why.unread';
  if (why === 'header') return 'why.header';
  if (why === 'missing' || why === 'fields' || why === 'parts' || why.includes('inflate')) return 'why.parts';
  return 'why.counts';
}

export class ShiftManager {
  private readonly p: ShiftParts;
  slot: number | null = null;
  writer: SlotWriter | null = null;
  log = new RunLog();
  cards: Card[] = [];
  preparing = true;
  private askedPersist = false;
  private lastTrouble: 'full' | 'failed' | null = null;
  /** The shift's tick when the player was last told that saves fail. */
  private toldAt = 0;
  private busy = false;
  private leaving = false;
  /**
   * The trial shift (app/trial.ts): 'last', the shift is over and its next save is the last; 'kept', its slot holds all of
   * it, and nothing more is written there, so that the time it was left stays as it is.
   */
  private end: 'no' | 'last' | 'kept' = 'no';
  /** Whose donut stands behind the title: the slot and the order of its save, or '' for a new shift's. */
  private pictured = '';
  /** Done once the title's picture is the one it should be. */
  showing: Promise<void> = Promise.resolve();

  constructor(parts: ShiftParts) {
    this.p = parts;
  }

  /** What the title says of saving. After a shift whose last saves failed it says so until the next one begins. */
  get storage(): TitleState['storage'] {
    return this.p.slots.available ? (this.lastTrouble ?? 'ok') : 'off';
  }

  /** What the player did since the last save that worked is nowhere but in this page: there is no storage, or saves fail. */
  get unsaved(): boolean {
    const w = this.writer;
    return w !== null && (!w.stored || this.lastTrouble !== null) && w.ticks().main !== this.p.sim().s.tick;
  }

  /** Read the slots again and redraw the title. */
  async refresh(): Promise<void> {
    const sl = this.p.slots;
    this.cards = sl.available ? await sl.cards() : Array.from({ length: SLOTS }, (_, i) => ({ slot: i + 1, state: { t: 'empty' as const }, busy: false, hasDamaged: false }));
    this.p.title.render({ cards: this.cards, continueSlot: this.continueSlot(), storage: this.storage, preparing: this.preparing });
    if (!this.preparing) this.showing = this.showLast();
  }

  /** The save of the shift Continue opens: its slot and its order, '' without one. */
  private lastSave(): string {
    const c = this.cards.find((x) => x.slot === this.continueSlot());
    return c && c.state.t === 'ok' ? `${c.slot}:${orderOf(c.state.info)}` : '';
  }

  /**
   * The title's picture: the donut as far as the shift that Continue opens has come (docs/SPEC.md, "Onboarding"). Its
   * save is read, never opened: the slot is not taken and nothing is written. Only a shift on the donut that is made
   * already is shown as it is. Another one's sprinkles (a Second Helping's) would hold the title up for a second: an
   * untouched one stands there for it, a bagel if a bagel was ordered.
   */
  private async showLast(): Promise<void> {
    const free = (): boolean => this.slot === null && !this.busy && !this.leaving;
    const last = this.lastSave();
    if (!free() || last === this.pictured) return;
    const world = this.p.sim().world;
    if (last === '') {
      this.pictured = '';
      if (world.seed === this.p.newSeed()) this.p.picture(this.p.newSim(world));
      return;
    }
    const slot = this.continueSlot()!;
    const c = this.cards.find((x) => x.slot === slot)!;
    if (c.state.t !== 'ok') return;
    const { info } = c.state;
    let sim: Sim | null = null;
    if (info.seed >>> 0 === world.seed) {
      const res = await this.p.slots.load(slot, () => world).catch(() => null);
      if (!res || res.t !== 'ok') return;
      sim = res.restored.sim;
    } else {
      const plate = info.plate === PLATE_BAGEL ? PLATE_BAGEL : PLATE_DONUT;
      const { s } = this.p.sim();
      if (s.plate !== plate || s.remaining !== TOTAL_SPRINKLES) {
        // (a bagel's pieces are made when it is first served: the words and the buttons come before that)
        await this.p.painted();
        sim = this.p.newSim(world, plate);
      }
    }
    // (a shift may have been opened, or the slots read again, in the meantime)
    if (!free() || this.lastSave() !== last || this.pictured === last) return;
    this.pictured = last;
    if (sim) this.p.picture(sim);
  }

  /** The slot Continue opens: the intact shift saved last (by order, not by the stamp: the clock may have been set back since). */
  continueSlot(): number | null {
    return continueSlotOf(this.cards);
  }

  private startGesture(): void {
    this.p.gesture();
    if (!this.askedPersist) {
      this.askedPersist = true;
      void askPersistent();
    }
  }

  /** Title: Continue. */
  continue(): void {
    const slot = this.continueSlot();
    if (slot !== null) this.open(slot);
  }

  /** Title: New shift, in the first empty slot. */
  newShift(): void {
    const free = this.cards.find((c) => c.state.t === 'empty' && !c.busy && !c.hasDamaged);
    if (!free) {
      const unread = this.cards.some((c) => c.state.t === 'damaged' && c.state.why === 'unread');
      void this.p.title.say([t(unread ? 'title.unreadFull' : 'title.allFull')]);
      return;
    }
    this.open(free.slot);
  }

  /** A button on a time card. */
  card(slot: number, action: CardAction): void {
    switch (action) {
      case 'play':
        this.open(slot);
        break;
      case 'export':
        void this.exportSlot(slot);
        break;
      case 'exportDamaged':
        void this.exportDamaged(slot);
        break;
      case 'import':
        void this.importSlot(slot);
        break;
      case 'clear':
        void this.clearSlot(slot);
        break;
      case 'seconds':
        void this.offerSeconds(slot, null);
        break;
    }
  }

  /**
   * The receipt of a finished shift: a Second Helping after it. The shift is
   * saved and left first; the choice is made over the title, as from its card.
   */
  async secondsAfterShift(): Promise<void> {
    if (this.slot === null || this.leaving) return;
    const prev = this.p.sim().s;
    if (prev.endTick < 0) return;
    const from = this.slot;
    if (await this.leave()) await this.offerSeconds(from, prev);
  }

  /**
   * A Second Helping after the finished shift in slot `from` (`prev`: its state
   * when it was open, or null to read it from the slot). The player picks what
   * is served (a donut or a bagel), then with or without the crew; it goes in
   * the first empty slot, or, when there is none and they say so, in place of
   * the finished shift (its plaques come along, and its best time is kept on
   * the device).
   */
  private async offerSeconds(from: number, prev: GameState | null): Promise<void> {
    if (this.busy || this.preparing) return;
    const title = this.p.title;
    const order = await title.ask([t('dlg.seconds'), t('dlg.secondsPlate')], [
      { id: 'donut', label: t(plateNameKey(PLATE_DONUT)), primary: true },
      { id: 'bagel', label: t(plateNameKey(PLATE_BAGEL)) },
      { id: 'cancel', label: t('ui.cancel') },
    ]);
    if (order !== 'donut' && order !== 'bagel') return;
    const kind = await title.ask([t('dlg.secondsNoCrew')], [
      { id: 'seconds', label: t('dlg.secondsGo'), primary: true },
      { id: 'noCrew', label: t('dlg.secondsNoCrewGo') },
      { id: 'cancel', label: t('ui.cancel') },
    ]);
    if (kind !== 'seconds' && kind !== 'noCrew') return;
    let to = this.cards.find((c) => c.state.t === 'empty' && !c.busy && !c.hasDamaged)?.slot ?? null;
    if (to === null) {
      const ans = await title.ask([t('dlg.secondsReplace', { n: from })], [
        { id: 'yes', label: t('dlg.secondsReplaceYes') },
        { id: 'cancel', label: t('ui.cancel'), primary: true },
      ]);
      if (ans !== 'yes') return;
      to = from;
    }
    if (this.busy) return;
    this.startGesture();
    this.busy = true;
    try {
      await this.startSeconds(from, to, prev, kind === 'noCrew' ? MODE_NO_CREW : MODE_SECONDS, order === 'bagel' ? PLATE_BAGEL : PLATE_DONUT);
    } finally {
      this.busy = false;
    }
  }

  private async startSeconds(from: number, to: number, prev: GameState | null, mode: number, plate: number): Promise<void> {
    const title = this.p.title;
    const sl = this.p.slots;
    let s = prev;
    if (!s) {
      // the finished shift is read, not opened: its perks and plaques are what comes along
      if (!(await sl.claim(from))) {
        this.p.releasePointer();
        await title.say([t('dlg.busy', { n: from })]);
        await this.refresh();
        return;
      }
      try {
        const res = sl.available ? await sl.load(from, (seed) => this.p.worldFor(seed)) : null;
        s = res && res.t === 'ok' && res.restored.sim.s.endTick >= 0 ? res.restored.sim.s : null;
      } finally {
        await sl.release(from);
      }
      if (!s) {
        this.p.releasePointer();
        await title.say([t('dlg.secondsUnread', { n: from })]);
        await this.refresh();
        return;
      }
    }
    if (!(await sl.claim(to))) {
      this.p.releasePointer();
      await title.say([t('dlg.busy', { n: to })]);
      await this.refresh();
      return;
    }
    if (sl.available) await sl.clear(to).catch(() => undefined);
    const sim = this.p.secondsSim(s, this.p.worldFor(this.p.drawSeed()), mode, plate);
    this.begin(to, null, sl.fresh(to), false, sim);
  }

  /**
   * Open a slot: a new shift if it is empty, the saved one otherwise. Must be
   * called from the click itself (the pointer is taken before anything waits).
   */
  open(slot: number): void {
    if (this.busy || this.preparing) return;
    this.startGesture();
    this.busy = true;
    void this.openAsync(slot).finally(() => {
      this.busy = false;
    });
  }

  /**
   * Test builds only (`?fresh`, see main.ts): a new shift in this slot at once,
   * without the title or a click. Whatever the slot held is cleared first.
   */
  async startNow(slot: number): Promise<void> {
    const sl = this.p.slots;
    this.preparing = false;
    if (!(await sl.claim(slot))) {
      await this.refresh();
      this.p.title.show();
      return;
    }
    if (sl.available) await sl.clear(slot).catch(() => undefined);
    this.begin(slot, null, sl.fresh(slot), false);
  }

  private async openAsync(slot: number): Promise<void> {
    const sl = this.p.slots;
    if (!(await sl.claim(slot))) {
      this.p.releasePointer();
      await this.p.title.say([t('dlg.busy', { n: slot })]);
      await this.refresh();
      return;
    }
    if (!sl.available) {
      this.begin(slot, null, sl.fresh(slot), false);
      return;
    }
    const res = await sl.load(slot, (seed) => this.p.worldFor(seed));
    if (res.t === 'ok') {
      this.begin(slot, res.restored, res.writer, false);
      return;
    }
    if (res.t === 'empty') {
      this.begin(slot, null, sl.fresh(slot), false);
      return;
    }
    this.p.releasePointer();
    if (res.t === 'foreign') {
      await sl.release(slot);
      const ans = await this.p.title.ask([t('dlg.foreign')], [
        { id: 'export', label: t('card.export') },
        { id: 'close', label: t('ui.close'), primary: true },
      ], 'close');
      if (ans === 'export') await this.exportSlot(slot);
      await this.refresh();
      return;
    }
    const b = res.backup;
    const unread = res.why === 'unread';
    if (unread && !b && !res.kept) {
      // nothing in the slot could be read: there is nothing to carry on from, and nothing to export
      await sl.release(slot);
      await this.p.title.say([t('dlg.unread', { n: slot })]);
      await this.refresh();
      return;
    }
    const lines = [t('dlg.damaged', { n: slot, why: t(plainWhy(res.why)) })];
    if (b) {
      lines.push(
        res.mainTick !== null && res.mainTick > b.tick
          ? t('dlg.backup', { time: shiftTime(b.tick), lost: shiftTime(res.mainTick - b.tick) })
          : t('dlg.backupAt', { time: shiftTime(b.tick) }),
      );
      if (res.kept) lines.push(t('dlg.kept'));
      if (unread) lines.push(t('dlg.unreadTip'));
    } else lines.push(t('dlg.noBackup'));
    // a save this build can no longer bring forward is not a damaged one (D407), and its button does not call it so; nor
    // is any when only the slot's index is lost
    const exportLabel = t(res.why.startsWith('older ') || !res.kept ? 'card.export' : 'card.exportDamaged');
    const buttons = b
      ? [
          { id: 'backup', label: t('dlg.useBackup'), primary: true },
          { id: 'export', label: exportLabel },
          { id: 'cancel', label: t('ui.cancel') },
        ]
      : [
          { id: 'export', label: exportLabel },
          { id: 'cancel', label: t('ui.close'), primary: true },
        ];
    const ans = await this.p.title.ask(lines, buttons);
    if (ans === 'backup' && b) {
      this.startGesture();
      try {
        const r = await sl.recover(slot, b.part, (seed) => this.p.worldFor(seed));
        this.begin(slot, r.restored, r.writer, true);
        return;
      } catch {
        this.p.releasePointer();
        await this.p.title.say([t('dlg.storageFailed')]);
      }
    } else if (ans === 'export') await this.exportDamaged(slot);
    await sl.release(slot);
    await this.refresh();
  }

  /** A shift on screen: the one restored, or `start` (a Second Helping), or a new first shift. */
  private begin(slot: number, restored: Restored | null, writer: SlotWriter, fromBackup: boolean, start: Sim | null = null): void {
    this.slot = slot;
    this.writer = writer;
    this.pictured = '';
    this.lastTrouble = null;
    this.end = 'no';
    const sim = restored ? restored.sim : (start ?? this.p.newSim(this.p.worldFor(this.p.newSeed())));
    this.log = restored ? RunLog.parse(restored.log, sim.s.tick) : new RunLog();
    this.log.session(sim, new Date());
    this.p.began({ slot, sim, extras: restored ? restored.extras : null, fromBackup, savedAt: restored ? awayFrom(restored.record.savedAt, fromBackup) : null, isNew: !restored });
    // a new shift is written at once, so the slot holds it from the first minute
    if (!restored) void this.save();
  }

  /** What a save of the open shift captures. */
  private readonly capture = (): SaveInput => ({ sim: this.p.sim(), extras: this.p.extras(), log: this.log.toJSON() });

  /** Save the open shift. False when nothing is open, storage is off or the write failed. */
  async save(): Promise<boolean> {
    const w = this.writer;
    if (!w) return false;
    // (read before the save is made: one already on its way when the shift ended does not hold its end)
    const last = this.end === 'last';
    if ((__TRIAL__ || __TEST_HOOKS__) && this.end === 'kept') return true;
    const ok = await w.save(this.capture);
    if (w.stored) {
      const now = ok ? null : (w.trouble ?? 'failed');
      const tick = this.p.sim().s.tick;
      if (now !== this.lastTrouble || (now !== null && tick - this.toldAt >= TROUBLE_AGAIN)) {
        this.lastTrouble = now;
        this.toldAt = tick;
        this.p.trouble(now);
      }
    }
    if ((__TRIAL__ || __TEST_HOOKS__) && ok && last) this.end = 'kept';
    return ok;
  }

  /**
   * The page is being closed, reloaded or left. A save begun now would not be finished, so the open shift leaves a copy
   * that is (closing.ts), stamped with this moment. Not when the page was `hidden` first: it was saved then, nothing has
   * moved since, and the time it spent hidden is to count as time away (D125). Unless that save is still under way, or
   * failed.
   */
  pageCloses(hidden: boolean): void {
    const w = this.writer;
    if (!w || (hidden && !w.busy && !w.trouble)) return;
    if ((__TRIAL__ || __TEST_HOOKS__) && this.end === 'kept') return;
    w.leaveCopy(this.capture);
  }

  /**
   * The trial shift is over (app/trial.ts): it is saved one last time, and once more on the way out should that fail.
   * `asItIs`: it was over when it was opened, so its slot holds all of it already, and nothing is written.
   */
  async finishTrial(asItIs: boolean): Promise<void> {
    if (!__TRIAL__ && !__TEST_HOOKS__) return;
    this.end = asItIs ? 'kept' : 'last';
    if (!asItIs) await this.save();
  }

  /**
   * Break menu: stop the world, save, give the slot back, read the time cards
   * again, and only then show the title, so that it never shows the cards as
   * they were before the shift (they would be stale, and clickable). A shift
   * that cannot be saved is not left without asking (D534). True once it is left.
   */
  async leave(): Promise<boolean> {
    if (this.slot === null || this.leaving) return false;
    this.leaving = true;
    this.p.halt();
    let left = false;
    try {
      left = (await this.save()) || (await this.leaveUnsaved());
      if (!left) return false;
      const slot = this.slot;
      // nothing more is written for this shift: the slot is given back last
      this.slot = null;
      this.writer = null;
      await this.p.slots.release(slot);
      await this.refresh();
      // the shift just left stays behind the title as it is
      if (this.continueSlot() === slot) this.pictured = this.lastSave();
    } finally {
      this.leaving = false;
      if (left) this.p.ended();
      else this.p.stays();
    }
    return left;
  }

  /**
   * The save made on the way out did not work: say why and what would be lost, and leave only when the player says so
   * (D534). Export gives the shift as it is now, and the question stays for it.
   */
  private async leaveUnsaved(): Promise<boolean> {
    const w = this.writer!;
    const tick = this.p.sim().s.tick;
    const kept = w.ticks().main;
    // the last save that worked holds all there is: nothing was done since
    if (kept === tick) return true;
    const why: StrKey = !w.stored ? 'dlg.unsavedOff' : w.trouble === 'full' ? 'dlg.unsavedFull' : 'dlg.unsavedFailed';
    const lost = kept === null ? t('dlg.unsavedAll') : t('dlg.unsavedSince', { time: shiftTime(tick - kept) });
    const ans = await this.p.ask(
      [t(why), lost],
      [
        {
          id: 'export',
          label: t('pause.export'),
          primary: true,
          act: async () => t(w.stored ? 'dlg.exportedAs' : 'dlg.exportedOff', { file: await this.exportCurrent() }),
        },
        { id: 'leave', label: t('dlg.leaveUnsaved') },
        { id: 'cancel', label: t('ui.cancel') },
      ],
    );
    return ans === 'leave';
  }

  /** Break menu: the open shift as a file (works when storage does not). Resolves with the file's name. */
  async exportCurrent(): Promise<string> {
    const w = this.writer;
    if (!w || this.slot === null) return '';
    if ((__TRIAL__ || __TEST_HOOKS__) && this.end === 'kept') {
      // the file is the slot's own save, as from its time card
      const kept = await this.p.slots.exportFile(this.slot);
      if (kept) {
        const name = shiftFileName(this.slot, kept.tick, 'shift', 'json');
        downloadText(name, kept.text, 'application/json');
        return name;
      }
    }
    const rec = await w.snapshot(this.capture);
    const file = shiftFileName(this.slot, rec.tick, 'shift', 'json');
    downloadText(file, toFile(rec), 'application/json');
    return file;
  }

  /** Time Clock: the run log as CSV. */
  exportLog(): void {
    if (this.slot === null) return;
    downloadText(shiftFileName(this.slot, this.p.sim().s.tick, 'run-log', 'csv'), this.log.csv(), 'text/csv');
  }

  private exportSlot(slot: number): Promise<void> {
    return exportSlotFile(this.p.slots, this.cards, slot, false, this.p.title);
  }

  private exportDamaged(slot: number): Promise<void> {
    return exportSlotFile(this.p.slots, this.cards, slot, true, this.p.title);
  }

  private async importSlot(slot: number): Promise<void> {
    const title = this.p.title;
    const sl = this.p.slots;
    if (!sl.available) {
      await title.say([t('dlg.noStorage')]);
      return;
    }
    const text = await pickTextFile('.json,application/json');
    if (text === null) return;
    let rec;
    try {
      rec = fromFile(text);
    } catch (e) {
      await title.say([t(e instanceof SaveError && e.reason === 'damaged' ? 'dlg.importDamaged' : 'dlg.importBad')]);
      return;
    }
    try {
      if (unreadable(envelopeOf(rec).sim)) {
        await title.say([t('dlg.importForeign')]);
        return;
      }
    } catch {
      await title.say([t('dlg.importBad')]);
      return;
    }
    const c = this.cards.find((x) => x.slot === slot);
    if (c && (c.state.t !== 'empty' || c.hasDamaged)) {
      const ans = await title.ask([t('dlg.import', { n: slot })], [
        { id: 'yes', label: t('dlg.importYes') },
        { id: 'cancel', label: t('ui.cancel'), primary: true },
      ]);
      if (ans !== 'yes') return;
    }
    if (!(await sl.claim(slot))) {
      await title.say([t('dlg.busy', { n: slot })]);
      return;
    }
    try {
      await sl.importInto(slot, rec, (seed) => this.p.worldFor(seed));
      await this.refresh();
      await title.say([t('dlg.imported', { n: slot })]);
    } catch (e) {
      await title.say([t(e instanceof SaveError ? (refusal(e, rec).startsWith('older ') ? 'dlg.importOlder' : 'dlg.importWrong') : 'dlg.storageFailed')]);
    } finally {
      await sl.release(slot);
      await this.refresh();
    }
  }

  private async clearSlot(slot: number): Promise<void> {
    const title = this.p.title;
    const sl = this.p.slots;
    const c = this.cards.find((x) => x.slot === slot);
    if (!c) return;
    const line =
      c.state.t === 'ok'
        ? t('dlg.clear', { n: slot, order: t(plateNameKey(c.state.info.plate)), time: shiftTime(c.state.info.tick), pct: fmtPercent(1 - c.state.info.remaining / TOTAL_SPRINKLES) })
        : t('dlg.clearOther', { n: slot });
    const ans = await title.ask([line], [
      { id: 'yes', label: t('dlg.clearYes') },
      { id: 'cancel', label: t('ui.cancel'), primary: true },
    ]);
    if (ans !== 'yes') return;
    if (!(await sl.claim(slot))) {
      await title.say([t('dlg.busy', { n: slot })]);
      return;
    }
    try {
      await sl.clear(slot);
    } catch {
      await title.say([t('dlg.storageFailed')]);
    } finally {
      await sl.release(slot);
      await this.refresh();
    }
  }
}

/**
 * A time card's Export (or, `damaged`, Export the save that failed; where none has, as when only the slot's index is
 * lost, the newest good one is the one to take away): the slot's file offered as a download, named with the time
 * played in it, or, of a save that failed, the time its card shows. When the browser hands nothing over the title
 * says so. Also used by the page without WebGL 2 (app/nowebgl.ts).
 */
export async function exportSlotFile(slots: Slots, cards: readonly Card[], slot: number, damaged: boolean, title: TitleScreen): Promise<void> {
  const failed = damaged ? await slots.exportDamaged(slot) : null;
  if (failed) {
    const c = cards.find((x) => x.slot === slot);
    const ticks = c && c.state.t !== 'empty' && c.state.info ? c.state.info.tick : 0;
    downloadText(shiftFileName(slot, ticks, 'damaged', 'json'), failed, 'application/json');
    return;
  }
  const good = await slots.exportFile(slot);
  if (good) downloadText(shiftFileName(slot, good.tick, 'shift', 'json'), good.text, 'application/json');
  else await title.say([t('dlg.unread', { n: slot })]);
}
