import { getSchema, type AnyExtension } from '@tiptap/core';
import { Details, DetailsContent, DetailsSummary } from '@tiptap/extension-details';
import { Highlight } from '@tiptap/extension-highlight';
import { Image } from '@tiptap/extension-image';
import { TaskItem, TaskList } from '@tiptap/extension-list';
import { Mention } from '@tiptap/extension-mention';
import { Subscript } from '@tiptap/extension-subscript';
import { Superscript } from '@tiptap/extension-superscript';
import { Table, TableCell, TableHeader, TableRow } from '@tiptap/extension-table';
import { TextAlign } from '@tiptap/extension-text-align';
import { StarterKit } from '@tiptap/starter-kit';
import type { Schema } from '@tiptap/pm/model';

/**
 * Server-side ProseMirror schema for collaborative documents.
 *
 * The web editor MUST register the same extensions (same node/mark names and attributes) so
 * that the Yjs XML produced by one side is understood by the other. Node and mark names are
 * kept identical to the rich-text allow-list in packages/shared/src/utils/richtext.ts (a unit
 * test asserts the two sets are equal), so every document derived from Yjs survives
 * `sanitizeRichText` and every sanitized document can be loaded into Yjs.
 *
 * Extension list (Tiptap v3):
 *   - StarterKit: doc, paragraph, text, heading, blockquote, bulletList, orderedList, listItem,
 *     codeBlock, horizontalRule, hardBreak; marks bold, italic, strike, code, underline, link.
 *     Editor-only behaviours (undo/redo, drop/gap cursor, trailing node, list keymap) do not
 *     affect the schema and are disabled here.
 *   - Table, TableRow, TableHeader, TableCell (@tiptap/extension-table)
 *   - TaskList, TaskItem (@tiptap/extension-list) — `taskItem.checked`
 *   - Mention (@tiptap/extension-mention) extended with `kind: 'user' | 'issue' | 'document'`
 *   - Highlight (multicolor: `highlight.color`), Subscript, Superscript
 *   - Image (`src`, `alt`, `title`)
 *   - TextAlign for heading + paragraph (`textAlign`)
 *   - Details, DetailsSummary, DetailsContent (collapsible toggle blocks)
 *
 * The Yjs document stores the ProseMirror tree in the XmlFragment named `default`
 * (the Tiptap Collaboration extension's default `field`).
 */
export const YJS_FRAGMENT = 'default';

const MentionWithKind = Mention.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      kind: {
        default: 'user',
        parseHTML: (element: { getAttribute(name: string): string | null }) =>
          element.getAttribute('data-kind') ?? 'user',
        renderHTML: (attributes: Record<string, unknown>) => ({
          'data-kind': String(attributes.kind ?? 'user'),
        }),
      },
    };
  },
});

export const DOCUMENT_EXTENSIONS: AnyExtension[] = [
  StarterKit.configure({
    undoRedo: false,
    dropcursor: false,
    gapcursor: false,
    trailingNode: false,
    listKeymap: false,
    link: { openOnClick: false, autolink: false },
  }),
  Table,
  TableRow,
  TableHeader,
  TableCell,
  TaskList,
  TaskItem.configure({ nested: true }),
  MentionWithKind,
  Highlight.configure({ multicolor: true }),
  Subscript,
  Superscript,
  Image,
  TextAlign.configure({ types: ['heading', 'paragraph'] }),
  Details,
  DetailsSummary,
  DetailsContent,
];

let cached: Schema | null = null;

/** The (immutable) document schema, built once per process. */
export function documentSchema(): Schema {
  cached ??= getSchema(DOCUMENT_EXTENSIONS);
  return cached;
}
