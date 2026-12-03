// client/src/Features/Members/components/CapitalTab.tsx
import { Pill } from "../../Roles/components/ui";
import DataTable, { type Column } from "./DataTable";
import { Dash, Frac, MemberCell, WeekendStrip } from "./ui";
import { formatNumber } from "../format";
import type { Member } from "../types";

interface Props {
  rows: Member[];
  weekendsTracked: number;
  onOpen: (member: Member) => void;
}

/** The last 10 raid weekends that ended (the weekend happening now is not included). */
export default function CapitalTab({ rows, weekendsTracked, onOpen }: Props) {
  const columns: Column<Member>[] = [
    { id: "member", header: "Member", firstSort: "asc", sortValue: (m) => m.name.toLowerCase(), cell: (m) => <MemberCell member={m} /> },
    {
      id: "weekends",
      header: "Weekends (newest first)",
      sortValue: (m) => m.capital.weekendsParticipated,
      cell: (m) => <WeekendStrip weekends={m.capital.weekends} />,
    },
    {
      id: "participated",
      header: `Raided`,
      align: "right",
      sortValue: (m) => m.capital.weekendsParticipated,
      cell: (m) => (
        <span>
          <span className="font-semibold text-white">{m.capital.weekendsParticipated}</span>
          <span className="text-muted">/{weekendsTracked}</span>
        </span>
      ),
    },
    {
      id: "attacks",
      header: "Raid attacks",
      align: "right",
      sortValue: (m) => m.capital.missedAttacks,
      cell: (m) => (m.capital.attackLimit > 0 ? <Frac used={m.capital.attacksUsed} total={m.capital.attackLimit} final /> : <Dash />),
    },
    {
      id: "looted",
      header: "Gold looted",
      align: "right",
      sortValue: (m) => m.capital.looted,
      cell: (m) => <span className="font-semibold text-gold">{formatNumber(m.capital.looted)}</span>,
    },
    {
      id: "avg",
      header: "Per attack",
      align: "right",
      sortValue: (m) => (m.capital.attacksUsed ? m.capital.looted / m.capital.attacksUsed : -1),
      cell: (m) => (m.capital.attacksUsed ? <span className="text-muted2">{formatNumber(Math.round(m.capital.looted / m.capital.attacksUsed))}</span> : <Dash />),
    },
    {
      id: "status",
      header: "Status",
      align: "right",
      sortValue: (m) => m.capital.missedAttacks,
      cell: (m) => {
        if (m.capital.attackLimit === 0) return <Pill tone="muted">NOT LISTED</Pill>;
        return m.capital.missedAttacks === 0 ? <Pill tone="green">ALL USED</Pill> : <Pill tone="red">MISSED {m.capital.missedAttacks}</Pill>;
      },
    },
  ];

  return (
    <DataTable
      rows={rows}
      columns={columns}
      rowKey={(m) => m.tag}
      defaultSort={{ id: "looted", dir: "desc" }}
      minWidth={1000}
      onOpen={onOpen}
      openLabel={(m) => `Open ${m.name}`}
    />
  );
}