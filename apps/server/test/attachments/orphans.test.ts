import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { inArray } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { schema } from '@nexus/db';
import { cleanupAttachments } from '../../src/modules/attachments/maintenance';
import { LocalDiskStorage } from '../../src/storage/driver';
import { apiClient, createTestApp, type TestApp } from '../helpers/app';
import { createOrgFixture, type OrgFixture } from '../helpers/fixtures';
import {
  createDocument,
  createIssue,
  createProject,
  createProjectUpdate,
  doc,
} from '../comments/support';
import { filesUnder, PDF, PNG, upload } from './support';

/**
 * Bug hunt round 5: permanently deleting content must also delete its files. Attachments used
 * to be removed by foreign-key cascades together with their issue / page / comment, which left
 * the bytes in storage with nothing pointing at them (and nothing that would ever remove them).
 */
let t: TestApp;
let f: OrgFixture;
let root: string;
const api = () => apiClient(t.app);
const O = () => `/api/v1/orgs/${f.orgId}`;

beforeAll(async () => {
  root = mkdtempSync(path.join(tmpdir(), 'nexus-orphans-'));
  t = await createTestApp({ overrides: { storage: new LocalDiskStorage(root) } });
  f = await createOrgFixture(t, 'Orphans');
});
afterAll(() => rmSync(root, { recursive: true, force: true }));

async function uploadTo(query: string, data: Buffer = PNG) {
  const res = await upload(
    t,
    f.admin,
    f.orgId,
    data === PDF
      ? { filename: 'notes.pdf', data, contentType: 'application/pdf' }
      : { filename: 'image.png', data, contentType: 'image/png' },
    { query },
  );
  expect(res.statusCode, res.body).toBe(201);
  return res.json().data.id as string;
}

async function pendingUpload() {
  return uploadTo('', PDF);
}

async function commentWithFile(url: string) {
  const attachmentId = await pendingUpload();
  const res = await api()
    .as(f.admin)
    .post(url, { body: doc('with a file'), attachmentIds: [attachmentId] });
  expect(res.statusCode, res.body).toBe(201);
  return attachmentId;
}

async function expectGone(attachmentIds: string[], filesBefore: number) {
  await cleanupAttachments(t.ctx);
  const rows = await t.ctx.db
    .select({ id: schema.attachments.id })
    .from(schema.attachments)
    .where(inArray(schema.attachments.id, attachmentIds));
  expect(rows).toEqual([]);
  expect(filesUnder(root).length).toBe(filesBefore - attachmentIds.length);
}

describe('files of permanently deleted content', () => {
  it('deleting an issue removes its files and its comments’ files', async () => {
    const issue = await createIssue(t, f.orgId, f.teamId);
    const direct = await uploadTo(`?targetType=issue&targetId=${issue.id}`);
    const inComment = await commentWithFile(`${O()}/issues/${issue.id}/comments`);
    const before = filesUnder(root).length;

    expect((await api().as(f.admin).delete(`${O()}/issues/${issue.id}`)).statusCode).toBe(204);
    await expectGone([direct, inComment], before);
  });

  it('deleting a page tree removes the files of every page and comment in it', async () => {
    const parent = await createDocument(t, f.orgId, f.spaceId, { title: 'Parent' });
    const child = await api()
      .as(f.admin)
      .post(`${O()}/spaces/${f.spaceId}/documents`, { title: 'Child', parentId: parent.id });
    expect(child.statusCode, child.body).toBe(201);
    const childId = child.json().data.id as string;
    const onParent = await uploadTo(`?targetType=document&targetId=${parent.id}`);
    const onChild = await uploadTo(`?targetType=document&targetId=${childId}`);
    const inComment = await commentWithFile(`${O()}/documents/${childId}/comments`);
    const before = filesUnder(root).length;

    expect((await api().as(f.admin).delete(`${O()}/documents/${parent.id}`)).statusCode).toBe(204);
    await expectGone([onParent, onChild, inComment], before);
  });

  it('deleting a project removes the files of comments on its updates', async () => {
    const project = await createProject(t, f.orgId, { name: 'Doomed', teamIds: [f.teamId] });
    const update = await createProjectUpdate(t, f.orgId, project.id, { authorId: f.admin.id });
    const inComment = await commentWithFile(`${O()}/project-updates/${update.id}/comments`);
    const before = filesUnder(root).length;

    const res = await api()
      .as(f.admin)
      .delete(`${O()}/projects/${project.id}`, { confirmName: 'Doomed' });
    expect(res.statusCode, res.body).toBe(204);
    await expectGone([inComment], before);
  });

  it('files of live content and recent pending uploads are kept', async () => {
    const issue = await createIssue(t, f.orgId, f.teamId);
    const kept = await uploadTo(`?targetType=issue&targetId=${issue.id}`);
    const pending = await pendingUpload();
    const before = filesUnder(root).length;
    await cleanupAttachments(t.ctx);
    const rows = await t.ctx.db
      .select({ id: schema.attachments.id })
      .from(schema.attachments)
      .where(inArray(schema.attachments.id, [kept, pending]));
    expect(rows).toHaveLength(2);
    expect(filesUnder(root).length).toBe(before);
  });
});
