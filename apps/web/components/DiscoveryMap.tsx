'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import * as maplibregl from 'maplibre-gl';
import type { GeoJSONSource, Map as MlMap, MapLayerMouseEvent } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import '@/lib/maplibre';
import { useI18n } from '@/lib/i18n';
import { DEMO_MALL, hasPosition, type RegistryMall } from '@/lib/registry';
import { Icon, starImage } from '@/lib/icons';
import { asset } from '@/lib/store';
import { GradeLegend } from './CoverageBadge';

/**
 * Fill and letter colour of the mark for each grade. Every letter has a
 * contrast of at least 4.5 : 1 against its fill (WCAG 1.4.3); "not assessed"
 * is a hollow mark with a dark letter, so the open question shows without
 * colour. The stylesheet repeats these values for the legend and for the
 * badges in the list; an end-to-end test compares the two.
 */
const GRADE_MARK = {
  A: { fill: '#6f4aa3', ink: '#ffffff' },
  B: { fill: '#0072b2', ink: '#ffffff' },
  C: { fill: '#00795c', ink: '#ffffff' },
  D: { fill: '#8f5e00', ink: '#ffffff' },
  E: { fill: '#5b6673', ink: '#ffffff' },
  '?': { fill: '#ffffff', ink: '#16212b' },
  DEMO: { fill: '#d6336c', ink: '#ffffff' },
} as const;
const HOLLOW_EDGE = '#3d4a57';

/**
 * Overview map of İstanbul's malls.
 *
 * It draws the 39 district outlines (from OpenStreetMap) and one mark per
 * mall — no third-party tiles, so it works offline and sends no request to a
 * map provider. A production basemap is an open decision (see DECISIONS.md).
 * The grade is shown by the letter inside each mark as well as by its colour.
 *
 * A mall can only be drawn where OpenStreetMap has a position for it. The
 * others are in the list; the caller says so beside the map.
 */
