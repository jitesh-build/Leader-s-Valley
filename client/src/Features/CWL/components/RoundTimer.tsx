// client/src/Features/CWL/components/RoundTimer.tsx
import React from "react";
import { Clock } from "lucide-react";
import type { LiveData, War } from "../types";
import { useNow } from "../hooks/useNow";
import { formatDuration, roundClock } from "../lib/roundClock";
import { SOFT } from "../lib/outline";

const TONE: Record<string, string> = {
  prep: "border-sky-300/70 text-sky-100",
  battle: "border-gold/70 text-white",
  ended: "border-white/25 text-white/60",
};

/** Live countdown for the selected round (preparation → battle day → ended). Ticks on its own, so the page doesn't re-render every second. */
export default function RoundTimer({ war, live }: { war: War; live: LiveData | null }): React.ReactElement | null {
  const now = useNow(1000);
  const clock = roundClock(war, live, now);
  if (!clock) return null;
  return (
    <div className={`flex h-[44px] items-center gap-2 rounded-xl border-2 bg-black/60 px-3 text-sm font-bold shadow-lg backdrop-blur-sm ${TONE[clock.tone]}`} style={SOFT} title={clock.endsAt ? `Round ends ${new Date(clock.endsAt).toLocaleString()}` : undefined}>
      <Clock size={16} strokeWidth={2.5} />
      <span>{clock.label}</span>
      {clock.remainingMs !== null && <span className="tabular-nums text-gold">{formatDuration(clock.remainingMs)}</span>}
      {clock.tone === "prep" && clock.endsAt && clock.endsAt > now && <span className="text-[11px] font-semibold text-white/60">· round ends in {formatDuration(clock.endsAt - now, false)}</span>}
    </div>
  );
}