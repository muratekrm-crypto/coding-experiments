'use client';

import { Plus, X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useId, useMemo, useRef, useState, type FormEvent } from 'react';
import { orgRoutes, orgUrl, PROJECT_STATUSES } from '@nexus/shared';
import { IconPicker } from '@/components/docs/icon-picker';
import { RichTextEditor, type RichTextEditorHandle } from '@/components/editor';
import { PickerPopover } from '@/components/issues';
import { Avatar } from '@/components/ui/avatar';
import { Button, IconButton } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Field, FormError } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { toast } from '@/components/ui/toast';
import { ApiError } from '@/lib/api/client';
import { useMembers, useTeams } from '@/lib/api/org-data';
import { useCreateProject, type ProjectStatus } from '@/lib/api/projects';
import { useT } from '@/lib/i18n/provider';
import { useOrg } from '@/lib/org/org-provider';
import { cn } from '@/lib/utils/cn';
import { ProjectIcon, StatusIconGlyph } from '../project-badges';

/** Project colors (AA contrast as icon color on both themes' surfaces). */
export const PROJECT_COLORS = [
  '#4f4fc4',
  '#2a78d6',
  '#0f766e',
  '#1d7a46',
  '#9a5b00',
  '#c4282d',
  '#b4237d',
  '#6e6e7d',
] as const;

const NONE = '__none__';

export function CreateProjectDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useT();
  const [session, setSession] = useState(0);
  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (o) setSession((s) => s + 1);
        onOpenChange(o);
      }}
      title={t('projects.create.title')}
      className="sm:w-[min(640px,calc(100vw-2rem))]"
    >
      {open ? <CreateProjectForm key={session} onDone={() => onOpenChange(false)} /> : null}
    </Dialog>
  );
}

