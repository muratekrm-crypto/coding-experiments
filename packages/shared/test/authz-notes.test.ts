import { describe, expect, it } from 'vitest';
import { AUTHZ_NOTES, can } from '../src/authz';

describe('authorization doc notes agree with the policy', () => {
  for (const note of AUTHZ_NOTES) {
    describe(note.text[0]!.slice(0, 60), () => {
      for (const [role, action, resource, allowed] of note.claims) {
        it(`${role} ${allowed ? 'may' : 'may not'} ${action} ${resource.kind}`, () => {
          expect(can({ userId: 'u', role }, action, resource).allowed).toBe(allowed);
        });
      }
    });
  }

  it('documents the corrected guest / viewer rules (regression)', () => {
    const text = AUTHZ_NOTES.flatMap((n) => n.text).join(' ');
    // Guests can list members (emails hidden); viewers can create dashboards / saved views and join.
    expect(text).not.toMatch(/cannot browse the\s+member directory/);
    expect(text).not.toMatch(/no create\/update\/delete/);
    expect(text).toMatch(/dashboards\s+and saved views/);
    expect(text).toMatch(/join public teams, spaces and channels/);
  });
});
