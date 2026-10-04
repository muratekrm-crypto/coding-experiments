import fc from 'fast-check';
import {
  getOperationAST,
  Kind,
  parse,
  specifiedRules,
  validate,
  type FragmentDefinitionNode,
} from 'graphql';
import { describe, expect, it } from 'vitest';
import { operationCost, operationShapeRule } from './limits';
import { buildGraphqlSchema } from './schema/root';

const schema = buildGraphqlSchema();
const limits = { maxDepth: 10, maxAliases: 20, maxRootFields: 10 };

function shapeErrors(query: string) {
  return validate(schema, parse(query), [...specifiedRules, operationShapeRule(limits)]).map(
    (e) => e.extensions,
  );
}

function cost(query: string, variables: Record<string, unknown> = {}) {
  const document = parse(query);
  const fragments = new Map(
    document.definitions
      .filter((d): d is FragmentDefinitionNode => d.kind === Kind.FRAGMENT_DEFINITION)
      .map((d) => [d.name.value, d]),
  );
  return operationCost(schema, fragments, getOperationAST(document)!, variables);
}

describe('operation shape rule', () => {
  it('measures depth through inline fragments and fragment spreads', () => {
    expect(shapeErrors('{ viewer { user { id } } }')).toEqual([]);
    const deep = `{ organization(id: "x") { issues { nodes { ... on Issue { ...P } } } } }
      fragment P on Issue { parent { parent { parent { parent { parent { parent { parent { id } } } } } } } }`;
    expect(shapeErrors(deep)).toEqual([
      expect.objectContaining({ limit: 'depth', value: 11, max: 10 }),
    ]);
  });

  it('ignores introspection subtrees for depth', () => {
    const q = `{ __schema { types { fields { type { ofType { ofType { ofType { ofType { ofType { name } } } } } } } } } }`;
    expect(shapeErrors(q)).toEqual([]);
  });

  it('counts aliases per fragment use without exponential work', () => {
    // 2^20 expanded uses if walked naively; memoized it is instant and reports the true count.
    const fragments = Array.from(
      { length: 20 },
      (_, i) =>
        `fragment F${i} on Viewer { ${i === 19 ? 'x: __typename' : `...F${i + 1} ...F${i + 1}`} }`,
    ).join('\n');
    const errors = shapeErrors(`{ viewer { ...F0 } }\n${fragments}`);
    expect(errors).toEqual([expect.objectContaining({ limit: 'aliases', value: 2 ** 19 })]);
  });

  it('counts root fields through fragments', () => {
    const roots = Array.from({ length: 6 }, (_, i) => `v${i}: viewer { user { id } }`).join(' ');
    expect(shapeErrors(`{ ...R ...R } fragment R on Query { ${roots} }`)).toEqual([
      expect.objectContaining({ limit: 'rootFields', value: 12 }),
    ]);
  });
});

describe('operation cost', () => {
  it('weights connections by first (literal, variable or default) and ignores scalars', () => {
    expect(cost('{ viewer { user { id name } } }')).toBe(2);
    const q = `query($n: Int) { organization(id: "x") { issues(first: $n) { nodes { id title assignee { id } } } } }`;
    expect(cost(q, { n: 10 })).toBe(2 + 10 * (1 + 1));
    expect(cost(q)).toBe(2 + 50 * 2);
    expect(
      cost('{ organization(id: "x") { issues(first: 3) { nodes { id title assignee { id } } } } }'),
    ).toBe(2 + 3 * 2);
  });

  it('uses list estimates for plain lists and the limit for search', () => {
    // organization (1) + 30 teams × (1 + 10 states × 1)
    expect(cost('{ organization(id: "x") { teams { id states { id } } } }')).toBe(
      1 + 30 * (1 + 10),
    );
    expect(cost('{ organization(id: "x") { search(query: "a", limit: 5) { id } } }')).toBe(1 + 5);
    // Per issue: node (1) + 10 labels × 1.
    expect(
      cost('{ organization(id: "x") { issues(first: 10) { nodes { labels { name } } } } }'),
    ).toBe(1 + 1 + 10 * (1 + 10));
  });

  it('charges mutations more than reads', () => {
    expect(cost('mutation { archiveIssue(orgId: "x", id: "y") { id } }')).toBe(10);
  });

  it('is monotonic in the page size', () => {
    const q = `query($n: Int) { organization(id: "x") { issues(first: $n) { nodes { children(first: $n) { nodes { id } } } } } }`;
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 100 }), fc.integer({ min: 0, max: 100 }), (a, b) => {
        const [lo, hi] = a <= b ? [a, b] : [b, a];
        expect(cost(q, { n: lo })).toBeLessThanOrEqual(cost(q, { n: hi }));
      }),
    );
  });
});
