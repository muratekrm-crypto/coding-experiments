'use client';

import { useEffect, useRef } from 'react';
import * as maplibregl from 'maplibre-gl';
import type { ExpressionSpecification, GeoJSONSource, LayerSpecification, Map as MlMap, MapMouseEvent } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import '@/lib/maplibre';
import type { Lang, MallPack, Place } from '@avm/core';
import { FAMILY_COLOUR, RENDER_STYLE, familyOf, iconOf } from '@/lib/labels';
import { ICON_PATH, badgeImage, hatchImage } from '@/lib/icons';
import { asset } from '@/lib/store';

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
          icon: `badge-${iconOf(p)}-${familyOf(p)}`,
          label_tr: p.gate_label ?? p.name?.tr ?? '',
          label_en: p.gate_label ?? p.name?.en ?? p.name?.tr ?? '',
          unit_number: p.unit_number ?? '',
          // Bigger units keep their label when labels collide; entrances always win.
          rank: p.kind === 'entrance' ? 0 : p.kind === 'tenant' ? 100000 - Math.min(99999, areaOf.get(p.unit_id ?? '') ?? 0) : 50000,
          unknown: p.direction === 'unknown',
        },
      })),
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
      'fill-extrusion-color': contrast ? '#dddddd' : fillExpression(),
      'fill-extrusion-height': ['match', ['get', 'render'], 'connector', 1.2, 'nonpublic', 3.2, 3.6],
      'fill-extrusion-opacity': 0.92,
    },
  };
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
  const label = lang === 'en' ? 'label_en' : 'label_tr';
  const ink = contrast ? '#000000' : '#1c2733';
  const layers: LayerSpecification[] = [
    { id: 'background', type: 'background', paint: { 'background-color': contrast ? '#ffffff' : '#e8ecf0' } },
    { id: 'level-floor', type: 'fill', source: 'levels', paint: { 'fill-color': contrast ? '#ffffff' : '#f7f8fa' } },
    {
      id: 'units-fill', type: 'fill', source: 'units',
      paint: { 'fill-color': contrast ? '#ffffff' : fillExpression(), 'fill-opacity': 1 },
    },
    {
      id: 'units-hatch', type: 'fill', source: 'units',
      filter: ['in', ['get', 'render'], ['literal', ['nonpublic', 'void']]],
      paint: { 'fill-pattern': 'hatch' },
    },
    {
      id: 'units-line', type: 'line', source: 'units',
      paint: { 'line-color': lineExpression(contrast), 'line-width': ['interpolate', ['linear'], ['zoom'], 16, 0.6, 19, contrast ? 2.4 : 1.6] },
    },
    {
      id: 'overlays-fill', type: 'fill', source: 'overlays', filter: ['!=', ['get', 'kind'], 'section'],
      paint: {
        'fill-color': contrast ? '#ffffff' : ['match', ['get', 'cat'], 'water', '#bfe0f2', 'vegetation', '#cfe5c0', 'desk', '#d9c9a8', '#dcd6cc'],
      },
    },
    {
      id: 'overlays-line', type: 'line', source: 'overlays', filter: ['!=', ['get', 'kind'], 'section'],
      paint: { 'line-color': contrast ? '#000000' : '#8a8172', 'line-width': 1 },
    },
    {
      id: 'sections-line', type: 'line', source: 'overlays', filter: ['==', ['get', 'kind'], 'section'],
      paint: { 'line-color': contrast ? '#000000' : '#c28500', 'line-width': 1.4, 'line-dasharray': [2, 2] },
    },
    {
      // A door is drawn as a gap in the wall: a short stroke in the floor colour.
      id: 'doors', type: 'line', source: 'openings', filter: ['!', ['get', 'entrance']],
      paint: { 'line-color': contrast ? '#ffffff' : '#ffffff', 'line-width': ['interpolate', ['linear'], ['zoom'], 16, 1.5, 19, 4] },
    },
    {
      id: 'gates', type: 'line', source: 'openings', filter: ['get', 'entrance'],
      paint: { 'line-color': contrast ? '#000000' : '#00795c', 'line-width': ['interpolate', ['linear'], ['zoom'], 16, 3, 19, 7] },
    },
    {
      id: 'units-selected', type: 'line', source: 'units', filter: ['==', ['get', 'id'], ''],
      paint: { 'line-color': contrast ? '#000000' : '#d6336c', 'line-width': 4 },
    },
    {
      id: 'route-casing', type: 'line', source: 'route', layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': '#ffffff', 'line-width': 9 },
    },
    {
      id: 'route-line', type: 'line', source: 'route', layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': contrast ? '#000000' : '#1a5fd0', 'line-width': 5, 'line-dasharray': contrast ? [1, 1.4] : [1, 0] },
    },
    {
      id: 'unit-numbers', type: 'symbol', source: 'places', minzoom: 19.2, filter: ['all', ['get', 'tenant'], ['!=', ['get', 'unit_number'], '']],
      layout: {
        'text-field': ['get', 'unit_number'], 'text-font': ['Noto Sans Regular'], 'text-size': 10, 'text-offset': [0, 1.5],
        'text-optional': true,
      },
      paint: { 'text-color': contrast ? '#000000' : '#5b6673', 'text-halo-color': '#ffffff', 'text-halo-width': 1.2 },
    },
    {
      id: 'labels', type: 'symbol', source: 'places', filter: ['get', 'tenant'],
      layout: {
        'text-field': ['get', label], 'text-font': ['Noto Sans Medium'],
        'text-size': ['interpolate', ['linear'], ['zoom'], 17, 10, 19, 13, 21, 16],
        'text-max-width': 7, 'text-padding': 3, 'symbol-sort-key': ['get', 'rank'],
      },
      paint: { 'text-color': ink, 'text-halo-color': '#ffffff', 'text-halo-width': 1.6 },
    },
    {
      id: 'facilities', type: 'symbol', source: 'places', filter: ['!', ['get', 'tenant']],
      layout: {
        'icon-image': ['get', 'icon'], 'icon-size': ['interpolate', ['linear'], ['zoom'], 16.5, 0.55, 19, 0.85],
        'icon-allow-overlap': ['step', ['zoom'], false, 18.6, true],
        'text-field': ['step', ['zoom'], '', 18.8, ['get', label]], 'text-font': ['Noto Sans Regular'], 'text-size': 11,
        'text-offset': [0, 1.35], 'text-anchor': 'top', 'text-optional': true, 'symbol-sort-key': ['get', 'rank'],
      },
      paint: { 'text-color': ink, 'text-halo-color': '#ffffff', 'text-halo-width': 1.4, 'icon-opacity': ['case', ['get', 'unknown'], 0.55, 1] },
    },
    {
      id: 'markers', type: 'symbol', source: 'markers',
      layout: { 'icon-image': ['concat', 'marker-', ['get', 'kind']], 'icon-size': 1, 'icon-allow-overlap': true, 'icon-ignore-placement': true },
    },
  ];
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
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  let minLon = Infinity, maxLon = -Infinity, minLat = Infinity, maxLat = -Infinity;
  for (const node of pack.network.nodes) {
    minX = Math.min(minX, node.x); maxX = Math.max(maxX, node.x);
    minY = Math.min(minY, node.y); maxY = Math.max(maxY, node.y);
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
  const w = Math.max(200, width - 110);
  const h = Math.max(200, height - 40);
  const pixelsPerMetre = Math.min(w / across, h / along);
  const lat = (minLat + maxLat) / 2;
  const zoom = Math.log2((40075016.686 * Math.cos((lat * Math.PI) / 180) * pixelsPerMetre) / 512);
  return {
    center: [(minLon + maxLon) / 2, lat],
    zoom: Math.min(21, zoom),
    bearing: pack.venue.bearing + (portrait ? 90 : 0),
  };
}

