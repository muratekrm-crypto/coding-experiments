'use client';

import { Check, Copy, ShieldAlert, TriangleAlert } from 'lucide-react';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Button, IconButton } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { EmptyState } from '@/components/ui/misc';
import { toast } from '@/components/ui/toast';
import { ApiError } from '@/lib/api/client';
import { useAuth } from '@/lib/auth/auth-provider';
import type { MessageKey } from '@/lib/i18n';
import { useI18n, useT } from '@/lib/i18n/provider';
import { useOrg } from '@/lib/org/org-provider';
import { cn } from '@/lib/utils/cn';
import { readableTextColor } from '@/lib/utils/color';

/** Settings page heading (the page's single h1) with optional description and actions. */
export function SettingsHeader({
  title,
  description,
  actions,
}: {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-xl font-semibold">{title}</h1>
        {description ? <p className="mt-1 text-sm text-fg-muted">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

/** `<title>` for a settings page: "Section · Org". */
export function useSettingsTitle(title: string): void {
  const { org } = useOrg();
  useEffect(() => {
    document.title = `${title} · ${org.name}`;
  }, [title, org.name]);
}

/** Human message for any error (API errors carry a safe server message). */
export function errorMessage(err: unknown, t: (key: MessageKey) => string): string {
  if (err instanceof ApiError) {
    if (err.status === 403) return t('admin.common.forbidden');
    if (err.status === 0) return t('common.networkError');
    return err.message;
  }
  return t('common.unknownError');
}

/** Field errors of a validation error, plus a form-level message when none maps to a field. */
export function formErrors(
  err: unknown,
  t: (key: MessageKey) => string,
): { fields: Record<string, string>; form: string | null } {
  if (!err) return { fields: {}, form: null };
  const fields = err instanceof ApiError ? err.fieldErrors() : {};
  return { fields, form: Object.keys(fields).length ? null : errorMessage(err, t) };
}

export function isForbidden(err: unknown): boolean {
  return err instanceof ApiError && (err.status === 403 || err.status === 404);
}

/** Shown when the caller's role cannot use a section (or the API answered 403). */
export function ForbiddenState({ title }: { title: string }) {
  const t = useT();
  return (
    <>
      <SettingsHeader title={title} />
      <EmptyState
        icon={<ShieldAlert className="h-8 w-8" />}
        title={t('common.forbiddenTitle')}
        body={t('common.forbiddenBody')}
      />
    </>
  );
}

/** Horizontally scrollable, keyboard-focusable region for wide tables on small screens. */
export function ScrollRegion({
  label,
  children,
  className,
}: {
  label: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      role="region"
      aria-label={label}
      tabIndex={0}
      className={cn('overflow-x-auto rounded-xl border border-border bg-surface', className)}
    >
      {children}
    </div>
  );
}

export const PRESET_COLORS = [
  ['gray', '#94a3b8'],
  ['slate', '#64748b'],
  ['red', '#ef4444'],
  ['orange', '#f97316'],
  ['amber', '#eab308'],
  ['green', '#22c55e'],
  ['teal', '#14b8a6'],
  ['blue', '#3b82f6'],
  ['indigo', '#6366f1'],
  ['violet', '#8b5cf6'],
  ['pink', '#ec4899'],
] as const;

const HEX_RE = /^#[0-9a-fA-F]{6}$/;

/** Inline color swatch (decorative; the color is always also named or written in text). */
export function ColorDot({ color, className }: { color: string | null; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn('inline-block h-3 w-3 shrink-0 rounded-full border border-black/10', className)}
      style={{ background: color ?? 'transparent' }}
    />
  );
}

/**
 * Color picker: preset swatches (toggle buttons with names) plus a hex input. The hex input
 * receives the Field's id/aria wiring, so the field label names it.
 */
export function ColorPicker({
  value,
  onChange,
  id,
  disabled,
  'aria-invalid': ariaInvalid,
  'aria-describedby': ariaDescribedBy,
}: {
  value: string;
  onChange: (color: string) => void;
  id?: string;
  disabled?: boolean;
  'aria-invalid'?: boolean;
  'aria-describedby'?: string;
}) {
  const t = useT();
  // Partially typed hex values live here until they are valid; otherwise the prop is shown.
  const [draft, setDraft] = useState<string | null>(null);
  const shown = draft ?? value;
  const groupId = useId();
  return (
    <div className="flex flex-col gap-2">
      <div role="group" aria-labelledby={`${groupId}-label`} className="flex flex-wrap gap-1.5">
        <span id={`${groupId}-label`} className="sr-only">
          {t('admin.color.presets')}
        </span>
        {PRESET_COLORS.map(([name, hex]) => {
          const selected = value.toLowerCase() === hex;
          return (
            <button
              key={hex}
              type="button"
              disabled={disabled}
              aria-pressed={selected}
              aria-label={t(`admin.color.names.${name}`)}
              title={t(`admin.color.names.${name}`)}
              onClick={() => {
                setDraft(null);
                onChange(hex);
              }}
              className={cn(
                'inline-flex h-7 w-7 items-center justify-center rounded-full border-2 disabled:opacity-50',
                selected ? 'border-fg' : 'border-transparent',
              )}
            >
              <span
                aria-hidden="true"
                className="flex h-5 w-5 items-center justify-center rounded-full"
                style={{ background: hex }}
              >
                {selected ? (
                  <Check className="h-3 w-3" style={{ color: readableTextColor(hex) }} />
                ) : null}
              </span>
            </button>
          );
        })}
      </div>
      <div className="flex items-center gap-2">
        <ColorDot color={HEX_RE.test(shown) ? shown : null} className="h-5 w-5" />
        <Input
          id={id}
          value={shown}
          disabled={disabled}
          aria-invalid={ariaInvalid}
          aria-describedby={ariaDescribedBy}
          spellCheck={false}
          autoComplete="off"
          maxLength={7}
          className="w-28 font-mono"
          onChange={(e) => {
            const next = e.target.value.startsWith('#') ? e.target.value : `#${e.target.value}`;
            if (HEX_RE.test(next)) {
              setDraft(null);
              onChange(next.toLowerCase());
            } else setDraft(next);
          }}
        />
      </div>
    </div>
  );
}

async function writeClipboard(text: string, fallbackInput: HTMLInputElement | null) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    if (!fallbackInput) return false;
    fallbackInput.select();
    return document.execCommand?.('copy') ?? false;
  }
}

