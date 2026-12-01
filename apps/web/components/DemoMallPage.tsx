'use client';

import { useEffect, useRef } from 'react';
import Link from 'next/link';
import { useI18n } from '@/lib/i18n';
import { Icon } from '@/lib/icons';
import { MAP_WORKER_URL } from '@/lib/maplibre';
import { asset } from '@/lib/store';
import IndoorApp from './indoor/IndoorApp';

export const DEMO_PACK_URL = '/packs/demo-avm.json';

/** The label fonts the map asks for as soon as it draws its first floor. */
const FIRST_GLYPHS = ['/fonts/Noto Sans Medium/0-255.pbf', '/fonts/Noto Sans Medium/256-511.pbf'];

/**
 * The one venue with an indoor map in Phase 0 — fictional, and labelled so.
 *
 * Everything the map needs is announced in the page head, so the browser
 * fetches the mall pack, the map worker and the label fonts while it is still
 * busy with the app's own scripts, instead of one after another.
 */
export function DemoMallPage() {
  const { t } = useI18n();
  const bar = useRef<HTMLDivElement | null>(null);
  useTallBars(bar);
  return (
    <div className="mall-page demo-page">
      {/* Low priority: wanted early, but never ahead of the page's own scripts. */}
      <link rel="preload" as="fetch" crossOrigin="anonymous" fetchPriority="low" href={asset(DEMO_PACK_URL)} />
      <link rel="modulepreload" fetchPriority="low" href={MAP_WORKER_URL} />
      {FIRST_GLYPHS.map((href) => (
        <link key={href} rel="preload" as="fetch" crossOrigin="anonymous" fetchPriority="low" href={encodeURI(asset(href))} />
      ))}
      <div className="mall-bar" ref={bar}>
        <Link href="/" className="back" prefetch={false}><Icon name="left" size={16} /> {t('back')}</Link>
        <h1>Demo AVM <span className="sample-tag">{t('sampleBadge')}</span></h1>
      </div>
      <IndoorApp packUrl={DEMO_PACK_URL} />
    </div>
  );
}

/** The share of the window the two bars may take before the page scrolls as a whole. */
const BARS_SHARE = 1 / 3;

/**
 * The app bar and the mall bar stay put above the indoor screen. With enlarged
 * text they grow: on a 390 x 844 phone at 200 % they took 453 px and left a
 * slot in which the map and its panel were never on screen together. A text
 * size that scales the text alone moves no breakpoint, so the stylesheet
 * cannot see this by itself. The bars are measured instead, and when they
 * need more than a third of the window the page is marked; the stylesheet
 * then lets it scroll as a whole, as it does on a short screen.
 */
function useTallBars(bar: { current: HTMLElement | null }) {
  useEffect(() => {
    const root = document.documentElement;
    const header = document.querySelector<HTMLElement>('.app-header');
    const measure = () => {
      const height = (header?.getBoundingClientRect().height ?? 0) + (bar.current?.getBoundingClientRect().height ?? 0);
      if (height > window.innerHeight * BARS_SHARE) root.setAttribute('data-bars', 'tall');
      else root.removeAttribute('data-bars');
    };
    measure();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    if (header) observer?.observe(header);
    if (bar.current) observer?.observe(bar.current);
    window.addEventListener('resize', measure);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', measure);
      root.removeAttribute('data-bars');
    };
  }, [bar]);
}
