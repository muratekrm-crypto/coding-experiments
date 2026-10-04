import auth from './auth';
import issues from './issues';
import projects from './projects';
import docs from './docs';
import chat from './chat';
import comments from './comments';
import activity from './activity';
import admin from './admin';
import inbox from './inbox';
import search from './search';
import dashboards from './dashboards';
import automations from './automations';
import people from './people';
import common from './common';
import editor from './editor';
import nav from './nav';
import landing from './landing';
import onboarding from './onboarding';
import settings from './settings';

/**
 * English source catalog. Each feature owns a namespace file; add the Turkish file with the
 * same keys (the `satisfies Messages<…>` check makes a missing key a type error).
 */
export const en = {
  common,
  auth,
  editor,
  nav,
  landing,
  onboarding,
  settings,
  issues,
  projects,
  docs,
  chat,
  comments,
  activity,
  admin,
  inbox,
  search,
  dashboards,
  automations,
  people,
};
