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
});
