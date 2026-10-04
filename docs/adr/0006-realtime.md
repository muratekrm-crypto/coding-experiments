# ADR 0006 — Real-time system

## Decision

- One WebSocket endpoint (`/ws`) on the API process, JSON protocol defined in
  `packages/shared/src/realtime/protocol.ts` and validated with zod.
- Authentication by single-use ticket; every `subscribe` is authorized against the database.
- Rooms are typed (`org`, `team`, `project`, `issue`, `channel`, `doc`, `space`, `user`). Producers
  publish to the narrowest room whose read permission implies the right to see the event.
- Cross-instance fan-out via Redis pub/sub with **one channel per room**: an instance subscribes
  only to rooms its sockets joined, so Redis does the routing and instances scale horizontally.
- A control channel carries revocations (`revalidate` on role/membership change,
  `session_revoked`, `org_revoked`); subscriptions are also re-validated periodically.
- Real-time delivery is best effort. Durable effects (notifications, webhooks, automations) use the
  outbox (ADR 0008). Clients re-fetch active queries after reconnecting.
- Collaborative documents use **Yjs** (CRDT) over the same socket: updates are persisted as an
  append-only log, compacted into snapshots, and relayed between instances through Redis.

## Alternatives

Socket.IO (heavier protocol, sticky-session requirements), SSE (no client→server channel for
typing/presence/Yjs), managed services (third-party dependency for a core feature).

## Consequences

- WebSocket connections are long-lived: load balancers need WS support and connection draining on deploys (docs/scaling.md).
- Each API instance holds one Redis subscriber connection plus its socket state.
