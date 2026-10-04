/**
 * Breaking-change detection between two OpenAPI documents (the committed snapshot in
 * docs/api/openapi.json and the one generated from the current routes).
 *
 * Breaking for existing clients:
 *   - an operation (path + method) disappears,
 *   - a query parameter or body property becomes required, or a body property is removed
 *     (bodies are strict: unknown properties are rejected),
 *   - a property disappears from a success response, or its JSON type changes,
 *   - an enum value accepted in a request disappears / an enum value is added to a response
 *     (clients exhaustively switching on it would break).
 * Additions (new operations, optional inputs, new response fields) are compatible.
 */
type Schema = {
  type?: string | string[];
  properties?: Record<string, Schema>;
  required?: string[];
  items?: Schema;
  enum?: unknown[];
  anyOf?: Schema[];
  oneOf?: Schema[];
  allOf?: Schema[];
  nullable?: boolean;
};

interface Operation {
  parameters?: Array<{ name: string; in: string; required?: boolean; schema?: Schema }>;
  requestBody?: { content?: Record<string, { schema?: Schema }> };
  responses?: Record<string, { content?: Record<string, { schema?: Schema }> }>;
}

export interface OpenApiDoc {
  paths: Record<string, Record<string, Operation>>;
}

const typeOf = (s: Schema | undefined): string =>
  s?.type === undefined ? 'any' : Array.isArray(s.type) ? [...s.type].sort().join('|') : s.type;

/** Merge composition keywords into one property map (lenient: union of variants). */
function objectProps(s: Schema | undefined): Record<string, Schema> {
  if (!s) return {};
  const out: Record<string, Schema> = { ...(s.properties ?? {}) };
  for (const v of [...(s.allOf ?? []), ...(s.anyOf ?? []), ...(s.oneOf ?? [])])
    Object.assign(out, objectProps(v));
  return out;
}

function requiredSet(s: Schema | undefined): Set<string> {
  if (!s) return new Set();
  const out = new Set(s.required ?? []);
  for (const v of s.allOf ?? []) for (const r of requiredSet(v)) out.add(r);
  return out;
}

function compareRequest(
  prev: Schema | undefined,
  next: Schema | undefined,
  at: string,
  out: string[],
) {
  if (!prev || !next) return;
  const prevProps = objectProps(prev);
  const nextProps = objectProps(next);
  const prevReq = requiredSet(prev);
  for (const r of requiredSet(next))
    if (!prevReq.has(r)) out.push(`${at}: request field "${r}" became required`);
  for (const name of Object.keys(prevProps)) {
    if (!(name in nextProps)) {
      out.push(`${at}: request field "${name}" was removed`);
      continue;
    }
    const p = prevProps[name]!;
    const n = nextProps[name]!;
    if (p.enum && n.enum) {
      for (const v of p.enum)
        if (!n.enum.includes(v))
          out.push(`${at}.${name}: accepted value ${JSON.stringify(v)} was removed`);
    }
    if (p.properties || n.properties) compareRequest(p, n, `${at}.${name}`, out);
  }
}

function compareResponse(
  prev: Schema | undefined,
  next: Schema | undefined,
  at: string,
  out: string[],
) {
  if (!prev || !next) return;
  if (prev.items || next.items) compareResponse(prev.items, next.items, `${at}[]`, out);
  const prevProps = objectProps(prev);
  const nextProps = objectProps(next);
  for (const [name, p] of Object.entries(prevProps)) {
    const n = nextProps[name];
    if (!n) {
      out.push(`${at}: response field "${name}" was removed`);
      continue;
    }
    if (typeOf(p) !== 'any' && typeOf(n) !== 'any' && typeOf(p) !== typeOf(n))
      out.push(`${at}.${name}: response type changed ${typeOf(p)} → ${typeOf(n)}`);
    if (p.enum && n.enum) {
      for (const v of n.enum)
        if (!p.enum.includes(v)) out.push(`${at}.${name}: new response value ${JSON.stringify(v)}`);
    }
    compareResponse(p, n, `${at}.${name}`, out);
  }
}

const jsonSchema = (c: Record<string, { schema?: Schema }> | undefined) =>
  c?.['application/json']?.schema;

export function findBreakingChanges(prev: OpenApiDoc, next: OpenApiDoc): string[] {
  const out: string[] = [];
  for (const [path, methods] of Object.entries(prev.paths)) {
    for (const [method, prevOp] of Object.entries(methods)) {
      const at = `${method.toUpperCase()} ${path}`;
      const nextOp = next.paths[path]?.[method];
      if (!nextOp) {
        out.push(`${at}: operation removed`);
        continue;
      }
      const prevParams = new Map((prevOp.parameters ?? []).map((p) => [`${p.in}:${p.name}`, p]));
      for (const p of nextOp.parameters ?? []) {
        if (p.in === 'path') continue;
        const before = prevParams.get(`${p.in}:${p.name}`);
        if (p.required && !before?.required)
          out.push(`${at}: ${p.in} parameter "${p.name}" became required`);
      }
      compareRequest(
        jsonSchema(prevOp.requestBody?.content),
        jsonSchema(nextOp.requestBody?.content),
        `${at} body`,
        out,
      );
      for (const [status, res] of Object.entries(prevOp.responses ?? {})) {
        if (!status.startsWith('2')) continue;
        compareResponse(
          jsonSchema(res.content),
          jsonSchema(nextOp.responses?.[status]?.content),
          `${at} ${status}`,
          out,
        );
      }
    }
  }
  return out;
}
