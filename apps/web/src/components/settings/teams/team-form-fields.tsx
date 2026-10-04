'use client';

import { VISIBILITIES, type Visibility } from '@nexus/shared';
import { Globe, Lock } from 'lucide-react';
import { useId } from 'react';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { useT } from '@/lib/i18n/provider';
import { ColorPicker } from '../shared';
import { sanitizeTeamKeyInput, type TeamKeyProblem } from '../lib/team-key';

/** Map a server 409 on teams to the field it concerns (the API reports key/name clashes). */
export function teamConflictField(err: unknown): 'key' | 'name' | null {
  const e = err as { code?: string; message?: string } | null;
  if (!e || e.code !== 'already_exists') return null;
  if (/key/i.test(e.message ?? '')) return 'key';
  if (/name/i.test(e.message ?? '')) return 'name';
  return null;
}

export function TeamKeyField({
  value,
  onChange,
  problem,
  serverError,
  description,
  disabled,
}: {
  value: string;
  onChange: (key: string) => void;
  problem: TeamKeyProblem | null;
  serverError?: string;
  description?: string;
  disabled?: boolean;
}) {
  const t = useT();
  const message = problem ? t(`admin.teams.keyProblems.${problem}`) : (serverError ?? null);
  return (
    <Field
      label={t('admin.teams.key')}
      required
      error={message}
      description={description ?? t('admin.teams.keyHint')}
    >
      <Input
        value={value}
        onChange={(e) => onChange(sanitizeTeamKeyInput(e.target.value))}
        disabled={disabled}
        spellCheck={false}
        autoComplete="off"
        autoCapitalize="characters"
        className="w-32 font-mono uppercase"
      />
    </Field>
  );
}

export function VisibilityField({
  value,
  onChange,
  disabled,
}: {
  value: Visibility;
  onChange: (v: Visibility) => void;
  disabled?: boolean;
}) {
  const t = useT();
  const name = useId();
  return (
    <fieldset className="flex flex-col gap-2" disabled={disabled}>
      <legend className="mb-1.5 text-sm font-medium">{t('admin.teams.visibility')}</legend>
      {VISIBILITIES.map((v) => (
        <label
          key={v}
          className="flex cursor-pointer items-start gap-3 rounded-md border border-border p-2.5 text-sm has-[:checked]:border-accent has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-accent/40"
        >
          <input
            type="radio"
            name={name}
            value={v}
            checked={value === v}
            onChange={() => onChange(v)}
            className="mt-1 accent-[var(--accent)]"
          />
          <span className="flex flex-col">
            <span className="flex items-center gap-1.5 font-medium">
              {v === 'private' ? (
                <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Globe className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              {t(`admin.teams.visibilities.${v}`)}
            </span>
            <span className="text-xs text-fg-muted">
              {t(`admin.teams.visibilityDescriptions.${v}`)}
            </span>
          </span>
        </label>
      ))}
    </fieldset>
  );
}

export function TeamColorField({
  value,
  onChange,
  error,
  disabled,
}: {
  value: string;
  onChange: (c: string) => void;
  error?: string;
  disabled?: boolean;
}) {
  const t = useT();
  return (
    <Field label={t('admin.teams.color')} error={error}>
      <ColorPicker value={value} onChange={onChange} disabled={disabled} />
    </Field>
  );
}
