import { Suspense } from 'react';
import { ConfirmEmailChange } from '@/components/auth/token-flows';

export default function Page() {
  return (
    <Suspense>
      <ConfirmEmailChange />
    </Suspense>
  );
}
