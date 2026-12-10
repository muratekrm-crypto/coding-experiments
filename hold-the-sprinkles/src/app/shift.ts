// Which shift is open, and everything the title screen asks for: continue,
// start a new shift, open a slot (and what to do when its save is damaged),
// import, export and clear. While a shift is open it saves it (autosave, after
// purchases and milestones, when the page is hidden) and keeps its run log.
// Rules are untouched here: a shift is a simulation handed to the game.

import { SaveError, unreadable } from '../sim/serialize.ts';
import type { Sim } from '../sim/state.ts';
import type { World } from '../sim/worldgen.ts';
import { fmtPercent, t, type StrKey } from '../i18n/index.ts';
import { downloadText, pickTextFile, shiftFileName } from '../platform/files.ts';
import { askPersistent } from '../platform/storage.ts';
import { shiftTime, type CardAction, type TitleScreen } from '../ui/title.ts';
import { TOTAL_SPRINKLES } from '../sim/geom.ts';
import { RunLog } from './runlog.ts';
import { envelopeOf, fromFile, toFile, type Restored, type SaveExtras } from './save.ts';
import { SLOTS, type Card, type Slots, type SlotWriter } from './slots.ts';

export interface ShiftParts {
  slots: Slots;
  title: TitleScreen;
  worldFor(seed: number): World;
  /** The seed of a new shift. */
  newSeed(): number;
  newSim(world: World): Sim;
  /** Called synchronously inside the click that starts a shift: take the pointer, start the sound. */
  gesture(): void;
  /** Give the pointer back (a dialog is about to ask something). */
  releasePointer(): void;
  /** A shift begins: hand the simulation to the game and leave the title. */
  /**
   * A shift is on screen. `savedAt` is the wall-clock time of the save it came
   * from, when its time since then counts as time away (a normal load; not a
   * new shift and not a backup).
   */
  began(b: { slot: number; sim: Sim; extras: SaveExtras | null; fromBackup: boolean; savedAt: number | null }): void;
  /** The shift is ending: the world stops at once, so the last save holds the last tick. */
  halt(): void;
  /** Back on the title. */
  ended(): void;
  /** What the save keeps besides the simulation (camera, interface memory). */
  extras(): SaveExtras;
  /** The simulation being played. */
  sim(): Sim;
  /** A save failed or worked again: tell the player in the HUD. */
  trouble(kind: 'full' | 'failed' | null): void;
}

