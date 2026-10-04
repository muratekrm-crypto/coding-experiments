# Automations

Automations are rules of the form **WHEN** _trigger_ **IF** _conditions_ **THEN** _actions_ that
react to issue activity, for example:

- WHEN an issue's status becomes Done → notify its watchers
- WHEN an issue's priority becomes Urgent → assign the team lead
- WHEN an issue is created with label X → move it to project Y

Code map:

| Part                                      | Where                                                              |
| ----------------------------------------- | ------------------------------------------------------------------ |
| Rule schema + pure evaluation             | `packages/shared/src/automation/index.ts`                          |
| API contracts                             | `packages/shared/src/contracts/automations.ts`                     |
| Authorization (`automation` resource)     | `packages/shared/src/authz/policy.ts`, `matrix.ts`                 |
| Tables (`automations`, `automation_runs`) | `packages/db/src/schema/automations.ts`                            |
| REST routes / CRUD / dry run              | `apps/server/src/modules/automations/{routes,service}.ts`          |
| Engine (outbox consumer)                  | `apps/server/src/modules/automations/{consumer,engine,actions}.ts` |
| Reference checks of rules                 | `apps/server/src/modules/automations/references.ts`                |

## Scope and permissions

A rule is either **org-wide** (`teamId: null`) or **team-scoped** (`teamId` set at creation;
immutable). A team-scoped rule only ever sees and changes issues of its team.

| Who           | Read rules | Manage org-wide rules | Manage a team's rules |
| ------------- | :--------: | :-------------------: | :-------------------: |
| owner, admin  |     ✅     |          ✅           |          ✅           |
| member        |   ✅ \*    |          ❌           |    ✅ if team lead    |
| guest, viewer |     ❌     |          ❌           |          ❌           |

\* Rules of a team the caller cannot read (private team, not a member) are invisible: 404 and
left out of lists. Rules of an archived team are read-only (422) but can be deleted. API keys
need the `read` scope to read and the `admin` scope to manage. Create/update/delete/enable/disable
and automatic disabling are recorded in the audit log (`automation.*`).

## Rule format

```json
{
  "trigger": "issue.updated",
  "match": "all",
  "conditions": [{ "field": "stateType", "op": "changed_to", "value": "completed" }],
  "actions": [{ "type": "notify_watchers", "message": "Shipped 🎉" }]
}
```

- `trigger`: `issue.created` | `issue.updated` | `comment.created` (comments on issues).
- `match`: `all` (default) or `any` of the conditions; no conditions = every trigger event.
- `conditions`: at most 20. `actions`: 1–10, executed in order.

### Condition fields and operators

