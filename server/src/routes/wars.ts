// server/src/routes/wars.ts
import { Router } from "express";
import { Types } from "mongoose";
import { War } from "../models/War";
import { Slot } from "../models/Slot";
import { EnemyScout } from "../models/EnemyScout";
import { WAR_MODE_SIZES, isWarMode, type WarMode } from "../types/warModes";
import { LEAGUE_NAMES, normalizeLeagueTier } from "../types/leagues";
import { ClanMembership, type ClanRole } from "../models/ClanMembership";
import { RuleBreaker } from "../models/RuleBreaker";
import { cocGet, enc } from "../services/clashApi";
import { getGroup, loadLiveRound } from "../services/cwlLive";
import { CwlRules } from "../models/CwlRules";
import { CWL_AUTO_RULES, getCwlRuleSettings } from "../services/cwlRuleDefs";
import { cleanupExpiredWars, syncWar } from "../services/cwlMaintenance";
import { leagueTierFromName } from "../services/clashMappers";
import type { RawClan } from "../types/clash";
import { asyncHandler, HttpError } from "../asyncHandler";
import { requireAuth } from "../middleware/requireAuth";
import { roleInClan, warAccess } from "../middleware/warAccess";
import { emitToWar, emitToWarsList } from "../socket";

/**
 * Who may remove a player from the rule breakers list. For now the leader AND co-leaders (so it can be tested);
 * when it should be the leader only, change this to ["leader"].
 */
const DISMISS_ROLES: ClanRole[] = ["leader", "coLeader"];

