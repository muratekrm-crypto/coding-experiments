import { readFileSync } from 'node:fs';
import path from 'node:path';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { MallPage } from '@/components/MallPage';
import { DEMO_MALL, type Registry } from '@/lib/registry';

function loadRegistry(): Registry {
  return JSON.parse(readFileSync(path.join(process.cwd(), 'public', 'data', 'registry.json'), 'utf8')) as Registry;
}

// The sample venue is served by its own route (app/avm/demo-avm).
export function generateStaticParams() {
  return loadRegistry().malls.filter((m) => m.id !== DEMO_MALL.id).map((m) => ({ id: m.id }));
}

export const dynamicParams = false;

// The mall's name, exactly as the registry has it, is the page title.
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const mall = loadRegistry().malls.find((m) => m.id === id);
  return mall ? { title: mall.name } : {};
}

// Route parameters arrive as a promise (Next.js 15 and later).
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const registry = loadRegistry();
  const mall = registry.malls.find((m) => m.id === id);
  if (!mall) notFound();
  return <MallPage mall={mall} generated={registry.generated} osmDate={registry.osm_data_date} />;
}
