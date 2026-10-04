import { describe, expect, it } from 'vitest';
import { findBreakingChanges, type OpenApiDoc } from './api-compat';

const json = (schema: object) => ({ content: { 'application/json': { schema: schema as never } } });
const issue = {
  type: 'object',
  properties: {
    id: { type: 'string' },
    title: { type: 'string' },
    status: { type: 'string', enum: ['open', 'closed'] },
    labels: {
      type: 'array',
      items: { type: 'object', properties: { id: { type: 'string' }, name: { type: 'string' } } },
    },
  },
};
const base = (): OpenApiDoc => ({
  paths: {
    '/issues': {
      get: {
        parameters: [{ name: 'limit', in: 'query', required: false }],
        responses: {
          '200': json({ type: 'object', properties: { data: { type: 'array', items: issue } } }),
        },
      },
      post: {
        requestBody: json({
          type: 'object',
          required: ['title'],
          properties: { title: { type: 'string' }, priority: { type: 'integer', enum: [0, 1, 2] } },
        }),
        responses: { '201': json({ type: 'object', properties: { data: issue } }) },
      },
    },
  },
});

describe('findBreakingChanges', () => {
  it('accepts identical and purely additive changes', () => {
    const next = base();
    next.paths['/projects'] = { get: { responses: {} } };
    next.paths['/issues']!.get!.parameters!.push({ name: 'q', in: 'query', required: false });
    (
      next.paths['/issues']!.post!.requestBody!.content!['application/json']!.schema!
        .properties as Record<string, unknown>
    ).description = { type: 'string' };
    expect(findBreakingChanges(base(), base())).toEqual([]);
    expect(findBreakingChanges(base(), next)).toEqual([]);
  });

  it('flags removed operations, new required inputs and removed body fields', () => {
    const next = base();
    delete next.paths['/issues']!.get;
    const body = next.paths['/issues']!.post!.requestBody!.content!['application/json']!.schema!;
    body.required = ['title', 'priority'];
    delete body.properties!.title;
    expect(findBreakingChanges(base(), next)).toEqual([
      'GET /issues: operation removed',
      'POST /issues body: request field "priority" became required',
      'POST /issues body: request field "title" was removed',
    ]);
  });

  it('flags a query parameter that became required and removed request enum values', () => {
    const next = base();
    next.paths['/issues']!.get!.parameters = [{ name: 'limit', in: 'query', required: true }];
    next.paths['/issues']!.post!.requestBody!.content![
      'application/json'
    ]!.schema!.properties!.priority = { type: 'integer', enum: [0, 1] };
    expect(findBreakingChanges(base(), next)).toEqual([
      'GET /issues: query parameter "limit" became required',
      'POST /issues body.priority: accepted value 2 was removed',
    ]);
  });

  it('flags removed/retyped response fields and new response enum values, including nested arrays', () => {
    const next = base();
    const changed = JSON.parse(JSON.stringify(issue));
    delete changed.properties.title;
    changed.properties.status = { type: 'string', enum: ['open', 'closed', 'archived'] };
    changed.properties.labels.items.properties.id = { type: 'integer' };
    next.paths['/issues']!.post!.responses!['201'] = json({
      type: 'object',
      properties: { data: changed },
    });
    expect(findBreakingChanges(base(), next)).toEqual([
      'POST /issues 201.data: response field "title" was removed',
      'POST /issues 201.data.status: new response value "archived"',
      'POST /issues 201.data.labels[].id: response type changed string → integer',
    ]);
  });
});
