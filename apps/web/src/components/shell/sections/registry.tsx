'use client';

import type { ComponentType } from 'react';

/**
 * Sidebar sections contributed by feature areas (teams, channels, favorite documents…).
 * Each feature adds its component here; the sidebar renders them in order below the primary
 * navigation. Keeping the list in one tiny file makes feature additions conflict-free.
 */
export const SIDEBAR_SECTIONS: Array<{ key: string; Component: ComponentType }> = [];
