// The order hints wait in under the counter (ui/hud.ts): hints in the order
// they came, every one of them ahead of a notice that can wait (a new page in
// the Employee Handbook), and nothing queued twice under one id.

export interface Waiting {
  /** Queued under this id, it is not queued again while it waits. */
  id: string;
  /** A notice that can wait: hints queued after it still go first. */
  low: boolean;
}

/** Put `q` in its place in `queue`: false when one is already waiting under its id. */
export function enqueue<T extends Waiting>(queue: T[], q: T): boolean {
  if (queue.some((w) => w.id === q.id)) return false;
  const at = q.low ? -1 : queue.findIndex((w) => w.low);
  if (at < 0) queue.push(q);
  else queue.splice(at, 0, q);
  return true;
}
