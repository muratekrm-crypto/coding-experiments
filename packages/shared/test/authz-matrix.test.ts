import { describe, expect, it } from 'vitest';
import { AUTHZ_MATRIX, MATRIX_ROLES, can, roleLabel } from '../src/authz';

describe('authorization matrix (roles × resources × actions)', () => {
  for (const scenario of AUTHZ_MATRIX) {
    describe(`${scenario.id} — ${scenario.resourceName}: ${scenario.description}`, () => {
      MATRIX_ROLES.forEach((role, i) => {
        const expected = scenario.expected[i];
        it(`${roleLabel(role)} ${expected ? 'may' : 'may not'} ${scenario.action}`, () => {
          const decision = can({ userId: 'u', role }, scenario.action, scenario.resource);
          expect(decision.allowed).toBe(expected);
        });
      });
    });
  }

  it('covers every required resource × action pair', () => {
    const required = [
      'Organization',
      'Team',
      'Project',
      'Issue',
      'Document',
      'Channel',
      'API Key',
      'Webhook',
      'Automation',
      'Member management',
    ];
    const actions = ['read', 'create', 'update', 'delete', 'administer'];
    for (const r of required) {
      for (const a of actions) {
        const covered = AUTHZ_MATRIX.some(
          (s) =>
            s.resourceName === r && (s.action === a || (a === 'create' && s.action === 'comment')),
        );
        if (r === 'Organization' && a === 'create') continue; // creating an org is a user-level action
        expect(covered, `${r}/${a}`).toBe(true);
      }
    }
  });
});
