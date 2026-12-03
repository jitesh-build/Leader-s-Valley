// server/src/services/clanHistory.ts
import { ClanMembership } from "../models/ClanMembership";
import { DonationRecord } from "../models/DonationRecord";
import { WarRecord } from "../models/WarRecord";
import type { RawClan, RawGoldPass, RawLeagueGroup, RawWar } from "../types/clash";
import { cocGet, enc } from "./clashApi";
import { findOurRoundWar } from "./clashCwl";
import { mapGoldPass, mapLeagueGroup, mapMember, mapWar } from "./clashMappers";

/** What the caller already fetched (anything left out is fetched here). null = not available. */
export interface HistoryParts {
  clan?: RawClan;
  war?: RawWar | null;
  group?: RawLeagueGroup | null;
  goldPass?: RawGoldPass | null;
}

const log = (what: string, err: unknown): void => {
  // eslint-disable-next-line no-console
  console.error(`[history] ${what}:`, err instanceof Error ? err.message : err);
};

async function safe<T>(p: Promise<T>): Promise<T | null> {
  try {
    return await p;
  } catch {
    return null;
  }
}

/** Finished regular war -> saved once. */
async function recordWar(clanTag: string, war: RawWar | null): Promise<void> {
  if (!war || war.state !== "warEnded") return;
  const mapped = mapWar(war, clanTag);
  if (!("clan" in mapped) || !mapped.endTime) return;
  await WarRecord.updateOne(
    { clanTag, key: `war:${mapped.preparationStartTime ?? mapped.startTime ?? mapped.endTime}:${mapped.opponent.tag ?? ""}` },
    {
      $setOnInsert: {
        kind: "war",
        opponentName: mapped.opponent.name,
        opponentTag: mapped.opponent.tag,
        teamSize: mapped.teamSize ?? mapped.clan.members.length,
        attacksPerMember: mapped.attacksPerMember ?? 2,
        startTime: mapped.startTime,
        endTime: mapped.endTime,
        members: mapped.clan.members.map((m) => ({
          tag: m.tag,
          name: m.name,
          mapPosition: m.mapPosition,
          attacks: m.attacks.map((a) => ({ stars: a.stars, destructionPercentage: a.destructionPercentage, order: a.order })),
        })),
      },
    },
    { upsert: true }
  );
}

/** Every finished round of the current CWL -> saved once each (a round war stays readable until the season ends). */
async function recordCwl(clanTag: string, group: RawLeagueGroup | null): Promise<void> {
  if (!group) return;
  const g = mapLeagueGroup(group, clanTag);
  if (!g.season) return;
  const registered = (g.clans.find((c) => c.isUs)?.members ?? []).map((m) => m.tag);

  const have = new Set((await WarRecord.find({ clanTag, kind: "cwl", season: g.season }, { round: 1 }).lean()).map((r) => r.round));
  for (const r of g.rounds.filter((x) => x.started && !have.has(x.round))) {
    const war = await safe(findOurRoundWar(clanTag, g.season, r.round, r.warTags));
    if (!war || war.state !== "warEnded") continue;
    const mapped = mapWar(war, clanTag);
    if (!("clan" in mapped) || !mapped.endTime) continue;
    await WarRecord.updateOne(
      { clanTag, key: `cwl:${g.season}:${r.round}` },
      {
        $setOnInsert: {
          kind: "cwl",
          season: g.season,
          round: r.round,
          opponentName: mapped.opponent.name,
          opponentTag: mapped.opponent.tag,
          teamSize: mapped.teamSize ?? mapped.clan.members.length,
          attacksPerMember: mapped.attacksPerMember ?? 1,
          startTime: mapped.startTime,
          endTime: mapped.endTime,
          registered,
          members: mapped.clan.members.map((m) => ({
            tag: m.tag,
            name: m.name,
            mapPosition: m.mapPosition,
            attacks: m.attacks.map((a) => ({ stars: a.stars, destructionPercentage: a.destructionPercentage, order: a.order })),
          })),
        },
      },
      { upsert: true }
    );
  }
}

