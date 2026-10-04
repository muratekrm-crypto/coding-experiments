'use client';

import { useQueryClient } from '@tanstack/react-query';
import { Hash, Lock } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useDeferredValue, useMemo, useState, type FormEvent } from 'react';
import { orgRoutes, orgUrl } from '@nexus/shared';
import { chatContract } from '@nexus/shared/contracts';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Field, FormError } from '@/components/ui/field';
import { Input, Textarea } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/misc';
import { toast } from '@/components/ui/toast';
import { useAuth } from '@/lib/auth/auth-provider';
import { ApiError } from '@/lib/api/client';
import { chatApi, storeChannel, useBrowseChannels } from '@/lib/api/chat';
import { useT } from '@/lib/i18n/provider';
import { useOrg } from '@/lib/org/org-provider';
import { MemberPicker } from './member-picker';

/** Normalize what people type into a valid channel name ("Plan Budget" → "plan-budget"). */
export function normalizeChannelName(input: string): string {
  return input
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9_-]/g, '')
    .slice(0, 80);
}

function errorText(err: unknown, fallback: string): string {
  return err instanceof ApiError ? err.message : fallback;
}

export function CreateChannelDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useT();
  const router = useRouter();
  const qc = useQueryClient();
  const { org, can } = useOrg();
  const { user } = useAuth();
  const canPublic = can('create', { kind: 'channelCollection', channelType: 'public' });
  const canPrivate = can('create', { kind: 'channelCollection', channelType: 'private' });
  const [name, setName] = useState('');
  const [type, setType] = useState<'public' | 'private'>('public');
  const [topic, setTopic] = useState('');
  const [description, setDescription] = useState('');
  const [memberIds, setMemberIds] = useState<string[]>([]);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const exclude = useMemo(() => new Set(user ? [user.id] : []), [user]);

  const reset = () => {
    setName('');
    setType('public');
    setTopic('');
    setDescription('');
    setMemberIds([]);
    setError(null);
    setFieldErrors({});
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const parsed = chatContract.channelNameSchema.safeParse(name);
    if (!parsed.success) {
      setFieldErrors({ name: t('chat.create.nameHint') });
      return;
    }
    setPending(true);
    setError(null);
    setFieldErrors({});
    try {
      const channel = await chatApi.create(org.organizationId, {
        type,
        name: parsed.data,
        topic: topic.trim() || null,
        description: description.trim() || null,
        memberIds,
      });
      storeChannel(qc, org.organizationId, channel);
      toast.success(t('chat.create.created', { name: channel.name ?? '' }));
      onOpenChange(false);
      reset();
      router.push(orgUrl(org.slug, orgRoutes.channel(channel.id)));
    } catch (err) {
      if (err instanceof ApiError && err.status === 409)
        setFieldErrors({ name: t('chat.create.nameTaken') });
      else if (err instanceof ApiError && err.code === 'validation_error')
        setFieldErrors(err.fieldErrors());
      else setError(errorText(err, t('common.unknownError')));
    } finally {
      setPending(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o) reset();
        onOpenChange(o);
      }}
      title={t('chat.create.title')}
    >
      <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
        <FormError message={error} />
        <Field
          label={t('chat.create.name')}
          description={t('chat.create.nameHint')}
          error={fieldErrors.name}
          required
        >
          <Input
            value={name}
            autoFocus
            maxLength={80}
            placeholder={t('chat.create.namePlaceholder')}
            onChange={(e) => setName(normalizeChannelName(e.target.value))}
            autoComplete="off"
          />
        </Field>
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 text-sm font-medium">{t('chat.create.visibility')}</legend>
          {(['public', 'private'] as const).map((v) => (
            <label key={v} className="flex items-start gap-2 text-sm">
              <input
                type="radio"
                name="visibility"
                value={v}
                checked={type === v}
                disabled={v === 'public' ? !canPublic : !canPrivate}
                onChange={() => setType(v)}
                className="mt-1 accent-[var(--accent)]"
              />
              <span className="inline-flex items-center gap-1.5">
                {v === 'public' ? (
                  <Hash className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Lock className="h-4 w-4" aria-hidden="true" />
                )}
                {t(`chat.create.${v}`)}
              </span>
            </label>
          ))}
        </fieldset>
        <Field label={t('chat.create.topic')} error={fieldErrors.topic}>
          <Input value={topic} maxLength={250} onChange={(e) => setTopic(e.target.value)} />
        </Field>
        <Field label={t('chat.create.description')} error={fieldErrors.description}>
          <Textarea
            value={description}
            maxLength={1000}
            onChange={(e) => setDescription(e.target.value)}
          />
        </Field>
        <MemberPicker
          label={t('chat.create.members')}
          selected={memberIds}
          onChange={setMemberIds}
          exclude={exclude}
        />
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" variant="primary" loading={pending} disabled={!name}>
            {t('chat.create.submit')}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

