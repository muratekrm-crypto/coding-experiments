import {
  GraphQLBoolean,
  GraphQLEnumType,
  GraphQLError,
  GraphQLFloat,
  GraphQLID,
  GraphQLInt,
  GraphQLList,
  GraphQLNonNull,
  GraphQLObjectType,
  GraphQLScalarType,
  GraphQLString,
  Kind,
  valueFromASTUntyped,
  type GraphQLFieldConfig,
  type GraphQLFieldConfigArgumentMap,
  type GraphQLNullableType,
  type GraphQLOutputType,
  type GraphQLType,
} from 'graphql';
import { isValidDateOnly } from '@nexus/shared';
import type { GqlContext } from '../context';

/**
 * Typed building blocks for the code-first schema. Resolvers are plain functions over explicit
 * TypeScript source types: `fieldsOf<IssueRow>()` binds the parent type, object fields infer the
 * child source type from the target GraphQL object type (`ObjectType<T>`), and enum fields carry
 * their value union — so a resolver returning the wrong shape is a compile error.
 */

export type MaybePromise<T> = T | Promise<T>;
export type ObjectType<T> = GraphQLObjectType<T, GqlContext>;
/** Arguments of a field without arguments. */
export type NoArgs = Record<string, never>;

export function nn<T extends GraphQLNullableType>(type: T): GraphQLNonNull<T> {
  return new GraphQLNonNull(type);
}

/** `[T!]!` */
export function listOf<T extends GraphQLNullableType>(
  type: T,
): GraphQLNonNull<GraphQLList<GraphQLNonNull<T>>> {
  return nn(new GraphQLList(nn(type)));
}

// ------------------------------------------------------------------------------- scalars

const ISO_INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?Z$/;

function invalidScalar(name: string, message: string): GraphQLError {
  return new GraphQLError(`${name}: ${message}`, { extensions: { code: 'BAD_USER_INPUT' } });
}

export const DateTimeScalar = new GraphQLScalarType<string, string>({
  name: 'DateTime',
  description:
    'An instant in time, serialized as an ISO-8601 UTC string (e.g. 2026-01-31T09:30:00.000Z).',
  serialize(value) {
    if (value instanceof Date) return value.toISOString();
    if (typeof value === 'string' && ISO_INSTANT.test(value)) return value;
    throw new GraphQLError('DateTime cannot represent this value');
  },
  parseValue(value) {
    if (typeof value === 'string' && ISO_INSTANT.test(value) && !Number.isNaN(Date.parse(value)))
      return value;
    throw invalidScalar('DateTime', 'expected an ISO-8601 UTC timestamp');
  },
  parseLiteral(ast) {
    if (
      ast.kind === Kind.STRING &&
      ISO_INSTANT.test(ast.value) &&
      !Number.isNaN(Date.parse(ast.value))
    )
      return ast.value;
    throw invalidScalar('DateTime', 'expected an ISO-8601 UTC timestamp');
  },
});

export const DateScalar = new GraphQLScalarType<string, string>({
  name: 'Date',
  description: 'A calendar date without time zone, serialized as YYYY-MM-DD.',
  serialize(value) {
    if (typeof value === 'string' && isValidDateOnly(value)) return value;
    throw new GraphQLError('Date cannot represent this value');
  },
  parseValue(value) {
    if (typeof value === 'string' && isValidDateOnly(value)) return value;
    throw invalidScalar('Date', 'expected a YYYY-MM-DD date');
  },
  parseLiteral(ast) {
    if (ast.kind === Kind.STRING && isValidDateOnly(ast.value)) return ast.value;
    throw invalidScalar('Date', 'expected a YYYY-MM-DD date');
  },
});

export const JSONScalar = new GraphQLScalarType<unknown, unknown>({
  name: 'JSON',
  description:
    'Arbitrary JSON (rich text documents are ProseMirror JSON; inputs are validated by the same schemas as the REST API).',
  serialize: (value) => value,
  parseValue: (value) => value,
  parseLiteral: (ast, variables) => valueFromASTUntyped(ast, variables),
});

