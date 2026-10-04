import { Suspense } from 'react';
import { ForgotPasswordForm } from '@/components/auth/token-flows';

export default function Page() {
  return (
    <Suspense>
      <ForgotPasswordForm />
    </Suspense>
  );
}
