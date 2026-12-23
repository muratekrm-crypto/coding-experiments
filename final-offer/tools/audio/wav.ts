import { writeFileSync } from 'node:fs'

/** Writes 16-bit PCM, one array per channel. */
export function writeWav(path: string, channels: ArrayLike<number>[], rate: number): void {
  const frames = channels[0]!.length
  const width = channels.length * 2
  const file = Buffer.alloc(44 + frames * width)
  file.write('RIFF', 0)
  file.writeUInt32LE(36 + frames * width, 4)
  file.write('WAVEfmt ', 8)
  file.writeUInt32LE(16, 16)
  file.writeUInt16LE(1, 20)
  file.writeUInt16LE(channels.length, 22)
  file.writeUInt32LE(rate, 24)
  file.writeUInt32LE(rate * width, 28)
  file.writeUInt16LE(width, 32)
  file.writeUInt16LE(16, 34)
  file.write('data', 36)
  file.writeUInt32LE(frames * width, 40)
  for (let i = 0; i < frames; i++) channels.forEach((channel, c) => file.writeInt16LE(Math.round(Math.max(-1, Math.min(1, channel[i]!)) * 32767), 44 + i * width + c * 2))
  writeFileSync(path, file)
}
