// client/src/Features/CapitalHall/components/RaidersPanel.tsx
import { useMemo, useState } from "react";
import CopyMessageMenu from "../../Settings/components/CopyMessageMenu";
import { formatNumber } from "../../Members/format";
import type { MessagePreset } from "../../Settings/settingsStore";
import type { RaidWeekend, Raider, WeekendBoard } from "../types";

interface Props {
  raiders: Raider[];
  noActivity: { tag: string; name: string }[];
  weekend: RaidWeekend | null;
  /** The last 6 weekends, newest first. */
  weekends: WeekendBoard[];
}

/** "todo" = who still has attacks; otherwise the id of the weekend whose results are shown. */
type View = "todo" | string;

function Pips({ used, total }: { used: number; total: number }) {
  return (
    <span className="inline-flex gap-0.5" aria-label={`${used} of ${total} raid attacks used`}>
      {Array.from({ length: Math.min(total, 8) }, (_, i) => (
        <span key={i} className={`h-1.5 w-1.5 rounded-full ${i < used ? "bg-gold" : "bg-white/20"}`} />
      ))}
    </span>
  );
}

export default function RaidersPanel({ raiders, noActivity, weekend, weekends }: Props) {
  const [view, setView] = useState<View>("todo");
  const live = weekend?.state === "ongoing";

  // people who still have raid attacks left (live) / left some unused (ended)
  const pending = useMemo(
    () =>
      raiders
        .filter((r) => r.inLatest && r.attacks < r.attackLimit)
        .map((r) => ({ r, left: r.attackLimit - r.attacks }))
        .sort((a, b) => b.left - a.left || a.r.name.localeCompare(b.r.name)),
    [raiders]
  );
  const todoCount = pending.length + noActivity.length;

  const picked = view === "todo" ? null : (weekends.find((w) => w.id === view) ?? null);
  const topLoot = picked ? Math.max(1, ...picked.raiders.map((r) => r.looted)) : 1;
  // the newest weekend also shows clan members who weren't listed in it at all
  const isNewest = picked !== null && weekends[0]?.id === picked.id;

  /** Who a capital warning preset is for: "unused" = left attacks, "none" = didn't raid, otherwise both. */
  const playersFor = (preset: MessagePreset): string[] => {
    const unused = pending.map((p) => p.r.name);
    const none = noActivity.map((n) => n.name);
    return preset.ruleId === "unused" ? unused : preset.ruleId === "none" ? none : [...unused, ...none];
  };
  /** Reminders name everyone with raid attacks left, and how many. */
  const reminderPlayers = (): string[] => [...pending.map((p) => `${p.r.name} (${p.left})`), ...noActivity.map((n) => n.name)];

  return (
    <section aria-label="Raiders" className="rounded-xl border border-line bg-card p-6">
      <div className="text-[11px] font-semibold tracking-[0.14em] text-gold-dim">THE RAIDERS</div>
      <h2 className="mt-2 font-display text-[26px] font-bold text-white">Who's pulling their weight</h2>

      {/* the 6 weekends, newest first: click one to see its raid results */}
      <div role="tablist" aria-label="Raiders view" className="mt-4 flex gap-2 overflow-x-auto pb-1">
        <button
          type="button"
          role="tab"
          aria-selected={view === "todo"}
          onClick={() => setView("todo")}
          className={`flex shrink-0 flex-col items-start rounded-lg border px-3 py-2 text-left transition ${view === "todo" ? "border-gold/60 bg-gold/10 text-gold" : "border-line text-muted2 hover:text-white"}`}
        >
          <span className="flex items-center gap-1.5 text-xs font-semibold">
            {live ? "Still to attack" : "Missed attacks"}
            {todoCount > 0 && <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${view === "todo" ? "bg-gold/20 text-gold" : "bg-white/10 text-muted2"}`}>{todoCount}</span>}
          </span>
          <span className="text-[10px] text-muted">{live ? "this weekend" : "last weekend"}</span>
        </button>
        {weekends.map((w) => (
          <button
            key={w.id}
            type="button"
            role="tab"
            aria-selected={view === w.id}
            onClick={() => setView(w.id)}
            className={`flex shrink-0 flex-col items-start rounded-lg border px-3 py-2 text-left transition ${view === w.id ? "border-gold/60 bg-gold/10 text-gold" : "border-line text-muted2 hover:text-white"}`}
          >
            <span className="text-xs font-semibold">{w.label}</span>
            <span className="text-[10px] text-muted">{w.label === w.dates ? `${formatNumber(w.totalLoot)} gold` : w.dates}</span>
          </button>
        ))}
      </div>

      <div role="tabpanel" className="mt-5">
        {view === "todo" ? (
          !weekend ? (
            <p className="text-xs text-muted">No raid weekend yet.</p>
          ) : todoCount === 0 ? (
            <p className="rounded-xl bg-panel p-4 text-sm text-gold">Everyone used all their raid attacks. 🎉</p>
          ) : (
            <>
              <div className="mb-3 flex items-center justify-between gap-3">
                <p className="text-xs text-muted">{live ? "Still have raid attacks to use before the weekend ends." : "Left raid attacks unused last weekend."}</p>
                <div className="flex shrink-0 items-center gap-1">
                  {live && <CopyMessageMenu type="reminder" kind="capital" label="Copy reminder" playersFor={reminderPlayers} />}
                  <CopyMessageMenu type="warning" kind="capital" label="Copy warning" tone="amber" playersFor={playersFor} />
                </div>
              </div>
              <ul className="space-y-1.5">
                {pending.map(({ r, left }) => (
                  <li key={r.tag} className="flex items-center gap-3 rounded-lg bg-panel px-3 py-2 text-xs">
                    <span className="min-w-0 flex-1 truncate text-sm text-white">{r.name}</span>
                    <Pips used={r.attacks} total={r.attackLimit} />
                    <span className="w-14 shrink-0 text-right font-semibold text-amber-400">{left} left</span>
                  </li>
                ))}
                {noActivity.map((m) => (
                  <li key={m.tag} className="flex items-center gap-3 rounded-lg bg-panel px-3 py-2 text-xs">
                    <span className="min-w-0 flex-1 truncate text-sm text-white">{m.name}</span>
                    <span className="shrink-0 text-muted">no raid activity</span>
                  </li>
                ))}
              </ul>
            </>
          )
        ) : !picked ? (
          <p className="text-xs text-muted">No raid data for that weekend.</p>
        ) : (
          <>
            <p className="mb-3 text-xs text-muted">
              {picked.label === "Current" ? "Current weekend" : picked.label === "Previous" ? "Previous weekend" : "Weekend"} · {picked.dates} · {formatNumber(picked.totalLoot)} gold · {picked.totalAttacks}/{picked.attackLimit} attacks used
            </p>
            {picked.raiders.length === 0 && (!isNewest || noActivity.length === 0) ? (
              <p className="text-xs text-muted">Nobody is listed for this weekend.</p>
            ) : (
              <ol className="space-y-3">
                {picked.raiders.map((r, i) => (
                  <li key={r.tag} className="text-xs">
                    <div className="flex items-center gap-3">
                      <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded font-display text-sm font-bold ${i < 3 ? "bg-gold/15 text-gold" : "bg-white/5 text-muted2"}`}>{i + 1}</span>
                      <span className="min-w-0 flex-1 truncate text-sm text-white">{r.name}</span>
                      <Pips used={r.attacks} total={r.attackLimit} />
                      <span className="w-16 shrink-0 text-right font-semibold text-white">{formatNumber(r.looted)}</span>
                    </div>
                    <div className="ml-9 mt-1.5 h-1 overflow-hidden rounded-full bg-white/10">
                      <div className="h-full rounded-full bg-gradient-to-r from-gold-dim to-gold" style={{ width: `${(r.looted / topLoot) * 100}%` }} />
                    </div>
                  </li>
                ))}
                {isNewest &&
                  noActivity.map((m) => (
                    <li key={m.tag} className="flex items-center gap-3 text-xs">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded bg-white/5 font-display text-sm font-bold text-muted">–</span>
                      <span className="min-w-0 flex-1 truncate text-sm text-white">{m.name}</span>
                      <span className="shrink-0 text-muted">no raid activity</span>
                    </li>
                  ))}
              </ol>
            )}
          </>
        )}
      </div>
    </section>
  );
}