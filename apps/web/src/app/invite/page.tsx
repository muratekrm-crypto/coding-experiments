import type { Metadata } from 'next';
import { Suspense } from 'react';
import { serverTranslator } from '@/lib/i18n/server';
import { InviteView } from './invite-view';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await serverTranslator();
  return { title: t('settings.invitations') };
}

export default function InvitePage() {
  return (
    <Suspense>
      <InviteView />
    </Suspense>
  );
}
