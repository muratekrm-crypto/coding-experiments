import { DemoMallPage } from '@/components/DemoMallPage';

/**
 * The sample venue has a route of its own, so that the map engine is part of
 * this page's scripts only: the pages of real malls, which show no map, do not
 * download it.
 */
export default function Page() {
  return <DemoMallPage />;
}
