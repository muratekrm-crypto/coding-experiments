import type { Messages } from '../../types';
import type { en } from '../en';
import auth from './auth';
import issues from './issues';
import projects from './projects';
import docs from './docs';
import chat from './chat';
import admin from './admin';
import inbox from './inbox';
import search from './search';
import dashboards from './dashboards';
import automations from './automations';
import people from './people';
import common from './common';
import editor from './editor';
import nav from './nav';
import onboarding from './onboarding';
import settings from './settings';

export const tr = {
  common,
  auth,
  editor,
  nav,
  onboarding,
  settings,
  issues,
  projects,
  docs,
  chat,
  admin,
  inbox,
  search,
  dashboards,
  automations,
  people,
} satisfies Messages<typeof en>;
