'use client';

import Link from 'next/link';
import { useI18n } from '@/lib/i18n';
import { Icon } from '@/lib/icons';
import { MAP_WORKER_URL } from '@/lib/maplibre';
import { asset } from '@/lib/store';
import IndoorApp from './indoor/IndoorApp';

export const DEMO_PACK_URL = '/packs/demo-avm.json';

/** The label fonts the map asks for as soon as it draws its first floor. */
const FIRST_GLYPHS = ['/fonts/Noto Sans Medium/0-255.pbf', '/fonts/Noto Sans Medium/256-511.pbf'];

/**
 * The one venue with an indoor map in Phase 0 — fictional, and labelled so.
 *
 * Everything the map needs is announced in the page head, so the browser
 * fetches the mall pack, the map worker and the label fonts while it is still
 * busy with the app's own scripts, instead of one after another.
 */
export function DemoMallPage() {
  const { t } = useI18n();
  return (
    <div className="mall-page demo-page">
      {/* Low priority: wanted early, but never ahead of the page's own scripts. */}
      <link rel="preload" as="fetch" crossOrigin="anonymous" fetchPriority="low" href={asset(DEMO_PACK_URL)} />
      <link rel="modulepreload" fetchPriority="low" href={MAP_WORKER_URL} />
      {FIRST_GLYPHS.map((href) => (
        <link key={href} rel="preload" as="fetch" crossOrigin="anonymous" fetchPriority="low" href={encodeURI(asset(href))} />
      ))}
      <div className="mall-bar">
        <Link href="/" className="back" prefetch={false}><Icon name="left" size={16} /> {t('back')}</Link>
        <h1>Demo AVM <span className="sample-tag">{t('sampleBadge')}</span></h1>
      </div>
      <IndoorApp packUrl={DEMO_PACK_URL} />
    </div>
  );
}
