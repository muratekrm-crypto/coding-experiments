import {
  getNamedType,
  getNullableType,
  GraphQLError,
  isCompositeType,
  isInterfaceType,
  isLeafType,
  isListType,
  isObjectType,
  Kind,
  type FieldNode,
  type FragmentDefinitionNode,
  type GraphQLCompositeType,
  type GraphQLField,
  type GraphQLSchema,
  type OperationDefinitionNode,
  type SelectionSetNode,
  type ValidationRule,
  type ValueNode,
} from 'graphql';
import { LIMITS } from '@nexus/shared';

/**
 * Query limits. Static limits (depth, aliases, root fields) are graphql-js validation rules;
 * the cost needs variable values (`first: $n`) and is computed after variable coercion.
 * Fragments are measured once and reused (memoized), so a document cannot make the analysis
 * itself expensive.
 */

export const GRAPHQL_LIMITS = {
  /** Raw request body (variables can carry a large rich-text description). */
  maxBodyBytes: 1024 * 1024,
  /** The query document itself. */
  maxDocumentBytes: 16 * 1024,
  /** Lexer tokens (graphql-js aborts parsing beyond this). */
  maxTokens: 3_000,
  maxAliases: 20,
  /** Fields selected on the root operation type (Query / Mutation). */
  maxRootFields: 10,
  /** Validation errors reported for one document. */
  maxValidationErrors: 25,
  defaultPageSize: LIMITS.pageSizeDefault,
  maxPageSize: LIMITS.pageSizeMax,
} as const;

/** Assumed sizes of plain (non-connection) list fields, for the cost estimate. */
const LIST_SIZES: Record<string, number> = {
  'Organization.teams': 30,
  'Organization.labels': 100,
  'Organization.spaces': 50,
  'Team.states': 10,
  'Team.labels': 30,
  'Issue.labels': 10,
  'Issue.relations': 10,
  'Project.teams': 10,
  'Project.milestones': 20,
  'Viewer.memberships': 20,
  'Comment.replies': 20,
  'Comment.reactions': 10,
  'Comment.attachments': 5,
  'Document.breadcrumbs': 10,
};
const DEFAULT_LIST_SIZE = 10;
const MUTATION_COST = 10;
const INTROSPECTION_COST = 100;

function limitError(
  message: string,
  node: OperationDefinitionNode,
  extensions: Record<string, unknown>,
) {
  return new GraphQLError(message, {
    nodes: [node],
    extensions: { code: 'GRAPHQL_VALIDATION_FAILED', ...extensions },
  });
}

interface Shape {
  depth: number;
  aliases: number;
  /** Fields at this level (through fragments), i.e. root fields for an operation. */
  fields: number;
}

const EMPTY: Shape = { depth: 0, aliases: 0, fields: 0 };
const isIntrospection = (name: string) => name === '__schema' || name === '__type';

/** Max depth, total aliases (fragments counted per use) and root field count of each operation. */
export function operationShapeRule(limits: {
  maxDepth: number;
  maxAliases: number;
  maxRootFields: number;
}): ValidationRule {
  return (context) => {
    const memo = new Map<string, Shape>();
    const visiting = new Set<string>();

    const fragmentShape = (name: string): Shape => {
      const cached = memo.get(name);
      if (cached) return cached;
      const fragment = context.getFragment(name);
      // Unknown fragments and cycles are reported by the standard rules.
      if (!fragment || visiting.has(name)) return EMPTY;
      visiting.add(name);
      const shape = shapeOf(fragment.selectionSet);
      visiting.delete(name);
      memo.set(name, shape);
      return shape;
    };

    const shapeOf = (set: SelectionSetNode): Shape => {
      let depth = 0;
      let aliases = 0;
      let fields = 0;
      for (const selection of set.selections) {
        if (selection.kind === Kind.FIELD) {
          fields += 1;
          if (selection.alias) aliases += 1;
          // Introspection is bounded by the schema (and disabled in production).
          const child =
            selection.selectionSet && !isIntrospection(selection.name.value)
              ? shapeOf(selection.selectionSet)
              : EMPTY;
          depth = Math.max(depth, 1 + child.depth);
          aliases += child.aliases;
        } else {
          const inner =
            selection.kind === Kind.INLINE_FRAGMENT
              ? shapeOf(selection.selectionSet)
              : fragmentShape(selection.name.value);
          depth = Math.max(depth, inner.depth);
          aliases += inner.aliases;
          fields += inner.fields;
        }
      }
      return { depth, aliases, fields };
    };

    return {
      OperationDefinition(node) {
        const shape = shapeOf(node.selectionSet);
        if (shape.depth > limits.maxDepth)
          context.reportError(
            limitError(
              `Query depth ${shape.depth} exceeds the maximum of ${limits.maxDepth}`,
              node,
              {
                limit: 'depth',
                value: shape.depth,
                max: limits.maxDepth,
              },
            ),
          );
        if (shape.aliases > limits.maxAliases)
          context.reportError(
            limitError(
              `${shape.aliases} aliases exceed the maximum of ${limits.maxAliases}`,
              node,
              {
                limit: 'aliases',
                value: shape.aliases,
                max: limits.maxAliases,
              },
            ),
          );
        if (shape.fields > limits.maxRootFields)
          context.reportError(
            limitError(
              `${shape.fields} root fields exceed the maximum of ${limits.maxRootFields}`,
              node,
              { limit: 'rootFields', value: shape.fields, max: limits.maxRootFields },
            ),
          );
      },
    };
  };
}

