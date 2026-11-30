'use client';

import { useEffect, useLayoutEffect, useRef } from 'react';
import * as maplibregl from 'maplibre-gl';
import type { ExpressionSpecification, GeoJSONSource, LayerSpecification, Map as MlMap, MapMouseEvent } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import '@/lib/maplibre';
import type { Lang, MallPack, Place } from '@avm/core';
import { useI18n } from '@/lib/i18n';
import { FAMILY_COLOUR, RENDER_STYLE, familyOf, iconOf } from '@/lib/labels';
import { ICON_PATH, Icon, UNKNOWN_MARK_COLOUR, badgeImage, hatchImage } from '@/lib/icons';
import { asset } from '@/lib/store';
import { placeOfUnit } from './pick';

export interface MapMarker {
  kind: 'start' | 'end' | 'car';
  level: number;
  point: [number, number];
}

/** Where the camera should go: a point, or a box (west, south, east, north) to fit. */
export interface MapFocus {
  point?: [number, number];
  bounds?: [number, number, number, number];
  nonce: number;
}

interface Props {
  pack: MallPack;
  level: number;
  lang: Lang;
  contrast: boolean;
  extrude: boolean;
  selectedId: string | null;
  highlightIds: string[];
  routeLines: Map<number, Array<Array<[number, number]>>> | null;
  markers: MapMarker[];
  picking: boolean;
  /** The floor shown has no plan: the map draws nothing, at once — not what the last floor left behind. */
  blank: boolean;
  focus: MapFocus | null;
  onSelect: (placeId: string | null) => void;
  onPick: (level: number, lngLat: [number, number]) => void;
  ariaLabel: string;
}

const LEVEL_LAYERS = [
  'level-floor', 'units-fill', 'units-hatch', 'units-extrude', 'units-line', 'overlays-fill', 'overlays-line',
  'sections-line', 'doors', 'gates', 'units-selected', 'route-casing', 'route-line', 'unit-numbers', 'labels',
  'facilities', 'markers',
];

/**
 * One font for every label on the map. A second weight would be fetched only
 * when the visitor first zooms in far enough to need it — which may be after
 * the signal is gone, in a basement car park.
 */
const FONT = ['Noto Sans Medium'];

function fillExpression(): ExpressionSpecification {
  const stops: string[] = [];
  for (const [key, style] of Object.entries(RENDER_STYLE)) stops.push(key, style.fill);
  return ['match', ['get', 'render'], ...stops, '#e9edf2'] as unknown as ExpressionSpecification;
}

function lineExpression(contrast: boolean): ExpressionSpecification | string {
  if (contrast) return '#000000';
  const stops: string[] = [];
  for (const [key, style] of Object.entries(RENDER_STYLE)) stops.push(key, style.line);
  return ['match', ['get', 'render'], ...stops, '#7d8793'] as unknown as ExpressionSpecification;
}

/** Name of the map image for a place: its pictogram on its family colour, with a question mark where a detail is unverified. */
function imageName(place: Place): string {
  return `badge-${iconOf(place)}-${familyOf(place)}${place.direction === 'unknown' ? '-unknown' : ''}`;
}

function placePoints(pack: MallPack) {
  const areaOf = new Map(pack.features.units.features.map((f) => [f.properties.id, f.properties.area]));
  return {
    type: 'FeatureCollection' as const,
    features: pack.places
      .filter((p) => p.level !== null)
      .map((p: Place) => ({
        type: 'Feature' as const,
        id: p.id,
        geometry: { type: 'Point' as const, coordinates: p.point },
        properties: {
          id: p.id,
          level: p.level,
          kind: p.kind,
          tenant: p.kind === 'tenant',
          icon: imageName(p),
          label_tr: p.gate_label ?? p.name?.tr ?? '',
          label_en: p.gate_label ?? p.name?.en ?? p.name?.tr ?? '',
          unit_number: p.unit_number ?? '',
          // Bigger units keep their label when labels collide; entrances always win,
          // and a published emergency exit comes straight after them: it must not
          // be the mark that gives way to a shop's name.
          rank:
            p.kind === 'entrance' ? 0
            : p.facility === 'emergency_exit' ? 1
            : p.kind === 'tenant' ? 100000 - Math.min(99999, areaOf.get(p.unit_id ?? '') ?? 0)
            : 50000,
        },
      })),
  };
}

