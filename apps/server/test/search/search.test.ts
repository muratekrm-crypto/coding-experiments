import { beforeAll, describe, expect, it } from 'vitest';
import { apiClient, createTestApp, type TestApp } from '../helpers/app';
import { createOrgFixture, type OrgFixture } from '../helpers/fixtures';
import {
  seedChannel,
  seedDocument,
  seedIssue,
  seedMessage,
  seedProject,
  seedSpace,
  seedTeam,
  type SeededIssue,
} from './seed';

interface Hit {
  type: string;
  id: string;
  title: string;
  snippet: string | null;
  url: string;
  score: number;
  meta: Record<string, unknown>;
}

let t: TestApp;
let f: OrgFixture;
let g: OrgFixture;

const ids = {} as {
  pubTeam: string;
  secTeam: string;
  pubIssue: SeededIssue;
  calibrationIssue: SeededIssue;
  xssIssue: SeededIssue;
  secIssue: SeededIssue;
  archivedIssue: SeededIssue;
  manyIssues: SeededIssue[];
  publicDoc: string;
  privateDoc: string;
  archivedDoc: string;
  generalMessage: string;
  privateChannel: string;
  privateMessage: string;
  dmMessage: string;
  deletedMessage: string;
  mentionMessage: string;
  platformProject: string;
  stealthProject: string;
  orgWideProject: string;
  memberOnlyProject: string;
  otherOrgIssue: SeededIssue;
  otherOrgDoc: string;
  otherOrgMessage: string;
  otherOrgTeam: string;
};

