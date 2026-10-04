import type { Metadata } from 'next';
import { Suspense } from 'react';
import { serverTranslator } from '@/lib/i18n/server';
import { RegisterForm } from './register-form';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await serverTranslator();
  return { title: t('auth.signUp') };
}

export default function RegisterPage() {
  return (
    <Suspense>
      <RegisterForm />
    </Suspense>
  );
}
