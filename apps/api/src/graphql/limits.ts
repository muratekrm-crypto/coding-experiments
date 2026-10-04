import {
  getNamedType,
  getNullableType,
  isInterfaceType,
  isListType,
  isObjectType,
  Kind,
  type DocumentNode,
  type FragmentDefinitionNode,
  type GraphQLNamedType,
  type GraphQLSchema,
  type SelectionSetNode,
  type ValueNode,
} from 'graphql';

/*
 * Static query analysis, run before execution: depth, alias count and an estimated cost
 * where list fields multiply the cost of their children by their page size (`first`,
 * defaulting to DEFAULT_PAGE). A query like `issues(first: 100) { comments { author } }`
 * is priced for the rows it could touch, so expensive shapes are rejected up front
 * instead of being discovered by the database.
 */

export interface QueryLimits {
  maxDepth: number;
  maxCost: number;
  maxAliases: number;
}

export interface QueryAnalysis {
  depth: number;
  cost: number;
  aliases: number;
}

const DEFAULT_PAGE = 50;
const MAX_PAGE = 100;

function intValue(node: ValueNode | undefined, variables: Record<string, unknown>): number | null {
  if (!node) return null;
  if (node.kind === Kind.INT) return Number(node.value);
  if (node.kind === Kind.VARIABLE) {
    const v = variables[node.name.value];
    return typeof v === 'number' ? v : null;
  }
  return null;
}

export function analyzeQuery(
  schema: GraphQLSchema,
  document: DocumentNode,
  operationName: string | null | undefined,
  variables: Record<string, unknown> = {},
): QueryAnalysis {
  const fragments = new Map<string, FragmentDefinitionNode>();
  for (const def of document.definitions)
    if (def.kind === Kind.FRAGMENT_DEFINITION) fragments.set(def.name.value, def);
  const operations = document.definitions.filter((d) => d.kind === Kind.OPERATION_DEFINITION);
  const op = operationName
    ? operations.find((o) => o.name?.value === operationName)
    : operations.length === 1
      ? operations[0]
      : undefined;
  if (!op || op.kind !== Kind.OPERATION_DEFINITION) return { depth: 0, cost: 0, aliases: 0 };
  const root =
    op.operation === 'mutation'
      ? schema.getMutationType()
      : op.operation === 'subscription'
        ? schema.getSubscriptionType()
        : schema.getQueryType();
  if (!root) return { depth: 0, cost: 0, aliases: 0 };

  let aliases = 0;
  let maxDepth = 0;

  function walk(
    set: SelectionSetNode,
    parent: GraphQLNamedType,
    depth: number,
    visiting: Set<string>,
  ): number {
    maxDepth = Math.max(maxDepth, depth);
    if (!isObjectType(parent) && !isInterfaceType(parent)) return 0;
    const fields = parent.getFields();
    let cost = 0;
    for (const sel of set.selections) {
      if (sel.kind === Kind.FIELD) {
        const name = sel.name.value;
        if (name.startsWith('__')) continue; // introspection is governed separately
        if (sel.alias) aliases += 1;
        const def = fields[name];
        if (!def) continue;
        const nullable = getNullableType(def.type);
        const named = getNamedType(def.type);
        const isList = isListType(nullable);
        const first = intValue(
          sel.arguments?.find((a) => a.name.value === 'first')?.value,
          variables,
        );
        const multiplier = isList ? Math.min(Math.max(first ?? DEFAULT_PAGE, 1), MAX_PAGE) : 1;
        const children = sel.selectionSet ? walk(sel.selectionSet, named, depth + 1, visiting) : 0;
        cost += 1 + multiplier * children;
      } else if (sel.kind === Kind.INLINE_FRAGMENT) {
        const typed = sel.typeCondition ? schema.getType(sel.typeCondition.name.value) : parent;
        if (typed) cost += walk(sel.selectionSet, typed, depth, visiting);
      } else {
        const name = sel.name.value;
        const fragment = fragments.get(name);
        if (!fragment || visiting.has(name)) continue; // cycles are a validation error anyway
        const typed = schema.getType(fragment.typeCondition.name.value);
        if (!typed) continue;
        visiting.add(name);
        cost += walk(fragment.selectionSet, typed, depth, visiting);
        visiting.delete(name);
      }
    }
    return cost;
  }

  const cost = walk(op.selectionSet, root, 1, new Set());
  return { depth: maxDepth, cost, aliases };
}

export function limitViolation(a: QueryAnalysis, limits: QueryLimits): string | null {
  if (a.depth > limits.maxDepth) return `Query is too deep (${a.depth} > ${limits.maxDepth})`;
  if (a.aliases > limits.maxAliases)
    return `Too many aliases (${a.aliases} > ${limits.maxAliases})`;
  if (a.cost > limits.maxCost)
    return `Query is too expensive (estimated cost ${a.cost} > ${limits.maxCost})`;
  return null;
}
