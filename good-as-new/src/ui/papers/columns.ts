/** A line of somebody's notebook, taken apart into the columns that a tidy person writes in. */
export interface Columns {
  date: string;
  /** Null on a line that is about something else. */
  degrees: string | null;
  sky: string | null;
  text: string;
}

const LINE = /^(\S+ \d+\.\d+\.) (?:([-−]?\d+)°, ([^.]+)\. )?(.+)$/;

/** `page()` in `content/words` writes them. A line that looks different is still shown, all of it. */
export function columns(line: string): Columns {
  const found = LINE.exec(line);
  if (found === null) return { date: '', degrees: null, sky: null, text: line };
  const [, date, degrees, sky, text] = found;
  // No tidy person leaves a number at the end of a line and its unit in the next one.
  const kept = text!.replace(/(\d) (?=(?:min|l)\b)/g, '$1\u00a0');
  return { date: date!, degrees: degrees === undefined ? null : `${degrees.replace('-', '−')}°`, sky: sky ?? null, text: kept };
}

/** The whole page. A date that has just been written isn't written again: the line belongs to the same day. */
export function rowsOf(lines: readonly string[]): Columns[] {
  let last = '';
  return lines.map((line) => {
    const row = columns(line);
    const again = row.date === last;
    last = row.date;
    return again ? { ...row, date: '' } : row;
  });
}
