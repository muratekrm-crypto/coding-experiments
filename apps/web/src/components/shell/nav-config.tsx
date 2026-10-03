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
    href: (s) => `/${s}/inbox`,
    icon: <Bell className="h-4 w-4" />,
    shortcut: 'g i',
  },
  {
    key: 'my-issues',
    labelKey: 'nav.myIssues',
    href: (s) => `/${s}/my-issues`,
    icon: <CircleDot className="h-4 w-4" />,
    shortcut: 'g m',
  },
  {
    key: 'projects',
    labelKey: 'nav.projects',
    href: (s) => `/${s}/projects`,
    icon: <FolderKanban className="h-4 w-4" />,
    shortcut: 'g p',
  },
  {
    key: 'calendar',
    labelKey: 'nav.calendar',
    href: (s) => `/${s}/calendar`,
    icon: <CalendarDays className="h-4 w-4" />,
    shortcut: 'g l',
  },
  {
    key: 'docs',
    labelKey: 'nav.documents',
    href: (s) => `/${s}/docs`,
    icon: <FileText className="h-4 w-4" />,
    shortcut: 'g d',
  },
  {
    key: 'chat',
    labelKey: 'nav.chat',
    href: (s) => `/${s}/chat`,
    icon: <MessagesSquare className="h-4 w-4" />,
    shortcut: 'g c',
  },
  {
    key: 'dashboards',
    labelKey: 'nav.dashboards',
    href: (s) => `/${s}/dashboards`,
    icon: <BarChart3 className="h-4 w-4" />,
    shortcut: 'g b',
  },
  {
    key: 'automations',
    labelKey: 'nav.automations',
    href: (s) => `/${s}/automations`,
    icon: <Workflow className="h-4 w-4" />,
  },
  {
    key: 'search',
    labelKey: 'nav.search',
    href: (s) => `/${s}/search`,
    icon: <Search className="h-4 w-4" />,
    shortcut: 'g /',
  },
  {
    key: 'settings',
    labelKey: 'nav.settings',
    href: (s) => `/${s}/settings`,
    icon: <Settings className="h-4 w-4" />,
    shortcut: 'g s',
  },
];
