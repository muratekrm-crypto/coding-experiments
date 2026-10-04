import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { RichTextDoc } from '@nexus/shared';
import {
  DescriptionAutosave,
  sameDoc,
  type SaveResult,
  type ServerDescription,
} from '../description-autosave';

const doc = (text: string): RichTextDoc => ({
  type: 'doc',
  content: [{ type: 'paragraph', content: [{ type: 'text', text }] }],
});

interface Call {
  body: RichTextDoc;
  version: number;
  resolve: (r: SaveResult) => void;
}

function setup(initial: ServerDescription = { version: 1, description: doc('base') }) {
  const calls: Call[] = [];
  const save = vi.fn(
    (body: RichTextDoc, version: number) =>
      new Promise<SaveResult>((resolve) => calls.push({ body, version, resolve })),
  );
  const a = new DescriptionAutosave(initial, { save, delayMs: 1000 });
  return { a, save, calls };
}

const ok = (version: number, description: RichTextDoc | null): SaveResult => ({
  kind: 'ok',
  issue: { version, description },
});
const flushPromises = () => vi.advanceTimersByTimeAsync(0);

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('sameDoc', () => {
  it('ignores key order, null attributes, trailing empty paragraphs and null vs empty', () => {
    expect(sameDoc(null, { type: 'doc', content: [] })).toBe(true);
    expect(sameDoc(null, { type: 'doc', content: [{ type: 'paragraph' }] })).toBe(true);
    expect(
      sameDoc(
        {
          type: 'doc',
          content: [
            {
              type: 'paragraph',
              attrs: { textAlign: null },
              content: [{ type: 'text', text: 'a' }],
            },
          ],
        },
        {
          content: [
            { content: [{ text: 'a', type: 'text' }], type: 'paragraph' },
            { type: 'paragraph' },
          ],
          type: 'doc',
        },
      ),
    ).toBe(true);
    expect(sameDoc(doc('a'), doc('b'))).toBe(false);
  });
});

