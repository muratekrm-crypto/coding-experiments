/** The day sheet: the till prints it line by line, one tears it off and holds it in the hand. The shop goes on beside it. */
import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { sheetWords as words } from '../../data/text/daysheet';
import { cue } from '../cues';
import { hasLessMotion, play } from '../motion';
import { Paper, Receipt, Rule } from '../paper/paper';
import { Button } from '../parts/button';
import { ScrollArea } from '../parts/scroll';
import { Stamp } from '../parts/stamp';
import { after } from '../timers';
import { TIMES } from '../tokens';
import './daysheet.css';
import type { ChangeLine, Sheet, SheetLine } from './daysheet.lines';
import { useHotkey } from './hotkeys';

export interface DaySheetProps {
  sheet: Sheet;
  /** It was torn off before: it comes as a whole. */
  isTorn?: boolean;
  /** It came off the till. */
  onTear?(): void;
  /** The till counts: cents after the line that was printed; null once there is nothing more to count. */
  onCount?(cents: number | null): void;
  /** Opens the clipboard. Without it there is nothing left to order. */
  onOrder?: (() => void) | undefined;
  close(): void;
}

/** Seconds from one line to the next, and before the lines that are worth a pause. */
const LINE = 0.13;
const BREATH = { money: 0.42, title: 0.7, name: 0.35, outcome: 0.45 };
/** Somebody has pressed. */
const FAST = 0.018;
/** The last line is out: seconds until Dot has something to say. */
const NOTE = 0.5;

/** A change comes in three: what it was, the numbers, what came of it. */
type Part = 'all' | 'name' | 'numbers' | 'outcome';
interface Step {
  line: number;
  part: Part;
  wait: number;
}

function stepsOf(lines: readonly SheetLine[]): Step[] {
  return lines.flatMap((what, line): Step[] => {
    if (what.kind === 'entry' && what.till !== undefined) return [{ line, part: 'all', wait: BREATH.money }];
    if (what.kind !== 'change') return [{ line, part: 'all', wait: what.kind === 'title' ? BREATH.title : LINE }];
    const numbers: Step[] = [{ line, part: 'name', wait: BREATH.name }, { line, part: 'numbers', wait: LINE * 2 }];
    return what.outcome === null ? numbers : [...numbers, { line, part: 'outcome', wait: BREATH.outcome }];
  });
}

/** For every line what the till holds when it is out. */
function tillsOf(lines: readonly SheetLine[]): number[] {
  const first = lines.find((line) => line.kind === 'entry' && line.till !== undefined);
  let till = (first?.kind === 'entry' && first.till) || 0;
  return lines.map((line) => (till = (line.kind === 'entry' ? line.till : undefined) ?? till));
}

