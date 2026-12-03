// client/src/Features/CWL/api/client.ts

import type { CwlManualRule, CwlRulesConfig, EnemyScout, LiveData, RuleBreakerEntry, Slot, StarCount, War, WarMode, WarSuggestion, WarSummary } from "../types";

interface ImportMetaEnv {
  readonly VITE_API_URL?: string;
}

declare global {
  interface ImportMeta {
    readonly env: ImportMetaEnv;
  }
}

// Locally, Vite proxies "/api" to localhost:4000, so this stays empty.
// On Render (or anywhere client + server are separate deployments), set
// VITE_API_URL to the deployed backend's origin, e.g.
// https://cwl-assigner-server.onrender.com
const API_BASE_URL: string = import.meta.env.VITE_API_URL ?? "";

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE_URL}/api${path}`, {
    headers: { "Content-Type": "application/json" },
    // the login cookie: every CWL request is checked against the signed-in leader's clan
    credentials: "include",
    ...init,
  });

  if (res.status === 204) {
    return undefined as T;
  }

  const data: unknown = await res.json().catch(() => undefined);

  if (!res.ok) {
    const message =
      data && typeof data === "object" && "error" in data && typeof (data as { error: unknown }).error === "string"
        ? (data as { error: string }).error
        : `Request failed with status ${res.status}`;
    throw new ApiError(res.status, message);
  }

  return data as T;
}

export const api = {
  listWars: (clanTag: string): Promise<War[]> => request<War[]>(`/wars?clanTag=${encodeURIComponent(clanTag)}`),

  createWar: (input: { name: string; mode: WarMode; size?: number; leagueTier?: string; clanTag?: string; season?: string; round?: number }): Promise<War> =>
    request<War>("/wars", { method: "POST", body: JSON.stringify(input) }),

  /** League, war size, month and next round for the "new war" form, from the live CWL. */
  getSuggestion: (clanTag: string): Promise<WarSuggestion> => request<WarSuggestion>(`/wars/suggestion?clanTag=${encodeURIComponent(clanTag)}`),

  /** The war's CWL round from the game: both teams, attacks, and how each slot is doing. */
  getLive: (id: string): Promise<LiveData> => request<LiveData>(`/wars/${id}/live`),

  listRuleBreakers: (clanTag: string, includeDismissed: boolean): Promise<{ canDismiss: boolean; breakers: RuleBreakerEntry[] }> =>
    request(`/wars/rule-breakers?clanTag=${encodeURIComponent(clanTag)}${includeDismissed ? "&includeDismissed=1" : ""}`),

  getCwlRules: (clanTag: string): Promise<CwlRulesConfig> => request<CwlRulesConfig>(`/wars/cwl-rules?clanTag=${encodeURIComponent(clanTag)}`),

  saveCwlRules: (input: { clanTag: string; autoEnabled: Record<string, boolean>; maxDown: number; manual: CwlManualRule[] }): Promise<CwlRulesConfig> =>
    request<CwlRulesConfig>("/wars/cwl-rules", { method: "PUT", body: JSON.stringify(input) }),

  /** A leader marks a player as having broken one of the manual rules. */
  addManualBreaker: (warId: string, input: { playerTag: string; ruleId: string; note: string }): Promise<RuleBreakerEntry> =>
    request<RuleBreakerEntry>(`/wars/${warId}/manual-breaker`, { method: "POST", body: JSON.stringify(input) }),

  dismissRuleBreaker: (id: string): Promise<RuleBreakerEntry> => request<RuleBreakerEntry>(`/wars/rule-breakers/${id}/dismiss`, { method: "POST" }),

  restoreRuleBreaker: (id: string): Promise<RuleBreakerEntry> => request<RuleBreakerEntry>(`/wars/rule-breakers/${id}/restore`, { method: "POST" }),

  getWar: (id: string): Promise<War> => request<War>(`/wars/${id}`),

  getWarSummary: (id: string): Promise<WarSummary> => request<WarSummary>(`/wars/${id}/summary`),

  deleteWar: (id: string): Promise<void> => request<void>(`/wars/${id}`, { method: "DELETE" }),

  listSlots: (warId: string): Promise<Slot[]> => request<Slot[]>(`/wars/${warId}/slots`),

  updateSlot: (
    id: string,
    input: Partial<{
      teamBaseNumber: number | null;
      enemyBaseNumber: number | null;
      starsNeeded: StarCount;
      isMultiSelect: boolean;
    }>
  ): Promise<Slot> => request<Slot>(`/slots/${id}`, { method: "PATCH", body: JSON.stringify(input) }),

  /** Adds one base to a multi-select slot's candidate pool. Slot must already have isMultiSelect: true. */
  addEnemyBaseToSlot: (slotId: string, baseNumber: number): Promise<Slot> =>
    request<Slot>(`/slots/${slotId}/enemy-bases`, { method: "POST", body: JSON.stringify({ baseNumber }) }),

  /** Removes one base from a multi-select slot's candidate pool. */
  removeEnemyBaseFromSlot: (slotId: string, baseNumber: number): Promise<Slot> =>
    request<Slot>(`/slots/${slotId}/enemy-bases/${baseNumber}`, { method: "DELETE" }),

  /** Fills every still-empty slot: one remaining team base each, paired with the full shared pool of remaining enemy bases. */
  autoFillRemaining: (warId: string): Promise<Slot[]> =>
    request<Slot[]>(`/wars/${warId}/auto-fill-remaining`, { method: "POST" }),

  listEnemyScouts: (warId: string): Promise<EnemyScout[]> =>
    request<EnemyScout[]>(`/wars/${warId}/enemy-scouts`),

  updateEnemyScout: (warId: string, baseNumber: number, expectedStars: StarCount): Promise<EnemyScout> =>
    request<EnemyScout>(`/wars/${warId}/enemy-scouts/${baseNumber}`, {
      method: "PATCH",
      body: JSON.stringify({ expectedStars }),
    }),
};