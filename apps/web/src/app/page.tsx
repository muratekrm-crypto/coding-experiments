import { cookies } from 'next/headers';
import Link from 'next/link';
import { Logo } from '@/components/brand/logo';
import { serverTranslator } from '@/lib/i18n/server';
import { HomeRedirect } from './home-redirect';

const FEATURES = ['issues', 'projects', 'docs', 'databases', 'chat', 'api'] as const;

export default async function HomePage() {
  const c = await cookies();
  if (c.has('nx_sess') || c.has('nx_at')) return <HomeRedirect />;
  const { t } = await serverTranslator();
  return (
    <div className="min-h-dvh bg-bg">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-4 py-5 sm:px-6">
        <Logo />
        <nav aria-label={t('landing.accountNav')} className="flex items-center gap-2">
          <Link
            href="/login"
            className="rounded-md px-3 py-1.5 text-sm font-medium hover:bg-surface-hover"
          >
            {t('landing.signIn')}
          </Link>
          <Link
            href="/register"
            className="rounded-md bg-accent px-3 py-1.5 text-sm font-medium text-accent-fg hover:bg-accent-hover"
          >
            {t('landing.getStarted')}
          </Link>
        </nav>
      </header>
      <main id="main" className="mx-auto max-w-6xl px-4 pb-24 pt-12 sm:px-6 sm:pt-20">
        <h1 className="max-w-3xl text-4xl font-semibold tracking-tight sm:text-6xl">
          {t('landing.headline')}
        </h1>
        <p className="mt-6 max-w-2xl text-lg text-fg-muted">{t('landing.intro')}</p>
        <div className="mt-10 flex flex-wrap gap-3">
          <Link
            href="/register"
            className="rounded-md bg-accent px-5 py-2.5 text-sm font-semibold text-accent-fg hover:bg-accent-hover"
          >
            {t('landing.createWorkspace')}
          </Link>
          <Link
            href="/login"
            className="rounded-md border border-border px-5 py-2.5 text-sm font-semibold hover:bg-surface-hover"
          >
            {t('landing.signIn')}
          </Link>
        </div>
        <ul className="mt-20 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((key) => (
            <li key={key} className="rounded-xl border border-border bg-surface p-5">
              <h2 className="font-semibold">{t(`landing.features.${key}.title`)}</h2>
              <p className="mt-2 text-sm text-fg-muted">{t(`landing.features.${key}.body`)}</p>
            </li>
          ))}
        </ul>
      </main>
    </div>
  );
}
