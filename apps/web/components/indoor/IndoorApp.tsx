'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  PlaceSearch,
  RoutingGraph,
  buildInstructions,
  minutes,
  routeLinesByLevel,
  trCollator,
  type Concept,
  type MallPack,
  type Place,
  type Profile,
  type Route,
  type RouteStep,
} from '@avm/core';
import { useI18n, type StringKey } from '@/lib/i18n';
import { Badge, Icon } from '@/lib/icons';
import { FACILITY_LABEL, GROUP_LABEL, categoryLabel, familyOf, formatHours, iconOf } from '@/lib/labels';
import { asset, useStored } from '@/lib/store';
// The map engine is imported directly, not lazily: it then sits among this
// page's own scripts and downloads with them, instead of starting only after
// the page has come to life. (Splitting it off again and announcing it from
// the server-rendered page was tried and measured: it was slower, because the
// engine's style sheet and loader then arrived in a second wave.) Only the
// sample venue's route imports this file.
import IndoorMap, { type MapFocus, type MapMarker } from './IndoorMap';

const CHIPS: Array<{ concept: Concept; label: StringKey; icon: string }> = [
  { concept: 'food', label: 'chipFood', icon: 'food' },
  { concept: 'wc', label: 'chipWc', icon: 'wc' },
  { concept: 'elevator', label: 'chipElevator', icon: 'elevator' },
  { concept: 'escalator', label: 'chipEscalator', icon: 'escalator' },
  { concept: 'entrance', label: 'chipExits', icon: 'entrance' },
  { concept: 'atm', label: 'chipAtm', icon: 'atm' },
  { concept: 'prayer', label: 'chipPrayer', icon: 'prayer' },
  { concept: 'parking', label: 'chipParking', icon: 'parking' },
];

const PROFILES: Array<{ id: Profile; label: StringKey; hint?: StringKey }> = [
  { id: 'fastest', label: 'routeFastest' },
  { id: 'step_free', label: 'routeStepFree', hint: 'routeStepFreeHint' },
  { id: 'no_escalator', label: 'routeNoEscalator', hint: 'routeNoEscalatorHint' },
];

interface Parked {
  level: number;
  placeId: string;
  zone: string;
  note: string;
  savedAt: string;
}

interface Report {
  placeId: string | null;
  placeName: string;
  type: string;
  note: string;
  hasPhoto: boolean;
  createdAt: string;
  status: 'queued';
}

/**
 * Spoken name of a floor button. It begins with what the button shows ("AZ"),
 * so that someone using voice control can say what they see (WCAG 2.5.3),
 * followed by the mall's own floor name. Where the floor name already starts
 * with the short label ("1. Kat", "-2 Otopark") it is not said twice.
 */
function floorButtonName(short: string, label: string): string {
  const first = (label.split(/\s+/)[0] ?? '').replace(/[.,:;]+$/, '');
  return first.toLocaleLowerCase('tr') === short.toLocaleLowerCase('tr') ? label : `${short} — ${label}`;
}

type StartChoice = { kind: 'place'; id: string } | { kind: 'point'; level: number; node: number; point: [number, number] } | null;

