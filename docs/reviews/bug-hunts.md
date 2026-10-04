# Bug hunts

Five bug-hunting rounds with the focus the brief assigns to each: (1) plausible failure scenarios
drawn from the actual implementation, (2) authorization and tenancy, (3) concurrency, (4) frontend
state synchronization, (5) destructive actions. Every confirmed defect gets a root-cause fix and a
regression test; the tools built for a round stay in the suite so the same class of bug cannot
return unnoticed.

## Round 1 — plausible failure scenarios

Scenarios were derived from the code (what each service assumes about its inputs, its neighbours
and time) and exercised against the running API, either with a new regression test or with a
throw-away probe whose outcome is recorded below. Tools built for the round:
`test/http/conformance.test.ts` (degenerate input on every org-scoped operation),
`test/http/fuzz.test.ts` (schema-driven request bodies and query strings for every operation;
8,100 requests, validated by injecting a crash), `test/integrity/invariants.test.ts`.

| #   | Scenario                                                                        | Outcome                                                                                             | Fix / evidence                                                                |
| --- | ------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| 1   | `PATCH {}` on every endpoint                                                    | **Bug**: 500 on organizations, labels, custom fields                                                | Uniform 400 (`hasSomeField`); conformance scanner                             |
| 2   | Same, on the other endpoints                                                    | **Bug**: silent 200 write (version/activity bump) on teams, states, templates, projects, milestones | Same; settings forms skip no-op saves                                         |
| 3   | A script creates 100,000 labels / teams / spaces                                | **Bug**: unbounded sets listed without pagination                                                   | Creation quotas under a scope lock; `test/http/quotas.test.ts`                |
| 4   | A client reads the OpenAPI document to learn field limits                       | **Bug**: names/titles documented as bare strings                                                    | `.meta({ minLength, maxLength })`; OpenAPI snapshot                           |
| 5   | Notification about an issue later moved into a private team                     | **Bug**: inbox, GraphQL and the email digest kept showing title and excerpt                         | Access re-checked on read; `test/notifications/access-loss.test.ts`           |
| 6   | Same for a page whose space became private, and a private channel the user left | **Bug**: same leak                                                                                  | Same fix and test                                                             |
| 7   | Link to `ENG-42` after the team key became `PLAT`                               | **Bug**: 404 (notification links, comments, chat, commits, bookmarks)                               | Identifier aliases (migration 0008); `test/issues/identifier-aliases.test.ts` |
| 8   | Link to an issue after it moved to another team                                 | **Bug**: 404                                                                                        | Same                                                                          |
| 9   | Opening a page through a former identifier                                      | **Bug** (UI): address bar kept the stale identifier                                                 | Canonical `router.replace`; issue page component test                         |
| 10  | API key whose creator was demoted from admin                                    | OK: admin-scoped calls now 403 (key acts as its creator, limited by scopes)                         | Probe                                                                         |
| 11  | API key whose creator left the organization                                     | OK: 401                                                                                             | Probe                                                                         |
| 12  | Identifier typed in lower case (`eng-42`)                                       | OK: resolves                                                                                        | Probe; alias test                                                             |
| 13  | Two password-reset emails, the newer one used first                             | OK: the older token is rejected (410)                                                               | Probe                                                                         |
| 14  | Invitation sent to `Ada@Example.COM`, then to `ada@example.com`                 | OK: normalized, second one 409 "resend instead"                                                     | Probe                                                                         |
| 15  | Recurring issue whose label was deleted and assignee removed from the org       | OK: next instance created without them                                                              | Probe                                                                         |
| 16  | Recent documents / favorites after losing access to the space                   | OK: filtered by readable spaces at read time                                                        | Code review (`listRecent`, `listFavorites`)                                   |
| 17  | Comment on a page deleted a moment earlier                                      | OK: 404                                                                                             | Probe                                                                         |
| 18  | Issue created in an archived team                                               | OK: 422                                                                                             | Probe                                                                         |
| 19  | Malformed ids in every path parameter                                           | OK: 4xx with the error envelope (193 operations)                                                    | Conformance scanner                                                           |
| 20  | Unknown fields incl. `organizationId`, `__proto__` on every write               | OK: rejected                                                                                        | Conformance scanner                                                           |
| 21  | Malformed JSON, form bodies, JSON arrays                                        | OK: 400 / 415                                                                                       | Conformance scanner                                                           |
| 22  | Random but schema-shaped bodies and hostile cursors on every operation          | OK: no 5xx in 8,100 requests                                                                        | Fuzzer                                                                        |
| 23  | Member removed after joining teams, spaces, channels and projects               | OK: all scoped memberships removed                                                                  | Integrity workload test                                                       |
| 24  | Issue moved to another team, label and project deleted                          | OK: no dangling or cross-tenant references                                                          | Integrity workload test                                                       |
| 25  | Webhook endpoint deleted with deliveries pending                                | OK: deliveries cascade; a queued job finds nothing and is a no-op                                   | Code review (`delivery.ts` claim)                                             |
| 26  | Large-seed database checked for cross-tenant references and broken invariants   | OK: 0 violations                                                                                    | Integrity audit on the large seed                                             |

