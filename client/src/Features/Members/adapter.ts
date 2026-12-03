// client/src/Features/Members/adapter.ts
import type { ApiMembersReport } from "../../lib/clashApi";
import type { CapitalStats, CwlSeasonStats, CwlStats, Member, MembersData, RaidWeekendStat, WarStats } from "./types";

const sum = (xs: number[]): number => xs.reduce((a, b) => a + b, 0);
const avg = (xs: number[], digits = 0): number | null => {
  if (xs.length === 0) return null;
  const f = 10 ** digits;
  return Math.round((sum(xs) / xs.length) * f) / f;
};

/** Backend response -> the `Member` rows the Members page draws. Everything here is finished: nothing still running. */
export function adaptMembers(api: ApiMembersReport): MembersData {
  const members: Member[] = api.members.map((m) => {
    // ---- clan wars that ended in the last 60 days
    const inWars = api.wars
      .map((w) => ({ w, entry: w.members.find((x) => x.tag === m.tag) }))
      .filter((x): x is { w: (typeof api.wars)[number]; entry: NonNullable<typeof x.entry> } => x.entry !== undefined);
    const warAttacks = inWars.flatMap((x) => x.entry.attacks);
    const available = sum(inWars.map((x) => x.w.attacksPerMember));
    const war: WarStats | null =
      inWars.length === 0
        ? null
        : {
            warsPlayed: inWars.length,
            attacksUsed: warAttacks.length,
            attacksAvailable: available,
            missed: Math.max(0, available - warAttacks.length),
            stars: sum(warAttacks.map((a) => a.stars)),
            threeStars: warAttacks.filter((a) => a.stars === 3).length,
            avgStars: avg(warAttacks.map((a) => a.stars), 2),
            avgDestruction: avg(warAttacks.map((a) => a.destructionPercentage)),
          };

    // ---- the last 10 CWL seasons that are over
    const seasons: CwlSeasonStats[] = api.cwlSeasons.map((s) => {
      const played = s.rounds.map((r) => r.members.find((x) => x.tag === m.tag)).filter((e): e is NonNullable<typeof e> => e !== undefined);
      const attacks = played.flatMap((e) => e.attacks);
      return {
        season: s.season,
        roundsPlayed: played.length,
        attacksUsed: attacks.length,
        missed: Math.max(0, played.length - attacks.length),
        stars: sum(attacks.map((a) => a.stars)),
        registered: s.registered.includes(m.tag) || played.length > 0,
      };
    });
    const allCwlAttacks = api.cwlSeasons.flatMap((s) => s.rounds.flatMap((r) => r.members.find((x) => x.tag === m.tag)?.attacks ?? []));
    const cwl: CwlStats = {
      seasons,
      seasonsRegistered: seasons.filter((s) => s.registered).length,
      seasonsPlayed: seasons.filter((s) => s.roundsPlayed > 0).length,
      roundsPlayed: sum(seasons.map((s) => s.roundsPlayed)),
      attacksUsed: sum(seasons.map((s) => s.attacksUsed)),
      missedAttacks: sum(seasons.map((s) => s.missed)),
      stars: sum(seasons.map((s) => s.stars)),
      avgStars: avg(allCwlAttacks.map((a) => a.stars), 2),
      avgDestruction: avg(allCwlAttacks.map((a) => a.destructionPercentage)),
    };

    // ---- the last 10 raid weekends that ended
    const weekends: (RaidWeekendStat | null)[] = api.raids.map((r) => {
      const e = r.members.find((x) => x.tag === m.tag);
      return e ? { startTime: r.startTime, endTime: r.endTime, attacksUsed: e.attacks, attackLimit: e.attackLimit, looted: e.looted } : null;
    });
    const listed = weekends.filter((w): w is RaidWeekendStat => w !== null);
    const capital: CapitalStats = {
      weekends,
      weekendsTracked: api.raids.length,
      weekendsParticipated: listed.filter((w) => w.attacksUsed > 0).length,
      attacksUsed: sum(listed.map((w) => w.attacksUsed)),
      attackLimit: sum(listed.map((w) => w.attackLimit)),
      missedAttacks: sum(listed.map((w) => Math.max(0, w.attackLimit - w.attacksUsed))),
      looted: sum(listed.map((w) => w.looted)),
    };

    return {
      tag: m.tag,
      name: m.name,
      role: m.role === "elder" ? "admin" : m.role,
      townHallLevel: m.townHallLevel ?? 1,
      trophies: m.trophies ?? 0,
      clanRank: m.clanRank,
      donations: {
        seasonDonated: m.donations,
        seasonReceived: m.donationsReceived,
        totalDonated: m.donationTotal.donated,
        totalReceived: m.donationTotal.received,
      },
      war,
      cwl,
      capital,
    };
  });

  return {
    members,
    war: { warsCount: api.wars.length, wars: api.wars.map((w) => ({ endTime: w.endTime, opponent: w.opponent.name })) },
    cwl: { seasonsCount: api.cwlSeasons.length, seasons: api.cwlSeasons.map((s) => s.season) },
    raid: { weekendsTracked: api.raids.length, weekends: api.raids.map((r) => ({ startTime: r.startTime, endTime: r.endTime })) },
    donationsSince: api.tracking.donationsSince,
    unavailable: api.unavailable,
  };
}