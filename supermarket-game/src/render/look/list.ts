/** All looks, one line each. The first one is the usual one. */
import { base } from './base/base';
import { enamel } from './enamel/enamel';
import type { Look } from './look';
import { model } from './model/model';
import { print } from './print/print';

export const looks: Look[] = [
  enamel,
  base,
  print,
  model,
];
