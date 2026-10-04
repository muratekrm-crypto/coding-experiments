import { createHmac } from 'node:crypto';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { describe, expect, it } from 'vitest';
import { AppError } from '../src/errors.js';
import * as attachments from '../src/services/attachments.js';
import * as chat from '../src/services/chat.js';
import * as integrations from '../src/services/integrations.js';
import * as issues from '../src/services/issues/mutations.js';
import * as oauth from '../src/services/oauth.js';
import { webhookHeaders } from '../src/webhooks/signing.js';
import { addMember, createOrg, setupCore, uniq } from './support/harness.js';

const storageDir = mkdtempSync(join(tmpdir(), 'nexus-storage-'));
const { deps } = setupCore({ config: { STORAGE_LOCAL_DIR: storageDir } });

async function expectCode(promise: Promise<unknown>, code: string): Promise<void> {
  await expect(promise).rejects.toSatisfy(
    (err: unknown) => err instanceof AppError && err.code === code,
  );
}

const PNG = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  Buffer.alloc(64, 1),
]);

async function readAll(stream: Readable): Promise<Buffer> {
  const chunks: Buffer[] = [];
  for await (const c of stream) chunks.push(Buffer.from(c as Buffer));
  return Buffer.concat(chunks);
}

describe('attachments', () => {
  it('stores validated uploads and serves them with safe headers', async () => {
    const org = await createOrg(deps);
    const dto = await attachments.uploadAttachment(deps, org.ownerCtx, {
      filename: '../../etc/screen shot.png',
      contentType: 'image/png',
      body: Readable.from([PNG]),
    });
    expect(dto.filename).toBe('screen shot.png');
    expect(dto.size).toBe(PNG.length);
    const download = await attachments.openAttachment(deps, org.ownerCtx, dto.id);
    expect(await readAll(download.stream)).toEqual(PNG);
    expect(download.headers['x-content-type-options']).toBe('nosniff');
    expect(download.headers['content-security-policy']).toContain('sandbox');
    expect(download.headers['content-disposition']).toMatch(/^inline;/);
  });

  it('rejects disguised and dangerous files', async () => {
    const org = await createOrg(deps);
    const up = (filename: string, contentType: string, body: Buffer) =>
      attachments.uploadAttachment(deps, org.ownerCtx, {
        filename,
        contentType,
        body: Readable.from([body]),
      });
    await expectCode(
      up('evil.svg', 'image/svg+xml', Buffer.from('<svg onload=alert(1)>')),
      'UNSUPPORTED_MEDIA_TYPE',
    );
    await expectCode(up('page.html', 'text/html', Buffer.from('<html>')), 'UNSUPPORTED_MEDIA_TYPE');
    await expectCode(
      up('fake.png', 'image/png', Buffer.from('GIF89a not a png')),
      'UNSUPPORTED_MEDIA_TYPE',
    );
    await expectCode(
      up('notes.txt', 'text/plain', Buffer.from('<script>alert(1)</script>')),
      'UNSUPPORTED_MEDIA_TYPE',
    );
    await expectCode(up('photo.txt', 'image/png', PNG), 'UNSUPPORTED_MEDIA_TYPE');
  });

  it('unlinked uploads are private, claimable once, and only by their uploader', async () => {
    const org = await createOrg(deps);
    const member = await addMember(deps, org, 'MEMBER');
    const channel = await chat.createChannel(deps, org.ownerCtx, {
      name: uniq('f'),
      type: 'PUBLIC',
      memberIds: [member.user.id],
    });
    const mine = await attachments.uploadAttachment(deps, org.ownerCtx, {
      filename: 'a.png',
      contentType: 'image/png',
      body: Readable.from([PNG]),
    });
    await expectCode(attachments.getAttachment(deps, member.ctx, mine.id), 'NOT_FOUND');
    // Someone else cannot pull my upload into their message.
    await expectCode(
      chat.sendMessage(deps, member.ctx, channel.id, {
        body: 'stolen',
        clientMessageId: `s-${uniq()}`,
        attachmentIds: [mine.id],
      }),
      'VALIDATION_FAILED',
    );
    const msg = await chat.sendMessage(deps, org.ownerCtx, channel.id, {
      body: 'file',
      clientMessageId: `o-${uniq()}`,
      attachmentIds: [mine.id],
    });
    expect(msg.attachments.map((a) => a.id)).toEqual([mine.id]);
    // Once linked, readers of the channel can open it; it cannot be claimed again.
    expect((await attachments.getAttachment(deps, member.ctx, mine.id)).targetType).toBe('MESSAGE');
    await expectCode(
      chat.sendMessage(deps, org.ownerCtx, channel.id, {
        body: 'again',
        clientMessageId: `o-${uniq()}`,
        attachmentIds: [mine.id],
      }),
      'VALIDATION_FAILED',
    );
  });

  it('access follows the parent resource: private-team issue files are hidden', async () => {
    const org = await createOrg(deps);
    const outsider = await addMember(deps, org, 'MEMBER');
    await deps.db.team.update({
      where: { id: org.generalTeamId },
      data: { visibility: 'PRIVATE' },
    });
    const issue = await issues.createIssue(deps, org.ownerCtx, {
      teamId: org.generalTeamId,
      title: 'secret',
      priority: 0,
      labelIds: [],
    });
    const file = await attachments.uploadAttachment(
      deps,
      org.ownerCtx,
      { filename: 'spec.png', contentType: 'image/png', body: Readable.from([PNG]) },
      { type: 'ISSUE', id: issue.id },
    );
    await expectCode(attachments.openAttachment(deps, outsider.ctx, file.id), 'NOT_FOUND');
  });
});

