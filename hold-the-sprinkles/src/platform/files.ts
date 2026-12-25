// Files the player keeps: a shift exported to disk, a run log, a damaged save
// to look at. Everything stays on the machine: a download is made from a blob
// in the page, and an import is read from a file the player picks.

/** Offer text as a file download. */
export function downloadText(name: string, text: string, type: string): void {
  downloadBlob(name, new Blob([text], { type }));
}

/** Offer a blob (a photograph) as a file download. */
export function downloadBlob(name: string, blob: Blob): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

/** Ask the player for a file and read it as text; null when they pick nothing. */
export function pickTextFile(accept: string): Promise<string | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = accept;
    input.style.display = 'none';
    let settled = false;
    const finish = (v: string | null): void => {
      if (settled) return;
      settled = true;
      input.remove();
      resolve(v);
    };
    input.addEventListener('change', () => {
      const f = input.files?.[0];
      if (!f) finish(null);
      else f.text().then(finish, () => finish(null));
    });
    input.addEventListener('cancel', () => finish(null));
    document.body.appendChild(input);
    input.click();
  });
}

/** A file name with the slot and the shift time in it: hold-the-sprinkles-slot-2-1h05m.json. */
export function shiftFileName(slot: number, ticks: number, what: 'shift' | 'run-log' | 'damaged' | 'photo', ext: string): string {
  const mins = Math.floor(ticks / 3600);
  const t = `${Math.floor(mins / 60)}h${String(mins % 60).padStart(2, '0')}m`;
  return `hold-the-sprinkles-slot-${slot}-${what === 'shift' ? t : `${what}-${t}`}.${ext}`;
}
