import { Suspense } from 'react';
import { AuditLogSettings } from '@/components/settings/audit/audit-log';
import { PageSpinner } from '@/components/ui/spinner';

export default function AuditLogSettingsPage() {
  // Filters live in the URL (useSearchParams): keep the client part inside Suspense.
  return (
    <Suspense fallback={<PageSpinner />}>
      <AuditLogSettings />
    </Suspense>
  );
}
