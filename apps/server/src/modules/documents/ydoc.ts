import type { Node as PMNode } from '@tiptap/pm/model';
import * as decoding from 'lib0/decoding';
import * as encoding from 'lib0/encoding';
import { updateYFragment, yXmlFragmentToProsemirrorJSON } from 'y-prosemirror';
import * as Y from 'yjs';
import {
  emptyDoc,
  extractPlainText,
  LIMITS,
  RICH_TEXT_MARK_TYPES,
  RICH_TEXT_NODE_TYPES,
  RichTextError,
  sanitizeRichText,
  textToDoc,
  type RichTextDoc,
  type RichTextNode,
} from '@nexus/shared';
import { documentSchema, YJS_FRAGMENT } from './schema';

/**
 * Pure Yjs <-> rich-text helpers for collaborative documents (no I/O; unit tested).
 *
 * Content flows in two directions:
 *  - rich text JSON -> Yjs: validated against the editor schema, then applied to the shared
 *    XmlFragment with y-prosemirror's `updateYFragment`, which writes a *minimal diff* so live
 *    editors keep their cursors when content is replaced through the REST API.
 *  - Yjs -> rich text JSON: the XmlFragment is serialized, pruned to the allow-list and
 *    canonicalized with `sanitizeRichText` (the projection stored in documents.content).
 */

export class InvalidContentError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InvalidContentError';
  }
}

const NODE_TYPES = new Set(RICH_TEXT_NODE_TYPES);
const MARK_TYPES = new Set(RICH_TEXT_MARK_TYPES);

function normalizeEmpty(content: RichTextDoc): RichTextDoc {
  return content.content.length === 0 ? emptyDoc() : content;
}

/**
 * Build a schema-valid ProseMirror document from sanitized rich text.
 * `strict` (API input) rejects structurally invalid documents (e.g. a list without items);
 * `lenient` (legacy rows) falls back to the plain-text projection instead of failing.
 */
export function toProseMirrorDoc(content: RichTextDoc, mode: 'strict' | 'lenient'): PMNode {
  const schema = documentSchema();
  try {
    const node = schema.nodeFromJSON(normalizeEmpty(content));
    node.check();
    return node;
  } catch (err) {
    if (mode === 'strict') {
      throw new InvalidContentError(
        `Content does not match the document schema: ${err instanceof Error ? err.message : 'invalid structure'}`,
      );
    }
    const fallback = schema.nodeFromJSON(textToDoc(extractPlainText(content)));
    fallback.check();
    return fallback;
  }
}

export function fragmentOf(doc: Y.Doc): Y.XmlFragment {
  return doc.getXmlFragment(YJS_FRAGMENT);
}

/** Replace the document content with `node`, writing only the difference into Yjs. */
export function applyContentToYDoc(doc: Y.Doc, node: PMNode, origin: unknown = null): void {
  doc.transact(() => {
    updateYFragment(doc, fragmentOf(doc), node, { mapping: new Map(), isOMark: new Map() });
  }, origin);
}

/** A fresh Yjs document holding `content` (used for new pages and lazy initialization). */
export function createYDocFromContent(
  content: RichTextDoc | null,
  mode: 'strict' | 'lenient' = 'lenient',
): Y.Doc {
  const doc = new Y.Doc();
  applyContentToYDoc(doc, toProseMirrorDoc(content ?? emptyDoc(), mode));
  return doc;
}

