import { expect, test, type APIRequestContext, type Browser, type Page } from '@playwright/test';
import {
  createOrg,
  expectAccessible,
  latestEmail,
  linkFrom,
  PASSWORD,
  register,
  trackProblems,
  uniqueEmail,
} from '../helpers';

/**
 * Projects: create a project (lead, team, dates), milestones reordered by keyboard, issues
 * created from the Issues tab and moved on the Board tab, a milestone rescheduled by keyboard
 * on the Roadmap, a project update (at risk) shown on the Overview, the project on the
 * /projects timeline, analytics charts with data tables, archive / restore, accessibility and
 * the 320px layout. Collaboration: comments on an update by two people (live), linked pages
 * on the Documents tab (new page, link existing, unlink, the page's Project property), quick
 * create (`c`) pre-filling the project, the Calendar tab and the Activity tab by day.
 */

interface Ctx {
  slug: string;
  orgId: string;
  teamId: string;
  teamName: string;
  userName: string;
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
  const userName = `Pat ${label}`;
  await register(page, { name: userName, email: uniqueEmail(`projects-${label}`) });
  const slug = await createOrg(page, `Projects ${label} ${Date.now()}`);
  const me = await api<{ memberships: Array<{ organizationId: string; slug: string }> }>(
    page,
    'GET',
    '/api/v1/auth/me',
  );
  const orgId = me.memberships.find((m) => m.slug === slug)!.organizationId;
  const teams = await api<{ data: Array<{ id: string; name: string }> }>(
    page,
    'GET',
    `/api/v1/orgs/${orgId}/teams`,
  );
  return { slug, orgId, teamId: teams.data[0]!.id, teamName: teams.data[0]!.name, userName };
}

const isoDay = (offset: number) => {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + offset);
  return d.toISOString().slice(0, 10);
};

async function noHorizontalScroll(page: Page) {
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth))
    .toBeLessThanOrEqual(0);
}

