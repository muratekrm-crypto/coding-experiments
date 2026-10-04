import { expect, test, type Page } from '@playwright/test';
import { acceptInvite, api, createOrg, invite, register, uniqueEmail } from '../helpers';

/**
 * Two people in different time zones look at the same work at the same instant:
 * 2026-03-10T20:00Z is Tuesday 10 March, 13:00 in Los Angeles and already Wednesday 11 March,
 * 05:00 in Tokyo. Calendar dates (due dates) must never shift between them, while "today" (the
 * calendar's current day, overdue) follows each viewer's own time zone, as set in their profile.
 */

const NOW = new Date('2026-03-10T20:00:00Z');
const LA = 'America/Los_Angeles';
const TOKYO = 'Asia/Tokyo';

let a: Page; // Los Angeles
let b: Page; // Tokyo
let slug: string;
let orgId: string;
let teamKey: string;
let dueTomorrowLA: { id: string; identifier: string };
let dueTodayLA: { id: string; identifier: string };

test.describe.serial('time zones', () => {
  test.setTimeout(240_000);

  test.beforeAll(async ({ browser, request }) => {
    a = await (await browser.newContext({ timezoneId: LA, locale: 'en-US' })).newPage();
    await register(a, { name: 'Lane Angeles', email: uniqueEmail('tz-la') });
    slug = await createOrg(a, `Time Zones ${Date.now()}`);
    const emailB = uniqueEmail('tz-tokyo');
    await invite(a, slug, emailB);
    b = await acceptInvite(browser, request, slug, emailB, 'Toki Yo', {
      timezoneId: TOKYO,
      locale: 'en-US',
    });
    await api(a, 'PATCH', '/api/v1/account/profile', { timezone: LA, locale: 'en' });
    await api(b, 'PATCH', '/api/v1/account/profile', { timezone: TOKYO, locale: 'en' });

    const me = await api<{ memberships: Array<{ organizationId: string; slug: string }> }>(
      a,
      'GET',
      '/api/v1/auth/me',
    );
    orgId = me.memberships.find((m) => m.slug === slug)!.organizationId;
    const teams = await api<{ data: Array<{ id: string; key: string }> }>(
      a,
      'GET',
      `/api/v1/orgs/${orgId}/teams`,
    );
    teamKey = teams.data[0]!.key;
    const create = (title: string, dueDate: string) =>
      api<{ data: { id: string; identifier: string } }>(a, 'POST', `/api/v1/orgs/${orgId}/issues`, {
        teamId: teams.data[0]!.id,
        title,
        dueDate,
      }).then((r) => r.data);
    dueTomorrowLA = await create('Due on the 11th', '2026-03-11');
    dueTodayLA = await create('Due on the 10th', '2026-03-10');

    // Freeze both browsers at the same instant (the server keeps real time).
    await a.context().clock.setFixedTime(NOW);
    await b.context().clock.setFixedTime(NOW);
  });

  test.afterAll(async () => {
    await a.context().close();
    await b.context().close();
  });

  test('"today" in the calendar is each viewer\'s own day; due dates stay on their day', async () => {
    for (const [page, today] of [
      [a, '2026-03-10'],
      [b, '2026-03-11'],
    ] as const) {
      await page.goto(`/${slug}/calendar?date=2026-03-10&mode=month`);
      await expect(page.getByRole('heading', { level: 1, name: 'Calendar' })).toBeVisible({
        timeout: 30_000,
      });
      await expect(page.locator('[role="gridcell"][aria-current="date"]')).toHaveAttribute(
        'data-date',
        today,
      );
      // The chips sit on their calendar date for both people.
      for (const [issue, date] of [
        [dueTomorrowLA, '2026-03-11'],
        [dueTodayLA, '2026-03-10'],
      ] as const) {
        await expect(
          page.locator(`[data-chip="${issue.id}"]`).locator('xpath=ancestor::*[@data-date][1]'),
        ).toHaveAttribute('data-date', date);
      }
    }
  });

  test('both see the same due date on the issue page', async () => {
    const shown: string[] = [];
    for (const page of [a, b]) {
      await page.goto(`/${slug}/issue/${dueTomorrowLA.identifier}`);
      await expect(page.getByRole('heading', { level: 1, name: 'Due on the 11th' })).toBeAttached({
        timeout: 30_000,
      });
      const due = page.getByRole('button', { name: /^Due date/ });
      await expect(due).toBeVisible();
      shown.push((await due.innerText()).trim());
    }
    expect(shown[0]).toMatch(/Mar(ch)? 11/);
    expect(shown[1]).toBe(shown[0]);
  });

  test('an issue due on the 10th is overdue in Tokyo, not yet in Los Angeles', async () => {
    const card = (page: Page) => page.getByRole('button', { name: /Due on the 10th/ });
    await a.goto(`/${slug}/team/${teamKey}/board`);
    await expect(card(a)).toBeVisible({ timeout: 30_000 });
    await expect(card(a)).not.toContainText('Overdue');
    await b.goto(`/${slug}/team/${teamKey}/board`);
    await expect(card(b)).toBeVisible({ timeout: 30_000 });
    await expect(card(b)).toContainText('Overdue');
  });
});
