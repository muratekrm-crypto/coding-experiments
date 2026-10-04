import { getSchema } from '@tiptap/core';
import { describe, expect, it } from 'vitest';
import { RICH_TEXT_MARK_TYPES, RICH_TEXT_NODE_TYPES } from '@nexus/shared';
import { buildExtensions } from '../extensions';

/**
 * Collaborative documents share one Yjs XML tree between the browser editor and the server
 * (apps/server/src/modules/documents/schema.ts, whose own test asserts it equals the rich-text
 * allow-list). The ProseMirror binding deletes nodes its schema does not know, so the full
 * editor must know exactly the allow-listed nodes and marks, with the same attributes.
 */
describe('editor schema parity with the collaborative document schema', () => {
  const schema = getSchema(
    buildExtensions({
      variant: 'full',
      mentions: { search: async () => [], popupLabel: 'Mention' },
    }),
  );

  it('has exactly the allow-listed node and mark types', () => {
    expect(Object.keys(schema.nodes).sort()).toEqual([...RICH_TEXT_NODE_TYPES].sort());
    expect(Object.keys(schema.marks).sort()).toEqual([...RICH_TEXT_MARK_TYPES].sort());
  });

  it('carries the attributes the server schema stores', () => {
    expect(schema.nodes.paragraph!.spec.attrs).toHaveProperty('textAlign');
    expect(schema.nodes.heading!.spec.attrs).toHaveProperty('textAlign');
    expect(schema.nodes.heading!.spec.attrs).toHaveProperty('level');
    expect(schema.nodes.taskItem!.spec.attrs).toHaveProperty('checked');
    expect(schema.nodes.mention!.spec.attrs).toHaveProperty('kind');
    expect(schema.nodes.image!.spec.attrs).toEqual(
      expect.objectContaining({ src: expect.anything(), alt: expect.anything() }),
    );
    expect(schema.marks.highlight!.spec.attrs).toHaveProperty('color');
    expect(schema.marks.link!.spec.attrs).toHaveProperty('href');
  });

  it('keeps comment editors minimal', () => {
    const minimal = getSchema(buildExtensions({ variant: 'minimal' }));
    expect(minimal.nodes.table).toBeUndefined();
    expect(minimal.nodes.heading).toBeUndefined();
  });
});
