'use client';

import { setWorkerUrl } from 'maplibre-gl';

/**
 * MapLibre GL JS 6 loads its worker from a real URL instead of a blob. The
 * bundler emits the worker file as a hashed asset next to the app's own
 * scripts, so the map works offline and under a strict content-security
 * policy (`worker-src 'self'`). This registers that address, once.
 *
 * Import this module from every component that creates a map.
 */
export const MAP_WORKER_URL = new URL('maplibre-gl/dist/maplibre-gl-worker.mjs', import.meta.url).toString();

setWorkerUrl(MAP_WORKER_URL);
