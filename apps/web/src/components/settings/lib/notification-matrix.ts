import { NOTIFICATION_TYPES, type NotificationType } from '@nexus/shared';
import type { notificationsContract } from '@nexus/shared/contracts';

/**
 * State of the notification-settings form: per-type in-app/email toggles, email mode and digest
 * hour. Pure reducer + diff so the form only PUTs what changed (types merge per type server-side).
 */
export type NotificationSettings = notificationsContract.NotificationSettings;
export type EmailMode = notificationsContract.EmailMode;
export type Channel = 'inApp' | 'email';

export const EMAIL_MODES = ['instant', 'daily', 'off'] as const satisfies readonly EmailMode[];

export type MatrixAction =
  | { type: 'toggle'; notification: NotificationType; channel: Channel; value: boolean }
  | { type: 'column'; channel: Channel; value: boolean }
  | { type: 'emailMode'; value: EmailMode }
  | { type: 'digestHour'; value: number }
  | { type: 'reset'; value: NotificationSettings };

export function matrixReducer(
  state: NotificationSettings,
  action: MatrixAction,
): NotificationSettings {
  switch (action.type) {
    case 'toggle': {
      const current = state.types[action.notification] ?? { inApp: true, email: true };
      return {
        ...state,
        types: {
          ...state.types,
          [action.notification]: { ...current, [action.channel]: action.value },
        },
      };
    }
    case 'column': {
      const types = { ...state.types };
      for (const t of NOTIFICATION_TYPES) {
        const current = types[t] ?? { inApp: true, email: true };
        // Email cannot be turned on for a type whose in-app notifications are off.
        if (action.channel === 'email' && action.value && !current.inApp) continue;
        types[t] = { ...current, [action.channel]: action.value };
      }
      return { ...state, types };
    }
    case 'emailMode':
      return { ...state, emailMode: action.value };
    case 'digestHour':
      return { ...state, digestHour: Math.max(0, Math.min(23, Math.trunc(action.value))) };
    case 'reset':
      return action.value;
  }
}

/**
 * Whether the email checkbox of a type is usable: emails are only sent for notifications that
 * are created (in-app on) and only when the email mode is not `off`.
 */
export function emailEnabled(state: NotificationSettings, type: NotificationType): boolean {
  return state.emailMode !== 'off' && (state.types[type]?.inApp ?? true);
}

/** Header checkbox state of a channel column. */
export function columnState(
  state: NotificationSettings,
  channel: Channel,
): boolean | 'indeterminate' {
  const values = NOTIFICATION_TYPES.map((t) => state.types[t]?.[channel] ?? true);
  if (values.every(Boolean)) return true;
  if (values.every((v) => !v)) return false;
  return 'indeterminate';
}

export interface SettingsUpdate {
  emailMode?: EmailMode;
  digestHour?: number;
  types?: Partial<Record<NotificationType, Partial<Record<Channel, boolean>>>>;
}

/** Minimal PUT body turning `initial` into `current` (null when nothing changed). */
export function diffSettings(
  initial: NotificationSettings,
  current: NotificationSettings,
): SettingsUpdate | null {
  const body: SettingsUpdate = {};
  if (initial.emailMode !== current.emailMode) body.emailMode = current.emailMode;
  if (initial.digestHour !== current.digestHour) body.digestHour = current.digestHour;
  const types: NonNullable<SettingsUpdate['types']> = {};
  for (const t of NOTIFICATION_TYPES) {
    const a = initial.types[t];
    const b = current.types[t];
    if (!b) continue;
    const change: Partial<Record<Channel, boolean>> = {};
    if (a?.inApp !== b.inApp) change.inApp = b.inApp;
    if (a?.email !== b.email) change.email = b.email;
    if (Object.keys(change).length) types[t] = change;
  }
  if (Object.keys(types).length) body.types = types;
  return Object.keys(body).length ? body : null;
}