/** Read-only value with a copy button (inbound URLs, one-time secrets). */
export function CopyField({
  label,
  value,
  description,
}: {
  label: string;
  value: string;
  description?: ReactNode;
}) {
  const t = useT();
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <div className="flex items-center gap-2">
        <Input
          ref={input}
          id={id}
          readOnly
          value={value}
          spellCheck={false}
          autoComplete="off"
          className="font-mono text-xs"
          onFocus={(e) => e.currentTarget.select()}
          aria-describedby={description ? `${id}-desc` : undefined}
        />
        <IconButton
          label={copied ? t('common.copied') : `${t('common.copy')}: ${label}`}
          variant="secondary"
          icon={copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
          onClick={async () => {
            if (await writeClipboard(value, input.current)) {
              setCopied(true);
              toast.success(t('common.copied'));
            } else toast.error(t('admin.common.copyFailed'));
          }}
        />
      </div>
      {description ? (
        <p id={`${id}-desc`} className="text-xs text-fg-muted">
          {description}
        </p>
      ) : null}
    </div>
  );
}

/**
 * Shows a secret exactly once. The secret lives only in the parent's state while the dialog is
 * open; `onClose` must clear it (nothing is written to the query cache or storage). An empty
 * string opens the dialog without a secret (e.g. only an inbound URL to show).
 */
export function SecretRevealDialog({
  secret,
  title,
  label,
  description,
  onClose,
  children,
}: {
  secret: string | null;
  title: string;
  label: string;
  description?: ReactNode;
  onClose: () => void;
  children?: ReactNode;
}) {
  const t = useT();
  return (
    <Dialog
      open={secret !== null}
      onOpenChange={(o) => {
        if (!o) onClose();
      }}
      title={title}
      footer={
        <Button variant="primary" onClick={onClose}>
          {t('admin.secret.done')}
        </Button>
      }
    >
      {secret !== null ? (
        <div className="flex flex-col gap-4">
          {secret ? (
            <div
              role="note"
              className="flex items-start gap-2 rounded-md border border-warning/40 bg-warning-soft px-3 py-2 text-sm text-warning"
            >
              <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <p>{t('admin.secret.warning')}</p>
            </div>
          ) : null}
          {description ? <div className="text-sm text-fg-muted">{description}</div> : null}
          {secret ? <CopyField label={label} value={secret} /> : null}
          {children}
        </div>
      ) : null}
    </Dialog>
  );
}

/** The signed-in user's time zone (profile setting), falling back to the browser's. */
export function useUserTimeZone(): string {
  const { user } = useAuth();
  const { timeZone } = useI18n();
  return user?.timezone || timeZone;
}

/** Relative time with the absolute instant (user's time zone) below and in the title. */
export function Timestamp({ value, inline = false }: { value: string; inline?: boolean }) {
  const { formatDate, formatRelative } = useI18n();
  const timeZone = useUserTimeZone();
  const absolute = formatDate(value, { dateStyle: 'medium', timeStyle: 'medium', timeZone });
  if (inline) {
    return (
      <time dateTime={value} title={absolute}>
        {formatRelative(value)}
      </time>
    );
  }
  return (
    <span className="flex flex-col">
      <time dateTime={value} className="whitespace-nowrap">
        {formatRelative(value)}
      </time>
      <span className="whitespace-nowrap text-xs text-fg-muted">{absolute}</span>
    </span>
  );
}

/** Native select styled like the other inputs (for long option lists inside forms). */
export const nativeSelectClass =
  'h-9 w-full rounded-md border border-border bg-surface px-2 text-sm text-fg focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25 disabled:opacity-60 aria-[invalid=true]:border-danger';
