// client/src/Features/Members/components/Othertab.tsx
import { Eye } from "lucide-react";
import DataTable, { type Column } from "./DataTable";
import { Dash, MemberCell } from "./ui";
import { formatNumber } from "../format";
import type { MemberNote } from "../hooks/useMemberNotes";
import type { Member } from "../types";

interface Props {
  rows: Member[];
  notes: Record<string, MemberNote>;
  onOpen: (member: Member) => void;
}

/** Donations (everything saved since the clan was connected), trophies and the leader's notes. */
export default function OtherTab({ rows, notes, onOpen }: Props) {
  const columns: Column<Member>[] = [
    { id: "member", header: "Member", firstSort: "asc", sortValue: (m) => m.name.toLowerCase(), cell: (m) => <MemberCell member={m} /> },
    { id: "given", header: "Donated (total)", align: "right", sortValue: (m) => m.donations.totalDonated, cell: (m) => <span className="font-semibold text-white">{formatNumber(m.donations.totalDonated)}</span> },
    { id: "received", header: "Received (total)", align: "right", sortValue: (m) => m.donations.totalReceived, cell: (m) => <span className="text-muted2">{formatNumber(m.donations.totalReceived)}</span> },
    { id: "season", header: "This season", align: "right", sortValue: (m) => m.donations.seasonDonated, cell: (m) => <span className="text-white">{formatNumber(m.donations.seasonDonated)}</span> },
    { id: "trophies", header: "Trophies", align: "right", sortValue: (m) => m.trophies, cell: (m) => <span className="text-white">{formatNumber(m.trophies)}</span> },
    { id: "rank", header: "Clan rank", align: "right", firstSort: "asc", sortValue: (m) => m.clanRank ?? 999, cell: (m) => (m.clanRank ? <span className="text-muted2">#{m.clanRank}</span> : <Dash />) },
    {
      id: "flag",
      header: "Notes",
      align: "center",
      sortValue: (m) => (notes[m.tag]?.watch ? 2 : 0) + (notes[m.tag]?.note ? 1 : 0),
      cell: (m) => {
        const n = notes[m.tag];
        return (
          <span className="inline-flex items-center gap-1.5 text-[11px]">
            {n?.watch && <Eye size={13} className="text-amber-400" aria-label="On watch list" />}
            {n?.note ? <span className="text-muted2">note</span> : !n?.watch && <span className="text-muted/70">—</span>}
          </span>
        );
      },
    },
  ];

  return (
    <DataTable
      rows={rows}
      columns={columns}
      rowKey={(m) => m.tag}
      defaultSort={{ id: "given", dir: "desc" }}
      minWidth={850}
      onOpen={onOpen}
      openLabel={(m) => `Open ${m.name}`}
    />
  );
}