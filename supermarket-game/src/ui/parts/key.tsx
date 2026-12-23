import { isMouse, keyName, type MouseCode } from '../keys';

/** A key as it lies on a typewriter, or the mouse with the part one uses inked in. */
export function Key({ code, soft = false }: { code: string; soft?: boolean }) {
  if (isMouse(code)) return <Mouse code={code} />;
  const name = keyName(code);
  return (
    <kbd class={name.length > 1 ? 'key key-wide' : 'key'} data-soft={soft || undefined}>
      {name}
    </kbd>
  );
}

const PARTS: Partial<Record<MouseCode, string>> = {
  MouseLeft: 'M4 9V8a6 6 0 0 1 5.2-5.9V9Z',
  MouseRight: 'M16 9V8a6 6 0 0 0-5.2-5.9V9Z',
  MouseWheel: 'M8.4 4.5h3.2v5.5H8.4Z',
  MouseMiddle: 'M8.4 4.5h3.2v5.5H8.4Z',
};

function Mouse({ code }: { code: MouseCode }) {
  return (
    <svg class="mouse" viewBox="0 0 20 24" role="img" aria-label={keyName(code)}>
      <path d="M10 1a7 7 0 0 1 7 7v8a7 7 0 0 1-14 0V8a7 7 0 0 1 7-7Z" fill="var(--milk)" stroke="var(--ink)" stroke-width="1.6" />
      <path d={PARTS[code] ?? ''} fill="var(--ink)" />
      <path d="M3 10h14" stroke="var(--ink)" stroke-width="1.6" />
    </svg>
  );
}
