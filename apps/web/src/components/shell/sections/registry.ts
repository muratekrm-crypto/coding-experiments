'use client';

import type { ComponentType } from 'react';
import { ChannelsSection } from './channels-section';
import { SpacesSection } from './spaces-section';
import { TeamsSection } from './teams-section';
import { ViewsSection } from './views-section';

/**
 * Sidebar sections contributed by feature areas, rendered in order below the primary
 * navigation. Each section lives in its own file owned by its feature.
 */
export const SIDEBAR_SECTIONS: Array<{ key: string; Component: ComponentType }> = [
  { key: 'teams', Component: TeamsSection },
  { key: 'spaces', Component: SpacesSection },
  { key: 'channels', Component: ChannelsSection },
  { key: 'views', Component: ViewsSection },
];
