import { Readable } from 'node:stream';
import { z } from 'zod';
import { attachmentsContract, orgParams, pageOf } from '@nexus/shared/contracts';
import { defineRoute, type AnyRoute } from '../../http/route';
import { RATE_LIMITS } from '../../lib/rate-limit';
import { contentDisposition, isInlineAllowed, responseContentType } from './filetypes';
import {
  deleteAttachment,
  getAttachment,
  listIssueAttachments,
  openAttachmentStream,
  uploadAttachment,
} from './service';

const TAG = ['Attachments'];
const {
  attachmentParams,
  attachmentSchema,
  downloadAttachmentQuery,
  issueAttachmentsParams,
  listIssueAttachmentsQuery,
  uploadAttachmentForm,
  uploadAttachmentQuery,
} = attachmentsContract;

/** Streamed file body (validated as a stream; the bytes are opaque). */
const fileStream = z.custom<Readable>((v) => v instanceof Readable, 'Expected a byte stream');

/** REST routes for the attachments module. */
export const attachmentsRoutes: AnyRoute[] = [
  defineRoute({
    method: 'POST',
    url: '/api/v1/orgs/:orgId/attachments',
    tags: TAG,
    summary: 'Upload a file (multipart/form-data, field "file")',
    description:
      'Accepted: png, jpeg, gif, webp, pdf, txt, md, csv, json, zip, docx, xlsx, pptx, mp4, mov (max 25 MB). ' +
      'The type is verified from the file content; mismatching or other types are rejected with 415. ' +
      'Optionally link the upload to an issue or document with ?targetType=&targetId= ' +
      '(or form fields placed before the file). Unlinked uploads stay pending until attached to ' +
      'content by id and are purged after 24 hours.',
    auth: 'required',
    org: true,
    params: orgParams,
    query: uploadAttachmentQuery,
    body: uploadAttachmentForm,
    consumes: 'multipart/form-data',
    rateLimit: [{ rule: RATE_LIMITS.upload, by: 'principal' }],
    response: { 201: z.object({ data: attachmentSchema }) },
    handler: async ({ ctx, req, reply, org, actor, query }) => {
      const data = await uploadAttachment(ctx, org, actor, req, query);
      reply.code(201);
      return { data };
    },
  }),

  defineRoute({
    method: 'GET',
    url: '/api/v1/orgs/:orgId/issues/:issueId/attachments',
    tags: TAG,
    summary: 'List the files attached to an issue (oldest first)',
    description:
      'Files uploaded with ?targetType=issue&targetId=… (comment attachments are returned with ' +
      'their comments). Readable by everyone who can read the issue.',
    auth: 'required',
    org: true,
    params: issueAttachmentsParams,
    query: listIssueAttachmentsQuery,
    response: { 200: pageOf(attachmentSchema) },
    handler: async ({ ctx, org, params, query }) =>
      listIssueAttachments(ctx, org, params.issueId, query),
  }),

  defineRoute({
    method: 'GET',
    url: '/api/v1/orgs/:orgId/attachments/:attachmentId',
    tags: TAG,
    summary: 'Get attachment metadata',
    auth: 'required',
    org: true,
    params: attachmentParams,
    response: { 200: z.object({ data: attachmentSchema }) },
    handler: async ({ ctx, org, params }) => ({
      data: (await getAttachment(ctx, org, params.attachmentId)).dto,
    }),
  }),

  defineRoute({
    method: 'GET',
    url: '/api/v1/orgs/:orgId/attachments/:attachmentId/download',
    tags: TAG,
    summary: 'Download the file bytes',
    description:
      'Served with Content-Disposition attachment by default; ?disposition=inline is honoured ' +
      'only for images (png, jpeg, gif, webp) and PDF. Responses are sandboxed (CSP) and never ' +
      'content-sniffed.',
    auth: 'required',
    org: true,
    params: attachmentParams,
    query: downloadAttachmentQuery,
    response: { 200: fileStream },
    handler: async ({ ctx, org, params, query, reply }) => {
      const { access } = await getAttachment(ctx, org, params.attachmentId);
      const { row } = access;
      const stream = await openAttachmentStream(ctx, access);
      const disposition =
        query.disposition === 'inline' && isInlineAllowed(row.contentType)
          ? 'inline'
          : 'attachment';
      reply
        .header('content-type', responseContentType(row.contentType))
        .header('content-length', String(row.sizeBytes))
        .header('content-disposition', contentDisposition(disposition, row.filename))
        .header('x-content-type-options', 'nosniff')
        .header('content-security-policy', "default-src 'none'; sandbox")
        .header('cache-control', 'private')
        .header('etag', `"${row.sha256}"`);
      return stream;
    },
  }),

  defineRoute({
    method: 'DELETE',
    url: '/api/v1/orgs/:orgId/attachments/:attachmentId',
    tags: TAG,
    summary: 'Delete an attachment (uploader or org admin)',
    auth: 'required',
    org: true,
    params: attachmentParams,
    response: { 204: z.null() },
    handler: async ({ ctx, org, actor, params, reply }) => {
      await deleteAttachment(ctx, org, actor, params.attachmentId);
      reply.code(204);
    },
  }),
];