beforeAll(async () => {
  t = await createTestApp();
  [f, g] = await Promise.all([createOrgFixture(t, 'Search Org'), createOrgFixture(t, 'Lookalike')]);

  // Teams: PUB (public; member + guest belong), SEC (private; only the owner belongs).
  const pub = await seedTeam(t, f.orgId, {
    name: 'Public Squad',
    key: 'PUB',
    members: [{ userId: f.member.id }, { userId: f.guest.id }],
  });
  const sec = await seedTeam(t, f.orgId, {
    name: 'Secret Squad',
    key: 'SEC',
    visibility: 'private',
    members: [{ userId: f.owner.id, role: 'lead' }],
  });
  ids.pubTeam = pub.id;
  ids.secTeam = sec.id;

  ids.platformProject = await seedProject(t, {
    orgId: f.orgId,
    name: 'Zephyr Platform',
    description: 'Platform rebuild',
    teamIds: [pub.id],
  });
  ids.stealthProject = await seedProject(t, {
    orgId: f.orgId,
    name: 'Zephyr Stealth',
    teamIds: [sec.id],
  });
  ids.orgWideProject = await seedProject(t, { orgId: f.orgId, name: 'Zephyr Org Initiative' });
  ids.memberOnlyProject = await seedProject(t, {
    orgId: f.orgId,
    name: 'Zephyr Guest Collaboration',
    teamIds: [sec.id],
    memberIds: [f.guest.id],
  });

  ids.pubIssue = await seedIssue(t, {
    orgId: f.orgId,
    teamId: pub.id,
    title: 'Zephyr onboarding checklist',
    description: 'Make the onboarding flow friendlier for new zephyr customers.',
    projectId: ids.platformProject,
  });
  ids.calibrationIssue = await seedIssue(t, {
    orgId: f.orgId,
    teamId: pub.id,
    title: 'Quantum flux calibration',
    description: 'Run calibration with the zephyr harness <img src=x onerror=alert(1)> please',
  });
  ids.xssIssue = await seedIssue(t, {
    orgId: f.orgId,
    teamId: pub.id,
    title: '<script>alert("pwned")</script> Payload sanitizer',
  });
  ids.archivedIssue = await seedIssue(t, {
    orgId: f.orgId,
    teamId: pub.id,
    title: 'Zephyr archived relic',
    archived: true,
  });
  ids.manyIssues = [];
  for (let i = 0; i < 12; i++) {
    ids.manyIssues.push(
      await seedIssue(t, { orgId: f.orgId, teamId: pub.id, title: `Telemetry task ${i}` }),
    );
  }
  ids.secIssue = await seedIssue(t, {
    orgId: f.orgId,
    teamId: sec.id,
    title: 'Zephyr secret roadmap',
    description: 'confidential zephyr plans',
  });

  // Documents: public default space, a private space (owner only), an archived doc.
  ids.publicDoc = await seedDocument(t, {
    orgId: f.orgId,
    spaceId: f.spaceId,
    title: 'Zephyr design notes',
    content: 'Architecture overview. The zephyr pipeline streams events.',
  });
  const privateSpace = await seedSpace(t, {
    orgId: f.orgId,
    name: 'Board room',
    visibility: 'private',
    members: [f.owner.id],
  });
  ids.privateDoc = await seedDocument(t, {
    orgId: f.orgId,
    spaceId: privateSpace,
    title: 'Zephyr acquisition strategy',
  });
  ids.archivedDoc = await seedDocument(t, {
    orgId: f.orgId,
    spaceId: f.spaceId,
    title: 'Zephyr archived handbook',
    archived: true,
  });

  // Chat: #general (public; only the owner is a member), a private channel and a DM.
  ids.generalMessage = await seedMessage(t, {
    orgId: f.orgId,
    channelId: f.channelId,
    authorId: f.owner.id,
    body: 'The zephyr launch is on Friday',
  });
  ids.mentionMessage = await seedMessage(t, {
    orgId: f.orgId,
    channelId: f.channelId,
    authorId: f.owner.id,
    body: `<@${f.member.id}> please review the zephyr rollout`,
  });
  ids.deletedMessage = await seedMessage(t, {
    orgId: f.orgId,
    channelId: f.channelId,
    authorId: f.owner.id,
    body: 'zephyr deleted announcement',
    deleted: true,
  });
  ids.privateChannel = await seedChannel(t, {
    orgId: f.orgId,
    type: 'private',
    name: 'zephyr-leadership',
    members: [f.owner.id],
  });
  ids.privateMessage = await seedMessage(t, {
    orgId: f.orgId,
    channelId: ids.privateChannel,
    authorId: f.owner.id,
    body: 'zephyr private chatter',
  });
  const dm = await seedChannel(t, {
    orgId: f.orgId,
    type: 'dm',
    members: [f.owner.id, f.admin.id],
  });
  ids.dmMessage = await seedMessage(t, {
    orgId: f.orgId,
    channelId: dm,
    authorId: f.admin.id,
    body: 'zephyr direct whisper',
  });

  // Lookalike data in another organization (members of g only).
  const otherTeam = await seedTeam(t, g.orgId, { name: 'Public Squad', key: 'PUB' });
  ids.otherOrgTeam = otherTeam.id;
  ids.otherOrgIssue = await seedIssue(t, {
    orgId: g.orgId,
    teamId: otherTeam.id,
    title: 'Zephyr onboarding checklist',
  });
  ids.otherOrgDoc = await seedDocument(t, {
    orgId: g.orgId,
    spaceId: g.spaceId,
    title: 'Zephyr design notes',
  });
  ids.otherOrgMessage = await seedMessage(t, {
    orgId: g.orgId,
    channelId: g.channelId,
    authorId: g.owner.id,
    body: 'The zephyr launch is on Friday',
  });
});

const api = () => apiClient(t.app);

async function search(
  user: { accessToken: string },
  params: Record<string, string>,
  orgId = f.orgId,
): Promise<Hit[]> {
  const res = await api()
    .as(user)
    .get(`/api/v1/orgs/${orgId}/search?${new URLSearchParams(params)}`);
  expect(res.statusCode, res.body).toBe(200);
  return res.json().data as Hit[];
}

const idsOf = (hits: Hit[]) => new Set(hits.map((h) => h.id));