/**
 * Everything on the map that depends on the colour scheme, by layer. The
 * style is built from this table and a change of scheme re-applies it to the
 * map that is already there: the camera, the tilt and the loaded fonts stay,
 * and nothing is fetched — so the switch also works without a signal.
 */
function themePaint(contrast: boolean): Record<string, Record<string, unknown>> {
  const ink = contrast ? '#000000' : '#1c2733';
  return {
    background: { 'background-color': contrast ? '#ffffff' : '#e8ecf0' },
    'level-floor': { 'fill-color': contrast ? '#ffffff' : '#f7f8fa' },
    'units-fill': { 'fill-color': contrast ? '#ffffff' : fillExpression() },
    'units-extrude': { 'fill-extrusion-color': contrast ? '#dddddd' : fillExpression() },
    'units-line': {
      'line-color': lineExpression(contrast),
      'line-width': ['interpolate', ['linear'], ['zoom'], 16, 0.6, 19, contrast ? 2.4 : 1.6],
    },
    'overlays-fill': {
      'fill-color': contrast ? '#ffffff' : ['match', ['get', 'cat'], 'water', '#bfe0f2', 'vegetation', '#cfe5c0', 'desk', '#d9c9a8', '#dcd6cc'],
    },
    'overlays-line': { 'line-color': contrast ? '#000000' : '#8a8172' },
    'sections-line': { 'line-color': contrast ? '#000000' : '#c28500' },
    gates: { 'line-color': contrast ? '#000000' : '#00795c' },
    'units-selected': { 'line-color': contrast ? '#000000' : '#d6336c' },
    'route-line': { 'line-color': contrast ? '#000000' : '#1a5fd0', 'line-dasharray': contrast ? [1, 1.4] : [1, 0] },
    'unit-numbers': { 'text-color': contrast ? '#000000' : '#5b6673' },
    labels: { 'text-color': ink },
    facilities: { 'text-color': ink },
  };
}

/** The text of the labels, which depends on the language. Changed in place, like the colours. */
function labelText(lang: Lang): Record<string, unknown> {
  const field = lang === 'en' ? 'label_en' : 'label_tr';
  return {
    labels: ['get', field],
    facilities: ['step', ['zoom'], '', 18.8, ['get', field]],
  };
}

/**
 * The 2.5D view. It is added to the map the first time it is switched on:
 * most visits never use it, and a hidden layer still costs time on the first
 * draw.
 */
function extrudeLayer(contrast: boolean): LayerSpecification {
  const base = ['in', ['get', 'render'], ['literal', ['shop', 'food', 'leisure', 'service', 'market', 'health', 'facility', 'room', 'nonpublic', 'connector']]];
  return {
    id: 'units-extrude', type: 'fill-extrusion', source: 'units',
    filter: base as never,
    metadata: { base },
    paint: {
      ...(themePaint(contrast)['units-extrude'] as object),
      'fill-extrusion-height': ['match', ['get', 'render'], 'connector', 1.2, 'nonpublic', 3.2, 3.6],
      'fill-extrusion-opacity': 0.92,
    },
  } as LayerSpecification;
}

const LEVEL_SOURCES = ['levels', 'units', 'openings', 'overlays'] as const;

/**
 * The features of one floor. The map is given one floor at a time: handing it
 * every floor and filtering made the first draw several times more work than
 * it needs to be, and the first draw is what a visitor waits for.
 */
function onLevel(pack: MallPack, source: (typeof LEVEL_SOURCES)[number], level: number) {
  const collection = pack.features[source] as { type: 'FeatureCollection'; features: Array<{ properties: { level: number } }> };
  return { ...collection, features: collection.features.filter((f) => f.properties.level === level) };
}

