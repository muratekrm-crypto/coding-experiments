# ADR-0005: Backend and live-data services
Status: **Proposed**

## Decision (proposed)
- Stateless live-data proxies (weather, AIS, traffic, schedules) that hold API keys
  server-side, cache within each licence's terms and enforce rate limits.
- Unreal dedicated servers for multiplayer with interest management; the deterministic
  sim core runs headless on the server for validation on Expert tiers.
- Accounts/cloud saves: managed PostgreSQL + object storage; containers on Kubernetes,
  cloud-agnostic; an EU region and a Türkiye-proximate region for latency and KVKK.
- Telemetry is opt-in; crash reporting via a self-hostable collector.

## Alternatives considered
Platform backends (PlayFab, EOS): faster start, less control over data residency;
EOS remains an option for sessions and voice.

## Consequences
None of this is needed before Phase 4/5 except the weather proxy (Phase 1, live METAR).
