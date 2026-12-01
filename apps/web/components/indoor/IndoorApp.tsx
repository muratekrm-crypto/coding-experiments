'use client';

import { useCallback, useEffect, useId, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type RefObject } from 'react';
import {
  PlaceSearch,
  RoutingGraph,
  buildInstructions,
  isAlreadyThere,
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
import { CATEGORY_LABEL, FACILITY_LABEL, GROUP_LABEL, categoryLabel, familyOf, formatHours, iconOf } from '@/lib/labels';
import { asset, useStored } from '@/lib/store';
// The map engine is imported directly, not lazily: it then sits among this
// page's own scripts and downloads with them, instead of starting only after
// the page has come to life. (Splitting it off again and announcing it from
// the server-rendered page was tried and measured: it was slower, because the
// engine's style sheet and loader then arrived in a second wave.) Only the
// sample venue's route imports this file.
import IndoorMap, { type MapFocus, type MapMarker } from './IndoorMap';
import { Dialog } from './Dialog';
import { ReportDialog, type Report } from './ReportDialog';
import { landmarksForNamesakes } from './landmarks';
import { resolvePick, type PickRefusal, type StartChoice } from './pick';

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

/**
 * The three ways to be routed, each with one sentence that says what it uses.
 * `no_escalator` is the brief's "avoid escalators (for strollers)".
 */
const PROFILES: Array<{ id: Profile; label: StringKey; hint: StringKey }> = [
  { id: 'fastest', label: 'routeFastest', hint: 'routeFastestHint' },
  { id: 'step_free', label: 'routeStepFree', hint: 'routeStepFreeHint' },
  { id: 'no_escalator', label: 'routeNoEscalator', hint: 'routeNoEscalatorHint' },
];

const PICK_REFUSAL: Record<PickRefusal, StringKey> = {
  no_plan: 'pickNoPlan',
  outside: 'pickOutside',
  not_walkable: 'pickNotWalkable',
};

/** Facilities whose opening hours a visitor would ask about; for these, missing hours are shown as unknown. */
const HOURS_MATTER = new Set(['info', 'lost_found', 'stroller', 'play_area', 'food_court', 'prayer', 'first_aid', 'parking', 'ev_charging', 'baby_care']);

interface Parked {
  level: number;
  placeId: string;
  zone: string;
  note: string;
  savedAt: string;
}

type DialogState = { kind: 'parked' } | { kind: 'legend' } | { kind: 'report'; placeId: string | null } | null;
type Sheet = 'route' | 'place' | 'results' | null;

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

/** An http(s) address as a link target, or null when the value is not one. */
function safeUrl(value: string): URL | null {
  try {
    const url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(value) ? value : `https://${value}`);
    return url.protocol === 'http:' || url.protocol === 'https:' ? url : null;
  } catch {
    return null;
  }
}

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
  const [pickRefusal, setPickRefusal] = useState<PickRefusal | null>(null);
  const [linkProblems, setLinkProblems] = useState<StringKey[]>([]);
  const [extrude, setExtrude] = useState(false);
  const [activeStep, setActiveStep] = useState(0);
  const [focus, setFocus] = useState<MapFocus | null>(null);
  const [dialog, setDialog] = useState<DialogState>(null);
  const [storedParked, setParked] = useStored<Parked | null>('avm.parked.demo-avm', null);
  const [reports, setReports] = useStored<Report[]>('avm.reports', []);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const sheetRef = useRef<HTMLElement | null>(null);
  const sheetHeading = useRef<HTMLHeadingElement | null>(null);
  const shownSheet = useRef<Sheet>(null);
  const lastSelected = useRef<string | null>(null);
  /** Set when a keyboard action opens a sheet from a control that stays on screen (Enter in the search box). */
  const focusNextSheet = useRef(false);

  useEffect(() => {
    let cancelled = false;
    fetch(asset(packUrl))
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((data: MallPack) => {
        if (cancelled) return;
        setPack(data);
        // A link may carry a floor, a starting point and a destination (this is
        // what a QR code at a partner mall would hold). Whatever in it does not
        // exist in this mall is reported on screen, not silently dropped.
        const params = new URLSearchParams(window.location.search);
        const problems: StringKey[] = [];
        const wantLevel = params.get('level');
        const levelKnown = wantLevel !== null && data.levels.some((lv) => String(lv.ordinal) === wantLevel);
        if (wantLevel !== null && !levelKnown) problems.push('linkBadLevel');
        setLevel(levelKnown ? Number(wantLevel) : data.default_level);
        const from = params.get('from');
        const to = params.get('to');
        if (from !== null) {
          const place = data.places.find((p) => p.id === from);
          if (place && place.nodes.length === 0) {
            // An emergency exit, or anything else without a door in the network: never a start.
            problems.push('linkNotRoutableFrom');
          } else if (place) {
            setStart({ kind: 'place', id: from });
            if (place.level !== null && !levelKnown) setLevel(place.level);
          } else problems.push('linkBadFrom');
        }
        if (to !== null) {
          const target = data.places.find((p) => p.id === to);
          if (target && target.nodes.length === 0) {
            // Shown, so the visitor sees what the link meant — but no route is opened.
            problems.push('linkNotRoutableTo');
            setSelectedId(to);
            if (target.level !== null && !levelKnown) setLevel(target.level);
          } else if (target) {
            setDestinationId(to);
            setSelectedId(to);
          } else problems.push('linkBadTo');
        }
        setLinkProblems(problems);
      })
      .catch((e: Error) => !cancelled && setError(e.message));
    return () => {
      cancelled = true;
    };
  }, [packUrl]);

  // The index is given the very label tables the screen uses, so that any
  // category or facility name a visitor reads can be typed back, in either
  // language — and the directory entries of a floor without a plan, so that
  // a store the mall lists is found even though it has no place on the map.
  const search = useMemo(
    () =>
      pack
        ? new PlaceSearch(pack.places, pack.levels, {
            categoryLabels: CATEGORY_LABEL,
            facilityLabels: FACILITY_LABEL,
            groupLabels: GROUP_LABEL,
            unplaced: pack.directory_unmatched,
          })
        : null,
    [pack],
  );
  const graph = useMemo(() => (pack ? new RoutingGraph(pack.network) : null), [pack]);
  const placeById = useMemo(() => new Map((pack?.places ?? []).map((p) => [p.id, p])), [pack]);
  // What the device remembers is checked against this venue before it is
  // used: only a parking zone that a route can reach counts. A record written
  // by hand, or left over from an older dataset, could otherwise put a place
  // that must never start a route (an emergency exit) into the start list.
  const parked = useMemo(() => {
    if (!storedParked || typeof storedParked !== 'object') return null;
    const place = placeById.get(storedParked.placeId);
    return place && place.facility === 'parking' && place.nodes.length > 0 ? storedParked : null;
  }, [storedParked, placeById]);
  const landmarks = useMemo(() => (pack ? landmarksForNamesakes(pack) : new Map<string, Place>()), [pack]);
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
  /** "Kapı 2 yakınında" for a place that shares its name with another on the same floor; '' otherwise. */
  const nearText = useCallback(
    (place: Place) => {
      const landmark = landmarks.get(place.id);
      return landmark ? t('near').replace('{x}', placeName(landmark)) : '';
    },
    [landmarks, placeName, t],
  );

  const results = useMemo(() => {
    if (!search) return [];
    if (query.trim()) return search.search(query, { level, limit: 40 });
    if (chip) return search.byConcept(chip, { level });
    return [];
  }, [search, query, chip, level]);
  /** Matches the mall lists but that have no position yet (their floor has no plan). */
  const unplaced = useMemo(() => {
    if (!search) return [];
    if (query.trim()) return search.searchUnplaced(query, { level, limit: 20 });
    if (chip) return search.unplacedByConcept(chip, { level });
    return [];
  }, [search, query, chip, level]);

  const selected = selectedId ? placeById.get(selectedId) ?? null : null;
  const destination = destinationId ? placeById.get(destinationId) ?? null : null;
  const startPlace = start?.kind === 'place' ? placeById.get(start.id) ?? null : null;
  const entrances = useMemo(
    () => (pack?.places ?? []).filter((p) => p.kind === 'entrance' && p.nodes.length).sort((a, b) => trCollator.compare(a.gate_label ?? '', b.gate_label ?? '')),
    [pack],
  );
  const sheet: Sheet = destination ? 'route' : selected ? 'place' : query.trim() || chip ? 'results' : null;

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
    } else if (startPlace && startPlace.level !== null) {
      // A start set by link or by "start here" is on the map before any destination is chosen.
      out.push({ kind: 'start', level: startPlace.level, point: startPlace.point });
    }
    if (parked) {
      const place = placeById.get(parked.placeId);
      if (place && place.level !== null) out.push({ kind: 'car', level: place.level, point: place.point });
    }
    return out;
  }, [pack, route, start, startPlace, parked, placeById]);

  const select = useCallback(
    (id: string | null) => {
      setSelectedId(id);
      if (!id) return;
      lastSelected.current = id;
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
      const result = resolvePick(pack, pickLevel, lngLat);
      if (!result.ok) {
        // Refused, with the reason on screen; the visitor can tap again.
        setPickRefusal(result.reason);
        return;
      }
      setStart(result.start);
      setPicking(false);
      setPickRefusal(null);
    },
    [pack],
  );

  const stopPicking = useCallback(() => {
    setPicking(false);
    setPickRefusal(null);
  }, []);

  const clearRoute = useCallback(() => {
    setDestinationId(null);
    setStart(null);
    stopPicking();
  }, [stopPicking]);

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
      // Keep the step that is now current in view, under the buttons that led to it.
      window.requestAnimationFrame(() => {
        sheetRef.current?.querySelector(`[data-step="${index}"]`)?.scrollIntoView({ block: 'nearest' });
      });
    },
    [pack, route, steps],
  );

  // Escape steps back one thing at a time: picking a start, the route, the
  // place, the results. (An open dialog takes Escape for itself.)
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented || dialog) return;
      if (picking) stopPicking();
      // Escape on a drop-down closes the drop-down; it must not also close the route behind it.
      else if ((event.target as HTMLElement | null)?.tagName === 'SELECT') return;
      else if (destinationId) clearRoute();
      else if (selectedId) setSelectedId(null);
      else if (query.trim() || chip) {
        setQuery('');
        setChip(null);
      } else return;
      event.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [dialog, picking, destinationId, selectedId, query, chip, stopPicking, clearRoute]);

  // When one panel replaces another, the control that had the focus is often
  // gone with it ("Yol tarifi al", "Rotayı kapat", a result row). Focus then
  // must not drop to the top of the page: it goes to the panel that appeared,
  // or back to the control that had opened the one that closed.
  useEffect(() => {
    const previous = shownSheet.current;
    if (previous === sheet) return;
    shownSheet.current = sheet;
    const active = document.activeElement;
    const lost = !active || active === document.body;
    const wanted = focusNextSheet.current;
    focusNextSheet.current = false;
    const panel = sheetRef.current;
    if (panel && sheet !== 'results') {
      // On a small screen the panel may open below the fold: bring it into view.
      const box = panel.getBoundingClientRect();
      if (box.top < 0 || box.bottom > window.innerHeight) panel.scrollIntoView({ block: 'nearest' });
    }
    if (!lost && !wanted) return;
    const root = rootRef.current;
    let target: HTMLElement | null = null;
    if (sheet === 'place' && previous === 'route') target = root?.querySelector<HTMLElement>('[data-testid="directions"]:not(:disabled)') ?? null;
    if (sheet === 'results' && lastSelected.current) target = root?.querySelector<HTMLElement>(`[data-place-row="${lastSelected.current}"]`) ?? null;
    if (!target && sheet) target = sheetHeading.current;
    // Nothing open any more: the map (or the list that stands in for it), not
    // the search field — focusing a text field would open a phone's keyboard.
    if (!target) target = root?.querySelector<HTMLElement>('.indoor-map canvas, .floor-list h2') ?? null;
    target?.focus();
  }, [sheet]);

  if (error) return <p className="notice error" role="alert">{error}</p>;
  if (!pack) return <p className="notice" role="status">{t('loading')}</p>;

  const sample = pack.venue.sample_data;
  const currentLevel = pack.levels.find((lv) => lv.ordinal === level);
  const planMissing = currentLevel?.plan_status !== 'published';
  const levelsDesc = [...pack.levels].sort((a, b) => b.ordinal - a.ordinal);
  const here = results.filter((r) => r.place.level === level);
  const elsewhere = results.filter((r) => r.place.level !== level);
  // Enter opens the first row as listed: this floor's matches come first.
  const firstListed = here[0] ?? elsewhere[0];
  const mainEntrance = entrances.find((e) => e.main) ?? entrances[0];
  const reportPlace = dialog?.kind === 'report' && dialog.placeId ? placeById.get(dialog.placeId) ?? null : null;

  const resultRow = (place: Place) => {
    const near = nearText(place);
    return (
      <li key={place.id}>
        <button type="button" className="row" data-place-row={place.id} onClick={() => select(place.id)}>
          <Badge name={iconOf(place)} family={familyOf(place)} unknown={place.direction === 'unknown'} />
          <span className="row-text">
            <span className="row-title">{placeName(place)}</span>
            <span className="row-sub">
              {l(categoryLabel(place))} · {levelLabel(place.level)}
              {place.unit_number ? ` · ${place.unit_number}` : ''}
              {near ? ` · ${near}` : ''}
              {place.direction === 'unknown' ? ` · ${t('directionUnknown')}` : ''}
              {place.facility === 'emergency_exit' ? ` · ${t('emergencyOnly')}` : ''}
            </span>
          </span>
        </button>
      </li>
    );
  };

  return (
    <div className="indoor" data-testid="indoor-app" data-sheet={sheet ?? undefined} ref={rootRef}>
      {sample && (
        <p className="sample-banner" role="note" data-testid="sample-banner">
          <Icon name="warning" size={16} /> <span>{l(pack.venue.notice)}</span>
        </p>
      )}

      <div className="search-cell">
        <form
          className="searchbar"
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            if (!firstListed) return;
            focusNextSheet.current = true;
            select(firstListed.place.id);
          }}
        >
          <Icon name="search" size={18} />
          <label className="sr-only" htmlFor="place-search">{t('searchInMall')}</label>
          <input
            id="place-search"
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
            <button type="button" className="icon-button" aria-label={t('clearSearch')} onClick={() => { setQuery(''); setChip(null); }}>
              <Icon name="close" size={16} />
            </button>
          )}
        </form>
      </div>

      {/* The panel follows the search field in the page, so that Tab goes from
          the field to its results; on a narrow screen it is laid out below the
          map all the same (see the grid in globals.css). */}
      {sheet && (
        <section className="sheet" aria-live={sheet === 'results' ? 'polite' : undefined} data-testid={`sheet-${sheet}`} ref={sheetRef}>
          {sheet === 'results' && (
            <>
              <h2 className="sheet-title" tabIndex={-1} ref={sheetHeading}>
                <span>{results.length + unplaced.length} {t('results')}</span>
                {sample && <span className="sample-tag">{t('sampleBadge')}</span>}
                <button type="button" className="icon-button" aria-label={t('close')} onClick={() => { setQuery(''); setChip(null); }}>
                  <Icon name="close" size={16} />
                </button>
              </h2>
              {results.length + unplaced.length === 0 && <p className="muted">{t('noResults')}</p>}
              {here.length > 0 && <ul className="rows">{here.map((r) => resultRow(r.place))}</ul>}
              {elsewhere.length > 0 && (
                <>
                  <h3 className="sheet-subtitle">{t('onOtherFloors')}</h3>
                  <ul className="rows">{elsewhere.map((r) => resultRow(r.place))}</ul>
                </>
              )}
              {unplaced.length > 0 && (
                <>
                  <h3 className="sheet-subtitle">{t('notOnMapYet')}</h3>
                  <p className="muted small">{t('notOnMapYetHint')}</p>
                  <ul className="rows" data-testid="unplaced-results">
                    {unplaced.map(({ entry }) => (
                      <li key={`${entry.level_ordinal}/${entry.unit_number}/${entry.name}`}>
                        <button
                          type="button"
                          className="row"
                          onClick={() => {
                            // Nothing to select on a map: show the floor it is on, as a list.
                            setLevel(entry.level_ordinal);
                            setView('list');
                            setQuery('');
                            setChip(null);
                          }}
                        >
                          <Badge name="unknown" family="service" />
                          <span className="row-text">
                            <span className="row-title">{entry.name}</span>
                            <span className="row-sub">
                              {l(CATEGORY_LABEL[entry.category] ?? CATEGORY_LABEL[entry.category.split('.')[0] ?? ''] ?? { tr: 'Mağaza', en: 'Store' })}
                              {' · '}{levelLabel(entry.level_ordinal)}
                              {entry.unit_number ? ` · ${entry.unit_number}` : ''}
                              {' · '}{t('planInProgress')} — {t('showFloor')}
                            </span>
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </>
          )}

          {sheet === 'place' && selected && (
            <PlaceDetails
              place={selected}
              name={placeName(selected)}
              near={landmarks.has(selected.id) ? placeName(landmarks.get(selected.id)) : ''}
              levelLabel={levelLabel}
              headingRef={sheetHeading}
              onClose={() => setSelectedId(null)}
              onDirections={() => {
                setDestinationId(selected.id);
                if (!start && mainEntrance) setStart({ kind: 'place', id: mainEntrance.id });
              }}
              onStartHere={() => {
                setStart({ kind: 'place', id: selected.id });
                setSelectedId(null);
              }}
              onReport={() => setDialog({ kind: 'report', placeId: selected.id })}
            />
          )}

          {sheet === 'route' && destination && (
            <div className="route" data-testid="route-panel">
              <h2 className="sheet-title" tabIndex={-1} ref={sheetHeading}>
                <span>{placeName(destination)}</span>
                {sample && <span className="sample-tag">{t('sampleBadge')}</span>}
                <button type="button" className="icon-button" aria-label={t('clearRoute')} onClick={clearRoute}>
                  <Icon name="close" size={16} />
                </button>
              </h2>
              <div className="route-ends">
                <label htmlFor="route-from">{t('from')}</label>
                <select
                  id="route-from"
                  value={picking ? '__pick' : start?.kind === 'place' ? start.id : start?.kind === 'point' ? '__point' : ''}
                  onChange={(e) => {
                    const v = e.target.value;
                    if (v === '__pick') {
                      setPickRefusal(null);
                      setPicking(true);
                      setView('map');
                      return;
                    }
                    // Any other choice ends picking: the list has answered the question.
                    stopPicking();
                    if (v === '__parked' && parked) setStart({ kind: 'place', id: parked.placeId });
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
                {picking && (
                  // The prompt sits here, beside the choice that started it — not
                  // over the map, where it would hide the very thing to tap.
                  <div className="pick-bar" data-testid="pick-bar">
                    <p role="status">{planMissing ? t('pickNoPlan') : t('pickHint')}</p>
                    {pickRefusal && <p className="pick-refusal" role="alert" data-testid="pick-refusal">{t(PICK_REFUSAL[pickRefusal])}</p>}
                    <button type="button" className="button" onClick={stopPicking} data-testid="pick-cancel">{t('pickCancel')}</button>
                  </div>
                )}
                <span className="route-to"><strong>{t('to')}:</strong> {placeName(destination)} · {levelLabel(destination.level)}</span>
              </div>
              {route && isAlreadyThere(route) ? (
                // Start and destination are the same place: say so, instead of "0 dk · 0 m" and options that change nothing.
                <p className="notice" role="status" data-testid="already-there">{steps[0]?.text[lang]}</p>
              ) : (
                <ProfilePicker profile={profile} onChange={setProfile} />
              )}
              {start && !route && <p className="notice" role="status" data-testid="no-route">{t('noRoute')}</p>}
              {route && !isAlreadyThere(route) && (
                <>
                  <p className="route-summary" data-testid="route-summary">
                    <strong>{minutes(route.duration)} {t('minutes')}</strong>
                    <span>{Math.round(route.distance)} {t('metres')}</span>
                    <span>{route.levels.map((lv) => pack.levels.find((x) => x.ordinal === lv)?.short ?? lv).join(' → ')}</span>
                  </p>
                  {/* Above the steps and stuck to the top of the panel: reaching
                      these buttons never scrolls the current step out of sight. */}
                  <div className="step-nav" data-testid="step-nav">
                    <button type="button" className="button" disabled={activeStep === 0} onClick={() => goToStep(activeStep - 1)}>{t('prevStep')}</button>
                    <span className="step-count" aria-live="polite">{t('stepOf')} {Math.min(activeStep + 1, steps.length)} / {steps.length}</span>
                    <button type="button" className="button primary" disabled={activeStep >= steps.length - 1} onClick={() => goToStep(activeStep + 1)}>{t('nextStep')}</button>
                  </div>
                  <h3 className="sheet-subtitle">{t('steps')}</h3>
                  <ol className="steps" data-testid="route-steps">
                    {steps.map((step, index) => (
                      <li key={index}>
                        <button type="button" className="step" data-step={index} aria-current={index === activeStep ? 'step' : undefined} onClick={() => goToStep(index)}>
                          <span className="step-icon"><Icon name={step.icon} size={18} /></span>
                          <span>{step.text[lang]}</span>
                        </button>
                      </li>
                    ))}
                  </ol>
                </>
              )}
              <p className="muted small">{t('blueDot')}</p>
            </div>
          )}
        </section>
      )}

      <ChipStrip
        chip={chip}
        onToggle={(concept) => {
          setChip(chip === concept ? null : concept);
          setQuery('');
          setSelectedId(null);
        }}
      />

      <div className="indoor-notes">
        {linkProblems.length > 0 && (
          <div className="notice link-problems" role="alert" data-testid="link-problems">
            <ul>
              {linkProblems.map((key) => <li key={key}>{t(key)}</li>)}
            </ul>
            <button type="button" className="icon-button" aria-label={t('close')} onClick={() => setLinkProblems([])}>
              <Icon name="close" size={16} />
            </button>
          </div>
        )}
        {start && !destination && (
          // A start chosen before the destination (by a link, a QR code or
          // "start here") stays in sight until it is used or removed.
          <div className="start-bar" role="status" data-testid="start-bar">
            <Icon name="start" size={18} />
            <p>
              <strong>{t('startLabel')}:</strong>{' '}
              {startPlace ? `${placeName(startPlace)} · ${levelLabel(startPlace.level)}` : start.kind === 'point' ? `${t('pointOnMap')} · ${levelLabel(start.level)}` : ''}
              <span className="start-next"> {t('startNext')}</span>
            </p>
            <button type="button" className="icon-button" aria-label={t('startRemove')} title={t('startRemove')} onClick={() => setStart(null)} data-testid="start-remove">
              <Icon name="close" size={16} />
            </button>
          </div>
        )}
      </div>

      <div className="indoor-stage">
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

        <div className="stage-map" data-view={view}>
          <div className="stage-top">
            <p className="floor-name" aria-live="polite" data-testid="floor-name">{levelLabel(level)}</p>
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
              <button type="button" className="tool" aria-label={t('parkedTitle')} onClick={() => setDialog({ kind: 'parked' })}>
                <Icon name="car" size={18} />
                <span>{t('parkedTitle')}</span>
              </button>
              <button type="button" className="tool" aria-label={t('legend')} onClick={() => setDialog({ kind: 'legend' })}>
                <Icon name="info" size={18} />
                <span>{t('legend')}</span>
              </button>
              {/* A report about the mall or this floor: no place has to be selected first. */}
              <button type="button" className="tool" aria-label={t('reportProblem')} onClick={() => setDialog({ kind: 'report', placeId: null })} data-testid="report-tool">
                <Icon name="flag" size={18} />
                <span>{t('reportProblem')}</span>
              </button>
            </div>
          </div>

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
              blank={planMissing}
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
              nearText={nearText}
              levelLabel={levelLabel}
            />
          )}

          {planMissing && view === 'map' && (
            <div className="plan-missing" role="status" data-testid="plan-missing">
              <strong>{t('planInProgress')}</strong>
              <span>{t('floorNoPlanMap')}</span>
              <button type="button" className="button" onClick={() => setView('list')}>{t('viewList')}</button>
            </div>
          )}

        </div>
      </div>

      {dialog?.kind === 'parked' && (
        <Dialog title={t('parkedTitle')} sample={sample} onClose={() => setDialog(null)}>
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
              if (!start && mainEntrance) setStart({ kind: 'place', id: mainEntrance.id });
              setDialog(null);
            }}
          />
        </Dialog>
      )}

      {dialog?.kind === 'report' && (
        <ReportDialog
          subject={
            reportPlace
              ? { placeId: reportPlace.id, name: placeName(reportPlace), level: reportPlace.level }
              : { placeId: null, name: `${l(pack.venue.name)} · ${levelLabel(level)}`, level }
          }
          sample={sample}
          reports={reports}
          store={setReports}
          onClose={() => setDialog(null)}
        />
      )}

      {dialog?.kind === 'legend' && (
        <Dialog title={t('legend')} sample={sample} onClose={() => setDialog(null)}>
          <Legend pack={pack} />
        </Dialog>
      )}
    </div>
  );
}

/**
 * The quick-search chips: one row that scrolls sideways on a narrow screen.
 * A fade with an arrow at an edge shows that more chips lie beyond it.
 */
function ChipStrip({ chip, onToggle }: { chip: Concept | null; onToggle: (concept: Concept) => void }) {
  const { t } = useI18n();
  const strip = useRef<HTMLDivElement | null>(null);
  const [more, setMore] = useState({ start: false, end: false });
  useEffect(() => {
    const el = strip.current;
    if (!el) return;
    const update = () => {
      const offset = Math.abs(el.scrollLeft);
      const next = { start: offset > 4, end: offset + el.clientWidth < el.scrollWidth - 4 };
      setMore((now) => (now.start === next.start && now.end === next.end ? now : next));
    };
    update();
    el.addEventListener('scroll', update, { passive: true });
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(update);
    observer?.observe(el);
    return () => {
      el.removeEventListener('scroll', update);
      observer?.disconnect();
    };
  }, []);
  return (
    <div className="chips-cell" data-more-start={more.start ? 'true' : undefined} data-more-end={more.end ? 'true' : undefined}>
      <div className="chips" role="group" aria-label={t('search')} ref={strip}>
        {CHIPS.map((c) => (
          <button key={c.concept} type="button" className="chip" aria-pressed={chip === c.concept} onClick={() => onToggle(c.concept)}>
            <Icon name={c.icon} size={16} /> {t(c.label)}
          </button>
        ))}
      </div>
    </div>
  );
}

/** The route options as a radio group: one tab stop, arrow keys move and choose. */
function ProfilePicker({ profile, onChange }: { profile: Profile; onChange: (profile: Profile) => void }) {
  const { t } = useI18n();
  const buttons = useRef<Array<HTMLButtonElement | null>>([]);
  const hintId = useId();
  const current = PROFILES.find((p) => p.id === profile) ?? PROFILES[0]!;
  const onKeyDown = (event: ReactKeyboardEvent, index: number) => {
    let next: number;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = (index + 1) % PROFILES.length;
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') next = (index - 1 + PROFILES.length) % PROFILES.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = PROFILES.length - 1;
    else return;
    event.preventDefault();
    onChange(PROFILES[next]!.id);
    buttons.current[next]?.focus();
  };
  return (
    <>
      <div className="profiles" role="radiogroup" aria-label={t('routeOption')} aria-describedby={hintId}>
        {PROFILES.map((p, index) => (
          <button
            key={p.id}
            ref={(el) => { buttons.current[index] = el; }}
            type="button"
            role="radio"
            aria-checked={profile === p.id}
            tabIndex={profile === p.id ? 0 : -1}
            className="profile"
            onClick={() => onChange(p.id)}
            onKeyDown={(event) => onKeyDown(event, index)}
          >
            {t(p.label)}
          </button>
        ))}
      </div>
      <p className="profile-hint" id={hintId} data-testid="profile-hint">{t(current.hint)}</p>
    </>
  );
}

function PlaceDetails(props: {
  place: Place;
  name: string;
  near: string;
  levelLabel: (ordinal: number | null) => string;
  headingRef: RefObject<HTMLHeadingElement | null>;
  onClose: () => void;
  onDirections: () => void;
  onStartHere: () => void;
  onReport: () => void;
}) {
  const { place, name, near, levelLabel, headingRef, onClose, onDirections, onStartHere, onReport } = props;
  const { t, l } = useI18n();
  const [copied, setCopied] = useState(false);
  const [showLink, setShowLink] = useState(false);
  const linkField = useRef<HTMLInputElement | null>(null);
  const linkPanelId = useId();
  const hours = formatHours(place.hours, t('everyDay'));
  const routable = place.nodes.length > 0;
  // An emergency exit the mall publishes: shown, and never a start or a destination.
  const emergencyExit = place.facility === 'emergency_exit';
  const tenant = place.kind === 'tenant';
  // Hours are stated for stores, gates and the facilities that keep hours;
  // where the data has none, the row says so instead of being left out.
  const showHours = Boolean(hours) || tenant || place.kind === 'entrance' || HOURS_MATTER.has(place.facility ?? '');
  const website = place.website ? safeUrl(place.website) : null;
  const startLink = typeof window === 'undefined' ? '' : `${window.location.origin}${window.location.pathname}?from=${place.id}`;
  useEffect(() => {
    setCopied(false);
    setShowLink(false);
  }, [place.id]);

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(startLink);
      setCopied(true);
    } catch {
      // No clipboard access (an insecure page, an old browser): select the text so it can be copied by hand.
      linkField.current?.select();
    }
  };

  return (
    <div className="place" data-testid="place-details">
      <h2 className="sheet-title" tabIndex={-1} ref={headingRef}>
        <Badge name={iconOf(place)} family={familyOf(place)} unknown={place.direction === 'unknown'} />
        <span>{name}</span>
        <button type="button" className="icon-button" aria-label={t('close')} onClick={onClose}>
          <Icon name="close" size={16} />
        </button>
      </h2>
      <ProvenanceBadge place={place} />
      {emergencyExit && <p className="notice" role="note" data-testid="emergency-exit-note">{t('emergencyExitNote')}</p>}
      {/* What a visitor opens a place for stands directly under its name: on a
          phone the panel shows only its first lines, and below the facts the
          button was out of sight. Not offered at all for an emergency exit: a
          greyed-out button would still suggest a route exists. */}
      {!emergencyExit && (
        <div className="actions" data-testid="place-actions">
          <button type="button" className="button primary" onClick={onDirections} disabled={!routable} data-testid="directions">
            <Icon name="right" size={16} /> {t('directionsTo')}
          </button>
          <button type="button" className="button" onClick={onStartHere} disabled={!routable} data-testid="start-here">
            <Icon name="start" size={16} /> {t('startHere')}
          </button>
        </div>
      )}
      <dl className="facts">
        <dt>{t('category')}</dt><dd>{l(categoryLabel(place))}</dd>
        <dt>{t('floor')}</dt><dd>{levelLabel(place.level)}</dd>
        {place.unit_number && (<><dt>{t('unit')}</dt><dd>{place.unit_number}</dd></>)}
        {near && (<><dt>{t('nearLabel')}</dt><dd data-testid="place-near">{near}</dd></>)}
        {showHours && (<><dt>{t('hours')}</dt><dd data-testid="place-hours">{hours ?? t('unknown')}</dd></>)}
        {tenant && (
          <>
            <dt>{t('phone')}</dt>
            <dd data-testid="place-phone">
              {place.phone ? <a href={`tel:${place.phone.replace(/[^\d+]/g, '')}`}>{place.phone}</a> : t('unknown')}
            </dd>
            <dt>{t('website')}</dt>
            <dd data-testid="place-website">
              {place.website
                ? website
                  ? <a href={website.href} target="_blank" rel="noopener noreferrer">{website.host.replace(/^www\./, '')}</a>
                  : place.website
                : t('unknown')}
            </dd>
          </>
        )}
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
        {emergencyExit && place.published_in && (<><dt>{t('publishedIn')}</dt><dd data-testid="published-in">{place.published_in}</dd></>)}
        {place.accessible && (<><dt>♿</dt><dd>{t('accessible')}</dd></>)}
        {place.car_park_access && (<><dt>P</dt><dd>{t('carParkAccess')}</dd></>)}
      </dl>
      <div className="actions">
        <button type="button" className="button" onClick={onReport}>
          <Icon name="flag" size={16} /> {t('reportProblem')}
        </button>
      </div>
      {routable && (
        // How a QR code works here: it is this link. A phone's own camera opens
        // it; the app then starts from this place. (A scanner inside the app
        // belongs to the native apps.)
        <div className="qr-link" data-testid="qr-link">
          <button type="button" className="disclosure" aria-expanded={showLink} aria-controls={linkPanelId} onClick={() => setShowLink(!showLink)}>
            <span aria-hidden="true">{showLink ? '▾' : '▸'}</span> {t('scanQr')}
          </button>
          {showLink && (
            <div id={linkPanelId}>
              <p className="muted small">{t('qrHint')}</p>
              <div className="qr-link-row">
                <input ref={linkField} readOnly value={startLink} aria-label={t('shareStart')} onFocus={(e) => e.currentTarget.select()} />
                <button type="button" className="button" onClick={copyLink}>{t('copyLink')}</button>
              </div>
              {copied && <p className="muted small" role="status">{t('linkCopied')}</p>}
            </div>
          )}
        </div>
      )}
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
  nearText: (place: Place) => string;
  levelLabel: (ordinal: number | null) => string;
}) {
  const { pack, level, selectedId, onSelect, placeName, nearText, levelLabel } = props;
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
      <h2 tabIndex={-1}>{levelLabel(level)}</h2>
      <p className="muted">{t('listViewIntro')}</p>
      {current?.plan_status !== 'published' && (
        <p className="notice" role="status"><strong>{t('planInProgress')}.</strong> {t('floorNoPlan')}</p>
      )}
      {groups.filter(([, places]) => places.length > 0).map(([group, places]) => (
        <section key={group} aria-labelledby={`group-${group}`}>
          <h3 id={`group-${group}`}>{l(GROUP_LABEL[group])} <span className="count">({places.length})</span></h3>
          <ul className="rows">
            {[...places]
              .sort((a, b) => trCollator.compare(placeName(a), placeName(b)) || trCollator.compare(nearText(a), nearText(b)))
              .map((place) => {
                const near = nearText(place);
                return (
                  <li key={place.id}>
                    <button type="button" className="row" aria-current={place.id === selectedId ? 'true' : undefined} onClick={() => onSelect(place.id)}>
                      <Badge name={iconOf(place)} family={familyOf(place)} unknown={place.direction === 'unknown'} />
                      <span className="row-text">
                        <span className="row-title">{placeName(place)}</span>
                        <span className="row-sub">
                          {l(categoryLabel(place))}
                          {place.unit_number ? ` · ${place.unit_number}` : ''}
                          {near ? ` · ${near}` : ''}
                          {place.direction === 'unknown' ? ` · ${t('directionUnknown')}` : ''}
                          {place.facility === 'emergency_exit' ? ` · ${t('emergencyOnly')}` : ''}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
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

function Legend({ pack }: { pack: MallPack }) {
  const { t, l } = useI18n();
  const groups = ['shop', 'food', 'market', 'health', 'service', 'leisure'];
  const facilities = [...new Set(pack.places.filter((p) => p.facility).map((p) => p.facility!))];
  const unknownEscalator = pack.places.find((p) => p.facility === 'escalator' && p.direction === 'unknown');
  const emergencyExit = pack.places.find((p) => p.facility === 'emergency_exit');
  return (
    <div className="legend">
      <p className="small" data-testid="legend-category-cue">{t('legendCategoryCue')}</p>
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
        {unknownEscalator && (
          <li className="legend-wide" data-testid="legend-unknown-escalator">
            <Badge name={iconOf(unknownEscalator)} family={familyOf(unknownEscalator)} size={22} unknown /> {t('legendUnknownEscalator')}
          </li>
        )}
        {emergencyExit && (
          <li className="legend-wide" data-testid="legend-emergency-exit">
            <Badge name={iconOf(emergencyExit)} family={familyOf(emergencyExit)} size={22} /> {t('legendEmergencyExit')}
          </li>
        )}
      </ul>
      <p className="muted small">{t('dataset')}: {pack.dataset.version} · {t('lastVerified')}: {pack.dataset.last_verified ?? t('never')}</p>
      {/* The pack's own line is in English; the sample venue's is said in the visitor's language. */}
      <p className="muted small" data-testid="legend-attribution">{pack.venue.sample_data ? t('sampleAttribution') : pack.dataset.attribution}</p>
      <p className="muted small">{t('blueDot')}</p>
    </div>
  );
}
