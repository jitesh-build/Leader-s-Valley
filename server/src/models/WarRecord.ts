// server/src/models/WarRecord.ts
import { Schema, model } from "mongoose";

/**
 * A FINISHED clan war or CWL round, saved by the server the moment it sees it end.
 * The Clash of Clans API only shows the war happening now (it keeps no per-member history),
 * so this is how the Members page can look back over the last 30 days of wars and the last CWL seasons.
 */
const attackSchema = new Schema(
  { stars: Number, destructionPercentage: Number, order: Number },
  { _id: false }
);

const memberSchema = new Schema(
  { tag: String, name: String, mapPosition: Number, attacks: [attackSchema] },
  { _id: false }
);

const warRecordSchema = new Schema(
  {
    clanTag: { type: String, required: true, uppercase: true },
    kind: { type: String, required: true, enum: ["war", "cwl"] },
    /** "war:<prep start>:<opponent tag>" or "cwl:<season>:<round>" — unique per clan. */
    key: { type: String, required: true },
    /** CWL only, e.g. "2026-11". */
    season: { type: String, default: null },
    round: { type: Number, default: null },
    opponentName: { type: String, default: null },
    opponentTag: { type: String, default: null },
    teamSize: { type: Number, required: true },
    attacksPerMember: { type: Number, required: true },
    startTime: { type: Date, default: null },
    endTime: { type: Date, required: true },
    /** CWL only: everyone registered for that CWL (the lineup pool). */
    registered: { type: [String], default: [] },
    members: { type: [memberSchema], default: [] },
  },
  { timestamps: true }
);

warRecordSchema.index({ clanTag: 1, key: 1 }, { unique: true });
warRecordSchema.index({ clanTag: 1, kind: 1, endTime: -1 });

export const WarRecord = model("WarRecord", warRecordSchema);