describe('GET /search — visibility', () => {
  it('a member sees readable content only: no private teams, spaces, channels, DMs or other orgs', async () => {
    const hits = await search(f.member, { q: 'zephyr', limit: '50' });
    const found = idsOf(hits);
    expect(found).toContain(ids.pubIssue.id);
    expect(found).toContain(ids.publicDoc);
    expect(found).toContain(ids.generalMessage);
    expect(found).toContain(ids.platformProject);
    expect(found).toContain(ids.orgWideProject);
    for (const hidden of [
      ids.secIssue.id,
      ids.privateDoc,
      ids.privateMessage,
      ids.privateChannel,
      ids.dmMessage,
      ids.stealthProject,
      ids.memberOnlyProject,
      ids.archivedDoc,
      ids.archivedIssue.id,
      ids.deletedMessage,
      ids.otherOrgIssue.id,
      ids.otherOrgDoc,
      ids.otherOrgMessage,
    ]) {
      expect(found, hidden).not.toContain(hidden);
    }
    // Nothing anywhere in the payload references the other org's rows.
    expect(JSON.stringify(hits)).not.toContain(ids.otherOrgTeam);
  });

  it('the owner sees private team issues, private spaces and channels they belong to', async () => {
    const found = idsOf(await search(f.owner, { q: 'zephyr', limit: '50' }));
    for (const visible of [
      ids.secIssue.id,
      ids.privateDoc,
      ids.privateMessage,
      ids.privateChannel,
      ids.stealthProject,
      ids.dmMessage,
    ])
      expect(found, visible).toContain(visible);
    expect(found).not.toContain(ids.otherOrgIssue.id);
  });

  it('an admin reads every team but not private channels or DMs they are not part of', async () => {
    const found = idsOf(await search(f.admin, { q: 'zephyr', limit: '50' }));
    expect(found).toContain(ids.secIssue.id);
    expect(found).toContain(ids.privateDoc);
    expect(found).toContain(ids.dmMessage); // participant
    expect(found).not.toContain(ids.privateMessage);
    expect(found).not.toContain(ids.privateChannel);
  });

  it('guests only see their teams, explicitly shared projects and no directory or org-wide results', async () => {
    const hits = await search(f.guest, { q: 'zephyr', limit: '50' });
    const found = idsOf(hits);
    expect(found).toContain(ids.pubIssue.id);
    expect(found).toContain(ids.platformProject); // linked to the guest's team
    expect(found).toContain(ids.memberOnlyProject); // explicit project membership
    expect(found).not.toContain(ids.orgWideProject); // team-less = org-wide
    expect(found).not.toContain(ids.publicDoc); // not a member of the space
    expect(found).not.toContain(ids.generalMessage); // not a member of #general
    expect(found).not.toContain(ids.secIssue.id);
    const people = await search(f.guest, { q: 'User', types: 'user' });
    expect(people).toEqual([]);
  });

  it('viewers find people by name but never see or match email addresses', async () => {
    const byName = await search(f.viewer, { q: 'Member User', types: 'user' });
    const hit = byName.find((h) => h.id === f.member.id);
    expect(hit).toBeDefined();
    expect(hit!.meta).not.toHaveProperty('email');
    expect(await search(f.viewer, { q: f.member.email, types: 'user' })).toEqual([]);

    const asMember = await search(f.member, { q: f.admin.email, types: 'user' });
    expect(asMember.map((h) => h.id)).toEqual([f.admin.id]);
    expect(asMember[0]!.meta.email).toBe(f.admin.email);
  });

  it('non-members get 404 and cannot search another org', async () => {
    const res = await api().as(f.outsider).get(`/api/v1/orgs/${f.orgId}/search?q=zephyr`);
    expect(res.statusCode).toBe(404);
    const cross = await api().as(g.member).get(`/api/v1/orgs/${f.orgId}/search?q=zephyr`);
    expect(cross.statusCode).toBe(404);
  });
});