function addImages(map: MlMap, pack: MallPack, contrast: boolean) {
  const wanted = new Set<string>();
  for (const place of pack.places) wanted.add(`${iconOf(place)}|${familyOf(place)}`);
  for (const key of wanted) {
    const [icon, family] = key.split('|') as [string, string];
    const name = `badge-${icon}-${family}`;
    if (map.hasImage(name) || !ICON_PATH[icon]) continue;
    const image = badgeImage(icon, contrast ? '#000000' : FAMILY_COLOUR[family] ?? '#39424e');
    if (image) map.addImage(name, image, { pixelRatio: 2 });
  }
  const extras: Array<[string, string, string]> = [
    ['marker-start', 'start', '#1a5fd0'],
    ['marker-end', 'pin', '#d6336c'],
    ['marker-car', 'car', '#39424e'],
  ];
  for (const [name, icon, colour] of extras) {
    if (map.hasImage(name)) continue;
    const image = badgeImage(icon, contrast ? '#000000' : colour);
    if (image) map.addImage(name, image, { pixelRatio: 2 });
  }
  if (!map.hasImage('hatch')) {
    const hatch = hatchImage(contrast ? '#000000' : '#aab3bd');
    if (hatch) map.addImage('hatch', hatch, { pixelRatio: 2 });
  }
}

export default function IndoorMap(props: Props) {
  const { pack, level, lang, contrast, extrude, selectedId, highlightIds, routeLines, markers, picking, focus, onSelect, onPick, ariaLabel } = props;
  const container = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MlMap | null>(null);
  const ready = useRef(false);
  const shownLevel = useRef<number | null>(null);
  const latest = useRef(props);
  latest.current = props;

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

  // Create the map once per pack / language / contrast (the style depends on them).
  useEffect(() => {
    if (!container.current) return;
    ready.current = false;
    const firstLevel = latest.current.level;
    shownLevel.current = firstLevel;
    const style = buildStyle(pack, lang, contrast, firstLevel);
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
    });
    mapRef.current = map;
    (window as unknown as { __avmMap?: MlMap }).__avmMap = map;
    map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'bottom-right');
    map.keyboard.enable();
    // Images are added when the style has loaded; should the style ask for one
    // earlier, supply them all then.
    map.setMissingStyleImageResolver(() => addImages(map, pack, contrast));
    map.on('load', () => {
      addImages(map, pack, contrast);
      ready.current = true;
      applyDynamic(map);
      container.current?.setAttribute('data-ready', 'true');
    });
    map.on('click', (event: MapMouseEvent) => {
      const p = latest.current;
      if (p.picking) {
        p.onPick(p.level, [event.lngLat.lng, event.lngLat.lat]);
        return;
      }
      const hits = map.queryRenderedFeatures(event.point, { layers: ['facilities', 'labels', 'units-fill'] });
      for (const hit of hits) {
        const props = hit.properties as { id?: string; place?: string };
        const id = hit.layer.id === 'units-fill' ? props.place : props.id;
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
  }, [pack, lang, contrast]);

  useEffect(() => {
    const map = mapRef.current;
    if (map && ready.current) applyDynamic(map);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [level, selectedId, highlightIds, routeLines, markers, extrude, picking]);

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

  return <div ref={container} className="indoor-map" role="application" aria-label={ariaLabel} data-testid="indoor-map" />;
}
