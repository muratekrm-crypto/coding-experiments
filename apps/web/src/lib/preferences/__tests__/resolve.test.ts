import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { oauthStartUrl } from '@/lib/auth/oauth';
import {
  isValidTimeZone,
  parseTimeZoneCookie,
  resolvePreferences,
  resolveTimeZone,
  timeZoneCookie,
  type BrowserPreferences,
  type ProfilePreferences,
} from '../resolve';

const browser: BrowserPreferences = { locale: 'en', timeZone: 'America/New_York', theme: 'system' };
const profile: ProfilePreferences = { locale: 'tr', timezone: 'Asia/Tokyo', theme: 'dark' };

describe('resolvePreferences', () => {
  it('uses the profile for a signed-in user (it wins over cookie, storage and browser)', () => {
    expect(resolvePreferences(profile, browser)).toEqual({
      locale: 'tr',
      timeZone: 'Asia/Tokyo',
      theme: 'dark',
    });
  });

  it('falls back to the browser signals when signed out', () => {
    expect(resolvePreferences(null, browser)).toEqual({
      locale: 'en',
      timeZone: 'America/New_York',
      theme: 'system',
    });
    expect(resolvePreferences(undefined, { ...browser, theme: 'light' }).theme).toBe('light');
  });

  it('falls back per field when a profile value is unusable', () => {
    expect(resolvePreferences({ ...profile, timezone: '' }, browser).timeZone).toBe(
      'America/New_York',
    );
    expect(resolvePreferences({ ...profile, timezone: 'Mars/Olympus' }, browser).timeZone).toBe(
      'America/New_York',
    );
    expect(
      resolvePreferences({ ...profile, locale: 'de' as never, theme: 'neon' as never }, browser),
    ).toEqual({ locale: 'en', timeZone: 'Asia/Tokyo', theme: 'system' });
  });

  it('never yields an invalid time zone (UTC as the last resort)', () => {
    expect(
      resolvePreferences({ ...profile, timezone: 'nope' }, { ...browser, timeZone: '' }),
    ).toEqual({ locale: 'tr', timeZone: 'UTC', theme: 'dark' });
    fc.assert(
      fc.property(fc.string(), fc.string(), (a, b) => {
        const zone = resolvePreferences(
          { ...profile, timezone: a },
          { ...browser, timeZone: b },
        ).timeZone;
        expect(isValidTimeZone(zone)).toBe(true);
        if (isValidTimeZone(a)) expect(zone).toBe(a);
      }),
    );
  });
});

describe('time zone helpers', () => {
  it('validates IANA names', () => {
    expect(isValidTimeZone('Europe/Istanbul')).toBe(true);
    expect(isValidTimeZone('UTC')).toBe(true);
    expect(isValidTimeZone('Europe/Nowhere')).toBe(false);
    expect(isValidTimeZone('')).toBe(false);
    expect(isValidTimeZone(null)).toBe(false);
    expect(isValidTimeZone('x'.repeat(65))).toBe(false);
  });

  it('picks the first usable candidate', () => {
    expect(resolveTimeZone(undefined, 'bad', 'Asia/Tokyo', 'UTC')).toBe('Asia/Tokyo');
    expect(resolveTimeZone()).toBe('UTC');
  });

  it('round-trips the time zone cookie and clears it for null / invalid zones', () => {
    const cookie = timeZoneCookie('America/Argentina/Buenos_Aires');
    const value = /^nx_tz=([^;]*)/.exec(cookie)![1];
    expect(parseTimeZoneCookie(value)).toBe('America/Argentina/Buenos_Aires');
    expect(timeZoneCookie(null)).toMatch(/^nx_tz=; .*max-age=0/);
    expect(timeZoneCookie('Mars/Olympus')).toMatch(/max-age=0/);
    expect(parseTimeZoneCookie('%E0%A4%A')).toBeUndefined();
    expect(parseTimeZoneCookie('Mars%2FOlympus')).toBeUndefined();
    expect(parseTimeZoneCookie(undefined)).toBeUndefined();
  });
});

describe('OAuth sign-up defaults', () => {
  it('passes the browser language and time zone to the OAuth start route', () => {
    const url = new URL(oauthStartUrl('dev', '/acme/inbox', 'tr', 'Asia/Tokyo'), 'http://x');
    expect(url.pathname).toBe('/api/v1/auth/oauth/dev/start');
    expect(Object.fromEntries(url.searchParams)).toEqual({
      redirectTo: '/acme/inbox',
      locale: 'tr',
      timezone: 'Asia/Tokyo',
    });
  });
});