describe('GET /search — ranking and matching', () => {
  it('an exact issue identifier ranks first (case-insensitive)', async () => {
    const target = ids.manyIssues[9]!;
    for (const q of [target.identifier, target.identifier.toLowerCase()]) {
      const hits = await search(f.member, { q });
      expect(hits[0]!.id, q).toBe(target.id);
      expect(hits[0]!.score).toBe(1);
      expect(hits[0]!.meta.identifier).toBe(target.identifier);
      expect(hits[0]!.url).toBe(`/${f.slug}/issue/${target.identifier}`);
    }
  });

  it('finds archived issues only by exact identifier', async () => {
    const byWords = idsOf(await search(f.member, { q: 'archived relic' }));
    expect(byWords).not.toContain(ids.archivedIssue.id);
    const byId = await search(f.member, { q: ids.archivedIssue.identifier });
    expect(byId[0]!.id).toBe(ids.archivedIssue.id);
    expect(byId[0]!.meta.archived).toBe(true);
  });

  it('an identifier in a team the caller cannot read is not found', async () => {
    const hits = await search(f.member, { q: ids.secIssue.identifier });
    expect(idsOf(hits)).not.toContain(ids.secIssue.id);
  });

  it('matches the last word as a prefix while typing', async () => {
    const found = idsOf(await search(f.member, { q: 'quantum calib' }));
    expect(found).toContain(ids.calibrationIssue.id);
    const typing = idsOf(await search(f.member, { q: 'zeph', types: 'issue' }));
    expect(typing).toContain(ids.pubIssue.id);
  });

  it('tolerates typos in titles via trigram similarity', async () => {
    const hits = await search(f.member, { q: 'calibraton', types: 'issue' });
    expect(idsOf(hits)).toContain(ids.calibrationIssue.id);
    // Transpositions score below pg_trgm's default threshold but are still found.
    const transposed = await search(f.member, { q: 'onbaording', types: 'issue' });
    expect(idsOf(transposed)).toContain(ids.pubIssue.id);
    const doc = await search(f.member, { q: 'zehpyr design', types: 'document' });
    expect(idsOf(doc)).toContain(ids.publicDoc);
  });

  it('supports websearch exclusion and phrases', async () => {
    const found = idsOf(await search(f.member, { q: 'zephyr -onboarding', types: 'issue' }));
    expect(found).not.toContain(ids.pubIssue.id);
    expect(found).toContain(ids.calibrationIssue.id);
    const phrase = idsOf(await search(f.member, { q: '"onboarding checklist"', types: 'issue' }));
    expect([...phrase]).toEqual([ids.pubIssue.id]);
  });

  it('merges types by normalized score and respects the overall limit', async () => {
    const hits = await search(f.owner, { q: 'zephyr', limit: '5' });
    expect(hits).toHaveLength(5);
    for (let i = 1; i < hits.length; i++)
      expect(hits[i - 1]!.score).toBeGreaterThanOrEqual(hits[i]!.score);
    for (const h of hits) {
      expect(h.score).toBeGreaterThanOrEqual(0);
      expect(h.score).toBeLessThanOrEqual(1);
    }
    expect(new Set(hits.map((h) => h.type)).size).toBeGreaterThan(1);
  });

  it('caps each type when several types are searched, but not for a single type', async () => {
    const mixed = await search(f.member, { q: 'telemetry', limit: '50' });
    expect(mixed.filter((h) => h.type === 'issue')).toHaveLength(10);
    const single = await search(f.member, { q: 'telemetry', types: 'issue', limit: '50' });
    expect(single).toHaveLength(12);
  });

  it('filters by type, team and project', async () => {
    const docs = await search(f.member, { q: 'zephyr', types: 'document' });
    expect(docs.length).toBeGreaterThan(0);
    expect(docs.every((h) => h.type === 'document')).toBe(true);

    const inProject = await search(f.member, { q: 'zephyr', projectId: ids.platformProject });
    expect(idsOf(inProject)).toContain(ids.pubIssue.id);
    expect(idsOf(inProject)).not.toContain(ids.calibrationIssue.id);
    expect(inProject.some((h) => h.type === 'message' || h.type === 'channel')).toBe(false);

    const inTeam = await search(f.owner, { q: 'zephyr', teamId: ids.secTeam, types: 'issue' });
    expect([...idsOf(inTeam)]).toEqual([ids.secIssue.id]);
  });

  it('team/project filters must be readable and in the org (404 otherwise)', async () => {
    const base = `/api/v1/orgs/${f.orgId}/search?q=zephyr`;
    expect((await api().as(f.member).get(`${base}&teamId=${ids.secTeam}`)).statusCode).toBe(404);
    expect((await api().as(f.member).get(`${base}&teamId=${ids.otherOrgTeam}`)).statusCode).toBe(
      404,
    );
    expect(
      (await api().as(f.member).get(`${base}&projectId=${ids.stealthProject}`)).statusCode,
    ).toBe(404);
  });

  it('resolves channel names with or without "#" and links messages to their channel', async () => {
    const channels = await search(f.owner, { q: '#zephyr-leadership', types: 'channel' });
    expect(channels[0]!.id).toBe(ids.privateChannel);
    const messages = await search(f.member, { q: 'launch friday', types: 'message' });
    expect(messages[0]!.id).toBe(ids.generalMessage);
    expect(messages[0]!.url).toBe(`/${f.slug}/chat/${f.channelId}?message=${ids.generalMessage}`);
    expect(messages[0]!.meta.channelName).toBe('general');
  });

  it('renders mention tokens in message results as names', async () => {
    const hits = await search(f.member, { q: 'rollout', types: 'message' });
    const hit = hits.find((h) => h.id === ids.mentionMessage)!;
    expect(hit.title).toContain('@Member User');
    expect(hit.title).not.toContain('<@');
    // ts_headline starts fragments at a word, so the leading "@" may be trimmed.
    expect(hit.snippet).toContain('Member User');
    expect(hit.snippet).not.toContain(f.member.id);
    expect(hit.snippet).toContain('<mark>rollout</mark>');
  });
});

