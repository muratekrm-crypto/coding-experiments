import { Suspense } from 'react';
import { ResetForm } from './reset-form';

// Title: set (localized) by the page's client component, see useDocumentTitle.

export default function ResetPasswordPage() {
  return (
    <Suspense>
      <ResetForm />
    </Suspense>
  );
}
