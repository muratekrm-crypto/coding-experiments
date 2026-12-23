/**
 * Building blocks for checking data. A rule looks at one value and reports everything that is wrong with it,
 * instead of stopping at the first mistake.
 */

/** `at` is the place as a path: "products.osk_garden_peas.price". */
export type Report = (at: string, problem: string) => void;
export type Rule = (value: unknown, at: string, report: Report) => void;

export function text(maxLength = 60): Rule {
  return (value, at, report) => {
    if (typeof value !== 'string') report(at, `is ${show(value)}, but should be a text`);
    else if (value.trim() !== value || value === '') report(at, 'is empty or has spaces at its ends');
    else if (value.length > maxLength) report(at, `has ${value.length} characters, the limit is ${maxLength}`);
  };
}

/** From `min` to `max`, both included. */
export function number(min: number, max: number): Rule {
  return (value, at, report) => {
    if (typeof value !== 'number' || !Number.isFinite(value)) report(at, `is ${show(value)}, but should be a number`);
    else if (value < min || value > max) report(at, `is ${value}, but should be from ${min} to ${max}`);
  };
}

/** A multiple of `step` from `min` to `max`. */
export function steps(step: number, min: number, max: number): Rule {
  const inRange = number(min, max);
  return (value, at, report) => {
    inRange(value, at, report);
    if (typeof value === 'number' && Math.abs(value / step - Math.round(value / step)) > 1e-6) {
      report(at, `is ${value}, which is not a multiple of ${step}`);
    }
  };
}

export const flag: Rule = (value, at, report) => {
  if (typeof value !== 'boolean') report(at, `is ${show(value)}, but should be true or false`);
};

/** One of these words. `what` names them if the list is long: "ink". */
export function oneOf(words: Iterable<string>, what?: string): Rule {
  const known = new Set(words);
  return (value, at, report) => {
    if (known.has(value as string)) return;
    report(at, what ? `names the ${what} ${show(value)}, which does not exist` : `is ${show(value)}, but should be ${[...known].join(' or ')}`);
  };
}

export function nullOr(rule: Rule): Rule {
  return (value, at, report) => {
    if (value !== null) rule(value, at, report);
  };
}

export function list(item: Rule, min = 0, max = Infinity): Rule {
  return (value, at, report) => {
    if (!Array.isArray(value)) return report(at, `is ${show(value)}, but should be a list`);
    if (value.length < min || value.length > max) report(at, `has ${value.length} entries, but should have ${min === max ? min : `${min} to ${max}`}`);
    value.forEach((entry, i) => item(entry, `${at}[${i}]`, report));
  };
}

/** A field that may be missing. */
export function optional(rule: Rule): Rule {
  const lenient: Rule = (value, at, report) => rule(value, at, report);
  return Object.assign(lenient, { optional: true });
}

/** Exactly these fields: missing ones and unknown ones are reported. */
export function object(fields: Record<string, Rule>): Rule {
  return (value, at, report) => {
    if (!isObject(value)) return report(at, `is ${show(value)}, but should have fields`);
    for (const [name, rule] of Object.entries(fields)) {
      if (name in value) rule(value[name], `${at}.${name}`, report);
      else if (!('optional' in rule)) report(at, `has no ${name}`);
    }
    for (const name of Object.keys(value)) if (!(name in fields)) report(at, `has an unknown field ${name}`);
  };
}

/** Entries by id, all of the same kind. */
export function keyed(entry: Rule): Rule {
  return (value, at, report) => {
    if (!isObject(value)) return report(at, `is ${show(value)}, but should be a table`);
    for (const [id, row] of Object.entries(value)) {
      if (!isId(id)) report(`${at}.${id}`, 'is not a lower snake case id');
      entry(row, `${at}.${id}`, report);
    }
  };
}

/** Rows that carry their own id; two of the same are reported. */
export function rows(fields: Record<string, Rule>): Rule {
  const row = object({ id: text(40), ...fields });
  return (value, at, report) => {
    if (!Array.isArray(value)) return report(at, `is ${show(value)}, but should be a list`);
    const seen = new Set<unknown>();
    value.forEach((entry: unknown, i) => {
      const id = isObject(entry) ? entry.id : undefined;
      const place = `${at}.${typeof id === 'string' ? id : i}`;
      if (typeof id === 'string' && !isId(id)) report(place, 'is not a lower snake case id');
      if (seen.has(id)) report(place, 'exists twice');
      seen.add(id);
      row(entry, place, report);
    });
  };
}

export function isId(id: string): boolean {
  return /^[a-z][a-z0-9]*(_[a-z0-9]+)*$/.test(id);
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function show(value: unknown): string {
  return value === undefined ? 'missing' : (JSON.stringify(value) ?? String(value));
}
