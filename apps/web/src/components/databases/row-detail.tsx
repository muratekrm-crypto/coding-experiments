'use client';

import { Archive, Trash2 } from 'lucide-react';
import { Popover as P } from 'radix-ui';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Dialog } from '@/components/ui/dialog';
import { Input, Textarea } from '@/components/ui/input';
import { Checkbox, Skeleton } from '@/components/ui/misc';
import { Select } from '@/components/ui/select';
import { toast } from '@/components/ui/toast';
import { ApiError } from '@/lib/api/client';
import { useRow, useRowMutations } from '@/lib/api/databases';
import { useMembers } from '@/lib/api/org-data';
import { useI18n } from '@/lib/i18n/provider';
import { CellDisplay, ChoiceEditor, useFormatContext } from './cells';
import {
  cellOf,
  cellPatch,
  editableText,
  parseCellInput,
  withCell,
  type CellInput,
  type Database,
  type DatabaseProperty,
  type DatabaseRow,
} from './model';
import { PropertyTypeIcon } from './property-type-icon';

const NONE = '__none__';

/**
 * Row detail panel: every property editable with a type-appropriate control (changes are
 * saved as they are made), plus archive / delete. Focus is trapped while open and returns to
 * the opener on close.
 */
export function RowDetail({
  db,
  rowId,
  onClose,
  properties,
  canEdit,
  createOption,
}: {
  db: Database;
  rowId: string;
  onClose: () => void;
  properties: DatabaseProperty[];
  canEdit: boolean;
  createOption: (prop: DatabaseProperty, name: string) => Promise<string | null>;
}) {
  const { t, formatDate } = useI18n();
  const row = useRow(db.id, rowId);
  const { update, remove, restore } = useRowMutations(db.id);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const fail = (err: unknown) =>
    toast.error(err instanceof ApiError ? err.message : t('docs.db.saveFailed'));
  const data = row.data;

  /** Archive and close the panel; the toast can undo it (also possible from Archived rows). */
  const archive = (r: DatabaseRow) =>
    remove.mutate(
      { rowId: r.id, action: 'archive' },
      {
        onSuccess: () => {
          toast.success(t('docs.db.rowArchived'), {
            action: {
              label: t('docs.db.restoreRow'),
              // mutateAsync: the panel is closed (unmounted) by the time the user clicks.
              onClick: () =>
                void restore
                  .mutateAsync(r.id)
                  .then(() => toast.success(t('docs.db.rowRestored')))
                  .catch(fail),
            },
          });
          onClose();
        },
        onError: fail,
      },
    );

  const commit = (r: DatabaseRow, prop: DatabaseProperty, value: CellInput) =>
    update.mutate(
      { rowId: r.id, body: cellPatch(prop, value), optimistic: withCell(r, prop, value) },
      { onError: fail },
    );

  return (
    <Dialog
      open
      onOpenChange={(o) => {
        if (!o) onClose();
      }}
      title={data?.title || t('docs.untitled')}
      className="sm:left-auto sm:right-4 sm:top-4 sm:h-[calc(100dvh-2rem)] sm:max-h-none sm:w-[min(520px,calc(100vw-2rem))] sm:translate-x-0"
      footer={
        canEdit && data ? (
          <>
            <Button
              variant="ghost"
              leftIcon={<Archive aria-hidden="true" className="h-4 w-4" />}
              onClick={() => archive(data)}
            >
              {t('docs.db.archiveRow')}
            </Button>
            <Button
              variant="ghost"
              className="text-danger"
              leftIcon={<Trash2 aria-hidden="true" className="h-4 w-4" />}
              onClick={() => setConfirmDelete(true)}
            >
              {t('docs.db.deleteRow')}
            </Button>
          </>
        ) : undefined
      }
    >
      {!data ? (
        <Skeleton className="h-40 w-full" />
      ) : (
        <div className="flex flex-col gap-4">
          {canEdit ? (
            <TitleField
              key={data.title}
              row={data}
              onCommit={(v) => commit(data, titleProp(properties), v)}
            />
          ) : null}
          <dl className="flex flex-col gap-3">
            {properties
              .filter((p) => !p.isTitle)
              .map((p) => (
                <div
                  key={p.id}
                  className="grid grid-cols-1 gap-1 sm:grid-cols-[9rem_1fr] sm:items-center"
                >
                  <dt className="flex items-center gap-1.5 text-sm text-fg-muted">
                    <PropertyTypeIcon prop={p} />
                    <span id={`rowprop-${p.id}`} className="truncate">
                      {p.name}
                    </span>
                  </dt>
                  <dd className="min-w-0">
                    <PropertyField
                      key={
                        ['text', 'number', 'url', 'date'].includes(p.type)
                          ? `${p.id}:${JSON.stringify(cellOf(data, p) ?? null)}`
                          : p.id
                      }
                      prop={p}
                      row={data}
                      canEdit={canEdit}
                      onCommit={(v) => commit(data, p, v)}
                      createOption={(name) => createOption(p, name)}
                    />
                  </dd>
                </div>
              ))}
          </dl>
          <p className="text-xs text-fg-subtle">
            {t('docs.db.createdAt', {
              when: formatDate(data.createdAt, { dateStyle: 'medium', timeStyle: 'short' }),
            })}
          </p>
        </div>
      )}
      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title={t('docs.db.deleteRowTitle', { title: data?.title || t('docs.untitled') })}
        body={t('docs.db.deleteRowBody')}
        confirmLabel={t('docs.db.deleteRow')}
        pending={remove.isPending}
        onConfirm={() => {
          if (!data) return;
          remove.mutate(
            { rowId: data.id, action: 'delete' },
            {
              onSuccess: () => {
                setConfirmDelete(false);
                toast.success(t('docs.db.rowDeleted'));
                onClose();
              },
              onError: fail,
            },
          );
        }}
      />
    </Dialog>
  );
}

