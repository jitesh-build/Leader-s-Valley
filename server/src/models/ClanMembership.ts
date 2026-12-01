
import { Schema, model, Document, Types } from "mongoose";

export type ClanRole = "leader" | "coLeader";

export interface ClanMembershipDocument extends Document {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  clanTag: string;
  clanName: string;
  /** The in-game player this account was verified as (found by checking the API token against the clan's leadership). */
  playerTag: string;
  playerName: string;
  role: ClanRole;
  verifiedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * One row per (user, clan). Today the routes allow one clan per user; the model already supports many,
 * so going multi-clan later only means raising MAX_CLANS_PER_USER in routes/accountClan.ts.
 * The API token used to verify a membership is never stored.
 */
const ClanMembershipSchema = new Schema<ClanMembershipDocument>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    clanTag: { type: String, required: true, uppercase: true, trim: true },
    clanName: { type: String, required: true, trim: true },
    playerTag: { type: String, required: true, uppercase: true, trim: true },
    playerName: { type: String, required: true, trim: true },
    role: { type: String, required: true, enum: ["leader", "coLeader"] },
    verifiedAt: { type: Date, required: true, default: Date.now },
  },
  { timestamps: true }
);

// A user connects a given clan once.
ClanMembershipSchema.index({ userId: 1, clanTag: 1 }, { unique: true });
// A real in-game player maps to one account per clan (no second account for the same leader / co-leader).
ClanMembershipSchema.index({ clanTag: 1, playerTag: 1 }, { unique: true });
// A clan has at most ONE leader; co-leaders are unlimited.
ClanMembershipSchema.index({ clanTag: 1 }, { unique: true, partialFilterExpression: { role: "leader" } });

export const ClanMembership = model<ClanMembershipDocument>("ClanMembership", ClanMembershipSchema);

export interface PublicClanMembership {
  clanTag: string;
  clanName: string;
  role: ClanRole;
  playerTag: string;
  playerName: string;
  verifiedAt: Date;
}

export function toPublicMembership(m: {
  clanTag: string;
  clanName: string;
  role: ClanRole;
  playerTag: string;
  playerName: string;
  verifiedAt: Date;
}): PublicClanMembership {
  return { clanTag: m.clanTag, clanName: m.clanName, role: m.role, playerTag: m.playerTag, playerName: m.playerName, verifiedAt: m.verifiedAt };
}

/** Every clan connected to this user, oldest first. */
export async function clansForUser(userId: string | Types.ObjectId): Promise<PublicClanMembership[]> {
  const docs = await ClanMembership.find({ userId }).sort({ createdAt: 1 }).lean();
  return docs.map(toPublicMembership);
}