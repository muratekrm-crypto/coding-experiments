import { readFileSync } from 'node:fs';
import path from 'node:path';
import { notFound } from 'next/navigation';
import { MallPage } from '@/components/MallPage';
import { DEMO_MALL, type Registry } from '@/lib/registry';

function loadRegistry(): Registry {
  return JSON.parse(readFileSync(path.join(process.cwd(), 'public', 'data', 'registry.json'), 'utf8')) as Registry;
}

export function generateStaticParams() {
  return [{ id: DEMO_MALL.id }, ...loadRegistry().malls.map((m) => ({ id: m.id }))];
}

export const dynamicParams = false;

export default function Page({ params }: { params: { id: string } }) {
  if (params.id === DEMO_MALL.id) return <MallPage demo />;
  const registry = loadRegistry();
  const mall = registry.malls.find((m) => m.id === params.id);
  if (!mall) notFound();
  return <MallPage mall={mall} generated={registry.generated} osmDate={registry.osm_data_date} />;
}
