'use client';

import { useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import * as maplibregl from 'maplibre-gl';
import type { GeoJSONSource, Map as MlMap, MapLayerMouseEvent } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import '@/lib/maplibre';
import { useI18n } from '@/lib/i18n';
import { DEMO_MALL, type RegistryMall } from '@/lib/registry';
import { starImage } from '@/lib/icons';
import { asset } from '@/lib/store';

/**
 * Overview map of İstanbul's malls.
 *
 * It draws the 39 district outlines (from OpenStreetMap) and one mark per
 * mall — no third-party tiles, so it works offline and sends no request to a
 * map provider. A production basemap is an open decision (see DECISIONS.md).
 * The grade is shown by the letter inside each mark as well as by its colour.
 */
export default function DiscoveryMap({ malls, showDemo, position }: { malls: RegistryMall[]; showDemo: boolean; position: [number, number] | null }) {
  const container = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MlMap | null>(null);
  const ready = useRef(false);
  const router = useRouter();
  const { contrast, t } = useI18n();
  const latest = useRef({ malls, showDemo, position });
  latest.current = { malls, showDemo, position };

  const update = (map: MlMap) => {
    const p = latest.current;
    const features: Array<{
      type: 'Feature';
      geometry: { type: 'Point'; coordinates: [number, number] };
      properties: { id: string; name: string; grade: string; demo: boolean };
    }> = p.malls
      .filter((m) => m.lat !== null && m.lon !== null)
      .map((m) => ({
        type: 'Feature' as const,
        geometry: { type: 'Point' as const, coordinates: [m.lon!, m.lat!] as [number, number] },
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
      fitBoundsOptions: { padding: 12 },
      maxZoom: 16,
      minZoom: 7,
      dragRotate: false,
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
              'circle-color': contrast ? '#000000' : [
                'match', ['get', 'grade'], 'DEMO', '#d6336c', 'B', '#0072B2', 'C', '#009E73', 'D', '#E69F00', 'E', '#8a8f98', '#b8bdc6',
              ],
              'circle-stroke-color': '#ffffff',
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
            paint: { 'text-color': '#ffffff' },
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
  }, [malls, showDemo, position]);

  return (
    <>
      <div ref={container} className="discovery-map" role="application" aria-label={t('map')} data-testid="discovery-map" />
      <ul className="map-legend" aria-label={t('coverage')}>
        {(['B', 'C', 'D', 'E', '?'] as const).map((g) => (
          <li key={g}><span className={`grade-letter legend-${g === '?' ? 'unknown' : g}`}>{g}</span>{t(({ B: 'gradeB', C: 'gradeC', D: 'gradeD', E: 'gradeE', '?': 'gradeUnknown' } as const)[g]).replace(/^.\s·\s/, '')}</li>
        ))}
        <li><span className="grade-letter legend-demo">★</span>{t('sampleBadge')}</li>
      </ul>
    </>
  );
}