/** War size -> the mode name this site uses ("custom" for anything that isn't 5, 15 or 30). */
function modeForSize(size: number): WarMode {
  return size === 5 ? "5v5" : size === 15 ? "15v15" : size === 30 ? "30v30" : "custom";
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** "2026-12" -> "December" */
function monthName(season: string | null): string {
  const m = season ? Number(season.slice(5, 7)) : NaN;
  return MONTHS[m - 1] ?? MONTHS[new Date().getUTCMonth()] ?? "CWL";
}

/** The clan tag a request is about: ?clanTag= / body, checked against the clans connected to the account (default: their first clan). */
async function clanOfRequest(userId: string | undefined, wanted: unknown): Promise<{ clanTag: string; role: ClanRole }> {
  if (!userId) throw new HttpError(401, "Please log in");
  if (typeof wanted === "string" && wanted.trim() !== "") {
    const tag = wanted.trim().toUpperCase().startsWith("#") ? wanted.trim().toUpperCase() : `#${wanted.trim().toUpperCase()}`;
    const role = await roleInClan(userId, tag);
    if (!role) throw new HttpError(403, "That clan isn't connected to your account");
    return { clanTag: tag, role };
  }
  const first = await ClanMembership.findOne({ userId }).sort({ createdAt: 1 }).lean();
  if (!first) throw new HttpError(403, "Connect your clan first");
  return { clanTag: first.clanTag, role: first.role };
}

const router = Router();

function requireObjectId(id: string | undefined, label: string): string {
  if (!id || !Types.ObjectId.isValid(id)) {
    throw new HttpError(400, `Invalid ${label} id`);
  }
  return id;
}

// GET /api/wars - this clan's wars, newest first. Wars 12 hours past their battle day are cleared first.
router.get(
  "/",
  requireAuth,
  asyncHandler(async (req, res) => {
    const { clanTag } = await clanOfRequest(req.userId, req.query.clanTag);
    await cleanupExpiredWars(clanTag).catch(() => undefined);
    res.json(await War.find({ clanTag }).sort({ createdAt: -1 }).lean());
  })
);

// GET /api/wars/suggestion?clanTag= - what the "new war" form fills in by itself, from the live CWL:
// league (from the clan), war size (from the CWL lineup), season month, and the next round without a war yet.
router.get(
  "/suggestion",
  requireAuth,
  asyncHandler(async (req, res) => {
    const { clanTag } = await clanOfRequest(req.userId, req.query.clanTag);

    const [clan, group] = await Promise.all([cocGet<RawClan>(`/clans/${enc(clanTag)}`, 60_000).catch(() => null), getGroup(clanTag).catch(() => null)]);
    const leagueTier = leagueTierFromName(clan?.warLeague?.name);
    const season = group?.season ?? null;
    const made = season ? await War.find({ clanTag, season }).select("round").lean() : [];
    const madeRounds = new Set(made.map((w) => w.round));
    const started = group?.rounds.filter((r) => r.started) ?? [];
    const next = started.find((r) => !madeRounds.has(r.round)) ?? null;
    const round = next?.round ?? Math.max(0, ...made.map((w) => w.round ?? 0)) + 1;
    const month = monthName(season);

    // War size = teamSize of an actual round war from the game. (The CWL roster in the league group lists every
    // registered player, e.g. 30 for a 15v15 war, so its length is NOT the war size.)
    let size: number | null = null;
    if (group && season) {
      const candidates = [...(next ? [next] : []), ...[...started].reverse().filter((r) => r.round !== next?.round)].slice(0, 3);
      for (const r of candidates) {
        const live = await loadLiveRound(clanTag, season, r.round).catch(() => null);
        if (live && live.teamSize > 0) {
          size = live.teamSize;
          break;
        }
      }
    }

    res.json({
      /** true = a started round has no war yet, so the form can be filled and linked to live data. */
      available: next !== null,
      reason: !group
        ? "Your clan isn't in a Clan War League right now. You can still create a war by hand."
        : next === null
          ? "Every round that has started already has a war. The next round shows up when its preparation day begins."
          : null,
      season,
      round: Math.min(7, round),
      leagueTier,
      size,
      name: `${month} round ${Math.min(7, round)}`,
    });
  })
);

// GET /api/wars/rule-breakers?clanTag=&includeDismissed=1 - everyone who attacked another base than their assigned one.
// Kept after the war itself is deleted.
router.get(
  "/rule-breakers",
  requireAuth,
  asyncHandler(async (req, res) => {
    const { clanTag, role } = await clanOfRequest(req.userId, req.query.clanTag);
    const filter = req.query.includeDismissed === "1" ? { clanTag } : { clanTag, dismissed: false };
    const list = await RuleBreaker.find(filter).sort({ detectedAt: -1 }).limit(200).lean();
    // entries saved before rules existed are all "attack your assigned target"
    const breakers = list.map((b) => ({
      ...b,
      ruleId: b.ruleId ?? "assigned-target",
      ruleTitle: b.ruleTitle || "Attack only your assigned target",
      detail: b.detail || `Attacked #${b.attackedBase} instead of ${(b.allowedBases ?? []).map((n) => `#${n}`).join(", ")}`,
      manual: b.manual === true,
    }));
    res.json({ canDismiss: DISMISS_ROLES.includes(role), breakers });
  })
);

// GET /api/wars/cwl-rules?clanTag= - this clan's CWL rules: the auto-checked ones (on/off) and the leader's manual ones
router.get(
  "/cwl-rules",
  requireAuth,
  asyncHandler(async (req, res) => {
    const { clanTag, role } = await clanOfRequest(req.userId, req.query.clanTag);
    const settings = await getCwlRuleSettings(clanTag);
    res.json({
      canEdit: DISMISS_ROLES.includes(role),
      auto: CWL_AUTO_RULES.map((r) => ({ id: r.id, title: r.title, description: r.description, enabled: settings.autoEnabled[r.id] === true })),
      maxDown: settings.maxDown,
      manual: settings.manual,
    });
  })
);

// PUT /api/wars/cwl-rules - save the rules (leader / co-leader)
router.put(
  "/cwl-rules",
  requireAuth,
  asyncHandler(async (req, res) => {
    const body = req.body as { clanTag?: unknown; autoEnabled?: unknown; maxDown?: unknown; manual?: unknown };
    const { clanTag, role } = await clanOfRequest(req.userId, body.clanTag);
    if (!DISMISS_ROLES.includes(role)) throw new HttpError(403, "Only the clan leader can change the rules");

    const autoEnabled: Record<string, boolean> = {};
    if (body.autoEnabled && typeof body.autoEnabled === "object") {
      for (const r of CWL_AUTO_RULES) {
        const v = (body.autoEnabled as Record<string, unknown>)[r.id];
        if (typeof v === "boolean") autoEnabled[r.id] = v;
      }
    }
    const maxDown = typeof body.maxDown === "number" && Number.isInteger(body.maxDown) && body.maxDown >= 0 && body.maxDown <= 10 ? body.maxDown : 2;

    const manual: { id: string; title: string }[] = [];
    if (Array.isArray(body.manual)) {
      for (const m of body.manual.slice(0, 20)) {
        const title = typeof (m as { title?: unknown }).title === "string" ? (m as { title: string }).title.trim().slice(0, 120) : "";
        if (!title) continue;
        const givenId = (m as { id?: unknown }).id;
        const id = typeof givenId === "string" && /^manual-[a-z0-9-]{1,40}$/.test(givenId) ? givenId : `manual-${Math.random().toString(36).slice(2, 8)}`;
        if (!manual.some((x) => x.id === id)) manual.push({ id, title });
      }
    }

    await CwlRules.updateOne({ clanTag }, { $set: { autoEnabled, maxDown, manual } }, { upsert: true });
    const settings = await getCwlRuleSettings(clanTag);
    res.json({
      canEdit: true,
      auto: CWL_AUTO_RULES.map((r) => ({ id: r.id, title: r.title, description: r.description, enabled: settings.autoEnabled[r.id] === true })),
      maxDown: settings.maxDown,
      manual: settings.manual,
    });
  })
);

// POST /api/wars/rule-breakers/:breakId/dismiss  (and /restore) - take someone off the list (or put them back)
for (const action of ["dismiss", "restore"] as const) {
  router.post(
    `/rule-breakers/:breakId/${action}`,
    requireAuth,
    asyncHandler(async (req, res) => {
      const breakId = requireObjectId(req.params.breakId, "rule breaker");
      const found = await RuleBreaker.findById(breakId).lean();
      if (!found) throw new HttpError(404, "Not found");
      const role = await roleInClan(req.userId, found.clanTag);
      if (!role) throw new HttpError(404, "Not found");
      if (!DISMISS_ROLES.includes(role)) throw new HttpError(403, "Only the clan leader can remove rule breakers");

      const me = await ClanMembership.findOne({ userId: req.userId, clanTag: found.clanTag }).lean();
      const updated = await RuleBreaker.findByIdAndUpdate(
        breakId,
        action === "dismiss" ? { dismissed: true, dismissedByName: me?.playerName ?? null, dismissedAt: new Date() } : { dismissed: false, dismissedByName: null, dismissedAt: null },
        { new: true }
      ).lean();
      res.json(updated);
    })
  );
}

// POST /api/wars - create a war for this clan
router.post(
  "/",
  requireAuth,
  asyncHandler(async (req, res) => {
    const { name, mode, size, leagueTier, clanTag, season, round } = req.body as {
      name?: unknown;
      mode?: unknown;
      size?: unknown;
      leagueTier?: unknown;
      clanTag?: unknown;
      season?: unknown;
      round?: unknown;
    };

    const clan = await clanOfRequest(req.userId, clanTag);

    if (typeof name !== "string" || name.trim().length === 0) {
      throw new HttpError(400, "name is required");
    }
    if (!isWarMode(mode)) {
      throw new HttpError(400, "mode must be one of 5v5, 15v15, 30v30, custom");
    }

    // League tier is compulsory: it decides the war page background.
    const resolvedLeagueTier = normalizeLeagueTier(leagueTier);
    if (!resolvedLeagueTier) {
      throw new HttpError(400, `leagueTier is required, e.g. "Crystal II" (leagues: ${LEAGUE_NAMES.join(", ")}; divisions I-III)`);
    }

    let resolvedMode: WarMode = mode;
    let resolvedSize: number;
    if (mode === "custom") {
      if (typeof size !== "number" || !Number.isInteger(size) || size < 1 || size > 50) {
        throw new HttpError(400, "custom mode requires an integer size between 1 and 50");
      }
      resolvedSize = size;
    } else {
      resolvedSize = WAR_MODE_SIZES[mode];
    }

    // Linked to a CWL round (gives live data): needs both a season and a round.
    let resolvedSeason: string | null = null;
    let resolvedRound: number | null = null;
    // No strict format: the game writes seasons like "2026-12" and has rounds 1-7, but those are only what we
    // recommend. Anything usable is accepted; anything unusable just means "not linked" (it never blocks creating the war).
    const seasonText = typeof season === "string" ? season.trim().slice(0, 40) : "";
    if (seasonText !== "" && typeof round === "number" && Number.isInteger(round) && round >= 1 && round <= 99) {
      resolvedSeason = seasonText;
      resolvedRound = round;
      if (await War.exists({ clanTag: clan.clanTag, season: resolvedSeason, round: resolvedRound })) {
        throw new HttpError(409, `A war for round ${round} of this CWL already exists.`);
      }
      // The game knows the real war size of a linked round, so it wins over what the form sent.
      const live = await loadLiveRound(clan.clanTag, resolvedSeason, resolvedRound).catch(() => null);
      if (live && live.teamSize >= 1 && live.teamSize <= 50 && live.teamSize !== resolvedSize) {
        resolvedSize = live.teamSize;
        resolvedMode = modeForSize(live.teamSize);
      }
    }

    let war;
    try {
      war = await War.create({
        name: name.trim(),
        mode: resolvedMode,
        size: resolvedSize,
        leagueTier: resolvedLeagueTier,
        clanTag: clan.clanTag,
        season: resolvedSeason,
        round: resolvedRound,
      });
    } catch (err) {
      if ((err as { code?: number }).code === 11000) throw new HttpError(409, `A war for round ${round} of this CWL already exists.`);
      throw err;
    }

    const slotDocs = Array.from({ length: resolvedSize }, (_, i) => ({
      warId: war._id,
      index: i + 1,
      teamBaseNumber: null,
      enemyBaseNumber: null,
      enemyBaseNumbers: [],
      isMultiSelect: false,
      starsNeeded: 3,
    }));
    const scoutDocs = Array.from({ length: resolvedSize }, (_, i) => ({
      warId: war._id,
      baseNumber: i + 1,
      expectedStars: 3,
    }));
    await Promise.all([Slot.insertMany(slotDocs), EnemyScout.insertMany(scoutDocs)]);

    // Fill in the battle day times right away, so the 12-hour clean-up knows when to run.
    await syncWar(war).catch(() => undefined);

    emitToWarsList("war:created", { clanTag: war.clanTag });

    res.status(201).json(await War.findById(war._id).lean());
  })
);

// POST /api/wars/:id/manual-breaker - a leader marks a player as having broken one of the manual rules
router.post(
  "/:id/manual-breaker",
  ...warAccess,
  asyncHandler(async (req, res) => {
    if (!req.clanRole || !DISMISS_ROLES.includes(req.clanRole)) throw new HttpError(403, "Only the clan leader can do this");
    const id = requireObjectId(req.params.id, "war");
    const war = await War.findById(id);
    if (!war) throw new HttpError(404, "War not found");
    if (!war.season || !war.round) throw new HttpError(400, "This war isn't linked to a CWL round");

    const { playerTag, ruleId, note } = req.body as { playerTag?: unknown; ruleId?: unknown; note?: unknown };
    if (typeof playerTag !== "string" || typeof ruleId !== "string") throw new HttpError(400, "playerTag and ruleId are required");

    const settings = await getCwlRuleSettings(war.clanTag);
    const rule = settings.manual.find((m) => m.id === ruleId);
    if (!rule) throw new HttpError(400, "That rule doesn't exist");

    const live = await loadLiveRound(war.clanTag, war.season, war.round);
    const player = live?.us.find((m) => m.tag === playerTag);
    if (!player) throw new HttpError(400, "That player isn't in this war");

    const saved = await RuleBreaker.findOneAndUpdate(
      { clanTag: war.clanTag, season: war.season, round: war.round, attackerTag: player.tag, ruleId: rule.id },
      {
        $set: {
          warName: war.name,
          ruleTitle: rule.title,
          detail: typeof note === "string" ? note.trim().slice(0, 200) : "",
          manual: true,
          attackerName: player.name,
          attackerBase: player.mapPosition,
          dismissed: false,
          dismissedByName: null,
          dismissedAt: null,
        },
        $setOnInsert: { detectedAt: new Date() },
      } as never,
      { upsert: true, new: true }
    );
    res.status(201).json(saved);
  })
);

// GET /api/wars/:id/live - the war's CWL round from the game (both teams, attacks), how each slot is doing, and rule breakers.
router.get(
  "/:id/live",
  ...warAccess,
  asyncHandler(async (req, res) => {
    const id = requireObjectId(req.params.id, "war");
    const war = await War.findById(id);
    if (!war) throw new HttpError(404, "War not found");

    if (!war.season || !war.round) {
      res.json({ linked: false, reason: "This war isn't linked to a CWL round, so there is no live data." });
      return;
    }
    const sync = await syncWar(war);
    if (!sync) {
      res.json({ linked: false, reason: "Live data isn't available for this round yet (its preparation day hasn't started, or the CWL season is over)." });
      return;
    }
    res.json({ linked: true, ...sync.live, reviews: sync.reviews, battleEndTime: sync.live.endTime });
  })
);

// GET /api/wars/:id - single war
router.get(
  "/:id",
  ...warAccess,
  asyncHandler(async (req, res) => {
    const id = requireObjectId(req.params.id, "war");
    const war = await War.findById(id).lean();
    if (!war) throw new HttpError(404, "War not found");
    res.json(war);
  })
);

// GET /api/wars/:id/summary - counts for the top stats bar
router.get(
  "/:id/summary",
  ...warAccess,
  asyncHandler(async (req, res) => {
    const id = requireObjectId(req.params.id, "war");

    const [war, slots] = await Promise.all([
      War.findById(id).lean(),
      Slot.find({ warId: id }).select("teamBaseNumber enemyBaseNumber enemyBaseNumbers").lean(),
    ]);
    if (!war) throw new HttpError(404, "War not found");

    const teamAssigned = slots.filter((s) => typeof s.teamBaseNumber === "number").length;

    // An enemy base counts as "assigned" whether it's a normal slot's single
    // target or sitting in one (or several) multi-select pools — dedupe by
    // base number since multi-select pools can legitimately overlap.
    const enemyBaseSet = new Set<number>();
    for (const s of slots) {
      if (typeof s.enemyBaseNumber === "number") enemyBaseSet.add(s.enemyBaseNumber);
      for (const n of s.enemyBaseNumbers ?? []) enemyBaseSet.add(n);
    }

    res.json({
      size: war.size,
      slotCount: slots.length,
      teamBasesTotal: war.size,
      teamBasesAssigned: teamAssigned,
      teamBasesAvailable: war.size - teamAssigned,
      enemyBasesTotal: war.size,
      enemyBasesAssigned: enemyBaseSet.size,
      enemyBasesAvailable: war.size - enemyBaseSet.size,
    });
  })
);

// PATCH /api/wars/:id - update mutable war fields
router.patch(
  "/:id",
  ...warAccess,
  asyncHandler(async (req, res) => {
    const id = requireObjectId(req.params.id, "war");
    const { name, leagueTier, isActive } = req.body as {
      name?: unknown;
      leagueTier?: unknown;
      isActive?: unknown;
    };

    const update: Partial<{ name: string; leagueTier: string; isActive: boolean }> = {};
    if (typeof name === "string" && name.trim().length > 0) update.name = name.trim();
    if (leagueTier !== undefined) {
      const normalized = normalizeLeagueTier(leagueTier);
      if (!normalized) {
        throw new HttpError(400, `leagueTier must be a valid league and division, e.g. "Crystal II"`);
      }
      update.leagueTier = normalized;
    }
    if (typeof isActive === "boolean") update.isActive = isActive;

    const war = await War.findByIdAndUpdate(id, update, { new: true });
    if (!war) throw new HttpError(404, "War not found");

    emitToWarsList("war:updated", { clanTag: war.clanTag });
    emitToWar(id, "war:updated", war);

    res.json(war);
  })
);

// POST /api/wars/:id/auto-fill-remaining - fill every still-empty slot with
// the remaining team bases (one each, in ascending order) paired against a
// SHARED multi-select pool made of every remaining enemy base.
//
// Example: remaining team bases [27, 28, 29], remaining enemy bases [20, 21,
// 22] -> three empty slots each become multi-select, one gets teamBaseNumber
// 27 with pool [20,21,22], the next 28 with pool [20,21,22], etc.
router.post(
  "/:id/auto-fill-remaining",
  ...warAccess,
  asyncHandler(async (req, res) => {
    const id = requireObjectId(req.params.id, "war");
    const war = await War.findById(id).lean();
    if (!war) throw new HttpError(404, "War not found");

    const slots = await Slot.find({ warId: id }).sort({ index: 1 });

    const usedTeamBases = new Set<number>();
    const usedEnemyBases = new Set<number>();
    for (const s of slots) {
      if (typeof s.teamBaseNumber === "number") usedTeamBases.add(s.teamBaseNumber);
      if (typeof s.enemyBaseNumber === "number") usedEnemyBases.add(s.enemyBaseNumber);
      for (const n of s.enemyBaseNumbers) usedEnemyBases.add(n);
    }

    const remainingTeamBases: number[] = [];
    const remainingEnemyBases: number[] = [];
    for (let n = 1; n <= war.size; n++) {
      if (!usedTeamBases.has(n)) remainingTeamBases.push(n);
      if (!usedEnemyBases.has(n)) remainingEnemyBases.push(n);
    }

    const emptySlots = slots.filter((s) => s.teamBaseNumber === null).sort((a, b) => a.index - b.index);

    if (remainingTeamBases.length === 0 || remainingEnemyBases.length === 0 || emptySlots.length === 0) {
      res.json([]);
      return;
    }

    const pairCount = Math.min(emptySlots.length, remainingTeamBases.length);
    const updated = [];

    for (let i = 0; i < pairCount; i++) {
      const slot = emptySlots[i];
      const teamBaseNumber = remainingTeamBases[i];
      if (!slot || teamBaseNumber === undefined) continue;

      slot.teamBaseNumber = teamBaseNumber;
      slot.isMultiSelect = true;
      slot.enemyBaseNumber = null;
      slot.enemyBaseNumbers = [...remainingEnemyBases];
      await slot.save();
      updated.push(slot);
      emitToWar(id, "slot:updated", slot);
    }

    res.json(updated);
  })
);

// DELETE /api/wars/:id - delete war and its roster
router.delete(
  "/:id",
  ...warAccess,
  asyncHandler(async (req, res) => {
    const id = requireObjectId(req.params.id, "war");
    const war = await War.findByIdAndDelete(id);
    if (!war) throw new HttpError(404, "War not found");
    await Promise.all([Slot.deleteMany({ warId: war._id }), EnemyScout.deleteMany({ warId: war._id })]);

    emitToWarsList("war:deleted", { warId: id, clanTag: war.clanTag });
    emitToWar(id, "war:deleted", { warId: id });

    res.status(204).send();
  })
);

export default router;