export default function IndoorApp({ packUrl }: { packUrl: string }) {
  const { t, l, lang, contrast } = useI18n();
  const [pack, setPack] = useState<MallPack | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [level, setLevel] = useState(0);
  const [view, setView] = useState<'map' | 'list'>('map');
  const [query, setQuery] = useState('');
  const [chip, setChip] = useState<Concept | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [destinationId, setDestinationId] = useState<string | null>(null);
  const [start, setStart] = useState<StartChoice>(null);
  const [profile, setProfile] = useState<Profile>('fastest');
  const [picking, setPicking] = useState(false);
  const [extrude, setExtrude] = useState(false);
  const [activeStep, setActiveStep] = useState(0);
  const [focus, setFocus] = useState<MapFocus | null>(null);
  const [dialog, setDialog] = useState<'report' | 'parked' | 'legend' | null>(null);
  const [parked, setParked] = useStored<Parked | null>('avm.parked.demo-avm', null);
  const [reports, setReports] = useStored<Report[]>('avm.reports', []);
  const [reportSent, setReportSent] = useState(false);
  const searchInput = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch(asset(packUrl))
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((data: MallPack) => {
        if (cancelled) return;
        setPack(data);
        const params = new URLSearchParams(window.location.search);
        const wantLevel = params.get('level');
        setLevel(wantLevel !== null && data.levels.some((lv) => String(lv.ordinal) === wantLevel) ? Number(wantLevel) : data.default_level);
        const from = params.get('from');
        const to = params.get('to');
        if (from && data.places.some((p) => p.id === from)) {
          setStart({ kind: 'place', id: from });
          const place = data.places.find((p) => p.id === from)!;
          if (place.level !== null && wantLevel === null) setLevel(place.level);
        }
        if (to && data.places.some((p) => p.id === to)) {
          setDestinationId(to);
          setSelectedId(to);
        }
      })
      .catch((e: Error) => !cancelled && setError(e.message));
    return () => {
      cancelled = true;
    };
  }, [packUrl]);

  const search = useMemo(() => (pack ? new PlaceSearch(pack.places, pack.levels) : null), [pack]);
  const graph = useMemo(() => (pack ? new RoutingGraph(pack.network) : null), [pack]);
  const placeById = useMemo(() => new Map((pack?.places ?? []).map((p) => [p.id, p])), [pack]);
  const levelLabel = useCallback(
    (ordinal: number | null) => (ordinal === null || !pack ? '' : l(pack.levels.find((lv) => lv.ordinal === ordinal)?.label)),
    [pack, l],
  );
  const placeName = useCallback(
    (place: Place | null | undefined) => {
      if (!place) return '';
      return place.gate_label ?? (l(place.name) || l(FACILITY_LABEL[place.facility ?? '']));
    },
    [l],
  );

  const results = useMemo(() => {
    if (!search) return [];
    if (query.trim()) return search.search(query, { level, limit: 40 });
    if (chip) return search.byConcept(chip, { level });
    return [];
  }, [search, query, chip, level]);

  const selected = selectedId ? placeById.get(selectedId) ?? null : null;
  const destination = destinationId ? placeById.get(destinationId) ?? null : null;
  const startPlace = start?.kind === 'place' ? placeById.get(start.id) ?? null : null;
  const entrances = useMemo(
    () => (pack?.places ?? []).filter((p) => p.kind === 'entrance' && p.nodes.length).sort((a, b) => trCollator.compare(a.gate_label ?? '', b.gate_label ?? '')),
    [pack],
  );

  const route: Route | null = useMemo(() => {
    if (!graph || !destination || !start) return null;
    const startNodes = start.kind === 'place' ? startPlace?.nodes ?? [] : [start.node];
    if (!startNodes.length || !destination.nodes.length) return null;
    return graph.route(startNodes, destination.nodes, profile);
  }, [graph, destination, start, startPlace, profile]);

  const steps: RouteStep[] = useMemo(
    () => (pack && route ? buildInstructions(pack, route, { from: startPlace, to: destination }) : []),
    [pack, route, startPlace, destination],
  );
  const routeLines = useMemo(() => (pack && route ? routeLinesByLevel(pack, route) : null), [pack, route]);

  // A new route: show the floor it starts on, framed around its first stretch.
  useEffect(() => {
    setActiveStep(0);
    if (!pack || !route || !routeLines) return;
    const first = pack.network.nodes[route.nodes[0]!]!;
    setLevel(first.level);
    const lines = routeLines.get(first.level) ?? [];
    let w = Infinity, s = Infinity, e = -Infinity, n = -Infinity;
    for (const line of lines) {
      for (const [lon, lat] of line) {
        w = Math.min(w, lon); e = Math.max(e, lon); s = Math.min(s, lat); n = Math.max(n, lat);
      }
    }
    if (Number.isFinite(w)) setFocus({ bounds: [w, s, e, n], nonce: Date.now() });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [route]);

  const markers: MapMarker[] = useMemo(() => {
    const out: MapMarker[] = [];
    if (!pack) return out;
    if (route) {
      const first = pack.network.nodes[route.nodes[0]!]!;
      const last = pack.network.nodes[route.nodes[route.nodes.length - 1]!]!;
      out.push({ kind: 'start', level: first.level, point: start?.kind === 'point' ? start.point : [first.lon, first.lat] });
      out.push({ kind: 'end', level: last.level, point: [last.lon, last.lat] });
    } else if (start?.kind === 'point') {
      out.push({ kind: 'start', level: start.level, point: start.point });
    }
    if (parked) {
      const place = placeById.get(parked.placeId);
      if (place && place.level !== null) out.push({ kind: 'car', level: place.level, point: place.point });
    }
    return out;
  }, [pack, route, start, parked, placeById]);

  const select = useCallback(
    (id: string | null) => {
      setSelectedId(id);
      if (!id) return;
      const place = placeById.get(id);
      if (place && place.level !== null) {
        setLevel(place.level);
        setFocus({ point: place.point, nonce: Date.now() });
      }
    },
    [placeById],
  );

  const onPick = useCallback(
    (pickLevel: number, lngLat: [number, number]) => {
      if (!pack) return;
      const cos = Math.cos((lngLat[1] * Math.PI) / 180);
      let best = -1;
      let bestD = Infinity;
      for (const node of pack.network.nodes) {
        if (node.level !== pickLevel || node.kind === 'lift') continue;
        const d = ((node.lon - lngLat[0]) * cos) ** 2 + (node.lat - lngLat[1]) ** 2;
        if (d < bestD) {
          bestD = d;
          best = node.id;
        }
      }
      if (best >= 0) setStart({ kind: 'point', level: pickLevel, node: best, point: lngLat });
      setPicking(false);
    },
    [pack],
  );

  const goToStep = useCallback(
    (index: number) => {
      if (!pack || !route) return;
      const step = steps[index];
      if (!step) return;
      setActiveStep(index);
      const nodeId = route.nodes[Math.min(step.nodeIndex, route.nodes.length - 1)]!;
      const node = pack.network.nodes[nodeId]!;
      setLevel(step.kind === 'connector' && step.toLevel !== undefined && index > 0 ? step.level : node.level);
      setFocus({ point: [node.lon, node.lat], nonce: Date.now() });
      setView('map');
    },
    [pack, route, steps],
  );

  if (error) return <p className="notice error" role="alert">{error}</p>;
  if (!pack) return <p className="notice" role="status">{t('loading')}</p>;

  const currentLevel = pack.levels.find((lv) => lv.ordinal === level);
  const planMissing = currentLevel?.plan_status !== 'published';
  const sheet: 'route' | 'place' | 'results' | null = destination ? 'route' : selected ? 'place' : query.trim() || chip ? 'results' : null;
  const levelsDesc = [...pack.levels].sort((a, b) => b.ordinal - a.ordinal);
  const here = results.filter((r) => r.place.level === level);
  const elsewhere = results.filter((r) => r.place.level !== level);

  const clearRoute = () => {
    setDestinationId(null);
    setStart(null);
    setPicking(false);
  };

  const resultRow = (place: Place) => (
    <li key={place.id}>
      <button type="button" className="row" onClick={() => select(place.id)}>
        <Badge name={iconOf(place)} family={familyOf(place)} />
        <span className="row-text">
          <span className="row-title">{placeName(place)}</span>
          <span className="row-sub">
            {l(categoryLabel(place))} · {levelLabel(place.level)}
            {place.unit_number ? ` · ${place.unit_number}` : ''}
            {place.direction === 'unknown' ? ` · ${t('directionUnknown')}` : ''}
          </span>
        </span>
      </button>
    </li>
  );

  return (
    <div className="indoor" data-testid="indoor-app">
      {pack.venue.sample_data && (
        <p className="sample-banner" role="note" data-testid="sample-banner">
          <Icon name="warning" size={16} /> <span>{l(pack.venue.notice)}</span>
        </p>
      )}

      <div className="indoor-top">
        <form
          className="searchbar"
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            if (results[0]) select(results[0].place.id);
          }}
        >
          <Icon name="search" size={18} />
          <label className="sr-only" htmlFor="place-search">{t('searchInMall')}</label>
          <input
            id="place-search"
            ref={searchInput}
            type="search"
            value={query}
            placeholder={t('searchInMall')}
            autoComplete="off"
            onChange={(e) => {
              setQuery(e.target.value);
              setChip(null);
              setSelectedId(null);
            }}
          />
          {(query || chip) && (
            <button type="button" className="icon-button" aria-label={t('close')} onClick={() => { setQuery(''); setChip(null); }}>
              <Icon name="close" size={16} />
            </button>
          )}
        </form>
        <div className="chips" role="group" aria-label={t('search')}>
          {CHIPS.map((c) => (
            <button
              key={c.concept}
              type="button"
              className="chip"
              aria-pressed={chip === c.concept}
              onClick={() => {
                setChip(chip === c.concept ? null : c.concept);
                setQuery('');
                setSelectedId(null);
              }}
            >
              <Icon name={c.icon} size={16} /> {t(c.label)}
            </button>
          ))}
        </div>
      </div>

      <div className="indoor-stage">
        {view === 'map' ? (
          <IndoorMap
            pack={pack}
            level={level}
            lang={lang}
            contrast={contrast}
            extrude={extrude}
            selectedId={selectedId}
            highlightIds={sheet === 'results' ? here.map((r) => r.place.id) : []}
            routeLines={routeLines}
            markers={markers}
            picking={picking}
            focus={focus}
            onSelect={select}
            onPick={onPick}
            ariaLabel={`${t('indoorMap')}: ${l(pack.venue.name)}, ${levelLabel(level)}`}
          />
        ) : (
          <FloorList
            pack={pack}
            level={level}
            selectedId={selectedId}
            onSelect={select}
            placeName={placeName}
            levelLabel={levelLabel}
          />
        )}

        {planMissing && view === 'map' && (
          <div className="plan-missing" role="status" data-testid="plan-missing">
            <strong>{t('planInProgress')}</strong>
            <span>{t('floorNoPlan')}</span>
            <button type="button" className="button" onClick={() => setView('list')}>{t('viewList')}</button>
          </div>
        )}
        {picking && <p className="pick-hint" role="status">{t('pickHint')}</p>}

        <nav className="floors" aria-label={t('floors')}>
          {levelsDesc.map((lv) => (
            <button
              key={lv.ordinal}
              type="button"
              className="floor-button"
              aria-pressed={lv.ordinal === level}
              aria-label={`${floorButtonName(lv.short, l(lv.label))}${lv.plan_status !== 'published' ? ` — ${t('planInProgress')}` : ''}`}
              title={l(lv.label)}
              data-plan={lv.plan_status}
              onClick={() => setLevel(lv.ordinal)}
            >
              {lv.short}
              {routeLines?.has(lv.ordinal) && <span className="floor-dot" aria-hidden="true" />}
            </button>
          ))}
        </nav>

        <div className="tools" role="toolbar" aria-label={t('indoorMap')}>
          <button
            type="button"
            className="tool"
            aria-pressed={view === 'list'}
            aria-label={view === 'map' ? t('viewList') : t('viewMap')}
            onClick={() => setView(view === 'map' ? 'list' : 'map')}
          >
            <Icon name={view === 'map' ? 'list' : 'map'} size={18} />
            <span>{view === 'map' ? t('viewList') : t('viewMap')}</span>
          </button>
          {view === 'map' && (
            <button type="button" className="tool" aria-pressed={extrude} aria-label={t('view3d')} onClick={() => setExtrude(!extrude)}>
              <Icon name="layers" size={18} />
              <span>{t('view3d')}</span>
            </button>
          )}
          <button type="button" className="tool" aria-label={t('parkedTitle')} onClick={() => setDialog('parked')}>
            <Icon name="car" size={18} />
            <span>{t('parkedTitle')}</span>
          </button>
          <button type="button" className="tool" aria-label={t('legend')} onClick={() => setDialog('legend')}>
            <Icon name="info" size={18} />
            <span>{t('legend')}</span>
          </button>
        </div>
        <p className="floor-name" aria-live="polite" data-testid="floor-name">{levelLabel(level)}</p>
      </div>

      {sheet && (
        <section className="sheet" aria-live="polite" data-testid={`sheet-${sheet}`}>
          {sheet === 'results' && (
            <>
              <h2 className="sheet-title">
                {results.length} {t('results')}
                <button type="button" className="icon-button" aria-label={t('close')} onClick={() => { setQuery(''); setChip(null); }}>
                  <Icon name="close" size={16} />
                </button>
              </h2>
              {results.length === 0 && <p className="muted">{t('noResults')}</p>}
              {here.length > 0 && <ul className="rows">{here.map((r) => resultRow(r.place))}</ul>}
              {elsewhere.length > 0 && (
                <>
                  <h3 className="sheet-subtitle">{t('onOtherFloors')}</h3>
                  <ul className="rows">{elsewhere.map((r) => resultRow(r.place))}</ul>
                </>
              )}
            </>
          )}

          {sheet === 'place' && selected && (
            <PlaceDetails
              place={selected}
              name={placeName(selected)}
              levelLabel={levelLabel}
              onClose={() => setSelectedId(null)}
              onDirections={() => {
                setDestinationId(selected.id);
                if (!start && entrances[0]) setStart({ kind: 'place', id: (entrances.find((e) => e.main) ?? entrances[0]).id });
              }}
              onStartHere={() => {
                setStart({ kind: 'place', id: selected.id });
                setSelectedId(null);
                searchInput.current?.focus();
              }}
              onReport={() => { setReportSent(false); setDialog('report'); }}
            />
          )}

          {sheet === 'route' && destination && (
            <div className="route" data-testid="route-panel">
              <h2 className="sheet-title">
                {placeName(destination)}
                <button type="button" className="icon-button" aria-label={t('clearRoute')} onClick={clearRoute}>
                  <Icon name="close" size={16} />
                </button>
              </h2>
              <div className="route-ends">
                <label htmlFor="route-from">{t('from')}</label>
                <select
                  id="route-from"
                  value={start?.kind === 'place' ? start.id : start?.kind === 'point' ? '__point' : ''}
                  onChange={(e) => {
                    const v = e.target.value;
                    if (v === '__pick') {
                      setPicking(true);
                      setView('map');
                    } else if (v === '__parked' && parked) setStart({ kind: 'place', id: parked.placeId });
                    else if (v && v !== '__point') setStart({ kind: 'place', id: v });
                  }}
                >
                  {!start && <option value="">{t('chooseStart')}</option>}
                  {start?.kind === 'point' && <option value="__point">{t('pointOnMap')} · {levelLabel(start.level)}</option>}
                  {startPlace && !entrances.some((e) => e.id === startPlace.id) && (
                    <option value={startPlace.id}>{placeName(startPlace)} · {levelLabel(startPlace.level)}</option>
                  )}
                  <optgroup label={t('entrances')}>
                    {entrances.map((e) => (
                      <option key={e.id} value={e.id}>{placeName(e)} · {levelLabel(e.level)}</option>
                    ))}
                  </optgroup>
                  {parked && <option value="__parked">{t('parkedSaved')}: {parked.zone}</option>}
                  <option value="__pick">{t('chooseOnMap')}…</option>
                </select>
                <span className="route-to"><strong>{t('to')}:</strong> {placeName(destination)} · {levelLabel(destination.level)}</span>
              </div>
              <div className="profiles" role="radiogroup" aria-label={t('walkingTime')}>
                {PROFILES.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    role="radio"
                    aria-checked={profile === p.id}
                    className="profile"
                    title={p.hint ? t(p.hint) : undefined}
                    onClick={() => setProfile(p.id)}
                  >
                    {t(p.label)}
                  </button>
                ))}
              </div>
              {start && !route && <p className="notice" role="status" data-testid="no-route">{t('noRoute')}</p>}
              {route && (
                <>
                  <p className="route-summary" data-testid="route-summary">
                    <strong>{minutes(route.duration)} {t('minutes')}</strong>
                    <span>{Math.round(route.distance)} {t('metres')}</span>
                    <span>{route.levels.map((lv) => pack.levels.find((x) => x.ordinal === lv)?.short ?? lv).join(' → ')}</span>
                  </p>
                  <h3 className="sheet-subtitle">{t('steps')}</h3>
                  <ol className="steps" data-testid="route-steps">
                    {steps.map((step, index) => (
                      <li key={index}>
                        <button type="button" className="step" aria-current={index === activeStep ? 'step' : undefined} onClick={() => goToStep(index)}>
                          <span className="step-icon"><Icon name={step.icon} size={18} /></span>
                          <span>{step.text[lang]}</span>
                        </button>
                      </li>
                    ))}
                  </ol>
                  <div className="step-nav">
                    <button type="button" className="button" disabled={activeStep === 0} onClick={() => goToStep(activeStep - 1)}>{t('prevStep')}</button>
                    <button type="button" className="button primary" disabled={activeStep >= steps.length - 1} onClick={() => goToStep(activeStep + 1)}>{t('nextStep')}</button>
                  </div>
                </>
              )}
              <p className="muted small">{t('blueDot')}</p>
            </div>
          )}
        </section>
      )}

      {dialog === 'parked' && (
        <Dialog title={t('parkedTitle')} onClose={() => setDialog(null)}>
          <ParkedForm
            pack={pack}
            parked={parked}
            placeName={placeName}
            levelLabel={levelLabel}
            onSave={(value) => setParked(value)}
            onGo={() => {
              if (!parked) return;
              setDestinationId(parked.placeId);
              setSelectedId(parked.placeId);
              if (!start && entrances[0]) setStart({ kind: 'place', id: (entrances.find((e) => e.main) ?? entrances[0]).id });
              setDialog(null);
            }}
          />
        </Dialog>
      )}

      {dialog === 'report' && (
        <Dialog title={t('reportTitle')} onClose={() => setDialog(null)}>
          {reportSent ? (
            <p role="status" data-testid="report-thanks">{t('reportThanks')}</p>
          ) : (
            <ReportForm
              subject={selected ? placeName(selected) : l(pack.venue.name)}
              onSend={(type, note, hasPhoto) => {
                setReports([
                  ...reports,
                  { placeId: selected?.id ?? null, placeName: selected ? placeName(selected) : '', type, note, hasPhoto, createdAt: new Date().toISOString(), status: 'queued' },
                ]);
                setReportSent(true);
              }}
            />
          )}
          <p className="muted small">{t('reportPrototype')}</p>
        </Dialog>
      )}

      {dialog === 'legend' && (
        <Dialog title={t('legend')} onClose={() => setDialog(null)}>
          <Legend pack={pack} />
        </Dialog>
      )}
    </div>
  );
}

