import { Suspense } from 'react';
import { LoginForm } from './login-form';

// Title: set (localized) by the page's client component, see useDocumentTitle.

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