/** Plain words for why a save could not be used. */
export function plainWhy(why: string): StrKey {
  if (why === 'checksum') return 'why.checksum';
  if (why === 'index') return 'why.index';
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
  private busy = false;
  private leaving = false;

  constructor(parts: ShiftParts) {
    this.p = parts;
  }

  get storage(): 'ok' | 'off' | 'full' {
    if (!this.p.slots.available) return 'off';
    return this.lastTrouble === 'full' ? 'full' : 'ok';
  }

  /** Read the slots again and redraw the title. */
  async refresh(): Promise<void> {
    const sl = this.p.slots;
    this.cards = sl.available ? await sl.cards() : Array.from({ length: SLOTS }, (_, i) => ({ slot: i + 1, state: { t: 'empty' as const }, busy: false, hasDamaged: false }));
    this.p.title.render({ cards: this.cards, continueSlot: this.continueSlot(), storage: this.storage, preparing: this.preparing });
  }

  /** The slot Continue opens: the most recently saved intact shift. */
  continueSlot(): number | null {
    let best: Card | null = null;
    for (const c of this.cards) {
      if (c.state.t !== 'ok' || c.busy) continue;
      if (!best || (best.state.t === 'ok' && c.state.info.savedAt > best.state.info.savedAt)) best = c;
    }
    return best ? best.slot : null;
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
      void this.p.title.say([t('title.allFull')]);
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
    }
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
    const lines = [t('dlg.damaged', { n: slot, why: t(plainWhy(res.why)) })];
    const b = res.backup;
    if (b) {
      lines.push(
        res.mainTick !== null && res.mainTick > b.tick
          ? t('dlg.backup', { time: shiftTime(b.tick), lost: shiftTime(res.mainTick - b.tick) })
          : t('dlg.backupAt', { time: shiftTime(b.tick) }),
      );
      lines.push(t('dlg.kept'));
    } else lines.push(t('dlg.noBackup'));
    const buttons = b
      ? [
          { id: 'backup', label: t('dlg.useBackup'), primary: true },
          { id: 'export', label: t('card.exportDamaged') },
          { id: 'cancel', label: t('ui.cancel') },
        ]
      : [
          { id: 'export', label: t('card.exportDamaged') },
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

  private begin(slot: number, restored: Restored | null, writer: SlotWriter, fromBackup: boolean): void {
    this.slot = slot;
    this.writer = writer;
    this.lastTrouble = null;
    const sim = restored ? restored.sim : this.p.newSim(this.p.worldFor(this.p.newSeed()));
    this.log = restored ? RunLog.parse(restored.log, sim.s.tick) : new RunLog();
    this.log.session(sim, new Date());
    this.p.began({ slot, sim, extras: restored ? restored.extras : null, fromBackup, savedAt: restored && !fromBackup ? restored.record.savedAt : null });
    // a new shift is written at once, so the slot holds it from the first minute
    if (!restored) void this.save();
  }

  /** Save the open shift. False when nothing is open, storage is off or the write failed. */
  async save(): Promise<boolean> {
    const w = this.writer;
    if (!w) return false;
    const ok = await w.save(() => ({ sim: this.p.sim(), extras: this.p.extras(), log: this.log.toJSON() }));
    if (w.stored) {
      const now = ok ? null : (w.trouble ?? 'failed');
      if (now !== this.lastTrouble) {
        this.lastTrouble = now;
        this.p.trouble(now);
      }
    }
    return ok;
  }

  /**
   * Break menu: stop the world, save, give the slot back, read the time cards
   * again, and only then show the title, so that it never shows the cards as
   * they were before the shift (they would be stale, and clickable).
   */
  async leave(): Promise<void> {
    if (this.slot === null || this.leaving) return;
    this.leaving = true;
    this.p.halt();
    try {
      await this.save();
      const slot = this.slot;
      // nothing more is written for this shift: the slot is given back last
      this.slot = null;
      this.writer = null;
      await this.p.slots.release(slot);
      await this.refresh();
    } finally {
      this.leaving = false;
      this.p.ended();
    }
  }

  /** Break menu: the open shift as a file (works when storage does not). */
  async exportCurrent(): Promise<void> {
    const w = this.writer;
    if (!w || this.slot === null) return;
    const rec = await w.snapshot(() => ({ sim: this.p.sim(), extras: this.p.extras(), log: this.log.toJSON() }));
    downloadText(shiftFileName(this.slot, rec.tick, 'shift', 'json'), toFile(rec), 'application/json');
  }

  /** Time Clock: the run log as CSV. */
  exportLog(): void {
    if (this.slot === null) return;
    downloadText(shiftFileName(this.slot, this.p.sim().s.tick, 'run-log', 'csv'), this.log.csv(), 'text/csv');
  }

  private async exportSlot(slot: number): Promise<void> {
    const text = await this.p.slots.exportFile(slot);
    if (!text) return;
    const c = this.cards.find((x) => x.slot === slot);
    const ticks = c && c.state.t !== 'empty' && c.state.info ? c.state.info.tick : 0;
    downloadText(shiftFileName(slot, ticks, 'shift', 'json'), text, 'application/json');
  }

  private async exportDamaged(slot: number): Promise<void> {
    const text = await this.p.slots.exportDamaged(slot);
    if (!text) return;
    const c = this.cards.find((x) => x.slot === slot);
    const ticks = c && c.state.t !== 'empty' && c.state.info ? c.state.info.tick : 0;
    downloadText(shiftFileName(slot, ticks, 'damaged', 'json'), text, 'application/json');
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
      await title.say([t(e instanceof SaveError ? 'dlg.importWrong' : 'dlg.storageFailed')]);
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
        ? t('dlg.clear', { n: slot, time: shiftTime(c.state.info.tick), pct: fmtPercent(1 - c.state.info.remaining / TOTAL_SPRINKLES) })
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