function buildStyle(pack: MallPack, lang: Lang, contrast: boolean, level: number): maplibregl.StyleSpecification {
  const theme = themePaint(contrast);
  const text = labelText(lang);
  // Each layer lists what never changes; the colours of the scheme are merged in below.
  const plain: Array<{ id: string; paint?: Record<string, unknown>; [key: string]: unknown }> = [
    { id: 'background', type: 'background', paint: {} },
    { id: 'level-floor', type: 'fill', source: 'levels', paint: {} },
    { id: 'units-fill', type: 'fill', source: 'units', paint: { 'fill-opacity': 1 } },
    {
      id: 'units-hatch', type: 'fill', source: 'units',
      filter: ['in', ['get', 'render'], ['literal', ['nonpublic', 'void']]],
      paint: { 'fill-pattern': 'hatch' },
    },
    { id: 'units-line', type: 'line', source: 'units', paint: {} },
    { id: 'overlays-fill', type: 'fill', source: 'overlays', filter: ['!=', ['get', 'kind'], 'section'], paint: {} },
    { id: 'overlays-line', type: 'line', source: 'overlays', filter: ['!=', ['get', 'kind'], 'section'], paint: { 'line-width': 1 } },
    {
      id: 'sections-line', type: 'line', source: 'overlays', filter: ['==', ['get', 'kind'], 'section'],
      paint: { 'line-width': 1.4, 'line-dasharray': [2, 2] },
    },
    {
      // A door is drawn as a gap in the wall: a short stroke in the floor colour.
      id: 'doors', type: 'line', source: 'openings', filter: ['!', ['get', 'entrance']],
      paint: { 'line-color': '#ffffff', 'line-width': ['interpolate', ['linear'], ['zoom'], 16, 1.5, 19, 4] },
    },
    {
      id: 'gates', type: 'line', source: 'openings', filter: ['get', 'entrance'],
      paint: { 'line-width': ['interpolate', ['linear'], ['zoom'], 16, 3, 19, 7] },
    },
    { id: 'units-selected', type: 'line', source: 'units', filter: ['==', ['get', 'id'], ''], paint: { 'line-width': 4 } },
    {
      id: 'route-casing', type: 'line', source: 'route', layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': '#ffffff', 'line-width': 9 },
    },
    {
      id: 'route-line', type: 'line', source: 'route', layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-width': 5 },
    },
    {
      id: 'unit-numbers', type: 'symbol', source: 'places', minzoom: 19.2, filter: ['all', ['get', 'tenant'], ['!=', ['get', 'unit_number'], '']],
      layout: {
        'text-field': ['get', 'unit_number'], 'text-font': FONT, 'text-size': 10, 'text-offset': [0, 2.6],
        'text-optional': true,
      },
      paint: { 'text-halo-color': '#ffffff', 'text-halo-width': 1.2 },
    },
    {
      // A store is marked by the pictogram of its category and, where there is
      // room, by its name below it (or above: never to the side, where it
      // would run into the neighbouring unit). The pictogram is what tells a
      // food unit from a shop when colours cannot be told apart — and in high
      // contrast, where every unit is white. A name that does not fit is
      // dropped before the pictogram is; from zoom 19 every store shows at
      // least its mark.
      id: 'labels', type: 'symbol', source: 'places', filter: ['get', 'tenant'],
      layout: {
        'icon-image': ['get', 'icon'],
        'icon-size': ['interpolate', ['linear'], ['zoom'], 16.5, 0.44, 19, 0.56, 21, 0.66],
        'icon-allow-overlap': ['step', ['zoom'], false, 19, true],
        'text-field': text.labels, 'text-font': FONT,
        'text-size': ['interpolate', ['linear'], ['zoom'], 17, 10, 19, 13, 21, 16],
        'text-variable-anchor': ['top', 'bottom'], 'text-radial-offset': 0.75, 'text-justify': 'center',
        'text-optional': true,
        'text-max-width': 7, 'text-padding': 3, 'symbol-sort-key': ['get', 'rank'],
      },
      paint: { 'text-halo-color': '#ffffff', 'text-halo-width': 1.6 },
    },
    {
      id: 'facilities', type: 'symbol', source: 'places', filter: ['!', ['get', 'tenant']],
      layout: {
        'icon-image': ['get', 'icon'], 'icon-size': ['interpolate', ['linear'], ['zoom'], 16.5, 0.55, 19, 0.85],
        'icon-allow-overlap': ['step', ['zoom'], false, 18.6, true],
        'text-field': text.facilities, 'text-font': FONT, 'text-size': 11,
        'text-offset': [0, 1.35], 'text-anchor': 'top', 'text-optional': true, 'symbol-sort-key': ['get', 'rank'],
      },
      paint: { 'text-halo-color': '#ffffff', 'text-halo-width': 1.4 },
    },
    {
      id: 'markers', type: 'symbol', source: 'markers',
      layout: { 'icon-image': ['concat', 'marker-', ['get', 'kind']], 'icon-size': 1, 'icon-allow-overlap': true, 'icon-ignore-placement': true },
    },
  ];
  const layers = plain.map((layer) => ({ ...layer, paint: { ...layer.paint, ...(theme[layer.id] ?? {}) } })) as unknown as LayerSpecification[];
  const empty = { type: 'FeatureCollection' as const, features: [] };
  return {
    version: 8,
    glyphs: asset('/fonts/{fontstack}/{range}.pbf'),
    sources: {
      levels: { type: 'geojson', data: onLevel(pack, 'levels', level) as never },
      units: { type: 'geojson', data: onLevel(pack, 'units', level) as never },
      openings: { type: 'geojson', data: onLevel(pack, 'openings', level) as never },
      overlays: { type: 'geojson', data: onLevel(pack, 'overlays', level) as never },
      places: { type: 'geojson', data: placePoints(pack) as never },
      route: { type: 'geojson', data: empty },
      markers: { type: 'geojson', data: empty },
    },
    layers,
  };
}

