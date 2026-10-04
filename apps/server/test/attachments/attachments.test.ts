import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, rmSync, unlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { and, eq, sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { schema } from '@nexus/db';
import { LIMITS } from '@nexus/shared';
import { RecordingRealtimePublisher } from '../../src/realtime/publisher';
import { LocalDiskStorage } from '../../src/storage/driver';
import { linkAttachments } from '../../src/modules/attachments/link';
import { cleanupAttachments } from '../../src/modules/attachments/maintenance';
import { apiClient, createTestApp, type TestApp, type TestUser } from '../helpers/app';
import { createOrgFixture, type OrgFixture } from '../helpers/fixtures';
import { createDocument, createIssue, createTeam, doc } from '../comments/support';
import { docx, EXE, filesUnder, PDF, PNG, upload, zip } from './support';

let t: TestApp;
let f: OrgFixture;
let other: OrgFixture;
let root: string;
let realtime: RecordingRealtimePublisher;

beforeAll(async () => {
  root = mkdtempSync(path.join(tmpdir(), 'nexus-attachments-'));
  realtime = new RecordingRealtimePublisher();
  t = await createTestApp({ overrides: { storage: new LocalDiskStorage(root), realtime } });
  [f, other] = await Promise.all([createOrgFixture(t), createOrgFixture(t, 'Other Org')]);
});
afterAll(() => rmSync(root, { recursive: true, force: true }));

const api = () => apiClient(t.app);
const metaUrl = (id: string, org = f) => `/api/v1/orgs/${org.orgId}/attachments/${id}`;
const downloadUrl = (id: string, org = f) => `${metaUrl(id, org)}/download`;

async function uploadOk(
  user: TestUser,
  file: { filename: string; data: Buffer | string; contentType?: string },
  options: Parameters<typeof upload>[4] = {},
  org = f,
) {
  const res = await upload(t, user, org.orgId, file, options);
  expect(res.statusCode, res.body).toBe(201);
  return res.json().data as {
    id: string;
    filename: string;
    contentType: string;
    status: string;
    target: { type: string; id: string } | null;
  };
}

async function rowOf(id: string) {
  const [row] = await t.ctx.db
    .select()
    .from(schema.attachments)
    .where(eq(schema.attachments.id, id));
  return row;
}

describe('upload', () => {
  it('stores a verified file under a server-generated key with its sha256', async () => {
    const res = await upload(t, f.member, f.orgId, {
      filename: 'pixel.png',
      data: PNG,
      contentType: 'image/png',
    });
    expect(res.statusCode).toBe(201);
    const data = res.json().data;
    expect(data).toMatchObject({
      filename: 'pixel.png',
      contentType: 'image/png',
      sizeBytes: PNG.length,
      sha256: createHash('sha256').update(PNG).digest('hex'),
      status: 'pending',
      target: null,
      uploader: { id: f.member.id, name: f.member.name },
      downloadUrl: `/api/v1/orgs/${f.orgId}/attachments/${data.id}/download`,
    });
    const row = await rowOf(data.id);
    expect(row!.storageKey).toMatch(
      new RegExp(
        `^${f.orgId}/\\d{4}/\\d{2}/[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[0-9a-f]{4}-[0-9a-f]{12}$`,
      ),
    );
    expect(existsSync(path.join(root, row!.storageKey))).toBe(true);
  });

  it('detects types from content: images, pdf, text formats and Office documents', async () => {
    const cases: Array<[string, Buffer | string, string]> = [
      ['scan.PDF', PDF, 'application/pdf'],
      ['data.csv', 'id,name\n1,Ada\n', 'text/csv'],
      ['notes.md', '# Notes\n\n- one\n', 'text/markdown'],
      ['config.json', '{"enabled":true}', 'application/json'],
      ['readme.txt', '\uFEFFplain text with BOM', 'text/plain'],
      ['bundle.zip', zip([{ name: 'a.txt', data: 'a' }]), 'application/zip'],
      [
        'spec.docx',
        docx(),
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      ],
      // > 64 KiB: sniffed by streaming the stored object instead of the in-memory head.
      [
        'big.docx',
        docx(200_000),
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      ],
    ];
    for (const [filename, data, contentType] of cases) {
      const res = await upload(t, f.member, f.orgId, { filename, data });
      expect(res.statusCode, `${filename}: ${res.body}`).toBe(201);
      expect(res.json().data.contentType, filename).toBe(contentType);
    }
    // Extension-less names get the verified extension.
    expect((await uploadOk(f.member, { filename: 'LICENSE', data: 'MIT' })).filename).toBe(
      'LICENSE.txt',
    );
    expect((await uploadOk(f.member, { filename: 'photo', data: PNG })).filename).toBe('photo.png');
  });

  it('sanitizes filenames (path traversal, control/bidi characters, length)', async () => {
    const cases: Array<[string, string]> = [
      ['../../etc/passwd.txt', 'passwd.txt'],
      ['..\\..\\boot.ini.txt', 'boot.ini.txt'],
      ['Résumé \u202Egnp.txt', 'Résumé gnp.txt'],
      ['  lots   of   space .txt', 'lots of space .txt'],
      [`${'a'.repeat(400)}.txt`, `${'a'.repeat(251)}.txt`],
    ];
    for (const [raw, expected] of cases) {
      const data = await uploadOk(f.member, { filename: raw, data: 'hello' });
      expect(data.filename).toBe(expected);
    }
  });

  it('rejects disallowed types without keeping any bytes', async () => {
    const before = filesUnder(root).length;
    const cases: Array<{ filename: string; data: Buffer | string; contentType?: string }> = [
      { filename: 'page.html', data: '<html><script>alert(1)</script></html>' },
      { filename: 'logo.svg', data: '<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"/>' },
      { filename: 'run.js', data: 'alert(1)' },
      { filename: 'setup.exe', data: EXE },
      { filename: 'archive.tar.gz', data: Buffer.from([0x1f, 0x8b, 8, 0, 0, 0, 0, 0]) },
      { filename: 'innocent.txt', data: EXE },
      { filename: 'innocent.txt', data: '<!DOCTYPE html><html><body>x</body></html>' },
      { filename: 'notes.txt', data: 'hello', contentType: 'text/html' },
      { filename: 'noext', data: Buffer.from([0, 1, 2, 3, 255, 254]) },
    ];
    for (const file of cases) {
      const res = await upload(t, f.member, f.orgId, file);
      expect(res.statusCode, file.filename).toBe(415);
      expect(res.json().error.code).toBe('unsupported_media_type');
    }
    expect(filesUnder(root).length).toBe(before);
  });

  it('rejects spoofed extensions (content does not match the claim)', async () => {
    const cases: Array<[string, Buffer | string]> = [
      ['invoice.pdf', PNG],
      ['photo.jpg', PNG],
      ['photo.png', 'not an image'],
      ['report.docx', zip([{ name: 'a.txt', data: 'plain zip' }])],
      ['bundle.zip', docx()],
      ['data.json', '{"broken":'],
    ];
    for (const [filename, data] of cases) {
      const res = await upload(t, f.member, f.orgId, { filename, data });
      expect(res.statusCode, filename).toBe(415);
      expect(res.json().error.details.reason, filename).toBe('mismatch');
    }
  });

  it('enforces the size limit while streaming (413) and cleans up', async () => {
    const countRows = async () => {
      const [row] = await t.ctx.db
        .select({ n: sql<number>`count(*)::int` })
        .from(schema.attachments)
        .where(eq(schema.attachments.organizationId, f.orgId));
      return row!.n;
    };
    const before = filesUnder(root).length;
    const rowsBefore = await countRows();
    const res = await upload(t, f.member, f.orgId, {
      filename: 'huge.txt',
      data: Buffer.alloc(LIMITS.attachmentBytesMax + 1, 0x61),
    });
    expect(res.statusCode).toBe(413);
    expect(res.json().error.code).toBe('payload_too_large');
    expect(filesUnder(root).length).toBe(before);
    expect(await countRows()).toBe(rowsBefore);
  });

  it('validates the request shape', async () => {
    expect(
      (await upload(t, f.member, f.orgId, { filename: 'empty.txt', data: '' })).statusCode,
    ).toBe(400);
    expect(
      (
        await upload(
          t,
          f.member,
          f.orgId,
          { filename: 'a.txt', data: 'x' },
          { fieldName: 'upload' },
        )
      ).statusCode,
    ).toBe(400);
    const json = await api().as(f.member).post(`/api/v1/orgs/${f.orgId}/attachments`, {});
    expect(json.statusCode).toBe(415);
    const noFile = await t.app.inject({
      method: 'POST',
      url: `/api/v1/orgs/${f.orgId}/attachments`,
      headers: {
        authorization: `Bearer ${f.member.accessToken}`,
        'content-type': 'multipart/form-data; boundary=xyz',
      },
      payload: '--xyz\r\nContent-Disposition: form-data; name="note"\r\n\r\nhi\r\n--xyz--\r\n',
    });
    expect(noFile.statusCode).toBe(400);
    for (const query of [
      '?targetType=issue',
      '?targetType=space&targetId=' + f.spaceId,
      '?targetId=x',
    ])
      expect(
        (await upload(t, f.member, f.orgId, { filename: 'a.txt', data: 'x' }, { query }))
          .statusCode,
        query,
      ).toBe(400);
    expect(
      (await upload(t, f.outsider, f.orgId, { filename: 'a.txt', data: 'x' })).statusCode,
    ).toBe(404);
  });
});

describe('targets and download authorization', () => {
  it('links to an issue at upload; readers of the issue can download it', async () => {
    const issue = await createIssue(t, f.orgId, f.teamId);
    const data = await uploadOk(
      f.member,
      { filename: 'trace.txt', data: 'stack trace' },
      { query: `?targetType=issue&targetId=${issue.id}` },
    );
    expect(data).toMatchObject({ status: 'linked', target: { type: 'issue', id: issue.id } });
    expect((await rowOf(data.id))!.issueId).toBe(issue.id);
    const [activity] = await t.ctx.db
      .select()
      .from(schema.activities)
      .where(
        and(
          eq(schema.activities.entityId, issue.id),
          eq(schema.activities.action, 'attachment_added'),
        ),
      );
    expect(activity?.changes).toEqual({ attachment: { from: null, to: 'trace.txt' } });
    expect(
      realtime.published.find(
        (p) => p.event.type === 'attachment.created' && p.rooms[0] === `issue:${issue.id}`,
      ),
    ).toBeDefined();

    for (const user of [f.owner, f.admin, f.member, f.viewer]) {
      expect((await api().as(user).get(metaUrl(data.id))).statusCode).toBe(200);
      const dl = await api().as(user).get(downloadUrl(data.id));
      expect(dl.statusCode).toBe(200);
      expect(dl.body).toBe('stack trace');
    }
    for (const user of [f.guest, f.outsider, other.owner]) {
      expect((await api().as(user).get(metaUrl(data.id))).statusCode).toBe(404);
      expect((await api().as(user).get(downloadUrl(data.id))).statusCode).toBe(404);
    }
    // Another org's URL with this id.
    expect((await api().as(other.owner).get(metaUrl(data.id, other))).statusCode).toBe(404);
  });

  it('accepts the target as form fields before the file (documents)', async () => {
    const d = await createDocument(t, f.orgId, f.spaceId);
    const data = await uploadOk(
      f.member,
      { filename: 'diagram.png', data: PNG },
      { fieldsBefore: { targetType: 'document', targetId: d.id } },
    );
    expect(data.target).toEqual({ type: 'document', id: d.id });
    const conflicting = await upload(
      t,
      f.member,
      f.orgId,
      { filename: 'x.txt', data: 'x' },
      {
        query: `?targetType=document&targetId=${f.spaceId}`,
        fieldsBefore: { targetType: 'document', targetId: d.id },
      },
    );
    expect(conflicting.statusCode).toBe(400);
  });

  it('authorizes the upload target like a contribution', async () => {
    const issue = await createIssue(t, f.orgId, f.teamId);
    const privateTeam = await createTeam(t, f.orgId, { visibility: 'private' });
    const hidden = await createIssue(t, f.orgId, privateTeam.id);
    const foreign = await createIssue(t, other.orgId, other.teamId);
    const archived = await createIssue(t, f.orgId, f.teamId, { archived: true });
    const file = { filename: 'a.txt', data: 'x' };
    const q = (id: string) => ({ query: `?targetType=issue&targetId=${id}` });
    expect((await upload(t, f.viewer, f.orgId, file, q(issue.id))).statusCode).toBe(403);
    expect((await upload(t, f.guest, f.orgId, file, q(issue.id))).statusCode).toBe(404);
    expect((await upload(t, f.member, f.orgId, file, q(hidden.id))).statusCode).toBe(404);
    expect((await upload(t, f.owner, f.orgId, file, q(foreign.id))).statusCode).toBe(404);
    expect((await upload(t, f.member, f.orgId, file, q(archived.id))).statusCode).toBe(422);
    expect(
      (
        await upload(t, f.member, f.orgId, file, {
          query: `?targetType=document&targetId=${issue.id}`,
        })
      ).statusCode,
    ).toBe(404);
  });

  it('pending uploads are visible only to their uploader', async () => {
    const data = await uploadOk(f.member, { filename: 'draft.txt', data: 'secret draft' });
    expect((await api().as(f.member).get(metaUrl(data.id))).statusCode).toBe(200);
    expect((await api().as(f.member).get(downloadUrl(data.id))).body).toBe('secret draft');
    for (const user of [f.owner, f.admin, f.viewer, f.guest, f.outsider])
      expect((await api().as(user).get(downloadUrl(data.id))).statusCode).toBe(404);
  });

  it('comment attachments follow the comment target; deleted comments hide them', async () => {
    const issue = await createIssue(t, f.orgId, f.teamId);
    const mine = await uploadOk(f.member, { filename: 'log.txt', data: 'log' });
    const theirs = await uploadOk(f.admin, { filename: 'other.txt', data: 'other' });
    const commentsUrl = `/api/v1/orgs/${f.orgId}/issues/${issue.id}/comments`;

    const stolen = await api()
      .as(f.member)
      .post(commentsUrl, { body: doc('see attached'), attachmentIds: [theirs.id] });
    expect(stolen.statusCode).toBe(400);

    const res = await api()
      .as(f.member)
      .post(commentsUrl, { body: doc('see attached'), attachmentIds: [mine.id] });
    expect(res.statusCode).toBe(201);
    const comment = res.json().data;
    expect(comment.attachments).toEqual([
      expect.objectContaining({ id: mine.id, filename: 'log.txt', contentType: 'text/plain' }),
    ]);
    const meta = await api().as(f.viewer).get(metaUrl(mine.id));
    expect(meta.json().data).toMatchObject({
      status: 'linked',
      target: { type: 'comment', id: comment.id },
    });
    expect((await api().as(f.guest).get(downloadUrl(mine.id))).statusCode).toBe(404);

    // Already linked: cannot be reused.
    const reuse = await api()
      .as(f.member)
      .post(commentsUrl, { body: doc('again'), attachmentIds: [mine.id] });
    expect(reuse.statusCode).toBe(400);

    expect(
      (await api().as(f.member).delete(`/api/v1/orgs/${f.orgId}/comments/${comment.id}`))
        .statusCode,
    ).toBe(204);
    expect((await api().as(f.member).get(metaUrl(mine.id))).statusCode).toBe(404);
    expect((await rowOf(mine.id))!.deletedAt).not.toBeNull();
  });

  it('message attachments follow channel visibility', async () => {
    const [privateChannel] = await t.ctx.db
      .insert(schema.channels)
      .values({ organizationId: f.orgId, type: 'private', name: `secret-${Date.now()}` })
      .returning({ id: schema.channels.id });
    await t.ctx.db.insert(schema.channelMembers).values({
      channelId: privateChannel!.id,
      userId: f.member.id,
      organizationId: f.orgId,
      role: 'member',
    });
    const link = async (channelId: string, seq: number) => {
      const att = await uploadOk(f.member, { filename: 'm.txt', data: 'chat file' });
      const [message] = await t.ctx.db
        .insert(schema.messages)
        .values({ organizationId: f.orgId, channelId, seq, authorId: f.member.id, body: 'file' })
        .returning({ id: schema.messages.id });
      await linkAttachments(t.ctx.db, {
        organizationId: f.orgId,
        uploaderId: f.member.id,
        attachmentIds: [att.id],
        target: { type: 'message', id: message!.id },
      });
      return att.id;
    };
    const inPublic = await link(f.channelId, 900_001);
    const inPrivate = await link(privateChannel!.id, 1);
    expect((await api().as(f.viewer).get(downloadUrl(inPublic))).statusCode).toBe(200);
    expect((await api().as(f.guest).get(downloadUrl(inPublic))).statusCode).toBe(404);
    expect((await api().as(f.member).get(downloadUrl(inPrivate))).statusCode).toBe(200);
    expect((await api().as(f.admin).get(downloadUrl(inPrivate))).statusCode).toBe(404);
  });
});

describe('issue attachment listing', () => {
  // Regression: files uploaded with targetType=issue had no read path (no way to list them).
  it('lists live issue files oldest first with keyset pagination, for readers only', async () => {
    const issue = await createIssue(t, f.orgId, f.teamId);
    const otherIssue = await createIssue(t, f.orgId, f.teamId);
    const q = (id: string) => ({ query: `?targetType=issue&targetId=${id}` });
    const first = await uploadOk(f.member, { filename: 'one.txt', data: '1' }, q(issue.id));
    const second = await uploadOk(f.admin, { filename: 'two.png', data: PNG }, q(issue.id));
    const third = await uploadOk(f.member, { filename: 'three.txt', data: '3' }, q(issue.id));
    await uploadOk(f.member, { filename: 'elsewhere.txt', data: 'x' }, q(otherIssue.id));
    await uploadOk(f.member, { filename: 'pending.txt', data: 'p' });
    expect((await api().as(f.member).delete(metaUrl(third.id))).statusCode).toBe(204);

    const url = (ref: string, query = '', org = f) =>
      `/api/v1/orgs/${org.orgId}/issues/${ref}/attachments${query}`;
    const page1 = await api().as(f.viewer).get(url(issue.id, '?limit=1'));
    expect(page1.statusCode, page1.body).toBe(200);
    const body1 = page1.json() as {
      data: Array<{ id: string; filename: string; uploader: { id: string } | null }>;
      pageInfo: { nextCursor: string | null; hasMore: boolean };
    };
    expect(body1.data.map((a) => a.id)).toEqual([first.id]);
    expect(body1.data[0]!.uploader?.id).toBe(f.member.id);
    expect(body1.pageInfo.hasMore).toBe(true);
    const page2 = await api()
      .as(f.viewer)
      .get(url(issue.id, `?limit=1&cursor=${encodeURIComponent(body1.pageInfo.nextCursor!)}`));
    expect(page2.json()).toMatchObject({
      data: [{ id: second.id, filename: 'two.png', target: { type: 'issue', id: issue.id } }],
      pageInfo: { hasMore: false, nextCursor: null },
    });
    // By identifier too.
    const byIdentifier = await api().as(f.member).get(url(issue.identifier));
    expect(byIdentifier.json().data.map((a: { id: string }) => a.id)).toEqual([
      first.id,
      second.id,
    ]);

    // Validation, authorization, tenant isolation.
    expect((await api().as(f.member).get(url(issue.id, '?limit=0'))).statusCode).toBe(400);
    expect((await api().as(f.guest).get(url(issue.id))).statusCode).toBe(404);
    expect((await api().as(f.outsider).get(url(issue.id))).statusCode).toBe(404);
    expect(
      (
        await api()
          .as(other.owner)
          .get(url(issue.id, '', other))
      ).statusCode,
    ).toBe(404);
    expect((await api().as(f.member).get(url('NOPE-999999'))).statusCode).toBe(404);
  });
});

describe('download responses', () => {
  it('sets safe headers; inline only for images and PDF', async () => {
    const png = await uploadOk(f.member, { filename: 'Ünïcode (draft) 1.png', data: PNG });
    const dl = await api().as(f.member).get(downloadUrl(png.id));
    expect(dl.statusCode).toBe(200);
    expect(dl.rawPayload.equals(PNG)).toBe(true);
    expect(dl.headers['content-type']).toBe('image/png');
    expect(dl.headers['content-length']).toBe(String(PNG.length));
    expect(dl.headers['x-content-type-options']).toBe('nosniff');
    expect(dl.headers['content-security-policy']).toBe("default-src 'none'; sandbox");
    expect(dl.headers['cache-control']).toBe('private');
    expect(dl.headers['content-disposition']).toBe(
      `attachment; filename="_n_code (draft) 1.png"; filename*=UTF-8''%C3%9Cn%C3%AFcode%20%28draft%29%201.png`,
    );
    const inline = await api()
      .as(f.member)
      .get(`${downloadUrl(png.id)}?disposition=inline`);
    expect(inline.headers['content-disposition']).toMatch(/^inline; /);

    const txt = await uploadOk(f.member, { filename: 'a.txt', data: 'text' });
    const txtInline = await api()
      .as(f.member)
      .get(`${downloadUrl(txt.id)}?disposition=inline`);
    expect(txtInline.headers['content-disposition']).toMatch(/^attachment; /);
    expect(txtInline.headers['content-type']).toBe('text/plain; charset=utf-8');
    expect(
      (
        await api()
          .as(f.member)
          .get(`${downloadUrl(txt.id)}?disposition=evil`)
      ).statusCode,
    ).toBe(400);
  });

  it('answers 404 when the stored bytes are missing', async () => {
    const data = await uploadOk(f.member, { filename: 'gone.txt', data: 'bye' });
    unlinkSync(path.join(root, (await rowOf(data.id))!.storageKey));
    expect((await api().as(f.member).get(downloadUrl(data.id))).statusCode).toBe(404);
  });
});

describe('delete', () => {
  it('uploader or org admin; soft delete then bytes removed', async () => {
    const issue = await createIssue(t, f.orgId, f.teamId);
    const q = { query: `?targetType=issue&targetId=${issue.id}` };
    const a = await uploadOk(f.member, { filename: 'a.txt', data: 'a' }, q);
    const b = await uploadOk(f.member, { filename: 'b.txt', data: 'b' }, q);
    const pending0 = await uploadOk(f.member, { filename: 'p0.txt', data: 'p0' });

    expect((await api().as(f.owner).delete(metaUrl(a.id, other))).statusCode).toBe(404);
    expect((await api().as(f.viewer).delete(metaUrl(a.id))).statusCode).toBe(403);
    expect((await api().as(f.admin).delete(metaUrl(pending0.id))).statusCode).toBe(404);
    const key = (await rowOf(a.id))!.storageKey;
    expect((await api().as(f.member).delete(metaUrl(a.id))).statusCode).toBe(204);
    expect((await rowOf(a.id))!.deletedAt).not.toBeNull();
    expect(existsSync(path.join(root, key))).toBe(false);
    expect((await api().as(f.member).get(metaUrl(a.id))).statusCode).toBe(404);
    expect((await api().as(f.member).delete(metaUrl(a.id))).statusCode).toBe(404);

    expect((await api().as(f.admin).delete(metaUrl(b.id))).statusCode).toBe(204);
    const [removed] = await t.ctx.db
      .select()
      .from(schema.activities)
      .where(
        and(
          eq(schema.activities.entityId, issue.id),
          eq(schema.activities.action, 'attachment_removed'),
        ),
      );
    expect(removed).toBeDefined();

    // Someone else's pending upload is invisible, even to admins.
    const pending = await uploadOk(f.member, { filename: 'p.txt', data: 'p' });
    expect((await api().as(f.admin).delete(metaUrl(pending.id))).statusCode).toBe(404);
    expect((await api().as(f.member).delete(metaUrl(pending.id))).statusCode).toBe(204);
  });
});

describe('cleanupAttachments', () => {
  it('purges expired pending uploads and soft-deleted files; idempotent', async () => {
    const expired = await uploadOk(f.member, { filename: 'old.txt', data: 'old' });
    const fresh = await uploadOk(f.member, { filename: 'new.txt', data: 'new' });
    const deleted = await uploadOk(f.member, { filename: 'del.txt', data: 'del' });
    const issue = await createIssue(t, f.orgId, f.teamId);
    const linkedOld = await uploadOk(
      f.member,
      { filename: 'keep.txt', data: 'keep' },
      { query: `?targetType=issue&targetId=${issue.id}` },
    );
    const dayAgo = sql`now() - interval '25 hours'`;
    await t.ctx.db
      .update(schema.attachments)
      .set({ createdAt: dayAgo })
      .where(sql`${schema.attachments.id} IN (${expired.id}::uuid, ${linkedOld.id}::uuid)`);
    await t.ctx.db
      .update(schema.attachments)
      .set({ deletedAt: new Date() })
      .where(eq(schema.attachments.id, deleted.id));
    const keys = Object.fromEntries(
      await Promise.all(
        [expired, fresh, deleted, linkedOld].map(
          async (a) => [a.id, (await rowOf(a.id))!.storageKey] as const,
        ),
      ),
    );

    const first = await cleanupAttachments(t.ctx);
    expect(first.affected).toBeGreaterThanOrEqual(2);
    expect(await rowOf(expired.id)).toBeUndefined();
    expect(await rowOf(deleted.id)).toBeUndefined();
    expect(existsSync(path.join(root, keys[expired.id]!))).toBe(false);
    expect(existsSync(path.join(root, keys[deleted.id]!))).toBe(false);
    expect(await rowOf(fresh.id)).toBeDefined();
    expect(await rowOf(linkedOld.id)).toBeDefined();
    expect(existsSync(path.join(root, keys[linkedOld.id]!))).toBe(true);

    expect(await cleanupAttachments(t.ctx)).toEqual({ affected: 0 });

    // A purged upload can no longer be attached.
    const res = await api()
      .as(f.member)
      .post(`/api/v1/orgs/${f.orgId}/issues/${issue.id}/comments`, {
        body: doc('late'),
        attachmentIds: [expired.id],
      });
    expect(res.statusCode).toBe(400);
  });
});

describe('rate limiting', () => {
  it('limits uploads per principal', async () => {
    const limited = await createTestApp({
      rateLimit: true,
      overrides: { storage: new LocalDiskStorage(root) },
    });
    let last = 0;
    for (let n = 0; n < 61; n++) {
      const res = await upload(limited, f.member, f.orgId, { filename: 'x.exe', data: 'x' });
      last = res.statusCode;
      if (n < 60) expect(res.statusCode).toBe(415);
    }
    expect(last).toBe(429);
  });
});
