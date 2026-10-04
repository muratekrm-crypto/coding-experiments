'use client';

import { CUSTOM_FIELD_TYPES, type CustomFieldType } from '@nexus/shared';
import type { teamsContract } from '@nexus/shared/contracts';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowDown, ArrowUp, Pencil, Plus, SlidersHorizontal, Trash2, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Button, IconButton } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Dialog } from '@/components/ui/dialog';
import { Field, FormError } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Badge, EmptyState, Skeleton } from '@/components/ui/misc';
import { toast } from '@/components/ui/toast';
import { http, orgPath } from '@/lib/api/client';
import { dataKeys } from '@/lib/api/org-data';
import { useT } from '@/lib/i18n/provider';
import { useOrg } from '@/lib/org/org-provider';
import { useCustomFields } from './queries';
import { ColorDot, errorMessage, formErrors, nativeSelectClass, PRESET_COLORS } from './shared';
import { teamContext } from './teams/team-context';

type CustomField = teamsContract.CustomField;
interface OptionDraft {
  /** Existing option id (kept so values stored on issues stay valid). */
  id?: string;
  key: string;
  name: string;
  color: string;
}

let draftSeq = 0;
const newKey = () => `opt-${++draftSeq}`;

/** Custom issue field definitions: org-wide (no `team`) or one team's. */
export function CustomFieldsManager({ team }: { team?: teamsContract.Team }) {
  const t = useT();
  const { org, can } = useOrg();
  const orgId = org.organizationId;
  const queryClient = useQueryClient();
  const ctx = team ? teamContext(team) : null;
  const canManage = can('create', { kind: 'customField', team: ctx });
  const fields = useCustomFields(team?.id);
  const [editing, setEditing] = useState<CustomField | 'new' | null>(null);
  const [deleting, setDeleting] = useState<CustomField | null>(null);
  const remove = useMutation({
    mutationFn: (field: CustomField) => http.delete(orgPath(orgId, 'custom-fields', field.id)),
    onSuccess: async (_d, field) => {
      setDeleting(null);
      toast.success(t('admin.fields.deleted', { name: field.name }));
      await queryClient.invalidateQueries({ queryKey: dataKeys.customFields(orgId) });
    },
  });
  const rows = fields.data ?? [];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {team ? (
          <div>
            <h2 className="text-base font-semibold">{t('admin.fields.teamTitle')}</h2>
            <p className="text-sm text-fg-muted">{t('admin.fields.teamDescription')}</p>
          </div>
        ) : (
          <span />
        )}
        {canManage ? (
          <Button
            variant="primary"
            leftIcon={<Plus className="h-4 w-4" aria-hidden="true" />}
            onClick={() => setEditing('new')}
          >
            {t('admin.fields.create')}
          </Button>
        ) : null}
      </div>
      {fields.isLoading ? (
        <Skeleton className="h-32 w-full" />
      ) : fields.isError ? (
        <p role="alert" className="text-sm text-danger">
          {errorMessage(fields.error, t)}
        </p>
      ) : rows.length === 0 ? (
        <EmptyState
          icon={<SlidersHorizontal className="h-8 w-8" />}
          title={t('admin.fields.empty')}
          body={t('admin.fields.emptyBody')}
        />
      ) : (
        <ul
          aria-label={team ? t('admin.fields.teamTitle') : t('settings.customFields')}
          className="divide-y divide-border rounded-xl border border-border bg-surface"
        >
          {rows.map((field) => (
            <li key={field.id} className="flex flex-wrap items-center gap-3 px-3 py-2.5 sm:px-4">
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
                  <span className="truncate">{field.name}</span>
                  <Badge>{t(`admin.fields.types.${field.type}`)}</Badge>
                </p>
                {field.type === 'select' ? (
                  <p className="mt-1 flex flex-wrap gap-1">
                    {field.options.map((o) => (
                      <Badge key={o.id}>
                        <ColorDot color={o.color ?? null} className="h-2 w-2" />
                        {o.name}
                      </Badge>
                    ))}
                  </p>
                ) : null}
              </div>
              {canManage ? (
                <span className="flex items-center gap-0.5">
                  <IconButton
                    size="icon-sm"
                    label={t('admin.fields.editNamed', { name: field.name })}
                    icon={<Pencil className="h-3.5 w-3.5" />}
                    onClick={() => setEditing(field)}
                  />
                  <IconButton
                    size="icon-sm"
                    className="text-danger"
                    label={t('admin.fields.deleteNamed', { name: field.name })}
                    icon={<Trash2 className="h-3.5 w-3.5" />}
                    onClick={() => setDeleting(field)}
                  />
                </span>
              ) : null}
            </li>
          ))}
        </ul>
      )}
      <FieldDialog
        key={editing === null ? 'closed' : editing === 'new' ? 'new' : editing.id}
        field={editing === 'new' ? null : editing}
        open={editing !== null}
        teamId={team?.id ?? null}
        onClose={() => setEditing(null)}
      />
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(o) => {
          if (!o) {
            setDeleting(null);
            remove.reset();
          }
        }}
        title={t('admin.fields.deleteTitle', { name: deleting?.name ?? '' })}
        body={t('admin.fields.deleteBody')}
        confirmLabel={t('common.delete')}
        confirmText={deleting?.name}
        pending={remove.isPending}
        onConfirm={() => deleting && remove.mutate(deleting)}
      >
        <FormError message={remove.error ? errorMessage(remove.error, t) : null} />
      </ConfirmDialog>
    </div>
  );
}

