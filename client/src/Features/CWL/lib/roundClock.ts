// client/src/Features/CWL/lib/roundClock.ts
import type { LiveData, War } from "../types";

export interface RoundClock {
  tone: "prep" | "battle" | "ended";
  /** Short text: "Battle starts in", "Battle ends in", "Round ended". */
  label: string;
  /** Milliseconds left until that moment (null when ended). */
  remainingMs: number | null;
  /** When the whole round (battle day) ends, if known. */
  endsAt: number | null;
}

/** "1d 3h", "3h 12m" or "12m 05s". */
export function formatDuration(ms: number, withSeconds = true): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const d = Math.floor(total / 86400);
  const h = Math.floor((total % 86400) / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${String(m).padStart(2, "0")}m`;
  return withSeconds ? `${m}m ${String(s).padStart(2, "0")}s` : `${m}m`;
}

/**
 * Where this round is on the clock. Live data from the game wins (it knows preparation vs battle day);
 * without it we only know when the battle day ends (war.battleEndTime).
 */
export function roundClock(war: Pick<War, "battleEndTime">, live: LiveData | null, now: number): RoundClock | null {
  if (live && live.linked) {
    const end = live.endTime ? new Date(live.endTime).getTime() : null;
    if (live.state === "warEnded") return { tone: "ended", label: "Round ended", remainingMs: null, endsAt: end };
    if (live.state === "preparation" && live.startTime) {
      const start = new Date(live.startTime).getTime();
      if (start > now) return { tone: "prep", label: "Battle starts in", remainingMs: start - now, endsAt: end };
    }
    if (end !== null) {
      return end > now ? { tone: "battle", label: "Battle ends in", remainingMs: end - now, endsAt: end } : { tone: "ended", label: "Round ended", remainingMs: null, endsAt: end };
    }
  }
  if (war.battleEndTime) {
    const end = new Date(war.battleEndTime).getTime();
    return end > now ? { tone: "battle", label: "Round ends in", remainingMs: end - now, endsAt: end } : { tone: "ended", label: "Round ended", remainingMs: null, endsAt: end };
  }
  return null;
}