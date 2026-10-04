import { Extension, type AnyExtension, type Editor, type Range } from '@tiptap/core';
import Collaboration from '@tiptap/extension-collaboration';
import CollaborationCaret from '@tiptap/extension-collaboration-caret';
import { Details, DetailsContent, DetailsSummary } from '@tiptap/extension-details';
import Highlight from '@tiptap/extension-highlight';
import Image from '@tiptap/extension-image';
import { TaskItem, TaskList } from '@tiptap/extension-list';
import Mention from '@tiptap/extension-mention';
import Subscript from '@tiptap/extension-subscript';
import Superscript from '@tiptap/extension-superscript';
import { TableKit } from '@tiptap/extension-table';
import TextAlign from '@tiptap/extension-text-align';
import { Placeholder } from '@tiptap/extensions';
import { PluginKey } from '@tiptap/pm/state';
import StarterKit from '@tiptap/starter-kit';
import Suggestion from '@tiptap/suggestion';
import { fuzzyMatch, safeUrl, type FuzzyMatch } from '@nexus/shared';
import type * as Y from 'yjs';
import type { SuggestionItem } from './suggestion-list';
import { suggestionRenderer } from './suggestion-render';

export interface SlashCommand extends SuggestionItem {
  run: (editor: Editor, range: Range) => void;
}

/** Labels are injected so this module stays independent of the i18n provider. */
export type SlashLabels = Record<SlashCommandId, { title: string; description: string }>;

export type SlashCommandId =
  | 'paragraph'
  | 'heading1'
  | 'heading2'
  | 'heading3'
  | 'bulletList'
  | 'orderedList'
  | 'taskList'
  | 'blockquote'
  | 'codeBlock'
  | 'table'
  | 'divider';

const SLASH_ACTIONS: Record<SlashCommandId, (editor: Editor, range: Range) => void> = {
  paragraph: (e, r) => e.chain().focus().deleteRange(r).setParagraph().run(),
  heading1: (e, r) => e.chain().focus().deleteRange(r).setHeading({ level: 1 }).run(),
  heading2: (e, r) => e.chain().focus().deleteRange(r).setHeading({ level: 2 }).run(),
  heading3: (e, r) => e.chain().focus().deleteRange(r).setHeading({ level: 3 }).run(),
  bulletList: (e, r) => e.chain().focus().deleteRange(r).toggleBulletList().run(),
  orderedList: (e, r) => e.chain().focus().deleteRange(r).toggleOrderedList().run(),
  taskList: (e, r) => e.chain().focus().deleteRange(r).toggleTaskList().run(),
  blockquote: (e, r) => e.chain().focus().deleteRange(r).toggleBlockquote().run(),
  codeBlock: (e, r) => e.chain().focus().deleteRange(r).toggleCodeBlock().run(),
  table: (e, r) =>
    e.chain().focus().deleteRange(r).insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run(),
  divider: (e, r) => e.chain().focus().deleteRange(r).setHorizontalRule().run(),
};

/** Slash command list filtered (fuzzy) by the text typed after "/". Exported for tests. */
export function filterSlashCommands(labels: SlashLabels, query: string): SlashCommand[] {
  const all: SlashCommand[] = (Object.keys(SLASH_ACTIONS) as SlashCommandId[]).map((id) => ({
    id,
    title: labels[id].title,
    description: labels[id].description,
    run: SLASH_ACTIONS[id],
  }));
  if (!query.trim()) return all;
  return all
    .map((c) => ({ c, m: fuzzyMatch(query, c.title) ?? fuzzyMatch(query, c.id) }))
    .filter((x): x is { c: SlashCommand; m: FuzzyMatch } => x.m !== null)
    .sort((a, b) => b.m.score - a.m.score)
    .map((x) => x.c);
}

function slashCommands(labels: SlashLabels, popupLabel: string) {
  return Extension.create({
    name: 'slashCommand',
    addProseMirrorPlugins() {
      return [
        Suggestion<SlashCommand, SlashCommand>({
          editor: this.editor,
          pluginKey: new PluginKey('slashCommand'),
          char: '/',
          startOfLine: false,
          // Only trigger at the start of a word, never inside URLs or code.
          allow: ({ state, range }) => {
            const $from = state.doc.resolve(range.from);
            return (
              !$from.parent.type.spec.code && !$from.marks().some((m) => m.type.name === 'code')
            );
          },
          items: ({ query }) => filterSlashCommands(labels, query),
          command: ({ editor, range, props }) => props.run(editor, range),
          render: suggestionRenderer(popupLabel) as never,
        }),
      ];
    },
  });
}

