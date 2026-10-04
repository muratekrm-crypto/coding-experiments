import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import {
  acceptInvite,
  api,
  createOrg,
  invite,
  login,
  register,
  trackProblems,
  uniqueEmail,
} from '../helpers';

/**
 * Bug hunt round 4: state synchronization between browser tabs and between people. Owner A and
 * member B work in one organization, each in their own browser context (B sometimes with a
 * second tab or a second device). Every scenario changes something "elsewhere" (A's API calls,
 * B's other tab) and asserts that the open page catches up without a reload: deleted and
 * archived content, permission changes (role, space membership, removal from the
 * organization), reference data renamed elsewhere, a rejected optimistic change, and a session
 * ended from another device.
 */

const ALLOWED_CONSOLE = [/WebSocket/, /status of 40[134]/, /status of 422/];
const LIVE = { timeout: 15_000 };

interface Ctx {
  slug: string;
  orgId: string;
  teamId: string;
}

let ctx: Ctx;
let a: Page;
let b: Page;
let emailB: string;

async function createIssue(title: string, extra: Record<string, unknown> = {}) {
  const res = await api<{ data: { id: string; identifier: string; title: string } }>(
    a,
    'POST',
    `/api/v1/orgs/${ctx.orgId}/issues`,
    { teamId: ctx.teamId, title, ...extra },
  );
  return res.data;
}

async function openIssue(page: Page, identifier: string, title: string) {
  await page.goto(`/${ctx.slug}/issue/${identifier}`);
  await expect(page.getByRole('heading', { level: 1, name: title })).toBeAttached({
    timeout: 30_000,
  });
}

async function memberIdOf(email: string): Promise<string> {
  const res = await api<{ data: Array<{ userId: string; email: string }> }>(
    a,
    'GET',
    `/api/v1/orgs/${ctx.orgId}/members?q=${encodeURIComponent(email)}`,
  );
  return res.data.find((m) => m.email === email)!.userId;
}

