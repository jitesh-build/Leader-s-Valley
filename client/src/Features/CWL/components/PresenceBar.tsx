// client/src/Features/CWL/components/PresenceBar.tsx
import React from "react";
import type { PresenceUser } from "../hooks/usePresence";
import type { Slot } from "../types";
import { SOFT } from "../lib/outline";

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const a = parts[0]?.[0] ?? "?";
  const b = parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? "") : "";
  return (a + b).toUpperCase();
}

/** "Who is here": a coloured badge per person on this war and the slot each one is working on (like Google Docs). */
export default function PresenceBar({ others, slots, myName }: { others: PresenceUser[]; slots: Slot[]; myName: string }): React.ReactElement | null {
  if (others.length === 0) return null;
  const slotIndex = new Map(slots.map((s) => [s._id, s.index]));
  return (
    <div className="mt-3 flex flex-wrap items-center gap-2" aria-label="People on this war">
      <span className="flex items-center gap-1.5 rounded-full border border-white/25 bg-black/50 py-1 pl-1 pr-3 text-[11px] font-bold text-white/80" style={SOFT}>
        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/25 text-[10px] font-extrabold text-white">{initials(myName)}</span>
        You
      </span>
      {others.map((u) => {
        const idx = u.slotId ? slotIndex.get(u.slotId) : undefined;
        return (
          <span
            key={u.userId}
            title={idx !== undefined ? `${u.name} is working on slot ${idx}` : `${u.name} is looking at this war`}
            className="flex items-center gap-1.5 rounded-full border-2 bg-black/60 py-1 pl-1 pr-3 text-[11px] font-bold text-white"
            style={{ borderColor: u.color, ...SOFT }}
          >
            <span className="flex h-6 w-6 items-center justify-center rounded-full text-[10px] font-extrabold text-black" style={{ background: u.color }}>
              {initials(u.name)}
            </span>
            {u.name}
            <span className="font-semibold text-white/60">{idx !== undefined ? `· slot ${idx}` : "· viewing"}</span>
          </span>
        );
      })}
    </div>
  );
}