| Field        | Operators                                                                           | Value                                        |
| ------------ | ----------------------------------------------------------------------------------- | -------------------------------------------- |
| `stateId`    | eq, neq, in, not_in, changed, changed_to, changed_from                              | state id (of the rule's team)                |
| `stateType`  | same as `stateId`                                                                   | backlog/unstarted/started/completed/canceled |
| `priority`   | same as `stateId`                                                                   | 0 none, 1 urgent … 4 low                     |
| `teamId`     | same as `stateId`                                                                   | team id                                      |
| `assigneeId` | eq, neq, in, not_in, changed, changed_to, changed_from, is_empty, is_not_empty      | user id or null                              |
| `projectId`  | same as `assigneeId`                                                                | project id or null                           |
| `estimate`   | same as `assigneeId`                                                                | number ≥ 0 or null                           |
| `labelIds`   | contains, not_contains, changed, changed_to, changed_from, is_empty, is_not_empty   | label id                                     |
| `title`      | eq, neq, contains, not_contains (case-insensitive), changed, is_empty, is_not_empty | text                                         |

`in`/`not_in` take an array. `changed`, `is_empty`, `is_not_empty` take no value.
Transition operators compare the snapshot **before** and **after** the change:

- `changed`: the value differs (updates only).
- `changed_to X`: the value is X now and was not before; for sets (labels) X was added. On
  `issue.created` it means "created with X".
- `changed_from X`: the value was X and is not anymore (updates only).

`changed`/`changed_from` are rejected for `issue.created` and `comment.created` rules, and
`changed_to` for `comment.created` rules (they could never match). The web editor can build its
menus from `CONDITION_OPS_BY_FIELD`.

### Actions

| Action                       | Payload                                           | Effect                                             |
| ---------------------------- | ------------------------------------------------- | -------------------------------------------------- |
| `notify_watchers`            | `message?`                                        | `automation` notification to the issue's watchers  |
| `notify_users`               | `userIds` (1–50), `message?`                      | `automation` notification to those users           |
| `assign`                     | `assignee`: user id, `team_lead`, `creator`, null | (Re)assign / unassign                              |
| `set_priority`               | `priority` 0–4                                    |                                                    |
| `set_state`                  | `stateId`                                         | team-scoped rules only (states belong to one team) |
| `add_label` / `remove_label` | `labelId`                                         | org-wide rules may only add workspace labels       |
| `move_to_project`            | `projectId` or null                               |                                                    |
| `add_comment`                | `body` (plain text, ≤ 2000)                       | comment without a human author (`author: null`)    |

Notifications go only to recipients who can read the issue, respect in-app notification settings
and are never sent to non-members. `team_lead` is the team's earliest lead; a team without a
lead, or an issue without a creator, fails the action.

### Reference checks

Besides the schema, the server checks every id in a rule when it is created or changed: it must
exist in the organization (ids of other tenants count as unknown) and fit the scope (states of
the rule's team, labels usable on the team's issues, a fixed assignee who can access the team,
no `teamId` condition naming another team). Problems are returned together as **400
`validation_error`** with `details.issues[].path` such as `body.rule.actions.2.labelId` or
`body.rule.conditions.0.value.1`.

### Examples

Status becomes Done → notify watchers:

```json
{
  "trigger": "issue.updated",
  "conditions": [{ "field": "stateType", "op": "changed_to", "value": "completed" }],
  "actions": [{ "type": "notify_watchers" }]
}
```

Priority becomes Urgent → assign the team lead (team-scoped rule):

```json
{
  "trigger": "issue.updated",
  "conditions": [{ "field": "priority", "op": "changed_to", "value": 1 }],
  "actions": [{ "type": "assign", "assignee": "team_lead" }]
}
```

Created with label X → move to project Y:

```json
{
  "trigger": "issue.created",
  "conditions": [{ "field": "labelIds", "op": "contains", "value": "<label X id>" }],
  "actions": [{ "type": "move_to_project", "projectId": "<project Y id>" }]
}
```

## How rules run

1. A state change emits a domain event into the transactional outbox (same transaction).
2. The dispatcher enqueues an `automations:event` job; the automations consumer loads the
   organization's **enabled** rules for that trigger whose scope matches the issue's team (one
   query) and evaluates them against the event's snapshots (`issue.updated` carries `previous`;
   `comment.created` evaluates the issue as it is when the job runs).
3. Each matching rule runs in its own transaction: it locks the rule row, claims the
   `automation_runs` row for (rule, event), re-reads the issue (tenant-scoped) and re-checks the
   scope, then executes the actions **in order inside a savepoint** through the owning modules'
   services (`applyIssueUpdate`, `insertComment`, `deliverNotifications`). The actor is
   `{ type: 'automation', id: <rule id> }`, so validation, activity history (`actorType:
automation`), domain events, webhooks and realtime updates are exactly those of a person
   making the same change.
4. The run is recorded with per-action results: `succeeded`, `noop` (already in that state;
   nothing emitted), `failed`, `rolled_back`, `not_run`.

Automations act with system privileges **inside their organization and scope only**: they never
read or change issues of another organization or (for team-scoped rules) another team; an issue
moved out of the scope before the run is skipped (`out_of_scope`).

## Guarantees

- **Idempotent.** `automation_runs` has a unique key on (automation_id, event_id) claimed with
  `INSERT … ON CONFLICT DO NOTHING` while holding the rule's row lock: redelivered or concurrently
  duplicated jobs execute the actions once (notifications are additionally keyed by the run id).
