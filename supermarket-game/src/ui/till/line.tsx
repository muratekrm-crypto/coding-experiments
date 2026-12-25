/** The one quiet line while somebody serves: the sum, what is due and what is in the hand, large and plain. */
import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useRef } from 'preact/hooks';
import { formatMoney } from '../../shared/money';
import { Icon } from '../icons/icon';
import { florins } from '../money';
import { play, roll, shake } from '../motion';
import { Paper } from '../paper/paper';
import { Key } from '../parts/key';
import { after } from '../timers';
import { tillCard, tillKeys, tillLine, tillWords, type TillCard, type TillLine } from './till';
import './till.css';

/** Seconds that words stay, and a card that says how it was. */
const READ = 2.6;
const SEEN = 2.2;

/** `isAway`: a page has the mouse and the keys, so none of them is named here. */
export function TillLayer({ isAway }: { isAway: boolean }) {
  const line = tillLine.value;
  const words = tillWords.value;
  const card = tillCard.value;
  const strip = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!words) return undefined;
    if (words.isWrong) shake(strip.current);
    return after(READ, () => (tillWords.value = null));
  }, [words]);
  useEffect(() => (card && card.mark !== 'comes' ? after(SEEN, () => (tillCard.value = null)) : undefined), [card]);
  if (!line && !words && !card && tillKeys.value.length === 0) return null;
  return (
    <div class="layer layer-till">
      <div ref={strip} class="till-strip">
        {words && (
          <p key={words.key} class="till-words" data-wrong={words.isWrong || undefined}>
            <Paper>{words.text}</Paper>
          </p>
        )}
        {!isAway && <Keys />}
        {card && <Regular card={card} />}
        {line && (
          <Paper class="till-paper" aria-label="At the till">
            <Line line={line} />
          </Paper>
        )}
      </div>
    </div>
  );
}

function Line({ line }: { line: TillLine }) {
  if (line.about === 'goods') {
    return (
      <>
        <Part label={line.what} wide>
          <span class="t-numbers till-price">{florins(line.price)}</span>
        </Part>
        <Sum label={line.count === 1 ? '1 thing' : `${line.count} things`} cents={line.total} />
      </>
    );
  }
  if (line.about === 'weighing') {
    return (
      <p class="till-part" data-wide>
        <span class="t-small t-soft till-label">{line.what}</span>
        <span class="t-price till-sum">{line.grams < 1000 ? `${line.grams} g` : `${(line.grams / 1000).toFixed(2)} kg`}</span>
      </p>
    );
  }
  if (line.about === 'typing') {
    return (
      <>
        <Part label={line.what} wide>
          <span class="till-price">{line.said === null ? 'The label is torn' : `“${formatMoney(line.said)}, I think.”`}</span>
        </Part>
        <Sum label="Type the price" cents={line.cents} />
      </>
    );
  }
  if (line.about === 'total') return <Sum label={line.way === 'card' ? 'To pay, by card' : 'To pay'} cents={line.total} />;
  const { total, due, inHand } = line;
  const isRight = inHand === due;
  return (
    <>
      <Sum label={due === 0 ? 'Paid exactly' : 'Change'} cents={due === 0 ? total : due} />
      {due > 0 && (
        <span class="till-hand" data-is={isRight ? 'right' : inHand > due ? 'over' : 'less'}>
          <Sum label={isRight ? 'in your hand' : inHand > due ? 'too much' : 'in your hand'} cents={inHand} />
          <span class="till-tick">{isRight && <Icon name="tick" size={1.75} />}</span>
        </span>
      )}
    </>
  );
}

/** The same card as on the counter, near enough to be read: a field for each good visit. */
/** What the new sun is for stands under it, and without one what was missing. */
function Regular({ card: { full, fields, mark, why } }: { card: TillCard }) {
  const now = full + Number(mark === 'lands');
  return (
    <Paper class="till-card" stock="butter" aria-label={`${now} of ${fields} good visits. ${why}`}>
      <span class="till-again">Come again</span>
      <span class="till-fields">
        {Array.from({ length: fields }, (_, i) => (
          <span key={i} class="till-field">{i < now ? <Mark tilt={((i * 37 + full * 11) % 17) - 8} lands={i === full} /> : null}</span>
        ))}
      </span>
      <span class="till-why" data-is={mark}>{why}</span>
    </Paper>
  );
}

/** Half a sun in a ring, as our stamp has it. */
function Mark({ tilt, lands }: { tilt: number; lands: boolean }) {
  const mark = useRef<SVGSVGElement>(null);
  useLayoutEffect(() => {
    if (lands) play(mark.current, [{ scale: 1.7, opacity: 0 }, { scale: 0.95, opacity: 1, offset: 0.7 }, { scale: 1 }], 0.16, 'cubic-bezier(0.5, 0, 0.9, 0.6)');
  }, [lands]);
  return (
    <svg ref={mark} class="till-mark" viewBox="-8 -8 16 16" style={{ rotate: `${tilt}deg` }} aria-hidden="true">
      <path d="M-6.9 1.2a7 7 0 1 0 4.2-7.7M-4.6-5.3a7 7 0 0 0-1.9 2.7" fill="none" stroke="currentColor" stroke-width="1.1" />
      <path d="M-3.1 2a3.1 3.1 0 0 1 6.2 0z" fill="currentColor" />
      <path d="M-5.2 3.2H5.2M-3.7.8l-1.7-.55M-2.3-1.1l-1.05-1.5M0-1.9v-1.8M2.3-1.1l1.05-1.5M3.7.8l1.7-.55" stroke="currentColor" stroke-width="1" stroke-linecap="round" />
    </svg>
  );
}

function Part({ label, wide = false, children }: { label: string; wide?: boolean; children?: ComponentChildren }) {
  return (
    <p class="till-part" data-wide={wide || undefined}>
      <span class="t-small t-soft till-label">{label}</span>
      {children}
    </p>
  );
}

function Sum({ label, cents }: { label: string; cents: number }) {
  const number = useRef<HTMLSpanElement>(null);
  const before = useRef(cents);
  useEffect(() => {
    if (before.current !== cents) roll(number.current, cents > before.current);
    before.current = cents;
  }, [cents]);
  return (
    <p class="till-part">
      <span class="t-small t-soft till-label">{label}</span>
      <span ref={number} class="t-price till-sum">
        {florins(cents)}
      </span>
    </p>
  );
}

function Keys() {
  const keys = tillKeys.value;
  if (keys.length === 0) return null;
  return (
    <p class="till-keys">
      <Paper>
        {keys.map(({ keys: codes, does }) => (
          <span key={does} class="till-key">
            {codes.map((code, i) => (
              <span key={code}>
                {i > 0 && ' – '}
                <Key code={code} />
              </span>
            ))}
            <span>{does}</span>
          </span>
        ))}
      </Paper>
    </p>
  );
}
