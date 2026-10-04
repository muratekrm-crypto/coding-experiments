import { expect, test, type Page } from '@playwright/test';
import {
  PASSWORD,
  createOrg,
  expectAccessible,
  latestEmail,
  linkFrom,
  register,
  trackProblems,
  uniqueEmail,
} from '../helpers';

/** JSON request as the page's signed-in user (shares its cookies; sends the CSRF header). */
async function api<T>(
  page: Page,
  method: 'GET' | 'POST',
  path: string,
  body?: unknown,
): Promise<T> {
  const headers: Record<string, string> = {};
  if (method !== 'GET') {
    const csrf = await page.request.get('/api/v1/auth/csrf');
    headers['x-csrf-token'] = ((await csrf.json()) as { csrfToken: string }).csrfToken;
  }
  const res = await page.request.fetch(path, {
    method,
    headers,
    ...(body !== undefined ? { data: body } : {}),
  });
  expect(res.ok(), `${method} ${path} → ${res.status()} ${await res.text()}`).toBe(true);
  return (await res.json()) as T;
}

test.describe('inbox, search and dashboards', () => {
  test('assignment notification arrives live; search finds it; dashboard layout persists', async ({
    browser,
    request,
  }) => {
    test.setTimeout(180_000);
    const ownerEmail = uniqueEmail('inbox-owner');
    const memberEmail = uniqueEmail('inbox-member');

    // --- User A creates an organization and invites user B (REST), B accepts by email link.
    // Separate contexts (= separate sessions); axe needs pages from browser.newContext().
    const contextA = await browser.newContext();
    const a = await contextA.newPage();
    const aProblems = trackProblems(a, [/WebSocket/, /status of 40[134]/]);
    await register(a, { name: 'Ada Owner', email: ownerEmail });
    const slug = await createOrg(a, `Inbox Org ${Date.now()}`);
    const me = await api<{ memberships: Array<{ organizationId: string; slug: string }> }>(
      a,
      'GET',
      '/api/v1/auth/me',
    );
    const orgId = me.memberships.find((m) => m.slug === slug)!.organizationId;
    await api(a, 'POST', `/api/v1/orgs/${orgId}/invitations`, {
      email: memberEmail,
      role: 'member',
    });

    const mail = await latestEmail(request, memberEmail, 'invitation');
    const contextB = await browser.newContext();
    const b = await contextB.newPage();
    // 410: the invite page re-checks its (now consumed) invitation after accepting it.
    const bProblems = trackProblems(b, [/WebSocket/, /status of 40[134]/, /status of 410/]);
    await b.goto(linkFrom(mail.text, '/invite'));
    await b.getByRole('link', { name: 'Create account' }).click();
    await b.getByLabel('Full name').fill('Bea Member');
    await b.getByLabel('Password').fill(PASSWORD);
    await b.getByRole('button', { name: 'Create account' }).click();
    await b.waitForURL(/\/invite\?token=/);
    await b.getByRole('button', { name: 'Continue' }).click();
    await b.waitForURL(new RegExp(`/${slug}/`));

    // --- B watches the inbox; A assigns B an issue through the API.
    await b.goto(`/${slug}/inbox`);
    await expect(b.getByRole('heading', { level: 1, name: 'Inbox' })).toBeVisible();
    await expect(b.getByRole('heading', { name: 'You’re all caught up' })).toBeVisible();
    await expectAccessible(b);

    const members = await api<{ data: Array<{ userId: string; email: string | null }> }>(
      a,
      'GET',
      `/api/v1/orgs/${orgId}/members?limit=100`,
    );
    const bId = members.data.find((m) => m.email === memberEmail)!.userId;
    const teams = await api<{ data: Array<{ id: string }> }>(
      a,
      'GET',
      `/api/v1/orgs/${orgId}/teams`,
    );
    const word = `Quokka${Date.now().toString(36)}`;
    const title = `${word} migration plan`;
    const issue = await api<{ data: { identifier: string } }>(
      a,
      'POST',
      `/api/v1/orgs/${orgId}/issues`,
      {
        teamId: teams.data[0]!.id,
        title,
        assigneeId: bId,
      },
    );
    const identifier = issue.data.identifier;

    // Live: no reload. The row, the sidebar badge, the document title and the live region update.
    const row = b.getByRole('link', { name: new RegExp(`${identifier} ${word}`) });
    await expect(row).toBeVisible({ timeout: 30_000 });
    await expect(row).toContainText('Ada Owner assigned you');
    await expect(row).toContainText('Unread');
    await expect(
      b.getByRole('link', { name: 'Inbox 1 unread notification' }).first(),
    ).toBeVisible();
    await expect(b).toHaveTitle(/^\(1\) Inbox/);
    await expect(
      b.getByText(`New notification: Ada Owner assigned you — ${identifier} ${title}`),
    ).toBeAttached();

    // Open → preview pane (wide screen) and marked read.
    await row.click();
    const preview = b.getByRole('region', { name: 'Notification details' });
    await expect(preview.getByRole('heading', { name: new RegExp(title) })).toBeVisible();
    await expect(row).not.toContainText('Unread');
    await expect(b.getByRole('link', { name: 'Inbox', exact: true }).first()).toBeVisible();
    await expect(preview.getByRole('link', { name: 'Open' })).toHaveAttribute(
      'href',
      `/${slug}/issue/${identifier}`,
    );

    // u toggles read state back and forth; e archives the focused row.
    await row.focus();
    await b.keyboard.press('u');
    await expect(row).toContainText('Unread');
    await b.keyboard.press('u');
    await expect(row).not.toContainText('Unread');
    await b.keyboard.press('e');
    await expect(row).toBeHidden();
    await b.getByRole('button', { name: 'Archived' }).click();
    await expect(b).toHaveURL(/filter=archived/);
    await expect(b.getByRole('link', { name: new RegExp(`${identifier} ${word}`) })).toBeVisible();
    await expectAccessible(b);

    // --- Search: by identifier and by a word, with highlighted results; then Cmd+K.
    await b.goto(`/${slug}/search?q=${identifier}`);
    const results = b.getByRole('region', { name: 'Search results' });
    await expect(results.getByRole('link', { name: new RegExp(identifier) }).first()).toBeVisible();
    await b.getByLabel('Search the workspace').fill(word.toLowerCase());
    await expect(b).toHaveURL(new RegExp(`q=${word.toLowerCase()}`));
    const hit = results.getByRole('link', { name: new RegExp(title) });
    await expect(hit).toBeVisible();
    await expect(hit.locator('mark').first()).toHaveText(new RegExp(word, 'i'));
    await expectAccessible(b);
    await b.getByLabel('Search the workspace').press('ArrowDown');
    await expect(hit).toBeFocused();

    await b.keyboard.press('ControlOrMeta+k');
    const palette = b.getByRole('dialog');
    await b.keyboard.type(word);
    await expect(palette.getByRole('option', { name: new RegExp(title) })).toBeVisible();
    await expect(
      palette.getByRole('option', { name: `Search everywhere for “${word}”` }),
    ).toBeVisible();
    await b.keyboard.press('Escape');
    await expect(palette).toBeHidden();

    // --- Dashboards (A): create, add widgets, move one with the keyboard, save, reload.
    await a.goto(`/${slug}/dashboards`);
    await expect(a.getByRole('heading', { level: 1, name: 'Dashboards' })).toBeVisible();
    await a.getByRole('button', { name: 'New dashboard' }).first().click();
    const create = a.getByRole('dialog', { name: 'New dashboard' });
    await create.getByLabel('Name').fill('Team pulse');
    await create.getByRole('button', { name: 'Create' }).click();
    await a.waitForURL(/\/dashboards\/[0-9a-f-]+\?edit=1/);

    async function addWidget(type: string) {
      await a.getByRole('button', { name: 'Add widget' }).first().click();
      const dialog = a.getByRole('dialog', { name: 'Add widget' });
      await dialog.getByLabel('Widget type').click();
      await a.getByRole('option', { name: type }).click();
      await dialog.getByRole('button', { name: 'Add widget' }).click();
      await expect(dialog).toBeHidden();
    }
    await addWidget('Issue count');
    await addWidget('Throughput');
    const throughput = a.getByRole('region', { name: 'Throughput' });
    await expect(throughput).toHaveAttribute('data-layout', '4,0,8,4');

    const handle = a.getByRole('button', { name: 'Move Throughput', exact: true });
    await handle.focus();
    await a.keyboard.press('ArrowLeft');
    await expect(throughput).toHaveAttribute('data-layout', '3,0,8,4');
    await expect(a.getByText('Throughput moved to column 4, row 1.')).toBeAttached();
    await expect(handle).toBeFocused();
    await a.getByRole('button', { name: 'Save layout' }).click();
    await expect(a.getByText('Dashboard saved')).toBeVisible();

    await a.reload();
    await expect(a.getByRole('heading', { level: 1, name: 'Team pulse' })).toBeVisible();
    await expect(a.getByRole('region', { name: 'Throughput' })).toHaveAttribute(
      'data-layout',
      '3,0,8,4',
    );
    await expect(a.getByRole('region', { name: /^Issue count/ })).toHaveAttribute(
      'data-layout',
      '0,4,4,4',
    );
    await expect(a.getByRole('button', { name: 'Show table' })).toBeVisible();
    await expectAccessible(a);
    // The chart's data table view: a keyboard-reachable, labelled scroll region.
    await a.getByRole('button', { name: 'Show table' }).click();
    await expect(a.getByRole('table', { name: 'Throughput' })).toBeVisible();
    await expectAccessible(a);

    aProblems.assertClean();
    bProblems.assertClean();
    await contextA.close();
    await contextB.close();
  });

  test('people profile and unknown person', async ({ page }) => {
    await register(page, { name: 'Pat Profile', email: uniqueEmail('people') });
    const slug = await createOrg(page, `People Org ${Date.now()}`);
    const me = await page.request.get('/api/v1/auth/me');
    const userId = ((await me.json()) as { user: { id: string } }).user.id;
    await page.goto(`/${slug}/people/${userId}`);
    await expect(page.getByRole('heading', { level: 1, name: 'Pat Profile' })).toBeVisible();
    await expect(page.getByRole('main').getByText('Owner', { exact: true })).toBeVisible();
    await expect(
      page.getByRole('main').getByRole('heading', { name: 'Teams', exact: true }),
    ).toBeVisible();
    await expectAccessible(page);
    await page.goto(`/${slug}/people/00000000-0000-4000-8000-000000000000`);
    await expect(page.getByRole('heading', { level: 1, name: 'Person not found' })).toBeVisible();
  });
});