// --------------------------------------------------------------------------------- enums

/** An enum type whose internal values are the domain strings `T` (names are UPPER_CASE). */
export type EnumType<T extends string> = GraphQLEnumType & { readonly __values?: T };

export function enumType<T extends string>(
  name: string,
  values: readonly T[],
  description?: string,
): EnumType<T> {
  return new GraphQLEnumType({
    name,
    description,
    values: Object.fromEntries(values.map((v) => [v.toUpperCase(), { value: v }])),
  });
}

/** An enum whose GraphQL names differ from the internal values (e.g. UPDATED_AT → updatedAt). */
export function mappedEnumType<T extends string>(
  name: string,
  values: Record<string, T>,
  description?: string,
): EnumType<T> {
  return new GraphQLEnumType({
    name,
    description,
    values: Object.fromEntries(Object.entries(values).map(([k, v]) => [k, { value: v }])),
  });
}

// ------------------------------------------------------------------------- field builders

type Resolve<P, A, R> = (source: P, args: A, ctx: GqlContext) => MaybePromise<R>;

export interface FieldOptions {
  description?: string;
  args?: GraphQLFieldConfigArgumentMap;
  deprecationReason?: string;
}

function build<P, A, R>(
  type: GraphQLOutputType,
  resolve: Resolve<P, A, R>,
  options: FieldOptions = {},
): GraphQLFieldConfig<P, GqlContext, A> {
  return { type, resolve: (source, args, ctx) => resolve(source, args, ctx), ...options };
}

function scalarField<R>(type: GraphQLOutputType) {
  return <P, A = NoArgs>(resolve: Resolve<P, A, R>, options?: FieldOptions) =>
    build<P, A, R>(type, resolve, options);
}

/**
 * Field builders bound to a parent source type `P`:
 *   const f = fieldsOf<IssueRow>();  f.string((i) => i.title)
 */
export function fieldsOf<P>() {
  const s = <R>(type: GraphQLOutputType) =>
    scalarField<R>(type) as <A = NoArgs>(
      resolve: Resolve<P, A, R>,
      options?: FieldOptions,
    ) => GraphQLFieldConfig<P, GqlContext, A>;
  return {
    id: s<string>(nn(GraphQLID)),
    nullableId: s<string | null>(GraphQLID),
    string: s<string>(nn(GraphQLString)),
    nullableString: s<string | null>(GraphQLString),
    int: s<number>(nn(GraphQLInt)),
    nullableInt: s<number | null>(GraphQLInt),
    float: s<number>(nn(GraphQLFloat)),
    nullableFloat: s<number | null>(GraphQLFloat),
    boolean: s<boolean>(nn(GraphQLBoolean)),
    dateTime: s<Date | string>(nn(DateTimeScalar)),
    nullableDateTime: s<Date | string | null>(DateTimeScalar),
    date: s<string>(nn(DateScalar)),
    nullableDate: s<string | null>(DateScalar),
    json: s<unknown>(nn(JSONScalar)),
    nullableJson: s<unknown>(JSONScalar),
    enum: <T extends string, A = NoArgs>(
      type: EnumType<T>,
      resolve: Resolve<P, A, NoInfer<T>>,
      options?: FieldOptions,
    ) => build<P, A, T>(nn(type), resolve, options),
    nullableEnum: <T extends string, A = NoArgs>(
      type: EnumType<T>,
      resolve: Resolve<P, A, NoInfer<T> | null>,
      options?: FieldOptions,
    ) => build<P, A, T | null>(type, resolve, options),
    object: <C, A = NoArgs>(
      type: ObjectType<C>,
      resolve: Resolve<P, A, NoInfer<C>>,
      options?: FieldOptions,
    ) => build<P, A, C>(nn(type), resolve, options),
    nullableObject: <C, A = NoArgs>(
      type: ObjectType<C>,
      resolve: Resolve<P, A, NoInfer<C> | null>,
      options?: FieldOptions,
    ) => build<P, A, C | null>(type, resolve, options),
    list: <C, A = NoArgs>(
      type: ObjectType<C>,
      resolve: Resolve<P, A, readonly NoInfer<C>[]>,
      options?: FieldOptions,
    ) => build<P, A, readonly C[]>(listOf(type), resolve, options),
  };
}