export function NewDirectMessageDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useT();
  const router = useRouter();
  const qc = useQueryClient();
  const { org } = useOrg();
  const { user } = useAuth();
  const [selected, setSelected] = useState<string[]>([]);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const exclude = useMemo(() => new Set(user ? [user.id] : []), [user]);
  const max = chatContract.DM_MAX_PARTICIPANTS - 1;

  const start = async () => {
    if (selected.length === 0) return;
    setPending(true);
    setError(null);
    try {
      const res = await chatApi.openDirect(org.organizationId, selected);
      storeChannel(qc, org.organizationId, res.data);
      onOpenChange(false);
      setSelected([]);
      router.push(orgUrl(org.slug, orgRoutes.channel(res.data.id)));
    } catch (err) {
      setError(errorText(err, t('common.unknownError')));
    } finally {
      setPending(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o) {
          setSelected([]);
          setError(null);
        }
        onOpenChange(o);
      }}
      title={t('chat.dm.title')}
      footer={
        <>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            {t('common.cancel')}
          </Button>
          <Button
            variant="primary"
            loading={pending}
            disabled={selected.length === 0}
            onClick={() => void start()}
          >
            {t('chat.dm.start')}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        <FormError message={error} />
        <MemberPicker
          label={t('chat.dm.people')}
          selected={selected}
          onChange={setSelected}
          exclude={exclude}
          max={max}
          autoFocus
        />
        <p className="text-xs text-fg-muted" aria-live="polite">
          {t('chat.dm.selected', { count: selected.length })}
        </p>
      </div>
    </Dialog>
  );
}

export function ChannelBrowserDialog({
  open,
  onOpenChange,
  onCreate,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreate?: () => void;
}) {
  const t = useT();
  const router = useRouter();
  const qc = useQueryClient();
  const { org, can } = useOrg();
  const [q, setQ] = useState('');
  const query = useDeferredValue(q.trim());
  const browse = useBrowseChannels(query, open);
  const [joining, setJoining] = useState<string | null>(null);
  const rows = browse.data?.pages.flatMap((p) => p.data) ?? [];
  const canCreate = can('create', { kind: 'channelCollection', channelType: 'public' });
  const isGuest = org.role === 'guest';

  const join = async (channelId: string) => {
    setJoining(channelId);
    try {
      const channel = await chatApi.join(org.organizationId, channelId);
      storeChannel(qc, org.organizationId, channel);
      void qc.invalidateQueries({ queryKey: ['org', org.organizationId, 'chat', 'browse'] });
      toast.success(t('chat.composer.joined', { name: channel.name ?? '' }));
      onOpenChange(false);
      router.push(orgUrl(org.slug, orgRoutes.channel(channel.id)));
    } catch (err) {
      toast.error(errorText(err, t('common.unknownError')));
    } finally {
      setJoining(null);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={t('chat.browser.title')}>
      <div className="flex flex-col gap-3">
        <Input
          type="search"
          value={q}
          autoFocus
          aria-label={t('chat.browser.search')}
          placeholder={t('chat.browser.search')}
          onChange={(e) => setQ(e.target.value)}
        />
        {isGuest ? (
          <p className="text-sm text-fg-muted">{t('chat.browser.guestsCannotBrowse')}</p>
        ) : null}
        {browse.isLoading ? (
          <Skeleton className="h-32 w-full" />
        ) : rows.length === 0 ? (
          <p className="py-6 text-center text-sm text-fg-muted">
            {query ? t('chat.browser.noMatch', { q: query }) : t('chat.browser.empty')}
          </p>
        ) : (
          <ul
            className="divide-y divide-border rounded-md border border-border"
            aria-label={t('chat.browser.title')}
          >
            {rows.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center gap-3 px-3 py-2">
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-1 truncate text-sm font-medium">
                    <Hash className="h-3.5 w-3.5 shrink-0 text-fg-muted" aria-hidden="true" />
                    {c.name}
                    {c.archivedAt ? (
                      <span className="text-xs text-fg-muted">· {t('chat.archived')}</span>
                    ) : null}
                  </p>
                  <p className="truncate text-xs text-fg-muted">
                    {t('chat.browser.members', { count: c.memberCount })}
                    {c.topic ? ` · ${c.topic}` : ''}
                  </p>
                </div>
                <Link
                  href={orgUrl(org.slug, orgRoutes.channel(c.id))}
                  onClick={() => onOpenChange(false)}
                  className="rounded-md px-2 py-1 text-xs font-medium text-fg-muted hover:bg-surface-hover hover:text-fg"
                  aria-label={`${t('chat.browser.view')} #${c.name}`}
                >
                  {t('chat.browser.view')}
                </Link>
                {!c.archivedAt ? (
                  <Button
                    size="sm"
                    variant="primary"
                    loading={joining === c.id}
                    onClick={() => void join(c.id)}
                    aria-label={`${t('chat.browser.join')} #${c.name}`}
                  >
                    {t('chat.browser.join')}
                  </Button>
                ) : null}
              </li>
            ))}
          </ul>
        )}
        {browse.hasNextPage ? (
          <Button
            variant="secondary"
            loading={browse.isFetchingNextPage}
            onClick={() => void browse.fetchNextPage()}
          >
            {t('common.more')}
          </Button>
        ) : null}
        {canCreate && onCreate ? (
          <Button
            variant="ghost"
            className="self-start"
            onClick={() => {
              onOpenChange(false);
              onCreate();
            }}
          >
            {t('chat.browser.createInstead')}
          </Button>
        ) : null}
      </div>
    </Dialog>
  );
}