/**
 * Camera that shows the whole building as large as the screen allows.
 *
 * The plan is turned to the building's own axes (not to north), and on a tall
 * phone screen a wide building is turned a further quarter so that it fills
 * the height instead of becoming a thin strip. Labels stay upright either way.
 */
function fitCamera(pack: MallPack, width: number, height: number): { center: [number, number]; zoom: number; bearing: number } {
  let minLon = Infinity, maxLon = -Infinity, minLat = Infinity, maxLat = -Infinity;
  for (const node of pack.network.nodes) {
    minLon = Math.min(minLon, node.lon); maxLon = Math.max(maxLon, node.lon);
    minLat = Math.min(minLat, node.lat); maxLat = Math.max(maxLat, node.lat);
  }
  // Node x/y are metres in a north-up frame; the building's own axes are
  // turned from it by the venue bearing.
  const a = (pack.venue.bearing * Math.PI) / 180;
  let extentU = 0, extentV = 0;
  {
    let minU = Infinity, maxU = -Infinity, minV = Infinity, maxV = -Infinity;
    for (const node of pack.network.nodes) {
      const u = node.x * Math.cos(a) - node.y * Math.sin(a);
      const v = node.x * Math.sin(a) + node.y * Math.cos(a);
      minU = Math.min(minU, u); maxU = Math.max(maxU, u);
      minV = Math.min(minV, v); maxV = Math.max(maxV, v);
    }
    extentU = maxU - minU + 24;
    extentV = maxV - minV + 24;
  }
  const portrait = height > width * 1.15 && extentU > extentV * 1.2;
  const across = portrait ? extentV : extentU;
  const along = portrait ? extentU : extentV;
  // Room for the controls that lie over the map: the floor column and the
  // tools beside it on a wide screen; a row of tools above and a row of
  // controls below on a narrow one.
  const wide = width >= 900;
  const w = Math.max(160, width - (wide ? 110 : 24));
  const h = Math.max(110, height - (wide ? 40 : 104));
  const pixelsPerMetre = Math.min(w / across, h / along);
  const lat = (minLat + maxLat) / 2;
  const zoom = Math.log2((40075016.686 * Math.cos((lat * Math.PI) / 180) * pixelsPerMetre) / 512);
  return {
    center: [(minLon + maxLon) / 2, lat],
    zoom: Math.min(21, zoom),
    bearing: pack.venue.bearing + (portrait ? 90 : 0),
  };
}