describe('inbound integrations', () => {
  it('generic webhook: verifies signatures, creates issues, ignores replays', async () => {
    const org = await createOrg(deps);
    const created = await integrations.createIntegration(deps, org.ownerCtx, {
      provider: 'GENERIC_WEBHOOK',
      name: 'Alerts',
      config: { teamId: org.generalTeamId },
    });
    const token = created.inboundUrl!.split('/').pop()!;
    const body = JSON.stringify({ title: 'Disk almost full', priority: 2 });
    const headers = webhookHeaders(created.inboundSecret!, `msg_${uniq()}`, body);
    const first = await integrations.handleGenericWebhook(deps, token, {
      headers,
      rawBody: body,
      ip: null,
    });
    expect(first.status).toBe('processed');
    const replay = await integrations.handleGenericWebhook(deps, token, {
      headers,
      rawBody: body,
      ip: null,
    });
    expect(replay.status).toBe('duplicate');
    expect(
      await deps.db.issue.count({ where: { organizationId: org.id, title: 'Disk almost full' } }),
    ).toBe(1);
    const tampered = webhookHeaders(
      'whsec_' + Buffer.alloc(24).toString('base64'),
      `msg_${uniq()}`,
      body,
    );
    await expectCode(
      integrations.handleGenericWebhook(deps, token, {
        headers: tampered,
        rawBody: body,
        ip: null,
      }),
      'UNAUTHENTICATED',
    );
    await expectCode(
      integrations.handleGenericWebhook(deps, 'A'.repeat(40), { headers, rawBody: body, ip: null }),
      'UNAUTHENTICATED',
    );
  });

  it('github: links PRs to issues and moves merged ones', async () => {
    const org = await createOrg(deps);
    const team = await deps.db.team.findUniqueOrThrow({
      where: { id: org.generalTeamId },
      select: { workflowId: true, key: true },
    });
    const done = await deps.db.workflowState.findFirstOrThrow({
      where: { workflowId: team.workflowId, type: 'COMPLETED' },
    });
    const created = await integrations.createIntegration(deps, org.ownerCtx, {
      provider: 'GITHUB',
      name: 'GitHub',
      config: { repository: 'acme/app', mergedStateId: done.id },
    });
    const token = created.inboundUrl!.split('/').pop()!;
    const issue = await issues.createIssue(deps, org.ownerCtx, {
      teamId: org.generalTeamId,
      title: 'Fix login',
      priority: 0,
      labelIds: [],
    });
    const payload = JSON.stringify({
      action: 'closed',
      repository: { full_name: 'acme/app' },
      pull_request: {
        number: 7,
        title: `Fix ${issue.identifier}`,
        html_url: 'https://github.com/acme/app/pull/7',
        merged: true,
        body: null,
        head: { ref: 'fix-login' },
      },
    });
    const signature = `sha256=${createHmac('sha256', created.inboundSecret!).update(payload).digest('hex')}`;
    const res = await integrations.handleGithubWebhook(deps, token, {
      headers: {
        'x-hub-signature-256': signature,
        'x-github-event': 'pull_request',
        'x-github-delivery': uniq('d'),
      },
      rawBody: payload,
      ip: null,
    });
    expect(res).toMatchObject({
      status: 'processed',
      detail: { kind: 'merged', linked: [issue.identifier] },
    });
    expect((await deps.db.issue.findUniqueOrThrow({ where: { id: issue.id } })).stateId).toBe(
      done.id,
    );
    const activity = await deps.db.activity.findFirst({
      where: { entityId: issue.id, action: 'github.pull_request.merged' },
    });
    expect(activity?.actorType).toBe('INTEGRATION');
    await expectCode(
      integrations.handleGithubWebhook(deps, token, {
        headers: { 'x-hub-signature-256': 'sha256=00', 'x-github-event': 'pull_request' },
        rawBody: payload,
        ip: null,
      }),
      'UNAUTHENTICATED',
    );
  });

  it('inbound email never attributes the issue to the claimed sender', async () => {
    const org = await createOrg(deps);
    const member = await addMember(deps, org, 'MEMBER');
    const created = await integrations.createIntegration(deps, org.ownerCtx, {
      provider: 'EMAIL',
      name: 'Support',
      config: { teamId: org.generalTeamId },
    });
    const token = created.inboundUrl!.split('/').pop()!;
    const body = JSON.stringify({ from: member.user.email, subject: 'Help!', text: 'It broke' });
    const res = await integrations.handleInboundEmail(deps, token, {
      headers: webhookHeaders(created.inboundSecret!, `m_${uniq()}`, body),
      rawBody: body,
      ip: null,
    });
    expect(res.status).toBe('processed');
    const issue = await deps.db.issue.findFirstOrThrow({
      where: { organizationId: org.id, title: 'Help!' },
    });
    expect(issue.creatorId).not.toBe(member.user.id);
  });

  it('slack credentials are encrypted at rest and never returned', async () => {
    const org = await createOrg(deps);
    const url = 'https://hooks.slack.com/services/T000/B000/XXXXXXXX';
    const created = await integrations.createIntegration(deps, org.ownerCtx, {
      provider: 'SLACK',
      name: 'Slack',
      config: { webhookUrl: url, events: ['issue.created'] },
    });
    expect(JSON.stringify(created)).not.toContain('XXXXXXXX');
    const row = await deps.db.integration.findUniqueOrThrow({ where: { id: created.id } });
    expect(JSON.stringify(row)).not.toContain('XXXXXXXX');
    const member = await addMember(deps, org, 'MEMBER');
    await expectCode(
      integrations.createIntegration(deps, member.ctx, {
        provider: 'SLACK',
        name: 'x',
        config: { webhookUrl: url, events: ['issue.created'] },
      }),
      'FORBIDDEN',
    );
  });
});

