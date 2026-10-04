import { expect, test } from '@playwright/test';
import {
  createOrg,
  expectAccessible,
  latestEmail,
  linkFrom,
  login,
  register,
  trackProblems,
  uniqueEmail,
  PASSWORD,
} from '../helpers';

test.describe('authentication & onboarding', () => {
  test('register → onboarding → verify email → sign out → sign in', async ({ page, request }) => {
    const { assertClean } = trackProblems(page, [/WebSocket/, /status of 40[134]/]);
    const email = uniqueEmail('owner');

    await page.goto('/register');
    await expectAccessible(page);
    await register(page, { name: 'Ada Owner', email });
    const slug = await createOrg(page, `E2E Org ${Date.now()}`);
    await expect(page.getByRole('navigation', { name: 'Primary' }).first()).toBeVisible();
    await expect(page.getByText('Please verify your email address')).toBeVisible();

    const mail = await latestEmail(request, email, 'verify_email');
    await page.goto(linkFrom(mail.text, '/verify-email'));
    await expect(page.getByText('Your email is verified.')).toBeVisible();

    await page.goto(`/${slug}/settings/account`);
    await expect(page.getByRole('heading', { level: 1, name: 'My account' })).toBeVisible();
    await expect(page.getByText('Please verify your email address')).toHaveCount(0);
    await expectAccessible(page);

    // Sign out via the user menu, then sign back in with remember-me.
    await page.getByRole('button', { name: 'Account' }).first().click();
    await page.getByRole('menuitem', { name: 'Sign out' }).click();
    await page.waitForURL('**/login');
    await expectAccessible(page);
    await login(page, email);
    await page.waitForURL(new RegExp(`/${slug}/`));
    assertClean();
  });

  test('rejects bad credentials without revealing whether the account exists', async ({ page }) => {
    await login(page, uniqueEmail('nobody'), 'wrong password 123');
    await expect(
      page.getByRole('alert').filter({ hasText: 'Invalid email or password' }),
    ).toBeVisible();
    await expect(page).toHaveURL(/\/login/);
  });

  test('password reset via emailed link signs out everywhere', async ({
    page,
    request,
    browser,
  }) => {
    const email = uniqueEmail('reset');
    await register(page, { name: 'Reset Person', email });
    await createOrg(page, `Reset Org ${Date.now()}`);

    const other = await browser.newPage();
    await other.goto('/forgot-password');
    await other.getByLabel('Email').fill(email);
    await other.getByRole('button', { name: 'Send reset link' }).click();
    await expect(other.getByRole('status')).toContainText('reset link');
    const mail = await latestEmail(request, email, 'password_reset');
    await other.goto(linkFrom(mail.text, '/reset-password'));
    await other.getByLabel('New password').fill('a brand new password 99');
    await other.getByRole('button', { name: 'Reset password' }).click();
    await expect(other.getByRole('status')).toContainText('Your password was reset');

    // The first browser's session was revoked by the reset.
    await page.reload();
    await page.waitForURL(/\/login/);
    await login(page, email, 'a brand new password 99');
    await page.waitForURL(/\/inbox/);
    await other.close();
  });

  test('command palette and keyboard navigation', async ({ page }) => {
    await register(page, { name: 'Keyboard User', email: uniqueEmail('kbd') });
    const slug = await createOrg(page, `Kbd Org ${Date.now()}`);
    await page.keyboard.press('ControlOrMeta+k');
    const palette = page.getByRole('dialog');
    await expect(palette).toBeVisible();
    await page.keyboard.type('members');
    await page.keyboard.press('Escape');
    await expect(palette).toBeHidden();
    // "g s" goes to settings
    await page.locator('body').click();
    await page.keyboard.press('g');
    await page.keyboard.press('s');
    await page.waitForURL(new RegExp(`/${slug}/settings`));
    // "?" opens the shortcuts reference
    await page.keyboard.press('Shift+?');
    await expect(page.getByRole('dialog', { name: 'Keyboard shortcuts' })).toBeVisible();
  });

  test('mobile (320px) navigation drawer works', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await register(page, { name: 'Mobile User', email: uniqueEmail('mobile') });
    await createOrg(page, `Mobile Org ${Date.now()}`);
    await page.getByRole('button', { name: 'Open navigation' }).click();
    const drawer = page.getByRole('dialog');
    await expect(drawer.getByRole('link', { name: 'Settings' })).toBeVisible();
    await drawer.getByRole('link', { name: 'Settings' }).click();
    await page.waitForURL(/\/settings/);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(1);
  });
});

