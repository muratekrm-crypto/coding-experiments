/** Another key for something: who has it, and what is swapped. */
import { describe, expect, it } from 'vitest';
import { ACTIONS, actionsNow, readBindings, rebind, whoHas } from '../../src/game/input/actions';

describe('another key', () => {
  it('is known to be taken, and by what, before anything is changed', () => {
    expect(whoHas('KeyV', 'crouch', {})).toBe('glasses');
    expect(whoHas('KeyC', 'crouch', {})).toBeNull();
    expect(whoHas('KeyX', 'crouch', { glasses: 'KeyX' })).toBe('glasses');
    expect(whoHas('KeyV', 'crouch', { glasses: 'KeyX' })).toBeNull();
  });

  it('may be one that counts only behind the counter, and one that is kept for later', () => {
    expect(whoHas('Digit5', 'crouch', {})).toBeNull();
    expect(whoHas('Digit5', 'money_1', {})).toBe('money_5');
    expect(whoHas('KeyB', 'crouch', {})).toBeNull();
  });

  it('changes places with the old one, and back again', () => {
    const swapped = rebind({}, 'crouch', 'KeyV', 'glasses');
    expect(swapped).toEqual({ crouch: 'KeyV', glasses: 'KeyC' });
    const { actionsOf, codeOf } = readBindings(swapped);
    expect([actionsOf('KeyV'), actionsOf('KeyC'), codeOf('glasses')]).toEqual([['crouch'], ['glasses'], 'KeyC']);
    // What is as it always was is not kept.
    expect(rebind(swapped, 'crouch', 'KeyC', 'glasses')).toEqual({});
  });

  it('is taken from the other one if there is none to give for it', () => {
    const without = rebind({}, 'crouch', '');
    expect(without).toEqual({ crouch: '' });
    expect(rebind(without, 'crouch', 'KeyV', 'glasses')).toEqual({ crouch: 'KeyV', glasses: '' });
  });

  it('leaves every other thing its key', () => {
    for (const action of actionsNow) {
      const { codeOf } = readBindings(rebind({}, action, 'F9'));
      for (const other of actionsNow) expect(codeOf(other)).toBe(other === action ? 'F9' : ACTIONS[other].key);
    }
  });
});
