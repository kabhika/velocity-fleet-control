"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import raw from "@/data/fleet.json";
import { sampleDefects, sampleInvoices, sampleServices } from "@/data/sample";
import { derive, type Derived } from "@/lib/engine";
import { sydneyToday } from "@/lib/dates";
import type { FleetData } from "@/lib/types";

const real = raw as unknown as FleetData;

type Ctx = Derived & {
  data: FleetData;
  includeSample: boolean;
  setIncludeSample: (v: boolean) => void;
  isHandled: (id: string) => boolean;
  toggleHandled: (id: string) => void;
  resetHandled: () => void;
};

const FleetCtx = createContext<Ctx | null>(null);

export function FleetProvider({ children }: { children: React.ReactNode }) {
  const [includeSample, setIncludeSampleState] = useState(true);
  const [handled, setHandled] = useState<Set<string>>(new Set());
  const [today, setToday] = useState("2026-12-09");

  // Read browser only state after hydration so server and client markup match.
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    setToday(sydneyToday());
    const s = localStorage.getItem("vf.sample");
    if (s !== null) setIncludeSampleState(s === "1");
    const h = localStorage.getItem("vf.handled");
    if (h) setHandled(new Set(JSON.parse(h)));
  }, []);
  /* eslint-enable react-hooks/set-state-in-effect */

  const setIncludeSample = useCallback((v: boolean) => {
    setIncludeSampleState(v);
    localStorage.setItem("vf.sample", v ? "1" : "0");
  }, []);

  const persist = (next: Set<string>) => {
    setHandled(next);
    localStorage.setItem("vf.handled", JSON.stringify([...next]));
  };
  const toggleHandled = useCallback((id: string) => {
    setHandled((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      localStorage.setItem("vf.handled", JSON.stringify([...next]));
      return next;
    });
  }, []);

  const data = useMemo<FleetData>(() => includeSample
    ? { ...real, services: [...real.services, ...sampleServices], defects: [...real.defects, ...sampleDefects], invoices: [...real.invoices, ...sampleInvoices] }
    : real, [includeSample]);

  const derived = useMemo(() => derive(data, today, handled), [data, today, handled]);

  const value: Ctx = {
    ...derived, data, includeSample, setIncludeSample,
    isHandled: (id) => handled.has(id), toggleHandled, resetHandled: () => persist(new Set()),
  };
  return <FleetCtx.Provider value={value}>{children}</FleetCtx.Provider>;
}

export function useFleet() {
  const c = useContext(FleetCtx);
  if (!c) throw new Error("useFleet must be inside FleetProvider");
  return c;
}