function CreateProjectForm({ onDone }: { onDone: () => void }) {
  const t = useT();
  const router = useRouter();
  const { org } = useOrg();
  const teams = useTeams();
  const members = useMembers();
  const create = useCreateProject();
  const editor = useRef<RichTextEditorHandle>(null);
  const colorLabelId = useId();
  const [name, setName] = useState('');
  const [icon, setIcon] = useState<string | null>(null);
  const [color, setColor] = useState<string | null>(null);
  const [status, setStatus] = useState<ProjectStatus>('planned');
  const [leadId, setLeadId] = useState<string | null>(null);
  const [teamIds, setTeamIds] = useState<string[]>([]);
  const [memberIds, setMemberIds] = useState<string[]>([]);
  const [startDate, setStartDate] = useState('');
  const [targetDate, setTargetDate] = useState('');
  const [nameError, setNameError] = useState<string | null>(null);
  const nameRef = useRef<HTMLInputElement>(null);

  const teamOptions = useMemo(
    () =>
      (teams.data ?? [])
        .filter((x) => !x.archivedAt)
        .map((x) => ({ value: x.id, label: x.name, keywords: [x.key] })),
    [teams.data],
  );
  const memberOptions = useMemo(
    () =>
      (members.data ?? []).map((m) => ({
        value: m.userId,
        label: m.name,
        keywords: m.email ? [m.email] : [],
        icon: <Avatar name={m.name} src={m.avatarUrl} id={m.userId} size={18} decorative />,
      })),
    [members.data],
  );
  const memberById = useMemo(
    () => new Map((members.data ?? []).map((m) => [m.userId, m])),
    [members.data],
  );
  const teamById = useMemo(() => new Map((teams.data ?? []).map((x) => [x.id, x])), [teams.data]);

  const datesError =
    startDate && targetDate && startDate > targetDate ? t('projects.create.datesOrder') : null;
  const serverErrors = create.error instanceof ApiError ? create.error.fieldErrors() : {};

  const toggle = (list: string[], value: string) =>
    list.includes(value) ? list.filter((x) => x !== value) : [...list, value];

  const submit = (e?: FormEvent) => {
    e?.preventDefault();
    if (create.isPending) return;
    if (!name.trim()) {
      setNameError(t('projects.create.nameRequired'));
      nameRef.current?.focus();
      return;
    }
    setNameError(null);
    if (datesError) return;
    const description = editor.current?.isEmpty() ? null : (editor.current?.getJSON() ?? null);
    create.mutate(
      {
        name: name.trim(),
        icon,
        color,
        status,
        leadId,
        teamIds,
        memberIds,
        startDate: startDate || null,
        targetDate: targetDate || null,
        ...(description ? { description } : {}),
      },
      {
        onSuccess: (project) => {
          toast.success(t('projects.create.created', { name: project.name }));
          onDone();
          router.push(orgUrl(org.slug, orgRoutes.project(project.id)));
        },
      },
    );
  };

  return (
    <form
      onSubmit={submit}
      onKeyDown={(e) => {
        if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
          e.preventDefault();
          submit();
        }
      }}
      className="flex flex-col gap-4"
      aria-label={t('projects.create.title')}
      noValidate
    >
      <div className="flex items-end gap-2">
        <IconPicker
          value={icon}
          onChange={setIcon}
          label={t('projects.create.chooseIcon')}
          trigger={
            <Button
              variant="outline"
              size="icon"
              aria-label={t('projects.create.chooseIcon')}
              title={t('projects.create.chooseIcon')}
            >
              <ProjectIcon icon={icon} color={color} />
            </Button>
          }
        />
        <Field
          label={t('projects.fields.name')}
          required
          error={nameError ?? serverErrors.name}
          className="flex-1"
        >
          <Input
            ref={nameRef}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={t('projects.create.namePlaceholder')}
            autoFocus
            maxLength={200}
          />
        </Field>
      </div>

      <div className="flex flex-col gap-1.5">
        <span id={colorLabelId} className="text-sm font-medium">
          {t('projects.create.color')}
        </span>
        <div role="radiogroup" aria-labelledby={colorLabelId} className="flex flex-wrap gap-1.5">
          {[null, ...PROJECT_COLORS].map((c) => (
            <button
              key={c ?? 'none'}
              type="button"
              role="radio"
              aria-checked={color === c}
              aria-label={
                c ? t('projects.create.colorOption', { color: c }) : t('projects.create.noColor')
              }
              onClick={() => setColor(c)}
              className={cn(
                'flex h-7 w-7 items-center justify-center rounded-full border-2',
                color === c ? 'border-fg' : 'border-transparent',
              )}
            >
              <span
                aria-hidden="true"
                className={cn(
                  'block h-5 w-5 rounded-full',
                  !c && 'border border-dashed border-border-strong',
                )}
                style={c ? { background: c } : undefined}
              />
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field label={t('projects.status.label')}>
          <Select<ProjectStatus>
            value={status}
            onValueChange={setStatus}
            options={PROJECT_STATUSES.map((s) => ({
              value: s,
              label: t(`projects.status.${s}`),
              icon: <StatusIconGlyph status={s} />,
            }))}
          />
        </Field>
        <Field label={t('projects.fields.lead')}>
          <Select
            value={leadId ?? NONE}
            onValueChange={(v) => setLeadId(v === NONE ? null : v)}
            options={[
              { value: NONE, label: t('projects.none.lead') },
              ...(members.data ?? []).map((m) => ({ value: m.userId, label: m.name })),
            ]}
          />
        </Field>
        <Field label={t('projects.fields.startDate')} error={serverErrors.startDate}>
          <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
        </Field>
        <Field
          label={t('projects.fields.targetDate')}
          error={datesError ?? serverErrors.targetDate}
        >
          <Input type="date" value={targetDate} onChange={(e) => setTargetDate(e.target.value)} />
        </Field>
      </div>

      <ChipsField
        label={t('projects.fields.teams')}
        addLabel={t('projects.create.addTeam')}
        options={teamOptions}
        selected={teamIds}
        onToggle={(v) => setTeamIds((l) => toggle(l, v))}
        chips={teamIds.map((id) => ({ id, label: teamById.get(id)?.name ?? id }))}
      />
      <ChipsField
        label={t('projects.fields.members')}
        addLabel={t('projects.create.addMember')}
        options={memberOptions}
        selected={memberIds}
        onToggle={(v) => setMemberIds((l) => toggle(l, v))}
        chips={memberIds.map((id) => ({ id, label: memberById.get(id)?.name ?? id }))}
      />

      <div className="flex flex-col gap-1.5">
        <span className="text-sm font-medium">{t('projects.fields.description')}</span>
        <RichTextEditor
          ref={editor}
          variant="minimal"
          orgId={org.organizationId}
          ariaLabel={t('projects.fields.description')}
          placeholder={t('projects.create.descriptionPlaceholder')}
          className="rounded-md border border-border px-2.5 py-2"
        />
      </div>

      <FormError
        message={
          create.error && !serverErrors.name
            ? t('projects.create.failed', {
                message:
                  create.error instanceof ApiError
                    ? create.error.message
                    : t('common.unknownError'),
              })
            : null
        }
      />
      <div className="flex justify-end gap-2">
        <Button variant="ghost" onClick={onDone}>
          {t('common.cancel')}
        </Button>
        <Button type="submit" variant="primary" loading={create.isPending}>
          {t('projects.create.submit')}
        </Button>
      </div>
    </form>
  );
}

function ChipsField({
  label,
  addLabel,
  options,
  selected,
  onToggle,
  chips,
}: {
  label: string;
  addLabel: string;
  options: Array<{ value: string; label: string; keywords?: string[]; icon?: React.ReactNode }>;
  selected: string[];
  onToggle: (value: string) => void;
  chips: Array<{ id: string; label: string }>;
}) {
  const t = useT();
  const labelId = useId();
  return (
    <div role="group" aria-labelledby={labelId} className="flex flex-col gap-1.5">
      <span id={labelId} className="text-sm font-medium">
        {label}
      </span>
      <div className="flex flex-wrap items-center gap-1.5">
        {chips.map((c) => (
          <span
            key={c.id}
            className="inline-flex items-center gap-1 rounded-full border border-border bg-surface-2 py-0.5 pl-2 pr-0.5 text-xs"
          >
            {c.label}
            <IconButton
              size="icon-sm"
              className="h-5 w-5"
              label={t('projects.create.remove', { name: c.label })}
              icon={<X className="h-3 w-3" />}
              onClick={() => onToggle(c.id)}
            />
          </span>
        ))}
        <PickerPopover
          label={addLabel}
          options={options}
          selected={selected}
          multiple
          onSelect={(v) => onToggle(v)}
          trigger={
            <Button
              size="sm"
              variant="ghost"
              leftIcon={<Plus className="h-3.5 w-3.5" aria-hidden="true" />}
            >
              {addLabel}
            </Button>
          }
        />
      </div>
    </div>
  );
}