/** Invite `email` as a member and sign them up from the invitation email (new browser context). */
async function addMember(
  owner: Page,
  browser: Browser,
  request: APIRequestContext,
  slug: string,
  name: string,
): Promise<Page> {
  const email = uniqueEmail('projects-b');
  await owner.goto(`/${slug}/settings/members`);
  await owner.getByRole('button', { name: 'Invite people' }).click();
  const dialog = owner.getByRole('dialog', { name: 'Invite people' });
  await dialog.getByLabel('Email').fill(email);
  await dialog.getByRole('button', { name: 'Invite' }).click();
  await expect(owner.getByText(`Invitation sent to ${email}`)).toBeVisible();
  const mail = await latestEmail(request, email, 'invitation');
  const page = await (await browser.newContext()).newPage();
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

test.describe('projects', () => {
  test('project lifecycle across list, overview, issues, board, roadmap, updates and analytics', async ({
    page,
  }) => {
    test.setTimeout(300_000);
    const { assertClean } = trackProblems(page, [/WebSocket/, /status of 40[134]/]);
    const ctx = await setup(page, 'main');

    // ------------------------------------------------------------------ list + create dialog
    await page.goto(`/${ctx.slug}/projects`);
    await expect(page.getByRole('heading', { level: 1, name: 'Projects' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'No projects yet' })).toBeVisible();
    await expectAccessible(page);

    await page.getByRole('button', { name: 'New project' }).first().click();
    const dialog = page.getByRole('dialog', { name: 'New project' });
    await dialog.getByLabel('Name').fill('Apollo launch');
    await dialog.getByRole('combobox', { name: 'Lead' }).click();
    await page.getByRole('option', { name: ctx.userName }).click();
    await dialog.getByLabel('Start date').fill(isoDay(-7));
    await dialog.getByLabel('Target date').fill(isoDay(60));
    await dialog.getByRole('button', { name: 'Add team' }).click();
    await page.getByRole('option', { name: ctx.teamName }).click();
    await page.keyboard.press('Escape');
    await expect(dialog.getByRole('button', { name: `Remove ${ctx.teamName}` })).toBeVisible();
    await expectAccessible(page);
    await dialog.getByRole('button', { name: 'Create project' }).click();

    await page.waitForURL(/\/projects\/[0-9a-f-]{36}$/);
    const projectId = page.url().split('/').pop()!;
    await expect(page.getByRole('heading', { level: 1, name: /Apollo launch/ })).toBeVisible();
    const tabs = page.getByRole('navigation', { name: 'Project sections' });
    await expect(tabs.getByRole('link', { name: 'Overview' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    const properties = page.getByRole('complementary', { name: 'Properties' });
    await expect(properties.getByRole('button', { name: `Lead: ${ctx.userName}` })).toBeVisible();
    await expect(properties.getByRole('link', { name: ctx.teamName })).toBeVisible();

    // ------------------------------------------------------------- milestones (keyboard order)
    const milestoneInput = page.getByLabel('New milestone name');
    for (const name of ['Alpha', 'Beta', 'Gamma']) {
      await milestoneInput.fill(name);
      await milestoneInput.press('Enter');
      await expect(
        page
          .getByRole('list', { name: 'Milestones in order' })
          .getByRole('button', { name: `Reorder milestone ${name}` }),
      ).toBeVisible();
    }
    const order = () =>
      page
        .getByRole('list', { name: 'Milestones in order' })
        .getByRole('listitem')
        .evaluateAll((items) =>
          items.map((li) =>
            li.querySelector('[data-milestone-handle]')?.getAttribute('aria-label'),
          ),
        );
    await expect
      .poll(order)
      .toEqual(['Reorder milestone Alpha', 'Reorder milestone Beta', 'Reorder milestone Gamma']);
    await page.getByRole('button', { name: 'Reorder milestone Gamma' }).focus();
    await page.keyboard.press('ArrowUp');
    await expect
      .poll(order)
      .toEqual(['Reorder milestone Alpha', 'Reorder milestone Gamma', 'Reorder milestone Beta']);
    await expect(page.getByRole('button', { name: 'Reorder milestone Gamma' })).toBeFocused();
    await page.keyboard.press('Alt+ArrowUp');
    await expect
      .poll(order)
      .toEqual(['Reorder milestone Gamma', 'Reorder milestone Alpha', 'Reorder milestone Beta']);
    await expect(page.getByText('Gamma moved to position 1 of 3')).toBeAttached();
    await expect
      .poll(async () => {
        const res = await api<{ data: Array<{ name: string }> }>(
          page,
          'GET',
          `/api/v1/orgs/${ctx.orgId}/projects/${projectId}/milestones`,
        );
        return res.data.map((m) => m.name);
      })
      .toEqual(['Gamma', 'Alpha', 'Beta']);

    // Schedule Alpha (target date field in its row).
    const alphaRow = page.locator('li[data-milestone]', {
      has: page.getByRole('button', { name: 'Reorder milestone Alpha' }),
    });
    await alphaRow.getByRole('button', { name: /^Target date:/ }).click();
    const alphaDate = isoDay(20);
    await page
      .getByRole('dialog', { name: 'Target date' })
      .getByLabel('Target date')
      .fill(alphaDate);
    await page.keyboard.press('Enter');
    await expect
      .poll(async () => {
        const res = await api<{ data: Array<{ name: string; targetDate: string | null }> }>(
          page,
          'GET',
          `/api/v1/orgs/${ctx.orgId}/projects/${projectId}/milestones`,
        );
        return res.data.find((m) => m.name === 'Alpha')?.targetDate;
      })
      .toBe(alphaDate);
    await expectAccessible(page);

    // ------------------------------------------------------- issues via quick create (Issues)
    await tabs.getByRole('link', { name: 'Issues' }).click();
    await expect(tabs.getByRole('link', { name: 'Issues' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    for (const title of ['Wire up telemetry', 'Write launch notes']) {
      await page.getByRole('button', { name: 'New issue' }).first().click();
      const quick = page.getByRole('dialog', { name: 'New issue' });
      await expect(quick.getByRole('button', { name: 'Project: Apollo launch' })).toBeVisible();
      await quick.getByLabel('Issue title').fill(title);
      await quick.getByLabel('Issue title').press('Control+Enter');
      await expect(quick).toBeHidden();
      await expect(page.getByRole('link', { name: new RegExp(title) })).toBeVisible();
    }

    // ------------------------------------------------------------------ board: keyboard move
    await tabs.getByRole('link', { name: 'Board' }).click();
    const column = (name: string) =>
      page.getByRole('region', { name: new RegExp(`^${name}, \\d+ issues?$`) });
    const card = page.getByRole('button', { name: /: Wire up telemetry/ });
    // New issues start in the team's default state (Backlog); → moves to the next column.
    await expect(
      column('Backlog').getByRole('button', { name: /Wire up telemetry/ }),
    ).toBeVisible();
    await expectAccessible(page);
    await card.focus();
    await page.keyboard.press('Space');
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Space');
    await expect(column('Todo').getByRole('button', { name: /Wire up telemetry/ })).toBeVisible();
    // The move is optimistic: wait until the server has it before reloading.
    await expect
      .poll(async () => {
        const res = await api<{ data: Array<{ title: string; state: { type: string } }> }>(
          page,
          'GET',
          `/api/v1/orgs/${ctx.orgId}/issues?projectId=${projectId}`,
        );
        return res.data.find((i) => i.title === 'Wire up telemetry')?.state.type;
      })
      .toBe('unstarted');
    await page.reload();
    await expect(column('Todo').getByRole('button', { name: /Wire up telemetry/ })).toBeVisible();

    // ------------------------------------------------------- roadmap: reschedule by keyboard
    await page
      .getByRole('navigation', { name: 'Project sections' })
      .getByRole('link', { name: 'Roadmap' })
      .click();
    const marker = page.getByRole('button', { name: /^Alpha, target date/ });
    await expect(marker).toBeVisible();
    await expect(page.getByRole('list', { name: 'Milestones on a timeline' })).toBeVisible();
    await expectAccessible(page);
    await marker.focus();
    await page.keyboard.press('Space');
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Enter');
    await expect(page.getByText(/Alpha is now due/).first()).toBeVisible();
    await expect
      .poll(async () => {
        const res = await api<{ data: Array<{ name: string; targetDate: string | null }> }>(
          page,
          'GET',
          `/api/v1/orgs/${ctx.orgId}/projects/${projectId}/milestones`,
        );
        return res.data.find((m) => m.name === 'Alpha')?.targetDate;
      })
      .toBe(isoDay(22));
    // Unscheduled milestones are listed with a date field.
    await expect(page.getByRole('heading', { name: 'Unscheduled milestones' })).toBeVisible();
    await expect(page.getByRole('button', { name: /^Target date of Beta/ })).toBeVisible();

    // ------------------------------------------------------------- updates: post "at risk"
    await page
      .getByRole('navigation', { name: 'Project sections' })
      .getByRole('link', { name: 'Updates' })
      .click();
    await page.getByRole('radio', { name: 'At risk' }).click();
    await page.getByRole('textbox', { name: 'Update' }).click();
    await page.keyboard.type('Vendor API is late; launch may slip a week.');
    await page.getByRole('button', { name: 'Post update' }).click();
    await expect(page.getByText('Update posted').first()).toBeVisible();
    await expect(page.getByRole('article').filter({ hasText: 'Vendor API is late' })).toContainText(
      'At risk',
    );

    await page
      .getByRole('navigation', { name: 'Project sections' })
      .getByRole('link', { name: 'Overview' })
      .click();
    const latest = page.getByRole('region', { name: 'Latest update' });
    await expect(latest).toContainText('Vendor API is late');
    await expect(latest).toContainText('At risk');
    // The project header (first header in main) shows the new health.
    await expect(
      page.getByRole('main').locator('header').first().getByText('At risk'),
    ).toBeVisible();

    // ---------------------------------------------------------------- analytics: charts + data
    await page
      .getByRole('navigation', { name: 'Project sections' })
      .getByRole('link', { name: 'Analytics' })
      .click();
    await expect(page.getByRole('heading', { name: 'Scope and progress' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Created vs completed' })).toBeVisible();
    await expect(page.getByRole('table', { name: 'Scope and progress' })).toBeAttached();
    await expect(page.getByRole('table', { name: 'Issues by status' })).toBeVisible();
    await expect(page.getByRole('table', { name: 'Issues by assignee' })).toBeVisible();
    await expect(page.getByRole('table', { name: 'Issues by priority' })).toBeVisible();
    await page
      .getByRole('region', { name: 'Scope and progress' })
      .getByRole('button', { name: 'Show table' })
      .click();
    await expect(page.getByRole('table', { name: 'Scope and progress' })).toBeVisible();
    await expectAccessible(page);

    // ------------------------------------------------------------ /projects timeline + list
    await page.goto(`/${ctx.slug}/projects?view=timeline`);
    const timeline = page.getByRole('region', { name: 'Projects timeline' });
    await expect(timeline.getByRole('link', { name: /^Apollo launch,/ })).toBeVisible();
    await expectAccessible(page);
    await page.getByRole('radio', { name: 'List' }).click();
    await expect(page).not.toHaveURL(/view=timeline/);
    await expect(page.getByRole('link', { name: /Apollo launch/ })).toBeVisible();
    await expect(page.getByRole('button', { name: /^Planned \(1\)$/ })).toBeVisible();

    // -------------------------------------------------------------- archive and restore
    await page.goto(`/${ctx.slug}/projects/${projectId}`);
    await page.getByRole('button', { name: 'Project actions' }).click();
    await page.getByRole('menuitem', { name: 'Archive' }).click();
    await expect(
      page.getByText('This project is archived. Restore it to make changes.'),
    ).toBeVisible();
    await expect(page.getByLabel('New milestone name')).toHaveCount(0);
    await page.getByRole('button', { name: 'Restore' }).click();
    await expect(page.getByText('This project is archived.')).toHaveCount(0);
    await expect(page.getByLabel('New milestone name')).toBeVisible();
    assertClean();
  });

  test('update comments, linked pages, quick create, calendar and activity', async ({
    page,
    browser,
    request,
  }) => {
    test.setTimeout(300_000);
    const allowed = [/WebSocket/, /status of 40[134]/];
    const { assertClean } = trackProblems(page, allowed);
    const ctx = await setup(page, 'collab');
    const b = await addMember(page, browser, request, ctx.slug, 'Blake Member');
    const problemsB = trackProblems(b, allowed);

    const today = isoDay(0);
    const created = await api<{ data: { id: string } }>(
      page,
      'POST',
      `/api/v1/orgs/${ctx.orgId}/projects`,
      { name: 'Hermes', teamIds: [ctx.teamId], startDate: isoDay(-3), targetDate: isoDay(40) },
    );
    const projectId = created.data.id;
    await api(page, 'POST', `/api/v1/orgs/${ctx.orgId}/projects/${projectId}/milestones`, {
      name: 'Beta',
      targetDate: today,
    });
    await api(page, 'POST', `/api/v1/orgs/${ctx.orgId}/issues`, {
      teamId: ctx.teamId,
      title: 'Write the brief',
      projectId,
      dueDate: today,
    });
    const projectUrl = (tab = '') => `/${ctx.slug}/projects/${projectId}${tab}`;
    const tabs = page.getByRole('navigation', { name: 'Project sections' });

    // ---------------------------------------------- update comments: two people, live
    await page.goto(projectUrl('/updates'));
    await page.getByRole('radio', { name: 'On track' }).click();
    await page.getByRole('textbox', { name: 'Update' }).click();
    await page.keyboard.type('Kickoff done; the brief is next.');
    await page.getByRole('button', { name: 'Post update' }).click();
    const updateA = page.getByRole('article', { name: ctx.userName });
    await expect(updateA).toContainText('Kickoff done');
    const boxA = updateA.getByRole('textbox', { name: 'Write a comment' });
    await boxA.click();
    await boxA.pressSequentially('Great start!', { delay: 10 });
    await boxA.press('ControlOrMeta+Enter');
    const commentByA = updateA.getByRole('article', { name: /^Comment by Pat collab/ });
    await expect(commentByA).toContainText('Great start!');
    await expectAccessible(page);

    await b.goto(projectUrl('/updates'));
    const updateB = b.getByRole('article', { name: ctx.userName });
    await expect(updateB.getByRole('article', { name: /^Comment by Pat collab/ })).toContainText(
      'Great start!',
    );
    const boxB = updateB.getByRole('textbox', { name: 'Write a comment' });
    await boxB.click();
    await boxB.pressSequentially('Happy to review it.', { delay: 10 });
    await boxB.press('ControlOrMeta+Enter');
    // A sees B's comment live (project room) and both comments after a reload.
    const commentByB = updateA.getByRole('article', { name: /^Comment by Blake Member/ });
    await expect(commentByB).toContainText('Happy to review it.');
    await page.reload();
    await expect(commentByB).toContainText('Happy to review it.');
    await expect(commentByA).toContainText('Great start!');

    // ------------------------------------------------ quick create (c) pre-fills the project
    await page.goto(projectUrl());
    await expect(page.getByRole('heading', { level: 1, name: /Hermes/ })).toBeVisible();
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    await page.keyboard.press('c');
    const quick = page.getByRole('dialog', { name: 'New issue' });
    await expect(quick.getByRole('button', { name: 'Project: Hermes' })).toBeVisible();
    await expect(quick.getByRole('button', { name: `Team: ${ctx.teamName}` })).toBeVisible();
    await quick.getByLabel('Issue title').fill('Created with the c shortcut');
    await quick.getByLabel('Issue title').press('Control+Enter');
    await expect(quick).toBeHidden();
    await expect
      .poll(async () => {
        const res = await api<{ data: Array<{ title: string }> }>(
          page,
          'GET',
          `/api/v1/orgs/${ctx.orgId}/issues?projectId=${projectId}`,
        );
        return res.data.map((i) => i.title);
      })
      .toContain('Created with the c shortcut');

    // ------------------------------------------- calendar: the project's issues + milestones
    await tabs.getByRole('link', { name: 'Calendar' }).click();
    const dueCell = page.getByRole('gridcell', { name: /Milestone: Beta/ });
    await expect(dueCell.getByRole('link', { name: /Write the brief/ })).toBeVisible();
    await expectAccessible(page);

    // ------------------------------------------------- documents: new page, link, unlink
    await tabs.getByRole('link', { name: 'Documents' }).click();
    await expect(page.getByRole('heading', { name: 'No pages linked yet' })).toBeVisible();
    await expectAccessible(page);
    await page.getByRole('button', { name: 'New page', exact: true }).click();
    const newDialog = page.getByRole('dialog', { name: 'New page in this project' });
    await expect(newDialog.getByRole('combobox', { name: 'Space' })).toContainText('General');
    await newDialog.getByLabel('Title').fill('Launch brief');
    await expectAccessible(page);
    await newDialog.getByRole('button', { name: 'Create page' }).click();
    await page.waitForURL(/\/docs\/[0-9a-f-]{36}$/);
    // The page shows (and links back to) its project.
    await expect(page.getByRole('button', { name: 'Project: Hermes' })).toBeVisible();
    await page.getByRole('link', { name: 'Open project Hermes' }).click();
    await page.waitForURL(new RegExp(`/projects/${projectId}$`));
    await tabs.getByRole('link', { name: 'Documents' }).click();
    const linkedA = page.getByRole('list', { name: 'Pages linked to Hermes' });
    await expect(linkedA.getByRole('link', { name: 'Launch brief' })).toBeVisible();

    // Link an existing page found by search; B's open tab follows live.
    await b.goto(projectUrl('/documents'));
    const linkedB = b.getByRole('list', { name: 'Pages linked to Hermes' });
    await expect(linkedB.getByRole('link', { name: 'Launch brief' })).toBeVisible();
    const spaces = await api<{ data: Array<{ id: string; name: string }> }>(
      page,
      'GET',
      `/api/v1/orgs/${ctx.orgId}/spaces`,
    );
    const general = spaces.data.find((s) => s.name === 'General')!;
    await api(page, 'POST', `/api/v1/orgs/${ctx.orgId}/spaces/${general.id}/documents`, {
      title: 'Pricing notes',
    });
    await page.getByRole('button', { name: 'Link existing page' }).click();
    const linkDialog = page.getByRole('dialog', { name: 'Link an existing page' });
    await linkDialog.getByRole('searchbox', { name: 'Search pages' }).fill('Pricing');
    await linkDialog.getByRole('button', { name: 'Link Pricing notes' }).click();
    await expect(linkDialog.getByText('Linked', { exact: true })).toBeVisible();
    await expectAccessible(page);
    await page.keyboard.press('Escape');
    await expect(linkedA.getByRole('link', { name: 'Pricing notes' })).toBeVisible();
    await expect(linkedB.getByRole('link', { name: 'Pricing notes' })).toBeVisible();

    // Unlink: gone at once, for B too, and after a reload.
    await linkedA.getByRole('button', { name: 'Unlink Pricing notes' }).click();
    await expect(linkedA.getByRole('link', { name: 'Pricing notes' })).toHaveCount(0);
    await expect(linkedB.getByRole('link', { name: 'Pricing notes' })).toHaveCount(0);
    await page.reload();
    await expect(linkedA.getByRole('link', { name: 'Launch brief' })).toBeVisible();
    await expect(linkedA.getByRole('link', { name: 'Pricing notes' })).toHaveCount(0);

    // The page's Project property unlinks it too.
    await linkedA.getByRole('link', { name: 'Launch brief' }).click();
    await page.getByRole('button', { name: 'Project: Hermes' }).click();
    await page.getByRole('option', { name: 'No project' }).click();
    await expect(page.getByRole('button', { name: 'Project: No project' })).toBeVisible();
    await expect(b.getByRole('heading', { name: 'No pages linked yet' })).toBeVisible();

    // ------------------------------------------------------- activity, grouped by day
    await page.goto(projectUrl('/activity'));
    const todayLabel = await page.evaluate(() =>
      new Intl.DateTimeFormat('en-US', {
        weekday: 'long',
        month: 'long',
        day: 'numeric',
        year: 'numeric',
      }).format(new Date()),
    );
    await expect(page.getByRole('heading', { level: 3, name: todayLabel })).toBeVisible();
    const todayFeed = page.getByRole('feed', { name: todayLabel });
    await expect(todayFeed).toContainText('posted a project update');
    await expect(todayFeed).toContainText('commented on a project update');
    await expect(todayFeed).toContainText('linked the page to the project Hermes');
    await expect(todayFeed).toContainText('unlinked the page from the project Hermes');
    await expect(todayFeed.getByRole('link', { name: 'Pricing notes' }).first()).toBeVisible();
    await expectAccessible(page);

    assertClean();
    problemsB.assertClean();
    await b.context().close();
  });

  test('320px layout and type-to-confirm delete', async ({ page }) => {
    test.setTimeout(180_000);
    const { assertClean } = trackProblems(page, [/WebSocket/, /status of 40[134]/]);
    const ctx = await setup(page, 'mobile');
    const created = await api<{ data: { id: string } }>(
      page,
      'POST',
      `/api/v1/orgs/${ctx.orgId}/projects`,
      {
        name: 'Narrow screens',
        teamIds: [ctx.teamId],
        startDate: isoDay(-3),
        targetDate: isoDay(40),
      },
    );
    await api(page, 'POST', `/api/v1/orgs/${ctx.orgId}/projects/${created.data.id}/milestones`, {
      name: 'First cut',
      targetDate: isoDay(10),
    });
    await page.setViewportSize({ width: 320, height: 640 });
    for (const path of [
      '',
      '/projects/x',
      '/roadmap',
      '/analytics',
      '/updates',
      '/documents',
      '/activity',
    ]) {
      const url =
        path === ''
          ? `/${ctx.slug}/projects`
          : path === '/projects/x'
            ? `/${ctx.slug}/projects/${created.data.id}`
            : `/${ctx.slug}/projects/${created.data.id}${path}`;
      await page.goto(url);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await page.waitForLoadState('networkidle');
      await noHorizontalScroll(page);
    }
    await page.goto(`/${ctx.slug}/projects?view=timeline`);
    await expect(page.getByRole('region', { name: 'Projects timeline' })).toBeVisible();
    await noHorizontalScroll(page);

    // Delete requires typing the project name.
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(`/${ctx.slug}/projects/${created.data.id}`);
    await page.getByRole('button', { name: 'Project actions' }).click();
    await page.getByRole('menuitem', { name: 'Delete project…' }).click();
    const confirm = page.getByRole('dialog', { name: 'Delete “Narrow screens”?' });
    const button = confirm.getByRole('button', { name: 'Delete project' });
    await expect(button).toBeDisabled();
    await confirm.getByLabel('Type Narrow screens to confirm').fill('Narrow screens');
    await button.click();
    await page.waitForURL(new RegExp(`/${ctx.slug}/projects$`));
    await expect(page.getByText('Project deleted').first()).toBeVisible();
    await expect(page.getByRole('link', { name: /Narrow screens/ })).toHaveCount(0);
    assertClean();
  });
});
