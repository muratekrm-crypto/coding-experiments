'use client';

import { useEffect } from 'react';

/**
 * Localized page title for public pages, set on the client. Server metadata stays static
 * (brand title "NEXUS"): async `generateMetadata` would be streamed after the page body, so
 * a page could briefly have no <title> (WCAG 2.4.2).
 */
export function useDocumentTitle(title: string): void {
  useEffect(() => {
    document.title = `${title} · NEXUS`;
  }, [title]);
}
