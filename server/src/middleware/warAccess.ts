// server/src/middleware/warAccess.ts
import type { NextFunction, Request, RequestHandler, Response } from "express";
import { Types } from "mongoose";
import { HttpError } from "../asyncHandler";
import { ClanMembership, type ClanRole } from "../models/ClanMembership";
import { Slot } from "../models/Slot";
import { War } from "../models/War";
import { requireAuth } from "./requireAuth";

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      /** The signed-in user's role in the clan that owns the war / slot being touched (set by warAccess / slotAccess). */
      clanRole?: ClanRole;
    }
  }
}

/** The user's role in this clan, or null if the clan isn't connected to their account. */
export async function roleInClan(userId: string | undefined, clanTag: string): Promise<ClanRole | null> {
  if (!userId || !clanTag) return null;
  const m = await ClanMembership.findOne({ userId, clanTag }).lean();
  return m ? m.role : null;
}

async function allow(req: Request, warId: string | undefined): Promise<void> {
  if (!warId || !Types.ObjectId.isValid(warId)) throw new HttpError(400, "Invalid war id");
  const war = await War.findById(warId).select("clanTag").lean();
  // 404, not 403: don't reveal that a war of another clan exists
  if (!war) throw new HttpError(404, "War not found");
  const role = await roleInClan(req.userId, war.clanTag);
  if (!role) throw new HttpError(404, "War not found");
  req.clanRole = role;
}

/** The war in `:id` / `:warId` must belong to a clan connected to the signed-in account. */
const requireWarAccess: RequestHandler = (req: Request, _res: Response, next: NextFunction) => {
  allow(req, req.params.id ?? req.params.warId).then(() => next(), next);
};

/** The slot in `:id` must belong to a war of a clan connected to the signed-in account. */
const requireSlotAccess: RequestHandler = (req: Request, _res: Response, next: NextFunction) => {
  const id = req.params.id;
  if (!id || !Types.ObjectId.isValid(id)) {
    next(new HttpError(400, "Invalid slot id"));
    return;
  }
  Slot.findById(id)
    .select("warId")
    .lean()
    .then(async (slot) => {
      if (!slot) throw new HttpError(404, "Slot not found");
      await allow(req, String(slot.warId));
    })
    .then(() => next(), next);
};

export const warAccess: RequestHandler[] = [requireAuth, requireWarAccess];
export const slotAccess: RequestHandler[] = [requireAuth, requireSlotAccess];