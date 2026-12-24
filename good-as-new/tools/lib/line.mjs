/** What somebody types who plays by hand: `to 640 360; press; by 40 0 in 0.5; release; look`. */

const KEYS = {
  space: 'Space', shift: 'ShiftLeft', ctrl: 'ControlLeft', control: 'ControlLeft', alt: 'AltLeft', esc: 'Escape', escape: 'Escape',
  enter: 'Enter', return: 'Enter', tab: 'Tab', backspace: 'Backspace', up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight',
};
const BUTTONS = ['left', 'right', 'middle'];

export class LineError extends Error {}

/** `w` as `KeyW`, `1` as `Digit1`, `esc` as `Escape`. What the browser itself calls a key stays as it is. */
export function keyOf(word) {
  const small = word?.toLowerCase() ?? '';
  if (/^[a-z]$/.test(small)) return `Key${small.toUpperCase()}`;
  if (/^\d$/.test(small)) return `Digit${small}`;
  const known = KEYS[small] ?? (/^(Key[A-Z]|Digit\d|F\d\d?|[A-Z][a-z]+([A-Z][a-z]+)*)$/.test(word ?? '') ? word : undefined);
  if (known === undefined) throw new LineError(`"${word ?? ''}" is no key. Say w, 1, space, shift, esc, enter, tab, up …`);
  return known;
}

/** Numbers without a word before them, words, and what follows `in`: `drag 1 2 3 4 in 0.8`. */
function parts(words) {
  const at = words.indexOf('in');
  const seconds = at < 0 ? undefined : Number(words[at + 1]);
  if (seconds !== undefined && !(seconds > 0 && seconds <= 60)) throw new LineError(`"in ${words[at + 1] ?? ''}": how many seconds?`);
  const rest = at < 0 ? words : words.toSpliced(at, 2);
  return { numbers: rest.filter((word) => /^[+-]?[\d.]+$/.test(word)).map(Number), words: rest.filter((word) => !/^[+-]?[\d.]+$/.test(word)), seconds };
}

/**
 * A line as steps for the helpers of `player.mjs`. The whole line is read before anything of it is
 * done, so a slip of the tongue at its end doesn't leave half a line in the game.
 */
export function readLine(line, [width, height]) {
  const place = ([x, y], what) => {
    if (x === undefined || y === undefined) throw new LineError(`${what}: where? In pixels from the upper left corner, for example: ${what} ${width / 2} ${height / 2}`);
    if (x < 0 || y < 0 || x >= width || y >= height) throw new LineError(`${x} ${y} isn't in the window, which is ${width} by ${height}`);
    return [x, y];
  };
  const most = (numbers, n, what) => {
    if (numbers.length > n) throw new LineError(`${what}: that is more than I can use`);
  };
  const button = (words, what) => {
    const other = words.find((word) => !BUTTONS.includes(word));
    if (other !== undefined) throw new LineError(`${what} what? "${other}" is no mouse button: left, right or middle`);
    return words[0] ?? 'left';
  };

  const steps = [];
  for (const text of line.split(/[;\n]/).map((one) => one.trim()).filter(Boolean)) {
    const [said, ...rest] = text.split(/\s+/);
    const what = said.toLowerCase();
    const { numbers, words, seconds } = parts(rest);
    switch (what) {
      case 'to':
        most(numbers, 2, what);
        steps.push({ what, place: place(numbers, what), seconds: seconds ?? 0.35 });
        break;
      case 'by': {
        const [dx, dy] = numbers;
        if (dx === undefined || dy === undefined) throw new LineError('by: how far? To the right and down, for example: by -120 0');
        most(numbers, 2, what);
        steps.push({ what, dx, dy, seconds: seconds ?? 0.35 });
        break;
      }
      case 'click':
        most(numbers, 2, what);
        steps.push({ what, place: numbers.length === 0 ? null : place(numbers, what), button: button(words, what) });
        break;
      case 'press': case 'release':
        most(numbers, 0, what);
        steps.push({ what, button: button(words, what) });
        break;
      case 'drag': {
        const points = Array.from({ length: Math.ceil(numbers.length / 2) }, (_, i) => place(numbers.slice(2 * i, 2 * i + 2), what));
        if (points.length < 2) throw new LineError('drag: from where to where? For example: drag 300 200 500 200 in 0.8');
        steps.push({ what, points, seconds: seconds ?? 0.6, button: button(words, what) });
        break;
      }
      case 'key': steps.push({ what, key: keyOf(rest[0]), seconds: Number(rest[1] ?? seconds ?? 0.08) }); break;
      case 'hold': case 'let': steps.push({ what, key: keyOf(rest[0]) }); break;
      case 'type': steps.push({ what, text: text.slice(said.length + 1) }); break;
      case 'wheel': steps.push({ what, notches: numbers[0] ?? 1 }); break;
      case 'wait': steps.push({ what, seconds: numbers[0] ?? seconds ?? 1 }); break;
      case 'look': case 'shot': steps.push({ what: 'look', name: words[0] ?? null }); break;
      case 'strip': steps.push({ what, n: Math.min(24, Math.max(2, Math.round(numbers[0] ?? 8))), every: numbers[1] ?? 0.25 }); break;
      case 'hear': case 'again': case 'blind': steps.push({ what }); break;
      default: throw new LineError(`"${said}" is nothing I can do. to, by, click, press, release, drag, key, hold, let, type, wheel, wait, look, strip, hear, again, blind`);
    }
    const last = steps.at(-1);
    if (last.seconds !== undefined && !(last.seconds >= 0 && last.seconds <= 60)) throw new LineError(`${text}: for how many seconds? At most 60 at a time`);
  }
  return steps;
}
