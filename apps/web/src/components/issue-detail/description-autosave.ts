import type { RichTextDoc } from '@nexus/shared';

/**
 * Description autosave with optimistic concurrency (pure; timers and the PATCH are injected).
 *
 * The user's text is a DRAFT on top of a BASE (server description + version). Changes are saved
 * after a pause (debounce) and on flush (blur / leaving). A 409 whose server description equals
 * the base came from an unrelated edit (status, assignee…): the save is retried with the new
 * version. Otherwise someone else changed the description: the draft is KEPT and the conflict
 * is exposed (reload theirs / overwrite with mine). Realtime updates of the description while
 * the user has unsaved text raise the same conflict immediately.
 */

export interface ServerDescription {
  version: number;
  description: RichTextDoc | null;
}

export type SaveResult =
  | { kind: 'ok'; issue: ServerDescription }
  | { kind: 'conflict'; current: ServerDescription }
  | { kind: 'error'; message: string };

export type AutosaveStatus = 'idle' | 'dirty' | 'saving' | 'saved' | 'conflict' | 'error';

export interface AutosaveSnapshot {
  status: AutosaveStatus;
  /** Unsaved user text (null when the editor shows the server description). */
  draft: RichTextDoc | null;
  /** The newer server description conflicting with the draft. */
  theirs: ServerDescription | null;
  error: string | null;
  /** Increments when the editor must show new content although it may be focused (reload). */
  resetSignal: number;
}

export interface AutosaveDeps {
  save: (description: RichTextDoc, version: number) => Promise<SaveResult>;
  delayMs?: number;
  setTimer?: (fn: () => void, ms: number) => unknown;
  clearTimer?: (handle: unknown) => void;
}

/** Key-order independent JSON; null / undefined attributes are dropped (editor defaults). */
function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  if (value && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>)
      .map(([k, v]) => [k, canonical(v)] as const)
      // Absent, null and empty-object attributes are all "default".
      .filter(([, v]) => v !== 'null' && v !== '{}')
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${v}`).join(',')}}`;
  }
  return JSON.stringify(value ?? null);
}

const isEmptyParagraph = (n: unknown) =>
  !!n &&
  typeof n === 'object' &&
  (n as { type?: unknown }).type === 'paragraph' &&
  !((n as { content?: unknown[] }).content ?? []).length;

/** Canonical text of a description: trailing empty paragraphs are not content. */
function normalized(d: RichTextDoc | null | undefined): string {
  if (!d) return 'null';
  const content = [...(Array.isArray(d.content) ? d.content : [])];
  while (content.length > 0 && isEmptyParagraph(content[content.length - 1])) content.pop();
  return content.length === 0 ? 'null' : canonical({ ...d, content });
}

/** Structural equality of descriptions; null, an empty document and editor defaults compare equal. */
export function sameDoc(a: RichTextDoc | null | undefined, b: RichTextDoc | null | undefined) {
  return normalized(a) === normalized(b);
}

const DESCRIPTION_SAVE_DELAY_MS = 1_000;

export class DescriptionAutosave {
  private base: ServerDescription;
  private snap: AutosaveSnapshot;
  private timer: unknown = null;
  private inflight: Promise<void> | null = null;
  private again = false;
  private readonly listeners = new Set<() => void>();
  private readonly deps: Required<AutosaveDeps>;

  constructor(initial: ServerDescription, deps: AutosaveDeps) {
    this.base = initial;
    this.snap = { status: 'idle', draft: null, theirs: null, error: null, resetSignal: 0 };
    this.deps = {
      delayMs: DESCRIPTION_SAVE_DELAY_MS,
      setTimer: (fn, ms) => setTimeout(fn, ms),
      clearTimer: (h) => clearTimeout(h as ReturnType<typeof setTimeout>),
      ...deps,
    };
  }

  readonly getSnapshot = (): AutosaveSnapshot => this.snap;
  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  /** The description the editor should show. */
  get content(): RichTextDoc | null {
    return this.snap.draft ?? this.base.description;
  }

  get version(): number {
    return this.base.version;
  }

  private set(patch: Partial<AutosaveSnapshot>): void {
    this.snap = { ...this.snap, ...patch };
    this.listeners.forEach((l) => l());
  }

  private cancelTimer(): void {
    if (this.timer !== null) this.deps.clearTimer(this.timer);
    this.timer = null;
  }

  private schedule(): void {
    this.cancelTimer();
    this.timer = this.deps.setTimer(() => {
      this.timer = null;
      void this.save();
    }, this.deps.delayMs);
  }

