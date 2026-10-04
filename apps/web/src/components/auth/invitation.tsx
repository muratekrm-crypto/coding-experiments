'use client';

import type { InvitationPreview, OrgDto } from '@nexus/shared/schemas';
import { slugify } from '@nexus/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { api, ApiError } from '@/lib/api/client';
import { useLogout, useMe, useMyOrgs } from '@/lib/api/hooks/session';
import { qk } from '@/lib/api/keys';
import { errorMessage } from '@/lib/errors';
import { useT, type MessageKey } from '@/lib/i18n';
import { Button } from '../ui/button';
import { Field, FormError, Input } from '../ui/field';
import { Spinner } from '../ui/misc';
import { AuthTitle } from './auth-frame';

export function InvitationAccept({ token }: { token: string }) {
  const t = useT();
  const router = useRouter();
  const qc = useQueryClient();
  const me = useMe();
  const logout = useLogout();
  const preview = useQuery({
    queryKey: ['invitation', token],
    queryFn: () => api.get<InvitationPreview>(`/invitations/${encodeURIComponent(token)}`),
    retry: false,
  });
  const accept = useMutation({
    mutationFn: () =>
      api.post<{ orgId: string; orgSlug: string }>(
        `/invitations/${encodeURIComponent(token)}/accept`,
      ),
    onSuccess: async (res) => {
      await qc.invalidateQueries({ queryKey: qk.myOrgs });
      router.replace(`/${res.orgSlug}`);
    },
  });

  if (preview.isPending) {
    return (
      <div className="flex justify-center py-8">
        <Spinner className="h-6 w-6 text-muted" label={t('app.loading')} />
      </div>
    );
  }
  if (preview.isError) {
    return (
      <div role="alert">
        <AuthTitle description={t('invite.invalid')}>{t('auth.linkInvalidTitle')}</AuthTitle>
        <Link href="/" className="text-sm font-medium text-accent hover:underline">
          {t('common.back')}
        </Link>
      </div>
    );
  }
  const inv = preview.data;
  const role = t(`roles.${inv.role}` as MessageKey);
  const next = `/invite/${token}`;
  return (
    <>
      <AuthTitle
        description={t('invite.description', {
          inviter: inv.inviterName ?? '—',
          org: inv.orgName,
          role,
        })}
      >
        {t('invite.title', { org: inv.orgName })}
      </AuthTitle>
      <FormError message={accept.error ? errorMessage(accept.error, t) : null} />
      {me.data ? (
        me.data.email === inv.email ? (
          <Button
            variant="primary"
            size="lg"
            className="w-full justify-center"
            loading={accept.isPending}
            onClick={() => accept.mutate()}
          >
            {t('invite.accept')}
          </Button>
        ) : (
          <div className="flex flex-col gap-3">
            <p className="text-sm text-muted">{t('invite.wrongAccount', { email: inv.email })}</p>
            <Button
              variant="secondary"
              onClick={async () => {
                await logout.mutateAsync().catch(() => undefined);
                router.replace(`/login?next=${encodeURIComponent(next)}`);
              }}
            >
              {t('nav.logout')}
            </Button>
          </div>
        )
      ) : (
        <div className="flex flex-col gap-2">
          <p className="mb-2 text-sm text-muted">
            {t('invite.loginToAccept', { email: inv.email })}
          </p>
          <Button asChild variant="primary" size="lg" className="justify-center">
            <Link
              href={`/register?invite=${encodeURIComponent(token)}&email=${encodeURIComponent(inv.email)}&next=${encodeURIComponent(next)}`}
            >
              {t('auth.register')}
            </Link>
          </Button>
          <Button asChild variant="secondary" size="lg" className="justify-center">
            <Link href={`/login?next=${encodeURIComponent(next)}`}>{t('auth.login')}</Link>
          </Button>
        </div>
      )}
    </>
  );
}

export function CreateOrganizationForm() {
  const t = useT();
  const router = useRouter();
  const qc = useQueryClient();
  const me = useMe();
  const orgs = useMyOrgs();
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [slugTouched, setSlugTouched] = useState(false);
  const create = useMutation({
    mutationFn: () => api.post<OrgDto>('/orgs', { name, ...(slug ? { slug } : {}) }),
    onSuccess: async (org) => {
      await qc.invalidateQueries({ queryKey: qk.myOrgs });
      router.replace(`/${org.slug}`);
    },
  });
  const signedOut = me.error instanceof ApiError && me.error.status === 401;
  useEffect(() => {
    if (signedOut) router.replace('/login?next=/onboarding');
  }, [signedOut, router]);
  const effectiveSlug = slugTouched ? slug : slugify(name);
  const slugError = create.error instanceof ApiError ? create.error.fieldError('slug') : undefined;
  return (
    <>
      <AuthTitle description={t('onboarding.description')}>{t('onboarding.title')}</AuthTitle>
      <form
        className="flex flex-col gap-4"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          if (!name.trim()) return;
          if (!slugTouched) setSlug(effectiveSlug);
          create.mutate();
        }}
      >
        <FormError message={create.error && !slugError ? errorMessage(create.error, t) : null} />
        <Field label={t('onboarding.orgName')} required>
          {(p) => (
            <Input {...p} value={name} onChange={(e) => setName(e.target.value)} maxLength={120} />
          )}
        </Field>
        <Field label={t('onboarding.orgSlug')} hint={`/${effectiveSlug || '…'}`} error={slugError}>
          {(p) => (
            <Input
              {...p}
              value={effectiveSlug}
              onChange={(e) => {
                setSlugTouched(true);
                setSlug(e.target.value.toLowerCase());
              }}
              maxLength={48}
            />
          )}
        </Field>
        <Button
          type="submit"
          variant="primary"
          size="lg"
          className="justify-center"
          loading={create.isPending}
          disabled={!name.trim()}
        >
          {t('onboarding.create')}
        </Button>
        {orgs.data && orgs.data.length > 0 ? (
          <Link href="/" className="text-center text-sm text-accent hover:underline">
            {t('common.back')}
          </Link>
        ) : (
          <p className="text-center text-xs text-subtle">{t('onboarding.joinInstead')}</p>
        )}
      </form>
    </>
  );
}