/** Mention node with a `kind` attribute (user | issue | document) matching the server sanitizer. */
const NexusMention = Mention.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      kind: {
        default: 'user',
        parseHTML: (el: HTMLElement) => el.getAttribute('data-kind') ?? 'user',
        renderHTML: (attrs: { kind?: string }) => ({ 'data-kind': attrs.kind ?? 'user' }),
      },
    };
  },
});

export interface CollaborationConfig {
  document: Y.Doc;
  field?: string;
  /** Anything exposing a y-protocols `awareness` (our WebSocket doc provider). */
  provider: { awareness: unknown };
  user: { name: string; color: string };
}

export interface BuildExtensionsOptions {
  placeholder?: string;
  slash?: { labels: SlashLabels; popupLabel: string } | null;
  mentions?: {
    search: (query: string) => Promise<SuggestionItem[]>;
    popupLabel: string;
  } | null;
  collaboration?: CollaborationConfig | null;
  /** Minimal editors (comments) skip headings/tables to keep the UI focused. */
  variant?: 'minimal' | 'full';
  /**
   * 'markdown' limits marks to what plain-text Markdown bodies store (bold, italic, strike,
   * code, link): no underline / highlight, so nothing typed is lost on save (chat messages).
   */
  markSet?: 'rich' | 'markdown';
}

/**
 * Builds the Tiptap extension list. Every node/mark here must exist in the shared rich text
 * allow-list (`sanitizeRichText`) or the server will strip it on save.
 */
export function buildExtensions(options: BuildExtensionsOptions): AnyExtension[] {
  const full = (options.variant ?? 'full') === 'full';
  const rich = (options.markSet ?? 'rich') === 'rich';
  const exts: AnyExtension[] = [
    StarterKit.configure({
      heading: full ? { levels: [1, 2, 3] } : false,
      ...(rich ? {} : { underline: false }),
      // Yjs owns history while collaborating.
      undoRedo: options.collaboration ? false : undefined,
      link: {
        openOnClick: false,
        autolink: true,
        linkOnPaste: true,
        defaultProtocol: 'https',
        HTMLAttributes: { rel: 'noopener noreferrer nofollow', target: '_blank' },
        isAllowedUri: (url) => safeUrl(url) !== undefined,
      },
    }),
    TaskList,
    TaskItem.configure({ nested: true }),
  ];
  if (rich) exts.push(Highlight.configure({ multicolor: true }));
  if (full) {
    exts.push(TableKit.configure({ table: { resizable: false } }));
    // Schema parity with the server's collaborative document schema
    // (apps/server/src/modules/documents/schema.ts): a node or mark unknown to the editor is
    // dropped from the shared Yjs document by the ProseMirror binding.
    exts.push(
      Subscript,
      Superscript,
      Image,
      TextAlign.configure({ types: ['heading', 'paragraph'] }),
      Details,
      DetailsSummary,
      DetailsContent,
    );
  }
  if (options.placeholder) exts.push(Placeholder.configure({ placeholder: options.placeholder }));
  if (options.slash) exts.push(slashCommands(options.slash.labels, options.slash.popupLabel));
  if (options.mentions) {
    const { search, popupLabel } = options.mentions;
    exts.push(
      NexusMention.configure({
        HTMLAttributes: { class: 'mention' },
        renderText: ({ node }) => `@${String(node.attrs.label ?? '')}`,
        suggestion: {
          char: '@',
          items: ({ query }) => search(query),
          command: ({ editor, range, props }) => {
            const item = props as unknown as SuggestionItem;
            editor
              .chain()
              .focus()
              .insertContentAt(range, [
                { type: 'mention', attrs: { id: item.id, label: item.title, kind: 'user' } },
                { type: 'text', text: ' ' },
              ])
              .run();
          },
          render: suggestionRenderer(popupLabel) as never,
        },
      }),
    );
  }
  if (options.collaboration) {
    const c = options.collaboration;
    exts.push(Collaboration.configure({ document: c.document, field: c.field ?? 'default' }));
    exts.push(
      CollaborationCaret.configure({
        provider: c.provider,
        user: c.user,
        render: (user) => {
          const caret = document.createElement('span');
          caret.className = 'nx-caret';
          caret.style.borderColor = String(user.color);
          const label = document.createElement('span');
          label.className = 'nx-caret-label';
          label.style.backgroundColor = String(user.color);
          label.textContent = String(user.name ?? '');
          caret.appendChild(label);
          return caret;
        },
      }),
    );
  }
  return exts;
}
