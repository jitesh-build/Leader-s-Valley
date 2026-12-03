// client/src/Features/CWL/components/RuleBreakersPanel.tsx
import React, { useState } from "react";
import { ShieldAlert, Undo2, X } from "lucide-react";
import CopyMessageMenu from "../../Settings/components/CopyMessageMenu";
import type { MessagePreset } from "../../Settings/settingsStore";
import { BTN_DARK, PANEL } from "../lib/gameStyles";
import { OUTLINE, SOFT } from "../lib/outline";
import type { CwlRulesConfig, LiveData, RuleBreakerEntry } from "../types";
import { CwlRulesEditor, ManualBreakerForm } from "./CwlRulesEditor";

interface Props {
  breakers: RuleBreakerEntry[];
  canDismiss: boolean;
  showDismissed: boolean;
  onToggleDismissed: () => void;
  onDismiss: (id: string) => Promise<string | null>;
  onRestore: (id: string) => Promise<string | null>;
  live: LiveData | null;
  /** The clan's CWL rules (null while loading). */
  rules: CwlRulesConfig | null;
  onSaveRules: (next: { autoEnabled: Record<string, boolean>; maxDown: number; manual: { id: string; title: string }[] }) => Promise<string | null>;
  onAddManual: (input: { playerTag: string; ruleId: string; note: string }) => Promise<string | null>;
}

/** Warning presets saved before CWL had rules used these ids. */
const LEGACY_RULE: Record<string, string> = { "off-target": "assigned-target", "missed-attack": "use-attack" };

/**
 * Players who attacked another base than the one they were assigned, and the players whose target was taken
 * (they have to be given a new base). Kept after the war itself is deleted. A leader can remove someone from the list.
 */
export default function RuleBreakersPanel({ breakers, canDismiss, showDismissed, onToggleDismissed, onDismiss, onRestore, live, rules, onSaveRules, onAddManual }: Props): React.ReactElement {
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [showRules, setShowRules] = useState(false);

  const open = breakers.filter((b) => !b.dismissed);

  async function act(id: string, fn: (id: string) => Promise<string | null>): Promise<void> {
    setBusyId(id);
    setError(await fn(id));
    setBusyId(null);
  }

  /** Who a CWL warning / reminder preset is for. */
  const warnPlayers = (preset: MessagePreset): string[] => {
    const wanted = LEGACY_RULE[preset.ruleId] ?? preset.ruleId;
    const matching = wanted === "any" ? open : open.filter((b) => b.ruleId === wanted);
    return [...new Set(matching.map((b) => b.attackerName))];
  };
  const remindPlayers = (): string[] => (live?.linked && live.state === "inWar" ? live.us.filter((m) => !m.attack).map((m) => m.name) : []);

  return (
    <section aria-label="Rule breakers" className={`${PANEL} px-5 py-4`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="text-[10px] font-bold tracking-[0.14em] text-gold-dim">AUTO-CHECK</div>
          <h2 className="flex items-center gap-2 font-display text-2xl font-bold leading-tight text-white" style={OUTLINE}>
            <ShieldAlert size={22} className={open.length > 0 ? "text-red-400" : "text-green-400"} />
            Rule breakers
            {open.length > 0 && <span className="rounded-full bg-red-500/20 px-2 py-0.5 text-sm font-extrabold text-red-300">{open.length}</span>}
          </h2>
          <p className="mt-1 max-w-xl text-xs text-white/70" style={SOFT}>
            Broke a CWL rule. The auto-checked rules are found from the live war; manual rules you add yourself. If someone attacked another base, the player whose target was taken needs a new one. These stay here after the war is cleared.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1">
          <button type="button" onClick={() => setShowRules((v) => !v)} aria-expanded={showRules} className="rounded-md px-2 py-1.5 text-[11px] font-bold text-white/80 transition hover:bg-white/10">
            {showRules ? "Hide rules" : `Rules${rules ? ` (${rules.auto.filter((r) => r.enabled).length + rules.manual.length})` : ""}`}
          </button>
          <CopyMessageMenu type="warning" kind="cwl" label="Copy warning" tone="amber" playersFor={warnPlayers} />
          <CopyMessageMenu type="reminder" kind="cwl" label="Copy reminder" playersFor={remindPlayers} />
        </div>
      </div>

      {showRules && rules && <CwlRulesEditor rules={rules} onSave={onSaveRules} />}
      {rules && <ManualBreakerForm rules={rules} live={live} onAdd={onAddManual} />}

      {error && <p className="mt-3 text-xs font-semibold text-red-300">{error}</p>}

      {breakers.length === 0 ? (
        <p className="mt-4 text-sm text-green-300">{live?.linked ? "No rule breakers. Everyone who attacked, hit their assigned base." : "No rule breakers recorded yet."}</p>
      ) : (
        <ul className="mt-4 space-y-2.5">
          {breakers.map((b) => (
            <li key={b._id} className={`rounded-lg border px-4 py-3 text-sm ${b.dismissed ? "border-white/10 bg-black/30 opacity-60" : "border-red-500/40 bg-red-950/30"}`}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-bold text-white">
                    {b.attackerName} {b.attackerBase > 0 && <span className="font-semibold text-white/60">(base #{b.attackerBase})</span>}
                    {b.manual && <span className="ml-2 rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-bold text-white/70">MANUAL</span>}
                  </div>
                  <div className="mt-0.5 text-xs font-semibold text-red-300">{b.ruleTitle}</div>
                  {b.detail && (
                    <div className="mt-0.5 text-xs text-white/80">
                      {b.detail}
                      {!b.manual && b.attackedBase > 0 ? ` · ${b.stars}★ ${b.destructionPercentage}%` : ""}
                    </div>
                  )}
                  <div className="mt-0.5 text-[11px] text-white/50">
                    {b.warName || `Round ${b.round}`} · round {b.round}
                    {b.dismissed && b.dismissedByName ? ` · removed by ${b.dismissedByName}` : ""}
                  </div>
                </div>
                {canDismiss && (
                  <button
                    type="button"
                    disabled={busyId === b._id}
                    onClick={() => void act(b._id, b.dismissed ? onRestore : onDismiss)}
                    title={b.dismissed ? "Put back on the list" : "Remove from the list"}
                    className={`${BTN_DARK} flex shrink-0 items-center gap-1.5 px-3 py-1.5 text-xs`}
                  >
                    {b.dismissed ? <Undo2 size={13} /> : <X size={13} strokeWidth={3} />}
                    {b.dismissed ? "Put back" : "Remove"}
                  </button>
                )}
              </div>

              {!b.dismissed && b.victims.length > 0 && (
                <ul className="mt-2 space-y-1 border-t border-white/10 pt-2">
                  {b.victims.map((v) => (
                    <li key={`${v.playerTag}-${v.enemyBase}`} className="text-xs text-amber-300">
                      Reassign <strong>{v.playerName}</strong> (base #{v.baseNumber}): their target #{v.enemyBase} was already attacked.
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      )}

      <button type="button" onClick={onToggleDismissed} className="mt-3 text-[11px] font-semibold text-white/60 underline-offset-2 hover:text-white hover:underline">
        {showDismissed ? "Hide removed" : "Show removed"}
      </button>
    </section>
  );
}