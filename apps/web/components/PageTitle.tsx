'use client';

import { useEffect } from 'react';
import { useI18n, type StringKey } from '@/lib/i18n';

/**
 * Keeps the browser title in step with the language switch.
 *
 * Each static page carries its own Turkish title (Turkish is the default
 * language). When the visitor switches language the title follows, so a tab,
 * a bookmark or a screen reader names the page in the language on screen.
 *
 * Give either `k`, the key of an interface string, or `title`, text that is
 * already in the right language. The name of a mall is passed as `title`,
 * exactly as it is: names are never translated.
 */
export function PageTitle({ title, k }: { title?: string; k?: StringKey }) {
  const { t } = useI18n();
  const own = title ?? (k ? t(k) : '');
  const site = t('appName');
  useEffect(() => {
    const wanted = own ? `${own} — ${site}` : site;
    const apply = () => {
      if (document.title !== wanted) document.title = wanted;
    };
    apply();
    // After a navigation inside the app the framework writes the new page's
    // static, Turkish title, and it may do so after this effect has run. Watch
    // the head, so that the title stays in the language on screen.
    const observer = new MutationObserver(apply);
    observer.observe(document.head, { childList: true, subtree: true, characterData: true });
    return () => observer.disconnect();
  }, [own, site]);
  return null;
}
