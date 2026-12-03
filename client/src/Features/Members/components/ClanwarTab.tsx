// client/src/Features/Members/components/ClanwarTab.tsx
import { Star } from "lucide-react";
import { Pill } from "../../Roles/components/ui";
import DataTable, { type Column } from "./DataTable";
import { Dash, Frac, MemberCell } from "./ui";
import type { Member } from "../types";

interface Props {
  rows: Member[];
  onOpen: (member: Member) => void;
}

/** Clan wars that ended in the last 60 days (the war happening now is not included). */
export default function ClanWarTab({ rows, onOpen }: Props) {
  const columns: Column<Member>[] = [
    { id: "member", header: "Member", firstSort: "asc", sortValue: (m) => m.name.toLowerCase(), cell: (m) => <MemberCell member={m} /> },
    {
      id: "wars",
      header: "Wars",
      align: "right",
      sortValue: (m) => m.war?.warsPlayed ?? -1,
      cell: (m) => (m.war ? <span className="font-semibold text-white">{m.war.warsPlayed}</span> : <Dash />),
    },
    {
      id: "attacks",
      header: "Attacks",
      align: "right",
      sortValue: (m) => m.war?.missed ?? -1,
      cell: (m) => (m.war ? <Frac used={m.war.attacksUsed} total={m.war.attacksAvailable} final /> : <Dash />),
    },
    {
      id: "stars",
      header: "Stars",
      align: "right",
      sortValue: (m) => m.war?.stars ?? -1,
      cell: (m) =>
        m.war ? (
          <span className="inline-flex items-center gap-1 font-semibold text-white">
            <Star size={12} className="fill-gold text-gold" />
            {m.war.stars}
          </span>
        ) : (
          <Dash />
        ),
    },
    { id: "three", header: "3★ hits", align: "right", sortValue: (m) => m.war?.threeStars ?? -1, cell: (m) => (m.war ? <span className="text-white">{m.war.threeStars}</span> : <Dash />) },
    { id: "avgStars", header: "Avg ★", align: "right", sortValue: (m) => m.war?.avgStars ?? -1, cell: (m) => (m.war?.avgStars != null ? <span className="text-muted2">{m.war.avgStars.toFixed(2)}</span> : <Dash />) },
    { id: "dest", header: "Avg dest.", align: "right", sortValue: (m) => m.war?.avgDestruction ?? -1, cell: (m) => (m.war?.avgDestruction != null ? <span className="text-muted2">{m.war.avgDestruction}%</span> : <Dash />) },
    {
      id: "status",
      header: "Status",
      align: "right",
      sortValue: (m) => m.war?.missed ?? -1,
      cell: (m) => {
        if (!m.war) return <Pill tone="muted">NOT IN A WAR</Pill>;
        return m.war.missed === 0 ? <Pill tone="green">ALL USED</Pill> : <Pill tone="red">MISSED {m.war.missed}</Pill>;
      },
    },
  ];

  return (
    <DataTable
      rows={rows}
      columns={columns}
      rowKey={(m) => m.tag}
      defaultSort={{ id: "stars", dir: "desc" }}
      minWidth={950}
      onOpen={onOpen}
      openLabel={(m) => `Open ${m.name}`}
    />
  );
}