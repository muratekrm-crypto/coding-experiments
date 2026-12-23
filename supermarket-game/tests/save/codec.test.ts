import { afterEach, describe, expect, it, vi } from 'vitest';
import { createRng, int, pick } from '../../src/shared/rng';
import { hashState } from '../../src/sim/kernel';
import type { WorldState } from '../../src/sim/types';
import { decode, encode, encodeNow, readHeader, SaveError } from '../../src/save/codec';
import { toHeader } from '../../src/save/header';
import { presets, startPreset, type PresetName } from '../../src/test/presets';
import { headerFor } from './helpers';

afterEach(() => void vi.unstubAllGlobals());

const PICTURE = `data:image/jpeg;base64,${'/9j/4AAQ'.repeat(1500)}`;

describe('a saved shop', () => {
  it.each(Object.keys(presets) as PresetName[])('comes back as it was: %s', async (name) => {
    const { state } = startPreset(name);
    const header = headerFor(state, { picture: PICTURE });
    for (const text of [await encode(header, JSON.stringify(state)), encodeNow(header, JSON.stringify(state))]) {
      const back = await decode(text);
      expect(hashState(back.state as unknown as WorldState)).toBe(hashState(state));
      // Also the order of everything: the simulation walks through it.
      expect(JSON.stringify(back.state)).toBe(JSON.stringify(state));
      expect(back.header).toEqual(header);
    }
  });

  it('shows its header without its body', async () => {
    const { state } = startPreset('week2');
    const header = headerFor(state, { name: 'Möwe & Söhne, ƒ', picture: PICTURE });
    const text = await encode(header, JSON.stringify(state));
    const front = text.slice(0, text.lastIndexOf('.') + 1);
    expect(readHeader(front)).toEqual(header);
    expect(header).toMatchObject({ day: 12, season: 'spring', money: state.money.cash, played: 0, version: state.version });
    expect(text).toMatch(/^[\w.-]+$/);
  });

  it('is kept unpacked where a browser cannot pack', async () => {
    vi.stubGlobal('CompressionStream', undefined);
    const { state } = startPreset('slice');
    const text = await encode(headerFor(state), JSON.stringify(state));
    vi.unstubAllGlobals();
    expect(text).toMatch(/^SC1\.j\./);
    expect((await decode(text)).state).toEqual(state);
  });

  it('is refused, and not opened wrongly, after any of 200 kinds of damage', async () => {
    const { state } = startPreset('week2');
    const json = JSON.stringify(state);
    const whole = [await encode(headerFor(state, { picture: PICTURE }), json), encodeNow(headerFor(state), json)];
    const dice = createRng(7, 'damage');
    const damages: [string, (text: string, at: number) => string][] = [
      ['cut off', (text, at) => text.slice(0, at)],
      ['beginning lost', (text, at) => text.slice(at + 1)],
      ['one character changed', (text, at) => text.slice(0, at) + String.fromCharCode(text.charCodeAt(at) ^ (1 << int(dice, 0, 5))) + text.slice(at + 1)],
      ['one digit changed', (text) => text.replace(/\d(?=\D*$)/, (digit) => String((Number(digit) + 1) % 10))],
      ['one character lost', (text, at) => text.slice(0, at) + text.slice(at + 1)],
      ['a part lost', (text, at) => text.slice(0, at) + text.slice(at + int(dice, 2, 5000))],
      ['a part twice', (text, at) => text.slice(0, at + 50) + text.slice(at)],
      ['zeros in the middle', (text, at) => text.slice(0, at) + '\0'.repeat(64) + text.slice(at + 64)],
      ['two parts exchanged', (text, at) => text.slice(at) + text.slice(0, at)],
      ['nothing left', () => ''],
      ['something else', () => JSON.stringify({ version: 1 })],
      ['the front of a newer one', (text) => text.replace('SC1', 'SC7')],
    ];
    const wrong: string[] = [];
    let done = 0;
    while (done < 200) {
      const text = pick(dice, whole);
      const [name, damage] = damages[done % damages.length]!;
      const damaged = damage(text, int(dice, 1, text.length - 1));
      if (damaged === text) continue;
      done++;
      const error = await decode(damaged).then(() => null, (reason: unknown) => reason);
      if (!(error instanceof SaveError) || error.fault !== 'damaged') wrong.push(`${name}: ${String(error)}`);
      readHeader(damaged);
    }
    expect(wrong).toEqual([]);
  });
});

describe('a header from elsewhere', () => {
  const header = headerFor(startPreset('day1').state);

  it('is checked before it is shown', () => {
    expect(toHeader(header)).toEqual(header);
    expect(toHeader({ ...header, shop: '../settings' })).toBeNull();
    expect(toHeader({ ...header, day: 'Monday' })).toBeNull();
    expect(toHeader('SC1')).toBeNull();
    expect(toHeader({ ...header, picture: 'https://example.com/x.jpg', season: 'monsoon', why: 'fun', stamps: 'many' })).toEqual(header);
  });

  it('may know more or less than this build', () => {
    const { lamps: _, stamps: __, ...old } = { ...header, weather: 'rain' };
    expect(toHeader(old)).toEqual(header);
  });
});
