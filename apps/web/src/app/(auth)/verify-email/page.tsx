import { Suspense } from 'react';
import { VerifyEmail } from '@/components/auth/token-flows';

export default function Page() {
  return (
    <Suspense>
      <VerifyEmail />
    </Suspense>
  );
}
