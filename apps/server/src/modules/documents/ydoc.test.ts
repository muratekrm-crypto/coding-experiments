import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import {
  extractPlainText,
  RICH_TEXT_MARK_TYPES,
  RICH_TEXT_NODE_TYPES,
  sanitizeRichText,
  textToDoc,
  type RichTextDoc,
} from '@nexus/shared';
import { documentSchema } from './schema';
import {
  applyContentToYDoc,
  computeReplacement,
  createYDocFromContent,
  decodeAwarenessUpdate,
  deriveContent,
  encodeAwarenessEntries,
  fragmentOf,
  InvalidContentError,
  loadYDoc,
  pruneToAllowList,
  toProseMirrorDoc,
} from './ydoc';

const USER = '0190f0a0-0000-7000-8000-000000000001';

const para = (text: string) => ({ type: 'paragraph', content: [{ type: 'text', text }] });

/** A document exercising every allow-listed node and mark. */
const RICH: RichTextDoc = sanitizeRichText({
  type: 'doc',
  content: [
    {
      type: 'heading',
      attrs: { level: 2, textAlign: 'center' },
      content: [{ type: 'text', text: 'Title' }],
    },
    {
      type: 'paragraph',
      content: [
        { type: 'text', text: 'bold', marks: [{ type: 'bold' }, { type: 'italic' }] },
        {
          type: 'text',
          text: ' link',
          marks: [{ type: 'link', attrs: { href: 'https://example.com/' } }],
        },
        { type: 'text', text: ' hl', marks: [{ type: 'highlight', attrs: { color: '#ff0' } }] },
        { type: 'text', text: ' u', marks: [{ type: 'strike' }, { type: 'underline' }] },
        { type: 'text', text: ' c', marks: [{ type: 'code' }] },
        { type: 'text', text: ' sub', marks: [{ type: 'subscript' }] },
        { type: 'text', text: ' sup', marks: [{ type: 'superscript' }] },
        { type: 'hardBreak' },
        { type: 'mention', attrs: { id: USER, label: 'Ada', kind: 'user' } },
      ],
    },
    { type: 'bulletList', content: [{ type: 'listItem', content: [para('one')] }] },
    {
      type: 'orderedList',
      attrs: { start: 3 },
      content: [{ type: 'listItem', content: [para('two')] }],
    },
    {
      type: 'taskList',
      content: [{ type: 'taskItem', attrs: { checked: true }, content: [para('done')] }],
    },
    {
      type: 'codeBlock',
      attrs: { language: 'ts' },
      content: [{ type: 'text', text: 'let x = 1;' }],
    },
    { type: 'blockquote', content: [para('quote')] },
    { type: 'horizontalRule' },
    { type: 'image', attrs: { src: 'https://example.com/a.png', alt: 'A', title: null } },
    {
      type: 'table',
      content: [
        {
          type: 'tableRow',
          content: [
            { type: 'tableHeader', attrs: { colspan: 1, rowspan: 1 }, content: [para('h')] },
            { type: 'tableCell', attrs: { colspan: 1, rowspan: 1 }, content: [para('c')] },
          ],
        },
      ],
    },
    {
      type: 'details',
      content: [
        { type: 'detailsSummary', content: [{ type: 'text', text: 'More' }] },
        { type: 'detailsContent', content: [para('hidden')] },
      ],
    },
  ],
});

describe('document schema', () => {
  it('uses exactly the rich-text allow-list node and mark names', () => {
    const schema = documentSchema();
    expect(new Set(Object.keys(schema.nodes))).toEqual(new Set(RICH_TEXT_NODE_TYPES));
    expect(new Set(Object.keys(schema.marks))).toEqual(new Set(RICH_TEXT_MARK_TYPES));
  });

  it('accepts a document using every allow-listed type', () => {
    expect(() => toProseMirrorDoc(RICH, 'strict')).not.toThrow();
  });
});

describe('rich text <-> Yjs', () => {
  it('round-trips every node and mark through Yjs unchanged', () => {
    const doc = createYDocFromContent(RICH, 'strict');
    expect(deriveContent(doc)).toEqual(RICH);
  });

  it('survives encoding the state and loading it into another document', () => {
    const doc = createYDocFromContent(RICH, 'strict');
    const copy = loadYDoc([Y.encodeStateAsUpdate(doc)]);
    expect(deriveContent(copy)).toEqual(RICH);
  });

  it('rejects structurally invalid content in strict mode and degrades in lenient mode', () => {
    const invalid = sanitizeRichText({
      type: 'doc',
      content: [{ type: 'listItem', content: [para('orphan item')] }],
    });
    expect(() => toProseMirrorDoc(invalid, 'strict')).toThrow(InvalidContentError);
    const lenient = toProseMirrorDoc(invalid, 'lenient');
    expect(lenient.textContent).toContain('orphan item');
  });

  it('turns an empty document into one empty paragraph', () => {
    const doc = createYDocFromContent({ type: 'doc', content: [] }, 'strict');
    expect(deriveContent(doc)).toEqual({ type: 'doc', content: [{ type: 'paragraph' }] });
  });

  it('ignores elements outside the allow-list when deriving the projection', () => {
    const doc = createYDocFromContent(textToDoc('safe'), 'strict');
    const evil = new Y.XmlElement('script');
    evil.insert(0, [new Y.XmlText('alert(1)')]);
    fragmentOf(doc).insert(0, [evil]);
    const derived = deriveContent(doc);
    expect(JSON.stringify(derived)).not.toContain('script');
    expect(extractPlainText(derived)).toBe('safe');
  });

  it('prunes unknown nodes and marks but keeps their allowed siblings', () => {
    const pruned = pruneToAllowList({
      type: 'doc',
      content: [
        { type: 'iframe', attrs: { src: 'https://evil' } },
        {
          type: 'paragraph',
          content: [{ type: 'text', text: 'x', marks: [{ type: 'blink' }, { type: 'bold' }] }],
        },
      ],
    });
    expect(pruned).toEqual({
      type: 'doc',
      content: [
        { type: 'paragraph', content: [{ type: 'text', text: 'x', marks: [{ type: 'bold' }] }] },
      ],
    });
  });
});

