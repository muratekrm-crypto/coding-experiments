import type { Refusal } from '../commands.ts';
import type { Reason } from '../state.ts';

/** Why it burst, in the driver's words. */
export const WHY: Readonly<Record<Reason, string>> = {
  full: 'One too many. It happens.',
  inhale: 'Shoved while they were full of air.',
  hurry: 'Too fast! Let it settle first.',
  lean: 'Pressed too long. The door gave in.',
  jolt: 'Something shook the bus.',
};

/** What the driver says when a command cannot be done. Empty = says nothing. */
export const NO: Readonly<Record<Refusal, string>> = {
  'not-now': '',
  'hand-full': '',
  'hand-empty': '',
  nobody: '',
  'out-of-reach': 'Wait your turn!',
  'no-such-opening': '',
  'too-empty': 'Empty? We do not drive empty.',
  'not-on-sale': '',
  'too-dear': 'That costs more than we have.',
  'nothing-to-use': '',
  'used-up': 'Only once a trip.',
  'no-such-command': '',
};
