import { createHmac } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import type { OutboxEvent } from '../../events/catalog';
import { planGithubEvent, titleFromSubject, verifyGithubSignature } from './inbound';
import { formatSlackMessage, slackEscape } from './outbound';

const links = { appUrl: 'https://app.nexus.test', orgSlug: 'acme' };
const defaults = { repositories: [], teamIds: [], moveOnMerge: true };

function event<T extends OutboxEvent['type']>(type: T, payload: unknown): OutboxEvent {
  return {
    id: '0190f0e0-0000-7000-8000-000000000001',
    organizationId: '0190f0e0-0000-7000-8000-000000000002',
    type,
    aggregateType: 'x',
    aggregateId: '0190f0e0-0000-7000-8000-000000000003',
    actor: { type: 'user', id: null },
    payload: payload as OutboxEvent['payload'],
    causation: null,
    createdAt: new Date('2026-10-03T00:00:00Z'),
  };
}

const issue = {
  id: 'i1',
  identifier: 'ENG-7',
  title: 'Fix <script> & stuff',
  teamId: 't1',
  stateId: 's2',
  stateType: 'completed',
  stateName: 'Done',
  priority: 0,
  assigneeId: null,
  creatorId: null,
  projectId: null,
  labelIds: [],
  estimate: null,
  dueDate: null,
  parentId: null,
};

describe('verifyGithubSignature', () => {
  const secret = 'github-webhook-secret-0123456789';
  const body = '{"zen":"Keep it logically awesome."}';
  const good = `sha256=${createHmac('sha256', secret).update(body).digest('hex')}`;

  it('accepts the HMAC of the raw body', () => {
    expect(verifyGithubSignature(secret, good, body)).toBe(true);
    expect(
      verifyGithubSignature(secret, good.toUpperCase().replace('SHA256', 'sha256'), body),
    ).toBe(true);
  });

  it('rejects wrong secrets, modified bodies and malformed headers', () => {
    expect(verifyGithubSignature('other-secret-0123456789', good, body)).toBe(false);
    expect(verifyGithubSignature(secret, good, `${body} `)).toBe(false);
    expect(verifyGithubSignature(secret, undefined, body)).toBe(false);
    expect(verifyGithubSignature(secret, good.replace('sha256=', 'sha1='), body)).toBe(false);
    expect(verifyGithubSignature(secret, 'sha256=abcd', body)).toBe(false);
  });
});

