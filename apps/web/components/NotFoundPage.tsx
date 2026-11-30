'use client';

import Link from 'next/link';
import { useI18n } from '@/lib/i18n';
import { Icon } from '@/lib/icons';
import { PageTitle } from './PageTitle';

/** Shown for any address that is not a page: Turkish by default, like the rest of the app. */
export function NotFoundPage() {
  const { t } = useI18n();
  return (
    <article className="about not-found" data-testid="not-found">
      <PageTitle title={t('notFoundTitle')} />
      <h1>{t('notFoundTitle')}</h1>
      <p>{t('notFoundBody')}</p>
      <p>
        <Link href="/" className="back" prefetch={false}><Icon name="left" size={16} /> {t('notFoundBack')}</Link>
      </p>
    </article>
  );
}
