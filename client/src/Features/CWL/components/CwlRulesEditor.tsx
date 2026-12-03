// client/src/Features/CWL/components/CwlRulesEditor.tsx
import React, { useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { BTN_DARK } from "../lib/gameStyles";
import type { CwlRulesConfig, LiveData } from "../types";

const FIELD = "rounded-lg border border-line bg-black/40 px-3 py-2 text-sm text-white [color-scheme:dark] focus:border-gold/50 focus:outline-none";

interface EditorProps {
  rules: CwlRulesConfig;
  onSave: (next: { autoEnabled: Record<string, boolean>; maxDown: number; manual: { id: string; title: string }[] }) => Promise<string | null>;
}

/** Turn the auto-checked CWL rules on or off and write your own manual rules. */
export function CwlRulesEditor({ rules, onSave }: EditorProps): React.ReactElement {
  const [auto, setAuto] = useState<Record<string, boolean>>({});
  const [maxDown, setMaxDown] = useState(rules.maxDown);
  const [manual, setManual] = useState(rules.manual);
  const [newTitle, setNewTitle] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // start from what the server has (and again when it changes)
  useEffect(() => {
    setAuto(Object.fromEntries(rules.auto.map((r) => [r.id, r.enabled])));
    setMaxDown(rules.maxDown);
    setManual(rules.manual);
  }, [rules]);

  const edit = rules.canEdit;

  async function save(): Promise<void> {
    setBusy(true);
    const err = await onSave({ autoEnabled: auto, maxDown, manual });
    setMsg(err ?? "Saved");
    setBusy(false);
  }

  function addManual(): void {
    const title = newTitle.trim();
    if (!title) return;
    setManual((m) => [...m, { id: `manual-${Math.random().toString(36).slice(2, 8)}`, title }]);
    setNewTitle("");
  }

  return (
    <div className="mt-4 rounded-lg border border-line bg-black/40 p-4">
      <div className="text-[10px] font-bold tracking-[0.14em] text-gold-dim">AUTO-CHECKED RULES</div>
      <p className="mt-1 text-xs text-white/60">The site checks these by itself from the live war.</p>
      <ul className="mt-3 space-y-2.5">
        {rules.auto.map((r) => (
          <li key={r.id}>
            <label className="flex cursor-pointer items-start gap-3">
              <input type="checkbox" checked={auto[r.id] ?? false} disabled={!edit} onChange={(e) => setAuto((a) => ({ ...a, [r.id]: e.target.checked }))} className="mt-1 h-4 w-4 accent-[#d9a93f]" />
              <span className="min-w-0">
                <span className="block text-sm font-semibold text-white">{r.title}</span>
                <span className="block text-xs leading-snug text-white/60">{r.description}</span>
                {r.id === "no-hit-down" && (
                  <span className="mt-1.5 flex items-center gap-2 text-xs text-white/70">
                    Allow at most
                    <input type="number" min={0} max={10} value={maxDown} disabled={!edit} onChange={(e) => setMaxDown(Math.max(0, Math.min(10, Number(e.target.value) || 0)))} className={`${FIELD} w-16 py-1`} />
                    town halls below
                  </span>
                )}
              </span>
            </label>
          </li>
        ))}
      </ul>

      <div className="mt-5 text-[10px] font-bold tracking-[0.14em] text-gold-dim">MANUAL RULES</div>
      <p className="mt-1 text-xs text-white/60">Rules the site can't see. When someone breaks one, add them to the list yourself (below).</p>
      <ul className="mt-3 space-y-1.5">
        {manual.length === 0 && <li className="text-xs text-white/50">No manual rules yet.</li>}
        {manual.map((m) => (
          <li key={m.id} className="flex items-center justify-between gap-3 rounded-md bg-white/5 px-3 py-2 text-sm text-white">
            <span className="min-w-0 truncate">{m.title}</span>
            {edit && (
              <button type="button" aria-label={`Delete ${m.title}`} onClick={() => setManual((list) => list.filter((x) => x.id !== m.id))} className="shrink-0 text-white/50 hover:text-red-300">
                <Trash2 size={14} />
              </button>
            )}
          </li>
        ))}
      </ul>
      {edit && (
        <div className="mt-2 flex gap-2">
          <input value={newTitle} onChange={(e) => setNewTitle(e.target.value)} onKeyDown={(e) => e.key === "Enter" && addManual()} maxLength={120} placeholder="e.g. Be online during battle day" className={`${FIELD} min-w-0 flex-1`} />
          <button type="button" onClick={addManual} disabled={!newTitle.trim()} className={`${BTN_DARK} flex items-center gap-1.5 px-3 text-xs`}>
            <Plus size={13} /> Add
          </button>
        </div>
      )}

      <div className="mt-4 flex items-center gap-3">
        {edit ? (
          <button type="button" onClick={() => void save()} disabled={busy} className={`${BTN_DARK} px-4 py-2 text-xs`}>
            {busy ? "Saving…" : "Save rules"}
          </button>
        ) : (
          <span className="text-xs text-white/50">Only the leader can change the rules.</span>
        )}
        {msg && <span className="text-xs font-semibold text-white/70">{msg}</span>}
      </div>
    </div>
  );
}

interface ManualFormProps {
  rules: CwlRulesConfig;
  live: LiveData | null;
  onAdd: (input: { playerTag: string; ruleId: string; note: string }) => Promise<string | null>;
}

/** Mark a player from this war as having broken one of the manual rules. */
export function ManualBreakerForm({ rules, live, onAdd }: ManualFormProps): React.ReactElement | null {
  const [playerTag, setPlayerTag] = useState("");
  const [ruleId, setRuleId] = useState("");
  const [note, setNote] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!rules.canEdit || rules.manual.length === 0 || !live || !live.linked) return null;
  const players = [...live.us].sort((a, b) => a.mapPosition - b.mapPosition);

  async function submit(): Promise<void> {
    if (!playerTag || !(ruleId || rules.manual[0])) return;
    setBusy(true);
    const err = await onAdd({ playerTag, ruleId: ruleId || rules.manual[0]?.id || "", note });
    setMsg(err ?? "Added");
    if (!err) setNote("");
    setBusy(false);
  }

  return (
    <div className="mt-4 rounded-lg border border-line bg-black/40 p-4">
      <div className="text-[10px] font-bold tracking-[0.14em] text-gold-dim">ADD A MANUAL RULE BREAKER</div>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        <select value={playerTag} onChange={(e) => setPlayerTag(e.target.value)} className={FIELD} aria-label="Player">
          <option value="">Choose a player…</option>
          {players.map((p) => (
            <option key={p.tag} value={p.tag}>
              #{p.mapPosition} {p.name}
            </option>
          ))}
        </select>
        <select value={ruleId || rules.manual[0]?.id} onChange={(e) => setRuleId(e.target.value)} className={FIELD} aria-label="Rule">
          {rules.manual.map((m) => (
            <option key={m.id} value={m.id}>
              {m.title}
            </option>
          ))}
        </select>
      </div>
      <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} placeholder="Note (optional)" className={`${FIELD} mt-2 w-full`} />
      <div className="mt-3 flex items-center gap-3">
        <button type="button" onClick={() => void submit()} disabled={busy || !playerTag} className={`${BTN_DARK} px-4 py-2 text-xs`}>
          Add to rule breakers
        </button>
        {msg && <span className="text-xs font-semibold text-white/70">{msg}</span>}
      </div>
    </div>
  );
}