function PlaceDetails(props: {
  place: Place;
  name: string;
  levelLabel: (ordinal: number | null) => string;
  onClose: () => void;
  onDirections: () => void;
  onStartHere: () => void;
  onReport: () => void;
}) {
  const { place, name, levelLabel, onClose, onDirections, onStartHere, onReport } = props;
  const { t, l } = useI18n();
  const hours = formatHours(place.hours, t('everyDay'));
  const routable = place.nodes.length > 0;
  return (
    <div className="place" data-testid="place-details">
      <h2 className="sheet-title">
        <Badge name={iconOf(place)} family={familyOf(place)} />
        <span>{name}</span>
        <button type="button" className="icon-button" aria-label={t('close')} onClick={onClose}>
          <Icon name="close" size={16} />
        </button>
      </h2>
      <ProvenanceBadge place={place} />
      <dl className="facts">
        <dt>{t('category')}</dt><dd>{l(categoryLabel(place))}</dd>
        <dt>{t('floor')}</dt><dd>{levelLabel(place.level)}</dd>
        {place.unit_number && (<><dt>{t('unit')}</dt><dd>{place.unit_number}</dd></>)}
        {hours && (<><dt>{t('hours')}</dt><dd>{hours}</dd></>)}
        {place.opens_to && (<><dt>{t('opensTo')}</dt><dd>{l({ tr: place.opens_to, en: place.opens_to_en ?? place.opens_to })}</dd></>)}
        {place.levels_served && place.levels_served.length > 1 && place.facility === 'elevator' && (
          <><dt>{t('servesFloors')}</dt><dd>{place.levels_served.map((lv) => levelLabel(lv)).join(' · ')}</dd></>
        )}
        {place.facility && ['escalator', 'travelator'].includes(place.facility) && (
          <>
            <dt>{t('goesTo')}</dt>
            <dd data-testid="direction">
              {place.direction === 'unknown'
                ? t('directionUnknown')
                : `${levelLabel(place.from_level ?? null)} → ${levelLabel(place.to_level ?? null)} (${place.direction === 'up' ? t('up') : t('down')})`}
            </dd>
          </>
        )}
        {place.accessible && (<><dt>♿</dt><dd>{t('accessible')}</dd></>)}
        {place.car_park_access && (<><dt>P</dt><dd>{t('carParkAccess')}</dd></>)}
      </dl>
      <div className="actions">
        <button type="button" className="button primary" onClick={onDirections} disabled={!routable} data-testid="directions">
          <Icon name="right" size={16} /> {t('directionsTo')}
        </button>
        <button type="button" className="button" onClick={onStartHere} disabled={!routable}>
          <Icon name="start" size={16} /> {t('startHere')}
        </button>
        <button type="button" className="button" onClick={onReport}>
          <Icon name="flag" size={16} /> {t('reportProblem')}
        </button>
      </div>
    </div>
  );
}

