'use client';

import { EditorContent, useEditor, useEditorState, type Editor } from '@tiptap/react';
import { TextSelection } from '@tiptap/pm/state';
import { BubbleMenu } from '@tiptap/react/menus';
import {
  Bold,
  Code,
  Highlighter,
  Italic,
  Link as LinkIcon,
  Strikethrough,
  Underline as UnderlineIcon,
} from 'lucide-react';
import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { safeUrl, type RichTextDoc } from '@nexus/shared';
import type { Member } from '@nexus/shared/contracts';
import { http, orgPath } from '@/lib/api/client';
import { useT } from '@/lib/i18n/provider';
import { cn } from '@/lib/utils/cn';
import { buildExtensions, type CollaborationConfig, type SlashLabels } from './extensions';
import type { SuggestionItem } from './suggestion-list';

export interface RichTextEditorHandle {
  focus: () => void;
  clear: () => void;
  getJSON: () => RichTextDoc | null;
  isEmpty: () => boolean;
  /**
   * Replace the content right now, even while the editor has focus (e.g. "load their version"
   * after a conflict). Focus is kept, the cursor stays where it was (clamped to the new
   * content), no `onChange` is emitted and the replacement is not undoable. A `value` received
   * while focused and not applied yet is dropped (this content supersedes it).
   */
  setContent: (doc: RichTextDoc | null) => void;
}

export interface RichTextEditorProps {
  /**
   * Content. Changes of this prop (realtime updates, a parent echoing `onChange`) are applied
   * as follows (not with `collaboration`, where the Yjs document is the source of truth):
   * - Not focused: applied immediately.
   * - Focused: never applied mid-edit, so the user's cursor and typing are not clobbered. The
   *   newest value is remembered and applied when the editor loses focus — before `onBlur` is
   *   called — unless the user changed the content since it was last in sync with `value`
   *   (their edits win; the parent decides what to save from `onBlur` / `onChange`). A value
   *   equal to the current content (an echo of `onChange`) counts as in sync.
   * Applied values never emit `onChange` and are not undoable (Mod+Z cannot revert someone
   * else's change). A `null` value never clears existing content. Use the handle's
   * `setContent` to replace the content while focused.
   */
  value?: RichTextDoc | null;
  onChange?: (doc: RichTextDoc) => void;
  onBlur?: (doc: RichTextDoc) => void;
  /** Called on Mod+Enter (e.g. submit a comment). */
  onSubmit?: (doc: RichTextDoc) => void;
  editable?: boolean;
  placeholder?: string;
  autoFocus?: boolean;
  ariaLabel?: string;
  variant?: 'minimal' | 'full';
  /** 'markdown': only marks a plain-text Markdown body can store (no underline / highlight). */
  markSet?: 'rich' | 'markdown';
  /** Enables @mentions of organization members. */
  orgId?: string | null;
  collaboration?: CollaborationConfig | null;
  className?: string;
  contentClassName?: string;
  /** Extra toolbar area rendered under the content (e.g. submit buttons). */
  footer?: ReactNode;
}

const EMPTY: RichTextDoc = { type: 'doc', content: [{ type: 'paragraph' }] };

const serialize = (editor: Editor): string => JSON.stringify(editor.getJSON());

/**
 * Replace the whole document without emitting `onChange` and without an undo step; the
 * selection is kept (clamped to the new document) so a focused user keeps their place.
 */
function replaceContent(editor: Editor, doc: RichTextDoc): void {
  const { from } = editor.state.selection;
  editor
    .chain()
    .command(({ tr }) => {
      tr.setMeta('addToHistory', false);
      return true;
    })
    .setContent(doc, { emitUpdate: false })
    .command(({ tr }) => {
      tr.setSelection(TextSelection.near(tr.doc.resolve(Math.min(from, tr.doc.content.size))));
      return true;
    })
    .run();
}

/**
 * Sync state between the `value` prop and the editor content: `baseline` is the content (as
 * serialized editor JSON) when it was last in sync with `value`; `pending` is a newer value
 * received while the editor had focus (applied on blur).
 */
interface ValueSync {
  baseline: string | null;
  pending: string | null;
}

