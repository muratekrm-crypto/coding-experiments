# ADR 0013 — Frontend architecture

- Next.js App Router. Public pages (landing, auth) are small; the authenticated app is a
  client-rendered shell under `/[orgSlug]` because nearly all of it is interactive, real-time and
  per-user. Server Components are used for layouts and static content.
- Same-origin API access (`/api/*` proxied in development, routed by the reverse proxy in
  production) keeps cookies first-party and avoids CORS for the browser.
- Server state: TanStack Query with feature-scoped query keys (`['org', orgId, feature, …]`),
  invalidated or patched by WebSocket events; optimistic updates with rollback for board moves,
  comments and chat.
- No client-side global state library: URL state (filters, views), React context (org, auth, theme,
  i18n) and query cache cover the needs.
- Accessible primitives from Radix (dialogs, menus, selects), cmdk for the command palette, dnd-kit
  for drag-and-drop with keyboard sensors, TanStack Virtual for long lists, Tiptap for rich text.
- A strict, nonce-based CSP is set by `proxy.ts`; inline styles are allowed for positioning libraries.
