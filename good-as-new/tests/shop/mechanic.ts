/** Hands that type: a play from `causes.ts`, line by line, and nothing but `do()`. */
import type { Visit } from '../../src/sim/index.ts';
import type { Shop } from '../../tools/shop/shop.ts';
import type { Step } from './causes.ts';

export interface Played { shop: Shop; text: string; problems: string[]; job: Visit }

/** Holds as long as the hand is firm, gives while it slips, and takes what is there in the end. */
export function haggle(shop: Shop): string {
  let told = '';
  for (let i = 0; i < 12 && shop.bench.job?.stage === 'haggle'; i++) {
    told = shop.do(i > 3 ? 'clap on theirs' : /slip|feet (turned|to) the door|shoulders are up/.test(told) ? 'give' : 'hold');
  }
  return told;
}

export function play(shop: Shop, steps: readonly Step[]): Played {
  const problems: string[] = [];
  let text = shop.opening;
  let found = '';
  const id = shop.bench.job!.id;
  for (const { type, reads, find } of steps) {
    const line = type.replaceAll('@', found);
    const told = line === '<haggle>' ? haggle(shop) : shop.do(line);
    text += `\n\n> ${line}\n${told}`;
    if (told.includes('You leave for now') || /scratch your head|don't know how|don't understand|Which |You were with it until|You don't know what/.test(told)) problems.push(`"${line}" got stuck:\n${told}`);
    if (reads !== undefined && !reads.test(told)) problems.push(`"${line}" doesn't show ${reads}:\n${told}`);
    if (find !== undefined) found = told.match(find)?.[1] ?? found;
  }
  return { shop, text, problems, job: shop.bench.game.state.jobs.find((one) => one.id === id)! };
}
