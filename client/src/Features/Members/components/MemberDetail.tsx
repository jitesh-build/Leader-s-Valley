// client/src/Features/Members/components/MemberDetail.tsx
import { useEffect, useRef, type ReactNode } from "react";
import { Eye, Medal, X } from "lucide-react";
import { RoleChip, TownHall } from "../../Roles/components/ui";
import { formatNumber } from "../format";
import type { MemberNote } from "../hooks/useMemberNotes";
import type { Member, MembersData } from "../types";
import { SeasonStrip, WeekendStrip } from "./ui";

interface Props {
  member: Member;
  data: MembersData;
  note: MemberNote | undefined;
  onNote: (tag: string, note: string) => void;
  onToggleWatch: (tag: string) => void;
  onToggleBonus: (tag: string) => void;
  onClose: () => void;
}

function Tile({ label, value, sub }: { label: string; value: ReactNode; sub?: string }) {
  return (
    <div className="rounded-lg bg-panel px-3 py-2.5">
      <div className="text-[9px] font-semibold tracking-[0.14em] text-muted">{label.toUpperCase()}</div>
      <div className="mt-1 font-display text-xl font-bold leading-none text-white">{value}</div>
      {sub && <div className="mt-1 text-[10px] text-muted">{sub}</div>}
    </div>
  );
}

function Section({ title, aside, children }: { title: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <section className="mt-7" aria-label={title}>
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-display text-xl font-bold text-white">{title}</h3>
        {aside}
      </div>
      <div className="mt-3">{children}</div>
    </section>
  );
}

