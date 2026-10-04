'use client';

import { ChevronRight } from 'lucide-react';
import { useId, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Select } from '@/components/ui/select';
import { Spinner } from '@/components/ui/spinner';
import { useChildren, useSpaces } from '@/lib/api/docs';
import { useT } from '@/lib/i18n/provider';
import { cn } from '@/lib/utils/cn';
import { DocIcon } from './doc-icon';
import type { DocNode, MoveTarget } from './tree-model';

/**
 * "Move to…" dialog: pick a space the user can write to and a parent page (or the top level).
 * The page itself and its subtree cannot be chosen (no cycles), and the page is appended
 * at the end of the chosen parent.
 */
export function MoveDialog({
  doc,
  open,
  onOpenChange,
  onMove,
}: {
  doc: Pick<DocNode, 'id' | 'spaceId' | 'parentId' | 'title'>;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onMove: (target: MoveTarget) => void;
}) {
  const t = useT();
  const spaces = useSpaces();
  const name = useId();
  const [spaceId, setSpaceId] = useState(doc.spaceId);
  const [parentId, setParentId] = useState<string | null>(doc.parentId);
  const writable = (spaces.data ?? []).filter(
    (s) => !s.archivedAt && (s.permissions.canCreateDocuments || s.id === doc.spaceId),
  );
  const unchanged = spaceId === doc.spaceId && parentId === doc.parentId;
  const title = doc.title || t('docs.untitled');

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={t('docs.move.title', { title })}
      footer={
        <>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            {t('common.cancel')}
          </Button>
          <Button
            variant="primary"
            disabled={unchanged}
            onClick={() => onMove({ spaceId, parentId, afterId: undefined })}
          >
            {t('docs.move.confirm')}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <Field label={t('docs.move.space')}>
          <Select
            value={spaceId}
            onValueChange={(v) => {
              setSpaceId(v);
              setParentId(null);
            }}
            options={writable.map((s) => ({
              value: s.id,
              label: `${s.icon ? `${s.icon} ` : ''}${s.name}`,
            }))}
          />
        </Field>
        <fieldset className="flex flex-col gap-1">
          <legend className="mb-1 text-sm font-medium">{t('docs.move.location')}</legend>
          <label className="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-surface-hover">
            <input
              type="radio"
              name={name}
              checked={parentId === null}
              onChange={() => setParentId(null)}
            />
            {t('docs.move.topLevel')}
          </label>
          <ParentOptions
            key={spaceId}
            spaceId={spaceId}
            parentId={null}
            level={0}
            excludeId={doc.id}
            selected={parentId}
            onSelect={setParentId}
            name={name}
          />
        </fieldset>
      </div>
    </Dialog>
  );
}

function ParentOptions(props: {
  spaceId: string;
  parentId: string | null;
  level: number;
  excludeId: string;
  selected: string | null;
  onSelect: (id: string) => void;
  name: string;
}) {
  const t = useT();
  const q = useChildren(props.spaceId, props.parentId);
  if (q.isLoading) return <Spinner className="ml-6 h-4 w-4" label={t('common.loading')} />;
  const list = (q.data ?? []).filter((d) => d.kind === 'page');
  if (list.length === 0) return null;
  return (
    <ul className="flex flex-col gap-0.5">
      {list.map((d) => (
        <ParentOption key={d.id} doc={d} {...props} />
      ))}
    </ul>
  );
}

function ParentOption({
  doc,
  ...props
}: {
  doc: DocNode;
  spaceId: string;
  level: number;
  excludeId: string;
  selected: string | null;
  onSelect: (id: string) => void;
  name: string;
}) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const disabled = doc.id === props.excludeId;
  const title = doc.title || t('docs.untitled');
  return (
    <li>
      <div className="flex items-center gap-1" style={{ paddingLeft: props.level * 16 }}>
        <button
          type="button"
          aria-expanded={open}
          aria-label={
            open ? t('docs.tree.collapseNamed', { title }) : t('docs.tree.expandNamed', { title })
          }
          disabled={!doc.hasChildren || disabled}
          onClick={() => setOpen(!open)}
          className="inline-flex h-6 w-6 items-center justify-center rounded text-fg-subtle hover:bg-surface-hover disabled:invisible"
        >
          <ChevronRight
            aria-hidden="true"
            className={cn('h-3.5 w-3.5 transition-transform', open && 'rotate-90')}
          />
        </button>
        <label
          className={cn(
            'flex min-w-0 flex-1 items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-surface-hover',
            disabled && 'opacity-50',
          )}
        >
          <input
            type="radio"
            name={props.name}
            disabled={disabled}
            checked={props.selected === doc.id}
            onChange={() => props.onSelect(doc.id)}
          />
          <DocIcon icon={doc.icon} />
          <span className="truncate">{title}</span>
          {disabled ? (
            <span className="text-xs text-fg-subtle">({t('docs.move.current')})</span>
          ) : null}
        </label>
      </div>
      {open && !disabled ? (
        <ParentOptions {...props} parentId={doc.id} level={props.level + 1} />
      ) : null}
    </li>
  );
}
