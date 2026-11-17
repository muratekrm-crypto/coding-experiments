'use client';

import Link from 'next/link';
import { useI18n } from '@/lib/i18n';
import { Icon } from '@/lib/icons';
import type { RegistryMall } from '@/lib/registry';
import { useStored } from '@/lib/store';
import { CoverageBadge, StatusChip } from './CoverageBadge';
import IndoorApp from './indoor/IndoorApp';

const EDGE_LABEL: Record<string, { tr: string; en: string }> = {
  outlet: { tr: 'Outlet merkezi', en: 'Outlet centre' },
  open_air_or_street: { tr: 'Açık hava / cadde perakendesi (ad ipucu)', en: 'Open-air / street retail (name hint)' },
  mixed_use: { tr: 'Karma kullanım: rezidans, kule, ofis', en: 'Mixed use: residence, tower, office' },
  carsi_bazaar: { tr: 'Çarşı / pazar', en: 'Çarşı / bazaar' },
  pasaj_arcade: { tr: 'Pasaj', en: 'Arcade' },
  han_or_business_centre: { tr: 'Han / iş merkezi', en: 'Han / business centre' },
  specialty_centre: { tr: 'Tek sektör merkezi', en: 'Single-trade centre' },
  retailer_anchored: { tr: 'Perakendeci adıyla anılan merkez', en: 'Centre named after a retailer' },
  marina_port_or_transport: { tr: 'Marina / liman / terminal perakendesi', en: 'Marina / port / terminal retail' },
  entertainment_complex: { tr: 'Eğlence kompleksi', en: 'Entertainment complex' },
};

const SOURCE_LABEL: Record<string, string> = {
  osm: 'OpenStreetMap', wikidata: 'Wikidata', ayd: 'AYD', wikipedia: 'Vikipedi / Wikipedia (lead)',
};

export function MallPage({ mall, demo, generated, osmDate }: { mall?: RegistryMall; demo?: boolean; generated?: string; osmDate?: string | null }) {
  const { t, l, lang } = useI18n();
  const [favourites, setFavourites] = useStored<string[]>('avm.favourites', []);

  if (demo) {
    return (
      <div className="mall-page demo-page">
        <div className="mall-bar">
          <Link href="/" className="back"><Icon name="left" size={16} /> {t('back')}</Link>
          <h1>Demo AVM <span className="sample-tag">{t('sampleBadge')}</span></h1>
        </div>
        <IndoorApp packUrl="/packs/demo-avm.json" />
      </div>
    );
  }
  if (!mall) return null;
  const isFav = favourites.includes(mall.id);
  const sideLabel = mall.side === 'Avrupa' ? t('europe') : mall.side === 'Anadolu' ? t('anatolia') : t('unknown');
  const src = (text: string | null) => (text ? <span className="src">{t('source')}: {text}</span> : null);

  return (
    <article className="mall-page" data-testid="mall-page">
      <div className="mall-bar">
        <Link href="/" className="back"><Icon name="left" size={16} /> {t('back')}</Link>
        <h1>{mall.name}</h1>
        <button
          type="button"
          className="fav"
          aria-pressed={isFav}
          aria-label={isFav ? t('removeFavourite') : t('addFavourite')}
          onClick={() => setFavourites(isFav ? favourites.filter((f) => f !== mall.id) : [...favourites, mall.id])}
        >
          <Icon name="heart" size={18} />
        </button>
      </div>

      <section className="plan-pending" aria-labelledby="plan-h" data-testid="plan-pending">
        <h2 id="plan-h"><Icon name="warning" size={18} /> {t('planInProgress')}</h2>
        <p>{t('planMissingBody')}</p>
        <p className="muted">{t('storeListMissing')}</p>
      </section>

      <section aria-labelledby="info-h">
        <h2 id="info-h">{t('mallInfo')} <span className="unverified-tag">{t('notVerified')}</span></h2>
        <dl className="facts wide">
          <dt>{t('status')}</dt>
          <dd>
            <StatusChip status={mall.status} confidence={mall.status_confidence} />
            <ul className="evidence">
              {mall.status_evidence.map((e) => <li key={e}>{e}</li>)}
              {mall.status_notes.map((e) => <li key={e}>{e}</li>)}
            </ul>
          </dd>
          <dt>{t('district')}</dt>
          <dd>{mall.district ?? t('unknown')} {src(mall.district_source)}</dd>
          <dt>{t('side')}</dt>
          <dd>{sideLabel}</dd>
          <dt>{t('address')}</dt>
          <dd>{mall.address ?? t('unknown')} {src(mall.address_source)}</dd>
          <dt>{t('website')}</dt>
          <dd>
            {mall.website ? <a href={mall.website} rel="noopener noreferrer nofollow">{mall.website}</a> : t('unknown')}
            {mall.website_status && <span className="src">{mall.website_status}</span>}
          </dd>
          <dt>{t('opened')}</dt>
          <dd>{mall.opening_year ?? t('unknown')}</dd>
          {mall.aliases.length > 0 && (<><dt>a.k.a.</dt><dd>{mall.aliases.join(' · ')}</dd></>)}
          <dt>{t('lastVerified')}</dt>
          <dd>{mall.last_verified ?? t('never')}</dd>
        </dl>
      </section>

      <section aria-labelledby="cov-h">
        <h2 id="cov-h">{t('coverage')}</h2>
        <p><CoverageBadge grade={mall.grade} /></p>
        {mall.grade_basis && <p>{mall.grade_basis}</p>}
        {mall.floor_plan_form && <p className="muted">{mall.floor_plan_form}</p>}
        {mall.grade_needs.length > 0 && <p className="muted">{t('needs')}: {mall.grade_needs.join('; ')}</p>}
        <p className="muted small">{t('gradeNote')}</p>
      </section>

      {mall.edge_cases.length > 0 && (
        <section aria-labelledby="edge-h">
          <h2 id="edge-h">{t('edgeCase')}</h2>
          <ul>
            {mall.edge_cases.map((e) => <li key={e}>{EDGE_LABEL[e]?.[lang] ?? e}</li>)}
          </ul>
        </section>
      )}

      <section aria-labelledby="src-h">
        <h2 id="src-h">{t('sources')}</h2>
        <ul className="sources">
          {mall.sources.map((s) => (
            <li key={s.source + s.ref}>
              <a href={s.url} rel="noopener noreferrer nofollow">{SOURCE_LABEL[s.source] ?? s.source}</a> <span className="muted">{s.ref}</span>
            </li>
          ))}
        </ul>
        <p className="muted small">
          {l({ tr: 'Kayıt', en: 'Registry' })}: {generated?.slice(0, 10)} · OpenStreetMap: {osmDate} · © OpenStreetMap contributors (ODbL)
        </p>
      </section>
    </article>
  );
}
