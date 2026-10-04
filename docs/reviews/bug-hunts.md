# Bug hunts

Five deliberate bug-hunting rounds, each with a different technique, so they find different kinds
of defects. Every bug found gets a root-cause fix and a regression test; the tools themselves stay
in the test suite so the same class of bug cannot come back unnoticed.

## Round 1 — API conformance and fuzzing

**Technique.** `test/http/conformance.test.ts` drives every org-scoped operation of the OpenAPI
document with degenerate input (empty PATCH, malformed path ids, unknown body fields, malformed
JSON, wrong content type). `test/http/fuzz.test.ts` generates request bodies from each operation's
JSON schema — ids drawn from real resources of a fully seeded organization, lengths and numbers at
their limits, hostile strings — and query strings for every read operation (hostile cursors), and
requires a 2xx/4xx for every request. The fuzzer was validated by injecting a crash (found with a
replayable body).

**Results.** 8,100 fuzzed requests over 135 operations and the conformance probes.

| Bug                                                                                  | Fix                                                   | Regression test                                     |
| ------------------------------------------------------------------------------------ | ----------------------------------------------------- | --------------------------------------------------- |
| `PATCH {}` answered 500 on organizations, labels, custom fields (empty `UPDATE SET`) | Every partial-update body requires a field (400)      | conformance scanner                                 |
| Same input was a silent 200 write on teams, states, templates, projects, milestones  | Same; two settings forms skip no-op saves             | conformance scanner; workflow editor component test |
| Text limits (names, titles, bodies) invisible in OpenAPI (transform/pipe)            | `.meta({ minLength, maxLength })` on the text helpers | OpenAPI snapshot                                    |
| Unbounded reference-data lists (teams, labels, spaces, …)                            | Creation quotas under a scope lock                    | `test/http/quotas.test.ts` (incl. concurrency)      |

## Round 2 — data integrity audit

**Technique.** `test/helpers/integrity.ts` checks every single-column foreign key between two
tenant tables for cross-tenant references (discovered from the PostgreSQL catalog, so new tables
are covered automatically) and domain invariants the schema cannot express (issue state/team,
milestone/project, team labels, issue counter, acyclic issue and page trees, page parents in the
same space, thread replies in their root's channel, scoped memberships ⊆ organization membership,
every live organization has an owner). It runs after the fuzzer, after the cross-tenant scanner,
after a mixed workload (member removal, team move, label and project deletion) and on the large
seed. A test plants violations to prove detection.

**Results.** No violations (large seed: 0 in 0.7 s; all workloads: 0).

## Round 3 — concurrency

**Technique.** Existing suites already race the obvious paths (numbering, board positions,
re-parenting cycles, dependency graphs, versioned edits, DM convergence, quotas). This round
targets **delete-versus-reference** races: a label, workflow state, project, milestone, custom
field, page or channel is deleted/archived while another request attaches something to it
(`test/concurrency/delete-races.test.ts`, 30 rounds each in exploration, outcome distribution
recorded with `RACE_DEBUG=1`), followed by the integrity audit. Outcomes that never varied were
re-run sequentially to tell timing from logic.

| Bug                                                                                                                            | Fix                                                                                                   | Regression test                                                                  |
| ------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| An issue could be created in a team archived while the request was in flight (the archived check ran before the team row lock) | The numbering `UPDATE` (which holds the team row lock) refuses archived teams, so the check is atomic | Deterministic: archive held uncommitted, create blocks on the lock, commit → 422 |
| An archived issue could be made a parent (create and update), unlike archived parent pages                                     | `assertParent` rejects archived parents (422 `archived`)                                              | Same file                                                                        |
| (Caught during the fix) share-locking the parent row deadlocked opposite re-parentings (409 instead of 400)                    | No lock: a concurrent archive yields "attached, then archived", a valid state                         | Existing cycle race test, run 5×                                                 |

The integrity audit gained "issue created after its team was archived". No 5xx in any race
(foreign-key errors under races are mapped centrally to 4xx).

## Round 4 — UI exploration

_Pending._

## Round 5 — realtime and multi-user

**Technique.** Enumerated every operation that changes _who may read a room's content_ — by room
kind (`org`, `team`, `project`, `issue`, `channel`, `doc`, `space`, `user`) — and checked that each
triggers an immediate re-authorization of live subscriptions instead of waiting for the periodic
revalidation (5 minutes). Membership changes (org, team, space, channel, project), visibility
changes (team, space, channel), document moves between spaces and project team links were
already covered (`test/realtime/revocation.test.ts`, the security realtime scanner). Content
**moves** were not.

| Bug                                                                                                                                                           | Fix                                                                                                                      | Regression test                                             |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------- |
| An issue moved into a private team stayed subscribed for readers of the old team: they kept receiving its events (title edits, comments…) for up to 5 minutes | New control message `revalidate_room` (re-checks every subscriber of one room on every instance); sent after a team move | `test/realtime/revocation-moves.test.ts`; parser unit tests |
