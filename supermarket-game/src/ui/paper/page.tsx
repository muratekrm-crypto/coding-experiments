/** A page of its own without the store computer: one sheet on a card in the colour of the section. */
import type { ComponentChildren } from 'preact';
import { Button } from '../parts/button';
import { Paper } from './paper';

export interface PageProps {
  title: string;
  /** What Escape does, in a word or two: "Back to the shop". */
  leave: string;
  onLeave(): void;
  children: ComponentChildren;
}

export function Page({ title, leave, onLeave, children }: PageProps) {
  return (
    <div class="page">
      <Paper class="page-sheet">
        <header class="page-head">
          <h1 class="t-head">{title}</h1>
          <Button look="quiet" hotkey="Escape" onPress={onLeave}>
            {leave}
          </Button>
        </header>
        {children}
      </Paper>
    </div>
  );
}

/** One line of a form: what it is on the left, where one sets it on the right, a rule below. */
export function Setting({ name, about, children }: { name: string; about?: string; children: ComponentChildren }) {
  return (
    <div class="setting">
      <span>
        <span class="setting-name">{name}</span>
        {about && <span class="t-small t-soft setting-about">{about}</span>}
      </span>
      {children}
    </div>
  );
}
