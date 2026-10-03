'use client';

import { slugify } from '@nexus/shared';
import type { Organization } from '@nexus/shared/contracts';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { AuthCard } from '@/components/auth/auth-card';
import { Button } from '@/components/ui/button';
import { Field, FormError } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { ApiError, http } from '@/lib/api/client';
import { meQueryKey, useAuth } from '@/lib/auth/auth-provider';
import { useT } from '@/lib/i18n/provider';
import { rememberOrg } from '@/lib/utils/navigation';

export default function OnboardingPage() {
  const t = useT();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { memberships } = useAuth();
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
  return (
    <AuthCard title={t('onboarding.title')} subtitle={t('onboarding.subtitle')}>
      <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
        <FormError message={err && !Object.keys(fields).length ? err.message : null} />
        <Field label={t('onboarding.orgName')} required error={fields.name}>
          <Input
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (!slugEdited) setSlug(slugify(e.target.value));
            }}
            autoFocus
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
      </form>
    </AuthCard>
  );
}