/** Draw (or, after a change of colour scheme, redraw) the pictograms the style refers to. */
function syncImages(map: MlMap, pack: MallPack, contrast: boolean) {
  const put = (name: string, image: ImageData | null) => {
    if (!image) return;
    if (map.hasImage(name)) map.updateImage(name, image);
    else map.addImage(name, image, { pixelRatio: 2 });
  };
  const wanted = new Map<string, Place>();
  for (const place of pack.places) wanted.set(imageName(place), place);
  for (const [name, place] of wanted) {
    const icon = iconOf(place);
    if (!ICON_PATH[icon]) continue;
    const colour = contrast ? '#000000' : FAMILY_COLOUR[familyOf(place)] ?? '#39424e';
    put(name, badgeImage(icon, colour, 2, place.direction === 'unknown' ? (contrast ? '#000000' : UNKNOWN_MARK_COLOUR) : null));
  }
  const extras: Array<[string, string, string]> = [
    ['marker-start', 'start', '#1a5fd0'],
    ['marker-end', 'pin', '#d6336c'],
    ['marker-car', 'car', '#39424e'],
  ];
  for (const [name, icon, colour] of extras) put(name, badgeImage(icon, contrast ? '#000000' : colour));
  put('hatch', hatchImage(contrast ? '#000000' : '#aab3bd'));
}

