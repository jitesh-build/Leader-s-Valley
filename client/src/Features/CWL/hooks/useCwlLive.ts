// client/src/Features/CWL/hooks/useCwlLive.ts
import { useCallback, useEffect, useRef, useState } from "react";
import { api, ApiError } from "../api/client";
import type { CwlRulesConfig, LiveData, RuleBreakerEntry } from "../types";

const POLL_MS = 30_000;

/**
 * The selected war's live data from the game, kept fresh: every 30 seconds, and again (after a short pause)
 * whenever the slots change so the green / red review follows the leader's edits.
 * `version` goes up with every successful load — other hooks use it to refetch.
 */
export function useCwlLive(warId: string | null, slotsKey: string): { live: LiveData | null; loading: boolean; error: string | null; version: number; refresh: () => void } {
  const [live, setLive] = useState<LiveData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const idRef = useRef<string | null>(warId);
  idRef.current = warId;

  const load = useCallback(async (): Promise<void> => {
    const id = idRef.current;
    if (!id) return;
    try {
      const data = await api.getLive(id);
      if (idRef.current !== id) return; // switched to another war meanwhile
      setLive(data);
      setError(null);
      setVersion((v) => v + 1);
    } catch (err) {
      if (idRef.current === id) setError(err instanceof ApiError ? err.message : "Couldn't load live data");
    } finally {
      if (idRef.current === id) setLoading(false);
    }
  }, []);

  // another war -> start from scratch
  useEffect(() => {
    setLive(null);
    setError(null);
    if (warId) setLoading(true);
  }, [warId]);

  // load now, and again shortly after any slot edit
  useEffect(() => {
    if (!warId) return;
    const t = setTimeout(() => void load(), 400);
    return () => clearTimeout(t);
  }, [warId, slotsKey, load]);

  useEffect(() => {
    if (!warId) return;
    const t = setInterval(() => void load(), POLL_MS);
    return () => clearInterval(t);
  }, [warId, load]);

  return { live, loading, error, version, refresh: () => void load() };
}

/** The clan's rule breakers (kept even after their war is deleted). Reloads whenever `version` changes. */
export function useRuleBreakers(
  clanTag: string | null,
  version: number,
  includeDismissed: boolean
): { breakers: RuleBreakerEntry[]; canDismiss: boolean; dismiss: (id: string) => Promise<string | null>; restore: (id: string) => Promise<string | null>; reload: () => void } {
  const [breakers, setBreakers] = useState<RuleBreakerEntry[]>([]);
  const [canDismiss, setCanDismiss] = useState(false);

  const load = useCallback(async (): Promise<void> => {
    if (!clanTag) return;
    try {
      const res = await api.listRuleBreakers(clanTag, includeDismissed);
      setBreakers(res.breakers);
      setCanDismiss(res.canDismiss);
    } catch {
      /* keep what we have */
    }
  }, [clanTag, includeDismissed]);

  useEffect(() => {
    void load();
  }, [load, version]);

  const run = useCallback(
    async (fn: () => Promise<unknown>): Promise<string | null> => {
      try {
        await fn();
        await load();
        return null;
      } catch (err) {
        return err instanceof ApiError ? err.message : "Something went wrong";
      }
    },
    [load]
  );

  return {
    breakers,
    canDismiss,
    dismiss: (id) => run(() => api.dismissRuleBreaker(id)),
    restore: (id) => run(() => api.restoreRuleBreaker(id)),
    reload: () => void load(),
  };
}


/** The clan's CWL rules (auto-checked + manual) and a way to save changes. */
export function useCwlRules(clanTag: string | null): { rules: CwlRulesConfig | null; save: (next: { autoEnabled: Record<string, boolean>; maxDown: number; manual: { id: string; title: string }[] }) => Promise<string | null> } {
  const [rules, setRules] = useState<CwlRulesConfig | null>(null);

  useEffect(() => {
    setRules(null);
    if (!clanTag) return;
    let cancelled = false;
    api
      .getCwlRules(clanTag)
      .then((r) => {
        if (!cancelled) setRules(r);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [clanTag]);

  const save = useCallback(
    async (next: { autoEnabled: Record<string, boolean>; maxDown: number; manual: { id: string; title: string }[] }): Promise<string | null> => {
      if (!clanTag) return "No clan";
      try {
        setRules(await api.saveCwlRules({ clanTag, ...next }));
        return null;
      } catch (err) {
        return err instanceof ApiError ? err.message : "Couldn't save the rules";
      }
    },
    [clanTag]
  );

  return { rules, save };
}