test.describe('state synchronization (bug hunt round 4)', () => {
  // Independent scenarios: a failure restarts the worker and beforeAll builds a fresh org.
  test.describe.configure({ mode: 'default' });
  test.setTimeout(180_000);

  test.beforeAll(async ({ browser, request }) => {
    const context = await browser.newContext();
    a = await context.newPage();
    await register(a, { name: 'Avery Owner', email: uniqueEmail('sync-a') });
    const slug = await createOrg(a, `Sync Org ${Date.now()}`);
    emailB = uniqueEmail('sync-b');
    await invite(a, slug, emailB);
    b = await acceptInvite(browser, request, slug, emailB, 'Blake Member');
    const me = await api<{ memberships: Array<{ organizationId: string; slug: string }> }>(
      a,
      'GET',
      '/api/v1/auth/me',
    );
    const orgId = me.memberships.find((m) => m.slug === slug)!.organizationId;
    const teams = await api<{ data: Array<{ id: string }> }>(
      a,
      'GET',
      `/api/v1/orgs/${orgId}/teams`,
    );
    ctx = { slug, orgId, teamId: teams.data[0]!.id };
  });

  test.afterAll(async () => {
    await a.context().close();
    await b.context().close();
  });

  test('an issue deleted by someone else tells the person viewing it', async () => {
    const { assertClean } = trackProblems(b, ALLOWED_CONSOLE);
    const issue = await createIssue('Doomed issue');
    await openIssue(b, issue.identifier, 'Doomed issue');
    await api(a, 'DELETE', `/api/v1/orgs/${ctx.orgId}/issues/${issue.id}`);
    await expect(b.getByText('This issue was deleted.')).toBeVisible(LIVE);
    assertClean();
  });

  test('archiving in one tab removes the issue from the list in another tab', async () => {
    const issue = await createIssue('Archived elsewhere');
    const tab2 = await b.context().newPage();
    try {
      await b.goto(`/${ctx.slug}/my-issues`);
      await tab2.goto(`/${ctx.slug}/issue/${issue.identifier}`);
      // The team list in tab 1.
      const teamKey = issue.identifier.split('-')[0]!;
      await b.goto(`/${ctx.slug}/team/${teamKey}`);
      await expect(b.getByRole('link', { name: /Archived elsewhere/ })).toBeVisible(LIVE);
      await api(tab2, 'POST', `/api/v1/orgs/${ctx.orgId}/issues/${issue.id}/archive`);
      await expect(b.getByRole('link', { name: /Archived elsewhere/ })).toHaveCount(0, LIVE);
    } finally {
      await tab2.close();
    }
  });

  test('a role change applies to the open page without a reload', async () => {
    const issue = await createIssue('Permission probe');
    await openIssue(b, issue.identifier, 'Permission probe');
    const title = b.getByRole('textbox', { name: 'Issue title' });
    await expect(title).toBeVisible();
    const userId = await memberIdOf(emailB);

    await api(a, 'PATCH', `/api/v1/orgs/${ctx.orgId}/members/${userId}`, { role: 'viewer' });
    await expect(title).toHaveCount(0, LIVE);
    await expect(b.getByRole('heading', { level: 1, name: 'Permission probe' })).toBeVisible();

    await api(a, 'PATCH', `/api/v1/orgs/${ctx.orgId}/members/${userId}`, { role: 'member' });
    await expect(title).toBeVisible(LIVE);
  });

  test('losing access to a private space closes the open page', async () => {
    const userId = await memberIdOf(emailB);
    const space = await api<{ data: { id: string } }>(
      a,
      'POST',
      `/api/v1/orgs/${ctx.orgId}/spaces`,
      {
        name: `Private ${Date.now()}`,
        visibility: 'private',
      },
    );
    await api(a, 'POST', `/api/v1/orgs/${ctx.orgId}/spaces/${space.data.id}/members`, {
      userId,
      role: 'member',
    });
    const page = await api<{ data: { id: string } }>(
      a,
      'POST',
      `/api/v1/orgs/${ctx.orgId}/spaces/${space.data.id}/documents`,
      { title: 'Salary bands' },
    );
    await b.goto(`/${ctx.slug}/docs/${page.data.id}`);
    await expect(b.getByRole('heading', { level: 1, name: 'Salary bands' })).toBeVisible(LIVE);

    await api(a, 'DELETE', `/api/v1/orgs/${ctx.orgId}/spaces/${space.data.id}/members/${userId}`);
    await expect(b.getByRole('heading', { level: 1, name: 'Salary bands' })).toHaveCount(0, LIVE);
  });

  test('a label renamed elsewhere is renamed on the open page', async () => {
    const label = await api<{ data: { id: string } }>(
      a,
      'POST',
      `/api/v1/orgs/${ctx.orgId}/labels`,
      {
        name: 'needs-triage',
        color: '#d97706',
      },
    );
    const issue = await createIssue('Labelled issue', { labelIds: [label.data.id] });
    await openIssue(b, issue.identifier, 'Labelled issue');
    await expect(b.getByText('needs-triage').first()).toBeVisible();
    await api(a, 'PATCH', `/api/v1/orgs/${ctx.orgId}/labels/${label.data.id}`, {
      name: 'triaged',
    });
    await expect(b.getByText('triaged', { exact: true }).first()).toBeVisible(LIVE);
    await expect(b.getByText('needs-triage')).toHaveCount(0);
  });

  test('a rejected optimistic change rolls back with an explanation', async () => {
    const issue = await createIssue('Optimistic probe', { priority: 3 });
    await openIssue(b, issue.identifier, 'Optimistic probe');
    // The server refuses the next write (as it would for a team archived a moment ago).
    await b.route(`**/api/v1/orgs/${ctx.orgId}/issues/${issue.id}`, async (route) => {
      if (route.request().method() !== 'PATCH') return route.fallback();
      await route.fulfill({
        status: 422,
        contentType: 'application/json',
        body: JSON.stringify({
          error: {
            code: 'unprocessable',
            message: 'Team is archived',
            status: 422,
            requestId: 'e2e',
            details: { reason: 'archived' },
          },
        }),
      });
    });
    try {
      const priority = b.getByRole('button', { name: /^Priority/ });
      await expect(priority).toContainText('Medium');
      await priority.click();
      await b.getByRole('option', { name: 'Urgent' }).click();
      await expect(b.getByText(/Team is archived/)).toBeVisible(LIVE);
      await expect(priority).toContainText('Medium');
    } finally {
      await b.unroute(`**/api/v1/orgs/${ctx.orgId}/issues/${issue.id}`);
    }
  });

  test('"sign out other devices" ends the session on the other device', async ({ browser }) => {
    let device2: BrowserContext | undefined;
    try {
      device2 = await browser.newContext();
      const other = await device2.newPage();
      await login(other, emailB);
      await other.waitForURL(new RegExp(`/${ctx.slug}/`));
      await other.goto(`/${ctx.slug}/my-issues`);
      await expect(other.getByRole('heading', { level: 1 })).toBeVisible(LIVE);
      await api(b, 'POST', '/api/v1/account/sessions/revoke-others');
      await other.waitForURL(/\/login/, LIVE);
      // The device that asked keeps working.
      await b.goto(`/${ctx.slug}/my-issues`);
      await expect(b.getByRole('heading', { level: 1 })).toBeVisible(LIVE);
    } finally {
      await device2?.close();
    }
  });

  test('removal from the organization closes it in the open tab', async () => {
    const issue = await createIssue('Last look');
    await openIssue(b, issue.identifier, 'Last look');
    const userId = await memberIdOf(emailB);
    await api(a, 'DELETE', `/api/v1/orgs/${ctx.orgId}/members/${userId}`);
    await expect(b.getByRole('heading', { level: 1, name: 'Not found' })).toBeVisible(LIVE);
    await expect(b.getByText('Last look')).toHaveCount(0);
  });
});
