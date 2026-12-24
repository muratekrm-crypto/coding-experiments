/** A game in a file that nobody reads by accident: squeezed, and wrapped in lines. It isn't a secret, only a closed lid. */
import { gunzipSync, gzipSync } from 'node:zlib';

const LID = 'good as new, a game in progress. To play on: node tools/shop/play.ts <this file> "help"\n';

export const pack = (text: string): string =>
  LID + gzipSync(text).toString('base64').replace(/.{1,120}/g, '$&\n');

export function unpack(packed: string): string {
  if (!packed.startsWith(LID.slice(0, 11))) throw new Error('This is not a saved shop');
  return gunzipSync(Buffer.from(packed.slice(packed.indexOf('\n') + 1), 'base64')).toString();
}