/** Keeps the highest donation numbers seen for each player in this season. */
async function recordDonations(clan: RawClan, goldPass: RawGoldPass | null): Promise<void> {
  const season = goldPass ? mapGoldPass(goldPass).startTime : null;
  if (!season) return;
  const members = (clan.memberList ?? []).map(mapMember);
  if (members.length === 0) return;
  await DonationRecord.bulkWrite(
    members.map((m) => ({
      updateOne: {
        filter: { clanTag: clan.tag, playerTag: m.tag, season },
        update: { $set: { name: m.name }, $max: { donated: m.donations, received: m.donationsReceived } },
        upsert: true,
      },
    })),
    { ordered: false }
  );
}

/**
 * Saves what can only be read while it is happening: a war that just ended, finished CWL rounds and this
 * season's donations. Only clans that someone has connected on this site are recorded.
 * Never throws — a failure here must not break the page that triggered it.
 */
export async function recordClanHistory(clanTag: string, parts: HistoryParts = {}): Promise<void> {
  try {
    if (!(await ClanMembership.exists({ clanTag }))) return;

    const clan = parts.clan ?? (await safe(cocGet<RawClan>(`/clans/${enc(clanTag)}`, 60_000)));
    const war = parts.war !== undefined ? parts.war : await safe(cocGet<RawWar>(`/clans/${enc(clanTag)}/currentwar`, 30_000));
    const group = parts.group !== undefined ? parts.group : await safe(cocGet<RawLeagueGroup>(`/clans/${enc(clanTag)}/currentwar/leaguegroup`, 120_000));
    const goldPass = parts.goldPass !== undefined ? parts.goldPass : await safe(cocGet<RawGoldPass>("/goldpass/seasons/current", 3_600_000));

    await Promise.all([
      recordWar(clanTag, war).catch((e) => log("war", e)),
      recordCwl(clanTag, group).catch((e) => log("cwl", e)),
      clan ? recordDonations(clan, goldPass).catch((e) => log("donations", e)) : Promise.resolve(),
    ]);
  } catch (err) {
    log("record", err);
  }
}

/** Checks every connected clan now and then, so a war that ends while nobody has the site open is still saved. */
export function startHistoryRecorder(everyMs = 30 * 60_000): void {
  const tick = async (): Promise<void> => {
    try {
      const tags: string[] = await ClanMembership.distinct("clanTag");
      for (const tag of tags) await recordClanHistory(tag);
    } catch (err) {
      log("poller", err);
    }
  };
  setTimeout(() => void tick(), 15_000);
  setInterval(() => void tick(), everyMs).unref();
}

export interface DonationTotals {
  byTag: Map<string, { donated: number; received: number }>;
  /** When the server first saw this clan's donations (the totals only cover the time since). */
  since: string | null;
}

export async function loadDonationTotals(clanTag: string): Promise<DonationTotals> {
  const rows = await DonationRecord.aggregate<{ _id: string; donated: number; received: number; since: Date }>([
    { $match: { clanTag } },
    { $group: { _id: "$playerTag", donated: { $sum: "$donated" }, received: { $sum: "$received" }, since: { $min: "$createdAt" } } },
  ]);
  const byTag = new Map<string, { donated: number; received: number }>(rows.map((r) => [r._id, { donated: r.donated, received: r.received }]));
  const first = rows.reduce<number | null>((min, r) => (min === null || r.since.getTime() < min ? r.since.getTime() : min), null);
  return { byTag, since: first === null ? null : new Date(first).toISOString() };
}

const DAY = 86_400_000;

/** Finished regular wars of the last 60 days, newest first. */
export async function loadRecentWars(clanTag: string, now = Date.now()) {
  return WarRecord.find({ clanTag, kind: "war", endTime: { $gte: new Date(now - 60 * DAY) } })
    .sort({ endTime: -1 })
    .lean();
}

/** The last 10 CWL seasons that are over (the one being played now is left out), newest first. */
export async function loadFinishedCwlSeasons(clanTag: string, ongoingSeason: string | null) {
  const records = await WarRecord.find({ clanTag, kind: "cwl", ...(ongoingSeason ? { season: { $ne: ongoingSeason } } : {}) })
    .sort({ season: -1, round: 1 })
    .lean();
  const bySeason = new Map<string, typeof records>();
  for (const r of records) {
    const key = r.season ?? "";
    const list = bySeason.get(key);
    if (list) list.push(r);
    else bySeason.set(key, [r]);
  }
  return [...bySeason.entries()].slice(0, 10).map(([season, rounds]) => ({ season, rounds }));
}