// client/src/Features/Members/components/ui.tsx
import type { ComponentProps } from "react";
import { Star } from "lucide-react";
import { RoleChip, TownHall } from "../../Roles/components/ui";
import type { CwlSeasonStats, Member, RaidWeekendStat } from "../types";

export function MemberCell({ member }: { member: Member }) {
  return (
    <div className="flex min-w-[210px] items-center gap-3">
      <TownHall level={member.townHallLevel} size={38} />
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <span className="truncate text-sm font-semibold text-white">{member.name}</span>
          {member.role !== "member" && <RoleChip role={member.role} />}
        </div>
        <div className="text-[11px] text-muted">{member.tag}</div>
      </div>
    </div>
  );
}

/** Small role label (Leader / Co-leader / Elder). Same look as RoleChip; takes whatever role type RoleChip takes. */
export function RoleBadge({ role }: { role: ComponentProps<typeof RoleChip>["role"] }) {
  return <RoleChip role={role} />;
}

export function Dash() {
  return <span className="text-xs text-muted/70">—</span>;
}

/** "9/10" with a note underneath when attacks are unused: "missed" once it's over, "left" while it's still running. */
export function Frac({ used, total, final }: { used: number; total: number; final: boolean }) {
  const left = Math.max(0, total - used);
  return (
    <div>
      <span className="font-semibold text-white">{used}</span>
      <span className="text-muted">/{total}</span>
      {left > 0 && <div className={`text-[10px] ${final ? "text-red-400" : "text-amber-400"}`}>{left} {final ? "missed" : "left"}</div>}
    </div>
  );
}

export function StarsInline({ count, max = 3, size = 11 }: { count: number; max?: number; size?: number }) {
  return (
    <span className="inline-flex gap-0.5" aria-label={`${count} of ${max} stars`}>
      {Array.from({ length: max }, (_, i) => (
        <Star key={i} size={size} strokeWidth={1.6} className={i < count ? "fill-gold text-gold" : "text-white/20"} />
      ))}
    </span>
  );
}

const CELL = "flex h-6 min-w-6 items-center justify-center rounded px-1 text-[11px] font-bold";
const STAR_CELL = ["bg-red-500/20 text-red-300", "bg-amber-500/20 text-amber-300", "bg-gold/20 text-gold", "bg-green-500/20 text-green-300"] as const;

/** One finished CWL season as a small square: its stars, "–" if benched, red if attacks were missed, "·" if not registered. */
export function SeasonCell({ s }: { s: CwlSeasonStats }) {
  if (!s.registered) return <span title={`${s.season}: not registered`} className={`${CELL} bg-white/[0.03] text-white/20`}>·</span>;
  if (s.roundsPlayed === 0) return <span title={`${s.season}: on the bench`} className={`${CELL} bg-white/5 text-muted`}>–</span>;
  const title = `${s.season}: ${s.stars} stars, ${s.attacksUsed}/${s.roundsPlayed} attacks${s.missed > 0 ? `, ${s.missed} missed` : ""}`;
  return (
    <span title={title} className={`${CELL} ${s.missed > 0 ? "bg-red-500/15 text-red-400 ring-1 ring-red-500/40" : STAR_CELL[2]}`}>
      {s.stars}
    </span>
  );
}

/** The finished CWL seasons in a row, newest first. */
export function SeasonStrip({ seasons }: { seasons: CwlSeasonStats[] }) {
  if (seasons.length === 0) return <Dash />;
  return (
    <div className="flex gap-1" role="img" aria-label="CWL seasons, newest first">
      {seasons.map((s) => (
        <SeasonCell key={s.season} s={s} />
      ))}
    </div>
  );
}

/** One raid weekend as a small square: attacks used out of the limit. */
export function WeekendCell({ w, label }: { w: RaidWeekendStat | null; label: string }) {
  if (!w) return <span title={`${label}: not listed`} className={`${CELL} bg-white/5 text-muted`}>–</span>;
  const missed = Math.max(0, w.attackLimit - w.attacksUsed);
  const tone = w.attacksUsed === 0 ? "bg-red-500/15 text-red-400 ring-1 ring-red-500/40" : missed > 0 ? "bg-amber-500/20 text-amber-300" : "bg-green-500/20 text-green-300";
  return (
    <span title={`${label}: ${w.attacksUsed}/${w.attackLimit} attacks, ${w.looted.toLocaleString("en-US")} gold`} className={`${CELL} ${tone}`}>
      {w.attacksUsed}
    </span>
  );
}

/** The finished raid weekends in a row, newest first. */
export function WeekendStrip({ weekends }: { weekends: (RaidWeekendStat | null)[] }) {
  if (weekends.length === 0) return <Dash />;
  return (
    <div className="flex gap-1" role="img" aria-label="Raid weekends, newest first">
      {weekends.map((w, i) => (
        <WeekendCell key={i} w={w} label={w?.endTime ? new Date(w.endTime).toLocaleDateString("en-US", { month: "short", day: "numeric" }) : `Weekend ${i + 1}`} />
      ))}
    </div>
  );
}