/** The editor content is in sync with `value` again: remember it as the baseline. */
function markInSync(sync: ValueSync, editor: Editor): void {
  sync.baseline = serialize(editor);
  sync.pending = null;
}

/** Apply an external value (serialized) if it differs from the content. */
function applyValue(sync: ValueSync, editor: Editor, serialized: string): void {
  if (serialize(editor) !== serialized)
    replaceContent(editor, JSON.parse(serialized) as RichTextDoc);
  markInSync(sync, editor);
}

function useMentionSearch(orgId: string | null | undefined) {
  const cache = useRef(new Map<string, { at: number; items: SuggestionItem[] }>());
  return useCallback(
    async (query: string): Promise<SuggestionItem[]> => {
      if (!orgId) return [];
      const key = query.trim().toLowerCase();
      const hit = cache.current.get(key);
      if (hit && Date.now() - hit.at < 30_000) return hit.items;
      try {
        const res = await http.get<{ data: Member[] }>(orgPath(orgId, 'members'), {
          q: key || undefined,
          limit: 8,
        });
        const items = res.data.map((m) => ({
          id: m.userId,
          title: m.name,
          description: m.email ?? undefined,
        }));
        cache.current.set(key, { at: Date.now(), items });
        return items;
      } catch {
        return [];
      }
    },
    [orgId],
  );
}

/**
 * Shared rich text editor (Tiptap). Produces ProseMirror JSON matching the server's
 * `sanitizeRichText` allow-list. Supports slash commands, @mentions, a selection bubble menu
 * and optional Yjs collaboration with remote carets.
 */
