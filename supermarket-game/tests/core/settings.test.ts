import { describe, expect, it, vi } from 'vitest';
import { createSettings, DEFAULT_SETTINGS } from '../../src/settings';

/** Stands in for the storage of a browser. */
function memory(kept: Record<string, string> = {}) {
  return { getItem: (key: string) => kept[key] ?? null, setItem: (key: string, text: string) => void (kept[key] = text), kept };
}

describe('settings', () => {
  it('are kept, but only where they differ from the usual ones', () => {
    const storage = memory();
    const settings = createSettings(storage);
    expect(settings.get('fieldOfView')).toBe(58);
    settings.set('fieldOfView', 70);
    settings.set('captions', true);
    settings.set('captions', false);
    expect(Object.values(storage.kept).map((text) => JSON.parse(text))).toEqual([{ fieldOfView: 70 }]);
    expect(createSettings(storage).get('fieldOfView')).toBe(70);
  });

  it('tell whoever watches, at once and after every change', () => {
    const settings = createSettings(null);
    const listener = vi.fn();
    const stop = settings.watch('volume', listener);
    settings.set('volume', 0.2);
    settings.set('volumeMusic', 0);
    stop();
    settings.set('volume', 1);
    expect(listener.mock.calls).toEqual([[DEFAULT_SETTINGS.volume], [0.2]]);
  });

  it.each(['', '[]', 'null', '{"textSize":"big","colour":1,"keys":null,"captions":true}', '{"textSize"'])('begin well from damaged notes: %s', (text) => {
    const settings = createSettings(memory({ 'small-change/settings': text }));
    expect(settings.get('textSize')).toBe(1);
    expect(settings.get('keys')).toEqual({});
  });

  it('hold for this visit when the browser refuses to keep them', () => {
    const refuse = () => {
      throw new DOMException('no', 'SecurityError');
    };
    const settings = createSettings({ getItem: refuse, setItem: refuse });
    settings.set('lessMotion', true);
    expect(settings.get('lessMotion')).toBe(true);
  });

  describe('without localStorage, beside the shops', () => {
    /** Stands in for IndexedDB. It answers when it is let. */
    function slowPlace(kept: Record<string, string> = {}) {
      let open: () => void = () => undefined;
      const opened = new Promise<void>((resolve) => (open = resolve));
      const place = { read: async (id: string) => kept[id] ?? null, write: async (id: string, text: string) => void (kept[id] = text) };
      return { kept, open: () => (open(), new Promise((resolve) => setTimeout(resolve))), get: () => opened.then(() => place) };
    }

    it('come back after a reload, and whoever watches hears of it', async () => {
      const first = slowPlace();
      const before = createSettings(null, first.get);
      before.set('textSize', 1.3);
      before.set('keys', { crouch: 'KeyX' });
      await first.open();
      const again = slowPlace(first.kept);
      const after = createSettings(null, again.get);
      const heard: number[] = [];
      after.watch('textSize', (size) => heard.push(size));
      await again.open();
      await after.ready;
      expect(heard).toEqual([1, 1.3]);
      expect(after.get('keys')).toEqual({ crouch: 'KeyX' });
    });

    it('leave alone what was chosen meanwhile', async () => {
      const place = slowPlace({ settings: '{"textSize":1.5,"volume":0.1,"captions":true}' });
      const settings = createSettings(null, place.get);
      settings.set('volume', 0.5);
      settings.set('captions', false);
      await place.open();
      await settings.ready;
      expect([settings.get('volume'), settings.get('captions'), settings.get('textSize')]).toEqual([0.5, false, 1.5]);
      await new Promise((resolve) => setTimeout(resolve));
      expect(JSON.parse(place.kept['settings'] ?? '')).toEqual({ textSize: 1.5, volume: 0.5 });
    });

    it('are not asked for where the quick place knows them, but written there too', async () => {
      const place = slowPlace({ settings: '{"volume":0.1}' });
      const settings = createSettings(memory({ 'small-change/settings': '{"volume":0.7}' }), place.get);
      settings.set('fieldOfView', 80);
      await place.open();
      await settings.ready;
      expect(settings.get('volume')).toBe(0.7);
      expect(JSON.parse(place.kept['settings'] ?? '')).toEqual({ volume: 0.7, fieldOfView: 80 });
    });

    it('are safe before anybody leaves, even the last of many in a row', async () => {
      const [begun, kept]: [string[], string[]] = [[], []];
      let finish: () => void = () => undefined;
      const slow = new Promise<void>((resolve) => (finish = resolve));
      const settings = createSettings(null, async () => ({ read: async () => null, write: (_, text) => (begun.push(text), slow.then(() => void kept.push(text))) }));
      await settings.ready;
      for (const volume of [0.1, 0.2, 0.3]) settings.set('volume', volume);
      await Promise.resolve();
      expect(begun).toHaveLength(1);
      let isSafe = false;
      const all = settings.kept().then(() => (isSafe = true));
      // At once: a page that is going away has no other turn.
      expect(JSON.parse(begun.at(-1) ?? '')).toEqual({ volume: 0.3 });
      await new Promise((resolve) => setTimeout(resolve));
      expect(isSafe).toBe(false);
      finish();
      await all;
      expect(JSON.parse(kept.at(-1) ?? '')).toEqual({ volume: 0.3 });
    });

    it('do not matter where even that place is refused', async () => {
      const settings = createSettings(null, () => Promise.reject(new Error('no')));
      settings.set('volume', 0.3);
      await settings.ready;
      expect(settings.get('volume')).toBe(0.3);
    });
  });
});
