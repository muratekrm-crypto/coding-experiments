import { Suspense } from 'react';
import { InviteView } from './invite-view';

// Title: set (localized) by the page's client component, see useDocumentTitle.

export default function InvitePage() {
  return (
    <Suspense>
      <InviteView />
    </Suspense>
  );
}
