import {
  hourInTimeZone,
  isValidTimeZone,
  NOTIFICATION_TYPES,
  todayInTimeZone,
  type NotificationType,
} from '@nexus/shared';
import { notificationsContract, type notificationsContract as NC } from '@nexus/shared/contracts';
import type { NotificationSettingsData } from '@nexus/db/schema';

/**
 * Pure notification-settings logic: defaults, resolution of stored (possibly partial or stale)
 * JSON, merging of PUT bodies, channel decisions and digest scheduling.
 */
export type ResolvedSettings = NC.NotificationSettings;
type EmailMode = NC.EmailMode;

export const DEFAULT_DIGEST_HOUR = 9;
export const DEFAULT_EMAIL_MODE: EmailMode = 'instant';

/** Types that are emailed immediately in `instant` mode (everything else waits for a digest). */
export const INSTANT_EMAIL_TYPES: ReadonlySet<NotificationType> = new Set([
  'mention',
  'assignment',
]);

export function defaultSettings(): ResolvedSettings {
  return {
    emailMode: DEFAULT_EMAIL_MODE,
    digestHour: DEFAULT_DIGEST_HOUR,
    types: Object.fromEntries(
      NOTIFICATION_TYPES.map((t) => [t, { inApp: true, email: true }]),
    ) as ResolvedSettings['types'],
  };
}

const { emailModeSchema } = notificationsContract;

/** Resolve stored settings defensively: unknown keys and invalid values fall back to defaults. */
export function resolveSettings(
  stored: NotificationSettingsData | null | undefined,
): ResolvedSettings {
  const out = defaultSettings();
  if (!stored || typeof stored !== 'object') return out;
  const mode = emailModeSchema.safeParse(stored.emailMode);
  if (mode.success) out.emailMode = mode.data;
  if (
    typeof stored.digestHour === 'number' &&
    Number.isInteger(stored.digestHour) &&
    stored.digestHour >= 0 &&
    stored.digestHour <= 23
  )
    out.digestHour = stored.digestHour;
  const types = stored.types;
  if (types && typeof types === 'object') {
    for (const t of NOTIFICATION_TYPES) {
      const v = types[t];
      if (!v || typeof v !== 'object') continue;
      if (typeof v.inApp === 'boolean') out.types[t].inApp = v.inApp;
      if (typeof v.email === 'boolean') out.types[t].email = v.email;
    }
  }
  return out;
}

/** Apply a validated PUT body on top of the stored settings (types merge per type and channel). */
export function mergeSettings(
  stored: NotificationSettingsData | null | undefined,
  patch: NC.UpdateNotificationSettingsInput,
): NotificationSettingsData {
  const base = resolveSettings(stored);
  const types: NonNullable<NotificationSettingsData['types']> = {};
  for (const t of NOTIFICATION_TYPES) {
    types[t] = { ...base.types[t], ...(patch.types?.[t] ?? {}) };
  }
  return {
    emailMode: patch.emailMode ?? base.emailMode,
    digestHour: patch.digestHour ?? base.digestHour,
    types,
  };
}

export function wantsInApp(settings: ResolvedSettings, type: NotificationType): boolean {
  return settings.types[type].inApp;
}

export function wantsInstantEmail(settings: ResolvedSettings, type: NotificationType): boolean {
  return (
    settings.emailMode === 'instant' &&
    INSTANT_EMAIL_TYPES.has(type) &&
    settings.types[type].inApp &&
    settings.types[type].email
  );
}

/** Notification types that may appear in an email digest for these settings. */
export function digestTypes(settings: ResolvedSettings): NotificationType[] {
  return NOTIFICATION_TYPES.filter((t) => settings.types[t].inApp && settings.types[t].email);
}

export function safeTimeZone(tz: string | null | undefined): string {
  return tz && isValidTimeZone(tz) ? tz : 'UTC';
}

/**
 * A daily digest is due when it is `digestHour` o'clock in the user's time zone and no digest
 * was sent earlier on the same local calendar day (idempotent per day, DST-safe because both
 * checks use the zone's wall clock).
 */
export function isDigestDue(input: {
  digestHour: number;
  timeZone: string;
  lastDigestAt: Date | null;
  now: Date;
}): boolean {
  const tz = safeTimeZone(input.timeZone);
  if (hourInTimeZone(tz, input.now) !== input.digestHour) return false;
  if (!input.lastDigestAt) return true;
  return todayInTimeZone(tz, input.lastDigestAt) !== todayInTimeZone(tz, input.now);
}
