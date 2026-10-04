import { Suspense } from 'react';
import { ResetPasswordForm } from '@/components/auth/token-flows';

export default function Page() {
  return (
    <Suspense>
      <ResetPasswordForm />
    </Suspense>
  );
}