function FieldDialog({
  field,
  open,
  teamId,
  onClose,
}: {
  field: CustomField | null;
  open: boolean;
  teamId: string | null;
  onClose: () => void;
}) {
  const t = useT();
  const { org } = useOrg();
  const orgId = org.organizationId;
  const queryClient = useQueryClient();
  const [name, setName] = useState(field?.name ?? '');
  const [type, setType] = useState<CustomFieldType>(field?.type ?? 'text');
  const [options, setOptions] = useState<OptionDraft[]>(
    field?.options.map((o) => ({ id: o.id, key: o.id, name: o.name, color: o.color ?? '' })) ?? [],
  );
  const optionPayload = () =>
    options
      .filter((o) => o.name.trim())
      .map((o) => ({
        ...(o.id ? { id: o.id } : {}),
        name: o.name.trim(),
        ...(o.color ? { color: o.color } : {}),
      }));
  const save = useMutation({
    mutationFn: () =>
      field
        ? http.patch<{ data: CustomField }>(orgPath(orgId, 'custom-fields', field.id), {
            name: name.trim(),
            ...(field.type === 'select' ? { options: optionPayload() } : {}),
          })
        : http.post<{ data: CustomField }>(orgPath(orgId, 'custom-fields'), {
            name: name.trim(),
            type,
            teamId,
            ...(type === 'select' ? { options: optionPayload() } : {}),
          }),
    onSuccess: async (res) => {
      toast.success(
        field
          ? t('admin.fields.updated', { name: res.data.name })
          : t('admin.fields.created', { name: res.data.name }),
      );
      await queryClient.invalidateQueries({ queryKey: dataKeys.customFields(orgId) });
      onClose();
    },
  });
  const { fields: errs, form } = formErrors(save.error, t);
  const conflict =
    save.error && (save.error as { code?: string }).code === 'already_exists'
      ? save.error.message
      : null;
  const removedExisting = field
    ? field.options.filter((o) => !options.some((d) => d.id === o.id)).length
    : 0;
  const update = (key: string, patch: Partial<OptionDraft>) =>
    setOptions((prev) => prev.map((o) => (o.key === key ? { ...o, ...patch } : o)));
  const move = (index: number, step: -1 | 1) =>
    setOptions((prev) => {
      const next = [...prev];
      const [o] = next.splice(index, 1);
      next.splice(index + step, 0, o!);
      return next;
    });

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (name.trim()) save.mutate();
  };
  const showOptions = (field?.type ?? type) === 'select';
  return (
    <Dialog
      open={open}
      onOpenChange={(o) => !o && onClose()}
      title={field ? t('admin.fields.editTitle', { name: field.name }) : t('admin.fields.create')}
    >
      <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
        <FormError message={conflict ? null : form} />
        <Field label={t('admin.fields.name')} required error={errs.name ?? conflict}>
          <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} autoFocus />
        </Field>
        <Field
          label={t('admin.fields.type')}
          description={field ? t('admin.fields.typeImmutable') : undefined}
          error={errs.type}
        >
          <select
            className={nativeSelectClass}
            value={field?.type ?? type}
            disabled={!!field}
            onChange={(e) => {
              const next = e.target.value as CustomFieldType;
              setType(next);
              if (next === 'select' && options.length === 0)
                setOptions([{ key: newKey(), name: '', color: '' }]);
            }}
          >
            {CUSTOM_FIELD_TYPES.map((ty) => (
              <option key={ty} value={ty}>
                {t(`admin.fields.types.${ty}`)}
              </option>
            ))}
          </select>
        </Field>
        {showOptions ? (
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 text-sm font-medium">{t('admin.fields.options')}</legend>
            {errs.options ? (
              <p role="alert" className="text-xs font-medium text-danger">
                {errs.options}
              </p>
            ) : null}
            <ol className="flex flex-col gap-2">
              {options.map((o, i) => (
                <li key={o.key} className="flex flex-wrap items-center gap-2">
                  <Input
                    value={o.name}
                    onChange={(e) => update(o.key, { name: e.target.value })}
                    maxLength={60}
                    aria-label={t('admin.fields.optionName', { n: i + 1 })}
                    aria-invalid={errs[`options.${i}.name`] ? true : undefined}
                    className="min-w-0 flex-1"
                  />
                  <select
                    aria-label={t('admin.fields.optionColor', { n: i + 1 })}
                    className={`${nativeSelectClass} w-28`}
                    value={o.color}
                    onChange={(e) => update(o.key, { color: e.target.value })}
                  >
                    <option value="">{t('common.none')}</option>
                    {PRESET_COLORS.map(([cname, hex]) => (
                      <option key={hex} value={hex}>
                        {t(`admin.color.names.${cname}`)}
                      </option>
                    ))}
                  </select>
                  <IconButton
                    size="icon-sm"
                    label={t('admin.fields.optionUp', { n: i + 1 })}
                    icon={<ArrowUp className="h-3.5 w-3.5" />}
                    disabled={i === 0}
                    onClick={() => move(i, -1)}
                  />
                  <IconButton
                    size="icon-sm"
                    label={t('admin.fields.optionDown', { n: i + 1 })}
                    icon={<ArrowDown className="h-3.5 w-3.5" />}
                    disabled={i === options.length - 1}
                    onClick={() => move(i, 1)}
                  />
                  <IconButton
                    size="icon-sm"
                    label={t('admin.fields.optionRemove', { n: i + 1 })}
                    icon={<X className="h-3.5 w-3.5" />}
                    onClick={() => setOptions((prev) => prev.filter((x) => x.key !== o.key))}
                  />
                  {errs[`options.${i}.name`] ? (
                    <p role="alert" className="basis-full text-xs font-medium text-danger">
                      {errs[`options.${i}.name`]}
                    </p>
                  ) : null}
                </li>
              ))}
            </ol>
            <Button
              size="sm"
              variant="secondary"
              className="w-fit"
              leftIcon={<Plus className="h-3.5 w-3.5" aria-hidden="true" />}
              onClick={() =>
                setOptions((prev) => [...prev, { key: newKey(), name: '', color: '' }])
              }
            >
              {t('admin.fields.addOption')}
            </Button>
            {removedExisting > 0 ? (
              <p className="text-xs text-warning">
                {t('admin.fields.removedOptionsWarning', { count: removedExisting })}
              </p>
            ) : null}
          </fieldset>
        ) : null}
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" variant="primary" loading={save.isPending} disabled={!name.trim()}>
            {field ? t('common.save') : t('admin.fields.create')}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
