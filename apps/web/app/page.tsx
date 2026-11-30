import type { Metadata } from 'next';
import { DiscoveryView } from '@/components/DiscoveryView';

// The layout's title template applies to the routes below this one, not to
// the home page itself, so the full title is written out here.
export const metadata: Metadata = { title: { absolute: 'AVM listesi ve haritası — İstanbul AVM Haritaları' } };

export default function HomePage() {
  return <DiscoveryView />;
}
