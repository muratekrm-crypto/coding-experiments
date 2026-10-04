import { beforeAll, describe, expect, it } from 'vitest';
import { apiClient, createTestApp, type TestApp } from '../helpers/app';
import { createOrgFixture, type OrgFixture } from '../helpers/fixtures';

/**
 * Issue identifiers live on in links, notifications, chat messages and commit messages. Renaming a
 * team key or moving an issue to another team must not break them (bug hunt round 1: both 404'd).
 */
let t: TestApp;
let f: OrgFixture;
let other: OrgFixture;
const owner = () => apiClient(t.app).as(f.owner);
const base = () => `/api/v1/orgs/${f.orgId}`;

beforeAll(async () => {
  t = await createTestApp();
  f = await createOrgFixture(t, 'Identifier Aliases Org');
  other = await createOrgFixture(t, 'Identifier Aliases Other Org');
}, 60_000);

async function team(key: string) {
  const res = await owner().post(`${base()}/teams`, {
    name: `Team ${key} ${crypto.randomUUID().slice(0, 4)}`,
    key,
  });
  expect(res.statusCode, res.body).toBe(201);
  return res.json().data as { id: string; key: string };
}
async function issue(teamId: string, title: string) {
  const res = await owner().post(`${base()}/issues`, { teamId, title });
  expect(res.statusCode, res.body).toBe(201);
  return res.json().data as { id: string; identifier: string; number: number };
}
const get = (identifier: string, as = owner()) => as.get(`${base()}/issues/${identifier}`);

describe('former issue identifiers', () => {
  it('resolve after the team key changes (twice), case-insensitively; live keys win', async () => {
    const eng = await team('ENG');
    const a = await issue(eng.id, 'Renamed team issue');
    expect((await owner().patch(`${base()}/teams/${eng.id}`, { key: 'PLAT' })).statusCode).toBe(
      200,
    );
    expect((await owner().patch(`${base()}/teams/${eng.id}`, { key: 'CORE' })).statusCode).toBe(
      200,
    );
    for (const old of ['ENG-1', 'eng-1', 'PLAT-1', 'CORE-1']) {
      const res = await get(old);
      expect(res.statusCode, old).toBe(200);
      expect(res.json().data).toMatchObject({ id: a.id, identifier: 'CORE-1' });
    }
    // A new team may take the freed key: its own issues win over the alias.
    const newEng = await team('ENG');
    const b = await issue(newEng.id, 'New ENG team issue');
    expect((await get('ENG-1')).json().data.id).toBe(b.id);
    // …while a number the new team never issued still reaches nothing of the old team.
    expect((await get('ENG-2')).statusCode).toBe(404);
  });

  it('resolve after the issue moves to another team (and moves again)', async () => {
    const web = await team('WEB');
    const api = await team('API');
    const ops = await team('OPS');
    await issue(web.id, 'filler');
    const moving = await issue(web.id, 'Moving issue');
    expect(moving.identifier).toBe('WEB-2');
    const m1 = await owner().patch(`${base()}/issues/${moving.id}`, { teamId: api.id });
    expect(m1.json().data.identifier).toBe('API-1');
    const m2 = await owner().patch(`${base()}/issues/${moving.id}`, { teamId: ops.id });
    expect(m2.json().data.identifier).toBe('OPS-1');
    for (const old of ['WEB-2', 'API-1', 'OPS-1'])
      expect((await get(old)).json().data.id, old).toBe(moving.id);
    // The numbers the issue left behind are never reused by new issues of those teams.
    expect((await issue(web.id, 'next in WEB')).identifier).toBe('WEB-3');
  });

  it('never cross tenants and respect read access', async () => {
    const sec = await team('SEC');
    const secret = await issue(sec.id, 'Secret');
    expect(
      (await owner().patch(`${base()}/teams/${sec.id}`, { key: 'SECX', visibility: 'private' }))
        .statusCode,
    ).toBe(200);
    // Another organization cannot resolve this org's former identifiers (404 on its own path).
    const outsider = apiClient(t.app).as(other.owner);
    expect((await outsider.get(`/api/v1/orgs/${other.orgId}/issues/SEC-1`)).statusCode).toBe(404);
    // A member who cannot read the private team gets 404 for the old identifier too.
    expect((await get('SEC-1', apiClient(t.app).as(f.member))).statusCode).toBe(404);
    expect((await get('SEC-1')).json().data.id).toBe(secret.id);
  });
});