/** Apply several encoded updates / states to a new document. */
export function loadYDoc(states: readonly (Uint8Array | null | undefined)[]): Y.Doc {
  const doc = new Y.Doc();
  doc.transact(() => {
    for (const s of states) if (s && s.byteLength > 0) Y.applyUpdate(doc, s);
  });
  return doc;
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

/**
 * Drop nodes and marks that are not allow-listed and cut subtrees deeper than the limit, so a
 * misbehaving client cannot make the derived projection unrepresentable. (The Yjs state itself
 * is kept; editors ignore nodes their schema does not know.)
 */
export function pruneToAllowList(input: unknown): RichTextDoc {
  const maxDepth = LIMITS.richTextDepthMax;
  const visit = (node: unknown, depth: number): RichTextNode | null => {
    if (!isRecord(node) || typeof node.type !== 'string') return null;
    if (!NODE_TYPES.has(node.type) || (depth > 0 && node.type === 'doc')) return null;
    if (depth >= maxDepth) return null;
    const out: RichTextNode = { type: node.type };
    if (isRecord(node.attrs)) out.attrs = node.attrs;
    if (typeof node.text === 'string') out.text = node.text;
    if (Array.isArray(node.marks)) {
      out.marks = node.marks.filter(
        (m): m is { type: string } =>
          isRecord(m) && typeof m.type === 'string' && MARK_TYPES.has(m.type),
      );
    }
    if (Array.isArray(node.content)) {
      out.content = node.content
        .map((c) => visit(c, depth + 1))
        .filter((c): c is RichTextNode => c !== null);
    }
    return out;
  };
  const root = isRecord(input) ? { ...input, type: 'doc' } : { type: 'doc', content: [] };
  const pruned = visit(root, 0);
  return { type: 'doc', content: pruned?.content ?? [] };
}

/** Rich-text projection of a Yjs document (sanitized; never throws). */
export function deriveContent(doc: Y.Doc): RichTextDoc {
  const raw = yXmlFragmentToProsemirrorJSON(fragmentOf(doc));
  try {
    return sanitizeRichText(pruneToAllowList(raw));
  } catch (err) {
    if (!(err instanceof RichTextError)) throw err;
  }
  // Too many nodes / oversized text: keep a plain-text projection rather than nothing.
  try {
    return sanitizeRichText(textToDoc(extractPlainText(pruneToAllowList(raw), 500_000)));
  } catch (err) {
    if (!(err instanceof RichTextError)) throw err;
    return emptyDoc();
  }
}

/**
 * Compute the Yjs update that turns the merged `base` state into `target` content, without
 * mutating any live document. Returns the update (to broadcast) and the resulting document.
 */
export function computeReplacement(
  base: readonly (Uint8Array | null | undefined)[],
  target: PMNode,
): { update: Uint8Array; doc: Y.Doc } {
  const doc = loadYDoc(base);
  const parts: Uint8Array[] = [];
  const onUpdate = (u: Uint8Array) => void parts.push(u);
  doc.on('update', onUpdate);
  applyContentToYDoc(doc, target);
  doc.off('update', onUpdate);
  return { update: parts.length > 0 ? Y.mergeUpdates(parts) : new Uint8Array(0), doc };
}

// ------------------------------------------------------------------------- frame encoding

export function toBase64(data: Uint8Array): string {
  return Buffer.from(data.buffer, data.byteOffset, data.byteLength).toString('base64');
}

export function fromBase64(data: string): Uint8Array {
  const buf = Buffer.from(data, 'base64');
  return new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
}

// ------------------------------------------------------------------- awareness frames

export interface AwarenessEntry {
  clientID: number;
  clock: number;
  /** JSON-encoded state ("null" when the client went away). */
  state: string;
}

/** Decode a y-protocols awareness update into its entries (throws on malformed input). */
export function decodeAwarenessUpdate(update: Uint8Array): AwarenessEntry[] {
  const decoder = decoding.createDecoder(update);
  const len = decoding.readVarUint(decoder);
  if (len > 1_000) throw new Error('Too many awareness entries');
  const entries: AwarenessEntry[] = [];
  for (let i = 0; i < len; i++) {
    const clientID = decoding.readVarUint(decoder);
    const clock = decoding.readVarUint(decoder);
    const state = decoding.readVarString(decoder);
    entries.push({ clientID, clock, state });
  }
  return entries;
}

export function encodeAwarenessEntries(entries: readonly AwarenessEntry[]): Uint8Array {
  const encoder = encoding.createEncoder();
  encoding.writeVarUint(encoder, entries.length);
  for (const e of entries) {
    encoding.writeVarUint(encoder, e.clientID);
    encoding.writeVarUint(encoder, e.clock);
    encoding.writeVarString(encoder, e.state);
  }
  return encoding.toUint8Array(encoder);
}
