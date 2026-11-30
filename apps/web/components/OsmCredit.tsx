'use client';

import { useI18n } from '@/lib/i18n';

export const OSM_COPYRIGHT_URL = 'https://www.openstreetmap.org/copyright';

/**
 * The OpenStreetMap credit, linked to the page that explains the licence, as
 * the OpenStreetMap Foundation's attribution guideline asks. An ordinary link:
 * nothing is requested from openstreetmap.org unless the visitor follows it.
 */
export function OsmCredit() {
  const { t } = useI18n();
  return (
    <a href={OSM_COPYRIGHT_URL} rel="noopener noreferrer" className="osm-credit">
      {t('osmCredit')}
    </a>
  );
}