export default function DiscoveryMap({ malls, showDemo, position }: { malls: RegistryMall[]; showDemo: boolean; position: [number, number] | null }) {
  const container = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MlMap | null>(null);
  const ready = useRef(false);
  const router = useRouter();
  const { contrast, lang, t } = useI18n();
  const latest = useRef({ malls, showDemo, position });
  latest.current = { malls, showDemo, position };
  // The key to the letters. Beside a wide map it is always open; on a phone
  // it would cover most of a small map, so there it opens on request.
  const [legendOpen, setLegendOpen] = useState(false);
  const legendId = useId();

  const update = (map: MlMap) => {
    const p = latest.current;
    const features: Array<{
      type: 'Feature';
      geometry: { type: 'Point'; coordinates: [number, number] };
      properties: { id: string; name: string; grade: string; demo: boolean };
    }> = p.malls.filter(hasPosition).map((m) => ({
      type: 'Feature' as const,
      geometry: { type: 'Point' as const, coordinates: [m.lon, m.lat] as [number, number] },
      properties: { id: m.id, name: m.name, grade: m.grade as string, demo: false },
    }));
    if (p.showDemo) {
      features.push({
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [DEMO_MALL.lon, DEMO_MALL.lat] },
        properties: { id: DEMO_MALL.id, name: `Demo AVM (${t('sampleBadge')})`, grade: 'DEMO', demo: true },
      });
    }
    (map.getSource('malls') as GeoJSONSource).setData({ type: 'FeatureCollection', features } as never);
    (map.getSource('me') as GeoJSONSource).setData({
      type: 'FeatureCollection',
      features: p.position ? [{ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: p.position } }] : [],
    } as never);
  };

  useEffect(() => {
    if (!container.current) return;
    ready.current = false;
    const empty = { type: 'FeatureCollection' as const, features: [] };
    const map = new maplibregl.Map({
      container: container.current,
      attributionControl: false,
      bounds: [[28.2, 40.74], [29.75, 41.42]],
      // Room at the foot for the attribution line, so that it covers no mark.
      fitBoundsOptions: { padding: { top: 12, bottom: 40, left: 12, right: 12 } },
      maxZoom: 16,
      minZoom: 7,
      dragRotate: false,
      // The names of the map's own buttons, in the language on screen.
      locale: { 'Map.Title': t('map'), 'NavigationControl.ZoomIn': t('discZoomIn'), 'NavigationControl.ZoomOut': t('discZoomOut') },
      style: {
        version: 8,
        glyphs: asset('/fonts/{fontstack}/{range}.pbf'),
        sources: {
          districts: { type: 'geojson', data: asset('/data/districts.json') },
          malls: { type: 'geojson', data: empty },
          me: { type: 'geojson', data: empty },
        },
        layers: [
          { id: 'sea', type: 'background', paint: { 'background-color': contrast ? '#ffffff' : '#cfe3f1' } },
          { id: 'land', type: 'fill', source: 'districts', paint: { 'fill-color': contrast ? '#ffffff' : '#f3f1ea' } },
          { id: 'borders', type: 'line', source: 'districts', paint: { 'line-color': contrast ? '#000000' : '#b9b3a3', 'line-width': 0.8 } },
          {
            id: 'district-names', type: 'symbol', source: 'districts', minzoom: 9.2,
            layout: { 'text-field': ['get', 'name'], 'text-font': ['Noto Sans Regular'], 'text-size': 11, 'text-padding': 6 },
            paint: { 'text-color': contrast ? '#000000' : '#6d6757', 'text-halo-color': '#ffffff', 'text-halo-width': 1.2 },
          },
          {
            id: 'mall-dots', type: 'circle', source: 'malls',
            paint: {
              'circle-radius': ['interpolate', ['linear'], ['zoom'], 8, 6.5, 12, 9.5, 15, 12],
              // High contrast: black marks with white letters, and the hollow
              // "not assessed" mark the other way round.
              'circle-color': contrast
                ? ['match', ['get', 'grade'], '?', '#ffffff', '#000000']
                : [
                  'match', ['get', 'grade'],
                  'DEMO', GRADE_MARK.DEMO.fill, 'A', GRADE_MARK.A.fill, 'B', GRADE_MARK.B.fill, 'C', GRADE_MARK.C.fill,
                  'D', GRADE_MARK.D.fill, 'E', GRADE_MARK.E.fill, GRADE_MARK['?'].fill,
                ],
              'circle-stroke-color': ['match', ['get', 'grade'], '?', contrast ? '#000000' : HOLLOW_EDGE, '#ffffff'],
              'circle-stroke-width': 1.5,
            },
          },
          {
            // The grade letter is always drawn inside the mark, so the grade
            // never depends on colour alone.
            id: 'mall-letters', type: 'symbol', source: 'malls',
            layout: {
              'text-field': ['case', ['get', 'demo'], '', ['get', 'grade']], 'text-font': ['Noto Sans Medium'],
              'text-size': ['interpolate', ['linear'], ['zoom'], 8, 8, 12, 11],
              'text-allow-overlap': true, 'text-ignore-placement': true,
              // The sample venue carries a star instead of a grade letter.
              'icon-image': ['case', ['get', 'demo'], 'demo-star', ''],
              'icon-size': ['interpolate', ['linear'], ['zoom'], 8, 0.7, 12, 0.95],
              'icon-allow-overlap': true, 'icon-ignore-placement': true,
            },
            paint: { 'text-color': ['match', ['get', 'grade'], '?', contrast ? '#000000' : GRADE_MARK['?'].ink, '#ffffff'] },
          },
          {
            id: 'mall-names', type: 'symbol', source: 'malls', minzoom: 11.5,
            layout: {
              'text-field': ['get', 'name'], 'text-font': ['Noto Sans Regular'], 'text-size': 11, 'text-offset': [0, 1.2],
              'text-anchor': 'top', 'text-optional': true,
            },
            paint: { 'text-color': '#1c2733', 'text-halo-color': '#ffffff', 'text-halo-width': 1.4 },
          },
          {
            id: 'demo-name', type: 'symbol', source: 'malls', filter: ['get', 'demo'],
            layout: {
              'text-field': ['get', 'name'], 'text-font': ['Noto Sans Medium'], 'text-size': 11, 'text-offset': [0, 1.2],
              'text-anchor': 'top', 'text-allow-overlap': true,
            },
            paint: { 'text-color': '#8a1c43', 'text-halo-color': '#ffffff', 'text-halo-width': 1.4 },
          },
          { id: 'me', type: 'circle', source: 'me', paint: { 'circle-radius': 7, 'circle-color': '#1a5fd0', 'circle-stroke-color': '#ffffff', 'circle-stroke-width': 2 } },
        ],
      },
    });
    mapRef.current = map;
    // For the end-to-end tests, which read the colours the map really uses.
    (window as unknown as { __avmDiscoveryMap?: MlMap }).__avmDiscoveryMap = map;
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'bottom-right');
    const addStar = () => {
      const star = starImage('#ffffff');
      if (star && !map.hasImage('demo-star')) map.addImage('demo-star', star, { pixelRatio: 2 });
    };
    map.setMissingStyleImageResolver(addStar);
    map.on('load', () => {
      addStar();
      ready.current = true;
      update(map);
      container.current?.setAttribute('data-ready', 'true');
    });
    map.on('click', 'mall-dots', (event: MapLayerMouseEvent) => {
      const id = event.features?.[0]?.properties?.id as string | undefined;
      if (id) router.push(`/avm/${id}/`);
    });
    map.on('mouseenter', 'mall-dots', () => (map.getCanvas().style.cursor = 'pointer'));
    map.on('mouseleave', 'mall-dots', () => (map.getCanvas().style.cursor = ''));
    return () => {
      ready.current = false;
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contrast]);

  useEffect(() => {
    const map = mapRef.current;
    if (map && ready.current) update(map);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [malls, showDemo, position, lang]);

  // A language switch renames the map's own buttons in place: rebuilding the
  // map for it would throw away where the visitor has moved to.
  useEffect(() => {
    const root = container.current;
    if (!root) return;
    const name = (selector: string, text: string) => {
      const el = root.querySelector(selector);
      el?.setAttribute('aria-label', text);
      if (el?.hasAttribute('title')) el.setAttribute('title', text);
    };
    // Not the name of the section around it: two regions called "Harita" could not be told apart.
    name('canvas', t('discMapCanvas'));
    name('.maplibregl-ctrl-zoom-in', t('discZoomIn'));
    name('.maplibregl-ctrl-zoom-out', t('discZoomOut'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang, contrast]);

  return (
    <>
      <div ref={container} className="discovery-map" role="application" aria-label={t('discMapCanvas')} data-testid="discovery-map" />
      <div className="map-legend" data-open={legendOpen ? 'true' : 'false'} data-testid="map-legend">
        <button
          type="button"
          className="map-legend-toggle"
          aria-expanded={legendOpen}
          aria-controls={legendId}
          onClick={() => setLegendOpen((open) => !open)}
          data-testid="map-legend-toggle"
        >
          <Icon name="info" size={14} /> {t('legend')} <span aria-hidden="true">{legendOpen ? '▾' : '▸'}</span>
        </button>
        <GradeLegend id={legendId} grades={['B', 'C', 'D', 'E', '?']} sample className="map-legend-list" />
      </div>
    </>
  );
}
