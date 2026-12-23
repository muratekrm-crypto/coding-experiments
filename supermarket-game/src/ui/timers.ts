/**
 * The clock of the interface. It runs while the game is paused, because slips have to go away then too, and it
 * stands still when nobody looks. Under ?test=1 a script moves it, together with everything that slides or flips.
 */

interface Timer {
  left: number;
  ring(): void;
}

const timers = new Set<Timer>();

/** Calls `ring` after so many seconds. Returns a function that stops it. */
export function after(seconds: number, ring: () => void): () => void {
  const timer = { left: seconds, ring };
  timers.add(timer);
  return () => void timers.delete(timer);
}

/** Lets time pass. */
export function pass(seconds: number): void {
  const due: Timer[] = [];
  for (const timer of timers) {
    timer.left -= seconds;
    if (timer.left <= 1e-9) due.push(timer);
  }
  // What rings may stop another one, or set a new one.
  for (const timer of due) if (timers.delete(timer)) timer.ring();
}

/** For tests: movement of the page follows the script as well. */
export function passForAnimations(seconds: number): void {
  for (const animation of document.getAnimations()) {
    if (animation.playState === 'finished') continue;
    animation.pause();
    const end = Number(animation.effect?.getComputedTiming().endTime ?? 0);
    const now = Number(animation.currentTime ?? 0) + seconds * 1000;
    if (now >= end && Number.isFinite(end)) animation.finish();
    else animation.currentTime = now;
  }
}
