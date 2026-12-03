// server/src/routes/accountClan.ts
import { Router } from "express";
import rateLimit from "express-rate-limit";
import { ClanMembership, clansForUser, toPublicMembership } from "../models/ClanMembership";
import { asyncHandler, HttpError } from "../asyncHandler";
import { requireAuth } from "../middleware/requireAuth";
import { normalizeTag } from "../services/clashApi";
import { verifyClanMembership } from "../services/clanVerify";
import { recordClanHistory } from "../services/clanHistory";

/** One clan per account for now. Raise this when accounts can hold several clans/villages. */
const MAX_CLANS_PER_USER = 1;

const router = Router();
router.use(requireAuth);
// Each attempt calls the Clash of Clans API several times — keep it modest, nobody does this often.
router.use(rateLimit({ windowMs: 60_000, limit: 10, standardHeaders: true, legacyHeaders: false }));

// GET /api/account/clans - the clans connected to this account
router.get(
  "/",
  asyncHandler(async (req, res) => {
    if (!req.userId) throw new HttpError(401, "Please log in");
    res.json({ clans: await clansForUser(req.userId) });
  })
);

// POST /api/account/clans - verify the person really is the leader / a co-leader of the clan, then connect it
// body: { clanTag, apiToken, role: "leader" | "coLeader", replaceExisting?: boolean }
router.post(
  "/",
  asyncHandler(async (req, res) => {
    const userId = req.userId;
    if (!userId) throw new HttpError(401, "Please log in");

    const { clanTag, apiToken, role, replaceExisting } = req.body as {
      clanTag?: unknown;
      apiToken?: unknown;
      role?: unknown;
      replaceExisting?: unknown;
    };
    if (typeof clanTag !== "string" || typeof apiToken !== "string" || typeof role !== "string") {
      throw new HttpError(400, "clanTag, apiToken and role are required");
    }

    // The API token is used once, inside this call, and is never written to the database.
    const verified = await verifyClanMembership({ clanTag, apiToken, claimedRole: role });

    const mine = await ClanMembership.find({ userId });
    const thisClan = mine.find((m) => m.clanTag === verified.clanTag);
    const otherClans = mine.filter((m) => m.clanTag !== verified.clanTag);
    if (!thisClan && otherClans.length >= MAX_CLANS_PER_USER && replaceExisting !== true) {
      throw new HttpError(409, "You already have a clan connected. Disconnect it first to connect a different one.");
    }

    // The same in-game player can't be linked to two accounts of the same clan.
    const sameHuman = await ClanMembership.findOne({ clanTag: verified.clanTag, playerTag: verified.playerTag, userId: { $ne: userId } }).lean();
    if (sameHuman) {
      throw new HttpError(409, `${verified.playerName} is already linked to another account on this site. Log in with that account instead.`);
    }

    // A clan has one leader. We just proved from the game that THIS player is the current leader,
    // so any other leader on record (a different player) is out of date — release the slot.
    if (verified.role === "leader") {
      await ClanMembership.deleteMany({ clanTag: verified.clanTag, role: "leader", userId: { $ne: userId } });
    }

    let saved;
    try {
      saved = await ClanMembership.findOneAndUpdate(
        { userId, clanTag: verified.clanTag },
        {
          clanName: verified.clanName,
          playerTag: verified.playerTag,
          playerName: verified.playerName,
          role: verified.role,
          verifiedAt: new Date(),
        },
        { upsert: true, new: true, setDefaultsOnInsert: true }
      );
    } catch (err) {
      if ((err as { code?: number }).code === 11000) {
        throw new HttpError(409, "Someone else just claimed this clan's leader spot. Try again in a moment.");
      }
      throw err;
    }
    if (!saved) throw new HttpError(500, "Could not save the clan");

    // Switching clans: only drop the old connection once the new one is verified and saved.
    if (replaceExisting === true && otherClans.length > 0) {
      await ClanMembership.deleteMany({ userId, clanTag: { $ne: verified.clanTag } });
    }

    // start saving history now: the current CWL's finished rounds and this season's donations (nothing earlier exists in the game's API)
    void recordClanHistory(verified.clanTag);

    res.status(thisClan ? 200 : 201).json({ clan: toPublicMembership(saved), clans: await clansForUser(userId) });
  })
);

// DELETE /api/account/clans/:clanTag - disconnect a clan from this account
router.delete(
  "/:clanTag",
  asyncHandler(async (req, res) => {
    const userId = req.userId;
    if (!userId) throw new HttpError(401, "Please log in");
    const clanTag = normalizeTag(decodeURIComponent(req.params.clanTag ?? ""));
    await ClanMembership.deleteOne({ userId, clanTag });
    res.json({ clans: await clansForUser(userId) });
  })
);

export default router;