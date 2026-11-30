import type { Metadata } from 'next';
import { DemoMallPage } from '@/components/DemoMallPage';
import { PageTitle } from '@/components/PageTitle';

// The title says what the banner on the page says: this venue is sample data.
export const metadata: Metadata = { title: 'Demo AVM (örnek veri)' };

/**
 * The sample venue has a route of its own, so that the map engine is part of
 * this page's scripts only: the pages of real malls, which show no map, do not
 * download it.
 */
export default function Page() {
  return (
    <>
      {/* Follows the language switch; the page itself is untouched. */}
      <PageTitle k="titleDemo" />
      <DemoMallPage />
    </>
  );
}
