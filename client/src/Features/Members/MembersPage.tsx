// client/src/Features/Members/MembersPage.tsx
import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Eye, Landmark, Layers, RefreshCw, Search, ShieldAlert, ShieldCheck, Swords, type LucideIcon } from "lucide-react";
import { useClanData } from "../../lib/ClanDataProvider";
import ClanTagForm from "../ClanWars/components/ClanTagForm";
import StatCard from "../Home/components/Statcard";
import { ROLE_META, ROLE_ORDER } from "../Roles/components/ui";
import CapitalTab from "./components/CapitalTab";
import ClanWarTab from "./components/ClanwarTab";
import CwlTab from "./components/Cwltab";
import MemberDetail from "./components/MemberDetail";
import OtherTab from "./components/Othertab";
import { useMemberNotes } from "./hooks/useMemberNotes";
import { useMembers } from "./hooks/useMembers";
import { buildSummary } from "./summary";
import type { Member, Role, TabId } from "./types";

const TABS: { id: TabId; label: string; icon: LucideIcon }[] = [
  { id: "war", label: "Clan War", icon: Swords },
  { id: "cwl", label: "CWL", icon: ShieldCheck },
  { id: "capital", label: "Capital District", icon: Landmark },
  { id: "other", label: "Donations", icon: Layers },
];

const parseTab = (v: string | null): TabId => (TABS.some((t) => t.id === v) ? (v as TabId) : "war");

function Skeleton() {
  const bar = "animate-pulse rounded-xl bg-white/5";
  return (
    <div aria-hidden className="mt-6 space-y-5">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className={`${bar} h-[110px]`} />
        ))}
      </div>
      <div className={`${bar} h-[420px]`} />
    </div>
  );
}

