// server/src/services/cwlRuleDefs.ts
import { CwlRules } from "../models/CwlRules";

export interface AutoRuleDef {
  id: string;
  title: string;
  description: string;
  defaultEnabled: boolean;
}

/** Rules the site checks by itself from the live CWL war. */
export const CWL_AUTO_RULES: AutoRuleDef[] = [
  {
    id: "assigned-target",
    title: "Attack only your assigned target",
    description: "Flags a player who attacked a base that isn't the target (or in the target pool) of their slot. The player whose target was taken is shown so they can be reassigned.",
    defaultEnabled: true,
  },
  {
    id: "use-attack",
    title: "Use your attack",
    description: "Flags every player in the war who never attacked, once the war has ended.",
    defaultEnabled: true,
  },
  {
    id: "no-repeat-three-star",
    title: "Don't attack a base that is already 3-starred",
    description: "Flags an attack on an enemy base our clan had already 3-starred earlier, because it adds nothing.",
    defaultEnabled: true,
  },
  {
    id: "no-hit-down",
    title: "Don't hit far below your town hall",
    description: "Flags attacks on a base more town halls below the attacker than the limit you set (default 2).",
    defaultEnabled: false,
  },
];

export const DEFAULT_MANUAL_RULES = [
  { id: "manual-prep", title: "Request and donate war troops before battle day" },
  { id: "manual-inform", title: "Tell the leaders before missing an attack" },
];

export interface CwlRuleSettings {
  autoEnabled: Record<string, boolean>;
  maxDown: number;
  manual: { id: string; title: string }[];
}

/** The clan's CWL rule settings, with the defaults filled in. */
export async function getCwlRuleSettings(clanTag: string): Promise<CwlRuleSettings> {
  const doc = await CwlRules.findOne({ clanTag }).lean();
  const saved = (doc?.autoEnabled ?? {}) as unknown as Record<string, boolean> | Map<string, boolean>;
  const get = (id: string): boolean | undefined => (saved instanceof Map ? saved.get(id) : saved[id]);
  const autoEnabled: Record<string, boolean> = {};
  for (const r of CWL_AUTO_RULES) autoEnabled[r.id] = get(r.id) ?? r.defaultEnabled;
  return { autoEnabled, maxDown: doc?.maxDown ?? 2, manual: doc?.manual ?? DEFAULT_MANUAL_RULES };
}