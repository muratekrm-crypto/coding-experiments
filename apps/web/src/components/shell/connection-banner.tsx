'use client';

import { WifiOff } from 'lucide-react';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { useT } from '@/lib/i18n';
import { useConnectionStatus } from '@/lib/realtime/react';

function subscribeOnline(onChange: () => void): () => void {
  window.addEventListener('online', onChange);
  window.addEventListener('offline', onChange);
  return () => {
    window.removeEventListener('online', onChange);
    window.removeEventListener('offline', onChange);
  };
}

/** Announces lost connectivity (politely) and shows a slim banner until it is back. */
export function ConnectionBanner() {
  const t = useT();
  const status = useConnectionStatus();
  const online = useSyncExternalStore(
    subscribeOnline,
    () => navigator.onLine,
    () => true,
  );
  const [showReconnecting, setShowReconnecting] = useState(false);

  useEffect(() => {
    // Brief reconnects are normal; only surface ones that take a while.
    if (status !== 'reconnecting') return;
    const timer = setTimeout(() => setShowReconnecting(true), 4_000);
    return () => {
      clearTimeout(timer);
      setShowReconnecting(false);
    };
  }, [status]);

  const message = !online
    ? t('realtime.offline')
    : showReconnecting && status === 'reconnecting'
      ? t('realtime.reconnecting')
      : null;
  return (
    <div aria-live="polite" className="contents">
      {message ? (
        <div className="flex items-center justify-center gap-2 bg-warning-soft px-3 py-1 text-xs font-medium text-warning">
          <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />
          {message}
        </div>
      ) : null}
    </div>
  );
}
