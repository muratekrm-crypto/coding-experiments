import { expect, test, type APIRequestContext, type Browser, type Page } from '@playwright/test';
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
  method: 'GET' | 'POST' | 'PATCH',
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

/** Accept an emailed invitation in a fresh browser context (= a separate session). */
async function acceptInvite(
  browser: Browser,
  request: APIRequestContext,
  email: string,
  name: string,
  slug: string,
): Promise<Page> {
  const mail = await latestEmail(request, email, 'invitation');
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto(linkFrom(mail.text, '/invite'));
  await page.getByRole('link', { name: 'Create account' }).click();
  await page.getByLabel('Full name').fill(name);
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Create account' }).click();
  await page.waitForURL(/\/invite\?token=/);
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.waitForURL(new RegExp(`/${slug}/`));
  return page;
}

interface Issue {
  id: string;
  identifier: string;
  assignee: { id: string } | null;
  priority: number;
}

test.describe('automations', () => {
  test('admin builds, dry-runs and saves a rule; the worker runs it; members can only read it', async ({
    browser,
    request,
  }) => {
    test.setTimeout(240_000);
    const ownerEmail = uniqueEmail('auto-owner');
    const adminEmail = uniqueEmail('auto-admin');
    const memberEmail = uniqueEmail('auto-member');

    // --- The owner creates the organization (and leads its default team) and invites people.
    const ownerContext = await browser.newContext();
    const owner = await ownerContext.newPage();
    await register(owner, { name: 'Olga Owner', email: ownerEmail });
    const slug = await createOrg(owner, `Automation Org ${Date.now()}`);
    const me = await api<{
      user: { id: string };
      memberships: Array<{ organizationId: string; slug: string }>;
    }>(owner, 'GET', '/api/v1/auth/me');
    const orgId = me.memberships.find((m) => m.slug === slug)!.organizationId;
    const ownerId = me.user.id;
    const base = `/api/v1/orgs/${orgId}`;
    await api(owner, 'POST', `${base}/invitations`, { email: adminEmail, role: 'admin' });
    await api(owner, 'POST', `${base}/invitations`, { email: memberEmail, role: 'member' });
    const teams = await api<{ data: Array<{ id: string; name: string; key: string }> }>(
      owner,
      'GET',
      `${base}/teams`,
    );
    const team = teams.data[0]!;
    // One urgent issue to dry-run against, one normal issue the rule will really act on.
    const urgent = await api<{ data: Issue }>(owner, 'POST', `${base}/issues`, {
      teamId: team.id,
      title: 'Checkout crashes on submit',
      priority: 1,
    });
    const normal = await api<{ data: Issue }>(owner, 'POST', `${base}/issues`, {
      teamId: team.id,
      title: 'Login button misaligned',
      priority: 3,
    });
    expect(normal.data.assignee).toBeNull();

    const admin = await acceptInvite(browser, request, adminEmail, 'Ada Admin', slug);
    const adminProblems = trackProblems(admin, [/WebSocket/, /status of 40[134]/]);
    const member = await acceptInvite(browser, request, memberEmail, 'Mo Member', slug);

    // --- Admin: empty list with templates, then the rule builder.
    await admin.goto(`/${slug}/automations`);
    await expect(admin.getByRole('heading', { level: 1, name: 'Automations' })).toBeVisible();
    await expect(admin.getByRole('heading', { name: 'No automations yet' })).toBeVisible();
    await expect(
      admin.getByRole('link', { name: 'Assign urgent issues to the team lead' }),
    ).toBeVisible();
    await expectAccessible(admin);

    await admin.getByRole('link', { name: 'New automation' }).first().click();
    await admin.waitForURL(`**/${slug}/automations/new`);
    await expect(admin.getByRole('heading', { level: 1, name: 'New automation' })).toBeVisible();
    const name = 'Escalate urgent issues';
    await admin.getByRole('textbox', { name: 'Name' }).fill(name);
    await admin.getByLabel('Scope').selectOption({ label: `${team.name} (${team.key})` });
    await admin.getByLabel('Trigger').selectOption({ label: 'An issue is updated' });

    await admin.getByRole('button', { name: 'Add condition' }).click();
    await expect(admin.getByLabel('Condition 1 Field')).toBeFocused();
    await admin.getByLabel('Condition 1 Field').selectOption({ label: 'Priority' });
    await admin.getByLabel('Condition 1 Operator').selectOption({ label: 'changed to' });
    // Saving with a missing value: the error is announced and focus goes to the field.
    await admin.getByRole('button', { name: 'Create automation' }).click();
    await expect(
      admin.getByRole('alert').filter({ hasText: 'The rule has 1 problem' }),
    ).toBeVisible();
    await expect(admin.getByLabel('Condition 1 Value')).toBeFocused();
    await expect(admin.getByLabel('Condition 1 Value')).toHaveAttribute('aria-invalid', 'true');
    await admin.getByLabel('Condition 1 Value').selectOption({ label: 'Urgent' });

    await admin.getByLabel('Action 1 Action').selectOption({ label: 'Assign' });
    await expect(admin.getByLabel('Action 1 Assign to')).toHaveValue('team_lead');
    await admin.getByRole('button', { name: 'Add action' }).click();
    await expect(admin.getByLabel('Action 2 Action')).toBeFocused();
    await admin.getByLabel('Action 2 Action').selectOption({ label: 'Add comment' });
    await admin
      .getByRole('textbox', { name: 'Action 2 Comment' })
      .fill('Escalated: urgent issues go to the team lead');
    await expect(admin.getByTestId('rule-summary')).toHaveText(
      'When an issue is updated, if priority changed to Urgent: assign to the team lead and add comment “Escalated: urgent issues go to the team lead”.',
    );
    await expectAccessible(admin);

    await admin.getByRole('button', { name: 'Create automation' }).click();
    await admin.waitForURL(/\/automations\/[0-9a-f-]{36}$/);
    const automationId = admin.url().split('/').pop()!;
    await expect(admin.getByRole('heading', { level: 1, name })).toBeVisible();
    await expect(admin.getByRole('switch', { name: `Enable ${name}` })).toBeChecked();

    // --- Dry run against the urgent issue, as if it had just become urgent.
    await admin.getByRole('tab', { name: 'Test' }).click();
    await expect(admin.getByText('No changes are made', { exact: false })).toBeVisible();
    await admin.getByRole('textbox', { name: 'Issue' }).fill(urgent.data.identifier.toLowerCase());
    await admin.getByLabel('Previous priority').selectOption({ label: 'Low' });
    await admin.getByRole('button', { name: 'Run dry run' }).click();
    const result = admin.getByRole('region', { name: 'Result' });
    await expect(result.getByText('Would run', { exact: true })).toBeVisible();
    await expect(result.getByRole('row', { name: /Priority changed to Urgent/ })).toContainText(
      'Matches',
    );
    const simulated = result.getByRole('listitem');
    await expect(simulated.nth(0)).toContainText('Assign to the team lead');
    await expect(simulated.nth(0)).toContainText('Would succeed');
    await expect(simulated.nth(0)).toContainText('Assignee: Olga Owner');
    await expect(simulated.nth(1)).toContainText('Would succeed');
    await expectAccessible(admin);
    // Nothing changed.
    const unchanged = await api<{ data: Issue }>(
      owner,
      'GET',
      `${base}/issues/${urgent.data.identifier}`,
    );
    expect(unchanged.data.assignee).toBeNull();

    // --- Save an edit (optimistic concurrency with the rule's version).
    await admin.getByRole('tab', { name: 'Rule' }).click();
    await admin
      .getByRole('textbox', { name: 'Description' })
      .fill('Urgent issues need an owner right away.');
    await expect(admin.getByText('Unsaved changes')).toBeVisible();
    await admin.getByRole('button', { name: 'Save changes' }).click();
    await expect(admin.getByText('Automation saved')).toBeVisible();
    await expect(admin.getByText('Unsaved changes')).toBeHidden();

    // --- A real change through the REST API; the worker executes the rule.
    await api(owner, 'PATCH', `${base}/issues/${normal.data.identifier}`, { priority: 1 });
    await expect
      .poll(
        async () =>
          (await api<{ data: Issue }>(owner, 'GET', `${base}/issues/${normal.data.identifier}`))
            .data.assignee?.id ?? null,
        { timeout: 45_000 },
      )
      .toBe(ownerId);
    const comments = await api<{ data: Array<{ bodyText: string; author: unknown }> }>(
      owner,
      'GET',
      `${base}/issues/${normal.data.identifier}/comments`,
    );
    expect(comments.data).toContainEqual(
      expect.objectContaining({
        bodyText: 'Escalated: urgent issues go to the team lead',
        author: null,
      }),
    );

    // --- The run shows up in the history (no realtime: refresh).
    await admin.getByRole('tab', { name: 'Run history' }).click();
    await expect(admin).toHaveURL(/tab=history/);
    const runLink = admin.getByRole('link', {
      name: `${normal.data.identifier} Login button misaligned`,
    });
    await expect(async () => {
      await admin.getByRole('button', { name: 'Refresh' }).click();
      await expect(runLink).toBeVisible({ timeout: 2_000 });
    }).toPass({ timeout: 30_000 });
    const row = admin.getByRole('row').filter({ has: runLink });
    await expect(row).toContainText('Succeeded');
    await expect(row).toContainText('2 done · 0 failed');
    await expect(runLink).toHaveAttribute('href', `/${slug}/issue/${normal.data.identifier}`);
    await row.getByRole('button', { name: /Show actions of the run/ }).click();
    const outcomes = admin.getByRole('row').filter({ hasText: '2.Add comment' });
    await expect(outcomes).toContainText('1.AssignSucceeded');
    await expect(outcomes).toContainText('2.Add commentSucceeded');
    await admin.getByLabel('Status').selectOption({ label: 'Failed' });
    await expect(admin).toHaveURL(/status=failed/);
    await expect(admin.getByText('No runs with this status.')).toBeVisible();
    await admin.getByLabel('Status').selectOption({ label: 'Succeeded' });
    await expect(runLink).toBeVisible();
    await expectAccessible(admin);

    // --- Disable (optimistic toggle) and check the server state.
    const toggle = admin.getByRole('switch', { name: `Enable ${name}` });
    await toggle.click();
    await expect(toggle).not.toBeChecked();
    await expect(admin.getByText(`“${name}” disabled`)).toBeVisible();
    const saved = await api<{ data: { enabled: boolean; runCount: number } }>(
      owner,
      'GET',
      `${base}/automations/${automationId}`,
    );
    expect(saved.data).toMatchObject({ enabled: false, runCount: 1 });
    await admin.goto(`/${slug}/automations?enabled=false`);
    await expect(admin.getByRole('link', { name })).toBeVisible();
    await expect(admin.getByRole('switch', { name: `Enable ${name}` })).not.toBeChecked();
    await expectAccessible(admin);
    adminProblems.assertClean();

    // --- A member sees the rule read-only.
    await member.goto(`/${slug}/automations`);
    await expect(member.getByRole('link', { name })).toBeVisible();
    await expect(member.getByRole('switch')).toHaveCount(0);
    await expect(member.getByRole('link', { name: 'New automation' })).toHaveCount(0);
    await member.getByRole('link', { name }).click();
    await expect(member.getByRole('heading', { level: 1, name })).toBeVisible();
    await expect(
      member.getByRole('note').filter({ hasText: 'You can view this rule' }),
    ).toBeVisible();
    await expect(member.getByTestId('rule-summary')).toContainText('assign to the team lead');
    await expect(member.getByRole('tab', { name: 'Test' })).toHaveCount(0);
    await expect(member.getByRole('button', { name: 'Save changes' })).toHaveCount(0);
    await expect(member.getByRole('button', { name: 'Delete' })).toHaveCount(0);
    await expectAccessible(member);
    await member.getByRole('tab', { name: 'Run history' }).click();
    await expect(
      member.getByRole('link', { name: `${normal.data.identifier} Login button misaligned` }),
    ).toBeVisible();
  });
});
