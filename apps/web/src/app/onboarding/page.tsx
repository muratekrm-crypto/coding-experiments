'use client';

import { slugify } from '@nexus/shared';
import type { AccountInvitation, Organization } from '@nexus/shared/contracts';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useId, useState, type FormEvent } from 'react';
import { AuthCard } from '@/components/auth/auth-card';
import { Button } from '@/components/ui/button';
import { Field, FormError } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { useAcceptAccountInvitation, useAccountInvitations } from '@/lib/api/account-invitations';
import { ApiError, http } from '@/lib/api/client';
import { meQueryKey, useAuth } from '@/lib/auth/auth-provider';
import { useI18n, useT } from '@/lib/i18n/provider';
import { rememberOrg } from '@/lib/utils/navigation';

/** Invitations addressed to the user's verified email, each with an Accept button. */
function PendingInvitations({ invitations }: { invitations: AccountInvitation[] }) {
  const { t, formatDate } = useI18n();
  const router = useRouter();
  const headingId = useId();
  const accept = useAcceptAccountInvitation();
  const onAccept = (inv: AccountInvitation) =>
    accept.mutate(inv.id, {
      onSuccess: (res) => {
        rememberOrg(res.slug);
        router.replace(`/${res.slug}`);
      },
    });
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-3">
      <h2 id={headingId} className="text-sm font-semibold">
        {t('onboarding.pendingInvites')}
      </h2>
      <FormError message={accept.error instanceof ApiError ? accept.error.message : null} />
      <ul className="flex flex-col gap-2">
        {invitations.map((inv) => (
          <li
            key={inv.id}
            className="flex flex-wrap items-center gap-3 rounded-lg border border-border p-3"
          >
            <span aria-hidden="true" className="text-lg">
              {inv.organization.icon ?? '🏢'}
            </span>
            <div className="min-w-0 flex-1 text-sm">
              <p className="truncate font-medium">{inv.organization.name}</p>
              <p className="text-xs text-fg-muted">
                {t(`settings.roles.${inv.role}`)}
                {inv.invitedBy
                  ? ` · ${t('settings.invitedBy', { name: inv.invitedBy.name })}`
                  : null}
                {' · '}
                {t('settings.expires', { when: formatDate(inv.expiresAt) })}
              </p>
            </div>
            <Button
              size="sm"
              variant="primary"
              loading={accept.isPending && accept.variables === inv.id}
              disabled={accept.isPending}
              aria-label={t('onboarding.acceptInvite', { org: inv.organization.name })}
              onClick={() => onAccept(inv)}
            >
              {t('onboarding.accept')}
            </Button>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function OnboardingPage() {
  const t = useT();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user, memberships } = useAuth();
  const invitations = useAccountInvitations(!!user);
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [slugEdited, setSlugEdited] = useState(false);
  const create = useMutation({
    mutationFn: () =>
      http.post<{ data: Organization }>('/api/v1/orgs', { name, ...(slug ? { slug } : {}) }),
    onSuccess: async (res) => {
      await queryClient.invalidateQueries({ queryKey: meQueryKey });
      rememberOrg(res.data.slug);
      router.replace(`/${res.data.slug}`);
    },
  });
  const err = create.error instanceof ApiError ? create.error : null;
  const fields = err?.fieldErrors() ?? {};
  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    create.mutate();
  };
  const pending = invitations.data ?? [];
  return (
    <AuthCard title={t('onboarding.title')} subtitle={t('onboarding.subtitle')}>
      <div className="flex flex-col gap-6">
        {pending.length > 0 ? <PendingInvitations invitations={pending} /> : null}
        {user && !user.emailVerified ? (
          <p className="rounded-md bg-surface-2 px-3 py-2 text-xs text-fg-muted">
            {t('onboarding.verifyForInvites')}
          </p>
        ) : null}
        {memberships.length === 0 && pending.length === 0 && !invitations.isLoading ? (
          <p className="text-sm text-fg-muted">{t('onboarding.noOrgs')}</p>
        ) : null}
        <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
          {pending.length > 0 ? (
            <h2 className="text-sm font-semibold">{t('onboarding.orCreate')}</h2>
          ) : null}
          <FormError message={err && !Object.keys(fields).length ? err.message : null} />
          <Field label={t('onboarding.orgName')} required error={fields.name}>
            <Input
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (!slugEdited) setSlug(slugify(e.target.value));
              }}
              autoFocus={pending.length === 0}
              maxLength={120}
            />
          </Field>
          <Field
            label={t('onboarding.orgSlug')}
            description={t('onboarding.slugHint')}
            error={fields.slug}
          >
            <Input
              value={slug}
              onChange={(e) => {
                setSlugEdited(true);
                setSlug(e.target.value.toLowerCase());
              }}
              maxLength={48}
              spellCheck={false}
            />
          </Field>
          <Button
            type="submit"
            variant="primary"
            size="lg"
            loading={create.isPending}
            disabled={!name.trim()}
            className="justify-center"
          >
            {create.isPending ? t('onboarding.creating') : t('onboarding.create')}
          </Button>
        </form>
        {memberships.length > 0 ? (
          <ul className="flex flex-col gap-1 border-t border-border pt-4">
            {memberships.map((m) => (
              <li key={m.organizationId}>
                <Link
                  href={`/${m.slug}`}
                  className="flex items-center gap-2 rounded-md px-2 py-1.5 hover:bg-surface-hover"
                >
                  <span aria-hidden="true">{m.icon ?? '🏢'}</span> {m.name}
                </Link>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </AuthCard>
  );
}
