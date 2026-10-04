import { expect, test, type Page } from '@playwright/test';
import { createOrg, expectAccessible, register, trackProblems, uniqueEmail } from '../helpers';

/**
 * Issues core: list (keyboard, bulk edit, URL filters), quick create, saved views, board
 * (keyboard + mouse moves persisted), calendar rescheduling, realtime between two tabs.
 * Only issue routes are visited (other features may not exist on this branch).
 */

interface Ctx {
  slug: string;
  orgId: string;
  teamId: string;
  teamKey: string;
  states: Array<{ id: string; name: string; type: string }>;
}

/** Same-origin API call from the page (session cookie + CSRF header, like the app). */
async function api<T>(page: Page, method: string, path: string, body?: unknown): Promise<T> {
  return page.evaluate(
    async ({ method, path, body }) => {
      const read = () =>
        document.cookie
          .split('; ')
          .find((c) => c.startsWith('nx_csrf='))
          ?.slice('nx_csrf='.length);
      let csrf = read();
      if (!csrf) {
        const r = await fetch('/api/v1/auth/csrf', { credentials: 'include' });
        csrf = ((await r.json()) as { csrfToken: string }).csrfToken;
      }
      const res = await fetch(path, {
        method,
        credentials: 'include',
        headers: {
          'content-type': 'application/json',
          'x-csrf-token': decodeURIComponent(csrf ?? ''),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      if (!res.ok) throw new Error(`${method} ${path} → ${res.status} ${await res.text()}`);
      return (res.status === 204 ? null : await res.json()) as T;
    },
    { method, path, body },
  );
}

async function setup(page: Page, label: string): Promise<Ctx> {
  await register(page, { name: `Issue ${label}`, email: uniqueEmail(label) });
  const slug = await createOrg(page, `Issues ${label} ${Date.now()}`);
  const me = await api<{ memberships: Array<{ organizationId: string; slug: string }> }>(
    page,
    'GET',
    '/api/v1/auth/me',
  );
  const orgId = me.memberships.find((m) => m.slug === slug)!.organizationId;
  const teams = await api<{ data: Array<{ id: string; key: string }> }>(
    page,
    'GET',
    `/api/v1/orgs/${orgId}/teams`,
  );
  const team = teams.data[0]!;
  const states = await api<{ data: Ctx['states'] }>(
    page,
    'GET',
    `/api/v1/orgs/${orgId}/teams/${team.id}/states`,
  );
  return { slug, orgId, teamId: team.id, teamKey: team.key, states: states.data };
}

async function createIssue(page: Page, ctx: Ctx, body: Record<string, unknown>) {
  const res = await api<{ data: { id: string; identifier: string } }>(
    page,
    'POST',
    `/api/v1/orgs/${ctx.orgId}/issues`,
    { teamId: ctx.teamId, ...body },
  );
  return res.data;
}

const stateOf = (ctx: Ctx, type: string) => ctx.states.find((s) => s.type === type)!;
const today = () => new Date().toISOString().slice(0, 10);

test.describe('issues core', () => {
  test('list: quick create, keyboard selection, bulk edit, URL filters, saved view', async ({
    page,
  }) => {
    const { assertClean } = trackProblems(page, [/WebSocket/, /status of 40[134]/]);
    const ctx = await setup(page, 'list');
    const todo = stateOf(ctx, 'unstarted');
    await createIssue(page, ctx, { title: 'Alpha task', stateId: todo.id, priority: 3 });
    await createIssue(page, ctx, { title: 'Beta task', stateId: todo.id, priority: 4 });

    await page.goto(`/${ctx.slug}/team/${ctx.teamKey}`);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByRole('link', { name: /Alpha task/ })).toBeVisible();

    // Sidebar "Your teams" links to the team views.
    const nav = page.getByRole('navigation', { name: 'Primary' }).first();
    await expect(nav.getByRole('heading', { name: 'Your teams' })).toBeVisible();
    await expect(nav.getByRole('link', { name: 'Board', exact: true })).toBeVisible();

    // Quick create with the "c" shortcut, a picker and Mod+Enter.
    await page.locator('main').click({ position: { x: 5, y: 5 } });
    await page.keyboard.press('c');
    const dialog = page.getByRole('dialog', { name: 'New issue' });
    await expect(dialog).toBeVisible();
    await dialog.getByLabel('Issue title').fill('Gamma urgent bug');
    await dialog.getByRole('button', { name: /^Priority:/ }).click();
    await page.getByRole('option', { name: 'Urgent' }).click();
    await expectAccessible(page);
    await dialog.getByLabel('Issue title').press('Control+Enter');
    await expect(dialog).toBeHidden();
    await expect(page.getByText(/-3 created/)).toBeVisible();
    await expect(page.getByRole('link', { name: /Gamma urgent bug/ })).toBeVisible();
    await expectAccessible(page);

    // Keyboard: J focuses the first row, X selects, Shift+J extends; bulk status change.
    await page.locator('main').click({ position: { x: 5, y: 5 } });
    await page.keyboard.press('j');
    await page.keyboard.press('x');
    await page.keyboard.press('Shift+J');
    const bar = page.getByRole('toolbar', { name: 'Bulk actions' });
    await expect(bar).toContainText('2 issues selected');
    await bar.getByRole('button', { name: 'Status' }).click();
    const picker = page.getByRole('dialog', { name: 'Change status…' });
    await picker.getByRole('option', { name: /In Progress/ }).click();
    await expect(page.getByText('Updated 2 issues').first()).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(bar).toBeHidden();

    // Filters live in the URL: back/forward work.
    await page.getByRole('button', { name: 'Filter' }).click();
    await page.getByRole('option', { name: 'Priority' }).click();
    await page.getByRole('option', { name: 'Urgent' }).click();
    await page.keyboard.press('Escape');
    await expect(page).toHaveURL(/priority=1/);
    await expect(page.getByRole('link', { name: /Gamma urgent bug/ })).toBeVisible();
    await expect(page.getByRole('link', { name: /Alpha task/ })).toHaveCount(0);
    await page.goBack();
    await expect(page.getByRole('link', { name: /Alpha task/ })).toBeVisible();
    await page.goForward();
    await expect(page.getByRole('link', { name: /Alpha task/ })).toHaveCount(0);

    // Save the filtered list as a view and open it.
    await page.getByRole('button', { name: 'Save as view' }).click();
    await page.getByRole('dialog').getByLabel('Name').fill('Urgent work');
    await page.getByRole('dialog').getByRole('button', { name: 'Save' }).click();
    await page.waitForURL(/\/views\//);
    await expect(page.getByRole('heading', { level: 1, name: 'Urgent work' })).toBeVisible();
    await expect(page.getByRole('link', { name: /Gamma urgent bug/ })).toBeVisible();
    await expect(page.getByRole('link', { name: /Alpha task/ })).toHaveCount(0);
    await expectAccessible(page);
    assertClean();
  });

  test('views saved on My issues are listed there and in the sidebar', async ({ page }) => {
    const { assertClean } = trackProblems(page, [/WebSocket/, /status of 40[134]/]);
    const ctx = await setup(page, 'views');
    const me = await page.evaluate(async () => {
      const res = await fetch('/api/v1/auth/me', { credentials: 'include' });
      return ((await res.json()) as { user: { id: string } }).user.id;
    });
    await createIssue(page, ctx, { title: 'Mine and urgent', priority: 1, assigneeId: me });
    await page.goto(`/${ctx.slug}/my-issues`);
    await expect(page.getByRole('link', { name: /Mine and urgent/ })).toBeVisible();

    await page.getByRole('button', { name: 'Save as view' }).click();
    await page.getByRole('dialog').getByLabel('Name').fill('My urgent work');
    await page.getByRole('dialog').getByRole('button', { name: 'Save' }).click();
    await page.waitForURL(/\/views\//);
    const viewUrl = new URL(page.url()).pathname;

    // Back on My issues, the "Views" menu lists it…
    await page.goto(`/${ctx.slug}/my-issues`);
    await page.getByRole('button', { name: /^Views|Saved views$/ }).click();
    const menuItem = page.getByRole('menuitem', { name: 'My urgent work' });
    await expect(menuItem).toHaveAttribute('href', viewUrl);
    await page.keyboard.press('Escape');

    // …and so does the sidebar, from any page.
    await page.goto(`/${ctx.slug}/team/${ctx.teamKey}`);
    const sidebar = page.getByRole('region', { name: 'Saved views' });
    await sidebar.getByRole('link', { name: 'My urgent work' }).click();
    await page.waitForURL(`**${viewUrl}`);
    await expect(page.getByRole('heading', { level: 1, name: 'My urgent work' })).toBeVisible();
    await expect(sidebar.getByRole('link', { name: 'My urgent work' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    await expectAccessible(page);
    assertClean();
  });

  test('board: keyboard and pointer moves are optimistic and persisted', async ({ page }) => {
    const { assertClean } = trackProblems(page, [/WebSocket/, /status of 40[134]/]);
    const ctx = await setup(page, 'board');
    const todo = stateOf(ctx, 'unstarted');
    const started = stateOf(ctx, 'started');
    const a = await createIssue(page, ctx, { title: 'Card A', stateId: todo.id });
    await createIssue(page, ctx, { title: 'Card B', stateId: todo.id });

    await page.goto(`/${ctx.slug}/team/${ctx.teamKey}/board`);
    const column = (name: string) =>
      page.getByRole('region', { name: new RegExp(`^${name}, \\d+ issues?$`) });
    const cardA = page.getByRole('button', { name: new RegExp(`^${a.identifier}: Card A`) });
    await expect(column(todo.name).getByRole('button', { name: /Card A/ })).toBeVisible();
    await expectAccessible(page);

    // Keyboard: pick up, move right (Todo → next column), drop.
    await cardA.focus();
    await page.keyboard.press('Space');
    await expect(page.getByText(new RegExp(`Picked up ${a.identifier}`)).first()).toBeAttached();
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Space');
    await expect(column(started.name).getByRole('button', { name: /Card A/ })).toBeVisible();
    await page.reload();
    await expect(column(started.name).getByRole('button', { name: /Card A/ })).toBeVisible();

    // Pointer: drag it back into Todo.
    const card = column(started.name).getByRole('button', { name: /Card A/ });
    const from = (await card.boundingBox())!;
    const to = (await column(todo.name).boundingBox())!;
    await page.mouse.move(from.x + from.width / 2, from.y + 15);
    await page.mouse.down();
    await page.mouse.move(from.x + from.width / 2 + 15, from.y + 25, { steps: 4 });
    await page.mouse.move(to.x + to.width / 2, to.y + to.height - 40, { steps: 15 });
    await page.mouse.up();
    await expect(column(todo.name).getByRole('button', { name: /Card A/ })).toBeVisible();
    await page.reload();
    await expect(column(todo.name).getByRole('button', { name: /Card A/ })).toBeVisible();
    assertClean();
  });

  test('realtime: a change in one tab shows up in another', async ({ page, browser }) => {
    const ctx = await setup(page, 'realtime');
    const todo = stateOf(ctx, 'unstarted');
    const issue = await createIssue(page, ctx, { title: 'Shared card', stateId: todo.id });
    await page.goto(`/${ctx.slug}/team/${ctx.teamKey}/board`);
    await expect(page.getByRole('button', { name: /Shared card/ })).toBeVisible();

    const other = await browser.newContext({ storageState: await page.context().storageState() });
    const page2 = await other.newPage();
    await page2.goto(`/${ctx.slug}/team/${ctx.teamKey}`);
    await expect(page2.getByRole('link', { name: /Shared card/ })).toBeVisible();
    await api(page2, 'PATCH', `/api/v1/orgs/${ctx.orgId}/issues/${issue.id}`, {
      title: 'Shared card (renamed)',
      stateId: stateOf(ctx, 'started').id,
    });
    await expect(
      page
        .getByRole('region', { name: new RegExp(`^${stateOf(ctx, 'started').name},`) })
        .getByRole('button', { name: /Shared card \(renamed\)/ }),
    ).toBeVisible({ timeout: 15_000 });
    await other.close();
  });

  test('calendar: keyboard rescheduling and unknown team page', async ({ page }) => {
    const { assertClean } = trackProblems(page, [/WebSocket/, /status of 40[134]/]);
    const ctx = await setup(page, 'calendar');
    const due = today();
    const issue = await createIssue(page, ctx, { title: 'Due soon', dueDate: due });

    await page.goto(`/${ctx.slug}/calendar?date=${due}&mode=week`);
    await expect(page.getByRole('heading', { level: 1, name: 'Calendar' })).toBeVisible();
    const chip = page.locator(`[data-chip="${issue.id}"]`);
    await expect(chip).toBeVisible();
    await expect(chip.locator('xpath=ancestor::*[@data-date][1]')).toHaveAttribute(
      'data-date',
      due,
    );
    await expectAccessible(page);

    await chip.focus();
    await page.keyboard.press('Space');
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Enter');
    const next = new Date(`${due}T00:00:00Z`);
    next.setUTCDate(next.getUTCDate() + 1);
    const nextDay = next.toISOString().slice(0, 10);
    await expect(page.getByText(/is now due/).first()).toBeVisible();
    const saved = await api<{ data: { dueDate: string } }>(
      page,
      'GET',
      `/api/v1/orgs/${ctx.orgId}/issues/${issue.id}`,
    );
    expect(saved.data.dueDate).toBe(nextDay);

    await page.goto(`/${ctx.slug}/team/NOPE9`);
    await expect(page.getByRole('heading', { level: 1, name: 'Team not found' })).toBeVisible();
    assertClean();
  });
});