function titleProp(properties: DatabaseProperty[]): DatabaseProperty {
  return properties.find((p) => p.isTitle)!;
}

function TitleField({ row, onCommit }: { row: DatabaseRow; onCommit: (v: string) => void }) {
  const { t } = useI18n();
  const [value, setValue] = useState(row.title);
  const save = () => {
    if (value.trim() !== row.title) onCommit(value.trim());
  };
  return (
    <Input
      aria-label={t('docs.db.rowTitle')}
      value={value}
      placeholder={t('docs.untitled')}
      maxLength={255}
      onChange={(e) => setValue(e.target.value)}
      onBlur={save}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          save();
        }
      }}
      className="h-10 text-lg font-semibold"
    />
  );
}

function PropertyField({
  prop,
  row,
  canEdit,
  onCommit,
  createOption,
}: {
  prop: DatabaseProperty;
  row: DatabaseRow;
  canEdit: boolean;
  onCommit: (v: CellInput) => void;
  createOption: (name: string) => Promise<string | null>;
}) {
  const { t } = useI18n();
  const ctx = useFormatContext();
  const members = useMembers();
  const value = cellOf(row, prop);
  const labelledBy = `rowprop-${prop.id}`;
  const [text, setText] = useState(editableText(prop, value));
  const [error, setError] = useState<string | null>(null);
  const [choosing, setChoosing] = useState(false);

  if (!canEdit) {
    return (
      <div className="min-h-8 py-1 text-sm">
        <CellDisplay
          prop={prop}
          value={value}
          ctx={ctx}
          placeholder={<span className="text-fg-subtle">{t('docs.db.empty')}</span>}
        />
      </div>
    );
  }

  const commitText = () => {
    const parsed = parseCellInput(prop.type, text);
    if (!parsed.ok) {
      setError(t(`docs.db.invalid.${parsed.error}`));
      return;
    }
    setError(null);
    const current = value ?? null;
    if (JSON.stringify(parsed.value) !== JSON.stringify(current === '' ? null : current))
      onCommit(parsed.value);
  };

  switch (prop.type) {
    case 'checkbox':
      return (
        <Checkbox checked={value === true} onCheckedChange={(v) => onCommit(v)} label={prop.name} />
      );
    case 'text':
      return (
        <Textarea
          aria-labelledby={labelledBy}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onBlur={commitText}
          className="min-h-9"
        />
      );
    case 'number':
    case 'url':
    case 'date':
      return (
        <div className="flex flex-col gap-1">
          <Input
            aria-labelledby={labelledBy}
            aria-invalid={error ? true : undefined}
            type={prop.type === 'date' ? 'date' : 'text'}
            inputMode={prop.type === 'number' ? 'decimal' : undefined}
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setError(null);
            }}
            onBlur={commitText}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                commitText();
              }
            }}
          />
          {error ? (
            <span role="alert" className="text-xs text-danger">
              {error}
            </span>
          ) : null}
        </div>
      );
    case 'select':
    case 'person': {
      const options =
        prop.type === 'person'
          ? (members.data ?? []).map((m) => ({ value: m.userId, label: m.name }))
          : (prop.config.options ?? []).map((o) => ({ value: o.id, label: o.name }));
      return (
        <Select
          aria-label={prop.name}
          value={typeof value === 'string' && value ? value : NONE}
          onValueChange={(v) => onCommit(v === NONE ? null : v)}
          options={[{ value: NONE, label: t('docs.db.none') }, ...options]}
        />
      );
    }
    case 'multi_select':
      return (
        <P.Root open={choosing} onOpenChange={setChoosing}>
          <P.Trigger asChild>
            <button
              type="button"
              aria-labelledby={labelledBy}
              aria-haspopup="listbox"
              className="flex min-h-9 w-full flex-wrap items-center gap-1 rounded-md border border-border bg-surface px-2 py-1 text-left text-sm"
            >
              <CellDisplay
                prop={prop}
                value={value}
                ctx={ctx}
                placeholder={<span className="text-fg-subtle">{t('docs.db.empty')}</span>}
              />
            </button>
          </P.Trigger>
          <P.Portal>
            <P.Content
              align="start"
              sideOffset={4}
              collisionPadding={8}
              className="z-50 rounded-lg border border-border bg-surface p-2 shadow-card"
            >
              <ChoiceEditor
                prop={prop}
                value={value}
                label={prop.name}
                onChange={onCommit}
                onClose={() => setChoosing(false)}
                onCreateOption={createOption}
              />
            </P.Content>
          </P.Portal>
        </P.Root>
      );
  }
}
