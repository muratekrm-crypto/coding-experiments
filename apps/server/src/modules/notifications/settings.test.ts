import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { todayInTimeZone } from '@nexus/shared';
import {
  defaultSettings,
  digestTypes,
  isDigestDue,
  mergeSettings,
  resolveSettings,
  safeTimeZone,
  wantsInApp,
  wantsInstantEmail,
} from './settings';

describe('notification settings', () => {
  it('defaults: instant email, digest at 9, every channel on', () => {
    const s = resolveSettings(null);
    expect(s).toEqual(defaultSettings());
    expect(s.emailMode).toBe('instant');
    expect(s.digestHour).toBe(9);
    expect(Object.values(s.types).every((t) => t.inApp && t.email)).toBe(true);
  });

  it('resolves stored values and ignores invalid ones', () => {
    const s = resolveSettings({
      emailMode: 'daily',
      digestHour: 99,
      types: { mention: { email: false }, comment: { inApp: false } },
    });
    expect(s.emailMode).toBe('daily');
    expect(s.digestHour).toBe(9);
    expect(s.types.mention).toEqual({ inApp: true, email: false });
    expect(s.types.comment).toEqual({ inApp: false, email: true });
    const garbage = resolveSettings({ emailMode: 'weekly' as never, types: 'x' as never });
    expect(garbage).toEqual(defaultSettings());
  });

  it('merge replaces given fields and merges types per channel', () => {
    const stored = mergeSettings(null, { types: { mention: { email: false } } });
    const merged = mergeSettings(stored, { digestHour: 7, types: { mention: { inApp: false } } });
    const r = resolveSettings(merged);
    expect(r.digestHour).toBe(7);
    expect(r.types.mention).toEqual({ inApp: false, email: false });
    expect(r.types.assignment).toEqual({ inApp: true, email: true });
  });

  it('channel decisions', () => {
    const s = resolveSettings({ types: { assignment: { email: false } } });
    expect(wantsInstantEmail(s, 'mention')).toBe(true);
    expect(wantsInstantEmail(s, 'assignment')).toBe(false);
    expect(wantsInstantEmail(s, 'comment')).toBe(false); // never instant
    expect(wantsInstantEmail(resolveSettings({ emailMode: 'daily' }), 'mention')).toBe(false);
    expect(wantsInApp(resolveSettings({ types: { invite: { inApp: false } } }), 'invite')).toBe(
      false,
    );
    expect(digestTypes(resolveSettings({ types: { comment: { inApp: false } } }))).not.toContain(
      'comment',
    );
  });

  it('falls back to UTC for invalid time zones', () => {
    expect(safeTimeZone('Mars/Olympus')).toBe('UTC');
    expect(safeTimeZone('Europe/Istanbul')).toBe('Europe/Istanbul');
  });
});

describe('isDigestDue', () => {
  const at = (iso: string) => new Date(iso);
  const due = (timeZone: string, now: string, lastDigestAt: string | null = null, digestHour = 9) =>
    isDigestDue({
      digestHour,
      timeZone,
      now: at(now),
      lastDigestAt: lastDigestAt ? at(lastDigestAt) : null,
    });

  it('selects by local hour across time zones', () => {
    // 09:30 UTC: UTC is at 9, Istanbul (UTC+3) at 12, Los Angeles (UTC-8 in January) at 1.
    expect(due('UTC', '2026-01-15T09:30:00Z')).toBe(true);
    expect(due('Europe/Istanbul', '2026-01-15T09:30:00Z')).toBe(false);
    expect(due('America/Los_Angeles', '2026-01-15T09:30:00Z')).toBe(false);
    expect(due('Europe/Istanbul', '2026-01-15T06:30:00Z')).toBe(true);
    expect(due('America/Los_Angeles', '2026-01-15T17:30:00Z')).toBe(true);
    // Daylight saving time: Los Angeles is UTC-7 in July.
    expect(due('America/Los_Angeles', '2026-07-15T16:30:00Z')).toBe(true);
    expect(due('America/Los_Angeles', '2026-07-15T17:30:00Z')).toBe(false);
  });

  it('is idempotent per local day', () => {
    expect(due('UTC', '2026-01-15T09:45:00Z', '2026-01-15T09:05:00Z')).toBe(false);
    expect(due('UTC', '2026-01-16T09:05:00Z', '2026-01-15T09:05:00Z')).toBe(true);
    // Istanbul: last digest 2026-01-15 06:10Z is local 09:10 on the 15th; the next local day is due.
    expect(due('Europe/Istanbul', '2026-01-16T06:10:00Z', '2026-01-15T06:10:00Z')).toBe(true);
  });

  it('property: after sending, no other digest is due on the same local day', () => {
    const zones = fc.constantFrom(
      'UTC',
      'Europe/Istanbul',
      'America/Los_Angeles',
      'Asia/Kolkata',
      'Pacific/Chatham',
    );
    fc.assert(
      fc.property(
        zones,
        fc.integer({ min: 0, max: 23 }),
        fc.date({
          min: new Date('2025-01-01T00:00:00Z'),
          max: new Date('2027-12-31T00:00:00Z'),
          noInvalidDate: true,
        }),
        fc.integer({ min: 0, max: 36 * 60 }),
        (tz, hour, sentAt, laterMinutes) => {
          const later = new Date(sentAt.getTime() + laterMinutes * 60_000);
          const again = isDigestDue({
            digestHour: hour,
            timeZone: tz,
            lastDigestAt: sentAt,
            now: later,
          });
          if (again) expect(todayInTimeZone(tz, later)).not.toBe(todayInTimeZone(tz, sentAt));
        },
      ),
      { numRuns: 300 },
    );
  });
});
