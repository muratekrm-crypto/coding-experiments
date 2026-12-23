/** Puts pictures of the same size on one contact sheet, each with a small label above it. */
import { execFile, execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';

const run = promisify(execFile);

/** About as wide as anybody can look at in one piece. */
const WIDTH = 1920;
const GAP = 8;
const LABEL = 26;
const PAPER = '0x1d1b1a';
const INK = '0xede0c2';

/**
 * @param {{ file: string, label: string }[]} pictures in reading order
 * @param {{ out: string, size: [number, number], columns?: number }} options `size` in real pixels
 */
export async function contactSheet(pictures, { out, size, columns }) {
  const across = Math.min(columns ?? Math.ceil(Math.sqrt(pictures.length)), pictures.length);
  const down = Math.ceil(pictures.length / across);
  const width = Math.min(size[0], Math.floor((WIDTH - GAP * (across + 1)) / across));
  const height = Math.round((size[1] * width) / size[0]);
  const font = execFileSync('fc-match', ['-f', '%{file}', 'DejaVu Sans'], { encoding: 'utf8' });
  // Texts go through files, because the filter language gives many characters a meaning.
  const notes = mkdtempSync(join(tmpdir(), 'gan-sheet-'));
  try {
    const inputs = [];
    const steps = pictures.map(({ file, label }, i) => {
      const note = join(notes, `${i}.txt`);
      writeFileSync(note, label);
      inputs.push('-i', file);
      return `[${i}:v]scale=${width}:${height}:flags=area,pad=${width}:${height + LABEL}:0:${LABEL}:color=${PAPER},`
        + `drawtext=fontfile=${font}:textfile=${note}:expansion=none:fontsize=15:fontcolor=${INK}:x=4:y=6,setsar=1[p${i}]`;
    });
    const all = pictures.map((_, i) => `[p${i}]`).join('');
    const filter = [...steps,
      `${all}concat=n=${pictures.length}:v=1:a=0,tile=${across}x${down}:margin=${GAP}:padding=${GAP}:color=${PAPER}`].join(';');
    await run('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...inputs,
      '-filter_complex', filter, '-frames:v', '1', '-update', '1', out]);
  } finally {
    rmSync(notes, { recursive: true, force: true });
  }
}
