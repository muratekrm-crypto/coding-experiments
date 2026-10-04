import { Fragment, type ReactNode } from 'react';
import { safeUrl, type RichTextMark, type RichTextNode } from '@nexus/shared';
import { cn } from '@/lib/utils/cn';

export interface RichTextViewProps {
  doc: RichTextNode | null | undefined;
  className?: string;
  /** Custom mention rendering (e.g. a link to the user or issue). */
  renderMention?: (attrs: { id: string; label: string; kind: string }) => ReactNode;
  emptyFallback?: ReactNode;
}

const str = (v: unknown, fallback = ''): string => (typeof v === 'string' ? v : fallback);
const num = (v: unknown): number | undefined =>
  typeof v === 'number' && Number.isFinite(v) ? v : undefined;
const ALIGN = new Set(['left', 'center', 'right', 'justify']);
const alignStyle = (attrs: RichTextNode['attrs']) => {
  const a = str(attrs?.textAlign);
  return ALIGN.has(a) ? { textAlign: a as 'left' | 'center' | 'right' | 'justify' } : undefined;
};
const HIGHLIGHT_RE = /^(#[0-9a-fA-F]{3,8}|[a-z]+)$/;

function applyMark(mark: RichTextMark, child: ReactNode, key: number): ReactNode {
  switch (mark.type) {
    case 'bold':
      return <strong key={key}>{child}</strong>;
    case 'italic':
      return <em key={key}>{child}</em>;
    case 'strike':
      return <s key={key}>{child}</s>;
    case 'underline':
      return <u key={key}>{child}</u>;
    case 'code':
      return <code key={key}>{child}</code>;
    case 'subscript':
      return <sub key={key}>{child}</sub>;
    case 'superscript':
      return <sup key={key}>{child}</sup>;
    case 'highlight': {
      const color = str(mark.attrs?.color);
      return (
        <mark key={key} style={HIGHLIGHT_RE.test(color) ? { backgroundColor: color } : undefined}>
          {child}
        </mark>
      );
    }
    case 'link': {
      const href = safeUrl(mark.attrs?.href);
      if (!href) return child;
      const external = !href.startsWith('/') && !href.startsWith('#');
      return (
        <a
          key={key}
          href={href}
          {...(external ? { target: '_blank', rel: 'noopener noreferrer nofollow' } : {})}
        >
          {child}
        </a>
      );
    }
    default:
      return child; // unknown marks are ignored, never rendered as markup
  }
}

function renderNode(
  node: RichTextNode,
  key: number | string,
  ctx: Pick<RichTextViewProps, 'renderMention'>,
): ReactNode {
  const children = () => node.content?.map((c, i) => renderNode(c, i, ctx));
  switch (node.type) {
    case 'doc':
      return <Fragment key={key}>{children()}</Fragment>;
    case 'text': {
      let out: ReactNode = node.text ?? '';
      node.marks?.forEach((m, i) => {
        out = applyMark(m, out, i);
      });
      return <Fragment key={key}>{out}</Fragment>;
    }
    case 'paragraph':
      return (
        <p key={key} style={alignStyle(node.attrs)}>
          {children()}
        </p>
      );
    case 'heading': {
      const level = Math.min(6, Math.max(1, num(node.attrs?.level) ?? 1));
      const Tag = `h${level}` as 'h1';
      return (
        <Tag key={key} style={alignStyle(node.attrs)}>
          {children()}
        </Tag>
      );
    }
    case 'bulletList':
      return <ul key={key}>{children()}</ul>;
    case 'orderedList':
      return (
        <ol key={key} start={num(node.attrs?.start)}>
          {children()}
        </ol>
      );
    case 'listItem':
      return <li key={key}>{children()}</li>;
    case 'taskList':
      return (
        <ul key={key} data-type="taskList">
          {children()}
        </ul>
      );
    case 'taskItem': {
      const checked = node.attrs?.checked === true;
      return (
        <li key={key} data-checked={checked}>
          <input
            type="checkbox"
            checked={checked}
            readOnly
            disabled
            aria-label={checked ? 'Done' : 'Not done'}
            className="mt-1"
          />
          <div className="min-w-0 flex-1">{children()}</div>
        </li>
      );
    }
    case 'codeBlock':
      return (
        <pre key={key} data-language={str(node.attrs?.language) || undefined}>
          <code>{node.content?.map((c) => c.text ?? '').join('')}</code>
        </pre>
      );
    case 'blockquote':
      return <blockquote key={key}>{children()}</blockquote>;
    case 'horizontalRule':
      return <hr key={key} />;
    case 'hardBreak':
      return <br key={key} />;
    case 'table':
      return (
        <div key={key} className="overflow-x-auto">
          <table>
            <tbody>{children()}</tbody>
          </table>
        </div>
      );
    case 'tableRow':
      return <tr key={key}>{children()}</tr>;
    case 'tableHeader':
    case 'tableCell': {
      const Tag = node.type === 'tableHeader' ? 'th' : 'td';
      return (
        <Tag
          key={key}
          colSpan={num(node.attrs?.colspan)}
          rowSpan={num(node.attrs?.rowspan)}
          scope={Tag === 'th' ? 'col' : undefined}
        >
          {children()}
        </Tag>
      );
    }
    case 'mention': {
      const attrs = {
        id: str(node.attrs?.id),
        label: str(node.attrs?.label),
        kind: str(node.attrs?.kind, 'user'),
      };
      return (
        <Fragment key={key}>
          {ctx.renderMention ? (
            ctx.renderMention(attrs)
          ) : (
            <span className="mention" data-kind={attrs.kind}>
              @{attrs.label}
            </span>
          )}
        </Fragment>
      );
    }
    case 'image': {
      const src = safeUrl(node.attrs?.src);
      if (!src) return null;
      return (
        // eslint-disable-next-line @next/next/no-img-element -- user content from our own storage
        <img
          key={key}
          src={src}
          alt={str(node.attrs?.alt)}
          title={str(node.attrs?.title) || undefined}
          loading="lazy"
          className="max-w-full rounded"
        />
      );
    }
    case 'details':
      return <details key={key}>{children()}</details>;
    case 'detailsSummary':
      return <summary key={key}>{children()}</summary>;
    case 'detailsContent':
      return <div key={key}>{children()}</div>;
    default:
      return null; // unknown nodes are dropped
  }
}

/**
 * Read-only renderer for stored rich text. Builds React elements from the JSON tree (no
 * innerHTML), renders only allow-listed nodes/marks and re-validates every URL.
 */
export function RichTextView({
  doc,
  className,
  renderMention,
  emptyFallback = null,
}: RichTextViewProps) {
  const isEmpty =
    !doc?.content?.length ||
    (doc.content.length === 1 && doc.content[0]?.type === 'paragraph' && !doc.content[0].content);
  if (isEmpty) return <>{emptyFallback}</>;
  return (
    <div className={cn('nx-prose', className)}>{renderNode(doc, 'root', { renderMention })}</div>
  );
}
