import { Suspense } from 'react';
import { InviteView } from './invite-view';

export const metadata = { title: 'Invitation' };

export default function InvitePage() {
  return (
    <Suspense>
      <InviteView />
    </Suspense>
  );
}
