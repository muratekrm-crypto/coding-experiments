import { expect, test, type APIRequestContext, type Browser, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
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
 * Issue detail page, comment threads and the activity timeline: two people on one issue (live
 * title / description / property edits, @mention comment, reaction, reply, edit, delete →
 * tombstone), sub-issues, relations, attachments, `#comment-<id>` deep links, 404s, document
 * comments and the 320px layout. Runs serially on one organization (A owner, B member).
 */

const ALLOWED_CONSOLE = [/WebSocket/, /status of 40[134]/];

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

async function invite(owner: Page, slug: string, email: string) {
  await owner.goto(`/${slug}/settings/members`);
  await owner.getByRole('button', { name: 'Invite people' }).click();
  const dialog = owner.getByRole('dialog', { name: 'Invite people' });
  await dialog.getByLabel('Email').fill(email);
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

interface Ctx {
  slug: string;
  orgId: string;
  teamId: string;
}

let ctx: Ctx;
let a: Page;
let b: Page;

async function createIssue(title: string, extra: Record<string, unknown> = {}) {
  const res = await api<{ data: { id: string; identifier: string; title: string } }>(
    a,
    'POST',
    `/api/v1/orgs/${ctx.orgId}/issues`,
    { teamId: ctx.teamId, title, ...extra },
  );
  return res.data;
}

const issueUrl = (identifier: string) => `/${ctx.slug}/issue/${identifier}`;
const composer = (page: Page) => page.getByRole('textbox', { name: 'Write a comment' });

async function openIssue(page: Page, identifier: string, title: string) {
  await page.goto(issueUrl(identifier));
  await expect(page.getByRole('heading', { level: 1, name: title })).toBeAttached({
    timeout: 30_000,
  });
  // The timeline (comments + history) is ready.
  await expect(page.getByRole('feed', { name: 'Activity history' })).toBeVisible();
}

test.describe.serial('issue detail', () => {
  test.setTimeout(180_000);

  test.beforeAll(async ({ browser, request }) => {
    const context = await browser.newContext();
    a = await context.newPage();
    await register(a, { name: 'Avery Owner', email: uniqueEmail('detail-a') });
    const slug = await createOrg(a, `Detail Org ${Date.now()}`);
    const emailB = uniqueEmail('detail-b');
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
    await Promise.all([a, b].map((p) => p?.context().close()));
  });

  test('two people on one issue: live edits, mention, reaction, reply, edit and delete', async () => {
    const problems = [a, b].map((p) => trackProblems(p, ALLOWED_CONSOLE));
    const issue = await createIssue('Checkout fails on Safari');
    await openIssue(a, issue.identifier, issue.title);
    await openIssue(b, issue.identifier, issue.title);
    await expectAccessible(a);

    // Title: Enter saves; B sees it live.
    const title = a.getByRole('textbox', { name: 'Issue title' });
    await title.fill('Checkout fails on Safari 17');
    await title.press('Enter');
    await expect(b.getByRole('heading', { level: 1 })).toHaveText('Checkout fails on Safari 17');

    // Description: debounced autosave; B's editor follows.
    const description = a.getByRole('textbox', { name: 'Description' });
    await description.click();
    await description.pressSequentially('Repro: open the cart and pay.', { delay: 10 });
    await expect(a.getByRole('status').filter({ hasText: 'Saved' })).toBeVisible();
    await expect(b.getByRole('textbox', { name: 'Description' })).toContainText(
      'Repro: open the cart and pay.',
    );

    // Properties: a picker and the S shortcut.
    await a.getByRole('button', { name: /^Priority:/ }).click();
    await a.getByRole('option', { name: 'High' }).click();
    await expect(b.getByRole('button', { name: 'Priority: High' })).toBeVisible();
    await a.locator('main').click({ position: { x: 5, y: 300 } });
    await a.keyboard.press('s');
    await a
      .getByRole('dialog', { name: 'Change status…' })
      .getByRole('option', { name: /In Progress/ })
      .click();
    await expect(b.getByRole('button', { name: 'Status: In Progress' })).toBeVisible();
    // History sentences.
    const historyA = a.getByRole('feed', { name: 'Activity history' });
    await expect(historyA).toContainText('changed the priority from No priority to High');
    await expect(historyA).toContainText('renamed the issue from “Checkout fails on Safari”');

    // B comments with an @mention of A (Mod+Enter); A sees it live.
    const box = composer(b);
    await box.click();
    await box.pressSequentially('Thanks @Ave', { delay: 40 });
    await b.getByRole('option', { name: /Avery Owner/ }).click();
    await box.pressSequentially(' can you check the logs?', { delay: 10 });
    await box.press('ControlOrMeta+Enter');
    const commentOnA = a.getByRole('article', { name: /^Comment by Blake Member/ });
    await expect(commentOnA).toContainText('can you check the logs?');
    await expect(commentOnA.getByRole('link', { name: '@Avery Owner' })).toBeVisible();

    // A reacts and replies; B sees both.
    await commentOnA.getByRole('button', { name: 'Add reaction' }).first().click();
    await a.getByRole('combobox', { name: 'Search emoji' }).fill('thumbs');
    await a.keyboard.press('Enter');
    await expect(b.getByRole('button', { name: /👍 1 reaction/ })).toBeVisible();
    await commentOnA.getByRole('button', { name: 'Reply' }).click();
    const reply = a.getByRole('textbox', { name: 'Reply to Blake Member' });
    await reply.pressSequentially('Looking now.', { delay: 10 });
    await reply.press('ControlOrMeta+Enter');
    await expect(b.getByRole('article', { name: /^Reply by Avery Owner/ })).toContainText(
      'Looking now.',
    );

    // B edits the comment (A sees "edited"), then deletes it: the thread keeps A's reply.
    const commentOnB = b.getByRole('article', { name: /^Comment by Blake Member/ });
    await commentOnB.getByRole('button', { name: 'Comment actions' }).first().click();
    await b.getByRole('menuitem', { name: 'Edit' }).click();
    const edit = b.getByRole('textbox', { name: 'Edit comment' });
    await edit.press('ControlOrMeta+End');
    await edit.pressSequentially(' (Safari only)', { delay: 10 });
    await edit.press('ControlOrMeta+Enter');
    await expect(commentOnA).toContainText('(Safari only)');
    await expect(commentOnA).toContainText('(edited)');
    await commentOnB.getByRole('button', { name: 'Comment actions' }).first().click();
    await b.getByRole('menuitem', { name: 'Delete…' }).click();
    const dialog = b.getByRole('dialog', { name: 'Delete this comment?' });
    await expect(dialog).toContainText('Its replies stay in the thread');
    await dialog.getByRole('button', { name: 'Delete comment' }).click();
    const tombstone = a.getByRole('article', { name: 'Deleted comment' });
    await expect(tombstone).toContainText('This comment was deleted.');
    await expect(tombstone.getByRole('article', { name: /^Reply by Avery Owner/ })).toBeVisible();

    // Filters: Comments / History.
    await a.getByRole('button', { name: 'History', exact: true }).click();
    await expect(historyA.getByRole('article', { name: 'Deleted comment' })).toHaveCount(0);
    await a.getByRole('button', { name: 'All', exact: true }).click();
    await expectAccessible(a);
    problems.forEach((p) => p.assertClean());
  });

  test('sub-issues, relations, attachments and comment deep links', async () => {
    const { assertClean } = trackProblems(a, ALLOWED_CONSOLE);
    const parent = await createIssue('Launch the new checkout');
    const other = await createIssue('Payment provider outage');
    await openIssue(a, parent.identifier, parent.title);

    // Sub-issue through quick create (parent + team pre-filled).
    await a.getByRole('button', { name: 'Add sub-issue' }).click();
    const quick = a.getByRole('dialog', { name: 'New issue' });
    await quick.getByLabel('Issue title').fill('Write the release notes');
    await quick.getByLabel('Issue title').press('ControlOrMeta+Enter');
    await expect(quick).toBeHidden();
    const subs = a.getByRole('list', { name: `Sub-issues of ${parent.identifier}` });
    await expect(subs.getByRole('link', { name: 'Write the release notes' })).toBeVisible();
    await expect(a.getByText('0 of 1 done', { exact: true })).toBeVisible();

    // Relation: add (blocks) then remove; history records it.
    await a.getByRole('button', { name: 'Add relation' }).click();
    await a.getByRole('combobox', { name: 'Relation type' }).click();
    await a.getByRole('option', { name: 'Blocks' }).click();
    await a.getByRole('combobox', { name: 'Search for an issue…' }).fill(other.identifier);
    await a.getByRole('option', { name: new RegExp(other.identifier) }).click();
    const removeRelation = a.getByRole('button', {
      name: `Remove relation “Blocks ${other.identifier}”`,
    });
    await expect(removeRelation).toBeVisible();
    await expect(a.getByRole('feed', { name: 'Activity history' })).toContainText(
      `marked the issue as blocking ${other.identifier}`,
    );
    await removeRelation.click();
    await expect(a.getByText('No related issues')).toBeVisible();

    // Attachment: upload (issue target), list, download.
    const chooser = a.waitForEvent('filechooser');
    await a.getByRole('button', { name: 'Upload files' }).click();
    await (
      await chooser
    ).setFiles({
      name: 'checkout-trace.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from('trace: ok'),
    });
    const file = a.getByRole('link', { name: /checkout-trace\.txt/ });
    await expect(file).toBeVisible();
    const [download] = await Promise.all([a.waitForEvent('download'), file.click()]);
    expect(download.suggestedFilename()).toBe('checkout-trace.txt');
    expect(await readFile((await download.path())!, 'utf8')).toBe('trace: ok');
    await expect(a.getByRole('feed', { name: 'Activity history' })).toContainText(
      'attached checkout-trace.txt',
    );

    // A comment with an attachment (uploaded from the composer, linked on send).
    const attach = a.waitForEvent('filechooser');
    await a.getByRole('button', { name: 'Attach files' }).click();
    await (
      await attach
    ).setFiles({
      name: 'screenshot-notes.md',
      mimeType: 'text/markdown',
      buffer: Buffer.from('# Notes'),
    });
    await expect(a.getByRole('list', { name: 'Files to send' })).toContainText(
      'screenshot-notes.md',
    );
    await composer(a).click();
    await composer(a).pressSequentially('See the attached notes', { delay: 5 });
    await composer(a).press('ControlOrMeta+Enter');
    const withFile = a
      .getByRole('article', { name: /^Comment by Avery Owner/ })
      .filter({ hasText: 'See the attached notes' });
    await expect(withFile.getByRole('link', { name: /screenshot-notes\.md/ })).toBeVisible();
    await expect(a.getByRole('list', { name: 'Files to send' })).toHaveCount(0);

    // A comment, then its deep link: scrolled into view, focused and highlighted.
    for (const text of ['First note', 'Second note', 'Third note']) {
      await composer(a).click();
      await composer(a).pressSequentially(text, { delay: 5 });
      await composer(a).press('ControlOrMeta+Enter');
      await expect(
        a.getByRole('article', { name: /^Comment by Avery Owner/ }).filter({ hasText: text }),
      ).toHaveAttribute('id', /^comment-/);
    }
    const target = a
      .getByRole('article', { name: /^Comment by Avery Owner/ })
      .filter({ hasText: 'First note' });
    const id = (await target.getAttribute('id'))!;
    await a.goto('about:blank');
    await a.goto(`${issueUrl(parent.identifier)}#${id}`);
    const linked = a.locator(`#${id}`);
    await expect(linked).toBeFocused();
    await expect(linked).toBeInViewport();
    await expect(linked).toHaveClass(/\bbg-accent-soft\b/);
    // "Copy link" produces the orgRoutes.issue(identifier, { commentId }) URL.
    await a.context().grantPermissions(['clipboard-read', 'clipboard-write']);
    await linked.getByRole('button', { name: 'Comment actions' }).click();
    await a.getByRole('menuitem', { name: 'Copy link' }).click();
    const copied = await a.evaluate(() => navigator.clipboard.readText());
    expect(new URL(copied).pathname + new URL(copied).hash).toBe(
      `${issueUrl(parent.identifier)}#${id}`,
    );
    await expectAccessible(a);
    assertClean();
  });

  test('concurrent description edits: my text is kept, I choose to keep it', async () => {
    const problems = [a, b].map((p) => trackProblems(p, ALLOWED_CONSOLE));
    const issue = await createIssue('Decide the rollout plan');
    await openIssue(a, issue.identifier, issue.title);
    await openIssue(b, issue.identifier, issue.title);
    const descA = a.getByRole('textbox', { name: 'Description' });
    const descB = b.getByRole('textbox', { name: 'Description' });

    // B types steadily (no pause long enough to autosave) while A saves a different text.
    await descB.click();
    const typing = descB.pressSequentially('B: ship it behind a flag on Monday', { delay: 120 });
    await descA.click();
    await descA.pressSequentially('A: ship on Friday', { delay: 5 });
    await expect(a.getByRole('status').filter({ hasText: 'Saved' })).toBeVisible();
    const conflict = b.getByRole('alert').filter({ hasText: 'updated by someone else' });
    await expect(conflict).toBeVisible();
    await typing;
    // B's text is still there; nothing of A's was merged into it.
    await expect(descB).toHaveText('B: ship it behind a flag on Monday');
    await conflict.getByRole('button', { name: 'Keep mine' }).click();
    await expect(b.getByRole('status').filter({ hasText: 'Saved' })).toBeVisible();
    await expect(conflict).toBeHidden();
    await a.locator('main').click({ position: { x: 5, y: 5 } });
    await expect(descA).toHaveText('B: ship it behind a flag on Monday');
    problems.forEach((p) => p.assertClean());
  });

  test('moving to another team asks first, then follows the new identifier', async () => {
    const { assertClean } = trackProblems(a, ALLOWED_CONSOLE);
    const ops = await api<{ data: { id: string; key: string; name: string } }>(
      a,
      'POST',
      `/api/v1/orgs/${ctx.orgId}/teams`,
      { name: 'Operations', key: 'OPS' },
    );
    const issue = await createIssue('Rotate the on-call schedule');
    await openIssue(a, issue.identifier, issue.title);
    await a.getByRole('button', { name: /^Team:/ }).click();
    await a.getByRole('option', { name: 'Operations' }).click();
    const confirm = a.getByRole('dialog', { name: `Move ${issue.identifier} to Operations?` });
    await expect(confirm).toContainText('new identifier');
    await confirm.getByRole('button', { name: 'Move issue' }).click();
    await a.waitForURL(new RegExp(`/issue/${ops.data.key}-\\d+$`));
    await expect(a.getByRole('heading', { level: 1, name: issue.title })).toBeAttached();
    await expect(a.getByRole('button', { name: 'Team: Operations' })).toBeVisible();
    await expect(a.getByRole('feed', { name: 'Activity history' })).toContainText(
      'moved the issue from',
    );
    assertClean();
  });

  test('recurrence: set a weekly repeat, see it after reload, stop it', async () => {
    const { assertClean } = trackProblems(a, ALLOWED_CONSOLE);
    // 2030-01-07 is a Monday: the editor starts weekly on that weekday.
    const issue = await createIssue('Send the weekly report', { dueDate: '2030-01-07' });
    await openIssue(a, issue.identifier, issue.title);
    await a.getByRole('button', { name: 'Repeat: Does not repeat' }).click();
    const dialog = a.getByRole('dialog', { name: 'Repeat issue' });
    await expect(dialog.getByLabel('Repeats')).toHaveValue('weekly');
    await expect(dialog.getByRole('checkbox', { name: 'Monday' })).toBeChecked();
    await dialog.getByText('Thu', { exact: true }).click();
    await expect(dialog.getByRole('checkbox', { name: 'Thursday' })).toBeChecked();
    await dialog.getByLabel('Every').fill('2');
    await expect(dialog).toContainText('Every 2 weeks on Mon, Thu');
    await expect(dialog).toContainText('Next dates: Jan 7, 2030, Jan 10, 2030, Jan 21, 2030');
    await expectAccessible(a);
    await dialog.getByRole('button', { name: 'Save' }).click();
    await expect(dialog).toBeHidden();
    const repeat = a.getByRole('button', { name: 'Repeat: Every 2 weeks on Mon, Thu' });
    await expect(repeat).toBeVisible();

    await a.reload();
    await expect(repeat).toBeVisible({ timeout: 30_000 });
    await expect(a.getByText('Next issue on Jan 7, 2030')).toBeVisible();

    await repeat.click();
    await a.getByRole('button', { name: 'Stop repeating' }).click();
    await expect(a.getByRole('button', { name: 'Repeat: Does not repeat' })).toBeVisible();
    assertClean();
  });

  test('unknown and foreign identifiers show "Issue not found"', async () => {
    const { assertClean } = trackProblems(a, ALLOWED_CONSOLE);
    await a.goto(issueUrl('ZZZ-99999'));
    await expect(a.getByRole('heading', { level: 1, name: 'Issue not found' })).toBeVisible();
    await expectAccessible(a);

    // An issue of another organization (A owns both) is not reachable through this org.
    const org2 = await api<{ data: { id: string } }>(a, 'POST', '/api/v1/orgs', {
      name: `Other Org ${Date.now()}`,
    });
    const teams2 = await api<{ data: Array<{ id: string }> }>(
      a,
      'GET',
      `/api/v1/orgs/${org2.data.id}/teams`,
    );
    const foreign = await api<{ data: { id: string; identifier: string } }>(
      a,
      'POST',
      `/api/v1/orgs/${org2.data.id}/issues`,
      { teamId: teams2.data[0]!.id, title: 'Secret' },
    );
    await a.goto(issueUrl(foreign.data.id));
    await expect(a.getByRole('heading', { level: 1, name: 'Issue not found' })).toBeVisible();
    await expect(a.getByText('Secret')).toHaveCount(0);
    assertClean();
  });

  test('document comments: post, see live, reply', async () => {
    const problems = [a, b].map((p) => trackProblems(p, ALLOWED_CONSOLE));
    const spaces = await api<{ data: Array<{ id: string; archivedAt: string | null }> }>(
      a,
      'GET',
      `/api/v1/orgs/${ctx.orgId}/spaces`,
    );
    const space = spaces.data.find((s) => !s.archivedAt)!;
    const created = await api<{ data: { id: string } }>(
      a,
      'POST',
      `/api/v1/orgs/${ctx.orgId}/spaces/${space.id}/documents`,
      { title: 'Release checklist' },
    );
    const path = `/${ctx.slug}/docs/${created.data.id}`;
    await a.goto(path);
    await b.goto(path);
    await expect(a.getByRole('heading', { level: 2, name: /^Comments/ })).toBeVisible({
      timeout: 30_000,
    });
    await expect(b.getByText('No comments yet')).toBeVisible({ timeout: 30_000 });
    await composer(a).click();
    await composer(a).pressSequentially('Please review section 2.', { delay: 5 });
    await composer(a).press('ControlOrMeta+Enter');
    const onB = b.getByRole('article', { name: /^Comment by Avery Owner/ });
    await expect(onB).toContainText('Please review section 2.');
    await onB.getByRole('button', { name: 'Reply' }).click();
    const reply = b.getByRole('textbox', { name: 'Reply to Avery Owner' });
    await reply.pressSequentially('Done.', { delay: 5 });
    await reply.press('ControlOrMeta+Enter');
    await expect(a.getByRole('article', { name: /^Reply by Blake Member/ })).toContainText('Done.');
    await expectAccessible(a);
    problems.forEach((p) => p.assertClean());
  });

  test('320px: content stacks, properties collapse, nothing overflows', async () => {
    const { assertClean } = trackProblems(a, ALLOWED_CONSOLE);
    const issue = await createIssue('A rather long issue title that has to wrap on small phones');
    await a.setViewportSize({ width: 320, height: 720 });
    await openIssue(a, issue.identifier, issue.title);
    const overflow = await a.evaluate(() => {
      const main = document.querySelector('main')!;
      return {
        page: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        main: main.scrollWidth - main.clientWidth,
      };
    });
    expect(overflow).toEqual({ page: 0, main: 0 });
    const toggle = a.getByRole('button', { name: 'Properties' });
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await expect(a.getByRole('button', { name: /^Status:/ })).toBeVisible();
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await expect(a.getByRole('button', { name: /^Status:/ })).toBeHidden();
    await composer(a).scrollIntoViewIfNeeded();
    await expect(composer(a)).toBeVisible();
    await expectAccessible(a);
    await a.setViewportSize({ width: 1280, height: 720 });
    assertClean();
  });
});
