import {
  AtSign,
  Calendar,
  CheckSquare,
  CircleChevronDown,
  Hash,
  Link2,
  List,
  Type,
  UserRound,
} from 'lucide-react';
import type { DatabaseProperty } from './model';

const ICONS = {
  text: Type,
  number: Hash,
  select: CircleChevronDown,
  multi_select: List,
  date: Calendar,
  checkbox: CheckSquare,
  person: UserRound,
  url: Link2,
} as const;

/** Decorative glyph for a property type (the title property gets the "name" glyph). */
export function PropertyTypeIcon({ prop }: { prop: Pick<DatabaseProperty, 'type' | 'isTitle'> }) {
  const Icon = prop.isTitle ? AtSign : ICONS[prop.type];
  return <Icon aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-fg-subtle" />;
}