- **All-or-nothing.** The first failing action rolls back the earlier ones; the run is `failed`
  with a redacted message (never a stack trace or constraint name). Actions referencing deleted
  entities (label, state, project, user) fail this way without crashing the worker.
- **Recursion-safe.** Events caused by an automation carry a causal chain
  (`outbox_events.causation = { depth, automationIds }`, propagated automatically because the
  automation actor carries it into every `emit`). A rule never runs twice in one chain — this
  stops ping-pong between rules (A → B → A) and a rule re-triggering itself — and chains stop at
  depth `MAX_AUTOMATION_DEPTH` (3). Stopped runs are recorded as `skipped` with reason `cycle` or
  `max_depth`.
- **Transient failures retry.** Deadlocks, serialization failures and database unavailability are
  rethrown so the job retries with nothing recorded.

## Limits

| Limit                                 | Default | Setting                                                            |
| ------------------------------------- | ------- | ------------------------------------------------------------------ |
| Actions / conditions per rule         | 10 / 20 | schema                                                             |
| Rules per organization                | 200     | `MAX_AUTOMATIONS_PER_ORG`                                          |
| Executed runs per rule per minute     | 60      | `AUTOMATION_RUNS_PER_MINUTE` (excess → `skipped` / `rate_limited`) |
| Consecutive failures before disabling | 5       | `AUTOMATION_FAILURE_DISABLE_THRESHOLD`                             |
| Causal chain depth                    | 3       | `MAX_AUTOMATION_DEPTH`                                             |
| Dry runs per organization per minute  | 30      | `RATE_LIMITS.automationTest`                                       |
| Run history retention                 | 30 days | `RETENTION.automationRunMs`                                        |

A rule disabled after repeated failures gets `enabled: false` and a `disabledReason` (with the
last error), and an `automation.auto_disabled` audit record. Enabling it again (PATCH
`enabled: true` or `POST …/enable`) resets the failure streak. The execution budget is enforced
by the engine even when HTTP rate limiting is disabled.

## API

All under `/api/v1/orgs/:orgId/automations` (contracts in `automationsContract`):

| Method & path                  | Purpose                                                                                                   |
| ------------------------------ | --------------------------------------------------------------------------------------------------------- |
| `GET /`                        | List (keyset; `teamId=<id>` or `teamId=none`, `enabled`, `trigger`, `limit`, `cursor`)                    |
| `POST /`                       | Create `{ name, description?, teamId?, enabled?, rule }` → 201                                            |
| `GET /:id`                     | Get                                                                                                       |
| `PATCH /:id`                   | Update `{ name?, description?, enabled?, rule?, version? }` (409 `version_conflict` on a stale `version`) |
| `DELETE /:id`                  | Delete with run history → 204                                                                             |
| `POST /:id/enable`, `/disable` | Toggle                                                                                                    |
| `GET /:id/runs`                | Run history, newest first (keyset; `status=failed,skipped`)                                               |
| `POST /:id/test`               | Dry run `{ issue, previous? }`                                                                            |

Run reasons: skipped — `cycle`, `max_depth`, `rate_limited`, `out_of_scope`, `issue_not_found`;
failed — `action_failed`, `invalid_rule`, `internal_error`. In run history the acted-on issue
is only shown when the viewer can read its team.

### Dry run

`POST /:id/test` with `{ "issue": "ENG-42" }` (an issue the caller can read; requires permission
to edit the rule) evaluates the rule as if its trigger event had just happened and returns
`wouldRun`, `conditionsMatch`, `inScope`, per-condition results (`result`, `actual`,
`previous`) and a simulated outcome for every action (`would_succeed`, `would_noop`,
`would_fail` with `code`/`message`, and resolved `details` such as `{ assigneeId }` or
`{ recipients }`). For `issue.updated` rules, `previous` supplies the before-values (e.g.
`{ "stateId": "<In Progress id>" }`) — without it nothing "changed". The actions are simulated
with the real executors in a transaction that is always rolled back, each in its own savepoint
(so every problem is reported), with after-commit hooks discarded: no changes, events,
notifications, realtime messages or runs.
