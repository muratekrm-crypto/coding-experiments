import type { en } from './en.js';

export interface PluralMessage {
  one: string;
  other: string;
}

/** Widens literal string types so other locales can provide different text. */
type Widen<T> = T extends string
  ? string
  : T extends { one: string; other: string }
    ? PluralMessage
    : { [K in keyof T]: Widen<T[K]> };

export type Messages = Widen<typeof en>;

type Join<K, P> = K extends string ? (P extends string ? `${K}.${P}` : never) : never;

/** All dotted message keys, e.g. `auth.login` or `issues.count`. */
export type MessageKey<T = Messages> = {
  [K in keyof T & string]: T[K] extends string
    ? K
    : T[K] extends PluralMessage
      ? K
      : Join<K, MessageKey<T[K]>>;
}[keyof T & string];

export type MessageParams = Record<string, string | number>;