describe('GET /search — highlighting is HTML-safe', () => {
  const allowedMarkup = (html: string) => html.replace(/<\/?mark>/g, '');

  it('escapes a title containing <script> and only emits <mark> tags', async () => {
    const hits = await search(f.member, { q: 'payload' });
    const hit = hits.find((h) => h.id === ids.xssIssue.id)!;
    expect(hit).toBeDefined();
    expect(hit.title).toBe('<script>alert("pwned")</script> Payload sanitizer'); // plain text field
    for (const html of [hit.snippet!, hit.meta.titleHtml as string]) {
      expect(html).toContain('&lt;script&gt;');
      expect(html).toContain('<mark>Payload</mark>');
      expect(allowedMarkup(html)).not.toMatch(/[<>]/);
      expect(html).toContain('&quot;pwned&quot;');
    }
  });

  it('escapes HTML inside matched description fragments', async () => {
    const hits = await search(f.member, { q: 'harness', types: 'issue' });
    const hit = hits.find((h) => h.id === ids.calibrationIssue.id)!;
    expect(hit.snippet).toContain('<mark>harness</mark>');
    expect(hit.snippet).toContain('&lt;img');
    expect(allowedMarkup(hit.snippet!)).not.toMatch(/[<>]/);
  });

  it('a query full of markup cannot inject HTML either', async () => {
    const hits = await search(f.member, { q: '<script> payload' });
    for (const h of hits) {
      if (h.snippet) expect(allowedMarkup(h.snippet)).not.toMatch(/[<>]/);
      expect(allowedMarkup(h.meta.titleHtml as string)).not.toMatch(/[<>]/);
    }
  });
});

describe('GET /search — validation', () => {
  it.each([
    ['empty query', 'q='],
    ['whitespace-only query', 'q=%20%20%20'],
    ['control characters', 'q=zephyr%00'],
    ['newline', 'q=zephyr%0Afoo'],
    ['too long', `q=${'a'.repeat(201)}`],
    ['unknown type', 'q=zephyr&types=issue,bogus'],
    ['limit above 50', 'q=zephyr&limit=51'],
    ['invalid team id', 'q=zephyr&teamId=not-a-uuid'],
  ])('rejects %s with 400', async (_label, qs) => {
    const res = await api().as(f.member).get(`/api/v1/orgs/${f.orgId}/search?${qs}`);
    expect(res.statusCode).toBe(400);
    expect(res.json().error.code).toBe('validation_error');
  });

  it('normalizes unicode (NFKC) and collapses whitespace', async () => {
    // Full-width "ＺＥＰＨＹＲ" folds to "ZEPHYR".
    const hits = await search(f.member, { q: '  ＺＥＰＨＹＲ   onboarding ', types: 'issue' });
    expect(idsOf(hits)).toContain(ids.pubIssue.id);
  });

  it('returns nothing (not an error) for punctuation-only queries', async () => {
    expect(await search(f.member, { q: '!!!' })).toEqual([]);
  });
});

describe('GET /search — rate limiting', () => {
  it('limits searches per principal (RATE_LIMITS.search)', async () => {
    const limited = await createTestApp({ rateLimit: true });
    const h = await createOrgFixture(limited, 'Rate');
    const client = apiClient(limited.app).as(h.member);
    const statuses: number[] = [];
    for (let i = 0; i < 61; i++)
      statuses.push((await client.get(`/api/v1/orgs/${h.orgId}/search?q=x${i}`)).statusCode);
    expect(statuses.slice(0, 60).every((s) => s === 200)).toBe(true);
    expect(statuses[60]).toBe(429);
  });
});