describe('DescriptionAutosave', () => {
  it('debounces: saves once after a pause, with the base version', async () => {
    const { a, save, calls } = setup();
    a.change(doc('b'));
    await vi.advanceTimersByTimeAsync(500);
    a.change(doc('bo'));
    await vi.advanceTimersByTimeAsync(999);
    expect(save).not.toHaveBeenCalled();
    expect(a.getSnapshot().status).toBe('dirty');
    await vi.advanceTimersByTimeAsync(1);
    expect(save).toHaveBeenCalledTimes(1);
    expect(calls[0]).toMatchObject({ body: doc('bo'), version: 1 });
    expect(a.getSnapshot().status).toBe('saving');
    calls[0]!.resolve(ok(2, doc('bo')));
    await flushPromises();
    expect(a.getSnapshot()).toMatchObject({ status: 'saved', draft: null });
    expect(a.version).toBe(2);
  });

  it('typing back to the saved text cancels the pending save', async () => {
    const { a, save } = setup();
    a.change(doc('x'));
    a.change(doc('base'));
    await vi.advanceTimersByTimeAsync(2000);
    expect(save).not.toHaveBeenCalled();
    expect(a.getSnapshot().draft).toBeNull();
  });

  it('flush saves immediately (blur / leaving the page)', async () => {
    const { a, save } = setup();
    a.change(doc('x'));
    void a.flush();
    expect(save).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(2000);
    expect(save).toHaveBeenCalledTimes(1);
  });

  it('edits during a save are saved afterwards with the new version', async () => {
    const { a, calls } = setup();
    a.change(doc('one'));
    await vi.advanceTimersByTimeAsync(1000);
    a.change(doc('one two'));
    calls[0]!.resolve(ok(2, doc('one')));
    await flushPromises();
    expect(calls).toHaveLength(2);
    expect(calls[1]).toMatchObject({ body: doc('one two'), version: 2 });
    calls[1]!.resolve(ok(3, doc('one two')));
    await flushPromises();
    expect(a.getSnapshot()).toMatchObject({ status: 'saved', draft: null });
  });

  it('a 409 caused by an unrelated field is retried with the new version', async () => {
    const { a, calls } = setup();
    a.change(doc('mine'));
    await vi.advanceTimersByTimeAsync(1000);
    calls[0]!.resolve({ kind: 'conflict', current: { version: 5, description: doc('base') } });
    await flushPromises();
    expect(calls).toHaveLength(2);
    expect(calls[1]).toMatchObject({ body: doc('mine'), version: 5 });
    calls[1]!.resolve(ok(6, doc('mine')));
    await flushPromises();
    expect(a.getSnapshot().status).toBe('saved');
  });

  it('a 409 from someone else editing the description keeps my text and exposes theirs', async () => {
    const { a, calls } = setup();
    a.change(doc('mine'));
    await vi.advanceTimersByTimeAsync(1000);
    calls[0]!.resolve({ kind: 'conflict', current: { version: 4, description: doc('theirs') } });
    await flushPromises();
    expect(calls).toHaveLength(1);
    expect(a.getSnapshot()).toMatchObject({
      status: 'conflict',
      draft: doc('mine'),
      theirs: { version: 4, description: doc('theirs') },
    });
    // Further typing keeps the conflict (no blind saves).
    a.change(doc('mine more'));
    await vi.advanceTimersByTimeAsync(3000);
    expect(calls).toHaveLength(1);
    expect(a.content).toEqual(doc('mine more'));
  });

  it('conflict → "Keep mine" overwrites with their version number', async () => {
    const { a, calls } = setup();
    a.change(doc('mine'));
    await vi.advanceTimersByTimeAsync(1000);
    calls[0]!.resolve({ kind: 'conflict', current: { version: 4, description: doc('theirs') } });
    await flushPromises();
    void a.overwrite();
    expect(calls[1]).toMatchObject({ body: doc('mine'), version: 4 });
    calls[1]!.resolve(ok(5, doc('mine')));
    await flushPromises();
    expect(a.getSnapshot()).toMatchObject({ status: 'saved', draft: null, theirs: null });
  });

  it('conflict → "Load their version" discards my text and resets the editor', async () => {
    const { a, calls } = setup();
    a.change(doc('mine'));
    await vi.advanceTimersByTimeAsync(1000);
    calls[0]!.resolve({ kind: 'conflict', current: { version: 4, description: doc('theirs') } });
    await flushPromises();
    const signal = a.getSnapshot().resetSignal;
    a.reload();
    expect(a.getSnapshot()).toMatchObject({ status: 'idle', draft: null, theirs: null });
    expect(a.getSnapshot().resetSignal).toBe(signal + 1);
    expect(a.content).toEqual(doc('theirs'));
    expect(a.version).toBe(4);
  });

  it('realtime: a remote description change while I type raises the conflict at once', () => {
    const { a, save } = setup();
    a.change(doc('mine'));
    a.serverChanged({ version: 2, description: doc('theirs') });
    expect(a.getSnapshot().status).toBe('conflict');
    vi.advanceTimersByTime(5000);
    expect(save).not.toHaveBeenCalled();
  });

  it('realtime: remote changes apply silently when I am not editing; same text clears my draft', () => {
    const { a } = setup();
    a.serverChanged({ version: 2, description: doc('theirs') });
    expect(a.getSnapshot().status).toBe('idle');
    expect(a.content).toEqual(doc('theirs'));
    // The editor is reset to show it even if it has focus (nothing of mine is lost).
    expect(a.getSnapshot().resetSignal).toBe(1);
    a.change(doc('same'));
    a.serverChanged({ version: 3, description: doc('same') });
    expect(a.getSnapshot()).toMatchObject({ status: 'saved', draft: null });
    // Stale and unrelated updates only move the version forward.
    a.serverChanged({ version: 1, description: doc('ancient') });
    a.serverChanged({ version: 7, description: doc('same') });
    expect(a.version).toBe(7);
    expect(a.content).toEqual(doc('same'));
  });

  it('errors keep the text and can be retried', async () => {
    const { a, calls } = setup();
    a.change(doc('mine'));
    await vi.advanceTimersByTimeAsync(1000);
    calls[0]!.resolve({ kind: 'error', message: 'offline' });
    await flushPromises();
    expect(a.getSnapshot()).toMatchObject({
      status: 'error',
      error: 'offline',
      draft: doc('mine'),
    });
    void a.retry();
    calls[1]!.resolve(ok(2, doc('mine')));
    await flushPromises();
    expect(a.getSnapshot().status).toBe('saved');
  });

  it('notifies subscribers', () => {
    const { a } = setup();
    const listener = vi.fn();
    const off = a.subscribe(listener);
    a.change(doc('x'));
    expect(listener).toHaveBeenCalled();
    off();
    listener.mockClear();
    a.change(doc('y'));
    expect(listener).not.toHaveBeenCalled();
    a.dispose();
  });
});