test.describe('invitations', () => {
  test('owner invites a member who accepts by email link', async ({ browser, request }) => {
    const ownerEmail = uniqueEmail('inv-owner');
    const memberEmail = uniqueEmail('inv-member');
    const a = await browser.newPage();
    await register(a, { name: 'Owner A', email: ownerEmail });
    const slug = await createOrg(a, `Invite Org ${Date.now()}`);
    await a.goto(`/${slug}/settings/members`);
    await a.getByRole('button', { name: 'Invite people' }).click();
    const dialog = a.getByRole('dialog', { name: 'Invite people' });
    await dialog.getByLabel('Email').fill(memberEmail);
    await dialog.getByRole('button', { name: 'Invite' }).click();
    await expect(a.getByText(`Invitation sent to ${memberEmail}`)).toBeVisible();

    const mail = await latestEmail(request, memberEmail, 'invitation');
    const b = await browser.newPage();
    await b.goto(linkFrom(mail.text, '/invite'));
    await b.getByRole('link', { name: 'Create account' }).click();
    await b.getByLabel('Full name').fill('Member B');
    await expect(b.getByLabel('Email')).toHaveValue(memberEmail);
    await b.getByLabel('Password').fill(PASSWORD);
    await b.getByRole('button', { name: 'Create account' }).click();
    await b.waitForURL(/\/invite\?token=/);
    await b.getByRole('button', { name: 'Continue' }).click();
    await b.waitForURL(new RegExp(`/${slug}/`));

    await a.reload();
    await expect(a.getByText('Member B')).toBeVisible();
    await a.close();
    await b.close();
  });

  test('an invited person accepts from onboarding once their email is verified', async ({
    browser,
    request,
  }) => {
    const ownerEmail = uniqueEmail('onb-owner');
    const memberEmail = uniqueEmail('onb-member');
    const a = await browser.newPage();
    await register(a, { name: 'Owner O', email: ownerEmail });
    const orgName = `Onboarding Invite Org ${Date.now()}`;
    const slug = await createOrg(a, orgName);
    await a.goto(`/${slug}/settings/members`);
    await a.getByRole('button', { name: 'Invite people' }).click();
    const dialog = a.getByRole('dialog', { name: 'Invite people' });
    await dialog.getByLabel('Email').fill(memberEmail);
    await dialog.getByRole('button', { name: 'Invite' }).click();
    await expect(a.getByText(`Invitation sent to ${memberEmail}`)).toBeVisible();

    // Registers directly (not through the link): unverified, so no invitations are listed yet.
    const contextB = await browser.newContext();
    const b = await contextB.newPage();
    const { assertClean } = trackProblems(b, [/WebSocket/, /status of 40[134]/]);
    await register(b, { name: 'Member M', email: memberEmail });
    await b.waitForURL('**/onboarding');
    await expect(b.getByText(/Verify your email address to see the invitations/)).toBeVisible();
    await expect(b.getByRole('region', { name: 'You have been invited' })).toHaveCount(0);

    const mail = await latestEmail(request, memberEmail, 'verify_email');
    await b.goto(linkFrom(mail.text, '/verify-email'));
    await expect(b.getByText('Your email is verified.')).toBeVisible();
    await b.goto('/onboarding');
    const invites = b.getByRole('region', { name: 'You have been invited' });
    await expect(invites).toContainText(orgName);
    await expect(invites).toContainText('Invited by Owner O');
    await expectAccessible(b);
    await invites.getByRole('button', { name: `Accept the invitation to ${orgName}` }).click();
    await b.waitForURL(new RegExp(`/${slug}/`));
    await expect(b.getByRole('navigation', { name: 'Primary' }).first()).toBeVisible();

    await a.reload();
    await expect(a.getByText('Member M')).toBeVisible();
    assertClean();
    await a.close();
    await contextB.close();
  });
});
