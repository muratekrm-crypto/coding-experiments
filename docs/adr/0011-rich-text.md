# ADR 0011 — Rich text

Rich text (issue descriptions, comments, documents, project updates) is stored as ProseMirror/Tiptap
JSON — never HTML — plus a plain-text projection for search and notifications.

Every write passes `sanitizeRichText` (packages/shared): allow-listed node/mark types, type-checked
attributes only (unknown keys dropped, which also neutralizes prototype-pollution keys), http(s)/
mailto/relative URLs only, depth/size/node-count limits. The client renders JSON through
Tiptap/React; nothing user-authored is inserted with `innerHTML`. This removes stored XSS as a
class rather than relying on HTML sanitizer correctness.

Chat messages are plain text with mention tokens (`<@uuid>`), rendered by React components.