describe('planGithubEvent', () => {
  const pr = (action: string, extra: Record<string, unknown> = {}) => ({
    action,
    repository: { full_name: 'acme/api' },
    pull_request: {
      number: 12,
      title: 'ENG-7: fix login',
      html_url: 'https://github.com/acme/api/pull/12',
      merged: false,
      head: { ref: 'feature/eng-8-cleanup' },
      ...extra,
    },
  });

  it('links identifiers from the PR title and branch on open', () => {
    const plan = planGithubEvent('pull_request', pr('opened'), defaults);
    expect(plan.kind).toBe('pull_request');
    if (plan.kind !== 'pull_request') return;
    expect(plan.merged).toBe(false);
    expect(plan.identifiers.sort()).toEqual(['ENG-7', 'ENG-8']);
    expect(plan.pullRequest).toEqual({
      number: 12,
      title: 'ENG-7: fix login',
      url: 'https://github.com/acme/api/pull/12',
      repository: 'acme/api',
    });
  });

  it('treats closed+merged as a merge and ignores closed without merge or other actions', () => {
    const merged = planGithubEvent('pull_request', pr('closed', { merged: true }), defaults);
    expect(merged.kind === 'pull_request' && merged.merged).toBe(true);
    expect(planGithubEvent('pull_request', pr('closed'), defaults).kind).toBe('ignored');
    expect(planGithubEvent('pull_request', pr('edited'), defaults).kind).toBe('ignored');
  });

  it('honours the repository allowlist (case-insensitive)', () => {
    expect(
      planGithubEvent('pull_request', pr('opened'), { ...defaults, repositories: ['ACME/API'] })
        .kind,
    ).toBe('pull_request');
    expect(
      planGithubEvent('pull_request', pr('opened'), { ...defaults, repositories: ['acme/web'] })
        .kind,
    ).toBe('ignored');
  });

  it('extracts identifiers per commit and from the branch on push', () => {
    const plan = planGithubEvent(
      'push',
      {
        ref: 'refs/heads/ops-3-deploy',
        repository: { full_name: 'acme/api' },
        commits: [
          { id: 'a'.repeat(40), message: 'ENG-7 first line\n\nbody', url: 'https://x/1' },
          { id: 'b'.repeat(40), message: 'chore: nothing', url: 'javascript:alert(1)' },
        ],
      },
      defaults,
    );
    expect(plan.kind).toBe('push');
    if (plan.kind !== 'push') return;
    expect(plan.branch).toBe('ops-3-deploy');
    expect(plan.branchIdentifiers).toEqual(['OPS-3']);
    expect(plan.commits[0]).toMatchObject({ message: 'ENG-7 first line', identifiers: ['ENG-7'] });
    expect(plan.commits[1]!.url).toBeNull();
  });

  it('ignores malformed payloads, empty pushes and unknown events', () => {
    expect(planGithubEvent('pull_request', { action: 'opened' }, defaults).kind).toBe('ignored');
    expect(
      planGithubEvent(
        'push',
        { ref: 'refs/heads/main', repository: { full_name: 'a/b' }, commits: [] },
        defaults,
      ).kind,
    ).toBe('ignored');
    expect(planGithubEvent('issues', {}, defaults).kind).toBe('ignored');
  });
});

describe('titleFromSubject', () => {
  it('normalizes whitespace and control characters, truncates and falls back', () => {
    expect(titleFromSubject('  Hello\r\n\tworld  ')).toBe('Hello world');
    expect(titleFromSubject('a‮b')).toBe('a b');
    expect(titleFromSubject('   ')).toBe('(no subject)');
    expect(titleFromSubject('x'.repeat(400))).toHaveLength(255);
  });
});

describe('formatSlackMessage', () => {
  it('escapes Slack control characters and links issues into the app', () => {
    const text = formatSlackMessage(event('issue.created', { issue }), links);
    expect(text).toBe(
      'New issue <https://app.nexus.test/acme/issue/ENG-7|ENG-7 Fix &lt;script&gt; &amp; stuff> in Done',
    );
  });

  it('describes state transitions', () => {
    const text = formatSlackMessage(
      event('issue.updated', {
        issue,
        previous: { ...issue, stateId: 's1', stateName: 'In Progress' },
        changedFields: ['stateId'],
      }),
      links,
    );
    expect(text).toContain('moved from In Progress to Done');
  });

  it('never includes an invitee email', () => {
    const text = formatSlackMessage(
      event('invitation.created', { email: 'secret.person@example.com', role: 'member' }),
      links,
    );
    expect(text).not.toContain('@');
    expect(text).toContain('member');
  });

  it('truncates long excerpts to one line', () => {
    const text = formatSlackMessage(
      event('message.created', {
        message: {
          id: 'm',
          channelId: 'c',
          authorId: null,
          threadRootId: null,
          excerpt: `line one\nline two ${'z'.repeat(1000)}`,
          mentionedUserIds: [],
        },
        channel: { id: 'c', type: 'public', name: 'general' },
      }),
      links,
    );
    expect(text).not.toContain('\n');
    expect(text.length).toBeLessThan(400);
    expect(text).toContain('#general');
  });

  it('slackEscape is idempotent-safe for plain text', () => {
    expect(slackEscape('a < b > c & d')).toBe('a &lt; b &gt; c &amp; d');
  });
});
