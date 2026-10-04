import type { Messages } from '../../types';
import type { en } from '../en';
import auth from './auth';
import common from './common';
import editor from './editor';
import nav from './nav';
import onboarding from './onboarding';
import settings from './settings';

export const tr = { common, auth, editor, nav, onboarding, settings } satisfies Messages<typeof en>;
