# Security policy

## Reporting a vulnerability

Please report vulnerabilities privately to the maintainers (security contact configured for the
deployment's owning organization) — do not open public issues or pull requests. Include affected
versions/commits, reproduction steps and impact. We acknowledge reports within 2 business days,
provide a remediation timeline after triage, and credit reporters who wish to be named.

Testing must stay within your own local or staging deployment: do not test against other
people's tenants or production infrastructure, and do not run denial-of-service or social
engineering tests.

## Supported versions

Only the latest release on `main` receives security fixes.

## Design

The threat model, controls and residual risks are documented in
[docs/security-threat-model.md](docs/security-threat-model.md). Security review results are in
[docs/reviews/](docs/reviews/).
