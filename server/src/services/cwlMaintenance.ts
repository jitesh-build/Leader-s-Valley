// server/src/services/cwlMaintenance.ts
import { RuleBreaker } from "../models/RuleBreaker";
import { EnemyScout } from "../models/EnemyScout";
import { Slot } from "../models/Slot";
import { War, type WarDocument } from "../models/War";
import { emitToWar, emitToWarsList } from "../socket";
import { loadLiveRound, type LiveRound } from "./cwlLive";
import { getCwlRuleSettings } from "./cwlRuleDefs";
import { findRuleBreaks, type FoundBreaker, type SlotReview } from "./cwlReview";

/** A CWL war (and its slots) is deleted this long after battle day ends. Leaders can look back at it and check rule breakers meanwhile. */
export const KEEP_AFTER_BATTLE_MS = 12 * 3_600_000;
/** A war that was never linked to a CWL round (no end time known) is deleted after this long. */
const KEEP_UNLINKED_MS = 10 * 86_400_000;

const log = (what: string, err: unknown): void => {
  // eslint-disable-next-line no-console
  console.error(`[cwl] ${what}:`, err instanceof Error ? err.message : err);
};

export interface WarSync {
  live: LiveRound;
  reviews: SlotReview[];
  breakers: FoundBreaker[];
}

/**
 * Reads the war's CWL round from the game, saves the war's times, and saves/updates its rule breakers.
 * Returns null when the round isn't available (not linked, not started yet, or the season is over).
 */
export async function syncWar(war: Pick<WarDocument, "_id" | "clanTag" | "season" | "round" | "name">): Promise<WarSync | null> {
  if (!war.season || !war.round) return null;
  // taken once here so they stay plain strings/numbers inside the callbacks below
  const { clanTag, season, round } = { clanTag: war.clanTag, season: war.season, round: war.round };
  const live = await loadLiveRound(clanTag, season, round);
  if (!live) return null;

  await War.updateOne(
    { _id: war._id },
    {
      battleStartTime: live.startTime ? new Date(live.startTime) : null,
      battleEndTime: live.endTime ? new Date(live.endTime) : null,
      opponentName: live.opponent.name ?? "",
      state: live.state,
    }
  );

  const slots = await Slot.find({ warId: war._id }).lean();
  const ruleSettings = await getCwlRuleSettings(clanTag);
  const { reviews, breakers } = findRuleBreaks(
    slots.map((s) => ({
      _id: String(s._id),
      index: s.index,
      teamBaseNumber: s.teamBaseNumber,
      enemyBaseNumber: s.enemyBaseNumber,
      enemyBaseNumbers: s.enemyBaseNumbers ?? [],
      isMultiSelect: s.isMultiSelect,
      starsNeeded: s.starsNeeded,
    })),
    live,
    ruleSettings
  );

  // Save what we found. An auto entry that is no longer found (the leader fixed the plan, or switched the rule off) is removed,
  // unless a leader already dismissed it. Entries a leader added by hand are never touched here.
  const found = new Set(breakers.map((b) => `${b.attackerTag}|${b.ruleId}`));
  const existing = await RuleBreaker.find({ clanTag, season, round, manual: { $ne: true }, dismissed: false }).select("attackerTag ruleId").lean();
  const stale = existing.filter((e) => !found.has(`${e.attackerTag}|${e.ruleId ?? "assigned-target"}`)).map((e) => e._id);
  if (stale.length > 0) await RuleBreaker.deleteMany({ _id: { $in: stale } });

  for (const b of breakers) {
    await RuleBreaker.updateOne(
      { clanTag, season, round, attackerTag: b.attackerTag, ruleId: b.ruleId },
      {
        $set: {
          warName: war.name,
          ruleTitle: b.ruleTitle,
          detail: b.detail,
          manual: false,
          attackerName: b.attackerName,
          attackerBase: b.attackerBase,
          attackedBase: b.attackedBase,
          allowedBases: b.allowedBases,
          stars: b.stars,
          destructionPercentage: b.destructionPercentage,
          victims: b.victims,
        },
        $setOnInsert: { detectedAt: new Date(), dismissed: false },
      } as never, // mongoose's strict update typing rejects the nested victims array
      { upsert: true }
    );
  }

  return { live, reviews, breakers };
}

/** Deletes wars whose battle day ended more than 12 hours ago. Their rule breakers stay. */
export async function cleanupExpiredWars(clanTag?: string): Promise<number> {
  const now = Date.now();
  const expired: Record<string, unknown> = {
    $or: [
      { battleEndTime: { $ne: null, $lte: new Date(now - KEEP_AFTER_BATTLE_MS) } },
      { battleEndTime: null, createdAt: { $lte: new Date(now - KEEP_UNLINKED_MS) } },
    ],
  };
  const wars = await War.find(clanTag ? { $and: [expired, { clanTag }] } : expired);

  for (const war of wars) {
    // last chance to save this war's rule breakers (only works while the game still lists the round)
    await syncWar(war).catch((e) => log("final sync", e));
    await Promise.all([Slot.deleteMany({ warId: war._id }), EnemyScout.deleteMany({ warId: war._id })]);
    await War.deleteOne({ _id: war._id });
    emitToWarsList("war:deleted", { warId: String(war._id), clanTag: war.clanTag });
    emitToWar(String(war._id), "war:deleted", { warId: String(war._id) });
  }
  return wars.length;
}

/** Every 15 minutes: refresh the rule breakers of every war that still exists, then delete the expired ones. */
export function startCwlMaintenance(everyMs = 15 * 60_000): void {
  // the unique index changed (now per rule too): drop the old one
  void RuleBreaker.syncIndexes().catch((e) => log("rule breaker indexes", e));
  const tick = async (): Promise<void> => {
    try {
      const wars = await War.find({ season: { $ne: null } });
      for (const war of wars) await syncWar(war).catch((e) => log(`sync ${war.name}`, e));
      await cleanupExpiredWars();
    } catch (err) {
      log("maintenance", err);
    }
  };
  setTimeout(() => void tick(), 20_000);
  setInterval(() => void tick(), everyMs).unref();
}