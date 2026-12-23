/** A question on a slip. The answers say what happens; Escape and the second answer change nothing. */
import type { ComponentChildren } from 'preact';
import type { IconName } from '../icons/icon';
import { Icon } from '../icons/icon';
import { Paper } from '../paper/paper';
import type { Section } from '../tokens';
import type { Ui } from '../ui';
import { Button } from './button';

export interface Question {
  /** "Tear up this order?" */
  title: string;
  /** What will be lost, or cost. */
  text?: ComponentChildren;
  /** "Tear it up" */
  yes: string;
  /** Cents, set behind `yes`. */
  cost?: number;
  /** "Keep it" */
  no: string;
  icon?: IconName;
  section?: Section;
}

let asked = 0;

export function ask(ui: Ui, question: Question): Promise<boolean> {
  const { title, text, yes, cost, no, icon, section = 'shop' } = question;
  return new Promise((resolve) => {
    let answer = false;
    ui.show({
      // Every question waits for its own answer.
      id: `question_${++asked}`,
      title,
      kind: 'slip',
      section,
      onClose: () => resolve(answer),
      view: ({ close }) => (
        <Dialog title={title} icon={icon}>
          {text && <p class="dialog-text">{text}</p>}
          <div class="dialog-answers">
            <Button
              look="main"
              cost={cost}
              hotkey="Enter"
              onPress={() => {
                answer = true;
                close();
              }}
            >
              {yes}
            </Button>
            <Button first onPress={close} hotkey="Escape">
              {no}
            </Button>
          </div>
        </Dialog>
      ),
    });
  });
}

/** The slip alone, for pages of kind 'slip' with something else on it. */
export function Dialog({ title, icon, children }: { title: string; icon?: IconName; children: ComponentChildren }) {
  return (
    <Paper shape="slip" class="dialog">
      <div class="dialog-head">
        {icon && <Icon name={icon} size={2.25} />}
        <h2 class="t-title">{title}</h2>
      </div>
      {children}
    </Paper>
  );
}
