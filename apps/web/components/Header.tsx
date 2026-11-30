'use client';

import Link from 'next/link';
import { useI18n } from '@/lib/i18n';
import { Icon } from '@/lib/icons';

export function Header() {
  const { t, lang, setLang, contrast, setContrast } = useI18n();
  return (
    <header className="app-header">
      <Link href="/" className="brand" prefetch={false}>
        <Icon name="map" size={22} />
        <span>{t('appName')}</span>
      </Link>
      {/* Named for what it holds: the about page, the contrast switch and the language switch. */}
      <nav className="header-tools" aria-label={t('siteTools')}>
        <Link href="/hakkinda/" className="header-button header-about" title={t('about')} prefetch={false}>
          <Icon name="info" size={18} />
          <span className="header-about-text">{t('about')}</span>
        </Link>
        <button
          type="button"
          className="header-button"
          aria-pressed={contrast}
          onClick={() => setContrast(!contrast)}
          title={t('highContrast')}
        >
          <Icon name="contrast" size={18} />
          <span className="sr-only">{t('highContrast')}</span>
        </button>
        <button
          type="button"
          className="header-button"
          onClick={() => setLang(lang === 'tr' ? 'en' : 'tr')}
          // The spoken name starts with the visible "EN" / "TR" (WCAG 2.5.3).
          aria-label={lang === 'tr' ? 'EN — Switch to English' : "TR — Türkçe'ye geç"}
          data-testid="lang-toggle"
        >
          <Icon name="globe" size={18} />
          <span>{lang === 'tr' ? 'EN' : 'TR'}</span>
        </button>
      </nav>
    </header>
  );
}
