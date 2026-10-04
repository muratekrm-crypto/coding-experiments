import {
  BarChart3,
  Bell,
  CalendarDays,
  CircleDot,
  FileText,
  FolderKanban,
  MessagesSquare,
  Search,
  Settings,
  Workflow,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { orgRoutes, orgUrl } from '@nexus/shared';
import type { MessageKey } from '@/lib/i18n';

export interface NavItem {
  key: string;
  labelKey: MessageKey;
  href: (slug: string) => string;
  icon: ReactNode;
  /** Shortcut sequence shown in the shortcuts dialog. */
  shortcut?: string;
}

/** Primary navigation (single source for sidebar, command palette and "g …" shortcuts). */
export const PRIMARY_NAV: NavItem[] = [
  {
    key: 'inbox',
    labelKey: 'nav.inbox',
    href: (s) => orgUrl(s, orgRoutes.inbox()),
    icon: <Bell className="h-4 w-4" />,
    shortcut: 'g i',
  },
  {
    key: 'my-issues',
    labelKey: 'nav.myIssues',
    href: (s) => orgUrl(s, orgRoutes.myIssues()),
    icon: <CircleDot className="h-4 w-4" />,
    shortcut: 'g m',
  },
  {
    key: 'projects',
    labelKey: 'nav.projects',
    href: (s) => orgUrl(s, orgRoutes.projects()),
    icon: <FolderKanban className="h-4 w-4" />,
    shortcut: 'g p',
  },
  {
    key: 'calendar',
    labelKey: 'nav.calendar',
    href: (s) => orgUrl(s, orgRoutes.calendar()),
    icon: <CalendarDays className="h-4 w-4" />,
    shortcut: 'g l',
  },
  {
    key: 'docs',
    labelKey: 'nav.documents',
    href: (s) => orgUrl(s, orgRoutes.docs()),
    icon: <FileText className="h-4 w-4" />,
    shortcut: 'g d',
  },
  {
    key: 'chat',
    labelKey: 'nav.chat',
    href: (s) => orgUrl(s, orgRoutes.chat()),
    icon: <MessagesSquare className="h-4 w-4" />,
    shortcut: 'g c',
  },
  {
    key: 'dashboards',
    labelKey: 'nav.dashboards',
    href: (s) => orgUrl(s, orgRoutes.dashboards()),
    icon: <BarChart3 className="h-4 w-4" />,
    shortcut: 'g b',
  },
  {
    key: 'automations',
    labelKey: 'nav.automations',
    href: (s) => orgUrl(s, orgRoutes.automations()),
    icon: <Workflow className="h-4 w-4" />,
  },
  {
    key: 'search',
    labelKey: 'nav.search',
    href: (s) => orgUrl(s, orgRoutes.search()),
    icon: <Search className="h-4 w-4" />,
    shortcut: 'g /',
  },
  {
    key: 'settings',
    labelKey: 'nav.settings',
    href: (s) => orgUrl(s, orgRoutes.settings()),
    icon: <Settings className="h-4 w-4" />,
    shortcut: 'g s',
  },
];
