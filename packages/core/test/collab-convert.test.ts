import { describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import {
  encodeState,
  loadYDoc,
  replaceYDocContent,
  richTextToYDoc,
  yDocToRichText,
} from '../src/collab/convert.js';
import type { RichTextDoc } from '@nexus/shared/rich-text';

const sample: RichTextDoc = {
  type: 'doc',
  content: [
    { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: 'Plan' }] },
    {
      type: 'paragraph',
      content: [
        { type: 'text', text: 'Hello ' },
        { type: 'text', text: 'bold', marks: [{ type: 'bold' }] },
        {
          type: 'text',
          text: ' link',
          marks: [{ type: 'link', attrs: { href: 'https://example.com' } }],
        },
      ],
    },
    {
      type: 'taskList',
      content: [
        {
          type: 'taskItem',
          attrs: { checked: true },
          content: [{ type: 'paragraph', content: [{ type: 'text', text: 'done' }] }],
        },
      ],
    },
    {
      type: 'codeBlock',
      attrs: { language: 'ts' },
      content: [{ type: 'text', text: 'const x = 1;' }],
    },
  ],
};

describe('collab conversion', () => {
  it('round-trips rich text through Yjs', () => {
    expect(yDocToRichText(richTextToYDoc(sample))).toEqual(sample);
  });

  it('round-trips through encoded state', () => {
    const state = encodeState(richTextToYDoc(sample));
    expect(yDocToRichText(loadYDoc(state, null))).toEqual(sample);
  });

  it('replaces content in a way that merges with concurrent replicas', () => {
    const server = richTextToYDoc(sample);
    const client = new Y.Doc();
    Y.applyUpdate(client, Y.encodeStateAsUpdate(server));
    const replacement: RichTextDoc = {
      type: 'doc',
      content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Replaced' }] }],
    };
    let update: Uint8Array | null = null;
    server.on('update', (u: Uint8Array) => (update = u));
    replaceYDocContent(server, replacement);
    expect(update).not.toBeNull();
    Y.applyUpdate(client, update as unknown as Uint8Array);
    expect(yDocToRichText(client)).toEqual(replacement);
  });

  it('sanitizes disallowed content injected over the CRDT channel', () => {
    const ydoc = new Y.Doc();
    const frag = ydoc.getXmlFragment('default');
    const evil = new Y.XmlElement('iframe');
    evil.setAttribute('src', 'https://evil.example');
    frag.insert(0, [evil]);
    expect(yDocToRichText(ydoc)).toEqual({ type: 'doc', content: [] });
  });
});
