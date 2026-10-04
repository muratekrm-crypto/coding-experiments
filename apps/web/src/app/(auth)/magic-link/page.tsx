import { Suspense } from 'react';
import { MagicLinkConsume } from '@/components/auth/token-flows';

export default function Page() {
  return (
    <Suspense>
      <MagicLinkConsume />
    </Suspense>
  );
}
