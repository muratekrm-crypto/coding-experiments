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
import { SMALLEST, TIMES } from '../tokens';
import './daysheet.css';
import type { AheadLine } from './daysheet.ahead';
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
/** Parts of the usual size of type, and how far its lines are apart. The till takes the first with which one sees the whole evening at once; if there is none, one turns the wheel. */
const TYPES = [{ size: 1, lines: 1.24 }, { size: 0.96, lines: 1.24 }, { size: 0.92, lines: 1.24 }, { size: 0.88, lines: 1.24 }, { size: 0.84, lines: 1.22 }, { size: 0.84, lines: 1.14 }, { size: 0.84, lines: 1.08 },
  // For small windows, where the smaller ones could not be read any more.
  { size: 0.88, lines: 1.08 }, { size: 0.92, lines: 1.08 }, { size: 1, lines: 1.08 }] as const;
type Type = (typeof TYPES)[number];
const styleOf = ({ size, lines }: Type) => ({ '--type': size, '--lines': lines });

/** In rem: what the mouth of the till takes of the height, and the sheet in the hand keeps free. */
const EDGE = 1.6;

/** A change comes in three: what it was, the numbers, what came of it. What lies ahead in two. */
type Part = 'all' | 'name' | 'numbers' | 'outcome';
interface Step {
  line: number;
  part: Part;
  wait: number;
}

function stepsOf(lines: readonly SheetLine[]): Step[] {
  return lines.flatMap((what, line): Step[] => {
    if (what.kind === 'entry' && what.till !== undefined) return [{ line, part: 'all', wait: BREATH.money }];
    if (what.kind === 'ahead' && what.note) return [{ line, part: 'name', wait: BREATH.name }, { line, part: 'all', wait: BREATH.outcome }];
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

/** The strip may be as high as the window, less the mouth of the till, or the edge it has when it is held in the hand. */
function largestType(strip: HTMLElement | null): Type {
  const paper = strip?.querySelector<HTMLElement>('.daysheet-paper');
  const room = strip?.parentElement?.clientHeight ?? 0;
  if (!paper || room === 0) return TYPES[0];
  const rem = Number.parseFloat(getComputedStyle(document.documentElement).fontSize);
  const set = (type: object) => {
    for (const [name, value] of Object.entries(type)) paper.style.setProperty(name, String(value));
  };
  const before = Object.fromEntries(['--type', '--lines'].map((name) => [name, paper.style.getPropertyValue(name)]));
  const found = TYPES.find((type) => {
    // In a small window all type is small already, and one turns the wheel sooner.
    if (type.size * rem < SMALLEST) return false;
    set(styleOf(type));
    return paper.offsetHeight <= room - EDGE * rem;
  });
  set(before);
  return found ?? TYPES[0];
}

export function DaySheet({ sheet, isTorn = false, onTear, onCount, onOrder, close }: DaySheetProps) {
  const steps = useMemo(() => stepsOf(sheet.lines), [sheet]);
  const [printed, setPrinted] = useState(isTorn ? steps.length : 0);
  /** Before the first picture all of it is laid out once, to see how large the type may be. */
  const [type, setType] = useState<Type | null>(null);
  const [torn, setTorn] = useState(isTorn);
  const [noted, setNoted] = useState(isTorn);
  const isFast = useRef(false);
  const strip = useRef<HTMLDivElement>(null);
  const height = useRef(0);
  const done = printed >= steps.length;

  const whole = type === null || done;
  useLayoutEffect(() => {
    // In the middle of the evening all of it has to be laid out once more.
    const measure = () => setType(whole ? largestType(strip.current) : null);
    if (whole) measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [whole, sheet]);

  useEffect(() => {
    if (type === null) return;
    if (done) return noted ? undefined : after(NOTE, () => setNoted(true));
    return after(isFast.current ? FAST : (steps[printed]?.wait ?? LINE), () => {
      cue('print', { value: (printed + 1) / steps.length, where: strip.current });
      setPrinted(printed + 1);
    });
  }, [printed, done, steps, type === null]);

  // The newest line is always in sight, right above the till, and pushes the others up.
  useLayoutEffect(() => {
    const area = strip.current?.querySelector('.scroll-area');
    const paper = strip.current?.querySelector('.paper');
    if (!area || !paper || type === null) return;
    const now = paper.getBoundingClientRect().height;
    const fed = now - height.current;
    height.current = now;
    area.scrollTop = area.scrollHeight;
    // The strip as a whole: something that moves inside would count as more to scroll.
    if (!torn && fed > 0 && !hasLessMotion()) play(strip.current, [{ translate: `0 ${fed}px` }, { translate: '0' }], isFast.current ? FAST : 0.09, 'linear');
  }, [printed, torn, type]);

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
  const last = steps[(type === null ? steps.length : printed) - 1];
  const sums = useMemo(() => tillsOf(sheet.lines), [sheet]);
  useLayoutEffect(() => {
    if (!torn) onCount?.(sums[last?.line ?? 0] ?? null);
  }, [last?.line, torn, sums]);
  useLayoutEffect(() => {
    if (torn) onCount?.(null);
    return () => onCount?.(null);
  }, [torn]);
  return (
    <div class="daysheet" data-torn={torn || undefined} data-done={done || undefined} onPointerDown={hurry}>
      <div class="daysheet-side">
        {/* In a narrow window its place on the till is kept, or the paper would be pushed when it comes. */}
        <Paper shape="notice" stock="butter" class={`daysheet-note ${noted ? '' : 'daysheet-waits'}`}>
          <p class="t-dot">{sheet.remark}</p>
        </Paper>
        <div class="daysheet-buttons">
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
      </div>
      <div class="daysheet-till">
        <div ref={strip} class="daysheet-strip">
          <ScrollArea reads>
            <Receipt class="daysheet-paper t-machine" top="cut" bottom={torn ? 'cut' : null} tear={`day ${sheet.day}`} style={styleOf(type ?? TYPES[0])}>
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
      return <p class="sheet-shop">{line.shop}</p>;
    case 'rule':
      return <Rule weight={line.weight} />;
    case 'entry':
      return <Entry name={line.name} strong={line.strong ?? false}>{line.value}</Entry>;
    case 'count':
      return (
        <p class="sheet-count">
          {line.of.map(({ name, value }) => (
            <span key={name}>
              {name} <span class="t-price">{value}</span>
            </span>
          ))}
        </p>
      );
    case 'ahead':
      return <Ahead line={line} part={part} />;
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

/** Like a line in a diary: the day, and what is due on it. */
function Ahead({ line: { when, what, note }, part }: { line: AheadLine; part: Part }) {
  return (
    <div class="sheet-ahead">
      <p>
        <span class="t-strong">{when}</span>
        <span>{what}</span>
      </p>
      {note && part === 'all' && <p>{note}</p>}
    </div>
  );
}

/** What the player did, what the numbers were and are, and what that means. */
function Change({ line, part, lands }: { line: ChangeLine; part: Part; lands: boolean }) {
  return (
    <div class="sheet-change">
      <p>
        <span class="t-strong">{line.name}</span> {line.how}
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
