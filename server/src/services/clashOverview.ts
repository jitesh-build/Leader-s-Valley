// server/src/services/clashOverview.ts
import type { RawClan, RawGoldPass, RawLeagueGroup, RawRaidSeason, RawWar } from "../types/clash";
import { mapClanSummary, mapGoldPass, mapLeagueGroup, mapMember, mapWar, parseCocTime } from "./clashMappers";
import type { MappedWar } from "./clashMappers";

export interface OverviewInput {
  clan: RawClan;
  /** Newest capital raid weekend, if the clan has one. */
  raid: RawRaidSeason | null;
  /** The regular clan war (may be { state: "notInWar" }). */
  war: RawWar | null;
  /** The CWL group, plus our war in its newest round (null if not found). */
  cwl: { group: RawLeagueGroup; ourWar: RawWar | null } | null;
  goldPass: RawGoldPass | null;
  /** Sections that could not be loaded (shown to the user instead of failing the whole page). */
  unavailable: string[];
}

const pct = (part: number, whole: number): number | null => (whole > 0 ? Math.round((part / whole) * 100) : null);

function side(s: MappedWar["clan"]) {
  return {
    tag: s.tag,
    name: s.name,
    badge: s.badge,
    stars: s.stars,
    attacks: s.attacks,
    destructionPercentage: s.destructionPercentage,
  };
}

function warBlock(raw: RawWar, ourTag: string, kind: "war" | "cwl", round: number | null) {
  const w = mapWar(raw, ourTag);
  if (!("clan" in w)) return null;
  return {
    kind,
    round,
    state: w.state,
    teamSize: w.teamSize ?? Math.max(w.clan.members.length, w.opponent.members.length),
    attacksPerMember: w.attacksPerMember ?? (kind === "cwl" ? 1 : 2),
    preparationStartTime: w.preparationStartTime,
    startTime: w.startTime,
    endTime: w.endTime,
    us: side(w.clan),
    them: side(w.opponent),
  };
}

