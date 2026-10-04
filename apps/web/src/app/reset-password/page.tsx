import type { Metadata } from 'next';
import { Suspense } from 'react';
import { serverTranslator } from '@/lib/i18n/server';
import { ResetForm } from './reset-form';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await serverTranslator();
  return { title: t('auth.resetPassword') };
}

export default function ResetPasswordPage() {
  return (
    <Suspense>
      <ResetForm />
    </Suspense>
  );
}
