'use client';

import type { ComponentType } from 'react';
import { QuickCreateIssue } from '@/components/issues/quick-create';

/**
 * App-wide overlays mounted once per organization shell (quick-create dialogs, global
 * listeners). Features append their component here; each owns its hotkeys.
 */
export const GLOBAL_OVERLAYS: Array<{ key: string; Component: ComponentType }> = [
  { key: 'quick-create-issue', Component: QuickCreateIssue },
];
