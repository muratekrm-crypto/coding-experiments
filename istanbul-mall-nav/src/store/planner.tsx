import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';

/**
 * Trip-planning state shared across screens: which mall we're navigating
 * and the origin ("store near you") / destination store ids.
 */
interface PlannerState {
  mallId: string | null;
  fromId: string | null;
  toId: string | null;
  setMall: (mallId: string) => void;
  setFrom: (storeId: string | null) => void;
  setTo: (storeId: string | null) => void;
  swap: () => void;
}

const PlannerContext = createContext<PlannerState | null>(null);

export function PlannerProvider({ children }: { children: React.ReactNode }) {
  const [mallId, setMallId] = useState<string | null>(null);
  const [fromId, setFrom] = useState<string | null>(null);
  const [toId, setTo] = useState<string | null>(null);

  // Switching malls resets the trip.
  const setMall = useCallback((id: string) => {
    setMallId((prev) => {
      if (prev !== id) {
        setFrom(null);
        setTo(null);
      }
      return id;
    });
  }, []);

  const swap = useCallback(() => {
    setFrom((prevFrom) => {
      setTo(prevFrom);
      return toId;
    });
  }, [toId]);

  const value = useMemo(
    () => ({ mallId, fromId, toId, setMall, setFrom, setTo, swap }),
    [mallId, fromId, toId, setMall, swap],
  );

  return <PlannerContext.Provider value={value}>{children}</PlannerContext.Provider>;
}

export function usePlanner(): PlannerState {
  const ctx = useContext(PlannerContext);
  if (!ctx) throw new Error('usePlanner must be used inside PlannerProvider');
  return ctx;
}
