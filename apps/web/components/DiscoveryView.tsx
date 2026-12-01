'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { fold, isTypoOf, trCollator } from '@avm/core';
import { useI18n } from '@/lib/i18n';
import { Icon } from '@/lib/icons';
import { DEMO_MALL, hasPosition, type Registry, type RegistryMall } from '@/lib/registry';
import { asset, useStored } from '@/lib/store';
import { CoverageBadge, GradeLegend, StatusChip } from './CoverageBadge';
import { OsmCredit } from './OsmCredit';
import { PageTitle } from './PageTitle';

const DiscoveryMap = dynamic(() => import('./DiscoveryMap'), { ssr: false, loading: () => <div className="discovery-map" /> });

function distanceKm(a: [number, number], b: [number, number]): number {
  const rad = Math.PI / 180;
  const dLat = (b[1] - a[1]) * rad;
  const dLon = (b[0] - a[0]) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[1] * rad) * Math.cos(b[1] * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

export function DiscoveryView() {
  const { t } = useI18n();
  const [registry, setRegistry] = useState<Registry | null>(null);
  const [query, setQuery] = useState('');
  const [district, setDistrict] = useState('');
  const [side, setSide] = useState('');
  const [grade, setGrade] = useState('');
  const [onlyFavourites, setOnlyFavourites] = useState(false);
  const [favourites, setFavourites] = useStored<string[]>('avm.favourites', []);
  const [tab, setTab] = useState<'list' | 'map'>('list');
  const [position, setPosition] = useState<[number, number] | null>(null);
  const [positionError, setPositionError] = useState(false);

  useEffect(() => {
    fetch(asset('/data/registry.json'))
      .then((r) => r.json())
      .then(setRegistry)
      .catch(() => setRegistry({ generated: '', verification: '', osm_data_date: null, attribution: [], grades: {}, count: 0, malls: [] }));
  }, []);

  const districts = useMemo(
    () => [...new Set((registry?.malls ?? []).map((m) => m.district).filter((d): d is string => Boolean(d)))].sort(trCollator.compare),
    [registry],
  );

  const { malls: filtered, closeMatches } = useMemo(() => {
    const words = fold(query).split(' ').filter(Boolean);
    const candidates = (registry?.malls ?? []).filter((m) => {
      if (district && m.district !== district) return false;
      if (side && m.side !== side) return false;
      if (grade && m.grade !== grade) return false;
      if (onlyFavourites && !favourites.includes(m.id)) return false;
      return true;
    });
    let malls = candidates.filter((m) => {
      if (!words.length) return true;
      const haystack = fold([m.name, ...m.aliases, m.district ?? '', m.address ?? ''].join(' '));
      const compact = haystack.replace(/ /g, '');
      return words.every((w) => haystack.includes(w) || compact.includes(w));
    });
    // Nothing matches as typed: a slip of the finger is forgiven, by the same
    // rule as inside a mall ("kanyn" finds Kanyon). Names, aliases and
    // districts only, and the list says that these are close matches.
    let closeMatches = false;
    if (words.length && malls.length === 0) {
      malls = candidates.filter((m) => {
        const known = fold([m.name, ...m.aliases, m.district ?? ''].join(' ')).split(' ').filter(Boolean);
        return words.every((w) => known.some((k) => k === w || isTypoOf(w, k)));
      });
      closeMatches = malls.length > 0;
    }
    if (position) {
      // Malls without a position cannot be measured: they go to the end, in name order.
      const d = (m: RegistryMall) => (hasPosition(m) ? distanceKm(position, [m.lon, m.lat]) : Infinity);
      malls = [...malls].sort((a, b) => {
        const da = d(a);
        const db = d(b);
        return da === db ? trCollator.compare(a.name, b.name) : da - db;
      });
    } else {
      malls = [...malls].sort((a, b) => trCollator.compare(a.name, b.name));
    }
    return { malls, closeMatches };
  }, [registry, query, district, side, grade, onlyFavourites, favourites, position]);

  // Counted from the data on screen, so the note below the map is true for any filter.
  const notOnMap = useMemo(() => filtered.filter((m) => !hasPosition(m)).length, [filtered]);

  const demoVisible =
    !district && !side && (!grade || grade === 'A') && (!onlyFavourites || favourites.includes(DEMO_MALL.id)) &&
    (!query || fold('Demo AVM örnek sample').includes(fold(query)));

  const toggleFavourite = (id: string) =>
    setFavourites(favourites.includes(id) ? favourites.filter((f) => f !== id) : [...favourites, id]);

  const locate = () => {
    if (position) {
      setPosition(null);
      return;
    }
    if (!navigator.geolocation) {
      setPositionError(true);
      return;
    }
    // Used on this device only, to sort the list. Nothing is sent or stored —
    // which is also why no link on this page is fetched before it is opened:
    // a prefetch of the nearest malls' pages would tell the server where the
    // visitor is.
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setPositionError(false);
        setPosition([pos.coords.longitude, pos.coords.latitude]);
      },
      () => setPositionError(true),
      { enableHighAccuracy: false, timeout: 8000 },
    );
  };

  return (
    <div className="discovery" data-tab={tab}>
      <PageTitle k="titleHome" />
      <section className="discovery-controls" aria-label={t('search')}>
        <h1 className="page-title">{t('tagline')}</h1>
        <form className="searchbar" role="search" onSubmit={(e) => e.preventDefault()}>
          <Icon name="search" size={18} />
          <label className="sr-only" htmlFor="mall-search">{t('searchMalls')}</label>
          <input id="mall-search" type="search" value={query} placeholder={t('searchMalls')} onChange={(e) => setQuery(e.target.value)} autoComplete="off" />
        </form>
        <div className="filters" data-testid="filters">
          <label className="sr-only" htmlFor="f-district">{t('district')}</label>
          <select id="f-district" value={district} onChange={(e) => setDistrict(e.target.value)}>
            <option value="">{t('allDistricts')}</option>
            {districts.map((d) => <option key={d} value={d}>{d}</option>)}
          </select>
          <label className="sr-only" htmlFor="f-side">{t('side')}</label>
          <select id="f-side" value={side} onChange={(e) => setSide(e.target.value)}>
            <option value="">{t('bothSides')}</option>
            <option value="Avrupa">{t('europe')}</option>
            <option value="Anadolu">{t('anatolia')}</option>
          </select>
          <label className="sr-only" htmlFor="f-grade">{t('coverage')}</label>
          <select id="f-grade" className="filter-wide" value={grade} onChange={(e) => setGrade(e.target.value)}>
            <option value="">{t('allCoverage')}</option>
            <option value="B">{t('gradeB')}</option>
            <option value="C">{t('gradeC')}</option>
            <option value="D">{t('gradeD')}</option>
            <option value="E">{t('gradeE')}</option>
            <option value="?">{t('gradeUnknown')}</option>
          </select>
          <button type="button" className="chip" aria-pressed={onlyFavourites} onClick={() => setOnlyFavourites(!onlyFavourites)}>
            <Icon name="heart" size={16} /> {t('favourites')}
          </button>
          <button type="button" className="chip" aria-pressed={Boolean(position)} onClick={locate} title={t('nearMeHint')}>
            <Icon name="pin" size={16} /> {t('nearMe')}
          </button>
        </div>
        {positionError && <p className="notice" role="status">{t('nearMeDenied')}</p>}
        {position && (
          // On a phone there is no tooltip: what happens to the location is said on screen.
          <p className="near-note" role="status" data-testid="near-note">
            <Icon name="pin" size={14} /> {t('nearMeActive')}
          </p>
        )}
        <p className="draft-note" role="note" data-testid="draft-note">
          <Icon name="warning" size={16} /> {t('registryDraft')}
        </p>
        <div className="tabs" role="tablist" aria-label={t('map')}>
          <button type="button" role="tab" aria-selected={tab === 'list'} onClick={() => setTab('list')}>
            <Icon name="list" size={16} /> {t('list')}
          </button>
          <button type="button" role="tab" aria-selected={tab === 'map'} onClick={() => setTab('map')}>
            <Icon name="map" size={16} /> {t('map')}
          </button>
        </div>
      </section>

      <div className="discovery-body" data-tab={tab}>
        {/* Beside the list on a wide screen the map comes after 205 cards, two
            keyboard stops each. This link, shown when it has the focus, goes
            straight to it. (On a phone the map is a tab of its own.) */}
        <a
          className="skip-link skip-to-map"
          href="#overview-map"
          data-testid="skip-to-map"
          onClick={(event) => {
            event.preventDefault();
            document.querySelector<HTMLElement>('#overview-map canvas')?.focus();
          }}
        >
          {t('skipToMap')}
        </a>
        <section className="mall-list" aria-label={t('list')}>
          <p className="count-line" aria-live="polite" data-testid="mall-count">
            {/* The fictional sample venue is listed, but it is not counted as a mall. */}
            {registry ? `${filtered.length} ${t('malls')}` : t('loading')}
            {closeMatches && <span data-testid="close-matches"> · {t('closeMatches')}</span>}
          </p>
          <details className="grade-help" data-testid="grade-help">
            <summary>{t('gradeLegendTitle')}</summary>
            <p>{t('gradeLegendIntro')}</p>
            <GradeLegend grades={['A', 'B', 'C', 'D', 'E', '?']} />
          </details>
          <ul className="mall-cards">
            {demoVisible && (
              <li className="mall-card demo" data-testid="demo-card">
                {/* prefetch={false} on every card: see the note in locate(). */}
                <Link href={`/avm/${DEMO_MALL.id}/`} className="mall-link" prefetch={false}>
                  <span className="mall-name">Demo AVM</span>
                  <span className="sample-tag">{t('sampleBadge')}</span>
                  <span className="mall-sub">{t('sampleVenue')}</span>
                  <span className="mall-cta">{t('openDemo')} →</span>
                </Link>
                <FavButton id={DEMO_MALL.id} on={favourites.includes(DEMO_MALL.id)} toggle={toggleFavourite} />
              </li>
            )}
            {filtered.map((mall) => (
              <li key={mall.id} className="mall-card">
                <Link href={`/avm/${mall.id}/`} className="mall-link" prefetch={false}>
                  <span className="mall-name">{mall.name}</span>
                  <span className="mall-sub">
                    {mall.district ?? t('unknown')}
                    {mall.side ? ` · ${mall.side === 'Avrupa' ? t('europe') : t('anatolia')}` : ''}
                    {position ? ` · ${hasPosition(mall) ? `${distanceKm(position, [mall.lon, mall.lat]).toFixed(1)} ${t('km')}` : t('distanceUnknown')}` : ''}
                  </span>
                  <span className="mall-badges">
                    <CoverageBadge grade={mall.grade} compact />
                    <StatusChip status={mall.status} confidence={mall.status_confidence} />
                    <span className="plan-tag">{t('planInProgress')}</span>
                    {!hasPosition(mall) && <span className="position-tag">{t('positionUnknown')}</span>}
                  </span>
                </Link>
                <FavButton id={mall.id} on={favourites.includes(mall.id)} toggle={toggleFavourite} />
              </li>
            ))}
          </ul>
          {registry && filtered.length === 0 && !demoVisible && <p className="muted">{t('noResults')}</p>}
          <p className="list-credit" data-testid="list-credit">
            {t('osmCreditUse')}: <OsmCredit /> (ODbL 1.0){registry?.osm_data_date ? ` · ${t('osmDataDate')} ${registry.osm_data_date}` : ''}
          </p>
        </section>
        <section className="discovery-map-wrap" id="overview-map" aria-label={t('map')}>
          <div className="map-frame">
            <DiscoveryMap malls={filtered} showDemo={demoVisible} position={position} />
            <p className="map-attribution" data-testid="map-credit">
              <OsmCredit /> (ODbL){registry?.osm_data_date ? ` · ${registry.osm_data_date}` : ''}
            </p>
          </div>
          {registry && notOnMap > 0 && (
            // Under the map, not on it: it must not cover a mark.
            <p className="map-missing" role="note" data-testid="map-missing">
              <Icon name="warning" size={14} />
              <span>
                {notOnMap === 1 ? t('mapMissingOne') : t('mapMissing').replace('{n}', String(notOnMap))}
                <button type="button" className="link-button" onClick={() => setTab('list')}>{t('mapShowList')}</button>
              </span>
            </p>
          )}
        </section>
      </div>
    </div>
  );
}

function FavButton({ id, on, toggle }: { id: string; on: boolean; toggle: (id: string) => void }) {
  const { t } = useI18n();
  return (
    <button type="button" className="fav" aria-pressed={on} aria-label={on ? t('removeFavourite') : t('addFavourite')} onClick={() => toggle(id)}>
      <Icon name="heart" size={18} />
    </button>
  );
}
