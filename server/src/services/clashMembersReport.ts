// server/src/services/clashMembersReport.ts
import type { RawClan, RawRaidSeason } from "../types/clash";
import type { DonationTotals } from "./clanHistory";
import { mapMember, mapRaidSeason } from "./clashMappers";

interface SavedAttack {
  stars?: number | null;
  destructionPercentage?: number | null;
}
interface SavedMember {
  tag?: string | null;
  attacks?: SavedAttack[];
}
/** A finished war / CWL round as saved by services/clanHistory.ts. */
export interface SavedWar {
  key: string;
  season?: string | null;
  round?: number | null;
  opponentName?: string | null;
  opponentTag?: string | null;
  teamSize: number;
  attacksPerMember: number;
  endTime: Date;
  registered?: string[];
  members: SavedMember[];
}

export interface MembersReportInput {
  clan: RawClan;
  /** Finished regular wars of the last 60 days, newest first. */
  wars: SavedWar[];
  /** The last 10 CWL seasons that are over, newest first. */
  cwlSeasons: { season: string; rounds: SavedWar[] }[];
  /** Capital raid weekends, newest first (the one still running is dropped here). */
  raids: RawRaidSeason[];
  donations: DonationTotals;
  unavailable: string[];
}

const attacksOf = (m: SavedMember) => (m.attacks ?? []).map((a) => ({ stars: a.stars ?? 0, destructionPercentage: a.destructionPercentage ?? 0 }));

/**
 * Everything the Members page needs in one response, ALL of it finished (nothing that is still running):
 *  - the roster with donations (this season, and the total since the server started tracking),
 *  - every regular war that ended in the last 60 days,
 *  - the last 10 Clan War League seasons that are over,
 *  - the last 10 capital raid weekends that ended.
 * The game itself only shows what is happening now, so wars, CWL rounds and donations are saved by the
 * server as they finish (see services/clanHistory.ts) — history builds up from the day the clan is connected.
 */
export function buildMembersReport(input: MembersReportInput) {
  const { clan } = input;

  const members = (clan.memberList ?? []).map((raw) => {
    const m = mapMember(raw);
    const total = input.donations.byTag.get(m.tag);
    return {
      tag: m.tag,
      name: m.name,
      role: m.role,
      townHallLevel: m.townHallLevel,
      trophies: m.trophies,
      clanRank: m.clanRank,
      donations: m.donations,
      donationsReceived: m.donationsReceived,
      /** Since the server started tracking this clan. Never lower than this season's numbers. */
      donationTotal: { donated: Math.max(total?.donated ?? 0, m.donations), received: Math.max(total?.received ?? 0, m.donationsReceived) },
    };
  });

  const wars = input.wars.map((w) => ({
    key: w.key,
    endTime: w.endTime.toISOString(),
    opponent: { name: w.opponentName ?? null, tag: w.opponentTag ?? null },
    teamSize: w.teamSize,
    attacksPerMember: w.attacksPerMember,
    members: w.members.map((m) => ({ tag: m.tag ?? "", attacks: attacksOf(m) })),
  }));

  const cwlSeasons = input.cwlSeasons.map(({ season, rounds }) => ({
    season,
    /** Rounds the server saved for this season (7 for a complete one). */
    roundsSaved: rounds.length,
    registered: [...new Set(rounds.flatMap((r) => r.registered ?? []))],
    rounds: rounds.map((r) => ({
      round: r.round ?? 0,
      endTime: r.endTime.toISOString(),
      opponent: r.opponentName ?? null,
      members: r.members.map((m) => ({ tag: m.tag ?? "", attacks: attacksOf(m) })),
    })),
  }));

  const raids = input.raids
    .filter((r) => r.state === "ended")
    .slice(0, 10)
    .map((r) => {
      const s = mapRaidSeason(r);
      return { state: s.state, startTime: s.startTime, endTime: s.endTime, totalLoot: s.totalLoot, members: s.members };
    });

  return {
    clanTag: clan.tag,
    fetchedAt: new Date().toISOString(),
    members,
    wars,
    cwlSeasons,
    raids,
    tracking: { donationsSince: input.donations.since },
    unavailable: input.unavailable,
  };
}