// client/src/Features/Settings/components/ProfileSection.tsx
import { useState } from "react";
import { RefreshCw, ShieldCheck } from "lucide-react";
import { useAuth } from "../../../lib/AuthProvider";
import { useClanData } from "../../../lib/ClanDataProvider";
import ClanTagForm from "../../ClanWars/components/ClanTagForm";
import ClanEmblem from "../../Home/components/ClanEmblem";
import { useLayoutContext } from "../../Layout/useLayoutContext";
import { Chip, SectionCard, ghostButton } from "./ui";

const ROLE_LABEL = { leader: "Leader", coLeader: "Co-leader" } as const;

/** The connected clan (name, level, tag and its real badge, all from Clash of Clans) and who you are in it. */
export default function ProfileSection() {
  const { user } = useAuth();
  const { showToast } = useLayoutContext();
  const { clanTag, overview, loading, refreshing, error, updatedAt, refresh } = useClanData();

  // ---- clan (connect / change): ownership is verified with the person's in-game API token
  const [changing, setChanging] = useState(false);
  const showTagForm = clanTag === null || changing;

  function clanSaved() {
    showToast(changing ? "Clan changed" : "Clan connected");
    setChanging(false);
  }

  const clan = overview?.clan ?? null;
  const membership = user?.clans[0] ?? null;
  const updated = updatedAt?.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

  return (
    <SectionCard
      id="profile"
      eyebrow="IDENTITY"
      title="Clan profile"
      description="Your clan's name, level, tag and badge come straight from Clash of Clans. The name the app calls you is your in-game name, confirmed when you connected the clan."
    >
      <div className="rounded-xl border border-line bg-panel p-5">
        {showTagForm ? (
          <ClanTagForm initial={clanTag ?? ""} onSave={clanSaved} onCancel={changing ? () => setChanging(false) : undefined} />
        ) : (
          <div className="flex flex-wrap items-center gap-5">
            <ClanEmblem size={60} />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="truncate font-display text-2xl font-bold leading-tight text-white">{clan?.name ?? (loading ? "Loading…" : "Clan unavailable")}</span>
                {clan ? <Chip tone="green">LIVE</Chip> : loading ? <Chip tone="amber">LOADING</Chip> : <Chip tone="red">ERROR</Chip>}
              </div>
              <div className="mt-0.5 text-xs text-muted">
                {clan ? `Level ${clan.level ?? "?"} · ${clan.tag} · ${clan.memberCount} members${clan.warLeague ? ` · ${clan.warLeague}` : ""}` : (error?.message ?? clanTag)}
              </div>
              {clan?.description && <p className="mt-2 max-w-xl text-xs text-muted2">{clan.description}</p>}
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={refresh} disabled={loading || refreshing} title={updated ? `Updated ${updated}` : "Refresh"} className={`${ghostButton} flex items-center gap-2`}>
                <RefreshCw size={14} className={loading || refreshing ? "animate-spin" : ""} />
                {updated ?? "Refresh"}
              </button>
              <button type="button" onClick={() => setChanging(true)} className={ghostButton}>
                Change clan
              </button>
            </div>
          </div>
        )}
      </div>

      {membership && !showTagForm && (
        <div className="mt-4 flex flex-wrap items-center gap-3 rounded-xl border border-line bg-panel px-5 py-4">
          <ShieldCheck size={20} className="shrink-0 text-gold" />
          <div className="min-w-0 flex-1">
            <div className="text-sm font-semibold text-white">
              {membership.playerName} <span className="font-mono text-[11px] font-normal text-muted">{membership.playerTag}</span>
            </div>
            <div className="text-xs text-muted">Verified {ROLE_LABEL[membership.role]} of {membership.clanName}. This is the name the app calls you.</div>
          </div>
          <Chip tone="green">VERIFIED</Chip>
        </div>
      )}
    </SectionCard>
  );
}