import { sanitizeRichText, type RichTextDoc, type RichTextNode } from '@nexus/shared/rich-text';
import { yDocToProsemirrorJSON } from 'y-prosemirror';
import * as Y from 'yjs';

/*
 * Conversion between stored ProseMirror JSON and Yjs documents, matching the
 * y-prosemirror encoding used by the TipTap Collaboration extension on the client:
 *   - the document lives in the XmlFragment named "default";
 *   - each node is a Y.XmlElement whose nodeName is the node type and whose attributes
 *     are the node attrs;
 *   - text is Y.XmlText; marks become text formatting attributes ({ bold: {} },
 *     { link: { href } }).
 * Reading always passes through sanitizeRichText, so a malicious client editing over
 * the CRDT channel cannot smuggle disallowed nodes into REST/search/email outputs.
 */

export const FRAGMENT = 'default';

function appendNodes(parent: Y.XmlFragment | Y.XmlElement, nodes: readonly RichTextNode[]): void {
  const children: (Y.XmlElement | Y.XmlText)[] = [];
  for (const node of nodes) {
    if (node.type === 'text') {
      const text = new Y.XmlText();
      const attrs: Record<string, unknown> = {};
      for (const mark of node.marks ?? []) attrs[mark.type] = mark.attrs ?? {};
      text.insert(0, node.text ?? '', Object.keys(attrs).length ? attrs : undefined);
      children.push(text);
      continue;
    }
    const el = new Y.XmlElement(node.type);
    for (const [k, v] of Object.entries(node.attrs ?? {})) {
      if (v !== undefined) el.setAttribute(k, v as string);
    }
    if (node.content?.length) appendNodes(el, node.content);
    children.push(el);
  }
  if (children.length) parent.insert(parent.length, children);
}

/** Writes rich-text JSON into a fresh Y.Doc. */
export function richTextToYDoc(doc: RichTextDoc | null | undefined): Y.Doc {
  const ydoc = new Y.Doc();
  const fragment = ydoc.getXmlFragment(FRAGMENT);
  ydoc.transact(() => appendNodes(fragment, doc?.content ?? []));
  return ydoc;
}

/** Replaces the whole content of a live Y.Doc (REST edits, version restore). */
export function replaceYDocContent(
  ydoc: Y.Doc,
  doc: RichTextDoc,
  origin: unknown = 'server-replace',
): void {
  const fragment = ydoc.getXmlFragment(FRAGMENT);
  ydoc.transact(() => {
    if (fragment.length) fragment.delete(0, fragment.length);
    appendNodes(fragment, doc.content ?? []);
  }, origin);
}

/** Derives sanitized rich-text JSON from a Y.Doc. Invalid structures yield an empty doc. */
export function yDocToRichText(ydoc: Y.Doc): RichTextDoc {
  const json = yDocToProsemirrorJSON(ydoc, FRAGMENT) as unknown;
  const result = sanitizeRichText(json, {
    maxBytes: 4 * 1024 * 1024,
    maxNodes: 200_000,
    maxTextLength: 1_000_000,
  });
  return result.ok ? result.doc : { type: 'doc', content: [] };
}

export function encodeState(ydoc: Y.Doc): Uint8Array {
  return Y.encodeStateAsUpdate(ydoc);
}

export function loadYDoc(
  state: Uint8Array | Buffer | null | undefined,
  fallback: RichTextDoc | null | undefined,
): Y.Doc {
  if (state && state.length > 0) {
    const ydoc = new Y.Doc();
    Y.applyUpdate(ydoc, state instanceof Uint8Array ? state : new Uint8Array(state));
    return ydoc;
  }
  return richTextToYDoc(fallback);
}