export default function IndoorMap(props: Props) {
  const { pack, level, lang, contrast, extrude, selectedId, highlightIds, routeLines, markers, picking, blank, focus, ariaLabel } = props;
  const { t } = useI18n();
  const container = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MlMap | null>(null);
  const ready = useRef(false);
  const shownLevel = useRef<number | null>(null);
  const latest = useRef(props);
  latest.current = props;
  const canvasLabel = t('map');
  const canvasLabelRef = useRef(canvasLabel);
  canvasLabelRef.current = canvasLabel;

  const applyLevel = (map: MlMap, lv: number) => {
    if (shownLevel.current !== lv) {
      for (const source of LEVEL_SOURCES) (map.getSource(source) as GeoJSONSource).setData(onLevel(pack, source, lv) as never);
      shownLevel.current = lv;
    }
    for (const id of LEVEL_LAYERS) {
      if (!map.getLayer(id)) continue;
      const base = (map.getLayer(id) as unknown as { metadata?: { base?: unknown } }).metadata?.base;
      const levelFilter: ExpressionSpecification = ['==', ['get', 'level'], lv];
      map.setFilter(id, base ? (['all', levelFilter, base] as unknown as ExpressionSpecification) : levelFilter);
    }
  };

  const applyDynamic = (map: MlMap) => {
    const p = latest.current;
    if (p.extrude && !map.getLayer('units-extrude')) map.addLayer(extrudeLayer(p.contrast), 'units-line');
    applyLevel(map, p.level);
    const selectedUnit = p.selectedId ? pack.places.find((x) => x.id === p.selectedId)?.unit_id ?? '' : '';
    const highlighted = p.highlightIds
      .map((id) => pack.places.find((x) => x.id === id)?.unit_id)
      .filter((u): u is string => Boolean(u));
    map.setFilter('units-selected', [
      'all',
      ['==', ['get', 'level'], p.level],
      ['in', ['get', 'id'], ['literal', [selectedUnit, ...highlighted].filter(Boolean)]],
    ] as unknown as ExpressionSpecification);
    const routeFeatures = [] as Array<{ type: 'Feature'; properties: { level: number }; geometry: { type: 'LineString'; coordinates: Array<[number, number]> } }>;
    if (p.routeLines) {
      for (const [lv, lines] of p.routeLines) {
        for (const line of lines) routeFeatures.push({ type: 'Feature', properties: { level: lv }, geometry: { type: 'LineString', coordinates: line } });
      }
    }
    (map.getSource('route') as GeoJSONSource).setData({ type: 'FeatureCollection', features: routeFeatures } as never);
    (map.getSource('markers') as GeoJSONSource).setData({
      type: 'FeatureCollection',
      features: p.markers.map((m) => ({ type: 'Feature', properties: { level: m.level, kind: m.kind }, geometry: { type: 'Point', coordinates: m.point } })),
    } as never);
    if (map.getLayer('units-extrude')) map.setLayoutProperty('units-extrude', 'visibility', p.extrude ? 'visible' : 'none');
    map.getCanvas().style.cursor = p.picking ? 'crosshair' : '';
  };

  /** Colours and pictograms of the scheme, applied to the map as it is. */
  const applyTheme = (map: MlMap, highContrast: boolean) => {
    for (const [id, paint] of Object.entries(themePaint(highContrast))) {
      if (!map.getLayer(id)) continue;
      for (const [property, value] of Object.entries(paint)) map.setPaintProperty(id, property as never, value as never);
    }
    syncImages(map, pack, highContrast);
  };

  const applyLanguage = (map: MlMap, language: Lang) => {
    for (const [id, field] of Object.entries(labelText(language))) {
      if (map.getLayer(id)) map.setLayoutProperty(id, 'text-field', field as never);
    }
  };

  // One map per pack. Language and colour scheme are applied to it in place
  // (below): building a new map for them would reset the camera, drop the
  // tilt and fetch the fonts again — and blank the screen without a signal.
  useEffect(() => {
    if (!container.current) return;
    ready.current = false;
    const first = latest.current;
    shownLevel.current = first.level;
    const built = { lang: first.lang, contrast: first.contrast };
    const style = buildStyle(pack, built.lang, built.contrast, first.level);
    // Remember each layer's own filter so the level filter can be combined with it.
    for (const layer of style.layers) {
      const filter = (layer as { filter?: unknown }).filter;
      if (filter) (layer as { metadata?: unknown }).metadata = { base: filter };
    }
    const camera = fitCamera(pack, container.current.clientWidth, container.current.clientHeight);
    const map = new maplibregl.Map({
      container: container.current,
      style,
      center: camera.center,
      zoom: camera.zoom,
      bearing: camera.bearing,
      maxZoom: 22,
      minZoom: 15,
      attributionControl: false,
      dragRotate: true,
      pitchWithRotate: true,
      locale: { 'Map.Title': canvasLabelRef.current },
    });
    mapRef.current = map;
    (window as unknown as { __avmMap?: MlMap }).__avmMap = map;
    map.keyboard.enable();
    // Images are added when the style has loaded; should the style ask for one
    // earlier, supply them all then.
    map.setMissingStyleImageResolver(() => syncImages(map, pack, latest.current.contrast));
    // Kiosks and parking zones are places without a unit of their own: a tap
    // on their shape has to find them all the same.
    const kioskPlace = new Map(pack.places.filter((p) => p.kiosk_id).map((p) => [p.kiosk_id!, p.id]));
    map.on('load', () => {
      const now = latest.current;
      if (now.contrast !== built.contrast) applyTheme(map, now.contrast);
      else syncImages(map, pack, now.contrast);
      if (now.lang !== built.lang) applyLanguage(map, now.lang);
      ready.current = true;
      const floorChanged = shownLevel.current !== now.level;
      applyDynamic(map);
      container.current?.setAttribute('data-ready', 'true');
      // The floor was changed while the map was still loading: it was built
      // with another floor's plan, which stays out of sight until the right
      // one has been drawn.
      if (floorChanged) map.once('idle', () => container.current?.removeAttribute('data-stale'));
      else container.current?.removeAttribute('data-stale');
    });
    map.on('click', (event: MapMouseEvent) => {
      const p = latest.current;
      if (p.picking) {
        p.onPick(p.level, [event.lngLat.lng, event.lngLat.lat]);
        return;
      }
      const hits = map.queryRenderedFeatures(event.point, { layers: ['facilities', 'labels', 'overlays-fill', 'units-fill'] });
      for (const hit of hits) {
        const found = hit.properties as { id?: string; place?: string; kind?: string; level?: number; render?: string; label_tr?: string };
        let id: string | null | undefined;
        if (hit.layer.id === 'units-fill') {
          id = found.place || placeOfUnit(pack, { level: Number(found.level), place: null, render: String(found.render), label_tr: found.label_tr ?? null })?.id;
        } else if (hit.layer.id === 'overlays-fill') {
          id = found.kind === 'kiosk' && found.id ? kioskPlace.get(found.id) : null;
        } else {
          id = found.id;
        }
        if (id) {
          p.onSelect(id);
          return;
        }
      }
      p.onSelect(null);
    });
    return () => {
      ready.current = false;
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pack]);

  // Not loaded yet, and already asked for another floor than it was built
  // with: out of sight (before the next paint) until that floor is drawn.
  useLayoutEffect(() => {
    if (mapRef.current && !ready.current && shownLevel.current !== level) container.current?.setAttribute('data-stale', 'true');
  }, [level]);

  useEffect(() => {
    const map = mapRef.current;
    if (map && ready.current) applyDynamic(map);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [level, selectedId, highlightIds, routeLines, markers, extrude, picking]);

  useEffect(() => {
    const map = mapRef.current;
    if (map && ready.current) applyTheme(map, contrast);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contrast]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    map.getCanvas().setAttribute('aria-label', canvasLabel);
    if (ready.current) applyLanguage(map, lang);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang, canvasLabel]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready.current) return;
    map.easeTo({ pitch: extrude ? 50 : 0, duration: 500 });
  }, [extrude]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !focus) return;
    const go = () => {
      if (focus.bounds) {
        const [w, s, e, n] = focus.bounds;
        map.fitBounds([[w, s], [e, n]], { padding: 56, bearing: map.getBearing(), maxZoom: 20.5, duration: 600 });
      } else if (focus.point) {
        map.easeTo({ center: focus.point, zoom: Math.max(map.getZoom(), 18), duration: 600 });
      }
    };
    if (ready.current) go();
    else map.once('load', go);
  }, [focus]);

  /** Back to the whole building, turned to its own axes — not to north, which would lay the plan askew. */
  const resetView = () => {
    const map = mapRef.current;
    const el = container.current;
    if (!map || !el) return;
    const camera = fitCamera(pack, el.clientWidth, el.clientHeight);
    map.easeTo({ center: camera.center, zoom: camera.zoom, bearing: camera.bearing, pitch: latest.current.extrude ? 50 : 0, duration: 600 });
  };

  return (
    <>
      <div
        ref={container}
        className="indoor-map"
        role="application"
        aria-label={ariaLabel}
        data-testid="indoor-map"
        data-picking={picking ? 'true' : undefined}
        data-blank={blank ? 'true' : undefined}
      />
      <div className="map-controls" role="group" aria-label={t('mapControls')}>
        <button type="button" className="tool" aria-label={t('zoomIn')} title={t('zoomIn')} onClick={() => mapRef.current?.zoomIn()} data-testid="zoom-in">
          <Icon name="plus" size={18} />
        </button>
        <button type="button" className="tool" aria-label={t('zoomOut')} title={t('zoomOut')} onClick={() => mapRef.current?.zoomOut()} data-testid="zoom-out">
          <Icon name="minus" size={18} />
        </button>
        <button type="button" className="tool" aria-label={t('resetView')} title={t('resetView')} onClick={resetView} data-testid="reset-view">
          <Icon name="fit" size={18} />
        </button>
      </div>
    </>
  );
}
