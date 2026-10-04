'use client';

import { DocTopBar } from '@/components/docs/doc-top-bar';
import type { DocumentDetail } from '@/lib/api/docs';
import { DatabaseView } from './database-view';

/** /docs/[docId] for a document of kind 'database'. */
export function DatabaseDocument({ doc }: { doc: DocumentDetail }) {
  return (
    <div className="flex min-h-full flex-col">
      <DocTopBar doc={doc} showVersions={false} />
      <div className="w-full px-4 py-6 sm:px-8">
        <DatabaseView doc={doc} />
      </div>
    </div>
  );
}
