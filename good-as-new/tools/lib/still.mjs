/** Makes programs stand still where they are, so that a page which waits for somebody costs nothing. */
import { readdirSync, readFileSync } from 'node:fs';

/** Everything `pid` has started, and what that has started, parents first. */
export function offspring(pid) {
  const children = new Map();
  for (const name of readdirSync('/proc').filter((entry) => /^\d+$/.test(entry))) {
    try {
      const stat = readFileSync(`/proc/${name}/stat`, 'utf8');
      // The name of the program may hold spaces and brackets, so read from behind it: state, parent, …
      const parent = Number(stat.slice(stat.lastIndexOf(')') + 2).split(' ')[1]);
      children.set(parent, [...(children.get(parent) ?? []), Number(name)]);
    } catch (error) {
      if (error.code !== 'ENOENT' && error.code !== 'ESRCH') throw error; // It ended while we were looking.
    }
  }
  const all = [...(children.get(pid) ?? [])];
  for (const one of all) all.push(...(children.get(one) ?? []));
  return all;
}

/** Stops them and returns the function that lets them go on. */
export function holdStill(pids) {
  const tell = (pid, signal) => {
    try {
      process.kill(pid, signal);
    } catch (error) {
      if (error.code !== 'ESRCH') throw error;
    }
  };
  for (const pid of pids) tell(pid, 'SIGSTOP');
  return () => {
    for (const pid of pids.toReversed()) tell(pid, 'SIGCONT');
  };
}