export function DaySheet({ sheet, isTorn = false, onTear, onCount, onOrder, close }: DaySheetProps) {
  const steps = useMemo(() => stepsOf(sheet.lines), [sheet]);
  const [printed, setPrinted] = useState(isTorn ? steps.length : 0);
  const [torn, setTorn] = useState(isTorn);
  const [noted, setNoted] = useState(isTorn);
  const isFast = useRef(false);
  const strip = useRef<HTMLDivElement>(null);
  const height = useRef(0);
  const done = printed >= steps.length;

  useEffect(() => {
    if (done) return noted ? undefined : after(NOTE, () => setNoted(true));
    return after(isFast.current ? FAST : (steps[printed]?.wait ?? LINE), () => {
      cue('print', { value: (printed + 1) / steps.length, where: strip.current });
      setPrinted(printed + 1);
    });
  }, [printed, done, steps]);

  // The newest line is always in sight, right above the till, and pushes the others up.
  useLayoutEffect(() => {
    const area = strip.current?.querySelector('.scroll-area');
    const paper = strip.current?.querySelector('.paper');
    if (!area || !paper) return;
    const now = paper.getBoundingClientRect().height;
    const fed = now - height.current;
    height.current = now;
    area.scrollTop = area.scrollHeight;
    if (!torn && fed > 0 && !hasLessMotion()) play(paper, [{ translate: `0 ${fed}px` }, { translate: '0' }], isFast.current ? FAST : 0.09, 'linear');
  }, [printed, torn]);

  const hurry = () => {
    if (isFast.current || done) return;
    isFast.current = true;
    // What was being waited for comes now.
    setPrinted((before) => Math.min(steps.length, before + 1));
  };
  useHotkey(done ? undefined : 'Space', hurry);

  const tear = () => {
    cue('tear', { where: strip.current });
    setTorn(true);
    setNoted(true);
    play(strip.current, [{ translate: '0', rotate: '0deg' }, { translate: '0 -0.2rem', rotate: '1.6deg', offset: 0.45 }, { translate: '0 -1.2rem', rotate: '-0.7deg' }], TIMES.tear);
    onTear?.();
  };

  // The money in the corner starts with that of the morning, and every line runs into it.
  const last = steps[printed - 1];
  const sums = useMemo(() => tillsOf(sheet.lines), [sheet]);
  useLayoutEffect(() => {
    if (!torn) onCount?.(sums[last?.line ?? 0] ?? null);
  }, [last?.line, torn, sums]);
  useLayoutEffect(() => {
    if (torn) onCount?.(null);
    return () => onCount?.(null);
  }, [torn]);
  return (
    <div class="daysheet" data-torn={torn || undefined} onPointerDown={hurry}>
      <div class="daysheet-side">
        {noted && (
          <Paper shape="notice" stock="butter" class="daysheet-note">
            <p class="t-dot">{sheet.remark}</p>
          </Paper>
        )}
        {!done && (
          <Button key="hurry" hotkey="Space" first onPress={hurry}>
            {words.faster}
          </Button>
        )}
        {done && !torn && (
          <Button key="tear" look="main" hotkey="Enter" first onPress={tear}>
            {words.tear}
          </Button>
        )}
        {torn && (
          <>
            {onOrder && (
              <Button key="order" look="main" icon="clipboard" hotkey="Enter" first onPress={onOrder}>
                {words.order}
              </Button>
            )}
            <Button key="away" look={onOrder ? 'plain' : 'main'} hotkey="Escape" first={!onOrder} onPress={close}>
              {words.away}
            </Button>
          </>
        )}
      </div>
      <div class="daysheet-till">
        <div ref={strip} class="daysheet-strip">
          <ScrollArea reads>
            <Receipt class="daysheet-paper t-machine" top="cut" bottom={torn ? 'cut' : null} tear={`day ${sheet.day}`}>
              {sheet.lines.slice(0, last ? last.line + 1 : 0).map((line, i) => (
                <Line key={i} line={line} part={i === last?.line ? last.part : 'all'} lands={!isTorn} />
              ))}
            </Receipt>
          </ScrollArea>
        </div>
        {!torn && <div class="daysheet-slot" aria-hidden="true" />}
      </div>
    </div>
  );
}

function Line({ line, part, lands }: { line: SheetLine; part: Part; lands: boolean }) {
  switch (line.kind) {
    case 'head':
      return (
        <p class="sheet-place">
          <span class="sheet-shop">{line.shop}</span>
          <br />
          {line.street}
        </p>
      );
    case 'rule':
      return <Rule weight={line.weight} />;
    case 'entry':
      return <Entry name={line.name} strong={line.strong ?? false}>{line.value}</Entry>;
    case 'miss':
      return (
        <p class="sheet-entry sheet-miss">
          <span>{line.goods}</span>
          <span>{line.why}</span>
        </p>
      );
    case 'title':
      return <h3 class="sheet-title">{line.text}</h3>;
    case 'say':
      return <p class="sheet-say">{line.text}</p>;
    case 'change':
      return <Change line={line} part={part} lands={lands} />;
  }
}

function Entry({ name, children, strong }: { name: string; children: ComponentChildren; strong: boolean }) {
  return (
    <p class={`sheet-entry ${strong ? 't-strong' : ''}`}>
      <span>{name}</span>
      <span>{children}</span>
    </p>
  );
}

/** What the player did, what the numbers were and are, and what that means. */
function Change({ line, part, lands }: { line: ChangeLine; part: Part; lands: boolean }) {
  return (
    <div class="sheet-change">
      <p>
        <span class="t-strong">{line.name}</span>
        <br />
        {line.how}
      </p>
      {part !== 'name' && (
        <p class="sheet-numbers">
          <Figures name={words.looks} {...line.looks} />
          <Figures name={words.sold} {...line.sold} />
        </p>
      )}
      {line.outcome !== null && (part === 'outcome' || part === 'all') && (
        <p class="sheet-outcome">
          <span>{line.outcome}</span>
          {line.pair && (
            <Stamp lands={lands} tilt={-5} below={line.pair}>
              {words.pair}
            </Stamp>
          )}
        </p>
      )}
    </div>
  );
}

function Figures({ name, before, now }: { name: string; before: number | null; now: number }) {
  return (
    <span class="sheet-figures">
      <span>{name}</span>
      {before !== null && (
        <>
          <span class="sheet-before">
            <span class="t-only-read">{words.before}</span> {before}
          </span>
          <svg class="sheet-arrow" viewBox="0 0 18 8" aria-hidden="true">
            <path d="M0 4h15M11.5 0.8 15.4 4l-3.9 3.2" fill="none" stroke="currentColor" stroke-width="1.5" />
          </svg>
        </>
      )}
      <span class="sheet-now t-price">
        <span class="t-only-read">{words.now}</span> {now}
      </span>
    </span>
  );
}
