# Reviews

Each review pass looks at the whole system from one discipline's point of view, records findings
with severity, the decision (fix, accept, defer) and how the fix was verified. Fixes ship with
regression tests.

| Review                                                | Focus                                                                               |
| ----------------------------------------------------- | ----------------------------------------------------------------------------------- |
| [Principal engineer](principal-engineering-review.md) | Architecture, module boundaries, consistency, maintainability                       |
| [Database](database-review.md)                        | Schema, indexes, query plans, locking, retention, migrations                        |
| [Security](security-review.md)                        | Threat model coverage, authn/authz, tenant isolation, injection, secrets, transport |
| [QA](qa-review.md)                                    | Test strategy and coverage, flakiness, missing scenarios                            |
| [Performance](performance-review.md)                  | Query counts, row widths, latency under load, bundle sizes                          |
| [Accessibility](accessibility-review.md)              | WCAG 2.2 AA: keyboard, screen readers, contrast, motion, reflow                     |
| [SRE](sre-review.md)                                  | Health, shutdown, observability, failure modes, configuration safety                |
| [API](api-review.md)                                  | REST/GraphQL contracts, errors, pagination, limits, compatibility                   |
| [Frontend](frontend-review.md)                        | Component architecture, state/data fetching, UX consistency, i18n                   |
| [CTO](cto-review.md)                                  | Product completeness against the brief, risk, readiness                             |
| [Meta review](meta-review.md)                         | Second-order review of the reviews: blind spots, consistency, unverified claims     |
| [Code quality](code-quality-review.md)                | Dependencies, module size, constants, escape hatches, duplication, CI gates         |
| [Bug hunts](bug-hunts.md)                             | Five technique-driven bug-hunting rounds                                            |
