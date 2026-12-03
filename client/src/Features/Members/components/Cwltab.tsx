// client/src/Features/Members/components/Cwltab.tsx
import { Medal, Star } from "lucide-react";
import DataTable, { type Column } from "./DataTable";
import { Dash, Frac, MemberCell, SeasonStrip } from "./ui";
import type { Member } from "../types";

interface Props {
  rows: Member[];
  isBonus: (tag: string) => boolean;
  onOpen: (member: Member) => void;
}

/** The last 10 Clan War League seasons that are over (the one being played now is not included). */
export default function CwlTab({ rows, isBonus, onOpen }: Props) {
  const columns: Column<Member>[] = [
    { id: "member", header: "Member", firstSort: "asc", sortValue: (m) => m.name.toLowerCase(), cell: (m) => <MemberCell member={m} /> },
    {
      id: "seasons",
      header: "Seasons (newest first)",
      sortValue: (m) => m.cwl.seasonsPlayed,
      cell: (m) => (m.cwl.seasonsRegistered > 0 ? <SeasonStrip seasons={m.cwl.seasons} /> : <Dash />),
    },
    {
      id: "played",
      header: "Played",
      align: "right",
      sortValue: (m) => m.cwl.seasonsPlayed,
      cell: (m) => (
        <span>
          <span className="font-semibold text-white">{m.cwl.seasonsPlayed}</span>
          <span className="text-muted">/{m.cwl.seasons.length}</span>
        </span>
      ),
    },
    {
      id: "attacks",
      header: "Attacks",
      align: "right",
      sortValue: (m) => m.cwl.missedAttacks,
      cell: (m) => (m.cwl.roundsPlayed > 0 ? <Frac used={m.cwl.attacksUsed} total={m.cwl.roundsPlayed} final /> : <Dash />),
    },
    {
      id: "stars",
      header: "Stars",
      align: "right",
      sortValue: (m) => m.cwl.stars,
      cell: (m) =>
        m.cwl.roundsPlayed > 0 ? (
          <span className="inline-flex items-center gap-1 font-semibold text-white">
            <Star size={12} className="fill-gold text-gold" />
            {m.cwl.stars}
          </span>
        ) : (
          <Dash />
        ),
    },
    { id: "avg", header: "Avg ★", align: "right", sortValue: (m) => m.cwl.avgStars ?? -1, cell: (m) => (m.cwl.avgStars != null ? <span className="text-muted2">{m.cwl.avgStars.toFixed(2)}</span> : <Dash />) },
    { id: "dest", header: "Avg dest.", align: "right", sortValue: (m) => m.cwl.avgDestruction ?? -1, cell: (m) => (m.cwl.avgDestruction != null ? <span className="text-muted2">{m.cwl.avgDestruction}%</span> : <Dash />) },
    {
      id: "bonus",
      header: "Bonus",
      align: "center",
      sortValue: (m) => (isBonus(m.tag) ? 1 : 0),
      cell: (m) =>
        isBonus(m.tag) ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-gold/15 px-2 py-0.5 text-[10px] font-bold text-gold ring-1 ring-gold/30">
            <Medal size={11} /> HOLDER
          </span>
        ) : (
          <Dash />
        ),
    },
  ];

  return (
    <DataTable
      rows={rows}
      columns={columns}
      rowKey={(m) => m.tag}
      defaultSort={{ id: "stars", dir: "desc" }}
      minWidth={1000}
      onOpen={onOpen}
      openLabel={(m) => `Open ${m.name}`}
      emptyText="No members match your filters."
    />
  );
}