export const RichTextEditor = forwardRef<RichTextEditorHandle, RichTextEditorProps>(
  function RichTextEditor(
    {
      value,
      onChange,
      onBlur,
      onSubmit,
      editable = true,
      placeholder,
      autoFocus = false,
      ariaLabel,
      variant = 'full',
      markSet = 'rich',
      orgId,
      collaboration,
      className,
      contentClassName,
      footer,
    },
    ref,
  ) {
    const t = useT();
    const search = useMentionSearch(orgId);
    const slashLabels = useMemo<SlashLabels>(
      () => ({
        paragraph: {
          title: t('editor.blocks.paragraph.title'),
          description: t('editor.blocks.paragraph.description'),
        },
        heading1: {
          title: t('editor.blocks.heading1.title'),
          description: t('editor.blocks.heading1.description'),
        },
        heading2: {
          title: t('editor.blocks.heading2.title'),
          description: t('editor.blocks.heading2.description'),
        },
        heading3: {
          title: t('editor.blocks.heading3.title'),
          description: t('editor.blocks.heading3.description'),
        },
        bulletList: {
          title: t('editor.blocks.bulletList.title'),
          description: t('editor.blocks.bulletList.description'),
        },
        orderedList: {
          title: t('editor.blocks.orderedList.title'),
          description: t('editor.blocks.orderedList.description'),
        },
        taskList: {
          title: t('editor.blocks.taskList.title'),
          description: t('editor.blocks.taskList.description'),
        },
        blockquote: {
          title: t('editor.blocks.blockquote.title'),
          description: t('editor.blocks.blockquote.description'),
        },
        codeBlock: {
          title: t('editor.blocks.codeBlock.title'),
          description: t('editor.blocks.codeBlock.description'),
        },
        table: {
          title: t('editor.blocks.table.title'),
          description: t('editor.blocks.table.description'),
        },
        divider: {
          title: t('editor.blocks.divider.title'),
          description: t('editor.blocks.divider.description'),
        },
      }),
      [t],
    );

    // Callbacks change identity every render; keep the latest in refs so the editor is not rebuilt.
    const handlers = useRef({ onChange, onBlur, onSubmit });
    useEffect(() => {
      handlers.current = { onChange, onBlur, onSubmit };
    });
    const sync = useRef<ValueSync>({ baseline: null, pending: null });

    const extensions = useMemo(
      () =>
        buildExtensions({
          variant,
          markSet,
          placeholder: placeholder ?? t('editor.placeholder'),
          slash:
            variant === 'full' ? { labels: slashLabels, popupLabel: t('editor.slashLabel') } : null,
          mentions: orgId ? { search, popupLabel: t('editor.mentionLabel') } : null,
          collaboration,
        }),
      [variant, markSet, placeholder, slashLabels, orgId, search, collaboration, t],
    );

    const editor = useEditor(
      {
        extensions,
        immediatelyRender: false,
        editable,
        autofocus: autoFocus ? 'end' : false,
        // With collaboration the Yjs document is the source of truth.
        content: collaboration ? undefined : (value ?? EMPTY),
        editorProps: {
          attributes: {
            role: 'textbox',
            'aria-multiline': 'true',
            'aria-label': ariaLabel ?? t('editor.label'),
            class: cn('nx-prose min-h-[3rem] outline-none', contentClassName),
          },
          handleKeyDown: (view, event) => {
            if (
              event.key === 'Enter' &&
              (event.metaKey || event.ctrlKey) &&
              handlers.current.onSubmit
            ) {
              event.preventDefault();
              handlers.current.onSubmit(view.state.doc.toJSON() as RichTextDoc);
              return true;
            }
            return false;
          },
        },
        onUpdate: ({ editor: e }) => handlers.current.onChange?.(e.getJSON() as RichTextDoc),
        onBlur: ({ editor: e }) => {
          // A value that arrived while focused: apply it unless the user edited since the
          // last sync (then their content stays). Before onBlur, so the parent sees it.
          const { pending, baseline } = sync.current;
          sync.current.pending = null;
          if (pending !== null && !e.isDestroyed && serialize(e) === baseline)
            applyValue(sync.current, e, pending);
          handlers.current.onBlur?.(e.getJSON() as RichTextDoc);
        },
      },
      [extensions],
    );

    useEffect(() => {
      editor?.setEditable(editable);
    }, [editor, editable]);

    // A new editor instance starts in sync with the value it was created from.
    useEffect(() => {
      if (editor) markInSync(sync.current, editor);
    }, [editor]);

    // Apply external value changes (e.g. a realtime update): now when not focused, on blur
    // otherwise (see `value`).
    const serialized = value ? JSON.stringify(value) : null;
    useEffect(() => {
      if (!editor || collaboration || serialized === null) return;
      if (!editor.isFocused) applyValue(sync.current, editor, serialized);
      else if (serialize(editor) === serialized) markInSync(sync.current, editor);
      else sync.current.pending = serialized;
    }, [editor, serialized, collaboration]);

    useImperativeHandle(
      ref,
      () => ({
        focus: () => editor?.commands.focus('end'),
        clear: () => editor?.commands.clearContent(true),
        getJSON: () => (editor ? (editor.getJSON() as RichTextDoc) : null),
        isEmpty: () => editor?.isEmpty ?? true,
        setContent: (doc) => {
          if (!editor || collaboration) return;
          replaceContent(editor, doc ?? EMPTY);
          markInSync(sync.current, editor);
        },
      }),
      [editor, collaboration],
    );

    return (
      <div className={cn('nx-editor relative', className)}>
        {editor && editable ? <FormattingMenu editor={editor} /> : null}
        <EditorContent editor={editor} />
        {footer}
      </div>
    );
  },
);

function MenuButton({
  label,
  active,
  onClick,
  children,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={active}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className={cn(
        'inline-flex size-7 items-center justify-center rounded text-fg-muted hover:bg-surface-hover hover:text-fg',
        active && 'bg-accent-soft text-accent',
      )}
    >
      {children}
    </button>
  );
}

