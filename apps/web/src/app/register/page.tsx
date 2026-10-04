import { Suspense } from 'react';
import { RegisterForm } from './register-form';

// Title: set (localized) by the page's client component, see useDocumentTitle.

export default function RegisterPage() {
  return (
    <Suspense>
      <RegisterForm />
    </Suspense>
  );
}