// -------------------------------------------------------------------------------------- cost

function argumentValue(
  field: FieldNode,
  name: string,
  variables: Readonly<Record<string, unknown>>,
): unknown {
  const node: ValueNode | undefined = field.arguments?.find((a) => a.name.value === name)?.value;
  if (!node) return undefined;
  if (node.kind === Kind.VARIABLE) return variables[node.name.value];
  if (node.kind === Kind.INT) return Number(node.value);
  return undefined;
}

function sizeArgument(
  field: FieldNode,
  definition: GraphQLField<unknown, unknown>,
  name: string,
  variables: Readonly<Record<string, unknown>>,
  fallback: number,
): number {
  const given = argumentValue(field, name, variables);
  const declared = definition.args.find((a) => a.name === name)?.defaultValue;
  const value =
    typeof given === 'number' ? given : typeof declared === 'number' ? declared : fallback;
  // Out-of-range sizes are rejected by the resolvers; cap so the estimate stays finite.
  return Math.min(Math.max(value, 0), 10_000);
}

/**
 * Estimated cost of an operation: every object (field or list item) costs 1, connections
 * multiply the cost of their selection by `first` (default page size), plain lists by a known
 * size estimate (`limit` for search), and each mutation field costs a fixed write price.
 * Scalars are free.
 */
export function operationCost(
  schema: GraphQLSchema,
  fragments: ReadonlyMap<string, FragmentDefinitionNode>,
  operation: OperationDefinitionNode,
  variables: Readonly<Record<string, unknown>>,
): number {
  const memo = new Map<string, number>();

  const fragmentCost = (name: string): number => {
    const cached = memo.get(name);
    if (cached !== undefined) return cached;
    const fragment = fragments.get(name);
    const type = fragment && schema.getType(fragment.typeCondition.name.value);
    memo.set(name, 0); // cycle guard (cycles are rejected by validation anyway)
    const cost =
      fragment && type && isCompositeType(type) ? selectionCost(fragment.selectionSet, type) : 0;
    memo.set(name, cost);
    return cost;
  };

  const selectionCost = (set: SelectionSetNode, parent: GraphQLCompositeType): number => {
    let total = 0;
    for (const selection of set.selections) {
      if (selection.kind === Kind.FIELD) total += fieldCost(selection, parent);
      else if (selection.kind === Kind.FRAGMENT_SPREAD) total += fragmentCost(selection.name.value);
      else {
        const type = selection.typeCondition
          ? schema.getType(selection.typeCondition.name.value)
          : parent;
        if (type && isCompositeType(type)) total += selectionCost(selection.selectionSet, type);
      }
    }
    return total;
  };

  const fieldCost = (node: FieldNode, parent: GraphQLCompositeType): number => {
    const name = node.name.value;
    if (name === '__typename') return 0;
    if (isIntrospection(name)) return INTROSPECTION_COST;
    if (!isObjectType(parent) && !isInterfaceType(parent)) return 0;
    const definition = parent.getFields()[name];
    if (!definition) return 0;
    const named = getNamedType(definition.type);
    if (isLeafType(named) || !isCompositeType(named)) return 0;
    const childCost = node.selectionSet ? selectionCost(node.selectionSet, named) : 0;
    const base = parent === mutationType ? MUTATION_COST : 1;
    if (named.name.endsWith('Connection')) {
      // The connection's `nodes` / `edges` already cost 1 per item inside `childCost`.
      const first = sizeArgument(
        node,
        definition,
        'first',
        variables,
        GRAPHQL_LIMITS.defaultPageSize,
      );
      return base + first * childCost;
    }
    // Plain lists: every item is an object (1) plus its selection. Connection edges/nodes are
    // not multiplied again (their size is the connection's `first`).
    if (isListType(getNullableType(definition.type)) && !parent.name.endsWith('Connection')) {
      const size =
        `${parent.name}.${name}` === 'Organization.search'
          ? sizeArgument(node, definition, 'limit', variables, 20)
          : (LIST_SIZES[`${parent.name}.${name}`] ?? DEFAULT_LIST_SIZE);
      return size * (base + childCost);
    }
    return base + childCost;
  };

  const mutationType = schema.getMutationType();
  const root = operation.operation === 'mutation' ? mutationType : schema.getQueryType();
  return root ? selectionCost(operation.selectionSet, root) : 0;
}
