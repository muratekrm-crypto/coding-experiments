import { createHmac, timingSafeEqual } from 'node:crypto';
import { createServer, type IncomingHttpHeaders, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { expect, test, type Page } from '@playwright/test';
import {
  API,
  createOrg,
  expectAccessible,
  latestEmail,
  linkFrom,
  login,
  PASSWORD,
  register,
  trackProblems,
  uniqueEmail,
} from '../helpers';

interface Received {
  headers: IncomingHttpHeaders;
  body: string;
}

/** A local webhook receiver (WEBHOOKS_ALLOW_PRIVATE_URLS is on in E2E). */
async function startReceiver(): Promise<{ url: string; received: Received[]; server: Server }> {
  const received: Received[] = [];
  const server = createServer((req, res) => {
    let body = '';
    req.setEncoding('utf8');
    req.on('data', (chunk: string) => (body += chunk));
    req.on('end', () => {
      received.push({ headers: req.headers, body });
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end('{"ok":true}');
    });
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;
  return { url: `http://127.0.0.1:${port}/hooks/nexus`, received, server };
}

/** Verify `Nexus-Signature: t=<unix>,v1=<hex>` = HMAC-SHA256(secret, `${t}.${rawBody}`). */
function signatureValid(secret: string, header: string | undefined, body: string): boolean {
  if (!header) return false;
  const parts = Object.fromEntries(
    header.split(',').map((p) => p.trim().split('=') as [string, string]),
  );
  const t = Number(parts.t);
  if (!Number.isInteger(t) || Math.abs(Date.now() / 1000 - t) > 300 || !parts.v1) return false;
  const expected = createHmac('sha256', secret).update(`${t}.${body}`).digest();
  const got = Buffer.from(parts.v1, 'hex');
  return got.length === expected.length && timingSafeEqual(got, expected);
}

async function orgIdOf(page: Page, slug: string): Promise<string> {
  const res = await page.request.get('/api/v1/auth/me');
  const me = (await res.json()) as { memberships: Array<{ slug: string; organizationId: string }> };
  return me.memberships.find((m) => m.slug === slug)!.organizationId;
}

async function stateNames(page: Page, group: string): Promise<string[]> {
  const items = page.getByRole('list', { name: group, exact: true }).getByRole('listitem');
  return (
    await items.evaluateAll((els) => els.map((el) => el.getAttribute('data-testid') ?? ''))
  ).map((id) => id.replace(/^state-/, ''));
}

test.describe('settings & administration', () => {
  test('admin configures a team, workflow, labels, API key and webhook; audit log; member is restricted', async ({
    page,
    request,
    browser,
  }) => {
    test.setTimeout(240_000);
    // 409 is expected: the duplicate label below is rejected by the API on purpose.
    const { assertClean } = trackProblems(page, [/WebSocket/, /status of 40[1349]/]);
    const ownerEmail = uniqueEmail('settings-owner');
    await register(page, { name: 'Ada Admin', email: ownerEmail });
    const slug = await createOrg(page, `Settings Org ${Date.now()}`);
    const orgId = await orgIdOf(page, slug);

    // ------------------------------------------------------------------ create a team
    await page.goto(`/${slug}/settings/teams`);
    await expect(page.getByRole('heading', { level: 1, name: 'Teams' })).toBeVisible();
    await page.getByRole('button', { name: 'Create team' }).click();
    const createTeam = page.getByRole('dialog', { name: 'Create team' });
    await createTeam.getByLabel('Team name').fill('Quality Assurance');
    const keyInput = createTeam.getByLabel('Key');
    await expect(keyInput).toHaveValue('QA'); // suggested from the name
    await keyInput.fill('9');
    await expect(
      createTeam.getByText('Use 2–6 letters or digits, starting with a letter'),
    ).toBeVisible();
    await expect(createTeam.getByRole('button', { name: 'Create team' })).toBeDisabled();
    await keyInput.fill('qat');
    await expect(keyInput).toHaveValue('QAT');
    await expectAccessible(page);
    await createTeam.getByRole('button', { name: 'Create team' }).click();
    await page.waitForURL(/\/settings\/teams\/[0-9a-f-]{36}/);
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Quality Assurance');

    // ------------------------------------------------------------------ edit the workflow
    await page.getByRole('tab', { name: 'Workflow' }).click();
    await expect(page).toHaveURL(/tab=workflow/);
    await expect.poll(() => stateNames(page, 'Started')).toEqual(['In Progress', 'In Review']);
    await page.getByRole('button', { name: 'Add state to Started' }).click();
    const addState = page.getByRole('dialog', { name: 'Add workflow state' });
    await addState.getByLabel('Name').fill('in review');
    await addState.getByRole('button', { name: 'Add state' }).click();
    // Client-side validation mirrors the server rules (duplicate names are case-insensitive).
    await expect(addState.getByText('A state named “in review” already exists.')).toBeVisible();
    await addState.getByLabel('Name').fill('QA Review');
    await addState.getByRole('button', { name: 'Violet' }).click();
    await addState.getByRole('button', { name: 'Add state' }).click();
    await expect(addState).toBeHidden();
    await expect
      .poll(() => stateNames(page, 'Started'))
      .toEqual(['In Progress', 'In Review', 'QA Review']);

    // Reorder with the keyboard-accessible move buttons (announced politely).
    await page.getByRole('button', { name: 'Move QA Review up' }).click();
    await expect
      .poll(() => stateNames(page, 'Started'))
      .toEqual(['In Progress', 'QA Review', 'In Review']);
    await expect(
      page
        .getByRole('status')
        .filter({ hasText: 'QA Review moved to position 2 of 3 in Started.' }),
    ).toHaveCount(1);
    // …and with the drag handle's keyboard support (Space, ArrowUp, Space).
    // (dnd-kit attaches its key listeners and measures on the next tick: pause like a person would.)
    await page.getByRole('button', { name: 'Reorder QA Review' }).focus();
    for (const key of ['Space', 'ArrowUp', 'Space']) {
      await page.keyboard.press(key);
      await page.waitForTimeout(250);
    }
    await expect
      .poll(() => stateNames(page, 'Started'))
      .toEqual(['QA Review', 'In Progress', 'In Review']);
    // Set "Todo" as the default state.
    await page.getByRole('button', { name: 'Make “Todo” the default state' }).click();
    await expect(page.getByTestId('state-Todo')).toContainText('Default');
    await expect(page.getByTestId('state-Backlog')).not.toContainText('Default');
    // The only completed state cannot be deleted (validated before calling the API).
    await page.getByRole('button', { name: 'Delete Done' }).click();
    const del = page.getByRole('dialog', { name: 'Delete “Done”?' });
    await expect(del.getByText('A workflow needs at least one Completed state.')).toBeVisible();
    await expect(del.getByRole('button', { name: 'Delete' })).toBeDisabled();
    await del.getByRole('button', { name: 'Cancel' }).click();
    // Persisted on the server.
    await page.reload();
    await expect
      .poll(() => stateNames(page, 'Started'))
      .toEqual(['QA Review', 'In Progress', 'In Review']);
    await expect(page.getByTestId('state-Todo')).toContainText('Default');
    await expectAccessible(page);

    // ------------------------------------------------------------------ labels
    await page.goto(`/${slug}/settings/labels`);
    await page.getByRole('button', { name: 'New label' }).click();
    const labelDialog = page.getByRole('dialog', { name: 'New label' });
    await labelDialog.getByLabel('Name').fill('Regression');
    await labelDialog.getByRole('button', { name: 'Red' }).click();
    await labelDialog.getByLabel('Description').fill('Something that used to work');
    await labelDialog.getByRole('button', { name: 'New label' }).click();
    await expect(page.getByRole('list', { name: 'Labels' })).toContainText('Regression');
    await page.getByRole('button', { name: 'New label' }).click();
    await labelDialog.getByLabel('Name').fill('regression');
    await labelDialog.getByRole('button', { name: 'New label' }).click();
    await expect(labelDialog.getByRole('alert')).toBeVisible(); // 409: name taken
    await labelDialog.getByRole('button', { name: 'Cancel' }).click();
    await expectAccessible(page);

    // ------------------------------------------------------------------ API key
    await page.goto(`/${slug}/settings/api-keys`);
    await page.getByRole('button', { name: 'Create API key' }).click();
    const keyDialog = page.getByRole('dialog', { name: 'Create API key' });
    await keyDialog.getByLabel('Name').fill('E2E automation');
    await keyDialog.getByRole('checkbox', { name: 'Issues' }).click();
    await keyDialog.getByRole('button', { name: 'Create API key' }).click();
    const reveal = page.getByRole('dialog', { name: 'API key “E2E automation” created' });
    const apiKey = await reveal.getByLabel('API key', { exact: true }).inputValue();
    expect(apiKey).toMatch(/^nxk_[a-z2-7]{8}_/);
    await expectAccessible(page);
    // The key works against the REST API.
    const teamsRes = await request.get(`${API}/api/v1/orgs/${orgId}/teams`, {
      headers: { Authorization: `Bearer ${apiKey}` },
    });
    expect(teamsRes.status()).toBe(200);
    expect(JSON.stringify(await teamsRes.json())).toContain('Quality Assurance');
    // Shown once: gone from the DOM after closing.
    await reveal.getByRole('button', { name: 'I have copied it' }).click();
    await expect(reveal).toBeHidden();
    expect(await page.content()).not.toContain(apiKey);
    const keyList = page.getByRole('list', { name: 'API keys' });
    await expect(keyList).toContainText('E2E automation');
    await expect(keyList).toContainText(`${apiKey.split('_').slice(0, 2).join('_')}_…`);

    // ------------------------------------------------------------------ webhook
    const receiver = await startReceiver();
    try {
      await page.goto(`/${slug}/settings/webhooks`);
      await page.getByRole('button', { name: 'Add endpoint' }).click();
      const hookDialog = page.getByRole('dialog', { name: 'Add endpoint' });
      await hookDialog.getByLabel('Endpoint URL').fill(receiver.url);
      await hookDialog.getByRole('checkbox', { name: 'All Issues events' }).click();
      await expect(hookDialog.getByText('5 events selected')).toBeVisible();
      await hookDialog.getByRole('checkbox', { name: 'team.created' }).click();
      await expect(hookDialog.getByText('6 events selected')).toBeVisible();
      await expectAccessible(page);
      await hookDialog.getByRole('button', { name: 'Add endpoint' }).click();
      const secretDialog = page.getByRole('dialog', { name: 'Webhook signing secret' });
      const secret = await secretDialog.getByLabel('Signing secret', { exact: true }).inputValue();
      expect(secret).toMatch(/^whsec_/);
      await secretDialog.getByRole('button', { name: 'I have copied it' }).click();
      await page.waitForURL(/\/settings\/webhooks\/[0-9a-f-]{36}/);
      expect(await page.content()).not.toContain(secret);

      await page.getByRole('button', { name: 'Send test event' }).click();
      const delivery = page.getByRole('dialog', { name: 'Delivery' });
      await expect(delivery.getByText('Succeeded')).toBeVisible();
      await expect(delivery.getByText('HTTP 200').first()).toBeVisible();
      await expectAccessible(page);
      await delivery.getByRole('button', { name: 'Close' }).last().click();

      await expect.poll(() => receiver.received.length).toBeGreaterThan(0);
      const ping = receiver.received.find((r) => JSON.parse(r.body).type === 'ping')!;
      expect(ping).toBeTruthy();
      expect(signatureValid(secret, ping.headers['nexus-signature'] as string, ping.body)).toBe(
        true,
      );
      expect(
        signatureValid('whsec_wrong', ping.headers['nexus-signature'] as string, ping.body),
      ).toBe(false);
      // Deliveries history lists the ping.
      await expect(
        page
          .getByRole('region', { name: 'Delivery history' })
          .getByRole('cell', { name: 'ping', exact: true }),
      ).toBeVisible();
    } finally {
      receiver.server.close();
    }

    // ------------------------------------------------------------------ audit log
    await page.goto(`/${slug}/settings/audit-log`);
    const audit = page.getByRole('region', { name: 'Audit log' });
    await expect(audit.getByText('api_key.created')).toBeVisible();
    await expect(audit.getByText('webhook.created')).toBeVisible();
    await expect(audit.getByText('org.created')).toBeVisible();
    await page.getByLabel('Area').selectOption({ label: 'API keys' });
    await expect(page).toHaveURL(/action=api_key\./);
    await expect(audit.getByText('api_key.created')).toBeVisible();
    await expect(audit.getByText('webhook.created')).toHaveCount(0);
    await audit.getByRole('button', { name: 'Show details of api_key.created' }).click();
    await expect(audit).toContainText('"name": "E2E automation"');
    await expectAccessible(page);

    // ------------------------------------------------------------------ member is restricted
    const memberEmail = uniqueEmail('settings-member');
    await page.goto(`/${slug}/settings/members`);
    await page.getByRole('button', { name: 'Invite people' }).click();
    const invite = page.getByRole('dialog', { name: 'Invite people' });
    await invite.getByLabel('Email').fill(memberEmail);
    await invite.getByRole('button', { name: 'Invite' }).click();
    await expect(page.getByText(`Invitation sent to ${memberEmail}`)).toBeVisible();
    const mail = await latestEmail(request, memberEmail, 'invitation');
    const memberContext = await browser.newContext();
    const member = await memberContext.newPage();
    await member.goto(linkFrom(mail.text, '/invite'));
    await member.getByRole('link', { name: 'Create account' }).click();
    await member.getByLabel('Full name').fill('Mo Member');
    await member.getByLabel('Password').fill(PASSWORD);
    await member.getByRole('button', { name: 'Create account' }).click();
    await member.waitForURL(/\/invite\?token=/);
    await member.getByRole('button', { name: 'Continue' }).click();
    await member.waitForURL(new RegExp(`/${slug}/`));

    await member.goto(`/${slug}/settings/teams`);
    const nav = member.getByRole('navigation', { name: 'Settings' });
    await expect(nav.getByRole('link', { name: 'API keys' })).toBeVisible();
    for (const section of ['Webhooks', 'Integrations', 'Audit log']) {
      await expect(nav.getByRole('link', { name: section })).toHaveCount(0);
    }
    for (const path of ['webhooks', 'integrations', 'audit-log']) {
      await member.goto(`/${slug}/settings/${path}`);
      await expect(member.getByRole('heading', { name: 'No access' })).toBeVisible();
    }
    // Members see the team but cannot edit its workflow.
    await member.goto(`/${slug}/settings/teams`);
    await member.getByRole('link', { name: /Quality Assurance/ }).click();
    await member.getByRole('tab', { name: 'Workflow' }).click();
    await expect(
      member.getByText('You can view these settings but not change them.'),
    ).toBeVisible();
    await expect(member.getByRole('button', { name: 'Move QA Review up' })).toHaveCount(0);
    await expectAccessible(member);
    await memberContext.close();
    assertClean();
  });
});

test.describe('profile preferences', () => {
  test('language, time zone and theme follow the profile to a new browser', async ({ browser }) => {
    const email = uniqueEmail('prefs');
    const device = {
      locale: 'en-US',
      timezoneId: 'America/New_York',
      colorScheme: 'light',
    } as const;
    const first = await browser.newContext(device);
    const a = await first.newPage();
    await register(a, { name: 'Pref User', email });
    const slug = await createOrg(a, `Prefs Org ${Date.now()}`);
    await a.goto(`/${slug}/settings/account`);
    await expect(a.getByRole('heading', { level: 1, name: 'My account' })).toBeVisible();
    await a.getByLabel('Language').selectOption('tr');
    await a.getByLabel('Theme').selectOption('dark');
    await a.getByLabel('Time zone').selectOption('Asia/Tokyo');
    await a.getByRole('button', { name: 'Save', exact: true }).first().click();
    // Applied right away, without a reload.
    await expect(a.getByRole('heading', { level: 1, name: 'Hesabım' })).toBeVisible();
    await expect(a.locator('html')).toHaveAttribute('lang', 'tr');
    await expect(a.locator('html')).toHaveClass(/dark/);
    await first.close();

    // A brand-new browser (English, light, New York) adopts the profile after signing in.
    const second = await browser.newContext(device);
    const b = await second.newPage();
    const { assertClean } = trackProblems(b, [/WebSocket/, /status of 40[134]/]);
    await login(b, email);
    await b.waitForURL(new RegExp(`/${slug}/`));
    await expect(b.locator('html')).toHaveAttribute('lang', 'tr');
    await expect(b.locator('html')).toHaveClass(/dark/);
    await expect(b.getByRole('link', { name: 'Gelen kutusu' }).first()).toBeVisible();
    // Times are shown in the profile time zone, not the browser's.
    await b.goto(`/${slug}/settings/audit-log`);
    await expect(b.getByText(/Asia\/Tokyo/).first()).toBeVisible();
    // The next server render already uses the profile language (no English flash).
    const html = await (await b.request.get(`/${slug}/inbox`)).text();
    expect(html).toMatch(/<html[^>]*lang="tr"/);
    assertClean();
    await second.close();
  });
});