## Round 2 — authorization and tenancy

- **Every identifier-based path across organizations:** `test/security/cross-tenant.test.ts`
  calls every org-scoped operation of the OpenAPI document as another organization's owner, with
  the victim's ids in the path and with the victim's org id, and asserts no success and no leaked
  marker in any response; the victim's resources are checked intact afterwards, and the integrity
  audit confirms no cross-tenant reference was stored.
- **Privilege escalation:** `test/security/role-escalation.test.ts` (every role × sensitive
  operation); the authorization matrix tests (roles × resources × actions).
- **Concealment, GraphQL and WebSocket:** scanners from the security review (see
  [security-review.md](security-review.md)).
- **Access that changes over time:** API keys follow their creator's current role (round 1 #10–11);
  notifications re-check access (round 1 #5–6); realtime subscriptions are revoked when content
  moves (round 5 below).

## Round 3 — concurrency

**Technique.** Existing suites already race the obvious paths (numbering, board positions,
re-parenting cycles, dependency graphs, versioned edits, DM convergence, quotas). This round
targets **delete-versus-reference** races: a label, workflow state, project, milestone, custom
field, page or channel is deleted/archived while another request attaches something to it
(`test/concurrency/delete-races.test.ts`, 30 rounds each in exploration, outcome distribution
recorded with `RACE_DEBUG=1`), followed by the integrity audit. Outcomes that never varied were
re-run sequentially to tell timing from logic.

| Bug                                                                                                                        | Fix                                                                                                   | Regression test                                                                  |
| -------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| An issue could be created in a team archived while the request was in flight (the archived check ran before the team lock) | The numbering `UPDATE` (which holds the team row lock) refuses archived teams, so the check is atomic | Deterministic: archive held uncommitted, create blocks on the lock, commit → 422 |
| An archived issue could be made a parent (create and update), unlike archived parent pages                                 | `assertParent` rejects archived parents (422 `archived`)                                              | Same file                                                                        |
| (Caught during the fix) share-locking the parent row deadlocked opposite re-parentings (409 instead of 400)                | No lock: a concurrent archive yields "attached, then archived", a valid state                         | Existing cycle race test, run 5×                                                 |

The integrity audit gained "issue created after its team was archived". No 5xx in any race
(foreign-key errors under races are mapped centrally to 4xx).

## Round 4 — frontend state synchronization

**Technique.** `e2e/tests/80-sync.spec.ts` runs two people (owner A, member B) in separate browser
contexts. B sometimes has a second tab or a second device. In each scenario something changes
"elsewhere" (A's API calls, B's other tab or device) while B has a page open, and the spec asserts
that the page catches up without a reload.

The spec was first run **without** the fixes below, to record what the user saw. It was then
re-run after each fix. Unit and component tests pin every fix down at the layer where it lives.

| #   | Bug (observed in the browser)                                                                                                                                                | Root cause                                                                                                                                                                             | Fix                                                                                                                                                              | Tests                                                                                                  |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| 1   | A member demoted to viewer kept the edit controls (every edit then failed with 403). The same stale state follows a promotion or an ownership transfer                       | The server re-checked the person's socket subscriptions but told the page nothing. The session's memberships (`me`, which drives `useOrg().can`) were only re-read on window focus     | `membership.updated` / `membership.removed` on the personal room. `MembershipSync` re-reads the memberships, then refetches the organization's data, or drops it | `test/organizations/membership-events.test.ts`, `membership-sync.test.tsx`, E2E "role change"          |
| 2   | A member removed from the organization (or whose organization was deleted) kept browsing its shell, and every request answered 404                                           | Same                                                                                                                                                                                   | Same. The organization gate then shows "Not found"                                                                                                               | Same, E2E "removal from the organization"                                                              |
| 3   | Someone viewing an issue that another person deleted saw the generic "does not exist, was deleted, or you do not have access" page                                           | The team room's `issue.deleted` arrived first and removed the issue from every cache. That unmounted the component whose issue-room handler would have shown "This issue was deleted." | A per-client store of deleted issues, filled by both rooms and checked before the not-found states                                                               | `issue-page.test.tsx` (team room first, issue room, unrelated deletion), E2E "deleted by someone else" |
| 4   | A member removed from a private space kept reading the page that was open (title, content, comments), with the editor stuck on "Connecting…"                                 | The server revoked the room subscription, but nothing on the page listened for that                                                                                                    | `useRoomRevoked`: the document and issue pages reset their query, the refetch answers 404, and "not found" shows                                                 | `docs-realtime.test.tsx`, `issue-page.test.tsx` ("losing access"), E2E "private space"                 |
| 5   | (Found as an intermittent failure of #4's scenario) When access was lost between loading the page and subscribing to its room, the page kept the content and waited for ever | A **refused** subscription is answered with an `error`, not with `unsubscribed`. The client ignored it, and resubscribed after every reconnect                                         | The client tracks pending subscriptions and reports a refusal exactly like a revocation (and does not retry it)                                                  | `lib/realtime/__tests__/client.test.ts` (fails on the old client)                                      |

**Verified, no change needed:**

- Archiving in one tab removes the issue from the list in another tab.
- A label renamed elsewhere is renamed on open pages.
- A rejected optimistic change (a forced 422) rolls back and explains why in a toast.
- "Sign out other devices" sends the other device to the sign-in page, and the asking device keeps working.
- Live title, description and property edits between two people (`15-issue-detail`) and board moves across tabs (`10-issues`) were already covered.

**Stability.** The final spec passed 8/8. Its one intermittent failure was not resolved by
waiting longer: it was traced to bug 5 and fixed.

## Round 5 — destructive actions

**Technique.** The 60 destructive operations of the OpenAPI document (every `DELETE`, plus
archive / restore / leave / revoke / transfer) were enumerated. For each one the round checked
three things:

- **Who may do it.** The privilege-escalation scanner already proves that viewers and guests
  change nothing. The authorization matrix fixes the decision per role. Exploratory probes covered
  the boundaries between owner, admin, member and creator.
- **What confirms it.** On the server: `confirmSlug`, `confirmName`, and the password for an
  ownership transfer. In the UI: an audit of all 47 destructive controls, recording the guard,
  whether the text says what is lost, role gating, and where you land after a delete.
- **What is left behind.** After each action: other modules, background jobs, storage,
  invariants, and restore paths.

Two regression files hold the server findings: `test/destructive/archive-and-visibility.test.ts`
and `test/organizations/deletion-side-effects.test.ts`. The attachment-file finding has its own
test, `test/attachments/orphans.test.ts`.

| #   | Bug                                                                                                                                                                                                                                                                                                    | Fix                                                                                                                                                                   | Regression test                                                                                               |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| 1   | A deleted organization kept acting during its 30-day grace period. Events queued before the deletion still produced webhook and Slack traffic and automation runs. A webhook was actually delivered after the deletion. Pending deliveries kept retrying, and recurring issues kept creating instances | Consumer jobs skip events of deleted organizations. The delivery claim and the sweep leave their deliveries pending. The recurrence job ignores deleted organizations | `organizations/deletion-side-effects.test.ts` (all 4 consumers, delivery, sweep, recurrence)                  |
| 2   | Permanently deleting an issue, a page tree or a project left the attachment **files** in storage forever: the rows were cascade-deleted and the cleanup job only knows soft-deleted rows                                                                                                               | Attachment targets are `ON DELETE SET NULL` (migration 0009). The hourly cleanup removes the bytes of linked attachments that lost their target                       | `attachments/orphans.test.ts`, which fails on the old schema                                                  |
| 3   | Creators and team leads could permanently delete issues of an **archived** (read-only) team                                                                                                                                                                                                            | Only administrators may now (moderation). Pages already behaved this way; their 403 "insufficient role" is now a 422 "Space is archived"                              | `destructive/archive-and-visibility.test.ts`; matrix rows `issue.delete.archived`, `document.delete.archived` |
| 4   | Unlinking a private project's only team made the project visible to the **whole workspace**, because a project without teams is workspace-wide                                                                                                                                                         | 422 `visibility_widening`: link another team first                                                                                                                    | Same file                                                                                                     |
| 5   | A removed member stayed **project lead**. That broke the invariant that the lead is a project member, and the lead shown was someone with no access                                                                                                                                                    | The lead is cleared and the change is recorded in the project history and as `project.updated`                                                                        | Integrity audit invariant + workload test                                                                     |
| 6   | 422 messages named the wrong thing: "Issue is archived" when restoring an issue whose **team** is archived                                                                                                                                                                                             | Messages name the archived container                                                                                                                                  | `destructive/archive-and-visibility.test.ts`                                                                  |
| 7   | (Audit tool) The integrity audit would report the direct-message memberships that are deliberately kept for departed members                                                                                                                                                                           | Direct messages exempted. New invariant: the project lead is a project member                                                                                         | Verified by reverting fix 5: the workload test fails                                                          |

**UI confirmations.** All 47 destructive controls were audited for their guard, their text,
role gating, and where the user lands after a delete. The real gaps, all fixed with component
tests:

| Gap                                                                                                                                                                                                           | Fix                                                                                                                                                              |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Archiving a database row fired immediately and could not be undone from the UI (nothing listed archived rows)                                                                                                 | Undo toast, plus an "Archived rows" dialog with Restore                                                                                                          |
| Cancelling an invitation: no confirmation, and Revoke was shown to members (the API then answered 403)                                                                                                        | Confirmation stating that the link stops working; Revoke and Resend gated by the shared policy                                                                   |
| Bulk archive: no confirmation, no undo, not role-gated. Select-all followed by Archive could archive every loaded issue in one click                                                                          | Undo restores exactly the archived issues; confirmation above 10 issues; hidden from viewers                                                                     |
| Leaving a space, removing a channel member, removing a project member and unlinking a project team fired with no confirmation                                                                                 | Confirmations that explain the loss of access (and whether it can be rejoined). Optimistic changes roll back with the API's message (e.g. `visibility_widening`) |
| Deleting the issue you were viewing left a dead-end "not found" page                                                                                                                                          | Loading state, then back to the team's list with a toast                                                                                                         |
| The archive-channel dialog said both "Admins can unarchive it later" and "This action cannot be undone"                                                                                                       | Non-destructive dialog                                                                                                                                           |
| Misleading or missing texts: deleting a database didn't mention its rows; personal views were "removed for everyone it is shared with"; sub-issue detachment was not mentioned; five dialogs had no body text | Texts corrected or added                                                                                                                                         |
| "Move to team" from the actions menu dropped team-only labels without the warning the properties panel shows                                                                                                  | Shared `MoveTeamConfirm`                                                                                                                                         |
| Failed session revocations were silent                                                                                                                                                                        | Error toasts; "Sign out of all other devices" asks first                                                                                                         |

**Verified, no change needed (probes):**

- **Organization deletion:**
  - owner only; a wrong slug returns 400; API keys cannot do it;
  - keys and invitations are revoked and sockets are told;
  - the slug is released.
- **Ownership transfer:**
  - needs the password and the owner;
  - transferring to yourself or to a guest or viewer returns 422; to a non-member, 404.
- **Member removal and role changes:**
  - an admin cannot remove or demote the owner (403); the owner cannot leave or demote themself (422); a member cannot remove anyone (403);
  - afterwards the person's API keys are revoked, scoped memberships are removed and DMs are kept;
  - notifications and email stop, because they are filtered by membership;
  - they can no longer be assigned (404) but can be re-invited.
- **Project deletion:**
  - the name is checked case-sensitively (surrounding spaces ignored);
  - viewers and guests get 404, members who are not the lead get 403, a second delete gets 404;
  - issues are detached, pages unlinked, milestones and updates removed.
- **Restore paths:**
  - restoring an issue in an archived team returns 422, and so does restoring a page in an archived space;
  - a page whose parent is still in the trash returns to the space root;
  - only the pages archived together come back.
- **Workflow states:** deleting a state that is in use requires a replacement state from the same team; templates are cleaned; an invalid workflow is rejected.
- **Comments and messages:** they leave tombstones. Authors may delete their own even on read-only items (privacy, recorded in the matrix). Moderator deletions are audited.
- **Credentials and invitations:**
  - an API key revoked by its owner or an admin fails immediately (401); another member gets 403;
  - cancelling an invitation as a member returns 403; cancelling it twice returns 404.
- **Leaving:**
  - the last member of a private channel and the last admin of a space are refused;
  - a private team may be emptied, because org admins keep access to it.
- **Defaults and cascades:**
  - the default channel, space and team can be archived and unarchived, and nothing depends on them existing;
  - the parent of a deleted issue is detached from its sub-issues, which become top-level.

## Realtime revocation (found while preparing round 2)

Every operation that changes _who may read a room's content_ was enumerated per room kind (`org`,
`team`, `project`, `issue`, `channel`, `doc`, `space`, `user`). Membership changes, visibility
changes, document moves between spaces and project team links already re-authorized live
subscriptions immediately; content **moves** did not.

| Bug                                                                                                                                  | Fix                                                                                                                      | Regression test                                             |
| ------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------- |
| An issue moved into a private team stayed subscribed for readers of the old team: they kept receiving its events for up to 5 minutes | New control message `revalidate_room` (re-checks every subscriber of one room on every instance); sent after a team move | `test/realtime/revocation-moves.test.ts`; parser unit tests |