export default function MembersPage() {
  const [params, setParams] = useSearchParams();
  const tab = parseTab(params.get("tab"));

  const { setClanTag } = useClanData();
  const { clanTag, data, loading, refreshing, error, updatedAt, refresh } = useMembers();
  const { notes, setNote, toggleWatch, toggleBonus } = useMemberNotes();

  const [query, setQuery] = useState("");
  const [role, setRole] = useState<Role | "all">("all");
  const [flaggedOnly, setFlaggedOnly] = useState(false);
  const [selectedTag, setSelectedTag] = useState<string | null>(null);

  const members = data?.members ?? [];
  const watchCount = members.filter((m) => notes[m.tag]?.watch).length;
  const bonusCount = members.filter((m) => notes[m.tag]?.bonus).length;

  function isFlagged(m: Member): boolean {
    switch (tab) {
      case "war":
        return (m.war?.missed ?? 0) > 0;
      case "cwl":
        return m.cwl.missedAttacks > 0;
      case "capital":
        return m.capital.missedAttacks > 0;
      case "other":
        return Boolean(notes[m.tag]?.watch);
    }
  }

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return members.filter((m) => (role === "all" || m.role === role) && (!q || m.name.toLowerCase().includes(q) || m.tag.toLowerCase().includes(q)) && (!flaggedOnly || isFlagged(m)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [members, query, role, flaggedOnly, tab, notes]);

  const summary = useMemo(
    () =>
      buildSummary(tab, members, { data, watchCount, bonusCount }),
    [tab, members, data, watchCount, bonusCount]
  );

  const updated = updatedAt?.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  const selected = selectedTag ? (members.find((m) => m.tag === selectedTag) ?? null) : null;

  const header = (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <div className="text-[11px] font-semibold tracking-[0.16em] text-gold-dim">ROSTER</div>
        <h1 className="mt-5 font-display text-[40px] font-bold leading-none text-white">Members</h1>
        <p className="mt-3 text-sm text-muted">Everything about each member, from wars to capital raids.</p>
      </div>
      {clanTag !== null && (
        <button
          type="button"
          onClick={refresh}
          disabled={loading || refreshing}
          aria-label="Refresh members"
          title={updated ? `Updated ${updated}` : "Refresh"}
          className="mb-1 flex items-center gap-2 rounded-lg border border-line bg-card px-4 py-2.5 text-xs text-muted2 hover:text-white disabled:opacity-60"
        >
          <RefreshCw size={13} className={loading || refreshing ? "animate-spin" : ""} />
          {updated ? `Live · ${updated}` : "Refresh"}
        </button>
      )}
    </div>
  );

  if (clanTag === null) {
    return (
      <div className="px-12 pb-10 pt-10">
        {header}
        <div className="mt-9">
          <ClanTagForm onSave={setClanTag} />
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="px-12 pb-10 pt-10">
        {header}
        {loading ? (
          <Skeleton />
        ) : (
          <div role="alert" className="mt-9 rounded-xl border border-red-900/60 bg-red-950/30 px-6 py-8 text-sm text-red-200">
            <p>{error?.message ?? "Couldn't load the members."}</p>
            {error?.status === 404 && <p className="mt-1 text-red-200/70">Check your clan in Settings → Clan profile.</p>}
            <button type="button" onClick={refresh} className="mt-4 rounded-lg border border-red-800/70 px-3 py-1.5 text-xs font-bold text-red-100 hover:bg-red-900/40">
              Try again
            </button>
          </div>
        )}
      </div>
    );
  }

  // ---- the line under the tabs: what the table is covering
  const day = (iso: string | null): string => (iso ? new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" }) : "?");
  let status: string;
  if (tab === "war") {
    status = data.unavailable.includes("war")
      ? "War data is unavailable — the clan's war log is private, so wars can't be saved."
      : data.war.warsCount > 0
        ? `${data.war.warsCount} war${data.war.warsCount === 1 ? "" : "s"} that ended in the last 60 days. The war happening now isn't included.`
        : "No finished wars saved yet. The game doesn't keep war history, so wars are saved as they end and this fills in over time.";
  } else if (tab === "cwl") {
    status =
      data.cwl.seasonsCount > 0
        ? `Last ${data.cwl.seasonsCount} finished CWL season${data.cwl.seasonsCount === 1 ? "" : "s"} (${data.cwl.seasons.join(", ")}). The CWL happening now isn't included.`
        : "No finished CWL seasons saved yet. Rounds are saved while a CWL is played, so this fills in after your next CWL ends.";
  } else if (tab === "capital") {
    const newest = data.raid.weekends[0];
    const oldest = data.raid.weekends[data.raid.weekends.length - 1];
    status = data.raid.weekendsTracked > 0 ? `Last ${data.raid.weekendsTracked} raid weekends that ended (${day(oldest?.startTime ?? null)} – ${day(newest?.endTime ?? null)}). The weekend happening now isn't included.` : "No finished raid weekends yet.";
  } else {
    status = data.donationsSince
      ? `Donation totals cover everything saved since ${new Date(data.donationsSince).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}, when this site started tracking the clan. The game itself only shows the current season. Notes and the watch list are saved to your account.`
      : "Donation totals start building from the day the clan is connected. Notes and the watch list are saved to your account.";
  }

  const flagLabel = tab === "other" ? "Watch list only" : "Missed attacks only";

  return (
    <div className="px-12 pb-10 pt-10">
      {header}

      {error && (
        <p role="alert" className="mt-5 text-xs font-semibold text-amber-400">
          Couldn't refresh just now — showing the last data we got.
        </p>
      )}

      <div role="tablist" aria-label="Member data" className="mt-9 flex gap-1 overflow-x-auto border-b border-line">
        {TABS.map(({ id, label, icon: Icon }) => {
          const active = tab === id;
          return (
            <button
              key={id}
              role="tab"
              aria-selected={active}
              onClick={() => {
                setParams({ tab: id }, { replace: true });
                setFlaggedOnly(false);
              }}
              className={`-mb-px flex shrink-0 items-center gap-2 border-b-2 px-5 py-3 text-sm font-medium transition ${active ? "border-gold text-gold" : "border-transparent text-muted2 hover:text-white"}`}
            >
              <Icon size={16} strokeWidth={1.6} />
              {label}
            </button>
          );
        })}
      </div>

      <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        {summary.map((s) => (
          <StatCard key={s.label} {...s} />
        ))}
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <label className="flex h-[42px] min-w-[240px] flex-1 items-center gap-3 rounded-lg border border-line bg-card px-4 text-muted focus-within:border-gold/50 sm:max-w-[360px]">
          <Search size={16} />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by name or tag…"
            aria-label="Search members"
            className="flex-1 bg-transparent text-sm text-white placeholder:text-muted focus:outline-none"
          />
        </label>
        <select
          value={role}
          onChange={(e) => setRole(e.target.value as Role | "all")}
          aria-label="Filter by role"
          className="h-[42px] rounded-lg border border-line bg-card px-3 text-sm text-white focus:border-gold/50 focus:outline-none"
        >
          <option value="all">All roles</option>
          {ROLE_ORDER.map((r) => (
            <option key={r} value={r}>
              {ROLE_META[r].title}
            </option>
          ))}
        </select>
        <button
          type="button"
          aria-pressed={flaggedOnly}
          onClick={() => setFlaggedOnly((v) => !v)}
          className={`flex h-[42px] items-center gap-2 rounded-lg border px-4 text-sm font-medium transition ${flaggedOnly ? "border-red-500/50 bg-red-500/10 text-red-400" : "border-line bg-card text-muted2 hover:text-white"}`}
        >
          {tab === "other" ? <Eye size={15} /> : <ShieldAlert size={15} />}
          {flagLabel}
        </button>
        <span className="ml-auto text-xs text-muted">
          Showing {rows.length} of {members.length}
        </span>
      </div>

      <p className="mb-3 mt-5 text-xs text-muted2">{status}</p>

      {tab === "war" && <ClanWarTab rows={rows} onOpen={(m) => setSelectedTag(m.tag)} />}
      {tab === "cwl" && <CwlTab rows={rows} isBonus={(tag) => Boolean(notes[tag]?.bonus)} onOpen={(m) => setSelectedTag(m.tag)} />}
      {tab === "capital" && <CapitalTab rows={rows} weekendsTracked={data.raid.weekendsTracked} onOpen={(m) => setSelectedTag(m.tag)} />}
      {tab === "other" && <OtherTab rows={rows} notes={notes} onOpen={(m) => setSelectedTag(m.tag)} />}

      {selected && (
        <MemberDetail
          key={selected.tag}
          member={selected}
          data={data}
          note={notes[selected.tag]}
          onNote={setNote}
          onToggleWatch={toggleWatch}
          onToggleBonus={toggleBonus}
          onClose={() => setSelectedTag(null)}
        />
      )}
    </div>
  );
}