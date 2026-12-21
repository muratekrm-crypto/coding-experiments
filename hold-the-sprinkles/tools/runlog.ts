// The run log out of a shift file. A playtester sends back either the run log
// (the Time Clock's "Export the run log": a CSV file) or the whole shift (the
// break card's "Export this shift": a JSON file, which carries the run log
// too, checked by its own sum). This prints the second as the first, so either
// can be read the same way.
//
//   node tools/runlog.ts <shift file.json> [out.csv]
//
// Nothing is sent anywhere; it reads the file and writes the CSV.

import { readFileSync, writeFileSync } from 'node:fs';
import { RunLog } from '../src/app/runlog.ts';
import { damage, fromFile } from '../src/app/save.ts';

/** The run log of an exported shift file, as the Time Clock's export would give it. Throws on a file that is not a shift of this game. */
export function csvFromShiftFile(text: string): string {
  const rec = fromFile(text);
  const bad = damage(rec);
  if (bad) throw new Error(`the shift file is damaged (${bad})`);
  return RunLog.parse(rec.log, rec.tick).csv();
}

if (typeof process !== 'undefined' && import.meta.url === `file://${process.argv[1]}`) {
  const [input, output] = process.argv.slice(2);
  if (!input) {
    console.error('usage: node tools/runlog.ts <shift file.json> [out.csv]');
    process.exit(2);
  }
  const csv = csvFromShiftFile(readFileSync(input, 'utf8'));
  if (output) writeFileSync(output, csv);
  else process.stdout.write(csv);
}
