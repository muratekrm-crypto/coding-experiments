import {
  expect,
  test,
  type APIRequestContext,
  type Browser,
  type Locator,
  type Page,
} from '@playwright/test';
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
 * Documents & databases: real-time collaborative editing between two browsers (Yjs over the
 * shared WebSocket), a read-only viewer, the page tree (create / drag / keyboard move) and a
 * database (table edit, filter, board drag). Runs serially on one organization.
 */

const ALLOWED_CONSOLE = [/WebSocket/, /status of 40[134]/];

async function invite(owner: Page, slug: string, email: string, role: 'Member' | 'Viewer') {
  await owner.goto(`/${slug}/settings/members`);
  await owner.getByRole('button', { name: 'Invite people' }).click();
  const dialog = owner.getByRole('dialog', { name: 'Invite people' });
  await dialog.getByLabel('Email').fill(email);
  if (role !== 'Member') {
    await dialog.getByRole('combobox').click();
    await owner.getByRole('option', { name: role, exact: true }).click();
  }
  await dialog.getByRole('button', { name: 'Invite' }).click();
  await expect(owner.getByText(`Invitation sent to ${email}`)).toBeVisible();
}

async function acceptInvite(
  browser: Browser,
  request: APIRequestContext,
  slug: string,
  email: string,
  name: string,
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

const editorOf = (page: Page) => page.getByRole('textbox', { name: 'Page content' });

async function typeAtEnd(editor: Locator, text: string) {
  await editor.click();
  await editor.press('ControlOrMeta+End');
  await editor.pressSequentially(text, { delay: 15 });
}

let slug = '';
let owner: Page;
let member: Page;
let viewer: Page;
let spaceUrl = '';

test.describe.serial('documents & databases', () => {
  test.setTimeout(180_000);

  test.beforeAll(async ({ browser, request }) => {
    const ctx = await browser.newContext();
    owner = await ctx.newPage();
    await register(owner, { name: 'Owner A', email: uniqueEmail('docs-owner') });
    slug = await createOrg(owner, `Docs Org ${Date.now()}`);
    const memberEmail = uniqueEmail('docs-member');
    const viewerEmail = uniqueEmail('docs-viewer');
    await invite(owner, slug, memberEmail, 'Member');
    await invite(owner, slug, viewerEmail, 'Viewer');
    member = await acceptInvite(browser, request, slug, memberEmail, 'Member B');
    viewer = await acceptInvite(browser, request, slug, viewerEmail, 'Viewer V');
  });

  test.afterAll(async () => {
    await Promise.all([owner, member, viewer].map((p) => p?.context().close()));
  });

  test('spaces: create a space from the documents home', async () => {
    const { assertClean } = trackProblems(owner, ALLOWED_CONSOLE);
    await owner.goto(`/${slug}/docs`);
    await expect(owner.getByRole('heading', { level: 1, name: 'Documents' })).toBeVisible();
    await expectAccessible(owner);
    await owner.getByRole('button', { name: 'New space' }).click();
    const dialog = owner.getByRole('dialog', { name: 'Create a space' });
    await dialog.getByLabel('Name').fill('Handbook');
    await dialog.getByRole('button', { name: 'Create space' }).click();
    await owner.waitForURL(/\/docs\/space\//);
    spaceUrl = new URL(owner.url()).pathname;
    await expect(owner.getByRole('heading', { level: 1, name: 'Handbook' })).toBeVisible();
    await expect(owner.getByText('No pages yet. Create the first one.')).toBeVisible();
    // The sidebar lists the new space.
    await expect(
      owner
        .getByRole('navigation', { name: 'Primary' })
        .getByRole('button', { name: 'Handbook', exact: true }),
    ).toBeVisible();
    await expectAccessible(owner);
    assertClean();
  });

  test('two people edit a page together in real time; a viewer follows read-only', async () => {
    const problems = [owner, member, viewer].map((p) => trackProblems(p, ALLOWED_CONSOLE));
    await owner.goto(spaceUrl);
    await owner.getByRole('button', { name: 'New page', exact: true }).click();
    await owner.waitForURL(/\/docs\/[0-9a-f-]{36}$/);
    const docPath = new URL(owner.url()).pathname;
    await owner.getByLabel('Page title').fill('Team notes');
    await owner.getByLabel('Page title').press('Enter');
    const a = editorOf(owner);
    await expect(a).toBeVisible();
    await expect(a).toHaveAttribute('contenteditable', 'true');
    await typeAtEnd(a, 'Hello from A.');

    await member.goto(docPath);
    const b = editorOf(member);
    await expect(b).toContainText('Hello from A.');
    await expect(member.getByRole('heading', { level: 1, name: 'Team notes' })).toBeAttached();
    await typeAtEnd(b, ' Hi from B.');

    // Each sees the other's text, caret label and presence avatar.
    await expect(a).toContainText('Hello from A. Hi from B.');
    await expect(owner.locator('.nx-caret-label', { hasText: 'Member B' })).toBeVisible();
    await expect(owner.getByRole('img', { name: 'Member B is here' })).toBeVisible();
    await typeAtEnd(a, ' And A again.');
    await expect(b).toContainText('Hi from B. And A again.');
    await expect(member.locator('.nx-caret-label', { hasText: 'Owner A' })).toBeVisible();
    await expect(member.getByRole('img', { name: 'Owner A is here' })).toBeVisible();

    // Both converge to the same document.
    const textA = (await a.innerText()).replace(/Member B|Owner A/g, '').replace(/\s+/g, ' ');
    const textB = (await b.innerText()).replace(/Member B|Owner A/g, '').replace(/\s+/g, ' ');
    expect(textA.trim()).toBe(textB.trim());

    // The viewer receives live updates but cannot edit.
    await viewer.goto(docPath);
    const v = editorOf(viewer);
    await expect(v).toContainText('And A again.');
    await expect(v).toHaveAttribute('contenteditable', 'false');
    await expect(viewer.getByText('Read only', { exact: true })).toBeVisible();
    await typeAtEnd(a, ' Live for viewers.');
    await expect(v).toContainText('Live for viewers.');
    await v.click();
    await viewer.keyboard.type('viewer typing');
    await expect(v).not.toContainText('viewer typing');
    await expect(a).not.toContainText('viewer typing');

    // Saved, and persisted across reloads.
    await expect(owner.getByTestId('save-state')).toHaveAttribute('data-state', 'saved', {
      timeout: 20_000,
    });
    await member.reload();
    await expect(editorOf(member)).toContainText('Hello from A. Hi from B. And A again.');
    await expect(editorOf(member)).toContainText('Live for viewers.');
    await expectAccessible(owner);
    await expectAccessible(viewer);
    problems.forEach((p) => p.assertClean());
  });

  test('page tree: create, drag into another page, reorder with the keyboard', async () => {
    const { assertClean } = trackProblems(owner, ALLOWED_CONSOLE);
    for (const title of ['Parent', 'Child']) {
      await owner.goto(spaceUrl);
      await owner.getByRole('button', { name: 'New page', exact: true }).click();
      await owner.waitForURL(/\/docs\/[0-9a-f-]{36}$/);
      await owner.getByLabel('Page title').fill(title);
      await owner.getByLabel('Page title').press('Enter');
      await expect(owner.getByTestId('save-state')).toHaveAttribute('data-state', 'saved');
    }
    await owner.goto(spaceUrl);
    const tree = owner.getByRole('main').getByRole('tree', { name: 'Pages of Handbook' });
    await expect(tree.getByRole('treeitem')).toHaveCount(3);
    const item = (name: string) => tree.getByRole('treeitem', { name, exact: true });

    // Drag "Child" onto the middle of "Parent" → becomes its sub-page.
    await item('Child').locator('> div').dragTo(item('Parent').locator('> div'));
    await expect(item('Parent')).toHaveAttribute('aria-expanded', 'true');
    await expect(item('Child')).toHaveAttribute('aria-level', '2');
    // Persisted (the expanded state survives the reload too).
    await owner.reload();
    await expect(item('Child')).toHaveAttribute('aria-level', '2');
    await item('Parent').focus();

    // Keyboard: Alt+Shift+Left moves Child out next to Parent, Alt+Shift+Up reorders.
    await owner.keyboard.press('ArrowDown');
    await expect(item('Child')).toBeFocused();
    await owner.keyboard.press('Alt+Shift+ArrowLeft');
    await expect(item('Child')).toHaveAttribute('aria-level', '1');
    await expect(item('Child')).toBeFocused();
    const order = () =>
      tree.getByRole('treeitem').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')));
    await expect.poll(order).toEqual(['Team notes', 'Parent', 'Child']);
    await owner.keyboard.press('Alt+Shift+ArrowUp');
    await expect.poll(order).toEqual(['Team notes', 'Child', 'Parent']);
    await owner.reload();
    await expect.poll(order).toEqual(['Team notes', 'Child', 'Parent']);
    await expectAccessible(owner);
    assertClean();
  });

  test('database: edit the table, filter it and drag a card on the board', async () => {
    const { assertClean } = trackProblems(owner, ALLOWED_CONSOLE);
    await owner.goto(spaceUrl);
    await owner.getByRole('button', { name: 'New database', exact: true }).click();
    await owner.waitForURL(/\/docs\/[0-9a-f-]{36}$/);
    const dbPath = new URL(owner.url()).pathname;
    const grid = owner.getByRole('grid');
    await expect(grid).toBeVisible();
    await owner.getByLabel('Page title').fill('Tasks');
    await owner.getByLabel('Page title').press('Enter');

    // A select property with two options.
    await owner.getByRole('button', { name: 'Add property' }).click();
    const dialog = owner.getByRole('dialog', { name: 'Add property' });
    await dialog.getByLabel('Name').fill('Status');
    await dialog.getByRole('combobox').click();
    await owner.getByRole('option', { name: 'Select', exact: true }).click();
    for (const [i, name] of ['Todo', 'Done'].entries()) {
      await dialog.getByRole('button', { name: 'Add option' }).click();
      await dialog.getByLabel(`Option ${i + 1} name`).fill(name);
    }
    await dialog.getByRole('button', { name: 'Create' }).click();
    await expect(grid.getByRole('columnheader', { name: 'Status' })).toBeVisible();

    // Rows typed straight into the grid.
    for (const title of ['Write spec', 'Ship it']) {
      await owner.getByRole('button', { name: 'New row' }).click();
      const input = grid.getByRole('textbox');
      await expect(input).toBeFocused();
      await input.fill(title);
      await input.press('Enter');
      await expect(grid.getByRole('gridcell', { name: new RegExp(title) })).toBeVisible();
    }
    // Keyboard: first row → Status cell → pick "Done".
    await grid.locator('[data-cell="0:0"]').click();
    await owner.keyboard.press('ArrowRight');
    await owner.keyboard.press('Enter');
    await owner.getByRole('option', { name: 'Done' }).click();
    await expect(grid.locator('[data-cell="0:1"]')).toHaveText('Done');
    await expectAccessible(owner);

    // Filter: Status is Done → one row.
    await owner.getByRole('button', { name: 'Filter' }).click();
    await owner.getByRole('button', { name: 'Add filter' }).click();
    await owner.getByRole('menuitem', { name: 'Status' }).click();
    await owner.getByRole('combobox', { name: 'Filter 1 value' }).click();
    await owner.getByRole('option', { name: 'Done' }).click();
    await owner.keyboard.press('Escape');
    await expect(grid.getByRole('row')).toHaveCount(2); // header + 1
    await expect(grid).toContainText('Write spec');
    await expect(grid).not.toContainText('Ship it');
    // Saved to the view: still filtered after a reload.
    await owner.reload();
    await expect(owner.getByRole('button', { name: '1 filter' })).toBeVisible();
    await expect(owner.getByRole('grid').getByRole('row')).toHaveCount(2);

    // Board grouped by Status; drag "Ship it" from "No Status" to "Todo".
    await owner.getByRole('button', { name: 'Add a view' }).click();
    await owner.getByRole('menuitem', { name: 'Board' }).click();
    const group = (key: string) => owner.locator(`[data-group="${key}"]`);
    await expect(group('null')).toBeVisible();
    await expect(group('null')).toHaveAttribute('aria-label', 'No Status, 1 card');
    const card = group('null').locator('[data-card]').filter({ hasText: 'Ship it' });
    const todoKey = await owner.locator('[data-group]').nth(1).getAttribute('data-group');
    await card.dragTo(group(todoKey!));
    await expect(group(todoKey!)).toHaveAttribute('aria-label', 'Todo, 1 card');
    await expect(group('null')).toHaveAttribute('aria-label', 'No Status, 0 cards');
    await expectAccessible(owner);

    // Another member sees the moved card.
    await member.goto(dbPath);
    await member.getByRole('tab', { name: /Board/ }).click();
    await expect(member.locator(`[data-group="${todoKey}"]`)).toHaveAttribute(
      'aria-label',
      'Todo, 1 card',
    );
    assertClean();
  });

  test('mobile: 320px wide pages without horizontal scrolling, tree in a drawer', async () => {
    await member.setViewportSize({ width: 320, height: 640 });
    await member.goto(spaceUrl);
    await expect(member.getByRole('tree', { name: 'Pages of Handbook' })).toBeVisible();
    const docLink = member.getByRole('treeitem', { name: 'Team notes' }).getByRole('link');
    await docLink.click();
    await member.waitForURL(/\/docs\/[0-9a-f-]{36}$/);
    await expect(editorOf(member)).toBeVisible();
    const overflow = await member.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(1);
    await member.getByRole('button', { name: 'Show pages' }).click();
    const drawer = member.getByRole('dialog', { name: 'Handbook' });
    await expect(drawer.getByRole('tree')).toBeVisible();
    await expectAccessible(member);
  });
});
