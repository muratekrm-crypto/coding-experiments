/**
 * Renders docs/authorization-matrix.md from packages/shared/src/authz/matrix.ts.
 * Run: pnpm docs:authz   (CI checks the committed file is up to date)
 */
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import {
  AUTHZ_MATRIX,
  AUTHZ_NOTES,
  MATRIX_ROLES,
  can,
  roleLabel,
} from '../packages/shared/src/authz';

const out: string[] = [
  '# Authorization matrix',
  '',
  '> Generated from `packages/shared/src/authz/matrix.ts` by `pnpm docs:authz`. Do not edit by hand.',
  '',
  'Rows are canonical scenarios (a fixed relationship such as "public team, not a team member");',
  'columns are organization roles. ✅ allowed · ❌ denied. Denials that would reveal existence',
  '(non-member, invisible resource) are returned as **404**, other denials as 403/422.',
  'API keys are additionally limited by their scopes.',
  '',
];
const resources = [...new Set(AUTHZ_MATRIX.map((s) => s.resourceName))];
for (const resource of resources) {
  out.push(
    `## ${resource}`,
    '',
    `| Scenario | Action | ${MATRIX_ROLES.map(roleLabel).join(' | ')} |`,
    `|---|---|${MATRIX_ROLES.map(() => ':---:').join('|')}|`,
  );
  for (const s of AUTHZ_MATRIX.filter((x) => x.resourceName === resource)) {
    const cells = MATRIX_ROLES.map((role, i) => {
      const actual = can({ userId: 'u', role }, s.action, s.resource).allowed;
      if (actual !== s.expected[i])
        throw new Error(`Matrix/policy mismatch: ${s.id} for ${roleLabel(role)}`);
      return actual ? '✅' : '❌';
    });
    out.push(`| ${s.description} | ${s.action} | ${cells.join(' | ')} |`);
  }
  out.push('');
}
out.push('## Notes', '');
for (const note of AUTHZ_NOTES) {
  for (const [role, action, resource, expected] of note.claims) {
    if (can({ userId: 'u', role }, action, resource).allowed !== expected)
      throw new Error(
        `Note contradicts the policy (${role} ${action} ${resource.kind}): ${note.text[0]}`,
      );
  }
  out.push(...note.text);
}
out.push('');
writeFileSync(path.resolve(import.meta.dirname, '../docs/authorization-matrix.md'), out.join('\n'));
console.log(`wrote ${AUTHZ_MATRIX.length} scenarios`);
