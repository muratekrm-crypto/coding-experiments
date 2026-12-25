/** The middle of the picture, or the cursor: a small mark; and beside the thing that is there, what the hands could do with it now. */
import type { ReadonlySignal } from '@preact/signals';
import type { RefObject } from 'preact';
import { useLayoutEffect, useRef } from 'preact/hooks';
import { shake } from '../motion';
import { Key } from '../parts/key';
import { Paper } from '../paper/paper';
import type { Prompt } from '../ui';
import { Detail } from './detail';

export interface AimLayerProps {
  offered: ReadonlySignal<Prompt | null>;
  hidden: ReadonlySignal<boolean>;
  /** Moved by the module once per picture, without Preact. */
  place: RefObject<HTMLDivElement | null>;
  words: RefObject<HTMLDivElement | null>;
  held: RefObject<SVGCircleElement | null>;
}

export function AimLayer({ offered, hidden, place, words, held }: AimLayerProps) {
  const prompt = offered.value;
  const possible = prompt?.offers.some(({ unless }) => !unless);
  // Several things that fail for one reason: it stands once below them.
  const [first, ...others] = prompt?.offers ?? [];
  const shared = first?.unless && others.length > 0 && others.every(({ unless }) => unless === first.unless) ? first.unless : null;
  const reason = prompt?.reason ?? shared;
  const refused = prompt?.refused;
  const card = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (refused) shake(card.current);
  }, [refused]);
  return (
    <div class="layer layer-aim" hidden={hidden.value}>
      <div ref={place} class="aim">
        <svg class="aim-mark" viewBox="-16 -16 32 32" data-on={possible || undefined} aria-hidden="true">
          <circle r="4.2" class="aim-rim" />
          <circle r="2.7" class="aim-dot" />
          <circle ref={held} r="11" class="aim-held" pathLength="1" transform="rotate(-90)" />
        </svg>
      </div>
      <div ref={words} class="aim-words">
        {prompt?.brief !== undefined && (
          <div class="prompt prompt-brief" key="words">
            <Paper>
              <span class="t-strong t-numbers">{prompt.brief}</span>
            </Paper>
          </div>
        )}
        {prompt && prompt.brief === undefined && (
          <div ref={card} class="prompt" key="words">
            <Paper>
              {prompt.title && (
                <p class="prompt-title">
                  <span class="prompt-parts">
                    <span class="prompt-part t-strong">{prompt.title}</span>
                    {prompt.detail && <Detail text={prompt.detail} />}
                  </span>
                </p>
              )}
              {prompt.offers.length > 0 && <div class="prompt-offers">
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
              </div>}
              {reason && <p class="prompt-reason">{reason}</p>}
            </Paper>
          </div>
        )}
      </div>
    </div>
  );
}
