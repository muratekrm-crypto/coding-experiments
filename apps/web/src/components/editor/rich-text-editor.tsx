'use client';

import type { RichTextDoc } from '@nexus/shared/rich-text';
import Mention from '@tiptap/extension-mention';
import { TaskItem, TaskList } from '@tiptap/extension-list';
import { Placeholder } from '@tiptap/extensions';
import { EditorContent, useEditor, type Editor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import {
  Bold,
  Code,
  Heading2,
  Italic,
  Link2,
  List,
  ListChecks,
  ListOrdered,
  Quote,
  Strikethrough,
} from 'lucide-react';
import { useEffect } from 'react';
import { cn } from '@/lib/cn';
import { useT } from '@/lib/i18n';
import { mentionSuggestion, useLatest, type MentionCandidate } from './mention-suggestion';

/*
 * Rich text editor (TipTap) for issue descriptions, comments and project updates.
 * The schema matches the server's rich-text allowlist; the server sanitizes anyway.
 * Documents use the collaborative editor (collaborative-editor.tsx) instead.
 */

export function baseExtensions(options: {
  placeholder: string;
  mentions: () => MentionCandidate[];
  emptyMentions: string;
  history?: boolean;
}) {
  return [
    StarterKit.configure({
      heading: { levels: [1, 2, 3, 4] },
      ...(options.history === false ? { undoRedo: false } : {}),
      link: {
        openOnClick: false,
        autolink: true,
        protocols: ['http', 'https', 'mailto'],
        HTMLAttributes: { rel: 'noopener noreferrer nofollow', target: '_blank' },
        isAllowedUri: (url, ctx) =>
          ctx.defaultValidate(url) && /^(https?:|mailto:|\/(?!\/))/i.test(url),
      },
    }),
    Placeholder.configure({ placeholder: options.placeholder }),
    TaskList,
    TaskItem.configure({ nested: true }),
    Mention.configure({
      HTMLAttributes: { class: 'mention' },
      renderText: ({ node }) => `@${String(node.attrs['label'] ?? '')}`,
      renderHTML: ({ node }) => [
        'span',
        { class: 'mention', 'data-mention-id': node.attrs['id'] },
        `@${String(node.attrs['label'] ?? '')}`,
      ],
      suggestion: mentionSuggestion(options.mentions, options.emptyMentions),
    }),
  ];
}

export function EditorToolbar({
  editor,
  className,
}: {
  editor: Editor | null;
  className?: string;
}) {
  const t = useT();
  if (!editor) return null;
  const btn = (label: string, active: boolean, onClick: () => void, icon: React.ReactNode) => (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={active}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className={cn(
        'inline-flex h-7 w-7 items-center justify-center rounded text-muted hover:bg-surface-2 hover:text-fg',
        active && 'bg-surface-3 text-fg',
      )}
    >
      {icon}
    </button>
  );
  const chain = () => editor.chain().focus();
  return (
    <div
      role="toolbar"
      aria-label={t('editor.formatting')}
      className={cn('flex flex-wrap items-center gap-0.5', className)}
    >
      {btn(
        t('editor.bold'),
        editor.isActive('bold'),
        () => chain().toggleBold().run(),
        <Bold className="h-3.5 w-3.5" />,
      )}
      {btn(
        t('editor.italic'),
        editor.isActive('italic'),
        () => chain().toggleItalic().run(),
        <Italic className="h-3.5 w-3.5" />,
      )}
      {btn(
        t('editor.strike'),
        editor.isActive('strike'),
        () => chain().toggleStrike().run(),
        <Strikethrough className="h-3.5 w-3.5" />,
      )}
      {btn(
        t('editor.code'),
        editor.isActive('code'),
        () => chain().toggleCode().run(),
        <Code className="h-3.5 w-3.5" />,
      )}
      {btn(
        t('editor.heading'),
        editor.isActive('heading', { level: 2 }),
        () => chain().toggleHeading({ level: 2 }).run(),
        <Heading2 className="h-3.5 w-3.5" />,
      )}
      {btn(
        t('editor.bulletList'),
        editor.isActive('bulletList'),
        () => chain().toggleBulletList().run(),
        <List className="h-3.5 w-3.5" />,
      )}
      {btn(
        t('editor.orderedList'),
        editor.isActive('orderedList'),
        () => chain().toggleOrderedList().run(),
        <ListOrdered className="h-3.5 w-3.5" />,
      )}
      {btn(
        t('editor.taskList'),
        editor.isActive('taskList'),
        () => chain().toggleTaskList().run(),
        <ListChecks className="h-3.5 w-3.5" />,
      )}
      {btn(
        t('editor.quote'),
        editor.isActive('blockquote'),
        () => chain().toggleBlockquote().run(),
        <Quote className="h-3.5 w-3.5" />,
      )}
      {btn(
        t('editor.link'),
        editor.isActive('link'),
        () => {
          const previous = editor.getAttributes('link')['href'] as string | undefined;
          const url = window.prompt(t('editor.linkPrompt'), previous ?? 'https://');
          if (url === null) return;
          if (url.trim() === '') chain().extendMarkRange('link').unsetLink().run();
          else chain().extendMarkRange('link').setLink({ href: url.trim() }).run();
        },
        <Link2 className="h-3.5 w-3.5" />,
      )}
    </div>
  );
}

export function RichTextEditor({
  value,
  onChange,
  placeholder,
  mentions = [],
  editable = true,
  focusOnMount = false,
  onSubmit,
  toolbar = true,
  label,
  className,
  contentClassName,
  editorRef,
}: {
  value: RichTextDoc | null | undefined;
  onChange?: (doc: RichTextDoc) => void;
  placeholder?: string;
  mentions?: MentionCandidate[];
  editable?: boolean;
  /** Focus the editor when it appears (only for editors the user just opened). */
  focusOnMount?: boolean;
  /** Called on ⌘/Ctrl+Enter. */
  onSubmit?: () => void;
  toolbar?: boolean;
  /** Accessible name of the text box. */
  label: string;
  className?: string;
  contentClassName?: string;
  editorRef?: (editor: Editor | null) => void;
}) {
  const t = useT();
  const candidates = useLatest(mentions);
  const changeRef = useLatest(onChange);
  const submitRef = useLatest(onSubmit);
  const editor = useEditor({
    immediatelyRender: false,
    editable,
    autofocus: focusOnMount ? 'end' : false,
    extensions: baseExtensions({
      placeholder: placeholder ?? '',
      mentions: () => candidates.current,
      emptyMentions: t('common.empty'),
    }),
    content: value ?? undefined,
    editorProps: {
      attributes: {
        class: cn('prose-nexus min-h-[1.5em] outline-none', contentClassName),
        role: 'textbox',
        'aria-multiline': 'true',
        'aria-label': label,
      },
      handleKeyDown: (_view, event) => {
        if ((event.metaKey || event.ctrlKey) && event.key === 'Enter' && submitRef.current) {
          submitRef.current();
          return true;
        }
        return false;
      },
    },
    onUpdate: ({ editor: e }) => changeRef.current?.(e.getJSON() as RichTextDoc),
  });

  useEffect(() => {
    // emitUpdate=false: toggling editability is not a content change (it would
    // otherwise fire onUpdate and trigger autosaves of unchanged content).
    if (editor && editor.isEditable !== editable) editor.setEditable(editable, false);
  }, [editor, editable]);

  useEffect(() => {
    editorRef?.(editor);
    return () => editorRef?.(null);
  }, [editor, editorRef]);

  return (
    <div className={cn('flex flex-col gap-1', className)}>
      {toolbar && editable ? <EditorToolbar editor={editor} /> : null}
      <EditorContent editor={editor} />
    </div>
  );
}
