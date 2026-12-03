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
  /** The latest weekend plus the 6 before it, newest first. */
  weekends: WeekendBoard[];
}

type View = "missed" | "last" | "prev";

function Pips({ used, total }: { used: number; total: number }) {
  return (
    <span className="inline-flex gap-0.5" aria-label={`${used} of ${total} raid attacks used`}>
      {Array.from({ length: Math.min(total, 8) }, (_, i) => (
        <span key={i} className={`h-1.5 w-1.5 rounded-full ${i < used ? "bg-gold" : "bg-white/20"}`} />
      ))}
    </span>
  );
}

/** Everyone who raided in one weekend, most gold first (the newest weekend also lists clan members who didn't raid at all). */
function WeekendResults({ board, noActivity, showNoActivity }: { board: WeekendBoard; noActivity: { tag: string; name: string }[]; showNoActivity: boolean }) {
  const topLoot = Math.max(1, ...board.raiders.map((r) => r.looted));
  const extra = showNoActivity ? noActivity : [];
  return (
    <>
      <p className="mb-3 text-xs text-muted">
        {board.state === "ongoing" ? "Current weekend" : "Weekend"} · {board.dates} · {formatNumber(board.totalLoot)} gold · {board.totalAttacks}/{board.attackLimit} attacks used
      </p>
      {board.raiders.length === 0 && extra.length === 0 ? (
        <p className="text-xs text-muted">Nobody is listed for this weekend.</p>
      ) : (
        <ol className="space-y-3">
          {board.raiders.map((r, i) => (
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
          {extra.map((m) => (
            <li key={m.tag} className="flex items-center gap-3 text-xs">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded bg-white/5 font-display text-sm font-bold text-muted">–</span>
              <span className="min-w-0 flex-1 truncate text-sm text-white">{m.name}</span>
              <span className="shrink-0 text-muted">no raid activity</span>
            </li>
          ))}
        </ol>
      )}
    </>
  );
}

export default function RaidersPanel({ raiders, noActivity, weekend, weekends }: Props) {
  const [view, setView] = useState<View>("missed");
  const [prevId, setPrevId] = useState<string | null>(null);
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
  const missedCount = pending.length + noActivity.length;

  const last = weekends[0] ?? null;
  const prev = weekends.slice(1, 7);
  const prevPicked = prev.find((w) => w.id === prevId) ?? prev[0] ?? null;

  /** Who a capital warning preset is for: "unused" = left attacks, "none" = didn't raid, otherwise both. */
  const playersFor = (preset: MessagePreset): string[] => {
    const unused = pending.map((p) => p.r.name);
    const none = noActivity.map((n) => n.name);
    return preset.ruleId === "unused" ? unused : preset.ruleId === "none" ? none : [...unused, ...none];
  };
  /** Reminders go to everyone with raid attacks left. */
  const reminderPlayers = (): string[] => [...pending.map((p) => p.r.name), ...noActivity.map((n) => n.name)];

  const tab = (id: View, label: string, sub: string, count?: number) => (
    <button
      type="button"
      role="tab"
      aria-selected={view === id}
      onClick={() => setView(id)}
      className={`flex shrink-0 flex-col items-start rounded-lg border px-4 py-2 text-left transition ${view === id ? "border-gold/60 bg-gold/10 text-gold" : "border-line text-muted2 hover:text-white"}`}
    >
      <span className="flex items-center gap-1.5 text-xs font-semibold">
        {label}
        {count !== undefined && count > 0 && <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${view === id ? "bg-gold/20 text-gold" : "bg-white/10 text-muted2"}`}>{count}</span>}
      </span>
      <span className="text-[10px] text-muted">{sub}</span>
    </button>
  );

  return (
    <section aria-label="Raiders" className="rounded-xl border border-line bg-card p-6">
      <div className="text-[11px] font-semibold tracking-[0.14em] text-gold-dim">THE RAIDERS</div>
      <h2 className="mt-2 font-display text-[26px] font-bold text-white">Who's pulling their weight</h2>

      <div role="tablist" aria-label="Raiders view" className="mt-4 flex flex-wrap gap-2">
        {tab("missed", "Missed attacks", live ? "this weekend" : "last weekend", missedCount)}
        {tab("last", "Last weekend", last ? (last.state === "ongoing" ? `current · ${last.dates}` : last.dates) : "—")}
        {tab("prev", "Prev 6 weekends", prev.length > 0 ? `${prev.length} before the last` : "—")}
      </div>

      <div role="tabpanel" className="mt-5">
        {view === "missed" &&
          (!weekend ? (
            <p className="text-xs text-muted">No raid weekend yet.</p>
          ) : missedCount === 0 ? (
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
          ))}

        {view === "last" && (last ? <WeekendResults board={last} noActivity={noActivity} showNoActivity /> : <p className="text-xs text-muted">No raid weekend yet.</p>)}

        {view === "prev" &&
          (prev.length === 0 ? (
            <p className="text-xs text-muted">No earlier raid weekends yet.</p>
          ) : (
            <>
              {/* the 6 weekends before the last one, 3 x 2: click a date to see that weekend */}
              <div className="grid grid-cols-3 gap-2" role="group" aria-label="Pick a weekend">
                {prev.map((w) => (
                  <button
                    key={w.id}
                    type="button"
                    aria-pressed={prevPicked?.id === w.id}
                    onClick={() => setPrevId(w.id)}
                    className={`flex flex-col items-start rounded-lg border px-3 py-2.5 text-left transition ${prevPicked?.id === w.id ? "border-gold/60 bg-gold/10 text-gold" : "border-line text-muted2 hover:text-white"}`}
                  >
                    <span className="text-xs font-semibold">{w.dates}</span>
                    <span className="text-[10px] text-muted">{formatNumber(w.totalLoot)} gold</span>
                  </button>
                ))}
              </div>
              {prevPicked && (
                <div className="mt-5">
                  <WeekendResults board={prevPicked} noActivity={noActivity} showNoActivity={false} />
                </div>
              )}
            </>
          ))}
      </div>
    </section>
  );
}