'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';

/**
 * Command registry for the command palette. Features register contextual commands while
 * mounted (e.g. the issue page registers "Change status"). Commands are plain data so they can
 * be fuzzy-matched and rendered uniformly.
 */
export interface Command {
  id: string;
  title: string;
  /** Group heading in the palette. */
  group: string;
  keywords?: string[];
  shortcut?: string;
  icon?: ReactNode;
  run: () => void;
}

interface Registry {
  commands: Command[];
  register: (owner: string, commands: Command[]) => void;
  unregister: (owner: string) => void;
  open: boolean;
  setOpen: (open: boolean) => void;
  /** Open the palette pre-filled (e.g. "/" opens search mode). */
  openWith: (query: string) => void;
  initialQuery: string;
}

const CommandContext = createContext<Registry | null>(null);

export function CommandProvider({ children }: { children: ReactNode }) {
  const [byOwner, setByOwner] = useState<Record<string, Command[]>>({});
  const [open, setOpen] = useState(false);
  const [initialQuery, setInitialQuery] = useState('');
  // Stable identities: consumers register inside effects that depend on these functions.
  const register = useCallback(
    (owner: string, commands: Command[]) => setByOwner((prev) => ({ ...prev, [owner]: commands })),
    [],
  );
  const unregister = useCallback(
    (owner: string) =>
      setByOwner((prev) => {
        if (!(owner in prev)) return prev;
        const next = { ...prev };
        delete next[owner];
        return next;
      }),
    [],
  );
  const value = useMemo<Registry>(
    () => ({
      commands: Object.values(byOwner).flat(),
      register,
      unregister,
      open,
      setOpen: (o) => {
        setOpen(o);
        if (!o) setInitialQuery('');
      },
      openWith: (q) => {
        setInitialQuery(q);
        setOpen(true);
      },
      initialQuery,
    }),
    [byOwner, open, initialQuery, register, unregister],
  );
  return <CommandContext.Provider value={value}>{children}</CommandContext.Provider>;
}

export function useCommandRegistry(): Registry {
  const ctx = useContext(CommandContext);
  if (!ctx) throw new Error('useCommandRegistry must be used inside CommandProvider');
  return ctx;
}

/** Register commands for the lifetime of the calling component. */
export function useRegisterCommands(commands: Command[]): void {
  const { register, unregister } = useCommandRegistry();
  const owner = useId();
  const signature = commands.map((c) => `${c.id}:${c.title}`).join('|');
  const latest = useRef(commands);
  useEffect(() => {
    latest.current = commands;
  });
  useEffect(() => {
    register(
      owner,
      latest.current.map((c) => ({
        ...c,
        run: () => latest.current.find((x) => x.id === c.id)?.run(),
      })),
    );
  }, [owner, signature, register]);
  useEffect(() => () => unregister(owner), [owner, unregister]);
}
