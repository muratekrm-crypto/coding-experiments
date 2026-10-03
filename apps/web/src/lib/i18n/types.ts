/** A message is a plain template ('Hello {name}') or a plural set selected by `count`. */
export type PluralMessage = {
  zero?: string;
  one: string;
  few?: string;
  many?: string;
  other: string;
};

/** Same shape as the English source: strings stay strings, plural sets stay plural sets, groups recurse. */
export type Messages<T> = {
  [K in keyof T]: T[K] extends string
    ? string
    : T[K] extends { other: string }
      ? PluralMessage
      : Messages<T[K]>;
};

/** Dotted key paths of a message tree ("settings.roles.admin"). */
export type MessagePath<T, P extends string = ''> = {
  [K in keyof T & string]: T[K] extends string
    ? `${P}${K}`
    : T[K] extends { other: string }
      ? `${P}${K}`
      : MessagePath<T[K], `${P}${K}.`>;
}[keyof T & string];
