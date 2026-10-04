import { Suspense } from 'react';
import { SearchView } from '@/components/search/search-view';
import { PageSpinner } from '@/components/ui/spinner';

export default function SearchPage() {
  return (
    <Suspense fallback={<PageSpinner />}>
      <SearchView />
    </Suspense>
  );
}