/** Everything the Home page and the sidebar show, computed once on the server. */
export function buildOverview(input: OverviewInput) {
  const { clan, raid, goldPass } = input;
  const members = (clan.memberList ?? []).map(mapMember);
  const total = members.length;

  const townHalls = members.map((m) => m.townHallLevel).filter((n): n is number => n !== null);
  const averageTownHall = townHalls.length > 0 ? Math.round((townHalls.reduce((a, b) => a + b, 0) / townHalls.length) * 10) / 10 : null;
  const donating = members.filter((m) => m.donations > 0).length;

  // --- war: the regular war if there is one, otherwise our war in the newest CWL round
  const regular = input.war ? warBlock(input.war, clan.tag, "war", null) : null;
  let cwl: { state: string | null; season: string | null; round: number | null; roundsStarted: number } | null = null;
  let war = regular;
  let cwlWar: ReturnType<typeof warBlock> = null;
  if (input.cwl) {
    const group = mapLeagueGroup(input.cwl.group, clan.tag);
    const started = group.rounds.filter((r) => r.started);
    const latest = started[started.length - 1];
    cwl = { state: group.state, season: group.season, round: latest?.round ?? null, roundsStarted: started.length };
    if (input.cwl.ourWar) cwlWar = warBlock(input.cwl.ourWar, clan.tag, "cwl", latest?.round ?? null);
    if (!war && cwlWar) war = cwlWar;
  }

  // --- capital raid weekend
  const raidMembers = raid?.members ?? [];
  const raidUsed = raidMembers.reduce((s, m) => s + (m.attacks ?? 0), 0);
  const raidLimit = raidMembers.reduce((s, m) => s + (m.attackLimit ?? 0) + (m.bonusAttackLimit ?? 0), 0);

  // --- clan health: every measure the game gives us enough data for. The site lets the leader choose
  // which of them count (Home -> Clan health -> ⋯); the app averages the chosen ones into the score.
  const warMax = war ? war.teamSize * war.attacksPerMember : 0;
  const warCounts = war !== null && (war.state === "inWar" || war.state === "warEnded");
  const cwlMax = cwlWar ? cwlWar.teamSize * cwlWar.attacksPerMember : 0;
  const cwlCounts = cwlWar !== null && (cwlWar.state === "inWar" || cwlWar.state === "warEnded");

  const fairDonors = members.filter((m) => m.donationsReceived === 0 || m.donations >= m.donationsReceived * 0.5).length;
  const raiders = raidMembers.filter((m) => (m.attacks ?? 0) > 0).length;
  const warGames = (clan.warWins ?? 0) + (clan.warLosses ?? 0) + (clan.warTies ?? 0);
  const topTownHall = townHalls.length > 0 ? Math.max(...townHalls) : 0;
  const nearTop = townHalls.filter((t) => t >= topTownHall - 2).length;
  const leaders = members.filter((m) => m.role !== "member").length;

  const metrics = [
    {
      id: "donations",
      label: "Donations",
      description: "Share of members who have donated this season.",
      value: pct(donating, total),
      detail: `${donating} of ${total} members have donated this season`,
    },
    {
      id: "fairDonors",
      label: "Fair donors",
      description: "Share of members who give back at least half of what they receive.",
      value: pct(fairDonors, total),
      detail: `${fairDonors} of ${total} members donate at least half of what they receive`,
    },
    {
      id: "raids",
      label: "Capital raids",
      description: "Raid attacks used out of all raid attacks available this weekend.",
      value: pct(raidUsed, raidLimit),
      detail: raid ? `${raidUsed} of ${raidLimit} raid attacks used` : "No raid weekend yet",
    },
    {
      id: "raidParticipation",
      label: "Raid turnout",
      description: "Share of the clan that attacked in the latest raid weekend.",
      value: raid ? pct(raiders, total) : null,
      detail: raid ? `${raiders} of ${total} members attacked in the raid weekend` : "No raid weekend yet",
    },
    {
      id: "war",
      label: "War attacks",
      description: "Attacks used in the war happening now.",
      value: warCounts && war ? pct(war.us.attacks, warMax) : null,
      detail: warCounts && war ? `${war.us.attacks} of ${warMax} attacks used in the current war` : "No war in battle",
    },
    {
      id: "warRecord",
      label: "War record",
      description: "Wars won out of all wars played (needs a public war log).",
      value: clan.isWarLogPublic && warGames > 0 ? pct(clan.warWins ?? 0, warGames) : null,
      detail: !clan.isWarLogPublic ? "The war log is private" : warGames > 0 ? `${clan.warWins ?? 0} won, ${clan.warLosses ?? 0} lost, ${clan.warTies ?? 0} tied` : "No wars played yet",
    },
    {
      id: "cwl",
      label: "CWL attacks",
      description: "Attacks used in your latest Clan War League round.",
      value: cwlCounts && cwlWar ? pct(cwlWar.us.attacks, cwlMax) : null,
      detail: cwlCounts && cwlWar ? `${cwlWar.us.attacks} of ${cwlMax} attacks used in CWL round ${cwlWar.round ?? "?"}` : "No CWL round in battle",
    },
    {
      id: "roster",
      label: "Roster filled",
      description: "How full the clan is (50 members is full).",
      value: pct(total, 50),
      detail: `${total} of 50 places filled`,
    },
    {
      id: "townHalls",
      label: "Town hall balance",
      description: "Share of members within 2 town hall levels of your highest.",
      value: topTownHall > 0 ? pct(nearTop, townHalls.length) : null,
      detail: topTownHall > 0 ? `${nearTop} of ${townHalls.length} members are TH${Math.max(1, topTownHall - 2)} or higher` : "No town hall data",
    },
    {
      id: "leadership",
      label: "Leadership depth",
      description: "Elders and co-leaders to help run the clan (aim for about 1 in 5 members).",
      value: total > 0 ? Math.min(100, Math.round((leaders / total / 0.2) * 100)) : null,
      detail: `${leaders} of ${total} members are Elder or higher`,
    },
  ];
  // kept for older clients: the average of the first three measures
  const known = metrics
    .filter((m) => ["donations", "raids", "war"].includes(m.id))
    .map((m) => m.value)
    .filter((v): v is number => v !== null);
  const score = known.length > 0 ? Math.round(known.reduce((a, b) => a + b, 0) / known.length) : null;

  const cap = clan.clanCapital;

  return {
    fetchedAt: new Date().toISOString(),
    clan: mapClanSummary(clan),
    members: {
      total,
      averageTownHall,
      donatingMembers: donating,
      roles: {
        leader: members.filter((m) => m.role === "leader").length,
        coLeader: members.filter((m) => m.role === "coLeader").length,
        elder: members.filter((m) => m.role === "elder").length,
        member: members.filter((m) => m.role === "member").length,
      },
    },
    capital: {
      hallLevel: cap?.capitalHallLevel ?? null,
      districtCount: cap?.districts?.length ?? 0,
      league: clan.capitalLeague?.name ?? null,
      points: clan.clanCapitalPoints ?? null,
    },
    raid: raid
      ? {
          state: raid.state ?? null,
          startTime: parseCocTime(raid.startTime),
          endTime: parseCocTime(raid.endTime),
          attacksUsed: raidUsed,
          attackLimit: raidLimit,
          totalLoot: raid.capitalTotalLoot ?? 0,
        }
      : null,
    war,
    cwl,
    /** The current Gold Pass season (used as "the season" in the sidebar). */
    season: goldPass ? mapGoldPass(goldPass) : null,
    health: { score, metrics },
    unavailable: input.unavailable,
  };
}