/** Slide-over with everything about one player: war, CWL, capital raids, donations and the leader's notes. */
export default function MemberDetail({ member: m, data, note, onNote, onToggleWatch, onToggleBonus, onClose }: Props) {
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      opener?.focus?.();
    };
  }, [onClose]);

  const sinceLabel = data.donationsSince ? new Date(data.donationsSince).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : null;

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-black/60" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <aside role="dialog" aria-modal="true" aria-label={`${m.name} details`} className="h-full w-[min(480px,100vw)] overflow-y-auto border-l border-line bg-black/80 p-6 shadow-2xl">
        {/* header */}
        <div className="flex items-start gap-4">
          <TownHall level={m.townHallLevel} size={64} />
          <div className="min-w-0 flex-1">
            <h2 className="truncate font-display text-[30px] font-bold leading-tight text-white">{m.name}</h2>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <RoleChip role={m.role} />
              <span className="font-mono text-[11px] text-muted">{m.tag}</span>
            </div>
          </div>
          <button ref={closeRef} type="button" onClick={onClose} aria-label="Close details" className="rounded-md p-1.5 text-muted2 transition hover:bg-white/10 hover:text-white">
            <X size={18} />
          </button>
        </div>

        <div className="mt-5 grid grid-cols-3 gap-2">
          <Tile label="Donated" value={formatNumber(m.donations.totalDonated)} sub={sinceLabel ? `since ${sinceLabel}` : "total"} />
          <Tile label="Received" value={formatNumber(m.donations.totalReceived)} sub={sinceLabel ? `since ${sinceLabel}` : "total"} />
          <Tile label="This season" value={formatNumber(m.donations.seasonDonated)} sub="donated" />
          <Tile label="Trophies" value={formatNumber(m.trophies)} />
          <Tile label="Clan rank" value={m.clanRank ? `#${m.clanRank}` : "—"} />
          <Tile label="Town hall" value={m.townHallLevel} />
        </div>

        {/* ---- clan war ---- */}
        <Section title="Clan war" aside={<span className="text-[11px] text-muted">last 60 days</span>}>
          {!m.war ? (
            <p className="text-xs text-muted">
              {data.unavailable.includes("war") ? "War data is unavailable — the clan's war log is private." : data.war.warsCount === 0 ? "No finished wars saved yet. Wars are saved when they end." : "Not in any war that ended in the last 60 days."}
            </p>
          ) : (
            <>
              <p className="text-xs text-muted2">
                {m.war.warsPlayed} war{m.war.warsPlayed === 1 ? "" : "s"} · {m.war.attacksUsed}/{m.war.attacksAvailable} attacks used
                {m.war.missed > 0 && <span className="text-red-400"> · {m.war.missed} missed</span>}
              </p>
              <p className="mt-2 text-xs text-muted2">
                {m.war.stars}★ in total · {m.war.threeStars} three-star hit{m.war.threeStars === 1 ? "" : "s"}
                {m.war.avgStars !== null ? ` · ${m.war.avgStars.toFixed(2)}★ per attack` : ""}
                {m.war.avgDestruction !== null ? ` · ${m.war.avgDestruction}% average` : ""}
              </p>
            </>
          )}
        </Section>

        {/* ---- CWL ---- */}
        <Section title="Clan War League" aside={<span className="text-[11px] text-muted">last {data.cwl.seasonsCount || 10} seasons</span>}>
          {m.cwl.seasons.length === 0 ? (
            <p className="text-xs text-muted">No finished CWL seasons saved yet. Rounds are saved while a CWL is played.</p>
          ) : m.cwl.seasonsRegistered === 0 ? (
            <p className="text-xs text-muted">Not registered in any of the saved CWL seasons.</p>
          ) : (
            <>
              <SeasonStrip seasons={m.cwl.seasons} />
              <p className="mt-3 text-xs text-muted2">
                Played {m.cwl.seasonsPlayed} of {m.cwl.seasons.length} seasons · {m.cwl.attacksUsed}/{m.cwl.roundsPlayed} attacks · {m.cwl.stars}★
                {m.cwl.avgDestruction !== null ? ` · ${m.cwl.avgDestruction}% average` : ""}
                {m.cwl.missedAttacks > 0 && <span className="text-red-400"> · {m.cwl.missedAttacks} missed</span>}
              </p>
            </>
          )}
        </Section>

        {/* ---- capital ---- */}
        <Section title="Capital raids" aside={<span className="text-[11px] text-muted">last {data.raid.weekendsTracked || 10} weekends</span>}>
          {data.raid.weekendsTracked === 0 ? (
            <p className="text-xs text-muted">No finished raid weekends yet.</p>
          ) : (
            <>
              <WeekendStrip weekends={m.capital.weekends} />
              <p className="mt-3 text-xs text-muted2">
                Attacked in {m.capital.weekendsParticipated} of {m.capital.weekendsTracked} weekends · {m.capital.attacksUsed}/{m.capital.attackLimit} attacks ·{" "}
                <span className="font-semibold text-white">{formatNumber(m.capital.looted)}</span> gold
                {m.capital.missedAttacks > 0 && <span className="text-red-400"> · {m.capital.missedAttacks} missed</span>}
              </p>
            </>
          )}
        </Section>

        {/* ---- leader's notes ---- */}
        <Section title="Leader notes">
          <textarea
            value={note?.note ?? ""}
            onChange={(e) => onNote(m.tag, e.target.value)}
            rows={3}
            aria-label="Leader note"
            placeholder="Private note about this member — only leaders see this."
            className="w-full rounded-lg border border-line bg-panel px-3 py-2 text-sm text-white placeholder:text-muted focus:border-gold/50 focus:outline-none"
          />
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onToggleWatch(m.tag)}
              aria-pressed={Boolean(note?.watch)}
              className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${note?.watch ? "border-amber-500/50 bg-amber-500/10 text-amber-400" : "border-line text-muted2 hover:text-white"}`}
            >
              <Eye size={13} /> {note?.watch ? "On watch list" : "Add to watch list"}
            </button>
            <button
              type="button"
              onClick={() => onToggleBonus(m.tag)}
              aria-pressed={Boolean(note?.bonus)}
              className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${note?.bonus ? "border-gold/50 bg-gold/10 text-gold" : "border-line text-muted2 hover:text-white"}`}
            >
              <Medal size={13} /> {note?.bonus ? "CWL bonus holder" : "Mark as CWL bonus holder"}
            </button>
          </div>
        </Section>
      </aside>
    </div>
  );
}