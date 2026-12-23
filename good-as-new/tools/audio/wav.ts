/** WAV files, 16 bit, any number of channels. */
import { readFileSync, writeFileSync } from 'node:fs';

export interface Sound {
  rate: number;
  channels: Float32Array[];
}

export function writeWav(path: string, { rate, channels }: Sound): void {
  const count = channels.length;
  const length = channels[0]?.length ?? 0;
  const data = Buffer.alloc(44 + length * count * 2);
  data.write('RIFF', 0);
  data.writeUInt32LE(36 + length * count * 2, 4);
  data.write('WAVEfmt ', 8);
  data.writeUInt32LE(16, 16);
  data.writeUInt16LE(1, 20);
  data.writeUInt16LE(count, 22);
  data.writeUInt32LE(rate, 24);
  data.writeUInt32LE(rate * count * 2, 28);
  data.writeUInt16LE(count * 2, 32);
  data.writeUInt16LE(16, 34);
  data.write('data', 36);
  data.writeUInt32LE(length * count * 2, 40);
  let at = 44;
  for (let i = 0; i < length; i++) {
    for (const channel of channels) {
      const x = Math.max(-1, Math.min(1, channel[i]!));
      data.writeInt16LE(Math.round(x * 32767), at);
      at += 2;
    }
  }
  writeFileSync(path, data);
}

export function readWav(path: string): Sound {
  const data = readFileSync(path);
  if (data.toString('latin1', 0, 4) !== 'RIFF') throw new Error(`${path} is not a WAV file`);
  let at = 12;
  let count = 1;
  let rate = 48000;
  while (at + 8 <= data.length) {
    const id = data.toString('latin1', at, at + 4);
    const size = data.readUInt32LE(at + 4);
    if (id === 'fmt ') {
      if (data.readUInt16LE(at + 8) !== 1 || data.readUInt16LE(at + 22) !== 16) {
        throw new Error(`${path}: only plain 16 bit files`);
      }
      count = data.readUInt16LE(at + 10);
      rate = data.readUInt32LE(at + 12);
    } else if (id === 'data') {
      const length = Math.floor(Math.min(size, data.length - at - 8) / 2 / count);
      const channels = Array.from({ length: count }, () => new Float32Array(length));
      for (let i = 0; i < length; i++) {
        for (let c = 0; c < count; c++) channels[c]![i] = data.readInt16LE(at + 8 + (i * count + c) * 2) / 32768;
      }
      return { rate, channels };
    }
    at += 8 + size + (size & 1);
  }
  throw new Error(`${path} holds no sound`);
}
