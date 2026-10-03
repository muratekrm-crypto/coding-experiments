'use client';

import { Toaster as SonnerToaster, toast } from 'sonner';
import { useTheme } from '@/lib/theme/theme';

/** Toasts are announced politely to screen readers by sonner (aria-live region). */
export function Toaster() {
  const { resolved } = useTheme();
  return (
    <SonnerToaster
      theme={resolved}
      position="bottom-right"
      closeButton
      richColors={false}
      toastOptions={{ className: 'border border-border' }}
    />
  );
}

export { toast };