describe('content replacement', () => {
  const base = textToDoc('alpha\n\nbeta\n\ngamma');

  it('produces a minimal update (unchanged paragraphs are not rewritten)', () => {
    const doc = createYDocFromContent(base, 'strict');
    const state = Y.encodeStateAsUpdate(doc);
    const target = toProseMirrorDoc(textToDoc('alpha\n\nBETA\n\ngamma'), 'strict');
    const { update, doc: replaced } = computeReplacement([state], target);
    expect(update.byteLength).toBeGreaterThan(0);
    expect(update.byteLength).toBeLessThan(state.byteLength);
    expect(extractPlainText(deriveContent(replaced))).toBe('alpha\nBETA\ngamma');
    // The live document is untouched until the update is applied.
    expect(extractPlainText(deriveContent(doc))).toBe('alpha\nbeta\ngamma');
  });

  it('merges with a concurrent live edit (both changes survive)', () => {
    const live = createYDocFromContent(base, 'strict');
    const persisted = Y.encodeStateAsUpdate(live);
    // A live editor appends text to the last paragraph while the REST write is computed.
    const peer = loadYDoc([persisted]);
    const third = fragmentOf(peer).get(2) as Y.XmlElement;
    (third.get(0) as Y.XmlText).insert(5, ' (edited)');
    const peerUpdate = Y.encodeStateAsUpdate(peer, Y.encodeStateVector(live));

    const { update } = computeReplacement(
      [persisted],
      toProseMirrorDoc(textToDoc('ALPHA\n\nbeta\n\ngamma'), 'strict'),
    );
    Y.applyUpdate(live, update);
    Y.applyUpdate(live, peerUpdate);
    Y.applyUpdate(peer, update);
    expect(extractPlainText(deriveContent(live))).toBe('ALPHA\nbeta\ngamma (edited)');
    expect(deriveContent(peer)).toEqual(deriveContent(live));
  });

  it('applyContentToYDoc is idempotent for identical content', () => {
    const doc = createYDocFromContent(RICH, 'strict');
    const updates: Uint8Array[] = [];
    doc.on('update', (u: Uint8Array) => updates.push(u));
    applyContentToYDoc(doc, toProseMirrorDoc(RICH, 'strict'));
    expect(updates).toHaveLength(0);
  });

  it('property: replacing content yields exactly the target text', () => {
    const paragraph = fc
      .string({ minLength: 1, maxLength: 20 })
      .filter((s) => /^[a-z ]*[a-z][a-z ]*$/.test(s));
    const docText = fc
      .array(paragraph, { minLength: 1, maxLength: 6 })
      .map((ps) => ps.join('\n\n'));
    fc.assert(
      fc.property(docText, docText, (from, to) => {
        const start = createYDocFromContent(textToDoc(from), 'strict');
        const { update } = computeReplacement(
          [Y.encodeStateAsUpdate(start)],
          toProseMirrorDoc(textToDoc(to), 'strict'),
        );
        Y.applyUpdate(start, update);
        const expected = extractPlainText(sanitizeRichText(textToDoc(to)));
        return extractPlainText(deriveContent(start)) === expected;
      }),
      { numRuns: 60 },
    );
  });
});

describe('awareness frames', () => {
  it('property: encode/decode round-trips entries', () => {
    const entry = fc.record({
      clientID: fc.nat({ max: 2 ** 31 }),
      clock: fc.nat({ max: 10_000 }),
      state: fc.oneof(fc.constant('null'), fc.json()),
    });
    fc.assert(
      fc.property(fc.array(entry, { maxLength: 20 }), (entries) => {
        expect(decodeAwarenessUpdate(encodeAwarenessEntries(entries))).toEqual(entries);
      }),
    );
  });

  it('rejects truncated frames', () => {
    const frame = encodeAwarenessEntries([{ clientID: 1, clock: 1, state: '{"a":1}' }]);
    expect(() => decodeAwarenessUpdate(frame.slice(0, frame.length - 3))).toThrow();
  });
});
