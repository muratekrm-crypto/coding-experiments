import { expect, test, type Browser, type Page } from '@playwright/test';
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
 * Chat, end to end with two people in two browser contexts: live messages, typing indicator,
 * reactions, threads, unread badges for a direct message, message search deep links,
 * accessibility and the 320px layout.
 */

const ALLOWED_CONSOLE = [/WebSocket/, /status of 40[134]/];

async function inviteMember(
  owner: Page,
  browser: Browser,
  request: Parameters<typeof latestEmail>[0],
  slug: string,
  name: string,
): Promise<Page> {
  const email = uniqueEmail('chat-member');
  await owner.goto(`/${slug}/settings/members`);
  await owner.getByRole('button', { name: 'Invite people' }).click();
  const dialog = owner.getByRole('dialog', { name: 'Invite people' });
  await dialog.getByLabel('Email').fill(email);
  await dialog.getByRole('button', { name: 'Invite' }).click();
  await expect(owner.getByText(`Invitation sent to ${email}`)).toBeVisible();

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

const feed = (page: Page) => page.getByRole('feed').first();
const message = (page: Page, text: string) =>
  feed(page).getByRole('article').filter({ hasText: text });
const composer = (page: Page, name: RegExp) => page.getByRole('textbox', { name });
const sidebar = (page: Page) => page.getByRole('navigation', { name: 'Primary' }).first();

test.describe('chat', () => {
  test('two people chat live: typing, messages, reactions, threads, DM unread, search', async ({
    browser,
    request,
  }) => {
    test.setTimeout(240_000);
    const run = Date.now().toString(36);

    // ---------------------------------------------------------------- setup: org with 2 people
    const aContext = await browser.newContext();
    const a = await aContext.newPage();
    const aProblems = trackProblems(a, ALLOWED_CONSOLE);
    await register(a, { name: 'Ada Owner', email: uniqueEmail('chat-owner') });
    const slug = await createOrg(a, `Chat Org ${run}`);
    const b = await inviteMember(a, browser, request, slug, 'Bo Member');
    const bProblems = trackProblems(b, ALLOWED_CONSOLE);

    // ------------------------------------------------------------- both land in #general
    await a.goto(`/${slug}/chat`);
    await a.waitForURL(/\/chat\/[0-9a-f-]{36}$/);
    await expect(a.getByRole('heading', { level: 1, name: 'general' })).toBeVisible();
    const general = a.url();
    await b.goto(`/${slug}/chat`);
    await b.waitForURL(general);
    await expect(sidebar(b).getByRole('link', { name: /general/ })).toHaveAttribute(
      'aria-current',
      'page',
    );

    // ------------------------------------------------------------------- typing indicator
    await composer(b, /Message #general/).click();
    await b.keyboard.type(`Hello Ada ${run}`, { delay: 25 });
    await expect(a.getByText('Bo Member is typing…')).toBeVisible();

    // ------------------------------------------------------------- live message (Enter sends)
    await b.keyboard.press('Enter');
    await expect(message(a, `Hello Ada ${run}`)).toBeVisible();
    await expect(message(b, `Hello Ada ${run}`)).toHaveCount(1); // optimistic copy reconciled
    await expect(a.getByText('Bo Member is typing…')).toBeHidden();

    // Shift+Enter makes a new line instead of sending.
    await composer(a, /Message #general/).click();
    await a.keyboard.type('Line one');
    await a.keyboard.press('Shift+Enter');
    await a.keyboard.type(`line two ${run}`);
    await a.keyboard.press('Enter');
    await expect(message(b, `line two ${run}`)).toContainText('Line one');

    // ------------------------------------------------------------------------ reactions
    const bosMessageOnA = message(a, `Hello Ada ${run}`);
    await bosMessageOnA.hover();
    await bosMessageOnA.getByRole('button', { name: 'React with 👍' }).click();
    await expect(
      message(b, `Hello Ada ${run}`).getByRole('button', { name: '👍 1 reaction' }),
    ).toBeVisible();
    await expect(
      bosMessageOnA.getByRole('button', { name: '👍 1 reaction, including you' }),
    ).toHaveAttribute('aria-pressed', 'true');

    // ------------------------------------------------------------------------- threads
    await bosMessageOnA.hover();
    await bosMessageOnA.getByRole('button', { name: 'Reply in thread' }).click();
    await a.waitForURL(/thread=/);
    const aThread = a.getByRole('complementary', { name: 'Thread' });
    await aThread.getByRole('textbox', { name: 'Reply…' }).click();
    await a.keyboard.type(`First reply ${run}`);
    await a.keyboard.press('Enter');
    await expect(
      aThread.getByRole('article').filter({ hasText: `First reply ${run}` }),
    ).toBeVisible();

    const replies = message(b, `Hello Ada ${run}`).getByRole('button', { name: /1 reply/ });
    await expect(replies).toBeVisible();
    await replies.click();
    const bThread = b.getByRole('complementary', { name: 'Thread' });
    await expect(
      bThread.getByRole('article').filter({ hasText: `First reply ${run}` }),
    ).toBeVisible();
    await aThread.getByRole('textbox', { name: 'Reply…' }).click();
    await a.keyboard.type(`Second reply ${run}`);
    await a.keyboard.press('Enter');
    await expect(
      bThread.getByRole('article').filter({ hasText: `Second reply ${run}` }),
    ).toBeVisible();
    await expect(
      message(b, `Hello Ada ${run}`).getByRole('button', { name: /2 replies/ }),
    ).toBeVisible();

    await expectAccessible(a);
    await b.getByRole('button', { name: 'Close thread' }).click();
    await a.getByRole('button', { name: 'Close thread' }).click();

    // ------------------------------------------------------------ DM with an unread badge
    await sidebar(a).getByRole('button', { name: 'New message' }).click();
    const dm = a.getByRole('dialog', { name: 'New message' });
    await dm.getByRole('searchbox').fill('Bo');
    await dm.getByRole('checkbox', { name: /Bo Member/ }).click();
    await dm.getByRole('button', { name: 'Start conversation' }).click();
    await expect(a.getByRole('heading', { level: 1, name: 'Bo Member' })).toBeVisible();
    await composer(a, /Message Bo Member/).click();
    await a.keyboard.type(`Psst ${run}`);
    await a.keyboard.press('Enter');

    const dmLink = sidebar(b).getByRole('link', { name: /Ada Owner/ });
    await expect(dmLink).toContainText('1');
    await expect(dmLink).toHaveAccessibleName(/1 unread message/);
    await dmLink.click();
    await expect(message(b, `Psst ${run}`)).toBeVisible();
    await expect(dmLink).not.toHaveAccessibleName(/unread/);

    // ----------------------------------------------------- search → deep link to the message
    await b.goto(general);
    await b.getByRole('button', { name: 'Search messages' }).click();
    const search = b.getByRole('dialog', { name: 'Search messages' });
    await search.getByRole('searchbox', { name: 'Search messages' }).fill(`two ${run}`);
    await search.getByRole('button', { name: new RegExp(`line two ${run}`) }).click();
    await b.waitForURL(/\?message=/);
    await expect(message(b, `line two ${run}`)).toBeVisible();

    // ----------------------------------------------------------- 320px: thread full screen
    await b.setViewportSize({ width: 320, height: 640 });
    await message(b, `Hello Ada ${run}`)
      .getByRole('button', { name: /2 replies/ })
      .click();
    await expect(b.getByRole('complementary', { name: 'Thread' })).toBeVisible();
    const overflow = await b.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(1);

    aProblems.assertClean();
    bProblems.assertClean();
    await aContext.close();
    await b.context().close();
  });

  test('channel browser: create a private channel, edit and delete own message', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    const run = Date.now().toString(36);
    await register(page, { name: 'Solo Owner', email: uniqueEmail('chat-solo') });
    const slug = await createOrg(page, `Solo Chat ${run}`);
    await page.goto(`/${slug}/chat`);
    await page.waitForURL(/\/chat\/[0-9a-f-]{36}$/);

    await sidebar(page).getByRole('button', { name: 'Add channels' }).click();
    await page.getByRole('menuitem', { name: 'Create a channel' }).click();
    const dialog = page.getByRole('dialog', { name: 'Create a channel' });
    await dialog.getByLabel('Name').fill(`Plan ${run}`);
    await expect(dialog.getByLabel('Name')).toHaveValue(`plan-${run}`);
    await dialog.getByLabel(/^Private/).check();
    await dialog.getByRole('button', { name: 'Create channel' }).click();
    await expect(
      page.getByRole('heading', { level: 1, name: new RegExp(`plan-${run}`) }),
    ).toBeVisible();
    await expect(
      sidebar(page).getByRole('link', { name: new RegExp(`Private channel: plan-${run}`) }),
    ).toBeVisible();

    await composer(page, /Message #plan/).click();
    await page.keyboard.type(`Draft ${run}`);
    await page.keyboard.press('Enter');
    await expect(message(page, `Draft ${run}`)).toBeVisible();
    await expect(message(page, `Draft ${run}`).getByText('Sending…')).toHaveCount(0);

    // ↑ in the empty composer edits the last (confirmed) message.
    await page.keyboard.press('ArrowUp');
    await expect(page.getByRole('textbox', { name: 'Edit message' })).toBeFocused();
    await page.keyboard.type(' v2');
    await page.keyboard.press('Enter');
    await expect(message(page, `Draft ${run} v2`)).toContainText('(edited)');

    const own = message(page, `Draft ${run} v2`);
    await own.hover();
    await own.getByRole('button', { name: 'More actions' }).click();
    await page.getByRole('menuitem', { name: 'Delete message' }).click();
    await page
      .getByRole('dialog', { name: 'Delete message?' })
      .getByRole('button', { name: 'Delete message' })
      .click();
    await expect(feed(page).getByText('This message was deleted.')).toBeVisible();
    await expectAccessible(page);
  });
});