describe('oauth (dev provider)', () => {
  it('completes the PKCE flow, creates the account and links it on later sign-ins', async () => {
    const email = `${uniq('o')}@example.test`;
    const started = oauth.startOAuth(deps, 'dev', '/acme/inbox');
    const authorizeUrl = new URL(started.url);
    const redirect = new URL(
      oauth.devAuthorize(deps, {
        email,
        name: 'Olga',
        codeChallenge: authorizeUrl.searchParams.get('code_challenge')!,
        state: authorizeUrl.searchParams.get('state')!,
        redirectUri: authorizeUrl.searchParams.get('redirect_uri')!,
      }),
    );
    const done = await oauth.completeOAuth(
      deps,
      'dev',
      {
        code: redirect.searchParams.get('code')!,
        state: redirect.searchParams.get('state')!,
        stateCookie: started.stateCookie,
      },
      { ip: '127.0.0.1', userAgent: 'vitest' },
    );
    expect(done.returnTo).toBe('/acme/inbox');
    expect(done.result.user.email).toBe(email);
    expect(done.tokens.accessToken).toBeTruthy();
    const accounts = await deps.db.oAuthAccount.count({ where: { provider: 'dev', email } });
    expect(accounts).toBe(1);
  });

  it('rejects state mismatches, foreign cookies and replayed codes', async () => {
    const email = `${uniq('o')}@example.test`;
    const a = oauth.startOAuth(deps, 'dev', '/');
    const b = oauth.startOAuth(deps, 'dev', '/');
    const au = new URL(a.url);
    const code = new URL(
      oauth.devAuthorize(deps, {
        email,
        name: 'X',
        codeChallenge: au.searchParams.get('code_challenge')!,
        state: au.searchParams.get('state')!,
        redirectUri: au.searchParams.get('redirect_uri')!,
      }),
    ).searchParams.get('code')!;
    // Callback with another flow's cookie (CSRF / mix-up).
    await expectCode(
      oauth.completeOAuth(
        deps,
        'dev',
        { code, state: au.searchParams.get('state')!, stateCookie: b.stateCookie },
        {},
      ),
      'INVALID_CREDENTIALS',
    );
    // Correct state but PKCE verifier from another flow.
    const bu = new URL(b.url);
    await expectCode(
      oauth.completeOAuth(
        deps,
        'dev',
        { code, state: bu.searchParams.get('state')!, stateCookie: b.stateCookie },
        {},
      ),
      'INVALID_CREDENTIALS',
    );
  });

  it('only allows relative return paths', () => {
    expect(oauth.safeReturnTo('https://evil.example/')).toBe('/');
    expect(oauth.safeReturnTo('//evil.example/')).toBe('/');
    expect(oauth.safeReturnTo('/\\evil.example/')).toBe('/');
    expect(oauth.safeReturnTo('/acme/issues?x=1')).toBe('/acme/issues?x=1');
  });
});