  /** The user edited the description. */
  change(doc: RichTextDoc): void {
    if (this.snap.status === 'conflict') {
      this.set({ draft: doc });
      return;
    }
    if (sameDoc(doc, this.base.description) && this.snap.status !== 'saving') {
      this.cancelTimer();
      this.set({ draft: null, status: this.snap.draft ? 'idle' : this.snap.status, error: null });
      return;
    }
    this.set({ draft: doc, status: this.snap.status === 'saving' ? 'saving' : 'dirty' });
    if (this.snap.status === 'saving') this.again = true;
    else this.schedule();
  }

  /** The server copy changed (realtime refresh, another mutation's answer). */
  serverChanged(server: ServerDescription): void {
    if (server.version <= this.base.version) return;
    if (sameDoc(server.description, this.base.description)) {
      // Unrelated field edit: newer version, same text.
      this.base = { version: server.version, description: this.base.description };
      return;
    }
    const draft = this.snap.draft;
    if (draft === null && this.snap.status !== 'saving' && this.snap.status !== 'conflict') {
      // Nothing unsaved: show their text, even in an editor that has focus.
      this.base = server;
      this.set({ status: 'idle', error: null, resetSignal: this.snap.resetSignal + 1 });
      return;
    }
    if (draft !== null && sameDoc(server.description, draft)) {
      this.base = server;
      this.cancelTimer();
      this.set({ draft: null, status: 'saved', theirs: null, error: null });
      return;
    }
    if (this.inflight) {
      // Our own save may produce this version; its answer decides.
      return;
    }
    this.cancelTimer();
    this.set({ status: 'conflict', theirs: server });
  }

  /** Save now (blur, leaving the page). */
  flush(): Promise<void> {
    if (this.timer !== null) {
      this.cancelTimer();
      return this.save();
    }
    return this.inflight ?? Promise.resolve();
  }

  /** Retry after an error. */
  retry(): Promise<void> {
    if (this.snap.status !== 'error') return Promise.resolve();
    return this.save();
  }

  /** Conflict: drop my text and take theirs. */
  reload(): void {
    const theirs = this.snap.theirs;
    if (!theirs) return;
    this.cancelTimer();
    this.base = theirs;
    this.set({
      status: 'idle',
      draft: null,
      theirs: null,
      error: null,
      resetSignal: this.snap.resetSignal + 1,
    });
  }

  /** Conflict: save my text over theirs. */
  overwrite(): Promise<void> {
    const theirs = this.snap.theirs;
    if (!theirs) return Promise.resolve();
    this.base = theirs;
    this.set({ status: 'dirty', theirs: null });
    if (this.snap.draft === null || sameDoc(this.snap.draft, theirs.description)) {
      this.set({ status: 'saved', draft: null });
      return Promise.resolve();
    }
    return this.save();
  }

  dispose(): void {
    this.cancelTimer();
    this.listeners.clear();
  }

  private save(): Promise<void> {
    if (this.inflight) {
      this.again = true;
      return this.inflight;
    }
    const body = this.snap.draft;
    if (body === null || this.snap.status === 'conflict') return Promise.resolve();
    this.set({ status: 'saving', error: null });
    this.inflight = this.run(body, this.base.version, true).finally(() => {
      this.inflight = null;
      if (this.again) {
        this.again = false;
        if (this.snap.draft !== null && this.snap.status !== 'conflict') void this.save();
      }
    });
    return this.inflight;
  }

  private async run(body: RichTextDoc, version: number, mayRetry: boolean): Promise<void> {
    let result: SaveResult;
    try {
      result = await this.deps.save(body, version);
    } catch (err) {
      result = { kind: 'error', message: err instanceof Error ? err.message : String(err) };
    }
    if (result.kind === 'ok') {
      this.base = result.issue;
      const unchanged = this.snap.draft !== null && sameDoc(this.snap.draft, body);
      if (unchanged || this.snap.draft === null) this.set({ status: 'saved', draft: null });
      else this.set({ status: 'dirty' });
      return;
    }
    if (result.kind === 'conflict') {
      const { current } = result;
      if (mayRetry && sameDoc(current.description, this.base.description)) {
        // Someone changed another field: nothing of theirs would be overwritten.
        this.base = { version: current.version, description: this.base.description };
        return this.run(this.snap.draft ?? body, current.version, false);
      }
      if (this.snap.draft !== null && sameDoc(current.description, this.snap.draft)) {
        this.base = current;
        this.set({ status: 'saved', draft: null });
        return;
      }
      this.set({ status: 'conflict', theirs: current });
      return;
    }
    this.set({ status: 'error', error: result.message });
  }
}
