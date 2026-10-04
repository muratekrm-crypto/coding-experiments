import { expect, test, type Page } from '@playwright/test';
import { createOrg, expectAccessible, register, trackProblems, uniqueEmail } from '../helpers';

/**
 * Projects: create a project (lead, team, dates), milestones reordered by keyboard, issues
 * created from the Issues tab and moved on the Board tab, a milestone rescheduled by keyboard
 * on the Roadmap, a project update (at risk) shown on the Overview, the project on the
 * /projects timeline, analytics charts with data tables, archive / restore, accessibility and
 * the 320px layout.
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
    for (const path of ['', '/projects/x', '/roadmap', '/analytics', '/updates']) {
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
