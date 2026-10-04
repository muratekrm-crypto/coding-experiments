import { isSafeUrl, type RichTextNode } from '@nexus/shared/rich-text';
import { Fragment } from 'react';
import { cn } from '@/lib/cn';

/*
 * Read-only rich text, rendered straight from the stored ProseMirror JSON to React
 * elements: no HTML strings, no dangerouslySetInnerHTML, unknown nodes are dropped and
 * links are checked against the same URL policy as the server sanitizer.
 */

function renderMarks(text: string, marks: RichTextNode['marks'], key: number): React.ReactNode {
  let node: React.ReactNode = text;
  for (const mark of marks ?? []) {
    switch (mark.type) {
      case 'bold':
        node = <strong>{node}</strong>;
        break;
      case 'italic':
        node = <em>{node}</em>;
        break;
      case 'strike':
        node = <s>{node}</s>;
        break;
      case 'underline':
        node = <u>{node}</u>;
        break;
      case 'code':
        node = <code>{node}</code>;
        break;
      case 'link': {
        const href = typeof mark.attrs?.['href'] === 'string' ? mark.attrs['href'] : '';
        if (isSafeUrl(href)) {
          const external = !href.startsWith('/') && !href.startsWith('#');
          node = (
            <a
              href={href}
              {...(external ? { target: '_blank', rel: 'noopener noreferrer nofollow' } : {})}
            >
              {node}
            </a>
          );
        }
        break;
      }
    }
  }
  return <Fragment key={key}>{node}</Fragment>;
}

function renderNode(
  node: RichTextNode,
  key: number,
  mentionName: (id: string) => string | undefined,
): React.ReactNode {
  const children = (node.content ?? []).map((c, i) => renderNode(c, i, mentionName));
  const attrs = node.attrs ?? {};
  switch (node.type) {
    case 'doc':
      return <Fragment key={key}>{children}</Fragment>;
    case 'paragraph':
      return <p key={key}>{children.length ? children : <br />}</p>;
    case 'text':
      return renderMarks(node.text ?? '', node.marks, key);
    case 'heading': {
      const level = Math.min(4, Math.max(1, Number(attrs['level']) || 1));
      const Tag = `h${level}` as 'h1' | 'h2' | 'h3' | 'h4';
      return <Tag key={key}>{children}</Tag>;
    }
    case 'bulletList':
      return <ul key={key}>{children}</ul>;
    case 'orderedList':
      return (
        <ol key={key} start={typeof attrs['start'] === 'number' ? attrs['start'] : undefined}>
          {children}
        </ol>
      );
    case 'listItem':
      return <li key={key}>{children}</li>;
    case 'taskList':
      return (
        <ul key={key} data-type="taskList">
          {children}
        </ul>
      );
    case 'taskItem':
      return (
        <li key={key} data-checked={attrs['checked'] === true ? 'true' : 'false'}>
          <span>
            <input
              type="checkbox"
              checked={attrs['checked'] === true}
              readOnly
              disabled
              tabIndex={-1}
            />
          </span>
          <div>{children}</div>
        </li>
      );
    case 'codeBlock':
      return (
        <pre key={key}>
          <code>{children}</code>
        </pre>
      );
    case 'blockquote':
      return <blockquote key={key}>{children}</blockquote>;
    case 'horizontalRule':
      return <hr key={key} />;
    case 'hardBreak':
      return <br key={key} />;
    case 'table':
      return (
        <table key={key}>
          <tbody>{children}</tbody>
        </table>
      );
    case 'tableRow':
      return <tr key={key}>{children}</tr>;
    case 'tableHeader':
      return <th key={key}>{children}</th>;
    case 'tableCell':
      return <td key={key}>{children}</td>;
    case 'mention': {
      const id = typeof attrs['id'] === 'string' ? attrs['id'] : '';
      const label = mentionName(id) ?? (typeof attrs['label'] === 'string' ? attrs['label'] : '?');
      return (
        <span key={key} className="mention" data-mention-id={id}>
          @{label}
        </span>
      );
    }
    case 'image': {
      const src = typeof attrs['src'] === 'string' ? attrs['src'] : '';
      if (!/^\/api\/v1\/attachments\/[0-9a-f-]{36}\/content$/i.test(src)) return null;
      return (
        // eslint-disable-next-line @next/next/no-img-element -- authenticated attachment content, not optimizable
        <img
          key={key}
          src={src}
          alt={typeof attrs['alt'] === 'string' ? attrs['alt'] : ''}
          loading="lazy"
        />
      );
    }
    default:
      return null;
  }
}

export function RichTextView({
  doc,
  className,
  mentionName = () => undefined,
}: {
  doc: unknown;
  className?: string;
  mentionName?: (id: string) => string | undefined;
}) {
  if (!doc || typeof doc !== 'object') return null;
  return (
    <div className={cn('prose-nexus', className)}>
      {renderNode(doc as RichTextNode, 0, mentionName)}
    </div>
  );
}

/** True when a document has no visible content. */
export function isEmptyDoc(doc: unknown): boolean {
  if (!doc || typeof doc !== 'object') return true;
  const walk = (n: RichTextNode): boolean =>
    (n.type === 'text' && (n.text ?? '').trim().length > 0) ||
    n.type === 'mention' ||
    n.type === 'image' ||
    n.type === 'horizontalRule' ||
    (n.content ?? []).some(walk);
  return !walk(doc as RichTextNode);
}
