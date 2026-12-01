import { useCallback, useEffect, useState } from "react";
import { persistLocal, readPersisted } from "../../../lib/persist";
import { DEFAULT_RULES } from "../rules/defaultRules";
import type { Rule } from "../rules/types";

const STORAGE_KEY = "clanwar-rules-v1";

function load(): Rule[] {
  try {
    const raw = readPersisted(STORAGE_KEY);
    if (!raw) return DEFAULT_RULES;
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as Rule[]) : DEFAULT_RULES;
  } catch {
    return DEFAULT_RULES;
  }
}

/** Rules are saved to the account (see lib/persist.ts). */
export function useRules() {
  const [rules, setRules] = useState<Rule[]>(load);

  useEffect(() => {
    persistLocal(STORAGE_KEY, JSON.stringify(rules));
  }, [rules]);

  /** Adds the rule, or replaces it if one with the same id exists. */
  const saveRule = useCallback((rule: Rule) => {
    setRules((prev) => (prev.some((r) => r.id === rule.id) ? prev.map((r) => (r.id === rule.id ? rule : r)) : [...prev, rule]));
  }, []);

  const toggleRule = useCallback((id: string) => {
    setRules((prev) => prev.map((r) => (r.id === id ? { ...r, enabled: !r.enabled } : r)));
  }, []);

  const deleteRule = useCallback((id: string) => {
    setRules((prev) => prev.filter((r) => r.id !== id));
  }, []);

  return { rules, saveRule, toggleRule, deleteRule };
}