function FormattingMenu({ editor }: { editor: Editor }) {
  const t = useT();
  const [linkOpen, setLinkOpen] = useState(false);
  const [href, setHref] = useState('');
  const [linkError, setLinkError] = useState<string | null>(null);
  // Only offer marks this editor's schema has (chat bodies store no underline / highlight).
  const hasUnderline = 'underline' in editor.schema.marks;
  const hasHighlight = 'highlight' in editor.schema.marks;
  const state = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      bold: e.isActive('bold'),
      italic: e.isActive('italic'),
      strike: e.isActive('strike'),
      underline: e.isActive('underline'),
      code: e.isActive('code'),
      highlight: e.isActive('highlight'),
      link: e.isActive('link'),
      currentHref: (e.getAttributes('link').href as string | undefined) ?? '',
    }),
  });

  const applyLink = () => {
    if (!href.trim()) {
      editor.chain().focus().extendMarkRange('link').unsetLink().run();
      setLinkOpen(false);
      return;
    }
    const url = safeUrl(/^[a-z]+:|^\/|^#/i.test(href.trim()) ? href : `https://${href.trim()}`);
    if (!url) {
      setLinkError(t('editor.invalidLink'));
      return;
    }
    editor.chain().focus().extendMarkRange('link').setLink({ href: url }).run();
    setLinkOpen(false);
  };

  return (
    <BubbleMenu
      editor={editor}
      shouldShow={({ editor: e, from, to }) => from !== to && !e.isActive('codeBlock')}
      options={{ onHide: () => setLinkOpen(false) }}
      className="z-50"
    >
      <div
        role="toolbar"
        aria-label={t('editor.toolbar')}
        className="flex items-center gap-0.5 rounded-lg border border-border bg-surface p-1 shadow-card"
      >
        {linkOpen ? (
          <form
            className="flex items-center gap-1"
            onSubmit={(e) => {
              e.preventDefault();
              applyLink();
            }}
          >
            <label className="sr-only" htmlFor="nx-link-input">
              {t('editor.linkPrompt')}
            </label>
            <input
              id="nx-link-input"
              autoFocus
              value={href}
              onChange={(e) => {
                setHref(e.target.value);
                setLinkError(null);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  e.preventDefault();
                  setLinkOpen(false);
                  editor.commands.focus();
                }
              }}
              placeholder="https://"
              aria-invalid={linkError ? true : undefined}
              aria-describedby={linkError ? 'nx-link-error' : undefined}
              className="h-7 w-56 rounded border border-border bg-bg px-2 text-sm"
            />
            <button type="submit" className="h-7 rounded bg-accent px-2 text-xs text-accent-fg">
              {t('common.save')}
            </button>
            {linkError ? (
              <span id="nx-link-error" role="alert" className="text-xs text-danger">
                {linkError}
              </span>
            ) : null}
          </form>
        ) : (
          <>
            <MenuButton
              label={t('editor.bold')}
              active={state.bold}
              onClick={() => editor.chain().focus().toggleBold().run()}
            >
              <Bold className="size-4" />
            </MenuButton>
            <MenuButton
              label={t('editor.italic')}
              active={state.italic}
              onClick={() => editor.chain().focus().toggleItalic().run()}
            >
              <Italic className="size-4" />
            </MenuButton>
            {hasUnderline ? (
              <MenuButton
                label={t('editor.underline')}
                active={state.underline}
                onClick={() => editor.chain().focus().toggleUnderline().run()}
              >
                <UnderlineIcon className="size-4" />
              </MenuButton>
            ) : null}
            <MenuButton
              label={t('editor.strike')}
              active={state.strike}
              onClick={() => editor.chain().focus().toggleStrike().run()}
            >
              <Strikethrough className="size-4" />
            </MenuButton>
            <MenuButton
              label={t('editor.code')}
              active={state.code}
              onClick={() => editor.chain().focus().toggleCode().run()}
            >
              <Code className="size-4" />
            </MenuButton>
            {hasHighlight ? (
              <MenuButton
                label={t('editor.highlight')}
                active={state.highlight}
                onClick={() => editor.chain().focus().toggleHighlight().run()}
              >
                <Highlighter className="size-4" />
              </MenuButton>
            ) : null}
            <MenuButton
              label={state.link ? t('editor.removeLink') : t('editor.link')}
              active={state.link}
              onClick={() => {
                if (state.link) {
                  editor.chain().focus().extendMarkRange('link').unsetLink().run();
                  return;
                }
                setHref(state.currentHref);
                setLinkError(null);
                setLinkOpen(true);
              }}
            >
              <LinkIcon className="size-4" />
            </MenuButton>
          </>
        )}
      </div>
    </BubbleMenu>
  );
}