/** Non-null argument helper for argument maps. */
export function arg(
  type: GraphQLType & GraphQLNullableType,
  description?: string,
  defaultValue?: unknown,
) {
  return { type, description, defaultValue };
}

// ---------------------------------------------------------------------------- connections

export interface PageInfoSource {
  hasNextPage: boolean;
  hasPreviousPage: boolean;
  startCursor: string | null;
  endCursor: string | null;
}

export const PageInfoType: ObjectType<PageInfoSource> = new GraphQLObjectType<
  PageInfoSource,
  GqlContext
>({
  name: 'PageInfo',
  description: 'Relay page info. Pagination is forward-only (keyset): pass `endCursor` as `after`.',
  fields: () => {
    const f = fieldsOf<PageInfoSource>();
    return {
      hasNextPage: f.boolean((p) => p.hasNextPage),
      hasPreviousPage: f.boolean((p) => p.hasPreviousPage, {
        description: 'True when the page was requested with an `after` cursor.',
      }),
      startCursor: f.nullableString((p) => p.startCursor),
      endCursor: f.nullableString((p) => p.endCursor),
    };
  },
});

/** A page of nodes with one cursor per node (cursor i resumes the list right after node i). */
export interface ConnectionSource<T> {
  nodes: readonly T[];
  cursors: readonly string[];
  hasNextPage: boolean;
  /** The `after` argument the page was requested with. */
  after: string | null;
}

export function connectionOf<T>(
  page: { cursors: readonly string[]; nodes: readonly T[]; hasMore: boolean },
  after: string | null | undefined,
): ConnectionSource<T> {
  return {
    nodes: page.nodes,
    cursors: page.cursors,
    hasNextPage: page.hasMore,
    after: after ?? null,
  };
}

interface EdgeSource<T> {
  node: T;
  cursor: string;
}

/** `<Name>Connection { edges { cursor node } nodes pageInfo }` + `<Name>Edge`. */
export function connectionType<T>(
  name: string,
  node: ObjectType<T>,
): ObjectType<ConnectionSource<T>> {
  const edge = new GraphQLObjectType<EdgeSource<T>, GqlContext>({
    name: `${name}Edge`,
    fields: () => {
      const f = fieldsOf<EdgeSource<T>>();
      return {
        cursor: f.string((e) => e.cursor),
        node: f.object(node, (e) => e.node),
      };
    },
  });
  return new GraphQLObjectType<ConnectionSource<T>, GqlContext>({
    name: `${name}Connection`,
    fields: () => {
      const f = fieldsOf<ConnectionSource<T>>();
      return {
        edges: f.list(edge, (c) => c.nodes.map((n, i) => ({ node: n, cursor: c.cursors[i]! }))),
        nodes: f.list(node, (c) => c.nodes),
        pageInfo: f.object(PageInfoType, (c) => ({
          hasNextPage: c.hasNextPage,
          hasPreviousPage: c.after !== null,
          startCursor: c.cursors[0] ?? null,
          endCursor: c.cursors.at(-1) ?? null,
        })),
      };
    },
  });
}

/** `first` / `after` arguments of every connection field. */
export const connectionArgs: GraphQLFieldConfigArgumentMap = {
  first: {
    type: GraphQLInt,
    description: 'Page size, 1–100 (default 50).',
  },
  after: {
    type: GraphQLString,
    description: 'Return items after this cursor (`pageInfo.endCursor`).',
  },
};

export interface ConnectionArgs {
  first?: number | null;
  after?: string | null;
}