function ProvenanceBadge({ place }: { place: Place }) {
  const { t } = useI18n();
  const status = place.prov.status;
  if (status === 'verified') {
    return <p className="prov verified"><Icon name="check" size={14} /> {t('verified')} · {t('lastVerified')}: {place.prov.last_verified}</p>;
  }
  if (status === 'sample') {
    return <p className="prov sample" data-testid="prov-sample"><Icon name="warning" size={14} /> {t('sampleBadge')} · {t('lastVerified')}: {t('never')}</p>;
  }
  return <p className="prov unverified"><Icon name="warning" size={14} /> {t('notVerified')}</p>;
}

function FloorList(props: {
  pack: MallPack;
  level: number;
  selectedId: string | null;
  onSelect: (id: string) => void;
  placeName: (place: Place) => string;
  levelLabel: (ordinal: number | null) => string;
}) {
  const { pack, level, selectedId, onSelect, placeName, levelLabel } = props;
  const { t, l } = useI18n();
  const current = pack.levels.find((lv) => lv.ordinal === level);
  const onLevel = pack.places.filter((p) => p.level === level);
  const groups: Array<[string, Place[]]> = [
    ['entrance', onLevel.filter((p) => p.kind === 'entrance')],
    ...(['shop', 'food', 'market', 'health', 'service', 'leisure'] as const).map(
      (g) => [g, onLevel.filter((p) => p.kind === 'tenant' && p.group === g)] as [string, Place[]],
    ),
    ['facility', onLevel.filter((p) => p.kind === 'facility')],
  ];
  const unmatched = pack.directory_unmatched.filter((d) => d.level_ordinal === level);
  return (
    <div className="floor-list" data-testid="floor-list">
      <h2>{levelLabel(level)}</h2>
      <p className="muted">{t('listViewIntro')}</p>
      {current?.plan_status !== 'published' && (
        <p className="notice" role="status"><strong>{t('planInProgress')}.</strong> {t('floorNoPlan')}</p>
      )}
      {groups.filter(([, places]) => places.length > 0).map(([group, places]) => (
        <section key={group} aria-labelledby={`group-${group}`}>
          <h3 id={`group-${group}`}>{l(GROUP_LABEL[group])} <span className="count">({places.length})</span></h3>
          <ul className="rows">
            {[...places].sort((a, b) => trCollator.compare(placeName(a), placeName(b))).map((place) => (
              <li key={place.id}>
                <button type="button" className="row" aria-current={place.id === selectedId ? 'true' : undefined} onClick={() => onSelect(place.id)}>
                  <Badge name={iconOf(place)} family={familyOf(place)} />
                  <span className="row-text">
                    <span className="row-title">{placeName(place)}</span>
                    <span className="row-sub">
                      {l(categoryLabel(place))}
                      {place.unit_number ? ` · ${place.unit_number}` : ''}
                      {place.direction === 'unknown' ? ` · ${t('directionUnknown')}` : ''}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
      {unmatched.length > 0 && (
        <section aria-labelledby="group-unmatched">
          <h3 id="group-unmatched">{t('unmatchedDirectory')} <span className="count">({unmatched.length})</span></h3>
          <ul className="rows">
            {unmatched.map((entry) => (
              <li key={entry.name} className="row static">
                <Badge name="unknown" family="service" />
                <span className="row-text">
                  <span className="row-title">{entry.name}</span>
                  <span className="row-sub">{entry.unit_number} · {t('notVerified')}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  const { t } = useI18n();
  const ref = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      previous?.focus();
    };
  }, [onClose]);
  return (
    <div className="dialog-backdrop" onClick={onClose}>
      <div className="dialog" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={ref} onClick={(e) => e.stopPropagation()}>
        <h2 className="sheet-title">
          {title}
          <button type="button" className="icon-button" aria-label={t('close')} onClick={onClose}>
            <Icon name="close" size={16} />
          </button>
        </h2>
        {children}
      </div>
    </div>
  );
}

function ParkedForm(props: {
  pack: MallPack;
  parked: Parked | null;
  placeName: (place: Place) => string;
  levelLabel: (ordinal: number | null) => string;
  onSave: (value: Parked | null) => void;
  onGo: () => void;
}) {
  const { pack, parked, placeName, levelLabel, onSave, onGo } = props;
  const { t } = useI18n();
  const zones = pack.places.filter((p) => p.facility === 'parking' && p.nodes.length);
  const [zone, setZone] = useState(parked?.placeId ?? zones[0]?.id ?? '');
  const [note, setNote] = useState(parked?.note ?? '');
  return (
    <div className="form">
      {parked && (
        <p className="notice" data-testid="parked-saved">
          <strong>{t('parkedSaved')}:</strong> {parked.zone} · {levelLabel(parked.level)}{parked.note ? ` · ${parked.note}` : ''}
        </p>
      )}
      <label htmlFor="parked-zone">{t('chipParking')}</label>
      <select id="parked-zone" value={zone} onChange={(e) => setZone(e.target.value)}>
        {zones.map((z) => (
          <option key={z.id} value={z.id}>{placeName(z)} · {levelLabel(z.level)}</option>
        ))}
      </select>
      <label htmlFor="parked-note">{t('parkedNote')}</label>
      <input id="parked-note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={80} />
      <div className="actions">
        <button
          type="button"
          className="button primary"
          onClick={() => {
            const place = zones.find((z) => z.id === zone);
            if (place && place.level !== null) onSave({ level: place.level, placeId: place.id, zone: placeName(place), note, savedAt: new Date().toISOString() });
          }}
        >
          {t('parkedSave')}
        </button>
        {parked && <button type="button" className="button" onClick={onGo}>{t('parkedGo')}</button>}
        {parked && <button type="button" className="button" onClick={() => onSave(null)}>{t('parkedClear')}</button>}
      </div>
      <p className="muted small">{t('parkedHint')}</p>
    </div>
  );
}

function ReportForm({ subject, onSend }: { subject: string; onSend: (type: string, note: string, hasPhoto: boolean) => void }) {
  const { t } = useI18n();
  const [type, setType] = useState('moved');
  const [note, setNote] = useState('');
  const [hasPhoto, setHasPhoto] = useState(false);
  return (
    <form
      className="form"
      onSubmit={(e) => {
        e.preventDefault();
        onSend(type, note, hasPhoto);
      }}
    >
      <p><strong>{subject}</strong></p>
      <label htmlFor="report-type">{t('reportType')}</label>
      <select id="report-type" value={type} onChange={(e) => setType(e.target.value)}>
        <option value="moved">{t('reportMoved')}</option>
        <option value="closed">{t('reportClosed')}</option>
        <option value="wrong_facility">{t('reportWrongFacility')}</option>
        <option value="other">{t('reportOther')}</option>
      </select>
      <label htmlFor="report-note">{t('reportNote')}</label>
      <textarea id="report-note" rows={3} value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} />
      <label htmlFor="report-photo">{t('reportPhoto')}</label>
      <input id="report-photo" type="file" accept="image/*" capture="environment" onChange={(e) => setHasPhoto(Boolean(e.target.files?.length))} />
      <button type="submit" className="button primary" data-testid="report-send">{t('reportSend')}</button>
    </form>
  );
}

function Legend({ pack }: { pack: MallPack }) {
  const { t, l } = useI18n();
  const groups = ['shop', 'food', 'market', 'health', 'service', 'leisure'];
  const facilities = [...new Set(pack.places.filter((p) => p.facility).map((p) => p.facility!))];
  return (
    <div className="legend">
      <ul className="legend-grid">
        {groups.map((g) => (
          <li key={g}><span className={`swatch swatch-${g}`} aria-hidden="true" /><Badge name={g === 'health' ? 'health' : g} family={g} size={22} /> {l(GROUP_LABEL[g])}</li>
        ))}
        <li><span className="swatch swatch-nonpublic" aria-hidden="true" /> {l({ tr: 'Ziyaretçiye kapalı alan (taralı)', en: 'Not open to visitors (hatched)' })}</li>
        <li><span className="swatch swatch-void" aria-hidden="true" /> {l({ tr: 'Galeri boşluğu (taralı)', en: 'Open to below (hatched)' })}</li>
      </ul>
      <ul className="legend-grid">
        {facilities.map((f) => {
          const place = pack.places.find((p) => p.facility === f)!;
          return <li key={f}><Badge name={iconOf(place)} family={familyOf(place)} size={22} /> {l(FACILITY_LABEL[f])}</li>;
        })}
      </ul>
      <p className="muted small">{t('dataset')}: {pack.dataset.version} · {t('lastVerified')}: {pack.dataset.last_verified ?? t('never')}</p>
      <p className="muted small">{pack.dataset.attribution}</p>
      <p className="muted small">{t('blueDot')}</p>
    </div>
  );
}
