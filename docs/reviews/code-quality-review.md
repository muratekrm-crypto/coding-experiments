# Code quality review

Scope: the whole repository at the end of feature work: dependencies, module size, constants,
escape hatches, duplication and the automated gates that keep these from regressing. Requirement
ids refer to [requirement-traceability.md](../requirement-traceability.md) (QUAL-01 … QUAL-04).

## 1. Automated gates (CI `static` job)

| Gate                                                           | Command                                           | State                                                                                   |
| -------------------------------------------------------------- | ------------------------------------------------- | --------------------------------------------------------------------------------------- |
| Formatting                                                     | `pnpm format:check`                               | Clean                                                                                   |
| Lint (typed rules for the server: floating / misused promises) | `pnpm lint`                                       | 0 warnings (`--max-warnings=0`)                                                         |
| Types                                                          | `pnpm typecheck` (every package **and `e2e/`**)   | Clean. `e2e/` was not typechecked before this review (Playwright only transpiles specs) |
| Import cycles                                                  | `pnpm check:cycles` (madge)                       | None                                                                                    |
| Duplication                                                    | `pnpm check:duplicates` (jscpd, fails above 2.5%) | 1.76%. Added to CI by this review                                                       |
| Unused exports / files                                         | `pnpm check:unused` (knip)                        | Barrel re-exports of the web app remain; cleaned up after the last feature merge        |
| Dependency vulnerabilities                                     | `pnpm audit --prod --audit-level=high`            | No production findings (see [security-review.md](security-review.md) §4)                |

## 2. Escape hatches

| Search                                            | Result                                                                                                                                                                                                                                                                                                                                                            |
| ------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `TODO` / `FIXME` / `HACK`                         | None. The only matches are identifiers such as a `TODO` workflow-state constant in tests                                                                                                                                                                                                                                                                          |
| `@ts-ignore` / `@ts-expect-error` / `@ts-nocheck` | None                                                                                                                                                                                                                                                                                                                                                              |
| Explicit `any`                                    | One: the generic route handler call in `http/route.ts`, behind a commented lint exception. The route's own types are checked at its definition                                                                                                                                                                                                                    |
| Skipped or focused tests                          | None                                                                                                                                                                                                                                                                                                                                                              |
| `eslint-disable` lines (38)                       | 15 `no-control-regex` (stripping or detecting control characters is the point); 13 `react-hooks/exhaustive-deps` and 5 `incompatible-library` (TanStack Virtual is not compiler-safe), each on one line, most with the reason inline; 3 `no-img-element` (avatars, attachments and user images cannot go through Next's optimizer); 2 for the route handler above |

## 3. Dependencies (QUAL-03)

**Inventory.** Production dependencies are deliberately few:

- Server: Fastify and its plugins, Drizzle with `pg`, BullMQ with `ioredis`, `graphql` with
  `dataloader`, `jose`, `@node-rs/argon2`, `undici` (the outbound client behind the SSRF guard),
  `ws`, pino, prom-client, nodemailer, `file-type`, zod, and Tiptap/ProseMirror/Yjs.
- Web: Next.js, React, TanStack Query and Virtual, Radix UI, `cmdk`, `dnd-kit`, Tiptap/Yjs,
  `lucide-react` and `sonner`.

| Question                                 | Finding                                                                                                                                                                                                                                                                                                                                               |
| ---------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Overlapping libraries                    | None that do the same job. Tiptap appears on both server and web on purpose: one rich-text schema, validated on the server and edited on the web. `@floating-ui/dom` sits next to Radix because the Tiptap suggestion popups are not Radix components. Dates use `Intl` and the shared date helpers, so there is no date library; there is no lodash. |
| Deprecated                               | `prom-client` 15 is marked deprecated in favour of `@prometheus-io/client`, which is still 0.x. It is imported only by `lib/metrics.ts`, so the swap stays contained. **Follow-up:** migrate once the successor reaches 1.0.                                                                                                                          |
| Major versions available                 | bullmq 6, ioredis 6, graphql 17, vitest 5, eslint 10, TypeScript 7, `@types/node` 26. Each has breaking changes and needs its own change with the full suites, so none is bundled into this review. The current majors are supported.                                                                                                                 |
| Patch / minor available                  | jsdom, `lucide-react`, Playwright. Batched with the final verification so they don't collide with work in progress.                                                                                                                                                                                                                                   |
| Licences (production tree, 335 packages) | 299 MIT, 14 Apache-2.0, 12 ISC, 5 BSD-3-Clause, 1 MIT-0, 1 0BSD. 1 CC-BY-4.0: `caniuse-lite` (browser support data). 2 LGPL-3.0: `libvips` binaries via `sharp`, Next.js's optional image optimizer, dynamically linked. No copyleft code is part of what we distribute.                                                                              |

## 4. Large modules (QUAL-04)

Modules over 1,000 lines at the start of the review:

| Module                                                                       |  Lines | Decision                                                                                                                                                                                                                                             |
| ---------------------------------------------------------------------------- | -----: | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `server/modules/organizations/service.ts`                                    |  1,276 | **Split.** Invitations (token and account flows) move to `organizations/invitations.ts`; the file is now 687 lines. The LIKE-escaping helper, imported from here by three modules and copied in a fourth, moves to `lib/sql.ts` with a property test |
| `server/graphql/schema/types.ts`                                             |  1,187 | Keep. It is a declarative type map, so splitting it by domain would scatter the cross-references                                                                                                                                                     |
| `server/modules/documents/service.ts`                                        |  1,143 | Keep for now. It holds one aggregate's tree operations (create, move, archive, restore, delete), which share the tree locks. If it grows, split tree moves and trash into their own module                                                           |
| `web/lib/api/issues.ts`                                                      |  1,072 | Split later, when no parallel work is touching it: cache and realtime helpers vs. mutations                                                                                                                                                          |
| `db/seed/index.ts`                                                           |  1,059 | Keep. It is a one-file data generator script                                                                                                                                                                                                         |
| `web/lib/api/projects.ts`, `web/components/issues/actions/issue-actions.tsx` | ~1,030 | Same as `issues.ts`: they were being changed in parallel during the review                                                                                                                                                                           |

## 5. Magic numbers (QUAL-04)

An AST scan (numeric literals that are not part of a named constant, a schema bound or an HTTP
status) found 146 literals in 63 server and shared files.

Named, because they were repeated or meant something:

- `DAY_MS` and the accepted year range in the shared date utilities (seven copies of
  `86_400_000`);
- the OAuth provider timeout (five copies);
- the varchar limit for values stored from inbound integrations;
- the sort rank of "no priority";
- the gateway's invalid-message window and its Redis startup wait.

Accepted as literals, each explained where it appears:

- bit masks in the IP-range checks of `lib/ssrf.ts`;
- latency histogram buckets;
- the ranking weights inside the documented search scoring helpers;
- truncation lengths next to the column they fit.

## 6. Duplication

jscpd reports 1.76% duplicated lines. The largest clones flagged during the reviews were removed:

- three chart components, now one weekly line chart;
- member-list paging, shared between teams and spaces;
- `escapeLike`;
- the E2E session helpers.

What remains is mostly test setup and parallel route declarations. The CI threshold of 2.5% keeps
it from growing unnoticed.
