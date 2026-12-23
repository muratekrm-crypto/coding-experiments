/** The middle of the picture, or the cursor: a small mark, and beside it what the hands could do now. */
import type { ReadonlySignal } from '@preact/signals';
import type { RefObject } from 'preact';
import { Key } from '../parts/key';
import { Paper } from '../paper/paper';
import type { Prompt } from '../ui';

export interface AimLayerProps {
  offered: ReadonlySignal<Prompt | null>;
  hidden: ReadonlySignal<boolean>;
  /** Moved by the module once per picture, without Preact. */
  place: RefObject<HTMLDivElement | null>;
  held: RefObject<SVGCircleElement | null>;
}

export function AimLayer({ offered, hidden, place, held }: AimLayerProps) {
  const prompt = offered.value;
  const possible = prompt?.offers.some(({ unless }) => !unless);
  // Several things that fail for one reason: it stands once below them.
  const [first, ...others] = prompt?.offers ?? [];
  const shared = first?.unless && others.length > 0 && others.every(({ unless }) => unless === first.unless) ? first.unless : null;
  return (
    <div class="layer layer-aim" hidden={hidden.value}>
      <div ref={place} class="aim">
        <svg class="aim-mark" viewBox="-16 -16 32 32" data-on={possible || undefined} aria-hidden="true">
          <circle r="4.2" class="aim-rim" />
          <circle r="2.7" class="aim-dot" />
          <circle ref={held} r="11" class="aim-held" pathLength="1" transform="rotate(-90)" />
        </svg>
        {prompt && (
          <div class="prompt" key={prompt.title}>
            <Paper>
              {prompt.title && (
                <p class="prompt-title">
                  <span class="t-strong">{prompt.title}</span>
                  {prompt.detail && <span class="t-soft t-numbers"> {prompt.detail}</span>}
                </p>
              )}
              <div class="prompt-offers">
              {prompt.offers.map(({ key, verb, unless, hold }) => (
                <p key={key + verb} class="prompt-offer" data-off={unless ? true : undefined}>
                  <Key code={key} />
                  <span>
                    {hold && !unless && <span class="t-soft">Hold: </span>}
                    <span class="t-strong">{verb}</span>
                    {unless && !shared && <span class="prompt-reason">{unless}</span>}
                  </span>
                </p>
              ))}
              </div>
              {shared && <p class="prompt-reason">{shared}</p>}
            </Paper>
          </div>
        )}
      </div>
    </div>
  );
}
