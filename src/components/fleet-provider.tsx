"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { sampleDefects, sampleInvoices, sampleServices } from "@/data/sample";
import { derive, type Derived } from "@/lib/engine";
import { sydneyToday } from "@/lib/dates";
import type { FleetData } from "@/lib/types";
import type { LiveMeta } from "@/lib/fleet-data";

type User = { email: string; role: string } | null;

type Ctx = Derived & {
  data: FleetData;
  live: boolean;
  meta: LiveMeta | null;
  user: User;
  includeSample: boolean;
  setIncludeSample: (v: boolean) => void;
  isHandled: (id: string) => boolean;
  toggleHandled: (id: string) => void;
  resetHandled: () => void;
};

const FleetCtx = createContext<Ctx | null>(null);

export function FleetProvider({ children, initial, live, meta, user }: {
  children: React.ReactNode; initial: FleetData; live: boolean; meta: LiveMeta | null; user: User;
}) {
  const router = useRouter();
  // Live mode shows real data only by default; the demo keeps sample data on.
  const [includeSample, setIncludeSampleState] = useState(!live);
  const [handled, setHandled] = useState<Set<string>>(new Set(meta?.handled ?? []));
  const [today, setToday] = useState("2026-12-09");

  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    setToday(sydneyToday());
    const s = localStorage.getItem(live ? "vf.live.sample" : "vf.sample");
    if (s !== null) setIncludeSampleState(s === "1");
    if (!live) {
      const h = localStorage.getItem("vf.handled");
      if (h) setHandled(new Set(JSON.parse(h)));
    }
  }, [live]);
  // Server data is the truth after each refresh.
  useEffect(() => { if (live) setHandled(new Set(meta?.handled ?? [])); }, [live, meta?.handled]);
  /* eslint-enable react-hooks/set-state-in-effect */

  // Realtime: a finished sync or another user's "handled" click refreshes the page data.
  useEffect(() => {
    if (!live) return;
    let off = () => {};
    import("@/lib/supabase/client").then(({ getBrowserClient }) => {
      const sb = getBrowserClient();
      const ch = sb.channel("fleet-changes")
        .on("postgres_changes", { event: "*", schema: "public", table: "sync_runs" }, () => router.refresh())
        .on("postgres_changes", { event: "*", schema: "public", table: "action_handled" }, () => router.refresh())
        .subscribe();
      off = () => { sb.removeChannel(ch); };
    });
    // Also refresh when the tab comes back into view, in case realtime dropped.
    const vis = () => { if (document.visibilityState === "visible") router.refresh(); };
    document.addEventListener("visibilitychange", vis);
    return () => { off(); document.removeEventListener("visibilitychange", vis); };
  }, [live, router]);

  const setIncludeSample = useCallback((v: boolean) => {
    setIncludeSampleState(v);
    localStorage.setItem(live ? "vf.live.sample" : "vf.sample", v ? "1" : "0");
  }, [live]);

  const toggleHandled = useCallback((id: string) => {
    setHandled((prev) => {
      const next = new Set(prev);
      const add = !next.has(id);
      if (add) next.add(id); else next.delete(id);
      if (live && user) {
        import("@/lib/supabase/client").then(async ({ getBrowserClient }) => {
          const sb = getBrowserClient();
          const res = add
            ? await sb.from("action_handled").upsert({ action_id: id, handled_by: user.email })
            : await sb.from("action_handled").delete().eq("action_id", id);
          if (res.error) router.refresh();
        });
      } else {
        localStorage.setItem("vf.handled", JSON.stringify([...next]));
      }
      return next;
    });
  }, [live, user, router]);

  const resetHandled = useCallback(() => {
    const ids = [...handled];
    setHandled(new Set());
    if (live) {
      import("@/lib/supabase/client").then(({ getBrowserClient }) =>
        getBrowserClient().from("action_handled").delete().in("action_id", ids).then(() => router.refresh()));
    } else {
      localStorage.setItem("vf.handled", "[]");
    }
  }, [handled, live, router]);

  const data = useMemo<FleetData>(() => includeSample
    ? { ...initial, services: [...initial.services, ...sampleServices], defects: [...initial.defects, ...sampleDefects], invoices: [...initial.invoices, ...sampleInvoices] }
    : initial, [includeSample, initial]);

  const derived = useMemo(() => derive(data, today, handled), [data, today, handled]);

  const value: Ctx = {
    ...derived, data, live, meta, user, includeSample, setIncludeSample,
    isHandled: (id) => handled.has(id), toggleHandled, resetHandled,
  };
  return <FleetCtx.Provider value={value}>{children}</FleetCtx.Provider>;
}

export function useFleet() {
  const c = useContext(FleetCtx);
  if (!c) throw new Error("useFleet must be inside FleetProvider");
  return c;
}
